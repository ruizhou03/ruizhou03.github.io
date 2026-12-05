'use strict';
/* 给线上的 zhamao-ai.js 打补丁：加两个小网络的接口，开关默认都是关（关着时每一步和线上逐步相同）。
 *   node patch-ai.js <线上 zhamao-ai.js> <输出文件>
 * 新开关（FXO，和 peekHead 一样的用法）：
 *   swapHead: off / hard / all      交换「要不要换 + 换给谁」交给网络（zhamao-brain-swaphead.js）
 *   swapMargin: 数                  「换的门槛」：网络预测换了比不换多拿的名次分要超过它才换（越大换得越少、越像人；默认用 brain 文件里带的）
 *   escHead: off / hard / all       逃跑牌（跳过 / 转向 / 甩锅 / 指定甩锅 / 抽底 / 洗牌）别打早（zhamao-brain-eschead.js）
 *   escMode: veto / full            veto = 只拦「线上想打、网络说打了更差」的；full = 网络说该打也会主动打
 *   escMargin: 数                   拦 / 打的门槛
 * 两条铁律不动：不拿大手换小手（badSwap）的对象网络不考虑；必死局面 / 多次锅的强制逃跑（guardDoom / guardMulti）网络不拦。
 * 每处替换必须恰好命中一次，线上代码变了会直接报错。 */
const fs = require('fs');
const [inF, outF] = process.argv.slice(2);
let s = fs.readFileSync(inF, 'utf8');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('patch point hit ' + n + ' times: ' + a.slice(0, 70)); s = s.replace(a, () => b); };

// 1) 候选动作可以临时禁掉一类（算「不打这类牌时线上会怎么出」用）
rep(`  function actCandidates(v) {`, `  let BAN = null;   // 临时禁掉一类出法（交换 / 逃跑牌）：算「不打这类牌时会出什么」
  function actCandidates(v) { const out = actCandidates0(v); return BAN ? out.filter((m) => !BAN(m)) : out; }
  function actCandidates0(v) {`);
rep(`    if (!noPeek && !cands.some((c) => moveKey(c) === moveKey(nm))) cands.push(nm);`,
  `    if (!noPeek && !(BAN && BAN(nm)) && !cands.some((c) => moveKey(c) === moveKey(nm))) cands.push(nm);`);
rep(`    if (hd && useBrain(v)) { const ph = peekHead(v); if (ph) return ph; if (ph === null && isPeekMove(m)) return brainAct(v, true); }   // 普通按规则走的那些步：窥探 / 改命的时机也听网络的
    return m;`, `    if (hd && useBrain(v)) { const ph = peekHead(v); if (ph) return ph; if (ph === null && isPeekMove(m)) return brainAct(v, true); }   // 普通按规则走的那些步：窥探 / 改命的时机也听网络的
    return BAN && BAN(m) && useBrain(v) ? brainAct(v, hd) : m;`);
rep(`    const ok = pool.filter(legal);`, `    const ok = pool.filter((m) => legal(m) && !(BAN && BAN(m)));`);

// 2) 两个小网络 + 特征 + 出牌总入口
rep(`  /* 一步到位：给定 state 和座位，按档位产出该座位此刻的决定（UI / 服务器用） */
  function decide(state, seat, tier, rng) {
    rng = rng || Math.random;
    const v = withSeen(R.view(state, seat));`, `  /* ───── 交换 / 逃跑牌两个小网络（~/zhamao-rl/swap-teach、escape-teach；老师 = 全员按线上代码推演到底）─────
   * 特征就定义在这里（训练直接调这两个函数，不另抄一份）——改了要重训 */
  const actLive = (state, seat, v, tier, rng) => guardMulti(state, seat, v, guardDoom(state, seat, v, guardSwap(state, seat, v, spreadTarget(state, seat, v, revengeNudge(state, seat, v, actFor(v, tier, rng)), rng))));
  const withBan = (ban, fn) => { const prev = BAN; BAN = prev ? (m) => prev(m) || ban(m) : ban; try { return fn(); } finally { BAN = prev; } };
  const headOn = (mode, tier) => (mode === 'all' ? tier !== 'easy' : mode === 'hard' && tier === 'hard');
  const SH_DIM = 320, EH_DIM = 320;
  const BRAIN_SH = (() => { const b = loadBrain('ZhamaoBrainSwapHead', './zhamao-brain-swaphead.js'); return b && b.DIM === SH_DIM && b.OUT === 1 ? b : null; })();
  const SWAP_HEAD = (FXO && FXO.swapHead) || 'off';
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
  const ESC_FAM = [R.ATTACK, R.TATTACK, R.SKIP, R.REVERSE, R.BOTTOM, R.SHUFFLE];
  const isEscMove = (m) => !!m && m.type === 'play' && m.cards.length === 1 && ESC_FAM.indexOf(K[m.cards[0]]) >= 0;
  const BRAIN_EH = (() => { const b = loadBrain('ZhamaoBrainEscHead', './zhamao-brain-eschead.js'); return b && b.DIM === EH_DIM && b.OUT === 6 ? b : null; })();
  const ESC_HEAD = (FXO && FXO.escHead) || 'off';
  const ESC_MODE = (FXO && FXO.escMode) || 'veto';
  const ESC_MARGIN = FXO && FXO.escMargin != null ? FXO.escMargin : (BRAIN_EH && BRAIN_EH.MARGIN != null ? BRAIN_EH.MARGIN : 0.02);
  const escBad = (v, m) => badShuffle(v, m) || badBottom(v, m) || badSafeEscape(v, m);
  // 手里每种逃跑牌各一步（指定甩锅的对象 = 网络打分最高的对手），白扔的不算；返回 [{ k: 第几种, m }]
  function escMoves(state, seat, v) {
    const out = [], sf = brainState(v);
    ESC_FAM.forEach((kind, k) => {
      const id = one(v, kind); if (id == null) return;
      let m = null;
      if (kind === R.TATTACK) {
        let bs = -Infinity;
        for (let t = 0; t < v.n; t++) { if (t === v.me || !v.alive[t] || isMateV(v, t)) continue; const c = playMove([id], t); if (state && !R.checkPlay(state, seat, c.cards, c)) continue; const q = brainScore(v, sf, c); if (q > bs) { bs = q; m = c; } }
      } else { m = playMove([id]); if (state && !R.checkPlay(state, seat, m.cards, m)) m = null; }
      if (m && !escBad(v, m)) out.push({ k, m });
    });
    return out;
  }
  // 铁律强制的逃跑（必死局面 / 多次锅）：网络不管
  const escForced = (state, seat, v) => doomedDraw(v) || guardMulti(state, seat, v, DRAW) !== DRAW;
  /* 逃跑牌的输入 320 = peekVec 290 + 30：
   *  0..5 六种逃跑牌现在能不能打（手里有、不是白扔）   6,7 顶牌已知安全 / 已知是炸弹猫   8,9 底牌已知是炸弹猫 / 已知安全
   *  10 弃牌堆顶是洗牌   11 百变「摸底」   12 上家刚改命 / 塞回、顶上没人摸过   13 上家手牌数/10
   *  14,15 下下家手牌数/10、估计逗猫棒/2   16 估计没逗猫棒的对手数/4   17 规则：甩锅叠加   18 还要摸 ≥3 张
   *  19 接下来要摸的这几张合起来是炸弹猫的可能   20 我的猫牌张数/6   21,22 索要 / 交换几张（/2）   23 九命还在
   *  24 活着的队友数/3   25 牌堆张数 ≤ 活着的人数   26 指定甩锅最好的对象的手牌数/10   27,28 空   29 恒 1 */
  function escVec(v) {
    const f = new Float32Array(EH_DIM); f.set(peekVec(v));
    const o = 290, ms = escMoves(null, v.me, v);
    for (const x of ms) { f[o + x.k] = 1; if (x.k === 1) f[o + 26] = Math.min(10, v.counts[x.m.target]) / 10; }
    const k0 = v.known.find((x) => x.pos === 0), kb = v.known.find((x) => x.pos === v.deckSize - 1);
    if (k0) f[o + (K[k0.id] === R.BOOM ? 7 : 6)] = 1;
    if (kb) f[o + (K[kb.id] === R.BOOM ? 8 : 9)] = 1;
    const dt = v.discard.length ? v.discard[v.discard.length - 1] : null;
    if (dt != null && K[dt] === R.SHUFFLE) f[o + 10] = 1;
    if (v.flux === 'bottom') f[o + 11] = 1;
    if (upstreamSetup(v) >= 0) f[o + 12] = 1;
    const up = prevAliveV(v, v.me); if (up !== v.me) f[o + 13] = Math.min(10, v.counts[up]) / 10;
    const dE = bHiddenEst(v, R.DEFUSE), n2 = bNext(v, 2);
    if (n2 >= 0) { f[o + 14] = Math.min(10, v.counts[n2]) / 10; f[o + 15] = Math.min(2, dE(n2)) / 2; }
    let noDef = 0, cats = 0, mates = 0;
    for (let x = 0; x < v.n; x++) { if (!v.alive[x] || x === v.me) continue; if (isMateV(v, x)) mates++; else if (dE(x) < 0.5) noDef++; }
    f[o + 16] = Math.min(4, noDef) / 4; f[o + 17] = v.rules && v.rules.stackAttack === false ? 0 : 1;
    const tl = Math.max(1, v.turnsLeft || 1); f[o + 18] = tl >= 3 ? 1 : 0;
    let risk = 0; try { const b = pol(v).kittenBelief(v, Math.min(tl, Math.max(1, v.deckSize))); risk = 1 - b.reduce((a, p) => a * (1 - p), 1); } catch (_) { risk = 0; }
    f[o + 19] = risk;
    for (const id of v.hand) if (R.catLike(K[id]) || K[id] === R.WILD) cats++;
    f[o + 20] = Math.min(6, cats) / 6; f[o + 21] = Math.min(2, cnt(v, R.FAVOR)) / 2; f[o + 22] = Math.min(2, cnt(v, R.SWAP)) / 2;
    f[o + 23] = v.flux === 'nine' && v.nineUsed && !v.nineUsed[v.me] ? 1 : 0;
    f[o + 24] = Math.min(3, mates) / 3; f[o + 25] = v.deckSize <= v.alive.filter(Boolean).length ? 1 : 0; f[o + 29] = 1;
    return f;
  }
  // 逃跑牌网络：六个输出 = 现在打这种逃跑牌比「不打逃跑牌时线上出的那步」多拿多少名次分
  function actEs(state, seat, v, tier, rng) {
    const d = actSw(state, seat, v, tier, rng);
    if (!BRAIN_EH || !headOn(ESC_HEAD, tier) || !useBrain(v)) return d;
    const dEsc = isEscMove(d);
    if (ESC_MODE !== 'full' && !dEsc) return d;
    if (escForced(state, seat, v)) return d;
    const noEsc = () => withBan(isEscMove, () => actSw(state, seat, v, tier, rng));
    const q = BRAIN_EH.out(escVec(v));
    if (ESC_MODE !== 'full') return q[ESC_FAM.indexOf(K[d.cards[0]])] < -ESC_MARGIN ? noEsc() : d;
    const ms = escMoves(state, seat, v).filter((x) => !(BAN && BAN(x.m)));
    let best = null, bv = -Infinity;
    for (const x of ms) if (q[x.k] > bv) { bv = q[x.k]; best = x; }
    if (best && bv > ESC_MARGIN) return dEsc && K[d.cards[0]] === ESC_FAM[best.k] ? d : best.m;
    return dEsc ? noEsc() : d;
  }
  /* 一步到位：给定 state 和座位，按档位产出该座位此刻的决定（UI / 服务器用） */
  function decide(state, seat, tier, rng, vOver) {
    rng = rng || Math.random;
    const v = vOver || withSeen(R.view(state, seat));`);
rep(`      case 'act': return guardMulti(state, seat, v, guardDoom(state, seat, v, guardSwap(state, seat, v, spreadTarget(state, seat, v, revengeNudge(state, seat, v, actFor(v, tier, rng)), rng))));`,
  `      case 'act': return actEs(state, seat, v, tier, rng);`);

// 3) 导出（训练 / 对打用；网页不用）
rep(`    _alter: {`, `    _teach: { determinize, scoreOf, pol, polT, withSeen, brainState, brainOf, isV2, isFlux, brainInsert, moveKey, saveOk, useBrain, isSwapMove, isEscMove, ESC_FAM, peekVec,
      actHard: (state, seat, v, rng) => actEs(state, seat, v, 'hard', rng),
      actLive, actNo: (state, seat, v, tier, rng, ban) => withBan(ban, () => actLive(state, seat, v, tier, rng)),
      swapMoves, swapVec, escMoves, escVec, escForced,
      swap: { on: !!BRAIN_SH, mode: SWAP_HEAD, margin: SWAP_MARGIN, out: (v, t) => BRAIN_SH && BRAIN_SH.out(swapVec(v, t))[0] },
      esc: { on: !!BRAIN_EH, mode: ESC_HEAD, how: ESC_MODE, margin: ESC_MARGIN, out: (v) => BRAIN_EH && BRAIN_EH.out(escVec(v)) } },
    _alter: {`);
fs.writeFileSync(outF, s);
console.log('patched →', outF);
