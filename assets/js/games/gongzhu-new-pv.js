/* 拱猪 · 新手五天乐（window.GongzhuNew，2026-12-24 用户：右上角加一个「新手」，把新手任务、限时任务、新手签到礼收在一起，让新人头几天天天想回来）
 * 【预览，还没上线】只在 ?gznew=b 时加载，全是假数据：不发猪币、不发外观、不写存档，关掉页面就没了。
 *   ?gznew=b 第 1 天；b2 … b5 第几天；be 第 2 天就把第 3、4 天的任务提前做完；bf 五只礼盒都开了、能开宝箱；加 ,clean 不出底下那排「预览」键（截图用）
 * 规则（2026-12-24 用户看图定的方向，细节我定）：
 *   · 5 天，每天 3 项任务、一只礼盒。做完当天 3 项 + 真到了那天，那天的礼盒才能开；7 天内有效，漏两天也来得及。15 项都是自己打牌就能做完的
 *   · 任务一开始就都在记进度，可以提前做完。提前做完的：任务键写「待解锁」、礼盒亮着但挂一把小锁，到了那天自动变成能领、能开
 *   · 五只礼盒都开了，坡顶的新手宝箱能开。设密码、绑邮箱、放桌面、和好友联机放在「更多奖励」，不卡礼盒
 *   · 礼盒的样子跟着进度走，页面上没有「打开」的大按钮、也不写明天能领什么：0 / 3 不动 → 1 / 3 偶尔晃 → 2 / 3 一跳一跳、盖子缝里透光 → 3 / 3 到日子了大跳 + 光芒；提前做完 = 光晕 + 小锁
 *   · 弹窗只有两张会自己跳：第 1 天打完牌第一次回到主页面（介绍）、第 2 天起每天第一次打开
 * 样子照签到 / 任务的整页一体：天、山坡上的路。每个圆点上一只礼盒，点开才看到里面是什么；新手宝箱在坡顶 */
(function (root) {
  'use strict';
  const Q = (/[?&]gznew=([\w,]+)/.exec(root.location.search) || [])[1] || '';
  if (!/^b/.test(Q)) return;
  const CLEAN = /,clean/.test(Q);
  const INK = '#1d1b18', RED = '#b4392c', GOLD = '#e9c66e', GOLD_D = '#a9802f', CREAM = '#fffdf8';
  const Me = () => (root.GongzhuMePv && root.GongzhuMePv.api) || null, Day = () => root.GongzhuDay, Shop = () => root.GongzhuShopPv || {};
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const reduce = () => { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const P1 = (n) => Math.round(n * 10) / 10;
  const N = 5, WIN = 7, BOX = [2000, 7];
  // 每天一份：coin 猪币 / felt 自选桌布 / vip 会员 / back 同款牌背
  const GIFT = [{ k: 'coin', n: 500, nm: '500' }, { k: 'felt', nm: '桌布' }, { k: 'vip', n: 3, nm: '会员' }, { k: 'coin', n: 500, nm: '500' }, { k: 'back', nm: '牌背' }];
  const LOOK = [['qing', '晴山'], ['pond', '荷塘'], ['snow', '雪地'], ['wheat', '麦田']];
  // [键, 写什么, 小字说明, 猪币, 要几次, 图]；.wd = 窄屏收起来的字
  const TASKS = [
    [['tut', '学完「新手教程」', '从发牌学到计分', 500, 1, 'tut'], ['r3', '打满 3 局', '', 500, 3, 'r3'], ['sh1', '吃到 1 次羊', '♦J，<span class="wd">拿到</span>加 100 分', 100, 1, 'sheep']],
    [['r6', '累计打满 6 局', '', 300, 6, 'r5'], ['np1', '有 1 局没吃到猪', '♠Q，<span class="wd">拿到</span>扣 100 分', 100, 1, 'nopig'], ['pos', '有 1 局得分为正', '<span class="wd">一局</span>结束时大于 0 分', 100, 1, 'pos']],
    [['r10', '累计打满 10 局', '', 500, 10, 'r10'], ['dbl', '吃到 1 次变压器', '♣10，得分翻倍', 100, 1, 'dbl'], ['top2', '有 1 局拿到前两名', '四人里第一或第二', 100, 1, 'top2']],
    [['r15', '累计打满 15 局', '', 300, 15, 'r10'], ['adv', '学完「明牌教程」', '学会什么时候明牌', 200, 1, 'adv'], ['sh3', '累计吃到 3 次羊', '', 200, 3, 'sheep']],
    [['r20', '累计打满 20 局', '', 500, 20, 'r10'], ['first', '有 1 局拿到第一', '四人里得分最高', 200, 1, 'first'], ['np3', '累计 3 局没吃到猪', '', 200, 3, 'nopig']],
  ];
  // 不卡礼盒，随时能做
  const MORE = [['net', '和好友联机', '打完 1 局', 1000, 1, 'net'], ['pw', '为账号设置密码', '', 2000, 1, 'pw'], ['mail', '为账号绑定邮箱', '', 2000, 1, 'mail'], ['home', '添加「拱猪」到<span class="wd">手机</span>桌面', '', 5000, 1, 'home']];
  const GO_T = { tut: '去学习', adv: '去学习', pw: '去设置', mail: '去绑定', home: '去添加' };

  /* ───── 预览用的假进度 ───── */
  let S = null;
  // r 打了几局、sh 吃到几次羊、np 几局没吃到猪，其余 1 = 做到了；open 开过的礼盒
  const DEMO = {
    1: { d: 1, r: 2, sh: 1, np: 1 },
    2: { d: 2, r: 5, sh: 1, np: 1, tut: 1, pos: 1, top2: 1 },
    3: { d: 3, r: 11, sh: 2, np: 2, tut: 1, pos: 1, top2: 1, dbl: 1, mail: 1 },
    4: { d: 4, r: 13, sh: 3, np: 2, tut: 1, pos: 1, top2: 1, dbl: 1, adv: 1, first: 1, mail: 1 },
    5: { d: 5, r: 21, sh: 4, np: 3, tut: 1, pos: 1, top2: 1, dbl: 1, adv: 1, first: 1, mail: 1 },
    e: { d: 2, r: 16, sh: 3, np: 2, tut: 1, pos: 1, top2: 1, dbl: 1, adv: 1 },
    f: { d: 5, r: 22, sh: 4, np: 4, tut: 1, pos: 1, top2: 1, dbl: 1, adv: 1, first: 1, mail: 1, net: 1 },
  };
  function reset(w) {
    const v = DEMO[w], n = w === 'f' ? 5 : v.d - 1;   // 前几天的礼盒开过、任务领过
    S = { w: String(w), d: v.d, v, open: {}, felt: n > 1 ? 'pond' : '', got: {}, box: 0, tab: v.d, add: 0 };
    for (let i = 0; i < n; i++) { S.open[i] = 1; TASKS[i].forEach(([k]) => { S.got[k] = 1; }); }
    MORE.forEach(([k]) => { if (v[k]) S.got[k] = 1; });
  }
  reset((/^b([1-5ef])/.exec(Q) || [0, 1])[1]);
  const val = ([k, , , , m]) => { const v = S.v, a = /^(r|sh|np)\d/.exec(k); return Math.min(m, (a ? v[a[1]] : v[k]) || 0); };
  const isGot = (t) => !!S.got[t[0]], done = (t) => isGot(t) || val(t) >= t[4];
  const can = (t, i) => !isGot(t) && done(t) && (i == null || i < S.d);   // 能领：做完了、也到那天了（更多奖励不看天）
  const nDone = (i) => TASKS[i].filter(done).length;
  // 礼盒：got 开过 / ready 能开 / hold 提前做完、等那一天 / p0 p1 p2 做了几项
  const bst = (i) => (S.open[i] ? 'got' : nDone(i) < 3 ? 'p' + nDone(i) : i < S.d ? 'ready' : 'hold');
  const at = () => { let i = 0; while (S.open[i]) i++; return i; };   // 小猪走到第几个圆点：前面的礼盒都开过
  const boxReady = () => !S.box && at() === N;
  const news = () => TASKS.reduce((n, ts, i) => n + (bst(i) === 'ready' ? 1 : 0) + ts.filter((t) => can(t, i)).length, 0) + MORE.filter((t) => can(t)).length + (boxReady() ? 1 : 0);
  const felt = () => LOOK.find((x) => x[0] === S.felt) || LOOK[1];

  /* ───── 画 ───── */
  const coin = (x, y, d) => Me().COIN.replace(/class="[^"]*"/, 'x="' + x + '" y="' + y + '" width="' + d + '" height="' + d + '"');
  const svg = (h, v) => '<svg viewBox="' + (v || '0 0 44 44') + '" aria-hidden="true">' + h + '</svg>';
  const nose = (x, y, k, a, b) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><ellipse rx="10" ry="7.4" fill="' + a + '"/><ellipse cx="-3.5" rx="1.9" ry="3" fill="' + b + '"/><ellipse cx="3.5" rx="1.9" ry="3" fill="' + b + '"/></g>';
  // 右上角那颗、菜单里那行：红盒子、金带子、蝴蝶结中间一只猪鼻
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="' + INK + '" stroke-width="1.3" stroke-linejoin="round"><path d="M11.5 7.5C9 2.2 4.3 2.8 4.8 5.6c.3 1.9 3.6 2.3 6.7 1.9Zm1 0c2.5-5.3 7.2-4.7 6.7-1.9-.3 1.9-3.6 2.3-6.7 1.9Z" fill="' + GOLD + '"/>' +
    '<path d="M4.3 11.5h15.4v8a1.7 1.7 0 0 1-1.7 1.7H6a1.7 1.7 0 0 1-1.7-1.7Z" fill="' + RED + '"/><path d="M10 11.5h4v9.7h-4Z" fill="' + GOLD + '" stroke-width="1"/><rect x="2.8" y="7.8" width="18.4" height="4.2" rx="1.3" fill="#c9483a"/><path d="M10 7.8h4V12h-4Z" fill="' + GOLD + '" stroke-width="1"/></g></svg>';
  const feltBg = (id, at) => (Shop().felt ? Shop().felt(id, at) : 'background:#e8ded0');
  const backImg = (id) => '/assets/images/gongzhu/back/' + id + '.svg?v=6';
  const card = (id, cls) => '<i class="gznw-bk ' + (cls || '') + '" style="background-image:url(' + backImg(id) + ')"></i>';
  const vipCard = () => '<i class="gznw-vc">' + (Shop().card ? Shop().card(0) : '') + '</i>';
  /* 礼盒：.gl 盖子（带蝴蝶结）、.gb 盒身。路上的点一下盖子掀开，弹窗里是打开的大盒子，东西从里面冒出来 */
  const LID = '<g class="gl"><path d="M23 12.5C18 1.5 7.5 3 8.7 8.8c.7 3.8 8 4.7 14.3 3.7Zm2 0C30 1.5 40.5 3 39.3 8.8c-.7 3.8-8 4.7-14.3 3.7Z" fill="' + GOLD + '"/><rect x="2.5" y="13" width="43" height="9.5" rx="2.6" fill="#c9483a"/><path d="M19.5 13h9v9.5h-9Z" fill="' + GOLD + '"/></g>';
  const GBOX = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"><g class="gb"><path d="M5.5 22h37v20.5a3.5 3.5 0 0 1-3.5 3.5H9a3.5 3.5 0 0 1-3.5-3.5Z" fill="' + RED + '"/><path d="M19.5 22h9v24h-9Z" fill="' + GOLD + '"/></g><path class="gi" d="M8 13h32v10H8Z" fill="#fff3c4" stroke="none"/>' + LID + '</g></svg>';
  const RAY = (n, r0, r) => Array.from({ length: n }, (_, i) => '<path transform="rotate(' + P1(i * 360 / n) + ')" d="M-' + r0 + ' 0 -' + P1(r * .13) + ' -' + r + 'H' + P1(r * .13) + 'L' + r0 + ' 0Z"/>').join('');
  const STAR = (x, y, k, d) => '<path class="st" style="--d:' + d + 's" d="M' + x + ' ' + (y - k) + 'q' + P1(k * .18) + ' ' + P1(k * .82) + ' ' + k + ' ' + k + '-' + P1(k * .82) + ' ' + P1(k * .18) + '-' + k + ' ' + k + '-' + P1(k * .18) + '-' + P1(k * .82) + '-' + k + '-' + k + ' ' + P1(k * .82) + '-' + P1(k * .18) + ' ' + k + '-' + k + 'Z"/>';
  const GLOW = { ready: '<g class="rr" fill="#f6d277">' + RAY(12, 2, 48) + '</g><circle r="30" fill="#ffe9a6"/><g fill="#fffdf0" stroke="' + GOLD_D + '" stroke-width="1.2">' + STAR(-34, -22, 8, 0) + STAR(35, -28, 6.5, .5) + STAR(36, 12, 5, .9) + '</g>', hold: '<circle class="h2" r="40" fill="#fbe3a0"/><circle r="31" fill="#ffefbd"/>' };
  const glow = (k) => '<svg viewBox="-50 -50 100 100" aria-hidden="true">' + GLOW[k] + '</svg>';
  function inside(i) {   // 盒子里冒出来的东西；.gzrd-big = 金币雨从这枚猪币飞出去
    const g = GIFT[i], id = felt()[0];
    if (g.k === 'coin') return svg(coin(4, 38, 50) + coin(110, 38, 50) + '<g class="gzrd-big">' + coin(42, 6, 80) + '</g>', '0 0 164 92');
    if (g.k === 'vip') return vipCard();
    if (g.k === 'felt') return '<div class="four">' + LOOK.map(([x], n) => '<i style="--n:' + n + ';' + feltBg(x, 'mini') + '"></i>').join('') + '</div>';
    return S.felt ? '<div class="set"><i style="' + feltBg(id, 'mini') + '"></i>' + card(id) + '</div>' : '<div class="four is-c">' + LOOK.map(([x], n) => '<i style="--n:' + n + ';background-image:url(' + backImg(x) + ')"></i>').join('') + '</div>';
  }
  /* 弹窗里打开的礼盒，从后到前：光芒 → 地上的盖子和盒子里面 → 礼物（整个浮在盒子上方，不插进盒子里）→ 盒子正面。
   * 用户 12-24 说第一版有图层问题（礼物、盖子、盒沿互相压）：现在礼物和盒子、盖子都不挨着，桌布和牌背一律端正 */
  const openArt = (i) => '<div class="gznw-ob is-' + GIFT[i].k + '"><svg class="ry" viewBox="-100 -100 200 200" aria-hidden="true"><g class="rr" fill="#fae6b0">' + RAY(12, 3, 98) + '</g><circle r="56" fill="#fff4d3"/></svg>' +
    '<svg class="bk" viewBox="0 0 240 192" aria-hidden="true"><ellipse cx="116" cy="186" rx="100" ry="4.5" fill="' + INK + '" opacity=".1"/><g transform="translate(45 165) rotate(-20) scale(1.75) translate(-24 -17.7)" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round">' + LID + '</g><path d="M73 127h94v18H73Z" fill="#ffe7a0" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/></svg>' +
    '<div class="in">' + inside(i) + '</div><svg class="ft" viewBox="0 0 240 192" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"><path d="M70 137h100v41a7 7 0 0 1-7 7H77a7 7 0 0 1-7-7Z" fill="' + RED + '"/><path d="M108.5 137h23v48h-23Z" fill="' + GOLD + '"/></g></svg></div>';
  const IC = {
    // 有 1 局没吃到猪：猪从牌里跑掉了（猪脸 + 绿勾）
    nopig: () => svg('<g transform="translate(-1 3) scale(.272)">' + (root.GZ_PIG ? root.GZ_PIG('happy') : '') + '</g><g transform="translate(34.5 34)"><circle r="8" fill="#3f7a52" stroke="' + CREAM + '" stroke-width="2"/><path d="M-3.7.2l2.7 2.7L3.9-2.6" fill="none" stroke="' + CREAM + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>'),
    pos: () => svg('<rect x="6" y="9" width="32" height="26" rx="5" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 22h9M16.5 17.5v9" stroke="#3f7a52" stroke-width="3" stroke-linecap="round"/><path d="M26 17.5l3.5-2V27" fill="none" stroke="#3f7a52" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
    // 领奖台上第一、第二两格亮着
    top2: () => svg('<g stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"><path d="M4 23h12v15H4Z" fill="#d9d5cc"/><path d="M28 29h12v9H28Z" fill="' + CREAM + '"/><path d="M16 14h12v24H16Z" fill="' + GOLD + '"/></g><path d="M20.5 20.5 22.5 19v8M8 28.5c.5-2.5 4.5-2.2 4 .3-.3 1.5-2.5 2.7-4 4.2h4.2" fill="none" stroke="' + INK + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path transform="translate(22 7.5) scale(.52)" d="M0-9 2.6-3 9-2.6 4 1.6 5.7 8 0 4.5-5.7 8-4 1.6-9-2.6-2.6-3Z" fill="' + RED + '" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>'),
    first: () => svg('<path d="M16 6 10 6l7 13M28 6h6l-7 13" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round"/><circle cx="22" cy="27" r="12.5" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="22" cy="27" r="9.2" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><path d="M19.5 23.5 22.7 21v12M19.3 33h6.8" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    // 明牌：一张牌翻开给大家看
    adv: () => svg('<g transform="translate(15 23) rotate(-14)"><rect x="-9.5" y="-13.5" width="19" height="27" rx="3.4" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.7"/><rect x="-6.8" y="-10.8" width="13.6" height="21.6" rx="1.7" fill="none" stroke="#f3d9c9" stroke-width="1.1"/></g><g transform="translate(27.5 21.5) rotate(9)"><rect x="-10.5" y="-15" width="21" height="30" rx="3.7" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.7"/><path d="M0-7.5C-4.5-11-8-7.5-6.5-3.5-5.2-.3-2 2.5 0 5 2-2.5 5.2-.3 6.5-3.5 8-7.5 4.5-11 0-7.5Z" transform="translate(0 2)" fill="none"/><path transform="scale(.86)" d="M0 9C-8 3-9.5-1-9.5-4A4.9 4.9 0 0 1 0-5.6 4.9 4.9 0 0 1 9.5-4C9.5-1 8 3 0 9Z" fill="' + RED + '"/></g>'),
  };
  const taskIc = (k) => (IC[k] ? '<i class="ti">' + IC[k]() + '</i>' : Day().ic(k));
  const LOCK = '<svg viewBox="0 0 24 24" class="gzid-lk" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/></svg>';

  /* ───── 坡和路：小猪从左往右走，今天的礼物在它前面一格，领了就走过去 ───── */
  function scene() {
    const K = Day().kit, { yy, far, mid, H } = K, a = at(), u = a / N, A = '#efdccf', B = '#ead2c4';
    const hl = (h, c) => '<svg class="hl' + (c ? ' ' + c : '') + '" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + h + '</svg>';
    let glows = '', pts = '';
    for (let i = 1; i <= N; i++) {
      const st = bst(i - 1), x = 'left:' + P1(i / N * 100) + '%;top:' + P1(yy(i / N)) + 'px', ls = i === N ? ' is-last' : '';
      if (GLOW[st]) glows += '<i class="glow is-' + st + ls + '" style="' + x + '">' + glow(st) + '</i>';
      pts += '<em class="' + (st === 'got' ? 'on' : '') + (i === N ? ' is-end' : '') + '" style="' + x + '"></em>' +
        (st === 'got' ? '' : '<button type="button" class="pin is-' + st + ls + '" data-gift="' + i + '" style="' + x + '" aria-label="第 ' + i + ' 天礼物">' + GBOX + (st === 'hold' ? '<i class="lk">' + LOCK + '</i>' : '') + '</button>');
    }
    const rd = boxReady(), n = TASKS.flat().filter(done).length;
    if (rd) glows += '<i class="glow is-ready is-top" style="left:100%;top:' + P1(yy(1)) + 'px">' + glow('ready') + '</i>';
    pts += '<span class="top" style="top:' + P1(yy(1)) + 'px"><button type="button" class="bx is-top is-' + (S.box ? 'got' : rd ? 'ready' : n < 5 ? 'p0' : n < 10 ? 'h1' : 'h2') + '" data-box aria-label="新手宝箱">' + Day().chest(true, S.box ? 'empty' : '') + '</button></span>';
    const lf = WIN - S.d, hh = Math.max(1, 24 - new Date().getHours());
    return '<div class="gzdy is-new' + (a ? '' : ' is-at0') + (a === N ? ' is-all is-joy' : '') + '" style="--u:' + u + ';--y:' + P1(yy(u)) + 'px">' +
      '<div class="sky" aria-hidden="true"><i class="sun"></i>' + K.cloud('46%', '10%', 56, 0) + K.cloud('84%', '6%', 40, -9) + K.cloud('26%', '43%', 34, -16) + '</div>' +
      '<div class="hd"><p>第 <b>' + S.d + '</b> 天</p><div class="lf">剩余 ' + (lf > 0 ? lf + ' 天 ' : '') + hh + ' 小时</div></div>' +
      '<div class="sp">' + hl(K.hill(far, A)) + K.tree(0.3, far, 'h', 26, B) + K.tree(0.7, far, 's', 28, B) + K.tree(-0.6, far, 'c', 28, B) + K.tree(1.5, far, 'h', 30, B) + hl(K.hill(mid, B)) + glows +   // 光从山坡后面透出来，不盖住路和地面
      hl(K.hill(yy, CREAM) + '<path class="r0" d="' + K.line(yy, -3, 1, 120) + '"/>') + hl('<path d="' + K.line(yy, 0, 1, 60) + '"/>', 'r1') + pts +
      '<span class="who">' + ((root.GongzhuSocial || {}).PIG_B || '') + '</span></div></div>';
  }
  const giftName = (i) => { const g = GIFT[i]; return g.k === 'coin' ? '<span class="gznw-amt">' + Me().COIN + '+' + fmt(g.n) + '</span>' : g.k === 'vip' ? '会员 ' + g.n + ' 天' : g.k === 'felt' ? '自选桌布' : S.felt ? felt()[1] + '牌背' : '同款牌背'; };
  /* 任务键：去完成（各自跳到对的地方）→ 领取 → 已领取；提前做完、还没到那天 = 待解锁，到了那天自动变成「领取」 */
  function rowHtml(t, i) {
    const [k, nm, hint, n, m, ic] = t, got = isGot(t), v = val(t);
    const btn = got ? '<em>已领取</em>' : can(t, i) ? '<button type="button" class="go is-c" data-get="' + k + '">领取</button>' : done(t) ? '<em class="is-wait">' + LOCK + '待解锁</em>' : '<button type="button" class="go" data-todo="' + k + '">' + (GO_T[k] || '去完成') + '</button>';
    return '<div class="gznw-tk' + (got ? ' is-got' : '') + '" data-k="' + k + '">' + taskIc(ic) + '<span class="t">' + nm + '</span><span class="s"><b>' + Me().COIN + '+' + fmt(n) + '</b>' + (m > 1 && !got ? '<span class="pr">' + Day().bar(v, m) + '</span>' : hint ? '<small>' + hint + '</small>' : '') + '</span>' + btn + '</div>';
  }
  function tasksHtml() {
    const tb = S.tab;
    return '<h3>新手任务</h3><div class="gznw-tabs" role="tablist">' + TASKS.map((ts, i) => '<button type="button" role="tab" aria-selected="' + (tb === i + 1) + '" data-tab="' + (i + 1) + '" class="' + (tb === i + 1 ? 'on' : '') + (i >= S.d ? ' is-lk' : '') + '">第 ' + (i + 1) + ' 天' + (i >= S.d ? LOCK : '') + (ts.some((t) => can(t, i)) ? '<i></i>' : '') + '</button>').join('') + '</div>' +
      '<div class="gznw-ls">' + TASKS[tb - 1].map((t) => rowHtml(t, tb - 1)).join('') + '</div><h3>更多奖励</h3><div class="gznw-ls">' + MORE.map((t) => rowHtml(t)).join('') + '</div>';
  }

  /* ───── 整页 ───── */
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let page = null;
  const $ = (q) => page && page.querySelector(q);
  function paint(from) {   // from：小猪从第几格走过来
    if (!page) return;
    $('.gznw-sc').innerHTML = scene(); $('.gznw-ts').innerHTML = tasksHtml();
    if (from != null && !reduce()) walk($('.gzdy'), from);
    dot();
  }
  function walk(el, a0) {
    const { yy } = Day().kit, a1 = at(), put = (a) => { el.style.setProperty('--u', a / N); el.style.setProperty('--y', P1(yy(a / N)) + 'px'); };
    if (!(a1 > a0)) return;
    el.classList.remove('is-at0'); put(a0); void el.offsetWidth; el.classList.add('is-walk', 'is-joy');
    let i = 0; const M = 9, step = () => { if (!el.isConnected) return; put(a0 + (a1 - a0) * ++i / M); if (i < M) setTimeout(step, 110); else setTimeout(() => el.classList.remove('is-walk'), 160); };
    step();
  }
  const dot = () => root.dispatchEvent(new Event('resize'));   // 右上角那排重画一遍红数字（gongzhu-mn-pv.js 听 resize）
  function open() {
    if (page || !Me() || !Day()) return;
    S.tab = S.d;
    page = document.createElement('section');
    page.className = 'gzmp is-b is-pol gznw'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', '新手五天乐');
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>新手五天乐</h2><span class="gzsh-bal" data-ledgo role="button" tabindex="0" aria-label="猪币流水">' + Me().COIN + '<b data-coins>' + fmt(Me().coins() + S.add) + '</b></span></div>' +
      '<div class="gzmp-body"><div class="gznw-sc"></div><div class="gznw-ts"></div></div>';
    document.body.appendChild(page);
    paint();
    page.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    if (reduce()) { page.style.transition = 'none'; page.classList.add('is-on'); } else requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on')));
  }
  // 任务领取：和任务页一样，金币从「已领取」飞进右上角余额，不弹窗
  function fly(t) {
    const a = Me().coins() + S.add, em = $('.gznw-tk[data-k="' + t[0] + '"] em');
    S.add += t[3]; Me().fly(em, $('.gzsh-bal'), a, a + t[3]);
  }
  const onKey = (e) => { if (e.key === 'Escape' && page && !document.querySelector('.gzmp-mask')) close(); };
  function close() {
    if (!page) return;
    const p = page; page = null;
    document.removeEventListener('keydown', onKey);
    p.classList.remove('is-on'); setTimeout(() => p.remove(), 340);
  }
  function onClick(e) {
    const q = (s) => e.target.closest(s), tb = q('[data-tab]'), gt = q('[data-get]'), gf = q('[data-gift]');
    if (q('[data-x]')) { close(); return; }
    if (q('[data-todo]')) { goDo(q('[data-todo]').dataset.todo); return; }
    if (tb) { S.tab = +tb.dataset.tab; $('.gznw-ts').innerHTML = tasksHtml(); return; }
    if (gt) { const t = TASKS.flat().concat(MORE).find((x) => x[0] === gt.dataset.get); S.got[t[0]] = 1; paint(); fly(t); return; }
    if (gf) {   // 点礼盒：下面的任务跟着切到那天；能开就领，不能开就先看看里面是什么
      const i = +gf.dataset.gift - 1;
      if (S.tab !== i + 1) { S.tab = i + 1; $('.gznw-ts').innerHTML = tasksHtml(); }
      lift(i, () => (bst(i) === 'ready' ? take(i) : peek(i))); return;
    }
    if (q('[data-box]')) openBox();
  }
  /* 「去完成」跳到哪：教程直接进对应那一套，不经过「选哪本」那一页（任务已经写明是哪一套，多一步容易选错），学完自己回到这一页领奖；
   * 打牌的回主页面、开局面板已经打开（第一次来的照旧先问学不学教程）；账号三条开各自的弹窗 */
  function goDo(k) {
    const Id = root.GongzhuId || {}, Ac = root.GongzhuAcct || {}, cv = (w) => { close(); setTimeout(() => { const b = document.querySelector('#gzCover [data-cover="' + w + '"]'); if (b) b.click(); }, 360); };
    if (k === 'pw') { if (Id.pwDialog) Id.pwDialog(); return; }
    if (k === 'mail') { if (Id.bindMail) Id.bindMail(); return; }
    if (k === 'home') { if (Ac.homeGuide) Ac.homeGuide(); return; }
    if ((k === 'tut' || k === 'adv') && root.GZ_TUT) { close(); root.GZ_TUT(k === 'adv' ? 'adv' : 'basic'); comeBack(k); return; }
    cv(k === 'net' ? 'online' : 'solo');
  }
  function comeBack(k) {   // 教程学完 / 退出，回到主页面以后把这一页再打开；真学完了那一项就能领
    const fin = () => { try { return !!(JSON.parse(root.localStorage.getItem('gz.tutdone.v1') || '{}'))[k === 'adv' ? 'adv' : 'basic']; } catch (_) { return false; } };
    let left = false;
    const iv = setInterval(() => {
      const c = document.querySelector('.gz-app.is-cover');
      if (!c) { left = true; return; }
      if (!left) return;
      clearInterval(iv);
      if (fin()) S.v = Object.assign({}, S.v, { [k]: 1 });
      open();
    }, 400);
  }
  // 路上那只礼盒先掀开盖子，再出弹窗；弹窗关了盖子自己合上
  let lifting = 0;
  function lift(i, then) {
    const p = $('.pin[data-gift="' + (i + 1) + '"]');
    if (lifting || !p) return;
    lifting = 1; p.classList.add('is-open');
    setTimeout(() => { lifting = 0; if (p.isConnected) then(); }, reduce() ? 0 : 340);
  }

  /* ───── 弹窗：图在上、字在下 ───── */
  function mask(html, label, cls) {
    const m = document.createElement('div');
    m.className = 'gzmp-mask gzme-low gzac-m gznw-m' + (cls ? ' ' + cls : '');
    m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="' + label + '">' + html + '</div>';
    (page || document.body).appendChild(m);
    m.querySelector('.gzmp-rc').animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
    m.addEventListener('click', (e) => { if (e.target !== m && !e.target.closest('[data-no]')) return; m.remove(); if (page) page.querySelectorAll('.pin.is-open').forEach((p) => p.classList.remove('is-open')); });
    return m;
  }
  const btns = (...b) => '<div class="gzmp-ra' + (b.length < 2 ? ' is-1' : '') + '">' + b.join('') + '</div>', btn = (t, a, pri) => '<button type="button" class="gzmp-btn' + (pri ? ' is-pri' : '') + '" ' + a + '>' + t + '</button>';
  const sfx = () => { if (root.GongzhuAudio) root.GongzhuAudio.sfx('redeem'); };
  // 一桌布 + 手里三张牌：挑桌布时牌背还是现在用的酒红猪鼻，第 5 天换成同款
  const RED_BK = '<svg viewBox="0 0 20 28" aria-hidden="true"><rect width="20" height="28" rx="2" fill="' + RED + '"/><rect x="2.2" y="2.2" width="15.6" height="23.6" rx="1.3" fill="none" stroke="#f3d9c9" stroke-width=".8"/>' + nose(10, 14, .46, '#f3d9c9', RED) + '</svg>';
  const clothArt = (id, own) => '<div class="gznw-tbl" style="' + feltBg(id, 'scene') + '"><i class="gznw-fan">' + ['a', 'b', 'c'].map((c) => (own ? card(id, c) : '<i class="gznw-bk ' + c + '">' + RED_BK + '</i>')).join('') + '</i></div>';
  // 没到的礼物：点一下看看是什么
  function peek(i) {
    const st = bst(i);
    const m = mask(openArt(i) + '<b class="gzme-low-t">第 ' + (i + 1) + ' 天 · ' + giftName(i) + '</b>' + (st === 'hold' ? '<p>任务已完成，第 ' + (i + 1) + ' 天即可打开</p>' : '<div class="gznw-pg"><span>第 ' + (i + 1) + ' 天任务</span><span class="pr">' + Day().bar(nDone(i), 3) + '</span></div>') + btns(btn('知道了', 'data-no', true)), '礼物');
    if (GIFT[i].k === 'vip') until(m, GIFT[i].n);
  }
  // 会员卡上的有效期：今天起 n 天
  function until(m, n) {
    const t = new Date(Date.now() + n * 864e5), ymd = t.getFullYear() + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0');
    m.querySelectorAll('.gzvc-cf b, .gzrd-until b').forEach((b) => { b.textContent = ymd; });
  }
  function took(i) { const a = at(); S.open[i] = 1; paint(a); }
  function take(i) {
    const g = GIFT[i];
    if (g.k === 'coin') { took(i); pay(g.n, '第 ' + (i + 1) + ' 天礼物', openArt(i)); return; }
    if (g.k === 'felt') { pick(i); return; }
    if (g.k === 'vip') {
      took(i); sfx();
      const m = mask(openArt(i) + '<b class="gzme-low-t">会员体验卡 · ' + g.n + ' 天</b><p class="gzrd-until">有效期至 <b></b></p>' + btns(btn('关闭', 'data-no'), btn('查看会员权益', 'data-vc', true)), '会员', 'gzrd gznw-v');
      until(m, g.n);
      m.addEventListener('click', (e) => { if (e.target.closest('[data-vc]')) { m.remove(); if (Shop().openVc) Shop().openVc(); } });
      return;
    }
    const id = felt()[0]; sfx();
    const m = mask(clothArt(id, true) + '<b class="gzme-low-t">' + felt()[1] + '牌背</b><p>和桌布同款</p>' + btns(btn('换上', 'data-ok', true)), '牌背');
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) m.remove(); });
    took(i);
  }
  // 第 2 天：四张桌布挑一张，上面大图跟着换
  function pick(i) {
    let id = S.felt || 'qing';
    const m = mask('<div class="gznw-pv"></div><b class="gzme-low-t">挑一张桌布</b><div class="gznw-pk" role="radiogroup">' + LOOK.map(([x, nm]) => '<button type="button" role="radio" data-id="' + x + '"><i style="' + feltBg(x, 'mini') + '"></i><span>' + nm + '</span></button>').join('') + '</div><p class="gznw-nx"><i></i>第 5 天送同款牌背</p>' + btns(btn('领取并换上', 'data-ok', true)), '挑一张桌布', 'gznw-pick');
    const show = () => { m.querySelector('.gznw-pv').innerHTML = clothArt(id); m.querySelector('.gznw-nx i').style.backgroundImage = 'url(' + backImg(id) + ')'; m.querySelectorAll('[data-id]').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); };
    show();
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (b) { id = b.dataset.id; show(); return; }
      if (e.target.closest('[data-ok]')) { S.felt = id; m.remove(); sfx(); took(i); }
    });
  }
  const loot = () => '<div class="gzid-loot"><div><i class="gzid-loot-c">' + Me().COIN + '</i><b>+' + fmt(BOX[0]) + '</b></div><div><i class="gzid-loot-v"><span class="gzid-loot-vc">' + (Shop().card ? Shop().card(0) : '') + '</span></i><b>会员 ' + BOX[1] + ' 天</b></div></div>';
  function openBox() {
    const rd = boxReady();
    const m = mask('<div class="gzid-chestbig' + (rd ? ' is-ready' : '') + '">' + Day().chest(true, S.box ? 'empty' : '') + '</div><b class="gzme-low-t">新手宝箱</b>' + (rd || S.box ? '' : '<p>五份礼物全部打开后即可开启</p>') + loot() + btns(rd ? btn('领取', 'data-ok', true) : btn(S.box ? '已领取' : '知道了', 'data-no', !S.box)), '新手宝箱', 'gzid-chestm');
    until(m, BOX[1]);
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) { m.remove(); S.box = 1; paint(); pay(BOX[0], '已开启新手宝箱', Day().chest(true, 'open')); } });
  }
  // 自己跳出来的两张：第 1 天打完牌回来 = 介绍；之后每天第一次打开 = 今天的礼物
  const pig = () => (root.GongzhuPig && root.GongzhuPig.scene && root.GongzhuPig.scene.gift ? '<div class="gzart">' + root.GongzhuPig.scene.gift() + '</div>' : '<div class="gzart">' + GBOX + '</div>');
  function hello() {
    const one = S.d === 1, rd = bst(S.d - 1) === 'ready';
    const m = mask(pig() + '<b class="gzme-low-t">' + (one ? '新手五天乐' : '第 ' + S.d + ' 天') + '</b><p>' + (one ? '每天三项任务，完成后打开礼物' : rd ? '今天的礼物已可打开' : '完成三项任务，打开今天的礼物') + '</p>' + btns(btn('去看看', 'data-ok', true)), '新手五天乐', 'gznw-hi');
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) { m.remove(); open(); } });
  }
  // 预览：余额只在这一页里假装涨，存档一分不动
  function pay(n, title, art) { S.add += n; Me().gotCoins(n, title, null, art); }
  const askHello = (now) => { if (now || !root.GZFlow) hello(); else root.GZFlow.add({ id: 'gznew', tier: 'got', when: () => true, show: hello }); };

  /* ───── 预览键：跳到第几天（上线时整段删掉） ───── */
  function pvBar() {
    if (CLEAN) return;
    const b = document.createElement('div'); b.className = 'gznw-bar';
    const draw = () => { b.innerHTML = '<span>预览</span>' + [['1', '第 1 天'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['e', '提前做完'], ['f', '开宝箱']].map(([w, t]) => '<button type="button" data-d="' + w + '"' + (S.w === w ? ' class="on"' : '') + '>' + t + '</button>').join(''); };
    draw(); document.body.appendChild(b);
    b.addEventListener('click', (e) => {
      const x = e.target.closest('[data-d]'); if (!x) return;
      document.querySelectorAll('.gznw-m, .gzrd').forEach((m) => m.remove());
      const w = x.dataset.d;
      reset(w); draw(); dot();
      if (w === 'e' || w === 'f') { if (page) paint(); else open(); return; }
      close(); setTimeout(() => hello(), 380);
    });
  }

  const css = document.createElement('style');
  css.textContent = `
.gzmp.gznw { background: #f8ebe0; } .gznw .gzsh-mpb { display: none !important; }
.gznw .gzsh-bal.is-pop { animation: gzme-pop .4s ease-out; }
.gznw .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, ${CREAM} 45%); }
.gznw-sc { flex: none; } .gznw-ts { position: relative; flex: none; box-sizing: border-box; width: 100%; background: ${CREAM}; }
.gznw-ts { flex: 1 0 auto; padding: 0 max(20px, calc(50% - 280px)) calc(env(safe-area-inset-bottom, 0px) + 26px); }
/* 坡 */
.gzdy.is-new { --pg: 58px; --pin: 38px; --tx: 31px; flex: none; min-height: 0; height: clamp(236px, 40vh, 390px); }
.gzdy.is-new .sun { right: 6%; top: 34%; width: 118px; height: 118px; }
.gzdy.is-new .sp { left: max(36px, calc(50% - 280px)); right: max(106px, calc(50% - 280px)); bottom: 8px; } .gzdy.is-new .who { margin-left: calc(var(--pg) * -.5 - 3px); }
.gzdy.is-new .sp::before { content: ''; position: absolute; left: -300%; right: -300%; top: calc(100% - 1px); height: 10px; background: ${CREAM}; }
.gzdy.is-new .hd .lf { font-size: 14px; font-weight: 700; color: ${RED}; font-variant-numeric: lining-nums; }
.gzdy.is-new .sp em { width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; } .gzdy.is-new .sp em.is-end { width: 18px; height: 18px; margin: -9px 0 0 -9px; border: 3px solid #c99a3a; background: #fbe6ae; }
.gzdy.is-new .sp em.is-end.on { border-color: ${RED}; background: ${RED}; box-shadow: inset 0 0 0 2px #fbe6ae; }
.gzdy.is-new .who { margin-top: calc(var(--pg) * -.815 - 12px); } .gzdy.is-new.is-at0 .who { margin-top: calc(var(--pg) * -.815 - 3px); } .gzdy.is-new.is-at0 .r1 { display: none; }
.gzdy.is-new.is-all .who { margin-top: calc(var(--pg) * -.815 - 14px); }
/* 礼盒：蹲在自己的圆点上沿、圆点整个露着。动静跟着任务进度走：p0 不动、p1 偶尔晃、p2 一跳一跳 + 盖子缝透光、ready 大跳 + 光芒、hold 光晕 + 小锁；点一下盖子掀开 */
.gzdy .pin { width: var(--pin); height: var(--pin); margin: calc(var(--pin) * -.96 - 8px) 0 0 calc(var(--pin) / -2); padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; } .gzdy .pin.is-last { margin-top: calc(var(--pin) * -.96 - 9.5px); }
.gzdy .pin::after { content: ''; position: absolute; inset: -10px -6px -22px; }   /* 点得到的地方大一圈，连圆点一起 */
.pin > svg { display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 50% 96%; }
.pin .gi { opacity: 0; } .pin:is(.is-p2, .is-ready, .is-hold, .is-open) .gi { opacity: 1; }
.pin .gl { transform-box: fill-box; transform-origin: 0 100%; transition: transform .3s cubic-bezier(.3, 1.5, .5, 1); } .pin.is-p2 .gl { transform: translateY(-2.5px); } .pin.is-ready .gl { transform: translateY(-4px); } .pin.is-open .gl { transform: translate(-3px, -12px) rotate(-26deg); animation: none; }
.pin.is-p1:not(.is-open) > svg { animation: gznwSway 3.6s ease-in-out infinite; } .pin.is-hold:not(.is-open) > svg { animation: gznwSway 2.8s ease-in-out infinite; }
.pin.is-p2:not(.is-open) > svg { animation: gznwHop 2.1s ease-in-out infinite; --hy: -5px; --hr: -4deg; } .pin.is-p2:not(.is-open) .gl { animation: gznwLift 2.1s ease-in-out infinite; --l0: -2.5px; --l1: -5px; }
.pin.is-ready:not(.is-open) > svg { animation: gznwHop 1.1s ease-in-out infinite; --hy: -10px; --hr: -7deg; } .pin.is-ready:not(.is-open) .gl { animation: gznwLift 1.1s ease-in-out infinite; --l0: -4px; --l1: -10px; }
@keyframes gznwSway { 0%, 62%, 100% { transform: none; } 70% { transform: rotate(-6deg); } 78% { transform: rotate(5deg); } 86% { transform: rotate(-3.5deg); } 93% { transform: rotate(2deg); } }
@keyframes gznwHop { 0%, 52%, 100% { transform: none; } 10% { transform: scale(1.07, .9); } 26% { transform: translateY(var(--hy)) rotate(var(--hr)); } 40% { transform: scale(1.04, .96); } }
@keyframes gznwLift { 0%, 46%, 100% { transform: translateY(var(--l0)); } 28% { transform: translateY(var(--l1)) rotate(3deg); } }
/* 光：在山坡和所有礼盒后面 */
.gzdy .glow { --gw: calc(var(--pin) * 2.3); width: var(--gw); height: var(--gw); margin: calc(var(--gw) / -2 - var(--pin) * .46 - 8px) 0 0 calc(var(--gw) / -2); pointer-events: none; } .gzdy .glow.is-hold { --gw: calc(var(--pin) * 1.9); } .gzdy .glow svg { display: block; width: 100%; height: 100%; overflow: visible; }
.gzdy .glow.is-top { --gw: 116px; margin: calc(var(--gw) / -2 - 20px) 0 0 calc(var(--gw) / -2 + var(--tx) + 29px); }
.gznw .rr { animation: gznwSpin 16s linear infinite; } .glow .st { transform-box: fill-box; transform-origin: 50% 50%; animation: gznwTw 1.6s ease-in-out var(--d) infinite; } .glow .h2 { animation: gznwBr 2.4s ease-in-out infinite; }
@keyframes gznwSpin { to { transform: rotate(360deg); } } @keyframes gznwTw { 0%, 100% { transform: scale(.35); opacity: .3; } 50% { transform: none; opacity: 1; } } @keyframes gznwBr { 0%, 100% { transform: scale(.86); } 50% { transform: scale(1.08); } }
.pin .lk { position: absolute; right: -7px; bottom: -3px; display: grid; place-items: center; width: 18px; height: 18px; box-sizing: border-box; border: 1.5px solid ${INK}; border-radius: 50%; background: ${CREAM}; } .pin .lk svg { width: 13px; height: 13px; stroke-width: 2.4; }
/* 坡顶的新手宝箱 */
.gzdy .top { left: 100%; display: grid; justify-items: center; width: 58px; transform: translate(var(--tx), calc(-100% + 4px)); } .gzdy.is-new .bx.is-top svg { display: block; width: 58px; overflow: visible; }
/* 弹窗里打开的礼盒 */
.gznw-ob { position: relative; width: 240px; height: 192px; margin: 2px auto -2px; } .gznw-ob > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; } .gznw-ob > .ry { left: 42px; top: -14px; width: 156px; height: 156px; }
.gznw-ob .in { position: absolute; inset: 0; animation: gznwUp .5s cubic-bezier(.3, 1.25, .5, 1) .06s both; } @keyframes gznwUp { from { opacity: 0; transform: translateY(74px) scale(.4); } }
.gznw-ob .in > svg { position: absolute; left: 38px; top: 14px; width: 164px; height: 92px; overflow: visible; }
.gznw-ob .gznw-vc { position: absolute; left: 0; top: 0; } .gznw-ob .gznw-vc .gzvt-mini.gzvt-big { top: 58px; transform: rotate(-4deg) scale(.52); }
.gznw-ob .four { position: absolute; left: 6px; right: 6px; top: 34px; display: grid; grid-template-columns: repeat(4, 51px); justify-content: space-between; } .gznw-ob .four i { height: 56px; box-sizing: border-box; border: 1.5px solid ${INK}; border-radius: 9px; }
.gznw-ob .four.is-c { left: 16px; right: 16px; top: 28px; grid-template-columns: repeat(4, 45px); } .gznw-ob .four.is-c i { height: 63px; border-radius: 5px; border-width: 1px; background: center / 100% 100% no-repeat; } 
.gznw-ob .set > i:first-child { position: absolute; left: 44px; top: 8px; width: 152px; height: 104px; box-sizing: border-box; border: 1.5px solid ${INK}; border-radius: 12px; } .gznw-ob .set .gznw-bk { left: 120px; top: 60px; width: 60px; height: 84px; margin: -42px 0 0 -30px; border-radius: 6px; box-shadow: 0 0 0 1px ${INK}; }
.gzrd .gzrd-art:has(.gznw-ob) { width: 240px; } .gznw-v .gzmp-ra { grid-template-columns: 2fr 3fr; } .gznw-v .gzmp-btn { padding: 0 6px; white-space: nowrap; }
.gznw-bk { position: absolute; left: 50%; top: 50%; width: 21px; height: 29px; margin: -14.5px 0 0 -10.5px; border-radius: 3px; background: center / 100% 100% no-repeat; box-shadow: 0 0 0 .8px rgba(29, 27, 24, .5); transform-origin: 50% 150%; }
.gznw-bk.a { transform: rotate(-16deg); } .gznw-bk.c { transform: rotate(16deg); } .gznw-bk.b { transform: none; }
.gznw-fan { position: relative; display: block; width: 100%; height: 100%; }
.gznw-vc { position: relative; display: block; width: 100%; height: 100%; } .gznw-vc .gzvt-mini.gzvt-big { position: absolute; left: 50%; top: 50%; width: 300px; height: 185px; margin: -92.5px 0 0 -150px; filter: none; animation: none; transform: rotate(-8deg) scale(.128); }
.gznw-vc .gzvt-mini.gzvt-big > .gzvc-card { transform: none; } .gznw-vc .gzvc-card::after { content: none !important; }
.gznw-amt { display: inline-flex; align-items: center; gap: 5px; vertical-align: -2px; font: 700 1.15em/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #a57a1f; } .gznw-amt .gzme-coin { width: 1.15em; height: 1.15em; }
/* 任务 */
.gznw-ts h3 { display: flex; align-items: center; gap: 16px; margin: 0; padding: 14px 0 10px; font-size: 14px; font-weight: 700; line-height: 1.3; letter-spacing: .3em; color: #6a6358; white-space: nowrap; }
.gznw-ts h3::before, .gznw-ts h3::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gznw-ts h3::before { margin-right: .3em; }
.gznw-tabs { display: grid; grid-template-columns: repeat(5, 1fr); margin-bottom: 4px; padding: 2px; border: 1.5px solid ${INK}; border-radius: 999px; background: ${CREAM}; }
.gznw-tabs button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 1px; height: 30px; padding: 0; border: 0; border-radius: 999px; background: none; color: ${INK}; font: 700 13.5px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; font-variant-numeric: lining-nums; white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gznw-tabs button.is-lk { color: #a69c8a; } .gznw-tabs button.on { background: ${INK}; color: ${CREAM}; } .gznw-tabs .gzid-lk { width: 12px; height: 12px; }
.gznw-tabs button > i { position: absolute; top: 3px; right: 6px; width: 7px; height: 7px; border-radius: 50%; background: #d4463a; }
.gznw-tk { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; column-gap: 9px; row-gap: 5px; align-items: center; min-height: 66px; box-sizing: border-box; padding: 9px 0; }
.gznw-tk .ti { grid-row: 1 / 3; display: grid; place-items: center; width: 44px; height: 44px; } .gznw-tk .ti svg { display: block; width: 100%; height: 100%; overflow: visible; } .gznw .ti .qh { font: 700 32px/1 'GZ Serif', serif; fill: #fffaf0; }
.gznw-tk .hds { position: relative; width: 44px; height: 44px; } .gznw-tk .hds i { position: absolute; left: 0; top: 4px; width: 27px; height: 27px; box-sizing: border-box; border-radius: 50%; overflow: hidden; background: #f6e9c6; border: 1.5px solid ${INK}; } .gznw-tk .hds i + i { left: 16px; top: 14px; background: #fbe3dc; }
.gznw-tk .t { align-self: end; font-size: 16px; font-weight: 700; line-height: 1.25; white-space: nowrap; font-variant-numeric: lining-nums; }
.gznw-tk .s { align-self: start; grid-column: 2; display: flex; align-items: center; gap: 12px; } .gznw-tk .s b { display: inline-flex; align-items: center; gap: 4px; min-width: 66px; font: 700 15px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #a57a1f; } .gznw-tk .gzme-coin { width: 16px; height: 16px; }
.gznw .pr { flex: 1; display: flex; align-items: center; gap: 7px; max-width: 132px; } .gznw .br { flex: 1; height: 6px; border-radius: 3px; background: #ece4d5; overflow: hidden; } .gznw .br i { display: block; height: 100%; border-radius: 3px; background: ${RED}; } .gznw .pg { flex: none; font: 700 12px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #8a8273; }
.gznw-tk .go, .gznw-tk > em { grid-column: 3; grid-row: 1 / 3; box-sizing: border-box; min-width: 5.4em; padding: 8px 12px; border: 1.5px solid ${INK}; border-radius: 999px; background: ${CREAM}; color: ${INK}; box-shadow: 0 2px 0 ${INK}; font: 600 14px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gznw-tk .go:active { transform: translateY(2px); box-shadow: none; } .gznw-tk .s small { font-size: 13px; line-height: 1.2; color: #8a8273; white-space: nowrap; font-variant-numeric: lining-nums; }
.gznw-tk > em.is-wait { display: inline-flex; align-items: center; justify-content: center; gap: 2px; padding: 8px 8px; border-color: #c99a3a; background: #fbefcb; color: #8a6414; box-shadow: 0 2px 0 #c99a3a; } .is-wait .gzid-lk { width: 14px; height: 14px; margin: -2px 0; }
.gznw-tk .go.is-c { background: ${RED}; color: ${CREAM}; animation: gzidNudge 2.4s ease-in-out .5s infinite; }
.gznw-tk > em, .gznw-tk .go:disabled { border-color: #cfc6b6; background: #ebe5d8; color: #a69c8a; box-shadow: 0 2px 0 #cfc6b6; cursor: default; transform: none; }
.gznw-tk.is-got .ti { opacity: .45; filter: grayscale(.6); } .gznw-tk.is-got .t { color: #8a8275; } .gznw-tk.is-got .s b { color: #b5a98f; } .gznw-tk.is-got .gzme-coin { opacity: .5; }
.gznw-ls.is-lk .gznw-tk > :is(.ti, .t, .s) { opacity: .5; }
/* 弹窗 */
.gznw-m .gzmp-rc { width: min(308px, 100%); gap: 12px; } .gznw-m p { margin: -4px 0 0; font-size: 14.5px; color: #6a6358; } .gznw-m .gzmp-ra.is-1 { grid-template-columns: 1fr; } .gznw-m .gzmp-ra .gzmp-btn { height: 44px; font-size: 16px; }
.gznw-m .gzart { width: 150px; margin: 0 auto -2px; } .gznw-m .gzart svg { display: block; width: 100%; height: auto; overflow: visible; }
.gznw-tbl { --sh: 150px; position: relative; width: 100%; height: 150px; border-radius: 14px; box-shadow: inset 0 0 0 1.5px rgba(29, 27, 24, .8); overflow: hidden; }
.gznw-pv { width: 100%; } .gznw-tbl .gznw-fan { position: absolute; left: 27%; top: 50%; width: 0; height: 0; } .gznw-tbl .gznw-bk { width: 58px; height: 81px; left: 0; top: 0; margin: -42px 0 0 -29px; border-radius: 6px; box-shadow: 0 0 0 1px rgba(29, 27, 24, .5), 0 3px 8px rgba(20, 18, 15, .2); }
.gznw-pk { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: 100%; } .gznw-pk button { display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; color: #6a6358; font: 700 14px/1.2 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gznw-pk i { display: block; box-sizing: border-box; width: 100%; aspect-ratio: 1; border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(29, 27, 24, .25); } .gznw-pk .on { color: ${RED}; } .gznw-pk .on i { box-shadow: 0 0 0 2px ${CREAM}, 0 0 0 4.5px ${RED}; }
.gznw-bk > svg { display: block; width: 100%; height: 100%; border-radius: inherit; }
.gznw-nx { display: flex; align-items: center; gap: 8px; } .gznw-nx i { width: 19px; height: 27px; border-radius: 3px; box-shadow: 0 0 0 1px rgba(29, 27, 24, .6); background: center / 100% 100% no-repeat; }
.gznw-pg { display: flex; align-items: center; gap: 12px; width: 100%; font-size: 14.5px; font-weight: 700; color: #6a6358; white-space: nowrap; font-variant-numeric: lining-nums; } .gznw-pg .pr { max-width: none; } .gznw-pg .br { height: 8px; border-radius: 4px; }
/* 主页面右上角四颗：最窄的手机收起「会员」（菜单里有） */
@media (max-width: 350px) { .gzmn-row.has-new [data-k="vc"] { display: none; } }
/* 小屏 */
@media (max-width: 374px) { .gzdy.is-new { --pg: 48px; --pin: 32px; --tx: 26px; } .gzdy.is-new .sp { left: 32px; right: 88px; } .gzdy.is-new .bx.is-top svg { width: 50px; } .gzdy .top { width: 50px; } .gznw-tabs button { font-size: 12px; } .gznw-tabs .gzid-lk { width: 10px; height: 10px; } .gznw .wd { display: none; } .gznw-tk .t { font-size: 15px; } }
@media (max-width: 340px) { .gznw-tabs .gzid-lk, .gznw-tk .br, .gznw-tk .s small { display: none; } }
@media (max-height: 700px) { .gzdy.is-new .hd p b { font-size: 42px; } .gznw-tk { min-height: 56px; padding: 5px 0; } .gznw-ts h3 { padding: 10px 0 8px; } }
@media (min-width: 700px) { .gzdy.is-new { --pg: 72px; --pin: 54px; --tx: 42px; } .gzdy.is-new .sp { right: max(120px, calc(50% - 180px)); } .gzdy.is-new .bx.is-top svg, .gzdy .top { width: 70px; } }
@media (prefers-reduced-motion: reduce) { .gznw .pin *, .gznw .glow *, .gznw-tk .go.is-c, .gznw-ob * { animation: none !important; } }
/* 预览键 */
.gznw-bar { position: fixed; z-index: 9999; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 6px); transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 4px 6px 4px 10px; border-radius: 999px; background: rgba(29, 27, 24, .86); color: #e9dfcb; font: 12px/1 sans-serif; white-space: nowrap; }
.gznw-bar button { padding: 6px 7px; border: 0; border-radius: 999px; background: none; color: inherit; font: inherit; cursor: pointer; } .gznw-bar button.on { background: ${GOLD}; color: ${INK}; }
.gz-app:not(.is-cover) ~ .gznw-bar { display: none; } .gznw:has(~ .gznw-bar) .gznw-ts, .gznw-bar ~ .gznw .gznw-ts { padding-bottom: 60px; }
`;
  document.head.appendChild(css);
  // add：预览里假装领到的猪币；pv：只给测试脚本用
  root.GongzhuNew = { on: () => true, news, open, page: () => page, add: () => S.add, pv: (w) => { if (w) { reset(w); paint(); } else { const i = at(); if (i < N) { TASKS[i].forEach((t) => { S.got[t[0]] = 1; }); if (!S.felt && i) S.felt = 'pond'; took(i); } } }, icon: ICON, title: '新手五天乐', hello: () => hello() };
  const go = () => { pvBar(); if (/[2-5]/.test(S.w)) askHello(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})(window);
