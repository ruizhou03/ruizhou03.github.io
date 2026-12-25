/* 拱猪：会动的桌布（2026-12-25 用户：五套桌布加一点微微的动态）。预览 ?gzlive=b（当前标签页记住，?gzlive=0 关），没说上线之前线上不动。
 *   荷塘 = 蜻蜓从荷叶上飞起来点几下水、到花苞尖上歇一会儿再飞回去，点到的地方水纹绽开再慢慢消失；麦田 = 微风从左往右吹过麦子、燕子缓缓盘旋；雪地 = 稀稀地飘雪；
 *   晴山 = 飘几片桃花瓣、天上的云慢慢飘；千里江山 = 云慢慢飘，有一朵从山后面、红日前面过。
 *   （同日用户看第一版：麦田 / 雪地 / 晴山做得很好；荷塘掉下来的水滴「很诡异」→ 拿掉；千里江山加的那道水不好看 → 拿掉，动态都放在云上。别再加回来）
 *
 * 做法：牌桌（#gzTable）后面垫一层 .gz-live，和牌桌一样大，画着同一块桌布，会动的零件单独成一小块；牌桌自己的底变透明。
 *   - 垫在后面 = 牌、名字、分数永远在上面；
 *   - 每个零件只动位置 / 转角 / 大小 / 深浅，走浏览器的合成线程，不占打牌那条线程；没有逐帧跑的脚本；
 *   - 用户定的规矩：图案任何时候都不碰牌桌正中表示花色的那一块。飘的东西（雪、花瓣）一律只在两边走，正中那一竖条（见 lane）从头到尾不进去；云、燕子、水纹的位置都在它外面；
 *   - 封面、商店这些整页盖着牌桌时、切到别的 App 时停下；系统开了「减弱动态效果」就完全不动（用回原来那张静止的）。
 * 桌布的底色、每张图摆哪儿都照 gongzhu-shop-pv.js 的 FELT（applyLooks 换桌布时叫 GongzhuLive.set），这里只写「哪几张换成会动的」。
 * 拆出来的图在 assets/images/gongzhu/felt/live/，脚本 mk.js（项目文件 gongzhu-live/src/）从原来的画法里拆，画法没有改。 */
(function (root) {
  'use strict';
  const Q = /[?&]gzlive=(\w+)/.exec(location.search);
  let on = false;
  try { if (Q) sessionStorage.setItem('gzlive.pv', Q[1]); on = sessionStorage.getItem('gzlive.pv') === 'b'; } catch (_) { on = !!Q && Q[1] === 'b'; }
  if (!on || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 玩家自己的开关（设置 → 画面 →「桌布动效」，2026-12-25 用户要的）：没动过 = 开，关掉记 '0'，只记在这台设备上
  const KEY = 'gz.live.v1';
  let off = false, want = null;
  try { off = localStorage.getItem(KEY) === '0'; } catch (_) { /* */ }

  const url = (f) => 'url(/assets/images/gongzhu/felt/' + f + '.svg?v=1)';
  const data = (s) => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
  const svg = (w, h, b) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '">' + b + '</svg>';
  const TAU = Math.PI * 2, sin = (x) => Math.sin(x * TAU), cos = (x) => Math.cos(x * TAU), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), frac = (x) => x - Math.floor(x);
  const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;

  const css = document.createElement('style');
  css.textContent = '.gz-live { position: absolute; top: env(safe-area-inset-top); right: env(safe-area-inset-right); bottom: env(safe-area-inset-bottom); left: env(safe-area-inset-left); max-width: 1180px; margin: 0 auto; border: 1px solid transparent; border-radius: 2px; overflow: hidden; pointer-events: none; contain: strict; }' +
    '.gz-live i { position: absolute; display: block; background-repeat: no-repeat; background-size: 100% 100%; } .gz-live i.on { opacity: 0; }' +
    '#gzTable.is-live { background: none !important; }';
  document.head.appendChild(css);

  let box = null, anims = [], cur = null, clock = 0, W = 0, H = 0, turn = 0;

  // ── 零件和动作 ──
  const put = (par, st, bg, cls) => { const e = document.createElement('i'); if (cls) e.className = cls; e.style.cssText = Object.keys(st).map((k) => k + ':' + (typeof st[k] === 'number' ? r2(st[k]) + 'px' : st[k])).join(';'); if (bg) e.style.backgroundImage = bg; par.appendChild(e); return e; };
  const tf = (p) => 'translate(' + r2(p.x || 0) + 'px,' + r2(p.y || 0) + 'px)' + (p.r ? ' rotate(' + r2(p.r) + 'deg)' : '') + (p.sx != null || p.sy != null ? ' scale(' + r3(p.sx == null ? 1 : p.sx) + ',' + r3(p.sy == null ? 1 : p.sy) + ')' : '');
  const play = (el, sec, fr, ph) => { const a = el.animate(fr, { duration: sec * 1000, iterations: Infinity }); a.__ph = (ph || 0) * sec * 1000; anims.push(a); };
  // 整圈都在动：f(0…1) 给出那一刻的位置，切成 n 段匀着走
  const loop = (el, sec, n, f, ph) => { const fr = []; for (let i = 0; i <= n; i++) { const p = f(i / n), k = { transform: tf(p) }; if (p.o != null) k.opacity = r3(p.o); fr.push(k); } play(el, sec, fr, ph); };
  // 大半时间歇着、只有一小段在动：list = [第几秒, 样子]，首尾自己补上
  const burst = (el, sec, list, ph) => {
    const fr = list.map(([t, p]) => ({ offset: r3(t / sec * 1000) / 1000, transform: tf(p), opacity: r3(p.o) }));
    if (fr[0].offset > 0) fr.unshift(Object.assign({}, fr[0], { offset: 0 }));
    if (fr[fr.length - 1].offset < 1) fr.push(Object.assign({}, fr[fr.length - 1], { offset: 1 }));
    play(el, sec, fr, ph);
  };
  // 一条走好的时间线：pts = [第几秒, 样子]，中间歇着不动的那些帧省掉
  const track = (el, sec, pts) => { const k = pts.map(([t, p]) => ({ offset: Math.min(1, t / sec), transform: tf(p), opacity: r3(p.o == null ? 1 : p.o) })), same = (a, b) => a.transform === b.transform && a.opacity === b.opacity; play(el, sec, k.filter((x, i) => !i || i === k.length - 1 || !same(x, k[i - 1]) || !same(x, k[i + 1])), 0); };
  // 云：从右往左匀着飘，整朵飘出去了再从右边进来；一开始就在原来画的位置上。v = 每秒几像素
  const drift = (par, bg, c, v) => { const e = put(par, { left: 0, top: c.y, width: c.w, height: c.h }, bg), span = W + c.w + 24; if (c.o) e.style.opacity = c.o; loop(e, span / v, 1, (t) => ({ x: W + 12 - span * t }), frac((W + 12 - c.x) / span)); };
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
    const E = (u) => { u = clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); }, near = (a, b) => a + ((b - a + 540) % 360 + 360) % 360 - 180, seg = [], dips = [];
    const leg = way.slice(1).map((b, i) => { const a = way[i], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), bend = ((a[0] + b[0] - 2 * c.x) * -dy + (a[1] + b[1] - 2 * c.y) * dx > 0 ? 1 : -1) * n * 0.13; return { a, b, n, at(u) { const e = E(u), w = Math.sin(Math.PI * e) * bend; return [a[0] + dx * e - dy / n * w, a[1] + dy * e + dx / n * w]; } }; });
    const face = (g, u) => { const p = g.at(Math.max(0, u - 0.02)), q = g.at(Math.min(1, u + 0.02)); return Math.atan2(q[0] - p[0], p[1] - q[1]) * 180 / Math.PI; };
    leg.forEach((g) => { g.h0 = face(g, 0.3); g.h1 = face(g, 0.7); });
    // 一段一段排时间：每段 = [起, 止, f(0…1)]；r = 头朝哪儿
    let t = 0, r = way[0][4]; const add = (d, f) => { seg.push([t, t + d, f]); t += d; };
    add(rest * 0.55, () => ({ x: pad[0], y: pad[1], a: 0, r: 38 }));
    leg.forEach((g, i) => {
      const [x, y, what, size, head] = g.b, r0 = r, h0 = near(r0, g.h0), next = leg[i + 1];
      if (g.a[2] === 'rest') add(0.75, (u) => ({ x: g.a[0], y: g.a[1], a: E(u), r: r0 }));   // 起飞：先直直升起来
      add(0.55, (u) => ({ x: g.a[0], y: g.a[1], a: 1, r: r0 + (h0 - r0) * E(u) }));   // 转身
      const h1 = near(h0, g.h1); add(clamp(g.n / V, 1, 4.2), (u) => { const p = g.at(u); return { x: p[0], y: p[1], a: 1, r: h0 + (h1 - h0) * E(u) }; }); r = h1;
      if (what === 'dip') {   // 点水：悬一下，落到水面尾巴一沾，再起来
        add(0.4, () => ({ x, y, a: 1, r: h1 }));
        const tail = 26 * 0.62 * k, q = h1 * Math.PI / 180; dips.push([t + 0.5, x - Math.sin(q) * tail, y + Math.cos(q) * tail, size]);
        add(0.5, (u) => ({ x, y, a: 1 - E(u), r: h1 })); add(0.6, (u) => ({ x, y, a: E(u), r: h1 }));
      } else if (what === 'rest') {
        const h2 = near(h1, head); add(0.7, (u) => ({ x, y, a: 1, r: h1 + (h2 - h1) * E(u) })); add(0.8, (u) => ({ x, y, a: 1 - E(u), r: h2 })); r = h2;
        if (next) add(rest, () => ({ x, y, a: 0, r: h2 }));
      } else add(0.25, () => ({ x, y, a: 1, r: h1 }));
    });
    add(rest * 0.45, () => ({ x: pad[0], y: pad[1], a: 0, r }));   // 转了整圈回来，角度差 360 的倍数，头尾接得上
    const T = t;
    return { T, R, S, k, dips, twitch: (q) => { const u = (q % 3.1) / 0.5; return u < 1 ? Math.sin(Math.PI * u) : 0; },
      at(q) { const s = seg.find((x) => q <= x[1]) || seg[seg.length - 1], p = s[2]((q - s[0]) / (s[1] - s[0])); return { x: p.x + 1.7 * p.a * Math.sin(q * 5.3), y: p.y + 1.5 * p.a * Math.sin(q * 6.9 + 1), a: p.a, r: p.r }; } };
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
        const ring = (r, k) => { const c = r * Q, a = k * Math.PI / 180, x = r * Math.cos(a), y = r * Math.sin(a); return data(svg(r2(r * 2), r2(c * 2), '<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="' + r2(r - x) + '" y1="' + r2(c - y) + '" x2="' + r2(r + x) + '" y2="' + r2(c + y) + '">' + [[0, 0.3], [0.07, 0.42], [0.32, 1], [0.68, 1], [0.93, 0.42], [1, 0.3]].map(([o, v]) => '<stop offset="' + o + '" stop-color="#fff" stop-opacity="' + v + '"/>').join('') + '</linearGradient></defs><ellipse cx="' + r2(r) + '" cy="' + r2(c) + '" rx="' + r2(r - 1.5) + '" ry="' + r2(c - 1.5) + '" fill="none" stroke="url(#g)" stroke-width="1.8"/>')); };
        fl.dips.forEach(([t, x, y, s], n) => [1, 0.84, 0.66].forEach((z, j) => {
          const r = fl.R * s * z, d = r / SP, t0 = t + j * 0.5, l = [[t0 - 0.02, { sx: 0.1, sy: 0.1, o: 0 }]];
          const e = put(par, { left: x - r, top: y - r * Q, width: r * 2, height: r * 2 * Q }, ring(r, [-9, 7, -4][j] * (n % 2 ? -1 : 1)), 'on');
          for (let q = 0; q <= 12; q++) { const u = q / 12, g = 0.1 + 0.9 * u; l.push([t0 + d * u, { sx: g, sy: g, o: Math.min(1, u * 9) * Math.pow(1 - u, 0.9) * [0.8, 0.9, 1][j] }]); }
          burst(e, fl.T, l);
        }));
      },
      over(par) {
        const fl = this.fl, k = fl.k * 0.62, w = 60 * k, h = 46 * k, T = fl.T, pos = { left: -w / 2, top: -16 * k, width: w, height: h };   // 图里 (30, 16) 那一点 = 翅根，绕着它转
        const WING = '<path d="M0-2C-8-10-22-13-27-9-26-4-12-1 0 0Z"/><path d="M0-2C8-10 22-13 27-9 26-4 12-1 0 0Z"/><path d="M0 1C-8-2-20 1-23 5-19 9-7 6 0 3Z"/><path d="M0 1C8-2 20 1 23 5 19 9 7 6 0 3Z"/>', BODY = '<path d="M0-5V26" stroke="#c2564a" stroke-width="2.200" stroke-linecap="round"/><path d="M0-5V4" stroke="#a8443a" stroke-width="4" stroke-linecap="round"/><circle cx="-1.800" cy="-8" r="2.100" fill="#7c2f28"/><circle cx="1.800" cy="-8" r="2.100" fill="#7c2f28"/>';
        const g = (x) => data(svg(60, 46, '<g transform="translate(30 16)">' + x + '</g>'));
        const sh = put(par, { left: 0, top: 0, width: 0, height: 0 }), fly = put(par, { left: 0, top: 0, width: 0, height: 0 }), org = { 'transform-origin': '50% ' + r2(16 / 46 * 100) + '%' };
        put(sh, pos, g('<g fill="#2f6b5f">' + WING + '<path d="M0-8V26" stroke="#2f6b5f" stroke-width="3" stroke-linecap="round"/></g>'));
        put(fly, pos, g(BODY)); const wing = put(fly, Object.assign({}, pos, org), g('<g fill="#fff" fill-opacity=".76" stroke="#8fb9ad" stroke-width=".6">' + WING + '</g>'));
        const A = [], B = [], C = [], N = Math.round(T * 15), up = 15 * fl.S;
        for (let i = 0; i <= N; i++) { const t = T * i / N, q = fl.at(t), z = 1 + 0.24 * q.a; A.push([t, { x: q.x, y: q.y - up * q.a, r: q.r, sx: z, sy: z }]); B.push([t, { x: q.x + 1 + 6 * q.a, y: q.y + 2 + 9 * q.a, r: q.r, o: 0.2 - 0.09 * q.a }]); }
        // 飞着的时候翅膀快快地扇（顶上看下去 = 一收一展），歇着时平摊、偶尔轻轻压一下
        const M = Math.round(T * 20); for (let i = 0; i <= M; i++) { const t = T * i / M, q = fl.at(t), f = q.a > 0.02 ? 1 : 0; C.push([t, { sx: f ? (i % 2 ? 0.74 : 1) : 1 - 0.2 * fl.twitch(t), sy: 1, o: f ? 0.86 : 1 }]); }
        track(sh, T, B); track(fly, T, A); track(wing, T, C);
      },
    },
    // 雪地：原来两张静止的雪点换成慢慢往下飘的
    snow: {
      keep: (f) => (/^snow-flakes/.test(f) ? false : null),
      over(par) {
        const gap = midGap(), S = land() ? 1.25 : 1;
        scatter(Math.round(clamp(W * H / 14000, 16, 46)), 7).forEach(([u, ph, z, q], i) => {   // z = 远近：近的大一点、快一点
          const r = (1.3 + 1.9 * z * z) * S, A = 6 + 10 * q, c = 2 + (i % 2), v = (18 + 15 * z) * S;
          const [x0, lo, hi] = lane(u, r + 3, gap), a = Math.min(A, (hi - lo) / 2 - 2), x = clamp(x0, lo + a, hi - a), e = put(par, { left: -r, top: -r, width: r * 2, height: r * 2, background: '#fff', 'border-radius': '50%' });
          loop(e, (H + 20) / v, c * 14, (t) => ({ x: x + a * sin(c * t + ph) * (0.75 + 0.25 * cos(t)), y: -8 + (H + 16) * t, o: (0.74 + 0.24 * z) * Math.min(1, (1 - t) * 12, t * 30) }), ph);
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
        const S = land() ? 1.18 : 1, leaf = (i, z) => { const q = (10.5 + 4 * z) * S; return put(par, { left: -q / 2, top: -q / 2, width: q, height: q }, pic[i % 3], 'on'); };
        // 落花的走法：左右荡，荡到两头慢、过中间快；荡的时候跟着歪，偶尔翻个面
        const fall = (e, sec, n, c, x0, x1, y0, y1, A, i, ph, end) => loop(e, sec, c * 14, (t) => {
          const u = Math.min(1, t / end), q = c * u + frac(i * 0.37), s = sin(q);
          return { x: x0 + (x1 - x0) * u + A * s, y: y0 + (y1 - y0) * u + A * 0.22 * cos(2 * q), r: 40 * (i % 2 ? 1 : -1) + 46 * cos(q) + (i % 2 ? 1 : -1) * 200 * u, sx: 1, sy: 0.66 + 0.34 * cos(2 * q + 0.2 * i), o: Math.min(1, u * 14) * clamp((1 - t) / (1 - end + 0.04), 0, 1) * 0.95 };
        }, ph);
        scatter(Math.round(clamp(W * H / 46000, 6, 15)), 23).forEach(([u, ph, z, q], i) => {
          const A = 11 + 9 * q, [x, lo, hi] = lane(u, 9, gap), m = A + 7, x0 = clamp(x + 16, lo + m, hi - m), x1 = clamp(x - 16, lo + m, hi - m), y1 = H * (land() ? 0.86 : 0.89);
          fall(leaf(i, z), (y1 + 12) / (17 + 8 * z), 0, 5, x0, x1, -12, y1, Math.min(A, (hi - lo) / 2 - 8), i, ph, 0.96);
        });
        const X0 = W - sw, Y0 = H - sh;
        [[655, 112, 560, 262], [690, 128, 610, 270], [742, 140, 668, 276], [630, 128, 520, 268], [780, 130, 742, 268], [668, 96, 590, 282]].forEach(([a, b, c, d], i) => {
          fall(leaf(i + 1, 0.15 + 0.1 * i), 17 + i * 1.3, 0, 3, X0 + a * k, X0 + c * k, Y0 + b * k, Y0 + d * k, 9 * S, i + 3, frac(i * 0.38197 + 0.1), 0.74);
        });
      },
    },
    // 麦田：风从左往右吹，麦子一株接一株弯下去再直起来，穗子比秆子晚半拍；燕子绕着小圈盘旋
    wheat: {
      keep: (f) => (f === 'wheat-field' ? 'live/wheat-base' : f === 'wheat-birds' ? false : null),
      also: ['live/wheat-parts'],
      over(par, art) {
        const st = stage(par, at(art, 'wheat-field')[1], 840, 320), k = st.K, [SW, SH] = WHEAT.sheet, P = 13, RAD = Math.PI / 180;
        const wind = (t) => 0.42 + 0.5 * sin(t) + 0.27 * sin(2 * t + 0.16) + 0.13 * sin(3 * t + 0.35) + 0.06 * sin(5 * t + 0.1);
        const cell = (q, o) => put(st, { left: q[0] * k, top: q[1] * k, width: q[2] * k, height: q[3] * k, 'transform-origin': r2((o[0] - q[0]) / q[2] * 100) + '% ' + r2((o[1] - q[1]) / q[3] * 100) + '%', 'background-size': r2(SW / q[2] * 100) + '% ' + r2(SH / q[3] * 100) + '%', 'background-position': r3(q[4] / (SW - q[2]) * 100) + '% ' + r3(q[5] / (SH - q[3]) * 100) + '%' }, url('live/wheat-parts'));
        WHEAT.list.forEach((w, i) => {
          const lag = ((w.o[0] - 680) / 150 * 0.95 + 0.4 * frac(i * 0.618) - 0.2) / P, amp = w.k === 'b' ? 2.6 : 1.15 + w.h / 250 * 0.95, th = (t) => amp * wind(t - lag);
          loop(cell(w.p, w.o), P, 52, (t) => ({ r: th(t) }));
          if (!w.q) return;
          const dx = (w.c[0] - w.o[0]) * k, dy = (w.c[1] - w.o[1]) * k;   // 穗子接在秆头上：秆子转多少，脖子就挪到哪儿
          loop(cell(w.q, w.c), P, 52, (t) => { const a = th(t) * RAD; return { x: dx * Math.cos(a) - dy * Math.sin(a) - dx, y: dx * Math.sin(a) + dy * Math.cos(a) - dy, r: th(t) + 2.4 * wind(t - lag - 0.5 / P) }; });
        });
        const [p, s] = at(art, 'wheat-birds'), bw = parseFloat(s), z = bw / 120, [bx, by] = posPx(p, s, bw, bw * 70 / 120), pic = data(svg(36, 14, '<path transform="translate(18 9)" d="M0 0C-4-6-10-8-17-6-11-5-6-2-2 3-1 4 1 4 2 3 6-2 11-5 17-6 10-8 4-6 0 0Z" fill="#c39a4c"/>'));
        const RX = clamp(W * 0.095, 30, 84), RY = RX * 0.34;
        [[34, 26, 1, 0], [80, 14, 0.7, 0.045], [88, 46, 0.82, 0.09]].forEach(([x, y, q, lag], i) => {
          const o = put(par, { left: 0, top: 0, width: 0, height: 0 }), w = 36 * z * q, h = 14 * z * q, e = put(o, { left: -w / 2, top: -h * 0.64, width: w, height: h, 'transform-origin': '50% 64%' }, pic);
          loop(o, 24, 48, (t) => { const a = t - lag, d = sin(a); return { x: Math.max(bx + x * z, 0) + RX * 0.7 + RX * cos(a), y: by + y * z + RY * d, r: -9 * sin(a) * (i === 1 ? 0.8 : 1), sx: 0.92 + 0.14 * d, sy: 0.92 + 0.14 * d }; }, 0.5);
          const n = 60, B = 6;   // 6 秒一轮：扇四下翅膀，再滑翔
          loop(e, B, n, (t) => { const u = t * B / 2.2; return { sy: u < 1 ? 1 - 0.36 * (1 - cos(u * 4)) * Math.sin(Math.PI * u) : 1 }; }, i * 0.29);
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

  root.GongzhuLive = {
    set,
    on: () => !off,
    flip(v) { off = !v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (_) { /* */ } if (want) set(want[0], want[1]); },
    // 「整桌一抖」时桌布跟着抖（gongzhu.js fxEdge）：照抄牌桌刚起的那一下
    jolt(t) { const a = box && t.getAnimations && t.getAnimations().pop(); if (a) box.animate(a.effect.getKeyframes().map((k) => ({ transform: k.transform })), { duration: a.effect.getTiming().duration }); },
    box: () => box, anims: () => anims,   // 测试用
  };
})(window);
