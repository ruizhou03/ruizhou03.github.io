/* 百变小咪 · 档案拆页「战绩」（window.ZhamaoPages.stat，?zmmn=b；2026-12-26 从 zhamao-profile.js 拆出来，这一页由「打磨战绩页」对话负责）
 * 照拱猪战绩页（gongzhu-rec-pv.js + gongzhu-ridge-pv.js）的骨架，按百变小咪自己的局改：
 *   顶上一幕景：大字「拿第一 xx%」（服务器记的全部局数），坡线 = 最近 20 局一路走来：拿第一往上一大步、名次在前一半往上、后一半往下、最先炸往下一大步
 *   （人数 2–9 不定，按「这局排在第几成」走，不按名次数字直接画）；坡上的点是那局的玩法颜色（和下面四个环同色），拿第一的点实心、大一号；
 *   我的头像立在最近一局。按住坡线左右拖 = 一局一局看（大字换成那局名次，下一行写哪天、哪种玩法、几人、赚赔），松手回来。
 *   玩法：四个胜率环，点一个 = 整页只看这种玩法（坡线、名次、最好成绩、对局都跟着换），再点一下 / 点「全部」回来。
 *   最近 N 局：四格——第一（皇冠）、前一半、后一半、最先炸（炸弹），下面一条是各占多少。
 *   最好成绩：一局赚最多、最长连胜、最多人那桌拿第一、高手场第一、联机第一、最长没先炸。
 *   对局：按天分组，一局一行（名次章 + 玩法人数档位 + 赚赔），点开看门票 / 结算 / 首胜各几条。
 * 数据：全部局数和胜率用服务器档案的 modes；其余都从流水里的对局算（流水是一页一页给的：进这页时往后再要几页，凑够 60 局或到底为止，和流水页共用一份）。
 * 接口同其他页：html(p, K) 出整页、click(e, K) 点环 / 点行 / 更多、open(K) 每次打开档案从「全部」看起；按住坡线拖挂在 document 上按 class 认，档案重画（morph）不影响。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊不在这里改（菜单那个对话管），K 是 zhamao-profile.js kit() */
(function (root) {
  'use strict';
  const RANK1 = '#c9932e';
  const WANT = 60, MAX_PAGES = 6, TREND = 20;
  let K = null, mode = '', show = 10, open = new Set(), pages = 0, busy = false, cur = null;

  const W = () => K.W();
  const esc = (t) => K.esc(t);
  const MODE = (k) => K.MODES.find((m) => m[0] === k) || ['', '对局', '#8a8275'];
  const TIER = { easy: '入门', normal: '普通', hard: '高手' };
  const two = (x) => String(x).padStart(2, '0');
  const hm = (t) => { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  const md = (t) => { const d = new Date(t); return K.yr(d) ? d.getFullYear() + '/' + (d.getMonth() + 1) : (d.getMonth() + 1) + '/' + d.getDate(); };
  const dk = (t) => { const d = new Date(t); return K.dayKey(d.setHours(d.getHours() - 4)); };   // 凌晨 4 点换日（同签到 / 每日任务的「今天」）：两点打的那局算昨天
  function dayTitle(k) {
    if (k === K.localToday()) return '今天';
    const y = new Date(); y.setDate(y.getDate() - 1);   // 按日历退一天，不减 24 小时（换夏令时，同 zhamao-profile.js）
    if (k === dk(y.getTime())) return '昨天';
    const d = new Date(k + 'T12:00:00');
    return K.yr(d) + (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + '日一二三四五六'[d.getDay()];
  }
  // 往后要来的一页流水并进档案那份（流水页「更多」用的同一份，去重同它）
  function addLed(rows, more) {
    const led = K.led(), seen = new Set(led.all.map((x) => x.at + x.why + x.d));
    led.all = led.all.concat(rows.filter((x) => !seen.has(x.at + x.why + x.d)));
    led.more = more;
  }

  /* 一局的结果：place = 第一 / 前一半 / 后一半 / 最先炸（0–3）；step = 坡线走多少（−1…1） */
  function judge(it) {
    const h = it.head || {}, r = it.res, n = Math.max(2, Number(r.n || h.n) || 2), team = (r.mode || h.mode) === 'team' || r.team || r.rank == null;
    if (team) return { team: true, won: !!r.won, place: r.won ? 0 : 2, step: r.won ? 1 : -0.8, n };
    const rank = Math.min(n, Math.max(1, Number(r.rank) || n));
    const place = rank === 1 ? 0 : rank === n ? 3 : rank <= Math.ceil(n / 2) ? 1 : 2;
    return { team: false, won: rank === 1, rank, place, step: rank === 1 ? 1 : (n + 1 - 2 * rank) / (n - 1), n };
  }
  function games() {
    const all = K.ledItems(K.led().all || []).filter((it) => it.game && it.res);
    return all.map((it) => { const h = it.head || {}; return Object.assign({ it, at: it.at, mode: h.mode || it.res.mode || '', tier: h.tier || it.res.tier || '', online: h.src === 'online' || it.res.why === 'online', d: it.d, auto: it.res.auto || 0, left: !!it.res.left }, judge(it)); });
  }

  // 进这页：流水往后再要几页（同流水页那份，addLed 并进去），凑够局数就停
  function fetchMore() {
    const led = K.led();
    if (busy || !led.more || pages >= MAX_PAGES || !W().ledger || games().length >= WANT) return;
    busy = true; pages++;
    W().ledger(led.all.length).then((r) => { addLed(r.ledger || [], !!r.more); }).catch(() => { pages = MAX_PAGES; })
      .then(() => { busy = false; K.repaint(); setTimeout(fetchMore, 0); });
  }

  /* ── 顶上一幕景 ── */
  function ridge(l) {
    const n = l.length;
    let v = 0; const V = l.map((g) => (v += g.step));
    const hi = Math.max(0, ...V), lo = Math.min(0, ...V), k = Math.max(0, 6 - (hi - lo)) / 2, top = hi + k * 1.4, bot = lo - k * 0.6;   // 起伏不大时别拉满，免得两局就是一座悬崖
    const X = (i) => (n < 2 ? 52 : 10 + (i / (n - 1)) * 80), Y = (y) => 84 - ((y - bot) / (top - bot || 1)) * 26;
    return V.map((y, i) => [X(i), Y(y)]);
  }
  function ticks(l, P) {
    const today = K.localToday(), out = []; let lastX = -99;
    const end = l.findIndex((g) => dk(g.at) === dk(l[l.length - 1].at));
    l.forEach((g, i) => {
      if (i && dk(g.at) === dk(l[i - 1].at)) return;
      const x = P[i][0];
      if (i !== end && (x - lastX < 13 || P[end][0] - x < 13)) return;
      lastX = x; out.push('<i class="zmst-x" style="left:' + x.toFixed(1) + '%">' + (dk(g.at) === today ? '今天' : md(g.at)) + '</i>');
    });
    return out.join('');
  }
  const headOf = (G, Wn, nm) => ({ pre: (nm ? nm + ' · ' : '') + '拿第一', big: G ? Math.round((Wn / G) * 100) : 0, unit: '%' });
  function sceneHtml(p, l, G, Wn) {
    const nm = mode ? MODE(mode)[1] : '';
    if (!G && !l.length) {
      const T = [[22, 82], [35, 76], [48, 71], [61, 67.5], [74, 65], [87, 63.5]];
      return K.scene({ big: 0, unit: '局', sub: nm ? '还没打过' + nm : '打完一局，这里就有了', pts: [[6, 85]].concat(T), dots: T.map(([x, y]) => ({ x, y })), pin: { x: 8, y: 87 } });
    }
    const hd = headOf(G, Wn, nm), sub = G + ' 局 · 赢 ' + Wn + ' 局';
    if (!l.length) return K.scene(Object.assign(hd, { sub, pts: [[6, 82], [50, 72], [94, 64]], pin: { x: 50, y: 72 } }));
    const P = ridge(l), n = P.length;
    const dots = P.map(([x, y], i) => '<i class="zmst-d' + (l[i].won ? ' is-w' : '') + '" data-i="' + i + '" style="left:' + x.toFixed(1) + '%;top:' + y.toFixed(1) + '%;--c:' + MODE(l[i].mode)[2] + '"></i>').join('');
    const pts = [[3, P[0][1] + 1.5]].concat(P, [[97, P[n - 1][1] - 0.5]]);
    return K.scene(Object.assign(hd, { sub, pts, pin: { x: P[n - 1][0], y: P[n - 1][1] }, extra: '<div class="zmst-dots">' + dots + '</div>' + ticks(l, P) }))
      .replace('<div class="zsc">', '<div class="zsc zmst-sc" data-zst tabindex="0" role="img" aria-label="最近 ' + n + ' 局">');
  }

  /* ── 下面几段 ── */
  const ICON = {
    crown: () => { const A = root.ZhamaoArt; return A && A.PROPS ? A.PROPS.crown.replace(/zmCr/g, 'zmstCr') : ''; },
    boom: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="22" cy="28" r="14" fill="#3a3632"/><circle cx="17" cy="23" r="4" fill="#5a544d"/><path d="M31 17l4-4" stroke="#3a3632" stroke-width="4" stroke-linecap="round"/><path d="M36 12q2-5 6-4" stroke="#8a6a3e" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M42 8l2.4-2.4M43 11h3.4M40 5V2" stroke="#e0893e" stroke-width="2" stroke-linecap="round"/><circle cx="17.5" cy="28" r="2.2" fill="#fffdf8"/><circle cx="26.5" cy="28" r="2.2" fill="#fffdf8"/></svg>',
    up: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" fill="#e7eee2" stroke="#3f7a52" stroke-width="2.4"/><path d="M24 33V16M16.5 23 24 15.5 31.5 23" fill="none" stroke="#3f7a52" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" fill="#f3ece0" stroke="#a69c8a" stroke-width="2.4"/><path d="M24 15v17M16.5 25 24 32.5 31.5 25" fill="none" stroke="#a69c8a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const PLACE = [['第一', () => ICON.crown(), RANK1], ['前一半', () => ICON.up, '#3f7a52'], ['后一半', () => ICON.down, '#c9bca6'], ['最先炸', () => ICON.boom, '#b4392c']];
  function places(l) {
    const c = [0, 0, 0, 0]; l.forEach((g) => c[g.place]++);
    const n = l.length || 1;
    return '<div class="zmst-pl">' + PLACE.map(([nm, ic], i) => '<div' + (c[i] ? '' : ' class="off"') + '><i>' + ic() + '</i><b>' + c[i] + '</b><small>' + nm + (l.length ? ' ' + Math.round((c[i] / n) * 100) + '%' : '') + '</small></div>').join('') + '</div>' +
      '<i class="zmst-bar">' + c.map((x, i) => (x ? '<u style="flex:' + x + ';background:' + PLACE[i][2] + '"></u>' : '')).join('') + '</i>';
  }
  function bests(l) {
    const asc = l.slice().reverse();
    let w = 0, bw = 0, s = 0, bs = 0;
    asc.forEach((g) => { w = g.won ? w + 1 : 0; bw = Math.max(bw, w); s = g.place === 3 ? 0 : s + 1; bs = Math.max(bs, s); });
    const most = l.reduce((a, g) => Math.max(a, g.d || 0), 0), bigN = l.filter((g) => g.won && !g.team).reduce((a, g) => Math.max(a, g.n), 0);
    const hard = l.filter((g) => g.won && g.tier === 'hard').length, net = l.filter((g) => g.won && g.online).length;
    const A = root.ZhamaoArt, IC = root.ZMIC, art = (k) => (A && A.icon ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + A.icon(k) + '</svg>' : '');
    const it = (ic, v, k, off) => '<div' + (off ? ' class="off"' : '') + '><i>' + ic + '</i><b>' + v + '</b><small>' + k + '</small></div>';
    const cats = '<svg viewBox="0 0 48 48" aria-hidden="true">' + [[12, 30, '#eea25a'], [36, 30, '#b39c7e'], [24, 22, '#fff6ea']].map(([x, y, c]) => '<g transform="translate(' + x + ' ' + y + ')"><path d="M-9 -4-8-13-3-8h6l5-5 1 9c0 7-4 11-9 11s-9-4-9-11Z" fill="' + c + '" stroke="#1d1b18" stroke-width="1.8" stroke-linejoin="round"/><circle cx="-3.4" cy="-1" r="1.2" fill="#1d1b18"/><circle cx="3.4" cy="-1" r="1.2" fill="#1d1b18"/></g>').join('') + '</svg>';
    const star = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l5.6 11.6 12.8 1.8-9.3 9 2.3 12.6L24 34l-11.4 6 2.3-12.6-9.3-9 12.8-1.8Z" fill="#e3a83f" stroke="#8a6218" stroke-width="2" stroke-linejoin="round"/></svg>';
    const globe = IC && IC.ink ? IC.ink('globe') : '';
    const paw = (x, y, r) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(1.05)"><ellipse cx="0" cy="4" rx="6" ry="5.2"/><circle cx="-7" cy="-3.2" r="2.7"/><circle cx="-2.4" cy="-7.2" r="2.8"/><circle cx="2.4" cy="-7.2" r="2.8"/><circle cx="7" cy="-3.2" r="2.7"/></g>';
    const paws = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="#b4392c">' + paw(11, 37, -18) + paw(37, 30, 14) + paw(22, 12, -8) + '</svg>';
    return '<div class="zmst-best">' +
      it(W().FISH, most ? '+' + K.fmt(most) : '—', '一局赚最多', !most) + it(paws, bw, '最长连胜', !bw) + it(cats, bigN ? bigN + '<small>人</small>' : '—', '最多人桌第一', !bigN) +
      it(star, hard, '高手场第一', !hard) + it(globe, net, '联机第一', !net) + it(art('defuse'), bs, '连续没先炸', !bs) + '</div>';
  }
  function row(g) {
    const it = g.it, on = open.has(g.at), nm = MODE(g.mode)[1] + (g.n ? ' · ' + g.n + ' 人' : '') + (TIER[g.tier] ? ' · ' + TIER[g.tier] : '') + (g.online ? ' · 联机' : '');
    let sub = g.team ? (g.won ? '赢了' : '输了') : '第 ' + g.rank + ' 名';
    let warn = false;
    if (g.left) { sub = '中途离开'; warn = true; } else if (g.auto > 0.3) { sub += ' · 托管' + (g.auto > 0.7 ? '七成以上' : '三成以上'); warn = true; }
    const NAMES = { ticket: '门票', win: '名次结算', online: '名次结算', firstwin: '今日首胜', penalty: '中途离开罚票', refund: '门票退回', x2: '加倍' };
    const parts = it.parts.filter((x) => x.d || x.why === 'ticket').map((x) => '<span><em>' + (NAMES[x.why] || esc(x.why)) + '</em><b>' + K.sign(x.d) + '</b></span>').join('');
    const badge = g.team ? (g.won ? '赢' : '输') : g.rank;
    return '<li class="g zmst-g' + (on ? ' open' : '') + '" data-zsg="' + g.at + '"><span class="zmst-rk' + (g.won ? ' is-w' : g.place === 3 ? ' is-b' : '') + '" style="--c:' + MODE(g.mode)[2] + '">' + badge + '</span><span class="nm">' + nm + '<small' + (warn ? ' class="warn"' : '') + '>' + hm(g.at) + ' · ' + sub + '</small></span><b class="' + (g.d > 0 ? 'up' : g.d < 0 ? 'dn' : '') + '">' + K.sign(g.d) + '</b><div class="parts">' + parts + '</div></li>';
  }
  function list(l) {
    const cnt = new Map(); l.forEach((g) => { const k = dk(g.at); cnt.set(k, (cnt.get(k) || 0) + 1); });
    let h = '', day = '';
    l.slice(0, show).forEach((g) => {
      const k = dk(g.at);
      if (k !== day) { if (day) h += '</ul>'; day = k; h += '<div class="zmp-lday">' + dayTitle(k) + '<small>' + cnt.get(k) + ' 局</small></div><ul class="zmp-led">'; }
      h += row(g);
    });
    if (day) h += '</ul>';
    const more = l.length > show || (K.led().more && pages < MAX_PAGES);
    return h + (more ? '<button type="button" class="zmp-lmore" data-zsmore>' + (busy ? '…' : '更多') + '</button>' : '');
  }

  function html(p, kit) {
    K = kit; once();
    const all = games(), l = mode ? all.filter((g) => g.mode === mode) : all;
    let G = 0, Wn = 0;
    K.MODES.forEach(([k]) => { if (!mode || k === mode) { G += p.modes[k].g; Wn += p.modes[k].w; } });
    const tr = l.slice(0, TREND).reverse();
    cur = { tr, G, Wn, nm: mode ? MODE(mode)[1] : '' };
    setTimeout(fetchMore, 0);
    const rings = '<div class="zmp-rings zmst-rings' + (mode ? ' is-pick' : '') + '">' + K.MODES.map(([k, name, c]) => '<button type="button" class="zmp-ring' + (k === mode ? ' on' : '') + '" data-zsm="' + k + '" aria-pressed="' + (k === mode) + '">' + K.ring(p.modes[k].w, p.modes[k].g, c) + '<b>' + name + '<small>' + p.modes[k].g + '局</small></b></button>').join('') + '</div>';
    const n = l.length, far = K.led().more && pages < MAX_PAGES;
    return '<div class="zmp-in zmp-v zmst">' + sceneHtml(p, tr, G, Wn) +
      '<div class="zmp-vb zmst-w"><div>' + K.sec('玩法' + (mode ? '<button type="button" class="zmst-all" data-zsm="">全部</button>' : '')) + rings +
      (n ? K.sec('最近 ' + n + ' 局') + places(l) + K.sec('最好成绩') + bests(l) + '</div><div>' + K.sec('对局') + list(l)
        : (G ? '<div class="zmp-empty">' + (far ? '…' : '最近没打' + (mode ? cur.nm : '')) + '</div>' : '')) +
      '</div></div></div>';   // 宽屏两栏（同拱猪）：左边环 / 名次 / 最好成绩，右边对局；手机一栏上下排
  }

  /* ── 按住坡线一局一局看 ── */
  let at = -1, saved = null;
  function mark(sc, i) {
    if (!cur || !cur.tr.length) return;
    const t = sc.querySelector('.zsc-t'), sub = sc.querySelector('.zsc-sub'), pin = sc.querySelector('.zsc-pin'), ds = sc.querySelectorAll('.zmst-d');
    if (!saved) saved = { t: t.innerHTML, sub: sub ? sub.innerHTML : '', l: pin && pin.style.left, tp: pin && pin.style.top };
    at = i;
    ds.forEach((d, k) => d.classList.toggle('is-at', k === i));
    sc.classList.toggle('is-at', i >= 0);
    if (i < 0) {
      t.innerHTML = saved.t; if (sub) sub.innerHTML = saved.sub;
      if (pin) { pin.style.left = saved.l; pin.style.top = saved.tp; }
      saved = null; return;
    }
    const g = cur.tr[i], d = ds[i];
    t.innerHTML = g.team ? '<b>' + (g.won ? '赢' : '输') + '</b><i>了</i>' : '<small>第</small><b>' + g.rank + '</b><i>名</i>';
    if (sub) sub.innerHTML = (dk(g.at) === K.localToday() ? '今天' : md(g.at)) + ' ' + hm(g.at) + ' · ' + MODE(g.mode)[1] + ' ' + g.n + ' 人' + (TIER[g.tier] ? ' · ' + TIER[g.tier] : '') + (g.online ? ' · 联机' : '') +
      ' <b class="' + (g.d > 0 ? 'up' : g.d < 0 ? 'dn' : '') + '">' + K.sign(g.d) + '</b>';
    if (pin && d) { pin.style.left = d.style.left; pin.style.top = d.style.top; }
  }
  const scOf = (e) => (e.target.closest ? e.target.closest('.zmp.is-v-stat .zmst-sc') : null);
  function near(sc, x) {
    const r = sc.getBoundingClientRect(), ds = sc.querySelectorAll('.zmst-d');
    let k = -1, best = 1e9;
    ds.forEach((d, i) => { const dx = Math.abs(d.getBoundingClientRect().left + d.offsetWidth / 2 - x); if (dx < best) { best = dx; k = i; } });
    return r.width ? k : -1;
  }
  let drag = null;
  document.addEventListener('pointerdown', (e) => { const sc = scOf(e); if (!sc || !sc.querySelector('.zmst-d')) return; drag = sc; mark(sc, near(sc, e.clientX)); });
  document.addEventListener('pointermove', (e) => {
    if (drag && drag.isConnected) { mark(drag, near(drag, e.clientX)); return; }
    const sc = e.pointerType === 'mouse' ? scOf(e) : null; if (sc && sc.querySelector('.zmst-d')) mark(sc, near(sc, e.clientX));
  });
  const up = () => { if (drag && drag.isConnected) mark(drag, -1); drag = null; };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  document.addEventListener('mouseout', (e) => { const sc = scOf(e); if (sc && !drag && at >= 0 && !sc.contains(e.relatedTarget)) mark(sc, -1); });
  document.addEventListener('keydown', (e) => {
    const sc = e.target.closest && e.target.closest('.zmst-sc');
    if (!sc || !cur || !/^Arrow(Left|Right)$|^Escape$/.test(e.key)) return;
    if (e.key === 'Escape') { if (at >= 0) { e.stopPropagation(); mark(sc, -1); } return; }
    e.preventDefault();
    const n = cur.tr.length; mark(sc, at < 0 ? n - 1 : Math.max(0, Math.min(n - 1, at + (e.key === 'ArrowLeft' ? -1 : 1))));
  }, true);
  document.addEventListener('focusout', (e) => { const sc = e.target.closest && e.target.closest('.zmst-sc'); if (sc && at >= 0 && !drag) mark(sc, -1); });

  /* ── 点玩法环 / 对局行 / 更多 ── */
  function click(e, kit) {
    K = kit;
    const m = e.target.closest('[data-zsm]');
    if (m) { const k = m.dataset.zsm; mode = k && k !== mode ? k : ''; show = 10; open.clear(); at = -1; saved = null; K.repaint(); return true; }
    if (e.target.closest('[data-zsmore]')) { show += 20; if (games().length < show + 10) { pages = Math.min(pages, MAX_PAGES - 1); fetchMore(); } K.repaint(); return true; }
    const g = e.target.closest('[data-zsg]');
    if (g) { const k = +g.dataset.zsg, on = !open.has(k); if (on) open.add(k); else open.delete(k); g.classList.toggle('open', on); return true; }
    return false;
  }
  function openPg(kit) { K = kit; mode = ''; show = 10; open = new Set(); pages = 0; at = -1; saved = null; }   // 每次打开档案：从「全部」看起

  const CSS = `

.zmp-v .zmp-rings{gap:6px}
.zmp-v .zmp-ring svg{width:min(76px,100%);max-width:none;display:block;margin:0 auto}
.zmp-v .zmp-ring b{margin-top:4px;font-size:13.5px;white-space:nowrap}
.zmp-v .zmp-ring b small{margin-left:2px}
.zmst-sc{cursor:ew-resize;outline:none;touch-action:pan-y}
.zmst-dots{position:absolute;inset:0;pointer-events:none}
.zmst-d{position:absolute;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:#fffdf8;border:2.2px solid var(--c);box-sizing:border-box;transition:transform .15s}
.zmst-d.is-w{width:15px;height:15px;margin:-7.5px 0 0 -7.5px;background:var(--c);border:2.2px solid #fffdf8;box-shadow:0 0 0 1.5px var(--c)}
.zmst-d.is-at{transform:scale(1.45);z-index:1}
.zmst-sc.is-at .zmst-d:not(.is-at){opacity:.55}
.zmst-sc .zsc-pin{transition:left .12s ease-out,top .12s ease-out}
.zmst-x{position:absolute;top:calc(100% - 22px);transform:translateX(-50%);font:600 11px/1 ZM Num,ZM Serif,Georgia,serif;font-style:normal;color:#a69c8a;white-space:nowrap}
.zmst-sc .zsc-sub b{white-space:nowrap}
.zsc-sec .zmst-all{margin-left:10px;padding:3px 10px;border:1.2px solid #1d1b18;border-radius:999px;background:#fffdf8;color:#1d1b18;font:600 12px/1 ZM Serif,'Songti SC',serif;letter-spacing:0;cursor:pointer}
.zmst-rings .zmp-ring{padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:opacity .2s}
.zmst-rings .zmp-ring:active svg{transform:scale(.95)}
.zmst-rings.is-pick .zmp-ring:not(.on){opacity:.38}
.zmst-rings .zmp-ring.on b{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}
.zmst-pl{display:grid;grid-template-columns:repeat(4,1fr);text-align:center}
.zmst-pl>div{display:flex;flex-direction:column;align-items:center;gap:3px}
.zmst-pl i{width:44px;height:38px;display:grid;place-items:center}
.zmst-pl i svg{max-width:44px;max-height:38px;width:100%;height:100%;display:block}
.zmst-pl b{font:800 22px/1.1 ZM Num,ZM Serif,Georgia,serif;color:#1d1b18}
.zmst-pl small{font:600 12.5px ZM Serif,'Songti SC',serif;color:#6a6358;white-space:nowrap}
.zmst-pl .off{opacity:.42}
.zmst-bar{display:flex;gap:2px;height:10px;margin:12px 0 4px;border-radius:5px;overflow:hidden;background:#ece4d5}
.zmst-bar u{display:block;height:100%}
.zmst-best{display:grid;grid-template-columns:repeat(3,1fr);row-gap:16px;text-align:center}
.zmst-best>div{display:flex;flex-direction:column;align-items:center;gap:3px}
.zmst-best i{width:46px;height:40px;display:grid;place-items:center}
.zmst-best i svg{width:100%;height:100%;max-width:46px;max-height:40px;display:block}
.zmst-best i .zmw-fish{width:46px;height:28px}
.zmst-best b{font:800 20px/1.1 ZM Num,ZM Serif,Georgia,serif;color:#1d1b18}
.zmst-best b small{font-size:13px;margin-left:1px}
.zmst-best>div>small{font:600 12.5px ZM Serif,'Songti SC',serif;color:#6a6358;white-space:nowrap}
.zmst-best .off{opacity:.38;filter:grayscale(1)}
.zmst .zmp-lday small{font:600 12px ZM Serif,'Songti SC',serif;color:#8a8275}
.zmst-rk{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;border:2px solid var(--c);background:#fffdf8;color:#1d1b18;font:800 13px/1 ZM Num,ZM Serif,Georgia,serif}
.zmst-rk.is-w{background:${RANK1};border-color:${RANK1};color:#fffdf8;box-shadow:inset 0 0 0 2px #fffdf8}
.zmst-rk.is-b{background:#3a3632;border-color:#3a3632;color:#fffdf8}

@media(min-width:900px){.zmst .zmst-w{max-width:1080px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 56px;align-items:start}.zmst-w>div>.zsc-sec:first-child{margin-top:4px}}
.zmst .zmp-empty{padding:22px 0;text-align:center;color:#8a8275;font:600 14px ZM Serif,'Songti SC',serif}
@media(prefers-reduced-motion:reduce){.zmst-d,.zmst-sc .zsc-pin{transition:none}}
`;
  let css = false;
  function once() { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }

  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.stat = { html, click, open: openPg, judge };
})(window);
