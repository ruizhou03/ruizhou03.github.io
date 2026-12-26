'use strict';
/* 拱猪旧浏览器补丁（assets/js/games/gongzhu-old.js）：样式表换成旧写法以后，意思不能变 */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');

function old() {   // 假装是一个什么都不认的旧浏览器
  const win = { CSS: { supports: () => false } };
  Object.assign(win, {
    window: win, addEventListener() {}, requestAnimationFrame: () => 1, Element: function () {}, Animation: function () {}, CSSStyleDeclaration: function () {}, MutationObserver: function () { this.observe = () => {}; },
    document: { documentElement: {}, querySelectorAll: () => [], createDocumentFragment: () => ({ querySelector(s) { if (/:(is|where|has)\(|:not\([^()]*,/.test(s)) throw new Error('不认'); return null; } }) },
  });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/games/gongzhu-old.js'), 'utf8'), win);
  return win.GZ_OLD;
}
const O = old(), flat = (s) => s.replace(/\s+/g, ' ').replace(/ ?([{};:,]) ?/g, '$1').trim();

test('选择器：:is / :where 展开、标签名放前面、:not 里的列表拆开、里头还有不认的只丢那一条', () => {
  assert.equal(O.selector('.a :is(.b, .c) .d'), '.a .b .d,.a .c .d');
  assert.equal(O.selector('.a:is(.b, .c):is(.d, .e)'), '.a.b.d,.a.b.e,.a.c.d,.a.c.e');
  assert.equal(O.selector('.x > .a:is(button, .k)'), '.x > button.a,.x > .a.k');
  assert.equal(O.selector('.a:not(.b, .c) i'), '.a:not(.b):not(.c) i');
  assert.equal(O.selector('.a:not(:is(.b, .c))'), '.a:not(.b):not(.c)');
  assert.equal(O.selector('.a, .b:has(i), :is(.c, .d)::before'), '.a, .c::before, .d::before');
});

test('声明：inset、单写的 translate / scale / rotate', () => {
  assert.equal(flat(O.css('.a{position:absolute;inset:0 4px;color:red}')), '.a{position:absolute;top:0;right:4px;bottom:0;left:4px;color:red}');
  assert.equal(flat(O.css('.a{inset:auto 0 calc(100% + 2px) 1px}')), '.a{top:auto;right:0;bottom:calc(100% + 2px);left:1px}');
  assert.equal(flat(O.css('.a{translate:0 -50%;}')), flat('.a{;transform:translate(0px, -50%)}'));
  assert.equal(flat(O.css('.a{translate:0 2px;transform:rotate(3deg)}')), flat('.a{transform:translate(0px, 2px) rotate(3deg)}'));
  assert.equal(flat(O.css('@keyframes k{from{scale:.4}to{rotate:3deg}}')), '@keyframes k{from{transform:scale(.4)}to{transform:rotate(3deg)}}');
  assert.equal(flat(O.css('.a{box-shadow:inset 0 0 0 1px red;background:url("data:image/svg+xml;{x:1}")}')), '.a{box-shadow:inset 0 0 0 1px red;background:url("data:image/svg+xml;{x:1}")}');
});

test('真样式表：换完一条规则也没少，新写法一处不剩', () => {
  const dir = path.join(ROOT, 'assets/css'), count = (s) => (s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((["']?)[\s\S]*?\1\)/g, '').match(/\{/g) || []).length;
  for (const f of fs.readdirSync(dir).filter((x) => /^gongzhu.*\.css$/.test(x))) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8'), r = O.css(t);
    assert.equal(count(r), count(t), f);
    assert.doesNotMatch(r, /[\s;{]inset\s*:/, f);
    assert.doesNotMatch(r, /[\s;{](translate|scale|rotate)\s*:/, f);
  }
});
