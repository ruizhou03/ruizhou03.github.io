/* 拱猪 · 打完复盘（window.GongzhuReview，2026-12-24 预览：?gzrev=b 才加载）
 * 用户：不做实时「提示」，改成打完以后看「哪张牌最可惜」；对所有人免费、不限次。
 * 流程：每局结算页（或「分数」里某一局的明细）点「复盘」→ 从右边滑进来一整页：
 *   · 山脊 = 我这一局的分一路怎么走的，十三个点是十三轮；我的头像先从头走一遍（后台一边走一边算），可惜的那几轮点成红的
 *   · 走完停在第一处可惜的：上面是另外三家那一轮出的牌，下面左边「你出的」、右边「更好的」，中间写差多少分，牌底下写差在哪（吃到猪的机会 81% → 9%）
 *   · 底下是当时的手牌：抬着的是我出的，发金光的是更好的
 *   · 一颗键：「下一处」，看完了变成「下一局」；左上「‹」随时回结算页；点 / 划山脊看任意一轮
 *   · 没有可惜的：小猪和羊一起蹦，写「这一局打得很好」
 * 怎么算的在 gongzhu-review-ai.js（自己的后台线程）。只管样子和走法：数据由 gongzhu.js 的 revOf / openReview 给 */
(function (root) {
  'use strict';
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const still = () => document.hidden || /[?&]still=1/.test(location.search) || reduce();
  const f = (n) => Math.round(n * 10) / 10, sg = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'), tone = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const TO = '<svg viewBox="0 0 44 16" aria-hidden="true"><path d="M2 8h38M33 2l7 6-7 6" fill="none" stroke="#c9a96e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const STEP = 110;   // 走一轮至少这么久：算得再快，也看得见是从头走过来的
  let page = null, cur = null;

  /* o = { rv: 这一局的记录（gongzhu.js revOf）, roundNo, faces: [四家头像 html], names, next: { label, go }, B: { card(c, 叠着), R } } */
  function open(o) {
    close();
    const { R, card } = o.B, m = o.rv, ex = m.exposed.map((e) => e[0]);
    // 重放一遍：每一轮四家出了什么、那时我手里有什么、打完我是几分
    const hands = [[], [], [], []];
    m.plays.forEach(([s, c]) => hands[s].push(c));
    const r = R.createRound(hands, m.leader, m.mustLead, m.rules), T = [];
    r.exposed = m.exposed.map((e) => e.slice());
    m.plays.forEach(([s, c]) => {
      if (!r.trick.length) T.push({ hand: R.sortHand(r.hands[0].slice()), plays: [], me: 0 });
      const t = T[T.length - 1];
      if (s === 0) t.me = t.plays.length;
      t.plays.push([s, c]);
      const d = R.playCard(r, s, c);
      if (d) { t.win = d.winner; t.pts = R.scoreCaptured(r.captured[0], R.scoreCtx(r)).total; }
    });
    const pts = [0].concat(T.map((t) => t.pts)), lo = Math.min(...pts), hi = Math.max(...pts), mid = (lo + hi) / 2, span = Math.max(hi - lo, 60);
    const marks = [[0, '0']].concat([lo, hi].filter((v) => Math.abs(v) > span * 0.3).map((v) => [v, sg(v)]));   // 山脊的高低是几分：0 和到过的最低 / 最高

    page = document.createElement('section');
    const me = page;
    page.className = 'gzmp is-b is-pol gzrv';
    page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', '复盘');
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>第 ' + o.roundNo + ' 局复盘</h2></div><div class="gzmp-body">' +
      root.GongzhuRidge.scene('rv', '', 'tabindex="0" role="slider" aria-label="第几轮" aria-valuemin="1" aria-valuemax="13"') +
      '<div class="gzrv-st"></div><div class="gzrv-hd"></div><div class="gzrv-ft"><button type="button" class="gz-btn gz-btn-primary" data-go disabled><i></i><i></i><i></i></button></div></div>';
    document.body.appendChild(page);
    const $ = (s) => me.querySelector(s), rd = $('.rd'), go = $('[data-go]');
    cur = { at: 0, hits: [], done: false, seen: new Set() };
    const S = cur;

    const cd = (c, cls, stack) => card(c, 'gzrv-c ' + (cls || '') + (ex.includes(c) ? ' is-exposed' : ''), stack);
    /* ── 山脊 ── */
    let geo = null;
    function ridge() {
      geo = root.GongzhuRidge.draw(rd, {
        pts: pts.map((v, i) => [i / 13, v]), lo: mid - span / 2, hi: mid + span / 2, lines: marks, xt: [], foot: 28,
        dot: (i) => (!i ? '' : S.hits.some((h) => h.t === i - 1) ? '#b4392c' : '#d9c8ab'), who: '<i>' + o.faces[0] + '</i>',
      });
      if (geo) geo.put(geo.P[S.at + 1]);
    }
    /* ── 一轮 ── */
    const hitAt = (t) => S.hits.find((h) => h.t === t);
    const NOTE = { pig: 10, sheep: 35, dbl: 47 }, WHAT = { pig: '吃到的机会', sheep: '吃到的机会', dbl: '吃到的机会', all: '全红的机会', red: '红桃平均' };
    const whyHtml = (w, k) => (!w ? '' : '<span class="gzrv-w">' + (w.k === 'red' ? '<b class="gz-num ' + tone(Math.round(w[k])) + '">' + sg(Math.round(w[k])) + '</b>'
      : (NOTE[w.k] ? cd(NOTE[w.k], 'is-s') : '') + '<b class="gz-num">' + Math.round(w[k] * 100) + '%</b>') + '</span>');
    function show(t, slow) {
      S.at = t;
      const x = T[t], h = hitAt(t), P = (s) => x.plays.findIndex((p) => p[0] === s), anim = !!h && slow && !still();
      rd.setAttribute('aria-valuenow', t + 1);
      if (geo) geo.put(geo.P[t + 1]);
      // 放的顺序：我之前出的先摆着 → 我那张 → 后面几家一张张落 → 更好的那张
      const dl = (i) => (anim && i > x.me ? 'animation-delay:' + (420 + (i - x.me) * 190) + 'ms' : ''), end = 420 + (4 - x.me) * 190 + 160;
      const other = (s) => { const i = P(s), c = x.plays[i][1]; return '<div class="gzrv-o"><span class="gzrv-who"><i>' + o.faces[s] + '</i><b>' + esc(o.names[s]) + '</b></span><span class="gzrv-p' + (anim && i > x.me ? ' in' : '') + (x.win === s ? ' win' : '') + '" style="' + dl(i) + '">' + cd(c) + '</span><small>' + (i ? '' : '先出') + '</small></div>'; };
      const mine = x.plays[x.me][1];
      $('.gzrv-st').className = 'gzrv-st' + (h ? ' is-hit' : '') + (anim ? ' is-anim' : '');
      $('.gzrv-st').innerHTML = '<h3>第 ' + (t + 1) + ' 轮</h3><div class="gzrv-r">' + other(3) + other(2) + other(1) + '</div>' +
        '<div class="gzrv-m"><div class="gzrv-o"><span class="gzrv-lb">' + (x.me ? '你出的' : '你先出的') + '</span><span class="gzrv-p' + (x.win === 0 ? ' win' : '') + '" ' + (anim ? 'style="animation-delay:260ms"' : '') + '>' + cd(mine) + '</span>' + (h ? whyHtml(h.why, 'a') : '') + '</div>' +
        (h ? '<div class="gzrv-to" ' + (anim ? 'style="animation-delay:' + end + 'ms"' : '') + '><small>平均</small><b class="gz-num pos">+' + round(h.gain) + '<i>分</i></b>' + TO + (h.why ? '<small class="wt">' + WHAT[h.why.k] + '</small>' : '') + '</div>' +
          '<div class="gzrv-o is-good" ' + (anim ? 'style="animation-delay:' + (end + 120) + 'ms"' : '') + '><span class="gzrv-lb">更好的</span><span class="gzrv-p">' + cd(h.best) + '</span>' + whyHtml(h.why, 'b') + '</div>' : '') + '</div>';
      hand(x, h);
      foot();
    }
    const round = (n) => (n >= 100 ? Math.round(n / 10) * 10 : Math.max(5, Math.round(n / 5) * 5));
    // 当时的手牌：排法和牌桌上一样（右边压左边、花色之间空一点）
    function hand(x, h) {
      const box = $('.gzrv-hd'), W = box.clientWidth, n = x.hand.length, u = Math.min(58, Math.max(38, Math.min(W / 6.9, innerHeight * 0.074)));
      const cut = x.hand.map((c, i) => (i && R.suitOf(c) !== R.suitOf(x.hand[i - 1]) ? 1 : 0)), gw = u * 0.22, gaps = cut.reduce((a, b) => a + b, 0) * gw;
      const step = n > 1 ? Math.min(u * 0.62, (W - u - gaps) / (n - 1)) : 0;
      let px = Math.max(0, (W - (u + step * (n - 1) + gaps)) / 2);
      box.style.setProperty('--hu', f(u) + 'px');
      box.innerHTML = x.hand.map((c, i) => {
        px += (i ? step : 0) + cut[i] * gw;
        return '<span class="gzrv-h' + (c === x.plays[x.me][1] ? ' is-sel' : '') + (h && c === h.best ? ' is-tip' : '') + '" style="left:' + f(px) + 'px;z-index:' + (i + 1) + '">' + cd(c, '', true) + '</span>';
      }).join('');
    }
    /* ── 底下那颗键 ── */
    const rest = () => S.hits.filter((h) => !S.seen.has(h.t));
    function foot() {
      if (!S.done) return;
      const n = rest().filter((h) => h.t !== S.at).length;
      go.disabled = false;
      go.textContent = n ? '下一处' : o.next.label;
    }
    go.addEventListener('click', () => {
      const n = rest().filter((h) => h.t !== S.at);
      if (n.length) { const h = n.find((q) => q.t > S.at) || n[0]; S.seen.add(h.t); show(h.t, true); return; }
      const g = o.next.go; close(); g();
    });
    function good() {
      const s = root.GongzhuSocial || {};
      S.at = 12; if (geo) geo.put(geo.P[13]);
      $('.gzrv-st').className = 'gzrv-st is-good';
      $('.gzrv-st').innerHTML = '<div class="gzrv-joy"><i>' + (s.PIG_B || '') + '</i><i>' + (s.SHEEP_B || '') + '</i></div><p>这一局打得很好</p>';
      $('.gzrv-hd').innerHTML = '';
      foot();
    }

    /* ── 走一遍、一边算 ── */
    const got = [];   // 第几轮算完了
    let over = false, bad = false, i = -1, tm = 0;
    const w = S.w = worker(m, (x) => { if (x.done) { over = true; bad = !!x.bad; } else { got[x.at] = true; if (x.hit) got[x.at] = x.hit; } });
    if (!w) { over = bad = true; }
    const tick = () => {
      if (page !== me) return;
      if (!S.user && i < 12 && (got[i + 1] || over)) { i++; if (got[i] && got[i].best != null) { S.hits.push(got[i]); ridge(); } show(i); }
      if (over && (i >= 12 || S.user)) { finish(); return; }
      tm = setTimeout(tick, still() ? 0 : STEP);
    };
    function finish() {
      // 最多留三处，挑差得最多的，按先后看
      // 同一张牌早该出、连着几轮都没出（比如一直捏着 ♠K）：只说差得最多的那一次
      const all = got.filter((h) => h && h.best != null).sort((a, b) => b.gain - a.gain);
      S.hits = all.filter((h, k) => all.findIndex((q) => q.best === h.best) === k).slice(0, 3).sort((a, b) => a.t - b.t);
      S.done = true; ridge();
      if (S.user) { show(S.at); return; }
      if (S.hits.length) { S.seen.add(S.hits[0].t); setTimeout(() => page === me && !S.user && show(S.hits[0].t, true), still() ? 0 : 260); } else if (!bad) good(); else show(0);
    }
    /* ── 点 / 划山脊 ── */
    const pick = (e) => {
      if (!geo) return;
      const x = e.clientX - rd.getBoundingClientRect().left;
      let b = 1; geo.P.forEach((p, k) => { if (k && Math.abs(p[0] - x) < Math.abs(geo.P[b][0] - x)) b = k; });
      S.user = true;
      if (b - 1 === S.at && !$('.gzrv-st.is-good')) return;
      S.seen.add(b - 1); show(b - 1, e.type === 'pointerdown');
    };
    rd.addEventListener('pointerdown', (e) => { S.drag = true; try { rd.setPointerCapture(e.pointerId); } catch (_) { /* 无所谓 */ } pick(e); });
    rd.addEventListener('pointermove', (e) => { if (S.drag) pick(e); });
    ['pointerup', 'pointercancel'].forEach((k) => rd.addEventListener(k, () => { S.drag = false; }));
    S.key = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, t = S.at + d;
      if (d && t >= 0 && t < 13) { S.user = true; S.seen.add(t); show(t, true); }
    };
    document.addEventListener('keydown', S.key, true);
    $('[data-x]').addEventListener('click', close);
    S.size = () => { ridge(); if (!$('.gzrv-st.is-good')) hand(T[S.at], hitAt(S.at)); };
    addEventListener('resize', S.size);
    ridge(); show(0);
    if (geo) geo.put(geo.P[0]);
    if (still()) { page.style.transition = 'none'; page.classList.add('is-on'); tick(); } else {
      requestAnimationFrame(() => requestAnimationFrame(() => page === me && page.classList.add('is-on')));
      tm = setTimeout(tick, 420);
    }
    S.stop = () => clearTimeout(tm);
  }
  function worker(m, on) {
    if (typeof Worker === 'undefined') return null;
    try {
      const w = new Worker('/assets/js/games/gongzhu-review-ai.js?v=' + (root.GZ_BUILD || '1'));
      w.onmessage = (e) => on(e.data);
      w.onerror = () => on({ done: true, bad: true });
      w.postMessage(m);
      return w;
    } catch (_) { return null; }
  }
  function close() {
    if (!page) return;
    const p = page, s = cur; page = cur = null;
    if (s) { if (s.stop) s.stop(); if (s.w) s.w.terminate(); document.removeEventListener('keydown', s.key, true); removeEventListener('resize', s.size); }
    p.classList.remove('is-on');
    setTimeout(() => p.remove(), 340);
  }

  const css = document.createElement('style');
  css.textContent = `
.gzmp.gzrv { background: #f8ebe0; --gz-card: #fffdf8; --gz-paper: #fffdf8; --gz-ink: #1d1b18; --gz-red: #a8322a; --gz-black: #1f1c18; --gz-seal: #b4392c; --gz-seal-ink: #fffdf8; --gz-gold: #c9a96e; }
.gzrv .gzsh-mpb { display: none !important; }
.gzrv .gzmp-body { display: flex; flex-direction: column; padding: 0; overflow-x: hidden; background: linear-gradient(#f8ebe0 40%, #fffdf8 40%); }
.gzrv .gzmp-body > * { flex: none; box-sizing: border-box; width: 100%; }
.gzrv .gzdy.is-ridge { height: clamp(150px, 23vh, 214px); }
.gzrv .gzdy .hd { height: 20px; } .gzrv .gzdy .cl + .cl { display: none; }   /* 头像站在最高处时要有地方 */
.gzrv h3 { display: flex; align-items: center; gap: 16px; box-sizing: border-box; width: 100%; max-width: 620px; margin: 0; padding: 0 8px; font-size: 15px; font-weight: 700; line-height: 1.3; letter-spacing: .12em; color: #6a6358; white-space: nowrap; } .gzrv h3::before, .gzrv h3::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gzrv h3::before { margin-right: .12em; }
.gzrv .pos { color: #3f7350 !important; } .gzrv .neg { color: #b4392c !important; }
.gzrv .gzdy.is-ridge .rd .who { width: 38px; height: 52px; margin: -58px 0 0 -19px; transition: left .16s ease-out, top .16s ease-out; }   /* 和战绩页站在走势图上的那个头像一个样 */
.gzrv .who i { position: relative; z-index: 1; display: block; width: 38px; height: 38px; box-sizing: border-box; border-radius: 50%; overflow: hidden; border: 2.5px solid #fffdf8; box-shadow: 0 0 0 1.5px #1d1b18; background: #fffdf8; } .gzrv .who i svg { display: block; width: 100%; height: 100%; } .gzrv .who::after { content: ''; position: absolute; left: 50%; top: 37px; width: 3px; height: 14px; margin-left: -1.5px; border-radius: 2px; background: #1d1b18; }
.gzrv-st { flex: 1 0 auto !important; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 8px; padding: 0 12px 10px; background: #fffdf8; --c: clamp(38px, 6.9vh, 60px); --m: clamp(46px, 8.2vh, 72px); }
.gzrv-r { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%; max-width: 420px; }
.gzrv-o { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; }
.gzrv-who { display: flex; align-items: center; gap: 5px; max-width: 100%; font-size: 13px; color: #4a453d; } .gzrv-who i { flex: none; width: 22px; height: 22px; border-radius: 50%; overflow: hidden; } .gzrv-who svg { display: block; width: 100%; height: 100%; } .gzrv-who b { font-weight: 700; white-space: nowrap; }
.gzrv-c.gz-card { display: block; width: var(--q); height: calc(var(--q) * 1.44); }
.gzrv-r .gzrv-c { --q: var(--c); } .gzrv-m .gzrv-p .gzrv-c { --q: var(--m); }
.gzrv-p { display: block; border-radius: 6px; } .gzrv-p.win .gzrv-c { box-shadow: 0 0 0 2px #b4392c, 0 3px 8px rgba(20, 18, 15, .2); }
.gzrv-m { display: flex; align-items: flex-start; justify-content: center; }
.gzrv-o > small { height: 14px; font-size: 13px; line-height: 14px; color: #8a7a68; }
.gzrv-m .gzrv-o { width: 100px; gap: 7px; } .gzrv-lb { font-size: 14px; font-weight: 700; letter-spacing: .06em; color: #6a6358; }
.gzrv-o.is-good .gzrv-lb { color: #3f7350; } .gzrv-o.is-good .gzrv-p .gzrv-c { box-shadow: 0 0 0 2.5px #d6b25e, 0 0 14px 3px rgba(214, 178, 94, .55); }
.gzrv-to { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; width: 100px; height: calc(var(--m) * 1.44); margin-top: 26px; } .gzrv-to b { font-size: 28px; line-height: 1; white-space: nowrap; font-variant-numeric: lining-nums; } .gzrv-to b i { margin-left: 2px; font: 700 14px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; } .gzrv-to svg { width: 44px; height: 16px; }
.gzrv-to small { font-size: 13px; line-height: 1; color: #8a7a68; white-space: nowrap; } .gzrv-to .wt { position: absolute; left: 0; right: 0; top: calc(100% + 7px); line-height: 34px; text-align: center; }
.gzrv-w { display: flex; align-items: center; justify-content: center; gap: 6px; height: 34px; color: #1d1b18; } .gzrv-w .gz-num { font-size: 20px; font-variant-numeric: lining-nums; } .gzrv-w .gzrv-c { --q: 22px; border-radius: 3px; }
.gzrv-hd { position: relative; height: calc(var(--hu, 54px) * 1.44 + var(--hu, 54px) * .3 + 6px); width: auto !important; margin: 0 max(10px, calc(50% - 300px)); background: #fffdf8; }
.gzrv-h { position: absolute; bottom: 4px; } .gzrv-h .gzrv-c { --q: var(--hu); } .gzrv-h.is-sel { transform: translateY(calc(var(--hu) * -.3)); }
.gzrv-h.is-tip .gzrv-c { box-shadow: 0 0 0 2.5px #d6b25e, 0 0 12px 3px rgba(214, 178, 94, .6), inset 0 0 14px 3px rgba(214, 178, 94, .5); }
.gzrv-ft { display: flex; justify-content: center; padding: 12px 20px calc(env(safe-area-inset-bottom, 0px) + 18px); background: #fffdf8; }
.gzrv-ft .gz-btn { width: 100%; max-width: 340px; height: 50px; padding: 0; border-radius: 999px; font-size: 17px; } .gzrv-ft .gz-btn:active { transform: scale(.97); }
.gzrv-ft .gz-btn:disabled { display: flex; align-items: center; justify-content: center; gap: 7px; border: 0; background: #f1e9db; } .gzrv-ft .gz-btn:disabled i { width: 7px; height: 7px; border-radius: 50%; background: #b9ab93; animation: gzrvDot 1s ease-in-out infinite; } .gzrv-ft .gz-btn i:nth-child(2) { animation-delay: .15s; } .gzrv-ft .gz-btn i:nth-child(3) { animation-delay: .3s; }
@keyframes gzrvDot { 0%, 60%, 100% { transform: none; opacity: .5; } 30% { transform: translateY(-4px); opacity: 1; } }
.gzrv-st.is-good { justify-content: center; gap: 14px; } .gzrv-st.is-good p { margin: 0; font-size: 21px; font-weight: 700; letter-spacing: .08em; }
.gzrv-joy { display: flex; gap: 18px; } .gzrv-joy i { display: block; width: 104px; height: 104px; animation: gzrvHop .62s ease-in-out infinite alternate; } .gzrv-joy i + i { animation-delay: -.31s; } .gzrv-joy svg { width: 100%; height: 100%; }
@keyframes gzrvHop { from { transform: translateY(6px); } to { transform: translateY(-8px); } }
.gzrv-p.in { animation: gzrvIn .26s ease-out backwards; } .is-anim .gzrv-m .gzrv-o:first-child .gzrv-p { animation: gzrvUp .3s cubic-bezier(.3, .8, .4, 1) backwards; }
.is-anim :is(.gzrv-to, .is-good) { animation: gzrvUp .34s cubic-bezier(.3, .8, .4, 1) backwards; } .is-anim .gzrv-o:first-child .gzrv-w { animation: gzrvIn .3s ease-out 1.2s backwards; }
@keyframes gzrvIn { from { opacity: 0; transform: translateY(-16px); } } @keyframes gzrvUp { from { opacity: 0; transform: translateY(34px); } }
@media (min-width: 700px) and (min-height: 880px) { .gzrv-st { justify-content: flex-start; gap: 34px; --c: 76px; --m: 92px; } .gzrv h3, .gzrv-m { margin-bottom: auto; } .gzrv-m .gzrv-o { width: 130px; } .gzrv-m .gzrv-to b { font-size: 34px; } }
@media (max-height: 720px) {
  .gzrv .gzdy.is-ridge { height: 120px; } .gzrv .gzdy .hd { height: 12px; } .gzrv .gzdy.is-ridge .rd .who { width: 32px; height: 43px; margin: -49px 0 0 -16px; } .gzrv .who i { width: 32px; height: 32px; } .gzrv .who::after { top: 31px; height: 12px; }
  .gzrv-st { gap: 3px; padding-bottom: 2px; --c: clamp(32px, 6.3vh, 46px); --m: clamp(38px, 7.4vh, 54px); } .gzrv h3 { font-size: 14px; } .gzrv-w, .gzrv-to .wt { height: 30px; line-height: 30px; } .gzrv-o { gap: 4px; } .gzrv-m .gzrv-o { gap: 4px; } .gzrv-to { margin-top: 22px; } .gzrv-to .wt { top: calc(100% + 4px); }
  .gzrv-ft { padding: 8px 20px calc(env(safe-area-inset-bottom, 0px) + 12px); } .gzrv-ft .gz-btn { height: 46px; }
}
@media (max-height: 600px) { .gzrv .gzdy.is-ridge { height: 88px; } .gzrv-st { --c: 31px; --m: 36px; } .gzrv .gzdy .hd { height: 4px; } .gzrv .gzdy.is-ridge .rd .who { width: 26px; height: 34px; margin: -40px 0 0 -13px; } .gzrv .who i { width: 26px; height: 26px; border-width: 1.5px; } .gzrv .who::after { top: 25px; height: 9px; } .gzrv-to b { font-size: 24px; } .gzrv-to svg { display: none; } .gzrv-ft { padding-top: 5px; padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); } .gzrv-ft .gz-btn { height: 42px; } }
@media (prefers-reduced-motion: reduce) { .gzrv *, .gzrv .rd .who { animation: none !important; transition: none !important; } }
/* 结算页底下三颗键：两颗浅色的刚好装下字，红键占剩下的 */
.gz-dialog .gz-dialog-foot.has-rev .gz-btn:not(.gz-btn-primary) { flex: 0 0 auto; padding: 0 15px; } .gz-dialog .gz-dialog-foot.has-rev { gap: 9px !important; } .gz-dialog .gz-dialog-foot.has-rev .gz-btn-primary { flex: 1 1 0; max-width: none; }
@media (max-width: 360px) { .gz-dialog .gz-dialog-foot.has-rev .gz-btn-ic { display: none; } }
`;
  document.head.appendChild(css);
  root.GongzhuReview = { open, close, page: () => page, state: () => cur };
})(window);
