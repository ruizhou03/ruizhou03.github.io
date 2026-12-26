'use strict';
/* 广告屏蔽插件（AdBlock、uBlock、AdGuard、Brave 自带的……）靠类名、id 认广告：叫 is-ad、ad-box 这类名字的，不管里面是什么一律藏掉。
 * 2026-12-26：签到页「看广告领双倍签到奖励」用过 is-ad，装了插件的人整颗键看不到。带自己前缀的（gzad-…、gzmp-ad）不在它们的名单里 */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const BAD = /^(is|has|show|the|my|top|bottom|main|page|side|box|div|google|banner|text)?[-_]?(ads?\d*|advert\w*|adsense|adbox|sponsor\w*)([-_]\w[\w-]*)?$/i;

const files = [...['assets/js/games', 'assets/css'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => /^(gongzhu|zhamao).*\.(js|css)$/.test(f)).map((f) => d + '/' + f)), 'toolbox/gongzhu/index.html', 'toolbox/puffcat/index.html'];
const names = (f) => {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), out = new Set();
  const add = (x) => x.split(/[^\w-]+/).forEach((n) => { if (n) out.add(n); });
  for (const m of s.matchAll(/(?<![\w-])(?:class|className|id)\s*=\s*\\?(["'])([^"']*)/g)) add(m[2]);
  for (const m of s.matchAll(/classList\.(?:add|toggle|replace|contains|remove)\(([^)]*)\)/g)) add(m[1]);
  // 照名字找元素的地方也查：改了类名、漏了这里，判断就永远不成立（救济粮第 2、3 次因此不用看广告也能领，2026-12-26）
  for (const m of s.matchAll(/(?:querySelector(?:All)?|closest|matches)\(\s*(["'])([^"']*)\1/g)) for (const c of m[2].matchAll(/[.#]([A-Za-z][\w-]*)/g)) out.add(c[1]);
  if (/\.css$/.test(f)) for (const m of s.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/[.#]([A-Za-z][\w-]*)/g)) out.add(m[1]);
  return [...out];
};

test('两个游戏里没有会被广告屏蔽插件藏掉的名字', () => {
  assert.ok(files.length > 40);
  for (const n of ['is-ad', 'ad', 'ad2', 'ad-box', 'ads', 'banner-ad', 'advert']) assert.match(n, BAD);
  for (const n of ['gzad-pop', 'gzmp-ad', 'is-add', 'is-adv', 'gzadp', 'address']) assert.doesNotMatch(n, BAD);
  const hit = files.flatMap((f) => names(f).filter((n) => BAD.test(n)).map((n) => f + ' ' + n));
  assert.deepEqual(hit, []);
});
