/* 拱猪 · 「反馈」（window.GongzhuFeedback，2026-12-27 用户：机器人打得特别愚蠢的一些步骤，要能反馈）
 * 牌局菜单里一条、复盘页右上角一颗，点开从底下滑上来一张：一轮一屏，左右翻（滑、点两边的箭头、方向键），
 * 点机器人那张牌（抬起来、描红），想说就再点一个理由，发送。真人的牌只摆着看，点不了；机器人明的牌单独一屏。
 * 发过的那张打上勾，这一次开着页面不能再发。发什么、发到哪在 gongzhu.js 的 fbSrc / sendFeedback。
 * open({ src: { tricks: [[[座, 牌] × 4] × 轮], exposed: [[牌, 座]], tiers: [档位 | null × 4], names, team, roundNo, old }, at, card, face, send, fail, wait }) */
(function (root) {
  'use strict';
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const WHY = { team: [['mate', '坑了队友'], ['foe', '便宜了对手'], ['hold', '该出不出']], solo: [['self', '自己找亏'], ['foe', '便宜了别人'], ['hold', '该出不出']] };
  const still = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const sent = new Set();   // 发过的：第几局 + 那一局的头两张牌 + 哪张（换一盘、换个房间都不会撞）
  let cur = null;

  function open(o) {
    if (cur) return;
    const { src } = o, ex = src.exposed, bot = (s) => !!src.tiers[s], sig = src.roundNo + '.' + [].concat(...src.tricks).slice(0, 2).map((p) => p[1]).join('.');
    const idOf = (k, c) => sig + '.' + k + c;
    // 一屏一样东西：机器人明的牌、每一轮
    const shown = ex.filter((e) => bot(e[1]));
    const pages = (shown.length ? [{ t: -1, k: 'ex', title: '明牌', cards: shown.map(([c, s]) => [s, c]) }] : []).concat(src.tricks.map((ps, t) => ({ t, k: 'play', title: '第 ' + (t + 1) + ' 轮', cards: ps })));
    const slot = (k) => ([s, c], i) => {
      const done = sent.has(idOf(k, c)), cls = 'gzfb-c' + (ex.some((e) => e[0] === c) ? ' is-exposed' : ''), name = s || !bot(0) ? esc(src.names[s]) : '你';
      const face = '<span class="gzfb-who"><i>' + o.face(s) + '</i><b>' + (s ? name : '你') + '</b></span>', cd = o.card(c, cls, false);
      return '<div class="gzfb-o' + (s ? '' : ' is-me') + '">' + face + (bot(s)
        ? '<button type="button" class="gzfb-p" data-k="' + k + '" data-c="' + c + '" aria-pressed="false" aria-label="' + name + '的' + (k === 'ex' ? '明牌' : '这张牌') + '"' + (done ? ' disabled' : '') + '>' + cd + '<em>' + root.GZIC.svg('check') + '</em></button>'
        : '<span class="gzfb-p">' + cd + '</span>') + '<small>' + (k === 'play' && !i ? '先出' : '') + '</small></div>';
    };
    const el = document.createElement('div');
    el.className = 'gzfb';
    el.innerHTML = '<div class="gzfb-sheet" role="dialog" aria-modal="true" aria-label="反馈" tabindex="-1"><h2>机器人哪一步不对？</h2>' +
      '<button type="button" class="gzfb-x" data-x aria-label="关闭">' + root.GZIC.svg('close') + '</button>' +
      '<div class="gzfb-nav"><button type="button" data-go="-1" aria-label="上一轮"></button><h3 aria-live="polite"></h3><button type="button" data-go="1" aria-label="下一轮"></button></div>' +
      '<div class="gzfb-strip">' + pages.map((p) => '<div class="gzfb-t' + (p.k === 'ex' ? ' is-ex' : '') + '">' + p.cards.map(slot(p.k)).join(p.k === 'ex' ? '' : '<span class="gzfb-ar"></span>') + '</div>').join('') + '</div>' +
      '<div class="gzfb-why">' + WHY[src.team ? 'team' : 'solo'].map(([k, t]) => '<button type="button" data-why="' + k + '" aria-pressed="false" disabled>' + t + '</button>').join('') + '</div>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-send disabled>发送</button></div>';
    document.body.appendChild(el);
    const $ = (s) => el.querySelector(s), strip = $('.gzfb-strip'), go = $('[data-send]'), from = document.activeElement;
    let at = -1, pick = null, why = '', busy = false, tm = 0;

    // 停在哪一屏：指定的那一轮；没指定就从最后一轮往回找第一个有机器人出过牌的
    let to = o.at == null ? -1 : pages.findIndex((p) => p.t === o.at);
    if (to < 0) for (to = pages.length - 1; to > 0 && !pages[to].cards.some((p) => bot(p[0])); to--);
    function head(i) {
      if (i === at) return;
      at = i;
      $('.gzfb-nav h3').textContent = (src.old ? '上一局 ' : '') + pages[i].title;
      $('[data-go="-1"]').disabled = i <= 0; $('[data-go="1"]').disabled = i >= pages.length - 1;
      [...strip.children].forEach((x, k) => { x.inert = k !== i; });   // 不在眼前的那几屏，键盘别走进去
    }
    const slide = (i, now) => { i = Math.max(0, Math.min(pages.length - 1, i)); aim = i; head(i); strip.scrollTo({ left: i * strip.clientWidth, behavior: now || still() ? 'auto' : 'smooth' }); };
    let aim = to;
    strip.addEventListener('scroll', () => {
      clearTimeout(tm);
      const i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      if (aim < 0) head(Math.max(0, Math.min(pages.length - 1, i))); else if (i === aim) aim = -1;
      tm = setTimeout(() => { aim = -1; head(Math.max(0, Math.min(pages.length - 1, Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth))))); }, 140);
    }, { passive: true });
    slide(to, true);

    function mark() {
      el.querySelectorAll('button.gzfb-p').forEach((b) => b.setAttribute('aria-pressed', b === pick ? 'true' : 'false'));
      el.querySelectorAll('[data-why]').forEach((b) => { b.disabled = !pick; b.setAttribute('aria-pressed', pick && b.dataset.why === why ? 'true' : 'false'); });
      go.disabled = !pick;
    }
    async function send() {
      if (busy || !pick) return;
      busy = true;
      const b = pick, k = b.dataset.k, c = +b.dataset.c;
      el.classList.add('is-busy');
      let err = null;
      await o.wait(go, () => o.send({ k, card: c, why })).then(() => sent.add(idOf(k, c)), (e) => { err = e || {}; });
      busy = false;
      if (cur !== me) return;   // 等的时候关掉了：发出去就算，不用再说
      el.classList.remove('is-busy');
      if (err) { o.fail(err); return; }   // 没发出去：挑好的还在，再点一次就行
      b.disabled = true; pick = null; mark();
      go.disabled = false; go.classList.add('is-ok'); go.innerHTML = root.GZIC.svg('check') + '已发送';
      busy = true; tm = setTimeout(() => cur === me && close(), 900);
    }
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-x]')) { close(); return; }
      if (busy) return;
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.go) slide((aim < 0 ? at : aim) + +b.dataset.go);
      else if (b.dataset.c) { pick = pick === b ? null : b; mark(); }
      else if (b.dataset.why) { why = why === b.dataset.why ? '' : b.dataset.why; mark(); }
      else if (b === go) send();
    });
    const key = (e) => {
      if (document.querySelector('.gz-notice:not([hidden])')) return;   // 上面盖着「网络不可用」这类提示：先收提示
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d && !busy) { e.preventDefault(); e.stopPropagation(); slide((aim < 0 ? at : aim) + d); return; }
      if (e.key === 'Tab') {   // 焦点只在这一张里转
        const L = [...el.querySelectorAll('button:not(:disabled)')].filter((x) => !x.closest('[inert]')), i = L.indexOf(document.activeElement);
        if (L.length && (e.shiftKey ? i <= 0 : i === L.length - 1)) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); }
      }
      if (!el.contains(e.target)) e.stopPropagation();   // 别让底下的牌桌、复盘跟着动
    };
    document.addEventListener('keydown', key, true);
    // 转屏、改窗口大小：还停在原来那一屏
    const fit = () => slide(aim < 0 ? at : aim, true);
    addEventListener('resize', fit);
    const me = cur = { el, stop() { document.removeEventListener('keydown', key, true); removeEventListener('resize', fit); clearTimeout(tm); if (from && from.isConnected && el.contains(document.activeElement)) from.focus({ preventScroll: true }); } };
    $('.gzfb-sheet').focus({ preventScroll: true });
    if (!still()) el.classList.add('is-in');
  }

  function close() {
    if (!cur) return;
    const { el, stop } = cur;
    cur = null; stop();
    if (still()) { el.remove(); return; }
    el.classList.remove('is-in'); el.classList.add('is-out');
    setTimeout(() => el.remove(), 330);
  }

  const css = document.createElement('style');
  css.textContent = `
.gzfb { position: fixed; inset: 0; z-index: 88; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; background: rgba(29, 27, 24, .3); color: #1d1b18; font-family: 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; --gz-card: #fffdf8; --gz-paper: #fffdf8; --gz-ink: #1d1b18; --gz-red: #a8322a; --gz-black: #1f1c18; --gz-seal: #b4392c; --gz-seal-ink: #fffdf8; --gz-gold: #c9a96e; }
.gzfb-sheet { position: relative; box-sizing: border-box; width: 100%; max-width: 460px; max-height: 96%; overflow: hidden auto; padding: 20px 0 calc(18px + env(safe-area-inset-bottom, 0px)); border-radius: 22px 22px 0 0; background: #fffdf8; box-shadow: 0 -10px 30px rgba(29, 27, 24, .16); outline: 0; text-align: center; --c: clamp(52px, 17vw, 74px); --wh: 48px; }
.gzfb.is-in { animation: gzfb-fade .22s ease-out; } .gzfb.is-in .gzfb-sheet { animation: gzfb-up .34s cubic-bezier(.2, .8, .25, 1); }
.gzfb.is-out { animation: gzfb-off .32s ease-out forwards; pointer-events: none; } .gzfb.is-out .gzfb-sheet { animation: gzfb-down .32s cubic-bezier(.35, .15, .3, 1) forwards; }
@keyframes gzfb-fade { from { background-color: rgba(29, 27, 24, 0); } } @keyframes gzfb-up { from { transform: translateY(100%); } } @keyframes gzfb-off { to { background-color: rgba(29, 27, 24, 0); } } @keyframes gzfb-down { to { transform: translateY(calc(100% + 40px)); } }
.gzfb button { font-family: inherit; }
.gzfb-sheet > h2 { margin: 0 52px; font-family: inherit; color: inherit; font-size: 20px; font-weight: 700; line-height: 1.4; letter-spacing: .06em; }
.gzfb-x { position: absolute; right: 8px; top: 12px; width: 44px; height: 44px; padding: 11px; border: 0; background: none; color: #6a6358; cursor: pointer; } .gzfb-x svg { display: block; width: 100%; height: 100%; }
.gzfb-nav { display: flex; align-items: center; justify-content: center; gap: 2px; margin-top: 8px; } .gzfb-nav h3 { min-width: 7.5em; margin: 0; font-family: inherit; font-size: 15px; font-weight: 700; line-height: 44px; letter-spacing: .12em; text-indent: .12em; color: #6a6358; white-space: nowrap; }
.gzfb-nav button { position: relative; width: 44px; height: 44px; padding: 0; border: 0; background: none; color: #a8843e; cursor: pointer; } .gzfb-nav button::before { content: ''; position: absolute; left: 50%; top: 50%; width: 9px; height: 9px; margin: -5px 0 0 -3px; box-sizing: content-box; border: solid; border-width: 2.4px 2.4px 0 0; border-radius: 1px; transform: rotate(45deg); } .gzfb-nav [data-go="-1"]::before { transform: rotate(225deg); margin-left: -7px; } .gzfb-nav button:disabled { opacity: .25; cursor: default; }
.gzfb-strip { display: flex; overflow: auto hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior: contain; } .gzfb-strip::-webkit-scrollbar { display: none; }
.gzfb-t { flex: 0 0 100%; box-sizing: border-box; display: flex; justify-content: center; padding: 6px 14px 0; scroll-snap-align: center; scroll-snap-stop: always; }
.gzfb-o { flex: 0 1 94px; display: flex; flex-direction: column; align-items: center; min-width: 0; } .gzfb-t.is-ex { gap: 10px; }
.gzfb-who { display: flex; flex-direction: column; align-items: center; justify-content: space-between; height: var(--wh); max-width: 100%; font-size: clamp(11px, 3.4vw, 13px); line-height: 1.3; color: #4a453d; } .gzfb-who i { width: 28px; height: 28px; border-radius: 50%; overflow: hidden; } .gzfb-who svg { display: block; width: 100%; height: 100%; } .gzfb-who svg * { animation: none !important; } .gzfb-who b { white-space: nowrap; } .is-me .gzfb-who b { color: #b4392c; }
.gzfb-p { position: relative; display: block; margin-top: 12px; padding: 0; border: 0; border-radius: 6px; background: none; color: inherit; transition: transform .16s cubic-bezier(.3, .8, .4, 1); }
.gzfb-c.gz-card { display: block; --q: var(--c); width: var(--c); height: calc(var(--c) * 1.44); }
span.gzfb-p { opacity: .42; } button.gzfb-p { cursor: pointer; } button.gzfb-p[aria-pressed="true"] { transform: translateY(-9px); } button.gzfb-p[aria-pressed="true"] .gzfb-c { box-shadow: 0 0 0 2.5px #b4392c, 0 8px 14px rgba(20, 18, 15, .24); }
.gzfb-p em { position: absolute; right: -8px; top: -8px; display: none; width: 24px; height: 24px; padding: 3px; box-sizing: border-box; border-radius: 50%; background: #3f7350; color: #fffdf8; } .gzfb-p em svg { display: block; width: 100%; height: 100%; } button.gzfb-p:disabled { cursor: default; } button.gzfb-p:disabled .gzfb-c { opacity: .55; } button.gzfb-p:disabled em { display: block; }
.gzfb-o > small { height: 24px; font-size: 13px; line-height: 24px; color: #8a7a68; }
.gzfb-ar { flex: none; box-sizing: border-box; width: 8px; height: 8px; margin: calc(var(--wh) + 12px + var(--c) * .72 - 4px) -4px 0; border: solid #c9a96e; border-width: 2.2px 2.2px 0 0; border-radius: 1px; transform: translateX(-2px) rotate(45deg); }
.gzfb-why { display: flex; justify-content: center; gap: 8px; margin: 8px 14px 14px; } .gzfb-why button { min-width: 0; height: 40px; padding: 0 clamp(8px, 3.4vw, 16px); border: 1px solid #cfc3ae; border-radius: 20px; background: none; font-size: clamp(13px, 3.7vw, 15px); white-space: nowrap; color: #1d1b18; cursor: pointer; transition: opacity .16s; }
.gzfb-why button:disabled { opacity: .35; cursor: default; } .gzfb-why button[aria-pressed="true"] { border-color: #1d1b18; background: #1d1b18; color: #fffdf8; }
.gzfb [data-send] { display: inline-flex; align-items: center; justify-content: center; gap: 6px; width: calc(100% - 44px); min-height: 50px; border-radius: 25px; font-size: 17px; letter-spacing: .08em; } .gzfb [data-send]:disabled { opacity: 1; border-color: #f1e8da; background: #f1e8da; color: #b3a792; cursor: default; } .gzfb [data-send].is-ok { background: #3f7350; border-color: #3f7350; } .gzfb [data-send].is-ok svg { width: 20px; height: 20px; }
.gzfb.is-busy :is(.gzfb-nav, .gzfb-strip, .gzfb-why) { pointer-events: none; }
@media (max-height: 520px) { .gzfb-sheet { --c: 46px; padding-top: 10px; } .gzfb-x { top: 2px; } .gzfb-nav { margin-top: 0; } .gzfb-nav h3 { line-height: 36px; } .gzfb-nav button { height: 36px; } .gzfb-why { margin: 2px 14px 8px; } }
@media (prefers-reduced-motion: reduce) { .gzfb-p { transition: none; } }
`;
  document.head.appendChild(css);
  root.GongzhuFeedback = { open, close, on: () => !!cur };
})(typeof window !== 'undefined' ? window : this);
