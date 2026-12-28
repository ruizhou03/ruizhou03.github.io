/* 拱猪 · 战绩页 / 勋章页新版（window.GongzhuRec，2026-12-23 用户：战绩要更详细、更精美；勋章页太空旷。流水页不动，照它的样子做）
 * 同日用户看图选定上线（勋章选了「一行三枚」，另一版两列大图已删）；?gzrec=0 回旧（gongzhu-stats-ui.js / 「我的」里的勋章墙）
 *
 * 战绩（右上切 全部 / 单机 / 联机）：
 *   名次环（四种名次各占多少）+ 盘 · 局 · 平均名次 · 前两名（不放平均得分：红桃和猪都是负分，谁平均下来都是负的，看不出好坏） → 最近 20 盘走势（横轴是盘，写日期；按住看那一盘）→ 每局吃到猪 / 羊 / 变压器 / 一分不吃（竖线 = 四家平均 25%，
 *   每局这三张牌各归一家，所以平均就是四分之一）→ 对手（按档位）→ 最好成绩 → 对局（按天，点开看四家得分和吃到的牌）
 * 组队（2026-12-26 用户：接上战绩，看图后上线；?gzts=0 关）：打过组队的人，走势图底下多一个 经典 / 组队，开着哪种玩法就先看哪种。同一套排法，名次换成赢 / 输 / 平，走势是赢了往上、输了往下。
 *   两种玩法各数各的，经典那边一个数都不变（数据见 gongzhu-stats.js「组队」）；没打过组队的人看到的和以前完全一样
 * 勋章：深色陈列台（最高的三枚 + 总数 + 离得最近的下一个）→ 全部 30 枚；点一枚看大图、哪天拿到的、还差多少
 *
 * 数据只读 GongzhuStats（gz.stats.v1）和 GongzhuMedals，不另存东西。勋章哪天拿到的是把战绩从头再数一遍算出来的（dates）。
 * calc / dates / near 是纯函数，tests/gongzhu-rec.test.js 会跑。
 * 超过 500 盘以后更早的盘只剩汇总（见 gongzhu-stats.js 的 fold）：都照样算全（最高得分 / 连续第一记在 fold.top 里）。只有「单机 / 联机」分开看时，局数和每局几率只算还留着明细的盘 */
(function (root) {
  'use strict';
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const NAME = { easy: '入门', normal: '普通', hard: '高手', master: '大师', mix: '混搭', net: '联机' }, ORDER = ['easy', 'normal', 'hard', 'master', 'mix', 'net'];

  /* ───── 数 ───── */
  const topOf = (fold, k) => (fold.top && fold.top[k] ? { [k]: clone(fold.top[k]) } : {});
  function calc(store, mode, S) {
    const all = mode === 'all', want = mode === 'net' ? 'n' : 's';
    const games = all ? store.games.slice() : store.games.filter((g) => g.m === want);
    let a = S.emptyAgg();
    if (store.fold) {
      if (all) a = clone(store.fold);
      else {   // 老盘的汇总只按档位分过：名次能接上，别的（局数、吃牌）接不上，只看还留着明细的盘
        ORDER.filter((k) => (k === 'net') === (mode === 'net') && store.fold.tiers[k]).forEach((k) => {
          const T = store.fold.tiers[k];
          a.tiers[k] = clone(T); a.games += T.n; a.ranked += T.n; a.rankSum += T.rankSum; a.pigs += T.pigs; T.dist.forEach((n, i) => { a.dist[i] += n; });
        });
        a.top = topOf(store.fold, want);
      }
    }
    a = games.reduce(S.step, a);
    const done = games.filter((g) => !g.stop);
    const { hi, win } = (a.top || {})[all ? 'a' : want] || { hi: null, win: 0 };
    const per = (n) => (a.seen ? n / a.seen : null);
    return {
      games: a.games, rounds: a.rounds, ranked: a.ranked, dist: a.dist.slice(),
      avgRank: a.ranked ? a.rankSum / a.ranked : null, top2: a.ranked ? (a.dist[0] + a.dist[1]) / a.ranked : null,
      pig: per(a.eatPig), sheep: per(a.sheep), dbl: per(a.dbl), zero: a.zs ? a.z / a.zs : null,
      tiers: ORDER.filter((k) => a.tiers[k]).map((k) => { const T = a.tiers[k]; return { k, name: NAME[k], n: T.n, avg: T.rankSum / T.n, dist: T.dist.slice() }; }),
      best: { hi, win, safe: a.streak.best, clean: a.clean | 0, ah: a.ah, gs: a.gs },
      trend: done.slice(-20), list: games.slice().reverse(),
    };
  }

  // 组队：同上，名次换成赢 / 平 / 输
  function calcTeam(store, mode, S) {
    const T = store.team || { games: [], fold: null }, all = mode === 'all', net = mode === 'net';
    const games = all ? T.games.slice() : T.games.filter((g) => (g.m === 'n') === net);
    let a = S.emptyT();
    if (T.fold) {
      if (all) a = clone(T.fold);
      else {
        ORDER.filter((k) => (k === 'net') === net && T.fold.tiers[k]).forEach((k) => { const w = T.fold.tiers[k]; a.tiers[k] = w.slice(); w.forEach((n, i) => { a.w[i] += n; a.games += n; }); });
        a.top = topOf(T.fold, net ? 'n' : 's');
      }
    }
    a = games.reduce(S.stepT, a);
    const B = all ? { hi: a.hi, win: a.run.best } : (a.top || {})[net ? 'n' : 's'] || { hi: null, win: 0 };
    const per = (n) => (a.seen ? n / a.seen : null);
    return {
      team: true, games: a.games, rounds: a.rounds, ranked: a.games, w: a.w.slice(), diff: a.rounds ? a.lead / a.rounds : null,
      pig: per(a.eatPig), sheep: per(a.sheep), dbl: per(a.dbl), zero: per(a.z),
      tiers: ORDER.filter((k) => a.tiers[k]).map((k) => { const w = a.tiers[k], n = w[0] + w[1] + w[2]; return { k, name: NAME[k], n, w: w.slice(), win: w[0] / n }; }),
      best: { hi: B.hi, run: B.win, back: a.back, clean: a.clean, ah: a.ah, gs: a.gs },
      trend: games.slice(-20), list: games.slice().reverse(),
    };
  }

  // 每枚勋章哪天拿到的：{ 系列: [铜, 银, 金 的时间] }，没拿到 / 说不准是 0
  function dates(store, S, M) {
    const a = store.fold ? clone(store.fold) : S.emptyAgg(), out = {}, had = {};
    const TT = S.teamView !== false && store.team, t = TT ? (TT.fold ? clone(TT.fold) : S.emptyT()) : null, tl = TT ? TT.games : [];
    const now = () => M.state({ team: t, games: a.games, dist: a.dist, streakBest: a.streak.best, counts: { clean: a.clean | 0, ah: a.ah, gs: a.gs, sheep: a.sheep },
      tiers: Object.keys(a.tiers).map((key) => ({ key, dist: a.tiers[key].dist })), badges: Object.keys(a.badges).map((id) => ({ id, got: a.badges[id] })) });
    const B = { games: ['first', 0], top: ['top', 0], hard: ['hard', 0], clean: ['clean', 0], safe: ['five', 0], heart: ['ah', 0] };
    now().forEach((x) => { out[x.sid] = [0, 0, 0]; had[x.sid] = x.tier; const b = B[x.sid]; if (b && x.tier && a.badges[b[0]]) out[x.sid][b[1]] = a.badges[b[0]]; });
    // 两种玩法按打完的先后一起走一遍；没打过组队时次序和原来一样
    let ti = 0;
    const one = (g, team) => {
      if (team) S.stepT(t, g); else S.step(a, g);
      now().forEach((x) => { for (let t = had[x.sid]; t < x.tier; t++) out[x.sid][t] = g.t; had[x.sid] = Math.max(had[x.sid], x.tier); });
    };
    store.games.forEach((g) => { while (ti < tl.length && tl[ti].t < g.t) one(tl[ti++], true); one(g); });
    while (ti < tl.length) one(tl[ti++], true);
    return out;
  }
  // 下一枚：离得最近的那个（进度一样时挑档低的）
  const near = (ss) => ss.filter((x) => x.tier < 3).sort((a, b) => b.k - a.k || a.tier - b.tier)[0] || null;

  const lib = { calc, calcTeam, dates, near };
  if (typeof module !== 'undefined' && module.exports) { module.exports = lib; return; }

  /* ───── 公共 ───── */
  const S = () => root.GongzhuStats, M = () => root.GongzhuMedals, ART = () => (S().art ? S().art() : {}), AV = () => root.GongzhuAvatars;
  const COIN = () => ((root.GongzhuMePv && root.GongzhuMePv.api) || {}).COIN || '';
  const DAY = 864e5, dayAt = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / DAY);
  const md = (t) => { const d = new Date(t); return isOld(t) ? d.getFullYear() + '/' + (d.getMonth() + 1) : (d.getMonth() + 1) + '/' + d.getDate(); };
  // 快一年以前的日子带上年份（同 gongzhu-ledger.js）；bare = 只要月日
  const isOld = (t) => dayAt(Date.now()) - dayAt(t) > 300;
  const mdL = (t, bare) => { const d = new Date(t); return (!bare && isOld(t) ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日'; };
  const hm = (t) => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sgn = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)), cls = (n) => (n > 0 ? 'up' : n < 0 ? 'dn' : 'ze');
  const WIN = ['赢', '平', '输'], WC = ['#2f5d8a', '#b3a893', '#c7772e'];   // 我方蓝、对方橙，和牌桌、结算页一样
  const upOf = (g) => (g.w == null ? 2.5 - g.rank : g.w), dotOf = (g) => (g.w == null ? RC[g.rank - 1] : WC[1 - g.w]);   // 山脊上这一盘往上还是往下、点的颜色
  const flagIc = (i) => '<span class="gzrc-rk is-fl' + (i === 1 ? ' is-even' : '') + '">' + root.GongzhuTeam.flag(i === 2 ? 1 : 0).replace('class="gztm-flag" viewBox="0 0 74 128"', 'viewBox="-2 -2 76 84"') + '</span>';
  const RANK = ['第一名', '第二名', '第三名', '第四名'], RC = ['#d3a33c', '#2f4a6d', '#aaa08f', '#b4392c'];
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const still = () => document.hidden || /[?&]still=1/.test(location.search) || reduce();
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const FOLD = '<svg class="fd" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.3 2.5L7.8 6l-3.5 3.5"/></svg>';
  // 名次小奖牌：前三名绶带奖牌（写着名次），第四名是猪
  function rankIc(i) {
    if (i === 3) return '<span class="gzrc-rk is-pig">' + (ART().pig || '') + '</span>';
    return '<span class="gzrc-rk">' + root.GZIC.rank(i) + '</span>';
  }
  const card = (c) => '<span class="gzrc-cd">' + (root.GZ_CARD ? root.GZ_CARD(c) : '') + '</span>';

  // 整页外壳：和流水同一套（.gzmp），从右边滑进来
  let page = null, keyH = null;
  function shell(title, extra, cl) {
    if (page) page.remove();
    page = document.createElement('section');
    page.className = 'gzmp is-b is-pol gzrc ' + cl + ((cl === 'gzrc-s' ? root.GongzhuRidge : ONE_M()) ? ' is-one' : '');
    page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', title);
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>' + title + '</h2>' + (extra || '') + '</div><div class="gzmp-body"><div class="gzmp-in"></div></div>';
    document.body.appendChild(page);
    keyH = (e) => { if (e.key !== 'Escape') return; const m = page && page.querySelector('.gzmp-mask'); if (m) m.remove(); else close(); };
    document.addEventListener('keydown', keyH);
    if (still()) { page.style.transition = 'none'; page.classList.add('is-on'); }
    else requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on')));
    page.querySelector('[data-x]').addEventListener('click', close);
    return page.querySelector('.gzmp-in');
  }
  function close() {
    if (!page) return;
    const p = page; page = null;
    document.removeEventListener('keydown', keyH);
    p.classList.remove('is-on');
    setTimeout(() => p.remove(), 340);
  }

  /* ───── 战绩 ───── */
  function donut(dist, n) {
    const R = 52, L = 2 * Math.PI * R, gap = dist.filter(Boolean).length > 1 ? 3.2 : 0;
    let at = 0, s = '';
    dist.forEach((x, i) => {
      if (!x) return;
      const len = x / n * L;
      s += '<circle cx="66" cy="66" r="' + R + '" fill="none" stroke="' + RC[i] + '" stroke-width="17" stroke-dasharray="' + Math.max(1, len - gap).toFixed(2) + ' ' + L.toFixed(2) + '" stroke-dashoffset="' + (-at - gap / 2).toFixed(2) + '" transform="rotate(-90 66 66)"/>';
      at += len;
    });
    return '<div class="gzrc-dn"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="' + R + '" fill="none" stroke="#ebe5d8" stroke-width="17"/>' + s + '</svg><div><b>' + Math.round(dist[0] / n * 100) + '<small>%</small></b><span>拿第一</span></div></div>';
  }
  const stack = (dist) => '<i class="gzrc-st">' + dist.map((x, i) => (x ? '<u style="flex:' + x + ';background:' + RC[i] + '"></u>' : '')).join('') + '</i>';
  const fix1 = (x) => (x == null ? '—' : x.toFixed(1));

  // 一段的外壳：卡片；整页一体时没有框，标题夹在细线中间
  const sec = (cl, title, note, body) => (root.GongzhuRidge ? '<div class="' + cl + '">' + root.GongzhuRidge.h2(title) + body + '</div>' : '<div class="gzmp-card ' + cl + '"><div class="gzmp-h">' + title + note + '</div>' + body + '</div>');
  // 一排并着的大数：打了上万局，最宽的那个一格放不下，整排一起小一点（2026-12-26 刁钻测试第二十轮：以前压到隔壁格）。平时不动，字号照样式表
  function bigFs(list, cols) {
    const em = Math.max(...list.map((v) => [...String(v).replace(/<[^>]*>/g, '')].reduce((a, c) => a + (/[,.]/.test(c) ? 0.3 : 0.62), 0)));
    return em > 2.7 ? ' class="is-big" style="--em:' + em.toFixed(2) + ';--co:' + cols + '"' : '';
  }
  function numsHtml(d) {
    const nums = d.team ? [[fmt(d.games), '盘'], [fmt(d.rounds), '局'], [d.diff == null ? '—' : sgn(d.diff), '每局分差']] : [[fmt(d.games), '盘'], [fmt(d.rounds), '局'], [fix1(d.avgRank), '平均名次'], [d.top2 == null ? '—' : Math.round(d.top2 * 100) + '<i>%</i>', '前两名']];
    return '<div class="gzrc-nums' + (d.team ? ' is-3' : '') + '">' + nums.map(([v, k]) => '<span><b' + bigFs(nums.map((x) => x[0]), nums.length) + '>' + v + '</b><small>' + k + '</small></span>').join('') + '</div>';
  }
  function heroHtml(d) {
    const n = d.ranked;
    return '<div class="gzmp-card gzrc-hero">' + (n ? '<div class="gzrc-top">' + donut(d.dist, n) + '<ul>' + d.dist.map((x, i) =>
      '<li>' + rankIc(i) + '<span>' + RANK[i] + '</span><b>' + fmt(x) + '</b><small>' + Math.round(x / n * 100) + '%</small></li>').join('') + '</ul></div>' : '') + numsHtml(d) + '</div>';
  }

  // 走势：横轴是一盘一盘，底下写日期（同一天只写一次）；纵轴第一到第四
  const placeOf = (g) => (g.w != null ? NAME[g.k] + (g.k === 'net' ? '' : '场') : NAME[S().tierKey(g)] + (/^(net|mix)$/.test(S().tierKey(g)) ? '' : '场'));
  function trendSvg(l, W, H) {
    const gl = 48, pr = 12, pt = 12, pb = 24, n = l.length, X = (i) => (n === 1 ? (gl + W - pr) / 2 : gl + 8 + i * (W - gl - pr - 8) / (n - 1)), Y = (r) => pt + (r - 1) * (H - pt - pb) / 3;
    const P = l.map((g, i) => [X(i), Y(g.rank)]), f = (x) => x.toFixed(1), r = n > 14 ? 5.2 : 6.5;
    let last = -99, xl = '';
    const days = l.map((g) => dayAt(g.t)), today = dayAt(Date.now());
    const lab = (i) => (days[i] === today ? '今天' : md(l[i].t));
    const end = days.indexOf(days[n - 1]), endX = X(end);   // 最近那天的字一定要写
    days.forEach((d, i) => {
      if (i && d === days[i - 1]) return;
      const x = X(i);
      if (i !== end && (x - last < 44 || endX - x < 44)) return;
      last = x; xl += '<text class="xl" x="' + f(x) + '" y="' + (H - 5) + '" text-anchor="' + (x > W - 24 ? 'end' : 'middle') + '"' + (x > W - 24 ? ' dx="8"' : '') + '>' + lab(i) + '</text>';
    });
    return { P, svg: '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      [1, 2, 3, 4].map((k) => '<path class="gd" d="M' + gl + ' ' + f(Y(k)) + 'H' + W + '"/><text class="yl" x="' + (gl - 9) + '" y="' + f(Y(k) + 4) + '">第' + '一二三四'[k - 1] + '</text>').join('') + xl +
      '<path class="cx" d=""/><path class="ln" d="M' + P.map((p) => f(p[0]) + ' ' + f(p[1])).join('L') + '"/>' +
      P.map((p, i) => '<circle class="pt" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + r + '" fill="' + RC[l[i].rank - 1] + '"/>').join('') + '</svg>' };
  }
  function trendCard(d) {
    const l = d.trend, avg = l.reduce((a, g) => a + g.rank, 0) / l.length;
    return '<div class="gzmp-card gzrc-tr"><div class="gzmp-h">最近 ' + l.length + ' 盘</div><div class="gzlg-sub" aria-live="polite"><span></span><b></b></div><div class="gzlg-ch" data-tr tabindex="0" role="img" aria-label="最近 ' + l.length + ' 盘名次，平均 ' + fix1(avg) + '"></div></div>';
  }
  // 整页一体（gongzhu-ridge-pv.js）：山脊 = 最近 20 盘一路走来，拿第一 / 第二往上走、第三 / 第四往下走（每盘走 2.5 − 名次），点的颜色 = 名次；我的头像立在最近一盘。
  // 不照名次直接画（第一在顶、第四在底）：二十盘来回跳，画出来是一排锯齿，不像山
  function trendX(l) {
    const n = l.length, at = (i) => (n < 2 ? 0.5 : i / (n - 1)), days = l.map((g) => dayAt(g.t)), today = dayAt(Date.now()), out = [];
    days.forEach((d, i) => { if (!i || d !== days[i - 1]) out.push({ x: at(i), label: d === today ? '今天' : md(l[i].t) }); });
    return out;
  }
  function ridge(box, l) {
    const n = l.length;
    if (!n) return root.GongzhuRidge.draw(box, { pts: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i / 7, Math.sin(i / 7 * 1.5) + 0.05 * Math.sin(i * 1.7)]), lo: -0.15, hi: 1, lines: [], xt: [], at: 0, dot: (i) => (i ? '#e6d9c4' : ''), who: '<i>' + myFace() + '</i>' });   // 还没打过：头像站在山脚，前面是一条还没走的路
    let v = 0;
    const V = l.map((g) => (v += upOf(g))), hi = Math.max.apply(null, V), lo = Math.min.apply(null, V), k = Math.max(0, 9 - (hi - lo)) / 2;   // 起伏不大时别硬拉满，免得一盘就是一座悬崖
    return root.GongzhuRidge.draw(box, { pts: V.map((y, i) => [n < 2 ? 0.5 : i / (n - 1), y]), lo: lo - k * 0.4, hi: hi + k * 1.6, lines: [], xt: trendX(l), tall: 65, tw: 236, dot: (i) => dotOf(l[i]), who: '<i>' + myFace() + '</i>' });
  }
  const myFace = () => { let id = ''; try { id = JSON.parse(localStorage.getItem('gz.profile.v1')).avatar; } catch (_) { /* 没存过 */ } const A = AV(); return A ? A.svg(id) || A.svg('guest') || '' : ''; };
  // 左上角的百分数和底下那行小字、那道山脊说的是同一批盘（最近 20 盘）；一直以来的占比在「名次」「输赢」里。
  // 2026-12-27：以前大字算的是全部，打过二十盘以后上面写「赢了 43%」、紧挨着写「最近 20 盘 · 赢 8 输 12」，对不上
  const rate = (l, ok, all) => Math.round((l.length ? l.filter(ok).length / l.length : all) * 100);
  const oneTop = (d) => root.GongzhuRidge.scene('rec', '<p class="gzrc-big">' + (d.ranked ? '拿第一<b>' + rate(d.trend, (g) => g.rank === 1, d.dist[0] / d.ranked) + '</b><small>%</small>' : '<b>' + d.games + '</b>盘') + '</p><div class="gzlg-sub" aria-live="polite"><span>' + (d.ranked ? '' : '打完一盘，这里就有了') + '</span><b></b></div>',
    'data-tr tabindex="0" role="img" aria-label="最近 ' + d.trend.length + ' 盘名次"');
  // 组队：左上角赢了百分之几，下面赢 / 输 / 平各几盘
  const teamTop = (d) => root.GongzhuRidge.scene('rec', '<p class="gzrc-big">赢了<b>' + rate(d.trend, (g) => g.w === 1, d.w[0] / Math.max(1, d.games)) + '</b><small>%</small></p><div class="gzlg-sub" aria-live="polite"><span></span><b></b></div>',
    'data-tr tabindex="0" role="img" aria-label="最近 ' + d.trend.length + ' 盘输赢"');
  const stackW = (w) => '<i class="gzrc-st">' + [0, 1, 2].map((i) => (w[i] ? '<u style="flex:' + w[i] + ';background:' + WC[i] + '"></u>' : '')).join('') + '</i>';
  function winLose(d) {
    const l = d.w[1] ? [0, 1, 2] : [0, 2];
    return root.GongzhuRidge.h2('输赢') + '<div class="gzon-pd is-wl" style="--n:' + l.length + '">' + l.map((i) => '<div' + (d.w[i] ? '' : ' class="off"') + '>' + flagIc(i) + '<b' + bigFs(l.map((k) => fmt(d.w[k])), l.length) + '>' + fmt(d.w[i]) + '</b><small>' + WIN[i] + ' ' + Math.round(d.w[i] / Math.max(1, d.games) * 100) + '%</small></div>').join('') + '</div>' + stackW(d.w);
  }
  // 名次：四块奖牌各拿了几次，底下一条是各占多少
  function podium(d) {
    const n = d.ranked;
    return root.GongzhuRidge.h2('名次') + '<div class="gzon-pd">' + d.dist.map((x, i) => '<div' + (x ? '' : ' class="off"') + '>' + rankIc(i) + '<b' + bigFs(d.dist.map(fmt), 4) + '>' + fmt(x) + '</b><small>' + RANK[i] + (n ? ' ' + Math.round(x / n * 100) + '%' : '') + '</small></div>').join('') + '</div>' + stack(d.dist);
  }
  function bindTrend(box, l) {
    const card = box.closest('.gzrc-tr, .gzdy'), sub = card.querySelector('.gzlg-sub'), avg = l.reduce((a, g) => a + g.rank, 0) / l.length, team = l.length && l[0].w != null, wn = (x) => l.filter((g) => g.w === x).length;
    let P = [], at = -1, geo = null;
    const RG = root.GongzhuRidge, big = card.querySelector('.gzrc-big'), top = big && big.innerHTML;
    const mark = (i) => {
      at = i; box.classList.toggle('is-at', i >= 0);
      box.querySelectorAll('.pt').forEach((c, k) => c.classList.toggle('on', k === i));
      const g = l[i], b = sub.lastChild;
      if (big && team) {   // 组队：左上角换成那一盘赢了 / 输了几分
        const x = g ? S().lead(g.tot) : 0;
        big.innerHTML = g ? (x ? WIN[1 - g.w] + '<b>' + fmt(Math.abs(x)) + '</b>分' : '打平') : top; geo.put(g ? P[i] : null);
        sub.firstChild.textContent = g ? (dayAt(g.t) === dayAt(Date.now()) ? '今天' : mdL(g.t)) + ' ' + hm(g.t) + ' · ' + placeOf(g) + ' · ' + g.n + ' 局' : '最近 ' + l.length + ' 盘 · 赢 ' + wn(1) + ' 输 ' + wn(-1) + (wn(0) ? ' 平 ' + wn(0) : '');
        return;
      }
      if (big) {   // 整页一体：左上角换成那一盘的名次，头像站过去
        big.innerHTML = g ? '第<b>' + g.rank + '</b>名' : top; geo.put(g ? P[i] : null);
        sub.firstChild.textContent = g ? (dayAt(g.t) === dayAt(Date.now()) ? '今天' : mdL(g.t)) + ' ' + hm(g.t) + ' · ' + placeOf(g) : '最近 ' + l.length + ' 盘 · 平均名次 ' + fix1(avg);
        b.textContent = g ? sgn(g.tot[0]) : ''; b.className = g ? cls(g.tot[0]) : '';
        return;
      }
      sub.firstChild.textContent = g ? (dayAt(g.t) === dayAt(Date.now()) ? '今天' : mdL(g.t)) + ' ' + hm(g.t) + ' · ' + placeOf(g) + ' · ' + RANK[g.rank - 1] : '平均名次 ' + fix1(avg);
      b.textContent = g ? sgn(g.tot[0]) : ''; b.className = g ? cls(g.tot[0]) : '';
      if (g) box.querySelector('.cx').setAttribute('d', 'M' + P[i][0].toFixed(1) + ' 4V' + (box.clientHeight - 22));
    };
    const paint = () => { if (!box.clientWidth) return; if (RG) { geo = ridge(box, l); P = geo.P; if (l.length) mark(-1); return; } const o = trendSvg(l, Math.round(box.clientWidth), Math.round(box.clientHeight)); P = o.P; box.innerHTML = o.svg; mark(-1); };
    paint();
    if (!l.length) return null;
    if (root.ResizeObserver) { let w = box.clientWidth + '/' + box.clientHeight; const ro = new root.ResizeObserver(() => { if (!box.isConnected) { ro.disconnect(); return; } const z = box.clientWidth + '/' + box.clientHeight; if (z !== w) { w = z; paint(); } }); ro.observe(box); }
    const go = (e) => { const x = e.clientX - box.getBoundingClientRect().left; let k = 0; P.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(P[k][0] - x)) k = i; }); mark(k); };
    box.addEventListener('pointerdown', go);
    box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) go(e); });
    ['pointerleave', 'pointercancel', 'blur'].forEach((n) => box.addEventListener(n, () => mark(-1)));
    box.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') mark(-1); });
    box.addEventListener('keydown', (e) => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); mark(at < 0 ? l.length - 1 : Math.max(0, Math.min(l.length - 1, at + (e.key === 'ArrowLeft' ? -1 : 1)))); });
    return geo && geo.walk;
  }

  // 每局：三张特别的牌各归一家，四家平均就是四分之一（竖线）；猪少是好事、羊多是好事，好的绿、不好的红；变压器不分好坏
  function eatCard(d) {
    const R = root.GongzhuRules, max = Math.max(0.4, d.pig, d.sheep, d.dbl, d.zero || 0);
    const row = (ic, name, v, tone, avg) => '<div class="gzrc-bar">' + ic + '<span>' + name + '</span><i><u class="' + tone + '" style="width:' + (v / max * 100).toFixed(1) + '%"></u>' + (avg ? '<em style="left:' + (25 / max).toFixed(1) + '%">' + (avg === 1 && root.GongzhuRidge ? '<i>四家平均</i>' : '') + '</em>' : '') + '</i><b>' + Math.round(v * 100) + '<small>%</small></b></div>';
    const tone = (v, up) => (Math.abs(v - 0.25) < 0.02 ? '' : v > 0.25 === up ? 'up' : 'dn');   // 差不到两个点就当持平
    return sec('gzrc-eat', '每局', '<small class="lg"><i></i>四家平均</small>', row(card(R.PIG), '吃到猪', d.pig, tone(d.pig, false), 1) + row(card(R.SHEEP), '吃到羊', d.sheep, tone(d.sheep, true), true) + row(card(R.DOUBLER), '变压器', d.dbl, '', true) +
      (d.zero == null ? '' : row(card(R.HEART_ACE).replace('gzrc-cd', 'gzrc-cd is-no'), '一分不吃', d.zero, '', false)));
  }

  const faceOf = (k) => {
    const A = AV(), F = (t, i) => ((A.BOT_TIERS[t] || {}).faces || [])[i || 0], im = (h) => '<i>' + (h ? h.svg : '') + '</i>';
    if (!A) return '';
    const l = k === 'net' ? [A.HUMAN[1], A.HUMAN[4]] : k === 'mix' ? [F('easy'), F('hard')] : [F(k)];
    return '<span class="gzrc-fc' + (l.length > 1 ? ' is-2' : '') + '">' + l.map(im).join('') + '</span>';
  };
  const tierTeam = (d) => sec('gzrc-op', '对手', '', d.tiers.map((T) =>
    '<div class="gzrc-t">' + faceOf(T.k) + '<span>' + T.name + '<small>' + T.n + ' 盘</small></span>' + stackW(T.w) + '<b>' + Math.round(T.win * 100) + '<small>%</small></b></div>').join(''));
  const tierCard = (d) => d.team ? tierTeam(d) : sec('gzrc-op', '对手', '<small>平均名次</small>', d.tiers.map((T) =>
    '<div class="gzrc-t">' + faceOf(T.k) + '<span>' + T.name + '<small>' + T.n + ' 盘</small></span>' + stack(T.dist) + '<b>' + fix1(T.avg) + '</b></div>').join(''));

  function bestCard(d) {
    const A = ART(), G = root.GZIC, b = d.best, svg = (p) => '<svg viewBox="0 0 48 48" aria-hidden="true">' + p + '</svg>';
    const it = (ic, v, k, off) => '<div' + (off ? ' class="off"' : '') + '><i>' + ic + '</i><b>' + v + '</b><small>' + k + '</small></div>';
    const cup = svg('<path d="M14 7h20v10c0 9-4.500 14-10 14S14 26 14 17Z" fill="#d3a33c" stroke="#8a6218" stroke-width="2"/><path d="M14 11H7.500c0 6 2.500 9.500 7.500 10.500M34 11h6.500c0 6-2.500 9.500-7.500 10.500" fill="none" stroke="#b98a2c" stroke-width="3" stroke-linecap="round"/><path d="M21.500 31h5v5h-5z" fill="#b98a2c"/><rect x="14.500" y="36" width="19" height="6" rx="2" fill="#8a6218"/><path d="M19 11.500c0 6 .6 9.500 2.500 12.500" fill="none" stroke="#f8e7b0" stroke-width="2.400" stroke-linecap="round"/>');
    const noPig = '<span class="np">' + (A.pig || '') + svg('<path d="M9 9l30 30" stroke="#fffdf8" stroke-width="8" stroke-linecap="round"/><path d="M9 9l30 30" stroke="#b4392c" stroke-width="4" stroke-linecap="round"/>') + '</span>';
    const shield = svg('<path d="M24 5l16 5.500v11C40 32 33.500 39 24 43.500 14.500 39 8 32 8 21.500v-11Z" fill="#3d6b4f" stroke="#234232" stroke-width="2" stroke-linejoin="round"/><path d="M24 9.500l11.500 4v8.200c0 7.600-4.500 12.800-11.500 16.500Z" fill="#fff" opacity=".12"/><path d="M16 23.500l6 6 11-12" fill="none" stroke="#fffdf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>');
    if (d.team) {
      // 翻盘：先在水平线下面（对方领先），后来翻到上面
      const back = svg('<path d="M4 27c4 12 9 14 14 8" fill="none" stroke="#c7772e" stroke-width="5" stroke-linecap="round"/><path d="M18 35C25 27 27 14 38 12" fill="none" stroke="#2f5d8a" stroke-width="5" stroke-linecap="round"/><path d="M31.500 4.500 44 10.500 34.500 20Z" fill="#2f5d8a" stroke="#2f5d8a" stroke-width="2" stroke-linejoin="round"/><path d="M4 24h40" stroke="#1d1b18" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"/>');
      return sec('gzrc-best', '最好成绩', '', '<div class="g">' + it(G.best(), b.hi ? sgn(b.hi.n) : '—', '最多赢', !b.hi) + it(cup, b.run, '连赢', !b.run) + it(back, b.back, '翻盘', !b.back) +
        it(shield, b.clean, '整盘没吃猪', !b.clean) + it(G.heart(), b.ah, '全红', !b.ah) + it(G.crown(), b.gs, '大满贯', !b.gs) + '</div>');
    }
    return sec('gzrc-best', '最好成绩', '', '<div class="g">' +
      it(G.best(), b.hi ? sgn(b.hi.n) : '—', '最高得分', !b.hi) + it(cup, b.win, '连续第一', !b.win) + it(noPig, b.safe, '连续不当猪', !b.safe) +
      it(shield, b.clean, '整盘没吃猪', !b.clean) + it(G.heart(), b.ah, '全红', !b.ah) + it(G.crown(), b.gs, '大满贯', !b.gs) + '</div>');
  }

  const SEAT = ['我', '下家', '对家', '上家'];
  function gameRow(g, open) {
    const R = root.GongzhuRules, on = open.has(g.t), o = [0, 1, 2, 3].sort((a, b) => g.tot[b] - g.tot[a] || a - b);
    const eat = g.seen ? [[R.PIG, g.eatPig], [R.SHEEP, g.sheep], [R.DOUBLER, g.dbl]].filter((x) => x[1]).map(([c, n]) => '<span>' + card(c) + '×' + n + '</span>') : [];
    if (g.ah) eat.push('<span>全红 ×' + g.ah + '</span>');
    if (g.gs) eat.push('<span>大满贯 ×' + g.gs + '</span>');
    if (g.w != null) {
      const x = S().lead(g.tot), sd = (a, b) => (g.tot[a] | 0) + (g.tot[b] | 0), c = (k, v, cl) => '<span' + (cl ? ' class="' + cl + '"' : '') + '><em>' + k + '</em><b class="' + cls(v) + '">' + sgn(v) + '</b></span>';
      return '<li class="g' + (on ? ' open' : '') + '" data-g="' + g.t + '" role="button" tabindex="0" aria-expanded="' + on + '">' + flagIc(1 - g.w) +
        '<span class="nm">' + placeOf(g) + FOLD + '<small>' + hm(g.t) + ' · ' + g.n + ' 局 · ' + WIN[1 - g.w] + '</small></span><span class="am"><b class="' + cls(x) + '">' + sgn(x) + '</b></span>' +
        '<div class="parts"><div><div class="in"><div class="sc is-tm">' + c('我方', sd(0, 2), 'hd us') + c('对方', sd(1, 3), 'hd') + c('我', g.tot[0], 'me') + c(SEAT[1], g.tot[1]) + c(SEAT[2], g.tot[2]) + c(SEAT[3], g.tot[3]) + '</div>' +
        (eat.length ? '<div class="et">' + eat.join('') + '</div>' : '') + '</div></div></div></li>';
    }
    return '<li class="g' + (on ? ' open' : '') + (g.stop ? ' is-stop' : '') + '" data-g="' + g.t + '" role="button" tabindex="0" aria-expanded="' + on + '">' + rankIc(g.rank - 1) +
      '<span class="nm">' + placeOf(g) + FOLD + '<small>' + hm(g.t) + ' · ' + g.n + ' 局 · ' + (g.stop ? '叫停' : RANK[g.rank - 1]) + '</small></span><span class="am"><b class="' + cls(g.tot[0]) + '">' + sgn(g.tot[0]) + '</b></span>' +
      '<div class="parts"><div><div class="in"><div class="sc">' + o.map((s) => '<span' + (s ? '' : ' class="me"') + '><em>' + SEAT[s] + '</em><b class="' + cls(g.tot[s]) + '">' + sgn(g.tot[s]) + '</b></span>').join('') + '</div>' +
      (eat.length ? '<div class="et">' + eat.join('') + '</div>' : '') + '</div></div></div></li>';
  }
  function listHtml(d, show, open) {
    const today = dayAt(Date.now()), cnt = new Map();
    d.list.forEach((g) => { const k = dayAt(g.t); cnt.set(k, (cnt.get(k) || 0) + 1); });
    let h = root.GongzhuRidge ? root.GongzhuRidge.h2('对局') : '<div class="gzmp-h">对局</div>', day = null;
    d.list.slice(0, show).forEach((g) => {
      const k = dayAt(g.t);
      if (k !== day) { if (day != null) h += '</ul>'; day = k; h += '<div class="gzlg-day"><span>' + (k === today ? '今天' : k === today - 1 ? '昨天' : mdL(g.t)) + '<small>周' + '日一二三四五六'[new Date(g.t).getDay()] + '</small></span><small>' + cnt.get(k) + ' 盘</small></div><ul class="gzlg-ul">'; }
      h += gameRow(g, open);
    });
    return h + '</ul>' + (d.list.length > show ? '<button type="button" class="gzmp-lmore" data-more>更多</button>' : '');
  }

  const EMPTY = () => '<div class="gzmp-card gzrc-empty">' + (root.GongzhuPig ? '<svg viewBox="0 0 140 122" aria-hidden="true">' + root.GongzhuPig.head('wink') + '</svg>' : '') + '<span>打完一盘，这里就有了</span></div>';
  function stat() {
    let store;
    try { store = S().data(); } catch (_) { return; }
    const T = S().teamView && root.GongzhuRidge && root.GongzhuTeam ? store.team : null, hasT = !!(T && (T.games.length || T.fold));   // 没打过组队的人：和以前一样，只有经典
    let kind = hasT && ((S().teamSel && S().teamSel()) || !(store.games.length || store.fold)) ? 'team' : 'cls';
    const hasOf = (l) => ({ s: l.some((g) => g.m === 's'), n: l.some((g) => g.m === 'n') });
    const tabsOf = (has) => has.s && has.n ? '<span class="gzmp-tktabs gzlg-rg" role="tablist">' + [['all', '全部'], ['solo', '单机'], ['net', '联机']].map((x) => '<button type="button" role="tab" data-m="' + x[0] + '">' + x[1] + '</button>').join('') + '</span>' : '';
    const kinds = hasT ? '<span class="gzmp-tktabs gzlg-rg" role="tablist">' + [['cls', '经典'], ['team', '组队']].map((x) => '<button type="button" role="tab" data-k="' + x[0] + '">' + x[1] + '</button>').join('') + '</span>' : '';
    let tabs = tabsOf(hasOf(kind === 'team' ? T.games : store.games));
    const box = shell('战绩', root.GongzhuRidge ? '' : tabs, 'gzrc-s'), body = box.parentNode;
    let mode = 'all', show = 10, open = new Set(), d = null, first = true;
    const paint = () => {
      d = (kind === 'team' ? calcTeam : calc)(store, mode, S());
      const mark = () => page.querySelectorAll('[data-m]').forEach((b) => { const on = b.dataset.m === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      const markK = () => page.querySelectorAll('[data-k]').forEach((b) => { const on = b.dataset.k === kind; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      mark();
      if (root.GongzhuRidge) {
        const few = d.list.length < 5;   // 宽屏两栏：还没打过 / 才打几盘时，右边的「对局」是空的或很短，把「最好成绩」挪到右边（2026-12-26 用户：电脑上底下的内容全挤在左半边）；手机一栏，上下次序不变
        box.innerHTML = (d.team ? teamTop : oneTop)(d) + (tabs || kinds ? '<div class="gzon-rg' + (tabs && kinds ? ' is-2' : '') + '">' + kinds + tabs + '</div>' : '') + '<div class="gzon-w' + (few ? ' is-few' : '') + '"><div>' + (d.team ? winLose : podium)(d) + numsHtml(d) + (d.pig == null ? '' : eatCard(d)) + (d.tiers.length > 1 ? tierCard(d) : '') + (few ? '</div>' + bestCard(d) : bestCard(d) + '</div>') + (d.games ? '<div class="gzrc-ls">' + listHtml(d, show, open) + '</div>' : '') + '</div>';
        mark(); markK();
        const go = bindTrend(box.querySelector('[data-tr]'), d.trend);
        if (first && go && !still()) go();
        first = false;
        return;
      }
      if (!d.games) { box.innerHTML = EMPTY(); return; }
      box.innerHTML = heroHtml(d) + (d.trend.length ? trendCard(d) : '') + (d.pig == null ? '' : eatCard(d)) + (d.tiers.length > 1 ? tierCard(d) : '') + (d.ranked ? bestCard(d) : '') + '<div class="gzmp-card gzrc-ls">' + listHtml(d, show, open) + '</div>';
      const t = box.querySelector('[data-tr]');
      if (t) bindTrend(t, d.trend);
    };
    const list = () => { box.querySelector('.gzrc-ls').innerHTML = listHtml(d, show, open); };
    page.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]'), g = e.target.closest('[data-g]'), k = e.target.closest('[data-k]');
      if (k) { if (k.dataset.k === kind) return; kind = k.dataset.k; mode = 'all'; tabs = tabsOf(hasOf(kind === 'team' ? T.games : store.games)); show = 10; open.clear(); paint(); return; }
      if (m) { mode = m.dataset.m; show = 10; open.clear(); paint(); body.scrollTop = 0; return; }
      if (e.target.closest('[data-more]')) { show += 20; list(); return; }
      if (g) { const k = +g.dataset.g, on = !open.has(k); if (on) open.add(k); else open.delete(k); g.classList.toggle('open', on); g.setAttribute('aria-expanded', on); }
    });
    page.addEventListener('keydown', (e) => { const g = e.target.closest('[data-g]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.click(); } });
    page.onday = paint;   // 开着过夜：日子重写一遍，看的是哪一栏、滑到哪都不动
    paint();
  }
  root.addEventListener('gz-day', () => { if (page && page.onday) page.onday(); });

  /* ───── 勋章 ───── */
  const rw = (t, got) => '<em class="gzrc-rw' + (got ? ' off' : '') + '">' + COIN() + '+' + fmt(M().REWARD[t]) + '</em>';
  const bar = (x) => '<i class="gzrc-pg"><u style="width:' + Math.max(x.k ? 4 : 0, x.k * 100).toFixed(1) + '%"></u></i>', cnt = (x) => fmt(Math.min(x.prog, x.goal)) + ' / ' + fmt(x.goal);
  const metal = (t) => { const c = M().METAL[t]; return '<i style="background:radial-gradient(circle at 35% 30%,' + c[0] + ',' + c[1] + ' 58%,' + c[2] + ')"></i>'; };

  // 摆在最上面的三枚：档高的在前，同档新拿到的在前；不够三枚拿没得到的补
  function top3(ss, dt) {
    const top = ss.filter((x) => x.tier).sort((a, b) => b.tier - a.tier || dt[b.sid][b.tier - 1] - dt[a.sid][a.tier - 1]).slice(0, 3);
    while (top.length < 3) { const x = ss.find((y) => !top.includes(y) && !y.tier) || ss[top.length]; top.push(x); }
    return top;
  }
  function shelf(ss, dt) {
    const got = ss.reduce((a, x) => a + x.tier, 0), top = top3(ss, dt), nx = near(ss);
    const one = (x, c) => '<button type="button" class="' + c + (x.tier ? '' : ' off') + '" data-ser="' + x.sid + '"><span>' + M().svg(x.sid, x.tier) + '</span><b>' + x.tiers[Math.max(0, x.tier - 1)].name + '</b></button>';
    const n = [3, 2, 1].map((t) => [t, ss.filter((x) => x.tier >= t).length]);
    return '<div class="gzrc-shelf"><div class="hd"><b>' + got + '<small> / ' + M().total + '</small></b><span>' + n.map(([t, k]) => metal(t) + '<b>' + k + '</b>').join('') + '</span></div>' +
      '<div class="tri">' + one(top[1], 'l') + one(top[0], 'c') + one(top[2], 'r') + '</div>' +
      (nx ? '<button type="button" class="nx" data-ser="' + nx.sid + '" data-t="' + nx.tier + '">' + M().svg(nx.sid, 0) + '<span><b>下一个<em>' + nx.tiers[nx.tier].name + '</em></b><small>' + nx.tiers[nx.tier].how + '</small>' + bar(nx) + '</span><span class="e">' + rw(nx.tier) + '<small>' + cnt(nx) + '</small></span></button>' : '') + '</div>';
  }
  // 一行一个系列，铜 → 银 → 金连成一条，走到哪儿线就亮到哪儿
  const brk = (t) => t.replace(/[，、）]/g, '$&<wbr>').replace(/（/g, '<wbr>（');   // 苹果的内核配上 keep-all 在「、」「）」处也不折行，「一局红桃、猪、羊、变压器全收」会顶出屏幕：自己标出能折的地方
  const rowsHtml = (ss) => '<div class="gzmp-card gzrc-la">' + ss.map((x) => '<div class="s">' + x.tiers.map((t, i) => {
    const now = i === x.tier;
    return '<button type="button" class="' + (t.got ? 'got' : now ? 'now' : 'off') + '" data-ser="' + x.sid + '" data-t="' + i + '">' + (i ? '<i class="ln"><u style="width:' + (t.got ? 100 : now ? Math.round(x.k * 100) : 0) + '%"></u></i>' : '') +
      M().svg(x.sid, t.got ? i + 1 : 0) + '<b>' + t.name + '</b><small>' + (now && x.goal > 1 ? cnt(x) : brk(t.how)) + '</small></button>';
  }).join('') + '</div>').join('') + '</div>';

  // 整页一体（gongzhu-ridge-pv.js）：最高的三枚立在三个山头上，离得最近的下一枚、全部勋章直接摆在地上（2026-12-23 用户选定上线）。?gzmed=0 回卡片
  const ONE_M = () => !!root.GongzhuRidge && !/[?&]gzmed=0/.test(location.search);
  // 三个山头 = 银 / 金 / 铜，各堆着拿到的那几枚，下面写个数，点山头逐枚翻看这一档（2026-12-24 用户：原来立最高的三枚，看不懂是什么意思；右上角三颗小球太简陋 → 并进山坡）。?gzmt=0 回旧
  const MT = !/[?&]gzmt=0/.test(location.search);
  // 某一档拿到的都有谁：最高就停在这一档的在前，新拿到的在前
  const tierGot = (ss, dt, t) => ss.filter((x) => x.tier >= t).sort((a, b) => (b.tier === t) - (a.tier === t) || dt[b.sid][t - 1] - dt[a.sid][t - 1]);
  function hills(ss, dt) {
    const used = [], far = ss.slice().sort((a, b) => b.tier - a.tier || b.k - a.k);   // 一枚都没有的山头：立一枚没得到的（离得近的先），三个山头不重样
    return [3, 2, 1].map((t) => {
      const g = tierGot(ss, dt, t), x = g[0] || far.find((y) => !used.includes(y)), back = (y, c) => (y ? '<u class="' + c + '">' + M().svg(y.sid, t) + '</u>' : '');
      used.push(x);
      return { btn: '<button type="button" data-tier="' + t + '" data-ser="' + x.sid + '" data-t="' + (t - 1) + '"', art: back(g[1], 'l') + back(g[2], 'r') + '<u>' + M().svg(x.sid, g.length ? t : 0) + '</u>', name: ['', '铜', '银', '金'][t] + '牌<em>' + g.length + '</em>', off: !g.length };
    });
  }
  function onePage(ss, dt) {
    const got = ss.reduce((a, x) => a + x.tier, 0), top = top3(ss, dt), nx = near(ss), n = [3, 2, 1].map((t) => [t, ss.filter((x) => x.tier >= t).length]);
    const one = (x) => ({ btn: '<button type="button" data-ser="' + x.sid + '"', art: M().svg(x.sid, x.tier), name: x.tiers[Math.max(0, x.tier - 1)].name, off: !x.tier });
    const mt = MT ? '' : '<div class="mt">' + n.map(([t, k]) => metal(t) + '<b>' + k + '</b>').join('') + '</div>';
    return root.GongzhuRidge.peaks('<p><b>' + got + '</b><em>/ ' + M().total + '</em></p>' + mt, (MT ? hills(ss, dt) : top.map(one)).map((_, i, l) => l[[1, 0, 2][i]]), MT) + '<div class="gzon-w">' +
      (nx ? root.GongzhuRidge.h2('下一个') + '<button type="button" class="gzon-nx" data-ser="' + nx.sid + '" data-t="' + nx.tier + '">' + M().svg(nx.sid, 0) + '<span><b>' + nx.tiers[nx.tier].name + '</b><small>' + nx.tiers[nx.tier].how + '</small><span class="pg">' + bar(nx) + '<small>' + cnt(nx) + '</small></span></span>' + rw(nx.tier) + '</button>' : '') +
      root.GongzhuRidge.h2('全部勋章') + rowsHtml(ss).replace('gzmp-card ', '') + '</div>';
  }
  function medal() {
    let ss, dt;
    try { ss = M().state(S().summary()); dt = dates(S().data(), S(), M()); } catch (_) { return; }
    const box = shell('勋章', '', 'gzrc-m');
    box.innerHTML = ONE_M() ? onePage(ss, dt) : shelf(ss, dt) + rowsHtml(ss);
    if (ONE_M() && !still()) box.firstChild.classList.add('is-in');
    page.addEventListener('click', (e) => {
      const b = e.target.closest('.gzmp-body [data-ser]');
      if (!b) return;
      const x = ss.find((y) => y.sid === b.dataset.ser), at = b.dataset.t == null ? Math.max(0, x.tier - 1) : +b.dataset.t, g = b.dataset.tier ? tierGot(ss, dt, +b.dataset.tier) : [];
      if (g.length) big(g.map((y) => [y, at]), dt, 0); else big([0, 1, 2].map((i) => [x, i]), dt, at);
    });
  }
  // 点一枚：大图 → 名字 → 怎么拿 → 哪天拿到 / 还差多少；底下一排点着换：点一枚 = 这个系列的铜银金，点山头 = 这一档拿到的每一枚。list = [[系列, 第几档]]
  function big(list, dt, on) {
    const m = document.createElement('div');
    m.className = 'gzmp-mask gzrc-mk';
    const paint = (first) => {
      const [x, at] = list[on], d = dt[x.sid][at], t = x.tiers[at], c = M().METAL[at + 1];
      m.innerHTML = '<div class="gzrc-bg' + (t.got ? ' is-got' : '') + '" role="dialog" aria-modal="true" aria-label="' + t.name + '" style="--m:' + c[1] + '"><div class="art"><i></i><span>' + M().svg(x.sid, t.got ? at + 1 : 0) + '</span></div><h3>' + t.name + '</h3><p>' + t.how + '</p>' +
        '<div class="ft">' + (t.got ? (d ? '<small>' + new Date(d).getFullYear() + '年' + mdL(d, true) + ' 获得</small>' : '<small>已获得</small>') : (at === x.tier && x.goal > 1 ? '<span>' + bar(x) + '<small>' + cnt(x) + '</small></span>' : '') + rw(at)) + '</div>' +
        (list.length > 1 ? '<div class="ld' + (list.length > 4 ? ' is-many' : '') + '">' + list.map(([y, k], i) => '<button type="button" data-i="' + i + '"' + (i === on ? ' class="on"' : '') + ' aria-label="' + y.tiers[k].name + '">' + M().svg(y.sid, y.tiers[k].got ? k + 1 : 0) + '</button>').join('') + '</div>' : '') + '</div>';
      if (still()) return;
      const card = m.firstChild, a = card.querySelector('.art span');
      if (first) card.animate([{ transform: 'scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
      a.animate([{ transform: 'perspective(500px) rotateY(' + (first ? -200 : -90) + 'deg)' }, { transform: 'perspective(500px) rotateY(0)' }], { duration: first ? 720 : 360, easing: 'cubic-bezier(.2,.8,.3,1)' });
    };
    paint(true);
    m.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-i]'); if (b) { on = +b.dataset.i; paint(); } else m.remove(); });
    page.appendChild(m);
  }

  const css = document.createElement('style');
  css.textContent = `
.gzmp.gzrc .gzsh-mpb { display: none !important; }   /* 商店模块会往顶栏塞一颗「商店」，菜单里已经有了（同流水页） */
.gzrc-rk svg, .gzrc-dn svg, .gzrc-fc svg, .gzrc-best svg, .gzrc-shelf svg, .gzrc-la svg, .gzrc-bg svg, .gzrc-empty svg { display: block; }
.gzrc .up { color: #3d6b4f; } .gzrc .dn { color: #b4392c; } .gzrc .ze { color: #6a6358; }
.gzrc .gzmp-h small { font-size: 12px; }
.gzrc-rk { flex: none; display: grid; place-items: center; width: 26px; }
.gzrc-rk svg { width: 24px; height: auto; } .gzrc-rk.is-pig svg { width: 27px; }
.gzrc-cd { --gz-red: #b4392c; --gz-black: #1d1b18; flex: none; display: block; position: relative; width: 28px; height: 39px; --q: 28px; }
.gzrc-cd .gz-card { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; border-radius: 4px; box-shadow: 0 1px 2px rgba(20,18,15,.18); }
/* 战绩 · 名次 */
.gzrc-top { display: grid; grid-template-columns: 138px minmax(0,1fr); gap: 20px; align-items: center; }
.gzrc-dn { position: relative; } .gzrc-dn svg { width: 100%; height: auto; }
.gzrc-dn > div { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; }
.gzrc-dn b { font: 700 32px/1 'GZ Num', Georgia, serif; } .gzrc-dn b small { font-size: 17px; } .gzrc-dn span { font-size: 12.5px; line-height: 1; color: #6a6358; }
.gzrc-top ul { list-style: none; margin: 0; padding: 0; }
.gzrc-top li { display: grid; grid-template-columns: 26px 1fr auto 40px; column-gap: 9px; align-items: center; height: 35px; font-size: 14px; }
.gzrc-top li + li { border-top: 1px solid #ebe5d8; }
.gzrc-top li span { white-space: nowrap; } .gzrc-top li b { font: 700 18px/1 'GZ Num', Georgia, serif; } .gzrc-top li small { text-align: right; font: 400 13px/1 'GZ Num', Georgia, serif; color: #8a8172; }
.gzrc-nums { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); text-align: center; }
.gzrc-top + .gzrc-nums { margin-top: 14px; padding-top: 14px; border-top: 1px dashed #d9cfbd; }
.gzrc-nums > span { display: flex; flex-direction: column; gap: 6px; } .gzrc-nums > span:not(:first-child) { border-left: 1px solid #ebe5d8; }
.gzrc-nums b { font: 700 22px/1 'GZ Num', Georgia, serif; } .gzrc-nums b i { font-size: 14px; font-style: normal; } .gzrc-nums small { font-size: 12px; line-height: 1; color: #6a6358; }
/* 走势 */
.gzrc-tr .gzmp-h { margin-bottom: 0; } .gzrc-tr .gzlg-ch { height: 150px; outline: none; touch-action: pan-y; cursor: crosshair; }
.gzrc-tr .gzlg-ch .ln { stroke: #cfc4ae; stroke-width: 2; } .gzrc-tr .gzlg-ch .pt { fill: none; stroke: #fffdf8; stroke-width: 2; }
.gzrc-tr .pt[fill="${RC[0]}"] { fill: ${RC[0]}; } .gzrc-tr .pt[fill="${RC[1]}"] { fill: ${RC[1]}; } .gzrc-tr .pt[fill="${RC[2]}"] { fill: ${RC[2]}; } .gzrc-tr .pt[fill="${RC[3]}"] { fill: ${RC[3]}; }
.gzrc-tr .gzlg-ch .pt { transition: r .12s; } .gzrc-tr .gzlg-ch .pt.on { r: 8.5px; } .gzrc-tr .gzlg-ch .yl { font-family: 'GZ Serif','Noto Serif SC',serif; font-weight: 400; font-size: 12px; }
/* 组队：输赢两面旗；经典 / 组队 和 单机 / 联机 并排 */
.gzrc.is-one .gzon-pd.is-wl { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); } .gzrc-rk.is-fl svg { display: block; overflow: hidden; } .gzrc-rk.is-fl.is-even { --tm: #b3a893; --tm-d: #8a8172; }
.gzrc.is-one .gzon-pd .is-fl { display: grid; place-items: center; } .gzrc.is-one .gzon-pd .is-fl svg { width: auto; height: 46px; } .gzrc.is-one .gzrc-ls .gzrc-rk.is-fl svg { width: 27px; margin-left: 4px; }
.gzon-rg.is-2 { justify-content: space-between; } @media (min-width: 420px) { .gzon-rg.is-2 { justify-content: center; gap: 22px; } } @media (max-width: 370px) { .gzon-rg.is-2 { padding-left: 14px; padding-right: 14px; } .gzon-rg.is-2 .gzlg-rg button { padding: 8px 10px; } }
.gzrc.is-one .gzrc-t > b small { font-size: 12px; } .gzrc-ls .in .sc.is-tm .hd { padding-bottom: 3px; margin-bottom: 3px; border-bottom: 1px solid #e3dac8; } .gzrc-ls .in .sc.is-tm .hd em { font-weight: 700; color: var(--to-d); } .gzrc-ls .in .sc.is-tm .us em { color: var(--tm-d); }
.gzrc.is-one .gzrc-nums.is-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.gzrc.is-one b.is-big { --fs: 25px; font-size: min(var(--fs), ((100vw - 40px) / var(--co) - 14px) / var(--em)) !important; height: 25px; line-height: 25px; }
@media (max-width: 350px) { .gzrc.is-one b.is-big { --fs: 21px; height: 21px; line-height: 21px; } }
/* 每局 */
.gzrc-eat .lg { display: inline-flex; align-items: center; gap: 6px; } .gzrc-eat .lg i { width: 2px; height: 13px; border-radius: 1px; background: #1d1b18; }
.gzrc-bar { display: grid; grid-template-columns: 28px 4.4em minmax(0,1fr) 46px; column-gap: 12px; align-items: center; font-size: 14px; }
.gzrc-bar + .gzrc-bar { margin-top: 10px; }
.gzrc-bar > span:nth-child(2) { white-space: nowrap; }
.gzrc-bar > i { position: relative; height: 12px; border-radius: 6px; background: #ebe5d8; }
.gzrc-bar u { display: block; height: 100%; border-radius: 6px; background: #8a8172; } .gzrc-bar u.up { background: #3d6b4f; } .gzrc-bar u.dn { background: #b4392c; }
.gzrc-bar em { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: #1d1b18; box-shadow: 0 0 0 1.5px #fffdf8; }
.gzrc-bar b { text-align: right; font: 700 18px/1 'GZ Num', Georgia, serif; } .gzrc-bar b small { font-size: 12px; }
.gzrc-cd.is-no::after { content: ''; position: absolute; left: -3px; right: -3px; top: 50%; height: 3px; margin-top: -1.5px; border-radius: 2px; background: #1d1b18; box-shadow: 0 0 0 1.5px #fffdf8; transform: rotate(-52deg); }
/* 对手 */
.gzrc-t { display: grid; grid-template-columns: 38px 3.6em minmax(0,1fr) 34px; column-gap: 11px; align-items: center; padding: 8px 0; }
.gzrc-t + .gzrc-t { border-top: 1px solid #ebe5d8; } .gzrc-t:last-child { padding-bottom: 0; }
.gzrc-t > span:nth-child(2) { font-size: 14px; line-height: 1.25; white-space: nowrap; } .gzrc-t > span small { display: block; margin-top: 2px; font-size: 12px; color: #8a8172; }
.gzrc-t > b { text-align: right; font: 700 18px/1 'GZ Num', Georgia, serif; }
.gzrc-fc { display: flex; } .gzrc-fc i { display: block; width: 36px; height: 36px; border-radius: 50%; overflow: hidden; border: 1.5px solid #1d1b18; background: #ebe5d8; } .gzrc-fc i svg { width: 100%; height: 100%; }
.gzrc-fc.is-2 i { width: 25px; height: 25px; } .gzrc-fc.is-2 i + i { margin: 10px 0 0 -11px; }
.gzrc-st { display: flex; gap: 2px; height: 14px; border-radius: 7px; overflow: hidden; } .gzrc-st u { display: block; min-width: 3px; }
/* 最好成绩 */
.gzrc-best .g { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 8px; }
.gzrc-best .g > div { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px 11px; border-radius: 12px; background: #f8f4ea; }
.gzrc-best .g i { display: grid; place-items: center; height: 38px; } .gzrc-best .g i > svg { width: auto; height: 34px; } .gzrc-best .g b { font: 700 20px/1 'GZ Num', Georgia, serif; } .gzrc-best .g small { font-size: 12px; line-height: 1; color: #6a6358; }
.gzrc-best .np { position: relative; display: block; } .gzrc-best .np > svg { height: 34px; width: auto; } .gzrc-best .np > svg:not(:first-child) { position: absolute; left: 50%; top: 50%; width: 40px; height: 40px; margin: -20px; }
.gzrc-best .off i { filter: grayscale(1); opacity: .32; } .gzrc-best .off b { color: #aaa08f; }
/* 对局 */
.gzrc-ls .gzmp-h { margin: 0; } .gzrc-ls .gzlg-day { margin-top: 12px; } .gzrc-ls .gzlg-ul + .gzlg-day { margin-top: 16px; } .gzrc-ls .gzlg-day > small { font-size: 12px; }
.gzrc-ls .gzlg-ul li:focus-visible { outline: 2px solid #b4392c; outline-offset: 2px; border-radius: 6px; }
.gzrc-ls .gzlg-ul .is-stop > .gzrc-rk { filter: grayscale(1); opacity: .4; } .gzrc-ls .gzlg-ul .is-stop > .am b { color: #8a8172; }
.gzrc-ls .in .sc { display: grid; grid-template-columns: 1fr 1fr; column-gap: 24px; font-size: 13.5px; line-height: 1.75; color: #4d473e; } .gzrc-ls .in .sc b { font-size: 14.5px; } .gzrc-ls .in .me em { font-weight: 700; color: #1d1b18; }
.gzrc-ls .in .et { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 8px; padding-top: 9px; border-top: 1px solid #e3dac8; } .gzrc-ls .in .et > span { justify-content: flex-start; align-items: center; gap: 6px; font: 700 14px/1 'GZ Num','GZ Serif','Noto Serif SC',Georgia,serif; }
.gzrc-ls .in .gzrc-cd { display: block; width: 24px; height: 34px; --q: 24px; } .gzrc-ls .in .gz-card .q { justify-content: center; align-items: center; } .gzrc-ls .in .gz-card :is(.q-bl, .bigsuit) { display: none; }
.gzrc-empty { display: grid; justify-items: center; gap: 14px; padding: 40px 14px 34px; text-align: center; color: #6a6358; font-size: 15px; } .gzrc-empty svg { width: 116px; height: auto; }
@media (min-width: 700px) { .gzrc-s .gzmp-in { grid-template-columns: 1fr 1fr; align-items: start; } .gzrc-s .gzmp-in > * { grid-column: 1 / -1; } .gzrc-s .gzmp-in > :is(.gzrc-eat, .gzrc-op, .gzrc-tr, .gzrc-best) { grid-column: auto; align-self: stretch; } .gzrc-tr .gzlg-ch { height: 186px; } .gzrc-best .g > div { padding: 17px 4px 16px; } .gzrc-top { grid-template-columns: 160px minmax(0,1fr); gap: 40px; } }
@media (max-width: 385px) { .gzrc-top { grid-template-columns: 118px minmax(0,1fr); gap: 14px; } .gzrc-top li { column-gap: 7px; } .gzrc-dn b { font-size: 28px; } }
@media (max-width: 350px) { .gzrc-top { grid-template-columns: 96px minmax(0,1fr); gap: 10px; } .gzrc-top li { grid-template-columns: 24px 1fr auto 32px; column-gap: 5px; font-size: 13px; } .gzrc-top li b { font-size: 16px; } .gzrc-dn b { font-size: 23px; } .gzrc-dn b small { font-size: 13px; } .gzrc-nums b { font-size: 19px; } .gzrc-bar { column-gap: 9px; } }
/* 勋章 · 陈列台 */
.gzrc-shelf { position: relative; padding: 16px 16px 14px; border-radius: 18px; border: 1.5px solid #1d1b18; box-shadow: 0 3px 0 #1d1b18; color: #fffdf8; background: radial-gradient(120% 70% at 50% 42%, #5a4830 0, #322a20 46%, #1e1a16 100%); }
.gzrc-shelf::before { content: ''; position: absolute; inset: 5px; border: 1px solid rgba(230,201,131,.32); border-radius: 13px; pointer-events: none; }
.gzrc-shelf .hd { display: flex; align-items: center; justify-content: space-between; padding: 0 4px; font-family: 'GZ Num', Georgia, serif; }
.gzrc-shelf .hd > b { font-size: 25px; line-height: 1; color: #f0d68c; } .gzrc-shelf .hd > b small { font-size: 15px; color: rgba(255,253,248,.6); }
.gzrc-shelf .hd > span { display: flex; align-items: center; } .gzrc-shelf .hd > span i { width: 13px; height: 13px; border-radius: 50%; margin: 0 5px 0 13px; } .gzrc-shelf .hd > span b { font-size: 15px; line-height: 1; }
.gzrc-shelf .tri { display: grid; grid-template-columns: 1fr 1.35fr 1fr; align-items: end; gap: 4px; margin: 8px 0 14px; }
.gzrc-shelf button { appearance: none; border: 0; background: none; padding: 0; color: inherit; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzrc-shelf .tri button { position: relative; display: flex; flex-direction: column; align-items: center; gap: 9px; }
.gzrc-shelf .tri span { display: block; width: 78px; filter: drop-shadow(0 7px 7px rgba(0,0,0,.45)); } .gzrc-shelf .tri .c span { width: 122px; }
.gzrc-shelf .tri .c::before { content: ''; position: absolute; left: 50%; top: 61px; width: 210px; height: 210px; margin: -105px; border-radius: 50%; background: repeating-conic-gradient(rgba(240,214,140,.2) 0 8deg, transparent 8deg 22.5deg); -webkit-mask: radial-gradient(circle, #000 30%, transparent 68%); mask: radial-gradient(circle, #000 30%, transparent 68%); pointer-events: none; }
.gzrc-shelf .tri b { position: relative; font-size: 13px; line-height: 1; letter-spacing: .04em; color: rgba(255,253,248,.86); white-space: nowrap; } .gzrc-shelf .tri .c b { font-size: 16px; color: #f0d68c; } .gzrc-shelf .tri .off span { opacity: .5; filter: none; } .gzrc-shelf .tri .off b { color: rgba(255,253,248,.5); } .gzrc-shelf .tri .off.c::before { content: none; }
.gzrc-shelf .nx { position: relative; display: grid; grid-template-columns: 44px minmax(0,1fr) auto; column-gap: 12px; align-items: center; width: 100%; padding: 10px 12px; border-radius: 12px; background: rgba(255,253,248,.08); text-align: left; }
.gzrc-shelf .nx > svg { width: 44px; height: 44px; } .gzrc-shelf .nx b { display: block; font-size: 13px; font-weight: 400; line-height: 1.2; color: rgba(255,253,248,.66); } .gzrc-shelf .nx b em { margin-left: 8px; font-style: normal; font-weight: 700; font-size: 14.5px; color: #fffdf8; }
.gzrc-shelf .nx small { display: block; margin-top: 3px; font-size: 12px; line-height: 1.2; color: rgba(255,253,248,.66); }
.gzrc-shelf .nx .gzrc-pg { margin-top: 7px; background: rgba(255,253,248,.16); } .gzrc-shelf .nx .gzrc-pg u { background: #e9c66e; }
.gzrc-shelf .nx .e { text-align: right; } .gzrc-shelf .nx .e small { margin-top: 9px; font: 700 13px/1 'GZ Num', Georgia, serif; }
@media (max-width: 350px) { .gzrc-shelf .nx { grid-template-columns: 38px minmax(0,1fr) auto; column-gap: 9px; padding: 9px 10px; } .gzrc-shelf .nx > svg { width: 38px; height: 38px; } .gzrc-shelf .nx b { font-size: 0; } .gzrc-shelf .nx b em { margin: 0; } .gzrc-shelf .nx small { white-space: nowrap; font-size: 11.5px; } .gzrc-shelf .gzrc-rw { font-size: 13px; } }
.gzrc-rw { display: inline-flex; align-items: center; gap: 4px; font: 700 14px/1 'GZ Num', Georgia, serif; font-style: normal; color: #a9802f; } .gzrc-rw .gzme-coin { width: 16px; height: 16px; } .gzrc-shelf .gzrc-rw { color: #f0d68c; }
.gzrc-pg { display: block; height: 7px; border-radius: 4px; background: #ebe5d8; overflow: hidden; } .gzrc-pg u { display: block; height: 100%; border-radius: 4px; background: #c9962f; }
/* 勋章：一行一个系列 */
.gzrc-la { padding: 4px 8px; } .gzrc-la .s { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); padding: 14px 0 13px; } .gzrc-la .s + .s { border-top: 1px solid #ebe5d8; }
.gzrc-la button { position: relative; appearance: none; border: 0; background: none; padding: 0; color: inherit; font: inherit; display: flex; flex-direction: column; align-items: center; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzrc-la svg { position: relative; width: 68px; height: 68px; } .gzrc-la button:active svg { transform: scale(.95); }
.gzrc-la b { margin-top: 7px; font-size: 13.5px; line-height: 1.2; white-space: nowrap; } .gzrc-la small { margin-top: 3px; padding: 0 3px; font-size: 11.5px; line-height: 1.3; color: #8a8172; text-align: center; text-wrap: balance; }
.gzrc-la .off b { color: #a69c8a; font-weight: 400; } .gzrc-la .off small { color: #b3a893; } .gzrc-la .now b { font-weight: 400; } .gzrc-la .now small { color: #a9802f; font-family: 'GZ Num','GZ Serif','Noto Serif SC',Georgia,serif; }
.gzrc-la .ln { position: absolute; top: 32px; right: calc(50% + 38px); width: calc(100% - 76px); height: 4px; border-radius: 2px; background: #ebe5d8; overflow: hidden; } .gzrc-la .ln u { display: block; height: 100%; background: #c9962f; }
@media (min-width: 380px) { .gzrc-la small { word-break: keep-all; } }   /* 折行只在标点 / 空格处折，不把「三局」拆开 */
@media (min-width: 700px) { .gzrc-la { display: grid; grid-template-columns: 1fr 1fr; column-gap: 28px; padding: 4px 16px; } .gzrc-la .s:nth-child(2) { border-top: 0; } }
/* 勋章大图 */
.gzrc-bg { position: relative; width: min(312px, 100%); padding: 26px 18px 16px; border: 1.5px solid #1d1b18; border-radius: 22px; box-shadow: 0 3px 0 #1d1b18; background: #fffdf8; color: #1d1b18; text-align: center; overflow: hidden; }
.gzrc-bg .art { position: relative; display: grid; place-items: center; height: 152px; } .gzrc-bg .art span { position: relative; display: block; width: 148px; height: 148px; } .gzrc-bg.is-got .art span { filter: drop-shadow(0 8px 8px rgba(29,27,24,.28)); }
.gzrc-bg.is-got .art > i { position: absolute; left: 50%; top: 50%; width: 330px; height: 330px; margin: -165px; border-radius: 50%; background: repeating-conic-gradient(var(--m) 0 8deg, transparent 8deg 22.5deg); opacity: .3; -webkit-mask: radial-gradient(circle, #000 34%, transparent 70%); mask: radial-gradient(circle, #000 34%, transparent 70%); }
.gzrc-bg h3 { position: relative; margin: 14px 0 5px; font-size: 22px; font-weight: 700; line-height: 1.2; letter-spacing: .08em; color: #1d1b18; } .gzrc-bg p { position: relative; margin: 0; font-size: 14px; line-height: 1.4; color: #6a6358; }
.gzrc-bg .ft { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 11px; min-height: 72px; } .gzrc-bg .ft > span { display: flex; align-items: center; gap: 10px; } .gzrc-bg .ft small { font: 400 13px/1 'GZ Num','GZ Serif','Noto Serif SC',Georgia,serif; color: #8a8172; } .gzrc-bg .ft .gzrc-pg { width: 130px; } .gzrc-bg .ft .gzrc-rw { font-size: 17px; } .gzrc-bg .ft .gzme-coin { width: 19px; height: 19px; }
.gzrc-bg .ld { display: flex; justify-content: center; gap: 12px; padding-top: 12px; border-top: 1px solid #ebe5d8; } .gzrc-bg .ld button { appearance: none; padding: 4px; border: 1.5px solid transparent; border-radius: 50%; background: none; cursor: pointer; } .gzrc-bg .ld .on { border-color: #1d1b18; } .gzrc-bg .ld svg { width: 46px; height: 46px; } .gzrc-bg .ld.is-many { gap: 2px; } .gzrc-bg .ld.is-many button { flex: 0 1 48px; min-width: 0; padding: 3px; } .gzrc-bg .ld.is-many svg { width: 100%; height: auto; }
@media (max-height: 480px) { .gzrc-bg { padding: 14px 18px 10px; } .gzrc-bg .art { height: 100px; } .gzrc-bg .art span { width: 98px; height: 98px; } .gzrc-bg h3 { margin-top: 8px; font-size: 19px; } .gzrc-bg .ft { min-height: 62px; } .gzrc-bg .ld { padding-top: 8px; } .gzrc-bg .ld svg { width: 36px; height: 36px; } }
`;
  document.head.appendChild(css);
  root.GongzhuRec = Object.assign({ stat, medal, close }, lib);
})(typeof window !== 'undefined' ? window : globalThis);
