'use strict';
/* 交换：要不要换 + 换给谁。每个可换的对象一行输入，一个输出 = 换给他比「不打交换时线上出的那步」多拿多少名次分。 */
const { R, T } = require('../core.js');
module.exports = {
  name: 'swap', zh: '交换', OUT: 1, DIM: 320,
  brainFile: 'zhamao-brain-swaphead.js', global: 'ZhamaoBrainSwapHead', comment: '交换要不要换、换给谁',
  roll: 100, cleanRoll: 500, ratio: 2,          // 每个选项推演几局（训练 / 考卷）；线上不想换的局面按「想换的 × ratio」抽
  modes: ['on'],
  fxo: (tiers, margin) => ({ swapHead: tiers, swapMargin: margin }),
  isOn: (A) => A._teach.swap.on && A._teach.swap.mode !== 'off',
  // 交换只在开了交换的局里有：全部开交换；85% 连逗猫棒一起换（真人开房基本都这样）；塞回看不看得出位置各一半
  rules: (mode, h) => Object.assign({ mode, swap: true, swapDefuse: h % 100 < 85, insertSeen: (h >>> 8) % 2 === 0 }, mode === 'team' ? { teamForm: '2v2' } : {}),
  isFam: T.isSwapMove,
  skip: () => false,
  options: (s, seat, v) => T.swapMoves(s, seat, v).map((m) => ({ m, k: 0, t: m.target })),
  rows(rec, v) {
    const base = T.peekVec(v), out = [];
    for (let i = 0; i < rec.famN; i++) out.push({ x: T.swapVec(v, rec.opts[i].t, base), oi: [i] });
    return out;
  },
  // P[r][0] = 第 r 个对象的预测。超过门槛就换给最好的；否则线上想换也不换
  choose(rec, P, margin) {
    let bi = -1, bv = -Infinity;
    for (let r = 0; r < P.length; r++) if (P[r][0] > bv) { bv = P[r][0]; bi = r; }
    if (bi >= 0 && bv > margin) return bi;
    return rec.live < rec.famN ? rec.ref : rec.live;
  },
  keep: 1,                                      // 候选局面留多少（1 = 全留）
  inFamily: (row) => row.s.hand.swap > 0,       // 真人考卷：手里有交换的出牌决定
  strict: (row) => [row.opts[row.a], row.opts[row.best], row.cur].some((d) => /^swap→\d+$/.test(d || '')),   // 其中「实际 / 更好 / 现行」有一个是打交换的
};
