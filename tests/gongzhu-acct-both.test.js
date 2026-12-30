// 同一个账号两边都打过，合成一份（assets/js/games/gongzhu-acct-pv.js 的 bothOf）：两边打的都在、一笔不重。
// 运行：node --test tests/gongzhu-acct-both.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../assets/js/games/gongzhu-acct-pv.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a + ' 换了地方'); return src.slice(i, j); };
const J = (t, d) => { try { const x = JSON.parse(t); return x == null ? d : x; } catch (_) { return d; } };
const bothOf = new Function('J', 'looksOn', 'root', "const NICK = 'gz.nick.v1', ACCT = 'gz.acct.v1', GID = 'gz.gid.v1';" +
  cut("  const STATS = 'gz.stats.v1';", '  /* 2026-12-23 用户：「进度回来了」写明') + cut('  function addOwn(sh, a)', '  // 账号设密码时送的') + '; return bothOf;')(J, () => null, {});

const T = Date.now() - 6 * 3600e3, D = 864e5;
const make = () => ({
  'gz.mepv.v1': { coins: 12000, streak: 1, last: 5, e1: 1, led: [{ t: T - 9e6, why: '新手礼', n: 10000 }, { t: T - 8e6, why: '普通场第 1 局', n: 2000 }] },
  'gz.stats.v1': { v: 1, games: [{ t: T - 8e6, m: 's', tot: [1, 2, 3, 4], n: 3 }], fold: null, abandoned: 0, live: { solo: null, net: null }, done: { 's:1': T - 8e6 }, ec1: 1 },
  'gz.shop.v1': { own: { felt: ['a'] }, vip: T + 5 * D, vacc: 0 }, 'gz.acct.v1': { gift: 1 }, 'gz.nick.v1': '旺仔',
});
const edit = (f) => { const x = make(); f(x['gz.mepv.v1'], x['gz.stats.v1'], x['gz.shop.v1'], x); return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])); };
const pay = (m, at, why, n, o) => { m.coins += n; m.led.push(Object.assign({ t: T + at, why, n }, o)); };
const game = (s, at, id, tot) => { s.games.push({ t: T + at, m: 's', tot: [tot, 0, 0, 0], n: 3 }); s.done[id] = T + at; };
const open = (d) => ({ m: J(d['gz.mepv.v1']), s: J(d['gz.stats.v1']), sh: J(d['gz.shop.v1']), a: J(d['gz.acct.v1']) });
// 谁是本机、谁是服务器，结果的钱和盘数都一样
const both = (a, b) => { const x = open(bothOf(a, b)), y = open(bothOf(b, a)); assert.equal(x.m.coins, y.m.coins); assert.deepEqual(x.m.led.map((l) => l.t), y.m.led.map((l) => l.t)); assert.equal(x.s.games.length, y.s.games.length); assert.equal(x.sh.vip, y.sh.vip); return x; };

test('两边各打了几盘：都留下，猪币是两边的输赢都算上', () => {
  const a = edit((m, s) => { pay(m, 1000, '普通场第 1 局', 500); game(s, 1000, 's:2', 10); });
  const b = edit((m, s) => { pay(m, 2000, '普通场第 1 局', -300); game(s, 2000, 's:3', 20); pay(m, 3000, '普通场第 1 局', 500); game(s, 3000, 's:4', 30); });
  const x = both(a, b);
  assert.equal(x.m.coins, 12700); assert.equal(x.s.games.length, 4);
  assert.deepEqual(x.s.games.map((g) => g.t), x.s.games.map((g) => g.t).sort((p, q) => p - q));
});

test('同一天两边都签了到、领了同一条任务、拿了同一枚勋章：只算一次，跟着的会员加成也是', () => {
  const claim = (at) => (m) => { pay(m, at, '签到', 100, { d: 7 }); pay(m, at + 1, '会员加成', 50, { d: 7, k: 'sg' }); pay(m, at + 10, '打满 3 局', 300); pay(m, at + 11, '会员加成', 60, { k: 'tk' }); pay(m, at + 20, '勋章 · 头名', 200); };
  const x = both(edit(claim(1000)), edit(claim(5000)));
  assert.equal(x.m.coins, 12710); assert.equal(x.m.led.length, 7);
});

test('同一件外观两边都买了：只收一次钱；各买各的都归他', () => {
  const buy = (at, id) => (m, s, sh) => { pay(m, at, '商店 · ' + id, -1000); sh.own.felt.push(id); };
  assert.equal(both(edit(buy(1, 'b')), edit(buy(2, 'b'))).m.coins, 11000);
  const x = both(edit(buy(1, 'b')), edit(buy(2, 'c')));
  assert.equal(x.m.coins, 10000); assert.deepEqual(x.sh.own.felt.sort(), ['a', 'b', 'c']);
});

test('会员：一边续了用晚的；两边都续了天数接着加', () => {
  const rn = (at, n) => (m, s, sh) => { pay(m, at, '会员续费 ' + n + ' 个月', -1000 * n); sh.vip += n * 30 * D; };
  assert.equal(both(edit(rn(1, 1)), edit(() => {})).sh.vip, T + 35 * D);
  assert.equal(both(edit(rn(1, 1)), edit(rn(2, 2))).sh.vip, T + 95 * D);
});

test('合过以后再碰一次，不会多算', () => {
  const a = edit((m, s) => { pay(m, 1000, '普通场第 1 局', 500); game(s, 1000, 's:2', 10); }), b = edit((m, s) => { pay(m, 2000, '普通场第 1 局', 700); game(s, 2000, 's:3', 20); });
  const x = bothOf(a, b), y = open(bothOf(x, b)), z = open(bothOf(a, x));
  [y, z].forEach((q) => { assert.equal(q.m.coins, 13200); assert.equal(q.s.games.length, 3); });
});

test('同一盘在两边都打完了：战绩只记一盘', () => {
  const x = both(edit((m, s) => game(s, 1000, 's:2', 10)), edit((m, s) => game(s, 2000, 's:2', 20)));
  assert.equal(x.s.games.length, 2);
});

test('两台手机同一刻各打完一盘、是两盘不同的牌：已经合过的那边再合一次，两盘都在', () => {
  const one = edit((m, s) => game(s, 1000, 's:2', 10)), two = edit((m, s) => game(s, 1000, 's:3', 20));
  const x = both(bothOf(one, two), edit((m, s) => { game(s, 1000, 's:3', 20); game(s, 2000, 's:4', 30); }));
  assert.deepEqual(x.s.games.map((g) => g.tot[0]).sort(), [10, 20, 30, open(edit(() => {})).s.games[0].tot[0]].sort());
});

test('同一盘在两台手机上各打完一次：每一局、名次奖都只算一遍，跟着后打完的那份', () => {
  const rd = (m, at, no, n) => pay(m, at, '普通场第 ' + no + ' 局', n, { g: '2:' + no });
  const one = edit((m, s) => { rd(m, 1000, 2, 500); rd(m, 2000, 3, 700); pay(m, 2001, '名次奖', 900, { g: '2:e', r: 1 }); game(s, 2001, 's:2', 10); });
  const two = edit((m, s) => { rd(m, 5000, 2, -300); rd(m, 6000, 3, 100); pay(m, 6001, '当猪', -300, { g: '2:e', r: 4 }); game(s, 6001, 's:2', 20); });
  const half = edit((m) => rd(m, 1500, 2, -400)), x = both(one, two), y = both(half, two);
  assert.equal(x.m.coins, 11500); assert.equal(x.s.games.length, 2); assert.equal(x.s.games[1].tot[0], 20);
  assert.equal(y.m.coins, 11500); assert.equal(y.s.games.length, 2);
});

test('没打完的一盘：另一边已经打完就收掉；只有一边有就留着', () => {
  const on = (at) => (m, s, sh, d) => { d['gz.match.v1'] = { match: { seed: 2, roundNo: 2 } }; s.live.solo = { id: 's:2', at: T + at, r: { 1: {} } }; pay(m, at, '普通场第 1 局', 100); };
  const fin = edit((m, s) => { pay(m, 500, '普通场第 1 局', 100); game(s, 9000, 's:2', 10); }), x = bothOf(edit(on(99000)), fin);
  const later = edit((m, s) => { pay(m, 99999, '普通场第 1 局', 100); game(s, 99999, 's:9', 10); }), y = bothOf(edit(on(1000)), later);
  assert.equal(x['gz.match.v1'], undefined); assert.equal(open(x).s.live.solo, null);
  assert.equal(J(y['gz.match.v1']).match.seed, 2); assert.equal(open(y).s.live.solo.id, 's:2');
});

test('一台经典没打完、另一台组队没打完：两盘都留着', () => {
  const classic = edit((m, s, sh, d) => { d['gz.match.v1'] = { match: { seed: 5, roundNo: 2 } }; pay(m, 900, '普通场入场 · 3 局', -100); s.live.solo = { id: 's:5', at: T + 1000, r: { 1: {} } }; pay(m, 1000, '普通场第 1 局', 100); });
  const team = edit((m, s, sh, d) => { d['gz.tmatch.v1'] = { match: { seed: 6, roundNo: 2 } }; s.team = { games: [], fold: null, live: { solo: { id: 's:6', at: T + 2000, r: { 1: {} } }, net: null } }; pay(m, 1900, '组队普通场入场 · 6 局', -100); pay(m, 2000, '组队普通场第 1 局', 100); });
  [bothOf(classic, team), bothOf(team, classic)].forEach((x) => { assert.equal(J(x['gz.match.v1']).match.seed, 5); assert.equal(J(x['gz.tmatch.v1']).match.seed, 6); assert.equal(open(x).s.live.solo.id, 's:5'); assert.equal(open(x).s.team.live.solo.id, 's:6'); });
});

test('战绩超过 500 盘、老的已经折叠：照样合', () => {
  const big = (f) => edit((m, s) => { s.games = Array.from({ length: 500 }, (_, i) => ({ t: T - 9e6 + i, m: 's', tot: [i, 0, 0, 0], n: 3 })); s.fold = { games: 40 }; f(m, s); });
  const x = both(big((m, s) => { s.games.shift(); s.fold.games++; game(s, 1000, 's:2', 10); }), big((m, s) => game(s, 2000, 's:3', 10)));
  assert.equal(x.s.fold.games + x.s.games.length, 542);
});

test('不是从同一份打下来的：不合，照旧问', () => {
  const a = edit((m) => { m.led.forEach((l) => { l.t += 5; }); }), b = edit((m) => pay(m, 1, '普通场第 1 局', 1));
  assert.equal(bothOf(a, b), null);
});
