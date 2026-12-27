// 名字用的补字小份（assets/fonts/names/，scripts/names-font.py 生成）：字表、登记用的脚本、字体文件三处对得上
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('name-font: 字表 = 脚本里登记的，每份两种粗细的文件都在', () => {
  const lines = read('assets/fonts/names/charset.txt').trimEnd().split('\n');
  assert.equal(read('assets/js/games-shell/name-font.js').match(/MAP = '([^']*)'/)[1], lines.join('|'));
  lines.forEach((l, i) => {
    assert.match(l[0], /[*GZ]/);
    for (const w of [400, 700]) assert.ok(fs.statSync(path.join(ROOT, `assets/fonts/names/${i}-${w}.woff2`)).size > 500);
  });
});

test('name-font: 两个游戏自带的字体 + 小份，盖住常见的名字', () => {
  const lines = read('assets/fonts/names/charset.txt').split('\n');
  for (const [dir, skip] of [['gongzhu', 'Z'], ['zhamao', 'G']]) {
    const have = new Set(read(`assets/fonts/${dir}/charset.txt`) + lines.filter((l) => l[0] !== skip).map((l) => l.slice(1)).join(''));
    assert.deepEqual([...'诸葛孔明欧阳修玥儿鑫淼垚犇木子梓涵浩宇欣怡の小灬'].filter((c) => !have.has(c)), []);
  }
});
