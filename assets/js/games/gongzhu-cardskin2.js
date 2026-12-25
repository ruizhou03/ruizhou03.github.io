/* 拱猪 · 牌面（第二批）：晴山、荷塘、雪地、麦田，各一整副 52 张，和同名的桌布、牌背一个题目（2026-12-25 用户看过千里江山：「顺着这个思路，多做几套」）。
 * 规矩和千里江山一样（见 gongzhu-cardskin.js 开头，画法的零件也从那里取）：
 *   2–10 和四张 A 的大花色是默认牌面那一个（♥A 也不另画，明了照旧变成写着 ×2 的红心；12-24 用户：另画一个红桃再套景，杂乱），画只在脚下，两边高、中间低，让着花色；一门九张挨着放连成一长卷，点数越大景越多；
 *   画里只留远看认得出的大块：角落、脚下不撒小花、小叶、脚印（12-24 用户：看不清是什么，反而显得脏）；
 *   J Q K 各一幅画；♠Q ♣10 ♦J 画进这块地方的景里；四门用四种颜色（四种花）分开。
 * 每套一个函数 (c 牌, k 渐变 id 的尾巴, x 猪 / 三叶草 / 数字的画法) → 一张牌的画，最后一行登记。坐标：整张牌 100×143；.sub 是主角、.mt 是景，手牌里各自往下让（gongzhu.css「牌面」）。 */
(function (root) {
  'use strict';
  const CS = root.GongzhuCardSkin;
  if (!CS || !CS.ON) return;
  const { n, grad, curve, mt, sub, hoof, sheep, sheepBody, sheepHead, GOLD, WOOL, PIG, SHEEP, CLUB } = CS.kit, keeps = (c) => CS.keeps(c, 'qing');

  /* ══ 几套牌面共用的画法 ══ */
  const RN = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const at3 = (x, y, s, h, r) => '<g transform="translate(' + n(x) + ' ' + n(y) + ')' + (r ? ' rotate(' + n(r) + ')' : '') + (s === 1 ? '' : ' scale(' + (Array.isArray(s) ? s.map(n).join(' ') : n(s)) + ')') + '">' + h + '</g>';
  const pth = (d, f, o) => '<path d="' + d + '" fill="' + f + '"' + (o || '') + '/>';
  const ln = (d, c, w, o) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (o || '') + '/>';
  // 一层地：过几个点、往下填到底，上沿描一道线
  const land = (p, f, c, w) => { const d = curve(p); return pth(d + 'L' + n(p[p.length - 1][0]) + ' 150L' + n(p[0][0]) + ' 150Z', f) + (c ? ln(d, c, w || 1.2) : ''); };
  // 由粗到细的一条：树干、鱼身
  const limb = (p, w0, w1, f, o) => { const L = [], R = []; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (typeof w0 === 'function' ? w0(i / (p.length - 1)) : w0 + (w1 - w0) * i / (p.length - 1)) / 2, x = -(b[1] - a[1]) / l * w, y = (b[0] - a[0]) / l * w; L.push([q[0] + x, q[1] + y]); R.unshift([q[0] - x, q[1] - y]); }); return pth(curve(L) + 'L' + curve(R).slice(1) + 'Z', f, o); };
  const disc = (x, y, r) => 'M' + n(x - r) + ' ' + n(y) + 'a' + n(r) + ' ' + n(r) + ' 0 1 0 ' + n(2 * r) + ' 0a' + n(r) + ' ' + n(r) + ' 0 1 0 ' + n(-2 * r) + ' 0';
  const rad3 = (id, stops, cx, cy, r) => '<radialGradient id="' + id + '" cx="' + (cx == null ? .5 : cx) + '" cy="' + (cy == null ? .5 : cy) + '" r="' + (r || .5) + '">' + stops.map(([o, c, q]) => '<stop offset="' + o + '" stop-color="' + c + '"' + (q == null ? '' : ' stop-opacity="' + q + '"') + '/>').join('') + '</radialGradient>';
  const g2 = (id, a) => grad(id, a.map((c, i) => [n(i / (a.length - 1)), c]));
  // 数字牌：一门九张连成 900 宽的一长卷，v = 0（2）→ 1（10）；牌中间低、两边高，让着大花色
  const lift = (x) => Math.pow(Math.abs((((x % 100) + 100) % 100) - 50) / 50, 1.7);
  const roll = (r, lo, hi, k0, k1, wob, seed) => { const p = []; for (let i = -2; i <= 6; i++) { const X = r * 100 + i * 25, v = Math.max(0, Math.min(1, X / 900)), j = RN(seed + Math.round(X / 25))() - .5; p.push([i * 25, 146 - (lo + (hi - lo) * v) * (k0 + k1 * lift(X)) - j * wob]); } return p; };
  const shell = (c, defs, body, cls) => '<span class="gz-skin' + (keeps(c) ? ' is-plain' : '') + (keeps(c) && Math.floor(c / 13) === 2 ? ' is-up' : '') + (cls || '') + '"><svg viewBox="0 0 100 143" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>' + defs + '</defs>' + body + '</svg></span>';
  // 羊：毛、描边的颜色可换
  const flock = (line, wool, h) => h.split(GOLD).join(line).split(WOOL).join(wool);
  // 整只站着的羊，四条腿踩在地上 / 荷叶上（12-24 用户：荷塘那只像泡在水里、麦田那只被地挡得太多）；sh = 脚下影子的颜色
  const LEGS = [[54, 126, 1], [82, 125, 1], [45, 129, 0], [73, 129, 0]].map(([x, y, b]) => pth('M' + (x - 3) + ' 108H' + (x + 3) + 'L' + n(x + 2.600) + ' ' + (y - 1) + 'Q' + x + ' ' + (y + 1.500) + ' ' + n(x - 2.600) + ' ' + (y - 1) + 'Z', b ? '#3a2b28' : '#4a3733')).join('');
  const stand = (line, wool, sh) => '<ellipse cx="60" cy="127.500" rx="30" ry="4.500" fill="' + sh + '" opacity=".28"/>' + at3(4.500, 9, .92, LEGS + flock(line, wool, sheep()));
  const clover = (x) => '<g class="x2">' + x.dbl.three + '</g><g class="x4">' + x.dbl.four + '</g>';

  /* ══ 晴山：春天的山和花树 ══ ♠ 蓝天下的白花树、♥ 桃花、♦ 迎春、♣ 绿树；J 枝头小鸟、Q 花树秋千、K 花山和一轮暖日（12-24 用户：♠ 别用紫色，要晴朗的蓝；宝塔和晴山桌布不搭，换掉） */
  const QING = [
    { d: '#9cc3e4', m: '#c9e0f4', l: '#f1f8fe', p: '#ffffff', c: '#eeb23f', s: '#8bb6da', far: ['#a6d0ef', '#deeffb'], ink: '#2b74ad', roof: ['#3f8fcb', '#8cc4ea'] },
    { d: '#e58896', m: '#f2aeb6', l: '#fad2d3', p: '#fff3f1', c: '#d65f72', s: '#e795a1', far: ['#f5c9c1', '#fbe8e0'], ink: '#cf6274', roof: ['#c04a55', '#e27f7f'] },
    { d: '#e2a536', m: '#f1c55c', l: '#fae19b', p: '#fff9e0', c: '#d07f22', s: '#e3ab46', far: ['#f6dca6', '#fcf1d9'], ink: '#c98a26', roof: ['#c07a22', '#e6a946'] },
    { d: '#86b07b', m: '#b3d0a3', l: '#e2eed5', p: '#ffffff', c: '#89a93f', s: '#9dbf8e', far: ['#c9dfc0', '#e8f2df'], ink: '#6f9c63', roof: ['#4f8456', '#82b47d'] },
  ];
  const BARK = '#7d5a4e', BARK2 = '#a17b6b';
  const petals = (r, w) => { let d = ''; for (let i = 0; i < 5; i++) { const a = i * 72 * Math.PI / 180, P = (u, v) => n(u * Math.cos(a) - v * Math.sin(a)) + ' ' + n(u * Math.sin(a) + v * Math.cos(a)); d += 'M0 0C' + P(-w * .95, -r * .2) + ' ' + P(-w * 1.05, -r * .95) + ' ' + P(0, -r) + 'C' + P(w * 1.05, -r * .95) + ' ' + P(w * .95, -r * .2) + ' 0 0'; } return d; };
  const flDef = (k, Q) => { const d = petals(5.2, 2.7); return '<g id="f' + k + '"><path d="' + d + '" fill="' + Q.s + '" stroke="' + Q.s + '" stroke-width="1.100" stroke-linejoin="round"/><path d="' + d + '" fill="' + Q.p + '"/><circle r="1.400" fill="' + Q.c + '"/></g>'; };
  const fl = (k, x, y, s, r) => '<use href="#f' + k + '" transform="translate(' + n(x) + ' ' + n(y) + ') rotate(' + n(r || 0) + ') scale(' + n(s) + ')"/>';
  // 一团团花：暗、中、亮三层小圆，各合成一条路径
  function bloomy(list, Q, seed, N) {
    const r = RN(seed), lay = [['', 1, 1.6, 1], ['', 0, 0, .9], ['', -.8, -1.8, .72]];
    list.forEach(([x, y, a, b]) => lay.forEach((L, j) => { L[0] += disc(x + L[1], y + L[2], Math.min(a, b) * .62 * L[3]); for (let i = 0; i < N; i++) { const t = (i + r() * .7) / N * 6.283, q = i % 3 === 2 ? .35 : .78, R = Math.min(a, b) * (.5 - .08 * j + r() * .14); L[0] += disc(x + L[1] + Math.cos(t) * (a - R * .4) * q * L[3], y + L[2] + Math.sin(t) * (b - R * .4) * q * L[3], R); } }));
    return [pth(lay[0][0], Q.d), pth(lay[1][0], Q.m), pth(lay[2][0], Q.l)];
  }
  const CROWN = [[-50, -84, 22, 16], [-30, -106, 23, 17], [2, -122, 27, 18], [32, -110, 23, 17], [52, -86, 22, 16], [-8, -92, 24, 16], [24, -86, 22, 14]];
  function tree(k, Q, x, y, s, seed, nf, small) {
    const P = (a) => a.map(([u, v]) => [x + u * s, y + v * s]);
    const C = bloomy((small ? [[-34, -80, 30, 22], [0, -108, 36, 26], [34, -84, 30, 22]] : CROWN).map(([u, v, a, b]) => [x + u * s, y + v * s, a * s, b * s]), Q, seed, small ? 5 : 7);
    const w = small ? 1.35 : 1, br = [[[[0, 6], [-3, -22], [3, -46], [-2, -78]], 14 * w, 7], [[[0, -38], [-14, -58], [-32, -74], [-48, -82]], 8 * w, 3], [[[1, -44], [16, -62], [34, -74], [50, -84]], 8 * w, 3]].map(([p, a, b]) => limb(P(p), a * s, b * s, BARK)).join('');
    let f = ''; const r = RN(seed + 9), F = [[-52, -88], [-30, -110], [2, -128], [34, -114], [54, -90], [-8, -98], [24, -90], [-18, -122], [16, -108], [-36, -90], [44, -100]];
    for (let i = 0; i < nf; i++) { const c = F[i % F.length]; f += fl(k, x + (c[0] + (r() - .5) * 10) * s, y + (c[1] + (r() - .5) * 8) * s, small ? s * 2.6 : s * 1.75 * (.85 + r() * .3), r() * 72); }
    return C[0] + br + C[1] + C[2] + f;
  }
  const GREEN = ['#a8c484', '#cddcae'], GLINE = '#8fae68';
  const tit = (k, Q) =>   // 枝头小鸟，脸朝左，原点 = 脚踩的地方
    ln('M-3-7L-5 0M4-6L4 0', '#8a5a34', 1.6) +
    pth('M17-22 45-3 40 1.500 36-1 33 4.500 12-9Z', Q.ink) +
    pth('M-23-37C-22-49-9-54 1-48 10-44 19-33 27-19 24-8 12-3 1-4.500-13-6-25-20-23-37Z', 'url(#r' + k + ')') +
    pth('M-22.500-32C-21-17-11-5.500 1-4.500 8-4 14-5.500 18.500-8 14-17 4-22-5-25-12-27-19-28-22.500-32Z', '#fffaf2') +
    pth('M-23-38C-21-33-15-29.500-9-31-3-33-2-39-7-41.500-12-43.500-20-42-23-38Z', '#fffaf2') +
    pth('M2-33C14-33 27-21 34-7 20-7 4-14 2-33Z', Q.ink) + ln('M8-27C15-24 22-18 27-11M7-22C12-18 17-14 22-11', Q.l, 1.3) +
    pth('M-22-40-32-35.500-22-34Z', '#eba23e', ' stroke="#c17a22" stroke-width=".7" stroke-linejoin="round"') +
    '<circle cx="-13.500" cy="-41.500" r="3" fill="#2b2430"/><circle cx="-14.500" cy="-42.500" r="1" fill="#fff"/>' +
    ln('M-11-18Q-8-15.500-5-17M-3-12Q0-9.500 3-11M4-18Q7-15.500 10-17', Q.m, 1.2);
  // K 的画 = 晴山本身：一座花山、山肩后面一轮暖日，山脚一片花林
  const spring = (k, Q) => {
    const hill = [[-10, 126], [6, 110], [19, 88], [30, 67], [40, 58.500], [50, 64], [61, 83], [75, 101], [92, 112], [110, 120]];
    const grove = bloomy([[12, 113, 10, 6.500], [25, 108, 10, 7], [38, 112, 11, 7], [52, 109, 10, 7], [64, 114, 10, 6]], Q, 17, 7);
    return '<circle cx="64" cy="65" r="14.500" fill="#f9bd80" opacity=".3"/><circle cx="64" cy="65" r="9.500" fill="url(#u' + k + ')"/>' +
      land(hill, 'url(#v' + k + ')', Q.d, 1.300) + pth('M40 58.500C45 60 50 63 54 71 60 84 70 97 82 106 72 108 62 106 56 98 50 90 51 82 46 74 43 68 43 63 40 58.500Z', Q.d, ' opacity=".2"') + ln('M35 66C31 76 27 82 20 92M33 80C30 88 26 93 22 98M41 70C41 80 38 88 37 97', Q.l, 1.300) + grove.join('');
  };
  // 秋千：两根绳都系在右边那根横枝上（绳子在枝上绕两圈），竖直垂下来（12-24 用户：有一边的绳子挂在树叶上，不合常理）
  const swing = ln('M62.500 95V113M75.500 94V113', '#a97a3f', 1.500) + ln('M61.400 92.800L61.900 98.300M63.600 92.400L64.100 97.900M74.400 91.400L74.900 96.600M76.600 91L77.100 96.200', '#e0b878', 1.500) + pth('M57.500 112.500H80.500V116H57.500Z', '#c98f52', ' stroke="#8d5f33" stroke-width=".9" stroke-linejoin="round"');
  const turf = (k, dy) => land([[-8, 126 + dy], [18, 121 + dy], [50, 123 + dy], [80, 120 + dy], [108, 126 + dy]], 'url(#e' + k + ')', GLINE, 1.2);
  function qing(c, k, x) {
    const su = Math.floor(c / 13), r = c % 13, Q = QING[su];
    if ((c === PIG && !x.pig) || (c === CLUB && !x.dbl)) return '';
    const defs = g2('h' + k, Q.far) + g2('e' + k, GREEN) + flDef(k, Q) + ([PIG, SHEEP, CLUB].includes(c) || r < 9 ? '' : r === 11 ? g2('u' + k, ['#f59a4e', '#fbc48a']) + g2('v' + k, [Q.m, Q.far[0], Q.far[1]]) : g2('r' + k, Q.roof));
    const back = land([[-8, 104], [14, 96], [38, 108], [64, 112], [86, 98], [108, 102]], 'url(#h' + k + ')', Q.m, 1.1);
    if (c === PIG) return shell(c, defs, mt(back) + sub(at3(9, 43, .586, x.pig)) + mt(tree(k, Q, 7.500, 116, .16, 4, 0, 1) + tree(k, Q, 92.500, 115, .16, 7, 0, 1) + land([[-8, 118], [20, 108], [50, 111], [80, 106], [108, 118]], 'url(#e' + k + ')', GLINE, 1.3) + hoof(26, 108, -8) + hoof(74, 106, 8)));
    if (c === CLUB) return shell(c, defs, mt(back + tree(k, Q, 10, 122, .19, 4, 0, 1) + tree(k, Q, 90, 122, .19, 8, 0, 1)) + sub(at3(9, 38.7, .683, clover(x))) + mt(land([[-8, 122], [22, 116], [50, 113], [78, 117], [108, 122]], 'url(#e' + k + ')', GLINE, 1.3)), ' gz-dbl');
    if (c === SHEEP) return shell(c, defs, mt(back) + mt(land([[-8, 121], [22, 117.500], [50, 120], [80, 116.500], [108, 120]], 'url(#e' + k + ')', GLINE, 1.3)) + sub(stand(Q.ink, '#fffaf0', '#5d7a3c')));
    if (r <= 8) { let t = '';
      for (const e of [r, r + 1]) t += tree(k, Q, e > r ? 91 : 9, 136 - .3 * e, .145 + .003 * e, e * 5 + su, 0, 1);
      return shell(c, defs, mt(land(roll(r, 13, 19, .72, .85, 3, su * 90 + 5), 'url(#h' + k + ')', Q.l, 1) + t + land(roll(r, 9, 13, .82, .5, 2.4, su * 90 + 40), 'url(#e' + k + ')', GLINE, 1))); }
    if (r === 9) { const C = bloomy([[90, 58, 13, 9], [76, 57, 14, 9.5], [92, 49, 16, 10.5], [106, 60, 15, 12]], Q, 12, 7);   // 鸟是主角；树在右边露出半棵：树干从地里长上来，分枝托着花冠，横出一枝给鸟站（12-24 用户：两簇大花看不出长在哪，还喧宾夺主）
      return shell(c, defs, mt(back) + sub(C[0] + limb([[92, 152], [91, 126], [89.500, 106], [91, 84], [93, 60]], 13, 6, BARK) + limb([[90, 90], [83, 77], [76, 64]], 5, 2.500, BARK) + limb([[92, 92], [99, 80], [105, 68]], 5, 2.500, BARK) + limb([[91, 113], [80, 107], [58, 107], [36, 105.500], [12, 108.500]], 8, 2.200, BARK) + limb([[34, 106], [25, 102.500], [19, 98.500]], 2.600, 1.400, BARK) + C[1] + C[2] + at3(45, 104.500, 1.05, tit(k, Q))) + mt(turf(k, 1))); }
    if (r === 10) return shell(c, defs, mt(back) + sub(limb([[45.500, 106], [51.500, 100.500], [62, 95.500], [75, 94], [83.500, 89], [84, 80]], 7, 2.800, BARK) + tree(k, Q, 45, 126, .6, 21, 9) + swing) + mt(turf(k, 1)));
    if (r === 11) return shell(c, defs, mt(land([[-8, 100], [10, 92], [30, 101], [58, 104], [78, 92], [92, 86], [108, 91]], 'url(#h' + k + ')', Q.m, 1.1)) + sub(spring(k, Q)) + mt(tree(k, Q, 86, 129, .4, 21, 0, 1) + tree(k, Q, 5, 130, .25, 4, 0, 1) + turf(k, 1)));
    return shell(c, defs, mt(land([[-8, 107], [10, 111], [29, 123], [50, 130], [71, 123], [90, 111], [108, 107]], 'url(#h' + k + ')', Q.m, 1.1) + tree(k, Q, 9, 133, .17, 4, 0, 1) + tree(k, Q, 91, 133, .17, 8, 0, 1) + land([[-8, 127], [22, 128], [50, 131.5], [78, 128], [108, 127]], 'url(#e' + k + ')', GLINE, 1.2)));
  }

  /* ══ 荷塘：水面、荷叶 ══ 荷花只有真有的颜色（12-24 用户：「不要违背客观规律」，蓝、黄、绿的荷花都不要）：♥ 粉荷、♦ 白瓣粉尖、♠ ♣ 白荷；四门靠水色分：♠ 晴天的蓝、♥ ♦ 青、♣ 绿。
   * J 蜻蜓、Q 一朵大荷花、K 锦鲤跃水，锦鲤也是真有的四种：♠ 白写（黑白）、♥ 红白、♦ 黄金、♣ 丹顶三色。p 花瓣 根 → 尖，s 瓣边，d 蜻蜓，w 水，wl 水纹，koi 花斑深 / 浅、鳍、线、头顶那块 */
  const POND = [
    { p: ['#dfe9dc', '#fafcfa', '#ffffff'], s: '#93abb8', d: '#2d7db6', w: ['#a5d3ef', '#d8edf9'], wl: '#5fa5d2', koi: ['#2c333b', '#57616b', '#dfe6ea', '#3d4852'] },
    { p: ['#e4708b', '#f7b7c2', '#fff1ed'], s: '#cd6480', d: '#b5405f', w: ['#bfe0d9', '#dff0eb'], wl: '#6fb0a4', koi: ['#c93a3a', '#e4655a', '#fbe3dc', '#a8443f'] },
    { p: ['#fff9ec', '#fffaf4', '#fdf0f0', '#f08fab'], s: '#db93a6', d: '#c3701c', w: ['#b3dfe2', '#dcf2f0'], wl: '#63aeb5', koi: ['#d97a1c', '#f0a63a', '#fbdc9c', '#b0641c'] },
    { p: ['#cfe3bd', '#f3f8ec', '#ffffff'], s: '#92b583', d: '#3f8a55', w: ['#aed9b9', '#dcefdd'], wl: '#6bb086', koi: ['#2f3a36', '#55625c', '#e2e9e0', '#42504a', '#cf3f36'] },
  ];
  // 荷叶：斜看的一片，叶心放射叶脉、有个缺口
  function pad(k, x, y, r, rot, q, f) {
    const A = Math.PI / 180, z = q || .36, rn = RN(Math.round(x * 7 + y * 3 + r)), ph = rn() * 6, at = (d, t) => { const w = r * t * (1 + .03 * Math.sin(d * A * 5 + ph)); return [Math.cos((d + rot) * A) * w, Math.sin((d + rot) * A) * w * z]; };
    const P = []; for (let d = 11; d <= 349; d += 26) P.push(at(d, 1));
    const d = curve(P) + 'L0 0Z'; let v = ''; for (let a = 34; a <= 326; a += 36.5) { const m = at(a, .55), t = at(a, .9), b = at(a + 9, .86); v += 'M0 0L' + n(t[0]) + ' ' + n(t[1]) + 'M' + n(m[0]) + ' ' + n(m[1]) + 'L' + n(b[0]) + ' ' + n(b[1]); }
    return at3(x, y, 1, pth(d, '#2f7468', ' opacity=".28" transform="translate(0 ' + n(r * .09) + ')"') + pth(d, 'url(#' + (f || 'e') + k + ')', ' stroke="#4f8f78" stroke-width=".9" stroke-linejoin="round"') + ln(v, '#e4f2d2', n(.4 + r * .014), ' opacity=".75"'));
  }
  const petal = (a, l, w, k, Q, x, y) => '<path transform="translate(' + n(x || 0) + ' ' + n(y || 0) + ') rotate(' + a + ')" d="M0 0C' + [-w * .75, -l * .12, -w * 1.25, -l * .62, 0, -l, w * 1.25, -l * .62, w * .75, -l * .12, 0, 0].map(n).join(' ') + 'Z" fill="url(#p' + k + ')" stroke="' + Q.s + '" stroke-width=".9" stroke-linejoin="round"/>';
  const fan = (L, k, Q, x, y) => L.map(([a, l, w]) => petal(a, l, w, k, Q, x, y)).join('');
  // 一朵小荷花（数字牌、边上）、一个花苞；原点 = 花托
  const lotus = (k, Q, x, y, s) => at3(x, y, s, fan([[-68, 27, 7], [68, 27, 7], [-24, 33, 8], [24, 33, 8], [0, 35, 8], [-46, 30, 8], [46, 30, 8]], k, Q) + fan([[-82, 23, 6.5], [82, 23, 6.5], [-22, 22, 7.5], [22, 22, 7.5]], k, Q, 0, 2.5));
  const budl = (k, Q, x, y, s, r) => at3(x, y, s, fan([[-15, 30, 7], [15, 30, 7], [0, 34, 8.5]], k, Q) + pth('M-6 0C-7-7-4-11-3-13-1-8 0-7 0-5 0-7 1-8 3-13 4-11 7-7 6 0 3 4-3 4-6 0Z', '#8fbb80', ' stroke="#5f9468" stroke-width=".8"'), r);
  const stalk = (d, w) => ln(d, '#5f9468', w) + ln(d, '#a5cd95', n(w * .4), ' transform="translate(-.5 0)"');
  const wave = (k, y, Q) => { const d = 'M-4 ' + y + 'Q9 ' + (y - 2.6) + ' 22 ' + y + 'T48 ' + y + 'T74 ' + y + 'T104 ' + y; return pth(d + 'V150H-4Z', 'url(#w' + k + ')') + ln(d, Q.wl, 1.1); };
  const ring = (x, y, r) => { let d = ''; [[1, -165, -20], [1, 20, 130], [.62, -190, -60], [.62, -10, 110]].forEach(([q, a, b]) => { const f = (t) => n(x + r * q * Math.cos(t * Math.PI / 180)) + ' ' + n(y + r * q * .28 * Math.sin(t * Math.PI / 180)); d += 'M' + f(a) + 'A' + n(r * q) + ' ' + n(r * q * .28) + ' 0 0 1 ' + f(b); }); return ln(d, '#fff', 1.1, ' opacity=".9"'); };
  const dragonfly = (Q) =>   // 侧着飞，原点 = 身子下面
    [[-15, -29, 6], [-32, -21, 6], [21, -29, 6], [5, -34, 6]].map(([x, y, w]) => { const l = Math.hypot(x, y), a = Math.atan2(x, -y) * 180 / Math.PI; return '<path transform="translate(-3 -7) rotate(' + n(a) + ')" d="M0 0C' + [-w * .5, -l * .3, -w * 1.2, -l * .85, -w * .2, -l, w * .9, -l * 1.02, w, -l * .6, 0, 0].map(n).join(' ') + 'Z" fill="#eef8f6" fill-opacity=".86" stroke="' + Q.s + '" stroke-width="1"/>' + '<path transform="translate(-3 -7) rotate(' + n(a) + ')" d="M0-3V' + n(-l * .86) + '" stroke="' + Q.s + '" stroke-width=".6" opacity=".7"/>'; }).join('') +
    ln('M0-6C12-6 24-9 41-16', Q.d, 3.4) + ln('M9-6.200L9.500-6.300M18-8L18.500-8.200M27-10.600L27.500-10.800', '#fff', 1.5, ' opacity=".75"') + '<ellipse cx="-3" cy="-6.500" rx="8" ry="4.800" fill="' + Q.d + '"/><circle cx="-13" cy="-7" r="4.600" fill="' + Q.d + '"/><circle cx="-15" cy="-8.500" r="2.200" fill="#fff"/><circle cx="-15.500" cy="-8.300" r="1.100" fill="#23211f"/>';
  function koi(k, Q) {   // 跃出水面，头朝左上；尾巴在前面那层水后头
    const F = Q.koi[2], D = Q.koi[3];
    const S = [[78, 134], [83, 109], [81, 90], [72, 75], [58, 66], [42, 64], [27, 69]], W = (t) => [7, 10, 17, 24, 27.5, 26, 17][Math.round(t * 6)];
    const body = limb(S, W, 0, 'url(#v' + k + ')', ' stroke="' + D + '" stroke-width="1.4" stroke-linejoin="round"'), d = body.match(/ d="([^"]+)"/)[1];
    const head = 'M29 60.500C20 60 13 65 12.500 70.500 13 76.500 20 80 30 77.500Z';
    let sc = ''; [[42, 58], [42, 66], [50, 60.500], [50, 69], [58, 60], [58, 68], [66, 66], [64, 74], [73, 74], [70, 82], [79, 84], [76, 91], [83, 95], [79, 101]].forEach(([x, y], i) => { const a = i < 6 ? 0 : i < 10 ? 38 : 66, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), P = (u, v) => n(x + u * c - v * s) + ' ' + n(y + u * s + v * c); sc += 'M' + P(3, -4.500) + 'Q' + P(-3, 0) + ' ' + P(3, 4.500); });
    return pth('M46 53C52 42 68 42 82 58 88 65 91 74 91 82 86 76 78 68 70 63 62 58 54 54 46 53Z', F, ' stroke="' + D + '" stroke-width="1.3" stroke-linejoin="round"') + ln('M56 48L58 55M66 49L67 58M76 56L74 64M84 66L80 70', D, .9, ' opacity=".6"') +
      pth(head, 'url(#v' + k + ')', ' stroke="' + D + '" stroke-width="1.4" stroke-linejoin="round"') + body + '<clipPath id="c' + k + '"><path d="' + d + '"/><path d="' + head + '"/></clipPath>' +
      '<g clip-path="url(#c' + k + ')">' + pth('M22 56C30 54 38 57 37 63 36 69 27 69 21 67Z', Q.koi[4] || 'url(#x' + k + ')') + pth('M46 50C58 50 67 55 66 64 64 72 53 72 48 66 45 61 44 55 46 50ZM74 66C84 70 91 82 88 92 82 98 76 90 73 83 71 76 70 70 74 66ZM78 104C84 102 90 106 90 112 86 116 78 114 76 110Z', 'url(#x' + k + ')') + ln(sc, D, .9, ' opacity=".55"') + '</g>' +
      ln('M33 60.500C36 66 36 72 32 77', D, 1.2) + pth('M44 76C40 86 43 95 51 99 54 92 55 84 52 77Z', F, ' stroke="' + D + '" stroke-width="1.2" stroke-linejoin="round"') + ln('M47 80C46 86 47 91 50 95M50 80C50 85 50 89 51.500 92', D, .8, ' opacity=".6"') + pth('M70 88C64 94 63 101 66 106 71 102 74 97 75 92Z', F, ' stroke="' + D + '" stroke-width="1.1" stroke-linejoin="round"') +
      '<circle cx="23" cy="67" r="3" fill="#fff" stroke="' + D + '" stroke-width=".8"/><circle cx="22.500" cy="67" r="1.600" fill="#23211f"/>' + ln('M14 74C10 76 9 80 10 84M18 77.500C15 81 15 85 17 88', D, 1.1);
  }
  const splash = (Q) => '<g fill="#eaf7f4" stroke="' + Q.wl + '" stroke-width="1">' + pth('M58 128C56 120 52 116 48 114 55 114 61 117 64 124 65 116 63 110 60 106 67 109 71 116 72 126Z', '#eaf7f4') + pth('M106 128C104 121 102 116 104 110 98 112 94 118 93 127Z', '#eaf7f4') + '<circle cx="48" cy="107" r="2"/><circle cx="56" cy="102" r="1.500"/><circle cx="96" cy="106" r="1.700"/></g>';
  function pond(c, k, x) {
    const su = Math.floor(c / 13), r = c % 13, Q = POND[su];
    if ((c === PIG && !x.pig) || (c === CLUB && !x.dbl)) return '';
    const defs = g2('w' + k, Q.w) + g2('p' + k, (c === CLUB ? POND[1] : Q).p.slice().reverse()) + g2('e' + k, ['#a6d29a', '#5fa083']) + (r === 11 ? g2('v' + k, ['#fffdf6', '#f6ead6']) + g2('x' + k, Q.koi.slice(0, 2)) : '');
    if (c === PIG) return shell(c, defs, sub(at3(9, 45, .586, x.pig)) + mt(wave(k, 114, Q) + pad(k, 22, 121, 27, -30, .3) + pad(k, 80, 119, 25, 200, .3) + hoof(26, 113, -8) + hoof(74, 111, 8) + ring(52, 133, 24)));
    if (c === CLUB) return shell(c, defs, sub(at3(9, 38.7, .683, clover(x))) + mt(wave(k, 111.500, Q) + ring(59, 114.500, 11) + '<ellipse cx="34" cy="129" rx="14" ry="3" fill="' + Q.wl + '" opacity=".4"/>' + lotus(k, POND[1], 34, 129, .5)), ' gz-dbl');   // 三叶草从水里长出来，脚下不垫荷叶（用户：像是只长在荷叶上）；一朵粉荷点缀，白的缩小了和水纹混在一起
    if (c === SHEEP) return shell(c, defs, mt(wave(k, 111, Q)) + sub(pad(k, 53, 126, 47, 165, .25) + stand('#8a7a5c', '#fffdf6', '#2f7468')) + mt(ring(50, 140, 18)));
    const side = (x, u, a) => pad(k, x, 134, 16 + 2 * u, a, .3) + lotus(k, Q, x, 131.500, .44 + .08 * u);   // 一边一朵整的荷花，托着一片叶
    if (r <= 8) return shell(c, defs, mt(wave(k, 129, Q) + side(14, r / 9, r * 77) + side(86, (r + 1) / 9, r * 77 + 77)));
    if (r === 9) return shell(c, defs, mt(wave(k, 119, Q)) + sub(at3(46.500, 97, 1.1, dragonfly(Q), -2)) + mt(pad(k, 74, 131, 24, 200, .3) + stalk('M78 129C80 124 80 121 79 118', 2.200) + budl(k, Q, 79, 118.500, .5, 4) + ring(25, 134, 17)));   // 蜻蜓是主角，小荷让到右下（12-24 用户：荷花和蜻蜓连成一片了）
    if (r === 10) return shell(c, defs + rad3('y' + k, [[0, '#f8e694'], [.6, '#e8cd64'], [1, '#c9a63d']], .42, .3, .8), mt(wave(k, 119, Q)) + sub(pad(k, 50, 119, 43, 75, .26) + fan([[-82, 44, 10.5], [82, 44, 10.5], [-55, 53, 12.5], [55, 53, 12.5], [-28, 62, 13.5], [28, 62, 13.5], [0, 66, 14]], k, Q, 50, 113) + '<ellipse cx="50" cy="92.500" rx="16.500" ry="11" fill="#b08c33"/><ellipse cx="50" cy="90.500" rx="16.500" ry="11" fill="url(#y' + k + ')"/>' + [[42, 88], [50, 86], [58, 88], [45, 94], [55, 94]].map(([a, b]) => '<ellipse cx="' + a + '" cy="' + b + '" rx="2.100" ry="1.500" fill="#77802f"/>').join('') + fan([[-62, 36, 11], [62, 36, 11], [-31, 27, 11], [31, 27, 11], [0, 22, 10.5]], k, Q, 50, 119)) + mt(ring(50, 138, 22)));
    if (r === 11) return shell(c, defs, mt(wave(k, 118, Q)) + sub(koi(k, Q) + splash(Q)) + mt(wave(k, 128, Q) + ring(80, 134, 22) + pad(k, 27, 134, 21, 20, .28)));
    return shell(c, defs, mt(wave(k, 129, Q) + side(14, 1, 40) + side(86, 1, 160)));
  }

  /* ══ 雪地：雪坡和压着雪的松树 ══ 四门四种天色：♠ 冰蓝、♥ 霞红、♦ 暖橙、♣ 松绿（松树都是绿的，p）；J 拉柴的雪橇、Q 亮着灯的木屋、K 雪人 */
  const SNOW = [
    { p: ['#3f7d92', '#2d6276'], t: '#4d7ea9', t2: '#38648d', k: '#86aed0', sh: ['#dbe8f3', '#bfd5e8'], nr: ['#ffffff', '#dfeaf4'], l: '#84a9c8' },
    { p: ['#4b8468', '#356850'], t: '#c4575c', t2: '#a03f48', k: '#e08a88', sh: ['#fae3e1', '#f1c9c8'], nr: ['#ffffff', '#fae6e5'], l: '#d99a9c' },
    { p: ['#66895a', '#4c6e43'], t: '#d18d38', t2: '#ad7125', k: '#ecb970', sh: ['#fcefd8', '#f3d9ae'], nr: ['#ffffff', '#fbf0dc'], l: '#dcb273' },
    { p: ['#3e897b', '#2c6b60'], t: '#3e897b', t2: '#2c6b60', k: '#7fb8a9', sh: ['#dcece6', '#bddad0'], nr: ['#ffffff', '#e1efea'], l: '#84b5a7' },
  ];
  const WOOD = '#9a6b4c', WOOD2 = '#6f4a35';
  const spruce = (Q, x, y, s) => at3(x, y, s, pth('M-3.500 4V-14H3.500V4Z', '#7d6455') + [[-9, 27, -46], [-30, 21.500, -64], [-50, 15.500, -84]].map(([b, w, t]) => {
    const f = (k, h) => n(w * k) + ' ' + n(h), L = 'C' + f(-.6, b - 7) + ' ' + f(-.28, t + (b - t) * .45) + ' 0 ' + t + 'Z', R = 'M0 ' + t + 'C' + f(.28, t + (b - t) * .45) + ' ' + f(.6, b - 7) + ' ' + w + ' ' + (b - 1);
    const hem = 'Q' + f(.82, b + 3) + ' ' + f(.62, b) + 'Q' + f(.45, b + 4) + ' ' + f(.24, b + 1);
    return pth(R + hem + 'Q0 ' + (b + 5) + ' ' + f(-.24, b + 1) + 'Q' + f(-.45, b + 4) + ' ' + f(-.62, b) + 'Q' + f(-.82, b + 3) + ' ' + f(-1, b - 1) + L, Q.p[0]) + pth(R + hem + 'Q' + f(.12, b + 3) + ' 0 ' + (b + 3) + 'Z', Q.p[1]) +
      pth(R + 'Q' + f(.7, b - 3) + ' ' + f(.58, b - 7) + 'Q' + f(.42, b - 2) + ' ' + f(.28, b - 9) + 'Q' + f(.1, b - 3) + ' ' + f(-.08, b - 10) + 'Q' + f(-.28, b - 4) + ' ' + f(-.4, b - 9) + 'Q' + f(-.6, b - 3) + ' ' + f(-1, b - 1) + L, '#fdfefe', ' stroke="' + Q.l + '" stroke-width="1.100" stroke-linejoin="round"');
  }).join(''));
  const sled = (Q) => {   // 原点 = 地面正中
    const o = ' stroke="' + WOOD2 + '" stroke-width="1.2"', log = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="7.600" fill="#e6c08d"' + o + '/><circle cx="' + x + '" cy="' + y + '" r="4.600" fill="none" stroke="#b98552" stroke-width="1.100"/><circle cx="' + x + '" cy="' + y + '" r="1.700" fill="#b98552"/>';
    return ln('M-26-16L-29-3M-2-16V-3M20-16L25-3', WOOD2, 2.6) + log(-22, -27.6) + log(-6.500, -27.6) + log(9, -27.6) + log(-14.200, -40.800) + log(1.200, -40.800) +
      pth('M-22.500-41C-22-49-17-51-13-50-9-50.500-7-47-6.500-45-5-49-1-51 3-50 8-49.500 10-45 9.500-41 7-43 5-40.500 2-42 0-43-2-40-5-42-8-43.500-10-40-13-42-16-43.500-19-40-22.500-41Z', '#fff', ' stroke="' + Q.l + '" stroke-width="1.1" stroke-linejoin="round"') +
      pth('M-34-20.500H24V-15.500H-34Z', Q.t, ' stroke="' + Q.t2 + '" stroke-width="1.2" stroke-linejoin="round"') + ln('M-40-2.500H28C40-2.500 45-13 39-20 35-24 29-21 31-16.500', Q.t2, 4.4) + ln('M-39-3.300H28C38-3.300 42-12 37.500-18', Q.t, 1.8) + ln('M39-19C46-14 47-5 58 0', '#b98a5a', 1.7);
  };
  const cabin = (Q) => {   // 原点 = 地面正中
    const o = ' stroke="' + WOOD2 + '" stroke-width="1.2" stroke-linejoin="round"';
    return pth('M13-52V-70H22V-46Z', '#b98a74', o) + pth('M11-69.500C11-74 24-74 24-69.500 24-67 11-67 11-69.500Z', '#fff', ' stroke="' + Q.l + '" stroke-width="1"') +
      pth('M-30-33L0-59 30-33V0H-30Z', WOOD, o) + ln('M-29-26H29M-29-19.500H29M-29-13H29M-29-6.500H29M-22-39H22M-14-46H14', WOOD2, 1, ' opacity=".55"') +
      pth('M-20 0V-22H-5V0Z', Q.t, ' stroke="' + Q.t2 + '" stroke-width="1.2" stroke-linejoin="round"') + ln('M-15-21V-1M-10-21V-1', Q.t2, .9) + '<circle cx="-7.500" cy="-10.500" r="1.200" fill="#f5d27a"/>' +
      pth('M4-24H23V-8H4Z', '#ffdf86', ' stroke="' + WOOD2 + '" stroke-width="2.200" stroke-linejoin="round"') + ln('M13.500-24V-8M4-16H23', WOOD2, 1.4) + pth('M2-7.500C6-10.500 21-10.500 25-7.500V-5H2Z', '#fff', ' stroke="' + Q.l + '" stroke-width=".9"') + '<circle cx="0" cy="-40" r="4.600" fill="#ffdf86"' + o + '/>' + ln('M0-44.500V-35.500M-4.500-40H4.500', WOOD2, 1) +
      pth('M-40-26L0-61 40-26 36-21 0-52-36-21Z', Q.t, ' stroke="' + Q.t2 + '" stroke-width="1.200" stroke-linejoin="round"') +
      pth('M-41-28C-37-33-8-62-3-65-1-66.500 1-66.500 3-65 8-62 37-33 41-28 43-25 39-22 36.500-25 34-27 32-24 29-28.500 26-32 24-28 20-34 17-38 15-35 12-40 9-44 5-42 0-50-5-42-9-44-12-40-15-35-17-38-20-34-24-28-26-32-29-28.500-32-24-34-27-36.500-25-39-22-43-25-41-28Z', '#fff', ' stroke="' + Q.l + '" stroke-width="1.200" stroke-linejoin="round"');
  };
  const snowman = (k, Q) => {   // 原点 = 地面正中。围巾绕脖子整整一圈：后半圈在头后面、前半圈压住下巴，侧边打结（12-24 用户：原来那条没有围住）
    const K = knit([Q.t, Q.t2, Q.k, '#fbf1de', Q.t2]);
    return ln('M-20-38L-39-51M-32-46.500L-34-54M20-38L39-51M32-46.500L35-54', WOOD2, 2.4) + '<circle cx="0" cy="-22" r="25" fill="url(#b' + k + ')" stroke="' + Q.l + '" stroke-width="1.3"/>' +
      K.band([[-17, -39], [-18.500, -45], [-9, -50], [9, -50], [18.500, -45], [17, -39]], () => 8, Q.t2) +
      '<circle cx="0" cy="-53" r="17.500" fill="url(#b' + k + ')" stroke="' + Q.l + '" stroke-width="1.3"/>' +
      '<circle cx="-6.500" cy="-57" r="2.200" fill="#2d3140"/><circle cx="6.500" cy="-57" r="2.200" fill="#2d3140"/>' + pth('M-1-54C3-55 4-51 1-50L-14-48.500Z', '#ef8d3c', ' stroke="#c26a22" stroke-width=".8" stroke-linejoin="round"') + ln('M-3-45.500Q2.500-42.500 8-47', '#2d3140', 1.5) +
      at3(13, -35, 1, K.strip(7.500, 13, Q.t2), -26) + at3(10, -34, 1, K.strip(8, 14, Q.t), 4) +
      K.band([[-20, -46], [-17.500, -39.500], [-9, -35.500], [1, -34.500], [11, -36.500], [18, -40.500], [20, -46]], (t) => 5.500 + 3.500 * Math.sin(Math.PI * t)) + at3(11.500, -35.500, .92, K.knot(), 14) +
      '<circle cx="-2.500" cy="-20" r="2.100" fill="#2d3140"/><circle cx="-2.500" cy="-10" r="2.100" fill="#2d3140"/>' +
      at3(1, -67, 1, pth('M-13.500 0C-11-4 11-4 13.500 0L12-16C6-19-6-19-12-16Z', '#2f3446') + pth('M-13.200-3C-9-6.500 9-6.500 13.200-3L13.500 1C8-2-8-2-13.500 1Z', Q.t) + pth('M-21 2.500C-14-3.500 14-3.500 21 2.500 13 6-13 6-21 2.500Z', '#2f3446') + pth('M-11.500-16C-10-20.500 9-21 11.500-16 8-14.500 5-17 2-15-1-13.500-4-16.500-7-15-9-14-10.500-14.500-11.500-16Z', '#fff', ' stroke="' + Q.l + '" stroke-width=".9"'), 5);
  };
  // 猪头顶积的雪：在脸和耳朵上面、角和 ♠ 下面（角从雪里长出来），角根前面再拢一点雪
  const snowy = (pig, Q) => {
    const i = pig.lastIndexOf('<path', pig.indexOf('--pg-horn')), j = pig.indexOf('</g>', pig.lastIndexOf('--pg-horn')) + 4, o = ' stroke="' + Q.l + '" stroke-width="1.900" stroke-linejoin="round" stroke-linecap="round"';
    const L = (h) => h + '<g transform="translate(140 0) scale(-1 1)">' + h + '</g>';
    const ears = L(pth('M5.500 30C5 22 12 15.500 21 15.500 29 15.500 36 18.500 40.500 25 37 29.500 33.500 26 30.500 24.500 27 23 25.500 28 21.500 27.500 18 27 17 23.500 14 25.500 11 27.500 8 34 5.500 30Z', '#fff', o));
    const cap = pth('M36.500 35C36 25 51 14 70 14S104 25 103.500 35C103 41.500 97 43 93 39.500 90 37 88 40.500 84 39.500 79.500 38 81 30 76 27.500 72 25.500 68 25.500 64 27.500 59 30 60.500 38 56 39.500 52 40.500 50 37 47 39.500 43 43 37 41.500 36.500 35Z', '#fff', o);
    const lip = L(pth('M43 35C42.500 31 46 29 49.500 30.500 52 27.500 56 28 57.500 31 60 33 58 37.500 55 37.500 52 38.500 50 35 47 37.500 45 38.500 43 37.500 43 35Z', '#fff'));
    return pig.slice(0, i) + ears + cap + pig.slice(i, j) + lip + pig.slice(j);
  };
  /* 毛线围巾，和雪地牌背那条同一种织法（一排排 V 字针、奶白条、流苏），羊和雪人共用。R = [正面, 垂在后面那截, 针脚, 奶白条, 描边] */
  const knit = (R) => {
    const o = ' stroke="' + R[4] + '" stroke-width="1" stroke-linejoin="round"';
    const V = (at, L, rows, gap, wide) => { let d = ''; for (let l = 1.2; l < L - .6; l += 2.7) for (const q0 of rows) { const m = wide ? Math.min(1, wide(l / L) / 9) : 1, q = q0 * m, P = (a, b) => { const [x, y, t] = at(l + a), c = Math.cos(t), z = Math.sin(t); return n(x - z * (q + b * m)) + ' ' + n(y + c * (q + b * m)); }; d += 'M' + P(0, -gap) + 'L' + P(1.900, 0) + 'L' + P(0, gap); } return ln(d, R[2], .95); };
    return {
      band: (p, w, f) => {   // 沿一条折线织过去
        const S = [[...p[0], 0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; for (let j = 1; j <= 8; j++) { const t = j / 8, f = (m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * t * t * t), x = f(0), y = f(1), q = S[S.length - 1]; S.push([x, y, q[2] + Math.hypot(x - q[0], y - q[1])]); } }
        const L = S[S.length - 1][2], at = (l) => { let i = 1; while (i < S.length - 1 && S[i][2] < l) i++; const a = S[i - 1], b = S[i], t = (l - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]; };
        return limb(p, w, 0, f || R[0], o) + V(at, L, [-2.900, 0, 2.900], 1.150, w); },
      strip: (w, h, f) => { let e = ''; for (let i = 0; i < 4; i++) { const x = n(-w / 2 + 1.200 + i * (w - 2.400) / 3); e += 'M' + x + ' ' + (h - .5) + 'V' + (h + 3); } return ln(e, f, 1.600) + pth('M' + -w / 2 + ' 0H' + w / 2 + 'V' + h + 'H' + -w / 2 + 'Z', f, o) + V((l) => [0, l, Math.PI / 2], h, [-w / 3.200, 0, w / 3.200], 1.100) + pth('M' + n(-w / 2 + .5) + ' ' + (h - 5) + 'H' + n(w / 2 - .5) + 'V' + (h - 2.600) + 'H' + n(-w / 2 + .5) + 'Z', R[3]); },
      // 结：围巾自己叠过来压住的一段，不是一个疙瘩
      knot: () => pth('M-5-4.500C-2.500-6 2.500-6 5-4.500 6-1.500 6 2 4.800 5.500 2 6.800-2 6.800-4.800 5.500-6 2-6-1.500-5-4.500Z', R[0], o) + V((l) => [0, l - 5.500, Math.PI / 2], 11, [-2.800, 0, 2.800], 1.150),
    };
  };
  // 羊：先身子、再围巾、最后头，围巾从脸后头绕出来、贴着下巴落在胸前的毛上。头顶、耳朵、背上积着雪，和猪头上那层同一种画法（12-24 用户：参考猪的设计）
  const wrapped = (Q) => {
    const K = knit(['#c4382c', '#a02a22', '#e0604f', '#f1dcc0', '#8f211a']), W = (h) => flock('#b98a55', '#fbf3e4', h), o = ' stroke="' + Q.l + '" stroke-width="1.200" stroke-linejoin="round"';
    const back = pth('M46 73C46 65 53 61.500 58.500 62.500 62 63 63.500 64.500 64.500 65.500 67 62.500 73 61.500 78 65 82 68 84 72 83.500 76.500 89 76.500 94 80 95.500 86 96 90 93 92.500 91 90.500 89.500 88.500 89.500 86 87 86 84.500 86 84.500 89.500 82 89 79.500 88.500 80 83.500 78 81 76 78.500 73.500 80 72 77.500 70.500 75 69 72.500 66.500 73 63.500 73.500 64 78 61 78.500 58 79 57.500 74.500 55 74 52 73.500 51 77 48.500 76.500 47 76 46 75 46 73Z', '#fff', o);
    const ear = pth('M-30.500-5C-29.500-11.500-20-14-13.500-10.500-12.500-8-14-7-16-8-18-9-19-5.500-21.500-6-23.500-6.500-24-4-26.500-3.500-29-3-31-3-30.500-5Z', '#fff', o);
    const top = pth('M-15.500-22.500C-18-28-13-31.500-8.500-30.500-8-37.500 8-37.500 8.500-30.500 13-31.500 18-28 15.500-22.500 14.500-20 12-21 11-23.500 10-26 7.500-24.500 6.500-27.500 5.500-31-5.500-31-6.500-27.500-7.500-24.500-10-26-11-23.500-12-21-14.500-20-15.500-22.500Z', '#fff', o);
    return W(sheepBody([[25, 104, 9], [35, 109, 10]])) + back +
      at3(53, 104, 1, K.strip(8, 12, '#a02a22'), -30) + at3(50, 105, 1, K.strip(8.500, 13, '#c4382c'), 6) +
      K.band([[31, 88], [22, 91], [23.500, 101], [32, 107.500], [42, 107], [50.500, 100], [53, 90], [44, 86]], (t) => t < .5 ? 7 + 4 * t : 11 - 4 * t) +
      at3(50.500, 102, 1, K.knot(), 24) + W(sheepHead(36, 85, -4)) + at3(36, 85, 1, top + ear + '<g transform="scale(-1 1)">' + ear + '</g>', -4);
  };
  function snow(c, k, x) {
    const su = Math.floor(c / 13), r = c % 13, Q = SNOW[su];
    if ((c === PIG && !x.pig) || (c === CLUB && !x.dbl)) return '';
    const defs = g2('h' + k, Q.sh) + g2('e' + k, Q.nr) + (r === 11 ? rad3('b' + k, [[0, '#ffffff'], [.6, '#fbfdfe'], [1, Q.sh[1]]], .38, .3, .8) : '');
    const back = (d) => land([[-8, 108 + d], [16, 100 + d], [42, 109 + d], [68, 104 + d], [90, 95 + d], [108, 99 + d]], 'url(#h' + k + ')', Q.l, 1.1);
    const front = (d) => land([[-8, 122 + d], [20, 117 + d], [50, 120 + d], [80, 115 + d], [108, 120 + d]], 'url(#e' + k + ')', Q.l, 1.3);
    if (c === PIG) return shell(c, defs, mt(back(0) + spruce(Q, 6, 122, .6) + spruce(Q, 95, 118, .52)) + sub(at3(9, 43, .586, snowy(x.pig, Q))) + mt(front(-8) + hoof(26, 108, -8) + hoof(74, 106, 8)));
    if (c === CLUB) return shell(c, defs, mt(back(2) + spruce(Q, 10, 125, .36) + spruce(Q, 90, 124, .36)) + sub(at3(9, 38.7, .683, clover(x))) + mt(land([[-8, 122], [18, 118], [40, 114], [58, 111], [76, 115], [108, 121]], 'url(#e' + k + ')', Q.l, 1.3)), ' gz-dbl');
    if (c === SHEEP) return shell(c, defs, mt(back(0) + spruce(Q, 95, 118, .62)) + sub(wrapped(Q)) + mt(front(3)));
    if (r <= 8) { const t = [r, r + 1].map((e) => spruce(Q, e > r ? 90 : 10, 135 - .4 * e, .29 + .01 * e)).join('');
      return shell(c, defs, mt(land(roll(r, 14, 19, .72, .85, 3, su * 90 + 11), 'url(#h' + k + ')', Q.l, .9) + t + land(roll(r, 10, 13, .84, .5, 2.4, su * 90 + 47), 'url(#e' + k + ')', Q.l, 1.1))); }
    if (r === 9) return shell(c, defs, mt(back(0) + spruce(Q, 9, 120, .52) + spruce(Q, 92, 112, .42)) + sub(at3(46, 125, 1.14, sled(Q), -4)) + mt(land([[-8, 126], [22, 126.500], [50, 124.500], [80, 121], [108, 119]], 'url(#e' + k + ')', Q.l, 1.3) + ln('M-4 134C20 135 44 132 104 125', Q.l, 1, ' opacity=".7"')));
    if (r === 10) return shell(c, defs, mt(back(0)) + sub(ln('M67 49C62 45 70 41 66 37', Q.l, 2.200)) + sub(spruce(Q, 8, 124, .72) + spruce(Q, 95, 122, .62) + at3(50, 122, .96, cabin(Q))) + mt(front(4)));
    if (r === 11) return shell(c, defs, mt(back(0) + spruce(Q, 6, 122, .56) + spruce(Q, 95, 116, .48)) + sub(at3(50, 128, 1, snowman(k, Q))) + mt(front(5)));
    return shell(c, defs, mt(land([[-8, 108], [11, 110], [30, 123.500], [50, 131], [70, 123.500], [89, 109], [108, 106]], 'url(#h' + k + ')', Q.l, 1.1) + spruce(Q, 10, 132, .36) + spruce(Q, 90, 131, .36) + land([[-8, 128], [22, 128.500], [50, 132.200], [78, 128], [108, 127]], 'url(#e' + k + ')', Q.l, 1.3)));
  }

  /* ══ 麦田：金麦和远山 ══ 四门靠远山的颜色分：♠ 晴天的蓝、♥ 晚霞、♦ 金、♣ 绿；J 一捆麦子、Q 谷仓、K 风车。田边的野花全撤了（12-24 用户：远看认不出，只觉得乱） */
  const WHEAT = [
    { roof: ['#2f82bd', '#7fbfe8'], ink: '#28618c', far: ['#a9d3f0', '#dff0fb'], fl: '#8fc0e2' },
    { roof: ['#b2392f', '#de6f58'], ink: '#8e2c26', far: ['#f6c3ad', '#fce6da'], fl: '#e9a68c' },
    { roof: ['#b97421', '#e3a546'], ink: '#8f5a1a', far: ['#f3d68e', '#fbeecb'], fl: '#dcb565' },
    { roof: ['#477f4a', '#7db073'], ink: '#3c6b3f', far: ['#b9d9a6', '#e6f1db'], fl: '#9cc286' },
  ];
  const STRAW = '#b98532';
  const wDefs = (k, Q) => g2('h' + k, Q.far) + g2('e' + k, ['#efc970', '#dba94c']) + g2('g' + k, ['#fadf98', '#dca443']);
  const GRAIN = 'M0 1.5C-2.5 -2.5 -1.5 -10 3 -14.5C7.8 -11 8.6 -3.5 3.5 1C2.4 2 0.8 2.3 0 1.5Z', KERNEL = 'M0 2C-4.3 0 -4.6 -8 0 -13.5C4.6 -8 4.3 0 0 2Z';
  // 把一条路径（只有成对的绝对坐标）缩放、转、挪到位，直接写成坐标：比一粒一个 <use> 快得多
  const put = (d, x, y, a, sx, sy) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), f = (v) => +v.toFixed(1); return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => f(x + u * sx * c - v * sy * s) + ' ' + f(y + u * sx * s + v * sy * c)); };
  /* 一枝麦穗：x、y 秆脚，h 高，bend 歪多少，s 穗子大小，th 穗尖弯到几度。粒分两边、中间压一列；麦芒从粒尖长出、顺着穗子收拢，根粗尖细（桌布 felt/wheat 同一种画法） */
  function ear(k, x, y, h, bend, s, th1, w) {
    const dir = bend < 0 ? -1 : 1, LN = 60 * s, A = Math.PI / 180, K = 24, N = [x + bend * .62, y - h + LN * .8], P = [N], th = (u) => dir * (8 + (th1 - 8) * Math.max(0, Math.min(1, u)));
    for (let i = 0; i < K; i++) { const t = th((i + .5) / K) * A; P.push([P[i][0] + Math.sin(t) * LN / K, P[i][1] - Math.cos(t) * LN / K]); }
    const q = (u) => { const i = Math.max(0, Math.min(K - 1e-6, u * K)), j = Math.floor(i), f = i - j; return [P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]; }, mv = (p, t, l) => [p[0] + Math.sin(t * A) * l, p[1] - Math.cos(t * A) * l];
    const gr = (p, a, z, m, d) => '<path d="' + put(d, p[0], p[1], a, m * z, z) + '"/>';
    const awn = (p, a, b, l) => { const c = mv(p, a, l * .5), e = mv(c, b, l * .5), o = mv([0, 0], a + 90, .8 * s); return 'M' + n(p[0] - o[0]) + ' ' + n(p[1] - o[1]) + 'Q' + n(c[0]) + ' ' + n(c[1]) + ' ' + n(e[0]) + ' ' + n(e[1]) + 'Q' + n(c[0] + o[0]) + ' ' + n(c[1] + o[1]) + ' ' + n(p[0] + o[0]) + ' ' + n(p[1] + o[1]) + 'Z'; };
    const G = 6, te = th(1); let a = '', S = '', M = '';
    for (let i = 0; i < G; i++) { const u = i / (G - 1) * .96, p = q(u), t = th(u), z = s * (1.02 + .34 * Math.sin(Math.PI * (.2 + u * .72))); for (const m of [-1, 1]) { const g = t + m * 20; a += awn(mv(p, g + m * 12, 12 * z), t + m * 9, te + m * (8 - 5 * u), 21 * s); S += gr(p, g, z, m, GRAIN); } if (i < G - 1) M += gr(q(u + .08), th(u + .08), z * .84, 1, KERNEL); }
    const T = q(1); M += gr(T, te, s * .86, 1, KERNEL); a += awn(mv(T, te, 9 * s), te, te + dir * 3, 24 * s);
    const c1 = [x, y - (y - N[1]) * .55], c2 = mv(N, dir * 8, -(y - N[1]) * .3);
    return ln('M' + n(x) + ' ' + n(y) + 'C' + [c1[0], c1[1], c2[0], c2[1], N[0], N[1]].map(n).join(' '), '#cba550', n(w || 2.4 * s)) + pth(a, '#cf9d45') + '<g fill="url(#g' + k + ')" stroke="' + STRAW + '" stroke-width="' + n(.95 * s) + '">' + S + M + '</g>';
  }
  const field = (k, p) => land(p, 'url(#e' + k + ')', STRAW, 1.2);
  const sheaf = (k, Q) => {   // 一捆麦子，原点 = 地面正中
    let st = '', e = ''; [-15, -11, -7, -3, 1, 5, 9, 13].forEach((x, i) => { st += ln('M' + n(x * .42) + '-26Q' + n(x * .7) + '-10 ' + n(x * 1.5) + ' 0', i % 2 ? '#d9b05a' : '#e8c878', 3.200); });
    [[-52, .8], [52, .8], [-31, .92], [31, .92], [-9, 1], [9, 1]].forEach(([a, z]) => { e += '<g transform="translate(0 -25) rotate(' + n(a * .74) + ')">' + ear(k, 0, 3, 46 * z, a < 0 ? -4 : 4, .47 * z, Math.abs(a) * .5 + 8, 2.4) + '</g>'; });
    return st + ln('M-16.500 0L-7.500-20M16.500 0L7.500-20', STRAW, .9) + e + pth('M-8.500-30C-3-27.500 3-27.500 8.500-30L8-20.500C3-18.500-3-18.500-8-20.500Z', 'url(#r' + k + ')', ' stroke="' + Q.ink + '" stroke-width="1.200" stroke-linejoin="round"') +
      pth('M2-24C-4-34-14-33-13-26.500-12-20-4-21 2-24ZM2-24C8-34 18-33 17-26.500 16-20 8-21 2-24ZM1-24C-2-18-6-13-9-9L-3.500-9.500C0-13 2-18 3-24ZM2-24C5-18 8-13 12-10L6.500-9C4-13 2-18 1-24Z', 'url(#r' + k + ')', ' stroke="' + Q.ink + '" stroke-width="1.200" stroke-linejoin="round"') + '<circle cx="2" cy="-24.500" r="3" fill="' + Q.roof[0] + '" stroke="' + Q.ink + '" stroke-width="1"/>';
  };
  const barn = (k, Q) => {   // 谷仓，原点 = 地面正中
    const o = ' stroke="' + Q.ink + '" stroke-width="1.300" stroke-linejoin="round"', W = '#fffaf0';
    return pth('M-31 0V-38L0-68 31-38V0Z', 'url(#r' + k + ')', o) + ln('M-25-1V-42.500M-18.500-1V-49M-12-40V-55M12-40V-55M18.500-1V-49M25-1V-42.500', Q.ink, .8, ' opacity=".45"') +
      pth('M-7.500-39V-49A7.500 7 0 0 1 7.500-49V-39Z', '#6d4a2c', ' stroke="' + W + '" stroke-width="2.200"') + pth('M-6.500-39.500C-7-44-3-46 0-45.500 4-46 7-43 6.500-39.500Z', '#f0cd7c', ' stroke="' + STRAW + '" stroke-width=".8"') +
      pth('M-15 0V-31H15V0Z', Q.roof[0], ' stroke="' + W + '" stroke-width="2.400" stroke-linejoin="round"') + ln('M0-31V0M-15-31L0 0M0-31L-15 0M0-31L15 0M15-31L0 0', W, 1.700) + ln('M-31-1.200H31', Q.ink, 1.200) +
      ln('M-37-34L0-71 37-34', Q.ink, 6.400) + ln('M-37-34L0-71 37-34', W, 4);   // 屋顶左右各一条直的（12-24 用户：中间别折一下）
  };
  const mill = (k, Q) => {   // 风车，原点 = 地面正中；风叶轴心在 (0,-46)
    const o = ' stroke="' + Q.ink + '" stroke-width="1.300" stroke-linejoin="round"', sail = () => ln('M0 0V-39', '#7d5a3e', 2.200) + pth('M1-9H11.500V-38H1Z', '#fffaf0', ' stroke="' + Q.ink + '" stroke-width="1.100" stroke-linejoin="round"') + ln('M1-16H11.500M1-23.500H11.500M1-31H11.500M6.200-9V-38', Q.roof[1], 1);
    let s = ''; for (let i = 0; i < 4; i++) s += '<g transform="rotate(' + (i * 90 + 26) + ')">' + sail() + '</g>';
    return pth('M-18 0L-11.500-46H11.500L18 0Z', '#fdf3df', o) + pth('M-18 0L-16.300-12H16.300L18 0ZM-14.600-24L-13.300-33H13.300L14.600-24Z', 'url(#r' + k + ')') + pth('M-18 0L-11.500-46H11.500L18 0Z', 'none', o) + pth('M-5 0V-10A5 5 0 0 1 5-10V0Z', '#7d5a3e', o) + '<circle cx="0" cy="-19" r="2.600" fill="#8a6547"' + o + '/>' +
      pth('M-15-45C-14-56-7-62 0-62S14-56 15-45C8-42.500-8-42.500-15-45Z', 'url(#r' + k + ')', o) + at3(0, -48, 1, s) + '<circle cx="0" cy="-48" r="3.400" fill="#e9b84f" stroke="' + Q.ink + '" stroke-width="1.200"/>';
  };
  const LOW = [[-8, 128], [22, 125], [50, 126], [80, 124], [108, 128]];   // 仓库、风车脚下的麦田，薄薄一层
  function wheat(c, k, x) {
    const su = Math.floor(c / 13), r = c % 13, Q = WHEAT[su];
    if ((c === PIG && !x.pig) || (c === CLUB && !x.dbl)) return '';
    const defs = wDefs(k, Q) + (r > 8 && r < 12 ? g2('r' + k, Q.roof) : '');
    const back = land([[-8, 106], [18, 100], [46, 107], [72, 101], [108, 95]], 'url(#h' + k + ')', Q.fl, 1.1);
    if (c === PIG) return shell(c, defs, mt(back) + sub(at3(9, 43, .586, x.pig)) + mt(ear(k, 9.500, 126, 46, -1.500, .46, 13) + ear(k, 90.500, 125, 46, 1.500, .46, 13) + field(k, [[-8, 118], [20, 108], [50, 111], [80, 106], [108, 117]]) + hoof(26, 108, -8) + hoof(74, 106, 8)));
    if (c === CLUB) return shell(c, defs, mt(back) + sub(at3(9, 38.7, .683, clover(x))) + mt(ear(k, 10, 134, 42, -1.500, .46, 13) + ear(k, 90, 134, 42, 1.500, .46, 13) + field(k, [[-8, 121], [22, 116], [50, 113], [78, 117], [108, 121]])), ' gz-dbl');
    if (c === SHEEP) return shell(c, defs, mt(back + ear(k, 92, 131, 48, 1.500, .48, 13)) + mt(field(k, [[-8, 121], [22, 117.500], [50, 120], [80, 116.500], [108, 120]])) + sub(stand(STRAW, '#fffaef', '#8a5a1e')));
    if (r <= 8) { const E = (i, X) => { const u = i / 9, m = X ? -1 : 1, h = 31 + 8 * u; return ear(k, X + m * 10, 147, h, -m * 1.5, .4 + .07 * u, 13); };
      return shell(c, defs, mt(land(roll(r, 14, 19, .72, .85, 3, su * 90 + 23), 'url(#h' + k + ')', Q.fl, .9) + E(r, 0) + E(r + 1, 100) + field(k, roll(r, 9, 12, .85, .4, 2, su * 90 + 61)))); }
    if (r === 9) return shell(c, defs, mt(back) + sub(at3(50, 124, 1.02, sheaf(k, Q))) + mt(field(k, [[-8, 124], [22, 121], [50, 122], [80, 119], [108, 123]])));
    if (r === 10) return shell(c, defs, mt(back) + sub(at3(50, 127.500, 1.02, barn(k, Q))) + mt(field(k, LOW)));
    if (r === 11) return shell(c, defs, mt(back) + sub(at3(51, 128.500, .98, mill(k, Q))) + mt(field(k, LOW)));
    return shell(c, defs, mt(land([[-8, 111], [11, 114], [30, 124], [50, 130], [70, 124], [89, 114], [108, 110]], 'url(#h' + k + ')', Q.fl, 1.1) + ear(k, 10, 149, 42, -1.5, .47, 13) + ear(k, 90, 149, 42, 1.5, .47, 13) + field(k, [[-8, 128], [22, 129], [50, 132], [78, 128.500], [108, 127]])));
  }

  CS.add('qing', qing);
  CS.add('pond', pond);
  CS.add('snow', snow);
  CS.add('wheat', wheat);
})(window);
