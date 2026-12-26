/* 同一个文件里两个函数撞名：浏览器不报错，后写的那个悄悄顶掉前面的，前面那处的动画就没了（或者一出牌就卡住）。
 * 2026-12-26 刁钻测试查出两处：拱猪 flyFrames（出牌飞行预览一出牌就卡）、百变小咪 flipFrom（点开角色牌不再从头像飞出来） */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'assets', 'js', 'games');

for (const f of fs.readdirSync(DIR).filter((n) => /^(gongzhu|zhamao).*\.js$/.test(n))) {
  test(f + '：最外层的函数没有撞名', () => {
    const seen = new Set(), dup = [];
    for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/^ {2}(?:async )?function\*? (\w+)\(/gm)) {
      if (seen.has(m[1])) dup.push(m[1]);
      seen.add(m[1]);
    }
    assert.deepStrictEqual(dup, []);
  });
}
