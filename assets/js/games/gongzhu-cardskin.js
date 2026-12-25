/* 拱猪 · 牌面：一整副 52 张换一种画法，商店「牌面」那一类单独卖，配哪块桌布都行（2026-12-25 用户：整副都重新设计了才单独卖；普通牌的花色要「保持原先板正的样子」、摆在正中）。
 * 哪几处用：手牌、桌上、飞着的、发牌翻开的（gongzhu.js tableCard）；吃牌区小牌、教程、规则、复盘里仍是默认牌面。?gzcf=0 整个关掉。
 * 千里江山（画法同桌布 felt/jiangshan-*.svg：青绿山、金线勾边）：
 *   ♠Q ♥A ♣10 ♦J —— 底下是同一卷青绿山，按这个次序挨着放山连得上；猪从山后探头、蹄子搭在山头，红心是山间落日，三叶草长在山头，羊卧在山上、羊毛是一朵祥云；
 *   J 江上一叶舟、Q 山间一座亭、K 主峰飞瀑和落日，每门一种矿物颜料：♠ 石青、♥ 朱砂、♣ 石绿、♦ 赭石；
 *   2–10 和 ♠A ♣A ♦A —— 大花色就是默认牌面那一个（原形原色），这里只画脚下的山，点数越大山越高。
 * 晴山、荷塘、雪地、麦田四套在 gongzhu-cardskin2.js。
 * 角上的点数和花色一点不动，画也不许挨着花色。坐标：整张牌 100×143。样式（手牌里往下让、明牌换 ×4、枯叶）在 gongzhu.css「牌面」。 */
(function (root) {
  'use strict';
  const ON = !/[?&]gzcf=0/.test(location.search);
  const PIG = 10, HEART = 25, SHEEP = 35, CLUB = 47;
  const GOLD = '#c79a3e', WOOL = '#fdf6e6', FUR = '#4b3a34', FOOT = 146;
  const n = (v) => +(+v).toFixed(2);
  let seq = 0;

  /* ── 青绿山 ── */
  const grad = (id, stops) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' + stops.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
  function curve(p) {
    let d = 'M' + n(p[0][0]) + ' ' + n(p[0][1]);
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(n).join(' ');
    }
    return d;
  }
  // 一座山：x 山顶、h 高、w 半宽；山身渐变 + 金线轮廓 + 四道皴线（vein = 0 不画）
  function peak(x, h, w, fill, edge, vein) {
    const y = FOOT - h, b = FOOT + 2, at = (k) => FOOT - h * k;
    const d = curve([[x - w, b], [x - w * .72, at(.22)], [x - w * .42, at(.5)], [x - w * .24, at(.74)], [x - w * .09, y + h * .05], [x + w * .02, y], [x + w * .13, y + h * .07], [x + w * .27, at(.68)], [x + w * .5, at(.42)], [x + w * .78, at(.18)], [x + w, b]]);
    const line = (a, k, l) => 'M' + n(x + w * a) + ' ' + n(at(k)) + 'q' + n(w * l * .35) + ' ' + n(h * .13) + ' ' + n(w * l) + ' ' + n(h * .34);
    return '<path d="' + d + 'Z" fill="url(#' + fill + ')"/><path d="' + d + '" fill="none" stroke="' + GOLD + '" stroke-width="' + edge + '" stroke-linejoin="round"/>' +
      (vein ? '<path d="' + line(0, .84, -.13) + line(.07, .76, .12) + line(-.22, .5, -.12) + line(.25, .46, .13) + '" fill="none" stroke="' + GOLD + '" stroke-width="' + vein + '" stroke-linecap="round" opacity=".65"/>' : '');
  }
  // 整卷 0–400，一张牌占 100：[山顶 x, 高, 半宽]。far 远处青山，mid / near 前面的绿山头（挡住主角的下半截）
  const HILLS = {
    far: [[-2, 54, 42], [101, 62, 44], [199, 56, 42], [301, 64, 44], [402, 50, 40]],
    mid: [[50, 35, 46], [127, 40, 32], [273, 38, 32], [372, 38, 42]],
    near: [[24, 38, 38], [77, 42, 32], [152, 37, 48], [250, 37, 52], [341, 36, 46], [388, 26, 30]],
  };
  const hills = (k, at, row) => HILLS[row].filter(([x, , w]) => x + w > at - 30 && x - w < at + 130)
    .map(([x, h, w]) => peak(x - at, h, w, (row === 'far' ? 'm' : 'n') + k, row === 'far' ? 1.7 : 1.6, row === 'far' ? 1 : row === 'near' ? .8 : 0)).join('');
  const mt = (h) => '<g class="mt">' + h + '</g>', sub = (h) => '<g class="sub">' + h + '</g>';

  /* ── 主角 ── */
  const hoof = (x, y, r) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M-7.5 5C-8.5-3-5-7.5 0-7.5S8.5-3 7.5 5Q0 8-7.5 5Z" fill="#f7b9c4" stroke="#c47a8b" stroke-width="1.9"/>' +
    '<path d="M-7.3 2.5Q0-1 7.3 2.5C8 7.5 5 10 0 10S-8 7.5-7.3 2.5Z" fill="#a9566b"/><path d="M0 4.5V9.5" stroke="#7f3d50" stroke-width="1.3" stroke-linecap="round"/></g>';
  const HEART_D = 'M50 89C20 67 3 51 3 30 3 15 15 4 29 4c9 0 16 5 21 13 5-8 12-13 21-13 14 0 26 11 26 26 0 21-17 37-47 59Z';
  // 羊毛 = 祥云：一串圆，先描金边再盖白
  const cloud = (list, w) => {
    const dots = (t) => list.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + t + '/>').join('');
    return '<g fill="none" stroke="' + GOLD + '">' + dots(' stroke-width="' + w + '"') + '</g><g fill="' + WOOL + '">' + dots('') + '</g>';
  };
  const curl = (x, y, s, flip, w) => '<path transform="translate(' + x + ' ' + y + ') scale(' + (flip ? -s : s) + ' ' + s + ')" d="M-9 6C-13-3-4-11 4-7.5 11-4 9.5 6 2 6-4 6-5-2 .5-2.5" fill="none" stroke="' + GOLD + '" stroke-width="' + n(w / s) + '" stroke-linecap="round"/>';
  function sheepHead(x, y, r) {
    const two = (f) => f(-1) + f(1);
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')">' +
      '<path d="M-13-7C-22-12-31-9-32-3-26 3-17 2-12-1ZM13-7C22-12 31-9 32-3 26 3 17 2 12-1Z" fill="' + FUR + '"/><path d="M-16-5.5C-21-7.5-26-6.5-28-4M16-5.5C21-7.5 26-6.5 28-4" stroke="#8a6a5c" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<path d="M0-22C11-22 16-13 15.5-3 15 9 9 19 0 19S-15 9-15.5-3C-16-13-11-22 0-22Z" fill="' + FUR + '"/>' +
      cloud([[-8.5, -21, 7], [8.5, -21, 7], [0, -25.5, 8]], 3) + '<path d="M0-30 4.2-24 0-18-4.2-24Z" fill="#c8402f"/>' +
      two((s) => '<ellipse cx="' + 6.4 * s + '" cy="-3" rx="4.3" ry="4.6" fill="#fff"/><circle cx="' + n(6.4 * s + .7) + '" cy="-2.2" r="2.4" fill="#1d1b18"/><ellipse cx="' + 10.3 * s + '" cy="5" rx="3.1" ry="2" fill="#d9786c" opacity=".75"/>') +
      '<path d="M-4 9.5Q0 13.5 4 9.5" stroke="#ecd0bd" stroke-width="2" fill="none" stroke-linecap="round"/></g>';
  }
  const sheepBody = (more) => cloud([[43, 105, 11], [47, 90, 11], [57, 78, 12.5], [71, 78, 12], [82, 90, 11.5], [83, 106, 10], [71, 110, 10], [57, 110, 12], [64, 94, 19]].concat(more || []), 3.4) +
    curl(64, 89, 1.05, 1, 1.9) + curl(79, 97, .72, 1, 1.8) + curl(56, 104, .6, 0, 1.7);
  const sheep = () => sheepBody() + sheepHead(36, 85, -4);

  const DRAW = {
    [PIG]: (k, x) => sub('<g transform="translate(9 43) scale(.586)">' + x.pig + '</g>') + mt(hills(k, 0, 'far') + hills(k, 0, 'mid') + hills(k, 0, 'near') + hoof(24.5, 106.5, -8) + hoof(76.5, 102.5, 8)),
    [HEART]: (k, x) => sub('<circle class="glow" cx="50" cy="78" r="45" fill="url(#g' + k + ')"/><g transform="translate(13.5 45.5) scale(.73)"><path d="' + HEART_D + '" fill="url(#s' + k + ')"/><g class="xx">' + x.text('×2', 50, 55, 34, 'fill="#fff4e2"') + '</g></g>') +
      mt(hills(k, 100, 'far') + hills(k, 100, 'mid') + hills(k, 100, 'near')),
    [CLUB]: (k, x) => mt(hills(k, 200, 'far')) + sub('<g transform="translate(9 38.7) scale(.683)"><g class="x2">' + x.dbl.three + '</g><g class="x4">' + x.dbl.four + '</g></g>') + mt(hills(k, 200, 'mid') + hills(k, 200, 'near')),
    [SHEEP]: (k) => mt(hills(k, 300, 'far')) + sub(sheep()) + mt(hills(k, 300, 'mid') + hills(k, 300, 'near')),
  };

  /* ── 普通牌 ── 四门 = 画里四种矿物颜料：♠ 石青、♥ 朱砂、♦ 赭石、♣ 石绿（次序同牌的编号） */
  const PIGMENT = [
    { far: ['#2a7196', '#6ba3b4', '#cbdcd6'], near: ['#2c6f92', '#74aabb', '#bcd5d2'], pale: ['#9cc0cc', '#dbe8e4'], pale2: ['#76a9bb', '#cfe0dc'], sun: ['#d8492f', '#f0a272', '#f0a272'], roof: ['#1d5674', '#3f8fab'] },
    { far: ['#c9573f', '#e59a7a', '#f5dcc6'], near: ['#cf6248', '#eaa384', '#f5d8c0'], pale: ['#f0c0a9', '#faeadd'], pale2: ['#e8a78b', '#f8e0cf'], sun: ['#e79a2e', '#f7d58c', '#f3c877'], roof: ['#a9382a', '#d8694c'] },
    { far: ['#b2702c', '#d6a55c', '#f0deb5'], near: ['#b97a35', '#dcb06a', '#f0dcae'], pale: ['#ecd0a0', '#f8efda'], pale2: ['#deb878', '#f5e6c6'], sun: ['#d8492f', '#f0a272', '#f0a272'], roof: ['#985420', '#cf8c40'] },
    { far: ['#2a7a6b', '#6ba987', '#cfdcb4'], near: ['#2f7f6a', '#7db58f', '#c5d9ae'], pale: ['#a5ccb2', '#e2edd8'], pale2: ['#82b898', '#d5e6c9'], sun: ['#d8492f', '#f0a272', '#f0a272'], roof: ['#1f6555', '#48a084'] },
  ];
  const rnd = (seed) => { let a = seed * 9301 + 49297; return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; }; };
  // 数字牌脚下那一长卷：每门九张 900 宽，山从低到高；两层
  const dip = (x) => .74 + .95 * Math.pow(Math.abs((((x % 100) + 100) % 100) - 50) / 50, 1.6);   // 牌中间是山谷、两边高：大花色留在原来的正中位置，山让着它
  const SCROLL = [0, 1, 2, 3].map((su) => {
    const r = rnd(su * 7 + 3), far = [], near = [];
    for (let x = -20; x < 930; x += 40 + r() * 16) { const k = Math.max(0, Math.min(1, x / 900)); far.push([x, (13 + 10 * k + (r() - .5) * 4) * dip(x), 30 + r() * 10 + 5 * k]); }
    for (let x = -40; x < 930; x += 50 + r() * 22) { const k = Math.max(0, Math.min(1, x / 900)); near.push([x, (9 + 8 * k + (r() - .5) * 4) * dip(x), 34 + r() * 14]); }
    return { far, near };
  });
  const cut = (list, at, fill, edge, vein) => list.filter(([x, , w]) => x + w > at - 20 && x - w < at + 120).map(([x, h, w]) => peak(x - at, h, w, fill, edge, vein)).join('');

  const boat = (k) => {   // 原点 = 吃水线正中
    const L = (t) => [-20 - 3 * Math.sin(Math.PI * t) + 2 * t, -55 + 41 * t], Q = (t) => [12 + 13 * Math.sin(Math.PI * Math.min(1, t * .8 + .1)) + 2 * t, -68 + 51 * t];
    const bat = [.2, .4, .6, .8].map((t) => { const a = L(t), b = Q(t); return 'M' + n(a[0]) + ' ' + n(a[1]) + 'Q' + n((a[0] + b[0]) / 2) + ' ' + n((a[1] + b[1]) / 2 + 2) + ' ' + n(b[0]) + ' ' + n(b[1]); }).join('');
    return '<path d="M-3-4V-72" stroke="#6b4a35" stroke-width="2.200" stroke-linecap="round"/><path d="M-3-73C3-76 8-71 14-74 10-70 5-67-3-68Z" fill="#c8402f"/>' +
      '<path d="M-20-55 12-68C24-54 28-34 23-17L-18-14C-23-27-24-42-20-55Z" fill="url(#r' + k + ')" stroke="' + GOLD + '" stroke-width="1.900" stroke-linejoin="round"/><clipPath id="q' + k + '"><path d="M-20-55 12-68C24-54 28-34 23-17L-18-14C-23-27-24-42-20-55Z"/></clipPath><path clip-path="url(#q' + k + ')" d="' + bat + '" stroke="' + GOLD + '" stroke-width="1.200" fill="none" opacity=".85"/>' +
      '<path d="M8-8C8-19 28-20 29-10Z" fill="#c99a56" stroke="' + GOLD + '" stroke-width="1.300"/><path d="M14-15.500V-8.500M20-17V-9M25-15.500V-9.500" stroke="#8f6632" stroke-width="1.100"/>' +
      '<path d="M-37-13C-24-6 24-6 39-15 35 1 24 8 0 8S-31 2-37-13Z" fill="#6b4a35" stroke="' + GOLD + '" stroke-width="1.700" stroke-linejoin="round"/><path d="M-30-4C-16 1 18 1 32-5" stroke="#8f6a4e" stroke-width="1.500" fill="none" stroke-linecap="round"/>';
  };
  const water = (k, y) => '<path d="M-2 ' + y + 'H102V150H-2Z" fill="url(#w' + k + ')"/>';
  const ripple = (list) => '<path d="' + list.map(([x, y, w]) => 'M' + x + ' ' + y + 'q' + w / 4 + '-2.600 ' + w / 2 + ' 0t' + w / 2 + ' 0').join('') + '" stroke="' + GOLD + '" stroke-width="1.300" fill="none" stroke-linecap="round" opacity=".9"/>';
  const pavilion = (k) => {   // 原点 = 台基底边正中
    const col = (x) => '<path d="M' + x + '-30V-5" stroke="#9c3b2b" stroke-width="3.400"/>';
    return '<path d="M-27-6H27V1H-27Z" fill="#efe3c8" stroke="' + GOLD + '" stroke-width="1.500" stroke-linejoin="round"/>' + col(-20) + col(-8) + col(8) + col(20) +
      '<path d="M-20-13H-8M8-13H20M-20-9H-8M8-9H20" stroke="' + GOLD + '" stroke-width="1.400"/><path d="M-22-32H22V-27.500H-22Z" fill="#9c3b2b" stroke="' + GOLD + '" stroke-width="1.100"/>' +
      '<path d="M-38-39C-33-36-28-37-21-43-11-51-4-58 0-68 4-58 11-51 21-43 28-37 33-36 38-39 35-32 28-30 20-30H-20C-28-30-35-32-38-39Z" fill="url(#r' + k + ')" stroke="' + GOLD + '" stroke-width="1.800" stroke-linejoin="round"/>' +
      '<path d="M0-64C-1-52-4-40-9-31M0-64C1-52 4-40 9-31M-3-57C-7-48-13-39-21-32M3-57C7-48 13-39 21-32" stroke="' + GOLD + '" stroke-width="1.100" fill="none" opacity=".8"/><circle cx="0" cy="-70" r="3.200" fill="' + GOLD + '"/>';
  };
  const puff = (x, y, s, flip) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (flip ? -s : s) + ' ' + s + ')"><path d="M-24 6C-31 6-32-3-25-4-26-12-15-15-11-9-8-18 6-18 8-9 14-14 23-9 21-2 28-3 29 6 22 6Z" fill="' + WOOL + '" stroke="' + GOLD + '" stroke-width="' + n(1.7 / s) + '" stroke-linejoin="round"/>' +
    '<path d="M-19 1C-21-4-14-6-13-2M-4-2C-7-9 3-11 3-5 3-2 0-1-1-3M12 1C11-5 18-5 17-1" fill="none" stroke="' + GOLD + '" stroke-width="' + n(1.2 / s) + '" stroke-linecap="round"/></g>';

  const MAIN = curve([[2, 148], [12, 124], [20, 108], [27, 88], [35, 68], [42, 54], [48.5, 47], [55, 53], [61, 66], [69, 80], [76, 98], [85, 118], [98, 148]]);
  // K 的太阳：和桌布那轮同一种落日（上朱下橙、一圈淡光晕），光晕、日面都压在山后
  const SUN = [79.5, 81, 13.5, 1.55];   // 圆心 x、y、半径、光晕几倍：落在主峰和右边小山之间（用户选的甲）
  const kSun = (k) => '<circle cx="' + SUN[0] + '" cy="' + SUN[1] + '" r="' + n(SUN[2] * SUN[3]) + '" fill="url(#h' + k + ')"/><circle cx="' + SUN[0] + '" cy="' + SUN[1] + '" r="' + SUN[2] + '" fill="url(#u' + k + ')"/>';
  function plain(c, k) {
    const su = Math.floor(c / 13), r = c % 13, P = PIGMENT[su], M = 'm' + k, N = 'n' + k;
    if (r <= 8) return mt(cut(SCROLL[su].far, r * 100, M, 1.1, 0) + cut(SCROLL[su].near, r * 100, N, 1.2, 0));
    if (r === 9) return mt(peak(6, 46, 34, M, 1.6, .9) + peak(97, 40, 34, M, 1.6, .9) + water(k, 117) + '<path d="M-2 117H102" stroke="' + GOLD + '" stroke-width="1.300"/>') + sub('<g transform="translate(50 122) scale(.98)">' + boat(k) + '</g>') +
      mt('<path d="M-2 127C14 124 30 130 50 127S86 124 102 127V150H-2Z" fill="url(#w' + k + ')"/>' + ripple([[6, 131, 22], [40, 129, 30], [76, 134, 20], [18, 138, 26], [56, 139, 24]]));
    if (r === 10) return mt(peak(2, 62, 40, M, 1.7, 1) + peak(99, 54, 40, M, 1.7, 1)) + sub('<g transform="translate(50 115) scale(.98)">' + pavilion(k) + '</g>') + mt('<path d="M-4 132C16 116 34 113.500 50 113.500S84 116 104 132V150H-4Z" fill="url(#n' + k + ')" stroke="' + GOLD + '" stroke-width="1.600"/>');
    if (r === 11) return '<g class="sub">' + kSun(k) + '</g>' + mt(peak(10, 60, 34, N, 1.6, .9) + peak(93, 62, 34, N, 1.6, .9)) + sub('<g transform="translate(0 4)"><path d="' + MAIN + 'Z" fill="url(#' + M + ')"/><path d="M48 62C49 74 45 82 47 94 50 106 47 118 48 142H62C59 126 62 118 59 106 57 96 60 86 56 74 54 69 51 66 48 62Z" fill="#fbfdf8"/>' +
      '<path d="M51 74C53 84 49 92 51 102S51 124 52 138M55 82C56 92 53 98 55 108S56 126 57 138" stroke="' + P.pale[0] + '" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="' + MAIN + '" fill="none" stroke="' + GOLD + '" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M43 63C40 74 41 82 36 92M37 80C34 90 32 96 28 104M41 92C40 102 36 108 35 116M55 60C60 70 60 78 65 88M64 76C67 86 71 92 73 102M64 98C66 106 69 110 71 118" stroke="' + GOLD + '" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".65"/></g>') +
      mt(puff(19, 122, .95, 0) + puff(85, 125, .9, 1) + peak(4, 19, 40, N, 1.6, 0) + peak(52, 15, 56, N, 1.6, .6) + peak(100, 19, 36, N, 1.6, 0));
    return mt(peak(-2, 54, 42, M, 1.7, 1) + peak(101, 56, 42, M, 1.7, 1)) + mt(peak(50, 18, 50, N, 1.6, .7) + peak(12, 24, 34, N, 1.6, 0) + peak(89, 25, 32, N, 1.6, 0));
  }
  function plainDefs(c, k) {
    const su = Math.floor(c / 13), r = c % 13, P = PIGMENT[su], three = (a) => a.length === 3 ? [[0, a[0]], [.5, a[1]], [1, a[2]]] : [[0, a[0]], [1, a[1]]];
    return grad('m' + k, three(r <= 8 ? P.pale : P.far)) + grad('n' + k, three(r <= 8 ? P.pale2 : P.near)) + (r === 9 || r === 10 ? grad('r' + k, three(P.roof)) + grad('w' + k, [[0, P.pale[0]], [1, P.pale[1]]]) : '') +
      (r === 11 ? grad('u' + k, [[0, P.sun[0]], [1, P.sun[1]]]) + '<radialGradient id="h' + k + '"><stop offset="' + n(.9 / SUN[3]) + '" stop-color="' + P.sun[2] + '" stop-opacity=".5"/><stop offset="1" stop-color="' + P.sun[2] + '" stop-opacity="0"/></radialGradient>' : '');
  }

  // 2–10 和三张普通 A：大花色照旧用默认牌面那个；♥A 只有千里江山另画，别的几套也用默认的（id = 哪套牌面）
  const keeps = (c, id) => c === HEART ? !!id && id !== 'shan' : !DRAW[c] && (c % 13 <= 8 || c % 13 === 12);
  function jiangshan(c, k, x) {
    if (!DRAW[c]) {
      return '<span class="gz-skin' + (keeps(c) ? ' is-plain' : '') + (keeps(c) && Math.floor(c / 13) === 2 ? ' is-up' : '') + '"><svg viewBox="0 0 100 143" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>' + plainDefs(c, k) + '</defs>' + plain(c, k) + '</svg></span>';   // ♦ 比别的花色高一截，往上让一点（is-up）
    }
    if ((c === PIG && !x.pig) || (c === CLUB && !x.dbl)) return '';   // 猪 / 三叶草那份画没加载到：这张照旧用默认牌面
    return '<span class="gz-skin' + (c === CLUB ? ' gz-dbl' : '') + '"><svg viewBox="0 0 100 143" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>' +
      grad('m' + k, [[0, '#2b7795'], [.45, '#569f96'], [.85, '#a9c79c'], [1, '#cfd8ad']]) + grad('n' + k, [[0, '#2a7a6b'], [.6, '#6ba987'], [1, '#b3cda0']]) +
      (c === HEART ? grad('s' + k, [[0, '#d5432d'], [1, '#e8774f']]) + '<radialGradient id="g' + k + '"><stop offset=".55" stop-color="#f0a272" stop-opacity=".3"/><stop offset="1" stop-color="#f0a272" stop-opacity="0"/></radialGradient>' : '') +
      '</defs>' + DRAW[c](k, x) + '</svg></span>';
  }

  const SKINS = { shan: jiangshan };   // 牌面 id（gongzhu-shop-pv.js CAT.face）→ 画法
  /* 一张牌的画每次都一样，只有渐变的 id 每张各用各的（同一张牌同时画两份、飞着的替身先被拿掉时，不影响另一份）：
   * 头一次画好存着，以后只换 id（手牌每出一张就整排重画） */
  const MADE = {};
  const face = (id, c, x) => {
    if (!ON || !SKINS[id]) return '';
    const key = id + c, h = MADE[key] || (MADE[key] = SKINS[id](c, 'cf#', x));
    if (!h) delete MADE[key];   // 猪 / 三叶草那份画还没到，下次再试
    return h.split('cf#').join('cf' + (++seq));
  };
  root.GongzhuCardSkin = {
    ON, keeps,
    has: (id) => ON && !!SKINS[id],
    add: (id, draw) => { SKINS[id] = draw; },   // 别的整副牌面在 gongzhu-cardskin2.js，用 kit 里这些零件
    kit: { n, grad, curve, mt, sub, hoof, sheep, sheepBody, sheepHead, GOLD, WOOL, PIG, SHEEP, CLUB },
    // x = { text: 牌面数字的画法, dbl: 三叶草 { three, four }, pig: 猪头 }，都由 gongzhu.js 给，和默认牌面是同一份画
    face,
  };
})(window);
