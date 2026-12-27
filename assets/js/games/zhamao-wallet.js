/* 百变小咪 · 小鱼干（window.ZhamaoWallet，2026-11-22）
 * 后端 zircon-urge /api/zmw（lib/zhamao-wallet.js）；规则数值见后端 lib/zhamao-econ.js，下面的门票表 / payout 是同一份（显示门票、结算页当场算余额），改那边要同步改这里。
 * 开局前先看余额够不够这局门票：不够弹「小鱼干不够了」（救济、签到在弹窗里自己点，2026-11-23 用户），服务器那边也不再悄悄补。
 * 身份：站点登录了 = 账号钱包（带 Authorization）；没登录 = 这台设备的游客钱包（X-Device-Id = gs.did.v1）。
 *       登录后每次请求带上这台设备原来的游客设备号（gs.did.anon.v1），后端把游客攒的小鱼干并进账号。
 * 单机：开局领票（扣门票）→ 我的名次一定下来（我出局 / 打完）就结算；联机由服务器结算，结算页读服务器给的 pay。
 * 这里还管：主菜单左上角的小鱼干（点了打开游戏里的猫咪档案面板 zhamao-profile.js，不跳页）、单机设置单「开始」键上的门票、结算页的 ±小鱼干。
 * ⚠️ 全程不跳页、不压浏览器历史：微信 / iOS 浏览器一有历史就会在屏幕最下面冒出前进后退条。 */
(function (root) {
  'use strict';
  const R = root.ZhamaoRules;
  const T = R && R.T ? R.T : (k, s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m)) : s);
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const BASE = root.ZHAMAO_WALLET_URL || (LOCAL ? 'http://127.0.0.1:8789' : 'https://zircon-urge.fly.dev') + '/api/zmw';
  const CACHE = 'zm.wallet.v1';

  // ── 规则表（同 lib/zhamao-econ.js）──
  // 门票：[2–3 人, 4–5 人, 6–7 人, 8–9 人]，玩法由便宜到贵（2026-11-22 第二版；2026-11-26 一律整百：150→200、250→300、450→500、750→800）
  const PRICE = {
    // 2026-11-26 用户定「两步走」：经典 / 百变 / 角色的门票只是入场费（各玩法一样），输赢在结算（UNIT）里；组队还是老算法
    classic: { easy: [100, 100, 200, 200], normal: [200, 200, 300, 300], hard: [400, 400, 600, 600] },
    flux: { easy: [100, 100, 200, 200], normal: [200, 200, 300, 300], hard: [400, 400, 600, 600] },
    roles: { easy: [100, 100, 200, 200], normal: [200, 200, 300, 300], hard: [400, 400, 600, 600] },
    team: { easy: [200, 300, 300, 400], normal: [400, 500, 600, 800], hard: [1000, 1200, 1500, 1800] },
  };
  const price = (tier, mode, n) => ((PRICE[mode] || PRICE.classic)[tier] || PRICE.classic.normal)[n <= 3 ? 0 : n <= 5 ? 1 : n <= 7 ? 2 : 3];
  /* 这局拿回多少（同 lib/zhamao-econ.js payout，一字不差）：结算页一出来就用它当场算好余额，不等服务器（2026-11-23 用户：排行榜出来那一下就要结算） */
  const RANK_MULT = {   // 2026-11-25 用户挑乙：第二名 1.5、最后一名 0.4、第一名 2.0 + 0.15 ×（人数 − 1）
    2: [2.15, 0.60], 3: [2.30, 1.50, 0.40],
    4: [2.45, 1.50, 0.75, 0.40], 5: [2.60, 1.50, 1.12, 0.75, 0.40],
    6: [2.75, 1.50, 1.25, 1.00, 0.75, 0.40], 7: [2.90, 1.50, 1.31, 1.12, 0.94, 0.75, 0.40],
    8: [3.05, 1.50, 1.35, 1.20, 1.05, 0.90, 0.75, 0.40], 9: [3.20, 1.50, 1.38, 1.25, 1.12, 1.00, 0.88, 0.75, 0.40],
  };
  const TIER_K = { easy: 0.93, normal: 1, hard: 1.03 };
  const nice = (x) => (x <= 0 ? 0 : Math.round(x / 100) * 100);   // 同后端：一律到百（2026-11-26 用户：收和发都是 100 的整数倍）
  /* 组队（2026-11-26 用户挑方案乙）：队伍那份 = 赢队基础倍率 + 每多活一个队友 0.25（全队同拿）/ 输的队按队伍名次；
   * 个人那份 = 单人同名次倍率 × 0.7；两份取高，再乘整体系数（按「实力相当、随机出局」模拟 30 万局校准，人均仍拿回 1.25 倍门票）。
   * 键 = 每队人数 x 队数：[赢队基础倍率, 整体系数] */
  const TEAM_B = { '2x2': [1.82, 0.94], '3x2': [1.78, 0.93], '4x2': [1.75, 0.91], '2x3': [2.35, 0.94], '2x4': [2.86, 0.94], '3x3': [2.33, 0.93] };
  const TEAM_LOSE = { 2: [0.6], 3: [0.9, 0.45], 4: [1.0, 0.7, 0.4] };   // 第 2 / 3 / 4 名队
  const TEAM_SURV = 0.25, TEAM_SOLO = 0.7;
  const clampI = (x, lo, hi) => Math.max(lo, Math.min(hi, Number.isInteger(x) ? x : lo));
  function teamParts(n, t) {
    const w = Math.max(1, Math.min(n - 1, t.winners || 1)), T = Math.round(n / w), cfg = TEAM_B[w + 'x' + T];
    if (!cfg || t.trank == null) return { m: t.won ? (n * 1.25 - 0.6 * (n - w)) / w : 0.6, floor: false };   // 老客户端没报名次：旧算法
    const tm = t.won ? cfg[0] + TEAM_SURV * (clampI(t.surv, 1, w) - 1) : TEAM_LOSE[T][clampI(t.trank, 2, T) - 2];
    const pm = TEAM_SOLO * RANK_MULT[n][clampI(t.prank, 1, n) - 1];
    return { m: cfg[1] * Math.max(tm, pm), floor: pm > tm };
  }
  /* 两步走的结算（2026-11-26 用户定，同 lib/zhamao-econ.js）：门票开局扣；结算以中位为界、能加能扣，名次越靠两头差得越多。
   * 一份 = UNIT（按档位 × 人数档）；名次份数 w = ±(离中位距离 / 最远距离)^1.2（第一 +1、最后 −1、奇数人中位 0）。
   * 托管 / 中途离开只砍赢的、亏的照付；赢不超过买票前的余额、扣到 0 为止（封顶在 settle 里按余额做，这里不管） */
  // 一份按人数逐个定（2026-11-26 用户：人越多第一名一定赢得越多），下标 = 人数 − 2
  const UNIT = { easy: [500, 600, 800, 900, 1100, 1200, 1400, 1500], normal: [1000, 1200, 1500, 1800, 2100, 2400, 2700, 3000], hard: [2000, 2400, 3000, 3600, 4200, 4800, 5400, 6000] };
  function rankW(n, rank) { const d = (n + 1) / 2 - rank, D = (n - 1) / 2; return Math.sign(d) * Math.pow(Math.abs(d) / D, 1.2); }
  /* 坐得起这桌（2026-12-05 用户定，同后端 lib/zhamao-econ.js GATE / LOW_BAL / tableGate / lowLoss，改那边要同步）：
   *   单机开局余额（买票前）不到门槛 = 这一档开不了（开局单上那一档变灰、标「需 X」，自动落到够得着的档）；入门场、组队不设；加倍不抬门槛。
   *   门槛 = 这桌一局最多能亏的 4 倍，向上取整千：普通 2–5 人 8,000 / 6–9 人 1.4 万，高手 1.6 万 / 2.7 万。
   *   坐得起：赢的不封顶（以前最多翻倍）；买票前不到 1 万：扣的减半。联机不收钱、不结算 */
  const GATE = { easy: [0, 0], normal: [8000, 14000], hard: [16000, 27000] }, LOW_BAL = 10000;
  const gate = (tier, mode, n) => (mode === 'team' ? 0 : (GATE[tier] || GATE.normal)[n <= 5 ? 0 : 1]);
  // 余额还不知道（没连上）= 都算坐得起，服务器那边会再挡
  const sits = (tier, mode, n) => !(state && state.bal != null && state.bal < gate(tier, mode, n));
  // 想打 want 这档、坐不起就往下落到坐得起的那档（入门永远坐得起）
  const fitTier = (want, mode, n) => { const T = ['easy', 'normal', 'hard']; for (let i = Math.max(0, T.indexOf(want)); i > 0; i--) if (sits(T[i], mode, n)) return T[i]; return 'easy'; };
  function payout(o) {
    const n = Math.max(2, Math.min(9, Number.isInteger(o.n) ? o.n : 4)), tier = TIER_K[o.tier] ? o.tier : 'normal';
    const p = price(tier, PRICE[o.mode] ? o.mode : 'classic', n);
    const a = Number(o.autoShare) || 0;
    if (!o.team) {
      const w = rankW(n, Math.max(1, Math.min(n, o.rank | 0)));
      let v = Math.sign(w) * nice(UNIT[tier][n - 2] * Math.abs(w));
      if (v > 0) { if (o.left || a > 0.7) v = 0; else if (a > 0.3) v = nice(v / 2); }
      return v;
    }
    let pay = p * teamParts(n, o.team).m;
    if (a > 0.7) pay = 0; else if (a > 0.3) pay *= 0.5;
    return nice(pay);
  }

  // ── 身份 / 请求 ──
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* 无痕 */ } },
  };
  const auth = () => root.SiteAuth || null;
  const loggedIn = () => !!(auth() && auth().getToken && auth().getToken());
  function deviceId() {
    let did = ls.get('gs.did.v1');
    if (!did) { did = 'd-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36); ls.set('gs.did.v1', did); }
    return did;
  }
  /* 这份钱包是谁的：'a:账号' / 'd:设备号'。本机存的余额 / 档案都按它分开（2026-11-26 事故：登录后先摆了游客那份 6,000，像是账号被清空） */
  const who = () => { if (!loggedIn()) return 'd:' + deviceId(); const u = auth().getUser ? auth().getUser() : null; return 'a:' + ((u && (u.id || u.accountId)) || ''); };
  /* ── 只留一份余额 + 一张待确认单（2026-11-28 前后端一致性第一步，用户认可的方案）──
   * base  = 服务器最新说的那份（余额、签到、首胜、任务、救济……），只有服务器的回应能改它；存本机的也只是它。
   * pend  = 已经演给玩家看、服务器还没确认的加减（领奖、门票、道具、结算估的数）：每笔 { d 余额加减, patch 顺带改的状态 }。
   * state = base 叠上 pend，屏幕上所有地方（左上角 / 档案 / 弹窗 / 任务行）都只读它，谁也不再自己记一份。
   * 服务器的回应带版本号 rev（钱包每变一次 +1）：只收不比手里旧的，晚到的旧回应直接丢——不会把刚领的盖回「领取」。
   * 一笔的请求有了回音（给了 / 明确不给）就从 pend 划掉、按服务器的摆；领取类网断了不划，用同一个一次性的号（op）隔一会儿重发，服务器同号只发一次 */
  let base = (() => { try { const c = JSON.parse(ls.get(CACHE)) || null; return c && c.who === who() ? c : null; } catch (_) { return null; } })();
  const pend = [];
  function derive() {
    if (!base) return null;
    let s = Object.assign({}, base);
    for (const op of pend) {
      if (op.d && s.bal != null) s.bal += op.d;
      if (op.patch) { try { s = Object.assign(s, op.patch(s) || {}); } catch (_) { /* */ } }
    }
    return s;
  }
  let state = derive();
  /* 显示的余额 = 服务器余额 + 内测在本机记的加减（zhamao-beta.js 的 ZhamaoProfileBalAdj，和档案第一格同一个数）。
   * 2026-11-27 用户：进局扣了门票 / 道具钱，左上角还是旧数——内测道具钱只记在本机，左上角以前只摆服务器的数 */
  const adj = () => { try { return root.ZhamaoProfileBalAdj ? Number(root.ZhamaoProfileBalAdj()) || 0 : 0; } catch (_) { return 0; } };
  const vb = () => Math.max(0, state.bal + adj());
  let syncing = false;   // 刚换了身份、服务器的余额还没回来：左上角显示加载，不摆旧数
  let quiet = false;     // 这次更新是「和服务器对一下」，不是真的进账：数字直接摆，不游鱼
  const listeners = [];
  /* 重算 state 并通知各处重画。q = 这次只是对数（直接摆，不游鱼）；silent = 不通知（调用方自己已经在放动画，数字会滚到位） */
  function emit(q, silent) {
    state = derive();
    if (silent) return;
    const was = quiet;
    if (q) quiet = true;
    try { listeners.forEach((f) => { try { f(state); } catch (_) { /* */ } }); } finally { quiet = was; }
  }
  function addPend(op, silent) { pend.push(op); op.at = Date.now(); emit(false, silent); return op; }
  function dropPend(op) { const i = op ? pend.indexOf(op) : -1; if (i < 0) return false; pend.splice(i, 1); return true; }
  let revMode = !!(base && base.rev != null);   // 服务器已经会回版本号（新后端）：才敢自动重发领取
  /* 收一份服务器的回应。新后端：j.sum（或 me / profile 本身）是完整摘要、带 rev——比手里旧就丢；老后端没有 rev：照以前按字段拼 */
  /* 两个标签页互相通知（2026-11-28 一致性第三步）：这边收到服务器的新数，另一边当场跟上，不用等它自己下次对数 */
  let fromTab = false;
  const bc = (() => { try { return typeof BroadcastChannel === 'function' ? new BroadcastChannel('zm.wallet') : null; } catch (_) { return null; } })();
  const tell = (sum, day) => { if (bc) { try { bc.postMessage({ who: who(), sum, day }); } catch (_) { /* */ } } };
  if (bc) bc.onmessage = (e) => { const m = e && e.data; if (!m || !m.sum || m.who !== who()) return; const rev = base && base.rev; fromTab = true; try { remember({ sum: m.sum }, m.day); } finally { fromTab = false; } if (base && base.rev !== rev) tabReload(); };
  // 这边档案开着、另一个窗口领了东西：档案里的签到、「领取」键也跟着换（以前只有余额跟，键还亮着，2026-12-26 刁钻测试）。只有账真变过才重拉，两边不会你拉我拉
  let tabT = 0;
  const tabReload = () => { clearTimeout(tabT); tabT = setTimeout(() => { const P = root.ZhamaoProfile; if (P && P.isOpen && P.isOpen() && P.reload) P.reload(); }, 400); };
  // day：这份是问哪一天的（发请求那一刻的日子）。过凌晨 4 点前后发的，回来时已经换日：签到、任务照旧记在那一天名下，别算成新的一天已经签过
  function remember(j, day) {
    const s = j && j.sum && j.sum.bal != null ? j.sum : j;
    if (!day) day = today();
    if (!s || s.bal == null) return false;
    const mine = base && base.who === who() ? base : null;
    if (s.rev != null) {
      revMode = true;
      if (mine && mine.rev != null && s.rev < mine.rev) return false;   // 晚到的旧回应
    }
    const fw = s.firstWin && typeof s.firstWin === 'object' ? { fw: s.firstWin } : j.fwReady ? { fw: Object.assign({}, (mine && mine.fw) || {}, { ready: true, done: true }) } : {};
    base = Object.assign({}, mine || {}, { bal: s.bal, t: Date.now(), who: who() }, s.rev != null ? { rev: s.rev } : {}, s.checkin ? { ck: s.checkin.today ? day : '', next: s.checkin.next, bx: !!(s.checkin.box && s.checkin.box.ready) } : {}, s.relief ? { relief: s.relief } : {}, s.winToday != null ? { winToday: !!s.winToday } : {}, s.owner ? { owner: s.owner } : {}, s.tasks && typeof s.tasks === 'object' ? { tasks: s.tasks, tasksDay: day } : {}, Array.isArray(s.badges) && s.checkin ? { badges: s.badges } : {}, s.look && s.look.own ? { look: s.look } : {}, s.ads ? { ads: s.ads, adsDay: day } : {}, s.ctr != null ? { ctr: s.ctr, ctrDay: day } : {}, s.face !== undefined ? { face: s.face } : {}, s.moved !== undefined ? { moved: !!s.moved } : {}, fw);
    ls.set(CACHE, JSON.stringify(base));
    emit();
    if (s.rev != null && !fromTab) tell(s, day);   // 别的标签页也按这份摆
    return true;
  }
  // 手机上的日历日（2026-11-23 用户：签到按用户当地日期算，不按北京时间；2026-11-28 起服务器按自己的钟 + 手机时区定今天）
  // 2026-11-26 用户：新的一天从凌晨 4 点算（按手机当地时间）——4 点以前还算昨天。后端同规则（lib/zhamao-econ.js）
  const DAY_CUT = 4;
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // 按钟面上的点数往回拨，不减毫秒：夏令时换钟那天减 4 小时会差一个钟头，4 点到 5 点（秋天是 3 点到 4 点）网页和服务器不是同一天（2026-12-27 刁钻测试第三十五轮）
  const dayAt = (t) => { const d = new Date(t == null ? Date.now() : t); d.setHours(d.getHours() - DAY_CUT); return ymd(d); };
  const today = () => dayAt();
  /* 换日（凌晨 4 点）：主页面、档案开着过夜，第二天还写着昨天的「已签到」、任务进度、红点（照拱猪刁钻测试第六轮 65 条，2026-12-26）。
   * 半分钟看一眼日子，变了：各处重画（红点、签到小标照新的一天算）；档案正开着就重拉一份。切到后台时不拉，切回来再补 */
  let dayNow = today(), dayLag = false, shortDraw = null;
  function dayCheck() {
    const d = today();
    if (d !== dayNow) { dayNow = d; dayLag = true; }
    if (!dayLag || document.hidden) return;
    dayLag = false;
    try { if (state) emit(true); } catch (_) { /* */ }
    const P = root.ZhamaoProfile;
    if (P && P.isOpen && P.isOpen() && P.reload) P.reload();
    else if (state) refresh().then(() => { if (shortDraw) shortDraw(); });   // 救济剩几次、首胜也是新的一天的；「金币不够了」正开着就重摆那张单子
  }
  setInterval(dayCheck, 30e3);
  document.addEventListener('visibilitychange', dayCheck);
  /* 整页点了返回、还在往外滑的三分之一秒（is-on 已经摘了）：页上的键一律不再算数——档案 / 拆出来的各页、商店、商店里的账本、兑换码卡共用这一处。
   * 照拱猪刁钻测试第五轮 47 条（那边滑走时点「领双倍」报错、余额不动）。不用 pointer-events:none：会点穿到底下的主页面 */
  document.addEventListener('click', (e) => {
    const p = e.target && e.target.closest && e.target.closest('.zmp, .zb-shop, section.zb-sub, .zx-mask');
    if (p && !p.classList.contains('is-on')) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  /* 几个请求同时在路上（开局：买道具几笔 + 门票）时，回来的先后不一定：只有最后发出的那个请求回来的余额才摆上去，
   * 早发的晚回来就不改余额（不然左上角会先跳回中间某一步的数再落下来——2026-11-27 用户：扣完又弹一下） */
  let postSeq = 0, lastOk = 0;
  // 这个游客（设备号）和现在登录着的账号是不是各玩各的：单子在 zhamao-acct.js 的 BY
  const apart = (d) => { try { const l = JSON.parse(ls.get('zm.acct.by') || '{}')[d]; return !!d && (d === ls.get('zm.acct.apart') || (Array.isArray(l) && l.includes(who()))); } catch (_) { return false; } };
  /* 「\u62f1\u732a」里游客已经并进了账号、这边的金币还没跟过来 { 游客设备号: 'a:账号号' }（gongzhu-acct-pv.js 记的）：
   * 等那个账号来了再并，别给了后来登录的另一个账号、或留在没有入口的游客名下（2026-12-27 刁钻测试第四十轮） */
  const DUE = 'zm.acct.due', dueAll = () => { try { const m = JSON.parse(ls.get(DUE) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (_) { return {}; } };
  const dueDel = (d) => { const m = dueAll(); if (m[d]) { delete m[d]; ls.set(DUE, JSON.stringify(m)); } };
  // 登录着时该带哪个游客号：欠着这个账号的先来；这台设备上的游客欠着别的账号的，不带
  const guestOf = (g) => { const m = dueAll(), me = who(), x = Object.keys(m).find((d) => m[d] === me && !apart(d)); return x || (g && !apart(g) && !(m[g] && m[g] !== me) ? g : ''); };
  /* 领福利（救济 / 首胜）的请求还在路上时，门票、开局道具的请求先等它落账再发（2026-11-28 用户：领完救济本机马上加、够了马上开局——
   * 不能让门票比救济先到服务器，被说成余额不够） */
  let claimP = Promise.resolve();
  async function post(action, body, sync, op) {
    if (action === 'ticket' || action === 'item') await claimP;
    const mySeq = ++postSeq, sentAt = Date.now();
    const b = Object.assign({ day: today(), tz: new Date().getTimezoneOffset() }, body || {});   // tz：服务器记下手机时区，联机结算时也按当地日期算首胜（2026-11-24）
    const opts = { method: 'POST', headers: { 'Content-Type': 'application/json' } };
    let res;
    const me = who();
    if (loggedIn()) {
      // 游客号：登录后备份在 gs.did.anon.v1；刚登录那一刻还没备份，gs.did.v1 里还是游客号（不是账号号 a_…）——也带上，后端先并游客钱包再干别的
      const cur = ls.get('gs.did.v1'), g = ls.get('gs.did.anon.v1') || (cur && !/^a_/.test(cur) ? cur : '');
      const gx = guestOf(g);
      if (gx) b.guest = gx;   // 和这个账号在「切换账号」清单里换来换去的游客各玩各的，不并
      else if (g && g === cur) opts.headers['X-Device-Id'] = me.slice(2);   // 刚登录那一刻请求头里还是他的设备号，服务器看到也会并
      opts.body = JSON.stringify(b);
      res = await auth().authedFetch(BASE + '?action=' + action, opts);
    } else {
      if (action === 'ticket') dueDel(deviceId());   // 退出以后又当游客打起来了：照平常的游客办，谁登录归谁
      opts.headers['X-Device-Id'] = deviceId();
      opts.body = JSON.stringify(b);
      res = await fetch(BASE + '?action=' + action, opts);
    }
    let cut = false;
    const j = await res.json().catch(() => { cut = true; return {}; });
    // 说了 200、正文却没收全（网在半路断了）：当没回音，按断网重发，服务器同号只认一次。以前当成领到了：余额退回去、键却一直灰着（2026-12-26 刁钻测试）
    if (cut && res.ok) { const e = new Error('cut_body'); e.status = 0; throw e; }
    lastOk = Date.now();
    if (me !== who()) { const e = new Error('who_changed'); e.status = 0; e.gone = true; throw e; }   // 半路登录 / 登出了：这份是旧身份的，不摆
    // 服务器有回音了（给了 / 明确不给）：这一笔从待确认单划掉，下面按服务器的数摆。5xx / 限流不算回音，这一笔留着（领取类会重发）
    const answered = res.ok || (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429);
    let dropped = answered && dropPend(op);
    // 联机「准备」垫的门票（服务器在房间那边扣 / 退）：之后发出的对数回来了，就以服务器的数为准
    for (let i = pend.length - 1; i >= 0; i--) if (pend[i].sync && res.ok && sentAt > pend[i].at + 300) { pend.splice(i, 1); dropped = true; }
    if (res.ok && b.guest && dueAll()[b.guest] === me) dueDel(b.guest);
    const hasRev = !!(j && ((j.sum && j.sum.rev != null) || j.rev != null));
    quiet = !!sync;
    try {
      // 老后端（没有 rev）：几个请求同时在路上时，只有最后发出的那个 / 带着待确认那一笔的回应的余额才摆（不然会先跳回中间某一步的数）
      const took = (res.ok || (j && j.sum)) && remember(hasRev || op || mySeq === postSeq || !base || base.bal == null ? j : Object.assign({}, j, { bal: base.bal }), b.day);
      if (dropped && !took) emit(true);
    } finally { quiet = false; }
    if (!res.ok) { const e = new Error(j.error || 'http_' + res.status); e.status = res.status; e.body = j; throw e; }
    return j;
  }
  /* 领取类（签到 / 首胜 / 任务 / 救济 / 反馈）：点了当场算数——先记进待确认单（余额、「已领取」马上摆上），请求带一次性的号。
   * 服务器回了：给了 = 数一样；明确不给（领过了 / 条件没到）= 这一笔划掉、按服务器的摆回去，Promise 拒绝（调用方把按钮轻抖一下）。
   * 网断了 / 服务器没回：不退、不让玩家再点，用同一个号隔一会儿重发（连上网、切回前台时马上发），服务器同号只发一次。
   * 老后端不认号：不重发（照以前当场退回去） */
  const RETRY = [1500, 3000, 6000, 12000, 20000];
  const RETRY_MAX = 24;   // 之后每 30 秒一次，一共约 10 分钟；还不行就放弃、按服务器的摆
  const waiters = [];
  const wake = () => { waiters.splice(0).forEach((f) => { try { f(); } catch (_) { /* */ } }); };
  let lastRetry = 0;
  // 没结成的单机局：一连上网 / 切回前台就补，不用等重开游戏（2026-11-28 一致性第二步）
  const wakeAll = () => { wake(); if (Date.now() - lastRetry > 5000 && typeof retryPending === 'function') { try { if (pendList().some(myPend)) retryPending(); } catch (_) { /* */ } } };
  root.addEventListener('online', wakeAll);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeAll(); });
  const opId = () => 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const netErr = (e) => !e || (!e.gone && (!e.status || e.status >= 500 || e.status === 408 || e.status === 429));
  /* durable（内测记账 / 买外观 / 看广告领的；2026-11-28 第三步：去掉「记不上就记本机账」那条退路）：这一笔同时存进本机的待发单 zm.wallet.q，
   * 服务器回了才删；这次没发成（网一直不通、关了网页）下次打开游戏接着发，同一个号服务器只认一次 */
  const DQ = 'zm.wallet.q';
  const objs = (l) => (Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : []);   // 存坏了的单子：坏的那几条不要，别把整页带垮
  const dqList = () => { try { return objs(JSON.parse(ls.get(DQ))); } catch (_) { return []; } };
  const dqDel = (id) => ls.set(DQ, JSON.stringify(dqList().filter((x) => x.id !== id)));
  const dqPut = (x) => ls.set(DQ, JSON.stringify(dqList().filter((y) => y.id !== x.id).concat([x]).slice(-30)));
  let dqDone = false;
  /* 这个标签页里正在发的那几笔（2026-12-05 补鱼链接：刚放进待发单、请求还在路上，dqReplay 又把它当「上次没发成」再发一遍——
   * 服务器同号只认一次，但本机待确认单记了两份，左上角多显示一份） */
  const dqLive = new Set();
  function dqReplay() {
    if (dqDone) return; dqDone = true;
    dqList().forEach((x) => { if (dqLive.has(x.id)) return; if (Date.now() - (x.t || 0) > 48 * 3600e3) { dqDel(x.id); return; } if (x.who !== who()) return;   /* 别人的留着，等他登录回来再发 */ claimOp(x.action, x.b, x.d, null, true).catch(() => {}); });
  }
  function claimOp(action, body, d, patch, durable) {
    const op = { d: d || 0, patch }, me = who(), day = today();   // day：点下去那一刻的日子。网不通在重发、跨过凌晨 4 点才发出去的，还是领昨天那一份（2026-12-26 刁钻测试：昨天的签到算成了今天的，昨天做完的任务领不到）
    const b = Object.assign({ op: opId() }, body || {});
    if (durable) { dqPut({ id: b.op, who: me, action, b, d: op.d, t: Date.now() }); dqLive.add(b.op); }
    const fin = () => { if (durable) { dqDel(b.op); dqLive.delete(b.op); } };
    if (base && base.bal != null && (op.d || op.patch)) addPend(op);
    const giveUp = (e) => { dqLive.delete(b.op); if (dropPend(op)) emit(true); throw e; };
    const go = (i) => post(action, Object.assign({ day }, b), false, op).then((r) => { fin(); if (day !== today()) refresh(); return r; }, (e) => {
      if (me !== who()) return giveUp(e);
      if (!netErr(e)) { fin(); throw e; }   // 服务器明确不给：post 里已经划掉、按服务器的摆了
      if (!revMode || i >= RETRY_MAX) { refresh(); return giveUp(e); }
      return new Promise((r) => { waiters.push(r); setTimeout(r, RETRY[i] || 30000); }).then(() => (me !== who() ? giveUp(e) : go(i + 1)));
    });
    return go(0);
  }

  // ── 画 ──
  // 货币图标（2026-12-26 用户定：小鱼干改成金币，样式 A1 浮雕爪——币面只有最外一圈描边、不加内圈）。常量名 / class 仍叫 FISH / zmw-fish，免得各处一起改；
  // 圆的，宽度一律跟高度走（下面 svg.zmw-fish 的 width:auto!important），各处原来按小鱼 1.6:1 写的 width 不用管。zc-b 币身 / zc-r 外圈 / zc-d 爪印 / zc-gl 高光，领奖台单色版按这几个 class 上色（zhamao.css）
  const FISH = '<svg class="zmw-fish" viewBox="3 3 58 58" aria-hidden="true"><circle class="zc-b" cx="32" cy="32" r="27.4" fill="#ebbd4e"/><g class="zc-gl" fill="none" stroke="#f8e3a1" stroke-linecap="round"><path d="M15.2 24.2c1.6-5.2 5.2-9 10-10.8" stroke-width="3.6"/></g><g class="zc-d" fill="#a8731a" transform="translate(0 1.3)"><path d="M32 30.2c-5.9 0-11.3 4.9-12 9.9-.5 3.7 2.2 6.1 5.4 5.5 2.4-.4 4-1.6 6.6-1.6s4.2 1.2 6.6 1.6c3.2.6 5.9-1.8 5.4-5.5-.7-5-6.1-9.9-12-9.9Z"/><ellipse cx="19.4" cy="28.6" rx="3.7" ry="4.7" transform="rotate(-24 19.4 28.6)"/><ellipse cx="26.4" cy="20.8" rx="3.9" ry="5.1" transform="rotate(-8 26.4 20.8)"/><ellipse cx="37.6" cy="20.8" rx="3.9" ry="5.1" transform="rotate(8 37.6 20.8)"/><ellipse cx="44.6" cy="28.6" rx="3.7" ry="4.7" transform="rotate(24 44.6 28.6)"/></g><g class="zc-d" fill="#c98f27"><path d="M32 30.2c-5.9 0-11.3 4.9-12 9.9-.5 3.7 2.2 6.1 5.4 5.5 2.4-.4 4-1.6 6.6-1.6s4.2 1.2 6.6 1.6c3.2.6 5.9-1.8 5.4-5.5-.7-5-6.1-9.9-12-9.9Z"/><ellipse cx="19.4" cy="28.6" rx="3.7" ry="4.7" transform="rotate(-24 19.4 28.6)"/><ellipse cx="26.4" cy="20.8" rx="3.9" ry="5.1" transform="rotate(-8 26.4 20.8)"/><ellipse cx="37.6" cy="20.8" rx="3.9" ry="5.1" transform="rotate(8 37.6 20.8)"/><ellipse cx="44.6" cy="28.6" rx="3.7" ry="4.7" transform="rotate(24 44.6 28.6)"/></g><g class="zc-gl" fill="#f8e3a1" opacity=".7"><ellipse cx="25.2" cy="18.6" rx="1.3" ry="1.9" transform="rotate(-8 25.2 18.6)"/><ellipse cx="36.4" cy="18.6" rx="1.3" ry="1.9" transform="rotate(8 36.4 18.6)"/><path d="M24 36.6c1.8-2.6 4.9-4.2 8-4.2" fill="none" stroke="#f8e3a1" stroke-width="1.6" stroke-linecap="round"/></g><circle class="zc-r" cx="32" cy="32" r="27.4" fill="none" stroke="#1d1b18" stroke-width="4"/></svg>';
  const fmt = (x) => Math.round(Math.abs(x)).toLocaleString('en-US');
  const CSS = `
.zmw-fish{width:1.6em;height:1em;flex:none;vertical-align:-.12em}
svg.zmw-fish{width:auto!important;aspect-ratio:1;overflow:visible}
.zmw-chip{cursor:pointer;font-family:inherit;position:absolute;top:calc(env(safe-area-inset-top,0px) + 12px);left:calc(env(safe-area-inset-left,0px) + 12px);z-index:5;display:inline-flex;align-items:center;gap:6px;padding:6px 12px 6px 9px;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8;color:#1d1b18;text-decoration:none;font:700 15px/1 ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif;box-shadow:0 2px 0 #1d1b18;-webkit-tap-highlight-color:transparent}
/* 字体要多带一层：zhamao.css 里「按钮一律继承字体」同样是一个类名、又排在后面，会把上面那句盖掉——主页面的余额是正文字体，牌桌、档案里是数字字体（2026-12-27 刁钻测试） */
.zm-app .zmw-chip{font-family:ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif}
.zmw-chip:active{transform:translateY(2px);box-shadow:none}
#zmCover.is-loading .zmw-chip{pointer-events:none}/* 加载时先别让点：点房间链接进来的人在这儿点开档案，进了牌局档案还盖着牌桌（2026-12-26 刁钻测试） */
/* 登录接着玩：没有金币图标，只有四个字宽的一颗键 */
.zmw-chip.is-back{padding:7px 15px;color:#b4392c}.zmw-chip.is-back .zmw-fish{display:none}
.zmw-chip.is-load b::after{content:'···';display:inline-block;min-width:2.2em;opacity:.45;animation:zmwLoad 1s ease-in-out infinite alternate}
@keyframes zmwLoad{to{opacity:.15}}
.zmw-chip[hidden]{display:none}
.zmw-chip .zmw-dot{position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:50%;background:#e9b949;border:2px solid #fffdf8}
.zmw-chip .zmw-dot[hidden]{display:none}
.zmw-chip .zmw-dot.is-num{top:-7px;right:-8px;width:auto;height:auto;min-width:19px;box-sizing:border-box;padding:0 5px;border-radius:999px;background:#c9412f;color:#fffdf8;font:700 12px/16px ZM Num,ZM Serif,Georgia,serif;text-align:center;font-variant-numeric:lining-nums}
.zmw-cloud{position:absolute;top:-10px;right:-11px;z-index:1;width:24px;height:24px;border-radius:50%;background:#fffdf8;box-shadow:0 1px 4px rgba(29,27,24,.24);display:flex;align-items:center;justify-content:center;color:#b4392c;transition:background .3s ease,color .3s ease,opacity .5s ease,transform .5s ease}
.zmw-cloud[hidden]{display:none}
.zmw-cloud svg{width:14px;height:14px}
.zmw-cloud.is-work{color:#2f4a6d}
.zmw-cloud.is-ok{color:#fffdf8;background:#3d6b4f}
.zmw-cloud.is-bye{opacity:0;transform:scale(.4)}
.zmw-cloud.is-no{animation:znShake .36s ease-in-out}
[data-cover="start"]{position:relative}
.zmw-cost{position:absolute;right:14px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;gap:3px;padding:3px 9px 3px 6px;border-radius:999px;background:rgba(255,253,248,.2);font:600 14px/1.2 ZM Num,ZM Serif,Georgia,serif;pointer-events:none}
.zmw-cost .zmw-fish{width:1.5em}
.zmw-res{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 10px;margin:12px auto 2px;min-height:40px}
.zmw-res .zmw-fish{width:40px;height:26px}
.zmw-res>b{font:700 30px/1 ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif;font-variant-numeric:tabular-nums;color:#1d1b18}
.zmw-res>b.is-up{color:#3f7a52}.zmw-res>b.is-down{color:#b4392c}
.zmw-res .zmw-bal b{font:inherit}
.zmw-res .zmw-bal{display:inline-flex;align-items:center;gap:4px;padding:4px 10px 4px 7px;border-radius:999px;background:#ebe5d8;font:600 14px/1 ZM Num,ZM Serif,Georgia,serif;color:#6a6358}
.zmw-res .zmw-bal .zmw-fish{width:22px;height:14px}
/* 结算页一笔一笔写清楚（2026-11-26 用户：小鱼干后面一颗星 +1000 看不懂）：这局 / 今日首胜 / 解锁勋章各占一行，余额看左上角 */
.zmw-res.is-lines{display:flex;flex-direction:column;align-items:stretch;gap:7px;margin:14px 0 2px;padding-top:12px;border-top:1px solid rgba(29,27,24,.14);min-height:0}
.zmw-ln{display:flex;align-items:center;justify-content:space-between;gap:10px;font:600 15px/1.25 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358;text-align:left}
.zmw-ln>span{display:inline-flex;align-items:center;gap:6px;min-width:0}
.zmw-ln>b{flex:none;display:inline-flex;align-items:center;gap:6px;font:700 17px/1 ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif;font-variant-numeric:tabular-nums;color:#6a6358}
.zmw-ln>b i{font-style:normal}
.zmw-ln>b .zmw-fish{width:34px;height:21px}
.zmw-ln>b.is-up{color:#3f7a52}.zmw-ln>b.is-down{color:#b4392c}
.zmw-ln.is-main{color:#1d1b18;font-size:16px}
.zmw-ln.is-main>b{font-size:26px}
.zmw-bot{position:relative;align-self:flex-start;margin:-6px 0 0 -3px;width:20px;height:20px;padding:0;border:0;border-radius:50%;background:transparent;color:#8a8275;filter:drop-shadow(0 0 1px #fffdf8) drop-shadow(0 0 1px #fffdf8);display:inline-grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zmw-bot svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.zmw-bot>em{position:absolute;left:50%;bottom:calc(100% + 6px);transform:translateX(-50%);white-space:nowrap;padding:5px 9px;border-radius:8px;background:#1d1b18;color:#fffdf8;font:500 12px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;font-style:normal;opacity:0;pointer-events:none;transition:opacity .18s}
.zmw-bot.is-open>em{opacity:1}
.zmw-res.is-lines .zmw-note{text-align:left}
/* 牌桌左上角常驻小鱼干（2026-11-26 用户挑方案 A：标题位换成小鱼干，和主页面同一个位置） */
.zmw-tchip{display:inline-flex;align-items:center;gap:5px;height:34px;padding:0 12px 0 9px;box-sizing:border-box;border:1px solid #1d1b18;border-radius:999px;background:#fffdf8;font:700 15px/1 ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif;font-variant-numeric:tabular-nums;color:#1d1b18;box-shadow:0 2px 0 #1d1b18;white-space:nowrap;transform-origin:20% 50%}
.zmw-tchip[hidden]{display:none}
.zmw-tchip .zmw-fish{width:24px;height:15px}
.zmw-tchip b{transition:color .2s}
.zm-topleft.has-zmw .zm-title{display:none}
.zmw-tchip.is-lift{position:relative;z-index:60}
.zmw-tchip.is-fb{position:relative;z-index:calc(var(--zmz-page,200) + 1)}
.zmw-fbrw{display:inline-flex;align-items:center;gap:5px;padding:6px 12px 6px 9px;border-radius:999px;background:#fffdf8;border:1px solid rgba(29,27,24,.18);color:#3f7a52;font:700 16px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums;transition:opacity .4s;white-space:nowrap}
.zmw-fbrw .zmw-fish{width:24px;height:15px}
.zmw-fbrw .zmw-tick{width:15px;height:15px}
.zmw-fbrw.is-spent{opacity:.6}
.zm-dialog-mask.is-wal{padding-top:58px}
@media (max-width:480px),(max-height:480px){.zmw-tchip{height:30px;font-size:14px;padding:0 10px 0 8px}.zmw-tchip .zmw-fish{width:21px;height:13px}.zm-dialog-mask.is-wal{padding-top:50px}}
/* 解锁勋章：整页压一层深色蒙版（2026-11-26 用户） */
.zmw-bdg{position:absolute;inset:0;z-index:58;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;overflow:hidden;text-align:center;color:#fffdf8;background:rgba(24,22,19,.9);-webkit-tap-highlight-color:transparent}
.zmw-bdg .kick{font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;letter-spacing:.32em;text-indent:.32em;color:#e9b949;margin-bottom:8px}
.zmw-bdg .art{position:relative;width:min(200px,44vmin);height:min(200px,44vmin);display:grid;place-items:center;flex:none}
.zmw-bdg .rays{position:absolute;inset:-22%;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(233,185,73,.3) 0 9deg,transparent 9deg 24deg);-webkit-mask:radial-gradient(circle,#000 22%,transparent 68%);mask:radial-gradient(circle,#000 22%,transparent 68%);animation:zmwSpin 14s linear infinite}
@keyframes zmwSpin{to{transform:rotate(360deg)}}
.zmw-bdg .art svg{position:relative;width:74%;height:74%;filter:drop-shadow(0 8px 10px rgba(0,0,0,.5))}
.zmw-bdg .steps{order:-1;display:flex;gap:10px;margin-bottom:4px}
.zmw-bdg .steps svg{width:34px;height:34px;display:block;opacity:.45}
.zmw-bdg .steps .had svg{opacity:.7}.zmw-bdg .steps .cur svg{opacity:1}
.zmw-bdg .txt{display:contents}.zmw-bdg .kick{order:-2}
.zmw-bdg h3{margin:4px 0 4px;color:#fffdf8;font:700 26px/1.2 ZM Serif,Georgia,"Noto Serif SC",serif;letter-spacing:.06em}
.zmw-bdg .how{font:500 14.5px/1.4 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:rgba(255,253,248,.72);margin-bottom:14px}
.zmw-bdg .rw{display:inline-flex;align-items:center;gap:6px;padding:8px 16px 8px 12px;border-radius:999px;background:#fffdf8;color:#3f7a52;font:700 22px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums;margin-bottom:22px;transition:opacity .4s}
.zmw-bdg .rw .zmw-fish{width:32px;height:20px}
.zmw-bdg .rw.is-spent{opacity:.6}
.zmw-bdg{cursor:pointer;outline:none}
.zmw-bdg .tap{font:500 13px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:rgba(255,253,248,.5);letter-spacing:.06em}
.zmw-bdg .rw .zmw-tick{width:20px;height:20px}
.zmw-bdg.is-pop{justify-content:center;cursor:default;background:rgba(29,27,24,.42);color:#1d1b18}
.zmw-bdg.is-pop .zmw-bcard{z-index:1}
.zmw-bdg.is-pop .art{width:auto;height:auto;display:block}
.zmw-bdg.is-pop .art svg{width:100%;height:auto;filter:drop-shadow(0 6px 6px rgba(120,80,20,.25))}
.zmw-bdg.is-pop h3{color:#1d1b18}
.zmw-bdg.is-pop .how{margin:6px 0 0;color:#6a6358}
.zmw-bdg.is-pop .steps{order:0;justify-content:center;margin:12px 0 0}
.zmw-bdg.is-pop .steps svg{width:30px;height:30px;opacity:.3}.zmw-bdg.is-pop .steps .had svg{opacity:.6}
.zmw-bdg.is-pop .rw{margin-top:12px;background:#eef3ea;font-size:20px}
.zmw-bdg .cf{position:absolute;left:50%;top:40%;width:8px;height:14px;border-radius:2px;opacity:0;animation:zmwCf 1.5s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes zmwCf{0%{opacity:1;transform:translate(0,0) rotate(0)}70%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}
@media (max-height:480px){.zmw-bdg{flex-direction:row;column-gap:28px}.zmw-bdg .txt{display:flex;flex-direction:column;align-items:center}.zmw-bdg .kick{order:0}.zmw-bdg .rw{margin-bottom:16px}.zmw-bdg .art{width:min(170px,50vh);height:min(170px,50vh)}}
@media (prefers-reduced-motion:reduce){.zmw-bdg .rays,.zmw-bdg .cf{animation:none}.zmw-bdg .cf{display:none}}
.zmw-chip b{transition:color .2s}
.zmwfx-up{color:#3f7a52!important}.zmwfx-down{color:#b4392c!important}
/* 小鱼干不够（2026-11-23 用户：余额不够不能直接开，弹窗说清楚，救济在弹窗里自己点） */
.zmw-short-mask{position:fixed;inset:0;z-index:var(--zmz-pop,300);display:grid;place-items:center;padding:20px;background:rgba(29,27,24,.42);-webkit-tap-highlight-color:transparent}
.zmw-short{box-sizing:border-box;width:min(300px,100%);padding:22px 20px 18px;border:1.5px solid #1d1b18;border-radius:18px;background:#fffdf8;box-shadow:0 4px 0 #1d1b18;color:#1d1b18;text-align:center;font-family:ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif}
.zmw-short .zmw-big{width:52px;height:52px;display:block;margin:0 auto 8px;transform:rotate(-10deg)}
.zmw-short h3{margin:0 0 14px;font:700 19px/1.2 ZM Num,ZM Serif,Georgia,"Noto Serif SC",serif}
.zmw-short .zmw-row{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 18px}
.zmw-short .zmw-pill{display:inline-flex;align-items:center;gap:5px;padding:6px 12px 6px 9px;border-radius:999px;background:#ebe5d8;font:700 18px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zmw-short .zmw-pill .zmw-fish{width:26px;height:16px}
.zmw-short .zmw-pill.is-price{background:#f0c9bb}
.zmw-short .zmw-row[hidden]{display:none}
.zmw-short .zmw-row i{font-style:normal;color:#8a8275;font:600 18px/1 ZM Num,ZM Serif,Georgia,serif}
.zmw-short *{box-sizing:border-box}
.zmw-short .zmw-acts{display:flex;flex-direction:column;gap:8px}
.zmw-short-chip{cursor:default}
.zmw-short-chip b.zmw-low{color:#b4392c}
.zmw-short button{cursor:pointer;font:600 16px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;padding:13px 14px;border-radius:12px;border:1.5px solid #1d1b18;background:#fffdf8;color:#1d1b18;box-shadow:0 2px 0 #1d1b18;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.zmw-short button .zmw-fish{width:24px;height:15px}
.zmw-short button.is-main{background:#b4392c;border-color:#1d1b18;color:#fffdf8}
.zmw-short button.is-plain{border-color:transparent;box-shadow:none;color:#6a6358;padding:9px}
.zmw-short button:disabled{opacity:.55}
.zmw-short button:active{transform:translateY(2px);box-shadow:none}
.zmw-short .zmw-tasks{margin:0 0 4px;border:1.5px solid #1d1b18;border-radius:12px;overflow:hidden;text-align:left}
.zmw-short .zmw-tasks p{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0;padding:9px 10px 9px 14px;min-height:50px;border-top:1px solid rgba(29,27,24,.12);font:600 15px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif}
.zmw-short .zmw-tasks p:first-child{border-top:0}
.zmw-short .zmw-tasks button{padding:8px 14px;border-radius:999px;font-size:14px;background:#b4392c;color:#fffdf8;box-shadow:0 2px 0 #1d1b18}
/* 领过 / 做完 / 领完（2026-12-04 用户：还是同一颗按钮，只是整颗变灰——和档案里任务行的「已领取」一个样） */
.zmw-short .zmw-tasks em{flex:none;min-width:4.6em;text-align:center;font-style:normal;font:600 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;padding:8px 14px;border-radius:999px;border:1.5px solid #cfc6b6;background:#ebe5d8;color:#a69c8a;box-shadow:0 2px 0 #cfc6b6}
/* 前往 / 领取 / 已领取 / 已领完 / 已完成：一律同一个固定宽度（2026-12-26 用户：之前三个字的「已领完」把按钮撑得比「前往」宽） */
.zmw-short .zmw-tasks :is(button,em){flex:none;box-sizing:border-box;width:5.4em;min-width:0;padding-left:0;padding-right:0;justify-content:center;text-align:center;white-space:nowrap}
.zmw-tag{display:inline-flex;align-items:center;gap:2px;margin-left:6px;padding:2px 8px 2px 5px;border-radius:999px;background:rgba(255,253,248,.22);font:600 .86em/1.2 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums;vertical-align:middle}
.zm-btn:not(.zm-btn-primary) .zmw-tag{background:#ebe5d8}
.zmw-tag .zmw-fish{width:1.4em;height:.9em}
.zmw-res .zmw-note{flex-basis:100%;text-align:center;font:500 13px/1.3 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#8a8275}
.zmw-chip b.is-up{color:#3f7a52}.zmw-chip b.is-down{color:#b4392c}
.zmw-res .zmw-wait{width:42px;height:6px;border-radius:3px;background:linear-gradient(90deg,#ebe5d8,#d9cfbd,#ebe5d8);background-size:200% 100%;animation:zmwWait 1s linear infinite}
@keyframes zmwWait{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.zmw-res .zmw-wait{animation:none}}
`;
  let styled = false;
  function style() {
    if (styled) return;
    styled = true;
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── 主菜单左上角的小鱼干 ──
  let chip = null, coverEl = null;
  /* 小黄点（2026-11-22 用户挑甲）：只在「有东西可以领 / 可以看」时亮——今天还没签到，或者有拿到了还没看过的徽章。余额变了不亮点，靠数字滚动 */
  /* 看过哪些徽章，一人一份（2026-12-27 刁钻测试第二十六轮）：原来整台手机共用一份，两个人轮流用时，第一个人看过的，第二个人拿到同一枚就不亮点了。
   * 以前共用的那份（zm.badges.seen）照旧算看过，不改它的写法：还开着的旧页面读到别的写法会报错。没登录时在这台设备上看过的，登录并进账号以后也算 */
  const seenList = (k) => { try { return JSON.parse(ls.get(k)); } catch (_) { return null; } };
  const seenBy = () => { const x = seenList('zm.badges.by'); return x && typeof x === 'object' ? x : {}; };
  const seenBadges = () => { const x = seenBy(); return [seenList('zm.badges.seen'), x['d:' + (ls.get('gs.did.anon.v1') || deviceId())], x[who()]].reduce((l, a) => l.concat(Array.isArray(a) ? a : []), []); };
  function markBadgesSeen(ids) {
    const x = seenBy(), o = who();
    x[o] = Array.from(new Set((Array.isArray(x[o]) ? x[o] : []).concat(ids || [])));
    ls.set('zm.badges.by', JSON.stringify(x));
    paintChip();
  }
  const hasNews = () => !!state && (state.ck !== today() || !!(state.fw && state.fw.ready) || (state.badges || []).some((b) => seenBadges().indexOf(b) < 0));   // 2026-11-26：今日首胜待领也亮
  let shortOpen = false;   // 「不够了」弹窗开着：鱼游进弹窗里的余额，后面左上角那个不跟着放
  let shown = null;   // 左上角现在显示的数（动画从这里滚到新余额）
  const FX = () => root.ZhamaoWalletFx || null;
  const profileOpen = () => !!(root.ZhamaoProfile && root.ZhamaoProfile.isOpen && root.ZhamaoProfile.isOpen());
  /* 没同步上的小云标（2026-12-01 用户定稿）：有一笔加减本机已经摆上、服务器 8 秒还没认（网不好 / 服务器没回），余额右上角挂一枚小云标。
   * 点它不展开文字，直接再同步一次：小标转圈 → 成了变绿色对勾、数字滚到最新、两秒多后小标消失；还是不行就抖一下、变回小云标 */
  const UNSYNC_MS = 8000;
  const unsynced = () => { try { return !!state && state.bal != null && (pend.some((op) => !op.sync && Date.now() - (op.at || 0) > UNSYNC_MS) || pendList().some((x) => myPend(x) && Date.now() - (x.t || 0) > UNSYNC_MS)); } catch (_) { return false; } };
  let cloudBusy = false;
  function paintCloud() {
    const c = chip && chip.querySelector('.zmw-cloud'), N = root.ZhamaoNetUI;
    if (!c || !N || cloudBusy) return;
    const on = unsynced();
    if (on && c.hidden) { N.style(); c.className = 'zmw-cloud'; c.innerHTML = N.ICON.cloud; }
    c.hidden = !on;
  }
  function cloudTry(e) {
    e.stopPropagation(); e.preventDefault();
    const c = chip && chip.querySelector('.zmw-cloud'), N = root.ZhamaoNetUI;
    if (!c || !N || cloudBusy) return;
    cloudBusy = true;
    c.className = 'zmw-cloud is-work'; c.innerHTML = N.ICON.spin;
    wake();   // 等着重发的领取：马上发
    refresh().then(() => { try { if (pendList().some(myPend)) retryPending(); } catch (_) { /* */ } });
    const t0 = Date.now();
    const poll = () => {
      if (!c.isConnected) { cloudBusy = false; return; }
      if (!unsynced() && Date.now() - t0 > 700) {
        c.className = 'zmw-cloud is-ok'; c.innerHTML = N.ICON.check;
        setTimeout(() => { c.classList.add('is-bye'); setTimeout(() => { cloudBusy = false; c.hidden = true; c.className = 'zmw-cloud'; paintCloud(); }, 520); }, 2400);
      } else if (Date.now() - t0 > 9000) {
        c.className = 'zmw-cloud is-no'; c.innerHTML = N.ICON.cloud;
        setTimeout(() => { cloudBusy = false; c.className = 'zmw-cloud'; paintCloud(); }, 420);
      } else setTimeout(poll, 400);
    };
    poll();
  }
  /* 这里的金币和战绩已经并进账号（微信里没登录 → 在 Safari 接着玩、登录了 → 又回微信；登录掉了、退出了也一样）：左上角写「登录接着玩」，点了就登录。
   * 以前写着 0，老玩家看着像被清空、成了新来的（2026-12-27 刁钻测试第二十五轮）。又领了救济 / 签了到：照常写数 */
  const moved = () => !!(state && state.moved && !loggedIn() && !vb());
  const setNum = (b) => { if (FX() && FX().set) FX().set(b, vb()); else b.textContent = fmt(vb()); };
  function paintChip() {
    if (!chip) return;
    paintCloud();
    const mv = moved(); chip.classList.toggle('is-back', mv);
    if (mv) { chip.hidden = false; chip.classList.remove('is-load'); chip.querySelector('b').textContent = T('ui.wallet.back', '登录接着玩'); chip.querySelector('.zmw-dot').hidden = true; shown = null; return; }
    const has = state && state.bal != null;
    chip.hidden = !has && !syncing;
    chip.classList.toggle('is-load', !has);
    if (!has) { chip.querySelector('b').textContent = ''; chip.querySelector('.zmw-dot').hidden = true; shown = null; return; }   // 加载中：只有鱼 + 三个点，不摆错的数
    const b = chip.querySelector('b');
    if (quiet && !(shortOpen && shown != null)) { setNum(b); shown = vb(); }   // 和服务器对数（打开游戏、登录、关档案）：直接摆，不游鱼——2026-11-26 用户：打开游戏莫名其妙有加减
    else if (shortOpen && shown != null) { /* 「不够了」弹窗开着：后面这个先不动，关窗时对齐（录屏：弹窗里鱼还没游到，后面已经先跳成新数） */ }
    else if (shown == null) { b.textContent = fmt(vb()); shown = vb(); }
    else if (chip.offsetParent === null) { /* 封面藏着（在打牌）：等回到主页面露出来再滚 */ }
    else if (profileOpen() || shortOpen || !fxOn() || !FX() || shown === vb()) { setNum(b); shown = vb(); }   // 档案开着：鱼飞进档案里的余额，后面这个不动
    else { const from = shown; shown = vb(); animateIn(from, vb()); }
    const dot = chip.querySelector('.zmw-dot'), n = CLAIM_NUM ? claimable() : 0;
    dot.classList.toggle('is-num', n > 0);
    dot.textContent = n > 0 ? String(n) : '';
    dot.hidden = !(n > 0 || hasNews());
  }
  /* 有几样可以领（2026-12-15，照拱猪 12-08 用户选的「红底数字」，预览 ?zmclaim=b）：今天没签到、今日首胜待领、今日任务做完没领，各算一样；
   * 以前只有一个黄点，而且任务做完没领不亮。没有可领、只有新勋章没看：照旧小黄点 */
  const CLAIM_NUM = !/[?&]zmclaim=0\b/.test(location.search);
  const ZMTASK = !/[?&]zmtask=0\b/.test(location.search), ZMCAL = !/[?&]zmcal=0\b/.test(location.search), OLD_TASKS = ['games', 'win', 'online'];
  function claimable() {
    if (!state) return 0;
    let n = state.ck !== today() ? 1 : 0;
    if (state.bx && /[?&]zmmn=b\b/.test(location.search)) n++;   // 签到礼盒没开（2026-12-26）。只有 ?zmmn=b 的签到页能开它：别的地方算进红点就怎么点都消不掉，新页转正时把这个条件去掉
    if (state.fw && state.fw.ready) n++;
    return n + taskReady();
  }
  // 做完还没领的任务有几条。没开 ?zmtask=b 的档案里只摆老三条：新加的「对局 / 成就」那几条不算（2026-12-15）
  function taskReady() {
    if (!state || state.tasksDay !== today()) return 0;
    return Object.entries(state.tasks || {}).filter(([k, t]) => (ZMTASK || OLD_TASKS.includes(k)) && t && !t.got && t.goal && t.v >= t.goal).length;
  }

  /* ── 动画（2026-11-22 用户挑甲，第二轮重做：zhamao-walletfx.js；2026-11-23 用户看过录屏后默认打开，?walletfx=0 关、=1 再开；系统「减少动态效果」也关）──
   * 进账：回到主页面时一串小鱼从下面弯弯地游进左上角，数字滚到新余额（加绿、减红）
   * 扣门票：点「开始」→ 门票从左上角小鱼干里抽出来、飘落到「开始」键上（数字同时往下滚）→ 放完才进牌桌（不留半截动画在牌桌上） */
  const FX_KEY = 'zm.walletfx';
  (function () { const m = /[?&]walletfx=([01])\b/.exec(location.search); if (m) ls.set(FX_KEY, m[1]); })();
  const fxOn = () => ls.get(FX_KEY) !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateIn(from, to) {
    const b = chip.querySelector('b'), fx = FX();
    if (to < from) { fx.roll(b, from, to, 560); return; }
    fx.gain(FISH, { x: innerWidth / 2, y: innerHeight * 0.72 }, chip, from, to, { nums: b, size: 30 });   // 加鱼统一一套（walletfx gain）
  }
  /* 交门票（2026-11-23 用户：门票不要「鱼 + 数字」的标签飘下来，就是鱼游下来）：
   * 几条小鱼从余额（主页面左上角 / 结算页的余额）游进要按的那个键（「开始」/「再来一局」），余额同时往下滚，放完才 resolve——调用方这时才真正开局。
   * 余额不够：先弹「小鱼干不够了」（救济、签到都在里面自己点），凑够了点「开始」才往下走；关掉 = 不开（resolve false）。
   * 不知道余额（连不上服务器）/ 没开动画：直接 resolve true（照旧开局，服务器那边不够就不计分） */
  /* 够不够这局门票：按服务器那份余额（本机先记上的门票 / 救济也算）判，不算内测本机账（adj）——门票是从服务器那份扣的。
   * 2026-11-28 用户：领完救济还提示不够、能一直领——本机显示的数（带了内测本机账）比服务器少，服务器回「已经够了」不发救济，弹窗却还卡着 */
  const hasFor = (p) => !!state && state.bal != null && state.bal >= p;
  let fxGen = 0;   // 每收一次动画 +1：放到一半被收掉的扣票，不能再接着开局
  /* 开局道具（内测 zhamao-beta.js pickCost）：点「开始」那一下门票和挑着的道具一起往下滚（2026-11-27 用户：以前只先扣门票，进局一会儿才扣道具钱）。
   * 道具钱真正记账还是开局时（beta onDeal），这里只让显示的数一步到位；门票本机先记上 */
  const extraOf = (o) => { try { return root.ZhamaoBeta && root.ZhamaoBeta.pickCost ? Math.max(0, root.ZhamaoBeta.pickCost(o) || 0) : 0; } catch (_) { return 0; } };
  function pay(o) {
    const p = price(o.tier, o.mode, o.n);
    if (state && state.bal != null && !hasFor(p)) return shortDialog(o, p).then((ok) => (ok ? fishPay(p, o.from, o.to, extraOf(o)) : false));
    return fishPay(p, o.from, o.to, extraOf(o));
  }
  function fishPay(p, from, to, extra) {
    extra = extra || 0;
    const fx = FX();
    if (!fx || !fxOn() || !from || !to || from.offsetParent === null || !state || state.bal == null) return Promise.resolve(true);
    cancelFx();
    const gen = fxGen, b = from.querySelector('b') || from;
    const bal = from === chip ? (shown != null ? shown : vb()) : (Number(String(b.textContent).replace(/[^\d]/g, '')) || vb());   // 结算页：从它上面显示的数往下滚
    if (from === chip) shown = bal - p - extra;
    if (from === tchip) { tGen++; tShown = bal - p - extra; held = false; }
    // 本机先记上（主页面「开始」和牌桌「再来一局」都是）：进牌桌时左上角就是扣完票的数，不等服务器的门票回来（2026-11-27 用户：进局余额没马上变）
    if (state && (from === chip || from === tchip)) tkHold(p);   // 本机先记上：开新局时左上角别先弹回旧数再被门票扣下来   // 牌桌左上角（结算页「再来一局」）：还没放完的进账一律收掉，从现在显示的数往下扣
    fx.roll(b, bal, bal - p - extra, 520, { delay: 120 });
    const n = Math.min(5, 2 + Math.round(Math.log10(Math.max(10, p + extra)) - 1));
    return fx.school(FISH, from, to, n, { spread: 14, gap: 70, dur: 700, lift: 30, size: 28, toPoint: center(to) }).then(() => gen === fxGen);
  }
  /* 门票本机先扣的那一笔（待确认）：开局要票（start → askTicket）时认领，票的回应一到就划掉、按服务器的数摆；
   * 8 秒没人认领（动画被收掉、没开成）就撤回。联机「准备」垫的门票由房间那边扣（holdFx 标 sync）：之后的对数回来就以服务器为准 */
  let tkOp = null;
  function tkHold(p) {
    if (tkOp && dropPend(tkOp)) emit(false, true);
    const op = tkOp = addPend({ d: -p }, true);
    setTimeout(() => { if (tkOp === op && !op.used && dropPend(op)) { tkOp = null; emit(true); } }, 8000);
    return op;
  }
  const syncTtl = (op) => setTimeout(() => { if (dropPend(op)) { emit(true); refresh(); } }, 15000);   // 一直没等到对数：撤回，再对一次
  function tkTake() { const op = tkOp; tkOp = null; if (op) op.used = true; return op && pend.indexOf(op) >= 0 ? op : null; }
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // 旧名字（zhamao.js 的「开始」键还在用）
  function playTicket(tier, mode, n, rules) { return pay({ tier, mode, n, rules, from: chip, to: document.querySelector('[data-cover="start"]') }); }

  /* 小鱼干不够了：余额 / 门票并排，下面一张今天的任务单（2026-11-23 用户定：只列主流的三项，不写给多少）——
   *   领取救济（第一次亏空 +3,000，之后每天三次 +1,000）/ 每日签到 / 对局获胜（每天第一次赢）
   *   没做的右边「前往」：救济、签到当场领（鱼游进上面的余额）；对局获胜 = 关掉弹窗回去开一局；做过的写「已完成」。
   * 领完够了，主键变成「开始」。字尽量少 */
  function shortDialog(o, p) {
    style();
    shortOpen = true;
    return new Promise((resolve) => {
      const mask = document.createElement('div');
      mask.className = 'zmw-short-mask';
      mask.innerHTML = '<div class="zmw-short" role="dialog" aria-modal="true"><svg class="zmw-big" viewBox="3 3 58 58" aria-hidden="true">' + FISH.replace(/^<svg[^>]*>/, '').replace('</svg>', '') + '</svg>' +
        '<h3>' + T('ui.wallet.short', '金币不够了') + '</h3>' +
        '<div class="zmw-row"><span class="zmw-pill" data-bal>' + FISH + '<b>' + fmt(vb()) + '</b></span><i>/</i><span class="zmw-pill is-price">' + FISH + fmt(p) + '</span></div>' +
        '<div class="zmw-acts"></div></div>';
      document.body.appendChild(mask);
      const acts = mask.querySelector('.zmw-acts'), balEl = mask.querySelector('[data-bal]');
      // ?zmpop=b（2026-12-26 弹窗统一外壳）：坡上站一只捧着空碗的贪吃猫，阴天；凑够了天放晴。底下「取消 | 开始」并排
      const PP = root.ZMPop && root.ZMPop.on ? root.ZMPop : null, card = mask.firstChild;
      if (PP && root.ZhamaoArt) PP.dress(card, 'dim', { art: root.ZhamaoArt.roleFace('fat'), w: 214, dy: 12, pop: true });
      /* 左上角的余额提到蒙版上面（2026-12-04 用户：领救济时任务单不要收掉，数字加在左上角余额那里）：
       * 真的那枚在蒙版底下、够不着，照它的位置和样子在蒙版上再摆一枚一样的（主页面那枚 / 牌桌那枚，哪枚露着照哪枚）；鱼游进它、数字在它上面滚。
       * 关窗时它跟着蒙版一起撤，底下真的那枚当场对成同一个数。两枚都没露着（比如联机房间页）就照旧游进弹窗里的余额 */
      const real = [chip, tchip].filter((c) => c && !c.hidden && c.offsetParent !== null)[0] || null;
      let top = null;
      if (real) {
        top = real.cloneNode(true);
        top.removeAttribute('id'); top.setAttribute('aria-hidden', 'true');
        top.querySelectorAll('.zmw-dot,.zmw-cloud').forEach((x) => x.remove());
        top.classList.add('zmw-short-chip'); top.classList.remove('is-back');   // 「登录接着玩」那颗：弹窗里照常写数，领救济时数字在它上面滚
        const place = () => { const r = real.getBoundingClientRect(); if (r.width) top.style.cssText = 'position:fixed;margin:0;left:' + r.left + 'px;top:' + r.top + 'px;height:' + r.height + 'px;box-sizing:border-box;z-index:1;pointer-events:none;transform:none'; };
        place();
        real.style.visibility = 'hidden';   // 底下真的那枚先藏起来（数字变长后上面这枚会比它宽，不藏会露出一圈边和小黄点）
        top.querySelector('b').classList.remove('zmwfx-up', 'zmwfx-down');
        top.querySelector('b').textContent = fmt(vb());
        mask.appendChild(top);
        const onRs = () => { if (top.isConnected) place(); else removeEventListener('resize', onRs); };
        addEventListener('resize', onRs);
      }
      let done = false, got = false, gotFw = false;   // got：这次开着弹窗时领过救济
      const end = (ok) => { if (done) return; done = true; shortOpen = false; shortDraw = null; { const i = listeners.indexOf(follow); if (i >= 0) listeners.splice(i, 1); } mask.remove(); if (real) real.style.visibility = ''; if (chip && state) { shown = vb(); chip.querySelector('b').textContent = fmt(vb()); if (moved()) paintChip(); } if (real && real === tchip && state && !held) setT(vb()); resolve(ok); };
      mask.addEventListener('click', (e) => { if (e.target === mask) end(false); });
      let row = null;   // ?zmpop=b：底下两颗键并排放进这一行
      const btn = (cls, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.addEventListener('click', () => fn(b)); (row || acts).appendChild(b); return b; };
      /* 领（点下去就算领了，不等服务器——2026-11-28 用户：领完要马上变「已领取」、余额马上加、够了马上能开局，服务器在后台补）：
       * 本机先把余额加上、这一行记成领过（mark），按钮当场换成「已领取」，鱼从按钮游进上面的余额；放完就按本机的数重摆（够了 = 「开始」）。
       * 服务器回来：领成了 = 数一样；说「已经够了」（本机记的比服务器少）= 摆服务器的数，也够；说领完了 / 没连上 = 按服务器的摆回去 */
      let busy = 0;
      const claim = (b, amt, req, label) => {
        b.disabled = true;
        busy++;
        const from = vb(), fx = FX(), numEl = balEl.querySelector('b'), topB = top && top.querySelector('b');
        const r0 = req();   // 记进待确认单（余额、「已领取」当场算数），请求同时发出
        // 鱼游进左上角的余额（没有就游进弹窗里的）；弹窗里「余额 / 门票」那枚跟着一起滚，两处始终同一个数
        const anim = fx && fxOn()
          ? fx.gain(FISH, b, top || balEl, from, from + amt, { nums: [numEl, topB], kick: false })   // 加鱼统一一套（walletfx gain）：弹窗里那枚和左上角一起一截截滚
          : Promise.resolve().then(() => { numEl.textContent = fmt(from + amt); if (topB) topB.textContent = fmt(from + amt); });
        const em = document.createElement('em');
        em.textContent = label || T('ui.wallet.claimed', '已领取');
        b.replaceWith(em);   // 鱼从按钮原来的位置游出（gain 起飞时已经量好了位置）；按钮换成「已领取」，压一下弹起来的是它
        if (fx && fxOn()) fx.kick(em);
        let off = false;   // 服务器没按本机记的发
        const r = r0.then((j) => { if (j && j.awarded === 0 && j.reason !== 'enough') off = true; }, () => { off = true; });
        // 门票 / 道具 / 联机准备等这笔落账再发；网断着在重发的话最多等 6 秒（不卡开局，票那边自己也会重试）
        claimP = claimP.then(() => Promise.race([r, new Promise((res) => setTimeout(res, 6000))])).catch(() => null);
        anim.catch(() => null).then(() => { busy--; if (!done) show(); });
        r.then(() => { if (!done && !busy && (off || lag())) show(); });
      };
      const nums = () => [balEl.querySelector('b'), top && top.querySelector('b')].filter(Boolean);
      const settle = (x) => { x.__zmwRoll = {}; x.textContent = fmt(vb()); setTimeout(() => x.classList.remove('zmwfx-up', 'zmwfx-down'), 420); };   // 收掉还在滚的那段也要把绿色撤掉（以前滚完被这里截住，数字一直绿着）
      const show = () => { nums().forEach(settle); draw(); };   // 收掉还在滚的那段，再摆现在的数（录屏：滚到 1,990 被晚到的一帧盖住）
      /* 弹窗开着时余额在别处变了（另一个窗口 / 另一台手机领了、赢了；或者这边领的服务器说「已经够了」没再发）：数和单子一起跟上。
       * 以前标题写「开启新的一局！」、上面的余额还是 0；两个窗口一起领救济，这边停在多出来的 4,000（2026-12-27 刁钻测试第三十七轮） */
      const lag = () => nums().some((x) => x.textContent !== fmt(vb()));
      const follow = () => { if (!done && !busy && lag()) show(); };
      listeners.push(follow);
      function draw() {
        acts.innerHTML = '';
        const rl = state.relief || {};
        const ok = hasFor(p);
        // 2026-12-04 用户：「余额 / 门票」这一对多余——左上角已经有余额，不够的时候那个数字变红就行。左上角没有余额可照（比如联机房间页）才留着这一对
        mask.querySelector('.zmw-row').hidden = ok || !!top;
        if (top) top.querySelector('b').classList.toggle('zmw-low', !ok);
        mask.querySelector('h3').textContent = ok ? T('ui.wallet.enough', '开启新的一局！') : T('ui.wallet.short', '金币不够了');   // 2026-12-04 用户：凑够了标题不收，换成一句提示
        if (PP && card.classList.contains('zmps')) { card.classList.toggle('is-dim', !ok); card.classList.toggle('is-sun', ok); }
        // 2026-12-04 用户：凑够了任务单也留着（领过的那行写「已领取」），下面的「知道了」换成「开始」
        const list = document.createElement('div');
        list.className = 'zmw-tasks';
        acts.appendChild(list);
        const task = (name, isDone, go, label) => {
          const row = document.createElement('p');
          row.innerHTML = '<span>' + name + '</span>';
          if (isDone) row.insertAdjacentHTML('beforeend', '<em>' + (typeof isDone === 'string' ? isDone : T('ui.wallet.done', '已完成')) + '</em>');
          else { const b = document.createElement('button'); b.type = 'button'; b.textContent = label || T('ui.wallet.go', '前往'); b.addEventListener('click', () => go(b)); row.appendChild(b); }
          list.appendChild(row);
        };
        const amt = rl.amount || (rl.first ? 5000 : 2000);   // 后端下发下一次能领多少（2026-11-26 起：第一次亏空 5,000、之后救济 2,000，每天 2 次）
        const CLAIM = T('ui.wallet.claim', '领取');
        // 救济：当场领（2026-11-28 用户：按钮叫「领取」，不叫「前往」）；本机先记一次用掉
        /* 右边写什么（2026-12-04 用户）：还能领、还不够 = 「领取」；这次刚领过、已经够了 = 「已领取」（够了服务器也不再发）；
         * 今天的次数用完了 = 「已领完」（刚领的正好是最后一次、领完还不够，点下去那一下就直接写「已领完」） */
        const CLAIMED = T('ui.wallet.claimed', '已领取'), OUT = T('ui.wallet.reliefOut', '已领完');
        const can = !!(rl.first || rl.left > 0);
        const lastOne = !rl.first && (rl.left | 0) <= 1;
        if (moved()) task(T('ui.wallet.back', '登录接着玩'), false, () => { end(false); if (root.ZhamaoProfile && root.ZhamaoProfile.login) root.ZhamaoProfile.login(); else login(); }, T('ui.wallet.login', '登录'));
        // 没领救济就已经够了（领了首胜、别处赢了钱）：这一行收起来——够了服务器不发，点下去写着「已领取」其实一分没有（2026-12-27 刁钻测试第三十七轮）
        if (got || !ok || !can) task(T('ui.wallet.relief', '领取救济'), got && ok ? CLAIMED : !can ? OUT : false, (b) => { got = true; claim(b, amt, () => claimOp('relief', { n: o.n, mode: o.mode, tier: o.tier }, amt,
          (s) => { const x = s.relief || {}; return { relief: Object.assign({}, x, { first: false, left: x.first ? x.left : Math.max(0, (x.left | 0) - 1), amount: 2000 }) }; }), lastOne && !hasFor(p - amt) ? OUT : CLAIMED); }, CLAIM);
        // 签到：「前往」= 关掉弹窗、整页切到猫咪档案（签到卡在那儿签）——2026-11-28 用户：不要留在对局排行榜里
        task(T('ui.wallet.checkin', '每日签到'), state.ck === today(), () => { end(false); openProfile('sign'); });   // 档案拆页（?zmmn=b）时直接到签到页，不是整份档案（照拱猪刁钻测试第六轮 64 条）
        // 对局获胜：钱不够本来就开不了局，「去赢一局」没意义——只在已经赢过、奖励还没领时出现，当场领（2026-11-28 用户）
        if (state.fw && state.fw.ready) task(T('ui.wallet.win', '对局获胜'), false, (b) => { gotFw = true; claim(b, state.fw.amount || 1000, () => claimFirstWin()); }, CLAIM);
        else if (gotFw) task(T('ui.wallet.win', '对局获胜'), CLAIMED);   // 这次刚领的：这一行留着
        // 任务做完了还没领：同「对局获胜」，有得领才出现（刁钻测试第十四轮：救济、签到都用完时这张单子没一样能点，可任务页里还放着几百金币）
        if (taskReady()) task(T('ui.wallet.task', '今日任务'), false, () => { end(false); openProfile('task'); });
        if (PP && card.classList.contains('zmps')) {
          row = document.createElement('div'); row.className = 'zmps-ra'; acts.appendChild(row);
          if (ok) { btn('is-plain', T('ui.cancel', '取消'), () => end(false)); btn('is-main', o.okLabel || T('ui.start', '开始'), () => end(true)).focus(); }
          else btn('is-plain', T('ui.ok', '知道了'), () => end(false));
          row = null;
        } else if (ok) { const go = btn('is-main', o.okLabel || T('ui.start', '开始'), () => end(true)); go.focus(); btn('is-plain', T('ui.cancel', '取消'), () => end(false)); }
        else btn('is-plain', T('ui.ok', '知道了'), () => end(false));
      }
      draw();
      shortDraw = () => { if (!done && !busy) draw(); };
      refresh().then(() => { if (!done && !busy) show(); });   // 任务单以服务器为准（今天赢过没有、救济还剩几次）
    });
  }
  /* 联机（2026-11-23）：房主点开始、服务器说我不够这局门票 → 同一个弹窗（救济 / 签到），凑够了点主键 resolve true。
   * 门票以服务器给的为准（o.price）；先拉一次余额（本机记的可能是旧的） */
  function topUp(o) {
    if (shortOpen) return Promise.resolve(false);
    return refresh().then(() => {
      if (!state || state.bal == null) return true;
      // 联机：点「准备」时房间服务器按钱包余额判——等领的救济落了账再报（单机的门票请求自己会等）
      return shortDialog(o, o.price != null ? o.price : price(o.tier, o.mode, o.n)).then((ok) => (ok ? claimP.then(() => ok) : ok));
    });
  }
  /* 领今日首胜（2026-11-26：首胜不在结算里发，档案 / 「不够了」弹窗里自己领） */
  /* 2026-11-26 用户：点了领取要当场变「已领」——本机先记成领过（左上角小黄点、档案缓存跟着变），服务器没领成再按服务器的摆回去 */
  function claimFirstWin() {
    const amt = (state && state.fw && state.fw.amount) || 1000;
    return claimOp('firstwin', null, amt, (s) => ({ fw: Object.assign({}, s.fw || {}, { ready: false, done: true }), t: Date.now() }));
  }
  /* 「这步不对」奖励（2026-11-26 用户：点了发送，两秒后数字才莫名其妙加上去）：
   * 本机按服务器同一套规则（每标一步 +100、每天最多 4 步，按手机当地日期）先算这一步给不给；给就在反馈页上冒一颗「+100」胶囊，
   * 鱼当场从它游进左上角、数字滚上去，放完再关页。服务器回来以它为准（顺手校正）；请求失败就按服务器的余额摆回去。
   * 返回动画放完的 Promise（不给鱼就立刻好） */
  const FB_EACH = 100, FB_MAX = 4, FBK = 'zm.wfb.v1';
  function fbUsed() {
    let n = 0;
    try { const o = JSON.parse(ls.get(FBK)); if (o && o.d === today() && (!o.w || o.w === who())) n = o.n | 0; } catch (_) { /* */ }   // w：记在谁名下（一台手机换了人，从 0 算）
    try { const c = JSON.parse(ls.get(PROF)); if (c && c.p && c.who === who() && c.p.fbToday != null && c.t && dayAt(c.t) === today()) n = Math.max(n, c.p.fbToday | 0); } catch (_) { /* */ }
    return n;
  }
  function fbAward(host, before) {
    const used = fbUsed();
    ls.set(FBK, JSON.stringify({ d: today(), n: used + 1, w: who() }));
    const amt = used < FB_MAX && state && state.bal != null ? FB_EACH : 0;
    let anim = Promise.resolve();
    if (amt) {
      style();
      let rw = null;
      if (host) {
        rw = document.createElement('span');
        rw.className = 'zmw-fbrw';
        rw.innerHTML = FISH + '+' + fmt(amt);
        host.insertBefore(rw, before && before.parentNode === host ? before : null);
        if (FX() && !FX().reduce()) rw.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      }
      if (tchip) tchip.classList.add('is-fb');
      // 胶囊亮一下再游（不然一冒出来鱼就飞走，看不清拿了多少）
      anim = tAdd(rw, amt, tGen, rw && FX() && fxOn() ? 320 : 0, true).then(() => {
        if (rw && rw.isConnected) { rw.classList.add('is-spent'); rw.insertAdjacentHTML('afterbegin', TICK); }
        return wait(rw && rw.isConnected && FX() && fxOn() ? 380 : 0);
      }).then(() => { if (tchip) tchip.classList.remove('is-fb'); });
    }
    // 记进待确认单（tAdd 一调用就把左上角的目标数挪到新余额，这里通知别处时左上角不会再滚一遍）；网断了同一个号重发
    claimOp('fb', { steps: 1 }, amt).then((j) => {
      try { const c = JSON.parse(ls.get(PROF)); if (c && c.p && c.who === who()) { c.p.fbToday = Math.min(FB_MAX, used + 1); c.p.fbTotal = (c.p.fbTotal | 0) + 1; if (j && j.bal != null) c.p.bal = j.bal; ls.set(PROF, JSON.stringify(c)); } } catch (_) { /* */ }
    }).catch(() => null);
    return anim;
  }
  function cancelFx() { fxGen++; if (FX()) FX().cancelAll(); }
  /* 内测记账（2026-11-27 用户：内测花的 / 领的小鱼干直接记在服务器真余额上，只记一个余额）：后端 action=beta，只认站长账号，key 幂等。
   * 本机先记上（左上角当场滚、档案第一格跟着变），服务器不认（余额不够 / 网断）就按服务器的数摆回去 */
  function beta(amt, why, key) {
    return claimOp('beta', { amt: Math.round(amt), why: String(why || '').slice(0, 24), key: key || 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) }, amt, null, true);
  }
  // 外观 / 看广告领的：记在服务器（action=look / ad）。本机先摆上，记不上排队重发；服务器明确不给就划掉（调用方摆回去）
  function lookBuy(picks, total) {
    return claimOp('look', { do: 'buy', picks }, -Math.abs(total || 0), (s) => {
      const L = s.look || { own: {}, use: {} }, own = Object.assign({}, L.own), use = Object.assign({}, L.use);
      Object.keys(picks).forEach((c) => { own[c] = (own[c] || []).filter((x) => x !== picks[c]).concat([picks[c]]); use[c] = picks[c]; });
      return { look: { own, use } };
    }, true);
  }
  const lookUse = (picks) => post('look', { do: 'use', picks }, true).catch(() => null);
  const lookAdopt = (own, use) => post('look', { do: 'adopt', own, use }, true);
  function ad(kind, amt) {
    return claimOp('ad', { kind }, amt || 0, (s) => {
      const a = Object.assign({ ck: false, rl: 0, ex: 0, t: {} }, s.adsDay === today() ? s.ads : null);
      if (kind === 'ck') a.ck = true; else if (kind === 'rl') a.rl += 1; else if (kind === 'ex') a.ex += 1; else if (kind.slice(0, 2) === 't:') a.t = Object.assign({}, a.t, { [kind.slice(2)]: 1 });
      return { ads: a, adsDay: today() };
    }, true);
  }
  /* 开局道具 / 每日任务（2026-11-28 用户：对所有玩家开放）：后端 action=item（op buy / back / x2，价钱服务器定）、action=task。
   * amt = 本机估的加减，先摆上去；服务器回来的余额为准（不一样就按服务器的数摆），没记上就摆回去 */
  const itemKey = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function item(op, body, amt) { return optimistic('item', Object.assign({ op }, body || {}), amt || 0); }
  /* 每日任务领奖：领取类（网断自动重发）；这一行当场记成领过 */
  function task(id, amt) {
    return claimOp('task', { id }, amt || 0, (s) => ({ tasks: Object.assign({}, s.tasks, { [id]: Object.assign({}, (s.tasks || {})[id], { got: true }) }), tasksDay: today() }));
  }
  /* 道具 / 内测记账：本机估的加减记成待确认，服务器回了就划掉、按服务器的数摆；没连上也划掉（这几样不自动重发，见第二步） */
  function optimistic(action, body, amt) {
    if (!amt || !state || state.bal == null) return post(action, body);   // 还没拿到余额：不先摆，直接记（服务器回来的余额照样摆上）
    const op = addPend({ d: amt });
    return post(action, body, false, op).catch((e) => { if (dropPend(op)) { emit(true); refresh(); } throw e; });
  }
  function canPay(tier, mode, n) { return !(state && state.bal != null && vb() < price(tier, mode, n)); }
  function mountChip(cover) {
    style();
    if (!cover || chip) return;
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'zmw-chip';
    chip.addEventListener('click', () => { if (!moved()) openProfile(); else if (root.ZhamaoProfile && root.ZhamaoProfile.login) root.ZhamaoProfile.login(); else login(); });
    chip.addEventListener('pointerdown', () => { profile().catch(() => null); });   // 按下就去拿，松手打开时已经在路上
    chip.setAttribute('aria-description', T('ui.wallet.title', '金币'));   // 不写 aria-label：会把里面的数盖掉，用读屏的人听不到还剩多少（2026-12-26 刁钻测试）
    chip.innerHTML = FISH + '<b></b><i class="zmw-dot" hidden></i><i class="zmw-cloud" role="button" aria-label="' + T('ui.wallet.resync', '金币还没同步，点一下再试') + '" hidden></i>';
    chip.hidden = true;
    cover.appendChild(chip);
    const cloud = chip.querySelector('.zmw-cloud');
    cloud.addEventListener('click', cloudTry);
    cloud.addEventListener('pointerdown', (e) => e.stopPropagation());
    setInterval(paintCloud, 2500);
    // 封面一藏起来（开局 / 进联机 / 进教程，不管从哪儿走的）：小鱼干的动画一律当场收掉，不带到下一页
    // 回到主页面（2026-11-26 用户：打完牌回主页面，鱼数突然往上涨）：这局的加减牌桌左上角已经放过了，主页面这个直接摆成现在的数，不再游一遍
    if (root.MutationObserver) new MutationObserver(() => { if (cover.hidden) cancelFx(); else if (chip && state && state.bal != null) { shown = vb(); chip.querySelector('b').textContent = fmt(vb()); } }).observe(cover, { attributes: true, attributeFilter: ['hidden'] });
    coverEl = cover;
    if (!state) { syncing = true; asking = first; askAt = Date.now(); }   // 本机没有这个身份的余额：先显示加载，不摆别人的数
    paintChip();
    listeners.push(paintChip);
    // 档案数据闲下来先拿一份：本机没存过、存的不是今天的、或存了超过一分钟（2026-11-26 用户：进档案要已经是好的）
    // 进游戏（加载条那会儿）：档案存的不是今天（凌晨 4 点换日）/ 超过一分钟 → 直接拉整份档案（里面就有余额），不然只对一下余额
    (profStale() ? profile(true) : post('me', null, true)).then(() => null, (e) => e).then((e) => { if (syncP === first) asked(e); }).then(retryPending).then(dqReplay);
    // 切回来（锁屏 / 切 App 回来）且在主页面：档案旧了再拉一次。不轮询，打牌时不拉
    document.addEventListener('visibilitychange', () => { if (!document.hidden && coverEl && !coverEl.hidden && profStale()) profile(true).catch(() => null); });
    // 登录 / 登出之后：游客小鱼干并进账号（后端做），左上角跟着刷新
    // 换了身份（登录 / 登出 / 换账号）：旧身份那份余额当场收掉、左上角显示加载，等服务器（并完游客钱包）回来再摆——宁可转圈，不摆错的数
    if (auth() && auth().onChange) { let was = who(); auth().onChange(() => { const now = who(); if (now !== was) { was = now; switched(); } }); }
    // 老链接 /toolbox/puffcat/me/ 会跳到 ?me=1：进来直接打开档案（用 replaceState 去掉参数，不留历史）
    if (/[?&]me=1\b/.test(location.search)) {
      try { const u = new URL(location.href); u.searchParams.delete('me'); history.replaceState(history.state, '', u.toString()); } catch (_) { /* */ }
      setTimeout(openProfile, 600);
    }
  }
  /* 猫咪档案的数据（2026-11-23 用户：点开档案要等两秒）：
   *  ① 每次拿到都存一份在本机（按是谁存：换了账号 / 游客不混用），下次一点开先摆上次的，服务器回来再换成新的；
   *  ② 手指一按下左上角小鱼干就先去拿（松手时请求已经在路上了）；1.5 秒内的重复请求共用同一个；
   *  ③ 本机还没存过（第一次玩）：主页面摆好后闲下来先拿一份 */
  const PROF = 'zm.wprof.v1';
  let profP = null, profAt = 0, profBusy = 0, settledAt = 0;
  function profile(fresh) {
    if (!fresh && profP && Date.now() - profAt < 1500) return profP;
    profAt = Date.now();
    const me = who();
    profBusy++;
    // 回来的这份比手里的钱包还旧（它出发以后又领了东西）：不存、不给档案，重拉一份
    const pull = (left) => post('profile', null, true).then((p) => {
      if (left > 0 && p && p.rev != null && base && base.who === me && base.rev != null && p.rev < base.rev) return pull(left - 1);
      try { ls.set(PROF, JSON.stringify({ who: me, t: Date.now(), p })); } catch (_) { /* 存不下就算了 */ }
      return p;
    });
    profP = pull(2);
    profP.catch(() => { profP = null; }).then(() => { profBusy--; });
    return profP;
  }
  const prevDay = (day) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() - 1); return ymd(d); };
  function profStale() {
    try { const c = JSON.parse(ls.get(PROF)); return !c || !c.p || c.who !== who() || !c.t || dayAt(c.t) !== today() || Date.now() - c.t > 60e3; } catch (_) { return true; }
  }
  /* 存的那份是昨天（或更早）拿的（2026-11-26 用户：新的一天进档案，签到要两三秒才能点）：
   * 按服务器同一套规则在本机先翻到今天——昨天签过连签接着算、断了归零；今日首胜「已领」清掉（待领的那份还在）。
   * 左上角那份（state）比存档新时，以它为准：今天已经签过 / 首胜刚领过 */
  /* 回主页面时档案还没更新完（2026-11-26 用户：排行榜那会儿来不及的话，回主页面跑一条和开场一样的进度条，后台拉完才跑满）：
   * 档案正在拉 / 存的是这局结算之前的 / 不是今天的 → 返回「拉完」的 Promise（最多等 5 秒）；已经是新的 → null（不跑进度条） */
  function profileWait() {
    let c = null;
    try { c = JSON.parse(ls.get(PROF)); } catch (_) { /* */ }
    const old = !c || !c.p || c.who !== who() || !c.t || dayAt(c.t) !== today() || c.t < settledAt;
    if (!profBusy && !old) return null;
    const p = profBusy && profP ? profP : profile(true);
    return Promise.race([p.catch(() => null), new Promise((r) => setTimeout(r, 5000))]);
  }
  function rollDay(p, t) {
    const now = today(), then = t ? dayAt(t) : now;
    if (then < now) {
      if (p.checkin) {
        const keep = p.checkin.today && then === prevDay(now), streak = keep ? p.checkin.streak : 0, cyc = p.checkin.cycle || [];
        p.checkin = Object.assign({}, p.checkin, { today: false, streak, next: cyc.length ? cyc[p.checkin.ladder ? Math.min(streak, cyc.length - 1) : streak % cyc.length] : p.checkin.next });   // ladder：2026-12-26 签到爬坡，第 8 天起不回落
      }
      if (p.firstWin) p.firstWin = Object.assign({}, p.firstWin, { done: false });
      p.winToday = false;
      p.today = now;
    }
    if (state && p.checkin && state.ck === now && !p.checkin.today) { p.checkin = Object.assign({}, p.checkin, { today: true, streak: p.checkin.streak + 1 }); p.ckDays = (p.ckDays || []).concat(now); }
    if (state && state.fw && state.t && state.t > (t || 0) && dayAt(state.t) === now) p.firstWin = Object.assign({}, p.firstWin || {}, state.fw);
    return p;
  }
  function profileCached() {
    try {
      const c = JSON.parse(ls.get(PROF));
      if (!c || !c.p || c.who !== who()) return null;
      if (state && state.bal != null) c.p.bal = state.bal;   // 余额以左上角为准（存档之后可能又打了几局）
      return rollDay(c.p, c.t);
    } catch (_) { return null; }
  }
  const first = Promise.resolve();
  let syncP = first;
  function switched() {
    base = null; pend.length = 0; tkOp = null; shown = null; profP = null; syncing = true;
    ls.set(CACHE, 'null');
    emit();
    askN = 0;
    const p = syncP = post('me', null, true).then(() => null, (e) => e).then((e) => { if (syncP === p) asked(e); });
    asking = p; askAt = Date.now();
    return p;
  }
  /* 手里还没有这个人的余额（刚登录 / 换账号 / 第一次打开），偏偏那一下没连上：以前只问一次，左上角的余额就此不见、名字也还是上一个人的，要刷新才回来（2026-12-26 刁钻测试第十七轮）。
   * 隔一会儿自己再问，左上角一直显示加载；连上网、切回来、碰一下屏幕马上再问。服务器明确不给的（4xx）不再问，照旧藏起来 */
  let askT = 0, askN = 0, asking = null, askAt = 0;   // asking：正替谁在问；问了 15 秒还没回音就当断了，可以再问
  const bare = () => !(base && base.who === who());
  function asked(e) {
    clearTimeout(askT); asking = null;
    if (bare() && netErr(e)) { askT = setTimeout(askNow, RETRY[Math.min(askN++, RETRY.length - 1)]); return; }
    askN = 0;
    if (syncing) { syncing = false; paintChip(); }
  }
  function askNow() {
    if (!syncing || !bare() || document.hidden || (asking === syncP && Date.now() - askAt < 15e3)) return;
    const p = asking = syncP; askAt = Date.now();
    post('me', null, true).then(() => null, (e) => e).then((e) => { if (syncP === p) asked(e); });
  }
  root.addEventListener('online', askNow);
  document.addEventListener('visibilitychange', askNow);
  /* 档案等这个：刚登录时先让「并游客钱包」那次请求回来，再拉档案（不然档案会先摆一份还没并的） */
  const synced = () => syncP;
  function openProfile(v) { if (root.ZhamaoProfile) root.ZhamaoProfile.open(v); }
  function login() { if (auth() && auth().openLogin) auth().openLogin(); else openProfile(); }
  /* 和服务器对一下余额（不是进账）：回来的数直接摆，左上角不游鱼、不滚 */
  function refresh() {
    return post('me', null, true).catch(() => null);
  }
  /* 打开单机设置单时（2026-11-27 用户：钱不够不能开，但检查不能拖慢开局）：服务器一分钟没说过话就先对一下余额——
   * 一来「开始」时本机拿来判够不够的余额是新的；二来服务器（fly 闲置会睡，第一次叫醒要好几秒）趁玩家挑人数时就醒了，点「开始」那张门票一下就回 */
  function warm() { if (Date.now() - lastOk > 60e3) refresh().then(retryPending); }
  // 切回前台：服务器 15 秒没说过话就对一次数（别的设备 / 联机房间那边动过钱）
  document.addEventListener('visibilitychange', () => { if (!document.hidden && base && Date.now() - lastOk > 15e3) refresh(); });
  // 一直开着、看得见的窗口（电脑 / 平板）没有「切回来」这一下：人拿手机打了几盘再回来，点回窗口、动鼠标、碰屏幕也算回来——
  // 停在主页面、服务器一分钟没说过话就对一次数（照拱猪刁钻测试第十二轮；打着牌不问）
  let pokeAt = 0;
  const poke = () => { if (syncing && bare() && Date.now() - pokeAt > 3e3) { pokeAt = Date.now(); askNow(); return; } if (!document.hidden && base && coverEl && !coverEl.hidden && Date.now() - lastOk > 60e3 && Date.now() - pokeAt > 60e3) { pokeAt = Date.now(); refresh(); } };
  root.addEventListener('focus', poke);
  ['pointerdown', 'pointermove', 'keydown'].forEach((t) => document.addEventListener(t, poke, { passive: true, capture: true }));

  // ── 单机设置单：「开始」键上标这局门票 ──
  function priceTag(btn, tier, mode, n) {
    if (!btn) return;
    style();
    let tag = btn.querySelector('.zmw-cost');
    if (!tag) { tag = document.createElement('span'); tag.className = 'zmw-cost'; btn.appendChild(tag); }
    tag.innerHTML = FISH + price(tier, mode, n);
  }

  /* 会扣小鱼干的按钮一律带价格（2026-11-24 用户：教程进局、结算页「再来一局」、联机「下一局」都看不出要花鱼）：
   * 按钮文字后面挂一颗「鱼 + 门票」的小标签 */
  const tagHtml = (p) => '<span class="zmw-tag">' + FISH + fmt(p) + '</span>';
  function costTag(btn, p) {
    if (!btn || p == null) return;
    style();
    const old = btn.querySelector('.zmw-tag'); if (old) old.remove();
    btn.insertAdjacentHTML('beforeend', tagHtml(p));
    btn.setAttribute('aria-label', btn.textContent.replace(/[\d,]+$/, '').trim() + '，门票 ' + p + ' 金币');
  }

  // ── 没结算成的单机局（网断了）：存在本机，下次打开游戏补上 ──
  const PEND = 'zm.wallet.pending';
  const pendList = () => { try { return objs(JSON.parse(ls.get(PEND))); } catch (_) { return []; } };
  const pkey = (x) => x.tid || (x.need && x.need.gid) || '';
  /* 每一笔记着是谁打的（who），只有他登录着才补。以前不分人：老张断网打完一局就关了，在「拱猪」里换成小李再打开——
   * 票扣过的那局服务器说「不是你的票」，老张的结算就没了；票没扣上的那局，门票和输赢全记到小李头上（2026-12-26 刁钻测试第十五轮）。
   * 当游客打的，登录后就是这个账号的（服务器会把游客钱包并过来）；没记 who 的是旧版本留下的，照旧 */
  const anon = () => guestOf(ls.get('gs.did.anon.v1') || '');
  const myPend = (x) => !x.who || x.who === who() || (loggedIn() && x.who === 'd:' + anon());
  const pendAll = (l) => ls.set(PEND, JSON.stringify(l));
  const PEND_KEEP = 60, PEND_MS = 60 * 864e5;   // 原来只留 10 局、11 小时：飞机上断网连打十几局、或者第二天才回来，前面的就不算了（2026-12-26 刁钻测试第十八轮）。服务器的票留 7 天
  // 我自己的不看日期，过没过期由服务器说：手机没电重开、钟慢了几天时打的，对准以后这局不能作废（第十九轮）。60 天只用来清别人留在这台手机上的
  function keepPending(body) { const l = pendList().filter((x) => pkey(x) !== pkey(body)); l.push(Object.assign({ t: Date.now(), who: who() }, body)); pendAll(l.slice(-PEND_KEEP)); }
  const unkeep = (key) => pendAll(pendList().filter((x) => pkey(x) !== key));
  // 这一页自己正在结的那几局（票号 / 局号）：补结算先别碰，等它自己有了结果再说
  const stLive = new Set();
  const stDone = new Map();   // 补结算结上了的局 → 服务器给的结果：这局还开着（我先出局、机器猫还在打）的话，排行榜出来时直接用，别再估一遍
  function dropPending(key) {
    unkeep(key);
    const sp = stPend.get(key);   // 补结算成了 / 作废了：估的那一笔划掉，按服务器的数摆
    if (sp) { stPend.delete(key); if (dropPend(sp)) emit(true); }
  }
  /* 补结算。门票一直没扣上（整局都连不上服务器）的那种（need）：先扣票（同一个局号，服务器认得、不会扣两次），再结算——
   * 开了的局一定扣票、一定兑现（2026-11-27 用户）。服务器说余额不够扣票：这局作废（不扣也不发） */
  // 服务器说「这局结得太快，过 wait 毫秒再来」（429 too_fast，票还在）：到点自己再补
  let waitT = 0;
  function waitRetry(e) { const w = e && e.status === 429 && ((e.body && Number(e.body.wait)) || 30e3); if (!w || waitT) return; waitT = setTimeout(() => { waitT = 0; retryPending(); }, Math.min(90000, w + 800)); }
  /* 结算发出去、回音没收到（多半服务器已经发了奖）：过几秒自己再问，不干等切回前台 / 下次打开。
   * 以前这段时间里一对数，左上角会把这局的奖励算两遍，等补上结算又莫名少一截（2026-12-26 刁钻测试）。票号认得出，问几次都只发一次 */
  const SOON = [2500, 6000, 15000, 30000, 60000];
  let soonT = 0, soonI = 0;
  function soonRetry() { if (soonT || soonI >= SOON.length) return; soonT = setTimeout(() => { soonT = 0; retryPending(); }, SOON[soonI++]); }
  /* 服务器说这局是另一个账号的（423）：写上是谁的留着，等他登录回来再补，左上角也别把他的奖励算给现在这个人。
   * 旧版网页记的单子没写是谁的：老张断网打完，更新后小李先登录，这局就当场作废了（2026-12-27 刁钻测试第二十四轮） */
  function notMine(key, e) {
    const w = e.body && e.body.who, l = pendList(), x = l.find((y) => pkey(y) === key);
    if (!w || !x) return dropPending(key);
    x.who = w; delete x.need; pendAll(l);
    const sp = stPend.get(key); if (sp) { stPend.delete(key); if (dropPend(sp)) emit(true); }
  }
  function retryPending() {
    lastRetry = Date.now();
    const all = pendList().filter((x) => myPend(x) || Date.now() - (x.t || 0) < PEND_MS), l = all.filter((x) => myPend(x) && !stLive.has(pkey(x)));
    pendAll(all);
    // 刷新过：没结成的那几局本机估的数补回待确认单（不然补结算之前余额显示的是打之前的数）
    if (state && state.bal != null) { let ch = false; l.forEach((x) => { const key = pkey(x); if (key && x.d && !stPend.has(key)) { stPend.set(key, addPend({ d: x.d, tk: x.tk }, true)); ch = true; } }); if (ch) emit(true); }   // 当场摆上：以前只改了数、没重画，断网打赢再刷新，左上角倒回打之前（2026-12-26 刁钻测试第十八轮）
    l.reduce((p, x) => p.then(() => {
      const b = Object.assign({}, x); let key = pkey(x);
      delete b.t; delete b.need; delete b.d; delete b.tk; delete b.who;
      const tk = x.need && !x.tid ? post('ticket', x.need, true).then((r) => {
        if (!r.tid) { dropPending(key); return false; }
        b.tid = r.tid;
        // 票（连道具）这下扣上了、服务器的数里已经有：本机估的那一笔里把这部分拿掉，别算两遍
        const paid = r.again ? 0 : (r.price || 0) + (r.items || 0), sp = stPend.get(key);
        if (sp && paid) { sp.d += paid; sp.tk = 0; emit(true); }
        // 票有了：待补单上记着票号、是谁的。刚登录补上了票（记在账号上），还没结就退出了——不改的话，再拿局号以游客身份去要，游客钱包已经并走、没钱，这局就作废了（2026-12-26 刁钻测试第十八轮）
        const l2 = pendList(), y = l2.find((z) => pkey(z) === key);
        if (y) { y.tid = r.tid; y.who = who(); y.d = (Number(y.d) || 0) + paid; delete y.tk; delete y.need; pendAll(l2); }
        if (sp) { stPend.delete(key); stPend.set(r.tid, sp); }
        key = r.tid;
        return true;
      }) : Promise.resolve(true);
      return tk.then((ok) => (ok ? post('settle', b, true, stPend.get(key)).then((r) => { soonI = 0; stDone.set(key, r); if (x.need) stDone.set(x.need.gid, r); dropPending(key); }) : null)).catch((e) => { if (e.status === 423) notMine(key, e); else if (e.status === 409 || e.status === 403 || e.status === 422) dropPending(key); else { waitRetry(e); if (netErr(e) && e.status !== 429) soonRetry(); } });
    }), Promise.resolve());
  }

  // ── 单机：开局领票、记我的步数、结算 ──
  const pending = new WeakMap();
  const stPend = new Map();   // 票号 / 局号 → 这局结算估的那一笔待确认
  function start(game, tier) {
    if (!game || game.tutorial || game.online) return;
    const st = game.state, mode = R.normalizeRules(st.rules).mode;
    // gid = 这局的局号：服务器按它认票，同一局重发几次也只扣一张（2026-11-27）
    const gid = String((game.hl && game.hl.id) || 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 32);
    const wt = game.wt = { n: st.n, mode, tier, all: 0, auto: 0, gid, who: who() };   // who：这局是谁开的。账号开的局只有他自己能接着打（zhamao.js loadSaved）
    // 这局挑的开局道具（内测 onDeal 刚报上来的）跟门票合成一笔发：不够就一分不扣，够就一起扣上（2026-11-28 一致性第二步）
    const its = startIts; startIts = [];
    if (its.length) {
      wt.items = its.map((x) => ({ it: x.it, key: x.key, p: x.p }));
      Object.defineProperty(wt, 'itp', { value: its.map((x) => x.op).filter(Boolean), configurable: true, writable: true });   // 本机先扣的那几笔（不进存档）
    }
    return askTicket(game, wt);   // 返回：票回来后让牌桌再存一次档（门票号要跟着存档走）
  }
  /* 要门票（2026-11-27 用户：钱不够不能开、开了一定扣上票；但不能为了等票卡住开局）：
   * 开局不等它（发牌 / 抽角色本来就要几秒），后台要；服务器说余额不够 → 牌桌那边收掉这局、回主页面（onNoScore 看 wt.short）；
   * 连不上 / 服务器出错 → 隔 2、5、10、20 秒再要（同一个局号，不会扣两张）；一直要不到 → 记 need，结算时连票带结算排队，下次连上先扣票再结算 */
  const TK_GAP = [2000, 5000, 10000, 20000];
  let startIts = [];
  /* 开局道具（zhamao-beta.js onDeal）：不单独发请求了，记在这儿，start() 时跟门票一笔发。本机先扣（待确认），票的回应一到就划掉 */
  function startItem(it, key, p) {
    p = Math.max(0, Number(p) || 0);
    startIts.push({ it, key, p, op: p && state && state.bal != null ? addPend({ d: -p }, true) : null });
    emit(false, true);
  }
  // 门票 / 道具本机先扣着、服务器还没认的那几笔
  const tkD = (wt) => (wt.tkp && pend.indexOf(wt.tkp) >= 0 ? wt.tkp.d : 0) + (wt.itp || []).reduce((a, op) => a + (pend.indexOf(op) >= 0 ? op.d : 0), 0);
  const dropItp = (wt) => { let ch = false; (wt.itp || []).forEach((op) => { if (dropPend(op)) ch = true; }); wt.itp = []; return ch; };
  const tkBody = (wt) => Object.assign({ n: wt.n, mode: wt.mode, tier: wt.tier, gid: wt.gid }, wt.items && wt.items.length ? { items: wt.items.map((x) => ({ it: x.it, key: x.key })) } : {});
  function askTicket(game, wt, i) {
    i = i || 0;
    if (!i && !wt.tkp) Object.defineProperty(wt, 'tkp', { value: tkTake(), configurable: true, writable: true });   // 不进存档
    const p = post('ticket', tkBody(wt), false, wt.tkp).then((r) => {
      if (dropItp(wt)) emit(true);   // 服务器回了：道具那几笔按服务器的数算
      if (wt.tid) return null;
      if (r.tid) {
        wt.tid = r.tid; wt.price = r.price; wt.bal0 = r.bal; wt.itc = r.again ? null : r.items; wt.need = false;
        // 老后端不认 items（回应里没有 v）：照以前一件一件买
        if (wt.items && wt.items.length && r.v == null) wt.items.forEach((x) => { post('item', { op: 'buy', it: x.it, key: x.key, src: 'solo' }).catch(() => {}); });
        return null;
      }
      wt.short = true; noScore(game);
      return null;
    }, (e) => {
      if (wt.tid || wt.short) return null;
      if (e && (e.gone || (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429))) { wt.off = true; const a = dropPend(wt.tkp), b = dropItp(wt); if (a || b) emit(true); noScore(game); return null; }   // 服务器不认（登录失效之类）：这局不计
      wt.need = true;
      if (i >= TK_GAP.length || game.wt !== wt || wt.done) return null;
      return new Promise((r) => setTimeout(r, TK_GAP[i])).then(() => (game.wt === wt && !wt.tid && !wt.short ? askTicket(game, wt, i + 1) : null));
    });
    if (!i) Object.defineProperty(wt, 'tp', { value: p, configurable: true, writable: true });   // 结算时还没回来就等它（不进存档）
    return p;
  }
  // 接着打上一局：存档里这局还没拿到票（开局时没连上）→ 接着要
  function resume(game) {
    const wt = game && game.wt;
    if (!(wt && !wt.tid && !wt.short && !wt.off && wt.gid)) return;
    // 刷新过：本机先扣的那一笔（门票 + 道具）没了，补回来——不然左上角弹回开局前的数，票扣上时又悄悄掉下去
    if (!wt.tkp && state && state.bal != null) {
      const d0 = price(wt.tier, wt.mode, wt.n) + (wt.items || []).reduce((a, x) => a + (Number(x.p) || 0), 0);
      Object.defineProperty(wt, 'tkp', { value: addPend({ d: -d0 }, true), configurable: true, writable: true });
      emit(false, true);
    }
    askTicket(game, wt);
  }
  /* 服务器没发票（余额对不上 / 连不上）：这局照样能打，但不计小鱼干——说一声，不再悄悄白玩（2026-11-24） */
  function noScore(game) {
    if (game && game.wt) game.wt.noScore = true;
    if (typeof api.onNoScore === 'function') { try { api.onNoScore(game); } catch (_) { /* */ } }
  }
  function act(game, seat, d, byAuto) {
    const wt = game && game.wt;
    if (!wt || seat !== 0 || game.pov || !d || d.type === 'pass') return;
    wt.all += 1;
    if (byAuto) wt.auto += 1;
    else if (d.type === 'insert') wt.df = (wt.df || 0) + 1;   // 今日任务「成就」（2026-12-15）：自己拆了几只炸弹猫、打了几张作废，结算时报给服务器
    else if (d.type === 'nope') wt.np = (wt.np || 0) + 1;
  }
  const meOf = (game) => (game.pov ? (game.state.n - game.pov) % game.state.n : 0);
  /* 名次一定下来就先在本机记一笔「没结成的局」，再去演动画、发结算（zhamao.js save() 里叫）。2026-12-26 刁钻测试第十八轮：
   * 以前要等结算请求失败了才记——最后一下的动画还在演、或者网慢结算卡在路上，这时关了网页 / 微信把它杀了：门票扣了，赢的奖励没了，也没处补。
   * 记上以后，下次打开自己补；票号认得，结过的不会再发一次 */
  function book(game) {
    const wt = game && game.wt;
    if (!wt || game.tutorial || game.online || wt.done || wt.bk || (!wt.tid && (wt.short || wt.off || !wt.gid))) return;
    const body = resultOf(game);
    if (!body) return;
    wt.bk = 1;
    const d = state && state.bal != null ? estOf(game, body).pay : 0;
    stLive.add(wt.tid || wt.gid);
    keepPending(Object.assign({ d: wt.tid ? d : d + tkD(wt) }, body, wt.tid ? { tid: wt.tid } : { need: tkBody(wt), tk: tkD(wt) }));
  }
  // 我这局的名次（还定不下来 → null）：结算请求就带这些
  function resultOf(game) {
    const wt = game.wt;
    const s = game.state, n = s.n, me = meOf(game);
    let body;
    if (R.isTeam && R.isTeam(s)) {
      if (s.phase !== 'over') return null;
      const mine = R.teamOf(s, me), seats = Array.from({ length: n }, (_, k) => k);
      // 队伍名次：赢的队第 1，输的队按「全队最后一人出局得越晚越靠前」（同排行榜 teamRankHtml）；个人名次：活着 = 1，否则 n − 第几个出局
      const lastOut = (t) => Math.max(...seats.filter((k) => R.teamOf(s, k) === t).map((k) => s.outOrder.indexOf(k)));
      const losers = [...new Set(seats.map((k) => R.teamOf(s, k)))].filter((t) => t !== s.winnerTeam).sort((a, b) => lastOut(b) - lastOut(a));
      const ko = s.outOrder.indexOf(me);
      body = { team: true, won: mine === s.winnerTeam, winners: seats.filter((k) => R.teamOf(s, k) === s.winnerTeam).length,
        trank: mine === s.winnerTeam ? 1 : losers.indexOf(mine) + 2, surv: seats.filter((k) => R.teamOf(s, k) === s.winnerTeam && s.alive[k]).length,
        prank: s.alive[me] || ko < 0 ? 1 : n - ko };
    } else {
      let rank = 0;
      if (s.phase === 'over' && s.winner === me) rank = 1;
      else if (!s.alive[me]) { const k = s.outOrder.indexOf(me); if (k >= 0) rank = n - k; }
      if (!rank) return null;
      body = { rank };
    }
    body.autoShare = wt.all ? wt.auto / wt.all : 0;
    if (wt.df) body.df = Math.min(9, wt.df);
    if (wt.np) body.np = Math.min(9, wt.np);
    return body;
  }
  /* 这局结算本机估的那一笔，已经算进余额里了没有。我先出局时就结过一次，机器猫打完、排行榜出来还会再叫一次 settle：网断着的话不能再估一笔叠上去
   *（2026-12-27 刁钻测试：断网打一局、第三名出局，左上角扣了两次） */
  const spOf = (wt) => [wt.sp, stPend.get(wt.tid), stPend.get(wt.gid)].find((op) => op && pend.indexOf(op) >= 0) || null;
  function estOf(game, body) {
    const wt = game.wt, n = game.state.n;
    // 当场估好（同服务器的算法）：结算页一出来就有数，服务器回来再对一下（首胜奖励只有服务器知道）
    const pay0 = payout({ tier: wt.tier, mode: wt.mode, n, rank: body.rank, team: body.team ? body : null, autoShare: body.autoShare });
    const floor = body.team ? (teamParts(n, body).floor ? body.prank : 0) : 0;   // 这局按个人名次保底结算：结算页说一句
    const known = wt.bal0 != null || !!(state && state.bal != null);   // 余额一直没拉到：不知道封不封顶，照价目表写（以前当成 0，赢了只写 +200，2026-12-26 刁钻测试第十八轮）
    // 结算前手里有多少：照现在的余额，不照刚买完票时的——打到一半回主页面签到、领任务，再接着打完，左上角会先少掉刚领的（2026-12-27 刁钻测试）
    const old = spOf(wt), b0 = state && state.bal != null ? state.bal - (old ? old.d - (old.tk || 0) : 0) : known ? wt.bal0 : 0;
    const pr = wt.price != null ? wt.price : price(wt.tier, wt.mode, n);   // 票还没回来：按价目表
    let pay = pay0;
    // 买票前的余额（开局道具也是那时候一起扣的，要加回来：以前漏了，带着道具、余额一万出头时先写扣一半，服务器回来又变成全扣）
    const pre = (wt.bal0 != null ? wt.bal0 : b0) + pr + (wt.itc != null ? wt.itc : (wt.items || []).reduce((a, x) => a + (Number(x.p) || 0), 0));
    if (!known) { /* 照 pay0 */ }
    else if (pay > 0 && !body.team && pre < gate(wt.tier, wt.mode, n)) pay = Math.min(pay, pre);   // 坐不起这桌才封顶（2026-12-05；单机本来就开不了，防老票）
    else if (pay < 0) { if (pre < LOW_BAL) pay = -nice(-pay / 2); pay = -Math.min(-pay, Math.max(0, b0)); }   // 买票前不到 1 万扣一半；扣到 0 为止
    return { delta: pay - pr, pay, price: pr, firstWin: 0, bal: b0 + pay, est: true, auto: body.autoShare, floor };
  }
  const doneOf = (wt, r, body) => ({ delta: r.delta, pay: r.pay, price: wt.price, firstWin: r.firstWin || 0, badges: Array.isArray(r.badges) ? r.badges : [], bal: r.bal, auto: body.autoShare, floor: body.team && teamParts(wt.n, body).floor ? body.prank : 0, x2: r.x2 });
  /* 结算页开头左上角摆多少：现在的余额，减掉这局已经算进去的（名次给的、加倍那份、新勋章的奖励），后面再一笔一笔加回来 */
  function baseOf(wt) {
    if (!state || state.bal == null) return wt.bal0;
    const r = wt.done, op = spOf(wt);
    return state.bal - (r ? (r.pay || 0) + (r.x2 || 0) + (r.badges || []).reduce((a, id) => a + ((BMETA(id) || {}).reward || 0), 0) : op ? op.d - (op.tk || 0) : 0);
  }
  /* 我的名次定下来了就结算（重复调用拿到同一个结果）；还定不下来 / 没票 → null */
  function settle(game) {
    if (!game || game.tutorial || game.online || !game.wt) return null;
    if (pending.has(game)) return pending.get(game);
    const wt = game.wt;
    if (wt.done) return Promise.resolve(wt.done);
    if (!wt.tid && (wt.short || wt.off || !wt.gid)) return null;
    const body = resultOf(game);
    if (!body) return null;
    book(game);
    wt.rank = body.team ? (body.won ? 1 : body.trank) : body.rank;   // 结算页那一行写「第 N 名」
    const got = stDone.get(wt.tid) || stDone.get(wt.gid);
    if (got) { wt.done = doneOf(wt, got, body); return Promise.resolve(wt.done); }
    const old = spOf(wt);
    if (!old || !wt.est) wt.est = estOf(game, body);
    holdT();   // 牌桌左上角先停在结算前的数：等结算页一笔一笔游进去（服务器回来的余额不能先跳上去）
    // 本机先记上（待确认；「再来一局」够不够按这个算）：结算的回应一到就划掉、按服务器的数摆；网断了留着，补结算成了再划
    const sp = old || (state && state.bal != null ? addPend({ d: wt.est.pay }, true) : null);
    Object.defineProperty(wt, 'sp', { value: sp, configurable: true, writable: true });   // 不进存档
    if (sp) stPend.set(wt.tid || wt.gid, sp);
    // 这局连票都没扣上就打完了：门票 / 道具 / 结算三样本机先记的并成一笔，跟着「没结成的局」走（刷新后也按这个数摆）
    const pendD = () => (sp ? sp.d : 0) + tkD(wt);
    const mergeTk = () => { const t = tkD(wt); sp.d += t; sp.tk = (sp.tk || 0) + t; dropPend(wt.tkp); dropItp(wt); return sp; };   // tk = 里面门票 / 道具占多少
    const spDone = () => { if (sp) { stPend.delete(wt.tid); stPend.delete(wt.gid); if (dropPend(sp)) emit(true); } };
    // 票还在路上（服务器刚醒 / 网慢）：等它回来再结算；一直没要到 → 连票带结算排队（need），下次连上先扣票再结算
    const p = (wt.tid ? Promise.resolve() : wt.tp || Promise.resolve()).then(() => {
      stLive.delete(wt.gid);
      if (!wt.tid) {
        if (wt.need && !wt.short && !wt.off) { keepPending(Object.assign({ need: tkBody(wt), d: pendD(), tk: (sp && sp.tk || 0) + tkD(wt) }, body)); if (sp) stPend.set(wt.gid, mergeTk()); }
        else unkeep(wt.gid);   // 这局不算（余额不够 / 服务器不认）：先记下的那一笔拿掉
        pending.delete(game);
        return null;
      }
      body.tid = wt.tid;
      if (sp) stPend.set(wt.tid, sp);
      stLive.add(wt.tid); unkeep(wt.gid);
      keepPending(Object.assign({ d: sp ? sp.d : 0 }, body));   // 先记下再发：发出去以后网页随时可能被关掉
      const live = () => stLive.delete(wt.tid);
      return post('settle', body, true, sp).then((r) => { live(); wt.done = doneOf(wt, r, body); dropPending(wt.tid); return wt.done; })
        .catch((e) => {
          live();
          if (e.status === 423) { wt.done = { gone: true }; notMine(wt.tid, e); spDone(); return null; }
          if (e.status === 409 || e.status === 403 || e.gone) { wt.done = { gone: true }; dropPending(wt.tid); spDone(); return null; }
          waitRetry(e);
          // 网断了 / 服务器没回：上面记着呢，过一会儿 / 下次打开游戏再补结算（票在服务器上留 7 天）
          if (netErr(e) && e.status !== 429) { soonI = 0; soonRetry(); }
          pending.delete(game);
          return null;
        });
    });
    pending.set(game, p);
    return p;
  }

  // ── 结算页 ──
  function slot() { style(); return '<div class="zmw-res" data-zmw-res><span class="zmw-wait"></span></div>'; }
  /* 托管替我走的比例：超过三成奖励减半、超过七成不发奖（规则同后端 AUTO_HALF / AUTO_ZERO）——2026-11-24 实测：托管拿第 1 却 −1,000，没一个字说明 */
  /* 2026-11-26 用户：底下不要文字说明，名次右上角挂一个小机器人标就够；点它才冒一句（不点完全没字） */
  const BOT_IC = window.ZMIC ? window.ZMIC.bare('bot') : '';   // 图标表 zhamao-icons.js
  function autoBadge(a) {
    a = Number(a) || 0;
    if (a <= 0.3) return '';
    const tip = a > 0.7 ? T('ui.wallet.autoZeroTip', '托管超过七成：赢的不发') : T('ui.wallet.autoHalfTip', '托管超过三成：赢的减半');
    return '<button type="button" class="zmw-bot" aria-label="' + tip + '">' + BOT_IC + '<em>' + tip + '</em></button>';
  }
  /* 组队输了、但个人撑到很后面：按个人名次保底（2026-11-26 方案乙）——说一句，不然看不懂为什么输了还没怎么扣 */
  function floorNote(k) { return k ? '<span class="zmw-note">' + T('ui.wallet.teamFloor', '你个人第 {k} 名，按个人名次保底结算', { k }) + '</span>' : ''; }
  /* ── 结算页（2026-11-26 用户：小鱼干后面一颗星 +1000 看不懂；勋章的 1 万悄悄进了余额；结算尽量少字）──
   * 结算窗只算这一局：底下一行「第 N 名  🐟 +奖励」——名次直接给的奖励（门票开局时已经从左上角扣过，这里不提、不算净赚）。
   * 余额看牌桌左上角常驻的小鱼干：奖励从这一行游进去、那边数字滚上去。
   * 今日首胜不在这里（去档案领）。排行榜一出来就放这局的奖励；新拿到的勋章（服务器回来才知道）等奖励放完再整页弹出（badgeShow，奖励当场游进左上角），点任意处回到排行榜 */
  const TICK = window.ZMIC ? window.ZMIC.tick('#3f7a52', 3, 'zmw-tick') : '';
  // 勋章名字 / 奖励 / 图：zhamao-medals.js（8 个系列 × 铜银金，同后端 lib/zhamao-econ.js BADGES）
  const MD = () => root.ZhamaoMedals || null;
  const BMETA = (id) => (MD() ? MD().meta(id) : null);
  const PF = () => root.ZhamaoProfile || null;
  const bSvg = (id) => (MD() ? MD().of(id) : '');
  const wait = (ms) => new Promise((r) => setTimeout(r, FX() && FX().reduce() ? 0 : ms));
  function payOf(r) { return r.pay != null ? r.pay : (r.delta || 0) + (r.price || 0) - (r.firstWin || 0); }   // 2026-11-26 起结算能为负（扣钱）
  const sgn = (v) => (v < 0 ? '−' : '+');
  function paintPay(el, r, label, quiet) {
    const inl = el.classList.contains('is-inline');   // 揉进排行榜里（2026-11-27）：不写「第 N 名」，机器人标挂到我头像右上角
    el.classList.add(inl ? 'is-in' : 'is-lines');
    const pay = payOf(r);
    const botTo = inl ? (el.closest('.zm-dialog') || document).querySelector('[data-zmw-bot]') : null;
    if (botTo) botTo.innerHTML = autoBadge(r.auto);
    el.innerHTML = '<div class="zmw-ln is-main">' + (inl ? '' : '<span>' + label + autoBadge(r.auto) + '</span>') + '<b class="' + (pay > 0 ? 'is-up' : pay < 0 ? 'is-down' : '') + '">' + FISH + '<i>' + sgn(pay) + (quiet ? fmt(pay) : '0') + '</i></b></div>' + (inl ? '' : floorNote(r.floor));
    const bot = (botTo || el).querySelector('.zmw-bot');
    if (bot) bot.addEventListener('click', (e) => { e.stopPropagation(); bot.classList.toggle('is-open'); clearTimeout(bot.__t); if (bot.classList.contains('is-open')) bot.__t = setTimeout(() => bot.classList.remove('is-open'), 2600); });
  }
  function countUp(el, pay) {
    const i = el.querySelector('.zmw-ln b i');
    if (!i || !pay || (FX() && FX().reduce())) { if (i) i.textContent = sgn(pay) + fmt(pay); return; }
    const t0 = performance.now(), dur = 700, put = (FX() && FX().put) || ((el, x) => { el.textContent = x; });
    const tick = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); if (i.isConnected) put(i, sgn(pay) + fmt(pay * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  const rankLabel = (k) => (k ? T('ui.wallet.rankN', '第 {n} 名', { n: k }) : T('ui.wallet.rankPay', '名次奖励'));

  /* 一局只放一次：重新打开排行榜就照最后的样子摆，不再游一遍 */
  function settleSeq(game, el, label, base, r0, later) {
    const seq = game.wSeq || (game.wSeq = {});
    liftT(true);
    if (seq.r) { paintPay(el, seq.r, label, true); return; }
    holdT();
    if (base != null) setT(Math.max(0, base + adj()));   // base 是服务器余额：摆的时候也算上内测的本机加减
    const gen = tGen;
    paintPay(el, r0, label);
    seq.r = r0;
    const line = el.querySelector('.zmw-ln');
    // 2026-11-26 用户：排行榜一出来小鱼干就要动（以前先等服务器最多 1.6 秒 + 再等 1.1 秒，进排行榜两秒多才加）。
    // 现在当场按本机估的数（单机同服务器算法 / 联机服务器已经在这局视图里给了）放：这一行数字往上数、鱼同时游向左上角、左上角跟着滚。
    // 服务器回来如果数不一样：放完这笔后这一行改成服务器的数，左上角在 releaseT 里滚到服务器余额。
    // 新勋章只有服务器知道：等这局的奖励放完再整页弹（排队，不会叠在一起）
    const amt0 = payOf(r0);
    countUp(el, amt0);
    tQ = tQ.then(() => tAdd(line && line.isConnected ? line.querySelector('b') : el, amt0, gen, 0, true, true));
    const finish = (r) => {
      if (gen !== tGen) return;
      if (r) {
        seq.r = r;
        if (payOf(r) !== amt0) tQ = tQ.then(() => { if (gen === tGen && el.isConnected) paintPay(el, r, label, true); });
      }
      const bs = ((r && r.badges) || []).filter((id) => BMETA(id));
      bs.forEach((id, i) => { tQ = tQ.then(() => (gen === tGen ? wait(300).then(() => badgeShow(id, gen, i < bs.length - 1)) : null)); });
      tQ = tQ.then(() => { if (gen === tGen) releaseT(); });
      // 看排行榜这会儿（2026-11-26 用户：最可能接着点回主页面 / 进档案）：后台把档案拉一份新的，进档案时流水不再跳
      settledAt = Date.now();
      setTimeout(() => profile(true).catch(() => null), 300);
    };
    Promise.resolve(later()).then(finish, () => finish(null));
  }
  function fill(dialog, p, game) {
    const el = dialog && dialog.querySelector('[data-zmw-res]');
    if (!el) return;
    if (!p) { el.remove(); return; }
    const wt = (game && game.wt) || {};
    const est = wt.done || wt.est;
    settleSeq(game, el, rankLabel(wt.rank), baseOf(wt), est || { pay: 0 }, () => Promise.resolve(p).then((r) => (r && !r.gone && r.delta != null ? r : null)));
  }
  /* 联机：服务器在这局的视图里给了我的 { price, pay, d, refund, rank? }；勋章另外记账——等一下再拉一次（me），跟开局时记下的比 */
  function fillOnline(dialog, pay, game) {
    const el = dialog && dialog.querySelector('[data-zmw-res]');
    if (!el) return;
    if (!pay || pay.refund || !game) { el.remove(); return; }
    const r0 = { pay: pay.pay != null ? pay.pay : pay.d + (pay.price || 0), auto: pay.auto };
    settleSeq(game, el, rankLabel(pay.rank), null, r0, () => wait(900).then(refresh).then((j) => {
      if (!j || !state) return r0;
      const had = game.wBadges || [], fresh = (state.badges || []).filter((b) => had.indexOf(b) < 0);
      game.wBadges = (state.badges || []).slice();
      return Object.assign({}, r0, { badges: fresh });
    }));
  }

  /* 联机免费以后（2026-12-05）这局没有奖罚可放，可勋章照发：以前连这一段一起跳过了，赢下第一局解锁的勋章和它的奖励一声不响，
   * 左上角也不变，要等刷新才多出来（2026-12-26 刁钻测试）。排行榜一出来拉一次余额，有新勋章就照旧整页弹、奖励游进左上角 */
  function fillFree(game) {
    if (!game || game.wFree || !game.wBadges) return;   // 一局只看一次；开局时不知道有哪些勋章的（刚刷新、余额还没拉到）不猜
    game.wFree = true;
    const gen = tGen;
    holdT();
    wait(900).then(refresh).then((j) => {
      if (gen !== tGen) return;
      const had = game.wBadges, fresh = (j && state && state.badges ? state.badges : had).filter((b) => had.indexOf(b) < 0 && BMETA(b));
      game.wBadges = had.concat(fresh);
      const mask = document.getElementById('zmDialogMask');
      if (fresh.length && mask && !mask.hidden) liftT(true);
      fresh.forEach((id, i) => { tQ = tQ.then(() => (gen === tGen ? wait(300).then(() => badgeShow(id, gen, i < fresh.length - 1)) : null)); });
      tQ = tQ.then(() => { if (gen === tGen) releaseT(); });
    });
  }

  // ── 牌桌左上角常驻小鱼干（2026-11-26 用户挑方案 A）──
  // 一直显示余额；结算时余额不跟着服务器跳，停在结算前（holdT），一笔一笔游进来（tAdd 排队），放完再对一次（releaseT）
  let tchip = null, tTop = null, tShown = null, held = false, tGen = 0, tQ = Promise.resolve();
  function mountTable(topleft) {
    style();
    if (!topleft || tchip) return;
    tTop = topleft;
    tchip = document.createElement('span');
    tchip.className = 'zmw-tchip';
    tchip.setAttribute('role', 'img');
    tchip.innerHTML = FISH + '<b></b>';
    topleft.insertBefore(tchip, topleft.firstChild);
    paintT();
    listeners.push(paintT);
  }
  function setT(v) {
    tShown = v;
    if (!tchip) return;
    const b = tchip.querySelector('b'); b.__zmwRoll = {}; b.textContent = fmt(v);
    tchip.setAttribute('aria-label', T('ui.wallet.title', '金币') + ' ' + fmt(v));
  }
  function paintT() {
    if (!tchip) return;
    const has = !!(state && state.bal != null) && !moved();
    tchip.hidden = !has;
    tTop.classList.toggle('has-zmw', has);
    if (!has || held || tShown === vb()) return;
    if (quiet) { setT(vb()); return; }   // 和服务器对数：直接摆
    // 平时（打着牌、联机开局扣门票）余额变了：数字滚过去（加绿、减红），不跳
    const fx = FX(), from = tShown;
    if (from != null && fx && fxOn() && tchip.offsetParent !== null) { tShown = vb(); fx.roll(tchip.querySelector('b'), from, vb(), 520).then(() => { if (!held && tShown === vb()) setT(vb()); }); }
    else setT(vb());
  }
  function holdT() { if (!held) { held = true; if (tShown == null && state && state.bal != null) tShown = vb(); } }
  function releaseT() {
    held = false;
    if (!state || state.bal == null) return;
    shown = vb(); if (chip) chip.querySelector('b').textContent = fmt(vb());   // 主页面那个不再重放一遍进账
    if (tchip && tShown !== vb()) {
      const fx = FX(), b = tchip.querySelector('b'), from = tShown;
      tShown = vb();
      if (fx && fxOn() && tchip.offsetParent !== null && from != null) fx.roll(b, from, vb(), 420).then(() => { if (!held) setT(vb()); }); else setT(vb());
    }
  }
  /* 一笔进账 / 出账（排队）：amt > 0 鱼从 from 游进左上角，< 0 从左上角游到 from；数字跟着滚 */
  let tFly = { g: 0, n: 0 };   // 这一回还有几笔在游
  function tAdd(from, amt, gen, delay, now, rollNow) {
    const step = () => new Promise((res) => {
      if (gen !== tGen || !amt) { res(); return; }
      const fx = FX(), b = tchip && tchip.querySelector('b'), a = tShown != null ? tShown : (state && state.bal != null ? vb() : 0), z = a + amt;
      tShown = z;
      if (tFly.g !== gen) tFly = { g: gen, n: 0 };
      const fly = tFly; fly.n++;
      /* 前一笔的鱼还在游、后一笔已经接着往上加了（一局解锁好几枚勋章、连着快点）：前一笔游完不能把数摆回它自己那一步，
       * 以前就停在少一截的数上，回主页面才对（2026-12-27 刁钻测试第二十九轮）。后面没有还在游的，就摆最后该是的数 */
      const done = () => { fly.n--; if (gen === tGen && (tShown === z || !fly.n)) setT(tShown); res(); };
      if (!tchip || !fx || !fxOn() || tchip.offsetParent === null) { done(); return; }
      if (!from || !from.isConnected) { fx.roll(b, a, z, 420).then(done); return; }
      const n = Math.min(6, 2 + Math.round(Math.log10(Math.max(10, Math.abs(amt))) - 1));
      setTimeout(() => {
        if (gen !== tGen) { res(); return; }
        const o = { spread: 24, gap: 80, dur: 760, lift: -50, size: 26 };
        // 加：统一一套（walletfx gain，落一条滚一截）；扣：保持原来的飞法（拱猪 12-25 用户：扣钱别跟加钱一样快）
        const go = amt > 0
          ? fx.gain(FISH, from, tchip, a, z, { nums: b })
          : (fx.roll(b, a, z, 1000, { snd: 'fishloss' }), fx.school(FISH, tchip, from, n, Object.assign(o, { lift: 30, toPoint: center(from) })));
        go.then(() => setTimeout(done, 260));
      }, delay || 0);
    });
    const p = now ? step() : (tQ = tQ.then(step));
    return p;
  }
  /* 联机「再来一局 / 准备」（2026-11-27 用户：点了当场扣门票，没开成退回）：on = 几条鱼从左上角游进按钮、数字往下滚；
   * off = 从按钮游回左上角、数字往上滚。服务器那边同时扣 / 退，回来后 refresh 对数（一样就不动） */
  function holdFx(btn, p, on) {
    const from = tchip && tchip.offsetParent !== null ? tchip : null;
    if (!p || !from || !btn || !state || state.bal == null) return Promise.resolve();
    if (on) return vb() < p ? Promise.resolve() : fishPay(p, from, btn).then(() => {}, () => {}).then(() => { const op = tkTake(); if (op) { op.sync = true; syncTtl(op); } });
    const fx = FX();
    cancelFx();
    const b = from.querySelector('b'), a = tShown != null ? tShown : vb(), z = a + p;
    tGen++; tShown = z; held = false; syncTtl(addPend({ d: p, sync: true }, true));
    if (!fx || !fxOn()) { setT(z); return Promise.resolve(); }
    return fx.gain(FISH, btn, from, a, z, { nums: b }).then(() => { if (tShown === z) setT(z); });   // 退门票 = 加鱼，统一一套
  }
  /* 换一局 / 回房间：上一局没放完的一律收掉，左上角对成现在的余额；记下开局时的勋章、今天赢没赢过（联机结算时比对） */
  function tableStart(game) {
    tGen++; tQ = Promise.resolve(); held = false;
    const ov = document.querySelector('.zmw-bdg'); if (ov) ov.remove();
    liftT(false);
    if (game) { game.wBadges = state && state.badges ? state.badges.slice() : null; game.wWin = state && state.winToday != null ? !!state.winToday : null; }
    if (game && !game.online && state && state.bal != null) setT(vb());   // 单机：门票在主页面已经扣着放过了，进牌桌直接摆扣完的数（2026-11-27 用户：进局余额没马上变）
    paintT();
    if (game && game.online) setTimeout(() => { if (!held) refresh(); }, 1500);   // 联机门票在服务器上扣：拉一次，左上角对上
  }
  /* 结算页开着：左上角小鱼干浮在蒙版上面（排行榜往下让一点），关掉就落回去 */
  let liftObs = null;
  function liftT(on) {
    if (!tchip) return;
    const mask = document.getElementById('zmDialogMask');
    tchip.classList.toggle('is-lift', !!on);
    if (mask) mask.classList.toggle('is-wal', !!on);
    if (on && mask && root.MutationObserver && !liftObs) {
      liftObs = new MutationObserver(() => { if (mask.hidden) { liftObs.disconnect(); liftObs = null; liftT(false); } });
      liftObs.observe(mask, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  /* 解锁勋章（2026-11-26 用户）：整页压一层深色蒙版，中间勋章（光芒 + 彩纸）、名字、怎么拿到的、奖励；
   * 奖励的鱼当场从奖励那颗胶囊游进左上角。「查看」= 打开档案里这枚勋章；「关闭」= 回到排行榜。关掉才放下一枚 */
  function badgeShow(id, gen, more) {
    style();
    const app = document.getElementById('zmApp') || document.body;
    const md = BMETA(id) || { name: id, reward: 0, tier: 1, how: '' }, meta = [md.name, md.reward];
    return new Promise((resolve) => {
      const m = document.createElement('div');
      m.className = 'zmw-bdg';
      m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', T('ui.wallet.badgeGot', '解锁勋章') + ' ' + meta[0]);
      const cols = ['#e9b949', '#c8463a', '#3f7a52', '#2f4a6d', '#fffdf8', '#e58e46'];
      let cf = '';
      for (let i = 0; i < 28; i++) { const a = (i * 137.5) * Math.PI / 180, d = 110 + ((i * 53) % 110); cf += '<i class="cf" style="background:' + cols[i % 6] + ';--x:' + Math.round(Math.cos(a) * d) + 'px;--y:' + Math.round(Math.sin(a) * d * 0.9 + 40) + 'px;--r:' + ((i * 97) % 540) + 'deg;animation-delay:' + (180 + (i % 5) * 30) + 'ms"></i>'; }
      const how = md.how;
      // 铜 → 银 → 金：上面三颗小勋章，这次拿到的那颗亮起（2026-11-26 勋章改版）
      const steps = MD() && md.series ? '<div class="steps">' + [1, 2, 3].map((t) => '<span class="' + (t < md.tier ? 'had' : t === md.tier ? 'cur' : '') + '">' + MD().svg(md.series, t <= md.tier ? t : 0) + '</span>').join('') + '</div>' : '';
      /* ?zmpop=b（2026-12-26 弹窗统一外壳，照拱猪「只是告诉一声的不放按键、一出来就到账」）：
       * 改成一张卡——放晴的景、勋章立在坡上；名字、怎么拿到的、铜银金三格、奖励；只留右上角的叉（点卡外也关），奖励一出来就游进左上角 */
      const PP = root.ZMPop && root.ZMPop.on ? root.ZMPop : null;
      if (PP) {
        m.classList.add('is-pop');
        m.innerHTML = cf + '<div class="zmw-bcard" role="document">' + PP.X() + '<div class="art">' + bSvg(id) + '</div>' +
          '<h3>' + meta[0] + '</h3>' + (how ? '<p class="how">' + how + '</p>' : '') + steps +
          '<div class="rw">' + FISH + '+' + fmt(meta[1]) + '</div></div>';
        PP.dress(m.querySelector('.zmw-bcard'), 'sun', { w: 196, dy: -4, pop: true });
      } else
      m.innerHTML = cf + steps + '<div class="art"><div class="rays"></div>' + bSvg(id) + '</div>' +
        '<div class="txt"><div class="kick">' + (md.tier > 1 ? T('ui.wallet.badgeUp', '勋章升级') : T('ui.wallet.badgeGot', '解锁勋章')) + '</div><h3>' + meta[0] + '</h3>' + (how ? '<div class="how">' + how + '</div>' : '') +
        '<div class="rw">' + FISH + '+' + fmt(meta[1]) + '</div>' +
        '<div class="tap">' + T('tut.tapOn', '点任意处继续') + '</div></div>';
      app.appendChild(m);
      const art = m.querySelector('.art svg'), rw = m.querySelector('.rw');
      if (!(FX() && FX().reduce())) {
        m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      }
      if (!PP && !(FX() && FX().reduce())) {
        if (art) art.animate([{ transform: 'scale(.2) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(6deg)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.3,.8,.4,1)' });
        m.querySelectorAll('.steps .cur svg').forEach((n) => n.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 520, easing: 'ease-out', fill: 'backwards' }));
        m.querySelector('.txt').animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 260, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
      }
      if (root.ZhamaoAudio && root.ZhamaoAudio.sfx) { try { root.ZhamaoAudio.sfx('win'); } catch (_) { /* */ } }
      let closed = false;
      // 奖励的鱼游进左上角；游完那颗胶囊变淡、前面打个勾（2026-11-26 用户：留着，看得清拿了多少）
      wait(PP ? 360 : 700).then(() => tAdd(closed ? null : rw, meta[1], gen, 0, true)).then(() => { rw.classList.add('is-spent'); rw.insertAdjacentHTML('afterbegin', TICK); });
      const t0 = Date.now();
      const end = () => {
        if (closed || Date.now() - t0 < 600) return;   // 刚弹出来那一下的误触不算
        closed = true;
        markBadgesSeen([id]);
        /* 后面还有：两枚之间空着的 0.3 秒里，蒙版透明着留在原处挡一下——不然手指接着点「点任意处继续」，
         * 正好落在底下的「再来一局」上：勋章没看完就开了新的一局、扣了门票（2026-12-27 刁钻测试第二十九轮） */
        const out = () => { if (more) { m.innerHTML = ''; m.style.background = 'none'; m.removeAttribute('role'); m.setAttribute('aria-hidden', 'true'); setTimeout(() => m.remove(), 420); } else m.remove(); resolve(); };
        if (FX() && FX().reduce()) out(); else m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = out;
      };
      // 2026-11-26 用户：不要「查看」「关闭」——点任意处继续，回到排行榜（勋章在档案里随时能看）
      if (PP) m.addEventListener('click', (e) => { if (e.target.closest('[data-x]') || !e.target.closest('.zmw-bcard')) end(); });
      else m.addEventListener('click', end);
      m.tabIndex = -1; m.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') end(); });
      setTimeout(() => m.focus({ preventScroll: true }), 50);
    });
  }

  const api = root.ZhamaoWallet = {
    BASE, FISH, price, loggedIn, deviceId,
    state: () => state, onChange: (f) => listeners.push(f),
    me: refresh,
    checkin: (amt) => claimOp('checkin', ZMCAL ? { cal: 1 } : null, Number(amt) || 0, () => ({ ck: today(), t: Date.now() })),
    // 补签（2026-12-15 ?zmcal=b）：最近 7 天漏的一天，每周免费 1 次
    makeUp: (date, amt) => claimOp('mkup', { date }, Number(amt) || 0),
    // 签到礼盒（2026-12-26）：连签走到 7 的倍数那天多一只，点了才开
    openBox: (amt) => claimOp('ckbox', null, Number(amt) || 0, () => ({ bx: false })), profile, profileCached, profileWait, synced, who, today, fb: (steps) => post('fb', { steps }).catch(() => null), fbAward,
    ledger: (offset) => post('ledger', { offset }), costTag, tagHtml, onNoScore: null, warm, resume,
    beta, item, task, itemKey, startItem, book, lookBuy, lookUse, lookAdopt, ad,
    face: (n, a) => post('face', { n, a }),   // 名字和头像跟着钱包走（zhamao-acct.js syncFace）
    redeem: (code) => post('redeem', { code }), codeAdmin: (b) => post('code', b),   // 兑换码（2026-12-05，zhamao-redeem.js）：兑换 / 站长发码
    syncHold: (dd) => { if (!state || state.bal == null || !dd) return; syncTtl(addPend({ d: dd, sync: true }, true)); emit(false, true); },   // 房间那边替我扣的（联机道具）：本机先摆上，对数回来以服务器为准

    // 切换账号（zhamao-acct.js）前问一下：这个身份手上没有还没被服务器确认的加减、也没有待发单。待发单只认当时那个身份，换了人再打开会被丢掉
    idle: () => !pend.some((op) => !op.sync) && !dqList().some((x) => x.who === who()),
    nudge: (q) => { quiet = !!q; try { paintChip(); paintT(); } finally { quiet = false; } },   // 内测本机加减变了：左上角跟着滚（q = 直接摆）
    gate, sits, fitTier, LOW_BAL, has: hasFor,
    mountChip, mountTable, tableStart, holdFx, refresh, tableChip: () => tchip, badgeShow, claimFirstWin, priceTag, start, act, settle, slot, fill, fillOnline, fillFree, openProfile, login, moved, markBadgesSeen, seenBadges, fxOn, playTicket, pay, canPay, cancelFx, payout, topUp,
    __demo: { setShown: (x) => { shown = x; if (chip) chip.querySelector('b').textContent = fmt(x); }, repaint: () => paintChip() },
  };
})(window);
