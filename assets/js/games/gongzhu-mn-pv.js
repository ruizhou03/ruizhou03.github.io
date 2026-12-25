/* 拱猪主页面菜单键（2026-12-23 用户：放一个菜单键，会员 / 商店 / 教程 / 设置 + 个人档案 / 余额都挪进去，页面更清爽；个人档案里的今日任务、流水也拆出来。
 * 同日用户选「半页滑出」上线：默认加载，?gzmn=0 回旧（底下一排图标 gongzhu-hub-pv.js））
 * 主页面：左上「≡」+ 余额（点开流水）；右上「签到」「任务」（红数字 = 有几样可领；用户 12-23 要求两样分开）「会员」三颗（用户 12-22 从单机 / 联机下面挪上来，中间只剩单机 / 联机）；菜单里也各有一行：外面是快捷键，菜单是全的，用户 12-23 同意，别的入口不重复）
 * 菜单（用户 12-23 选定）：头像名字（点了改名字头像，拱猪号点了复制；个人档案那页去掉了）→ 战绩 | 勋章 | 流水三格 → 签到、任务、会员、商店 → 教程、设置、兑换中心 → 最底下「切换账号」
 * 菜单 = 从左边滑出的半页抽屉：点右边空白 / 往左推 / 再点左上那颗（开着时是「×」）都收起。每一条都转给原来的入口，不另写一套。
 * 从菜单点进去的，返回 / 关掉以后菜单还开着（用户 2026-12-24，见 setRet）；从右上角、余额点进去的，返回还是主页面。
 * 「我的」拆成签到 / 任务 / 勋章几页在 gongzhu-me-pv.js 的 SPLIT，这里的样式只管藏掉不归那一页的卡片 */
(function () {
  'use strict';
  if (/[?&]gzmn=0/.test(location.search)) return;
  const INK = '#1d1b18';
  const sv = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = {
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5.5 7.5h13M5.5 12h13M5.5 16.5h13"/></svg>',
    task: sv('<rect x="5" y="4.8" width="14" height="15.7" rx="2.4"/><path d="M9 4.8V4a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 4v.8a1.2 1.2 0 0 1-1.2 1.2h-3.6A1.2 1.2 0 0 1 9 4.8z"/><path d="m8.8 13.4 2.3 2.3 4.3-4.7"/>'),
    sign: sv('<rect x="4" y="5.4" width="16" height="14.8" rx="2.6"/><path d="M4 10h16M8.4 3.4v3.8M15.6 3.4v3.8"/><ellipse cx="12" cy="15" rx="3.7" ry="2.7"/><path d="M10.9 14.8v.4M13.1 14.8v.4"/>'),   // 日历 + 猪鼻子：和「任务」那块打勾的板子一眼分得开
    pen: sv('<path d="m5 19 .9-3.8L15.8 5.300a1.900 1.900 0 0 1 2.700 0l.2.2a1.900 1.900 0 0 1 0 2.700L8.800 18.100z"/><path d="m14.300 6.800 2.900 2.900"/>'),
    copy: sv('<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.500 8.500V6.700a2.200 2.200 0 0 0-2.200-2.200H6.700a2.200 2.200 0 0 0-2.200 2.200v6.600a2.200 2.200 0 0 0 2.200 2.200h1.800"/>'),
    shop: sv('<path d="M5 8h14l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M9 10V6.8a3 3 0 0 1 6 0V10"/>'),
    code: sv('<path d="M3.5 9V7.1A1.6 1.6 0 0 1 5.1 5.5h13.8a1.6 1.6 0 0 1 1.6 1.6V9a3 3 0 0 0 0 6v1.9a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6V15a3 3 0 0 0 0-6z"/><path d="M14.5 8.6v1.3M14.5 11.4v1.3M14.5 14.2v1.3"/>'),
    tut: sv('<path d="M4 5.5c2.6-1 5.4-1 8 .6v13c-2.6-1.6-5.4-1.6-8-.6z"/><path d="M20 5.5c-2.6-1-5.4-1-8 .6v13c2.6-1.6 5.4-1.6 8-.6z"/>'),
    set: sv('<path d="M10.19 5.24L10.37 2.74L13.63 2.74L13.81 5.24A7 7 0 0 1 15.5 5.94L17.39 4.3L19.7 6.61L18.06 8.5A7 7 0 0 1 18.76 10.19L21.26 10.37L21.26 13.63L18.76 13.81A7 7 0 0 1 18.06 15.5L19.7 17.39L17.39 19.7L15.5 18.06A7 7 0 0 1 13.81 18.76L13.63 21.26L10.37 21.26L10.19 18.76A7 7 0 0 1 8.5 18.06L6.61 19.7L4.3 17.39L5.94 15.5A7 7 0 0 1 5.24 13.81L2.74 13.63L2.74 10.37L5.24 10.19A7 7 0 0 1 5.94 8.5L4.3 6.61L6.61 4.3L8.5 5.94A7 7 0 0 1 10.19 5.24z"/><circle cx="12" cy="12" r="3"/>'),
    stat: sv('<path d="M4 20.2h16"/><rect x="5.4" y="11.5" width="3.4" height="8.7" rx=".8"/><rect x="10.3" y="5" width="3.4" height="15.2" rx=".8"/><rect x="15.2" y="8.6" width="3.4" height="11.6" rx=".8"/>'),
    medal: sv('<path d="M8.6 3.6 6 3.6l3.4 6.2M15.4 3.6H18l-3.4 6.2M8.6 3.6 12 9.4l3.4-5.8"/><circle cx="12" cy="15" r="5.4"/><path d="m12 12.5.8 1.6 1.7.2-1.3 1.2.3 1.7-1.5-.8-1.5.8.3-1.7-1.3-1.2 1.7-.2z"/>'),
    led: sv('<path d="M6 3.6h12v16.8l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z"/><path d="M9.2 8.4h5.6M9.2 12h5.6"/>'),
    x: sv('<path d="M7 7l10 10M17 7 7 17"/>'),
  };
  // 会员标识同 gongzhu-hub-pv.js（换一套渐变 id，免得两处撞）
  const g = (id, a, b, c) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient>';
  const vipIc = (n) => '<svg viewBox="0 0 40 40" aria-hidden="true"><defs>' + g('gzmnK' + n, '#4a4036', '#211c17', '#0f0d0b') + g('gzmnG' + n, '#f6e2a6', '#d0a245', '#9a7222') + '</defs>' +
    '<rect x="7" y="7" width="26" height="26" rx="5" transform="rotate(45 20 20)" fill="url(#gzmnK' + n + ')" stroke="url(#gzmnG' + n + ')" stroke-width="2.4"/><ellipse cx="20" cy="20.2" rx="8.2" ry="6" fill="url(#gzmnG' + n + ')"/>' +
    '<ellipse cx="17.1" cy="20.2" rx="1.6" ry="2.4" fill="#211c17"/><ellipse cx="22.9" cy="20.2" rx="1.6" ry="2.4" fill="#211c17"/></svg>';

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
.gz-cover:has(.gz-cover-load:not([hidden])) :is(.gzmn-btn, .gzmn-row) { opacity: 0; pointer-events: none; }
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
.gzmn.is-off { transition: transform .22s cubic-bezier(.4,0,.8,.5); transform: translateX(-104%); pointer-events: none; }
.gzmn-bg.is-off { transition: opacity .2s; opacity: 0; pointer-events: none; }
.gzmn-in { height: 100%; box-sizing: border-box; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column;
  padding: calc(env(safe-area-inset-top, 0px) + 26px) 14px calc(env(safe-area-inset-bottom, 0px) + 16px) calc(env(safe-area-inset-left, 0px) + 14px); }
.gzmn button { appearance: none; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; width: 100%; box-sizing: border-box; border-radius: 12px; -webkit-tap-highlight-color: transparent; }
.gzmn button:active { background: #ebe5d8; }
.gzmn button:focus-visible { outline: 2px solid ${INK}; outline-offset: -2px; }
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
.gzmn-me.is-vip > i { border-color: #c9962f; box-shadow: 0 0 0 1.5px #fffdf8, 0 0 0 2.8px #d9b45c; }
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
@media (max-width: 340px), (max-height: 600px) { .gzmn .gzmn-it { min-height: 40px; } }
@media (max-height: 600px) { .gzmn-in { padding-top: 14px; } .gzmn-me > i { width: 60px; height: 60px; } .gzmn .gzmn-me { gap: 5px; } .gzmn hr, .gzmn-hd + hr { margin: 5px 12px; } .gzmn .gzmn-tl button { gap: 3px; padding: 5px 0; } }
@media (max-height: 520px) { .gzmn-in { padding-top: 10px; padding-bottom: 8px; } .gzmn-hd { flex-direction: row; align-items: center; justify-content: center; padding-left: 36px; } .gzmn .gzmn-me { flex-direction: row; padding: 0; max-width: 62%; text-align: left; } .gzmn-me > i { width: 46px; height: 46px; } .gzmn .gzmn-me b { padding-left: 0; } .gzmn .gzmn-gid { margin: 0; padding: 3px 4px 3px 8px; } .gzmn hr, .gzmn-hd + hr { margin: 4px 12px; } }
@media (prefers-reduced-motion: reduce) { .gzmn, .gzmn-bg, #gzCover .gz-cover-btns[data-cover-step="main"] { animation: none !important; } .gzmn.is-off, .gzmn-bg.is-off { transition: none; } }

/* 「我的」拆开（gongzhu-me-pv.js SPLIT）：各留各的卡片；顶栏右边 = 余额（同商店 / 会员中心），「商店」「兑换」两颗都在菜单里了 */
.gzmp.is-v-task .gzmp-in > .gzmp-card:not(.gzid-nb, .gzmp-sign), .gzmp.is-v-sign .gzmp-in > .gzmp-card:not(.gzmp-sign), .gzmp.is-v-medal .gzmp-in > .gzmp-card:not(:has(.gzmp-wall2)), .gzmp:is(.is-v-sign, .is-v-task, .is-v-medal) .gzmp-top .gzmp-redeem { display: none !important; }
.gzmp.is-v-sign .gzmp-sign > :is(.gzsg-h, .gzmp-h2, .gzmp-tks), .gzmp.is-v-task .gzmp-sign > :not(.gzmp-h2, .gzmp-tks) { display: none !important; }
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
  const vipDays = () => { const t = J('gz.shop.v1').vip; return t > Date.now() ? Math.ceil((t - Date.now()) / 864e5) : 0; };
  const badge = (k) => { const f = Me().news, n = f ? f()[k] : 0; return n ? '<em class="gzmn-n">' + n + '</em>' : ''; };   // 有几样可领（me-pv news 算的）：sign 签到 / task 任务
  const nw = () => { const N = window.GongzhuNew; return N && N.on() ? N : null; }, nwN = () => { const n = nw() ? nw().news() : 0; return n ? '<em class="gzmn-n">' + n + '</em>' : ''; };   // 新手期才有的「新手」
  const PAGE = { new: 1, led: 1, sign: 1, task: 1, vc: 1, shop: 1, stat: 1, rev: 1, medal: 1, code: 1 }, isPage = (k) => PAGE[k] || ((k === 'set' || k === 'tut') && !!window.GongzhuSet);   // 整页滑进来的：等它盖住了再撤菜单，不闪一下主页面。其余（切换账号、改名字头像，还有 ?gzset=0 时的设置、教程）是弹窗，叠在菜单上面，菜单不动
  const hit = (b) => { if (b) b.click(); };
  const GO = {
    me: () => { const G = window.GongzhuId, A = window.GongzhuAcct; if (!guest()) Me().edit(); else if (G && G.login) G.login('id'); else if (A) A.login(); },
    new: () => window.GongzhuNew.open(),   // 新手五天乐（gongzhu-new-pv.js，新号头 7 天才有）
    sign: () => Me().open('sign'),
    task: () => Me().open('task'),
    medal: () => (window.GongzhuRec ? window.GongzhuRec.medal() : Me().open('medal')),   // GongzhuRec = 新版战绩 / 勋章页（gongzhu-rec-pv.js，?gzrec=0 不加载）
    stat: () => { if (window.GongzhuRec) { window.GongzhuRec.stat(); return; } const S = window.GongzhuStats; if (S && S.open) S.open(); },
    rev: () => window.GongzhuRec.stat({ past: 1 }),   // 预览 ?gzrevh=c：战绩页，直接停在能复盘的对局
    led: () => Me().ledger && Me().ledger(),
    vc: () => { const S = window.GongzhuShopPv; if (S && S.openVc) S.openVc(); },
    shop: () => hit(q('.gzsh-cv', foot())),
    code: () => Me().redeem(),   // 兑换中心那一页（gongzhu-dh-pv.js）
    tut: () => hit(q('[data-cover="tutorial"]', foot())),
    set: () => hit([...foot().querySelectorAll('.gz-cover-link')].find((b) => b.textContent.trim() === '设置')),
    sw: () => window.GongzhuSw.open(),   // gongzhu-sw-pv.js
  };

  const nickNow = () => ls('gs.nick.v1') || J('gz.profile.v1').nick || '我';
  const guest = () => !(window.SiteAuth && window.SiteAuth.isLoggedIn()) && /^游客\d{6}$/.test(nickNow());   // 默认名的游客：登录了才能改名字头像
  const headHtml = () => {
    const av = q('.gzme-chip .gzme-av'), gid = ls('gz.gid.v1');
    return '<button type="button" class="gzmn-me' + (vipDays() ? ' is-vip' : '') + (guest() ? ' is-guest' : '') + '" data-k="me" aria-label="' + (guest() ? '登录' : '改名字和头像') + '"><i>' + (av ? av.innerHTML : '') + '</i><span><b>' + esc(nickNow()) + IC.pen + '</b></span></button>' +
      (gid ? '<button type="button" class="gzmn-gid" data-gcopy data-v="' + esc(gid) + '" aria-label="复制拱猪号">拱猪号 ' + esc(gid) + '<i>' + IC.copy + '</i></button>' : '');   // 点了复制：gongzhu-acct-pv.js 认 data-gcopy
  };
  // 名字长（窄手机上六个字、长英文名）：缩一点字号，让名字和小笔都露全
  function fitName(hd) {
    const nb = hd.querySelector('.gzmn-me b'), r = document.createRange();
    r.selectNodeContents(nb.firstChild);
    const over = () => r.getBoundingClientRect().width + parseFloat(getComputedStyle(nb).paddingLeft) + (guest() ? 12 : 21) > nb.getBoundingClientRect().width + 1;   // 小笔 / 小箭头和它左边的空
    for (let f = 18.5; f >= 10 && over(); f -= .5) nb.style.fontSize = f + 'px';
  }

  let btn = null, pan = null, bg = null, row = null, head = null, headSig = '', fitSig = '', top0 = 0;
  /* 从菜单进的整页，点返回要看见菜单还开着（用户 2026-12-24）。整页开着时菜单不能真留在底下：它也算弹窗，登录成功那类排队的弹窗（gongzhu-flow.js）会一直等它。
   * 所以照旧撤掉、只记一笔 ret；玩家点「‹」/ Esc、一页都不剩了，就把菜单原样摆回去，那一页从它上面滑走。
   * 不是点返回关掉的（「去完成」= 回主页面打一局）、或者又在主页面上点了别的，这一笔作废。存 sessionStorage：在那一页里登录会刷新页面，刷完再返回也还是菜单 */
  const RET = 'gzmn.ret';
  let ret = false; try { ret = !!sessionStorage.getItem(RET); } catch (_) { /* */ }
  const setRet = (on) => { ret = on; try { if (on) sessionStorage.setItem(RET, '1'); else sessionStorage.removeItem(RET); } catch (_) { /* */ } };
  const paged = () => [...document.querySelectorAll('.gzmp.is-on')].some((e) => e.getClientRects().length);
  function backTo() {
    if (!ret || paged()) return;   // 会员中心叠在商店上这种：还剩一页，等它也返回
    setRet(false);
    const cv = cover();
    if (cv && !cv.hidden && !pan) openMenu(true);
  }
  document.addEventListener('click', (e) => {
    if (!ret || !e.isTrusted) return;
    if (e.target.closest('#gzCover')) { setRet(false); return; }
    if (e.target.closest('.gzmp-x')) setTimeout(backTo, 0);   // 等那一页自己先关
    else setTimeout(() => { if (ret && !paged()) setRet(false); }, 450);
  }, true);
  document.addEventListener('keydown', (e) => { if (ret && e.key === 'Escape') setTimeout(backTo, 0); }, true);
  function close(slow) {
    if (!pan) return;
    const p = pan, b = bg; pan = bg = null;
    btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('is-x'); paint();
    setTimeout(() => {
      p.classList.add('is-off'); b.classList.add('is-off');
      setTimeout(() => { p.remove(); b.remove(); }, 230);
    }, slow ? 330 : 0);
  }
  function openMenu(now) {   // now：从整页返回，直接摆好、不滑
    if (pan) { close(); return; }
    const SW = window.GongzhuSw, it = (k, ic, t, x) => '<button type="button" class="gzmn-it" data-k="' + k + '">' + ic + '<b>' + t + '</b>' + (x || '') + '</button>', tl = (k, ic, t) => '<button type="button" data-k="' + k + '">' + ic + '<b>' + t + '</b></button>', vd = vipDays();
    bg = document.createElement('div'); bg.className = 'gzmn-bg';
    pan = document.createElement('div'); pan.className = 'gzmn'; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', '菜单');
    pan.innerHTML = '<div class="gzmn-in"><div class="gzmn-hd">' + headHtml() + '</div><hr>' +
      '<div class="gzmn-tl">' + tl('stat', IC.stat, '战绩') + tl('medal', IC.medal, '勋章') + tl('led', IC.led, '流水') + '</div><hr>' +
      '<div class="gzmn-ls">' + (nw() ? it('new', nw().icon, nw().title, nwN()) : '') + it('sign', IC.sign, '签到', badge('sign')) + it('task', IC.task, '任务', badge('task')) + it('vc', vipIc('m'), '会员', vd ? '<small>剩余 ' + vd + ' 天</small>' : '') + it('shop', IC.shop, '商店') + (window.GZ_PAST && window.GZ_PAST.menu && window.GongzhuRec && window.GongzhuReview ? it('rev', window.GZ_PAST.icon, '复盘') : '') + '<hr>' +
      it('tut', IC.tut, '教程') + it('set', IC.set, '设置') + it('code', IC.code, window.GongzhuDh ? '兑换中心' : '兑换码') + (SW ? '<hr class="is-end">' + it('sw', SW.icon, '切换账号') : '') + '</div></div>';   // 「切换账号」单独沉在最底下：少用，不和天天点的混在一起
    if (now) { bg.classList.add('is-now'); pan.classList.add('is-now'); }
    const cv = cover(); cv.append(bg, pan);
    if (now) pan.firstChild.scrollTop = top0;   // 矮手机上菜单要滑：回到刚才那儿
    head = pan.querySelector('.gzmn-hd'); headSig = headHtml(); fitName(head);
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-x'); paint(); drag(pan);
    bg.addEventListener('click', () => close());
    pan.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (isPage(k)) { top0 = pan.firstChild.scrollTop; setRet(true); close(true); } GO[k](); });
    pan.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); btn.focus(); return; }
      const bs = [...pan.querySelectorAll('button')], i = bs.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); }
    });
    if (now) { pan.tabIndex = -1; pan.focus({ preventScroll: true }); } else pan.querySelector('button').focus({ preventScroll: true });
  }
  // 菜单留在弹窗底下时：选了教程就上牌桌了（封面收起），菜单跟着撤；登上了账号也撤，把主页面让给「登录成功」那几张
  function drop() { if (!pan) return; const p = pan, b = bg; pan = bg = null; btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('is-x'); p.remove(); b.remove(); paint(); }
  function watchLeave(cv) {
    new MutationObserver(() => { if (cv.hidden) drop(); }).observe(cv, { attributes: true, attributeFilter: ['hidden'] });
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
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'gzmn-btn'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
      cv.appendChild(btn);
      btn.addEventListener('click', () => openMenu());
      watchLeave(cv);
      // 余额点开就是流水；别的模块用代码点它（绑完邮箱回来…）照旧开「我的」
      chip.addEventListener('click', (e) => { if (!e.isTrusted || !Me().ledger) return; e.stopImmediatePropagation(); Me().ledger(); }, true);
    }
    const op = pan ? '1' : '0', ns = badge('sign'), nt = badge('task'), nn = nw() ? 'n' + nwN() : '';
    if (pan) { const h = headHtml(); if (h !== headSig) { headSig = h; head.innerHTML = h; fitName(head); } }   // 改了名字 / 头像、刚分到拱猪号：菜单头当场换
    if (btn.dataset.op !== op) { btn.dataset.op = op; btn.innerHTML = pan ? IC.x : IC.menu; btn.setAttribute('aria-label', pan ? '关闭菜单' : '菜单'); }
    if (chip.getAttribute('aria-label') !== '猪币流水') chip.setAttribute('aria-label', '猪币流水');
    if (!row) {
      row = document.createElement('div'); row.className = 'gzmn-row';
      cv.appendChild(row);
      row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) GO[b.dataset.k](); });
    }
    if (row.dataset.sig !== ns + '|' + nt + nn) {
      const bt = (k, ic, t, n) => '<button type="button" data-k="' + k + '"><i>' + ic + (n || '') + '</i><span>' + t + '</span></button>';
      row.dataset.sig = ns + '|' + nt + nn; row.classList.toggle('has-new', !!nn); fitSig = ''; row.innerHTML = (nn ? bt('new', nw().icon, '新手', nwN()) : '') + bt('sign', IC.sign, '签到', ns) + bt('task', IC.task, '任务', nt) + bt('vc', vipIc('r'), '会员');
    }
    const fs = innerWidth + '|' + chip.textContent.length;
    if (fs !== fitSig && chip.offsetWidth) { fitSig = fs; cv.classList.remove('gzmn-tight'); cv.classList.toggle('gzmn-tight', chip.getBoundingClientRect().right + 8 > row.getBoundingClientRect().left); }
  }
  let busy = false;
  const tick = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; paint(); }); };
  addEventListener('resize', tick);
  const go = () => { tick(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
