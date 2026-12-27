/* 两个游戏的脚本只用 ES2019 的写法：旧手机读到一个 ?. 或 ??，整份脚本都不跑，游戏直接打不开。
 * 2026-12-27 刁钻测试第五十一轮查出百变小咪混进去三处（iOS 13.3、安卓 Chrome 79 及更旧的打不开） */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const JS = path.join(__dirname, '..', 'assets', 'js');
// 去掉注释和字符串，免得把「???」这种字当成写法
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|(^|[^:\\/])\/\/.*$/gm, (m, a) => (a || '') + '\n'.repeat((m.match(/\n/g) || []).length));

const FILES = fs.readdirSync(path.join(JS, 'games')).filter((n) => /^(gongzhu|zhamao|games-).*\.js$/.test(n)).map((n) => 'games/' + n)
  .concat(['identity', 'qrcode', 'game-fresh', 'name-font', 'back-key'].map((n) => 'games-shell/' + n + '.js'), ['auth/auth.js', 'auth/cloud-sync.js']);   // 两个游戏的页面还用到的这几份
for (const f of FILES) {
  test(f + '：没有旧手机读不懂的写法', () => {
    const bad = bare(fs.readFileSync(path.join(JS, f), 'utf8')).split('\n')
      .map((l, i) => (/\?\?|[\w$)\]]\?\.[A-Za-z_$[(]/.test(l) ? i + 1 + '：' + l.trim().slice(0, 100) : '')).filter(Boolean);
    assert.deepStrictEqual(bad, []);
  });
}
