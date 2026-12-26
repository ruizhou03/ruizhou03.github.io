'use strict';
/* 拱猪新版战绩 / 勋章页的数（assets/js/games/gongzhu-rec-pv.js 的纯函数） */
const assert = require('node:assert/strict');
const test = require('node:test');
const S = require('../assets/js/games/gongzhu-stats.js');
const { calc, dates, near } = require('../assets/js/games/gongzhu-rec-pv.js');
require('../assets/js/games/gongzhu-medals.js');
const M = globalThis.GongzhuMedals;

const G = (i, o) => Object.assign({ t: 1000 + i, m: 's', tiers: ['normal', 'normal', 'normal'], rules: {}, tot: [100, -50, -80, -200], rank: 1, pig: false, stop: false,
  n: 4, seen: 4, ah: 0, gs: 0, eatPig: 1, sheep: 1, dbl: 1, auto: 0, z: 0, ex: 0, fr: 0 }, o);
const store = (games, fold) => Object.assign(S.empty(), { games, fold: fold || null });

test('名次 / 每局几率 / 最好成绩；叫停的盘不算名次和得分', () => {
  const d = calc(store([G(0), G(1), G(2, { rank: 4, pig: true, tot: [-300, 0, 0, 0], eatPig: 3, z: 1 }), G(3, { stop: true, rank: 1, tot: [9999, 0, 0, 0] }), G(4, { tot: [250, 0, 0, 0], ah: 1 })]), 'all', S);
  assert.deepEqual([d.games, d.ranked, d.rounds], [5, 4, 20]);
  assert.deepEqual(d.dist, [3, 0, 0, 1]);
  assert.equal(d.avgRank, 7 / 4);
  assert.equal(d.top2, 3 / 4);
  assert.equal(d.pig, 7 / 20);
  assert.equal(d.zero, 1 / 20);
  assert.deepEqual([d.best.hi.n, d.best.win, d.best.safe, d.best.ah], [250, 2, 2, 1]);
  assert.equal(d.trend.length, 4);
  assert.equal(d.list[0].t, 1004);   // 最近的在前
});

test('单机 + 联机 = 全部；档位只剩自己那边的', () => {
  const l = []; for (let i = 0; i < 30; i++) l.push(G(i, i % 3 ? {} : { m: 'n', tiers: null, rank: 1 + i % 4 }));
  const [a, s, n] = ['all', 'solo', 'net'].map((m) => calc(store(l), m, S));
  assert.equal(s.games + n.games, a.games);
  assert.deepEqual(a.dist, s.dist.map((x, i) => x + n.dist[i]));
  assert.deepEqual(n.tiers.map((t) => t.k), ['net']);
  assert.deepEqual(a.tiers.map((t) => t.k), ['normal', 'net']);
});

test('超过 500 盘折叠掉的老盘：总数和名次照样算上，存档不被改动', () => {
  const l = []; for (let i = 0; i < 620; i++) l.push(G(i, { m: i % 4 ? 's' : 'n', tiers: i % 4 ? ['hard', 'hard', 'hard'] : null, rank: 1 + i % 4, pig: i % 4 === 3 }));
  const fold = l.slice(0, 120).reduce(S.step, S.emptyAgg()), st = store(l.slice(120), fold), was = JSON.stringify(st);
  const a = calc(st, 'all', S), whole = calc(store(l), 'all', S);
  assert.deepEqual([a.games, a.rounds, a.dist, a.pig, a.avgRank], [whole.games, whole.rounds, whole.dist, whole.pig, whole.avgRank]);
  const s = calc(st, 'solo', S), n = calc(st, 'net', S);
  assert.equal(s.games + n.games, 620);
  assert.deepEqual(n.dist, calc(store(l), 'net', S).dist);
  dates(st, S, M);
  assert.equal(JSON.stringify(st), was);
});

test('折叠掉的老盘里的最高得分、连续第一、一分不吃也不丢（以前打到第 501 盘最好成绩反而变低）', () => {
  const rows = (f) => { const l = []; for (let i = 0; i < 620; i++) l.push(G(i, Object.assign({ m: i % 5 ? 's' : 'n', tot: [i % 90 - 40, 0, 0, 0], rank: 2, z: i % 7 ? 0 : 1 }, f(i)))); return l; };
  const l = rows((i) => (i === 21 ? { tot: [900, 0, 0, 0] } : i === 25 ? { tot: [700, 0, 0, 0] } : i > 40 && i < 52 ? { rank: 1 } : i > 116 && i < 124 ? { rank: 1 } : i < 10 ? { z: null } : {}));
  const st = store(l.slice(120), l.slice(0, 120).reduce(S.step, S.emptyAgg()));
  ['all', 'solo', 'net'].forEach((m) => {
    const a = calc(st, m, S), w = calc(store(l), m, S);
    assert.deepEqual([a.best.hi, a.best.win], [w.best.hi, w.best.win], m);
  });
  assert.equal(calc(st, 'all', S).best.hi.n, 900); assert.equal(calc(st, 'net', S).best.hi.n, 700); assert.equal(calc(st, 'all', S).best.win, 11);
  assert.equal(calc(st, 'all', S).zero, calc(store(l), 'all', S).zero);
  const old = JSON.parse(JSON.stringify(st)); delete old.fold.top; delete old.fold.z; delete old.fold.zs;   // 改之前就折起来的存档：从留着明细的盘接着算
  const o = calc(old, 'all', S); assert.equal(o.best.hi.n, 49); assert.ok(o.zero > 0 && o.zero < 1);
});

test('没有逐局明细（联机补记的盘）、空战绩不出错', () => {
  const d = calc(store([G(0, { seen: 0, eatPig: 0, z: 0 })]), 'all', S);
  assert.equal(d.pig, null); assert.equal(d.zero, null);
  const e = calc(store([]), 'all', S);
  assert.deepEqual([e.games, e.avgRank, e.top2, e.best.hi], [0, null, null, null]);
});

test('勋章哪天拿到：和现在的档位对得上，没拿到的是 0', () => {
  const l = []; for (let i = 0; i < 60; i++) l.push(G(i, { rank: i % 3 ? 2 : 1 }));
  const st = store(l), D = dates(st, S, M), ss = M.state(S.summarize(st));
  assert.equal(D.games[0], 1000); assert.equal(D.games[1], 1049); assert.equal(D.games[2], 0);   // 第 1 盘、第 50 盘
  assert.equal(D.top[1], 1057);   // 第 20 个第一
  ss.forEach((x) => D[x.sid].forEach((t, i) => assert.equal(!!t, i < x.tier, x.sid + i)));
  const f = dates(store(l.slice(20), l.slice(0, 20).reduce(S.step, S.emptyAgg())), S, M);   // 折叠过的：头一枚的日子从老徽章接上
  assert.equal(f.games[0], 1000); assert.equal(f.games[1], 1049);
});

test('下一个：离得最近的；全拿齐了就没有', () => {
  assert.equal(near([{ sid: 'a', tier: 1, k: 0.4 }, { sid: 'b', tier: 2, k: 0.9 }, { sid: 'c', tier: 3, k: 1 }]).sid, 'b');
  assert.equal(near([{ sid: 'c', tier: 3, k: 1 }]), null);
});
