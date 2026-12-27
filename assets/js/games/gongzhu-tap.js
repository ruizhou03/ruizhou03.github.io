/* 拱猪 · 点按（2026-12-25 用户报「有些时候点一些按钮没反应」；默认开，?gztap=0 回旧）
 * ① 按下去看得出来：12-24 把手机自带的灰框去掉以后，没写 :active 的键（返回、标签、菜单里的行、顶栏圆钮、头像、手牌……一半左右）
 *    按下去什么都不变，像没点上。这里在按下的那一刻给它挂 gz-pr（样子见 gongzhu.css「按下去」），至少留 0.12 秒，点得再快也看得见。
 *    自己写了 :active 的键不动。以后新加的键不用管这件事。
 * ② 漏掉的那一下补上：苹果上手指按下到抬起之间，要是被按的东西刚好重画 / 挪开了，浏览器会把整下点按丢掉，不发 click。
 *    抬手后等一小会儿，没等到 click 就替它点一下——只点当初按的那一个（重画过就找同一个键的新节点），找不到、点不动、被别的东西盖住就算了，
 *    绝不点别的。拖动、滚动、长按、多指都不算点按。
 * ③ 连点的第二下只认原来那颗键（2026-12-26 排查）：点一下就弹窗 / 换页的键，手快连点两下，第二下会落在刚出来的东西上——
 *    「购买」的确认窗一闪就没、「‹」一下退两层、「商店」点进了流水页、「单机」直接开局付了门票。
 *    原来那颗键已经不在手指底下了，紧跟着落在同一个地方的点按就收掉；键还在原地的（开关、加减、出牌）照样每下都算。以后新加的键不用管这件事。
 * ④ 电脑键盘（2026-12-26 排查）：点开弹窗以后，焦点还停在底下那颗键上，再按回车 / 空格就又开一张，叠上好几层要一张张关。
 *    键已经被别的东西整个盖住了，回车 / 空格就不算；按 Tab 也不会走到底下那层去。以后新加的整页 / 弹窗不用管这件事。
 * ⑤ 电脑上按 Esc（2026-12-26 刁钻测试第九轮）：最上面是张弹窗（.gzmp-mask）时，等于点弹窗外面的空白。以前「签到成功」、宝箱、兑换到账、新手礼盒这些按了没反应，
 *    救济粮那张更怪：底下的开局单先关了，它自己留在主页面上。看广告的小窗不算（关掉就当看完了）。以后新加的弹窗，只要点空白能关，就不用管这件事。
 * ⑥ 电脑键盘按完一颗键，那一块重画、键换成了新的（商店挑外观、开局单选难度、流水换分类）：焦点跟到新的那颗上（2026-12-26 刁钻测试第十二轮）。
 *    以前焦点就没了，再按 Tab 又从页首走起，在商店里每挑一样都要重走十几下。以后新加的页面不用管这件事。
 * ⑦ 整页正滑进来的三分之一秒，两颗键前后脚点（2026-12-26 刁钻测试第十五轮）：点了「签到」紧跟着点菜单，菜单垫在签到页底下，签完返回时冒出来、还写着没签到；
 *    紧跟着点「任务」，页面已经滑到手指底下，点着的是它的余额，流水又盖上来。页面站稳以前，主页面上的键和这一页上的键都不接。以后新加的整页（.gzmp）不用管这件事。 */
(function () {
  'use strict';
  if (/[?&]gztap=0/.test(location.search) || window.GZ_TAPFIX) return;
  // saved：这次打开页面补了几下（排查用）；taken()：这一下游戏自己接手了（手牌），不补点；lit 不给就也不变灰
  window.GZ_TAPFIX = { saved: 0, taken(lit) { if (cur) cur.mine = true; if (!lit) unlight(); } };

  const MOVE = 10, LONG = 700, WAIT = 90, SHOW = 120, GHOST = 600;
  const KEYS = 'button, [role="button"], [role="tab"], a[href], summary, .gz-hand .gz-card, .can-social .gz-seat .gz-avatar';
  const TYPING = 'input, textarea, select, label, [contenteditable="true"]';
  const DEAD = ':disabled, [aria-disabled="true"]:not(.gz-card), .is-lobby .gz-round-info';   // 不能出的手牌点了会抖一下，也算能点；等人页左上角的房号只是字
  const now = () => performance.now();
  const keyOf = (t) => {
    if (!t || !t.closest || t.closest(TYPING)) return null;
    const k = t.closest(KEYS);
    return k && !k.matches(DEAD) ? k : null;
  };

  /* ───── ① 按下去 ───── */
  // 样式表里自己写过 :active 的那些键：把「:active 之前那一截」收起来，按下时比一比。只挪一两个像素的不算（看不出来）
  const seen = new WeakSet();
  let own = [];
  function readSheets() {
    for (const sh of document.styleSheets) {
      if (seen.has(sh)) continue;
      let rules;
      try { rules = sh.cssRules; } catch (_) { seen.add(sh); continue; }
      if (!rules || !rules.length) continue;
      seen.add(sh);
      walk(rules);
    }
  }
  function walk(rules) {
    for (const r of rules) {
      if (r.selectorText) {
        if (r.selectorText.includes(':active') && !faint(r.style)) split(r.selectorText).forEach(add);
      } else if (r.cssRules && !(r.media && !matchMedia(r.media.mediaText).matches)) walk(r.cssRules);
    }
  }
  const faint = (st) => st.length === 1 && st[0] === 'transform' && /^translateY\([12]px\)$/.test(st.transform);
  function split(sel) {   // 按最外层的逗号分开（:is(a, b) 里的逗号不算）
    const out = [];
    let d = 0, s = '';
    for (const c of sel) {
      if (c === '(') d++; else if (c === ')') d--;
      if (c === ',' && !d) { out.push(s); s = ''; } else s += c;
    }
    out.push(s);
    return out;
  }
  function add(sel) {
    const i = sel.indexOf(':active');
    if (i < 0 || /:not\([^)]*$/.test(sel.slice(0, i))) return;
    const rest = sel.slice(i + 7).split(/[\s>+~]/)[0];   // 写在 :active 后面、还是同一个元素的条件（:active:not(:disabled) 这种）
    const s = (sel.slice(0, i) + (rest.startsWith('::') ? '' : rest)).trim();
    try { document.querySelector(s); own.push(s); } catch (_) { /* 拆不开的写法：当它没写 */ }
  }
  const hasOwn = (k) => own.some((s) => k.matches(s));
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 400));
  addEventListener('load', () => idle(readSheets));

  let lit = null, litAt = 0, litT = 0, offT = 0;
  function light(k) {
    unlight();
    readSheets();
    if (hasOwn(k)) return;
    k.classList.add('gz-pr');
    lit = k; litAt = now();
  }
  function unlight() {
    clearTimeout(litT); clearTimeout(offT);
    if (lit) lit.classList.remove('gz-pr');
    lit = null;
  }
  function release() { if (lit) { clearTimeout(offT); offT = setTimeout(unlight, Math.max(0, SHOW - (now() - litAt))); } }
  const scrolls = (k) => {   // 在能上下滚的列表里：等一小会儿再变，不然每次滚动都闪一下
    for (let p = k.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return true;
    return false;
  };

  /* ───── ② 漏掉的那一下 ───── */
  let cur = null, clickAt = -1e9, scrollAt = -1e9, ghost = null;
  addEventListener('scroll', () => { scrollAt = now(); if (cur) { cur.off = true; unlight(); } }, { capture: true, passive: true });
  addEventListener('click', (e) => {
    if (e.detail && (twice(e) || sliding(e.target))) { e.preventDefault(); e.stopImmediatePropagation(); if (e.isTrusted) clickAt = now(); return; }   // detail = 0：键盘、脚本点的，不管（键盘的看下一行）
    if (!e.detail && e.isTrusted && now() - heldAt < 80) { e.preventDefault(); e.stopImmediatePropagation(); return; }   // 按住回车不放：见 ④
    if (!e.detail && e.isTrusted && now() - typedAt < 80 && buried(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!e.isTrusted) return;
    clickAt = now();
    // 已经替它点过了，浏览器的那一下才慢吞吞地到：同一个地方的就收掉，免得一下算两下
    if (ghost && now() < ghost.until && Math.hypot(e.clientX - ghost.x, e.clientY - ghost.y) < 30) { ghost = null; e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  addEventListener('touchstart', (e) => {
    cur = ghost = null;
    if (e.touches.length !== 1) { unlight(); return; }
    const t = e.touches[0], raw = e.target, key = keyOf(raw);
    if (!key) return;
    const c = cur = { at: now(), x: t.clientX, y: t.clientY, raw, key, home: key.parentElement, twin: twinSel(key), text: key.textContent, off: now() - scrollAt < 120, start: e };
    if (scrolls(key)) litT = setTimeout(() => { if (cur === c && !c.off) light(key); }, 60); else light(key);
    // 挂在被按的东西自己身上：它要是半路被换掉，抬手的消息只发给它，window 收不到
    const move = (ev) => { const m = ev.touches[0]; if (m && Math.hypot(m.clientX - c.x, m.clientY - c.y) > MOVE) { c.off = true; if (cur === c) unlight(); } };
    const done = () => { raw.removeEventListener('touchmove', move); raw.removeEventListener('touchend', end); raw.removeEventListener('touchcancel', cancel); };
    const cancel = () => { done(); c.off = true; if (cur === c) unlight(); };
    const end = (ev) => {
      done();
      if (cur === c) { if (!c.off && !lit && !c.mine) { clearTimeout(litT); light(key); } release(); }
      if (c.off || c.mine || now() - c.at > LONG) return;
      setTimeout(() => { if (cur === c && !c.off && clickAt < c.at && !ev.defaultPrevented && !c.start.defaultPrevented) rescue(c); }, WAIT);
    };
    raw.addEventListener('touchmove', move, { passive: true });
    raw.addEventListener('touchend', end);
    raw.addEventListener('touchcancel', cancel);
  }, { capture: true, passive: true });
  // 鼠标（电脑）：只管按下去的样子，不补点
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; const k = keyOf(e.target); if (k) light(k); }, true);
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') release(); }, true);
  addEventListener('blur', unlight);

  /* ───── ③ 连点的第二下 ───── */
  const AGAIN = 450, MOST = 1200;   // 隔这么久以内算连点；一直狂点最多收这么久，免得怎么点都没反应
  const HAND = '.gz-hand';   // 手牌有自己的一套：出掉一张，后面的牌补上来，接着点是真要点
  let last = null;
  function twice(e) {
    const n = now(), t = e.timeStamp > 0 && Math.abs(n - e.timeStamp) < 5000 ? e.timeStamp : n, raw = e.target, l = last;   // 按手指点下的时刻算：慢手机上换页要卡一下，第二下轮到时早过了 0.45 秒
    if (!raw.closest || raw.closest(HAND)) { last = null; return false; }
    if (l && t - l.at < AGAIN && t - l.first < MOST && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 30 && !still(l)) { l.at = t; return true; }
    const key = raw.closest(KEYS), up = [];
    for (let p = (key || raw).parentElement; p; p = p.parentElement) up.push(p);
    last = { at: t, first: t, x: e.clientX, y: e.clientY, key: key || raw, up, isKey: !!key, twin: key ? twinSel(key) : '', text: key ? key.textContent : '' };
    return false;
  }
  function still(l) {   // 刚点的那个还在手指底下吗（原地重画过的，认同一个容器里的同一个键）
    const h = document.elementFromPoint(l.x, l.y);
    if (!h || l.key.contains(h)) return true;
    const k = h.closest(KEYS);
    if (!l.isKey) return !k;   // 点的是空白处：底下露出来一颗键才算换了
    if (l.key.isConnected || !k) return false;
    const box = l.up.find((p) => p.isConnected);
    return !!box && box !== document.body && box.contains(k) && k.matches(l.twin) && k.textContent === l.text;
  }

  /* ───── ⑦ 整页还没站稳 ───── */
  function sliding(t) {   // 整页都是铺满的，站稳以后手指点不到主页面，不会误拦
    if (!t.closest) return false;
    const at = (x) => x.getBoundingClientRect().left, p = t.closest('.gzmp.is-on');
    if (p) return Math.abs(at(p)) > 1;
    // 头一次打开那一页要多准备一会儿：第二下来的时候它还停在屏幕右边外面、没开始滑（is-on 没挂上），也算
    return !!t.closest('#gzCover') && [...document.querySelectorAll('.gzmp')].some((x) => x.getClientRects().length && (x.classList.contains('is-on') || at(x) >= innerWidth - 1));
  }

  /* ───── ④ 键盘按到了盖在底下的键 ───── */
  let typedAt = -1e9;
  /* 按住回车不放，浏览器一秒点二三十下（2026-12-27 刁钻测试第三十轮）：开了菜单接着点开改名窗，一路点下去。只认按下的头一下 */
  let heldAt = -1e9;
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) heldAt = now(); }, true);
  const typed = (e) => { if (e.key === 'Enter' || e.key === ' ') { typedAt = now(); if (e.type === (e.key === ' ' ? 'keyup' : 'keydown') && !e.repeat) follow(e.target); } };   // 回车是按下就算点，空格是抬起才算
  addEventListener('keydown', typed, true);
  addEventListener('keyup', typed, true);
  function buried(raw) {
    const k = raw.closest && !raw.closest(HAND) && raw.closest(KEYS), r = k && k.getBoundingClientRect();
    if (!r || !r.width || !r.height) return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const at = [[x, y], [r.left + 6, y], [r.right - 6, y], [x, r.top + 4], [x, r.bottom - 4]].filter(([a, b]) => a >= 0 && b >= 0 && a < innerWidth && b < innerHeight);
    return !!at.length && at.every(([a, b]) => { const h = document.elementFromPoint(a, b); return !!h && !k.contains(h); });   // 滚到屏幕外的不算盖住
  }

  // Tab 也一样：整页 / 菜单 / 弹窗盖着的时候，焦点会一颗颗走过底下那层看不见的键（2026-12-26 排查）。盖住的直接跳过，走到头就绕回上面这层的第一颗
  const STOPS = 'a[href], button, input, textarea, select, summary, [tabindex]';
  function covered(k) {
    // 滚到屏幕外的键：看装着它、还露在屏幕上的那一块有没有被盖住
    for (let el = k; el && el !== document.body; el = el.parentElement) {
      const r = el.getBoundingClientRect(), l = Math.max(r.left, 0), t = Math.max(r.top, 0), R = Math.min(r.right, innerWidth), B = Math.min(r.bottom, innerHeight);
      if (R - l < 2 || B - t < 2) continue;
      const x = (l + R) / 2, y = (t + B) / 2;
      return ![[x, y], [l + 6, y], [R - 6, y], [x, t + 4], [x, B - 4]].some(([a, b]) => { const h = document.elementFromPoint(a, b); return !!h && (el.contains(h) || h.contains(el)); });
    }
    return false;
  }
  function tabOn(back, stay) {   // stay：焦点已经落好了，只在落错地方时才挪
    const all = [...document.querySelectorAll(STOPS)].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && getComputedStyle(x).visibility === 'visible');
    if (back) all.reverse();
    const i = all.indexOf(document.activeElement);
    if (stay && (i < 0 || !covered(all[i]))) return false;
    if (i >= 0 && i + 1 < all.length && !covered(all[i + 1])) return false;   // 本来就会走到对的地方：交给浏览器
    if (i < 0 || i + 1 >= all.length) { if (!all.some(covered)) return false; }   // 什么都没盖着：照常走出网页
    const to = all.slice(i + 1).concat(all.slice(0, i + 1)).find((x) => !covered(x));
    if (!to) return false;
    to.focus();
    return true;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey && tabOn(e.shiftKey)) e.preventDefault(); });
  addEventListener('keyup', (e) => { if (e.key === 'Tab') tabOn(e.shiftKey, true); });   // 从地址栏那边按进网页来的，按下那一下网页收不到

  /* ───── ⑤ Esc 收最上面那张弹窗 ───── */
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing) return;
    const h = document.elementFromPoint(innerWidth / 2, innerHeight / 2), m = h && h.closest('.gzmp-mask');
    if (!m || m.matches('.gzad') || h.closest('.gz-notice')) return;
    e.preventDefault(); e.stopImmediatePropagation();   // 底下那层别跟着收
    if (!e.repeat && !m.matches('.is-busy')) m.click();
  }, true);

  /* ───── ⑥ 按完那颗键被重画掉了，焦点跟到新的那颗 ───── */
  function follow(k) {
    if (!k.matches || !k.matches('button, [role="button"], [role="tab"], a[href]')) return;
    const sel = twinSel(k), text = k.textContent, sure = /[#[]/.test(sel), up = [];   // sure：认得准（有 id 或 data-*），字变了也算；不然还要字一样
    for (let n = k.parentElement; n && n !== document.body; n = n.parentElement) up.push(n);
    const look = () => {
      if (k.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
      const home = up.find((n) => n.isConnected);   // 整页都关了就算了
      let same = home ? [...home.querySelectorAll(sel)].filter((x) => !x.disabled && x.getClientRects().length) : [];
      if (!sure || same.length > 1) same = same.filter((x) => x.textContent === text);
      if (same.length === 1 && !covered(same[0])) same[0].focus({ preventScroll: true });
    };
    setTimeout(look, 0); setTimeout(look, 350);   // 有的先演一小段才重画
  }

  // 重画以后怎么认出「同一个键」：有 id 认 id，不然认标签 + 全部 data-*
  function twinSel(k) {
    if (k.id) return '#' + CSS.escape(k.id);
    const d = [...k.attributes].filter((a) => a.name.startsWith('data-') && a.value.length < 80);
    return k.tagName.toLowerCase() + (d.length ? d.map((a) => '[' + a.name + '="' + CSS.escape(a.value) + '"]').join('') : k.classList[0] ? '.' + CSS.escape(k.classList[0]) : '');
  }
  function rescue(c) {
    let k = c.key;
    if (!k.isConnected) {
      let same;
      try { same = [...(c.home && c.home.isConnected ? c.home : document).querySelectorAll(c.twin)].filter((x) => x.textContent === c.text && x.getClientRects().length); } catch (_) { return; }
      if (same.length !== 1) return;
      k = same[0];
    }
    if (k.matches(DEAD)) return;
    const r = k.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // 现在还点得着它吗（手指底下、或它自己身上随便一处露着的地方）：被弹窗盖住了就不点
    const open = [[c.x, c.y], [r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2]].some(([x, y]) => { const h = document.elementFromPoint(x, y); return h && k.contains(h); });
    if (!open) return;
    ghost = { until: now() + GHOST, x: c.x, y: c.y };
    window.GZ_TAPFIX.saved++;
    (c.raw.isConnected && k.contains(c.raw) ? c.raw : k).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX: c.x, clientY: c.y }));
  }
})();
