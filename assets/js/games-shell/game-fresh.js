/* 游戏自动用上新版（2026-12-22，先给拱猪用；页面里放 id="zircon-assets" 的清单就能接）
 *
 * 以前：重新打开网址才会拿新版；页面一直开着（手机浏览器几十个标签页、微信悬浮窗、桌面图标切回来）就一直是打开那一刻的代码，
 *      网慢时先吐出来的旧版也没人告诉它「已经有新的了」。
 * 现在：打开后、切回来时、回到主页面时，问一句站点现在是哪一版（/offline-versions.json，两百来字节）；
 *      比我新 → 让 sw.js 在后台把新版整套下好（只下改过的文件）→ 等玩家离开一阵（≥ 5 分钟）再切回来、停在主页面上、还没碰屏幕的那一下刷新换上。
 *      2026-12-26 用户：停在主页面、有事没事点点玩法牌，页面突然自己重跑一遍进度条。原来是「主页面上 1.5 秒没点」就刷，
 *      人就在跟前也照刷；那晚三个小时推了三十多版，正好一直撞上。现在人在跟前一律不刷，玩家只会觉得是重新打开了一次。
 *      打牌、看教程、开着「我的」、填邮箱、还占着一间联机房，都不刷，等下回离开再回来。同一版只自动刷一次，十分钟内最多自动刷一次，绝不打转。
 *      没有新版时也让 sw.js 把现在这一版存齐，断网能玩、且就是最近这一版。
 * 不碰存档：只调 location.reload()，跟玩家自己下拉刷新一样。
 * 微信 iOS 等没有 Service Worker 的地方：照样检查，刷新时浏览器自己重下。 */
(function () {
  'use strict';
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let off = false;
  try {
    const q = /[?&]gzfresh=(\w+)/.exec(location.search);
    if (q) sessionStorage.setItem('gzfresh.pv', q[1] === '0' ? '0' : '');
    off = sessionStorage.getItem('gzfresh.pv') === '0';
  } catch (_) { return; }   // 连「刷过了」都记不下来：宁可不自动刷
  const tag = document.getElementById('zircon-assets');
  if (off || LOCAL || !tag) return;
  let me = null;
  try { me = JSON.parse(tag.textContent); } catch (_) { return; }
  const PATH = location.pathname, BUILD = +me.b || 0;
  if (!me.v || !BUILD) return;

  const TRIED = 'gzfresh.tried', AT = 'gzfresh.at', GAP = 10 * 60000, CHECK_GAP = 60000, AWAY = 5 * 60000;
  let next = null;          // 已经在手机里备好、等着换上的新版 { v }
  let lastCheck = 0, checking = false, kept = false;
  const stale = () => Date.now() / 1000 - BUILD > 86400;   // 手里这份是一天以前的
  // 什么时候来的、从什么时候起不在、来了以后碰过屏幕没有。刚打开的网页一般就是最新的，不用再换；只有网慢先给了一天前那份才算「刚来」
  let came = stale() ? Date.now() : 0, leftAt = document.hidden ? Date.now() : 0, touched = false;
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach((t) => addEventListener(t, () => { touched = true; }, { capture: true, passive: true }));

  // 人刚到、还没上手：只有这一会儿换新版不打扰人。平常给 3 秒；手里这份太旧就多等一会儿新版下好（15 秒）
  const justCame = () => !document.hidden && !touched && Date.now() - came < (stale() ? 15000 : 3000);
  // 主页面停着、没被任何东西盖住：「单机」键在屏幕上点得到才算
  function idleAtHome() {
    if (window.GZ_JOINING || !window.GZ_BOOTED) return false;
    // 人在主页面、但还占着一间联机房（回主页面时座位托管着）：刷新会把人直接送回牌桌，先不刷
    try { if (/[?&]room=/.test(location.search) || (window.GongzhuNet && window.GongzhuNet.readSession())) return false; } catch (_) { return false; }
    const b = document.querySelector('.gz-app.is-cover #gzCover [data-cover="solo"]');
    if (!b) return false;
    const r = b.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!top || !b.contains(top)) return false;
    if (document.querySelector('#gzDialogMask:not([hidden]), #sa-overlay.open')) return false;
    const F = window.GZFlow;   // 有弹窗开着、或正排着队要出来：别抢在它前面刷
    try { if (F && (F.dialog() || F.waiting().length)) return false; } catch (_) { /* */ }
    return true;
  }
  function apply() {
    if (!next || !justCame() || !idleAtHome()) return;
    try {
      if (sessionStorage.getItem(TRIED) === next.v) { next = null; return; }   // 这一版刷过了还没换上（服务器那边没跟上）：等下次打开
      if (Date.now() - (+sessionStorage.getItem(AT) || 0) < GAP) return;
      sessionStorage.setItem(TRIED, next.v);
      sessionStorage.setItem(AT, String(Date.now()));
    } catch (_) { next = null; return; }
    next = null;
    location.reload();
  }
  setInterval(apply, 500);

  // 让 sw.js 把站点现在这一版整套备好。回 { ok, v }；没有 sw 回 null
  function sync() {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw || typeof MessageChannel !== 'function') return Promise.resolve(null);
    return new Promise((done) => {
      const ch = new MessageChannel(), t = setTimeout(() => done({ ok: false }), 120000);
      ch.port1.onmessage = (e) => { clearTimeout(t); done(e.data || { ok: false }); };
      sw.postMessage({ type: 'GAME_SYNC', url: PATH }, [ch.port2]);
    });
  }
  async function check(force) {
    if (checking || document.hidden || navigator.onLine === false) return;
    if (!force && Date.now() - lastCheck < CHECK_GAP) return;
    checking = true; lastCheck = Date.now();
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
      const j = await fetch('/offline-versions.json', { cache: 'no-store', signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).finally(() => clearTimeout(t));
      const v = j && j[PATH], newer = v && v !== me.v && +j._site > BUILD;
      if (newer && next && next.v === v) { /* 已经备好了，等下回离开再回来 */ }
      else if (newer) {
        const s = await sync();
        if (s && s.ok && s.v && s.v !== me.v) next = { v: s.v };
        else if (s && s.bad) next = { v };   // 清单和文件暂时对不上（刚推上去那一两分钟）：不靠备好的那套，刷新时直接从网上拿
        else if (!s) {   // 没有 sw：先把网页本身重新取一遍，刷新时就是新的
          const r = await fetch(PATH, { cache: 'reload' });
          if (r.ok && (await r.text()).indexOf('"v":"' + v + '"') > 0) next = { v };
        }
      } else if (v && !kept) { const s = await sync(); kept = !!(s && s.ok); }
    } catch (_) { /* 断网 / 太慢：下次再问 */ }
    checking = false;
    apply();
  }

  // 游戏自己的东西先下完（主菜单字体、完整字体、机器人权重），再动后台这一套，别抢网速。
  // 打开的就是一天以前的版本（网慢先吐了手机里存的那份）：马上去问，趁人还停在主页面
  const start = () => setTimeout(() => check(true), 6000);
  if (stale()) setTimeout(() => check(true), 1000);
  else if (document.readyState === 'complete') start(); else addEventListener('load', start);
  const leave = () => { if (!leftAt) leftAt = Date.now(); };
  const back = () => {
    if (leftAt && Date.now() - leftAt >= AWAY) { came = Date.now(); touched = false; }
    leftAt = 0;
    apply();   // 上回就备好了的，一回来马上换
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else { back(); check(); } });
  addEventListener('pagehide', leave);
  addEventListener('pageshow', (e) => { if (e.persisted) { back(); check(true); } });
  addEventListener('online', () => check());
  const cover = document.getElementById('gzCover');
  if (cover) new MutationObserver(() => { if (!cover.hidden) check(); }).observe(cover, { attributes: true, attributeFilter: ['hidden'] });   // 打完回到主页面
  setInterval(() => check(), 5 * 60000);
  window.GZ_FRESH = { check, state: () => ({ v: me.v, b: BUILD, next, kept, home: idleAtHome(), just: justCame() }) };
})();
