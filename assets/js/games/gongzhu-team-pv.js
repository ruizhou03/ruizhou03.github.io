/* 拱猪 · 组队玩法和主页面的玩法牌（2026-12-25 用户说上线：默认加载；?gzteam=0 关，只管当前标签页）
 *
 * 规则：坐对面的是一队（我 + 对家 对 下家 + 上家），出牌和牌分一概照旧，各算各的分再相加；全红仍要一个人收齐。
 * 终点 = 打满开局单上选的局数，比两队总分。2026-12-25 查过公开资料，这就是大家说的「对家配合」那种打法。
 *
 * 由 toolbox/gongzhu/index.html 加载，给 gongzhu.js / gongzhu-cover.js 用。
 * 没加载时那两份文件里的 window.GongzhuTeam 是空的，全都照旧。机器人的配合写在 gongzhu-ai.js 的 teamEasy / teamNormal / teamHard / teamMaster。
 *
 * 第二轮（2026-12-25 用户看完第一版提的五条）：
 *   1. 主页面照百变小咪：一叠玩法牌左右滑（经典 / 组队），底色和剪影跟着换；开局单里不再有「个人 / 组队」那一栏
 *   2. 队友不写字，看头像底色：我方两个人蓝底、对方两个人橙底，凡是出现四家头像的地方都这样（和百变小咪组队一个办法）。
 *      2026-12-25 试过围巾（先是我和队友一条，再四个人两种颜色），用户：牌桌上有遮挡、没那么好看，换成底色
 *   3. 每局结算：两队站在山坡两头，中间一只猪。谁领先，猪就往对面走
 *   4. 盘终：不排名次。赢的一队站在坡顶、旁边插着旗，猪在坡下守着输的一队；下面两栏是两队的分，再下面一条是每局谁多拿、多拿几分
 *   5. 复盘按「我们队比他们队多几分」来评（gongzhu-review-ai.js 的 team）
 * 猪币（2026-12-26 用户选「6 局赢 +1,500 / 输 −600」上线，?gztmc=0 关，只管单机）：场次、门票和经典一样，算法在 gongzhu-me-pv.js 的 teamPay / teamPrize；关着时不收门票、不输不赢。
 * 联机（2026-12-26）：房间设置里的 team = 打几局，见 gongzhu.js 的 ruleRows / myRoomCfg、服务器 lib/gongzhu-room.js 的「组队」一段；朋友开房不收门票、不输不赢，同经典。
 * 存档单独放一份，和平时那一盘互不影响，跟着账号走（见 KEY）。 */
(function (root) {
  'use strict';

  /* 2026-12-26 起改用 gz. 开头的键名，和经典那盘一样跟着账号存：一盘里有门票和输赢，换了账号不能接着打别人交过门票的那盘。以前那个键里没打完的盘挪过来 */
  const KEY = 'gz.tmatch.v1';
  try { const old = root.localStorage.getItem('gzteam.match.pv'); if (old) { if (!root.localStorage.getItem(KEY)) root.localStorage.setItem(KEY, old); root.localStorage.removeItem('gzteam.match.pv'); } } catch (_) { /* 存不了 */ }
  const SIDES = [[0, 2], [1, 3]], NAME = ['我方', '对方'];
  const sums = (a) => SIDES.map(([x, y]) => (a[x] || 0) + (a[y] || 0));
  const AI = { easy: 'teamEasy', normal: 'teamNormal', hard: 'teamHard', master: 'teamMaster' };
  const tone = (n) => (n < 0 ? ' neg' : n > 0 ? ' pos' : '');
  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TM = '#2f5d8a', TM_D = '#234a70', TM_L = '#e6eef5';   // 我方：和百变小咪组队的第一队同一个蓝
  const TO = '#c7772e', TO_D = '#94521a', TO_L = '#fdeedb';   // 对方：和百变小咪组队里的橙同一个。红绿是分数的正负，金是会员和冠军，都不能用；小字用深的那个才看得清

  const BG = ['#c3d3e5', '#f0dac1'];   // 头像底色：两队的浅一档，又浅又柔（用户两次嫌艳、嫌对比强）。蓝别往中间调深，和云朵、浅蓝小机器人一样深浅时会融进去

  const css = document.createElement('style');
  css.textContent = `
:root { --tm: ${TM}; --tm-d: ${TM_D}; --tm-wash: rgba(47, 93, 138, .09); --to: ${TO}; --to-d: ${TO_D}; --to-wash: rgba(199, 119, 46, .12); --tm-bg: ${BG[0]}; --to-bg: ${BG[1]}; }

/* ───── 主页面：一叠玩法牌 ───── */
.gztm-deck { --mw: min(208px, 53vw, calc((100 * var(--svh, 1vh) - 400px) / 1.333)); display: none; --dw: min(100vw, calc(var(--mw) * 3.1)); width: var(--dw); margin: 0 calc(50% - var(--dw) / 2); flex-direction: column; align-items: center; gap: 4px; }
.has-deck .gztm-deck { display: flex; }   /* 宽屏上旁边那张整张露出来，不切半截 */
/* 上面多留一截：帆、角、耳朵要探出牌的上沿，横着能滑的框会把出去的裁掉 */
.gztm-track { position: relative; z-index: 0; width: 100%; box-sizing: border-box; display: flex; align-items: center; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; padding: 40px 0 44px calc(50% - var(--mw) / 2); margin: -14px 0 -22px; }
.gztm-track::after { content: ''; flex: none; width: calc((var(--dw) - var(--mw)) / 2); height: 1px; }   /* 右边的留空用一格占着：旧浏览器横着滑时不算右内边距，「组队」滑不到中间、一打开就被改回「经典」 */
.gztm-track::-webkit-scrollbar { display: none; }
.gztm-slide { flex: none; width: var(--mw); margin: 0 calc(var(--mw) * -.12); padding: 0; border: 0; background: none; scroll-snap-align: center; cursor: pointer; transform-origin: 50% 85%; -webkit-tap-highlight-color: transparent; }
.gztm-slide:focus-visible { outline: none; } .gztm-slide:focus-visible .gztm-card { outline: 3px solid var(--gz-seal, #b4392c); outline-offset: 3px; }
/* 一张牌 = 一幕景铺满 + 底下白地写名字；画全收在牌里，不出上沿（用户 2026-12-26 看了出沿的说收进来更好看） */
.gztm-card { position: relative; display: block; box-sizing: border-box; width: 100%; aspect-ratio: 3 / 4; --rd: calc(var(--mw) * .092); border-radius: var(--rd); background: #fffdf8; border: 1.5px solid #1d1b18; box-shadow: 0 3px 0 #1d1b18, 0 14px 26px rgba(29, 27, 24, .14); }
.gztm-card > .in, .gztm-card svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.gztm-card svg { overflow: visible; } .gztm-card > .in { overflow: hidden; border-radius: calc(var(--rd) - 1.5px); clip-path: inset(0 round calc(var(--rd) - 1.5px)); }
.gztm-card > b { position: absolute; left: 0; right: 0; bottom: 4.200%; text-align: center; color: #1d1b18; font: 700 calc(var(--mw) * .132)/1.2 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .14em; text-indent: .14em; }
.gztm-card svg * { animation: none !important; }
/* 牌永远不半透明：两张叠着，上面那张一透明，底下那张的边就露出来（用户 2026-12-26 点牌时看到的）。旁边那张要淡，就在它自己上面盖一层纸色（.fog，连底边那条黑的一起盖住）；
   按下去也不照全游戏那套变淡（gz-pr，见 gongzhu.css），改成压暗一点 */
.gztm-card > .fog, .gztm-card::after { position: absolute; inset: -1.5px -1.5px -4.5px; border-radius: var(--rd); background: var(--gz-paper, #f3eee3); opacity: 0; pointer-events: none; }
.gztm-card > .fog { will-change: opacity; } .gztm-card::after { content: ''; background: #1d1b18; }
.gztm-slide.gz-pr { opacity: 1 !important; } .gztm-slide.gz-pr > .gztm-card::after { opacity: .12; }
/* 停在中间那张：船绕着吃水线轻轻晃，后面那道浪左右挪一点（都是整层动，不重画）；滑开就停在原处，不弹回去 */
.gztm-card .rock { transform-origin: 50% 80%; animation: gztm-rock 7s ease-in-out infinite paused; }
.gztm-card .sway { animation: gztm-sway 9s ease-in-out infinite paused; }
.is-now > .gztm-card :is(.rock, .sway) { animation-play-state: running; }
@keyframes gztm-rock { 0%, 100% { transform: none; animation-timing-function: ease-out; } 25% { transform: rotate(1deg); } 75% { transform: rotate(-1deg); animation-timing-function: ease-in; } }
@keyframes gztm-sway { 0%, 100% { transform: none; animation-timing-function: ease-out; } 25% { transform: translateX(-3.500%); } 75% { transform: translateX(3.500%); animation-timing-function: ease-in; } }
/* 翻动（照百变小咪）：旁边那张歪着、沉下去一点、压在后面，跟着手指立起来；转轴在牌的下半截 */
.gztm-slide:first-child { margin-left: 0; } .gztm-slide:last-child { margin-right: 0; }
/* 剪影一种玩法一对：大的从左上角探进来，小的从右下角；跟着手指转进来、转出去（--px = 离这一对还差几张） */
.gztm-sil { position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; display: none; --gz-seal: #b4392c; }
.has-deck > .gztm-sil { display: block; } .has-deck > .gztm-sil ~ .gzme-bg { visibility: hidden; }
.gztm-sil > div { position: absolute; inset: 0; --px: 0; color: #b4392c; } .gztm-sil > div + div { color: var(--tm); }
.gztm-sil i { position: absolute; display: block; will-change: transform; } .gztm-sil svg { display: block; width: 100%; height: auto; overflow: visible; }
.gztm-sil .s1 { left: 0; top: 0; width: min(78vw, 420px); opacity: .11; transform: translateX(calc(var(--px) * min(30vw, 200px))) translate(-22%, -6%) rotate(calc(-6deg + var(--px) * -12deg)); }
.gztm-sil .s2 { right: 0; bottom: 0; width: min(74vw, 400px); opacity: .1; transform: translateX(calc(var(--px) * min(18vw, 120px))) translate(28%, 20%) rotate(calc(14deg + var(--px) * 12deg)); }
.gztm-sil > div + div .s1 { width: min(76vw, 410px); opacity: .15; transform: translateX(calc(var(--px) * min(30vw, 200px))) translate(-9%, -6%) rotate(calc(-7deg + var(--px) * -12deg)); }
.gztm-sil > div + div .s2 { width: min(82vw, 440px); opacity: .14; transform: translateX(calc(var(--px) * min(18vw, 120px))) translate(18%, 26%) rotate(calc(10deg + var(--px) * 40deg)); }   /* 船舵：滑的时候跟着转 */
.gztm-dots { display: flex; gap: 7px; margin: 2px 0 6px; }
.gztm-dots i { width: 7px; height: 7px; border-radius: 4px; background: #cfc6b6; transition: width .25s ease, background .25s ease; }
.gztm-dots i.is-on { width: 18px; background: var(--gz-ink, #1d1b18); }
@media (orientation: portrait) { .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: max(calc(env(safe-area-inset-top, 0px) + 84px), calc(50 * var(--svh, 1vh) - 296px)); } }
@media (orientation: landscape) { .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: max(calc(env(safe-area-inset-top, 0px) + 70px), calc(50 * var(--svh, 1vh) - 300px)); } }
.gzc.has-deck .gz-cover-title { margin: 0 0 6px; }
.gzc.has-deck .gzwm-ch { width: 92px; height: 92px; }
@media (min-width: 700px) and (min-height: 820px) { .gzc.has-deck .gztm-deck { --mw: 240px; } .gzc.has-deck .gzwm-ch { width: 116px; height: 116px; } .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: calc(50 * var(--svh, 1vh) - 350px); } }
@media (max-height: 640px) { .gzc.has-deck .gzwm-ch { width: 64px; height: 64px; } .gztm-deck { --mw: max(44px, min(170px, calc((100 * var(--svh, 1vh) - 342px) / 1.333))); } }
/* 又宽又矮（电脑上把网页放大到 150%～200%）：字标在左边，右半边只有牌和两颗键，牌能大不少。以前跟着上一条一路缩到 0：两张牌看不见、换不了玩法，背景还停在「组队」那幅（2026-12-26 刁钻测试第二十二轮） */
@media (orientation: landscape) and (max-height: 540px) and (min-width: 500px) { .gztm-deck { --mw: max(44px, min(150px, calc((100 * var(--svh, 1vh) - 266px) / 1.333))); } .gzc.has-deck .gzc-side { overflow-x: hidden; } }
/* 又窄又矮（手机上下分屏、很小的旧手机；2026-12-27 刁钻测试第五十四轮）：以前牌的上下留得太多，两张玩法牌缩成指甲盖大，底下反而空着一截 */
@media (max-height: 552px) and (max-width: 499px) {
  .gzc.has-deck .gztm-deck { --mw: max(44px, min(158px, calc((100 * var(--svh, 1vh) - 284px) / 1.333))); }
  .gztm-deck .gztm-track { padding-top: 10px; padding-bottom: 16px; margin-top: 0; margin-bottom: 0; }
  .gztm-deck .gztm-dots { margin: 0; }
}
/* 不到半屏高：宽比高大、按横屏排，字标往上顶会盖住「签到」两个字。收起右上角三颗键底下的字（读屏照样念），字标小一号、往上挪，省下的全给玩法牌 */
@media (max-height: 430px) and (max-width: 499px) {
  .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: calc(env(safe-area-inset-top, 0px) + 58px); }
  .gzc.has-deck .gzwm-ch { width: 56px; height: 56px; }
  .gzc.has-deck .gztm-deck { --mw: max(44px, calc((100 * var(--svh, 1vh) - 250px) / 1.333)); }
  .gzmn-row button > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}


/* 开局单 */
.gzc-start.is-team small { display: none; }

/* ───── 牌桌 ───── */
.gztm-on .gz-seat:not(.is-turn) .gz-avatar { border-color: var(--tc, var(--tm)); box-shadow: 0 0 0 1px var(--tc, var(--tm)); }
.gztm-on :is(.gz-seat-left, .gz-seat-right) { --tc: var(--to); --tbg: var(--to-bg); }
.gztm-on .gz-av-face > svg > circle:first-child { fill: var(--tbg, var(--tm-bg)); }   /* 头像自带的那层圆底换成队色 */
/* 联机等人页：位子先按两队上色（空位是同色的虚线圈） */
.is-lobby.gztm-lb :is(.gz-seat-left, .gz-seat-right) { --tc: var(--to); --tbg: var(--to-bg); }
.is-lobby.gztm-lb .gz-lobby-seat .gz-avatar { border-color: var(--tc, var(--tm)); }
.is-lobby.gztm-lb .gz-lobby-seat:not(.is-empty) .gz-avatar { box-shadow: 0 0 0 1px var(--tc, var(--tm)); }
.is-lobby.gztm-lb .gz-lobby-seat .gz-av-face > svg > circle:first-child { fill: var(--tbg, var(--tm-bg)); }
.is-lobby.gztm-lb .gz-lobby-seat.is-empty .gz-av-face { color: var(--tc, var(--tm)); }
/* 两队比分（2026-12-26 用户：塞在左上角拥挤、不好看）：从顶栏里挪出来自己占一行，左我方、右对方。中间一条路分成两队的颜色，猪站在分界上——
   谁领先，谁那一段就长，猪往对面走，和每局结算那只猪一个意思。电脑、平板横着时顶栏正中有空，就摆在顶栏里 */
.gztm-sb { display: none; grid-area: bar; place-self: center; width: min(430px, 46%); height: 34px; margin: 0; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent;
  grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 13px; align-items: end; font: 700 14px/1 'GZ Serif', 'Noto Serif SC', serif; white-space: nowrap; --pw: 38px; --by: 12px; }   /* --by：条离这一行底边多高，正好在「我方」「对方」两个字的正中（用户 2026-12-27）；改字号、改 span 的 padding-bottom 要跟着改 */
.gztm-on .gztm-sb { display: grid; }
.gztm-sb:focus-visible { outline: 2px solid var(--gz-seal, #b4392c); outline-offset: 2px; border-radius: 8px; }
.gztm-sb > span { display: flex; align-items: baseline; gap: 7px; padding-bottom: 5px; color: var(--to-d); } .gztm-sb > span.is-us { color: var(--tm); }
.gztm-sb b { min-width: 2.75em; font-size: 20px; line-height: 1; font-variant-numeric: lining-nums; color: var(--gz-ink-mute, #6a6358); text-align: right; } .gztm-sb .is-us b { text-align: left; }
.gztm-sb b.is-long { min-width: 3.42em; }
.gztm-sb b.neg { color: var(--gz-seal, #b4392c); } .gztm-sb b.pos { color: var(--gz-good, #3d6b4f); }
.gz-fxpop.is-low { --o: var(--gz-paper, #f3eee3); text-shadow: 1.6px 0 var(--o), 1.1px 1.1px var(--o), 0 1.6px var(--o), -1.1px 1.1px var(--o), -1.6px 0 var(--o), -1.1px -1.1px var(--o), 0 -1.6px var(--o), 1.1px -1.1px var(--o), 0 0 6px var(--o); }   /* 飘的分压在头像上（见 keepBelow），勾一圈边才看得清 */
.gztm-sb .gztm-way { position: relative; height: 100%; --at: calc(var(--pw) / 2 + (100% - var(--pw)) * var(--k, .5)); }
.gztm-sb .gztm-way u { position: absolute; bottom: var(--by); height: 4px; border-radius: 2px; background: var(--to); left: 0; right: 0; }
.gztm-sb .gztm-way u + u { right: auto; width: var(--at); background: var(--tm); box-shadow: 1.5px 0 0 var(--gz-paper, #f3eee3); }
.gztm-sb .gztm-way i { position: absolute; left: var(--at); bottom: calc(var(--by) + 2px); width: var(--pw); margin-left: calc(var(--pw) / -2); }
.gztm-sb .gztm-way i svg { display: block; width: 100%; height: auto; overflow: visible; }
.gztm-sb .gztm-way i.is-l svg { transform: scaleX(-1); }
.gztm-sb .gztm-way.is-go u + u { transition: width var(--ms) cubic-bezier(.4, 0, .3, 1); } .gztm-sb .gztm-way.is-go i { transition: left var(--ms) cubic-bezier(.4, 0, .3, 1); }
.gztm-sb .gztm-way.is-go :is(.p2-la, .p2-lb) { transform-box: fill-box; transform-origin: 50% 0; animation: gztm-la .24s ease-in-out infinite alternate; } .gztm-sb .gztm-way.is-go .p2-lb { animation-direction: alternate-reverse; }
#gzTable.is-art .gztm-sb > span { --o: #fffdf8; text-shadow: 1.6px 0 var(--o), 1.1px 1.1px var(--o), 0 1.6px var(--o), -1.1px 1.1px var(--o), -1.6px 0 var(--o), -1.1px -1.1px var(--o), 0 -1.6px var(--o), 1.1px -1.1px var(--o); }   /* 图案桌布上勾一圈米白边，和吃牌的分数一样 */
#gzTable.is-art .gztm-sb .gztm-way u { box-shadow: 0 0 0 1.6px #fffdf8; }
@media (max-aspect-ratio: 1/1) and (min-height: 500px) {
  .gztm-sb { grid-area: tm; width: auto; place-self: stretch; margin: 0 8px; --pw: 36px; --by: 9px; } .gztm-sb > span { padding-bottom: 2px; }   /* 条抬上去，猪的头会顶到右上的圆钮：字往下挪一点、猪小一点 */
  .gztm-on .gz-table { grid-template-rows: 46px 43px auto minmax(calc(var(--th) * 2 + var(--midgap-tm, 4px)), 1fr) auto auto; grid-template-areas: "bar bar bar" "tm tm tm" "left top right" "center center center" "me me me" "hand hand hand"; }
}
@media (max-aspect-ratio: 1/1) and (min-height: 500px) and (max-height: 640px), (min-height: 500px) and (min-aspect-ratio: 4/5) and (max-aspect-ratio: 1/1) and (max-height: 900px) {   /* 矮屏、展开的折叠屏：顶栏上下的空、桌心两张牌之间的空各让一点，牌面不会因此变小 */
  .gztm-sb { height: 29px; --pw: 28px; --by: 8px; } .gztm-sb b { font-size: 18px; } .gztm-sb > span { font-size: 13px; padding-bottom: 1px; }
  .gztm-on .gz-table { grid-template-rows: 34px 35px auto minmax(calc(var(--th) * 2 + var(--midgap-tm, 4px)), 1fr) auto auto; }
}
@media (min-height: 500px) and (min-aspect-ratio: 4/5) and (max-aspect-ratio: 1/1) and (max-height: 900px) { .gztm-sb { height: 32px; } .gztm-on .gz-table { grid-template-rows: 34px 38px auto minmax(calc(var(--th) * 2 + var(--midgap-tm, 4px)), 1fr) auto auto; } }   /* 折叠屏的条长，猪走到头正好在圆钮底下：再往下让一点 */
/* 手机竖着上下分屏、小窗，宽比高大却只有手机那么宽：顶栏正中没有空，比分条照样自己占一行（以前横着摆，和「第 N 局」、右上角圆钮叠在一起；2026-12-27 刁钻测试第五十四轮） */
@media (min-aspect-ratio: 1001/1000) and (max-width: 639px), (max-height: 499.9px) and (max-width: 639px) {
  .gztm-sb { grid-area: tm; width: auto; place-self: stretch; height: 27px; margin: 0 8px; --pw: 26px; --by: 8px; } .gztm-sb b { font-size: 18px; } .gztm-sb > span { font-size: 13px; padding-bottom: 1px; }
  .gztm-on .gz-table { grid-template-rows: 34px 29px auto minmax(calc(var(--th) * 2 + 4px), 1fr) auto auto; grid-template-areas: "bar bar bar" "tm tm tm" ". top ." "left center right" "me me me" "hand hand hand"; }
}
@media (max-width: 349px) { .gztm-sb { column-gap: 9px; } .gztm-sb > span { gap: 4px; } }

.gztm-on .gz-lead { font-size: calc(var(--th) * 1.05 * var(--lds, 1)); }   /* 桌心的大花色：见 roomy */

/* ───── 每局结算：上面是记分牌 + 山坡，下面两栏各两个人 ───── */
.gz-dialog.has-rd.is-tmrd { --bh: 112px; --aw: 46px; --cw: 86px; --pw: 60px; --pr: 118px; --wi: 30px; }   /* 头像 / 一队两个人 / 猪多宽；--pr = 猪离两边最近到哪，免得压到人；--wi = 脚下那条道两头各收进去多少 */
.gz-dialog.has-rd.is-tmrd > h2 { padding-bottom: 0; }
.gz-dialog .gztm-res.gzb { gap: 0; }
.gz-dialog .gztm-stage { position: relative; height: var(--bh, 112px); margin: 0 -2px; }
.gz-dialog .gztm-camp { position: absolute; z-index: 1; bottom: 6px; width: var(--cw); display: flex; flex-wrap: wrap; justify-content: center; }
.gz-dialog .gztm-camp.is-us { left: 0; } .gz-dialog .gztm-camp.is-them { right: 0; }
.gz-dialog .gztm-camp > p { flex: 0 0 100%; margin: 0 0 9px; text-align: center; white-space: nowrap; font: 700 13px/1.2 'GZ Serif', 'Noto Serif SC', serif; color: var(--gz-ink-mute, #6f675b); }
.gz-dialog .gztm-camp.is-us > p { color: var(--tm); } .gz-dialog .gztm-camp.is-them > p { color: var(--to-d); }
.gz-dialog .gztm-camp > p b { display: flex; justify-content: center; margin-top: 1px; font-size: 27px; line-height: 1; color: var(--gz-ink-mute, #6f675b); }
.gz-dialog .gztm-camp > p b.is-long { font-size: 23px; line-height: 27px; }
.gz-dialog .gztm-camp > p { text-shadow: 0 2px 0 #fffdf8, 0 -2px 0 #fffdf8, 2px 0 0 #fffdf8, -2px 0 0 #fffdf8, 1.500px 1.500px 0 #fffdf8, -1.500px 1.500px 0 #fffdf8, 1.500px -1.500px 0 #fffdf8, -1.500px -1.500px 0 #fffdf8; }   /* 别的桌布这里有树有山，描一圈白边才看得清 */
.gz-dialog .gztm-camp > p b.neg { color: var(--gz-seal, #b4392c); } .gz-dialog .gztm-camp > p b.pos { color: var(--gz-good, #3d7d4f); }
.gz-dialog .gztm-av { position: relative; flex: none; width: var(--aw, 47px); height: var(--aw, 47px); }
.gz-dialog .gztm-av > i { display: block; width: 100%; height: 100%; box-sizing: border-box; border-radius: 50%; overflow: hidden; background: #fffdf8; box-shadow: 0 0 0 2px #fffdf8, 0 0 0 3.5px rgba(29, 27, 24, .3); font-style: normal; }
.gz-dialog .gztm-av > i svg { display: block; width: 100%; height: 100%; }
.gz-dialog .gztm-camp.is-us .gztm-av > i, .gz-dialog .gztm-one.is-us .gztm-av > i { box-shadow: 0 0 0 2px #fffdf8, 0 0 0 4px var(--tm); }
.gz-dialog .gztm-camp .gztm-av + .gztm-av { margin-left: -7px; }
.gz-dialog .gztm-camp .gztm-av:nth-of-type(1) { z-index: 1; }
.gz-dialog .gztm-camp.is-them .gztm-av > i { box-shadow: 0 0 0 2px #fffdf8, 0 0 0 4px var(--to); }
/* 脚下那条道 = 拔河：蓝的一截归我方、另一截归对方，猪站在分界上；领先的一队那截上有箭头推着猪走，正中一面红旗是起点。领先几分不写：两队的总分就在上面（用户 2026-12-25） */
.gz-dialog .gztm-way { position: absolute; left: var(--wi); right: var(--wi); bottom: 1px; height: 14px; box-sizing: border-box; border: 2.500px solid #fffdf8; border-radius: 7px; overflow: hidden; background: var(--to); }
.gz-dialog .gztm-way > i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--tm); box-shadow: 1.500px 0 0 #fffdf8; } .gz-dialog .gztm-way > i.r { right: 0; background: none; box-shadow: none; }
.gz-dialog .gztm-way u { position: absolute; top: 0; bottom: 0; width: 48px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='9'%3E%3Cpath d='M4 1.500l3.500 3-3.500 3' fill='none' stroke='%23fffdf8' stroke-width='1.700' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") 0 0 / 12px 9px repeat-x; }
.gz-dialog .gztm-way.is-us u { right: 32px; -webkit-mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); }
.gz-dialog .gztm-way.is-them u { right: auto; left: 32px; transform: scaleX(-1); -webkit-mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); }
.gz-dialog .gztm-mid { position: absolute; left: 50%; bottom: 2px; width: 30px; height: 66px; margin-left: -7px; overflow: visible; }   /* 红旗插在这条道正中（用户 2026-12-25：白旗像投降）：杆子扎进道里（有个洞），比猪高，猪走到中间也看得见旗面 */
.gz-dialog .gztm-pig { position: absolute; z-index: 1; bottom: 5px; width: var(--pw); margin-left: calc(var(--pw) / -2); }
.gz-dialog .gztm-pig svg { display: block; width: 100%; height: auto; overflow: visible; }
.gz-dialog .gztm-pig.is-l svg { transform: scaleX(-1); }
.gz-dialog .gztm-pig.is-walk .p2-la { animation: gztm-la .17s ease-in-out infinite alternate; } .gz-dialog .gztm-pig.is-walk .p2-lb { animation: gztm-la .17s ease-in-out infinite alternate-reverse; }
.gz-dialog .gztm-pig.is-walk :is(.p2-la, .p2-lb) { transform-box: fill-box; transform-origin: 50% 0; }
@keyframes gztm-la { from { transform: rotate(-27deg); } to { transform: rotate(27deg); } }
.gz-dialog .gztm-two { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 25px; padding-top: 14px; }
.gz-dialog .gztm-two::before { content: ''; position: absolute; left: 50%; top: 14px; bottom: 4px; border-left: 1px dashed rgba(29, 27, 24, .2); }
.gz-dialog .gztm-half { display: contents; }   /* 两栏的同一行一样高：左右两边的名字对得齐 */
.gz-dialog .gztm-half > * { grid-column: 1; min-width: 0; } .gz-dialog .gztm-half.is-them > * { grid-column: 2; }
.gz-dialog .gztm-half > :nth-child(1) { grid-row: 1; } .gz-dialog .gztm-half > :nth-child(2) { grid-row: 2; } .gz-dialog .gztm-half > :nth-child(3) { grid-row: 3; }
.gz-dialog .gztm-hd { display: flex; align-items: baseline; justify-content: space-between; padding: 0 0 8px; font: 700 13px/1.2 'GZ Serif', 'Noto Serif SC', serif; color: var(--gz-ink-mute, #6f675b); white-space: nowrap; }
.gz-dialog .gztm-hd > b { font-size: 19px; line-height: 1; } .gz-dialog .gztm-hd > b.neg { color: var(--gz-seal, #b4392c); } .gz-dialog .gztm-hd > b.pos { color: var(--gz-good, #3d7d4f); }
.gz-dialog .gztm-half .gzb-row { padding: 8px 0; border-radius: 0; gap: 0; border-top: 1px solid rgba(29, 27, 24, .1); justify-content: flex-start; }
.gz-dialog .gztm-half .gzb-top { gap: 6px; flex-wrap: wrap; row-gap: 6px; }
.gz-dialog .gztm-half .gzb-av { width: 24px; height: 24px; }
.gz-dialog .gztm-half .gzb-nm { flex: 1 1 0; min-width: 0; max-width: none !important; font-size: 13px; }
.gz-dialog .gztm-half .gzb-d { min-width: 0; margin-left: 0 !important; font-size: 15px; }
.gz-dialog .gztm-half .gzb-top .gz-res-caps { order: 3; flex: 0 0 100%; width: 100%; min-height: 34px; }
.gz-dialog .gztm-half .gz-res-caps:empty { display: none; }
.gz-dialog .gztm-half .gz-fan { margin: 0 !important; }   /* 牌桌上红桃多了往两边伸，这里只在自己那一栏里叠紧（见 fans） */
.gz-dialog.is-tmrd > .is-rd .cl { display: none; }   /* 天上写着两队的总分，云让开 */
@media (max-width: 374px) {
  .gz-dialog.has-rd.is-tmrd { --aw: 40px; --cw: 75px; --pw: 50px; --pr: 102px; --wi: 24px; }
  .gz-dialog .gztm-camp > p b { font-size: 23px; } .gz-dialog .gztm-camp > p b.is-long { font-size: 20px; }
  .gz-dialog .gztm-half .gzvn-cr { display: none; }   /* 会员标志让给名字，名字的颜色还在 */
  .gz-dialog .gztm-two { column-gap: 21px; } .gz-dialog .gztm-half .gzb-top { column-gap: 4px; } .gz-dialog .gztm-half .gzb-av { width: 21px; height: 21px; } .gz-dialog .gztm-half .gzb-d { font-size: 14px; }
  .gz-dialog .gztm-half .gzb-d.is-long { font-size: 12.5px; } .gz-dialog .gztm-half .gzb-d.is-xl { font-size: 11px; }   /* 四位数以上收小一点：六个字的名字才放得下（2026-12-26 刁钻测试） */
}

/* ───── 盘终：一幕景 + 下面两栏（和每局结算同一套） ───── */
.gz-dialog.is-tmfin.has-pod > .gz-dialog-body { margin: -18px -20px 0; padding: 0 20px; } .gz-dialog.is-tmfin .gz-fin.gztm-fin { padding: 0; }   /* 18 = 弹窗自己的上边距：景要顶到头 */
.gz-dialog .gztm-fin { --sh: 262px; --ed: #cdb99b; --bk: #f4e4d3; --tr: #dcc3b0; }
html[data-gzft='vip'] .gztm-fin { --ed: #c79a3e; --bk: #efe0b8; --tr: #d9bd7c; } html[data-gzft='qing'] .gztm-fin { --ed: #a9b980; --bk: #dfe6c8; --tr: #b9c894; } html[data-gzft='pond'] .gztm-fin { --ed: #8fbcab; --bk: #cfe5dd; --tr: #a3cabd; } html[data-gzft='snow'] .gztm-fin { --ed: #b5cad7; --bk: #e6eef4; --tr: #bfd2de; } html[data-gzft='wheat'] .gztm-fin { --ed: #d3a651; --bk: #f3dda4; --tr: #dcb96e; }
.gz-dialog .gztm-fin .gzp-podium { position: relative; display: block !important; height: var(--sh) !important; margin: 0 -20px !important; padding: 0 !important; border: 0; }
.gz-dialog .gztm-fin + .gzp-front, .gz-dialog .gztm-fin .gzp-front { display: none; }
.gz-dialog .gztm-ttl { position: absolute; z-index: 3; left: 0; right: 0; top: 20px; margin: 0; text-align: center; font: 700 30px/1.15 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .12em; text-indent: .12em; }
.gz-dialog .gztm-land { position: absolute; left: 0; bottom: 0; width: 100%; height: 238px; overflow: visible; }
.gz-dialog .gztm-land path { vector-effect: non-scaling-stroke; }
.gz-dialog .is-w1 .gztm-land { transform: scaleX(-1); }
.gz-dialog .gztm-duo { position: absolute; z-index: 2; display: flex; }
.gz-dialog .gztm-duo .gztm-av { width: var(--aw); height: var(--aw); } .gz-dialog .gztm-duo .gztm-av + .gztm-av { margin-left: calc(var(--aw) * -.13); }
.gz-dialog .gztm-duo .gztm-av > i { box-shadow: 0 0 0 2.500px #fffdf8, 0 0 0 5px var(--tm); } .gz-dialog .gztm-duo.is-them .gztm-av > i { box-shadow: 0 0 0 2.500px #fffdf8, 0 0 0 5px var(--to); }
.gz-dialog .gztm-duo.is-up { --aw: 74px; bottom: 82px; } .gz-dialog .gztm-duo.is-dn { --aw: 46px; bottom: 16px; }
.gz-dialog .is-w0 .gztm-duo.is-up { left: 34px; } .gz-dialog .is-w0 .gztm-duo.is-dn { right: 20px; }
.gz-dialog .is-w1 .gztm-duo.is-up { right: 34px; } .gz-dialog .is-w1 .gztm-duo.is-dn { left: 20px; }
.gz-dialog .gztm-flag { position: absolute; z-index: 1; bottom: 76px; width: 74px; height: 128px; overflow: visible; }
.gz-dialog .is-w0 .gztm-flag { left: 160px; } .gz-dialog .is-w1 .gztm-flag { right: 160px; transform: scaleX(-1); }
.gz-dialog .gztm-flag .fl { transform-box: fill-box; transform-origin: 0 50%; animation: gztm-wave 2.4s ease-in-out infinite; }
@keyframes gztm-wave { 0%, 100% { transform: skewY(-3deg) scaleX(1); } 50% { transform: skewY(5deg) scaleX(.94); } }
.gz-dialog .gztm-fin .gztm-pig { z-index: 2; bottom: 20px; width: 66px; margin: 0; } .gz-dialog .is-w0 .gztm-pig { right: 112px; } .gz-dialog .is-w1 .gztm-pig { left: 112px; }
.gz-dialog .gztm-fin .gztm-two { padding-top: 10px; z-index: 1; }
.gz-dialog .gztm-deco { position: absolute; bottom: 0; overflow: visible; }
.gz-dialog .gztm-trees { position: absolute; inset: 0; } .gz-dialog .is-w1 .gztm-trees { transform: scaleX(-1); }
.gz-dialog .gztm-conf { position: absolute; inset: 0; } .gz-dialog .gztm-conf i { position: absolute; width: 5px; height: 9px; border-radius: 1.500px; background: var(--c); transform: rotate(var(--r)); }
.gz-dialog .gztm-fin .gztm-hd { padding-bottom: 7px; font-size: 14px; } .gz-dialog .gztm-fin .gztm-hd > b { font-size: 26px; }
.gz-dialog .gztm-half.is-us .gztm-hd > span { color: var(--tm); } .gz-dialog .gztm-half.is-them .gztm-hd > span { color: var(--to-d); }
.gz-dialog .gztm-road { position: relative; z-index: 1; --rt: 22px; --rb: 23px; --ax: calc(var(--rt) + (100% - var(--rt) - var(--rb)) * var(--k)); height: 92px; margin: 8px -20px 0; }   /* 盘终「一路谁领先」：左右通到弹窗边，一条地平线（--k 由 road() 按两边各领先过多少定），上面我方的山、下面对方的谷。--rt / --rb 留给旗子和「我方 / 对方」，山谷那头本来就有空的（is-t / is-b）不用留，曲线能更高 */
.gz-dialog .gztm-road.is-t { --rt: 8px; } .gz-dialog .gztm-road.is-b { --rb: 6px; }
.gz-dialog .gztm-road::before { content: ''; position: absolute; left: 0; right: 0; top: var(--ax); border-top: 1.500px solid var(--ed); opacity: .55; }
.gz-dialog .gztm-road > p { position: absolute; left: 20px; margin: 0; font: 700 12.500px/1 'GZ Serif', 'Noto Serif SC', serif; color: var(--tm-d); top: calc(var(--ax) - 19.500px); } .gz-dialog .gztm-road > p + p { color: var(--to-d); top: calc(var(--ax) + 7px); }
.gz-dialog .gztm-road > div { position: absolute; left: 56px; right: 42px; top: var(--rt); bottom: var(--rb); }
.gz-dialog .gztm-road .ln { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; } .gz-dialog .gztm-road .ln path { vector-effect: non-scaling-stroke; }
.gz-dialog .gztm-road i { position: absolute; box-sizing: border-box; width: 9px; height: 9px; margin: -4.500px 0 0 -4.500px; border-radius: 50%; border: 2px solid #a79c8b; background: #fffdf8; } .gz-dialog .gztm-road i.up { border-color: var(--tm); } .gz-dialog .gztm-road i.dn { border-color: var(--to); }
.gz-dialog .gztm-road i.is-0 { width: 6px; height: 6px; margin: -3px 0 0 -3px; border: 0; background: var(--ed); }
.gz-dialog .gztm-road .gztm-pin { position: absolute; width: 17px; height: 29px; margin: -29px 0 0 -1.200px; overflow: visible; }
@media (min-height: 710px) { .gz-dialog .gztm-road { --rt: 26px; height: 126px; } .gz-dialog .gztm-road .gztm-pin { width: 20px; height: 34px; margin: -34px 0 0 -1.300px; } }   /* 屏幕够高才放高，矮屏弹窗不变高、不用滚 */
.gz-dialog .gztm-fin.is-tie { --sh: 206px; } .gz-dialog .is-tie .gztm-duo.is-up { --aw: 58px; bottom: 34px; } .gz-dialog .is-tie .gztm-duo.is-us { left: 18px; } .gz-dialog .is-tie .gztm-duo.is-them { right: 18px; } .gz-dialog .is-tie .gztm-pig { left: 50%; margin-left: -33px; bottom: 36px; }
/* 算猪币的盘：上面多一截天，右上角余额，标题下面我这一盘的输赢 */
.gz-dialog .gztm-fin.has-pay .gzp-podium { height: calc(var(--sh) + 50px) !important; } .gz-dialog .gztm-fin.has-pay .gztm-ttl { top: 43px; }
.gz-dialog .gztm-fin .gzp-bal { z-index: 4; top: 14px; right: -4px; }
.gz-dialog .gztm-fin > .gzp-pay { position: absolute; z-index: 3; left: 0; right: 0; top: 81px; gap: 5px; font-size: 21px; } .gz-dialog .gztm-fin > .gzp-pay .gzme-coin { width: 23px; height: 23px; }
.gz-dialog .gztm-fin > .gzp-pay.is-up { color: var(--gz-good, #3d7d4f); } .gz-dialog .gztm-fin > .gzp-pay.is-down { color: var(--gz-seal, #b4392c); }
@media (max-width: 374px), (max-height: 630px) {   /* 矮屏（小手机、浏览器窗口不高的电脑）也用小一号的景：放不下要滚时，走势被裁掉、天和山也没了（2026-12-26 刁钻测试） */
  .gz-dialog .gztm-fin { --sh: 232px; } .gz-dialog .gztm-ttl { top: 18px; font-size: 27px; }
  .gz-dialog .gztm-duo.is-up { --aw: 60px; bottom: 74px; } .gz-dialog .gztm-duo.is-dn { --aw: 38px; bottom: 15px; }
  .gz-dialog .is-w0 .gztm-duo.is-up { left: 26px; } .gz-dialog .is-w1 .gztm-duo.is-up { right: 26px; } .gz-dialog .is-w0 .gztm-duo.is-dn { right: 16px; } .gz-dialog .is-w1 .gztm-duo.is-dn { left: 16px; }
  .gz-dialog .gztm-flag { height: 112px; width: 64px; bottom: 70px; } .gz-dialog .is-w0 .gztm-flag { left: 130px; } .gz-dialog .is-w1 .gztm-flag { right: 130px; }
  .gz-dialog .gztm-fin .gztm-pig { width: 54px; bottom: 19px; } .gz-dialog .is-w0 .gztm-pig { right: 92px; } .gz-dialog .is-w1 .gztm-pig { left: 92px; }
  .gz-dialog .is-tie .gztm-duo.is-up { --aw: 48px; bottom: 30px; } .gz-dialog .is-tie .gztm-pig { margin-left: -27px; bottom: 32px; }
  .gz-dialog .gztm-fin .gztm-hd > b { font-size: 22px; } .gz-dialog .gztm-fin .gztm-hd > b.is-xl { font-size: 18px; } .gz-dialog .gztm-road { height: 82px; margin-top: 7px; } .gz-dialog .gztm-road > div { left: 52px; right: 36px; }
}
@media (max-height: 709px) { .gz-dialog .gztm-fin .gzb-row .gzb-d, .gz-dialog .gztm-fin .gzb-row .gzb-nt { line-height: 1.6; } }   /* 全站正文行高 1.85 会把每行撑高 4 像素，390×664 / 375×667 正好多出几像素：弹窗变成要滚的样子，天没了、走势底下被切掉一截 */
@media (max-width: 374px) and (max-height: 600px) { .gz-dialog .gztm-road { height: 78px; } }   /* 320×568 还差 3 像素 */
@media (max-height: 666px) {   /* 矮屏：标题和余额同一行、靠左，不多占高 */
  .gz-dialog .gztm-fin.has-pay .gzp-podium { height: calc(var(--sh) + 6px) !important; } .gz-dialog .gztm-fin.has-pay .gztm-ttl { top: 15px; left: 20px; text-align: left; text-indent: 0; font-size: 23px; letter-spacing: .08em; }
  .gz-dialog .gztm-fin > .gzp-pay { top: 45px; justify-content: flex-start; font-size: 18px; } .gz-dialog .gztm-fin > .gzp-pay .gzme-coin { width: 20px; height: 20px; }
}
@media (max-height: 600px) { .gz-dialog.is-tmfin { max-height: calc(100% + 12px); } .gz-dialog .gztm-road { height: 74px; margin-top: 4px; } }   /* 再矮：弹窗离屏幕上下各留 10 */


/* 「分数」弹窗顶上的两队合计 */
.gztm-line { display: flex; margin: 0 0 12px; border-radius: 12px; overflow: hidden; box-shadow: inset 0 0 0 1px var(--gz-ink-faint, rgba(29, 27, 24, .16)); }
.gztm-line > span { flex: 1; display: flex; align-items: baseline; justify-content: center; gap: 8px; padding: 8px 4px; font-size: 14px; }
.gztm-line > span.is-us { background: var(--tm-wash); color: var(--tm); }
.gztm-line > span:not(.is-us) { background: var(--to-wash); color: var(--to-d); }
.gztm-line b { font-size: 19px; color: var(--gz-ink-mute, #6f675b); } .gztm-line b.neg { color: var(--gz-seal, #b4392c); } .gztm-line b.pos { color: var(--gz-good, #3d7d4f); }
@media (prefers-reduced-motion: reduce) { .gztm-flag .fl, .gztm-card :is(.rock, .sway) { animation: none !important; } }
`;
  document.head.appendChild(css);

  /* ───── 画 ───── */
  let seq = 0;   // 玩法牌上每张图自己的裁切 id
  // 头像自带的那层圆底换成队色。i = 0 我方、1 对方
  const dress = (face, i) => face.replace(/(<circle cx="32" cy="32" r="32" fill=")[^"]*/, '$1' + BG[i ? 1 : 0]);

  /* 玩法牌上的画（240 × 320 格）：「同舟」—— 经典是一只猪一条船，组队是猪和羊坐一条船。
   * 用户 2026-12-26 在三个方向里定了它，又在四个版本里定了「近景」：人物放大，船左右伸出画面。
   * 姿势也定了：下巴搁在船沿、两只圆蹄子紧挨着脸搭着，羊不画蹄子。用户嫌过：长胳膊垂在船外、趴在船沿上的人样上半身、两只蹄子离脸太远 —— 别再画成人
   * 一张牌从下往上叠几层，每层 [样子, 画]：rock = 跟着船晃，sway = 浪左右挪；全裁在牌里 */
  const inner = (h) => (h || '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>[\s\S]*$/g, '');
  let dkN = 0;   // 渐变的 id，一张一个
  function cardArt(team, sheepSvg) {
    const F = (root.GongzhuPig || {}).flat;
    if (!F || !F.head) return [];
    const SKIN = '#f7b9c4', LINE = '#c47a8b', WHITE = '#fffdf8', WOOD = '#6b3d22', WOOD_L = '#b57c46';
    const n1 = (n) => +n.toFixed(1), g = (t, h) => '<g transform="' + t + '">' + h + '</g>';
    const p = (d, fill, more) => '<path d="' + d + '" fill="' + fill + '"' + (more || '') + '/>';
    const ln = (d, w, c) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
    const edge = (c, w) => ' stroke="' + c + '" stroke-width="' + w + '" stroke-linejoin="round"';

    // ── 猪
    const at = (x, y, k, cx, cy, h, r) => g('translate(' + x + ' ' + y + ')' + (r ? ' rotate(' + r + ')' : '') + ' scale(' + k + ') translate(' + -cx + ' ' + -cy + ')', h);
    // 红角在帆前面描一圈深边才看得清；平常脸的闭嘴 + 小獠牙换成张嘴笑（用户问过「猪闭着嘴也会有牙齿吗」）
    const LAUGH = p('M56 100.500q14 5 28 0-1 13.500-14 13.500t-14-13.500Z', '#8a2f45') + p('M62 111q8-5 16 0-3 3-8 3t-8-3Z', '#ef8d9f') + p('M76 102.200l3 6 3.600-7.200Z', '#fffaf3');
    const face = (h) => h.replace(/(<path d="M46 32\.500C41[^>]*?)\/>/g, '$1 stroke="#8a2118" stroke-width="3" paint-order="stroke"/>').replace(/<path d="M75\.500 103\.500[^>]*>/, '').replace(/<path d="M60 102q11[^>]*>/, LAUGH);
    const head = (x, y, k, mood, r) => at(x, y, k, 70, 70, face(F.head(mood)), r);
    // 蹄子搭在船沿上：rim = 船沿上口在 x 处的高低和斜度，蹄子顺着它放
    const rim = (x) => { const t = (x + 19) / 282, u = 1 - t; return [u * u * 196 + 2 * u * t * 230 + t * t * 189, Math.atan2(2 * u * 34 - 2 * t * 41, 282) * 180 / Math.PI]; };
    const MITT = 'M-14 1C-15-8-9-13.500 0-13.500S15-8 14 1C13 8.500 7 10.500 0 10.500S-13 8.500-14 1Z', NAIL = p('M-13.200 3.600C-12.600-2.600-1.900-2.800-1.100 3.200-.8 7-1.200 10.500-1.200 10.500H-8.500C-11.600 9-13.300 6.800-13.200 3.600Z', '#a9566b');
    const PAW = p(MITT, '#94532b', ' transform="translate(0 3.400)"' + edge('#94532b', 2.2)) + p(MITT, SKIN) + NAIL + g('scale(-1 1)', NAIL) + p(MITT, 'none', edge(LINE, 2.2));   // 影子、蹄子、两瓣蹄尖
    const paw = (x, k, r) => { const [y, a] = rim(x); return at(x, n1(y + 4), k, 0, 0, PAW, n1(a + r)); };

    // ── 羊：眼睛看着旁边的猪，嘴咧大一点；不画蹄子
    const mate = inner(sheepSvg).replace('cx="53" cy="60" r="2.6"', 'cx="50.4" cy="58.8" r="2.7"').replace('cx="69" cy="60" r="2.6"', 'cx="66.4" cy="58.8" r="2.7"').replace('M55 75Q60 80 65 75', 'M52.500 74Q60 82.500 67.500 74');
    const ball = (x, y, k) => at(x, y, k, 60, 55, mate);

    // ── 帆：一根桅杆、两片三角（用户 2026-12-26 从四种里挑的；原来占满整张牌的大硬帆他嫌「过于大、不好看」）。桅杆顶离牌的上沿留一点天
    const rig = ([c, dark]) => ln('M118 216V12', 7.6, WOOD) + ln('M118 216V12', 3.2, WOOD_L) + p('M124 19C158 40 184 76 194 124Q158 134 124 126Z', c, edge(dark, 2.4)) + p('M112 34C94 58 72 94 50 122Q82 131 112 125Z', '#fdf3e0', edge(dark, 2.4));

    // ── 船：左右都伸出牌外（l / r = 船尾、船头）。back = 人身后那半（里舱和远侧船沿），front = 身前那半
    function boat() {
      const l = -14, r = 256, m = (l + r) / 2, P = (x, y) => n1(x) + ' ' + n1(y + 8), Q = (y, x, y2) => 'Q' + P(m, y) + ' ' + P(x, y2), far = 'M' + P(l - 3, 190) + Q(200, r + 5, 183);
      return {
        back: p(far + Q(236, l - 3, 190) + 'Z', '#7f4b2a', edge(WOOD, 2.6)) + ln(far, 5, WOOD) + ln(far, 1.6, WOOD_L),
        front: p('M' + P(l, 198) + Q(230, r + 1, 192) + 'C' + P(r - 5, 224) + ' ' + P(r - 18, 250) + ' ' + P(r - 36, 276) + 'H' + (l + 30) + 'C' + P(l + 14, 254) + ' ' + P(l + 4, 230) + ' ' + P(l, 198) + 'Z', '#b56f3c', edge(WOOD, 2.6)) +
          p('M' + P(l + 1.5, 205) + Q(237, r - 1, 199) + 'L' + P(r - 5, 215) + Q(251, l + 5, 221) + 'Z', '#c9834b') +
          ln('M' + P(l + 5.5, 222) + Q(252, r - 6, 216) + 'M' + P(l + 13, 240) + Q(268, r - 14, 235), 2, '#8a5029') +
          p('M' + P(l - 5, 188) + Q(222, r + 7, 181) + 'Q' + P(r + 8, 189) + ' ' + P(r + 3, 194) + Q(236, l - 3, 202) + 'Q' + P(l - 7, 195) + ' ' + P(l - 5, 188) + 'Z', '#e3b176', edge(WOOD, 2.6)),
      };
    }

    // ── 景：天、两座远山、海面、一前一后两道浪（前面那道就是写名字的白地）
    const id = 'gztmd' + (++dkN);
    const C = team ? { s: ['#c9dcea', '#eff4ee'], h: ['#cddbe3', '#b5cad8'], w: ['#93bad3', '#6f9ebd'], f: ['#3d6f9f', '#1f4264'] }
      : { s: ['#fbd9bd', '#fdf1df'], h: ['#f3dcc6', '#ecccb0'], w: ['#a3cdc6', '#7db5ae'], f: ['#c4483a', '#7d2319'] };
    const bg = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.s[0] + '"/><stop offset=".66" stop-color="' + C.s[1] + '"/></linearGradient></defs><rect width="240" height="320" fill="url(#' + id + ')"/>' +
      p('M146 206C170 182 200 168 222 172S250 192 262 206Z', C.h[0]) + p('M-24 206C-8 176 14 156 36 160S78 190 104 206Z', C.h[1]) + p('M-4 206H244V320H-4Z', C.w[0]);
    const swell = (x, y, d, c) => p('M' + x + ' ' + y + 'q20-' + d + ' 40 0' + 't40 0'.repeat(7) + 'V324H' + x + 'Z', c);

    // 船沿在身前：羊坐在船里（被船沿挡住下半截），猪的下巴和蹄子在船沿上面
    const b = boat();
    const who = team ? ball(179, 162, 1.16) + b.front + head(73, 160, 1.05, 'happy', -4) + paw(33, 1.12, 4) + paw(113, 1.12, -4) : b.front + head(120, 154, 1.24, 'calm') + paw(69, 1.27, 4) + paw(171, 1.27, -4);
    return [['', bg], ['rock', b.back + rig(C.f) + who], ['sway', swell(-46, 256, 13, C.w[1])], ['', swell(-66, 266, 14, WHITE)]];
  }
  function cardHtml(i, name, sheepSvg) {
    return '<span class="gztm-card"><span class="in">' + cardArt(i, sheepSvg).map(([cls, h]) => '<svg class="' + cls + '" viewBox="0 0 240 320" preserveAspectRatio="none" aria-hidden="true">' + h + '</svg>').join('') + '</span><b>' + name + '</b><i class="fog"></i></span>';
  }

  /* 剪影（2026-12-26 用户：每个模式要有自己的剪影，像百变小咪那样）：经典 = 首屏那只猪和羊，组队 = 帆船 + 船舵。
   * 实心用 currentColor，挖空直接画纸色 —— 别用 mask，苹果手机上带遮罩的 svg 一动就卡 */
  function silHtml(bg) {
    const P = 'var(--gz-paper, #f3eee3)', C = 'currentColor', g = (t, h) => '<g transform="' + t + '">' + h + '</g>', f = (d, fill) => '<path d="' + d + '" fill="' + (fill || C) + '"/>';
    const cut = (d, w) => '<path d="' + d + '" fill="none" stroke="' + P + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
    const hoop = (r, w, c) => '<circle r="' + r + '" fill="none" stroke="' + (c || C) + '" stroke-width="' + w + '"/>';
    const helm = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => g('rotate(' + i * 45 + ')', '<rect x="-5.500" y="-80" width="11" height="76" rx="3" fill="currentColor"/>' + f('M-5.500-74C-9.500-82-9-98 0-98 9-98 9.500-82 5.500-74Z'))).join('') +
      hoop(59, 22) + hoop(59, 3, P) + '<circle r="22" fill="currentColor"/><circle r="8.500" fill="' + P + '"/>';   // 船舵（用户 2026-12-26 从四种里挑的）
    const boat = '<rect x="84" y="-6" width="7" height="140" rx="3.500" fill="currentColor"/>' + f('M97 3C130 26 156 64 166 107Q130 117 97 113Z') + f('M78 20C62 48 42 80 21 105Q50 113 78 112Z') + f('M8 124Q92 146 184 118 178 146 158 166H36Q16 150 8 124Z') + cut('M18 141Q92 160 174 136', 3.4);
    const one = (s) => '<svg viewBox="' + s.getAttribute('viewBox') + '">' + s.innerHTML + '</svg>', two = (a, b) => '<div><i class="s1">' + a + '</i><i class="s2">' + b + '</i></div>';
    return two(one(bg.children[0]), one(bg.children[1])) +
      two('<svg viewBox="0 0 190 170">' + boat + '</svg>', '<svg viewBox="-100 -100 200 200">' + helm + '</svg>');
  }

  /* ───── 主页面：一叠玩法牌（滑动、吸附） ─────
   * 翻动照百变小咪（2026-12-26 用户点名要）：旁边那张歪 7 度、沉 16 像素、小一号、淡一点（盖纸色，不是半透明），压在中间那张后面，滑的时候逐帧立起来
   * B：{ cover, on（现在是不是组队）, set(是不是组队) } */
  const MODES = ['经典', '组队'];
  let pick = () => {};   // 任务 / 新手任务的「去完成」：拨到「组队」那张（smooth = 滑过去）；主页面还没搭好时什么也不做
  function deck(B) {
    const main = B.cover.querySelector('.gz-cover-btns[data-cover-step="main"]');
    if (!main || B.cover.querySelector('.gztm-deck')) return;
    const box = document.createElement('div');
    box.className = 'gztm-deck';
    box.innerHTML = '<div class="gztm-track" role="group" aria-label="玩法">' + MODES.map((t, i) => '<button type="button" class="gztm-slide" data-i="' + i + '" aria-label="' + t + '">' + cardHtml(i, t, B.sheep) + '</button>').join('') + '</div><div class="gztm-dots" aria-hidden="true"><i></i><i></i></div>';
    main.before(box);
    const track = box.firstElementChild, slides = [...track.children], fogs = slides.map((sl) => sl.querySelector('.fog')), dots = [...box.lastElementChild.children], bg = B.cover.querySelector('.gzme-bg');
    let sil = null;
    if (bg && bg.children.length > 1) { sil = document.createElement('div'); sil.className = 'gztm-sil'; sil.setAttribute('aria-hidden', 'true'); sil.innerHTML = silHtml(bg); bg.before(sil); }
    const snd = (k) => { if (root.GongzhuAudio) root.GongzhuAudio.sfx(k); };
    const mid = (el) => el.offsetLeft + el.offsetWidth / 2, idx = () => (B.on() ? 1 : 0);
    function draw() {
      const c = track.scrollLeft + track.clientWidth / 2, near = Math.abs(mid(slides[0]) - c) <= Math.abs(mid(slides[1]) - c) ? 0 : 1;
      if (!track.clientWidth || !slides[0].offsetWidth) return idx();   // 牌没摆出来（旧浏览器不认样式）：别替人改玩法
      slides.forEach((sl) => {
        const d = (mid(sl) - c) / (sl.offsetWidth || 1), a = Math.min(1, Math.abs(d));
        sl.style.transform = 'translateY(' + (a * 16).toFixed(1) + 'px) rotate(' + (Math.max(-1.4, Math.min(1.4, d)) * 7).toFixed(2) + 'deg) scale(' + (1 - .26 * a).toFixed(3) + ')';
        fogs[slides.indexOf(sl)].style.opacity = (.42 * a).toFixed(3);
        sl.style.zIndex = sl === slides[near] ? 2 : 1;   // 离中间近的那张在上面，正好滑到一半时换
        sl.classList.toggle('is-now', a < .02);
      });
      dots.forEach((x, i) => x.classList.toggle('is-on', i === near));
      // 底下的剪影跟着手指叠化，两对一进一出
      const p = Math.max(0, Math.min(1, (c - mid(slides[0])) / ((mid(slides[1]) - mid(slides[0])) || 1)));
      if (sil) [...sil.children].forEach((l, i) => { const o = 1 - Math.abs(p - i); l.style.opacity = o.toFixed(3); l.style.visibility = o > 0 ? '' : 'hidden'; l.style.setProperty('--px', (i - p).toFixed(3)); });
      return near;
    }
    function go(i, smooth) { track.scrollTo({ left: mid(slides[i]) - track.clientWidth / 2, behavior: smooth && !still() ? 'smooth' : 'auto' }); draw(); }
    let raf = 0, t = 0;
    track.addEventListener('scroll', () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
      clearTimeout(t);
      t = setTimeout(() => { const n = draw(); if (n !== idx()) { B.set(!!n); mark(); snd('tick'); } }, 120);   // 停稳了：停在哪张就是哪种玩法
    }, { passive: true });
    track.addEventListener('click', (e) => {
      const sl = e.target.closest('.gztm-slide');
      if (!sl) return;
      const i = slides.indexOf(sl);
      if (!sl.classList.contains('is-now')) { go(i, true); return; }   // 旁边那张、或还没停稳：滑到中间
      // 已经停在中间：和点「单机」一样，弹出开局单（用户 2026-12-26）
      if (!still()) sl.firstElementChild.animate([{ transform: 'none' }, { transform: 'scale(1.05)', offset: .4 }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      main.querySelector('[data-cover="solo"]').click();
    });
    const mark = () => slides.forEach((sl, i) => sl.setAttribute('aria-pressed', String(i === idx())));
    main.addEventListener('click', (e) => {   // 正滑着就点了「单机」：按这会儿停在的那张算
      if (!e.target.closest('[data-cover]')) return;
      const n = draw();
      if (n !== idx()) { clearTimeout(t); B.set(!!n); mark(); }
    }, true);
    const show = () => {
      const on = !main.hidden, was = B.cover.classList.contains('has-deck');
      if (on === was) return;
      const h = B.cover.querySelector('.gz-cover-title'), y0 = h.getBoundingClientRect();
      B.cover.classList.toggle('has-deck', on);
      if (!on) return;
      go(idx(), false); mark();
      const y1 = h.getBoundingClientRect();
      if (still() || !y0.height) return;
      if (sil && idx()) [...sil.children].forEach((l, i) => l.animate([{ opacity: 1 - i, visibility: 'visible' }, { opacity: i, visibility: 'visible' }], { duration: 420, easing: 'ease' }));   // 首屏画的是经典那一对：上回玩的是组队就叠化过去
      h.animate([{ transform: 'translateY(' + (y0.top + y0.height / 2 - y1.top - y1.height / 2) + 'px) scale(' + (y0.height / y1.height).toFixed(3) + ')' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.8,.3,1)' });
      box.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 80, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'backwards' });
    };
    new MutationObserver(show).observe(main, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(() => { if (!B.cover.hidden && !main.hidden) requestAnimationFrame(() => go(idx(), false)); }).observe(B.cover, { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', () => { if (track.clientWidth) go(idx(), false); });
    pick = (smooth) => { B.set(true); mark(); go(1, smooth); };
    show();
  }

  /* ───── 牌桌：两队记分（头像的队色只靠样式，见上面 .gz-av-face） ─────
   * 记分跟着桌上显示的数走（累计 + 这一局已经飞到吃牌区的），牌还在飞就先不变；一局打完只看累计 */
  let board = null, tb = null, raf = 0, shown = null, roll = 0;
  function put(ns) { board.querySelectorAll('b').forEach((b, i) => { b.textContent = signed(ns[i]); }); }
  function paint() {
    raf = 0;
    const m = tb && tb.match();
    if (!m || !m.team || !board) return;
    const live = m.totals.map((t, s) => {
      const c = m.round ? tb.seats[s].querySelector('.gz-cap-score') : null;
      return t + (c && c.textContent ? +c.dataset.v || 0 : 0);
    });
    const now = sums(live), was = shown, lead = now[0] - now[1], way = board.querySelector('.gztm-way');
    if (was && was[0] === now[0] && was[1] === now[1]) return;
    shown = now;
    const move = !!was && board.offsetWidth > 0 && !still(), l0 = was ? was[0] - was[1] : 0, ms = Math.round(Math.min(1100, 420 + Math.abs(far(lead) - far(l0)) * 900));
    board.querySelectorAll('b').forEach((b, i) => { b.className = 'gz-num' + tone(now[i]) + (Math.max(Math.abs(now[i]), move ? Math.abs(was[i]) : 0) > 999 ? ' is-long' : ''); });
    way.style.setProperty('--ms', ms + 'ms');
    way.classList.toggle('is-go', move && lead !== l0);
    if (lead) way.lastChild.classList.toggle('is-l', lead < 0);   // 脸一直朝着落后的那队，换人领先才转身；差距缩小时倒退几步
    way.style.setProperty('--k', (.5 + far(lead) / 2).toFixed(4));
    clearInterval(roll);
    if (!move) { put(now); return; }
    const t0 = performance.now();
    roll = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      put(now.map((n, i) => Math.round(was[i] + (n - was[i]) * e)));
      if (t < 1) return;
      clearInterval(roll);
      way.classList.remove('is-go');
      board.querySelectorAll('b').forEach((b, i) => b.classList.toggle('is-long', Math.abs(now[i]) > 999));
    }, 30);
  }
  // 吃到猪 / 羊 / 全红，分从头像上飘起来（gongzhu.js fxImpact 的 .gz-fxpop：起点在头像上沿往上 4px，停住时再高 22px）：照原来的高度会飘到这一行上，和两队的分叠在一起。
  // 起先让比分条淡下去给它让路，用户 2026-12-26：每次吃到猪羊都整条灰一下再闪出来，像 Bug → 比分条一直亮着，改成飘的分低一点，停在头像下半截（再高会压住右上角的剩牌数，再低会压住名字）
  function keepBelow(pop) {
    if (!board.offsetWidth) return;
    const s = board.getBoundingClientRect(), w = pop.offsetWidth * .6, x = parseFloat(pop.style.left), y = parseFloat(pop.style.top);
    if (s.right < x - w || s.left > x + w || y - 34 >= s.bottom) return;
    const d = tb.seats[2].querySelector('.gz-av-face').offsetHeight;
    pop.style.top = Math.max(s.bottom + 25, y + 15 + d * .72) + 'px';
    if (innerWidth > innerHeight || innerHeight < 500) pop.style.left = Math.min(x, x + d / 2 + 6 - w) + 'px';   // 横着时名字和得分在头像右边：往左让，别和得分连成一串
    pop.classList.add('is-low');
  }
  /* 矮屏上对家和我出的牌挨得近，压到桌心那颗大花色（2026-12-26 用户问：花色调小，还是别的缩小？）→ 两样都让一点，花色始终露全：
   * 出的牌先缩（一般最多缩到和手牌一样大，最矮的屏再小一点），花色也缩一点。牌的大小按「我吃的牌挤到第二行、桌心最矮」那时算好，一局里不变；花色跟着当时的空走 */
  const INK = .386 * 1.05, RIM = 7;   // 大花色从正中到最远那头有多高（按牌高算，四种花色里最高的 ♠）；离牌边至少留几像素（赢的那张外面还有 2px 红圈）
  let k0 = 0, u0 = 0;
  function roomy() {
    const app = tb.app, c = app.querySelector('.gz-center'), st = app.style, H = c.clientHeight;
    if (!app.classList.contains('gztm-on')) { if (k0) { st.removeProperty('--tu'); st.removeProperty('--lds'); k0 = 0; } return; }
    if (!H) return;
    const u = parseFloat(st.getPropertyValue('--u')) || 56, max = innerWidth <= innerHeight && innerHeight >= 500 ? 1.2 : 1, row = Math.min(34, Math.max(22, u * .48)) * 1.4 + 8;
    const full = H + (app.querySelector('.gz-table').classList.contains('is-me-spill') ? row : 0);
    const th = Math.min((full * .96 - RIM * 2) / (2 + INK * 1.8), ((full - row) * .96 - RIM * 2) / (2 + INK));   // 平时花色至少九成大；挤到第二行时至少五成
    const k = Math.max(.84, Math.min(max, Math.floor(th / 1.44 / u * 50) / 50));
    if (u !== u0 || Math.abs(k - k0) > .03) { k0 = k; u0 = u; if (k < max) st.setProperty('--tu', 'calc(var(--u) * ' + k + ')'); else st.removeProperty('--tu'); }
    const a = c.querySelector('.gz-slot-2'), b = c.querySelector('.gz-slot-0'), gap = b.offsetTop - a.offsetTop - a.offsetHeight;
    st.setProperty('--lds', gap > 0 ? Math.max(.25, Math.min(1, (gap / 2 - RIM) / (INK * a.offsetHeight))).toFixed(3) : 1);
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(paint); };
  // B：{ app, seats, bar（左上那一格）, match(), scores() }
  function table(B) {
    const m = B.match(), on = !!(m && m.team);
    B.app.classList.toggle('gztm-on', on);
    if (tb) roomy();
    if (!on) return;
    if (!tb) {
      tb = B;
      board = document.createElement('button');
      board.type = 'button'; board.className = 'gztm-sb'; board.setAttribute('aria-label', '两队总分');
      const walk = ((root.GongzhuPig || {}).flat || {}).walk;
      board.innerHTML = '<span class="is-us">' + NAME[0] + '<b class="gz-num">0</b></span><div class="gztm-way"><u></u><u></u><i>' + (walk ? '<svg viewBox="0 0 160 121" aria-hidden="true">' + walk('happy') + '</svg>' : '') + '</i></div><span><b class="gz-num">0</b>' + NAME[1] + '</span>';
      B.app.querySelector('.gz-topbar').after(board);
      board.addEventListener('click', B.scores);
      const ob = new MutationObserver(later);
      B.seats.forEach((el) => ob.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-v'] }));
      const ro = root.ResizeObserver && new ResizeObserver(roomy);
      if (ro) ['.gz-center', '.gz-slot-0'].forEach((q) => ro.observe(B.app.querySelector(q)));   // 桌心变高变矮、牌面大小变了
      roomy();
      new MutationObserver((l) => l.forEach((x) => x.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('gz-fxpop')) keepBelow(n); }))).observe(B.app, { childList: true });
    }
    paint();
  }

  // 联机等人页：上队色；牌桌那套（记分那一行、格子）收掉
  function lobby(app, on) { app.classList.toggle('gztm-lb', on); app.classList.remove('gztm-on'); if (tb) roomy(); }

  /* ───── 每局结算 ─────
   * B：{ last, totals, face(s), name(s) }。stage(d) 在弹窗出来以后调：猪从上一局的位置走到现在的位置，两边总分跟着滚 */
  const av = (B, s) => '<span class="gztm-av" data-seat="' + s + '"><i>' + dress(B.face(s), s % 2) + '</i></span>';
  const small = (B, s) => dress(B.face(s), s % 2);   // 两栏里的小头像
  const far = (lead) => Math.tanh(lead / 420);   // −1 … 1：我们领先 = 猪往右（对方那边）走
  const at = (k) => 'calc(50% + (50% - var(--pr)) * ' + k.toFixed(3) + ')';
  const seam = (k) => 'calc(50% + (50% + var(--wi) - var(--pr)) * ' + k.toFixed(3) + ')';   // 同一个地方，按脚下那条道的宽算
  const sideCls = (them) => (them ? ' is-them' : ' is-us');
  const big = (n) => 'gz-num' + tone(n) + (Math.abs(n) > 999 ? ' is-long' : '') + (Math.abs(n) > 9999 ? ' is-xl' : '');
  function bars(B) {
    const now = sums(B.totals), d = sums(B.last.scores), lead = now[0] - now[1], was = lead - d[0] + d[1];
    const walk = ((root.GongzhuPig || {}).flat || {}).walk;
    return '<div class="gzb gztm-res"><div class="gztm-stage" data-l="' + lead + '" data-l0="' + was + '">' +
      SIDES.map((ss, i) => '<div class="gztm-camp ' + (i ? 'is-them' : 'is-us') + '"><p>' + NAME[i] + '<b class="' + big(now[i]) + '" data-n="' + now[i] + '" data-n0="' + (now[i] - d[i]) + '">' + signed(now[i]) + '</b></p>' + ss.map((s) => av(B, s)).join('') + '</div>').join('') +
            '<div class="gztm-way' + (lead ? sideCls(lead < 0) : '') + '"><i style="width:' + seam(far(lead)) + '">' + (lead > 0 ? '<u></u>' : '') + '</i>' + (lead < 0 ? '<i class="r" style="left:' + seam(far(lead)) + '"><u></u></i>' : '') + '</div>' +
      '<svg class="gztm-mid" viewBox="0 0 30 66" aria-hidden="true"><ellipse cx="7" cy="59.500" rx="5.600" ry="2.700" fill="#fffdf8"/><ellipse cx="7" cy="59.500" rx="4" ry="1.700" fill="#33261a"/><path d="M7 3V59" stroke="#6b4a2c" stroke-width="2.800" stroke-linecap="round"/><path d="M8.200 4.400C15 1.200 21 8.200 31 4.800L28 13.200 31 21.600C21 25 15 18 8.200 21.200Z" fill="#b4392c" stroke="#7f2119" stroke-width="1.500" stroke-linejoin="round"/><rect x="12.600" y="8.600" width="11.800" height="9.200" rx="4.600" fill="none" stroke="#fffdf8" stroke-width="1.500"/><ellipse cx="16.600" cy="13.200" rx="1.150" ry="2" fill="#fffdf8"/><ellipse cx="20.400" cy="13.200" rx="1.150" ry="2" fill="#fffdf8"/><circle cx="7" cy="3" r="2.300" fill="#e9c66e" stroke="#a9802f" stroke-width="1"/></svg>' +
      '<div class="gztm-pig" style="left:' + at(far(lead)) + '"><svg viewBox="-2 -10 160 128">' + (walk ? walk('happy') : '') + '</svg></div></div>' +
      '<div class="gztm-two">' + SIDES.map((ss, i) => '<section class="gztm-half ' + (i ? 'is-them' : 'is-us') + '"><div class="gztm-hd"><span>本局</span><b class="gz-num' + tone(d[i]) + '">' + signed(d[i]) + '</b></div>' +
        ss.map((s) => '<div class="gzb-row" data-seat="' + s + '"><div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + small(B, s) + '</span></span><span class="gzb-nm"><span class="gzb-nt">' + B.name(s) + '</span></span>' +
          '<span class="gzb-d ' + big(B.last.scores[s]) + '">' + signed(B.last.scores[s]) + '</span><span class="gz-res-caps gz-caps"></span></div></div>').join('') + '</section>').join('') + '</div></div>';
  }
  function fans(d) {
    d.querySelectorAll('.gztm-half .gz-fan').forEach((f) => {
      const w = f.closest('.gz-res-caps').clientWidth, m = f.firstElementChild.offsetWidth, n = f.children.length;
      if (n > 1 && m + (n - 1) * parseFloat(f.style.getPropertyValue('--fanstep') || m * .44) + 2 > w) f.style.setProperty('--fanstep', ((w - m - 3) / (n - 1)).toFixed(2) + 'px');
    });
  }
  function stage(d) {
    d.classList.add('is-tmrd');
    const st = d.querySelector('.gztm-stage'), pig = d.querySelector('.gztm-pig'), way = d.querySelector('.gztm-way'), a = far(+st.dataset.l0), b = far(+st.dataset.l), go = Math.abs(a - b);
    pig.classList.toggle('is-l', b < a || (b === a && +st.dataset.l < 0));
    Promise.resolve().then(() => fans(d));   // 吃牌是这之后才画上去的，等这一轮排完再量
    if (still()) return;
    const px = go * (st.clientWidth / 2 - parseFloat(getComputedStyle(st).getPropertyValue('--pr'))), T0 = 420, T = Math.max(520, px / 52 * 1000);   // 每秒走 52 像素，正好是腿迈的步子
    if (go > .02) {
      pig.classList.add('is-walk');
      const o = { duration: T, delay: T0, easing: 'cubic-bezier(.3,.12,.7,.88)', fill: 'backwards' };
      pig.animate([{ left: at(a) }, { left: at(b) }], o).finished.then(() => pig.classList.remove('is-walk'), () => {});
      way.querySelectorAll('i').forEach((x) => { const p = x.className === 'r' ? 'left' : 'width'; x.animate([{ [p]: seam(a) }, { [p]: seam(b) }], o); });
    }
    way.querySelectorAll('u').forEach((x) => { x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: T0, fill: 'backwards' }); x.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: '72px 0' }], { duration: 2600, delay: T0, easing: 'cubic-bezier(.3,.5,.4,1)' }); });
    d.querySelectorAll('.gztm-camp > p b').forEach((x) => {
      const n0 = +x.dataset.n0, n1 = +x.dataset.n;
      if (n0 === n1) return;
      let t0 = 0;
      const set = (n) => { x.textContent = signed(n); x.className = big(n); };
      set(n0);
      const tick = (t) => { if (!x.isConnected) return; t0 = t0 || t + T0; const k = Math.max(0, Math.min(1, (t - t0) / T)); set(Math.round(n0 + (n1 - n0) * (1 - Math.pow(1 - k, 2)))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }

  /* ───── 盘终：不排名次。左边永远是我方、右边永远是对方（和每局结算一样），赢的一队在坡顶，猪在坡下守着输的一队；打平两队站一样高 ─────
   * B：{ pay（余额 + 我这一盘的输赢，gongzhu.js 给；不算猪币的盘是空的）, totals, rounds: [[四家本局分]…], face(s), name(s) } */
  const FLAG = (w) => { const c = w ? 'var(--to)' : 'var(--tm)', d = w ? 'var(--to-d)' : 'var(--tm-d)'; return '<svg class="gztm-flag" viewBox="0 0 74 128" aria-hidden="true"><path d="M5 5V128" stroke="#7a5a3a" stroke-width="4" stroke-linecap="round"/><circle cx="5" cy="5" r="4.500" fill="#e9c66e" stroke="#a9802f" stroke-width="1.400"/><g class="fl"><path d="M7 11C25 3 42 20 70 11L62 30 70 49C42 58 25 41 7 49Z" fill="' + c + '" stroke="' + d + '" stroke-width="1.800" stroke-linejoin="round"/><rect x="21" y="20" width="25" height="19.500" rx="9.700" fill="none" stroke="#fffdf8" stroke-width="2.600"/><ellipse cx="29.300" cy="29.700" rx="2.200" ry="3.900" fill="#fffdf8"/><ellipse cx="37.700" cy="29.700" rx="2.200" ry="3.900" fill="#fffdf8"/></g></svg>'; };
  // 地面（360 × 238，画的是我方赢：左边高、右边低；对方赢整张左右翻过来；打平两边一样高）。后面一道淡坡，前面一道白坡，坡脚直接化进下面的白地
  const LAND = [['M0 150C60 118 130 122 190 150S300 206 360 196V238H0Z', 'M0 170C34 150 74 146 116 147 176 149 196 200 252 214 292 222 330 219 360 211'], ['M0 178C70 160 140 170 180 180S300 170 360 178V238H0Z', 'M0 198C60 188 120 192 180 197S300 190 360 198']];
  const TREE = { s: 'M20 3c6.500 7.500 14 11.500 14 19 0 5-4.600 7.800-8.800 6.200-2.200-.8-3.600-2-5.200-4-1.600 2-3 3.200-5.200 4C10.600 29.800 6 27 6 22 6 14.500 13.500 10.500 20 3Z', h: 'M20 31C9 23 5.500 17.500 5.500 12A7.500 7.500 0 0 1 20 8.500 7.500 7.500 0 0 1 34.500 12C34.500 17.500 31 23 20 31Z' };
  const deco = (tie) => {
    const tr = (x, y, w, k, c) => '<svg class="gztm-deco" viewBox="0 0 40 46" style="left:' + x + '%;bottom:' + y + 'px;width:' + w + 'px"><path d="M20 22v24" stroke="' + c + '" stroke-width="4.500" stroke-linecap="round"/><path d="' + TREE[k] + '" fill="' + c + '"/></svg>';
    const tf = (x, y, w) => '<svg class="gztm-deco" viewBox="0 0 24 12" style="left:' + x + '%;bottom:' + y + 'px;width:' + w + 'px"><path d="M4 11Q3 6 1 4M8 11Q8 4 6 1M12 11Q13 5 16 2M16 11Q18 7 22 6" fill="none" stroke="var(--ed)" stroke-width="1.800" stroke-linecap="round" opacity=".75"/></svg>';
    return tie ? tr(35.5, 52, 24, 's', 'var(--tr)') + tr(60, 58, 18, 'h', 'var(--tr)') + tf(8, 14, 20) + tf(47, 12, 24) + tf(84, 15, 18)
      : tr(67, 74, 27, 's', 'var(--tr)') + tr(77, 66, 20, 'h', 'var(--tr)') + tf(9, 50, 22) + tf(30, 34, 24) + tf(50, 30, 18);
  };
  const CONF = [[7, 44, 0], [17, 66, 1], [20, 26, 2], [44, 76, 3], [66, 80, 0], [80, 28, 1], [79, 90, 2], [88, 52, 3], [94, 104, 0], [4, 100, 2], [56, 128, 1], [84, 124, 3]];
  const confetti = () => '<div class="gztm-conf" aria-hidden="true">' + CONF.map(([x, y, c], i) => '<i style="left:' + x + '%;top:' + y + 'px;--c:' + ['#e9c66e', 'var(--tm)', '#e58799', '#7fae8b'][c] + ';--r:' + (i * 47 % 180) + 'deg"></i>').join('') + '</div>';
  const land2 = (tie) => { const [a, b] = LAND[tie ? 1 : 0]; return '<svg class="gztm-land" viewBox="0 0 360 238" preserveAspectRatio="none" aria-hidden="true"><path d="' + a + '" fill="var(--bk)"/><path d="' + b + 'V262H0Z" fill="#fffdf8"/><path d="' + b + '" fill="none" stroke="var(--ed)" stroke-width="3"/></svg>'; };
  /* 盘终「一路谁领先」（用户 2026-12-25：只列每局几分「信息量不大」，三种里选了这个，又要再打磨）：两队总分之差连成一道起伏，地平线上面 = 我方领先（蓝），下面 = 对方领先（橙）。
   * 高低照真实分差成比例（用户 2026-12-26：原来看着疲软、比例不真实）：差 200 分就是差 100 分的两倍高，不垫底、不压扁；整盘最高到最低占满这一格
   * 每局一个小圈，不写数，也不标反超（用户定）；终点插赢的那队的旗（和上面坡顶同一面）。只打 1 局不画；联机能打很多局，超过 12 局圈会挤成一串，只留线 */
  const FLAT = 400;   // 真打 3 局的盘，最高到最低中位差八百多分；不到这个数的盘不拉满，差几十分就看得出是平的
  // 过每个点的光滑曲线（单调三次，不会冲出真实的最高最低）。两头顺着那一局的斜率走，不放平：最后一局赢得多，收尾就陡
  function climb(P) {
    const n = P.length, d = P.slice(1).map((p, i) => (p[1] - P[i][1]) / (p[0] - P[i][0])), m = P.map((_, i) => (!i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
    const s = P.slice(1).map((p, i) => { const q = P[i], h = (p[0] - q[0]) / 3; return 'C' + [q[0] + h, q[1] + m[i] * h, p[0] - h, p[1] - m[i + 1] * h, p[0], p[1]].map((x) => +x.toFixed(2)).join(' '); }).join('');
    // 第 i 点到下一点之间，线在哪儿穿过 y（两点分在 y 两边时才问）
    const cross = (i, y) => {
      const a = P[i], b = P[i + 1], h = b[0] - a[0], at = (t) => (2 * t * t * t - 3 * t * t + 1) * a[1] + (t * t * t - 2 * t * t + t) * h * m[i] + (3 * t * t - 2 * t * t * t) * b[1] + (t * t * t - t * t) * h * m[i + 1];
      let l = 0, r = 1;
      for (let k = 0; k < 20; k++) { const t = (l + r) / 2; if ((at(t) - y) * (a[1] - y) > 0) l = t; else r = t; }
      return a[0] + h * l;
    };
    return { s, cross };
  }
  function road(list) {
    const n = list.length; if (n < 2) return '';
    const W = 260, H = 100, cum = list.reduce((a, x) => { const [p, q] = sums(x); return a.concat(a[a.length - 1] + p - q); }, [0]), w = Math.sign(cum[n]);
    const hi = Math.max(...cum), lo = Math.min(...cum), u = H / Math.max(hi - lo, FLAT), M = (H + (hi + lo) * u) / 2;   // 最高到最低正好占满；起伏不到 FLAT 分的盘照 FLAT 的比例画，摆在正中
    const X = (i) => i / n * W, Y = (v) => M - v * u, P = cum.map((v, i) => [X(i), Y(v)]), cls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
    // 哪一段是谁的颜色按左右分（谁领先到哪儿就画到哪儿）：贴着地平线走的时候，一条线不会上半截蓝、下半截橙
    const C = climb(P), own = ['', ''], seg = (k, a, b) => { own[k] += '<rect x="' + a.toFixed(2) + '" y="-9" width="' + (b - a).toFixed(2) + '" height="' + (H + 18) + '"/>'; };
    let k0 = (cum.find((v) => v) || 0) < 0 ? 1 : 0, x0 = -3;
    cum.forEach((v, i) => { const k = v ? (v < 0 ? 1 : 0) : k0; if (k !== k0) { const x = cum[i - 1] ? C.cross(i - 1, M) : X(i - 1); seg(k0, x0, x); k0 = k; x0 = x; } });
    seg(k0, x0, W + 3);
    const ln = 'M0 ' + M + C.s, id = 'gztmr' + Math.random().toString(36).slice(2, 7);
    const half = (k, y, c) => '<clipPath id="' + id + k + '">' + own[k] + '</clipPath><linearGradient id="' + id + 'g' + k + '" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + y + '" y2="' + M + '"><stop stop-color="' + c + '" stop-opacity=".46"/><stop offset="1" stop-color="' + c + '" stop-opacity=".1"/></linearGradient>' +
      '<g clip-path="url(#' + id + k + ')"><path d="' + ln + 'V' + M + 'H0Z" fill="url(#' + id + 'g' + k + ')"/><path d="' + ln + '" fill="none" stroke="' + c + '" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"/></g>';
    const pc = (x) => (x / W * 100).toFixed(2) + '%', py = (y) => (y / H * 100).toFixed(2) + '%', at = (i) => 'left:' + pc(X(i)) + ';top:' + py(Y(cum[i]));
    return '<div class="gztm-road' + (Math.min(M, w ? Y(cum[n]) : M) > 30 ? ' is-t' : '') + (M < 70 ? ' is-b' : '') + '" style="--k:' + (M / H).toFixed(4) + '" aria-hidden="true"><p>我方</p><p>对方</p><div><svg class="ln" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' + half(0, 0, 'var(--tm)') + half(1, H, 'var(--to)') + '</svg><i class="is-0" style="' + at(0) + '"></i>' +
      cum.slice(1).map((v, i) => (n > 12 || (i + 1 === n && w) ? '' : '<i class="' + cls(v) + '" style="' + at(i + 1) + '"></i>')).join('') + (w ? FLAG(w > 0 ? 0 : 1).replace('class="gztm-flag"', 'class="gztm-pin" style="' + at(n) + '"') : '') + '</div></div>';
  }
  function podium(B) {
    const t = sums(B.totals), tie = t[0] === t[1], w = t[0] >= t[1] ? 0 : 1, walk = ((root.GongzhuPig || {}).flat || {}).walk;
    const duo = (i, up) => '<div class="gztm-duo ' + (i ? 'is-them' : 'is-us') + (up ? ' is-up' : ' is-dn') + '">' + SIDES[i].map((s) => av(B, s)).join('') + '</div>';
    const row = (s, i) => '<div class="gzb-row" data-seat="' + s + '"><div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + small(B, s) + '</span></span><span class="gzb-nm"><span class="gzb-nt gz-fin-nt">' + B.name(s) + '</span></span><span class="gzb-d ' + big(B.totals[s]) + '">' + signed(B.totals[s]) + '</span></div></div>';
    return '<div class="gz-fin gz-fin-p gztm-fin ' + (tie ? 'is-tie' : 'is-w' + w) + (B.pay ? ' has-pay' : '') + '">' + (B.pay || '') + '<div class="gzp-podium"><h3 class="gztm-ttl">' + (tie ? '两队打平' : NAME[w] + '获胜') + '</h3>' + (tie || w ? '' : confetti()) + land2(tie) +
      '<div class="gztm-trees">' + deco(tie) + '</div>' + (tie ? '' : FLAG(w)) + duo(0, tie || !w) + duo(1, tie || w) + '<div class="gztm-pig' + (w ? ' is-l' : '') + '"><svg viewBox="-2 -10 160 128">' + (walk ? walk('happy') : '') + '</svg></div></div>' +
      '<div class="gztm-two">' + SIDES.map((ss, i) => '<section class="gztm-half ' + (i ? 'is-them' : 'is-us') + '"><div class="gztm-hd"><span>' + NAME[i] + '</span><b class="' + big(t[i]) + '">' + signed(t[i]) + '</b></div>' + ss.map(row).join('') + '</section>').join('') + '</div>' + road(B.rounds || []) + '</div>';
  }
  // 入场：赢的一队落到坡顶、旗子升起来，猪从坡上走到输的一队身边，下面的分和每局分差跟着出来。返回猪走到的时刻（那时哼一声）
  function finIn(d) {
    const ez = 'cubic-bezier(.3,.8,.4,1)', all = (q) => d.querySelectorAll('.gztm-fin ' + q), DN = 'cubic-bezier(.33,0,.67,.33)', UP = 'cubic-bezier(.33,.67,.67,1)';
    all('.gztm-duo.is-up .gztm-av').forEach((x, i) => x.animate([{ transform: 'translateY(-46px)', opacity: 0, easing: DN }, { transform: 'none', opacity: 1, offset: .58, easing: UP }, { transform: 'translateY(-5px)', opacity: 1, offset: .79, easing: DN }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 160 + i * 110, fill: 'backwards' }));
    all('.gztm-duo.is-dn').forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 420, easing: 'ease-out', fill: 'backwards' }));
    all('.gztm-flag').forEach((x) => x.animate([{ clipPath: 'inset(100% -20px 0 -20px)' }, { clipPath: 'inset(-10px -20px 0 -20px)' }], { duration: 420, delay: 620, easing: ez, fill: 'backwards' }));
    all('.gztm-conf i').forEach((x, i) => x.animate([{ opacity: 0, translate: '0 -56px', rotate: '-140deg' }, { opacity: 1, offset: .3 }, { opacity: 1, translate: '0 0', rotate: '0deg' }], { duration: 900 + i % 4 * 160, delay: 700 + i % 5 * 70, easing: 'cubic-bezier(.3,.5,.5,1)', fill: 'backwards' }));
    all('.gztm-ttl').forEach((x) => x.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 560, easing: ez, fill: 'backwards' }));
    all('.gztm-two').forEach((x) => x.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 760, easing: ez, fill: 'backwards' }));
    // 一路谁领先：线匀速往右走，走到哪局哪个圈冒出来，走到头插旗
    const R0 = 1000, R1 = 1100, lf = (x) => parseFloat(x.style.left) / 100 || 0;
    all('.gztm-road .ln').forEach((x) => x.animate([{ clipPath: 'inset(-9px 100% -9px -9px)' }, { clipPath: 'inset(-9px -9px -9px -9px)' }], { duration: R1, delay: R0, easing: 'linear', fill: 'backwards' }));
    all('.gztm-road i').forEach((x) => x.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.15)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 200, delay: R0 + R1 * lf(x), easing: 'ease-out', fill: 'backwards' }));
    all('.gztm-pin').forEach((x) => x.animate([{ opacity: 0, transform: 'translateY(-10px)', easing: DN }, { opacity: 1, transform: 'none' }], { duration: 200, delay: R0 + R1, fill: 'backwards' }));
    const pig = d.querySelector('.gztm-fin .gztm-pig'), tie = !!d.querySelector('.gztm-fin.is-tie');
    const pay = (t) => { all('.gzp-pay').forEach((x) => x.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: t - 60, easing: ez, fill: 'backwards' })); return t; };   // 谁赢谁输演完了才轮到猪币
    if (tie || still()) return pay(1000);
    const s = pig.classList.contains('is-l') ? 1 : -1, T = 1350;   // 顺着坡往下走 72 像素
    pig.classList.add('is-walk');
    pig.animate([{ opacity: 0, transform: 'translate(' + 72 * s + 'px, -45px)' }, { opacity: 1, transform: 'translate(' + 58 * s + 'px, -38px)', offset: .16 }, { opacity: 1, transform: 'translate(' + 26 * s + 'px, -11px)', offset: .64 }, { opacity: 1, transform: 'none' }], { duration: T, delay: 760, fill: 'backwards' }).finished.then(() => pig.classList.remove('is-walk'), () => {});
    return pay(760 + T);
  }
  const line = (totals) => '<div class="gztm-line">' + sums(totals).map((n, i) => '<span' + (i ? '' : ' class="is-us"') + '>' + NAME[i] + '<b class="gz-num' + tone(n) + '">' + signed(n) + '</b></span>').join('') + '</div>';

  root.GongzhuTeam = {
    paid: !/[?&]gztmc=0\b/.test(root.location.search),   // 组队也收门票、算输赢（2026-12-26 上线，?gztmc=0 关）：算法在 gongzhu-me-pv.js 的 teamPay / teamPrize
    KEY, sums, deck, pick: (smooth) => pick(smooth), table, lobby, bars, stage, podium, finIn, line, cardArt, dress, flag: FLAG,
    tier: (t) => AI[t] || AI.normal,
    // 输的那队两个人；打平 = 没有人当猪
    losers: (totals) => { const [a, b] = sums(totals); return a === b ? [] : a < b ? SIDES[0] : SIDES[1]; },
  };
})(window);
