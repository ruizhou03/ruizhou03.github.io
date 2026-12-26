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
.gztm-deck { --mw: min(200px, 50vw, calc((100svh - 400px) / 1.4)); display: none; width: 100vw; max-width: 520px; margin: 0 calc(50% - min(50vw, 260px)); flex-direction: column; align-items: center; gap: 4px; }
.has-deck .gztm-deck { display: flex; }
.gztm-track { position: relative; z-index: 0; width: 100%; box-sizing: border-box; display: flex; align-items: center; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; padding: 12px calc(50% - var(--mw) / 2) 44px; margin-bottom: -22px; }
.gztm-track::-webkit-scrollbar { display: none; }
.gztm-slide { flex: none; width: var(--mw); margin: 0 calc(var(--mw) * -.1); padding: 0; border: 0; background: none; scroll-snap-align: center; cursor: pointer; transform-origin: 50% 85%; -webkit-tap-highlight-color: transparent; }
.gztm-slide:first-child { margin-left: 0; } .gztm-slide:last-child { margin-right: 0; }
.gztm-slide:focus-visible { outline: none; } .gztm-slide:focus-visible .gztm-card { box-shadow: 0 0 0 3px var(--gz-seal, #b4392c), 0 16px 30px rgba(29, 27, 24, .16); }
.gztm-card { display: flex; flex-direction: column; gap: 5%; box-sizing: border-box; width: 100%; aspect-ratio: 1 / 1.4; padding: 5.5%; border-radius: 9% / 6.4%; background: #fffdf8; border: 1.5px solid #1d1b18; box-shadow: 0 16px 30px rgba(29, 27, 24, .16); }
.gztm-card > svg { flex: 1; min-height: 0; width: 100%; display: block; border-radius: 6% / 5.2%; }
.gztm-card > b { flex: none; display: grid; place-items: center; height: 15.5%; border-radius: 9px; background: var(--bd); color: #fffdf8; font: 700 calc(var(--mw) * .125)/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .12em; text-indent: .12em; }
.gztm-dots { display: flex; gap: 7px; margin: 2px 0 6px; }
.gztm-dots i { width: 7px; height: 7px; border-radius: 4px; background: #cfc6b6; transition: width .25s ease, background .25s ease; }
.gztm-dots i.is-on { width: 18px; background: var(--gz-ink, #1d1b18); }
@media (orientation: portrait) { .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: max(84px, calc(50svh - 296px)); } }
@media (orientation: landscape) { .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: max(70px, calc(50svh - 300px)); } }
.gzc.has-deck .gz-cover-title { margin: 0 0 6px; }
.gzc.has-deck .gzwm-ch { width: 92px; height: 92px; }
@media (min-width: 700px) and (min-height: 820px) { .gzc.has-deck .gztm-deck { --mw: 240px; } .gzc.has-deck .gzwm-ch { width: 116px; height: 116px; } .gzh-b .gzc.has-deck .gz-cover-inner { padding-top: calc(50svh - 350px); } }
@media (max-height: 640px) { .gzc.has-deck .gzwm-ch { width: 64px; height: 64px; } .gztm-deck { --mw: min(170px, calc((100svh - 336px) / 1.4)); } }

.gztm-card .gzid-check, .gztm-card .gzad-star { display: none; } .gztm-card * { animation: none !important; }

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
.gztm-sb { display: none; grid-template-columns: auto auto; column-gap: 5px; row-gap: 1px; align-items: baseline; margin-left: 2px; padding: 0; border: 0; background: none; color: inherit; font: 700 12px/1.25 'GZ Serif', 'Noto Serif SC', serif; text-align: left; white-space: nowrap; cursor: pointer; }
.gztm-on .gztm-sb { display: grid; }
.gztm-sb span { white-space: nowrap; color: var(--gz-ink-mute, #6f675b); }
.gztm-sb span.is-us { color: var(--tm); }
.gztm-sb b { text-align: right; font-size: 14px; line-height: 1.1; color: var(--gz-ink-mute, #6f675b); }
.gztm-sb b.neg { color: var(--gz-seal, #b4392c); } .gztm-sb b.pos { color: var(--gz-good, #3d7d4f); }
@media (max-width: 374px) { .gztm-on .gz-round-info { margin-left: -7px; } .gztm-sb { column-gap: 3px; margin-left: -2px; } .gztm-sb b { font-size: 13px; } }
@media (max-width: 349px) {   /* 320 宽的手机：顶栏放不下，只写「我 / 对」、字小一号，免得压到右边的键 */
  html .gztm-on .gz-round-no { font-size: 11px; }
  .gztm-sb b { font-size: 12px; }
  .gztm-sb span { width: 1em; overflow: hidden; }
  .gztm-sb.is-long { column-gap: 1px; } .gztm-sb.is-long b { font-size: 10.500px; }
}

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
@media (prefers-reduced-motion: reduce) { .gztm-flag .fl { animation: none; } }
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

  // 玩法牌上的画（200 × 232）：同一片山坡，一张一只猪抓着牌，一张猪和羊围一条长围巾
  function land(sky, sun, far, near) {
    return '<rect width="200" height="232" fill="' + sky + '"/><circle cx="100" cy="86" r="66" fill="' + sun + '" opacity=".55"/><circle cx="100" cy="86" r="50" fill="' + sun + '"/>' +
      '<path d="M0 150Q46 104 98 140 146 100 200 138V232H0Z" fill="' + far + '"/><path d="M0 190Q100 152 200 190V232H0Z" fill="' + near + '"/>';
  }
  const inner = (h) => (h || '').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>[\s\S]*$/g, '');
  function cardArt(team, sheep) {
    const PG = root.GongzhuPig || {}, flat = PG.flat, S = PG.scene;
    if (!flat || !flat.sit || !S) return '';
    const svg = (h) => '<svg viewBox="0 0 200 232" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + h + '</svg>';
    if (!team) return svg(land('#f8e2d4', '#fbd9ab', '#e9c8b6', '#fffaf0') + '<g transform="translate(-4 38) scale(1.04)">' + inner(S.save()) + '</g>');   // 抱着自己那一手牌
    return svg(land('#dbe7ef', '#f7ecd2', '#bdd1de', '#f8fbfa') + '<ellipse cx="100" cy="212" rx="88" ry="6" fill="#dfe6e6"/>' +
      '<g transform="translate(88 92) scale(1)">' + inner(sheep) + '</g>' +
      '<g transform="translate(-26 62) scale(.86)">' + flat.sit('happy', { arms: '' }) + '</g>' +
      // 一条长围巾绕着两个人，结打在中间
      '<g stroke="' + TM_D + '" stroke-width="2" stroke-linejoin="round"><path d="M22 158C44 174 84 176 104 166 124 178 158 176 178 160L182 173C160 192 126 194 104 181 82 192 42 190 17 172Z" fill="' + TM + '"/><path d="M98 178L112 176 121 206 104 210Z" fill="' + TM + '"/><path d="M92 176L104 179 100 212 84 209Z" fill="' + TM + '"/><rect x="90" y="162" width="25" height="20" rx="8.500" fill="' + TM + '"/></g>' +
      '<path d="M20 166C42 182 78 183 90 174M115 174C130 185 160 183 180 167M103 202L118 199M86 201L101 204" fill="none" stroke="' + TM_L + '" stroke-width="3.600"/>');
  }

  /* ───── 主页面：一叠玩法牌（滑动、吸附、两边缩小歪一点，写法同百变小咪 zm-mdeck） ─────
   * B：{ cover, on（现在是不是组队）, set(是不是组队), notice } */
  const MODES = [['经典', '#b4392c'], ['组队', TM]];
  function deck(B) {
    const main = B.cover.querySelector('.gz-cover-btns[data-cover-step="main"]');
    if (!main || B.cover.querySelector('.gztm-deck')) return;
    const box = document.createElement('div');
    box.className = 'gztm-deck';
    box.innerHTML = '<div class="gztm-track" role="group" aria-label="玩法">' + MODES.map(([t, c], i) => '<button type="button" class="gztm-slide" data-i="' + i + '" aria-label="' + t + '" style="--bd:' + c + '"><span class="gztm-card">' + cardArt(i, B.sheep) + '<b>' + t + '</b></span></button>').join('') + '</div><div class="gztm-dots" aria-hidden="true"><i></i><i></i></div>';
    main.before(box);
    const track = box.firstElementChild, slides = [...track.children], dots = [...box.lastElementChild.children], bg = B.cover.querySelector('.gzme-bg');
    const mid = (el) => el.offsetLeft + el.offsetWidth / 2, idx = () => (B.on() ? 1 : 0);
    const mix = (a, b, p) => 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * p)).join() + ')';
    function draw() {
      const c = track.scrollLeft + track.clientWidth / 2, near = Math.abs(mid(slides[0]) - c) <= Math.abs(mid(slides[1]) - c) ? 0 : 1;
      if (!track.clientWidth) return idx();
      slides.forEach((sl) => {
        const d = (mid(sl) - c) / (sl.offsetWidth || 1), a = Math.min(1, Math.abs(d)), r = Math.max(-1.4, Math.min(1.4, d));
        sl.style.transform = 'translateY(' + (a * 16).toFixed(1) + 'px) rotate(' + (r * 7).toFixed(2) + 'deg) scale(' + (1 - .26 * a).toFixed(3) + ')';
        sl.style.opacity = (1 - .42 * a).toFixed(3);
        sl.style.zIndex = String(10 - Math.round(Math.abs(d) * 2));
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
  let board = null, tb = null, raf = 0;
  function paint() {
    raf = 0;
    const m = tb && tb.match();
    if (!m || !m.team || !board) return;
    const live = m.totals.map((t, s) => {
      const c = m.round ? tb.seats[s].querySelector('.gz-cap-score') : null;
      return t + (c && c.textContent ? +c.dataset.v || 0 : 0);
    });
    sums(live).forEach((n, i) => {
      const b = board.querySelectorAll('b')[i], t = signed(n);
      if (b.textContent !== t) { b.textContent = t; b.className = 'gz-num' + tone(n); }
    });
    board.classList.toggle('is-long', sums(live).some((n) => Math.abs(n) > 999));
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
      board.innerHTML = NAME.map((t, i) => '<span' + (i ? '' : ' class="is-us"') + '>' + t + '</span><b class="gz-num">0</b>').join('');
      board.addEventListener('click', B.scores);
      B.bar.appendChild(board);
      const ob = new MutationObserver(later);
      B.seats.forEach((el) => ob.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-v'] }));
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
