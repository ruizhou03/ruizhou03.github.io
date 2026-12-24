/* 拱猪 · 商店里卖的互动（2026-12-24 用户：互动能不能有花猪币买的、会员才有的）—— 预览 ?gzemx=b，不带参数不加载，一切照旧
 *
 * 原来免费的那些（献花、泼水、鸡蛋、锤子、送猪、送羊……）一样都不动。新增六样：
 *   猪币买断：奶茶、捏脸、飞碟、烟花；会员专属：锦鲤、加冕。
 * 每样两套，照送猪 / 送羊的规矩：对真人友好，对机器人闹腾——
 *   奶茶    真人喝奶茶              | 奶茶反过来把机器人吸扁
 *   捏脸    捏着两边轻轻拉一拉      | 拉到直哆嗦，松手弹回来转两圈
 *   飞碟    小猪开着来偷心：光柱把一颗心从头像里吸走（= 喜欢你） | 整个吸进去乱晃一阵，扔下来长了猪耳朵猪鼻子（= 你是猪）
 *   烟花    头顶放三朵，最后一朵是猪头 | 绑在火箭上送上天，打着小伞飘回来
 *   锦鲤    从头顶跃过龙门          | 拿尾巴左右开弓拍脸
 *   加冕    戴皇冠、披红袍，左右点点头（= 你最厉害） | 正得意，皇冠「砰」地变成小丑帽，外加红鼻子（= 小丑）
 * 12-24 用户看过第一版：蛋糕（像生日限定）、阵雨（太复杂）、舞狮（不好）去掉，烟花重做。第二版：捏脸「特别好」、烟花「挺好」；招财猫要换 → 加冕；飞碟效果好但「不能表达具体的情绪或含义」→ 改成偷心。去掉的别再提回来。以后加新的，先想清楚它要说的是哪句话。
 * 本文件只管画和动画：gongzhu-social.js 把 create(h) 要来（h = 它那些小零件），扔的时候叫 play()。
 * 目录和价钱在 gongzhu-shop-pv.js 的 CAT.emo。改了动画时长要跟着改 CD_LEN（从扔出去到画面干净，毫秒） */
(function (root) {
  'use strict';
  const KEYS = ['tea', 'pinch', 'ufo', 'fire', 'koi', 'crown'];
  const NAMES = { tea: '奶茶', pinch: '捏脸', ufo: '飞碟', fire: '烟花', koi: '锦鲤', crown: '加冕' };
  const REPLY = {
    tea: ['谢谢你的奶茶', '我被喝了？'], pinch: ['脸都捏圆了', '快松手！'], ufo: ['心被你偷走了', '刚才发生了什么'],
    fire: ['好看！', '我飞起来了'], koi: ['沾沾好运', '别拿鱼打我'], crown: ['过奖了', '我才不是小丑'],
  };
  const CD_LEN = {   // 2026-12-24 实测，几个座位、屏幕大小都一样
    tea: [4850], teax: [4350], pinch: [4400], pinchx: [4250], ufo: [5200], ufox: [5200],
    fire: [4250], firex: [5600], koi: [4350], koix: [5600], crown: [4400], crownx: [5450],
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
  // 捏脸：两只手（指尖朝左的这只，另一边镜像）；图标 = 一张被两边捏住拉宽的小猪脸
  const GLOVE = '#fcd2a8', GLINE = '#b9794a';
  const hand = () => { const ln = ' stroke="' + GLINE + '" stroke-width="1.7" stroke-linejoin="round"';
    return circ(23.6, 8.6, 5.4, GLOVE, ln) + circ(30.8, 8.8, 5.2, GLOVE, ln) + rect(34.6, 8.4, 9.6, 21.4, 3.4, '#c93f38', ' stroke="#9d2c26" stroke-width="1.5"') + rect(38.4, 9.2, 2.4, 19.8, 0, '#f3b93f') +
      pth('M35.4 9.4C28 7.2 16.4 8.4 8.8 12.6 5.2 14.8 5.4 18.8 8.6 19.2 11 19.4 13 17.6 15.6 16.6 18.8 15.4 21.6 16 22.6 18.8 21 22 18.2 22.8 15.2 22.4 12.6 22 10.6 21 8.6 21.6 5.4 22.8 5.8 26.6 9 28 16.4 31.4 28 32.4 35.4 29.4Z', GLOVE, ln) + stk('M29.8 13.4q2.6 1.4 2.6 4.4', GLINE, 1.5); };
  const SKIN = '#f7b9c4', SLINE = '#c47a8b';
  const pinchIcon = () => {
    const line = ' stroke="' + SLINE + '" stroke-width="1.8" stroke-linejoin="round"', h = (m) => '<g transform="translate(32 0) scale(' + m + ' 1) translate(16.8 26.6) scale(.5)">' + hand() + '</g>';
    return '<g transform="translate(32 33) scale(.88) translate(-32 -32)">' + pth('M17 23C13.5 17.5 13.6 11.6 16.4 9.4c4.6-.4 9 2.4 11 6.6Z', '#ef9fb0', line) + pth('M47 23c3.5-5.5 3.4-11.4.6-13.6-4.6-.4-9 2.4-11 6.6Z', '#ef9fb0', line) +
      pth('M32 13C43 13 50.4 20 51.4 29 54 32.6 57.4 34.6 60.4 35.4 60 40 55.4 42.6 50.4 42.4 47.4 49 40.4 53 32 53S16.6 49 13.6 42.4C8.6 42.6 4 40 3.6 35.4 6.6 34.6 10 32.6 12.6 29 13.6 20 21 13 32 13Z', SKIN, line) +
      stk('M20.6 28.4l5.4 2-5.4 2.4M43.4 28.4l-5.4 2 5.4 2.4', INK, 2.2) + ell(32, 39, 7, 5.2, '#ef9fb0', line) + ell(29.6, 39, 1.3, 2, '#a94a5e') + ell(34.4, 39, 1.3, 2, '#a94a5e') + ell(17.6, 38, 3.2, 2, '#ee7f92') + ell(46.4, 38, 3.2, 2, '#ee7f92') + h(1) + h(-1) + '</g>';
  };
  // 心：飞碟偷走的那颗
  const HEART = pth('M16 28C6 21 1.6 15.6 1.6 9.6 1.6 4.8 5 1.6 9.2 1.6 12.2 1.6 14.8 3.2 16 6 17.2 3.2 19.8 1.6 22.8 1.6 27 1.6 30.4 4.8 30.4 9.6 30.4 15.6 26 21 16 28Z', '#e8455f', ' stroke="#b5304a" stroke-width="1.6" stroke-linejoin="round"') + stk('M6.4 9.6C6.6 7.6 7.8 6.4 9.6 6.2', '#ffc2cc', 2.2);
  // 飞碟：玻璃罩里坐着一只小猪
  const ufo = (o) => {
    const mad = o && o.mad, top = mad ? '#8a86b8' : '#86a9c9', low = mad ? '#5c5788' : '#557a9e';
    return pth('M17 29C17 15.6 23.4 8 32 8s15 7.6 15 21Z', '#cfeaf2', ' stroke="#8dbccb" stroke-width="1.6"') + '<g transform="translate(4.2 1.2) scale(.87)">' + pth('M24.6 16.4C22.8 13.4 23.6 10.6 25.4 10.2 27.8 10.4 29.4 12 30 13.6Z', '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="1.2"') + pth('M39.4 16.4c1.8-3 1-5.8-.8-6.2-2.4.2-4 1.8-4.6 3.4Z', '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="1.2"') +
      circ(32, 22, 9.4, SKIN, ' stroke="' + SLINE + '" stroke-width="1.3"') + (o && o.love ? g('gzx-e0', eye(28, 20.4, 1.7) + eye(36, 20.4, 1.7)) + g('gzx-e1', [27.4, 36.6].map((x) => '<g transform="translate(' + (x - 3.5) + ' 17) scale(.22)">' + HEART + '</g>').join('') + ell(24.6, 25, 1.9, 1.3, '#ee7f92') + ell(39.4, 25, 1.9, 1.3, '#ee7f92'), ' opacity="0"') : eye(28, 20.4, 1.7) + eye(36, 20.4, 1.7)) + (mad ? stk('M25.4 16.8l4 1.6M38.6 16.8l-4 1.6', INK, 1.5) : '') + ell(32, 25, 4, 2.9, '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="1"') + ell(30.6, 25, 0.8, 1.2, '#a94a5e') + ell(33.4, 25, 0.8, 1.2, '#a94a5e') + '</g>' + stk('M21.4 22c.2-4 1.6-7 3-8.6', '#fff', 1.8) +
      ell(32, 39.6, 12, 4.4, '#f7d24f', ' stroke="#d9a02c" stroke-width="1.3"') + ell(32, 33.6, 28, 8.4, low) + pth('M4 32.6C5.4 28.4 17 25.4 32 25.4s26.6 3 28 7.2c-3 2.6-14 4.6-28 4.6S7 35.2 4 32.6Z', top) + stk('M11 30.4c4-1.7 9-2.6 14-2.9', '#fff', 1.6, ' opacity=".7"') +
      g('gzx-lamp', [[9.6, 35], [20.4, 37.8], [32, 38.6], [43.6, 37.8], [54.4, 35]].map(([x, y], i) => circ(x, y, 2.3, i % 2 ? '#f0857a' : '#ffe48a')).join(''));
  };
  const ufoIcon = () => pth('M24 36 12 61.6H52L40 36Z', '#ffe48a') + pth('M27.6 40 21.6 61.6H42.4L36.4 40Z', '#fff3c0') + '<g transform="translate(0 -5)">' + ufo() + '</g><g transform="translate(22.4 40.6) scale(.6)">' + HEART + '</g>';
  // 加冕：皇冠、貂毛领红袍；对机器人变成小丑帽、花边领、红鼻子
  const GL = '#b57a1c', gl = ' stroke="' + GL + '" stroke-width="1.8" stroke-linejoin="round"';
  const crown = () => pth('M12 38C11 22 18 13 32 13S53 22 52 38Z', '#c93f38', ' stroke="#9d2c26" stroke-width="1.6"') +
    pth('M10 40 4.6 15.6C10 20.6 14.6 24.4 19.4 25.4 24.4 21.6 28.6 14.4 32 7.4 35.4 14.4 39.6 21.6 44.6 25.4 49.4 24.4 54 20.6 59.4 15.6L54 40Q32 47 10 40Z', '#f6bd3a', gl) + stk('M14.6 35.4 12 26M32 17.4 29.4 23', '#fff0b8', 2.2) +
    circ(4.8, 13.6, 3.8, '#ffdf7a', gl) + circ(32, 5.6, 4.2, '#ffdf7a', gl) + circ(59.2, 13.6, 3.8, '#ffdf7a', gl) +
    pth('M9 38.4Q32 45.6 55 38.4L54 47.4Q32 54.6 10 47.4Z', '#ffd35c', gl) + ell(32, 47, 4.6, 3.4, '#d9402f', ' stroke="#9d2c26" stroke-width="1.3"') + ell(19.4, 45.4, 2.7, 2.5, '#3f8fa3') + ell(44.6, 45.4, 2.7, 2.5, '#3f8fa3');
  const CROWN_VB = '0 0 64 53', crownIcon = () => '<g transform="translate(0 5.4)">' + crown() + '</g>';
  const ROBE = pth('M20 13C11 18 6.4 28 5 46Q48 57 91 46C89.6 28 85 18 76 13Q48 50 20 13Z', '#c93f38', ' stroke="#9d2c26" stroke-width="1.8" stroke-linejoin="round"') + stk('M18 27Q14.6 36 14 47.4M78 27Q81.4 36 82 47.4M48 40V50.4', '#9d2c26', 1.8) +
    pth('M22 5C12 11 12 22 19 28.4 28 36.4 38 40 48 40S68 36.4 77 28.4C84 22 84 11 74 5 68 18 58 24.6 48 24.6S28 18 22 5Z', '#fffaf0', ' stroke="#cdb994" stroke-width="1.8" stroke-linejoin="round"') +
    [[19.6, 18, 24], [28, 28.4, -36], [38, 33.4, -16], [58, 33.4, 16], [68, 28.4, 36], [76.4, 18, -24]].map(([x, y, r]) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')">' + pth('M0-3.4C1.6-1.2 1.8 1 1.6 3.2H-1.6C-1.8 1-1.6-1.2 0-3.4Z', INK) + '</g>').join('') + circ(48, 34.4, 4.8, '#ffd35c', gl) + circ(48, 34.4, 2, '#d9402f');
  const bell = (x, y) => g('gzx-bell', circ(x, y, 4.4, '#ffd35c', gl) + stk('M' + (x - 2.2) + ' ' + (y + 0.8) + 'h4.4', GL, 1.4));
  const JESTER = pth('M20 46C22 30 19 17 8 14 0 12-5 18-3 27 2 23.6 5.6 26.4 7.6 32 9 37 10.6 42 13 47Z', '#d9483f', ' stroke="#9d2c26" stroke-width="1.8" stroke-linejoin="round"') + pth('M52 46C50 30 53 17 64 14 72 12 77 18 75 27 70 23.6 66.4 26.4 64.4 32 63 37 61.4 42 59 47Z', '#3f8f9a', ' stroke="#2b6a73" stroke-width="1.8" stroke-linejoin="round"') +
    pth('M15 47C17 30 24 10 36 1 48 10 55 30 57 47Z', '#f6bd3a', gl) + pth('M36 1C48 10 55 30 57 47H36Z', '#3f8f9a') + pth('M36 1C24 10 17 30 15 47H36Z', '#d9483f') + stk('M15 47C17 30 24 10 36 1 48 10 55 30 57 47', '#7b2f3a', 1.8) +
    bell(-3, 28) + bell(75, 28) + bell(36, 1) + pth('M11 43.6Q36 51 61 43.6L60 51.6Q36 59 12 51.6Z', '#fffaf0', ' stroke="#cdb994" stroke-width="1.8" stroke-linejoin="round"') + [20, 30.6, 41.4, 52].map((x, i) => circ(x, 49.6 + [0, 1.3, 1.3, 0][i], 1.9, i % 2 ? '#3f8f9a' : '#d9483f')).join('');
  const RUFF = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const an = (12 + i * 19.5) * Math.PI / 180, x = 48 + Math.cos(an) * 39, y = -2 + Math.sin(an) * 37; return circ(x, y, 9.4, ['#d9483f', '#ffd35c', '#3f8f9a'][i % 3], ' stroke="#7a5a3a" stroke-width="1.4"'); }).join('') + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const an = (21.75 + i * 19.5) * Math.PI / 180; return circ(48 + Math.cos(an) * 33, -2 + Math.sin(an) * 31.4, 7, '#fffaf0', ' stroke="#cdb994" stroke-width="1.4"'); }).join('');
  const DRAW = { tea: () => tea(), pinch: pinchIcon, ufo: ufoIcon, fire: fireIcon, koi: () => '<g transform="rotate(-24 32 32)">' + koi() + '</g>', crown: crownIcon };
  const DRAWX = {};   // 机器人面板里想换个样子的放这里（kind → 画法），现在没有

  /* ───── 动画里才用的图 ───── */
  // 会动的那只外面套一圈奶白描边（同送猪：腿、嘴在动，「整幅再画一遍」的描边跟不上）
  const spr = (body, vb, cls) => { const id = 'gzxO' + (++uid);
    return '<svg class="gzp gzx" viewBox="' + (vb || '0 0 64 64') + '" overflow="visible" aria-hidden="true"><defs><filter id="' + id + '" x="-30%" y="-30%" width="160%" height="160%">' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feFlood flood-color="' + CREAM + '"/><feComposite in2="d" operator="in" result="o"/>' +
      '<feOffset in="d" dy="1.6" result="sd"/><feFlood flood-color="#5a4632" flood-opacity=".2"/><feComposite in2="sd" operator="in" result="s"/>' +
      '<feMerge><feMergeNode in="s"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g class="' + (cls || '') + '" filter="url(#' + id + ')">' + body + '</g></svg>'; };
  const raw = (body, vb) => '<svg viewBox="' + (vb || '0 0 64 64') + '" width="100%" height="100%" overflow="visible" aria-hidden="true">' + body + '</svg>';
  // 熏黑的脸 / 小伞
  const SOOT = raw(circ(32, 32, 31.6, '#2e2925', ' opacity=".84"') + pth('M8 24q8 5 15 0M42 48q7 4 13-2', 'none', ' stroke="#4a433c" stroke-width="3" stroke-linecap="round"') + '<g class="gzx-eyes">' + circ(23, 30, 6, '#fff') + circ(41, 30, 6, '#fff') + circ(24, 30.6, 2.7, INK) + circ(40, 30.6, 2.7, INK) + '</g>' + ell(32, 44, 3, 3.6, '#120f0d'));
  const UMB = raw(stk('M32 26V60a4 4 0 0 1-8 0', '#8a5a34', 3) + pth('M4 30C5 13 17 4 32 4s27 9 28 26c-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0Z', '#e0534a', ' stroke="' + CREAM + '" stroke-width="3" stroke-linejoin="round" paint-order="stroke"') + pth('M18 30C18 16 24 7 32 4c8 3 14 12 14 26-4-4-10-4-14 0-4-4-10-4-14 0Z', '#fff4df') + circ(32, 3.6, 2.2, '#8a5a34'), '0 0 64 66');
  // 龙门：两根红柱、两层青瓦檐，匾上是猪鼻子（不写字）
  const GATE = (() => {
    const roof = (y, w, h) => pth('M' + (60 - w) + ' ' + (y + h) + 'C' + (60 - w + 8) + ' ' + (y + h - 1) + ' ' + (60 - w + 13) + ' ' + (y + 3) + ' ' + (60 - w + 17) + ' ' + y + 'H' + (60 + w - 17) + 'C' + (60 + w - 13) + ' ' + (y + 3) + ' ' + (60 + w - 8) + ' ' + (y + h - 1) + ' ' + (60 + w) + ' ' + (y + h) + 'Q' + (60 + w - 6) + ' ' + (y + h + 3.6) + ' ' + (60 + w - 12) + ' ' + (y + h + 2.4) + 'H' + (60 - w + 12) + 'Q' + (60 - w + 6) + ' ' + (y + h + 3.6) + ' ' + (60 - w) + ' ' + (y + h) + 'Z', '#3f7f86') +
      stk('M' + (60 - w + 16) + ' ' + y + 'H' + (60 + w - 16), '#f3b93f', 2.6) + Array.from({ length: Math.floor((w - 16) / 4.6) }, (_, i) => { const x = 60 - w + 20 + i * 9.2; return x < 60 + w - 18 ? stk('M' + N(x) + ' ' + (y + 3.4) + 'v' + (h - 3), '#5fa0a4', 1.5) : ''; }).join('');
    return spr(rect(15, 34, 8, 68, 1, '#c93f38') + rect(97, 34, 8, 68, 1, '#c93f38') + rect(12.5, 96, 13, 7, 1.5, '#cfc3b0') + rect(94.5, 96, 13, 7, 1.5, '#cfc3b0') + rect(17, 34, 2, 62, 1, '#e8736a') + rect(99, 34, 2, 62, 1, '#e8736a') +
      rect(10, 36, 100, 7, 1.5, '#d9402f') + rect(10, 38.4, 100, 2, 0, '#f3b93f') + rect(26, 20, 5, 16, 0, '#c93f38') + rect(89, 20, 5, 16, 0, '#c93f38') + roof(24, 58, 10) + roof(5, 40, 10) + rect(45, 15.5, 30, 19, 2.6, '#f3b93f') + rect(47.4, 17.8, 25.2, 14.4, 1.6, '#8f241d') + snout(60, 25, 1.35), '0 0 120 106');
  })();
  const WAVE = '<svg viewBox="0 0 80 26" width="100%" height="100%" overflow="visible" aria-hidden="true">' + ell(40, 14, 38, 10, CREAM) + ell(40, 14, 35.5, 8, '#8fcbea') + ell(40, 13, 26, 4.8, '#b9e0f3') + stk('M18 14q4-3 8 0t8 0M44 16q4-3 8 0t8 0', '#fff', 1.8) + '</svg>';
  const koiGold = () => koi().replace(/#e2502f/g, '#e8981f').replace(/#fff6ea/g, '#ffe28a').replace(/#ecc9a6/g, '#e9b13c').replace(/#f3b23c/g, '#fbc94f');

  const STYLE = '.gzx-bell{transform-box:fill-box;transform-origin:50% -40%;animation:gzxBell .16s ease-in-out infinite alternate}@keyframes gzxBell{from{transform:rotate(-16deg)}to{transform:rotate(16deg)}}@keyframes gzxEar{from{transform:rotate(-5deg)}to{transform:rotate(9deg)}}' +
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
    const layerUnder = (e, ref) => { if (ref.parentNode) ref.parentNode.insertBefore(e, ref); };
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
    function cheeks(c, ms, st) {   // 脸红扑扑（st = 脸正被拉宽多少，跟着放）
      const w = c.r * 2, e = box(raw(ell(16, 42, 6.4, 4, '#f2788a', ' opacity=".75"') + ell(48, 42, 6.4, 4, '#f2788a', ' opacity=".75"')), w, w), T = (s) => at(c.x, c.y, w, w, s ? ' scale(' + s[0] + ',' + s[1] + ')' : ''), D = ms || 1000;
      done(e.animate([{ transform: T(st), opacity: 0 }, { transform: T(st), opacity: 1, offset: 0.2 }, { transform: T(st), opacity: 1, offset: st ? 0.5 : 0.6 }, { transform: T(), opacity: 1, offset: st ? 0.56 : 0.7 }, { transform: T(), opacity: 1, offset: 0.8 }, { transform: T(), opacity: 0 }], { duration: D, fill: 'both' }), e);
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

    const SPARK = raw(pth('M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12C8 11 11 8 12 0Z', '#f8cf5a'), '0 0 24 24');
    function twinkle(c, n, k, R) {   // 四角小星，一颗一颗亮一下
      for (let i = 0; i < n; i++) {
        const s = rnd(9, 14) * k, an = (-170 + 160 * (i + 0.5) / n + rnd(-8, 8)) * Math.PI / 180, q = R * rnd(1.02, 1.2), e = box(SPARK, s, s), px = c.x + Math.cos(an) * q, py = c.y + Math.sin(an) * q * 0.86;
        done(e.animate([{ transform: at(px, py, s, s, ' scale(.1)'), opacity: 0 }, { transform: at(px, py, s, s, ' scale(1.1) rotate(20deg)'), opacity: 1, offset: 0.4 }, { transform: at(px, py, s, s, ' scale(.1) rotate(45deg)'), opacity: 0 }], { duration: 620, delay: i * 110, fill: 'both' }), e);
      }
    }
    // 罩着头像的大东西（龙门）贴着屏幕边会被切掉：往里挪，最多挪 max，头像还在里头
    const inset = (x, half, max) => x + Math.max(-max, Math.min(max, Math.max(0, half + 3 - x) - Math.max(0, x + half + 3 - innerWidth)));
    // 跟着头像一起动的贴片（猪耳朵之类）：frames 和 pose 用同一份，(dx,dy) = 离头像中心多远，t0–t9 之间看得见
    function stick(html, w, hh, dx, dy, frames, D, t0, t9, out) {   // out = 走的时候淡多久
      const e = box(html, w, hh); e.style.transformOrigin = '0 0';
      const T = (tr) => 'translate(' + N(CX.x) + 'px,' + N(CX.y) + 'px) ' + (tr || '') + ' translate(' + N(dx - w / 2) + 'px,' + N(dy - hh / 2) + 'px)', CX = stick.c;
      done(e.animate(frames.map(([t, tr, ease]) => ({ offset: t, transform: T(tr), easing: ease || 'ease-in-out' })), { duration: D, fill: 'both' }), e);
      e.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: Math.max(0, t0 - 0.001) }, { opacity: 1, offset: t0 }, { opacity: 1, offset: t9 }, { opacity: 0, offset: Math.min(1, t9 + (out || 0.001)) }, { opacity: 0, offset: 1 }], { duration: D, fill: 'both' });
      return e;
    }

    /* 二、捏脸 */
    // 两只手各捏一边。F = [时刻, 横拉, 竖压, 转几度, 手离脸多远（0 = 捏着）, 缓动]，头像和手用同一份，永远捏在脸上
    function pinchRun(x, D, F, gone, then) {
      const { c, av, a } = x, H = Math.max(28, c.r * 1.86), hh = H * 36 / 45, top = Math.max(...F.map((f) => f[1])), need = Math.max(0, c.r * 0.9 * top + H * 0.8 - c.x), over = Math.max(0, c.x + c.r * 0.9 * top + H * 0.8 - innerWidth), sh = (s) => (need - over) * Math.max(0, s - 1) / (top - 1 || 1);
      const pos = (m, s, sy, r, gap) => { const q = r * Math.PI / 180, ox = m * c.r * 0.76 * s, oy = c.r * 0.26 * sy, tx = c.x + sh(s) + ox * Math.cos(q) - oy * Math.sin(q), ty = c.y + ox * Math.sin(q) + oy * Math.cos(q); return { x: tx + m * (H * 0.35 + gap * c.r), y: ty }; };
      let got = 0;
      [1, -1].forEach((m) => {
        const p0 = pos(m, F[0][1], F[0][2], F[0][3], F[0][4]);
        toss(spr(hand(), '0 0 45 36'), a, p0, H, hh, { r0: 50 * m, r1: 0, lift: m > 0 ? 90 : 66, flip: m < 0 }, (el) => {
          settle(el, F.map(([t, s, sy, r, gap, e]) => { const p = pos(m, s, sy, r, gap); return kf(at(p.x, p.y, H, hh, ' rotate(' + N(r + m * gap * 16) + 'deg) scale(' + m + ',1)'), t, { opacity: t >= gone ? 0 : 1, easing: e || 'ease-in-out' }); }), { duration: D });
          if (got++) return;
          pose(av, F.map(([t, s, sy, r, , e]) => [t, 'translateX(' + N(sh(s)) + 'px) rotate(' + r + 'deg) scale(' + s + ',' + sy + ')', e]), D);
          then();
        });
      });
    }
    function pinchIn(x) {   // 捏住两边轻轻往外拉两下，左右晃一晃，松手，脸「啵」地弹回来，红扑扑的
      const { c, k } = x, D = 3100;
      pinchRun(x, D, [[0, 1, 1, 0, 0.55], [0.07, 1, 1, 0, 0], [0.11, 0.95, 1.03, 0, 0], [0.19, 1.26, 0.9, 0, 0], [0.26, 1.08, 0.97, 0, 0], [0.35, 1.42, 0.83, 0, 0], [0.41, 1.4, 0.84, -9, 0], [0.48, 1.4, 0.84, 9, 0], [0.55, 1.4, 0.84, -8, 0], [0.61, 1.44, 0.82, 0, 0, 'ease-in'],
        [0.64, 0.86, 1.13, 0, 0.7], [0.685, 1.13, 0.91, 0, 0.55], [0.73, 0.95, 1.04, 0, 0.6], [0.77, 1, 1, 0, 0.7], [0.8, 1, 1, 0, 0.9], [1, 1, 1, 0, 0.9]], 0.8, () => {
        later(D * 0.34, () => cheeks(c, 1700, [1.35, 0.86]));
        later(D * 0.66, () => hearts(c.x, c.y - c.r * 0.9, 3, '#f2788a', k));
      });
      h.sfx('ppinch', FLY);
    }
    function pinchX(x) {   // 越拉越宽，拉到直哆嗦，一松手像皮筋一样弹回来，转了两圈，眼冒金星
      const { c, k } = x, D = 3500, jit = Array.from({ length: 9 }, (_, i) => [0.33 + i * 0.022, 2 + (i % 2) * 0.12 + i * 0.012, 0.66, i % 2 ? 2.5 : -2.5, 0, 'linear']);
      pinchRun(x, D, [[0, 1, 1, 0, 0.55], [0.06, 1, 1, 0, 0], [0.13, 1.4, 0.84, 0, 0], [0.18, 1.26, 0.9, 0, 0], [0.29, 2, 0.67, 0, 0], ...jit, [0.55, 2.3, 0.58, 0, 0, 'ease-in'],
        [0.575, 0.52, 1.36, 60, 1, 'linear'], [0.615, 1.5, 0.7, 250, 1.3, 'linear'], [0.655, 0.72, 1.2, 420, 1.1, 'linear'], [0.7, 1.2, 0.88, 570, 1.2, 'ease-out'], [0.75, 0.94, 1.05, 690, 1.4, 'ease-out'], [0.8, 1, 1, 720, 1.6], [1, 1, 1, 720, 1.6]], 0.7, () => {
        later(D * 0.57, () => { burst(c.x, c.y, 62 * k); particles(c.x, c.y, 9, ['#f8d35e', '#fff6d0', '#f0a94a'], { dist: [34, 60], size: [5, 8], grav: 18, dur: 640 }, k); });
        later(D * 0.77, () => { cheeks(c, 900); dizzy(c, k, 800); });
      });
      h.sfx('ppinchx', FLY);
    }

    /* 三、飞碟 */
    const LAMP = (el) => part(el, '.gzx-lamp', [0, 1, 2, 3, 4, 5].map((i) => ({ offset: i / 5, opacity: i % 2 ? 0.35 : 1, easing: 'steps(1, end)' })), { duration: 620, iterations: 9 });
    function ufoAt(x) {
      const { c } = x, W = Math.max(52, c.r * 3.4), H = W * 42 / 64, y = Math.max(H / 2 + 3, c.y - c.r * 2.15 - H / 2), low = y + H * 0.4;
      return { W, H, y, low, lift: Math.max(4, Math.min(c.r * 0.95, c.y - c.r - low - 2)) };
    }
    // 光柱：上窄下宽，一圈圈光往上走。list = [时刻, 横移, 开多大]
    function beam(x, P, list, D) {
      const { c } = x, y0 = P.low, y1 = c.y + c.r * 1.12, bh = y1 - y0, bw = c.r * 2.9, id = 'gzxB' + (++uid);
      const e = box('<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" overflow="visible"><defs><clipPath id="' + id + '"><path d="M36 0H64L100 100H0Z"/></clipPath></defs><g clip-path="url(#' + id + ')"><rect width="100" height="100" fill="#ffc933" opacity=".27"/><path d="M44 0H56L74 100H26Z" fill="#fff3b0" opacity=".22"/>' +
        '<g class="gzx-rise">' + [0, 1, 2, 3, 4, 5, 6].map((i) => '<rect y="' + i * 30 + '" width="100" height="6" fill="#ffd85e" opacity=".5"/>').join('') + '</g></g></svg>', bw, bh);
      e.style.transformOrigin = '50% 0';
      done(e.animate(list.map(([t, dx, s]) => ({ offset: t, easing: 'ease-in-out', opacity: s ? 1 : 0, transform: at(c.x + dx, y0 + bh / 2, bw, bh, ' scale(' + (s ? s : 0.2) + ',' + (s ? 1 : 0.1) + ')') })), { duration: D, fill: 'both' }), e);
      part(e, '.gzx-rise', [{ transform: 'translateY(0)', easing: 'linear' }, { transform: 'translateY(-90px)' }], { duration: 900, iterations: 6 });
      return e;
    }
    function ufoIn(x) {   // 小猪来偷心：光柱把你托到半空，心「扑通扑通」跳出来，被吸进飞碟；小猪两眼冒心，乐颠颠飞走，留你一个人脸红
      const { c, k, av, a } = x, P = ufoAt(x), { W, H, y } = P, D = 4100, up = -P.lift, hw = c.r * 1.16, hh = hw * 30 / 32;
      toss(spr(ufo({ love: 1 }), '0 4 64 42'), a, { x: c.x, y }, W, H, { r0: 24, r1: 0, lift: 30 }, (el) => {
        LAMP(el);
        const f = (dx, dy, r, sx, sy) => at(c.x + dx, y + dy, W, H, ' rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || sx || 1) + ')'), off = c.x > innerWidth / 2 ? -1 : 1;
        settle(el, [kf(f(0, 0, 0, 1.08), 0), kf(f(0, 2 * k), 0.05), kf(f(0, 0), 0.1), kf(f(0, 0), 0.52), kf(f(0, 2 * k, 0, 1.13, 0.86), 0.545), kf(f(0, -3 * k, 0, 0.95, 1.08), 0.575), kf(f(0, 0), 0.605),
          kf(f(0, -7 * k, -9), 0.65), kf(f(0, 0, 0, 1.05, 0.95), 0.69), kf(f(0, -7 * k, 9), 0.73), kf(f(0, 0, 0, 1.05, 0.95), 0.77), kf(f(0, 0), 0.8), kf(f(-4 * off, 1, -10 * off), 0.84, { easing: 'ease-in' }), kf(f(off * 90 * k, -y - H, 16 * off, 0.55), 0.96), kf(f(off * 90 * k, -y - H, 16 * off, 0.55), 1)], { duration: D });
        [['.gzx-e0', 1, 0], ['.gzx-e1', 0, 1]].forEach(([q, o0, o1]) => part(el, q, [{ offset: 0, opacity: o0, easing: 'steps(1, end)' }, { offset: 0.55, opacity: o1 }, { offset: 1, opacity: o1 }], { duration: D }));
        layerUnder(beam(x, P, [[0, 0, 0], [0.05, 0, 0], [0.09, 0, 1], [0.6, 0, 1], [0.64, 0, 0], [1, 0, 0]], D), el);
        const p = (dy, r, sx, sy) => 'translateY(' + N(dy) + 'px) rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || sx || 1) + ')';
        pose(av, [[0], [0.09], [0.115, 'translateY(1px) scale(1.05,.94)'], [0.2, p(up, -5)], [0.225, p(up, -3, 1.1)], [0.25, p(up, 0, 0.98)], [0.275, p(up, 3, 1.13)], [0.3, p(up, 5, 0.98)], [0.325, p(up, 0, 1.2, 1.1)], [0.35, p(up + 2, 0, 0.92, 0.95)], [0.38, p(up, 4)], [0.46, p(up, -4)], [0.54, p(up, 2)], [0.6, p(up, 0)], [0.645, p(0, 0, 1.08, 0.9)], [0.685, p(-3, 0, 0.97, 1.04)], [0.72], [1]], D);
        const e = box(spr(HEART, '0 0 32 30'), hw, hh), y0 = c.y + up, y1 = P.low - H * 0.12, T = (t, dx, yy, s, r, o) => ({ offset: t, easing: 'ease-in-out', opacity: o == null ? 1 : o, transform: at(c.x + dx, yy, hw, hh, ' rotate(' + (r || 0) + 'deg) scale(' + s + ')') });
        layerUnder(e, el);
        done(e.animate([T(0, 0, y0, 0.2, 0, 0), T(0.318, 0, y0, 0.2, 0, 0), T(0.322, 0, y0, 0.3), T(0.35, 0, y0 - 2, 1.3), T(0.375, 0, y0, 0.95), T(0.4, 0, y0, 1.12), T(0.425, 0, y0, 1), T(0.46, 2 * k, y0 + (y1 - y0) * 0.35, 0.96, 10), T(0.5, -2 * k, y0 + (y1 - y0) * 0.72, 0.8, -8), T(0.535, 0, y1, 0.42), T(0.54, 0, y1, 0.3, 0, 0), T(1, 0, y1, 0.3, 0, 0)], { duration: D, fill: 'both' }), e);
        later(D * 0.33, () => particles(c.x, y0, 7, ['#f2788a', '#e8455f', '#ffc2cc'], { dist: [22, 40], size: [4, 7], grav: 8, dur: 480 }, k));
        [0.65, 0.73].forEach((t, i) => later(D * t, () => hearts(c.x + (i ? 1 : -1) * W * 0.3, y, 2, '#e8455f', k)));
        later(D * 0.655, () => { puff(c.x, c.y + c.r, 0, k * 0.8); cheeks(c, 1300); });
[0.86, 0.885, 0.91, 0.93].forEach((t, i) => later(D * t, () => {   // 飞走时屁股后头留一串小心
          const q = [0.06, 0.2, 0.42, 0.66][i], w = c.r * (0.62 - i * 0.05), d = box(spr(HEART, '0 0 32 30'), w, w), px = c.x + off * 90 * k * q - off * 6 * k, py = y - (y + H) * q + H * 0.3;
          done(d.animate([{ transform: at(px, py, w, w, ' scale(.3)'), opacity: 0 }, { transform: at(px, py - 3, w, w, ' scale(1.1)'), opacity: 1, offset: 0.3 }, { transform: at(px, py - 9, w, w, ' scale(.8)'), opacity: 0 }], { duration: 700, fill: 'both', easing: 'ease-out' }), d);
        }));
      });
      h.sfx('pufo', FLY);
    }
    const PIGMASK = raw(pth('M17 24C9 18 8 6 11.6 2.6 20 2.2 28.6 8 31 15Z', '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="2" stroke-linejoin="round"') + pth('M63 24c8-6 9-18 5.4-21.4C60 2.2 51.4 8 49 15Z', '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="2" stroke-linejoin="round"') +
      ell(40, 53, 14.6, 10.6, '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="2"') + ell(35, 53, 2.7, 4.2, '#a94a5e') + ell(45, 53, 2.7, 4.2, '#a94a5e'), '0 0 80 80');
    function ufoX(x) {   // 整个吸进去，飞碟里一阵乱晃，扔下来的时候多了猪耳朵和猪鼻子，甩掉才算完
      const { c, k, av, a } = x, P = ufoAt(x), { W, H, y } = P, D = 4500, belly = P.low - c.y;
      toss(spr(ufo({ mad: 1 }), '0 4 64 42'), a, { x: c.x, y }, W, H, { r0: 24, r1: 0, lift: 30 }, (el) => {
        LAMP(el);
        const f = (dx, dy, r, sx, sy) => at(c.x + dx, y + dy, W, H, ' rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || 1) + ')'), off = c.x > innerWidth / 2 ? -1 : 1;
        const shk = Array.from({ length: 10 }, (_, i) => kf(f((i % 2 ? 5 : -5) * k, (i % 3 - 1) * 2 * k, i % 2 ? 9 : -9, i % 2 ? 1.08 : 0.96, i % 2 ? 0.94 : 1.06), 0.3 + i * 0.02, { easing: 'linear' }));
        settle(el, [kf(f(0, 0, 0, 1.08), 0), kf(f(0, 0), 0.06), kf(f(0, 0), 0.225), kf(f(0, 2 * k, 0, 1.14, 0.84), 0.245), kf(f(0, -2 * k, 0, 0.94, 1.1), 0.27), ...shk, kf(f(0, 0), 0.51), kf(f(0, -3 * k, 0, 0.9, 1.14), 0.535), kf(f(0, 3 * k, 0, 1.14, 0.84), 0.555), kf(f(0, 0), 0.6), kf(f(0, 0, -7), 0.65), kf(f(-4 * off, 1, -10 * off), 0.69, { easing: 'ease-in' }), kf(f(off * 90 * k, -y - H, 16 * off, 0.55, 0.55), 0.8), kf(f(off * 90 * k, -y - H, 16 * off, 0.55, 0.55), 1)], { duration: D });
        layerUnder(beam(x, P, [[0, 0, 0], [0.04, 0, 0], [0.07, 0, 1], [0.21, 0, 1], [0.24, 0, 0], [1, 0, 0]], D), el);
        const p = (dy, r, sx, sy) => 'translateY(' + N(dy) + 'px) rotate(' + r + 'deg) scale(' + sx + ',' + (sy || sx) + ')';
        const F = [[0], [0.06], [0.09, 'translateY(1px) scale(1.06,.92)'], [0.13, p(-P.lift * 0.4, -14, 1), 'ease-in'], [0.18, p(belly * 0.55, 200, 0.62), 'linear'], [0.225, p(belly, 420, 0.12), 'steps(1, end)'], [0.55, p(belly, 160, 0.2), 'cubic-bezier(.5,0,.9,.6)'],
          [0.605, p(3 * k, 360, 1.24, 0.7)], [0.635, p(-7 * k, 360, 0.93, 1.1)], [0.665, p(1, 360, 1.05, 0.95)], [0.69, p(0, 360, 1)], [0.83, p(0, 360, 1)], [0.845, p(0, 346, 1)], [0.86, p(0, 374, 1)], [0.875, p(0, 346, 1)], [0.89, p(0, 374, 1)], [0.905, p(0, 354, 1)], [0.92, p(0, 360, 1)], [1, p(0, 360, 1)]];
        pose(av, F, D);
        av.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.224 }, { opacity: 0, offset: 0.226 }, { opacity: 0, offset: 0.549 }, { opacity: 1, offset: 0.551 }, { opacity: 1, offset: 1 }], { duration: D });
        stick.c = c; const mw = c.r * 2.5; stick(PIGMASK, mw, mw, 0, -c.r * 0.22, F, D, 0.55, 0.868);
        [0.3, 0.37, 0.44].forEach((t, i) => later(D * t, () => particles(c.x + (i - 1) * 8 * k, y, 5, ['#f8d35e', '#f0857a', '#cfeaf2'], { dist: [30, 50], size: [5, 8], grav: 10, dur: 460 }, k)));
        later(D * 0.6, () => { puff(c.x - c.r * 0.5, c.y + c.r, -1, k); puff(c.x + c.r * 0.5, c.y + c.r, 1, k); });
        later(D * 0.868, () => particles(c.x, c.y - c.r * 0.2, 12, ['#f7b9c4', '#ef9fb0', '#fff'], { dist: [26, 48], size: [5, 9], grav: 20, dur: 560 }, k));
      });
      h.sfx('pufox', FLY);
    }

    /* 四、烟花 */
    /* 2026-12-24 用户：原来炸开的样子「比较机械」。改成一颗颗火星自己飞：方向按球面撒（投到平面上，中间密、边上疏，和真烟花一样），
     * 有快有慢、越飞越慢、往下坠，拖着由粗到细的尾巴，最后各闪各的、各灭各的。都画在一块画布上，时间跟着元素动画走（录屏好对帧） */
    function sky(L, T, w, hh, ms, draw) {
      const dpr = Math.min(3, root.devicePixelRatio || 1), e = box('<canvas width="' + Math.ceil(w * dpr) + '" height="' + Math.ceil(hh * dpr) + '" style="width:100%;height:100%;display:block"></canvas>', w, hh), q = e.firstChild.getContext('2d');
      e.style.transform = 'translate(' + N(L) + 'px,' + N(T) + 'px)'; e.style.background = 'none';
      const an = e.animate([{ opacity: 1 }, { opacity: 1 }], { duration: ms, fill: 'both' }); done(an, e);
      q.lineCap = q.lineJoin = 'round';
      const tick = () => { if (!e.isConnected) return; q.setTransform(dpr, 0, 0, dpr, -L * dpr, -T * dpr); q.clearRect(L, T, w, hh); draw(q, (+an.currentTime || 0) / 1000); requestAnimationFrame(tick); };
      tick();
    }
    const seg = (q, pts, w, col, grow) => { q.strokeStyle = col; const n = pts.length - 1; for (let i = 0; i < n; i++) { q.lineWidth = Math.max(0.4, w * (0.25 + 0.75 * (i + 1) / n)) + grow; q.beginPath(); q.moveTo(pts[i][0], pts[i][1]); q.lineTo(pts[i + 1][0], pts[i + 1][1]); q.stroke(); } q.fillStyle = col; q.beginPath(); q.arc(pts[n][0], pts[n][1], (w + grow) / 2, 0, 7); q.fill(); };
    const star4 = (q, x, y, r, col) => { q.fillStyle = col; q.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, m = i % 2 ? r * 0.32 : r; q[i ? 'lineTo' : 'moveTo'](x + Math.cos(an) * m, y + Math.sin(an) * m); } q.closePath(); q.fill(); };
    /* 一朵。t0 几秒时炸、R 炸多大；o：n 几颗、cols [刚炸开, 中段, 快灭]、drop 坠多狠、tail 尾巴多长（秒）、life 多久、w 多粗、star 灭之前闪小星 */
    function shell(t0, x, y, R, k, o) {
      const K = 4.2, off = rnd(0, 6), P = Array.from({ length: o.n }, (_, i) => {
        const z = 1 - 2 * (i + 0.5) / o.n, s = Math.max(0.16, Math.sqrt(1 - z * z)), an = off + i * 2.39996 + rnd(-0.3, 0.3), v = R * K * s * rnd(0.84, 1.1);
        return { vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.96, life: o.life * rnd(0.68, 1.08), ph: rnd(0, 6), fq: rnd(26, 40), w: o.w * k * rnd(0.75, 1.15), col: o.cols[1][i % o.cols[1].length] };
      });
      const pos = (p, t) => { const u = (1 - Math.exp(-K * t)) / K; return [x + p.vx * u, y + p.vy * u + o.drop * R * (t - u)]; };
      const rise = 0.24, bx = x + rnd(-10, 10) * k, by = y + R * 1.25;
      return (q, T) => {
        const t = T - t0;
        if (t < 0 && t > -rise && o.rise !== 0) {   // 先有一点火星窜上去
          const g0 = (v) => { const u = Math.max(0, Math.min(1, v)), m = 1 - (1 - u) * (1 - u); return [bx + (x - bx) * m + Math.sin(u * 14) * 1.2 * k, by + (y - by) * m]; }, u = 1 + t / rise, pts = [0.34, 0.24, 0.14, 0.06, 0].map((d) => g0(u - d));
          seg(q, pts, 2.6 * k, CREAM, 2); seg(q, pts, 2.6 * k, '#f0a02c', 0); return;
        }
        if (t < 0 || t > o.life * 1.1 + 0.2) return;
        if (t < 0.11) star4(q, x, y, R * (0.2 + t * 4), '#fff3b8');
        const list = [];
        P.forEach((p) => {
          const f = t / p.life; if (f >= 1.12) return;
          if (f >= 1) { if (o.star) star4(q, ...pos(p, p.life), p.w * 2.1 * (1.12 - f) / 0.12, o.cols[2]); return; }
          if (f > 0.62 && Math.sin(t * p.fq + p.ph) < -0.25) return;   // 快灭的时候一闪一闪
          const w = p.w * (f < 0.5 ? 1 : 1 - (f - 0.5) * 1.1), tl = o.tail * (f < 0.5 ? 1 : 1 - (f - 0.5) * 1.2), pts = [1, 0.72, 0.46, 0.22, 0].map((d) => pos(p, Math.max(0, t - tl * d)));
          list.push([pts, w, f < 0.1 ? o.cols[0] : f < 0.66 ? p.col : o.cols[2]]);
        });
        list.forEach(([pts, w]) => seg(q, pts, w, CREAM, 2.2)); list.forEach(([pts, w, col]) => seg(q, pts, w, col, 0));
      };
    }
    /* 压轴那朵：火星从中间冲出去，正好停成一只猪头（大耳朵、猪鼻子）框住头像，亮一会儿，再一起往下坠、灭掉 */
    function pigShell(t0, c, k) {
      const S = c.r * 2 * 1.9 / 120, X = (u) => c.x + (u - 60) * S, Y = (v) => c.y - 6 * S + (v - 60) * S, G = [], put = (u, v, col, w) => G.push({ x: X(u + rnd(-0.9, 0.9)), y: Y(v + rnd(-0.9, 0.9)), col, w: w * k * rnd(0.8, 1.15), dl: rnd(0, 0.07), ph: rnd(0, 6), fq: rnd(9, 15), end: rnd(1.42, 1.8), dr: rnd(0.7, 1.2) });
      const pink = ['#e8557a', '#f07f9b', '#e8557a', '#f4a3b6'], gold = ['#f0a02c', '#e88a1e'], x0 = c.x, y0 = c.y - c.r * 0.2;
      for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2; put(60 + Math.cos(an) * 41, 66 + Math.sin(an) * 40, pink[i % 4], 3.5); }
      [-1, 1].forEach((m) => [[15, -42], [16.5, -48], [20, -54], [25.5, -58], [32, -59], [38.5, -57], [43, -52], [44.5, -45.5], [43.5, -38.5], [40, -32]].forEach(([u, v], i) => put(60 + m * u, 66 + v, gold[i % 2], 3.5)));
      for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2; put(60 + Math.cos(an) * 14, 84 + Math.sin(an) * 9.6, '#e8557a', 3.1); }
      [54.6, 65.4].forEach((u) => [81.4, 84, 86.6].forEach((v) => put(u, v, '#b8385a', 3.3)));
      const pos = (p, t) => {
        const f = Math.max(0, Math.min(1, (t - p.dl) / 0.42)), e = 1 - Math.pow(1 - f, 3.4), s = 1 + 0.07 * Math.sin(Math.min(1, f) * Math.PI), d = Math.max(0, t - 1.12);
        return [x0 + (p.x - x0) * e * s, y0 + (p.y - y0) * e * s + p.dr * c.r * 2.6 * d * d];
      };
      return (q, T) => {
        const t = T - t0; if (t < 0 || t > 1.85) return;
        if (t < 0.12) star4(q, x0, y0, c.r * (0.5 + t * 9), '#fff3b8');
        const list = [];
        G.forEach((p) => {
          if (t > p.end || (t > 1.2 && Math.sin(t * 34 + p.ph) < -0.2)) return;
          const tl = t < 0.5 ? 0.13 : t > 1.12 ? 0.09 : 0.001, w = p.w * (t > 1.12 ? Math.max(0.35, 1 - (t - 1.12) * 1.1) : t < 0.5 ? 1 : 1 + 0.28 * Math.sin(t * p.fq + p.ph)), pts = [1, 0.6, 0.28, 0].map((d) => pos(p, Math.max(0, t - tl * d)));
          list.push([pts, w, t < 0.12 ? '#f7c33c' : p.col]);
        });
        list.forEach(([pts, w]) => seg(q, pts, w, CREAM, 2.4)); list.forEach(([pts, w, col]) => seg(q, pts, w, col, 0));
      };
    }
    // 三种花：金菊（长尾巴往下垂）、粉牡丹（圆圆一团，颜色两层）、青柳（稀、坠得远、灭之前闪小星）
    const MUM = { n: 44, cols: ['#fff0b0', ['#eda11d', '#f3b52f', '#e88a1e'], '#d9731c'], drop: 0.62, tail: 0.17, life: 1.25, w: 2.7 };
    const PEONY = { n: 40, cols: ['#ffe9c4', ['#e8456e', '#f0708f', '#e8456e', '#f7b23c'], '#c93a63'], drop: 0.46, tail: 0.075, life: 1.05, w: 3.2 };
    const WILLOW = { n: 30, cols: ['#fff3c4', ['#1f8f88', '#2f9fc0', '#3aa98f'], '#237f9c'], drop: 0.78, tail: 0.2, life: 1.35, w: 2.6, star: 1 };
    function trail(p0, p1, ms, k) {   // 升空拖的火星
      for (let i = 0; i < 9; i++) later(ms * i / 9, () => { const t = i / 9, x = p0.x + (p1.x - p0.x) * t, y = p0.y + (p1.y - p0.y) * t; particles(x, y, 2, ['#f8d35e', '#f5a623'], { dist: [2, 10], size: [3, 5], grav: 12, dur: 420 }, k); });
    }
    function fireIn(x) {
      const { c, k, av, a } = x, R = c.r * 2.45, W = Math.max(30, c.r * 2 * 0.95), top = (y, r) => Math.max(r * 0.86 + 4, y);
      const p1 = { x: c.x, y: top(c.y - c.r * 1.5, R) }, an = Math.atan2(p1.y - a.y, p1.x - a.x) * 180 / Math.PI + 90, el = box(spr(rocket()), W, W, 'gz-sp-flyer');
      trail(a, p1, FLY, k);
      el.animate([{ transform: at(a.x, a.y, W, W, ' rotate(' + N(an) + 'deg) scale(.6)') }, { transform: at(p1.x, p1.y, W, W, ' rotate(' + N(an) + 'deg) scale(.9)') }], { duration: FLY, easing: 'cubic-bezier(.5,0,.8,.7)', fill: 'forwards' }).finished.then(() => {
        el.remove();
        const r2 = R * 0.8, r3 = R * 0.9, m = c.x < innerWidth / 2 ? 1 : -1, lx = Math.max(r2 * 0.75, Math.min(innerWidth - r2 * 0.75, c.x - m * c.r * 2.3));   // 贴着屏幕边那朵往里、往上挪
        const show = [shell(0, p1.x, p1.y, R, k, Object.assign({ rise: 0 }, MUM)), shell(0.48, lx, top(c.y - c.r * (lx !== c.x - m * c.r * 2.3 ? 2.6 : 0.5), r2), r2, k, PEONY), shell(0.9, c.x + m * c.r * 2, top(c.y - c.r * 1.1, r3), r3, k, WILLOW), pigShell(1.65, c, k)];
        const hw = c.r * 2.3 + R * 1.4, T = Math.max(-40, c.y - c.r * 1.5 - R * 1.5);
        sky(c.x - hw, T, hw * 2, c.y + c.r * 4 - T, 3560, (q, t) => show.forEach((f) => f(q, t)));
        pose(av, [[0], [0.03, 'translateY(2px) scale(1.04,.95)'], [0.08], [0.14, 'rotate(' + -7 * m + 'deg)'], [0.26, 'rotate(' + -7 * m + 'deg)'], [0.32, 'rotate(' + 7 * m + 'deg)'], [0.42, 'rotate(' + 6 * m + 'deg)'], [0.47], [0.5, 'scale(1.1)'], [0.56], [0.68, 'translateY(-6px) scale(1.04)'], [0.73, 'translateY(1px) scale(1.03,.97)'], [0.77], [1]], 3500);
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
        later(D * 0.32, () => { const R = c.r * 2.2, y = Math.max(R * 0.8, Math.min(c.y - c.r, R * 1.05)), f = shell(0, c.x, y, R, k, Object.assign({}, MUM, { rise: 0, cols: ['#fff0b0', ['#eda11d', '#e8456e', '#2f8fc0'], '#d9731c'] })); sky(c.x - R * 1.6, y - R * 1.6, R * 3.2, R * 4, 1500, f); });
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

    /* 六、加冕 */
    const CROWN = spr(crown(), CROWN_VB), TILT = -7;
    // 皇冠飞过来，停在头顶上，落下去戴好；从 land 起跟着头像走（F = 头像自己的动作）
    function crownOn(x, D, F, land, t9, then) {
      const { c, av, a, k } = x, w = Math.max(30, c.r * 1.62), hh = w * 53 / 64, dx = -c.r * 0.1, dy = -c.r * 0.62 - hh * 0.3, top = Math.max(hh / 2 + 6, c.y + dy - c.r * 1.25);
      const wrap = '<div style="width:100%;height:100%;transform:rotate(' + TILT + 'deg)">' + CROWN + '</div>';
      toss(wrap, a, { x: c.x + dx, y: top }, w, hh, { r0: -340, r1: 0, lift: 70 }, (el) => {
        const f = (yy, r, s) => at(c.x + dx, yy, w, hh, ' rotate(' + (r || 0) + 'deg) scale(' + (s || 1) + ')');
        settle(el, [kf(f(top, 0, 1.06), 0), kf(f(top - 3 * k, 5, 1.12), land * 0.55, { easing: 'cubic-bezier(.6,0,.9,.5)' }), kf(f(c.y + dy), land), kf(f(c.y + dy), land + 0.001, { opacity: 0 }), kf(f(c.y + dy), 1, { opacity: 0 })], { duration: D });
        stick.c = c; pose(av, F, D); stick(wrap, w, hh, dx, dy, F, D, land, t9, 0.05);
        later(D * land, () => { puff(c.x - c.r * 0.5, c.y + c.r, -1, k * 0.8); puff(c.x + c.r * 0.5, c.y + c.r, 1, k * 0.8); });
        then();
      });
    }
    // 肩上披的（红袍 / 花边领）：从脖子底下「唰」地展开
    function wear(x, svg, u, F, D, t0, t9) {
      const { c } = x, s = c.r / 32 * u, e = stick(svg, 96 * s, 52 * s, 0, 28 * s, F, D, t0, t9, 0.05), i = e.firstElementChild; i.style.transformOrigin = '50% 0';
      i.animate([{ transform: 'scale(.3,.15)' }, { transform: 'scale(1.1,1.16)', offset: 0.45 }, { transform: 'scale(.97,.95)', offset: 0.72 }, { transform: 'none' }], { duration: 420, delay: D * t0, easing: 'ease-out', fill: 'backwards' });
    }
    function crownIn(x) {   // 皇冠落到头上，红袍一披，挺起胸，左右点点头
      const { c, k } = x, D = 3700, big = 'translateY(-3px) scale(1.09)', nod = (r) => 'translateY(-4px) rotate(' + r + 'deg) scale(1.09)';
      const F = [[0], [0.15], [0.175, 'translateY(3px) scale(1.12,.84)'], [0.21, 'translateY(-4px) scale(.96,1.07)'], [0.245], [0.28], [0.32, 'translateY(2px) scale(1.04,.94)'], [0.37, 'translateY(-6px) scale(1.16)'], [0.42, big], [0.47, big], [0.54, nod(-10)], [0.59, nod(-10)], [0.67, nod(10)], [0.72, nod(10)], [0.78, big], [0.88, big], [0.94], [1]];
      crownOn(x, D, F, 0.15, 0.89, () => {
        wear(x, spr(ROBE, '0 0 96 52'), 0.9, F, D, 0.28, 0.89);
        later(D * 0.36, () => { particles(c.x, c.y - c.r * 0.6, 12, ['#f6bd3a', '#ffdf7a', '#d9402f'], { spread: [200, 340], dist: [34, 62], size: [4, 7], grav: 40, dur: 900 }, k); });
      });
      h.sfx('pcrown', FLY);
    }
    function crownX(x) {   // 刚挺起胸得意，「砰」：皇冠变小丑帽、红袍变花边领、多了个红鼻子，甩半天才甩掉
      const { c, k } = x, D = 4700, POP = 0.4, OFF = 0.86, big = 'translateY(-4px) rotate(-7deg) scale(1.12)';
      const F = [[0], [0.12], [0.14, 'translateY(3px) scale(1.12,.84)'], [0.17, 'translateY(-4px) scale(.96,1.07)'], [0.2], [0.23, 'translateY(2px) scale(1.04,.94)'], [0.27, 'translateY(-6px) scale(1.18)'], [0.31, big], [0.385, big, 'ease-in'], [POP, 'scale(1.3,.7)'], [0.43, 'translateY(-9px) scale(.88,1.18)'], [0.46, 'translateY(1px) scale(1.07,.93)'], [0.49], [0.6],
        [0.63, 'rotate(-15deg)'], [0.67, 'rotate(15deg)'], [0.71, 'rotate(-15deg)'], [0.75, 'rotate(15deg)'], [0.785, 'rotate(-9deg)'], [0.81], [0.835, 'translateY(2px) scale(1.12,.86)'], [OFF, 'translateY(-6px) scale(.95,1.08)'], [0.89, 'translateY(1px) scale(1.04,.96)'], [0.92], [1]];
      crownOn(x, D, F, 0.12, POP - 0.002, () => {
        wear(x, spr(ROBE, '0 0 96 52'), 0.9, F, D, 0.21, POP - 0.002);
        const w = c.r * 1.86, hh = w * 60 / 82, j = stick(spr(JESTER, '-5 -5 82 65'), w, hh, 0, -c.r * 0.62 - hh * 0.32, F, D, POP, OFF).firstElementChild; j.style.transformOrigin = '50% 100%';
        j.animate([{ transform: 'scale(.7,.2)' }, { transform: 'scale(.86,1.35)', offset: 0.3 }, { transform: 'scale(1.12,.84)', offset: 0.55 }, { transform: 'scale(.96,1.06)', offset: 0.78 }, { transform: 'none' }], { duration: 520, delay: D * POP, easing: 'ease-out', fill: 'backwards' });
        wear(x, spr(RUFF, '0 0 96 52'), 0.92, F, D, POP, OFF);
        stick(raw(circ(16, 16, 14, '#e0483c', ' stroke="#9d2c26" stroke-width="2.4"') + stk('M9 13.4C10 10.4 12 9 14.4 8.6', '#ffb3a8', 3), '0 0 32 32'), c.r * 0.56, c.r * 0.56, 0, c.r * 0.26, F, D, POP, OFF);
        later(D * (POP - 0.005), () => { burst(c.x, c.y - c.r * 0.5, 62 * k); particles(c.x, c.y - c.r * 0.6, 14, ['#d9483f', '#ffd35c', '#3f8f9a'], { dist: [34, 62], size: [5, 8], grav: 26, dur: 700 }, k); });
        later(D * 0.52, () => drips(c.x, c.y - c.r * 0.5, '#a9d8f2', k * 0.8));
        later(D * OFF, () => particles(c.x, c.y, 16, ['#d9483f', '#ffd35c', '#3f8f9a', '#fffaf0'], { dist: [30, 58], size: [5, 9], grav: 26, dur: 620 }, k));
      });
      h.sfx('pcrownx', FLY);
    }

    const RUN = { tea: teaIn, teax: teaX, pinch: pinchIn, pinchx: pinchX, ufo: ufoIn, ufox: ufoX, fire: fireIn, firex: fireX, koi: koiIn, koix: koiX, crown: crownIn, crownx: crownX };
    /* a = 谁扔的头像中心、c = 挨的人的头像 { x, y, r }、av = 他的头像元素、bot = 是不是机器人。返回动画多长（给机器人的回应往后排） */
    function play(prop, o) {
      const c = o.c, kind = prop + (o.bot ? 'x' : ''), max = o.big || 1.1;
      RUN[kind]({ a: o.a, c, av: o.av, bot: o.bot, k: Math.max(0.75, Math.min(max, c.r / 26)), d2: c.x > innerWidth / 2 ? -1 : 1 });
      return Math.max(0, CD_LEN[kind][0] - FLY - 1000);   // 机器人等自己这一出演完了再回话
    }
    return { play };
  }

  root.GongzhuEmoX = { KEYS, NAMES, REPLY, CD_LEN, DRAW, DRAWX, create, __art: { tea, hand, ufo, crown, ROBE, JESTER, RUFF, HEART, rocket, koi, koiGold, SOOT, UMB, GATE, WAVE } };
})(window);
