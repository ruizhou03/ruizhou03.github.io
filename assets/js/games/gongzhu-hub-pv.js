/* 拱猪主页面入口改版预览（2026-12-13 用户：主页底下「商店 / 会员中心 / 新手教程 / 设置」都是下划线小字，太低调；
 * 会员要有明显的入口。想看几种方向）。a 已默认上线（?gzhub=0 回旧），b / c 带 ?gzhub= 预览；由 index.html 加载，不改原来的按钮，只把它们藏起来、新入口点了转给原按钮。
 *  a 图标一排：底下那行字换成一排圆图标（图标 + 小字），会员多一枚黑金「会员」图标排第一
 *  b 菜单抽屉：右上角一颗「≡」，所有入口收进右侧抽屉；抽屉顶上会员是黑金会员卡、非会员是「开通会员」
 *  c 会员金条：底下文字照旧（会员中心那条拿掉），会员在单机 / 联机下面多一条黑金横条（会员 · 还剩 N 天 ›）
 * 小字体：这里的新字（菜单、兑换码、还剩、天…）主页面小字体里没有，上线前要重截字体（scripts/gongzhu-fonts.py） */
(function () {
  'use strict';
  // 2026-12-13 用户说上线：a（图标一排）设默认，?gzhub=0 回旧版文字链，b / c 仍可预览
  if (/[?&]gzhub=0/.test(location.search)) return;
  const M = (location.search.match(/[?&]gzhub=([abc])/) || [])[1] || 'a';
  const INK = '#1d1b18', RED = '#b4392c';
  const sv = (p, w) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = {
    shop: sv('<path d="M5 8h14l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M9 10V6.8a3 3 0 0 1 6 0V10"/>'),
    tut: sv('<path d="M4 5.5c2.6-1 5.4-1 8 .6v13c-2.6-1.6-5.4-1.6-8-.6z"/><path d="M20 5.5c-2.6-1-5.4-1-8 .6v13c2.6-1.6 5.4-1.6 8-.6z"/>'),
    // 设置：传统八齿齿轮（2026-12-14 用户：旧的像调亮度；说上线后默认，?gzic=0 回旧）
    set: !/[?&]gzic=0/.test(location.search)
      ? sv('<path d="M10.19 5.24L10.37 2.74L13.63 2.74L13.81 5.24A7 7 0 0 1 15.50 5.94L17.39 4.30L19.70 6.61L18.06 8.50A7 7 0 0 1 18.76 10.19L21.26 10.37L21.26 13.63L18.76 13.81A7 7 0 0 1 18.06 15.50L19.70 17.39L17.39 19.70L15.50 18.06A7 7 0 0 1 13.81 18.76L13.63 21.26L10.37 21.26L10.19 18.76A7 7 0 0 1 8.50 18.06L6.61 19.70L4.30 17.39L5.94 15.50A7 7 0 0 1 5.24 13.81L2.74 13.63L2.74 10.37L5.24 10.19A7 7 0 0 1 5.94 8.50L4.30 6.61L6.61 4.30L8.50 5.94A7 7 0 0 1 10.19 5.24z"/><circle cx="12" cy="12" r="3"/>')
      : sv('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
    me: sv('<circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.8-3.8 3.6-5.6 7.2-5.6s6.4 1.8 7.2 5.6"/>'),
    code: sv('<path d="M3.5 8.5V6.6c0-.6.5-1.1 1.1-1.1h14.8c.6 0 1.1.5 1.1 1.1v1.9a2.6 2.6 0 0 0 0 5.2v1.9c0 .6-.5 1.1-1.1 1.1H4.6c-.6 0-1.1-.5-1.1-1.1v-1.9a2.6 2.6 0 0 0 0-5.2z"/><path d="M14.5 6v3M14.5 11v2M14.5 15v3" stroke-dasharray="1.6 1.8"/>'),
    menu: sv('<path d="M5 7.5h14M5 12h14M5 16.5h14"/>', 2),
    chev: sv('<path d="m9 5 7 7-7 7"/>', 2.2),
  };
  // 会员徽记：墨圈 + 金细线 + 金线猪鼻（同会员金框 / 会员卡）
  const VIP_BADGE = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="gzhbG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dc9b"/><stop offset=".5" stop-color="#c9a24a"/><stop offset="1" stop-color="#e6c983"/></linearGradient></defs>' +
    '<circle cx="20" cy="20" r="18.6" fill="#1f1b17"/><circle cx="20" cy="20" r="16.2" fill="none" stroke="url(#gzhbG)" stroke-width="1"/>' +
    '<ellipse cx="20" cy="21.4" rx="10.2" ry="7.6" fill="none" stroke="url(#gzhbG)" stroke-width="2"/><ellipse cx="16.4" cy="21.4" rx="1.9" ry="2.9" fill="#e6c983"/><ellipse cx="23.6" cy="21.4" rx="1.9" ry="2.9" fill="#e6c983"/>' +
    '<path d="M20 5.4l1.5 2-1.5 2-1.5-2z" fill="#e6c983"/></svg>';

  const VIP_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="13.2" rx="6.6" ry="4.9" fill="#f6e7bf" stroke="currentColor" stroke-width="1.7"/><ellipse cx="9.7" cy="13.2" rx="1.15" ry="1.75" fill="currentColor"/><ellipse cx="14.3" cy="13.2" rx="1.15" ry="1.75" fill="currentColor"/><path d="M12 3.6l1.6 2.1-1.6 2.1-1.6-2.1z" fill="#c9a24a" stroke="#8a6d2c" stroke-width=".8" stroke-linejoin="round"/></svg>';
  const shopD = () => { try { return JSON.parse(localStorage.getItem('gz.shop.v1') || '{}') || {}; } catch (_) { return {}; } };
  const vipOn = () => { const d = shopD(); return !!(d.vip && d.vip > Date.now()); };
  const daysLeft = () => Math.max(0, Math.ceil((shopD().vip - Date.now()) / 864e5));

  const css = document.createElement('style');
  css.textContent = `
.gzhub-a .gzme-foot > .gz-cover-link:not([data-cover="exit"]), .gzhub-b .gzme-foot, .gzhub-c .gzme-foot > .gzsh-cvv { display: none !important; }
/* a 图标一排 */
.gzhb-row { display: flex; justify-content: center; gap: 22px; margin-top: 10px; width: 100%; }
.gzhb-it { appearance: none; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; color: ${INK}; font: inherit; font-size: 12.5px; letter-spacing: .08em; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzhb-it i { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: #fffdf8; border: 1.3px solid ${INK}; box-shadow: 0 2px 0 ${INK}; transition: transform .1s; }
.gzhb-it i svg { width: 23px; height: 23px; }
.gzhb-it:active i { transform: translateY(2px); box-shadow: none; }
.gzhb-it span { color: rgba(29,27,24,.78); }
.gzhb-it.is-vip i svg { width: 28px; height: 28px; }
/* b 菜单抽屉 */
.gzhb-mbtn { position: absolute; z-index: 3; right: calc(env(safe-area-inset-right, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: #fffdf8; border: 1.3px solid ${INK}; box-shadow: 0 2px 0 ${INK}; color: ${INK}; padding: 0; cursor: pointer; }
.gzhb-mbtn svg { width: 22px; height: 22px; }
.gzhb-mbtn:active { transform: translateY(2px); box-shadow: none; }
.gzhb-mbtn.is-vip::after { content: ''; position: absolute; right: -2px; bottom: -2px; width: 14px; height: 14px; border-radius: 50%; background: #1f1b17 radial-gradient(circle at 50% 50%, #e6c983 0 3px, transparent 3.5px); border: 1.2px solid #c9a24a; }
.gzhb-scrim { position: fixed; inset: 0; z-index: 60; background: rgba(29,27,24,.32); opacity: 0; transition: opacity .22s; }
.gzhb-drawer { position: fixed; z-index: 61; top: 0; right: 0; bottom: 0; width: min(82vw, 330px); background: #f3eee3; border-left: 1.3px solid ${INK}; transform: translateX(102%); transition: transform .26s cubic-bezier(.2,.8,.2,1); display: flex; flex-direction: column; padding: calc(env(safe-area-inset-top, 0px) + 18px) 18px 18px; box-sizing: border-box; color: ${INK}; overflow-y: auto; }
.gzhb-open .gzhb-scrim { opacity: 1; } .gzhb-open .gzhb-drawer { transform: none; }
.gzhb-dh { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.gzhb-dh b { font-size: 20px; letter-spacing: .2em; font-weight: 700; }
.gzhb-x { appearance: none; border: 0; background: none; width: 34px; height: 34px; font-size: 26px; line-height: 1; color: ${INK}; cursor: pointer; }
.gzhb-vc { appearance: none; text-align: left; width: 100%; border: 0; border-radius: 14px; padding: 14px 14px 13px; display: grid; grid-template-columns: 40px 1fr auto; gap: 12px; align-items: center; background: linear-gradient(135deg, #2a2520, #15120f); color: #f3dc9b; box-shadow: inset 0 0 0 1px rgba(230,201,131,.55), 0 3px 0 #0d0b09; cursor: pointer; font: inherit; position: relative; overflow: hidden; }
.gzhb-vc > svg:first-child { width: 40px; height: 40px; }
.gzhb-vc b { display: block; font-size: 16px; letter-spacing: .14em; color: #f3dc9b; }
.gzhb-vc small { display: block; margin-top: 3px; font-size: 12px; color: rgba(243,220,155,.72); letter-spacing: .04em; }
.gzhb-vc .gzhb-ch { width: 18px; height: 18px; color: #e6c983; }
.gzhb-vc.is-off { background: #fffdf8; color: ${INK}; box-shadow: inset 0 0 0 1.3px #c9a24a, 0 3px 0 #c9a24a; }
.gzhb-vc.is-off b { color: #8a6d2c; } .gzhb-vc.is-off small { color: rgba(29,27,24,.6); } .gzhb-vc.is-off .gzhb-ch { color: #8a6d2c; }
.gzhb-g { margin-top: 18px; border-top: 1.3px solid ${INK}; }
.gzhb-li { appearance: none; border: 0; background: none; width: 100%; display: grid; grid-template-columns: 24px 1fr 16px; gap: 14px; align-items: center; padding: 14px 4px; font: inherit; font-size: 16px; letter-spacing: .1em; color: ${INK}; text-align: left; border-bottom: 1px solid rgba(29,27,24,.14); cursor: pointer; }
.gzhb-li svg { width: 22px; height: 22px; } .gzhb-li .gzhb-ch { width: 14px; height: 14px; opacity: .45; }
.gzhb-li:active { background: rgba(29,27,24,.05); }
/* c 会员金条 */
.gzhb-bar { appearance: none; width: 100%; margin-top: 4px; border: 0; border-radius: 12px; padding: 9px 14px 9px 10px; display: grid; grid-template-columns: 30px 1fr auto 16px; gap: 10px; align-items: center; background: linear-gradient(135deg, #2a2520, #15120f); box-shadow: inset 0 0 0 1px rgba(230,201,131,.55), 0 3px 0 #0d0b09; color: #f3dc9b; font: inherit; cursor: pointer; text-align: left; position: relative; overflow: hidden; }
.gzhb-bar > svg:first-child { width: 30px; height: 30px; }
.gzhb-bar b { font-size: 15px; letter-spacing: .16em; }
.gzhb-bar small { font-size: 12px; color: rgba(243,220,155,.72); letter-spacing: .04em; }
.gzhb-bar .gzhb-ch { width: 14px; height: 14px; color: #e6c983; }
.gzhb-bar::after, .gzhb-vc:not(.is-off)::after { content: ''; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,240,200,.22), transparent); animation: gzhbSweep 4.5s ease-in-out 1s infinite; }
@keyframes gzhbSweep { 0%, 70% { left: -60%; } 100% { left: 130%; } }
.gzhb-bar:active, .gzhb-vc:active { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(230,201,131,.55); }
`;
  document.head.appendChild(css);

  const q = (s, r) => (r || document).querySelector(s);
  const foot = () => q('.gz-cover-foot[data-cover-step="main"]');
  const orig = {
    shop: () => q('.gzsh-cv', foot()),
    vc: () => q('.gzsh-cvv', foot()),
    tut: () => q('[data-cover="tutorial"]', foot()),
    set: () => [...(foot() || document).querySelectorAll('.gz-cover-link')].find(b => b.textContent.trim() === '设置'),
    me: () => q('.gzme-chip'),
  };
  const fire = (k) => { const b = orig[k] && orig[k](); if (b) b.click(); };
  const openShopVip = () => { fire('shop'); };   // 非会员「开通会员」：先进商店（会员在商店最上面）

  function paintA(cv) {
    const f = foot(); if (!f) return;
    let row = q('.gzhb-row', f.parentNode);
    if (!row) { row = document.createElement('div'); row.className = 'gzhb-row'; f.parentNode.insertBefore(row, f);   // 排在原来那行前面：「返回百宝奇巧」（从百宝奇巧进来才有）留在图标下面
      row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) fire(b.dataset.k); }); }
    const v = vipOn(), sig = String(v);
    if (row.dataset.sig === sig) return; row.dataset.sig = sig;
    const it = (k, ic, t, cls) => '<button type="button" class="gzhb-it' + (cls ? ' ' + cls : '') + '" data-k="' + k + '"><i>' + ic + '</i><span>' + t + '</span></button>';
    row.innerHTML = it('vc', VIP_IC, '会员', 'is-vip') + it('shop', IC.shop, '商店') + it('tut', IC.tut, '教程') + it('set', IC.set, '设置');
  }

  let dr = null;
  function drawer() {
    if (dr) return dr;
    dr = document.createElement('div'); dr.className = 'gzhb-wrap';
    dr.innerHTML = '<div class="gzhb-scrim"></div><aside class="gzhb-drawer" role="dialog" aria-label="菜单"></aside>';
    document.body.appendChild(dr);
    dr.addEventListener('click', (e) => {
      if (e.target.classList.contains('gzhb-scrim') || e.target.closest('.gzhb-x')) return close();
      const b = e.target.closest('[data-k]'); if (!b) return;
      const k = b.dataset.k; close();
      setTimeout(() => { if (k === 'vip') openShopVip(); else if (k === 'code') { fire('me'); setTimeout(() => { const r = q('.gzmp-redeem[data-redeem]'); if (r) r.click(); }, 350); } else fire(k); }, 180);
    });
    return dr;
  }
  function paintDrawer() {
    const v = vipOn(), a = q('.gzhb-drawer', drawer());
    const li = (k, ic, t) => '<button type="button" class="gzhb-li" data-k="' + k + '">' + ic + '<span>' + t + '</span>' + IC.chev.replace('<svg', '<svg class="gzhb-ch"') + '</button>';
    a.innerHTML = '<div class="gzhb-dh"><b>菜单</b><button type="button" class="gzhb-x" aria-label="关闭">×</button></div>' +
      (v ? '<button type="button" class="gzhb-vc" data-k="vc">' + VIP_BADGE + '<span><b>会员中心</b><small>还剩 ' + daysLeft() + ' 天 · 看看今天的权益</small></span>' + IC.chev.replace('<svg', '<svg class="gzhb-ch"') + '</button>'
         : '<button type="button" class="gzhb-vc is-off" data-k="vip">' + VIP_BADGE + '<span><b>开通会员</b><small>签到 ×1.5 · 外观 9 折</small></span>' + IC.chev.replace('<svg', '<svg class="gzhb-ch"') + '</button>') +
      '<div class="gzhb-g">' + li('me', IC.me, '我的') + li('shop', IC.shop, '商店') + li('code', IC.code, '兑换码') + li('tut', IC.tut, '新手教程') + li('set', IC.set, '设置') + '</div>';
  }
  function open() { paintDrawer(); const w = drawer(); requestAnimationFrame(() => w.classList.add('gzhb-open')); }
  function close() { if (dr) dr.classList.remove('gzhb-open'); }
  function paintB(cv) {
    let b = q('.gzhb-mbtn', cv);
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'gzhb-mbtn'; b.setAttribute('aria-label', '菜单'); b.innerHTML = IC.menu; b.addEventListener('click', open); cv.appendChild(b); }
    b.classList.toggle('is-vip', vipOn());
  }

  function paintC(cv) {
    const f = foot(); if (!f) return;
    let bar = q('.gzhb-bar', f.parentNode);
    const v = vipOn();
    if (!v) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('button'); bar.type = 'button'; bar.className = 'gzhb-bar'; bar.addEventListener('click', () => fire('vc')); f.parentNode.insertBefore(bar, f); }
    const html = VIP_BADGE + '<b>会员中心</b><small>还剩 ' + daysLeft() + ' 天</small>' + IC.chev.replace('<svg', '<svg class="gzhb-ch"');
    if (bar.dataset.h !== html) { bar.dataset.h = html; bar.innerHTML = html; }
  }

  let busy = false;
  function tick() {
    if (busy) return; busy = true;
    requestAnimationFrame(() => {
      busy = false;
      const cv = q('#gzCover'); if (!cv) return;
      cv.classList.add('gzhub-' + M);
      if (M === 'a') paintA(cv); else if (M === 'b') paintB(cv); else paintC(cv);
    });
  }
  const go = () => { tick(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
