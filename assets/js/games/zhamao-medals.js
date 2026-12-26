/* 百变小咪 · 勋章图（2026-11-26 用户：勋章太简陋，要高级一点）
 * 2026-12-26 用户：金银铜勋章本身不好看，照拱猪 gongzhu-medals.js 的规制重画（拱猪 12-24 定稿：连珠、月桂这类边上的装饰「浮夸」，收成干净圆边）：
 *   三档都是干净的圆边，只差金属颜色；银和金在盘面外多一圈细亮线。别再往边上加东西。
 *   全部扁平画法：金属三个色（亮 / 中 / 暗）切面 + 左上右下两道反光；图案沿中线一明一暗，底下压一层淡影；描边用同金属的深色，不用黑边。没拿到的是米色素胚。
 * 珐琅色、系列、图案的意思和以前一样（百变小咪自己的）。
 * svg(series, tier, opts)：tier 0 = 没拿到，1 铜 2 银 3 金；opts.prog（0–1）在外面画一圈细进度（朝下一档）。
 * 纯画图，不碰规则。规则（门槛 / 奖励）在后端 lib/zhamao-econ.js BADGES。 */
(function (root) {
  'use strict';
  const METAL = {
    1: ['#f4c79c', '#c4804a', '#6e3d1c'],   // 铜：亮 / 中 / 暗（进度圈、大卡光芒用中间色）
    2: ['#ffffff', '#b8c0c9', '#5f6873'],   // 银
    3: ['#fff3b8', '#e2ac36', '#7d5208'],   // 金
  };
  // 画勋章用的金属色：l 亮面 / m 中间 / d 暗面 / k 描边（同拱猪）
  const TONE = {
    0: { l: '#f3ecdf', m: '#e6dccb', d: '#d3c7b2', k: '#b9ad98' },
    1: { l: '#f6c69a', m: '#d58d56', d: '#a65f33', k: '#6a3517' },
    2: { l: '#ffffff', m: '#d4dbe3', d: '#97a3b1', k: '#525d6a' },
    3: { l: '#f9e2a0', m: '#e3b551', d: '#b98a34', k: '#7a5820' },
  };
  // 系列：珐琅色（亮 / 暗）
  const ENAMEL = {
    streak: ['#4f9a68', '#1f4d31'],
    games: ['#a15db0', '#4b2155'],
    hard: ['#d65a4c', '#6e1d16'],
    nine: ['#4a4540', '#12100e'],   // 黑漆
    big: ['#2f8f98', '#103f45'],
    bug: ['#46689a', '#16263f'],
    modes: ['#7d8f3c', '#33401a'],
    online: ['#c0517d', '#5a1934'],
  };
  // 图案：100×100 里，中心 (50,50)，半径 ≤ 27。c = { l, m, d } 金属色，e = 珐琅暗色（镂空用），R = 右半边的剪裁（沿中线一明一暗）
  const P = (d, f, x) => '<path d="' + d + '" fill="' + f + '"' + (x || '') + '/>', LN = (d, f, w) => '<path d="' + d + '" fill="none" stroke="' + f + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const two = (d, c, R) => P(d, c.l) + P(d, c.m, R), dot = (x, y, r, f, ry, x2) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (ry || r) + '" fill="' + f + '"' + (x2 || '') + '/>';
  const O = (x, y, r, ry) => { ry = ry || r; return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + ry + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + ry + ' 0 1 0 ' + -2 * r + ' 0Z'; };
  const STAR = 'M0-6 1.8-2.2 5.9-1.8 2.8 1 3.7 5.1 0 3-3.7 5.1-2.8 1-5.9-1.8-1.8-2.2Z', star = (x, y, k, f) => P(STAR, f, ' transform="translate(' + x + ' ' + y + ') scale(' + k + ')"');
  // 猫头（联机）：圆脸 + 两只尖耳
  const CAT = (x, y, r) => 'M' + (x - r) + ' ' + (y + r * 0.15) + 'C' + (x - r) + ' ' + (y + r * 0.85) + ' ' + (x - r * 0.55) + ' ' + (y + r) + ' ' + x + ' ' + (y + r) + 'S' + (x + r) + ' ' + (y + r * 0.85) + ' ' + (x + r) + ' ' + (y + r * 0.15) + 'L' + (x + r * 0.95) + ' ' + (y - r * 1.05) + 'L' + (x + r * 0.32) + ' ' + (y - r * 0.6) + 'Q' + x + ' ' + (y - r * 0.7) + ' ' + (x - r * 0.32) + ' ' + (y - r * 0.6) + 'L' + (x - r * 0.95) + ' ' + (y - r * 1.05) + 'Z';
  const GLYPH = {
    // 签到：日历一页，顶上两个挂环，页上一个勾
    streak: (c, e, R) => two('M30 33a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v35a5 5 0 0 1-5 5H35a5 5 0 0 1-5-5Z', c, R) + P('M30 33a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v7H30Z', c.d) +
      '<rect x="37" y="22" width="5" height="11" rx="2.5" fill="' + c.l + '"/><rect x="58" y="22" width="5" height="11" rx="2.5" fill="' + c.m + '"/>' + LN('M39.5 56l7 7 14-14', e, 5),
    // 对局：三张扇开的牌，前面那张一颗星
    games: (c, e) => '<g transform="rotate(-24 50 74)"><rect x="37" y="28" width="26" height="37" rx="4" fill="' + c.d + '"/></g><g transform="rotate(24 50 74)"><rect x="37" y="28" width="26" height="37" rx="4" fill="' + c.m + '"/></g>' +
      '<rect x="35.6" y="25.6" width="28.8" height="39.8" rx="5.2" fill="' + e + '"/><rect x="37" y="27" width="26" height="37" rx="4" fill="' + c.l + '"/><rect x="40" y="30" width="20" height="31" rx="2.2" fill="none" stroke="' + c.m + '" stroke-width="1.4"/>' + star(50, 46, 1.3, e),
    // 高手：王冠：五颗珠，冠带上三颗宝石
    hard: (c, e, R) => two('M29 62 24.5 37.5 37.5 48 50 28.5 62.5 48 75.5 37.5 71 62Z', c, R) + two('M30.5 65h39a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2h-39a2 2 0 0 1-2-2V67a2 2 0 0 1 2-2Z', c, R) + dot(24, 35, 3.6, c.l) + dot(50, 26, 3.9, c.l) + dot(76, 35, 3.6, c.m) + P('M50 45.5l4.3 5.7-4.3 5.7-4.3-5.7Z', e) + dot(39, 69.8, 1.9, e) + dot(50, 69.8, 1.9, e) + dot(61, 69.8, 1.9, e),
    // 九人桌：圆桌 + 绕一圈九个座（最上面那座大一点 = 赢家）
    nine: (c, e, R) => two(O(50, 50, 13.5), c, R) + dot(50, 50, 8.5, 'none').replace('fill="none"', 'fill="none" stroke="' + c.d + '" stroke-width="1.6"') +
      Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 9, x = 50 + Math.cos(a) * 24, y = 50 + Math.sin(a) * 24; return dot(x.toFixed(1), y.toFixed(1), i ? 3.7 : 5.2, x > 50.5 ? c.m : c.l); }).join('') + star(50, 50, 0.75, e),
    // 大赚：一摞三枚金币，最上面那枚压着猫爪印（2026-12-26 货币从小鱼干改成金币）
    big: (c, e, R) => [[48, 66], [52, 55.5], [50, 45]].map(([x, y]) => P('M' + (x - 23) + ' ' + y + 'v8a23 7.8 0 0 0 46 0V' + y + 'Z', c.d) + two(O(x, y, 23, 7.8), c, R) + LN('M' + (x - 23) + ' ' + (y + 4) + 'a23 7.8 0 0 0 46 0', e, 1.3)).join('') +
      dot(50, 47, 6.4, e, 3.6) + dot(42.2, 43.2, 2.3, e, 1.5) + dot(47, 41.2, 2.3, e, 1.5) + dot(53, 41.2, 2.3, e, 1.5) + dot(57.8, 43.2, 2.3, e, 1.5),
    // 捉虫：一只小虫，背上一道中缝
    bug: (c, e, R) => LN('M38.5 47l-9.5-5M61.5 47l9.5-5M38 56.5l-10.5 2.5M62 56.5l10.5 2.5M39.5 64.5l-6.5 6.5M60.5 64.5l6.5 6.5M46 31l-4.5-6.5M54 31l4.5-6.5', c.m, 3.4) +
      two(O(50, 35.5, 7), c, R) + two(O(50, 55, 12.5, 16), c, R) + LN('M50 41.5v28', e, 1.8) + dot(45, 51, 2.2, e) + dot(55, 58, 2.2, e),
    // 全能：四叶草（四个玩法都赢过）
    modes: (c, e, R) => LN('M52 58q4 10 13 14', c.m, 4) + two(O(50, 34.5, 10.5), c, R) + two(O(34.5, 50, 10.5), c, R) + two(O(65.5, 50, 10.5), c, R) + two(O(50, 65.5, 10.5), c, R) + dot(50, 50, 4.5, e),
    // 联机：两只猫头挨着
    online: (c, e, R) => P(CAT(36, 54, 11.5), c.d) + '<g stroke="' + e + '" stroke-width="3" paint-order="stroke">' + P(CAT(58.5, 50, 14.5), c.l) + '</g>' + P(CAT(58.5, 50, 14.5), c.m, R) +
      dot(32, 55, 1.7, e, 2.3) + dot(40, 55, 1.7, e, 2.3) + dot(53, 51, 2, e, 2.8) + dot(64, 51, 2, e, 2.8) + P('M57 57.5h3l-1.5 2Z', e),
  };
  let uid = 0;
  const TAU = Math.PI * 2, xy = (r, a) => (50 + Math.cos(a) * r).toFixed(2) + ' ' + (50 + Math.sin(a) * r).toFixed(2), C = (r, f, x) => '<circle cx="50" cy="50" r="' + r + '" fill="' + f + '"' + (x || '') + '/>', SK = (c, w) => ' stroke="' + c + '" stroke-width="' + w + '"';
  // 金属盘上的反光：左上、右下两道扇形亮面
  const wedge = (r, a, b, f, o) => P('M50 50L' + xy(r, a) + 'A' + r + ' ' + r + ' 0 0 1 ' + xy(r, b) + 'Z', f, ' opacity="' + o + '"');
  const shine = (r, c, o) => wedge(r, -2.8, -1.7, c.l, o) + wedge(r, 0.35, 1.3, c.l, o * 0.6);
  function svg(series, tier, opts) {
    const o = opts || {}, id = 'zmd' + (++uid), t = tier | 0, r = 36.5, c = TONE[t], E = t ? ENAMEL[series] || ENAMEL.games : [c.m, c.m];
    let s = '<svg viewBox="0 0 100 100" class="zmd t' + t + '" aria-hidden="true"><defs><radialGradient id="' + id + 'e" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="' + E[0] + '"/><stop offset="1" stop-color="' + E[1] + '"/></radialGradient>' +
      '<clipPath id="' + id + 'c"><circle cx="50" cy="50" r="' + r + '"/></clipPath><clipPath id="' + id + 'r"><rect x="50" y="0" width="50" height="100"/></clipPath></defs>';
    if (o.prog != null) {   // 朝下一档的进度：外面一圈细弧
      const L = TAU * 48.6, k = Math.max(0, Math.min(1, o.prog));
      s += C(48.6, 'none', SK('rgba(29,27,24,.1)', 2.2));
      if (k > 0) s += C(48.6, 'none', SK(METAL[Math.min(3, t + 1)][1], 2.2) + ' stroke-linecap="round" stroke-dasharray="' + (L * k).toFixed(1) + ' ' + L.toFixed(1) + '" transform="rotate(-90 50 50)"');
    }
    s += C(45, c.m, SK(c.k, t ? 1.5 : 1.1)) + (t ? shine(44.2, c, t === 3 ? 0.55 : 0.8) : '') + (t > 1 ? C(r + 4, c.d) + C(r + 2.9, c.l) : '') + C(r + 1.4, c.d);
    s += C(r, 'url(#' + id + 'e)');
    if (t) s += '<g clip-path="url(#' + id + 'c)">' + P('M' + (50 - r) + ' ' + (50 + r) + 'V' + (50 - r) + 'H' + (50 + r) + 'A' + r * 1.5 + ' ' + r * 1.5 + ' 0 0 0 ' + (50 - r) + ' ' + (50 + r) + 'Z', '#fff', ' opacity=".1"') + '</g>';
    const g = GLYPH[series] || GLYPH.games, R = ' clip-path="url(#' + id + 'r)"', sh = t ? '#120f0c' : '#fffdf8';
    s += '<g transform="translate(50 50) scale(.91) translate(-50 -50)"><g transform="translate(0 ' + (t ? 2.2 : 1.5) + ')" opacity="' + (t ? .35 : .8) + '">' + g({ l: sh, m: sh, d: sh }, sh, '') + '</g>' + g(t ? c : { l: '#d2c6b1', m: '#c9bca6', d: '#beb099' }, t ? E[1] : c.m, R) + '</g>';
    return s + '</svg>';
  }
  /* 系列 × 铜银金（2026-11-26 用户定全套；名字用户嫌原来的土，重拟成四字）。
   * id 同后端 lib/zhamao-econ.js BADGES（铜档沿用老 id：已经拿到的不动）；门槛 / 奖励也是后端的副本，只用来显示 */
  const SERIES = [
    ['streak', '签到', [['streak7', '七日不辍', '连续签到 7 天', 7, 5000], ['streak30', '满月之约', '连续签到 30 天', 30, 20000], ['streak100', '百日如一', '连续签到 100 天', 100, 50000]]],
    ['games', '对局', [['games100', '身经百战', '打满 100 局', 100, 10000], ['games500', '久经沙场', '打满 500 局', 500, 20000], ['games2000', '千锤百炼', '打满 2,000 局', 2000, 50000]]],
    ['hard', '高手', [['hard10', '初露锋芒', '对高手机器猫拿 10 次第一', 10, 10000], ['hard50', '技压群猫', '对高手机器猫拿 50 次第一', 50, 20000], ['hard200', '独孤求败', '对高手机器猫拿 200 次第一', 200, 50000]]],
    ['nine', '九人桌', [['nine1', '九席夺魁', '9 人局拿第一（组队算队伍赢）', 1, 10000], ['nine10', '十度称王', '9 人局拿 10 次第一', 10, 20000], ['nine50', '九桌霸主', '9 人局拿 50 次第一', 50, 50000]]],
    ['big', '大赚', [['big1000', '小有斩获', '一局净赚 1,000 以上', 1000, 10000], ['big2000', '满载而归', '一局净赚 2,000 以上', 2000, 20000], ['big3000', '富甲一方', '一局净赚 3,000 以上', 3000, 50000]]],
    ['bug', '捉虫', [['bug10', '眼明爪快', '「这步不对」标满 10 步', 10, 5000], ['bug50', '明察秋毫', '「这步不对」标满 50 步', 50, 20000], ['bug200', '百虫克星', '「这步不对」标满 200 步', 200, 50000]]],
    ['modes', '全能', [['modes2', '触类旁通', '赢过 2 种玩法', 2, 5000], ['modes4', '面面俱到', '经典、百变、角色、组队都赢过', 4, 20000], ['modes20', '样样精通', '四种玩法各赢 20 局', 4, 50000]]],
    ['online', '联机', [['online1', '旗开得胜', '联机拿一次第一', 1, 5000], ['online20', '声名鹊起', '联机拿 20 次第一', 20, 20000], ['online100', '名震江湖', '联机拿 100 次第一', 100, 50000]]],
  ];
  const BY_ID = {};
  SERIES.forEach(([sid, sname, tiers]) => tiers.forEach(([id, name, how, goal, reward], i) => { BY_ID[id] = { id, series: sid, seriesName: sname, tier: i + 1, name, how, goal, reward }; }));
  const meta = (id) => BY_ID[id] || null;
  const of = (id) => { const m = BY_ID[id]; return m ? svg(m.series, m.tier) : ''; };
  root.ZhamaoMedals = { svg, of, meta, SERIES, METAL, ENAMEL, total: Object.keys(BY_ID).length };
})(typeof window !== 'undefined' ? window : globalThis);
