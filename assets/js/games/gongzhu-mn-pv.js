/* 拱猪主页面入口收进菜单键（预览 ?gzmn=a|b，2026-12-23 用户：放一个菜单键，会员 / 商店 / 教程 / 设置 + 个人档案 / 余额都挪进去，
 * 页面更清爽；个人档案里的今日任务、流水也拆出来）。只有带 ?gzmn= 时 index.html 才加载这个文件，线上默认不变。
 *  a 余额留外面：左上「≡」+ 余额（点开流水），单机 / 联机下面留「任务」「会员」两颗，其余进菜单
 *  b 全收进菜单：主页面左上只剩「≡」，余额、任务、会员都在菜单里；有可领的，红数字挂在「≡」上
 * 菜单照牌局里那颗「≡」的墨边气泡（gongzhu-social.js popTail 画尾巴）。菜单里的每一条都转给原来的入口，不另写一套。
 * 「切换账号」= 带 data-switch 的键，由 gongzhu-acct-pv.js 接（先确认、存好退出，再开登录框；没登录直接开登录框）。
 * 「我的」拆两页（个人档案 / 每日任务）在 gongzhu-me-pv.js 的 SPLIT */
(function () {
  'use strict';
  const V = (/[?&]gzmn=([ab])\b/.exec(location.search) || [])[1];
  if (!V) return;
  const INK = '#1d1b18';
  const sv = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = {
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5.5 7.5h13M5.5 12h13M5.5 16.5h13"/></svg>',
    task: sv('<rect x="5" y="4.8" width="14" height="15.7" rx="2.4"/><path d="M9 4.8V4a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 4v.8a1.2 1.2 0 0 1-1.2 1.2h-3.6A1.2 1.2 0 0 1 9 4.8z"/><path d="m8.8 13.4 2.3 2.3 4.3-4.7"/>'),
    shop: sv('<path d="M5 8h14l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M9 10V6.8a3 3 0 0 1 6 0V10"/>'),
    code: sv('<path d="M3.5 9V7.1A1.6 1.6 0 0 1 5.1 5.5h13.8a1.6 1.6 0 0 1 1.6 1.6V9a3 3 0 0 0 0 6v1.9a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6V15a3 3 0 0 0 0-6z"/><path d="M14.5 8.6v1.3M14.5 11.4v1.3M14.5 14.2v1.3"/>'),
    tut: sv('<path d="M4 5.5c2.6-1 5.4-1 8 .6v13c-2.6-1.6-5.4-1.6-8-.6z"/><path d="M20 5.5c-2.6-1-5.4-1-8 .6v13c2.6-1.6 5.4-1.6 8-.6z"/>'),
    set: sv('<path d="M10.19 5.24L10.37 2.74L13.63 2.74L13.81 5.24A7 7 0 0 1 15.5 5.94L17.39 4.3L19.7 6.61L18.06 8.5A7 7 0 0 1 18.76 10.19L21.26 10.37L21.26 13.63L18.76 13.81A7 7 0 0 1 18.06 15.5L19.7 17.39L17.39 19.7L15.5 18.06A7 7 0 0 1 13.81 18.76L13.63 21.26L10.37 21.26L10.19 18.76A7 7 0 0 1 8.5 18.06L6.61 19.7L4.3 17.39L5.94 15.5A7 7 0 0 1 5.24 13.81L2.74 13.63L2.74 10.37L5.24 10.19A7 7 0 0 1 5.94 8.5L4.3 6.61L6.61 4.3L8.5 5.94A7 7 0 0 1 10.19 5.24z"/><circle cx="12" cy="12" r="3"/>'),
    // 切换账号：一个人 + 一来一回两支箭头
    swap: sv('<circle cx="9" cy="7.8" r="3.5"/><path d="M2.8 19.2c.5-3.7 2.9-5.6 6.2-5.6 1 0 1.9.2 2.7.5"/><path d="M14 14.6h7.2l-2.2-2.2M21.2 18.6H14l2.2 2.2"/>'),
    chev: sv('<path d="m9.5 6 6 6-6 6"/>'),
  };
  // 会员标识同 gongzhu-hub-pv.js（换一套渐变 id，免得两处撞）
  const g = (id, a, b, c) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>';
  const vipIc = (n) => '<svg viewBox="0 0 40 40" aria-hidden="true"><defs>' + g('gzmnK' + n, '#4a4036', '#211c17', '#0f0d0b') + g('gzmnG' + n, '#f6e2a6', '#d0a245', '#9a7222') + '</defs>' +
    '<rect x="7" y="7" width="26" height="26" rx="5" transform="rotate(45 20 20)" fill="url(#gzmnK' + n + ')" stroke="url(#gzmnG' + n + ')" stroke-width="2.4"/><ellipse cx="20" cy="20.2" rx="8.2" ry="6" fill="url(#gzmnG' + n + ')"/>' +
    '<ellipse cx="17.1" cy="20.2" rx="1.6" ry="2.4" fill="#211c17"/><ellipse cx="22.9" cy="20.2" rx="1.6" ry="2.4" fill="#211c17"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
#gzCover .gzhb-row { display: none !important; }
/* 左上「≡」：和余额胶囊一样高，点按范围往外多撑一圈 */
.gzmn-btn { position: absolute; z-index: 4; left: calc(env(safe-area-inset-left, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); width: 42px; height: 42px; padding: 0; border-radius: 50%;
  display: grid; place-items: center; border: 1.5px solid ${INK}; background: #fffdf8; box-shadow: 0 2px 0 ${INK}; color: ${INK}; cursor: pointer; -webkit-tap-highlight-color: transparent; box-sizing: border-box; transition: opacity .3s; }
.gzmn-btn::before { content: ''; position: absolute; inset: -8px; border-radius: 50%; }
.gzmn-btn svg { width: 24px; height: 24px; }
.gzmn-btn:active { transform: translateY(2px); box-shadow: none; }
.gz-cover:has(.gz-cover-load:not([hidden])) .gzmn-btn, .gz-kb-up .gzmn-btn { opacity: 0; pointer-events: none; }
.gzmn-n { font: 700 12px/18px 'GZ Num', Georgia, serif; font-style: normal; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: #d4463a; color: #fff; text-align: center; box-sizing: border-box; font-variant-numeric: lining-nums; }
.gzmn-btn .gzmn-n, .gzmn-row i .gzmn-n { position: absolute; top: -5px; right: -6px; box-shadow: 0 0 0 2.5px #f3eee3; }
/* 余额胶囊：a 去掉头像、挪到「≡」右边；b 收起来（元素留着，别的模块还要点它 / 量它） */
#gzCover .gzme-chip .gzme-av, #gzCover .gzme-chip .gzme-claim { display: none; }
${V === 'a' ? `#gzCover .gzme-chip { left: calc(env(safe-area-inset-left, 0px) + 64px); height: 42px; padding: 0 15px 0 10px; }
#gzCover .gzme-chip .gzme-coin { width: 22px; height: 22px; }`
    : `#gzCover .gzme-chip { opacity: 0 !important; pointer-events: none; width: 42px; padding: 0; justify-content: center; }
#gzCover .gzme-chip b { display: none; }`}
/* a：单机 / 联机下面的「任务」「会员」，样子同原来那排图标 */
.gzmn-row { display: flex; justify-content: center; gap: 34px; margin-top: 10px; width: 100%; animation: gzhbIn .32s ease-out both; }
.gzmn-row button { appearance: none; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; color: ${INK}; font: inherit; font-size: 12.5px; letter-spacing: .08em; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzmn-row button > i { position: relative; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: #fffdf8; border: 1.3px solid ${INK}; box-shadow: 0 2px 0 ${INK}; transition: transform .1s; font-style: normal; }
.gzmn-row button > i > svg { width: 23px; height: 23px; }
.gzmn-row button[data-k="vc"] > i > svg { width: 34px; height: 34px; }
.gzmn-row button:active > i { transform: translateY(2px); box-shadow: none; }
.gzmn-row span { color: rgba(29,27,24,.78); }
/* 菜单气泡 */
.gzmn-bg { position: absolute; inset: 0; z-index: 3; background: rgba(29,27,24,.3); animation: gzmnBg .18s ease-out both; }
.gzmn { position: absolute; z-index: 5; left: calc(env(safe-area-inset-left, 0px) + 8px); top: calc(env(safe-area-inset-top, 0px) + 68px); width: 264px; max-width: calc(100% - 16px); box-sizing: border-box; padding: 8px;
  background: #fffdf8; border: 2.2px solid ${INK}; border-radius: 20px; box-shadow: 0 12px 26px rgba(29,27,24,.18); color: ${INK}; animation: gz-sp-pop .22s cubic-bezier(.3,1.5,.55,1); }
.gzmn-in { max-height: calc(100vh - 96px); max-height: calc(100dvh - 96px); overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; }
.gzmn.is-off { transition: opacity .14s, transform .14s; opacity: 0; transform: scale(.96); pointer-events: none; }
.gzmn-bg.is-off { transition: opacity .16s; opacity: 0; pointer-events: none; }
.gzmn button { appearance: none; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; width: 100%; box-sizing: border-box; border-radius: 12px; -webkit-tap-highlight-color: transparent; }
.gzmn button:active { background: #ebe5d8; }
.gzmn button:focus-visible { outline: 2px solid ${INK}; outline-offset: -2px; }
.gzmn hr { flex: none; border: 0; border-top: 1px solid rgba(29,27,24,.14); margin: 5px 10px; }
.gzmn-me { flex: none; display: grid; grid-template-columns: 50px 1fr 18px; align-items: center; gap: 12px; padding: 8px 10px; }
.gzmn-me > i { width: 50px; height: 50px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font-style: normal; font-weight: 700; box-sizing: border-box; }
.gzmn-me > i svg { width: 100%; height: 100%; display: block; }
.gzmn-me b { display: block; font-size: 17px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gzmn-me small { display: block; margin-top: 1px; font-size: 12px; line-height: 1.4; color: rgba(29,27,24,.55); font-variant-numeric: lining-nums; }
.gzmn-me > svg { width: 18px; height: 18px; color: rgba(29,27,24,.4); }
.gzmn-me.is-vip > i { border-color: #c9962f; box-shadow: 0 0 0 1.5px #fffdf8, 0 0 0 2.8px #d9b45c; }
.gzmn-me.is-vip b { color: #a57a1f; }
.gzmn-it { flex: none; display: grid; grid-template-columns: 24px 1fr auto; align-items: center; gap: 13px; min-height: 46px; padding: 0 12px; }
.gzmn-it > svg { width: 23px; height: 23px; display: block; justify-self: center; }
.gzmn-it.is-vc > svg { width: 30px; height: 30px; margin: 0 -3px; }
.gzmn-it b { font-size: 16px; font-weight: 700; letter-spacing: .06em; }
.gzmn-it.is-bal b { font: 700 19px/1 'GZ Num', Georgia, serif; letter-spacing: .02em; font-variant-numeric: lining-nums tabular-nums; }
.gzsh-vip .gzmn-it.is-bal b { color: #a57a1f; }
.gzmn-it small { font-size: 12.5px; color: #a57a1f; font-variant-numeric: lining-nums; }
@keyframes gzmnBg { from { opacity: 0; } }
@media (max-width: 340px), (max-height: 560px) { .gzmn-it { min-height: 42px; } }
@media (max-height: 520px) and (orientation: landscape) { .gzmn { width: 392px; } .gzmn-ls { columns: 2; column-gap: 8px; } .gzmn-ls hr { display: none; } .gzmn-ls button { break-inside: avoid; } .gzmn hr { margin: 3px 10px; } }
@media (prefers-reduced-motion: reduce) { .gzmn, .gzmn-bg, .gzmn-row { animation: none; } .gzmn.is-off, .gzmn-bg.is-off { transition: none; } }

/* 「我的」拆两页（gongzhu-me-pv.js SPLIT）：各留各的卡片；顶栏右边 = 余额（同商店 / 会员中心），「商店」「兑换」两颗都在菜单里了 */
.gzmp.is-v-me :is(.gzid-nb, .gzmp-sign, .gzlg-card, .gzmp-ledb), .gzmp.is-v-task .gzmp-in > .gzmp-card:not(.gzid-nb, .gzmp-sign), .gzmp:is(.is-v-me, .is-v-task) .gzmp-top .gzmp-redeem { display: none !important; }
.gzmp.is-v-me .gzmp-hero .gzmp-bal { display: none; }
.gzmp.is-v-me .gzmp-hero :is(.gzac-in, .gzac-sw) { display: none !important; }   /* 换号在菜单里 */
.gzmp:is(.is-v-me, .is-v-task) .gzmp-top .gzmp-mini { left: auto; right: 14px; top: calc(env(safe-area-inset-top, 0px) + 12px); height: 36px; padding: 0 13px 0 8px; opacity: 1; transform: none; }
.gzmp:is(.is-v-me, .is-v-task) .gzmp-mini.is-pop { animation: gzme-pop .4s ease-out; }
.gzmp.gzlg .gzsh-mpb { display: none !important; }   /* 直接开的流水页：商店模块会往顶栏塞一颗「商店」，菜单里已经有了 */
.gzmp-mask.is-solo { position: fixed; z-index: 95; font-family: 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; }
.gzmp-mask.is-solo * { box-sizing: border-box; }
`;
  document.head.appendChild(css);

  const q = (s, r) => (r || document).querySelector(s);
  const cover = () => q('#gzCover'), foot = () => q('.gz-cover-foot[data-cover-step="main"]'), Me = () => (window.GongzhuMePv && window.GongzhuMePv.api) || {};
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const J = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  const ls = (k) => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } };
  const vipDays = () => { const t = J('gz.shop.v1').vip; return t > Date.now() ? Math.ceil((t - Date.now()) / 864e5) : 0; };
  const news = () => { const c = q('.gzme-chip .gzme-claim'); return c ? c.textContent : ''; };   // 有几样可领：余额胶囊上原来那个数（me-pv 算的）
  const badge = () => { const n = news(); return n ? '<em class="gzmn-n">' + n + '</em>' : ''; };
  const PAGE = { me: 1, led: 1, task: 1, vc: 1, shop: 1 };   // 整页滑进来的：等它盖住了再撤菜单，不闪一下主页面
  const GO = {
    me: () => Me().open('me'),
    task: () => Me().open('task'),
    led: () => Me().ledger && Me().ledger(),
    vc: () => window.GongzhuShopPv.openVc(),
    shop: () => q('.gzsh-cv', foot()).click(),
    code: () => Me().redeem(),
    tut: () => q('[data-cover="tutorial"]', foot()).click(),
    set: () => [...foot().querySelectorAll('.gz-cover-link')].find((b) => b.textContent.trim() === '设置').click(),
    sw: () => {},   // data-switch：gongzhu-acct-pv.js 接
  };

  let btn = null, pan = null, bg = null, row = null;
  function close(slow) {
    if (!pan) return;
    const p = pan, b = bg; pan = bg = null;
    btn.setAttribute('aria-expanded', 'false');
    setTimeout(() => {
      p.classList.add('is-off'); b.classList.add('is-off');
      setTimeout(() => { p.remove(); b.remove(); }, 180);
    }, slow ? 330 : 0);
  }
  function openMenu() {
    if (pan) { close(); return; }
    const av = q('.gzme-chip .gzme-av'), vd = vipDays(), gid = ls('gz.gid.v1');
    const nick = ls('gs.nick.v1') || J('gz.profile.v1').nick || '我';
    const it = (k, ic, t, more, cls) => '<button type="button" class="gzmn-it' + (cls ? ' ' + cls : '') + '" data-k="' + k + '"' + (k === 'sw' ? ' data-switch' : '') + '>' + ic + '<b>' + t + '</b>' + (more || '') + '</button>';
    const coins = Me().coins ? Me().coins() : 0;
    bg = document.createElement('div'); bg.className = 'gzmn-bg';
    pan = document.createElement('div'); pan.className = 'gzmn'; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', '菜单');
    pan.innerHTML = '<div class="gzmn-in"><button type="button" class="gzmn-me' + (vd ? ' is-vip' : '') + '" data-k="me" aria-label="个人档案"><i>' + (av ? av.innerHTML : '') + '</i><span><b>' + esc(nick) + '</b>' + (gid ? '<small>拱猪号 ' + esc(gid) + '</small>' : '') + '</span>' + IC.chev + '</button>' +
      (V === 'b' ? it('led', Me().COIN || '', '<span data-coins>' + coins.toLocaleString('en-US') + '</span>', '', 'is-bal') : '') + '<hr><div class="gzmn-ls">' +
      (V === 'b' ? it('task', IC.task, '每日任务', badge()) + it('vc', vipIc('m'), '会员', vd ? '<small>剩 ' + vd + ' 天</small>' : '', 'is-vc') : '') +
      it('shop', IC.shop, '商店') + it('code', IC.code, '兑换码') + '<hr>' + it('tut', IC.tut, '教程') + it('set', IC.set, '设置') + it('sw', IC.swap, '切换账号') + '</div></div>';
    const cv = cover(); cv.append(bg, pan);
    btn.setAttribute('aria-expanded', 'true');
    const S = window.GongzhuSocial;
    if (S && S.popTail) S.popTail(pan, btn.offsetLeft + btn.offsetWidth / 2 - pan.offsetLeft);
    bg.addEventListener('click', () => close());
    pan.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; close(PAGE[k]); GO[k](); });
    pan.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); btn.focus(); return; }
      const bs = [...pan.querySelectorAll('button')], i = bs.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); }
    });
    pan.querySelector('button').focus({ preventScroll: true });
  }

  function paint() {
    const cv = cover(), f = foot(), chip = q('.gzme-chip');
    if (!cv || !f || !chip) return;
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gzmn-btn'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
      cv.appendChild(btn);
      btn.addEventListener('click', openMenu);
      // a：余额点开就是流水；别的模块用代码点它（绑完邮箱回来…）照旧开「我的」
      chip.addEventListener('click', (e) => { if (!e.isTrusted || !Me().ledger) return; e.stopImmediatePropagation(); Me().ledger(); }, true);
    }
    const n = badge(), sig = V + n;
    if (btn.dataset.sig !== sig) { btn.dataset.sig = sig; btn.innerHTML = IC.menu + (V === 'b' ? n : ''); btn.setAttribute('aria-label', V === 'b' && n ? '菜单（有 ' + news() + ' 样可领取）' : '菜单'); }
    if (V === 'a') {
      if (chip.getAttribute('aria-label') !== '猪币流水') chip.setAttribute('aria-label', '猪币流水');
      if (!row) {
        row = document.createElement('div'); row.className = 'gzmn-row'; row.dataset.coverStep = 'main'; row.hidden = f.hidden;
        f.parentNode.insertBefore(row, f);
        row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) GO[b.dataset.k](); });
      }
      if (row.dataset.sig !== sig) { row.dataset.sig = sig; row.innerHTML = '<button type="button" data-k="task"><i>' + IC.task + n + '</i><span>任务</span></button><button type="button" data-k="vc"><i>' + vipIc('r') + '</i><span>会员</span></button>'; }
    }
  }
  let busy = false;
  const tick = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; paint(); }); };
  const go = () => { tick(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
