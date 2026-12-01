#!/usr/bin/env node
/* 百变小咪 · 头像框真画出来量（2026-12-01）。约定见 assets/js/games/zhamao-frames.js 文件头。
 *   node scripts/zhamao-frame-check.js          # 要 Playwright（require('playwright')）
 * 做法：一张最小的页面（zhamao.css + zhamao-frames.js + 一个头像），每款框 × 每种状态各画两遍——
 * 「戴着框」和「同样位置但框是空的」。空框那张里状态圈占的每个像素，戴框那张里也得同样显眼（和没状态时比，颜色差不小于一半）。
 * 显眼的不到 MIN = 这款框把状态盖住 / 混掉了，退出码 1。另外自带两款故意画坏的框当自检：画得再过分，靠裁剪也要保住 FLOOR。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const MIN = 0.85, FLOOR = 0.55;   // 正式的框至少 85% 看得见；故意画坏的自检框靠裁剪也得保住 55%
/* 框在状态圈上面（用户 2026-12-01），头顶那一条是头饰的地盘：倒计时最后一小段、转到头顶的金弧会被头饰压住一部分。
 * 所以「快到点」对正式的框照样要 85%（头顶正中别画满），对自检的坏框不设底；金弧一直在转，只量一个相位，放宽到 70%。 */
const LIMIT = (bad, st) => (st === '联机金弧' ? (bad ? 0 : 0.7) : st === '快到点' ? (bad ? 0 : MIN) : bad ? FLOOR : MIN);
const F = require('../assets/js/games/zhamao-frames.js');
const BAD = {
  '（自检）红缺口弧+金圈': '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="none" stroke="#c9a96e" stroke-width="6.5"/><circle cx="32" cy="32" r="30" fill="none" stroke="#b4392c" stroke-width="3" stroke-dasharray="120 68.5" transform="rotate(-90 32 32)"/></svg>',
  '（自检）大红金光晕': '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="36" fill="none" stroke="#b4392c" stroke-width="20"/><circle cx="32" cy="32" r="40" fill="none" stroke="#c9a96e" stroke-width="5"/></svg>',
};
const STATES = {
  轮到: (seat) => seat.classList.add('is-turn'),
  倒计时: (seat, av) => { seat.classList.add('is-turn', 'is-timed'); av.querySelector('.zm-clock circle').style.cssText = 'opacity:1;animation:none;stroke-dashoffset:40'; },
  快到点: (seat, av) => { seat.classList.add('is-turn', 'is-timed'); av.querySelector('.zm-clock circle').style.cssText = 'opacity:1;animation:none;stroke-dashoffset:85'; },
  准心金: (seat, av) => aim(av, '#c9a96e'), 准心红: (seat, av) => aim(av, '#b4392c'),
  被抽牌: (seat) => seat.classList.add('is-victim'), 可点选: (seat) => seat.classList.add('is-target'), 出牌: (seat) => seat.classList.add('is-acting'),
  联机金弧: (seat, av) => { const r = document.createElement('i'); r.className = 'zn-wait'; av.appendChild(r); },
};
function aim(av, col) { const m = document.createElement('i'); m.className = 'zm-aim'; m.style.setProperty('--aim', col); m.innerHTML = '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/><path d="M30 1v9M30 50v9M1 30h9M50 30h9"/></svg>'; av.appendChild(m); }

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (_) { console.error('要先装 Playwright（npm i playwright）'); process.exit(2); }
  const netui = fs.readFileSync(path.join(ROOT, 'assets/js/games/zhamao-netui.js'), 'utf8');
  const wait = (netui.match(/\.zm-av \.zn-wait\{[^}]*\}/) || [''])[0];
  const html = '<!doctype html><meta charset="UTF-8"><style>' + fs.readFileSync(path.join(ROOT, 'assets/css/zhamao.css'), 'utf8') + '\n' + wait +
    '\n.zb-frame{position:absolute;inset:-6px;pointer-events:none}.zb-frame svg{width:100%;height:100%;overflow:visible!important;border-radius:0!important}' +
    '\n*,*::before,*::after{animation-play-state:paused!important;transition:none!important}html,body{margin:0;background:#f3eee3}</style>' +
    '<div class="zm-app" style="position:static;padding:60px;width:54px;--av:54px"><div class="zm-seat" style="min-width:0"><div class="zm-av"><span class="zm-av-face" style="background:#f6e3c8"></span><svg class="zm-clock" viewBox="0 0 50 50"><circle cx="25" cy="25" r="23" pathLength="100"/></svg></div></div></div>' +
    '<script>' + fs.readFileSync(path.join(ROOT, 'assets/js/games/zhamao-frames.js'), 'utf8') + '</script>';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 174, height: 174 }, deviceScaleFactor: 2 });
  const PNG = async () => { const b64 = (await page.screenshot()).toString('base64'); return page.evaluate(async (b) => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return Array.from(x.getImageData(0, 0, c.width, c.height).data); }, b64); };
  const shot = async (svg, st) => {
    await page.setContent(html);
    await page.evaluate(([svg, st, fns]) => {
      const av = document.querySelector('.zm-av'), seat = av.parentNode;
      window.ZhamaoFrames.SVG.__t = svg; window.ZhamaoFrames.mount(av, '__t');
      eval('var aim = ' + fns.aim); if (st) eval('(' + fns.st + ')')(seat, av);
    }, [svg, st, { aim: aim.toString(), st: st ? STATES[st].toString() : '' }]);
    return PNG();
  };
  const EMPTY = '<svg viewBox="0 0 64 64"></svg>';
  const diff = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  const ref = {}, ref0 = await shot(EMPTY, '');
  for (const st of Object.keys(STATES)) ref[st] = await shot(EMPTY, st);
  let bad = 0;
  const all = Object.assign({}, F.SVG, BAD); delete all.__t;
  for (const id of Object.keys(all)) {
    const rest = await shot(all[id], '');
    const row = [];
    for (const st of Object.keys(STATES)) {
      const img = await shot(all[id], st);
      let w = 0, seen = 0;
      for (let i = 0; i < ref0.length; i += 4) { const d0 = diff(ref[st], ref0, i); if (d0 < 60) continue; w += d0; if (diff(img, rest, i) >= d0 * 0.5) seen += d0; }
      const v = w ? seen / w : 1;
      const min = LIMIT(!!BAD[id], st);
      if (v < min) bad++;
      row.push(st + ' ' + Math.round(v * 100) + '%' + (v < min ? ' ✗' : ''));
    }
    console.log((id + '：').padEnd(14, '　') + row.join('　'));
  }
  await browser.close();
  console.log(bad ? '\n✗ 有 ' + bad + ' 处状态圈被头像框盖住 / 混掉' : '\n✓ 每款框上，每种状态圈都看得清');
  process.exit(bad ? 1 : 0);
})();
