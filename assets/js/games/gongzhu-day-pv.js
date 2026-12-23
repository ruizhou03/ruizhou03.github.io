/* 拱猪 · 签到页 / 任务页的整页布景（window.GongzhuDay，2026-12-23 用户：别再是一块块板子，整页一体；任务页太单薄，重新设计）
 * 两页一个样子：上面是天，中间一条起伏的山脊就是进度条，山脊以下的白地一直铺到屏幕最底，内容直接摆在地上，没有卡片边框。
 *   签到：小猪沿山脊走，七步一个大奖（第 7 步是一堆猪币）
 *   任务：小羊沿山脊走，今天领完一条走一步；路上有宝箱（2026-12-23 用户：全做完也要有特殊奖励，和签到对上）：半路一只木箱、山顶一只红漆箱，
 *         走到了自己打开，没走到点一下看里面有什么。底下按 对局 / 成就 / 账号 一路排下来，不分栏切换
 * 只管画：数和按键都在 gongzhu-me-pv.js（signTop / taskTop / tkRow）、gongzhu-id-pv.js（新手任务、账号那三条）。?gzmn=0 的旧合页不用它 */
(function (root) {
  'use strict';
  const H = 120, P = (n) => Math.round(n * 10) / 10;
  // 山脊：u = 0 起点、1 终点；两头往外接着起伏，宽屏也铺满
  const yy = (u) => { const v = Math.max(-0.2, Math.min(1.2, u)); return 90 - 50 * v + 8 * Math.sin(u * 5.2 + 0.4); };
  const line = (f, a, b, n) => { let d = ''; for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; d += (i ? 'L' : 'M') + P(u * 100) + ' ' + P(f(u)); } return d; };
  const far = (u) => 44 + 20 * Math.sin(u * 3.1 + 2.6) + 7 * Math.sin(u * 7 + 1), mid = (u) => 66 + 17 * Math.sin(u * 4.1 - 0.4);
  const hill = (f, c) => '<path d="' + line(f, -3, 4, 160) + 'V' + (H + 1) + 'H-300Z" fill="' + c + '"/>';
  // 花色树：黑桃 / 梅花 / 红桃的树冠
  const CROWN = {
    s: '<path d="M20 3c6.5 7.5 14 11.5 14 19 0 5-4.6 7.8-8.8 6.2-2.2-.8-3.6-2-5.2-4-1.6 2-3 3.2-5.2 4C10.6 29.8 6 27 6 22 6 14.5 13.5 10.5 20 3Z"/>',
    c: '<circle cx="20" cy="11.5" r="8"/><circle cx="11.5" cy="21.5" r="8"/><circle cx="28.5" cy="21.5" r="8"/><circle cx="20" cy="19" r="5"/>',
    h: '<path d="M20 31C9 23 5.5 17.5 5.5 12A7.5 7.5 0 0 1 20 8.5 7.5 7.5 0 0 1 34.5 12C34.5 17.5 31 23 20 31Z"/>',
  };
  const tree = (u, f, k, w, c) => '<svg class="tr" viewBox="0 0 40 46" style="left:' + P(u * 100) + '%;top:' + P(f(u) + 3) + 'px;width:' + w + 'px;--c:' + c + '"><path d="M20 22v24" stroke="var(--c)" stroke-width="4.5" stroke-linecap="round"/><g fill="var(--c)">' + CROWN[k] + '</g></svg>';
  const cloud = (x, y, w, d) => '<svg class="cl" viewBox="0 0 60 24" style="left:' + x + ';top:' + y + ';width:' + w + 'px;--d:' + d + 's"><path d="M9 23a8 8 0 0 1 1-16 12 12 0 0 1 22-2 9 9 0 0 1 14 5 6.7 6.7 0 0 1 5 13Z" fill="#fffdf8"/></svg>';
  const tuft = (u, y, w) => '<svg class="tf" viewBox="0 0 24 12" style="left:' + P(u * 100) + '%;top:' + y + 'px;width:' + w + 'px"><path d="M4 11Q3 6 1 4M8 11Q8 4 6 1M12 11Q13 5 16 2M16 11Q18 7 22 6" fill="none" stroke="#ddd0b8" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const coin = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.8"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></g>';
  const SPADE = 'M0-9.5c3.6 4.4 8.8 6.6 8.8 11 0 3.2-3 4.8-5.6 3.6-.8-.4-1.5-1-2-1.8l1.3 5.7h-5l1.3-5.7c-.5.8-1.2 1.4-2 1.8-2.6 1.2-5.6-.4-5.6-3.6 0-4.4 5.2-6.6 8.8-11Z';
  const PILE = '<svg viewBox="0 0 84 62" aria-hidden="true">' + coin(12, 10, 0.86) + coin(44, 9, 0.86) + coin(27, -1, 0.92) + coin(-1, 32, 0.92) + coin(55, 32, 0.92) + coin(26, 30, 1) + '</svg>';
/* 任务宝箱：top = 山顶那只（红漆金边、黑桃锁），不带 top = 半路那只（木箱）；open = 开着、冒猪币。两只都不和新手宝箱（gongzhu-id-pv.js CHEST）共用，免得认混 */
  let gid = 0;
  function chest(top, open) {
    const I = '#1d1b18', C = top ? { b: '#a93226', l: '#c4473a', d: '#6d1c14', g: '#efcb6b', e: '#a9802f' } : { b: '#b8733d', l: '#d18b4f', d: '#5d3518', g: '#e3c27a', e: '#9a7433' }, id = 'gzdyc' + (++gid);
    const band = (y0, y1) => [27, 93].map((x) => '<path d="M' + (x - 5) + ' ' + y0 + 'h10v' + (y1 - y0) + 'h-10Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2"/>').join('');
    const body = '<path d="M10 56h100v34a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8Z" fill="' + C.b + '" stroke="' + I + '" stroke-width="3" stroke-linejoin="round"/><path d="M12 76h96" stroke="' + I + '" stroke-width="1.6" opacity=".22"/>' + band(56, 98) +
      '<path d="M8 52h104v9H8Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6" stroke-linejoin="round"/>';
    const lock = top ? '<circle cx="60" cy="63" r="13" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6"/><path transform="translate(60 63) scale(.86)" d="' + SPADE + '" fill="' + I + '"/>'
      : '<rect x="49" y="50" width="22" height="25" rx="5.5" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6"/><path d="M60 59v7" stroke="' + I + '" stroke-width="3.6" stroke-linecap="round"/>';
    const sh = '<ellipse cx="60" cy="101" rx="52" ry="4.5" fill="' + I + '" opacity=".12"/>';
    if (!open) return '<svg viewBox="0 0 120 106" aria-hidden="true">' + sh + body + '<path d="M10 54V34a20 20 0 0 1 20-20h60a20 20 0 0 1 20 20v20Z" fill="' + C.l + '" stroke="' + I + '" stroke-width="3" stroke-linejoin="round"/>' +
      [27, 93].map((x) => '<path d="M' + (x - 5) + ' 53V' + (x < 60 ? 16 : 14.6) + 'q5-1.6 10 0V53Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2"/>').join('') + '<path d="M37 20.5h30" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/><path d="M8 49h104v9H8Z" fill="' + C.g + '" stroke="' + I + '" stroke-width="2.6" stroke-linejoin="round"/>' + lock + '</svg>';
    return '<svg viewBox="0 -18 120 124" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.d + '"/><stop offset="1" stop-color="#2b120b"/></linearGradient></defs>' + sh +
      '<path d="M14 52 6 12A20 20 0 0 1 26-12h68a20 20 0 0 1 20 24l-8 40Z" fill="' + C.l + '" stroke="' + I + '" stroke-width="3" stroke-linejoin="round"/><path d="M20 52 14 14A13 13 0 0 1 27-2h66a13 13 0 0 1 13 16l-6 38Z" fill="url(#' + id + ')" stroke="' + I + '" stroke-width="1.8"/>' +
      (open === 'empty' ? '' : '<g>' + coin(16, 22, .82) + coin(76, 22, .82) + coin(32, 8, .9) + coin(60, 9, .9) + coin(28, 30, .86) + coin(64, 30, .86) + '</g><g class="gzrd-big">' + coin(41, 14, 1.18) + '</g>') +
      body + lock + '</svg>';
  }
  /* o = { kind: 'sign' | 'task', at: 走了几步, n: 一共几步, joy: 高兴（今天签了 / 有领过）, head: 左上角那段 html, end: 终点上的字,
   *       box: 任务宝箱 [{ i: 第几步, heat: 跳得多欢 1–3, st: '' | 'ready' 能开 | 'got' 开过 }]，i = n 的那只在山顶 } */
  const boxHtml = (b, top) => '<button type="button" class="bx' + (top ? ' is-top' : '') + (b.st ? ' is-' + b.st : ' is-h' + b.heat) + '" data-tkz="' + b.i + '" aria-label="任务宝箱">' + chest(top, b.st === 'got' ? 'empty' : '') + '</button>';
  function scene(o) {
    const S = root.GongzhuSocial || {}, sg = o.kind === 'sign', u = Math.min(1, o.at / o.n), A = '#efdccf', B = '#ead2c4';
    let dots = '';
    for (let i = 1; i < o.n; i++) dots += '<em class="' + (i <= o.at ? 'on' : '') + '" style="left:' + P(i / o.n * 100) + '%;top:' + P(yy(i / o.n)) + 'px"></em>';
    const bx = o.box || [], ways = bx.filter((b) => b.i < o.n), top = bx.find((b) => b.i === o.n);
    return '<div class="gzdy is-' + o.kind + (o.joy ? ' is-joy' : '') + '" data-at="' + o.at + '" data-n="' + o.n + '" style="--u:' + P(u * 1000) / 1000 + ';--y:' + P(yy(u)) + 'px">' +
      '<div class="sky" aria-hidden="true"><i class="sun"></i>' + cloud('58%', '16%', 58, 0) + cloud('82%', '40%', 40, -9) + cloud('30%', '52%', 34, -16) + '</div>' +
      '<div class="hd">' + o.head + '</div>' +
      '<div class="sp"' + (sg ? ' aria-hidden="true"' : '') + '><svg class="hl" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, A) + '</svg>' +
      (sg ? tree(0.3, far, 's', 26, B) + tree(0.72, far, 'c', 30, B) + tree(-0.6, far, 'c', 28, B) + tree(1.5, far, 's', 30, B) : tree(0.36, far, 'c', 28, B) + tree(0.62, far, 'h', 24, B) + tree(-0.55, far, 'h', 26, B) + tree(1.45, far, 'c', 30, B)) +
      '<svg class="hl" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(mid, B) + '</svg>' +
      '<svg class="hl" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(yy, '#fffdf8') + '<path class="r0" d="' + line(yy, -3, 4, 200) + '"/></svg>' +
      '<svg class="hl r1" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none"><path d="' + line(yy, 0, 1, 60) + '"/></svg>' +
      dots + tuft(0.24, 100, 20) + tuft(0.66, 84, 24) + tuft(0.9, 98, 18) +
      '<span class="end" style="top:' + P(yy(1)) + 'px">' + (sg ? '<b>' + o.end + '</b>' + PILE : top ? boxHtml(top, true) : '') + '</span>' +
      ways.map((b) => '<span class="way" style="left:' + P(b.i / o.n * 100) + '%;top:' + P(yy(b.i / o.n)) + 'px">' + boxHtml(b) + '</span>').join('') +
      '<span class="who">' + (sg ? S.PIG_B || '' : S.SHEEP_B || '') + '</span></div></div>';
  }
  // 新画出来的 el 从 a0 步走到它自己那一步（签到 / 领了一条任务）
  function walk(el, a0) {
    const n = +el.dataset.n, a1 = +el.dataset.at;
    if (!(a1 > a0)) return;
    const put = (a) => { const u = a / n; el.style.setProperty('--u', u); el.style.setProperty('--y', P(yy(u)) + 'px'); };
    put(a0); void el.offsetWidth; el.classList.add('is-walk');
    let i = 0; const N = Math.max(6, Math.min(30, (a1 - a0) * 6)), step = () => { if (!el.isConnected) return; i++; put(a0 + (a1 - a0) * i / N); if (i < N) setTimeout(step, 110); else setTimeout(() => el.classList.remove('is-walk'), 160); };
    step();
  }

  /* 任务前面的图：44 格，画的都是牌桌上见过的东西 */
  const INK = '#1d1b18', RED = '#b4392c';
  const SU = { h: 'M0 9C-8 3-9.5-1-9.5-4A4.9 4.9 0 0 1 0-5.6 4.9 4.9 0 0 1 9.5-4C9.5-1 8 3 0 9Z', s: SPADE, d: 'M0-10 7.6 0 0 10-7.6 0Z' };
  const cd = (x, y, r, k, w) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + (w || 1) + ')"><rect x="-10" y="-14" width="20" height="28" rx="3.6" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.7"/><path transform="scale(.66)" d="' + SU[k] + '" fill="' + (k === 's' ? INK : RED) + '"/></g>';
  const svg = (h, v) => '<svg viewBox="' + (v || '0 0 44 44') + '" aria-hidden="true">' + h + '</svg>';
  const heads = (a, b) => { const V = root.GongzhuAvatars, s = (id) => (V && V.svg ? V.svg(id) : ''); return '<span class="hds"><i>' + s(a) + '</i><i>' + s(b) + '</i></span>'; };
  const ln = (h, c) => '<g fill="none" stroke="' + (c || INK) + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + h + '</g>';
  const IC = {
    r1: () => svg(cd(22, 22, 0, 's', 1.1)),
    r3: () => svg(cd(12.5, 24, -16, 'h', 0.95) + cd(31.5, 24, 16, 'd', 0.95) + cd(22, 21.5, 0, 's', 0.98)),
    r5: () => IC.r3(),
    r10: () => svg([6, 4, 2, 0].map((d) => '<rect x="' + (12 - d / 2) + '" y="' + (8 + d) + '" width="22" height="29" rx="4" fill="' + (d ? '#fffdf8' : RED) + '" stroke="' + INK + '" stroke-width="1.7"/>').join('') + '<rect x="15.5" y="11.5" width="15" height="22" rx="2.2" fill="none" stroke="#f3d9c9" stroke-width="1.2"/><ellipse cx="23" cy="22.5" rx="5" ry="3.8" fill="#f3d9c9"/><ellipse cx="21.3" cy="22.5" rx=".9" ry="1.5" fill="' + RED + '"/><ellipse cx="24.7" cy="22.5" rx=".9" ry="1.5" fill="' + RED + '"/>'),
    net1: () => heads('rabbit', 'fox'),
    ad: () => svg('<rect x="6" y="9" width="32" height="25" rx="5" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8"/><path d="M18.5 15.5v12l10-6Z" fill="' + RED + '"/><path d="M15 38h14" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>'),
    pig: () => svg(root.GZ_PIG ? root.GZ_PIG('awake') : '', '-4 0 148 126'),
    sheep: () => (root.GongzhuSocial ? root.GongzhuSocial.SHEEP_HEAD || '' : ''),
    dbl: () => svg('<circle cx="22" cy="22" r="15.5" fill="#fffdf8" stroke="#a9802f" stroke-width="1.8"/><circle cx="22" cy="22" r="12" fill="none" stroke="#d6a443" stroke-width="1.6"/><path d="M13.5 18.5l6 7M19.5 18.5l-6 7M24 19.6a3.6 3.6 0 1 1 6.5 2.2L24 26.5h7" fill="none" stroke="#8a6218" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    ah: () => svg([-26, -9, 9, 26].map((r) => '<g transform="rotate(' + r + ' 22 44)">' + cd(22, 19, 0, 'h', 0.86) + '</g>').join('')),
    gs: () => svg('<path d="M7 15l7 7.5L22 9l8 13.5L37 15l-3 18H10Z" fill="#e9c66e" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M10.5 29.5h23" stroke="#a9802f" stroke-width="1.6"/><circle cx="7" cy="14" r="2.5" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.4"/><circle cx="37" cy="14" r="2.5" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.4"/><circle cx="22" cy="8.5" r="2.7" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.4"/><path transform="translate(22 24.5) scale(.42)" d="' + SU.s + '" fill="' + INK + '"/>'),
    tut: () => svg('<path d="M22 13c-4-3.5-9-4-15-3.5v23c6-.5 11 0 15 3.5 4-3.5 9-4 15-3.5v-23c-6-.5-11 0-15 3.5Z" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/><path d="M22 13v23" stroke="' + INK + '" stroke-width="1.8"/><path transform="translate(14.5 22) scale(.5)" d="' + SU.h + '" fill="' + RED + '"/><path transform="translate(29.5 22) scale(.5)" d="' + SU.s + '" fill="' + INK + '"/>'),
    pw: () => svg('<rect x="9" y="19" width="26" height="19" rx="5" fill="#e9c66e" stroke="' + INK + '" stroke-width="1.8"/>' + ln('<path d="M14.5 19v-4.5a7.5 7.5 0 0 1 15 0V19"/>') + '<ellipse cx="22" cy="28.5" rx="6" ry="4.4" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="20" cy="28.5" rx="1" ry="1.7" fill="#7c5a1c"/><ellipse cx="24" cy="28.5" rx="1" ry="1.7" fill="#7c5a1c"/>'),
    mail: () => svg('<rect x="6" y="11" width="32" height="23" rx="4" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8"/>' + ln('<path d="m8 13.5 14 11 14-11"/>') + '<circle cx="35" cy="12" r="4.5" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.5"/>'),
    home: () => svg('<rect x="11" y="4" width="22" height="36" rx="5" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8"/><rect x="15" y="9.5" width="6" height="6" rx="1.6" fill="#e3d9c6"/><rect x="23" y="9.5" width="6" height="6" rx="1.6" fill="#e3d9c6"/><rect x="15" y="18" width="14" height="14" rx="4" fill="#f2a6b3" stroke="' + INK + '" stroke-width="1.4"/><ellipse cx="22" cy="25" rx="4" ry="3" fill="#e58799"/><ellipse cx="20.7" cy="25" rx=".7" ry="1.2" fill="#8e3348"/><ellipse cx="23.3" cy="25" rx=".7" ry="1.2" fill="#8e3348"/>'),
  };
  IC.net = IC.net1; IC.home1 = IC.home;
  const ic = (k) => '<i class="ti">' + (IC[k] ? IC[k]() : '') + '</i>';
  const bar = (v, m) => '<span class="br"><i style="width:' + Math.round(Math.min(1, v / m) * 100) + '%"></i></span><small class="pg">' + Math.min(v, m) + ' / ' + m + '</small>';
  root.GongzhuDay = { scene, walk, ic, bar, chest };

  root.GongzhuDay.kit = { cloud, tree, tuft };   // 战绩页 / 流水页的山脊走势图也用这几样（gongzhu-ridge-pv.js）
  const css = document.createElement('style');
  css.textContent = `
/* ── 整页：没有卡片，天 → 山脊 → 白地铺到底 ── */
.gzmp:is(.is-v-sign, .is-v-task) { background: #f8ebe0; }
.gzmp:is(.is-v-sign, .is-v-task) .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #fffdf8 45%); }
.gzmp:is(.is-v-sign, .is-v-task) .gzmp-in { flex: 1 0 auto; display: flex; flex-direction: column; gap: 0; width: 100%; max-width: none; background: #fffdf8; }
.gzmp:is(.is-v-sign, .is-v-task) .gzmp-sign { flex: 1 0 auto; display: flex; flex-direction: column; border: 0; border-radius: 0; box-shadow: none; background: #fffdf8; }
.gzmp.is-v-sign .gzmp-sign { padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 22px); }
.gzmp:not(.is-v-task) .gzdy.is-task, .gzmp:not(.is-v-sign) .gzdy.is-sign { display: none; }
/* 布景 */
.gzdy { position: relative; flex: 1 0 auto; overflow: hidden; min-height: 168px; background: linear-gradient(#f8ebe0, #f6e2d5); --pg: clamp(62px, 9.4vh, 90px); }
.gzdy.is-task { flex: none; height: clamp(168px, 27vh, 236px); }
.gzdy .sky, .gzdy .sky > * { position: absolute; }
.gzdy .sky { inset: 0; }
.gzdy .sun { right: 15%; top: 3%; width: 92px; height: 92px; border-radius: 50%; background: radial-gradient(circle, #fbdcb4 0 40%, rgba(251, 224, 188, .55) 41% 58%, rgba(251, 224, 188, .25) 59% 72%, transparent 73%); }
.gzdy .cl { animation: gzdyCloud 26s ease-in-out var(--d) infinite alternate; }
@keyframes gzdyCloud { from { transform: translateX(-14px); } to { transform: translateX(18px); } }
.gzdy .hd { position: absolute; z-index: 3; left: max(24px, calc(50% - 300px)); top: 6px; display: grid; justify-items: start; gap: 8px; }
.gzdy .hd p { display: flex; align-items: baseline; gap: 7px; margin: 0; font-size: 18px; font-weight: 700; line-height: 1; }
.gzdy .hd p b { font: 700 clamp(46px, 8vh, 66px)/.9 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: -.02em; }
.gzdy .hd p em { font: 700 22px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #8a7a68; }
.gzdy .hd .gzvp-hx { margin: 0; }
.gzdy .hd .got { display: inline-flex; align-items: center; gap: 5px; font: 700 16px/1 'GZ Num', 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; font-variant-numeric: lining-nums; color: #a57a1f; }
.gzdy .hd .got .gzme-coin { width: 18px; height: 18px; }
.gzdy .hd div { display: flex; align-items: center; gap: 10px; min-height: 20px; }
.gzdy .sp { position: absolute; bottom: 0; height: ${H}px; left: max(44px, calc(50% - 280px)); right: max(58px, calc(50% - 280px)); }
.gzdy .sp > * { position: absolute; }
.gzdy .hl { left: 0; bottom: 0; width: 100%; height: ${H}px; overflow: visible; }
.gzdy .hl path { vector-effect: non-scaling-stroke; }
.gzdy .r0 { fill: none; stroke: #dccbb2; stroke-width: 5; }
.gzdy .r1 path { fill: none; stroke: #b4392c; stroke-width: 5.5; stroke-linecap: round; }
.gzdy .r1 { clip-path: inset(-20px calc((1 - var(--u)) * 100%) -20px -8px); }
.gzdy .sp em { width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; box-sizing: border-box; border-radius: 50%; background: #fffdf8; border: 2.5px solid #cdb99b; }
.gzdy .sp em.on { border-color: #b4392c; background: #b4392c; box-shadow: inset 0 0 0 1.5px #fffdf8; }
.gzdy .tr { transform: translate(-50%, -100%); overflow: visible; }
.gzdy .end { left: 100%; display: grid; justify-items: center; gap: 2px; transform: translate(-42%, calc(-100% + 7px)); }
.gzdy .end svg { display: block; width: 66px; overflow: visible; }
.gzdy .end b { font: 700 16px/1.2 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #a57a1f; white-space: nowrap; }
.gzdy .bx { display: grid; justify-items: center; gap: 3px; margin: 0; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzdy .bx svg { width: 44px; transform-origin: 50% 100%; } .gzdy .bx.is-top svg { width: 64px; } .gzdy.is-task .end { transform: translate(-33%, calc(-100% + 7px)); }
.gzdy .way { display: grid; justify-items: center; transform: translate(-50%, 17px); }
.gzdy .way::before { content: ''; position: absolute; left: 50%; top: -11px; height: 11px; border-left: 2.5px dotted #cdb99b; margin-left: -1px; }
.gzdy .bx.is-got { opacity: .75; }
/* 旁边不写奖励，点开才看到；离它越近跳得越勤（照新手宝箱，2026-12-23 用户） */
.gzdy .bx.is-h1 svg { animation: gzdyBox 4.2s ease-in-out infinite; } .gzdy .bx.is-h2 svg { animation: gzdyBox 2.8s ease-in-out infinite; } .gzdy .bx.is-h3 svg { animation: gzdyBox 1.9s ease-in-out infinite; }
.gzdy .bx.is-ready svg { animation: gzdyBox 1s ease-in-out infinite; }
@keyframes gzdyBox { 0%, 45%, 100% { transform: none; } 10% { transform: scale(1.06, .92); } 22% { transform: translateY(-9px) rotate(-5deg); } 32% { transform: translateY(-3px) rotate(4deg); } }
.gzdy .who { left: calc(var(--u) * 100%); top: var(--y); width: var(--pg); height: var(--pg); margin: calc(var(--pg) * -.815) 0 0 calc(var(--pg) * -.5); }
.gzdy .who svg { display: block; width: 100%; height: 100%; overflow: visible; }
.gzdy.is-walk .who { transition: left .11s linear, top .11s linear; } .gzdy.is-walk .r1 { transition: clip-path .11s linear; }
.gzdy.is-walk .gzp-la rect { animation: gzp-leg .15s ease-in-out infinite alternate; } .gzdy.is-walk .gzp-lb rect { animation: gzp-leg .15s ease-in-out infinite alternate-reverse; }
.gzdy.is-walk .who svg { animation: gzdyBob .22s ease-in-out infinite alternate; } @keyframes gzdyBob { to { transform: translateY(-3px); } }
.gzdy.is-joy .gzp-joy { display: inline; } .gzdy.is-joy .gzp-eye { display: none; }
.gztz-art { position: relative; width: 150px; margin: 0 auto; } .gztz-art > svg:first-child { display: block; width: 100%; overflow: visible; transform-origin: 50% 100%; animation: gztzPop .5s cubic-bezier(.3, 1.5, .5, 1) both; }
.gztz-art.is-shut { width: 128px; } .gztz-art.is-shut > svg:first-child { animation: none; }
.gztz-art .st { position: absolute; left: 50%; top: 50%; width: 200px; transform: translate(-50%, -54%); overflow: visible; pointer-events: none; }
@keyframes gztzPop { 0% { transform: scale(1.12, .74); } 55% { transform: scale(.95, 1.08); } 100% { transform: none; } }
.gztz-peek .gzmp-ra { grid-template-columns: 1fr; }
/* 签到：月历直接摆在地上，格子跟着屏幕高低长；主键在最底 */
.gzmp.is-v-sign .gzmp-act.is-rw.sq { flex: none; box-sizing: border-box; width: 100%; max-width: 520px; margin: 2px auto 0; padding: 0 20px; gap: 6px; --ch: clamp(44px, 7.7vh, 72px); }
/* 一格里日期占上面三分之二，猪币 + 数排成底下一行（2026-12-23 用户：奖励别占那么多地方；日期第一版太大太靠上，缩小、往下挪了）；没奖励的日子日期也在同一高度，一行看过去是齐的 */
.gzmp.is-v-sign .gzmp-act.is-rw.sq > :is(i:not(.pad), button) { display: grid; grid-template-rows: 1fr 12px; place-items: center; gap: 0; aspect-ratio: auto; height: var(--ch); padding: calc(var(--ch) * .13) 0 calc(var(--ch) * .11); border-radius: 13px; }
.gzmp.is-v-sign .gzmp-act.is-rw.sq u { position: static; align-self: center; font-size: clamp(16px, calc(var(--ch) * .32), 22px); line-height: 1; opacity: 1; }
.gzmp.is-v-sign .gzmp-act.is-rw.sq > * > :is(b, s) { align-self: center; margin: 0; gap: 2px; font-size: min(11.5px, 2.95vw); line-height: 1; }
.gzmp.is-v-sign .gzmp-act.is-rw.sq > * > b .gzme-coin { width: min(11px, 2.8vw); height: min(11px, 2.8vw); }
.gzmp.is-v-sign .gzmp-act.is-rw.sq > :is(i, button) { overflow: visible; }
.gzmp.is-v-sign .gzmp-act.is-rw.sq sup.x2 { top: -5px; right: -3px; padding: 2px 4px; border-radius: 7px; background: #e6c47e; color: #1d1b18; font-size: 9px; box-shadow: 0 0 0 1.5px #fffdf8; }
.gzmp.is-v-sign .gzmp-act.is-rw.sq > .big > b { gap: 1px; font-size: min(10.5px, 2.75vw); letter-spacing: -.03em; } .gzmp.is-v-sign .gzmp-act.is-rw.sq > .big > b .gzme-coin { width: min(10px, 2.6vw); height: min(10px, 2.6vw); }
.gzmp.is-v-sign .gzmp-act.is-rw.sq .mo { font-size: 16px; color: #1d1b18; margin-bottom: 2px; }
.gzmp.is-v-sign .gzmp-act.is-rw.sq em { font-size: 12px; margin-bottom: 1px; }
.gzmp.is-v-sign .gzsg-go { flex: none; width: calc(100% - 40px); max-width: 480px; height: 52px; margin: 20px auto 0; font-size: 18px; }
@media (max-height: 600px) { .gzdy { min-height: 146px; } .gzmp.is-v-sign .gzsg-go { height: 46px; margin-top: 14px; } }
/* 任务：一路排下来，分段只用一条带字的细线 */
.gzmp.is-v-task .gzmp-sign { padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 34px); }
.gzmp.is-v-task .gzmp-sign > .gzmp-h2 { display: none !important; }
.gzmp.is-v-task .gzmp-tks { box-sizing: border-box; width: 100%; max-width: 600px; margin: 0 auto; padding: 0 20px; }
.gzmp.is-v-task .gzmp-tkpane, .gzmp.is-v-task .gzmp-tkpane[hidden] { display: block; }
.gzmp.is-v-task .gzmp-tkpane::before { display: block; margin: 0; padding: 16px 0 6px; font-size: 14px; font-weight: 700; letter-spacing: .3em; text-indent: .3em; text-align: center; color: #6a6358; background: linear-gradient(90deg, #ded3c0 calc(50% - 2.5em), transparent 0 calc(50% + 2.5em), #ded3c0 0) 0 calc(50% + 5px) / 100% 1px no-repeat; }
.gzmp.is-v-task .gzmp-tkpane[data-tkpane="n"]::before { content: '对局'; } .gzmp.is-v-task .gzmp-tkpane[data-tkpane="p"]::before { content: '成就'; } .gzmp.is-v-task .gzmp-tkpane[data-tkpane="k"]::before { content: '账号'; }
/* 新手限时任务（前 3 天）：同一片白地上的第一段 */
.gzmp.is-v-task .gzmp-card.gzid-nb { flex: none; box-sizing: border-box; max-width: 600px; margin: 0 auto; padding: 0 20px; gap: 6px; border: 0; border-radius: 0; box-shadow: none; background: none; }
.gzmp.is-v-task .gzid-nb .gzid-h { display: flex; align-items: center; justify-content: center; gap: 9px; margin: 0; padding: 16px 0 8px; font-size: 14px; font-weight: 700; letter-spacing: .06em; color: #1d1b18; white-space: nowrap; }
.gzmp.is-v-task .gzid-nb .gzid-h::before, .gzmp.is-v-task .gzid-nb .gzid-h::after { content: ''; flex: 1; height: 1px; background: #ded3c0; }
.gzmp.is-v-task .gzid-nb .gzid-cd { letter-spacing: 0; color: #b4392c; }
.gzmp.is-v-task .gzid-nbrow .gzac-t :is(b, small) { grid-column: 2 / 4; padding-left: 4px; margin: 0; } .gzmp.is-v-task .gzid-nbrow .gzac-t b { font-size: 16px; } .gzmp.is-v-task .gzid-nbrow .gzac-t b small { padding: 0; }
.gzmp.is-v-task .gzid-nbrow .gzac-rw { font-size: 15px; }
.gzmp.is-v-task .gzid-nbbig { margin: 4px 0; } .gzmp.is-v-task .gzid-nbbig:not(.is-ready) { padding: 6px 0; background: none; } .gzmp.is-v-task .gzid-nbbig .gzac-t b { font-size: 16px; } .gzmp.is-v-task .gzid-nbbig .gzid-nbbar { background: #ece4d5; }
.gzmp.is-v-task.tk-a .gzmp-tk, .gzmp.is-v-task .gzid-nbrow { min-height: 62px; box-sizing: border-box; padding: 7px 0; border: 0; gap: 10px; }
.gzmp.is-v-task .gzmp-tk .nm, .gzmp.is-v-task .gzid-nbrow .gzac-t { flex: 1; display: grid; grid-template-columns: 48px auto 1fr; align-items: center; justify-items: start; gap: 5px 0; min-width: 0; }
.gzmp.is-v-task .ti { display: grid; place-items: center; grid-row: 1 / 3; width: 44px; height: 44px; }
.gzmp.is-v-task .ti svg { display: block; width: 100%; height: 100%; overflow: visible; }
.gzmp.is-v-task .ti .hds { position: relative; width: 44px; height: 44px; } .gzmp.is-v-task .ti .hds i { position: absolute; width: 27px; height: 27px; border-radius: 50%; overflow: hidden; background: #f6e9c6; border: 1.5px solid #1d1b18; box-sizing: border-box; left: 0; top: 4px; } .gzmp.is-v-task .ti .hds i + i { left: 16px; top: 14px; background: #fbe3dc; }
.gzmp.is-v-task .gzmp-tk .t { grid-column: 2 / 4; font-size: 16px; font-weight: 700; padding-left: 4px; }
.gzmp.is-v-task .gzmp-tk .nm b { grid-column: 2; padding-left: 4px; font-size: 15px; color: #a57a1f; }
.gzmp.is-v-task .gzmp-tk .nm b .gzme-coin { width: 16px; height: 16px; }
.gzmp.is-v-task .gzmp-tk .pr { grid-column: 3; display: flex; align-items: center; gap: 6px; width: 100%; max-width: 128px; padding-left: 12px; box-sizing: border-box; }
.gzmp.is-v-task .br { flex: 1; height: 6px; border-radius: 3px; background: #ece4d5; overflow: hidden; } .gzmp.is-v-task .br i { display: block; height: 100%; border-radius: 3px; background: #b4392c; }
.gzmp.is-v-task .gzmp-tk .nm small.pg { flex: none; margin: 0; font: 700 12px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #8a8273; }
.gzmp.is-v-task .gzmp-tk.is-got .ti, .gzmp.is-v-task .gzid-nbrow.is-done .ti { opacity: .45; filter: grayscale(.6); }
.gzmp.is-v-task .gzmp-tk.is-got .nm b { color: #b5a98f; } .gzmp.is-v-task .gzmp-tk.is-got .gzme-coin { opacity: .5; }
@media (max-width: 340px) { .gzmp.is-v-task .gzmp-tk .br { display: none; } }
@media (min-width: 900px) { .gzmp.is-v-task .gzmp-tks { max-width: 980px; display: grid; grid-template-columns: 1fr 1fr; gap: 0 56px; align-items: start; } }
@media (prefers-reduced-motion: reduce) { .gzdy .cl, .gzdy .bx svg, .gzdy.is-walk .who svg { animation: none !important; } }
`;
  document.head.appendChild(css);
})(window);
