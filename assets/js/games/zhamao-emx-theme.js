/* 百变小咪 · 商店互动换成猫（2026-12-29 用户：拱猪的表情互动也吸收过来，有的放进商店）
 * 动画整套借拱猪的 gongzhu-emx.js（奶茶 / 捏脸 / 烟花 / 飞碟），这里只把带猪的几处换成猫：奶茶杯上的鼻子、捏脸图标、飞碟里那只、
 * 飞碟扔给机器人时贴在脸上的（猪耳朵猪鼻子 → 猫耳朵猫鼻子胡须）、压轴烟花拼的脸（猪头 → 猫头）。
 * 要排在 gongzhu-emx.js 前面（它加载时读 window.GongzhuEmoXTheme）。拱猪页面不加载本文件，拱猪一点不变。 */
(function (root) {
  'use strict';
  root.GongzhuEmoXTheme = (P) => {
    const { circ, ell, pth, stk, g, eye, INK, N, raw } = P;
    const FUR = '#eea25a', EAR = '#e58e46', PINK = '#f6b9a6', LINE = '#c9793a', NOSE = '#e8798a';
    const ln = (w) => ' stroke="' + LINE + '" stroke-width="' + w + '" stroke-linejoin="round"';
    // 猫鼻子 + 「ω」嘴 + 两边各两根胡须（s = 大小，1 = 奶茶杯上那么大）
    const muzzle = (x, y, s) => pth('M' + N(x - 2.2 * s) + ' ' + N(y - 1.4 * s) + 'H' + N(x + 2.2 * s) + 'L' + N(x) + ' ' + N(y + 1 * s) + 'Z', NOSE) +
      stk('M' + N(x - 2.6 * s) + ' ' + N(y + 2.4 * s) + 'q' + N(1.3 * s) + ' ' + N(1.4 * s) + ' ' + N(2.6 * s) + ' 0q' + N(1.3 * s) + ' ' + N(1.4 * s) + ' ' + N(2.6 * s) + ' 0', INK, N(1.2 * s)) +
      stk('M' + N(x - 4.6 * s) + ' ' + N(y + 0.4 * s) + 'l' + N(-5 * s) + ' ' + N(-1 * s) + 'M' + N(x - 4.6 * s) + ' ' + N(y + 1.8 * s) + 'l' + N(-5 * s) + ' ' + N(1 * s) +
        'M' + N(x + 4.6 * s) + ' ' + N(y + 0.4 * s) + 'l' + N(5 * s) + ' ' + N(-1 * s) + 'M' + N(x + 4.6 * s) + ' ' + N(y + 1.8 * s) + 'l' + N(5 * s) + ' ' + N(1 * s), INK, N(0.9 * s), ' opacity=".55"');
    // 尖耳朵（左边那只；m = -1 镜像到右边）。cx 是脸的正中
    const ear = (cx, m, sc, w) => '<g transform="translate(' + cx + ' 0) scale(' + m + ' 1) translate(' + -cx + ' 0)">' + pth('M' + N(cx - 14 * sc) + ' ' + N(23 * sc) + 'L' + N(cx - 13 * sc) + ' ' + N(6 * sc) + 'L' + N(cx - 3 * sc) + ' ' + N(15 * sc) + 'Z', EAR, ln(w)) +
      pth('M' + N(cx - 11.6 * sc) + ' ' + N(19.4 * sc) + 'L' + N(cx - 11.2 * sc) + ' ' + N(10 * sc) + 'L' + N(cx - 6 * sc) + ' ' + N(15 * sc) + 'Z', PINK) + '</g>';
    // 捏脸图标：一张被两边捏住、拉宽的猫脸，眯成「> <」
    const pinchIcon = (hand) => {
      const h = (m) => '<g transform="translate(32 0) scale(' + m + ' 1) translate(16.8 26.6) scale(.5)">' + hand() + '</g>';
      return '<g transform="translate(32 33) scale(.88) translate(-32 -32)">' + ear(32, 1, 1, 1.8) + ear(32, -1, 1, 1.8) +
        pth('M32 13C43 13 50.4 20 51.4 29 54 32.6 57.4 34.6 60.4 35.4 60 40 55.4 42.6 50.4 42.4 47.4 49 40.4 53 32 53S16.6 49 13.6 42.4C8.6 42.6 4 40 3.6 35.4 6.6 34.6 10 32.6 12.6 29 13.6 20 21 13 32 13Z', FUR, ln(1.8)) +
        stk('M28.6 15.4v4.4M32 14.6v5.4M35.4 15.4v4.4', LINE, 1.8) +
        stk('M20.6 28.4l5.4 2-5.4 2.4M43.4 28.4l-5.4 2 5.4 2.4', INK, 2.2) + ell(32, 41, 8.4, 6, '#fbe3c8') + muzzle(32, 38.4, 1.15) +
        ell(17.6, 38, 3.2, 2, '#ee7f92', ' opacity=".8"') + ell(46.4, 38, 3.2, 2, '#ee7f92', ' opacity=".8"') + h(1) + h(-1) + '</g>';
    };
    // 飞碟里坐的那只（64 格，和原来那组同一块地方）：o.love = 两眼冒心那一版（gzx-e0 平时 / gzx-e1 冒心，动画会切换）；o.mad = 皱眉
    const pilot = (o, HEART) => {
      const eyes = eye(28, 20.6, 1.7) + eye(36, 20.6, 1.7);
      return '<g transform="translate(4.2 1.2) scale(.87)">' +
        pth('M22.6 18.4 23.4 9.4 29.4 13.4Z', EAR, ln(1.1)) + pth('M41.4 18.4 40.6 9.4 34.6 13.4Z', EAR, ln(1.1)) + pth('M24 16.4 24.4 11.8 27.4 13.8Z', PINK) + pth('M40 16.4 39.6 11.8 36.6 13.8Z', PINK) +
        circ(32, 22, 9.4, FUR, ln(1.2)) + stk('M30.2 13.6v2.2M32 13.2v2.6M33.8 13.6v2.2', LINE, 1) +
        (o && o.love ? g('gzx-e0', eyes) + g('gzx-e1', [27.4, 36.6].map((x) => '<g transform="translate(' + (x - 3.5) + ' 17.2) scale(.22)">' + HEART + '</g>').join('') + ell(24.6, 25, 1.9, 1.3, '#ee7f92') + ell(39.4, 25, 1.9, 1.3, '#ee7f92'), ' opacity="0"') : eyes) +
        (o && o.mad ? stk('M25.4 17l4 1.6M38.6 17l-4 1.6', INK, 1.5) : '') + ell(32, 26, 3.6, 2.4, '#fbe3c8') + muzzle(32, 24.8, 0.55) + '</g>';
    };
    // 贴在机器人脸上的猫耳朵 + 猫鼻子胡须（照拱猪那张猪面具的位置：同一套 64 格，耳朵长在脑袋两角，鼻子盖在嘴上、露着眼睛）
    const mask = raw([1, -1].map((m) => '<g transform="translate(32 3.5) scale(' + m + ' 1) translate(-32 0)">' +
      pth('M11.4 25.4 9.6 3.6 26.6 14.6Z', EAR, ln(1.7)) + pth('M13.8 21.6 12.8 8.6 22.6 15Z', PINK) + '</g>').join('') +
      ell(32, 44.6, 8.6, 5.6, '#fbe3c8', ln(1.4)) + muzzle(32, 42.6, 1.6));
    // 压轴烟花：火星拼成一只猫头（圆脸、两只尖耳朵、猫鼻子、两边胡须）框住头像。put(u, v, 颜色, 粗细)，120 格、脸心在 (60, 66)
    const fig = (put) => {
      const or = ['#f0a02c', '#f5b44a', '#e88a1e', '#f8c35e'], pink = ['#e8557a', '#f07f9b'];
      for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2; if (Math.sin(an) < -0.72 && Math.abs(Math.cos(an)) < 0.62) continue; put(60 + Math.cos(an) * 41, 66 + Math.sin(an) * 40, or[i % 4], 3.5); }
      [-1, 1].forEach((m) => {
        const A = [60 + m * 26, 34], B = [60 + m * 38, 6], C = [60 + m * 12, 27];   // 耳根外 → 耳尖 → 耳根里
        [[A, B, 6], [B, C, 6]].forEach(([p, q, n]) => { for (let i = 0; i <= n; i++) put(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n, or[i % 4], 3.4); });
        [[0, 0], [0, 7]].forEach(([, dv]) => { for (let i = 0; i < 4; i++) put(60 + m * (24 + i * 6.5), 84 + dv - (dv ? -i * 0.8 : i * 1.6), '#fff3b0', 2.6); });   // 胡须
      });
      [[56, 77], [60, 77], [64, 77], [58, 80.4], [62, 80.4], [60, 83.6]].forEach(([u, v]) => put(u, v, pink[0], 3.1));   // 倒三角鼻子
      [[54, 88], [57, 90.4], [60, 88.6], [63, 90.4], [66, 88]].forEach(([u, v]) => put(u, v, pink[1], 2.6));   // ω 嘴
    };
    return { muzzle, pinchIcon, pilot, mask, fig };
  };
})(window);
