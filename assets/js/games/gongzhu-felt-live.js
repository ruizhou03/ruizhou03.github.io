/* 拱猪：会动的桌布（2026-12-25 用户：五套桌布加一点微微的动态）。预览 ?gzlive=b（当前标签页记住，?gzlive=0 关），没说上线之前线上不动。
 *   荷塘 = 水珠落下、一圈圈水纹绽开再慢慢消失；麦田 = 微风从左往右吹过麦子、燕子缓缓盘旋；雪地 = 稀稀地飘雪；
 *   晴山 = 飘几片桃花瓣；千里江山 = 云慢慢飘过去、主峰上一道飞瀑往下流。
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
   * under = 垫在主图底下（水纹在荷叶底下），over = 主图上面。art = 这块桌布原来几张图 [文件, 竖屏位置, 大小, 横屏位置, 大小] */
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

  const LIVE = {
    // 千里江山：云从右往左慢慢飘，飘出去又从右边进来；主峰左坡一道飞瀑
    vip: {
      keep: (f) => (f === 'jiangshan-cloud' ? false : null),
      over(par, art) {
        const list = [0, 1].map((i) => { const [p, s] = at(art, 'jiangshan-cloud', i), w = parseFloat(s), h = w * 0.4, q = posPx(p, s, w, h); return { x: q[0], y: q[1], w, h }; });
        if (land()) list.push({ x: W * 0.06, y: H * 0.1, w: 84, h: 33.6 });
        list.forEach((c, i) => {
          const e = put(par, { left: 0, top: c.y, width: c.w, height: c.h }, url('jiangshan-cloud')), span = W + c.w + 24, v = (land() ? 7 : 4.6) * [1, 0.72, 0.6][i];
          loop(e, span / v, 1, (t) => ({ x: W + 12 - span * t }), (W + 12 - c.x) / span);
        });
        const st = stage(par, at(art, 'jiangshan-hills')[1], 800, 300), k = st.K, X = 664, Y = 96, w = 36, h = 158;
        // 一道水从山腰的石缝里出来，越往下越宽，拐两个小弯。先定中线和宽窄，两边各描一条
        const mid = [[24, 4, 0.3], [23.6, 15, 2.2], [20.5, 27, 3.4], [16.6, 40, 4.2], [16, 54, 5], [18.6, 68, 5.8], [19.8, 82, 6.6], [17.6, 98, 7.8], [15.2, 116, 9.2], [15, 135, 11], [16.4, 156, 13.5]];
        const line = (q) => q.slice(1).reduce((d, b, i2) => { const a0 = q[i2 - 1] || q[i2], a = q[i2], c = q[i2 + 2] || b; return d + 'C' + [a[0] + (b[0] - a0[0]) / 6, a[1] + (b[1] - a0[1]) / 6, b[0] - (c[0] - a[0]) / 6, b[1] - (c[1] - a[1]) / 6, b[0], b[1]].map(r2).join(' '); }, 'M' + q[0].join(' '));
        const Lf = line(mid.map((q) => [r2(q[0] - q[2] / 2), q[1]])), Rt = line(mid.map((q) => [r2(q[0] + q[2] / 2), q[1]])), D = Lf + 'L' + line(mid.map((q) => [r2(q[0] + q[2] / 2), q[1]]).reverse()).slice(1) + 'Z';
        const pos = { left: X * k, top: Y * k, width: w * k, height: h * k };
        put(st, pos, data(svg(w, h, '<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe5e2"/><stop offset=".35" stop-color="#e3f1ec"/><stop offset="1" stop-color="#f0f6ea"/></linearGradient></defs><path d="' + D + '" fill="url(#a)"/><path d="' + Lf + Rt + '" fill="none" stroke="#c79a3e" stroke-opacity=".8" stroke-width=".8" stroke-linecap="round"/>')));
        const mask = data(svg(w, h, '<path d="' + D + '" fill="#000"/>')), m = put(st, Object.assign({ '-webkit-mask': mask + ' 0 0/100% 100% no-repeat', mask: mask + ' 0 0/100% 100% no-repeat' }, pos));
        const TL = 64, dash = (l) => l.map(([x, y, n]) => 'M' + x + ' ' + y + 'v' + n).join(''), flow = put(m, { left: 0, top: -TL * k, width: w * k, height: (h + TL) * k, 'background-size': '100% ' + r2(TL * k) + 'px', 'background-repeat': 'repeat-y' },
          data(svg(w, TL, '<g fill="none" stroke-linecap="round"><path d="' + dash([[10.5, 6, 17], [13, 30, 22], [15.6, 3, 20], [17.4, 34, 24], [19.4, 8, 22], [21.6, 36, 17], [23.4, 12, 14]]) + '" stroke="#fff" stroke-width="1.500"/><path d="' + dash([[11.8, 26, 12], [14.4, 56, 5], [14.4, 14, 13], [18.4, 18, 14], [16.5, 46, 13], [20.6, 42, 13], [22.4, 28, 9]]) + '" stroke="#8fc0bf" stroke-width=".7"/></g>')));
        loop(flow, 4.2, 1, (t) => ({ y: TL * k * t }));
        // 落到底的水雾，一涨一落
        const fog = put(st, { left: (X - 5) * k, top: (Y + h - 15) * k, width: 44 * k, height: 20 * k }, 'radial-gradient(closest-side, rgba(255,253,244,.95), rgba(255,253,244,.55) 45%, rgba(255,253,244,0))');
        loop(fog, 5.6, 24, (t) => ({ sx: 1 + 0.12 * sin(t), sy: 1 + 0.16 * sin(t + 0.1), o: 0.78 + 0.16 * sin(t) }));
      },
    },
    // 荷塘：水珠隔几秒落一颗，水纹在荷叶底下绽开
    pond: {
      keep: (f) => 'live/' + f,
      under(par) {
        const R = clamp(Math.min(W, H) * 0.155, 46, 84), P = 20;
        const spots = land() ? [[0.705, 0.8, 1], [0.12, 0.42, 0.72], [0.8, 0.52, 0.8], [0.3, 0.72, 0.9], [0.86, 0.22, 0.7]] : [[0.29, 0.765, 1], [0.24, 0.352, 0.68], [0.68, 0.672, 0.72], [0.15, 0.655, 0.8], [0.84, 0.29, 0.76]];
        const arc = (a, b, w, o) => { const p = (d, v) => r2(100 + 96 * Math.cos(d * Math.PI / 180)) + ' ' + r2(36 + v + 33 * Math.sin(d * Math.PI / 180)), one = (v, c, q, z) => '<path d="M' + p(a, v) + 'A96 33 0 ' + (b - a > 180 ? 1 : 0) + ' 1 ' + p(b, v) + '" stroke="' + c + '" stroke-width="' + z + '" stroke-opacity="' + q + '"/>'; return one(2.8, '#6fa99c', o * 0.62, w) + one(0, '#fff', o, w); };   // 白的是亮面，底下一道青的是暗面
        const ring = [arc(-172, -12, 3.6, 1) + arc(12, 130, 3.6, 0.95) + arc(140, 178, 3, 0.7), arc(-205, -64, 4, 1) + arc(-44, 104, 4, 1), arc(-178, 158, 4.8, 1)].map((s) => data(svg(200, 74, '<g fill="none" stroke-linecap="round">' + s + '</g>')));
        const dew = data(svg(12, 20, '<defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9fd0c4"/></linearGradient></defs><path d="M6 1C7.500 7 11 10 11 14a5 5 0 0 1-10 0C1 10 4.500 7 6 1Z" fill="url(#d)" stroke="#5f9f91" stroke-width=".8"/><ellipse cx="4.200" cy="14" rx="1.200" ry="1.900" fill="#fff"/>'));
        spots.forEach(([fx, fy, s], i) => {
          const x = fx * W, y = fy * H, ph = frac(-(i * 2 % spots.length) / spots.length + 0.02);
          ring.forEach((bg, j) => {   // 外圈先走、里圈跟上；一开始快、越往外越慢越淡
            const r = R * s * [1, 0.74, 0.48][j], e = put(par, { left: x - r, top: y - r * 0.37, width: r * 2, height: r * 0.74 }, bg, 'on'), t0 = 0.5 + j * 0.6, D = 7.2 - j * 0.5, l = [];
            for (let q = 0; q <= 18; q++) { const u = q / 18, g = 0.12 + 0.88 * (1 - Math.pow(1 - u, 2.1)); if (!q) l.push([t0 - 0.02, { sx: g, sy: g, o: 0 }]); l.push([t0 + D * u, { sx: g, sy: g, o: Math.min(1, 0.25 + u * 12) * Math.pow(1 - u, 0.9) * [1, 0.92, 0.85][j] }]); }
            burst(e, P, l, ph);
          });
          const d = put(par, { left: x - 4, top: y - 12, width: 8, height: 13.3 }, dew, 'on'), fall = [];   // 水珠：越落越快，落水后溅起一小颗
          for (let q = 0; q <= 6; q++) { const u = q / 6; fall.push([0.5 * u, { y: -R * 1.05 * s * (1 - u * u), o: Math.min(1, u * 2.4) }]); }
          fall.push([0.505, { y: 0, sx: 0.5, sy: 0.4, o: 0 }], [0.62, { y: -3, sx: 0.5, sy: 0.4, o: 0 }]);
          for (let q = 0; q <= 6; q++) { const u = q / 6; fall.push([0.64 + 0.5 * u, { y: -11 * 4 * u * (1 - u) + 1, sx: 0.5, sy: 0.42, o: u > 0.95 ? 0 : 0.9 }]); }
          burst(d, P, fall, ph);
        });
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
      keep: (f) => (f === 'qing-hills' ? 'live/qing-hills' : null),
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
    if (cur && cur.id === id) return;
    const me = ++turn, L = LIVE[id];
    if (!L || !f || !f.art) { cur = null; build(); return; }
    const files = f.art.map((a) => { const x = L.keep(a[0]); return x === null ? a[0] : x || (a[0] === 'jiangshan-cloud' ? a[0] : null); }).filter(Boolean).concat(id === 'wheat' ? ['live/wheat-parts'] : []);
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
    // 「整桌一抖」时桌布跟着抖（gongzhu.js fxEdge）：照抄牌桌刚起的那一下
    jolt(t) { const a = box && t.getAnimations && t.getAnimations().pop(); if (a) box.animate(a.effect.getKeyframes().map((k) => ({ transform: k.transform })), { duration: a.effect.getTiming().duration }); },
    box: () => box, anims: () => anims,   // 测试用
  };
})(window);
