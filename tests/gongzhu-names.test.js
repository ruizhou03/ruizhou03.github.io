/* 同一份脚本里两个函数不能重名（2026-12-30）：后写的会悄悄顶掉先写的，不报语法错，要走到那一步才出事——
 * 联机那段新加的 runClock 顶掉了倒计时里原有的 runClock，一走钟就报错。gongzhu.js 近一万行、几个人同时改，靠眼睛看不住。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '../assets/js/games');
test('同一层里没有重名的函数', () => {
  const bad = [];
  for (const f of fs.readdirSync(DIR).filter((x) => /^gongzhu.*\.js$/.test(x))) {
    const seen = new Set();
    for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/^ {2}(?:async )?function\*? ?([\w$]+)\(/gm)) {
      if (seen.has(m[1])) bad.push(f + '：' + m[1]);
      seen.add(m[1]);
    }
  }
  assert.deepStrictEqual(bad, []);
});
