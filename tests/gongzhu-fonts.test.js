'use strict';
/* 拱猪自带字体查漏字：游戏代码里出现的每个字都要在 assets/fonts/gongzhu/charset.txt 里（= 已截进 gz-serif-*.woff2）。
 * 失败 = 有人加了新字（改按钮、加提示、加教程台词……）没重跑字体脚本，新字会退回系统字体、和别的字长得不一样。
 * 修法：python3 scripts/gongzhu-fonts.py  （见脚本开头说明） */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// 和 scripts/gongzhu-fonts.py 的 SOURCES 保持一致
const dir = (d, re) => fs.readdirSync(path.join(ROOT, d)).filter((f) => re.test(f)).sort().map((f) => d + '/' + f);
const SOURCES = dir('assets/js/games', /^gongzhu.*\.js$/).concat(dir('assets/css', /^gongzhu.*\.css$/),
  ['toolbox/gongzhu/index.html', 'assets/js/games-shell/identity.js', 'assets/js/games/games-fx.js',
    '_includes/auth.html', 'assets/js/auth/auth.js', 'assets/js/games-shell/game-fresh.js',
    'assets/js/games-shell/back-key.js']);
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

test('游戏里用到的字都截进了自带字体', () => {
  const have = new Set(fs.readFileSync(path.join(ROOT, 'assets/fonts/gongzhu/charset.txt'), 'utf8'));
  const missing = {};
  for (const f of SOURCES) {
    for (const ch of strip(fs.readFileSync(path.join(ROOT, f), 'utf8'))) {
      if (ch.codePointAt(0) > 127 && !/\s/.test(ch) && !have.has(ch)) (missing[ch] = missing[ch] || new Set()).add(f);
    }
  }
  const list = Object.keys(missing).map((ch) => ch + '（' + [...missing[ch]].join('、') + '）');
  assert.equal(list.length, 0, '自带字体缺字，跑 python3 scripts/gongzhu-fonts.py 重截：\n' + list.join('\n'));
});

test('字体文件都在', () => {
  for (const f of ['gongzhu/gz-serif-400.woff2', 'gongzhu/gz-serif-700.woff2', 'gongzhu/gz-num-700.woff2', 'zhamao/zm-num-700.woff2']) {
    assert.ok(fs.statSync(path.join(ROOT, 'assets/fonts', f)).size > 1000, f);
  }
});

test('主菜单小字体（gz-cover）的字都在完整字表里、网址版本号和文件一致', () => {
  const py = fs.readFileSync(path.join(ROOT, 'scripts/gongzhu-fonts.py'), 'utf8');
  const m = py.match(/COVER_TEXT = '([^']*)' \+ '([^']*)'/);
  assert.ok(m, 'gongzhu-fonts.py 里找不到 COVER_TEXT');
  const have = new Set(fs.readFileSync(path.join(ROOT, 'assets/fonts/gongzhu/charset.txt'), 'utf8'));
  const miss = [...(m[1] + m[2])].filter((ch) => ch.codePointAt(0) > 127 && !have.has(ch));
  assert.equal(miss.join(''), '', '主菜单字不在完整字表里');
  const html = fs.readFileSync(path.join(ROOT, 'toolbox/gongzhu/index.html'), 'utf8');
  const crypto = require('crypto');
  for (const n of ['gz-cover-400.woff2', 'gz-cover-700.woff2', 'gz-serif-400.woff2', 'gz-serif-700.woff2']) {
    const h = crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'assets/fonts/gongzhu', n))).digest('hex').slice(0, 10);
    assert.ok(html.includes('/assets/fonts/gongzhu/' + n + '?v=' + h), n + ' 的网址版本号过期了，跑 python3 scripts/gongzhu-fonts.py --stamp');
  }
});
