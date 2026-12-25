/* 拱猪 · 跟着桌布一起换的牌面（2026-12-25 用户：「倾向于这个和背景一起卖，因为只有几张牌特殊」；整副牌都重画了才单独卖）。
 * 只有四张特殊牌（♠Q、♥A、♣10、♦J）有画，别的牌照旧；角上的点数和花色一点不动，主角也不许挨着它们。
 * 哪几处用：手牌、桌上、飞着的、发牌翻开的（gongzhu.js tableCard）；吃牌区小牌、教程、规则、复盘里仍是默认牌面。?gzcf=0 关掉。
 * 千里江山：四张牌底下是同一卷青绿山（画法同桌布 felt/jiangshan-*.svg），按 ♠Q ♥A ♣10 ♦J 挨着放山连得上；
 * 猪从山后探头、蹄子搭在山头，红心是山间落日，三叶草长在山头，羊卧在山上、羊毛是一朵祥云。
 * 坐标：整张牌 100×143。样式（手牌里往下让、明牌换 ×4、枯叶）在 gongzhu.css「牌面跟着桌布」。 */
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
  const sheep = () => cloud([[43, 105, 11], [47, 90, 11], [57, 78, 12.5], [71, 78, 12], [82, 90, 11.5], [83, 106, 10], [71, 110, 10], [57, 110, 12], [64, 94, 19]], 3.4) +
    curl(64, 89, 1.05, 1, 1.9) + curl(79, 97, .72, 1, 1.8) + curl(56, 104, .6, 0, 1.7) + sheepHead(36, 85, -4);

  const DRAW = {
    [PIG]: (k, x) => sub('<g transform="translate(9 43) scale(.586)">' + x.pig + '</g>') + mt(hills(k, 0, 'far') + hills(k, 0, 'mid') + hills(k, 0, 'near') + hoof(24.5, 106.5, -8) + hoof(76.5, 102.5, 8)),
    [HEART]: (k, x) => sub('<circle class="glow" cx="50" cy="78" r="45" fill="url(#g' + k + ')"/><g transform="translate(13.5 45.5) scale(.73)"><path d="' + HEART_D + '" fill="url(#s' + k + ')"/><g class="xx">' + x.text('×2', 50, 55, 34, 'fill="#fff4e2"') + '</g></g>') +
      mt(hills(k, 100, 'far') + hills(k, 100, 'mid') + hills(k, 100, 'near')),
    [CLUB]: (k, x) => mt(hills(k, 200, 'far')) + sub('<g transform="translate(9 38.7) scale(.683)"><g class="x2">' + x.dbl.three + '</g><g class="x4">' + x.dbl.four + '</g></g>') + mt(hills(k, 200, 'mid') + hills(k, 200, 'near')),
    [SHEEP]: (k) => mt(hills(k, 300, 'far')) + sub(sheep()) + mt(hills(k, 300, 'mid') + hills(k, 300, 'near')),
  };
  function jiangshan(c, x) {
    if (!DRAW[c] || (c === PIG && !x.pig) || (c === CLUB && !x.dbl)) return '';   // 猪 / 三叶草那份画没加载到：这张照旧用默认牌面
    const k = 'cf' + (++seq);   // 渐变的 id 每张各用各的：同一张牌同时画两份（飞着的替身）时，先被拿掉的那份不影响另一份
    return '<span class="gz-skin' + (c === CLUB ? ' gz-dbl' : '') + '"><svg viewBox="0 0 100 143" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>' +
      grad('m' + k, [[0, '#2b7795'], [.45, '#569f96'], [.85, '#a9c79c'], [1, '#cfd8ad']]) + grad('n' + k, [[0, '#2a7a6b'], [.6, '#6ba987'], [1, '#b3cda0']]) +
      (c === HEART ? grad('s' + k, [[0, '#d5432d'], [1, '#e8774f']]) + '<radialGradient id="g' + k + '"><stop offset=".55" stop-color="#f0a272" stop-opacity=".3"/><stop offset="1" stop-color="#f0a272" stop-opacity="0"/></radialGradient>' : '') +
      '</defs>' + DRAW[c](k, x) + '</svg></span>';
  }

  const SKINS = { vip: jiangshan };   // 桌布 id（gongzhu-shop-pv.js CAT.felt）→ 画法
  root.GongzhuCardSkin = {
    CARDS: [PIG, HEART, CLUB, SHEEP],
    has: (felt) => ON && !!SKINS[felt],
    // x = { text: 牌面数字的画法, dbl: 三叶草 { three, four }, pig: 猪头 }，都由 gongzhu.js 给，和默认牌面是同一份画
    face: (felt, c, x) => (ON && SKINS[felt] ? SKINS[felt](c, x) : ''),
  };
})(window);
