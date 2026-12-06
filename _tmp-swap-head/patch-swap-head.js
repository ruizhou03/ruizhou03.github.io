'use strict';
/* 给线上的 zhamao-ai.js 加「交换小网络」（要不要打交换、换给谁）。只加交换，不含别的。
 *   node patch-swap-head.js <线上 zhamao-ai.js> <输出文件> [--default=off|hard|all]
 * 开关（FXO，和 peekHead 一样的用法）：
 *   swapHead: off / hard / all      off = 和原来逐步相同；hard = 只有高手用；all = 高手和普通都用
 *   swapMargin: 数                  「换的门槛」：网络预测换了比不换多拿的名次分超过它才换。不设就用 brain 文件里的 MARGIN（0.03）
 * --default 决定 FXO 没写 swapHead 时的默认值（不带这个参数 = off）。
 * 每处替换必须恰好命中一次，线上代码变了会直接报错、不写文件。 */
const fs = require('fs');
const [inF, outF] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const DEF = (process.argv.find((a) => a.startsWith('--default=')) || '--default=off').slice(10);
if (['off', 'hard', 'all'].indexOf(DEF) < 0) throw new Error('bad --default');
let s = fs.readFileSync(inF, 'utf8');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('patch point hit ' + n + ' times: ' + a.slice(0, 70)); s = s.replace(a, () => b); };

// 1) 候选动作可以临时禁掉一类（算「不打这类牌时线上会怎么出」用）
rep(`  function actCandidates(v) {`, `  let BAN = null;   // 临时禁掉一类出法（交换）：算「不打这类牌时会出什么」
  function actCandidates(v) { const out = actCandidates0(v); return BAN ? out.filter((m) => !BAN(m)) : out; }
  function actCandidates0(v) {`);
rep(`    if (!noPeek && !cands.some((c) => moveKey(c) === moveKey(nm))) cands.push(nm);`,
  `    if (!noPeek && !(BAN && BAN(nm)) && !cands.some((c) => moveKey(c) === moveKey(nm))) cands.push(nm);`);
rep(`    if (hd && useBrain(v)) { const ph = peekHead(v); if (ph) return ph; if (ph === null && isPeekMove(m)) return brainAct(v, true); }   // 普通按规则走的那些步：窥探 / 改命的时机也听网络的
    return m;`, `    if (hd && useBrain(v)) { const ph = peekHead(v); if (ph) return ph; if (ph === null && isPeekMove(m)) return brainAct(v, true); }   // 普通按规则走的那些步：窥探 / 改命的时机也听网络的
    return BAN && BAN(m) && useBrain(v) ? brainAct(v, hd) : m;`);
rep(`    const ok = pool.filter(legal);`, `    const ok = pool.filter((m) => legal(m) && !(BAN && BAN(m)));`);

// 2) 交换小网络 + 特征 + 出牌总入口
rep(`  /* 一步到位：给定 state 和座位，按档位产出该座位此刻的决定（UI / 服务器用） */
  function decide(state, seat, tier, rng) {
    rng = rng || Math.random;
    const v = withSeen(R.view(state, seat));`, `  /* ───── 交换小网络（2026-12-06；老师 = 全员按线上代码推演到底）─────
   * 特征就定义在这里（训练直接调 swapVec，不另抄一份）——改了要重训 */
  const actLive = (state, seat, v, tier, rng) => guardMulti(state, seat, v, guardDoom(state, seat, v, guardSwap(state, seat, v, spreadTarget(state, seat, v, revengeNudge(state, seat, v, actFor(v, tier, rng)), rng))));
  const withBan = (ban, fn) => { const prev = BAN; BAN = prev ? (m) => prev(m) || ban(m) : ban; try { return fn(); } finally { BAN = prev; } };
  const headOn = (mode, tier) => (mode === 'all' ? tier !== 'easy' : mode === 'hard' && tier === 'hard');
  const SH_DIM = 320;
  const BRAIN_SH = (() => { const b = loadBrain('ZhamaoBrainSwapHead', './zhamao-brain-swaphead.js'); return b && b.DIM === SH_DIM && b.OUT === 1 ? b : null; })();
  const SWAP_HEAD = (FXO && FXO.swapHead) || '__DEF__';
  const SWAP_MARGIN = FXO && FXO.swapMargin != null ? FXO.swapMargin : (BRAIN_SH && BRAIN_SH.MARGIN != null ? BRAIN_SH.MARGIN : 0.02);
  // 网络考虑的交换对象：活着的对手（不含队友），过得了「不拿大手换小手」
  function swapMoves(state, seat, v) {
    const id = one(v, R.SWAP), out = [];
    if (id == null) return out;
    for (let t = 0; t < v.n; t++) {
      if (t === v.me || !v.alive[t] || isMateV(v, t)) continue;
      const m = playMove([id], t);
      if (!badSwap(v, m) && (!state || R.checkPlay(state, seat, m.cards, m))) out.push(m);
    }
    return out;
  }
  /* 交换的输入 320 = 窥探网络那 290 维局面（peekVec）+ 30 维「换给 t」：
   *  0 t 的手牌数/10   1 我换出去几张/10   2 t 换过来几张/10   3 (换来 − 换出)/10（夹在 ±1）
   *  4,5 估计 t 的逗猫棒 / 作废（/2）   6 看得见的 t 的逗猫棒/2   7 t 手里我认得几张/5   8 我的逗猫棒/2   9 规则：连逗猫棒一起换
   *  10..14 t 是我下家第 1–4 个 / 更远   15 t 是我上家   16 t 是队友（现在恒 0）   17..22 t 的角色
   *  23,24 t 是对手里牌最多 / 最少的   25 我有几张交换/2   26 看得见的 t 的作废/2   27 活着的人数/9   28 我的功能牌张数/8   29 恒 1 */
  function swapVec(v, t, base) {
    const f = new Float32Array(SH_DIM); f.set(base || peekVec(v));
    const o = 290, sid = one(v, R.SWAP), mv = swapMovable(v, t, sid);
    f[o] = Math.min(10, v.counts[t]) / 10; f[o + 1] = Math.min(10, mv[0]) / 10; f[o + 2] = Math.min(10, mv[1]) / 10; f[o + 3] = Math.max(-1, Math.min(1, (mv[1] - mv[0]) / 10));
    f[o + 4] = Math.min(2, bHiddenEst(v, R.DEFUSE)(t)) / 2; f[o + 5] = Math.min(2, bHiddenEst(v, R.NOPE)(t)) / 2;
    f[o + 6] = Math.min(2, bKnown(v, t, R.DEFUSE)) / 2; f[o + 7] = Math.min(5, ((v.handKnown && v.handKnown[t]) || []).length) / 5;
    f[o + 8] = Math.min(2, cnt(v, R.DEFUSE)) / 2; f[o + 9] = v.rules && v.rules.swapDefuse ? 1 : 0;
    let rel = 4; for (let j = 1; j <= 4; j++) if (bNext(v, j) === t) { rel = j - 1; break; }
    f[o + 10 + rel] = 1;
    if (prevAliveV(v, v.me) === t) f[o + 15] = 1;
    if (isMateV(v, t)) f[o + 16] = 1;
    const role = v.roles ? ROLE_IDS.indexOf(v.roles[t]) : -1; if (role >= 0 && role < 6) f[o + 17 + role] = 1;
    let mx = -1, mn = 99, alive = 0, acts = 0;
    for (let x = 0; x < v.n; x++) { if (!v.alive[x]) continue; alive++; if (x === v.me || isMateV(v, x)) continue; mx = Math.max(mx, v.counts[x]); mn = Math.min(mn, v.counts[x]); }
    if (v.counts[t] === mx) f[o + 23] = 1; if (v.counts[t] === mn) f[o + 24] = 1;
    f[o + 25] = Math.min(2, cnt(v, R.SWAP)) / 2; f[o + 26] = Math.min(2, bKnown(v, t, R.NOPE)) / 2; f[o + 27] = alive / 9;
    for (const id of v.hand) if (R.ACTIONS.indexOf(K[id]) >= 0 || K[id] === R.NOPE) acts++;
    f[o + 28] = Math.min(8, acts) / 8; f[o + 29] = 1;
    return f;
  }
  // 交换网络：返回这一步出什么。预测「换给最好的对象」比不换多拿的分超过门槛就换；否则线上想换也不换（改出不含交换时的那步）
  function actSw(state, seat, v, tier, rng) {
    const d = actLive(state, seat, v, tier, rng);
    if (!BRAIN_SH || !headOn(SWAP_HEAD, tier) || !useBrain(v) || !has(v, R.SWAP)) return d;
    if (BAN && BAN(playMove([one(v, R.SWAP)], v.me))) return d;
    const ms = swapMoves(state, seat, v);
    if (!ms.length) return d;
    const base = peekVec(v); let bi = 0, bv = -Infinity;
    for (let i = 0; i < ms.length; i++) { const q = BRAIN_SH.out(swapVec(v, ms[i].target, base))[0]; if (q > bv) { bv = q; bi = i; } }
    if (bv > SWAP_MARGIN) return ms[bi];
    if (isSwapMove(d) && !isMateV(v, d.target)) return withBan(isSwapMove, () => actLive(state, seat, v, tier, rng));
    return d;
  }
  /* 一步到位：给定 state 和座位，按档位产出该座位此刻的决定（UI / 服务器用） */
  function decide(state, seat, tier, rng) {
    rng = rng || Math.random;
    const v = withSeen(R.view(state, seat));`);
rep(`      case 'act': return guardMulti(state, seat, v, guardDoom(state, seat, v, guardSwap(state, seat, v, spreadTarget(state, seat, v, revengeNudge(state, seat, v, actFor(v, tier, rng)), rng))));`,
  `      case 'act': return actSw(state, seat, v, tier, rng);`);

// 3) 导出一个只读的状态（核对用）
rep(`    _alter: {`, `    _swapHead: { on: !!BRAIN_SH, mode: SWAP_HEAD, margin: SWAP_MARGIN },
    _alter: {`);
if (s.split('__DEF__').length !== 2) throw new Error('default marker');
s = s.replace('__DEF__', DEF);
fs.writeFileSync(outF, s);
console.log('patched →', outF);
