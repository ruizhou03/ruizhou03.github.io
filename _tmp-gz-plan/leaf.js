'use strict';
// 全决策一步改进扫描 + 网络截断估值（leaf）对比：自博弈（4 个线上高手）里抽决策点，每个选项「这步换成它、之后大家照线上高手打」推演 M 局（同种子复式），
// 量现行选择离最好选项差多少。node scan.js <mode> <n> <seed0> <minutes> <out.jsonl> [rulesJSON]
const R = require('./zhamao-rules.js'), A = require('./zhamao-ai.js');
const RO = A.withFlux({ escS: 0 });
const [mode, nS, seed0S, minS, out, extra = '{}'] = process.argv.slice(2);
const fs = require('fs');
const rules = Object.assign({}, R.DEFAULT_RULES, { mode }, JSON.parse(extra));
const n = +nS, deadline = Date.now() + (+minS) * 60000;
const BUDGET = +(process.env.BUDGET || 1200), PSAMP = +(process.env.PSAMP || 0.2);
function apply(s, seat, d) {
  switch (d.type) {
    case 'draw': return R.draw(s, seat); case 'play': return R.play(s, seat, d.cards, d);
    case 'give': return R.give(s, seat, d.cards || d.card); case 'pick': return R.pickDiscard(s, seat, d.card);
    case 'insert': return R.insertKitten(s, seat, d.pos); case 'alter': return R.alterTop(s, seat, d.order);
    case 'steal': return R.stealPick(s, seat, d.idx); case 'rescue': return R.rescue(s, seat, d.yes); case 'save': return R.catSave(s, seat);
    case 'nope': return R.nope(s, seat); case 'pass': return R.pass(s, seat);
  }
  throw new Error('bad ' + d.type);
}
function stepAll(s, AI, rng) {
  if (s.phase === 'react') { for (const t of R.awaitingReaction(s)) { if (R.canNope(s, t) && AI.decide(s, t, 'hard', rng).type === 'nope') { R.nope(s, t); return; } R.pass(s, t); } R.closeReaction(s); return; }
  const seat = R.whoActs(s)[0]; apply(s, seat, AI.decide(s, seat, 'hard', rng));
}
const K = R.KIND_OF;
function score(s, me, deadBefore) {
  if (s.teams) { if (s.phase !== 'over') return 0.5; return s.teams[s.winner] === s.teams[me] ? 1 : 0; }
  if (s.winner === me) return 1;
  const i = s.outOrder.indexOf(me); if (i < 0) return 0.5;
  return (i + deadBefore) / (n - 1);
}
function cat(d, phase, v) {
  if (phase === 'react') return 'react:' + d.type + ':' + (v.pending ? v.pending.type : '?');
  if (phase === 'give') return 'give';
  if (d.type === 'draw') return 'draw';
  const ks = d.cards.map((id) => K[id]);
  if (ks.length === 1) return ks[0];
  return (ks.length === 2 ? 'pair' : ks.length === 3 ? 'triple' : 'five');
}
const key = (m) => m.type === 'give' ? 'give:' + K[m.card] : m.type === 'nope' || m.type === 'pass' ? m.type : A._moveKey(m);
function candidates(s, seat, v) {
  if (s.phase === 'act') return A._cands(v);
  if (s.phase === 'react') return [{ type: 'pass' }, { type: 'nope' }];
  if (s.phase === 'give') { const seen = new Map(); for (const id of v.hand) if (!seen.has(K[id])) seen.set(K[id], { type: 'give', card: id }); return [...seen.values()]; }
  return null;
}
function leafQ(t, seat) {
  const v = A._withSeen(R.view(t, seat)); const cs = A._cands(v); let b = -Infinity;
  for (const c of cs) { const x = A._brainScore(v, c); if (x != null && x > b) b = x; }
  return b === -Infinity ? 0.5 : b;
}
function evalPos(s, seat, d, rng) {
  const v = R.view(s, seat);
  let cands = candidates(s, seat, v);
  if (!cands || cands.length < 2) return null;
  if (s.phase === 'give' && (s.give.left || 1) > 1) return null;   // 贪吃猫两张：先跳过
  let ci = cands.findIndex((c) => key(c) === key(d));
  if (ci < 0) { cands.push(d); ci = cands.length - 1; }
  let M = Math.max(40, Math.min(200, Math.floor(BUDGET / cands.length))); M -= M % 2;
  const deadBefore = v.alive.filter((a) => !a).length;
  const q = cands.map(() => [0, 0]), bad = cands.map(() => 0), full = cands.map(() => []), leaf = cands.map(() => []);
  const q0 = cands.map((c) => (s.phase === 'act' ? A._brainScore(A._withSeen(R.view(s, seat)), c) : null));
  for (let i = 0; i < M; i++) {
    const seed = (rng() * 4294967296) >>> 0;
    const base = A.determinize(A.withFlux ? v : v, seed);
    cands.forEach((c, k) => {
      const t = R.cloneGame(base); if (base.ins !== undefined) t.ins = base.ins && Object.assign({}, base.ins);
      t.rs = (seed ^ 0x9e3779b9) >>> 0; const rr = () => R.rand(t);
      try { apply(t, seat, c); } catch (e) { bad[k]++; q[k][i & 1] += 0; return; }
      let g = 0; const team = !!t.teams; const lv = []; let prev = seat, nt = 0;
      while (t.phase !== 'over' && (team || t.alive[seat]) && g++ < 4000) {
        const actor = t.phase === 'act' ? R.whoActs(t)[0] : -2;
        if (actor === seat && t.alive[seat]) {
          if (lv[0] == null) lv[0] = leafQ(t, seat);
          if (prev !== seat) { nt++; if (nt <= 2 && lv[nt] == null) lv[nt] = leafQ(t, seat); }
        }
        if (actor >= 0) prev = actor;
        if (nt >= 2 && process.env.TRUNC) break;
        stepAll(t, RO, rr);
      }
      const sc = score(t, seat, deadBefore);
      for (let j = 0; j < 3; j++) if (lv[j] == null) lv[j] = sc;
      q[k][i & 1] += sc; full[k].push(+sc.toFixed(4)); leaf[k].push(lv.map((x) => +x.toFixed(4)));
    });
  }
  return { mode, n, rules: extra, phase: s.phase, M, ci, cat: cat(d, s.phase, v), deck: v.deckSize, alive: v.alive.filter(Boolean).length,
    cands: cands.map((c) => [key(c), c.type === 'draw' ? 'draw' : s.phase === 'act' ? cat(c, 'act', v) : key(c)]), qa: q.map((x) => x[0] * 2 / M), qb: q.map((x) => x[1] * 2 / M), bad, q0, full, leaf };
}
let g = 0, pos = 0;
const st = { rs: (+seed0S) >>> 0 || 9 }; const rng = () => R.rand(st);
while (Date.now() < deadline) {
  const s = R.createGame(n, (+seed0S + g * 7919) >>> 0, rules); g++;
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 8000 && Date.now() < deadline) {
    if (s.phase === 'react') {
      let noped = false;
      for (const t of R.awaitingReaction(s)) {
        if (!R.canNope(s, t)) { R.pass(s, t); continue; }
        const d = A.decide(s, t, 'hard', rng);
        if (rng() < PSAMP) { const r = evalPos(R.cloneGame(s), t, d, rng); if (r) { fs.appendFileSync(out, JSON.stringify(r) + '\n'); pos++; } }
        if (d.type === 'nope') { R.nope(s, t); noped = true; break; } R.pass(s, t);
      }
      if (!noped) R.closeReaction(s); continue;
    }
    const seat = R.whoActs(s)[0];
    const d = A.decide(s, seat, 'hard', rng);
    if ((s.phase === 'act' || s.phase === 'give') && rng() < PSAMP) { const r = evalPos(R.cloneGame(s), seat, d, rng); if (r) { fs.appendFileSync(out, JSON.stringify(r) + '\n'); pos++; } }
    apply(s, seat, d);
  }
}
console.error('done', mode, n, 'games', g, 'pos', pos);
