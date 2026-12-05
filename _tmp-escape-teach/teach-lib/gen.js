'use strict';
/* 造老师数据。node gen.js <流程目录> <tag> <cfg,cfg,…> <seed> [每选项推演几局] [攒够几条就停]      环境变量 STOP_AT = 到点自己停（毫秒时间戳）
 * 主局：全桌线上高手自对弈（cfg 逐局轮换；规则开关按 head.rules 抽）。轮到谁出牌、且手里有这一类牌（交换 / 逃跑牌）可打时是候选局面：
 *   线上想打这类牌的全收；不想打的按概率抽（自动调到「想打 : 不想打」≈ 1 : ratio）。
 * 收下的局面：把隐藏的牌按出牌人看得到的信息重新发（determinize），在同一批假想局面里比
 *   这类牌的每个打法（交换 = 每个可换对象；逃跑牌 = 手里每种各一步）+ N（把这类牌禁掉后线上会出的那步，作基准），
 *   之后所有人按线上代码打到底，记每个选项的平均名次分和相对 N 的配对标准误。
 * 主局这一步一半照线上走、一半照老师最好的走（让「线上不打、老师说该打」之后的局面也出现）。
 * 断点续跑：同一个 tag 再启动会从文件里最后一局的下一局接着造（没写完的半行先截掉）。输出 <目录>/data/<tag>.jsonl，进度 <目录>/logs/gen-<tag>.log */
const fs = require('fs'), path = require('path');
const C = require('./core.js'), { R, A, T, K } = C;
const [dirA, tag, cfgS, seedS, rollS, targetS] = process.argv.slice(2);
const DIR = path.resolve(dirA), H = C.loadHead(DIR);
const CFGS = cfgS.split(',').map(C.parseCfg), SEED = +seedS || 1;
const CLEAN = tag.startsWith('clean');
const ROLL = +rollS || (CLEAN ? H.cleanRoll : H.roll), TARGET = +targetS || 1e12, STOP = +process.env.STOP_AT || Infinity;
fs.mkdirSync(path.join(DIR, 'data'), { recursive: true }); fs.mkdirSync(path.join(DIR, 'logs'), { recursive: true });
const OUT = path.join(DIR, 'data', tag + '.jsonl'), LOG = path.join(DIR, 'logs', 'gen-' + tag + '.log');
const log = (m) => fs.appendFileSync(LOG, new Date().toISOString() + ' ' + m + '\n');

// 续跑：找最后一局
let g0 = 0, had = 0;
if (fs.existsSync(OUT)) {
  let txt = fs.readFileSync(OUT, 'utf8'); const cut = txt.lastIndexOf('\n') + 1;
  if (cut !== txt.length) { fs.truncateSync(OUT, Buffer.byteLength(txt.slice(0, cut))); txt = txt.slice(0, cut); }
  for (const l of txt.split('\n')) { if (!l) continue; had++; const m = /"g":(\d+)/.exec(l); if (m) g0 = Math.max(g0, +m[1] + 1); }
}
const out = fs.openSync(OUT, 'a');
const stats = { games: 0, rec: 0, want: 0, non: 0, nonSeen: 0, liveBest: 0, famBest: 0, refBest: 0, follow: 0, opts: 0, rolls: 0, ms: 0, t0: Date.now(), err: 0 };
let pNon = 0.5;
const r4 = (x) => +x.toFixed(4);
function handCount(v) { const o = {}; for (const id of v.hand) o[K[id]] = (o[K[id]] || 0) + 1; return o; }
function slimView(v) { const o = Object.assign({}, v); delete o.grudge; return o; }

function teach(s, seat, c, g, v, fam, live, rng, pick) {
  const t0 = Date.now();
  const want = H.isFam(live);
  const N = want ? T.actNo(s, seat, v, 'hard', rng, H.isFam) : live;
  if (N.type === 'play' && !R.checkPlay(s, seat, N.cards, N)) return live;
  const opts = fam.map((o) => ({ m: o.m, k: o.k, t: o.t }));
  let li = -1;
  if (want) {
    const lk = T.moveKey(live);
    li = opts.findIndex((o) => T.moveKey(o.m) === lk);
    if (li < 0) { const same = opts.findIndex((o) => o.m.cards.length === 1 && live.cards.length === 1 && K[o.m.cards[0]] === K[live.cards[0]] && H.OUT > 1); if (same >= 0) { opts[same].m = live; opts[same].t = live.target == null ? null : live.target; li = same; } }
  }
  const famN = opts.length;
  if (want && li < 0) { opts.push({ m: live, k: -1, t: live.target == null ? null : live.target }); li = opts.length - 1; }   // 线上打的是网络不考虑的那种（如换给队友）：也推演，当「线上」的分
  opts.push({ m: N, k: -1, t: N.target == null ? null : N.target });
  const ref = opts.length - 1; if (!want) li = ref;
  const res = C.compare(v, seat, opts.map((o) => o.m), ROLL, rng, ref);
  let bi = 0; for (let i = 1; i < opts.length; i++) if (res.mean[i] > res.mean[bi]) bi = i;
  const follow = pick() < 0.5, ms = Date.now() - t0;
  fs.writeSync(out, JSON.stringify({
    k: 't', head: H.name, tag, cfg: c.cfg, mode: c.mode, n: c.n, g, seat, rules: { swap: !!s.rules.swap, swapDefuse: !!s.rules.swapDefuse, insertSeen: !!s.rules.insertSeen },
    opts: opts.map((o) => ({ d: C.desc(o.m), k: o.k, t: o.t })), famN, ref, live: li, want,
    mean: res.mean.map(r4), se: res.se.map(r4), best: bi, roll: res.n, fails: res.fails, follow,
    s: { hand: handCount(v), turnsLeft: v.turnsLeft, deckSize: v.deckSize, kittens: v.kittens, known: v.known.map((x) => [x.pos, K[x.id]]), counts: v.counts, alive: v.alive.filter(Boolean).length, flux: v.flux || null },
    view: slimView(v), ms,
  }) + '\n');
  stats.rec++; stats.ms += ms; stats.opts += opts.length; stats.rolls += opts.length * res.n;
  if (want) stats.want++; else stats.non++;
  if (bi === li) stats.liveBest++; else if (bi === ref) stats.refBest++; else stats.famBest++;
  if (follow) { stats.follow++; return opts[bi].m; }
  return live;
}

function playGame(g) {
  const c = CFGS[g % CFGS.length];
  const s = R.createGame(c.n, (SEED * 100003 + g * 7919) >>> 0, H.rules(c.mode, C.hash(SEED + ':' + g)));
  const st = { rs: (SEED * 7777 + g * 31 + 11) >>> 0 || 1 }; const rng = () => R.rand(st);
  const st2 = { rs: (SEED * 4241 + g * 53 + 7) >>> 0 || 1 }; const pick = () => R.rand(st2);
  let guard = 0;
  while (s.phase !== 'over' && ++guard < 8000) {
    if (Date.now() > STOP) return;   // 到点：这一局不打完了（已写下的记录照留，续跑时从下一局开始）
    if (s.phase === 'react') {
      for (const t of R.awaitingReaction(s)) { const d = A.decide(s, t, 'hard', rng); if (d.type === 'nope') { R.nope(s, t); break; } R.pass(s, t); }
      if (R.reactionDone(s)) R.closeReaction(s);
      continue;
    }
    if (s.phase === 'rescue' && !R.rescueWaiting(s).length) { R.closeRescue(s); continue; }
    const w = R.whoActs(s); if (!w.length) break;
    const seat = w[0];
    if (s.phase === 'act') {
      const v = T.withSeen(R.view(s, seat));
      let d = T.actHard(s, seat, v, rng);
      if (T.useBrain(v) && (H.keep >= 1 || pick() < H.keep) && !H.skip(s, seat, v)) {
        const fam = H.options(s, seat, v);
        if (fam.length) {
          const want = H.isFam(d);
          if (!want) stats.nonSeen++;
          if (want || pick() < pNon) d = teach(s, seat, c, g, v, fam, d, rng, pick);
        }
      }
      if (d.type === 'play' && !R.checkPlay(s, seat, d.cards, d)) R.draw(s, seat); else C.apply(s, seat, d);
      continue;
    }
    C.apply(s, seat, A.decide(s, seat, 'hard', rng));
  }
  stats.games++;
}
log(`start head=${H.name} tag=${tag} cfg=${cfgS} seed=${SEED} roll=${ROLL} from game ${g0} (already ${had} rows) src=${fs.readFileSync(path.join(__dirname, 'site/SOURCE'), 'utf8').trim()}`);
let lastLog = Date.now();
const line = () => { const min = (Date.now() - stats.t0) / 60000; return `games=${stats.games} rec=${stats.rec} want=${stats.want} non=${stats.non} nonSeen=${stats.nonSeen} pNon=${pNon.toFixed(3)} rec/min=${(stats.rec / min).toFixed(2)} opts/rec=${(stats.opts / Math.max(1, stats.rec)).toFixed(2)} rolls/s=${(stats.rolls / Math.max(1, stats.ms) * 1000).toFixed(1)} teach%=${(100 * stats.ms / Math.max(1, Date.now() - stats.t0)).toFixed(0)} best live/fam/ref=${stats.liveBest}/${stats.famBest}/${stats.refBest} err=${stats.err}`; };
for (let g = g0; stats.rec < TARGET && Date.now() < STOP; g++) {
  try { playGame(g); } catch (e) { stats.err++; log('game ' + g + ' error ' + (e && e.stack || e).toString().slice(0, 300)); }
  if (g % 5 === 4 && stats.nonSeen > 20) pNon = Math.min(1, Math.max(0.02, H.ratio * Math.max(1, stats.want) / stats.nonSeen));
  if (Date.now() - lastLog > 60000) { lastLog = Date.now(); log(line()); }
}
log('done ' + line());
