/* 拱猪 · 匿名运营数据（window.GongzhuTrack，2026-12-10 用户要：兑换码、签到、任务、转化留存、新手教程漏斗、松露流水）
 * 页面里发生的几件事记成小事件，攒一批发给 zircon-urge（/api/gongzhu?action=ev），训练场 ~/gongzhu-rl/human/pull-ev.js 取走分析。
 * 每批 = { v, pid, sid, ver, ev: [[名字, 打开页面后第几秒, {小字段}], ...] }：
 *   pid 跟真人对局日志 gongzhu-hlog.js 同一个匿名编号（设备号哈希的哈希，反推不出设备号），所以运营数据能和对局对上；
 *   sid 每次打开页面随机一个。不带昵称、头像、设备号、网址、IP；服务器只记到小时。
 * 浏览器开了「请勿追踪 / GPC」、本机调试（localhost）都不发。
 * 事件一览（字段名都很短，省流量）：
 *   open  打开页面 {f 来源 ?from=, cd 带了 ?gzcode= 的码, wx 微信里打开, nw 这台设备第一次来, ds 距上次打开几天, no 第几次打开, pwa 装到桌面}
 *   st    当时的状态快照 {ac 登录了账号, vp 是会员, c 松露, sk 连签天数, sg 今天签了没, tr 任务达成没领, tc 任务已领, g 打完几盘, tb 学完新手教程, ta 学完进阶教程}
 *   cv    主页点了哪个键 {k}
 *   me    （2026-12-28 起不再单发空的 me，签到 / 任务页看下面的 pg）
 *   me    带 pg 字段 = 打开了哪个整页（2026-12-28 用户要长期数据；和登录流程一样借用服务器已认的 me，不用改后端）：
 *         {pg sign 签到 / task 任务 / medal 勋章 / stat 战绩 / led 流水 / shop 商店 / vc 会员中心 / gain 收益明细 / dh 兑换中心 / new 新手 / set 设置 / tut 教程 / rv 复盘 / menu 菜单, fr 从哪个整页上打开的}
 *         答：入口有没有人点；进了签到 / 任务页的人里多少真签了、真领了（和 led 对）
 *   me    带 sp 字段 = 商店里的一步（gongzhu-shop-pv.js），c = 哪一类（back 牌背 / felt 桌布 / face 牌面 / frame 头像框 / emo 互动 / vip 会员），w = 哪一件，p = 价钱：
 *         {sp tab 看了哪一栏 | see 点开看了哪一件（一趟商店里同一件只记一次）| full 全屏预览 | ask 弹出购买窗（tb 1 = 在牌桌上点的）
 *          | buy 买成了 | lack 猪币不够没买成 | use 换上了已有的}
 *         答：新上架的有没有人看、卡在看 / 问价 / 钱不够哪一步
 *   me    带 own 字段 = 站长自己人的设备（1 / 2，只比对名字的指纹，不传名字），报表里单列
 *   UI 改版前后怎么比：每批都带 ver = 'b' + 这一版上线的时间（秒），按它切开就行，不用另加版本号
 *   me    带 lg 字段的是登录流程（2026-12-22 用户要；借用服务器已认的 me，不用改后端）。只记走到哪步，绝不记邮箱 / 验证码 / 账号：
 *         {lg see 看到「注册 / 游客」二选一 | guest 选了游客 | open 登录弹层打开 {f entry 从二选一 / other 别处}
 *          | mail 发验证码 / code 验证码登录 / goog 谷歌登录 / hand 换浏览器接着玩，都带 {ok 1/0, e 错误码, n 这次打开页面第几次, ms 等了多少毫秒, nw 1 刚注册 / 0 老账号}
 *          | away 弹层开着时切走 | shut 没登上就关掉，这两个带 {s mail 还没发码 / code 等着填码, t 弹层开了几秒} | out 退出账号}
 *   led   松露流水一笔 {w 原因, n 增减, b 之后余额}
 *   code  兑换码 {ok 1 成功 / 0 没这个码 / 2 领过了 / 3 过期, c 成功时的码}
 *   tut   教程 {k basic/adv/short, a start/step/skip/quit/done/leave, s 第几段讲解, tr 第几墩}
 *   g0 / g1  单机开一盘 {t 场次, n 局数, f 门票} / 一盘打完 {m solo/net, t 场次, rk 名次, r 局数}；组队（单机）两条都带 m: team，g1 不写名次，写 w 我方赢没赢 1/0
 *   hide  离开页面（切走 / 关掉）{s 这次待了几秒} */
(function (root) {
  'use strict';
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const URL = root.GONGZHU_EV_URL || (LOCAL ? '' : 'https://zircon-urge.fly.dev/api/gongzhu?action=ev');   // GONGZHU_EV_URL：本机验收时指到本地服务器
  // 自动化测试的浏览器（Playwright 之类）不发，免得测试混进真人数据；测埋点本身时写 GONGZHU_EV_URL
  const OFF = !URL || (navigator.webdriver === true && !root.GONGZHU_EV_URL) || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || root.doNotTrack === '1';
  const KEY = 'gz.trk.v1';
  const DAY = 86400000;
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
  const build = (() => {
    const s = document.querySelector('script[src*="gongzhu-ai.js"]');
    const m = s && /[?&]v=(\d+)/.exec(s.src);
    return m ? 'b' + m[1] : 'dev';
  })();
  const rid = () => Array.from({ length: 12 }, () => '0123456789abcdef'[(Math.random() * 16) | 0]).join('');
  const SID = rid(), T0 = Date.now();
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  const sha = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(hex);
  let PID = null, pidReady = null;
  try {
    const did = String((root.GongzhuNet && root.GongzhuNet.deviceId()) || '').trim().slice(0, 64);
    if (!OFF && did.length >= 6 && root.crypto && crypto.subtle) pidReady = sha('gongzhu-device\0' + did).then((d) => sha('gongzhu-hlog-pid\0' + d.slice(0, 32))).then((p) => { PID = p.slice(0, 12); }).catch(() => {});
  } catch (_) { /* 没有 Web Crypto：不带编号照发 */ }

  let q = [], timer = 0, snapFn = null;
  const clean = (o) => {
    const out = {};
    if (o) for (const k in o) {
      const v = o[k];
      if (typeof v === 'boolean') out[k] = v ? 1 : 0;
      else if (typeof v === 'number' && isFinite(v)) out[k] = Math.round(v);
      else if (typeof v === 'string' && v) out[k] = v.slice(0, 24);
    }
    return out;
  };
  function ev(name, props) {
    if (OFF) return;
    q.push([name, Math.round((Date.now() - T0) / 1000), clean(props)]);
    if (q.length >= 40) flush();
    else if (!timer) timer = setTimeout(flush, 15000);
  }
  function flush(beacon) {
    clearTimeout(timer); timer = 0;
    if (OFF || !q.length) return;
    const body = JSON.stringify({ v: 1, pid: PID, sid: SID, ver: build, ev: q.splice(0, 40) });
    try {
      if (beacon && navigator.sendBeacon && navigator.sendBeacon(URL, new Blob([body], { type: 'text/plain' }))) { /* 交给浏览器 */ }
      else fetch(URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true }).catch(() => {});
    } catch (_) { /* 离线 */ }
    if (q.length) timer = setTimeout(flush, 1000);
  }
  function snap() {
    if (!snapFn) return;
    try { const s = snapFn(); if (s) ev('st', s); } catch (_) { /* 快照取不到不要紧 */ }
  }

  // 打开页面：来源 ?from=（读完从地址栏抹掉，免得转发出去的链接还带着）、兑换码链接、微信、第一次来 / 隔了几天回来
  function open() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { /* 无痕 */ }
    const nw = !st;
    let seenBefore = false;
    try { seenBefore = !!(localStorage.getItem('gz.mepv.v1') || localStorage.getItem('gz.settings.v1')); } catch (_) { /* */ }
    const d = today(), ds = st && st.last >= 0 ? d - st.last : -1;
    const n = ((st && st.n) || 0) + 1;
    try { localStorage.setItem(KEY, JSON.stringify({ first: st ? st.first : d, last: d, n })); } catch (_) { /* 无痕 */ }
    const qs = new URLSearchParams(location.search);
    const f = String(qs.get('from') || '').replace(/[^\w-]/g, '').slice(0, 16);
    if (qs.has('from')) {
      qs.delete('from');
      try { history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash); } catch (_) { /* */ }
    }
    const cd = String(qs.get('gzcode') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
    let pwa = false;
    try { pwa = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (_) { /* */ }
    ev('open', { f, cd, wx: /MicroMessenger/i.test(navigator.userAgent), nw: nw && !seenBefore, ds, no: n, pwa });
  }

  // 登录流程漏斗（字段见文件头）：只包一层 SiteAuth 的方法、看着弹层开关，不碰 gongzhu-acct-pv.js / auth.js。出任何错都不影响登录
  let loginAway = null;
  function watchLogin() {
    const A = root.SiteAuth, ov = document.getElementById('sa-overlay'), html = document.documentElement;
    if (!A || !ov) return;
    const lg = (k, p) => ev('me', Object.assign({ lg: k }, p));
    const cnt = {};
    let entryAt = 0, openAt = 0, stage = 'mail', done = false, seen = false;
    const wrap = (name, k) => {
      const fn = A[name];
      if (typeof fn !== 'function') return;
      A[name] = async function () {
        const t0 = Date.now();
        const n = cnt[k] = (cnt[k] || 0) + 1;
        const rec = (r, e) => {
          try {
            const p = { ok: !!(r && r.ok), n, ms: Date.now() - t0 };
            if (!p.ok) p.e = String(e || (r && r.error) || 'failed').replace(/[^\w-]/g, '').slice(0, 24) || 'failed';
            else if (k === 'mail') stage = 'code';
            else { done = true; const c = Number(r.user && r.user.createdAt); if (c > 0) p.nw = Date.now() - c < 180000; }
            lg(k, p);
          } catch (_) { /* 记不上不要紧 */ }
        };
        let r;
        try { r = await fn.apply(this, arguments); } catch (err) { rec(null, 'network'); throw err; }
        rec(r);
        return r;
      };
    };
    wrap('requestEmailCode', 'mail'); wrap('verifyEmailCode', 'code'); wrap('loginWithGoogle', 'goog'); wrap('useSession', 'hand');
    const logout = A.logout;
    if (typeof logout === 'function') A.logout = function () { lg('out'); return logout.apply(this, arguments); };
    const secs = () => (Date.now() - openAt) / 1000;
    const onOverlay = () => {
      const on = ov.classList.contains('open');
      if (on && !openAt) { openAt = Date.now(); stage = 'mail'; done = false; lg('open', { f: Date.now() - entryAt < 1500 ? 'entry' : 'other' }); }
      else if (!on && openAt) { if (!done) lg('shut', { s: stage, t: secs() }); openAt = 0; }
    };
    const onEntry = () => { if (!seen && html.classList.contains('gzac-choosing')) { seen = true; lg('see'); } };
    new MutationObserver(onOverlay).observe(ov, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(onEntry).observe(html, { attributes: true, attributeFilter: ['class'] });
    onOverlay(); onEntry();
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-ent]');
      if (!b) return;
      if (b.dataset.ent === 'guest') lg('guest'); else entryAt = Date.now();
    }, true);
    loginAway = () => { if (openAt && !done) lg('away', { s: stage, t: secs() }); };
  }

  // 整页（body 底下的 .gzmp）一打开记一条：盯着 body 的直接子元素，以后加新整页在 PAGES 里补一行就行
  const PAGES = [['gzvc', 'vc'], ['gzgn', 'gain'], ['gzsh-shop', 'shop'], ['gzlg', 'led'], ['gzdh', 'dh'], ['gzrc-s', 'stat'], ['gzrc', 'medal'], ['gzrv', 'rv'], ['gznw', 'new'], ['is-set', 'set'], ['gzst', 'tut'],
    ['is-v-sign', 'sign'], ['is-v-task', 'task'], ['is-v-medal', 'medal']];
  const pageOf = (n) => { const p = PAGES.find(([c]) => n.classList.contains(c)); return p ? p[1] : 'other'; };
  function watchPages() {
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (!n.classList || !n.classList.contains('gzmp')) return;
      const under = [...document.querySelectorAll('body > .gzmp.is-on')].filter((x) => x !== n).pop();
      ev('me', { pg: pageOf(n), fr: under ? pageOf(under) : '' });
    }))).observe(document.body, { childList: true });
  }
  // 站长自己人的设备：名字的指纹对上就记一次
  const OWN = [2021551365, 508018887];
  let owned = false;
  function own(nick) {
    if (owned || !nick) return;
    let h = 2166136261;
    for (const c of String(nick)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    const i = OWN.indexOf(h);
    if (i >= 0) { owned = true; ev('me', { own: i + 1 }); }
  }

  if (!OFF) {
    open();
    try { watchPages(); } catch (_) { /* 记不上不要紧 */ }
    try { watchLogin(); } catch (_) { /* 记不上不要紧 */ }
    // 等编号算好再发第一批（一般几毫秒）；页面一藏起来（切走 / 锁屏 / 关掉）马上用 sendBeacon 发
    if (pidReady) pidReady.then(() => setTimeout(flush, 3000));
    let shownAt = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (root.GongzhuTrack && root.GongzhuTrack.onHide) { try { root.GongzhuTrack.onHide(); } catch (_) { /* */ } }
        if (loginAway) loginAway();
        snap();
        ev('hide', { s: (Date.now() - shownAt) / 1000 });
        flush(true);
      } else shownAt = Date.now();
    });
    root.addEventListener('pagehide', () => flush(true));
  }

  root.GongzhuTrack = {
    ev,
    flush,
    own,
    // gongzhu-me-pv.js 装好后登记状态快照，装好时先拍一张
    setSnap(fn) { snapFn = fn; snap(); },
    onHide: null,
    off: OFF,
  };
})(typeof window !== 'undefined' ? window : this);
