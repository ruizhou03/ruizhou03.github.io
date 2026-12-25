/* 拱猪 · 新手五天乐（window.GongzhuNew，2026-12-24 用户：右上角加一个「新手」，把新手任务、限时任务、新手签到礼收在一起，让新人头几天天天想回来；同日看过五版预览后说「可以上线」）
 * 谁看得到：上线以后才有的新号（GongzhuStats.newborn，看猪币账本第一笔的时间），从那天起 7 天。老玩家看不到；上线时正在做三天版（gongzhu-id-pv.js）的照旧做完。
 * ?gznew=0 关（新号回到三天版）。
 * ?gznew=b 预览，老玩家也能看，全是假数据：不发猪币、不发外观、不写存档。b2 … b5 第几天；be 第 2 天就把第 3、4 天的任务提前做完；bf 五只礼盒都开了、能开宝箱；加 ,clean 不出底下那排「预览」键（截图用）
 * 规则（用户看图定的方向，细节我定）：
 *   · 5 天，每天 3 项任务、一只礼盒。做完当天 3 项 + 真到了那天，那天的礼盒才能开；7 天内有效，漏两天也来得及。15 项都是自己打牌就能做完的
 *   · 任务一开始就都在记进度，可以提前做完。提前做完的：任务键写「待解锁」、礼盒小跳着等，到了那天自动变成能领、能开
 *   · 15 项任务全做完、到了第 5 天，坡顶的新手宝箱能开（不看礼盒开没开）。设密码、绑邮箱、放桌面、和好友联机放在「更多奖励」，不卡礼盒；前三样的奖励照原来的流程自动发（gongzhu-id-pv.js / gongzhu-acct-pv.js），这里只显示做没做
 *   · 7 天过了：做完没领的还能领（图标留着，领完就收），没做完的不再算；账号三条回到任务页「福利」那边
 *   · 礼盒的样子跟着进度走：0 / 3 不动 → 1 / 3 偶尔晃 → 2 / 3 轻跳一下 → 提前做完、还没到那天 = 轻跳两下 → 能开 = 跳两下、一道柔光扫过盒面、旁边闪几颗小星。用户 12-24：背后的光芒、光环「过于廉价」，蹦太高「太夸张」，要「比较收敛的光影」；没到那天不要光、也不要画锁。页面上没有「打开」的大按钮、也不写明天能领什么
 *   · 自己跳的弹窗只有一张宣传画「新手五天乐」：第 1 天打完牌（或学完教程）第一次回到主页面、第 2 天起每天第一次打开；那天已经自己点进来过就不弹
 * 存档 gz.nw.v1（跟账号走）= { d0 第几天从哪天数, got 领过的任务, open 开过的礼盒, felt 挑的桌布, box 开过宝箱, emo 互动过, hi 哪天弹过, end 到期那一刻的进度 }，做了事才写。
 *   局数、羊、变压器、第一、得分为正、真人局 = gz.stats.v1 的 cum（gongzhu-stats.js 每局结束时加）；教程 = gz.tutdone.v1；账号三样问 GongzhuId.acct()
 * 样子照签到 / 任务的整页一体：天、山坡上的路。每个圆点上一只礼盒，点开才看到里面是什么；新手宝箱在坡顶 */
(function (root) {
  'use strict';
  const Q = (/[?&]gznew=([\w,]+)/.exec(root.location.search) || [])[1] || '';
  if (Q === '0') return;
  const PV = /^b/.test(Q);   // 预览：假数据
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
  // [键, 写什么, 猪币, 要几次, 图]；.wd = 窄屏收起来的字。用户 12-24：任务下面的说明小字「完全都不要」，别再加
  // 对局数是累计的，用户 12-24 定：每天要打的局数严格递增、数要凑整 → 每天 3 / 4 / 5 / 8 / 10 局，累计 3 / 7 / 12 / 20 / 30；一天只放一条对局数。「没吃到猪」太容易，不要
  // 名次、得分都按「一局」算，不按「一盘」（盘有长有短，按盘会逼人挑短的打）。入门机器人自战：一局第一 28%、得分为正 18%、变压器 25%、羊 25%（gongzhu-econ/1224/E1.txt）
  const TASKS = [
    [['tut', '学完「新手教程」', 500, 1, 'tut'], ['r3', '打满 3 局', 500, 3, 'r3'], ['sh1', '吃到 1 次羊', 100, 1, 'sheep']],
    [['r7', '累计打满 7 局', 500, 7, 'r7'], ['fi1', '单局拿到第一', 100, 1, 'first'], ['emo', '点别家头像互动 1 次', 100, 1, 'emo']],
    [['r12', '累计打满 12 局', 500, 12, 'r10'], ['db1', '吃到 1 次变压器', 100, 1, 'dbl'], ['pos', '单局得分为正', 100, 1, 'pos']],
    [['r20', '累计打满 20 局', 500, 20, 'r10'], ['adv', '学完「明牌教程」', 200, 1, 'adv'], ['sh3', '累计吃到 3 次羊', 100, 3, 'sheep']],
    [['r30', '累计打满 30 局', 500, 30, 'r10'], ['db3', '累计吃到 3 次变压器', 100, 3, 'dbl'], ['fi3', '累计 3 局拿到第一', 200, 3, 'first']],
  ];
  // 不卡礼盒，随时能做
  const MORE = [['net', '和好友联机 1 局', 1000, 1, 'net'], ['pw', '为账号设置密码', 2000, 1, 'pw'], ['mail', '为账号绑定邮箱', 2000, 1, 'mail'], ['home', '添加「拱猪」到<span class="wd">手机</span>桌面', 5000, 1, 'home']];
  const GO_T = { tut: '去学习', adv: '去学习', pw: '去设置', mail: '去绑定', home: '去添加' };

  const ACCT = { pw: 1, mail: 1, home: 1 };   // 奖励由各自的流程自动发，这里没有「领取」

  /* ───── 进度 ───── */
  // S：d 第几天、v 做到多少（r 局数 / sh 羊 / db 变压器 / fi 第一，其余 1 = 做到了）、open 开过的礼盒、got 领过的任务、over 7 天过了
  let S = null;
  const DEMO = {
    1: { d: 1, r: 2, sh: 1 },
    2: { d: 2, r: 6, sh: 1, fi: 1, tut: 1, emo: 1 },
    3: { d: 3, r: 12, sh: 2, db: 1, fi: 1, tut: 1, emo: 1, pos: 1, mail: 1 },
    4: { d: 4, r: 17, sh: 3, db: 2, fi: 3, tut: 1, emo: 1, pos: 1, adv: 1, mail: 1 },
    5: { d: 5, r: 30, sh: 4, db: 3, fi: 4, tut: 1, emo: 1, pos: 1, adv: 1, mail: 1 },
    e: { d: 2, r: 20, sh: 3, db: 2, fi: 2, tut: 1, emo: 1, pos: 1, adv: 1 },
    f: { d: 5, r: 32, sh: 4, db: 4, fi: 5, tut: 1, emo: 1, pos: 1, adv: 1, mail: 1, net: 1 },
  };
  function reset(w) {
    const v = DEMO[w], n = w === 'f' ? 5 : v.d - 1;   // 前几天的礼盒开过、任务领过
    S = { w: String(w), d: v.d, v, open: {}, felt: n > 1 ? 'pond' : '', got: {}, box: 0, tab: v.d };
    for (let i = 0; i < n; i++) { S.open[i] = 1; TASKS[i].forEach(([k]) => { S.got[k] = 1; }); }
    MORE.forEach(([k]) => { if (v[k]) S.got[k] = 1; });
  }
  const KEY = 'gz.nw.v1', COINS = 'gz.mepv.v1';
  const dayNo = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5), today = () => dayNo(Date.now());
  const raw = (k) => { try { return root.localStorage.getItem(k); } catch (_) { return null; } };
  const memo = {};   // 主页面一有动静就会来问红数字：存档没变就不重新解析
  const read = (k) => { const s = raw(k), c = memo[k]; if (c && c.s === s) return c.v; let v = null; try { v = JSON.parse(s); } catch (_) { /* 坏了当没有 */ } memo[k] = { s, v }; return v; };
  const put = (k, s) => { try { if (s == null) root.localStorage.removeItem(k); else root.localStorage.setItem(k, s); } catch (_) { /* 满了 / 无痕 */ } return raw(k) === s; };
  // 这个号归不归「新手五天乐」管。老玩家在这一页里不会变成新手，问过一次就记住
  let old = false;
  function mine() {
    if (PV) return true;
    if (old) return false;
    const St = root.GongzhuStats, nb = read('gz.nb.v1');
    if (!St || !St.newborn || !(St.newborn(read(COINS), read('gz.stats.v1')))) { old = true; return false; }
    return !(nb && nb.got && Object.keys(nb.got).length);   // 三天版里领过奖的：照三天版做完
  }
  function load() {
    if (PV) return S;
    const o = read(KEY) || {}, me = read(COINS), c = (read('gz.stats.v1') || {}).cum || {}, tu = read('gz.tutdone.v1') || {};
    const d0 = o.d0 || dayNo((me && me.led && me.led[0] && me.led[0].t) || Date.now()), d = Math.max(1, today() - d0 + 1), over = d > WIN;
    let v = { r: c.r | 0, sh: c.sh | 0, db: c.db | 0, fi: c.fi | 0, pos: c.ps ? 1 : 0, net: c.fr ? 1 : 0, tut: tu.basic ? 1 : 0, adv: tu.adv ? 1 : 0, emo: o.emo ? 1 : 0 };
    if (over) { if (!o.end) save((x) => { x.end = v; }); else v = Object.assign({}, o.end); }   // 到期那一刻做到哪就是哪
    Object.assign(v, (root.GongzhuId && root.GongzhuId.acct ? root.GongzhuId.acct() : {}));
    S = { d, d0, v, over, open: o.open || {}, felt: o.felt || '', got: o.got || {}, box: o.box ? 1 : 0, hi: o.hi || 0, tab: S ? S.tab : Math.min(d, N) };
    return S;
  }
  function save(f) {
    const o = JSON.parse(JSON.stringify(read(KEY) || {}));
    if (!o.d0) { const me = read(COINS); o.d0 = dayNo((me && me.led && me.led[0] && me.led[0].t) || Date.now()); }
    f(o);
    return put(KEY, JSON.stringify(o));
  }
  /* 领东西：先记「领过」再发，中间断了也不会重复领；有一样没存进去就整份退回点之前的样子（商店那边自己会退） */
  function deal(mark, give) {
    if (PV) { mark(S); return true; }
    const was = [KEY, COINS].map((k) => [k, raw(k)]);
    if (save((o) => { o.got = o.got || {}; o.open = o.open || {}; mark(o); }) && give()) { load(); return true; }
    was.forEach(([k, s]) => put(k, s));
    if (Me().refresh) Me().refresh();
    load(); paint();
    if (root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'say', title: '未能保存', note: '手机空间不足' });
    return false;
  }
  if (PV) reset((/^b([1-5ef])/.exec(Q) || [0, 1])[1]);
  const pay = (n, why) => Me().pay(n, why) !== false;
  const mark = (k) => { if (PV || !mine() || load().over || S.v[k]) return; save((o) => { o[k] = 1; }); };   // 打牌时做到的（点别家头像互动）
  const val = ([k, , , m]) => { const v = S.v, a = /^(r|sh|db|fi)\d/.exec(k); return Math.min(m, (a ? v[a[1]] : v[k]) || 0); };
  const done = (t) => !!S.got[t[0]] || val(t) >= t[3], isGot = (t) => (ACCT[t[0]] ? done(t) : !!S.got[t[0]]);
  const can = (t, i) => !isGot(t) && done(t) && (i == null || i < S.d);   // 能领：做完了、也到那天了（更多奖励不看天）
  const nDone = (i) => TASKS[i].filter(done).length;
  // 礼盒：got 开过 / ready 能开 / hold 提前做完、等那一天 / p0 p1 p2 做了几项
  const bst = (i) => (S.open[i] ? 'got' : nDone(i) < 3 ? 'p' + nDone(i) : i < S.d ? 'ready' : 'hold');
  const at = () => { let i = 0; while (S.open[i]) i++; return i; };   // 小猪走到第几个圆点：前面的礼盒都开过
  // 坡顶宝箱看的是任务，不看礼盒开没开：15 条全做完、到了第 5 天就能领（用户 12-24：重心放在「完成全部新手任务」）
  const allDone = () => TASKS.flat().every(done), boxReady = () => !S.box && S.d >= N && allDone();
  const news = () => (load(), TASKS.reduce((n, ts, i) => n + (bst(i) === 'ready' ? 1 : 0) + ts.filter((t) => can(t, i)).length, 0) + MORE.filter((t) => can(t)).length + (boxReady() ? 1 : 0));
  const live = () => mine() && !load().over;            // 还在 7 天里
  const on = () => mine() && (!load().over || news() > 0);   // 右上角出不出：到期了还有做完没领的，图标留着
  // 挑的桌布；第 5 天送同款牌背，那款已经在商店买过就换一款没有的
  const nameOf = (id) => (LOOK.find((x) => x[0] === id) || LOOK[1])[1];
  const owned = (cat, id) => !PV && !!Shop().own && Shop().own(cat, id);
  const backId = () => (S.felt && !owned('back', S.felt) ? S.felt : (LOOK.find(([x]) => !owned('back', x)) || [S.felt || LOOK[1][0]])[0]);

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
  // 盒身一直伸到盖子底下：盖子颠起来的时候只露出更多盒身，不会有空隙
  // 能开的那只（on）多两样：一道斜斜的柔光扫过盒面（盒身、盖子各裁各的，不会漏到外面），扫完旁边闪三颗小星
  let gid = 0;
  const clip = (d, w) => { const id = 'gznwc' + (++gid); return '<clipPath id="' + id + '">' + d + '</clipPath><g clip-path="url(#' + id + ')" stroke="none"><g class="sw"><path d="' + w + '" fill="#fff" opacity=".42"/></g></g>'; };
  const star = (x, y, k, n) => '<path class="st s' + n + '" d="M' + x + ' ' + (y - k) + 'Q' + x + ' ' + y + ' ' + (x + k) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + k) + 'Q' + x + ' ' + y + ' ' + (x - k) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - k) + 'Z" fill="#e2a63a" stroke="none"/>';
  const GLINT = 'M9 10H17L5 50H-3ZM20 10H23L11 50H8Z';
  const gbox = (on) => '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"><g class="gb"><path d="M5.5 15.5h37v27a3.5 3.5 0 0 1-3.5 3.5H9a3.5 3.5 0 0 1-3.5-3.5Z" fill="' + RED + '"/><path d="M19.5 15.5h9V46h-9Z" fill="' + GOLD + '"/>' + (on ? clip('<rect x="6.5" y="16.5" width="35" height="28.5" rx="2.5"/>', GLINT) : '') + '</g>' +
    (on ? LID.replace(/<\/g>$/, clip('<rect x="3.5" y="14" width="41" height="7.5" rx="1.6"/>', GLINT) + '</g>') : LID) + '</g>' + (on ? star(49, 5, 6, 1) + star(-2, 9, 4.6, 2) + star(52, 27, 3.8, 3) : '') + '</svg>';
  const GBOX = gbox(false);
  // 坡顶宝箱能开时也是同一道光、同样几颗星
  const shine = (h) => h.replace(/<\/svg>$/, clip('<path d="M11.5 53V34A18.5 18.5 0 0 1 30 15.5h60A18.5 18.5 0 0 1 108.5 34V53H110.5V57H108.5V90A6.5 6.5 0 0 1 102 96.5H18A6.5 6.5 0 0 1 11.5 90V57H9.5V53Z"/>', 'M20 8H40L14 102H-6ZM47 8H54L28 102H21Z') + star(116, 8, 12, 1) + star(2, 16, 9, 2) + star(121, 44, 7.5, 3) + '</svg>');
  function inside(i) {   // 盒子里冒出来的东西；.gzrd-big = 金币雨从这枚猪币飞出去
    const g = GIFT[i], id = backId();
    if (g.k === 'coin') return svg(coin(4, 38, 50) + coin(110, 38, 50) + '<g class="gzrd-big">' + coin(42, 6, 80) + '</g>', '0 0 164 92');
    if (g.k === 'vip') return vipCard();
    if (g.k === 'felt') return '<div class="four">' + LOOK.map(([x], n) => '<i style="--n:' + n + ';' + feltBg(x, 'mini') + '"></i>').join('') + '</div>';
    return S.felt ? '<div class="set"><i style="' + feltBg(id, 'mini') + '"></i>' + card(id) + '</div>' : '<div class="four is-c">' + LOOK.map(([x], n) => '<i style="--n:' + n + ';background-image:url(' + backImg(x) + ')"></i>').join('') + '</div>';
  }
  /* 弹窗里打开的礼盒，从后到前：地上的盖子和盒子里面 → 礼物（整个浮在盒子上方，不插进盒子里）→ 盒子正面。
   * 用户 12-24 说第一版有图层问题（礼物、盖子、盒沿互相压）：现在礼物和盒子、盖子都不挨着，桌布和牌背一律端正 */
  const openArt = (i) => '<div class="gznw-ob is-' + GIFT[i].k + '"><svg class="bk" viewBox="0 0 240 192" aria-hidden="true"><ellipse cx="116" cy="186" rx="100" ry="4.5" fill="' + INK + '" opacity=".1"/><g transform="translate(45 165) rotate(-20) scale(1.75) translate(-24 -17.7)" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round">' + LID + '</g><path d="M70 138l9-13h82l9 13Z" fill="#7c2620" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/></svg>' +
    '<div class="in">' + inside(i) + '</div><svg class="ft" viewBox="0 0 240 192" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"><path d="M70 137h100v41a7 7 0 0 1-7 7H77a7 7 0 0 1-7-7Z" fill="' + RED + '"/><path d="M108.5 137h23v48h-23Z" fill="' + GOLD + '"/></g></svg></div>';
  const IC = {
    pos: () => svg('<rect x="6" y="9" width="32" height="26" rx="5" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 22h9M16.5 17.5v9" stroke="#3f7a52" stroke-width="3" stroke-linecap="round"/><path d="M26 17.5l3.5-2V27" fill="none" stroke="#3f7a52" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
    emo: () => ((root.GongzhuSocial || {}).ART || {}).tomato || '',
    first: () => svg('<path d="M16 6 10 6l7 13M28 6h6l-7 13" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round"/><circle cx="22" cy="27" r="12.5" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="22" cy="27" r="9.2" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><path d="M19.5 23.5 22.7 21v12M19.3 33h6.8" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    // 明牌：一张牌翻开给大家看
    adv: () => svg('<g transform="translate(15 23) rotate(-14)"><rect x="-9.5" y="-13.5" width="19" height="27" rx="3.4" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.7"/><rect x="-6.8" y="-10.8" width="13.6" height="21.6" rx="1.7" fill="none" stroke="#f3d9c9" stroke-width="1.1"/></g><g transform="translate(27.5 21.5) rotate(9)"><rect x="-10.5" y="-15" width="21" height="30" rx="3.7" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.7"/><path d="M0-7.5C-4.5-11-8-7.5-6.5-3.5-5.2-.3-2 2.5 0 5 2-2.5 5.2-.3 6.5-3.5 8-7.5 4.5-11 0-7.5Z" transform="translate(0 2)" fill="none"/><path transform="scale(.86)" d="M0 9C-8 3-9.5-1-9.5-4A4.9 4.9 0 0 1 0-5.6 4.9 4.9 0 0 1 9.5-4C9.5-1 8 3 0 9Z" fill="' + RED + '"/></g>'),
  };
  const taskIc = (k) => (IC[k] ? '<i class="ti">' + IC[k]() + '</i>' : Day().ic(k));


  /* ───── 坡和路：小猪从左往右走，今天的礼物在它前面一格，领了就走过去 ───── */
  function scene() {
    const K = Day().kit, { yy, far, mid, H } = K, a = at(), u = a / N, A = '#efdccf', B = '#ead2c4';
    const hl = (h, c) => '<svg class="hl' + (c ? ' ' + c : '') + '" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + h + '</svg>';
    let pts = '';
    for (let i = 1; i <= N; i++) {
      const st = bst(i - 1), x = 'left:' + P1(i / N * 100) + '%;top:' + P1(yy(i / N)) + 'px', ls = i === N ? ' is-last' : '';
      pts += '<em class="' + (st === 'got' ? 'on' : '') + (i === N ? ' is-end' : '') + '" style="' + x + '"></em>' +
        (st === 'got' ? '' : '<button type="button" class="pin is-' + st + ls + '" data-gift="' + i + '" style="' + x + '" aria-label="第 ' + i + ' 天礼物">' + gbox(st === 'ready') + '</button>');
    }
    const rd = boxReady(), n = TASKS.flat().filter(done).length;
    pts += '<span class="top" style="top:' + P1(yy(1)) + 'px"><button type="button" class="bx is-top is-' + (S.box ? 'got' : rd ? 'ready' : n < 5 ? 'p0' : n < 10 ? 'h1' : 'h2') + '" data-box aria-label="新手宝箱">' + (rd ? shine(Day().chest(true)) : Day().chest(true, S.box ? 'empty' : '')) + '</button></span>';
    const lf = WIN - S.d, hh = Math.max(1, 24 - new Date().getHours());
    return '<div class="gzdy is-new' + (a ? '' : ' is-at0') + (a === N ? ' is-all is-joy' : '') + '" style="--u:' + u + ';--y:' + P1(yy(u)) + 'px">' +
      '<div class="sky" aria-hidden="true"><i class="sun"></i>' + K.cloud('46%', '10%', 56, 0) + K.cloud('84%', '6%', 40, -9) + K.cloud('26%', '43%', 34, -16) + '</div>' +
      '<div class="hd">' + (S.over ? '<p>已结束</p><div class="lf">请领取剩余奖励</div>' : '<p>第 <b>' + S.d + '</b> 天</p><div class="lf">剩余 ' + (lf > 0 ? lf + ' 天 ' : '') + hh + ' 小时</div>') + '</div>' +
      '<div class="sp">' + hl(K.hill(far, A)) + K.tree(0.3, far, 'h', 26, B) + K.tree(0.7, far, 's', 28, B) + K.tree(-0.6, far, 'c', 28, B) + K.tree(1.5, far, 'h', 30, B) + hl(K.hill(mid, B)) +
      hl(K.hill(yy, CREAM) + '<path class="r0" d="' + K.line(yy, -3, 1, 120) + '"/>') + hl('<path d="' + K.line(yy, 0, 1, 60) + '"/>', 'r1') + pts +
      '<span class="who">' + ((root.GongzhuSocial || {}).PIG_B || '') + '</span></div></div>';
  }
  const giftName = (i) => { const g = GIFT[i]; return g.k === 'coin' ? '<span class="gznw-amt">' + Me().COIN + '+' + fmt(g.n) + '</span>' : g.k === 'vip' ? '会员 ' + g.n + ' 天' : g.k === 'felt' ? '自选桌布' : S.felt ? nameOf(backId()) + '牌背' : '同款牌背'; };
  /* 任务键：去完成（各自跳到对的地方）→ 领取 → 已领取；提前做完、还没到那天 = 待解锁，到了那天自动变成「领取」 */
  function rowHtml(t, i) {
    const [k, nm, n, m, ic] = t, got = isGot(t), v = val(t);
    const btn = got ? '<em>' + (ACCT[k] ? '已完成' : '已领取') + '</em>' : can(t, i) ? '<button type="button" class="go is-c" data-get="' + k + '">领取</button>' : done(t) ? '<em class="is-wait">待解锁</em>' : S.over ? '<em>已结束</em>' : '<button type="button" class="go" data-todo="' + k + '">' + (GO_T[k] || '去完成') + '</button>';
    return '<div class="gznw-tk' + (got ? ' is-got' : '') + '" data-k="' + k + '">' + taskIc(ic) + '<span class="t">' + nm + '</span><span class="s"><b>' + Me().COIN + '+' + fmt(n) + '</b>' + (m > 1 && !got ? '<span class="pr">' + Day().bar(v, m) + '</span>' : '') + '</span>' + btn + '</div>';
  }
  function tasksHtml() {
    const tb = S.tab, more = S.over ? MORE.filter((t) => !ACCT[t[0]] && done(t)) : MORE;   // 到期后账号三条在任务页「福利」里，这里不再放
    return '<h3>新手任务</h3><div class="gznw-tabs" role="tablist">' + TASKS.map((ts, i) => '<button type="button" role="tab" aria-selected="' + (tb === i + 1) + '" data-tab="' + (i + 1) + '" class="' + (tb === i + 1 ? 'on' : '') + (i >= S.d ? ' is-lk' : '') + '">第 ' + (i + 1) + ' 天' + (ts.some((t) => can(t, i)) ? '<i></i>' : '') + '</button>').join('') + '</div>' +
      '<div class="gznw-ls">' + TASKS[tb - 1].map((t) => rowHtml(t, tb - 1)).join('') + '</div>' + (more.length ? '<h3>更多奖励</h3><div class="gznw-ls">' + more.map((t) => rowHtml(t)).join('') + '</div>' : '');
  }

  /* ───── 整页 ───── */
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  let page = null, sig = '', iv = 0;
  // 页面开着时进度变了（设好密码回来、过了零点、别的标签页领过）：没有弹窗挡着就重画
  const sigNow = () => JSON.stringify([S.d, S.over, S.v, S.open, S.got, S.box]);
  const watch = () => { if (!page || document.hidden || lifting || document.querySelector('.gzmp-mask')) return; load(); if (sigNow() !== sig) paint(); };
  const $ = (q) => page && page.querySelector(q);
  function paint(from) {   // from：小猪从第几格走过来
    if (!page) return;
    load(); sig = sigNow();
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
    load(); S.tab = Math.min(S.d, N); seen();
    page = document.createElement('section');
    page.className = 'gzmp is-b is-pol gznw'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', '新手五天乐');
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>新手五天乐</h2><span class="gzsh-bal" data-ledgo role="button" tabindex="0" aria-label="猪币流水">' + Me().COIN + '<b data-coins>' + fmt(Me().coins()) + '</b></span></div>' +
      '<div class="gzmp-body"><div class="gznw-sc"></div><div class="gznw-ts"></div></div>';
    document.body.appendChild(page);
    paint();
    page.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    clearInterval(iv); iv = setInterval(watch, 1000);
    if (reduce()) { page.style.transition = 'none'; page.classList.add('is-on'); } else requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on')));
  }
  // 任务领取：和任务页一样，金币从「已领取」飞进右上角余额，不弹窗
  function fly(t) {
    const b = Me().coins() + (PV ? t[2] : 0);
    Me().fly($('.gznw-tk[data-k="' + t[0] + '"] em'), $('.gzsh-bal'), b - t[2], b);
  }
  const onKey = (e) => { if (e.key === 'Escape' && page && !document.querySelector('.gzmp-mask')) close(); };
  function close(how) {   // how === 'fade'：去学教程，直接上牌桌，原地淡掉；其余往右滑走 = 返回
    if (!page) return;
    const p = page; page = null; clearInterval(iv); dot();
    document.removeEventListener('keydown', onKey);
    p.classList.remove('is-on'); if (how === 'fade') p.classList.add('is-fade'); setTimeout(() => p.remove(), 340);
  }
  function onClick(e) {
    const q = (s) => e.target.closest(s), tb = q('[data-tab]'), gt = q('[data-get]'), gf = q('[data-gift]');
    if (q('[data-x]')) { close(); return; }
    if (q('[data-todo]')) { goDo(q('[data-todo]').dataset.todo); return; }
    if (tb) { S.tab = +tb.dataset.tab; $('.gznw-ts').innerHTML = tasksHtml(); return; }
    if (gt) {
      const t = TASKS.flat().concat(MORE).find((x) => x[0] === gt.dataset.get), i = TASKS.findIndex((x) => x.includes(t));
      load();
      if (!can(t, i < 0 ? null : i)) { paint(); return; }   // 别的标签页领过了
      if (deal((o) => { o.got[t[0]] = 1; }, () => pay(t[2], '新手任务 · ' + t[1]))) { paint(); fly(t); }
      return;
    }
    if (gf) {   // 点礼盒：下面的任务跟着切到那天；能开就领，不能开就先看看里面是什么
      const i = +gf.dataset.gift - 1;
      if (S.tab !== i + 1) { S.tab = i + 1; $('.gznw-ts').innerHTML = tasksHtml(); }
      lift(i, () => (load(), bst(i) === 'ready' ? take(i) : peek(i))); return;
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
    if ((k === 'tut' || k === 'adv') && root.GZ_TUT) { close('fade'); root.GZ_TUT(k === 'adv' ? 'adv' : 'basic'); comeBack(k); return; }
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
      if (PV && fin()) S.v = Object.assign({}, S.v, { [k]: 1 });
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
  // 还不能领的弹窗（用户 12-24 定）：不写进度，底下一颗灰键写什么时候能领，右上角一个叉
  const X = '<button type="button" class="gznw-x" data-no aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button>';
  const off = (t) => '<div class="gzmp-ra is-1"><button type="button" class="gzmp-btn gznw-off" disabled>' + t + '</button></div>';
  function peek(i) {
    const st = bst(i);
    const m = mask(openArt(i) + '<b class="gzme-low-t">第 ' + (i + 1) + ' 天 · ' + giftName(i) + '</b>' + off(S.over ? '已结束' : st === 'hold' ? '第 ' + (i + 1) + ' 天即可领取' : '完成第 ' + (i + 1) + ' 天全部任务即可领取') + X, '礼物');
    if (GIFT[i].k === 'vip') until(m, GIFT[i].n);
  }
  // 会员卡上的有效期：今天起 n 天（本来就是会员的往后接）；已经发了的直接给 grant 的结果
  function until(m, n) {
    const t = new Date(typeof n === 'object' ? n.until : Math.max(Date.now(), (read('gz.shop.v1') || {}).vip || 0) + n * 864e5), ymd = t.getFullYear() + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0');
    m.querySelectorAll('.gzvc-cf b, .gzrd-until b').forEach((b) => { b.textContent = ymd; });
  }
  // 开第 i 只礼盒：记下、发东西、小猪往前走。没发成返回 false
  function took(i, give, felt) { const a = at(); if (!deal((o) => { o.open[i] = 1; if (felt) o.felt = felt; }, give)) return false; paint(a); return true; }
  function take(i) {
    const g = GIFT[i];
    if (g.k === 'coin') { const art = openArt(i); if (took(i, () => pay(g.n, '新手礼物 · 第 ' + (i + 1) + ' 天'))) Me().gotCoins(g.n, '第 ' + (i + 1) + ' 天礼物', null, art); return; }
    if (g.k === 'felt' || (g.k === 'back' && !S.felt)) { pick(i); return; }   // 第 5 天的礼盒先开、桌布还没挑过：牌背也自己挑
    if (g.k === 'vip') {
      let v = null;
      const art = openArt(i);
      if (!took(i, () => { v = Shop().grant ? Shop().grant(g.n, 2) : null; return !!(v && v.ok); })) return;   // 2 = 刚送 3 天，不弹「会员剩余」
      sfx();
      const m = mask(art + '<b class="gzme-low-t">会员体验卡 · ' + g.n + ' 天</b><p class="gzrd-until">有效期至 <b></b></p>' + btns(btn('关闭', 'data-no'), btn('查看会员权益', 'data-vc', true)), '会员', 'gzrd gznw-v');
      until(m, v || g.n);
      m.addEventListener('click', (e) => { if (e.target.closest('[data-vc]')) { m.remove(); if (Shop().openVc) Shop().openVc(); } });
      return;
    }
    const id = backId();
    if (!took(i, () => Shop().give('back', id))) return;
    sfx();
    const m = mask(clothArt(id, true) + '<b class="gzme-low-t">' + nameOf(id) + '牌背</b>' + (id === S.felt ? '<p>和桌布同款</p>' : '') + btns(btn('换上', 'data-ok', true)), '牌背');
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) m.remove(); });
  }
  // 第 2 天：四张桌布挑一张，上面大图跟着换。已经在商店买过的灰着，不能再挑
  function pick(i) {
    const cat = GIFT[i].k === 'back' ? 'back' : 'felt', T = cat === 'back' ? '挑一款牌背' : '挑一张桌布', no = LOOK.map(([x]) => x).filter((x) => owned(cat, x)), all = no.length === LOOK.length;
    let id = LOOK.map(([x]) => x).find((x) => all || !no.includes(x));
    const m = mask('<div class="gznw-pv"></div><b class="gzme-low-t">' + T + '</b><div class="gznw-pk" role="radiogroup">' + LOOK.map(([x, nm]) => '<button type="button" role="radio" data-id="' + x + '"' + (!all && no.includes(x) ? ' disabled' : '') + '><i style="' + (cat === 'back' ? 'background:center / cover no-repeat url(' + backImg(x) + ')' : feltBg(x, 'mini')) + '"></i><span>' + (!all && no.includes(x) ? '已有' : nm) + '</span></button>').join('') + '</div>' +
      (cat === 'felt' && !S.open[4] ? '<p class="gznw-nx"><i></i>第 5 天送同款牌背</p>' : '') + btns(btn('领取并换上', 'data-ok', true)), T, 'gznw-pick' + (cat === 'back' ? ' is-back' : ''));
    const show = () => { m.querySelector('.gznw-pv').innerHTML = clothArt(id, cat === 'back'); const nx = m.querySelector('.gznw-nx i'); if (nx) nx.style.backgroundImage = 'url(' + backImg(id) + ')'; m.querySelectorAll('[data-id]').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); };
    show();
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (b) { id = b.dataset.id; show(); return; }
      if (e.target.closest('[data-ok]')) { m.remove(); if (took(i, () => Shop().give(cat, id), cat === 'felt' ? id : '')) sfx(); }
    });
  }
  const loot = () => '<div class="gzid-loot"><div><i class="gzid-loot-c">' + Me().COIN + '</i><b>+' + fmt(BOX[0]) + '</b></div><div><i class="gzid-loot-v"><span class="gzid-loot-vc">' + (Shop().card ? Shop().card(0) : '') + '</span></i><b>会员 ' + BOX[1] + ' 天</b></div></div>';
  function openBox() {
    const rd = boxReady();
    const m = mask('<div class="gzid-chestbig' + (rd ? ' is-ready' : '') + '">' + Day().chest(true, S.box ? 'empty' : '') + '</div><b class="gzme-low-t">新手宝箱</b>' + loot() + (rd ? btns(btn('领取', 'data-ok', true)) : off(S.box ? '已领取' : S.over ? '已结束' : allDone() ? '第 ' + N + ' 天即可领取' : '完成全部新手任务即可领取') + X), '新手宝箱', 'gzid-chestm');
    until(m, BOX[1]);
    m.addEventListener('click', (e) => { 
      if (!e.target.closest('[data-ok]')) return;
      m.remove(); load();
      if (!boxReady()) { paint(); return; }
      let v = null;
      const was = !!(Shop().vip && Shop().vip());
      if (!deal((o) => { o.box = 1; }, () => pay(BOX[0], '新手宝箱') && !!(v = Shop().grant ? Shop().grant(BOX[1]) : null) && v.ok)) return;
      paint(); Me().gotCoins(BOX[0], '已开启新手宝箱', () => { if (v && root.GongzhuId) root.GongzhuId.vipCard(v, was, BOX[1]); }, Day().chest(true, 'open'));
    });
  }
  // 自己跳出来的只有这一张：第 1 天打完牌回来、之后每天第一次打开都是它。用户 12-24：写成广告语，不按天定制、不要说明文字
  const HEART = 'M0 9C-8 3-9.5-1-9.5-4A4.9 4.9 0 0 1 0-5.6 4.9 4.9 0 0 1 9.5-4C9.5-1 8 3 0 9Z', SPADE = 'M0-11C4.6-6.4 9.2-3.2 9.2 1c0 3.1-2.9 4.7-5.5 3.5-.9-.45-1.7-1.2-2.2-2.2L2.7 7.4h-5.4L-1.5 2.3c-.5 1-1.3 1.75-2.2 2.2C-6.3 5.7-9.2 4.1-9.2 1c0-4.2 4.6-7.4 9.2-12Z';
  // 彩纸：[x, y, 转多少度, 样子, 颜色]。都是从盒口（154,134）撒出来的，落在这些地方
  const PAPER = [[20, 22, 20, 'r', 0], [66, 12, -30, 'w', 1], [205, -14, -18, 'r', 0], [246, 18, 34, 'w', 0], [294, 26, -12, 's', 2], [6, 60, 40, 'w', 3], [84, 52, -24, 'r', 1], [230, 56, 28, 'r', 3], [301, 76, 60, 'r', 1],
    [86, 106, 15, 'd', 3], [-13, 104, -20, 'h', 0], [222, 116, -40, 'w', 1], [321, 118, 10, 'h', 3], [78, 166, 50, 'r', 0], [18, 176, 24, 'r', 1], [292, 172, 36, 'w', 3], [44, 34, 0, 'd', 2], [270, 40, 0, 'd', 3], [34, -14, -20, 'w', 0], [96, -10, 30, 'r', 3], [276, -12, 24, 'h', 0]];
  const PC = [RED, CREAM, INK, '#ef8d9f'];
  const paper = () => PAPER.map(([x, y, r, k, c], i) => '<g class="cf" style="--dx:' + (154 - x) + 'px;--dy:' + (134 - y) + 'px;--i:' + (i * 7 % 20) + '"><g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')">' +
    ({ r: '<rect x="-4.5" y="-2.8" width="9" height="5.6" rx="1" fill="' + PC[c] + '"/>', w: '<path d="M-9 0q3-6 6 0t6 0 6 0" fill="none" stroke="' + PC[c] + '" stroke-width="3" stroke-linecap="round"/>', h: '<path transform="scale(.72)" d="' + HEART + '" fill="' + PC[c] + '"/>', s: '<path transform="scale(.66)" d="' + SPADE + '" fill="' + PC[c] + '"/>', d: '<circle r="2.8" fill="' + PC[c] + '"/>' })[k] + '</g></g>').join('');
  // 飞出来的五样礼物，都摆正
  const toss = (x, y, i, h) => '<g class="gf" style="--dx:' + (154 - x) + 'px;--dy:' + (134 - y) + 'px;--i:' + i + '"><g class="fl" style="--i:' + i + '"><g transform="translate(' + x + ' ' + y + ')">' + h + '</g></g></g>';
  const pic = (u, w, h, r) => { const id = 'gznwp' + (++gid); return '<clipPath id="' + id + '"><rect x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" rx="' + r + '"/></clipPath><image href="' + u + '" x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + id + ')"/><rect x="' + -w / 2 + '" y="' + -h / 2 + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="none" stroke="' + INK + '" stroke-width="2"/>'; };
  const GCARD = '<rect x="-33" y="-21" width="66" height="42" rx="6" fill="#edcd78" stroke="' + INK + '" stroke-width="2"/><path d="M-32 6 6-20H20L-32 16Z" fill="#fff" opacity=".35"/><rect x="-29" y="-17" width="58" height="34" rx="3.5" fill="none" stroke="#a9802f" stroke-width="1"/>' + nose(0, 0, .95, '#c08f35', '#6d4d14');
  const FELT_T = '<clipPath id="gznwft"><rect x="-26" y="-26" width="52" height="52" rx="10"/></clipPath><g clip-path="url(#gznwft)"><path d="M-26-26h52v52h-52Z" fill="#fcebe0"/><image href="/assets/images/gongzhu/felt/qing-sun.svg?v=3" x="-8" y="-25" width="30" height="30"/><image href="/assets/images/gongzhu/felt/qing-hills.svg?v=3" x="-52" y="-4" width="79" height="30"/></g><rect x="-26" y="-26" width="52" height="52" rx="10" fill="none" stroke="' + INK + '" stroke-width="2"/>';
  const HILL = '#fff1cb', RIB = '#dc9a2c';   // 底色是明黄，缎带用深一点的金，不然像透的
  const HAT = '<g transform="translate(97 21) rotate(17)"><g class="ht"><g transform="scale(1.5) translate(-24 -20)" stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round">' + LID.split(GOLD).join(RIB) + '</g></g></g>';
  // 横幅：两头折到后面、伸出弹窗外一点；五个大字
  const BANNER = '<g stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"><path d="M-10 214H26V255H-10l11-20.5Z" fill="#8f2a20"/><path d="M318 214H282V255h36l-11-20.5Z" fill="#8f2a20"/><path d="M9 246 26 255V243Z" fill="#5f1a13"/><path d="M299 246 282 255V243Z" fill="#5f1a13"/><path d="M9 196Q154 182 299 196V246Q154 232 9 246Z" fill="' + RED + '"/></g>';
  const TT = [...'新手五天乐'].map((c, i) => { const x = 50 + i * 52, y = 235.5 - (4 - (i - 2) * (i - 2)) * 1.7; return '<g class="ch" style="--i:' + i + '"><text x="' + x + '" y="' + (y + 2.5) + '" fill="#5f1a13">' + c + '</text><text x="' + x + '" y="' + y + '" fill="' + CREAM + '">' + c + '</text></g>'; }).join('');
  /* 下半段：横幅底下就是这一页的那道坡——五天五只礼盒排在路上，坡顶一只宝箱；坡一直铺到弹窗底，按钮在坡上（用户 12-24：原来只有一块白底，太素） */
  const ry = (x) => 322 - x * .034 - Math.sin(x / 308 * Math.PI) * 4;
  const line = (a, b, f) => { let h = ''; for (let x = a; x <= b; x += 11) h += (h ? 'L' : 'M') + x + ' ' + P1(f(x)); return h; };
  const WAY = [24, 69, 114, 159, 204, 263];
  const road = () => '<path d="' + line(0, 308, (x) => 298 - Math.sin(x / 308 * Math.PI * 1.5 + .5) * 9) + 'V330H0Z" fill="#edb54a"/><path d="' + line(0, 308, ry) + 'V340H0Z" fill="' + HILL + '"/><path d="' + line(24, 266, ry) + '" fill="none" stroke="' + RED + '" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 7.4"/>' +
    WAY.map((x, i) => { const y = P1(ry(x)), top = i === 5; return '<circle cx="' + x + '" cy="' + y + '" r="' + (top ? 5.5 : 4.5) + '" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="1.8"/><g class="wy" style="--i:' + i + '"><g class="wh">' +
      (top ? Day().chest(true).replace('<svg', '<svg x="' + (x - 29) + '" y="' + P1(y - 51) + '" width="58" height="48.4"') : '<g transform="translate(' + (x - 16.5) + ' ' + P1(y - 38) + ') scale(.69)" stroke="' + INK + '" stroke-width="2.3" stroke-linejoin="round">' + GBOX.replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g>') + '</g></g>'; }).join('');
  const poster = () => {
    const P = (root.GongzhuPig || {}).scene || {};
    return '<div class="gznw-po" aria-hidden="true"><i class="bg"></i><svg viewBox="0 0 308 334"><defs><clipPath id="gznwrim"><path d="M-60-80H368V145H-60Z"/></clipPath></defs>' + paper() +
      '<path d="M96 139l10-15h96l10 15Z" fill="#6d1f18" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<g clip-path="url(#gznwrim)"><g class="pg"><g transform="translate(64 -8) scale(.9)">' + (P.yay ? P.yay(HAT) : '') + '</g></g></g>' +
      '<g class="bxf" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"><path d="M96 138h116v62H96Z" fill="' + RED + '"/><path d="M141 138h26v62h-26Z" fill="' + RIB + '"/></g>' +
      toss(44, 74, 0, FELT_T) + toss(42, 136, 2, GCARD) + toss(265, 82, 1, pic(backImg('pond'), 42, 58, 5)) + toss(246, 146, 3, coin(-19, -19, 38)) + toss(282, 132, 4, coin(-14, -14, 28)) +
      road() + '<g class="bn">' + BANNER + TT + '</g></svg></div>';
  };
  function hello() {
    const m = mask(poster() + btns(btn('去看看', 'data-ok', true)), '新手五天乐', 'gznw-hi');
    m.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) { m.remove(); open(); } });
  }
  /* 自己弹的那张：第 1 天打完牌 / 学完教程回到主页面，第 2 天起每天第一次打开。那天自己点进来过、宝箱都开了就不弹。在哪一刻出由 GZFlow 排（tier vip = 只在主页面本身） */
  const seen = () => { if (!PV && mine() && load().hi !== today()) save((o) => { o.hi = today(); }); };
  const due = () => (PV ? !page : !page && live() && !S.box && S.hi !== today() && (S.d > 1 || S.v.r > 0 || S.v.tut > 0));
  const ask = () => { if (due() && root.GZFlow) root.GZFlow.add({ id: 'gznew', tier: 'vip', when: due, show: () => { seen(); hello(); } }); };

  /* ───── 预览键（只在 ?gznew=b）：跳到第几天 ───── */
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
      close(); setTimeout(hello, 380);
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
/* 礼盒：蹲在自己的圆点上沿、圆点整个露着。动静跟着任务进度走：p0 不动、p1 偶尔晃、p2 轻跳一下、hold 轻跳两下、ready 跳两下再闪一道柔光和几颗小星；点一下盖子掀开 */
.gzdy .pin { width: var(--pin); height: var(--pin); margin: calc(var(--pin) * -.96 - 8px) 0 0 calc(var(--pin) / -2); padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; } .gzdy .pin.is-last { margin-top: calc(var(--pin) * -.96 - 9.5px); }
.gzdy .pin::after { content: ''; position: absolute; inset: -10px -6px -22px; }   /* 点得到的地方大一圈，连圆点一起 */
.pin > svg { display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 50% 96%; }
.pin .gl { transform-box: fill-box; transform-origin: 0 100%; transition: transform .3s cubic-bezier(.3, 1.5, .5, 1); } .pin.is-open .gl { transform: translate(-3px, -12px) rotate(-26deg); animation: none; }
.pin > svg { --h: calc(var(--pin) * .08); --r: 2deg; } .pin.is-hold > svg { --h: calc(var(--pin) * .1); --r: 2.5deg; } .pin.is-ready > svg { --h: calc(var(--pin) * .22); --r: 4deg; }
.pin.is-p1:not(.is-open) > svg { animation: gznwSway 3.8s ease-in-out infinite; }
.pin.is-p2:not(.is-open) > svg { animation: gznwHop 2.8s infinite; } .pin:is(.is-hold, .is-ready):not(.is-open) > svg { animation: gznwHop2 2.8s infinite; } .pin.is-ready:not(.is-open) .gl { animation: gznwLid 2.8s infinite; }
@keyframes gznwSway { 0%, 62%, 100% { transform: none; } 70% { transform: rotate(-4deg); } 78% { transform: rotate(3.5deg); } 86% { transform: rotate(-2.5deg); } 93% { transform: rotate(1.5deg); } }
@keyframes gznwHop { 0%, 24%, 100% { transform: translateY(0) rotate(0) scale(1, 1); animation-timing-function: ease-in; } 5% { transform: translateY(0) rotate(0) scale(1.04, .95); animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 12% { transform: translateY(calc(var(--h) * -1)) rotate(calc(var(--r) * -1)) scale(1, 1); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 19% { transform: translateY(0) rotate(0) scale(1.03, .97); animation-timing-function: ease-out; } }
@keyframes gznwHop2 { 0%, 41%, 100% { transform: translateY(0) rotate(0) scale(1, 1); animation-timing-function: ease-in; } 4% { transform: translateY(0) rotate(0) scale(1.05, .94); animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 12% { transform: translateY(calc(var(--h) * -1)) rotate(calc(var(--r) * -1)) scale(1, 1); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 20% { transform: translateY(0) rotate(0) scale(1.05, .94); animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 28% { transform: translateY(calc(var(--h) * -.7)) rotate(var(--r)) scale(1, 1); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 35% { transform: translateY(0) rotate(0) scale(1.03, .97); animation-timing-function: ease-out; } }
@keyframes gznwLid { 0%, 5%, 21%, 36%, 100% { transform: translateY(0); } 15% { transform: translateY(-2px); } 30% { transform: translateY(-1.4px); } }
/* 收敛的光影：一道柔光斜着扫过去（跳完才扫），接着三颗小星先后亮一下 */
.gznw .sw { transform: translateX(-26px); animation: gznwSw 2.8s ease-in-out infinite; } .gznw .bx .sw { transform: translateX(-62px); animation-name: gznwSwB; } @keyframes gznwSw { 0%, 42% { transform: translateX(-26px); } 66%, 100% { transform: translateX(48px); } } @keyframes gznwSwB { 0%, 42% { transform: translateX(-62px); } 68%, 100% { transform: translateX(120px); } }
.gznw .st { transform-box: fill-box; transform-origin: 50% 50%; transform: scale(0); animation: gznwSt 2.8s ease-in-out infinite; } .gznw .st.s2 { animation-delay: .22s; } .gznw .st.s3 { animation-delay: .4s; } @keyframes gznwSt { 0%, 50%, 78%, 100% { transform: scale(0) rotate(-20deg); } 62% { transform: scale(1) rotate(0); } 68% { transform: scale(.8) rotate(6deg); } }
/* 坡顶的新手宝箱 */
.gzdy .top { left: 100%; display: grid; justify-items: center; width: 58px; transform: translate(var(--tx), calc(-100% + 4px)); } .gzdy.is-new .bx.is-top svg { display: block; width: 58px; overflow: visible; --h: 3px; --r: 1.5deg; }
.gzdy.is-new .bx.is-top.is-h1 svg { animation: gznwSway 4.4s ease-in-out infinite; } .gzdy.is-new .bx.is-top.is-h2 svg { animation: gznwHop 3s infinite; } .gzdy.is-new .bx.is-top.is-ready svg { --h: 8px; --r: 3deg; animation: gznwHop2 2.8s infinite; }
/* 弹窗里打开的礼盒 */
.gznw-ob { position: relative; width: 240px; height: 192px; margin: 2px auto -2px; } .gznw-ob > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.gznw-ob .in { position: absolute; inset: 0; animation: gznwUp .5s cubic-bezier(.3, 1.25, .5, 1) .06s both; } @keyframes gznwUp { from { opacity: 0; transform: translateY(74px) scale(.4); } }
.gznw-ob .in > svg { position: absolute; left: 38px; top: 14px; width: 164px; height: 92px; overflow: visible; }
.gznw-ob .gznw-vc { position: absolute; left: 0; top: 0; } .gznw-ob .gznw-vc .gzvt-mini.gzvt-big { top: 58px; transform: scale(.52); }
.gznw-ob .four { position: absolute; left: 6px; right: 6px; top: 34px; display: grid; grid-template-columns: repeat(4, 51px); justify-content: space-between; } .gznw-ob .four i { height: 56px; box-sizing: border-box; border: 1.5px solid ${INK}; border-radius: 9px; }
.gznw-ob .four.is-c { left: 16px; right: 16px; top: 28px; grid-template-columns: repeat(4, 45px); } .gznw-ob .four.is-c i { height: 63px; border-radius: 5px; border-width: 1px; background: center / 100% 100% no-repeat; } 
.gznw-ob .set > i:first-child { position: absolute; left: 44px; top: 8px; width: 152px; height: 104px; box-sizing: border-box; border: 1.5px solid ${INK}; border-radius: 12px; } .gznw-ob .set .gznw-bk { left: 120px; top: 60px; width: 60px; height: 84px; margin: -42px 0 0 -30px; border-radius: 6px; box-shadow: 0 0 0 1px ${INK}; }
.gzrd .gzrd-art:has(.gznw-ob) { width: 240px; } .gznw-v .gzmp-ra { grid-template-columns: 2fr 3fr; } .gznw-v .gzmp-btn { padding: 0 6px; white-space: nowrap; }
.gznw-bk { position: absolute; left: 50%; top: 50%; width: 21px; height: 29px; margin: -14.5px 0 0 -10.5px; border-radius: 3px; background: center / 100% 100% no-repeat; box-shadow: 0 0 0 .8px rgba(29, 27, 24, .5); transform-origin: 50% 150%; }
.gznw-bk.a { transform: rotate(-16deg); } .gznw-bk.c { transform: rotate(16deg); } .gznw-bk.b { transform: none; }
.gznw-fan { position: relative; display: block; width: 100%; height: 100%; }
.gznw-m .gzid-loot .gzid-loot-vc > * { transform: translate(-50%, -50%) scale(.6) !important; }
/* 选择器写重一点：正式网站上 gongzhu-me-pv.css 排在这段后面，同样重就被它的留白盖掉；全站样式又把盒子改成 border-box，宽度写死成连边一起算 */
.gznw-m.gznw-hi .gzmp-rc { box-sizing: border-box; width: min(346px, 100%); padding: 0 18px 18px; background: ${HILL}; }
.gznw-po { position: relative; width: calc(100% + 36px); margin: 0 -18px; } .gznw-po .bg { position: absolute; inset: 0 0 10px; border-radius: 16.5px 16.5px 0 0; background: #f3c65b; } .gznw-po svg { position: relative; display: block; width: 100%; height: auto; overflow: visible; }
.gznw-po text { font: 700 46px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; text-anchor: middle; }
.gznw-po :is(.pg, .ht, .bxf, .gf, .fl, .cf, .bn, .ch, .p2-al, .p2-ar) { transform-box: fill-box; transform-origin: 50% 50%; } .gznw-po :is(.bxf, .pg) { transform-origin: 50% 100%; } .gznw-po .p2-al { transform-origin: 100% 100%; } .gznw-po .p2-ar { transform-origin: 0 100%; }
/* 出场：盒子抖两下 → 小猪顶着盒盖蹦出来、礼物和彩纸跟着撒开 → 横幅拉开、五个字挨个落下。之后只轻轻动 */
.gznw-po .pg { animation: gznwPg 1.15s both, gznwBob 2.2s ease-in-out 1.6s infinite; } @keyframes gznwPg { 0% { transform: translateY(122px); } 9% { transform: translateY(119px) rotate(-3deg); } 18% { transform: translateY(119px) rotate(3deg); } 27% { transform: translateY(119px) rotate(-2deg); } 37% { transform: translateY(127px); animation-timing-function: cubic-bezier(.15, .7, .4, 1); } 60% { transform: translateY(-20px) scale(.97, 1.05); animation-timing-function: ease-in-out; } 77% { transform: translateY(5px) scale(1.03, .97); animation-timing-function: ease-in-out; } 90% { transform: translateY(-3px); } 100% { transform: none; } } @keyframes gznwBob { 50% { transform: translateY(-5px); } }
.gznw-po .ht { animation: gznwHt 1.15s both; } @keyframes gznwHt { 0%, 38% { transform: translate(-33.2px, -5.1px) rotate(-17deg) scale(2.5); animation-timing-function: cubic-bezier(.3, .6, .4, 1); } 60%, 100% { transform: none; } }
.gznw-po .bxf { animation: gznwBxf 1.15s both; } @keyframes gznwBxf { 0%, 27% { transform: none; } 37% { transform: scale(1.03, .93); } 52% { transform: scale(.98, 1.05); } 68%, 100% { transform: none; } }
.gznw-po .p2-al { animation: gznwArm .9s ease-in-out 1.2s infinite alternate; } .gznw-po .p2-ar { animation: gznwArm .9s ease-in-out 1.2s infinite alternate-reverse; } @keyframes gznwArm { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }
.gznw-po .gf { animation: gznwGf .8s calc(.5s + var(--i) * .06s) both; } @keyframes gznwGf { 0% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(.2); animation-timing-function: cubic-bezier(.2, .7, .4, 1); } 12% { opacity: 1; } 58% { transform: translate(calc(var(--dx) * -.08), -20px) scale(1.08); animation-timing-function: ease-in-out; } 82% { transform: translateY(4px) scale(.98); } 100% { opacity: 1; transform: none; } }
.gznw-po .fl { animation: gznwFl 2.6s ease-in-out calc(1.7s + var(--i) * .3s) infinite; } @keyframes gznwFl { 50% { transform: translateY(-5px); } }
.gznw-po .cf { animation: gznwCf 1.25s calc(.48s + var(--i) * .009s) both, gznwFl 3.4s ease-in-out calc(1.9s + var(--i) * .11s) infinite; } @keyframes gznwCf { 0% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(.3) rotate(-160deg); animation-timing-function: cubic-bezier(.1, .75, .4, 1); } 8% { opacity: 1; } 50% { transform: translate(calc(var(--dx) * -.06), -26px) rotate(40deg); animation-timing-function: cubic-bezier(.5, 0, .7, 1); } 100% { opacity: 1; transform: none; } }
.gznw-po .bn { animation: gznwBn .5s cubic-bezier(.3, 1.5, .5, 1) .72s both; } @keyframes gznwBn { 0% { opacity: 0; transform: scale(.3, .7); } 12%, 100% { opacity: 1; } }
.gznw-po .ch { animation: gznwCh .5s calc(1s + var(--i) * .09s) both, gznwChW 4.2s ease-in-out calc(3s + var(--i) * .1s) infinite; } @keyframes gznwCh { 0% { opacity: 0; transform: translateY(-34px) scale(1.7); animation-timing-function: cubic-bezier(.5, 0, .9, .6); } 45% { opacity: 1; transform: scale(1.12, .84); } 72% { transform: translateY(-4px) scale(.97, 1.05); } 100% { opacity: 1; transform: none; } } @keyframes gznwChW { 0%, 12%, 100% { transform: none; } 6% { transform: translateY(-6px); } }
@media (prefers-reduced-motion: reduce) { .gznw-po svg * { animation: none !important; } }
.gznw-po .wy { transform-box: fill-box; transform-origin: 50% 100%; animation: gznwWy .5s calc(1.35s + var(--i) * .09s) both; } @keyframes gznwWy { 0% { opacity: 0; transform: translateY(6px) scale(.3); animation-timing-function: cubic-bezier(.2, .7, .4, 1); } 50% { opacity: 1; transform: translateY(-9px) scale(1.06, 1.04); animation-timing-function: cubic-bezier(.5, 0, .8, .6); } 78% { transform: scale(1.06, .92); } 100% { opacity: 1; transform: none; } }
.gznw-po .wh { transform-box: fill-box; transform-origin: 50% 100%; animation: gznwWh 4.2s calc(2.9s + var(--i) * .14s) infinite; } @keyframes gznwWh { 0%, 16%, 100% { transform: none; animation-timing-function: cubic-bezier(.2, .7, .5, 1); } 6% { transform: translateY(-4px) rotate(-2deg); animation-timing-function: cubic-bezier(.5, 0, .9, .5); } 12% { transform: scale(1.03, .96); } }
.gznw-vc { position: relative; display: block; font-style: normal; width: 100%; height: 100%; } .gznw-vc .gzvt-mini.gzvt-big { position: absolute; left: 50%; top: 50%; width: 300px; height: 185px; margin: -92.5px 0 0 -150px; filter: none; animation: none; transform: rotate(-8deg) scale(.128); }
.gznw-vc .gzvt-mini.gzvt-big > .gzvc-card { transform: none; } .gznw-vc .gzvc-card::after { content: none !important; }
.gznw-amt { display: inline-flex; align-items: center; gap: 5px; vertical-align: -2px; font: 700 1.15em/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #a57a1f; } .gznw-amt .gzme-coin { width: 1.15em; height: 1.15em; }
/* 任务 */
.gznw-ts h3 { display: flex; align-items: center; gap: 16px; margin: 0; padding: 14px 0 10px; font-size: 14px; font-weight: 700; line-height: 1.3; letter-spacing: .3em; color: #6a6358; white-space: nowrap; }
.gznw-ts h3::before, .gznw-ts h3::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gznw-ts h3::before { margin-right: .3em; }
.gznw-tabs { display: grid; grid-template-columns: repeat(5, 1fr); margin-bottom: 4px; padding: 2px; border: 1.5px solid ${INK}; border-radius: 999px; background: ${CREAM}; }
.gznw-tabs button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 1px; height: 30px; padding: 0; border: 0; border-radius: 999px; background: none; color: ${INK}; font: 700 13.5px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; font-variant-numeric: lining-nums; white-space: nowrap; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gznw-tabs button.is-lk { color: #a69c8a; } .gznw-tabs button.on { background: ${INK}; color: ${CREAM}; }
.gznw-tabs button > i { position: absolute; top: 3px; right: 6px; width: 7px; height: 7px; border-radius: 50%; background: #d4463a; }
.gznw-tk { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; column-gap: 9px; row-gap: 5px; align-items: center; min-height: 66px; box-sizing: border-box; padding: 9px 0; }
.gznw-tk .ti { grid-row: 1 / 3; display: grid; place-items: center; width: 44px; height: 44px; } .gznw-tk .ti svg { display: block; width: 100%; height: 100%; overflow: visible; } .gznw .ti .qh { font: 700 32px/1 'GZ Serif', serif; fill: #fffaf0; }
.gznw-tk .hds { position: relative; width: 44px; height: 44px; } .gznw-tk .hds i { position: absolute; left: 0; top: 4px; width: 27px; height: 27px; box-sizing: border-box; border-radius: 50%; overflow: hidden; background: #f6e9c6; border: 1.5px solid ${INK}; } .gznw-tk .hds i + i { left: 16px; top: 14px; background: #fbe3dc; }
.gznw-tk .t { align-self: end; font-size: 16px; font-weight: 700; line-height: 1.25; white-space: nowrap; font-variant-numeric: lining-nums; }
.gznw-tk .s { align-self: start; grid-column: 2; display: flex; align-items: center; gap: 12px; } .gznw-tk .s b { display: inline-flex; align-items: center; gap: 4px; min-width: 66px; font: 700 15px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #a57a1f; } .gznw-tk .gzme-coin { width: 16px; height: 16px; }
.gznw .pr { flex: 1; display: flex; align-items: center; gap: 7px; max-width: 132px; } .gznw .br { flex: 1; height: 6px; border-radius: 3px; background: #ece4d5; overflow: hidden; } .gznw .br i { display: block; height: 100%; border-radius: 3px; background: ${RED}; } .gznw .pg { flex: none; font: 700 12px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #8a8273; }
.gznw-tk .go, .gznw-tk > em { grid-column: 3; grid-row: 1 / 3; box-sizing: border-box; min-width: 5.4em; padding: 8px 12px; border: 1.5px solid ${INK}; border-radius: 999px; background: ${CREAM}; color: ${INK}; box-shadow: 0 2px 0 ${INK}; font: 600 14px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gznw-tk .go:active { transform: translateY(2px); box-shadow: none; }
.gznw-tk > em.is-wait { border-color: #c99a3a; background: #fbefcb; color: #8a6414; box-shadow: 0 2px 0 #c99a3a; }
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
.gznw-pk i { display: block; box-sizing: border-box; width: 100%; aspect-ratio: 1; border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(29, 27, 24, .25); } .gznw-pk :disabled { opacity: .45; cursor: default; } .gznw-pick.is-back .gznw-pk { padding: 0 12px; gap: 16px; box-sizing: border-box; } .gznw-pick.is-back .gznw-pk i { aspect-ratio: 5 / 7; border-radius: 7px; } .gznw-pk .on { color: ${RED}; } .gznw-pk .on i { box-shadow: 0 0 0 2px ${CREAM}, 0 0 0 4.5px ${RED}; }
.gznw-bk > svg { display: block; width: 100%; height: 100%; border-radius: inherit; }
.gznw-nx { display: flex; align-items: center; gap: 8px; } .gznw-nx i { width: 19px; height: 27px; border-radius: 3px; box-shadow: 0 0 0 1px rgba(29, 27, 24, .6); background: center / 100% 100% no-repeat; }
.gznw-m .gzmp-rc { position: relative; }
.gznw-m .gznw-off.gznw-off { opacity: 1; border-color: #cfc6b4; background: #e6e0d3; color: #7d7566; box-shadow: none; font-size: 15.5px; letter-spacing: .02em; white-space: nowrap; cursor: default; font-variant-numeric: lining-nums; }
.gznw-x { position: absolute; z-index: 3; right: 10px; top: 10px; display: grid; place-items: center; width: 34px; height: 34px; padding: 0; box-sizing: border-box; border: 1.5px solid ${INK}; border-radius: 50%; background: ${CREAM}; color: ${INK}; cursor: pointer; -webkit-tap-highlight-color: transparent; } .gznw-x::after { content: ''; position: absolute; inset: -8px; } .gznw-x svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; } .gznw-x:active { background: #efe9dc; }
/* 主页面右上角四颗：最窄的手机收起「会员」（菜单里有） */
@media (max-width: 350px) { .gzmn-row.has-new [data-k="vc"] { display: none; } }
/* 小屏 */
@media (max-width: 374px) { .gzdy.is-new { --pg: 48px; --pin: 32px; --tx: 26px; } .gzdy.is-new .sp { left: 32px; right: 88px; } .gzdy.is-new .bx.is-top svg { width: 50px; } .gzdy .top { width: 50px; } .gznw-tabs button { font-size: 12px; } .gznw .wd { display: none; } .gznw-tk .t { font-size: 15px; } }
@media (max-width: 340px) { .gznw-tk .br { display: none; } }
@media (max-height: 700px) { .gzdy.is-new .hd p b { font-size: 42px; } .gznw-tk { min-height: 56px; padding: 5px 0; } .gznw-ts h3 { padding: 10px 0 8px; } }
@media (min-width: 700px) { .gzdy.is-new { --pg: 72px; --pin: 54px; --tx: 42px; } .gzdy.is-new .sp { right: max(120px, calc(50% - 180px)); } .gzdy.is-new .bx.is-top svg, .gzdy .top { width: 70px; } }
@media (prefers-reduced-motion: reduce) { .gznw .pin *, .gznw .bx svg, .gznw .bx *, .gznw-tk .go.is-c, .gznw-ob * { animation: none !important; } }
/* 预览键 */
.gznw-bar { position: fixed; z-index: 9999; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 6px); transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 4px 6px 4px 10px; border-radius: 999px; background: rgba(29, 27, 24, .86); color: #e9dfcb; font: 12px/1 sans-serif; white-space: nowrap; }
.gznw-bar button { padding: 6px 7px; border: 0; border-radius: 999px; background: none; color: inherit; font: inherit; cursor: pointer; } .gznw-bar button.on { background: ${GOLD}; color: ${INK}; }
.gz-app:not(.is-cover) ~ .gznw-bar { display: none; } .gznw:has(~ .gznw-bar) .gznw-ts, .gznw-bar ~ .gznw .gznw-ts { padding-bottom: 60px; }
`;
  document.head.appendChild(css);
  // mine 这个号归这里管 / live 还在 7 天里 / on 右上角出不出（gongzhu-mn-pv.js）；mark 打牌时做到的；pv 只给测试脚本用（预览里换天、把当前这天做完）
  root.GongzhuNew = { mine, live, on, news, mark, open, page: () => page, icon: ICON, title: '新手五天乐', hello };
  if (PV) root.GongzhuNew.pv = (w) => { if (w) { reset(w); paint(); } else { const i = at(); if (i < N) { TASKS[i].forEach((t) => { S.got[t[0]] = 1; }); if (!S.felt && i) S.felt = 'pond'; took(i, null); } } };
  const go = () => {
    if (PV) { pvBar(); if (/[2-5]/.test(S.w)) ask(); return; }
    if (!mine()) return;
    ask(); dot();
    const c = document.getElementById('gzCover');   // 打完牌回到主页面、隔天切回来：再看一次该不该弹
    if (c) new MutationObserver(() => { if (!c.hidden) ask(); }).observe(c, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})(window);
