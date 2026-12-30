/* 牌桌上「谁先谁后」归 gongzhu-stage.js 一处管。这里管三件事：
 *   1. 场一收，没到点的、等着的、临时摆上去的，一样都不剩；
 *   2. 牌局往下走的接力棒同一时刻只有一根；
 *   3. gongzhu.js 里不许再自己写计时、自己等动画放完：要么向 scene() 要，要么在下面写明「它为什么不归场管」。
 * 以前每样东西各记一个「我还算不算数」，清场时挨个点名，漏一样就留一样（2026-12-30 梳理）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '../assets/js/games');
const src = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

// 假的页面和时钟：到点的事一件件拨着走；动画报不报「放完」由测试说了算
function world() {
  let now = 0, seq = 0;
  const T = new Map(), said = [];
  const setTimeout = (f, ms) => { T.set(++seq, { at: now + (ms || 0), f }); return seq; };
  const setInterval = (f, ms) => { T.set(++seq, { at: now + ms, f, every: ms }); return seq; };
  const clearTimeout = (id) => { T.delete(id); };
  const window = { console: { error: (...a) => said.push(a.join(' ')) } };
  vm.runInNewContext(src('gongzhu-stage.js'), { window, setTimeout, setInterval, clearTimeout, clearInterval: clearTimeout, Promise, Error });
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

test('场不算数了（房间那边换了局）但没人来收：到点那一刻自己收掉，不接着演', async () => {
  const w = world(); let ok = true;
  const S = w.G.open(() => ok), t = w.el(), log = [], P = S.part('发牌');
  P.put(w.el(), t); P.later(() => log.push('接着发'), 10); S.gone(() => log.push('收'));
  ok = false;
  assert.equal(P.live, false);
  await w.run(10);
  assert.deepEqual(log, ['收']); assert.equal(t.kids.size, 0);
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
  const s = src('gongzhu.js'), to = s.indexOf('  /* ───── 联机 ─────'), bad = [];
  s.slice(0, to).split('\n').forEach((l, i) => { if (/(schedule\(|\.later\(|\.then\().*\b(step|commit|settleTrick|finishRound|startRound|applyExpose)\b/.test(l) && !/const schedule = /.test(l)) bad.push((i + 1) + ' ' + l.trim().slice(0, 120)); });
  assert.deepEqual(bad, []);
});

/* 不归场管的计时，和理由。新写计时先想：牌局清场时它该不该停？该停就用 scene()（schedule / part / play），不用写到这里 */
const OWN = {
  '只管自己那个元素，走完总是停在对的样子，清场不该把它拦在半路': ['rollNumber', 'renderHand', 'hideCoach', 'guideHide', 'dblTurn'],
  '页面大小变了、字体到了：和牌局演到哪无关': ['nameFitSoon', 'fitSoon', 'showFitHint', 'whoSlide', 'typing', 'onResize'],
  '弹窗、整页里的（结算页的数字、提示字、输入框）': ['nickLimit', 'showSoloProfile', 'unasked', 'afterReview', 'sendFeedback', 'runFinIntro', 'bindEndPays', 'econRoundAnim', 'showTeamFinal', 'showFinal',
    'showVoteBoard', 'syncVote', 'holdForName', 'showCopied', 'showCover', 'window.GZ_HOLD', 'wirePausePig'],
  '后台：机器人线程多久没回音、图先画好、另一个窗口打到前面去了': ['askWorker', 'loadArt', 'catchUp'],
  '开机': ['sleep'],
};
test('gongzhu.js：牌桌流程里不许自己写计时、自己等动画放完', () => {
  const lines = src('gongzhu.js').split('\n'), ok = new Set([].concat(...Object.values(OWN)));
  const from = lines.findIndex((l) => l.startsWith('  /* ───── 联机 ─────')), to = lines.findIndex((l) => l.startsWith('  /* ───── 启动 ─────'));
  assert.ok(from > 0 && to > from);
  let fn = '', bad = [], used = new Set();
  lines.forEach((l, i) => {
    const m = /^  (?:async )?function (\w+)/.exec(l) || /^  (?:const|let) (\w+) = .*=>/.exec(l) || /^  (window\.\w+) = /.exec(l);
    if (m) fn = m[1];
    if (i >= from && i < to) return;   // 联机那几节（等它理好了一起收进来）
    if (!/\b(setTimeout|setInterval|requestAnimationFrame)\(|\.finished\b|onfinish/.test(l.replace(/\/\/.*$/, ''))) return;
    used.add(fn);
    if (!ok.has(fn)) bad.push((i + 1) + ' ' + fn + '：' + l.trim().slice(0, 100));
  });
  assert.deepEqual(bad, []);
  assert.deepEqual([...ok].filter((f) => !used.has(f)), [], '名单里已经用不着的划掉');
});
