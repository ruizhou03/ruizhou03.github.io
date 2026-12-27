'use strict';
// 会员中心写的天数：累计几天、再当几天升档（gongzhu-shop-pv.js）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.resolve(__dirname, '../assets/js/games/gongzhu-shop-pv.js'), 'utf8');
const pick = (re) => { const m = src.match(re); assert.ok(m, '找不到 ' + re); return m[0]; };
const DAY = 864e5;
const load = (days, on) => new Function('d', 'vipOn', 'vtick', 'GZVT', 'all',
  pick(/const vdays = .*;/) + pick(/const vtier = .*;/) + 'return { n: vdays(), tier: vtier() };')({ vacc: days * DAY }, () => on, () => {}, true, () => false);

test('正当着会员：刚开通是第 1 天，满 89 天进第 90 天就升铂金卡，满 179 天升黑金卡', () => {
  assert.deepEqual([0, 0.5, 1, 88.9, 89, 178.9, 179].map((x) => load(x, true)).map((r) => [r.n, r.tier]),
    [[1, 0], [1, 0], [2, 0], [89, 0], [90, 1], [179, 1], [180, 2]]);
});

test('已经到期：当满几天就是几天，不多数今天这一天', () => {
  assert.deepEqual([30, 30.01, 90, 180].map((x) => load(x, false)).map((r) => [r.n, r.tier]), [[30, 0], [30, 0], [90, 1], [180, 2]]);
});

test('「再当 N 天」= 离升档那天还差几天（第 89 天写再当 1 天）', () => {
  assert.ok(!/nx\[0\] - vd \+ 1/.test(src));
  assert.equal(90 - load(88.6, true).n, 1);
});

test('过期的重新开通还是原来那一档，会员中心写的倍数跟商店一样，不能写死金卡的', () => {
  assert.ok(!/VT_RATE\[0\]/.test(src));
});
