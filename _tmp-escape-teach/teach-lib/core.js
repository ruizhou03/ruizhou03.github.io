'use strict';
/* 两条流程共用：载入线上代码（site/ = 网站 main + patch-ai.js，开关全关）、推演到底、同一批假想局面比较多个选项。 */
const fs = require('fs'), path = require('path');
const R = require('./site/zhamao-rules.js');
const A = require('./site/ai-x.js');
const T = A._teach, K = R.KIND_OF;
const F = require('./fastscore.js');
for (const f of ['swap', 'team', 'flux', 'roles', 'alter']) F.speedUp(require('./site/zhamao-brain-' + f + '.js'));
if (!A._alter.on || !A._peek.on) throw new Error('alter / peek head not loaded');

/* 推演里每个人怎么走 = 现在线上的高手：出牌走完整那一串（网络 + 窥探 / 改命时机网络 + 各条铁律），改命顺序 = 改命打分器，塞猫 = 网络；
 * 作废 / 给牌 / 捡牌 = 普通规则（线上高手的作废要嵌套推演，这里不嵌套）。 */
function netStep(s, rr) {
  switch (s.phase) {
    case 'act': {
      const me = s.turn, v = T.withSeen(R.view(s, me));
      const d = T.actHard(s, me, v, rr);
      if (d.type === 'play' && R.checkPlay(s, me, d.cards, d)) R.play(s, me, d.cards, d); else R.draw(s, me);
      return;
    }
    case 'react': {
      for (const t of R.awaitingReaction(s)) {
        if (R.canNope(s, t)) { const v = R.view(s, t); if (T.polT(v, 'normal').react(v, rr, 'normal')) { R.nope(s, t); return; } }
        R.pass(s, t);
      }
      R.closeReaction(s);
      return;
    }
    case 'give': { const f = s.give.from, v = R.view(s, f); R.give(s, f, T.polT(v, 'normal').give(v, 'normal', rr)); return; }
    case 'pick': { const b = s.pick.by, v = R.view(s, b); R.pickDiscard(s, b, T.polT(v, 'normal').pick(v, 'normal', rr)); return; }
    case 'defuse': {
      const b = s.defuse.by, v = T.withSeen(R.view(s, b));
      const useNet = T.isV2(T.brainOf(v)) && !(T.isFlux(v) && v.n >= 5);
      R.insertKitten(s, b, useNet ? T.brainInsert(v, rr) : T.polT(v, 'normal').insert(v, 'normal', rr));
      return;
    }
    case 'save': R.catSave(s, s.save.by); return;
    case 'alter': { const b = s.alter.by, v = T.withSeen(R.view(s, b)); R.alterTop(s, b, v.alter.cards.length > 1 ? A._alter.head(v) : v.alter.cards.slice()); return; }
    case 'steal': { const b = s.steal.by; R.stealPick(s, b, (rr() * s.steal.perm.length) | 0); return; }
    case 'rescue': { const w = R.rescueWaiting(s); if (w.length) R.rescue(s, w[0], true); else R.closeRescue(s); return; }
    default: throw new Error('phase ' + s.phase);
  }
}
function rollout(s, me, deadBefore, rr) {
  let g = 0; const team = R.isTeam(s);
  while (s.phase !== 'over' && (team || s.alive[me]) && g++ < 3000) netStep(s, rr);
  return (s.phase === 'over' || !s.alive[me]) ? T.scoreOf(s, me, deadBefore) : 0.5;
}
/* 同一批假想局面、同一串随机数比较多个出法：每个的平均名次分，以及相对 ref 的配对标准误。有选项出错的那一局整局不算。 */
function compare(v, seat, moves, nRoll, rng, ref) {
  const sum = moves.map(() => 0), dsum = moves.map(() => 0), dsq = moves.map(() => 0);
  const deadBefore = v.alive.filter((a) => !a).length;
  let fails = 0, n = 0;
  for (let i = 0; i < nRoll; i++) {
    const seed = (rng() * 4294967296) >>> 0;
    let sc;
    try {
      const base = T.determinize(v, seed);
      sc = moves.map((m) => {
        const s = R.cloneGame(base);
        if (base.ins !== undefined) s.ins = base.ins && Object.assign({}, base.ins);
        s.rs = (seed ^ 0x9e3779b9) >>> 0;
        const rr = () => R.rand(s);
        if (m.type === 'draw') R.draw(s, seat); else R.play(s, seat, m.cards, m);
        return rollout(s, v.me, deadBefore, rr);
      });
    } catch (e) { fails++; continue; }
    n++;
    for (let c = 0; c < moves.length; c++) { sum[c] += sc[c]; const d = sc[c] - sc[ref]; dsum[c] += d; dsq[c] += d * d; }
  }
  const m = Math.max(1, n);
  return { mean: sum.map((x) => x / m), se: dsum.map((x, c) => { const mu = x / m; return Math.sqrt(Math.max(0, dsq[c] / m - mu * mu) / m); }), fails, n };
}
function apply(s, seat, d) {
  switch (d.type) {
    case 'draw': return R.draw(s, seat);
    case 'play': return R.play(s, seat, d.cards, d);
    case 'give': return R.give(s, seat, d.card);
    case 'pick': return R.pickDiscard(s, seat, d.card);
    case 'insert': return R.insertKitten(s, seat, d.pos);
    case 'alter': return R.alterTop(s, seat, d.order);
    case 'steal': return R.stealPick(s, seat, d.idx);
    case 'rescue': return R.rescue(s, seat, d.yes);
    case 'save': return R.catSave(s, seat);
  }
  throw new Error('bad ' + JSON.stringify(d));
}
const hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const parseCfg = (c) => { const m = /^([a-z]+)(\d+)$/.exec(c); if (!m) throw new Error('bad cfg ' + c); return { cfg: c, mode: m[1], n: +m[2] }; };
const CFGS7 = ['classic4', 'classic6', 'flux4', 'flux6', 'roles5', 'roles9', 'team4'];
const kinds = (ids) => ids.map((id) => K[id]);
const desc = (m) => !m ? null : m.type === 'draw' ? 'draw' : m.type === 'play' ? kinds(m.cards).join('+') + (m.target != null && m.target >= 0 ? '→' + m.target : '') + (m.named ? '(' + m.named + ')' : '') : m.type;
const loadHead = (dir) => require('./heads/' + JSON.parse(fs.readFileSync(path.join(dir, 'head.json'), 'utf8')).head + '.js');
module.exports = { R, A, T, K, netStep, rollout, compare, apply, hash, parseCfg, CFGS7, kinds, desc, loadHead };
