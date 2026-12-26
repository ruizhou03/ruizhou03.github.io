/* 拱猪 · 扁平猪（2026-12-24 用户说全部上线：默认，?gzpp=0 回旧）
 *
 * 用户 2026-12-24：整个游戏是 2D 的，猪却画出立体感，所以看着违和；猪的形象所有地方都往 2D 扁平靠，羊就是好榜样。
 * 画法照羊（gongzhu.js ART.sheep）：纯色块 + 一圈同色系的描边，五官简单；不要渐变、高光、明暗、投影。
 * 还是那只猪：圆耳、小红角、额头黑桃、一颗小獠牙。坏脸（mad）给 ♠Q / 牌桌 / 「点一下瞪你一眼」；弹窗里用点点眼。
 *
 * 用法：加载了这份文件就有 GongzhuPig.scene（弹窗插画）、GongzhuPig.flat（大脸 head / 牌面 table / 小全身 body），各处先问它要，没有就用旧图。 */
(function (root) {
  'use strict';
  const PG = root.GongzhuPig;
  if (!PG) return;
  let seq = 0;
  const f = (n) => +(+n).toFixed(2);
  const L = '#4a2a28', RED = '#b4392c', CREAM = '#fffdf8', GOLD = '#e9c66e', GOLD_D = '#a9802f';
  // 猪的颜色只有这几个。写成变量：结算页的印章猪会换成一套印章色（gongzhu.css .gz-seal-in）
  const v = (k, c) => 'var(--pg-' + k + ',' + c + ')';
  const SKIN = '#f7b9c4', LINE = '#c47a8b', EARIN = '#e592a3', SNOUT = '#ee97a8', NOSE = '#9a4058', CHEEK = '#ef8d9f', HOOF = '#a9566b', BELLY = '#fbd3da', INK = '#3a2420';
  const SPADE = 'M0-11C4.6-6.4 9.2-3.2 9.2 1c0 3.100-2.900 4.700-5.500 3.500-.9-.45-1.700-1.200-2.200-2.200L2.700 7.400h-5.400L-1.500 2.300c-.5 1-1.300 1.750-2.200 2.200C-6.300 5.700-9.200 4.100-9.200 1c0-4.200 4.600-7.400 9.200-12Z';
  const HEART = 'M0 9C-8 3-9.500-1-9.500-4A4.900 4.900 0 0 1 0-5.600 4.900 4.900 0 0 1 9.500-4C9.500-1 8 3 0 9Z';
  const g = (t, h, cls) => '<g' + (cls ? ' class="' + cls + '"' : '') + (t ? ' transform="' + t + '"' : '') + '>' + h + '</g>';
  const st = (w, c) => 'fill="none" stroke="' + (c || L) + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"';
  /* ───── 脸：140×122 格，和旧的大脸同一格 ───── */
  const ink = (w) => 'style="stroke:' + v('line', INK) + '" fill="none" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"';
  const eye = (x, y) => g('', '<ellipse cx="' + x + '" cy="' + y + '" rx="5.400" ry="6.400" fill="' + INK + '"/>', 'p2-bl');
  const FANG = '<path d="M75.500 103.500l2.700 6.300 3.300-7.800Z" fill="#fffaf3"/>';
  const SMILE = FANG + '<path d="M60 102q11 6.500 22-.8" ' + ink(3) + '/>';
  const OPEN = '<path d="M56 100.500q14 5 28 0-1 13.500-14 13.500t-14-13.500Z" fill="#8a2f45"/><path d="M62 111q8-5 16 0-3 3-8 3t-8-3Z" fill="#ef8d9f"/><path d="M76 102.200l3 6 3.600-7.200Z" fill="#fffaf3"/>';
  const plaster = (r) => '<g transform="rotate(' + r + ' 70 105)"><rect x="57" y="101.200" width="26" height="7.600" rx="3.800" fill="#fbe9cf" stroke="#c9a57a" stroke-width="1.6"/></g>';
  const DOTS = eye(50, 66) + eye(90, 66);
  const brow = (d) => '<path d="' + d + '" ' + ink(3.2) + '/>';
  const FACE = {
    calm: [DOTS, SMILE],
    happy: ['<path d="M42 68q8-10 16 0M82 68q8-10 16 0" ' + ink(4) + '/>', OPEN],
    sad: [brow('M42 53.500q6-1 11.500-5.500M98 53.500q-6-1-11.500-5.500') + DOTS, '<path d="M62 107q8-6 16 0" ' + ink(3) + '/>'],
    // 可怜巴巴：眼睛水汪汪的、嘴往下撇（救济粮那只扒着碗的）
    beg: [brow('M39 53q6.500-1.500 12-6.500M101 53q-6.500-1.500-12-6.500') + [49, 91].map((x) => g('', '<ellipse cx="' + x + '" cy="67" rx="7.600" ry="8.800" fill="' + INK + '"/><circle cx="' + (x - 2.6) + '" cy="63.400" r="2.900" fill="#fff"/><circle cx="' + (x + 2.8) + '" cy="70.600" r="1.500" fill="#fff"/>', 'p2-bl')).join(''), '<path d="M61.500 107.500q8.500-7.500 17 0" ' + ink(3) + '/>'],
    sleep: ['<path d="M42 64q8 8 16 0M82 64q8 8 16 0" ' + ink(4) + '/>', '<path d="M64 103q6 4 12 0" ' + ink(3) + '/>'],
    hmm: [eye(52, 64) + eye(92, 64) + brow('M42 52.500q6-1.500 13 .5M85 47q7-5 13 .5'), '<path d="M61 104.500q4.500-4 9-.8t9-1.200" ' + ink(3) + '/>'],
    talk: [DOTS, '<ellipse cx="70" cy="106" rx="6" ry="6" fill="#8a2f45"/>'],
    mute: [DOTS + brow('M42 53.500q6-1 11.500-4.500M98 53.500q-6-1-11.500-4.500'), plaster(28) + plaster(-28)],
    // 看书：眼皮垂下来往下看 + 圆眼镜
    read: ['<g fill="#fffdf8" stroke="#8a5a34" stroke-width="3"><circle cx="50" cy="65" r="13"/><circle cx="90" cy="65" r="13"/></g><path d="M63 62.500q7-4 14 0" fill="none" stroke="#8a5a34" stroke-width="3"/><path d="M43.500 65q6.500 5.500 13 0M83.500 65q6.500 5.500 13 0" ' + ink(3.6) + '/>', SMILE],
    // ♠Q 那张坏脸。眉毛这条 path 的开头（M38 47）和鼻子的 cx / cy，封面动画靠它们找，别改
    mad: ['<g fill="#fff"><ellipse cx="51" cy="64" rx="9.500" ry="7.400"/><ellipse cx="89" cy="64" rx="9.500" ry="7.400"/></g><g style="fill:' + v('eye', RED) + '"><circle cx="53.500" cy="65" r="4.400"/><circle cx="86.500" cy="65" r="4.400"/></g><path d="M38 47 61 57M102 47 79 57" ' + ink(5.4) + '/>',
      '<path d="M78.500 105l3.800 7.600 3.700-10.400Z" fill="#fffaf3"/><path d="M52 103q20 9.500 37-4.500" ' + ink(3.6) + '/>'],
  };
  const mir = (h, w) => '<g transform="translate(' + (w || 140) + ' 0) scale(-1 1)">' + h + '</g>';
  const EAR = 'M22 54C8 47 2.500 32 10 23.500 19 14.500 37 21 44 34.500Z', SKULL = 'M70 23C101 23 122 44 124 70.500 125.500 98 101 117.500 70 117.500S14.500 98 16 70.500C18 44 39 23 70 23Z';
  const HORN = '<path d="M46 32.500C41 24.500 41.500 15 49.500 10c-1.200 8 1.800 13.500 8.800 16.200C56 31.500 51 34.500 46 32.500Z" style="fill:' + v('horn', RED) + '"/>';
  const rimS = 'style="fill:' + v('rim', LINE) + ';stroke:' + v('rim', LINE) + '" stroke-width="5" stroke-linejoin="round"', skinS = 'style="fill:' + v('skin', SKIN) + '"';
  // 和羊一样两层：先把整个外形描一圈，再整块填色，所以耳朵和脸之间没有线。hat = 压在右边角上的帽子
  function head(mood, hat) {
    const F = FACE[mood] || FACE.calm, rim = '<path d="' + EAR + '" ' + rimS + '/>', ear = g('', '<path d="' + EAR + '" ' + skinS + '/><path d="M24.500 48C15 42.500 11.500 33 16 28.500 21.500 23.500 32 27.500 38 35.500 32 38.500 27.500 42.500 24.500 48Z" style="fill:' + v('ear-in', EARIN) + '"/>');
    return rim + mir(rim) + '<path d="' + SKULL + '" ' + rimS + '/><path d="' + SKULL + '" ' + skinS + '/>' + ear + mir(ear) +
      HORN + (hat ? '' : mir(HORN)) + '<path transform="translate(70 39) scale(.86)" d="' + SPADE + '" style="fill:' + v('spade', '#2a1f24') + '"/>' +
      '<g style="fill:' + v('cheek', CHEEK) + '"><ellipse cx="33" cy="85" rx="9" ry="5.800"/><ellipse cx="107" cy="85" rx="9" ry="5.800"/></g>' + F[0] +
      '<ellipse cx="70" cy="84" rx="20" ry="13" style="fill:' + v('snout', SNOUT) + '"/><ellipse cx="62.800" cy="84.500" rx="3.200" ry="4.800" style="fill:' + v('nose', NOSE) + '"/><ellipse cx="77.200" cy="84.500" rx="3.200" ry="4.800" style="fill:' + v('nose', NOSE) + '"/>' + F[1] + (hat || '');
  }

  /* ───── 正面坐着的身子：200×186 格 ───── */
  const RIMW = 2.2;   // 身子各块的描边（和缩小以后的头一样粗）
  const hoof = (x, y, r, k) => g('translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(r) + ') scale(' + f(k) + ')', '<path d="M-9.500-3Q0-6.500 9.500-3C10.500 6 6.500 10 0 10S-10.500 6-9.500-3Z" fill="' + HOOF + '"/>');
  // 胳膊：肩膀 → 弯 → 手。一根描了边的粗线；描边在肩头是齐头的（不封口），里面的粉是圆头，所以和身子连成一块、中间没有线
  function arm(a, w) {
    const [x0, y0, cx, cy, x1, y1] = a, fold = (cx - x0) * (cx - x1) > 0, t = (p, c, k) => f(p + (c - p) * k); w = w || 15;
    const d = 'M' + x0 + ' ' + y0 + 'C' + (fold ? f(cx) + ' ' + t(y0, cy, .12) + ' ' + f(cx) + ' ' + t(y1, cy, .12) : t(x0, cx, .7) + ' ' + t(y0, cy, .7) + ' ' + t(x1, cx, .7) + ' ' + t(y1, cy, .7)) + ' ' + x1 + ' ' + y1;
    return '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="' + (w + RIMW * 2) + '"/><path d="' + d + '" fill="none" stroke="' + SKIN + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      (fold ? '<circle cx="' + f(x0 + (x0 < cx ? 1 : -1)) + '" cy="' + f(y0 + w / 2 + 1) + '" r="4.600" fill="' + SKIN + '"/>' : '') +   // 胳膊肘里侧那道折线只留弯的一小截
      hoof(x1, y1, Math.atan2(y1 - cy, x1 - cx) * 180 / Math.PI - 90, (w + 4) / 19);
  }
  const both = (a, w) => arm(a, w) + mir(arm(a, w), 200);   // 两边对称；a 写左边那只
  // 弯着的胳膊（垂着、抱东西）：只描外侧，里侧和身子连成一块；手另外画，好让抱着的东西夹在胳膊和手中间
  const limb = (a) => { const [x0, y0, cx, , x1, y1] = a, e = 7.5 + RIMW / 2, d = 'M' + x0 + ' ' + f(y0 - e) + 'C' + f(cx - 11) + ' ' + f(y0 - e + 1) + ' ' + f(cx - 11) + ' ' + f(y1 + e) + ' ' + x1 + ' ' + f(y1 + e); return '<path d="' + d + 'Z" fill="' + SKIN + '"/><path d="' + d + '" ' + st(RIMW, LINE) + '/>'; };
  const hand = (a) => hoof(a[4], a[5], Math.atan2(a[5] - a[3], a[4] - a[2]) * 180 / Math.PI - 90, 1);
  const limbs = (a) => limb(a) + mir(limb(a), 200), hands = (a) => hand(a) + mir(hand(a), 200);
  const REST = [63, 119, 50, 131, 60, 143], HUG = [62, 119, 45, 133, 69, 142];
  const foot = (x, r) => g('translate(' + x + ' 165) rotate(' + r + ')', '<ellipse rx="16" ry="11.500" fill="' + SKIN + '" stroke="' + LINE + '" stroke-width="' + RIMW * 2 + '"/><ellipse rx="16" ry="11.500" fill="' + SKIN + '"/><ellipse cy="2.500" rx="10.500" ry="6.800" fill="' + HOOF + '"/>');
  const shadow = (x, w) => '<ellipse cx="' + (x || 100) + '" cy="177" rx="' + (w || 58) + '" ry="5" fill="#efe7d8"/>';
  const headAt = (h, x, y, k, r) => g('translate(' + x + ' ' + y + ')' + (r ? ' rotate(' + r + ')' : '') + ' scale(' + k + ') translate(-70 -70)', h);
  /* mood 表情；o = { hat, feet: false 不画脚（藏在碗 / 牌子后面）, heads: 自己给的头（两张脸叠着换）, front: 抱着的东西（在胳膊底下）, hold: 抱着的手势（front 夹在胳膊和手中间）, arms: 胳膊（不给 = 垂着；'' = 不画）, grip: 这副胳膊是抓着 front 的（跟着东西走，不跟着身子） }
   * 会动的零件各包一层：p2-b 身子和胳膊（绕着地面压扁、鼓起）、p2-ft 脚、p2-tl 尾巴、p2-head 头（绕着脖子）、p2-fr 抱着的东西 */
  const BODY = 'M100 90C131 90 147.500 114 149 141 150 162 131 172.500 100 172.500S50 162 51 141C52.500 114 69 90 100 90Z';
  function sit(mood, o) {
    o = o || {};
    const legs = o.feet !== false;
    return g('', (legs ? g('', '<path d="M143 156c13 3 22-2 21-9-1-5.500-8.500-5.800-9.300-1-.6 4.300 5 6.500 9.300 4" ' + st(3.6, LINE) + '/>', 'p2-tl') : '') +
      '<path d="' + BODY + '" fill="' + SKIN + '" stroke="' + LINE + '" stroke-width="' + RIMW + '"/><ellipse cx="100" cy="148" rx="27" ry="21" fill="' + BELLY + '"/>', 'p2-b') +
      (legs ? g('', g('', foot(66, 14)) + g('', foot(134, -14)), 'p2-ft') : '') +
      g('', o.heads || headAt(head(mood, o.hat), 100, 63, .88), 'p2-head' + (o.stiff ? ' is-stiff' : '')) +
      (o.hold ? g('', limbs(o.hold), 'p2-b') + g('', (o.front || '') + hands(o.hold), 'p2-fr') : (o.front ? g('', o.front, 'p2-fr') : '') + g('', o.arms == null ? limbs(REST) + hands(REST) : o.arms, o.grip ? 'p2-fr' : 'p2-b'));
  }

  /* ───── 侧着走的：160×126 格（身子在左、脸朝我们） ───── */
  const leg = (x, far, cls) => g('translate(' + x + ' 92)', g('', '<path d="M-7-6v23.500a7 6.500 0 0 0 14 0V-6Z" fill="' + (far ? EARIN : SKIN) + '" stroke="' + LINE + '" stroke-width="2.600"/><path d="M-7 15v2.500a7 6.500 0 0 0 14 0V15Z" fill="' + HOOF + '" stroke="' + HOOF + '" stroke-width="2.600"/>', cls));
  function walk(mood, back) {
    const body = '<ellipse cx="62" cy="76" rx="47" ry="32" fill="' + SKIN + '"';
    return g('', '<path d="M17 70c-8 1-14-4-12.500-10 1.500-5 8.500-4.500 9 0 .3 4-5 6-9.500 3.500" ' + st(4, LINE) + '/>', 'p2-tail') +
      leg(48, 1, 'p2-lb') + leg(92, 1, 'p2-la') + leg(34, 0, 'p2-la') + leg(78, 0, 'p2-lb') + body + ' stroke="' + LINE + '" stroke-width="2.600"/>' + (back || '') + headAt(head(mood), 111, 54, .72);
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
  // 重开：趴在一颗大按钮上往下一按，按钮弹回来、箭头转一圈（2026-12-25 用户先后嫌箭头圈着猪、猪洗牌都不好看）
  S.again = () => {
    const id = 'p2a' + (++seq), dk = '#7a2018', grip = g('translate(2 8)', paw) + g('translate(-2 8)', mir(paw, 200));
    const turn = '<g ' + st(3.9, CREAM) + '><path d="M8.300-6.400A10.500 10.500 0 1 0 7.800 7"/><path d="M8.900-13V-6.400H2.300"/></g>';   // 圆圈右下留一个大缺口：线粗、头是圆的，缺口小了看着像首尾接上（用户 12-25）
    return wrap('again', svg('<defs><clipPath id="' + id + '"><path d="M-40-60H240V168H-40Z"/></clipPath></defs>' + shadow(100, 72) +
      '<g clip-path="url(#' + id + ')">' + g('', sit('', { feet: false, heads: headAt(head('happy'), 100, 56, .92), arms: '' }), 'p2-push') + '</g>' +   // 裁掉底座下面：往下按的时候肚子别从底下露出来
      g('', '<path d="M47 153V141C47 119 70 109 100 109S153 119 153 141V153Z" fill="' + RED + '" stroke="' + dk + '" stroke-width="2.600" stroke-linejoin="round"/><path d="M61 132c4-8 13-13 24-14.500" ' + st(4, '#d9695c') + '/>' + g('translate(100 132)', g('', turn, 'p2-turn')), 'p2-btn') +
      '<path d="M40 150H160a8 8 0 0 1 8 8v9a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-9a8 8 0 0 1 8-8Z" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.600"/><path d="M41 157H159" ' + st(2.4, '#f7e2a6') + '/>' + g('', grip, 'p2-push')));
  };
  // 离开：背着小包袱往门里走
  S.leave = () => {
    const sack = '<path d="M104 78 34 20" ' + st(4.4, '#8a5a34') + '/><path d="M34 22c-16 4-24 16-19 27 5 10 24 11 31 1 6-9 1-22-12-28Z" fill="' + RED + '"/><g fill="#f3d9c9"><circle cx="24" cy="40" r="2.400"/><circle cx="36" cy="36" r="2.400"/><circle cx="33" cy="49" r="2.400"/></g><path d="M34 22c-7-1-11-6-9-10 5-1 9 3 9 10Zm0 0c1-7 5-11 10-10 2 5-3 9-10 10Z" fill="#9c2f24"/>';
    return wrap('leave', svg('<path class="p2-gd" d="M10 172h180" ' + st(3, '#d8cbb6') + '/>' +
      '<rect x="122" y="42" width="58" height="130" rx="5" fill="#7a4e2e"/><rect x="128" y="48" width="46" height="124" rx="2" fill="#fbe6ac"/><path d="M174 48 194 38V182L174 172Z" fill="#b98455"/><path d="M178.500 60l10.500-4.500v42l-10.500 1.500ZM178.500 112l10.500.8v44l-10.500-6.300Z" fill="#a06f43"/><circle cx="179" cy="106" r="2.600" fill="#f0c95c"/>' +
      g('', g('translate(-6 81) scale(.78)', g('', walk('calm', sack), 'p2-bob p2-run')), 'p2-go')));
  };
  // 结束：举着终点旗；no = 提议没通过，发愁
  S.end = (no) => {
    let sq = ''; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if ((r + c) % 2 === 0) sq += '<rect x="' + (155 + c * 8.6) + '" y="' + (14 + r * 8) + '" width="8.600" height="8" fill="#33261f"/>';
    return wrap('end', svg(shadow(82, 60) + g('translate(-20 0)', sit(no ? 'sad' : 'happy', { arms: limb(REST) + hand(REST) })) + '<path d="M153 172V12" ' + st(5, '#8a5a34') + '/>' + g('', '<rect x="155" y="14" width="43" height="32" fill="' + CREAM + '"/>' + sq + '<rect x="155" y="14" width="43" height="32" fill="none" stroke="' + L + '" stroke-width="2"/>', 'gz-cf-cloth') + g('translate(-20 0)', arm([137, 119, 164, 124, 172, 100])) + star(18, 40, 8, 0) + star(26, 104, 5, 2)));
  };
  /* ── 小卡 ── */
  S.invite = () => wrap('invite', svg(shadow() + sit('happy', { front: '<rect x="54" y="108" width="92" height="60" rx="7" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.600"/><path d="M57 165 90 138M143 165 110 138" ' + st(2, '#d9c7ae') + '/><path d="M56 111.500 95 143q5 4 10 0L144 111.500" fill="#fbf1df" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/>' + g('translate(100 142)', g('', '<circle r="11.500" fill="' + RED + '"/><path transform="translate(0 .5) scale(.66)" d="' + HEART + '" fill="' + CREAM + '"/>', 'p2-beat')), hold: [60, 119, 40, 132, 56, 143] }) + TW()));
  // 空排行榜：领奖台空着，猪坐在第一名的台子上纳闷
  S.rank0 = () => {
    const step = (x, y, n, a) => '<path d="M' + x + ' ' + (y + 5) + 'a5 5 0 0 1 5-5h46a5 5 0 0 1 5 5V174h-56Z" fill="' + a + '"/><text x="' + (x + 28) + '" y="' + (y + (n === 3 ? 22 : 27)) + '" text-anchor="middle" font-size="21" font-weight="700" fill="' + CREAM + '" font-family="GZ Num, Georgia, serif">' + n + '</text>';
    return wrap('rank0', svg(step(16, 134, 2, '#b9b2a6') + step(128, 140, 3, '#cf9f77') + step(72, 120, 1, '#e0b554') +
      g('translate(31 5) scale(.69)', sit('hmm')) + g('translate(162 40)', g('', '<path d="M-8-8a8 8 0 1 1 11.500 7.200C.8.500 0 2 0 4.800" ' + st(4.6, RED) + '/><circle cy="12.500" r="3" fill="' + RED + '"/>', 'p2-q'))));
  };
  /* 分数清零：猪举着记分牌，拿一块大橡皮来回蹭，蹭到哪、数字才少到哪，擦干净了冒出 0（2026-12-25 用户：「清零」要做得更明显，擦的轨迹要像真的；图标也是橡皮）。
   * o = { n: 牌上的数, pos: 正分, ok: 通过了, no: 没通过 }。通过 = 只剩 0、猪笑；没通过 = 分数原样、猪发愁。
   * P = 橡皮头走的折线（斜着蹭，每个来回往左挪一点，数字越长来回越多）。橡皮、胳膊、擦痕都按 P 的拐点走同一张时间表，所以永远对得上；
   * 擦痕 = 沿着 P 画出来的一道和牌子同色的粗线。用 SVG 自己的动画：胳膊要跟着弯，CSS 做不到（Safari 不认 d 的过渡） */
  S.reset = (o) => {
    const H = [60, 118, 34, 124, 43, 142], n = String(o.n), size = [36, 36, 36, 36, 32, 26, 22.5][n.length] || 20,   // 数字夹在两只手中间：再大「−」就被蹄子压住
       id = 'p2r' + (++seq);
    const num = (h, col, z) => '<text x="100" y="' + f(141 + z * .345) + '" text-anchor="middle" font-family="GZ Num, Georgia, serif" font-weight="700" font-size="' + z + '" fill="' + col + '">' + h + '</text>';
    const was = num(n, o.pos ? '#2f7a4f' : RED, size), zero = num('0', '#1d1b18', 36);
    const box = '<rect x="41" y="112.500" width="118" height="57" rx="10" ', plate = box + 'fill="' + CREAM + '"/>', edge = box + 'fill="none" stroke="' + L + '" stroke-width="3"/><rect x="46" y="117.500" width="108" height="47" rx="6.500" fill="none" stroke="#dcc79f" stroke-width="1.200"/>';
    if (o.no) return wrap('reset', svg(shadow() + sit('sad', { arms: limbs(H) }) + plate + was + edge + hands(H)));
    const run = !o.ok && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const half = Math.max(16, n.length * size * .285), P = [[166, 150], [110 + half, 133]], turns = Math.max(1, Math.round((half * 2 - 8) / 16)), step = (half * 2 - 8) / turns;
    for (let i = 0; i <= turns; i++) { const x = 86 + half - step * i; P.push([x, 151]); if (i < turns) P.push([x + 8, 133]); }
    const at = [0, .7, .92]; for (let i = 2; i < P.length; i++) at.push(at[at.length - 1] + .145);   // 等一下 → 抬到数字右边 → 一下一下蹭
    const done = at[at.length - 1], T = done + 2.4, pos = [P[0], ...P, P[0], P[0]]; at.push(done + .5, T);
    let all = 0; const len = [0, 0, 0]; for (let i = 2; i < P.length; i++) len.push(all += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const tm = (ts, v, ease) => ' dur="' + f(T) + 's" repeatCount="indefinite" keyTimes="' + ts.map((t) => +(t / T).toFixed(4)).join(';') + '" values="' + v.join(';') + '"' + (ease ? ' calcMode="spline" keySplines="' + ts.slice(1).map(() => '.4 0 .6 1').join(';') + '"' : '') + '/>';
    const still = o.ok ? 0 : P.length >> 1, p0 = run ? P[0] : P[still], HX = 33, HY = -17;   // 系统关了动画：停在擦到一半
    const armD = (p) => { const x = p[0] + HX, y = p[1] + HY, k = (x - 70) / 120; return 'M129 106C' + f(143 + 22 * k) + ' ' + f(100 + 6 * k) + ' ' + f(x + 26 - 10 * k) + ' ' + f(y - 16 + 6 * k) + ' ' + f(x) + ' ' + f(y); };
    const arm2 = (w, c, cap) => '<path d="' + armD(p0) + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (cap ? ' stroke-linecap="round"' : '') + '>' + (run ? '<animate attributeName="d"' + tm(at, pos.map(armD), 1) : '') + '</path>';
    const D = all + 40, HIDE = f(D + 20), fade = (ts, v) => (run ? '<animate attributeName="opacity"' + tm(ts, v) : '');
    const trail = '<path d="M' + P.slice(1).map((p) => f(p[0]) + ' ' + p[1]).join('L') + '" fill="none" stroke="' + CREAM + '" stroke-width="32" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="' + f(D) + '" stroke-dashoffset="' + (run ? HIDE : f(D - len[still + 1])) + '">' +
      (run ? '<animate attributeName="stroke-dashoffset"' + tm([...at.slice(0, -2), T - .32, T - .3, T], [...len.map((l) => (l ? f(D - l) : HIDE)), f(D - all), HIDE, HIDE], 1) : '') + '</path>';
    const rubber = '<g transform="rotate(-24) translate(26 0)"><path d="M-27-15.500H-10V15.500H-27a5.500 5.500 0 0 1-5.500-5.500V-10a5.500 5.500 0 0 1 5.500-5.500Z" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.600"/><path d="M-10-15.500H25a4 4 0 0 1 4 4V11.500a4 4 0 0 1-4 4H-10Z" fill="#54789b" stroke="' + L + '" stroke-width="2.600"/><path d="M-3.500-14.200v28.400M3-14.200v28.400" ' + st(3, CREAM) + '/></g>' + hoof(HX, HY, 40, 1.05);
    return wrap('reset', svg('<defs><clipPath id="' + id + '">' + box + '/></clipPath></defs>' + shadow() + sit('calm', { heads: ' ', arms: limb(H) }) + plate +
      (o.ok ? zero : '<g clip-path="url(#' + id + ')"><g>' + fade([0, done + .02, done + .04, T - .28, T], [1, 1, 0, 0, 1]) + was + '</g>' + trail + '</g>' + (run ? '<g opacity="0">' + fade([0, done + .12, done + .38, T - .5, T - .28, T], [0, 0, 1, 1, 0, 0]) + zero + '</g>' : '')) + edge + hand(H) +
      arm2(19.400, LINE) + arm2(15, SKIN, 1) + g('', headAt(head(o.ok ? 'happy' : 'calm'), 100, 63, .88), 'p2-head') +   // 头压在肩膀上，胳膊才像从身上长出来的
      '<g transform="translate(' + f(p0[0]) + ' ' + p0[1] + ')">' + (run ? '<animateTransform attributeName="transform" type="translate"' + tm(at, pos.map((p) => f(p[0]) + ' ' + p[1]), 1) : '') + rubber + '</g>'));
  };

  /* ── 提示弹窗 ── */
  const tip = {
    // 网络：一手插头、一手插座，接不上
    net: () => shadow(82) + left(sit('sad', { front: '<path d="M60 142C40 146 44 168 22 166" ' + st(4, L) + '/><path d="M140 142C158 146 158 166 176 164" ' + st(4, L) + '/>' + g('translate(78 141)', '<path d="M14-5h8M14 5h8" ' + st(3.6, '#b9a88f') + '/><path d="M-8-10H8a6 6 0 0 1 6 6V4a6 6 0 0 1-6 6H-8Z" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/>') + g('translate(122 141)', '<path d="M8-11H-5a6 6 0 0 0-6 6V5a6 6 0 0 0 6 6H8Z" fill="' + RED + '" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/><path d="M-6.500-4.500h5M-6.500 4.500h5" ' + st(3, '#6f1f17') + '/>'), hold: [62, 119, 40, 132, 66, 143] })) +
      g('translate(166 50)', '<g class="gz-tip-sig" ' + st(5.4, L) + '><path d="M-7.500-7a11 11 0 0 1 15 0"/><path d="M-15-15a22 22 0 0 1 30 0"/><path d="M-22.500-23a33 33 0 0 1 45 0"/></g><circle cy="2.500" r="4" fill="' + L + '"/>' + cross(17, 3)),
    clock: () => shadow() + sit('calm', { front: g('translate(100 141)', '<path d="M-18 27-24 34M18 27 24 34" ' + st(5, L) + '/><path d="M-30-17a13 13 0 0 1 17-14ZM30-17a13 13 0 0 0-17-14Z" fill="#e7b84a" stroke="' + L + '" stroke-width="2.400" stroke-linejoin="round"/><circle r="31" fill="' + RED + '" stroke="' + L + '" stroke-width="2.600"/><circle r="23.500" fill="' + CREAM + '"/><path d="M0-19.500v3.500M0 19.500v-3.500M-19.500 0h3.500M19.500 0h-3.500" ' + st(2.4, '#b9a88f') + '/><path d="M0 0V-12" ' + st(3.4) + '/><g class="gz-tip-hand"><path d="M0 0H13" ' + st(2.6, RED) + '/></g><circle r="2.800" fill="' + L + '"/>'), hold: [61, 119, 40, 134, 66, 146] }),
    // 观战：举着望远镜看
    eye: () => shadow() + sit('calm', { front: g('translate(100 57)', '<path d="M-10-4h20v9h-20Z" fill="#4a3a30"/>' + [-19, 19].map((x) => g('translate(' + x + ' 0)', '<circle r="17.500" fill="#4a3a30"/><circle r="12.500" fill="#cfe6ef"/>' + g('', '<circle cx="3" cy="2" r="5" fill="' + INK + '"/>', 'gz-tip-look p2-look'))).join('')), arms: both([60, 121, 28, 112, 65, 66]), stiff: 1 }),
    say: () => shadow(82) + left(sit('talk', { arms: limb(REST) + hand(REST) + arm([137, 119, 165, 124, 166, 98]) })) + bubble(170, 42),
    mute: () => shadow(82) + left(sit('mute')) + bubble(168, 42, 1),
    book: () => shadow() + sit('read', { front: '<path d="M100 122C88 113 70 111 54 114v46c16-3 34-1 46 7 12-8 30-10 46-7v-46c-16-3-34-1-46 8Z" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.400" stroke-linejoin="round"/><path d="M100 128C88 119 68 117 50 120v46c18-3 38-1 50 7 12-8 32-10 50-7v-46c-18-3-38-1-50 8Z" fill="' + RED + '" stroke="' + L + '" stroke-width="2.600" stroke-linejoin="round"/><path d="M100 128v45" ' + st(3.4, '#8a281e') + '/><path transform="translate(75 145) rotate(3) scale(1.05)" d="' + SPADE + '" fill="#f3d9a0"/><path transform="translate(125 145) rotate(-3) scale(1.05)" d="' + HEART + '" fill="#f3d9a0"/>', hold: [60, 119, 36, 130, 50, 146] }),
  };
  S.tip = (k) => (tip[k] ? wrap('tip gz-tip-art', svg(tip[k]())) : '');

  /* ── 抱着东西的 ── */
  const lively = (kind, h) => '<g class="p2-hop" data-hop="' + kind + '">' + h + '</g>';   // 里面的猪自己会动，见下面「会动的猪」
  const hug = (front, extra) => svg(shadow() + lively('sit', sit('happy', { front, hold: HUG })) + (extra == null ? TW() : extra));
  S.sign = (vcoin) => hug(vcoin || coin(66, 105, 68));
  // 抱着礼物盒（新手五天乐 gongzhu-new-pv.js）
  S.gift = () => hug('<path d="M99 118C90 97 71 99 73 109c1 7 14 10 26 9Zm2 0c9-21 28-19 26-9-1 7-14 10-26 9Z" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.200" stroke-linejoin="round"/><path d="M68 128h64v38a6 6 0 0 1-6 6H74a6 6 0 0 1-6-6Z" fill="' + RED + '" stroke="#7a2018" stroke-width="2.400" stroke-linejoin="round"/><rect x="63" y="117" width="74" height="15" rx="4.500" fill="#c9483a" stroke="#7a2018" stroke-width="2.400"/><path d="M93 117h14v55H93Z" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="1.800"/>');
  // 从大礼盒里蹦出来：举着两只手、盒盖顶在头上（盖子没粘在头上：p2-lid 自己会飞起来、落回来，见 hopper；新手五天乐的宣传弹窗，gongzhu-new-pv.js 拿去和盒子拼）。只给里面的图，200×186 格；没画脚，身子往下多画一截，蹦到最高时才不会露底
  S.yay = (hat) => lively('yay', g('', '<path d="M51 141V214H149V141" fill="' + SKIN + '" stroke="' + LINE + '" stroke-width="' + RIMW + '"/>', 'p2-b') + sit('happy', { feet: false, hat: g('', hat || '', 'p2-lid'), arms: g('', arm([61, 121, 40, 112, 27, 82], 15), 'p2-al') + g('', mir(arm([61, 121, 40, 112, 27, 82], 15), 200), 'p2-ar') }));
  S.redeem = () => hug(g('', coin(66, 105, 68), 'gzrd-big'), [[4, 140, 34], [28, 153, 24], [164, 144, 30], [149, 157, 20]].map((c, i) => '<g class="gzrd-c" style="--i:' + i + '">' + coin(...c) + '</g>').join('') + TW());
  // 进度回来了：抱着自己那一手牌。三张牌同一个牌面，只是转了角度（用户 12-22）
  S.save = (cls) => {
    const card = (r, s) => g('rotate(' + r + ' 100 196)', '<rect x="79" y="104" width="42" height="58" rx="6.500" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.200"/>' + g('translate(100 126)', s));
    return svg(shadow() + lively('sit', sit('happy', { front: limbs([60, 121, 36, 142, 74, 160]) + card(-31, '<path transform="scale(1.15)" d="' + HEART + '" fill="' + RED + '"/>') + card(31, '<path d="M0-12.400 9.400 0 0 12.400-9.400 0Z" fill="' + RED + '"/>') + card(0, '<path transform="scale(1.15)" d="' + SPADE + '" fill="#2a1f24"/>'), arms: hoof(76, 163, -38, 1) + hoof(124, 163, 38, 1), grip: 1 })) + check(174, 158, 14) + TW(), cls);
  };
  // 抱着自己那张真会员卡（card = GongzhuShopPv.card()；data-cd 留给「进度回来了」翻面用）
  S.member = (card) => {
    const H = [60, 118, 27, 126, 38, 147];
    return wrap('member', svg(shadow() + sit('happy', { arms: limbs(H) })) + '<i class="p2-mc" data-cd><span>' + (card || '') + '</span></i>' + svg(hands(H), 'p2-over'));
  };
  // 设好密码：抱着金锁，锁孔 = 猪鼻子
  const lockIn = () => {
    const arch = (c, w) => '<path d="M85 130V121a15 15 0 0 1 30 0v9" ' + st(w, c) + '/>';
    return shadow() + sit('happy', { front: '<g class="gzid-shackle">' + arch(GOLD_D, 10.5) + arch('#f3dc98', 6) + '</g><g class="gzid-body"><rect x="62" y="125" width="76" height="46" rx="12" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.600"/><ellipse cx="100" cy="150" rx="15.500" ry="10.500" fill="#d6a443" stroke="' + GOLD_D + '" stroke-width="1.800"/><g fill="#7c5a1c"><ellipse cx="94.200" cy="150" rx="2.600" ry="4"/><ellipse cx="105.800" cy="150" rx="2.600" ry="4"/></g></g>', hold: [61, 119, 41, 133, 64, 147] }) + check(163, 104, 15);
  };
  S.lock = () => svg(lockIn() + '<g class="gzrd-big">' + coin(2, 142, 32) + '</g>' + coin(26, 155, 22) + TW(), 'gzid-ok-pw');
  tip.lock = () => g('', lockIn(), 'gzid-ok-pw');   // 「密码已修改」：没有猪币可领，只抱着锁
  // 登录 / 接着玩：举着一把大金钥匙，钥匙柄 = 猪鼻子
  S.login = () => wrap('login', svg(shadow(82, 60) + g('translate(-20 0)', sit('happy', { arms: limb(REST) + hand(REST) })) +
    g('translate(164 7)', '<path d="M-5.500 62h11v76h13v10.500h-7v8.500h7v11H-5.500Z" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.600" stroke-linejoin="round"/><ellipse cy="43" rx="27" ry="23" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="2.800"/><g fill="' + CREAM + '" stroke="' + GOLD_D + '" stroke-width="2.200"><ellipse cx="-8.500" cy="44" rx="4.600" ry="7.400"/><ellipse cx="8.500" cy="44" rx="4.600" ry="7.400"/></g>') +
    g('translate(-20 0)', arm([137, 119, 168, 126, 182, 110])) + star(18, 40, 8, 0) + star(24, 102, 5, 2)));

  /* ── 救济粮：下巴搁在碗边、两只小蹄子从碗后面搭过来勾着碗的内壁，水汪汪地看着你（用户 2026-12-25：扁平版胳膊圈在碗里，没有原来那种勾着碗的可怜劲了）。
   * n = 碗里几枚猪币（不给 = 没领到 0 枚 / 领够了一碗）；had = 刚领之前就有几枚；drop = 刚领到，新的几枚从上面落进来，够了（full）猪才抬起头笑。
   * 碗口是斜着往下看的，所以猪币也都躺着画：压扁、看得见币边、底下有影子，靠前的被碗沿挡住（用户 2026-12-26：正对着人的圆币「像是贴图，而不是真的在盘子里边」）。
   * 图层：猪 → 碗里 → 蹄子 → 猪币 → 碗身前半 ── */
  const PILE = [[73, 125, 32, .5, 24, 2], [128, 123, 32, .5, -22, 4], [90, 131, 34, .4, -7, 0], [115, 129.5, 33, .42, 9, 1], [103, 121.5, 34, .4, -3, 3], [82, 115.5, 32, .44, 10, 4], [120, 114.5, 32, .44, -9, 4], [100, 107.5, 33, .46, 3, 4]];   // [x, y, 多宽, 压多扁, 歪几度, 第几枚落进来]，从里到外、从下到上；第 5 枚（4）落的是一小把，碗就满了
  const lay = (x, y, w, q, r) => { const R = w / 2, e = (k, o) => '<ellipse rx="' + f(R * k) + '" ry="' + f(R * k * q) + '" ' + o + '/>', t = f(R * .3);
    return g('translate(' + x + ' ' + y + ') rotate(' + r + ')', '<path d="M' + f(-R) + ' 0V' + t + 'A' + f(R) + ' ' + f(R * q) + ' 0 0 0 ' + f(R) + ' ' + t + 'V0Z" fill="#cf9f42" stroke="' + GOLD_D + '" stroke-width="1.600" stroke-linejoin="round"/>' + e(1, 'fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="1.600"') +
      e(.74, 'fill="none" stroke="#f7e2a6" stroke-width="1.400"') + e(.46, 'fill="#d6a443" stroke="' + GOLD_D + '" stroke-width="1.100"') + '<g fill="#7c5a1c"><ellipse cx="' + f(-R * .17) + '" rx="' + f(R * .085) + '" ry="' + f(R * .2 * q) + '"/><ellipse cx="' + f(R * .17) + '" rx="' + f(R * .085) + '" ry="' + f(R * .2 * q) + '"/></g>'); };
  const paw = g('translate(60 112) rotate(-8)', '<path d="M-10.500 1V-5a10.500 10.500 0 0 1 21 0V5a10.500 8.500 0 0 1-21 0Z" fill="' + SKIN + '" stroke="' + LINE + '" stroke-width="' + RIMW + '"/><path d="M-10.500 2q10.500-4.500 21 0V5a10.500 8.500 0 0 1-21 0Z" fill="' + HOOF + '" stroke="' + HOOF + '" stroke-width="' + RIMW + '" stroke-linejoin="round"/><path d="M0 6.500V13" ' + st(2, '#7d3b4e') + '/>');
  S.relief = (full, drop, n, had) => {
    n = n == null ? (full ? 5 : 0) : n; had = drop ? had || 0 : n;
    const hd = (m, y) => headAt(head(m), 100, y, .96), turn = drop && full;   // turn：两张脸对齐叠着，笑脸在上面显出来，整个头往上抬
    const sad = g(turn ? 'translate(0 -12)' : '', g('', hd('beg', 66) + '<path class="gzart-tear" d="M74 70q-4 6-4 9a4 4 0 0 0 8 0q0-3-4-9Z" fill="#7fb6e0"/>', 'gzart-sigh')), happy = g('', hd('happy', 54));
    return svg((turn ? '<g style="--w:' + f(0.5 + (n - had - 1) * 0.12) + 's">' : '<g>') + shadow() +   // --w：等猪币都落完再笑
      g('translate(0 -7)', (full ? (h) => lively('sit', h) : (h) => h)(sit('', { feet: false, heads: g('translate(0 7)', turn ? g('', g('', sad, 'gzart-was') + g('', happy, 'gzart-now'), 'gzart-up') : full ? happy : sad), arms: '' }))) +
      '<path d="M78 166h44l4 10H74Z" fill="#8e2a20"/><ellipse cx="100" cy="124" rx="63" ry="16.500" fill="#f6e8cf" stroke="#7a2018" stroke-width="2.600"/><path d="M41 126C48 117 70 113.500 100 113.500S152 117 159 126C150 136 128 141 100 141S50 136 41 126Z" fill="#e6d3b1"/><ellipse cx="100" cy="133" rx="42" ry="8" fill="#d6bf96"/>' + paw + mir(paw, 200) +
      PILE.map(([x, y, w, q, r, k], i) => (k >= n ? '' : '<g' + (k >= had ? ' class="gzart-drop" style="--i:' + f(k - had + (k > 3 ? (i % 4) * .3 : 0)) + '"' : '') + '><ellipse class="gzart-dsh" cx="' + (x + 1) + '" cy="' + f(y + w * .2) + '" rx="' + f(w * .56) + '" ry="' + f(w * .56 * q) + '" fill="#7a4a1c" opacity=".22" transform="rotate(' + r + ' ' + x + ' ' + y + ')"/>' + lay(x, y, w, q, r) + '</g>')).join('') +
      '<path d="M37 124C39 154 62 171 100 171S161 154 163 124C159 134.500 133 140.500 100 140.500S41 134.500 37 124Z" fill="' + RED + '" stroke="#7a2018" stroke-width="2.600" stroke-linejoin="round"/>' +
      '<path d="M42 137c13 7.500 36 10 58 10s45-2.500 58-10" ' + st(3, '#f3d9a0') + '/>' + g('translate(100 159)', '<ellipse rx="11" ry="7" fill="#f3d9a0"/><g fill="' + RED + '"><ellipse cx="-4" rx="1.900" ry="2.900"/><ellipse cx="4" rx="1.900" ry="2.900"/></g>') +
      (full ? g('', TW(), turn ? 'gzart-now' : '') : '') + '</g>');
  };

  /* ── 广告位招租（220×210 格）：蹲在牌子后面，两只蹄子从后面搭过来勾着牌子上沿、下巴搁在上面，过一会儿扒着牌子探起身来左右看看（用户 2026-12-26：原来头匀匀地上下飘「像氢气球」；
   * 手要像「猪币不够了」那样勾着）。点它：吓一跳、瞪你一眼。牌子有腿、站在地上，不晃 ── */
  S.ad = () => {
    const hd = (m) => headAt(head(m), 110, 66, .94);
    return svg('<ellipse cx="110" cy="201" rx="86" ry="5.500" fill="#efe7d8"/>' + lively('peek', g('translate(10 12)', sit('', { feet: false, heads: g('translate(-10 -12)', g('', hd('happy'), 'gzad-calm') + g('', hd('mad'), 'gzad-mad')), arms: '' }))) +
      '<path d="M52 190v10M168 190v10" ' + st(7, '#8a5a34') + '/><rect x="18" y="112" width="184" height="82" rx="14" fill="' + CREAM + '" stroke="' + L + '" stroke-width="2.800"/><rect x="26" y="120" width="168" height="66" rx="9" fill="none" stroke="' + RED + '" stroke-width="1.600" stroke-dasharray="5 4"/>' +
      '<text x="110" y="158" text-anchor="middle" font-family="GZ Serif, serif" font-weight="700" font-size="27" fill="#1d1b18" letter-spacing="2">广告位招租</text><text x="110" y="177" text-anchor="middle" font-family="GZ Serif, serif" font-size="12" fill="#8a6a35" letter-spacing="1">有意者请找猪老板</text>' +
      g('', g('translate(0 3)', paw) + mir(g('translate(0 3)', paw), 220), 'p2-pw') + star(24, 40, 9, 0) + star(198, 30, 7, 1) + star(206, 74, 5, 2) + star(12, 80, 5, 3), '', '0 0 220 210');
  };

  /* ── 趴着的（暂停打盹 / 退出账号舍不得）：身子、腿、尾巴照用户 12-11 定的那只，换头、加体积（200×170 格） ── */
  function lie(shut, open, headCls, z, extra) {
    const lg = (x, far) => g('translate(' + x + ' 0)', '<path d="M-8 126v22a8 7 0 0 0 16 0v-22Z" fill="' + (far ? EARIN : SKIN) + '" stroke="' + LINE + '" stroke-width="' + RIMW + '"/><path d="M-8 145v3a8 7 0 0 0 16 0v-3Z" fill="' + HOOF + '" stroke="' + HOOF + '" stroke-width="' + RIMW + '"/>');
    return '<ellipse cx="112" cy="156" rx="70" ry="5" fill="#efe7d8"/>' + lg(136, 1) + lg(76, 1) + lg(153, 0) + lg(95, 0) +
      '<path d="M167 106c8-1 13-6 11.500-11-1.500-4.500-7-5-8.500-1.500-1.500 3.500 1.500 6.500 6 5" ' + st(3.6, LINE) + '/>' +
      g('', '<ellipse cx="113" cy="116" rx="59" ry="33" fill="' + SKIN + '" stroke="' + LINE + '" stroke-width="' + RIMW + '"/>', 'gz-nap-body') +
      g('translate(12 40) scale(.82)', g('', head(shut), 'gz-nap-shut') + g('', head(open), 'gz-nap-open') + (extra || ''), headCls) + (z || '');
  }
  S.nap = () => {
    const z = '<path d="M0 0h9L0 11h9" fill="none" stroke="#3d5878" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>';
    return '<svg class="p2" viewBox="0 0 200 170" aria-hidden="true">' + lie('sleep', 'mad', 'gz-nap-head', '<g class="gz-nap-z" transform="translate(132 48)">' + [0, 1, 2].map((k) => '<g style="--i:' + k + '">' + z + '</g>').join('') + '</g>') + '</svg>';
  };
  S.bye = () => '<svg class="p2" viewBox="0 44 200 120" aria-hidden="true">' + lie('sad', 'mad', 'gzac-bye-head', '', '<path class="gzac-tear" d="M44 72c-3 5-4.500 8-4.500 10a4.500 4.500 0 0 0 9 0c0-2-1.500-5-4.500-10Z" fill="#9fd3f2" stroke="#5b9cc4" stroke-width="1.200"/>') + '</svg>';

  /* ── 学完教程：歪戴学士帽、抱着毕业证 ── */
  S.cap = () => {
    const hat = g('translate(95 21) rotate(14) scale(.74)', g('', '<path d="M-26 2v13q26 12 52 0V2Z" fill="#2b2722"/><path d="M0-19 50-1 0 17-50-1Z" fill="#3a332b"/><path d="M0-1 38 5" ' + st(2.8, '#d8b25a') + '/><g class="p2-ts"><path d="M38 5V27" ' + st(2.8, '#d8b25a') + '/><path d="M34 25h8l2.500 13h-13Z" fill="#d8b25a"/></g><circle cy="-1" r="3.600" fill="#d8b25a"/>', 'gz-cap-hat'));
    return svg(shadow() + '<g class="gz-cap-pig">' + lively('sit', sit('happy', { hat, front: g('translate(100 143) rotate(-7)', '<rect x="-39" y="-11" width="78" height="22" rx="9" fill="#fbf1df" stroke="#a98a5c" stroke-width="2.200"/><ellipse cx="39" rx="5.500" ry="11" fill="#efe0c4" stroke="#a98a5c" stroke-width="2.200"/><path d="M39-4.500a2.600 4.500 0 1 1-.1 0" ' + st(1.6, '#a98a5c') + '/><path d="M-6-11.500H6V11.500H-6Z" fill="' + RED + '"/><path d="M0 2-9 21-2.500 17.500 0 23.500 2.500 17.500 9 21Z" fill="#9c2f24"/><circle r="8" fill="' + RED + '" stroke="#9c2f24" stroke-width="1.600"/><circle r="3.600" fill="#f3d9a0"/>'), hold: [61, 119, 40, 133, 64, 146] })) + '</g>' + TW('gz-cap-star', '#d6b06a'));
  };

  /* ───── 会动的猪（用户 2026-12-26：签到成功那只蹦起来「像一个氢气球，不像真实的物体」；改成真跳以后又说「坐着跳起来是一件很诡异的事情」「动的幅度有点太大了，太闹腾」）─────
   * 所以：坐着的一律不离地，只喘气、慢慢歪头看看（sitter）；站着的才小小一蹦，按重力走（hopper，同复盘页 gongzhu-review.js 的 rig）；幅度宁小勿大。
   * 头、耳朵、尾巴、抱着的东西各是一根弹簧，被身子拽着慢半拍。单位都是插画的格子。别整张图或整个头上下平移 */
  const GR = 1400, EARS = 'path[d^="M22 54"], path[d^="M24.500 48"]';
  // 一根弹簧：hz = 多快，z = 多快停下来，gain = 被身子拽得多厉害
  const spring = (hz, z, gain) => { const w = 2 * Math.PI * hz; let x = 0, v = 0; return (dt, a) => { v += (gain * a - w * w * x - 2 * z * w * v) * dt; x += v * dt; return x; }; };
  const lim = (x, m) => m * Math.tanh(x / m), ease = (q) => q * q * (3 - 2 * q), put = (L, t) => L.forEach((e) => e.setAttribute('transform', t)), rot = (a, p) => 'rotate(' + a.toFixed(2) + ' ' + p + ')';
  function parts(el) {
    const q = (s) => [...el.querySelectorAll(s)], K = { ear: spring(3.4, 0.24, 2.1), tail: spring(3, 0.26, 2.4), head: spring(4.4, 0.34, 0.9), held: spring(6.5, 0.42, 0.7), tas: spring(1.9, 0.16, 1.1), soft: spring(4.8, 0.3, 0.008) };
    const E = { b: q('.p2-b'), ft: q('.p2-ft > g'), hd: q('.p2-head'), fr: q('.p2-fr'), tl: q('.p2-tl'), ts: q('.p2-ts'), ear: q(EARS) };
    const o = { ear: 0, tail: 0, head: 0, held: 0, tas: 0, soft: 0 };
    const tall = (c, v, br) => 1 - 0.8 * c / 76 + 0.045 * Math.min(1, Math.abs(v) / 260) - lim(o.soft, 0.06) + 0.016 * br, top = (y, sy) => (172 - y) * (1 - sy);   // 身子这会儿拉长 / 压扁到几成；某一高度跟着沉下去多少
    const neck = (c, v, br) => top(108, tall(c, v, br)) + 0.25 * c + lim(o.head, 8);
    return {
      feel(dt, a) { for (const k in K) o[k] = K[k](dt, a); },
      neck,   // 头比站直时低多少
      // c = 踩着地压下去多少；v = 这会儿多快（快的时候身子拉长一点）；br = 喘气 0–1；tip = 头歪几度；dx = 头往旁边探多少
      pose(c, v, br, tip, dx) {
        const sy = tall(c, v, br), sx = 1 + (1 - sy) * 0.6, n = (x) => x.toFixed(3);
        put(E.b, 'translate(' + n(100 * (1 - sx)) + ' ' + n(172 * (1 - sy)) + ') scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ')');
        put(E.hd, 'translate(' + n(dx || 0) + ' ' + n(neck(c, v, br)) + ') ' + rot(tip, '100 108'));
        put(E.fr, 'translate(0 ' + n(top(140, sy) + 0.1 * c + lim(o.held, 5)) + ')');
        E.ear.forEach((e) => e.setAttribute('transform', rot(-lim(o.ear, 24), '31 44')));
        put(E.tl, rot(-lim(o.tail, 26), '143 156')); put(E.ts, rot(lim(o.tas, 34), '38 5'));
      },
      feet(t) { put(E.ft, t); },
    };
  }
  // 坐着的 / 扒着碗的：喘气；隔一会儿把头歪到一边看看，身子跟着斜一点点，停一停再换一边。屁股和脚不动
  function sitter(el) {
    const P = parts(el), W = [[1.5, 0], [2.4, -1], [2.1, 0.8], [2, 0], [2.4, 1], [1.9, -0.7]];   // [停多久, 往哪边歪]
    const H = 2 * Math.PI * 0.85, B = 2 * Math.PI * 0.6; let T = 0, t = 0, i = 0, tip = 0, tv = 0, lean = 0, lv = 0;
    return {
      step(dt) {
        T += dt; t += dt; if (t > W[i][0]) { t = 0; i = (i + 1) % W.length; }
        const a = (3.2 * W[i][1] - tip) * H * H - 1.7 * H * tv; tv += a * dt; tip += tv * dt;
        lv += ((0.9 * W[i][1] - lean) * B * B - 1.9 * B * lv) * dt; lean += lv * dt;
        P.feel(dt, 4 * a);   // 头一动，耳朵、尾巴、帽穗跟着晃一下
      },
      draw() { el.setAttribute('transform', rot(lean, '100 172')); P.feet(rot(-lean, '100 172')); P.pose(0, 0, 0.5 - 0.5 * Math.cos(T * 1.9), tip); },
    };
  }
  /* 礼盒里站着的那只（S.yay）：蹲一下 → 蹬 → 小小一蹦 → 落回来，歇一会儿再来。
   * 头顶的盒盖是另一件东西（用户 2026-12-26：「礼盒顶和猪并没有粘在一起啊」）：平时搁在头上，猪一蹬把它抛起来，它自己按重力走，猪落了它才落，磕一下、晃两晃 */
  function hopper(el) {
    const P = parts(el), lid = el.querySelector('.p2-lid'), HOPS = [5, 4], REST = [2.2, 2.8], DIP = 3.5, TOSS = 105, UPK = 1 / 0.88;   // TOSS = 盖子最多被抛多快（高出头顶约 4 格）；盖子画在头的格子里，头缩到 .88
    let Q = [[1.7, () => 0]], n = 0, Y = 0, V = 0, T = 0, t = 0, still = 1, hy = 0, ly = 0, lv = 0, r = 0, rv = 0, on = true;   // 先等出场演完
    // 排一蹦：[时长, 这一刻身子在哪（往上为正；负的 = 脚踩着地、身子往下压了多少）, 是不是在空中]
    function plan() {
      const h = HOPS[n % 2], v = Math.sqrt(2 * GR * h), w = v / (DIP * 1.3);
      Q.push([0.26, (t) => -DIP * ease(t / 0.26)], [Math.PI / 2 * DIP / v, (t) => -DIP * Math.cos(v / DIP * t)], [2 * v / GR, (t) => v * t - GR * t * t / 2, 1],
        [0.5 + REST[n++ % 2], (t) => -DIP * 1.3 * Math.exp(-t / 0.13) * Math.sin(w * t)]);
    }
    return {
      step(dt) {
        T += dt; t += dt;
        for (;;) { if (!Q.length) plan(); if (t < Q[0][0]) break; t -= Q.shift()[0]; if (Q[0] && Q[0][2]) rv += n % 2 ? 45 : -45; }   // 起跳那一下盖子被顶歪一点
        const y = Q[0][1](t), v = (y - Y) / dt, a = Math.max(-5e3, Math.min(6e3, (v - V) / dt)); Y = y; V = v;
        still += ((Math.abs(V) < 3 && Math.abs(Y) < 0.6 ? 1 : 0) - still) * Math.min(1, dt * 5);   // 歇着的时候才看得出喘气
        P.feel(dt, a);
        const h1 = Math.max(0, Y) - P.neck(Math.max(0, -Y), V, this.br()), hv = (h1 - hy) / dt; hy = h1;
        const was = on; lv -= GR * dt; ly += lv * dt; on = ly <= hy;
        if (on) { const hit = hv - lv; ly = hy; if (!was && hit > 40) { rv += (r > 0 ? -1 : 1) * Math.min(60, hit * 0.4); lv = Math.min(65, 0.3 * hit); } else lv = Math.min(TOSS, hv); }   // 落回头上：弹一小下、往另一边歪一下
        rv += (on ? -r * 420 - rv * 9 : -r * 60) * dt; r += rv * dt;
      },
      br() { return still * (0.5 - 0.5 * Math.cos(T * 1.9)); },
      draw() {
        el.setAttribute('transform', 'translate(0 ' + (-Math.max(0, Y)).toFixed(2) + ')');
        P.pose(Math.max(0, -Y), V, this.br(), 1.6 * Math.sin(T * 1.1));
        if (lid) lid.setAttribute('transform', 'translate(0 ' + ((hy - ly) * UPK).toFixed(2) + ') ' + rot(lim(r, 8), '97 21'));
      },
    };
  }
  // 广告牌后面那只：趴着喘两口气 → 扒着牌子慢慢撑起来一点 → 歪头看看左边、右边 → 松劲落回去。点一下（.is-mad）：往上一蹿
  function peeker(el) {
    const P = parts(el), btn = el.closest('.gzad-art'), UP = 6;
    let Q = [], t = 0, T = 0, Y = 0, V = 0, tip = 0, dx = 0, n = 0, mad = false, tr = 0, xr = 0;
    const go = (d, y1, r1, x1) => { const s = {}; Q.push([d, (q) => { if (!('y' in s)) { s.y = Y; } return s.y + (y1 - s.y) * ease(q / d); }, r1, x1]); };
    const drop = (y0, v0) => {   // 从 y0 按重力落回牌子上，再晃两晃
      const T1 = (v0 + Math.sqrt(v0 * v0 + 2 * GR * y0)) / GR, v = GR * T1 - v0, A = Math.min(4, 1 + v / 60), w = v / A;
      Q.push([T1, (q) => y0 + v0 * q - GR * q * q / 2, 0, 0], [1, (q) => -A * Math.exp(-q / 0.13) * Math.sin(w * q), 0, 0]);
    };
    function plan() {
      const s = n++ % 2 ? -1 : 1;
      Q.push([n > 1 ? 1.9 : 1.1, () => 0, 0, 0]); go(0.24, -1.5, 0, 0); go(0.46, UP, -2 * s, -0.6 * s); Q.push([1.2, () => UP, -4 * s, -1.6 * s]);
      Q.push([1.4, () => UP, 4 * s, 1.6 * s]); go(0.16, UP + 0.6, 1.5 * s, 0.5 * s); drop(UP + 0.6, 0);
    }
    return {
      step(dt) {
        const m = !!btn && btn.classList.contains('is-mad');
        if (m && !mad) { Q = []; t = 0; drop(Math.max(0, Y), 125); Q.push([0.6, () => 0, 0, 0]); }   // 吓一跳
        mad = m; T += dt; t += dt;
        for (;;) { if (!Q.length) plan(); if (t < Q[0][0]) break; t -= Q.shift()[0]; }
        const q = Q[0], y = q[1](t), v = (y - Y) / dt, a = Math.max(-5e3, Math.min(6e3, (v - V) / dt)); Y = y; V = v;
        tr += ((q[2] - tip) * 90 - tr * 17) * dt; tip += tr * dt; xr += ((q[3] - dx) * 90 - xr * 17) * dt; dx += xr * dt;   // 转头：慢起慢停，不是一下子扭过去
        P.feel(dt, a);
      },
      draw() { el.setAttribute('transform', 'translate(0 ' + (-Math.max(0, Y)).toFixed(2) + ')'); P.pose(Math.max(0, -Y), V, 0.5 - 0.5 * Math.cos(T * 2), tip, dx); },
    };
  }
  function live(el) {
    if (el.__on) return;
    const r = el.__r = el.__r || { sit: sitter, yay: hopper, peek: peeker }[el.dataset.hop](el); let last = 0, i = 0;
    el.__on = 1;
    const run = (now) => {
      if (!el.isConnected || (++i % 30 === 0 && !el.getClientRects().length)) { el.__on = 0; return; }   // 弹窗关了 / 藏起来了就停；再露面时那段空动画会重新叫它
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0, m = Math.ceil(dt * 240 - 0.01); last = now;   // 每帧切成几小步算，正好走满这一帧的时间，快慢才匀
      for (let j = 0; j < m; j++) r.step(dt / m);
      r.draw(); requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  document.addEventListener('animationstart', (e) => { if (e.animationName === 'p2-on') live(e.target); });


  const css = document.createElement('style');
  css.textContent = `
.p2-art { position: relative; width: 164px; margin: 0 auto 4px; }
.p2-art svg { display: block; width: 100%; height: auto; overflow: visible; }
.p2-art.is-tip { width: 164px; margin: 0 auto 4px; }
.p2-bl { transform-box: fill-box; transform-origin: 50% 50%; animation: p2-blink 4.2s infinite; }
@keyframes p2-blink { 0%, 93%, 100% { transform: none; } 96% { transform: scaleY(.08); } }
.p2-ear { transform-box: fill-box; transform-origin: 90% 90%; animation: p2-ear 4.2s ease-in-out infinite; }
@keyframes p2-ear { 0%, 60%, 72%, 100% { transform: none; } 64% { transform: rotate(-7deg); } 68% { transform: rotate(3deg); } }
/* 没有脚本的：喘气 = 身子绕着地面鼓起来一点、头被胸口托着走，再绕着脖子歪一歪、停一停。别让头自己上下平移，那样看着是飘的（用户 2026-12-26） */
:is(.p2-art, .gzid-ok-pw) .p2-b { transform-origin: 100px 172px; animation: p2-br 3.8s ease-in-out infinite; }
:is(.p2-art, .gzid-ok-pw) .p2-head { transform-origin: 100px 108px; animation: p2-up 3.8s ease-in-out infinite, p2-tilt 7.6s ease-in-out infinite; }
:is(.p2-art, .gzid-ok-pw) .p2-head.is-stiff { animation: p2-up 3.8s ease-in-out infinite; }
@keyframes p2-br { 0%, 62%, 100% { transform: none; } 28%, 34% { transform: scale(1.007, 1.017); } }
@keyframes p2-up { 0%, 62%, 100% { transform: none; } 28%, 34% { transform: translateY(-1.1px); } }
@keyframes p2-tilt { 0%, 14%, 94%, 100% { rotate: 0deg; } 21%, 44% { rotate: -2.6deg; } 53%, 86% { rotate: 2.2deg; } }
/* 自己会动的那几只（p2-hop）：整套动作由上面的脚本每帧算，这里只放一段空动画，插画一插进页面它就开跑（系统关了动画就不会跑） */
.p2-hop { animation: p2-on 1ms; } @keyframes p2-on { to { visibility: visible; } }
.p2-art .p2-hop :is(.p2-b, .p2-head) { animation: none; transform-origin: 0 0; }
.p2-push, .p2-btn, .p2-turn { transform-box: view-box; animation: p2-push 2.8s cubic-bezier(.4, 0, .3, 1) infinite; }
.p2-btn { transform-origin: 100px 152px; animation-name: p2-btn; }
.p2-turn { transform-origin: 0 0; animation-name: p2-turn; }
@keyframes p2-push { 0%, 40%, 76%, 100% { transform: none; } 48% { transform: translateY(-2px); } 55%, 61% { transform: translateY(9px); } 69% { transform: translateY(-1px); } }
@keyframes p2-btn { 0%, 49%, 72%, 100% { transform: none; } 55%, 61% { transform: scaleY(.78); } 67% { transform: scaleY(1.04); } }
@keyframes p2-turn { 0%, 56% { transform: none; } 92%, 100% { transform: rotate(360deg); } }
/* 走路：迈一步身子起落一次（和腿同一拍），起来越来越慢、落下越来越快；腿迈多大、多快正好等于往前走的速度，脚底不打滑 */
.p2-bob { animation: p2-bob .36s infinite; }
@keyframes p2-bob { 0%, 100% { transform: none; animation-timing-function: cubic-bezier(.33, .67, .67, 1); } 50% { transform: translateY(-1.8px); animation-timing-function: cubic-bezier(.33, 0, .67, .33); } }
.p2-la, .p2-lb { transform-box: fill-box; transform-origin: 50% 10%; }
.p2-run .p2-la { animation: p2-leg .36s ease-in-out infinite alternate; }
.p2-run .p2-lb { animation: p2-leg .36s ease-in-out infinite alternate-reverse; }
@keyframes p2-leg { from { transform: rotate(-15deg); } to { transform: rotate(15deg); } }
.p2-tail { transform-box: fill-box; transform-origin: 100% 80%; animation: p2-tail .5s ease-in-out infinite alternate; }
@keyframes p2-tail { from { transform: rotate(-10deg); } to { transform: rotate(12deg); } }
.p2-go { animation: p2-go 2.9s linear infinite; }
@keyframes p2-go { 0% { transform: translateX(-12px); opacity: 0; } 12% { opacity: 1; } 62% { opacity: 1; } 82%, 100% { transform: translateX(60px); opacity: 0; } }
.p2-beat { animation: p2-beat 1.4s ease-in-out infinite; }
@keyframes p2-beat { 0%, 60%, 100% { transform: none; } 15%, 40% { transform: scale(1.08); } 28% { transform: scale(1.01); } }
.p2-q { animation: p2-q 2.4s ease-in-out infinite; }
@keyframes p2-q { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(5deg); } }
.p2-dots circle { animation: p2-dot 1.5s ease-in-out infinite; }
.p2-dots circle:nth-child(2) { animation-delay: .2s; } .p2-dots circle:nth-child(3) { animation-delay: .4s; }
@keyframes p2-dot { 0%, 60%, 100% { opacity: .35; } 30% { opacity: 1; } }
.p2 .p2-look { animation-name: p2-look; }
@keyframes p2-look { 0%, 30%, 100% { transform: none; } 45%, 60% { transform: translateX(-6px); } 75%, 90% { transform: translateX(1px); } }
.p2-art .p2-over { position: absolute; inset: 0; }
.p2-mc { position: absolute; left: 50%; bottom: 4%; width: calc(var(--u, 1) * 130px); height: calc(var(--u, 1) * 80px); margin-left: calc(var(--u, 1) * -65px); font-style: normal; } .p2-mc > span { display: block; height: 100%; }
.p2-art .p2-mc > span > .gzvt-mini { width: 100%; height: 100%; margin: 0; transform: none; animation: none; filter: drop-shadow(0 2px 3px rgba(29, 27, 24, .25)); } .p2-art .p2-mc > span > .gzvt-mini > .gzvc-card { transform: scale(calc(var(--u, 1) * .4333)); }
.gz-netcard .p2-art { width: 128px; margin: 0 auto 2px; }
.gzac-m .p2-art { width: 150px; }
.gzac-bye svg.p2 { width: 172px; margin-left: -11px; }
.gzart-svg.gzpg-dlg.p2 { width: 160px; }
@media (max-height: 460px) { .p2-art, .p2-art.is-tip { width: 112px; } .gz-netcard .p2-art { width: 84px; } .gzart-svg.gzpg-dlg.p2 { width: 120px; } }
@media (prefers-reduced-motion: reduce) { .p2-art *, .p2 *, .p2-head, .p2-hop { animation: none !important; } }`;
  document.head.appendChild(css);

  PG.save = S.save; PG.lock = S.lock;   // 「进度回来了」「已设置密码」直接换成新画
  /* ── 弹窗以外：♠Q 牌面 / 牌桌动画 / 封面那张坏脸，和扔出去的小全身 ── */
  const table = () => '<svg viewBox="0 0 140 122" aria-hidden="true">' + head('mad') + '</svg>';
  const ALIAS = { awake: 'mad', doze: 'sleep', wink: 'happy' };   // 旧大脸的表情名
  // 小全身：零件还是 gongzhu-social.js pigParts 那只（腿、尾巴、眼睛的 class 要留着给跑动用），它本来就是描边 + 色块，只去掉两处高光、换成同一套颜色
  function body(parts) {
    const line = ' stroke="' + LINE + '" stroke-width="1.2" stroke-linejoin="round"';
    return parts.replace(/<path d="M17\.6 32\.4[^>]*>/, '').replace(/<ellipse cx="42\.6" cy="25\.6"[^>]*>/, '')   // 背上、额头两处高光
      .replace(/<circle cx="4[29]\.6" cy="28\.3"[^>]*>/g, '').replace(/<circle cx="4[29]\.1" cy="28\.8" r="0?\.6"[^>]*>/g, '')   // 眼睛里的高光、瞳孔
      .replace(/(<rect [^>]*rx="2\.45" fill=")[^>]*>/g, '$1#b9667a"/>')   // 腿：和羊一样一截纯色
      .replace(/ stroke="#d97a90" stroke-width="1" stroke-linejoin="round"/, '').replace(/ stroke="#e0849a" stroke-width="1\.[34]" stroke-linejoin="round"/g, line).replace(/#e0849a/g, LINE)
      .replace(/fill="#e48a9c"/g, 'fill="' + SKIN + '"' + line).replace(/#f2a6b3/g, SKIN).replace(/#c96a80/g, EARIN).replace(/#a32c25/g, RED).replace(/#ea8fa2/g, SNOUT).replace(/#e9788d" opacity="\.6/g, CHEEK).replace(/#8e3348/g, NOSE);
  }
  PG.body = (parts) => body(parts);   // 送猪那只（牌桌上扔的、互动面板图标）
  // 小脸（横屏提示、游客头像）：扁平的脸本来就简单，缩小也看得清，直接用同一张
  PG.small = (m) => head(ALIAS[m] || m || 'mad');
  PG.guest = () => '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#dde6f2"/><g transform="translate(6.1 8.6) scale(.37)">' + head('calm') + '</g></svg>';
  PG.flat = { head: (m, hat) => head(ALIAS[m] || m, hat), table, body, walk, sit };   // walk：侧着站的整只（160×126 格），复盘页的小猪
  PG.scene = S;
})(window);
