/* 拱猪 · 勋章（2026-12-08 用户：「我的」里片猪不沾 / 战胜高手是椭圆里拼两样东西，难看；照百变小咪重画、名字一律四个字）
 * 2026-12-24 用户：金银铜勋章本身不够好看——原来三档都是一个圆，只有细细一圈金属色不同，小了就分不出。重画成三种外形，越高越隆重：
 *   铜 = 厚边圆章；银 = 连珠 + 月桂抱到半腰；金 = 月桂抱满，顶上一颗星、底下一只朱红结
 * 全部扁平画法：金属三个色（亮 / 中 / 暗）切面，图案沿中线一明一暗，描边用同金属的深色，不用黑边。没拿到的是米色素胚，外形照那一档的来。
 * 图案和系列是拱猪自己的。进度全从本机战绩（GongzhuStats.summary）算，不碰规则。 */
(function (root) {
  'use strict';
  const METAL = {
    1: ['#f4c79c', '#c4804a', '#6e3d1c'],
    2: ['#ffffff', '#b8c0c9', '#5f6873'],
    3: ['#fff3b8', '#e2ac36', '#7d5208'],
  };
  // 画勋章用的金属色：l 亮面 / m 中间 / d 暗面 / k 描边
  const TONE = {
    0: { l: '#f3ecdf', m: '#e6dccb', d: '#d3c7b2', k: '#b9ad98' },
    1: { l: '#f6c69a', m: '#d58d56', d: '#a65f33', k: '#6a3517' },
    2: { l: '#ffffff', m: '#d4dbe3', d: '#97a3b1', k: '#525d6a' },
    3: { l: '#ffeba6', m: '#f2c14a', d: '#c08a1f', k: '#74500f' },
  };
  const ENAMEL = {
    games: ['#a15db0', '#4b2155'],   // 盘数：紫
    top: ['#4f6f9c', '#18284a'],     // 头名：藏青
    hard: ['#4a4540', '#12100e'],    // 胜高手：黑漆
    clean: ['#2f8f98', '#103f45'],   // 片猪不沾：青
    safe: ['#4f9a68', '#1f4d31'],    // 连续不当猪：绿
    heart: ['#d65a4c', '#6e1d16'],   // 全红：朱
    sheep: ['#7aa7c9', '#244a66'],   // 吃羊：天蓝
    net: ['#c0517d', '#5a1934'],     // 联机：玫红
  };
  // 图案：100×100 里，中心 (50,50)，半径 ≤ 27。c = { l, m, d } 金属色，e = 珐琅暗色（镂空用），R = 右半边的剪裁（沿中线一明一暗）
  const P = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x || '') + '/>', LN = (d, f, w) => '<path d="' + d + '" fill="none" stroke="' + f + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const two = (d, c, R) => P(d, c.l) + P(d, c.m, R), dot = (x, y, r, f, ry, x2) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (ry || r) + '" fill="' + f + '"' + (x2 || '') + '/>';
  const STAR = 'M0-6 1.8-2.2 5.9-1.8 2.8 1 3.7 5.1 0 3-3.7 5.1-2.8 1-5.9-1.8-1.8-2.2Z', star = (x, y, k, f) => P(STAR, f, ' transform="translate(' + x + ' ' + y + ') scale(' + k + ')"');
  const GLYPH = {
    // 两张扇开的牌，前面那张一枚黑桃
    games: (c, e) => '<g transform="rotate(-15 40 50)"><rect x="26" y="29" width="28" height="40" rx="4.5" fill="' + c.d + '"/><rect x="29.4" y="32.4" width="21.2" height="33.2" rx="2.2" fill="none" stroke="' + c.l + '" stroke-width="1.5"/></g>' +
      '<g transform="rotate(11 59 51)"><rect x="43.4" y="29.4" width="31.2" height="43.2" rx="5.6" fill="' + e + '"/><rect x="45" y="31" width="28" height="40" rx="4.5" fill="' + c.l + '"/>' +
      P('M59 38.5c-6 6-10.6 9-10.6 13.8 0 3.7 4.3 5.3 7.9 2.7-.4 3.2-1.6 5.2-3.3 6.6h12c-1.7-1.4-2.9-3.4-3.3-6.6 3.6 2.6 7.9 1 7.9-2.7 0-4.8-4.6-7.8-10.6-13.8Z', e) + '</g>',
    // 奖杯
    top: (c, e, R) => LN('M34.5 33H26.5c-.3 9.5 4.5 14.5 11.5 15.5M65.5 33h8c.3 9.5-4.5 14.5-11.5 15.5', c.m, 4.4) + two('M33 27h34v12.5c0 11.7-7.5 19-17 19s-17-7.3-17-19Z', c, R) + two('M46.5 57h7l1.3 9h-9.6Z', { l: c.m, m: c.d }, R) + two('M39 65h22a2 2 0 0 1 2 2v6.5H37V67a2 2 0 0 1 2-2Z', c, R) + '<rect x="31" y="25" width="38" height="5" rx="2.5" fill="' + c.l + '"/>' + star(50, 42.5, 1.15, e),
    // 王冠：五颗珠，冠带上三颗宝石
    hard: (c, e, R) => two('M29 62 24.5 37.5 37.5 48 50 28.5 62.5 48 75.5 37.5 71 62Z', c, R) + two('M30.5 65h39a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2h-39a2 2 0 0 1-2-2V67a2 2 0 0 1 2-2Z', c, R) + dot(24, 35, 3.6, c.l) + dot(50, 26, 3.9, c.l) + dot(76, 35, 3.6, c.m) + P('M50 45.5l4.3 5.7-4.3 5.7-4.3-5.7Z', e) + dot(39, 69.8, 1.9, e) + dot(50, 69.8, 1.9, e) + dot(61, 69.8, 1.9, e),
    // 盾牌，中间镂出一只猪鼻子（猪进不来）
    clean: (c, e, R) => two('M50 23.5 73 31v16.5C73 62 63.5 71.5 50 77 36.5 71.5 27 62 27 47.5V31Z', c, R) + LN('M50 28.7 68 34.5v13c0 11.3-7 18.7-18 23.6-11-4.9-18-12.3-18-23.6v-13Z', c.d, 1.3) + dot(50, 49, 12.5, e, 9.3) + dot(45, 49, 2.5, c.l, 3.8) + dot(55, 49, 2.5, c.l, 3.8),
    // 两座山（稳如泰山）：左坡向阳、右坡背阴，山后一轮日
    safe: (c, e) => dot(66, 34, 6.5, c.l) + P('M45 70 62.5 42 81 70Z', c.m) + P('M62.5 42 81 70H66l-1.5-10 2-6Z', c.d) + P('M19 70 42 29.5 65.5 70Z', c.l) + P('M42 29.5 65.5 70H45l2.5-11.5-5-8L45 41Z', c.m) + P('M42 29.5l7.8 13.4-4.6-1.6-3.6 4.4-3.3-4-4.3 1.9Z', e, ' opacity=".28"'),
    // 一颗心
    heart: (c, e, R) => two('M50 74C33 61.5 23 52 23 40c0-9 6.7-14.7 14-14.7 5.7 0 10.4 3.1 13 7.9 2.6-4.8 7.3-7.9 13-7.9 7.3 0 14 5.7 14 14.7 0 12-10 21.5-27 34Z', c, R) + LN('M29.5 40.5c0-5 3.2-8.3 7.2-8.7', '#fff', 3).replace('/>', ' stroke-opacity=".75"/>'),
    // 羊头：一圈卷毛，两只耳朵
    sheep: (c, e) => dot(27.5, 52, 8, c.m, 4.2, ' transform="rotate(-22 27.5 52)"') + dot(72.5, 52, 8, c.m, 4.2, ' transform="rotate(22 72.5 52)"') + [[50, 32, 10], [38, 36, 9.5], [62, 36, 9.5], [33.5, 46.5, 8.5], [66.5, 46.5, 8.5], [50, 42, 12]].map((q) => dot(q[0], q[1], q[2], c.l)).join('') +
      P('M50 40.5c9 0 14 6 14 14.5 0 10.5-6 19-14 19s-14-8.5-14-19c0-8.5 5-14.5 14-14.5Z', c.d) + P('M50 42.5c7.8 0 12 5.2 12 12.6 0 9.4-5.2 16.9-12 16.9s-12-7.5-12-16.9c0-7.4 4.2-12.6 12-12.6Z', c.m) + dot(44.3, 54, 2.1, e, 2.8) + dot(55.7, 54, 2.1, e, 2.8) + LN('M46.5 63.5q3.5 3 7 0', e, 2) + [[43.5, 42, 5], [50, 40.5, 5.5], [56.5, 42, 5]].map((q) => dot(q[0], q[1], q[2], c.l)).join(''),
    // 一面旗，旗上一颗星
    net: (c, e) => '<rect x="30.5" y="27" width="4.6" height="49" rx="2.3" fill="' + c.m + '"/>' + dot(32.8, 26, 3.8, c.l) + P('M35 31.5c8-4.5 13.5 3.2 21.5.8 7-2.1 11.5-3.4 17.5-1.3v25.5c-6-2.1-10.5-.8-17.5 1.3-8 2.4-13.5-5.3-21.5-.8Z', c.l) + P('M56.5 32.3c7-2.1 11.5-3.4 17.5-1.3v25.5c-6-2.1-10.5-.8-17.5 1.3Z', c.m) + star(54.5, 45, 1.35, e),
  };
  let uid = 0;
  const TAU = Math.PI * 2, xy = (r, a) => (50 + Math.cos(a) * r).toFixed(2) + ' ' + (50 + Math.sin(a) * r).toFixed(2), C = (r, f, x) => '<circle cx="50" cy="50" r="' + r + '" fill="' + f + '"' + (x || '') + '/>', SK = (c, w) => ' stroke="' + c + '" stroke-width="' + w + '"';
  // 金属盘上的反光：左上、右下两道扇形亮面，对着的两道暗面
  const wedge = (r, a, b, f, o) => P('M50 50L' + xy(r, a) + 'A' + r + ' ' + r + ' 0 0 1 ' + xy(r, b) + 'Z', f, ' opacity="' + o + '"');
  const shine = (r, c) => wedge(r, -2.75, -1.75, c.l, 0.95) + wedge(r, -1.6, -1.42, c.l, 0.8) + wedge(r, 0.35, 1.25, c.l, 0.55) + wedge(r, -0.9, 0, c.d, 0.45) + wedge(r, 1.7, 2.7, c.d, 0.55);
  const beads = (n, r, w, f) => { let s = ''; for (let i = 0; i < n; i++) { const a = i * TAU / n - Math.PI / 2; s += '<circle cx="' + (50 + Math.cos(a) * r).toFixed(2) + '" cy="' + (50 + Math.sin(a) * r).toFixed(2) + '" r="' + w + '" fill="' + f + '"/>'; } return s; };
  // 一枝月桂：从底下往上抱，叶子一片挨一片，每片一明一暗。sd = 1 右 / −1 左；n 对叶子（银 4 对抱到半腰，金 7 对抱到顶），q = 枝子离圆心多远
  function laurel(sd, c, n, q) {
    const end = 0.3 + (n - 0.4) * 0.335;
    let s = '<path d="M' + xy(q, Math.PI / 2 - sd * 0.12) + 'A' + q + ' ' + q + ' 0 0 ' + (sd > 0 ? 0 : 1) + ' ' + xy(q, Math.PI / 2 - sd * end) + '" fill="none"' + SK(c.k, 1.6) + '/>';
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 - sd * (0.3 + i * 0.335), k = 1.06 - i * 0.385 / n, x = (50 + Math.cos(a) * q).toFixed(1), y = (50 + Math.sin(a) * q).toFixed(1), dir = a * 180 / Math.PI + (sd > 0 ? 0 : 180);
      [-34, 34].forEach((o, j) => {
        const inn = (j === 0) === (sd > 0);   // 朝里的那片小一点，不压盘面
        s += '<g transform="translate(' + x + ' ' + y + ') rotate(' + (dir + o).toFixed(0) + ') scale(' + (k * (inn ? 0.78 : 1)).toFixed(2) + ')"><path d="M0 1C-4.3-2.5-4.3-8.5 0-13.5 4.3-8.5 4.3-2.5 0 1Z" fill="' + (inn ? c.m : c.l) + '"' + SK(c.k, 1) + '/><path d="M0 1C4.3-2.5 4.3-8.5 0-13.5Z" fill="' + c.d + '" opacity=".7"/></g>';
      });
    }
    return s;
  }
  // opts.of = 没拿到时照哪一档的外形；opts.prog = 外圈画进度（0–1）
  function svg(series, tier, opts) {
    const o = opts || {}, id = 'gzmd' + (++uid), t = tier | 0, of = t || o.of || 1, c = TONE[t], E = t ? ENAMEL[series] || ENAMEL.games : [c.m, c.m];
    const r = of === 3 ? 28.5 : of === 2 ? 31.6 : 34.5;   // 盘面半径
    let s = '<svg viewBox="0 0 100 100" class="gzmd t' + t + '" aria-hidden="true"><defs><radialGradient id="' + id + 'e" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="' + E[0] + '"/><stop offset="1" stop-color="' + E[1] + '"/></radialGradient>' +
      '<clipPath id="' + id + 'c"><circle cx="50" cy="50" r="' + r + '"/></clipPath><clipPath id="' + id + 'r"><rect x="50" y="0" width="50" height="100"/></clipPath></defs>';
    if (o.prog != null) {
      const L = TAU * 48.6, k = Math.max(0, Math.min(1, o.prog));
      s += C(48.6, 'none', SK('rgba(29,27,24,.1)', 2.2));
      if (k > 0) s += C(48.6, 'none', SK(METAL[Math.min(3, t + 1)][1], 2.2) + ' stroke-linecap="round" stroke-dasharray="' + (L * k).toFixed(1) + ' ' + L.toFixed(1) + '" transform="rotate(-90 50 50)"');
    }
    const line = t ? 1.6 : 1.1, groove = t ? c.k : c.d;
    if (of === 1) s += C(45, c.m, SK(c.k, line)) + (t ? wedge(44.2, -2.75, -1.75, c.l, 0.9) + wedge(44.2, -1.6, -1.42, c.l, 0.75) + wedge(44.2, 0.35, 1.25, c.l, 0.45) : '') + beads(4, 40.6, 1.5, groove) + C(36.3, groove);
    else if (of === 2) s += '<g transform="translate(0 -1.5)">' + laurel(1, c, 4, 42) + laurel(-1, c, 4, 42) + C(40.5, c.m, SK(c.k, line)) + (t ? shine(39.7, c) : '') + C(36.2, groove) + beads(32, 33.8, 1.4, c.l) + '<circle cx="50" cy="92" r="3.6" fill="' + c.l + '"' + SK(c.k, 1.2) + '/></g>';
    else s += laurel(1, c, 7, 41) + laurel(-1, c, 7, 41) + C(37, c.m, SK(c.k, line)) + (t ? shine(36.2, c) : '') + C(32.8, groove) + beads(30, 30.6, 1.3, c.l) + '<g transform="translate(50 11.5) scale(1.45)">' + P(STAR, c.l, SK(c.k, 1) + ' stroke-linejoin="round"') + P('M0-6 1.8-2.2 5.9-1.8 2.8 1 3.7 5.1 0 3Z', c.m) + '</g>';
    const up = of === 2 ? ' transform="translate(0 -1.5)"' : '';
    s += '<g' + up + '>' + C(r, 'url(#' + id + 'e)') + '<g clip-path="url(#' + id + 'c)">';
    if (t) {
      if (t === 3) { let y = ''; for (let i = 0; i < 32; i += 2) y += 'M50 50L' + xy(40, i * TAU / 32) + 'L' + xy(40, (i + 1) * TAU / 32) + 'Z'; s += P(y, '#fff', ' opacity=".07"'); }
      s += P('M' + (50 - r) + ' ' + (50 + r) + 'V' + (50 - r) + 'H' + (50 + r) + 'A' + r * 1.5 + ' ' + r * 1.5 + ' 0 0 0 ' + (50 - r) + ' ' + (50 + r) + 'Z', '#fff', ' opacity=".1"');
    }
    s += '</g>';
    const g = GLYPH[series] || GLYPH.games, R = ' clip-path="url(#' + id + 'r)"', sh = t ? '#120f0c' : '#fffdf8', k = (r / 34.5 * 0.9).toFixed(3);
    s += '<g transform="translate(50 50) scale(' + k + ') translate(-50 -50)"><g transform="translate(0 ' + (t ? 2.2 : 1.5) + ')" opacity="' + (t ? .35 : .8) + '">' + g({ l: sh, m: sh, d: sh }, sh, '') + '</g>' + g(t ? c : { l: '#d2c6b1', m: '#c9bca6', d: '#beb099' }, t ? E[1] : c.m, R) + '</g></g>';
    if (of === 3) s += '<g' + SK(t ? '#5a1711' : c.k, 1.1) + ' stroke-linejoin="round">' + P('M46.5 90 38 98.5l6.3-.3 1.9 1.3 5-8.5ZM53.5 90 62 98.5l-6.3-.3-1.9 1.3-5-8.5Z', t ? '#9c2e23' : c.d) + P('M50 89.5c-5-5.5-11.5-5.3-11.5 0s6.5 5.5 11.5 0ZM50 89.5c5-5.5 11.5-5.3 11.5 0s-6.5 5.5-11.5 0Z', t ? '#cf4a3b' : c.m) + '<circle cx="50" cy="89.5" r="3" fill="' + (t ? '#e8695a' : c.l) + '"/></g>';
    return s + '</svg>';
  }

  /* 系列 × 铜银金：[系列, 系列名, 取数(summary) → 当前值, [[名字, 怎么拿, 门槛] ×3]]
   * 老徽章（初登场 / 头名 / 全红 / 大满贯 / 五连不当猪 / 片猪不沾 / 胜高手 / 十盘）都并进这几个系列的铜档 */
  const tierFirst = (sm, k) => { const t = sm.tiers.find((x) => x.key === k); return t ? t.dist[0] : 0; };
  const had = (sm, id) => !!(sm.badges.find((b) => b.id === id) || {}).got;
  const SERIES = [
    ['games', '盘数', (sm) => sm.games, [['初来乍拱', '打完 1 盘', 1], ['久经猪场', '打完 50 盘', 50], ['拱坛宗师', '打完 300 盘', 300]]],
    ['top', '头名', (sm) => Math.max(sm.dist[0], had(sm, 'top') ? 1 : 0), [['拔得头筹', '一盘拿第一', 1], ['屡占鳌头', '拿 20 次第一', 20], ['猪坛霸主', '拿 100 次第一', 100]]],
    ['hard', '高手', (sm) => Math.max(tierFirst(sm, 'hard'), had(sm, 'hard') ? 1 : 0), [['虎口拔牙', '对三位高手拿第一', 1], ['技压群雄', '对三位高手拿 10 次第一', 10], ['独孤求败', '对三位高手拿 50 次第一', 50]]],
    ['clean', '不沾猪', (sm) => Math.max(sm.counts.clean | 0, had(sm, 'clean') ? 1 : 0), [['片猪不沾', '一整盘（至少三局）没吃过猪', 1], ['全身而退', '10 盘没吃过猪', 10], ['百毒不侵', '50 盘没吃过猪', 50]]],
    ['safe', '不当猪', (sm) => sm.streakBest, [['步步为营', '连续 5 盘不当猪', 5], ['稳如泰山', '连续 15 盘不当猪', 15], ['免猪金牌', '连续 40 盘不当猪', 40]]],
    ['heart', '全红', (sm) => (sm.counts.gs > 0 ? 6 : Math.min(5, sm.counts.ah)), [['一片丹心', '一局收齐十三张红桃', 1], ['红运当头', '收齐红桃 5 次', 5], ['一网打尽', '一局红桃、猪、羊、变压器全收', 6]]],
    ['sheep', '吃羊', (sm) => sm.counts.sheep, [['顺手牵羊', '吃到一次羊', 1], ['羊羊得意', '吃到 20 次羊', 20], ['喜气羊羊', '吃到 100 次羊', 100]]],
    ['net', '联机', (sm) => tierFirst(sm, 'net'), [['旗开得胜', '联机拿一次第一', 1], ['威震牌桌', '联机拿 10 次第一', 10], ['名动江湖', '联机拿 50 次第一', 50]]],
  ];
  // 每个系列的现状：拿到几档、朝下一档的进度
  function state(sm) {
    if (!sm) return [];
    return SERIES.map(([sid, sname, val, tiers]) => {
      const v = val(sm) | 0;
      let tier = 0;
      tiers.forEach((x, i) => { if (v >= x[2]) tier = i + 1; });
      const nx = tiers[tier];
      const k = !nx ? 1 : sid === 'heart' && tier === 2 ? 0 : Math.max(0, Math.min(1, v / nx[2]));
      // 全红第三档是「大满贯」，不是次数：显示上不给 6 / 6 这种数
      const goal = sid === 'heart' && tier === 2 ? 1 : nx ? nx[2] : 0, prog = sid === 'heart' && tier === 2 ? 0 : v;
      return { sid, sname, v, tier, k, goal, prog, tiers: tiers.map(([name, how, g], i) => ({ name, how, goal: g, got: tier > i })) };
    });
  }
  // ?gzmdr=b（2026-12-14 预览，用户：收集勋章要有猪币奖励）：铜 / 银 / 金每枚给多少（整百；会员不加成）
  // 2026-12-24 用户定收到五六成（?gzwk=0 回旧）：500 / 2,000 / 5,000；以前发过的不追回、不补发
  const REWARD = /[?&]gzwk=0/.test((root.location || {}).search || '') ? [1000, 3000, 10000] : [500, 2000, 5000];
  root.GongzhuMedals = { svg, state, SERIES, METAL, REWARD, total: SERIES.length * 3 };
})(typeof window !== 'undefined' ? window : globalThis);
