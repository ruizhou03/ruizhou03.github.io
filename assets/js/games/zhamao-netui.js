/* 百变小咪 · 网络慢 / 断线 / 出错时的小零件（2026-12-01 用户定稿）
 *
 * 用户要的是「融合式」：不弹系统味的框、尽量不出字，靠图形和动画说话。这里放几样到处要用的东西：
 *   yarn()    一根带微弯的红毛线 + 滚着走的毛线团（进度条）。慢了：团放慢、底下淡入「信号 + 重试圆键」；
 *             断了：整根线松下来、带着团一起垂下去（线头始终接在团上——用户：线和团要一体，不能线在后面追团）
 *   cover()   把加载页那条细进度条换成 yarn（照旧读 .zm-cover-load i 的 scaleX，所以 zhamao.js / 守门脚本不用改写法）
 *   botCat()  机器猫找信号：天线顶上的小红球 = 信号最底下一格（亮着），上面三道弧暗着；最里一道偶尔闪一下，
 *             胡子、旁边的毛线团跟着一起动（用户选方案甲：机器猫 + 毛线团）
 *   ICON      信号（一点 + 三道弧 = 四格）、断线、重试（290° 圆弧 + 实心箭头）、主页、链接、云、对勾……
 * 这个文件排在最前面加载（加载页守门要用），不依赖别的游戏脚本。
 */
(function (root) {
  'use strict';
  if (root.ZhamaoNetUI) return;
  const SEAL = '#b4392c', NAVY = '#2f4a6d', INK = '#1d1b18', CREAM = '#fbf6ec', BOT = '#3d5878', RED = '#d6483c', GOOD = '#3d6b4f';
  const f = (n) => Math.round(n * 100) / 100;
  const reduce = () => { try { return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

  /* ───── 图标 ───── */
  const ic = (inner, cls) => '<svg class="zn-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
  // 重试：圆弧从右下顺时针绕到右上，箭头顺着切线（上一版是一段弧 + 一个直角，小尺寸下里侧糊成一团——用户让重画）
  function retryInner(r, w) {
    const c = 12, a0 = 35 * Math.PI / 180, a1 = -42 * Math.PI / 180;
    const s = [c + r * Math.cos(a0), c + r * Math.sin(a0)], e = [c + r * Math.cos(a1), c + r * Math.sin(a1)];
    const t = [-Math.sin(a1), Math.cos(a1)], n = [Math.cos(a1), Math.sin(a1)];
    const tip = [e[0] + t[0] * 4.6, e[1] + t[1] * 4.6], b1 = [e[0] + n[0] * 3.7 - t[0] * 0.6, e[1] + n[1] * 3.7 - t[1] * 0.6], b2 = [e[0] - n[0] * 3.7 - t[0] * 0.6, e[1] - n[1] * 3.7 - t[1] * 0.6];
    return '<path d="M' + f(s[0]) + ' ' + f(s[1]) + 'A' + r + ' ' + r + ' 0 1 1 ' + f(e[0]) + ' ' + f(e[1]) + '" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<path d="M' + f(tip[0]) + ' ' + f(tip[1]) + 'L' + f(b1[0]) + ' ' + f(b1[1]) + 'L' + f(b2[0]) + ' ' + f(b2[1]) + 'Z" fill="currentColor" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>';
  }
  const SIG = '<path class="zn-s3" d="M3 9.6a13 13 0 0 1 18 0"/><path class="zn-s2" d="M6.3 13.2a8.3 8.3 0 0 1 11.4 0"/><path class="zn-s1" d="M9.5 16.7a3.8 3.8 0 0 1 5 0"/><circle cx="12" cy="20" r="1.3" fill="currentColor" stroke="none"/>';
  const ICON = {
    retry: '<svg class="zn-ic is-solid" viewBox="0 0 24 24" aria-hidden="true">' + retryInner(7.2, 2.1) + '</svg>',
    signal: ic(SIG, 'zn-sig'),                 // 四格：一点 + 三道弧；加 .is-step 一格一格亮
    off: ic('<path d="M3 9.6a13 13 0 0 1 4.5-3M11 5.4a13 13 0 0 1 10 4.2M6.3 13.2a8.3 8.3 0 0 1 3.7-2M15 11.6a8.3 8.3 0 0 1 2.7 1.6M9.5 16.7a3.8 3.8 0 0 1 5 0"/><circle cx="12" cy="20" r="1.3" fill="currentColor" stroke="none"/><path d="M4.5 3.5l15 17"/>'),
    home: ic('<path d="M4 11l8-7 8 7"/><path d="M6.5 9.5V19h11V9.5"/><path d="M10 19v-5h4v5"/>'),
    link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    mute: ic('<path d="M4 6h16v10H10l-4 3.5V16H4Z"/><path d="M9.5 9l5 4M14.5 9l-5 4"/>'),
    chat: ic('<path d="M4 6h16v10H10l-4 3.5V16H4Z"/><path d="M8.5 11h7"/>'),
    slow: ic('<path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5-8 8.5s8 3.5 8 8.5"/>'),
    cloud: ic('<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.2 4.4 4.4 0 0 1 17.5 18Z"/><path d="M4.5 4l15 16"/>'),
    user: ic('<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
    globe: ic('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c-3 3-3 14 0 17M12 3.5c3 3 3 14 0 17"/>'),
    check: ic('<path d="M5.5 12.5l4.2 4.2 8.8 -9.4" stroke-width="2.6"/>'),
    spin: ic('<path d="M12 4a8 8 0 1 1 -8 8" stroke-width="2.6"/>', 'zn-spin'),
    bot: ic('<rect x="5" y="8" width="14" height="11" rx="3.5"/><path d="M12 8V4.5M9.3 13v1.5M14.7 13v1.5"/><circle cx="12" cy="3.8" r="1.2" fill="currentColor" stroke="none"/>'),
    eye: ic('<path d="M2.5 12s3.6-6.3 9.5-6.3 9.5 6.3 9.5 6.3-3.6 6.3-9.5 6.3S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>'),   // 先观战（点链接进来坐不下）
    info: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none"/>'),
  };

  /* ───── 样式 ───── */
  const CSS = `
.zn-ic{width:1.25em;height:1.25em;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.zn-ic.is-solid{stroke:none}
.zn-sig.is-dim .zn-s1,.zn-sig.is-dim .zn-s2,.zn-sig.is-dim .zn-s3{opacity:.2}
.zn-sig.is-step .zn-s1{animation:znS1 1.6s steps(1) infinite}.zn-sig.is-step .zn-s2{animation:znS2 1.6s steps(1) infinite}.zn-sig.is-step .zn-s3{animation:znS3 1.6s steps(1) infinite}
@keyframes znS1{0%{opacity:.2}25%,100%{opacity:1}}@keyframes znS2{0%,49%{opacity:.2}50%,100%{opacity:1}}@keyframes znS3{0%,74%{opacity:.2}75%,100%{opacity:1}}
.zn-spin{animation:znSpin .9s linear infinite;transform-origin:50% 50%}
@keyframes znSpin{to{transform:rotate(360deg)}}
@keyframes znShake{0%,100%{transform:none}20%{transform:translateX(-5px) rotate(-1.5deg)}40%{transform:translateX(5px) rotate(1.5deg)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}
.zn-shake{animation:znShake .36s ease-in-out}
/* 毛线进度条 */
.zn-yarn{display:flex;flex-direction:column;align-items:center;width:100%}
.zn-yarn[hidden]{display:none}
.zn-yarn-t{position:relative;width:100%;height:44px}
.zn-yarn-t svg{position:absolute;left:0;top:0;width:100%;height:44px;overflow:visible;display:block}
.zn-row{display:flex;align-items:center;justify-content:center;gap:12px;height:0;opacity:0;overflow:hidden;transform:translateY(-6px);transition:opacity .4s ease,transform .4s ease,height .3s ease;color:${NAVY}}
.zn-yarn.is-slow .zn-row,.zn-yarn.is-bad .zn-row{height:48px;opacity:1;transform:none;overflow:visible}
.zn-two{position:relative;width:20px;height:20px}
.zn-two .zn-ic{position:absolute;inset:0;width:20px;height:20px;transition:opacity .45s ease}
.zn-two .zn-ic+.zn-ic{opacity:0;color:${SEAL}}
.zn-yarn.is-bad .zn-two .zn-ic{opacity:0}.zn-yarn.is-bad .zn-two .zn-ic+.zn-ic{opacity:1}
.zn-rbtn{appearance:none;-webkit-appearance:none;width:42px;height:42px;flex:none;padding:0;border-radius:50%;border:1px solid rgba(29,27,24,.45);background:#fffdf8;color:${INK};display:inline-flex;align-items:center;justify-content:center;box-shadow:0 1px 0 rgba(29,27,24,.5);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .45s ease,border-color .45s ease,box-shadow .45s ease,color .45s ease}
.zn-rbtn .zn-ic{width:19px;height:19px}
.zn-rbtn:active{transform:translateY(1px)}
.zn-yarn.is-bad .zn-rbtn,.zn-rbtn.is-on{background:${SEAL};border-color:${SEAL};color:${CREAM};box-shadow:0 0 0 5px rgba(180,57,44,.16)}
/* 头像上：等回话的金弧 + 信号小章（不描圈——描了圈会被数成第五格）；别人掉线 = 红色断线小章 */
.zm-av .zn-wait{position:absolute;inset:calc(-6px - var(--fb,0px));border-radius:50%;pointer-events:none;background:conic-gradient(from 0deg,rgba(201,169,110,0) 0 55%,#c9a96e 92%,rgba(201,169,110,0) 100%);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px));animation:znSpin 1.1s linear infinite}
.zm-av .zn-badge{position:absolute;right:-10px;bottom:-8px;z-index:3;width:24px;height:24px;border-radius:50%;background:#fffdf8;box-shadow:0 1px 4px rgba(29,27,24,.22);display:flex;align-items:center;justify-content:center;color:${NAVY};pointer-events:none;animation:znPop .25s ease-out}
.zm-av .zn-badge.is-off{color:${SEAL}}
.zm-av .zn-badge svg{width:17px;height:17px;border-radius:0;stroke-width:2.3}
@keyframes znPop{from{transform:scale(.4);opacity:0}to{transform:none;opacity:1}}
@keyframes znPing{0%{box-shadow:0 0 0 2px ${SEAL},0 0 0 2px rgba(180,57,44,.5)}100%{box-shadow:0 0 0 2px ${SEAL},0 0 0 16px rgba(180,57,44,0)}}
.zm-seat.zn-ping .zm-av{animation:znPing .7s ease-out 2}
/* 桌心：我自己掉线了（不装框，直接摆在宣纸色上） */
.zn-veil{position:absolute;inset:0;z-index:60;background:rgba(243,238,227,.78);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);display:flex;flex-direction:column;align-items:center;justify-content:center;animation:znFade .3s ease-out}
.zn-veil.is-bye{opacity:0;transition:opacity .25s ease}
@keyframes znFade{from{opacity:0}to{opacity:1}}
.zn-veil .zn-art{width:210px;max-width:60%}
.zn-art svg{display:block;width:100%;overflow:visible}
.zn-ghost{appearance:none;-webkit-appearance:none;margin-top:14px;display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 18px;border-radius:999px;border:1px solid rgba(29,27,24,.45);background:rgba(255,253,248,.7);color:${INK};font:inherit;font-weight:700;font-size:14.5px;letter-spacing:.08em;cursor:pointer;transition:opacity .4s ease,transform .4s ease}
.zn-ghost.is-hide{opacity:0;transform:translateY(6px);pointer-events:none}
/* 机器猫：小红球一直亮（轻轻呼吸）；最里一道弧每 3.2 秒试着亮两下又灭；胡子、眼睛、毛线团跟着同一个拍子 */
.zn-b-ant{animation:znAnt 1.6s ease-in-out infinite}
@keyframes znAnt{0%,100%{opacity:1}50%{opacity:.5}}
.zn-b-a1{opacity:.16;animation:znTry 3.2s ease-in-out infinite}
@keyframes znTry{0%,60%,100%{opacity:.16}70%{opacity:.62}76%{opacity:.16}82%{opacity:.5}90%{opacity:.16}}
.zn-b-eye{animation:znEye 3.2s ease-in-out infinite}
@keyframes znEye{0%,55%,100%{transform:none}65%,90%{transform:translateY(-1.2px)}}
.zn-b-wl,.zn-b-wr{opacity:.5;animation:znWl 3.2s ease-in-out infinite}
.zn-b-wl{transform-origin:25px 62px}.zn-b-wr{transform-origin:87px 62px;animation-name:znWr}
@keyframes znWl{0%,60%,100%{opacity:.5;transform:none}70%{opacity:1;transform:rotate(-9deg)}76%{opacity:.5;transform:rotate(3deg)}82%{opacity:1;transform:rotate(-7deg)}90%{opacity:.5;transform:none}}
@keyframes znWr{0%,60%,100%{opacity:.5;transform:none}70%{opacity:1;transform:rotate(9deg)}76%{opacity:.5;transform:rotate(-3deg)}82%{opacity:1;transform:rotate(7deg)}90%{opacity:.5;transform:none}}
.zn-b-ball{transform-box:fill-box;transform-origin:50% 50%;animation:znBall 3.2s ease-in-out infinite}
@keyframes znBall{0%,60%,100%{transform:none}70%{transform:translateX(-3px) rotate(-38deg)}76%{transform:translateX(-1px) rotate(-12deg)}82%{transform:translateX(-3px) rotate(-34deg)}92%{transform:none}}
.zn-b-thr{transform-box:fill-box;transform-origin:0% 50%;animation:znThr 3.2s ease-in-out infinite}
@keyframes znThr{0%,60%,100%{transform:none}70%,82%{transform:scaleX(.86) scaleY(-.7)}76%{transform:scaleX(.95) scaleY(.4)}}
.zn-b-tail{transform-origin:73px 96px;animation:znTail 3.2s ease-in-out infinite}
@keyframes znTail{0%,60%,100%{transform:none}70%,82%{transform:rotate(-7deg)}76%{transform:rotate(-2deg)}}
/* 小咪卡片（和「房间没了」同一款）里的一行小字 */
.zn-card-art{width:176px;margin:0 auto 12px}
.zn-cap{display:flex;align-items:center;justify-content:center;gap:7px;margin:-2px 0 16px;color:#6a6358;font-size:13.5px;letter-spacing:.08em}
.zn-cap .zn-ic{font-size:15px;color:${SEAL}}
.zn-cap.is-navy .zn-ic{color:${NAVY}}
@media(prefers-reduced-motion:reduce){.zn-spin,.zn-sig.is-step path,.zm-av .zn-wait,.zn-b-ant,.zn-b-a1,.zn-b-eye,.zn-b-wl,.zn-b-wr,.zn-b-ball,.zn-b-thr,.zn-b-tail{animation:none}}
`;
  function style() {
    if (document.getElementById('znStyle')) return;
    const st = document.createElement('style'); st.id = 'znStyle'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ───── 毛线 ───── */
  const BALL = '<circle r="10.5" fill="' + SEAL + '"/><path d="M-8.5 -5q8 -5 16 2M-10 1q10 -6 19.5 3M-7.5 7q8 -4 14 -1M-3 -10q-5 9 1 20M4 -9.8q-4 9 3 18" stroke="#f3c9bf" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".85"/>';
  const Y0 = 13;
  // 一条路径：从左端沿着微弯的线走到毛线团。px = 进度处的 x；k = 0 绷着 → 1 松掉垂下去。线头永远落在团心上
  function threadD(px, k, amp) {
    const bx = px + 16 * k, by = Y0 + 15 * k, x0 = Math.max(0, px - 46);
    let d = '';
    for (let x = 0; x <= bx + 0.01; x += 2) {
      const base = Y0 + amp * (Math.sin(x / 21) * 0.75 + Math.sin(x / 9.5 + 1) * 0.25);
      let u = x <= x0 ? 0 : (x - x0) / Math.max(1, bx - x0); u = u * u * (3 - 2 * u);
      const sag = k * (by - Y0) * u * u + k * 3.2 * Math.sin(Math.PI * Math.min(1, x / Math.max(1, bx))) * (1 - u);
      d += (x === 0 ? 'M' : 'L') + f(x) + ' ' + f(base * (1 - u * k) + Y0 * (u * k) + sag);
    }
    return { d: d + 'L' + f(bx) + ' ' + f(by), bx, by };
  }
  /* yarn(host, { before, onRetry, retryLabel, p }) → { el, set(0..1), jump(0..1), slow(), bad(), calm(), remove() } */
  function yarn(host, o) {
    style();
    o = o || {};
    const el = document.createElement('div');
    el.className = 'zn-yarn';
    el.innerHTML = '<div class="zn-yarn-t"><svg aria-hidden="true"><path class="r" stroke="rgba(29,27,24,.11)" stroke-width="2" fill="none" stroke-linecap="round"/><path class="l" stroke="' + SEAL + '" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/><g class="b"><g class="o">' + BALL + '</g></g></svg></div>' +
      '<div class="zn-row"><span class="zn-two">' + ICON.signal.replace('zn-sig', 'zn-sig is-step') + ICON.off + '</span><button type="button" class="zn-rbtn" aria-label="' + (o.retryLabel || '重试') + '">' + ICON.retry + '</button></div>';
    if (o.before) host.insertBefore(el, o.before); else host.appendChild(el);
    const svg = el.querySelector('svg'), rail = el.querySelector('.r'), line = el.querySelector('.l'), ball = el.querySelector('.b'), rot = el.querySelector('.o');
    const S = { p: o.p == null ? 0.12 : o.p, pT: o.p == null ? 0.12 : o.p, k: 0, kT: 0, kV: 0, rot: 0, rate: 1, rateT: 1, t: 0, on: false, W: 0 };
    el.querySelector('.zn-rbtn').addEventListener('click', () => { if (o.onRetry) o.onRetry(); });
    function measure() {
      const w = el.querySelector('.zn-yarn-t').clientWidth;
      if (!w) return false;
      if (w !== S.W) { S.W = w; svg.setAttribute('viewBox', '0 0 ' + w + ' 44'); rail.setAttribute('d', threadD(w - 12, 0, 1.1).d); }
      return true;
    }
    function draw() {
      const kk = Math.max(0, S.k), W = S.W - 12, r = threadD(Math.max(0, Math.min(1, S.p)) * (W - 18), kk, 1.1 + kk * 0.5);
      line.setAttribute('d', r.d); ball.setAttribute('transform', 'translate(' + f(r.bx) + ' ' + f(r.by) + ')'); rot.setAttribute('transform', 'rotate(' + f(S.rot) + ')');
    }
    function tick(now) {
      if (!el.isConnected || !measure()) { S.on = false; return; }   // 收起来 / 摘掉了：停，下次 set 再起
      const dt = Math.min(50, now - (S.t || now)) / 1000; S.t = now;
      S.p += (S.pT - S.p) * Math.min(1, dt * 5);
      const acc = (S.kT - S.k) * 60 - S.kV * 9; S.kV += acc * dt; S.k += S.kV * dt;   // 带一点回弹的弹簧：松下去时晃一下再停
      S.rate += (S.rateT - S.rate) * Math.min(1, dt * 2.6);
      S.rot += S.rate * 240 * dt + S.kV * 40 * dt;
      draw();
      const still = S.rateT === 0 && S.rate < 0.01 && Math.abs(S.kT - S.k) < 0.002 && Math.abs(S.kV) < 0.002 && Math.abs(S.pT - S.p) < 0.001;
      if (still) { S.on = false; return; }
      requestAnimationFrame(tick);
    }
    function kick() {
      if (reduce()) { S.p = S.pT; S.k = S.kT; S.kV = 0; S.rate = 0; if (measure()) draw(); return; }
      if (S.on) return;
      S.on = true; S.t = 0; requestAnimationFrame(tick);
    }
    const api = {
      el,
      set(v) { S.pT = Math.max(0, Math.min(1, v)); kick(); },
      jump(v) { S.p = S.pT = Math.max(0, Math.min(1, v)); kick(); },
      slow() { if (el.classList.contains('is-bad')) return; el.classList.add('is-slow'); S.rateT = 0.28; kick(); },
      bad() { el.classList.add('is-bad'); S.kT = 1; S.rateT = 0; kick(); },
      calm() { el.classList.remove('is-slow', 'is-bad'); S.kT = 0; S.rateT = 1; kick(); },
      remove() { el.remove(); },
      kick,
    };
    kick();
    return api;
  }

  /* 加载页：把 .zm-cover-load 那条细条换成毛线。zhamao.js / 守门脚本照旧写 i 的 scaleX，这里看着它变 */
  let coverYarn = null;
  function cover(onRetry) {
    if (coverYarn) return coverYarn;
    const old = document.querySelector('.zm-cover-load'), bar = old && old.querySelector('i');
    if (!bar) return null;
    style();
    const wrap = document.createElement('div');
    wrap.className = 'zn-cover-yarn';
    wrap.dataset.coverStep = 'load';
    wrap.style.cssText = 'width:min(232px,74%);margin:10px 0 0';
    old.parentNode.insertBefore(wrap, old.nextSibling);
    old.style.display = 'none';
    const y = yarn(wrap, { onRetry });
    const read = () => { const m = /scaleX\(([\d.]+)\)/.exec(bar.style.transform || ''); y.set(m ? +m[1] : 0.12); };
    read();
    try {
      new MutationObserver(read).observe(bar, { attributes: true, attributeFilter: ['style'] });
      new MutationObserver(() => { if (!wrap.hidden) { y.calm(); y.kick(); } }).observe(wrap, { attributes: true, attributeFilter: ['hidden'] });
    } catch (_) { /* 老浏览器：毛线停在开头，不影响进游戏 */ }
    coverYarn = y;
    return y;
  }

  /* ───── 机器猫找信号（方案甲：机器猫 + 毛线团） ───── */
  function botCat() {
    const x = 56, ax = 56, ay = 30;
    return '<svg viewBox="0 0 132 110" aria-hidden="true">' +
      '<g fill="none" stroke="' + NAVY + '" stroke-width="2.6" stroke-linecap="round">' +
      '<path class="zn-b-a1" d="M' + (ax - 6.5) + ' ' + (ay - 6.5) + 'a9.2 9.2 0 0 1 13 0"/><path d="M' + (ax - 12) + ' ' + (ay - 12) + 'a17 17 0 0 1 24 0" opacity=".16"/><path d="M' + (ax - 17.5) + ' ' + (ay - 17.5) + 'a24.8 24.8 0 0 1 35 0" opacity=".16"/></g>' +
      '<ellipse cx="' + x + '" cy="103" rx="30" ry="4.5" fill="rgba(29,27,24,.07)"/>' +
      '<g class="zn-b-tail"><path d="M' + (x + 17) + ' 96q15 2 13 -11" stroke="' + BOT + '" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="' + (x + 30) + '" cy="84" r="3.6" fill="' + RED + '"/></g>' +
      '<rect x="' + (x - 17) + '" y="74" width="34" height="27" rx="10" fill="' + BOT + '"/><rect x="' + (x - 8) + '" y="81" width="16" height="13" rx="5" fill="#dde6f2"/>' +
      '<rect x="' + (x - 13) + '" y="96" width="10" height="7" rx="3.5" fill="#2f4766"/><rect x="' + (x + 3) + '" y="96" width="10" height="7" rx="3.5" fill="#2f4766"/>' +
      '<path d="M' + x + ' ' + (ay + 3) + 'v9" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/>' +
      '<path d="M' + (x - 21) + ' 52l2 -13 11 7Z M' + (x + 21) + ' 52l-2 -13 -11 7Z" fill="' + BOT + '" stroke="' + BOT + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M' + (x - 18) + ' 49l1.5 -6 5 3.5Z M' + (x + 18) + ' 49l-1.5 -6 -5 3.5Z" fill="#f2a0a0"/>' +
      '<rect x="' + (x - 23) + '" y="42" width="46" height="36" rx="12" fill="' + BOT + '"/><rect x="' + (x - 28) + '" y="54" width="5" height="11" rx="2" fill="' + BOT + '"/><rect x="' + (x + 23) + '" y="54" width="5" height="11" rx="2" fill="' + BOT + '"/>' +
      '<circle cx="' + (x - 8.5) + '" cy="58" r="5.4" fill="' + CREAM + '"/><circle cx="' + (x + 8.5) + '" cy="58" r="5.4" fill="' + CREAM + '"/>' +
      '<g class="zn-b-eye"><circle cx="' + (x - 8.5) + '" cy="56.6" r="2.5" fill="' + INK + '"/><circle cx="' + (x + 8.5) + '" cy="56.6" r="2.5" fill="' + INK + '"/></g>' +
      '<path d="M' + (x - 2) + ' 66.5h4l-2 2.3Z" fill="#f2a0a0" stroke="#f2a0a0" stroke-width="1.2" stroke-linejoin="round"/><path d="M' + (x - 5) + ' 71.5q2.5 -2 5 0t5 0" stroke="' + CREAM + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<path class="zn-b-wl" d="M' + (x - 31) + ' 60h-6M' + (x - 31) + ' 65l-5 2" stroke="' + BOT + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path class="zn-b-wr" d="M' + (x + 31) + ' 60h6M' + (x + 31) + ' 65l5 2" stroke="' + BOT + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle class="zn-b-ant" cx="' + ax + '" cy="' + ay + '" r="4.2" fill="' + RED + '"/>' +
      '<g transform="translate(56 0)"><path class="zn-b-thr" d="M26 99q8 5 14 0t10 -3" stroke="' + SEAL + '" stroke-width="1.9" fill="none" stroke-linecap="round"/></g>' +
      '<g transform="translate(112 93) scale(.92)"><g class="zn-b-ball">' + BALL + '</g></g></svg>';
  }

  /* 桌心「找信号」：host = .zm-app。lateMs 后才露出「主页面」键（位置早就留好，机器猫不挪） */
  function veil(host, o) {
    style();
    o = o || {};
    const v = document.createElement('div');
    v.className = 'zn-veil';
    v.setAttribute('role', 'status');
    v.setAttribute('aria-label', o.label || '连接断了，正在重连');
    v.innerHTML = '<div class="zn-art">' + botCat() + '</div><button type="button" class="zn-ghost is-hide">' + ICON.home + '<span>' + (o.homeLabel || '主页面') + '</span></button>';
    host.appendChild(v);
    const btn = v.querySelector('.zn-ghost');
    btn.addEventListener('click', () => { if (o.onHome) o.onHome(); });
    const t = setTimeout(() => btn.classList.remove('is-hide'), o.lateMs == null ? 8000 : o.lateMs);
    return { el: v, remove() { clearTimeout(t); if (!v.isConnected) return; v.classList.add('is-bye'); setTimeout(() => v.remove(), 260); } };
  }

  function shake(el) { if (!el) return; style(); el.classList.remove('zn-shake'); void el.offsetWidth; el.classList.add('zn-shake'); setTimeout(() => el.classList.remove('zn-shake'), 420); }
  const inApp = () => /MicroMessenger|QQ\/|Weibo|DingTalk|AlipayClient|FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent || '');

  root.ZhamaoNetUI = { ICON, style, yarn, cover, botCat, veil, shake, inApp, BALL };
})(typeof window !== 'undefined' ? window : globalThis);
