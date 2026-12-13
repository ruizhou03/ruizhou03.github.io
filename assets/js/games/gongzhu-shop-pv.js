/* 拱猪 · 商店 / 记牌器 / 加倍卡 / 会员 —— 预览（2026-12-12，只在 ?gzshop=b 时由 gongzhu.js loadShopPv 加载）
 *
 * 方案（用户 2026-12-12 基本同意，先看预览再定上不上线）：
 *   记牌器：单机一局一买一用，入门 / 普通 100、高手 300；这一局里随时能买，也能在每局结算页预约下一局。样子见下面「记牌器」一节（第二版：桌心左下角小牌板，不遮牌）。
 *   加倍卡：这一盘最后输赢 ×2（输了也 ×2，入场费不翻），开局单里开，普通每 3 局 200、高手每 3 局 300；入门场不卖。牌桌上我名字旁一枚 ×2 小印。
 *   商店：主页「新手教程 / 设置」旁加「商店」，「我的」右上「兑换」左边加「商店」。上面松露会员（3 万 / 30 天），下面外观（牌背 / 桌布 / 头像框），点一款上面小牌桌当场换上看。
 * 预览里买东西不扣真松露，只记在本机 gz.shop.pv；加倍卡不真的改结算。
 */
(function (root) {
  'use strict';
  const KEY = 'gz.shop.pv';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) { /* 无痕 */ } };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const SUIT = ['♠', '♥', '♦', '♣'], RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const RED = (s) => s === 1 || s === 2;
  const PIG = 10, SHEEP = 2 * 13 + 9, DBL = 3 * 13 + 8;

  // 记牌器图标：一张牌上画「正」字（同百变小咪）
  const CTR_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="2.5" width="15" height="19" rx="2.2" fill="#fffdf8" stroke="currentColor" stroke-width="1.5"/><g stroke="#b4392c" stroke-width="1.7" stroke-linecap="round"><path d="M8.2 7h7.6M12 7v10.3M12 11.8h3.2M8.8 11.2v6.1M7.6 17.3h8.8"/></g></svg>';
  const X2_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="#fbf6ec" stroke="#b4392c" stroke-width="1.8" transform="rotate(-8 12 12)"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="700" fill="#b4392c" font-family="Georgia,serif" transform="rotate(-8 12 12)">×2</text></svg>';
  const BACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const BAG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 8.5h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 10V7a3 3 0 0 1 6 0v3" stroke-linecap="round"/></svg>';
  const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17.5 3 8l5 4 4-6.5 4 6.5 5-4-1 9.5z" fill="#e3b64a" stroke="#8a6a2a" stroke-width="1.3" stroke-linejoin="round"/><path d="M4.5 19.5h15" stroke="#8a6a2a" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const PERK_IC = {
    ctr: CTR_IC.replace('currentColor', '#1d1b18'),
    x2: X2_IC,
    mk: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke-linecap="round"/><path d="m9 15 2 2 4-4" stroke="#b4392c" stroke-width="1.9" stroke-linecap="round"/></svg>',
    gold: CROWN,
  };

  // ── 目录（价格是方案初值）──
  const CAT = {
    back: [['o', '酒红猪鼻', 0], ['q', '墨绿', 10000], ['r', '藏青', 10000], ['s', '炭黑', 10000], ['t', '豆沙', 20000], ['v', '酒紫', 20000], ['n', '金猪鼻', 30000], ['p', '金猪头', 50000], ['g', '朱红金猪', 80000]],
    felt: [['paper', '宣纸', 0], ['celadon', '青瓷', 10000], ['apricot', '杏黄', 10000], ['bamboo', '竹影', 20000], ['lilac', '雪青', 20000], ['ink', '水墨', 30000]],
    frame: [['none', '无', 0], ['gold', '金线', 20000], ['snout', '猪鼻', 30000], ['suits', '花色', 30000], ['vip', '会员金框', -1]],
  };
  const TAB_NAME = { back: '牌背', felt: '桌布', frame: '头像框' };
  const FELT = {
    paper: { bg: '#f3eee3' },
    celadon: { bg: '#dfe9e1', pat: 'radial-gradient(circle at 20% 25%, rgba(255,255,255,.35), transparent 40%), radial-gradient(circle at 80% 75%, rgba(255,255,255,.28), transparent 38%)' },
    apricot: { bg: '#f4e6c8' },
    bamboo: { bg: '#e4ead8', pat: 'repeating-linear-gradient(90deg, rgba(111,143,87,.10) 0 7px, transparent 7px 58px)' },
    lilac: { bg: '#e7e3ee' },
    ink: { bg: '#ecebe6', pat: 'radial-gradient(ellipse at 15% 85%, rgba(29,27,24,.10), transparent 45%), radial-gradient(ellipse at 90% 10%, rgba(29,27,24,.07), transparent 40%)' },
  };
  const feltCss = (id) => { const f = FELT[id] || FELT.paper; return 'background-color:' + f.bg + ';background-image:' + (f.pat || 'none'); };
  /* 头像框（照百变小咪 zhamao-frames.js 的约定）：只画在头像外面一圈装饰带（viewBox 64，半径 26.2–33.6），不动、不画缺一段的弧；
   * 轮到谁 / 明牌转圈 / 托管这些状态圈一律画在框外面 */
  const ring = (r, c, w, extra) => '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (extra || '') + '/>';
  const FRAME_SVG = {
    none: '',
    gold: ring(28.2, '#c9a96e', 2.6) + ring(31.6, '#c9a96e', 1),
    snout: ring(29, '#e7a3a8', 4) + '<g transform="translate(32 59)"><ellipse rx="7.2" ry="5.2" fill="#f2b8bc" stroke="#1d1b18" stroke-width="1.3"/><ellipse cx="-2.4" rx="1.2" ry="1.8" fill="#1d1b18"/><ellipse cx="2.4" rx="1.2" ry="1.8" fill="#1d1b18"/></g>',
    suits: ring(29.2, '#1d1b18', 1.2) + [['♠', 225, '#1d1b18'], ['♥', 315, '#b4392c'], ['♦', 45, '#b4392c'], ['♣', 135, '#1d1b18']].map(([s, a, c]) => { const x = 32 + Math.cos(a * Math.PI / 180) * 29.2, y = 32 + Math.sin(a * Math.PI / 180) * 29.2; return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.6" fill="#fffdf8" stroke="#1d1b18" stroke-width="1"/><text x="' + x.toFixed(1) + '" y="' + (y + 2.6).toFixed(1) + '" text-anchor="middle" font-size="7" fill="' + c + '">' + s + '</text>'; }).join(''),
    vip: ring(28.4, 'url(#gzshG)', 3.6) + ring(31.8, '#8a6a2a', 0.9) + '<defs><linearGradient id="gzshG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d58a"/><stop offset=".5" stop-color="#c9a24a"/><stop offset="1" stop-color="#f3d58a"/></linearGradient></defs>' + '<g transform="translate(32 4.2) scale(.42)"><path d="M-10 6-12-8l7 5 5-9 5 9 7-5-2 14z" fill="#e3b64a" stroke="#8a6a2a" stroke-width="2.4" stroke-linejoin="round"/></g>',
  };
  const frameSvg = (id) => '<svg class="gzsh-frame" viewBox="0 0 64 64" aria-hidden="true">' + (FRAME_SVG[id] || '') + '</svg>';

  function create(api) {
    const d = load();
    d.own = d.own || { back: ['o'], felt: ['paper'], frame: ['none'] };
    d.use = d.use || { back: 'o', felt: 'paper', frame: 'none' };
    save(d);
    const coin = () => (api.me() && api.me().COIN) || '';
    const bal = () => (api.me() && api.me().coins ? api.me().coins() : 10000) + (d.delta || 0);
    const vipOn = () => d.vip && d.vip > Date.now();
    const tierOf = (m) => (m && m.econ && m.econ.tier) || 'normal';

    // ── 外观套到牌桌上 ──
    function applyLooks() {
      const h = document.documentElement;
      [...h.classList].filter((c) => /^gzk-/.test(c)).forEach((c) => h.classList.remove(c));
      h.classList.add('gzk-' + d.use.back);
      const t = document.getElementById('gzTable');
      if (t) t.style.cssText += ';' + feltCss(d.use.felt);
      h.classList.toggle('gzsh-vip', vipOn());
    }
    applyLooks();

    // 牌背缩略图：临时换一下 html 上的牌背类，读出那款牌背的底图（同步做完，不会闪）
    const backImg = {};
    function grabBacks() {
      const h = document.documentElement, keep = [...h.classList].filter((c) => /^gzk-/.test(c));
      const probe = document.createElement('span'); probe.className = 'gz-back'; probe.style.cssText = 'position:fixed;left:-99px;top:0';
      document.body.appendChild(probe);
      CAT.back.forEach(([id]) => {
        keep.forEach((c) => h.classList.remove(c)); [...h.classList].filter((c) => /^gzk-/.test(c)).forEach((c) => h.classList.remove(c));
        h.classList.add('gzk-' + id);
        backImg[id] = getComputedStyle(probe).backgroundImage;
        h.classList.remove('gzk-' + id);
      });
      keep.forEach((c) => h.classList.add(c));
      probe.remove();
    }
    const backHtml = (id, cls) => '<i class="gzsh-bk ' + (cls || '') + '" style="background-image:' + (backImg[id] || 'none').replace(/"/g, '&quot;') + '"></i>';

    // ═════ 记牌器 ═════
    /* 第二版（2026-12-12 用户：顶上那条 / 牌墙会盖住牌）：
     *   放桌心左下角——四张出的牌摆成菱形，四个角永远空着；左下角就在我头像正上方。宽高按「我出的牌左边 / 左家出的牌下面」现量，放不下就缩字。
     *   没买：一颗小图标。点 → 气泡「这一局 · 100 · 使用」。买了：图标原地长成一块小牌板，四行 = 四门花色里别人手里还有哪几张（出过的、我手里的都不写），
     *   猪 / 羊 / 变压器那张标红底。点牌板收回成图标（亮着红圈，再点又展开）。这一局打完牌板收掉。
     *   开局前也能买：每局结算页「下一局」上面一个开关「下一局用记牌器」，点「下一局」时记下，发完牌自动扣、自动展开。 */
    const roundKey = (m) => (m && m.round ? (m.seed || 0) + ':' + m.roundNo : '');
    let pop = null, folded = false;
    function ctrOn(m) { return !!(m && d.ctr && d.ctr.k === roundKey(m)); }
    function ctrFree() { if (!vipOn()) return false; const t = new Date().toDateString(); return !d.vipCtr || d.vipCtr.d !== t || d.vipCtr.n < 10; }
    function ctrPrice(m) { return ctrFree() ? 0 : tierOf(m) === 'hard' ? 300 : 100; }
    function charge(m, from) {
      const p = ctrPrice(m);
      d.ctr = { k: roundKey(m) }; d.delta = (d.delta || 0) - p;
      if (vipOn() && p === 0) { const t = new Date().toDateString(); if (!d.vipCtr || d.vipCtr.d !== t) d.vipCtr = { d: t, n: 0 }; d.vipCtr.n++; }
      save(d); folded = false;
      if (p && from) floatCost(from, p);
    }
    function floatCost(el, p) {   // 扣了多少：从图标上飘起一个「−100」
      const r = el.getBoundingClientRect(), f = document.createElement('span');
      f.className = 'gzsh-cost'; f.innerHTML = coin() + '<b>−' + fmt(p) + '</b>';
      f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top - 4) + 'px';
      document.body.appendChild(f); setTimeout(() => f.remove(), 1300);
    }
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function openPop(btn, m) {
      closePop();
      const p = ctrPrice(m);
      pop = document.createElement('div');
      pop.className = 'gzsh-pop';
      pop.innerHTML = '<span class="gzsh-pop-t">这一局</span>' +
        (p ? '<span class="gzsh-price">' + coin() + '<b>' + fmt(p) + '</b></span>' : '<span class="gzsh-free">' + CROWN + '免费</span>') +
        '<button type="button" class="gzsh-go">使用</button>';
      document.body.appendChild(pop);
      const r = btn.getBoundingClientRect();
      const left = Math.max(8, r.left);
      pop.style.left = left + 'px'; pop.style.top = (r.top - pop.offsetHeight - 10) + 'px';
      pop.style.setProperty('--ax', (r.left + r.width / 2 - left) + 'px');
      pop.querySelector('.gzsh-go').addEventListener('click', () => { closePop(); charge(api.match(), btn); tick(); });
      setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (pop && !pop.contains(e.target) && !e.target.closest('.gzsh-ctr')) closePop(); if (!pop) document.removeEventListener('pointerdown', off); }), 0);
    }
    // 四行：别人手里还有的牌（没出过、不在我手里），大到小
    function boardHtml(r) {
      const mine = new Set(r.hands[0]);
      return [0, 1, 3, 2].map((s) => {
        const left = []; for (let i = 12; i >= 0; i--) { const c = s * 13 + i; if (!r.played[c] && !mine.has(c)) left.push(c); }
        const cells = left.length ? left.map((c) => '<span class="' + (c === PIG || c === SHEEP || c === DBL ? 'is-key' : '') + '">' + RANK[c % 13] + '</span>').join('') : '<span class="is-none">—</span>';
        return '<span class="gzsh-row' + (RED(s) ? ' red' : '') + '"><i>' + SUIT[s] + '</i>' + cells + '</span>';
      }).join('');
    }
    let box = null, lastSig = '';
    function room() {   // 左下角能用的地方：左边到我出的牌、上边到左家出的牌
      const c = document.getElementById('gzCenter').getBoundingClientRect();
      const s0 = document.querySelector('.gz-slot-0').getBoundingClientRect(), s3 = document.querySelector('.gz-slot-3').getBoundingClientRect();
      return { w: Math.max(80, s0.left - c.left - 12), h: Math.max(60, c.bottom - s3.bottom - 12) };
    }
    function paint(m) {
      const center = document.getElementById('gzCenter');
      const playing = center && m && m.round && !m.tutorial && !m.demo && !m.online && !m.round.over && m.round.trickNo < 13;
      if (playing && d.pre && d.pre === roundKey(m) && !ctrOn(m)) { d.pre = ''; charge(m, null); }   // 结算页预约的：发完牌扣、自动展开
      if (!playing) { if (box) { box.remove(); box = null; } closePop(); lastSig = ''; return; }
      const on = ctrOn(m), open = on && !folded;
      const sig = [on, open, m.round.played.join(''), m.round.hands[0].length, innerWidth, innerHeight].join('|');
      if (box && box.isConnected && sig === lastSig) return;
      lastSig = sig;
      if (!box || !box.isConnected) {
        box = document.createElement('button'); box.type = 'button'; box.className = 'gzsh-ctr'; box.setAttribute('aria-label', '记牌器');
        box.addEventListener('click', (e) => {
          e.stopPropagation(); const mm = api.match();
          if (ctrOn(mm)) { folded = !folded; closePop(); tick(); } else if (pop) closePop(); else openPop(box, mm);
        });
        center.appendChild(box);
      }
      box.classList.toggle('is-on', on); box.classList.toggle('is-open', open);
      if (!open) { box.innerHTML = CTR_IC; box.style.removeProperty('--fs'); return; }
      const rm = room();
      box.innerHTML = boardHtml(m.round);
      box.style.setProperty('--fs', '13px');   // 先按 13px 量最长那行和总高，放不下就按比例缩（最小 8px）
      const rows = [...box.querySelectorAll('.gzsh-row')], wNeed = Math.max(...rows.map((e) => e.scrollWidth)), hNeed = box.offsetHeight;
      const k = Math.min(1, (rm.w - 18) / wNeed, rm.h / hNeed);
      if (k < 1) box.style.setProperty('--fs', Math.max(8, Math.floor(13 * k * 2) / 2) + 'px');
    }
    function tick() {
      const m = api.match();
      if (m && !m.__gzsh) { m.__gzsh = 1; if (d.x2next) { d.x2m = m.seed || 0; d.x2next = false; save(d); } }
      paintSeat(m); paint(m); paintSettle(m);
    }
    function paintSeat(m) {   // ×2 小印
      const who = document.querySelector('#gzSeat0 .gz-who');
      if (!who) return;
      const playing = m && m.round && !m.tutorial && !m.demo && !m.online;
      let x = who.querySelector('.gzsh-x2');
      const want = playing && d.x2m && d.x2m === (m.seed || 0);
      if (want && !x) { x = document.createElement('span'); x.className = 'gzsh-x2'; x.innerHTML = X2_IC; who.appendChild(x); }
      if (!want && x) x.remove();
    }
    // 每局结算页：「下一局」上面一个开关「下一局用记牌器 · 100」（每局默认关，不记上次的选择——免得忘了一直扣）
    let preOn = false, settleSeen = null;
    function paintSettle(m) {
      const dlg = document.querySelector('#gzDialog.is-settle'), next = dlg && dlg.querySelector('[data-act="next"]');
      if (!next || !m || m.online || m.tutorial || m.demo) { settleSeen = null; return; }
      if (settleSeen !== dlg) { settleSeen = dlg; preOn = false; }
      let row = dlg.querySelector('.gzsh-pre');
      if (!row) {
        row = document.createElement('div'); row.className = 'gzsh-pre';
        row.innerHTML = '<button type="button" class="gzc-early gzsh-pret" aria-pressed="false"><i aria-hidden="true"></i><span class="gzsh-pic2">' + CTR_IC + '</span>下一局用记牌器<span class="gzsh-price"></span></button>';
        next.parentElement.parentElement.insertBefore(row, next.parentElement);
        row.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); preOn = !preOn; paintSettle(api.match()); });
        next.addEventListener('click', () => { const mm = api.match(); if (preOn && mm) { d.pre = (mm.seed || 0) + ':' + (mm.roundNo + 1); save(d); } }, true);
      }
      const t = row.querySelector('button'); if (t.getAttribute('aria-pressed') !== String(preOn)) t.setAttribute('aria-pressed', String(preOn));
      const p = ctrFree() ? 0 : tierOf(m) === 'hard' ? 300 : 100, h = p ? coin() + '<b>' + fmt(p) + '</b>' : '<span class="gzsh-free">' + CROWN + '免费</span>';
      const pe = row.querySelector('.gzsh-price'); if (pe.__h !== h) { pe.__h = h; pe.innerHTML = h; }
    }
    setInterval(tick, 250);

    // ═════ 开局单：加倍卡 ═════
    function x2Price(sheet) {
      const room = (sheet.querySelector('.gzc-room[aria-pressed="true"]') || {}).dataset;
      const tier = room ? room.room : 'normal';
      const n = +((sheet.querySelector('[data-ecn][aria-pressed="true"]') || {}).dataset || {}).ecn || 6;
      return { tier, p: tier === 'easy' ? 0 : (tier === 'hard' ? 300 : 200) * Math.ceil(n / 3) };
    }
    function paintSheet(sheet) {
      const body = sheet.querySelector('.gzc-body'), start = sheet.querySelector('.gzc-start');
      if (!body || !start) return;
      let row = body.querySelector('.gzsh-x2row');
      const { tier, p } = x2Price(sheet);
      const free = vipOn() && (!d.vipX2 || d.vipX2 !== new Date().toDateString());
      if (!row) {
        row = document.createElement('div'); row.className = 'gzc-row gzsh-x2row';
        row.innerHTML = '<span class="gzc-k gzsh-k">' + X2_IC + '</span><div class="gzc-v"><button type="button" class="gzc-early gzsh-x2t" aria-pressed="false"><i aria-hidden="true"></i><span class="gzsh-x2l">加倍卡</span><span class="gzsh-price"></span></button></div>';
        body.insertBefore(row, start);
        row.querySelector('.gzsh-x2t').addEventListener('click', (e) => { d.x2pick = !d.x2pick; save(d); paintSheet(sheet); e.stopPropagation(); });
        start.addEventListener('click', () => { const q = x2Price(sheet); if (d.x2pick && q.p) { d.x2next = true; save(d); } }, true);
      }
      const set = (el, h) => { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } };   // 只在变了时写，免得 MutationObserver 自己转圈
      if (row.hidden !== (tier === 'easy')) row.hidden = tier === 'easy';
      const on = !!d.x2pick && tier !== 'easy';
      const t = row.querySelector('.gzsh-x2t'); if (t.getAttribute('aria-pressed') !== String(on)) t.setAttribute('aria-pressed', String(on));
      set(row.querySelector('.gzsh-price'), free ? '<span class="gzsh-free">' + CROWN + '免费</span>' : coin() + '<b>' + fmt(p) + '</b>');
      // 开始键下面那行：门票 200 → 门票 200 ＋ 加倍 400
      const cost = start.querySelector('.gzc-cost');
      if (cost) {
        let add = cost.querySelector('.gzsh-add');
        if (on && !free) { if (!add) { add = document.createElement('span'); add.className = 'gzsh-add'; cost.appendChild(add); } set(add, '<span class="gzc-tk">加倍</span>' + coin() + fmt(p)); }
        else if (add) add.remove();
      }
    }
    let moQ = false;
    new MutationObserver(() => {
      if (moQ) return; moQ = true;
      requestAnimationFrame(() => { moQ = false; const sheet = document.querySelector('.gzc-sheet[data-kind="solo"]'); if (sheet) paintSheet(sheet); addEntries(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

    // ═════ 入口 ═════
    function addEntries() {
      const foot = document.querySelector('.gz-cover-foot[data-cover-step="main"]');
      if (foot && !foot.querySelector('.gzsh-cv')) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gz-cover-link gzsh-cv'; b.textContent = '商店';
        b.addEventListener('click', () => openShop());
        foot.insertBefore(b, foot.firstChild);
      }
      const top = document.querySelector('.gzmp .gzmp-top');
      if (top && !top.querySelector('.gzsh-mpb')) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gzmp-redeem gzsh-mpb'; b.innerHTML = BAG + '商店';
        b.addEventListener('click', () => openShop());
        const rd = top.querySelector('.gzmp-redeem:not(.gzsh-mpb)');
        top.insertBefore(b, rd || null);
      }
    }
    addEntries();

    // ═════ 商店 ═════
    let shop = null, tab = 'back', pick = null;
    function myFace() {
      const a = document.querySelector('.gzmp-av svg') || document.querySelector('.gzme-chip svg') || document.querySelector('#gzSeat0 .gz-av-face svg');
      return a ? a.outerHTML : '';
    }
    function myName() { const n = document.querySelector('.gzmp-nick'); return n ? n.textContent.trim() : '我'; }
    const priceHtml = (p) => '<span class="gzsh-price">' + coin() + '<b>' + fmt(p) + '</b></span>';
    function stageHtml() {
      const cur = Object.assign({}, d.use, pick ? { [tab]: pick } : {});
      return '<div class="gzsh-stage" style="' + feltCss(cur.felt) + '">' +
        '<div class="gzsh-fan">' + backHtml(cur.back, 'f1') + backHtml(cur.back, 'f2') + backHtml(cur.back, 'f3') + '</div>' +
        '<div class="gzsh-me"><span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(cur.frame) + '</span><span class="gzsh-nm' + (vipOn() ? ' is-vip' : '') + '">' + myName() + '</span></div></div>';
    }
    function tileHtml(cat, [id, nm, p]) {
      const own = d.own[cat].includes(id) || (id === 'vip' && vipOn()), use = d.use[cat] === id, sel = (pick || d.use[tab]) === id;
      const pv = cat === 'back' ? backHtml(id, 'tile') : cat === 'felt' ? '<i class="gzsh-felt" style="' + feltCss(id) + '"></i>' : '<i class="gzsh-fav"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(id) + '</i>';
      const tag = use ? '<span class="gzsh-tag is-use">使用中</span>' : own ? '<span class="gzsh-tag">已拥有</span>' : p < 0 ? '<span class="gzsh-tag is-vip">' + CROWN + '会员</span>' : priceHtml(p);
      return '<button type="button" class="gzsh-tile' + (sel ? ' is-sel' : '') + '" data-id="' + id + '">' + pv + '<span class="gzsh-tn">' + nm + '</span>' + tag + '</button>';
    }
    function actHtml() {
      const id = pick || d.use[tab], it = CAT[tab].find((x) => x[0] === id);
      if (!it) return '';
      const own = d.own[tab].includes(id) || (id === 'vip' && vipOn());
      if (d.use[tab] === id) return '<button type="button" class="gzsh-act is-dim" disabled>使用中</button>';
      if (own) return '<button type="button" class="gzsh-act" data-act="use">使用</button>';
      if (it[2] < 0) return '<button type="button" class="gzsh-act is-dim" disabled>开通会员后可用</button>';
      if (bal() < it[2]) return '<button type="button" class="gzsh-act is-dim" disabled>还差' + priceHtml(it[2] - bal()) + '</button>';
      return '<button type="button" class="gzsh-act is-buy" data-act="buy">购买' + priceHtml(it[2]) + '</button>';
    }
    function vipHtml() {
      const on = vipOn(), left = on ? Math.ceil((d.vip - Date.now()) / 864e5) : 0;
      const perk = (ic, a, b) => '<li><span class="gzsh-pic">' + ic + '</span><b>' + a + '</b><small>' + b + '</small></li>';
      return '<section class="gzmp-card gzsh-vipc' + (on ? ' is-on' : '') + '"><div class="gzsh-vh"><span class="gzsh-crown">' + CROWN + '</span><b>松露会员</b><small>' + (on ? '还剩 ' + left + ' 天' : '30 天') + '</small></div>' +
        '<ul class="gzsh-perks">' + perk(PERK_IC.ctr, '记牌器', '每天 10 局免费') + perk(PERK_IC.x2, '加倍卡', '每天 1 张') + perk(PERK_IC.mk, '补签', '不限次') + perk(PERK_IC.gold, '金色名字', '会员头像框') + '</ul>' +
        (on ? '<button type="button" class="gzsh-act is-dim" disabled>已开通</button>' : bal() < 30000 ? '<button type="button" class="gzsh-act is-dim" disabled>开通' + priceHtml(30000) + '</button>' : '<button type="button" class="gzsh-act is-gold" data-act="vip">开通' + priceHtml(30000) + '</button>') + '</section>';
    }
    function paintShop() {
      if (!shop) return;
      const body = shop.querySelector('.gzsh-in'), y = shop.querySelector('.gzmp-body').scrollTop;
      body.innerHTML = vipHtml() + '<section class="gzmp-card gzsh-looks">' + stageHtml() +
        '<div class="gzsh-tabrow"><span class="gzmp-tktabs gzsh-tabs" role="tablist">' + Object.keys(TAB_NAME).map((k) => '<button type="button" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + TAB_NAME[k] + '</button>').join('') + '</span></div>' +
        '<div class="gzsh-grid gzsh-g-' + tab + '">' + CAT[tab].map((it) => tileHtml(tab, it)).join('') + '</div>' + actHtml() + '</section>';
      shop.querySelector('.gzsh-bal b').textContent = fmt(bal());
      shop.querySelector('.gzmp-body').scrollTop = y;
    }
    function confirmBuy(title, p, ok) {
      const m = document.createElement('div'); m.className = 'gzsh-cf';
      m.innerHTML = '<div class="gzsh-cfb"><p class="gzsh-cft">' + title + '</p><p class="gzsh-cfp">' + priceHtml(p) + '</p><div class="gzsh-cfk"><button type="button" data-k="no">再想想</button><button type="button" data-k="yes" class="is-p">购买</button></div></div>';
      m.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (e.target === m || (k && k.dataset.k === 'no')) m.remove(); else if (k) { m.remove(); ok(); } });
      shop.appendChild(m);
    }
    function openShop() {
      if (!Object.keys(backImg).length) grabBacks();
      if (shop) shop.remove();
      pick = null;
      shop = document.createElement('div');
      shop.className = 'gzmp is-b is-pol gzsh-shop';
      shop.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-act="close" aria-label="返回">' + BACK_SVG + '</button><h2>商店</h2><span class="gzsh-bal">' + coin() + '<b></b></span></div><div class="gzmp-body"><div class="gzmp-in gzsh-in"></div></div>';
      document.body.appendChild(shop);
      shop.addEventListener('click', (e) => {
        const a = e.target.closest('[data-act]'), t = e.target.closest('[data-tab]'), tl = e.target.closest('.gzsh-tile');
        if (t) { tab = t.dataset.tab; pick = null; paintShop(); return; }
        if (tl) { pick = tl.dataset.id; paintShop(); return; }
        if (!a) return;
        if (a.dataset.act === 'close') { shop.classList.remove('is-on'); setTimeout(() => { if (shop) { shop.remove(); shop = null; } }, 320); return; }
        if (a.dataset.act === 'use') { d.use[tab] = pick || d.use[tab]; pick = null; save(d); applyLooks(); paintShop(); return; }
        if (a.dataset.act === 'buy') { const id = pick, it = CAT[tab].find((x) => x[0] === id); confirmBuy(TAB_NAME[tab] + '「' + it[1] + '」', it[2], () => { d.own[tab].push(id); d.use[tab] = id; d.delta = (d.delta || 0) - it[2]; pick = null; save(d); applyLooks(); paintShop(); }); return; }
        if (a.dataset.act === 'vip') { confirmBuy('松露会员 30 天', 30000, () => { d.vip = Date.now() + 30 * 864e5; d.delta = (d.delta || 0) - 30000; save(d); applyLooks(); paintShop(); }); }
      });
      paintShop();
      requestAnimationFrame(() => requestAnimationFrame(() => shop.classList.add('is-on')));
    }

    // 预览重置：?gzshop=b&gzshopreset=1
    if (/[?&]gzshopreset=1/.test(location.search)) { localStorage.removeItem(KEY); location.replace(location.href.replace(/[?&]gzshopreset=1/, '')); }
    root.__gzShop = { openShop, d, save, applyLooks, match: api.match };
  }

  root.GongzhuShopPv = { create };
})(window);
