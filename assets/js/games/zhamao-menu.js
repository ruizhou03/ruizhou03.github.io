/* 百变小咪 · 主页面菜单（2026-12-26，照拱猪 gongzhu-mn-pv.js：用户在拱猪那边说「菜单的位置，以及将原先个人档案的几个 block 拆分出来的设计」都迁过来）
 * 预览开关 ?zmmn=b（默认不加载，主页面照旧）；清单和编号在 docs/LESSONS-from-gongzhu.md 第五节 M1–M6、M8。
 * 主页面：左上「≡」+ 余额（点开是流水）；右上签到、任务（红数字 = 有几样可领），商店还在内测，只给站长多一颗。
 * 菜单 = 从左边滑出的半页：头像名字（点了改）→ 战绩 | 勋章 | 流水三格 → 签到、任务、商店 → 教程、设置、兑换码 → 最底下切换账号（已登录才有）。
 *   点右边空白 / 往左推 / 再点左上那颗（开着时是「×」）都收起。每一条都转给原来的入口，不另写一套。
 * 「猫咪档案」拆成五页（zhamao-profile.js open('sign' / 'task' / 'led' / 'stat' / 'medal')）。
 * 返回（M5）：从菜单进的整页，点返回以后菜单还开着（原样摆着、不再滑一次）；从右上角 / 余额进的，返回回主页面。
 *   教程、设置、兑换码是弹窗：叠在菜单上面，菜单不动；教程开打（封面收起）菜单跟着撤。
 * 图标都从 zhamao-icons.js（ZMIC）取：对照表用户还没定，个别图标之后可能换，这里别写死。 */
(function (root) {
  'use strict';
  if (!/[?&]zmmn=b\b/.test(location.search)) return;
  const INK = '#1d1b18';
  const I = () => root.ZMIC;
  const ic = (k) => (I() ? I().svg(k) : '');
  const W = () => root.ZhamaoWallet || null, P = () => root.ZhamaoProfile || null, B = () => root.ZhamaoBeta || null;
  const q = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MENU = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5.5 7.5h13M5.5 12h13M5.5 16.5h13"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
/* 底下那行小字链接（新手教程 · 设置）和内测的「商店」都挪进菜单 / 右上角了：留着元素给菜单点，只是不显示（「返回百宝奇巧」照旧） */
#zmCover .zm-cover-foot > .zm-cover-link:not([data-cover="exit"]) { display: none !important; }
#zmCover .zm-cover-foot:not(:has(> .zm-cover-link:not([hidden]):not([data-cover="tutorial"]):not([data-cover="settings"]):not([data-zbshop]))) { display: none !important; }
/* 矮手机竖屏：标题别顶到右上角「签到 / 任务」那两行字（原来只有左上一颗胶囊，标题可以贴得更上） */
@media (orientation: portrait) { #zmCover:not(.is-loading) { padding-top: max(80px, calc(50 * var(--svh, 1vh) - (var(--mw) * 1.4 + 300px) / 2)); } }
/* 左上「≡」：和余额胶囊一样高 */
.zmmn-btn { position: absolute; z-index: 6; left: calc(env(safe-area-inset-left, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); width: 42px; height: 42px; padding: 0; border-radius: 50%;
  display: grid; place-items: center; border: 1.5px solid ${INK}; background: #fffdf8; box-shadow: 0 2px 0 ${INK}; color: ${INK}; cursor: pointer; -webkit-tap-highlight-color: transparent; box-sizing: border-box; transition: opacity .3s; }
.zmmn-btn::before { content: ''; position: absolute; inset: -8px; border-radius: 50%; }
.zmmn-btn svg { width: 24px; height: 24px; display: block; }
.zmmn-btn:active { transform: translateY(2px); box-shadow: none; }
.zmmn-btn.is-x { position: fixed; z-index: 34; }
#zmCover.is-loading :is(.zmmn-btn, .zmmn-row) { opacity: 0; pointer-events: none; }
.zmmn-n { /* 样子统一在 zhamao.css「红数字」那节（.zm-badge） */ }
.zmmn-row i .zmmn-n { position: absolute; top: -5px; right: -6px; box-shadow: 0 0 0 2.5px #f3eee3; }
/* 余额胶囊：挪到「≡」右边、一样高；红数字搬到签到 / 任务上 */
#zmCover .zmw-chip { left: calc(env(safe-area-inset-left, 0px) + 64px); height: 42px; box-sizing: border-box; padding: 0 14px 0 10px; font-size: 16px; }
#zmCover .zmw-chip .zmw-dot { display: none !important; }
/* 右上「签到」「任务」（站长多「商店」）：和左上同一行、一样高 */
.zmmn-row { position: absolute; z-index: 5; right: calc(env(safe-area-inset-right, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); display: flex; gap: 11px; transition: opacity .3s; }
.zmmn-row button { appearance: none; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 5px; color: ${INK}; font: 12px/1.2 'ZM Serif', 'Songti SC', 'Noto Serif SC', serif; letter-spacing: .08em; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.zmmn-row button > i { position: relative; box-sizing: border-box; width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: #fffdf8; border: 1.5px solid ${INK}; box-shadow: 0 2px 0 ${INK}; font-style: normal; }
.zmmn-row button > i > svg { width: 22px; height: 22px; display: block; }
.zmmn-row button:active > i { transform: translateY(2px); box-shadow: none; }
.zmmn-row span { color: rgba(29,27,24,.78); padding-left: .08em; }
/* 窄手机 / 余额位数多：一行摆不下就都收一号（paint 里量） */
#zmCover.zmmn-tight .zmmn-btn, #zmCover.zmmn-tight .zmmn-row button > i { width: 38px; height: 38px; }
#zmCover.zmmn-tight .zmmn-row { gap: 7px; right: calc(env(safe-area-inset-right, 0px) + 10px); }
#zmCover.zmmn-tight .zmmn-btn { left: calc(env(safe-area-inset-left, 0px) + 10px); }
#zmCover.zmmn-tight .zmw-chip { left: calc(env(safe-area-inset-left, 0px) + 54px); height: 38px; padding: 0 10px 0 7px; font-size: 14.5px; }
/* 菜单：左边滑出的抽屉。左上那颗留在原处、变成「×」 */
.zmmn-bg { position: fixed; inset: 0; z-index: 32; background: rgba(29,27,24,.3); animation: zmmnIn .18s ease-out both; }
@keyframes zmmnIn { from { opacity: 0; } }
.zmmn { position: fixed; z-index: 33; left: 0; top: 0; bottom: 0; width: min(76%, 312px); box-sizing: border-box; background: #fffdf8; color: ${INK}; border: solid ${INK}; border-width: 0 2px 0 0; border-radius: 0 24px 24px 0;
  font-family: 'ZM Serif', 'Songti SC', 'STSong', 'Noto Serif SC', serif; box-shadow: 10px 0 30px rgba(29,27,24,.16); touch-action: pan-y; animation: zmmnDr .28s cubic-bezier(.22,.8,.3,1) both; text-align: left; }
@keyframes zmmnDr { from { transform: translateX(-104%); } }
.zmmn:focus { outline: none; }
.zmmn.is-now, .zmmn-bg.is-now { animation: none; }   /* 从整页返回：菜单原样摆在底下，不再滑一次 */
/* 收起用动画、不用过渡（同拱猪 gongzhu-mn-pv.js，2026-12-27 刁钻测试第四十七轮）：滑进来那段停在最后一帧（both），谷歌内核就不给同一个属性做过渡，菜单会一下子消失 */
.zmmn.is-off { animation: zmmnOut .22s cubic-bezier(.4,0,.8,.5) both; transform: translateX(-104%); pointer-events: none; }
.zmmn-bg.is-off { animation: zmmnDim .2s ease both; opacity: 0; pointer-events: none; }
@keyframes zmmnOut { from { transform: translateX(var(--x, 0)); } }
@keyframes zmmnDim { from { opacity: var(--o, 1); } }
.zmmn * { box-sizing: border-box; }
.zmmn-in { height: 100%; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column;
  padding: calc(env(safe-area-inset-top, 0px) + 26px) 14px calc(env(safe-area-inset-bottom, 0px) + 16px) calc(env(safe-area-inset-left, 0px) + 14px); }
.zmmn button { appearance: none; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; width: 100%; border-radius: 12px; -webkit-tap-highlight-color: transparent; }
.zmmn button:active { background: #ebe5d8; }
.zmmn button:focus-visible { outline: 2px solid #b4392c; outline-offset: -2px; }
.zmmn hr { flex: none; border: 0; border-top: 1px solid rgba(29,27,24,.14); margin: 8px 12px; }
.zmmn-hd { flex: none; display: flex; flex-direction: column; align-items: center; }
.zmmn .zmmn-me { flex: none; width: auto; max-width: calc(100% - 70px); display: flex; flex-direction: column; align-items: center; gap: 9px; padding: 4px 16px 8px; text-align: center; }
.zmmn-avw > i { flex: none; width: 76px; height: 76px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font: 900 28px 'ZM Serif', serif; font-style: normal; }
.zmmn-avw > i svg { width: 100%; height: 100%; display: block; }
.zmmn-avw { position: relative; flex: none; display: grid; }
.zmmn-avw.has-fr { margin-bottom: 4px; }   /* 挂坠（铃铛）探到脚下，别碰着名字 */
.zmmn-avw > svg { position: absolute; inset: -11%; width: 122%; height: 122%; overflow: visible; pointer-events: none; }
.zmmn-me > span { max-width: 100%; }
.zmmn-me b { display: block; padding-left: 21px; font-size: 19px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.zmmn-me b svg { width: 15px; height: 15px; margin: 0 0 -1px 6px; color: rgba(29,27,24,.45); }
.zmmn .zmmn-login { flex: none; width: auto; margin: 2px 0 4px; padding: 0 16px; font-size: 14px; font-weight: 700; line-height: 30px; border-radius: 16px; border: 1.4px solid #b4392c; color: #b4392c; text-align: center; }
.zmmn-hd + hr { margin-top: 10px; }
.zmmn-tl { flex: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 0 4px; }
.zmmn .zmmn-tl button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 9px 0 8px; }
.zmmn-tl svg { width: 27px; height: 27px; display: block; }
.zmmn-tl b { font-size: 14px; font-weight: 700; letter-spacing: .06em; padding-left: .06em; }
.zmmn-ls { flex: 1 0 auto; display: flex; flex-direction: column; }
.zmmn .zmmn-it { flex: none; display: grid; grid-template-columns: 24px 1fr auto; align-items: center; gap: 15px; min-height: 54px; padding: 0 12px; }
.zmmn hr.is-end { margin-top: auto; }
.zmmn-it > svg { width: 25px; height: 25px; display: block; justify-self: center; }
.zmmn-it b { font-size: 17px; font-weight: 700; letter-spacing: .06em; }
@media (max-height: 740px) { .zmmn .zmmn-it { min-height: 46px; } }
@media (max-width: 340px), (max-height: 600px) { .zmmn .zmmn-it { min-height: 40px; } }
@media (max-height: 600px) { .zmmn-in { padding-top: 14px; } .zmmn-avw > i { width: 60px; height: 60px; } .zmmn .zmmn-me { gap: 5px; } .zmmn hr, .zmmn-hd + hr { margin: 5px 12px; } .zmmn .zmmn-tl button { gap: 3px; padding: 5px 0; } }
@media (max-height: 520px) { .zmmn-in { padding-top: 10px; padding-bottom: 8px; } .zmmn-hd { flex-direction: row; justify-content: center; gap: 8px; padding-left: 40px; } .zmmn .zmmn-me { flex-direction: row; padding: 0; max-width: 70%; text-align: left; } .zmmn-avw > i { width: 46px; height: 46px; } .zmmn .zmmn-me b { padding-left: 0; } .zmmn hr, .zmmn-hd + hr { margin: 4px 12px; } }
@media (prefers-reduced-motion: reduce) { .zmmn, .zmmn-bg { animation: none !important; } }
`;
  document.head.appendChild(css);

  const cover = () => q('#zmCover'), foot = () => q('#zmCover .zm-cover-foot');
  const authed = () => !!(root.SiteAuth && root.SiteAuth.isLoggedIn && root.SiteAuth.isLoggedIn());
  const shopOn = () => !!(B() && B().on && B().openShop);   // 商店还在内测：只有站长（内测开着）才有
  /* 有几样可领：签到 = 今天还没签；任务 = 今日首胜待领 + 做完没领的任务（和左上角原来那个红数字同一套算法，拆成两份） */
  function news() {
    const s = W() && W().state ? W().state() : null;
    if (!s || s.bal == null) return { sign: 0, task: 0 };
    const t = W().today();
    let task = s.fw && s.fw.ready ? 1 : 0;
    if (s.tasksDay === t) Object.values(s.tasks || {}).forEach((x) => { if (x && !x.got && x.goal && x.v >= x.goal) task++; });
    return { sign: (s.ck !== t ? 1 : 0) + (s.bx ? 1 : 0), task };   // bx：签到罐头还没开（签到页那个对话加的，服务器部署前恒 false）
  }
  const badge = (n) => (n ? '<em class="zmmn-n">' + n + '</em>' : '');
  const hit = (b) => { if (b) b.click(); };
  const page = (v, fromMenu) => { const pf = P(); if (pf && pf.open) pf.open(v, fromMenu ? { onBack: () => { const cv = cover(); if (cv && !cv.hidden) openMenu(true); } } : null); };
  const PAGE = { sign: 1, task: 1, led: 1, stat: 1, medal: 1 };   // 整页滑进来的：等它盖住了再撤菜单；其余（改名、教程问、设置、兑换码、商店）是弹窗或别的整页，叠在菜单上面
  const GO = {
    me: () => { const pf = P(); if (pf && pf.edit) pf.edit(() => paint()); },
    login: () => { const pf = P(); if (pf && pf.login) pf.login(); },
    sign: (m) => page('sign', m), task: (m) => page('task', m), led: (m) => page('led', m), stat: (m) => page('stat', m), medal: (m) => page('medal', m),
    shop: () => { if (shopOn()) B().openShop(); },
    tut: () => { close(); hit(q('[data-cover="tutorial"]', foot())); },   // 教程问一下就开打：菜单先收
    set: () => hit(q('[data-cover="settings"]', foot())),
    code: () => { if (root.ZhamaoRedeem) root.ZhamaoRedeem.open(''); },
    sw: () => { if (root.ZhamaoSw && root.ZhamaoSw.open) { root.ZhamaoSw.open(); return; } const A = root.SiteAuth; close(); if (A && A.logout) Promise.resolve(A.logout()).then(() => { if (A.openLogin) A.openLogin(); }); },
  };

  const headHtml = () => {
    const f = P() && P().face ? P().face() : { nick: '我', face: '' };
    /* 买来的头像框也套在菜单顶上的头像外面（2026-12-26，照拱猪刁钻测试第十一轮 102 条）：档案拆成几页以后，除了牌桌和商店，这里是最常看到自己头像的地方 */
    const B = root.ZhamaoBeta, FR = root.ZhamaoFrames, fid = B && B.data && (B.data().use || {}).frame;
    const frame = fid && fid !== 'none' && FR && FR.SVG && FR.SVG[fid] ? FR.clipped(FR.SVG[fid]) : '';
    return '<button type="button" class="zmmn-me" data-k="me" aria-label="改名字和头像"><span class="zmmn-avw' + (frame ? ' has-fr' : '') + '"><i>' + f.face + '</i>' + frame + '</span><span><b>' + esc(f.nick) + ic('pen') + '</b></span></button>' +
      (authed() ? '' : '<button type="button" class="zmmn-login" data-k="login">' + (W() && W().moved && W().moved() ? '登录接着玩' : '登录保存') + '</button>');   // 游客：小鱼干只存在这台设备，登录了换设备也在
  };

  let btn = null, pan = null, bg = null, row = null, head = null, headSig = '', fitSig = '', top0 = 0, chipWired = null;
  function close(slow) {
    if (!pan) return;
    const p = pan, b = bg; pan = bg = null;
    btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('is-x'); paint();
    setTimeout(() => {
      p.style.setProperty('--x', (parseFloat(getComputedStyle(p).transform.split(',')[4]) || 0) + 'px'); b.style.setProperty('--o', getComputedStyle(b).opacity);
      p.classList.add('is-off'); b.classList.add('is-off');
      setTimeout(() => { p.remove(); b.remove(); }, 230);
    }, slow ? 330 : 0);
  }
  function openMenu(now) {   // now：从整页返回，直接摆好、不滑
    if (pan) { close(); return; }
    const n = news(), it = (k, t, x) => '<button type="button" class="zmmn-it" data-k="' + k + '">' + ic(k === 'sw' ? 'acct' : k) + '<b>' + t + '</b>' + (x || '') + '</button>', tl = (k, t) => '<button type="button" data-k="' + k + '">' + ic(k) + '<b>' + t + '</b></button>';
    bg = document.createElement('div'); bg.className = 'zmmn-bg';
    pan = document.createElement('div'); pan.className = 'zmmn'; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', '菜单');
    pan.innerHTML = '<div class="zmmn-in"><div class="zmmn-hd">' + headHtml() + '</div><hr>' +
      '<div class="zmmn-tl">' + tl('stat', '战绩') + tl('medal', '勋章') + tl('led', '流水') + '</div><hr>' +
      '<div class="zmmn-ls">' + it('sign', '签到', badge(n.sign)) + it('task', '任务', badge(n.task)) + (shopOn() ? it('shop', '商店') : '') + '<hr>' +
      it('tut', '教程') + it('set', '设置') + it('code', '兑换码') + (authed() || root.ZhamaoSw ? '<hr class="is-end">' + it('sw', '切换账号') : '') + '</div></div>';   // 「切换账号」沉在最底下：少用，不和天天点的混在一起
    if (now) { bg.classList.add('is-now'); pan.classList.add('is-now'); }
    const cv = cover(); cv.append(bg, pan);
    if (now) pan.firstChild.scrollTop = top0;
    head = pan.querySelector('.zmmn-hd'); headSig = headHtml();
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-x'); paint(); drag(pan);
    bg.addEventListener('click', () => close());
    pan.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (PAGE[k]) { top0 = pan.firstChild.scrollTop; close(true); } GO[k](true); });
    pan.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); btn.focus(); return; }
      const bs = [...pan.querySelectorAll('button')], i = bs.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); }
    });
    if (now) { pan.tabIndex = -1; pan.focus({ preventScroll: true }); } else pan.querySelector('button').focus({ preventScroll: true });
  }
  // 教程开打 / 开局（封面收起）：菜单跟着撤
  function drop() { if (!pan) return; const p = pan, b = bg; pan = bg = null; btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('is-x'); p.remove(); b.remove(); paint(); }

  // 抽屉跟着手指往左推；推过四分之一、或甩得快就收起，不然弹回去
  function drag(p) {
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, on = 0;
    p.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); dx = 0; on = 0; }, { passive: true });
    p.addEventListener('touchmove', (e) => {
      const t = e.touches[0], ax = t.clientX - x0, ay = t.clientY - y0;
      if (!on && Math.hypot(ax, ay) > 8) { on = Math.abs(ax) > Math.abs(ay) ? 1 : -1; if (on > 0) { p.style.animation = 'none'; p.style.transition = 'none'; } }
      if (on > 0) { dx = Math.min(0, ax); p.style.transform = 'translateX(' + dx + 'px)'; }
    }, { passive: true });
    const end = () => {
      if (on <= 0) return;
      const out = -dx > p.offsetWidth / 4 || (dx < -24 && -dx / (Date.now() - t0) > 0.5);
      p.style.transition = 'transform .2s ease-out'; p.style.transform = out ? 'translateX(-104%)' : '';
      on = 0;
      if (out && pan === p) close();
    };
    p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
  }

  function paint() {
    const cv = cover(), chip = q('#zmCover .zmw-chip');
    if (!cv) return;
    /* 在打牌（主页面藏着）就不用管菜单和红数字，主页面露出来那一下再画（2026-12-26，照拱猪刁钻测试第六轮 60 条）：
     * 以前牌桌上每动一下都触发整页的 MutationObserver 来重算 */
    if (cv.hidden && btn) return;
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'zmmn-btn'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
      cv.appendChild(btn);
      btn.addEventListener('click', () => openMenu());
      new MutationObserver(() => { if (cv.hidden) drop(); else tick(); }).observe(cv, { attributes: true, attributeFilter: ['hidden'] });
    }
    // 余额点开就是流水（钱包那边按下就预取档案，照旧）；别的模块用代码点它照旧开整份档案
    if (chip && chipWired !== chip) {
      chipWired = chip;
      chip.addEventListener('click', (e) => { if (!e.isTrusted || !P() || !P().VIEWS) return; e.stopImmediatePropagation(); page('led'); }, true);
      chip.setAttribute('aria-description', '金币流水');   // 不写 aria-label：会把里面的数盖掉，读屏听不到余额
    }
    const op = pan ? '1' : '0', n = news(), sh = shopOn() ? 's' : '';
    if (pan) { const h = headHtml(); if (h !== headSig) { headSig = h; head.innerHTML = h; } }   // 改了名字 / 头像、登上了账号：菜单头当场换
    if (btn.dataset.op !== op) { btn.dataset.op = op; btn.innerHTML = pan ? ic('close') : MENU; btn.setAttribute('aria-label', pan ? '关闭菜单' : '菜单'); }
    if (!row) {
      row = document.createElement('div'); row.className = 'zmmn-row';
      cv.appendChild(row);
      row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) GO[b.dataset.k](false); });
    }
    const sig = n.sign + '|' + n.task + sh;
    if (row.dataset.sig !== sig) {
      const bt = (k, t, x) => '<button type="button" data-k="' + k + '"><i>' + ic(k) + badge(x) + '</i><span>' + t + '</span></button>';
      row.dataset.sig = sig; fitSig = '';
      row.innerHTML = bt('sign', '签到', n.sign) + bt('task', '任务', n.task) + (sh ? bt('shop', '商店') : '');
    }
    const fs = innerWidth + '|' + (chip ? chip.textContent.length : 0) + sh;
    if (chip && fs !== fitSig && chip.offsetWidth) { fitSig = fs; cv.classList.remove('zmmn-tight'); cv.classList.toggle('zmmn-tight', chip.getBoundingClientRect().right + 8 > row.getBoundingClientRect().left); }
  }
  let busy = false;
  const tick = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; paint(); }); };
  addEventListener('resize', tick);
  const go = () => {
    tick();
    new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
    if (W() && W().onChange) W().onChange(tick);   // 签了到 / 领了任务：右上角红数字跟着变
    if (root.SiteAuth && root.SiteAuth.onChange) root.SiteAuth.onChange(tick);
  };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  root.ZhamaoMenu = { open: openMenu, close };
})(window);
