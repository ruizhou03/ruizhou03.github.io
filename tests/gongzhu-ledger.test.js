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

test('签到看视频领双倍记成两笔一样的，都算签到；看广告领的写「广告奖励」', () => {
  const b = L.build(acct([[at(23, 8), '签到', 800], [at(23, 8, 1), '签到翻倍', 800, { d: 20810 }], [at(23, 9), '看视频', 500]]), NOW);
  assert.deepEqual(b.items.map((x) => [x.cat, x.name, x.n]), [['task', '广告奖励', 500], ['sign', '签到翻倍', 800], ['sign', '签到', 800]]);
});

test('中途离开、机器人代打、名次奖翻倍都算对局，不会跑进礼包', () => {
  for (const w of ['普通场中途离开 · 名次', '高手场第 4 局 · 机器人代打', '名次奖翻倍', '当猪少扣', '当猪']) assert.equal(L.catOf({ why: w, n: 100 }), 'game', w);
  for (const [w, n, c] of [['会员 30 天', -30000, 'shop'], ['会员续费 2 个月', -49998, 'shop'], ['商店 · 墨金', -10000, 'shop'], ['救济粮', 3000, 'gift'], ['兑换码 PLAY4FUN', 10000, 'gift'],
    ['勋章 · 旗开得胜', 1000, 'medal'], ['新手任务 · 打满 1 局', 200, 'task'], ['连签补差', 300, 'sign'], ['绑定邮箱', 5000, 'gift']]) assert.equal(L.catOf({ why: w, n }), c, w);
});

test('入门场没有入场券，也按盘合：局数往回走 / 换场次就是新的一盘', () => {
  const b = L.build(acct([[at(20, 1), '新手礼', 9000], [at(20, 9), '入门场第 1 局', 0], [at(20, 9, 3), '入门场第 2 局', 100], [at(20, 9, 4), '名次奖', 100, { r: 1 }],
    [at(21, 9), '普通场入场 · 3 局', -100], [at(21, 9, 3), '普通场第 1 局', 300], [at(22, 9), '入门场第 1 局', 100], [at(23, 9), '入门场第 1 局', -100], [at(23, 9, 4), '名次奖', 0, { r: 3 }]]), NOW);
  assert.deepEqual(b.items.map((x) => [x.name, x.rounds, x.n, x.rank]).slice(0, 4), [['入门场', 1, -100, 3], ['入门场', 1, 100, 0], ['普通场', 1, 200, 0], ['入门场', 2, 200, 1]]);
});

test('名次写全第一到第四：记了 r 照 r，旧账按当时的奖表推；推不准不写', () => {
  const one = (d, tier, n, prize, r, why) => [[at(d, 9), tier + '场入场 · ' + n + ' 局', -100]].concat(Array.from({ length: n }, (_, i) => [at(d, 9, i + 1), tier + '场第 ' + (i + 1) + ' 局', 0]),
    prize == null ? [] : [[at(d, 9, 30), why || (prize < 0 ? '当猪' : '名次奖'), prize, r ? { r } : {}]]);
  const rank = (...games) => L.build(acct([[at(1, 1), '新手礼', 90000]].concat(...games)), NOW).items.filter((x) => x.cat === 'game').map((x) => x.rank);
  assert.deepEqual(rank(one(20, '普通', 6, 1800), one(21, '普通', 6, 600), one(22, '普通', 6, null), one(23, '普通', 6, -300)), [4, 3, 2, 1]);
  assert.deepEqual(rank(one(20, '高手', 3, 2700), one(21, '高手', 3, 900), one(22, '高手', 1, 1800), one(23, '高手', 1, 600)), [2, 1, 2, 1], '高手场、加倍卡');
  assert.deepEqual(rank(one(4, '普通', 6, 600), one(5, '普通', 6, 200), one(6, '普通', 6, -200), one(7, '普通', 6, -600)), [4, 3, 2, 1], '12-09 前的奖表');
  assert.deepEqual(rank(one(22, '普通', 3, 0, 3), one(23, '入门', 3, 0, 4)), [4, 3], '新账 0 也记');
  assert.deepEqual(rank(one(21, '入门', 3, null), one(23, '普通', 3, null)), [0, 0], '入门没奖、刚打完还没看领奖台');
  assert.deepEqual(rank(one(23, '普通', 2, -200, 0, '普通场中途离开 · 名次')), [4]);
  const d1 = L.view(L.build(acct([[at(1, 1), '新手礼', 90000]].concat(one(23, '普通', 1, -100))), NOW), 'd1', NOW);
  assert.deepEqual(d1.pts.slice(1).map((p) => p.at), ['9:00 普通场 入场券', '9:01 普通场 第 1 局', '9:30 普通场 第四名']);
  assert.equal(L.build(acct([[at(5, 9), '当猪', -300]]), NOW).items[0].name, '第四名');
});

test('今天的图：任意一刻都读得出钟点和那时的余额；7 天以上没有这一项', () => {
  const b = L.build(acct(GAME), NOW), v = L.view(b, 'd1', NOW), q = (h, m) => (h * 60 + (m || 0)) / (18 * 60 + 40);
  const rd = (x) => { const r = v.read(x); return [r.at, r.v]; };
  assert.deepEqual([rd(q(3)), rd(q(8, 2)), rd(q(12, 30)), rd(1), rd(9), rd(-1)], [['3:00', 10800], ['8:02', 11400], ['12:30', 11760], ['18:40', 11760], ['18:40', 11760], ['0:00', 10800]]);
  assert.equal(L.view(b, 'd7', NOW).read, undefined);
  const none = L.view(L.build(acct([[at(20, 10), '新手礼', 10300]]), NOW), 'd1', NOW);
  assert.deepEqual([none.read(0.5).at, none.read(0.5).v], ['9:20', 10300], '今天一笔都没有也跟着走');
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

test('纵轴不会太窄：至少差 5,000，余额过 5 万的至少差一成；真实起落更大才放大', () => {
  const H = (vals) => { const y = L.ticks(vals, 3), h = y[y.length - 1] - y[0]; return [h, (Math.max(...vals) - Math.min(...vals)) / h]; };
  for (const vals of [[120420, 122340], [3000, 3870], [0, 300], [800], [21000, 22400], [499000, 501000]]) {
    const [h, k] = H(vals), hi = Math.max(...vals);
    assert.ok(h >= Math.max(5000, hi * 0.1), JSON.stringify([vals, h]));
    assert.ok(k <= 0.4, '小波动不占满：' + JSON.stringify([vals, k]));
  }
  for (const vals of [[0, 122260], [10000, 30000], [2000, 9000]]) assert.ok(H(vals)[1] >= 0.55, '大起落照样看得清：' + JSON.stringify(vals));
});

test('今天的线：几乎同时的一扣一加并成一级，不留悬空的竖线；头一个点不并，终点还是现在的余额', () => {
  const s = acct([[at(20, 10), '新手礼', 10000], [at(23, 0, 1), '救济粮', 500], [at(23, 9), '签到', 960], [at(23, 16, 17), '普通场第 1 局', -1400], [at(23, 16, 19), '打满 1 局', 240], [at(23, 16, 19, 5), '打满 3 局', 1080]]);
  const v = L.view(L.build(s, NOW), 'd1', NOW), l = L.thin(v.pts, 0.04);
  assert.deepEqual(l.map((p) => p.v), [10000, 10500, 11460, 11380]);
  assert.equal(v.pts.length, 6, '每一笔还在，照样按得到');
  assert.equal(l[l.length - 1].v, s.coins);
});

test('组队的一盘：门票、各局、输赢奖合成一条，写获胜 / 落败 / 打平；和经典同一场也不会混成一盘', () => {
  const s = acct([[at(20, 10), '新手礼', 30000],
    [at(23, 9), '普通场入场 · 3 局', -100], [at(23, 9, 5), '普通场第 1 局', 200],
    [at(23, 10), '组队普通场入场 · 3 局', -100], [at(23, 10, 5), '组队普通场第 1 局', 200], [at(23, 10, 9), '组队普通场第 2 局', -100], [at(23, 10, 14), '组队普通场第 3 局', 0], [at(23, 10, 14), '组队获胜', 800, { r: 'w' }],
    [at(23, 11), '组队入门场第 1 局', -50], [at(23, 11), '组队落败', 0, { r: 'l' }],
    [at(23, 12), '组队高手场入场 · 6 局', -400], [at(23, 12, 5), '组队高手场第 1 局 · 机器人代打', -300], [at(23, 12, 5), '组队高手场中途离开 · 名次', -300, { r: 'l' }]]);
  const it = L.build(s, NOW).items.filter((x) => x.cat === 'game').map((x) => [x.name, x.n, x.rounds, x.rank, !!x.quit]);
  assert.deepEqual(it, [['组队高手场', -1000, 1, 'l', true], ['组队入门场', -50, 1, 'l', false], ['组队普通场', 800, 3, 'w', false], ['普通场', 100, 1, 0, false]]);
});

test('经典打到一半去打组队、再回来接着打：两盘各归各的', () => {
  const s = acct([[at(20, 10), '新手礼', 30000],
    [at(23, 9), '普通场入场 · 3 局', -100], [at(23, 9, 5), '普通场第 1 局', 200],
    [at(23, 10), '组队普通场入场 · 3 局', -100], [at(23, 10, 5), '组队普通场第 1 局', 300],
    [at(23, 11), '普通场第 2 局', 100], [at(23, 11, 5), '普通场第 3 局', -200],
    [at(23, 11, 9), '组队普通场第 2 局', -100], [at(23, 11, 10), '名次奖', 900, { r: 1 }],
    [at(23, 12), '组队普通场第 3 局', 0], [at(23, 12), '组队落败', -300, { r: 'l' }]]);
  const it = L.build(s, NOW).items.filter((x) => x.cat === 'game').map((x) => [x.name, x.n, x.rounds, x.plan, x.rank]);
  assert.deepEqual(it, [['组队普通场', -200, 3, 3, 'l'], ['普通场', 900, 3, 3, 1]]);
});

/* 会员中心「收益明细」：每一笔加起来 = 会员账本记下的合计 */
const GAME_V = GAME.map(([t, why, n, x]) => Object.assign({ t, why, n }, x)).concat({ t: at(22, 9), why: '会员续费 2 个月', n: -49998 });
const K = (o) => Object.assign({ m: '2026-12', sgS: 0, tkS: 0, dcS: 0, rnS: 0 }, o);
test('收益明细：会员加成找得到是哪一笔的、写得出原来多少；续费按每月 30,000 比', () => {
  const g = L.gains(GAME_V, { vlog: K({ sgS: 100, tkS: 60, rnS: 10002 }), vtot: 10162 }, NOW);
  assert.deepEqual(g.items.map((x) => [x.k, x.w, x.n, x.a, x.b]), [['tk', '打满 3 局', 60, 300, 360], ['sg', '签到', 100, 500, 600], ['rn', '续费 2 个月', 10002, 60000, 49998]]);
  assert.deepEqual([g.mon, g.tot], [10162, 10162]);
});

test('收益明细：买外观的折扣，记过的照记的写；以前买的推回原价，和当时合计对不上就只写一条合计', () => {
  const led = [{ t: at(20, 9), why: '商店 · 晴山', n: -9500 }, { t: at(21, 9), why: '商店 · 青瓷', n: -4000 }], price = (w) => ({ 晴山: [10000], 青瓷: [4000] })[w];
  let g = L.gains(led, { vlog: K({ dcS: 500 }), vtot: 500 }, NOW, price);
  assert.deepEqual(g.items.map((x) => [x.w, x.n, x.a, x.b]), [['晴山', 500, 10000, 9500]]);
  g = L.gains(led, { vlog: K({ dcS: 800 }), vtot: 800 }, NOW, price);
  assert.deepEqual(g.items.map((x) => [x.k, x.n, x.day]), [['dc', 800, null]]);
  g = L.gains(led, {}, NOW, price);
  assert.equal(g.tot, 0);   // 不是会员时买的原价，不能猜成打了折
  g = L.gains(led, { vdt: [{ t: at(20, 9, 0, 1), w: '晴山', a: 10000, n: 500 }], vlog: K({ dcS: 500 }), vtot: 500 }, NOW, price);
  assert.deepEqual(g.items.map((x) => [x.w, x.n]), [['晴山', 500]]);
});

test('收益明细：账上没有的（免费记牌器）按月补一条没日子的；换了月，本月和累计分开', () => {
  const d = { vold: [K({ sgS: 100, ctr: 3, ctrS: 900 })], vlog: K({ m: '2027-1', sgS: 40 }), vtot: 1040 };
  const jan = new Date(2027, 0, 5, 9).getTime(), led = [{ t: at(30, 9), why: '签到', n: 500 }, { t: at(30, 9) + 1, why: '会员加成', n: 100, k: 'sg' }, { t: jan, why: '签到', n: 200 }, { t: jan + 1, why: '会员加成', n: 40, k: 'sg' }];
  const g = L.gains(led, d, jan + 5000);
  assert.deepEqual([g.mon, g.tot], [40, 1040]);
  assert.deepEqual(g.items.map((x) => [x.k, x.n, x.m]), [['sg', 40, '2027-1'], ['sg', 100, '2026-12'], ['ctr', 900, '2026-12']]);
});

test('猪币无穷（特供兑换码）：走势从 0 起画这段时间的增减，不拿余额当底', () => {
  const s = Object.assign(acct(GAME), { coins: 1e15 }), v = L.view(L.build(s, NOW), 'd7', NOW);
  assert.equal(v.rel, true);
  assert.equal(v.pts[v.pts.length - 1].v, v.net);
  assert.ok(v.pts.every((p) => Math.abs(p.v) < 1e6));
  assert.equal(L.view(L.build(acct(GAME), NOW), 'd7', NOW).rel, false);
});

test('开盘时手机日期错到后一天、打到一半改回来：还是一盘，先后和余额照记账的次序（2026-12-26 刁钻测试）', () => {
  const b = L.build(acct([
    [at(20, 10), '新手礼', 10000],
    [at(23, 12), '普通场入场 · 3 局', -100],
    [at(23, 12, 1), '普通场第 1 局', 200],
    [at(22, 12, 2), '普通场第 2 局', 100],
    [at(22, 12, 4), '普通场第 3 局', 0],
    [at(22, 12, 4), '名次奖', 900],
  ]), at(22, 12, 5));
  assert.deepEqual(b.items.map((x) => [x.name, x.n, x.bal]), [['普通场', 1100, 11100], ['新手礼', 10000, 10000]]);
  assert.equal(b.items[0].rounds, 3);
});

test('手机日期跑到前面去、记了好几笔再改回来：改回来以后新记的照自己的日子算，不跟着算到错的那天（2026-12-26 刁钻测试第十轮）', () => {
  const far = (m) => new Date(2027, 1, 3, 9, m).getTime(), led = [[at(20, 10), '新手礼', 10000], [at(21, 9), '签到', 300],
    [far(0), '签到', 300], [far(1), '看视频', 200], [far(2), '看视频', 200], [far(3), '看视频', 200], [far(4), '救济粮', 1000]];
  const back = L.build(acct(led), at(21, 10));   // 刚改回来：那几笔照旧算今天
  assert.equal(L.view(back, 'd1', at(21, 10)).net, 2200);
  const b = L.build(acct(led.concat([[at(22, 9), '签到', 400], [at(23, 9), '签到', 400]])), at(23, 10)), v = L.view(b, 'd1', at(23, 10));
  assert.equal(v.net, 400);
  assert.deepEqual(b.items.slice(0, 2).map((x) => [x.t, x.n]), [[at(23, 9), 400], [at(22, 9), 400]]);
  assert.equal(b.items[2].t, at(21, 9));   // 日期错的那几笔跟着它前面那笔
});

// 2026-12-26：余额胶囊写过 aria-label="猪币流水"，把里面的数盖掉，用读屏的人哪一页都听不到还剩多少。说明写进 aria-description
test('点开流水的余额胶囊，读屏念得到数', () => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../assets/js/games');
  const s = fs.readdirSync(dir).filter((f) => /^gongzhu.*\.js$/.test(f)).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  assert.ok((s.match(/data-ledgo role="button"/g) || []).length >= 6);
  assert.doesNotMatch(s, /data-ledgo role="button"[^>\n']*aria-label/);
});

// 2026-12-26 第二十四轮：最后一局打到一半中途离开，机器人替他打完、名次上没得扣（领先时离开，或正好第三），流水写成「3 局 · 第三名」
test('中途离开、名次上没得扣的那盘写「中途离开」，不写名次', () => {
  const b = L.build(acct([[at(20, 10), '新手礼', 10000], [at(21, 9), '普通场入场 · 3 局', -100], [at(21, 9, 3), '普通场第 1 局', 200], [at(21, 9, 5), '普通场第 2 局', 300], [at(21, 9, 8), '普通场第 3 局 · 机器人代打', -200],
    [at(22, 9), '普通场入场 · 3 局', -100], [at(22, 9, 3), '普通场第 1 局', 0], [at(22, 9, 5), '普通场第 2 局', 0], [at(22, 9, 8), '普通场第 3 局', 0], [at(22, 10), '普通场入场 · 3 局', -100]]), NOW);
  const g = b.items.filter((x) => x.cat === 'game').map((x) => [x.rounds, x.quit, x.rank]);
  assert.deepEqual(g, [[0, false, 0], [3, false, 3], [3, true, 0]]);   // 打完了没有名次奖那笔的，照旧是第三名
});

// 2026-12-26 第二十五轮：离开时一分没扣，账上没有「中途离开」那笔，只写「1 / 3 局」，和正打着的那盘分不出来
test('后面又开了一盘，前一盘没有名次奖 = 中途离开；正打着的、早先没记名次的不算', () => {
  const g = (rows, now) => L.build(acct([[at(20, 10), '新手礼', 10000], ...rows]), now).items.filter((x) => x.cat === 'game').map((x) => [x.name, x.rounds, x.quit]).reverse();
  const m = (d, room, n, end) => [...(room === '入门场' ? [] : [[at(d, 9), room + '入场 · 3 局', -100]]), ...Array.from({ length: n }, (_, i) => [at(d, 9, 3 + i), room + '第 ' + (i + 1) + ' 局', 100]), ...(end ? [[at(d, 9, 20), '名次奖', 0, { r: 3 }]] : [])];
  assert.deepEqual(g([...m(25, '普通场', 1), ...m(26, '普通场', 1)], at(26, 18)), [['普通场', 1, true], ['普通场', 1, false]]);
  assert.deepEqual(g([...m(25, '普通场', 0), ...m(26, '入门场', 2), ...m(27, '入门场', 1)], at(27, 18)), [['普通场', 0, true], ['入门场', 2, true], ['入门场', 1, false]]);
  assert.deepEqual(g([...m(25, '普通场', 1), ...m(26, '组队普通场', 1)], at(26, 18)), [['普通场', 1, false], ['组队普通场', 1, false]]);   // 两种玩法各有一盘没打完的
  assert.deepEqual(g([...m(25, '入门场', 3, true), ...m(26, '入门场', 1)], at(26, 18)), [['入门场', 3, false], ['入门场', 1, false]]);
  assert.deepEqual(g([...m(21, '普通场', 1), ...m(22, '普通场', 1)], at(22, 18)), [['普通场', 1, false], ['普通场', 1, false]]);   // 12-24 以前第三名不记账，说不准
});
