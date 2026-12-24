/* 拱猪 · 弹窗里的猪（2026-12-24 预览 ?gzpp=b，用户：很多弹窗里的猪变得很丑，全调出来优化一遍）
 *
 * 原来丑在哪：只有一颗头悬在道具上、蹄子飘在半空没有胳膊；笑脸四道粗弧线像老头；道具压着耳朵；小全身的五官太小糊成一团。
 * 现在：还是那只带角、圆耳、额头黑桃、露一颗小牙的猪，弹窗里一律有身子——正面坐着、两只胳膊真的抱着 / 举着道具；脸放松、眼睛圆亮。
 * ♠Q、桌面图标、牌桌上那只坏笑的不动。生气脸（mad）只留给「点一下瞪你一眼」。
 *
 * 用法：加载了这份文件就有 GongzhuPig.scene，各弹窗的插画函数先问它要，没有就用旧图。
 * 画法：不描墨线、靠明暗；道具暖褐边。渐变 id 每次取都是新的，别把字符串存着重复用。 */
(function (root) {
  'use strict';
  const PG = root.GongzhuPig;
  if (!PG) return;
  let seq = 0;
  const f = (n) => +(+n).toFixed(2);
  const L = '#4a2a28', RED = '#b4392c', CREAM = '#fffdf8', GOLD = '#e9c66e', GOLD_D = '#a9802f';
  const SKIN = '#f5adba', EDGE = '#dc7f94', RIM = '#e58c9f', HOOF = '#b8566e', CLEFT = '#8a3a50', EAR = '#ea94a6', EARIN = '#cf6c83';
  const SPADE = 'M0-11C4.6-6.4 9.2-3.2 9.2 1c0 3.100-2.900 4.700-5.500 3.500-.9-.45-1.700-1.200-2.200-2.200L2.700 7.400h-5.400L-1.500 2.300c-.5 1-1.300 1.750-2.200 2.200C-6.300 5.700-9.200 4.100-9.200 1c0-4.200 4.600-7.400 9.200-12Z';
  const HEART = 'M0 9C-8 3-9.500-1-9.500-4A4.900 4.900 0 0 1 0-5.600 4.900 4.900 0 0 1 9.500-4C9.500-1 8 3 0 9Z';
  const g = (t, h, cls) => '<g' + (cls ? ' class="' + cls + '"' : '') + (t ? ' transform="' + t + '"' : '') + '>' + h + '</g>';
  const st = (w, c) => 'fill="none" stroke="' + (c || L) + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"';
  const rad = (id, x, y, r, a, b, c) => '<radialGradient id="' + id + '" cx="' + x + '" cy="' + y + '" r="' + r + '"><stop offset="0" stop-color="' + a + '"/><stop offset=".62" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></radialGradient>';
  const lin = (id, a, b) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';

  /* ───── 脸：140×122 格，和旧的大脸同一格 ───── */
  const eye = (x, y, dx, dy) => g('', '<ellipse cx="' + x + '" cy="' + y + '" rx="6.6" ry="7.8" fill="#33201f"/><circle cx="' + f(x + 2 + (dx || 0)) + '" cy="' + f(y - 2.8 + (dy || 0)) + '" r="2.6" fill="#fff"/><circle cx="' + f(x - 2.2 + (dx || 0)) + '" cy="' + f(y + 3 + (dy || 0)) + '" r="1.2" fill="#fff" opacity=".85"/>', 'p2-bl');
  const fang = (x, y, r) => '<path transform="translate(' + x + ' ' + y + ') rotate(' + r + ')" d="M-2.700 0Q0 .8 2.700 0 1.700 4.600 0 6.200-1.700 4.600-2.700 0Z" fill="#fffaf3"/>';
  const BROW = '<path d="M41 50.500q7-4.500 14-1.500M99 50.500q-7-4.500-14-1.500" ' + st(3.2) + '/>';
  const SMILE = '<path d="M59 99.500q11 6.800 22 0" ' + st(3) + '/>' + fang(77, 101.3, -14);
  const OPEN = '<path d="M55.500 97.500Q70 102.500 84.500 97.500 83.500 112.500 70 112.500T55.500 97.500Z" fill="#8a2f45"/><path d="M60.500 108.500Q70 102.500 79.500 108.500 76 112.500 70 112.500T60.500 108.500Z" fill="#ef8a9b"/>' + fang(78.5, 98.9, -8);
  const plaster = (r) => '<g transform="rotate(' + r + ' 70 103)"><rect x="57" y="99.200" width="26" height="7.600" rx="3.800" fill="#f7e3c4" stroke="#c9a57a" stroke-width="1.2"/><g fill="#c9a57a"><circle cx="61.500" cy="103" r=".9"/><circle cx="78.500" cy="103" r=".9"/></g></g>';
  const FACE = {
    calm: [eye(49, 65) + eye(91, 65) + BROW, SMILE],
    happy: ['<path d="M41 67.500q8-10.500 16 0M83 67.500q8-10.500 16 0" ' + st(4.2) + '/>', OPEN],
    sad: ['<path d="M41 52.500q7-1 13.500-6M99 52.500q-7-1-13.500-6" ' + st(3.4) + '/>' + eye(49, 66) + eye(91, 66), '<path d="M61.500 104.500q8.500-6.500 17 0" ' + st(3) + '/>'],
    sleep: ['<path d="M41 63.500q8 8.500 16 0M83 63.500q8 8.500 16 0" ' + st(4) + '/>', '<path d="M64 100.500q6 4 12 0" ' + st(2.8) + '/>'],
    hmm: [eye(50, 64, 1, -1) + eye(92, 64, 1, -1) + '<path d="M41 51.500q7-1.500 14 .5M84 46q8-5.500 15 .5" ' + st(3.2) + '/>', '<path d="M61 102.500q4.500-4 9-.8t9-1.200" ' + st(2.9) + '/>'],
    talk: [eye(49, 65) + eye(91, 65) + '<path d="M41 49.500q7-4.500 14-1.500M99 49.500q-7-4.500-14-1.500" ' + st(3.2) + '/>', '<ellipse cx="70" cy="104" rx="6.500" ry="6.800" fill="#8a2f45"/><path d="M64.800 107.500q5.200-3.800 10.400 0-1.800 3.300-5.200 3.300t-5.200-3.300Z" fill="#ef8a9b"/>'],
    mute: [eye(49, 65) + eye(91, 65) + '<path d="M41 52.500q7-1 13.500-5M99 52.500q-7-1-13.500-5" ' + st(3.2) + '/>', plaster(28) + plaster(-28)],
    // 看书：眼皮垂下来往下看 + 圆眼镜
    read: ['<path d="M42 66q7.500 6 15 0M83 66q7.500 6 15 0" ' + st(3.8) + '/>' + BROW + '<g fill="#fff" fill-opacity=".28" stroke="#6b4a2c" stroke-width="2.800"><circle cx="49.500" cy="65" r="13.500"/><circle cx="90.500" cy="65" r="13.500"/><path d="M63 62.500q7-4 14 0" fill="none"/></g>', SMILE],
    mad: ['<ellipse cx="50" cy="66" rx="8.500" ry="6.500" fill="#fff"/><ellipse cx="90" cy="66" rx="8.500" ry="6.500" fill="#fff"/><g fill="#b4392c"><circle cx="52.500" cy="67" r="4.300"/><circle cx="87.500" cy="67" r="4.300"/></g><g fill="#3a0d0d"><circle cx="52.500" cy="67" r="1.900"/><circle cx="87.500" cy="67" r="1.900"/></g><g fill="#fff"><circle cx="54" cy="65.300" r="1.300"/><circle cx="89" cy="65.300" r="1.300"/></g><path d="M38 52.500 60 61.500M102 52.500 80 61.500" ' + st(5) + '/>', '<path d="M53 102q18 8 34-4" ' + st(3.2) + '/>' + fang(80, 102, -14)],
  };
  const EARS = '<path d="M22 54C8 47 2.500 32 10 23.500 19 14.500 37 21 44 34.500Z" fill="' + EAR + '"/><path d="M24 48.500C14.500 43 11 33 15.500 28 21.500 22.500 33 27 38.500 35.500Z" fill="' + EARIN + '"/>';
  const horn = (n) => '<path d="M46.500 33C41 24.500 41.500 15 49.500 10c-1.200 8 1.800 13.500 8.500 16.500Z" fill="url(#p2H' + n + ')"/><path d="M47.500 14.500c-2.200 3.800-2.300 8-.8 12" fill="none" stroke="#f0998c" stroke-width="1.500" stroke-linecap="round" opacity=".7"/>';
  const mir = (h, w) => '<g transform="translate(' + (w || 140) + ' 0) scale(-1 1)">' + h + '</g>';
  // hat = 压在右边角上的帽子（学士帽）：右角藏进帽子里，左角和黑桃露着
  function head(mood, hat) {
    const n = 'h' + (++seq), F = FACE[mood] || FACE.calm;
    return '<defs>' + rad('p2S' + n, .42, .3, .78, '#fdd3da', '#f6b0bd', '#e58c9f') + rad('p2N' + n, .42, .28, .85, '#f9aebb', '#ee94a6', '#e07c92') + lin('p2H' + n, '#dd5a4c', '#a23128') + '</defs>' +
      g('', EARS, 'p2-ear') + mir(g('', EARS, 'p2-ear')) +
      '<path d="M70 23C101 23 122 44 124 70.500 125.500 98 101 117.500 70 117.500S14.500 98 16 70.500C18 44 39 23 70 23Z" fill="url(#p2S' + n + ')"/>' +
      '<ellipse cx="52" cy="37" rx="15" ry="6" fill="#fff" opacity=".26" transform="rotate(-20 52 37)"/>' +
      horn(n) + (hat ? '' : mir(horn(n))) + '<path transform="translate(70 39) scale(.86)" d="' + SPADE + '" fill="#2a1f24"/>' +
      '<g fill="#ef7f95" opacity=".5"><ellipse cx="33.500" cy="84" rx="10.500" ry="6.800"/><ellipse cx="106.500" cy="84" rx="10.500" ry="6.800"/></g>' + F[0] +
      '<ellipse cx="70" cy="82" rx="19.500" ry="13" fill="url(#p2N' + n + ')"/><ellipse cx="65" cy="75.500" rx="7.500" ry="2.600" fill="#fff" opacity=".45"/>' +
      '<g fill="#9a4058"><ellipse cx="62.800" cy="82.500" rx="3.100" ry="4.600"/><ellipse cx="77.200" cy="82.500" rx="3.100" ry="4.600"/></g>' + F[1] + (hat || '');
  }

  /* ───── 正面坐着的身子：200×186 格 ───── */
  const hoof = (x, y, r, k) => g('translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(r) + ') scale(' + f(k) + ')', '<path d="M-9-3Q0-7.500 9-3C10 5 6.500 9.500 0 9.500S-10 5-9-3Z" fill="' + HOOF + '"/><path d="M0 3.500v6" stroke="' + CLEFT + '" stroke-width="1.700" stroke-linecap="round"/>');
  // 胳膊：肩膀 → 弯 → 手；底下深一圈是影子，和身子分得开；肩头那一截把影子盖掉，长在身上
  function arm(a, w) {
    const [x0, y0, cx, cy, x1, y1] = a, d = 'M' + x0 + ' ' + y0 + 'Q' + cx + ' ' + cy + ' ' + x1 + ' ' + y1; w = w || 16;
    return '<path d="' + d + '" fill="none" stroke="' + EDGE + '" stroke-width="' + (w + 2.2) + '" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + SKIN + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<circle cx="' + f(x0 + (cx - x0) * .04) + '" cy="' + f(y0 + (cy - y0) * .04) + '" r="' + f(w / 2 + 1.6) + '" fill="' + SKIN + '"/>' + hoof(x1, y1, Math.atan2(y1 - cy, x1 - cx) * 180 / Math.PI - 90, (w + 2.8) / 18);
  }
  const both = (a, w) => arm(a, w) + mir(arm(a, w), 200);   // 两边对称；a 写左边那只
  const REST = [63, 119, 50, 131, 60, 143], HUG = [62, 119, 45, 133, 69, 142];
  const foot = (x, r) => g('translate(' + x + ' 165) rotate(' + r + ')', '<ellipse rx="17" ry="12.500" fill="' + EDGE + '"/><ellipse cy="-.8" rx="16" ry="11.500" fill="' + SKIN + '"/><path d="M-12.500 1.500C-12.500 8-7 10.700 0 10.700S12.500 8 12.500 1.500Q0-4.500-12.500 1.500Z" fill="' + HOOF + '"/><path d="M0 2.500v8" stroke="' + CLEFT + '" stroke-width="1.900" stroke-linecap="round"/>');
  const shadow = (x, w) => '<ellipse cx="' + (x || 100) + '" cy="176" rx="' + (w || 58) + '" ry="6" fill="#1d1b18" opacity=".1"/>';
  const headAt = (h, x, y, k, r) => g('translate(' + x + ' ' + y + ')' + (r ? ' rotate(' + r + ')' : '') + ' scale(' + k + ') translate(-70 -70)', h);
  /* mood 表情；o = { hat, feet: false 不画脚（藏在碗 / 牌子后面）, heads: 自己给的头（两张脸叠着换）, front: 抱着的东西（在胳膊底下）, arms: 胳膊（不给 = 垂着；'' = 不画） } */
  const BODY = 'M100 90C131 90 147.500 114 149 141 150 162 131 172.500 100 172.500S50 162 51 141C52.500 114 69 90 100 90Z';
  function sit(mood, o) {
    o = o || {};
    const n = 'b' + (++seq);
    return '<defs>' + rad('p2B' + n, .45, .25, .85, '#fbc6d0', '#f4a9b7', '#df8297') + '<clipPath id="p2C' + n + '"><path d="' + BODY + '"/></clipPath></defs>' +
      (o.feet === false ? '' : '<path d="M143 152c9 2 17-2.500 15.500-8.500-1.300-5-8-5-8.800-.8-.6 4 4.800 6.300 9.300 3.800" ' + st(4, RIM) + '/>') +
      '<path d="' + BODY + '" fill="url(#p2B' + n + ')"/><g clip-path="url(#p2C' + n + ')"><ellipse cx="100" cy="147" rx="29" ry="25" fill="#fde0e5" opacity=".7"/><ellipse cx="100" cy="97" rx="46" ry="15" fill="#c9627a" opacity=".32"/></g>' +
      (o.feet === false ? '' : foot(66, 14) + foot(134, -14)) +
      g('', o.heads || headAt(head(mood, o.hat), 100, 63, .88), 'p2-head') + (o.front || '') + (o.arms == null ? both(REST) : o.arms);
  }

  /* ───── 侧着走的：160×126 格（身子在左、脸朝我们） ───── */
  const leg = (x, far, cls) => g('translate(' + x + ' 92)', g('', '<path d="M-7.500-6v24a7.500 6.500 0 0 0 15 0V-6Z" fill="' + (far ? '#df879b' : '#f2a3b2') + '"/><path d="M-7.500 15.500v2.500a7.500 6.500 0 0 0 15 0v-2.500Z" fill="' + (far ? '#a04a61' : HOOF) + '"/><path d="M0 18v6" stroke="' + CLEFT + '" stroke-width="1.500" stroke-linecap="round"/>', cls));
  function walk(mood, back) {
    const n = 'w' + (++seq);
    return '<defs>' + rad('p2W' + n, .45, .25, .85, '#fcccd5', '#f4a9b7', '#df8297') + '</defs>' +
      g('', '<path d="M17 70c-8 1-14-4-12.500-10 1.500-5 8.500-4.500 9 0 .3 4-5 6-9.500 3.500" ' + st(4, RIM) + '/>', 'p2-tail') +
      leg(48, 1, 'p2-lb') + leg(92, 1, 'p2-la') + '<ellipse cx="62" cy="76" rx="47" ry="32" fill="url(#p2W' + n + ')"/><ellipse cx="50" cy="55" rx="20" ry="6" fill="#fff" opacity=".28" transform="rotate(-8 50 55)"/>' +
      leg(34, 0, 'p2-la') + leg(78, 0, 'p2-lb') + (back || '') + headAt(head(mood), 111, 54, .72);
  }

  /* ───── 小东西 ───── */
  const star = (x, y, r, i, cls, c) => '<path class="' + (cls || 'gzad-star') + '" style="--i:' + (i || 0) + '" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="' + (c || GOLD) + '"/>';
  const TW = (cls, c) => star(20, 44, 9, 0, cls, c) + star(180, 34, 7, 1, cls, c) + star(186, 92, 5, 2, cls, c) + star(14, 100, 5, 3, cls, c);
  const coin = (x, y, d) => g('translate(' + x + ' ' + y + ') scale(' + f(d / 32) + ')', '<circle cx="16" cy="16" r="14.500" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="1.600"/><circle cx="16" cy="16" r="10.800" fill="none" stroke="#f7e2a6" stroke-width="1.400"/><ellipse cx="16" cy="16.600" rx="7" ry="5.200" fill="#d6a443" stroke="' + GOLD_D + '" stroke-width="1.200"/><g fill="#7c5a1c"><ellipse cx="13.400" cy="16.600" rx="1.300" ry="2"/><ellipse cx="18.600" cy="16.600" rx="1.300" ry="2"/></g>');
  const check = (x, y, r) => g('translate(' + x + ' ' + y + ') scale(' + f(r / 17) + ')', g('', '<circle r="17" fill="#3f7a52" stroke="' + CREAM + '" stroke-width="3.400"/><path d="M-8 .5l5.800 5.800L8.500-5.500" ' + st(4, CREAM) + '/>', 'gzid-check'));
  const cross = (x, y) => g('translate(' + x + ' ' + y + ')', '<circle r="10.500" fill="' + RED + '" stroke="' + CREAM + '" stroke-width="3"/><path d="M-3.600-3.600 3.600 3.600M3.600-3.600-3.600 3.600" ' + st(2.8, CREAM) + '/>');
  const bubble = (x, y, no) => g('translate(' + x + ' ' + y + ')', '<path d="M-19-17h38a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H-4L-17 23l1.500-10H-19a8 8 0 0 1-8-8V-9a8 8 0 0 1 8-8Z" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.800" stroke-linejoin="round"/><g class="p2-dots" fill="' + L + '"><circle cx="-11" cy="-2" r="3"/><circle cy="-2" r="3"/><circle cx="11" cy="-2" r="3"/></g>' + (no ? cross(22, 11) : ''));

  const svg = (h, cls, vb) => '<svg class="gzart-svg p2' + (cls ? ' ' + cls : '') + '" viewBox="' + (vb || '0 0 200 186') + '" aria-hidden="true">' + h + '</svg>';
  const wrap = (k, h) => '<div class="p2-art is-' + k + '" aria-hidden="true">' + h + '</div>';   // 牌桌那边的弹窗（.gz-dialog）用
  const left = (h) => g('translate(-22 0)', h);   // 右上角要放东西：猪往左让，别盖住耳朵

  const S = {};
  /* ── 确认框 ── */
  // 重开：猪在两道转着的箭头里小跑
  S.again = () => wrap('again', svg('<g class="p2-spin" ' + st(5.5, RED) + '><path d="M36 46A79 79 0 0 1 158 40"/><path d="M164 140A79 79 0 0 1 42 146"/><path d="M161 22 159 41 140 39M39 164 41 145 60 147"/></g>' + g('translate(43 47) scale(.73)', g('', walk('calm'), 'p2-bob p2-run'))));
  // 离开：背着小包袱往门里走
  S.leave = () => {
    const n = 'd' + (++seq), sack = '<path d="M104 78 34 20" ' + st(4.4, '#8a5a34') + '/><path d="M34 22c-16 4-24 16-19 27 5 10 24 11 31 1 6-9 1-22-12-28Z" fill="' + RED + '"/><g fill="#f3d9c9"><circle cx="24" cy="40" r="2.400"/><circle cx="36" cy="36" r="2.400"/><circle cx="33" cy="49" r="2.400"/></g><path d="M34 22c-7-1-11-6-9-10 5-1 9 3 9 10Zm0 0c1-7 5-11 10-10 2 5-3 9-10 10Z" fill="#9c2f24"/>';
    return wrap('leave', svg('<defs>' + lin('p2D' + n, '#fff3cf', '#f7d98d') + '</defs><path d="M10 172h180" ' + st(3, '#d8cbb6') + '/>' +
      '<rect x="122" y="42" width="58" height="130" rx="5" fill="#7a4e2e"/><rect x="128" y="48" width="46" height="124" rx="2" fill="url(#p2D' + n + ')"/><path d="M174 48 194 38V182L174 172Z" fill="#b98455"/><path d="M178.500 60l10.500-4.500v42l-10.500 1.500ZM178.500 112l10.500.8v44l-10.500-6.300Z" fill="#a06f43"/><circle cx="179" cy="106" r="2.600" fill="#f0c95c"/>' +
      g('', g('translate(-6 81) scale(.78)', g('', walk('calm', sack), 'p2-bob p2-run')), 'p2-go')));
  };
  // 结束：举着终点旗
  S.end = () => {
    let sq = ''; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if ((r + c) % 2 === 0) sq += '<rect x="' + (155 + c * 8.6) + '" y="' + (14 + r * 8) + '" width="8.600" height="8" fill="#33261f"/>';
    return wrap('end', svg(shadow(82, 60) + g('translate(-20 0)', sit('happy', { arms: arm(REST) })) + '<path d="M153 172V12" ' + st(5, '#8a5a34') + '/>' + g('', '<rect x="155" y="14" width="43" height="32" fill="' + CREAM + '"/>' + sq + '<rect x="155" y="14" width="43" height="32" fill="none" stroke="' + L + '" stroke-width="2"/>', 'gz-cf-cloth') + g('translate(-20 0)', arm([137, 119, 164, 124, 172, 100])) + star(18, 40, 8, 0) + star(26, 104, 5, 2)));
  };
  /* ── 小卡 ── */
  S.invite = () => wrap('invite', svg(shadow() + sit('happy', { front: '<rect x="54" y="108" width="92" height="60" rx="7" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.600"/><path d="M57 165 90 138M143 165 110 138" ' + st(2, '#d9c7ae') + '/><path d="M56 111.500 95 143q5 4 10 0L144 111.500" fill="#fbf1df" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/>' + g('translate(100 142)', g('', '<circle r="11.500" fill="' + RED + '"/><path transform="translate(0 .5) scale(.66)" d="' + HEART + '" fill="' + CREAM + '"/>', 'p2-beat')), arms: both([60, 119, 40, 132, 56, 143]) }) + TW()));
  // 空排行榜：领奖台空着，猪坐在第一名的台子上纳闷
  S.rank0 = () => {
    const step = (x, y, n, a, b) => '<path d="M' + x + ' ' + (y + 5) + 'a5 5 0 0 1 5-5h46a5 5 0 0 1 5 5V172h-56Z" fill="' + a + '"/><path d="M' + x + ' ' + (y + 5) + 'a5 5 0 0 1 5-5h46a5 5 0 0 1 5 5v3h-56Z" fill="' + b + '"/><text x="' + (x + 28) + '" y="' + (y + (n === 3 ? 22 : 27)) + '" text-anchor="middle" font-size="21" font-weight="700" fill="' + CREAM + '" font-family="GZ Num, Georgia, serif">' + n + '</text>';
    return wrap('rank0', svg('<ellipse cx="100" cy="174" rx="92" ry="5" fill="#1d1b18" opacity=".1"/>' + step(16, 134, 2, '#b9b2a6', '#d3cdc2') + step(128, 140, 3, '#c79a72', '#dcb794') + step(72, 120, 1, '#d9ae4e', '#f0d68c') +
      g('translate(31 5) scale(.69)', sit('hmm')) + g('translate(162 40)', g('', '<path d="M-8-8a8 8 0 1 1 11.500 7.200C.8.500 0 2 0 4.800" ' + st(4.6, RED) + '/><circle cy="12.500" r="3" fill="' + RED + '"/>', 'p2-q'))));
  };
  /* 分数清零：猪举着记分牌，牌上的数一翻变 0（牌子和数字还是 .gzv-board 那套，夹在两层画中间）；通过 = 笑，没通过 = 发愁 */
  S.reset = (board, ok, no) => wrap('reset' + (ok ? ' is-done' : no ? ' is-fail' : ''), svg(shadow() + sit(ok ? 'happy' : no ? 'sad' : 'calm', { arms: '' })) + board +
    svg(both([60, 116, 34, 124, 43, 142]) + (ok || no ? '' : g('translate(158 112)', '<circle r="13" fill="' + RED + '" stroke="' + CREAM + '" stroke-width="3"/><g class="p2-spin2"><path d="M5.800-3.300A6.600 6.600 0 1 0 6.600 1" ' + st(2.6, CREAM) + '/><path d="M7.300-7.500v5.200H2.200" ' + st(2.6, CREAM) + '/></g>')), 'p2-over'));

  /* ── 提示弹窗 ── */
  const tip = {
    // 网络：一手插头、一手插座，接不上
    net: () => shadow(82) + left(sit('sad', { front: '<path d="M60 142C40 146 44 168 22 166" ' + st(4, L) + '/><path d="M140 142C158 146 158 166 176 164" ' + st(4, L) + '/>' + g('translate(78 141)', '<path d="M14-5h8M14 5h8" ' + st(3.6, '#b9a88f') + '/><path d="M-8-10H8a6 6 0 0 1 6 6V4a6 6 0 0 1-6 6H-8Z" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/>') + g('translate(122 141)', '<path d="M8-11H-5a6 6 0 0 0-6 6V5a6 6 0 0 0 6 6H8Z" fill="' + RED + '" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/><path d="M-6.500-4.500h5M-6.500 4.500h5" ' + st(3, '#6f1f17') + '/>'), arms: both([62, 119, 40, 132, 66, 143]) })) +
      g('translate(166 50)', '<g class="gz-tip-sig" ' + st(5.4, L) + '><path d="M-7.500-7a11 11 0 0 1 15 0"/><path d="M-15-15a22 22 0 0 1 30 0"/><path d="M-22.500-23a33 33 0 0 1 45 0"/></g><circle cy="2.500" r="4" fill="' + L + '"/>' + cross(17, 3)),
    clock: () => shadow() + sit('calm', { front: g('translate(100 141)', '<path d="M-18 27-24 34M18 27 24 34" ' + st(5, L) + '/><path d="M-30-17a13 13 0 0 1 17-14ZM30-17a13 13 0 0 0-17-14Z" fill="#e7b84a" stroke="' + L + '" stroke-width="2.400" stroke-linejoin="round"/><circle r="31" fill="' + RED + '" stroke="' + L + '" stroke-width="2.600"/><circle r="23.500" fill="' + CREAM + '"/><path d="M0-19.500v3.500M0 19.500v-3.500M-19.500 0h3.500M19.500 0h-3.500" ' + st(2.4, '#b9a88f') + '/><path d="M0 0V-12" ' + st(3.4) + '/><g class="gz-tip-hand"><path d="M0 0H13" ' + st(2.6, RED) + '/></g><circle r="2.800" fill="' + L + '"/>'), arms: both([61, 119, 40, 134, 66, 146]) }),
    // 观战：举着望远镜看
    eye: () => shadow() + sit('calm', { front: g('translate(100 57)', '<path d="M-10-4h20v9h-20Z" fill="#4a3a30"/>' + [-19, 19].map((x) => g('translate(' + x + ' 0)', '<circle r="17.500" fill="#4a3a30"/><circle r="17.500" fill="none" stroke="#6b5546" stroke-width="1.600"/><circle r="12.500" fill="#8fc4dc"/><path d="M-8.500-6a10.500 10.500 0 0 1 8-4.600" ' + st(3, '#e8f6fb') + '/>' + g('', '<circle cx="3" cy="3" r="4.600" fill="#33201f"/><circle cx="4.600" cy="1.400" r="1.500" fill="#fff"/>', 'gz-tip-look p2-look'))).join('')), arms: both([60, 121, 28, 112, 65, 66]) }),
    say: () => shadow(82) + left(sit('talk', { arms: arm(REST) + arm([137, 119, 165, 124, 166, 98]) })) + bubble(170, 42),
    mute: () => shadow(82) + left(sit('mute')) + bubble(168, 42, 1),
    book: () => shadow() + sit('read', { front: '<path d="M100 122C88 113 70 111 54 114v46c16-3 34-1 46 7 12-8 30-10 46-7v-46c-16-3-34-1-46 8Z" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.400" stroke-linejoin="round"/><path d="M100 128C88 119 68 117 50 120v46c18-3 38-1 50 7 12-8 32-10 50-7v-46c-18-3-38-1-50 8Z" fill="' + RED + '" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/><path d="M100 128v45" ' + st(3.4, '#8a281e') + '/><path transform="translate(75 145) rotate(3) scale(1.05)" d="' + SPADE + '" fill="#f3d9a0"/><path transform="translate(125 145) rotate(-3) scale(1.05)" d="' + HEART + '" fill="#f3d9a0"/>', arms: both([60, 119, 36, 130, 50, 146]) }),
  };
  S.tip = (k) => (tip[k] ? wrap('tip gz-tip-art', svg(tip[k]())) : '');

  /* ── 抱着东西的 ── */
  const hug = (front, extra, o) => svg(shadow() + '<g class="gzart-hug">' + sit('happy', Object.assign({ front, arms: both(HUG) }, o)) + '</g>' + (extra == null ? TW() : extra));
  S.sign = (vcoin) => hug(vcoin || coin(66, 105, 68));
  S.redeem = () => hug(g('', coin(66, 105, 68), 'gzrd-big'), [[4, 140, 34], [28, 153, 24], [164, 144, 30], [149, 157, 20]].map((c, i) => '<g class="gzrd-c" style="--i:' + i + '">' + coin(...c) + '</g>').join('') + TW());
  // 进度回来了：抱着自己那一手牌。三张牌同一个牌面，只是转了角度（用户 12-22）
  S.save = (cls) => {
    const card = (r, s) => g('rotate(' + r + ' 100 196)', '<rect x="79" y="104" width="42" height="58" rx="6.500" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.200"/>' + g('translate(100 126)', s));
    return svg(shadow() + '<g class="gzart-hug">' + sit('happy', { front: both([60, 121, 36, 142, 74, 160]) + card(-31, '<path transform="scale(1.15)" d="' + HEART + '" fill="' + RED + '"/>') + card(31, '<path d="M0-12.400 9.400 0 0 12.400-9.400 0Z" fill="' + RED + '"/>') + card(0, '<path transform="scale(1.15)" d="' + SPADE + '" fill="#2a1f24"/>'), arms: hoof(76, 163, -38, 1) + hoof(124, 163, 38, 1) }) + '</g>' + check(164, 116, 15) + TW(), cls);
  };
  // 设好密码：抱着金锁，锁孔 = 猪鼻子
  S.lock = () => {
    const arch = (c, w) => '<path d="M85 130V121a15 15 0 0 1 30 0v9" ' + st(w, c) + '/>';
    return svg(shadow() + sit('happy', { front: '<g class="gzid-shackle">' + arch(GOLD_D, 10.5) + arch('#f3dc98', 6) + '</g><g class="gzid-body"><rect x="62" y="125" width="76" height="46" rx="12" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.600"/><path d="M71 132h58" ' + st(3, '#f7e2a6') + '/><ellipse cx="100" cy="150" rx="15.500" ry="10.500" fill="#d6a443" stroke="' + GOLD_D + '" stroke-width="1.800"/><g fill="#7c5a1c"><ellipse cx="94.200" cy="150" rx="2.600" ry="4"/><ellipse cx="105.800" cy="150" rx="2.600" ry="4"/></g></g>', arms: both([61, 119, 41, 133, 64, 147]) }) +
      check(163, 104, 15) + '<g class="gzrd-big">' + coin(2, 142, 32) + '</g>' + coin(26, 155, 22) + TW(), 'gzid-ok-pw');
  };
  // 登录 / 接着玩：举着一把大金钥匙，钥匙柄 = 猪鼻子
  S.login = () => wrap('login', svg(shadow(82, 60) + g('translate(-20 0)', sit('happy', { arms: arm(REST) })) +
    g('translate(164 7)', '<path d="M-5.500 62h11v76h13v10.500h-7v8.500h7v11H-5.500Z" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.600" stroke-linejoin="round"/><path d="M-1.500 66v98" ' + st(2.4, '#f7e2a6') + '/><ellipse cy="43" rx="27" ry="23" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.800"/><path d="M-20 37a21 16 0 0 1 16-11" ' + st(3, '#f7e2a6') + '/><g fill="' + CREAM + '" stroke="' + GOLD_D + '" stroke-width="2.200"><ellipse cx="-8.500" cy="44" rx="4.600" ry="7.400"/><ellipse cx="8.500" cy="44" rx="4.600" ry="7.400"/></g>') +
    g('translate(-20 0)', arm([137, 119, 168, 126, 182, 110])) + star(18, 40, 8, 0) + star(24, 102, 5, 2)));

  /* ── 救济粮：没领 = 扒着空碗发愁掉泪；领到 = 碗里一堆猪币、笑。drop = 刚领到，猪币一枚枚落进碗里。
   * 图层：猪 → 碗口 → 蹄子（扒在碗的内沿，用户 12-12）→ 猪币 → 碗身前半 ── */
  const PILE = [[60, 104, 27], [113, 104, 27], [86, 99, 28], [71, 110, 25], [104, 110, 25]];
  S.relief = (full, drop) => {
    const n = 'r' + (++seq), hd = (m) => headAt(head(m), 100, 56, .88);
    const sad = g('', hd('sad') + '<path class="gzart-tear" d="M76 62q-4 6-4 9a4 4 0 0 0 8 0q0-3-4-9Z" fill="#7fb6e0"/>', 'gzart-sigh' + (drop ? ' gzart-was' : '')), happy = g('', hd('happy'), 'gzad-head' + (drop ? ' gzart-now' : ''));
    return svg('<defs>' + rad('p2R' + n, .4, .2, .95, '#d65a4b', RED, '#8e2a20') + '</defs><ellipse cx="100" cy="177" rx="58" ry="6" fill="#1d1b18" opacity=".1"/>' +
      g('translate(0 -7)', sit('', { feet: false, heads: g('translate(0 7)', drop ? sad + happy : full ? happy : sad), arms: '' })) +
      '<path d="M78 166h44l4 10H74Z" fill="#8e2a20"/><ellipse cx="100" cy="121" rx="63" ry="12" fill="#f6e8cf" stroke="#7a2018" stroke-width="2.600"/><ellipse cx="100" cy="123.500" rx="55" ry="8.500" fill="#e2cfae"/>' + both([57, 108, 50, 116, 74, 122], 15) +
      (full ? PILE.map(([x, y, w], i) => '<g' + (drop ? ' class="gzart-drop" style="--i:' + i + '"' : '') + '>' + coin(x, y, w) + '</g>').join('') : '') +
      '<path d="M37 121C39 153 62 171 100 171S161 153 163 121C159 129.500 133 133 100 133S41 129.500 37 121Z" fill="url(#p2R' + n + ')" stroke="#7a2018" stroke-width="2.600" stroke-linejoin="round"/>' +
      '<path d="M43 134c14 6 36 8 57 8s43-2 57-8" ' + st(3, '#f3d9a0') + '/>' + g('translate(100 156)', '<ellipse rx="12" ry="8" fill="#f3d9a0"/><g fill="' + RED + '"><ellipse cx="-4.300" rx="2" ry="3.200"/><ellipse cx="4.300" rx="2" ry="3.200"/></g>') + '<path d="M50 142c3 7 7 12 13 16" ' + st(3.4, '#e98c7e') + '/>' +
      (full ? g('', TW(), drop ? 'gzart-now' : '') : ''));
  };

  /* ── 广告位招租：趴在牌子后面，点它瞪你一眼（220×210 格） ── */
  S.ad = () => {
    const hd = (m) => headAt(head(m), 110, 72, .94);
    return svg('<ellipse cx="110" cy="200" rx="78" ry="7" fill="#1d1b18" opacity=".1"/>' + g('', g('translate(10 12)', sit('', { feet: false, heads: g('translate(-10 -12)', g('', hd('happy'), 'gzad-calm') + g('', hd('mad'), 'gzad-mad')), arms: '' })), 'gzad-head') +
      '<g class="gzad-board"><path d="M52 190v10M168 190v10" ' + st(7, '#8a5a34') + '/><rect x="18" y="112" width="184" height="82" rx="14" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.800"/><rect x="26" y="120" width="168" height="66" rx="9" fill="none" stroke="' + RED + '" stroke-width="1.600" stroke-dasharray="5 4"/>' +
      '<text x="110" y="158" text-anchor="middle" font-family="GZ Serif, serif" font-weight="700" font-size="27" fill="#1d1b18" letter-spacing="2">广告位招租</text><text x="110" y="177" text-anchor="middle" font-family="GZ Serif, serif" font-size="12" fill="#8a6a35" letter-spacing="1">有意者请找猪老板</text>' +
      mir(arm([74, 105, 61, 105, 59, 121], 15), 220) + arm([74, 105, 61, 105, 59, 121], 15) + '</g>' + star(24, 40, 9, 0) + star(198, 30, 7, 1) + star(206, 74, 5, 2) + star(12, 80, 5, 3), '', '0 0 220 210');
  };

  /* ── 趴着的（暂停打盹 / 退出账号舍不得）：身子、腿、尾巴照用户 12-11 定的那只，换头、加体积（200×170 格） ── */
  function lie(shut, open, headCls, z, extra) {
    const n = 'n' + (++seq);
    const lg = (x, far) => g('translate(' + x + ' 0)', '<path d="M-8.500 128v20a8.500 7 0 0 0 17 0v-20Z" fill="' + (far ? '#df879b' : '#f2a3b2') + '"/><path d="M-8.500 144.500v3.500a8.500 7 0 0 0 17 0v-3.500Z" fill="' + (far ? '#a04a61' : HOOF) + '"/><path d="M0 147v6.500" stroke="' + CLEFT + '" stroke-width="1.500" stroke-linecap="round"/>');
    return '<defs>' + rad('p2L' + n, .55, .25, .85, '#fcccd5', '#f4a9b7', '#df8297') + '<clipPath id="p2M' + n + '"><ellipse cx="113" cy="116" rx="59" ry="33"/></clipPath></defs><ellipse cx="112" cy="155" rx="70" ry="6" fill="#1d1b18" opacity=".1"/>' + lg(136, 1) + lg(76, 1) + lg(152, 0) + lg(94, 0) +
      '<path d="M167 106c8-1 13-6 11.500-11-1.500-4.500-7-5-8.500-1.500-1.500 3.500 1.500 6.500 6 5" ' + st(3.8, RIM) + '/>' +
      g('', '<ellipse cx="113" cy="116" rx="59" ry="33" fill="url(#p2L' + n + ')"/><ellipse cx="130" cy="95" rx="24" ry="6.500" fill="#fff" opacity=".28" transform="rotate(8 130 95)"/>', 'gz-nap-body') +
      '<g clip-path="url(#p2M' + n + ')"><ellipse cx="80" cy="114" rx="47" ry="33" fill="#c9627a" opacity=".2"/></g>' + g('translate(12 40) scale(.82)', g('', head(shut), 'gz-nap-shut') + g('', head(open), 'gz-nap-open') + (extra || ''), headCls) + (z || '');
  }
  S.nap = () => {
    const z = '<path d="M0 0h9L0 11h9" fill="none" stroke="#3d5878" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>';
    return '<svg class="p2" viewBox="0 0 200 170" aria-hidden="true">' + lie('sleep', 'mad', 'gz-nap-head', '<g class="gz-nap-z" transform="translate(132 48)">' + [0, 1, 2].map((k) => '<g style="--i:' + k + '">' + z + '</g>').join('') + '</g>') + '</svg>';
  };
  S.bye = () => '<svg class="p2" viewBox="0 44 200 120" aria-hidden="true">' + lie('sad', 'mad', 'gzac-bye-head', '', '<path class="gzac-tear" d="M44 72c-3 5-4.500 8-4.500 10a4.500 4.500 0 0 0 9 0c0-2-1.500-5-4.500-10Z" fill="#9fd3f2" stroke="#5b9cc4" stroke-width="1.200"/>') + '</svg>';

  /* ── 学完教程：歪戴学士帽、抱着毕业证 ── */
  S.cap = () => {
    const hat = g('translate(95 21) rotate(14) scale(.74)', g('', '<path d="M-26 2v13q26 12 52 0V2Z" fill="#2b2722"/><path d="M0-19 50-1 0 17-50-1Z" fill="#3a332b"/><path d="M0-19 50-1 0 3-50-1Z" fill="#544a3e" opacity=".6"/><g class="p2-tassel"><path d="M0-1 38 5V27" ' + st(2.8, '#d8b25a') + '/><path d="M34 25h8l2.500 13h-13Z" fill="#d8b25a"/></g><circle cy="-1" r="3.600" fill="#d8b25a"/>', 'gz-cap-hat'));
    return svg(shadow() + '<g class="gz-cap-pig">' + sit('happy', { hat, front: g('translate(100 143) rotate(-7)', '<rect x="-42" y="-11" width="84" height="22" rx="9" fill="#fbf1df" stroke="#a98a5c" stroke-width="2.200"/><ellipse cx="42" rx="5.500" ry="11" fill="#efe0c4" stroke="#a98a5c" stroke-width="2.200"/><path d="M42-4.500a2.600 4.500 0 1 1-.1 0" ' + st(1.6, '#a98a5c') + '/><path d="M-6-11.500H6V11.500H-6Z" fill="' + RED + '"/><path d="M0 2-9 21-2.500 17.500 0 23.500 2.500 17.500 9 21Z" fill="#9c2f24"/><circle r="8" fill="' + RED + '" stroke="#9c2f24" stroke-width="1.600"/><circle r="3.600" fill="#f3d9a0"/>'), arms: both([61, 119, 40, 133, 64, 146]) }) + '</g>' + TW('gz-cap-star', '#d6b06a'));
  };

  const css = document.createElement('style');
  css.textContent = `
.p2-art { position: relative; width: 164px; margin: 0 auto 4px; }
.p2-art svg { display: block; width: 100%; height: auto; overflow: visible; }
.p2-art.is-tip { width: 164px; margin: 0 auto 4px; }
.p2-bl { transform-box: fill-box; transform-origin: 50% 50%; animation: p2-blink 4.2s infinite; }
@keyframes p2-blink { 0%, 93%, 100% { transform: none; } 96% { transform: scaleY(.08); } }
.p2-ear { transform-box: fill-box; transform-origin: 90% 90%; animation: p2-ear 4.2s ease-in-out infinite; }
@keyframes p2-ear { 0%, 60%, 72%, 100% { transform: none; } 64% { transform: rotate(-7deg); } 68% { transform: rotate(3deg); } }
.p2-art .p2-head { animation: p2-nod 3s ease-in-out infinite; }
@keyframes p2-nod { 0%, 100% { transform: none; } 50% { transform: translateY(1.6px); } }
.p2-spin { transform-box: view-box; transform-origin: 100px 93px; animation: p2-spin 5s linear infinite; }
.p2-spin2 { animation: p2-spin 2.2s linear infinite; }
@keyframes p2-spin { to { transform: rotate(360deg); } }
.p2-bob { animation: p2-bob .24s ease-in-out infinite alternate; }
@keyframes p2-bob { from { transform: none; } to { transform: translateY(-3px); } }
.p2-la, .p2-lb { transform-box: fill-box; transform-origin: 50% 10%; }
.p2-run .p2-la { animation: p2-leg .24s ease-in-out infinite alternate; }
.p2-run .p2-lb { animation: p2-leg .24s ease-in-out infinite alternate-reverse; }
@keyframes p2-leg { from { transform: rotate(-20deg); } to { transform: rotate(20deg); } }
.p2-tail { transform-box: fill-box; transform-origin: 100% 80%; animation: p2-tail .5s ease-in-out infinite alternate; }
@keyframes p2-tail { from { transform: rotate(-10deg); } to { transform: rotate(12deg); } }
.p2-go { animation: p2-go 3.4s ease-in-out infinite; }
@keyframes p2-go { 0% { transform: translateX(-10px); opacity: 0; } 12% { opacity: 1; } 68% { transform: translateX(40px); opacity: 1; } 86%, 100% { transform: translateX(58px); opacity: 0; } }
.p2-beat { animation: p2-beat 1.4s ease-in-out infinite; }
@keyframes p2-beat { 0%, 60%, 100% { transform: none; } 15%, 40% { transform: scale(1.14); } 28% { transform: scale(1.02); } }
.p2-q { animation: p2-q 2.4s ease-in-out infinite; }
@keyframes p2-q { 0%, 100% { transform: translateY(2px) rotate(-6deg); } 50% { transform: translateY(-3px) rotate(8deg); } }
.p2-dots circle { animation: p2-dot 1.5s ease-in-out infinite; }
.p2-dots circle:nth-child(2) { animation-delay: .2s; } .p2-dots circle:nth-child(3) { animation-delay: .4s; }
@keyframes p2-dot { 0%, 60%, 100% { opacity: .35; } 30% { opacity: 1; } }
.p2 .p2-look { animation-name: p2-look; }
@keyframes p2-look { 0%, 30%, 100% { transform: none; } 45%, 60% { transform: translateX(-6px); } 75%, 90% { transform: translateX(1px); } }
.p2-tassel { animation: p2-tas 1.8s ease-in-out 1s infinite; }
@keyframes p2-tas { 0%, 100% { transform: none; } 50% { transform: rotate(-6deg); } }
.p2-art .p2-over { position: absolute; inset: 0; }
.p2-art.is-reset .gzv-board { left: 21%; top: 61%; width: 58%; height: 30%; box-sizing: border-box; border: 2.4px solid ${L}; border-radius: 9px; box-shadow: inset 0 0 0 3px #fffdf8, inset 0 0 0 4px rgba(201, 169, 110, .8); }
.p2-art.is-reset .gzv-board span { font-size: 25px; }
.p2-art.is-reset .gzv-board .gzv-b-a.is-l5 { font-size: 21px; } .p2-art.is-reset .gzv-board .gzv-b-a.is-l6 { font-size: 18px; }
.gz-netcard .p2-art { width: 128px; margin: 0 auto 2px; }
.gzac-m .p2-art { width: 150px; }
.gzac-bye svg.p2 { width: 172px; margin-left: -11px; }
.gzart-svg.gzpg-dlg.p2 { width: 160px; }
@media (max-height: 460px) { .p2-art, .p2-art.is-tip { width: 112px; } .gz-netcard .p2-art { width: 84px; } .p2-art.is-reset .gzv-board { border-width: 2px; } .p2-art.is-reset .gzv-board span { font-size: 17px; } .p2-art.is-reset .gzv-board .gzv-b-a.is-l5 { font-size: 14px; } .p2-art.is-reset .gzv-board .gzv-b-a.is-l6 { font-size: 12px; } .gzart-svg.gzpg-dlg.p2 { width: 120px; } }
@media (prefers-reduced-motion: reduce) { .p2-art *, .p2 *, .p2-head { animation: none !important; } }`;
  document.head.appendChild(css);

  PG.save = S.save; PG.lock = S.lock;   // 「进度回来了」「已设置密码」直接换成新画
  PG.scene = S; PG.head2 = head; PG.MOODS2 = Object.keys(FACE);
})(window);
