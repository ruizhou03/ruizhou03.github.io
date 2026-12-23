'use strict';
/* 拱猪猪币流水（assets/js/games/gongzhu-ledger.js）：归类、合成一盘、按时间画的走势，三处数字要对得上 */
const assert = require('node:assert/strict');
const test = require('node:test');
const L = require('../assets/js/games/gongzhu-ledger.js');

const at = (d, h, m, s) => new Date(2026, 11, d, h, m || 0, s || 0).getTime();
const NOW = at(23, 18, 40);
const acct = (rows) => ({ coins: rows.reduce((a, x) => a + x[2], 0), led: rows.map(([t, why, n, x]) => Object.assign({ t, why, n }, x)) });
const sum = (l) => l.reduce((a, x) => a + x.n, 0);

const GAME = [
  [at(20, 10), '新手礼', 10000],
  [at(21, 9), '普通场入场 · 3 局', -100],
  [at(21, 9, 3), '普通场第 1 局', 300],
  [at(21, 9, 4), '记牌器', -100],
  [at(21, 9, 6), '普通场第 2 局', 0],
  [at(21, 9, 9), '普通场第 3 局', -200],
  [at(21, 9, 10), '名次奖', 900],
  [at(23, 8), '签到', 500],
  [at(23, 8) + 1, '会员加成', 100, { k: 'sg' }],
  [at(23, 8, 5), '打满 3 局', 300],
  [at(23, 8, 5) + 1, '会员加成', 60, { k: 'tk' }],
];

test('入场 → 各局 → 名次奖合成一盘，中间买的道具单列，会员加成并进前一笔', () => {
  const b = L.build(acct(GAME), NOW), g = b.items.find((x) => x.cat === 'game');
  assert.deepEqual([g.name, g.plan, g.rounds, g.n, g.bal], ['普通场', 3, 3, 900, 10800]);
  assert.deepEqual(b.items.map((x) => [x.cat, x.name, x.n]), [['task', '打满 3 局', 360], ['sign', '签到', 600], ['game', '普通场', 900], ['shop', '记牌器', -100], ['gift', '新手礼', 10000]]);
  assert.equal(b.items[1].vip, 100);
  assert.equal(b.items[0].bal, 11760);
});

test('中途离开、机器人代打、名次奖翻倍都算对局，不会跑进礼包', () => {
  for (const w of ['普通场中途离开 · 名次', '高手场第 4 局 · 机器人代打', '名次奖翻倍', '当猪少扣', '当猪']) assert.equal(L.catOf({ why: w, n: 100 }), 'game', w);
  for (const [w, n, c] of [['会员 30 天', -30000, 'shop'], ['会员续费 2 个月', -49998, 'shop'], ['商店 · 墨金', -10000, 'shop'], ['救济粮', 3000, 'gift'], ['兑换码 PLAY4FUN', 10000, 'gift'],
    ['勋章 · 旗开得胜', 1000, 'medal'], ['新手任务 · 打满 1 局', 200, 'task'], ['连签补差', 300, 'sign'], ['绑定邮箱', 5000, 'gift']]) assert.equal(L.catOf({ why: w, n }), c, w);
});

test('近 7 天：每天一个点、没动的日子也占一格，横轴写日期', () => {
  const v = L.view(L.build(acct(GAME), NOW), 'd7', NOW);
  assert.deepEqual(v.xt.map((x) => x.label), ['12/20', '12/21', '12/22', '今天']);
  assert.deepEqual(v.pts.map((p) => p.v), [10000, 10800, 10800, 11760]);
  assert.equal(v.net, 11760);
});

test('每个时间段：起点余额 + 增减 = 现在的余额；收支各类加起来 = 增减', () => {
  const rows = GAME.concat(Array.from({ length: 200 }, (_, i) => [at(23, 1) - i * 7.3 * 3600000, i % 3 ? '签到' : '救济粮', (i % 7) * 100 - 200])).filter((x) => x[0] <= NOW);
  const s = acct(rows), b = L.build(s, NOW);
  for (const r of ['d1', 'd7', 'd30', 'all']) {
    const v = L.view(b, r, NOW);
    assert.equal(v.pts[v.pts.length - 1].v, s.coins, r + ' 终点');
    assert.equal(sum(v.cats), v.net, r + ' 收支');
    assert.equal(sum(v.list), v.net, r + ' 明细');
    assert.equal(sum(v.pts), v.net, r + ' 图上各点的增减');
    v.pts.forEach((p, i) => assert.ok(p.x >= 0 && p.x <= 1 && (!i || p.x >= v.pts[i - 1].x), r + ' 横轴往右走'));
    if (r !== 'all') assert.equal(v.pts[0].v - v.pts[0].n, s.coins - v.net, r + ' 起点');
  }
});

test('跨零点的一盘整盘算在打完那天，今天的图从 0:00 起', () => {
  const s = acct([[at(20, 10), '新手礼', 10000], [at(22, 23, 55), '普通场入场 · 1 局', -100], [at(23, 0, 2), '普通场第 1 局', 400]]);
  const v = L.view(L.build(s, NOW), 'd1', NOW);
  assert.equal(v.net, 300);
  assert.deepEqual(v.pts.map((p) => [p.x > 0 ? 1 : 0, p.v]), [[0, 10000], [0, 9900], [1, 10300]]);
  assert.equal(v.xt[0].label, '0:00');
  assert.equal(v.xt[v.xt.length - 1].label, '现在');
});

test('刚来的新号、时钟往回拨过的账、久了的账都画得出来', () => {
  const one = L.view(L.build(acct([[NOW, '新手礼', 10000]]), NOW), 'd7', NOW);
  assert.ok(one.step && one.pts.length === 1 && one.pts[0].v === 10000);
  const skew = L.build(acct([[at(20, 10), '新手礼', 10000], [at(25, 10), '签到', 300]]), NOW);
  assert.equal(L.view(skew, 'd1', NOW).net, 300);
  const long = acct(Array.from({ length: 900 }, (_, i) => [NOW - i * 86400000 * 0.8, '签到', 300]));
  const v = L.view(L.build(long, NOW), 'all', NOW);
  assert.ok(v.pts.length <= 100 && v.xt.length <= 6);
  assert.equal(sum(v.pts), v.net);
});

test('纵轴是整数线、盖得住数据、不会低于 0', () => {
  for (const [vals, want] of [[[10000], 3], [[0], 2], [[0, 300], 2], [[13440, 21820], 3], [[89420, 113420], 3], [[9900, 1204500], 3]]) {
    const y = L.ticks(vals, want);
    assert.ok(y[0] >= 0 && y[0] <= Math.min(...vals) && y[y.length - 1] >= Math.max(...vals) && y.length >= 2 && y.length <= 6, JSON.stringify([vals, y]));
    y.forEach((n) => assert.equal(n, Math.round(n)));
  }
});
