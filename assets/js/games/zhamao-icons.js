/* 百变小咪 · 图标表（2026-12-26，照拱猪 gongzhu-icons.js 的做法：一个名称只对应一个图标，全游戏哪里出现都是同一张）
 *
 * 同一个名称要画图标，一律从这里取，别在各文件里另画一份；加新名称先看这里有没有、和已有的撞不撞脸。
 *  · ZMIC.p.名字        24×24 的线条（只有里面的 path），外面那层 svg 由各处自己的样式管（.zm-menu-ic / .zm-tool / .zm-icbtn 都是描线、不填色）
 *  · ZMIC.svg(名字, cl)  同一张，自带线宽 1.7，颜色跟着字；ZMIC.ink(名字) 固定用墨色
 *  · ZMIC.big(名字)      同一张放进 44×44 的格子（整页列表 / 任务卡），线和旁边的彩图一样细
 *  · ZMIC.fish() / ctr() / x2() / back()   彩色的：小鱼干、记牌器、×2 红印、整页左上角那个红色返回
 *  · ZMIC.NAMES          名字 → 中文叫法（对照表、调试用）
 * 风格守百变小咪自己的：墨色 #1d1b18 描线、圆头圆角；要带「猫」的地方用爪印 / 猫耳，不借拱猪的猪鼻子。
 * 几组容易混的：「新的一局」是空心圆箭头（restart），「重试」是实心箭头（retry，网络卡用）；排行榜是领奖台（rank），战绩是走势线（stat）；
 *  自己离开 / 离开房间箭头朝左（leave），请别人离开朝右（kick）；兑换码是带骑缝的票（code），门票只在流水里出现、用彩色的票。
 * 这个文件不依赖别的游戏脚本，index.html 里排在 zhamao-art.js 前面。zhamao-netui.js 在加载页守门之前就要用、比它早加载，所以网络那几枚它先自己留一份（画法和这里一样），改的时候两边一起改。
 * 对照表（名称 → 各处现在用的图 → 定用哪枚）：项目文件 puffcat-lessons/icons/，table.js 从源码现取，改了重跑。 */
(function (root) {
  'use strict';
  if (root.ZMIC) return;

  const RED = '#b4392c', INK = '#1d1b18', CREAM = '#fffdf8', DOT = (cx, cy, r) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r || 1.1) + '" fill="currentColor" stroke="none"/>';
  // 设置：八齿齿轮（沿用 zhamao.js 原来那枚）
  const GEAR = (() => {
    const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2); };
    let d = '';
    for (let k = 0; k < 8; k++) { const c = k * 45; d += (k ? 'L' : 'M') + pt(c - 16, 6.6) + 'L' + pt(c - 10, 9.4) + 'L' + pt(c + 10, 9.4) + 'L' + pt(c + 16, 6.6); }
    return '<path d="' + d + 'Z"/><circle cx="12" cy="12" r="2.8"/>';
  })();
  const CAL = '<rect x="3.5" y="5" width="17" height="15.5" rx="3.6"/><path d="M3.6 9.7h16.8M8.3 3v3.6M15.7 3v3.6"/>';
  const BOT = '<rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 4.5V8"/>' + DOT(12, 3.9, 1.2) + '<path d="M9 13v1.2M15 13v1.2M2.5 13v2.5M21.5 13v2.5"/>';
  const BUBBLE = '<path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5h-8l-4 3v-3H5a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 5 6.5Z"/>';
  const DOOR = '<path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14"/>';
  const SPEAK = '<path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z"/>';
  // 爪印：掌垫 + 四颗趾豆，全填色（签到日历里那只、加载页那只都是这个形）
  const PAW = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="currentColor" stroke="none"><path d="M0 1.2C2.2 1.2 3.9 2.6 4.3 4.3 4.6 5.6 3.8 6.7 2.6 6.7 1.7 6.7 1.1 6.3 0 6.3S-1.7 6.7-2.6 6.7C-3.8 6.7-4.6 5.6-4.3 4.3-3.9 2.6-2.2 1.2 0 1.2Z"/>' +
    '<ellipse cx="-4.6" cy="-.6" rx="1.35" ry="1.75" transform="rotate(-25 -4.6 -.6)"/><ellipse cx="-1.75" cy="-3.1" rx="1.4" ry="1.85" transform="rotate(-8 -1.75 -3.1)"/><ellipse cx="1.75" cy="-3.1" rx="1.4" ry="1.85" transform="rotate(8 1.75 -3.1)"/><ellipse cx="4.6" cy="-.6" rx="1.35" ry="1.75" transform="rotate(25 4.6 -.6)"/></g>';

  const p = {
    // ── 主页面 / 菜单 ──
    home: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.5 9.5v10h11v-10"/><path d="M10 19.5v-5h4v5"/>',   // 回到主页面（菜单、暂停、结算、网络卡同一个房子）
    menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
    set: GEAR,
    rules: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6"/>' + DOT(12, 16.9, 0.95),
    tut: '<path d="M12 6.6C10 5 7 4.5 4 5v13.2c3-.5 6 0 8 1.6 2-1.6 5-2.1 8-1.6V5c-3-.5-6 0-8 1.6Z"/><path d="M12 6.6v13.2"/>',   // 新手教程：一本翻开的书
    me: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',   // 我 / 个人信息 / 账号
    acct: '<circle cx="8" cy="8.2" r="3"/><path d="M3.2 17.6c.3-3 2.3-4.6 4.8-4.6 1 0 1.9.2 2.6.7"/><path d="M13.2 11.2h7l-2.2-2.2M20.8 16.2h-7l2.2 2.2"/>',   // 切换账号（退出并进这里）
    pen: '<path d="m5 19 .9-3.8L15.8 5.3a1.9 1.9 0 0 1 2.7 0l.2.2a1.9 1.9 0 0 1 0 2.7L8.8 18.1z"/><path d="m14.3 6.8 2.9 2.9"/>',   // 改名、改规则
    sign: CAL + PAW(12, 13.9, 0.72),   // 签到：日历里按一只爪印
    task: '<rect x="5" y="4.8" width="14" height="15.7" rx="2.4"/><path d="M9 4.8V4a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 4v.8a1.2 1.2 0 0 1-1.2 1.2h-3.6A1.2 1.2 0 0 1 9 4.8z"/><path d="m8.8 13.4 2.3 2.3 4.3-4.7"/>',   // 任务：夹板 + 勾
    shop: '<path d="M5 8.5h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>',   // 商店：购物袋
    code: '<path d="M3.5 7.5a1.5 1.5 0 0 1 1.5-1.5h14a1.5 1.5 0 0 1 1.5 1.5v2.2a2.3 2.3 0 0 0 0 4.6v2.2a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-2.2a2.3 2.3 0 0 0 0-4.6z"/><path d="M14.5 6.5v11" stroke-dasharray="1.6 2"/>',   // 兑换码：带骑缝的票
    led: '<path d="M6 3.6h12v16.8l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z"/><path d="M9.2 8.4h5.6M9.2 12h5.6"/>',   // 流水：一张小票
    stat: '<path d="M5 15.6 9.7 8.8 14.3 13 19 5.4"/>' + DOT(5, 15.6, 1.6) + DOT(9.7, 8.8, 1.6) + DOT(14.3, 13, 1.6) + DOT(19, 5.4, 1.6) + '<path d="M3.6 20.2h16.8"/>',   // 战绩：走势线
    medal: '<circle cx="12" cy="9.6" r="5.6"/><path d="M8.1 5.6 7.7 2.5 10.4 4.1M15.9 5.6 16.3 2.5 13.6 4.1"/><path d="M9.1 14.6 7.7 21 12 18.6 16.3 21 14.9 14.6"/><path d="M12 6.9l.8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z" fill="currentColor" stroke-width=".6"/>',   // 勋章：带下摆的圆牌，顶上两只猫耳（同 zhamao-medals.js 的猫耳牌），中间一颗星
    rank: '<path d="M3.5 19.5h17M9 19.5v-11h6v11M3.5 19.5v-6.5H9M15 19.5v-4.5h5.5v4.5"/>',   // 排行榜：领奖台
    feedback: '<path d="M5 9 4 3.5 9 6.5h6L20 3.5 19 9c1.2 1.4 1.8 3 1.8 4.6C20.8 18 16.9 21 12 21s-8.8-3-8.8-7.4C3.2 12 3.8 10.4 5 9Z"/>' + DOT(9, 12.6) + DOT(15, 12.6) + '<path d="M9.6 17.2c1.5-1.2 3.3-1.2 4.8 0"/>',   // 反馈：猫脸（菜单、牌桌、流水同一张）
    invite: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1.2-1.2"/>',   // 邀请 / 复制链接：两节链子
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM20 14v2.5M17.5 20H20v-1M14 20h1"/>',
    exit: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',   // 返回百宝奇巧（离开游戏回网站）
    leave: DOOR.replace('M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14', 'M10 4.5h7.5A1.5 1.5 0 0 1 19 6v12a1.5 1.5 0 0 1-1.5 1.5H10') + '<path d="M13 12H3M6.5 8.5 3 12l3.5 3.5"/>',   // 自己离开 / 离开房间：箭头朝左出门
    kick: DOOR + '<path d="M11 12h10M17.5 8.5 21 12l-3.5 3.5"/>',   // 请别人离开：箭头朝右
    // ── 牌桌 ──
    pause: '<path d="M9.2 7v10M14.8 7v10"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',   // 继续
    restart: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4"/><path d="M19.6 4.2v4.2h-4.2"/>',   // 新的一局
    skip: '<path d="M4.5 6.5 11 12l-6.5 5.5Z"/><path d="M12.5 6.5 19 12l-6.5 5.5Z"/>',   // 跳过教程
    ff: '<path d="M3.5 6.5v11L10 12ZM10.5 6.5v11L17 12Z" fill="currentColor" stroke-width="1.2"/><path d="M19 6.5v11" stroke-width="2.2"/>',   // 直接看结果：两个三角 + 竖线
    next: '<path d="M6 6.5v11l8-5.5Z" fill="currentColor" stroke-width="1.2"/><path d="M17.5 6.5v11" stroke-width="2.2"/>',   // 房主「下一局」：一个三角 + 竖线
    chat: BUBBLE + DOT(8.5, 11.8, 0.85) + DOT(12, 11.8, 0.85) + DOT(15.5, 11.8, 0.85),   // 聊天 / 说一句
    mute: BUBBLE + '<path d="M3 3l18 18"/>',   // 禁言
    unmute: BUBBLE + '<path d="M8.5 11.8h7"/>',
    sound: SPEAK + '<path d="M15.4 9.2a4 4 0 0 1 0 5.6M17.9 6.7a7.5 7.5 0 0 1 0 10.6"/>',
    soundOff: SPEAK + '<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
    bot: BOT,   // 机器猫、托管、托管超三成的小标
    unbot: BOT + '<path d="M3 3l18 18"/>',
    view: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',   // 观战
    seat: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',   // 换座位 / 调座位
    nope: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6 18.4 18.4"/>',   // 作废键上的小圈（和作废牌角标同形，牌角标彩色的在 zhamao-art.js）
    // ── 通用小件 ──
    check: '<path d="M5.5 12.5l4.2 4.2 8.8-9.4" stroke-width="2.4"/>',   // 对勾：已准备、已领取、用着这款、勋章已拿（颜色由各处的 color 给）
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    chev: '<path d="M7.5 10 12 14.5 16.5 10"/>',   // 向下展开
    prev: '<path d="M14.5 6.5 9 12l5.5 5.5"/>',
    nextArrow: '<path d="M9.5 6.5 15 12l-5.5 5.5"/>',
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.6"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/>' + DOT(12, 7.8),
    // ── 网络（zhamao-netui.js 那套，网络卡、加载页、档案离线都用） ──
    signal: '<path class="zn-s3" d="M3 9.6a13 13 0 0 1 18 0"/><path class="zn-s2" d="M6.3 13.2a8.3 8.3 0 0 1 11.4 0"/><path class="zn-s1" d="M9.5 16.7a3.8 3.8 0 0 1 5 0"/>' + DOT(12, 20, 1.3),
    off: '<path d="M3 9.6a13 13 0 0 1 4.5-3M11 5.4a13 13 0 0 1 10 4.2M6.3 13.2a8.3 8.3 0 0 1 3.7-2M15 11.6a8.3 8.3 0 0 1 2.7 1.6M9.5 16.7a3.8 3.8 0 0 1 5 0"/>' + DOT(12, 20, 1.3) + '<path d="M4.5 3.5l15 17"/>',
    slow: '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5-8 8.5s8 3.5 8 8.5"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.2 4.4 4.4 0 0 1 17.5 18Z"/><path d="M4.5 4l15 16"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c-3 3-3 14 0 17M12 3.5c3 3 3 14 0 17"/>',
    spin: '<path d="M12 4a8 8 0 1 1 -8 8" stroke-width="2.6"/>',
  };
  // 重试：实心箭头，圆弧从右下顺时针绕到右上（zhamao-netui.js 的 retryInner，小尺寸下不糊）
  p.retry = (() => {
    const f = (n) => Math.round(n * 100) / 100, c = 12, r = 7.2, w = 2.1, a0 = 35 * Math.PI / 180, a1 = -42 * Math.PI / 180;
    const s = [c + r * Math.cos(a0), c + r * Math.sin(a0)], e = [c + r * Math.cos(a1), c + r * Math.sin(a1)];
    const t = [-Math.sin(a1), Math.cos(a1)], n = [Math.cos(a1), Math.sin(a1)];
    const tip = [e[0] + t[0] * 4.6, e[1] + t[1] * 4.6], b1 = [e[0] + n[0] * 3.7 - t[0] * 0.6, e[1] + n[1] * 3.7 - t[1] * 0.6], b2 = [e[0] - n[0] * 3.7 - t[0] * 0.6, e[1] - n[1] * 3.7 - t[1] * 0.6];
    return '<path d="M' + f(s[0]) + ' ' + f(s[1]) + 'A' + r + ' ' + r + ' 0 1 1 ' + f(e[0]) + ' ' + f(e[1]) + '" stroke-width="' + w + '"/>' +
      '<path d="M' + f(tip[0]) + ' ' + f(tip[1]) + 'L' + f(b1[0]) + ' ' + f(b1[1]) + 'L' + f(b2[0]) + ' ' + f(b2[1]) + 'Z" fill="currentColor" stroke-width="1.1"/>';
  })();

  const NAMES = {
    home: '回到主页面', menu: '菜单', set: '设置', rules: '规则', tut: '新手教程', me: '个人信息', acct: '切换账号', pen: '改名 / 改规则',
    sign: '签到', task: '任务', shop: '商店', code: '兑换码', led: '小鱼干流水', stat: '战绩', medal: '勋章', rank: '排行榜', feedback: '反馈',
    invite: '邀请 / 复制链接', qr: '二维码', exit: '返回百宝奇巧', leave: '离开 / 离开房间', kick: '请他离开',
    pause: '暂停', play: '继续', restart: '新的一局', skip: '跳过教程', ff: '直接看结果', next: '下一局', chat: '聊天', mute: '禁言', unmute: '解除禁言',
    sound: '声音', soundOff: '静音', bot: '机器猫 / 托管', unbot: '取消托管', view: '观战', seat: '换座位', nope: '作废',
    check: '对勾', close: '关闭', chev: '展开', prev: '上一个', nextArrow: '下一个', more: '更多', info: '说明',
    signal: '信号', off: '断网', slow: '网慢', cloud: '同步不上', globe: '换线路', spin: '转圈', retry: '重试',
  };

  const wrap = (box, g, h, cl) => '<svg viewBox="' + box + '"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + g + '" stroke-linecap="round" stroke-linejoin="round">' + h + '</svg>';
  const svg = (k, cl) => wrap('0 0 24 24', 1.7, p[k] || '', cl);
  const ink = (k, cl) => svg(k, cl).replace(/currentColor/g, INK);
  const big = (k) => wrap('0 0 44 44', 1.24, '<g transform="translate(4 4) scale(1.5)">' + (p[k] || '') + '</g>').replace(/currentColor/g, INK);
  const art = (box, h, cl) => '<svg viewBox="' + box + '"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true">' + h + '</svg>';

  // 小鱼干：金黄小鱼（钱包胶囊、价格、商店特效「小鱼」同一条）
  const FISH_IN = '<path d="M3 10c4-6 11-8 17-6 3 1 5 3 6 6-1 3-3 5-6 6-6 2-13 0-17-6Z" fill="#e3a83f" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M25 10l5-5v10Z" fill="#e3a83f" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M11 6.5c1.6 2 1.6 5 0 7" fill="none" stroke="' + INK + '" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="9" r="1.2" fill="' + INK + '"/>';
  const fish = (cl) => art('0 0 32 20', FISH_IN, cl);
  // 记牌器：一张牌上画「正」字（2026-11-27 用户定，开局道具、联机规则牌、商店同一张）
  const ctr = (cl) => art('0 0 24 24', '<rect x="4.5" y="2.5" width="15" height="19" rx="2.2" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.5"/><g stroke="' + RED + '" stroke-width="1.7" stroke-linecap="round" fill="none"><path d="M8.2 7h7.6M12 7v10.3M12 11.8h3.2M8.8 11.2v6.1M7.6 17.3h8.8"/></g>', cl);
  // ×2：斜盖的小红印（领奖台、商店翻倍卡）
  const x2 = (cl) => art('0 0 24 24', '<rect x="3" y="5" width="18" height="14" rx="3" fill="#fbf6ec" stroke="' + RED + '" stroke-width="1.8" transform="rotate(-8 12 12)"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="700" fill="' + RED + '" font-family="Georgia,serif" transform="rotate(-8 12 12)">×2</text>', cl);
  // 整页左上角返回：粗红箭头（档案、商店、规则页同一个）
  const back = (cl) => art('0 0 40 40', '<path d="M24.5 6.5 13 20l11.5 13.5" fill="none" stroke="' + RED + '" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>', cl);

  root.ZMIC = { p, svg, ink, big, fish, ctr, x2, back, NAMES };
})(typeof window !== 'undefined' ? window : globalThis);
