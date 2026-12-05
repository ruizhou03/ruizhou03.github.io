'use strict';
/* 检查：打完补丁、开关全关时，和线上代码逐局结果一样。node check-same.js [每种桌几局=6] */
const R = require('./live/zhamao-rules.js'), LIVE = require('./live/zhamao-ai.js'), NEW = require('./site/ai-x.js');
const C = require('./core.js'), G = +process.argv[2] || 6;
function play(AI, mode, n, g, tier) {
  const h = C.hash('same:' + g);
  const s = R.createGame(n, 1000 + g * 7919, Object.assign({ mode, swap: h % 2 === 0, swapDefuse: h % 2 === 0, insertSeen: h % 3 === 0 }, mode === 'team' ? { teamForm: '2v2' } : {}));
  const st = { rs: 77 + g }; const rng = () => R.rand(st);
  let guard = 0, trace = '';
  while (s.phase !== 'over' && ++guard < 8000) {
    if (s.phase === 'react') { for (const t of R.awaitingReaction(s)) { const d = AI.decide(s, t, tier, rng); if (d.type === 'nope') { R.nope(s, t); break; } R.pass(s, t); } if (R.reactionDone(s)) R.closeReaction(s); continue; }
    if (s.phase === 'rescue' && !R.rescueWaiting(s).length) { R.closeRescue(s); continue; }
    const w = R.whoActs(s); if (!w.length) break;
    const d = AI.decide(s, w[0], tier, rng); trace += w[0] + C.desc(d) + ';'; C.apply(s, w[0], d);
  }
  return trace + '|' + s.outOrder.join(',') + '|' + s.winner;
}
let bad = 0, n = 0;
for (const c of C.CFGS7.map(C.parseCfg)) for (const tier of ['hard', 'normal']) for (let g = 0; g < G; g++) { n++; if (play(LIVE, c.mode, c.n, g, tier) !== play(NEW, c.mode, c.n, g, tier)) { bad++; console.log('DIFF', c.cfg, tier, g); } }
console.log(bad ? 'FAIL' : 'OK', n, 'games identical:', n - bad);
process.exit(bad ? 1 : 0);
