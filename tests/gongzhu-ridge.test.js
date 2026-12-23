'use strict';
/* 拱猪战绩页 / 流水页的山脊走势（assets/js/games/gongzhu-ridge-pv.js）：线要过每个点，中间不许冲出两头（不然余额看着像多过 / 少过） */
const assert = require('node:assert/strict');
const test = require('node:test');
require('../assets/js/games/gongzhu-ridge-pv.js');
const { smooth, steps } = globalThis.GongzhuRidge;

test('光滑线过每个点，相邻两点之间不高过也不低过这两点', () => {
  for (const ys of [[5, 5, 5], [10, 80, 20, 25, 25, 90, 0], [0, 100, 99, 98, 3], Array.from({ length: 40 }, (_, i) => (i * 7919) % 113)]) {
    const P = ys.map((y, i) => [30 + i * 15, y]), c = smooth(P);
    P.forEach((p) => assert.ok(Math.abs(c.y(p[0]) - p[1]) < 1e-9));
    for (let i = 1; i < P.length; i++) for (let k = 0; k <= 10; k++) {
      const y = c.y(P[i - 1][0] + 1.5 * k), lo = Math.min(P[i - 1][1], P[i][1]), hi = Math.max(P[i - 1][1], P[i][1]);
      assert.ok(y >= lo - 1e-6 && y <= hi + 1e-6, ys.join() + ' @' + i);
    }
  }
});

test('只有一个点也画得出来；当天的台阶线停在每一笔之后的余额上', () => {
  assert.equal(smooth([[50, 20]]).y(80), 20);
  const c = steps([[0, 10], [40, 30], [40, 25], [90, 60]], 120);
  assert.deepEqual([c.y(0), c.y(39), c.y(41), c.y(89), c.y(95), c.y(120)], [10, 10, 25, 25, 60, 60]);
  assert.ok(!/NaN/.test(c.s));
});
