// 两台设备登同一个账号，各自联机打的局合到一起（assets/js/games/gongzhu-acct-pv.js 的 roundsOn）：
// 和一台设备从头打到尾一样，一局不少、一局不重。运行：node --test tests/gongzhu-acct-rounds.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../assets/js/games/gongzhu-stats.js');

const KEY = 'gz.stats.v1';
const src = fs.readFileSync(path.join(__dirname, '../assets/js/games/gongzhu-acct-pv.js'), 'utf8');
const from = src.indexOf("  const STATS = 'gz.stats.v1';"), to = src.indexOf('  function vnow()', from);
assert.ok(from > 0 && to > from, 'roundsOn 换了地方');
const J = (t, d) => { try { const x = JSON.parse(t); return x == null ? d : x; } catch (_) { return d; } };
const roundsOn = new Function('J', src.slice(from, to) + '; return roundsOn;')(J);

const T = Date.now() - 20 * 3600e3, clone = (x) => JSON.parse(JSON.stringify(x)), pack = (s) => ({ [KEY]: JSON.stringify(s) });
const play = (s, round, at, match = 1) => S.note(s, {
  mode: 'net', id: 'n:ABCD:' + match, rules: { end: 'none' }, totals: [0, 0, 0, 0], friends: 1,
  last: { roundNo: round, captured: [round % 2 ? [36, 10] : [35, 47], [], [], []], scores: [round % 3 ? 10 : -100, 0, 0, 0], ctx: {} },
}, T + at * 6e4);
const merge = (a, b) => J(roundsOn(pack(a), pack(b)), null);

test('一台打了 3 局、另一台没打：补进去，任务和累计都是 3 局', () => {
  const a = S.empty(), b = S.empty();
  [1, 2, 3].forEach((n) => play(b, n, n * 10));
  const m = merge(a, b);
  assert.equal(m.rx.length, 3);
  assert.deepEqual(m.cum, b.cum);
  assert.deepEqual(m.live.net.r, b.live.net.r);
});

test('同一局两台都记过（换设备后照结算页补的）只算一次；各打各的都留下', () => {
  const base = play(S.empty(), 1, 0), a = clone(base), b = clone(base), one = clone(base);
  play(a, 2, 10); play(b, 2, 11); play(b, 3, 20);
  play(one, 2, 10); play(one, 3, 20);
  const m = merge(a, b);
  assert.equal(m.rx.length, 3);
  assert.deepEqual(m.cum, one.cum);
  assert.deepEqual(Object.keys(m.live.net.r), ['1', '2', '3']);
  assert.equal(merge(m, a), null);   // 合过以后没有要补的，不会来回转
  assert.equal(merge(m, b), null);
  assert.equal(merge(b, a), null);
});

test('以前记的局没有「哪一盘第几局」，照时刻认，不会翻倍', () => {
  const base = play(play(S.empty(), 1, 0), 2, 10);
  base.rx.forEach((x) => { delete x.i; });
  const b = play(clone(base), 3, 20), m = merge(base, b);
  assert.equal(m.rx.length, 3);
  assert.equal(m.cum.r, 3);
});

test('快满 96 小时的不补：对方可能早已删掉，再补就多算', () => {
  const b = play(S.empty(), 1, -75 * 60);   // 95 小时前
  assert.equal(merge(S.empty(), b), null);
});

test('那盘在对方那边已经打完了：正打着的那盘不带过去', () => {
  const b = play(S.empty(), 1, 0), a = S.empty();
  a.done['n:ABCD:1'] = T;
  assert.equal(merge(a, b).live.net, null);
});

test('存档坏了 / 空的：不动', () => {
  assert.equal(roundsOn({}, {}), null);
  assert.equal(roundsOn({ [KEY]: '{"games":3}' }, pack(play(S.empty(), 1, 0))), null);
  assert.equal(roundsOn(pack(S.empty()), { [KEY]: '坏的' }), null);
});

/* 当游客进房、在房里登录老账号：登录以后打完的盘补给账号（netSince） */
const netSince = (since) => new Function('J', 'sessionStorage', src.slice(from, to) + '; return netSince;')(J, { getItem: () => JSON.stringify({ o: 'a:x', t: since }), removeItem() {} });
const over = (s, no, at) => S.note(s, {
  mode: 'net', id: 'n:ABCD:' + no, rules: { end: 'none' }, totals: [10, 0, 0, -20], friends: 1, over: true, team: { tier: 'net', scores: [[10, 0, 0, -20]] },
  last: { roundNo: 1, captured: [[36, 10], [], [], []], scores: [10, 0, 0, -20], ctx: {} }, rec: { code: 'ABCD', no },
}, T + at * 6e4);

test('账号在这间房打过：游客登录后打完的那盘补一次，回到房间不会再记一遍', () => {
  const acct = over(S.empty(), 1, 0), guest = over(S.empty(), 2, 30);
  const m = J(netSince(T + 20 * 6e4)(pack(acct), pack(guest), 'a:x')[KEY], null);
  assert.equal(m.team.games.length, 2);
  assert.equal(m.rec.ABCD.no, 2);
  const seats = [0, 1, 2, 3].map((i) => ({ id: i ? 'p' + i : 'me', total: 0 }));
  S.missed(m, { code: 'ABCD', me: 'me', ended: false, rules: {}, record: { n: 2, games: [1, 2].map((no) => ({ no, at: T, rounds: 1, team: 1, seats })) } }, T + 40 * 6e4);
  assert.equal(m.team.games.length, 2);
});

test('登录以前打完的仍归游客；同一盘账号已经有了不重复', () => {
  const guest = over(S.empty(), 1, 0), acct = pack(S.empty());
  assert.equal(netSince(T + 20 * 6e4)(acct, pack(guest), 'a:x'), acct);
  const both = J(netSince(T - 6e4)(pack(over(S.empty(), 1, 0)), pack(guest), 'a:x')[KEY], null);
  assert.equal(both.team.games.length, 1);
});
