/* 手牌的层次：永远右边压左边（2026-12-22 用户：无论如何都不能违背图层的逻辑）。
 * 叠放次序只由 gongzhu.js renderHand 按位置写的行内 z-index 决定；样式表里谁也不许给手牌里的牌另写 z-index
 * （教程提示的那张曾写过 z-index: 30 !important，整张盖住了右边那张）。
 * 跑：node --test tests/gongzhu-hand-layer.test.js */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'assets', 'css');

test('样式表里没有给手牌里的牌写 z-index', () => {
  const bad = [];
  for (const f of fs.readdirSync(DIR).filter((x) => /^gongzhu.*\.css$/.test(x))) {
    const css = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      // 牌本身（.gz-hand 里、以 .gz-card 结尾，可带状态类 / :hover），牌里面的零件和伪元素不算
      const onCard = m[1].split(',').some((s) => /\.gz-hand\b/.test(s) && /\.gz-card(\.[\w-]+|:(?!:)[\w-]+(\([^)]*\))?)*\s*$/.test(s) && !/::/.test(s));
      if (onCard && /(^|;|\s)z-index\s*:/.test(m[2])) bad.push(f + '：' + m[1].trim());
    }
  }
  assert.deepStrictEqual(bad, []);
});
