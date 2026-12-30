/* 牌桌上「谁先谁后」归 gongzhu-stage.js 一处管。这里管五件事：
 *   1. 场一收，没到点的、等着的、临时摆上去的，一样都不剩；
 *   2. 牌局往下走的接力棒同一时刻只有一根；
 *   3. gongzhu.js 里不许再自己写计时、自己等动画放完：要么向 scene() 要，要么在下面写明「它为什么不归场管」；
 *   4. 量位置只有两种问法（现在看着在哪 / 停下来在哪），牌桌上挪地方只走 moving 一条路。
 *   5. 挪地方只有 slide 一种写法，一样东西同一时刻只有一段，不许用叠加的动画（苹果内核画不顺）。
 * 以前每样东西各记一个「我还算不算数」，清场时挨个点名，漏一样就留一样（2026-12-30 梳理）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '../assets/js/games');
const src = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

/* 假的排版：L T W H = 停下来在哪、多大；st = 正在放的动画把它变成什么样；up = 上一层（也可能正滑着）。量出来的框照浏览器的算法来 */
const DOC = { createRange: () => { let e; return { selectNodeContents(x) { e = x; }, getBoundingClientRect: () => e.box(e.ink) }; } };
function piece({ L, T, W, H, st, up, cls = [], ink }) {
  const e = { st: Object.assign({ transform: 'none', translate: 'none', scale: 'none', transformOrigin: W / 2 + 'px ' + H / 2 + 'px' }, st), parentElement: up || null, firstChild: ink ? {} : null, ink,
    offsetWidth: Math.round(W), offsetHeight: Math.round(H), classList: { contains: (c) => cls.includes(c) }, matches: (q) => q.split(', ').some((x) => cls.includes(x.slice(1))) };
  e.shift = () => { const s = e.st, t = s.translate === 'none' ? [0, 0] : s.translate.split(' ').map(parseFloat), m = s.transform === 'none' ? [1, 0, 0, 1, 0, 0] : s.transform.slice(7, -1).split(',').map(Number), k = s.scale === 'none' ? [1, 1] : s.scale.split(' ').map(Number);
    return { x: t[0] + k[0] * m[4], y: (t[1] || 0) + (k[1] || k[0]) * m[5], a: k[0] * m[0], b: (k[1] || k[0]) * m[1], c: k[0] * m[2], d: (k[1] || k[0]) * m[3] }; };
  e.box = (r) => {   // r = 里头那行字在格子里的哪一段（不写 = 整个格子）
    const q = r || [0, 0, W, H], s = e.shift(), [ox, oy] = e.st.transformOrigin.split(' ').map(parseFloat), xs = [], ys = [];
    for (const i of [q[0], q[0] + q[2]]) for (const j of [q[1], q[1] + q[3]]) { xs.push(L + ox + s.x + s.a * (i - ox) + s.c * (j - oy)); ys.push(T + oy + s.y + s.b * (i - ox) + s.d * (j - oy)); }
    let dx = 0, dy = 0; for (let n = up; n; n = n.parentElement) { const g = n.shift(); dx += g.x; dy += g.y; }
    const left = Math.min(...xs) + dx, top = Math.min(...ys) + dy, right = Math.max(...xs) + dx, bottom = Math.max(...ys) + dy;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  };
  e.getBoundingClientRect = () => e.box();
  return e;
}
const near = (r, want, say) => Object.keys(want).forEach((k) => assert.ok(Math.abs(r[k] - want[k]) < 0.01, say + '：' + k + ' ' + r[k] + ' 应是 ' + want[k]));

// 假的页面和时钟：到点的事一件件拨着走；动画报不报「放完」由测试说了算
function world() {
  let now = 0, seq = 0;
  const T = new Map(), said = [];
  const setTimeout = (f, ms) => { T.set(++seq, { at: now + (ms || 0), f }); return seq; };
  const setInterval = (f, ms) => { T.set(++seq, { at: now + ms, f, every: ms }); return seq; };
  const clearTimeout = (id) => { T.delete(id); };
  const window = { console: { error: (...a) => said.push(a.join(' ')) } };
  vm.runInNewContext(src('gongzhu-stage.js'), { window, document: DOC, getComputedStyle: (e) => e.st, setTimeout, setInterval, clearTimeout, clearInterval: clearTimeout, Promise, Error });
  const run = async (ms) => {
    const end = now + ms;
    for (;;) {
      let b = null;
      for (const [id, x] of T) if (x.at <= end && (!b || x.at < b.x.at)) b = { id, x };
      if (!b) break;
      now = b.x.at;
      if (b.x.every) b.x.at += b.x.every; else T.delete(b.id);
      b.x.f();
      for (let i = 0; i < 8; i++) await null;
    }
    now = end;
    for (let i = 0; i < 8; i++) await null;
  };
  const el = () => {
    const cls = new Set();
    const e = { on: null, runs: [], classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) },
      remove() { if (e.on) e.on.kids.delete(e); e.on = null; }, kids: new Set(), appendChild(k) { k.on = e; e.kids.add(k); },
      animate() { const a = { state: 'running' }; a.finished = new Promise((ok, no) => { a.end = () => { a.state = 'finished'; ok(a); }; a.cancel = () => { a.state = 'cancelled'; no(new Error('AbortError')); }; }); e.runs.push(a); return a; } };
    return e;
  };
  return { G: window.GZStage, run, el, said, left: () => T.size };
}

test('场一收：没到点的不做，等着的不往下说，摆上去的拿走，样式摘掉，计时一个不剩', async () => {
  const w = world(), S = w.G.open(), log = [], table = w.el(), card = w.el(), flyer = w.el(), seat = w.el();
  S.later(() => log.push('到点'), 100);
  S.every(() => log.push('每隔'), 30);
  S.put(flyer, table); S.mark(seat, 'is-lit');
  S.gone(() => log.push('收'));
  (async () => { await S.wait(100); log.push('等完'); })();
  (async () => { await S.play(card, [], { duration: 100 }); log.push('放完'); })();
  const P = S.part('发牌'); P.put(w.el(), table); P.later(() => log.push('段到点'), 50);
  Promise.resolve(1).then(S.mine(() => log.push('外面回来'))); await null; await null;
  await w.run(40);
  assert.deepEqual(log, ['外面回来', '每隔']);
  assert.equal(table.kids.size, 2);
  S.cut(); S.cut();
  assert.equal(table.kids.size, 0); assert.equal(seat.classList.contains('is-lit'), false); assert.equal(card.runs[0].state, 'cancelled');
  assert.equal(w.left(), 0, '计时都撤了');
  Promise.resolve(1).then(S.mine(() => log.push('迟到的')));
  await w.run(5000);
  assert.deepEqual(log, ['外面回来', '每隔', '收'], '收掉以后什么都不再发生');
  assert.equal(S.live, false);
});

test('一段：同名的只有一段，再开一次上一段收掉；段自己收不牵连场', async () => {
  const w = world(), S = w.G.open(), log = [];
  const a = S.part('倒计时'); a.later(() => log.push('旧'), 10); a.gone(() => log.push('旧的收了'));
  const b = S.part('倒计时'); b.later(() => log.push('新'), 10);
  assert.equal(a.live, false); assert.equal(b.live, true);
  await w.run(20);
  assert.deepEqual(log, ['旧的收了', '新']);
  S.end('倒计时'); S.end('没有这一段');
  assert.equal(S.has('倒计时'), false); assert.equal(S.live, true);
});

test('等动画：放完就往下说；一直不报放完，多等两秒也往下说，不会停在那儿', async () => {
  const w = world(), S = w.G.open(), log = [], x = w.el(), y = w.el();
  S.play(x, [], { duration: 300 }).then(() => log.push('x'));
  S.play(y, [], { duration: 300, delay: 100 }).then(() => log.push('y'));
  x.runs[0].end(); await w.run(0);
  assert.deepEqual(log, ['x']);
  await w.run(2399); assert.deepEqual(log, ['x']);
  await w.run(1); assert.deepEqual(log, ['x', 'y']);
  assert.equal(w.left(), 0);
});

test('临时摆上去的：到点自己走，或提前拿走', async () => {
  const w = world(), S = w.G.open(), t = w.el(), a = w.el(), b = w.el();
  S.put(a, t, 50); S.put(b, t); S.take(b);
  assert.deepEqual([...t.kids], [a]);
  await w.run(50); assert.equal(t.kids.size, 0);
  S.mark(t, 'on'); S.mark(t, 'on'); S.unmark(t, 'on'); assert.equal(t.classList.contains('on'), false);
  t.classList.add('on'); S.cut(); assert.equal(t.classList.contains('on'), true, '摘过的不再管，后来别处加的不动它');
});

test('已经收掉的场 / 段再向它要东西：什么都不给，不留计时、不往外摆', async () => {
  const w = world(), S = w.G.open(), t = w.el(), log = [], P = S.part('发牌');
  S.cut();
  for (const A of [S, P]) { A.later(() => log.push('到点'), 10)(); A.later(() => log.push('到点'), 10); A.every(() => log.push('每隔'), 10)(); A.every(() => log.push('每隔'), 10); A.put(w.el(), t); A.mark(t, 'on'); A.play(t, [], { duration: 10 }); }
  assert.equal(w.left(), 0); assert.equal(t.kids.size, 0); assert.equal(t.runs.length, 0); assert.equal(t.classList.contains('on'), false);
  await w.run(100); assert.deepEqual(log, []);
});

test('接力棒：一处拿着时另一处也来推，后来的作数、先来的作废，并且报出来', async () => {
  const w = world(), S = w.G.open(), log = [];
  S.go(10, () => { log.push('a'); S.go(10, () => log.push('b')); });
  await w.run(30);
  assert.deepEqual(log, ['a', 'b']); assert.equal(w.said.length, 0, '一棒接一棒不算抢');
  let think; S.when(new Promise((r) => { think = r; }), () => log.push('机器人想好了'));
  S.go(10, () => log.push('另一处推的'));
  think(1);
  await w.run(30);
  assert.deepEqual(log, ['a', 'b', '另一处推的'], '只走了一步');
  assert.equal(w.said.length, 1);
  S.now(() => { log.push('停着等的时候外面来了事'); S.go(10, () => log.push('接着走')); });
  await w.run(10);
  assert.deepEqual(log.slice(3), ['停着等的时候外面来了事', '接着走']); assert.equal(w.said.length, 1, '没人拿着棒时不算抢');
});

test('接过棒的那一步出了错：棒没递下去就交给 oops 接上，已经递下去了就照样往下走；错照样报出来', async () => {
  const w = world(), log = [], S = w.G.open((e) => { log.push('接上'); return /记下/.test(e.message); });
  const go = async (ms) => { try { await w.run(ms); } catch (e) { log.push('报：' + e.message); } };
  S.go(10, () => { throw new Error('画错了'); });
  await go(20); await go(5);
  assert.deepEqual(log, ['接上', '报：画错了']);
  log.length = 0;
  S.go(10, () => { S.go(10, () => log.push('下一步')); throw new Error('画错了'); });
  await go(15); await go(20);
  assert.deepEqual(log, ['报：画错了', '下一步']);
  log.length = 0;
  S.when(Promise.reject(new Error('发牌断了')), () => log.push('不该走到'));
  await go(5); await go(5);
  assert.deepEqual(log, ['接上', '报：发牌断了']);
  log.length = 0;
  S.now(() => { throw new Error('记下了的'); });
  await go(5);
  assert.deepEqual(log, ['接上'], '接的那头说记下了，就不重复报');
});

test('一墩的节拍：先后不会乱——特效尾巴上开始收，收进头像才放分牌，最后一张放稳才翻分，再往后才轮到下一手', () => {
  const { trick } = world().G;
  for (const fly of [200, 300, 320]) for (const fx of [0, 100, 1900, 2800, 5200]) for (let n = 0; n <= 4; n++) for (const still of [false, true]) {
    const b = trick({ fx, n, fly, still }), last = n ? b.landAt(n - 1) : b.placeAt;
    assert.ok(b.sweepAt >= 0 && b.sweepAt <= fx, '特效没演就不等，演着的也不多等');
    assert.equal(b.placeAt, b.sweepAt + b.sweep);
    if (!still) assert.equal(last, b.placeAt + b.place, '翻分的那一刻 = 最后一张放稳');
    assert.ok(b.nextAt > b.placeAt + b.place && b.nextAt - b.placeAt - b.place <= 40, '翻分以后马上接着走，不干等');
  }
  const { landAt, ...normal } = trick({ fx: 0, n: 2, fly: 320, still: false });   // 现在线上的节奏，改了要是有意的
  assert.deepEqual({ ...normal }, { sweepAt: 0, sweep: 512, placeAt: 512, one: 640, gap: 110, place: 750, nextAt: 1302 });
});

test('gongzhu.js：牌局往下走只走接力棒，不许拿别的计时去推', () => {
  const s = src('gongzhu.js'), bad = [];
  s.split('\n').forEach((l, i) => { if (/(schedule\(|\.later\(|\.then\().*\b(step|commit|settleTrick|finishRound|startRound|applyExpose)\b/.test(l) && !/const schedule = /.test(l)) bad.push((i + 1) + ' ' + l.trim().slice(0, 120)); });
  assert.deepEqual(bad, []);
});

/* 不归场管的计时，和理由。新写计时先想：牌局清场时它该不该停？该停就用 scene()（schedule / part / play），不用写到这里 */
const OWN = {
  '只管自己那个元素，走完总是停在对的样子，清场不该把它拦在半路': ['rollNumber', 'renderHand', 'hideCoach', 'guideHide', 'dblTurn', 'barFit', 'lobbyMidSlide'],
  '页面大小变了、字体到了：和牌局演到哪无关': ['nameFitSoon', 'fitSoon', 'showFitHint', 'typing', 'onResize'],
  '弹窗、整页里的（结算页的数字、提示字、输入框）': ['nickLimit', 'showSoloProfile', 'unasked', 'afterReview', 'sendFeedback', 'runFinIntro', 'bindEndPays', 'econRoundAnim', 'showTeamFinal', 'showFinal',
    'showVoteBoard', 'syncVote', 'holdForName', 'showCopied', 'showCover', 'window.GZ_HOLD', 'wirePausePig', 'pumpNotice', 'netCard', 'copyRaw', 'showJoin'],
  '后台：机器人线程多久没回音、图先画好、另一个窗口打到前面去了': ['askWorker', 'loadArt', 'catchUp'],
  '联机的线路：多久问一次服务器、多久没回音算断；等人页数 3、2、1（还没开局）': ['hostStart', 'pingLoop', 'pollNap', 'onlineAct', 'syncDev'],
  '开机、进房间的加载条': ['sleep', 'addJs', 'connecting', 'withConn', 'bootDirect'],
};
test('gongzhu.js：联机正放着一条事件时，我点牌不算——先锁上再放，放完由 onlineIdle 放开', () => {
  const t = src('gongzhu.js'), f = t.slice(t.indexOf('  function onlineStep() {'), t.indexOf('  function onlineIdle() {'));
  const lock = f.indexOf('busy = true;'), first = f.indexOf("if (ev.t === ");
  assert.ok(lock > f.indexOf('online.queue.shift()') && lock < first, '取出一条以后马上锁上');
  assert.ok(!/busy = (?!true)/.test(f), '放的途中不许放开');
});
test('gongzhu.js：牌桌流程里不许自己写计时、自己等动画放完', () => {
  const lines = src('gongzhu.js').split('\n'), ok = new Set([].concat(...Object.values(OWN)));
  let fn = '', bad = [], used = new Set();
  lines.forEach((l, i) => {
    const m = /^  (?:async )?function (\w+)/.exec(l) || /^  (?:const|let) (\w+) = .*=>/.exec(l) || /^  (window\.\w+) = /.exec(l);
    if (m) fn = m[1];
    if (!/\b(setTimeout|setInterval|requestAnimationFrame)\(|\.finished\b|onfinish/.test(l.replace(/\/\/.*$/, ''))) return;
    used.add(fn);
    if (!ok.has(fn)) bad.push((i + 1) + ' ' + fn + '：' + l.trim().slice(0, 100));
  });
  assert.deepEqual(bad, []);
  assert.deepEqual([...ok].filter((f) => !used.has(f)), [], '名单里已经用不着的划掉');
});

test('停下来在哪（restAt）：滑着、鼓着、落着牌、歪着、分数放大着去量，量到的都是停下来的地方', () => {
  const { restAt } = world().G, want = { left: 40.25, top: 100.5, width: 22, height: 31, right: 62.25, bottom: 131.5 }, at = { L: 40.25, T: 100.5, W: 22, H: 31 };
  const cases = { 没动: {}, 滑着: { translate: '-13.4px 5px' }, 只左右滑: { translate: '7px' }, 落牌: { transform: 'matrix(1.06, 0, 0, 1.06, 12, -33.5)' }, 边滑边落: { translate: '9px -2px', transform: 'matrix(0.96, 0, 0, 0.96, 0, 4)' },
    放大: { scale: '1.32' }, 分数从左边放大: { transform: 'matrix(1.32, 0, 0, 1.32, 0, 0)', transformOrigin: '0px 15.5px' }, 歪着: { transform: 'matrix(0.9961947, 0.0871557, -0.0871557, 0.9961947, 3, 1)' } };
  for (const [k, st] of Object.entries(cases)) near(restAt(piece({ ...at, st })), want, k);
  const row = piece({ L: 0, T: 0, W: 200, H: 40, cls: ['gz-caps-row'], st: { translate: '30px' } }), seat = piece({ L: 0, T: 0, W: 200, H: 90, cls: ['gz-seat'] });
  near(restAt(piece({ ...at, up: row, st: { translate: '5px' } })), { left: 70.25 }, '整排平时就让开的那一截要算');
  const who = piece({ L: 0, T: 0, W: 90, H: 40, up: seat, st: { transform: 'matrix(1, 0, 0, 1, 0, 18)' } });
  near(restAt(piece({ ...at, up: who, st: { transform: 'matrix(1.22, 0, 0, 1.22, 0, 0)' } })), want, '头像鼓着、整块名字还在滑');
});

test('现在看着在哪（nowAt / gap）：只认挪地方，翻分放大不算挪', () => {
  const { nowAt, gap } = world().G, base = { L: 80, T: 190, W: 40, H: 16, cls: ['gz-num'], ink: [0, 2, 28, 12] }, was = nowAt(piece(base));
  near(was, { left: 80, width: 28 }, '数字按字量，不按格子');
  const big = piece({ ...base, st: { transform: 'matrix(1.32, 0, 0, 1.32, 0, 0)', transformOrigin: '0px 8px' } });
  gap(big, was).forEach((d) => assert.ok(Math.abs(d) < 0.01, '放大着：没挪'));
  const [dx] = gap(piece({ ...base, L: 88, st: { transform: 'matrix(1.32, 0, 0, 1.32, 0, 0)', transformOrigin: '0px 8px' } }), was);
  assert.ok(Math.abs(dx + 8) < 0.01, '放大着又挪了 8：只算 8');
  assert.deepEqual([...gap(piece({ ...base, L: 88 }), { width: 0 })], [0, 0], '原来没露面的不滑');
});

/* 直接问浏览器「在哪」的地方，和理由。牌桌上会动的东西（吃的牌、分数、头像、名字、手牌）一律问 nowAt / restAt：
 * 动画放到一半量到的是那一刻的样子，拿它排版、拿它当落点，就会先摆错、动画一停又改回来 */
const RAW = {
  '量的是不动的框：整张牌桌、桌心、手牌那一条、四个出牌位、吃牌那一排的框、特效层': ['handCut', 'tableFits', 'avoidTopNeighbors', 'scoreUnder', 'hopBand', 'fitFan0', 'rollRoom', 'rollAway', 'dealIntro', 'flyTrick', 'fxTo', 'playClash', 'fitRankRows', 'fitCoach', 'hintHits', 'startDealDemo', 'SUIT_TINT', 'barFit'],
  '发牌那一摞：自己摆的、按摆的位置算': ['pileTop'],
  '问的就是手指底下现在是哪张': ['cardAt'],
  '只量字有多宽；我的名字只上下滑，不影响左右': ['nameFit', 'nameOver', 'nameW', 'foldMine', 'layoutW'],
  '弹窗、整页、菜单、输入框、教程气泡：不在牌局流程里': ['popTail', 'typing', 'fanSqueezed', 'capsHitName', 'openDialog', 'showSettlement', 'dropPig', 'settleBox', 'feeFx', 'showVoteBoard', 'showRules', 'placeMenu', 'guidePlace'],
};
test('gongzhu.js：量位置要么问 nowAt / restAt，要么在名单里写明为什么不用', () => {
  const lines = src('gongzhu.js').split('\n'), ok = new Set([].concat(...Object.values(RAW))), bad = [], used = new Set();
  let fn = '';
  lines.forEach((l, i) => {
    const m = /^  (?:async )?function (\w+)/.exec(l) || /^  (?:const|let) (\w+) = .*=>/.exec(l);
    if (m) fn = m[1];
    if (!/getBoundingClientRect/.test(l.replace(/\/\/.*$/, ''))) return;
    used.add(fn);
    if (!ok.has(fn)) bad.push((i + 1) + ' ' + fn + '：' + l.trim().slice(0, 100));
    if (/(gz-avatar|gz-who|gz-mini|gz-total|avatar|target|score)\S*\.getBoundingClientRect/.test(l)) bad.push((i + 1) + ' 会动的东西直接量了：' + l.trim().slice(0, 100));
  });
  assert.deepEqual(bad.filter((x) => !/fan(Squeezed)|capsHitName/.test(x)), []);
  assert.deepEqual([...ok].filter((f) => !used.has(f)), [], '名单里已经用不着的划掉');
});
test('gongzhu.js：重画座位、锁分的宽度都包在 moving 里——会让牌和头像挪窝的，只从这一条路滑过去', () => {
  const bad = [];
  src('gongzhu.js').split('\n').forEach((l, i) => { if (/\b(drawSeat|lockCapScore)\(/.test(l) && !/^  function /.test(l) && !/moving\(/.test(l)) bad.push((i + 1) + ' ' + l.trim().slice(0, 120)); });
  assert.deepEqual(bad, []);
});

/* 会滑的假东西：left = 摆在哪（排版），base = 平时就带着的平移；动画放到第几成由测试拨。look() = 屏幕上看着在哪 */
function slider(left, base) {
  const e = { left, st: { translate: base || 'none' }, log: [], cur: null };
  e.animate = (f, o) => {
    e.log.push('写'); if (e.cur) throw new Error('两段叠在一起了');
    const X = f.map((x) => x.translate.split(' ').map(parseFloat)), a = { playState: 'running', p: 0, o, X };
    a.effect = { getComputedTiming: () => ({ progress: a.p }) };
    a.cancel = () => { a.playState = 'idle'; e.cur = null; };
    a.finish = () => { a.playState = 'finished'; e.cur = null; };
    return (e.cur = a);
  };
  e.look = () => { const a = e.cur, b = e.st.translate === 'none' ? [0, 0] : e.st.translate.split(' ').map(parseFloat), t = a ? [0, 1].map((i) => a.X[0][i] + (a.X[1][i] - a.X[0][i]) * a.p) : b; return [e.left + t[0], t[1] || 0]; };
  // 排版把它挪到 to，从眼下看着的地方滑过去（和 moving 里 gap 的算法一样：差多少只看排版，正滑着的那一截 slide 自己并）
  e.to = (to) => { const d = [e.left - to, 0]; e.left = to; return d; };
  return e;
}
const HOW = { duration: 320, easing: 'cubic-bezier(.45, 0, .3, 1)' }, eq = (a, b, say) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.11, say + '：' + a + ' 应是 ' + b));
test('挪地方（slide）：从差的那么多滑到位；正滑着又挪，从看得见的地方接着滑，不跳、不叠', () => {
  const { slide, still } = world().G, e = slider(173);
  slide([[e, e.to(147), HOW]]);
  eq(e.look(), [173, 0], '起步还在原地'); assert.equal(e.cur.o.composite, undefined); assert.equal(e.cur.o.easing, HOW.easing);
  e.cur.p = 0.5; eq(e.look(), [160, 0], '走到一半');
  const was = e.cur;
  slide([[e, e.to(120), HOW]]);
  assert.notEqual(e.cur, was); assert.equal(was.playState, 'idle', '旧的一段收掉');
  eq(e.look(), [160, 0], '接手的那一刻一格不跳'); assert.notEqual(e.cur.o.easing, HOW.easing, '半路接手：一起步就有速度');
  e.cur.p = 0.5; eq(e.look(), [140, 0], '接着往新的地方走，不回头');
  const run = e.cur; slide([[e, [0.3, 0], HOW]]); assert.equal(e.cur, run, '差不到半像素：正滑着的照样滑完');
  e.cur.p = 1; eq(e.look(), [120, 0], '到位'); e.cur.finish();
  slide([[e, e.to(150), HOW]]); eq(e.look(), [120, 0], '上一段放完了，不再算进来'); assert.equal(e.cur.o.easing, HOW.easing);
  still(e); eq(e.look(), [150, 0], '不滑了，直接到位'); still(e);
});
test('挪地方（slide）：平时就带着平移的，滑完停在它自己的地方；半路接手也一样', () => {
  const { slide } = world().G, e = slider(100, '12px');
  eq(e.look(), [112, 0], '平时');
  slide([[e, e.to(80), HOW]]); eq(e.look(), [112, 0], '起步');
  e.cur.p = 0.5; e.st.translate = '22px 0px';   // 正滑着时问浏览器，拿到的是半路的样子，不能当成它平时的
  slide([[e, e.to(70), HOW]]); eq(e.cur.X[1], [12, 0], '停在自己的地方');
  e.cur.p = 0; eq([e.left + e.cur.X[0][0]], [102], '从看得见的地方接');
});
test('挪地方（slide）：一次挪好几样，先全量完再一起动——边量边动，每样都要重排一遍版', () => {
  const log = [], G = {}, window = { console };
  vm.runInNewContext(src('gongzhu-stage.js'), { window, document: DOC, getComputedStyle: (e) => { log.push('量'); return e.st; }, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Error });
  const L = [1, 2, 3].map((i) => { const e = slider(i * 10), an = e.animate; e.animate = (f, o) => { log.push('动'); return an(f, o); }; return e; });
  window.GZStage.slide(L.map((e) => [e, e.to(0), HOW]));
  assert.deepEqual(log, ['量', '量', '量', '动', '动', '动']);
});
/* 叠加的动画（composite: 'add'），苹果内核不交给显卡：吃牌那一下网页正忙，牌先停住、再一下跳过去大半截（2026-12-30 用户在手机上报的「犹豫」）。
 * Chrome 里照样顺，量不出来，所以写法直接在这里拦 */
const MOVES = { '到处飞的替身，不是牌桌上那张': ['elbow'], '弹窗里': ['settleBox'] };
test('牌桌的动画不许叠加；translate 只有 slide 写', () => {
  const code = (f) => src(f).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, ''));
  for (const f of fs.readdirSync(DIR).filter((x) => /^gongzhu.*\.js$/.test(x) && x !== 'gongzhu-old.js')) assert.deepEqual(code(f).filter((l) => /composite/.test(l)), [], f);
  const ok = new Set([].concat(...Object.values(MOVES))), bad = [];
  let fn = '';
  code('gongzhu.js').forEach((l, i) => {
    const m = /^  (?:async )?function (\w+)/.exec(l) || /^  (?:const|let) (\w+) = .*=>/.exec(l);
    if (m) fn = m[1];
    if (/[{,]\s*translate:/.test(l) && !ok.has(fn)) bad.push((i + 1) + ' ' + fn + '：' + l.trim().slice(0, 100));
    if (/\.(shake|pop)\(/.test(l) && /\bg\.(shake|pop)\(/.test(l) && !/alone: true/.test(l)) bad.push((i + 1) + ' 抖要写 alone：' + l.trim().slice(0, 100));
  });
  assert.deepEqual(bad, []);
});
