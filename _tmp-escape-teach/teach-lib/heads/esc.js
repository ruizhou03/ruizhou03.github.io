'use strict';
/* 逃跑牌别打早：甩锅 / 指定甩锅 / 跳过 / 转向 / 抽底 / 洗牌。一个局面一行输入，六个输出 = 现在打这种牌比「不打逃跑牌时线上出的那步」多拿多少名次分。 */
const { R, T, K } = require('../core.js');
module.exports = {
  name: 'esc', zh: '逃跑牌', OUT: 6, DIM: 320,
  brainFile: 'zhamao-brain-eschead.js', global: 'ZhamaoBrainEscHead', comment: '逃跑牌（甩锅 / 指定甩锅 / 跳过 / 转向 / 抽底 / 洗牌）现在打值不值',
  roll: 120, cleanRoll: 600, ratio: 1,
  modes: ['veto', 'full'],                       // veto = 只拦线上想打的；full = 网络说该打也主动打
  fxo: (tiers, margin, mode) => ({ escHead: tiers, escMargin: margin, escMode: mode || 'veto' }),
  isOn: (A) => A._teach.esc.on && A._teach.esc.mode !== 'off',
  // 规则照真人开房的大致比例：七成开交换（连逗猫棒），塞回看不看得出位置各一半
  rules: (mode, h) => Object.assign({ mode, swap: h % 100 < 70, swapDefuse: h % 100 < 70, insertSeen: (h >>> 8) % 2 === 0 }, mode === 'team' ? { teamForm: '2v2' } : {}),
  isFam: T.isEscMove,
  skip: (s, seat, v) => T.escForced(s, seat, v),   // 铁律强制逃跑的局面网络不管，也不造数据
  options: (s, seat, v) => T.escMoves(s, seat, v).map((x) => ({ m: x.m, k: x.k, t: x.m.target == null ? null : x.m.target })),
  rows(rec, v) {
    const oi = [-1, -1, -1, -1, -1, -1];
    for (let i = 0; i < rec.famN; i++) oi[rec.opts[i].k] = i;
    return [{ x: T.escVec(v), oi }];
  },
  choose(rec, P, margin, mode) {
    const p = P[0], liveFam = rec.live < rec.famN;
    if (mode !== 'full') return liveFam && p[rec.opts[rec.live].k] < -margin ? rec.ref : rec.live;
    let bi = -1, bv = -Infinity;
    for (let i = 0; i < rec.famN; i++) { const q = p[rec.opts[i].k]; if (q > bv) { bv = q; bi = i; } }
    if (bi >= 0 && bv > margin) return bi;
    return liveFam ? rec.ref : rec.live;
  },
  keep: 0.4,                                    // 逃跑牌几乎每回合都是候选：每局只留四成，多打几局，局面更杂
  inFamily: (row) => ['attack', 'tattack', 'skip', 'reverse', 'bottom', 'shuffle'].some((k) => row.s.hand[k] > 0),
  strict: (row) => [row.opts[row.a], row.opts[row.best], row.cur].some((d) => /^(attack|tattack|skip|reverse|bottom|shuffle)(→\d+)?$/.test(d || '')),
};
