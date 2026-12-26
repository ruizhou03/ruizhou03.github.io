'use strict';
/* 手机系统把字放大时按原大小显示（assets/js/games/gongzhu-bigtext.js）：该除的都除、只除一次，跟着上一层走的不动 */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');

function load() {
  const node = { insertBefore() {}, addEventListener() {} }, win = {
    window: null, WeakSet, MutationObserver: function () { this.observe = () => {}; },
    document: { documentElement: {}, head: node, styleSheets: [], createElement: () => ({}), addEventListener() {} },
  };
  win.window = win;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/games/gongzhu-bigtext.js'), 'utf8'), win);
  return win.GZ_BIGTEXT;
}
const B = load();
const run = (o) => { const st = { o: { ...o }, getPropertyValue: (k) => st.o[k] || '', getPropertyPriority: (k) => (st.p[k] || ''), setProperty(k, v, p) { st.o[k] = v; st.set[k] = p; }, p: { 'font-size': 'important' }, set: {} }; B.decl(st); return st; };

test('定死多大的字号除以倍数，!important 留着；再来一遍不会除第二次', () => {
  const a = run({ 'font-size': '18px', 'line-height': '30px' });
  assert.equal(a.o['font-size'], 'calc(18px / var(--gz-tz, 1))');
  assert.equal(a.o['line-height'], 'calc(30px / var(--gz-tl, 1))');
  assert.equal(a.set['font-size'], 'important');
  assert.deepEqual(run(a.o).o, a.o);
  for (const v of ['min(15px, 4.2vw)', 'calc(var(--q) * 0.28)', 'var(--rkn, 13px)', 'clamp(11px, 3.3vw, 14px)']) assert.equal(run({ 'font-size': v }).o['font-size'], 'calc(' + v + ' / var(--gz-tz, 1))');
});

test('跟着上一层走的、0、关键字、按倍数写的行高都不动', () => {
  for (const v of ['1.2em', '0.85em', '80%', 'inherit', '0', '0px', 'smaller', '1rem']) assert.equal(run({ 'font-size': v }).o['font-size'], v);
  for (const v of ['1', '1.5', 'normal', '0px', '1.2em']) assert.equal(run({ 'line-height': v }).o['line-height'], v);
});

test('font 简写里带 var() 的，只改字号那一段', () => {
  assert.equal(B.font('700 15px/1 var(--gz-num-font, inherit)'), '700 calc(15px / var(--gz-tz, 1))/1 var(--gz-num-font, inherit)');
  assert.equal(B.font("700 min(72px, calc((100vw - 48px) / var(--n) * 1.7))/1 'GZ Num', Georgia, serif"), "700 calc(min(72px, calc((100vw - 48px) / var(--n) * 1.7)) / var(--gz-tz, 1))/1 'GZ Num', Georgia, serif");
  assert.equal(B.font('600 12px/20px var(--f)'), '600 calc(12px / var(--gz-tz, 1))/calc(20px / var(--gz-tl, 1)) var(--f)');
  assert.equal(B.font('var(--f)'), 'var(--f)');
});

test('脚本里直接写字号的都除了倍数', () => {
  const dir = path.join(ROOT, 'assets/js/games');
  for (const f of fs.readdirSync(dir).filter((x) => /^gongzhu.*\.js$/.test(x))) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /\.style\.fontSize = [^;\n]*\+ 'px';/, f + '：用 fontPx()，或照 gongzhu-mn-pv.js 写成 calc(… / var(--gz-tz, 1))');
});
