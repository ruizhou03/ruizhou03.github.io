/* 安卓手机的「返回」（屏幕底下的返回键 / 从屏幕边上往里滑），拱猪、百变小咪共用；index.html 里只给安卓和鸿蒙加载。?gzbk=0 不加载
 * 2026-12-26 刁钻测试第十轮：在商店、签到这些整页里按「返回」，浏览器不知道游戏里还有一层，直接离开了整个游戏。
 * 现在：
 *   开着整页 / 弹窗 / 菜单 → 收起最上面一层，和电脑上按 Esc 是同一条路（以后新加的整页、弹窗认 Esc 就行，不用管这里）；
 *   牌桌上什么都没开       → 打开牌桌菜单（里面有「回到主页面」），这时再按一次才离开——免得理牌时从边上滑一下就退出去；
 *   主页面                 → 照旧离开。
 * 做法：开着东西的时候，在浏览历史里垫几格（网址不变），「返回」先退这几格，游戏收到 popstate 再收一层；关光了就把垫的退掉，主页面不会多按一下。
 *   只在人点过屏幕以后才垫：没点过就垫的，Chrome 按「返回」会整个跳过。所以一次多垫几格，连着按几下也够用。
 * 苹果不加载：微信里浏览历史一多，底下会多出一条前进 / 后退的工具条，把整页顶矮一截。 */
(function () {
  'use strict';
  const H = window.history, $ = (s) => document.querySelector(s);
  const app = $('#gzApp') ? { menu: '#gzMenuBtn', table: '#gzTable', cover: '#gzCover', home: '.gz-cover-inner, .gzme-bg, .gztm-sil, .gzme-chip, .gzmn-btn, .gzmn-row' }
    : $('#zmApp') ? { menu: '#zmMenuBtn', table: '#zmTable', cover: '#zmCover', home: '.zm-cover-inner, .zmmn-btn, .zmmn-row' } : null;
  if (!app || !H.pushState || window.GZ_BACK) return;
  const DEEP = 3;   // 开着东西时垫几格：叠得最深的是 菜单 → 整页 → 弹窗
  let at = (H.state && H.state.gzbk) || 0, tapped = false, drop = false, going = 0, stuck = null, href = location.href;

  // 游戏里各处会改网址（房号）。垫着的时候改的是垫的那一格，退回来以后要带上，不然刷新就进不了原来的房间
  const set = H.replaceState;
  H.replaceState = function (s, t, u) { const r = set.call(H, at ? Object.assign({}, s, { gzbk: at }) : s, t, u); href = location.href; return r; };
  const keep = () => { if (location.href !== href) set.call(H, H.state, '', href); };

  // 最上面开着的那一层（没开着 = null）、现在是不是在牌桌上
  function look() {
    let table = false;
    for (const y of [.5, .3, .75, .12, .92]) for (const x of [.5, .12, .88]) {
      const e = document.elementFromPoint(innerWidth * x, innerHeight * y);
      if (!e || e === document.body || e === document.documentElement) continue;
      if (e.closest(app.table)) { table = true; continue; }
      if (e.matches(app.cover) || e.closest(app.home)) continue;
      return { top: e, table };
    }
    return { top: null, table };
  }
  function settle() {
    if (going) return;
    const s = look(), want = drop ? 0 : s.top ? DEEP : s.table ? 1 : 0;
    // 一格一格退：一次退好几格的话，人正好同时按了「返回」，两下加起来会退过头、离开游戏
    if (at > want) { going = Date.now(); H.back(); } else if (tapped) while (at < want) H.pushState({ gzbk: ++at }, '', href);
  }
  addEventListener('popstate', (e) => {
    at = (e.state && e.state.gzbk) || 0;
    keep();
    if (going && Date.now() - going < 1000) { going = 0; settle(); return; }   // 自己退的
    going = 0; tapped = false;
    const s = look(), m = $(app.menu), now = performance.now();
    if (s.top) s.top.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    else if (s.table && m && m.getClientRects().length) m.click();
    setTimeout(() => {
      if (going || tapped) return;
      // 按 Esc 也不收的窗有两种：付款、开箱的动画正在演（一两秒就好），和要人拿主意的。第一下先记着，垫的格子留着；
      // 隔 2.5 秒以上再按一下、还是这个窗收不掉，才算第二种：不再拦，下一下照旧离开，免得怎么按都没反应。
      // 以前头一下就不拦了，付款动画演完再按返回，会从商店直接离开整个游戏（2026-12-26 刁钻测试第十一轮）
      if (!s.top || look().top !== s.top) stuck = null;
      else if (!stuck || stuck.top !== s.top) stuck = { top: s.top, t: now };
      else if (now - stuck.t > 2500) drop = true;
      settle();
    }, 900);
  });
  let t = [];
  const soon = () => { tapped = true; drop = false; stuck = null; t.forEach(clearTimeout); t = [30, 120, 250, 450, 1200, 4000].map((d) => setTimeout(settle, d)); };
  addEventListener('click', (e) => { if (e.isTrusted) soon(); }, true);
  addEventListener('touchend', soon, { capture: true, passive: true });   // 手牌、滑动这些不一定有 click
  if (at) setTimeout(settle, 1500);   // 开着整页时刷新过：主页面上不该还垫着
  window.GZ_BACK = { get at() { return at; }, look };
})();
