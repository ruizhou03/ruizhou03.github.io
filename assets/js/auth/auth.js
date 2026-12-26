/* SiteAuth —— 全站统一账号前端模块。
 * 挂在 window.SiteAuth，所有页面（博客 + 百宝箱）共用一个登录态。
 * 新账号由邮件验证码或已验签的 Google 身份创建；本站不再接受或保存登录密码。
 * 短期 access token 与一次性 refresh token 暂存 localStorage；登录后所有受保护请求
 * 用 authedFetch 自动带 Authorization，并在 access 过期时轮换 refresh token。
 * 与小游戏的 gs.did.v1 / 文末点赞的 rxn-uid 解耦：登录后调 claim 把这台设备的
 * 历史数据认领到账号名下（首次登录自动认领）。
 */
(function () {
  'use strict';

  var API = 'https://zircon-urge.fly.dev/api';
  var K_TOKEN = 'site.auth.token.v1';
  var K_REFRESH = 'site.auth.refresh.v1';
  var K_USER = 'site.auth.user.v1';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  var listeners = [];
  function emit() {
    var u = SiteAuth.getUser();
    listeners.forEach(function (cb) { try { cb(u); } catch (e) {} });
  }

  function setSession(token, user, refreshToken) {
    if (token) lsSet(K_TOKEN, token);
    if (refreshToken) lsSet(K_REFRESH, refreshToken);
    else if (refreshToken === '') lsDel(K_REFRESH);
    if (user) lsSet(K_USER, JSON.stringify(user));
    emit();
  }

  function clearSession() {
    lsDel(K_TOKEN);
    lsDel(K_REFRESH);
    lsDel(K_USER);
    restoreAnonIdentity();   // 还原匿名身份（登出/登录态失效时）
    emit();
  }

  // 取本机各处历史身份，登录后上报认领
  function deviceIdentity() {
    return {
      did: lsGet('gs.did.v1') || '',
      rxnUid: lsGet('rxn-uid') || '',
    };
  }

  // ── 身份采用（Phase 5：百宝箱打通）──
  // 登录后把各处"设备身份"统一切成账号身份(accountId)，于是所有按设备 id 存的工具
  // 自动按账号存、跨设备同步；登出时还原匿名身份。覆盖三套独立的设备 id：
  //   gs.did.v1            —— 20+ games-shell 小游戏（排行榜/续局/对战）
  //   tool.pet-food.deviceId —— 宠物中心
  //   rxn-uid              —— 文末表情点赞
  // gs.nick.v1（昵称）单独切成账号昵称。
  var ADOPT_FLAG = 'gs.id.adopted.v1';
  var DEVICE_KEYS = [
    { key: 'gs.did.v1', bak: 'gs.did.anon.v1' },
    { key: 'tool.pet-food.deviceId', bak: 'pf.deviceId.anon.v1' },
    { key: 'rxn-uid', bak: 'rxn-uid.anon.v1' },
  ];
  function adoptAccountIdentity(user) {
    if (!user || !user.accountId) return;
    var acc = user.accountId;
    // 逐个 key 独立备份：仅当"该 key 还没备份过"且"当前值不是账号 id"时才备份当前值，
    // 再覆盖为 accountId。这样即使后来往列表里新增 key（如 pet-food），也不会无备份覆盖。
    DEVICE_KEYS.forEach(function (m) {
      var cur = lsGet(m.key);
      if (lsGet(m.bak) === null && cur !== acc) lsSet(m.bak, cur || ''); // 空串=原本无
      lsSet(m.key, acc);
    });
    if (lsGet('gs.nick.anon.v1') === null && lsGet('gs.nick.v1') !== (user.nick || '')) {
      lsSet('gs.nick.anon.v1', lsGet('gs.nick.v1') || '');
    }
    if (user.nick) lsSet('gs.nick.v1', user.nick);
    lsSet(ADOPT_FLAG, '1');
  }
  function restoreAnonIdentity() {
    if (lsGet(ADOPT_FLAG) !== '1') return;
    DEVICE_KEYS.forEach(function (m) {
      var v = lsGet(m.bak);
      if (v) lsSet(m.key, v); else lsDel(m.key);   // 原本无 → 删除让其重新生成
      lsDel(m.bak);
    });
    var n = lsGet('gs.nick.anon.v1');
    if (n) lsSet('gs.nick.v1', n); else lsDel('gs.nick.v1');
    lsDel('gs.nick.anon.v1'); lsDel(ADOPT_FLAG);
  }

  // 向 /me 复核某张 token 是否真的失效。仅当明确收到 401 才算失效（返回 true）；
  // 网络错误 / 其它状态一律当作"仍然有效"（返回 false），避免误登出。
  async function tokenRevokedLive(token) {
    if (!token) return false;
    try {
      var res = await fetch(API + '/auth?action=me', { headers: { 'Authorization': 'Bearer ' + token } });
      return res.status === 401;
    } catch (e) { return false; }
  }

  // 同一页面只允许一个 refresh 请求在飞；跨标签页时再比较 localStorage 中的
  // refresh token，避免另一个标签已经轮换成功后，本标签的重放 401 误清新会话。
  // 后端另有 30 秒轮换宽限窗（同一张旧 token 重放拿到同一对新 token）；这里是第二道保险：
  // 收到 401 后先等一小会儿、反复重读 localStorage——赢的那个标签可能还没来得及写入新 token。
  var refreshPromise = null;
  // 请求还在路上，人已经退出 / 登了别的账号：晚到的回信是上一个账号的，不能写回来，更不能拿新账号的票去重发上一个账号的请求（2026-12-26 测试查出）
  function who() { var u = SiteAuth.getToken() && SiteAuth.getUser(); return (u && u.accountId) || ''; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function newerSessionFromOtherTab(attempted, maxWaitMs) {
    var deadline = Date.now() + (maxWaitMs || 0);
    for (;;) {
      var cur = lsGet(K_REFRESH);
      if (cur && cur !== attempted && SiteAuth.getToken()) return SiteAuth.getToken();
      if (!cur && !SiteAuth.getToken()) return null;   // 已被别处明确登出
      if (Date.now() >= deadline) return null;
      await sleep(150);
    }
  }
  async function rotateAccessToken() {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async function () {
      var attempted = lsGet(K_REFRESH), me = who();
      if (!attempted) return { ok: false, definitive: false };
      try {
        var res = await fetch(API + '/auth?action=refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: attempted }),
        });
        var data = null;
        try { data = await res.json(); } catch (e) {}
        if (who() !== me) return { ok: false, definitive: !who() };
        if (res.ok && data && data.token && data.refreshToken && data.user) {
          setSession(data.token, data.user, data.refreshToken);
          return { ok: true, token: data.token };
        }
        if (res.status === 401) {
          var newerToken = await newerSessionFromOtherTab(attempted, 1500);
          if (who() && who() !== me) return { ok: false, definitive: false };
          if (newerToken) return { ok: true, token: newerToken };
          clearSession();
          return { ok: false, definitive: true };
        }
      } catch (e) {}
      return { ok: false, definitive: false };
    })();
    try { return await refreshPromise; }
    finally { refreshPromise = null; }
  }

  async function post(path, body, withAuth) {
    var did = lsGet('gs.did.v1');
    async function send(token) {
      var headers = { 'Content-Type': 'application/json' };
      if (withAuth && token) headers['Authorization'] = 'Bearer ' + token;
      if (did) headers['X-Device-Id'] = did;
      return fetch(API + path, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body || {}),
      });
    }
    var t = withAuth ? SiteAuth.getToken() : '';
    var res = await send(t);
    if (withAuth && res.status === 401 && lsGet(K_REFRESH)) {
      var rotated = await rotateAccessToken();
      if (rotated.ok) res = await send(rotated.token);
    }
    var data = null;
    try { data = await res.json(); } catch (e) {}
    return { ok: res.ok, status: res.status, data: data || {} };
  }

  // 手机空间快满时，会话只写进去一半，看着像点了登录没反应，还可能把游客的设备号弄丢（2026-12-26 测试查出）：先试写一份一样大的，写不下就不登录
  function hasRoom(d) {
    var k = 'site.auth.room';
    try { localStorage.setItem(k, new Array(2000 + (d.token + (d.refreshToken || '') + JSON.stringify(d.user || '')).length).join('0')); localStorage.removeItem(k); return true; }
    catch (e) { lsDel(k); return false; }
  }

  // 登录/验证成功后：存 session + 认领本机设备数据（失败不阻塞登录）
  async function afterAuth(r) {
    if (!r.ok || !r.data.token) {
      return { ok: false, error: (r.data && r.data.error) || 'auth_failed', status: r.status };
    }
    // 「重新登录」某个账号，登上的却是另一个（邮箱是别的账号的，比如只在百变小咪注册过）：不换过去，老号原样留着（2026-12-26 刁钻测试）
    var only = SiteAuth.expect || SiteAuth.binding;
    if (only && (r.data.user || {}).accountId !== only) {
      fetch(API + '/auth?action=logout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + r.data.token }, body: '{}' }).catch(function () {});   // 刚开的那个会话用不上，关掉
      return { ok: false, error: 'email_taken', status: r.status };
    }
    if (!hasRoom(r.data)) return { ok: false, error: 'storage_full', status: r.status };
    lsDel(K_SENT);
    if (SiteAuth.takeover) return SiteAuth.takeover(r.data);   // 拱猪「切换账号 → 其他账号」：现在的账号先不动，登录成功了由那边整个换过去
    setSession(r.data.token, r.data.user, r.data.refreshToken || '');
    // 认领是 best-effort，不该挡在登录关键路径上：fire-and-forget，让弹窗能立刻关。
    // 必须在 adopt 之前发起——post() 同步读取匿名 gs.did.v1 作 X-Device-Id（在首个 await 前），
    // 之后再 adopt 覆写成 accountId，已发出的请求头不受影响。
    try {
      var ident = deviceIdentity();   // 用当前(匿名)did 上报认领，须在采用前
      if (ident.did || ident.rxnUid) post('/auth?action=claim', ident, true).catch(function () {});
    } catch (e) {}
    adoptAccountIdentity(r.data.user);  // 切成账号身份（联网工具跨设备同步）
    return { ok: true, user: r.data.user };
  }

  /* 验证码的次数上限，照服务器的来（lib/email-login.js）：同一个邮箱 15 分钟最多寄 3 封；30 分钟里填错 5 次就锁住，填对也不认、也不再寄。
   * 服务器为了不泄露邮箱的情况，超了照样回「已发送」：玩家看着「验证码已发送」干等，收到的旧码又怎么填都不对（2026-12-26 刁钻测试）。
   * 所以在本机数着，超了就直说要等几分钟，不去问服务器 */
  var K_CODES = 'site.auth.codes', CODE_MAX = { s: [3, 15], f: [5, 30] };
  function codeBook() {
    var b = {}, now = Date.now(); try { b = JSON.parse(lsGet(K_CODES)) || {}; } catch (e) {}
    Object.keys(b).forEach(function (m) { ['s', 'f'].forEach(function (k) { var x = b[m][k]; if (x && !(now - x[0] >= 0 && now - x[0] < CODE_MAX[k][1] * 60000)) delete b[m][k]; }); if (!b[m].s && !b[m].f) delete b[m]; });
    return b;
  }
  function codeCount(email, k) {   // k：s = 寄了一封，f = 填错一次，'' = 登上了，填错的清零（寄过几封照样算着，服务器也是）
    var b = codeBook(), m = String(email || '').trim().toLowerCase(), x = b[m] || (b[m] = {});
    if (!k) delete x.f; else x[k] = [x[k] ? x[k][0] : Date.now(), (x[k] ? x[k][1] : 0) + 1];
    lsSet(K_CODES, JSON.stringify(b));
  }
  /* 码寄出去了、登录框还开着，人去邮箱里看码，回来时页面被系统重开了（微信、内存小的手机常这样）：记着寄给谁，再点登录直接停在填码那一步。
   * 原来要从头再寄一封，再去看、又被重开，一直登不上（2026-12-26 刁钻测试第十轮）。自己关掉登录框、登上了就不记了；10 分钟 = 验证码的有效期 */
  var K_SENT = 'site.auth.sent';
  // 同一个网络里点登录的次数太多（一屋子人、公司的网），服务器一会儿不收：说清楚要等几分钟，别说「出错了，再试一次」让人一直点
  function tooMany(r) { return r.status === 429 ? { ok: false, error: 'too_many', status: 429, wait: Math.max(1, Math.ceil(((r.data && r.data.retryAfter) || 600) / 60)) } : null; }
  function codeBlock(email, verify) {
    var x = codeBook()[String(email || '').trim().toLowerCase()] || {}, hit = function (k) { return x[k] && x[k][1] >= CODE_MAX[k][0] ? Math.max(1, Math.ceil((x[k][0] + CODE_MAX[k][1] * 60000 - Date.now()) / 60000)) : 0; };
    var f = hit('f'), s = verify ? 0 : hit('s');
    return f ? { ok: false, error: 'code_locked', wait: f } : s ? { ok: false, error: 'send_limited', wait: s } : null;
  }
  function needBind() { var me = SiteAuth.getUser(); return !SiteAuth.takeover && !!(me && me.gzPassword && !me.email && SiteAuth.getToken()); }
  // 开着「绑定邮箱」的时候登录没了（在别的手机改了密码 / 另一页退出了）：别往下走成注册新号，请他先登录（2026-12-26 刁钻测试）
  function bindLost() { return !!SiteAuth.binding && ((SiteAuth.getUser() || {}).accountId !== SiteAuth.binding || !SiteAuth.getToken()); }
  // 这个账号在别的手机上已经绑过邮箱了：本机记下来，再打开就不请他绑了
  function noteEmail(r) { if (r.data && r.data.error === 'has_email' && r.data.user && (SiteAuth.getUser() || {}).accountId === r.data.user.accountId) lsSet(K_USER, JSON.stringify(r.data.user)); return r; }
  var SiteAuth = {
    getToken: function () { return lsGet(K_TOKEN); },
    getRefreshToken: function () { return lsGet(K_REFRESH); },
    getUser: function () {
      var raw = lsGet(K_USER);
      if (!raw) return null;
      try { return JSON.parse(raw); } catch (e) { return null; }
    },
    isLoggedIn: function () { return !!SiteAuth.getToken(); },
    // 换个浏览器接着玩（拱猪：/auth?action=handoff-claim 回的会话）：跟登录成功一样存会话、切身份
    useSession: function (data) { return afterAuth({ ok: true, status: 200, data: data || {} }); },

    /* 拱猪「切换账号」（2026-12-22）：这台设备上登录过几个账号，点一下换过去。
     * idle：等正在路上的换票回来（不然它回来时会把旧账号的会话写回去）。
     * swapSession：直接换成 data 那个会话；data 为空 = 换回本机的游客号 did。不走 afterAuth——不认领设备号，别把上一个账号 / 游客的历史并过去；
     * 也不通知 onChange，调用方写完存档马上刷新页面 */
    takeover: null,
    known: false,   // 只登已有的账号（拱猪「忘记密码」「重新登录」）：邮箱 / Google 没绑过账号时服务器回 no_account，不注册新号
    binding: '',   // 正在给这个账号绑邮箱（拱猪「绑定邮箱」）：只绑到它上面，绝不登进 / 注册别的账号
    expect: '',   // 只登这一个账号（拱猪「重新登录」、点清单里登录过期的号）：登上的是别的号就回 email_taken
    idle: function () { return refreshPromise ? refreshPromise.catch(function () {}) : Promise.resolve(); },
    swapSession: function (data, did) {
      lsDel('site.auth.checkin.v1');   // 每日签到按日期去重，换了人要各签各的
      if (data) {
        DEVICE_KEYS.forEach(function (m) { if (lsGet(m.bak) === null && /^a_/.test(lsGet(m.key) || '')) lsSet(m.bak, ''); });   // 别把上一个账号的号当成游客号备份下来
        lsSet(K_TOKEN, data.token);
        if (data.refreshToken) lsSet(K_REFRESH, data.refreshToken); else lsDel(K_REFRESH);
        lsSet(K_USER, JSON.stringify(data.user));
        adoptAccountIdentity(data.user);
      } else {
        lsDel(K_TOKEN); lsDel(K_REFRESH); lsDel(K_USER);
        restoreAnonIdentity();
        if (did) lsSet('gs.did.v1', did);
      }
    },

    onChange: function (cb) {
      if (typeof cb === 'function') {
        listeners.push(cb);
        try { cb(SiteAuth.getUser()); } catch (e) {}
      }
      return function () { listeners = listeners.filter(function (f) { return f !== cb; }); };
    },

    // 刚寄过码、还能填的邮箱：{ email, ago 秒, known 是从「忘记密码」这类找回老号的入口寄的 }，没有 = null；sentTo(false) = 不记了
    sentTo: function (keep) {
      if (keep === false) { lsDel(K_SENT); return null; }
      var x = null; try { x = JSON.parse(lsGet(K_SENT)); } catch (e) {}
      var ago = x && x.m ? (Date.now() - x.t) / 1000 : -1;
      return ago >= 0 && ago < 600 ? { email: x.m, ago: ago, known: !!x.k } : null;
    },

    requestEmailCode: async function (email) {
      var no = codeBlock(email); if (no) return no;
      // 从哪个游戏登录：服务器按它换验证码邮件的图标 / 名字 / 入口（2026-12-17）
      var path = location.pathname, app = /\/toolbox\/gongzhu\//.test(path) ? 'gongzhu' : /\/toolbox\/puffcat\//.test(path) ? 'puffcat' : '';
      // 发之前就记下：点完马上切去邮箱、网页没等到回信就被重开的，信照样会到，回来也要能接着填。没发成再退回原样
      var was = lsGet(K_SENT), r;
      lsSet(K_SENT, JSON.stringify({ m: String(email).trim().toLowerCase(), t: Date.now(), k: SiteAuth.known ? 1 : 0 }));
      var undo = function () { if (was && lsGet(K_SENT)) lsSet(K_SENT, was); else lsDel(K_SENT); };
      try { r = await post('/auth?action=request-email-code', app ? { email: email, app: app } : { email: email }); } catch (e) { setTimeout(undo, 500); throw e; }   // 晚一点退：网页正被关掉时请求也会报错，那时信多半已经寄出，记着的不能删
      if (!r.ok) undo();
      if (r.ok || r.status === 503) codeCount(email, 's');
      if (!r.ok) return tooMany(r) || { ok: false, error: (r.data && r.data.error) || 'failed', status: r.status };
      return { ok: true };
    },

    verifyEmailCode: async function (email, code) {
      // 拱猪号 + 密码的账号（没邮箱）来验证邮箱 = 把邮箱绑到这个号上（2026-12-22；邮箱已是别的账号的，服务器回 email_taken，不会换过去）
      if (bindLost()) return { ok: false, error: 'login_required' };
      var no = codeBlock(email, true); if (no) return no;
      var bind = needBind();
      var r = await post('/auth?action=verify-email-code', bind ? { email: email, code: code, bind: true } : SiteAuth.known ? { email: email, code: code, known: true, expect: SiteAuth.expect } : { email: email, code: code }, bind);
      if (r.status === 401 && r.data.error === 'invalid_or_expired_code') { codeCount(email, 'f'); no = codeBlock(email, true); if (no) return no; }
      if (r.ok) codeCount(email, '');
      return tooMany(r) || afterAuth(noteEmail(r));
    },

    // 用 Google ID token 登录，或在首次验证时创建账号。
    loginWithGoogle: async function (idToken) {
      if (bindLost()) return { ok: false, error: 'login_required' };
      var bind = needBind();   // 只有拱猪号 + 密码的账号点 Google = 绑到这个号上，不是登录别的号
      var r = await post('/auth?action=google', bind ? { idToken: idToken, bind: true } : SiteAuth.known ? { idToken: idToken, known: true, expect: SiteAuth.expect } : { idToken: idToken }, bind);
      return tooMany(r) || afterAuth(noteEmail(r));
    },

    // 已验证邮箱的账号可以再关联同名 Google 身份；后端按稳定 sub 绑定。
    linkGoogle: async function (idToken) {
      var r = await post('/auth?action=link-google', { idToken: idToken }, true);
      return afterAuth(r);
    },

    logout: async function () {
      try { if (SiteAuth.getToken()) await post('/auth?action=logout', {}, true); }
      catch (e) {}
      clearSession();
      return { ok: true };
    },

    // 更新资料：{ nick?, bio?, avatar? }。成功后刷新本地 user 缓存 + 同步昵称到小游戏身份，
    // 触发 onChange 让导航头像/账号页即时重渲染。
    updateProfile: async function (fields) {
      var me = who();
      var r = await post('/auth?action=profile', fields || {}, true);
      if (!r.ok || !r.data || !r.data.user || who() !== me) {
        return { ok: false, error: (r.data && r.data.error) || 'update_failed' };
      }
      setSession(null, r.data.user);
      if (r.data.user.nick) lsSet('gs.nick.v1', r.data.user.nick);
      return { ok: true, user: r.data.user };
    },

    // 邮件订阅与账号注册分离：两个 Topic 默认关闭，只在用户主动操作后更新。
    getSubscriptions: async function () {
      var res = await SiteAuth.authedFetch(API + '/subscriptions?action=me');
      var data = null; try { data = await res.json(); } catch (e) {}
      if (!res.ok || !data || !data.preferences) {
        return { ok: false, error: (data && data.error) || 'load_failed' };
      }
      return { ok: true, preferences: data.preferences };
    },

    updateSubscriptions: async function (fields) {
      var r = await post('/subscriptions?action=update', fields || {}, true);
      if (!r.ok || !r.data || !r.data.preferences) {
        return { ok: false, error: (r.data && r.data.error) || 'update_failed' };
      }
      return { ok: true, preferences: r.data.preferences, pending: r.status === 202 };
    },

    // 导出当前账号的全部数据（返回对象，由调用方生成下载）。
    exportData: async function () {
      var res = await SiteAuth.authedFetch(API + '/me?action=export');
      if (!res.ok) return { ok: false };
      var d = null; try { d = await res.json(); } catch (e) {}
      return d && d.ok ? { ok: true, data: d.data } : { ok: false };
    },

    // 注销账号：成功后清本地登录态（触发 onChange → 回到游客态）。
    deleteAccount: async function () {
      var r = await post('/auth?action=delete', {}, true);
      if (!r.ok) return { ok: false, error: (r.data && r.data.error) || 'failed' };
      clearSession();
      return { ok: true };
    },

    // 每日签到（+2；服务端每天只给一次）。本机按日期去重，避免每次访问都打接口。
    checkin: async function () {
      if (!SiteAuth.isLoggedIn()) return { ok: false };
      var today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
      if (lsGet('site.auth.checkin.v1') === today) return { ok: true, skipped: true };
      var me = who();
      var r = await post('/points?action=checkin', {}, true);
      if (r.ok && r.data && who() === me) {
        lsSet('site.auth.checkin.v1', today);
        var u = SiteAuth.getUser();
        if (u) { u.points = r.data.points; u.level = r.data.level; setSession(null, u); }  // 更新等级 → onChange
      }
      return r;
    },

    // 分享加分（+3，≤15/日）。调用方负责实际的复制/分享动作。
    share: async function (postId) {
      if (!SiteAuth.isLoggedIn()) return { ok: false };
      var me = who();
      var r = await post('/points?action=share', { post: postId || '' }, true);
      if (r.ok && r.data && who() === me) {
        var u = SiteAuth.getUser();
        if (u) { u.points = r.data.points; u.level = r.data.level; setSession(null, u); }
      }
      return r;
    },

    // 校验本地 access token；过期时先轮换一次性 refresh token，再重试 /me。
    refresh: async function () {
      var t = SiteAuth.getToken(), me = who();
      if (!t) return null;
      try {
        async function currentUser(token) {
          return fetch(API + '/auth?action=me', {
            headers: { 'Authorization': 'Bearer ' + token },
          });
        }
        var res = await currentUser(t);
        if (res.status === 401 && lsGet(K_REFRESH)) {
          var rotated = await rotateAccessToken();
          if (rotated.ok) res = await currentUser(rotated.token);
          else if (rotated.definitive) return null;
          else return SiteAuth.getUser();
        }
        if (who() !== me) return who() ? SiteAuth.getUser() : null;
        if (res.status === 401) { clearSession(); return null; }
        var data = await res.json();
        if (data && data.user && who() === me) { setSession(null, data.user); return data.user; }
      } catch (e) {}
      return SiteAuth.getUser();
    },

    // 受保护请求统一入口：自动带 Authorization + X-Device-Id；401 时先刷新并重试一次。
    authedFetch: async function (url, opts) {
      opts = opts || {};
      var did = lsGet('gs.did.v1');
      var full = url.indexOf('http') === 0 ? url : (API.replace(/\/api$/, '') + url);
      async function send(token) {
        var requestOpts = Object.assign({}, opts);
        var headers = Object.assign({}, opts.headers || {});
        if (token) headers['Authorization'] = 'Bearer ' + token;
        if (did && !headers['X-Device-Id']) headers['X-Device-Id'] = did;
        requestOpts.headers = headers;
        return fetch(full, requestOpts);
      }
      var t = SiteAuth.getToken();
      var res = await send(t);
      if (res.status === 401 && t && lsGet(K_REFRESH)) {
        var rotated = await rotateAccessToken();
        if (rotated.ok) return send(rotated.token);
        if (rotated.definitive) return res;
      }
      // 兼容切换前签发、没有 refresh token 的旧登录态：只在 /me 明确确认失效后清除。
      if (res.status === 401 && t && !lsGet(K_REFRESH) && await tokenRevokedLive(t)) clearSession();
      return res;
    },

    API_BASE: API,
  };

  window.SiteAuth = SiteAuth;

  // 启动时：已登录则确保账号身份生效（幂等），再后台静默校验 token
  if (SiteAuth.isLoggedIn()) {
    adoptAccountIdentity(SiteAuth.getUser());
    setTimeout(function () {
      SiteAuth.refresh().then(function () { if (SiteAuth.checkin) SiteAuth.checkin(); });
    }, 300);
  }
})();
