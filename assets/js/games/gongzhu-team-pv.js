/* 拱猪 ·「对家组队」预览（?gzteam=b，2026-12-25 用户：先搭一个基本的框架出来看看；?gzteam=0 关，只管当前标签页）
 *
 * 规则：坐对面的是一队（我 + 对家 对 下家 + 上家），出牌和牌分一概照旧，各算各的分再相加；全红仍要一个人收齐。
 * 终点 = 打满开局单上选的局数，比两队总分。
 *
 * 这份文件只在带开关时加载（见 toolbox/gongzhu/index.html），给 gongzhu.js / gongzhu-cover.js 用：
 *   开局单那一栏、牌桌上的队友记号和两队记分、每局结算页的两组、盘终的两座台子，以及它们的样式。
 * 没加载时那两份文件里的 window.GongzhuTeam 是空的，全都照旧。机器人的配合写在 gongzhu-ai.js 的 teamEasy / teamNormal / teamHard。
 *
 * 预览里不接的：猪币（不收门票、不输不赢）、战绩 / 任务 / 勋章、复盘（它按「我自己多得多少」评，组队不适用）、联机。
 * 存档单独放一份，和平时那一盘互不影响；键名不带 gz. 开头，免得跟着账号同步。 */
(function (root) {
  'use strict';

  const KEY = 'gzteam.match.pv';
  const SIDES = [[0, 2], [1, 3]], NAME = ['我方', '对方'];
  const sums = (a) => SIDES.map(([x, y]) => (a[x] || 0) + (a[y] || 0));
  const AI = { easy: 'teamEasy', normal: 'teamNormal', hard: 'teamHard' };
  const tone = (n) => (n < 0 ? ' neg' : n > 0 ? ' pos' : '');

  const css = document.createElement('style');
  css.textContent = `
:root { --tm: #35657c; --tm-wash: rgba(53, 101, 124, .09); }
/* 开局单 */
.gzc-bot.is-mate { position: relative; }
.gzc-bot.is-mate .gzc-av { box-shadow: 0 0 0 1.5px var(--gz-card, #fffdf8), 0 0 0 4px var(--tm); }
.gzc-bots.has-mate { padding-bottom: 8px; }   /* 选「个人」时也留着这 8px：来回切时单子高矮不变，键不会从手指底下挪走 */
.gztm-tag { position: absolute; left: 50%; bottom: -7px; transform: translateX(-50%); padding: 0 5px; border-radius: 7px; background: var(--tm); color: #fffdf8; font: 700 10px/14px 'GZ Serif', 'Noto Serif SC', serif; letter-spacing: .04em; white-space: nowrap; box-shadow: 0 0 0 1.5px var(--gz-paper, #f3eee3); pointer-events: none; }
.gzc-start.is-team small { display: none; }
/* 牌桌：我和队友头像外一圈同色；轮到谁出牌时仍是原来的红圈 */
.gztm-on :is(.gz-seat-me, .gz-seat-top):not(.is-turn) .gz-avatar { border-color: var(--tm); box-shadow: 0 0 0 1.5px var(--tm); }
.gz-avatar > .gztm-tag { display: none; bottom: -3px; z-index: 3; padding: 0 4px; font-size: 9.5px; line-height: 12px; }
.gztm-on .gz-avatar > .gztm-tag { display: block; }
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
}
/* 每局结算：两组，每组一根两队累计条，下面是组里两个人 */
.gzb.gztm-res { gap: 10px; }
.gztm-side { padding: 10px 10px 6px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--gz-ink-faint, rgba(29, 27, 24, .16)); }
.gztm-side.is-us { background: var(--tm-wash); box-shadow: inset 0 0 0 1px rgba(53, 101, 124, .34); }
.gztm-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 7px; }
.gztm-k { font-size: 16px; letter-spacing: .04em; }
.gztm-side.is-us .gztm-k { color: var(--tm); }
.gztm-head .gzb-d { font-size: 20px; }
.gztm-side .gzb-row { padding: 5px 0; }
.gztm-side .gzb-row + .gzb-row { border-top: 1px dashed var(--gz-ink-faint, rgba(29, 27, 24, .16)); border-radius: 0; }
.gztm-side .gzb-bar { margin-bottom: 5px; }
.gztm-side .gzb-av { width: 26px; height: 26px; }
.gztm-side .gzb-nm { font-size: 14px; }
.gztm-side .gzb-row .gzb-d { font-size: 15px; }
/* 盘终：两座台子，各站两个人（选择器多写一层：线上样式表排在这份后面，一样重就会被领奖台原来的大头像盖回去） */
.gztm-fin .gzp-podium { gap: 10px !important; }
.gztm-fin .gzp-pod { max-width: 190px !important; flex: 1 1 0 !important; }
.gztm-duo { align-self: stretch; display: flex; justify-content: center; gap: 2px; }
.gztm-one { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.gztm-fin .gzp-pod .gztm-one .gz-fin-av { width: 50px; height: 50px; }
.gztm-fin .gzp-pod .gztm-one.is-me .gz-fin-av { box-shadow: 0 0 0 3px var(--pc), 0 0 0 5.5px var(--tm); }
.gztm-fin .gzp-pod .gztm-one .gz-fin-nm { max-width: 100%; margin-inline: 0; font-size: 12.5px; }
.gztm-fin .gzp-pod .gztm-one .gz-fin-tot { font-size: 14px; }
.gztm-fin .gzp-blk { justify-content: flex-start; gap: 8px; }
.gztm-blk-k { font-size: 15px; letter-spacing: .08em; color: #fffdf8; }
.gztm-blk-n { font-size: 25px; line-height: 1; color: #fffdf8; }
/* 「分数」弹窗顶上的两队合计 */
.gztm-line { display: flex; margin: 0 0 12px; border-radius: 12px; overflow: hidden; box-shadow: inset 0 0 0 1px var(--gz-ink-faint, rgba(29, 27, 24, .16)); }
.gztm-line > span { flex: 1; display: flex; align-items: baseline; justify-content: center; gap: 8px; padding: 8px 4px; font-size: 14px; }
.gztm-line > span.is-us { background: var(--tm-wash); color: var(--tm); }
.gztm-line b { font-size: 19px; color: var(--gz-ink-mute, #6f675b); } .gztm-line b.neg { color: var(--gz-seal, #b4392c); } .gztm-line b.pos { color: var(--gz-good, #3d7d4f); }
`;
  document.head.appendChild(css);

  /* ───── 开局单 ───── */
  // 桌子和四个座位：上下两家实心 = 一队，左右两家空心 = 一队
  const ICON = '<rect x="7.6" y="7.6" width="8.8" height="8.8" rx="2.4"/><circle cx="12" cy="3.6" r="1.7" fill="currentColor"/><circle cx="12" cy="20.4" r="1.7" fill="currentColor"/><circle cx="3.6" cy="12" r="1.7"/><circle cx="20.4" cy="12" r="1.7"/>';
  const seg = (S) => '<div class="gz-seg gzc-seg gztm-seg" role="group" aria-label="组队">' +
    [[0, '个人'], [1, '组队']].map(([v, t]) => '<button type="button" data-team="' + v + '" aria-pressed="' + (!!S.team === !!v) + '">' + t + '</button>').join('') + '</div>';
  const TAG = '<span class="gztm-tag">队友</span>';

  /* ───── 牌桌：队友小签 + 两队记分 ─────
   * 记分跟着桌上显示的数走（累计 + 这一局已经飞到吃牌区的），牌还在飞就先不变；一局打完只看累计 */
  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');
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
    const av = B.seats[2].querySelector('.gz-avatar');
    if (av && !av.querySelector('.gztm-tag')) av.insertAdjacentHTML('beforeend', TAG);
    paint();
  }

  /* ───── 每局结算 ─────
   * B：{ last, totals, S, S0, segs(上一局累计, 现在累计, 本局, 刻度)（gongzhu.js barSegs）, face(s), name(s), zero } */
  function bars(B) {
    const now = sums(B.totals), d = sums(B.last.scores);
    return '<div class="gzb gztm-res" data-s="' + B.S + '" data-s0="' + B.S0 + '">' + SIDES.map((ss, i) =>
      '<section class="gztm-side' + (i ? '' : ' is-us') + '"><div class="gztm-head"><b class="gztm-k">' + NAME[i] + '</b><span class="gzb-d gz-num' + tone(d[i]) + '">' + signed(d[i]) + '</span></div>' +
      '<div class="gzb-bar"><i class="gzb-track"></i>' + B.segs(now[i] - d[i], now[i], d[i], B.S) + '<i class="gzb-zero" style="left:50%"></i><b class="gzb-tot gz-num' + tone(now[i]) + '">' + signed(now[i]) + '</b></div>' +
      ss.map((s) => '<div class="gzb-row" data-seat="' + s + '"><div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + B.face(s) + '</span></span><span class="gzb-nm"><span class="gzb-nt">' + B.name(s) + '</span></span>' +
        '<span class="gz-res-caps gz-caps"></span><span class="gzb-d gz-num' + tone(B.last.scores[s]) + '">' + signed(B.last.scores[s]) + '</span></div></div>').join('') + '</section>').join('') + '</div>';
  }

  /* ───── 盘终：我方永远在左边，赢的那座高；打平一样高。B：{ totals, losers, face(s), name(s), pig } ───── */
  function podium(B) {
    const t = sums(B.totals), top = Math.max(...t);
    return '<div class="gz-fin gz-fin-p gztm-fin"><div class="gzp-podium">' + SIDES.map((ss, i) => {
      const win = t[i] === top;
      return '<div class="gzp-pod is-p' + (win ? 1 : 2) + '" style="--pc:' + (win ? '#c9a96e' : '#a9adb5') + '" data-side="' + i + '"><div class="gztm-duo">' +
        ss.map((s) => '<div class="gztm-one' + (s === 0 ? ' is-me' : '') + '" data-seat="' + s + '"><span class="gz-fin-av"><span class="gz-fin-face">' + B.face(s) + '</span>' + (B.losers.includes(s) ? B.pig : '') + '</span>' +
          '<b class="gz-fin-nm"><span class="gz-fin-nt">' + B.name(s) + '</span></b><span class="gz-fin-tot gz-num' + tone(B.totals[s]) + '">' + signed(B.totals[s]) + '</span></div>').join('') + '</div>' +
        '<span class="gzp-blk"><span class="gztm-blk-k">' + NAME[i] + '</span><b class="gztm-blk-n gz-num">' + signed(t[i]) + '</b></span></div>';
    }).join('') + '</div></div>';
  }
  const line = (totals) => '<div class="gztm-line">' + sums(totals).map((n, i) => '<span' + (i ? '' : ' class="is-us"') + '>' + NAME[i] + '<b class="gz-num' + tone(n) + '">' + signed(n) + '</b></span>').join('') + '</div>';

  root.GongzhuTeam = {
    KEY, ICON, TAG, sums, seg, table, bars, podium, line,
    tier: (t) => AI[t] || AI.normal,
    // 输的那队两个人；打平 = 没有人当猪
    losers: (totals) => { const [a, b] = sums(totals); return a === b ? [] : a < b ? SIDES[0] : SIDES[1]; },
  };
})(window);
