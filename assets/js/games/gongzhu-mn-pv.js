/* 拱猪主页面菜单键（2026-12-23 用户：放一个菜单键，会员 / 商店 / 教程 / 设置 + 个人档案 / 余额都挪进去，页面更清爽；个人档案里的今日任务、流水也拆出来。
 * 同日用户选「半页滑出」上线，换掉底下那排图标）
 * 主页面：左上「≡」+ 余额（点开流水）；右上「签到」「任务」（红数字 = 有几样可领；用户 12-23 要求两样分开）「会员」三颗（用户 12-22 从单机 / 联机下面挪上来，中间只剩单机 / 联机）；菜单里也各有一行：外面是快捷键，菜单是全的，用户 12-23 同意，别的入口不重复）
 * 12-25 用户同意：第三颗「会员」换成「商店」（会员、非会员都一样；菜单里的会员照旧），同日上线
 * 菜单（用户 12-23 选定）：头像名字（点了改名字头像，拱猪号点了复制；个人档案那页去掉了）→ 战绩 | 勋章 | 流水三格 → 签到、任务、会员、商店 → 教程、设置、兑换中心 → 最底下「切换账号」
 * 菜单 = 从左边滑出的半页抽屉：点右边空白 / 往左推 / 再点左上那颗（开着时是「×」）都收起。每一条都转给原来的入口，不另写一套。
 * 从菜单点进去的，返回 / 关掉以后菜单还开着（用户 2026-12-24，见 setRet）；从右上角、余额点进去的，返回还是主页面。
 * 「我的」拆成签到 / 任务 / 勋章几页在 gongzhu-me-pv.js 的 SPLIT，这里的样式只管藏掉不归那一页的卡片 */
(function () {
  'use strict';
  const INK = '#1d1b18';
  const sv = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = {
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5.5 7.5h13M5.5 12h13M5.5 16.5h13"/></svg>',
    copy: sv('<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.500 8.500V6.700a2.200 2.200 0 0 0-2.200-2.200H6.700a2.200 2.200 0 0 0-2.200 2.200v6.600a2.200 2.200 0 0 0 2.200 2.200h1.800"/>'),
    x: sv('<path d="M7 7l10 10M17 7 7 17"/>'),
  };
  const G = window.GZIC;   // 每个名称的图标都从 gongzhu-icons.js 取，别在这里另画

  const css = document.createElement('style');
  css.textContent = `
#gzCover .gzme-foot > .gz-cover-link:not([data-cover="exit"]) { display: none !important; }   /* 原来那行文字链：留着给菜单点，只留「返回百宝奇巧」 */
/* 单机 / 联机淡入 */
#gzCover .gz-cover-btns[data-cover-step="main"]:not([hidden]) { animation: gzmnIn .32s ease-out both; }
@keyframes gzmnIn { from { opacity: 0; } }
/* 左上「≡」：和余额胶囊一样高，点按范围往外多撑一圈 */
.gzmn-btn { position: absolute; z-index: 4; left: calc(env(safe-area-inset-left, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); width: 42px; height: 42px; padding: 0; border-radius: 50%;
  display: grid; place-items: center; border: 1.5px solid ${INK}; background: #fffdf8; box-shadow: 0 2px 0 ${INK}; color: ${INK}; cursor: pointer; -webkit-tap-highlight-color: transparent; box-sizing: border-box; transition: opacity .3s; }
.gzmn-btn::before { content: ''; position: absolute; inset: -8px; border-radius: 50%; }
.gzmn-btn svg { width: 24px; height: 24px; }
.gzmn-btn:active { transform: translateY(2px); box-shadow: none; }
.gz-kb-up :is(.gzmn-btn, .gzmn-row) { opacity: 0; pointer-events: none; }
.gzmn-n { font: 700 12px/18px 'GZ Num', Georgia, serif; font-style: normal; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: #d4463a; color: #fff; text-align: center; box-sizing: border-box; font-variant-numeric: lining-nums; }
.gzmn-row i .gzmn-n { position: absolute; top: -5px; right: -6px; box-shadow: 0 0 0 2.5px #f3eee3; }
/* 余额胶囊：去掉头像、挪到「≡」右边（元素还是原来那颗，别的模块要点它 / 量它） */
#gzCover .gzme-chip .gzme-av, #gzCover .gzme-chip .gzme-claim { display: none; }
#gzCover .gzme-chip { left: calc(env(safe-area-inset-left, 0px) + 64px); height: 42px; padding: 0 15px 0 10px; }
#gzCover .gzme-chip .gzme-coin { width: 22px; height: 22px; }
/* 右上「签到」「任务」「会员」：和左上「≡」、余额同一行、一样高 */
.gzmn-row { position: absolute; z-index: 2; right: calc(env(safe-area-inset-right, 0px) + 12px); top: calc(env(safe-area-inset-top, 0px) + 12px); display: flex; gap: 11px; transition: opacity .3s; }
.gzmn-row button { appearance: none; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 5px; color: ${INK}; font: inherit; font-size: 12px; letter-spacing: .08em; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzmn-row button > i { position: relative; box-sizing: border-box; width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: #fffdf8; border: 1.5px solid ${INK}; box-shadow: 0 2px 0 ${INK}; transition: transform .1s; font-style: normal; }
.gzmn-row button > i > svg { width: 22px; height: 22px; }
.gzmn-row button[data-k="vc"] > i > svg { width: 32px; height: 32px; }
.gzmn-row button:active > i { transform: translateY(2px); box-shadow: none; }
.gzmn-row span { color: rgba(29,27,24,.78); }
/* 窄手机 / 余额位数多：一行摆不下「≡ + 余额 + 三颗」就都收一号（paint 里量） */
#gzCover.gzmn-tight .gzmn-btn, #gzCover.gzmn-tight .gzmn-row button > i { width: 38px; height: 38px; }
#gzCover.gzmn-tight .gzmn-row { gap: 7px; right: calc(env(safe-area-inset-right, 0px) + 10px); }
#gzCover.gzmn-tight .gzmn-btn { left: calc(env(safe-area-inset-left, 0px) + 10px); }
#gzCover.gzmn-tight .gzme-chip { left: calc(env(safe-area-inset-left, 0px) + 54px); height: 38px; padding: 0 10px 0 7px; }
#gzCover.gzmn-tight .gzme-chip b { font-size: 15px; }
#gzCover.gzmn-tight .gzme-chip .gzme-coin { width: 19px; height: 19px; }
@media (max-width: 350px) { .gzmn-row { gap: 8px; right: 8px; } .gzmn-row button > i { width: 38px; height: 38px; } }   /* 窄屏、余额七位数也不撞上 */
/* 菜单：左边滑出的抽屉。左上那颗留在原处、变成「×」 */
.gzmn-btn.is-x { z-index: 6; }
.gzmn-bg { position: absolute; inset: 0; z-index: 3; background: rgba(29,27,24,.3); animation: gzmnIn .18s ease-out both; }
.gzmn { position: absolute; z-index: 5; left: 0; top: 0; bottom: 0; width: min(76%, 312px); box-sizing: border-box; background: #fffdf8; color: ${INK}; border: solid ${INK}; border-width: 0 2.2px 0 0; border-radius: 0 24px 24px 0;
  box-shadow: 10px 0 30px rgba(29,27,24,.16); touch-action: pan-y; animation: gzmnDr .28s cubic-bezier(.22,.8,.3,1) both; }
@keyframes gzmnDr { from { transform: translateX(-104%); } }
.gzmn:focus { outline: none; }
.gzmn.is-now, .gzmn-bg.is-now { animation: none; }   /* 从整页返回：菜单原样摆在底下，不再滑一次 */
/* 收起也用动画、不用过渡（2026-12-27 刁钻测试第四十七轮）：滑进来那段停在最后一帧（both），谷歌内核就不给同一个属性做过渡，菜单会一下子消失。
 * --x / --o 是收的那一刻停在哪儿，没滑完就收也从原地走；手指推走的那次行内写了 animation: none，还是走过渡 */
.gzmn.is-off { animation: gzmnOut .22s cubic-bezier(.4,0,.8,.5) both; transform: translateX(-104%); pointer-events: none; }
.gzmn-bg.is-off { animation: gzmnDim .2s ease both; opacity: 0; pointer-events: none; }
@keyframes gzmnOut { from { transform: translateX(var(--x, 0)); } }
@keyframes gzmnDim { from { opacity: var(--o, 1); } }
.gzmn-in { height: 100%; box-sizing: border-box; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column;
  padding: calc(env(safe-area-inset-top, 0px) + 26px) 14px calc(env(safe-area-inset-bottom, 0px) + 16px) calc(env(safe-area-inset-left, 0px) + 14px); }
.gzmn button { appearance: none; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; width: 100%; box-sizing: border-box; border-radius: 12px; -webkit-tap-highlight-color: transparent; }
.gzmn button:active { background: #ebe5d8; }
.gzmn button:focus-visible { outline: 2px solid #b4392c; outline-offset: -2px; }
.gzmn hr { flex: none; border: 0; border-top: 1px solid rgba(29,27,24,.14); margin: 8px 12px; }
.gzmn .gzmn-me { flex: none; width: auto; max-width: calc(100% - 84px); align-self: center; display: flex; flex-direction: column; align-items: center; gap: 9px; padding: 4px 18px 8px; text-align: center; }
.gzmn-me > i { flex: none; width: 76px; height: 76px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font-style: normal; font-weight: 700; box-sizing: border-box; }
.gzmn-me > i svg { width: 100%; height: 100%; display: block; }
.gzmn-me > span { max-width: 100%; }
.gzmn-me b { display: block; padding-left: 21px; font-size: 19px; line-height: 1.35; white-space: nowrap; }
.gzmn-me b svg { width: 15px; height: 15px; margin: 0 0 -1px 6px; color: rgba(29,27,24,.45); }   /* 小笔：改名字和头像 */
.gzmn-me.is-guest b { padding-left: 13px; }
.gzmn-me.is-guest b svg { display: none; }
.gzmn-me.is-guest b::after { content: ''; display: inline-block; width: 6px; height: 6px; margin: 0 0 3px 7px; border: solid rgba(29,27,24,.42); border-width: 1.6px 1.6px 0 0; transform: rotate(45deg); }   /* 游客没登录改不了名：点了去登录 */
.gzmn .gzmn-gid { flex: none; align-self: center; width: auto; display: flex; align-items: center; gap: 4px; margin-top: -9px; padding: 3px 10px 5px; font-size: 12.5px; line-height: 1.4; color: rgba(29,27,24,.55); font-variant-numeric: lining-nums; }
.gzmn-gid i { display: grid; place-items: center; width: 14px; height: 14px; }
.gzmn-gid svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.gzmn .gzmn-gid.is-ok { color: #3f7a52; }
.gzmn .gzmn-re { flex: none; align-self: center; width: auto; margin-top: 5px; padding: 0 16px; font-size: 14px; font-weight: 700; line-height: 30px; border-radius: 16px; border: 1.4px solid #b4392c; color: #b4392c; }   /* 登录掉了才有 */
.gzmn-me.is-vip > i { border-color: #c9962f; box-shadow: 0 0 0 1.5px #fffdf8, 0 0 0 2.8px #d9b45c; }
/* 头像框：框比头像大一圈套在外面，头像自己的墨边和会员金圈就不画了 */
.gzmn .gzmn-me > i.has-fr { position: relative; overflow: visible; border: 0; box-shadow: none; margin: 4px 8px 6px; }
.gzmn-me > i.has-fr > svg:first-child { border-radius: 50%; }
.gzmn-me > i.has-fr > .gzsh-frame { position: absolute; inset: -11%; width: 122%; height: 122%; }
.gzmn-me.is-vip b { color: #a57a1f; }
.gzmn-hd { flex: none; display: flex; flex-direction: column; }
.gzmn-hd + hr { margin-top: 10px; }
.gzmn-ls { flex: 1 0 auto; display: flex; flex-direction: column; }
.gzmn .gzmn-it { flex: none; display: grid; grid-template-columns: 24px 1fr auto; align-items: center; gap: 15px; min-height: 54px; padding: 0 12px; }
.gzmn hr.is-end { margin-top: auto; }
.gzmn-it > svg { width: 25px; height: 25px; display: block; justify-self: center; }
.gzmn-it b { font-size: 17px; font-weight: 700; letter-spacing: .06em; }
.gzmn-it[data-k="vc"] > svg { width: 35px; height: 35px; margin: 0 -5px; }   /* 黑金菱形四边有留白，画大些才和别的图标一样大 */
.gzmn-tl { flex: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 0 4px; }
.gzmn .gzmn-tl button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 9px 0 8px; }
.gzmn-tl svg { width: 27px; height: 27px; display: block; }
.gzmn-tl b { font-size: 14px; font-weight: 700; letter-spacing: .06em; padding-left: .06em; }
.gzmn-it small { font-size: 13px; color: #a57a1f; font-variant-numeric: lining-nums; }
@media (max-height: 740px) { .gzmn .gzmn-it { min-height: 46px; } }
/* 矮手机（iPhone SE、微信里的小屏）收紧，「切换账号」不用滑就看得见；以前只管到 600，601～687 要滑几十像素才有它（2026-12-26 刁钻测试） */
@media (max-height: 690px) { .gzmn-in { padding-top: 14px; padding-bottom: 8px; } }
@media (max-width: 340px), (max-height: 665px) { .gzmn .gzmn-it { min-height: 40px; } }
@media (max-height: 665px) { .gzmn-me > i { width: 60px; height: 60px; } .gzmn .gzmn-me { gap: 5px; } .gzmn hr, .gzmn-hd + hr { margin: 5px 12px; } .gzmn .gzmn-tl button { gap: 3px; padding: 5px 0; } }
@media (max-height: 576px) { .gzmn-me > i { width: 50px; height: 50px; } .gzmn .gzmn-it { min-height: 38px; } .gzmn hr, .gzmn-hd + hr { margin: 4px 12px; } }
@media (max-height: 520px) { .gzmn-in { padding-top: 10px; } .gzmn-hd { flex-direction: row; align-items: center; justify-content: center; padding-left: 36px; } .gzmn .gzmn-me { flex-direction: row; padding: 0; max-width: 62%; text-align: left; } .gzmn-me > i { width: 46px; height: 46px; } .gzmn .gzmn-me b { padding-left: 0; } .gzmn .gzmn-gid { margin: 0; padding: 3px 4px 3px 8px; } .gzmn-hd:has(.gzmn-re) { flex-wrap: wrap; } .gzmn hr, .gzmn-hd + hr { margin: 4px 12px; } }
@media (prefers-reduced-motion: reduce) { .gzmn, .gzmn-bg, #gzCover .gz-cover-btns[data-cover-step="main"] { animation: none !important; } }

/* 「我的」拆开（gongzhu-me-pv.js SPLIT）：各留各的卡片；顶栏右边 = 余额（同商店 / 会员中心），「商店」「兑换」两颗都在菜单里了 */
.gzmp.is-v-task .gzmp-in > .gzmp-card:not(.gzid-nb, .gzmp-sign), .gzmp.is-v-sign .gzmp-in > .gzmp-card:not(.gzmp-sign), .gzmp:is(.is-v-sign, .is-v-task, .is-v-medal) .gzmp-top .gzmp-redeem { display: none !important; }
.gzmp.is-v-medal .gzmp-in > .gzmp-card:not(:has(.gzmp-wall2)) { display: none !important; }   /* 单独一条：带 :has 的写进同一条，不认它的浏览器整条都不要，签到、任务页就冒出一堆旧内容（2026-12-26 刁钻测试） */
.gzmp.is-v-sign .gzmp-sign > :is(.gzsg-h, .gzmp-h2, .gztk-bar, .gzmp-tks), .gzmp.is-v-task .gzmp-sign > :not(.gzmp-h2, .gztk-bar, .gzmp-tks) { display: none !important; }
.gzmp.is-v-medal .gzmp-h { font-size: 0; justify-content: flex-end; }   /* 页名就是「勋章」，卡片上不再写一遍 */
/* 整页顶栏（签到、任务、商店、会员中心、战绩、勋章、流水都是这一条）：左上只有返回箭头，页名在正中间，右边是余额。
 * 2026-12-23 用户：「‹ 签到」挨在一起，容易读成「返回签到」（以前的「‹ 主页面」就是那个意思）。右边太宽时页名自己往左让，不会叠上 */
.gzmp.is-b .gzmp-top { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; padding-right: calc(env(safe-area-inset-right, 0px) + 8px); }
.gzmp.is-b .gzmp-top > * { grid-row: 1; min-width: max-content; } .gzmp.is-b .gzmp-top > .gzmp-x { grid-column: 1; justify-self: start; min-width: 0; }
.gzmp.is-b .gzmp-top > h2 { grid-column: 2; margin-right: -.1em; white-space: nowrap; } .gzmp.is-b.gzvc .gzmp-top > h2 { margin-right: -.24em; }
.gzmp.is-b .gzmp-top > :is(.gzsh-bal, .gzmp-mini, .gzmp-tktabs) { grid-column: 3; justify-self: end; margin: 0 6px 0 0; } .gzmp.is-b .gzmp-top > .gzsh-vbadge { display: none; }
.gzmp:is(.is-v-sign, .is-v-task, .is-v-medal) .gzmp-top .gzmp-mini { position: relative; left: auto; right: auto; top: auto; height: 36px; padding: 0 13px 0 8px; opacity: 1; transform: none; }
.gzmp:is(.is-v-sign, .is-v-task, .is-v-medal) .gzmp-mini.is-pop { animation: gzme-pop .4s ease-out; }
/* 签到页底下的主键（整页布景、月历、任务条的样子在 gongzhu-day-pv.js） */
.gzsg-go { display: flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box; width: 100%; max-width: 440px; height: 48px; margin: 20px auto 0; font-size: 17px; font-weight: 700; letter-spacing: .06em; }
.gzsg-go i { display: inline-flex; align-items: center; gap: 4px; font: 700 16px 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: 0; }
.gzsg-go .gzme-coin { width: 19px; height: 19px; }
.gzsg-go .gzme-play { width: 16px; height: 16px; fill: currentColor; }
.gzsg-go.is-done { font-size: 15px; color: #6a6358; }
.gzsg-go.is-done svg { width: 18px; height: 18px; fill: none; stroke: #3f7a52; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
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
  const vipDays = () => { const t = J('gz.shop.v1').vip, now = (window.GZClock || Date).now(); return t > now ? Math.ceil((t - now) / 864e5) : 0; };
  const badge = (k) => { const f = Me().news, n = f ? f()[k] : 0; return n ? '<em class="gzmn-n">' + n + '</em>' : ''; };   // 有几样可领（me-pv news 算的）：sign 签到 / task 任务
  const nw = () => { const N = window.GongzhuNew; return N && N.on() ? N : null; }, nwN = () => { const n = nw() ? nw().news() : 0; return n ? '<em class="gzmn-n">' + n + '</em>' : ''; };   // 新手期才有的「新手」
  const PAGE = { new: 1, led: 1, sign: 1, task: 1, vc: 1, shop: 1, stat: 1, medal: 1, code: 1 }, isPage = (k) => PAGE[k] || ((k === 'set' || k === 'tut') && !!window.GongzhuSet);   // 整页滑进来的：等它盖住了再撤菜单，不闪一下主页面。其余（切换账号、改名字头像，还有 ?gzset=0 时的设置、教程）是弹窗，叠在菜单上面，菜单不动
  const hit = (b) => { if (b) b.click(); };
  const GO = {
    me: () => { const G = window.GongzhuId, A = window.GongzhuAcct; if (!guest()) Me().edit(); else if (G && G.login) G.login('id'); else if (A) A.login(); },
    new: () => window.GongzhuNew.open(),   // 新手五天乐（gongzhu-new-pv.js，新号头 7 天才有）
    sign: () => Me().open('sign'),
    task: () => Me().open('task'),
    medal: () => (window.GongzhuRec ? window.GongzhuRec.medal() : Me().open('medal')),   // GongzhuRec = 新版战绩 / 勋章页（gongzhu-rec-pv.js，?gzrec=0 不加载）
    stat: () => { if (window.GongzhuRec) { window.GongzhuRec.stat(); return; } const S = window.GongzhuStats; if (S && S.open) S.open(); },
    led: () => Me().ledger && Me().ledger(),
    vc: () => { const S = window.GongzhuShopPv; if (S && S.openVc) S.openVc(); },
    shop: () => hit(q('.gzsh-cv', foot())),
    code: () => Me().redeem(),   // 兑换中心那一页（gongzhu-dh-pv.js）
    tut: () => hit(q('[data-cover="tutorial"]', foot())),
    set: () => hit([...foot().querySelectorAll('.gz-cover-link')].find((b) => b.textContent.trim() === '设置')),
    sw: () => window.GongzhuSw.open(),   // gongzhu-sw-pv.js
    re: () => (window.GongzhuSw || { again: window.GongzhuAcct.login }).again(),
  };

  const nickNow = () => ls('gz.nick.v1') || ls('gs.nick.v1') || J('gz.profile.v1').nick || '我';   // 先看拱猪自己的：共用的那个百变小咪也会写
  const guest = () => !(window.SiteAuth && window.SiteAuth.isLoggedIn()) && /^游客\d{6}$/.test(nickNow());   // 默认名的游客：登录了才能改名字头像
  const headHtml = () => {
    const av = q('.gzme-chip .gzme-av'), gid = ls('gz.gid.v1'), A = window.GongzhuAcct, S = window.GongzhuShopPv;
    const fr = S && S.frame ? S.frame() : '';   // 商店里用着的头像框
    return '<button type="button" class="gzmn-me' + (vipDays() ? ' is-vip' : '') + (guest() ? ' is-guest' : '') + '" data-k="me" aria-label="' + (guest() ? '登录' : '改名字和头像') + '"><i' + (fr ? ' class="has-fr"' : '') + '>' + (av ? av.innerHTML : '') + fr + '</i><span><b>' + esc(nickNow()) + G.svg('pen') + '</b></span></button>' +
      (gid ? '<button type="button" class="gzmn-gid" data-gcopy data-v="' + esc(gid) + '" aria-label="复制拱猪号">拱猪号 ' + esc(gid) + '<i>' + IC.copy + '</i></button>' : '') +   // 点了复制：gongzhu-acct-pv.js 认 data-gcopy
      (A && A.lapsed && A.lapsed() ? '<button type="button" class="gzmn-re" data-k="re">重新登录</button>' : '');   // 登录掉了、进度还在：不弹窗，放这里（用户 2026-12-25）
  };
  // 名字长（窄手机上六个字、长英文名）：缩一点字号，让名字和小笔都露全
  function fitName(hd) {
    const nb = hd.querySelector('.gzmn-me b'), r = document.createRange();
    r.selectNodeContents(nb.firstChild);
    const over = () => r.getBoundingClientRect().width + parseFloat(getComputedStyle(nb).paddingLeft) + (guest() ? 12 : 21) > nb.getBoundingClientRect().width + 1;   // 小笔 / 小箭头和它左边的空
    for (let f = 18.5; f >= 10 && over(); f -= .5) nb.style.fontSize = 'calc(' + f + 'px / var(--gz-tz, 1))';
  }

  let btn = null, pan = null, bg = null, row = null, head = null, headSig = '', fitSig = '', top0 = 0;
  /* 从菜单进的整页，点返回要看见菜单还开着（用户 2026-12-24）。整页开着时菜单不能真留在底下：它也算弹窗，登录成功那类排队的弹窗（gongzhu-flow.js）会一直等它。
   * 所以照旧撤掉、只记一笔 ret；玩家点「‹」/ Esc、一页都不剩了，就把菜单原样摆回去，那一页从它上面滑走。
   * 不是点返回关掉的（「去完成」= 回主页面打一局）、或者又在主页面上点了别的，这一笔作废。存 sessionStorage：在那一页里登录会刷新页面，刷完再返回也还是菜单 */
  const RET = 'gzmn.ret';
  let ret = false; try { ret = !!sessionStorage.getItem(RET); } catch (_) { /* */ }
  const setRet = (on) => { ret = on; try { if (on) sessionStorage.setItem(RET, '1'); else sessionStorage.removeItem(RET); } catch (_) { /* */ } };
  const paged = () => [...document.querySelectorAll('.gzmp.is-on')].some((e) => e.getClientRects().length);
  const byCode = (e) => !e.isTrusted && !e.detail;   // 代码里 .click() 的；苹果上漏掉、gongzhu-tap.js 替补的那一下 detail = 1，算人点的
  function backTo() {
    if (!ret || paged()) return;   // 会员中心叠在商店上这种：还剩一页，等它也返回
    setRet(false);
    const cv = cover();
    if (cv && !cv.hidden && !pan) openMenu(true);
  }
  document.addEventListener('click', (e) => {
    if (!ret || byCode(e)) return;
    if (e.target.closest('#gzCover')) { setRet(false); return; }
    if (e.target.closest('.gzmp-x')) setTimeout(backTo, 0);   // 等那一页自己先关
    else setTimeout(() => { if (ret && !paged()) setRet(false); }, 450);
  }, true);
  window.addEventListener('keydown', (e) => { if (ret && e.key === 'Escape') setTimeout(backTo, 0); }, true);   // 挂 window：流水页在 document 上收 Esc 时会拦下后面的，这里就不知道它关了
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
  function keys(e) {
    if (!pan) return;   // 回车点完一行，菜单已经收了，按住没松又来一下
    if (e.key === 'Escape') { close(); btn.focus(); return; }
    const bs = [...pan.querySelectorAll('button')], i = bs.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (d) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); }
  }
  // 菜单上开的小窗（改名字、切换账号）关掉以后焦点落在 body 上，按键到不了菜单：露在最上面的是菜单，就还归它管
  const bare = () => { const r = pan.getBoundingClientRect(), e = document.elementFromPoint(r.left + 6, r.top + r.height / 2); return !!e && pan.contains(e); };
  window.addEventListener('keydown', (e) => { if (pan && e.target === document.body && bare()) keys(e); }, true);
  function openMenu(now) {   // now：从整页返回，直接摆好、不滑
    if (pan) { close(); return; }
    if (!now && window.GongzhuTrack) window.GongzhuTrack.ev('me', { pg: 'menu' });
    const SW = window.GongzhuSw, it = (k, ic, t, x) => '<button type="button" class="gzmn-it" data-k="' + k + '">' + ic + '<b>' + t + '</b>' + (x || '') + '</button>', tl = (k, ic, t) => '<button type="button" data-k="' + k + '">' + ic + '<b>' + t + '</b></button>', vd = vipDays();
    bg = document.createElement('div'); bg.className = 'gzmn-bg';
    pan = document.createElement('div'); pan.className = 'gzmn'; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', '菜单');
    pan.innerHTML = '<div class="gzmn-in"><div class="gzmn-hd">' + headHtml() + '</div><hr>' +
      '<div class="gzmn-tl">' + tl('stat', G.svg('stat'), '战绩') + tl('medal', G.svg('medal'), '勋章') + tl('led', G.svg('led'), '流水') + '</div><hr>' +
      '<div class="gzmn-ls">' + (nw() ? it('new', nw().icon, nw().title, nwN()) : '') + it('sign', G.svg('sign'), '签到', badge('sign')) + it('task', G.svg('task'), '任务', badge('task')) + it('vc', G.vip(), '会员', vd ? '<small>' + (vd > 36500 ? '永久' : '剩余 ' + vd + ' 天') + '</small>' : '') + it('shop', G.svg('shop'), '商店') + '<hr>' +
      it('tut', G.svg('tut'), '教程') + it('set', G.svg('set'), '设置') + it('code', G.svg('code'), window.GongzhuDh ? '兑换中心' : '兑换码') + (SW ? '<hr class="is-end">' + it('sw', G.svg('acct'), '切换账号') : '') + '</div></div>';   // 「切换账号」单独沉在最底下：少用，不和天天点的混在一起
    if (now) { bg.classList.add('is-now'); pan.classList.add('is-now'); }
    const cv = cover(); cv.append(bg, pan);
    if (now) pan.firstChild.scrollTop = top0;   // 矮手机上菜单要滑：回到刚才那儿
    head = pan.querySelector('.gzmn-hd'); headSig = headHtml(); fitName(head);
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-x'); paint(); drag(pan);
    bg.addEventListener('click', () => close());
    pan.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b || !pan) return; const k = b.dataset.k; if (isPage(k)) { top0 = pan.firstChild.scrollTop; setRet(true); close(true); } GO[k](); });
    pan.addEventListener('keydown', keys);
    if (now) { pan.tabIndex = -1; pan.focus({ preventScroll: true }); } else pan.querySelector('button').focus({ preventScroll: true });
  }
  // 菜单开着过夜：签到的红数字、会员还剩几天照新的一天重摆（上面盖着小窗、正在打字就不动）
  window.addEventListener('gz-day', () => { const a = document.activeElement; if (!pan || !(a === document.body || pan.contains(a))) return; top0 = pan.firstChild.scrollTop; drop(); openMenu(true); });
  // 菜单留在弹窗底下时：选了教程就上牌桌了（封面收起），菜单跟着撤；登上了账号也撤，把主页面让给「登录成功」那几张
  function drop() { if (!pan) return; const p = pan, b = bg; pan = bg = null; btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('is-x'); p.remove(); b.remove(); paint(); }
  function watchLeave(cv) {
    new MutationObserver(() => { if (cv.hidden) drop(); else paint(); }).observe(cv, { attributes: true, attributeFilter: ['hidden'] });
    const A = window.SiteAuth, on = () => !!(A && A.isLoggedIn());
    let was = on();
    if (A && A.onChange) A.onChange(() => { const n = on(); if (n && !was) close(); was = n; });
  }

  // 抽屉跟着手指往左推；推过四分之一、或甩得快就收起，不然弹回去
  function drag(p) {
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, on = 0;   // on：0 还没定 / 1 横推 / -1 是在上下滑
    p.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); dx = 0; on = 0; }, { passive: true });
    p.addEventListener('touchmove', (e) => {
      const t = e.touches[0], ax = t.clientX - x0, ay = t.clientY - y0;
      if (!on && Math.hypot(ax, ay) > 8) { on = Math.abs(ax) > Math.abs(ay) ? 1 : -1; if (on > 0) { p.style.animation = 'none'; p.style.transition = 'none'; } }
      if (on > 0) { dx = Math.min(0, ax); p.style.transform = 'translateX(' + dx + 'px)'; }
    }, { passive: true });
    const end = () => {
      if (on <= 0) return;
      const out = -dx > p.offsetWidth / 4 || (dx < -24 && -dx / (Date.now() - t0) > .5);
      p.style.transition = 'transform .2s ease-out'; p.style.transform = out ? 'translateX(-104%)' : '';
      on = 0;
      if (out && pan === p) close();
    };
    p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
  }

  function paint() {
    const cv = cover(), f = foot(), chip = q('.gzme-chip');
    if (!cv || !f || !chip) return;
    /* 在打牌（主页面藏着）就不用管菜单和红数字，回到主页面那一下 watchLeave 会叫（2026-12-26 刁钻测试第六轮）：以前牌桌上每动一下都来重算「能领几样」，
     * 要把整本流水读六七遍——打了二十天的人，打牌时四成的活花在这里；打满一年的，手机上一秒只剩十来帧 */
    if (cv.hidden && btn) return;
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gzmn-btn'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
      cv.appendChild(btn);
      btn.addEventListener('click', () => openMenu());
      watchLeave(cv);
      // 余额点开就是流水；别的模块用代码点它（绑完邮箱回来…）照旧开「我的」
      chip.addEventListener('click', (e) => { if (byCode(e) || !Me().ledger) return; e.stopImmediatePropagation(); Me().ledger(); }, true);
    }
    const op = pan ? '1' : '0', ns = badge('sign'), nt = badge('task'), nn = nw() ? 'n' + nwN() : '';
    if (pan) {
      const h = headHtml(); if (h !== headSig) { headSig = h; head.innerHTML = h; fitName(head); }   // 改了名字 / 头像、刚分到拱猪号：菜单头当场换
      [['sign', ns], ['task', nt], ['new', nn.slice(1)]].forEach(([k, em]) => {   // 菜单里的红数字也跟着右上角的变
        const b = pan.querySelector('.gzmn-ls [data-k="' + k + '"]'), o = b && b.querySelector('.gzmn-n');
        if (b && (o ? o.outerHTML : '') !== em) { if (o) o.remove(); b.insertAdjacentHTML('beforeend', em); }
      });
    }
    if (btn.dataset.op !== op) { btn.dataset.op = op; btn.innerHTML = pan ? IC.x : IC.menu; btn.setAttribute('aria-label', pan ? '关闭菜单' : '菜单'); }
    if (chip.getAttribute('aria-description') !== '猪币流水') { chip.removeAttribute('aria-label'); chip.setAttribute('aria-description', '猪币流水'); }   // 名字留给里面的余额，读屏才念得出数
    if (!row) {
      row = document.createElement('div'); row.className = 'gzmn-row';
      cv.appendChild(row);
      row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) GO[b.dataset.k](); });
    }
    if (row.dataset.sig !== ns + '|' + nt + nn) {
      const bt = (k, ic, t, n) => '<button type="button" data-k="' + k + '"><i>' + ic + (n || '') + '</i><span>' + t + '</span></button>';
      row.dataset.sig = ns + '|' + nt + nn; row.classList.toggle('has-new', !!nn); fitSig = ''; row.innerHTML = (nn ? bt('new', nw().icon, '新手', nwN()) : '') + bt('sign', G.svg('sign'), '签到', ns) + bt('task', G.svg('task'), '任务', nt) + bt('shop', G.svg('shop'), '商店');
    }
    const fs = innerWidth + '|' + chip.textContent.length;
    if (fs !== fitSig && chip.offsetWidth) {
      fitSig = fs; cv.classList.remove('gzmn-tight');
      // 手机开了「减弱动态效果」：样式一换，大小要过一小会儿才变，当场量到的还是窄版的，会误当成放得下、压到右边那颗（2026-12-30）
      if (chip.getAnimations) chip.getAnimations({ subtree: true }).forEach((a) => { if (a.transitionProperty) a.finish(); });
      cv.classList.toggle('gzmn-tight', chip.getBoundingClientRect().right + 8 > row.getBoundingClientRect().left);
    }
  }
  let busy = false;
  const tick = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; paint(); }); };
  addEventListener('resize', tick);
  // 字体后到：余额那颗的宽度变了，重新看放不放得下。只在头一次画的时候量，窄屏上这一排时大时小，看字体赶没赶上（2026-12-30）
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { fitSig = ''; tick(); });
  addEventListener('storage', tick); document.addEventListener('visibilitychange', tick);   // 别的窗口里打完了局：红数字跟着变（2026-12-26 刁钻测试）
  const go = () => { tick(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); };
  /* 不等 DOMContentLoaded（2026-12-25 用户的朋友打开主页面，菜单键和右上角三颗都没有）：它要等页面上所有文件都有了下文，
   * 网慢时随便哪个不相干的小文件（站外的访问统计、签到页的布景…）卡住，菜单就一直不出来，而「单机」「联机」早就能点了。
   * 这里要用的都在页面前半截、已经在了；后来的（新手五天乐…）到了再画一遍 */
  go();
  document.addEventListener('load', (e) => { if (e.target.tagName === 'SCRIPT') tick(); }, true);
})();
