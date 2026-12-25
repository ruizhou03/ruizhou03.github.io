/* 拱猪 · 宝箱底层（window.GZChest，2026-12-25 用户：箱子在不同时期有不同的状态，签到、任务、新手、以后别的跟进度挂钩的奖励都用同一套，
 * 由「进度」和「能不能领」决定怎么动；够条件了也不自己打开，一律要玩家点了才开）
 *
 * 1. of(n, m, can, got)：做了 n 项 / 一共 m 项、现在能不能领、领过没有 → 状态和一轮动作多长。所有箱子、礼盒只从这里取状态，别处不要自己分档：
 *      s0    还没开始          不动
 *      s1    不到一半          隔一会儿轻轻晃两下
 *      s2    过半              轻跳一下
 *      s3    做完了、还没到能领的时候（新手礼盒等第二天）  轻跳两下
 *      ready 能领              跳两下、盖子跟着颠，一道柔光扫过去，一直等到点它
 *      got   领过了            空箱、不动、淡一点
 *    越接近做完，一轮越短（--t：4.6 秒 → 2.8 秒）。吊在绳子上的木箱同样分档，只是把跳换成绕着圆点晃。
 *    样子照用户 2026-12-24 给新手礼盒定的：动静要收敛，蹦太高「太夸张」，背后的光芒、光环「过于廉价」，旁边闪的小星「多余」（2026-12-25），都别加
 * 2. btn({...})：一颗能点的箱子；art()：只要图；sweep()：给别的盒子（新手礼盒）加同一道光
 * 3. open(btn, 装的什么, then)：点了以后的开箱：箱子往下一沉 → 盖子掀开、东西冒出来 → then 里发奖、出弹窗。先演后发，中途关掉页面 = 没开，箱子还在
 * 4. 开出猪币：不出弹窗，箱子里那几枚自己飞进余额（gongzhu-me-pv.js chestCoins，2026-12-25 用户）；开出会员：出弹窗，卡和天数要看清楚
 * 5. swap(旧, 新)：进度变了换状态，正跳在半空的先落地再换，不闪
 * 加新的进度奖励：btn({ red, n, m, can, got, attr: 'data-xx' }) 放上去，点的时候 can 就 open()，不 can 就给看里面有什么 */
(function (root) {
  'use strict';
  const INK = '#1d1b18';
  const reduce = () => { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const coin = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.8"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></g>';
  const SPADE = 'M0-9.5c3.6 4.4 8.8 6.6 8.8 11 0 3.2-3 4.8-5.6 3.6-.8-.4-1.5-1-2-1.8l1.3 5.7h-5l1.3-5.7c-.5.8-1.2 1.4-2 1.8-2.6 1.2-5.6-.4-5.6-3.6 0-4.4 5.2-6.6 8.8-11Z';

  function of(n, m, can, got) {
    const p = m > 0 ? Math.max(0, Math.min(1, n / m)) : 0;
    return { st: got ? 'got' : can ? 'ready' : p >= 1 ? 's3' : p >= 0.5 ? 's2' : p > 0 ? 's1' : 's0', t: can || p >= 1 ? 2.8 : Math.round((4.6 - 2 * p) * 10) / 10 };
  }

  /* 能领时的光影：clip = 光只照在这块形状里，w = 光带的两道斜条 */
  let gid = 0;
  const sweep = (clip, w) => { const id = 'gzchc' + (++gid); return '<clipPath id="' + id + '">' + clip + '</clipPath><g clip-path="url(#' + id + ')" stroke="none"><g class="chw"><path d="' + w + '" fill="#fff" opacity=".42"/></g></g>'; };
  const star = (x, y, r, cls, c) => '<path class="' + cls + '" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="' + c + '" stroke="none"/>';

  /* 路上那只开箱时冒出来的会员卡：个头太小，只画个样子（字画成横线），颜色跟着自己那一档走。弹窗里的大箱子放的是真会员卡，见 big() */
  const vipc = () => {
    const S = root.GongzhuShopPv, t = / is-t([12])/.exec((S && S.card && S.card()) || ''), g = 'gzchg' + (++gid), c = 'gzchr' + gid;
    const K = [['#f6dc92', '#eac56a', '#d3a445', '#a9802f', '#8a6120'], ['#f1efe9', '#d6d2c9', '#b4afa4', '#a9802f', '#5b564b'], ['#3a332b', '#1c1815', '#0f0d0b', '#a9802f', '#d9b765']][t ? +t[1] : 0];
    return '<g transform="translate(17 0) scale(.86)"><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + K[0] + '"/><stop offset=".5" stop-color="' + K[1] + '"/><stop offset="1" stop-color="' + K[2] + '"/></linearGradient><clipPath id="' + c + '"><rect width="100" height="63" rx="7"/></clipPath></defs>' +
      '<rect width="100" height="63" rx="7" fill="url(#' + g + ')"/><g clip-path="url(#' + c + ')" fill="#fff" opacity="' + (t && t[1] === '2' ? .1 : .28) + '"><path d="M58-4H78L42 67H22Z"/><path d="M84-4H89L53 67H48Z"/></g>' +
      '<rect width="100" height="63" rx="7" fill="none" stroke="' + INK + '" stroke-width="3"/><rect x="4.5" y="4.5" width="91" height="54" rx="4" fill="none" stroke="' + K[3] + '" stroke-width="1.1"/>' +
      '<g transform="translate(18.5 19)"><circle r="9.6" fill="#f7e2a6" stroke="#a9802f" stroke-width="1.2"/><ellipse rx="6" ry="4.5" fill="#c08f35"/><ellipse cx="-2.2" rx="1.2" ry="1.9" fill="#6d4d14"/><ellipse cx="2.2" rx="1.2" ry="1.9" fill="#6d4d14"/></g>' +
      '<path d="M34 19h46M11 34h22M11 48h34" stroke="' + K[4] + '" stroke-width="5" stroke-linecap="round" opacity=".75"/></g>';
  };
  /* 画：red = 红漆金边、黑桃锁，不然是木箱；open = '' 关着 | 'coin' 开着冒猪币 | 'card' 开着立一张会员卡 | 'empty' 开着空的；rope = 吊在绳子上；light = 带那道光（能领时）；
   * mv = 开箱那一段用的：关着的盖子和掀开的盖子都画上，谁露出来由动画管；part = 开着的空箱分两层画：'back' 影子 + 盖子、'front' 箱身，中间好夹东西 */
  function art(red, open, rope, light, mv, part) {
    if (open && !/^(card|empty)$/.test(open)) open = 'coin';
    const I = INK, C = red ? { b: '#a93226', l: '#c4473a', d: '#6d1c14', g: '#efcb6b' } : { b: '#b8733d', l: '#d18b4f', d: '#5d3518', g: '#e3c27a' }, id = 'gzchd' + (++gid);
    const band = (y0, y1) => [27, 93].map((x) => '<path d="M' + (x - 5) + ' ' + y0 + 'h10v' + (y1 - y0) + 'h-10Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2"/>').join('');
    const body = '<path d="M10 56h100v34a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8Z" fill="' + C.b + '" stroke="' + I + '" stroke-width="3" stroke-linejoin="round"/><path d="M12 76h96" stroke="' + I + '" stroke-width="1.6" opacity=".22"/>' + band(56, 98) +
      '<path d="M8 52h104v9H8Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6" stroke-linejoin="round"/>';
    const lock = red ? '<circle cx="60" cy="63" r="13" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6"/><path transform="translate(60 63) scale(.86)" d="' + SPADE + '" fill="' + I + '"/>'
      : '<rect x="49" y="50" width="22" height="25" rx="5.5" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6"/><path d="M60 59v7" stroke="' + I + '" stroke-width="3.6" stroke-linecap="round"/>';
    const sh = '<ellipse cx="60" cy="101" rx="52" ry="4.5" fill="' + I + '" opacity=".12"/>';
    // 吊着的：svg 的上沿 = 圆点的正中，两股绳从圆点下沿拉到箱子的两条箍上（盖子后面一直接到箱身，盖子翻过去的时候绳子也不悬空），晃的时候整个绕着圆点转，绳子不会断开
    const tie = (y, y1) => '<path d="M60 ' + y + 'L27 ' + y1 + 'V54M60 ' + y + 'L93 ' + y1 + 'V54" fill="none" stroke="#a9802f" stroke-width="4.6" stroke-linecap="round"/>';
    // 盖子（.chl 关着的，.cho 掀开的）都绕着自己和箱身相接的那条边动
    const hinge = (cls, y, h) => '<g transform="translate(60 ' + y + ')"><g class="' + cls + '"><g transform="translate(-60 -' + y + ')">' + h + '</g></g></g>';
    const lid = hinge('chl', 56, '<path d="M10 54V34a20 20 0 0 1 20-20h60a20 20 0 0 1 20 20v20Z" fill="' + C.l + '" stroke="' + I + '" stroke-width="3" stroke-linejoin="round"/>' +
      [27, 93].map((x) => '<path d="M' + (x - 5) + ' 53V' + (x < 60 ? 16 : 14.6) + 'q5-1.6 10 0V53Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2"/>').join('') + '<path d="M37 20.5h30" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/><path d="M8 49h104v9H8Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6" stroke-linejoin="round"/>');
    if (!open) return '<svg viewBox="' + (rope ? '0 -30 120 136' : '0 0 120 106') + '" aria-hidden="true">' + (rope ? tie(-9, 15) : sh) + body + lid + lock +
      (light ? sweep('<path d="M11.5 53V34A18.5 18.5 0 0 1 30 15.5h60A18.5 18.5 0 0 1 108.5 34V53H110.5V57H108.5V90A6.5 6.5 0 0 1 102 96.5H18A6.5 6.5 0 0 1 11.5 90V57H9.5V53Z"/>', 'M20 8H40L14 102H-6ZM47 8H54L28 102H21Z') : '') + '</svg>';
    const inside = open === 'coin' ? coin(16, 22, 0.82) + coin(76, 22, 0.82) + coin(32, 8, 0.9) + coin(60, 9, 0.9) + coin(28, 30, 0.86) + coin(64, 30, 0.86) + '<g class="gzrd-big">' + coin(41, 14, 1.18) + '</g>'
      : open === 'card' ? vipc() : '';
    return '<svg viewBox="' + (rope ? '0 -48 120 154' : '0 -18 120 124') + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.d + '"/><stop offset="1" stop-color="#2b120b"/></linearGradient></defs>' + (part === 'front' ? '' : rope ? tie(-27, -6) : sh) + '<g class="chm">' +
      (part === 'front' ? '' : hinge('cho', 54, '<path d="M14 52 6 12A20 20 0 0 1 26-12h68a20 20 0 0 1 20 24l-8 40Z" fill="' + C.l + '" stroke="' + I + '" stroke-width="3" stroke-linejoin="round"/><path d="M20 52 14 14A13 13 0 0 1 27-2h66a13 13 0 0 1 13 16l-6 38Z" fill="url(#' + id + ')" stroke="' + I + '" stroke-width="1.8"/>')) +
      (inside ? '<g class="chc" data-y="51">' + inside + '</g>' : '') + (part === 'back' ? '' : body + (mv ? lid : '') + lock) + '</g></svg>';
  }

  // o = { red, rope, n, m, can, got, attr: 'data-xx="…"', cls, label }
  function btn(o) {
    const s = of(o.n, o.m, o.can, o.got);
    return '<button type="button" class="' + (o.cls ? o.cls + ' ' : '') + 'gzch is-' + s.st + (o.rope ? ' is-rope' : '') + '" data-st="' + s.st + s.t + '" data-ch="' + (o.red ? 'red' : 'wood') + '" style="--t:' + s.t + 's" ' + (o.attr || '') + ' aria-label="' + (s.st === 'ready' ? '打开' : '') + (o.label || '宝箱') + '">' + art(o.red, s.st === 'got' ? 'empty' : '', o.rope, s.st === 'ready') + '</button>';
  }

  // 点开。没动画（手机设了「减弱动态效果」）就直接 then
  const LONG = 560;
  function open(b, what, then) {
    if (!b || b._op) return;
    if (reduce()) { then(); return; }
    b._op = 1; b.innerHTML = art(b.dataset.ch === 'red', what || 'coin', b.classList.contains('is-rope'), 0, 1); b.classList.remove('is-ready'); b.classList.add('is-opening');
    setTimeout(() => { b._op = 0; then(); }, LONG);
  }

  /* 开着的箱子里看得见的那几枚猪币，从最前面的数起：el = 画在箱子里的那枚，x y = 屏幕上的圆心，d = 整枚多宽，rim = 箱口在屏幕上多高（比它低的部分被箱身挡着，.chc 的 data-y）。
   * 飞进余额就从这儿一枚枚起飞（gongzhu-me-pv.js chestCoins）。箱子要停稳了再量（开箱演完就是停稳的） */
  function loot(b) {
    const g = b && b.querySelector('svg'), v = g && g.viewBox.baseVal, r = g && g.getBoundingClientRect(), k = v && v.width ? r.width / v.width : 0;
    if (!k) return [];
    return [...g.querySelectorAll('.chc g[transform]')].reverse().map((el) => {
      const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)/.exec(el.getAttribute('transform')), s = +m[3], rim = r.top + (+el.closest('.chc').dataset.y - v.y) * k;
      return { el, x: r.left + (+m[1] + 16 * s - v.x) * k, y: r.top + (+m[2] + 16 * s - v.y) * k, d: 32 * s * k, rim };
    });
  }

  // 猪币弹出去那一下：箱子先往下一压（KICK 毫秒压到底），再弹起来，猪币就在弹起来的时候飞出去。吊着的木箱是往下一坠、再荡回来
  const KICK = 105;
  // 一压一弹。签到、任务那些没有箱子的，压的是那枚猪币图标（gongzhu-me-pv.js gainPts），节奏一样
  function push(x, K) {
    x.animate((K || ['none', 'scale(1.12, .78)', 'scale(.93, 1.15)', 'scale(1.03, .97)', 'none']).map((transform, i) => ({ transform, offset: [0, 0.27, 0.46, 0.74, 1][i], easing: i ? 'ease-in-out' : 'cubic-bezier(.3, 0, .6, 1)' })), { duration: KICK / 0.3 });
  }
  function kick(b) {
    const g = b && b.querySelector('svg'), rope = b && b.classList.contains('is-rope'), x = rope ? g.querySelector('.chm') : g;
    if (!x || !x.animate || reduce()) return;
    push(x, rope && ['none', 'translateY(9px)', 'translateY(-6px)', 'translateY(2px)', 'none']);
  }

  // 同一颗箱子换状态：x 在页面上，y 是新画的那颗。跳在半空就先落地（0.16 秒）再换
  function swap(x, y) {
    if (x._op) return;                       // 正在开：开完会整个换
    if (x._nx) { x._nx = y; return; }        // 正在落地：落地后换成最新的
    if (x.dataset.st === y.dataset.st) return;
    const g = x.firstElementChild, tf = g && !x.classList.contains('is-opening') ? root.getComputedStyle(g).transform : 'none';
    if (!g || !g.animate || tf === 'none' || tf === 'matrix(1, 0, 0, 1, 0, 0)') {
      x.replaceWith(y);
      if (x.classList.contains('is-opening') && y.animate && !reduce()) y.animate([{ opacity: 1 }, { opacity: root.getComputedStyle(y).opacity }], { duration: 320, easing: 'ease-out' });   // 刚开完：慢慢淡成领过的空箱
      return;
    }
    x._nx = y;
    const end = () => { const z = x._nx; x._nx = null; x.replaceWith(z); };
    g.animate([{ transform: tf }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }).onfinish = end;
  }

  // 弹窗里的大箱子：what 空 = 关着的（还没到，先看看里面有什么），不然是开着的、旁边几颗星（会员卡旁边不加，2026-12-24 用户说不好看）。
  // 'card' = 开出会员：立在箱口里的是玩家自己那张真会员卡（2026-12-25 用户：「希望这里用真实的卡」），card = GongzhuShopPv.card(哪档)；盖子、卡、箱身三层叠着，箱子也大一号，卡上的字才看得清
  const TW = '<svg class="tw" viewBox="0 0 200 150" aria-hidden="true">' + [[16, 46, 9], [184, 34, 8], [190, 96, 5], [10, 104, 5]].map(([x, y, r], i) => star(x, y, r, 'gzad-star', '#e9c66e').replace('<path', '<path style="--i:' + i + '"')).join('') + '</svg>';
  const big = (red, what, card) => '<div class="gztz-art' + (what ? '' : ' is-shut') + (card ? ' is-card' : '') + '">' +
    (card ? '<div class="cb">' + art(red, 'empty', 0, 0, 0, 'back') + '<span class="cv">' + card + '</span>' + art(red, 'empty', 0, 0, 0, 'front') + '</div>' : art(red, what)) + (what && !card ? TW : '') + '</div>';

  // 弹窗里「会员 N 天」那一行，和「猪币 +N」同一种写法
  const days = (n) => '<b class="gzrd-amt gzrd-amt-c gztz-vip">' + root.GZIC.vip() + '会员 ' + n + ' 天</b>';

  root.GZChest = { of, btn, art, open, loot, push, kick, KICK, swap, big, days, sweep, coin };

  const css = document.createElement('style');
  css.textContent = `
/* 宝箱 / 礼盒的动静，一套：--t 一轮多长（按进度给），--h 跳多高，--r 歪多少；吊着的 --a 晃多大，--sw 窄屏再收 */
.gzch > svg { transform-origin: 50% 100%; --h: 3px; --r: 2deg; } .gzch.is-s3 > svg { --h: 4px; --r: 2.5deg; } .gzch.is-ready > svg { --h: 8px; --r: 3.5deg; }
.gzch.is-s1:not(.is-open) > svg { animation: gzchSway var(--t, 4s) ease-in-out infinite; }
.gzch.is-s2:not(.is-open) > svg { animation: gzchHop var(--t, 3s) infinite; }
.gzch:is(.is-s3, .is-ready):not(.is-open) > svg { animation: gzchHop2 var(--t, 2.8s) infinite; }
.gzch.is-ready:not(.is-open):not(.is-rope) :is(.chl, .gl) { animation: gzchLid var(--t, 2.8s) infinite; }
.gzch.is-got { opacity: .75; }
@keyframes gzchSway { 0%, 62%, 100% { transform: none; } 70% { transform: rotate(-4deg); } 78% { transform: rotate(3.5deg); } 86% { transform: rotate(-2.5deg); } 93% { transform: rotate(1.5deg); } }
@keyframes gzchHop { 0%, 24%, 100% { transform: translateY(0) rotate(0) scale(1, 1); animation-timing-function: ease-in; } 5% { transform: translateY(0) rotate(0) scale(1.04, .95); animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 12% { transform: translateY(calc(var(--h) * -1)) rotate(calc(var(--r) * -1)) scale(1, 1); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 19% { transform: translateY(0) rotate(0) scale(1.03, .97); animation-timing-function: ease-out; } }
@keyframes gzchHop2 { 0%, 41%, 100% { transform: translateY(0) rotate(0) scale(1, 1); animation-timing-function: ease-in; } 4% { transform: translateY(0) rotate(0) scale(1.05, .94); animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 12% { transform: translateY(calc(var(--h) * -1)) rotate(calc(var(--r) * -1)) scale(1, 1); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 20% { transform: translateY(0) rotate(0) scale(1.05, .94); animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 28% { transform: translateY(calc(var(--h) * -.7)) rotate(var(--r)) scale(1, 1); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 35% { transform: translateY(0) rotate(0) scale(1.03, .97); animation-timing-function: ease-out; } }
@keyframes gzchLid { 0%, 5%, 21%, 36%, 100% { transform: translateY(0); } 15% { transform: translateY(var(--lid, -4px)); } 30% { transform: translateY(calc(var(--lid, -4px) * .7)); } }
/* 吊着的木箱：绕着圆点晃，同样一档比一档动得多 */
.gzch.is-rope > svg { transform-origin: 50% 0; --a: 3deg; } .gzch.is-rope.is-s2 > svg { --a: 4.5deg; } .gzch.is-rope:is(.is-s3, .is-ready) > svg { --a: 6deg; }
.gzch.is-rope:is(.is-s1, .is-s2) > svg { animation-name: gzchSwing; animation-timing-function: ease-in-out; } .gzch.is-rope:is(.is-s3, .is-ready) > svg { animation-name: gzchSwing2; animation-timing-function: ease-in-out; }
@keyframes gzchSwing { 0%, 52%, 100% { transform: rotate(0); } 9% { transform: rotate(calc(var(--sw, 1) * var(--a))); } 20% { transform: rotate(calc(var(--sw, 1) * var(--a) * -.83)); } 31% { transform: rotate(calc(var(--sw, 1) * var(--a) * .5)); } 42% { transform: rotate(calc(var(--sw, 1) * var(--a) * -.25)); } }
@keyframes gzchSwing2 { 0%, 62%, 100% { transform: rotate(0); } 7% { transform: rotate(calc(var(--sw, 1) * var(--a))); } 17% { transform: rotate(calc(var(--sw, 1) * var(--a) * -1)); } 27% { transform: rotate(calc(var(--sw, 1) * var(--a) * .85)); } 37% { transform: rotate(calc(var(--sw, 1) * var(--a) * -.6)); } 46% { transform: rotate(calc(var(--sw, 1) * var(--a) * .35)); } 54% { transform: rotate(calc(var(--sw, 1) * var(--a) * -.15)); } }
/* 收敛的光影：跳完才扫一道斜斜的柔光 */
.gzch .chw { transform: translateX(var(--w0, -62px)); animation: gzchSw var(--t, 2.8s) ease-in-out infinite; } @keyframes gzchSw { 0%, 42% { transform: translateX(var(--w0, -62px)); } 68%, 100% { transform: translateX(var(--w1, 120px)); } }
/* 开箱（${LONG} 毫秒）：往下一沉 → 盖子翻过去 → 里面的东西冒上来 */
.gzch.is-opening { pointer-events: none; } .gzch.is-opening > svg { animation: gzchOp ${LONG}ms both; } .gzch.is-opening.is-rope > svg { animation: none; }
.gzch.is-opening .chl { animation: gzchCl ${LONG}ms both; } .gzch.is-opening .cho { animation: gzchOl ${LONG}ms both; } .gzch.is-opening .chc { animation: gzchCo ${LONG}ms both; } .gzch.is-opening.is-rope .chm { animation: gzchMv ${LONG}ms both; }
@keyframes gzchOp { 0% { transform: none; animation-timing-function: ease-out; } 22% { transform: scale(1.06, .9); animation-timing-function: cubic-bezier(.3, 0, .4, 1); } 50% { transform: scale(.97, 1.05); animation-timing-function: ease-in-out; } 74% { transform: scale(1.02, .98); } 100% { transform: none; } }
@keyframes gzchCl { 0%, 20% { transform: none; animation-timing-function: ease-in; } 38% { transform: translateY(-5px) scaleY(.1); opacity: 1; } 38.1%, 100% { transform: translateY(-5px) scaleY(.1); opacity: 0; } }
@keyframes gzchOl { 0%, 37.9% { transform: scaleY(.1); opacity: 0; } 38% { transform: scaleY(.1); opacity: 1; animation-timing-function: cubic-bezier(.2, .7, .4, 1); } 62% { transform: scaleY(1.07); animation-timing-function: ease-in-out; } 80%, 100% { transform: none; opacity: 1; } }
@keyframes gzchCo { 0%, 40% { transform: translateY(44px); opacity: 0; } 41% { transform: translateY(44px); opacity: 1; animation-timing-function: cubic-bezier(.2, .7, .4, 1); } 74% { transform: translateY(-7px); animation-timing-function: ease-in-out; } 100% { transform: none; opacity: 1; } }
@keyframes gzchMv { 0%, 20% { transform: translateY(-18px); animation-timing-function: ease-in-out; } 70%, 100% { transform: none; } }
@media (prefers-reduced-motion: reduce) { .gzch > svg, .gzch svg * { animation: none !important; } }
/* 弹窗里的大箱子 */
.gztz-art { position: relative; width: 150px; margin: 0 auto; } .gztz-art > svg:first-child { display: block; width: 100%; overflow: visible; transform-origin: 50% 100%; animation: gztzPop .5s cubic-bezier(.3, 1.5, .5, 1) both; }
.gztz-art.is-card { width: 186px; } .gztz-art .cb { position: relative; aspect-ratio: 120 / 124; transform-origin: 50% 100%; animation: gztzPop .5s cubic-bezier(.3, 1.5, .5, 1) both; } .gztz-art .cb > svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; }
/* 真会员卡本来是 300 宽、歪着飘的：这里缩到 131 宽、摆正、不飘，描一圈墨边和箱子一样粗 */
.gztz-art .cv { position: absolute; left: 27.5px; top: 26px; width: 131px; height: 81px; border-radius: 8px; box-shadow: 0 0 0 2.5px #1d1b18; } .gztz-art .cv .gzvt-mini.gzvt-big { width: 100%; height: 100%; margin: 0; transform: none; filter: none; animation: none; } .gztz-art .cv .gzvt-mini.gzvt-big > .gzvc-card { transform: scale(.4367); }
.gztz-art.is-shut { width: 128px; } .gztz-art.is-shut > svg:first-child { animation: none; }
.gztz-art .tw { position: absolute; left: 50%; top: 50%; width: 200px; transform: translate(-50%, -54%); overflow: visible; pointer-events: none; }
@keyframes gztzPop { 0% { transform: scale(1.12, .74); } 55% { transform: scale(.95, 1.08); } 100% { transform: none; } }
.gztz-peek .gzmp-ra { grid-template-columns: 1fr; }
/* 开出会员的那张挂在页面最外层（gongzhu-id-pv.js vipCard），宽窄、留白、按键和开出猪币的对齐 */
.gzid-m.gztz-got .gzac-rc.gzmp-rc { box-sizing: border-box; width: min(300px, 100%); gap: 8px; padding: 14px 18px 16px; } .gzid-m.gztz-got .gzmp-ra { display: flex; justify-content: center; }
.gzrd-amt.gztz-vip { font: 700 26px/32px 'GZ Num', 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .02em; } .gztz-vip svg { flex: none; width: 28px; height: 28px; margin-top: 3px; }
`;
  document.head.appendChild(css);
})(window);
