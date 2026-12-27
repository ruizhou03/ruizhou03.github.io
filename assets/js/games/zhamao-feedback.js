/* 百变小咪 · 「这步不对」反馈（window.ZhamaoFeedback，2026-11-19 用户挑定「甲：顶栏按钮 + 底部横条」）
 * 单机局：顶栏一颗皱眉猫按钮（手机竖屏顶栏挤，收进右上角菜单）。点开 = 像暂停一样停住，底下滑出最近 8 步机器猫的动作
 * （取自本局日志 game.hl.acts，精确到第几步），点一步、可选个理由、发送；关掉接着打。
 * 反馈记进日志 game.hl.fb（[第几步, 理由, 开局后毫秒]），当场先发一份「打到一半」的快照（防这局没打完就丢了），打完整局再随日志发一次。
 * 联机（2026-11-20 起）：不暂停；动作取自服务器发下来的事件流，发事件序号给服务器（action=fb），由它对应到第几步、随整局日志存。教程局不出现。 */
(function (root) {
  'use strict';
  const R = root.ZhamaoRules;
  const T = R && R.T ? R.T : (k, s) => s;
  const TB = () => root.ZhamaoTable || {};
  const gameOf = () => (TB().game ? TB().game() : null);
  const NARROW = root.matchMedia ? root.matchMedia('(max-width: 520px)') : { matches: false };
  const MAX = 8;
  const REASONS = [['swap', '乱换乱给'], ['boom', '明知有炸还摸'], ['insert', '炸弹塞错'], ['other', '其他']];
  const CSS = `
.zmfb-tool[hidden]{display:none}
.zmfb-mask{position:fixed;inset:0;z-index:var(--zmz-page,200);background:rgba(29,27,24,.28);display:flex;align-items:flex-end;justify-content:center}
.zmfb-sheet{background:var(--zm-paper,#f3eee3);border:1px solid var(--zm-ink,#1d1b18);border-bottom:0;border-radius:18px 18px 0 0;width:min(760px,100%);box-sizing:border-box;padding:14px 14px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -6px 24px rgba(0,0,0,.12)}
.zmfb-head{display:flex;align-items:center;gap:10px;margin-bottom:10px;font:600 16px/1.2 "Noto Serif SC",serif;color:var(--zm-ink,#1d1b18)}
.zmfb-paused{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--zm-wash,#ebe5d8);color:var(--zm-ink-mute,#6a6358)}
.zmfb-x{margin-left:auto;width:32px;height:32px;border-radius:50%;border:1px solid var(--zm-ink-faint,#aaa294);background:none;cursor:pointer;color:var(--zm-ink-mute,#6a6358);display:inline-flex;align-items:center;justify-content:center;padding:0}
.zmfb-x svg{width:14px;height:14px;stroke:currentColor;stroke-width:1.8;fill:none;stroke-linecap:round}
.zmfb-strip{display:flex;gap:10px;overflow-x:auto;padding:8px 2px 8px 8px;scroll-snap-type:x mandatory;scrollbar-width:none}
.zmfb-strip::-webkit-scrollbar{display:none}
.zmfb-mv{--u:30px;flex:0 0 auto;scroll-snap-align:end;display:flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid var(--zm-wash,#ebe5d8);border-radius:14px;background:var(--zm-card,#fffdf8);cursor:pointer;position:relative;color:inherit;font:inherit}
.zmfb-mv.is-on{border-color:var(--zm-seal,#b4392c);box-shadow:0 0 0 2px rgba(180,57,44,.25)}
.zmfb-mv.is-done{cursor:default;opacity:.5}
.zmfb-mv.is-done .zmfb-n{background:var(--zm-seal,#b4392c)}
.zmfb-mv.is-done .zmfb-n svg{width:11px;height:11px;stroke:currentColor;stroke-width:2.6;fill:none;stroke-linecap:round;stroke-linejoin:round;vertical-align:-1.5px}
.zmfb-av{width:34px;height:34px;border-radius:50%;overflow:hidden;flex:0 0 auto;display:flex;align-items:center;justify-content:center;background:var(--zm-wash,#ebe5d8);font-size:13px}
.zmfb-av svg{width:100%;height:100%}
.zmfb-av.is-sm{width:26px;height:26px}
.zmfb-mv .zm-card{width:var(--u);height:calc(var(--u)*1.4);font-size:7px;flex:0 0 auto;margin:0;pointer-events:none}
.zmfb-mv .zm-card .zm-nm{display:none}
.zmfb-cards{display:flex;gap:2px}
.zmfb-arrow{color:var(--zm-ink-faint,#aaa294);font-size:14px}
.zmfb-pos{font:600 12px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:var(--zm-seal,#b4392c);background:#fbeee9;border-radius:8px;padding:3px 6px}
.zmfb-n{position:absolute;top:-7px;left:-7px;min-width:18px;height:18px;border-radius:9px;background:var(--zm-ink,#1d1b18);color:var(--zm-paper,#f3eee3);font:600 10px/18px ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;text-align:center}
.zmfb-why{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;opacity:.35;pointer-events:none;transition:opacity .15s}
.zmfb-why.is-ready{opacity:1;pointer-events:auto}
.zmfb-why button{border:1px solid var(--zm-ink,#1d1b18);background:var(--zm-paper,#f3eee3);border-radius:999px;padding:7px 12px;font:14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer;color:var(--zm-ink,#1d1b18)}
.zmfb-why button.is-on{background:var(--zm-ink,#1d1b18);color:var(--zm-paper,#f3eee3)}
.zmfb-mask.is-sent .zmfb-why button{pointer-events:none}
.zmfb-why .zmw-fbrw{margin-left:auto}
.zmfb-why .zmw-fbrw+.zmfb-send{margin-left:0}
.zmfb-why .zmfb-send{margin-left:auto;background:var(--zm-seal,#b4392c);color:var(--zm-seal-ink,#fbf6ec);border-color:var(--zm-seal,#b4392c);min-width:64px}
.zmfb-why .zmfb-send.is-fail{box-shadow:0 0 0 5px rgba(180,57,44,.16)}
.zmfb-why .zmfb-send svg{width:16px;height:16px;stroke:currentColor;stroke-width:2.2;fill:none;stroke-linecap:round;stroke-linejoin:round;vertical-align:-3px}
`;
  const FACE = (window.ZMIC && window.ZMIC.p.feedback) || '';   // 反馈猫脸：图标表 zhamao-icons.js（菜单、牌桌同一张）
  const PAUSE = '<svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx="1" fill="currentColor"/><rect x="7.4" y="1.5" width="2.6" height="9" rx="1" fill="currentColor"/></svg>';
  const X = '<svg viewBox="5 5 14 14" aria-hidden="true">' + ((window.ZMIC && window.ZMIC.p.close) || '') + '</svg>';   // 取景框收到叉的大小，线宽照旧
  const TICK = '<svg viewBox="4 4 16 16" aria-hidden="true">' + ((window.ZMIC && window.ZMIC.p.check) || '') + '</svg>';
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  let ONLINE = null;   // 打开时如果是联机局：{ log, me, loc }（事件里的座位是服务器座位，loc 换成网页上的位置）
  function avatar(seat, sm) {
    const g = gameOf(), n = g ? g.state.n : 1, disp = ONLINE ? ONLINE.loc(seat) : ((seat - ((g && g.pov) || 0)) % n + n) % n;
    const el = document.querySelector(disp === 0 ? '.zm-seat-me .zm-av-face' : '.zm-seat[data-seat="' + disp + '"] .zm-av-face');
    return '<span class="zmfb-av' + (sm ? ' is-sm' : '') + '">' + (el ? el.innerHTML : '') + '</span>';
  }
  const card = (k) => (TB().cardHtml ? TB().cardHtml(k) : '');
  const back = () => (TB().backHtml ? TB().backHtml() : '');
  /* 2026-12-05 用户：对局中反馈页不许露出牌桌上看不到的东西（改命排的三张、炸弹塞第几张、机器猫之间给了哪张）。
   * seen = 这一步的暗信息我本来就知道：联机由服务器按 priv 去敏过（没给的字段本来就不在）；单机看 game.fbSeen（落子时按 priv 记，见 zhamao.js fbMarkSeen）；
   * 我已经出局（观战）就不涉及公平，全给看 */
  function moveHtml(a, i, num, seen, done) {
    const seat = a[0], d = a[2];
    let mid = '';
    if (d.type === 'play') mid = '<span class="zmfb-cards">' + d.cards.map(card).join('') + '</span>' + (d.target >= 0 ? '<span class="zmfb-arrow">→</span>' + avatar(d.target, true) : '');
    else if (d.type === 'insert') mid = '<span class="zmfb-cards">' + card(R.BOOM) + '</span>' + (seen || d.rand ? '<span class="zmfb-pos">' + (d.rand || d.pos == null ? '?' : '#' + (d.pos + 1)) + '</span>' : '');
    else if (d.type === 'pick' && d.card != null) mid = '<span class="zmfb-cards">' + card(d.card) + '</span>';   // 五猫从弃牌堆捡：弃牌堆人人看得见
    else if (d.type === 'give' && d.card != null && seen) mid = '<span class="zmfb-cards">' + card(d.card) + '</span>';
    else if (d.type === 'alter') mid = '<span class="zmfb-cards">' + (seen && d.order && d.order.length ? d.order.map(card).join('') : card(R.ALTER)) + '</span>';
    else if (d.type === 'nope') mid = '<span class="zmfb-cards">' + card(R.NOPE) + '</span>';
    else if (d.type === 'rescue') mid = '<span class="zmfb-cards">' + card(R.DEFUSE) + '</span>';
    else mid = '<span class="zmfb-cards">' + back() + '</span>';   // 摸牌 / 偷牌（看不到是哪张）
    return '<button type="button" class="zmfb-mv' + (done ? ' is-done" disabled' : '"') + ' data-i="' + i + '"><span class="zmfb-n">' + (done ? TICK : num) + '</span>' + avatar(seat) + mid + '</button>';
  }
  // 最近几步机器猫自己做的（真人 / 反应窗收口不算）
  function recent(max) {
    const g = gameOf();
    if (!g || !g.hl) return [];
    const h = g.hl, out = [];
    for (let i = h.acts.length - 1; i >= 0 && out.length < max; i--) {
      const a = h.acts[i];
      if (a[0] < 0 || h.human.indexOf(a[0]) >= 0 || a[2].type === 'pass') continue;
      // 组队「救不救」：只有手里有逗猫棒的队友才会被问，不肯救又不出任何事件——列出来就等于告诉人「它手里有逗猫棒」（2026-12-05）。救下了桌上人人看见，照列
      if (a[2].type === 'rescue' && !a[2].yes && !seenOf(false, i)) continue;
      out.push([a, i]);
    }
    return out.reverse();
  }
  // 联机：从服务器发下来的事件流里挑机器猫（含托管）做的动作，一步取它的第一条事件；序号 n 发给服务器去对应第几步
  const ON_TYPES = { play: 1, draw: 1, insert: 1, nope: 1, give: 1, pick: 1, steal: 1, alter: 1 };
  function recentOnline(max) {
    const O = TB().online && TB().online();
    if (!O) return [];
    const firsts = new Map();
    for (const e of O.log) if (e && e.act != null && !firsts.has(e.act)) firsts.set(e.act, e);
    const out = [];
    for (const e of firsts.values()) {
      if (!e.bot || !(e.who >= 0) || e.who === O.me || !ON_TYPES[e.t]) continue;
      const d = e.t === 'play' ? { type: 'play', cards: e.cards || [], target: e.target } : e.t === 'insert' ? { type: 'insert', pos: e.pos, rand: e.pos == null } : { type: e.t, card: e.card };
      out.push([[e.who, 0, d], e.n]);
    }
    return out.slice(-max);
  }
  function seenOf(online, i) {
    if (online) return true;
    const g = gameOf();
    if (!g) return false;
    if (TB().meLive && !TB().meLive()) return true;
    return !!(g.fbSeen && g.fbSeen.has(i));
  }
  /* 标过的步（2026-12-27 刁钻测试第三十六轮）：同一步反复点「发送」，每次都给 +100、勋章也多数一步。
   * 发出去了的这一步打上勾、不能再点；正在发的也先占着（点了发送马上关掉、再打开）。
   * 单机记在 game.hl.fbOk，跟着存档走；联机记在内存里（房号 + 第几局 + 事件序号） */
  const taken = new Set();
  function markOf(online, i) {
    const st = online && TB().onlineSt ? TB().onlineSt() : null, h = online ? null : (gameOf() || {}).hl;
    return { h, i, key: online ? 'o' + ((st && st.code) || '') + '.' + ((st && st.game && st.game.matchNo) || 0) + '.' + i : ((h && h.id) || '') + '.' + i };
  }
  const isMarked = (m) => taken.has(m.key) || !!(m.h && m.h.fbOk && m.h.fbOk.indexOf(m.i) >= 0);
  function settle(m, ok) {
    if (!ok) { taken.delete(m.key); return; }
    if (m.h && !isMarked({ h: m.h, i: m.i, key: '' })) (m.h.fbOk = m.h.fbOk || []).push(m.i);
  }
  function available() {
    const g = gameOf();
    if (g && g.online) { const O = TB().online && TB().online(); return !!(O && !O.over && O.me >= 0); }
    return !!(g && g.hl && !g.tutorial && g.state && g.state.phase !== 'over' && TB().canPause && TB().canPause());
  }
  const inMenu = () => available();   // 2026-11-20 用户：顶栏只留三格，「反馈」一律在菜单里
  let btn = null, sheet = null;
  function sync() { if (btn) btn.hidden = true; }
  function close() {
    if (!sheet) return;
    sheet.remove(); sheet = null;
    document.removeEventListener('keydown', onKey, true);
    if (!ONLINE && TB().resume) TB().resume();   // 联机不暂停，也就不用接着
    ONLINE = null;
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }
  function open() {
    if (sheet || !available()) return;
    const g0 = gameOf(), online = !!(g0 && g0.online);
    ONLINE = online ? TB().online() : null;
    const items = online ? recentOnline(MAX) : recent(MAX);
    if (!items.length) { ONLINE = null; return; }   // 机器猫还没走过：没东西可挑
    if (!online && (!TB().hold || !TB().hold())) return;   // 单机：像暂停一样停住；联机别人还在打，不停
    const n = items.length;
    const mask = document.createElement('div');
    mask.className = 'zmfb-mask';
    mask.innerHTML = '<div class="zmfb-sheet" role="dialog" aria-modal="true" aria-label="' + esc(T('fb.title', '哪一步不对？')) + '"><div class="zmfb-head">' + esc(T('fb.title', '哪一步不对？')) +
      (online ? '' : '<span class="zmfb-paused" aria-hidden="true">' + PAUSE + '</span>') + '<button type="button" class="zmfb-x" aria-label="' + esc(T('ui.close', '关闭')) + '">' + X + '</button></div>' +
      '<div class="zmfb-strip">' + items.map(([a, i], k) => moveHtml(a, i, n - k, seenOf(online, i), isMarked(markOf(online, i)))).join('') + '</div>' +
      '<div class="zmfb-why">' + REASONS.map(([id, zh]) => '<button type="button" data-why="' + id + '">' + esc(T('fb.why.' + id, zh)) + '</button>').join('') +
      '<button type="button" class="zmfb-send" data-send>' + esc(T('fb.send', '发送')) + '</button></div></div>';
    document.body.appendChild(mask);
    sheet = mask;
    document.addEventListener('keydown', onKey, true);
    const st = mask.querySelector('.zmfb-strip'); st.scrollLeft = st.scrollWidth;
    if (window.ZhamaoMouseSlide) ZhamaoMouseSlide(mask, '.zmfb-strip');   // 电脑上普通鼠标也滑得动，不然只能选最近几步
    let pick = -1, why = null, sent = false;
    mask.addEventListener('click', (e) => {
      if (e.target === mask || e.target.closest('.zmfb-x')) { close(); return; }
      const mv = e.target.closest('.zmfb-mv'), w = e.target.closest('[data-why]');
      if (mv) { pick = +mv.dataset.i; mask.querySelectorAll('.zmfb-mv').forEach((x) => x.classList.toggle('is-on', x === mv)); mask.querySelector('.zmfb-why').classList.add('is-ready'); }
      if (w) { why = w.dataset.why; mask.querySelectorAll('[data-why]').forEach((x) => x.classList.toggle('is-on', x === w)); }
      const s = e.target.closest('[data-send]');
      if (s && pick >= 0 && !sent) {
        sent = true;
        const g = gameOf(), N = root.ZhamaoNetUI, me = mask, mk = markOf(online, pick);
        taken.add(mk.key);
        let p = null;
        if (online) { if (TB().sendFb) p = TB().sendFb(pick, why || 'other'); }
        else if (g && g.hl) {
          const L = g.hl.fb = g.hl.fb || [], row = [pick, why || 'other', Math.max(0, Date.now() - (g.hl.t0 || Date.now()))], at = L.findIndex((x) => x[0] === pick);
          if (at < 0) L.push(row); else L[at] = row;   // 没发出去、重试时不重复记（理由改了按新的）
          if (root.ZhamaoHlog && root.ZhamaoHlog.snapshot) p = root.ZhamaoHlog.snapshot(g);
        }
        /* 2026-12-01 用户：没发出去不能照样打勾。等服务器回音（最多 4 秒；超时按发出去算——单机这一步还会跟着整局日志再传一次）：
         * 发出去了 = 打勾 + 领鱼；没连上 = 发送键变红色「重试」、抖一下，页面不关，再点就重发 */
        s.classList.remove('is-fail');
        if (N) { N.style(); s.innerHTML = N.ICON.spin; }
        Promise.race([Promise.resolve(p).then((v) => v !== false, () => false), new Promise((r) => setTimeout(() => r(true), 4000))]).then((ok) => {
          settle(mk, ok);
          const W = root.ZhamaoWallet;
          // 还在转圈就把这页关了：发出去了一样给（以前直接不管，+100 和勋章的这一步都没了；2026-12-27 刁钻测试第三十六轮）
          if (sheet !== me) { if (ok && W) { if (W.fbAward) W.fbAward(null, null); else if (W.fb) W.fb(1); } return; }
          if (!ok && N) { sent = false; s.classList.add('is-fail'); s.innerHTML = N.ICON.retry; s.setAttribute('aria-label', '没发出去，再试一次'); N.shake(s); return; }
          s.innerHTML = TICK;
          // 小鱼干：每标一步 +100（2026-11-26 起，原 +50），每天最多 4 步。2026-11-26 用户：就在这页上先看到鱼游进左上角、数字加上去，再关页
          const done = W && W.fbAward ? W.fbAward(mask.querySelector('.zmfb-why'), s) : (W && W.fb && W.fb(1), null);
          if (done) { mask.classList.add('is-sent'); Promise.all([Promise.race([done, new Promise((r) => setTimeout(r, 4000))]), new Promise((r) => setTimeout(r, 450))]).then(() => { if (sheet === me) close(); }); }
          else setTimeout(close, 450);
        });
      }
    });
  }
  function mount() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const tools = document.querySelector('.zm-tools'), rules = document.getElementById('zmRulesBtn');
    if (tools) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'zm-tool zmfb-tool'; btn.id = 'zmFeedbackBtn'; btn.hidden = true;
      btn.setAttribute('aria-label', T('fb.btn', '这步不对'));
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + FACE + '</svg>';
      tools.insertBefore(btn, rules || null);
      btn.addEventListener('click', open);
    }
    if (NARROW.addEventListener) NARROW.addEventListener('change', sync);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  root.ZhamaoFeedback = { open, close, sync, inMenu, available, recent };
})(typeof window !== 'undefined' ? window : this);
