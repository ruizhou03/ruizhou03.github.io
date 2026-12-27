/* 百变小咪 · 小鱼干动画（window.ZhamaoWalletFx，2026-11-22 第二轮）
 * 用户：鱼不能直勾勾地走直线，要灵动；开局得先放完扣票再进牌桌，不能有东西卡在新页面里；签到要马上有反应、鱼飞进档案里的余额。
 * 所以这里是一个小引擎：
 *   - 一个时钟驱动所有动画（平时跟 requestAnimationFrame 走；预览录屏时可以切成手动时钟一帧帧拨，见 manual / setTime）
 *   - 鱼：沿一条弯的贝塞尔曲线游（每条往不同一侧拱）+ 一路左右摆尾、身子跟着前进方向转，起跳弹一下、落点缩进去
 *   - 门票：从小鱼干里弹出来，像纸片一样边飘边晃落到「开始」键上，盖下去
 *   - 数字：从旧数滚到新数，加绿、减红
 *   - cancelAll：换页面（开局、开档案、关档案）时一次收干净，不留半截动画
 * 都在一层 position:fixed 的 .zmwfx 里，pointer-events:none，不挡任何点击。系统开了「减少动态效果」就直接跳到结果。 */
(function (root) {
  'use strict';
  let manual = false, mt = 0, speed = 1, raf = 0;
  const jobs = new Set();
  const now = () => (manual ? mt : performance.now());
  const reduce = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function stepJob(j, t) {
    const k = Math.max(0, Math.min(1, (t - j.t0) / j.dur));
    if (t < j.t0) return;
    if (!j.begun) { j.begun = true; if (j.begin) j.begin(); }
    j.frame(k);
    if (k >= 1) { jobs.delete(j); j.resolve(); }
  }
  function loop() {
    raf = 0;
    if (manual) return;
    const t = now();
    for (const j of Array.from(jobs)) stepJob(j, t);
    if (jobs.size) raf = requestAnimationFrame(loop);
  }
  /* 一段动画：dur 毫秒，frame(k) 每帧拿到 0..1；delay 毫秒后开始。返回 Promise（放完 / 被收掉都会 resolve） */
  function tween(dur, frame, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const j = { t0: now() + (opts.delay || 0) / speed, dur: Math.max(1, dur / speed), frame, begin: opts.begin, resolve, begun: false };
      jobs.add(j);
      if (manual) stepJob(j, mt);
      else if (!raf) raf = requestAnimationFrame(loop);
    });
  }
  function cancelAll() {
    for (const j of Array.from(jobs)) { jobs.delete(j); j.resolve(); }
    const l = document.querySelector('.zmwfx');
    if (l) l.innerHTML = '';
  }
  // 预览 / 录屏用：手动时钟
  function setManual(on) { manual = !!on; mt = performance.now(); if (!on && jobs.size && !raf) raf = requestAnimationFrame(loop); }
  function setTime(ms) { mt = ms; for (const j of Array.from(jobs)) stepJob(j, mt); }
  function advance(ms) { setTime(mt + ms); }

  // ── 工具 ──
  const ease = {
    outCubic: (k) => 1 - Math.pow(1 - k, 3),
    inOutSine: (k) => -(Math.cos(Math.PI * k) - 1) / 2,
    outBack: (k) => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function bez(p0, p1, p2, p3, u) {
    const a = 1 - u;
    return { x: a * a * a * p0.x + 3 * a * a * u * p1.x + 3 * a * u * u * p2.x + u * u * u * p3.x, y: a * a * a * p0.y + 3 * a * a * u * p1.y + 3 * a * u * u * p2.y + u * u * u * p3.y };
  }
  function layer() {
    let l = document.querySelector('.zmwfx');
    if (!l) {
      l = document.createElement('div');
      l.className = 'zmwfx';
      l.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:var(--zmz-fly,500);overflow:hidden';   // 飞行层：压在所有弹层上面（层级表见 zhamao.css 顶上 --zmz-*）——2026-11-23 录屏：95 时鱼在弹窗底下游；12-26 以前 130 时鱼在商店（2147483000）底下
      document.body.appendChild(l);
    }
    return l;
  }
  const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const fmt = (x) => Math.round(Math.abs(x)).toLocaleString('en-US');

  /* 小鱼干进出的声音（2026-12-01 用户）：余额数字一滚就响——往上 = 得（≥2000 用大的那声），往下 = 花；结算输掉的那笔调用处传 snd:'fishloss'，snd:false 不出声。
   * 同一笔常常两处数字一起滚（档案大数字 + 顶栏胶囊、商店 + 左上角）：同方向 0.3 秒内只响一次。音效开关由 ZhamaoAudio 自己管 */
  let chAt = 0, chDir = 0;
  function chime(from, to, snd, delay) {
    const d = to - from, A = root.ZhamaoAudio;
    if (snd === false || !d || !A || !A.sfx) return;
    const dir = d > 0 ? 1 : -1, t = Date.now();
    if (dir === chDir && t - chAt < 300) return;
    chAt = t; chDir = dir;
    try { A.sfx(typeof snd === 'string' ? snd : d > 0 ? (d >= 2000 ? 'fishbig' : 'fishup') : 'fishpay', delay || 0); } catch (_) { /* 没声音不碍事 */ }
  }
  /* 滚动时写一个数：外框只许变宽、不许忽宽忽窄（这套字体的「1」比「0」窄三成，一帧一个数，胶囊的边左右抖；2026-12-27 刁钻测试），停下不到半秒再收回正好的宽度 */
  function put(el, text) {
    el.textContent = text;
    const w = el.offsetWidth; if (w) el.style.minWidth = w + 'px';
    clearTimeout(el.__zmwW); el.__zmwW = setTimeout(() => { el.style.minWidth = ''; }, 450);
  }
  /* 数字滚动：el 从 from 滚到 to（加绿、减红，放完回原色） */
  function roll(el, from, to, dur, opts) {
    if (!el) return Promise.resolve();
    const fmtFn = (opts && opts.fmt) || fmt;
    chime(from, to, opts && opts.snd, opts && opts.delay);
    if (reduce()) { el.textContent = fmtFn(to); return Promise.resolve(); }
    const cls = to >= from ? 'zmwfx-up' : 'zmwfx-down';
    // 同一个数字上新滚的接管旧的（2026-11-23 录屏：救济进账和扣门票两段同时滚一个数，来回打架）
    const tok = {}; el.__zmwRoll = tok; el.__zmwGain = null;
    el.classList.remove('zmwfx-up', 'zmwfx-down');
    el.classList.add(cls);
    return tween(dur, (k) => { if (el.__zmwRoll === tok) put(el, fmtFn(from + (to - from) * ease.outCubic(k))); }, opts).then(() => {
      if (el.__zmwRoll !== tok) return;
      el.textContent = fmtFn(to);
      setTimeout(() => el.classList.remove(cls), manual ? 0 : 420 / speed);
    });
  }

  /* 一条鱼（现在是一枚金币）从 a 游到 b（屏幕坐标）。side = ±1 往哪边拱；返回落地时 resolve 的 Promise */
  function fish(svg, a, b, opts) {
    opts = opts || {};
    const el = document.createElement('span');
    const size = opts.size || 30;
    // 金币（2026-12-26 小鱼干改金币）：圆的，直径取原来小鱼宽度的 0.72；一路翻着转（不再像鱼那样摆尾、按航向抬头）
    const coin = /zc-b/.test(svg), cw = coin ? Math.round(size * 0.72) : size, ch = coin ? cw : Math.round(size * 0.64);
    el.style.cssText = 'position:fixed;left:0;top:0;width:' + cw + 'px;height:' + ch + 'px;margin:' + -Math.round(ch / 2) + 'px 0 0 ' + -Math.round(cw / 2) + 'px;opacity:0;will-change:transform';
    el.innerHTML = svg;
    const s = el.firstElementChild; if (s) { s.style.width = '100%'; s.style.height = '100%'; s.style.display = 'block'; }
    layer().appendChild(el);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    // 弧往屏幕里面拱（2026-11-22 录屏发现：往外拱的那条会游出屏幕左边），每条拱的大小不一样，一群鱼像扇子一样散开又收拢
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, W0 = innerWidth, H0 = innerHeight;
    if (nx * (W0 / 2 - mid.x) + ny * (H0 / 2 - mid.y) < 0) { nx = -nx; ny = -ny; }
    const bulge = len * (opts.bulge != null ? opts.bulge : 0.12 + rnd() * 0.3);
    const lift = opts.lift != null ? opts.lift : -40;
    const clamp = (p) => ({ x: Math.max(18, Math.min(W0 - 18, p.x)), y: Math.max(18, Math.min(H0 - 18, p.y)) });
    const p1 = clamp({ x: a.x + dx * 0.25 + nx * bulge, y: a.y + dy * 0.25 + ny * bulge + lift });
    const p2 = clamp({ x: a.x + dx * 0.75 + nx * bulge * 0.7, y: a.y + dy * 0.75 + ny * bulge * 0.7 });
    // 朝向一趟只定一次（往右游就整条翻过来脸朝右），之后只在 ±45° 里仰头低头——不会半路突然翻面（2026-11-23 真渲染录屏：±70° 往上游时几乎竖着，像在爬不像在游）
    const faceRight = Math.abs(dx) > 4 ? dx > 0 : nx > 0;
    const wig = 6 + rnd() * 5, wigHz = 2.2 + rnd() * 0.8, swish = 12, swishHz = 5 + rnd() * 2;
    const pop = 0.14;   // 前 14%：原地「啵」地冒出来
    let last = a, relHead = 0;
    const flips = 1.5 + rnd(), tilt = (rnd() - 0.5) * 30;   // 金币：一趟翻 1.5–2.5 圈，落地前停在正面
    return tween(opts.dur || 760, (k) => {
      let p, sc, op = 1, ang = 0;
      if (k < pop) {
        const q = k / pop;
        p = { x: a.x, y: a.y - 8 * Math.sin(q * Math.PI) };
        sc = 0.4 + 0.75 * ease.outBack(q); op = Math.min(1, q * 2);
        ang = Math.sin(q * Math.PI * 4) * 12;
      } else {
        const q = (k - pop) / (1 - pop), u = ease.inOutSine(q);
        const c = bez(a, p1, p2, b, u);
        const w = Math.sin(q * Math.PI * 2 * wigHz) * wig * (1 - q);   // 一路左右摆着游，越近越稳
        p = { x: c.x + nx * w, y: c.y + ny * w };
        const vx = p.x - last.x, vy = p.y - last.y;
        if (Math.abs(vx) + Math.abs(vy) > 0.01) {
          let head = Math.atan2(vy, vx) * 180 / Math.PI;           // 朝右为 0
          if (!faceRight) head = ((head + 360) % 360) - 180;         // 朝左为 0
          if (head > 180) head -= 360; if (head < -180) head += 360;
          relHead = Math.max(-45, Math.min(45, head));
        }
        ang = relHead + Math.sin(q * Math.PI * 2 * swishHz) * swish * (1 - q * 0.6);
        sc = q > 0.82 ? 1 - (q - 0.82) / 0.18 * 0.55 : 1;
        op = q > 0.9 ? 1 - (q - 0.9) / 0.1 : 1;
      }
      last = p;
      if (coin) {
        let fx = 1;
        if (k >= pop) { const q = (k - pop) / (1 - pop); fx = Math.cos(ease.inOutSine(Math.min(1, q / 0.85)) * Math.PI * 2 * Math.round(flips)); if (Math.abs(fx) < 0.12) fx = fx < 0 ? -0.12 : 0.12; }
        el.style.opacity = op.toFixed(3);
        el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + (k < pop ? ang : tilt * (1 - k)).toFixed(1) + 'deg) scale(' + (sc * fx).toFixed(3) + ',' + sc.toFixed(3) + ')';
        return;
      }
      // 鱼图是脸朝左画的：往右游的整条左右翻过来（先翻再转）。两种朝向下，转角都 = 相对朝向的航向角（屏幕坐标顺时针为正）
      const rot = ang;
      el.style.opacity = op.toFixed(3);
      el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + rot.toFixed(1) + 'deg) scale(' + (faceRight ? -sc : sc).toFixed(3) + ',' + sc.toFixed(3) + ')';
    }, { delay: opts.delay }).then(() => el.remove());
  }

  /* 一串鱼从 from（点 / 元素）游进 to（元素），第一条到了 onLand()（数字开始滚、目标弹一下） */
  function school(svg, from, toEl, n, opts) {
    opts = opts || {};
    if (reduce() || !toEl) { if (opts.onLand) opts.onLand(); return Promise.resolve(); }
    const tr = toEl.getBoundingClientRect(), b = opts.toPoint || { x: tr.left + Math.min(22, tr.width / 2), y: tr.top + tr.height / 2 };
    const a0 = from.getBoundingClientRect ? center(from.getBoundingClientRect()) : from;
    let landed = false;
    const all = [];
    for (let i = 0; i < n; i++) {
      const a = { x: a0.x + (rnd() - 0.5) * (opts.spread || 60), y: a0.y + (rnd() - 0.5) * (opts.spread || 60) * 0.5 };
      all.push(fish(svg, a, b, { delay: i * (opts.gap || 80), bulge: 0.1 + (i / Math.max(1, n - 1)) * 0.3, dur: (opts.dur || 760) + rnd() * 120, size: opts.size, lift: opts.lift }).then(() => {
        if (!landed) { landed = true; if (opts.onLand) opts.onLand(); }
        if (!opts.noBump) bump(toEl);
      }));
    }
    return Promise.all(all);
  }
  /* ── 加小鱼干统一一套（2026-12-26，拱猪经验 U2，照拱猪 gongzhu-me-pv.js flyGain 的手感）──
   * 签到、任务、救济、兑换码、勋章、结算、回主页面进账……凡是「加」都走这里；扣钱各自保持原来的飞法（拱猪 12-25 用户试过统一，嫌扣钱太快）。
   *   源头一压一弹（kick），弹起来那一刻鱼一条条飞出（GAP 毫秒一条）：先往上冲再拐向余额，一出来就猛加速、之后只快不慢，到余额时最快；
   *   每落一条，余额弹一下、数字滚一截（N 条落完正好到新数）；最后一条落下，落点闪一圈金光。
   * gain(src, toEl, a, b, opts)：src = 元素或 {x,y}；toEl = 鱼落进哪（余额胶囊 / 数字）；a → b = 显示的余额从几到几。
   *   opts.nums：跟着一截截滚的数字元素（一个或数组；同一笔两处显示时都给）；opts.toPoint：落点（默认 toEl 左边那条鱼的位置）；
   *   opts.size：鱼多大；opts.snd：同 roll；opts.onLand：第一条落下；opts.noBump：落下时 toEl 不弹；opts.n：几条（默认 count）。
   * 放完（最后一截数字滚完）resolve。 */
  const KICK = 105, GAP = 45;
  const count = (amt) => (Math.abs(amt) >= 5000 ? 8 : 5);
  function kick(el) {
    if (!el || !el.isConnected || !el.getBoundingClientRect().width) return;
    // 用 scale 单独属性，不碰元素自己的 transform（居中用的 translate 等）
    const K = [[1, 1], [1.12, 0.78], [0.93, 1.15], [1.03, 0.97], [1, 1]], T = [0, 0.27, 0.46, 0.74, 1];
    if (!el.style.transformOrigin) el.style.transformOrigin = '50% 100%';
    tween(KICK / 0.3, (k) => {
      let i = 0; while (i < 3 && k > T[i + 1]) i++;
      const u = ease.inOutSine((k - T[i]) / (T[i + 1] - T[i])), x = K[i][0] + (K[i + 1][0] - K[i][0]) * u, y = K[i][1] + (K[i + 1][1] - K[i][1]) * u;
      el.style.scale = k >= 1 ? '' : x.toFixed(3) + ' ' + y.toFixed(3);
    });
  }
  function glint(p) {
    const g = document.createElement('i');
    g.style.cssText = 'position:fixed;left:' + (p.x - 18).toFixed(1) + 'px;top:' + (p.y - 18).toFixed(1) + 'px;width:36px;height:36px;border-radius:50%;box-shadow:0 0 0 2px rgba(233,200,106,.95),0 0 12px 3px rgba(240,200,90,.7);opacity:0';
    layer().appendChild(g);
    tween(520, (k) => { g.style.opacity = (k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8).toFixed(3); g.style.transform = 'scale(' + (0.4 + 0.9 * ease.outCubic(k)).toFixed(3) + ')'; }).then(() => g.remove());
  }
  // 速度 = 1 − VA·e^(−q/VT) + VB·q：头两成时间里从三成半提到九成多，后面接着慢慢加（拱猪同一组数）
  const VA = 0.65, VT = 0.13, VB = 0.55;
  const run = (q) => q - VA * VT * (1 - Math.exp(-q / VT)) + VB * q * q / 2, RUN1 = run(1);
  function gainFish(svg, p, t, size, delay) {
    const el = document.createElement('span');
    const coin = /zc-b/.test(svg), cw = coin ? Math.round(size * 0.72) : size, ch = coin ? cw : Math.round(size * 0.64);   // 金币是圆的（2026-12-26）
    el.style.cssText = 'position:fixed;left:0;top:0;width:' + cw + 'px;height:' + ch + 'px;margin:' + -Math.round(ch / 2) + 'px 0 0 ' + -Math.round(cw / 2) + 'px;opacity:0;will-change:transform';
    el.innerHTML = svg;
    const s = el.firstElementChild; if (s) { s.style.width = '100%'; s.style.height = '100%'; s.style.display = 'block'; }
    layer().appendChild(el);
    const dx = t.x - p.x, dy = t.y - p.y, D = Math.hypot(dx, dy) || 1;
    // 弧线的拐点在源头正上方：先往上冲，再拐向余额；余额越在旁边（不在上头）弧越平，不然先冲出卡片；左右几条轻轻张开、到余额收拢
    const side = 1 - Math.max(0, -dy) / D;
    const cx = p.fan + dx * 0.4 * side + (rnd() - 0.5) * 6, cy = -Math.min(170, D * (0.48 - 0.28 * side) - Math.min(0, dy) * 0.4 * side);
    const at = (u) => [2 * u * (1 - u) * cx + u * u * dx, 2 * u * (1 - u) * cy + u * u * dy];
    const L = [0]; for (let k = 1; k <= 40; k++) { const m = at((k - 1) / 40), n = at(k / 40); L.push(L[k - 1] + Math.hypot(n[0] - m[0], n[1] - m[1])); }
    const dur = Math.min(330 + Math.min(130, D * 0.2), 180 + D * 0.7);
    const faceRight = Math.abs(dx) > 4 ? dx > 0 : cx > 0;   // 鱼图脸朝左：往右飞整条翻过来，一趟只翻一次
    const swishHz = 4 + rnd() * 1.5, ph = rnd() * 6.28;
    const spins = 1 + (rnd() < 0.5 ? 1 : 0), tilt = (rnd() - 0.5) * 24;
    let j = 0;
    return tween(dur, (q) => {
      const go = (run(q) / RUN1) * L[40];
      while (j < 39 && L[j + 1] < go) j++;
      while (j > 0 && L[j] > go) j--;
      const u = Math.min(1, (j + (go - L[j]) / Math.max(1e-6, L[j + 1] - L[j])) / 40), xy = at(u);
      const tx = (1 - u) * cx + u * (dx - cx), ty = (1 - u) * cy + u * (dy - cy);
      let head = Math.atan2(ty, tx) * 180 / Math.PI;
      if (!faceRight) head = ((head + 360) % 360) - 180;
      if (head > 180) head -= 360; if (head < -180) head += 360;
      const ang = Math.max(-45, Math.min(45, head)) + Math.sin(q * Math.PI * 2 * swishHz + ph) * 10 * (1 - q);   // 摆尾，越近越稳
      const sc = 0.45 + 0.7 * Math.sin(Math.min(1, q * dur / 90) * Math.PI / 2) - 0.5 * u * u;
      el.style.opacity = (q < 0.04 ? q / 0.04 : q > 0.94 ? Math.max(0.2, 1 - (q - 0.94) / 0.06 * 0.8) : 1).toFixed(3);
      if (coin) {   // 金币：一路翻着飞（左右压扁再弹开），不按航向抬头摆尾；到余额前翻回正面
        let fx = Math.cos(Math.min(1, u / 0.9) * Math.PI * 2 * spins); if (Math.abs(fx) < 0.12) fx = fx < 0 ? -0.12 : 0.12;
        el.style.transform = 'translate(' + (p.x + xy[0]).toFixed(1) + 'px,' + (p.y + xy[1]).toFixed(1) + 'px) rotate(' + (tilt * (1 - u)).toFixed(1) + 'deg) scale(' + (sc * fx).toFixed(3) + ',' + sc.toFixed(3) + ')';
        return;
      }
      el.style.transform = 'translate(' + (p.x + xy[0]).toFixed(1) + 'px,' + (p.y + xy[1]).toFixed(1) + 'px) rotate(' + ang.toFixed(1) + 'deg) scale(' + (faceRight ? -sc : sc).toFixed(3) + ',' + sc.toFixed(3) + ')';
    }, { delay }).then(() => el.remove());
  }
  // 数字一截截追：每落一条把目标推高一截，显示值从眼下的数滚过去（同一个数字上新滚的接管旧的，和 roll 一个规矩）
  function chunk(el, v0, v1, fmtFn) {
    const tok = {}; el.__zmwRoll = tok;
    el.classList.remove('zmwfx-down'); el.classList.add('zmwfx-up');
    return tween(280, (k) => { if (el.__zmwRoll === tok) { const v = v0 + (v1 - v0) * ease.outCubic(k); el.__zmwV = v; put(el, fmtFn(v)); } }).then(() => tok);
  }
  function gain(svg, src, toEl, a, b, opts) {
    opts = opts || {};
    const nums = [].concat(opts.nums || []).filter(Boolean), fmtFn = opts.fmt || fmt;
    const fin = () => { nums.forEach((el) => { el.__zmwRoll = {}; el.textContent = fmtFn(b); }); };
    if (reduce() || !toEl || !toEl.isConnected || !(b > a)) {
      chime(a, b, opts.snd); fin(); if (opts.onLand) opts.onLand();
      nums.forEach((el) => { if (b > a && !reduce()) { el.classList.add('zmwfx-up'); setTimeout(() => el.classList.remove('zmwfx-up'), 420); } });
      return Promise.resolve();
    }
    const N = Math.max(1, opts.n || count(b - a)), size = opts.size || 26;
    const tr = toEl.getBoundingClientRect(), t = opts.toPoint || { x: tr.left + Math.min(22, tr.width / 2), y: tr.top + tr.height / 2 };
    const isEl = !!(src && src.getBoundingClientRect);
    const r0 = isEl ? src.getBoundingClientRect() : null, c0 = isEl ? center(r0) : src;
    const w0 = isEl ? Math.max(0, r0.width - size) * 0.35 : 30;
    const FAN = [0, -1, 1, -0.5, 0.5, -0.8, 0.8, 0.2];
    if (isEl && opts.kick !== false) kick(src);
    /* own：这一串金币管着这个数。飞到一半又有新的来改它（扣门票、服务器说的不一样），后落下的几枚就不许再往上加，
     * 原来会接着加到老的那个数、停在那儿（2026-12-27 刁钻测试第三十四轮） */
    const own = { to: b };
    nums.forEach((el) => { el.__zmwRoll = {}; el.__zmwGain = own; el.__zmwV = a; el.textContent = fmtFn(a); });
    let landed = 0, lastTok = null;
    const all = [];
    for (let i = 0; i < N; i++) {
      const f = FAN[i % 8], p = { x: c0.x + f * Math.min(24, w0), y: c0.y, fan: f * 16 };
      all.push(gainFish(svg, p, t, size, KICK + i * GAP).then(() => {
        landed++;
        if (landed === 1) { chime(a, b, opts.snd); if (opts.onLand) opts.onLand(); }
        if (!opts.noBump) bump(toEl);
        const v1 = a + (b - a) * landed / N;
        const ps = nums.filter((el) => el.__zmwGain === own).map((el) => chunk(el, el.__zmwV != null ? el.__zmwV : a, v1, fmtFn).then((tok) => ({ el, tok })));
        if (landed === N) { glint(t); lastTok = Promise.all(ps); }
      }));
    }
    return Promise.all(all).then(() => lastTok).then((rs) => {
      nums.forEach((el) => { if (el.__zmwGain === own) el.__zmwGain = null; });
      (rs || []).forEach(({ el, tok }) => {
        if (el.__zmwRoll !== tok) return;
        el.textContent = fmtFn(b);
        setTimeout(() => el.classList.remove('zmwfx-up'), manual ? 0 : 420 / speed);
      });
    });
  }
  /* 直接摆一个数，不滚。正有一串金币往上飞、飞完就是这个数：不动它；要不然把还没落的那几枚一起停掉 */
  function set(el, v) {
    if (el.__zmwGain && el.__zmwGain.to === v) return;
    el.__zmwRoll = el.__zmwGain = null; el.classList.remove('zmwfx-up', 'zmwfx-down');
    el.textContent = fmt(v);
  }
  function bump(el) {
    if (!el || reduce()) return;
    // 小东西（左上角余额）弹得明显；整行宽的按钮（「开始」）只轻轻一顿——2026-11-23 录屏：12% 撑得比底下的单子还宽
    const amp = el.getBoundingClientRect().width > 160 ? 0.03 : 0.12;
    tween(240, (k) => { el.style.transform = 'scale(' + (1 + amp * Math.sin(k * Math.PI)).toFixed(3) + ')'; }).then(() => { el.style.transform = ''; });
  }

  root.ZhamaoWalletFx = { tween, roll, put, set, fish, school, gain, count, kick, bump, cancelAll, setManual, setTime, advance, setSpeed: (x) => { speed = Math.max(0.05, x || 1); }, speed: () => speed, busy: () => jobs.size > 0, reduce };
})(window);
