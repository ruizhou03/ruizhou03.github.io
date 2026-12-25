/* 拱猪 · 商店里卖的互动（2026-12-24 用户：互动能不能有花猪币买的、会员才有的）—— 12-24 用户点头上线，?gzemx=0 整个关掉（面板和商店回原样，只管当前标签页）。要排在 gongzhu-social.js 前面
 *
 * 原来免费的那些（献花、泼水、鸡蛋、锤子、送猪、送羊……）一样都不动。对真人、对机器人是两套（SETS），有几样两边都有，买一次两边都能用：
 *   对真人（每样都有一句明确的话）
 *     奶茶（请你喝）  捏脸（好可爱）  飞碟（小猪来偷心 = 喜欢你）  烟花（庆祝，最后一朵是猪头）  锦鲤（好运，跃过龙门）  滑板（戴墨镜耍个翻板 = 太酷了）
 *   对机器人（闹腾）
 *     拔电源（黑屏再插回去）  捏脸（拉到直哆嗦弹回来）  飞碟（抓进去变成猪）  烟花（塞进礼花筒打上天）  滑板（摔个四脚朝天 = 翻车）
 * 12-24 用户否掉的，别再提回来：蛋糕（像生日限定）、阵雨（太复杂）、舞狮（不好）、招财猫、加冕（太土）、猫爪（真人摸头、推机器人下桌两套都不好）；对机器人的奶茶（不好看）、锦鲤（不好）、绑火箭打伞飘回来的烟花。
 * 口味：先想清楚这一样在说哪句话；一样东西一个动作，直接和头像互动；别带节日味、别金光闪闪。
 * 本文件只管画和动画：gongzhu-social.js 把 create(h) 要来（h = 它那些小零件），扔的时候叫 play()。
 * 目录和价钱在 gongzhu-shop-pv.js 的 CAT.emo。改了动画时长要跟着改 CD_LEN（从扔出去到画面干净，毫秒） */
(function (root) {
  'use strict';
  let off = /[?&]gzemx=0/.test(root.location.search);
  try { if (/[?&]gzemx=/.test(root.location.search)) sessionStorage.setItem('gzemx.pv', off ? '0' : ''); off = sessionStorage.getItem('gzemx.pv') === '0'; } catch (_) { /* 存不了就只看网址 */ }
  if (off) return;
  const SETS = { me: ['tea', 'pinch', 'skate', 'fire', 'koi', 'ufo'], bot: ['plug', 'pinch', 'skate', 'fire', 'ufo'] };   // 便宜的在前，会员专属的放最后（价钱在 gongzhu-shop-pv.js）
  const KEYS = [...new Set(SETS.me.concat(SETS.bot))];
  /* 合成一套（2026-12-25 用户：不要分两类；任何一个动作对真人、对机器人都能做，对真人温和一些；位置和顺序对谁都一样）。
   * 预览 ?gzall=b：面板一页放下 ALL 这 15 样，商店去掉「对真人 / 对机器人」切换。联机要等服务器放行，先只在单机 */
  const ONE = /[?&]gzall=b/.test(root.location.search);
  const ALL = ['flower', 'clap', 'rooster', 'water', 'egg', 'hammer', 'pig', 'sheep', 'tea', 'plug', 'pinch', 'skate', 'fire', 'koi', 'ufo'];
  const SHELF = ['tea', 'plug', 'pinch', 'skate', 'fire', 'koi', 'ufo'];   // 商店架子上的顺序，和面板后七样一样
  const ALT = { egg: ['eggh', ''], hammer: ['hammerh', ''], rooster: ['', 'roosterx'], clap: ['', 'clapx'] };   // 原来免费的那几样，缺的那半边在这个文件里：[对真人, 对机器人]
  const NAMES = { tea: '奶茶', pinch: '捏脸', ufo: '飞碟', fire: '烟花', koi: '锦鲤', skate: '滑板', plug: /[?&]gzall=b/.test(root.location.search) ? '电源' : '拔电源' };   // 合成一套以后对真人是充电，名字改中性的
  const REPLY = {   // 机器人挨了以后的回话；联机由服务器回，同一张表在 zircon-urge api/gongzhu.js 的 FX_REPLY
    tea: ['谢谢你的奶茶'], pinch: ['快松手！'], skate: ['这次不算'], fire: ['我的脸在天上'], koi: ['沾沾好运'], ufo: ['刚才发生了什么'], plug: ['我刚才断电了？'],
  };
  const CD_LEN = {   // 2026-12-24 实测，几个座位、屏幕大小都一样；对机器人的那几个改了，服务器的 FX_BOT_WAIT 也要跟着改
    tea: [4850], pinch: [4400], pinchx: [4250], ufo: [5200], ufox: [5200], fire: [4250], firex: [5450], koi: [4350],
    skate: [4600], skatex: [5200], plugx: [5000], plug: [4800], teax: [4850], koix: [4350], eggh: [3550], hammerh: [3050], roosterx: [5000], clapx: [3700],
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
  // 吸管一直插到杯底（12-24 用户：杯子是透明的，杯里没有吸管，奶茶怎么吸上来的？）：奶茶是半透的，泡着的那截隔着奶茶看得见，喝下去就露出来。inX = 杯里那截在高 y 处的 x，和杯盖外面那截在一条线上；d = 吸管歪向哪边
  const CUP = 'M17.4 23h29.2l-3.3 31.6a3.6 3.6 0 0 1-3.6 3.2H24.3a3.6 3.6 0 0 1-3.6-3.2Z', PEARLS = [[24.6, 54], [30, 54.6], [35.6, 54.4], [40.2, 53.4], [27.4, 49.6], [33, 50], [38.4, 49.4]], TIP = 54.6, inX = (d, y) => 32 + d * (4.6 - 0.2727 * (y - 19.4));
  function tea(o) {
    const id = 'gzxT' + (++uid), mad = o && o.mad, d = (o && o.d) || 1, line = 'M' + inX(d, 20).toFixed(2) + ' 20L' + inX(d, TIP).toFixed(2) + ' ' + TIP, dip = (c, w) => pth(line, 'none', ' stroke="' + c + '" stroke-width="' + w + '"');
    const pearl = PEARLS.map(([x, y]) => g('gzx-p', circ(x, y, 2.5, '#4b2a1e') + circ(x - 0.8, y - 0.9, 0.6, '#8a5a44'))).join('');
    return '<defs><clipPath id="' + id + '"><path d="' + CUP + '"/></clipPath></defs>' +
      (o && o.straw === 0 ? '' : g('gzx-straw', stk('M35.4 24 40.6 4.6', '#c93f38', 5.4) + stk('M35.4 24 40.6 4.6', '#e8736a', 1.6))) +
      pth(CUP, '#fbeeda') + '<g clip-path="url(#' + id + ')">' + dip('#c93f38', 5.4) + dip('#e8736a', 1.6) + g('gzx-liq', pth('M14 28.5q9 3 18 0t18 0V62H14Z', '#c97f3d', ' opacity=".7"')) + pearl + '</g>' +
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
  // 滑板、墨镜
  const GL = '#b57a1c', gl = ' stroke="' + GL + '" stroke-width="1.8" stroke-linejoin="round"';
  const board = () => pth('M4 4.6C8 4.4 9.6 9.4 16 9.4H64C70.4 9.4 72 4.4 76 4.6', 'none', ' stroke="#22564f" stroke-width="7.4" stroke-linecap="round" stroke-linejoin="round"') + pth('M4 4.6C8 4.4 9.6 9.4 16 9.4H64C70.4 9.4 72 4.4 76 4.6', 'none', ' stroke="#3fa08f" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"') +
    stk('M30 9.4H50', '#ffd35c', 4.6, ' stroke-linecap="butt"') + stk('M36 9.4H44', '#e8604c', 4.6, ' stroke-linecap="butt"') +
    [18, 62].map((x) => pth('M' + (x - 4) + ' 13H' + (x + 4) + 'L' + (x + 2) + ' 17H' + (x - 2) + 'Z', '#8d8478') + circ(x, 18.6, 4.6, '#e8604c', ' stroke="#9d2c26" stroke-width="1.4"') + circ(x, 18.6, 1.6, '#fff4df')).join('');
  const SHADES = pth('M2 4.4H62L61 9.6C60.6 18 56 23 48.4 23 40.4 23 36.6 18 35.4 11.4 34.6 8.8 29.4 8.8 28.6 11.4 27.4 18 23.6 23 15.6 23 8 23 3.4 18 3 9.6Z', INK, ' stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"') +
    pth('M7.4 9H26C25.4 15.6 21.6 19.4 15.8 19.4 10 19.4 7.4 15 7.4 9Z', '#3b4a5a') + pth('M38 9H56.6C56.6 15 54 19.4 48.2 19.4 42.4 19.4 38.6 15.6 38 9Z', '#3b4a5a') + g('gzx-gl', stk('M12.6 16.6 18.6 10.4M17.4 17.4 22.4 12.2M43.6 16.6 49.6 10.4M48.4 17.4 53.4 12.2', '#dfeaf2', 2.2));
  const skateIcon = () => '<g transform="translate(9.4 9) scale(.7)">' + SHADES + '</g><g transform="translate(33 43) rotate(-14) scale(.74) translate(-40 -12)">' + board() + '</g>';
  const CL = '#5d554c';
  // 拔电源：插线板、插头
  const STRIP = rect(2, 6, 44, 17, 5, '#fffaf1', ' stroke="' + CL + '" stroke-width="1.8"') + circ(38, 14.6, 3, '#e8604c') + rect(8, 9.6, 20, 9.6, 3, '#e6dccb') + rect(12.4, 11.6, 3, 5.4, 1, CL) + rect(20.6, 11.6, 3, 5.4, 1, CL);
  const PLUG = rect(5.4, 22, 3, 9, 1, '#b9b2a6', ' stroke="' + CL + '" stroke-width="1"') + rect(13.6, 22, 3, 9, 1, '#b9b2a6', ' stroke="' + CL + '" stroke-width="1"') + pth('M8.4 2.4H13.6V7H8.4Z', '#22313f') + pth('M5.4 6.4H16.6Q20 6.8 20 10.4V20Q20 23.6 16.6 23.6H5.4Q2 23.6 2 20V10.4Q2 6.8 5.4 6.4Z', '#3b4f63', ' stroke="#22313f" stroke-width="1.6"') + stk('M6.4 11.4V17', '#8fa6bb', 2);
  const plugIcon = () => '<g transform="translate(6 38) scale(1.06)">' + STRIP + '</g>' + stk('M31 11.6C31 1.6 45 3 50 8.6S56 24 60 26', '#22313f', 4.4) + '<g transform="translate(16.6 9) scale(1.02)">' + PLUG + '</g>' + pth('M42 27.4 50 24.6 47.4 31 53.4 32.4 43 41.6 45.4 34.4 40.2 33.2Z', '#ffd35c', gl);
  // 礼花筒：圆筒口看得见里头。TUBE = 整个筒（垫在头像后面），TUBE_F = 前半边筒口 + 筒身（盖在头像前面），两张对得严丝合缝，头像夹在中间才像真的在筒里（12-24 用户：原来只有一张前脸，「像是一层皮」）
  const TUBE_F = pth('M6 13V67.5A26 7.6 0 0 0 58 67.5V13A26 7.6 0 0 1 6 13Z', '#dc4433') + [35, 53].map((y) => pth('M6 ' + y + 'Q34 ' + (y + 6) + ' 58 ' + (y - 13) + 'V' + (y - 4.4) + 'Q34 ' + (y + 14.6) + ' 6 ' + (y + 8.6) + 'Z', '#fff0d6')).join('') + pth('M6 61A26 7.6 0 0 0 58 61V67.5A26 7.6 0 0 1 6 67.5Z', '#ffd35c', gl) +
    pth('M4.4 12V17.6A27.6 8.2 0 0 0 59.6 17.6V12A27.6 8.2 0 0 1 4.4 12Z', '#f6c246', gl) + pth('M4.4 12A27.6 8.2 0 0 0 59.6 12H55.6A23.6 5.8 0 0 1 8.4 12Z', '#ffe08a') + pth('M46.5 19.4V73.8A26 7.6 0 0 0 58 67.5V18.6Q59.6 18 59.6 17.6V12.4A27.6 8.2 0 0 1 46.5 19.1Z', '#5a1c10', ' opacity=".16"') + pth('M6 18.6V67.5A26 7.6 0 0 0 58 67.5V18.6', 'none', ' stroke="#9d2c26" stroke-width="1.6" stroke-linejoin="round"');
  const TUBE = ell(32, 12, 27.6, 8.2, '#ffe08a', gl) + ell(32, 12, 23.6, 5.8, '#4a1714') + pth('M8.4 12A23.6 5.8 0 0 1 55.6 12Q55 9.6 32 9.6T8.4 12Z', '#8c3029') + TUBE_F;
  const DRAW = { tea: () => tea(), pinch: pinchIcon, ufo: ufoIcon, fire: fireIcon, koi: () => '<g transform="rotate(-24 32 32)">' + koi() + '</g>', skate: skateIcon, plug: plugIcon };
  const DRAWX = {};   // 机器人面板里想换个样子的放这里（kind → 画法），现在没有

  /* ───── 动画里才用的图 ───── */
  // 会动的那只外面套一圈奶白描边（同送猪：腿、嘴在动，「整幅再画一遍」的描边跟不上）
  // under / over = 垫在底下、压在上头、不描边的（奶茶那根会伸长的吸管）
  const spr = (body, vb, cls, under, over) => { const id = 'gzxO' + (++uid);
    return '<svg class="gzp gzx" viewBox="' + (vb || '0 0 64 64') + '" overflow="visible" aria-hidden="true"><defs><filter id="' + id + '" x="-30%" y="-30%" width="160%" height="160%">' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feFlood flood-color="' + CREAM + '"/><feComposite in2="d" operator="in" result="o"/>' +
      '<feOffset in="d" dy="1.6" result="sd"/><feFlood flood-color="#5a4632" flood-opacity=".2"/><feComposite in2="sd" operator="in" result="s"/>' +
      '<feMerge><feMergeNode in="s"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' + (under || '') + '<g class="' + (cls || '') + '" filter="url(#' + id + ')">' + body + '</g>' + (over || '') + '</svg>'; };
  const raw = (body, vb) => '<svg viewBox="' + (vb || '0 0 64 64') + '" width="100%" height="100%" overflow="visible" aria-hidden="true">' + body + '</svg>';
  // 熏黑的脸
  const SOOT = raw(circ(32, 32, 31.6, '#2e2925', ' opacity=".84"') + pth('M8 24q8 5 15 0M42 48q7 4 13-2', 'none', ' stroke="#4a433c" stroke-width="3" stroke-linecap="round"') + '<g class="gzx-eyes">' + circ(23, 33.5, 6, '#fff') + circ(41, 33.5, 6, '#fff') + circ(24, 34.1, 2.7, INK) + circ(40, 34.1, 2.7, INK) + '</g>' + ell(32, 47.5, 3, 3.6, '#120f0d'));
  /* 每个头像的脸长在哪（64 格的头像坐标）：[脸正中 x, 眼睛 y, 腮红 y, 腮红离正中多远, 嘴 y, 贴片放多大, 嘴 x（不写就在正中）]。墨镜、腮红、吸管照这个对（12-24 用户：贴在脸上的东西位置要恰到好处）。
   * 机器人全是同一张脸，不用一个个写（12-25 头像整体往下挪了 3.5 格，FACE.bot、PIGMASK、SOOT 一起挪了，再挪要一起改）；新加头像要在这里补一行 */
  const FACE = { bot: [32, 33.5, 41.5, 12, 44.5, 1], cat: [32, 36, 42.3, 13.7, 43, 1], dog: [32, 35, 43.6, 13, 43, 1], rabbit: [32, 38.4, 44.8, 12.2, 46, 1], panda: [32, 36, 46, 13.2, 47, 1], fox: [32, 33, 40, 14, 47, 1], bear: [32, 35, 44, 14, 43.5, 1], owl: [32, 34, 43, 11, 43, 1], frog: [32, 24.4, 39, 15.6, 42, 1.1],
    chick: [32, 34, 41, 12.6, 41, 1], cactus: [32, 31, 35.4, 6.4, 36.5, 0.56], sunflower: [32, 28, 31.4, 6.2, 32, 0.52], mushroom: [32, 44, 47.8, 7.6, 49, 0.58], blossom: [32, 31, 37, 9, 38, 0.8], smile: [32, 29, 37, 13.4, 39, 1], wink: [32, 29, 37, 13.4, 40, 1], cool: [32, 29.6, 40, 13.4, 45, 1], cloud: [32, 35, 39.6, 11.8, 41, 0.9], moon: [19.6, 33, 37, 0, 40, 0.62, 27], guest: [32, 33, 40, 13.7, 46.6, 1] };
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
.gz-social-pop.is-one .gz-sp-props { grid-template-columns: repeat(5, 53px); gap: 1px; } .gz-social-pop.is-one .gz-sp-props .gz-sp-ic { width: 42px; height: 42px; } .gz-social-pop.is-one .gz-sp-lk { top: 1px; right: 2px; width: 15px; height: 15px; } .gz-social-pop.is-one .gz-sp-lk svg { width: 15px; height: 15px; } .gz-social-pop.is-one .gz-sp-lk.is-vip svg { width: 10px; height: 10px; }
@media (max-width: 340px) { .gz-social-pop.is-one .gz-sp-props { grid-template-columns: repeat(5, 49px); } }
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
.gzdy .art .gzsh-dav .gzsh-face { inset: 4px; background: #fffdf8; box-shadow: 0 0 0 2.5px #fffdf8, 0 0 0 4px rgba(29, 27, 24, .5), 0 8px 14px rgba(60, 40, 20, .16); transition: opacity .22s; } .gzsh-shop:not([data-who="bot"]) .gzsh-dav .bot, .gzsh-shop[data-who="bot"] .gzsh-dav .me { opacity: 0; }
.gzsh-dwho { position: absolute; top: 10px; left: 0; transform: translateX(-50%); display: flex; padding: 2px; border-radius: 15px; background: rgba(255, 253, 248, .86); box-shadow: 0 0 0 1.2px rgba(29, 27, 24, .22); }
.gzsh-dwho button { height: 26px; padding: 0 12px; border: 0; border-radius: 13px; background: none; color: #6a6358; font: inherit; font-size: 13px; font-weight: 700; white-space: nowrap; cursor: pointer; }
.gzsh-shop:not([data-who="bot"]) .gzsh-dwho [data-who="me"], .gzsh-shop[data-who="bot"] .gzsh-dwho [data-who="bot"] { background: #1d1b18; color: #fffdf8; }
.gzsh-dpos { position: absolute; left: 0; bottom: 62px; width: 0; height: 0; z-index: 2; } .gzdy.is-lay .gzsh-dpos .gzsh-dav { bottom: -38px; } .gzdy .art .gzsh-dpos .gzsh-dav .gzsh-face { opacity: 1; }
.gzsh-shop:not([data-who="bot"]) .gzsh-dpos[data-who="bot"], .gzsh-shop[data-who="bot"] .gzsh-dpos[data-who="me"] { transform: translate(104px, -20px) scale(.62); z-index: 1; }
.gzsh-shop.is-day.is-lay.is-one .gzsh-g-emo { grid-template-columns: repeat(4, 1fr); --it: 58px; }
@media (max-width: 600px) { .gzdy.is-shop.is-lay .art.is-emo { left: 50%; } }
.gzmp.gzvc.gzvc .gzvc-looks.is-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 20px; }`;
  if (typeof document !== 'undefined') { const st = document.createElement('style'); st.textContent = STYLE + STYLE_UI; document.head.appendChild(st); }

  /* ───── 动画 ───── */
  function create(h) {
    const { mk, at, done, later, rnd, particles, hearts, shake, glow, steam, drips, settle, burst, squash, dizzy, bump, puff, arcs, sparks, draw } = h;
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
    /* 吸管从头到尾是同一根（12-24 用户：原来飞过来是直的，落地一换图就没了、又长出一根弯的，「状态有突变」）。
     * 画在杯子那张图里，跟着杯子动；弯多少都由四个控制点定，u = 0 直直插着、1 弯到嘴边，中间一路连过去。坐标是杯子的 64 格 */
    const SW = 5.4, strawD = (p) => 'M' + p[0].map(N).join(' ') + 'C' + p.slice(1).map((q) => q.map(N).join(' ')).join(' '), strawAt = (d) => { const a = [32 + d * 4.6, 19.4], b = [32 + d * 8.8, 4]; return [0, 1 / 3, 2 / 3, 1].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); };
    const strawPic = (d) => { const p = ' class="gzx-st" d="' + strawD(strawAt(d)) + '" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="'; return ['<path' + p + CREAM + '" stroke-width="' + (SW + 4.4) + '"/>', '<path' + p + '#c93f38" stroke-width="' + SW + '"/><path' + p + '#e8736a" stroke-width="1.6"/>']; };
    function pearls(pt, n, s, dur, gap) {   // 珍珠顺着吸管一颗颗过去
      for (let i = 0; i < n; i++) {
        const p = mk('gz-sp-dot'), f = [];
        p.style.width = p.style.height = N(s) + 'px'; p.style.background = '#4b2a1e'; p.style.boxShadow = 'inset ' + N(s * 0.18) + 'px ' + N(s * 0.18) + 'px 0 rgba(255,255,255,.28)';
        for (let j = 0; j <= 8; j++) { const t = j / 8, q = pt(t); f.push({ transform: at(q.x, q.y, s, s), opacity: j === 0 || j === 8 ? 0 : 1 }); }
        done(p.animate(f, { duration: dur, delay: i * gap, easing: 'linear', fill: 'both' }), p);
      }
    }
    function teaAt(x) {
      const { c, k } = x, W = CUPW(c.r) * (x.bot ? 1.12 : 1), d = side(c, W * 0.9);
      return { W, d, x: c.x - d * (c.r + W * (x.bot ? 0.46 : 0.3)), y: c.y + c.r * (x.bot ? 0.42 : 0.78) + 2 * k };
    }
    function teaIn(x) {
      const { c, k, av, a } = x, P = teaAt(x), W = P.W, D = 3500, sipT = [0.125, 0.295, 0.465], pic = strawPic(P.d);
      toss(spr(tea({ straw: 0, d: P.d }), '', '', pic[0], pic[1]), a, P, W, W, { r0: -20 * P.d, r1: 0 }, (el) => {
        const f = (y, sx, sy, r) => at(P.x, P.y + y, W, W, ' rotate(' + (r || 0) + 'deg) scale(' + sx + ',' + sy + ')');
        const run = settle(el, [kf(f(0, 1, 1), 0), kf(f(2, 1.14, 0.84), 0.014), kf(f(-3 * k, 0.95, 1.06), 0.048), kf(f(0, 1, 1), 0.08), ...sipT.flatMap((t) => [kf(f(0, 1, 1), t), kf(f(1, 0.95, 1.03), t + 0.06), kf(f(0, 1, 1), t + 0.12)]),
          kf(f(0, 1, 1), 0.7), kf(f(0, 1.1, 0.88), 0.725), kf(f(-12 * k, 0.96, 1.06, -8 * P.d), 0.767), kf(f(0, 1.08, 0.92), 0.81), kf(f(0, 1, 1), 0.85), kf(f(0, 1, 1), 0.93), kf(f(6 * k, 0.7, 0.7), 1, { opacity: 0 })], { duration: D });
        puff(P.x, P.y + W * 0.42, 0, k * 0.8);
        // 直的 → 往上抽长、弯过去、够到嘴边；喝完原路收回来
        const u0 = (v, o) => (v - o) / W * 64 + 32, m = [u0(c.f.x(c.f.ox) - P.d * c.r * 0.1, P.x), u0(c.f.y(c.f.my), P.y)], A = strawAt(P.d), top = Math.min(-2, m[1] - 14), B = [A[0], [A[0][0] + (m[0] - A[0][0]) * 0.08, top], [A[0][0] + (m[0] - A[0][0]) * 0.72, top], m];
        const seg3 = (u) => A.map((p, i) => [p[0] + (B[i][0] - p[0]) * u, p[1] + (B[i][1] - p[1]) * u - (i === 3 ? 15 : i === 2 ? 5 : 0) * Math.sin(Math.PI * u)]), ez = (t, a0, b0) => { const q = Math.max(0, Math.min(1, (t - a0) / (b0 - a0))); return q * q * (3 - 2 * q); };
        const st = el.querySelectorAll('.gzx-st'); let was = 0;
        const bend = () => { if (!el.isConnected) return; const t = (+run.currentTime || 0) / D, u = ez(t, 0.045, 0.135) - ez(t, 0.645, 0.71); if (u !== was) { const p = strawD(seg3(was = u)); st.forEach((n) => n.setAttribute('d', p)); } requestAnimationFrame(bend); };
        bend();
        const pt = (t) => { const v = 1 - t, q = (i) => v * v * v * B[0][i] + 3 * v * v * t * B[1][i] + 3 * v * t * t * B[2][i] + t * t * t * B[3][i]; return { x: P.x + (q(0) - 32) / 64 * W, y: P.y + (q(1) - 32) / 64 * W }; };
        part(el, '.gzx-liq', [0, sipT[0], sipT[0] + 0.12, sipT[1], sipT[1] + 0.12, sipT[2], sipT[2] + 0.12, 1].map((t, i) => ({ offset: t, transform: 'translateY(' + [0, 0, 9, 9, 18, 18, 31, 31][i] + 'px)' })), { duration: D });
        // 杯里的珍珠就是吸上去的那几颗：滚到吸管口 → 顺着杯里那截升到盖子底下 → 从盖子外面那截接着走。每口 2、2、3 颗，上面一层先走
        const ROLL = 90, UP = 130, OUT = 230, GAP = 80, tipX = inX(P.d, TIP), order = PEARLS.map(([px, py], i) => [i, Math.abs(px - tipX) + (py > 52 ? 99 : 0)]).sort((p, q) => p[1] - q[1]), cup = el.querySelectorAll('.gzx-p');
        order.forEach(([n], i) => {
          const sip = i < 2 ? 0 : i < 4 ? 1 : 2, [px, py] = PEARLS[n], mv = (x1, y1) => 'translate(' + N(x1 - px) + 'px,' + N(y1 - py) + 'px)', all = ROLL + UP;
          cup[n].animate([{ transform: 'none', easing: 'ease-in' }, { transform: mv(tipX, TIP - 1), offset: ROLL / all, easing: 'linear' }, { transform: mv(inX(P.d, 21.6), 21.6), opacity: 1, offset: 0.999 }, { transform: mv(inX(P.d, 21.6), 21.6), opacity: 0 }], { duration: all, delay: D * sipT[sip] + (i - sip * 2) * GAP, fill: 'forwards' });
        });
        pose(av, [[0], [sipT[0]], ...sipT.flatMap((t, i) => [[t + 0.06, 'scale(.93,1.05)'], [t + 0.135, 'scale(' + (1.07 + i * 0.03) + ',.95)'], [t + 0.168]]), ...(x.bot ? [[0.7], [0.77, 'scale(1.16,1.1)', 'ease-in'], [0.795, 'translateX(' + -5 * P.d + 'px) scale(.88,1.08) rotate(' + -7 * P.d + 'deg)'], [0.84, 'scale(1.04,.97)'], [0.88], [1]] : [[0.72], [0.77, 'translateY(-9px) scale(1.05)'], [0.82, 'translateY(1px) scale(1.04,.96)'], [0.86], [1]])], D);
        sipT.forEach((t, i) => later(D * t + ROLL + UP, () => pearls(pt, i === 2 ? 3 : 2, W * 0.078, OUT, GAP)));
        if (x.bot) later(D * 0.79, () => {   // 机器人喝完打个嗝，三颗珍珠从嘴里蹦出来
          const m = { x: c.f.x(c.f.ox), y: c.f.y(c.f.my) }, s = W * 0.09; puff(m.x + P.d * c.r * 0.4, m.y, P.d, k * 1.1);
          [0, 1, 2].forEach((i) => { const e = mk('gz-sp-dot'), vx = P.d * c.r * (1.5 + i * 0.55), up = c.r * (1.5 - i * 0.42), f = []; e.style.width = e.style.height = N(s) + 'px'; e.style.background = '#4b2a1e'; e.style.boxShadow = 'inset ' + N(s * 0.18) + 'px ' + N(s * 0.18) + 'px 0 rgba(255,255,255,.28)';
            for (let j = 0; j <= 14; j++) { const t = j / 14; f.push({ transform: at(m.x + vx * t, m.y - 4 * up * t * (1 - t) + c.r * 1.1 * t * t, s, s), opacity: t > 0.86 ? (1 - t) / 0.14 : 1 }); }
            done(e.animate(f, { duration: 620, delay: i * 90, easing: 'linear', fill: 'both' }), e); });
        }); else {
          later(D * 0.84, () => cheeks(c));
          later(D * 0.72, () => { hearts(c.x, c.y - c.r * 0.9, 3, '#f2788a', k); });
        }
      });
      h.sfx('ptea', FLY);
    }
    function cheeks(c, ms, st) {   // 脸红扑扑（st = 脸正被拉宽多少，跟着放）
      const F = c.f, w = F.r * 2, e = box(raw(ell(F.mx - F.cx, F.cy, 5.8 * F.s, 3.6 * F.s, '#f2788a', ' opacity=".75"') + ell(F.mx + F.cx, F.cy, 5.8 * F.s, 3.6 * F.s, '#f2788a', ' opacity=".75"')), w, w), T = (s) => at(c.x, c.y, w, w, s ? ' scale(' + s[0] + ',' + s[1] + ')' : ''), D = ms || 1000;
      done(e.animate([{ transform: T(st), opacity: 0 }, { transform: T(st), opacity: 1, offset: 0.2 }, { transform: T(st), opacity: 1, offset: st ? 0.5 : 0.6 }, { transform: T(), opacity: 1, offset: st ? 0.56 : 0.7 }, { transform: T(), opacity: 1, offset: 0.8 }, { transform: T(), opacity: 0 }], { duration: D, fill: 'both' }), e);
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
    // 演到一半桌面清了（开新局、离开）：头像藏着的那几段一起收掉，别让座位空着等动画演完
    const tied = (el, ...list) => el.getAnimations().slice(-1).forEach((a) => a.finished.catch(() => list.forEach((x) => x.cancel())));
    // 头像的替身，摆在特效这一层：要夹在两层东西中间的时候用（真头像在底下那层，夹不进去）。样子照当时的头像抄一份，类名全去掉，免得被别处当成真头像
    const LOOK = 'display position left top width height margin-left margin-top box-sizing border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius border-top-width border-right-width border-bottom-width border-left-width border-top-style border-right-style border-bottom-style border-left-style border-top-color border-right-color border-bottom-color border-left-color background-color background-image background-size background-position background-repeat box-shadow overflow opacity transform color font-family font-size font-weight line-height text-align align-items justify-content padding-top padding-right padding-bottom padding-left z-index'.split(' ');
    function twin(av, c) {
      const n = av.offsetWidth || c.r * 2, e = box('', c.r * 2, c.r * 2), t = av.cloneNode(true), from = [av, ...av.querySelectorAll('*')], to = [t, ...t.querySelectorAll('*')], drop = []; let badge = null;
      from.forEach((q, i) => {
        const o = to[i], svg = q instanceof SVGElement; if (svg && q.ownerSVGElement) return;
        const st = getComputedStyle(q); if (st.display === 'none' || q.classList.contains('gz-think')) { drop.push(o); return; }
        LOOK.forEach((p) => o.style.setProperty(p, st.getPropertyValue(p))); o.style.transition = o.style.animation = 'none';
        if (q.classList.contains('gz-count')) badge = o;
        if (!svg) { o.removeAttribute('class'); o.removeAttribute('data-v'); }
      });
      drop.forEach((o) => o.remove());
      t.style.position = 'absolute'; t.style.left = t.style.top = t.style.marginLeft = t.style.marginTop = '0'; t.style.opacity = '1'; t.style.transformOrigin = '0 0'; t.style.transform = 'scale(' + c.r * 2 / n + ')';
      e.appendChild(t); return { e, badge };
    }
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
        toss(spr(hand(), '0 0 45 36'), a, p0, H, hh, { r0: 50 * m, r1: F[0][3] + m * F[0][4] * 16, lift: m > 0 ? 90 : 66, flip: m < 0 }, (el) => {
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
    // 飞走：牌桌上往上窜出屏幕；商店里（big > 1.1）顶上是标题和余额，改成往边上溜走，飞来时也不冲过头（12-24 用户截图：压到「商店」两个字）
    const flee = (x, y, W, H, off) => (x.big > 1.1 ? [off * ((off > 0 ? innerWidth - x.c.x : x.c.x) + W), -H * 0.1] : [off * 90 * x.k, -y - H]);
    function ufoIn(x) {   // 小猪来偷心：光柱把你托到半空，心「扑通扑通」跳出来，被吸进飞碟；小猪两眼冒心，乐颠颠飞走，留你一个人脸红
      const { c, k, av, a } = x, P = ufoAt(x), { W, H, y } = P, D = 4100, up = -P.lift, hw = c.r * 1.16, hh = hw * 30 / 32;
      toss(spr(ufo({ love: 1 }), '0 4 64 42'), a, { x: c.x, y }, W, H, { r0: 24, r1: 0, lift: x.big > 1.1 ? -80 : 30 }, (el) => {
        LAMP(el);
        const f = (dx, dy, r, sx, sy) => at(c.x + dx, y + dy, W, H, ' rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || sx || 1) + ')'), off = c.x > innerWidth / 2 ? -1 : 1, G = flee(x, y, W, H, off);
        settle(el, [kf(f(0, 0), 0), kf(f(0, 2 * k, 0, 1.05, 0.95), 0.03), kf(f(0, 0), 0.06), kf(f(0, 0), 0.1), kf(f(0, 0), 0.52), kf(f(0, 2 * k, 0, 1.13, 0.86), 0.545), kf(f(0, -3 * k, 0, 0.95, 1.08), 0.575), kf(f(0, 0), 0.605),
          kf(f(0, -7 * k, -9), 0.65), kf(f(0, 0, 0, 1.05, 0.95), 0.69), kf(f(0, -7 * k, 9), 0.73), kf(f(0, 0, 0, 1.05, 0.95), 0.77), kf(f(0, 0), 0.8), kf(f(-4 * off, 1, -10 * off), 0.84, { easing: 'ease-in' }), kf(f(G[0], G[1], 16 * off, 0.55), 0.96), kf(f(G[0], G[1], 16 * off, 0.55), 1)], { duration: D });
        [['.gzx-e0', 1, 0], ['.gzx-e1', 0, 1]].forEach(([q, o0, o1]) => part(el, q, [{ offset: 0, opacity: o0 }, { offset: 0.535, opacity: o0 }, { offset: 0.56, opacity: o1 }, { offset: 1, opacity: o1 }], { duration: D }));
        layerUnder(beam(x, P, [[0, 0, 0], [0.05, 0, 0], [0.09, 0, 1], [0.6, 0, 1], [0.64, 0, 0], [1, 0, 0]], D), el);
        const p = (dy, r, sx, sy) => 'translateY(' + N(dy) + 'px) rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || sx || 1) + ')';
        pose(av, [[0], [0.09], [0.115, 'translateY(1px) scale(1.05,.94)'], [0.2, p(up, -5)], [0.225, p(up, -3, 1.1)], [0.25, p(up, 0, 0.98)], [0.275, p(up, 3, 1.13)], [0.3, p(up, 5, 0.98)], [0.325, p(up, 0, 1.2, 1.1)], [0.35, p(up + 2, 0, 0.92, 0.95)], [0.38, p(up, 4)], [0.46, p(up, -4)], [0.54, p(up, 2)], [0.6, p(up, 0)], [0.645, p(0, 0, 1.08, 0.9)], [0.685, p(-3, 0, 0.97, 1.04)], [0.72], [1]], D);
        const e = box(spr(HEART, '0 0 32 30'), hw, hh), y0 = c.y + up, y1 = P.low - H * 0.12, T = (t, dx, yy, s, r, o) => ({ offset: t, easing: 'ease-in-out', opacity: o == null ? 1 : o, transform: at(c.x + dx, yy, hw, hh, ' rotate(' + (r || 0) + 'deg) scale(' + s + ')') });
        layerUnder(e, el);
        done(e.animate([T(0, 0, y0, 0.2, 0, 0), T(0.318, 0, y0, 0.2, 0, 0), T(0.322, 0, y0, 0.3), T(0.35, 0, y0 - 2, 1.3), T(0.375, 0, y0, 0.95), T(0.4, 0, y0, 1.12), T(0.425, 0, y0, 1), T(0.46, 2 * k, y0 + (y1 - y0) * 0.35, 0.96, 10), T(0.5, -2 * k, y0 + (y1 - y0) * 0.72, 0.8, -8), T(0.535, 0, y1, 0.42), T(0.54, 0, y1, 0.3, 0, 0), T(1, 0, y1, 0.3, 0, 0)], { duration: D, fill: 'both' }), e);
        later(D * 0.33, () => particles(c.x, y0, 7, ['#f2788a', '#e8455f', '#ffc2cc'], { dist: [22, 40], size: [4, 7], grav: 8, dur: 480 }, k));
        [0.65, 0.73].forEach((t, i) => later(D * t, () => hearts(c.x + (i ? 1 : -1) * W * 0.3, y + (x.big > 1.1 ? H * 0.4 : 0), 2, '#e8455f', k)));
        later(D * 0.655, () => { puff(c.x, c.y + c.r, 0, k * 0.8); cheeks(c, 1300); });
[0.86, 0.885, 0.91, 0.93].forEach((t, i) => later(D * t, () => {   // 飞走时屁股后头留一串小心
          const q = [0.06, 0.2, 0.42, 0.66][i], w = c.r * (0.62 - i * 0.05), d = box(spr(HEART, '0 0 32 30'), w, w), px = c.x + G[0] * q - off * 6 * k, py = y + G[1] * q + H * 0.3;
          done(d.animate([{ transform: at(px, py, w, w, ' scale(.3)'), opacity: 0 }, { transform: at(px, py - 3, w, w, ' scale(1.1)'), opacity: 1, offset: 0.3 }, { transform: at(px, py - 9, w, w, ' scale(.8)'), opacity: 0 }], { duration: 700, fill: 'both', easing: 'ease-out' }), d);
        }));
      });
      h.sfx('pufo', FLY);
    }
    // 猪耳朵、猪鼻子：直接照机器人的脸画（同一套 64 格坐标），耳朵长在脑袋两角上，鼻子盖住嘴、露着眼睛（12-24 用户：原来鼻子把整张脸都挡住了、耳朵飘在外头，「希望位置恰到好处」）
    const PIGMASK = raw([1, -1].map((m) => '<g transform="translate(32 3.5) scale(' + m + ' 1) translate(-32 0)">' + pth('M13.6 24.6C8.2 19.6 6.6 11 9.4 5 16.2 5.4 22.8 9.8 25.4 16.6Z', '#ef9fb0', ' stroke="' + SLINE + '" stroke-width="1.7" stroke-linejoin="round"') + pth('M14.8 20.4C11.8 16.6 11 12.4 11.8 9 15.8 9.8 19.6 12.4 21.6 15.8Z', '#d97f93') + '</g>').join('') +
      ell(32, 44.1, 8.8, 6.2, '#f2a6b6', ' stroke="' + SLINE + '" stroke-width="1.7"') + ell(28.9, 44.1, 1.6, 2.6, '#a94a5e') + ell(35.1, 44.1, 1.6, 2.6, '#a94a5e'));
    function ufoX(x) {   // 整个吸进去，飞碟里一阵乱晃，扔下来的时候多了猪耳朵和猪鼻子，甩掉才算完
      const { c, k, av, a } = x, P = ufoAt(x), { W, H, y } = P, D = 4500, belly = P.low - c.y;
      toss(spr(ufo({ mad: 1 }), '0 4 64 42'), a, { x: c.x, y }, W, H, { r0: 24, r1: 0, lift: x.big > 1.1 ? -80 : 30 }, (el) => {
        LAMP(el);
        const f = (dx, dy, r, sx, sy) => at(c.x + dx, y + dy, W, H, ' rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || 1) + ')'), off = c.x > innerWidth / 2 ? -1 : 1, G = flee(x, y, W, H, off);
        const shk = Array.from({ length: 10 }, (_, i) => kf(f((i % 2 ? 5 : -5) * k, (i % 3 - 1) * 2 * k, i % 2 ? 9 : -9, i % 2 ? 1.08 : 0.96, i % 2 ? 0.94 : 1.06), 0.3 + i * 0.02, { easing: 'linear' }));
        settle(el, [kf(f(0, 0), 0), kf(f(0, 2 * k, 0, 1.05, 0.95), 0.03), kf(f(0, 0), 0.06), kf(f(0, 0), 0.225), kf(f(0, 2 * k, 0, 1.14, 0.84), 0.245), kf(f(0, -2 * k, 0, 0.94, 1.1), 0.27), ...shk, kf(f(0, 0), 0.51), kf(f(0, -3 * k, 0, 0.9, 1.14), 0.535), kf(f(0, 3 * k, 0, 1.14, 0.84), 0.555), kf(f(0, 0), 0.6), kf(f(0, 0, -7), 0.65), kf(f(-4 * off, 1, -10 * off), 0.69, { easing: 'ease-in' }), kf(f(G[0], G[1], 16 * off, 0.55, 0.55), 0.8), kf(f(G[0], G[1], 16 * off, 0.55, 0.55), 1)], { duration: D });
        layerUnder(beam(x, P, [[0, 0, 0], [0.04, 0, 0], [0.07, 0, 1], [0.21, 0, 1], [0.24, 0, 0], [1, 0, 0]], D), el);
        const p = (dy, r, sx, sy) => 'translateY(' + N(dy) + 'px) rotate(' + r + 'deg) scale(' + sx + ',' + (sy || sx) + ')';
        const F = [[0], [0.06], [0.09, 'translateY(1px) scale(1.06,.92)'], [0.13, p(-P.lift * 0.4, -14, 1), 'ease-in'], [0.18, p(belly * 0.55, 200, 0.62), 'linear'], [0.225, p(belly, 420, 0.12), 'steps(1, end)'], [0.55, p(belly, 160, 0.2), 'cubic-bezier(.5,0,.9,.6)'],
          [0.605, p(3 * k, 360, 1.24, 0.7)], [0.635, p(-7 * k, 360, 0.93, 1.1)], [0.665, p(1, 360, 1.05, 0.95)], [0.69, p(0, 360, 1)], [0.83, p(0, 360, 1)], [0.845, p(0, 346, 1)], [0.86, p(0, 374, 1)], [0.875, p(0, 346, 1)], [0.89, p(0, 374, 1)], [0.905, p(0, 354, 1)], [0.92, p(0, 360, 1)], [1, p(0, 360, 1)]];
        tied(el, pose(av, F, D), av.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.224 }, { opacity: 0, offset: 0.226 }, { opacity: 0, offset: 0.549 }, { opacity: 1, offset: 0.551 }, { opacity: 1, offset: 1 }], { duration: D }));
        stick.c = c; const mw = c.f.r * 2; stick(PIGMASK, mw, mw, 0, 0, F, D, 0.55, 0.868);
        [0.3, 0.37, 0.44].forEach((t, i) => later(D * t, () => particles(c.x + (i - 1) * 8 * k, y, 5, ['#f8d35e', '#f0857a', '#cfeaf2'], { dist: [30, 50], size: [5, 8], grav: 10, dur: 460 }, k)));
        later(D * 0.6, () => { puff(c.x - c.r * 0.5, c.y + c.r, -1, k); puff(c.x + c.r * 0.5, c.y + c.r, 1, k); });
        later(D * 0.868, () => {   // 甩飞出去，翻着跟头落下
          const e = box(PIGMASK, mw, mw), J = (t) => at(c.x + off * c.r * 2.6 * t, c.y - c.r * (5.2 * t - 6.4 * t * t), mw, mw, ' rotate(' + N(off * 250 * t) + 'deg) scale(' + N(1 - 0.35 * t) + ')');
          done(e.animate([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((t) => ({ offset: t, transform: J(t), opacity: t < 0.6 ? 1 : (1 - t) / 0.4 })), { duration: 560, fill: 'both' }), e);
          particles(c.x, c.y - c.r * 0.2, 8, ['#f7b9c4', '#ef9fb0', '#fff'], { dist: [26, 48], size: [4, 7], grav: 20, dur: 480 }, k);
        });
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
    const PIGFIG = (put) => {
      const pink = ['#e8557a', '#f07f9b', '#e8557a', '#f4a3b6'], gold = ['#f0a02c', '#e88a1e'];
      for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2; put(60 + Math.cos(an) * 41, 66 + Math.sin(an) * 40, pink[i % 4], 3.5); }
      [-1, 1].forEach((m) => [[15, -42], [16.5, -48], [20, -54], [25.5, -58], [32, -59], [38.5, -57], [43, -52], [44.5, -45.5], [43.5, -38.5], [40, -32]].forEach(([u, v], i) => put(60 + m * u, 66 + v, gold[i % 2], 3.5)));
      for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2; put(60 + Math.cos(an) * 14, 84 + Math.sin(an) * 9.6, '#e8557a', 3.1); }
      [54.6, 65.4].forEach((u) => [81.4, 84, 86.6].forEach((v) => put(u, v, '#b8385a', 3.3)));
    };
    const BOTFIG = (put) => {   // 机器人脸：圆角方脑袋、两只圆眼、一条嘴、一根天线
      const blue = ['#2f7fb5', '#4a9ccf', '#2f7fb5', '#5fb3c9'];
      for (let i = 0; i < 46; i++) { const an = (i + 0.5) / 46 * Math.PI * 2, q = 1 / Math.pow(Math.pow(Math.abs(Math.cos(an)), 5) + Math.pow(Math.abs(Math.sin(an)), 5), 0.2); put(60 + Math.cos(an) * 41 * q, 68 + Math.sin(an) * 34 * q, blue[i % 4], 3.5); }
      [-1, 1].forEach((m) => { for (let i = 0; i < 9; i++) { const an = i / 9 * Math.PI * 2; put(60 + m * 17, 60, '#fff3b0', 2); put(60 + m * 17 + Math.cos(an) * 8, 60 + Math.sin(an) * 8, '#f0a02c', 3.3); } [58, 65, 72].forEach((v) => put(60 + m * 49, v + 2, '#4a9ccf', 3.3)); });
      for (let i = 0; i < 8; i++) put(44 + i * 4.6, 86, '#e8456e', 3.2);
      [30, 25, 20].forEach((v) => put(60, v, '#4a9ccf', 3)); for (let i = 0; i < 7; i++) { const an = i / 7 * Math.PI * 2; put(60 + Math.cos(an) * 5, 11 + Math.sin(an) * 5, '#e8456e', 3.2); }
    };
    const botShell = (t0, c, k) => pigShell(t0, c, k, BOTFIG);
    function pigShell(t0, c, k, fig) {
      const S = c.r * 2 * 1.9 / 120, X = (u) => c.x + (u - 60) * S, Y = (v) => c.y - 6 * S + (v - 60) * S, G = [], put = (u, v, col, w) => G.push({ x: X(u + rnd(-0.9, 0.9)), y: Y(v + rnd(-0.9, 0.9)), col, w: w * k * rnd(0.8, 1.15), dl: rnd(0, 0.07), ph: rnd(0, 6), fq: rnd(9, 15), end: rnd(1.42, 1.8), dr: rnd(0.7, 1.2) });
      const x0 = c.x, y0 = c.y - c.r * 0.2; (fig || PIGFIG)(put);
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
    function fireX(x) {   // 塞进礼花筒，引线滋滋烧，吓得探头探脑；「嘭」地打上天，炸成一张机器人脸；再掉回筒里，只剩一脸黑
      const { c, k, av, a } = x, r = c.r, W = Math.max(38, r * 2.4), H = W * 78 / 64, d = side(c, W * 0.3), E = { x: c.x, y: c.y + r * 1.95 - H / 2 }, D = 4700, UP = c.y + r * 3, lit = 0.13, boom = 0.37, top = 0.43, fall = 0.7, land = 0.765, RIM = E.y - H / 2 + W * 12 / 64 - c.y, sink = RIM + r * 0.5, peek = RIM - r * 0.43;   // RIM = 筒口在头像中心下面多少；头像掉进去缩到八成，筒才能做得细高
      av.animate([{ transform: 'none' }, { transform: 'none', offset: 0.55 }, { transform: 'translateY(2px) scale(1.06,.92)', offset: 0.7 }, { transform: 'translateY(' + N(-r * 1.9) + 'px)', offset: 1 }], { duration: FLY + 20, easing: 'ease-out' });   // 筒飞过来，先往上一蹦，正好掉进去
      toss(spr(TUBE, '0 0 64 78'), a, E, W, H, { r0: -200, r1: 0 }, (el) => {
        const f = (y, sx, sy, o) => [at(E.x, E.y + y, W, H, ' translateY(' + N(H / 2) + 'px) scale(' + sx + ',' + sy + ') translateY(' + N(-H / 2) + 'px)'), o];
        const K = (t, y, sx, sy, o, e) => kf(f(y, sx, sy)[0], t, { opacity: o == null ? 1 : o, easing: e || 'ease-in-out' });
        settle(el, [K(0, 0, 1, 1), K(0.01, 0, 1.08, 0.9), K(0.028, 0, 0.98, 1.03), K(0.045, 0, 1, 1), K(0.06, 1, 1.1, 0.88), K(0.085, 0, 0.98, 1.03), K(0.105, 0, 1, 1), ...Array.from({ length: 10 }, (_, i) => K(0.2 + i * 0.011, i % 2 ? 0.6 : 0, i % 2 ? 1.02 : 0.99, 1)), K(0.325, 0, 1.05, 0.95), K(boom - 0.004, 0, 1.24, 0.74, 1, 'ease-out'), K(boom + 0.014, 0, 0.84, 1.24), K(boom + 0.04, 0, 1.08, 0.93), K(boom + 0.065, 0, 1, 1), K(land - 0.004, 0, 1, 1), K(land + 0.014, 0, 1.2, 0.78), K(land + 0.04, 0, 0.94, 1.07), K(land + 0.065, 0, 1, 1), K(1, 0, 1, 1)], { duration: D });
        // 引线：从筒边翘出来，火星一路烧进去
        const fx = E.x - d * W * 0.39, fy = E.y + H * 0.24, FU = (u) => { const m = 1 - u, x1 = fx - d * r * 0.5, y1 = fy + r * 0.05, x2 = fx - d * r * 0.55, y2 = fy - r * 0.75, x3 = fx - d * r * 1.05, y3 = fy - r * 0.8; return [m * m * m * fx + 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u * x3, m * m * m * fy + 3 * m * m * u * y1 + 3 * m * u * u * y2 + u * u * u * y3]; };
        sky(E.x - W, E.y - W, W * 2, W * 2, D * (boom + 0.01), (q, sec) => {
          const t = sec * 1000 / D, burn = 1 - Math.max(0, Math.min(1, (t - lit) / (boom - 0.02 - lit))); let left = burn; if (left <= 0 || t < 0.02) return; left = Math.min(left, (t - 0.02) / 0.05);
          [[CREAM, 4], ['#8a5a34', 0]].forEach(([col, add]) => { q.strokeStyle = col; q.lineWidth = Math.max(2, r * 0.13) + add; q.beginPath(); for (let i = 0; i <= 14; i++) { const v = FU(left * i / 14); q[i ? 'lineTo' : 'moveTo'](v[0], v[1]); } q.stroke(); });
          if (t >= lit) { const v = FU(left), z = r * (0.42 + 0.12 * Math.sin(sec * 60)); star4(q, v[0], v[1], z * 1.3, '#f08a2c'); star4(q, v[0], v[1], z * 0.75, '#fff3b0'); }
        });
        for (let i = 0; i < 9; i++) later(D * (lit + (boom - 0.04 - lit) * i / 9), () => { const v = FU(1 - i / 9); particles(v[0], v[1], 2, ['#f5a623', '#ffd35c', '#e8652e'], { spread: [180, 360], dist: [8, 20], size: [2.5, 4.5], grav: 14, dur: 320 }, k); });
        const y = (t, v, s, ro, e) => [t, 'translateY(' + N(v) + 'px) rotate(' + (ro || 0) + 'deg) scale(' + (s || '1') + ')', e];
        const F = [y(0, -r * 1.9, 0, 0, 'cubic-bezier(.5,0,.9,.6)'), y(0.06, sink + 3, '.8'), y(0.08, sink + 5, '.84,.74'), y(0.105, sink, '.8'), y(0.15, sink, '.8'), y(0.18, peek, '.82', -8 * d), y(0.215, peek, '.82', -8 * d), y(0.235, peek + r * 0.04, '.82', 9 * d), y(0.27, peek + r * 0.04, '.82', 9 * d), y(0.29, RIM + r * 0.7, '.82,.78'), y(0.33, RIM + r * 0.74, '.8'), y(boom - 0.004, RIM + r * 0.95, '.84,.68', 0, 'ease-in'), y(top, -UP, '.86,1.2', 0, 'linear'),
          y(fall, -UP, 0, 0, 'cubic-bezier(.5,0,.9,.7)'), y(land, RIM + r * 0.66, '.8', 360, 'ease-out'), y(land + 0.015, RIM + r * 0.8, '.84,.7', 360), y(land + 0.045, RIM + r * 0.45, '.79,.84', 360), y(land + 0.075, peek + r * 0.06, '.82', 360), y(0.87, peek + r * 0.06, '.82', 360), y(0.88, peek + r * 0.06, '.82', 348), y(0.892, peek + r * 0.06, '.82', 372), y(0.904, peek + r * 0.06, '.82', 348), y(0.916, peek + r * 0.06, '.82', 372), y(0.93, peek + r * 0.1, '.84', 360), y(0.975, 0, 0, 360), y(1, 0, 0, 360)];
        // 从后往前：整个筒 → 头像的替身 → 熏黑的脸 → 前半边筒，全装在 el 一个框里，筒一缩一弹大家一起动。别拆成几块各排各的动画：苹果内核里会差出一两帧，前后两半当场错开
        const ox = E.x - W / 2, oy = E.y - H / 2, into = (e) => { e.style.position = 'absolute'; e.style.left = e.style.top = '0'; el.appendChild(e); return e; }, tw = twin(av, c), front = into(box(raw(TUBE_F, '0 0 64 78'), W, H));
        el.insertBefore(into(tw.e), front); stick.c = { x: c.x - ox, y: c.y - oy };
        done(tw.e.animate(F.map(([t, tr, e]) => ({ offset: t, transform: at(c.x - ox, c.y - oy, r * 2, r * 2, ' ' + tr), easing: e || 'ease-in-out' })), { duration: D, fill: 'both' }), tw.e);
        if (tw.badge) tw.badge.animate([{ opacity: 1 }, { opacity: 0, offset: 0.03 }, { opacity: 0, offset: 0.93 }, { opacity: 1, offset: 0.98 }, { opacity: 1 }], { duration: D, fill: 'both' });   // 剩几张牌的小角标比筒口宽，先收起来
        el.insertBefore(into(stick(SOOT, r * 2.04, r * 2.04, 0, 0, F, D, fall - 0.02, 0.9, 0.03)), front);
        [el.firstElementChild, front].forEach((e) => e.animate([{ opacity: 1 }, { opacity: 1, offset: 0.93 }, { opacity: 0, offset: 0.98 }, { opacity: 0 }], { duration: D, fill: 'both' }));
        tied(el, av.animate([{ opacity: 0 }, { opacity: 0 }], { duration: D }));
        later(D * boom, () => { for (let i = 0; i < 3; i++) later(i * 50, () => { puff(E.x - r * 0.4, E.y - H * 0.42, -1, k * 1.4); puff(E.x + r * 0.4, E.y - H * 0.42, 1, k * 1.4); }); particles(E.x, E.y - H * 0.4, 12, ['#f0a91e', '#e8652e', '#ffd35c'], { spread: [235, 305], dist: [40, 90], size: [4, 8], grav: 20, dur: 460 }, k); });
        later(D * (top - 0.012), () => {
          const R = r * 2.3, cy = Math.max(r * 1.8 + 4, c.y - r * 1.9), g0 = shell(0, c.x, cy, R * 1.12, k, Object.assign({}, MUM, { rise: 0, n: 26, life: 0.8, drop: 0.3 })), g1 = botShell(0.06, { x: c.x, y: cy, r }, k);
          sky(c.x - R * 1.8, cy - R * 1.7, R * 3.6, R * 4.4, 1700, (q, t) => { g0(q, t); g1(q, t); });
        });
        later(D * land, () => { puff(E.x - r, E.y + H * 0.45, -1, k); puff(E.x + r, E.y + H * 0.45, 1, k); }); later(D * (land + 0.03), () => [-1, 1].forEach((m) => particles(c.x, c.y - r * 1.1, 3, ['#8a8177', '#b5aca0'], { spread: [250, 290], dist: [18, 34], size: [5, 9], grav: -6, dur: 620 }, k)));
        later(D * 0.905, () => particles(c.x, c.y - r * 0.2, 9, ['#2b2622', '#5a524a', '#8a8177'], { spread: [190, 350], dist: [22, 44], size: [4, 6], grav: 26, dur: 480 }, k));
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
      // 门从地里升上来、演完沉下去：外框不动、只裁掉地面以下，里面上下移。别用「压扁 → 拉高」：苹果内核里带白边的图只按头一次画的大小算一遍，从 0 高拉起来就成了几条竖条（12-24 用户 iPhone 截图）
      const gate = box('<div style="height:100%">' + GATE + '</div>', gw, gh), up = gate.firstChild, G = (y, s) => 'translateY(' + y + '%) scale(' + (s || '1') + ')';
      gate.style.transform = at(gx, gy, gw, gh); gate.style.clipPath = 'inset(-20% -20% -3px)'; up.style.transformOrigin = '50% 100%';
      done(up.animate([kf(G(112), 0), kf(G(112), 0.12, { easing: 'cubic-bezier(.2,.7,.4,1)' }), kf(G(-5), 0.18), kf(G(0, '1.03,.97'), 0.205), kf(G(0), 0.24), kf(G(0), 0.92, { easing: 'cubic-bezier(.6,0,.9,.5)' }), kf(G(112), 1)], { duration: FLY + D, fill: 'both' }), gate);
      later(FLY * 0.6, () => { pool(L, wy, pw, D * 0.72); });
      const wf = wy - W * 0.24;   // 鱼进水出水时停在水面上头一点，脑袋不会从水洼底下露出来
      const lay = (h, o) => '<div style="position:absolute;inset:0;opacity:' + o + '">' + h + '</div>';
      toss(lay(spr(koi()), 1) + lay(spr(koiGold()), 0), a, { x: L, y: wf }, W, W, { r0: -40, r1: 70 }, (el) => {
        splash(L, wy, k, 1);
        const hid = (t) => ({ offset: t, opacity: 0, transform: at(L, wf, W, W, ' scale(.6)') }), top2 = Math.max(W * 0.42, c.y - c.r * 0.95);
        const A1 = [0.1, 0.27], A2 = [0.35, 0.58];
        settle(el, [{ offset: 0, opacity: 1, easing: 'ease-in', transform: at(L, wf, W, W, ' rotate(70deg)') }, { offset: 0.022, opacity: 0, transform: at(L, wy - W * 0.06, W, W, ' rotate(80deg) scale(.5)') }, hid(0.024), hid(A1[0] - 0.012), ...arc(W, d, L, wf, L + d * c.r * 0.5, wf, c.y - c.r * 0.1, A1[0], A1[1], 12), hid(A1[1] + 0.008), hid(A2[0] - 0.008), ...arc(W, d, L, wf, Rr, wf, top2, A2[0], A2[1], 22), Object.assign(hid(A2[1] + 0.008), { transform: at(Rr, wf, W, W, ' scale(.6)') }), Object.assign(hid(1), { transform: at(Rr, wf, W, W, ' scale(.6)') })], { duration: D });
        later(D * 0.3, () => { pool(Rr, wy, pw, D * 0.55); });
        [[A1[0], L, 0], [A1[1], L + d * c.r * 0.5, 0], [A2[0], L, 1], [A2[1], Rr, 1]].forEach(([t, px, b]) => later(D * t, () => splash(px, wy, k, b)));
        pose(av, [[0], [0.11], [0.17, 'rotate(-7deg)'], [0.32, 'rotate(-7deg)'], [0.4, 'translateY(2px) rotate(-6deg)'], [0.5, 'translateY(2px) rotate(7deg)'], [0.59, 'rotate(6deg)'], [0.64], [0.7, 'translateY(-6px) scale(1.06)'], [0.75, 'translateY(1px) scale(1.04,.96)'], [0.79], [1]], D);
        later(D * 0.45, () => { [0, 1].forEach((i) => el.children[i].animate([{ opacity: 1 - i }, { opacity: i }], { duration: 190, fill: 'forwards', easing: 'ease-in-out', delay: i ? 0 : 130 })); const fl = mk('gz-sp-dot'), w = W * 1.5; fl.style.width = fl.style.height = N(w) + 'px'; fl.style.background = 'radial-gradient(circle, #fff 0 20%, rgba(255,214,110,.85) 45%, transparent 70%)';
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

    /* 六、滑板 */
    const BOARD = spr(board(), '0 0 80 24'), SHD = spr(SHADES, '0 0 64 26');
    // 滑板和头像走同一条线：F = [时刻, 横移, 头像离地（跳多高）, 头像转几度, 横缩, 竖缩, 滑板离地, 滑板转几度, 滑板翻几度, 缓动]
    function skateRun(x, D, F, hop0, wear, t9, then) {
      const { c, av, a, k } = x, w = Math.max(44, c.r * 2.7), hh = w * 24 / 80, gy = c.y + c.r + 3 - hh * 0.3, up = hh * 0.62, d = side(c, w * 0.7), from = -d * (c.r + w * 0.42);
      const B = (dx, y, r, fl) => at(c.x + dx, gy - y, w, hh, ' rotate(' + N(r) + 'deg) rotateX(' + N(fl) + 'deg)');
      toss(BOARD, a, { x: c.x + from, y: gy }, w, hh, { r0: 300 * d, r1: 0, lift: 60 }, (el) => {
        const head = [kf(B(from, 0, 0, 0), 0), kf(B(from, 5 * k, 5 * d, 0), 0.025), kf(B(from, 0, 0, 0), 0.05)];
        settle(el, head.concat(F.map(([t, dx, , , , , by, br, bf, e]) => kf(B(dx * c.r, by * c.r, br, bf), t, { easing: e || 'ease-in-out', opacity: t >= t9 + 0.04 ? 0 : 1 }))), { duration: D });
        const pf = [[0], [0.05], [0.07, 'translateY(2px) scale(1.08,.9)', 'cubic-bezier(.2,.6,.5,1)'], [(0.07 + hop0) / 2 + 0.005, 'translateY(' + N(-up - c.r * 0.7) + 'px) scale(.96,1.05)', 'cubic-bezier(.5,0,.8,.4)']].concat(F.filter((f) => f[0] >= hop0).map(([t, dx, y, r, sx, sy, , , , e]) => [t, 'translate(' + N(dx * c.r) + 'px,' + N(t > t9 ? -y * c.r : -up - y * c.r) + 'px) rotate(' + r + 'deg) scale(' + sx + ',' + sy + ')', e]));
        pose(av, pf, D);
        const sw = c.f.r * 1.66 * c.f.s, sh = sw * 26 / 64, gx = (c.f.mx - 32) / 32 * c.f.r, gy0 = (c.f.ey - 32) / 32 * c.f.r; stick.c = c; const s = stick(SHD, sw, sh, gx, gy0, pf, D, wear, t9, 0.04), i = s.firstElementChild;   // 墨镜从上头慢慢滑下来，正好架在脸上
        i.animate([{ transform: 'translateY(' + N(-c.r * 1.7) + 'px)', opacity: 0 }, { transform: 'translateY(' + N(-c.r * 1.5) + 'px)', opacity: 1, offset: 0.12 }, { transform: 'translateY(1px)', offset: 0.88 }, { transform: 'none' }], { duration: 480, delay: D * wear, fill: 'backwards' });
        then({ el, w, hh, gy, up, d, s, i, gx: gx + sw * 0.4, gy0: gy0 - sh * 0.62 });
      });
    }
    const shine = (c, x, y, k) => { const s = 15 * k, e = box(SPARK, s, s); done(e.animate([{ transform: at(x, y, s, s, ' scale(.1)'), opacity: 0 }, { transform: at(x, y, s, s, ' scale(1.2) rotate(30deg)'), opacity: 1, offset: 0.4 }, { transform: at(x, y, s, s, ' scale(.1) rotate(80deg)'), opacity: 0 }], { duration: 460, fill: 'both' }), e); };
    const reach = (c, w) => { const m = c.r * 1.25; return [Math.max(-m, Math.min(0, w / 2 + 3 - c.x)) / c.r, Math.min(m, Math.max(0, innerWidth - w / 2 - 3 - c.x)) / c.r]; };
    function skateIn(x) {   // 跳上滑板，墨镜滑下来架好，滑过去、滑回来，腾空一个翻板，稳稳落地
      const { c, k } = x, D = 3900, [lo, hi] = reach(c, Math.max(44, c.r * 2.7)), far = -lo > hi ? lo : hi, bk = -lo > hi ? hi : lo, m = far > 0 ? 1 : -1, H = Math.min(1.75, (c.y - c.r - 14) / c.r - 0.4), mid = (far + bk) / 2;
      const F = [[0.11, 0, 0, 0, 1, 1, 0, 0, 0], [0.125, 0, 0, 0, 1, 1, 0, 0, 0], [0.145, 0, -0.06, 0, 1.12, 0.84, 0, 0, 0], [0.175, 0, 0.08, 0, 0.97, 1.05, 0, 0, 0], [0.2, 0, 0, 0, 1, 1, 0, 0, 0], [0.31, 0, 0, 0, 1, 1, 0, 0, 0],
        [0.37, far * 0.6, 0, 11 * m, 1, 1, 0, 0, 0], [0.43, far, 0, 0, 1, 1, 0, -7 * m, 0], [0.47, far, 0, -4 * m, 1, 1, 0, -7 * m, 0], [0.52, far * 0.5, -0.1, -10 * m, 1.08, 0.88, 0, 0, 0, 'cubic-bezier(.2,.55,.5,1)'],
        [0.6, mid, H, 0, 0.96, 1.06, H * 0.86, 0, -200, 'cubic-bezier(.5,0,.8,.45)'], [0.68, bk * 0.8, 0, 8 * m, 1, 1, 0, 0, -360], [0.7, bk * 0.95, -0.12, 0, 1.15, 0.82, 0, 0, -360], [0.735, bk, 0.05, 0, 0.97, 1.05, 0, 6 * m, -360], [0.76, bk * 0.95, 0, 5 * m, 1, 1, 0, 0, -360], [0.82, 0, 0, 0, 1, 1, 0, 0, -360],
        [0.84, 0, 0, -9 * m, 1.08, 1.08, 0, 0, -360], [0.9, 0, 0, -9 * m, 1.08, 1.08, 0, 0, -360], [0.92, 0, 0, 0, 1, 1, 0, 0, -360], [0.96, 0, 0, 0, 1, 1, 0, 0, -360], [1, 0, 0, 0, 1, 1, 0, 0, -360]];
      skateRun(x, D, F, 0.125, 0.18, 0.92, (q) => {
        later(D * 0.32, () => shine(c, c.x + q.gx, c.y - q.up + q.gy0, k));
        later(D * 0.69, () => { const bx = c.x + bk * 0.85 * c.r, by = c.y + c.r + 2; puff(bx - q.w * 0.3, by, -1, k); puff(bx + q.w * 0.3, by, 1, k); particles(bx, by, 6, ['#ffd35c', '#e8604c', '#3fa08f'], { spread: [200, 340], dist: [20, 38], size: [4, 7], grav: 18, dur: 520 }, k); });
        later(D * 0.85, () => shine(c, c.x + q.gx, c.y - q.up + q.gy0, k));
      });
      h.sfx('pskate', FLY);
    }
    function skateX(x) {   // 也想耍一个：板子一打滑，四脚朝天拍在地上，滑板飞上天又砸回脑袋，墨镜都歪了
      const { c, k } = x, D = 4500, [lo, hi] = reach(c, Math.max(44, c.r * 2.7)), far = -lo > hi ? lo : hi, m = far > 0 ? 1 : -1, H = Math.min(3, (c.y - 10) / c.r);
      const F = [[0.095, 0, 0, 0, 1, 1, 0, 0, 0], [0.11, 0, 0, 0, 1, 1, 0, 0, 0], [0.13, 0, -0.06, 0, 1.12, 0.84, 0, 0, 0], [0.155, 0, 0.08, 0, 0.97, 1.05, 0, 0, 0], [0.18, 0, 0, 0, 1, 1, 0, 0, 0], [0.275, 0, 0, 0, 1, 1, 0, 0, 0],
        [0.32, far * 0.7, 0, 10 * m, 1, 1, 0, 0, 0], [0.36, far, 0, -6 * m, 1, 1, 0, 0, 0], [0.4, far * 0.75, -0.08, -8 * m, 1.08, 0.88, 0, 0, 0, 'cubic-bezier(.2,.55,.5,1)'],
        [0.45, far * 0.35, 1, 60 * m, 1, 1, 1.4, 140 * m, 0, 'cubic-bezier(.5,0,.85,.5)'], [0.505, 0, -0.75, 172 * m, 1, 1, H, 400 * m, 0], [0.52, 0, -1.05, 180 * m, 1.34, 0.56, H * 1.02, 440 * m, 0], [0.55, 0, -0.55, 180 * m, 0.94, 1.08, H * 0.96, 520 * m, 0], [0.58, 0, -0.6, 180 * m, 1, 1, H * 0.7, 600 * m, 0, 'cubic-bezier(.5,0,.9,.6)'],
        [0.64, 0, -0.6, 180 * m, 1, 1, 1.75, 720 * m, 0], [0.655, 0, -0.85, 180 * m, 1.24, 0.7, 1.7, 724 * m, 0], [0.69, m * 0.2, -0.56, 180 * m, 0.96, 1.06, 2.3, 780 * m, 0], [0.74, m * 0.9, -0.6, 180 * m, 1, 1, 1, 860 * m, 0, 'ease-in'], [0.79, m * 1.5, -0.3, 270 * m, 1, 1, 0, 900 * m, 0], [0.83, 0, -0.6, 366 * m, 1, 1, 0, 900 * m, 0], [0.86, 0, -0.6, 354 * m, 1, 1, 0, 900 * m, 0], [0.89, 0, -0.6, 360 * m, 1, 1, 0, 900 * m, 0], [1, 0, 0, 360 * m, 1, 1, 0, 900 * m, 0]];
      F.forEach((f) => { if (f[0] >= 0.69 && f[0] <= 0.79) f[1] = 0; });
      skateRun(x, D, F, 0.11, 0.16, 0.895, (q) => {
        // 摔下去那一下墨镜才歪。早早开始排会盖掉还没滑到脸上的那一段，墨镜就从半空一下跳到脸上（12-24 用户：「戴墨镜的过程有突变」）
        q.i.animate([{ transform: 'none' }, { transform: 'translate(2px,' + N(c.r * 0.12) + 'px) rotate(24deg)' }], { duration: D * 0.035, delay: D * 0.485, easing: 'ease-out', fill: 'forwards' });
        later(D * 0.51, () => { burst(c.x, c.y + c.r * 0.5, 54 * k); shake(x.av, 3, 3); puff(c.x - c.r, c.y + c.r, -1, k); puff(c.x + c.r, c.y + c.r, 1, k); });
        later(D * 0.645, () => { burst(c.x, c.y - c.r * 0.7, 44 * k); particles(c.x, c.y - c.r * 0.7, 7, ['#ffd35c', '#fff6d0', '#e8604c'], { dist: [24, 46], size: [5, 8], grav: 20, dur: 560 }, k); });
        later(D * 0.68, () => dizzy(c, k, 950));
      });
      h.sfx('pskatex', FLY);
    }

    /* 七、拔电源（只给机器人）：一把拽掉插头，机器人当场黑屏；拿着插头晃两下，再插回去，「滋」地活过来 */
    const mixer = (K) => (t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const A = K[i], B = K[i + 1], u = Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0] || 1))), e = u * u * (3 - 2 * u); return A.slice(1).map((v, j) => v + (B[j + 1] - v) * e); };
    function plugX(x) {
      const { c, k, av, a } = x, D = 4300, r = c.r, d = c.x - r * 5.2 < 2 && innerWidth > c.x * 2 ? -1 : 1, sw = Math.max(34, r * 2.05), sh = sw * 26 / 48, S = { x: c.x - d * r * 2.3, y: c.y + r * 0.9 }, pw = sw * 22 / 48, ph = pw * 32 / 22, hw = Math.max(26, r * 1.6), hh = hw * 36 / 45;
      const sx = S.x - sw * 0.11, in0 = S.y - ph * 0.46 + sh * 0.1, OUT = 0.37, IN = 0.675;   // 插头：插着的时候在哪、几时拔出来、几时插回去
      const plug = mixer([[0, 0, 0, 0], [0.2, 0, 0, 0], [0.235, 0, -2.5, -4], [0.265, 0, 0, 0], [0.3, 0, -3, 5], [0.33, 0, 0, 0], [0.355, 0, -3, -4], [OUT, 0, -4, 0], [0.4, -d * r * 0.3, -r * 1.35, -14 * d], [0.44, -d * r * 0.2, -r * 1.1, 0], [0.485, -d * r * 0.55, -r * 1.15, -20 * d], [0.53, d * r * 0.15, -r * 1.15, 20 * d], [0.575, -d * r * 0.55, -r * 1.15, -20 * d], [0.62, 0, -r * 1.05, 0], [0.65, 0, -r * 1.1, 0], [IN, 0, 0, 0], [0.7, 0, 1, 0], [0.72, 0, 0, 0], [1, 0, 0, 0]]);
      toss(spr(STRIP, '0 2 48 26'), a, S, sw, sh, { r0: -30 * d, r1: 0 }, (el) => {
        const f = (y, sx1, sy) => at(S.x, S.y + y, sw, sh, ' scale(' + sx1 + ',' + (sy || sx1) + ')');
        settle(el, [kf(f(0, 1), 0), kf(f(2, 1.12, 0.82), 0.01), kf(f(-2, 0.96, 1.06), 0.032), kf(f(0, 1), 0.05), kf(f(0, 1), 0.2), kf(f(-2, 1), 0.235), kf(f(0, 1), 0.265), kf(f(-2.5, 1), 0.3), kf(f(0, 1), 0.33), kf(f(-3, 1), OUT), kf(f(1, 1.06, 0.88), OUT + 0.02), kf(f(0, 1), OUT + 0.045), kf(f(0, 1), IN), kf(f(1, 1.08, 0.86), IN + 0.015), kf(f(0, 1), IN + 0.045), kf(f(0, 1), 0.9), kf(f(4 * k, 0.75), 0.96, { opacity: 0 }), kf(f(4 * k, 0.75), 1, { opacity: 0 })], { duration: D });
        puff(S.x, S.y + sh * 0.5, 0, k * 0.7);
        const ts = Array.from({ length: 101 }, (_, i) => i / 100), pl = box(spr(PLUG, '0 0 22 32'), pw, ph), pp = (t) => { const [dx, dy, ro] = plug(t); return { x: sx + dx, y: in0 + dy, r: ro }; };
        done(pl.animate(ts.map((t) => { const p = pp(t); return { offset: t, easing: 'linear', opacity: t > 0.92 ? Math.max(0, 1 - (t - 0.92) * 25) : t < 0.03 ? t / 0.03 : 1, transform: at(p.x, p.y, pw, ph, ' rotate(' + N(p.r) + 'deg)') }; }), { duration: D, fill: 'both' }), pl);
        // 手：从外头伸过来，捏住插头；插回去以后松手走
        const gone = mixer([[0, 1, 1], [0.1, 1, 1], [0.18, 0, 0], [0.73, 0, 0], [0.8, 1, 0.4], [1, 1, 0.4]]), hd = box(spr(hand(), '0 0 45 36'), hw, hh);
        done(hd.animate(ts.map((t) => { const p = pp(t), [g0, up] = gone(t); return { offset: t, easing: 'linear', opacity: t < 0.1 ? 0 : t > 0.76 ? Math.max(0, 1 - (t - 0.76) * 25) : Math.min(1, (t - 0.1) * 40), transform: at(p.x - d * (hw * 0.44 + g0 * r * 1.3), p.y + ph * 0.02 - up * r * 0.8, hw, hh, ' rotate(' + N(p.r * 0.5) + 'deg) scale(' + -d + ',1)') }; }), { duration: D, fill: 'both' }), hd);
        // 电线：从插头屁股绕到机器人脚边
        const L = Math.min(S.x, c.x) - r * 3, T = c.y - r * 3.2, wd = Math.abs(S.x - c.x) + r * 6;
        let last = null;
        sky(L, T, wd, r * 6.4, D, (q, sec) => {
          const t = sec * 1000 / D; if (t < 0.03 || t > 0.94) return;
          const p = pp(t), an = (p.r - 90) * Math.PI / 180, x0 = p.x + Math.cos(an) * ph * 0.44, y0 = p.y + Math.sin(an) * ph * 0.44, x1 = c.x - d * r * 0.86, y1 = c.y + r * 0.62, full = Math.min(1, (t - 0.03) / 0.06), al = t > 0.9 ? Math.max(0, 1 - (t - 0.9) * 25) : 1;
          const P = (u) => { const m = 1 - u, ax = x0 + Math.cos(an) * r * 0.9, ay = y0 + Math.sin(an) * r * 0.9, bx = x1 - d * r * 0.7, by = y1 + r * 0.9; return [m * m * m * x0 + 3 * m * m * u * ax + 3 * m * u * u * bx + u * u * u * x1, m * m * m * y0 + 3 * m * m * u * ay + 3 * m * u * u * by + u * u * u * y1]; };
          q.globalAlpha = al;
          [[CREAM, 4.4], ['#22313f', 0]].forEach(([col, add]) => { q.strokeStyle = col; q.lineWidth = Math.max(2.4, r * 0.16) + add; q.beginPath(); for (let i = 0; i <= 24; i++) { const v = P(1 - i / 24 * full); q[i ? 'lineTo' : 'moveTo'](v[0], v[1]); } q.stroke(); });
          if (t > IN && t < IN + 0.07) { const v = P((t - IN) / 0.07); star4(q, v[0], v[1], r * 0.5, '#ffd35c'); star4(q, v[0], v[1], r * 0.26, '#fffdf0'); }   // 电顺着线跑过去
          q.globalAlpha = 1;
        });
        const sl = 'translate(' + N(d * r * 0.12) + 'px,' + N(r * 0.22) + 'px) rotate(' + 24 * d + 'deg) scale(1.05,.9)', jo = IN + 0.07;
        pose(av, [[0], [0.2], [0.235, 'translateX(' + -2 * d + 'px) rotate(' + -5 * d + 'deg)'], [0.265], [0.3, 'translateX(' + -3 * d + 'px) rotate(' + -7 * d + 'deg)'], [0.33], [OUT, 'translateX(' + -4 * d + 'px) rotate(' + -9 * d + 'deg)'], [0.4, 'scale(.96,1.04)'], [0.45, 'scale(1.02,.97)', 'ease-in'], [0.49, sl], [0.51, 'translate(' + N(d * r * 0.12) + 'px,' + N(r * 0.18) + 'px) rotate(' + 19 * d + 'deg) scale(1.02,.94)'], [0.53, sl], [jo, sl, 'linear'],
          ...Array.from({ length: 8 }, (_, i) => [jo + 0.008 + i * 0.011, 'translate(' + (i % 2 ? 3 : -3) + 'px,-5px) rotate(' + (i % 2 ? 7 : -7) + 'deg) scale(' + (i % 2 ? '.94,1.12' : '1.08,1.02') + ')', 'linear']), [jo + 0.115, 'translateY(-8px) scale(.96,1.08)'], [jo + 0.15, 'translateY(1px) scale(1.12,.86)'], [jo + 0.185, 'scale(.97,1.04)'], [jo + 0.21], [1]], D);
        const G = (g0, b) => 'grayscale(' + g0 + ') brightness(' + b + ')';
        av.animate([[0, 0, 1], [OUT, 0, 1], [OUT + 0.012, 1, 0.5], [OUT + 0.026, 0, 1.1], [OUT + 0.04, 1, 0.55], [OUT + 0.055, 0.3, 0.9], [OUT + 0.075, 1, 0.42], [jo, 1, 0.42], ...Array.from({ length: 8 }, (_, i) => [jo + 0.008 + i * 0.011, 0, i % 2 ? 0.7 : 1.7]), [jo + 0.11, 0, 1], [1, 0, 1]].map(([t, g0, b]) => ({ offset: t, filter: G(g0, b), easing: 'linear' })), { duration: D });
        later(D * OUT, () => { burst(sx, S.y - sh * 0.3, 30 * k); particles(sx, S.y - sh * 0.4, 7, ['#ffd35c', '#fff6d0', '#8fd0ee'], { spread: [200, 340], dist: [16, 34], size: [3, 6], grav: 16, dur: 420 }, k); });
        later(D * 0.5, () => steam(c.x, c.y - r, k * 0.8));
        later(D * jo, () => { burst(c.x, c.y, 60 * k); [0, 120, 240].forEach((ms) => later(ms, () => particles(c.x, c.y, 5, ['#ffd35c', '#fff6d0', '#8fd0ee'], { dist: [30, 52], size: [4, 7], grav: 4, dur: 360 }, k))); });
      });
      h.sfx('pplugx', FLY);
    }

    /* ───── 合成一套时补上的那半边（2026-12-25）───── */
    /* 锤子（对真人）：同一把锤子，充气的——砸下来是锤子自己瘪一下，「噗」地弹开，头像只跟着晃晃 */
    const softHammer = () => '<rect x="28.5" y="25" width="7" height="33" rx="3.5" fill="#f0b43a"/>' + stk('M29 47h6M29 51.5h6', '#d0922a', 1.8) + g('gzx-hh', rect(12, 9, 40, 21, 9, '#e0534a') + rect(7.5, 7.4, 10, 24.2, 5, '#f8d35e') + rect(46.5, 7.4, 10, 24.2, 5, '#f8d35e') +
      stk('M21.5 12.6H42.5M10.6 12.4V19M49.6 12.4V19', '#fff', 2, ' opacity=".6"') + stk('M21 28Q32 30.4 43 28', '#b83a33', 1.5) + eye(27, 19.4, 2.2) + eye(37, 19.4, 2.2) + blush(23.4, 23.4) + blush(40.6, 23.4) + stk('M30 23.6q2 1.8 4 0', INK, 1.8));
    function hammerIn(x) {
      const { c, k, av, a } = x, S = c.r * 2.9, D = 2150, d = c.x + c.r + S * 0.75 > innerWidth - 4 ? -1 : 1, L = S * 0.525, hit = -68, th = hit * d * Math.PI / 180, H = { x: c.x + d * c.r * 0.16, y: c.y - c.r * 0.9 };
      const G = { x: H.x - L * Math.sin(th), y: H.y + L * Math.cos(th) }, E = { x: G.x, y: G.y - S * 0.35 }, F = (t, r, o) => kf(at(E.x, E.y, S, S, ' rotate(' + N(r * d) + 'deg)'), t, o);
      toss(spr(softHammer()), a, E, S, S, { r0: 360 * d, r1: 0 }, (el) => {
        el.style.transformOrigin = '50% 85%';
        settle(el, [F(0, 0), F(0.1, 24), F(0.13, 26, { easing: 'ease-in' }), F(0.2, hit), F(0.232, hit - 9, { easing: 'ease-out' }), F(0.31, -8), F(0.4, 26), F(0.43, 28, { easing: 'ease-in' }), F(0.5, hit), F(0.532, hit - 10, { easing: 'ease-out' }), F(0.61, 4), F(0.68, -14), F(0.74, -4), F(0.79, -8), F(0.9, -8), kf(at(E.x + d * 10 * k, E.y - 16 * k, S, S, ' rotate(' + -2 * d + 'deg) scale(.7)'), 1, { opacity: 0 })], { duration: D });
        // 锤头：一碰就瘪，弹开时再鼓两下
        const Q = (t, sx, sy) => ({ offset: t, transform: 'scale(' + sx + ',' + sy + ')', easing: 'ease-in-out' }), hh = el.querySelector('.gzx-hh');
        hh.style.transformBox = 'fill-box'; hh.style.transformOrigin = '50% 50%';
        hh.animate([Q(0, 1, 1), Q(0.19, 1.04, 0.98), Q(0.232, 0.56, 1.24), Q(0.28, 1.16, 0.9), Q(0.33, 0.94, 1.05), Q(0.38, 1, 1), Q(0.49, 1.04, 0.98), Q(0.532, 0.5, 1.3), Q(0.58, 1.2, 0.88), Q(0.64, 0.92, 1.07), Q(0.7, 1.05, 0.96), Q(0.76, 1, 1), Q(1, 1, 1)], { duration: D, fill: 'forwards' });
        [0.205, 0.505].forEach((t, i) => later(D * t, () => {
          for (const m of [-1, 1]) puff(H.x + m * c.r * 0.5, H.y, m, k * (0.8 + i * 0.25));
          const q = 1 + i * 0.35;
          av.animate([{ transform: 'none' }, { transform: 'translateY(' + N(3 * q) + 'px) scale(' + N(1 + 0.08 * q) + ',' + N(1 - 0.11 * q) + ')', offset: 0.18 }, { transform: 'translateY(' + N(-4 * q) + 'px) scale(.96,1.06)', offset: 0.42 }, { transform: 'scale(1.03,.98) rotate(' + -3 * d + 'deg)', offset: 0.64 }, { transform: 'rotate(' + 2 * d + 'deg)', offset: 0.82 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
        }));
        later(D * 0.58, () => cheeks(c, 1100));
      });
      h.sfx('phammerh', FLY);
    }

    /* 鸡蛋（对真人）：轻轻落在头顶，晃两下裂开，孵出一只顶着蛋壳的小鸡，啾啾两声蹦走 */
    const ZIG = 'l4.6 4 4.6-4 4.7 4 4.6-4 4.6 4 4.7-4 4.6 4 4.6-4', GIZ = 'l-4.6 4-4.6-4-4.7 4-4.6-4-4.6 4-4.7-4-4.6 4-4.6-4';
    const hatchEgg = () => { const dot = (l) => l.map(([x, y]) => ell(x, y, 1.5, 1.2, '#dcc59c')).join('');
      return g('gzx-in', ell(32, 38, 17.6, 4.4, '#d9c08f')) + g('gzx-ck', circ(32, 38, 15.6, '#f8d35e') + ell(24.5, 31, 2.8, 4.4, '#fde58a', ' transform="rotate(25 24.5 31)"') + eye(26, 38.4, 2.3) + eye(38, 38.4, 2.3) + blush(21.6, 43) + blush(42.4, 43) + pth('M29 41.4h6l-3 4.4Z', '#f08a3a')) +
        g('gzx-bt', pth('M13.5 36.5' + ZIG + 'C50.5 48 42.5 56 32 56S13.5 48 13.5 36.5Z', '#fbf1dc') + dot([[21, 47], [42.4, 48.6], [33, 52]])) +
        g('gzx-tp', pth('M50.5 36.5C50.5 24 42.5 7 32 7S13.5 24 13.5 36.5' + ZIG + 'Z', '#fbf1dc') + dot([[40, 20], [44.5, 28], [29, 13]]) + ell(23.6, 24, 2.4, 5, '#fff', ' transform="rotate(20 23.6 24)"')) +
        g('gzx-wh', stk('M13.5 36.5' + ZIG, '#fbf1dc', 1.6) + '<path class="gzx-cr" d="M13.5 36.5' + ZIG + '" fill="none" stroke="#a8875a" stroke-width="1.6" stroke-linejoin="round" stroke-dasharray="50" stroke-dashoffset="50"/>'); };
    function eggIn(x) {
      const { c, k, av, a } = x, S = Math.max(40, c.r * 1.72), D = 2750, d = side(c, S), E = { x: c.x, y: c.y - c.r * 0.9 - S * 0.375 }, OPEN = 0.29;
      toss(spr(hatchEgg()), a, E, S, S, { r0: -200, r1: 0, lift: 60 }, (el) => {
        el.style.transformOrigin = '50% 87.5%';   // 站在头顶上晃
        const F = (t, y, r, sx, sy, o) => kf(at(E.x, E.y + y, S, S, ' rotate(' + r + 'deg) scale(' + (sx || 1) + ',' + (sy || 1) + ')'), t, o), off = 0.7, hop = Array.from({ length: 11 }, (_, i) => { const u = i / 10, X = -d * c.r * 2.3 * u, Y = -4 * c.r * 0.95 * u * (1 - u) + c.r * 1.5 * u * u; return kf(at(E.x + X, E.y + Y, S, S, ' rotate(' + N(-d * 16 * u) + 'deg)'), off + 0.3 * u, { opacity: u > 0.75 ? N((1 - u) / 0.25) : 1, easing: 'linear' }); });
        settle(el, [F(0, 0, 0), F(0.02, 1, 0, 1.12, 0.86), F(0.05, 0, 0, 0.96, 1.05), F(0.08, 0, 0), F(0.12, 0, -11), F(0.17, 0, 10), F(0.215, 0, -8), F(0.25, 0, 6), F(0.275, 0, 0, 1.06, 0.93), F(OPEN + 0.03, 0, 0, 0.95, 1.08), F(0.36, 0, 0), F(0.42, 0, 0), F(0.445, 0, -5, 1.05, 0.94), F(0.475, 0, 0), F(0.53, 0, 0), F(0.555, 0, 5, 1.05, 0.94), F(0.585, 0, 0), F(0.64, 0, 0), F(0.675, 1, 0, 1.12, 0.84), ...hop], { duration: D });
        const P = (q, fr) => part(el, q, fr.map(([t, y, r, o]) => ({ offset: t, transform: 'translateY(' + y + 'px) rotate(' + (r || 0) + 'deg)', opacity: o == null ? 1 : o })), { duration: D }), tp = el.querySelector('.gzx-tp');
        tp.style.transformBox = 'fill-box'; tp.style.transformOrigin = '50% 100%';
        part(el, '.gzx-cr', [[0, 50], [0.1, 50], [0.26, 0], [1, 0]].map(([t, v]) => ({ offset: t, strokeDashoffset: v })), { duration: D });
        P('.gzx-wh', [[0, 0], [OPEN - 0.004, 0], [OPEN, 0, 0, 0], [1, 0, 0, 0]]);
        P('.gzx-tp', [[0, 0], [OPEN - 0.004, 0], [OPEN + 0.035, -26, -9], [0.37, -16, 9], [0.4, -18, 7], [0.445, -15, 9], [0.475, -18, 7], [0.555, -15, 5], [0.585, -18, 7], [1, -18, 7]]);
        P('.gzx-ck', [[0, 0], [OPEN - 0.004, 0], [OPEN + 0.045, -15], [0.37, -11], [0.4, -13], [0.445, -10], [0.475, -13], [0.555, -10], [0.585, -13], [1, -13]]);
        later(D * OPEN, () => particles(E.x, E.y + S * 0.08, 6, ['#fbf1dc', '#efe4cc'], { shape: 'petal', spread: [200, 340], dist: [16, 32], size: [4, 7], grav: 26, dur: 560 }, k));
        [0.445, 0.555].forEach((t, i) => later(D * t, () => hearts(E.x + (i ? 0.5 : -0.5) * S, E.y - S * 0.2, 1, '#f2788a', k * 0.85)));
        pose(av, [[0], [0.02, 'translateY(2px) scale(1.05,.94)'], [0.06, 'scale(.99,1.02)'], [0.09], [0.12, 'rotate(-3deg)'], [0.17, 'rotate(3deg)'], [0.215, 'rotate(-2deg)'], [0.25], [0.64], [0.69, 'translateY(3px) scale(1.07,.92)'], [0.75, 'translateY(-3px) scale(.98,1.03)'], [0.81], [1]], D);
        later(D * 0.6, () => cheeks(c, 1050));
      });
      h.sfx('peggh', FLY);
    }

    /* 叫醒（对机器人）：公鸡站在头顶打鸣，机器人没反应；低头当当当一通啄，机器人一个激灵弹起来，把鸡也掀飞了 */
    function roosterX(x) {
      const { c, k, av, a } = x, S = c.r * 2.05, D = 3000, d = 1, ft = { x: c.x + d * c.r * 0.5, y: c.y - c.r * 0.86 }, E = { x: ft.x, y: ft.y - S * 0.39 }, PK = [0.41, 0.465, 0.52, 0.575, 0.63], UP = 0.665, fl = ' scale(-1,1)';
      const T = (t, r, dx, dy, o) => kf(at(E.x + (dx || 0), E.y + (dy || 0), S, S, ' rotate(' + N(r) + 'deg)' + fl), t, o);
      toss(spr(draw.rooster()), a, E, S, S, { r0: 360, r1: 0, flip: true }, (el) => {
        el.style.transformOrigin = '50% 89%';
        const fly = Array.from({ length: 11 }, (_, i) => { const u = i / 10; return kf(at(E.x + c.r * 2.6 * u, E.y - 4 * c.r * 1.3 * u * (1 - u) - c.r * 0.6 * u + c.r * 1.3 * u * u, S, S, ' rotate(' + N(-20 + 400 * u) + 'deg)' + fl), UP + 0.23 * u, { opacity: u > 0.75 ? N((1 - u) / 0.25) : 1, easing: 'linear' }); });
        settle(el, [T(0, 0), kf(at(E.x, E.y, S, S, fl + ' scale(1.14,.84)'), 0.02), kf(at(E.x, E.y, S, S, fl + ' scale(.95,1.06)'), 0.045), T(0.07, 0), T(0.1, 16), T(0.13, 10), T(0.15, 18), T(0.18, 12), T(0.2, 18), T(0.23, 0), T(0.27, -30), T(0.33, -34), T(0.36, -8, 0, 0, { easing: 'ease-in' }),
          ...PK.flatMap((t, i) => [T(t, -63), T(t + 0.027, i === 4 ? -30 : -22, 0, 0, { easing: 'ease-in' })]), ...fly, T(1, 0, 0, 0, { opacity: 0 })].filter((f, i, l) => i === 0 || f.offset > l[i - 1].offset), { duration: D });
        [0.1, 0.16].forEach((t) => later(D * t, () => arcs(E.x - S * 0.5, E.y - S * 0.3, -1, '#c9a96e', 1, k)));
        const hitX = c.x - c.r * 0.72, hitY = c.y - c.r * 0.66;
        PK.forEach((t, i) => later(D * t, () => { sparks(hitX, hitY, i % 2 ? '#ffd35c' : '#e9b949', k * 0.75); if (i === 4) burst(hitX, hitY, 34 * k); }));
        pose(av, [[0], [0.02, 'translateY(3px) scale(1.07,.92)'], [0.05, 'scale(.98,1.03)'], [0.08], [0.4], ...PK.flatMap((t, i) => [[t + 0.004, 'translate(' + 3 + 'px,3px) rotate(' + (4 + i) + 'deg) scale(1.08,.9)', 'ease-out'], [t + 0.03, 'rotate(' + (2 + i) + 'deg)', 'ease-in']]).slice(0, -1),
          [UP, 'translateY(5px) scale(1.24,.72)', 'ease-out'], [UP + 0.03, 'translateY(' + N(-c.r * 0.7) + 'px) scale(.84,1.24)', 'ease-out'], [UP + 0.075, 'translateY(' + N(-c.r * 1.1) + 'px) scale(1.02,1) rotate(180deg)', 'ease-in'], [UP + 0.13, 'translateY(' + N(-c.r * 0.35) + 'px) rotate(360deg)', 'ease-in'], [UP + 0.155, 'translateY(4px) scale(1.24,.74) rotate(360deg)', 'ease-out'], [UP + 0.19, 'translateY(-4px) scale(.94,1.08) rotate(360deg)'], [UP + 0.225, 'scale(1.04,.97) rotate(360deg)'], [UP + 0.25, 'rotate(360deg)'],
          ...Array.from({ length: 6 }, (_, i) => [0.925 + i * 0.01, 'translateX(' + (i % 2 ? 3 : -3) + 'px) rotate(360deg)', 'linear']), [1, 'rotate(360deg)']], D);
        later(D * UP, () => { particles(c.x, c.y, 9, ['#ffd35c', '#fff6d0', '#8fd0ee'], { dist: [34, 58], size: [4, 7], grav: 10, dur: 520 }, k); particles(E.x, E.y, 5, ['#f7e3b5', '#3f5f8f', '#c9a96e'], { shape: 'petal', dist: [30, 60], size: [7, 11], grav: 44, dur: 900 }, k); });
        later(D * (UP + 0.155), () => puff(c.x, c.y + c.r, 0, k));
        later(D * 0.85, () => steam(c.x, c.y - c.r, k * 0.8));
      });
      h.sfx('proosterx', FLY);
    }

    /* 鼓掌（对机器人）：两只手把机器人夹在中间拍，最后一下拍成一张纸片，晃晃悠悠，「噗」地又鼓回来 */
    const palm = () => rect(11.6, 45.6, 16, 9.4, 3.4, '#3f5f8f', ' stroke="#2c456b" stroke-width="1.2"') + ell(24.4, 39, 3.6, 6.4, '#f6cda2', ' transform="rotate(-14 24.4 39)" stroke="#d99d6c" stroke-width="1.2"') + rect(13, 18.6, 13, 28.4, 6.4, '#f6cda2', ' stroke="#d99d6c" stroke-width="1.2"') + stk('M17.4 21.4v7.4M21.6 21.4v7.4', '#e2a979', 1.9) + rect(22.4, 35, 3, 9, 1.5, '#f6cda2');
    function clapX(x) {
      const { c, k, av, a } = x, HH = c.r * 2.5, HW = HH * 24 / 40, D = 2800, OFF = 0.63;
      // [时刻, 横着多宽, 竖着多高, 手离得多远（0 = 贴着）, 缓动]
      const K = [[0, 1, 1, 0.75], [0.05, 1, 1, 0.95, 'ease-in'], [0.11, 0.66, 1.16, 0], [0.13, 0.64, 1.18, 0], [0.2, 1.08, 0.95, 0.85], [0.23, 1, 1, 0.9, 'ease-in'], [0.29, 0.56, 1.22, 0], [0.31, 0.54, 1.24, 0], [0.38, 1.1, 0.94, 0.9], [0.44, 1, 1, 1.35, 'ease-in'], [0.49, 0.2, 1.3, 0], [0.51, 0.24, 1.26, 0], [0.53, 0.18, 1.3, 0], [0.55, 0.23, 1.26, 0], [0.58, 0.2, 1.28, 0], [OFF, 0.22, 1.24, 0.8]];
      let got = 0;
      [1, -1].forEach((m) => {   // m = 1 左手、-1 右手
        const X = (s, gap) => c.x - m * (c.r * s + HW * 0.4 + gap * c.r * 0.8), y = c.y + c.r * 0.22, rot = (gap) => ' rotate(' + N(-m * gap * 13) + 'deg)' + (m < 0 ? ' scale(-1,1)' : '');
        toss(spr(palm(), '7 16 24 40'), a, { x: X(1, 0.75), y }, HW, HH, { r0: -120 * m, r1: -m * 9.75, lift: m > 0 ? 90 : 66, flip: m < 0 }, (el) => {
          settle(el, K.map(([t, s, , gap, e]) => kf(at(X(s, gap), y, HW, HH, rot(gap)), t, { easing: e || 'ease-in-out' })).concat([kf(at(X(0.22, 1.9), y - 10 * k, HW, HH, rot(1.9)), 0.72, { opacity: 0 }), kf(at(X(0.22, 1.9), y - 10 * k, HW, HH, rot(1.9)), 1, { opacity: 0 })]), { duration: D });
          if (got++) return;
          const sway = [[0.68, 9, -1], [0.73, -13, 2], [0.78, 11, 5], [0.825, -7, 7], [0.855, 0, 7]];
          pose(av, K.map(([t, s, sy, , e]) => [t, 'scale(' + s + ',' + sy + ')', e]).concat(sway.map(([t, r, y0]) => [t, 'translateY(' + y0 + 'px) rotate(' + r + 'deg) scale(.22,1.2)']), [[0.875, 'scale(.16,1.26)', 'ease-out'], [0.9, 'scale(1.34,.84)'], [0.93, 'scale(.9,1.08)'], [0.96, 'scale(1.05,.97)'], [0.985], [1]]), D);
        });
      });
      [0.11, 0.29, 0.49].forEach((t, i) => later(FLY + D * t, () => { sparks(c.x, c.y - c.r * 1.12, '#e9b949', k); if (i === 2) { sparks(c.x, c.y + c.r * 1.3, '#e9b949', k); burst(c.x, c.y - c.r * 1.1, 38 * k); } }));
      later(FLY + D * 0.885, () => { puff(c.x - c.r, c.y, -1, k * 1.2); puff(c.x + c.r, c.y, 1, k * 1.2); });
      h.sfx('pclapx', FLY);
    }

    /* 电源（对真人）：没电了，蔫蔫的；给你插上，电一格一格充满，精神了，蹦一下 */
    const BATT = g('gzx-bt', rect(3, 4, 50, 24, 6, '#fffaf1', ' stroke="' + CL + '" stroke-width="2.6"') + rect(54.4, 11, 4.6, 10, 2, CL)) + [0, 1, 2, 3].map((i) => g('gzx-b' + i, rect(7.6 + i * 10.6, 8.4, 8.8, 15.2, 2.4, ['#e8604c', '#f0a93a', '#a9c65a', '#6fae57'][i]))).join('');
    function plugIn(x) {
      const { c, k, av, a } = x, D = 3950, r = c.r, d = c.x - r * 5.2 < 2 && innerWidth > c.x * 2 ? -1 : 1, sw = Math.max(34, r * 2.05), sh = sw * 26 / 48, S = { x: c.x - d * r * 2.3, y: c.y + r * 0.9 }, pw = sw * 22 / 48, ph = pw * 32 / 22, hw = Math.max(26, r * 1.6), hh = hw * 36 / 45, sx = S.x - sw * 0.11, in0 = S.y - ph * 0.46 + sh * 0.1, IN = 0.2, FULL = 0.62;
      const plug = mixer([[0, d * r * 0.1, -r * 1.7, 16 * d], [0.05, d * r * 0.1, -r * 1.7, 16 * d], [0.12, 0, -r * 1.05, 0], [0.16, 0, -r * 1.12, 0], [IN, 0, 0, 0], [0.215, 0, 1.5, 0], [0.235, 0, 0, 0], [1, 0, 0, 0]]);
      toss(spr(STRIP, '0 2 48 26'), a, S, sw, sh, { r0: -30 * d, r1: 0 }, (el) => {
        const f = (y, s1, s2) => at(S.x, S.y + y, sw, sh, ' scale(' + s1 + ',' + (s2 || s1) + ')'), out = 0.9;
        settle(el, [kf(f(0, 1), 0), kf(f(2, 1.12, 0.82), 0.01), kf(f(-2, 0.96, 1.06), 0.034), kf(f(0, 1), 0.052), kf(f(0, 1), IN), kf(f(1.5, 1.08, 0.86), IN + 0.015), kf(f(0, 1), IN + 0.045), kf(f(0, 1), out), kf(f(4 * k, 0.75), 0.97, { opacity: 0 }), kf(f(4 * k, 0.75), 1, { opacity: 0 })], { duration: D });
        puff(S.x, S.y + sh * 0.5, 0, k * 0.7);
        const ts = Array.from({ length: 101 }, (_, i) => i / 100), pl = box(spr(PLUG, '0 0 22 32'), pw, ph), pp = (t) => { const [dx, dy, ro] = plug(t); return { x: sx + dx, y: in0 + dy, r: ro }; }, fade = (t) => (t > out ? Math.max(0, 1 - (t - out) * 16) : t < 0.05 ? t / 0.05 : 1);
        done(pl.animate(ts.map((t) => { const p = pp(t); return { offset: t, easing: 'linear', opacity: fade(t), transform: at(p.x, p.y, pw, ph, ' rotate(' + N(p.r) + 'deg)') }; }), { duration: D, fill: 'both' }), pl);
        const hd = box(spr(hand(), '0 0 45 36'), hw, hh), gone = mixer([[0, 0, 0], [0.235, 0, 0], [0.32, 1, 0.5], [1, 1, 0.5]]);
        done(hd.animate(ts.map((t) => { const p = pp(t), [g0, up] = gone(t); return { offset: t, easing: 'linear', opacity: t < 0.05 ? t / 0.05 : t > 0.27 ? Math.max(0, 1 - (t - 0.27) * 22) : 1, transform: at(p.x - d * (hw * 0.44 + g0 * r * 1.3), p.y + ph * 0.02 - up * r * 0.8, hw, hh, ' rotate(' + N(p.r * 0.5) + 'deg) scale(' + -d + ',1)') }; }), { duration: D, fill: 'both' }), hd);
        // 电线：插头屁股到身边；插上以后一颗颗电往这边跑
        const L = Math.min(S.x, c.x) - r * 3, T = c.y - r * 3.4;
        sky(L, T, Math.abs(S.x - c.x) + r * 6, r * 6.6, D, (q, sec) => {
          const t = sec * 1000 / D, al = fade(t); if (al <= 0) return;
          const p = pp(t), an = (p.r - 90) * Math.PI / 180, x0 = p.x + Math.cos(an) * ph * 0.44, y0 = p.y + Math.sin(an) * ph * 0.44, x1 = c.x - d * r * 0.86, y1 = c.y + r * 0.62;
          const P = (u) => { const m = 1 - u, ax = x0 + Math.cos(an) * r * 0.9, ay = y0 + Math.sin(an) * r * 0.9, bx = x1 - d * r * 0.7, by = y1 + r * 0.9; return [m * m * m * x0 + 3 * m * m * u * ax + 3 * m * u * u * bx + u * u * u * x1, m * m * m * y0 + 3 * m * m * u * ay + 3 * m * u * u * by + u * u * u * y1]; };
          q.globalAlpha = al;
          [[CREAM, 4.4], ['#22313f', 0]].forEach(([col, add]) => { q.strokeStyle = col; q.lineWidth = Math.max(2.4, r * 0.16) + add; q.beginPath(); for (let i = 0; i <= 24; i++) { const v = P(i / 24); q[i ? 'lineTo' : 'moveTo'](v[0], v[1]); } q.stroke(); });
          for (let i = 0; i < 5; i++) { const t0 = IN + 0.02 + i * 0.082, u = (t - t0) / 0.085; if (u > 0 && u < 1) { const v = P(u); star4(q, v[0], v[1], r * 0.46, '#ffd35c'); star4(q, v[0], v[1], r * 0.24, '#fffdf0'); } }
          q.globalAlpha = 1;
        });
        // 头顶的电池
        const bw = r * 1.6, bh = bw * 32 / 62, by = c.y - r - bh * 0.78, bt = box(spr(BATT, '0 0 62 32'), bw, bh), B = (t, y, s1, s2, o) => kf(at(c.x, by + y, bw, bh, ' scale(' + s1 + ',' + s2 + ')'), t, { opacity: o == null ? 1 : o });
        const tk = [0.305, 0.39, 0.47, 0.55];
        done(bt.animate([B(0, 4, 0.5, 0.5, 0), B(0.03, 4, 0.5, 0.5, 0), B(0.07, 0, 1.1, 1.1), B(0.1, 0, 1, 1), ...tk.flatMap((t) => [B(t, 0, 1, 1), B(t + 0.02, -1, 1.1, 1.12), B(t + 0.055, 0, 1, 1)]), B(FULL, 0, 1, 1), B(FULL + 0.035, -r * 0.5, 1.08, 1.08), B(FULL + 0.1, 0, 1.06, 0.92), B(FULL + 0.13, 0, 1, 1), B(0.84, 0, 1, 1), B(0.9, -6 * k, 0.9, 0.9, 0), B(1, -6 * k, 0.9, 0.9, 0)], { duration: D, fill: 'both' }), bt);
        tk.forEach((t, i) => part(bt, '.gzx-b' + i, (i ? [[0, 0], [t - 0.001, 0], [t + 0.012, 1], [1, 1]] : [[0, 1], [0.1, 1], [0.13, 0.15], [0.16, 1], [0.19, 0.15], [0.22, 1], [0.25, 0.15], [t, 0.15], [t + 0.012, 1], [1, 1]]).map(([o, v]) => ({ offset: o, opacity: v })), { duration: D }));
        const lo = (n) => 'translateY(' + N(4 - n) + 'px) rotate(' + N(-8 * d * (1 - n / 4)) + 'deg) scale(' + N(1.04 - 0.01 * n) + ',' + N(0.92 + 0.02 * n) + ')', jy = -r * 0.62;
        pose(av, [[0], [0.05, lo(0)], [0.13, 'translateY(5px) rotate(' + -9.5 * d + 'deg) scale(1.05,.9)'], [0.21, lo(0)], [IN + 0.02, lo(0)], ...tk.flatMap((t, i) => [[t, lo(i)], [t + 0.02, 'translateY(-2px) rotate(' + N(-6 * d * (1 - i / 4)) + 'deg) scale(.97,1.05)'], [t + 0.055, lo(i + 1)]]), [FULL, 'translateY(3px) scale(1.08,.9)', 'ease-out'], [FULL + 0.035, 'translateY(' + N(jy) + 'px) scale(.95,1.07)', 'ease-in'], [FULL + 0.07, 'translateY(2px) scale(1.1,.9)', 'ease-out'], [FULL + 0.105, 'translateY(' + N(jy * 0.62) + 'px) scale(.97,1.05)', 'ease-in'], [FULL + 0.14, 'translateY(1px) scale(1.07,.94)'], [FULL + 0.17, 'scale(.98,1.02)'], [FULL + 0.2], [1]], D);
        const G = (g0, b) => 'grayscale(' + g0 + ') brightness(' + b + ')';
        av.animate([[0, 0, 1], [0.05, 0.6, 0.88], [IN + 0.05, 0.6, 0.88], ...tk.flatMap((t, i) => [[t, 0.6 - i * 0.15, 0.88 + i * 0.03], [t + 0.02, 0.4 - i * 0.12, 1.04], [t + 0.055, 0.45 - i * 0.15, 0.91 + i * 0.03]]), [1, 0, 1]].map(([t, g0, b]) => ({ offset: t, filter: G(N(Math.max(0, g0)), N(b)), easing: 'linear' })), { duration: D });
        later(D * IN, () => particles(sx, S.y - sh * 0.4, 5, ['#ffd35c', '#fff6d0'], { spread: [200, 340], dist: [12, 26], size: [3, 5], grav: 12, dur: 380 }, k));
        later(D * FULL, () => { hearts(c.x, c.y - r * 1.2, 3, '#f2788a', k); cheeks(c, 1250); });
      });
      h.sfx('pplug', FLY);
    }

    const RUN = { tea: teaIn, pinch: pinchIn, pinchx: pinchX, ufo: ufoIn, ufox: ufoX, fire: fireIn, firex: fireX, koi: koiIn, skate: skateIn, skatex: skateX, plugx: plugX, plug: plugIn, eggh: eggIn, hammerh: hammerIn, roosterx: roosterX, clapx: clapX };
    /* 只有一套的（奶茶、锦鲤、拔电源）：联机里人刚走、座位换成机器人那一下可能对不上，有哪套演哪套。
     * a = 谁扔的头像中心、c = 挨的人的头像 { x, y, r }、av = 他的头像元素、bot = 是不是机器人。返回动画多长（给机器人的回应往后排） */
    function faceId(q) {   // 这是哪个头像：牌桌上写在 data-v 里；商店里只有图，拿图去认
      const v = q && q.parentNode.getAttribute('data-v'), A = root.GongzhuAvatars; if (v || !q || !A) return (v || '').replace('svg:', '');
      const t = document.createElement('i'); return Object.keys(A.byId).find((id) => { t.innerHTML = A.svg(id); return t.innerHTML === q.outerHTML; });
    }
    function play(prop, o) {
      const c = o.c, k0 = prop + (o.bot ? 'x' : ''), kind = RUN[k0] ? k0 : RUN[prop] ? prop : prop + 'x', max = o.big || 1.1;
      const q = o.av.querySelector('.gz-av-face > svg, .gzsh-face > svg'), m = FACE[o.bot && !o.av.querySelector('[data-v]') ? 'bot' : faceId(q)] || FACE.bot, R = (q && q.getBoundingClientRect().width / 2) || c.r * 0.94;
      c.f = { r: R, mx: m[0], ey: m[1], cy: m[2], cx: m[3], my: m[4], s: m[5], ox: m[6] || m[0], x: (u) => c.x + (u - 32) / 32 * R, y: (u) => c.y + (u - 32) / 32 * R };
      RUN[kind]({ a: o.a, c, av: o.av, bot: o.bot, big: max, k: Math.max(0.75, Math.min(max, c.r / 26)), d2: c.x > innerWidth / 2 ? -1 : 1 });
      return Math.max(0, CD_LEN[kind][0] - FLY - 1000);   // 机器人等自己这一出演完了再回话
    }
    return { play };
  }

  root.GongzhuEmoX = { KEYS, SETS, ONE, ALL, SHELF, ALT, NAMES, REPLY, CD_LEN, DRAW, DRAWX, create, __art: { hand, ufo, board, SHADES, STRIP, PLUG, TUBE, TUBE_F, HEART, SOOT, FACE } };
})(window);
