/* 拱猪 · 图标表（2026-12-25 用户：每个名称只对应一个图标，全游戏哪里出现都是同一张）
 *
 * 同一个名称要画图标，一律从这里取，别在各页面里另画一份；加新名称先看这里有没有、和已有的撞不撞脸。
 *  · GZIC.p.名字      24×24 的线条（只有里面的 path），外面那层 svg 由各处自己的样式管
 *  · GZIC.svg(名字)   同一张，自带线宽 1.7，颜色跟着字；GZIC.ink(名字) 固定用墨色（底色是金、黑的地方）
 *  · GZIC.big(名字)   同一张放进任务页 / 新手任务那种 44×44 的格子，线和旁边的彩图一样细
 *  · GZIC.vip() / vipTag() / crown() / heart() / bowl() / ad() / rank(i) / best() / novice()   彩色的
 * 几组容易混的：名次才用挂绶带的奖牌，勋章是带下摆的圆花；金冠只给大满贯，会员是菱形猪鼻；礼盒只给「新手」，礼包是红包 */
(function (root) {
  'use strict';

  const RED = '#b4392c', INK = '#1d1b18';
  const CAL = '<rect x="3.2" y="5" width="17.6" height="15.6" rx="4.8"/><path d="M3.3 9.7h17.4M8.2 3v3.7M15.8 3v3.7"/>';
  const BOARD = '<rect x="3.2" y="4.6" width="17.6" height="12.8" rx="2.2"/><path d="M12 4.6v12.8M8 17.4l-1.3 3M16 17.4l1.3 3"/>';
  const BOT = '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.5"/><circle cx="12" cy="4" r="1.2"/><path d="M9.3 13h.01M14.7 13h.01"/><path d="M3 12.5v3M21 12.5v3"/>';
  const DOOR = '<path d="M13.5 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20h7"/><path d="M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>';
  const SPIN = '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4"/><path d="M19.6 4.2v4.2h-4.2"/>';
  const p = {
    // 主页面 / 菜单
    sign: CAL + '<g fill="currentColor" stroke="none"><ellipse cx="9.4" cy="15.1" rx="1.6" ry="2.45"/><ellipse cx="14.6" cy="15.1" rx="1.6" ry="2.45"/></g>',   // 日历自己就是猪鼻子，里面只有两个大鼻孔、不再套圈（和「复盘」一个画法，2026-12-25 用户）
    makeup: CAL + '<path d="M12 12.4v5.4M9.3 15.1h5.4" stroke="' + RED + '" stroke-width="1.9"/>',   // 补签：同一本日历 + 红加号
    task: '<rect x="5" y="4.8" width="14" height="15.7" rx="2.4"/><path d="M9 4.8V4a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 4v.8a1.2 1.2 0 0 1-1.2 1.2h-3.6A1.2 1.2 0 0 1 9 4.8z"/><path d="m8.8 13.4 2.3 2.3 4.3-4.7"/>',
    shop: '<path d="M5 8h14l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M9 10V6.8a3 3 0 0 1 6 0V10"/>',
    code: '<path d="M3.5 9V7.1A1.6 1.6 0 0 1 5.1 5.5h13.8a1.6 1.6 0 0 1 1.6 1.6V9a3 3 0 0 0 0 6v1.9a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6V15a3 3 0 0 0 0-6z"/><path d="M14.5 8.6v1.3M14.5 11.4v1.3M14.5 14.2v1.3"/>',
    tut: '<path d="M4 5.5c2.6-1 5.4-1 8 .6v13c-2.6-1.6-5.4-1.6-8-.6z"/><path d="M20 5.5c-2.6-1-5.4-1-8 .6v13c2.6-1.6 5.4-1.6 8-.6z"/>',
    adv: '<path d="M3.6 11.6c2.9-1 5.8-1 8.4.5v8.6c-2.6-1.5-5.5-1.5-8.4-.5z"/><path d="M20.4 11.6c-2.9-1-5.8-1-8.4.5v8.6c2.6-1.5 5.5-1.5 8.4-.5z"/><path d="M7 5.7S9 2.7 12 2.7s5 3 5 3-2 3-5 3-5-3-5-3z"/><circle cx="12" cy="5.7" r=".9" fill="currentColor" stroke="none"/>',   // 明牌教程：教程那本书 + 「明牌」牌面上那只眼睛
    set: '<path d="M10.19 5.24L10.37 2.74L13.63 2.74L13.81 5.24A7 7 0 0 1 15.5 5.94L17.39 4.3L19.7 6.61L18.06 8.5A7 7 0 0 1 18.76 10.19L21.26 10.37L21.26 13.63L18.76 13.81A7 7 0 0 1 18.06 15.5L19.7 17.39L17.39 19.7L15.5 18.06A7 7 0 0 1 13.81 18.76L13.63 21.26L10.37 21.26L10.19 18.76A7 7 0 0 1 8.5 18.06L6.61 19.7L4.3 17.39L5.94 15.5A7 7 0 0 1 5.24 13.81L2.74 13.63L2.74 10.37L5.24 10.19A7 7 0 0 1 5.94 8.5L4.3 6.61L6.61 4.3L8.5 5.94A7 7 0 0 1 10.19 5.24z"/><circle cx="12" cy="12" r="3"/>',
    stat: '<path d="M4 20.2h16"/><rect x="5.4" y="11.5" width="3.4" height="8.7" rx=".8"/><rect x="10.3" y="5" width="3.4" height="15.2" rx=".8"/><rect x="15.2" y="8.6" width="3.4" height="11.6" rx=".8"/>',
    medal: '<path d="M8.4 13.6L7 21l5-2.9 5 2.9-1.4-7.4"/><circle cx="12" cy="8.9" r="6.2"/><path d="M12 6l.8 1.9 2.1.2-1.6 1.4.5 2.1-1.8-1.1-1.8 1.1.5-2.1-1.6-1.4 2.1-.2z" fill="currentColor" stroke-width=".7"/>',
    led: '<path d="M6 3.6h12v16.8l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z"/><path d="M9.2 8.4h5.6M9.2 12h5.6"/>',
    pen: '<path d="m5 19 .9-3.8L15.8 5.3a1.9 1.9 0 0 1 2.7 0l.2.2a1.9 1.9 0 0 1 0 2.7L8.8 18.1z"/><path d="m14.3 6.8 2.9 2.9"/>',
    acct: '<circle cx="8" cy="8.2" r="3"/><path d="M3.2 17.6c.3-3 2.3-4.6 4.8-4.6 1 0 1.9.2 2.6.7"/><path d="M13.2 11.2h7l-2.2-2.2M20.8 16.2h-7l2.2 2.2"/>',   // 切换账号
    gift: '<rect x="5" y="3" width="14" height="18" rx="2.2"/><path d="M5 7.4c1.2 1.1 2.5 1.9 3.9 2.3M19 7.4c-1.2 1.1-2.5 1.9-3.9 2.3"/><ellipse cx="12" cy="11.2" rx="3.3" ry="2.5"/><path d="M10.9 11v.4M13.1 11v.4"/>',   // 礼包：红包，猪鼻封口
    // 牌局里
    score: BOARD + '<path d="M5.9 11h3.6M7.7 9.2v3.6M14.5 11h3.6"/>',   // 分数、每局得分：计分牌，左加右减
    zero: BOARD + '<rect x="6.1" y="8.3" width="3" height="5.4" rx="1.5" stroke-width="1.5"/><rect x="14.9" y="8.3" width="3" height="5.4" rx="1.5" stroke-width="1.5"/>',   // 分数清零：同一块牌翻成两个 0
    restart: SPIN,
    game: '<rect x="3.5" y="7" width="8" height="12" rx="1.6" transform="rotate(-14 7.5 13)" fill="#fffdf8"/><rect x="8" y="5.5" width="8" height="12" rx="1.6" fill="#fffdf8"/><rect x="12.5" y="7" width="8" height="12" rx="1.6" transform="rotate(14 16.5 13)" fill="#fffdf8"/>',   // 对局
    hand: '<rect x="3" y="12.6" width="5.4" height="7.6" rx="1.3"/><rect x="10.6" y="5" width="10.4" height="15.2" rx="2"/><path d="M15.8 15.3c-2-1.5-2.8-2.4-2.8-3.5a1.45 1.45 0 0 1 2.8-.5 1.45 1.45 0 0 1 2.8.5c0 1.1-.8 2-2.8 3.5z" stroke-width="1.4"/>',   // 手牌大小：一小一大
    bot: BOT,   // 机器人、托管
    unbot: BOT + '<path d="M3 3l18 18"/>',
    sound: '<path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z"/><path fill="none" d="M15.4 9.2a4 4 0 0 1 0 5.6M17.9 6.7a7.5 7.5 0 0 1 0 10.6"/>',
    leave: '<g transform="rotate(180 12 12)">' + DOOR + '</g>',   // 自己离开 / 退出：箭头一律朝左
    kick: DOOR,   // 请别人离开：箭头朝右
    seat: '<path d="M4.5 8.5h14l-3.5-3.5M19.5 15.5h-14l3.5 3.5"/>',   // 换座位
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.6"/>',   // 其他
  };
  const wrap = (box, g, h, cl) => '<svg viewBox="' + box + '"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + g + '" stroke-linecap="round" stroke-linejoin="round">' + h + '</svg>';
  const svg = (k, cl) => wrap('0 0 24 24', 1.7, p[k] || '', cl);
  const ink = (k) => svg(k).replace(/currentColor/g, INK);
  const big = (k) => wrap('0 0 44 44', 1.24, '<g transform="translate(4 4) scale(1.5)">' + p[k] + '</g>').replace(/currentColor/g, INK);

  // 渐变要有各自的 id：同一页会同时画好几颗，头一颗藏起来时，借它颜色的那几颗就没色了
  let seq = 0;
  const lg = (id, x2, stops) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + x2 + '" y2="1">' + stops.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
  const art = (box, h, cl) => '<svg viewBox="' + box + '"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true">' + h + '</svg>';

  // 会员：黑金菱形 + 金猪鼻，配色取自会员卡；猪币是圆的、它是菱形，小到一行字高也分得开
  function vip(cl) {
    const n = ++seq, k = 'gzicK' + n, g = 'gzicG' + n;
    return art('0 0 40 40', '<defs>' + lg(k, 1, [[0, '#4a4036'], [.5, '#211c17'], [1, '#0f0d0b']]) + lg(g, 1, [[0, '#f6e2a6'], [.5, '#d0a245'], [1, '#9a7222']]) + '</defs>' +
      '<rect x="7" y="7" width="26" height="26" rx="5" transform="rotate(45 20 20)" fill="url(#' + k + ')" stroke="url(#' + g + ')" stroke-width="2.4"/><ellipse cx="20" cy="20" rx="8.2" ry="6" fill="url(#' + g + ')"/>' +
      '<ellipse cx="17.1" cy="20" rx="1.6" ry="2.4" fill="#211c17"/><ellipse cx="22.9" cy="20" rx="1.6" ry="2.4" fill="#211c17"/>', cl);
  }
  // 名字旁边那颗小的只画猪鼻：菱形和三档颜色在 gongzhu-shop-pv.css 的 .gzvn-cr
  const vipTag = () => art('0 0 30 30', '<ellipse class="n" cx="15" cy="15" rx="7.4" ry="5.6"/><ellipse class="h" cx="12.3" cy="15" rx="1.5" ry="2.4"/><ellipse class="h" cx="17.7" cy="15" rx="1.5" ry="2.4"/>');

  // 大满贯：渐变金、五个尖、珍珠；正中一颗红方块，冠箍上红桃居中、草花左、黑桃右
  function crown() {
    const n = ++seq, g = 'gzicC' + n, b = 'gzicB' + n;
    const pearl = (x, y, r, w) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fffaf0" stroke="#a9823a" stroke-width="' + w + '"/>';
    return art('0 0 160 124', '<defs>' + lg(g, 0, [[0, '#f6e2a4'], [.55, '#d9b062'], [1, '#a9823a']]) + lg(b, 0, [[0, '#e8c97c'], [1, '#9c7731']]) + '</defs>' +
      '<path d="M20 94 11 36 47 64 80 16 113 64 149 36 140 94Z" fill="url(#' + g + ')" stroke="#8a6526" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M26 88 20 50 47 70 80 30 113 70 140 50 134 88Z" fill="none" stroke="#fff4d2" stroke-width="1.5" opacity=".55" stroke-linejoin="round"/>' +
      '<path d="M80 36 90 52 80 68 70 52Z" fill="#b4392c" stroke="#7a1e1a" stroke-width="1.5"/><path d="M80 40 85 50 80 52Z" fill="#f0a49a" opacity=".8"/>' +
      pearl(11, 33, 6.5, 2) + pearl(80, 12, 7.5, 2) + pearl(149, 33, 6.5, 2) + pearl(47, 61, 3.5, 1.5) + pearl(113, 61, 3.5, 1.5) +
      '<rect x="16" y="92" width="128" height="22" rx="5" fill="url(#' + b + ')" stroke="#8a6526" stroke-width="2.5"/><path d="M22 97H138" stroke="#fff4d2" stroke-width="1.5" opacity=".6"/>' +
      '<path d="M80 111c-6-4.6-10-8-10-12 0-2.8 2.2-5 4.8-5 2.2 0 4 1.3 5.2 3.2 1.2-1.9 3-3.2 5.2-3.2 2.6 0 4.8 2.2 4.8 5 0 4-4 7.4-10 12Z" fill="#b4392c" stroke="#7a1e1a" stroke-width="1.2"/>' +
      '<g fill="#1f1c18"><circle cx="50" cy="99" r="3.3"/><circle cx="46.4" cy="104" r="3.3"/><circle cx="53.6" cy="104" r="3.3"/><path d="M50 102.5 52.6 110h-5.2Z"/></g>' +
      '<path d="M110 95c3.6 3.6 7.2 6 7.2 9.4 0 2.5-2.3 3.8-4.3 2.8-.7-.4-1.3-1-1.7-1.7L112.2 110h-4.4l1-4.5c-.4.7-1 1.3-1.7 1.7-2 1-4.3-.3-4.3-2.8 0-3.4 3.6-5.8 7.2-9.4Z" fill="#1f1c18"/>' +
      '<g fill="#fffaf0"><circle cx="34" cy="103" r="2.6"/><circle cx="65" cy="103" r="2.6"/><circle cx="95" cy="103" r="2.6"/><circle cx="126" cy="103" r="2.6"/></g>');
  }

  // 全红：吃到全红时那颗写着字的大红心
  const heart = () => art('0 0 44 44', '<g transform="translate(2.5 4) scale(.39)"><path d="M50 89C20 67 3 51 3 30 3 15 15 4 29 4c9 0 16 5 21 13 5-8 12-13 21-13 14 0 26 11 26 26 0 21-17 37-47 59Z" fill="' + RED + '" stroke="' + INK + '" stroke-width="4.6" stroke-linejoin="round"/><path d="M21 17c-5 2-8.5 6.5-9 12" stroke="#e8857a" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/>' +
    '<text x="50" y="53" text-anchor="middle" style="font:700 32px/1 \'GZ Serif\',\'Noto Serif SC\',\'Songti SC\',serif;fill:#fffaf0;letter-spacing:1px">全红</text></g>');
  // 救济粮：一碗猪币
  const bowl = () => art('0 0 44 44', '<g fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"><circle cx="15.5" cy="17" r="6.6"/><circle cx="28.5" cy="17" r="6.6"/><circle cx="22" cy="12.5" r="7"/></g><ellipse cx="22" cy="12.7" rx="3.2" ry="2.4" fill="#d6a443" stroke="#a9802f" stroke-width="1"/><path d="M5 20h34c0 8.5-4.6 14.5-10.5 16.5h-13C9.6 34.5 5 28.5 5 20Z" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 25.5c1 3 2.6 5.2 4.8 6.7" fill="none" stroke="#fffdf8" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>');
  // 看广告、广告奖励
  const ad = () => art('0 0 44 44', '<rect x="6" y="9" width="32" height="25" rx="5" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8"/><path d="M18.5 15.5v12l10-6Z" fill="' + RED + '"/><path d="M15 38h14" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>');
  // 名次：挂绶带的奖牌，刻着第几名（0 / 1 / 2 = 第一 / 二 / 三名）
  const MC = [['#f8e7b0', '#d3a33c', '#8a6218', '#5a3508'], ['#fbfbf9', '#b9bec5', '#6b737d', '#3d444d'], ['#f4d0ab', '#c98a55', '#7c4a22', '#5a3508']];
  const rank = (i, box) => art(box || '0 0 28 34', '<path d="M8 1h6l-3 11H5z" fill="#b4392c"/><path d="M20 1h-6l3 11h6z" fill="#8f2c22"/><circle cx="14" cy="21" r="11.4" fill="' + MC[i][1] + '" stroke="' + MC[i][2] + '" stroke-width="1.4"/>' +
    '<circle cx="14" cy="21" r="8.2" fill="none" stroke="' + MC[i][0] + '" stroke-width="1.3"/><text x="14" y="25.4" text-anchor="middle" font-size="12.5" font-weight="700" fill="' + MC[i][3] + '" font-family="GZ Num,Georgia,serif">' + (i + 1) + '</text>');
  // 最高得分：山顶一颗金星
  const best = () => art('0 0 48 48', '<path d="M3.5 41 17.5 20.5l5 6L27 18l17.5 23Z" fill="#3d6b4f" stroke="#234232" stroke-width="2" stroke-linejoin="round"/><path d="M27 18l5.3 7-2.9 1.9-2.6-2.3-2.5 1.8-1.3-1.6Z" fill="#fffdf8" stroke="#234232" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M27 2.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L27 14.3l-4.6 2.5.9-5.2L19.5 8l5.2-.7z" fill="#e3b64a" stroke="#8a6218" stroke-width="1.6" stroke-linejoin="round"/>');
  // 新手：红盒子、金带子
  const novice = () => art('0 0 24 24', '<g stroke="' + INK + '" stroke-width="1.3" stroke-linejoin="round"><path d="M11.5 7.5C9 2.2 4.3 2.8 4.8 5.6c.3 1.9 3.6 2.3 6.7 1.9Zm1 0c2.5-5.3 7.2-4.7 6.7-1.9-.3 1.9-3.6 2.3-6.7 1.9Z" fill="#e9c66e"/>' +
    '<path d="M4.3 11.5h15.4v8a1.7 1.7 0 0 1-1.7 1.7H6a1.7 1.7 0 0 1-1.7-1.7Z" fill="' + RED + '"/><path d="M10 11.5h4v9.7h-4Z" fill="#e9c66e" stroke-width="1"/><rect x="2.8" y="7.8" width="18.4" height="4.2" rx="1.3" fill="#c9483a"/><path d="M10 7.8h4V12h-4Z" fill="#e9c66e" stroke-width="1"/></g>');

  root.GZIC = { p, svg, ink, big, vip, vipTag, crown, heart, bowl, ad, rank, best, novice };
})(typeof window !== 'undefined' ? window : globalThis);
