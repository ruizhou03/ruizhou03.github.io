/* 拱猪 · 底座：最先加载，后面每个文件都能用。四件事：
 *   GZSave  一件事要写好几处存档，要么全写进去、要么一处都不变
 *   GZAsk   问服务器，到点没回音就算没送到，不让后面的事一直等
 *   GZFlow  屏幕上现在开着什么（一张总表）+ 自己跳出来的弹窗排先后 */

/* ───── 一笔写好几处（window.GZSave，2026-12-30）─────
 * 「领过了」记一处、猪币记一处、会员又记一处：写到一半手机满了，不是钱没到、以后也不送，就是每次打开再送一遍。
 * 以前十来个发奖励的地方各写各的退回办法，漏一样就出一个问题。现在都走这里：
 *   GZSave.tx([这笔会动到的键], (put) => { put(键, 值); …… ; return false 就是没成 })  → 成了没有
 * · put 写完马上读回来对，没写进去就整笔不算；会自己写存档的（猪币 pay、会员 grant）也能放在里面，它们没成就 return false；
 * · 没成：这几个键一律回到动手之前的样子，没动过的不碰。倒着退，每一步都是刚才待过的样子，一定放得下；万一还是放不下，先都删掉腾出地方再放回去；
 * · io：账号脚本用它自己那套读写（不惊动存档备份）。 */
(function (root) {
  'use strict';
  if (root.GZSave) return;
  const own = {
    get: (k) => { try { return root.localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { root.localStorage.setItem(k, v); } catch (_) { /* 满了 / 无痕 */ } },
    del: (k) => { try { root.localStorage.removeItem(k); } catch (_) { /* */ } },
  };
  const FULL = {};
  function tx(keys, fn, io) {
    const L = io || own, was = keys.map((k) => [k, L.get(k)]);
    let ok = false;
    try {
      ok = fn((k, v) => {
        if (!keys.includes(k)) throw new Error('GZSave.tx：' + k + ' 没写在单子里，出错时退不回去');
        L.set(k, v);
        if (L.get(k) !== v) throw FULL;
      }) !== false;
    } catch (e) { if (e !== FULL && root.console) root.console.error('[gzsave]', e); }
    if (ok) return true;
    const back = was.filter(([k, v]) => L.get(k) !== v).reverse(), put = ([k, v]) => { if (v == null) L.del(k); else L.set(k, v); };
    back.forEach(put);
    if (back.some(([k, v]) => L.get(k) !== v)) { back.forEach(([k]) => L.del(k)); back.forEach(put); }
    return false;
  }
  root.GZSave = { tx };
})(window);

/* ───── 问服务器（window.GZAsk，2026-12-30）─────
 * 连上了却一直不回：手机要等一到五分钟才肯报错，这段时间键上的三个点一直跳、后面排着的保存也全堵着。
 *   GZAsk(毫秒, (signal) => 做的事)  → 照常给结果；到点还没好就报错，和断网一样处理。做的事里连带的（先换登录凭证再发）也一起算时间。
 * 牌桌上的请求在 gongzhu-net.js，那边自己按动作定时限、会重发，不走这里。 */
(function (root) {
  'use strict';
  if (root.GZAsk) return;
  root.GZAsk = (ms, fn) => {
    const c = root.AbortController ? new root.AbortController() : null;
    let t = 0;
    const late = new Promise((_, no) => { t = setTimeout(() => { no(new Error('timeout')); if (c) c.abort(); }, ms); });
    const done = () => clearTimeout(t), run = Promise.race([new Promise((ok) => ok(fn(c ? c.signal : undefined))), late]);
    run.then(done, done);
    return run;
  };
})(window);

/* ───── 屏幕上现在开着什么 + 弹窗排队（window.GZFlow）─────
 * 一、总表 LAYERS（2026-12-30）：能盖住东西的整页 / 弹窗 / 提示一共就这几种，全游戏只在这里列一次。
 *   以前「有没有东西开着」在七八个文件里各写一份名单，每份都少几样：新加一种弹窗，就有一处不知道它开着——倒计时照走、回车把牌打出去、
 *   两张叠在一起、刷新把它冲掉。现在一律问这里：
 *     GZFlow.on('card note')  这几种里有没有正开着的（{ in: 某一页 } 只看它里面的）
 *     GZFlow.dialog()         有没有任何弹窗（整页不算）；GZFlow.any(not) 弹窗、整页都算，not 那一个除外
 *     GZFlow.over()           牌桌外面有没有东西盖着（整页、账号 / 会员弹窗、登录框……）
 *   新加一种盖得住东西的，在表里添一行；tests/gongzhu-layers.test.js 会查：漏登记的、又自己另写名单的，都会报错。
 * 二、弹窗排队（2026-12-22 用户说上线）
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
  if (root.GZFlow && root.GZFlow.over) return;   // 页面最前面已经单独加载过一份；合并版里这一份只在那边没下来、或者那份是手机里存着的旧版（没有总表）时顶上
  const LAYERS = {
    page: '.gzmp',                 // 整页：签到、任务、战绩、商店、会员中心、设置、复盘……
    stats: 'body > .gzs',          // 旧战绩页（gongzhu-stats-ui.js）；整页里也有东西叫 .gzs
    report: '.gzfb',               // 「反馈」
    card: '.gzmp-mask',            // 整页那一套的弹窗：账号、签到成功、宝箱、兑换、切换账号……
    buy: '.gzsh-cf, .gzsh-rn',     // 商店确认购买、会员续费；会员到期 / 升档也是它
    vip: '.gzsh-vpop',             // 自己跳出来的会员提醒（buy 里的一种，盖在主页面上）
    medal: '.gzmd-up',             // 解锁勋章
    ask: '#gzDialogMask',          // 牌桌的弹窗：结算、暂停、规则、确认……
    sub: '.gz-sub-mask:not(.gz-notice)',   // 盖在上面那张上的小确认窗
    note: '.gz-notice',            // 提示（GZ_NOTICE）
    sheet: '.gzc-sheet',           // 主页面底下升上来的：单机、联机
    login: '#sa-overlay',          // 全站登录框
    etc: '[role="dialog"], [role="alertdialog"], [aria-modal="true"]',   // 上面没点名的：菜单抽屉、说一句、联机暂停卡
  };
  const q = [], log = [];
  let timer = 0, seq = 0, holds = 0, quietAt = 0, shown = 0, tips = 0;
  const seen = (e) => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const ALL = Object.values(LAYERS).join(', ');
  const up = (sel, o) => Array.from(((o && o.in) || document).querySelectorAll(sel)).filter((e) => !(o && o.not === e) && seen(e));
  const on = (names, o) => up(names.split(' ').map((n) => LAYERS[n]).join(', '), o).length > 0;
  const any = (not) => up(ALL, { not }).length > 0;
  const page = () => on('page');
  const dialog = () => up(ALL).some((e) => !e.matches(LAYERS.page));   // 整页不算弹窗
  const over = () => on('login') || up(ALL).some((e) => e.parentNode === document.body);   // 牌桌自己的（结算、提示、说一句）都长在 #gzApp 里面；登录框是页面自带的，不直接挂在 body 上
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
  root.GZFlow = { LAYERS, on, any, over, add, hold, dialog, home, bare, drop: (id) => { const i = q.findIndex((x) => x.id === id); if (i >= 0) q.splice(i, 1); }, waiting: () => q.map((x) => x.id), log };
})(window);
