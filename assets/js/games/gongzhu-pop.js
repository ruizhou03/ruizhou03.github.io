/* 拱猪弹窗的公用样子（2026-12-25 用户：「猪币不够了」那张「设计得特别好」，照同样的风格用到其他弹窗）。
 * 一张弹窗 = 上面一幕景（天、云、远山、一道坡线）+ 主角站在坡上、头高出弹窗上沿 + 大标题 + 并排两颗键（左窄右宽）。
 *
 * 用法：弹窗照旧写（图、标题、一句话、按键），放进页面以后叫一声 GZPop.dress(卡片, 天气, { w, sh, pop })，它把图挪进景里、套上样子；
 *   天气：day 平常（问一句）/ sun 放晴（好事）/ dim 阴天（没成、不够）/ eve 傍晚（暂停）
 *   w = 图多宽（默认 220，200×186 格的坐猪正好站在坡上）；dy = 图往下挪几像素（脚底留白多的图用）；sh = 景多高（默认 176）；pop: false = 不要弹出来那一下（原地换内容时）
 *   图不是平涂的那套（?gzpp=0）就什么也不做，还是原来的样子。
 * 只是告诉一声的（领到奖励、进度回来了）不放按键：把 GZPop.X 拼进去，右上角一个叉（data-x）；点空白处也能关（2026-12-25 用户：「只保留右上角的叉叉」）。
 * 标题太长自动拆成两行、一大一小（见 two）。
 * 只要那幕景（自己排版的，如「猪币不够了」）用 GZPop.scene()，卡片上加 gzps-k 和天气。
 * 点了要等服务器的键（2026-12-25 用户：等的时候要有个衔接，别像卡住；全游戏同一套）：GZPop.wait(键, () => 发请求)，见下。 */
(function (root) {
  'use strict';
  const H = 120, P = (n) => Math.round(n * 10) / 10;
  // 两道山：和签到 / 任务页是同一条起伏（gongzhu-day-pv.js 的 far / mid），这里自己带一份，牌桌上那份还没下来也画得出
  const far = (u) => 44 + 20 * Math.sin(u * 3.1 + 2.6) + 7 * Math.sin(u * 7 + 1), mid = (u) => 66 + 17 * Math.sin(u * 4.1 - 0.4);
  const hill = (f, c) => { let d = ''; for (let i = 0; i <= 28; i++) { const u = -0.03 + 1.06 * i / 28; d += (i ? 'L' : 'M') + P(u * 100) + ' ' + P(f(u)); } return '<path d="' + d + 'V112H-3Z" fill="var(' + c + ')"/>'; };
  const cloud = (x, y, w, d) => '<svg class="cl" viewBox="0 0 60 24" style="overflow:visible;left:' + x + ';top:' + y + ';width:' + w + 'px;--d:' + d + 's"><path d="M9 23a8 8 0 0 1 1-16 12 12 0 0 1 22-2 9 9 0 0 1 14 5 6.7 6.7 0 0 1 5 13Z"/></svg>';
  const SC = '<div class="gzps-sc" aria-hidden="true"><i class="dim"></i><i class="sun"></i>' + cloud('8%', '24%', 44, 0) + cloud('77%', '15%', 54, -9) +
    '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, '--h1') + hill(mid, '--h2') + '</svg>' +
    '<svg class="rg" aria-hidden="true" viewBox="0 0 100 24" preserveAspectRatio="none"><path class="f" d="M0 15Q50 -7 100 15V25H0Z"/><path class="e" d="M0 15Q50 -7 100 15"/></svg></div>';
  const ART = '.p2-art, .gzart, .gz-cap-art, .gz-pause-pig, .gzac-bye, .gzad-art, .gzart-svg, .gzrd-cardart, .gzt-first-art, .gz-expask-art';
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pop = (c) => { if (c.animate) c.animate(calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(18px) scale(.94)', opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], calm() ? 160 : { duration: 340, easing: 'cubic-bezier(.3, 1.35, .5, 1)' }); };

  const X = '<button type="button" class="gzps-x" data-x aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button>';
  // 标题拆两行：「恭喜你！学完了「明牌教程」」→ 恭喜你！/ 学完了「明牌教程」；「已屏蔽「一二三四五六」」→ 已屏蔽 / 「一二三四五六」（2026-12-25 用户：一行不能有这么多字，分两行，大小有侧重）
  function two(t) {
    const m = t && !t.children.length && /^(.+?！)(.+)$|^(已.+?)(「.+」)$/.exec(t.textContent);
    if (!m) return;
    const b = document.createElement('small');
    b.textContent = m[2] || m[4];
    t.textContent = m[1] || m[3];
    t.appendChild(b);
  }

  function dress(card, sky, o) {
    o = o || {};
    const art = card && card.querySelector(ART);
    if (!art || !(root.GongzhuPig && root.GongzhuPig.scene)) return false;
    if (card.querySelector('.gzps-sc')) return true;
    const box = document.createElement('div');
    box.className = 'gzps-art';
    if (o.w) box.style.setProperty('--w', o.w / 220);
    if (o.dy) box.style.setProperty('--dy', o.dy);
    box.appendChild(art);
    card.insertAdjacentHTML('afterbegin', SC);
    card.firstChild.after(box);
    card.classList.add('gzps', 'gzps-k', 'is-' + (sky || 'day'));
    if (o.sh) card.style.setProperty('--sk', o.sh / 176); else card.style.removeProperty('--sk');
    two(card.querySelector('h2, .gzme-low-t'));
    if (o.pop !== false) pop(card);
    else if (sky === 'dim' && !calm()) {   // 原地换成阴天（清零没通过）：天慢慢暗下来，不突变
      card.querySelector('.dim').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
      card.querySelectorAll('.hl path').forEach((x, i) => x.animate([{ fill: i ? '#ead3bd' : '#f1dfcd' }, { fill: getComputedStyle(x).fill }], { duration: 500, easing: 'ease-out' }));
    }
    return true;
  }
  // 弹窗要重复用同一个框时（牌桌那几张）：换内容之前把上一张的样子去掉
  function strip(card) {
    ['gzps', 'gzps-k', 'is-day', 'is-sun', 'is-dim', 'is-eve'].forEach((c) => card.classList.remove(c));
    card.style.removeProperty('--sk');
  }

  /* 等服务器的时候，键上的字换成三个依次跳的点（颜色随键上的字），回来了再换回去；等着的时候再点不算数。
   * wait(键, f) 回的就是 f 的结果；没有键（null）就只是 f()。头像这类不是键的：点盖在上面，底下还看得见（av）。
   * dots(键, 开 / 关) 只管样子，给自己管「等到什么时候」的地方用（邮箱验证码登录） */
  function dots(b, on, av) {   // 标签名是自己起的：不吃各处写给键里 span / i 的样式
    if (on) {
      const s = getComputedStyle(b);
      if (!av) b.style.setProperty('--gzw', s.color);
      if (s.position === 'static') b.classList.add('gzw-rel');
      b.insertAdjacentHTML('beforeend', '<gz-dots class="gzw-dots' + (b.clientWidth < 64 ? ' is-s' : '') + '" aria-hidden="true"><gz-dot></gz-dot><gz-dot></gz-dot><gz-dot></gz-dot></gz-dots>');
      b.classList.add('gzw', av ? 'gzw-av' : 'gzw-key');
      b.setAttribute('aria-busy', 'true');
      return;
    }
    const d = b.querySelector(':scope > .gzw-dots');
    if (d) d.remove();   // 等的时候键上的字换过，点已经跟着没了
    b.classList.remove('gzw', 'gzw-av', 'gzw-key', 'gzw-rel');
    b.style.removeProperty('--gzw');
    b.removeAttribute('aria-busy');
  }
  async function wait(b, f, av) {
    if (!b) return f();
    if (b.classList.contains('gzw')) return new Promise(() => {});
    dots(b, true, av);
    try { return await f(); } finally { dots(b, false); }
  }

  const S = '.gzps:not(#_)';   // :not(#_) 只为压过牌桌弹窗那几层旧样式，不用到处写 !important
  const css = document.createElement('style');
  css.textContent = `
.gzps-k { --sh: calc(176px * var(--sk, 1)); --aw: 220px; --h1: #f1dfcd; --h2: #ead3bd; }
.gzps-k.is-sun, .gzps-k.is-ok { --h1: #f3ddc6; --h2: #eed0b6; }
.gzps-k.is-dim:not(.is-ok) { --h1: #ddd3c6; --h2: #d2c6b7; }
.gzps-k.is-eve { --h1: #cdb9c0; --h2: #b9a3ae; }
/* 天、远山都不画到最底下（底下那 4px 只有地，和卡片一个颜色）。手机像素不是整数倍时底边落在半个像素上，画到底的话会从缝里透成一条横线（2026-12-26 刁钻测试第二十七轮） */
.gzps-sc { position: relative; box-sizing: border-box; height: var(--sh); padding-bottom: 4px; background-clip: content-box !important; overflow: hidden; border-radius: 22.5px 22.5px 0 0; background: linear-gradient(#fdf0dc, #fbe3cd); }
.is-eve > .gzps-sc { background: linear-gradient(#a9b1cd, #dcc6cd 62%, #f0d5c4); }
.gzps-sc > * { position: absolute; }
.gzps-sc .dim { inset: 0 0 4px; background: linear-gradient(#e6e4de, #efe7db); opacity: 0; transition: opacity .7s; }
.gzps-k.is-dim:not(.is-ok) .dim { opacity: 1; }
.gzps-sc .sun { left: 50%; top: 26px; width: 210px; height: 210px; margin-left: -105px; border-radius: 50%; background: radial-gradient(circle, #ffe3a3 0 46%, rgba(255, 227, 163, .45) 47% 62%, rgba(255, 227, 163, .2) 63% 100%); opacity: 0; transform: translateY(70px); transition: transform .9s cubic-bezier(.2, .8, .3, 1), opacity .5s; }
.gzps-k.is-ok .sun { opacity: 1; transform: none; }
.gzps-k.is-sun .sun { opacity: 1; transform: none; animation: gzps-sun .9s .1s cubic-bezier(.2, .8, .3, 1) backwards; }
@keyframes gzps-sun { from { opacity: 0; transform: translateY(70px); } }
.gzps-k.is-eve .sun { left: auto; right: 9%; top: 16px; width: 34px; height: 34px; margin: 0; background: none; box-shadow: inset 9px -4px 0 0 #fff3cf; opacity: 1; transform: none; transition: none; }
.gzps-sc .cl { animation: gzps-cl 26s ease-in-out var(--d) infinite alternate; } .gzps-sc .cl path { fill: #fffdf8; } .is-eve > .gzps-sc .cl { opacity: .5; } .is-eve > .gzps-sc .cl + .cl { display: none; }
@keyframes gzps-cl { to { transform: translateX(16px); } }
.gzps-sc .hl { left: 0; bottom: 0; width: 100%; height: 120px; } .gzps-sc .hl path { transition: fill .7s; }
.gzps-sc .rg { left: 0; bottom: -1px; width: 100%; height: 44px; }
.gzps-sc .rg .f { fill: #fffdf8; } .gzps-sc .rg .e { fill: none; stroke: #dccbb2; stroke-width: 4; vector-effect: non-scaling-stroke; }

${S} { position: relative; box-sizing: border-box; width: min(350px, 100%); max-height: calc(100% - 24px); overflow: visible; padding: 0 20px 20px; gap: 0; border: 1.5px solid #1d1b18; outline: 0; border-radius: 24px; background: #fffdf8; color: #1d1b18; box-shadow: 0 3px 0 #1d1b18; text-align: center; font-family: 'GZ Serif', 'Noto Serif SC', 'Songti SC', 'STSong', 'Noto Serif CJK SC', 'Source Han Serif SC', serif; }
${S}.gzmp-rc { max-height: none; grid-template-columns: minmax(0, 1fr); justify-items: center; }
${S} > .gzps-sc { flex: none; justify-self: stretch; margin: 0 -20px; }
${S} > .gzps-art { position: absolute; left: 0; right: 0; top: 0; height: var(--sh); margin: 0; display: flex; align-items: flex-end; justify-content: center; pointer-events: none; }   /* 图贴着景的下沿站，高出来的部分从上沿探出去 */
${S} > .gzps-art > * { flex: none; width: calc(var(--aw) * var(--w, 1)); max-width: none; height: auto; margin: 0 0 calc(var(--dy, 0) * var(--aw) / -220); pointer-events: auto; }
${S} > .gzps-art svg { display: block; overflow: visible; }
${S} > .gzps-art > :is(.p2-art, .gz-cap-art, .gz-pause-pig, .gzac-bye, .gzad-art, .gzart) > svg { width: 100%; height: auto; margin: 0; }
${S} > .gzps-art :is(.gzad-star, .gz-cap-star, .gzid-tw, .gzpg-st) { display: none; }   /* 有了天和山，旁边不再撒小星 */
${S} > .gzps-art .p2-gd { display: none; }   /* 站在坡上了，不另画地面线 */
${S} .gz-dialog-body { margin: 0; padding: 0; overflow-x: visible; }
${S}:not(.is-scroll) .gz-dialog-body { overflow: visible; }
${S} :is(h2, .gzme-low-t, .gzv-what) { display: block; margin: 6px 0 0; font-size: 24px; font-weight: 700; line-height: 1.3; letter-spacing: .06em; text-align: center; white-space: normal; text-wrap: balance; }
${S} :is(h2, .gzme-low-t) > small { display: block; margin-top: 4px; font-size: 16px; font-weight: 500; line-height: 1.4; letter-spacing: .04em; color: #6b645b; }
${S} :is(p, .gz-note):not(.gzv-what) { margin: 6px 0 0; font-size: 14.5px; line-height: 1.5; color: #6b645b; text-align: center; }
${S} :is(.gzrd-amt, .gzad-amt) { margin-top: 10px; font-size: 34px; align-items: center; } ${S} .gzpg-vd { margin-top: 12px; }
.gzps-x { position: absolute; z-index: 3; top: 10px; right: 10px; display: grid; place-items: center; width: 34px; height: 34px; padding: 0; box-sizing: border-box; border: 1.5px solid #1d1b18; border-radius: 50%; background: #fffdf8; color: #1d1b18; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzps-x::after { content: ''; position: absolute; inset: -8px; } .gzps-x svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; } .gzps-x:active { background: #f3ecdf; }
.gzps-k:has(.gzps-x) .gzps-sc .cl + .cl { margin: 34px 0 0 -8px; }   /* 右边那朵云给叉让开 */
${S}:has(.gzps-x):not(:has(.gzmp-ra)) { padding-bottom: 26px; }
/* 领奖励时余额那一块不压暗，看得见猪币落进去：深色底改由这块空洞往外铺（me-pv gotCoins） */
.gzmp-mask.is-lit { background: none; overflow: hidden; } .gzps-hole { position: absolute; border-radius: 999px; box-shadow: 0 0 0 200vmax rgba(29, 27, 24, .36); pointer-events: none; }
/* 不是猪的主角：箱子放大一圈；会员卡摆正、和购买弹窗里一样大；教程那本书、四张明牌立在坡上 */
${S} { --u: 1; }
${S} > .gzps-art .gztz-art { transform: scale(calc(var(--u) * 1.04)); transform-origin: 50% 100%; } ${S} > .gzps-art .gztz-art.is-shut { transform: scale(calc(var(--u) * 1.4)); }
${S} > .gzps-art > .gzrd-cardart { width: 240px; height: 148px; margin: 0 0 36px; transform: scale(var(--u)); transform-origin: 50% 124%; }
${S} > .gzps-art .gzrd-cardart .gzvt-mini.gzvt-big { width: 240px; height: 148px; margin: 0; transform: none; animation-name: gzcb-float; } ${S} > .gzps-art .gzrd-cardart .gzvt-big > .gzvc-card { transform: scale(.8); }
${S} > .gzps-art > .gzt-first-art { width: auto; padding: 0; margin: 0 0 16px; transform: scale(calc(var(--u) * .84)); transform-origin: 50% 100%; }
${S} > .gzps-art > .gz-expask-art { width: 220px; height: 128px; margin: 0 0 18px; transform: scale(calc(var(--u) * 1.4)); transform-origin: 50% 100%; }
${S} :is(.gzpg-loot, .gzac-keep, .gzv-list, .gzac-roll) { margin-top: 12px; }
${S} .gzsc-body { min-height: 0; }
${S} .gzpg-loot > div { background: #f3ecdf; }
${S} :is(.gz-actions, .gzmp-ra) { display: flex; flex-flow: row nowrap; justify-content: stretch; align-items: stretch; gap: 12px; width: 100%; margin: 20px 0 0; padding: 0; border: 0; }
${S} :is(.gz-actions, .gzmp-ra) > :is(.gz-btn, .gzmp-btn) { flex: 1 1 0; min-width: 0; max-width: none; height: 48px; padding: 0 6px; border: 1.5px solid #1d1b18; border-radius: 24px; font-size: 16px; font-weight: 700; white-space: nowrap; background: #fffdf8; color: #1d1b18; box-shadow: 0 2px 0 #1d1b18; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
${S} :is(.gz-actions, .gzmp-ra) > :first-child:not(:last-child) { flex: 0 0 36%; }
${S} .gzmp-ra > .gzrd-gold { background: linear-gradient(180deg, #e9c46a, #c9a24a); border-color: #8a6a2a; color: #3b2a08; box-shadow: 0 2px 0 #8a6a2a; }
${S} :is(.gz-actions, .gzmp-ra) > :is(.gz-btn-primary, .is-pri):not(.gzrd-gold) { background: #b4392c; border-color: #b4392c; color: #fbf6ec; box-shadow: 0 2px 0 #7a1e1a; }
${S} :is(.gz-actions, .gzmp-ra) > :is(.gz-btn, .gzmp-btn):active { transform: translateY(2px); box-shadow: none; }
@media (max-width: 359px) { ${S} { padding-left: 16px; padding-right: 16px; } ${S} > .gzps-sc { margin: 0 -16px; } ${S} :is(h2, .gzme-low-t, .gzv-what) { font-size: 21px; letter-spacing: .03em; } ${S} :is(.gz-actions, .gzmp-ra) > * { font-size: 15px; } ${S} .gzpg-loot { gap: 6px; } ${S} .gzpg-loot > div { padding-left: 2px; padding-right: 2px; } ${S} .gzpg-loot > .is-coin:not(:only-child) > b { font-size: 15px; } }
@media (max-height: 640px) {
  .gzps-k { --sh: calc(136px * var(--sk, 1)); --aw: 170px; }
  .gzps-sc .hl { height: 92px; } .gzps-sc .rg { height: 34px; }
  ${S} { --u: .77; }
  ${S} :is(.gz-actions, .gzmp-ra) { margin-top: 14px; } ${S} { padding-bottom: 16px; }
}
@media (max-height: 420px) { .gzps-k { --sh: calc(96px * var(--sk, 1)); --aw: 120px; } ${S} { --u: .55; } .gzps-sc .hl { height: 66px; } .gzps-sc .rg { height: 26px; } }
.gzw { pointer-events: none; } .gzw-rel { position: relative; }
.gzw-key { color: transparent !important; opacity: 1 !important; } .gzw-key > :not(.gzw-dots) { visibility: hidden; }
.gzw-dots { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 7px; }
.gzw-dots gz-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--gzw, #fbf6ec); animation: gzw-dot 1s ease-in-out infinite; }
.gzw-dots gz-dot:nth-child(2) { animation-delay: .14s; } .gzw-dots gz-dot:nth-child(3) { animation-delay: .28s; }
.gzw-dots.is-s { gap: 4px; } .gzw-dots.is-s gz-dot { width: 5px; height: 5px; }
.gzw-av > .gzw-dots { border-radius: 50%; background: rgba(29, 27, 24, .5); }
@keyframes gzw-dot { 0%, 60%, 100% { transform: none; opacity: .45; } 30% { transform: translateY(-5px); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .gzps-sc *, .gzps-k.is-sun .sun, .gzw-dots gz-dot { animation: none !important; transition: none !important; } }`;
  document.head.appendChild(css);

  root.GZPop = { dress, strip, pop, X, wait, dots, scene: () => SC };
})(window);
