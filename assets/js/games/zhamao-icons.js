/* 百变小咪 · 图标表（2026-12-26，照拱猪 gongzhu-icons.js 的做法：一个名称只对应一个图标，全游戏哪里出现都是同一张）
 *
 * 和拱猪用同一个素材库（2026-12-26 用户：拿不准的就照搬拱猪，两个游戏成功的图标互相借）：
 *  · SHARED 里的名字直接取 gongzhu-icons.js 的 GZIC.p，这里不另画；要改就改 gongzhu-icons.js，两个游戏一起变。
 *  · 拱猪有、但画了猪的（签到日历里的猪鼻孔）在这里换成猫的画法：签到是拱猪那本日历去掉表头线、放满格大爪印。
 *  · 拱猪没有的（网络、禁言、快进、小鱼干、记牌器…）才在这里画；哪天拱猪也要用，就挪进 gongzhu-icons.js 的「两个游戏共用」那段。
 *  · index.html 里 gongzhu-icons.js 要排在这个文件前面。
 *
 * 同一个名称要画图标，一律从这里取，别在各文件里另画一份；加新名称先看这里有没有、和已有的撞不撞脸。
 *  · ZMIC.p.名字        24×24 的线条（只有里面的 path），外面那层 svg 由各处自己的样式管（.zm-menu-ic / .zm-tool / .zm-icbtn 都是描线、不填色）
 *  · ZMIC.svg(名字, cl)  同一张，自带线宽 1.7，颜色跟着字；ZMIC.ink(名字) 固定用墨色
 *  · ZMIC.big(名字)      同一张放进 44×44 的格子（整页列表 / 任务卡），线和旁边的彩图一样细
 *  · ZMIC.coin()（旧名 fish）/ ctr() / x2() / back()   彩色的：金币、记牌器、×2 红印、整页左上角那个红色返回
 *  · ZMIC.NAMES          名字 → 中文叫法（对照表、调试用）
 * 自己画的守百变小咪的风格：墨色 #1d1b18 描线、圆头圆角；要带「猫」的地方用爪印 / 猫耳，不借拱猪的猪鼻子。
 * 几组容易混的：「新的一局」是空心圆箭头（restart），「重试」是实心箭头（retry，网络卡用）；排行榜是领奖台（rank），战绩是走势线（stat）；
 *  自己离开 / 离开房间箭头朝左（leave），请别人离开朝右（kick）；兑换码是带骑缝的票（code），门票只在流水里出现、用彩色的票。
 * 这个文件只依赖 gongzhu-icons.js，index.html 里排在 zhamao-art.js 前面。zhamao-netui.js 在加载页守门之前就要用、比它早加载，所以网络那几枚它先自己留一份（画法和这里一样），改的时候两边一起改。
 * 对照表（名称 → 各处现在用的图 → 定用哪枚）：项目文件 puffcat-lessons/icons/，table.js 从源码现取，改了重跑。 */
(function (root) {
  'use strict';
  if (root.ZMIC) return;

  const RED = '#b4392c', INK = '#1d1b18', CREAM = '#fffdf8', DOT = (cx, cy, r) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r || 1.1) + '" fill="currentColor" stroke="none"/>';
  const BUBBLE = '<path d="M5.5 5.5h13a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-6.7L7.4 20v-2.9H5.5a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2z"/>';   // 同拱猪「说一句」的气泡
  const SPEAK = '<path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z"/>';
  // 爪印：掌垫 + 四颗趾豆，全填色（签到日历里那只、加载页那只都是这个形）
  const PAW = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="currentColor" stroke="none"><path d="M0 1.2C2.2 1.2 3.9 2.6 4.3 4.3 4.6 5.6 3.8 6.7 2.6 6.7 1.7 6.7 1.1 6.3 0 6.3S-1.7 6.7-2.6 6.7C-3.8 6.7-4.6 5.6-4.3 4.3-3.9 2.6-2.2 1.2 0 1.2Z"/>' +
    '<ellipse cx="-4.6" cy="-.6" rx="1.35" ry="1.75" transform="rotate(-25 -4.6 -.6)"/><ellipse cx="-1.75" cy="-3.1" rx="1.4" ry="1.85" transform="rotate(-8 -1.75 -3.1)"/><ellipse cx="1.75" cy="-3.1" rx="1.4" ry="1.85" transform="rotate(8 1.75 -3.1)"/><ellipse cx="4.6" cy="-.6" rx="1.35" ry="1.75" transform="rotate(25 4.6 -.6)"/></g>';

  const OWN = {
    // ── 主页面 / 菜单 ──
    me: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6"/>',   // 我 / 个人信息 / 账号
    sign: '<rect x="3.2" y="5" width="17.6" height="15.6" rx="4.8"/><path d="M8.2 3v3.7M15.8 3v3.7"/>' + PAW(12, 13.1, 0.9),   // 签到：拱猪那本日历去掉表头横线、只留两个挂环，里面一只满格大爪印（2026-12-26 用户在六个备选里挑的乙）
    rank: '<path d="M3.5 19.5h17M9 19.5v-11h6v11M3.5 19.5v-6.5H9M15 19.5v-4.5h5.5v4.5"/>',   // 排行榜：领奖台
    feedback: '<path d="M5 9 4 3.5 9 6.5h6L20 3.5 19 9c1.2 1.4 1.8 3 1.8 4.6C20.8 18 16.9 21 12 21s-8.8-3-8.8-7.4C3.2 12 3.8 10.4 5 9Z"/>' + DOT(9, 12.6) + DOT(15, 12.6) + '<path d="M9.6 17.2c1.5-1.2 3.3-1.2 4.8 0"/>',   // 反馈：猫脸（菜单、牌桌、流水同一张）
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM20 14v2.5M17.5 20H20v-1M14 20h1"/>',
    // ── 牌桌 ──
    ff: '<path d="M3.5 6.5v11L10 12ZM10.5 6.5v11L17 12Z" fill="currentColor" stroke-width="1.2"/><path class="bar" d="M19 6.5v11" stroke-width="2.2"/>',   // 直接看结果：两个三角 + 竖线
    next: '<path d="M6 6.5v11l8-5.5Z" fill="currentColor" stroke-width="1.2"/><path class="bar" d="M17.5 6.5v11" stroke-width="2.2"/>',   // 房主「下一局」：一个三角 + 竖线
    mute: BUBBLE + '<path d="M3 3l18 18"/>',   // 禁言
    unmute: BUBBLE + '<path d="M3 3l18 18"/><path d="M8.6 11.3h6.8"/>',   // 解除禁言：禁言那枚（气泡 + 斜杠）里再插一道横线（2026-12-26 用户）
    soundOff: SPEAK + '<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
    nope: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6 18.4 18.4"/>',   // 作废键上的小圈（和作废牌角标同形，牌角标彩色的在 zhamao-art.js）
    // ── 通用小件 ──
    chev: '<path d="M7.5 10 12 14.5 16.5 10"/>',   // 向下展开
    prev: '<path d="M14.5 6.5 9 12l5.5 5.5"/>',
    nextArrow: '<path d="M9.5 6.5 15 12l-5.5 5.5"/>',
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
  OWN.retry = (() => {
    const f = (n) => Math.round(n * 100) / 100, c = 12, r = 7.2, w = 2.1, a0 = 35 * Math.PI / 180, a1 = -42 * Math.PI / 180;
    const s = [c + r * Math.cos(a0), c + r * Math.sin(a0)], e = [c + r * Math.cos(a1), c + r * Math.sin(a1)];
    const t = [-Math.sin(a1), Math.cos(a1)], n = [Math.cos(a1), Math.sin(a1)];
    const tip = [e[0] + t[0] * 4.6, e[1] + t[1] * 4.6], b1 = [e[0] + n[0] * 3.7 - t[0] * 0.6, e[1] + n[1] * 3.7 - t[1] * 0.6], b2 = [e[0] - n[0] * 3.7 - t[0] * 0.6, e[1] - n[1] * 3.7 - t[1] * 0.6];
    return '<path d="M' + f(s[0]) + ' ' + f(s[1]) + 'A' + r + ' ' + r + ' 0 1 1 ' + f(e[0]) + ' ' + f(e[1]) + '" stroke-width="' + w + '"/>' +
      '<path d="M' + f(tip[0]) + ' ' + f(tip[1]) + 'L' + f(b1[0]) + ' ' + f(b1[1]) + 'L' + f(b2[0]) + ' ' + f(b2[1]) + 'Z" fill="currentColor" stroke-width="1.1"/>';
  })();

  // 和拱猪共用的名字：直接取 GZIC.p（gongzhu-icons.js 没加载时这些是空的，图标位置留空，不报错）
  const SHARED = ['home', 'menu', 'set', 'rules', 'tut', 'adv', 'acct', 'pen', 'pw', 'task', 'makeup', 'shop', 'code', 'led', 'stat', 'medal', 'invite', 'exit', 'leave', 'kick',
    'pause', 'play', 'restart', 'skip', 'chat', 'sound', 'bot', 'unbot', 'view', 'seat', 'hand', 'felt', 'check', 'close', 'more'];
  const GP = (root.GZIC && root.GZIC.p) || {};
  const p = {};
  SHARED.forEach((k) => { p[k] = GP[k] || ''; });
  Object.assign(p, OWN);

  const NAMES = {
    home: '回到主页面', menu: '菜单', set: '设置', rules: '规则', tut: '新手教程', me: '个人信息', acct: '切换账号', pen: '改名 / 改规则',
    sign: '签到', task: '任务', shop: '商店', code: '兑换码', led: '金币流水', stat: '战绩', medal: '勋章', rank: '排行榜', feedback: '反馈',
    invite: '邀请 / 复制链接', qr: '二维码', exit: '返回百宝奇巧', leave: '离开 / 离开房间', kick: '请他离开',
    pause: '暂停', play: '继续', restart: '新的一局', skip: '跳过教程', ff: '直接看结果', next: '下一局', chat: '聊天', mute: '禁言', unmute: '解除禁言',
    sound: '声音', soundOff: '静音', bot: '机器猫 / 托管', unbot: '取消托管', view: '观战', seat: '换座位', nope: '作废',
    check: '对勾', close: '关闭', chev: '展开', prev: '上一个', nextArrow: '下一个', more: '更多', info: '说明',
    adv: '明牌教程', pw: '密码', makeup: '补签', hand: '牌面大小', felt: '桌布',
    signal: '信号', off: '断网', slow: '网慢', cloud: '同步不上', globe: '换线路', spin: '转圈', retry: '重试',
  };

  const wrap = (box, g, h, cl) => '<svg viewBox="' + box + '"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + g + '" stroke-linecap="round" stroke-linejoin="round">' + h + '</svg>';
  const svg = (k, cl) => wrap('0 0 24 24', 1.7, p[k] || '', cl);
  const ink = (k, cl) => svg(k, cl).replace(/currentColor/g, INK);
  const big = (k) => wrap('0 0 44 44', 1.24, '<g transform="translate(4 4) scale(1.5)">' + (p[k] || '') + '</g>').replace(/currentColor/g, INK);
  const art = (box, h, cl) => '<svg viewBox="' + box + '"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true">' + h + '</svg>';

  // 货币：金币（2026-12-26 用户定 A1 浮雕爪，替换原来的小鱼干；和 zhamao-wallet.js 的 FISH 同一枚）。fish 留作旧名
  const COIN_IN = '<circle class="zc-b" cx="32" cy="32" r="27.4" fill="#ebbd4e"/><g class="zc-gl" fill="none" stroke="#f8e3a1" stroke-linecap="round"><path d="M15.2 24.2c1.6-5.2 5.2-9 10-10.8" stroke-width="3.6"/></g><g class="zc-d" fill="#a8731a" transform="translate(0 1.3)"><path d="M32 30.2c-5.9 0-11.3 4.9-12 9.9-.5 3.7 2.2 6.1 5.4 5.5 2.4-.4 4-1.6 6.6-1.6s4.2 1.2 6.6 1.6c3.2.6 5.9-1.8 5.4-5.5-.7-5-6.1-9.9-12-9.9Z"/><ellipse cx="19.4" cy="28.6" rx="3.7" ry="4.7" transform="rotate(-24 19.4 28.6)"/><ellipse cx="26.4" cy="20.8" rx="3.9" ry="5.1" transform="rotate(-8 26.4 20.8)"/><ellipse cx="37.6" cy="20.8" rx="3.9" ry="5.1" transform="rotate(8 37.6 20.8)"/><ellipse cx="44.6" cy="28.6" rx="3.7" ry="4.7" transform="rotate(24 44.6 28.6)"/></g><g class="zc-d" fill="#c98f27"><path d="M32 30.2c-5.9 0-11.3 4.9-12 9.9-.5 3.7 2.2 6.1 5.4 5.5 2.4-.4 4-1.6 6.6-1.6s4.2 1.2 6.6 1.6c3.2.6 5.9-1.8 5.4-5.5-.7-5-6.1-9.9-12-9.9Z"/><ellipse cx="19.4" cy="28.6" rx="3.7" ry="4.7" transform="rotate(-24 19.4 28.6)"/><ellipse cx="26.4" cy="20.8" rx="3.9" ry="5.1" transform="rotate(-8 26.4 20.8)"/><ellipse cx="37.6" cy="20.8" rx="3.9" ry="5.1" transform="rotate(8 37.6 20.8)"/><ellipse cx="44.6" cy="28.6" rx="3.7" ry="4.7" transform="rotate(24 44.6 28.6)"/></g><g class="zc-gl" fill="#f8e3a1" opacity=".7"><ellipse cx="25.2" cy="18.6" rx="1.3" ry="1.9" transform="rotate(-8 25.2 18.6)"/><ellipse cx="36.4" cy="18.6" rx="1.3" ry="1.9" transform="rotate(8 36.4 18.6)"/><path d="M24 36.6c1.8-2.6 4.9-4.2 8-4.2" fill="none" stroke="#f8e3a1" stroke-width="1.6" stroke-linecap="round"/></g><circle class="zc-r" cx="32" cy="32" r="27.4" fill="none" stroke="#1d1b18" stroke-width="4"/>';
  const coin = (cl) => art('3 3 58 58', COIN_IN, cl);
  const fish = coin;
  // 记牌器：一张牌上画「正」字（2026-11-27 用户定，开局道具、联机规则牌、商店同一张）
  const ctr = (cl) => art('0 0 24 24', '<rect x="4.5" y="2.5" width="15" height="19" rx="2.2" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.5"/><g stroke="' + RED + '" stroke-width="1.7" stroke-linecap="round" fill="none"><path d="M8.2 7h7.6M12 7v10.3M12 11.8h3.2M8.8 11.2v6.1M7.6 17.3h8.8"/></g>', cl);
  // ×2：斜盖的小红印（领奖台、商店翻倍卡）
  const x2 = (cl) => art('0 0 24 24', '<rect x="3" y="5" width="18" height="14" rx="3" fill="#fbf6ec" stroke="' + RED + '" stroke-width="1.8" transform="rotate(-8 12 12)"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="700" fill="' + RED + '" font-family="Georgia,serif" transform="rotate(-8 12 12)">×2</text>', cl);
  // 整页左上角返回：粗红箭头（档案、商店、规则页同一个）
  const back = (cl) => art('0 0 40 40', '<path d="M24.5 6.5 13 20l11.5 13.5" fill="none" stroke="' + RED + '" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>', cl);

  // 对勾的彩色 / 加粗版：同 p.check 一笔，自带颜色和粗细（已准备、已领取、勋章已拿、商店「用着」这些小圆章里用）
  const tick = (color, w, cl) => art('0 0 24 24', '<path d="' + (p.check.match(/d="([^"]+)"/) || [])[1] + '" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="' + (w || 2.4) + '" stroke-linecap="round" stroke-linejoin="round"/>', cl);
  // 包一层 svg、不带描线属性：给外面 CSS 管线宽 / 颜色的地方（.zm-icbtn、.zm-tool、.zm-menu-ic…）
  const bare = (k, cl) => '<svg viewBox="0 0 24 24"' + (cl ? ' class="' + cl + '"' : '') + ' aria-hidden="true">' + (p[k] || '') + '</svg>';

  root.ZMIC = { p, svg, ink, big, bare, tick, fish, coin, ctr, x2, back, NAMES, SHARED };
  // 页面里写死的图标位（index.html 牌桌右上那排键）：<svg data-zmic="名字"> 留空，这里填上，免得 html 里再抄一份
  try { root.document.querySelectorAll('svg[data-zmic]').forEach((e) => { e.innerHTML = p[e.getAttribute('data-zmic')] || ''; }); } catch (_) { /* 不在网页里 */ }
})(typeof window !== 'undefined' ? window : globalThis);
