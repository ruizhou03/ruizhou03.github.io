/* 猫咪炸毛联机 · 网络层（window.ZhamaoNet，无 DOM）——照 gongzhu-net.js
 * 后端：zircon-urge.fly.dev/api/zhamao（服务器权威，见 backends/urge/api/zhamao.js + lib/zhamao-room.js）。
 * 本机调试（localhost / 127.0.0.1 打开页面）默认连本机内存服务器 127.0.0.1:8789（npm run dev:zhamao-memory）。
 * 当前房间的 { code, token } 存在 localStorage，刷新页面 / 断线回来接着打。 */
(function () {
  'use strict';
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const BASE = LOCAL ? 'http://127.0.0.1:8789/api/zhamao' : 'https://zircon-urge.fly.dev/api/zhamao';
  const SESSION_KEY = 'zhamao.online.v1';
  // 后端（fly 上的 /api/zhamao）部署好之前，线上先不露联机入口：本机调试、或网址带 ?zmonline=1 才开
  const LIVE = true;   // 2026-11-12 后端已部署
  const ENABLED = LIVE || LOCAL || /[?&]zmonline=1\b/.test(location.search);

  const T = (window.ZhamaoRules && window.ZhamaoRules.T) || ((k, zh) => zh);   // 多语言：见 zhamao-rules.js 的 T
  const ERRORS = {
    room_not_found: T('net.err.room_not_found', '房间不存在或已解散'),
    room_full: T('net.err.room_full', '座位满了，先观战'),
    team_seats: T('net.err.team_seats', '组队要把每一队的座位都坐满（空位可以加机器猫）'),
    room_in_progress: T('net.err.room_in_progress', '这一局已经开始了'),
    wait_game_end: T('net.err.wait_game_end', '先观战，这局打完就能坐下'),
    nick_taken_in_room: T('net.err.nick_taken_in_room', '名称已被占用，请换一个名字'),
    face_taken_in_room: T('net.err.face_taken_in_room', '房里有人和你同名，换一个头像吧'),
    bad_nick: T('net.err.bad_nick', '名字 1–12 个字，不能有特殊符号'),
    bad_code: T('net.err.bad_code', '房间号是 4 位数字'),
    need_two: T('net.err.need_two', '至少两个人（可以加机器猫）才能开始'),
    seat_taken: T('net.err.seat_taken', '这个座位已经有人了'),
    bad_avatar: T('net.err.bad_avatar', '这个头像不能用'),
    host_only: T('net.err.host_only', '只有房主能这么做'),
    host_must_sit: T('net.err.host_must_sit', '房主不能去观战'),
    room_busy: T('net.err.room_busy', '房间有点忙，再试一次'),
    not_your_turn: T('net.err.not_your_turn', '还没轮到你'),
    not_your_call: T('net.err.not_your_call', '这一下不用你表态'),
    illegal_move: T('net.err.illegal_move', '这一步现在不能这么走'),
    stale: T('net.err.stale', '慢了一步，局面已经变了'),
    on_auto: T('net.err.on_auto', '托管中，先点自己头像收回来'),
    spectators_full: T('net.err.spectators_full', '观战的人太多了，过一会儿再来'),
    not_in_room: T('net.err.not_in_room', '你现在在观战，下一局坐下才能打'),
    game_not_over: T('net.err.game_not_over', '这一局还没打完'),
    you_are_out: T('net.err.you_are_out', '你已经出局了'),
    muted: T('net.err.muted', '房主把你禁言了'),
    kicked: T('net.err.kicked', '房主请你离开了房间'),
    no_player_there: T('net.err.no_player_there', '那个座位上已经没人了'),
    no_game: T('net.err.no_game', '这一局已经结束了'),
    room_capacity: T('net.err.room_capacity', '现在开的房间太多了，过一会儿再来'),
    client_outdated: T('net.err.client_outdated', '游戏更新了，刷新一下页面再进'),
    moved: T('net.err.moved', '已在其他设备进入房间'),
  };
  /* 不认识的错误码别一律写成网络问题（2026-12-26，照拱猪第 25 条，?zmflow=0 回旧）：服务器明明回话了、只是这个码网页没收进上面那张表，
   * 就说「这一下没成」，不说「网络」；真没送到（断网、超时、服务器正在重启回的 5xx）才说网络 */
  const FLOW = !/[?&]zmflow=0\b/.test(location.search);
  function isNet(err) { return !err || (!err.error && !(err.status >= 400 && err.status < 500)) || (err.status >= 500 && !ERRORS[err.error]); }
  function message(err) {
    if (!err) return T('net.err.generic', '网络出了点问题，再试一次');
    if (ERRORS[err.error]) return ERRORS[err.error];
    if (err.status === 429) return T('net.err.too_fast', '操作太快了，歇一下再试');
    return !FLOW || isNet(err) ? T('net.err.generic', '网络出了点问题，再试一次') : T('net.err.unknown', '没成功，再点一次');
  }
  // 房间真没了 / 我的凭证不认了：只认服务器明说的这三种。别的 404（比如房主请离的人已经走了 no_player_there）不是房间没了
  function roomGone(err) { return !!err && (FLOW ? err.error === 'room_not_found' || err.error === 'bad_token' || err.error === 'no_token' : err.status === 401 || err.status === 404); }

  /* 网络快慢（2026-11-14 国内朋友：作废常常来不及点）：量每个动作请求一来一回要多久（长轮询会挂着等，不算），
   * 取最近几次里偏小的那个当「这台设备到服务器的来回」——网页用它校准倒计时，也随请求报给服务器，服务器按它给慢的人多留一截 */
  const rttSamples = [];
  function noteRtt(ms) {
    if (!(ms > 0) || ms > 15000) return;
    rttSamples.push(ms); if (rttSamples.length > 8) rttSamples.shift();
  }
  function rtt() {
    if (!rttSamples.length) return null;
    const s = rttSamples.slice().sort((x, y) => x - y);
    return Math.round(s[Math.floor((s.length - 1) / 3)]);   // 偏小的三分位：偶尔一次卡顿不把估计拉高，网真慢了几次之后才跟上
  }
  /* 不发 CORS 预检（2026-11-26 国内朋友联机摸牌卡）：以前 token 放在 Authorization 头里、POST 标 application/json，
   * 跨域时浏览器每个请求都先发一个 OPTIONS 问服务器（网址里 rtt / since 每次都变，预检结果也缓存不上）——每摸一张牌、每条长轮询都白多一个来回。
   * 现在 POST 标 text/plain（服务器照样按 JSON 读）、token 放网址 ?tk=，就是浏览器眼里的「简单请求」，直接发。
   * 老服务器只认 Authorization 头：对时（ping）回 tk:1 才说明服务器认网址里的 token，在那之前照旧带头 */
  /* 版本守门（2026-12-04 用户：联机索要时牌反复飞四十来次、那一家卡住——12-01 就修了，可朋友手机上的标签页几天没关，跑的还是修之前的网页）。
   * 游戏页开着就一直是打开那一刻的代码，以前没有任何地方会发现「我过期了」，所以修复只对重新打开页面的人生效。现在：
   *   · 进联机之前（点「联机」/ 邀请链接 / 建房 / 加入 / 回到房间）和切回主页时，问一下站点现在的构建号（/offline-versions.json 里的 _site，
   *     Service Worker 对这个文件永远走网络），比我新就自己刷新；存进「离线书架」的页先把书架那份更新了再刷新。同一个构建号只自动刷一次，不会打转。
   *   · 每个请求带协议号 pv；服务器对太旧的（或压根不带的老网页）建房 / 进房 / 准备一律回 client_outdated。
   *     以后改了「新旧网页混着打会出事」的东西，把这里的 PV 和服务器的 MIN_PV 一起加一。 */
  const PV = 2;
  const MY_BUILD = +window.ZM_BUILD || 0;
  const TRIED_KEY = 'zm.fresh.tried', GO_KEY = 'zm.fresh.go';
  let freshAt = 0, freshP = null;
  function latestBuild() {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const tm = setTimeout(() => { if (ctl) ctl.abort(); }, 2500);
    return fetch('/offline-versions.json', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then((r) => (r.ok ? r.json() : null)).then((j) => (j && +j._site) || 0, () => 0).then((b) => { clearTimeout(tm); return b; });
  }
  // 换成最新的网页。target = 要追上的构建号（0 = 服务器嫌我旧，不知道具体号）；同一个号只试一次。回 true = 正在刷新
  function refreshPage(target, go) {
    let tried = null;
    try { tried = sessionStorage.getItem(TRIED_KEY); } catch (_) { return false; }   // 记不了「试过了」就不自动刷，免得打转
    const mark = String(target || 'srv:' + MY_BUILD);
    if (tried === mark) return false;
    try { sessionStorage.setItem(TRIED_KEY, mark); if (go) sessionStorage.setItem(GO_KEY, go); } catch (_) { return false; }
    const reload = () => { if (window.__zmWhy) window.__zmWhy('网页过期换新版 ' + mark); try { location.reload(); } catch (_) { location.href = location.href; } };
    // 存进离线书架的页是「只读书架、不联网」的：不先把书架那份换掉，刷新回来还是旧的
    const Z = window.ZirconOffline;
    let saved = null;
    try { saved = Z && Z.index && Z.index.get(Z.normUrl(location.pathname)); } catch (_) { saved = null; }
    if (saved && Z.update) Promise.race([Promise.resolve(Z.update(saved, { force: true })).catch(() => null), new Promise((r) => setTimeout(r, 12000))]).then(reload);
    else reload();
    return true;
  }
  // 我是不是最新的？不是就刷新（回 true）。问不到（断网 / 超时）当作是最新的，不挡人。一分钟内问过就不再问
  function ensureFresh(go) {
    if (LOCAL && !window.ZM_FRESH_TEST) return Promise.resolve(false);
    if (!MY_BUILD) return Promise.resolve(false);
    if (freshP) return freshP;
    if (Date.now() - freshAt < 60000) return Promise.resolve(false);
    freshP = latestBuild().then((b) => { freshP = null; if (b) freshAt = Date.now(); return b > MY_BUILD ? refreshPage(b, go) : false; });
    return freshP;
  }
  // 刷新之前人正要去哪（'online' = 刚点了联机）：刷新回来替他接着走，只用一次
  function takeGo() { try { const g = sessionStorage.getItem(GO_KEY); if (g) sessionStorage.removeItem(GO_KEY); return g; } catch (_) { return null; } }

  /* 动作请求的时限（2026-12-15，照拱猪 12-02 的修法，2026-12-15 已上线，?zmact=0 回旧）：以前摸牌 / 出牌 / 建房 / 进房的请求没有时限，
   * 线路卡住时请求一直挂着、按钮一直没反应。现在到点就放弃这一次（按「网络出了点问题」处理，服务器若其实收到了，下一次长轮询会对上） */
  const ACT_LIMIT = /[?&]zmact=0\b/.test(location.search) ? 0 : 12000;
  const JOIN_LIMIT = ACT_LIMIT ? 20000 : 0;
  function limited(ms, signal) {
    if (!ms || typeof AbortController !== 'function') return { signal, done() {} };
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), ms);
    if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener('abort', () => ctl.abort(), { once: true }); }
    return { signal: ctl.signal, done() { clearTimeout(tm); } };
  }
  let tkOk = false;
  async function request(method, action, { code, token, body, query, signal, timed, limit, keep } = {}) {
    const lim = limited(limit, signal);
    try { return await request0(method, action, { code, token, body, query, signal: lim.signal, timed, keep }); } finally { lim.done(); }
  }
  async function request0(method, action, { code, token, body, query, signal, timed, keep } = {}) {
    const r = rtt();
    const inUrl = !!(token && tkOk);
    const q = new URLSearchParams(Object.assign({ action, pv: String(PV) }, code ? { code } : {}, query || {}, r != null ? { rtt: String(r) } : {}, inUrl ? { tk: token } : {}));
    const t0 = performance.now();
    const headers = {};
    if (method === 'POST') headers['Content-Type'] = 'text/plain;charset=UTF-8';
    if (token && !inUrl) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(BASE + '?' + q.toString(), {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(Object.assign({ code }, body || {})) : undefined,
      signal,
      keepalive: !!(keep && (inUrl || !token)),   // 关页面也接着发完；带 Authorization 头的要先预检，有的浏览器不让，就照旧
    });
    let json = null, bad = false;
    try { json = await res.json(); } catch (_) { bad = true; }
    /* 说成功、内容却是空的或半截（2026-12-26 照拱猪刁钻测试：回应半路断了）：别当成功——不然那一下停在半路、没有新的局面。照没送到处理，该重发的会重发 */
    if (res.ok && (bad || json == null)) { const e = new Error('bad_reply'); e.status = 0; throw e; }
    if (timed) {
      const ms = performance.now() - t0;
      noteRtt(ms);
      if (json && typeof json === 'object') Object.defineProperty(json, '_rtt', { value: ms, enumerable: false });
    }
    if (!res.ok && json && json.error === 'client_outdated') refreshPage(0);   // 服务器说这份网页太旧：换新的（换过一次还不行就照常报错，那行字会请他手动刷新）
    if (!res.ok) {
      const e = new Error((json && json.error) || 'http_' + res.status);
      e.status = res.status;
      e.error = json && json.error;
      throw e;
    }
    return json;
  }

  // 兜底（2026-11-18 用户）：离开房间超过半小时就不再提示「回到房间」、也不自动接回。t = 最后一次还在房间里的时间（进房间、切后台、关页面时都会写）
  const SESSION_STALE_MS = 30 * 60 * 1000;
  const rawSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; } };
  /* 房间是谁坐的（who，2026-12-26 刁钻测试第二十轮）：登录着坐下、自己点了退出（out，zhamao-acct.js 记的），或者换成别的账号登录，都不给「回到房间」——
   * 以前下一个人能坐回上一个人的座位，替他把牌打完。记录留着，半小时内本人登回来还能接。游客坐下再登录、登录自己掉了的，照旧能回 */
  function me() { try { const u = window.SiteAuth && SiteAuth.isLoggedIn && SiteAuth.isLoggedIn() ? SiteAuth.getUser() : null, id = u && (u.accountId || u.id); return id ? 'a:' + id : ''; } catch (_) { return ''; } }
  function readSession() {
    const s = rawSession(), o = me();
    if (s && !(Date.now() - (s.t || 0) < SESSION_STALE_MS)) { writeSession(null); return null; }
    return s && s.who && s.who !== o && (o || s.out) ? null : s;
  }
  function writeSession(s) {
    if (s) dropLeaves(s.code);
    const was = s ? rawSession() : null, who = (was && was.token === s.token && was.who) || me();
    if (was && was.token !== s.token && window.ZhamaoSw && ZhamaoSw.stow) ZhamaoSw.stow('room');   // 先前退出的人的房间还摆在这里：替他收好再写（zhamao-acct.js LEFT）
    try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(Object.assign({}, s, { t: Date.now(), who, out: undefined }))); else localStorage.removeItem(SESSION_KEY); } catch (_) { /* 无痕模式：刷新后就接不回了 */ }
  }
  // 「回到房间」卡上的头像跟着房间记录一起存（2026-12-24）。不动 t：在主页面上看一眼不算还在房间里，半小时照旧从离开那刻算
  function keepSeats(token, seats) {
    const s = readSession();
    if (!s || s.token !== token) return;
    s.seats = seats;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (_) { /* 无痕 */ }
  }

  /* 「离开」一定要送到（2026-12-27 刁钻测试第四十五轮，照拱猪 gongzhu-net.js）：以前只发一次、没送到就算了，人回了主页面，座位还占着，
   * 等人页要等两分钟、牌桌上一桌人干等他。现在先记在本机再发，没送到隔一会儿再发；页面关了 / 一直没网，联网时、下次打开时接着补。
   * 又进了同一个房间就作废——凭旧的 token 补发会把刚坐回去的自己踢走 */
  const LEAVES_KEY = 'zhamao.leaves.v1', LEAVE_TTL = 24 * 3600 * 1000;
  let leavesMem = null;   // 无痕模式存不了：至少这一页开着时还会重发
  const leaving = new Map();   // 正在发 / 等着重发的 token → 那次的 promise
  function readLeaves() {
    let a = leavesMem;
    if (!a) try { a = JSON.parse(localStorage.getItem(LEAVES_KEY) || '[]'); } catch (_) { /* ignore */ }
    return (Array.isArray(a) ? a : []).filter((x) => x && x.code && x.token && Date.now() - x.at < LEAVE_TTL);
  }
  function writeLeaves(a) {
    try { if (a.length) localStorage.setItem(LEAVES_KEY, JSON.stringify(a)); else localStorage.removeItem(LEAVES_KEY); leavesMem = null; } catch (_) { leavesMem = a; }
  }
  function dropLeaves(code) {
    const all = readLeaves(), mine = all.filter((x) => x.code === code);
    if (mine.length) writeLeaves(all.filter((x) => x.code !== code));
    return mine;
  }
  // v = 点离开时手上的房间进度：网慢时「离开」还在路上、人又进来了，服务器看它比「刚坐回来」早就不算。送到了（或不用送了）才 resolve
  function leave(code, token, v) {
    if (!code || !token) return Promise.resolve();
    writeLeaves(readLeaves().filter((x) => x.token !== token).concat(Object.assign({ code, token, at: Date.now() }, v ? { v } : {})));
    return sendLeave(code, token, v);
  }
  function sendLeave(code, token, v) {
    if (!leaving.has(token)) leaving.set(token, tryLeave(code, token, v).finally(() => leaving.delete(token)));
    return leaving.get(token);
  }
  async function tryLeave(code, token, v) {
    const wanted = () => readLeaves().some((x) => x.token === token);   // 每次发之前重看：别的标签页可能已经又进了这个房间
    for (let i = 0; i < 20 && wanted(); i++) {
      try { await request('POST', 'leave', { code, token, body: v ? { v } : {}, limit: 12000, keep: true }); } catch (e) {
        if (isNet(e) || e.status === 429) { await new Promise((r) => setTimeout(r, Math.min(20000, 800 * 2 ** i))); continue; }
      }
      writeLeaves(readLeaves().filter((x) => x.token !== token));   // 送到了，或者房间 / 凭证早就没了
    }
  }
  // but：这个房间先别补（正要进去的那个）
  function flushLeaves(but) { readLeaves().forEach((x) => { if (x.code !== but) sendLeave(x.code, x.token, x.v); }); }
  window.addEventListener('online', () => flushLeaves());
  flushLeaves(new URLSearchParams(location.search).get('room'));

  /* 浏览器不让存东西（手机设成「阻止所有 Cookie」）时公用的那份回 null，服务器不收没有设备号的人，开房、进房一律「操作未成功」：
   * 这一页自己起一个用着，记在 window.name 上：刷新还在，坐回原来的位子，关掉就没了（2026-12-26 刁钻测试第二十六轮） */
  let didMem = '';
  function deviceId() {
    let did = null;
    try {
      if (window.GamesShell && GamesShell.Identity && GamesShell.Identity.getDeviceId) did = GamesShell.Identity.getDeviceId();
      else did = localStorage.getItem('gs.did.v1');
    } catch (_) { /* ignore */ }
    if (typeof did === 'string' && did.trim().length >= 6) return did;   // 太短的服务器也不收
    if (!didMem) {
      didMem = (/^gsdid:(d-[a-z\d-]{8,40})$/.exec(window.name) || [])[1] || 'd-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36);
      if (!did) try { localStorage.setItem('gs.did.v1', didMem); } catch (_) { window.name = 'gsdid:' + didMem; }
    }
    return didMem;
  }

  /* 是哪一个浏览器（2026-12-26 照拱猪，用户定：登录着的人换设备进房间接回原座位，原来那台退出）。登录以后 deviceId 是账号号，每台设备都一样，
   * 分不出是换了设备还是同一个浏览器又开了一页；所以另记一串随机的，登录、换号都不动它。存不进去就这一页用着 */
  let instMem = '';
  function inst() {
    let v = instMem;
    try { v = v || localStorage.getItem('zmnet.inst.v1') || ''; } catch (_) { /* ignore */ }
    if (!/^[\w-]{8,40}$/.test(v)) {
      v = 'i' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      try { localStorage.setItem('zmnet.inst.v1', v); } catch (_) { /* ignore */ }
    }
    return (instMem = v);
  }

  /* 站点登录 token（2026-11-22 小鱼干）：服务器拿它认出这一座记到哪个账号的钱包；没登录就不带，记到这台设备的游客钱包 */
  function siteToken() {
    try { return localStorage.getItem('site.auth.token.v1') || undefined; } catch (_) { return undefined; }
  }

  /* 从一段话里认出 4 位房间号：前后带字、空格、标点、整条邀请链接，或者全角数字都行；认不出回 ''（2026-12-26 刁钻测试第二十二轮，照拱猪） */
  function roomCode(raw) {
    const s = String(raw || '').replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    const m = /[?&]room=(\d{4})(?!\d)/.exec(s) || /(?:^|\D)(\d{4})(?!\d)/.exec(s);
    return m ? m[1] : s.replace(/\D/g, '').slice(0, 4);
  }

  function inviteUrl(code) {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('room', code);
    return u.toString();
  }

  window.ZhamaoNet = {
    BASE, ENABLED, message, isNet, roomGone, readSession, writeSession, keepSeats, deviceId, inviteUrl, roomCode,
    PV, ensureFresh, takeGo,
    create: (nick, avatar, config) => request('POST', 'create', { body: { nick, avatar, deviceId: deviceId(), inst: inst(), siteToken: siteToken(), config }, limit: JOIN_LIMIT }),
    // mode：'play' 想坐下（坐不下服务器就让我先观战，回应里 fellBack 写原因）；'watch' 只观战
    join: (code, nick, avatar, mode) => {
      const old = dropLeaves(code);   // 又要进这个房间：没送到的「离开」作废；没进成再放回去接着补
      return request('POST', 'join', { body: { code, nick, avatar, deviceId: deviceId(), inst: inst(), siteToken: siteToken(), mode: mode || 'play' }, limit: JOIN_LIMIT })
        .catch((e) => { if (old.length) { writeLeaves(readLeaves().concat(old)); flushLeaves(); } throw e; });
    },
    leave,
    act: (code, token, action, body) => request('POST', action, { code, token, body, timed: true, limit: ACT_LIMIT }),
    rtt,
    // 量一下来回：最便宜的请求（不碰数据库），一局里每隔一阵发一次，没出牌的人也有来回可量
    // 带房间号时服务器顺便报房间进度 v（2026-11-17）：网页拿来判断长轮询是不是卡住了；失败回 null
    ping: (code) => { const t0 = performance.now(); return fetch(BASE + '?action=ping' + (code ? '&code=' + encodeURIComponent(code) : ''), { method: 'GET', cache: 'no-store' }).then((r) => { noteRtt(performance.now() - t0); return r.json().catch(() => null); }, () => null).then((j) => { if (j && j.tk) tkOk = true; return j; }); },
    // 叫醒服务器：fly 上没人用会休眠，第一下要 2–3 秒。点开「联机」就先发一个最便宜的请求（不碰数据库），等真建房时它多半醒了
    // 顺便问一下服务器认不认网址里的 token（ping 回 tk:1）
    warm: () => fetch(BASE + '?action=ping', { method: 'GET', cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j && j.tk) tkOk = true; }).catch(() => {}),
    // fx：牌桌互动的序号（-1 = 刚进来，只要序号）；带上它，有新互动时长轮询也会立刻回来（回应里 fx / fxSeq，房间没变时不带 state）
    // stall：上一条长轮询卡了多少毫秒被我丢掉（报给服务器记日志）
    state: (code, token, since, signal, fx, stall) => request('GET', 'state', { code, token, query: Object.assign({ since: String(since || 0) }, fx != null ? { fx: String(fx) } : {}, stall ? { stall: String(Math.round(stall)) } : {}), signal }),
    // 主页面那张「回到房间」卡只看一眼房间：人没回来，别把我算成在线（照拱猪；老服务器不认 peek，照旧）
    peek: (code, token) => request('GET', 'state', { code, token, query: { since: '0', peek: '1' } }),
    emote: (code, token, body) => request('POST', 'emote', { code, token, body }),
  };
})();
