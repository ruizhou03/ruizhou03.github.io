/* 拱猪联机 · 网络层（window.GongzhuNet，无 DOM）
 * 后端：zircon-urge.fly.dev/api/gongzhu（服务器权威，见 backends/urge/api/gongzhu.js）。
 * 本机调试（localhost / 127.0.0.1 打开页面）默认连本机内存服务器 127.0.0.1:8788（npm run dev:gongzhu-memory）。
 * 当前房间的 { code, token } 存在 localStorage，刷新页面 / 断线回来接着打。 */
(function () {
  'use strict';
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // 本机调试可以换端口（几个会话各开一个内存服务器时）：localStorage 'gongzhu.devPort' = 端口号
  const DEV_PORT = (() => { try { return /^\d{4,5}$/.test(localStorage.getItem('gongzhu.devPort') || '') ? localStorage.getItem('gongzhu.devPort') : '8788'; } catch (_) { return '8788'; } })();
  const BASE = LOCAL ? 'http://127.0.0.1:' + DEV_PORT + '/api/gongzhu' : 'https://zircon-urge.fly.dev/api/gongzhu';
  const SESSION_KEY = 'gongzhu.online.v1';

  const ERRORS = {
    room_not_found: '房间不存在或已经解散',
    room_full: '房间已满，换一个房号试试',
    room_in_progress: '游戏已经开始了',
    wait_round_end: '这一局还在打，打完这一局就能进',
    nick_taken_in_room: '这个昵称房间里已经有人用了，换一个试试',
    bad_nick: '昵称最多 6 个字，不能有特殊符号',
    bad_code: '房号是 4 位数字',
    seats_not_full: '四个座位都坐满（可以加机器人）才能开始',
    seat_taken: '这个座位已经有人了',
    bad_avatar: '这个头像不能用',
    host_only: '只有房主能这么做',
    room_busy: '房间有点忙，再试一次',
    not_your_turn: '还没轮到你',
    illegal_card: '这张牌现在不能出',
    spectators_full: '观战的人太多了，过一会儿再来',
    not_in_room: '你现在在观战，坐下才能打',
    not_spectator: '坐下了就不能换视角了',
    kicked: '房主请你离开了房间，过一会儿才能再坐下',
    muted: '房主把你禁言了',
    paused: '房主暂停了',
    no_player_there: '那个座位上已经没人了',
    match_not_over: '这一盘还没打完',
    no_game: '这一盘已经结束了',
    need_two_humans: '至少要 2 个人才能开，叫个朋友来',
    kick_mid_round: '这一局打完才能请人离开，先托管吧',
    room_capacity: '现在开的房间太多了，过一会儿再来',
    moved: '已在其他设备进入房间',
  };
  /* 没送到 / 没回音（net）、服务器出错正在重启（5xx）才算网络问题（2026-12-22 边界排查）：以前不认识的拒绝、
   * 画界面时自己的代码出错，也一律说成「网络」，玩家照着去查网络、查不出来 */
  const isNet = (err) => !err || !!err.net || (err.status >= 500 && err.error !== 'room_capacity');
  function message(err) {
    if (err && ERRORS[err.error]) return ERRORS[err.error];
    if (err && err.status === 429) return '操作太快了，歇一下再试';
    return isNet(err) ? '网络出了点问题，再试一次' : '操作未成功，请稍后再试';
  }

  /* 网络快慢（2026-11-22 照百变小咪）：量动作请求和 ping 一来一回要多久（长轮询会挂着等，不算），
   * 取最近几次里偏小的三分位当「这台设备到服务器的来回」，随每个请求报给服务器（?rtt=），服务器按它给出牌截止时刻留宽限（game.grace）。
   * 老后端不认 rtt 参数，照旧 */
  const rttSamples = [];
  function noteRtt(ms) {
    if (!(ms > 0) || ms > 15000) return;
    rttSamples.push(ms); if (rttSamples.length > 8) rttSamples.shift();
  }
  function rtt() {
    if (!rttSamples.length) return null;
    const s = rttSamples.slice().sort((x, y) => x - y);
    return Math.round(s[Math.floor((s.length - 1) / 3)]);
  }
  /* 不发 CORS 预检（2026-12-02 照百变小咪；国内朋友联机卡）：以前 token 放在 Authorization 头里、POST 标 application/json，
   * 跨域时浏览器每个请求都先发一个 OPTIONS 问服务器（网址里 rtt / since 每次都变，预检结果也缓存不上）——每出一张牌、每条长轮询都白多一个来回。
   * 现在 POST 标 text/plain（服务器照样按 JSON 读）、token 放网址 ?tk=，就是浏览器眼里的「简单请求」，直接发。
   * 老服务器只认 Authorization 头：对时（ping）回 tk:1 才说明服务器认网址里的 token，在那之前照旧带头 */
  let tkOk = false, tkAsked = false, teamOk = false;   // teamOk：服务器认「组队」的房间（ping 回 tm: 1），认了才开得出来
  /* 超时（timeoutMs）：以前动作请求没有时限，线路卡住时一直挂着、点了没反应也不报错。到点就丢掉，按「网络出了点问题」报出来。
   * 长轮询不设（它本来就要挂着等，卡没卡由牌桌那边的对时判断） */
  async function request(method, action, { code, token, body, query, signal, timed, timeoutMs, keep } = {}) {
    if (token && !tkOk && !tkAsked) { tkAsked = true; await ping(); }   // 刷新页面直接接回房间时还没问过：先问一次
    const r = rtt();
    const inUrl = !!(token && tkOk);
    const q = new URLSearchParams(Object.assign({ action }, code ? { code } : {}, query || {}, r != null && token ? { rtt: String(r) } : {}, inUrl ? { tk: token } : {}));
    const headers = {};
    if (method === 'POST') headers['Content-Type'] = 'text/plain;charset=UTF-8';
    if (token && !inUrl) headers.Authorization = 'Bearer ' + token;
    let timer = null;
    if (timeoutMs > 0 && !signal && typeof AbortController === 'function') {
      const ctl = new AbortController();
      signal = ctl.signal;
      timer = setTimeout(() => ctl.abort(), timeoutMs);
    }
    const t0 = performance.now();
    let res, json = null;
    try {
      res = await fetch(BASE + '?' + q.toString(), {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(Object.assign({ code }, body || {})) : undefined,
        signal,
        keepalive: !!(keep && (inUrl || !token)),   // 关页面也接着发完；带 Authorization 头的要先预检，有的浏览器不让，就照旧
      });
      // 说成功了，内容却没收全（半路断了 / 到点丢掉了）：算没送到，照断网那样重发；以前当成功，那张牌就一直停在半路（2026-12-26 刁钻测试）
      try { json = await res.json(); } catch (e) { if (res.ok) throw e; }
    } catch (e) {   // fetch 自己抛的：断网 / 到点丢掉的。标上 net，和服务器的拒绝、画界面的代码出错分开
      const x = e && typeof e === 'object' ? e : new Error(String(e));
      try { x.net = true; } catch (_) { /* ignore */ }
      if (x.net) throw x;
      throw Object.assign(new Error('network'), { net: true });
    } finally { clearTimeout(timer); }
    if (timed && res.ok) noteRtt(performance.now() - t0);
    if (!res.ok) {
      const e = new Error((json && json.error) || 'http_' + res.status);
      e.status = res.status;
      e.error = json && json.error;
      throw e;
    }
    return json;
  }
  /* ───── 没送到怎么重发：全在这张表上（2026-12-30 起；以前六处各写各的一套）─────
   * 只有「没送到」（isNet：断网、没回音、服务器正在重启）才重发，服务器明说不行的当场抛回去。
   *   gap(i)  第 i 次没送到以后等多久（毫秒，从 0 数）
   *   total   连等带发前后最多多久；tries 最多发几次；都没写 = 一直发到没意义为止（见 resend 的 still）
   *   busy    服务器说「操作太快了」（429）也等一会儿再发：没人盯着的事才这样
   *   off     手机自己都说没网了就不等：有人盯着转圈
   * 长轮询和对时不在这里：它们断了要接着问下去，间隔见 gongzhu.js 的 pollLoop / pingLoop */
  const grow = (from, max) => (i) => Math.min(max, from * 2 ** i);
  const AGAIN = {
    /* 建房 / 进房 / 回房间（2026-12-26 刁钻测试）：服务器更新断几秒、手机信号闪一下，以前当场弹「网络不可用」，刷新页面的人还会被扔回主页面。
     * 重发不会坐两个位子：进房按设备认人；建房那次要是其实成了，多出来的空房间没人知道房号，一天后自己清掉 */
    enter: { gap: grow(600, 2400), total: 8000, off: true },
    // 牌桌上点的一下。出牌 / 明牌只在这一步的时限里重发，牌局走到下一步了就不发（gongzhu.js actRetry），免得过了点才送到、算到下一手头上
    act: { gap: grow(600, 2400), total: 15000 },
    // 说一句 / 扔道具：不然自己屏幕上播了、别人什么都没看到（2026-12-27 刁钻测试第五十一轮）
    emote: { gap: (i) => (i ? 2000 : 800), tries: 3 },
    // 补报头像 / 名字，没人在等
    face: { gap: (i) => 2500 * (i + 1), tries: 3, busy: true },
    // 换了账号，补报设备号：一定要送到，不然之后换设备进来认不出是同一个人（2026-12-27 刁钻测试第五十一轮）
    dev: { gap: () => 5000 },
    // 人已经回到主页面，那边的事接着交代完，前后约一分钟（2026-12-22 边界排查：以前要等送到了才走，断网时点「回到主页面」干等十几二十秒）
    home: { gap: grow(600, 8000), tries: 10, busy: true },
    // 「离开」：前后几分钟；还没送到的记在本机，联网时、下次打开时接着补（见下面 sendLeave）
    leave: { gap: grow(800, 20000), tries: 20, busy: true },
  };
  /* how = 上表哪一行；send() 发一次；still(wait) = 再发还有没有意义（等之前问一次，wait = 要等多久；等完了再问一次，wait = 0），
   * 回 false 就算了，把这次的错抛回去；也可以自己抛一个。抛出来的 again = 重发过 */
  async function resend(how, send, still) {
    const p = AGAIN[how], t0 = performance.now(), ok = still || (() => true);
    for (let i = 0; ; i++) {
      try { return await send(); } catch (e) {
        const wait = p.gap(i);
        e.again = i > 0;
        if (!(isNet(e) || (p.busy && e.status === 429)) || i + 1 >= p.tries || (p.off && navigator.onLine === false) ||
          performance.now() - t0 + wait > p.total || !ok(wait)) throw e;
        await new Promise((r) => setTimeout(r, wait));
        if (!ok(0)) throw e;
      }
    }
  }
  const patient = (fn) => resend('enter', fn);
  /* 连接探测：最便宜的一问（不限流、不碰数据库），回 { serverNow, v: 房间进度, tk }。顺便量一次来回。
   * 回 false = 后端不认 ping（老版本，400），别再问了；null = 这一次没问到（断网 / 3 秒没回音）
   * 不带任何自定义请求头（简单请求）：不触发跨域预检，量到的就是一个来回 */
  const PING_TIMEOUT_MS = 3000;
  async function ping(code) {
    const t0 = performance.now();
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), PING_TIMEOUT_MS) : null;
    try {
      const res = await fetch(BASE + '?' + new URLSearchParams(Object.assign({ action: 'ping' }, code ? { code } : {})), { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (res.status === 400) return false;
      if (!res.ok) return null;
      const j = await res.json();
      if (!j || !j.serverNow) return false;
      if (j.tk) tkOk = true;
      teamOk = !!j.tm;
      noteRtt(performance.now() - t0);
      return j;
    } catch (_) { return null; } finally { clearTimeout(timer); }
  }

  function readSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; } }
  function writeSession(s) {
    if (s) dropLeaves(s.code);
    try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch (_) { /* 无痕模式：刷新后就接不回了 */ }
  }
  // 只忘掉自己那个房间（2026-12-22 边界排查）：两个标签页各在一个房间时，先开的那页退出，不能把后开那页记着的房间也清掉
  function clearSession(token) {
    const s = readSession();
    if (!token || !s || s.token === token) writeSession(null);
  }

  /* 「离开」一定要送到（2026-12-22 边界排查）：以前只发一次、没送到就算了，座位一直占着，桌上的人干等一分半。
   * 现在先记在本机再发，没送到隔一会儿再发；页面关了 / 一直没网，联网时、下次打开时接着补。
   * 又进了同一个房间就作废——凭旧的 token 补发会把刚坐回去的自己踢走 */
  const LEAVES_KEY = 'gongzhu.leaves.v1', LEAVE_TTL = 24 * 3600 * 1000;
  let leavesMem = null;   // 无痕模式存不了：至少这一页开着时还会重发
  const leaving = new Set();   // 正在发 / 等着重发的 token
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
  // v = 点离开时手上的房间进度：网慢时「离开」还在路上、人又进来了，服务器看它比「刚坐回来」早就不算（2026-12-26 刁钻测试）
  // heir = 房主指定的下一个房主（那人的 id），没指定就由服务器抽
  function leave(code, token, v, heir) {
    if (!code || !token) return;
    writeLeaves(readLeaves().filter((x) => x.token !== token).concat(Object.assign({ code, token, at: Date.now() }, v ? { v } : {}, heir ? { heir } : {})));
    sendLeave(code, token, v, heir);
  }
  async function sendLeave(code, token, v, heir) {
    if (leaving.has(token)) return;
    leaving.add(token);
    const wanted = () => readLeaves().some((x) => x.token === token);   // 每次发之前重看：别的标签页可能已经又进了这个房间
    try {
      await resend('leave', () => request('POST', 'leave', { code, token, body: Object.assign({}, v ? { v } : {}, heir ? { heir } : {}), timeoutMs: 12000, keep: true }), wanted);
      writeLeaves(readLeaves().filter((x) => x.token !== token));   // 送到了
    } catch (e) {
      if (!isNet(e) && e.status !== 429) writeLeaves(readLeaves().filter((x) => x.token !== token));   // 房间 / 凭证早就没了
    }
    leaving.delete(token);
  }
  // but：这个房间先别补（正要进去的那个）
  function flushLeaves(but) { readLeaves().forEach((x) => { if (x.code !== but) sendLeave(x.code, x.token, x.v, x.heir); }); }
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

  /* 从一段话里认出 4 位房号：前后带字、空格、标点、整条链接，或者全角数字都行；认不出回 ''（2026-12-26 刁钻测试） */
  function roomCode(raw) {
    const s = String(raw || '').replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    const m = /[?&]room=(\d{4})(?!\d)/.exec(s) || /(?:^|\D)(\d{4})(?!\d)/.exec(s);
    if (m) return m[1];
    const d = s.replace(/\D/g, '');
    return d.length === 4 ? d : '';
  }

  function inviteUrl(code) {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('room', code);
    return u.toString();
  }

  /* 建房 / 进房时带上自己的头像和会员档位（2026-12-22 用户：登录的玩家名字每次都对，头像却每次进来都换）：
   * 以前只报名字，头像由服务器随机分一个。没设过头像就不带，服务器照旧随机；老服务器不认这两样，进房后由 gongzhu.js syncFace 补报。
   * myVt 由 gongzhu-shop-pv.js 装上（-1 不是会员 / 0 金 / 1 铂金 / 2 黑金） */
  function mine() {
    const o = {};
    try { const p = JSON.parse(localStorage.getItem('gz.profile.v1') || 'null'); if (p && typeof p.avatar === 'string' && p.avatar) o.avatar = p.avatar; } catch (_) { /* ignore */ }
    const vt = window.GongzhuNet.myVt ? window.GongzhuNet.myVt() : null;
    if (Number.isInteger(vt)) o.vt = vt;
    o.inst = inst();
    return o;
  }
  /* 是哪一个浏览器（2026-12-26 用户定：登录着的人换设备进来接回原座位，原来那台退出）。登录以后 deviceId 是账号号，每台设备都一样，
   * 分不出是换了设备还是同一个浏览器又开了一页；所以另记一串随机的，登录、换号都不动它。存不进去就这一页用着。
   * 名字不能以 gz. / gongzhu. 开头：那两种会跟着账号同步到别的设备（gongzhu-acct-pv.js synced），两台就成同一个了 */
  let instMem = '';
  function inst() {
    let v = instMem;
    try { v = v || localStorage.getItem('gznet.inst.v1') || ''; } catch (_) { /* ignore */ }
    if (!/^[\w-]{8,40}$/.test(v)) {
      v = 'i' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      try { localStorage.setItem('gznet.inst.v1', v); } catch (_) { /* ignore */ }
    }
    return (instMem = v);
  }

  window.GongzhuNet = {
    BASE, message, isNet, resend, readSession, writeSession, clearSession, deviceId, inviteUrl, leave, roomCode,
    // 建房 / 进房要过数据库、可能还赶上服务器冷启动：给 20 秒；牌桌上的动作只在内存里走：12 秒
    create: (nick, config) => patient(() => request('POST', 'create', { body: Object.assign(mine(), { nick, deviceId: deviceId(), config }), timeoutMs: 20000 })),
    // mode：'play' 想坐下（坐不下服务器就让我先观战，回应里 fellBack 写原因）；'watch' 只观战
    join: (code, nick, mode) => {
      const old = dropLeaves(code);   // 又要进这个房间：没送到的「离开」作废；没进成再放回去接着补
      return patient(() => request('POST', 'join', { body: Object.assign(mine(), { code, nick, deviceId: deviceId(), mode: mode || 'play' }), timeoutMs: 20000 }))
        .catch((e) => { old.forEach((x) => leave(x.code, x.token, x.v, x.heir)); throw e; });
    },
    act: (code, token, action, body) => request('POST', action, { code, token, body, timed: true, timeoutMs: 12000 }),
    // 「反馈」整局发上去（单机、打完的局）；联机正打着的那一局走 act('fb')，别家的牌服务器自己拿
    fb: (body) => request('POST', 'fb', { body, timeoutMs: 12000, keep: true }),
    // 盘终房主直接再来一盘（= 回到房间 + 开始，座位和机器人不变；2026-11-22 新后端才有）。结算页的按钮等版式挑定后再接：onlineAct('again')
    again: (code, token) => request('POST', 'again', { code, token, timed: true, timeoutMs: 12000 }),
    rtt,
    ping,
    teamOk: () => teamOk,
    // 叫醒服务器：fly 机器没人用时会停掉，冷启动 2–3 秒；点开「联机」就先随便敲一下门，等真建房 / 进房时它已经醒了
    // 用 ping 敲（不碰数据库），顺便问到服务器认不认网址里的 token
    warm: () => { tkAsked = true; return ping(); },
    // fx：牌桌互动（道具 / 说一句）的序号；带上它，有新互动时长轮询也会立刻回来（回应里 fx / fxSeq，房间没变时不带 state）
    // stall：上一条长轮询卡住、被我丢掉了，卡了多少毫秒（服务器记日志）
    // 只问一次现在的样子（回房间、主页面那张卡），10 秒没回音算没连上，别一直转圈。peek：只看一眼，别把我算成回到了房间（老服务器不认，照旧）
    once: (code, token, peek) => patient(() => request('GET', 'state', { code, token, query: Object.assign({ since: '0' }, peek ? { peek: '1' } : {}), timeoutMs: 10000 })),
    // ps：我手里那份视图画的是第几次「谁在线」；路上丢了一份、或者两次之间有人回来，服务器一比就知道要不要马上给新的（不带 = 首次）
    state: (code, token, since, signal, fx, stall, ps) => request('GET', 'state', { code, token, query: Object.assign({ since: String(since || 0) }, fx == null ? {} : { fx: String(fx) }, stall > 0 ? { stall: String(Math.round(stall)) } : {}, ps ? { ps: String(ps) } : {}), signal }),
  };
})();
