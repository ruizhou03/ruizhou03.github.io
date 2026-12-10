'use strict';
// 拱猪式「网络筛前 k 个 + 截断推演 + 网络估值」高手 vs 线上高手（同种子成对：同一座位分别坐新版 / 线上，其余三家线上）。
// node arena.js <mode> <n> <seed0> <minutes> <out.jsonl> <k> <m> <depth> <anchor> <gap> [rulesJSON]
const R = require('./zhamao-rules.js'), A = require('./zhamao-ai.js');
const RO = A.withFlux({ escS: 0 });
const fs = require('fs');
const [mode, nS, seed0S, minS, out, kS, mS, dS, anS, gapS, extra = '{}'] = process.argv.slice(2);
const rules = Object.assign({}, R.DEFAULT_RULES, { mode }, JSON.parse(extra));
const n = +nS, deadline = Date.now() + (+minS) * 60000, K = +kS, M = +mS, DEPTH = +dS, ANCHOR = +anS, GAP = +gapS;
function apply(s, seat, d) {
  switch (d.type) {
    case 'draw': return R.draw(s, seat); case 'play': return R.play(s, seat, d.cards, d);
    case 'give': return R.give(s, seat, d.cards || d.card); case 'pick': return R.pickDiscard(s, seat, d.card);
    case 'insert': return R.insertKitten(s, seat, d.pos); case 'alter': return R.alterTop(s, seat, d.order);
    case 'steal': return R.stealPick(s, seat, d.idx); case 'rescue': return R.rescue(s, seat, d.yes); case 'save': return R.catSave(s, seat);
  }
  throw new Error('bad ' + d.type);
}
function stepAll(s, AI, rng) {
  if (s.phase === 'react') { for (const t of R.awaitingReaction(s)) { if (R.canNope(s, t) && AI.decide(s, t, 'hard', rng).type === 'nope') { R.nope(s, t); return; } R.pass(s, t); } R.closeReaction(s); return; }
  const seat = R.whoActs(s)[0]; apply(s, seat, AI.decide(s, seat, 'hard', rng));
}
function place(s, me, deadBefore) {
  if (s.teams) { if (s.phase !== 'over') return 0.5; return s.teams[s.winner] === s.teams[me] ? 1 : 0; }
  if (s.winner === me) return 1;
  const i = s.outOrder.indexOf(me); if (i < 0) return 0.5;
  return (i + deadBefore) / (n - 1);
}
function leafQ(t, seat) {
  const v = A._withSeen(R.view(t, seat)); let b = -Infinity;
  for (const c of A._cands(v)) { const x = A._brainScore(v, c); if (x != null && x > b) b = x; }
  return b === -Infinity ? 0.5 : b;
}
const key = (m) => A._moveKey(m);
const stat = { dec: 0, searched: 0, switched: 0, ms: 0 };
function search(s, seat, d, rng) {
  const v = A._withSeen(R.view(s, seat));
  if (!A._useBrain(v)) return d;
  stat.dec++;
  if (d.type === 'play' && d.cards.length === 1 && (R.KIND_OF[d.cards[0]] === R.FUTURE || R.KIND_OF[d.cards[0]] === R.ALTER)) return d;
  let cs = A._cands(v).map((c) => ({ c, q: A._brainScore(v, c) }));
  if (cs.length < 2) return d;
  const kd = key(d);
  if (!cs.some((x) => key(x.c) === kd)) cs.push({ c: d, q: A._brainScore(v, d) });
  cs.sort((a, b) => b.q - a.q);
  const top = cs.slice(0, K);
  if (!top.some((x) => key(x.c) === kd)) top.push(cs.find((x) => key(x.c) === kd));
  if (top.length < 2 || top[0].q - top[1].q > GAP) return d;
  stat.searched++; const t0 = Date.now();
  const deadBefore = v.alive.filter((a) => !a).length;
  const sum = top.map(() => 0);
  for (let i = 0; i < M; i++) {
    const seed = (rng() * 4294967296) >>> 0;
    const base = A.determinize(v, seed);
    top.forEach((x, k) => {
      const t = R.cloneGame(base); if (base.ins !== undefined) t.ins = base.ins && Object.assign({}, base.ins);
      t.rs = (seed ^ 0x9e3779b9) >>> 0; const rr = () => R.rand(t);
      try { apply(t, seat, x.c); } catch (e) { sum[k] -= 1; return; }
      let g = 0, prev = seat, nt = 0, val = null; const team = !!t.teams;
      while (t.phase !== 'over' && (team || t.alive[seat]) && g++ < 4000) {
        const actor = t.phase === 'act' ? R.whoActs(t)[0] : -2;
        if (actor === seat && t.alive[seat] && prev !== seat && ++nt >= DEPTH) { val = leafQ(t, seat); break; }
        if (actor >= 0) prev = actor;
        stepAll(t, RO, rr);
      }
      sum[k] += val != null ? val : place(t, seat, deadBefore);
    });
  }
  stat.ms += Date.now() - t0;
  const di = top.findIndex((x) => key(x.c) === kd);
  let bi = 0; for (let k = 1; k < top.length; k++) if (sum[k] > sum[bi]) bi = k;
  if (bi !== di && (sum[bi] - sum[di]) / M > ANCHOR) { stat.switched++; return top[bi].c; }
  return d;
}
function play(seed, hero, useSearch) {
  const s = R.createGame(n, seed, rules); const st = { rs: (seed * 31 + hero * 7 + 1) >>> 0 }; const rng = () => R.rand(st);
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 8000) {
    if (s.phase === 'react') { let noped = false; for (const t of R.awaitingReaction(s)) { if (R.canNope(s, t) && A.decide(s, t, 'hard', rng).type === 'nope') { R.nope(s, t); noped = true; break; } R.pass(s, t); } if (!noped) R.closeReaction(s); continue; }
    const seat = R.whoActs(s)[0];
    let d = A.decide(s, seat, 'hard', rng);
    if (useSearch && seat === hero && s.phase === 'act') d = search(s, seat, d, rng);
    apply(s, seat, d);
  }
  return place(s, hero, 0);
}
let g = 0;
while (Date.now() < deadline) {
  const seed = (+seed0S + g * 7919) >>> 0, hero = g % n; g++;
  const a = play(seed, hero, true), b = play(seed, hero, false);
  fs.appendFileSync(out, JSON.stringify({ seed, hero, a, b }) + '\n');
}
console.error('done', mode, n, K, M, DEPTH, ANCHOR, GAP, 'games', g, JSON.stringify(stat));
