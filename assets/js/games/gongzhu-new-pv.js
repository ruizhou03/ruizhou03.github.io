/* 拱猪 · 新手五天乐（window.GongzhuNew，2026-12-24 用户：右上角加一个「新手」，把新手任务、限时任务、新手签到礼收在一起，让新人头几天天天想回来）
 * 【预览，还没上线】只在 ?gznew=b 时加载，全是假数据：不发猪币、不发外观、不写存档，关掉页面就没了。
 *   ?gznew=b 第 1 天；b2 … b5 第几天；bf 任务做满、能开宝箱；加 ,clean 不出底下那排「预览」键（截图用）
 * 规则：
 *   · 5 份礼，来一天领一份，7 天内领完（漏两天也来得及，不用连着来）。第 2 天挑一张桌布，第 5 天送同款牌背，凑成一套
 *   · 每天 3 项新手任务，到了那天才开，之前的随时能补；15 项做满 12 项开宝箱（设密码、绑邮箱、联机这些不想做的可以不做）
 *   · 弹窗只有两张会自己跳：第 1 天打完牌第一次回到主页面（介绍）、第 2 天起每天第一次打开（今天的礼物）
 * 样子照签到 / 任务的整页一体：天、山坡上的路。每个圆点上一只礼盒（用户 12-24：不要把礼物直接写出来，点开礼盒才看到），新手宝箱放在坡顶、底下写做了几项（用户 12-24，照签到 / 任务页那只） */
(function (root) {
  'use strict';
  const Q = (/[?&]gznew=([\w,]+)/.exec(root.location.search) || [])[1] || '';
  if (!/^b/.test(Q)) return;
  const CLEAN = /,clean/.test(Q), FULL0 = /^bf/.test(Q);
  const INK = '#1d1b18', RED = '#b4392c', GOLD = '#e9c66e', GOLD_D = '#a9802f', CREAM = '#fffdf8';
  const Me = () => (root.GongzhuMePv && root.GongzhuMePv.api) || null, Day = () => root.GongzhuDay, Shop = () => root.GongzhuShopPv || {};
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const reduce = () => { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const P1 = (n) => Math.round(n * 10) / 10;
  const N = 5, WIN = 7, NEED = 12, BOX = [2000, 7];
  // 每天一份：coin 猪币 / felt 自选桌布 / vip 会员 / back 同款牌背
  const GIFT = [{ k: 'coin', n: 500, nm: '500' }, { k: 'felt', nm: '桌布' }, { k: 'vip', n: 3, nm: '会员' }, { k: 'coin', n: 500, nm: '500' }, { k: 'back', nm: '牌背' }];
  const LOOK = [['qing', '晴山'], ['pond', '荷塘'], ['snow', '雪地'], ['wheat', '麦田']];
  // [键, 写什么, 猪币, 要几次, 图, 去做的键（账号那三条）]
  const TASKS = [
    [['tut', '学会玩法', 500, 1, 'tut'], ['r3', '打满 3 局', 500, 3, 'r3'], ['pw', '为账号设置密码', 2000, 1, 'pw', '去设置']],
    [['r6', '累计打满 6 局', 300, 6, 'r5'], ['nopig', '有 1 局没吃到猪', 200, 1, 'nopig'], ['mail', '为账号绑定邮箱', 2000, 1, 'mail', '去绑定']],
    [['r10', '累计打满 10 局', 500, 10, 'r10'], ['sheep', '吃 1 次羊', 200, 1, 'sheep'], ['home', '添加「拱猪」到<span class="wd">手机</span>桌面', 5000, 1, 'home', '去添加']],
    [['r15', '累计打满 15 局', 300, 15, 'r10'], ['dbl', '吃 1 次变压器', 200, 1, 'dbl'], ['net', '和好友联机', 1000, 1, 'net']],
    [['r20', '累计打满 20 局', 500, 20, 'r10'], ['first', '单局拿 1 次第一', 300, 1, 'first'], ['adv', '学会明牌', 200, 1, 'adv']],
  ];

  /* ───── 预览用的假进度 ───── */
  let S = null;
  function reset(d, full) {
    S = { d, gifts: d - 1, felt: d > 2 ? 'pond' : '', got: {}, v: {}, box: 0, tab: d, add: 0 };
    const got = (...k) => k.forEach((x) => { S.got[x] = 1; }), v = (o) => Object.assign(S.v, o);
    if (d > 1) got('tut', 'r3');
    if (d > 2) got('r6', 'nopig');
    if (d > 3) got('r10', 'sheep', 'mail');
    if (d > 4) got('r15', 'dbl', 'net');
    v([{ r3: 1 }, { r6: 6 }, { r10: 8, sheep: 1 }, { r15: 15 }, { r20: 17, first: 1 }][d - 1]);
    if (full) { S.gifts = 5; S.got = {}; TASKS.flat().forEach(([k]) => { if (!['pw', 'home', 'net'].includes(k)) S.got[k] = 1; }); }
  }
  reset(FULL0 ? 5 : Math.min(N, Math.max(1, +(/^b(\d)/.exec(Q) || [0, 1])[1])), FULL0);
  const isGot = (k) => !!S.got[k], ready = ([k, , , m]) => !isGot(k) && (S.v[k] || 0) >= m;
  const due = () => S.gifts < S.d, nGot = () => TASKS.flat().filter(([k]) => isGot(k)).length;
  const boxReady = () => !S.box && nGot() >= NEED;
  const dayReady = (i) => i < S.d && TASKS[i].some(ready);
  const news = () => (due() ? 1 : 0) + TASKS.slice(0, S.d).flat().filter(ready).length + (boxReady() ? 1 : 0);
  const felt = () => LOOK.find((x) => x[0] === S.felt) || LOOK[1];

  /* ───── 画 ───── */
  const coin = (x, y, d) => Me().COIN.replace(/class="[^"]*"/, 'x="' + x + '" y="' + y + '" width="' + d + '" height="' + d + '"');
  const svg = (h, v) => '<svg viewBox="' + (v || '0 0 44 44') + '" aria-hidden="true">' + h + '</svg>';
  const nose = (x, y, k, a, b) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><ellipse rx="10" ry="7.400" fill="' + a + '"/><ellipse cx="-3.500" rx="1.900" ry="3" fill="' + b + '"/><ellipse cx="3.500" rx="1.900" ry="3" fill="' + b + '"/></g>';
  // 右上角那颗、菜单里那行：红盒子、金带子、蝴蝶结中间一只猪鼻
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="' + INK + '" stroke-width="1.300" stroke-linejoin="round"><path d="M11.500 7.500C9 2.200 4.300 2.800 4.800 5.600c.3 1.900 3.600 2.300 6.700 1.900Zm1 0c2.500-5.300 7.200-4.700 6.700-1.900-.3 1.900-3.600 2.300-6.700 1.900Z" fill="' + GOLD + '"/>' +
    '<path d="M4.300 11.500h15.400v8a1.700 1.700 0 0 1-1.700 1.700H6a1.700 1.700 0 0 1-1.700-1.700Z" fill="' + RED + '"/><path d="M10 11.500h4v9.700h-4Z" fill="' + GOLD + '" stroke-width="1"/><rect x="2.800" y="7.800" width="18.400" height="4.200" rx="1.300" fill="#c9483a"/><path d="M10 7.800h4V12h-4Z" fill="' + GOLD + '" stroke-width="1"/></g></svg>';
  const feltBg = (id, at) => (Shop().felt ? Shop().felt(id, at) : 'background:#e8ded0');
  const backImg = (id) => '/assets/images/gongzhu/back/' + id + '.svg?v=6';
  const card = (id, cls) => '<i class="gznw-bk ' + (cls || '') + '" style="background-image:url(' + backImg(id) + ')"></i>';
  const vipCard = () => '<i class="gznw-vc">' + (Shop().card ? Shop().card(0) : '') + '</i>';
  /* 礼盒：.gl 盖子（带蝴蝶结）、.gb 盒身。路上的点一下盖子掀开，弹窗里是打开的大盒子，东西从里面冒出来 */
  const LID = '<g class="gl"><path d="M23 12.5C18 1.5 7.5 3 8.7 8.8c.7 3.8 8 4.7 14.3 3.7Zm2 0C30 1.5 40.5 3 39.3 8.8c-.7 3.8-8 4.7-14.3 3.7Z" fill="' + GOLD + '"/><rect x="2.5" y="13" width="43" height="9.5" rx="2.6" fill="#c9483a"/><path d="M19.5 13h9v9.5h-9Z" fill="' + GOLD + '"/></g>';
  const GBOX = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"><g class="gb"><path d="M5.5 22h37v20.5a3.5 3.5 0 0 1-3.5 3.5H9a3.5 3.5 0 0 1-3.5-3.5Z" fill="' + RED + '"/><path d="M19.5 22h9v24h-9Z" fill="' + GOLD + '"/></g>' + LID + '</g></svg>';
  function inside(i) {   // 盒子里冒出来的东西；.gzrd-big = 金币雨从这枚猪币飞出去
    const g = GIFT[i], id = felt()[0];
    if (g.k === 'coin') return svg(coin(2, 34, 44) + coin(74, 34, 44) + '<g class="gzrd-big">' + coin(28, 2, 64) + '</g>', '0 0 120 84');
    if (g.k === 'vip') return vipCard();
    if (g.k === 'felt') return LOOK.map(([x], n) => '<i class="gznw-sw f' + n + '" style="' + feltBg(x, 'mini') + '"></i>').join('');
    return card(id, 'a') + card(id, 'b') + card(id, 'c');
  }
  const openArt = (i) => '<div class="gznw-ob is-' + GIFT[i].k + '"><svg class="bk" viewBox="0 0 240 190" aria-hidden="true"><ellipse cx="120" cy="184" rx="98" ry="5" fill="' + INK + '" opacity=".1"/><g class="ld"><g transform="translate(44 141) rotate(-66) scale(2.5) translate(-24 -17.7)" stroke="' + INK + '" stroke-width="1.1" stroke-linejoin="round">' + LID + '</g></g><path d="M71 104h98v24H71Z" fill="#6d1c14" stroke="' + INK + '" stroke-width="2.7" stroke-linejoin="round"/></svg>' +
    '<div class="in">' + inside(i) + '</div><svg class="ft" viewBox="0 0 240 190" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2.7" stroke-linejoin="round"><path d="M68 116h104v58a8 8 0 0 1-8 8H76a8 8 0 0 1-8-8Z" fill="' + RED + '"/><path d="M108 116h24v66h-24Z" fill="' + GOLD + '"/></g></svg></div>';
  const IC = {
    // 有 1 局没吃到猪：猪从牌里跑掉了（猪脸 + 绿勾）
    nopig: () => svg('<g transform="translate(-1 3) scale(.272)">' + (root.GZ_PIG ? root.GZ_PIG('happy') : '') + '</g><g transform="translate(34.500 34)"><circle r="8" fill="#3f7a52" stroke="' + CREAM + '" stroke-width="2"/><path d="M-3.700.2l2.700 2.700L3.900-2.600" fill="none" stroke="' + CREAM + '" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></g>'),
    first: () => svg('<path d="M16 6 10 6l7 13M28 6h6l-7 13" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.700" stroke-linejoin="round"/><circle cx="22" cy="27" r="12.500" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1.800"/><circle cx="22" cy="27" r="9.200" fill="none" stroke="#f7e2a6" stroke-width="1.400"/><path d="M19.500 23.500 22.700 21v12M19.300 33h6.800" fill="none" stroke="' + INK + '" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>'),
    // 明牌：一张牌翻开给大家看
    adv: () => svg('<g transform="translate(15 23) rotate(-14)"><rect x="-9.500" y="-13.500" width="19" height="27" rx="3.400" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.700"/><rect x="-6.800" y="-10.800" width="13.600" height="21.600" rx="1.700" fill="none" stroke="#f3d9c9" stroke-width="1.100"/></g><g transform="translate(27.500 21.500) rotate(9)"><rect x="-10.500" y="-15" width="21" height="30" rx="3.700" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.700"/><path d="M0-7.500C-4.500-11-8-7.500-6.500-3.500-5.200-.3-2 2.500 0 5 2-2.500 5.200-.3 6.500-3.500 8-7.500 4.500-11 0-7.500Z" transform="translate(0 2)" fill="none"/><path transform="scale(.86)" d="M0 9C-8 3-9.500-1-9.500-4A4.900 4.900 0 0 1 0-5.600 4.900 4.900 0 0 1 9.500-4C9.500-1 8 3 0 9Z" fill="' + RED + '"/></g>'),
  };
  const taskIc = (k) => (IC[k] ? '<i class="ti">' + IC[k]() + '</i>' : Day().ic(k));
  const LOCK = '<svg viewBox="0 0 24 24" class="gzid-lk" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.500 11V8.500a3.500 3.500 0 0 1 7 0V11"/></svg>';

  /* ───── 坡和路：小猪从左往右走，今天的礼物在它前面一格，领了就走过去 ───── */
  function scene() {
    const K = Day().kit, { yy, far, mid, H } = K, at = S.gifts, u = at / N, A = '#efdccf', B = '#ead2c4';
    const hl = (h, c) => '<svg class="hl' + (c ? ' ' + c : '') + '" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + h + '</svg>';
    let pts = '';
    for (let i = 1; i <= N; i++) {
      const st = i <= at ? 'got' : i === at + 1 && due() ? 'now' : 'next', x = 'left:' + P1(i / N * 100) + '%;top:' + P1(yy(i / N)) + 'px';
      pts += '<em class="' + (i <= at ? 'on' : '') + (i === N ? ' is-end' : '') + '" style="' + x + '"></em>' +
        (st === 'got' ? '' : '<button type="button" class="pin is-' + st + (i === N ? ' is-last' : '') + '" data-gift="' + i + '" style="' + x + '" aria-label="第 ' + i + ' 天礼物">' + GBOX + '</button>');
    }
    const n = Math.min(NEED, nGot()), rd = boxReady();
    pts += '<span class="top' + (S.box ? ' is-got' : '') + '" style="top:' + P1(yy(1)) + 'px"><button type="button" class="bx is-top is-' + (S.box ? 'got' : rd ? 'ready' : 'h' + Math.min(3, 1 + Math.floor(n / 4))) + '" data-box aria-label="新手宝箱">' + Day().chest(true, S.box ? 'empty' : '') + '</button>' + (S.box ? '' : '<b>' + n + ' / ' + NEED + '</b>') + '</span>';
    const lf = WIN - S.d, hh = Math.max(1, 24 - new Date().getHours());
    return '<div class="gzdy is-new' + (at ? '' : ' is-at0') + (at === N ? ' is-all is-joy' : '') + '" style="--u:' + u + ';--y:' + P1(yy(u)) + 'px">' +
      '<div class="sky" aria-hidden="true"><i class="sun"></i>' + K.cloud('46%', '10%', 56, 0) + K.cloud('84%', '6%', 40, -9) + K.cloud('26%', '43%', 34, -16) + '</div>' +
      '<div class="hd"><p>第 <b>' + S.d + '</b> 天</p><div class="lf">剩余 ' + (lf > 0 ? lf + ' 天 ' : '') + hh + ' 小时</div></div>' +
      '<div class="sp">' + hl(K.hill(far, A)) + K.tree(0.3, far, 'h', 26, B) + K.tree(0.7, far, 's', 28, B) + K.tree(-0.6, far, 'c', 28, B) + K.tree(1.5, far, 'h', 30, B) + hl(K.hill(mid, B)) +
      hl(K.hill(yy, CREAM) + '<path class="r0" d="' + K.line(yy, -3, 1, 120) + '"/>') + hl('<path d="' + K.line(yy, 0, 1, 60) + '"/>', 'r1') + pts +
      '<span class="who">' + ((root.GongzhuSocial || {}).PIG_B || '') + '</span></div></div>';
  }
  const giftName = (i) => { const g = GIFT[i]; return g.k === 'coin' ? '<span class="gznw-amt">' + Me().COIN + '+' + fmt(g.n) + '</span>' : g.k === 'vip' ? '会员 ' + g.n + ' 天' : g.k === 'felt' ? '自选桌布' : S.felt ? felt()[1] + '牌背' : '同款牌背'; };
  function actHtml() {
    if (due()) return '<button type="button" class="gzmp-btn is-pri gznw-go" data-take>打开第 ' + (S.gifts + 1) + ' 天礼物</button>';
    if (S.gifts >= N) return '<p class="gznw-tm">五份礼物已全部领取</p>';
    return '<button type="button" class="gznw-tm" data-gift="' + (S.gifts + 1) + '"><i>' + GBOX + '</i>明天可打开第 ' + (S.gifts + 1) + ' 天礼物</button>';
  }
  function rowHtml(t, lock) {
    const [k, nm, n, m, ic, go] = t, got = isGot(k), rd = !lock && ready(t), v = Math.min(m, S.v[k] || 0);
    const btn = lock ? '<button type="button" class="go" disabled>' + (go || '去完成') + '</button>' : got ? '<em>已领取</em>' : rd ? '<button type="button" class="go is-c" data-get="' + k + '">领取</button>' : '<button type="button" class="go" data-todo="' + k + '">' + (go || '去完成') + '</button>';
    return '<div class="gznw-tk' + (got ? ' is-got' : '') + '">' + taskIc(ic) + '<span class="t">' + nm + '</span><span class="s"><b>' + Me().COIN + '+' + fmt(n) + '</b>' + (m > 1 && !got ? '<span class="pr">' + Day().bar(lock ? 0 : v, m) + '</span>' : '') + '</span>' + btn + '</div>';
  }
  function tasksHtml() {
    const tb = S.tab;
    return '<h3>新手任务</h3><div class="gznw-tabs" role="tablist">' + TASKS.map((_, i) => '<button type="button" role="tab" aria-selected="' + (tb === i + 1) + '" data-tab="' + (i + 1) + '" class="' + (tb === i + 1 ? 'on' : '') + (i >= S.d ? ' is-lk' : '') + '">第 ' + (i + 1) + ' 天' + (i >= S.d ? LOCK : '') + (dayReady(i) ? '<i></i>' : '') + '</button>').join('') + '</div>' +
      '<div class="gznw-ls' + (tb > S.d ? ' is-lk' : '') + '">' + TASKS[tb - 1].map((t) => rowHtml(t, tb > S.d)).join('') + '</div>';
  }

  /* ───── 整页 ───── */
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let page = null;
  const $ = (q) => page && page.querySelector(q);
  function paint(from) {   // from：小猪从第几格走过来
    if (!page) return;
    $('.gznw-sc').innerHTML = scene(); $('.gznw-act').innerHTML = actHtml(); $('.gznw-ts').innerHTML = tasksHtml();
    if (from != null && !reduce()) walk($('.gzdy'), from);
    dot();
  }
  function walk(el, a0) {
    const { yy } = Day().kit, a1 = S.gifts, put = (a) => { el.style.setProperty('--u', a / N); el.style.setProperty('--y', P1(yy(a / N)) + 'px'); };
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
      '<div class="gzmp-body"><div class="gznw-sc"></div><div class="gznw-act"></div><div class="gznw-ts"></div></div>';
    document.body.appendChild(page);
    paint();
    page.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    if (reduce()) { page.style.transition = 'none'; page.classList.add('is-on'); } else requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on')));
  }
  // 任务领取：和任务页一样，金币从「已领取」飞进右上角余额，不弹窗
  function fly(t) {
    const a = Me().coins() + S.add, bal = $('.gzsh-bal'), i = TASKS[S.tab - 1].indexOf(t), em = page.querySelectorAll('.gznw-tk')[i].querySelector('em');
    S.add += t[2]; Me().fly(em, bal, a, a + t[2]);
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
    if (q('[data-x]') || q('[data-todo]')) { close(); return; }
    if (tb) { S.tab = +tb.dataset.tab; $('.gznw-ts').innerHTML = tasksHtml(); return; }
    if (gt) { const t = TASKS.flat().find((x) => x[0] === gt.dataset.get); S.got[t[0]] = 1; paint(); fly(t); return; }
    if (q('[data-take]') || (gf && gf.matches('.is-now'))) { lift(S.gifts, take); return; }
    if (gf) { const i = +gf.dataset.gift - 1; lift(i, () => peek(i)); return; }
    if (q('[data-box]')) openBox();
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
  const clothArt = (id, fan) => '<div class="gznw-tbl" style="' + feltBg(id, 'scene') + '">' + (fan ? '<i class="gznw-fan">' + card(id, 'a') + card(id, 'b') + card(id, 'c') + '</i>' : '') + '</div>';
  // 没到的礼物：点一下看看是什么
  function peek(i) {
    const m = mask(openArt(i) + '<b class="gzme-low-t">第 ' + (i + 1) + ' 天 · ' + giftName(i) + '</b>' + btns(btn('知道了', 'data-no', true)), '礼物');
    if (GIFT[i].k === 'vip') until(m, GIFT[i].n);
  }
  // 会员卡上的有效期：今天起 n 天
  function until(m, n) {
    const t = new Date(Date.now() + n * 864e5), ymd = t.getFullYear() + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0');
    m.querySelectorAll('.gzvc-cf b, .gzrd-until b').forEach((b) => { b.textContent = ymd; });
  }
  function took() { const a = S.gifts; S.gifts++; paint(a); }
  function take() {
    const i = S.gifts, g = GIFT[i];
    if (g.k === 'coin') { took(); pay(g.n, '第 ' + (i + 1) + ' 天礼物', openArt(i)); return; }
    if (g.k === 'felt') { pick(); return; }
    if (g.k === 'vip') {
      took(); sfx();
      const m = mask(openArt(i) + '<b class="gzme-low-t">会员体验卡 · ' + g.n + ' 天</b><p class="gzrd-until">有效期至 <b></b></p>' + btns(btn('关闭', 'data-no'), btn('查看会员权益', 'data-vc', true)), '会员', 'gzrd gznw-v');
      until(m, g.n);
      m.addEventListener('click', (e) => { if (e.target.closest('[data-vc]')) { m.remove(); if (Shop().openVc) Shop().openVc(); } });
      return;
    }
    const id = felt()[0]; sfx();
    const m = mask(clothArt(id, true) + '<b class="gzme-low-t">' + felt()[1] + '牌背</b><p>和桌布同款</p>' + btns(btn('换上', 'data-ok', true)), '牌背');
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) m.remove(); });
    took();
  }
  // 第 2 天：四张桌布挑一张，上面大图跟着换
  function pick() {
    let id = S.felt || 'qing';
    const m = mask('<div class="gznw-pv"></div><b class="gzme-low-t">挑一张桌布</b><div class="gznw-pk" role="radiogroup">' + LOOK.map(([x, nm]) => '<button type="button" role="radio" data-id="' + x + '"><i style="' + feltBg(x, 'mini') + '"></i><span>' + nm + '</span></button>').join('') + '</div><p>第 5 天送同款牌背</p>' + btns(btn('领取并换上', 'data-ok', true)), '挑一张桌布', 'gznw-pick');
    const show = () => { m.querySelector('.gznw-pv').innerHTML = clothArt(id, true); m.querySelectorAll('[data-id]').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); };
    show();
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (b) { id = b.dataset.id; show(); return; }
      if (e.target.closest('[data-ok]')) { S.felt = id; m.remove(); sfx(); took(); }
    });
  }
  const loot = () => '<div class="gzid-loot"><div><i class="gzid-loot-c">' + Me().COIN + '</i><b>+' + fmt(BOX[0]) + '</b></div><div><i class="gzid-loot-v"><span class="gzid-loot-vc">' + (Shop().card ? Shop().card(0) : '') + '</span></i><b>会员 ' + BOX[1] + ' 天</b></div></div>';
  function openBox() {
    const rd = boxReady();
    const m = mask('<div class="gzid-chestbig' + (rd ? ' is-ready' : '') + '">' + Day().chest(true, S.box ? 'empty' : '') + '</div><b class="gzme-low-t">新手宝箱</b>' + (rd || S.box ? '' : '<p>完成 ' + NEED + ' 项新手任务即可开启</p>') + loot() + btns(rd ? btn('领取', 'data-ok', true) : btn(S.box ? '已领取' : '知道了', 'data-no', !S.box)), '新手宝箱', 'gzid-chestm');
    until(m, BOX[1]);
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) { m.remove(); S.box = 1; paint(); pay(BOX[0], '已开启新手宝箱', Day().chest(true, 'open')); } });
  }
  // 自己跳出来的两张：第 1 天打完牌回来 = 介绍；之后每天第一次打开 = 今天的礼物
  const pig = () => (root.GongzhuPig && root.GongzhuPig.scene && root.GongzhuPig.scene.gift ? '<div class="gzart">' + root.GongzhuPig.scene.gift() + '</div>' : '<div class="gzart">' + GBOX + '</div>');
  function hello() {
    const one = S.d === 1;
    const m = mask(pig() + '<b class="gzme-low-t">' + (one ? '新手五天乐' : '第 ' + S.d + ' 天礼物') + '</b>' +
      (one ? '<p>来玩一天，打开一份礼物</p>' : '') +
      btns(btn(one ? '去看看' : '打开', 'data-ok', true)), '新手五天乐', 'gznw-hi');
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) { m.remove(); open(); if (!one) setTimeout(() => { if (page && due()) lift(S.gifts, take); }, 420); } });
  }
  // 预览：余额只在这一页里假装涨，存档一分不动
  function pay(n, title, art) { S.add += n; Me().gotCoins(n, title, null, art); }
  const askHello = (now) => { if (now || !root.GZFlow) hello(); else root.GZFlow.add({ id: 'gznew', tier: 'got', when: due, show: hello }); };

  /* ───── 预览键：跳到第几天（上线时整段删掉） ───── */
  function pvBar() {
    if (CLEAN) return;
    const b = document.createElement('div'); b.className = 'gznw-bar';
    const draw = () => { b.innerHTML = '<span>预览</span>' + [1, 2, 3, 4, 5].map((d) => '<button type="button" data-d="' + d + '"' + (S.d === d && !S.full ? ' class="on"' : '') + '>第 ' + d + ' 天</button>').join('') + '<button type="button" data-d="6"' + (S.full ? ' class="on"' : '') + '>开箱</button>'; };
    draw(); document.body.appendChild(b);
    b.addEventListener('click', (e) => {
      const x = e.target.closest('[data-d]'); if (!x) return;
      document.querySelectorAll('.gznw-m, .gzrd').forEach((m) => m.remove());
      const d = +x.dataset.d, full = d === 6;
      reset(full ? 5 : d, full); S.full = full; draw(); dot();
      if (full) { if (page) paint(); else open(); return; }
      close(); setTimeout(() => hello(), 380);
    });
  }

  const css = document.createElement('style');
  css.textContent = `
.gzmp.gznw { background: #f8ebe0; } .gznw .gzsh-mpb { display: none !important; }
.gznw .gzsh-bal.is-pop { animation: gzme-pop .4s ease-out; }
.gznw .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, ${CREAM} 45%); }
.gznw-sc { flex: none; } .gznw-act, .gznw-ts { position: relative; flex: none; box-sizing: border-box; width: 100%; background: ${CREAM}; }
.gznw-ts { flex: 1 0 auto; padding: 0 max(20px, calc(50% - 280px)) calc(env(safe-area-inset-bottom, 0px) + 26px); }
/* 坡 */
.gzdy.is-new { --pg: 58px; --pin: 38px; --tx: 31px; flex: none; min-height: 0; height: clamp(236px, 40vh, 390px); }
.gzdy.is-new .sun { right: 6%; top: 34%; width: 118px; height: 118px; }
.gzdy.is-new .sp { left: max(36px, calc(50% - 280px)); right: max(106px, calc(50% - 280px)); bottom: 26px; } .gzdy.is-new .who { margin-left: calc(var(--pg) * -.5 - 3px); }
.gzdy.is-new .sp::before { content: ''; position: absolute; left: -300%; right: -300%; top: calc(100% - 1px); height: 28px; background: ${CREAM}; }
.gzdy.is-new .hd .lf { font-size: 14px; font-weight: 700; color: ${RED}; font-variant-numeric: lining-nums; }
.gzdy.is-new .sp em { width: 15px; height: 15px; margin: -7.5px 0 0 -7.5px; } .gzdy.is-new .sp em.is-end { width: 18px; height: 18px; margin: -9px 0 0 -9px; border: 3px solid #c99a3a; background: #fbe6ae; }
.gzdy.is-new .sp em.is-end.on { border-color: ${RED}; background: ${RED}; box-shadow: inset 0 0 0 2px #fbe6ae; }
.gzdy.is-new .who { margin-top: calc(var(--pg) * -.815 - 12px); } .gzdy.is-new.is-at0 .who { margin-top: calc(var(--pg) * -.815 - 3px); } .gzdy.is-new.is-at0 .r1 { display: none; }
.gzdy.is-new.is-all .who { margin-top: calc(var(--pg) * -.815 - 14px); }
/* 礼盒：蹲在自己的圆点上沿、圆点整个露着；今天那只一下一下地跳，点一下盖子掀开 */
.gzdy .pin { width: var(--pin); height: var(--pin); margin: calc(var(--pin) * -.96 - 8px) 0 0 calc(var(--pin) / -2); padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; transform-origin: 50% 96%; } .gzdy .pin.is-last { margin-top: calc(var(--pin) * -.96 - 9.5px); }
.gzdy .pin::after { content: ''; position: absolute; inset: -10px -6px -22px; }   /* 点得到的地方大一圈，连圆点一起 */
.pin svg, .gznw-tm i svg { display: block; width: 100%; height: 100%; overflow: visible; }
.pin .gl { transform-box: fill-box; transform-origin: 0 100%; transition: transform .3s cubic-bezier(.3, 1.5, .5, 1); } .pin.is-open .gl { transform: translate(-3px, -9px) rotate(-26deg); }
.gzdy .pin.is-now:not(.is-open) { animation: gznwHop 1.5s ease-in-out infinite; }
@keyframes gznwHop { 0%, 46%, 100% { transform: none; } 10% { transform: scale(1.06, .92); } 24% { transform: translateY(-8px) rotate(-4deg); } 36% { transform: scale(1.03, .97); } }
/* 坡顶的新手宝箱：底下写做了几项 */
.gzdy .top { left: 100%; display: grid; justify-items: center; width: 58px; transform: translate(var(--tx), calc(-100% + 24px)); } .gzdy .top.is-got { transform: translate(var(--tx), calc(-100% + 4px)); } .gzdy.is-new .bx.is-top svg { display: block; width: 58px; overflow: visible; }
.gzdy .top b { height: 18px; margin-top: 2px; font: 700 13px/18px 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #8a8273; white-space: nowrap; }
/* 弹窗里打开的礼盒 */
.gznw-ob { position: relative; width: 240px; height: 190px; margin: 0 auto -4px; } .gznw-ob > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.gznw-ob .in { position: absolute; left: 0; right: 0; top: 0; height: 132px; animation: gznwUp .46s cubic-bezier(.3, 1.3, .5, 1) .1s both; } .gznw-ob .ld { animation: gznwLid .34s ease-out both; }
@keyframes gznwUp { from { opacity: 0; transform: translateY(58px) scale(.7); } } @keyframes gznwLid { from { opacity: 0; transform: translate(60px, -60px); } }
.gznw-ob .in > svg { position: absolute; left: 60px; top: 38px; width: 120px; height: 84px; }
.gznw-ob .gznw-vc { position: absolute; left: 0; top: 0; } .gznw-ob .gznw-vc .gzvt-mini.gzvt-big { top: 68px; transform: rotate(-7deg) scale(.54); }
.gznw-ob .gznw-bk { left: 120px; top: 78px; width: 66px; height: 92px; margin: -46px 0 0 -33px; border-radius: 6px; } .gznw-ob .gznw-bk.a { transform: rotate(-17deg) translateX(-12px); } .gznw-ob .gznw-bk.c { transform: rotate(17deg) translateX(12px); }
.gznw-sw { position: absolute; left: 120px; top: 26px; width: 62px; height: 66px; margin-left: -31px; box-sizing: border-box; border-radius: 9px; box-shadow: inset 0 0 0 1.5px rgba(29, 27, 24, .75); transform-origin: 50% 210%; } .gznw-sw.f0 { transform: rotate(-27deg); } .gznw-sw.f1 { transform: rotate(-9deg); } .gznw-sw.f2 { transform: rotate(9deg); } .gznw-sw.f3 { transform: rotate(27deg); }
.gzrd .gzrd-art:has(.gznw-ob) { width: 240px; } .gznw-v .gzmp-ra { grid-template-columns: 2fr 3fr; } .gznw-v .gzmp-btn { padding: 0 6px; white-space: nowrap; }
.gznw-bk { position: absolute; left: 50%; top: 50%; width: 21px; height: 29px; margin: -14.5px 0 0 -10.5px; border-radius: 3px; background: center / 100% 100% no-repeat; box-shadow: 0 0 0 .8px rgba(29, 27, 24, .5); transform-origin: 50% 150%; }
.gznw-bk.a { transform: rotate(-16deg); } .gznw-bk.c { transform: rotate(16deg); } .gznw-bk.b { transform: none; }
.gznw-fan { position: relative; display: block; width: 100%; height: 100%; }
.gznw-vc { position: relative; display: block; width: 100%; height: 100%; } .gznw-vc .gzvt-mini.gzvt-big { position: absolute; left: 50%; top: 50%; width: 300px; height: 185px; margin: -92.5px 0 0 -150px; filter: none; animation: none; transform: rotate(-8deg) scale(.128); }
.gznw-vc .gzvt-mini.gzvt-big > .gzvc-card { transform: none; } .gznw-vc .gzvc-card::after { content: none !important; }
/* 领取 / 明天领什么 */
.gznw-act { display: grid; justify-items: center; padding: 2px 20px 4px; }
.gznw-go { width: 100%; max-width: 480px; height: 50px; font-size: 18px; letter-spacing: .06em; }
.gznw-tm { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 50px; margin: 0; padding: 0 12px; border: 0; background: none; font: 700 16px/1.3 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; font-variant-numeric: lining-nums; color: #6a6358; } button.gznw-tm { cursor: pointer; -webkit-tap-highlight-color: transparent; } .gznw-tm i { width: 32px; height: 32px; }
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
.gznw-tk .go:active { transform: translateY(2px); box-shadow: none; } .gznw-tk .go.is-c { background: ${RED}; color: ${CREAM}; animation: gzidNudge 2.4s ease-in-out .5s infinite; }
.gznw-tk > em, .gznw-tk .go:disabled { border-color: #cfc6b6; background: #ebe5d8; color: #a69c8a; box-shadow: 0 2px 0 #cfc6b6; cursor: default; transform: none; }
.gznw-tk.is-got .ti { opacity: .45; filter: grayscale(.6); } .gznw-tk.is-got .t { color: #8a8275; } .gznw-tk.is-got .s b { color: #b5a98f; } .gznw-tk.is-got .gzme-coin { opacity: .5; }
.gznw-ls.is-lk .gznw-tk > :is(.ti, .t, .s) { opacity: .5; }
/* 弹窗 */
.gznw-m .gzmp-rc { width: min(308px, 100%); gap: 12px; } .gznw-m p { margin: -4px 0 0; font-size: 14.5px; color: #6a6358; } .gznw-m .gzmp-ra.is-1 { grid-template-columns: 1fr; } .gznw-m .gzmp-ra .gzmp-btn { height: 44px; font-size: 16px; }
.gznw-m .gzart { width: 150px; margin: 0 auto -2px; } .gznw-m .gzart svg { display: block; width: 100%; height: auto; overflow: visible; }
.gznw-tbl { --sh: 150px; position: relative; width: 100%; height: 150px; border-radius: 14px; box-shadow: inset 0 0 0 1.5px rgba(29, 27, 24, .8); overflow: hidden; }
.gznw-pv { width: 100%; } .gznw-tbl .gznw-fan { position: absolute; left: 28%; top: 50%; width: 0; height: 0; } .gznw-tbl .gznw-bk { width: 58px; height: 81px; left: 0; top: 0; margin: -42px 0 0 -29px; border-radius: 6px; box-shadow: 0 0 0 1px rgba(29, 27, 24, .5), 0 3px 8px rgba(20, 18, 15, .2); }
.gznw-pk { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: 100%; } .gznw-pk button { display: grid; justify-items: center; gap: 6px; padding: 0; border: 0; background: none; color: #6a6358; font: 700 14px/1.2 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gznw-pk i { display: block; box-sizing: border-box; width: 100%; aspect-ratio: 1; border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(29, 27, 24, .25); } .gznw-pk .on { color: ${RED}; } .gznw-pk .on i { box-shadow: 0 0 0 2px ${CREAM}, 0 0 0 4.500px ${RED}; }
/* 主页面右上角四颗：最窄的手机收起「会员」（菜单里有） */
@media (max-width: 350px) { .gzmn-row.has-new [data-k="vc"] { display: none; } }
/* 小屏 */
@media (max-width: 374px) { .gzdy.is-new { --pg: 48px; --pin: 32px; --tx: 26px; } .gzdy.is-new .sp { left: 32px; right: 88px; } .gzdy.is-new .bx.is-top svg { width: 50px; } .gzdy .top { width: 50px; } .gznw-tabs button { font-size: 12px; } .gznw-tabs .gzid-lk { width: 10px; height: 10px; } .gznw .wd { display: none; } .gznw-tk .t { font-size: 15px; } }
@media (max-width: 340px) { .gznw-tabs .gzid-lk, .gznw-tk .br { display: none; } }
@media (max-height: 700px) { .gzdy.is-new .hd p b { font-size: 42px; } .gznw-tk { min-height: 56px; padding: 5px 0; } .gznw-go { height: 46px; } .gznw-ts h3 { padding: 10px 0 8px; } }
@media (min-width: 700px) { .gzdy.is-new { --pg: 72px; --pin: 54px; --tx: 42px; } .gzdy.is-new .sp { right: max(120px, calc(50% - 180px)); } .gzdy.is-new .bx.is-top svg, .gzdy .top { width: 70px; } }
@media (prefers-reduced-motion: reduce) { .gzdy .pin.is-now:not(.is-open), .gznw-tk .go.is-c, .gznw-ob .in, .gznw-ob .ld { animation: none; } }
/* 预览键 */
.gznw-bar { position: fixed; z-index: 9999; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 6px); transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 4px 6px 4px 10px; border-radius: 999px; background: rgba(29, 27, 24, .86); color: #e9dfcb; font: 12px/1 sans-serif; white-space: nowrap; }
.gznw-bar button { padding: 6px 7px; border: 0; border-radius: 999px; background: none; color: inherit; font: inherit; cursor: pointer; } .gznw-bar button.on { background: ${GOLD}; color: ${INK}; }
.gz-app:not(.is-cover) ~ .gznw-bar { display: none; } .gznw:has(~ .gznw-bar) .gznw-ts, .gznw-bar ~ .gznw .gznw-ts { padding-bottom: 60px; }
`;
  document.head.appendChild(css);
  // add：预览里假装领到的猪币；pv：只给测试脚本用
  root.GongzhuNew = { on: () => true, news, open, page: () => page, add: () => S.add, pv: (d) => { if (d) { reset(d); paint(); } else if (due()) { if (!S.felt && S.gifts === 1) S.felt = 'pond'; took(); } }, icon: ICON, title: '新手五天乐', hello: () => hello() };
  const go = () => { pvBar(); if (S.d > 1 && !FULL0) askHello(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})(window);
