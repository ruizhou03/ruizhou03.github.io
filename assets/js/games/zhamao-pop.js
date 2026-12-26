/* 百变小咪弹窗的公用样子（2026-12-26，照拱猪 gongzhu-pop.js 的 GZPop.dress 迁过来；预览开关 ?zmpop=b，没开就什么都不做）。
 * 画面用百变小咪自己的：米色天、带猫耳的云、两道沙丘、一道金边的坡，坡上一串淡爪印走到主角脚下；主角是百变小咪自己的猫（炸弹猫 / 睡觉小咪 / 机器猫 / 贪吃猫…）。
 *
 * 一张弹窗 = 上面一幕景 + 主角站在坡上、头高出弹窗上沿 + 24 号粗标题（太长拆两行一大一小）+ 最多一句小字 + 「取消 | 主键」并排（左窄右宽）/ 单键通栏。
 * 用法：弹窗照旧写（图、标题、一句话、按键），放进页面以后 ZMPop.dress(卡片, 天气, { art, w, dy, sh, pop })：
 *   天气：day 平常（问一句）/ sun 放晴（好事、领到东西）/ dim 阴天（没成、不够、断网）/ eve 傍晚（暂停、人走了）
 *   art = 主角：不给就在卡片里找现成的图（ART 那串选择器）挪进景里；给一段 SVG / HTML 就用它（纯字的弹窗，如确认框）
 *   w = 图多宽（默认 200）；sun: false = 天上不挂太阳 / 月亮；paws: false = 坡上不走爪印；dy = 图往下挪几像素（脚底留白多的图用）；sh = 景多高（默认 168）；pop: false = 不弹出来那一下（openDialog 自己会弹）
 * 只是告诉一声的（领到奖励）不放按键：把 ZMPop.X 拼进去，右上角一个叉（data-x）。
 * 原地换内容（同一个框换成另一张）用 ZMPop.morph(卡片, 换内容的函数)：宽高平滑过渡，不跳。
 * 图标一律从 ZMIC 取（zhamao-icons.js），这里不另画。弹窗按键只写字、不带图标（右上角的叉除外），见样式里那条。 */
(function (root) {
  'use strict';
  if (root.ZMPop) return;
  let ON = false;
  try { ON = new URLSearchParams(location.search).get('zmpop') === 'b'; } catch (_) { /* */ }

  const P = (n) => Math.round(n * 10) / 10;
  const calm = () => !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // 两道沙丘：比拱猪的山缓、起伏更圆（猫趴着的背）
  const far = (u) => 52 + 14 * Math.sin(u * 2.6 + 2.2) + 5 * Math.sin(u * 6.3 + 0.4), mid = (u) => 72 + 12 * Math.sin(u * 3.4 - 0.8);
  const hill = (f, c) => { let d = ''; for (let i = 0; i <= 28; i++) { const u = -0.03 + 1.06 * i / 28; d += (i ? 'L' : 'M') + P(u * 100) + ' ' + P(f(u)); } return '<path d="' + d + 'V121H-3Z" fill="var(' + c + ')"/>'; };
  // 云：顶上冒一对小猫耳
  const cloud = (x, y, w, d) => '<svg class="cl" viewBox="0 0 60 28" style="left:' + x + ';top:' + y + ';width:' + w + 'px;--d:' + d + 's"><path d="M17 9.5 19.5 3l4.5 5.2M33 7.4 38 2.6l1.2 6.6"/><path d="M9 27a8 8 0 0 1 1-16 12 12 0 0 1 22-2 9 9 0 0 1 14 5 6.7 6.7 0 0 1 5 13Z"/></svg>';
  // 坡上一串淡爪印，从左下走到正中（主角脚下）
  const PAW = '<path d="M0 1.2C2.2 1.2 3.9 2.6 4.3 4.3 4.6 5.6 3.8 6.7 2.6 6.7 1.7 6.7 1.1 6.3 0 6.3S-1.7 6.7-2.6 6.7C-3.8 6.7-4.6 5.6-4.3 4.3-3.9 2.6-2.2 1.2 0 1.2Z"/><ellipse cx="-4.6" cy="-.6" rx="1.35" ry="1.75"/><ellipse cx="-1.75" cy="-3.1" rx="1.4" ry="1.85"/><ellipse cx="1.75" cy="-3.1" rx="1.4" ry="1.85"/><ellipse cx="4.6" cy="-.6" rx="1.35" ry="1.75"/>';
  const paws = [[9, 30, 0.95, 64, 0.22], [19, 22, 0.95, 58, 0.3], [28, 26, 1, 66, 0.38], [37, 17, 1, 60, 0.46]]
    .map((a) => '<g transform="translate(' + a[0] + ' ' + a[1] + ') rotate(' + a[3] + ') scale(' + a[2] * 0.55 + ')" opacity="' + a[4] + '">' + PAW + '</g>').join('');
  const SC = '<div class="zmps-sc" aria-hidden="true"><i class="dim"></i><i class="sun"></i>' + cloud('7%', '22%', 46, 0) + cloud('76%', '13%', 56, -9) +
    '<svg class="hl" viewBox="0 0 100 120" preserveAspectRatio="none">' + hill(far, '--h1') + hill(mid, '--h2') + '</svg>' +
    '<svg class="rg" viewBox="0 0 100 24" preserveAspectRatio="none"><path class="f" d="M0 15Q50 -7 100 15V25H0Z"/><path class="e" d="M0 15Q50 -7 100 15"/></svg>' +
    '<svg class="pw" viewBox="0 0 100 40" preserveAspectRatio="xMidYMax meet">' + paws + '</svg></div>';
  // 卡片里现成的主角图（谁在前面认谁）
  const ART = '.zmps-pic, .zm-pause-cat, .zm-tutask-art, .zn-card-art, .zm-gone-art, .zm-pop-art, .art';

  const X = () => '<button type="button" class="zmps-x" data-x aria-label="关闭">' + (root.ZMIC ? root.ZMIC.svg('close') : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>') + '</button>';

  const pop = (c) => { if (c.animate) c.animate(calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(18px) scale(.94)', opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], calm() ? 160 : { duration: 340, easing: 'cubic-bezier(.3, 1.35, .5, 1)' }); };

  // 标题拆两行：「恭喜你！拿到了…」→ 恭喜你！/ 拿到了…；「离开房间？这一局交给机器猫」这类带逗号的长句 → 逗号前大、后小
  function two(t) {
    if (!t || t.children.length || t.querySelector('small')) return;
    const s = t.textContent, m = /^(.+?[！!])(.+)$/.exec(s) || (s.length > 11 && /^(.{3,10}?[，,：:])(.+)$/.exec(s));
    if (!m) return;
    const b = document.createElement('small');
    b.textContent = m[2];
    t.textContent = m[1].replace(/[，,：:]$/, '');
    t.appendChild(b);
  }

  function dress(card, sky, o) {
    o = o || {};
    if (!ON || !card) return false;
    if (card.querySelector(':scope > .zmps-sc')) return true;
    let art = card.querySelector(ART);
    if (o.art) {
      if (art && art.classList.contains('zmps-pic')) art.remove();
      art = document.createElement('div');
      art.className = 'zmps-pic';
      art.innerHTML = o.art;
    }
    const box = document.createElement('div');
    box.className = 'zmps-art';
    if (o.w) box.style.setProperty('--w', o.w / 200);
    if (o.dy) box.style.setProperty('--dy', o.dy);
    if (art) box.appendChild(art);
    card.insertAdjacentHTML('afterbegin', SC);
    card.firstChild.after(box);
    card.classList.add('zmps', 'is-' + (sky || 'day'));
    if (!art) card.classList.add('is-bare');
    if (o.sun === false) card.classList.add('no-sun');   // 图里自己带月亮 / 太阳的（房间散了），天上就不再挂一个
    if (o.paws === false) card.classList.add('no-pw');   // 图里自己带爪印的，坡上不再走一串
    if (o.sh) card.style.setProperty('--sk', o.sh / 168);
    two(card.querySelector('h2, h3'));
    if (o.pop) pop(card);
    return true;
  }
  // 同一个框要换成别的弹窗时：先把上一张的样子去掉
  function strip(card) {
    if (!card) return;
    ['zmps', 'is-day', 'is-sun', 'is-dim', 'is-eve', 'is-bare', 'no-sun', 'no-pw'].forEach((c) => card.classList.remove(c));
    card.style.removeProperty('--sk');
  }
  // 原地换内容：先量旧的宽高、换、再量新的，从旧尺寸平滑过渡到新尺寸（变大时下沿先裁着，免得新内容先漏到框外）
  function morph(card, fn) {
    const r0 = card.getBoundingClientRect();
    fn();
    const r1 = card.getBoundingClientRect();
    if (calm() || !card.animate || !r0.height || (Math.abs(r0.height - r1.height) < 2 && Math.abs(r0.width - r1.width) < 2)) return;
    const a = card.animate([{ width: r0.width + 'px', height: r0.height + 'px', clipPath: 'inset(-300px -300px 0 -300px round 24px)' }, { width: r1.width + 'px', height: r1.height + 'px', clipPath: 'inset(-300px -300px 0 -300px round 24px)' }], { duration: 280, easing: 'cubic-bezier(.3, .8, .4, 1)' });
    // 新内容淡进来，不和框的伸缩抢眼
    Array.from(card.children).forEach((c) => { if (!c.classList.contains('zmps-sc') && c.animate) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 80, easing: 'ease-out', fill: 'backwards' }); });
    return a;
  }

  let styled = false;
  function style() {
    if (styled || !ON) return;
    styled = true;
    const S = '.zmps:not(#_)';   // :not(#_) 只为压过各处弹窗原来那几层样式，不用到处写 !important
    const css = document.createElement('style');
    css.textContent = `
.zmps { --sh: calc(168px * var(--sk, 1)); --aw: 200px; --h1: #f3e4cc; --h2: #ecd6b8; --edge: #dcc49a; }
.zmps.is-sun { --h1: #f5e0c2; --h2: #efcfa8; }
.zmps.is-dim { --h1: #e0d7ca; --h2: #d4c8b8; --edge: #cbbca6; }
.zmps.is-eve { --h1: #cbbfc9; --h2: #b6a8b8; --edge: #c9a96e; }
.zmps-sc { position: relative; height: var(--sh); overflow: hidden; border-radius: 24px 24px 0 0; background: linear-gradient(#fdf5e6, #f9e6cd); }
.is-eve > .zmps-sc { background: linear-gradient(#a8b3cf, #d7c6d0 62%, #efd6c3); }
.zmps-sc > * { position: absolute; }
.zmps-sc .dim { inset: 0; background: linear-gradient(#e7e4dd, #efe8dc); opacity: 0; transition: opacity .7s; }
.zmps.is-dim .dim { opacity: 1; }
.zmps-sc .sun { left: 50%; top: 24px; width: 200px; height: 200px; margin-left: -100px; border-radius: 50%; background: radial-gradient(circle, #ffe2a0 0 44%, rgba(255, 226, 160, .45) 45% 60%, rgba(255, 226, 160, .18) 61% 100%); opacity: 0; transform: translateY(70px); }
.zmps.is-sun .sun { opacity: 1; transform: none; animation: zmps-sun .9s .1s cubic-bezier(.2, .8, .3, 1) backwards; }
@keyframes zmps-sun { from { opacity: 0; transform: translateY(70px); } }
.zmps.is-eve .sun { left: auto; right: 10%; top: 16px; width: 32px; height: 32px; margin: 0; background: none; box-shadow: inset 9px -4px 0 0 #f3e2b6; opacity: 1; transform: none; }
.zmps-sc .cl { animation: zmps-cl 26s ease-in-out var(--d) infinite alternate; }
.zmps-sc .cl path { fill: #fffdf8; stroke: #fffdf8; stroke-width: 2.4; stroke-linejoin: round; }
.is-eve > .zmps-sc .cl { opacity: .5; } .is-eve > .zmps-sc .cl + .cl { display: none; }
@keyframes zmps-cl { to { transform: translateX(16px); } }
.zmps-sc .hl { left: 0; bottom: 0; width: 100%; height: 112px; }
.zmps-sc .rg { left: 0; bottom: -1px; width: 100%; height: 42px; }
.zmps-sc .rg .f { fill: #fffdf8; } .zmps-sc .rg .e { fill: none; stroke: var(--edge); stroke-width: 3.5; vector-effect: non-scaling-stroke; }
.zmps-sc .pw { left: 0; bottom: 0; width: 100%; height: 40px; fill: #c9a96e; }
.is-eve > .zmps-sc .pw { fill: #2f4a6d; }
.zmps.no-sun .sun, .zmps.no-pw .pw { display: none; }

${S} { position: relative; box-sizing: border-box; width: min(340px, 100%); max-width: 100%; max-height: none; overflow: visible; padding: 0 20px 20px; border: 0; border-radius: 24px; background: #fffdf8; color: #1d1b18; box-shadow: 0 0 0 1px rgba(29, 27, 24, .08), 0 20px 46px rgba(29, 27, 24, .28); text-align: center; display: block; }
${S} > .zmps-sc { margin: 0 -20px; }
${S} > .zmps-art { position: absolute; left: 0; right: 0; top: 0; height: var(--sh); margin: 0; display: flex; align-items: flex-end; justify-content: center; pointer-events: none; }   /* 图贴着坡站，高出来的从上沿探出去 */
${S} > .zmps-art > * { flex: none; box-sizing: border-box; width: calc(var(--aw) * var(--w, 1)); height: auto; max-width: none; aspect-ratio: auto; margin: 0 0 calc(10px - var(--dy, 0) * var(--aw) / 200); padding: 0; pointer-events: auto; }
${S} > .zmps-art svg { display: block; width: 100%; height: auto; overflow: visible; }
${S}.is-bare > .zmps-art { display: none; }
${S} :is(h2, h3) { display: block; margin: 8px 0 0; font-size: 24px; font-weight: 700; line-height: 1.3; letter-spacing: .06em; text-align: center; text-wrap: balance; }
${S} :is(h2, h3) > small { display: block; margin-top: 4px; font-size: 16px; font-weight: 500; line-height: 1.4; letter-spacing: .04em; color: #6a6358; }
${S} p, ${S} .zn-cap { margin: 6px 0 0; font-size: 14.5px; line-height: 1.5; color: #6a6358; text-align: center; }
${S} .zn-cap { display: flex; justify-content: center; margin: 8px 0 0; font-size: 16px; color: #1d1b18; }
${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) { display: flex; flex-flow: row nowrap; justify-content: stretch; align-items: stretch; gap: 12px; width: 100%; margin: 20px 0 0; padding: 0; }
${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > :is(.zm-btn, button) { flex: 1 1 0; min-width: 0; height: 48px; padding: 0 6px; border: 1.5px solid #1d1b18; border-radius: 24px; font-size: 16px; font-weight: 700; white-space: nowrap; background: #fffdf8; color: #1d1b18; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > :first-child:not(:last-child) { flex: 0 0 36%; }
${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > :is(.zm-btn-primary, .is-main) { background: #1d1b18; color: #fbf6ec; }
${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > :is(.zm-btn, button) svg { width: 18px; height: 18px; }
${S} .zm-pause-ic, ${S} .zmw-big { display: none; }
/* 按键一律只写字、不带图标（2026-12-26 用户：有的带有的不带，风格不统一）——意思由上面那幅图和字说清；门票小签（.zmw-tag）不算图标，照留 */
${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > * > svg { display: none; }
${S} .zmps-ra > button { box-shadow: none; } ${S} .zmps-ra > .is-plain { border-color: #1d1b18; color: #1d1b18; padding: 0 6px; }
${S}.zmw-short .zmw-tasks { margin-top: 16px; }
${S}.zmw-short .zmw-row { margin: 12px 0 0; }
${S} .zm-tutask-cards { margin-top: 18px; }
.zmps-x { position: absolute; z-index: 3; top: 10px; right: 10px; display: grid; place-items: center; width: 34px; height: 34px; padding: 0; box-sizing: border-box; border: 1.5px solid #1d1b18; border-radius: 50%; background: #fffdf8; color: #1d1b18; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.zmps-x::after { content: ''; position: absolute; inset: -8px; } .zmps-x svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; } .zmps-x:active { background: #f3ecdf; }
.zmps:has(> .zmps-x) .zmps-sc .cl + .cl { margin: 34px 0 0 -8px; }   /* 右边那朵云给叉让开 */
${S}:has(> .zmps-x) { padding-bottom: 24px; }
@media (max-width: 359px) { ${S} { padding-left: 16px; padding-right: 16px; } ${S} > .zmps-sc { margin: 0 -16px; } ${S} :is(h2, h3) { font-size: 21px; letter-spacing: .03em; } ${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > :is(.zm-btn, button) { font-size: 15px; } }
@media (max-height: 640px) {
  .zmps { --sh: calc(132px * var(--sk, 1)); --aw: 160px; }
  .zmps-sc .hl { height: 88px; } .zmps-sc .rg { height: 34px; } .zmps-sc .pw { height: 32px; }
  ${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) { margin-top: 14px; } ${S} { padding-bottom: 16px; }
}
@media (max-height: 420px) { .zmps { --sh: calc(92px * var(--sk, 1)); --aw: 112px; } .zmps-sc .hl { height: 62px; } .zmps-sc .rg { height: 26px; } .zmps-sc .pw { display: none; } ${S} :is(h2, h3) { font-size: 20px; margin-top: 4px; } ${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) { margin-top: 10px; } ${S} :is(.zm-actions, .zm-pause-actions, .zmps-ra) > :is(.zm-btn, button) { height: 42px; } }
@media (prefers-reduced-motion: reduce) { .zmps-sc *, .zmps.is-sun .sun { animation: none !important; transition: none !important; } }`;
    document.head.appendChild(css);
  }
  if (ON) { if (document.head) style(); else document.addEventListener('DOMContentLoaded', style); }

  root.ZMPop = { on: ON, dress, strip, morph, pop, X, two, scene: () => SC };
})(window);
