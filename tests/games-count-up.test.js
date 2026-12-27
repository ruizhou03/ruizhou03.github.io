// 数字从 0 数上去、光带伸出去这类按帧算进度的：头一帧的时刻可能比起点还早，进度要垫到 0，不然先闪一下反着的数
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

test('两个游戏：按帧算的进度都垫到 0', () => {
  const dir = path.join(__dirname, '../assets/js/games/'), bad = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^(gongzhu|zhamao|games).*\.js$/.test(x))) {
    fs.readFileSync(dir + f, 'utf8').split('\n').forEach((line, i) => {
      if (/(?<!Math\.max\(0, )Math\.min\(1, \((t|now|ts) - t0\)/.test(line)) bad.push(f + ':' + (i + 1));
    });
  }
  assert.deepEqual(bad, [], '写成 Math.max(0, Math.min(1, …))');
});
