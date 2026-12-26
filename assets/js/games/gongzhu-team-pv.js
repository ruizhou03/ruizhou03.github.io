/* 拱猪 ·「对家组队」预览（?gzteam=b，2026-12-25 用户：先搭一个基本的框架出来看看；?gzteam=0 关，只管当前标签页）
 *
 * 规则：坐对面的是一队（我 + 对家 对 下家 + 上家），出牌和牌分一概照旧，各算各的分再相加；全红仍要一个人收齐。
 * 终点 = 打满开局单上选的局数，比两队总分。2026-12-25 查过公开资料，这就是大家说的「对家配合」那种打法。
 *
 * 这份文件只在带开关时加载（见 toolbox/gongzhu/index.html），给 gongzhu.js / gongzhu-cover.js 用。
 * 没加载时那两份文件里的 window.GongzhuTeam 是空的，全都照旧。机器人的配合写在 gongzhu-ai.js 的 teamEasy / teamNormal / teamHard。
 *
 * 第二轮（2026-12-25 用户看完第一版提的五条）：
 *   1. 主页面照百变小咪：一叠玩法牌左右滑（经典 / 组队），底色和剪影跟着换；开局单里不再有「个人 / 组队」那一栏
 *   2. 队友不写字，我和队友围同一条蓝围巾。围巾画在头像里、不单独抬高一层：吃牌时飞过去的牌要压在围巾上面（写着「队友」的小签会把牌挡掉一截）。
 *      2026-12-25 用户：对方两家也围，另一种颜色，复盘里也要一眼看出谁和谁一队 → 四个人都围，我方蓝、对方橙，凡是出现四家头像的地方都有
 *   3. 每局结算：两队站在山坡两头，中间一只猪。谁领先，猪就往对面走
 *   4. 盘终：不排名次。赢的一队站在坡顶、旁边插着旗，猪在坡下守着输的一队；下面两栏是两队的分，再下面一条是每局谁多拿、多拿几分
 *   5. 复盘按「我们队比他们队多几分」来评（gongzhu-review-ai.js 的 team）
 * 预览里还没接的：猪币（不收门票、不输不赢）、战绩 / 任务 / 勋章、联机。
 * 存档单独放一份，和平时那一盘互不影响；键名不带 gz. 开头，免得跟着账号同步。 */
(function (root) {
  'use strict';

  const KEY = 'gzteam.match.pv';
  const SIDES = [[0, 2], [1, 3]], NAME = ['我方', '对方'];
  const sums = (a) => SIDES.map(([x, y]) => (a[x] || 0) + (a[y] || 0));
  const AI = { easy: 'teamEasy', normal: 'teamNormal', hard: 'teamHard' };
  const tone = (n) => (n < 0 ? ' neg' : n > 0 ? ' pos' : '');
  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TM = '#2f5d8a', TM_D = '#234a70', TM_L = '#e6eef5';   // 我方：和百变小咪组队的第一队同一个蓝
  const TO = '#c7772e', TO_D = '#94521a', TO_L = '#fdeedb';   // 对方：和百变小咪组队里的橙同一个。红绿是分数的正负，金是会员和冠军，都不能用；小字用深的那个才看得清

  const css = document.createElement('style');
  css.textContent = `
:root { --tm: ${TM}; --tm-d: ${TM_D}; --tm-wash: rgba(47, 93, 138, .09); --to: ${TO}; --to-d: ${TO_D}; --to-wash: rgba(199, 119, 46, .12); }

/* ───── 主页面：一叠玩法牌 ───── */
.gztm-deck { --mw: min(208px, 53vw, calc((100svh - 400px) / 1.333)); display: none; --dw: min(100vw, calc(var(--mw) * 3.1)); width: var(--dw); margin: 0 calc(50% - var(--dw) / 2); flex-direction: column; align-items: center; gap: 4px; }
.has-deck .gztm-deck { display: flex; }   /* 宽屏上旁边那张整张露出来，不切半截 */
/* 上面多留一截：帆、角、耳朵要探出牌的上沿，横着能滑的框会把出去的裁掉 */
.gztm-track { position: relative; z-index: 0; width: 100%; box-sizing: border-box; display: flex; align-items: center; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; padding: 40px calc(50% - var(--mw) / 2) 44px; margin: -14px 0 -22px; }
.gztm-track::-webkit-scrollbar { display: none; }
.gztm-slide { flex: none; width: var(--mw); margin: 0; padding: 0; border: 0; background: none; scroll-snap-align: center; cursor: pointer; transform-origin: 50% 60%; -webkit-tap-highlight-color: transparent; }
.gztm-slide:focus-visible { outline: none; } .gztm-slide:focus-visible .gztm-card { outline: 3px solid var(--gz-seal, #b4392c); outline-offset: 3px; }
/* 一张牌 = 一幕景铺满 + 主角站在上面、探出上沿 + 底下白地写名字，和弹窗同一套样子（gongzhu-pop.js） */
.gztm-card { position: relative; display: block; box-sizing: border-box; width: 100%; aspect-ratio: 3 / 4; --rd: calc(var(--mw) * .092); border-radius: var(--rd); background: #fffdf8; border: 1.5px solid #1d1b18; box-shadow: 0 3px 0 #1d1b18, 0 14px 26px rgba(29, 27, 24, .14); }
.gztm-card > svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; }
.gztm-card > .in { overflow: hidden; border-radius: calc(var(--rd) - 1.5px); clip-path: inset(0 round calc(var(--rd) - 1.5px)); }
.gztm-card > b { position: absolute; left: 0; right: 0; bottom: 4.200%; text-align: center; color: #1d1b18; font: 700 calc(var(--mw) * .132)/1.2 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .14em; text-indent: .14em; }
.gztm-card.is-c > b { bottom: auto; top: 50%; height: 14%; margin-top: -9.300%; display: grid; place-items: center; font-size: calc(var(--mw) * .112); color: #fffdf8; background: var(--bd); box-shadow: 0 -2.500px 0 #fffdf8, 0 2.500px 0 #fffdf8; }
.gztm-card svg * { animation: none !important; }
/* 停在中间那张：船绕着吃水线轻轻晃（整层转，不重画） */
.gztm-card.is-a > .hero { transform-origin: 50% 80%; }
.is-now > .gztm-card.is-a > .hero { animation: gztm-rock 3.4s ease-in-out infinite alternate; }
@keyframes gztm-rock { from { transform: rotate(-.9deg); } to { transform: rotate(1.1deg) translateY(.5%); } }
.gztm-dots { display: flex; gap: 7px; margin: 2px 0 6px; }
.gztm-dots i { width: 7px; height: 7px; border-radius: 4px; background: #cfc6b6; transition: width .25s ease, background .25s ease; }
.gztm-dots i.is-on { width: 18px; background: var(--gz-ink, #1d1b18); }
@media (orientation: portrait) { .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: max(84px, calc(50svh - 296px)); } }
@media (orientation: landscape) { .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: max(70px, calc(50svh - 300px)); } }
.gzc.has-deck .gz-cover-title { margin: 0 0 6px; }
.gzc.has-deck .gzwm-ch { width: 92px; height: 92px; }
@media (min-width: 700px) and (min-height: 820px) { .gzc.has-deck .gztm-deck { --mw: 240px; } .gzc.has-deck .gzwm-ch { width: 116px; height: 116px; } .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: calc(50svh - 350px); } }
@media (max-height: 640px) { .gzc.has-deck .gzwm-ch { width: 64px; height: 64px; } .gztm-deck { --mw: min(170px, calc((100svh - 336px) / 1.333)); } }


/* ───── 围巾：四个人一人一条，我方蓝、对方橙 ───── */
.gztm-scarf { display: none; position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.gztm-on .gz-avatar > .gztm-scarf, .gztm-in > .gztm-scarf, .gztm-res .gztm-scarf, .gztm-fin .gztm-scarf { display: block; }
.gz-avatar > .gztm-scarf { left: -1.5px; top: -1.5px; width: calc(100% + 3px); height: calc(100% + 3px); }
:is(.gzrv-who, .gzrv .who) i:has(.gztm-sf), :is(.gzb-av, .gzsc-av):has(.gztm-sf) { overflow: visible; }   /* 直接画进脸里的（dress）：尾巴垂到圆外面，别被圆框裁掉 */

/* 开局单 */
.gzc-bot .gztm-in { position: relative; display: block; flex: none; }
.gzc-start.is-team small { display: none; }

/* ───── 牌桌 ───── */
.gztm-on .gz-seat:not(.is-turn) .gz-avatar { border-color: var(--tc, var(--tm)); box-shadow: 0 0 0 1px var(--tc, var(--tm)); }
.gztm-on :is(.gz-seat-left, .gz-seat-right) { --tc: var(--to); }
/* 两队比分（2026-12-26 用户：塞在左上角拥挤、不好看）：从顶栏里挪出来自己占一行，左我方、右对方。中间一条路分成两队的颜色，猪站在分界上——
   谁领先，谁那一段就长，猪往对面走，和每局结算那只猪一个意思。电脑、平板横着时顶栏正中有空，就摆在顶栏里 */
.gztm-sb { display: none; grid-area: bar; place-self: center; width: min(430px, 46%); height: 34px; margin: 0; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent;
  grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 13px; align-items: end; font: 700 14px/1 'GZ Serif', 'Noto Serif SC', serif; white-space: nowrap; --pw: 38px; }
.gztm-on .gztm-sb { display: grid; }
.gztm-sb:focus-visible { outline: 2px solid var(--gz-seal, #b4392c); outline-offset: 2px; border-radius: 8px; }
.gztm-sb > span { display: flex; align-items: baseline; gap: 7px; padding-bottom: 5px; color: var(--to-d); } .gztm-sb > span.is-us { color: var(--tm); }
.gztm-sb b { min-width: 2.75em; font-size: 20px; line-height: 1; font-variant-numeric: lining-nums; color: var(--gz-ink-mute, #6a6358); text-align: right; } .gztm-sb .is-us b { text-align: left; }
.gztm-sb b.is-long { min-width: 3.42em; }
.gztm-sb b.neg { color: var(--gz-seal, #b4392c); } .gztm-sb b.pos { color: var(--gz-good, #3d6b4f); }
.gztm-sb > * { transition: opacity .16s; } .gztm-sb > .is-dim { opacity: .07; }   /* 头像上飘起来的「+400」正好要路过：压着的那一段先淡下去，飘完再回来 */
.gztm-way { position: relative; height: 100%; --at: calc(var(--pw) / 2 + (100% - var(--pw)) * var(--k, .5)); }
.gztm-way u { position: absolute; bottom: 5px; height: 4px; border-radius: 2px; background: var(--to); left: 0; right: 0; }
.gztm-way u + u { right: auto; width: var(--at); background: var(--tm); box-shadow: 1.5px 0 0 var(--gz-paper, #f3eee3); }
.gztm-way i { position: absolute; left: var(--at); bottom: 7px; width: var(--pw); margin-left: calc(var(--pw) / -2); }
.gztm-way i svg { display: block; width: 100%; height: auto; overflow: visible; }
.gztm-way i.is-l svg { transform: scaleX(-1); }
.gztm-way.is-go u + u { transition: width var(--ms) cubic-bezier(.4, 0, .3, 1); } .gztm-way.is-go i { transition: left var(--ms) cubic-bezier(.4, 0, .3, 1); }
.gztm-way.is-go :is(.p2-la, .p2-lb) { transform-box: fill-box; transform-origin: 50% 0; animation: gztm-la .24s ease-in-out infinite alternate; } .gztm-way.is-go .p2-lb { animation-direction: alternate-reverse; }
#gzTable.is-art .gztm-sb > span { --o: #fffdf8; text-shadow: 1.6px 0 var(--o), 1.1px 1.1px var(--o), 0 1.6px var(--o), -1.1px 1.1px var(--o), -1.6px 0 var(--o), -1.1px -1.1px var(--o), 0 -1.6px var(--o), 1.1px -1.1px var(--o); }   /* 图案桌布上勾一圈米白边，和吃牌的分数一样 */
#gzTable.is-art .gztm-way u { box-shadow: 0 0 0 1.6px #fffdf8; }
@media (max-aspect-ratio: 1/1) {
  .gztm-sb { grid-area: tm; width: auto; place-self: stretch; margin: 0 8px; }
  .gztm-on .gz-table { grid-template-rows: 46px 41px auto minmax(calc(var(--th) * 2 + 22px), 1fr) auto auto; grid-template-areas: "bar bar bar" "tm tm tm" "left top right" "center center center" "me me me" "hand hand hand"; }
}
@media (max-aspect-ratio: 1/1) and (max-height: 640px), (min-aspect-ratio: 4/5) and (max-aspect-ratio: 1/1) and (max-height: 900px) {   /* 矮屏、展开的折叠屏：顶栏上下的空、桌心两张牌之间的空各让一点，牌面不会因此变小 */
  .gztm-sb { height: 28px; --pw: 32px; } .gztm-sb b { font-size: 18px; } .gztm-sb > span { font-size: 13px; padding-bottom: 4px; } .gztm-way u { bottom: 4px; } .gztm-way i { bottom: 6px; }
  .gztm-on .gz-table { grid-template-rows: 34px 32px auto minmax(calc(var(--th) * 2 + 22px), 1fr) auto auto; }
}
@media (max-width: 349px) { .gztm-sb { column-gap: 9px; } .gztm-sb > span { gap: 4px; } }

.gztm-on .gz-lead { font-size: calc(var(--th) * 1.05 * var(--lds, 1)); }   /* 桌心的大花色：见 roomy */

/* ───── 每局结算：上面是记分牌 + 山坡，下面两栏各两个人 ───── */
.gz-dialog.has-rd.is-tmrd { --bh: 126px; --aw: 46px; --cw: 86px; --pw: 60px; --pr: 118px; --wi: 30px; }   /* 头像 / 一队两个人 / 猪多宽；--pr = 猪离两边最近到哪，免得压到人；--wi = 脚下那条道两头各收进去多少 */
.gz-dialog.has-rd.is-tmrd > h2 { padding-bottom: 0; }
.gz-dialog .gztm-res.gzb { gap: 0; }
.gz-dialog .gztm-stage { position: relative; height: var(--bh, 126px); margin: 0 -2px; }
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
/* 脚下那条道 = 拔河：蓝的一截归我方、另一截归对方，猪站在分界上；领先的一队那截上有箭头推着猪走，正中一面小旗是起点 */
.gz-dialog .gztm-way { position: absolute; left: var(--wi); right: var(--wi); bottom: 1px; height: 14px; box-sizing: border-box; border: 2.500px solid #fffdf8; border-radius: 7px; overflow: hidden; background: var(--to); }
.gz-dialog .gztm-way > i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--tm); box-shadow: 1.500px 0 0 #fffdf8; } .gz-dialog .gztm-way > i.r { right: 0; background: none; box-shadow: none; }
.gz-dialog .gztm-way u { position: absolute; top: 0; bottom: 0; width: 48px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='9'%3E%3Cpath d='M4 1.500l3.500 3-3.500 3' fill='none' stroke='%23fffdf8' stroke-width='1.700' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") 0 0 / 12px 9px repeat-x; }
.gz-dialog .gztm-way.is-us u { right: 32px; -webkit-mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); }
.gz-dialog .gztm-way.is-them u { right: auto; left: 32px; transform: scaleX(-1); -webkit-mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); mask: linear-gradient(90deg, transparent, #000 60%, #000 88%, transparent); }
.gz-dialog .gztm-mid { position: absolute; left: 50%; bottom: 12px; width: 18px; height: 38px; margin-left: -1.500px; overflow: visible; }
.gz-dialog .gztm-pig { position: absolute; z-index: 1; bottom: 5px; width: var(--pw); margin-left: calc(var(--pw) / -2); }
.gz-dialog .gztm-pig svg { display: block; width: 100%; height: auto; overflow: visible; }
.gz-dialog .gztm-pig.is-l svg { transform: scaleX(-1); }
/* 谁领先、领先几分：写全「我方领先 / 对方领先」，底色就是那一队的颜色 */
.gz-dialog .gztm-gap { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); padding: 5px 12px 6px; border-radius: 99px; background: #8b8172; color: #fffdf8; box-shadow: 0 0 0 2px #fffdf8; font: 700 13px/1.1 'GZ Serif', 'Noto Serif SC', serif; white-space: nowrap; }
.gz-dialog .gztm-gap.is-us { background: var(--tm); } .gz-dialog .gztm-gap.is-them { background: var(--to-d); }
.gz-dialog .gztm-gap b { margin-left: 5px; font-size: 15px; }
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
  .gz-dialog .gztm-gap { padding: 4px 8px 5px; font-size: 12px; } .gz-dialog .gztm-gap b { margin-left: 3px; font-size: 13.500px; }
  .gz-dialog .gztm-half .gzvn-cr { display: none; }   /* 会员标志让给名字，名字的颜色还在 */
  .gz-dialog .gztm-two { column-gap: 21px; } .gz-dialog .gztm-half .gzb-top { column-gap: 4px; } .gz-dialog .gztm-half .gzb-av { width: 21px; height: 21px; } .gz-dialog .gztm-half .gzb-d { font-size: 14px; }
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
.gz-dialog .gztm-road { position: relative; z-index: 1; display: flex; margin: 12px 0 0; padding-top: 12px; border-top: 1px dashed rgba(29, 27, 24, .2); }
.gz-dialog .gztm-road > span { position: relative; flex: 1; min-width: 0; text-align: center; font: 700 13px/1.2 'GZ Serif', 'Noto Serif SC', serif; color: var(--gz-ink-mute, #6f675b); white-space: nowrap; }
.gz-dialog .gztm-road > span + span::before { content: ''; position: absolute; right: calc(50% + 14px); width: calc(100% - 28px); top: 10px; border-top: 1.500px dashed rgba(29, 27, 24, .22); }
.gz-dialog .gztm-road > span i { display: grid; place-items: center; box-sizing: border-box; width: 21px; height: 21px; margin: 0 auto 3px; border-radius: 50%; border: 1.500px solid #b9ae9c; background: #fffdf8; font: 700 11.500px/1 'GZ Num', 'GZ Serif', serif; }
.gz-dialog .gztm-road > span i.up { border-color: var(--tm); background: var(--tm); color: #fffdf8; } .gz-dialog .gztm-road > span i.dn { border-color: var(--to); background: var(--to); color: #fffdf8; }
.gz-dialog .gztm-road > span b.up { color: var(--tm); } .gz-dialog .gztm-road > span b.dn { color: var(--to-d); }
.gz-dialog .gztm-road.is-many > span { font-size: 10px; } .gz-dialog .gztm-road.is-many > span + span::before { right: calc(50% + 12px); width: calc(100% - 24px); }
.gz-dialog .gztm-fin.is-tie { --sh: 206px; } .gz-dialog .is-tie .gztm-duo.is-up { --aw: 58px; bottom: 34px; } .gz-dialog .is-tie .gztm-duo.is-us { left: 18px; } .gz-dialog .is-tie .gztm-duo.is-them { right: 18px; } .gz-dialog .is-tie .gztm-pig { left: 50%; margin-left: -33px; bottom: 36px; }
@media (max-width: 374px) {
  .gz-dialog .gztm-fin { --sh: 232px; } .gz-dialog .gztm-ttl { top: 18px; font-size: 27px; }
  .gz-dialog .gztm-duo.is-up { --aw: 60px; bottom: 74px; } .gz-dialog .gztm-duo.is-dn { --aw: 38px; bottom: 15px; }
  .gz-dialog .is-w0 .gztm-duo.is-up { left: 26px; } .gz-dialog .is-w1 .gztm-duo.is-up { right: 26px; } .gz-dialog .is-w0 .gztm-duo.is-dn { right: 16px; } .gz-dialog .is-w1 .gztm-duo.is-dn { left: 16px; }
  .gz-dialog .gztm-flag { height: 112px; width: 64px; bottom: 70px; } .gz-dialog .is-w0 .gztm-flag { left: 130px; } .gz-dialog .is-w1 .gztm-flag { right: 130px; }
  .gz-dialog .gztm-fin .gztm-pig { width: 54px; bottom: 19px; } .gz-dialog .is-w0 .gztm-pig { right: 92px; } .gz-dialog .is-w1 .gztm-pig { left: 92px; }
  .gz-dialog .is-tie .gztm-duo.is-up { --aw: 48px; bottom: 30px; } .gz-dialog .is-tie .gztm-pig { margin-left: -27px; bottom: 32px; }
  .gz-dialog .gztm-fin .gztm-hd > b { font-size: 22px; } .gz-dialog .gztm-road { margin-top: 5px; padding-top: 8px; } .gz-dialog .gztm-road.is-many > span b { display: none; }
}

@media (max-width: 340px) { .gz-dialog .gztm-road > span { font-size: 10.500px; } }

/* 「分数」弹窗顶上的两队合计 */
.gztm-line { display: flex; margin: 0 0 12px; border-radius: 12px; overflow: hidden; box-shadow: inset 0 0 0 1px var(--gz-ink-faint, rgba(29, 27, 24, .16)); }
.gztm-line > span { flex: 1; display: flex; align-items: baseline; justify-content: center; gap: 8px; padding: 8px 4px; font-size: 14px; }
.gztm-line > span.is-us { background: var(--tm-wash); color: var(--tm); }
.gztm-line > span:not(.is-us) { background: var(--to-wash); color: var(--to-d); }
.gztm-line b { font-size: 19px; color: var(--gz-ink-mute, #6f675b); } .gztm-line b.neg { color: var(--gz-seal, #b4392c); } .gztm-line b.pos { color: var(--gz-good, #3d7d4f); }
@media (prefers-reduced-motion: reduce) { .gztm-flag .fl, .gztm-card > .hero { animation: none !important; } }
`;
  document.head.appendChild(css);

  /* ───── 画 ───── */
  let seq = 0;   // 玩法牌上每张图自己的裁切 id
  // 围巾（64 格，和头像同一个圆）：在下巴底下绕一圈，嘴巴都露着；左边打个结，一截尾巴垂到圆外面。外面一圈细白边，橙的围在橘猫身上、蓝的围在蓝机器人身上才分得开。
  // 结放左边：头像右下角要挂托管的小机器人，右上角是手牌数。i = 0 我方、1 对方
  const SF = [[TM, TM_D, TM_L], [TO, TO_D, TO_L]];
  const S_BAND = 'M11 43.400C8.400 46.700 8.800 51.700 12.400 54.400 18.700 60 25.200 62.600 32 62.600S45.300 60 51.600 54.400C55.200 51.700 55.600 46.700 53 43.400 47.700 48.700 40.200 50.900 32 50.900S16.300 48.700 11 43.400Z';
  const S_TAIL = 'M18.500 55.500L28 58.500 20.600 69.200 9.400 64.400Z', S_KNOT = 'M20 49.400C22.300 48.400 27.300 48.900 29.200 50.200 30.600 51.300 30.300 57.300 28.700 58.600 26.700 60 21.200 59.500 19.300 58.200 17.700 57 18 50.500 20 49.400Z';
  function scarfIn(i) {
    const [c, d, l] = SF[i ? 1 : 0];
    return '<g class="gztm-sf"><path d="' + S_BAND + S_TAIL + S_KNOT + '" fill="#fffdf8" stroke="#fffdf8" stroke-width="3.200" stroke-linejoin="round"/>' +
      '<path d="' + S_BAND + '" fill="' + c + '"/><path d="M9.400 48.800L12.600 44.800 15.400 46.900 10.700 52.700ZM37.300 50.600L40.800 50 41.100 61.200 37.700 62ZM45.100 48.700L48.300 47.100 50.300 55.500 47.200 57.800ZM51.600 44.800L53 43.400C54.500 45.300 55.100 47.700 54.700 50L54.400 50.600Z" fill="' + l + '"/>' +
      '<path d="M12.400 54.400C18.700 60 25.200 62.600 32 62.600S45.300 60 51.600 54.400C53.100 53.300 54 51.800 54.400 50.100 48.600 56.200 40.500 59.200 32 59.200S15.400 56.200 9.600 50.100C10 51.800 10.900 53.300 12.400 54.400Z" fill="' + d + '" opacity=".32"/>' +
      '<path d="' + S_TAIL + '" fill="' + c + '"/><path d="M18.500 55.500L28 58.500 25.500 62.100 15.400 58.500Z" fill="' + d + '" opacity=".75"/><path d="M13.800 60.100L24.200 64.100 22.400 66.600 11.600 62.300Z" fill="' + l + '"/>' +
      '<path d="' + S_KNOT + '" fill="' + c + '" stroke="' + d + '" stroke-width="1.500"/></g>';
  }
  const scarf = (i) => '<svg class="gztm-scarf" viewBox="0 0 64 64" aria-hidden="true">' + scarfIn(i) + '</svg>';
  const dress = (face, i) => face.replace('<svg ', '<svg style="overflow:visible" ').replace(/<\/svg>\s*$/, () => scarfIn(i) + '</svg>');   // 直接画进一张脸里（复盘、分数页那些小头像）

  /* 玩法牌上的画（240 × 320 格）。2026-12-26 用户：猪和羊捆在一条围巾里「好诡异」，经典那张也不好看，整个重新设计。
   * 三个方向先给用户挑（?gzdeck=a|b|c，默认 a），挑完把另外两个删掉：
   *   a 同舟：一个人一条船 / 两个人坐一条船  b 大脸：趴在坡上的大头  c 双头牌：照扑克牌的人头牌，上下两头各一个
   * 一张牌分三层：bg 铺满（裁在牌里）、hero 主角（可以探出上沿）、fg 前景（裁在牌里），名字写在最上面；c 的主角 top 还要压在名字条上 */
  const DK = (() => { const q = /[?&]gzdeck=([abc])/.exec(location.search); try { if (q) sessionStorage.setItem('gzdeck.pv', q[1]); return (q && q[1]) || sessionStorage.getItem('gzdeck.pv') || 'a'; } catch (_) { return (q && q[1]) || 'a'; } })();
  const inner = (h) => (h || '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>[\s\S]*$/g, '');
  let dkN = 0;   // 渐变 / 裁切的 id，一张一个
  function cardArt(team, sheepSvg) {
    const F = (root.GongzhuPig || {}).flat;
    if (!F || !F.sit) return null;
    const SKIN = '#f7b9c4', LINE = '#c47a8b', PIGF = '#a9566b', SHPF = '#4b3a34', WHITE = '#fffdf8', INK = '#1d1b18', RED = '#b4392c', WOOD = '#6f3f22', WOOD_L = '#a8713f';
    const g = (t, h) => '<g transform="' + t + '">' + h + '</g>', n1 = (n) => +n.toFixed(1);
    const p = (d, fill) => '<path d="' + d + '" fill="' + fill + '"/>';
    const ln = (d, w, c) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
    const id = 'gztmd' + (++dkN);
    const sky = (c0, c1) => '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c0 + '"/><stop offset=".75" stop-color="' + c1 + '"/></linearGradient></defs><rect width="240" height="320" fill="url(#' + id + ')"/>';
    const hills = (y, c0, c1) => p('M0 ' + (y + 8) + 'Q50 ' + (y - 34) + ' 110 ' + (y + 2) + 'T240 ' + (y - 14) + 'V320H0Z', c0) + p('M0 ' + (y + 42) + 'Q70 ' + (y + 6) + ' 130 ' + (y + 34) + 'T240 ' + (y + 16) + 'V320H0Z', c1);
    const pig = (mood, x, y, k, r) => g('translate(' + x + ' ' + y + ') rotate(' + (r || 0) + ') scale(' + k + ') translate(-70 -70)', F.head(mood));
    const sheep = (x, y, k) => g('translate(' + x + ' ' + y + ') scale(' + k + ') translate(-60 -55)', inner(sheepSvg));
    // 搭在船沿 / 坡上的蹄子
    const paw = (x, y, k, r, c) => g('translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ')', p('M-11-6C-11-13 11-13 11-6V4C11 11 5 13 0 13S-11 11-11 4Z', c || PIGF) + ln('M0 5V12', 1.8, c ? '#6b554c' : '#8d4458'));

    if (DK === 'b') {
      const slope = (e) => p('M-4 256Q120 214 244 256V324H-4Z', WHITE) + ln('M-4 256Q120 214 244 256', 3.5, e);
      const peek = (h) => '<clipPath id="' + id + 'c"><path d="M-30-60H270V250H-30Z"/></clipPath><g clip-path="url(#' + id + 'c)">' + h + '</g>';
      if (!team) return { bg: sky('#f4c0a6', '#fbdfca') + hills(130, '#efb69c', '#e8a58b'), hero: peek(pig('mad', 120, 142, 1.72)), fg: slope('#d9b596') + paw(38, 240, 1.55, -10) + paw(202, 240, 1.55, 10) };
      const body = '<path d="M26 262C24 190 50 158 86 158S142 190 142 262Z" fill="' + SKIN + '" stroke="' + LINE + '" stroke-width="2.800"/>';
      return { bg: sky('#a9c6db', '#d2e2ea') + hills(130, '#9dbdd3', '#89adc6'), hero: peek(body + pig('happy', 82, 116, 1.22, -5) + sheep(172, 176, 1.36)), fg: slope('#a9bfce') + paw(34, 242, 1.2, -12) + paw(96, 229, 1.2, -2) + paw(146, 230, 1.2, 2, SHPF) + paw(206, 239, 1.2, 12, SHPF) };
    }
    if (DK === 'c') {
      const flip = (h) => g('rotate(180 120 160)', h), two = (c0, c1) => '<rect width="240" height="320" fill="' + c0 + '"/><path d="M0 160H240V320H0Z" fill="' + c1 + '"/>';
      const spade = g('translate(25 30) scale(1.45)', p('M0-11C4.6-6.4 9.2-3.2 9.2 1c0 3.1-2.9 4.7-5.5 3.5-.9-.45-1.7-1.2-2.2-2.200L2.700 7.400h-5.400L-1.500 2.300c-.5 1-1.300 1.750-2.200 2.200C-6.300 5.700-9.200 4.100-9.200 1c0-4.200 4.600-7.400 9.200-12Z', INK)), dia = g('translate(25 30) scale(1.45)', p('M0-11 8.500 0 0 11-8.500 0Z', RED));
      const one = (mood) => pig(mood, 120, 84, 1.12) + paw(52, 138, 1.1, 0) + paw(188, 138, 1.1, 0);
      return team ? { bg: two('#d8e5ee', '#bcd2e1') + spade + flip(dia), top: one('happy') + flip(sheep(120, 80, 1.22) + paw(78, 136, 1.05, 0, SHPF) + paw(162, 136, 1.05, 0, SHPF)) }
        : { bg: two('#f6d3c1', '#f0bfa9') + spade + flip(spade), top: one('mad') + flip(one('mad')) };
    }
    // a 同舟：帆是一把五格的竹骨帆（左右两边都往外鼓），船身下半截泡在浪里
    function sail(c0, c1, edge) {
      const at = (u, v) => { const x0 = 50 - 10 * Math.sin(v * 3) - 4 * v, y0 = 22 + 122 * v, x1 = 176 + 26 * v + 13 * Math.sin(v * 3), y1 = -12 + 152 * v; return n1(x0 + (x1 - x0) * u) + ' ' + n1(y0 + (y1 - y0) * u + 7 * Math.sin(u * 3.14) * (v - 0.3)); };
      const row = (v, back) => Array.from({ length: 9 }, (_, i) => at((back ? 8 - i : i) / 8, v)).join('L');
      const side = (u, v0, v1) => Array.from({ length: 4 }, (_, i) => at(u, v0 + (v1 - v0) * (i + 1) / 5)).join('L');
      const box = (v0, v1) => 'M' + row(v0) + 'L' + side(1, v0, v1) + 'L' + row(v1, 1) + 'L' + side(0, v1, v0) + 'Z';
      let h = ln('M116 220V-20', 8.4, WOOD) + ln('M116 220V-20', 3.6, WOOD_L);
      for (let k = 0; k < 5; k++) h += p(box(k / 5, (k + 1) / 5), k % 2 ? c1 : c0);
      h += [0, 1, 2, 3].map((k) => ln('M' + at(k > 1 ? 1 : 0, 0) + 'L' + side(k > 1 ? 1 : 0, 0, 1) + 'L' + at(k > 1 ? 1 : 0, 1), 2.6, edge)).filter((_, k) => k % 2 === 0).join('');
      for (let k = 1; k < 5; k++) h += ln('M' + row(k / 5), 3.2, edge);
      return h + [0, 1].map((v) => ln('M' + row(v), 6.5, WOOD) + ln('M' + row(v), 2.6, WOOD_L)).join('');
    }
    const cut = 'stroke="' + WOOD + '" stroke-width="2.600" stroke-linejoin="round"';
    const boat = (l, r) => '<path d="M' + l + ' 200Q120 228 ' + r + ' 194C' + (r - 4) + ' 226 ' + (r - 20) + ' 252 ' + (r - 38) + ' 272H' + (l + 34) + 'C' + (l + 16) + ' 254 ' + (l + 4) + ' 232 ' + l + ' 200Z" fill="#b36d3c" ' + cut + '/>' +
      p('M' + (l + 3) + ' 214Q120 241 ' + (r - 4) + ' 209L' + (r - 9) + ' 224Q120 256 ' + (l + 9) + ' 230Z', '#c67f49') + ln('M' + (l + 9) + ' 230Q120 256 ' + (r - 9) + ' 224', 2.2, '#8f5630') +
      '<path d="M' + (l - 5) + ' 191Q120 221 ' + (r + 6) + ' 185L' + (r + 3) + ' 199Q120 235 ' + (l - 2) + ' 205Z" fill="#e0ab6d" ' + cut + '/>';
    const armD = 'M66 122Q57 145 56 168', arm = '<path d="' + armD + '" fill="none" stroke="' + LINE + '" stroke-width="19.600"/><path d="' + armD + '" fill="none" stroke="' + SKIN + '" stroke-width="15" stroke-linecap="round"/>';
    const rower = (mood, x, y, k) => g('translate(' + x + ' ' + y + ') scale(' + k + ') translate(-100 -100)', F.sit(mood, { feet: false, arms: arm + g('translate(200 0) scale(-1 1)', arm) }));
    const cloud = g('translate(199 40) scale(.66)', p('M9 23a8 8 0 0 1 1-16 12 12 0 0 1 22-2 9 9 0 0 1 14 5 6.700 6.700 0 0 1 5 13Z', WHITE));
    const sea = (c0, c1) => p('M0 204H240V320H0Z', c0) + ln('M12 218h26M196 214h32M212 226h16', 2.6, c1);
    const wave = (c) => p('M-6 250q20-15 40 0t40 0 40 0 40 0 40 0 40 0 40 0V324H-6Z', c) + p('M-26 259q20-15 40 0t40 0 40 0 40 0 40 0 40 0 40 0V324H-26Z', WHITE);
    if (!team) return { bg: sky('#fbdcc2', '#fdf0dc') + cloud + hills(172, '#f0d6c0', '#dfc9ae') + sea('#9fcac4', '#cfe6e0'), fg: wave('#7db5ae'),
      // 红角在红帆前面看不清，描一圈浅边
      hero: sail('#bf4133', '#ad3529', '#7a2018') + rower('calm', 120, 150, 1.04).replace(/(<path d="M46 32\.500C41[^>]*?)\/>/g, '$1 stroke="#f3bdb2" stroke-width="3.400" stroke-linejoin="round" paint-order="stroke"/>') + boat(22, 216) + paw(76, 217, 1.05, 6) + paw(164, 216, 1.05, -6) };
    return { bg: sky('#cfe0ec', '#eef3ee') + cloud + hills(172, '#c3d5e1', '#aac3d4') + sea('#8db6d0', '#c3dbe8'), fg: wave('#6d9cbb'),
      hero: sail('#3a6b9b', TM, '#1f4264') + rower('happy', 74, 156, .9) + sheep(168, 163, 1.06) + boat(12, 226) + paw(38, 210, .92, 8) + paw(110, 219, .92, 0) + paw(150, 218, .86, -4, SHPF) + paw(196, 212, .86, -8, SHPF) };
  }
  function cardHtml(i, name, sheepSvg) {
    const A = cardArt(i, sheepSvg) || {}, V = ' viewBox="0 0 240 320" aria-hidden="true">', layer = (k, cls, more) => (A[k] ? '<svg class="' + cls + '"' + (more || '') + V + A[k] + '</svg>' : '');
    return '<span class="gztm-card is-' + DK + '">' + layer('bg', 'in', ' preserveAspectRatio="none"') + layer('hero', 'hero') + layer('fg', 'in', ' preserveAspectRatio="none"') + '<b>' + name + '</b>' + layer('top', 'hero') + '</span>';
  }

  /* ───── 主页面：一叠玩法牌（滑动、吸附、旁边那张小一号；一律端正，不歪、不变透明） ─────
   * B：{ cover, on（现在是不是组队）, set(是不是组队), notice } */
  const MODES = [['经典', '#b4392c'], ['组队', TM]];
  function deck(B) {
    const main = B.cover.querySelector('.gz-cover-btns[data-cover-step="main"]');
    if (!main || B.cover.querySelector('.gztm-deck')) return;
    const box = document.createElement('div');
    box.className = 'gztm-deck';
    box.innerHTML = '<div class="gztm-track" role="group" aria-label="玩法">' + MODES.map(([t, c], i) => '<button type="button" class="gztm-slide" data-i="' + i + '" aria-label="' + t + '" style="--bd:' + c + '">' + cardHtml(i, t, B.sheep) + '</button>').join('') + '</div><div class="gztm-dots" aria-hidden="true"><i></i><i></i></div>';
    main.before(box);
    const track = box.firstElementChild, slides = [...track.children], dots = [...box.lastElementChild.children], bg = B.cover.querySelector('.gzme-bg');
    const mid = (el) => el.offsetLeft + el.offsetWidth / 2, idx = () => (B.on() ? 1 : 0);
    const mix = (a, b, p) => 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * p)).join() + ')';
    function draw() {
      const c = track.scrollLeft + track.clientWidth / 2, near = Math.abs(mid(slides[0]) - c) <= Math.abs(mid(slides[1]) - c) ? 0 : 1;
      if (!track.clientWidth) return idx();
      slides.forEach((sl) => {
        const a = Math.min(1, Math.abs(mid(sl) - c) / (sl.offsetWidth || 1));
        sl.style.transform = 'scale(' + (1 - .18 * a).toFixed(3) + ')';
        sl.style.zIndex = String(10 - Math.round(a * 4));
        sl.classList.toggle('is-now', a < .02);
      });
      dots.forEach((x, i) => x.classList.toggle('is-on', i === near));
      // 底下的剪影跟着手指换色，猪和羊往中间靠一点
      const p = Math.max(0, Math.min(1, (c - mid(slides[0])) / ((mid(slides[1]) - mid(slides[0])) || 1)));
      if (bg) { bg.style.color = mix([180, 57, 44], [47, 93, 138], p); [...bg.children].forEach((s, i) => { s.style.translate = (i ? -1 : 1) * p * 22 + 'px ' + (i ? -1 : 1) * p * 16 + 'px'; }); }
      return near;
    }
    function go(i, smooth) { track.scrollTo({ left: mid(slides[i]) - track.clientWidth / 2, behavior: smooth && !still() ? 'smooth' : 'auto' }); draw(); }
    let raf = 0, t = 0;
    track.addEventListener('scroll', () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
      clearTimeout(t);
      t = setTimeout(() => { const n = draw(); if (n !== idx()) { B.set(!!n); mark(); } }, 120);   // 停稳了：停在哪张就是哪种玩法
    }, { passive: true });
    track.addEventListener('click', (e) => {
      const sl = e.target.closest('.gztm-slide');
      if (sl) go(slides.indexOf(sl), true);
    });
    const mark = () => slides.forEach((sl, i) => sl.setAttribute('aria-pressed', String(i === idx())));
    main.addEventListener('click', (e) => {   // 正滑着就点了「单机」：按这会儿停在的那张算；组队的联机还没接
      if (!e.target.closest('[data-cover]')) return;
      const n = draw();
      if (n !== idx()) { clearTimeout(t); B.set(!!n); mark(); }
      if (B.on() && e.target.closest('[data-cover="online"]')) { e.stopPropagation(); e.preventDefault(); B.notice({ kind: 'say', title: '组队联机暂未开放' }); }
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
      h.animate([{ transform: 'translateY(' + (y0.top + y0.height / 2 - y1.top - y1.height / 2) + 'px) scale(' + (y0.height / y1.height).toFixed(3) + ')' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.8,.3,1)' });
      box.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 80, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'backwards' });
    };
    new MutationObserver(show).observe(main, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(() => { if (!B.cover.hidden && !main.hidden) requestAnimationFrame(() => go(idx(), false)); }).observe(B.cover, { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', () => { if (track.clientWidth) go(idx(), false); });
    show();
  }

  /* ───── 牌桌：围巾 + 两队记分 ─────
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
  // 吃到猪 / 羊 / 全红，分从头像上飘起来（gongzhu.js fxImpact 的 .gz-fxpop，1.3 秒）：会从这一行上面过，两串数字叠在一起看不清
  function yieldTo(pop) {
    if (!board.offsetWidth) return;
    const w = pop.offsetWidth * .6, x = parseFloat(pop.style.left), y = parseFloat(pop.style.top), hit = [...board.children].filter((k) => {
      const r = k.getBoundingClientRect();
      return r.left < x + w && r.right > x - w && r.top < y + pop.offsetHeight && r.bottom > y - 40;
    });
    hit.forEach((k) => { clearTimeout(k._dim); k.classList.add('is-dim'); k._dim = setTimeout(() => k.classList.remove('is-dim'), 1080); });
  }
  /* 矮屏上对家和我出的牌挨得近，压到桌心那颗大花色（2026-12-26 用户问：花色调小，还是别的缩小？）→ 两样都让一点，花色始终露全：
   * 出的牌先缩（一般最多缩到和手牌一样大，最矮的屏再小一点），花色也缩一点。牌的大小按「我吃的牌挤到第二行、桌心最矮」那时算好，一局里不变；花色跟着当时的空走 */
  const INK = .386 * 1.05, RIM = 7;   // 大花色从正中到最远那头有多高（按牌高算，四种花色里最高的 ♠）；离牌边至少留几像素（赢的那张外面还有 2px 红圈）
  let k0 = 0, u0 = 0;
  function roomy() {
    const app = tb.app, c = app.querySelector('.gz-center'), st = app.style, H = c.clientHeight;
    if (!app.classList.contains('gztm-on')) { if (k0) { st.removeProperty('--tu'); st.removeProperty('--lds'); k0 = 0; } return; }
    if (!H) return;
    const u = parseFloat(st.getPropertyValue('--u')) || 56, max = innerWidth <= innerHeight ? 1.2 : 1, row = Math.min(34, Math.max(22, u * .48)) * 1.4 + 8;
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
      new MutationObserver((l) => l.forEach((x) => x.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('gz-fxpop')) yieldTo(n); }))).observe(B.app, { childList: true });
    }
    B.seats.forEach((el, s) => {
      const f = el.querySelector('.gz-avatar > .gz-av-face');
      if (f && !f.parentNode.querySelector('.gztm-scarf')) f.insertAdjacentHTML('afterend', scarf(s % 2));   // 紧跟着脸：手牌数、已准备这些角标照旧压在它上面
    });
    paint();
  }

  /* ───── 每局结算 ─────
   * B：{ last, totals, face(s), name(s) }。stage(d) 在弹窗出来以后调：猪从上一局的位置走到现在的位置，两边总分跟着滚 */
  const av = (B, s) => '<span class="gztm-av" data-seat="' + s + '"><i>' + B.face(s) + '</i>' + scarf(s % 2) + '</span>';
  const small = (B, s) => dress(B.face(s), s % 2);   // 两栏里的小头像
  const far = (lead) => Math.tanh(lead / 420);   // −1 … 1：我们领先 = 猪往右（对方那边）走
  const at = (k) => 'calc(50% + (50% - var(--pr)) * ' + k.toFixed(3) + ')';
  const seam = (k) => 'calc(50% + (50% + var(--wi) - var(--pr)) * ' + k.toFixed(3) + ')';   // 同一个地方，按脚下那条道的宽算
  const sideCls = (them) => (them ? ' is-them' : ' is-us');
  const big = (n) => 'gz-num' + tone(n) + (Math.abs(n) > 999 ? ' is-long' : '');
  function bars(B) {
    const now = sums(B.totals), d = sums(B.last.scores), lead = now[0] - now[1], was = lead - d[0] + d[1];
    const walk = ((root.GongzhuPig || {}).flat || {}).walk;
    return '<div class="gzb gztm-res"><div class="gztm-stage" data-l="' + lead + '" data-l0="' + was + '">' +
      SIDES.map((ss, i) => '<div class="gztm-camp ' + (i ? 'is-them' : 'is-us') + '"><p>' + NAME[i] + '<b class="' + big(now[i]) + '" data-n="' + now[i] + '" data-n0="' + (now[i] - d[i]) + '">' + signed(now[i]) + '</b></p>' + ss.map((s) => av(B, s)).join('') + '</div>').join('') +
      '<span class="gztm-gap' + (lead ? sideCls(lead < 0) : '') + '">' + (lead ? NAME[lead > 0 ? 0 : 1] + '领先<b class="gz-num">' + Math.abs(lead) + '</b>' : '两队打平') + '</span>' +
      '<svg class="gztm-mid" viewBox="0 0 16 34" aria-hidden="true"><path d="M1.500 1.500V34" stroke="#8a6a44" stroke-width="2.400" stroke-linecap="round"/><path d="M2.500 2.500L14.500 7 2.500 11.500Z" fill="#fffdf8" stroke="#8a6a44" stroke-width="1.500" stroke-linejoin="round"/></svg>' +
      '<div class="gztm-way' + (lead ? sideCls(lead < 0) : '') + '"><i style="width:' + seam(far(lead)) + '">' + (lead > 0 ? '<u></u>' : '') + '</i>' + (lead < 0 ? '<i class="r" style="left:' + seam(far(lead)) + '"><u></u></i>' : '') + '</div>' +
      '<div class="gztm-pig" style="left:' + at(far(lead)) + '"><svg viewBox="-2 -10 160 128">' + (walk ? walk('happy') : '') + '</svg></div></div>' +
      '<div class="gztm-two">' + SIDES.map((ss, i) => '<section class="gztm-half ' + (i ? 'is-them' : 'is-us') + '"><div class="gztm-hd"><span>本局</span><b class="gz-num' + tone(d[i]) + '">' + signed(d[i]) + '</b></div>' +
        ss.map((s) => '<div class="gzb-row" data-seat="' + s + '"><div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + small(B, s) + '</span></span><span class="gzb-nm"><span class="gzb-nt">' + B.name(s) + '</span></span>' +
          '<span class="gzb-d gz-num' + tone(B.last.scores[s]) + '">' + signed(B.last.scores[s]) + '</span><span class="gz-res-caps gz-caps"></span></div></div>').join('') + '</section>').join('') + '</div></div>';
  }
  function fans(d) {
    d.querySelectorAll('.gztm-half .gz-fan').forEach((f) => {
      const w = f.closest('.gz-res-caps').clientWidth, m = f.firstElementChild.offsetWidth, n = f.children.length;
      if (n > 1 && m + (n - 1) * parseFloat(f.style.getPropertyValue('--fanstep') || m * .44) + 2 > w) f.style.setProperty('--fanstep', ((w - m - 3) / (n - 1)).toFixed(2) + 'px');
    });
  }
  function stage(d) {
    d.classList.add('is-tmrd');
    const st = d.querySelector('.gztm-stage'), pig = d.querySelector('.gztm-pig'), gap = d.querySelector('.gztm-gap'), way = d.querySelector('.gztm-way'), a = far(+st.dataset.l0), b = far(+st.dataset.l), go = Math.abs(a - b);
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
    gap.animate([{ opacity: 0, transform: 'translate(-50%, 6px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 240, delay: T0 + T - 60, easing: 'ease-out', fill: 'backwards' });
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
   * B：{ totals, rounds: [[四家本局分]…], face(s), name(s) } */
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
  function road(list) {   // 每局谁多拿、多拿几分：圈的颜色 = 那一局赢的队
    if (list.length < 2) return '';
    return '<div class="gztm-road' + (list.length > 6 ? ' is-many' : '') + '">' + list.map((x, i) => { const [a, b] = sums(x), d = a - b, c = d > 0 ? 'up' : d < 0 ? 'dn' : ''; return '<span><i class="' + c + '">' + (i + 1) + '</i><b class="gz-num ' + c + '">' + (d ? '+' + Math.abs(d) : '0') + '</b></span>'; }).join('') + '</div>';
  }
  function podium(B) {
    const t = sums(B.totals), tie = t[0] === t[1], w = t[0] >= t[1] ? 0 : 1, walk = ((root.GongzhuPig || {}).flat || {}).walk;
    const duo = (i, up) => '<div class="gztm-duo ' + (i ? 'is-them' : 'is-us') + (up ? ' is-up' : ' is-dn') + '">' + SIDES[i].map((s) => av(B, s)).join('') + '</div>';
    const row = (s, i) => '<div class="gzb-row" data-seat="' + s + '"><div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + small(B, s) + '</span></span><span class="gzb-nm"><span class="gzb-nt gz-fin-nt">' + B.name(s) + '</span></span><span class="gzb-d gz-num' + tone(B.totals[s]) + '">' + signed(B.totals[s]) + '</span></div></div>';
    return '<div class="gz-fin gz-fin-p gztm-fin ' + (tie ? 'is-tie' : 'is-w' + w) + '"><div class="gzp-podium"><h3 class="gztm-ttl">' + (tie ? '两队打平' : NAME[w] + '获胜') + '</h3>' + (tie || w ? '' : confetti()) + land2(tie) +
      '<div class="gztm-trees">' + deco(tie) + '</div>' + (tie ? '' : FLAG(w)) + duo(0, tie || !w) + duo(1, tie || w) + '<div class="gztm-pig' + (w ? ' is-l' : '') + '"><svg viewBox="-2 -10 160 128">' + (walk ? walk('happy') : '') + '</svg></div></div>' +
      '<div class="gztm-two">' + SIDES.map((ss, i) => '<section class="gztm-half ' + (i ? 'is-them' : 'is-us') + '"><div class="gztm-hd"><span>' + NAME[i] + '</span><b class="gz-num' + tone(t[i]) + '">' + signed(t[i]) + '</b></div>' + ss.map(row).join('') + '</section>').join('') + '</div>' + road(B.rounds || []) + '</div>';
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
    all('.gztm-road > span').forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 1000 + i * 90, easing: 'ease-out', fill: 'backwards' }));
    const pig = d.querySelector('.gztm-fin .gztm-pig'), tie = !!d.querySelector('.gztm-fin.is-tie');
    if (tie || still()) return 1000;
    const s = pig.classList.contains('is-l') ? 1 : -1, T = 1350;   // 顺着坡往下走 72 像素
    pig.classList.add('is-walk');
    pig.animate([{ opacity: 0, transform: 'translate(' + 72 * s + 'px, -45px)' }, { opacity: 1, transform: 'translate(' + 58 * s + 'px, -38px)', offset: .16 }, { opacity: 1, transform: 'translate(' + 26 * s + 'px, -11px)', offset: .64 }, { opacity: 1, transform: 'none' }], { duration: T, delay: 760, fill: 'backwards' }).finished.then(() => pig.classList.remove('is-walk'), () => {});
    return 760 + T;
  }
  const line = (totals) => '<div class="gztm-line">' + sums(totals).map((n, i) => '<span' + (i ? '' : ' class="is-us"') + '>' + NAME[i] + '<b class="gz-num' + tone(n) + '">' + signed(n) + '</b></span>').join('') + '</div>';

  root.GongzhuTeam = {
    KEY, sums, deck, table, bars, stage, podium, finIn, line, cardArt, scarf, dress,
    tier: (t) => AI[t] || AI.normal,
    // 输的那队两个人；打平 = 没有人当猪
    losers: (totals) => { const [a, b] = sums(totals); return a === b ? [] : a < b ? SIDES[0] : SIDES[1]; },
  };
})(window);
