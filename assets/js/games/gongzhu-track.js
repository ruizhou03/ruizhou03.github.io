/* 拱猪 · 匿名运营数据（window.GongzhuTrack，2026-12-10 用户要：兑换码、签到、任务、转化留存、新手教程漏斗、松露流水）
 * 页面里发生的几件事记成小事件，攒一批发给 zircon-urge（/api/gongzhu?action=ev），训练场 ~/gongzhu-rl/human/pull-ev.js 取走分析。
 * 每批 = { v, pid, sid, ver, ev: [[名字, 打开页面后第几秒, {小字段}], ...] }：
 *   pid 跟真人对局日志 gongzhu-hlog.js 同一个匿名编号（设备号哈希的哈希，反推不出设备号），所以运营数据能和对局对上；
 *   sid 每次打开页面随机一个。不带昵称、头像、设备号、网址、IP；服务器只记到小时。
 * 浏览器开了「请勿追踪 / GPC」、本机调试（localhost）都不发。
 * 事件一览（字段名都很短，省流量）：
 *   open  打开页面 {f 来源 ?from=, cd 带了 ?gzcode= 的码, wx 微信里打开, nw 这台设备第一次来, ds 距上次打开几天, no 第几次打开, pwa 装到桌面}
 *   st    当时的状态快照 {c 松露, sk 连签天数, sg 今天签了没, tr 任务达成没领, tc 任务已领, g 打完几盘, tb 学完新手教程, ta 学完进阶教程}
 *   cv    主页点了哪个键 {k}
 *   me    打开「我的」
 *   led   松露流水一笔 {w 原因, n 增减, b 之后余额}
 *   code  兑换码 {ok 1 成功 / 0 没这个码 / 2 领过了 / 3 过期, c 成功时的码}
 *   tut   教程 {k basic/adv/short, a start/step/skip/quit/done/leave, s 第几段讲解, tr 第几墩}
 *   g0 / g1  单机开一盘 {t 场次, n 局数, f 门票} / 一盘打完 {m solo/net, t 场次, rk 名次, r 局数}
 *   hide  离开页面（切走 / 关掉）{s 这次待了几秒} */
(function (root) {
  'use strict';
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const URL = root.GONGZHU_EV_URL || (LOCAL ? '' : 'https://zircon-urge.fly.dev/api/gongzhu?action=ev');   // GONGZHU_EV_URL：本机验收时指到本地服务器
  const OFF = !URL || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || root.doNotTrack === '1';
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

  if (!OFF) {
    open();
    // 等编号算好再发第一批（一般几毫秒）；页面一藏起来（切走 / 锁屏 / 关掉）马上用 sendBeacon 发
    if (pidReady) pidReady.then(() => setTimeout(flush, 3000));
    let shownAt = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (root.GongzhuTrack && root.GongzhuTrack.onHide) { try { root.GongzhuTrack.onHide(); } catch (_) { /* */ } }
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
    // gongzhu-me-pv.js 装好后登记状态快照，装好时先拍一张
    setSnap(fn) { snapFn = fn; snap(); },
    onHide: null,
    off: OFF,
  };
})(typeof window !== 'undefined' ? window : this);
