'use strict';
/* 核对补丁：node verify.js <站点的 assets/js/games 目录> [每种桌每档几局=6]
 * 把线上的 ai / rules / brain 文件和本目录的交换 brain 拷到一个临时目录，套补丁两次：
 *   1) 默认 off：7 种桌 × 高手 / 普通，每一步的决定和线上逐步相同（不同就报 FAIL，退出码 1）
 *   2) 默认 all：确认 brain 载入、门槛 0.03，同样的局能打完不报错，并数一下有几步和线上不同
 * 不改站点目录里的任何文件。 */
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const SRC = path.resolve(process.argv[2] || '.'), G = +process.argv[3] || 6;
const mk = (def) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zm-swaphead-'));
  for (const f of fs.readdirSync(SRC).filter((x) => /^zhamao-(rules|ai|brain-[a-z]+)\.js$/.test(x))) fs.copyFileSync(path.join(SRC, f), path.join(d, f));
  fs.copyFileSync(path.join(__dirname, 'zhamao-brain-swaphead.js'), path.join(d, 'zhamao-brain-swaphead.js'));
  cp.execFileSync(process.execPath, [path.join(__dirname, 'patch-swap-head.js'), path.join(d, 'zhamao-ai.js'), path.join(d, 'ai-new.js'), '--default=' + def]);
  return d;
};
const dOff = mk('off'), dAll = mk('all');
const R = require(path.join(dOff, 'zhamao-rules.js')), LIVE = require(path.join(dOff, 'zhamao-ai.js'));
const OFF = require(path.join(dOff, 'ai-new.js')), ALL = require(path.join(dAll, 'ai-new.js'));
const K = R.KIND_OF;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const desc = (m) => m.type === 'play' ? m.cards.map((id) => K[id]).join('+') + (m.target != null && m.target >= 0 ? '>' + m.target : '') + (m.named ? '(' + m.named + ')' : '') : m.type + (m.card != null ? m.card : '') + (m.pos != null ? m.pos : '') + (m.order ? m.order.join('') : '') + (m.idx != null ? m.idx : '') + (m.yes != null ? m.yes : '');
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
function play(AI, mode, n, g, tier) {
  const h = hash('same:' + g);
  const s = R.createGame(n, 1000 + g * 7919, Object.assign({ mode, swap: h % 4 !== 0, swapDefuse: h % 2 === 0, insertSeen: h % 3 === 0 }, mode === 'team' ? { teamForm: '2v2' } : {}));
  const st = { rs: 77 + g }; const rng = () => R.rand(st);
  let guard = 0, trace = '', swaps = 0;
  while (s.phase !== 'over' && ++guard < 8000) {
    if (s.phase === 'react') { for (const t of R.awaitingReaction(s)) { const d = AI.decide(s, t, tier, rng); if (d.type === 'nope') { R.nope(s, t); break; } R.pass(s, t); } if (R.reactionDone(s)) R.closeReaction(s); continue; }
    if (s.phase === 'rescue' && !R.rescueWaiting(s).length) { R.closeRescue(s); continue; }
    const w = R.whoActs(s); if (!w.length) break;
    const d = AI.decide(s, w[0], tier, rng); trace += w[0] + desc(d) + ';';
    if (d.type === 'play' && d.cards.length === 1 && K[d.cards[0]] === R.SWAP) swaps++;
    apply(s, w[0], d);
  }
  if (s.phase !== 'over') throw new Error('game did not finish');
  return { trace: trace + '|' + s.outOrder.join(',') + '|' + s.winner, swaps };
}
const CF = [['classic', 4], ['classic', 6], ['flux', 4], ['flux', 6], ['roles', 5], ['roles', 9], ['team', 4]];
let n = 0, bad = 0, diffAll = 0, swL = 0, swA = 0;
for (const [mode, k] of CF) for (const tier of ['hard', 'normal']) for (let g = 0; g < G; g++) {
  n++;
  const a = play(LIVE, mode, k, g, tier), b = play(OFF, mode, k, g, tier), c = play(ALL, mode, k, g, tier);
  if (a.trace !== b.trace) { bad++; console.log('DIFF (off)', mode + k, tier, g); }
  if (a.trace !== c.trace) diffAll++;
  swL += a.swaps; swA += c.swaps;
}
console.log('off  :', JSON.stringify(OFF._swapHead), '|', bad ? 'FAIL' : 'OK', n, 'games, identical to live:', n - bad);
console.log('all  :', JSON.stringify(ALL._swapHead), '| games that differ from live:', diffAll, '/', n, '| swaps played live → new:', swL, '→', swA);
const ok = !bad && ALL._swapHead.on && ALL._swapHead.mode === 'all' && ALL._swapHead.margin === 0.03;
for (const d of [dOff, dAll]) fs.rmSync(d, { recursive: true, force: true });
process.exit(ok ? 0 : 1);
