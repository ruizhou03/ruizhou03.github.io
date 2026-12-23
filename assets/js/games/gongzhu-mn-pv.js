/* 拱猪主页面入口收进菜单键（预览 ?gzmn=a|b，2026-12-23 用户：放一个菜单键，会员 / 商店 / 教程 / 设置 + 个人档案 / 余额都挪进去，
 * 页面更清爽；个人档案里的今日任务、流水也拆出来）。只有带 ?gzmn= 时 index.html 才加载这个文件，线上默认不变。
 *  a 余额留外面：左上「≡」+ 余额（点开流水），单机 / 联机下面留「任务」「会员」两颗，其余进菜单
 *  b 全收进菜单：主页面左上只剩「≡」，余额、任务、会员都在菜单里；有可领的，红数字挂在「≡」上
 *  c = a，但菜单不是气泡，是从左边滑出来的半页抽屉（2026-12-23 用户：点三条横线，原以为会出半个页面）；点右边空白 / 往左推 / 再点左上那颗都收起
 * 菜单照牌局里那颗「≡」的墨边气泡（gongzhu-social.js popTail 画尾巴）。菜单里的每一条都转给原来的入口，不另写一套。
 * 「切换账号」放菜单最底下、单独一格（少用、点了会换掉当前进度，不和天天点的挨着），个人档案里不再放。
 *   弹窗 = 账号清单（2026-12-23 用户：原来那张「猪 + 钥匙」像在登录输密码，不像切换）：现在用的打勾，下面是这台设备上登录过的，最后一行「其他账号」（加号 = 添加，右边不画往右的箭头，2026-12-23 用户）；
 *   点了哪个，登录框就换成「切换账号」+ 那个账号的头像名字，只填密码。真正的存好 / 退出 / 登录仍走 gongzhu-acct-pv.js 原来那套（data-switch）
 * 「我的」拆两页（个人档案 / 每日任务）在 gongzhu-me-pv.js 的 SPLIT */
(function () {
  'use strict';
  const VQ = (/[?&]gzmn=([abc])\b/.exec(location.search) || [])[1];
  if (!VQ) return;
  const DR = VQ === 'c', V = DR ? 'a' : VQ;   // DR 抽屉
  const INK = '#1d1b18';
  const sv = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = {
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5.5 7.5h13M5.5 12h13M5.5 16.5h13"/></svg>',
    task: sv('<rect x="5" y="4.8" width="14" height="15.7" rx="2.4"/><path d="M9 4.8V4a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 4v.8a1.2 1.2 0 0 1-1.2 1.2h-3.6A1.2 1.2 0 0 1 9 4.8z"/><path d="m8.8 13.4 2.3 2.3 4.3-4.7"/>'),
    shop: sv('<path d="M5 8h14l-1.2 11.2a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M9 10V6.8a3 3 0 0 1 6 0V10"/>'),
    code: sv('<path d="M3.5 9V7.1A1.6 1.6 0 0 1 5.1 5.5h13.8a1.6 1.6 0 0 1 1.6 1.6V9a3 3 0 0 0 0 6v1.9a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6V15a3 3 0 0 0 0-6z"/><path d="M14.5 8.6v1.3M14.5 11.4v1.3M14.5 14.2v1.3"/>'),
    tut: sv('<path d="M4 5.5c2.6-1 5.4-1 8 .6v13c-2.6-1.6-5.4-1.6-8-.6z"/><path d="M20 5.5c-2.6-1-5.4-1-8 .6v13c2.6-1.6 5.4-1.6 8-.6z"/>'),
    set: sv('<path d="M10.19 5.24L10.37 2.74L13.63 2.74L13.81 5.24A7 7 0 0 1 15.5 5.94L17.39 4.3L19.7 6.61L18.06 8.5A7 7 0 0 1 18.76 10.19L21.26 10.37L21.26 13.63L18.76 13.81A7 7 0 0 1 18.06 15.5L19.7 17.39L17.39 19.7L15.5 18.06A7 7 0 0 1 13.81 18.76L13.63 21.26L10.37 21.26L10.19 18.76A7 7 0 0 1 8.5 18.06L6.61 19.7L4.3 17.39L5.94 15.5A7 7 0 0 1 5.24 13.81L2.74 13.63L2.74 10.37L5.24 10.19A7 7 0 0 1 5.94 8.5L4.3 6.61L6.61 4.3L8.5 5.94A7 7 0 0 1 10.19 5.24z"/><circle cx="12" cy="12" r="3"/>'),
    // 切换账号：只画一来一回两支箭头（旁边有字；2026-12-23 用户嫌「小人 + 转圈箭头」丑）
    swap: sv('<path d="M4.5 7.8h15M15.9 4.2l3.6 3.6-3.6 3.6"/><path d="M19.5 16.2h-15M8.1 12.6l-3.6 3.6 3.6 3.6"/>'),
    chev: sv('<path d="m9.5 6 6 6-6 6"/>'),
    x: sv('<path d="M7 7l10 10M17 7 7 17"/>'),
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6.5 12.5 3.8 3.8 7.4-8.3"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>',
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
/* c：左边滑出的抽屉。左上那颗留在原处、变成「×」；头像居中，「切换账号」沉到最底下 */
.gzmn-btn.is-x { z-index: 6; }
.gzmn.is-dr { left: 0; top: 0; bottom: 0; width: min(76%, 312px); max-width: none; padding: 0; border-width: 0 2.2px 0 0; border-radius: 0 24px 24px 0; box-shadow: 10px 0 30px rgba(29,27,24,.16); touch-action: pan-y; animation: gzmnDr .28s cubic-bezier(.22,.8,.3,1) both; }
.gzmn.is-dr .gzmn-in { height: 100%; max-height: none; box-sizing: border-box; padding: calc(env(safe-area-inset-top, 0px) + 26px) 14px calc(env(safe-area-inset-bottom, 0px) + 16px) calc(env(safe-area-inset-left, 0px) + 14px); }
.gzmn.is-dr .gzmn-me { width: auto; align-self: center; display: flex; flex-direction: column; gap: 9px; padding: 4px 18px 8px; text-align: center; max-width: calc(100% - 84px); }
.gzmn.is-dr .gzmn-me > i { width: 76px; height: 76px; }
.gzmn.is-dr .gzmn-me > span { max-width: 100%; }
.gzmn.is-dr .gzmn-me b { font-size: 19px; }
.gzmn.is-dr .gzmn-me small { font-size: 12.5px; }
.gzmn.is-dr .gzmn-me > svg { display: none; }
.gzmn.is-dr .gzmn-me b { padding-left: 13px; }
.gzmn.is-dr .gzmn-me b::after { content: ''; display: inline-block; width: 6px; height: 6px; margin: 0 0 3px 7px; border: solid rgba(29,27,24,.42); border-width: 1.6px 1.6px 0 0; transform: rotate(45deg); }
.gzmn.is-dr hr { margin: 8px 12px; }
.gzmn.is-dr .gzmn-me + hr { margin-top: 12px; }
.gzmn.is-dr .gzmn-ls { flex: 1 0 auto; display: flex; flex-direction: column; }
.gzmn.is-dr .gzmn-ls hr:last-of-type { margin-top: auto; }
.gzmn.is-dr .gzmn-it { min-height: 54px; gap: 15px; }
.gzmn.is-dr .gzmn-it b { font-size: 17px; }
.gzmn.is-dr .gzmn-it > svg { width: 25px; height: 25px; }
.gzmn.is-dr.is-off { transition: transform .22s cubic-bezier(.4,0,.8,.5); opacity: 1; transform: translateX(-104%); }
@keyframes gzmnDr { from { transform: translateX(-104%); } }
@media (max-width: 340px), (max-height: 560px) { .gzmn-it, .gzmn.is-dr .gzmn-it { min-height: 42px; } }
@media (max-height: 520px) and (orientation: landscape) { .gzmn:not(.is-dr) { width: 392px; } .gzmn:not(.is-dr) .gzmn-ls { columns: 2; column-gap: 8px; } .gzmn:not(.is-dr) .gzmn-ls hr { display: none; } .gzmn-ls button { break-inside: avoid; } .gzmn hr { margin: 3px 10px; } }
@media (max-height: 520px) { .gzmn.is-dr .gzmn-in { padding-top: 10px; padding-bottom: 8px; } .gzmn.is-dr .gzmn-me { flex-direction: row; padding: 0 0 0 36px; text-align: left; } .gzmn.is-dr .gzmn-me > i { width: 50px; height: 50px; } .gzmn.is-dr .gzmn-me b { padding-left: 0; } .gzmn.is-dr hr, .gzmn.is-dr .gzmn-me + hr { margin: 4px 12px; } }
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
/* 切换账号：账号清单 */
.gzsw .gzsw-card { position: relative; width: min(320px, 100%); padding: 22px 14px 14px; border-radius: 18px; border: 1.5px solid ${INK}; box-shadow: 0 3px 0 ${INK}; background: #fffdf8; color: ${INK}; animation: gz-sp-pop .22s cubic-bezier(.3,.8,.4,1); }
.gzsw h2 { margin: 0 0 14px; font-size: 19px; font-weight: 700; letter-spacing: .08em; text-align: center; }
.gzsw-x { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; padding: 0; border-radius: 50%; border: 1.5px solid ${INK}; background: #fffdf8; color: ${INK}; display: grid; place-items: center; cursor: pointer; }
.gzsw-x::before { content: ''; position: absolute; inset: -8px; }
.gzsw-x svg { width: 20px; height: 20px; }
.gzsw-row { appearance: none; border: 1.5px solid transparent; background: none; font: inherit; color: inherit; text-align: left; width: 100%; display: grid; grid-template-columns: 46px 1fr 24px; align-items: center; gap: 12px; padding: 8px 12px 8px 10px; border-radius: 14px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzsw-row + .gzsw-row { margin-top: 4px; }
.gzsw-row:active { background: #ebe5d8; }
.gzsw-row.is-now { border-color: ${INK}; background: #f7f1e4; cursor: default; }
.gzsw-row > i { width: 46px; height: 46px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font-style: normal; font-weight: 700; }
.gzsw-row > i svg { width: 100%; height: 100%; display: block; }
.gzsw-row.is-add > i { border-style: dashed; border-color: rgba(29,27,24,.45); background: none; color: rgba(29,27,24,.7); }
.gzsw-row.is-add > i svg { width: 24px; height: 24px; }
.gzsw-row b { display: block; font-size: 16px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gzsw-row small { display: block; font-size: 12px; line-height: 1.4; color: rgba(29,27,24,.55); font-variant-numeric: lining-nums; }
.gzsw-row > em { width: 24px; height: 24px; border-radius: 50%; background: ${INK}; color: #fffdf8; display: grid; place-items: center; }
.gzsw-row > em svg { width: 17px; height: 17px; }
.gzsw-row > svg { width: 18px; height: 18px; color: rgba(29,27,24,.4); justify-self: center; }
.gzsw-list { max-height: calc(100vh - 150px); overflow-y: auto; }
/* 登录框：换到某个认识的账号时，拱猪号那栏换成头像 + 名字，只剩密码 */
.gzsw-to { display: flex; flex-direction: column; align-items: center; margin: -4px 0 14px; color: ${INK}; font-family: 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; }
.gzsw-to i { width: 72px; height: 72px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; box-sizing: border-box; font-style: normal; }
.gzsw-to i svg { width: 100%; height: 100%; display: block; }
.gzsw-to b { margin-top: 8px; font-size: 18px; line-height: 1.35; }
.gzsw-to small { font-size: 12.5px; color: rgba(29,27,24,.55); font-variant-numeric: lining-nums; }
#sa-overlay.gzsw-known .gzid-sw, #sa-overlay.gzsw-known .gzid-form > .sa-field:first-child { display: none !important; }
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
    sw: () => openSwitch(),
  };

  /* ── 切换账号 ── */
  const RECENT = 'gzmn.accts', TO = 'gzmn.sw';   // 这台设备上登录过的（只记号 / 名字 / 头像，没有密码和登录凭证；键名不以 gz. 开头，不进账号存档）/ 正要换去哪个
  const user = () => J('site.auth.user.v1').accountId || '';
  const nickNow = () => ls('gs.nick.v1') || J('gz.profile.v1').nick || '我';
  const face = (id) => { const A = window.GongzhuAvatars; return (id && A && A.svg && A.svg(id)) || '我'; };
  const who = () => ({ gid: ls('gz.gid.v1'), nick: nickNow(), av: J('gz.profile.v1').avatar || '' });
  const recent = () => { try { const l = JSON.parse(ls(RECENT) || '[]'); return Array.isArray(l) ? l.filter((x) => x && x.gid) : []; } catch (_) { return []; } };
  function remember() {
    const me = who();
    if (!user() || !me.gid) return;
    const v = JSON.stringify([me].concat(recent().filter((x) => x.gid !== me.gid)).slice(0, 4));
    if (v !== ls(RECENT)) try { localStorage.setItem(RECENT, v); } catch (_) { /* */ }
  }
  function openSwitch() {
    remember();
    const me = who(), others = recent().filter((x) => x.gid !== me.gid);
    const line = (x, now) => '<button type="button" class="gzsw-row' + (now ? ' is-now' : '') + '"' + (now ? ' data-now aria-current="true"' : ' data-gid="' + esc(x.gid) + '"') + '><i>' + face(x.av) + '</i><span><b>' + esc(x.nick) + '</b>' + (x.gid ? '<small>拱猪号 ' + esc(x.gid) + '</small>' : '') + '</span>' + (now ? '<em>' + IC.ok + '</em>' : IC.chev) + '</button>';
    const m = document.createElement('div');
    m.className = 'gzmp-mask is-solo gzsw';
    m.innerHTML = '<div class="gzsw-card" role="dialog" aria-label="切换账号"><h2>切换账号</h2><button type="button" class="gzsw-x" data-x aria-label="关闭">' + IC.x + '</button><div class="gzsw-list">' +
      line(me, true) + others.map((x) => line(x)).join('') + '<button type="button" class="gzsw-row is-add" data-gid=""><i>' + IC.plus + '</i><span><b>其他账号</b></span></button></div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-x],[data-now]')) { m.remove(); return; }
      const b = e.target.closest('[data-gid]');
      if (b) { m.remove(); switchTo(others.find((x) => x.gid === b.dataset.gid) || {}); }
    });
  }
  function switchTo(x) {
    try { sessionStorage.setItem(TO, JSON.stringify({ gid: x.gid, nick: x.nick, av: x.av, t: Date.now() })); } catch (_) { /* */ }
    if (!user()) { const G = window.GongzhuId, A = window.GongzhuAcct; if (G && G.login) G.login('id'); else if (A && A.login) A.login(); dress(); return; }
    // 登录着的：走 gongzhu-acct-pv.js 原来那套（等存好 → 退出 → 刷新 → 开登录框）。清单里已经选过了，它那张确认卡当场替玩家点掉
    const t = document.createElement('i'); t.setAttribute('data-switch', ''); t.hidden = true;
    document.body.appendChild(t); t.click(); t.remove();
    const go = [...document.querySelectorAll('.gzac-m [data-go]')].pop(); if (go) go.click();
  }
  // 登录框换上「切换账号」的样子；框一关就还原（同一个框别处也用）
  function dress() {
    let x = null, n = 0;
    try { x = JSON.parse(sessionStorage.getItem(TO)); } catch (_) { /* */ }
    if (!x) return;
    if (user() || !(Date.now() - x.t < 60000)) { try { sessionStorage.removeItem(TO); } catch (_) { /* */ } return; }   // 没换成（断网没存上）/ 早先留下的：不算数
    const iv = setInterval(() => {
      const ov = q('#sa-overlay'), t = q('#sa-title'), f = ov && q('.gzid-form', ov);
      if (!ov || !ov.classList.contains('open') || !f) { if (++n > 200) clearInterval(iv); return; }
      clearInterval(iv);
      try { sessionStorage.removeItem(TO); } catch (_) { /* */ }
      const id = q('#gzid-in-id', f), pw = q('#gzid-in-pw', f), sb = q('.sa-submit', f), plain = () => { ov.classList.remove('gzsw-known'); const h = q('.gzsw-to', ov); if (h) h.remove(); };
      t.textContent = '切换账号'; sb.textContent = '切换';
      if (x.gid) {
        t.insertAdjacentHTML('afterend', '<div class="gzsw-to"><i>' + face(x.av) + '</i><b>' + esc(x.nick) + '</b><small>拱猪号 ' + esc(x.gid) + '</small></div>');
        ov.classList.add('gzsw-known'); id.value = x.gid; setTimeout(() => pw.focus(), 90);
        f.addEventListener('click', (e) => { if (e.target.closest('[data-forgot]')) plain(); });   // 忘了密码 → 邮箱那栏：两栏都放出来
      }
      const mo = new MutationObserver(() => { if (ov.classList.contains('open')) return; mo.disconnect(); plain(); id.value = ''; sb.textContent = '登录'; });
      mo.observe(ov, { attributes: true, attributeFilter: ['class'] });
    }, 60);
  }

  let btn = null, pan = null, bg = null, row = null;
  function close(slow) {
    if (!pan) return;
    const p = pan, b = bg; pan = bg = null;
    btn.setAttribute('aria-expanded', 'false'); if (DR) { btn.classList.remove('is-x'); paint(); }
    setTimeout(() => {
      p.classList.add('is-off'); b.classList.add('is-off');
      setTimeout(() => { p.remove(); b.remove(); }, DR ? 230 : 180);
    }, slow ? 330 : 0);
  }
  function openMenu() {
    if (pan) { close(); return; }
    const av = q('.gzme-chip .gzme-av'), vd = vipDays(), gid = ls('gz.gid.v1');
    const nick = nickNow();
    const it = (k, ic, t, more, cls) => '<button type="button" class="gzmn-it' + (cls ? ' ' + cls : '') + '" data-k="' + k + '">' + ic + '<b>' + t + '</b>' + (more || '') + '</button>';
    const coins = Me().coins ? Me().coins() : 0;
    bg = document.createElement('div'); bg.className = 'gzmn-bg';
    pan = document.createElement('div'); pan.className = DR ? 'gzmn is-dr' : 'gzmn'; pan.setAttribute('role', 'dialog'); pan.setAttribute('aria-label', '菜单');
    pan.innerHTML = '<div class="gzmn-in"><button type="button" class="gzmn-me' + (vd ? ' is-vip' : '') + '" data-k="me" aria-label="个人档案"><i>' + (av ? av.innerHTML : '') + '</i><span><b>' + esc(nick) + '</b>' + (gid ? '<small>拱猪号 ' + esc(gid) + '</small>' : '') + '</span>' + IC.chev + '</button>' +
      (V === 'b' ? it('led', Me().COIN || '', '<span data-coins>' + coins.toLocaleString('en-US') + '</span>', '', 'is-bal') : '') + '<hr><div class="gzmn-ls">' +
      (V === 'b' ? it('task', IC.task, '每日任务', badge()) + it('vc', vipIc('m'), '会员', vd ? '<small>剩余 ' + vd + ' 天</small>' : '', 'is-vc') : '') +
      it('shop', IC.shop, '商店') + it('code', IC.code, '兑换码') + '<hr>' + it('tut', IC.tut, '教程') + it('set', IC.set, '设置') + '<hr>' + it('sw', IC.swap, '切换账号') + '</div></div>';
    const cv = cover(); cv.append(bg, pan);
    btn.setAttribute('aria-expanded', 'true');
    const S = window.GongzhuSocial;
    if (DR) { btn.classList.add('is-x'); paint(); drag(pan); } else if (S && S.popTail) S.popTail(pan, btn.offsetLeft + btn.offsetWidth / 2 - pan.offsetLeft);
    bg.addEventListener('click', () => close());
    pan.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; close(PAGE[k]); GO[k](); });
    pan.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); btn.focus(); return; }
      const bs = [...pan.querySelectorAll('button')], i = bs.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); }
    });
    pan.querySelector('button').focus({ preventScroll: true });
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
      btn.addEventListener('click', openMenu);
      // a：余额点开就是流水；别的模块用代码点它（绑完邮箱回来…）照旧开「我的」
      chip.addEventListener('click', (e) => { if (!e.isTrusted || !Me().ledger) return; e.stopImmediatePropagation(); Me().ledger(); }, true);
    }
    const n = badge(), op = DR && !!pan, sig = V + n + op;
    if (btn.dataset.sig !== sig) { btn.dataset.sig = sig; btn.innerHTML = op ? IC.x : IC.menu + (V === 'b' ? n : ''); btn.setAttribute('aria-label', op ? '关闭菜单' : V === 'b' && n ? '菜单（有 ' + news() + ' 样可领取）' : '菜单'); }
    if (V === 'a') {
      if (chip.getAttribute('aria-label') !== '猪币流水') chip.setAttribute('aria-label', '猪币流水');
      if (!row) {
        row = document.createElement('div'); row.className = 'gzmn-row'; row.dataset.coverStep = 'main'; row.hidden = f.hidden;
        f.parentNode.insertBefore(row, f);
        row.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) GO[b.dataset.k](); });
      }
      if (row.dataset.sig !== V + n) { row.dataset.sig = V + n; row.innerHTML = '<button type="button" data-k="task"><i>' + IC.task + n + '</i><span>任务</span></button><button type="button" data-k="vc"><i>' + vipIc('r') + '</i><span>会员</span></button>'; }
    }
  }
  let busy = false;
  const tick = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; paint(); }); };
  const go = () => { tick(); remember(); dress(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
