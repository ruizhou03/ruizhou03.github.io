/* 炸弹猫 · 内测（2026-11-27 用户：小鱼干要有花的地方；先只让自己的手机看到）
 *
 * 开关：用专用链接 ?zmbeta=<钥匙> 打开一次，本机 localStorage 记住（代码里只放钥匙的 SHA-256，别人找不到入口）；?zmbeta=off 关掉。
 * 没开的设备上：这个文件什么都不做，页面和以前一模一样。
 *
 * 内测里有：
 *   商店（主页底部「商店」）：道具（记牌器一天）+ 外观（桌布 / 牌背 / 头像框 / 出牌特效，买了永久）
 *   单机设置单里一排开局道具：记牌器（这局）、加倍（只对自己）、挑角色（角色玩法）、保证拿作废 / 交换（不卖逗猫棒）
 *   档案里一张「内测」卡：签到看广告再领一份、救济看广告翻倍、救济用完看广告再领、每日任务
 *   广告是假的：ZhamaoAds.rewarded(slot) 弹 5 秒全屏占位，接口照微信激励视频（onClose 回 isEnded）
 *
 * 记账（2026-11-27 用户改：只记一个余额）：内测里花的 / 看广告领的 / 补的小鱼干都记到服务器真余额上（钱包 beta → 后端 action=beta，只认站长账号）；
 * 服务器不认（不是站长）才退回本机账 zm.beta.data.v1 的 delta，左上角 / 档案显示「真实余额 + 本机账」。
 * 牌桌上不出说明文字（用户设计原则）：记牌器只有小图标 + 数字，加倍只有一枚 ×2 小印。
 *
 * 2026-11-28 用户：开局道具、每日任务对所有玩家开放（每日任务的广告那一份不开）；商店、装扮、广告仍只在内测设备上。
 *   没开内测的设备也跑 boot(false)：只有开局道具格（单机 / 联机）、记牌器、×2、档案里的每日任务行。
 *   开局道具 / 加倍 / 每日任务的钱一律走后端 action=item / action=task（价钱、进度服务器自己算，所有玩家同一套；站长也走这条）；
 *   action=beta 只剩商店外观、看广告、补鱼。
 */
(function (root) {
  'use strict';
  const HASH = '13cea08f0768ef6396ac20aafa48118a19a835b7a0bbcfb989d25c7037c124dc';
  const FLAG = 'zm.beta.v1', DATA = 'zm.beta.data.v1';
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* 无痕 */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (_) { /* */ } } };

  async function sha(s) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  async function gate() {
    let q;
    try { q = new URLSearchParams(location.search); } catch (_) { return; }
    const k = q.get('zmbeta');
    const top = q.get('zbtop');
    /* 补鱼链接 ?zbtop=<数>-<号>（2026-12-05 用户：点了不到账 → 修）：以前只在开过内测的那个浏览器里认、本机记过的号不再认、服务器不给也不吭声。
     * 现在：任何浏览器都收下排队，等登录了再记到服务器（只认站长账号，同一个号服务器只认一次，所以本机不再自己挡号）；到没到账都冒一句 */
    if (top != null) {
      const [amt, id] = top.split('-'); const n = Math.round(Number(amt) || 0);
      try { const dd = JSON.parse(ls.get(DATA) || '{}'); dd.topq = (dd.topq || []).filter((x) => x[1] !== id); if (n > 0 && n <= 1000000 && id && /^[\w]{1,40}$/.test(id)) { dd.topq.push([n, id]); ls.set(DATA, JSON.stringify(dd)); } } catch (_) { /* */ }
      q.delete('zbtop');
      try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (_) { /* */ }
    }
    if (k == null) return;
    if (k === 'off') ls.del(FLAG);
    else { try { if ((await sha(k)) === HASH) ls.set(FLAG, '1'); } catch (_) { /* 不是 https：认不了 */ } }
    q.delete('zmbeta');
    try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (_) { /* */ }
  }

  gate().then(() => boot(ls.get(FLAG) === '1'));

  function boot(BETA) {
    const W = () => root.ZhamaoWallet || null, R = () => root.ZhamaoRules || null, ART = () => root.ZhamaoArt || null, TB = () => root.ZhamaoTable || null;
    const FISH = () => (W() ? W().FISH : '🐟');
    const fmt = (x) => Math.round(Math.abs(x)).toLocaleString('en-US');
    const nice = (x) => (x <= 0 ? 0 : Math.round(x / 100) * 100);
    const today = () => (W() && W().today ? W().today() : new Date().toISOString().slice(0, 10));
    const $ = (id) => document.getElementById(id);

    // ── 本机账本 ──
    // 开局道具挑选状态（2026-11-28 用户加必有索要 / 跳过 / 抽底：和必有作废同一做法）
    const PICK0 = () => ({ counter: false, x2: false, role: null, nope: false, swap: false, favor: false, skip: false, bottom: false });
    const D0 = () => ({ delta: 0, log: [], own: { felt: ['paper'], back: ['navy'], frame: ['none'], fx: ['none'] }, use: { felt: 'paper', back: 'navy', frame: 'none', fx: 'none' }, pick: PICK0(), day: null, emo: [] });
    // 存坏了的那几项换回默认的，不然整张开局单出不来（2026-12-26 刁钻测试第十九轮）
    const like = (a, b) => a == null || (b != null && typeof a === typeof b && Array.isArray(a) === Array.isArray(b));
    const mend = (z, x) => {
      const o = Object.assign({}, z, x);
      for (const k in z) {
        if (!like(z[k], o[k])) o[k] = z[k];
        else if (z[k] && typeof z[k] === 'object' && !Array.isArray(z[k])) o[k] = mend(z[k], o[k]);
      }
      return o;
    };
    const load = (raw) => { let x = null; try { x = JSON.parse(raw); } catch (_) { /* 坏的当没有 */ } return mend(D0(), like({}, x) ? x : {}); };
    let d = load(ls.get(DATA));
    const save = () => ls.set(DATA, JSON.stringify(d));
    const FRAMES_NOW = ['none', 'fishbone', 'bell', 'qinghua', 'ears'];   // 下架的头像框：用着的退回「无」
    if (d.own && d.own.frame) d.own.frame = d.own.frame.filter((x) => FRAMES_NOW.includes(x));
    if (d.use && !FRAMES_NOW.includes(d.use.frame)) d.use.frame = 'none';
    const realBal = () => { const s = W() && W().state ? W().state() : null; return s && s.bal != null ? s.bal : 0; };
    const bal = () => Math.max(0, realBal());   // 只有服务器那一个余额（加上钱包里还没确认的那几笔）；本机账 2026-11-28 第三步去掉了
    const known = () => { const s = W() && W().state ? W().state() : null; return !!(s && s.bal != null); };   // 还没拿到服务器余额：照旧让买（同门票：连不上不拦）
    const ticketOf = (ctx) => (ctx && ctx.tier && ctx.n && W() && W().price ? W().price(ctx.tier, ctx.mode, ctx.n) || 0 : 0);
    /* 记一笔（2026-11-27 用户：改成从服务器真账户扣 / 加，只记一个余额）：站长账号走钱包 beta 接口（后端 action=beta）；
     * 服务器说不是站长（403）或连不上 → 退回本机账（delta），左上角照样算进去 */
    // 2026-11-27 用户：只记一个余额（服务器的）——以前记在本机的内测加减清零，从服务器余额重新开始（只做一次）
    if (!d.srv) { d.srv = 1; if (d.delta) d.log.unshift({ at: Date.now(), amt: -d.delta, why: '本机内测账清零（改记服务器）' }); d.delta = 0; save(); }
    // 2026-11-28 第三步：「服务器没记上就记本机」那条退路去掉了——之前退到本机的那点差额清掉，从此显示的就是服务器的数
    if (d.delta) { d.log.unshift({ at: Date.now(), amt: -d.delta, why: '本机内测账清零（只认服务器）' }); d.delta = 0; save(); }
    // 补鱼链接（?zbtop=）排着的：钱包拿到余额、登录了以后记到服务器（后端 action=beta，key = top-号，同号只认一次）
    const topBusy = {};
    let topNagAt = 0;
    function topToast(msg, ok) {
      const el = document.createElement('div');
      el.className = 'zb-toptoast' + (ok ? ' is-ok' : '');
      el.textContent = msg;
      el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 64px);transform:translateX(-50%);z-index:var(--zmz-tip,400);max-width:86vw;padding:9px 16px;border-radius:999px;background:' + (ok ? '#3d6b4f' : '#1d1b18') + ';color:#fffdf8;font:600 14px/1.35 ZM Serif,"Songti SC","STSong","Noto Serif SC",serif;box-shadow:0 4px 14px rgba(29,27,24,.25);text-align:center;white-space:nowrap;transition:opacity .5s ease;pointer-events:none';
      document.body.appendChild(el);
      setTimeout(() => { el.style.opacity = '0'; }, 3600);
      setTimeout(() => el.remove(), 4200);
    }
    function flushTops() {
      if (!d.topq || !d.topq.length || !known() || !W() || !W().beta) return;
      if (!(W().loggedIn && W().loggedIn())) {
        if (Date.now() - topNagAt > 60000) { topNagAt = Date.now(); topToast('补金币：登录站长账号后自动到账'); }
        return;
      }
      const me = (W().state && W().state() && W().state().who) || '';
      const drop = (id) => { d.topq = (d.topq || []).filter((x) => x[1] !== id); save(); };
      d.topq.slice().forEach(([n, id]) => {
        if (topBusy[id] === 1 || topBusy[id] === 'no:' + me) return; topBusy[id] = 1;
        W().beta(n, '补金币', 'top-' + id).then((r) => {
          drop(id);
          if (r && r.dup) topToast('这个补金币链接之前已经到过账了');
          else { d.log.unshift({ at: Date.now(), amt: n, why: '补金币' }); d.log = d.log.slice(0, 60); save(); topToast('补金币 +' + fmt(n) + ' 金币，已到账', true); }
          paintBal(); if (W().nudge) W().nudge();
        }, (e) => {
          delete topBusy[id];
          const st = e && e.status;
          if (st === 403) { topBusy[id] = 'no:' + me; topToast('这个账号不是站长，补金币没记上'); }   // 留着：换成站长账号登录后自动再记
          else if (st && st >= 400 && st < 500 && !e.gone) { drop(id); topToast('补金币没记上（' + ((e.body && e.body.error) || st) + '）'); }
          // 网断 / 中途换了账号：留着，下次余额变了再试（服务器同号只认一次，不会多记）
        });
      });
    }
    /* 记一笔内测账（补鱼之类）：走钱包 beta 接口（后端 action=beta，只认站长账号）。本机先摆上（待确认）；网断了钱包自己排队重发（关了网页下次打开接着发）；
     * 服务器明确不给（不是站长）：这一笔划掉、数字回去。不再往本机记差额 */
    function book(amt, why, key) {
      d.log.unshift({ at: Date.now(), amt, why }); d.log = d.log.slice(0, 60);
      const back = () => { const i = d.log.findIndex((x) => x.amt === amt && x.why === why); if (i >= 0) d.log.splice(i, 1); save(); paintBal(); if (W() && W().nudge) W().nudge(); };
      if (W() && W().beta) W().beta(amt, why, key).catch(back); else back();
      save(); paintBal(); if (W() && W().nudge) W().nudge();
    }   // 左上角的小鱼干也跟着滚（2026-11-27 用户：进局扣了道具钱，余额没变）
    /* 今天看广告领过哪些：服务器说了算（钱包摘要的 ads，连同正在领的那一笔）；本机那份只是照着记，老后端没有 ads 时才自己数 */
    const adsNow = () => { const ws = W() && W().state ? W().state() : null; return ws && ws.ads && ws.adsDay === today() ? ws.ads : null; };
    function dayRec() {
      const t = today();
      if (!d.day || d.day.d !== t) { d.day = { d: t, ck: false, rAd: 0, extra: 0, games: 0, win: 0, online: 0, got: {} }; save(); }
      const a = adsNow(), r = d.day;
      if (a) {
        r.rAd = a.rl | 0; r.extra = a.ex | 0;
        Object.keys(r.got).forEach((k) => { if (r.got[k] === 2 && !(a.t && a.t[k])) delete r.got[k]; });
        Object.keys(a.t || {}).forEach((k) => { r.got[k] = 2; });
        if (a.ck) r.ck = true; else if (r.ck === true) r.ck = 'seen';
      }
      return d.day;
    }

    // 记牌器的图标：一把小算盘（2026-11-27 用户：用窥探的眼睛会让人以为保证开局有一张窥探）
    // 2026-11-27 第四轮：算盘也不好认（用户自己都要想一下）→ 一张牌上画「正」字计数，中国人一看就知道是在数东西
    const CTR_IC = window.ZMIC ? window.ZMIC.ctr() : '';   // 图标表 zhamao-icons.js
    // ── 价格（2026-11-27 用户定）──
    // 门票的锚一律指顶格那张：高手 6–9 人 600（用户 2026-11-27）。道具能囤，所以不按本场门票定价，一律按顶格：
    // 记牌器一局 / 加倍 / 作废 / 交换 = 1 张，挑角色 = 1.5 张，记牌器一整天 = 5 张。当天同一样越买越贵（见 priceAt）
    // 模拟（/mnt/project-files/shop-sim/res.jsonl，高手机器猫当玩家 2500 局一格）：开局保证拿作废多赢的期望 ≈ 0（±0.02 份），交换 2 人 +0.14 份、4–9 人 ≤ +0.03 份；
    // 挑最强角色（截胡 / 影子）+0.05–0.08 份——一份最多 6,000（高手 9 人），多赢 ≤ 500，都低于这里的价，单机刷不了鱼
    // 2026-11-28 加必有索要 / 跳过 / 抽底（同价 600）：经典 4 / 6 人各 2000 局多赢 −0.05~+0.02 份（≈0，换走一张随机牌本身也有代价）；
    // 角色局里配最搭的角色（胆小猫 / 贪吃猫 / 扛锅猫）最多 +0.065 份 ≈ 390，仍低于价（/mnt/project-files/role-item-sim/）
    const TOP = 600;
    const BASE = { counterDay: TOP * 5, counter: TOP, x2: TOP, role: nice(TOP * 1.5), nope: TOP, swap: TOP, favor: TOP, skip: TOP, bottom: TOP };
    const counterDayOn = () => ctrSpent() >= BASE.counterDay;

    // ── 外观目录 ──
    const CAT = {
      felt: [['paper', '宣纸', 0], ['celadon', '青瓷', 10000], ['sakura', '樱粉', 10000], ['bamboo', '竹影', 20000], ['indigo', '扎染', 30000]],
      back: [['navy', '藏青', 0], ['cinnabar', '朱砂', 10000], ['jade', '墨绿', 10000], ['wisteria', '紫藤', 20000], ['gilt', '鎏金', 30000]],
      frame: [['none', '无', 0], ['fishbone', '鱼骨', 10000], ['bell', '铃铛', 20000], ['qinghua', '青花', 20000], ['ears', '猫耳', 30000]],   // 2026-11-27 用户从 10 款里留这 4 款
      fx: [['none', '无', 0], ['petals', '落樱', 30000], ['fish', '鱼群', 40000], ['sparks', '金粉', 50000]],
    };
    const CAT_NAME = { felt: '桌布', back: '牌背', frame: '头像框', fx: '出牌特效' };
    /* 商店互动（2026-12-29，预览 ?zmemx=b，见 zhamao-social.js）：牌桌上点头像，面板最后一排是这 4 样，没买的右上角一枚金币，点了弹购买卡、买完接着扔。
     * 价钱是推荐价、待用户定。先只记本机 + 走 action=beta（只认站长，和商店外观以前一样），服务器认了再改走 action=look */
    const EMO_CAT = [['tea', '奶茶', 5000], ['pinch', '捏脸', 6000], ['fire', '烟花', 8000], ['ufo', '飞碟', 10000]];
    const emoPrice = (k) => (EMO_CAT.find((x) => x[0] === k) || [0, 0, 0])[2];
    const emo = {
      has: (k) => !emoPrice(k) || d.emo.includes(k),
      badge: () => '<span class="gz-sp-lk" aria-hidden="true">' + FISH() + '</span>',
      open(k, o) {   // 购买卡：图 + 名字 + 价钱，「再想想 / 购买」；o.done(true) 买成了
        const KIT = root.ZhamaoSocialKit, nm = (KIT && KIT.names[k]) || k, p = emoPrice(k), pic = (KIT && KIT.art[k]) || '';
        const m = document.createElement('div');
        m.className = 'zb-emo-cf';
        m.innerHTML = '<div class="zb-cf"><div class="zb-cf-in" role="dialog" aria-label="购买' + nm + '"><i class="zb-emo-pic">' + pic + '</i><b>' + nm + '</b><small>互动 · 买了一直能用</small>' +
          '<div class="zb-cf-btns"><button type="button" class="zb-btn" data-cf="no">再想想</button><button type="button" class="zb-btn is-red" data-cf="yes"' + (bal() < p ? ' disabled' : '') + '>购买 ' + FISH() + fmt(p) + '</button></div>' +
          (bal() < p ? '<small class="zb-emo-short">金币不够</small>' : '') + '</div></div>';
        document.body.appendChild(m);
        const cf = m.firstChild;
        requestAnimationFrame(() => cf.classList.add('is-on'));
        const close = (ok) => { cf.classList.remove('is-on'); setTimeout(() => m.remove(), 200); if (o && o.done) o.done(ok); };
        m.addEventListener('click', (e) => {
          e.stopPropagation();
          const b = e.target.closest('[data-cf]');
          if (!b) { if (e.target === cf) close(false); return; }
          if (b.dataset.cf === 'no') { close(false); return; }
          if (b.disabled || d.emo.includes(k)) return;
          const why = '互动「' + nm + '」';
          d.emo.push(k); d.log.unshift({ at: Date.now(), amt: -p, why }); d.log = d.log.slice(0, 60); save();
          const back = () => { d.emo = d.emo.filter((x) => x !== k); const i = d.log.findIndex((x) => x.amt === -p && x.why === why); if (i >= 0) d.log.splice(i, 1); save(); paintBal(); if (W() && W().nudge) W().nudge(); };
          if (W() && W().beta) W().beta(-p, why, 'emo-' + k + '-' + Date.now().toString(36)).catch(back); else back();
          paintBal(); if (W() && W().nudge) W().nudge();
          close(true);
        });
      },
    };
    const BACK_FILL = { navy: '#2f4a6d', cinnabar: '#a63a2e', jade: '#2f5e4a', wisteria: '#6b4f8e', gilt: '#8a6a2a' };
    // 桌布（2026-11-27 用户：太素，看不出用起来多好看）：底色 + 一层纹样 + 四周一圈暗角；纹样都很淡，牌和字照样清楚
    const svgUrl = (x) => 'url("data:image/svg+xml,' + encodeURIComponent(x) + '")';
    const sakuraFlower = (x, y, r, rot, o) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')" opacity="' + o + '">' + [0, 72, 144, 216, 288].map((a) => '<ellipse cx="0" cy="' + (-r * 0.55) + '" rx="' + (r * 0.36) + '" ry="' + (r * 0.55) + '" fill="#e48fa0" transform="rotate(' + a + ')"/>').join('') + '<circle r="' + (r * 0.18) + '" fill="#d9a441"/></g>';
    const FELT = { paper: '', celadon: '#d3e4d9', sakura: '#f8e5e3', bamboo: '#e2ead6', indigo: '#dfe6f0' };
    const FELT_PAT = {
      /* 青瓷乙：细冰裂 + 两处釉光（11-27 用户选） */
      celadon: svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffffff" stop-opacity=".35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><circle cx="60" cy="70" r="46" fill="url(#g)"/><circle cx="170" cy="160" r="38" fill="url(#g)"/><path d="M25.6 29.0Q51.5 18.8 77.6 10.8M25.6 29.0Q29.3 51.3 30.6 78.8M25.6 29.0Q42.5 45.3 65.1 58.6M30.6 78.8Q29.0 101.0 29.0 122.3M29.0 122.3Q16.8 139.2 8.3 153.0M29.0 122.3Q43.1 133.1 51.9 145.8M8.3 153.0Q27.7 150.9 51.9 145.8M8.3 153.0Q23.8 174.9 34.9 202.3M8.3 153.0Q35.3 131.6 67.3 112.1M34.9 202.3Q46.3 208.8 59.6 210.1M34.9 -17.7Q29.1 4.6 25.6 29.0M34.9 202.3Q29.1 224.6 25.6 249.0M77.6 10.8Q74.4 32.7 65.1 58.6M65.1 58.6Q91.3 55.5 118.6 55.5M65.1 58.6Q68.1 85.1 67.3 112.1M67.3 112.1Q87.5 105.6 113.4 99.2M67.3 112.1Q57.3 130.4 51.9 145.8M67.3 112.1Q82.2 140.2 95.5 164.8M51.9 145.8Q54.5 177.7 59.6 210.1M51.9 145.8Q78.8 170.6 101.6 189.7M59.6 210.1Q82.0 199.8 101.6 189.7M59.6 -9.9Q68.0 -1.7 77.6 10.8M59.6 210.1Q68.0 218.3 77.6 230.8M117.7 12.1Q143.6 22.5 168.0 32.8M117.7 12.1Q115.7 32.4 118.6 55.5M117.7 12.1Q140.8 1.0 159.5 -8.5M117.7 232.1Q140.8 221.0 159.5 211.5M118.6 55.5Q134.4 68.4 147.9 79.4M118.6 55.5Q115.2 78.6 113.4 99.2M113.4 99.2Q135.4 105.9 155.1 115.2M113.4 99.2Q105.4 132.5 95.5 164.8M95.5 164.8Q121.5 165.6 145.4 166.8M95.5 164.8Q99.4 179.0 101.6 189.7M101.6 189.7Q132.5 199.7 159.5 211.5M101.6 -30.3Q111.9 -7.9 117.7 12.1M101.6 189.7Q111.9 212.1 117.7 232.1M101.6 189.7Q126.2 178.4 145.4 166.8M168.0 32.8Q160.6 56.0 147.9 79.4M147.9 79.4Q172.3 65.9 194.0 56.3M147.9 79.4Q152.0 98.3 155.1 115.2M155.1 115.2Q172.2 107.6 187.7 97.4M145.4 166.8Q169.9 162.7 192.2 157.0M145.4 166.8Q164.9 129.4 187.7 97.4M-10.6 16.2Q8.2 23.1 25.6 29.0M209.4 16.2Q228.2 23.1 245.6 29.0M209.4 16.2Q204.1 33.2 194.0 56.3M-26.0 56.3Q-0.0 69.6 30.6 78.8M194.0 56.3Q220.0 69.6 250.6 78.8M194.0 56.3Q188.1 77.5 187.7 97.4M-32.3 97.4Q-1.2 112.6 29.0 122.3M187.7 97.4Q218.8 112.6 249.0 122.3M187.7 97.4Q189.5 129.1 192.2 157.0M-27.8 157.0Q-11.9 155.6 8.3 153.0M192.2 157.0Q208.1 155.6 228.3 153.0M192.2 157.0Q190.6 182.9 183.6 203.2M-36.4 203.2Q1.6 199.8 34.9 202.3M183.6 203.2Q221.6 199.8 254.9 202.3" fill="none" stroke="#4f7f6a" stroke-opacity="0.16" stroke-width="0.6" stroke-linecap="round"/></svg>'),
      sakura: svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">' + sakuraFlower(28, 34, 13, 10, 0.32) + sakuraFlower(112, 58, 9, 40, 0.25) + sakuraFlower(70, 126, 11, 70, 0.28) + sakuraFlower(146, 140, 7, 20, 0.2) + '<g fill="#e48fa0" opacity=".22"><ellipse cx="62" cy="76" rx="3" ry="5" transform="rotate(30 62 76)"/><ellipse cx="132" cy="102" rx="2.6" ry="4.4" transform="rotate(-20 132 102)"/><ellipse cx="18" cy="118" rx="2.6" ry="4.2" transform="rotate(60 18 118)"/></g></svg>'),
      bamboo: svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="200"><g fill="#6f8f57" fill-opacity=".14"><rect x="22" y="0" width="9" height="200" rx="3"/><rect x="118" y="0" width="7" height="200" rx="3"/></g><g stroke="#6f8f57" stroke-opacity=".22" stroke-width="2"><path d="M20 52h13M20 128h13M116 86h11M116 168h11"/></g><g fill="#6f8f57" fill-opacity=".16"><path d="M31 52c18-6 30-2 40 8-16 2-28-1-40-8z"/><path d="M31 56c14 6 22 16 24 30-12-6-20-16-24-30z"/><path d="M118 86c-18-8-32-6-44 2 16 4 30 4 44-2z"/><path d="M125 168c16-10 30-10 42-4-14 6-28 8-42 4z"/><path d="M125 172c10 8 14 18 12 30-8-8-12-18-12-30z"/></g></svg>'),
      /* 扎染乙：柔和同心晕染圈（11-27 用户选） */
      indigo: svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><defs><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter></defs><g filter="url(#b)" fill="none" stroke="#2f4a7a"><circle cx="40" cy="40" r="26.0" stroke-opacity="0.20" stroke-width="3.2"/><circle cx="40" cy="40" r="17.7" stroke-opacity="0.16" stroke-width="2.4"/><circle cx="40" cy="40" r="9.9" stroke-opacity="0.12" stroke-width="1.6"/><circle cx="120" cy="120" r="26.0" stroke-opacity="0.20" stroke-width="3.2"/><circle cx="120" cy="120" r="17.7" stroke-opacity="0.16" stroke-width="2.4"/><circle cx="120" cy="120" r="9.9" stroke-opacity="0.12" stroke-width="1.6"/><circle cx="120" cy="40" r="14.0" stroke-opacity="0.20" stroke-width="3.2"/><circle cx="120" cy="40" r="9.5" stroke-opacity="0.16" stroke-width="2.4"/><circle cx="120" cy="40" r="5.3" stroke-opacity="0.12" stroke-width="1.6"/><circle cx="40" cy="120" r="14.0" stroke-opacity="0.20" stroke-width="3.2"/><circle cx="40" cy="120" r="9.5" stroke-opacity="0.16" stroke-width="2.4"/><circle cx="40" cy="120" r="5.3" stroke-opacity="0.12" stroke-width="1.6"/></g></svg>'),
    };
    const VIGNETTE = 'radial-gradient(120% 90% at 50% 45%, rgba(255,255,255,0) 55%, rgba(29,27,24,.07) 100%)';
    function feltStyle(id) {
      const bg = FELT[id] || '#f3eee3', pat = FELT_PAT[id];
      return 'background-color:' + bg + ';background-image:' + VIGNETTE + (pat ? ',' + pat : '') + ';background-size:100% 100%' + (pat ? ',auto' : '');
    }
    /* 头像框的画和「不许盖住牌桌状态」的约定都在 zhamao-frames.js（2026-12-01）：加新款去那边加，并跑 tests/zhamao-frames.test.js */
    const FRAME_SVG = (root.ZhamaoFrames && root.ZhamaoFrames.SVG) || {};

    // ── 样式 ──
    const css = `
.zb-shop,.zb-ad{position:fixed;inset:0;z-index:var(--zmz-page,200);font-family:'ZM Serif','Songti SC','Noto Serif SC',serif;color:#1d1b18}
.zb-shop{background:#f3eee3;display:flex;flex-direction:column;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);transform:translateY(100%);transition:transform .32s cubic-bezier(.2,.8,.25,1)}
.zb-shop.is-on{transform:none}
.zb-top{display:flex;align-items:center;gap:8px;height:52px;padding:0 10px;border-bottom:1px solid rgba(29,27,24,.18)}
.zb-top h2{margin:0;font-size:18px;letter-spacing:.1em;flex:1;color:#1d1b18}
.zb-sub .zb-bal,.zb-shop .zb-bal{color:#1d1b18}
/* ?zmtask=b 今日任务两栏（2026-12-15 照拱猪）：标题右边「对局 / 成就」两颗切换键，有可领的写红数字；任务一行一条细线隔开，不再一格一个框 */
.zmp .zb-tktabs{display:inline-flex;flex:none;padding:1.5px;margin-left:auto;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8}
.zmp .zb-tktabs button{position:relative;min-width:0;padding:3px 12px;border:0;border-radius:999px;background:none;box-shadow:none;color:#6a6358;font:700 12.5px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zmp .zb-tktabs button.on{background:#1d1b18;color:#fffdf8}
.zmp .zb-tktabs i{position:absolute;top:-7px;right:-4px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#b4392c;color:#fffdf8;font:700 11px/16px ZM Num,ZM Serif,Georgia,serif;font-style:normal;text-align:center;font-variant-numeric:lining-nums}
.zb-tk2 .zmp-task{margin:0;border:0;border-top:1px solid rgba(29,27,24,.1);border-radius:0;background:none;box-shadow:none;padding:9px 2px}
.zb-tk2 .zmp-h2+.zmp-task{border-top:0}
.zb-tk2 .zmp-task.is-ready{background:none;box-shadow:none;border-color:rgba(29,27,24,.1)}
.zb-tk2 .zb-pane[hidden]{display:none}
.zmp-task button.zb-adb{min-width:0;padding:7px 12px;background:#ebe5d8;color:#6a6358;border-color:#cfc6b6;box-shadow:none;font-size:13px}
.zb-opt .zb-pv,.zb-it .zb-pv,.zb-cf-in .zb-pv{background-size:100% 100%,64px 64px!important}
.zb-x{width:40px;height:40px;border-radius:50%;border:1px solid #1d1b18;background:#f3eee3;display:inline-flex;align-items:center;justify-content:center;padding:0}
.zb-x svg{width:20px;height:20px}
.zb-bal{display:inline-flex;align-items:center;gap:4px;font-weight:700;font-size:17px}
.zb-bal svg{width:26px;height:16px}
.zb-seal{display:inline-block;font-size:10px;line-height:1;padding:3px 4px;border:1px solid #b4392c;color:#b4392c;border-radius:3px;letter-spacing:.1em;margin-left:4px;font-weight:700}
.zb-tabs{display:flex;gap:6px;padding:10px 12px 4px}
.zb-tabs button{flex:1;height:36px;border:1px solid #1d1b18;background:#fffdf8;border-radius:18px;font:inherit;font-size:15px}
.zb-tabs button[aria-pressed=true]{background:#1d1b18;color:#fbf6ec}
.zb-body{flex:1;overflow:auto;padding:6px 12px 24px;-webkit-overflow-scrolling:touch}
.zb-sec{margin:12px 0 6px;font-size:13px;color:#6a6358;letter-spacing:.1em}
.zb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px}
.zb-it{position:relative;border:1px solid #1d1b18;background:#fffdf8;border-radius:10px;padding:8px 6px 7px;display:flex;flex-direction:column;align-items:center;gap:5px;font:inherit;color:inherit}
.zb-it.is-use{box-shadow:0 0 0 2px #b4392c}
.zb-it b{font-size:14px}
.zb-it i{font-style:normal;font-size:12.5px;display:inline-flex;align-items:center;gap:2px;color:#1d1b18}
.zb-it i svg{width:18px;height:11px}
.zb-it i.ok{color:#3f7a52}
.zb-it.is-poor i{color:#aaa294}
.zb-pv{width:64px;height:64px;border-radius:8px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
.zb-pv .zm-card{width:44px!important;position:static}
.zb-pv.av{border-radius:50%;width:56px;height:56px;background:#ebe5d8;box-shadow:0 0 0 1.5px #1d1b18;overflow:visible}
.zb-pv.av svg{position:absolute;inset:-6px;width:calc(100% + 12px);height:calc(100% + 12px)}
.zb-row{display:flex;align-items:center;gap:10px;border:1px solid #1d1b18;background:#fffdf8;border-radius:10px;padding:10px 12px;margin-bottom:8px}
.zb-row .t{flex:1;font-size:14.5px}
.zb-row .t small{display:block;color:#6a6358;font-size:12px;margin-top:2px}
.zb-btn{height:34px;padding:0 14px;border-radius:17px;border:1px solid #1d1b18;background:#fffdf8;font:inherit;font-size:14px;display:inline-flex;align-items:center;gap:3px;white-space:nowrap;color:#1d1b18}
.zb-btn svg{width:18px;height:11px}
.zb-btn.is-red{background:#b4392c;border-color:#b4392c;color:#fbf6ec}
.zb-btn[disabled]{opacity:.45}
.zb-ad{background:rgba(10,10,12,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:#f3eee3}
.zb-ad .box{width:min(78vw,320px);aspect-ratio:9/14;border-radius:16px;background:repeating-linear-gradient(45deg,#2a2a30 0 14px,#323239 14px 28px);display:flex;align-items:center;justify-content:center;font-size:15px;letter-spacing:.3em;color:#9a978f}
.zb-ad .cnt{position:absolute;top:calc(env(safe-area-inset-top) + 16px);right:16px;min-width:64px;height:32px;border-radius:16px;border:1px solid rgba(243,238,227,.5);display:flex;align-items:center;justify-content:center;font-size:14px;padding:0 12px;background:none;color:inherit;font-family:inherit}
.zb-items{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px}
.zb-chip{height:34px;padding:0 10px 0 6px;border:1px solid #1d1b18;border-radius:17px;background:#fffdf8;display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:13px;color:#1d1b18}
.zb-chip>svg,.zb-chip .gl svg{width:20px;height:20px}
.zb-chip i{font-style:normal;display:inline-flex;align-items:center;gap:1px;color:#6a6358;font-size:12px}
.zb-chip i svg{width:16px;height:10px}
.zb-chip[aria-pressed=true]{background:#1d1b18;color:#fbf6ec;border-color:#1d1b18}
.zb-chip[aria-pressed=true] i{color:#e3c98a}
.zb-chip[disabled]{opacity:.4}
.zb-chip .x2{font-weight:700;font-size:13px;width:20px;text-align:center;color:#b4392c}
.zb-chip[aria-pressed=true] .x2{color:#e3c98a}
.zb-chip .gl{display:inline-flex}
.zb-chip .rf{width:26px;height:26px;border-radius:50%;overflow:hidden;display:inline-flex;background:#fffdf8;box-shadow:0 0 0 1px rgba(29,27,24,.3)}
.zb-chip .rf svg{width:100%;height:100%}
.zb-chip .rb{width:17px;display:inline-flex}
.zb-chip .rb svg{width:100%;height:auto}
.zb-pick{position:fixed;inset:0;z-index:var(--zmz-pop,300);background:rgba(29,27,24,.55);display:flex;align-items:center;justify-content:center}
.zb-pick{--zm-card:#fffdf8;--zm-ink:#1d1b18;--zm-ink-mute:#6a6358}
.zb-pick-in{display:grid;gap:12px;padding:0}
.zb-pick-in button{border:0;background:none;padding:0;border-radius:9%/6.4%;cursor:pointer;-webkit-tap-highlight-color:transparent;font:inherit}
.zb-pick-in .zm-rc{box-shadow:0 3px 0 rgba(29,27,24,.85),0 8px 18px rgba(29,27,24,.35);transition:transform .15s}
.zb-pick-in button:active .zm-rc{transform:translateY(2px)}
.zb-pick-in button[aria-pressed=true] .zm-rc{box-shadow:0 0 0 3px #b4392c,0 3px 0 3px rgba(29,27,24,.85),0 10px 22px rgba(29,27,24,.4)}
.zb-ctrb{position:absolute;right:calc(100% + 9px);bottom:1px;width:24px;height:24px;padding:0;border:0;border-radius:5px;background:#b4392c;box-shadow:0 1px 0 rgba(29,27,24,.35),inset 0 0 0 1.5px rgba(251,246,236,.55);transform:rotate(-6deg);cursor:pointer;display:grid;place-items:center;pointer-events:auto;-webkit-tap-highlight-color:transparent}
.zb-ctrb svg{width:17px;height:17px;display:block}
.zb-ctrb:active{transform:rotate(-6deg) scale(.92)}
.zb-ctrb::after{content:'';position:absolute;inset:-10px}
.zb-ctrp{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(243,238,227,.5);-webkit-backdrop-filter:blur(1px);backdrop-filter:blur(1px);animation:zb-fade .18s ease both}
.zb-ctrp-in{display:grid;grid-template-columns:repeat(5,auto);gap:10px 8px;padding:14px 14px 12px;background:#fffdf8;border:1.5px solid #1d1b18;border-radius:14px;box-shadow:0 10px 26px rgba(20,18,15,.2);max-width:calc(100vw - 28px);position:relative}
.zb-ctrp-in::before{content:'';position:absolute;left:-6px;top:-6px;width:22px;height:22px;border-radius:5px;background:#b4392c url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Cg stroke='%23fbf6ec' stroke-width='2' stroke-linecap='round' fill='none'%3E%3Cpath d='M5 5.2h10M10 5.2v9.6M10 9.8h4M6 9.2v5.6M4.2 14.8h11.6'/%3E%3C/g%3E%3C/svg%3E") center/15px no-repeat;transform:rotate(-6deg);box-shadow:0 1px 0 rgba(29,27,24,.3)}
.zb-ctrp-in span{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;width:44px}
.zb-ctrp-in i{display:grid;place-items:center;width:38px;aspect-ratio:100/130;border-radius:7px;background:var(--bg);border:1.5px solid #fff;box-shadow:0 1px 3px rgba(29,27,24,.24)}
.zb-ctrp-in i svg{width:84%;height:auto}
.zb-ctrp-in b{position:absolute;right:-1px;top:34px;min-width:19px;height:19px;padding:0 4px;border-radius:10px;background:#1d1b18;color:#fbf6ec;font:700 12px/19px 'ZM Num','ZM Serif',serif;text-align:center;box-shadow:0 0 0 1.5px #fffdf8}
.zb-ctrp-in small{font-size:11px;line-height:1;color:#6a6358;white-space:nowrap}
.zb-ctrp-in span.z i{opacity:.35;filter:grayscale(1)}
.zb-ctrp-in span.z b{background:#d9d2c5;color:#8a8274}
.zb-ctrp-in span.z small{color:#b4ab9c}
@keyframes zb-fade{from{opacity:0}to{opacity:1}}
.zb-cnt-br .zm-seat-me .zm-count{top:auto!important;bottom:-7px!important;right:-9px!important;left:auto!important}
.zb-cnt-br .zm-seat-me .zm-turns{left:calc(100% + 14px)!important}
/* 手牌数挪到右下以后，原本在右下的联机信号小章 / 托管小机器人被它盖住（2026-12-01 查出）：这两个换到右上 */
.zb-cnt-br .zm-seat-me .zm-av .zn-badge{bottom:auto;top:-8px}
.zb-cnt-br .zm-seat-me.is-auto .zm-av::after{bottom:auto;top:-4px}
.zb-x2m{position:absolute;right:-14px;bottom:24px;z-index:4;font-size:9px;font-weight:700;color:#b4392c;background:#fbf6ec;border:1px solid #b4392c;border-radius:4px;padding:1px 2px;line-height:1;transform:rotate(-10deg);font-family:'ZM Num','ZM Serif',serif;opacity:.9}
.zb-cf{position:absolute;inset:0;z-index:5;background:rgba(29,27,24,0);display:flex;align-items:center;justify-content:center;transition:background .2s}
.zb-cf.is-on{background:rgba(29,27,24,.45)}
.zb-cf-in{width:min(80vw,300px);background:#f3eee3;border:1px solid #1d1b18;border-radius:14px;padding:20px 16px 16px;display:flex;flex-direction:column;align-items:center;gap:6px;transform:scale(.92);opacity:0;transition:transform .2s cubic-bezier(.2,.8,.25,1),opacity .2s}
.zb-cf.is-on .zb-cf-in{transform:none;opacity:1}
.zb-emo-cf{position:fixed;inset:0;z-index:var(--zmz-pop,300);font-family:'ZM Serif','Songti SC','Noto Serif SC',serif;color:#1d1b18}
.zb-emo-pic{display:block;width:96px;height:96px}.zb-emo-pic svg{width:100%;height:100%;display:block}
.zb-emo-cf .zb-btn svg{width:18px;height:18px}.zb-emo-short{color:#b4392c!important;margin-top:2px}
.zb-cf-in .zb-pv{width:96px;height:96px}
.zb-cf-in .zb-pv .zm-card{width:62px!important}
.zb-cf-in .zb-pv.av{width:80px;height:80px}
.zb-cf-in b{font-size:18px;margin-top:6px}
.zb-cf-in small{color:#6a6358;font-size:13px}
.zb-cf-btns{display:flex;gap:10px;margin-top:12px}
.zb-cf-btns .zb-btn{height:40px;padding:0 18px;font-size:15px}

.zb-frame{position:absolute;inset:-6px;pointer-events:none}
.zb-frame svg{width:100%;height:100%;overflow:visible!important;border-radius:0!important}
.zb-pv.av>svg{overflow:visible;border-radius:0}
.zb-fxp{position:fixed;left:0;top:0;pointer-events:none;z-index:var(--zmz-fly,500);will-change:transform,opacity}
.zb-card{border:1px solid #1d1b18;background:#fffdf8;border-radius:12px;padding:12px;margin-bottom:10px}
.zb-card .h{display:flex;align-items:center;justify-content:space-between;font-weight:700;margin-bottom:8px}
.zb-card .zb-row{margin-bottom:6px;padding:8px 10px}
.zb-tk{height:6px;border-radius:3px;background:#ebe5d8;margin-top:5px;overflow:hidden}
.zb-tk i{display:block;height:100%;background:#3f7a52}
.zb-top .zb-bal{margin-left:auto}
.zb-book{margin-left:8px;width:36px;height:36px}
.zb-book svg{width:20px;height:20px}
.zb-it{padding:16px 6px 12px;gap:7px}
.zb-pv.av{margin-top:6px}
.zb-pv.ic{background:#f3eee3;border-radius:14px}
.zb-pv.ic svg{width:40px;height:40px}
.zb-pv.ic .rb{width:30px;display:inline-flex}
.zb-pv.ic .rb svg{width:100%;height:auto}
.zb-pv.ic.big{width:96px;height:96px}
.zb-pv.ic.big svg{width:58px;height:58px}
.zb-pv.ic.big .rb{width:44px}
.zb-pv.fx{background:#ebe5d8}
.zb-pv.fx svg{width:42px;height:42px}
.zb-n{position:absolute;top:6px;right:6px;min-width:22px;height:22px;border-radius:11px;background:#1d1b18;color:#fbf6ec;font:700 12px/22px 'ZM Num',Georgia,serif;padding:0 6px}
.zb-face{display:flex;width:100%;height:100%;border-radius:50%;overflow:hidden}
.zb-face svg{width:100%;height:100%}
.zb-cats{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px}
.zb-cat{border:1px solid #1d1b18;background:#fffdf8;border-radius:14px;padding:8px 8px 12px;display:flex;flex-direction:column;align-items:stretch;gap:10px;font:inherit;color:#1d1b18}
.zb-cat b{font-size:15px;letter-spacing:.06em}
.zb-cv{position:relative;height:118px;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:inset 0 0 0 1px rgba(29,27,24,.15)}
.zb-cv-card{width:46px;display:inline-flex;transform:rotate(-6deg)}
.zb-cv-card .zm-card{width:46px!important;position:static}
.zb-cv-card.f{transform:rotate(5deg)}
.zb-cv-card.b0{transform:rotate(-12deg) translateX(10px)}
.zb-cv-card.b1{transform:translateY(-4px);z-index:1}
.zb-cv-card.b2{transform:rotate(12deg) translateX(-10px)}
.zb-cv-fx{position:absolute;right:16px;top:12px;width:40px;height:40px}
.zb-pv.av.big{width:70px;height:70px}
.zb-sub{position:absolute;inset:0;background:#f3eee3;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .3s cubic-bezier(.2,.8,.25,1);z-index:3;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.zb-sub.is-on{transform:none}
.zb-scene-wrap{padding:12px 12px 0}
.zb-scene{position:relative;height:min(46vh,340px);border-radius:12px;border:1px solid #1d1b18;outline:1px solid rgba(29,27,24,.3);outline-offset:-5px;overflow:hidden;transition:background-color .35s}
.zb-sc-opp{position:absolute;top:8%;width:46px;height:46px;border-radius:50%;box-shadow:0 0 0 1.5px #1d1b18;background:#ebe5d8}
.zb-sc-opp.l{left:20%}.zb-sc-opp.r{right:20%}
.zb-sc-piles{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);display:flex;gap:22px}
.zb-sc-deck{position:relative;width:52px;height:73px}
.zb-sc-deck>span{position:absolute;inset:0;display:block}
.zb-sc-deck .zm-card,.zb-sc-disc .zm-card{width:52px!important;position:static}
.zb-sc-disc{width:52px;display:block;transform:rotate(7deg)}
.zb-sc-me{position:absolute;left:9%;bottom:30%}
.zb-sc-me .zb-pv.av{width:50px;height:50px;margin:0}
.zb-sc-hand{position:absolute;left:0;right:0;bottom:-14px;display:flex;justify-content:center}
.zb-sc-hand>span{width:58px;margin:0 -7px;transform-origin:50% 120%;display:block}
.zb-sc-hand .zm-card{width:58px!important;position:static}
.zb-opts{display:flex;gap:10px;overflow-x:auto;padding:14px 12px 6px;-webkit-overflow-scrolling:touch;scrollbar-width:none}
.zb-opts::-webkit-scrollbar{display:none}
.zb-opt{flex:none;width:92px;border:1px solid #1d1b18;background:#fffdf8;border-radius:12px;padding:12px 4px 9px;display:flex;flex-direction:column;align-items:center;gap:6px;font:inherit;color:#1d1b18}
.zb-opt .zb-pv{width:56px;height:56px}
.zb-opt .zb-pv .zm-card{width:38px!important}
.zb-opt .zb-pv.av{width:48px;height:48px;margin-top:4px}
.zb-opt b{font-size:14px}
.zb-opt i{font-style:normal;font-size:12px;display:inline-flex;align-items:center;gap:2px}
.zb-opt i svg{width:16px;height:10px}
.zb-opt i.ok{color:#3f7a52}
.zb-opt.is-sel{box-shadow:0 0 0 2.5px #b4392c}
.zb-act{padding:10px 16px 16px;margin-top:auto}
.zb-big{width:100%;height:52px;border-radius:26px;border:1px solid #1d1b18;background:#fffdf8;font:inherit;font-size:17px;letter-spacing:.08em;display:flex;align-items:center;justify-content:center;gap:4px;color:#1d1b18}
.zb-big svg{width:24px;height:15px}
.zb-big.is-red{background:#b4392c;border-color:#b4392c;color:#fbf6ec}
.zb-big[disabled]{opacity:.55}
.zb-q{display:flex;align-items:center;gap:16px;margin-top:8px}
.zb-q button{width:34px;height:34px;border-radius:50%;border:1px solid #1d1b18;background:#fffdf8;font:inherit;font-size:18px;line-height:1;color:#1d1b18}
.zb-q button[disabled]{opacity:.35}
.zb-q b{min-width:22px;text-align:center;font-size:20px;margin:0!important;font-family:'ZM Num',Georgia,serif}
.zb-chip i.inv{min-width:18px;height:18px;border-radius:9px;background:#3f7a52;color:#fbf6ec;justify-content:center;font-weight:700;font-size:11px;padding:0 5px}
.zb-pshop{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 14px 0 11px;border-radius:18px;border:1.5px solid #1d1b18;background:#b4392c;color:#fffdf8;font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;box-shadow:0 2px 0 #1d1b18;cursor:pointer}
.zb-pshop svg{width:18px;height:18px}
.zb-pshop:active{transform:translateY(2px);box-shadow:none}

.zb-ckpop{position:fixed;z-index:90}
.zb-ck-fish svg{width:64px;height:40px}
.zb-ck-amt{font:700 26px/1.2 'ZM Num',Georgia,serif;color:#b4392c;margin-top:2px}
.zb-ck-btns{display:flex;gap:10px;justify-content:center;margin-top:14px}
.zb-ck-btns .zb-btn{height:40px;font-size:15px;padding:0 16px}
.zb-sub{display:block;margin-top:3px;font-size:11.5px;font-weight:400;color:#8a8275}
.zb-shop{display:flex;flex-direction:column}
.zb-shop .zb-scene-wrap{padding:10px 12px 0;flex:1;min-height:0;display:flex}
.zb-scene-if{position:absolute;left:0;top:0;border:0;transform-origin:0 0;pointer-events:none;opacity:0;transition:opacity .45s;background:transparent}
.zb-scene.is-live .zb-scene-if{opacity:1}
/* 嵌在商店里的那局（?zmshow=1）：没有按钮、顶栏，只看牌局 */
.zm-app.is-show .zm-band,.zm-app.is-show .zm-topbar,.zm-app.is-show .zm-cover{visibility:hidden!important}
/* 11-27 用户：预览里没有摸牌 / 出牌键，头像和手牌之间空太宽 → 那一行（我的头像 + 按钮带）收窄；行数不变，只改高度 */
.zm-app.is-show .zm-table{grid-template-rows:46px auto minmax(0,1fr) 34px auto!important}
.zb-shop .zb-scene{--zm-ink:#1d1b18;--zm-card:#fffdf8;--u:60px;flex:1;height:auto;min-height:300px;max-height:560px;position:relative;border-radius:14px;border:1px solid #1d1b18;outline:none;overflow:hidden;transition:background-color .35s;background-color:#f3eee3}
.zb-shop .zb-tabs{padding:12px 12px 0}
.zb-shop .zb-tabs button{position:relative;font-size:14px;height:34px;color:#1d1b18}
.zb-shop .zb-tabs button[aria-pressed=true]{color:#fbf6ec}
.zb-tabs .dot{position:absolute;top:4px;right:9px;width:6px;height:6px;border-radius:50%;background:#b4392c}
/* 最小的手机（320×568）+ 余额过百万（2026-12-26，照拱猪刁钻测试第八轮 72 条，量出来的）：标题「商店」断成两行、「出牌特效」断成两行、
 * 对局预览的框最少 300 高，比留给它的地方高，下沿压到分类键底下 */
.zb-top h2{white-space:nowrap}
.zb-tabs button{white-space:nowrap;padding:0 4px}
.zb-shop .zb-scene{min-height:min(300px,36vh)}
@media(max-width:360px){.zb-shop .zb-tabs button{font-size:13px}.zb-top .zb-bal{font-size:15px;gap:3px}.zb-top .zb-bal svg{width:22px;height:14px}.zb-top .zb-seal{margin-left:0}.zb-top{gap:6px}}
.zb-shop .zb-opts{padding:12px 12px 4px}
.zb-opt{position:relative;justify-content:flex-start}
.zb-opt.is-own b{margin-bottom:2px}
.zb-on{position:absolute;z-index:3;top:6px;right:6px;width:18px;height:18px;border-radius:50%;background:#b4392c;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #fffdf8}
.zb-on svg{width:13px;height:13px}
.zb-big.is-idle{visibility:hidden}
.zb-it2 small{font-size:10.5px!important;letter-spacing:-.02em}
.zb-shop .zb-act{padding:8px 16px calc(12px + env(safe-area-inset-bottom));margin-top:0}
.zb-cf-list{width:100%;display:flex;flex-direction:column;gap:8px}
.zb-cf-row{display:flex;align-items:center;gap:10px}
.zb-cf-row .zb-pv{width:44px;height:44px;flex:none}
.zb-cf-row .zb-pv .zm-card{width:30px!important}
.zb-cf-row .zb-pv.av{width:38px;height:38px;margin:0 3px}
.zb-cf-row .zb-pv.fx svg{width:30px;height:30px}
.zb-cf-row span{flex:1;display:flex;flex-direction:column}
.zb-cf-row span b{font-size:15px;margin:0}
.zb-cf-row span small{font-size:12px}
.zb-cf-row>i{font-style:normal;font-size:13px;display:inline-flex;align-items:center;gap:2px}
.zb-cf-row>i svg{width:16px;height:10px}
.zb-items.zr-box{display:block;margin-top:10px;padding:9px 10px 13px}
.zb-ih{display:flex;align-items:center;justify-content:space-between;margin:0 2px 9px;font-size:13px;line-height:18px}
.zb-ih b{font-weight:700;color:#1d1b18;letter-spacing:.04em}
.zb-ih em{font-style:normal;color:#8a8274;display:inline-flex;align-items:center;gap:2px}
.zb-ih em.on{color:#b4392c;font-family:'ZM Num','ZM Serif',serif}
.zb-ih em svg{width:15px;height:9px}
.zb-mt{--zm-ink:#1d1b18;--zm-card:#fffdf8;--u:30px;position:relative;height:156px;margin:0 0 10px;border-radius:10px;border:1px solid #1d1b18;outline:1px solid rgba(29,27,24,.3);outline-offset:-4px;overflow:hidden;transition:background-color .3s}
.zb-mt-rim{position:absolute;left:12%;right:12%;top:20px;bottom:50px;border:1.5px solid rgba(201,162,74,.38);border-radius:16px}
.zb-mt-av{position:absolute;width:26px;height:26px;border-radius:50%;background:#ebe5d8;box-shadow:0 0 0 1.2px #1d1b18}
.zb-mt-av .zb-face,.zb-mt-av .zb-face svg{display:block;width:100%;height:100%;border-radius:50%;overflow:hidden}
.zb-mt-av>svg{position:absolute;inset:-11%;width:122%;height:122%;overflow:visible}
.zb-mt-av.o0{left:38%;top:7px;transform:translateX(-50%)}.zb-mt-av.o1{left:62%;top:7px;transform:translateX(-50%)}
.zb-mt-av.me{width:32px;height:32px;left:calc(12% - 12px);bottom:40px}
.zb-mt-deck{position:absolute;left:calc(50% - 34px);top:44px;width:28px;height:39px}
.zb-mt-deck>i{position:absolute;inset:0;display:block}
.zb-mt-deck>i:first-child{transform:translate(1.5px,2px)}
.zb-mt-deck .zm-card,.zb-mt-dc .zm-card{width:100%!important;position:relative}
.zb-mt-hand .zm-card{width:34px!important;flex:none;position:relative}
.zb-mt-deck svg{width:100%;height:auto;display:block}
.zb-mt-dc{position:absolute;left:calc(50% + 8px);top:44px;width:28px;transform:rotate(6deg)}
.zb-mt-hand{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);display:flex}
.zb-mt-hand>*{width:34px;flex:none}
.zb-mt-hand>*+*{margin-left:-6px}
.zb-dress{padding:9px 10px 11px!important}
.zb-dr-h{font-size:14px;margin:0 2px 8px}
.zb-dr-row{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.zb-dr-c,.zb-dr-o{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;border:0;background:none;padding:4px 0 2px;border-radius:10px;font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zb-dr-c small,.zb-dr-o small{font-size:11.5px;color:#6a6358;white-space:nowrap}
.zb-dr-c[aria-pressed=true]{background:rgba(29,27,24,.06)}
.zb-dr-c[aria-pressed=true] small{color:#1d1b18;font-weight:700}
.zb-dr-pv{width:52px;height:52px;display:grid;place-items:center}
.zb-dr-pv>.zb-pv{transform:scale(.72);flex:none}
.zb-dr-pv>.zb-pv.av{transform:scale(.62);margin:0}
.zb-dr-pv>i{font-style:normal;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:1.5px dashed rgba(29,27,24,.3)}
.zb-dr-pv>i svg{width:24px;height:15px}
.zb-dr-opts{display:flex;gap:4px;overflow-x:auto;margin-top:8px;padding:8px 2px 2px;border-top:1px solid rgba(29,27,24,.12);scrollbar-width:none}
.zb-dr-opts::-webkit-scrollbar{display:none}
.zb-dr-o{flex:none;width:64px}
.zb-dr-o .zb-on{top:0;right:4px;transform:scale(.8)}
.zb-dr-shop small{color:#b4392c}
.zb-items.is-lock{opacity:.55;pointer-events:none}
.zb-items .zr-chips{justify-content:space-around}
.zb-items .zr-chips.is-many{display:flex;justify-content:flex-start;gap:0;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;margin:-4px -10px -6px;padding:4px 0 6px;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 var(--ml,0px),#000 calc(100% - var(--mr,22px)),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 var(--ml,0px),#000 calc(100% - var(--mr,22px)),transparent 100%)}   /* 道具多于 5 件（2026-11-28 加必有索要 / 跳过 / 抽底）：一行横着滑，右边露半张 + 渐隐 = 后面还有（先前排两行，开局单超出屏幕） */
.zb-items .zr-chips.is-many::-webkit-scrollbar{display:none}
.zb-items .zr-chips.is-many.has-l{--ml:22px}
.zb-items .zr-chips.is-many.no-r{--mr:0px}
.zb-items .zr-chips.is-many>.zb-it2{flex:0 0 calc(100% / 4.6);max-width:none;box-sizing:border-box;padding:0 5px;scroll-snap-align:start}
.zb-it2{display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;flex:1;max-width:72px;border:0;background:none;padding:0;font:inherit;color:inherit;-webkit-tap-highlight-color:transparent;cursor:pointer}
.zb-it2 .zr-mc{transition:box-shadow .2s,transform .2s}
.zb-it2 .zr-mc>svg{width:78%}
.zb-it2 .zr-mc .rb,.zb-it2 .zr-mc .rf{display:flex;width:100%;height:100%}
.zb-it2 .zr-mc .rb svg,.zb-it2 .zr-mc .rf svg{width:100%;height:100%}
.zb-it2 small{font-size:11.5px;color:#6a6358;white-space:nowrap}
.zb-it2 .pr{align-self:stretch;border-top:1px solid rgba(29,27,24,.13);padding-top:4px;display:inline-flex;align-items:center;justify-content:center;gap:1px;font-size:11.5px;color:#6a6358;white-space:nowrap;font-family:'ZM Num','ZM Serif',serif}
.zb-it2 .pr svg{width:15px;height:9px}
.zb-it2{position:relative}
.zb-it2:focus-visible{outline-offset:-2px;border-radius:10px}
.zb-it2 .pr:empty::after{content:'\\00a0'}
.zb-by{position:absolute;top:-7px;left:calc(50% + 9px);width:19px;height:19px;border-radius:50%;overflow:hidden;background:#ebe5d8;box-shadow:0 0 0 1.5px #fffdf8,0 0 0 2.6px #1d1b18;display:flex;align-items:center;justify-content:center;font-size:10px;color:#1d1b18}
.zb-by svg{width:100%;height:100%;display:block}
.zb-x2r{font-style:normal;font-size:.62em;margin-left:2px;font-weight:700;opacity:.85;letter-spacing:0}
/* 领奖台上我那颗胶囊本来就窄（台子 104px 宽），×2 跟在数字后面会把胶囊撑出台子（2026-11-28 用户）：改成胶囊右上角斜盖的一枚小红印（同发牌时那枚 ×2 印），不占宽度 */
.zm-pod .zmw-ln>b{position:relative}
.zm-pod .zb-x2r{position:absolute;top:-15px;right:-3px;margin:0;font-size:9px;line-height:1;padding:1px 2px;color:#b4392c;background:#fbf6ec;border:1px solid #b4392c;border-radius:4px;transform:rotate(-10deg);opacity:1;font-family:'ZM Num','ZM Serif',serif;pointer-events:none}
.zb-it2[aria-pressed=true] .zr-mc{box-shadow:0 0 0 2px #b4392c,0 2px 5px rgba(29,27,24,.25);transform:translateY(-2px)}
.zb-it2[aria-pressed=true] small{color:#1d1b18;font-weight:700}
.zb-it2[aria-pressed=true] .pr{color:#b4392c;border-top-color:rgba(180,57,44,.35)}
.zb-it2:is(.is-short,.is-full) .zr-mc,.zb-it2:is(.is-short,.is-full) small,.zb-it2.is-full .pr{opacity:.42;filter:grayscale(.6)}
.zb-it2.is-short .pr{color:#b4392c;opacity:.75}
.zb-it2.is-over .zr-mc{box-shadow:0 0 0 2px #b4392c,0 2px 5px rgba(29,27,24,.25)}
.zb-it2.is-over .pr{color:#b4392c;font-weight:700}
.zb-ih em.is-over{color:#b4392c}
` + Object.keys(BACK_FILL).filter((k) => k !== 'navy').map((k) => `.zb-back-${k} .zm-card.is-back svg>rect:first-child{fill:${BACK_FILL[k]}}`).join('\n') + '\n' +
      `.zb-back-gilt .zm-card.is-back svg>rect:nth-child(2){stroke:#f3d58a}\n` +
      Object.keys(FELT).filter((k) => FELT[k]).map((k) => `.zb-felt-${k}.zm-app{${feltStyle(k)}}`).join('\n');
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

    // ── 假广告（接口照微信激励视频：show() 之后 onClose({ isEnded })；以后换真的只改这里）──
    const AD_SEC = 5;
    function rewarded(slot) {
      return new Promise((resolve) => {
        const m = document.createElement('div');
        m.className = 'zb-ad'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', '广告');
        m.dataset.slot = slot;
        m.innerHTML = '<div class="box">广告位</div><button type="button" class="cnt">' + AD_SEC + '</button>';
        document.body.appendChild(m);
        const cnt = m.querySelector('.cnt');
        let left = AD_SEC;
        const iv = setInterval(() => { left--; cnt.textContent = left > 0 ? String(left) : '领取'; if (left <= 0) clearInterval(iv); }, 1000);
        cnt.addEventListener('click', () => { clearInterval(iv); m.remove(); resolve({ isEnded: left <= 0 }); });
      });
    }
    if (BETA) root.ZhamaoAds = { rewarded };
    const adThen = (slot, fn) => rewarded(slot).then((r) => { if (r.isEnded) fn(); });

    // ── 商店 ──
    /* 2026-11-27 用户第三轮：
     *   道具可以囤：商店里买多少都行，同一样东西当天越买越贵（第 k 件 = 原价 ×(1 + 0.2(k−1))，最多 3 倍，取整百）；开局单里先用存货，没存货也能当场买（同一个价、同样算进当天的件数）。
     *   价格不再跟着本场门票走（能囤就不能按场定价），一律按顶格门票：记牌器一局 / 加倍 / 作废 / 交换 600，挑角色 900（1.5 张），记牌器一整天 3,000（一天一次，不涨）。
     *   账本挪到右上角小本子里，主页面不放；开局道具不写说明。
     *   外观：第一层四张大卡（选购桌布 / 牌背 / 头像框 / 出牌特效），点进去是一张真的小牌桌，点不同的款当场换上去看（头像框套的是你自己的头像，出牌特效会在弃牌堆上放）。
     *   买完停在原地（不重画整页、不跳回顶上）；按钮叫「购买」 */
    const BACK_SVG = window.ZMIC ? window.ZMIC.back() : '';
    const BOOK_SVG = window.ZMIC ? window.ZMIC.ink('tut') : '';
    const X2_IC = window.ZMIC ? window.ZMIC.x2() : '';
    let shop = null, tab = 'look', sub = null;
    let balEls = [];
    function paintBal() { balEls = balEls.filter((e) => e.isConnected); balEls.forEach((e) => { if (!e.__zbHold) e.textContent = fmt(bal()); }); }
    const balHtml = () => '<span class="zb-bal">' + FISH() + '<b data-zbbal>' + fmt(bal()) + '</b></span><span class="zb-seal">内测</span>';
    function grabBal(el) { el.querySelectorAll('[data-zbbal]').forEach((e) => balEls.push(e)); }

    // 道具（2026-11-27 用户第四轮：商店不卖道具、不囤，只在单机开局当场买，一局一件，不涨价）
    const ITEM_NAME = { counter: '记牌器', x2: '加倍', role: '挑角色', nope: '必有作废', swap: '必有交换', favor: '必有索要', skip: '必有跳过', bottom: '必有抽底' };
    // 记牌器：一局 600，当天花满 3,000（= 原来「一整天」的价）后当天剩下的局都免费
    /* 今天花了多少跟着人走（w = 谁花的），以服务器说的为准（钱包摘要的 ctr，每次对数时收）。以前只记在这台手机上：一个人花满了，
     * 换别的账号也写「今日畅用」、一点还是扣钱；自己换一台手机又写 600（2026-12-26 刁钻测试第十七轮） */
    function ctrSpent() {
      const t = today(), w = W() && W().who ? W().who() : '';
      if (!d.ctr || d.ctr.d !== t || (d.ctr.w && w && d.ctr.w !== w)) d.ctr = { d: t, n: 0 };
      if (w) d.ctr.w = w;
      return d.ctr.n;
    }
    function ctrFrom(s) {
      if (!s || s.ctr == null || s.ctrDay !== today() || !W().idle || !W().idle() || ctrSpent() === s.ctr) return;
      d.ctr.n = s.ctr; save();
    }
    if (W() && W().state) ctrFrom(W().state());
    const priceAt = (k) => (k === 'counter' ? (counterDayOn() ? 0 : Math.min(BASE.counter, BASE.counterDay - ctrSpent())) : BASE[k]);
    /* 开局道具当场买（2026-11-28 起所有玩家）：后端 action=item op=buy，价钱服务器定（同 BASE）；本机先按 priceAt 摆。返回这笔的 key（加倍结算 / 联机退回要用） */
    function takeBuy(k, src) {
      const p = priceAt(k), key = W() && W().itemKey ? W().itemKey() : 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      d.log.unshift({ at: Date.now(), amt: -p, why: ITEM_NAME[k] + (src === 'online' ? '（联机）' : '') }); d.log = d.log.slice(0, 60);
      // 单机：不单独发，记给钱包，跟这局门票合成一笔（不够就一分不扣；2026-11-28 一致性第二步）。联机：准备时当场买，没开成退
      if (src !== 'online' && W() && W().startItem) W().startItem(k, key, p);
      else if (W() && W().item) W().item('buy', { it: k, key, src: src || 'solo' }, -p).catch(() => { /* 服务器没扣上（余额不够 / 网断）：钱包已按服务器的数摆回去 */ });
      if (k === 'counter') { ctrSpent(); d.ctr.n += p; }
      save();
      return key;
    }
    function giveBack(k, key, amt) {   // 联机准备时垫的钱没开成：退回那一笔（服务器只退一次）
      d.log.unshift({ at: Date.now(), amt, why: ITEM_NAME[k] + '退回（没开局）' }); d.log = d.log.slice(0, 60);
      if (k === 'counter') { ctrSpent(); d.ctr.n = Math.max(0, d.ctr.n - amt); }
      save();
      if (key && W() && W().item) W().item('back', { key }, amt).catch(() => {});
    }
    if (d.inv || d.bd) {   // 第三轮囤的道具按原价退回（第四轮商店不卖道具了）
      let t = 0; Object.keys(d.inv || {}).forEach((k) => { t += (d.inv[k] | 0) * (BASE[k] || 0); });
      delete d.inv; delete d.bd;
      if (t > 0) book(t, '道具存货退回'); else save();
    }

    function previewHtml(cat, id) {
      if (cat === 'felt') return '<span class="zb-pv" style="' + feltStyle(id) + ';box-shadow:inset 0 0 0 1px rgba(29,27,24,.22)"></span>';
      if (cat === 'back') return '<span class="zb-pv">' + backOf(id) + '</span>';
      if (cat === 'frame') return '<span class="zb-pv av">' + myFace() + (FRAME_SVG[id] || '') + '</span>';
      return '<span class="zb-pv fx">' + FX_IC[id] + '</span>';
    }
    const FX_IC = {
      none: '<svg viewBox="0 0 40 40"><path d="M12 28 28 12" stroke="#aaa294" stroke-width="2" stroke-linecap="round"/><circle cx="20" cy="20" r="11" fill="none" stroke="#aaa294" stroke-width="2"/></svg>',
      petals: '<svg viewBox="0 0 40 40">' + [0, 72, 144, 216, 288].map((a) => '<ellipse cx="20" cy="12" rx="5" ry="8" fill="#f2a7b5" transform="rotate(' + a + ' 20 20)"/>').join('') + '<circle cx="20" cy="20" r="3" fill="#e3b64a"/></svg>',
      fish: '<svg viewBox="0 0 40 40"><g transform="translate(5 10) scale(.9)">' + '<path d="M3 10c4-6 11-8 17-6 3 1 5 3 6 6-1 3-3 5-6 6-6 2-13 0-17-6Z" fill="#e3a83f" stroke="#1d1b18" stroke-width="1.6"/><path d="M25 10l5-5v10Z" fill="#e3a83f" stroke="#1d1b18" stroke-width="1.6"/><circle cx="7" cy="9" r="1.2" fill="#1d1b18"/></g><circle cx="33" cy="9" r="2" fill="#9cc6e0"/><circle cx="36" cy="15" r="1.3" fill="#9cc6e0"/></svg>',
      sparks: '<svg viewBox="0 0 40 40"><path d="M20 4l3 11 11 3-11 3-3 11-3-11-11-3 11-3z" fill="#e3b64a"/><path d="M32 26l1.2 4 4 1.2-4 1.2L32 36l-1.2-3.6-4-1.2 4-1.2z" fill="#e3b64a" opacity=".8"/></svg>',
    };
    function backOf(id) {   // 牌背预览：直接把底色写进这张的 svg，不靠外层 class
      let h = TB() ? TB().backHtml() : '';
      h = h.replace(/(<rect[^>]*?fill=")[^"]*/, '$1' + (BACK_FILL[id] || BACK_FILL.navy));
      if (id === 'gilt') { let i = 0; h = h.replace(/<rect[^>]*>/g, (r) => (++i === 2 ? r.replace(/stroke="[^"]*"/, 'stroke="#f3d58a"') : r)); }
      return h;
    }
    const AVS = () => root.GongzhuAvatars || null;
    function myFace() {
      const p = TB() && TB().profile ? TB().profile() : null, a = AVS();
      const svg = p && p.avatar && a && a.byId[p.avatar] ? a.byId[p.avatar].svg : (a ? a.svg('cat') : '');
      return '<span class="zb-face">' + svg + '</span>';
    }

    /* 商店（2026-11-27 用户第四轮）：一进来就是一局自动在打的牌桌（机器猫出牌、摸牌，我出牌放特效），
     * 下面四个页签（桌布 / 牌背 / 头像框 / 出牌特效）挑款，几样组合起来一起看、一起买；不再有第一层菜单，不卖道具 */
    const CATS_ORDER = ['felt', 'back', 'frame', 'fx'];
    let sel = null, scene = null;
    const owns = (cat, id) => d.own[cat].includes(id);
    /* 外观跟着账号走（2026-11-28 第三步）：买了哪些以服务器为准（钱包摘要的 look.own），本机那份照着并上；用着哪款这台设备打开时跟服务器对一次，之后换了就报上去。
     * 以前只记在本机的：站长账号报上去并进服务器一次（adopt）；不是站长的并不上，本机那份照旧留着 */
    let useSynced = false, useT = 0;
    function pushUse() { clearTimeout(useT); useT = setTimeout(() => { if (W() && W().lookUse) W().lookUse(Object.assign({}, d.use)); }, 600); }
    function syncLook() {
      const ws = W() && W().state ? W().state() : null, L = ws && ws.look;
      if (!L || !L.own) return;
      let ch = false;
      const extra = Object.keys(CAT).some((c) => (d.own[c] || []).some((id) => !(L.own[c] || []).includes(id)));
      // 只做一次（d.lookV）：这一版之前买的才并；之后本机多出来的只可能是「正在买、服务器还没确认」的，不能拿去并（那等于白送）
      if (d.lookV !== 1) {
        d.lookV = 1; ch = true;
        if (extra && BETA && W().lookAdopt) W().lookAdopt(d.own, d.use).catch(() => {});
      }
      Object.keys(CAT).forEach((c) => { (L.own[c] || []).forEach((id) => { if (CAT[c].some((x) => x[0] === id) && !d.own[c].includes(id)) { d.own[c].push(id); ch = true; } }); });
      if (!useSynced && L.use) {
        useSynced = true;
        Object.keys(CAT).forEach((c) => { if (L.use[c] && owns(c, L.use[c]) && d.use[c] !== L.use[c] && (L.use[c] !== CAT[c][0][0] || !extra)) { d.use[c] = L.use[c]; ch = true; } });
        if (ch && (BETA || SHOW)) { try { applyLook(); } catch (_) { /* */ } }
      }
      if (ch) save();
    }
    const priceOf = (cat, id) => (CAT[cat].find((x) => x[0] === id) || [0, 0, 0])[2];
    const nameOf = (cat, id) => (CAT[cat].find((x) => x[0] === id) || [0, ''])[1];
    const toBuy = () => CATS_ORDER.filter((c) => !owns(c, sel[c]));
    /* 款式格（2026-11-27 用户：「使用中」「已拥有」几个字笨拙，没买的也别灰得像售罄）：
     *   没买：底下写价钱；已拥有：不写字；正用着：右上角一枚小红印（勾）；选中看的这款：红框 */
    const USE_MARK = '<span class="zb-on" aria-hidden="true">' + (window.ZMIC ? window.ZMIC.tick('#fffdf8', 3) : '') + '</span>';
    function optsHtml() {
      return CAT[tab].map(([id, name, p]) => {
        const own = owns(tab, id), use = d.use[tab] === id;
        return '<button type="button" class="zb-opt' + (id === sel[tab] ? ' is-sel' : '') + (own ? ' is-own' : '') + '" data-o="' + id + '" aria-label="' + name + (use ? '（正在用）' : own ? '' : '（' + fmt(p) + '）') + '">' + (use ? USE_MARK : '') + previewHtml(tab, id) + '<b>' + name + '</b>' + (own ? '' : '<i>' + FISH() + fmt(p) + '</i>') + '</button>';
      }).join('');
    }
    function actHtml() {
      const nb = toBuy();
      if (nb.length) { const t = nb.reduce((s, c) => s + priceOf(c, sel[c]), 0); return '<button type="button" class="zb-big is-red" data-act="buy"' + (bal() < t ? ' disabled' : '') + '>购买' + (nb.length > 1 ? ' ' + nb.length + ' 件' : '') + ' ' + FISH() + fmt(t) + '</button>'; }
      return '<button type="button" class="zb-big is-idle" disabled aria-hidden="true"></button>';   // 已经是这一身：按钮收起（留着位置不跳）
    }
    function shopHtml() {
      return '<div class="zb-top"><button type="button" class="zb-x" data-zb="close" aria-label="返回">' + BACK_SVG + '</button><h2>商店</h2>' + balHtml() +
        '<button type="button" class="zb-x zb-book" data-zb="ledger" aria-label="账本">' + BOOK_SVG + '</button></div>' +
        '<div class="zb-scene-wrap"><div class="zb-scene"></div></div>' +
        '<div class="zb-tabs">' + CATS_ORDER.map((c) => '<button type="button" data-zbtab="' + c + '" aria-pressed="' + (tab === c) + '">' + CAT_NAME[c] + (!owns(c, sel[c]) ? '<i class="dot"></i>' : '') + '</button>').join('') + '</div>' +
        '<div class="zb-opts">' + optsHtml() + '</div><div class="zb-act">' + actHtml() + '</div>';
    }
    function paintShop(keepScroll) {   // 只换页签 / 款式 / 按钮，牌桌那局接着打
      if (!shop) return;
      shop.querySelectorAll('[data-zbtab]').forEach((b) => { const c = b.dataset.zbtab; b.setAttribute('aria-pressed', String(tab === c)); b.innerHTML = CAT_NAME[c] + (!owns(c, sel[c]) ? '<i class="dot"></i>' : ''); });
      const ol = shop.querySelector('.zb-opts'), x = ol.scrollLeft; ol.innerHTML = optsHtml(); ol.scrollLeft = keepScroll ? x : 0;
      shop.querySelector('.zb-act').innerHTML = actHtml();
      if (scene) scene.look(sel);
    }
    function openShop() {
      sel = Object.assign({}, d.use); tab = 'felt';
      if (!shop) {
        shop = document.createElement('section');
        shop.className = 'zb-shop'; shop.setAttribute('role', 'dialog'); shop.setAttribute('aria-label', '商店');
        document.body.appendChild(shop);
        shop.addEventListener('click', onShop);
      }
      shop.innerHTML = shopHtml(); grabBal(shop);
      shop.hidden = false;
      if (scene) scene.stop();
      scene = liveScene(shop.querySelector('.zb-scene'), sel);
      requestAnimationFrame(() => requestAnimationFrame(() => shop.classList.add('is-on')));
    }
    /* 确认卡：要买的几样一行一行列出来 + 合计。「购买」→ 余额滚下去、鱼游到牌桌上 */
    let buying = false;
    function confirmBuy(o, tile, done) {
      if (buying) return;
      const m = document.createElement('div');
      m.className = 'zb-cf';
      m.innerHTML = '<div class="zb-cf-in" role="dialog" aria-label="确认购买">' + o.body +
        '<div class="zb-cf-btns"><button type="button" class="zb-btn" data-cf="no">取消</button><button type="button" class="zb-btn is-red" data-cf="yes"' + (bal() < o.price ? ' disabled' : '') + '>购买 ' + FISH() + fmt(o.price) + '</button></div></div>';
      (sub || shop).appendChild(m);
      requestAnimationFrame(() => m.classList.add('is-on'));
      const close = () => { m.classList.remove('is-on'); setTimeout(() => m.remove(), 200); };
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-cf]');
        if (!b) { if (e.target === m) close(); return; }
        if (b.dataset.cf === 'no') { close(); return; }
        if (buying || b.disabled) return;
        buying = true;
        const host = sub || shop, num = host.querySelector('.zb-top [data-zbbal]'), from = bal(), fx = root.ZhamaoWalletFx;
        close();
        if (num) num.__zbHold = true;
        done();
        const to = bal();
        if (num) num.textContent = fmt(from);
        const end = () => { buying = false; if (num) num.__zbHold = false; paintBal(); if (o.after) o.after(); };
        if (fx && num) {
          fx.roll(num, from, to, 520);
          fx.school(FISH(), num, tile, 4, { spread: 12, gap: 90, dur: 620, lift: -30, size: 24, noBump: true })   // 11-28 用户：买完整个窗口猛抖几下 = 4 条鱼落进牌桌、牌桌每条弹一次（整块牌桌放大 3%）；落进牌桌不弹
         .then(end, end);
        } else end();
      });
    }
    function closeShop() { if (!shop) return; closeSub(true); shop.classList.remove('is-on'); if (scene) { scene.stop(); scene = null; } setTimeout(() => { shop.hidden = true; }, 320); }
    /* 电脑按 Esc、安卓按系统「返回」（back-key.js 把「返回」当 Esc 发给最上面那层）：确认卡开着 = 取消；账本开着 = 退回商店；不然关商店。
     * 2026-12-26 照拱猪刁钻测试第十、十一轮（92 条）实测：以前商店不认 Esc，安卓在商店里按「返回」怎么按都关不掉。付款的鱼还在游时不收，演完再按 */
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.isComposing || !shop || shop.hidden || !shop.classList.contains('is-on')) return;
      const h = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      if (!h || !shop.contains(h)) return;   // 上面还盖着别的（档案、登录框）：归它们管
      e.preventDefault(); e.stopImmediatePropagation();
      if (buying) return;
      const no = shop.querySelector('.zb-cf.is-on [data-cf="no"]');
      if (no) no.click(); else if (sub) closeSub(); else closeShop();
    }, true);
    function onShop(e) {
      if (sub && sub.contains(e.target)) return;
      const t = e.target.closest('[data-zbtab]');
      if (t) { tab = t.dataset.zbtab; paintShop(false); return; }
      const a = e.target.closest('[data-zb]');
      if (a) { if (a.dataset.zb === 'close') closeShop(); if (a.dataset.zb === 'ledger') openLedger(); return; }
      const o = e.target.closest('[data-o]');
      if (o) {
        sel[tab] = o.dataset.o;
        /* 11-27 用户：对局中退到商店换了装扮，回牌桌还是原样 → 点一款已经有的 = 当场换上（不用再按「使用」）；没买的只在上面那局里预览 */
        if (owns(tab, sel[tab]) && d.use[tab] !== sel[tab]) { d.use[tab] = sel[tab]; save(); applyLook(); pushUse(); }
        paintShop(true); if (tab === 'fx' && scene) scene.poke(); return;
      }
      const act = e.target.closest('[data-act]');
      if (!act || act.disabled) return;
      if (act.dataset.act === 'use') { Object.assign(d.use, sel); save(); applyLook(); pushUse(); paintShop(true); return; }
      const nb = toBuy(), total = nb.reduce((s, c) => s + priceOf(c, sel[c]), 0);
      const body = '<div class="zb-cf-list">' + nb.map((c) => '<div class="zb-cf-row">' + previewHtml(c, sel[c]) + '<span><b>' + nameOf(c, sel[c]) + '</b><small>' + CAT_NAME[c] + '</small></span><i>' + FISH() + fmt(priceOf(c, sel[c])) + '</i></div>').join('') + '</div>';
      const pick = Object.assign({}, sel);
      confirmBuy({ body, price: total, after: () => paintShop(true) }, shop.querySelector('.zb-scene'), () => {
        // 买外观记到服务器（action=look：价钱服务器定、买了哪些跟着账号走）。本机先摆上；服务器明确不给（余额不够）就摆回去
        const picks = {}, use0 = Object.assign({}, d.use), added = [];
        nb.forEach((c) => { picks[c] = pick[c]; d.log.unshift({ at: Date.now(), amt: -priceOf(c, pick[c]), why: CAT_NAME[c] + '「' + nameOf(c, pick[c]) + '」' }); if (!owns(c, pick[c])) { d.own[c].push(pick[c]); added.push([c, pick[c]]); } });
        d.log = d.log.slice(0, 60);
        Object.assign(d.use, pick); save(); applyLook();
        if (W() && W().lookBuy) W().lookBuy(picks, total).catch(() => {
          added.forEach(([c, id]) => { d.own[c] = d.own[c].filter((x) => x !== id); });
          d.use = use0; d.log.splice(0, nb.length); save(); applyLook(); paintBal(); if (shop && shop.isConnected) paintShop(true);
          // 2026-12-01 用户：没买成要有表示——东西摆回去的同时，买键和余额抖一下（网不好的情况不走这里：那笔会在后台重发，主页余额上挂小云标）
          const N = root.ZhamaoNetUI;
          if (N && shop && shop.isConnected) { N.shake(shop.querySelector('[data-act]')); N.shake(shop.querySelector('.zb-top [data-zbbal]')); }
        });
        paintBal(); if (W() && W().nudge) W().nudge();
      });
    }

    /* ── 商店顶上那局（11-27 第六轮，用户：以前是摆出来的假局，和真对局有明显失真 → 换成真对局）──
     * 把游戏页本身用 ?zmshow=1 嵌进来：3 人普通经典局，我也交给机器猫，打完接着开下一局（zhamao.js 里 SHOW 那几处）。
     * 小窗按 390 宽的手机来排版、整体缩小塞进框里，底边对齐（手牌一定露全，顶栏被裁掉）；不接点按。
     * 换款：postMessage 把这一身发进去，小窗里的内测脚本当场换上；挑出牌特效时在弃牌堆上先放一下 */
    function liveScene(el, look0) {
      let look = Object.assign({}, look0), ready = false;
      const f = document.createElement('iframe');
      f.className = 'zb-scene-if'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = '对局预览';
      f.src = location.pathname.replace(/[^/]*$/, '') + '?zmshow=1';
      el.innerHTML = ''; el.appendChild(f);
      const send = (m) => { try { f.contentWindow.postMessage(Object.assign({ zbShow: 1 }, m), location.origin); } catch (_) { /* */ } };
      /* 11-28 用户：预览里比例怪、特效位置怪。原因：小窗按「框有多宽就 390 宽、框有多高就多高」来排，框常常比任何手机都矮胖
       * （大屏手机上相当于 390×606，iPhone SE 上 390×432 ≈ 方的），牌桌被压扁成平时见不到的样子：头像压牌堆、手牌缩成一小排。
       * 现在小窗一律按真手机竖屏的比例排（至少 390×640，比 SE 在浏览器里还高一点），整体缩进框里；框太矮放不下就把框本身收窄成手机形，居中。 */
      const wrap = el.parentNode, IW = 390, CROP = 40, MINH = 640;   // 顶栏（看不见的）裁 40、留 12 给对手头像透口气（裁满 52 时头像贴着框顶、手牌数被切）
      const fit = () => {
        const w = wrap.clientWidth - 24, h = el.clientHeight;   // wrap 左右各 12 内边距
        if (w <= 0 || !h) return;
        const IH = Math.max(Math.round(h * IW / w) + CROP, MINH);   // 多出顶栏那一截从上面裁掉
        const k = Math.min(w / IW, h / (IH - CROP)), fw = Math.round(IW * k);
        el.style.flex = 'none'; el.style.width = fw + 'px'; el.style.margin = '0 auto';
        f.style.width = IW + 'px'; f.style.height = IH + 'px';
        f.style.transform = 'translateY(' + Math.round(h - IH * k) + 'px) scale(' + k + ')';
      };
      fit();
      const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
      if (ro) ro.observe(wrap);
      const onMsg = (e) => { if (e.source === f.contentWindow && e.data && e.data.zbShowReady) { ready = true; send({ look }); el.classList.add('is-live'); } };
      window.addEventListener('message', onMsg);
      return {
        look(L) { look = Object.assign({}, L); if (ready) send({ look }); },
        poke() { if (ready) send({ look, poke: 1 }); },
        stop() { window.removeEventListener('message', onMsg); if (ro) ro.disconnect(); f.src = 'about:blank'; f.remove(); },
      };
    }

    // ── 二级页（账本）：从右边滑进来，盖在商店上面 ──
    function openSub(html, onClick) {
      closeSub(true);
      sub = document.createElement('section');
      sub.className = 'zb-sub';
      sub.innerHTML = html;
      shop.appendChild(sub);
      grabBal(sub);
      sub.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-zb="back"]')) { closeSub(); return; } onClick(e); });
      requestAnimationFrame(() => requestAnimationFrame(() => sub && sub.classList.add('is-on')));
    }
    function closeSub(now) {
      if (!sub) return;
      const s0 = sub; sub = null;
      if (now) { s0.remove(); return; }
      s0.classList.remove('is-on'); setTimeout(() => s0.remove(), 300);
      paintShop(true);
    }
    const subTop = (title) => '<div class="zb-top"><button type="button" class="zb-x" data-zb="back" aria-label="返回">' + BACK_SVG + '</button><h2>' + title + '</h2>' + balHtml() + '</div>';
    function openLedger() {
      const rows = d.log.length ? d.log.slice(0, 40).map((x) => '<div class="zb-row" style="padding:7px 12px"><span class="t">' + x.why + '<small>' + new Date(x.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '</small></span><b style="color:' + (x.amt < 0 ? '#b4392c' : '#3f7a52') + '">' + (x.amt < 0 ? '−' : '+') + fmt(x.amt) + '</b></div>').join('') : '<div class="zb-row"><span class="t" style="color:#6a6358">还没有</span></div>';
      openSub(subTop('账本') + '<div class="zb-body">' + rows + '<div class="zb-row" style="margin-top:14px"><span class="t">清空内测账本<small>内测花的、领的全部归零，外观也收回</small></span><button type="button" class="zb-btn" data-zb="reset">清空</button></div></div>', (e) => {
        if (e.target.closest('[data-zb="reset"]')) { const keep = d.pick, tops = d.tops; d = D0(); d.pick = keep; d.tops = tops; save(); applyLook(); sel = Object.assign({}, d.use); openLedger(); }
      });
    }
    // 主页底部加一个「商店」；猫咪档案余额旁边也放一个（2026-11-27 用户：入口太隐晦）
    function mountCover() {
      const foot = document.querySelector('.zm-cover-foot');
      if (!foot || foot.querySelector('[data-zbshop]')) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'zm-cover-link'; b.dataset.zbshop = '1'; b.textContent = '商店';
      b.addEventListener('click', (e) => { e.stopPropagation(); openShop(); });
      foot.insertBefore(b, foot.firstChild);
    }
    const BAG = window.ZMIC ? window.ZMIC.svg('shop') : '';
    function mountProfileShop() {   // 2026-11-27 用户：放猫咪档案右上角（档案顶栏留了 .zmp-topr 空位），不放第一格里
      const host = document.querySelector('.zmp .zmp-topr');
      if (!host || host.querySelector('[data-zbpshop]')) return;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'zb-pshop'; btn.dataset.zbpshop = '1'; btn.innerHTML = BAG + '<span>商店</span>';
      btn.addEventListener('click', (e) => { e.stopPropagation(); openShop(); });
      host.appendChild(btn);
    }

    // ── 外观落到牌桌上 ──
    function applyLook() {
      const app = $('zmApp');
      if (!app) return;
      app.classList.add('zb-cnt-br');   // 2026-11-27：头像框的头饰（猫耳等）占头像正上方，我自己的手牌数挪到右下角
      [...app.classList].filter((c) => /^zb-(felt|back)-/.test(c)).forEach((c) => app.classList.remove(c));
      if (d.use.felt !== 'paper') app.classList.add('zb-felt-' + d.use.felt);
      if (d.use.back !== 'navy') app.classList.add('zb-back-' + d.use.back);   // 只挂在牌桌根上：商店预览不在它里面，不会被染成同一种颜色（2026-11-27 用户截图：牌背几格全变紫）
    }
    function paintFrame() {
      const av = document.querySelector('#zmMe .zm-av');
      if (!av) return;
      if (root.ZhamaoFrames) root.ZhamaoFrames.mount(av, d.use.frame !== 'none' ? d.use.frame : '');
    }

    // ── 单机设置单：开局道具 ──
    /* 2026-11-27 用户第四轮：和上面规则那格同一个样子——一格一张小牌（图标）、底下名字、一条浅浅的分割线、再底下价钱；
     * 点亮 = 这局开局当场买（钱在开局时才扣）。不再有存货角标 */
    let soloCtx = null;
    const ROLE_IDS = () => (R() && R().ROLES ? R().ROLES.map((r) => r.id) : []);
    const ITEM_BG = { counter: '#f3e6cf', x2: '#f6e0da', role: '#efe3d0', nope: '#e9e2f0', swap: '#dcebea', favor: '#f4e3d6', skip: '#e2ead8', bottom: '#e6e1d6' };
    const ITEM_ORDER = ['counter', 'x2', 'role', 'nope', 'swap', 'favor', 'skip', 'bottom'];   // 开局扣钱的顺序
    const CARD_ITEMS = ['nope', 'swap', 'favor', 'skip', 'bottom'];   // 「必有某张牌」类
    /* 开局手里除了逗猫棒（和百变玩法白送的那张）只有四个位子，「必有」最多挑四样：挑满以后剩下那样灰着，点了只抖一下。
     * 先挑满再去规则里开「交换」、又挑回来，能凑出五样：把排在后面的放下 */
    const CARD_MAX = 4;
    const cardFull = (pk, kinds) => CARD_ITEMS.filter((k) => pk[k] && kinds.includes(k)).length >= CARD_MAX;
    function trimPick(pk, chips) {
      const on = CARD_ITEMS.filter((k) => pk[k] && chips.some(([c]) => c === k));
      if (on.length > CARD_MAX) { on.slice(CARD_MAX).forEach((k) => { pk[k] = false; }); save(); }
    }
    // 「必有某张牌」的小牌格：底色直接用游戏里那张牌的底色（2026-11-28 用户：跳过在牌桌上是蓝的，这里却是绿的）
    const itemBg = (k) => (CARD_ITEMS.includes(k) && ART() && ART().TONE && ART().TONE[k] ? ART().TONE[k].bg : ITEM_BG[k]);
    function chipsFor(ctx) {
      const team = ctx.mode === 'team';
      const icon = (k) => (ART() && ART().icon ? ART().icon(k) : '');
      if (team && !ctx.online) return [];   // 2026-12-01 用户：单机组队不要开局道具（只有记牌器一件、占一整格太单薄）
      const chips = [['counter', CTR_IC]];
      if (!team) chips.push(['x2', X2_IC]);
      if (ctx.online) return chips;   // 联机只开记牌器、加倍
      if (ctx.mode === 'roles') chips.push(['role', ART() ? (d.pick.role ? '<span class="rf">' + ART().roleFace(d.pick.role) + '</span>' : '<span class="rb">' + ART().ROLE_BACK + '</span>') : '']);   // 没挑：一张小角色牌背；挑了：那只猫的脸
      if (!team) chips.push(['nope', icon('nope')]);
      if (!team && ctx.rules && ctx.rules.swap) chips.push(['swap', icon('swap')]);
      if (!team) ['favor', 'skip', 'bottom'].forEach((k) => chips.push([k, icon(k)]));
      return chips;
    }
    /* 11-27 第六轮（用户：玩家不知道这些能点起来带进这局；内容偏上、下面空得多）：
     * 顶上一行和规则格（左「游戏规则」右「设置规则 ›」）同一个样子——左边「开局道具」，右边「点选使用」；挑了以后换成「合计 🐟N」（11-27 用户：右上角要简洁、正式） */
    // 联机准备阶段：记牌器已经有别人带了 → 那个人（players 里的一项）
    const faceOfP = (p) => { const a = AVS(); return p && p.avatar && a && a.byId && a.byId[p.avatar] ? a.byId[p.avatar].svg : '<span class="zb-by-t">' + String((p && p.nick) || '?').slice(0, 1).replace(/[<>&"]/g, '') + '</span>'; };
    function ctrTaker(attr) {
      if (attr !== 'data-zbo') return null;
      const st = OST();
      if (!st || !st.ctrBy || st.ctrBy === st.me || !oPhaseOk(st)) return null;
      return (st.players || []).find((p) => p.id === st.ctrBy) || { nick: '?' };
    }
    // 挑着的道具里钱不够买的那几样（按开局扣钱的顺序）；钱包没同步时不拦
    function overOf(pk, kinds, ctx) {
      if (!known()) return [];
      let room = bal() - ticketOf(ctx);
      const out = [];
      ITEM_ORDER.forEach((k) => {
        const on = k === 'role' ? !!pk.role : !!pk[k];
        if (!on || !kinds.includes(k) || (k === 'counter' && counterDayOn())) return;
        if (priceAt(k) <= room) room -= priceAt(k); else out.push(k);
      });
      return out;
    }
    /* 点「开始」/「再来一局」前（zhamao.js 调）：门票够、但门票 + 挑着的道具不够 → 不开局，道具格抖一下、买不起的那几样闪红，等玩家自己取消。
     * 门票本身都不够：返回 false，照旧走钱包的「小鱼干不够了」 */
    function blockStart(ctx) {
      if (!known() || bal() < ticketOf(ctx)) return false;
      const rules = ctx.rules || {}, kinds = chipsFor({ mode: ctx.mode, rules }).map(([k]) => k), over = overOf(d.pick, kinds, ctx);
      if (!over.length) return false;
      repaintPicks();
      document.querySelectorAll('.zb-items').forEach((box) => {
        if (!box.isConnected || box.closest('[hidden]') || box.querySelector('[data-zbo]')) return;
        box.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 360 });
        box.querySelectorAll('.zb-it2.is-over .zr-mc').forEach((m) => m.animate([{ boxShadow: '0 0 0 2px #b4392c' }, { boxShadow: '0 0 0 6px rgba(180,57,44,.45)' }, { boxShadow: '0 0 0 2px #b4392c' }], { duration: 520, iterations: 2 }));
      });
      return true;
    }
    /* 点「开始」时这局会买下的开局道具一共多少钱（同 onDeal 的买法：按顺序、买得起才买）——钱包扣门票的动画把它一起滚下去 */
    function pickCost(o) {
      if (!o || root.ZM_SHOW) return 0;
      const g = TB() && TB().game ? TB().game() : null;
      const rules = o.rules || (soloCtx && soloCtx.rules) || (g && g.state && g.state.rules) || {};
      const kinds = chipsFor({ mode: o.mode, rules }).map(([k]) => k);
      let room = known() ? bal() - ticketOf(o) : Infinity, sum = 0;
      ITEM_ORDER.forEach((k) => {
        const on = k === 'role' ? !!d.pick.role : !!d.pick[k];
        if (!on || !kinds.includes(k) || (k === 'counter' && counterDayOn())) return;
        const p = priceAt(k);
        if (p <= room) { room -= p; sum += p; }
      });
      return sum;
    }
    function boxHtml(chips, pk, attr, ctx) {
      let cost = 0;
      const tk = ctrTaker(attr);
      // 挑着但钱不够的（按开局扣钱的顺序：记牌器→加倍→角色→作废→交换，放不下的那几样）：标红；点「开始」会被拦住，要自己取消（2026-11-27 用户：余额不够就不能开局，必须放弃一些道具，不能悄悄不买）
      const over = attr === 'data-zbp' ? overOf(pk, chips.map(([c]) => c), ctx) : [];
      chips.forEach(([k]) => { if (!(k === 'counter' && (counterDayOn() || tk)) && (k === 'role' ? !!pk.role : !!pk[k])) cost += priceAt(k); });
      // 买不起的（余额 − 这局门票 − 已挑的 < 它的价）：灰着、价钱标红，点了只抖一下（2026-11-27 用户：挑了「必有作废」进局没有——钱不够时开局悄悄没买）
      const left = known() ? bal() - ticketOf(ctx) - cost : Infinity;
      return '<span class="zb-ih"><b>开局道具</b>' + (over.length ? '<em class="on is-over">余额不足</em>' : cost ? '<em class="on">合计 ' + FISH() + fmt(cost) + '</em>' : '<em>点选使用</em>') + '</span>' +
        '<span class="zr-chips' + (chips.length > 5 ? ' is-many' : '') + '">' + chips.map(([k, ic]) => {
        const by = k === 'counter' && tk;   // 别人带了：亮着、不写价、角上挂他的小头像
        const free = k === 'counter' && (counterDayOn() || !!by), on = free || (k === 'role' ? !!pk.role : !!pk[k]), p = priceAt(k), short = !on && p > left, full = !on && !short && CARD_ITEMS.includes(k) && cardFull(pk, chips.map(([c]) => c));
        return '<button type="button" class="zb-it2' + (by ? ' is-by' : '') + (short ? ' is-short' : full ? ' is-full' : '') + (over.includes(k) ? ' is-over' : '') + '" ' + attr + '="' + k + '" aria-pressed="' + on + '"' + (free ? ' data-free="1"' : '') + (by ? ' aria-label="' + ITEM_NAME[k] + '，' + String(tk.nick || '').replace(/[<>&"]/g, '') + ' 已带"' : '') + '><i class="zr-mc" style="--bg:' + itemBg(k) + '" aria-hidden="true">' + ic + '</i>' + (by ? '<span class="zb-by" aria-hidden="true">' + faceOfP(tk) + '</span>' : '') + '<small>' + ITEM_NAME[k] + '</small>' +
          '<span class="pr">' + (by ? '' : counterDayOn() && k === 'counter' ? '今日畅用' : FISH() + fmt(p)) + '</span></button>';
      }).join('') + '</span>';
    }
    function solo(ctx) {
      soloCtx = ctx;
      const pick = document.querySelector('.zm-solo-pick');
      if (!pick) return;
      let row = pick.querySelector('.zb-items');
      if (!row) { row = document.createElement('div'); row.className = 'zb-items zr-box is-ro'; pick.appendChild(row); row.addEventListener('click', onChip); }
      const chips = chipsFor(ctx);
      row.hidden = !chips.length;   // 这个玩法没有开局道具（单机组队）：整格收起
      if (!chips.length) return;
      trimPick(d.pick, chips);
      const html = boxHtml(chips, d.pick, 'data-zbp', ctx);
      setBox(row, html);
    }
    /* 道具格重画：横滑的那一行记住滑到哪（点选一件会整格重画，别弹回开头）；两头渐隐跟着滑动走 */
    function chipEdge(sc) {
      if (!sc.clientWidth) return;
      sc.classList.toggle('has-l', sc.scrollLeft > 4);
      sc.classList.toggle('no-r', sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 4);
    }
    function setBox(row, html) {
      if (!row.__sc) { row.__sc = 1; if (window.ZhamaoMouseSlide) ZhamaoMouseSlide(row, '.zr-chips.is-many'); row.addEventListener('scroll', (e) => { if (e.target.classList && e.target.classList.contains('zr-chips')) chipEdge(e.target); }, true); }
      const old = row.querySelector('.zr-chips.is-many'), x = old ? old.scrollLeft : 0, same = row.__h === html;
      if (!same) { row.innerHTML = html; row.__h = html; }
      const sc = row.querySelector('.zr-chips.is-many');
      if (sc) { if (x && !same) sc.scrollLeft = x; chipEdge(sc); }   // 内容没换就别写回位置：正滑到一半会被打断
    }
    function onChip(e) {
      const b = e.target.closest('[data-zbp]');
      if (!b) return;
      e.stopPropagation();
      if (b.dataset.free) return;
      if (b.classList.contains('is-short') || b.classList.contains('is-full')) { b.animate([{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 300 }); return; }
      const k = b.dataset.zbp;
      if (k === 'role') { if (d.pick.role) { d.pick.role = null; save(); repaintPicks(); } else rolePicker(); return; }
      d.pick[k] = !d.pick[k]; save(); repaintPicks();
    }
    /* 挑角色（2026-11-27 用户：展开后要一张张角色卡，才看得出是「从里面点一张」）：
     * 六张完整的角色牌（画 + 技能小图 + 一句技能 + 名字带），像发牌一样一张张落到桌上，落完从左到右轮流往上冒一下暗示能点；
     * 点一张：那张抬起、描朱红边，其余的退下去，然后收起。点空白处 = 不挑。竖屏两列、宽一点三列、横屏一排六张，取牌最大的那种 */
    function rolePicker() {
      const ids = ROLE_IDS(), vw = innerWidth, vh = innerHeight, gap = 12;
      // 2026-11-27 用户：六张排成两行三列（以前竖屏三行两列、横屏一排六张）
      const cols = 3, rows = Math.ceil(ids.length / cols);
      const best = { cols, w: Math.floor(Math.min((vw - 36 - gap * (cols - 1)) / cols, (vh - 56 - gap * (rows - 1)) / rows / 1.4, 150)) };
      const m = document.createElement('div');
      m.className = 'zb-pick';
      const html = TB() && TB().roleCardHtml ? (id) => TB().roleCardHtml(id, { big: true, w: best.w }) : (id) => id;
      m.innerHTML = '<div class="zb-pick-in" style="grid-template-columns:repeat(' + best.cols + ',auto)">' + ids.map((id) => '<button type="button" data-r="' + id + '" aria-pressed="' + (d.pick.role === id) + '" aria-label="' + id + '">' + html(id) + '</button>').join('') + '</div>';
      document.body.appendChild(m);
      const btns = [...m.querySelectorAll('[data-r]')], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!calm) {
        m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
        btns.forEach((b, i) => {
          b.animate([{ transform: 'translateY(46px) rotate(' + (i % 2 ? 5 : -5) + 'deg) scale(.82)', opacity: 0 }, { transform: 'translateY(-4px) rotate(0) scale(1.02)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 }],
            { duration: 300, delay: 40 + i * 55, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
          b.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(-9px)' }, { transform: 'none' }], { duration: 420, delay: 40 + ids.length * 55 + 320 + i * 110, easing: 'cubic-bezier(.3,0,.3,1)' });   // 轮流冒一下：能点
        });
      }
      let done = false;
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        if (done) return;
        done = true;
        const b = e.target.closest('[data-r]');
        const close = () => { m.remove(); repaintPicks(); };
        if (b) { d.pick.role = b.dataset.r; save(); }
        if (calm) { close(); return; }
        if (b) {
          btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          b.animate([{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.07)' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1.2)', fill: 'forwards' });
          btns.forEach((x) => { if (x !== b) x.animate([{ opacity: 1, transform: 'none' }, { opacity: 0.25, transform: 'scale(.94)' }], { duration: 200, fill: 'forwards' }); });
        }
        m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, delay: b ? 380 : 0, fill: 'forwards' }).finished.then(close, close);
      });
    }

    // ── 开局：扣道具、改牌 ──
    /* 同 shop-sim/sim.js：牌堆里随机一张这种牌进手，手里随机一张（非逗猫棒 / 百变 / 同种）洗回牌堆，手牌张数不变。
     * held = 这局已经保证给到的那几张（按牌记，不按种类记）：只有它们别再换走。以前按种类整个留着，手里本来就有一张作废时，
     * 「必有作废」给的和原来那张两张都占着位子，挑满四样有三分之二的局悄悄少一样（2026-12-26 刁钻测试） */
    function guarantee(s, kind, held) {
      const r = R(), h = s.hands[0], flux1 = h.find((id) => r.KIND_OF[id] === r.FLUX);
      const slots = (ok) => h.map((id, i) => [id, i]).filter(([id]) => r.KIND_OF[id] !== r.DEFUSE && !held.includes(id) && ok(id));
      let hi = slots((id) => r.KIND_OF[id] !== kind && r.KIND_OF[id] !== r.FLUX);
      const own = h.find((id) => r.KIND_OF[id] === kind && !held.includes(id));
      if (!hi.length && own == null) hi = slots((id) => id !== flux1);   // 四个位子只剩多摸到的百变：开局白送的那张留着，多的让出来
      if (!hi.length) { if (own == null) return false; held.push(own); return true; }   // 没位子换了，手里本来就有一张：就算它
      const [hId, hIdx] = hi[(Math.random() * hi.length) | 0];
      const di = s.deck.map((id, i) => i).filter((i) => r.KIND_OF[s.deck[i]] === kind);
      if (!di.length) {   // 牌堆里一张都没有（全发到别人手里了）：从机器猫手里换一张过来，它拿走我那张（2026-11-27：说了「必有」就一定有）
        const from = [];
        for (let k = 1; k < s.n; k++) s.hands[k].forEach((id, i) => { if (r.KIND_OF[id] === kind) from.push([k, i]); });
        if (!from.length) { if (own == null) return false; held.push(own); return true; }
        const [k, i] = from[(Math.random() * from.length) | 0];
        h[hIdx] = s.hands[k][i]; s.hands[k][i] = hId; held.push(h[hIdx]);
        if (r.sortHand) s.hands[k] = r.sortHand(s.hands[k]);
        return true;
      }
      const dIdx = di[(Math.random() * di.length) | 0];
      h[hIdx] = s.deck[dIdx]; s.deck[dIdx] = hId; held.push(h[hIdx]);
      for (let i = s.deck.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]]; }
      return true;
    }
    function onDeal(game, ctx) {
      if (root.ZM_SHOW) return;
      if (!game || game.tutorial || game.online) return;
      const s = game.state, o = { tier: ctx.tier, mode: ctx.mode, n: s.n, rules: s.rules };
      const zb = {};
      // 当场买：钱在这时才扣（2026-11-27 第四轮：不再有存货）
      const can = (k) => !known() || bal() >= priceAt(k);
      const keys = {};
      const buy = (k) => { if (!can(k)) return false; keys[k] = takeBuy(k); return true; };
      if (counterDayOn()) zb.counter = true;
      else if (o.mode !== 'team' && d.pick.counter && buy('counter')) zb.counter = true;   // 单机组队不卖记牌器（当天已满额免费的照旧带着）
      if (o.mode !== 'team') {
        if (d.pick.x2 && buy('x2')) zb.x2 = true;
        if (o.mode === 'roles' && d.pick.role && s.roles && buy('role')) { s.roles[0] = d.pick.role; zb.role = d.pick.role; }
        const held = [];
        if (d.pick.nope && can('nope') && guarantee(s, R().NOPE, held)) { buy('nope'); zb.nope = true; }
        if (d.pick.swap && s.rules.swap && can('swap') && guarantee(s, R().SWAP, held)) { buy('swap'); zb.swap = true; }
        ['favor', 'skip', 'bottom'].forEach((k) => {
          if (d.pick[k] && can(k) && guarantee(s, k, held)) { buy(k); zb[k] = true; }
        });
        if (CARD_ITEMS.some((c) => zb[c]) && R().sortHand) s.hands[0] = R().sortHand(s.hands[0]);
      }
      /* 改过发牌：这局的录像按种子重放会对不上，不上传——但日志留在本机（只打标记 mod），「反馈」要靠它列出最近几步机器猫的动作；
       * 以前直接清成 null，菜单里的「反馈」就跟着没了（2026-11-28 用户：菜单里没有反馈按钮） */
      if ((zb.role || CARD_ITEMS.some((c) => zb[c])) && game.hl) {
        game.hl.mod = 1;
        /* 2026-11-28 用户：用了道具的局点「这步不对」也要能找回来——改完发牌这一刻把牌堆、每人手牌、角色原样记下（init），
         * 照样上传；重放时先按种子开局、再换成这份，不靠种子对上 */
        game.hl.init = { deck: s.deck.slice(), hands: s.hands.map((h) => h.slice()), roles: s.roles ? s.roles.slice() : null };
      }
      if (keys.x2) zb.x2key = keys.x2;
      if (Object.keys(zb).length) { s.zb = zb; game.zb = zb; }
      d.pick = PICK0();   // 开局道具一局一买，开局后清掉
      dayRec().games++; save();
    }

    // ── 牌桌上：记牌器、×2 印、头像框、出牌特效、结算翻倍 ──
    const CTR_KINDS = ['defuse', 'nope', 'attack', 'tattack', 'skip', 'reverse', 'bottom', 'favor', 'swap', 'shuffle', 'future', 'alter', 'flux', 'cat'];
    let ctrEl = null, ctrInit = null, ctrGame = null;
    function kindOf(id) { const r = R(), k = r.KIND_OF[id]; return r.CATS.includes(k) || k === r.WILD ? 'cat' : k; }
    /* 记牌器（11-27 第六轮，用户：手牌上面那条纸条难看、发牌时上下乱跳）→ 牌堆左边一枚「正」字小红章，位置跟着牌堆、不随手牌动；
     * 点开一张面板：每种牌一张小牌，角上是还在牌堆 + 别人手里的张数，打光的那种变灰。点面板任意处关。只有买的人看得到 */
    const CTR_SEAL = '<svg viewBox="0 0 20 20" aria-hidden="true"><g stroke="#fbf6ec" stroke-width="2" stroke-linecap="round" fill="none"><path d="M5 5.2h10M10 5.2v9.6M10 9.8h4M6 9.2v5.6M4.2 14.8h11.6"/></g></svg>';
    let ctrPanel = null, ctrNow = {};
    function ctrHtml() {
      const r = R(), tone = ART() && ART().TONE;
      return CTR_KINDS.filter((k) => ctrInit[k]).map((k) => {
        const ic = k === 'cat' ? 'wild' : k, n = ctrNow[k] || 0;
        return '<span class="' + (n ? '' : 'z') + '"><i style="--bg:' + ((tone && tone[ic] && tone[ic].bg) || '#f3eee3') + '">' + (ART().icon(ic) || '') + '</i><b>' + n + '</b><small>' + (k === 'cat' ? '猫牌' : (r.NAMES[k] || '')) + '</small></span>';
      }).join('');
    }
    /* 11-27 用户：面板开、关要有动画 → 从「正」字章那里长出来（缩放 + 淡入），关的时候缩回章里 */
    function ctrOrigin(inEl) {
      const st = ctrEl && ctrEl.isConnected ? ctrEl.getBoundingClientRect() : null, r = inEl.getBoundingClientRect();
      return st && r.width ? (st.left + st.width / 2 - r.left) + 'px ' + (st.top + st.height / 2 - r.top) + 'px' : '50% 50%';
    }
    function closeCtr(now) {
      if (!ctrPanel) return;
      const p = ctrPanel; ctrPanel = null;
      const inEl = p.firstChild;
      if (now === true || !inEl || !p.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { p.remove(); return; }
      inEl.style.transformOrigin = ctrOrigin(inEl);
      inEl.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.12)', opacity: 0 }], { duration: 200, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
      p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.then(() => p.remove(), () => p.remove());
    }
    function openCtr() {
      closeCtr(true);
      ctrPanel = document.createElement('div'); ctrPanel.className = 'zb-ctrp';
      ctrPanel.innerHTML = '<div class="zb-ctrp-in">' + ctrHtml() + '</div>';
      ctrPanel.addEventListener('click', (e) => { e.stopPropagation(); closeCtr(); });
      ($('zmApp') || document.body).appendChild(ctrPanel);
      const inEl = ctrPanel.firstChild;
      if (inEl.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        inEl.style.transformOrigin = ctrOrigin(inEl);
        inEl.animate([{ transform: 'scale(.12)', opacity: 0 }, { transform: 'scale(1.03)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
        inEl.querySelectorAll('span').forEach((c, i) => c.animate([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, delay: 90 + i * 18, easing: 'ease-out', fill: 'backwards' }));
      }
    }
    function paintCounter(g) {
      const s = g.state;
      const zb = zbOf(g);
      const on = (zb && zb.counter) || (g.online && ctrShared());   // 联机：桌上有人买了，全桌（含观战）都亮
      if (!on || s.phase === 'over') { if (ctrEl) { ctrEl.remove(); ctrEl = null; } closeCtr(); return; }
      const c = {}, add = (id) => { const k = kindOf(id); c[k] = (c[k] || 0) + 1; };
      s.deck.forEach(add);
      for (let k = 1; k < s.n; k++) if (s.alive[k]) s.hands[k].forEach(add);
      if (ctrGame !== g) { ctrGame = g; ctrInit = {}; const all = s.deck.concat(...s.hands, s.discard); all.forEach((id) => { ctrInit[kindOf(id)] = 1; }); }
      ctrNow = c;
      const deck = $('zmDeck');
      if (!deck) return;
      if (!ctrEl || !ctrEl.isConnected || ctrEl.parentNode !== deck) {
        if (ctrEl) ctrEl.remove();
        ctrEl = document.createElement('button'); ctrEl.type = 'button'; ctrEl.className = 'zb-ctrb'; ctrEl.setAttribute('aria-label', '记牌器'); ctrEl.innerHTML = CTR_SEAL;
        ctrEl.addEventListener('click', (e) => { e.stopPropagation(); openCtr(); });
        deck.appendChild(ctrEl);
      }
      if (ctrPanel) { const key = JSON.stringify(c); if (ctrPanel.dataset.k !== key) { ctrPanel.dataset.k = key; ctrPanel.firstChild.innerHTML = ctrHtml(); } }
    }
    /* 加倍的 ×2 小印（2026-11-27 用户：一直贴着头像丑）：只在开局盖一下章、两秒多后淡掉；整局不再挂着，结算那行照旧标 ×2 */
    const x2Shown = new WeakSet();
    function paintX2(g) {
      const zb = zbOf(g), on = !!(zb && zb.x2);
      if (!on || x2Shown.has(g)) return;
      const av = document.querySelector('#zmMe .zm-av');
      if (!av || !document.querySelector('#zmHand .zm-card') || document.querySelector('.zm-role-it, .zm-rd')) return;   // 等发完牌、抽完角色再盖章
      x2Shown.add(g);
      const m = document.createElement('span'); m.className = 'zb-x2m'; m.textContent = '×2'; m.setAttribute('aria-hidden', 'true'); av.appendChild(m);
      m.animate([{ transform: 'rotate(-10deg) scale(2.4)', opacity: 0 }, { transform: 'rotate(-10deg) scale(.9)', opacity: 1, offset: 0.12 }, { transform: 'rotate(-10deg) scale(1)', opacity: 1, offset: 0.2 }, { transform: 'rotate(-10deg) scale(1)', opacity: 1, offset: 0.8 }, { transform: 'rotate(-10deg) scale(1)', opacity: 0 }],
        { duration: 2800, easing: 'ease-out', fill: 'forwards' }).finished.then(() => m.remove(), () => m.remove());
    }
    // 结算：加倍 = 再记一份名次结算（扣的也翻倍），封顶同真实规则（赢不超过余额、扣到 0 为止）
    /* 结算：加倍 = 名次结算再记一份（扣的也翻倍），封顶同真实规则（赢不超过余额、扣到 0 为止）。
     * 联机（2026-11-27 用户同意）：多赢的那份系统出、多亏的那份系统收，别人的结算一分不动；别人看不到我加没加倍 */
    function settleX2(g) {
      const zb = zbOf(g);
      if (!zb || !zb.x2 || zb.x2done) return;
      const line = document.querySelector('#zmDialog .zmw-ln.is-main b');
      const solo = g.wt && (g.wt.done || g.wt.est), r = solo || (g.wSeq && g.wSeq.r);
      if (!r || !line) return;
      const pay = r.pay != null ? r.pay : (r.delta || 0) + (r.price || 0) - (r.firstWin || 0);
      const final = g.wt ? !!g.wt.done : false;
      if (!final && !zb.__t) { zb.__t = Date.now(); return; }   // 先按估的数，等服务器回来（最多 3 秒）
      if (!final && Date.now() - zb.__t < 3000) return;
      zb.x2done = true; if (g.online) { d.onl = Object.assign({}, d.onl, { done: true }); save(); }
      let x = pay;
      if (x > 0) x = Math.min(x, bal()); else if (x < 0) x = -Math.min(-x, bal());
      if (x) { d.log.unshift({ at: Date.now(), amt: x, why: '加倍（' + (x > 0 ? '多赢' : '多扣') + '）' + (g.online ? '·联机' : '') }); d.log = d.log.slice(0, 60); save(); }
      // 2026-11-28 起服务器算：后端 action=item op=x2 认「买了以后第一局结算完的那局」，名次结算再记一份。联机那局是房间结算的，可能还没记上（409）→ 过两秒再问，最多 5 次
      if (!zb.x2key || !W() || !W().item) return;
      if (g.wt && g.wt.done && g.wt.done.x2 != null) return;   // 单机：服务器结算时已经顺手算了（这张票带着加倍），不用再问
      const ask = (left, est) => W().item('x2', { key: zb.x2key }, est).catch((e) => { if (e && e.status === 409 && left > 0) setTimeout(() => ask(left - 1, 0), 2000); });
      ask(5, x);
    }
    const zbOf = (g) => g.zb || (g.state && g.state.zb) || null;
    /* 联机开局（2026-11-27 用户同意：联机只开记牌器和加倍，作废 / 交换 / 挑角色不开——会改发牌、影响别人）：
     * 房间页底下一格开局道具，开局那一刻当场买。刷新 / 断线回来同一局不重复扣：按「这局刚发的手牌」认是不是新的一局 */
    // 2026-12-05 用户：联机不收钱、不带道具（房间页 / 联机排行榜不放道具格，准备时不报道具；服务器那边也不收）
    const NO_ONLINE_ITEMS = true;
    const ctrShared = () => { const st = TB() && TB().onlineSt ? TB().onlineSt() : null; return !!(st && st.counter); };
    function onlineStart(g) {
      if (!g.online || g.spectator || g.zb !== undefined) return;
      onlineSync();
      g.zb = d.onl && d.onl.m === g.matchNo && Date.now() - d.onl.at < 3 * 3600e3 && !d.onl.done ? d.onl.zb : null;
    }
    /* 联机道具（2026-11-27 用户定）：每局选、只管一局；点「准备 / 再来一局」那一刻和门票一起扣，没开成（取消准备、离开、改规则…）整笔退。
     * 记牌器全桌一份：先点准备、带着记牌器的那个人报给服务器认领（ctrBy），只扣他的；晚到的不扣、格子变成「已有人带」。加倍各付各的。
     * d.ohold = { code, counter, x2 }：这会儿替准备垫着的钱；看到这局开了就认掉（记进 d.onl），选的那几样留着当下一局的默认 */
    const OST = () => (TB() && TB().onlineSt ? TB().onlineSt() : null);
    const oPhaseOk = (st) => !!(st && !st.spectator && st.mySeat >= 0 && (st.phase === 'lobby' || (st.game && st.game.over)));
    let oClaimAt = 0, oLast = null;
    function oRelease(k) {
      const h = d.ohold, amt = h && h[k], key = h && h[k + 'k'];
      if (h) { delete h[k]; delete h[k + 'k']; }
      if (amt > 0) giveBack(k, key, amt);
    }
    function oReleaseAll(why) { if (!d.ohold) return; ['counter', 'x2'].forEach((k) => oRelease(k, why)); d.ohold = null; save(); }
    function onlineSync() {
      const st = OST();
      if (!st) { if (d.ohold && Date.now() - (d.ohold.t || 0) > 8000) oReleaseAll(); return; }   // 断线重连那几秒不退
      if (d.ohold) d.ohold.t = Date.now();
      if (st.iv) { onlineSyncV(st); return; }   // 新服务器：道具跟着「准备」由服务器扣 / 退
      if (d.ohold && d.ohold.code !== st.code) oReleaseAll();
      if (st.spectator || st.mySeat < 0) { oReleaseAll(); return; }
      const g = st.game;
      // 开局了：垫着的钱认掉
      if (g && !g.over && st.phase !== 'lobby') {
        if (d.ohold) {
          const h = d.ohold, zb = {};
          if ('counter' in h) zb.counter = true;   // 记牌器当天花了多少：垫钱时 takeBuy 已经记过
          if ('x2' in h) { zb.x2 = true; if (h.x2k) zb.x2key = h.x2k; }
          d.onl = { m: g.matchNo, at: Date.now(), zb: Object.keys(zb).length ? zb : null };
          d.ohold = null; save();
        }
        return;
      }
      if (!oPhaseOk(st)) return;
      const me = st.me, ready = (st.ready || []).includes(me), pk = d.opick || {};
      const team = !!(g && g.teams && g.teams.length) || !!(st.config && st.config.rules && st.config.rules.mode === 'team');
      const h = d.ohold || (d.ohold = { code: st.code, t: Date.now() });
      // 加倍：准备了、勾着 → 垫上；否则退
      if (ready && pk.x2 && !team) { if (!('x2' in h) && bal() >= priceAt('x2')) { h.x2 = priceAt('x2'); h.x2k = takeBuy('x2', 'online'); } }
      else if ('x2' in h) oRelease('x2');
      // 记牌器：准备了、勾着、桌上还没人认 → 报给服务器；服务器认的是我才垫钱，认的是别人就退
      const wantC = ready && pk.counter;
      if (wantC && !st.ctrBy && performance.now() - oClaimAt > 1500 && (counterDayOn() || bal() >= priceAt('counter'))) { oClaimAt = performance.now(); if (TB().act) TB().act('counter', {}); }
      if (wantC && st.ctrBy === me) { if (!('counter' in h)) { const p0 = priceAt('counter'); h.counterk = p0 > 0 ? takeBuy('counter', 'online') : ''; h.counter = p0; } }
      else if ('counter' in h) oRelease('counter');
      if (!('x2' in h) && !('counter' in h)) d.ohold = null;
      save();
    }
    /* 联机道具由服务器跟着「准备」扣 / 退（2026-11-28 一致性第二步补；服务器状态带 iv 才走这条）：
     * 我只报「这局要带什么」（动作 items），服务器从钱包扣、记在准备的那张票上；取消准备 / 离开 / 没开成，服务器连票一起退——网页关了也退。
     * st.myItems = 服务器这会儿替我垫着的；d.ohold（v:1）只是照着它记一份（按钮上的数、开局后认哪几样、本机流水），不再自己买 / 退 */
    let oSent = 0;
    function onlineSyncV(st) {
      if (d.ohold && !d.ohold.v) oReleaseAll();   // 老办法垫着的（刚换新版那一刻）：先退干净
      if (st.spectator || st.mySeat < 0) { if (d.ohold) { d.ohold = null; save(); } return; }
      const g = st.game;
      if (g && !g.over && st.phase !== 'lobby') {   // 开局了：垫着的认掉
        // 点准备那一下就开局了（最后一个准备的人 / 只有我一个真人）：道具是跟着「准备」一起报的，没来得及在房间页对上 → 按服务器说的这局带了什么认（2026-12-01）
        const mi = st.myItems;
        if (!d.ohold && mi && (mi.x2 || mi.counter) && !(d.onl && d.onl.m === g.matchNo)) {
          const h0 = { v: 1, code: st.code, t: Date.now() };
          ['x2', 'counter'].forEach((k) => {
            if (!mi[k]) return;
            const amt = h0[k] = priceAt(k);
            if (amt > 0) { d.log.unshift({ at: Date.now(), amt: -amt, why: ITEM_NAME[k] + '（联机）' }); d.log = d.log.slice(0, 60); }
            if (k === 'counter') { ctrSpent(); d.ctr.n = Math.max(0, d.ctr.n + amt); }
          });
          d.ohold = h0;
          if (W() && W().refresh) W().refresh();
        }
        if (d.ohold) {
          const h = d.ohold, zb = {};
          if (h.counter != null) zb.counter = true;
          if (h.x2 != null) zb.x2 = true;
          d.onl = { m: g.matchNo, at: Date.now(), zb: Object.keys(zb).length ? zb : null };
          d.ohold = null; save();
        }
        return;
      }
      if (!oPhaseOk(st)) return;
      const me = st.me, ready = (st.ready || []).includes(me), pk = d.opick || {}, have = st.myItems || {};
      const team = !!(g && g.teams && g.teams.length) || !!(st.config && st.config.rules && st.config.rules.mode === 'team');
      const prev = d.ohold && d.ohold.v && d.ohold.code === st.code ? d.ohold : null;
      const h = { v: 1, code: st.code, t: Date.now() };
      let moved = false;
      ['x2', 'counter'].forEach((k) => {
        const was = !!(prev && prev[k] != null), now = !!have[k];
        if (now) h[k] = was ? prev[k] : priceAt(k);
        if (was === now) return;
        const amt = now ? h[k] : prev[k];
        moved = true;
        if (amt > 0) { d.log.unshift({ at: Date.now(), amt: now ? -amt : amt, why: ITEM_NAME[k] + (now ? '（联机）' : '退回（没开局）') }); d.log = d.log.slice(0, 60); }
        if (k === 'counter') { ctrSpent(); d.ctr.n = Math.max(0, d.ctr.n + (now ? amt : -amt)); }
      });
      d.ohold = h.x2 != null || h.counter != null ? h : null;
      if (moved && W() && W().refresh) W().refresh();   // 服务器动了钱：对一次数
      const want = {
        x2: !!(ready && pk.x2 && !team && (have.x2 || bal() >= priceAt('x2'))),
        counter: !!(ready && pk.counter && (!st.ctrBy || st.ctrBy === me) && (have.counter || counterDayOn() || bal() >= priceAt('counter'))),
      };
      if (ready && (want.x2 !== !!have.x2 || want.counter !== !!have.counter) && performance.now() - oSent > 1500 && TB().act) {
        oSent = performance.now();
        // 本机先扣上（待确认，之后对数回来以服务器为准）：点了准备，左上角当场就是门票 + 道具都扣完的数
        const add = (want.x2 && !have.x2 ? priceAt('x2') : 0) + (want.counter && !have.counter ? priceAt('counter') : 0);
        if (add > 0 && W() && W().syncHold) W().syncHold(-add);
        TB().act('items', want);
      }
      save();
    }
    /* 点「准备」时一起报上去的道具（2026-12-01）：最后一个准备的人点下去当场就开局，之后再报来不及 */
    function onlineWant(st) {
      if (NO_ONLINE_ITEMS) return null;
      if (!st || st.spectator || st.mySeat < 0) return null;
      const g = st.game, pk = d.opick || {}, have = st.myItems || {}, me = st.me;
      const team = !!(g && g.teams && g.teams.length) || !!(st.config && st.config.rules && st.config.rules.mode === 'team');
      return {
        x2: !!(pk.x2 && !team && (have.x2 || bal() >= priceAt('x2'))),
        counter: !!(pk.counter && (!st.ctrBy || st.ctrBy === me) && (have.counter || counterDayOn() || bal() >= priceAt('counter'))),
      };
    }
    /* 「再来一局 / 准备」上的小签：门票 + 我勾的道具（记牌器别人带了不算） */
    function oItemsCost(st) {
      const pk = d.opick || {};
      let c = 0;
      if (pk.counter && !counterDayOn() && !(st.ctrBy && st.ctrBy !== st.me)) c += (d.ohold && d.ohold.counter != null) ? d.ohold.counter : priceAt('counter');
      if (pk.x2) c += (d.ohold && d.ohold.x2 != null) ? d.ohold.x2 : priceAt('x2');
      return c;
    }
    function oTag(st) {
      document.querySelectorAll('[data-ready] .zmw-tag').forEach((t) => {
        const raw = Number((t.textContent || '').replace(/[^\d]/g, '')) || 0;
        if (t.__zbOut !== raw) t.__zbBase = raw;   // 钱包刚重写过：记下门票
        const out = (t.__zbBase || 0) + (oPhaseOk(st) ? oItemsCost(st) : 0);
        if (raw !== out && t.lastChild) t.lastChild.textContent = fmt(out);
        t.__zbOut = out;
      });
    }
    // 结算页：开了加倍，我台子上 / 我那行刻的数字（单机结算页那行同理）后面跟个小「×2」，不加字（11-27 起替掉原来那颗红圆章）
    function resX2() {
      const g = TB() && TB().game ? TB().game() : null, zb = g && zbOf(g);
      if (!zb || !zb.x2) return;
      document.querySelectorAll('#zmDialog .zmw-ln.is-main > b').forEach((b) => {
        if (!b.querySelector('.zb-x2r')) b.insertAdjacentHTML('beforeend', '<i class="zb-x2r">×2</i>');
      });
    }
    setInterval(() => {
      try {
        const st = OST();
        if (st !== oLast) { oLast = st; onlineSync(); if (st && oPhaseOk(st)) repaintPicks(); }
        if (st) oTag(st);
        resX2();
      } catch (_) { /* 内测：别拖垮牌局 */ }
    }, 300);
    /* 开局道具格放在哪（2026-11-27 用户：联机没有单机那张开局单；排行榜点「再来一局 / 下一局」直接开，也没地方买）：
     *   单机：开局单 + 单机结算页（「再来一局」上面）
     *   联机：房间页（「离开房间 / 开始」上面）+ 联机排行榜（房主「下一局」、客人「等房主开下一局」上面）
     * 都是选好、开局那一刻当场扣 */
    function mountBox(host, before, ctx, pk, attr, onClick) {
      let row = host.querySelector(':scope > .zb-items');
      if (ctx.online && NO_ONLINE_ITEMS) { if (row) row.remove(); return; }
      const chips = chipsFor(ctx);
      if (!chips.length) { if (row) row.remove(); return; }   // 单机组队没有开局道具：结算页也别摆一个空框（开局单早就收起了）
      const html = boxHtml(chips, pk, attr, ctx);
      /* 「全员准备」线程（11-27）会在按钮行前面放一排准备条 .zm-readyrow：道具格要在它上面；我准备好了（按钮行或我的座位挂 is-ready）道具格就锁住 */
      const rr = before && before.previousElementSibling && before.previousElementSibling.classList.contains('zm-readyrow') ? before.previousElementSibling : null;
      if (rr) before = rr;
      if (!row) { row = document.createElement('div'); row.className = 'zb-items zr-box is-ro'; row.addEventListener('click', onClick); }
      if (row.nextElementSibling !== before) host.insertBefore(row, before);
      const lock = !!host.querySelector(':scope > .zm-lobby-actions.is-ready, :scope > .zm-actions.is-ready');
      row.classList.toggle('is-lock', lock);
      setBox(row, html);
    }
    function onOnlineChip(e) { const b = e.target.closest('[data-zbo]'); if (!b || b.dataset.free || b.closest('.is-lock') || b.classList.contains('is-short')) return; e.stopPropagation(); d.opick = d.opick || {}; d.opick[b.dataset.zbo] = !d.opick[b.dataset.zbo]; save(); repaintPicks(); }
    function repaintPicks() {
      if (soloCtx && document.querySelector('.zm-solo-pick .zb-items')) solo(soloCtx);
      d.opick = d.opick || { counter: false, x2: false };
      const inner = document.querySelector('.zm-lobby:not([hidden]) .zm-lobby-inner');
      if (inner && inner.querySelector('.zm-lseat.is-me')) {
        const acts = inner.querySelector('.zm-lobby-actions');
        if (acts) mountBox(inner, acts, { online: true, mode: inner.querySelector('.zm-lobby-seats.is-team') ? 'team' : '' }, d.opick, 'data-zbo', onOnlineChip);
      }
      const dlg = document.querySelector('#zmDialog'), acts = dlg && dlg.querySelector('.zm-actions');
      if (!acts || dlg.closest('[hidden]')) return;
      const g = TB() && TB().game ? TB().game() : null;
      if (!g || g.tutorial || g.spectator) return;
      const rules = (g.state && g.state.rules) || {};
      if (g.online && acts.querySelector('[data-leave]')) mountBox(acts.parentNode, acts, { online: true, mode: g.state && g.state.teams ? 'team' : rules.mode }, d.opick, 'data-zbo', onOnlineChip);
      else if (!g.online && acts.querySelector('[data-again]')) mountBox(acts.parentNode, acts, { mode: rules.mode, rules, tier: g.tiers && g.tiers[1], n: g.state && g.state.n }, d.pick, 'data-zbp', onChip);
    }
    // 每日任务：开局计数在 onDeal；赢、联机在这里看
    const seen = new WeakSet();
    function taskWatch(g) {
      if (!g || seen.has(g) || g.tutorial) return;
      const s = g.state;
      if (g.online && !seen.has(g)) { if (s && s.phase && s.phase !== 'lobby') { seen.add(g); dayRec().online++; save(); } return; }
      if (s.phase === 'over') { seen.add(g); if (s.winner === 0) { dayRec().win++; save(); } }
    }
    // 出牌特效：我手牌少了、弃牌堆多了 = 我出了牌
    let fxLast = null;
    function fxWatch(g) {
      const s = g.state;
      if (!s || !s.hands || !s.discard) return;
      const now = { g, h: s.hands[0] ? s.hands[0].length : 0, dc: s.discard.length };
      if (fxLast && fxLast.g === g && now.dc > fxLast.dc && now.h < fxLast.h && d.use.fx !== 'none') setTimeout(() => burst(d.use.fx, $('zmDiscard')), 260);
      fxLast = now;
    }
    function burst(kind, dc, host) {   // host：放在这个框里（商店那局的牌桌），坐标相对它、飞出框就裁掉
      if (!dc || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const r = dc.getBoundingClientRect(), o = host ? host.getBoundingClientRect() : { left: 0, top: 0 }, cx = r.left - o.left + r.width / 2, cy = r.top - o.top + r.height / 2;
      const N = kind === 'fish' ? 6 : 16;
      for (let i = 0; i < N; i++) {
        const p = document.createElement('div');
        p.className = 'zb-fxp';
        const a = (i / N) * Math.PI * 2 + Math.random() * 0.5, dist = Math.max(60, r.width) * (0.9 + Math.random() * 0.8);
        let html, size;
        if (kind === 'petals') { size = 16 + Math.random() * 10; html = '<svg viewBox="0 0 20 20" width="' + size + '"><path d="M10 1.5c3.4 3 4.6 7.6 0 17C5.4 9.1 6.6 4.5 10 1.5Z" fill="' + (i % 3 ? '#ec97aa' : '#f6c1cc') + '"/><path d="M10 4v11" stroke="#d9768d" stroke-width=".7" opacity=".6"/></svg>'; }
        else if (kind === 'sparks') { size = 10 + Math.random() * 10; html = '<svg viewBox="0 0 10 10" width="' + size + '"><path d="M5 0l1.2 3.8L10 5 6.2 6.2 5 10 3.8 6.2 0 5l3.8-1.2z" fill="#e3b64a"/></svg>'; }
        else { size = 30; html = '<span style="display:inline-flex;width:' + size + 'px">' + FISH() + '</span>'; }
        p.innerHTML = html;
        if (host) p.style.position = 'absolute';
        (host || document.body).appendChild(p);
        const x0 = cx - size / 2, y0 = cy - size / 2, x1 = x0 + Math.cos(a) * dist, y1 = y0 + Math.sin(a) * dist + (kind === 'petals' ? 30 : 0);
        const rot = (Math.random() - 0.5) * 360;
        p.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.4) rotate(0deg)', opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.6 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(1) rotate(' + rot + 'deg)', opacity: 0 }],
          { duration: kind === 'fish' ? 1300 : 1100 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }).finished.then(() => p.remove(), () => p.remove());
      }
    }
    /* 设置里的「装扮」卡（11-27 用户：装扮不只在商店里能换，常规设置里也要能改；对局里也允许，只列已有的款、不放去商店）：
     * 插在「作废」开关那张卡下面。一排四格是正在用的那一身；点一格展开这一类已有的款式，点一下当场换上 */
    let dressCat = null;
    /* 小牌桌预览（11-27 用户：装扮卡要像牌面大小那样有个和牌桌一样的预览）：桌布、桌沿线、两只机器猫、牌堆（牌背）、
     * 弃牌堆、我的头像（头像框）、一手牌；换哪样当场换，换出牌特效在弃牌堆上放一下 */
    function miniTable() {
      const a = AVS(), bots = a && a.ROBOT ? [a.ROBOT[3], a.ROBOT[1]] : [{ svg: '' }, { svg: '' }];
      const card = (k) => (TB() && TB().cardHtml ? TB().cardHtml(k) : '');
      const av = (svg, cls, frame) => '<span class="zb-mt-av ' + cls + '"><span class="zb-face">' + svg + '</span>' + (frame && FRAME_SVG[frame] ? FRAME_SVG[frame] : '') + '</span>';
      return '<div class="zb-mt" style="' + feltStyle(d.use.felt).replace(/"/g, '&quot;') + '"><i class="zb-mt-rim"></i>' +
        av(bots[0].svg, 'o0') + av(bots[1].svg, 'o1') +
        '<span class="zb-mt-deck"><i>' + backOf(d.use.back) + '</i><i>' + backOf(d.use.back) + '</i></span><span class="zb-mt-dc">' + card('skip') + '</span>' +
        av(myFace().replace(/^<span class="zb-face">|<\/span>$/g, ''), 'me', d.use.frame !== 'none' ? d.use.frame : '') +
        '<span class="zb-mt-hand">' + ['defuse', 'attack', 'orange', 'nope'].map(card).join('') + '</span></div>';
    }
    function dressHtml(inGame) {
      const head = '<div class="zb-dr-h"><b>装扮</b></div>' + miniTable() + '<div class="zb-dr-row">' + CATS_ORDER.map((c) => '<button type="button" class="zb-dr-c" data-drc="' + c + '" aria-pressed="' + (dressCat === c) + '"><span class="zb-dr-pv">' + previewHtml(c, d.use[c]) + '</span><small>' + CAT_NAME[c] + '</small></button>').join('') + '</div>';
      if (!dressCat) return head;
      const c = dressCat;
      const opts = CAT[c].filter(([id]) => owns(c, id)).map(([id, name]) => '<button type="button" class="zb-dr-o" data-dro="' + id + '" aria-pressed="' + (d.use[c] === id) + '">' + (d.use[c] === id ? USE_MARK : '') + '<span class="zb-dr-pv">' + previewHtml(c, id) + '</span><small>' + name + '</small></button>').join('');
      const more = inGame ? '' : '<button type="button" class="zb-dr-o zb-dr-shop" data-drshop="1"><span class="zb-dr-pv"><i>' + FISH() + '</i></span><small>去商店 ›</small></button>';
      return head + '<div class="zb-dr-opts">' + opts + more + '</div>';
    }
    function mountDress() {
      const dl = $('zmDialog');
      if (!dl || !dl.classList.contains('zs') || dl.closest('[hidden]')) { dressCat = null; return; }
      if (dl.querySelector('.zb-dress')) return;
      const nope = dl.querySelector('[data-nope-mine]'), after = nope && nope.closest('.zs-card');
      if (!after) return;
      const cv = $('zmCover'), g = TB() && TB().game ? TB().game() : null;
      const inGame = !!(cv && cv.hidden && g && g.state && g.state.phase !== 'over');
      const sec = document.createElement('section');
      sec.className = 'zs-card zb-dress';
      const paint = () => { sec.innerHTML = dressHtml(inGame); };
      paint();
      sec.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = e.target.closest('[data-drc]');
        if (c) { dressCat = dressCat === c.dataset.drc ? null : c.dataset.drc; paint(); return; }
        const o = e.target.closest('[data-dro]');
        if (o && dressCat) {
          d.use[dressCat] = o.dataset.dro; save(); applyLook(); pushUse(); paintFrame(); paint();
          const mt = sec.querySelector('.zb-mt');
          if (dressCat === 'fx' && d.use.fx !== 'none' && mt) setTimeout(() => burst(d.use.fx, mt.querySelector('.zb-mt-dc'), mt), 60);
          return;
        }
        if (e.target.closest('[data-drshop]')) openShop();
      });
      after.after(sec);
    }
    /* 嵌在商店里的那局（?zmshow=1，见 zhamao.js 的 SHOW）：只管换装扮和出牌特效；装扮听外面商店发进来的，不碰账本 */
    const SHOW = !!root.ZM_SHOW;
    if (SHOW) {
      const app = $('zmApp'); if (app) app.classList.add('is-show');
      window.addEventListener('message', (e) => {
        if (e.source !== window.parent || e.origin !== location.origin || !e.data || !e.data.zbShow) return;
        if (e.data.look) { d.use = Object.assign({}, d.use, e.data.look); applyLook(); paintFrame(); }
        if (e.data.poke && d.use.fx !== 'none') burst(d.use.fx, $('zmDiscard'));
      });
      try { window.parent.postMessage({ zbShowReady: 1 }, location.origin); } catch (_) { /* */ }
    }
    setInterval(() => {
      if (SHOW) { paintFrame(); const g = TB() && TB().game ? TB().game() : null; if (g && g.state) try { fxWatch(g); } catch (_) { /* */ } return; }
      if (BETA) mountCover();
      try { repaintPicks(); if (BETA) mountDress(); } catch (_) { /* */ }
      if (BETA) paintFrame();
      const g = TB() && TB().game ? TB().game() : null;
      if (!g || !g.state) { if (ctrEl) { ctrEl.remove(); ctrEl = null; } closeCtr(); return; }
      try { onlineStart(g); paintCounter(g); paintX2(g); settleX2(g); taskWatch(g); if (BETA) fxWatch(g); } catch (_) { /* 内测：别让它拖垮牌局 */ }
    }, 150);
    if (BETA || SHOW) applyLook();

    // ── 档案里的「内测」卡：广告翻倍、额外救济、每日任务 ──
    const ZMTASK = !/[?&]zmtask=0\b/.test(location.search);
    /* ?zmtask=b（2026-12-15 照拱猪 ?gztask=b）：第 5 项 = 栏，n 对局（打多少）/ a 成就（打得怎样）；服务器 E.TASKS 同名同数。老三条的键不变（今天领过的不会再领） */
    const TASKS = ZMTASK ? [
      ['g1', '打满 1 局', 1, 200, 'n'], ['games', '打满 3 局', 3, 300, 'n'], ['g10', '打满 10 局', 10, 1000, 'n'], ['online', '联机对战 1 局', 1, 500, 'n'],
      ['win', '拿 1 次第一名', 1, 500, 'a'], ['defuse', '用逗猫棒拆 1 只炸弹猫', 1, 200, 'a'], ['nope', '打出 1 张作废', 1, 200, 'a'], ['nine', '打 1 局九人桌', 1, 300, 'a'], ['teamw', '组队赢 1 局', 1, 500, 'a'],
    ] : [['games', '对战 3 局', 3, 300], ['win', '拿 1 次第一名', 1, 500], ['online', '联机对战 1 局', 1, 500]];   // 2026-11-27 用户：措辞要严谨（「赢一局」有歧义）
    const TK_TABS = [['n', '对局'], ['a', '成就']];
    let tkTab = '';
    const RELIEF = 2000, EXTRA_MAX = 2;
    /* 2026-11-27 用户第 9 条：任务和签到合成一栏——先签到七格，下面一行行任务。内测这几行直接沿用签到卡里「今日首胜」那种 .zmp-task 行，
     * 插在今日首胜下面（没有就接在七格下面），不再单独开一张卡 */
    /* 任务进度（2026-11-28 起以服务器为准：钱包 me / profile 回的 tasks，按结算完的局算）；服务器还没说过今天的 → 先用本机数 */
    function taskOf(k, goal) {
      const ws = W() && W().state ? W().state() : null, t = ws && ws.tasks && ws.tasksDay === today() ? ws.tasks[k] : null, r = dayRec();
      // 领没领只看钱包（服务器说的 + 正在领的那一笔），本机不再自己记「领过」（2026-11-28：以前本机记的和服务器对不上，按钮来回变）；本机只记广告那一份（2）
      if (t) return { v: Math.min(goal, t.got ? goal : t.v | 0), got: r.got[k] === 2 ? 2 : t.got ? 1 : 0 };
      return { v: Math.min(goal, r[k] || 0), got: r.got[k] === 2 ? 2 : 0 };
    }
    const readyIn = (g) => TASKS.filter((x) => x[4] === g && (() => { const t = taskOf(x[0], x[2]); return !t.got && t.v >= x[2]; })()).length;
    // 没点过：哪栏有可领就先看哪栏，都没有看「对局」
    const curTab = () => tkTab || (TK_TABS.find(([g]) => readyIn(g)) || TK_TABS[0])[0];
    const tabsHtml = () => '<span class="zb-tktabs" role="tablist">' + TK_TABS.map(([g, nm]) => { const r = readyIn(g), on = g === curTab();
      return '<button type="button" role="tab" data-zbtab="' + g + '" aria-selected="' + on + '"' + (on ? ' class="on"' : '') + '>' + nm + (r ? '<i>' + r + '</i>' : '') + '</button>'; }).join('') + '</span>';
    function betaCard() {
      const r = dayRec(), ws = W() && W().state ? W().state() || {} : {}, ck = ws.ck === today(), rl = ws.relief || {};
      const used = rl.left != null ? Math.max(0, 2 - rl.left) : 0;
      const fishAmt = (amt) => '<b>' + FISH() + '+' + fmt(amt) + '</b>';
      const line = (name, amt, sub, ready, right) => '<div class="zmp-task' + (ready ? ' is-ready' : '') + '"><span>' + name + fishAmt(amt) + (sub ? '<small class="zb-sub">' + sub + '</small>' : '') + '</span>' + right + '</div>';
      const ad = (k, ok) => (ok ? '<button type="button" class="zb-adb" data-zbad="' + k + '">▶ 看广告</button>' : '');   // 2026-11-28 用户：和「领取」长得一样会被当成又能领一次 → 灰底小键、不带红框
      let h = '<div data-zbcard>';   // 2026-11-27 用户：任务 / 内测右边不要单独一行小计，加的鱼直接算进档案第一格的总额（ZhamaoProfileBalAdj）
      let pane = '';
      TASKS.forEach(([k, name, goal, amt, g]) => {
        if (ZMTASK && g !== pane) { h += (pane ? '</div>' : '') + '<div class="zb-pane" data-zbpane="' + g + '"' + (g === curTab() ? '' : ' hidden') + '>'; pane = g; }
        const { v, got } = taskOf(k, goal);
        // 没做完：「去完成」（同今日首胜，点了关档案、打开单机 / 联机设置单），进度写在名字底下
        const right = got === 2 || (got === 1 && !BETA) ? '<em>已领取</em>' : got === 1 ? ad('t2:' + k, true) : v >= goal ? '<button type="button" data-zbt="' + k + '">领取</button>' : '<button type="button" class="go" data-zbgo="' + (k === 'online' ? 'online' : 'solo') + '">去完成</button>';
        // 2026-11-27 用户：一局没做只写名字；做了一部分名字后面加（1/3）；做完不写 3/3，按钮直接变「领取」
        h += line(name + (v > 0 && v < goal ? '（' + v + '/' + goal + '）' : ''), amt, got === 1 && BETA ? '看广告再领一份' : '', v >= goal && !got, right);
      });
      if (pane) h += '</div>';
      if (!BETA) return h + '</div>';   // 2026-11-28 用户：广告不上线——救济翻倍 / 额外救济只在内测
      if (used > r.rAd) h += line('救济翻倍', RELIEF, '今天领过 ' + used + ' 次救济', false, ad('relief', true));
      if (rl.left === 0) h += line('额外救济', RELIEF, '今天 ' + r.extra + ' / ' + EXTRA_MAX, false, r.extra < EXTRA_MAX ? ad('extra', true) : '<em>明天再来</em>');
      return h + '</div>';
    }
    /* 领到的鱼游进档案的总额（2026-11-27 用户：看完广告回来要有反应——按钮已经变「已领取」，鱼从那一行游进余额；余额滑出屏幕就进顶栏的小鱼干） */
    root.ZhamaoProfileBalAdj = () => 0;   // 本机账没有了（2026-11-28 第三步）：档案 / 左上角显示的就是钱包的数
    if (W() && W().nudge) W().nudge(true);   // 左上角余额算上内测的加减（直接摆，不游鱼）
    if (W() && W().onChange) W().onChange((s) => { ctrFrom(s); repaintPicks(); flushTops(); try { syncLook(); } catch (_) { /* */ } });
    try { syncLook(); } catch (_) { /* */ }
    // 另一个标签页改了本机这份（挑的道具、装扮、流水）：这边跟上，别拿旧的盖回去（2026-11-28 第三步）
    root.addEventListener('storage', (e) => {
      if (e.key !== DATA || !e.newValue) return;
      const nd = load(e.newValue); Object.keys(d).forEach((k) => { delete d[k]; }); Object.assign(d, nd);
      try { paintBal(); repaintPicks(); if (BETA) applyLook(); } catch (_) { /* */ }
    });
    flushTops();   // 余额变了：开局道具里买不起的跟着灰 / 亮
    const fishIn = (src, amt) => { if (root.ZhamaoProfile && root.ZhamaoProfile.addFish) root.ZhamaoProfile.addFish(src, amt); };
    const rowAt = (bodyEl, i) => { const rows = bodyEl.querySelectorAll('[data-zbcard] .zmp-task'); return rows[Math.min(i, rows.length - 1)] || bodyEl.querySelector('[data-zbcard]'); };
    function mountCard(bodyEl) {
      const week = bodyEl.querySelector('.zmp-week');
      const cardEl = week && week.closest('.zmp-card');
      if (!cardEl) return;
      const old = bodyEl.querySelector('[data-zbcard]');
      const wrap = document.createElement('div'); wrap.innerHTML = betaCard();
      const card = wrap.firstChild;
      if (old) old.replaceWith(card);
      else { const fw = cardEl.querySelector('.zmp-task'), after = fw || week; after.parentNode.insertBefore(card, after.nextSibling); }
      if (ZMTASK) {
        cardEl.classList.add('zb-tk2');
        const h2 = cardEl.querySelector('.zmp-h2');
        if (h2) { const o = h2.querySelector('.zb-tktabs'), t = document.createElement('span'); t.innerHTML = tabsHtml(); if (o) o.replaceWith(t.firstChild); else h2.appendChild(t.firstChild); }
        if (h2 && !h2.dataset.zbtabs) { h2.dataset.zbtabs = '1'; h2.addEventListener('click', (e) => { const b = e.target.closest('[data-zbtab]'); if (!b) return; tkTab = b.dataset.zbtab; mountCard(bodyEl); }); }
      }
      grabBal(card);
      card.addEventListener('click', (e) => {
        const go = e.target.closest('[data-zbgo]');
        if (go) { if (root.ZhamaoProfile) root.ZhamaoProfile.close(); const k = go.dataset.zbgo; setTimeout(() => { const b = document.querySelector('.zm-cover:not([hidden]) [data-cover="' + k + '"]'); if (b) b.click(); }, 350); return; }
        const a = e.target.closest('[data-zbad]'), t = e.target.closest('[data-zbt]');
        const r = dayRec(), row0 = (a || t) && (a || t).closest('.zmp-task'), idx = row0 ? [...card.querySelectorAll('.zmp-task')].indexOf(row0) : 0;
        // 看广告领的那一份记到服务器（action=ad：条件、次数服务器对，换设备 / 清缓存不能再领）。本机先摆上；服务器明确不给就摆回去、这一行轻抖一下
        // 领上了再拉一次档案：签到、首胜都会，任务漏了 → 领完任务下面的流水一直少那几笔（2026-12-26 刁钻测试）。连着领几条只拉最后一次
        const fresh = () => { clearTimeout(card.__zbf); card.__zbf = setTimeout(() => { const P = root.ZhamaoProfile; if (bodyEl.isConnected && P && P.reload) P.reload(); }, 350); };
        const gain = (amt, why, kind) => {
          d.log.unshift({ at: Date.now(), amt, why }); d.log = d.log.slice(0, 60); save();
          const P = root.ZhamaoProfile, p = W() && W().ad ? W().ad(kind, amt) : Promise.reject(new Error('no_wallet'));
          mountCard(bodyEl); fishIn(rowAt(bodyEl, idx), amt);
          p.then(() => { if (bodyEl.isConnected) mountCard(bodyEl); fresh(); }, () => { const i = d.log.findIndex((x) => x.amt === amt && x.why === why); if (i >= 0) d.log.splice(i, 1); save(); if (!bodyEl.isConnected) return; mountCard(bodyEl); if (P && P.refreshBal) P.refreshBal(); if (P && P.shake) P.shake(rowAt(bodyEl, idx)); });
        };
        if (t && !t.disabled) {   // 2026-11-28 起服务器领（action=task：服务器自己对进度、一天一次）；没领上（进度还没对上 / 网断）→ 按钮回来
          const k = t.dataset.zbt, row = TASKS.find((x) => x[0] === k);
          if (taskOf(k, row[2]).got || !W() || !W().task) return;
          // 钱包记进待确认单（这一行当场「已领取」、余额当场加；网断了它自己重发）。服务器明确不给（进度没对上 / 领过了）：按服务器的样子摆回去，这一行轻抖一下
          const p = W().task(k, row[3]);
          mountCard(bodyEl); fishIn(rowAt(bodyEl, idx), row[3]);
          d.log.unshift({ at: Date.now(), amt: row[3], why: '每日任务「' + row[1] + '」' }); d.log = d.log.slice(0, 60); save();
          const P = root.ZhamaoProfile;
          p.then(() => { if (bodyEl.isConnected) mountCard(bodyEl); fresh(); }, () => { if (!bodyEl.isConnected) return; mountCard(bodyEl); if (P && P.refreshBal) P.refreshBal(); if (P && P.shake) P.shake(rowAt(bodyEl, idx)); });
          return;
        }
        if (!a || a.disabled) return;
        const k = a.dataset.zbad;
        if (k === 'relief') adThen('relief', () => { r.rAd++; save(); gain(RELIEF, '救济·看广告翻倍', 'rl'); });
        if (k === 'extra') adThen('relief-extra', () => { r.extra++; save(); gain(RELIEF, '额外救济·看广告', 'ex'); });
        if (k.startsWith('t2:')) { const kk = k.slice(3), row = TASKS.find((x) => x[0] === kk); adThen('task', () => { r.got[kk] = 2; save(); gain(row[3], '每日任务·看广告', 't:' + kk); }); }
      });
    }
    /* 签到成功弹窗（2026-11-27 用户）：「签到成功 +N」，两个键「知道了」/「看广告领翻倍」；关掉就当天没有第二次机会。
     * 档案那边签成功、鱼游完会调 ZhamaoAfterCheckin(amt) */
    root.ZhamaoAfterCheckin = (amt) => {
      const r = dayRec(), host = document.querySelector('.zmp');
      if (!BETA || !host || r.ck) return;   // 签到看广告翻倍：只在内测
      r.ck = 'seen'; save();   // 弹过一次就算：关了不再给
      const m = document.createElement('div');
      m.className = 'zmp-bmask zb-ckpop';
      m.innerHTML = '<div class="zmp-bcard" role="dialog" aria-label="签到成功"><div class="zb-ck-fish">' + FISH() + '</div><h3>签到成功</h3><div class="zb-ck-amt">+' + fmt(amt) + '</div>' +
        '<div class="zb-ck-btns"><button type="button" class="zb-btn" data-ck="no">知道了</button><button type="button" class="zb-btn is-red" data-ck="ad">▶ 看广告领翻倍</button></div></div>';
      host.appendChild(m);
      const close = () => m.remove();
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-ck]');
        if (!b) { if (e.target === m) close(); return; }
        close();
        if (b.dataset.ck === 'ad') adThen('checkin', () => { d.log.unshift({ at: Date.now(), amt, why: '签到·看广告翻倍' }); d.log = d.log.slice(0, 60); if (W() && W().ad) W().ad('ck', amt).catch(() => { const P = root.ZhamaoProfile; if (P && P.refreshBal) P.refreshBal(); }); dayRec().ck = true; save(); const days = [...document.querySelectorAll('.zmp .zmp-day.is-done')]; fishIn(days[days.length - 1], amt); });
      });
    };

    // 档案每次重画 body：看到签到卡就把内测卡插在前面
    new MutationObserver(() => {
      const b = document.querySelector('.zmp .zmp-body');
      if (BETA) mountProfileShop();
      if (b && b.querySelector('.zmp-week') && !b.querySelector('[data-zbcard]')) {
        // 签到额：今天这格（已签的最后一格 / 正要签的那格）的数，看广告再领同样一份
        const days = [...b.querySelectorAll('.zmp-day')], cur = days.filter((x) => x.classList.contains('is-done')).pop();
        const ws = W() && W().state ? W().state() : null;
        if (ws && cur) ws.ckAmt = Number((cur.getAttribute('aria-label') || '').split(' ').pop()) || 500;
        mountCard(b);
      }
    }).observe(document.body, { childList: true, subtree: true });

    root.ZhamaoBeta = { on: BETA, emo, emoCat: EMO_CAT, solo, onDeal, blockStart, pickCost, openShop, rewarded, bal, onlineWant, data: () => d };
  }
})(window);
