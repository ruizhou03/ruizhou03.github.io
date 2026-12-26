/* 拱猪主页面入口改版预览（2026-12-13 用户：主页底下「商店 / 会员中心 / 新手教程 / 设置」都是下划线小字，太低调；
 * 会员要有明显的入口。想看几种方向）。a 已默认上线（?gzhub=0 回旧），b / c 带 ?gzhub= 预览；由 index.html 加载，不改原来的按钮，只把它们藏起来、新入口点了转给原按钮。
 *  a 图标一排：底下那行字换成一排圆图标（图标 + 小字），会员多一枚黑金「会员」图标排第一
 *  b 菜单抽屉：右上角一颗「≡」，所有入口收进右侧抽屉；抽屉顶上会员是黑金会员卡、非会员是「开通会员」
 *  c 会员金条：底下文字照旧（会员中心那条拿掉），会员在单机 / 联机下面多一条黑金横条（会员 · 还剩 N 天 ›）
 * 小字体：这里的新字（菜单、兑换码、还剩、天…）主页面小字体里没有，上线前要重截字体（scripts/gongzhu-fonts.py） */
(function () {
  'use strict';
  // 2026-12-13 用户说上线：a（图标一排）设默认，?gzhub=0 回旧版文字链；2026-12-15 用户定为最终，落选的 b（菜单抽屉）/ c（会员金条）已删
  if (/[?&]gzhub=0/.test(location.search)) return;
  const INK = '#1d1b18', RED = '#b4392c';
  /* 2026-12-16 用户：进度条还在跑，底下这排图标就先冒出来了（它是另插的一行，不归 coverStep 管）。
   * 改成跟「单机 / 联机」同进退：这排也标 data-cover-step="main"，加载完一起出现，并一起淡入。?gzsync=0 回旧 */
  const SYNC = !/[?&]gzsync=0/.test(location.search);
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
  // 会员标识（2026-12-22 用户：原来那个图标不明不白）：黑金菱形 + 金猪鼻，同 gongzhu-pig.js vip()；按钮上小，去掉里面那圈细线
  const vipG = (id, a, b, c) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>';
  const VIP_IC = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs>' + vipG('gzhbK', '#4a4036', '#211c17', '#0f0d0b') + vipG('gzhbG', '#f6e2a6', '#d0a245', '#9a7222') + '</defs>' +
    '<rect x="7" y="7" width="26" height="26" rx="5" transform="rotate(45 20 20)" fill="url(#gzhbK)" stroke="url(#gzhbG)" stroke-width="2.4"/><ellipse cx="20" cy="20.2" rx="8.2" ry="6" fill="url(#gzhbG)"/>' +
    '<ellipse cx="17.1" cy="20.2" rx="1.6" ry="2.4" fill="#211c17"/><ellipse cx="22.9" cy="20.2" rx="1.6" ry="2.4" fill="#211c17"/></svg>';
  const shopD = () => { try { return JSON.parse(localStorage.getItem('gz.shop.v1') || '{}') || {}; } catch (_) { return {}; } };
  const vipOn = () => { const d = shopD(); return !!(d.vip && d.vip > (window.GZClock || Date).now()); };
  const css = document.createElement('style');
  css.textContent = `
.gzhub-a .gzme-foot > .gz-cover-link:not([data-cover="exit"]) { display: none !important; }
/* a 图标一排 */
.gzhb-row { display: flex; justify-content: center; gap: 22px; margin-top: 10px; width: 100%; }
.gzhb-it { appearance: none; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; color: ${INK}; font: inherit; font-size: 12.5px; letter-spacing: .08em; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzhb-it i { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: #fffdf8; border: 1.3px solid ${INK}; box-shadow: 0 2px 0 ${INK}; transition: transform .1s; }
.gzhb-it i svg { width: 23px; height: 23px; }
.gzhb-it:active i { transform: translateY(2px); box-shadow: none; }
.gzhb-it span { color: rgba(29,27,24,.78); }
.gzhb-it.is-vip i svg { width: 34px; height: 34px; }
${SYNC ? `#gzCover .gz-cover-btns[data-cover-step="main"]:not([hidden]), #gzCover .gzhb-row:not([hidden]) { animation: gzhbIn .32s ease-out both; }
@keyframes gzhbIn { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { #gzCover .gz-cover-btns[data-cover-step="main"], #gzCover .gzhb-row { animation: none !important; } }` : ''}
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
  function paintA(cv) {
    const f = foot(); if (!f) return;
    let row = q('.gzhb-row', f.parentNode);
    if (!row) { row = document.createElement('div'); row.className = 'gzhb-row'; if (SYNC) { row.dataset.coverStep = 'main'; row.hidden = f.hidden; } f.parentNode.insertBefore(row, f);   // 排在原来那行前面：「返回百宝奇巧」（从百宝奇巧进来才有）留在图标下面
      row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) fire(b.dataset.k); }); }
    const v = vipOn(), sig = String(v);
    if (row.dataset.sig === sig) return; row.dataset.sig = sig;
    const it = (k, ic, t, cls) => '<button type="button" class="gzhb-it' + (cls ? ' ' + cls : '') + '" data-k="' + k + '"><i>' + ic + '</i><span>' + t + '</span></button>';
    row.innerHTML = it('vc', VIP_IC, '会员', 'is-vip') + it('shop', IC.shop, '商店') + it('tut', IC.tut, '教程') + it('set', IC.set, '设置');
  }

  let busy = false;
  function tick() {
    if (busy) return; busy = true;
    requestAnimationFrame(() => {
      busy = false;
      const cv = q('#gzCover'); if (!cv) return;
      cv.classList.add('gzhub-a');
      paintA(cv);
    });
  }
  const go = () => { tick(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
