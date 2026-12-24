/* 拱猪 · 勋章（2026-12-08 用户：「我的」里片猪不沾 / 战胜高手是椭圆里拼两样东西，难看；照百变小咪重画、名字一律四个字）
 * 一枚 = 金属外圈（铜 / 银 / 金，细齿）+ 珐琅底（每个系列一种颜色，放射细纹）+ 同金属的浮雕图案（一整块剪影，不拼）。
 * 铜：素圈；银：多一圈连珠；金：连珠 + 底下一枝月桂。没拿到：米色盲压。画法照 zhamao-medals.js，图案和系列是拱猪自己的。
 * 进度全从本机战绩（GongzhuStats.summary）算，不碰规则。预览 ?gzme=b */
(function (root) {
  'use strict';
  const METAL = {
    1: ['#f4c79c', '#c4804a', '#6e3d1c'],
    2: ['#ffffff', '#b8c0c9', '#5f6873'],
    3: ['#fff3b8', '#e2ac36', '#7d5208'],
  };
  const BLIND = ['#f6f1e7', '#ddd4c3', '#b3a893'];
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
  // 图案：100×100 里，中心约 (50,47)，半径 ≤ 22；p = 金属色，e = 珐琅暗色（镂空用）
  const S = (p, w) => 'fill="none" stroke="' + p + '" stroke-width="' + (w || 5) + '" stroke-linecap="round" stroke-linejoin="round"';
  const GLYPH = {
    // 两张扇开的牌，前面那张一枚黑桃
    games: (p, e) => '<rect x="30" y="27" width="26" height="36" rx="4.5" transform="rotate(-14 43 45)" fill="' + e + '" stroke="' + p + '" stroke-width="4.2"/>' +
      '<rect x="44" y="27" width="26" height="36" rx="4.5" transform="rotate(12 57 45)" fill="' + p + '"/>' +
      '<path d="M57.5 36c-5 5-9 7.5-9 11.4 0 3 3.5 4.4 6.5 2.2-.4 2.6-1.4 4.2-2.8 5.4h10.6c-1.4-1.2-2.4-2.8-2.8-5.4 3 2.2 6.5.8 6.5-2.2 0-3.9-4-6.4-9-11.4Z" transform="rotate(12 57 45)" fill="' + e + '"/>',
    // 奖杯
    top: (p, e) => '<path d="M34 27h32v10c0 11-7 18-16 18s-16-7-16-18Z" fill="' + p + '"/><path d="M34 31h-7c0 8 4 12 10 13M66 31h7c0 8-4 12-10 13" ' + S(p, 4.2) + '/>' +
      '<rect x="46" y="54" width="8" height="8" fill="' + p + '"/><rect x="37" y="62" width="26" height="7" rx="2.5" fill="' + p + '"/><path d="M50 32l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6Z" fill="' + e + '"/>',
    // 王冠
    hard: (p) => '<path d="M27 62l-2.5-26 13 12L50 27l12.5 21 13-12L73 62Z" fill="' + p + '"/><rect x="27" y="65" width="46" height="6" rx="3" fill="' + p + '"/><circle cx="24.5" cy="34" r="3.6" fill="' + p + '"/><circle cx="50" cy="25" r="3.6" fill="' + p + '"/><circle cx="75.5" cy="34" r="3.6" fill="' + p + '"/>',
    // 盾牌，中间镂出一只猪鼻子（猪进不来）
    clean: (p, e) => '<path d="M50 24l20 7v13c0 13-8.5 21-20 26-11.5-5-20-13-20-26V31Z" fill="' + p + '"/>' +
      '<ellipse cx="50" cy="47" rx="11" ry="8.2" fill="' + e + '"/><ellipse cx="45.6" cy="47" rx="2.3" ry="3.4" fill="' + p + '"/><ellipse cx="54.4" cy="47" rx="2.3" ry="3.4" fill="' + p + '"/>',
    // 两座山（稳如泰山），山顶一点雪
    safe: (p, e) => '<path d="M22 68l19-32 9 14 7-10 21 28Z" fill="' + p + '"/><path d="M41 36l-5.6 9.5 3.6-1.6 2.4 2.6 2.6-2.4 3 1.4Z" fill="' + e + '" opacity=".55"/>',
    // 一颗心
    heart: (p) => '<path d="M50 69C37 59 26 51 26 40a11 11 0 0 1 24-5 11 11 0 0 1 24 5c0 11-11 19-24 29Z" fill="' + p + '"/>',
    // 羊头：圆脸 + 两只卷角
    sheep: (p, e) => '<path d="M36 40c-9-2-13 5-10 10 2.4 4 8 3.6 9-.4M64 40c9-2 13 5 10 10-2.4 4-8 3.6-9-.4" ' + S(p, 4.6) + '/>' +
      '<path d="M50 30c9 0 14 7 14 15 0 9-6 19-14 19s-14-10-14-19c0-8 5-15 14-15Z" fill="' + p + '"/>' +
      '<ellipse cx="44.5" cy="45" rx="2" ry="2.6" fill="' + e + '"/><ellipse cx="55.5" cy="45" rx="2" ry="2.6" fill="' + e + '"/><path d="M46.5 56q3.5 2.4 7 0" ' + S(e, 2.4) + '/>',
    // 一面旗
    net: (p) => '<path d="M35 26v45" ' + S(p, 4.6) + '/><path d="M37 28c8-4 14 3 22 0s10-3 12-2v20c-2-1-5-1-12 2s-14-4-22 0Z" fill="' + p + '"/>',
  };
  let uid = 0;
  function svg(series, tier, opts) {
    const o = opts || {}, id = 'gzmd' + (++uid);
    const t = tier | 0, M = t ? METAL[t] : BLIND, E = t ? ENAMEL[series] || ENAMEL.games : [BLIND[0], BLIND[1]];
    const metal = 'url(#' + id + 'm)', relief = 'url(#' + id + 'r)';
    let s = '<svg viewBox="0 0 100 100" class="gzmd t' + t + '" aria-hidden="true"><defs>' +
      '<linearGradient id="' + id + 'm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + M[0] + '"/><stop offset=".45" stop-color="' + M[1] + '"/><stop offset=".7" stop-color="' + M[0] + '"/><stop offset="1" stop-color="' + M[2] + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (t ? M[0] : '#ebe3d4') + '"/><stop offset="1" stop-color="' + (t ? M[1] : '#d2c7b3') + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'e" cx=".42" cy=".36" r=".75"><stop offset="0" stop-color="' + E[0] + '"/><stop offset="1" stop-color="' + E[1] + '"/></radialGradient>' +
      '<clipPath id="' + id + 'c"><circle cx="50" cy="50" r="36.5"/></clipPath></defs>';
    if (o.prog != null) {
      const L = 2 * Math.PI * 48.6, k = Math.max(0, Math.min(1, o.prog));
      s += '<circle cx="50" cy="50" r="48.6" fill="none" stroke="rgba(29,27,24,.1)" stroke-width="2.2"/>';
      if (k > 0) s += '<circle cx="50" cy="50" r="48.6" fill="none" stroke="' + METAL[Math.min(3, t + 1)][1] + '" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="' + (L * k).toFixed(1) + ' ' + L.toFixed(1) + '" transform="rotate(-90 50 50)"/>';
    }
    s += '<circle cx="50" cy="50" r="45.5" fill="' + metal + '" stroke="' + (t ? '#1d1b18' : '#b3a893') + '" stroke-width="' + (t ? 1.6 : 1.2) + '"/>' +
      '<circle cx="50" cy="50" r="43" fill="none" stroke="' + M[2] + '" stroke-opacity="' + (t ? .55 : .35) + '" stroke-width="2.4" stroke-dasharray="1 1.7"/>' +
      '<circle cx="50" cy="50" r="39.5" fill="' + M[2] + '" fill-opacity="' + (t ? .9 : .5) + '"/>' +
      '<circle cx="50" cy="50" r="38" fill="' + metal + '"/>' +
      '<circle cx="50" cy="50" r="36.5" fill="url(#' + id + 'e)"/>';
    s += '<g clip-path="url(#' + id + 'c)">';
    let rays = '';
    for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; rays += 'M' + (50 + Math.cos(a) * 9).toFixed(1) + ' ' + (50 + Math.sin(a) * 9).toFixed(1) + 'L' + (50 + Math.cos(a) * 37).toFixed(1) + ' ' + (50 + Math.sin(a) * 37).toFixed(1); }
    s += '<path d="' + rays + '" stroke="#fff" stroke-opacity="' + (t ? .07 : .25) + '" stroke-width=".8"/>';
    if (t) s += '<ellipse cx="38" cy="26" rx="30" ry="15" fill="#fff" fill-opacity=".13" transform="rotate(-28 38 26)"/>';
    s += '</g>';
    if (t >= 2) for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18; s += '<circle cx="' + (50 + Math.cos(a) * 33.2).toFixed(2) + '" cy="' + (50 + Math.sin(a) * 33.2).toFixed(2) + '" r=".95" fill="' + M[0] + '" fill-opacity=".85"/>'; }
    const g = GLYPH[series] || GLYPH.games, eDark = t ? E[1] : BLIND[1];
    s += '<g transform="translate(50 50) scale(.92) translate(-50 -50)">' +
      '<g transform="translate(0 1.8)" opacity="' + (t ? .45 : .7) + '">' + g(t ? '#0d0b09' : '#fffaf0', t ? '#0d0b09' : '#fffaf0') + '</g>' +
      (t ? '' : '<g transform="translate(0 -1.2)" opacity=".55">' + g(BLIND[2], BLIND[2]) + '</g>') +
      g(t ? relief : BLIND[1], eDark) + '</g>';
    if (t === 3) {
      let lf = '';
      for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 4; i++) {
        const a = Math.PI / 2 + side * (0.22 + i * 0.2), x = 50 + Math.cos(a) * 43.5, y = 50 + Math.sin(a) * 43.5, rot = (a * 180 / Math.PI) + (side > 0 ? 50 : -50) + 90;
        lf += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="2.1" ry="4.6" transform="rotate(' + rot.toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
      }
      s += '<g fill="' + metal + '" stroke="#5b3b06" stroke-width=".8">' + lf + '</g><circle cx="50" cy="93.6" r="2.6" fill="' + M[0] + '" stroke="#5b3b06" stroke-width=".8"/>';
    }
    return s + '</svg>';
  }

  // 金 / 银 / 铜的小图（勋章页顶上的枚数用）：红绶带吊一枚，盘面压一只猪鼻子；金的带月桂，和大勋章同一套金属色
  function mini(tier) {
    const id = 'gzmn' + (++uid), M = METAL[tier], leaf = (sd) => [0, 1, 2].map((i) => { const a = Math.PI / 2 + sd * (0.35 + i * 0.42), x = 20 + Math.cos(a) * 14.2, y = 31 + Math.sin(a) * 14.2; return '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="1.7" ry="3.5" transform="rotate(' + (a * 180 / Math.PI + (sd > 0 ? 140 : 40)).toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>'; }).join('');
    return '<svg viewBox="0 0 40 48" class="gzmd-mini" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + M[0] + '"/><stop offset=".5" stop-color="' + M[1] + '"/><stop offset=".72" stop-color="' + M[0] + '"/><stop offset="1" stop-color="' + M[2] + '"/></linearGradient></defs>' +
      '<g stroke="#1d1b18" stroke-width="1.3" stroke-linejoin="round"><path d="M8 2h9.5l7 17h-9.5Z" fill="#8f2a20"/><path d="M32 2h-9.5l-7 17h9.5Z" fill="#c9493a"/></g><path d="M27.3 2.7h1.9l-6.7 15.6h-1.9Z" fill="#f4dcae"/>' +
      '<circle cx="20" cy="31" r="14.4" fill="url(#' + id + ')" stroke="#1d1b18" stroke-width="1.4"/><circle cx="20" cy="31" r="10.8" fill="' + M[1] + '" stroke="' + M[2] + '" stroke-opacity=".75" stroke-width="1.1"/>' +
      '<ellipse cx="20" cy="31" rx="6.6" ry="5" fill="' + M[0] + '" stroke="' + M[2] + '" stroke-width="1"/><ellipse cx="17.6" cy="31" rx="1.2" ry="1.9" fill="' + M[2] + '"/><ellipse cx="22.4" cy="31" rx="1.2" ry="1.9" fill="' + M[2] + '"/>' +
      (tier === 3 ? '<g fill="' + M[0] + '" stroke="#5b3b06" stroke-width=".8">' + leaf(1) + leaf(-1) + '</g>' : '') + '</svg>';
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
  root.GongzhuMedals = { svg, mini, state, SERIES, METAL, REWARD, total: SERIES.length * 3 };
})(typeof window !== 'undefined' ? window : globalThis);
