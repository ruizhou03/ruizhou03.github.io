'use strict';
/* 拱猪组队的战绩：单独一份，不碰经典的名次；每日任务 / 新手任务用的逐局流水照记；勋章只加和名次无关的四种 */
const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('path');
const G = (f) => path.resolve(__dirname, '../assets/js/games/gongzhu-' + f + '.js');
const S = require(G('stats')), C = require(G('rec-pv')), R = require(G('rules'));
require(G('medals'));
const M = globalThis.GongzhuMedals;

const T0 = Date.UTC(2026, 11, 26, 3), clone = (x) => JSON.parse(JSON.stringify(x));
// 一局：我吃到 mine 这些牌，四家得分 scores
const last = (roundNo, scores, mine) => ({ roundNo, scores, captured: [mine || [], [], [], []], ctx: {} });
// 打一整盘组队；rounds = [[四家得分, 我吃的牌]…]
function play(store, id, rounds, o) {
  const tot = [0, 0, 0, 0], all = [];
  rounds.forEach(([sc, mine], i) => {
    sc.forEach((v, k) => { tot[k] += v; }); all.push(sc);
    S.note(store, Object.assign({ mode: 'solo', id, rules: {}, totals: tot.slice(), last: last(i + 1, sc, mine), over: i === rounds.length - 1, losers: null, tiers: ['normal', 'normal', 'normal'],
      team: { tier: 'normal', scores: all.slice() } }, o), (o && o.t || T0) + i * 6e4);
  });
  return store;
}
// 一个打过不少经典的老玩家
const veteran = () => clone(S.normalize(S.demoStore(40, 387, T0 - 864e5)));

test('组队的盘单独存一份：赢 / 输 / 平、每局累计分差、吃到的牌', () => {
  const s = S.empty();
  play(s, 's:1', [[[-50, -10, -20, -20], [R.PIG]], [[100, -40, 0, -60], [R.SHEEP]], [[0, -100, 0, -100]]]);
  play(s, 's:2', [[[-100, 0, 0, 0]]]);
  play(s, 's:3', [[[-50, -25, 0, -25]]]);
  assert.equal(s.games.length, 0);
  assert.deepEqual(s.team.games.map((g) => g.w), [1, -1, 0]);
  const g = s.team.games[0];
  assert.deepEqual(g.d, [-40, 160, 360]);
  assert.deepEqual([g.n, g.seen, g.k, g.m, g.eatPig, g.sheep], [3, 3, 'normal', 's', 1, 1]);
  assert.deepEqual(g.tot, [50, -150, -20, -180]);
  const d = C.calcTeam(s, 'all', S);
  assert.deepEqual([d.games, d.rounds, d.w, d.best.back, d.best.run], [3, 5, [1, 1, 1], 1, 1]);
  assert.deepEqual(d.best.hi, { n: 360, t: g.t });
});

test('老玩家打了组队：经典的战绩一个数都不变', () => {
  const s = veteran(), before = clone(s), sum = S.summarize(s), cal = ['all', 'solo', 'net'].map((m) => C.calc(s, m, S));
  play(s, 's:9', [[[-100, 0, 0, 0], [R.PIG]], [[50, 0, 0, 0], [R.SHEEP]]]);
  ['games', 'fold', 'abandoned', 'live'].forEach((k) => assert.deepEqual(s[k], before[k], k));
  const now = S.summarize(s);
  Object.keys(sum).filter((k) => !['team', 'rx'].includes(k)).forEach((k) => assert.deepEqual(now[k], sum[k], k));
  assert.deepEqual(['all', 'solo', 'net'].map((m) => C.calc(s, m, S)), cal);
});

test('没打完就换了一盘：两种玩法互不相干，经典不会因此多一盘「放弃」', () => {
  const s = S.empty(), base = { mode: 'solo', rules: {}, totals: [0, 0, 0, 0], over: false, losers: null, tiers: null };
  S.note(s, Object.assign({}, base, { id: 's:1', last: last(1, [0, 0, 0, 0]) }), T0);
  S.note(s, Object.assign({}, base, { id: 's:2', last: last(1, [0, 0, 0, 0]), team: { tier: 'hard', scores: [[0, 0, 0, 0]] } }), T0 + 1);
  S.note(s, Object.assign({}, base, { id: 's:3', last: last(1, [0, 0, 0, 0]), team: { tier: 'hard', scores: [[0, 0, 0, 0]] } }), T0 + 2);
  assert.equal(s.abandoned, 0);
  assert.equal(s.live.solo.id, 's:1');
  assert.equal(s.team.live.solo.id, 's:3');
  S.reconcile(s, 's:1', T0 + 3, 's:3');
  assert.deepEqual([s.live.solo.id, s.team.live.solo.id], ['s:1', 's:3']);
  S.reconcile(s, 's:1', T0 + 4, null);
  assert.deepEqual([s.live.solo.id, s.team.live.solo, s.abandoned], ['s:1', null, 0]);
});

test('联机两局之间换了玩法：同一盘接着记，刚打完那局不重复，也不算中途放弃', () => {
  const s = S.empty(), a = [-100, 0, 0, 0], b = [30, -50, 20, 0], add = (x, y) => x.map((v, i) => v + y[i]);
  const n = (team, no, sc, tot, over) => S.note(s, { mode: 'net', id: 'n:1234:1:x', rules: { end: 'none' }, totals: tot, last: last(no, sc, []), over: !!over, losers: [], tiers: null, team: team ? { tier: undefined, scores: [a, b].slice(0, no) } : null }, T0 + no);
  n(false, 1, a, a); n(true, 1, a, a);   // 换玩法后整桌重画，第 1 局会再报一次
  assert.deepEqual([s.rx.length, s.cum.r, s.live.net], [1, 1, null]);
  n(true, 2, b, add(a, b), true);
  assert.deepEqual([s.rx.length, s.games.length, s.team.games.length, s.team.games[0].seen, s.team.games[0].n, s.abandoned], [2, 0, 1, 2, 2, 0]);
});

test('任务用的逐局流水：组队的局照记，重复调用不多记', () => {
  const s = S.empty();
  play(s, 's:1', [[[-100, 0, 0, 0], [R.PIG]], [[100, 0, 0, 0], [R.SHEEP]]]);
  play(s, 's:1', [[[-100, 0, 0, 0], [R.PIG]], [[100, 0, 0, 0], [R.SHEEP]]]);
  assert.equal(s.team.games.length, 1);
  assert.deepEqual([s.rx.length, s.rx.filter((x) => x.pig).length, s.rx.filter((x) => x.sh).length], [2, 1, 1]);
  assert.deepEqual([s.cum.r, s.cum.sh, s.cum.fi, s.cum.ps], [2, 1, 1, 1]);
});

test('勋章：盘数 / 片猪不沾 / 全红 / 吃羊连组队一起数，和名次有关的四种不动', () => {
  const s = veteran(), a = M.state(S.summarize(s));
  const free = [[0, -100, 0, 0]];
  play(s, 's:11', [[[100, 0, 0, 0], [R.SHEEP]], free, free]);
  const b = M.state(S.summarize(s)), v = (l, k) => l.find((x) => x.sid === k).v;
  assert.equal(v(b, 'games'), v(a, 'games') + 1);
  assert.equal(v(b, 'clean'), v(a, 'clean') + 1);
  assert.equal(v(b, 'sheep'), v(a, 'sheep') + 1);
  ['top', 'hard', 'safe', 'net'].forEach((k) => assert.equal(v(b, k), v(a, k), k));
});

test('勋章两个组队系列：数的是组队赢几盘、翻盘几次，经典打再多也不动', () => {
  const v = (s) => Object.fromEntries(M.state(S.summarize(s)).filter((x) => /^tm/.test(x.sid)).map((x) => [x.sid, [x.v, x.tier]]));
  assert.deepEqual(v(veteran()), { tmwin: [0, 0], tmback: [0, 0] });
  const s = veteran(), WIN = [[[100, 0, 0, 0]]], LOSE = [[[-100, 0, 0, 0]]], BACK = [LOSE[0], [[300, 0, 0, 0]]], BLOWN = [WIN[0], [[-300, 0, 0, 0]]];
  play(s, 's:1', LOSE); play(s, 's:2', BLOWN);
  assert.deepEqual(v(s), { tmwin: [0, 0], tmback: [0, 0] });
  play(s, 's:3', WIN);
  assert.deepEqual(v(s), { tmwin: [1, 1], tmback: [0, 0] });
  play(s, 's:4', BACK, { t: T0 + 864e5 });
  assert.deepEqual(v(s), { tmwin: [2, 1], tmback: [1, 1] });
  const d = C.dates(s, S, M);
  assert.deepEqual([d.tmwin[0], d.tmback[0]], [T0, T0 + 864e5 + 6e4]);
  for (let i = 0; i < 18; i++) play(s, 's:b' + i, i < 9 ? BACK : WIN);
  assert.deepEqual(v(s), { tmwin: [20, 2], tmback: [10, 2] });
  assert.deepEqual(M.SERIES.filter((x) => /^tm/.test(x[0])).map((x) => x[3].map((t) => t[2])), [[1, 20, 100], [1, 10, 50]]);
});

test('每日任务认得出组队的局、我方赢没赢；经典的局不带记号', () => {
  const s = S.empty();
  assert.equal(S.teamPlayed(s), false);
  S.note(s, { mode: 'solo', id: 's:0', rules: { end: 'none' }, totals: [100, 0, 0, 0], last: last(1, [100, 0, 0, 0]), over: false, losers: null, tiers: ['easy', 'easy', 'easy'] }, T0);
  assert.deepEqual([S.teamPlayed(s), 'tm' in s.rx[0], 'tw' in s.rx[0]], [false, false, false]);
  play(s, 's:1', [[[-100, 0, 50, 0]], [[-100, 0, 150, 0]], [[0, 50, 50, 0]]]);   // 输、赢（自己负分、队友拉回来）、平
  assert.deepEqual(s.rx.slice(1).map((x) => [x.tm, x.tw]), [[1, 0], [1, 1], [1, 0]]);
  assert.equal(S.teamPlayed(s), true);
});

test('新手「组队打满 1 局」：一盘没打完、只打完一局也算；换了一盘以后还记得', () => {
  const s = S.empty(), snap = (id, n, over) => ({ mode: 'solo', id, rules: {}, totals: [0, 0, 0, 0], last: last(n, [0, 0, 0, 0]), over, losers: null, tiers: null, team: { tier: 'easy', scores: [[0, 0, 0, 0]] } });
  S.note(s, snap('s:1', 1, false), T0);
  assert.equal(S.teamPlayed(s), true);
  assert.equal(S.teamPlayed(clone(S.normalize(clone(s)))), true);
  assert.equal(S.teamPlayed(null), false);
});

test('勋章哪天拿到：组队的盘按时间插进去；没打过组队时和原来一样', () => {
  const s = S.empty();
  play(s, 's:1', [[[0, 0, 0, 0]]], { t: T0 });
  S.note(s, { mode: 'solo', id: 's:2', rules: { end: 'rounds10' }, totals: [100, 0, 0, 0], last: last(1, [100, 0, 0, 0], [R.SHEEP]), over: true, losers: null, tiers: ['easy', 'easy', 'easy'] }, T0 + 864e5);
  const d = C.dates(s, S, M);
  assert.equal(d.games[0], T0);
  assert.equal(d.sheep[0], T0 + 864e5);
  const off = C.dates(s, Object.assign({}, S, { teamView: false }), M);
  assert.equal(off.games[0], T0 + 864e5);
});

test('联机补记：房间战绩里带 team 的盘进组队那一份，不进经典', () => {
  const s = S.empty(), seat = (id, total) => ({ id, total, isAi: false });
  const rec = (n, games) => ({ n, games });
  S.missed(s, { code: 'AB', me: 'me', record: rec(0, []), rules: {}, ended: false }, T0);
  S.missed(s, { code: 'AB', me: 'me', record: rec(2, [
    { no: 1, team: 3, rounds: 3, endedBy: 'rule', at: T0 + 1, seats: [seat('x', -100), seat('me', 50), seat('y', -100), seat('z', 20)] },
    { no: 2, rounds: 4, endedBy: 'rule', at: T0 + 2, seats: [seat('x', -100), seat('me', 50), seat('y', -100), seat('z', 20)] }]), rules: {}, ended: false }, T0 + 3);
  assert.equal(s.games.length, 1);
  assert.equal(s.team.games.length, 1);
  assert.deepEqual([s.team.games[0].w, s.team.games[0].k, s.team.games[0].tot], [1, 'net', [50, -100, 20, -100]]);
});

test('超过 500 盘：折起来的组队盘总数接得上', () => {
  const s = S.empty();
  for (let i = 0; i < 510; i++) play(s, 's:' + i, [[i % 3 ? [100, 0, 0, 0] : [-100, 0, 0, 0]]], { t: T0 + i * 1e3 });
  assert.equal(s.team.games.length, 500);
  const d = C.calcTeam(s, 'all', S);
  assert.deepEqual([d.games, d.w], [510, [340, 0, 170]]);
  assert.deepEqual(C.calcTeam(s, 'solo', S).w, [340, 0, 170]);
  assert.equal(S.normalize(clone(s)).team.fold.games, 10);
});

test('没打过组队的存档读进来再写回去，不多出东西', () => {
  const s = veteran();
  assert.equal('team' in S.normalize(clone(s)), false);
});
