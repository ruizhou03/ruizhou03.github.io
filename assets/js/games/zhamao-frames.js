/* 百变小咪 · 头像框（2026-12-01 从 zhamao-beta.js 搬出来）
 *
 * 用户 2026-12-01：头像戴了框以后，倒计时红环看不出来了；以后再出新框，连「被准心瞄准」都可能看不出——要从根上保证不会。
 *
 * ── 约定（改这里 / 加新框之前先看）──
 *   1. 框只占头像外面一圈「装饰带」：半径 26.2–33.6（viewBox 64，头像圆边 ≈ 26.2）。BAND_MAX 就是这个上限。
 *   2. 牌桌状态（轮到谁的红圈、倒计时红环、准心、被抽牌的金光、联机金弧……）一律画在装饰带「外面」，并带一圈纸色衬边。
 *      框在状态圈「上面」（用户 2026-12-01：装饰才是要凸显的），但框被裁在装饰带里，所以盖不到外面那一圈。实现在 zhamao.css「头像装饰分层」那一段：
 *      .zm-av.has-frame 把 --fb（装饰带宽）设成 8px，所有状态圈的位置都按 --fb 往外让；
 *      .zm-halo 用 box-shadow: inherit 把写在 .zm-av 上的各种状态圈原样搬到框外面（新加的状态圈自动跟着走，不用登记）。
 *   3. 头饰可以探出装饰带、压住一小段状态圈，但只在头顶一条（猫耳 / 发夹）和脚下一小块（挂坠）；别处探出去的会被 mount() 裁掉。
 *      头顶正中（12 点到 1 点）尽量留空：倒计时最后剩的那一小段就在那里。
 *   4. 框不许动（不写动画、不带 <animate>）：会动的一圈容易被看成倒计时 / 联机金弧。也别用印泥红 / 金画「缺一段的弧」。
 *   tests/zhamao-frames.test.js 查 CSS 那边的 2、裁剪和 4（不用浏览器，CI 里跑）；
 *   加了新框再跑一次 node scripts/zhamao-frame-check.js（要 Playwright）：把每款框 × 每种状态真画出来，量状态圈还剩多少看得见。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ZhamaoFrames = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const FACE_R = 26.2, BAND_MAX = 33.6;   // viewBox 64 里的半径
  const P = (deg, r) => [32 + Math.cos((deg * Math.PI) / 180) * r, 32 + Math.sin((deg * Math.PI) / 180) * r].map((v) => +v.toFixed(2));
  const around = (n, r, off, fn) => Array.from({ length: n }, (_, i) => { const a = off + (360 / n) * i, [x, y] = P(a, r); return fn(x, y, a, i); }).join('');
  const FRAME_SVG = {
    /* 鱼骨（11-27 重画）：素净米色骨环 + 一圈小人字，头顶别一整条小鱼骨当发夹 */
    fishbone: (() => {
        const C = '#7d7466', B = '#f4ecdd';
        let chev = '';
        for (let i = 0; i < 28; i++) { const a = -90 + (360 / 28) * i; const [x, y] = P(a, 29.8); chev += '<path d="M' + P(a - 3.2, 31.3).join(' ') + 'L' + x + ' ' + y + 'L' + P(a - 3.2, 28.3).join(' ') + '"/>'; }
        const fish = '<g transform="translate(32 .8) rotate(-8) scale(1.35)"><path d="M-8.2 0H5" stroke="' + C + '" stroke-width="1.2" stroke-linecap="round"/>' +
          [-5.6, -3, -.4, 2.2].map((x) => '<path d="M' + (x + 1.2) + ' -2.6Q' + x + ' 0 ' + (x + 1.2) + ' 2.6" fill="none" stroke="' + C + '" stroke-width="1" stroke-linecap="round"/>').join('') +
          '<path d="M4 -3.4C7.6-3.4 10-1.4 10.6 0 10-.0 10 0 10.6 0 10 1.4 7.6 3.4 4 3.4 4.8 1.2 4.8-1.2 4-3.4Z" fill="' + B + '" stroke="' + C + '" stroke-width="1.05" stroke-linejoin="round"/><circle cx="7.4" cy="-.7" r=".85" fill="#1d1b18"/>' +
          '<path d="M-8 0-11.4-3.2Q-10.2 0-11.4 3.2Z" fill="' + B + '" stroke="' + C + '" stroke-width="1.05" stroke-linejoin="round"/></g>';
        return '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29.8" fill="none" stroke="' + C + '" stroke-width="4.6"/><circle cx="32" cy="32" r="29.8" fill="none" stroke="' + B + '" stroke-width="3"/><g fill="none" stroke="' + C + '" stroke-width=".7" stroke-linecap="round" stroke-linejoin="round" opacity=".75">' + chev + '</g>' + fish + '</svg>';
    })(),
    bell: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29.8" fill="none" stroke="#b4392c" stroke-width="4.2"/><circle cx="32" cy="32" r="29.8" fill="none" stroke="#f0b8a8" stroke-width=".7" stroke-dasharray="2 2"/>' +
      '<g transform="translate(0 -3)"><path d="M28 60.6h8l-1 3h-6z" fill="#8a6a2a"/><circle cx="32" cy="64.5" r="5.2" fill="#e3b64a" stroke="#8a6a2a" stroke-width="1"/><path d="M27.4 63.6h9.2" stroke="#8a6a2a" stroke-width=".9"/><circle cx="32" cy="66.3" r="1.1" fill="#5a4318"/><path d="M32 66.3v2.6" stroke="#5a4318" stroke-width=".9"/><circle cx="30" cy="62.6" r="1" fill="#fff6d8" opacity=".9"/></g></svg>',
    /* 青花乙：白瓷边 + 青色缠枝藤绕一圈、八朵小花（11-27 用户选） */
    qinghua: (() => {
        const C = '#284f92';
        let d = '';
        for (let t = 0; t <= 360; t += 2) { const r = 29.7 + 1.3 * Math.sin((t * 8 * Math.PI) / 180); const [x, y] = P(t, r); d += (t ? 'L' : 'M') + x + ' ' + y; }
        const flower = (a) => { const [x, y] = P(a, 29.7); return '<g transform="translate(' + x + ' ' + y + ')">' + [0, 72, 144, 216, 288].map((r) => '<ellipse cx="0" cy="-1.5" rx="1" ry="1.6" fill="' + C + '" transform="rotate(' + r + ')"/>').join('') + '<circle r=".8" fill="#f8fafc"/></g>'; };
        return '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29.7" fill="none" stroke="#f8fafc" stroke-width="6.4"/><circle cx="32" cy="32" r="33" fill="none" stroke="' + C + '" stroke-width="1.1"/><circle cx="32" cy="32" r="26.4" fill="none" stroke="' + C + '" stroke-width=".9"/><path d="' + d + 'Z" fill="none" stroke="' + C + '" stroke-width=".7" stroke-opacity=".85"/>' + [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map(flower).join('') + '</svg>';
    })(),
    ears: '<svg viewBox="0 0 64 64"><path d="M9.5 14.5 6 -3.5 24 4.5Z" fill="#2b2723" stroke="#2b2723" stroke-width="2" stroke-linejoin="round"/><path d="M10.8 10.8 9.4 1.2 18.6 5.4Z" fill="#f2a7b5"/><path d="M54.5 14.5 58 -3.5 40 4.5Z" fill="#2b2723" stroke="#2b2723" stroke-width="2" stroke-linejoin="round"/><path d="M53.2 10.8 54.6 1.2 45.4 5.4Z" fill="#f2a7b5"/>' +
      '<circle cx="32" cy="32" r="29.8" fill="none" stroke="#2b2723" stroke-width="3.2"/><g stroke="#2b2723" stroke-width="1" stroke-linecap="round"><path d="M-1.5 36l6-1M-1 41l5.6-.2M65.5 36l-6-1M65 41l-5.6-.2"/></g></svg>',
  };

  /* 给一个头像（.zm-av）戴上 / 摘掉框。框和接状态圈的 .zm-halo 放在最前面两个子节点；谁在上面由 zhamao.css 定（框 z-index 1，状态圈不设） */
  /* 戴到牌桌头像上的那份，硬裁一刀：装饰带以内随便画；带外只留头顶一条（猫耳 / 发夹）和脚下一小块（挂坠），别处画了也显示不出来。
   * 所以哪怕以后画出一圈又大又实的光晕，也铺不到状态圈那一带去 */
  const CLIP = '<defs><clipPath id="zfClip"><circle cx="32" cy="32" r="' + BAND_MAX + '"/><rect x="0" y="-6" width="64" height="15"/><rect x="24" y="58" width="16" height="12"/></clipPath></defs>';
  const clipped = (svg) => svg.replace(/^<svg([^>]*)>([\s\S]*)<\/svg>$/, (_, a, inner) => '<svg' + a + '>' + CLIP + '<g clip-path="url(#zfClip)">' + inner + '</g></svg>');
  function mount(av, id) {
    if (!av) return;
    let f = av.querySelector(':scope > .zb-frame'), h = av.querySelector(':scope > .zm-halo');
    const want = id && FRAME_SVG[id] ? id : '';
    if (!want) { if (f) f.remove(); if (h) h.remove(); av.classList.remove('has-frame'); return; }
    av.classList.add('has-frame');
    if (!f) { f = document.createElement('span'); f.className = 'zb-frame'; }
    if (av.firstElementChild !== f) av.prepend(f);
    if (f.dataset.k !== want) { f.dataset.k = want; f.innerHTML = clipped(FRAME_SVG[want]); }
    if (!h) { h = document.createElement('i'); h.className = 'zm-halo'; }
    if (f.nextElementSibling !== h) f.after(h);
  }
  return { SVG: FRAME_SVG, mount, clipped, FACE_R, BAND_MAX };
});
