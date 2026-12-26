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
 *   4. 盘终：不排名次。赢的两个人站在山头上，输的两个人在山脚当猪，底下一条每局的胜负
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

/* ───── 每局结算：上面是记分牌 + 山坡，下面两栏各两个人 ───── */
.gz-dialog.has-rd.is-tmrd { --bh: 122px; --aw: 47px; --cw: 88px; --pw: 64px; --pr: 125px; --gr: 134px; }   /* 头像 / 一队两个人 / 猪多宽；--pr、--gr = 猪和小签离两边最近到哪，免得压到人和分 */
.gz-dialog.has-rd.is-tmrd > h2 { padding-bottom: 0; }
.gz-dialog .gztm-res.gzb { gap: 0; }
.gz-dialog .gztm-stage { position: relative; height: var(--bh, 122px); margin: 0 -2px; }
.gz-dialog .gztm-camp { position: absolute; bottom: 4px; width: var(--cw); display: flex; flex-wrap: wrap; justify-content: center; }
.gz-dialog .gztm-camp.is-us { left: 0; } .gz-dialog .gztm-camp.is-them { right: 0; }
.gz-dialog .gztm-camp > p { flex: 0 0 100%; margin: 0 0 9px; text-align: center; white-space: nowrap; font: 700 13px/1.2 'GZ Serif', 'Noto Serif SC', serif; color: var(--gz-ink-mute, #6f675b); }
.gz-dialog .gztm-camp.is-us > p { color: var(--tm); }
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
.gz-dialog .gztm-pig { position: absolute; bottom: -1px; width: var(--pw); margin-left: calc(var(--pw) / -2); }
.gz-dialog .gztm-pig svg { display: block; width: 100%; height: auto; overflow: visible; }
.gz-dialog .gztm-pig.is-l svg { transform: scaleX(-1); }
.gz-dialog .gztm-gap { position: absolute; bottom: 57px; transform: translateX(-50%); padding: 3px 9px 4px; border-radius: 10px; background: #fffdf8; box-shadow: 0 0 0 1.2px rgba(29, 27, 24, .22); font: 700 13px/1.15 'GZ Serif', 'Noto Serif SC', serif; white-space: nowrap; color: var(--gz-ink-mute, #6f675b); }
.gz-dialog .gztm-gap::after { content: ''; position: absolute; left: 50%; bottom: -4px; width: 7px; height: 7px; margin-left: -3.5px; background: inherit; transform: rotate(45deg); box-shadow: 1.2px 1.2px 0 rgba(29, 27, 24, .22); }
.gz-dialog .gztm-gap i { font-style: normal; } .gz-dialog .gztm-gap b { margin-left: 4px; font-size: 14px; }
.gz-dialog .gztm-gap.pos { color: var(--gz-good, #3d7d4f); } .gz-dialog .gztm-gap.neg { color: var(--gz-seal, #b4392c); }
.gz-dialog .gztm-pig.is-walk .p2-la { animation: gztm-la .32s ease-in-out infinite alternate; } .gz-dialog .gztm-pig.is-walk .p2-lb { animation: gztm-la .32s ease-in-out -.32s infinite alternate; }
.gz-dialog .gztm-pig.is-walk .p2-la, .gz-dialog .gztm-pig.is-walk .p2-lb { transform-box: fill-box; transform-origin: 50% 0; }
@keyframes gztm-la { from { transform: rotate(-20deg); } to { transform: rotate(20deg); } }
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
  .gz-dialog.has-rd.is-tmrd { --aw: 41px; --cw: 77px; --pw: 50px; --pr: 104px; --gr: 107px; }
  .gz-dialog .gztm-camp > p b { font-size: 23px; } .gz-dialog .gztm-camp > p b.is-long { font-size: 20px; }
  .gz-dialog .gztm-gap { bottom: 48px; padding: 3px 7px 4px; } .gz-dialog .gztm-gap i { display: none; } .gz-dialog .gztm-gap b { margin: 0; }
  .gz-dialog .gztm-half .gzvn-cr { display: none; }   /* 会员标志让给名字，名字的颜色还在 */
  .gz-dialog .gztm-two { column-gap: 21px; } .gz-dialog .gztm-half .gzb-top { column-gap: 4px; } .gz-dialog .gztm-half .gzb-av { width: 21px; height: 21px; } .gz-dialog .gztm-half .gzb-d { font-size: 14px; }
}

/* ───── 盘终 ───── */
.gz-dialog .gztm-fin .gzp-podium { display: block !important; height: auto !important; padding: 0 !important; border: 0; }
.gz-dialog .gztm-ttl { margin: -10px 0 0; text-align: center; font: 700 27px/1.2 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .1em; text-indent: .1em; }
.gz-dialog .gztm-fin .gzp-pod { position: relative; display: block !important; width: 100%; max-width: none !important; margin: 0 auto; }
.gz-dialog .gztm-duo { position: relative; z-index: 1; display: flex; justify-content: center; gap: 34px; }
.gz-dialog .gztm-one { display: flex; flex-direction: column; align-items: center; min-width: 0; }
.gz-dialog .gztm-top .gztm-duo { padding-top: 40px; }
.gz-dialog .gztm-top .gztm-av { width: 84px; height: 84px; }
.gz-dialog .gztm-top .gztm-av > i { box-shadow: 0 0 0 3px #fffdf8, 0 0 0 6px #c9a96e; }
.gz-dialog .gztm-top .is-us .gztm-av > i { box-shadow: 0 0 0 3px #fffdf8, 0 0 0 6px var(--tm); }
.gz-dialog .gztm-flag { position: absolute; left: 50%; top: 0; width: 60px; margin-left: -4px; height: 190px; overflow: visible; z-index: 0; }
.gz-dialog .gztm-flag .fl { transform-box: fill-box; transform-origin: 0 50%; animation: gztm-wave 2.4s ease-in-out infinite; }
@keyframes gztm-wave { 0%, 100% { transform: skewY(-3deg) scaleX(1); } 50% { transform: skewY(5deg) scaleX(.94); } }
.gz-dialog .gztm-fin .gzp-blk.gztm-hill { position: relative; display: block !important; width: auto !important; height: 112px !important; margin: -9px -20px 0; padding: 0 !important; background: none !important; border-radius: 0 !important; box-shadow: none !important; transform-origin: 50% 100%; }
.gz-dialog .gztm-hill > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.gz-dialog .gztm-hill > div { position: relative; display: flex; justify-content: center; gap: 8px; padding-top: 16px; }
.gz-dialog .gztm-hill p { width: 110px; margin: 0; text-align: center; font: 700 13.5px/1.25 'GZ Serif', 'Noto Serif SC', serif; white-space: nowrap; color: #5b4218; }
.gz-dialog .gztm-hill p b { display: block; margin-top: 1px; font-size: 14px; color: #8a6a30; }
.gz-dialog .gztm-hill > strong { position: relative; display: block; margin-top: 3px; text-align: center; font-size: 33px; line-height: 1; color: #5b4218; }
.gz-dialog .gztm-foot { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 0 6px; }
.gz-dialog .gztm-foot .gztm-one { flex-direction: row; gap: 9px; }
.gz-dialog .gztm-foot .gztm-av { width: 40px; height: 40px; margin: 14px 0 0 3px; }
.gz-dialog .gztm-foot .gztm-one p, .gz-dialog .gztm-foot > strong { margin: 12px 0 0; font: 700 12.5px/1.3 'GZ Serif', 'Noto Serif SC', serif; white-space: nowrap; }
.gz-dialog .gztm-foot .gztm-one p b { display: block; font-size: 13px; }
.gz-dialog .gztm-foot > strong { text-align: right; color: var(--gz-ink-mute, #6f675b); } .gz-dialog .gztm-foot > strong.is-us { color: var(--tm); }
.gz-dialog .gztm-foot > strong b { display: block; font-size: 21px; line-height: 1.05; }
.gz-dialog .gztm-foot .neg { color: var(--gz-seal, #b4392c); } .gz-dialog .gztm-foot .pos { color: var(--gz-good, #3d7d4f); }
.gz-dialog .gztm-foot .gz-fin-pig { width: 34px; left: 50%; margin-left: -17px; }
.gz-dialog .gztm-road { position: relative; z-index: 1; display: flex; margin: 8px 0 0; padding-top: 11px; border-top: 1px dashed rgba(29, 27, 24, .2); }
.gz-dialog .gztm-road > span { position: relative; flex: 1; min-width: 0; text-align: center; font: 700 13px/1.2 'GZ Serif', 'Noto Serif SC', serif; color: var(--gz-ink-mute, #6f675b); white-space: nowrap; }
.gz-dialog .gztm-road > span + span::before { content: ''; position: absolute; right: calc(50% + 14px); width: calc(100% - 28px); top: 10px; border-top: 1.500px dashed rgba(29, 27, 24, .22); }
.gz-dialog .gztm-road > span i { display: grid; place-items: center; box-sizing: border-box; width: 21px; height: 21px; margin: 0 auto 3px; border-radius: 50%; border: 1.500px solid #b9ae9c; background: #fffdf8; font: 700 11.500px/1 'GZ Num', 'GZ Serif', serif; }
.gz-dialog .gztm-road > span i.up { border-color: var(--tm); background: var(--tm); color: #fffdf8; }
.gz-dialog .gztm-road.is-many > span { font-size: 10px; } .gz-dialog .gztm-road.is-many > span + span::before { right: calc(50% + 12px); width: calc(100% - 24px); }
.gz-dialog .gztm-road .neg { color: var(--gz-seal, #b4392c); } .gz-dialog .gztm-road .pos { color: var(--gz-good, #3d7d4f); }
@media (max-width: 374px) {   /* 小屏：输的那队总分换到下面一行；六局以上只留圈，数放不下 */
  .gz-dialog .gztm-foot { flex-wrap: wrap; justify-content: space-evenly; row-gap: 0; }
  .gz-dialog .gztm-foot > strong { flex: 0 0 100%; display: flex; justify-content: center; align-items: baseline; gap: 8px; margin-top: 4px; font-size: 13.500px; }
  .gz-dialog .gztm-foot .gztm-one { gap: 6px; } .gz-dialog .gztm-foot .gztm-av { width: 34px; height: 34px; margin-left: 0; } .gz-dialog .gztm-foot .gz-fin-pig { width: 29px; margin-left: -14.500px; }
  .gz-dialog .gztm-road { margin-top: 5px; padding-top: 8px; } .gz-dialog .gztm-road.is-many > span b { display: none; }
}
.gz-dialog .gztm-tie .gztm-duo { gap: 9px; } .gz-dialog .gztm-tie .gztm-top .gztm-av { width: 60px; height: 60px; } .gz-dialog .gztm-tie .gztm-one:nth-child(3) { margin-left: 16px; }
.gz-dialog .gztm-tie .gztm-hill > div { gap: 0; } .gz-dialog .gztm-tie .gztm-hill p { width: 144px; } .gz-dialog .gztm-tie .gztm-hill p b { font-size: 27px; line-height: 1.15; color: #5b4218; } .gz-dialog .gztm-fin.gztm-tie { padding-bottom: 46px; } .gz-dialog .gztm-tie .gzp-blk.gztm-hill { height: 92px !important; }
@media (max-width: 374px) { .gz-dialog .gztm-tie .gztm-top .gztm-av { width: 50px; height: 50px; } .gz-dialog .gztm-tie .gztm-hill p { width: 122px; } }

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
  function cardArt(team, sheepSvg) {
    const F = (root.GongzhuPig || {}).flat;
    if (!F || !F.sit) return null;
    const SKIN = '#f7b9c4', LINE = '#c47a8b', PIGF = '#a9566b', SHPF = '#4b3a34', WHITE = '#fffdf8', INK = '#1d1b18', RED = '#b4392c', WOOD = '#6f3f22', WOOD_L = '#a8713f';
    const g = (t, h) => '<g transform="' + t + '">' + h + '</g>', n1 = (n) => +n.toFixed(1);
    const p = (d, fill) => '<path d="' + d + '" fill="' + fill + '"/>';
    const ln = (d, w, c) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
    const id = 'gztmd' + (++seq);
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
  const later = () => { if (!raf) raf = requestAnimationFrame(paint); };
  // B：{ app, seats, bar（左上那一格）, match(), scores() }
  function table(B) {
    const m = B.match(), on = !!(m && m.team);
    B.app.classList.toggle('gztm-on', on);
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
  const av = (B, s, us) => '<span class="gztm-av" data-seat="' + s + '"><i>' + B.face(s) + '</i>' + (us ? scarf() : '') + '</span>';
  const far = (lead) => Math.tanh(lead / 420);   // −1 … 1：我们领先 = 猪往右（对方那边）走
  const at = (k, v) => 'calc(50% + (50% - var(--' + v + ')) * ' + k.toFixed(3) + ')';
  const big = (n) => 'gz-num' + tone(n) + (Math.abs(n) > 999 ? ' is-long' : '');
  function bars(B) {
    const now = sums(B.totals), d = sums(B.last.scores), lead = now[0] - now[1], was = lead - d[0] + d[1];
    const walk = ((root.GongzhuPig || {}).flat || {}).walk;
    return '<div class="gzb gztm-res"><div class="gztm-stage" data-l="' + lead + '" data-l0="' + was + '">' +
      SIDES.map((ss, i) => '<div class="gztm-camp ' + (i ? 'is-them' : 'is-us') + '"><p>' + NAME[i] + '<b class="' + big(now[i]) + '" data-n="' + now[i] + '" data-n0="' + (now[i] - d[i]) + '">' + signed(now[i]) + '</b></p>' + ss.map((s) => av(B, s, !i)).join('') + '</div>').join('') +
      '<div class="gztm-pig" style="left:' + at(far(lead), 'pr') + '"><svg viewBox="-2 -10 160 128">' + (walk ? walk('happy') : '') + '</svg></div>' +
      '<span class="gztm-gap' + tone(lead) + '" style="left:' + at(far(lead), 'gr') + '">' + (lead ? '<i>' + (lead > 0 ? '领先' : '落后') + '</i><b class="gz-num">' + Math.abs(lead) + '</b>' : '打平') + '</span></div>' +
      '<div class="gztm-two">' + SIDES.map((ss, i) => '<section class="gztm-half ' + (i ? 'is-them' : 'is-us') + '"><div class="gztm-hd"><span>本局</span><b class="gz-num' + tone(d[i]) + '">' + signed(d[i]) + '</b></div>' +
        ss.map((s) => '<div class="gzb-row" data-seat="' + s + '"><div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + B.face(s) + '</span></span><span class="gzb-nm"><span class="gzb-nt">' + B.name(s) + '</span></span>' +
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
    const st = d.querySelector('.gztm-stage'), pig = d.querySelector('.gztm-pig'), gap = d.querySelector('.gztm-gap'), a = far(+st.dataset.l0), b = far(+st.dataset.l), go = Math.abs(a - b);
    pig.classList.toggle('is-l', b < a || (b === a && +st.dataset.l < 0));
    Promise.resolve().then(() => fans(d));   // 吃牌是这之后才画上去的，等这一轮排完再量
    if (still()) return;
    const T0 = 420, T = 520 + go * 520;
    if (go > .02) {
      pig.classList.add('is-walk');
      pig.animate([{ left: at(a, 'pr') }, { left: at(b, 'pr') }], { duration: T, delay: T0, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'backwards' }).finished.then(() => pig.classList.remove('is-walk'), () => {});
    }
    gap.animate([{ opacity: 0, transform: 'translate(-50%, 6px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 240, delay: T0 + T - 60, easing: 'ease-out', fill: 'backwards' });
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

  /* ───── 盘终：不排名次。赢的一队在山头上，输的一队在山脚当猪；打平四个人都站上去 ─────
   * B：{ totals, losers, rounds: [[四家本局分]…], face(s), name(s), pig } */
  const FLAG = (c, d) => '<svg class="gztm-flag" viewBox="0 0 60 190" aria-hidden="true"><path d="M4 4V190" stroke="#7a5a3a" stroke-width="4" stroke-linecap="round"/><circle cx="4" cy="4" r="4" fill="#c9a96e"/><g class="fl"><path d="M5 9C20 3 34 17 56 10L50 25 56 41C34 47 20 34 5 40Z" fill="' + c + '" stroke="' + d + '" stroke-width="1.600" stroke-linejoin="round"/><rect x="16" y="17" width="19" height="15" rx="7.500" fill="none" stroke="#fffdf8" stroke-width="2.200"/><ellipse cx="22.300" cy="24.500" rx="1.700" ry="3" fill="#fffdf8"/><ellipse cx="28.700" cy="24.500" rx="1.700" ry="3" fill="#fffdf8"/></g></svg>';
  function road(list) {   // 每局谁多拿、多拿几分：蓝圈 = 我方赢下的那局
    if (list.length < 2) return '';
    return '<div class="gztm-road' + (list.length > 6 ? ' is-many' : '') + '">' + list.map((x, i) => { const [a, b] = sums(x), d = a - b; return '<span><i' + (d > 0 ? ' class="up"' : '') + '>' + (i + 1) + '</i><b class="gz-num' + tone(d) + '">' + signed(d) + '</b></span>'; }).join('') + '</div>';
  }
  function podium(B) {
    const t = sums(B.totals), tie = t[0] === t[1], w = t[0] >= t[1] ? 0 : 1;
    const one = (s) => '<div class="gztm-one' + (s % 2 ? '' : ' is-us') + '" data-seat="' + s + '">' + av(B, s, !(s % 2)) + '</div>';
    const line = (s) => '<p><span class="gz-fin-nt">' + B.name(s) + '</span><b class="gz-num">' + signed(B.totals[s]) + '</b></p>';
    const up = tie ? [0, 2, 1, 3] : SIDES[w];
    return '<div class="gz-fin gz-fin-p gztm-fin' + (tie ? ' gztm-tie' : '') + '"><div class="gzp-podium"><h3 class="gztm-ttl">' + (tie ? '平局' : NAME[w] + '获胜') + '</h3>' +
      '<div class="gzp-pod is-p1 gztm-top" style="--pc:#c9a96e">' + (tie ? '' : FLAG(w ? '#a4552f' : TM, w ? '#7d3f22' : TM_D)) + '<div class="gztm-duo">' + up.map(one).join('') + '</div>' +
      '<div class="gzp-blk gztm-hill"><svg viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true"><path d="M0 112V62C30 26 62 5 120 4H240C298 5 330 26 360 62V112Z" fill="#e9cf98"/><path d="M0 62C30 26 62 5 120 4H240C298 5 330 26 360 62V70C326 34 296 13 240 12H120C64 13 34 34 0 70Z" fill="#c9a96e"/></svg>' +
      (tie ? '<div>' + NAME.map((x) => '<p>' + x + '<b class="gz-num">' + signed(t[0]) + '</b></p>').join('') + '</div>' : '<div>' + up.map(line).join('') + '</div><strong class="gz-num">' + signed(t[w]) + '</strong>') + '</div></div></div>' +
      (tie ? '' : '<div class="gztm-foot">' + SIDES[1 - w].map((s) => '<div class="gztm-one' + (s % 2 ? '' : ' is-us') + '" data-seat="' + s + '"><span class="gz-fin-av gztm-av"><i>' + B.face(s) + '</i>' + (s % 2 ? '' : scarf()) + B.pig + '</span><p><span class="gz-fin-nt">' + B.name(s) + '</span><b class="gz-num' + tone(B.totals[s]) + '">' + signed(B.totals[s]) + '</b></p></div>').join('') +
        '<strong' + (w ? ' class="is-us"' : '') + '>' + NAME[1 - w] + '<b class="gz-num' + tone(t[1 - w]) + '">' + signed(t[1 - w]) + '</b></strong></div>') + road(B.rounds || []) + '</div>';
  }
  // 入场：山头先长出来、赢的人落上去，然后输的一队从两边走进来，最后一局一局地亮胜负
  function finIn(d, podIn) {
    const top = d.querySelector('.gztm-top'), ez = 'cubic-bezier(.3,.8,.4,1)';
    if (top) podIn(top, 120);
    d.querySelectorAll('.gztm-top .gztm-av').forEach((x, i) => x.animate([{ transform: 'translateY(-40px)', opacity: 0 }, { transform: 'translateY(4px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 440, delay: 430 + i * 90, easing: ez, fill: 'backwards' }));
    d.querySelectorAll('.gztm-flag').forEach((x) => x.animate([{ clipPath: 'inset(100% -20px 0 -20px)' }, { clipPath: 'inset(-10px -20px 0 -20px)' }], { duration: 420, delay: 640, easing: ez, fill: 'backwards' }));
    d.querySelectorAll('.gztm-foot > *').forEach((x) => x.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 760, easing: ez, fill: 'backwards' }));
    d.querySelectorAll('.gztm-road > span').forEach((x, i) => x.animate([{ opacity: 0, transform: 'scaleY(.2)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 1000 + i * 90, easing: ez, fill: 'backwards' }));
  }
  const line = (totals) => '<div class="gztm-line">' + sums(totals).map((n, i) => '<span' + (i ? '' : ' class="is-us"') + '>' + NAME[i] + '<b class="gz-num' + tone(n) + '">' + signed(n) + '</b></span>').join('') + '</div>';

  root.GongzhuTeam = {
    KEY, sums, deck, table, bars, stage, podium, finIn, line, cardArt, scarf, dress,
    tier: (t) => AI[t] || AI.normal,
    // 输的那队两个人；打平 = 没有人当猪
    losers: (totals) => { const [a, b] = sums(totals); return a === b ? [] : a < b ? SIDES[0] : SIDES[1]; },
  };
})(window);
