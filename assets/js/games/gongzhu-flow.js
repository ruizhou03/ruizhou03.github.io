/* 拱猪 · 弹窗排队（window.GZFlow，2026-12-22 用户说上线：默认开，?gzflow=0 回旧）
 * 用户：新玩家登录、老玩家回来、合并存档这些流程，别靠一个个补边界情况，要从底层排好先后。
 * 以前每个弹窗自己定时、自己看「有没有别的弹窗」，会叠在一起、互相顶掉。现在凡是「自己跳出来的」弹窗都交到这里，由这里定什么时候出：
 *   1 who    你是谁：接着「…」玩？ / 留哪一份 / 登录接着玩
 *   2 got    到手的：进度回来了 → 登录成功（礼）/ 欢迎回来（桌面礼）→ 补偿
 *   3 name   起名字：登录后还是游客名
 *   4 vip    会员：到期 / 快到期 / 升档
 *   5 tip    推荐：试试明牌、放到桌面、……（每次来主页面最多一条；这次弹过前面任何一种，就留到下次）
 * 规矩只有四条：
 *   · 一次只有一个；屏幕上开着任何弹窗（包括玩家自己点开的）就等它关掉；
 *   · 前面一层没说完，后面的不出；「你是谁」还没认清（票、存档对账）时，2–5 都等着；
 *   · 只在主页面出，牌桌上一律不弹；1–3 可以盖在「我的」这类整页上（从那里登录的），4–5 只在主页面本身；
 *   · 同一个 id 排着时不重复；轮到时再问一次 when()，已经不需要了就跳过。
 * 新加会自己跳出来的弹窗：GZFlow.add({ id, tier, when, show })，show() 里把弹窗画出来就行，关没关由这里看。 */
(function (root) {
  'use strict';
  const TIER = { who: 1, got: 2, name: 3, vip: 4, tip: 5 };
  const DLG = '.gzmp-mask, .gz-notice:not([hidden]), .gzsh-cf, .gzsh-rn, .gzad, .gzme-low, #gzDialogMask, #sa-overlay, [role="dialog"], [aria-modal="true"]';
  const q = [], log = [];
  let timer = 0, seq = 0, holds = 0, quietAt = 0, shown = 0, tips = 0;
  const seen = (e) => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const PAGE = '.gzmp';   // 「我的」、商店、会员中心：整页，不算弹窗
  const dialog = () => Array.from(document.querySelectorAll(DLG)).some((e) => !e.matches(PAGE) && seen(e));
  const page = () => Array.from(document.querySelectorAll(PAGE)).some(seen);
  // 主页面已经露出来（进度条跑完、没在牌桌上、不是正往房间里走）
  function home() {
    const c = document.getElementById('gzCover');
    if (!c) return true;
    if (root.GZ_JOINING || c.hidden || !document.querySelector('.gz-app.is-cover')) return false;
    const load = c.querySelector('[data-cover-step="load"]');
    return !(load && seen(load));
  }
  const bare = () => { const f = document.querySelector('.gz-cover-foot[data-cover-step="main"]'); return home() && !page() && !!f && seen(f); };   // 主页面本身（没选单机 / 联机、没在二选一）
  function ready(x) {
    if (dialog()) return false;
    if (x.now) return true;
    if (!home()) return false;
    if (x.tier > 1 && holds) return false;
    return x.tier <= 3 || bare();
  }
  function run() {
    timer = 0;
    if (!q.length) return;
    q.sort((a, b) => a.tier - b.tier || a.ord - b.ord || a.n - b.n);
    for (;;) {
      const x = q[0];
      if (!x) return;
      if (x.tier === TIER.tip && (shown || tips)) { q.shift(); continue; }   // 这次已经弹过别的了：推荐留到下次打开
      if (!ready(x)) { quietAt = 0; break; }
      if (!x.now) {   // 上一个刚关：停一口气再出下一个
        if (!quietAt) quietAt = performance.now();   // 不用 Date.now()：手机时间往回拨时后面的弹窗会一直等
        if (performance.now() - quietAt < 350) break;
      }
      q.shift();
      let ok = true;
      try { ok = !x.when || !!x.when(); } catch (_) { ok = false; }
      if (!ok) { if (x.drop) try { x.drop(); } catch (_) { /* */ } continue; }
      log.push(x.id); quietAt = 0;
      if (x.tier === TIER.tip) { tips++; setTimeout(() => { if (!dialog()) { tips = 0; wake(); } }, 600); } else shown++;   // 推荐自己决定不弹（问过了 / 已领过）：不占这次的名额
      try { x.show(); } catch (e) { root.console && console.error('[gzflow]', x.id, e); }
      break;
    }
    if (q.length) timer = setTimeout(run, 120);
  }
  const wake = () => { if (!timer && q.length) timer = setTimeout(run, 0); };
  /* now：不等主页面（开场认身份的那一问；认不清后面都进行不下去）。ord：同一层里的先后。drop：轮到时已经不需要了，收尾用 */
  function add(o) {
    if (q.some((x) => x.id === o.id)) return false;
    q.push(Object.assign({ ord: 0 }, o, { tier: TIER[o.tier] || TIER.tip, n: ++seq }));
    if (o.now && !dialog()) { clearTimeout(timer); run(); } else wake();
    return true;
  }
  // 去牌桌上打了一会儿再回来，算新的一次：推荐又可以出一条
  const watch = () => { const c = document.getElementById('gzCover'); if (c) new MutationObserver(() => { if (c.hidden) { shown = 0; tips = 0; } else wake(); }).observe(c, { attributes: true, attributeFilter: ['hidden'] }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  // 「你是谁」还没认清：先压住后面的；p 有结果、或最多 ms 毫秒后放开
  function hold(p, ms) {
    let on = true;
    holds++;
    const off = () => { if (on) { on = false; holds--; wake(); } };
    if (p && p.then) p.then(off, off);
    setTimeout(off, ms || 8000);
    return off;
  }
  root.GZFlow = { add, hold, dialog, home, bare, drop: (id) => { const i = q.findIndex((x) => x.id === id); if (i >= 0) q.splice(i, 1); }, waiting: () => q.map((x) => x.id), log };
})(window);
