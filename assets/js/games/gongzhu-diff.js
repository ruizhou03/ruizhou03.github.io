/* 拱猪 · 难度滑动条（window.GZDiff，预览 ?gzdf=a|b；2026-12-28 用户：想做成调「思考力度」那样的条，越往后越像在烧脑子）
 *  · 一条越往右越粗的槽，按住能拖、点哪档去哪档；拖的时候颜色、水波连着变，松手吸到最近一档
 *    入门 = 绿，几乎不动；普通 = 蓝，缓缓起伏；高手 = 红，急浪 + 金屑；大师 = 紫，浪漫出槽外 + 金色电丝往滑块里灌
 *  · 猪币没到门槛的几档：那一截是虚线空槽、档名旁挂小锁；照样能拖过去（和原来能点选一样），但拖过去的那截是灰的、不动，滑块上也是一把锁
 *  · a：上面照旧三位对手，换档时一个接一个换脸；b：滑块自己就是机器人，一路长大，不再另摆三位
 * 只在单子开着时画（换掉 / 藏起来就停）；系统设了「减少动态」只画静止的一帧。gongzhu-cover.js 调 html / mount */
(function () {
  'use strict';
  const V = (() => { const v = new URLSearchParams(location.search).get('gzdf'); return v === 'a' || v === 'b' ? v : ''; })();
  const RGB = [[74, 133, 98], [58, 98, 150], [190, 58, 44], [118, 74, 168]];
  const GOLD = '#f2bd3d', PAD = 30, OVER = 18;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mix = (p) => { const i = clamp(Math.floor(p), 0, 2), f = clamp(p - i, 0, 1); return RGB[i].map((c, j) => Math.round(c + (RGB[i + 1][j] - c) * f)); };
  const css = (c, a) => 'rgba(' + c.join(',') + ',' + (a == null ? 1 : a) + ')';
  const lite = (c, k) => c.map((x) => Math.round(x + (255 - x) * k));

  function html(o) {
    return '<div class="gzc-rooms gzdf v-' + V + '"><div class="gzdf-track" role="slider" tabindex="0" aria-label="场次" aria-valuemin="1" aria-valuemax="4">' +
      '<canvas aria-hidden="true"></canvas><i class="gzdf-knob" aria-hidden="true"><i class="gzdf-in"></i><i class="gzdf-lk">' + o.lockIc + '</i></i></div>' +
      '<div class="gzdf-labs">' + o.tiers.map(([, t], i) => '<button type="button" tabindex="-1" data-df="' + i + '" style="left:calc(' + PAD + 'px + (100% - ' + 2 * PAD + 'px) * ' + i + ' / 3)"><b>' + t + '</b><i>' + o.lockIc + '</i></button>').join('') + '</div></div>';
  }

  /* o = { tiers, value(), locked(k), face(k), lockIc, onPick(k) }；返回 { refresh } 也挂在 el._df 上 */
  function mount(el, o) {
    const track = el.querySelector('.gzdf-track'), cv = el.querySelector('canvas'), knob = el.querySelector('.gzdf-knob'), inn = knob.firstElementChild, g = cv.getContext('2d');
    const labs = [...el.querySelectorAll('[data-df]')], N = o.tiers.length;
    const idx = () => Math.max(0, o.tiers.findIndex(([k]) => k === o.value()));
    let cur = idx(), p = cur, v = 0, drag = false, free = N - 1, W = 0, H = 0, raf = 0, last = 0, ph = 0, shown = -1, glow = 0;
    const sparks = [];
    const X = (q) => PAD + (W - 2 * PAD) * q / (N - 1);

    function size() {
      const w = track.clientWidth, h = track.clientHeight + 2 * OVER, d = Math.min(3, window.devicePixelRatio || 1);
      if (!w || (w === W && h === H)) return;
      W = w; H = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0);
    }
    // 门槛：最多够到第几档（从左往右数，中间断了就停）
    function refresh() {
      free = 0; while (free < N - 1 && !o.locked(o.tiers[free + 1][0])) free++;
      labs.forEach((b, i) => b.classList.toggle('is-lock', i > free));
      cur = idx(); paintStop(true); kick();
    }
    function paintStop(quiet) {
      const lock = cur > free;
      labs.forEach((b, i) => b.classList.toggle('is-on', i === cur));
      el.classList.toggle('is-off', lock);
      el.dataset.t = o.tiers[cur][0];
      track.setAttribute('aria-valuenow', cur + 1);
      track.setAttribute('aria-valuetext', o.tiers[cur][1] + (lock ? '，未到门槛' : ''));
      if (V === 'b' && shown !== cur) {
        inn.innerHTML = o.face(o.tiers[cur][0]);
        if (!quiet && !reduce() && inn.animate) inn.animate([{ transform: 'scale(.72) rotate(' + (cur > shown ? -14 : 14) + 'deg)' }, { transform: 'scale(1.1)', offset: 0.55 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
      }
      shown = cur;
    }
    function pick(i) {
      if (i === cur) return;
      cur = i; glow = 1; o.onPick(o.tiers[i][0]); paintStop();
    }

    /* ── 画 ── */
    const half = (x) => 4.5 + 8.5 * clamp(x / W, 0, 1);   // 槽的半高：左细右粗
    function wedge(x0, x1) {
      const c = H / 2, a = half(x0), b = half(x1);
      g.beginPath(); g.moveTo(x0, c - a); g.lineTo(x1, c - b);
      g.arc(x1, c, b, -Math.PI / 2, Math.PI / 2); g.lineTo(x0, c + a); g.arc(x0, c, a, Math.PI / 2, Math.PI * 1.5); g.closePath();
    }
    function draw() {
      const c = H / 2, L = 13, R = W - 15, kx = X(p), end = kx + (R + half(R) - kx) * clamp((p - N + 1.35) / 0.35, 0, 1),   // 拖到最后一档：把滑块右边剩的那一小截也填满
         fx = X(free), e = Math.min(p, free), col = mix(e), t01 = e / (N - 1);
      g.clearRect(0, 0, W, H);
      // 空槽：够得着的一截是实的，够不着的一截是虚线
      wedge(L, R); g.fillStyle = '#e4dccb'; g.fill();
      if (free < N - 1) {
        g.save(); wedge(L, R); g.clip(); g.fillStyle = '#f3eee3'; g.fillRect(fx, 0, W, H); g.restore();
        g.save(); g.beginPath(); g.rect(Math.max(fx, end), 0, W, H); g.clip(); wedge(L, R); g.setLineDash([4, 4]); g.lineWidth = 1.4; g.strokeStyle = '#b3ab9e'; g.stroke(); g.restore();
      }
      if (kx > fx + 1) {   // 拖进够不着的一截：灰的，不起浪
        g.save(); g.beginPath(); g.rect(fx, 0, end - fx, H); g.clip(); wedge(L, R); g.fillStyle = '#c4bcae'; g.fill(); g.restore();
      }
      // 浪：三层，越往右、档位越高浪越大；最外层在大师档会漫出槽外
      const ex = Math.min(kx, fx), amp = 0.3 + 1.6 * t01 + 7.6 * t01 * t01 * t01, len = 74 - 22 * t01;
      if (free === N - 1 && end > kx) { g.save(); g.beginPath(); g.rect(kx, 0, W, H); g.clip(); wedge(L, R); g.fillStyle = css(col); g.fill(); g.restore(); }
      const layer = (k, fill, a, sh) => {
        const y = (x, s) => { const w = clamp((x - L) / 40, 0, 1) * (0.35 + 0.65 * clamp((x - L) / Math.max(60, ex - L), 0, 1)) * (0.25 + 0.75 * clamp((ex - x) / 34, 0, 1)), h = half(x);
          return c + s * (h * k + a * w * (Math.sin(x / len * 6.283 - ph * 1.0 + sh + (s > 0 ? 1.9 : 0)) * 0.6 + Math.sin(x / (len * 0.53) * 6.283 - ph * 1.5 + sh * 2.1) * 0.3)); };
        g.beginPath(); g.moveTo(L, c - half(L) * k);
        for (let x = L; x <= ex; x += 3) g.lineTo(x, y(x, -1));
        g.lineTo(ex, y(ex, -1)); g.lineTo(ex, y(ex, 1));
        for (let x = ex; x >= L; x -= 3) g.lineTo(x, y(x, 1));
        g.arc(L, c, half(L) * k, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fillStyle = fill; g.fill();
      };
      if (t01 > 0.02) layer(1.0 + 0.16 * t01, css(lite(col, 0.45), 0.55), amp * 1.25, 2.4);
      layer(1, css(col), amp * 0.8, 0);
      if (t01 > 0.02) layer(0.5, css(lite(col, 0.28), 0.9), amp * 0.75, 4.1);
      // 高手起有金屑，大师再加两根电丝
      const zap = clamp((e - 2.2) / 0.8, 0, 1);
      if (zap > 0) for (let j = 0; j < 2; j++) {
        const from = L + (ex - L) * 0.15, fade = (rgb) => { const q = g.createLinearGradient(from, 0, from + 90, 0); q.addColorStop(0, 'rgba(' + rgb + ',0)'); q.addColorStop(1, 'rgba(' + rgb + ',1)'); return q; };
        g.beginPath();
        for (let x = from; x <= ex; x += 7) {
          const w = clamp((x - from) / 60, 0, 1), y = c + w * half(x) * (0.55 * Math.sin(x / 17 - ph * 2.3 + j * 2.6) + 0.42 * Math.sin(x / 5.3 + Math.floor(ph * 3 + j) * 1.7));
          if (x === from) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.lineWidth = j ? 1.2 : 1.9; g.lineJoin = 'round'; g.strokeStyle = fade(j ? '255,240,200' : '242,189,61'); g.globalAlpha = j ? 0.8 * zap : zap; g.stroke(); g.globalAlpha = 1;
      }
      for (const s of sparks) {
        const a = Math.min(1, s.t * 6) * clamp((ex - s.x) / 26, 0, 1);
        if (a <= 0) continue;
        g.save(); g.globalAlpha = a; g.translate(s.x, c + s.y * half(s.x)); g.rotate(0.785); g.fillStyle = s.c; g.fillRect(-s.r, -s.r, 2 * s.r, 2 * s.r); g.restore();
      }
      // 每一档的刻度
      for (let i = 0; i < N; i++) { g.beginPath(); g.arc(X(i), c, 2.4, 0, 7); g.fillStyle = X(i) < kx ? 'rgba(255,253,248,.75)' : '#a79e8e'; g.fill(); }
      // 滑块背后一圈：换档时荡开一下，大师档一直有一圈浅浅的
      const kr = knob.offsetWidth / 2 * (V === 'b' ? 0.8 + 0.2 * p / 3 : 1), on = p <= free + 0.5;
      if (on && zap > 0) { g.beginPath(); g.arc(kx, c, kr + 3.5 + 1.8 * Math.sin(ph * 0.9), 0, 7); g.fillStyle = 'rgba(242,189,61,' + 0.42 * zap + ')'; g.fill(); }
      if (on && glow > 0.02) { g.beginPath(); g.arc(kx, c, kr + (1 - glow) * (6 + 8 * t01), 0, 7); g.lineWidth = 2.5 * glow; g.strokeStyle = css(col, glow * 0.8); g.stroke(); }
      knob.style.transform = 'translate(' + kx.toFixed(2) + 'px,-50%) translateX(-50%)' + (V === 'b' ? ' scale(' + (0.8 + 0.2 * p / 3).toFixed(3) + ')' : '');
      (el.parentNode || el).style.setProperty('--df', cur > free ? '#a79e8e' : css(col));
    }
    function frame(now) {
      raf = 0;
      if (!el.isConnected || !el.offsetParent) return;   // 单子收了 / 重画了：停
      size();
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now;
      if (!drag) {   // 松手：弹簧吸到这一档
        v += ((cur - p) * 260 - v * 27) * dt; p += v * dt;
        if (Math.abs(cur - p) < 0.002 && Math.abs(v) < 0.02) { p = cur; v = 0; }
      }
      const e = Math.min(p, free);
      ph += dt * (0.9 + 1.2 * e + 0.62 * e * e);
      glow = Math.max(0, glow - dt * 2.2);
      const rate = e < 1.5 ? 0 : (e - 1.5) * 14;   // 每秒几粒金屑
      if (Math.random() < rate * dt) sparks.push({ x: 20 + Math.random() * X(e) * 0.6, y: Math.random() * 2 - 1, r: 1 + Math.random() * 1.1, s: 60 + 60 * e * Math.random(), t: 0, c: Math.random() < 0.65 ? GOLD : '#fff6dc' });
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t += dt; s.x += s.s * dt; s.y *= 1 - 0.5 * dt; if (s.x > X(e)) sparks.splice(i, 1); }
      draw(); raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (reduce()) { size(); if (!drag) p = cur; if (W) draw(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    /* ── 手指 / 键盘 ── */
    let id = null, off = 0, moved = false;
    const at = (e) => { const r = track.getBoundingClientRect(); return clamp((e.clientX - r.left - PAD) / (r.width - 2 * PAD) * (N - 1), 0, N - 1); };
    track.addEventListener('pointerdown', (e) => {
      e.stopPropagation();   // 单子自己听着往下拖收起，别让它也动
      if (id != null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      id = e.pointerId; moved = false;
      const q = at(e); off = Math.abs(q - p) < 0.35 ? p - q : 0;   // 按在滑块上：不跳到指尖正下方
      try { track.setPointerCapture(id); } catch (_) { /* ignore */ }
      drag = true; v = 0; el.classList.add('is-drag');
      if (!off) { drag = false; pick(Math.round(q)); }
      kick();
    });
    track.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (!moved && Math.abs(at(e) + off - p) < 0.02) return;
      moved = drag = true; p = clamp(at(e) + off, 0, N - 1);
      const n = Math.round(p); if (n !== cur && Math.abs(p - n) < 0.42) pick(n);   // 正中间留一点死区，手停在两档之间不来回跳
      kick();
    });
    const up = (e) => { if (e.pointerId !== id) return; id = null; drag = false; el.classList.remove('is-drag'); kick(); };
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    track.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -9, End: 9 }[e.key];
      if (!d) return;
      e.preventDefault(); pick(clamp(cur + d, 0, N - 1)); kick();
    });
    labs.forEach((b, i) => b.addEventListener('click', () => { pick(i); kick(); }));
    if (window.ResizeObserver) new ResizeObserver(() => { if (el.isConnected) { size(); kick(); } }).observe(track);
    el._df = { refresh };
    refresh();
    return el._df;
  }
  window.GZDiff = { V, html, mount };
})();
