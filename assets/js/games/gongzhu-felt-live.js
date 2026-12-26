/* 拱猪：会动的桌布（2026-12-25 用户：五套桌布加一点微微的动态）。同日用户说上线：默认开，玩家在 设置 →「桌布动效」里能关；?gzlive=0 整个不跑（当前标签页记住）。
 *   荷塘 = 蜻蜓从荷叶上飞起来点几下水、到花苞尖上歇一会儿再飞回去，点到的地方水纹绽开再慢慢消失；麦田 = 微风从左往右吹过麦子、燕子缓缓盘旋；雪地 = 稀稀地飘雪；
 *   晴山 = 飘几片桃花瓣、天上的云慢慢飘；千里江山 = 云慢慢飘，有一朵从山后面、红日前面过。
 *   （同日用户看第一版：麦田 / 雪地 / 晴山做得很好；荷塘掉下来的水滴「很诡异」→ 拿掉；千里江山加的那道水不好看 → 拿掉，动态都放在云上。别再加回来）
 *
 * 做法：牌桌（#gzTable）后面垫一层 .gz-live，和牌桌一样大，画着同一块桌布，会动的零件单独成一小块；牌桌自己的底变透明。
 *   - 垫在后面 = 牌、名字、分数永远在上面；
 *   - 每个零件只动位置 / 转角 / 大小 / 深浅，走浏览器的合成线程，不占打牌那条线程；没有逐帧跑的脚本；
 *   - 用户定的规矩：图案任何时候都不碰牌桌正中表示花色的那一块。飘的东西（雪、花瓣）一律只在两边走，正中那一竖条（见 lane）从头到尾不进去；云、燕子、水纹的位置都在它外面；
 *   - **省电的写法（2026-12-25 在 iPhone 模拟器里量过）：一段动画只写几个关键点、快慢交给曲线。** 第一版每个零件写几十到九百个点，
 *     荷塘在苹果内核里只剩十几帧、耗电翻倍。绕圈、来回摆这些各套一层壳，一层只管一件事、只写两头（见 wave）；
 *     但壳也别太多（每段动画在合成那边都要花一点电）：雪花、花瓣数量多，一个最多两段；
 *   - 封面、商店这些整页盖着牌桌时、切到别的 App 时停下；系统开了「减弱动态效果」就完全不动（用回原来那张静止的）。
 * 桌布的底色、每张图摆哪儿都照 gongzhu-shop-pv.js 的 FELT（applyLooks 换桌布时叫 GongzhuLive.set），这里只写「哪几张换成会动的」。
 * 拆出来的图在 assets/images/gongzhu/felt/live/，脚本 mk.js（项目文件 gongzhu-live/src/）从原来的画法里拆，画法没有改。 */
(function (root) {
  'use strict';
  const Q = /[?&]gzlive=(\w+)/.exec(location.search);
  let on = true;
  try { if (Q) sessionStorage.setItem('gzlive.pv', Q[1]); on = sessionStorage.getItem('gzlive.pv') !== '0'; } catch (_) { on = !Q || Q[1] !== '0'; }
  if (!on || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 玩家自己的开关（设置 → 画面 →「桌布动效」，2026-12-25 用户要的）：没动过 = 开，关掉记 '0'，只记在这台设备上
  const KEY = 'gz.live.v1';
  let off = false, want = null;
  try { off = localStorage.getItem(KEY) === '0'; } catch (_) { /* */ }

  const url = (f) => 'url(/assets/images/gongzhu/felt/' + f + '.svg?v=1)';
  const data = (s) => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
  const svg = (w, h, b) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '">' + b + '</svg>';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), frac = (x) => x - Math.floor(x);
  const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;

  const css = document.createElement('style');
  css.textContent = '.gz-live { position: absolute; top: env(safe-area-inset-top); right: env(safe-area-inset-right); bottom: env(safe-area-inset-bottom); left: env(safe-area-inset-left); max-width: 1180px; margin: 0 auto; border: 1px solid transparent; border-radius: 2px; overflow: hidden; pointer-events: none; contain: strict; }' +
    '.gz-live i { position: absolute; display: block; background-repeat: no-repeat; background-size: 100% 100%; } .gz-live i.on { opacity: 0; }' +
    '#gzTable.is-live { background: none !important; }';
  document.head.appendChild(css);

  let box = null, anims = [], cur = null, clock = 0, W = 0, H = 0, turn = 0;

  // ── 零件和动作 ──
  const put = (par, st, bg, cls) => { const e = document.createElement('i'); if (cls) e.className = cls; e.style.cssText = Object.keys(st).map((k) => k + ':' + (typeof st[k] === 'number' ? r2(st[k]) + 'px' : st[k])).join(';'); if (bg) e.style.backgroundImage = bg; par.appendChild(e); return e; };
  const tf = (p) => 'translate(' + r2(p.x || 0) + 'px,' + r2(p.y || 0) + 'px)' + (p.r != null ? ' rotate(' + r2(p.r) + 'deg)' : '') + (p.sx != null || p.sy != null ? ' scale(' + r3(p.sx == null ? 1 : p.sx) + ',' + r3(p.sy == null ? 1 : p.sy) + ')' : '');
  const SINE = 'cubic-bezier(.35,0,.65,1)';
  const play = (el, sec, fr, ph, alt) => { const a = el.animate(fr, { duration: sec * (alt ? 500 : 1000), iterations: Infinity, direction: alt ? 'alternate' : 'normal' }); a.__ph = frac(ph || 0) * sec * 1000; anims.push(a); };
  // 一层壳：自己没有画面，只带着里面的东西动
  const shell = (par, x, y) => put(par, { left: x || 0, top: y || 0, width: 0, height: 0 });
  // 来回摆：sec 秒一个来回，从 p 到 q 再回来，两头慢中间快（= 正弦）；ph = 一开始在一个来回的第几成（0 = 正在 p）
  const wave = (el, sec, p, q, ph) => play(el, sec, [{ transform: tf(p), easing: SINE }, { transform: tf(q) }], ph, true);
  // 几个关键点连成一圈：list = [第几成, 样子, 到下一点的快慢曲线]
  const keys = (el, sec, list, ph) => play(el, sec, list.map(([t, p, e]) => { const k = { offset: t, transform: tf(p), easing: e || 'linear' }; if (p.o != null) k.opacity = r3(p.o); return k; }), ph);
  // 大半时间歇着、只有一小段在动：list = [第几秒, 样子]，首尾自己补上
  const burst = (el, sec, list, ph) => {
    const fr = list.map(([t, p]) => ({ offset: r3(t / sec * 1000) / 1000, transform: tf(p), opacity: r3(p.o) }));
    if (fr[0].offset > 0) fr.unshift(Object.assign({}, fr[0], { offset: 0 }));
    if (fr[fr.length - 1].offset < 1) fr.push(Object.assign({}, fr[fr.length - 1], { offset: 1 }));
    play(el, sec, fr, ph);
  };
  // 云：从右往左匀着飘，整朵飘出去了再从右边进来；一开始就在原来画的位置上。v = 每秒几像素
  const drift = (par, bg, c, v) => { const e = put(par, { left: 0, top: c.y, width: c.w, height: c.h }, bg), span = W + c.w + 24; if (c.o) e.style.opacity = c.o; keys(e, span / v, [[0, { x: W + 12 }], [1, { x: -c.w - 12 }]], (W + 12 - c.x) / span); };
  // 正中花色那一块：中心和半高（按格子的字号算，还没亮出来时也有）
  const suit = () => { const c = document.querySelector('#gzTable .gz-center'), s = document.querySelector('.gz-slot'); let x = W / 2, y = H * 0.54; if (c && box) { const a = c.getBoundingClientRect(), b = box.getBoundingClientRect(); x = a.left + a.width / 2 - b.left; y = a.top + a.height / 2 - b.top; } return { x, y, r: ((s && s.offsetWidth) || 60) * 0.72 }; };
  // 正中那一竖条不进去：第 u（0…1）份落在哪一列。gap = 半条宽
  const midGap = () => { const s = document.querySelector('.gz-slot'), w = (s && s.offsetWidth) || 60; return w * 0.62 + 14; };
  const lane = (u, m, gap) => { const L = W / 2 - gap - m, span = L - m, x = u * 2 * span; return x < span ? [m + x, m, L] : [W - L + (x - span), W - L, W - m]; };
  // 撒 n 个点（横着在哪一列、走到第几成），每个都尽量离别的远一点：不成对、不排成斜线。同一个种子每次都一样
  const scatter = (n, sd) => {
    const rnd = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, ps = [], d1 = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 1 - d); };
    for (let i = 0; i < n; i++) { let best = null, far = -1; for (let j = 0; j < 24; j++) { const c = [rnd(), rnd()], m = ps.reduce((q, x) => Math.min(q, Math.hypot(d1(c[0], x[0]) * W, d1(c[1], x[1]) * H)), 1e9); if (m > far) { far = m; best = c; } } best.push(rnd(), rnd(), rnd()); ps.push(best); }
    return ps;
  };
  // 主图占的那块（原来写成 background-size 的 'auto 37%' / '100% auto' / 'max(64%, 540px) auto'，贴右下角）
  const stage = (par, size, vw, vh) => { const [w, h] = size.match(/(?:[^\s(]+\([^)]*\)|\S+)/g), e = put(par, { right: '0', bottom: '0', width: w, height: h, 'aspect-ratio': vw + '/' + vh }); e.K = e.offsetHeight / vh; return e; };

  // ── 五块桌布 ──
  /* keep(文件名) → 原来那张图还留着吗：false = 拿掉（换成会动的），字符串 = 换成去掉静止部分的那张；
   * under = 垫在主图底下（水纹在荷叶底下、云在山后面），over = 主图上面，also = 另外要先下好的图。art = 这块桌布原来几张图 [文件, 竖屏位置, 大小, 横屏位置, 大小] */
  const WHEAT = { sheet: [400, 486], list: [
    {k:'b',p:[652,188,70,136,157,0],o:[716,322],h:150},
    {k:'b',p:[787,157,55,167,21,0],o:[792,322],h:186},
    {k:'b',p:[716,208,48,116,251,0],o:[758,322],h:128},
    {k:'e',p:[806,166,14,166,80,0],q:[806,76,79,100,137,200],o:[808,330],c:[817.9,168.8],h:214},
    {k:'e',p:[692,188,28,144,125,0],q:[616,114,90,84,201,310],o:[718,330],c:[694.4,190.7],h:190},
    {k:'e',p:[755,136,17,196,0,0],q:[685,34,85,112,303,0],o:[770,330],c:[757.6,138.1],h:250},
    {k:'e',p:[658,237,26,97,87,310],q:[584,170,88,77,295,310],o:[682,332],c:[660.9,239.5],h:140},
    {k:'e',p:[731,181,23,153,98,0],q:[651,91,95,100,220,200],o:[752,332],c:[733.4,183],h:206},
    {k:'e',p:[792,212,16,122,231,0],q:[793,122,87,101,46,200],o:[794,332],c:[805.2,214.9],h:172},
    {k:'e',p:[752,242,16,94,117,310],q:[683,154,83,98,0,310],o:[766,334],c:[754.8,244.8],h:142},
    {k:'b',p:[646,239,60,85,137,310],o:[700,322],h:92},
    {k:'b',p:[788,218,42,106,0,200],o:[824,322],h:116},
    {k:'b',p:[741,250,45,74,0,412],o:[746,322],h:80},
  ] };
  const land = () => matchMedia('(orientation: landscape)').matches;
  const at = (art, f, i) => { const a = art.filter((x) => x[0] === f)[i || 0]; return land() ? [a[3], a[4]] : [a[1], a[2]]; };
  const posPx = (p, s, w, h) => { const v = (t, box2, me) => (t === 'left' || t === 'top' ? 0 : t === 'right' || t === 'bottom' ? box2 - me : /%$/.test(t) ? (box2 - me) * parseFloat(t) / 100 : parseFloat(t)); const q = p.split(' '); return [v(q[0], W, w), v(q[1], H, h)]; };

  /* 蜻蜓一圈的航线。站点 = [x, y, 干什么, 水纹多大]：rest 歇着（先悬停、转好身再落下）、dip 点水、hop 路过悬停一下。
   * 高低 a（0 贴着水 / 叶子，1 飞起来）只管画得高一点、大一点、影子离得远一点。航线绕着正中的花色走：上半截走左边，到花色下面才往右拐，拐弯一律往外鼓 */
  function flight(art) {
    const L = land(), [pp, ps] = at(art, 'pond-pads'), pw = parseFloat(ps), k = pw / 160, po = posPx(pp, ps, pw, 130 * k);
    const lh = at(art, 'pond-lotus')[1], hh = lh.split(' ')[1], bh = /^min/.test(hh) ? Math.min(H * 0.47, 400) : H * parseFloat(hh) / 100, bk = bh / 320;
    const c = suit(), low = c.y + c.r + 46, dn = (f) => low + (H - low) * f;   // low = 花色下面、蜻蜓整只都碰不到它的那条线
    const S = L ? 1.25 : 1, R = clamp(Math.min(W, H) * 0.155, 46, 84), rest = 6.5, V = (L ? 125 : 82), pad = [po[0] + 76 * k, po[1] + 30 * k], bud = [W - (400 - 349.5) * bk, H - (320 - 47) * bk];
    const way = [[pad[0], pad[1], 'rest', 0, 38]].concat(L ? [[W * 0.2, H * 0.3, 'dip', 0.72], [W * 0.27, H * 0.63, 'hop'], [W * 0.36, H * 0.74, 'dip', 0.95], [W * 0.66, H * 0.76, 'dip', 0.9], [bud[0], bud[1], 'rest', 0, -24], [W * 0.8, H * 0.53, 'dip', 0.8], [W * 0.6, H * 0.68, 'hop'], [W * 0.25, H * 0.58, 'hop']]
      : [[W * 0.27, H * 0.365, 'dip', 0.7], [Math.min(W * 0.29, c.x - c.r - 42), c.y, 'hop'], [W * 0.2, dn(0.06), 'dip', 0.95], [W * 0.4, dn(0.31), 'dip', 0.8], [bud[0], bud[1], 'rest', 0, -24], [W * 0.68, dn(0.06), 'dip', 0.66], [W * 0.36, dn(0.2), 'hop'], [W * 0.235, c.y + c.r * 1.5, 'hop']]);
    way.push(way[0].slice());
    // 一段一段排时间。每一样（走到哪 p、往外鼓多少 b、飞多高 a、头朝哪 r、是不是在飞 w、身子看上去多长 s）各记几个关键点 [第几秒, 值, 到下一点的快慢]
    const near = (a, b) => a + ((b - a + 540) % 360 + 360) % 360 - 180, EZ = 'cubic-bezier(.5,0,.5,1)', OUT = 'cubic-bezier(.6,0,.6,.85)', IN = 'cubic-bezier(.4,.15,.4,1)', DIP = 0.62, dips = [];
    const ch = { p: [[0, pad]], b: [[0, [0, 0]]], a: [[0, 0]], r: [[0, way[0][4]]], w: [[0, 0]], s: [[0, 1]] };
    let t = rest * 0.55, r = way[0][4];
    const to = (k, v, d, e, at) => { const c = ch[k], l = c[c.length - 1], t0 = at == null ? t : at; if (t0 > l[0]) c.push([t0, l[1], e]); else l[2] = e; c.push([t0 + d, v]); };
    way.slice(1).forEach((g, i) => {
      const a = way[i], [x, y, what, size, head] = g, dx = x - a[0], dy = y - a[1], n = Math.hypot(dx, dy), bend = ((a[0] + x - 2 * c.x) * -dy + (a[1] + y - 2 * c.y) * dx > 0 ? 1 : -1) * n * 0.13;
      const face = (u) => Math.atan2(dx - dy / n * bend * u, -(dy + dx / n * bend * u)) * 180 / Math.PI, h0 = near(r, face(2.7)), h1 = near(h0, face(-2.7)), d = clamp(n / V, 1, 4.2);   // 弧线前半截、后半截各朝哪儿
      if (a[2] === 'rest') { to('w', 1, 0.04); to('a', 1, 0.75, EZ); t += 0.75; }   // 起飞：先直直升起来
      to('r', h0, 0.55, EZ); t += 0.55;   // 转身
      to('p', [x, y], d, EZ); to('b', [-dy / n * bend, dx / n * bend], d / 2, OUT); to('b', [0, 0], d / 2, IN, t + d / 2); to('r', h1, d, EZ); t += d; r = h1;
      if (what === 'dip') {   // 点水：悬一下，落到水面尾巴一沾，再起来
        t += 0.4; const tail = 26 * 0.62 * k * DIP, q = r * Math.PI / 180; dips.push([t + 0.5, x - Math.sin(q) * tail, y + Math.cos(q) * tail, size]);
        to('s', DIP, 0.4, EZ); to('a', 0, 0.5, EZ); t += 0.68; to('a', 1, 0.55, EZ); to('s', 1, 0.45, EZ); t += 0.3;   // 尾巴往下弯着去点水（从上面看身子短一截），沾着水停一小下，水纹从尾巴尖上出来了再起来
      } else if (what === 'rest') {
        r = near(h1, head); to('r', r, 0.7, EZ); t += 0.7; to('a', 0, 0.8, EZ); t += 0.8; to('w', 0, 0.04); t += i < way.length - 2 ? rest : rest * 0.45;
      } else t += 0.25;
    });
    // 转了整圈回来，角度差 360 的倍数，头尾接得上
    const T = t; Object.keys(ch).forEach((k) => ch[k].push([T, ch[k][ch[k].length - 1][1]]));
    return { T, R, S, k, dips, fade: (el, on, idle) => play(el, T, ch.w.map(([q, v]) => ({ offset: Math.min(1, q / T), opacity: v ? on : idle }))), run: (el, name, f) => keys(el, T, ch[name].map(([q, v, e]) => [Math.min(1, q / T), f(v), e])) };
  }

  const LIVE = {
    // 千里江山：几朵云往左飘；低的两朵一前一后从山后面过、挡在红日前面（所以红日单独一层，在最底下）
    vip: {
      keep: (f) => (f === 'jiangshan-cloud' ? false : 'live/' + f),
      also: ['jiangshan-cloud', 'live/jiangshan-sun'],
      under(par, art) {
        const st = stage(par, at(art, 'jiangshan-hills')[1], 800, 300), k = st.K, w = clamp(150 * k, 92, 190), pic = url('jiangshan-cloud');
        put(st, { left: 682 * k, top: 30 * k, width: 120 * k, height: 120 * k }, url('live/jiangshan-sun'));
        const v = land() ? 9 : 6.6;
        drift(par, pic, { x: W + 12, y: H - 236 * k, w: w * 0.72, h: w * 0.288 }, v);   // 后来的一朵：小一点、高一点，从红日前面过
        drift(par, pic, { x: W - 215 * k, y: H - 206 * k, w, h: w * 0.4 }, v);
      },
      over(par, art) {
        const pic = url('jiangshan-cloud'), v = land() ? 12 : 9;
        [0, 1].forEach((i) => { const [p, s] = at(art, 'jiangshan-cloud', i), w = parseFloat(s), h = w * 0.4, q = posPx(p, s, w, h); drift(par, pic, { x: q[0], y: q[1], w, h }, v * [1, 0.7][i]); });
        if (land()) drift(par, pic, { x: W * 0.06, y: H * 0.1, w: 84, h: 33.6 }, v * 0.55);
      },
    },
    // 荷塘：一只蜻蜓。歇在左边小荷叶上（原来画的样子）→ 起飞，贴着水点三下 → 停在荷花苞尖上 → 飞回来，路上再点一下
    pond: {
      keep: (f) => 'live/' + f,
      under(par, art) {
        const fl = this.fl = flight(art), Q = 0.46, SP = 17 * fl.S;
        // 水纹照原画的味道：细细的白线，远的一侧和近的一侧亮、左右两头淡下去（不描成一样重的整圈，也不加暗边）。
        // 三圈一圈接一圈出来，用一样的快慢往外走（所以圈和圈隔得一样宽），越往外越淡；SP = 每秒走几像素
        const ring = (r, k, sw = 1.8) => { const c = r * Q, a = k * Math.PI / 180, x = r * Math.cos(a), y = r * Math.sin(a); return data(svg(r2(r * 2), r2(c * 2), '<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="' + r2(r - x) + '" y1="' + r2(c - y) + '" x2="' + r2(r + x) + '" y2="' + r2(c + y) + '">' + [[0, 0.5], [0.08, 0.6], [0.32, 1], [0.68, 1], [0.92, 0.6], [1, 0.5]].map(([o, v]) => '<stop offset="' + o + '" stop-color="#fff" stop-opacity="' + v + '"/>').join('') + '</linearGradient></defs><ellipse cx="' + r2(r) + '" cy="' + r2(c) + '" rx="' + r2(r - 1.5) + '" ry="' + r2(c - 1.5) + '" fill="none" stroke="url(#g)" stroke-width="' + sw + '"/>')); };
        // 大圈的图缩得很小时线细得看不见，等看得见时蜻蜓已经起来了，就像水纹和点水的地方错开了（2026-12-25 用户看出来的）。
        // 所以每次点水再加一圈小的（线画粗些）：尾巴尖一沾水就从那一点冒出来，长到大圈看得清时淡掉
        const r0 = 2.4 * fl.S, r1 = 15 * fl.S;
        const wavelet = (x, y, r, t0, pic, o) => { const e = put(par, { left: x - r, top: y - r * Q, width: r * 2, height: r * 2 * Q }, pic, 'on'), g = (u) => ({ sx: (r0 + (r - r0) * u) / r, sy: (r0 + (r - r0) * u) / r, o: o * (1 - u) }); burst(e, fl.T, [[t0 - 0.02, Object.assign(g(0), { o: 0 })], [t0 + 0.03, g(0)], [t0 + r / SP, g(1)]]); };
        fl.dips.forEach(([t, x, y, s], n) => {
          [1, 0.84, 0.66].forEach((z, j) => { const r = fl.R * s * z; wavelet(x, y, r, t + j * 0.5, ring(r, [-9, 7, -4][j] * (n % 2 ? -1 : 1)), [0.8, 0.9, 1][j]); });
          wavelet(x, y, r1, t, ring(r1, 0, 3), 1);
        });
      },
      over(par) {
        const fl = this.fl, k = fl.k * 0.62, w = 60 * k, h = 46 * k, T = fl.T, pos = { left: -w / 2, top: -16 * k, width: w, height: h };   // 图里 (30, 16) 那一点 = 翅根，绕着它转
        const WING = '<path d="M0-2C-8-10-22-13-27-9-26-4-12-1 0 0Z"/><path d="M0-2C8-10 22-13 27-9 26-4 12-1 0 0Z"/><path d="M0 1C-8-2-20 1-23 5-19 9-7 6 0 3Z"/><path d="M0 1C8-2 20 1 23 5 19 9 7 6 0 3Z"/>', BODY = '<path d="M0-5V26" stroke="#c2564a" stroke-width="2.200" stroke-linecap="round"/><path d="M0-5V4" stroke="#a8443a" stroke-width="4" stroke-linecap="round"/><circle cx="-1.800" cy="-8" r="2.100" fill="#7c2f28"/><circle cx="1.800" cy="-8" r="2.100" fill="#7c2f28"/>';
        const g = (x) => data(svg(60, 46, '<g transform="translate(30 16)">' + x + '</g>')), org = { 'transform-origin': '50% ' + r2(16 / 46 * 100) + '%' }, up = 15 * fl.S;
        // 一层管一件事：走 → 往外鼓 →（影子、身子分开）离水多高 → 头朝哪
        const go = shell(par), bow = shell(go), nest = (f) => { const a = shell(bow), b = shell(a); fl.run(a, 'a', f); fl.run(b, 'r', (r) => ({ r })); return b; };
        fl.run(go, 'p', ([x, y]) => ({ x, y })); fl.run(bow, 'b', ([x, y]) => ({ x, y }));
        const bend = (e) => fl.run(e, 's', (sy) => ({ sy }));
        bend(put(nest((a) => ({ x: 1 + 6 * a, y: 2 + 9 * a, o: 0.2 - 0.09 * a })), Object.assign({}, pos, org), g('<g fill="#2f6b5f">' + WING + '<path d="M0-8V26" stroke="#2f6b5f" stroke-width="3" stroke-linecap="round"/></g>')));
        const fly = nest((a) => ({ y: -up * a, sx: 1 + 0.24 * a, sy: 1 + 0.24 * a })), wing = () => put(fly, Object.assign({}, pos, org), g('<g fill="#fff" fill-opacity=".76" stroke="#8fb9ad" stroke-width=".6">' + WING + '</g>'));
        bend(put(fly, Object.assign({}, pos, org), g(BODY)));
        // 两副翅膀轮着露面：飞着的一直快快地扇（顶上看下去 = 一收一展），歇着的平摊、偶尔轻轻压一下
        const flap = wing(), still = wing();
        play(flap, 0.1, [{ transform: tf({ sx: 1, sy: 1 }) }, { transform: tf({ sx: 0.74, sy: 1 }) }], 0, true); keys(still, 3.1, [[0, { sx: 1, sy: 1 }, SINE], [0.08, { sx: 0.8, sy: 1 }, SINE], [0.16, { sx: 1, sy: 1 }], [1, { sx: 1, sy: 1 }]]);
        fl.fade(flap, 0.86, 0); fl.fade(still, 0, 1);
      },
    },
    // 雪地：原来两张静止的雪点换成慢慢往下飘的
    snow: {
      keep: (f) => (/^snow-flakes/.test(f) ? false : null),
      over(par) {
        const gap = midGap(), S = land() ? 1.25 : 1;
        scatter(Math.round(clamp(W * H / 14000, 16, 46)), 7).forEach(([u, ph, z, q], i) => {   // z = 远近：近的大一点、快一点
          const r = (1.3 + 1.9 * z * z) * S, A = 6 + 10 * q, c = 2 + (i % 2), v = (18 + 15 * z) * S;
          const [x0, lo, hi] = lane(u, r + 3, gap), a = Math.min(A, (hi - lo) / 2 - 2) * 0.85, x = clamp(x0, lo + a, hi - a), sec = (H + 20) / v, o = 0.74 + 0.24 * z, y = (t) => -8 + (H + 16) * t;
          const e = put(par, { left: -r, top: -r, width: r * 2, height: r * 2, background: '#fff', 'border-radius': '50%' }), n = c * 10;
          const st = [0.033, 0.917];   // 落和左右荡写在同一段里，一个来回记十个点
          for (let j = 0; j <= n; j++) st.push(j / n);
          keys(e, sec, st.sort((g, h) => g - h).map((t) => [t, { x: x + a * Math.sin(2 * Math.PI * (c * t + ph)), y: y(t), o: o * clamp(Math.min(t / 0.033, (1 - t) / 0.083), 0, 1) }]), ph);
        });
      },
    },
    // 晴山：几片从画外飘进来的，几片从那棵大桃树上落下来的
    qing: {
      keep: (f) => (f === 'qing-hills' ? 'live/qing-hills' : false),
      also: ['qing-sun'],
      // 太阳在最底下，三朵云从它前面、山和树后面慢慢飘过去（和花瓣同一个方向）
      under(par, art) {
        const [sp, ss] = at(art, 'qing-sun'), d = parseFloat(ss), q = posPx(sp, ss, d, d), [cp, cs] = at(art, 'qing-clouds'), k = W * parseFloat(cs) / 100 / 390, o = posPx(cp, cs, 390 * k, 160 * k), v = land() ? 6.4 : 4.4, c = suit(), top = c.y - c.r - 12;   // top = 花色上沿：云飘过正中时也要在它上面（平板竖着时用得上）
        put(par, { left: q[0], top: q[1], width: d, height: d }, url('qing-sun'));
        const pic = data(svg(56, 28, '<path transform="translate(0 4)" d="M9 23a8 8 0 0 1 1-16 12 12 0 0 1 22-2 9 9 0 0 1 14 5 6.700 6.700 0 0 1 5 13Z" fill="#fffdf8"/>'));
        [[24, 40, 1.35, 0.95, 1], [330, 96, 1, 0.95, 0.78], [108, 108, 0.7, 0.8, 0.6]].forEach(([x, y, z, op, f]) => drift(par, pic, { x: o[0] + x * k, y: Math.min(o[1] + (y - 4 * z) * k, top - 28 * z * k), w: 56 * z * k, h: 28 * z * k, o: op }, v * f));
      },
      over(par, art) {
        const gap = midGap(), st = stage(par, at(art, 'qing-hills')[1], 840, 320), k = st.K, sw = 840 * k, sh = 320 * k;
        const pic = [['#fcd3d6', '#e88595'], ['#fde4e3', '#ee9ba8'], ['#f9c2c8', '#e27889']].map(([a, b], i) => data(svg(24, 24, '<defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><path d="' + ['M12 22C5.500 19 2.500 12 5 5.500 6.500 2.500 9.500 1.500 11.800 4.200 14.500 1.500 17.500 2.600 19 5.500 21.500 12 18.500 19 12 22Z', 'M12 22C6.500 20 4 13 6 7 7.500 3 10 2 12 1.800 14 2 16.500 3 18 7 20 13 17.500 20 12 22Z', 'M11 22C5 18.500 3.500 11 7 5 9 2.500 11.500 2.800 13 5 15.500 3.200 18.500 4.500 19.300 7.500 20.500 13.500 17 20 11 22Z'][i] + '" fill="url(#p)"/><path d="M12 19.500V11" stroke="#d56a7d" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/>')));
        const S = land() ? 1.18 : 1, leaf = (o, i, z) => { const q = (10.5 + 4 * z) * S; return put(o, { left: -q / 2, top: -q / 2, width: q, height: q }, pic[i % 3]); };
        // 落花的走法：左右荡，荡到两头慢、过中间快；荡的时候跟着歪，偶尔翻个面。外面一层管落，里面一段管荡（一个来回记十六个点，看着就是圆的）
        const fall = (i, z, sec, c, x0, x1, y0, y1, A, ph) => {
          const f = shell(par), q = c * ph + frac(i * 0.37), r = 40 * (i % 2 ? 1 : -1) + 67 * i, k = [];
          keys(f, sec, [[0, 0], [0.07, 0.95], [0.94, 0.95], [1, 0]].map(([t, o]) => [t, { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, o }]), ph);
          for (let j = 0; j <= 16; j++) { const a = j / 8 * Math.PI, u = Math.cos(2 * a); k.push([j / 16, { x: A * Math.sin(a), y: 0.22 * A * u, r: r + 46 * Math.cos(a), sy: 0.66 + 0.34 * u }]); }
          keys(leaf(f, i, z), sec / c, k, q);
        };
        // 从树上落到地上的：荡三个来回正好落地，落地就不动了，躺一会儿再淡掉（end = 第几成落地）
        const land3 = (i, z, sec, x0, x1, y0, y1, A, ph, end) => {
          const f = shell(par), s = i % 2 ? 1 : -1, r = 40 * s + 67 * i, at = (j) => ({ x: A * (j % 2 ? 1 : -1) * s, r: r + 40 * (j % 2 ? 1 : -1), sy: j === 6 ? 0.7 : j % 2 ? 0.36 : 1 }), k = [];
          keys(f, sec, [[0, { x: x0, y: y0, o: 0 }], [end * 0.07, { x: x0 + (x1 - x0) * 0.07, y: y0 + (y1 - y0) * 0.07, o: 0.95 }], [end, { x: x1, y: y1, o: 0.9 }], [1, { x: x1, y: y1, o: 0 }]], ph);
          for (let j = 0; j <= 6; j++) k.push([end * j / 6, at(j), SINE]);
          k.push([1, at(6)]); keys(leaf(f, i, z), sec, k, ph);
        };
        scatter(Math.round(clamp(W * H / 46000, 6, 15)), 23).forEach(([u, ph, z, q], i) => {
          const A = 11 + 9 * q, [x, lo, hi] = lane(u, 9, gap), m = A + 7, x0 = clamp(x + 16, lo + m, hi - m), x1 = clamp(x - 16, lo + m, hi - m), y1 = H * (land() ? 0.86 : 0.89);
          fall(i, z, (y1 + 12) / (17 + 8 * z), 5, x0, x1, -12, y1, Math.min(A, (hi - lo) / 2 - 8), ph);
        });
        const X0 = W - sw, Y0 = H - sh;
        [[655, 112, 560, 262], [690, 128, 610, 270], [742, 140, 668, 276], [630, 128, 520, 268], [780, 130, 742, 268], [668, 96, 590, 282]].forEach(([a, b, c, d], i) => {
          land3(i + 1, 0.15 + 0.1 * i, 17 + i * 1.3, X0 + a * k, X0 + c * k, Y0 + b * k, Y0 + d * k, 9 * S, frac(i * 0.38197 + 0.1), 0.74);
        });
      },
    },
    // 麦田：风从左往右吹，麦子一株接一株弯下去再直起来，穗子比秆子晚半拍；燕子绕着小圈盘旋
    wheat: {
      keep: (f) => (f === 'wheat-field' ? 'live/wheat-base' : f === 'wheat-birds' ? false : null),
      also: ['live/wheat-parts'],
      over(par, art) {
        const st = stage(par, at(art, 'wheat-field')[1], 840, 320), k = st.K, [SW, SH] = WHEAT.sheet, P = 13;
        // 一阵风：几道快慢不同的正弦叠起来，只记高低点和两点之间的快慢（和原来那条差不到百分之二）
        const Z = 0.0424, GUST = [[0, 0.896, 0.35, 0, 0.6], [0.1013, 0.718, 0.35, 0, 0.65], [0.1923, 0.824, 0.35, 0, 0.5], [0.3269, 0.64, 0.35, 0, 0.65], [0.3546, 0.642, 0.45, 0, 0.6], [0.4924, 0.483, 0.35, 0, 0.7], [0.5325, 0.494, 0.5, 0, 0.6], [0.7291, -0.461, 0.5, 0.1, 0.7], [1, 0.896]];
        const sway = (el, amp, lag) => keys(el, P, GUST.map(([t, v, a, b, c]) => [t, { r: amp * v }, a && 'cubic-bezier(' + [a, b, c, 1] + ')']), -lag - Z);
        // 一株 = 根那里一层壳跟着风弯；穗子接在秆头上，再套一层，晚半拍多弯一点
        const cell = (o, q, c) => put(o, { left: (q[0] - c[0]) * k, top: (q[1] - c[1]) * k, width: q[2] * k, height: q[3] * k, 'background-size': r2(SW / q[2] * 100) + '% ' + r2(SH / q[3] * 100) + '%', 'background-position': r3(q[4] / (SW - q[2]) * 100) + '% ' + r3(q[5] / (SH - q[3]) * 100) + '%' }, url('live/wheat-parts'));
        WHEAT.list.forEach((w, i) => {
          const lag = ((w.o[0] - 680) / 150 * 0.95 + 0.4 * frac(i * 0.618) - 0.2) / P, amp = w.k === 'b' ? 2.6 : 1.15 + w.h / 250 * 0.95, foot = shell(st, w.o[0] * k, w.o[1] * k);
          cell(foot, w.p, w.o); sway(foot, amp, lag);
          if (w.q) { const neck = shell(foot, (w.c[0] - w.o[0]) * k, (w.c[1] - w.o[1]) * k); cell(neck, w.q, w.c); sway(neck, 2.4, lag + 0.5 / P); }
        });
        const [p, s] = at(art, 'wheat-birds'), bw = parseFloat(s), z = bw / 120, [bx, by] = posPx(p, s, bw, bw * 70 / 120), pic = data(svg(36, 14, '<path transform="translate(18 9)" d="M0 0C-4-6-10-8-17-6-11-5-6-2-2 3-1 4 1 4 2 3 6-2 11-5 17-6 10-8 4-6 0 0Z" fill="#c39a4c"/>'));
        const RX = clamp(W * 0.095, 30, 84), RY = RX * 0.34;
        [[34, 26, 1, 0], [80, 14, 0.7, 0.045], [88, 46, 0.82, 0.09]].forEach(([x, y, q, lag], i) => {
          const o = shell(par, Math.max(bx + x * z, 0) + RX * 0.7, by + y * z), d = shell(o), w = 36 * z * q, h = 14 * z * q, e = put(d, { left: -w / 2, top: -h * 0.64, width: w, height: h, 'transform-origin': '50% 64%' }, pic), g = (v) => ({ y: RY * v, r: -9 * v * (i === 1 ? 0.8 : 1), sx: 0.92 + 0.14 * v, sy: 0.92 + 0.14 * v });
          wave(o, 24, { x: RX }, { x: -RX }, 0.5 - lag); wave(d, 24, g(-1), g(1), 0.75 - lag);   // 左右、上下差四分之一圈 = 绕着椭圆飞
          const B = 6, f = [[0, { sy: 1 }, SINE]];   // 6 秒一轮：扇四下翅膀，再滑翔
          for (let m = 0; m < 4; m++) f.push([(m + 0.5) / 4 * 2.2 / B, { sy: 1 - 0.72 * Math.sin(Math.PI * (m + 0.5) / 4) }, SINE], [(m + 1) / 4 * 2.2 / B, { sy: 1 }, SINE]);
          f.push([1, { sy: 1 }]); keys(e, B, f, i * 0.29);
        });
      },
    },
  };

  // ── 搭起来 / 拆掉 ──
  function drop() { anims.forEach((a) => a.cancel()); anims = []; if (box) box.remove(); box = null; }
  function build() {
    const t = document.getElementById('gzTable'), L = cur && LIVE[cur.id];
    if (anims.length) clock = anims[0].currentTime - anims[0].__ph;
    drop();
    if (!t || !L || !cur.f.art) { if (t) t.classList.remove('is-live'); return; }
    box = document.createElement('div'); box.className = 'gz-live'; box.setAttribute('aria-hidden', 'true');
    box.style.background = cur.f.bg + ' ' + cur.f.sky;
    t.before(box); W = box.clientWidth; H = box.clientHeight;
    if (!W || !H) { box.remove(); box = null; t.classList.remove('is-live'); return; }   // 牌桌还没露出来，露出来时尺寸会变，那时再搭
    if (L.under) L.under(box, cur.f.art);
    const k = cur.f.art.map((a, i) => [L.keep(a[0]), a]).filter(([x]) => x !== false).map(([x, a]) => [x || a[0]].concat(land() ? [a[3], a[4]] : [a[1], a[2]]));
    put(box, { inset: '0', 'background-position': k.map((x) => x[1]).join(), 'background-size': k.map((x) => x[2]).join() }, k.map((x) => url(x[0])).join());
    if (L.over) L.over(box, cur.f.art);
    anims.forEach((a) => { a.currentTime = clock + a.__ph; });
    awake(); t.classList.add('is-live');
  }
  // 图先下好再换上，免得闪一下空桌布；下不来就还是原来那块静止的
  function set(id, f) {
    want = [id, f]; if (off) id = '';
    if (cur && cur.id === id) return;
    const me = ++turn, L = LIVE[id];
    if (!L || !f || !f.art) { cur = null; build(); return; }
    const files = f.art.map((a) => { const x = L.keep(a[0]); return x === null ? a[0] : x; }).filter(Boolean).concat(L.also || []);
    if (cur) { cur = null; build(); }
    Promise.all(files.map((x) => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = url(x).slice(4, -1); }))).then(() => { if (me === turn) { cur = { id, f }; clock = 0; build(); } }, () => {});
  }
  // 牌桌被封面 / 整页盖住、切到后台时停下
  let slept = false;
  const seen = (e) => { if (!e || e.hidden || !e.getClientRects().length) return false; const c = getComputedStyle(e); return c.visibility !== 'hidden' && +c.opacity > 0.9; };
  const veiled = () => seen(document.getElementById('gzCover')) || [...document.querySelectorAll('body > .gzmp')].some((x) => !x.classList.contains('is-live') && seen(x));
  function awake() {
    const off = document.hidden || veiled();
    slept = off; anims.forEach((a) => { if (off) a.pause(); else if (a.playState === 'paused') a.play(); });
  }
  setInterval(() => { if (box && !document.hidden && veiled() !== slept) awake(); }, 700);
  document.addEventListener('visibilitychange', awake);
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const t = document.getElementById('gzTable'); if (cur && t && (!box || t.clientWidth !== W || t.clientHeight !== H)) build(); }, 180); });

  addEventListener('storage', (e) => { if (e.key !== KEY || off === (e.newValue === '0')) return; off = !off; if (want) set(want[0], want[1]); });   // 别的窗口里开 / 关了：这边跟着

  root.GongzhuLive = {
    set,
    on: () => !off,
    flip(v) { off = !v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (_) { /* */ } if (want) set(want[0], want[1]); },
    // 「整桌一抖」时桌布跟着抖（gongzhu.js fxEdge）：照抄牌桌刚起的那一下
    jolt(t) { const a = box && t.getAnimations && t.getAnimations().pop(); if (a) box.animate(a.effect.getKeyframes().map((k) => ({ transform: k.transform })), { duration: a.effect.getTiming().duration }); },
    box: () => box, anims: () => anims,   // 测试用
  };
})(window);
