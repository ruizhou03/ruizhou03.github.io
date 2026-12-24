/* 拱猪 · 商店里卖的互动（2026-12-24 用户：互动能不能有花猪币买的、会员才有的）—— 预览 ?gzemx=b，不带参数不加载，一切照旧
 *
 * 原来免费的那些（献花、泼水、鸡蛋、锤子、送猪、送羊……）一样都不动。新增六样：
 *   猪币买断：奶茶、蛋糕、阵雨、烟花；会员专属：锦鲤、舞狮。
 * 每样两套，照送猪 / 送羊的规矩：对真人友好，对机器人闹腾——
 *   奶茶  真人喝奶茶            | 奶茶反过来把机器人吸扁
 *   蛋糕  点蜡烛、吹灭、撒彩纸  | 整个糊脸上
 *   阵雨  下一会儿就出彩虹      | 越来越黑，一道雷劈成爆炸头
 *   烟花  头顶放三朵，最后一朵是猪鼻子 | 绑在火箭上送上天，打着小伞飘回来
 *   锦鲤  从头顶跃过龙门        | 拿尾巴左右开弓拍脸
 *   舞狮  摇头摆尾、吐一口彩带，戴上小狮子帽 | 一口吞了嚼两下再吐出来
 * 本文件只管画和动画：gongzhu-social.js 把 create(h) 要来（h = 它那些小零件），扔的时候叫 play()。
 * 目录和价钱在 gongzhu-shop-pv.js 的 CAT.emo。改了动画时长要跟着改 CD_LEN（从扔出去到画面干净，毫秒） */
(function (root) {
  'use strict';
  const KEYS = ['tea', 'cake', 'rain', 'fire', 'koi', 'lion'];
  const NAMES = { tea: '奶茶', cake: '蛋糕', rain: '阵雨', fire: '烟花', koi: '锦鲤', lion: '舞狮' };
  const REPLY = {
    tea: ['谢谢你的奶茶', '我被喝了？'], cake: ['好甜', '奶油糊我一脸'], rain: ['雨停了', '我短路了'],
    fire: ['好看！', '我飞起来了'], koi: ['沾沾好运', '别拿鱼打我'], lion: ['热闹热闹', '吐出来！'],
  };
  const CD_LEN = {   // 2026-12-24 实测，几个座位、屏幕大小都一样
    tea: [4850], teax: [4350], cake: [4600], cakex: [4050], rain: [4750], rainx: [4850],
    fire: [4400], firex: [5600], koi: [4350], koix: [5600], lion: [4950], lionx: [5600],
  };

  /* ───── 画（64 格，扁平贴纸，和现有道具同一套画法）───── */
  const INK = '#1d1b18', CREAM = '#fffdf6';
  const N = (v) => (Math.round(v * 100) / 100);
  const circ = (cx, cy, r, c, x) => '<circle cx="' + N(cx) + '" cy="' + N(cy) + '" r="' + N(r) + '" fill="' + c + '"' + (x || '') + '/>';
  const ell = (cx, cy, rx, ry, c, x) => '<ellipse cx="' + N(cx) + '" cy="' + N(cy) + '" rx="' + N(rx) + '" ry="' + N(ry) + '" fill="' + c + '"' + (x || '') + '/>';
  const pth = (d, c, x) => '<path d="' + d + '" fill="' + c + '"' + (x || '') + '/>';
  const stk = (d, c, w, x) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (x || '') + '/>';
  const rect = (x, y, w, h, r, c, e) => '<rect x="' + N(x) + '" y="' + N(y) + '" width="' + N(w) + '" height="' + N(h) + '" rx="' + r + '" fill="' + c + '"' + (e || '') + '/>';
  const g = (cls, s, x) => '<g class="' + cls + '"' + (x || '') + '>' + s + '</g>';
  const eye = (x, y, r) => circ(x, y, r, INK) + circ(x - r * 0.35, y - r * 0.38, r * 0.38, '#fff');
  const blush = (x, y) => ell(x, y, 3, 1.9, '#f08f8f', ' opacity=".7"');
  const snout = (x, y, s) => ell(x, y, 4.6 * s, 3.3 * s, '#f2a6b3') + ell(x - 1.6 * s, y, 0.85 * s, 1.3 * s, '#a94a5e') + ell(x + 1.6 * s, y, 0.85 * s, 1.3 * s, '#a94a5e');
  let uid = 0;

  // 奶茶：透明杯、珍珠、红吸管，杯身上一张小猪脸。liq = 奶茶那一层（喝的时候往下降），水面以下才有珍珠
  const CUP = 'M17.4 23h29.2l-3.3 31.6a3.6 3.6 0 0 1-3.6 3.2H24.3a3.6 3.6 0 0 1-3.6-3.2Z';
  function tea(o) {
    const id = 'gzxT' + (++uid), mad = o && o.mad, col = (o && o.col) || '#d8a06c';
    const pearl = [[24.6, 54], [30, 54.6], [35.6, 54.4], [40.2, 53.4], [27.4, 49.6], [33, 50], [38.4, 49.4]].map(([x, y]) => circ(x, y, 2.5, '#4b2a1e') + circ(x - 0.8, y - 0.9, 0.6, '#8a5a44')).join('');
    return '<defs><clipPath id="' + id + '"><path d="' + CUP + '"/></clipPath></defs>' +
      (o && o.straw === 0 ? '' : g('gzx-straw', stk('M35.4 24 40.6 4.6', '#c93f38', 5.4) + stk('M35.4 24 40.6 4.6', '#e8736a', 1.6))) +
      pth(CUP, '#fbeeda') + '<g clip-path="url(#' + id + ')">' + g('gzx-liq', rect(14, 28, 36, 34, 0, col) + pth('M14 28.5q9 3 18 0t18 0v-3H14Z', '#fbeeda')) + g('gzx-pearl', pearl) + '</g>' +
      pth('M15.6 20.6C16.4 14.6 23 11.6 32 11.6s15.6 3 16.4 9Z', '#f0dfc6') + stk('M20.4 18.4c1.2-2.6 4-4 7.2-4.5', '#fffaf0', 1.8) + rect(13.6, 19.6, 36.8, 5, 2.5, '#c93f38') + stk('M22 28.6l-1.1 0 1.9 20', '#fff', 1.8, ' opacity=".75"') +
      (o && o.straw === 0 ? '' : stk('M36.6 19.4 38.4 12.8', '#c93f38', 5.4) + stk('M37.2 17.4 38.4 12.8', '#e8736a', 1.6)) +
      eye(26, 36, 2.3) + eye(38, 36, 2.3) + (mad ? stk('M22.8 31.8l5 1.8M41.2 31.8l-5 1.8', INK, 1.9) : blush(22.8, 40.6) + blush(41.2, 40.6)) + snout(32, 41, 1);
  }
  // 蛋糕：粉奶油滴边、三颗草莓、一根蜡烛（火苗单独一层，吹灭时藏掉）
  const berry = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + pth('M0 6C-4.6 3-5.2-1.6-2.6-3.2-1-4 1-4 2.6-3.2 5.2-1.6 4.6 3 0 6Z', '#dc4238') + pth('M-3.2-3.4 0-5.2 3.2-3.4 1.4-2.2 0-1-1.4-2.2Z', '#6fae5c') + circ(-1.5, 0, 0.5, '#fbd9a0') + circ(1.6, 0.4, 0.5, '#fbd9a0') + circ(0, 2.8, 0.5, '#fbd9a0') + '</g>';
  const flame = () => g('gzx-flame', pth('M32 1.8c3.4 4 4 6 4 7.4a4 4 0 0 1-8 0c0-1.4.6-3.4 4-7.4Z', '#f5a623') + pth('M32 5.6c1.7 2 1.9 3 1.9 3.8a1.9 1.9 0 0 1-3.8 0c0-.8.2-1.8 1.9-3.8Z', '#fff0b0'));
  function cake(o) {
    const cd = !(o && o.candle === 0);
    return ell(32, 56.4, 24, 4, '#d9cbb6') + ell(32, 55.4, 24, 3.6, '#efe5d3') +
      rect(12, 33, 40, 22, 5, '#f3cd97') + rect(12, 43, 40, 3.6, 0, '#fff4df') +
      pth('M12 38v-3.5C12 29.5 20 27 32 27s20 2.5 20 7.5V38c0 2.6-3.6 2.6-3.6 0 0-1.8-3-1.8-3 0v2.8c0 2.6-3.8 2.6-3.8 0V38.5c0-1.8-3-1.8-3 0 0 2.4-3.6 2.4-3.6 0 0-1.8-3-1.8-3 0v4c0 2.6-3.8 2.6-3.8 0v-4c0-1.8-3-1.8-3 0 0 2.4-3.6 2.4-3.6 0 0-1.8-3-1.8-3 0C15.6 40.6 12 40.6 12 38Z', '#f49fb4') +
      ell(32, 31, 15.5, 2.6, '#f9bccb') +
      (cd ? rect(30, 10.6, 4, 19, 1.4, '#7fb7dc') + stk('M30.4 16l3.2-2M30.4 21.4l3.2-2M30.4 26.8l3.2-2', '#fff', 1.5) + flame() : '') +
      berry(20, 26, 1) + berry(44, 26, 1) + (cd ? '' : berry(32, 24.5, 1.15)) +
      eye(26, 48.4, 1.9) + eye(38, 48.4, 1.9) + stk('M30 50.4q2 1.9 4 0', INK, 1.7);
  }
  // 云：白云（真人）/ 乌云（机器人）
  const CLOUD = 'M16.5 44C8.5 44 5 38.5 5.6 33.5 6.2 28.5 10.5 26 14.5 26.4 14.5 17.5 21 12.5 28.5 12.5c6 0 10.5 3.4 12.5 8 5.5-1.8 11.5 1 12.5 7.2 4.5 1.2 6.5 5 5.6 9C58 41.5 54 44 49.5 44Z';
  function cloud(o) {
    const dk = o && o.dark, a = dk ? '#6d7484' : '#e3ebf2', b = dk ? '#565c6b' : '#c9d6e2', hi = dk ? '#838a99' : '#fff';
    return pth(CLOUD, a) + pth('M16.5 44C8.5 44 5 38.5 5.6 33.5 8 38 14 39.5 20 38.5c4 3 12 3 16 .5 6 2.5 14 1.5 22.5-3.5C58.6 41 54 44 49.5 44Z', b) + stk('M19.5 23c1.5-3 4-4.6 7-5', hi, 2.6) +
      eye(26, 31, 2.4) + eye(40, 31, 2.4) + (dk ? stk('M22.4 26.4l5.4 2M43.6 26.4l-5.4 2', INK, 2) + stk('M30.6 37q2.4-1.6 4.8 0', INK, 1.9) : blush(22, 35.4) + blush(44, 35.4) + stk('M30.6 35.4q2.4 2.2 4.8 0', INK, 1.9));
  }
  const DROP = (x, y, s) => '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M0-5C-3-1-3.4.6-3.4 2a3.4 3.4 0 0 0 6.8 0C3.4.6 3-1 0-5Z" fill="#5fa9dc"/>';
  const BOLT = '<path d="M20 0 5 27h9L8 50 29 19H18L27 0Z" fill="#ffcf3f" stroke="#e79a1d" stroke-width="2" stroke-linejoin="round"/>';
  const RB = ['#e4564c', '#f2a13c', '#f7d24f', '#74b86a', '#5b9fd6'];
  const bow = (cx, cy, r, w) => RB.map((c, i) => stk('M' + N(cx - r + i * w) + ' ' + cy + 'A' + N(r - i * w) + ' ' + N(r - i * w) + ' 0 0 1 ' + N(cx + r - i * w) + ' ' + cy, c, w + 0.4, ' stroke-linecap="butt"')).join('');
  const rainIcon = () => '<g transform="translate(1.5 7)">' + bow(34, 33, 25, 3) + '</g><g transform="translate(-1 14) scale(.84)">' + cloud() + '</g>' + DROP(17, 57, 0.9) + DROP(27, 59, 0.9) + DROP(37, 57, 0.9);
  const stormIcon = () => '<g transform="translate(20 34) scale(.56)">' + BOLT + '</g><g transform="translate(4 1) scale(.88)">' + cloud({ dark: 1 }) + '</g>';
  // 烟花：红纸筒、金箍、尖帽子，竖着的（飞的时候按方向转）
  function rocket() {
    return stk('M32 50V62', '#c79a5b', 3) + pth('M22.6 44 16 53.5l6.6-1.2Z', '#f0b43a') + pth('M41.4 44 48 53.5l-6.6-1.2Z', '#f0b43a') +
      rect(22, 20, 20, 32, 3.4, '#d8453a') + rect(22, 25, 20, 3.4, 0, '#f8d35e') + rect(22, 45, 20, 3.4, 0, '#f8d35e') + pth('M20.4 21.5 32 3 43.6 21.5Z', '#f8d35e') + pth('M32 3 43.6 21.5H36.5Z', '#efb63c') +
      eye(28, 34, 2.1) + eye(36, 34, 2.1) + blush(25, 38.4) + blush(39, 38.4) + stk('M30.2 38.4q1.8 1.8 3.6 0', INK, 1.8);
  }
  const fireIcon = () => '<g transform="rotate(32 32 32) translate(5.5 6) scale(.84)">' + rocket() + '</g>' +
    [[11, 14, '#e9b949'], [54, 47, '#f29aa6']].map(([x, y, c]) => stk('M' + x + ' ' + (y - 6) + 'v3.4M' + x + ' ' + (y + 6) + 'v-3.4M' + (x - 6) + ' ' + y + 'h3.4M' + (x + 6) + ' ' + y + 'h-3.4', c, 2.6)).join('');
  // 锦鲤：红白身子、金鳍（头朝右）；尾巴单独一组好摆
  function koi() {
    const R = '#e2502f', Gd = '#f3b23c';
    return g('gzx-tail', pth('M15 33C10 27 6 20 2.5 19c-1 5 1.5 9 4.5 12.5C4 35 .8 40 2 45.5 7 43.5 11 38.5 15 34.5Z', Gd) + stk('M12 32 5.5 24.5M12 34.5 5 41', '#dc8f1f', 1.3)) +
      pth('M26 21.5C29 13.5 40 12.5 45 20.5Z', Gd) + stk('M31 20l1.5-4M36 19.5l1-4.2', '#dc8f1f', 1.2) +
      pth('M12 33.5C19 23 31 18.5 42 19.5 52 20.5 59.5 26 60.5 32.5 58.5 40.5 50 46 40 46 29 46 19 42 12 33.5Z', '#fff6ea') +
      pth('M44 19.7C52 20.8 57.5 25 59.6 29.5 54 32 45.5 29 44 19.7Z', R) + pth('M25 23.6C30 20.6 36 19.4 40 19.5 41 27 36 33 30 33 26 33 24 28 25 23.6Z', R) +
      pth('M12 33.5C14.5 30 17.5 27.5 20.5 25.7 23 31 21.5 36 18.5 38.8 16 37.3 14 35.6 12 33.5Z', R) +
      stk('M27 38q2.5-2 5 0M33 41q2.5-2 5 0M34.5 35.5q2.5-2 5 0', '#ecc9a6', 1.4) +
      g('gzx-fin', pth('M40 41c-1 6-5.5 10-11 10.5 0-5 2.5-9.5 6-11.5Z', Gd)) +
      eye(51, 30.5, 2.5) + ell(47.6, 36.6, 2.8, 1.7, '#f0907f', ' opacity=".7"') + stk('M57.6 36.4q-2 1.4-3.8.6M58.5 37.5q.5 4-2.5 6', '#b9512f', 1.6);
  }
  // 舞狮：狮头正脸（上半脸和下巴分开，张嘴时下巴往下走）
  const LR = '#d9402f', LG = '#f3b93f', LW = '#fff4de', LD = '#a32a20';
  const fur = (pts, r, c) => pts.map(([x, y]) => circ(x, y, r, c)).join('');
  const ring = (cx, cy, rx, ry, n, a0, a1) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  function lionHead(o) {
    const open = o && o.open ? o.open : 0;   // 张多大（格）
    const jaw = '<g class="gzx-jaw"' + (open ? ' transform="translate(0 ' + open + ')"' : '') + '>' + fur(ring(32, 46, 13.5, 8, 7, 165, 15), 4.2, LW) + pth('M19 43h26c0 8-5 13-13 13s-13-5-13-13Z', LR) + pth('M22.5 43h19c0 5-3.5 8.5-9.5 8.5S22.5 48 22.5 43Z', '#f08a80') + '</g>';
    const ear = (m) => '<g class="gzx-ear' + (m < 0 ? ' r' : '') + '"><g transform="translate(32 0) scale(' + m + ' 1)">' + fur([[-24, 16.5], [-27, 21], [-21, 13.5]], 3.4, LW) + ell(-23.4, 19, 4.2, 5.6, LR, ' transform="rotate(-38 -23.4 19)"') + ell(-23, 19.4, 2.1, 3.2, '#f7a59b', ' transform="rotate(-38 -23 19.4)"') + '</g></g>';
    const eyeL = (x) => ell(x, 26.5, 6.4, 6.8, LW) + ell(x, 27, 4.7, 5.2, '#fff', ' stroke="' + INK + '" stroke-width="1.1"') + circ(x + (x < 32 ? 0.8 : -0.8), 27.6, 2.7, INK) + circ(x + (x < 32 ? 0 : -1.6), 26.6, 0.95, '#fff');
    return ear(1) + ear(-1) + '<path d="M19.5 40h25v' + N(6 + open) + 'h-25Z" fill="#7c1b18"/>' + jaw +
      fur(ring(32, 27, 21, 18, 13, 172, 368), 4.6, LW) +
      pth('M11.5 30C11.5 16 20 8.5 32 8.5S52.5 16 52.5 30c0 7-4 12.5-9 13.5H20.5c-5-1-9-6.5-9-13.5Z', LR) +
      stk('M20 14.6q3 3.4 6.5 3.4M44 14.6q-3 3.4-6.5 3.4', LG, 2) +
      circ(32, 14, 5, LG) + circ(32, 14, 3.1, '#dff1f6') + stk('M30.6 13.2l1.6-1.4', '#fff', 1.2) + circ(23.6, 11.4, 2.5, '#5aa4a0') + circ(40.4, 11.4, 2.5, '#5aa4a0') +
      eyeL(22.6) + eyeL(41.4) + g('gzx-lid', ell(22.6, 26.6, 6, 6.4, LR) + ell(41.4, 26.6, 6, 6.4, LR) + stk('M17.6 28.5q5 3.6 10 0M36.4 28.5q5 3.6 10 0', INK, 1.7)) +
      fur([[17, 19.5], [20.6, 18], [24.4, 18.6], [27.4, 20.4]], 2.5, LW) + fur([[47, 19.5], [43.4, 18], [39.6, 18.6], [36.6, 20.4]], 2.5, LW) +
      g('gzx-teeth', rect(24.5, 40.6, 4, 4.6, 1.2, '#fff') + rect(35.5, 40.6, 4, 4.6, 1.2, '#fff')) +
      fur(ring(32, 38.5, 14, 4.6, 8, 175, 5), 3.5, LW) + ell(32, 34.6, 7.4, 5, LG) + ell(32, 33.4, 5.4, 2.4, '#fbd982') + ell(29.2, 36, 1.5, 1.2, LD) + ell(34.8, 36, 1.5, 1.2, LD);
  }
  const noLid = (h) => h.replace(/<g class="gzx-lid">.*?<\/g>/, '');
  // 整只舞狮（96×64 格，头在右）：披被子、绒边、金鳞，前后两个人的腿
  function lionBody() {
    const leg = (x, y) => '<rect x="' + x + '" y="' + y + '" width="7" height="13" rx="3.4" fill="' + LG + '"/>';
    const cuff = [[10, 48], [15, 50], [20, 49], [25, 50.6], [30, 49.5], [35, 51], [40, 50], [45, 51], [50, 50], [55, 50.5]];
    const scale = (x, y) => stk('M' + (x - 3.6) + ' ' + y + 'q3.6 4 7.2 0', LG, 1.7);
    return g('gzx-ltail', stk('M9 30C3 28 2 21 6 17', LR, 4.4) + fur([[6, 15], [9.6, 14], [4.4, 11.6], [8.4, 10.4]], 3.1, LW)) +
      '<g class="gzp-lb">' + leg(20, 47) + leg(50, 48) + '</g><g class="gzp-la">' + leg(11, 47) + leg(41, 48) + '</g>' +
      pth('M7 47C5 35 8 26 17 23 26 20 32 26 42 25 52 24 62 20 68 26V44C66 51 60 51.6 50 52 30 53 16 51 7 47Z', LR) +
      stk('M8.5 34C14 26 20 24.5 26 25.5 34 27 44 28 60 24', LG, 2.2) +
      [[17, 32], [27, 33], [37, 34], [22, 38], [32, 40], [42, 40], [15, 42], [48, 34]].map(([x, y]) => scale(x, y)).join('') + fur(cuff, 3.5, LW);
  }
  const lionIcon = () => '<g transform="translate(0 3)">' + noLid(lionHead()) + '</g>';
  const DRAW = { tea: () => tea(), cake: () => cake(), rain: rainIcon, fire: fireIcon, koi: () => '<g transform="rotate(-24 32 32)">' + koi() + '</g>', lion: lionIcon };
  const DRAWX = { rain: stormIcon };   // 机器人面板里换个样子的：乌云打雷

  /* ───── 动画里才用的图 ───── */
  // 会动的那只外面套一圈奶白描边（同送猪：腿、嘴在动，「整幅再画一遍」的描边跟不上）
  const spr = (body, vb, cls) => { const id = 'gzxO' + (++uid);
    return '<svg class="gzp gzx" viewBox="' + (vb || '0 0 64 64') + '" overflow="visible" aria-hidden="true"><defs><filter id="' + id + '" x="-30%" y="-30%" width="160%" height="160%">' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feFlood flood-color="' + CREAM + '"/><feComposite in2="d" operator="in" result="o"/>' +
      '<feOffset in="d" dy="1.6" result="sd"/><feFlood flood-color="#5a4632" flood-opacity=".2"/><feComposite in2="sd" operator="in" result="s"/>' +
      '<feMerge><feMergeNode in="s"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g class="' + (cls || '') + '" filter="url(#' + id + ')">' + body + '</g></svg>'; };
  const raw = (body, vb) => '<svg viewBox="' + (vb || '0 0 64 64') + '" width="100%" height="100%" overflow="visible" aria-hidden="true">' + body + '</svg>';
  const LION_VB = '-2 -8 106 72';
  const lionAll = () => spr(lionBody() + '<g transform="translate(44 -6) scale(.86)"><g class="gzx-lhead">' + lionHead() + '</g></g>', LION_VB);
  // 生日尖帽
  const HAT = raw(pth('M8 45 24 5 40 45Z', '#e8637c', ' stroke="' + CREAM + '" stroke-width="5" stroke-linejoin="round" paint-order="stroke"') + pth('M20.6 13.6 31.5 23.7 34.8 32 17 22.6Z', '#f9d15c') + pth('M12.6 33.5 37.6 39 40 45H27L11 37.5Z', '#6fb3dc') + ell(24, 45, 16, 3.6, '#fff4df') + circ(24, 5.4, 4.8, '#f9d15c') + circ(22.6, 4, 1.4, '#fff0b0'), '0 0 48 50');
  // 小狮子帽：狮头的上半截，绒边压在额头上
  const LIONCAP = (() => {
    const ear = (m) => '<g transform="translate(40 0) scale(' + m + ' 1)">' + fur([[-27, 13], [-31, 18], [-23, 10]], 4, LW) + ell(-27, 17, 5, 6.4, LR, ' transform="rotate(-38 -27 17)"') + ell(-26.6, 17.6, 2.5, 3.8, '#f7a59b', ' transform="rotate(-38 -26.6 17.6)"') + '</g>';
    const e = (x) => ell(x, 27, 5.4, 5.6, LW) + ell(x, 27, 4, 4.3, '#fff', ' stroke="' + INK + '" stroke-width="1"') + circ(x + (x < 40 ? 0.7 : -0.7), 27.4, 2.3, INK) + circ(x + (x < 40 ? 0 : -1.4), 26.6, 0.8, '#fff');
    const body = ear(1) + ear(-1) + fur(ring(40, 34, 28, 27, 11, 190, 350), 4.4, LW) + pth('M12 40C12 18 23 7 40 7s28 11 28 33Z', LR) + stk('M22 17q5 4 10 4M58 17q-5 4-10 4', LG, 2.4) +
      circ(40, 14.5, 5.6, LG) + circ(40, 14.5, 3.4, '#dff1f6') + circ(29.6, 10.6, 2.8, '#5aa4a0') + circ(50.4, 10.6, 2.8, '#5aa4a0') + e(29) + e(51) + ell(40, 32.4, 5, 3.2, LG) + ell(38, 33, 1, 0.9, LD) + ell(42, 33, 1, 0.9, LD) +
      fur([[11, 40], [17, 42], [23, 40.6], [29, 42], [35, 40.6], [41, 42], [47, 40.6], [53, 42], [59, 40.6], [65, 42], [69.5, 40]], 4.6, LW);
    return spr(body, '0 0 80 48');
  })();
  // 糊了一脸奶油：只露两只眼睛（gzx-eyes 会眨）；盘子正面
  const CREAMFACE = raw(pth('M9 34C2 30 3 18 11 17 11 7 24 1 32 5 41-1 54 6 54 17 63 20 63 32 55 36 58 46 49 55 41 51 39 60 26 60 24 52 14 56 5 46 9 34Z', '#f49fb4') + pth('M14 34C8 31 9 21 16 21 16 12 26 7 33 11 41 6 50 12 49 20 57 23 56 32 50 34 52 43 45 49 39 46 36 53 28 53 26 47 18 50 11 43 14 34Z', '#fff7ea') +
    stk('M20 24q4-5 9-4M37 43q5 1 8-3M18 38q2 4 6 4', '#f0dcc0', 2) + '<g class="gzx-eyes">' + circ(24.5, 31, 4.6, '#fff') + circ(40.5, 31, 4.6, '#fff') + circ(25, 31.4, 2.6, INK) + circ(40, 31.4, 2.6, INK) + '</g>');
  const PLATE = raw(circ(32, 32, 29.5, '#8fb6c9') + circ(32, 32, 27, '#fffaf0') + circ(32, 32, 24.4, '#b9d6e2') + circ(32, 32, 23, '#fffaf0') + circ(32, 32, 15.6, '#e6dccb') + circ(32, 32, 14.2, '#f8f0e2'));
  const BERRY = raw('<g transform="translate(12 12) scale(1.9)">' + berry(0, 0, 1) + '</g>', '0 0 24 24');
  // 电得只剩骨架 / 熏黑的脸 / 爆炸头
  const XRAY = raw(circ(32, 32, 31.5, '#20242f') + stk('M32 13V8M24 47v6M32 48v7M40 47v6', '#eaf6ff', 2.6) + circ(32, 7, 2.6, '#eaf6ff') + '<rect x="15" y="14" width="34" height="30" rx="9" fill="none" stroke="#eaf6ff" stroke-width="3"/>' +
    stk('M21 23l6 6M27 23l-6 6M37 23l6 6M43 23l-6 6', '#eaf6ff', 2.6) + stk('M22 37h20M26 34.6v5M32 34.6v5M38 34.6v5', '#eaf6ff', 2.2));
  const SOOT = raw(circ(32, 32, 31.6, '#2e2925', ' opacity=".84"') + pth('M8 24q8 5 15 0M42 48q7 4 13-2', 'none', ' stroke="#4a433c" stroke-width="3" stroke-linecap="round"') + '<g class="gzx-eyes">' + circ(23, 30, 6, '#fff') + circ(41, 30, 6, '#fff') + circ(24, 30.6, 2.7, INK) + circ(40, 30.6, 2.7, INK) + '</g>' + ell(32, 44, 3, 3.6, '#120f0d'));
  const AFRO = raw(fur(ring(40, 36, 28, 24, 11, 178, 362), 9.4, CREAM) + fur(ring(40, 36, 28, 24, 11, 178, 362), 7.6, '#2b2622') + ell(40, 32, 28, 22, '#2b2622') + stk('M22 24q3-5 7-3M36 14q4-3 7 1M52 24q5-2 6 3M30 32q3-4 7-2M45 34q4-3 7 0', '#4d453e', 2.4), '0 0 80 48');
  const UMB = raw(stk('M32 26V60a4 4 0 0 1-8 0', '#8a5a34', 3) + pth('M4 30C5 13 17 4 32 4s27 9 28 26c-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0Z', '#e0534a', ' stroke="' + CREAM + '" stroke-width="3" stroke-linejoin="round" paint-order="stroke"') + pth('M18 30C18 16 24 7 32 4c8 3 14 12 14 26-4-4-10-4-14 0-4-4-10-4-14 0Z', '#fff4df') + circ(32, 3.6, 2.2, '#8a5a34'), '0 0 64 66');
  // 龙门：两根红柱、两层青瓦檐，匾上是猪鼻子（不写字）
  const GATE = (() => {
    const roof = (y, w, h) => pth('M' + (60 - w) + ' ' + (y + h) + 'C' + (60 - w + 8) + ' ' + (y + h - 1) + ' ' + (60 - w + 13) + ' ' + (y + 3) + ' ' + (60 - w + 17) + ' ' + y + 'H' + (60 + w - 17) + 'C' + (60 + w - 13) + ' ' + (y + 3) + ' ' + (60 + w - 8) + ' ' + (y + h - 1) + ' ' + (60 + w) + ' ' + (y + h) + 'Q' + (60 + w - 6) + ' ' + (y + h + 3.6) + ' ' + (60 + w - 12) + ' ' + (y + h + 2.4) + 'H' + (60 - w + 12) + 'Q' + (60 - w + 6) + ' ' + (y + h + 3.6) + ' ' + (60 - w) + ' ' + (y + h) + 'Z', '#3f7f86') +
      stk('M' + (60 - w + 16) + ' ' + y + 'H' + (60 + w - 16), '#f3b93f', 2.6) + Array.from({ length: Math.floor((w - 16) / 4.6) }, (_, i) => { const x = 60 - w + 20 + i * 9.2; return x < 60 + w - 18 ? stk('M' + N(x) + ' ' + (y + 3.4) + 'v' + (h - 3), '#5fa0a4', 1.5) : ''; }).join('');
    return spr(rect(15, 34, 8, 68, 1, '#c93f38') + rect(97, 34, 8, 68, 1, '#c93f38') + rect(12.5, 96, 13, 7, 1.5, '#cfc3b0') + rect(94.5, 96, 13, 7, 1.5, '#cfc3b0') + rect(17, 34, 2, 62, 1, '#e8736a') + rect(99, 34, 2, 62, 1, '#e8736a') +
      rect(10, 36, 100, 7, 1.5, '#d9402f') + rect(10, 38.4, 100, 2, 0, '#f3b93f') + rect(26, 20, 5, 16, 0, '#c93f38') + rect(89, 20, 5, 16, 0, '#c93f38') + roof(24, 58, 10) + roof(5, 40, 10) + rect(45, 15.5, 30, 19, 2.6, '#f3b93f') + rect(47.4, 17.8, 25.2, 14.4, 1.6, '#8f241d') + snout(60, 25, 1.35), '0 0 120 106');
  })();
  const WAVE = '<svg viewBox="0 0 80 26" width="100%" height="100%" overflow="visible" aria-hidden="true">' + ell(40, 14, 38, 10, CREAM) + ell(40, 14, 35.5, 8, '#8fcbea') + ell(40, 13, 26, 4.8, '#b9e0f3') + stk('M18 14q4-3 8 0t8 0M44 16q4-3 8 0t8 0', '#fff', 1.8) + '</svg>';
  const SUN = raw(Array.from({ length: 10 }, (_, i) => '<rect x="30" y="1" width="4" height="9" rx="2" fill="#f7b733" transform="rotate(' + i * 36 + ' 32 32)"/>').join('') + circ(32, 32, 17, '#fbd054') + eye(26.6, 31, 2) + eye(37.4, 31, 2) + blush(23.6, 35.6) + blush(40.4, 35.6) + stk('M29.4 35.4q2.6 2.4 5.2 0', INK, 1.8));
  const koiGold = () => koi().replace(/#e2502f/g, '#e8981f').replace(/#fff6ea/g, '#ffe28a').replace(/#ecc9a6/g, '#e9b13c').replace(/#f3b23c/g, '#fbc94f');

  const STYLE = '.gz-sp-flyer .gzx-lid{display:none}.gz-sp-flyer.is-blink .gzx-lid{display:inline}.gzx-flame{transform-box:fill-box;transform-origin:50% 100%;animation:gzxFl .22s ease-in-out infinite alternate}@keyframes gzxFl{from{transform:scale(.92,1.08) skewX(-5deg)}to{transform:scale(1.08,.94) skewX(6deg)}}' +
    '.gzx-lhead{transform-box:fill-box;transform-origin:42% 78%}.gzx-ltail{transform-box:fill-box;transform-origin:70% 100%;animation:gzp-wag .22s ease-in-out infinite alternate}.gzx-lhead .gzx-ear{transform-box:fill-box;transform-origin:100% 70%;animation:gzxEar .18s ease-in-out infinite alternate}.gzx-lhead .gzx-ear.r{transform-origin:0 70%;animation-direction:alternate-reverse}@keyframes gzxEar{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}' +
    '.gzx .gzx-tail{transform-box:fill-box;transform-origin:100% 50%;animation:gzxTail .13s ease-in-out infinite alternate}@keyframes gzxTail{from{transform:scaleX(.72) skewY(-8deg)}to{transform:scaleX(1.05) skewY(8deg)}}.gzx .gzx-fin{transform-box:fill-box;transform-origin:70% 0;animation:gzxEar .16s ease-in-out infinite alternate}' +
    '.gzx-eyes{transform-box:fill-box;transform-origin:50% 50%;animation:gzxBl 1.1s infinite}@keyframes gzxBl{0%,30%,44%,58%,100%{transform:none}37%,51%{transform:scaleY(.08)}}';

  // 牌桌面板：两页的小标签、没有的那几样右上角的小记号、气泡里买的那张小卡；商店：互动那一栏；会员中心：六格两排
  const STYLE_UI = `
.gz-sp-pages { display: flex; justify-content: center; gap: 22px; padding: 5px 0 2px; }
.gz-sp-pages button { position: relative; border: 0; background: none; padding: 5px 4px 7px; font: inherit; font-size: 13.5px; line-height: 1; color: #9a9184; cursor: pointer; }
.gz-sp-pages button[aria-selected="true"] { color: #1d1b18; font-weight: 700; }
.gz-sp-pages button[aria-selected="true"]::after { content: ''; position: absolute; left: 4px; right: 4px; bottom: 1px; height: 2.5px; border-radius: 2px; background: #b4392c; }
.gz-sp-props button { position: relative; }
.gz-sp-lk { position: absolute; top: 2px; right: 4px; width: 17px; height: 17px; border-radius: 50%; background: #fffdf8; box-shadow: 0 0 0 1.5px #fffdf8; display: grid; place-items: center; }
.gz-sp-lk svg { width: 17px; height: 17px; display: block; }
.gz-sp-lk.is-vip { background: linear-gradient(135deg, #f6e2a8, #c9a24a); color: #3b2a08; } .gz-sp-lk.is-vip svg { width: 11px; height: 11px; }
.gz-sp-props button.is-new .gz-sp-ic { animation: gzxNew .6s cubic-bezier(.3, 1.6, .5, 1); } @keyframes gzxNew { 0% { transform: scale(.5); } 45% { transform: scale(1.28); } }
.gz-social-pop.is-sell > :is(.gz-sp-props, .gz-sp-pages, .gz-sp-foot) { opacity: 0; pointer-events: none; }
.gz-social-pop.is-b > .gz-sp-sell { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; padding: 6px 10px; font-size: 15px; animation: gzxSell .18s ease-out; } @keyframes gzxSell { from { opacity: 0; transform: scale(.94); } }
.gz-sp-sell > .gz-sp-ic { width: 58px; height: 58px; } .gz-sp-sell > b { line-height: 1.1; } .gz-sp-sell .gzsh-price { font-size: 15px; }
.gz-sp-sell > div { display: flex; gap: 8px; margin-top: 5px; } .gz-sp-sell button { min-width: 74px; height: 32px; padding: 0 10px; box-sizing: border-box; border: 1.4px solid #1d1b18; border-radius: 16px; background: #fffdf8; color: #1d1b18; font: inherit; font-size: 13.5px; font-weight: 700; white-space: nowrap; cursor: pointer; }
.gz-sp-sell button.is-p { background: #b4392c; border-color: #b4392c; color: #fffdf8; } .gz-sp-sell button.is-g { background: linear-gradient(135deg, #f6e2a8, #c9a24a); border-color: #8a6a2a; color: #3b2a08; } .gz-sp-sell button[disabled] { background: #d9d2c5; border-color: #d9d2c5; color: #7d7568; cursor: default; }
.gzsh-dfx .gz-social { position: absolute; z-index: 5; }
.gzsh-emo { display: block; width: 62px; height: 62px; } .gzsh-emo svg { width: 100%; height: 100%; display: block; }
.gzsh-shop.is-day.is-lay .gzsh-g-emo { grid-template-columns: repeat(3, 1fr); --it: 66px; } .gzsh-tag.is-own { color: #6f8f57; font-weight: 700; }
.gzdy.is-lay .gzsh-duo { position: absolute; left: 0; bottom: 0; width: 0; height: 0; }
.gzdy.is-lay .gzsh-dav { position: absolute; left: -38px; bottom: 24px; width: 76px; height: 76px; border-radius: 50%; cursor: pointer; }
.gzsh-dav .gzsh-face { inset: 0; background: #fffdf8; box-shadow: 0 0 0 2.5px #fffdf8, 0 0 0 4px rgba(29, 27, 24, .5), 0 8px 14px rgba(60, 40, 20, .16); transition: opacity .22s; } .gzsh-shop:not([data-who="bot"]) .gzsh-dav .bot, .gzsh-shop[data-who="bot"] .gzsh-dav .me { opacity: 0; }
.gzsh-dwho { position: absolute; top: 10px; left: 0; transform: translateX(-50%); display: flex; padding: 2px; border-radius: 15px; background: rgba(255, 253, 248, .86); box-shadow: 0 0 0 1.2px rgba(29, 27, 24, .22); }
.gzsh-dwho button { height: 26px; padding: 0 12px; border: 0; border-radius: 13px; background: none; color: #6a6358; font: inherit; font-size: 13px; font-weight: 700; white-space: nowrap; cursor: pointer; }
.gzsh-shop:not([data-who="bot"]) .gzsh-dwho [data-who="me"], .gzsh-shop[data-who="bot"] .gzsh-dwho [data-who="bot"] { background: #1d1b18; color: #fffdf8; }
@media (max-width: 600px) { .gzdy.is-shop.is-lay.is-emo .art { left: 50%; } }
.gzmp.gzvc.gzvc .gzvc-looks.is-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 20px; }`;
  if (typeof document !== 'undefined') { const st = document.createElement('style'); st.textContent = STYLE + STYLE_UI; document.head.appendChild(st); }

  /* ───── 动画 ───── */
  function create(h) {
    const { mk, at, done, later, rnd, particles, hearts, shake, glow, steam, drips, settle, burst, squash, dizzy, bump, puff } = h;
    const box = (html, w, hh, cls) => { const e = mk(cls || 'gz-sp-dot', html); e.style.width = N(w) + 'px'; e.style.height = N(hh) + 'px'; e.style.borderRadius = '0'; return e; };
    const kf = (transform, t, o) => Object.assign({ transform, offset: t, opacity: 1, easing: 'ease-in-out' }, o);   // 缓动写在每一段上：写在整条上会把后面的时刻全拉偏
    const part = (el, q, frames, opt) => { const n = el.querySelector(q); return n ? n.animate(frames.map((f) => Object.assign({ easing: 'ease-in-out' }, f)), Object.assign({ fill: 'forwards' }, opt)) : null; };
    // 往头像上戴 / 贴一样东西：弹出来、停住、淡掉。ang 歪多少度
    function wear(html, w, hh, x, y, ms, ang, from) {
      const e = box(html, w, hh), R = ang ? ' rotate(' + ang + 'deg)' : '', f = from == null ? -10 : from;
      done(e.animate([kf(at(x, y + f, w, hh, R + ' scale(.3)'), 0, { opacity: 0 }), kf(at(x, y, w, hh, R + ' scale(1.16)'), 160 / ms), kf(at(x, y, w, hh, R + ' scale(.95)'), 260 / ms), kf(at(x, y, w, hh, R), 340 / ms),
        kf(at(x, y, w, hh, R), 1 - 220 / ms), kf(at(x, y - 3, w, hh, R + ' scale(.92)'), 1, { opacity: 0 })], { duration: ms, fill: 'both' }), e);
      return e;
    }
    // 从我这边抛过去（640 毫秒，和别的道具一样），落地后叫 then(el)
    const FLY = 640;
    function toss(html, a, end, w, hh, o, then) {
      const el = box(html, w, hh, 'gz-sp-flyer' + (o.cls || '')), fr = [], n = 18, lift = (o.lift == null ? 80 : o.lift) + Math.hypot(end.x - a.x, end.y - a.y) * 0.18, mx = (a.x + end.x) / 2, my = Math.min(a.y, end.y) - lift;
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t, x = u * u * a.x + 2 * u * t * mx + t * t * end.x, y = u * u * a.y + 2 * u * t * my + t * t * end.y;
        fr.push({ transform: at(x, y, w, hh, ' rotate(' + N((o.r0 || 0) + ((o.r1 || 0) - (o.r0 || 0)) * t) + 'deg) scale(' + N(0.5 + 0.5 * t) + ')' + (o.flip ? ' scale(-1,1)' : '')) });
      }
      el.animate(fr, { duration: FLY, easing: 'cubic-bezier(.35,.1,.45,1)', fill: 'forwards' }).finished.then(() => then(el), () => el.remove());
      return el;
    }
    // 该站头像哪一边：左边放得下就左边（右上角是剩牌数角标），贴着屏幕边才换右边。d = 1 左边、-1 右边
    const side = (c, w) => (c.x - c.r - w < 4 ? -1 : 1);
    // 头像自己的动作：一条时间轴排到底，中间不断
    const pose = (av, frames, ms, o) => av.animate(frames.map(([t, tr, e]) => ({ offset: t, transform: tr || 'none', easing: e || 'ease-in-out' })), Object.assign({ duration: ms }, o));

    /* 一、奶茶 */
    const CUPW = (r) => Math.max(34, r * 2 * 1.16);
    function straw(x0, y0, x1, y1, bend, w, col) {   // 从杯盖到嘴边的一根弯吸管；返回元素和沿着它走的点
      const L = Math.min(x0, x1) - 20, T = Math.min(y0, y1, bend) - 20, W = Math.abs(x1 - x0) + 40, H = Math.max(y0, y1) - T + 20, p = (x, y) => N(x - L) + ' ' + N(y - T);
      const id = 'M' + p(x0, y0) + 'C' + p(x0 + (x1 - x0) * 0.1, bend) + ' ' + p(x0 + (x1 - x0) * 0.7, bend) + ' ' + p(x1, y1);
      const e = box('<svg viewBox="0 0 ' + N(W) + ' ' + N(H) + '" width="100%" height="100%" overflow="visible"><g fill="none" stroke-linecap="round"><path d="' + id + '" pathLength="100" stroke="' + CREAM + '" stroke-width="' + N(w + 3) + '"/><path d="' + id + '" pathLength="100" stroke="' + col + '" stroke-width="' + N(w) + '"/><path d="' + id + '" pathLength="100" stroke="#f0958d" stroke-width="' + N(w * 0.3) + '"/></g></svg>', W, H);
      e.style.transform = 'translate(' + N(L) + 'px,' + N(T) + 'px)';
      const B = (t, q0, q1, q2, q3) => { const u = 1 - t; return u * u * u * q0 + 3 * u * u * t * q1 + 3 * u * t * t * q2 + t * t * t * q3; };
      const pt = (t) => ({ x: B(t, x0, x0 + (x1 - x0) * 0.1, x0 + (x1 - x0) * 0.7, x1), y: B(t, y0, bend, bend, y1) });
      e.querySelectorAll('path').forEach((n) => { n.style.strokeDasharray = '100 200'; n.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 220, easing: 'ease-out', fill: 'both' }); });
      const away = () => { e.querySelectorAll('path').forEach((n) => n.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }], { duration: 180, easing: 'ease-in', fill: 'forwards' })); later(190, () => e.remove()); };
      return { e, pt, away };
    }
    function pearls(pt, n, s, dur, back, col) {   // 珍珠顺着吸管一颗颗过去
      for (let i = 0; i < n; i++) {
        const p = mk('gz-sp-dot'), f = [];
        p.style.width = p.style.height = N(s) + 'px'; p.style.background = col || '#4b2a1e'; p.style.boxShadow = 'inset ' + N(s * 0.18) + 'px ' + N(s * 0.18) + 'px 0 rgba(255,255,255,.28)';
        for (let j = 0; j <= 8; j++) { const t = back ? 1 - j / 8 : j / 8, q = pt(t); f.push({ transform: at(q.x, q.y, s, s), opacity: j === 0 || j === 8 ? 0 : 1 }); }
        done(p.animate(f, { duration: dur, delay: i * dur * 0.34, easing: 'linear', fill: 'both' }), p);
      }
    }
    function teaAt(x) {
      const { c, k } = x, W = CUPW(c.r) * (x.bot ? 1.12 : 1), d = side(c, W * 0.9);
      return { W, d, x: c.x - d * (c.r + W * (x.bot ? 0.46 : 0.3)), y: c.y + c.r * (x.bot ? 0.42 : 0.78) + 2 * k };
    }
    function teaIn(x) {
      const { c, k, av, a } = x, P = teaAt(x), W = P.W, D = 3500, sipT = [0.14, 0.31, 0.48];
      toss(spr(tea()), a, P, W, W, { r0: -20 * P.d, r1: 0 }, (el) => {
        el.innerHTML = spr(tea({ straw: 0 }));
        const f = (y, sx, sy, r) => at(P.x, P.y + y, W, W, ' rotate(' + (r || 0) + 'deg) scale(' + sx + ',' + sy + ')');
        settle(el, [kf(f(2, 1.14, 0.84), 0), kf(f(-3 * k, 0.95, 1.06), 0.04), kf(f(0, 1, 1), 0.08), ...sipT.flatMap((t) => [kf(f(0, 1, 1), t), kf(f(1, 0.95, 1.03), t + 0.06), kf(f(0, 1, 1), t + 0.12)]),
          kf(f(0, 1, 1), 0.68), kf(f(0, 1.1, 0.88), 0.71), kf(f(-12 * k, 0.96, 1.06, -8 * P.d), 0.76), kf(f(0, 1.08, 0.92), 0.81), kf(f(0, 1, 1), 0.85), kf(f(0, 1, 1), 0.93), kf(f(6 * k, 0.7, 0.7), 1, { opacity: 0 })], { duration: D });
        puff(P.x, P.y + W * 0.42, 0, k * 0.8);
        const mx = c.x - P.d * c.r * 0.12, my = c.y + c.r * 0.46, s = Math.max(3.4, c.r * 0.19);
        let st; later(D * 0.07, () => { st = straw(P.x + W * 0.04, P.y - W * 0.27, mx, my, Math.min(P.y - W * 0.5, my - c.r * 0.5), s, '#c93f38'); });
        part(el, '.gzx-liq', [0, sipT[0], sipT[0] + 0.12, sipT[1], sipT[1] + 0.12, sipT[2], sipT[2] + 0.12, 1].map((t, i) => ({ offset: t, transform: 'translateY(' + [0, 0, 9, 9, 18, 18, 29, 29][i] + 'px)' })), { duration: D });
        part(el, '.gzx-pearl', [{ offset: 0, opacity: 1 }, { offset: 0.52, opacity: 1 }, { offset: 0.6, opacity: 0 }, { offset: 1, opacity: 0 }], { duration: D });
        pose(av, [[0], [sipT[0]], ...sipT.flatMap((t, i) => [[t + 0.05, 'scale(.93,1.05)'], [t + 0.11, 'scale(' + (1.07 + i * 0.03) + ',.95)'], [t + 0.15]]), [0.72], [0.77, 'translateY(-9px) scale(1.05)'], [0.82, 'translateY(1px) scale(1.04,.96)'], [0.86], [1]], D);
        sipT.forEach((t, i) => later(D * t, () => { if (st) pearls(st.pt, 2 + i, s * 0.86, 300); }));
        later(D * 0.66, () => { if (st) st.away(); });
        later(D * 0.84, () => cheeks(c));
        later(D * 0.72, () => { hearts(c.x, c.y - c.r * 0.9, 3, '#f2788a', k); });
      });
      h.sfx('ptea', FLY);
    }
    function cheeks(c) {   // 喝得脸红扑扑
      const w = c.r * 2, e = box(raw(ell(16, 42, 6.4, 4, '#f2788a', ' opacity=".75"') + ell(48, 42, 6.4, 4, '#f2788a', ' opacity=".75"')), w, w);
      done(e.animate([{ transform: at(c.x, c.y, w, w), opacity: 0 }, { transform: at(c.x, c.y, w, w), opacity: 1, offset: 0.2 }, { transform: at(c.x, c.y, w, w), opacity: 1, offset: 0.75 }, { transform: at(c.x, c.y, w, w), opacity: 0 }], { duration: 1000, fill: 'both' }), e);
    }
    function teaX(x) {   // 奶茶反过来喝机器人：吸一口瘪一圈，杯子越来越满，最后「啵」地弹回来
      const { c, k, av, a } = x, P = teaAt(x), W = P.W, D = 3700, T = [0.17, 0.31, 0.45], OIL = '#9db9cf';
      toss(spr(tea({ mad: 1 })), a, P, W, W, { r0: -20 * P.d, r1: 0 }, (el) => {
        el.innerHTML = spr(tea({ straw: 0, mad: 1, col: OIL }));
        const f = (y, sx, sy, r) => at(P.x, P.y + y, W, W, ' rotate(' + (r || 0) + 'deg) scale(' + sx + ',' + sy + ')');
        settle(el, [kf(f(2, 1.14, 0.84), 0), kf(f(0, 1, 1), 0.06), ...T.flatMap((t, i) => [kf(f(0, 1 + i * 0.03, 1), t), kf(f(1, 0.93, 1.06), t + 0.05), kf(f(0, 1.08 + i * 0.03, 0.96), t + 0.1)]),
          kf(f(0, 1.1, 0.98), 0.62), kf(f(0, 1.2, 0.86), 0.66), kf(f(-14 * k, 0.94, 1.08, -10 * P.d), 0.72), kf(f(0, 1.08, 0.92), 0.78), kf(f(-9 * k, 1, 1, 8 * P.d), 0.83), kf(f(0, 1.04, 0.96), 0.88), kf(f(0, 1, 1), 0.93), kf(f(6 * k, 0.7, 0.7), 1, { opacity: 0 })], { duration: D });
        puff(P.x, P.y + W * 0.42, 0, k * 0.8);
        const mx = c.x - P.d * c.r * 0.35, my = c.y - c.r * 0.5, s = Math.max(3.8, c.r * 0.22);
        let st; later(D * 0.08, () => { st = straw(P.x + W * 0.04, P.y - W * 0.27, mx, my, Math.min(P.y - W * 0.62, my - c.r * 0.6), s, '#c93f38'); later(170, () => { burst(mx, my, 26 * k); shake(av, 3, 3); }); });
        part(el, '.gzx-liq', [0, T[0], T[0] + 0.1, T[1], T[1] + 0.1, T[2], T[2] + 0.1, 1].map((t, i) => ({ offset: t, transform: 'translateY(' + [30, 30, 20, 20, 10, 10, 0, 0][i] + 'px)' })), { duration: D });
        const flat = (w, hh) => 'translateX(' + N(-P.d * 1.5) + 'px) scale(' + w + ',' + hh + ')';
        later(D * 0.13, () => {   // 0.13–0.86：吸瘪、撑不住了弹回来
          const q = D * 0.73, at2 = (t) => (t - 0.13) / 0.73;
          pose(av, [[0], [at2(T[0])], [at2(T[0] + 0.08), flat(0.8, 1.05)], [at2(T[1]), flat(0.84, 1.03)], [at2(T[1] + 0.08), flat(0.6, 1.09)], [at2(T[2]), flat(0.64, 1.07)], [at2(T[2] + 0.08), flat(0.32, 1.14)], [at2(0.62), flat(0.34, 1.12), 'ease-in'],
            [at2(0.66), 'scale(1.36,.8)'], [at2(0.71), 'scale(.88,1.14)'], [at2(0.76), 'scale(1.1,.94)'], [at2(0.81), 'scale(.97,1.03)'], [1]], q);
        });
        T.forEach((t) => later(D * t, () => { if (st) pearls(st.pt, 3, s * 0.8, 260, true, OIL); }));
        later(D * 0.61, () => { if (st) st.away(); });
        later(D * 0.645, () => { burst(c.x, c.y, 58 * k); particles(c.x, c.y, 8, ['#f8d35e', '#fff6d0', OIL], { dist: [30, 54], size: [5, 8], grav: 16, dur: 600 }, k); });
        later(D * 0.71, () => dizzy(c, k, 1000));
      });
      h.sfx('pteax', FLY);
    }

    /* 二、蛋糕 */
    function cakeIn(x) {   // 端到旁边，戴上尖帽子晃两下，凑过去鼓足气吹灭蜡烛，彩纸撒下来
      const { c, k, av, a } = x, W = Math.max(38, c.r * 2 * 1.3), d = side(c, W * 0.95), E = { x: c.x - d * (c.r + W * 0.4), y: c.y + c.r * 0.42 }, D = 3800;
      const lean = (m, s, r) => 'translate(' + N(-d * m * c.r) + 'px,0) rotate(' + N(-d * r) + 'deg) scale(' + s + ')';
      toss(spr(cake()), a, E, W, W, { r0: 14 * d, r1: 0 }, (el) => {
        const f = (y, sx, sy) => at(E.x, E.y + y, W, W, ' scale(' + sx + ',' + sy + ')');
        settle(el, [kf(f(2, 1.16, 0.82), 0), kf(f(-4 * k, 0.95, 1.06), 0.05), kf(f(0, 1, 1), 0.09), kf(f(0, 1, 1), 0.7), kf(f(-8 * k, 0.97, 1.05), 0.75), kf(f(0, 1.05, 0.94), 0.8), kf(f(0, 1, 1), 0.84), kf(f(0, 1, 1), 0.92), kf(f(4 * k, 0.8, 0.8), 1, { opacity: 0 })], { duration: D });
        puff(E.x, E.y + W * 0.4, 0, k * 0.8);
        // 尖帽子跟着头像一起动：同一条时间轴，绕头像中心转
        const P = [[0], [0.1, 'scale(1.06,.95)'], [0.14], [0.2, 'rotate(-8deg)'], [0.27, 'rotate(8deg)'], [0.34, 'rotate(-8deg)'], [0.4], [0.46, lean(-0.18, 1.12, -8)], [0.5, lean(-0.2, 1.14, -10), 'ease-in'], [0.53, lean(0.3, 0.97, 14)], [0.61, lean(0.26, 0.98, 12)], [0.66],
          [0.71, 'translateY(-10px) scale(1.05)'], [0.76, 'translateY(1px) scale(1.03,.97)'], [0.8], [1]];
        pose(av, P, D);
        const hw = c.r * 1.06, hh = hw * 50 / 48, hat = box(HAT, hw, hh);
        hat.style.transformOrigin = '0 0';
        done(hat.animate(P.map(([t, tr]) => ({ offset: t, easing: 'ease-in-out', opacity: t < 0.1 ? 0 : 1, transform: 'translate(' + N(c.x) + 'px,' + N(c.y) + 'px) ' + (tr || '') + ' translate(' + N(-c.r * 0.42) + 'px,' + N(-c.r * 1.12 - (t < 0.1 ? 14 * k : 0)) + 'px) rotate(-20deg) translate(' + N(-hw / 2) + 'px,' + N(-hh / 2) + 'px)' }))
          .map((q, i, all) => (i === all.length - 1 ? Object.assign(q, { opacity: 0 }) : q)), { duration: D, fill: 'both' }), hat);
        later(D * 0.525, () => {   // 呼——
          const fl = el.querySelector('.gzx-flame'); if (fl) { fl.style.animation = 'none'; fl.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + -8 * d + 'px) scale(1.5,.5) skewX(' + 30 * d + 'deg)', opacity: 1, offset: 0.5 }, { transform: 'translateX(' + -12 * d + 'px) scale(.1)', opacity: 0 }], { duration: 220, fill: 'forwards' }); }
          const x0 = c.x - d * c.r * 0.75, x1 = E.x + d * 2 * k, yy = E.y - W * 0.3;
          for (let i = 0; i < 3; i++) { const w = 15 * k, e = box(BREATH, w, w * 0.5), dy = (i - 1) * 5 * k, fb = (px, s) => at(px, yy + dy, w, w * 0.5, ' scale(' + -d * s + ',' + s + ')'); done(e.animate([{ transform: fb(x0, 0.4), opacity: 0 }, { transform: fb((x0 + x1) / 2, 1), opacity: 1, offset: 0.45 }, { transform: fb(x1 - d * 8 * k, 1.1), opacity: 0 }], { duration: 340, delay: i * 40, easing: 'ease-out', fill: 'both' }), e); }
          later(200, () => steam(E.x, E.y - W * 0.4, k * 0.7));
        });
        later(D * 0.64, () => {
          const cols = ['#e8637c', '#f9d15c', '#6fb3dc', '#7cc08a', '#b48ad0'], mx = c.x - d * c.r * 0.9;
          [-1, 1].forEach((m) => particles(mx + m * (c.r + W * 0.55), c.y + c.r * 0.9, 13, cols, { shape: 'petal', spread: m < 0 ? [-88, -34] : [-146, -92], dist: [38, 84], size: [5, 9], grav: 50, dur: 1300 }, k));
        });
      });
      h.sfx('pcake', FLY);
    }
    const BREATH = raw(stk('M2 6q10-5 20 0t20 0 18-2', '#a9cfe2', 5), '0 0 62 12');
    function cakeX(x) {   // 整个糊在脸上：盘子慢慢滑下来，只剩两只眼睛眨巴，再把奶油甩干净
      const { c, k, av, a } = x, W = Math.max(38, c.r * 2 * 1.25), E = { x: c.x, y: c.y }, D = 3400, R = c.r * 2 * 1.24, pw = c.r * 2 * 1.16;
      toss(spr(cake({ candle: 0 })), a, E, W, W, { r0: 0, r1: 360, lift: 60 }, (el) => {
        el.remove();
        burst(c.x, c.y, 66 * k); squash(av, 1);
        particles(c.x, c.y, 16, ['#fff7ea', '#f49fb4', '#f3cd97', '#fff7ea', '#dc4238'], { dist: [30, 66], size: [6, 11], grav: 40, dur: 850 }, k);
        const cr = box(CREAMFACE, R, R), fc = (y, sx, sy, r) => at(c.x, c.y + y, R, R, ' rotate(' + (r || 0) + 'deg) scale(' + sx + ',' + sy + ')'), W3 = [0.6, 0.64, 0.68, 0.72, 0.76];
        done(cr.animate([kf(fc(0, 1.3, 0.8), 0), kf(fc(0, 0.96, 1.05), 0.05), kf(fc(0, 1, 1), 0.09), kf(fc(3 * k, 1, 1.05), 0.56), ...W3.map((t, i) => kf(fc(3 * k, 1 - i * 0.1, 1.05 - i * 0.1, i % 2 ? 9 : -9), t, { opacity: 1 - i * 0.12 })), kf(fc(6 * k, 0.4, 0.4), 0.84, { opacity: 0 }), kf(fc(6 * k, 0.4, 0.4), 1, { opacity: 0 })], { duration: D, fill: 'both' }), cr);
        const pl = box(PLATE, pw, pw), fp = (y, r, sy) => at(c.x + r * 0.12 * k, c.y + y, pw, pw, ' rotate(' + r + 'deg) scale(1,' + (sy || 1) + ')');
        done(pl.animate([kf(fp(0, 0, 0.86), 0), kf(fp(0, 0), 0.05), kf(fp(1, 2), 0.17), kf(fp(c.r * 0.35, 6), 0.26, { easing: 'ease-in' }), kf(fp(c.r * 2.4 + 24 * k, 46), 0.4, { opacity: 0 }), kf(fp(c.r * 2.4 + 24 * k, 46), 1, { opacity: 0 })], { duration: D, fill: 'both' }), pl);
        const bw = c.r * 0.86, b = box(BERRY, bw, bw), fb = (y, r, s) => at(c.x - c.r * 0.16, c.y - c.r * 1.12 + y, bw, bw, ' rotate(' + r + 'deg) scale(' + (s || 1) + ')');
        done(b.animate([kf(fb(-34 * k, -160, 0.8), 0, { opacity: 0 }), kf(fb(-34 * k, -160, 0.8), 0.24, { opacity: 0 }), kf(fb(-30 * k, -120), 0.27, { easing: 'ease-in' }), kf(fb(0, 0, 1.12), 0.36), kf(fb(-3 * k, 0), 0.4), kf(fb(0, 0), 0.43), kf(fb(0, 0), 0.6), kf(fb(-10 * k, 60), 0.66), kf(fb(c.r * 2.6, 300), 0.82, { opacity: 0 }), kf(fb(c.r * 2.6, 300), 1, { opacity: 0 })], { duration: D, fill: 'both' }), b);
        later(D * 0.36, () => squash(av, 0.3));
        [0.3, 0.44].forEach((t, i) => later(D * t, () => drips(c.x + (i ? 6 : -4) * k, c.y + c.r * 0.8, i ? '#f49fb4' : '#fff3df', k)));
        later(D * 0.59, () => { pose(av, [[0], [0.12, 'rotate(-14deg)'], [0.3, 'rotate(14deg)'], [0.48, 'rotate(-14deg)'], [0.66, 'rotate(12deg)'], [0.84, 'rotate(-6deg)'], [1]], D * 0.26); });
        [0.62, 0.69, 0.76].forEach((t) => later(D * t, () => particles(c.x, c.y, 7, ['#fff7ea', '#f49fb4', '#fff7ea'], { dist: [28, 58], size: [5, 9], grav: 30, dur: 650 }, k)));
      });
      h.sfx('pcakex', FLY);
    }

    /* 三、阵雨 */
    // 罩着头像的大东西（彩虹、龙门）贴着屏幕边会被切掉：往里挪，最多挪 max，头像还在里头
    const inset = (x, half, max) => x + Math.max(-max, Math.min(max, Math.max(0, half + 3 - x) - Math.max(0, x + half + 3 - innerWidth)));
    const cloudAt = (x, s) => { const { c } = x, W = Math.max(42, c.r * 2 * s); return { W, x: c.x, y: Math.max(W * 0.4 + 2, c.y - c.r - W * 0.3) }; };
    function rainDrops(x, y, w, n, ms, len, k, y1) {
      for (let i = 0; i < n; i++) {
        const s = 5 * k, e = mk('gz-sp-dot'), x0 = x + rnd(-0.5, 0.5) * w; e.style.width = N(s * 0.62) + 'px'; e.style.height = N(s * len) + 'px'; e.style.background = '#7cbbe4'; e.style.borderRadius = '99px';
        done(e.animate([{ transform: at(x0, y, s, s * len), opacity: 0 }, { transform: at(x0 - 1, y + 5, s, s * len), opacity: 1, offset: 0.15 }, { transform: at(x0 - 3 * k, y1 - 4, s, s * len), opacity: 1, offset: 0.9 }, { transform: at(x0 - 3 * k, y1, s, s * len, ' scale(1.4,.3)'), opacity: 0 }], { duration: rnd(420, 520), delay: ms * i / n, easing: 'ease-in', fill: 'both' }), e);
      }
    }
    function rainIn(x) {   // 下一小会儿，云挪开笑起来，太阳探头，彩虹从这头长到那头
      const { c, k, av, a } = x, P = cloudAt(x, 1.42), W = P.W, D = 4100, R = c.r * 2.42, by = c.y + c.r * 0.42, rx = inset(c.x, R, c.r * 0.32), m = c.x < R + 4 ? -1 : 1, fx = rx - m * R * 0.9;
      toss(spr(cloud()), a, P, W, W, { r0: 0, r1: 0 }, (el) => {
        const f = (px, py, s, r) => at(px, py, W, W, ' rotate(' + (r || 0) + 'deg) scale(' + s + ')');
        settle(el, [kf(f(P.x, P.y, 1.12), 0), kf(f(P.x, P.y, 1), 0.05), kf(f(P.x - 2 * k, P.y, 1), 0.12), kf(f(P.x + 2 * k, P.y + 1, 1), 0.2), kf(f(P.x - 2 * k, P.y, 1), 0.28), kf(f(P.x, P.y, 1), 0.34), kf(f(fx, by, 0.66), 0.5), kf(f(fx, by - 2 * k, 0.66, -4), 0.62), kf(f(fx, by, 0.66, 4), 0.74), kf(f(fx, by, 0.66), 0.88), kf(f(fx, by, 0.5), 1, { opacity: 0 })], { duration: D });
        rainDrops(P.x, P.y + W * 0.2, W * 0.66, 26, D * 0.28, 2, k, c.y + c.r * 0.9);
        pose(av, [[0], [0.06, 'translateY(2px) scale(1.02,.96)'], [0.32, 'translateY(2px) scale(1.02,.96)'], [0.4], [0.56], [0.62, 'translateY(-10px) scale(1.06)'], [0.67, 'translateY(1px) scale(1.04,.96)'], [0.72, 'translateY(-6px) scale(1.03)'], [0.77], [1]], D);
        later(D * 0.38, () => {   // 彩虹：整道弧一起从左画到右，两头各踩一小朵云
          const w = 2 * R, sw = R * 0.072, e = box('<svg viewBox="0 0 ' + N(w) + ' ' + N(R) + '" width="100%" height="100%" overflow="visible"><g fill="none">' + [[CREAM, sw * (RB.length + 1.4), (RB.length - 1) / 2]].concat(RB.map((cl, i) => [cl, sw + 0.5, i])).map(([cl, ww, i]) => { const q = R - sw * (i + 0.8); return '<path pathLength="100" d="M' + N(R - q) + ' ' + N(R) + 'A' + N(q) + ' ' + N(q) + ' 0 0 1 ' + N(R + q) + ' ' + N(R) + '" stroke="' + cl + '" stroke-width="' + N(ww) + '"/>'; }).join('') + '</g></svg>', w, R);
          done(e.animate([{ transform: at(rx, by - R / 2, w, R), opacity: 1 }, { transform: at(rx, by - R / 2, w, R), opacity: 1, offset: 0.86 }, { transform: at(rx, by - R / 2, w, R), opacity: 0 }], { duration: D * 0.58, fill: 'both' }), e);
          e.querySelectorAll('path').forEach((n, i) => { n.style.strokeDasharray = '100 200'; n.animate([{ strokeDashoffset: 100 * m }, { strokeDashoffset: 0 }], { duration: 620, delay: i ? i * 26 : 0, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' }); });
          layerUnder(e, el);
          const sw2 = c.r * 1.3, sx = rx + m * R * 0.9, sun = box(SUN, sw2, sw2), g2 = (y, s, r) => at(sx, y, sw2, sw2, ' rotate(' + r + 'deg) scale(' + s + ')');
          done(sun.animate([kf(g2(by + 6 * k, 0.2, -60), 0, { opacity: 0 }), kf(g2(by + 6 * k, 0.2, -60), 0.24, { opacity: 0 }), kf(g2(by - 2 * k, 1.12, 8), 0.36), kf(g2(by, 1, 0), 0.42), kf(g2(by, 1, 10), 0.62), kf(g2(by, 1, -6), 0.8), kf(g2(by, 0.6, 0), 1, { opacity: 0 })], { duration: D * 0.58, fill: 'both' }), sun);
        });
        later(D * 0.57, () => { twinkle(c, 6, k, R); });
      });
      h.sfx('prain', FLY);
    }
    const layerUnder = (e, ref) => { if (ref.parentNode) ref.parentNode.insertBefore(e, ref); };
    const SPARK = raw(pth('M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0Z', '#f8cf5a'), '0 0 24 24');
    function twinkle(c, n, k, R) {   // 四角小星，一颗一颗亮一下
      for (let i = 0; i < n; i++) {
        const s = rnd(9, 14) * k, an = (-170 + 160 * (i + 0.5) / n + rnd(-8, 8)) * Math.PI / 180, q = R * rnd(1.02, 1.2), e = box(SPARK, s, s), px = c.x + Math.cos(an) * q, py = c.y + Math.sin(an) * q * 0.86;
        done(e.animate([{ transform: at(px, py, s, s, ' scale(.1)'), opacity: 0 }, { transform: at(px, py, s, s, ' scale(1.1) rotate(20deg)'), opacity: 1, offset: 0.4 }, { transform: at(px, py, s, s, ' scale(.1) rotate(45deg)'), opacity: 0 }], { duration: 620, delay: i * 110, fill: 'both' }), e);
      }
    }
    function sootFace(c, k, ms, noHair) {   // 熏黑的脸 + 爆炸头，抖一抖黑灰掉光
      const w = c.r * 2.04, e = box(SOOT, w, w);
      done(e.animate([{ transform: at(c.x, c.y, w, w), opacity: 1 }, { transform: at(c.x, c.y, w, w), opacity: 1, offset: 0.86 }, { transform: at(c.x, c.y, w, w), opacity: 0 }], { duration: ms, fill: 'both' }), e);
      if (!noHair) wear(AFRO, c.r * 2.5, c.r * 1.5, c.x, c.y - c.r * 0.92, ms, 0, 8);
    }
    function rainX(x) {   // 乌云越涨越大，连劈两下：先看见骨架，再剩一个冒烟的爆炸头
      const { c, k, av, a } = x, P = cloudAt(x, 1.62), W = P.W, D = 3900, hit = [0.2, 0.36], by = P.y + W * 0.18;
      toss(spr(cloud({ dark: 1 })), a, P, W, W, { r0: 0, r1: 0 }, (el) => {
        const f = (dx, dy, s) => at(P.x + dx, P.y + dy, W, W, ' scale(' + s + ')');
        settle(el, [kf(f(0, 0, 0.9), 0), kf(f(-2, 0, 1), 0.05), kf(f(2, 0, 1.06), 0.09), kf(f(-2, 0, 1.1), 0.13), kf(f(0, -3 * k, 1.16), 0.18), kf(f(0, 4 * k, 1.04), 0.2), kf(f(0, 0, 1.08), 0.25), kf(f(-2, 0, 1.12), 0.29), kf(f(0, -4 * k, 1.22), 0.34), kf(f(0, 5 * k, 1.04), 0.36), kf(f(0, 0, 1.08), 0.42),
          kf(f(0, 0, 1.08), 0.52), kf(f(0, -4 * k, 1.08), 0.56), kf(f(0, 0, 1.08), 0.6), kf(f(0, -4 * k, 1.08), 0.64), kf(f(0, 0, 1.08), 0.68), kf(f(x.d2 * 30 * k, -12 * k, 0.8), 0.86, { opacity: 0 }), kf(f(x.d2 * 30 * k, -12 * k, 0.8), 1, { opacity: 0 })], { duration: D });
        rainDrops(P.x, by, W * 0.7, 20, D * 0.4, 2.6, k, c.y + c.r * 0.9);
        hit.forEach((t, i) => later(D * t, () => {
          const bh = Math.max(c.y + c.r * (i ? 0.5 : 0.25) - by, 30 * k), bw = bh * (i ? 0.72 : 0.58), bx = c.x + (i ? 0 : -c.r * 0.2), b = box('<svg viewBox="4 -1 26 52" width="100%" height="100%" overflow="visible">' + BOLT + '</svg>', bw, bh);
          done(b.animate([{ transform: at(bx, by + bh / 2, bw, bh, ' scale(1,.2)'), opacity: 1 }, { transform: at(bx, by + bh / 2, bw, bh, ' scale(1.15,1.05)'), opacity: 1, offset: 0.2 }, { transform: at(bx, by + bh / 2, bw, bh), opacity: 0.3, offset: 0.38 }, { transform: at(bx, by + bh / 2, bw, bh, ' scale(1.1)'), opacity: 1, offset: 0.5 }, { transform: at(bx, by + bh / 2, bw, bh), opacity: 0 }], { duration: 420, fill: 'both' }), b);
          burst(c.x, c.y - c.r * 0.4, (i ? 66 : 50) * k);
          const w = c.r * 2.06, xr = box(XRAY, w, w), S1 = (o, op) => ({ transform: at(c.x + (o % 2 ? 2 : -2), c.y, w, w), opacity: op, offset: o / 8, easing: 'steps(1, end)' });
          done(xr.animate([S1(0, 1), S1(1, 0), S1(2, 1), S1(3, 0), S1(4, 1), S1(5, 0), S1(6, 1), S1(7, 0), S1(8, 0)], { duration: i ? 560 : 420, fill: 'both' }), xr);
          shake(av, 5, i ? 9 : 6);
        }));
        later(D * 0.36 + 520, () => { sootFace(c, k, D * 0.42); steam(c.x, c.y - c.r * 1.3, k); later(500, () => steam(c.x, c.y - c.r * 1.3, k * 0.9)); });
        later(D * 0.36 + 520 + D * 0.33, () => { shake(av, 6, 7); particles(c.x, c.y, 12, ['#2b2622', '#5a524a', '#8a8177'], { dist: [24, 50], size: [4, 7], grav: 30, dur: 700 }, k); });
      });
      h.sfx('prainx', FLY);
    }

    /* 四、烟花 */
    function bloom(x, y, R, cols, k) {   // 一朵：一圈光条从中间冲出去、越缩越短，梢上剩一圈火星往下坠
      const n = 12, w = R * 2.2, rays = [], tips = [];
      for (let i = 0; i < n; i++) {
        const an = (i + 0.5) / n * Math.PI * 2, q = i % 2 ? 33 : 44, col = cols[i % cols.length], X = (v) => N(50 + Math.cos(an) * v), Y = (v) => N(50 + Math.sin(an) * v);
        rays.push(['M' + X(5) + ' ' + Y(5) + 'L' + X(q) + ' ' + Y(q), col]);
        tips.push('<circle cx="' + X(q + 4) + '" cy="' + Y(q + 4) + '" r="' + (i % 2 ? 2.6 : 3.4) + '" fill="' + col + '" stroke="' + CREAM + '" stroke-width="2" paint-order="stroke"/>');
      }
      const ray = (d, col, sw) => '<path pathLength="100" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + sw + '" stroke-linecap="round"/>';
      const e = box('<svg viewBox="0 0 100 100" width="100%" height="100%" overflow="visible"><g class="rays">' + rays.map(([d]) => ray(d, CREAM, 8.4)).join('') + rays.map(([d, col]) => ray(d, col, 5)).join('') + '</g><g class="tips">' + tips.join('') + '</g></svg>', w, w);
      done(e.animate([{ transform: at(x, y, w, w, ' scale(.12)'), opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: at(x, y, w, w), opacity: 1, offset: 0.36 }, { transform: at(x, y + 2 * k, w, w, ' scale(1.04)'), opacity: 1, offset: 0.7, easing: 'ease-in' }, { transform: at(x, y + 12 * k, w, w, ' scale(1.05)'), opacity: 0 }], { duration: 1150, fill: 'both' }), e);
      e.querySelectorAll('.rays path').forEach((q) => q.animate([{ strokeDasharray: '96 300', strokeDashoffset: 0 }, { strokeDasharray: '60 300', strokeDashoffset: -36, offset: 0.36 }, { strokeDasharray: '1 300', strokeDashoffset: -98, offset: 0.7 }, { strokeDasharray: '0 300', strokeDashoffset: -100 }], { duration: 1150, fill: 'both' }));
      e.querySelectorAll('.rays path').forEach((q) => q.animate([{ opacity: 1 }, { opacity: 1, offset: 0.66 }, { opacity: 0, offset: 0.72 }, { opacity: 0 }], { duration: 1150, fill: 'both' }));
      e.querySelectorAll('.tips circle').forEach((q, i) => q.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: i % 3 ? 1 : 0.35, offset: 0.52 }, { opacity: 1, offset: 0.66 }, { opacity: 1 }], { duration: 1150, fill: 'both' }));
    }
    function pigBloom(c, k) {   // 压轴那朵：火星停在半空拼成一只猪头，把头像框在里头（大耳朵、猪鼻子）
      const dots = [], put = (x, y, r0, col) => dots.push('<circle cx="' + N(x) + '" cy="' + N(y) + '" r="' + r0 + '" fill="' + col + '" stroke="' + CREAM + '" stroke-width="2.6" paint-order="stroke"/>');
      for (let i = 0; i < 22; i++) { const an = (i + 0.5) / 22 * Math.PI * 2; put(60 + Math.cos(an) * 40, 66 + Math.sin(an) * 39, 3.3, i % 2 ? '#ee6f8c' : '#f79db0'); }
      [-1, 1].forEach((m) => [[17, -40], [19.5, -51], [28, -58], [38, -57], [43, -48], [42, -37], [37, -27]].forEach(([u, v]) => put(60 + m * u, 66 + v, 3.3, '#f2a63a')));
      const w = c.r * 2 * 1.9, y0 = c.y - w * 0.05, e = box('<svg viewBox="0 0 120 120" width="100%" height="100%" overflow="visible">' + dots.join('') + '<g class="nose" stroke="' + CREAM + '" stroke-width="3" paint-order="stroke">' + ell(60, 83, 13, 9, '#ee6f8c') + '</g>' + ell(55.4, 83, 2.3, 3.7, '#a93a55') + ell(64.6, 83, 2.3, 3.7, '#a93a55') + '</svg>', w, w);
      const f = (dy, s) => at(c.x, y0 + dy, w, w, ' scale(' + s + ')');
      done(e.animate([{ transform: f(0, 0.1), opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: f(0, 1.07), opacity: 1, offset: 0.16, easing: 'ease-in-out' }, { transform: f(0, 1), opacity: 1, offset: 0.24 }, { transform: f(0, 1), opacity: 1, offset: 0.8, easing: 'ease-in' }, { transform: f(12 * k, 1.04), opacity: 0 }], { duration: 2100, fill: 'both' }), e);
      e.querySelectorAll('circle').forEach((q, i) => q.animate([{ opacity: 1 }, { opacity: 1, offset: 0.24 }, { opacity: 0.3, offset: 0.34 + (i % 5) * 0.03 }, { opacity: 1, offset: 0.5 + (i % 3) * 0.03 }, { opacity: 0.35, offset: 0.66 + (i % 4) * 0.02 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }], { duration: 2100, fill: 'both' }));
    }
    function trail(p0, p1, ms, k) {   // 升空拖的火星
      for (let i = 0; i < 9; i++) later(ms * i / 9, () => { const t = i / 9, x = p0.x + (p1.x - p0.x) * t, y = p0.y + (p1.y - p0.y) * t; particles(x, y, 2, ['#f8d35e', '#f5a623'], { dist: [2, 10], size: [3, 5], grav: 12, dur: 420 }, k); });
    }
    function fireIn(x) {
      const { c, k, av, a } = x, R = c.r * 1.75, W = Math.max(30, c.r * 2 * 0.95), top = (y) => Math.max(R * 0.92 + 4, y);
      const p1 = { x: c.x, y: top(c.y - c.r * 1.5) }, an = Math.atan2(p1.y - a.y, p1.x - a.x) * 180 / Math.PI + 90, el = box(spr(rocket()), W, W, 'gz-sp-flyer');
      trail(a, p1, FLY, k);
      el.animate([{ transform: at(a.x, a.y, W, W, ' rotate(' + N(an) + 'deg) scale(.6)') }, { transform: at(p1.x, p1.y, W, W, ' rotate(' + N(an) + 'deg) scale(.9)') }], { duration: FLY, easing: 'cubic-bezier(.5,0,.8,.7)', fill: 'forwards' }).finished.then(() => {
        el.remove();
        bloom(p1.x, p1.y, R, ['#f0a91e', '#f7cf4f'], k);
        pose(av, [[0], [0.03, 'translateY(2px) scale(1.04,.95)'], [0.08], [0.14, 'rotate(-7deg)'], [0.26, 'rotate(-7deg)'], [0.32, 'rotate(7deg)'], [0.42, 'rotate(6deg)'], [0.47], [0.5, 'scale(1.1)'], [0.56], [0.68, 'translateY(-6px) scale(1.04)'], [0.73, 'translateY(1px) scale(1.03,.97)'], [0.77], [1]], 3500);
        later(480, () => bloom(c.x - c.r * 1.8, top(c.y - c.r * 0.5), R * 0.86, ['#e8557a', '#f79db0'], k));
        later(900, () => bloom(c.x + c.r * 1.8, top(c.y - c.r * 0.65), R * 0.86, ['#2f9e95', '#6cb9e0'], k));
        later(1650, () => pigBloom(c, k));
      }, () => el.remove());
      h.sfx('pfire', FLY);
    }
    function fireX(x) {   // 绑在火箭上，引线滋滋响，一起冲出屏幕，天上炸一朵，打着小伞熏黑了飘回来
      const { c, k, av, a } = x, W = Math.max(44, c.r * 2 * 1.5), d = side(c, W * 0.7), ox = -d * (c.r + W * 0.1), E = { x: c.x + ox, y: c.y - c.r * 0.1 }, D = 3900, UP = c.y + c.r * 3.4;
      toss(spr(rocket()), a, E, W, W, { r0: -40 * d, r1: 0 }, (el) => {
        const t1 = 0.17, t2 = 0.31, UPS = Array.from({ length: 9 }, (_, i) => [t1 + (t2 - t1) * i / 8, (UP + W) * (i / 8) * (i / 8)]), f = (dx, dy, sx, sy) => at(E.x + dx, E.y + dy, W, W, ' scale(' + (sx || 1) + ',' + (sy || 1) + ')'), jit = (n, t0, t9) => Array.from({ length: n }, (_, i) => [t0 + (t9 - t0) * i / n, i % 2 ? 1.6 : -1.6]);
        settle(el, [kf(f(0, 2, 1.14, 0.86), 0), kf(f(0, 0), 0.04), ...jit(8, 0.05, t1).map(([t, j]) => kf(f(j, 0), t)), ...UPS.map(([t, q], i) => kf(f(0, -q, i ? 0.96 : 1.04, i ? 1.05 : 0.94), t, { easing: 'linear' })), kf(f(0, -UP - W), 1)], { duration: D });
        const rp = c.r * 2.1 + W * 0.36, rh = c.r * 0.7, rope = box('<svg viewBox="0 0 100 30" preserveAspectRatio="none" width="100%" height="100%" overflow="visible">' + stk('M2 8Q50 20 98 8M2 17Q50 29 98 17', CREAM, 8) + stk('M2 8Q50 20 98 8M2 17Q50 29 98 17', '#b98a4e', 4.6) + '</svg>', rp, rh), rf = (dx, dy, o) => ({ transform: at(c.x + ox * 0.42 + dx, c.y + c.r * 0.1 + dy, rp, rh), opacity: o == null ? 1 : o });
        done(rope.animate([Object.assign(rf(0, 0, 0), { offset: 0 }), Object.assign(rf(0, 0, 0), { offset: 0.02 }), Object.assign(rf(0, 0), { offset: 0.04 }), ...UPS.map(([t, q]) => Object.assign(rf(0, -q), { offset: t })), Object.assign(rf(0, -UP - W, 0), { offset: 1 })], { duration: D, fill: 'both' }), rope);
        puff(E.x, E.y + W * 0.5, 0, k * 0.8);
        const tail = () => { const p = { x: E.x, y: E.y + W * 0.5 }; particles(p.x, p.y, 3, ['#f0a91e', '#e8652e', '#f7cf4f'], { spread: [40, 140], dist: [8, 22], size: [4, 7], grav: 10, dur: 340 }, k); };
        for (let i = 0; i < 6; i++) later(D * 0.05 + i * 70, tail);
        // 头像：先跟着抖，再一起上天；下来时左右飘。同一条轨迹给头像、伞、熏黑的脸一起用
        const land = 0.82, tr = (t) => {
          if (t < t1) return { x: Math.sin(t * 260) * 1.6, y: 0, r: 0 };
          if (t < t2) { const u = (t - t1) / (t2 - t1); return { x: 0, y: -(UP + W) * u * u, r: 0 }; }
          if (t < 0.4) return { x: 0, y: -(UP + W), r: 0 };
          if (t < land) { const u = (t - 0.4) / (land - 0.4), s = Math.sin(u * Math.PI * 3); return { x: s * 9 * k * (1 - u), y: -(UP - c.r) * (1 - u), r: s * 11 * (1 - u * 0.7) }; }
          return { x: 0, y: 0, r: 0 };
        };
        const ts = Array.from({ length: 73 }, (_, i) => i / 72);
        av.animate(ts.map((t) => { const p = tr(t); return { offset: t, easing: 'linear', transform: 'translate(' + N(p.x) + 'px,' + N(p.y) + 'px) rotate(' + N(p.r) + 'deg)' }; }), { duration: D });
        later(D * 0.055, () => shake(av, 2, 4));
        const ride = (html, w, hh, dx, dy, t0, t9) => { const e = box(html, w, hh); e.style.transformOrigin = '0 0';
          done(e.animate(ts.map((t) => { const p = tr(t); return { offset: t, transform: 'translate(' + N(c.x + p.x) + 'px,' + N(c.y + p.y) + 'px) rotate(' + N(p.r) + 'deg) translate(' + N(dx - w / 2) + 'px,' + N(dy - hh / 2) + 'px)', opacity: t < t0 || t > t9 ? 0 : 1 }; }), { duration: D, fill: 'both' }), e); };
        const uw = c.r * 2.7;
        ride(UMB, uw, uw * 66 / 64, uw * 0.06, -c.r * 0.7 - uw * 0.34, 0.38, 0.86);
        ride(SOOT, c.r * 2.04, c.r * 2.04, 0, 0, 0.38, 0.95);
        later(D * t1, () => { for (let i = 0; i < 4; i++) later(i * 60, () => puff(E.x, E.y + W * 0.5, 0, k * 1.3)); });
        later(D * 0.32, () => { const R = c.r * 2; bloom(c.x, Math.max(R * 0.8, Math.min(c.y - c.r, R * 1.05)), R, ['#f0a91e', '#e8557a', '#4a97cf'], k); });
        later(D * land, () => { squash(av, 0.8); puff(c.x, c.y + c.r, 0, k); steam(c.x, c.y - c.r, k); });
        later(D * 0.94, () => particles(c.x, c.y, 8, ['#2b2622', '#5a524a', '#8a8177'], { dist: [22, 44], size: [4, 6], grav: 26, dur: 520 }, k));
      });
      h.sfx('pfirex', FLY);
    }

    /* 五、锦鲤 */
    // 一跳：抛物线，鱼身顺着轨迹转。d = 往哪边跳（1 右、-1 左）
    function arc(W, d, x0, y0, x1, y1, top, t0, t1, n) {
      const h0 = Math.sqrt(Math.max(1, y0 - top)), h1 = Math.sqrt(Math.max(1, y1 - top)), m = h0 / (h0 + h1), out = [], N0 = n || 18;
      for (let i = 0; i <= N0; i++) {
        const f = i / N0, y = i === N0 ? y1 : top + Math.pow(h0 * (f - m) / m, 2), vy = 2 * h0 * h0 * (f - m) / (m * m), vx = Math.max(12, Math.abs(x1 - x0)), r = Math.max(-78, Math.min(78, Math.atan2(vy, vx) * 180 / Math.PI));
        out.push({ offset: t0 + (t1 - t0) * f, opacity: 1, easing: 'linear', transform: at(x0 + (x1 - x0) * f, y, W, W, ' scale(' + d + ',1) rotate(' + N(r) + 'deg)') });
      }
      return out;
    }
    function splash(x, y, k, big) {
      particles(x, y, big ? 12 : 8, ['#8fcbea', '#cfeaf8', '#6fb8e0'], { shape: 'drop', spread: [200, 340], dist: big ? [22, 46] : [14, 30], size: [5, 9], grav: 40, dur: 620 }, k);
    }
    function pool(x, y, w, ms, delay) {   // 一小汪水，鱼从里头跳出来
      const hh = w * 0.325, e = box(WAVE, w, hh), f = (s) => at(x, y, w, hh, ' scale(' + s + ')');
      done(e.animate([kf(f('.2,.2'), 0, { opacity: 0 }), kf(f('1.12,1.1'), 160 / ms), kf(f('1'), 260 / ms), kf(f('1.04,.94'), 0.5), kf(f('1'), 1 - 240 / ms), kf(f('.5,.3'), 1, { opacity: 0 })], { duration: ms, delay: delay || 0, fill: 'both' }), e);
      return e;
    }
    function koiIn(x) {   // 鱼跃龙门：头一下没够着，第二下从匾底下跃过去，变成金的，金粉洒你一身
      const { c, k, av, a } = x, W = Math.max(36, c.r * 2 * 1.12), gw = c.r * 2 * 2.55, gh = gw * 106 / 120, gy = c.y + c.r * 1.25 - gh / 2, D = 3700;
      // 从地方大的那边跳：头像贴着屏幕左边（我自己）就从右往左跃。门贴边时往里挪一点，头像还在门里
      const off = gw * 0.62, wy = c.y + c.r * 1.12, pw = W * 1.3, d = c.x - off - pw / 2 < 0 && c.x < innerWidth / 2 ? -1 : 1, L = c.x - d * off, Rr = c.x + d * off, gx = inset(c.x, gw / 2, c.r * 0.5);
      const gate = box(GATE, gw, gh); gate.style.transformOrigin = '50% 100%';
      const G = (s) => at(gx, gy, gw, gh, ' scale(' + s + ')');
      done(gate.animate([kf(G('1,0'), 0, { opacity: 0 }), kf(G('1,0'), 0.12, { opacity: 0 }), kf(G('1.04,1.1'), 0.18), kf(G('.99,.97'), 0.21), kf(G('1'), 0.24), kf(G('1'), 0.9), kf(G('1,0'), 1, { opacity: 0 })], { duration: FLY + D, fill: 'both' }), gate);
      later(FLY * 0.6, () => { pool(L, wy, pw, D * 0.72); });
      toss(spr(koi()), a, { x: L, y: wy }, W, W, { r0: -40, r1: 70 }, (el) => {
        splash(L, wy, k, 1);
        const hid = (t) => ({ offset: t, opacity: 0, transform: at(L, wy, W, W, ' scale(.6)') }), top2 = Math.max(W * 0.42, c.y - c.r * 0.95);
        const A1 = [0.1, 0.27], A2 = [0.35, 0.58];
        settle(el, [hid(0), hid(A1[0] - 0.012), ...arc(W, d, L, wy, L + d * c.r * 0.5, wy, c.y - c.r * 0.1, A1[0], A1[1], 12), hid(A1[1] + 0.008), hid(A2[0] - 0.008), ...arc(W, d, L, wy, Rr, wy, top2, A2[0], A2[1], 22), Object.assign(hid(A2[1] + 0.008), { transform: at(Rr, wy, W, W, ' scale(.6)') }), Object.assign(hid(1), { transform: at(Rr, wy, W, W, ' scale(.6)') })], { duration: D });
        later(D * 0.3, () => { pool(Rr, wy, pw, D * 0.55); });
        [[A1[0], L, 0], [A1[1], L + d * c.r * 0.5, 0], [A2[0], L, 1], [A2[1], Rr, 1]].forEach(([t, px, b]) => later(D * t, () => splash(px, wy, k, b)));
        pose(av, [[0], [0.11], [0.17, 'rotate(-7deg)'], [0.32, 'rotate(-7deg)'], [0.4, 'translateY(2px) rotate(-6deg)'], [0.5, 'translateY(2px) rotate(7deg)'], [0.59, 'rotate(6deg)'], [0.64], [0.7, 'translateY(-6px) scale(1.06)'], [0.75, 'translateY(1px) scale(1.04,.96)'], [0.79], [1]], D);
        later(D * 0.45, () => { el.innerHTML = spr(koiGold()); const fl = mk('gz-sp-dot'), w = W * 1.5; fl.style.width = fl.style.height = N(w) + 'px'; fl.style.background = 'radial-gradient(circle, #fff 0 20%, rgba(255,214,110,.85) 45%, transparent 70%)';
          done(fl.animate([{ transform: at(c.x, top2, w, w, ' scale(.3)'), opacity: 1 }, { transform: at(c.x, top2, w, w, ' scale(1.2)'), opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'both' }), fl); });
        for (let i = 0; i < 8; i++) later(D * (0.45 + i * 0.016), () => { const u = 0.45 + i * 0.07; particles(L + (Rr - L) * u, top2 + (wy - top2) * Math.pow((u - 0.5) * 2, 2), 2, ['#f8c84a', '#ffe9a8'], { dist: [3, 12], size: [3, 6], grav: 34, dur: 760 }, k); });
        later(D * 0.6, () => { goldRain(c, k); glow(c, '#f8c84a'); twinkle(c, 6, k, c.r * 1.7); });
      });
      h.sfx('pkoi', FLY);
    }
    function goldRain(c, k) {   // 金粉从匾那儿洒下来
      for (let i = 0; i < 16; i++) {
        const s = rnd(4, 7) * k, e = mk('gz-sp-dot'), x0 = c.x + rnd(-1.1, 1.1) * c.r, y0 = c.y - c.r * rnd(1, 1.4), y1 = c.y + c.r * rnd(0.6, 1.3), sw = rnd(3, 8) * k * (i % 2 ? 1 : -1);
        e.style.width = e.style.height = N(s) + 'px'; e.style.background = i % 3 ? '#f8c84a' : '#ffe9a8'; e.style.borderRadius = i % 2 ? '50%' : '2px';
        done(e.animate([{ transform: at(x0, y0, s, s, ' scale(.3)'), opacity: 0 }, { transform: at(x0 + sw, y0 + (y1 - y0) * 0.35, s, s, ' rotate(90deg)'), opacity: 1, offset: 0.35 }, { transform: at(x0 - sw * 0.6, y0 + (y1 - y0) * 0.75, s, s, ' rotate(200deg)'), opacity: 1, offset: 0.75 }, { transform: at(x0, y1, s, s, ' rotate(280deg) scale(.6)'), opacity: 0 }], { duration: rnd(800, 1050), delay: i * 28, easing: 'linear', fill: 'both' }), e);
      }
    }
    function koiX(x) {   // 拿尾巴拍：左脸一下、右脸一下，再从天上一尾巴拍在头顶
      const { c, k, av, a } = x, W = Math.max(44, c.r * 2 * 1.42), d = side(c, W * 0.7), D = 3700, py = c.y + c.r * 1.1, pw = W * 1.05, px = Math.max(pw / 2 + 2, Math.min(innerWidth - pw / 2 - 2, c.x - d * (c.r + W * 0.42)));
      // 鱼头在 (hx,hy)、朝向 f（1 右、-1 左）、转 th 度：从鱼头倒推身子中心
      const P = (hx, hy, th, f, t, e) => { const q = th * Math.PI / 180, L = W * 0.42; return { offset: t, opacity: 1, easing: e || 'ease-in-out', transform: at(hx - f * L * Math.cos(q), hy - L * Math.sin(q), W, W, ' scale(' + f + ',1) rotate(' + th + 'deg)') }; };
      later(FLY * 0.6, () => pool(px, py, pw, D * 0.93));
      toss(spr(koi()), a, { x: px, y: py }, W, W, { r0: -40, r1: 70 }, (el) => {
        splash(px, py, k, 1);
        const s1 = c.x - d * (c.r + W * 0.66), s2 = c.x + d * (c.r + W * 0.66), cy = c.y - c.r * 0.1, hid = (t) => ({ offset: t, opacity: 0, transform: at(px, py, W, W, ' scale(.6)') });
        const H = [0.24, 0.45, 0.66];
        // s1 那边：头朝外（f = -d），尾巴冲着头像；th 正 = 尾巴翘起来，抡到 -12 就是拍上
        settle(el, [hid(0), hid(0.09), P(s1, cy - 6 * k, 62, -d, 0.17, 'ease-out'), P(s1, cy, 78, -d, 0.21, 'cubic-bezier(.6,0,1,.6)'), P(s1, cy, -16, -d, H[0]), P(s1, cy, -6, -d, 0.28), P(s1, cy - 4 * k, 30, -d, 0.31),
          P(c.x, c.y - c.r * 1.7, 20, d, 0.36, 'linear'), P(s2, cy - 6 * k, 62, d, 0.4), P(s2, cy, 78, d, 0.42, 'cubic-bezier(.6,0,1,.6)'), P(s2, cy, -16, d, H[1]), P(s2, cy, -6, d, 0.49), P(s2, cy - 6 * k, 30, d, 0.52),
          P(c.x + d * W * 0.3, Math.max(W * 0.2, c.y - c.r * 1.5), 70, d, 0.58, 'ease-out'), P(c.x + d * W * 0.34, Math.max(W * 0.2, c.y - c.r * 1.55), 96, d, 0.62, 'cubic-bezier(.7,0,1,.5)'), P(c.x + d * W * 0.42, c.y - c.r * 1.05, -4, d, H[2]), P(c.x + d * W * 0.42, c.y - c.r * 1.12, 4, d, 0.72),
          ...arc(W, -d, c.x, c.y - c.r * 1.2, px, py, Math.max(W * 0.4, c.y - c.r * 1.9), 0.76, 0.87, 12), hid(0.878), hid(1)], { duration: D });
        later(D * 0.1, () => splash(px, py, k));
        const jolt = (m, big) => [{ transform: 'none' }, { transform: 'translateX(' + 13 * m + 'px) rotate(' + (big ? 26 : 20) * m + 'deg)', offset: 0.2 }, { transform: 'translateX(' + -3 * m + 'px) rotate(' + -6 * m + 'deg)', offset: 0.6 }, { transform: 'none' }];
        [d, -d].forEach((m, i) => later(D * (H[i] - 0.01), () => { burst(c.x - m * c.r * 0.85, c.y, (44 + i * 6) * k); av.animate(jolt(m, i), { duration: 460, easing: 'ease-out' }); particles(c.x - m * c.r * 0.9, c.y, 5, ['#8fcbea', '#cfeaf8'], { shape: 'drop', dist: [18, 36], size: [5, 8], grav: 34, dur: 560 }, k); slapMark(c, -m); }));
        later(D * (H[2] - 0.01), () => { burst(c.x, c.y - c.r * 0.8, 62 * k);
          av.animate([{ transform: 'none' }, { transform: 'translateY(' + 7 * k + 'px) scale(1.36,.52)', offset: 0.12 }, { transform: 'translateY(' + 6 * k + 'px) scale(1.3,.58)', offset: 0.5 }, { transform: 'translateY(-4px) scale(.92,1.12)', offset: 0.72 }, { transform: 'scale(1.03,.98)', offset: 0.88 }, { transform: 'none' }], { duration: 900, easing: 'ease-out' });
          particles(c.x, c.y - c.r * 0.8, 9, ['#8fcbea', '#cfeaf8', '#fff'], { shape: 'drop', dist: [24, 50], size: [5, 9], grav: 40, dur: 700 }, k); });
        later(D * 0.8, () => { bump(c, k); dizzy(c, k, 1300); });
        later(D * 0.87, () => splash(px, py, k, 1));
      });
      h.sfx('pkoix', FLY);
    }
    function slapMark(c, m) {   // 脸上一道红的鱼尾印
      const w = c.r * 0.9, e = box(raw(pth('M32 34C22 30 12 18 10 8c10 2 18 8 22 16C36 16 44 10 54 8 52 18 42 30 32 34ZM28 30h8l3 26H25Z', '#ef7a72', ' opacity=".85"')), w, w), px = c.x + m * c.r * 0.5, f = (s) => at(px, c.y + c.r * 0.1, w, w, ' rotate(' + 70 * m + 'deg) scale(' + s + ')');
      done(e.animate([{ transform: f(1.4), opacity: 0 }, { transform: f(1), opacity: 1, offset: 0.12 }, { transform: f(1), opacity: 0.9, offset: 0.7 }, { transform: f(1), opacity: 0 }], { duration: 1500, fill: 'both' }), e);
    }

    /* 六、舞狮（跑法照送猪：落在头像边上，再小跑过去） */
    const LW2 = (r) => Math.max(66, r * 2 * 2.05);
    // 整只狮子的摆法：px,py = 身子中心；o.t 时刻、o.r 抬头低头、o.turn 掉头、o.sx / sy 压扁拉长、o.s 整体放大、o.op 透明
    const LP = (W, H, d) => (px, py, o) => ({ offset: o.t, opacity: o.op == null ? 1 : o.op, easing: o.e || 'ease-in-out', transform: at(px, py, W, H, ' rotate(' + N((o.r || 0) * d) + 'deg) scale(' + N((o.sx || 1) * (o.s || 1) * d * (o.turn ? -1 : 1)) + ',' + N((o.sy || 1) * (o.s || 1)) + ')') });
    const jaw = (el, ms, list) => part(el, '.gzx-jaw', list.map(([t, v]) => ({ offset: t, transform: 'translateY(' + v + 'px)' })), { duration: ms });
    const headSway = (el, ms, list) => part(el, '.gzx-lhead', list.map(([t, r, y]) => ({ offset: t, transform: 'translateY(' + (y || 0) + 'px) rotate(' + r + 'deg)' })), { duration: ms });
    const blink = (el, ts, D) => ts.forEach((t) => { later(D * t, () => el.classList.add('is-blink')); later(D * t + 130, () => el.classList.remove('is-blink')); });
    function lionPath(x) {
      const { c } = x, W = LW2(c.r), H = W * 72 / 106, d = side(c, W * 0.95);
      return { W, H, d, sx: c.x - d * (c.r + W * 0.62), cx: c.x - d * (c.r + W * 0.44), y: c.y + c.r * 0.1 };
    }
    function ribbons(x, y, d, k) {   // 狮子嘴里吐出来的彩带，卷着飞出去
      const cols = ['#d9402f', '#f3b93f', '#5aa4a0', '#f58ba0', '#f3b93f'];
      for (let i = 0; i < 7; i++) {
        const w = rnd(20, 28) * k, hh = w * 0.42, e = box('<svg viewBox="0 0 60 24" width="100%" height="100%" overflow="visible">' + stk('M3 12q6-12 12 0t12 0 12 0 12 0', CREAM, 8) + stk('M3 12q6-12 12 0t12 0 12 0 12 0', cols[i % 5], 5) + '</svg>', w, hh), an = rnd(-78, 12) * Math.PI / 180, q = rnd(34, 74) * k, ex = x + d * Math.cos(an) * q, ey = y + Math.sin(an) * q, r = rnd(-30, 30);
        done(e.animate([{ transform: at(x, y, w, hh, ' scale(' + 0.2 * d + ',.3)'), opacity: 0 }, { transform: at(x + (ex - x) * 0.7, y + (ey - y) * 0.8, w, hh, ' scale(' + d + ',1) rotate(' + N(r) + 'deg)'), opacity: 1, offset: 0.3 }, { transform: at(ex, ey, w, hh, ' scale(' + d + ',.7) rotate(' + N(r + 14) + 'deg)'), opacity: 1, offset: 0.55 }, { transform: at(ex + d * 4, ey + 34 * k, w, hh, ' scale(' + d + ',1) rotate(' + N(r - 24) + 'deg)'), opacity: 0 }], { duration: rnd(1100, 1400), delay: i * 22, easing: 'ease-out', fill: 'both' }), e);
      }
    }
    function lionIn(x) {   // 摇头摆尾、眨眨眼、立起来两下，张嘴吐一口彩带，再给你戴一顶小狮子帽
      const { c, k, av, a } = x, Q = lionPath(x), { W, H, d, sx, cx, y } = Q, D = 4300, P = LP(W, H, d);
      toss(lionAll(), a, { x: sx, y }, W, H, { r0: -26 * d, r1: 0, flip: d < 0, cls: ' is-trot is-fast' }, (el) => {
        const back = (n) => cx - d * n * k;
        settle(el, [P(sx, y, { t: 0, sx: 1.14, sy: 0.84 }), P(sx, y - 6 * k, { t: 0.04, sx: 0.95, sy: 1.06 }), P(sx, y, { t: 0.07 }), P((sx + cx) / 2, y - 3 * k, { t: 0.1, r: -3 }), P(cx, y, { t: 0.13 }),
          P(cx, y + 2, { t: 0.18, sy: 0.93 }), P(cx, y, { t: 0.22 }), P(cx, y + 2, { t: 0.26, sy: 0.93 }), P(cx, y, { t: 0.3 }), P(cx, y + 2, { t: 0.33, sy: 0.9, sx: 1.05 }),
          P(back(3), y - 13 * k, { t: 0.39, r: -20 }), P(cx, y, { t: 0.44, sy: 0.9, sx: 1.06 }), P(back(3), y - 17 * k, { t: 0.5, r: -24 }), P(cx, y, { t: 0.55, sy: 0.88, sx: 1.07 }), P(back(3), y, { t: 0.58, r: 6 }),
          P(cx, y - 2, { t: 0.61, r: -8 }), P(cx, y - 2, { t: 0.7, r: -6 }), P(cx, y, { t: 0.74 }), P(cx, y + 2, { t: 0.78, sy: 0.92 }), P(cx, y, { t: 0.81 }), P(back(6), y, { t: 0.85, turn: 1 }), P(back(16), y - 6 * k, { t: 0.9, turn: 1 }), P(back(24), y, { t: 0.95, turn: 1 }), P(back(32), y - 5 * k, { t: 1, turn: 1, s: 0.8, op: 0 })], { duration: D });
        puff(sx, y + H * 0.42, 0, k);
        later(D * 0.13, () => el.classList.remove('is-trot', 'is-fast'));
        headSway(el, D, [[0, 0], [0.15, 0], [0.18, -13, 2], [0.22, 12, -1], [0.26, -13, 2], [0.3, 12, -1], [0.34, 0, 0], [0.39, -6, 0], [0.44, 5, 2], [0.5, -6, 0], [0.55, 5, 2], [0.61, -8, -1], [0.7, -5, 0], [0.75, 8, 2], [0.8, 0, 0], [1, 0, 0]]);
        jaw(el, D, [[0, 0], [0.17, 0], [0.19, 5], [0.22, 0], [0.24, 5], [0.27, 0], [0.38, 0], [0.4, 6], [0.44, 0], [0.49, 0], [0.51, 6], [0.55, 0], [0.585, 0], [0.61, 11], [0.7, 11], [0.74, 0], [1, 0]]);
        blink(el, [0.3, 0.345, 0.74, 0.78], D);
        [0.44, 0.55].forEach((t) => later(D * t, () => puff(cx, y + H * 0.42, 0, k)));
        pose(av, [[0], [0.18, 'rotate(6deg)'], [0.26, 'rotate(-6deg)'], [0.33], [0.39, 'translateY(-4px)'], [0.44, 'translateY(1px) scale(1.04,.96)'], [0.5, 'translateY(-5px)'], [0.55, 'translateY(1px) scale(1.04,.96)'], [0.6], [0.63, 'translateX(' + 4 * d + 'px) rotate(' + 8 * d + 'deg)'], [0.68], [0.76, 'rotate(-6deg)'], [0.82, 'rotate(6deg)'], [0.87], [1]], D);
        later(D * 0.605, () => { const mx = cx + d * W * 0.2, my = y; ribbons(mx, my, d, k); particles(mx, my, 14, ['#f3b93f', '#d9402f', '#5aa4a0', '#fbd982'], { shape: 'petal', spread: d > 0 ? [-80, 20] : [160, 260], dist: [40, 84], size: [5, 8], grav: 34, dur: 1100 }, k); });
        later(D * 0.665, () => { const w = c.r * 2.3, hh = w * 0.6; wear(LIONCAP, w, hh, c.x, c.y - c.r * 0.98, D * 0.335, 0, -16); glow(c, '#f3b93f'); });
        later(D * 0.83, () => { el.classList.add('is-trot'); puff(back(6), y + H * 0.42, -d, k); });
      });
      h.sfx('plion', FLY);
    }
    function lionX(x) {   // 低头刨地，扑上去一口吞了，嚼三下，愣一下，「噗」地吐出来
      const { c, k, av, a } = x, Q = lionPath(x), { W, H, d, sx, cx, y } = Q, D = 4300, P = LP(W, H, d), G = 1.52;
      // 狮头中心在整只里的位置（62% 宽、33% 高附近）：放大 s 倍、让狮头正好罩住头像时，身子中心在哪
      const at0 = (s, dx, dy) => [c.x - d * 0.2 * W * s + d * (dx || 0), c.y + 0.13 * H * s + (dy || 0)], B = (s, o, dx, dy) => { const [px, py] = at0(s, dx, dy); return P(px, py, Object.assign({ s }, o)); };
      toss(lionAll(), a, { x: sx, y }, W, H, { r0: -26 * d, r1: 0, flip: d < 0, cls: ' is-trot is-fast' }, (el) => {
        const back = (n) => cx - d * n * k, chew = [0.36, 0.43, 0.5];
        settle(el, [P(sx, y, { t: 0, sx: 1.14, sy: 0.84 }), P(sx, y - 6 * k, { t: 0.04, sx: 0.95, sy: 1.06 }), P(sx, y, { t: 0.07 }), P(sx - d * 5 * k, y + 2, { t: 0.13, r: 7, sy: 0.9 }), P(sx - d * 2 * k, y + 2, { t: 0.16, r: 7, sy: 0.92 }), P(sx - d * 8 * k, y + 2, { t: 0.2, r: 9, sy: 0.88, e: 'ease-in' }),
          B(1.2, { t: 0.25, r: -14 }, -c.r * 0.5, -c.r * 0.9), B(G * 1.06, { t: 0.285, sy: 0.92 }), B(G, { t: 0.32 }), ...chew.flatMap((t) => [B(G, { t, sy: 0.93, sx: 1.04 }, 0, 2 * k), B(G, { t: t + 0.035, sy: 1.02 })]),
          B(G, { t: 0.56 }), B(G, { t: 0.62, sx: 1.05, sy: 0.95 }), B(G * 0.96, { t: 0.65, sx: 1.08, sy: 0.9, r: 6 }), P(back(12), y - 4 * k, { t: 0.695, r: -12, s: 1.08 }), P(back(14), y, { t: 0.74, sy: 0.92 }), P(back(14), y, { t: 0.78 }),
          P(back(16), y, { t: 0.83, turn: 1 }), P(back(22), y - 6 * k, { t: 0.89, turn: 1 }), P(back(28), y, { t: 0.95, turn: 1 }), P(back(34), y - 5 * k, { t: 1, turn: 1, s: 0.8, op: 0 })], { duration: D });
        puff(sx, y + H * 0.42, 0, k);
        later(D * 0.06, () => el.classList.remove('is-trot', 'is-fast'));
        [0.13, 0.17].forEach((t) => later(D * t, () => puff(sx - d * W * 0.3, y + H * 0.42, -d, k * 0.8)));
        jaw(el, D, [[0, 0], [0.19, 0], [0.24, 15], [0.275, 15], [0.29, 0], ...chew.flatMap((t) => [[t - 0.03, 6], [t + 0.005, 0]]), [0.62, 0], [0.665, 0], [0.685, 14], [0.73, 10], [0.77, 0], [1, 0]]);
        headSway(el, D, [[0, 0], [0.32, 0], ...chew.flatMap((t, i) => [[t - 0.03, i % 2 ? -5 : 5], [t + 0.005, 0]]), [0.55, 0], [1, 0]]);
        blink(el, [0.555, 0.6, 0.79], D);
        // 头像：被吞的时候缩在狮嘴后头（狮头盖着看不见），吐出来转一圈
        pose(av, [[0], [0.26], [0.29, 'scale(.5)'], [0.665, 'scale(.5)', 'ease-out'], [0.7, 'translate(' + 14 * d + 'px,-8px) scale(1.12) rotate(' + 190 * d + 'deg)'], [0.75, 'translateY(1px) scale(1.12,.86) rotate(' + 360 * d + 'deg)'], [0.79, 'scale(.96,1.05) rotate(' + 360 * d + 'deg)'], [0.83, 'rotate(' + 360 * d + 'deg)'], [1, 'rotate(' + 360 * d + 'deg)']], D);
        chew.forEach((t) => later(D * t, () => particles(c.x + d * c.r * 0.2, c.y + c.r * 0.7, 5, ['#9aa7b4', '#c5ced6', '#f3b93f'], { spread: [20, 160], dist: [18, 40], size: [4, 7], grav: 34, dur: 560 }, k)));
        later(D * 0.28, () => burst(c.x, c.y, 60 * k));
        later(D * 0.675, () => { particles(c.x, c.y, 9, ['#cfeaf8', '#a9d8f2', '#fff'], { shape: 'drop', dist: [26, 54], size: [5, 9], grav: 38, dur: 700 }, k); });
        later(D * 0.77, () => { dizzy(c, k, 1000); drips(c.x, c.y + c.r - 4, '#a9d8f2', k); });
        later(D * 0.8, () => { el.classList.add('is-trot'); puff(back(16), y + H * 0.42, -d, k); });
      });
      h.sfx('plionx', FLY);
    }

    const RUN = { tea: teaIn, teax: teaX, cake: cakeIn, cakex: cakeX, rain: rainIn, rainx: rainX, fire: fireIn, firex: fireX, koi: koiIn, koix: koiX, lion: lionIn, lionx: lionX };
    /* a = 谁扔的头像中心、c = 挨的人的头像 { x, y, r }、av = 他的头像元素、bot = 是不是机器人。返回动画多长（给机器人的回应往后排） */
    function play(prop, o) {
      const c = o.c, kind = prop + (o.bot ? 'x' : ''), max = o.big || 1.1;
      RUN[kind]({ a: o.a, c, av: o.av, bot: o.bot, k: Math.max(0.75, Math.min(max, c.r / 26)), d2: c.x > innerWidth / 2 ? -1 : 1 });
      return Math.max(0, CD_LEN[kind][0] - FLY - 1000);   // 机器人等自己这一出演完了再回话
    }
    return { play };
  }

  root.GongzhuEmoX = { KEYS, NAMES, REPLY, CD_LEN, DRAW, DRAWX, create, __art: { tea, cake, cloud, rocket, koi, koiGold, lionHead, lionBody, BOLT, bow, HAT, LIONCAP, CREAMFACE, PLATE, BERRY, XRAY, SOOT, AFRO, UMB, GATE, WAVE, SUN } };
})(window);
