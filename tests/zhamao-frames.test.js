/* 百变小咪 · 头像框约定（2026-12-01 用户：头像框不许盖住倒计时红环 / 准心这些牌桌状态，以后的新框也不许）
 * 约定全文见 assets/js/games/zhamao-frames.js 文件头。这里不用浏览器，查得出的都查：
 *   node --test tests/zhamao-frames.test.js
 * 加了新框，另外再跑一次 node scripts/zhamao-frame-check.js（要 Playwright），那个是真画出来量。 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const F = require('../assets/js/games/zhamao-frames.js');
const CSS = read('assets/css/zhamao.css'), NETUI = read('assets/js/games/zhamao-netui.js'), BETA = read('assets/js/games/zhamao-beta.js');
const rules = (src) => Array.from(src.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({ sel: m[1].trim(), body: m[2] }));

test('每款框：标准画布、不带动画', () => {
  const ids = Object.keys(F.SVG);
  assert.ok(ids.length >= 1);
  for (const id of ids) {
    const s = F.SVG[id];
    assert.match(s, /^<svg viewBox="0 0 64 64">[\s\S]*<\/svg>$/, id + '：要用 viewBox 0 0 64 64 的单个 svg（mount 靠这个格式裁剪）');
    assert.doesNotMatch(s, /<animate|<set\b|<style|<script|animation|@keyframes/i, id + '：头像框不许动（会动的一圈容易被看成倒计时 / 联机金弧）');
    assert.doesNotMatch(s, /clip-path|<clipPath|\bid="/, id + '：别自带 clipPath / id（会和 mount 的裁剪撞名）');
  }
});

test('戴到牌桌上的那份一定被裁进装饰带', () => {
  for (const id of Object.keys(F.SVG)) {
    const s = F.clipped(F.SVG[id]);
    assert.match(s, /^<svg viewBox="0 0 64 64"><defs><clipPath id="zfClip"><circle cx="32" cy="32" r="33\.6"\/><rect x="0" y="-6" width="64" height="15"\/><rect x="24" y="58" width="16" height="12"\/><\/clipPath>/, id + '：头饰能探出去的地方不许放大');
    assert.match(s, /<g clip-path="url\(#zfClip\)">[\s\S]*<\/g><\/svg>$/, id);
  }
  assert.ok(F.BAND_MAX <= 33.6, '装饰带上限不许放宽：CSS 里 --fb 8px 是按 33.6 算的');
});

test('CSS：戴框的头像把状态圈让到框外面', () => {
  const rs = rules(CSS);
  const has = (re, bodyRe) => rs.some((r) => re.test(r.sel) && bodyRe.test(r.body));
  assert.ok(has(/^\.zm-av\.has-frame$/, /--fb:\s*8px;\s*box-shadow:\s*none/), '.zm-av.has-frame 要设 --fb 并去掉自己的 box-shadow（优先级保持最低）');
  assert.ok(has(/^\.zm-av > \.zm-halo$/, /inset:\s*calc\(-1 \* var\(--fb\)\)[\s\S]*box-shadow:\s*inherit/), '.zm-halo 要用 box-shadow: inherit 把状态圈搬到框外');
  assert.ok(has(/\.zm-av\.has-frame > \.zm-halo/, /filter:\s*drop-shadow/), '状态圈要带纸色衬边');
  // 框压在状态圈上面、小章下面（用户 2026-12-01）：z-index 只许是牌桌这条规则里的 1，别处不许再设
  assert.ok(has(/^\.zm-av > \.zb-frame$/, /z-index:\s*1\b/), '.zm-av > .zb-frame 的 z-index 要是 1');
  for (const r of rules(BETA).concat(rules(NETUI))) if (/\.zb-frame(?![\w-])/.test(r.sel)) assert.doesNotMatch(r.body, /z-index/, r.sel + '：头像框的层级只在 zhamao.css 里定');
});

test('头像上每一个套在外面的圈都跟着 --fb 往外让（新加的圈忘了让，这条会红）', () => {
  /* 不是「圈」的小东西（角上的小章、炸弹、逗猫棒、锅……）列在这里；它们本来就不在装饰带上，或者 z-index 比框高。
   * 新加一个套在头像外面的状态圈：位置写成 calc(原来的 - var(--fb))，不要往这张单子里加。 */
  const NOT_RING = /zm-av-bomb|zm-av-wand|zn-badge|zm-pm-hat|zm-owe|zm-role|::before|::after|zm-bubble|zm-count|zm-turns|zm-rename-tip/;
  const found = [];
  for (const r of rules(CSS).concat(rules(NETUI))) {
    if (!/\.zm-av(?![\w-])|\.zm-aim|\.zm-pm-ring|\.zn-wait|\.zm-clock/.test(r.sel) || NOT_RING.test(r.sel)) continue;
    const outer = /(?:^|;|\s)inset:\s*(?:calc\()?-/.test(r.body) || (/(?:^|;|\s)left:\s*(?:calc\()?-/.test(r.body) && /(?:^|;|\s)top:\s*(?:calc\()?-/.test(r.body) && /width:\s*calc\(100%/.test(r.body));
    if (!outer) continue;
    found.push(r.sel);
    assert.match(r.body, /var\(--fb/, r.sel + '：套在头像外面的圈，位置要减去 var(--fb)，否则戴了头像框会被框盖住');
  }
  assert.ok(found.length >= 4, '应该至少查到倒计时环、准心、联机金弧、.zm-halo，实际：' + found.join(' | '));
});
