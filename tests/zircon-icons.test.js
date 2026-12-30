/* 全站小图标脚本：一次冒出再多东西也只扫一遍就歇着，不排队、不攥着拿掉的节点。
 * 2026-12-30：以前每帧只处理 3 个，拱猪牌桌上排队越排越长，每一帧都在空跑，手机越玩越烫 */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '../assets/js/zircon-icons.js'), 'utf8');

function boot() {
  const frames = [], scans = []; let see;
  const node = (name) => ({ name, nodeType: 1, isConnected: true, querySelectorAll: () => [], getAttribute: () => null, contains: () => false });
  const document = { body: null, documentElement: node('整页'), evaluate: (_, root) => { scans.push(root.name); return { snapshotLength: 0 }; } };
  const ctx = { document, XPathResult: {}, NodeFilter: {}, MutationObserver: class { constructor(f) { see = f; } observe() {} }, requestAnimationFrame: (f) => frames.push(f), setTimeout };
  ctx.window = ctx; vm.runInNewContext(SRC, ctx); scans.length = 0;
  return { scans, frames, add: (...n) => see(n.map((x) => ({ type: 'childList', addedNodes: [x] }))), node, frame() { frames.splice(0).forEach((f) => f()); } };
}

test('一帧里冒出一千个：下一帧整页扫一遍就停，不再要下一帧', () => {
  const z = boot(); z.add(...Array.from({ length: 1000 }, (_, i) => z.node('n' + i)));
  assert.equal(z.frames.length, 1); z.frame();
  assert.deepEqual(z.scans, ['整页']); assert.equal(z.frames.length, 0);
});

test('零星几个：只看新来的那几个', () => {
  const z = boot(); z.add(z.node('甲'), z.node('乙')); z.frame();
  assert.deepEqual(z.scans, ['甲', '乙']); assert.equal(z.frames.length, 0);
});

test('每帧都来一批，连来一百帧：来一批扫一遍，停下来就歇', () => {
  const z = boot();
  for (let k = 0; k < 100; k++) { z.add(...Array.from({ length: 40 }, (_, i) => z.node(k + '-' + i))); z.frame(); }
  assert.equal(z.scans.length, 100); assert.equal(z.frames.length, 0);
});
