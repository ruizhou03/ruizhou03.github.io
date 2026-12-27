/* 拱猪 · 战绩页 / 流水页的一体式布景（window.GongzhuRidge，2026-12-23 用户：签到、任务的一体式做得好，战绩和流水别再一块一块的）
 * 和签到页、任务页同一套：上面是天，中间一条山脊，山脊以下的白地一直铺到屏幕最底，内容直接摆在地上。这里的山脊就是走势图：
 *   流水：山脊 = 余额（金色），小猪站在「现在」；按住往回划，小猪跟着走，左上角换成那天的余额
 *   战绩：山脊 = 最近 20 盘一路走来（前两名往上走、后两名往下走，点的颜色是名次），我的头像立在最近一盘
 * 只管画：数和说明还在 gongzhu-ledger.js（draw / mark）、gongzhu-rec-pv.js（stat）。天空、云、树用 gongzhu-day-pv.js 的（.gzdy 和 GongzhuDay.kit）。
 * 2026-12-23 用户看图选定上线；?gzone=0 不加载，两页回到一张张卡片 */
(function (root) {
  'use strict';
  const f = (n) => (Math.round(n * 10) / 10).toString(), reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2);
  const NUM = "'GZ Num', 'GZ Serif', 'Noto Serif SC', Georgia, serif";

  // 过每个点的光滑曲线（单调三次：不会冲出数据的最高最低），两头放平
  function smooth(P) {
    const n = P.length, d = [], m = [0];
    for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    m.push(0);
    let s = '';
    for (let i = 1; i < n; i++) { const h = (P[i][0] - P[i - 1][0]) / 3; s += 'C' + [P[i - 1][0] + h, P[i - 1][1] + m[i - 1] * h, P[i][0] - h, P[i][1] - m[i] * h, P[i][0], P[i][1]].map(f).join(' '); }
    const y = (x) => {
      let i = 0;
      while (i < n - 2 && x > P[i + 1][0]) i++;
      if (n < 2 || x <= P[0][0]) return P[0][1];
      if (x >= P[n - 1][0]) return P[n - 1][1];
      const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * P[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
    return { s, y };
  }
  // 台阶（当天的流水：动一笔上 / 下一级），转角磨圆
  function steps(P, xe) {
    const V = [P[0]];
    for (let i = 1; i < P.length; i++) { const p = P[i], q = V[V.length - 1]; if (p[0] > q[0]) V.push([p[0], q[1]]); if (p[1] !== q[1]) V.push([p[0], p[1]]); }
    if (xe > V[V.length - 1][0]) V.push([xe, V[V.length - 1][1]]);
    let s = '';
    for (let i = 1; i < V.length; i++) {
      const a = V[i - 1], b = V[i], c = V[i + 1];
      if (!c || (a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) { s += 'L' + f(b[0]) + ' ' + f(b[1]); continue; }
      const la = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), lc = Math.abs(c[0] - b[0]) + Math.abs(c[1] - b[1]), r = Math.min(7, la / 2, lc / 2);
      const to = (p, l) => [b[0] + (p[0] - b[0]) / l * r, b[1] + (p[1] - b[1]) / l * r], u = to(a, la), v = to(c, lc);
      s += 'L' + f(u[0]) + ' ' + f(u[1]) + 'Q' + [b[0], b[1], v[0], v[1]].map(f).join(' ');
    }
    return { s, y: (x) => { let y = P[0][1]; P.forEach((p) => { if (p[0] <= x + 0.01) y = p[1]; }); return y; } };
  }

  /* 画。box = 铺满整个布景的那层（.rd），左上角那几行字是它旁边的 .hd。
   * o = { kind, pts: [[横 0–1, 数]], lo, hi 纵轴两头, lines: [[数, 字]], xt: [{x, label, a}], step 台阶, tail 平着接到最右, dot: (i) => 颜色 | '', dotR: 点多大（不写照点数定）, who: 站着的那位, foot: 最低处离底多远（不写 = 50，要放横轴的字）, at 平时站在第几个点（不写 = 最后）,
   *   tall 站着的那位连同空隙有多高、tw 左上角那几行字最宽多少（写了就保证站在哪都不碰到字）,
   *   from: 第一个点离左边刻度的起笔处几像素（不写 = 让开最长的那个刻度；复盘的线永远从 0 起，只要让开「0」）
   *   layer: true = 站在上面的那位自己一层，挪动不用重画整片山（复盘里他一直在走） }
   * 回：{ P 各点的像素位置, X, Y, y 横向像素 → 山脊在那儿的高低, q 像素 → 横 0–1, put([x, y]) 站到那儿、put() 沿着山脊走回平时站的地方, walk() 从头走到尾, stop() 停下（要重画了）, at(x, y) 直接挪过去（一帧一帧自己走的用）, dot(i, 颜色) 只改一个点的颜色、别的不重画 } */
  function draw(box, o) {
    const W = Math.round(box.clientWidth), H = Math.round(box.clientHeight), hd = box.parentNode.querySelector('.hd');
    if (!W || !H) return null;
    // 大小和数都没变就不重画（刚打开时尺寸监听会马上再叫一次，重画会把正在走的那位拽到终点）
    const key = JSON.stringify([W, H, hd.offsetHeight, o.pts, o.lines, o.xt, o.pts.map((_, i) => (o.dot ? o.dot(i) : '')), o.who]);
    if (box.__key === key) { if (box.classList.contains('is-at')) box.__geo.put(); return box.__geo; }
    if (box.__geo) box.__geo.stop();
    const pad = Math.max(0, (W - (W < 900 ? 600 : 980)) / 2), x0 = pad + 20, gl = x0 + (o.from || Math.max.apply(null, o.lines.map((l) => l[1].length * (/[^\d,−-]/.test(l[1]) ? 12.5 : 6.7)).concat(0)) + (o.lines.length ? 26 : 22)), xr = W - pad - 42;
    const top = hd.offsetTop + hd.offsetHeight, pb = H - (o.foot || 50), flat = o.hi === o.lo;
    const X = (x) => gl + x * (xr - gl);
    let pt = top + 34;
    // 字底下的山头要矮一点，站上去的头像才不挡字；字右边的不用让，照旧顶到最高（2026-12-24 用户截图：头像盖住了日期）
    if (o.tall && !flat) {
      const xt = hd.offsetLeft + o.tw + 26, need = top + o.tall;
      o.pts.forEach((p, i) => { const r = (o.hi - p[1]) / (o.hi - o.lo); if (X(o.pts[Math.max(0, i - 1)][0]) < xt && pt + r * (pb - pt) < need) pt = (need - r * pb) / (1 - r); });
    }
    const Y = (v) => (flat ? (pt + pb) / 2 : pt + (o.hi - v) / (o.hi - o.lo) * (pb - pt));
    const P = o.pts.map((p) => [X(p[0]), Y(p[1])]), last = P[P.length - 1], xe = o.tail ? X(1) : last[0], C = o.step ? steps(P, xe) : smooth(P);
    const a = P[0], L = 'M-12 ' + f(a[1] + 7) + 'C' + [a[0] * 0.45, a[1] + 7, a[0] * 0.6, a[1], a[0], a[1]].map(f).join(' '), R = 'C' + [xe + (W - xe) * 0.4, last[1], xe + (W - xe) * 0.5, last[1] + 5, W + 12, last[1] + 5].map(f).join(' ');
    // 远处两层山：只是布景，压得很淡，不和山脊抢
    const hill = (g, c) => { let s = ''; for (let x = -10; x <= W + 10; x += 10) s += (s ? 'L' : 'M') + x + ' ' + f(g(x)); return '<path d="' + s + 'V' + (H - 12) + 'H-10Z" fill="' + c + '"/>'; };   // 不画到底：到底的话，屏幕像素不是整数倍时会从底边的缝里透成一条横线
    const far = (x) => pb - 58 - 17 * Math.sin(x * 0.0085 + 2.3) - 6 * Math.sin(x * 0.019 + 1), mid = (x) => pb - 26 - 15 * Math.sin(x * 0.0105 - 0.5);
    const K = (root.GongzhuDay && root.GongzhuDay.kit) || null, tree = (x, k, w) => (K ? K.tree(x / W, () => far(x), k, w, '#ead2c4') : '');
    const tuft = (x, w) => { const y = Math.max(C.y(x), C.y(x + w)) + 15; return K && y < pb - 2 ? K.tuft(x / W, f(y), w) : ''; };
    const sky = (y, x) => y < C.y(Math.max(a[0], Math.min(xe, x))) - 2;   // 字落在天上还是地上：描边跟着底色，压到山脊线也看得清
    box.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + hill(far, '#f1ddd0') + '</svg>' + tree(gl + (xr - gl) * 0.36, 'c', 26) + tree(gl + (xr - gl) * 0.7, 's', 24) +
      '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + hill(mid, '#ecd6c8') +
      '<path d="' + L + C.s + R + 'V' + (H + 4) + 'H-12Z" fill="#fffdf8"/>' + o.lines.map((l) => '<path class="gd" d="M' + x0 + ' ' + f(Y(l[0])) + 'H' + f(W - x0) + '"/>').join('') +
      '<path class="ex" d="' + L + '"/><path class="ex" d="M' + f(xe) + ' ' + f(last[1]) + R + '"/><path class="ln" d="M' + f(a[0]) + ' ' + f(a[1]) + C.s + '"/>' +
      o.lines.map((l) => '<text class="yl' + (sky(Y(l[0]), x0) ? ' is-sky' : '') + '" x="' + x0 + '" y="' + f(Y(l[0]) + 4) + '">' + l[1] + '</text>').join('') +
      xLabels(o.xt, X, W - x0 + 8, gl).map((t) => '<text class="xl" text-anchor="' + t.a + '" x="' + f(t.x) + '" y="' + (H - 17) + '">' + t.s + '</text>').join('') +
      P.map((p, i) => { const c = o.dot ? o.dot(i) : ''; return c ? '<circle class="pt" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + (o.dotR || (P.length > 14 ? 4.6 : 5.4)) + '" data-i="' + i + '" style="--c:' + c + '"/>' : ''; }).join('') + '</svg>' +
      tuft(gl + (xr - gl) * 0.2, 20) + tuft(gl + (xr - gl) * 0.55, 24) + tuft(gl + (xr - gl) * 0.86, 18) + '<span class="who">' + (o.who || '') + '</span>';
    const who = box.lastChild, ln = box.querySelector('.ln');
    const home = o.at != null ? P[o.at] : [xe, last[1]];
    let raf = 0, pos = null;   // pos = 这会儿站在哪
    if (o.layer) who.style.cssText = 'left:0;top:0;will-change:transform';
    const at = (x, y) => { pos = [x, y]; if (o.layer) who.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)'; else { who.style.left = f(x) + 'px'; who.style.top = f(y) + 'px'; } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; ln.style.clipPath = ''; box.classList.remove('is-walk'); };
    const put = (p) => {
      box.classList.toggle('is-at', !!p);
      if (p) { stop(); at(p[0], p[1]); return; }
      if (raf) return;   // 已经在往回走了（手指抬起会连着来两次）
      if (!pos || reduce() || document.hidden || Math.hypot(pos[0] - home[0], pos[1] - home[1]) < 1) { stop(); at(home[0], home[1]); return; }
      back();
    };
    // 松手：沿着山脊走回去，不抄直线（2026-12-24 用户）。按线的长短走，陡坡上不会一下子窜过去；越远走得越久，最多 0.85 秒
    const back = () => {
      const all = ln.getTotalLength(), len = (x) => { let lo = 0, hi = all; while (hi - lo > 0.5) { const m = (lo + hi) / 2; if (ln.getPointAtLength(m).x <= x + 0.1) lo = m; else hi = m; } return lo; };
      const s0 = len(pos[0]), s1 = len(home[0]), p0 = ln.getPointAtLength(s0), dx = pos[0] - p0.x, dy = pos[1] - p0.y;   // dx / dy：台阶转角磨圆了，起步差的那一两像素边走边补上
      const t0 = performance.now(), T = Math.min(850, 240 + Math.abs(s1 - s0) * 1.5), tick = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / T)), e = ease(k), q = ln.getPointAtLength(s0 + (s1 - s0) * e);
        if (k < 1 && box.isConnected) { at(q.x + dx * (1 - e), q.y + dy * (1 - e)); raf = requestAnimationFrame(tick); } else { stop(); at(home[0], home[1]); }
      };
      box.classList.add('is-walk'); raf = requestAnimationFrame(tick);
    };
    put();
    // 刚打开：从这段的开头一路走到现在
    const walk = () => {
      if (reduce() || document.hidden || xe - a[0] < 20) return;
      const t0 = performance.now(), T = 1100, tick = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / T)), e = ease(k), x = a[0] + (xe - a[0]) * e;
        at(x, C.y(x)); ln.style.clipPath = 'inset(-20px ' + f(100 * (1 - e)) + '% -20px -10px)';
        if (k < 1 && box.isConnected) raf = requestAnimationFrame(tick); else { stop(); put(); }
      };
      stop(); box.classList.add('is-walk'); raf = requestAnimationFrame(tick);
    };
    box.__key = key; box.__geo = { P, X, Y, y: C.y, q: (px) => (px - gl) / (xr - gl), put, walk, stop, at,
      dot: (i, c) => { const e = box.querySelector('.pt[data-i="' + i + '"]'); if (e) e.style.setProperty('--c', c); } };
    return box.__geo;
  }
  // 横轴的字挤着了就隔一个 / 隔两个写，间隔相等，最后一个总在（同 gongzhu-ledger.js）
  function xLabels(xt, X, W, min) {
    for (let k = 1; k <= xt.length; k++) {
      const l = xt.filter((_, i) => (xt.length - 1 - i) % k === 0).map((t) => {
        const w = t.label.length * (/[^\d/:]/.test(t.label) ? 12 : 6.8), x = Math.max((min || 0) - 6 + (t.a === 'start' ? 0 : w / 2), Math.min(W - w / 2, X(t.x))), a = t.a === 'start' ? 'start' : 'middle';
        return { a, x, w, l: a === 'start' ? x : x - w / 2, s: t.label };
      });
      if (l.every((t, i) => !i || l[i - 1].l + l[i - 1].w + 7 <= t.l)) return l;
    }
    return [];
  }

  // 布景的壳：天、太阳、云，左上角 head，铺满的那层留给 draw
  function scene(kind, head, attr) {
    const K = (root.GongzhuDay && root.GongzhuDay.kit) || null, c = K ? K.cloud : () => '';
    return '<div class="gzdy is-ridge is-' + kind + '"><div class="sky" aria-hidden="true"><i class="sun"></i>' + c('70%', '24%', 54, 0) + c('44%', '47%', 34, -9) + '</div><div class="rd" ' + (attr || '') + '></div><div class="hd">' + head + '</div></div>';
  }
  /* 勋章页的布景：三个山头 = 银 / 金 / 铜（mt），中间最高；太阳在右上角（2026-12-24 用户：原来在中间那枚背后，正好重合成一圈，别放回去）；名字写在山脚的地上。都从正中往两边量，不用量屏幕宽
   * tri = [左, 中, 右]，每个是 { btn: 按钮开头那段标签, art: 勋章图, name, off } */
  const PX = [-118, 0, 118], PY = [236, 206, 236];
  function peaks(head, tri, mt) {
    const K = (root.GongzhuDay && root.GongzhuDay.kit) || null, c = K ? K.cloud : () => '', g = (x, m, s) => Math.exp(-(x - m) * (x - m) / (2 * s * s));
    const y = (x) => 268 - 62 * g(x, 0, 50) - 31 * g(x, -118, 34) - 31 * g(x, 118, 34) + 5 * Math.sin(x * 0.011) * (1 - g(x, 0, 190)), far = (x) => 214 - 20 * Math.sin(x * 0.0085 + 1.9) - 7 * Math.sin(x * 0.019), mid = (x) => 240 - 16 * Math.sin(x * 0.0105 + 2.4);
    const E = 1400 + (K && K.wide ? K.wide() * 400 : 0), pk = '<svg class="pk" viewBox="' + -E + ' 0 ' + 2 * E + ' 320"' + (E > 1400 ? ' style="width:' + 2 * E + 'px;margin-left:' + -E + 'px"' : '') + ' aria-hidden="true">';   // 半边画多宽：带鱼屏上多画一截
    const ln = (q) => { let s = ''; for (let x = -E; x <= E; x += 6) s += (s ? 'L' : 'M') + x + ' ' + f(q(x)); return s; }, fill = (q, col, b) => '<path d="' + ln(q) + 'V' + (b || 322) + 'H' + -E + 'Z" fill="' + col + '"/>';   // 后面两层只画到 290（布景高 298）：画到底的话，浏览器放大缩小时会从底边的缝里透成一条横线
    const at = (el, x, t) => (el ? '<span class="pp" style="--x:' + x + 'px;top:' + f(t) + 'px">' + el + '</span>' : ''), tree = (x, k, w) => (K ? at(K.tree(0, () => 0, k, w, '#ead2c4'), x, far(x)) : ''), tuft = (x, w) => (K ? at(K.tuft(0, 0, w), x, y(x) + 16) : '');
    return '<div class="gzdy is-ridge is-md' + (mt ? ' is-mt' : '') + '"><div class="sky" aria-hidden="true"><i class="sun"></i>' + c('83%', '34%', 44, 0) + c('3%', '42%', 32, -9) + '</div>' +
      pk + fill(far, '#f1ddd0', 290) + '</svg>' + tree(-172, 's', 24) + tree(62, 'c', 24) + tree(178, 'h', 22) +
      pk + fill(mid, '#ecd6c8', 290) + fill(y, '#fffdf8') + '<path class="ex" d="' + ln(y) + '"/></svg>' + tuft(-62, 18) + tuft(52, 20) + tuft(-186, 20) + tuft(176, 18) +
      tri.map((t, i) => t.btn + ' class="md' + (i === 1 ? ' c' : '') + (t.off ? ' off' : '') + '" style="--x:' + PX[i] + 'px;--y:' + PY[i] + 'px"><i></i><span>' + t.art + '</span><b>' + t.name + '</b></button>').join('') + '<div class="hd">' + head + '</div></div>';
  }
  const h2 = (t) => '<div class="gzon-h">' + t + '</div>';
  root.GongzhuRidge = { draw, scene, peaks, h2, smooth, steps };
  if (typeof document === 'undefined') return;

  const css = document.createElement('style');
  css.textContent = `
/* ── 整页：没有卡片（同签到页 / 任务页） ── */
.gzmp.is-one { background: #f8ebe0; }
.gzmp.is-one .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #fffdf8 45%); }
.gzmp.is-one .gzmp-in { flex: 1 0 auto; display: flex; flex-direction: column; align-items: stretch; gap: 0; width: 100%; max-width: none; background: #fffdf8; }
.gzon-rg { display: flex; justify-content: center; padding: 10px 20px 0; } .gzon-rg .gzlg-rg { margin: 0; } .gzon-rg .gzlg-rg button { padding: 8px 15px; }
.gzon-w { box-sizing: border-box; width: 100%; max-width: 600px; margin: 0 auto; padding: 0 20px calc(env(safe-area-inset-bottom, 0px) + 40px); }
.gzon-h { display: flex; align-items: center; gap: 16px; padding: 22px 0 12px; font-size: 14px; font-weight: 700; line-height: 1.3; letter-spacing: .3em; color: #6a6358; white-space: nowrap; }
.gzon-h::before, .gzon-h::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gzon-h::before { margin-right: .3em; }
/* 山脊 */
.gzdy.is-ridge { flex: none; height: clamp(272px, 37vh, 340px); }
.gzdy.is-ridge .rd { position: absolute; inset: 0; outline: none; touch-action: pan-y; cursor: crosshair; }
.gzdy.is-ridge .rd > svg:not(.tr, .tf) { position: absolute; inset: 0; display: block; } .gzdy.is-ridge .rd > :is(.tr, .tf) { position: absolute; }
.gzdy.is-ridge .rd:focus-visible { box-shadow: inset 0 0 0 2px #b4392c; }
.gzdy.is-ridge .hd { left: max(22px, calc(50% - 278px)); pointer-events: none; } .gzdy.is-ridge .sun { right: 7%; }
.gzdy.is-ridge .gd { stroke: rgba(122, 92, 60, .13); stroke-width: 1; fill: none; shape-rendering: crispEdges; }
.gzdy.is-ridge .ex { stroke: #dccbb2; stroke-width: 5; fill: none; }
.gzdy.is-ridge .ln { stroke: #d6a443; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; fill: none; }
.gzdy.is-ridge .pt { fill: var(--c); stroke: #fffdf8; stroke-width: 2; }
.gzdy.is-ridge text { font: 700 11px ${NUM}; font-variant-numeric: lining-nums tabular-nums; }
.gzdy.is-ridge .yl { fill: #9a8a76; stroke: #fffdf8; stroke-width: 4; stroke-linejoin: round; paint-order: stroke; } .gzdy.is-ridge .yl.is-sky { stroke: #f7e6db; }
.gzdy.is-ridge .xl { fill: #8a8172; }
.gzdy.is-ridge .who { position: absolute; width: 56px; height: 56px; margin: -46px 0 0 -28px; pointer-events: none; }
.gzdy.is-ridge .is-walk .gzp-la rect { animation: gzp-leg .15s ease-in-out infinite alternate; } .gzdy.is-ridge .is-walk .gzp-lb rect { animation: gzp-leg .15s ease-in-out infinite alternate-reverse; }
@media (max-height: 600px) { .gzdy.is-ridge { height: 236px; } }
/* 流水 */
.gzlg.is-one .hd { gap: 7px; } .gzlg.is-one .gzlg-bal { gap: 9px; min-height: 0; } .gzlg.is-one .gzlg-bal .gzme-coin { width: clamp(32px, 5vh, 42px); height: clamp(32px, 5vh, 42px); } .gzlg.is-one .gzlg-bal b { font-size: min(clamp(40px, 6.6vh, 56px), calc((100vw - 96px) / (var(--n, 5) * .575))); line-height: .95; letter-spacing: -.02em; }
.gzlg.is-one .gzlg-sub { margin: 0; font-size: 14px; } .gzlg.is-one .gzlg-sub b { font-size: 17px; }
.gzlg.is-one .ic { width: 34px; height: 34px; border-radius: 0; background: none; } .gzlg.is-one .ic svg { width: 32px; height: 32px; stroke-width: 1.5; }
.gzlg.is-one .gzlg-cats .gzon-h { padding-bottom: 6px; } .gzlg.is-one .gzlg-cats button { grid-template-columns: 34px 3em minmax(0, 1fr) var(--am, 84px); column-gap: 12px; min-height: 48px; padding: 0; font-size: 16px; font-weight: 700; }
.gzlg.is-one .gzlg-cats :is(i, u) { height: 10px; } .gzlg.is-one .gzlg-cats i { border-radius: 5px; background: #ece4d5; } .gzlg.is-one .gzlg-cats u { border-radius: 5px; } .gzlg.is-one .gzlg-cats .two u.up { border-radius: 0 5px 5px 0; } .gzlg.is-one .gzlg-cats .two u.dn { border-radius: 5px 0 0 5px; } .gzlg.is-one .gzlg-cats b { font-size: 17px; }
/* 类目：没选中的也是一颗墨线圆角键（2026-12-24 用户：太素，看不出是按钮），选中的涂黑，和上面时间段那条一个画法。七颗在 375 宽以上一行放得下，再窄就左右滑 */
.gzlg.is-one .gzlg-lf { margin: 0 -20px; padding: 0 20px; gap: 6px; } .gzlg.is-one .gzlg-lf button { box-sizing: border-box; flex: 0 1 56px; min-width: 42px; height: 36px; padding: 0; border: 1.5px solid #1d1b18; background: #fffdf8; color: #1d1b18; font-size: 14px; white-space: nowrap; -webkit-tap-highlight-color: transparent; } .gzlg.is-one .gzlg-lf button:active { background: #ece4d5; } .gzlg.is-one .gzlg-lf button.on { background: #1d1b18; color: #fffdf8; }
/* 一天一天的单子（两页一样） */
.gzmp.is-one .gzlg-day { margin-top: 18px; padding-bottom: 6px; font-size: 16px; border-bottom: 1px solid #ded3c0; } .gzmp.is-one .gzlg-day b { font-size: 15px; }
.gzmp.is-one .gzlg-ul li { grid-template-columns: 34px minmax(0, 1fr) auto; column-gap: 12px; padding: 10px 0; font-size: 16px; } .gzmp.is-one .gzlg-ul li + li { border-top: 1px solid #f0e9dc; }
.gzmp.is-one .gzlg-ul .nm { font-weight: 700; } .gzmp.is-one .gzlg-ul small { font-weight: 400; margin-top: 3px; } .gzmp.is-one .gzlg-ul .am b { font-size: 17px; }
.gzmp.is-one .gzlg-ul .in { margin-top: 7px; padding: 2px 0 4px; border-radius: 0; background: none; }
/* 战绩 */
.gzrc.is-one .gzdy .ln { stroke: #cdb99b; stroke-width: 4; } .gzrc.is-one .hd p small { font: 700 26px/1 'GZ Num', Georgia, serif; margin-left: -4px; }
.gzrc.is-one .hd .gzlg-sub { margin: 0; font-size: 14px; } .gzrc.is-one .hd .gzlg-sub b { font-size: 17px; }
.gzrc.is-one .who.is-me, .gzrc.is-one .who { width: 44px; height: 58px; margin: -57px 0 0 -22px; } .gzrc.is-one .who i { position: relative; z-index: 1; display: block; width: 44px; height: 44px; box-sizing: border-box; border-radius: 50%; overflow: hidden; border: 3px solid #fffdf8; box-shadow: 0 0 0 1.5px #1d1b18; background: #fffdf8; } .gzrc.is-one .who i svg { display: block; width: 100%; height: 100%; } .gzrc.is-one .who::after { content: ''; position: absolute; left: 50%; top: 42px; width: 3px; height: 15px; margin-left: -1.5px; border-radius: 2px; background: #1d1b18; }
.gzon-pd { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 4px 0 16px; text-align: center; } .gzon-pd > div { display: flex; flex-direction: column; align-items: center; } .gzon-pd .gzrc-rk { width: 100%; height: 46px; } .gzon-pd .gzrc-rk svg { width: 38px; } .gzon-pd .gzrc-rk.is-pig svg { width: 46px; }
.gzon-pd b { margin-top: 9px; font: 700 26px/1 'GZ Num', Georgia, serif; } .gzon-pd small { margin-top: 7px; font-size: 12.5px; line-height: 1; color: #6a6358; white-space: nowrap; } .gzon-pd .off .gzrc-rk { filter: grayscale(1); opacity: .35; } .gzon-pd .off b { color: #b5a98f; }
.gzrc.is-one .gzrc-nums { margin-top: 20px; } .gzrc.is-one .gzrc-nums > span:not(:first-child) { border-left: 1px solid #ece4d5; } .gzrc.is-one .gzrc-nums b { font-size: 25px; } .gzrc.is-one .gzrc-nums small { font-size: 13px; }
.gzrc.is-one .gzrc-eat { position: relative; padding-top: 16px; } .gzrc.is-one .gzrc-bar { grid-template-columns: 34px 4.4em minmax(0, 1fr) 48px; column-gap: 12px; font-size: 16px; font-weight: 700; } .gzrc.is-one .gzrc-bar + .gzrc-bar { margin-top: 14px; }
.gzrc.is-one .gzrc-bar .gzrc-cd { width: 32px; height: 45px; --q: 32px; } .gzrc.is-one .gzrc-bar > i { background: #ece4d5; } .gzrc.is-one .gzrc-bar b { font-size: 20px; }
.gzrc.is-one .gzrc-bar em i { position: absolute; left: 50%; bottom: calc(100% + 5px); transform: translateX(-50%); font: 400 12px/1 'GZ Serif', 'Noto Serif SC', serif; font-style: normal; color: #8a8172; white-space: nowrap; }
.gzrc.is-one .gzrc-t { grid-template-columns: 44px 3.6em minmax(0, 1fr) 36px; column-gap: 12px; min-height: 62px; padding: 0; } .gzrc.is-one .gzrc-t + .gzrc-t { border: 0; } .gzrc.is-one .gzrc-t > span:nth-child(2) { font-size: 16px; font-weight: 700; } .gzrc.is-one .gzrc-t > span small { font-weight: 400; } .gzrc.is-one .gzrc-t > b { font-size: 20px; }
.gzrc.is-one .gzrc-fc i { width: 42px; height: 42px; } .gzrc.is-one .gzrc-fc.is-2 i { width: 29px; height: 29px; } .gzrc.is-one .gzrc-fc.is-2 i + i { margin: 13px 0 0 -14px; }
.gzrc.is-one .gzrc-best .g { gap: 22px 8px; padding-top: 6px; } .gzrc.is-one .gzrc-best .g > div { gap: 8px; padding: 0; border-radius: 0; background: none; } .gzrc.is-one .gzrc-best .g i { height: 54px; } .gzrc.is-one .gzrc-best .g i > svg, .gzrc.is-one .gzrc-best .np > svg { height: 48px; } .gzrc.is-one .gzrc-best .np > svg:not(:first-child) { width: 56px; height: 56px; margin: -28px; } .gzrc.is-one .gzrc-best .g b { font-size: 23px; } .gzrc.is-one .gzrc-best .g small { font-size: 13px; }
.gzrc.is-one .gzrc-ls .gzlg-day { margin-top: 0; } .gzrc.is-one .gzrc-ls .gzlg-ul + .gzlg-day { margin-top: 18px; } .gzrc.is-one .gzrc-ls .gzrc-rk { width: 34px; } .gzrc.is-one .gzrc-ls .gzrc-rk svg { width: 30px; } .gzrc.is-one .gzrc-ls .gzrc-rk.is-pig svg { width: 34px; }
.gzrc.is-one .gzrc-st { background: #ece4d5; }
/* 勋章 */
.gzdy.is-md { height: 298px; } .gzdy.is-md .hd { right: max(22px, calc(50% - 278px)); display: flex; align-items: flex-end; justify-content: space-between; } .gzdy.is-md .sun { left: 50%; right: auto; top: 128px; width: 236px; height: 236px; margin: -118px; }
.gzdy.is-md .pk { position: absolute; left: 50%; top: 0; width: 2800px; height: 320px; margin-left: -1400px; } .gzdy.is-md .pp { position: absolute; left: calc(50% + var(--x)); width: 0; height: 0; } .gzdy.is-md .pp svg { position: absolute; }
.gzdy.is-md .mt { display: flex; align-items: center; gap: 0; min-height: 0; padding-bottom: 5px; } .gzdy.is-md .mt i { width: 14px; height: 14px; border-radius: 50%; margin-right: 6px; box-shadow: 0 0 0 1px rgba(122, 82, 40, .35); } .gzdy.is-md .mt b { margin-right: 13px; font: 700 17px/1 'GZ Num', Georgia, serif; }
.gzdy.is-md .mt b:last-child { margin-right: 0; }
.gzdy.is-md .md { --w: 82px; position: absolute; left: calc(50% + var(--x) - var(--w) / 2); top: calc(var(--y) - var(--w) - 9px); width: var(--w); height: var(--w); padding: 0; border-radius: 50%; border: 0; background: none; color: #1d1b18; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzdy.is-md .md.c { --w: 124px; } .gzdy.is-md .md span { position: relative; display: block; width: 100%; height: 100%; filter: drop-shadow(0 3px 3px rgba(90, 60, 30, .28)); } .gzdy.is-md .md span svg { display: block; width: 100%; height: 100%; } .gzdy.is-md .md:active span { transform: scale(.96); }
.gzdy.is-md .md > i { position: absolute; left: calc(50% - 2px); bottom: -12px; width: 4px; height: 20px; border-radius: 2px; background: #8a6a45; } .gzdy.is-md .md.off span { filter: none; }
.gzdy.is-md .md b { position: absolute; top: calc(100% + 24px); left: 50%; transform: translateX(-50%); font-size: 14px; line-height: 1; white-space: nowrap; } .gzdy.is-md .md.c b { top: calc(100% + 31px); font-size: 18px; letter-spacing: .04em; } .gzdy.is-md .md.off b { color: #a69c8a; }
.gzdy.is-md.is-in .md span { animation: gzonUp .55s cubic-bezier(.3, 1.3, .5, 1) backwards; } .gzdy.is-md.is-in .md.c span { animation-delay: .12s; } @keyframes gzonUp { from { transform: translateY(46px) scale(.7); opacity: 0; } }
.gzdy.is-mt .sun { left: auto; right: max(8%, calc(50% - 262px)); top: 4px; width: 104px; height: 104px; margin: 0; }
.gzdy.is-mt .md { --w: 76px; } .gzdy.is-mt .md.c { --w: 118px; } .gzdy.is-mt .md u { position: absolute; inset: 0; text-decoration: none; } .gzdy.is-mt .md u.l { transform: translate(-25%, -13%) rotate(-12deg) scale(.8); } .gzdy.is-mt .md u.r { transform: translate(25%, -13%) rotate(12deg) scale(.8); }
.gzdy.is-mt .md b { display: flex; align-items: baseline; gap: 6px; top: calc(100% + 21px); font-size: 15px; } .gzdy.is-mt .md b em { font: 700 24px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; } .gzdy.is-mt .md.c b { top: calc(100% + 27px); font-size: 18px; letter-spacing: 0; } .gzdy.is-mt .md.c b em { font-size: 30px; }
.gzrc-m.is-one .gzon-w { display: block; }
.gzon-nx { display: grid; grid-template-columns: 60px minmax(0, 1fr) auto; column-gap: 14px; align-items: center; width: 100%; padding: 2px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; } .gzon-nx > svg { display: block; width: 60px; height: 60px; }
.gzon-nx b { display: block; font-size: 17px; line-height: 1.2; } .gzon-nx small { font-size: 13px; line-height: 1.3; color: #8a8172; } .gzon-nx b + small { display: block; margin-top: 2px; text-wrap: balance; } .gzon-nx .pg { display: flex; align-items: center; gap: 9px; margin-top: 7px; } .gzon-nx .gzrc-pg { flex: 1; background: #ece4d5; } .gzon-nx .pg small { font: 700 13px/1 'GZ Num', Georgia, serif; } .gzon-nx .gzrc-rw { font-size: 17px; } .gzon-nx .gzrc-rw .gzme-coin { width: 19px; height: 19px; }
.gzrc-m.is-one .gzrc-la { display: grid; grid-template-columns: minmax(0, 1fr); gap: 26px 56px; padding: 6px 0 0; } .gzrc-m.is-one .gzrc-la .s { padding: 0; border: 0; } .gzrc-m.is-one .gzrc-la svg { width: 80px; height: 80px; } .gzrc-m.is-one .gzrc-la b { font-size: 15px; } .gzrc-m.is-one .gzrc-la small { font-size: 12px; }
.gzrc-m.is-one .gzrc-la .ln { top: 38px; right: calc(50% + 43px); width: calc(100% - 86px); background: #ece4d5; }
@media (min-width: 900px) { .gzrc-m.is-one .gzrc-la { grid-template-columns: 1fr 1fr; } }
@media (prefers-reduced-motion: reduce) { .gzdy.is-md.is-in .md span { animation: none; } }
@media (max-width: 350px) { .gzdy.is-md .md:not(.c) { --w: 70px; } .gzdy.is-mt .md:not(.c) { --w: 62px; } .gzon-nx { column-gap: 10px; } .gzon-h { letter-spacing: .2em; } .gzlg.is-one .gzlg-cats button { grid-template-columns: 32px 2.6em minmax(0, 1fr) var(--am, 70px); column-gap: 8px; } .gzrc.is-one .gzrc-bar { grid-template-columns: 32px 4.2em minmax(0, 1fr) 42px; column-gap: 9px; font-size: 15px; } .gzon-pd small { font-size: 11.5px; } .gzrc.is-one .gzrc-nums b { font-size: 21px; } }
@media (min-width: 900px) { .gzon-w { display: grid; grid-template-columns: 1fr 1fr; gap: 0 56px; align-items: start; max-width: 980px; } .gzdy.is-ridge .hd { left: max(22px, calc(50% - 468px)); } .gzdy.is-md .hd { right: max(22px, calc(50% - 468px)); }
  /* 两栏有一栏是空的时候别让另一栏孤零零靠左：战绩没几盘 → 左「名次」右「对局 + 最好成绩」；流水这段时间一笔都没有 → 「明细」占满居中 */
  .gzon-w.is-few { grid-template-rows: auto 1fr; } .gzon-w.is-few > :first-child { grid-column: 1; grid-row: 1 / span 2; } .gzon-w.is-few > .gzrc-ls { grid-column: 2; grid-row: 1; } .gzon-w.is-few > .gzrc-best { grid-column: 2; }
  .gzon-w > .gzlg-cats[hidden] + .gzlg-list { grid-column: 1 / -1; } .gzon-w > .gzlg-cats[hidden] + .gzlg-list .gzlg-lf { justify-content: center; } }
`;
  document.head.appendChild(css);
})(typeof window !== 'undefined' ? window : globalThis);
