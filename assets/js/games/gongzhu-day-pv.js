/* 拱猪 · 签到页 / 任务页的整页布景（window.GongzhuDay，2026-12-23 用户：别再是一块块板子，整页一体；任务页太单薄，重新设计）
 * 两页一个样子：上面是天，中间一条起伏的山脊就是进度条，山脊以下的白地一直铺到屏幕最底，内容直接摆在地上，没有卡片边框。
 *   签到：小猪沿山脊走，七步一个大奖（第 7 步是一堆猪币）
 *   任务：小羊沿山脊走，今天领完一条走一步；路上有宝箱（2026-12-23 用户：全做完也要有特殊奖励，和签到对上）：半路一只木箱、山顶一只红漆箱，
 *         走到了点它打开（2026-12-25 用户：不自己开），没走到点一下看里面有什么。箱子怎么画、怎么动都在 gongzhu-chest.js。底下按 对局 / 成就 / 账号 一路排下来，不分栏切换
 * 只管画：数和按键都在 gongzhu-me-pv.js（signTop / taskTop / tkRow）、gongzhu-id-pv.js（新手任务、账号那三条）。?gzmn=0 的旧合页不用它 */
(function (root) {
  'use strict';
  const H = 120, P = (n) => Math.round(n * 10) / 10;
  // 山脊：u = 0 起点、1 终点；两头往外接着起伏，宽屏也铺满
  const yy = (u) => { const v = Math.max(-0.2, Math.min(1.2, u)); return 90 - 50 * v + 8 * Math.sin(u * 5.2 + 0.4); };
  // 特别宽的显示器（带鱼屏 3440、5120）：山往两边再多接几段，不然到头突然断掉、像悬崖（2026-12-26 刁钻测试）。平常的屏幕 = 0，一笔都不多画
  const wide = () => Math.max(0, Math.ceil((Math.max(root.innerWidth || 0, (root.screen || {}).width || 0) - 2800) / 800));
  const line = (f, a, b, n) => { const e = wide(); if (e) { const k = n / (b - a); if (a <= -3) a -= e; if (b >= 4) b += e; n = Math.round(k * (b - a)); } let d = ''; for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; d += (i ? 'L' : 'M') + P(u * 100) + ' ' + P(f(u)); } return d; };
  const far = (u) => 44 + 20 * Math.sin(u * 3.1 + 2.6) + 7 * Math.sin(u * 7 + 1), mid = (u) => 66 + 17 * Math.sin(u * 4.1 - 0.4);
  const hill = (f, c) => '<path d="' + line(f, -3, 4, 160) + 'V' + (f === yy ? H + 8 : H - 4) + 'H' + (-300 - wide() * 100) + 'Z" fill="' + c + '"/>';   // 前面这层往下多画一截、后面两层山不画到底：手机像素不是整数倍（多数安卓）时底边落在半个像素上，山会从缝里透成一条横线
  // 花色树：黑桃 / 梅花 / 红桃的树冠
  const CROWN = {
    s: '<path d="M20 3c6.5 7.5 14 11.5 14 19 0 5-4.6 7.8-8.8 6.2-2.2-.8-3.6-2-5.2-4-1.6 2-3 3.2-5.2 4C10.6 29.8 6 27 6 22 6 14.5 13.5 10.5 20 3Z"/>',
    c: '<circle cx="20" cy="11.5" r="8"/><circle cx="11.5" cy="21.5" r="8"/><circle cx="28.5" cy="21.5" r="8"/><circle cx="20" cy="19" r="5"/>',
    h: '<path d="M20 31C9 23 5.5 17.5 5.5 12A7.5 7.5 0 0 1 20 8.5 7.5 7.5 0 0 1 34.5 12C34.5 17.5 31 23 20 31Z"/>',
  };
  const tree = (u, f, k, w, c) => '<svg class="tr" aria-hidden="true" viewBox="0 0 40 46" style="left:' + P(u * 100) + '%;top:' + P(f(u) + 3) + 'px;width:' + w + 'px;--c:' + c + '"><path d="M20 22v24" stroke="var(--c)" stroke-width="4.5" stroke-linecap="round"/><g fill="var(--c)">' + CROWN[k] + '</g></svg>';
  const cloud = (x, y, w, d) => '<svg class="cl" viewBox="0 0 60 24" style="overflow:visible;left:' + x + ';top:' + y + ';width:' + w + 'px;--d:' + d + 's"><path d="M9 23a8 8 0 0 1 1-16 12 12 0 0 1 22-2 9 9 0 0 1 14 5 6.7 6.7 0 0 1 5 13Z" fill="#fffdf8"/></svg>';
  const tuft = (u, y, w) => '<svg class="tf" aria-hidden="true" viewBox="0 0 24 12" style="left:' + P(u * 100) + '%;top:' + y + 'px;width:' + w + 'px"><path d="M4 11Q3 6 1 4M8 11Q8 4 6 1M12 11Q13 5 16 2M16 11Q18 7 22 6" fill="none" stroke="#ddd0b8" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const coin = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.8"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></g>';
  const SPADE = 'M0-9.5c3.6 4.4 8.8 6.6 8.8 11 0 3.2-3 4.8-5.6 3.6-.8-.4-1.5-1-2-1.8l1.3 5.7h-5l1.3-5.7c-.5.8-1.2 1.4-2 1.8-2.6 1.2-5.6-.4-5.6-3.6 0-4.4 5.2-6.6 8.8-11Z';
  const PILE = '<svg viewBox="0 0 84 62" aria-hidden="true">' + coin(12, 10, 0.86) + coin(44, 9, 0.86) + coin(27, -1, 0.92) + coin(-1, 32, 0.92) + coin(55, 32, 0.92) + coin(26, 30, 1) + '</svg>';
  /* o = { kind: 'sign' | 'task', at: 走了几步, n: 一共几步, joy: 高兴（今天签了 / 有领过）, head: 左上角那段 html, end: 终点上的字,
   *       box: 宝箱 [{ i: 第几步, can: 能开, got: 开过, k: 'sgz' = 签到的 }]，怎么动由 at / i 和 can / got 定（gongzhu-chest.js），i = n 的那只在山顶；past = 山顶那只放在最后一步再过去一点：最后一步自己也有圆点，走到了站在箱子边上不挡着；签到不给 box 就还是一堆猪币 + end } */
  /* 宝箱和圆点、终点的位置（2026-12-24 用户：两个宝箱和点、终点的关系要理顺，已默认，?gzbx=0 回旧）：
   * 每只宝箱对一个大一圈、描金的圆点，路到最后一个圆点就停，那里就是终点，走完猪 / 羊正好站在上面。
   * 半路的木箱挂在自己圆点正下方，一小截虚线连着；终点的红箱落在最后一个圆点再过去的坡顶上、猪 / 羊面前。
   * 用户否过的：两只都在路下面；红箱在终点圆点正上方、羊停在它前面（像没走到头）；羊跳进红箱。
   * 猪 / 羊脚踩在圆点上沿，圆点、宝箱、猪羊互相都不压 */
  const BX = !/[?&]gzbx=0/.test(root.location.search);
  const CH = root.GZChest;
  const boxHtml = (b, n, top, rope) => CH.btn({ red: top, rope, n, m: b.i, can: b.can, got: b.got, cls: 'bx' + (top ? ' is-top' : ''), attr: 'data-' + (b.k || 'tkz') + '="' + b.i + '"' });
  function scene(o) {
    const S = root.GongzhuSocial || {}, sg = o.kind === 'sign', u = Math.min(1, o.at / o.n), A = '#efdccf', B = '#ead2c4';
    const hang = BX && !!o.box, bxAt = (i) => hang && o.box.some((b) => b.i === i);
    let dots = '';
    for (let i = 1; i < o.n + (o.past || hang ? 1 : 0); i++) dots += '<em class="' + (i <= o.at ? 'on' : '') + (bxAt(i) ? ' is-bx' : '') + '" style="left:' + P(i / o.n * 100) + '%;top:' + P(yy(i / o.n)) + 'px"></em>';
    const bx = o.box || [], ways = bx.filter((b) => hang || b.i < o.n), top = !hang && bx.find((b) => b.i === o.n);
    return '<div class="gzdy is-' + o.kind + (top ? ' has-bx' : '') + (hang ? ' is-hang' + (TI ? ' is-rope' : '') + (!o.at ? ' is-at0' : bxAt(o.at) ? ' is-atbx' : '') : o.past ? ' is-past' : '') + (o.joy ? ' is-joy' : '') + '" data-at="' + o.at + '" data-n="' + o.n + '" style="--u:' + P(u * 1000) / 1000 + ';--y:' + P(yy(u)) + 'px">' +
      '<div class="sky" aria-hidden="true"><i class="sun"></i>' + cloud('58%', '16%', 58, 0) + cloud('82%', '40%', 40, -9) + cloud('30%', '52%', 34, -16) + '</div>' +
      '<div class="hd">' + o.head + '</div>' +
      '<div class="sp"' + (sg && !bx.length ? ' aria-hidden="true"' : '') + '><svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, A) + '</svg>' +
      (sg ? tree(0.3, far, 's', 26, B) + tree(0.72, far, 'c', 30, B) + tree(-0.6, far, 'c', 28, B) + tree(1.5, far, 's', 30, B) : tree(0.36, far, 'c', 28, B) + tree(0.62, far, 'h', 24, B) + tree(-0.55, far, 'h', 26, B) + tree(1.45, far, 'c', 30, B)) +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(mid, B) + '</svg>' +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(yy, '#fffdf8') + '<path class="r0" d="' + (hang ? line(yy, -3, 1, 120) : line(yy, -3, 4, 200)) + '"/></svg>' +
      '<svg class="hl r1" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none"><path d="' + line(yy, 0, 1, 60) + '"/></svg>' +
      dots + (hang ? tuft(0.14, 106, 20) + tuft(ways.some((b) => b.i === o.n / 2) ? 0.67 : 0.36, 100, 22) + tuft(TI ? 0.82 : 0.74, 84, 20) + tuft(0.96, 92, 24) : tuft(0.24, 100, 20) + tuft(0.66, 84, 24) + tuft(0.9, 98, 18)) +
      (hang ? '' : '<span class="end" style="top:' + P(yy(o.past ? 1.16 : 1)) + 'px">' + (top ? boxHtml(top, o.at, true) : sg ? '<b>' + o.end + '</b>' + PILE : '') + '</span>') +
      ways.map((b) => '<span class="way' + (hang && b.i === o.n ? ' is-up' : '') + '" style="left:' + P(b.i / o.n * 100) + '%;top:' + P(yy(b.i / o.n)) + 'px">' + boxHtml(b, o.at, b.i === o.n, TI && hang && b.i !== o.n) + '</span>').join('') +
      '<span class="who">' + (sg ? S.PIG_B || '' : S.SHEEP_B || '') + '</span></div></div>';
  }
  /* 商店（2026-12-23 用户：照签到 / 任务的一体式来）：同一片天和山，最前面那座山坡铺着桌布，牌扇（或头像框）立在坡上，背后是太阳。
   * 换牌背 / 桌布 / 头像框，这一幕当场跟着换。o = { kind: 'back' | 'felt' | 'frame', cloth: 桌布的 css, head: 左上角那段, art: 立在坡上的东西 } */
  const TB = 138, tbY = (x) => 44 - 34 * Math.sin(Math.PI * x);
  /* o.lay（商店新布局，2026-12-24，?gzsl=0 回旧；天上不放太阳：上面被屏幕切、下面被山挡，看着是个椭圆，用户叫拿掉）：上半页大图。桌布是整块的（.fl），平时露出坡下面那一截，看桌布时往上铺满；坡线用百分比，clip-path 两头点数一样才能过渡。o.full = 「全屏预览」键；o.all = 看牌背 / 牌面时桌布也整块铺满（搭配预览：有图案的桌布只露坡下半截，树会没了树冠） */
  function shopLay(o) {
    const A = '#efdccf', B = '#ead2c4', xs = Array.from({ length: 25 }, (_, i) => i / 24), y = (x) => 53 - 8 * Math.sin(Math.PI * x), d = (dy) => xs.map((x, i) => (i ? 'L' : 'M') + P(x * 100) + ' ' + P(y(x) + dy)).join('');
    const clip = (f) => 'polygon(' + xs.map((x) => P(x * 100) + '% ' + P(f(x)) + '%').join(',') + ',100% 100%,0 100%)';
    return '<div class="gzdy is-shop is-lay is-' + o.kind + (o.all ? ' is-all' : '') + '" style="--ridge:' + clip(y) + ';--all:' + clip(() => 0) + '"><div class="sky" aria-hidden="true">' + cloud('10%', '30%', 44, 0) + cloud('84%', '26%', 52, -9) + '</div><div class="hd">' + o.head + '</div>' +
      '<div class="sp" aria-hidden="true"><svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, A) + '</svg>' + tree(0.06, far, 's', 26, B) + tree(0.96, far, 'h', 26, B) + tree(-0.5, far, 'c', 28, B) + tree(1.5, far, 's', 28, B) +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(mid, B) + '</svg></div>' +
      '<i class="fl" aria-hidden="true" style="' + o.cloth + '"></i><svg class="rg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="e0" d="' + d(0) + '"/></svg>' +
      '<svg class="ft" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 11C25 25 60 1 100 15V31H0Z" fill="#fffdf8"/></svg>' +
      '<div class="arts"><div class="art is-' + o.kind + '">' + o.art + '</div></div>' + o.full + '</div>';
  }
  function shop(o) {
    if (o.lay) return shopLay(o);
    const A = '#efdccf', B = '#ead2c4', xs = Array.from({ length: 41 }, (_, i) => i / 40), d = (dy) => xs.map((x, i) => (i ? 'L' : 'M') + P(x * 100) + ' ' + P(tbY(x) + dy)).join('');
    const front = 'M0 ' + (TB - 20) + 'C25 ' + (TB - 6) + ' 60 ' + (TB - 30) + ' 100 ' + (TB - 16) + 'V' + (TB + 1) + 'H0Z';
    return '<div class="gzdy is-shop is-' + o.kind + '"><div class="sky" aria-hidden="true"><i class="sun"></i>' + cloud('10%', '46%', 44, 0) + cloud('80%', '20%', 52, -9) + cloud('66%', '52%', 30, -16) + '</div><div class="hd">' + o.head + '</div>' +
      '<div class="sp" aria-hidden="true"><svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, A) + '</svg>' + tree(0.06, far, 's', 26, B) + tree(0.96, far, 'h', 26, B) + tree(-0.5, far, 'c', 28, B) + tree(1.5, far, 's', 28, B) +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(mid, B) + '</svg></div>' +
      '<div class="tb" aria-hidden="true"><i class="ct" style="' + o.cloth + ';clip-path:polygon(' + xs.map((x) => P(x * 100) + '% ' + P(tbY(x)) + 'px').join(',') + ',100% 100%,0 100%)"></i><svg viewBox="0 0 100 ' + TB + '" preserveAspectRatio="none"><path class="e0" d="' + d(0) + '"/><path d="' + front + '" fill="#fffdf8"/></svg></div>' +
      '<div class="arts"><div class="art">' + o.art + '</div></div></div>';
  }
  /* 会员中心：和签到 / 任务 / 商店同一片天和山，会员卡悬在天上，后面是太阳和一圈金光（卡边上别加星星闪光，2026-12-24 用户说不好看）；山脊那条线就是会员等级（0 / 90 / 180 天三块路牌，小猪走到今天）
   * （原来是同一幅画的夜里，2026-12-24 用户说太暗、和别的页不是一个氛围，挑了白天这版；金卡也从黑的换成了真金色，样子在 gongzhu-shop-pv.css。
   * 同一天又定：天和卡是白天，山脊以下整片黑金——会员权益这些要贴近原先黑底会员中心，更高贵）
   * o = { card, u: 走到哪（0–1）, st: '' | 'pause' 过期 | 'none' 没开过, posts: [{ u, card, nm, sub, st }] } */
  function club(o) {
    const S = root.GongzhuSocial || {}, A = '#efdccf', B = '#ead2c4', w = Math.min(560, Math.max(200, root.innerWidth - 102));
    /* 小猪、圆点、路牌的位置（2026-12-24 用户：小猪和底下圆点的关系没处理好，同签到 / 任务页那条规矩）：猪脚踩在圆点上沿，圆点整个露着；
     * 走在两块牌子中间时脚下也有自己的小圆点。离哪块牌子不到 22px（圆点会叠、猪蹄会踩到牌子那颗）：刚过的算还站在那一点上，快到的停在它前面，没到就不站上去。
     * 牌子的杆插在圆点左边、藏在山脊后面，顶上弯出一根横臂，卡片用两个小环挂在横臂底下：环的前半圈（.rg）压在臂和卡前面、穿进卡上的小孔，后半圈（.bk）藏在臂和卡后面（原来贴着杆、留一条缝，2026-12-24 用户说融合得不好），猪站在底下不压杆也不碰卡 */
    let u = o.u;
    const at = o.posts.filter((p) => p.u <= u + 1e-6).pop(), nx = o.posts.find((p) => p.u > u + 1e-6);
    if ((u - at.u) * w < 22) u = at.u; else if (nx && (nx.u - u) * w < 22) u = nx.u - 22 / w;
    const on = u === at.u, y = yy(u);
    return '<div class="gzdy is-club' + (o.st ? ' is-' + o.st : '') + (on ? ' is-atp' : '') + '" style="--u:' + P(u * 1000) / 1000 + ';--y:' + P(y) + 'px"><div class="sky" aria-hidden="true"><i class="ry"></i><i class="sun"></i>' + cloud('23%', '56%', 40, 0) + cloud('62%', '61%', 36, -9) + '</div>' +
      '<div class="cd">' + o.card + '</div><i class="gd" aria-hidden="true"></i><div class="sp gzvc-rank">' +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, A) + '</svg>' + tree(0.3, far, 'c', 28, B) + tree(0.74, far, 's', 26, B) + tree(-0.5, far, 'h', 26, B) + tree(1.5, far, 'c', 28, B) +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(mid, B) + '</svg>' + o.posts.map((p) => '<svg class="pole" aria-hidden="true" viewBox="0 0 76 142" style="left:' + P(p.u * 100) + '%;top:' + P(yy(p.u)) + 'px"><path class="bk" d="M24.5 .8A2.3 8.25 0 0 1 24.5 17.3M65.5 .8A2.3 8.25 0 0 1 65.5 17.3"/><path d="M4 142V13Q4 4 13 4H72"/><path class="hi" d="M3.300 142V13Q3.300 3.300 13 3.300H72"/></svg>').join('') + '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(yy, '#241d16') + '<path class="r0" d="' + line(yy, -3, 4, 200) + '"/></svg>' +
      '<svg class="hl r1" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none"><path d="' + line(yy, 0, 1, 60) + '"/></svg>' + tuft(0.28, 92, 20) + tuft(0.74, 74, 22) +
      o.posts.map((p) => '<span class="post' + (p.st ? ' is-' + p.st : '') + '" style="left:' + P(p.u * 100) + '%;top:' + P(yy(p.u)) + 'px"><span class="mc">' + p.card + '<svg class="rg" aria-hidden="true" viewBox="0 0 68 24"><circle cx="13.5" cy="17.3" r="1.6"/><circle cx="54.5" cy="17.3" r="1.6"/><path d="M13.5 .8A2.3 8.25 0 0 0 13.5 17.3M54.5 .8A2.3 8.25 0 0 0 54.5 17.3"/></svg></span><em></em><span class="nm"><b>' + p.nm + '</b><small>' + p.sub + '</small></span></span>').join('') +
      (on ? '' : '<em class="me" style="left:' + P(u * 100) + '%;top:' + P(y) + 'px"></em>') + '<span class="who">' + (S.PIG_B || '') + '</span></div></div>';
  }
  // 从 a0 步走到 el 自己那一步（签到 / 领了一条任务）。每一拍都现看 data-at：走着的时候又往前加了几步就接着走，落得远了跑快一点追上
  function walk(el, a0) {
    const n = +el.dataset.n, put = (a) => { const u = a / n; el.style.setProperty('--u', u); el.style.setProperty('--y', P(yy(u)) + 'px'); };
    if (el._wk || !(el.dataset.at - a0 > 0.02)) return;
    let a = a0;
    const step = () => {
      if (!el.isConnected) return;
      const to = +el.dataset.at, d = to - a, v = Math.max(1 / 6, d / 12);
      if (!(d > 0)) { el._wk = 0; el.classList.remove('is-walk'); return; }
      a = d <= v + 1e-6 ? to : a + v; put(a); setTimeout(step, a === to ? 160 : 110);
    };
    el._wk = 1; put(a0); void el.offsetWidth; el.classList.add('is-walk'); step();
  }
  // 这一刻看着走到第几步（走在半路是小数）；没显示着就按它自己那一步算
  const pos = (el) => { const w = el.querySelector('.who'), px = (e, k) => parseFloat(getComputedStyle(e)[k]), a = w ? px(w, 'left') / px(w.parentNode, 'width') * el.dataset.n : NaN; return a >= 0 && a < 1 / 0 ? a : +el.dataset.at; };
  /* 又领了一条：在原来那一幕上改数、改圆点和宝箱，羊从它这会儿站的地方接着走（still = 不走，直接到）。
   * 2026-12-24 用户：连着点「领取」羊会闪现。原来每领一条整幕换新的，新的从「上一条该走到的那一步」起步，羊还在半路就被挪过去了，云和木箱也跟着从头动 */
  function step(el, html, still) {
    const box = document.createElement('div'); box.innerHTML = html;
    const nw = box.firstElementChild, A = (x, q) => [...x.querySelectorAll(q)], em = [A(el, '.sp > em'), A(nw, '.sp > em')], bx = [A(el, '.way .bx'), A(nw, '.way .bx')], at = +nw.dataset.at;
    if (still || at < +el.dataset.at || el.dataset.n !== nw.dataset.n || em[0].length !== em[1].length || bx[0].length !== bx[1].length) { el.replaceWith(nw); return; }
    const a0 = pos(el), go = el._wk || at - a0 > 0.02;
    el.className = nw.className + (go ? ' is-walk' : ''); el.dataset.at = at;
    el.querySelector('.hd').innerHTML = nw.querySelector('.hd').innerHTML;
    em[0].forEach((x, i) => { x.className = em[1][i].className; });
    bx[0].forEach((x, i) => CH.swap(x, bx[1][i]));
    if (go) walk(el, a0);
  }

  /* 任务前面的图：44 格，画的都是牌桌上见过的东西 */
  const INK = '#1d1b18', RED = '#b4392c';
  const SU = { h: 'M0 9C-8 3-9.5-1-9.5-4A4.9 4.9 0 0 1 0-5.6 4.9 4.9 0 0 1 9.5-4C9.5-1 8 3 0 9Z', s: SPADE, d: 'M0-10 7.6 0 0 10-7.6 0Z' };
  const cd = (x, y, r, k, w) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + (w || 1) + ')"><rect x="-10" y="-14" width="20" height="28" rx="3.6" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.7"/><path transform="scale(.66)" d="' + SU[k] + '" fill="' + (k === 's' ? INK : RED) + '"/></g>';
  const svg = (h, v) => '<svg viewBox="' + (v || '0 0 44 44') + '" aria-hidden="true">' + h + '</svg>';
  const heads = (a, b) => { const V = root.GongzhuAvatars, s = (id) => (V && V.svg ? V.svg(id) : ''); return '<span class="hds"><i>' + s(a) + '</i><i>' + s(b) + '</i></span>'; };
  const ln = (h, c) => '<g fill="none" stroke="' + (c || INK) + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + h + '</g>';
  const G = root.GZIC;   // 别处也用得到的几张从 gongzhu-icons.js 取，别在这里另画
  const IC = {
    r1: () => svg(cd(22, 22, 0, 's', 1.1)),
    r3: () => svg(cd(12.5, 24, -16, 'h', 0.95) + cd(31.5, 24, 16, 'd', 0.95) + cd(22, 21.5, 0, 's', 0.98)),
    r5: () => IC.r3(),
    r10: () => svg([6, 4, 2, 0].map((d) => '<rect x="' + (12 - d / 2) + '" y="' + (8 + d) + '" width="22" height="29" rx="4" fill="' + (d ? '#fffdf8' : RED) + '" stroke="' + INK + '" stroke-width="1.7"/>').join('') + '<rect x="15.5" y="11.5" width="15" height="22" rx="2.2" fill="none" stroke="#f3d9c9" stroke-width="1.2"/><ellipse cx="23" cy="22.5" rx="5" ry="3.8" fill="#f3d9c9"/><ellipse cx="21.3" cy="22.5" rx=".9" ry="1.5" fill="' + RED + '"/><ellipse cx="24.7" cy="22.5" rx=".9" ry="1.5" fill="' + RED + '"/>'),
    net1: () => heads('rabbit', 'fox'),
    ad: () => G.ad(),
    rl: () => G.bowl(),   // 救济粮：一碗猪币
    pig: () => svg(root.GZ_PIG ? root.GZ_PIG('awake') : '', '-4 0 148 126'),
    sheep: () => (root.GongzhuSocial ? root.GongzhuSocial.SHEEP_HEAD || '' : ''),
    dbl: () => svg('<circle cx="22" cy="22" r="15.5" fill="#fffdf8" stroke="#a9802f" stroke-width="1.8"/><circle cx="22" cy="22" r="12" fill="none" stroke="#d6a443" stroke-width="1.6"/><path d="M13.5 18.5l6 7M19.5 18.5l-6 7M24 19.6a3.6 3.6 0 1 1 6.5 2.2L24 26.5h7" fill="none" stroke="#8a6218" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    ah: () => svg([-26, -9, 9, 26].map((r) => '<g transform="rotate(' + r + ' 22 44)">' + cd(22, 19, 0, 'h', 0.86) + '</g>').join('')),
    gs: () => G.crown(),
    tut: () => G.big('tut'),
    pw: () => svg('<rect x="9" y="19" width="26" height="19" rx="5" fill="#e9c66e" stroke="' + INK + '" stroke-width="1.8"/>' + ln('<path d="M14.5 19v-4.5a7.5 7.5 0 0 1 15 0V19"/>') + '<ellipse cx="22" cy="28.5" rx="6" ry="4.4" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="20" cy="28.5" rx="1" ry="1.7" fill="#7c5a1c"/><ellipse cx="24" cy="28.5" rx="1" ry="1.7" fill="#7c5a1c"/>'),
    mail: () => svg('<rect x="6" y="11" width="32" height="23" rx="4" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8"/>' + ln('<path d="m8 13.5 14 11 14-11"/>') + '<circle cx="35" cy="12" r="4.5" fill="' + RED + '" stroke="' + INK + '" stroke-width="1.5"/>'),
    home: () => svg('<rect x="11" y="4" width="22" height="36" rx="5" fill="#fffdf8" stroke="' + INK + '" stroke-width="1.8"/><rect x="15" y="9.5" width="6" height="6" rx="1.6" fill="#e3d9c6"/><rect x="23" y="9.5" width="6" height="6" rx="1.6" fill="#e3d9c6"/><rect x="15" y="18" width="14" height="14" rx="4" fill="#f2a6b3" stroke="' + INK + '" stroke-width="1.4"/><ellipse cx="22" cy="25" rx="4" ry="3" fill="#e58799"/><ellipse cx="20.7" cy="25" rx=".7" ry="1.2" fill="#8e3348"/><ellipse cx="23.3" cy="25" rx=".7" ry="1.2" fill="#8e3348"/>'),
  };
  /* 2026-12-24 用户点「上线」，已默认（?gzti=0 回旧）。用户：任务页的图不好看、不统一：
   *  · 打满 N 局 = 手里拿着 N 张牌（同一副牌背，3 张 / 10 张），不再一条画花色、一条画牌背
   *  · 羊 = 牌桌上吃到羊时那一整只（♦J），大小照旁边的猪；变压器 = 牌桌上那株三叶草（♣10）；全红 = 吃到全红时那颗大红心
   *  四条成就正好 ♠ ♦ ♣ ♥ 各一样 */
  const TI = !/[?&]gzti=0/.test(root.location.search);
  if (TI) {
    const CR = '#f3d9c9', bk = (w, face) => '<rect x="-10" y="-14" width="20" height="28" rx="3.4" fill="' + RED + '" stroke="' + INK + '" stroke-width="' + w + '"/><rect x="-7.3" y="-11.3" width="14.6" height="22.6" rx="1.7" fill="none" stroke="' + CR + '" stroke-width="1.1"/>' +
      (face ? '<ellipse rx="4.6" ry="3.5" fill="' + CR + '"/><ellipse cx="-1.6" rx=".85" ry="1.4" fill="' + RED + '"/><ellipse cx="1.6" rx=".85" ry="1.4" fill="' + RED + '"/>' : '');
    const fan = (n, a, o) => svg(Array.from({ length: n }, (_, i) => '<g transform="rotate(' + P((i - (n - 1) / 2) * a) + ' 22 ' + o.o + ') translate(22 ' + o.y + ') scale(' + o.k + ')">' + bk(o.w, i === n - 1) + '</g>').join(''));
    IC.r1 = () => fan(1, 0, { o: 40, y: 22, k: 1.05, w: 1.7 });
    IC.r3 = () => fan(3, 16, { o: 44, y: 21.5, k: 0.96, w: 1.7 });
    IC.r5 = () => fan(5, 11, { o: 42, y: 20.5, k: 0.86, w: 1.6 });
    IC.r7 = () => fan(7, 8.2, { o: 42, y: 20.5, k: 0.82, w: 1.4 });
    IC.r10 = () => fan(10, 5.8, { o: 42, y: 20.5, k: 0.78, w: 1.2 });
    const A = () => root.GZ_ART || {}, old = { sheep: IC.sheep, dbl: IC.dbl };
    IC.sheep = () => (A().sheep ? A().sheep.replace('viewBox="0 0 120 106"', 'viewBox="1 -7 118 118"') : old.sheep());
    IC.dbl = () => (A().text ? svg('<g fill="' + INK + '"><circle cx="22" cy="12.2" r="9.2"/><circle cx="11.7" cy="25" r="9.2"/><circle cx="32.3" cy="25" r="9.2"/><path d="M14 16h16v14H14Z"/><path d="M22 24c.4 8 2 12.300 6.600 15.300H15.400C20 36.300 21.600 32 22 24Z"/></g>' +
      '<circle cx="22" cy="21.500" r="12.300" fill="#fff6dc" stroke="' + INK + '" stroke-width="1.4"/><circle cx="22" cy="21.500" r="10.700" fill="none" stroke="#d6a443" stroke-width="2"/>' + A().text('×2', 21.8, 26.6, 14, 'fill="' + INK + '" stroke="' + INK + '" stroke-width="50"')) : old.dbl());
    /* 变压器 = 牌桌上那株三叶草（gongzhu.js DBL；2026-12-24 上线，?gzx2=0 回到黑草花 + 圆章） */
    const dbl0 = IC.dbl;
    IC.dbl = () => A().dbl || dbl0();
    IC.ah = () => G.heart();
  }
  // 组队两条：组队 = 那条蓝帆船；赢一局 = 我方蓝旗（战绩页「赢」、盘终插在坡顶的那面）
  IC.tm3 = () => G.team();
  IC.tw1 = () => (root.GongzhuTeam ? root.GongzhuTeam.flag(0).replace('class="gztm-flag" viewBox="0 0 74 128"', 'viewBox="-1 -4 76 76"').replace('V128', 'V70') : '');
  IC.net = IC.net1; IC.home1 = IC.home;
  const ic = (k) => '<i class="ti">' + (IC[k] ? IC[k]() : '') + '</i>';
  const bar = (v, m) => '<span class="br"><i style="width:' + Math.round(Math.min(1, v / m) * 100) + '%"></i></span><small class="pg">' + Math.min(v, m) + ' / ' + m + '</small>';
  /* 一盘打完的领奖台：台子立在同一座山坡上，前三名背后是太阳；山脚以下还是弹窗的白底 */
  // 天、太阳、两朵云、远近两道山、最前面的白坡；.bd = 桌布那幅画
  function backdrop(x1, y1, x2, y2) {
    const A = '#efdccf', B = '#ead2c4', gd = Array.from({ length: 41 }, (_, i) => (i ? 'L' : 'M') + P(i * 2.5) + ' ' + P(22 - 16 * Math.sin(Math.PI * i / 40))).join('');
    return '<div class="sky"><i class="sun"></i>' + cloud(x1, y1, 44, 0) + cloud(x2, y2, 38, -9) + '</div><div class="sp"><svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(far, A) + '</svg>' + '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + H + '" preserveAspectRatio="none">' + hill(mid, B) + '</svg></div><i class="bd"></i><svg class="gr" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="' + gd + 'V41H0Z"/><path class="e" d="' + gd + '"/></svg>';
  }
  /* 领奖台最前面再加一道坡（2026-12-25 用户：台子底下和第四名之间一刀切，太生硬）：盖住三根台子的脚，坡上是这款桌布的小景，颜色往下化进白地。
   * 画在 set/<桌布>-front.svg（没有画的桌布用 paper 那张）。用户当天点「六款桌布都上线」，已默认；?gzgd=0 回旧 */
  const GD = (() => { const q = /[?&]gzgd=(\w+)/.exec(root.location.search); try { if (q) root.sessionStorage.setItem('gzgd.pv', q[1]); return root.sessionStorage.getItem('gzgd.pv') !== '0'; } catch (_) { return !q || q[1] !== '0'; } })();
  function podium(d) {
    d.classList.add('has-pod');
    d.insertAdjacentHTML('afterbegin', '<div class="gzdy is-pod" aria-hidden="true">' + backdrop('8%', '22%', '84%', '22%') + '</div>');
    const sky = d.firstElementChild, pod = d.querySelector('.gzp-podium');
    if (GD) { d.classList.add('has-gd'); pod.insertAdjacentHTML('afterend', '<i class="gzp-front" aria-hidden="true"></i>'); }
    const fit = () => {   // 地面跟着台子脚下走：从结算页接过来时弹窗正在从高收到矮，台子会跟着往上挪，只量一次会对不上
      let y = pod.offsetHeight;
      for (let e = pod; e && e !== d; e = e.offsetParent) y += e.offsetTop;
      sky.style.height = (y + 12) + 'px';
    };
    fit();
    if (root.ResizeObserver) { const ro = new root.ResizeObserver(() => (sky.isConnected ? fit() : ro.disconnect())); ro.observe(d); }
  }
  /* 每局结算页也照排行榜加点缀，两页都跟着正在用的桌布走（2026-12-24 用户点「两页都上线」，已默认；?gzst=0 回旧）
   * 每局结算页：标题、本局得失、余额摆在天上一行，底下一条布景（和领奖台同一片山坡），山脚以下是四家的分。
   * 布景画在 assets/images/gongzhu/set/：<桌布>.svg = 结算页那条，<桌布>-pod.svg = 领奖台贴底那幅，<桌布>-lead.svg = 领奖台左边那样主角；
   * 改了图把 ?v= 加 1（样式里和下面 pre() 两处）。宣纸和没有画的桌布用原来那片山坡 */
  const ST = (() => { const q = /[?&]gzst=(\w+)/.exec(root.location.search); try { if (q) root.sessionStorage.setItem('gzst.pv', q[1]); return root.sessionStorage.getItem('gzst.pv') !== '0'; } catch (_) { return !q || q[1] !== '0'; } })();
  if (ST) document.documentElement.classList.add('gzstl');   // 别叫 gzst：那是设置页（gongzhu-set-pv.js）的名字，撞了会把它的 h3 样式漏到所有页面
  function settle(d) {
    const h = d.querySelector(':scope > h2'), st = d.querySelector('.gze-strip');
    if (!ST || !h || !d.querySelector('.gzb')) return;
    d.classList.add('has-rd');
    h.insertAdjacentHTML('beforebegin', '<div class="gzdy is-rd" aria-hidden="true">' + backdrop('17%', '47%', '74%', '52%') + '</div>');
    if (st) h.after(st);
    const bal = st && st.querySelector('.gze-bal');
    if (bal && root.ResizeObserver) { const ro = new root.ResizeObserver(() => (bal.isConnected ? clear(d, h, bal) : ro.disconnect())); ro.observe(bal); }
  }
  // 余额过百万时，右边的胶囊会压到正中间的「第 N 局」：标题往左让到离它 14 像素（金币落进去时胶囊会鼓一下，要留出来；2026-12-26 刁钻测试第八轮）。
  // 胶囊用排版位置量，不受鼓一下影响；弹窗正在放大进场，标题的宽要除以缩放
  function clear(d, h, bal) {
    const r = document.createRange(); r.selectNodeContents(h);
    const half = r.getBoundingClientRect().width / (d.getBoundingClientRect().width / d.offsetWidth || 1) / 2;
    const over = d.clientWidth / 2 + half + 14 - (bal.offsetParent.offsetLeft + bal.offsetLeft);
    h.style.paddingRight = over > 0.5 ? 2 * over + 'px' : '';
  }
  // 正在用哪款桌布记在 <html data-gzft>（gongzhu-shop-pv.js applyLooks 写，比这份文件先跑）：布景的图先下好，弹窗出来时就在
  const ST_ART = { vip: ['vip', 'vip-pod'], qing: ['qing', 'qing-pod', 'qing-lead'], pond: ['pond', 'pond-pod', 'pond-lead'], snow: ['snow', 'snow-pod'], wheat: ['wheat', 'wheat-pod', 'wheat-lead'] };
  if (ST) {
    const de = document.documentElement; let was = '';
    const pre = () => { if (de.dataset.gzft === was) return; was = de.dataset.gzft; (ST_ART[was] || []).concat(GD ? (ST_ART[was] ? was : 'paper') + '-front' : []).forEach((f) => { new Image().src = '/assets/images/gongzhu/set/' + f + '.svg?v=1'; }); };
    pre(); new MutationObserver(pre).observe(de, { attributes: true, attributeFilter: ['data-gzft'] });
  }
  root.GongzhuDay = { scene, walk, pos, step, ic, bar, shop, club, podium, settle };

  root.GongzhuDay.kit = { cloud, tree, tuft, hill, line, wide, far, mid, yy, H };   // 战绩页 / 流水页的山脊走势图（gongzhu-ridge-pv.js）、设置页 / 教程页（gongzhu-set-pv.js）也用这几样
  const css = document.createElement('style');
  css.textContent = `
/* ── 整页：没有卡片，天 → 山脊 → 白地铺到底 ── */
.gzmp:is(.is-v-sign, .is-v-task) { background: #f8ebe0; }
.gzmp:is(.is-v-sign, .is-v-task) .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #fffdf8 45%); }
.gzmp:is(.is-v-sign, .is-v-task) .gzmp-in { flex: 1 0 auto; display: flex; flex-direction: column; gap: 0; width: 100%; max-width: none; background: #fffdf8; }
.gzmp:is(.is-v-sign, .is-v-task) .gzmp-sign { flex: 1 0 auto; display: flex; flex-direction: column; border: 0; border-radius: 0; box-shadow: none; background: #fffdf8; }
.gzmp.is-v-sign .gzmp-sign { padding: 0; }
.gzmp:not(.is-v-task) .gzdy.is-task, .gzmp:not(.is-v-sign) .gzdy.is-sign { display: none; }
/* 布景 */
/* 天的最底下 4px 直接就是地的颜色（--gnd）：浏览器放大缩小、Windows 缩放 125% 时，地的底边落在半个像素上，天色会从缝里透成一条横线（2026-12-26 刁钻测试第二十七轮） */
.gzdy { --gnd: #fffdf8; position: relative; flex: 1 0 auto; overflow: hidden; min-height: 168px; background: var(--gnd) linear-gradient(#f8ebe0, #f6e2d5 calc(100% - 4px), var(--gnd) calc(100% - 4px)) no-repeat; --pg: clamp(62px, 9.4vh, 90px); }
.gzdy .rd > svg, .gzdy .ft, .gzdy .pk { overflow: visible; }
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
.gzdy .hd .gzvp-hx { margin: 0; } .gzdy .hd p .gzvp-hx { margin-left: 4px; }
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
.gzdy .bx svg { width: 44px; } .gzdy .bx.is-top svg { width: 64px; } .gzdy.has-bx .end { transform: translate(-33%, calc(-100% + 7px)); }
.gzdy.is-past .sp { right: max(94px, calc(50% - 280px)); } .gzdy.is-past .end { left: calc(100% + 26px); transform: translate(0, calc(-100% + 7px)); }
.gzdy .way { display: grid; justify-items: center; transform: translate(-50%, 17px); }
.gzdy .way::before { content: ''; position: absolute; left: 50%; top: -11px; height: 11px; border-left: 2.5px dotted #cdb99b; margin-left: -1px; }
.gzdy.is-hang .sp em.is-bx { width: 18px; height: 18px; margin: -9px 0 0 -9px; border: 3px solid #c99a3a; background: #fbe6ae; } .gzdy.is-hang .sp em.is-bx.on { border-color: #b4392c; background: #b4392c; box-shadow: inset 0 0 0 2px #fbe6ae; }
.gzdy.is-hang .way { transform: translate(-50%, 22px); } .gzdy.is-hang .way::before { top: -12px; height: 10px; border-left-color: #c99a3a; }
.gzdy.is-hang .way.is-up { transform: translate(57px, calc(-100% + 6px)); } .gzdy.is-hang .way.is-up::before { display: none; }
.gzdy.is-hang { min-height: 196px; } .gzdy.is-hang.is-task { height: clamp(209px, 20vh + 62px, 236px); } .gzdy.is-hang.is-task .sp { bottom: 14px; } .gzdy.is-hang.is-task .sp::before { content: ''; position: absolute; left: -900%; right: -900%; top: calc(100% - 1px); height: 16px; background: #fffdf8; }   /* 木箱挂在路下面，坡底多留一条 */
.gzdy.is-hang .bx svg { width: 42px; } .gzdy.is-hang .bx.is-top svg { width: 58px; }
.gzdy.is-hang .who { margin-top: calc(var(--pg) * -.815 - 11.5px); } .gzdy.is-hang.is-atbx .who { margin-top: calc(var(--pg) * -.815 - 14.5px); } .gzdy.is-hang.is-at0 .who { margin-top: calc(var(--pg) * -.815 - 3px); } .gzdy.is-hang.is-at0 .r1 { display: none; }
@media (min-width: 600px) { .gzdy.is-hang .sp { right: max(104px, calc(50% - 280px)); } .gzdy.is-hang .way.is-up { transform: translate(62px, calc(-100% + 6px)); } }
/* 手机上圆点挨得近：猪 / 羊小一圈、站在圆点偏后一点，不碰到下一个；右边给红箱留地方 */
@media (max-width: 599px) { .gzdy.is-hang { --pg: clamp(56px, 8.5vh, 80px); } .gzdy.is-hang .sp { left: 38px; right: 100px; } .gzdy.is-hang .who { margin-left: calc(var(--pg) * -.5 - 3px); } .gzdy.is-hang.is-at0 .who { margin-left: calc(var(--pg) * -.5 - 5px); } }
/* 小屏箱子再小一点，跳起来也碰不到旁边的圆点 */
@media (max-width: 374px) { .gzdy.is-hang .sp { right: 82px; } .gzdy.is-hang .way { transform: translate(-50%, 24px); } .gzdy.is-hang .way::before { top: -13px; height: 11px; } .gzdy.is-hang .way.is-up { transform: translate(46px, calc(-100% + 6px)); } .gzdy.is-hang .bx svg { width: 38px; } .gzdy.is-hang .bx.is-top svg { width: 50px; } }
.gzdy.is-rope .way:not(.is-up) { transform: translate(-50%, 0); } .gzdy.is-rope .way:not(.is-up)::before { display: none; } .gzdy.is-rope .way:not(.is-up) .bx svg { width: 52px; }
@media (max-width: 340px) { .gzdy.is-rope { --sw: .4; } }   /* 最窄的屏圆点挤，晃小一点才不碰到旁边那颗 */
.gzdy .who { left: calc(var(--u) * 100%); top: var(--y); width: var(--pg); height: var(--pg); margin: calc(var(--pg) * -.815) 0 0 calc(var(--pg) * -.5); }
.gzdy .who svg { display: block; width: 100%; height: 100%; overflow: visible; }
.gzdy.is-walk .who { transition: left .11s linear, top .11s linear, margin .3s ease-out; } .gzdy.is-walk .r1 { transition: clip-path .11s linear; }
.gzdy.is-walk .gzp-la rect { animation: gzp-leg .15s ease-in-out infinite alternate; } .gzdy.is-walk .gzp-lb rect { animation: gzp-leg .15s ease-in-out infinite alternate-reverse; }
/* 迈一步起落一次，和腿同一拍；起来越来越慢、落下越来越快 */ .gzdy.is-walk .who svg { animation: gzdyBob .15s infinite; } @keyframes gzdyBob { 0%, 100% { transform: none; animation-timing-function: cubic-bezier(.33, .67, .67, 1); } 50% { transform: translateY(-1.6px); animation-timing-function: cubic-bezier(.33, 0, .67, .33); } }
.gzdy.is-joy .gzp-joy { display: inline; } .gzdy.is-joy .gzp-eye { display: none; }
/* 签到：月历直接摆在地上，格子跟着屏幕高低长；主键在最底 */
.gzmp.is-v-sign .gzmp-act.is-rw.sq { flex: none; box-sizing: border-box; width: 100%; max-width: 520px; margin: 2px auto 0; padding: 0 20px; gap: 6px; --ch: var(--chd, clamp(44px, 7.7vh, 72px)); }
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
.gzmp.is-v-sign .gzsg-go { width: calc(100% - 40px); max-width: 480px; height: 52px; margin: 0 auto; font-size: 18px; }
/* 一屏放不下时（矮手机；月历排到六行的月份，普通手机也放不下）键停在屏幕底下，月历从它底下滑过去；以前整颗键在屏幕外面（2026-12-26 刁钻测试第十六轮） */
.gzsg-ft { flex: none; padding: 20px 0 calc(env(safe-area-inset-bottom, 0px) + 22px); } .gzsg-ft.is-pin { position: sticky; bottom: 0; z-index: 2; background: linear-gradient(rgba(255, 253, 248, 0), #fffdf8 18px); pointer-events: none; } .gzsg-ft.is-pin .gzsg-go { pointer-events: auto; }
@media (max-height: 600px) { .gzdy { min-height: 146px; } .gzmp.is-v-sign .gzsg-go { height: 46px; } .gzsg-ft { padding-top: 14px; } }
/* 任务：一路排下来，分段只用一条带字的细线 */
.gzmp.is-v-task .gzmp-sign { padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 34px); }
.gzmp.is-v-task .gzmp-sign > .gzmp-h2 { display: none !important; }
.gzmp.is-v-task .gzmp-tks { box-sizing: border-box; width: 100%; max-width: 600px; margin: 0 auto; padding: 0 20px; }
.gzmp.is-v-task .gzmp-tkpane, .gzmp.is-v-task .gzmp-tkpane[hidden] { display: block; }
.gzmp.is-v-task .gzmp-tkpane::before { display: block; margin: 0; padding: 16px 0 6px; font-size: 14px; font-weight: 700; letter-spacing: .3em; text-indent: .3em; text-align: center; color: #6a6358; background: linear-gradient(90deg, #ded3c0 calc(50% - 2.5em), transparent 0 calc(50% + 2.5em), #ded3c0 0) 0 calc(50% + 5px) / 100% 1px no-repeat; }
.gzmp.is-v-task .gzmp-tkpane[data-tkpane="n"]::before { content: '对局'; } .gzmp.is-v-task .gzmp-tkpane[data-tkpane="p"]::before { content: '成就'; } .gzmp.is-v-task .gzmp-tkpane[data-tkpane="k"]::before { content: '账号'; } .gzmp.is-v-task .gzmp-tkpane[data-tkpane="a"]::before { content: '福利'; }
/* 「福利」（?gzadp=0 回旧）：看广告、救济粮在上，账号那三条（gongzhu-id-pv.js paintTk 另插的一栏）接在下面，不再单写「账号」 */
.gzmp.is-v-task .gzmp-tkpane[data-tkpane="a"] ~ .gzmp-tkpane[data-tkpane="k"]::before { display: none; } .gzmp.is-v-task .gzmp-rl .t { white-space: nowrap; } .gzmp.is-v-task .gzmp-tk.gzmp-rl .t small { margin-left: 8px; font: inherit; font-size: 13px; font-weight: 600; line-height: 1; color: #8a8273; } .gzmp.is-v-task [data-tkpane="a"] .gzmp-tk .nm b { min-width: 82px; box-sizing: border-box; } .gzmp.is-v-task [data-tkpane="a"] .gzmp-tk .nm .pg { min-width: 28px; } @media (max-width: 340px) { .gzmp.is-v-task .gzmp-tk.gzmp-rl .t small { margin-left: 5px; font-size: 11.5px; } }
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
/* 每类里排先后（?gztks=0 回旧，次序由 gongzhu-me-pv.js 的 tkOrd 写在每条的 order 上）；账号三条（k）放在福利（a）里面，外框不算、三条直接和福利一起排 */
.gzmp.is-v-task.is-tks .gzmp-tkpane { display: flex; flex-direction: column; } .gzmp.is-v-task.is-tks .gzmp-tkpane .gzmp-tkpane { display: contents; } .gzmp.is-v-task.is-tks .gzmp-tkpane .gzmp-tkpane::before { display: none; }
.gzmp.is-v-task.is-tks .gzmp-tk .t { transition: color .2s; } .gzmp.is-v-task.is-tks .gzmp-tk .ti { transition: opacity .2s; }
/* 顶上切换分类 */
.gzmp.is-v-task.is-tks .gzmp-tkpane[hidden] { display: none; } .gzmp.is-v-task.is-tks .gzmp-tkpane::before { display: none; }
.gztk-bar { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 14px; box-sizing: border-box; width: 100%; max-width: 600px; margin: 0 auto; padding: 14px 20px 8px; background: #fffdf8; }
.gztk-bar::before, .gztk-bar::after { content: ''; flex: 1; height: 1px; background: #ded3c0; }
.gztk-bar .gzmp-tktabs button { padding: 8px 20px; font-size: 15px; } .gztk-bar .gzmp-tktabs [data-tktab="k"] { display: none; }
.gztk-bar .gzmp-tktabs button i { top: -8px; right: 2px; }
/* 一次只看一类，省出来的地方给上面那一幕和每条之间；底下按最多的那栏（5 条）留高，切换时页面不跳 */
.gzmp.is-v-task.is-tks { --tkh: clamp(62px, 8.4vh, 74px); } .gzmp.is-v-task.is-tks .gzmp-tk { min-height: var(--tkh); } .gzmp.is-v-task.is-tks .gzmp-tks { min-height: calc(var(--tkh) * 5); }
.gzmp.is-tks .gzdy.is-hang.is-task { height: clamp(209px, 33vh, 300px); }
@media (max-width: 350px) { .gzmp.is-v-task .gzmp-tk .wd { display: none; } }
/* ── 商店 ── */
.gzmp.gzsh-shop.is-day { background: #f8ebe0; }
.gzmp.gzsh-shop.is-day .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #fffdf8 45%); }
.gzmp.gzsh-shop.is-day .gzmp-in { flex: 1 0 auto; display: flex; flex-direction: column; gap: 0; width: 100%; max-width: none; padding: 0; background: #fffdf8; }
.gzdy.is-shop { flex: none; height: clamp(196px, 29.5vh, 268px); }
.gzdy.is-shop .sun { left: 50%; right: auto; top: 2%; width: 236px; height: 236px; margin-left: -118px; }
.gzdy.is-shop .sp { bottom: 74px; }
.gzdy .tb { position: absolute; left: 0; right: 0; bottom: 0; height: ${TB}px; }
.gzdy .tb .ct { position: absolute; inset: 0; } .gzdy .tb svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.gzdy .tb path { vector-effect: non-scaling-stroke; } .gzdy .tb .e0 { fill: none; stroke: #cdb99b; stroke-width: 3; }
/* 牌扇 / 头像框换来换去时新旧两份叠在 .arts 里（shop-pv swapArt）：旧的淡掉多少新的就补多少，相加起来阴影和边不变；.art 一直自成一层，动画收尾时不会重画 */
.gzdy .arts { position: absolute; inset: 0; isolation: isolate; pointer-events: none; } .gzdy .arts.is-x > .art { mix-blend-mode: plus-lighter; }
.gzdy .art { position: absolute; left: 50%; bottom: 46px; width: 0; height: 0; pointer-events: auto; will-change: opacity; }
.gzdy .art .gzsh-fan { left: 0; top: 0; margin: 0; }
.gzdy .art .gzsh-bk { width: 80px; height: 112px; left: -40px; top: -112px; border-radius: 8px; box-shadow: 0 4px 12px rgba(20, 18, 15, .28); }
.gzdy .art .f1 { transform: translateX(-46px) rotate(-14deg); } .gzdy .art .f2 { transform: translateY(-8px); } .gzdy .art .f3 { transform: translateX(46px) rotate(14deg); }
.gzdy.is-shop .ct { transition: background-color .25s; } @keyframes gzdyArt { from { opacity: 0; } }
.gzdy .art .gzsh-av { position: absolute; width: 132px; height: 132px; left: -66px; bottom: -14px; } .gzdy .art .gzsh-face { inset: 12px; background: #fffdf8; }
.gzdy.is-shop .hd { gap: 7px; } .gzdy.is-shop .hd p { font-size: 27px; letter-spacing: .04em; }
.gzdy.is-shop .hd .gzsh-tag { font-size: 14px; }
@media (max-height: 760px) and (max-width: 600px) { .gzdy.is-shop .art { left: 57%; transform: scale(.84); } .gzdy.is-shop .art .gzsh-av { width: 142px; height: 142px; left: -71px; } }   /* 三个分类里同一样东西大小、位置都一样，切来切去不跳 */
@media (max-width: 350px) { .gzdy.is-shop .art { left: 60%; } }
.gz-dialog.has-pod { position: relative; } .gz-dialog.has-pod > :not(.is-pod) { position: relative; z-index: 1; } .gz-dialog.has-pod .gzp-podium { border-bottom-color: transparent; }
.gzdy.is-pod { position: absolute; left: 0; right: 0; top: 0; min-height: 0; padding: 0; z-index: 0; overflow: hidden; border-radius: inherit; border-bottom-left-radius: 0; border-bottom-right-radius: 0; background: linear-gradient(#f8ebe0 40%, #fbe9d8); } .gz-dialog.is-scroll .is-pod { display: none; }
.gzdy.is-pod .sun { left: 50%; right: auto; top: auto; bottom: 96px; width: 270px; height: 270px; margin-left: -135px; } .gzdy.is-pod .sp { bottom: 16px; }
.gzdy.is-pod .gr { position: absolute; left: 0; bottom: 0; width: 100%; height: 40px; } .gzdy.is-pod .gr path { fill: #fffdf8; } .gzdy.is-pod .gr .e { fill: none; stroke: #cdb99b; stroke-width: 3; vector-effect: non-scaling-stroke; }
.gzdy:is(.is-pod, .is-rd) .bd { display: none; position: absolute; left: 0; right: 0; bottom: 0; height: 100%; background: no-repeat 50% 100% / 100% auto; }
/* 每局结算页的布景 + 两页跟着桌布走（?gzst=0 回旧） */
.gz-dialog.has-rd { isolation: isolate; position: relative; padding-top: 18px; --bw: min(440px, 100vw - 32px); --bh: calc(var(--bw) * .22); }
.gz-dialog.has-rd > h2 { box-sizing: content-box; height: 30px; margin: 0; padding: 0 0 calc(var(--bh) + 6px); line-height: 30px; text-align: center; }
.gz-dialog.has-rd > .gze-strip { position: absolute; left: 20px; right: 20px; top: 18px; height: 30px; margin: 0; padding: 0; }
@media (max-height: 700px) { .gz-dialog.has-rd { --bh: calc(var(--bw) * .16); } .gzdy.is-rd .bd { background-position: 50% calc(100% + 14px); } }   /* 矮屏：和以前一样高，不挤底下四家的分 */
@media (max-height: 540px) and (min-width: 500px) { .gz-dialog.is-settle { max-height: calc(100% + 12px); } .gz-dialog.has-rd { --bh: 18px; padding-bottom: 14px; } .gz-dialog.has-rd > h2 { margin-bottom: 8px; } .gz-dialog.has-rd .gzb-row { padding-top: 4px; padding-bottom: 5px; } .gz-dialog.has-rd .gzb-row:last-child { padding-bottom: 9px; } }   /* 又宽又矮的窗口（笔记本把系统放大、窗口拉扁）：景收矮、上下各留 10，四家一屏看全 */
@media (max-width: 374px) { .gz-dialog.has-rd > h2 { font-size: 18px; } .has-rd > .gze-strip .gze-bal { font-size: 14px; } }
@media (max-width: 350px) { .gz-dialog.has-rd > h2 { font-size: 16px; } .has-rd > .gze-strip .gzp-pay { gap: 2px; font-size: 13px; } .has-rd > .gze-strip .gzp-pay .gzme-coin { width: 18px; height: 18px; } .has-rd > .gze-strip .gze-bal { font-size: 13px; padding-right: 8px; } .has-rd > .gze-strip .gze-bal .gzme-coin { width: 19px; height: 19px; } }
.gzdy.is-rd { position: absolute; left: 0; right: 0; top: 0; height: calc(48px + var(--bh)); min-height: 0; padding: 0; z-index: -1; border-radius: inherit; border-bottom-left-radius: 0; border-bottom-right-radius: 0; background: linear-gradient(#f8ebe0 40%, #fbe9d8); }
/* 天、布景图、远山都停在离底 4px 的地方，底下只有地：不然手机像素不是整数倍时底边透出一条横线（同 .gzdy --gnd） */
.gzdy.is-rd { box-sizing: border-box; padding-bottom: 4px !important; background-clip: content-box !important; } .gzdy.is-rd .bd { clip-path: inset(0 0 4px); } .gzdy.is-rd .sp { clip-path: inset(-300px -900px 38px); }
.gzdy.is-rd .sun { left: 50%; right: auto; top: -62px; width: 190px; height: 190px; margin-left: -95px; }
.gzdy.is-rd .sp { bottom: -34px; }
.gzdy:is(.is-rd, .is-pod) .gr { position: absolute; left: 0; bottom: 0; width: 100%; } .gzdy.is-rd .gr { height: 22px; }
.gzdy.is-rd .gr path { fill: #fffdf8; } .gzdy.is-rd .gr .e { fill: none; stroke: #cdb99b; stroke-width: 3; vector-effect: non-scaling-stroke; }
html.gzstl[data-gzft='vip'] .gzdy:is(.is-pod, .is-rd) { background: linear-gradient(#f6eedb 0%, #f1e4c6 75%, #ecdcb6); } html.gzstl[data-gzft='vip'] .gzdy:is(.is-pod, .is-rd) .bd { display: block; background-image: url(/assets/images/gongzhu/set/vip.svg?v=1); } html.gzstl[data-gzft='vip'] .gzdy.is-pod .bd { background-image: url(/assets/images/gongzhu/felt/jiangshan-cloud.svg?v=3), url(/assets/images/gongzhu/felt/jiangshan-cloud.svg?v=3), url(/assets/images/gongzhu/set/vip-pod.svg?v=1); background-position: 22px 26px, calc(100% - 26px) 88px, 50% 100%; background-size: 82px auto, 58px auto, 100% auto; } html.gzstl[data-gzft='vip'] .gzdy:is(.is-pod, .is-rd) .sp { display: none; } html.gzstl[data-gzft='vip'] .gzdy:is(.is-pod, .is-rd) .gr .e { stroke: #c79a3e; }
html.gzstl[data-gzft='qing'] .gzdy:is(.is-pod, .is-rd) { background: linear-gradient(#fdf5ec 0%, #fcebe0 60%, #f9dfd2); } html.gzstl[data-gzft='qing'] .gzdy:is(.is-pod, .is-rd) .bd { display: block; background-image: url(/assets/images/gongzhu/set/qing.svg?v=1); } html.gzstl[data-gzft='qing'] .gzdy.is-pod .bd { background-image: url(/assets/images/gongzhu/set/qing-lead.svg?v=1), url(/assets/images/gongzhu/set/qing-pod.svg?v=1); background-position: 0 100%, 50% 100%; background-size: auto 100%, 100% auto; } html.gzstl[data-gzft='qing'] .gzdy:is(.is-pod, .is-rd) .sp { display: none; } html.gzstl[data-gzft='qing'] .gzdy:is(.is-pod, .is-rd) .gr .e { stroke: #a9b980; }
html.gzstl[data-gzft='pond'] .gzdy:is(.is-pod, .is-rd) { background: linear-gradient(#eaf3ee 0%, #d8e9e3 55%, #bcd9d1); } html.gzstl[data-gzft='pond'] .gzdy:is(.is-pod, .is-rd) .bd { display: block; background-image: url(/assets/images/gongzhu/set/pond.svg?v=1); } html.gzstl[data-gzft='pond'] .gzdy.is-pod .bd { background-image: url(/assets/images/gongzhu/set/pond-lead.svg?v=1), url(/assets/images/gongzhu/set/pond-pod.svg?v=1); background-position: 0 100%, 50% 100%; background-size: auto 100%, 100% auto; } html.gzstl[data-gzft='pond'] .gzdy:is(.is-pod, .is-rd) .sp { display: none; } html.gzstl[data-gzft='pond'] .gzdy:is(.is-pod, .is-rd) .gr .e { stroke: #8fbcab; }
html.gzstl[data-gzft='snow'] .gzdy:is(.is-pod, .is-rd) { background: linear-gradient(#eef3f6 0%, #e3ebf1 70%, #dbe6ee); } html.gzstl[data-gzft='snow'] .gzdy:is(.is-pod, .is-rd) .bd { display: block; background-image: url(/assets/images/gongzhu/set/snow.svg?v=1); } html.gzstl[data-gzft='snow'] .gzdy.is-pod .bd { background-image: url(/assets/images/gongzhu/felt/snow-flakes2.svg?v=3), url(/assets/images/gongzhu/set/snow-pod.svg?v=1); background-position: 0 0, 50% 100%; background-size: 100% auto, 100% auto; } html.gzstl[data-gzft='snow'] .gzdy:is(.is-pod, .is-rd) .sp { display: none; } html.gzstl[data-gzft='snow'] .gzdy:is(.is-pod, .is-rd) .gr .e { stroke: #b5cad7; }
html.gzstl[data-gzft='wheat'] .gzdy:is(.is-pod, .is-rd) { background: linear-gradient(#fdf7e7 0%, #fbefd0 60%, #f8e4b4); } html.gzstl[data-gzft='wheat'] .gzdy:is(.is-pod, .is-rd) .bd { display: block; background-image: url(/assets/images/gongzhu/set/wheat.svg?v=1); } html.gzstl[data-gzft='wheat'] .gzdy.is-pod .bd { background-image: url(/assets/images/gongzhu/set/wheat-lead.svg?v=1), url(/assets/images/gongzhu/felt/wheat-birds.svg?v=3), url(/assets/images/gongzhu/set/wheat-pod.svg?v=1); background-position: 0 100%, 27% 16px, 50% 100%; background-size: auto 100%, 54px auto, 100% auto; } html.gzstl[data-gzft='wheat'] .gzdy:is(.is-pod, .is-rd) .sp { display: none; } html.gzstl[data-gzft='wheat'] .gzdy:is(.is-pod, .is-rd) .gr .e { stroke: #d3a651; }
.gzdy.is-pod .bd { bottom: 0; }
/* 台子前面那道坡：图的宽窄跟着弹窗，坡脊始终压在台子脚上 4px；后面那道坡也换成同一片地的颜色 */
.gz-dialog.has-gd > .gz-dialog-body { margin: 0 -20px; padding: 0 20px; }
.gzp-front { position: absolute; left: -20px; right: -20px; margin-top: -4px; aspect-ratio: 440 / 92; transform: translateY(-34.8%); pointer-events: none; background: url(/assets/images/gongzhu/set/paper-front.svg?v=1) 0 0 / 100% 100% no-repeat; }
.has-gd .gzp-rest { position: relative; }
.has-gd .gzdy.is-pod .gr path:not(.e) { fill: #f6eadb; }
html.gzstl[data-gzft='vip'] .gzp-front { background-image: url(/assets/images/gongzhu/set/vip-front.svg?v=1); } html.gzstl[data-gzft='vip'] .has-gd .gzdy.is-pod .gr path:not(.e) { fill: #f3e8cd; }
html.gzstl[data-gzft='qing'] .gzp-front { background-image: url(/assets/images/gongzhu/set/qing-front.svg?v=1); } html.gzstl[data-gzft='qing'] .has-gd .gzdy.is-pod .gr path:not(.e) { fill: #dbe2c2; }
html.gzstl[data-gzft='pond'] .gzp-front { background-image: url(/assets/images/gongzhu/set/pond-front.svg?v=1); } html.gzstl[data-gzft='pond'] .has-gd .gzdy.is-pod .gr path:not(.e) { fill: #cde4dc; }
html.gzstl[data-gzft='snow'] .gzp-front { background-image: url(/assets/images/gongzhu/set/snow-front.svg?v=1); } html.gzstl[data-gzft='snow'] .has-gd .gzdy.is-pod .gr path:not(.e) { fill: #f4f8fa; }
html.gzstl[data-gzft='wheat'] .gzp-front { background-image: url(/assets/images/gongzhu/set/wheat-front.svg?v=1); } html.gzstl[data-gzft='wheat'] .has-gd .gzdy.is-pod .gr path:not(.e) { fill: #f6e0ac; }
html.gzstl[data-gzft='vip'] .gzdy:is(.is-pod, .is-rd) .sun { background: radial-gradient(circle, #f2dba6 0 40%, rgba(242, 219, 166, .5) 41% 58%, rgba(242, 219, 166, .22) 59% 72%, transparent 73%); } html.gzstl[data-gzft='vip'] .gzdy:is(.is-pod, .is-rd) .cl { display: none; }
html.gzstl[data-gzft='pond'] .gzdy:is(.is-pod, .is-rd) .sun { background: radial-gradient(circle, rgba(255, 255, 255, .62) 0 40%, rgba(255, 255, 255, .34) 41% 58%, rgba(255, 255, 255, .16) 59% 72%, transparent 73%); } html.gzstl[data-gzft='pond'] .gzdy:is(.is-pod, .is-rd) .cl { display: none; }
html.gzstl[data-gzft='snow'] .gzdy:is(.is-pod, .is-rd) .sun { background: radial-gradient(circle, #fdf3dc 0 40%, rgba(253, 243, 220, .55) 41% 58%, rgba(253, 243, 220, .28) 59% 72%, transparent 73%); } html.gzstl[data-gzft='snow'] .gzdy:is(.is-pod, .is-rd) .cl { display: none; }
html.gzstl[data-gzft='wheat'] .gzdy:is(.is-pod, .is-rd) .sun { background: radial-gradient(circle, #fbe0a0 0 40%, rgba(251, 224, 160, .5) 41% 58%, rgba(251, 224, 160, .22) 59% 72%, transparent 73%); } html.gzstl[data-gzft='wheat'] .gzdy:is(.is-pod, .is-rd) .cl { display: none; }
html.gzstl[data-gzft='qing'] .gzdy.is-rd .cl, html.gzstl[data-gzft='qing'] .gzdy.is-pod .cl:first-of-type { display: none; }
html.gzstl:is([data-gzft='vip'], [data-gzft='qing'], [data-gzft='pond'], [data-gzft='snow'], [data-gzft='wheat']) :is(.gzp-pod :is(.gz-fin-nm, .gz-fin-tot), .gze-strip .gzp-pay) { text-shadow: 0 0 3px var(--hz), 0 0 3px var(--hz), 0 0 5px var(--hz); }
html[data-gzft='vip'] { --hz: #f3e8cd; } html[data-gzft='qing'] { --hz: #fdeee4; } html[data-gzft='pond'] { --hz: #e0eee9; } html[data-gzft='snow'] { --hz: #eaf0f5; } html[data-gzft='wheat'] { --hz: #fcf2d8; } 
/* 会员那一条 = 一条广告（2026-12-24 用户：能关、底色和下面的外观分开；三种底色里选了黑金；要左右贴边、占满整整一条，四周不露底色，所以往上盖住布景最前面那道白坡、和桌布直接相接）。关的时候自己收起来，底下的跟着平滑往上 */
.gzsh-shop.is-day .gzsh-ad { flex: none; position: relative; display: flex; align-items: center; gap: 12px; z-index: 1; box-sizing: border-box; width: 100%; max-width: none; height: 100px; margin: -30px 0 4px; padding: 0 max(16px, calc(50% - 300px)) 0 max(18px, calc(50% - 300px)); border: 0; border-radius: 0; cursor: pointer; }
.gzsh-shop.is-day .gzsh-ad::before { content: ''; position: absolute; inset: 0; pointer-events: none; }
.gzsh-ad > * { position: relative; }
.gzsh-shop.is-day .gzsh-ad.is-bye { overflow: hidden; height: 0 !important; margin-top: 0; margin-bottom: 0; opacity: 0; transition: height .28s ease, margin .28s ease, opacity .18s ease; pointer-events: none; }
.gzsh-shop.is-day .gzsh-mcx { flex: none; width: 80px; height: 50px; } .gzsh-shop.is-day .gzsh-mcx .gzvt-mini { margin: 0; transform: rotate(-5deg) scale(.84); transform-origin: 0 40%; filter: drop-shadow(0 4px 6px rgba(29, 27, 24, .38)); }
.gzsh-shop.is-day .gzsh-vt { flex: 1; min-width: 0; display: grid; gap: 9px; justify-items: start; } .gzsh-shop.is-day .gzsh-vt > b { font-size: 17px; line-height: 1; letter-spacing: .04em; white-space: nowrap; }
.gzsh-shop.is-day .gzsh-vt small { font-size: 13px; line-height: 1; color: #cdb98a; white-space: nowrap; } .gzsh-vt i { font: 700 1.12em/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #f2c96c; }
.gzsh-ad.is-renew .gzsh-vt { gap: 5px; } .gzsh-ad.is-renew .gzvc-cf { visibility: hidden; } .gzsh-vt strong { display: flex; align-items: baseline; font-size: 17px; line-height: 1; letter-spacing: .04em; color: #ffe9b8; white-space: nowrap; } .gzsh-vt strong i { margin-left: 5px; font-size: 38px; line-height: .95; letter-spacing: -.01em; background: linear-gradient(#ffe9a8 12%, #f7bf45 78%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.gzsh-adl { position: absolute; left: 50%; bottom: -14px; transform: translateX(-50%); padding: 4px 8px; border-radius: 10px; background: #b4392c; box-shadow: 0 1px 4px rgba(0, 0, 0, .4); color: #fff4e2; font-size: 11.5px; font-weight: 700; font-style: normal; line-height: 1; white-space: nowrap; } .gzsh-adl i { font: 700 1.12em/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: inherit; }
.gzsh-adp { display: flex; font-size: 11px; line-height: 1; color: #cdb98a; white-space: nowrap; } .gzsh-adp > span { display: grid; gap: 5px; justify-items: center; padding: 0 6px; } .gzsh-adp > span:first-child { padding-left: 0; } .gzsh-adp > span:last-child { padding-right: 0; } .gzsh-adp > span:not(:first-child) { border-left: 1px solid rgba(240, 205, 130, .28); }
.gzsh-shop.is-day .gzsh-adp i { font-size: 16px; color: #ffcf5e; } .gzsh-adp em { margin-left: 1px; font: 700 12px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; }
.gzsh-shop.is-day .gzsh-ad .gzsh-act { flex: none; width: auto; height: 36px; margin: 14px 0 0; padding: 0 13px; font-size: 14.5px; letter-spacing: .02em; border-radius: 18px; }
.gzsh-adx { position: absolute !important; top: 0; right: 0; width: 48px; height: 36px; padding: 8px 10px 0 0; border: 0; background: none; color: inherit; cursor: pointer; display: flex; justify-content: flex-end; align-items: flex-start; } .gzsh-adx svg { width: 18px; height: 18px; opacity: .72; }
.gzsh-ad.is-just .gzsh-mcx { animation: gzsh-lift .9s .6s cubic-bezier(.3, 1.4, .5, 1) both; }
@media (max-width: 385px) { .gzsh-shop.is-day .gzsh-ad { gap: 10px; padding-left: 14px; padding-right: 12px; } .gzsh-shop.is-day .gzsh-ad .gzsh-act { padding: 0 11px; font-size: 14px; } .gzsh-shop.is-day .gzsh-mcx { width: 72px; height: 45px; } .gzsh-shop.is-day .gzsh-mcx .gzvt-mini { transform: rotate(-5deg) scale(.76); } .gzsh-vt strong { font-size: 16px; } .gzsh-vt strong i { font-size: 35px; } .gzsh-adp { font-size: 10.5px; } .gzsh-adp > span { padding: 0 4.5px; } }
.gzsh-shop.is-day .gzsh-ad { background: linear-gradient(100deg, #37302a, #211d19 65%, #171411); color: #f3dfae; box-shadow: inset 0 1.5px #c49a45, inset 0 -1.5px #c49a45; }
.gzsh-shop.is-day .gzsh-ad::before { background: repeating-conic-gradient(from 0deg at max(58px, calc(50% - 260px)) 50%, rgba(240, 205, 130, .16) 0 9deg, transparent 9deg 20deg); -webkit-mask: radial-gradient(circle at max(58px, calc(50% - 260px)) 50%, #000 40px, transparent 260px); mask: radial-gradient(circle at max(58px, calc(50% - 260px)) 50%, #000 40px, transparent 260px); }
/* 外观：图、名字、价钱直接排在白地上。原来每排下面有一条木板当货架，用户 2026-12-23 说看不懂是干什么的，去掉了，别再加 */
.gzsh-shop.is-day .gzsh-looks { flex: 1 0 auto; border: 0; border-radius: 0; box-shadow: none; background: none; padding: 0; }
.gzsh-shop.is-day .gzsh-tabrow { margin: 0; border-bottom: 1px solid #ded3c0; } .gzsh-shop.is-day .gzsh-tabs { display: flex; gap: min(34px, (100vw - 236px) / 4.6); padding: 0; border: 0; background: none; border-radius: 0; box-shadow: none; }
.gzsh-shop.is-day .gzsh-tabs button { position: relative; padding: 10px 4px 12px; white-space: nowrap; border-radius: 0; background: none; font-size: 16px; font-weight: 700; color: #8a8276; box-shadow: none; } .gzsh-shop.is-day .gzsh-tabs button.on { color: #1d1b18; background: none; }
.gzsh-shop.is-day .gzsh-tabs button.on::after { content: ''; position: absolute; left: 0; right: 0; bottom: -2px; height: 3.5px; border-radius: 2px; background: #b4392c; }
.gzsh-shop.is-day .gzsh-grid { --it: 72px; grid-template-columns: repeat(4, 1fr); gap: 16px 0; padding: 16px max(10px, calc(50% - 330px)) 12px; background: none; }
.gzsh-shop.is-day .gzsh-tile { justify-content: flex-start; gap: 5px; padding: 0 2px; border: 0; background: none; border-radius: 0; }
.gzsh-shop.is-day .gzsh-tile > i { flex: none; position: relative; margin-bottom: 7px; transition: transform .18s; }
.gzsh-shop.is-day .gzsh-tile .gzsh-bk.tile { width: 50px; height: 70px; margin-top: calc(var(--it) - 70px); } .gzsh-shop.is-day .gzsh-tile .gzsh-felt { width: 66px; height: 66px; margin: calc((var(--it) - 66px) / 2) 0 calc(7px + (var(--it) - 66px) / 2); border-radius: 14px; } .gzsh-shop.is-day .gzsh-tile .gzsh-fav { width: 68px; height: 68px; margin-top: calc(var(--it) - 68px); }
.gzsh-shop.is-day .gzsh-tile.is-sel { padding: 0 2px; border: 0; } .gzsh-shop.is-day .gzsh-tile.is-sel > i { transform: translateY(-3px) scale(1.06); filter: drop-shadow(0 0 7px #f0c98a) drop-shadow(0 6px 3px rgba(29, 27, 24, .16)); }
.gzsh-shop.is-day .gzsh-tile .gzsh-tn { font-size: 13.5px; font-weight: 700; line-height: 1; white-space: nowrap; } .gzsh-shop.is-day .gzsh-tile.is-sel .gzsh-tn { color: #b4392c; }
.gzsh-shop.is-day .gzsh-tile .gzsh-tag.is-vip { padding: 0 7px; font-size: 11px; }
.gzsh-shop.is-day .gzsh-tile.is-vipx::after { content: none; }
/* 名字下面那一行（2026-12-25 用户：预览和使用要分开、打折价要好看）：一律一样高，都是状态、不是键（换上只有底下那颗「使用」）。使用中 = 淡红底；会员价是两行（.gzsh-off，样子在 gongzhu-shop-pv.css） */
.gzsh-shop.is-day .gzsh-tile :is(.gzsh-tag, .gzsh-price) { margin-top: 2px; height: 22px; box-sizing: border-box; border-radius: 11px; justify-content: center; font-weight: 700; line-height: 1; white-space: nowrap; }
.gzsh-shop.is-day .gzsh-tile .gzsh-tag.is-use { padding: 0 9px; background: rgba(180, 57, 44, .1); letter-spacing: .04em; } .gzsh-tag.is-use.is-new { animation: gzshWear .42s cubic-bezier(.3, 1.5, .5, 1); } @keyframes gzshWear { from { transform: scale(.8); background-color: rgba(180, 57, 44, .34); } }
.gzdy.is-shop .hd .gzsh-tag.is-look { color: #6a6358; font-weight: 700; }
.gzsh-shop.is-day .gzsh-tile.is-short { opacity: 1; filter: none; } .gzsh-shop.is-day .gzsh-tile.is-short > i { opacity: .42; filter: grayscale(.8); } .gzsh-shop.is-day .gzsh-tile.is-short > span { opacity: .5; }
/* 选了别的才出来的主键：贴着屏幕底 */
.gzsh-shop.is-day .gzsh-dock { position: sticky; bottom: 0; z-index: 5; padding: 22px 20px calc(env(safe-area-inset-bottom, 0px) + 16px); background: linear-gradient(rgba(255, 253, 248, 0), #fffdf8 30%); pointer-events: none; } .gzsh-shop.is-day .gzsh-dock .gzsh-act { max-width: 480px; height: 50px; margin: 0 auto; pointer-events: auto; animation: gzdyDock .22s ease-out; } .gzsh-shop.is-day .gzsh-dock.is-still .gzsh-act { animation: none; }
/* 换上以后：键变成「使用中」停一下，再沉下去 */
.gzsh-shop.is-day .gzsh-dock.is-done .gzsh-act { gap: 6px; border-color: #e6c9bd; background: #fbeee6; color: #b4392c; box-shadow: none; pointer-events: none; animation: gzshDone 1.1s ease-in both; } .gzsh-dock.is-done svg { width: 20px; height: 20px; } @keyframes gzshDone { 0%, 70% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(18px); } }
@keyframes gzdyDock { from { transform: translateY(18px); opacity: 0; } }
/* 新布局（?gzsl=0 回旧，2026-12-24 用户：桌布要整张看）：上半页大图固定，顶栏浮在上面；下面只有外观那几排自己滚，主键贴底 */
.gzsh-shop.is-lay { --top: calc(env(safe-area-inset-top, 0px) + 56px); --ax: max(-92px, 84px - 50vw); --ay: 0px; --sh: calc(var(--top) + clamp(180px, 62vh - 185px, 440px)); --k: 1; }
.gzmp.gzsh-shop.is-lay .gzmp-top { position: absolute; left: 0; right: 0; top: 0; z-index: 6; }
.gzmp.gzsh-shop.is-lay .gzmp-body { position: absolute; inset: 0; overflow: hidden; background: #fffdf8; } .gzmp.gzsh-shop.is-lay .gzmp-in { flex: 1 1 0; min-height: 0; position: relative; }
.gzsh-shop.is-lay .gzsh-looks { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; } .gzsh-shop.is-lay .gzsh-tabrow { flex: none; }
.gzsh-shop.is-lay .gzsh-grid { flex: 1 1 0; min-height: 0; align-content: start; overflow-x: hidden; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 92px); }
.gzsh-shop.is-lay .gzsh-dock { position: absolute; left: 0; right: 0; } .gzsh-shop.is-lay .gzsh-end { display: none; }
.gzdy.is-lay { min-height: 0; height: var(--sh); } .gzdy.is-lay .hd { top: calc(var(--top) + 6px); }
.gzdy.is-lay .sp { bottom: 42%; }
.gzdy.is-lay :is(.fl, .rg) { position: absolute; inset: 0; width: 100%; height: 100%; } .gzdy.is-lay .fl { clip-path: var(--ridge); transition: clip-path .42s cubic-bezier(.3, .7, .3, 1); } .gzdy.is-lay.is-felt { cursor: pointer; } .gzdy.is-lay:is(.is-felt, .is-all) .fl { clip-path: var(--all); }
.gzdy.is-lay .fl.is-in { animation: gzdyArt .3s ease-out; } .gzdy.is-lay .rg { transition: opacity .18s .2s; } .gzdy.is-lay:is(.is-felt, .is-all) .rg { opacity: 0; transition: opacity .1s; } .gzdy.is-lay .rg path { fill: none; vector-effect: non-scaling-stroke; } .gzdy.is-lay .rg .e0 { stroke: #cdb99b; stroke-width: 3; }
.gzdy.is-lay .ft { position: absolute; left: 0; bottom: 0; width: 100%; height: 30px; }
.gzdy.is-lay .art { bottom: 29%; transform: scale(var(--k)); left: 50%; } .gzdy.is-lay .art .gzsh-bk { width: 96px; height: 134px; left: -48px; top: -134px; border-radius: 9px; } .gzdy.is-lay .art .f1 { transform: translateX(-55px) rotate(-14deg); } .gzdy.is-lay .art .f2 { transform: translateY(-9px); } .gzdy.is-lay .art .f3 { transform: translateX(55px) rotate(14deg); }
/* 坡线（.rg）等桌布快收到坡上才淡出来，铺布时先走：不然布还没到，线先横在布中间 */
/* 看桌布时三张牌收成一张、挪到左边（大小不变），把桌布上的图案让出来。摆法跟着这一份 .art 自己的分类走，别写成跟着整幕走：正要淡掉的旧牌会跟着新分类变样子（桌布 → 头像框时一张摊成三张，2026-12-25 用户） */
.gzdy.is-lay .art .gzsh-bk { transition: transform .42s cubic-bezier(.3, .7, .3, 1); } .gzdy.is-lay .art.is-felt .gzsh-bk { transform: translate(var(--ax), var(--ay)) rotate(-9deg); }
/* 牌面：坡上不摆牌背，摆两排牌：后排 K Q J 露上半张，前排四张特殊牌整张露着，互不遮挡，所以花色在右上（购买弹窗里是同一摆法，小一号，见 gongzhu-shop-pv.css）。--x --y --r 每张的位置，--sy 后排抬多高，都按牌宽 --q 算 */
.is-cards { --gz-red: #b4392c; --gz-black: #1d1b18; --sy: -1.12; } .is-cards .gz-card { --gz-card: #fffdf8; position: absolute; left: calc(var(--q) / -2); bottom: 0; width: var(--q); height: calc(var(--q) * 1.44); margin: 0; border-radius: calc(var(--q) * .08); box-shadow: 0 3px 9px rgba(20, 18, 15, .24); transform: translate(calc(var(--q) * var(--x)), calc(var(--q) * var(--y))) rotate(var(--r)); }
.is-cards .gz-card:nth-child(1) { --x: -1.04; --y: calc(var(--sy) + .05); --r: -3deg; } .is-cards .gz-card:nth-child(2) { --x: 0; --y: var(--sy); --r: 0deg; } .is-cards .gz-card:nth-child(3) { --x: 1.04; --y: calc(var(--sy) + .05); --r: 3deg; }
.is-cards .gz-card:nth-child(4) { --x: -1.56; --y: .08; --r: -4.5deg; } .is-cards .gz-card:nth-child(5) { --x: -.52; --y: 0; --r: -1.5deg; } .is-cards .gz-card:nth-child(6) { --x: .52; --y: 0; --r: 1.5deg; } .is-cards .gz-card:nth-child(7) { --x: 1.56; --y: .08; --r: 4.5deg; }
.gzdy.is-lay .art .is-cards { --q: 78px; } .gzdy.is-lay .art.is-face { bottom: 16%; } .gzdy.is-lay:is(.is-face, .is-back):has(> .gzsh-fk) { cursor: pointer; }
.gzdy.is-lay .art .gzsh-av { width: 156px; height: 156px; left: -78px; bottom: -10px; }
.gzsh-fk { position: absolute; z-index: 3; right: max(14px, calc(50% - 300px)); top: calc(var(--top) + 6px); display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 12px 0 10px; box-sizing: border-box; border: 1.4px solid #1d1b18; border-radius: 16px; background: #fffdf8; color: #1d1b18; font: 700 13px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .04em; cursor: pointer; animation: gzdyArt .3s ease-out; } .gzsh-fk svg { width: 15px; height: 15px; }
.gzsh-shop.is-lay :is(.gzsh-g-felt, .gzsh-g-face) { --it: 88px; } .gzsh-shop.is-lay .gzsh-fc1 { --q: 61px; --gz-red: #b4392c; --gz-black: #1d1b18; width: 61px; height: 88px; } .gzsh-fc1 .gz-card { --gz-card: #fffdf8; display: block; width: 100%; height: 100%; margin: 0; border-radius: 6px; box-shadow: 0 0 0 1px rgba(29, 27, 24, .16), 0 3px 8px rgba(20, 18, 15, .14); } .gzsh-shop.is-lay .gzsh-tile .gzsh-felt { width: 60px; height: 88px; margin: 0 0 7px; border-radius: 9px; box-shadow: 0 0 0 1px rgba(29, 27, 24, .16), 0 3px 8px rgba(20, 18, 15, .14); }
@media (max-height: 760px) and (max-width: 600px) { .gzsh-shop.is-lay { --k: .8; --ax: -168px; --ay: 33px; } .gzdy.is-shop.is-lay .art { left: 60%; transform: scale(var(--k)); } }
@media (max-height: 600px) and (max-width: 600px) { .gzsh-shop.is-lay { --k: .66; --ax: -178px; --ay: 52px; } .gzdy.is-shop.is-lay .art { left: 66%; } .gzdy.is-shop.is-lay .hd p { font-size: 22px; letter-spacing: 0; } }
/* 矮屏（手机浏览器带着工具条时多半在这里）：大图多高、牌就多大（62vh 是 --sh 里的那段）；再矮就靠右、和名字错开；最矮的只摆前排四张 */
@media (max-height: 760px) and (max-width: 600px) { .gzsh-shop.is-lay .gzdy .art.is-face { transform: none; left: 50%; bottom: 40px; } .gzdy.is-lay .art.is-face .is-cards { --sy: -1; --q: min(calc((62vh - 290px) / 2.5), calc((100vw - 24px) / 4.3)); } }
@media (max-height: 710px) and (max-width: 600px) { .gzsh-shop.is-lay .gzdy .art.is-face { left: auto; right: calc(var(--fq) * 2.12 + 8px); --fq: min(calc((62vh - 268px) / 2.44), calc((100vw - 150px) / 3.65)); } .gzdy.is-lay .art.is-face .is-cards { --sy: -.95; --q: var(--fq); } }
@media (max-height: 620px) and (max-width: 600px) { .gzsh-shop.is-lay .gzdy .art.is-face { left: 50%; right: auto; bottom: 38px; } .gzdy.is-lay .art.is-face .is-cards { --q: min(calc((var(--sh) - var(--top) - 100px) / 1.55), 23vw); } .gzdy.is-lay .art.is-face .gz-card:nth-child(-n + 3) { display: none; } }
/* 搭配预览（?gzmix=0 回旧）：一张翻开的牌面（.gzsh-op）和牌背同框、一张扣着的牌背（.gzsh-cl）和牌面同框；底下键里的小图 = 挑了哪几样 */
.gzsh-op { --q: 96px; --gz-red: #b4392c; --gz-black: #1d1b18; position: absolute; width: var(--q); height: calc(var(--q) * 1.4); } .gzsh-op .gz-card { --gz-card: #fffdf8; display: block; width: 100%; height: 100%; margin: 0; border-radius: calc(var(--q) * .09); box-shadow: 0 4px 12px rgba(20, 18, 15, .28); }
.gzdy.is-lay .art .gzsh-op { left: -48px; top: -134px; transform-origin: 50% 140%; transition: transform .42s cubic-bezier(.3, .7, .3, 1); } /* 转轴和牌背同一个（.gzsh-bk），三张才是一把正的扇。看桌布时的两张也取自同一把扇：左右各 7°、一样高（2026-12-25 用户：原来一高一低、斜得不一样，「怪怪的」） */
.gzdy.is-lay .art.is-felt .gzsh-op { transform: translate(calc(var(--ax) + 35px), calc(var(--ay) - 8px)) rotate(7deg); } .gzdy.is-lay .art.is-felt:has(.gzsh-op) .gzsh-bk { transform: translate(calc(var(--ax) - 9px), calc(var(--ay) - 8px)) rotate(-7deg); }
.is-cards .gzsh-cl { padding: 0; border: 0; background: none; overflow: hidden; } .gzdy.is-lay .art .gzsh-cl .gzsh-bk { position: static; width: 100%; height: 100%; border-radius: inherit; box-shadow: none; transform: none; transition: none; }
/* 九张 = 前排四张、后排五张（最右那张扣着，2026-12-25 用户定）：每张都露全花色和画，窄屏按屏宽缩；矮屏摆在名字底下、居中，再矮后排只留扣着的那张、接到前排右边 */
.is-nine .gz-card:nth-child(1) { --x: -2.08; --y: calc(var(--sy) + .14); --r: -6.03deg; } .is-nine .gz-card:nth-child(2) { --x: -1.04; --y: calc(var(--sy) + .04); --r: -3.02deg; } .is-nine .gz-card:nth-child(3) { --x: 0; --y: var(--sy); --r: 0deg; } .is-nine .gz-card:nth-child(4) { --x: 1.04; --y: calc(var(--sy) + .04); --r: 3.02deg; } .is-nine .gz-card:nth-child(5) { --x: 2.08; --y: calc(var(--sy) + .14); --r: 6.03deg; } .is-nine .gz-card:nth-child(6) { --x: -1.56; --y: .08; --r: -4.52deg; } .is-nine .gz-card:nth-child(7) { --x: -.52; --y: .01; --r: -1.51deg; } .is-nine .gz-card:nth-child(8) { --x: .52; --y: .01; --r: 1.51deg; } .is-nine .gz-card:nth-child(9) { --x: 1.56; --y: .08; --r: 4.52deg; }
.gzdy.is-lay .art .is-nine { --q: min(78px, calc((100vw - 18px) / 5.31)); } @media (max-height: 820px) and (min-width: 601px) { .gzdy.is-lay .art .is-nine { --q: 66px; } }
@media (max-height: 760px) and (max-width: 600px) { .gzsh-shop.is-lay .gzdy .art.is-face:has(.is-nine) { left: 50%; right: auto; bottom: 48px; } .gzdy.is-lay .art.is-face .is-nine { --sy: -.95; --q: min(calc((62vh - 293px) / 2.44), calc((100vw - 18px) / 5.31)); } }
@media (max-height: 620px) and (max-width: 600px) { .gzsh-shop.is-lay .gzdy .art.is-face:has(.is-nine) { bottom: 46px; } .gzdy.is-lay .art.is-face .is-nine { left: calc(var(--q) * -.52); --q: min(calc((var(--sh) - var(--top) - 100px) / 1.6), calc((100vw - 18px) / 5.31)); } .gzdy.is-lay .art.is-face .is-nine .gz-card:nth-child(4) { display: none; } .is-nine .gz-card:nth-child(5) { --x: 2.6; --y: .22; --r: 7.5deg; } }
.gzsh-ths { flex: none; display: inline-flex; padding: 1px; } .gzsh-th { --q: 22px; position: relative; display: block; width: 22px; height: 31px; border-radius: 3px; box-shadow: 0 0 0 1.2px #fffdf8, 0 1px 4px rgba(20, 18, 15, .5); overflow: hidden; } .gzsh-th + .gzsh-th { margin-left: -7px; }
.gzsh-th > * { --gz-card: #fffdf8; --gz-red: #b4392c; --gz-black: #1d1b18; display: block; width: 100%; height: 100%; margin: 0; border-radius: 0; box-shadow: none; } .gzsh-th > .m { width: 60px; height: 85px; transform: scale(.367); transform-origin: 0 0; }
/* 矮屏：牌背这一栏也有「全屏预览」了，牌扇往下让开那颗键；看桌布时是同一份牌，跟着挪、再抬回去，切来切去才不跳 */
@media (max-height: 760px) and (max-width: 600px) { .gzsh-shop.is-lay.is-mix { --ay: 9px; } .is-mix .gzdy.is-lay .art:is(.is-back, .is-felt) { bottom: calc(29% - 24px); } }
@media (max-height: 680px) and (max-width: 600px) { .gzsh-shop.is-lay.is-mix { --k: .74; --ax: -181px; --ay: 13px; } }
@media (max-height: 600px) and (max-width: 600px) { .gzsh-shop.is-lay.is-mix { --k: .59; --ax: -194px; --ay: 17px; } }
/* 又宽又矮的窗口（小笔记本把系统放大到 125%、窗口拉扁）：景只剩两百多高，牌和头像框按剩多高收，不压到顶上的「商店」 */
@media (max-height: 700px) and (min-width: 601px) { .gzsh-shop.is-lay { --k: .88; } .gzdy.is-lay .art.is-face { transform: none; } .gzdy.is-lay .art.is-face .is-cards { --q: min(66px, calc((var(--sh) * .84 - var(--top) + 4px) / 2.72)); } }
@media (max-height: 630px) and (min-width: 601px) { .gzsh-shop.is-lay { --k: .76; } }
.gzsh-full .c .gzsh-bk { width: var(--w); height: calc(var(--w) * 1.44); border-radius: calc(var(--w) * .08); }
.gzsh-shop.is-lay :is(.gzsh-cf, .gzsh-rn) { z-index: 9; }   /* 确认框、续费窗要盖住浮着的顶栏和全屏预览 */
/* 全屏预览：背景位置照牌桌（--fp / --fs，横屏 --fpl / --fsl），中间一墩牌 */
.gzsh-full { --gz-card: #fffdf8; --gz-black: #1d1b18; --gz-red: #b4392c; position: absolute; inset: 0; z-index: 7; opacity: 0; transition: opacity .24s; } .gzsh-full.is-on { opacity: 1; }
.gzsh-full.is-art { background-repeat: no-repeat; background-position: var(--fp); background-size: var(--fs); } @media (orientation: landscape) { .gzsh-full.is-art { background-position: var(--fpl); background-size: var(--fsl); } }
.gzmp.is-b .gzsh-full .gzmp-top { left: max(0px, 50% - 590px); right: max(0px, 50% - 590px); }   /* 1180 = 牌桌最宽 */
/* 真牌桌在底下自己打（gongzhu.js showTable）：商店的内容淡掉、透出牌桌；主页面和牌桌自己的顶栏先藏着 */
.gzmp.gzsh-shop { transition: transform .32s cubic-bezier(.3, .8, .3, 1), background-color .28s; } .gzsh-shop > :is(.gzmp-top, .gzmp-body) { transition: opacity .28s; }
.gzmp.gzsh-shop.is-live { background-color: transparent; } .gzsh-shop.is-live > :is(.gzmp-top, .gzmp-body) { opacity: 0; pointer-events: none; }
html.gzsh-live :is(#gzCover, .gz-topbar) { opacity: 0; visibility: hidden; }
/* 晴山的小巧思（2026-12-24 用户：牌在图案上面，偶尔让一小簇花叶压住牌的角）：桃树伸出一小枝，压着我出的那张牌右下的空角，点数、花色都不碰。
 * 位置跟着我出牌的那一格算（gongzhu.css 的 .gz-slot-0）；挂在桌心上、不挂在那一格上，放特效时那一格变淡它不跟着淡。只有手机竖屏上树正好长在那张牌旁边 */
@media (orientation: portrait) and (max-width: 500px) {
  #gzTable.is-qing .gz-center::after, .gzsh-full.is-qing .c0::after { content: ''; position: absolute; z-index: calc(var(--z-fx, 1) + 1); width: 7.1vh; height: 5.27vh; background: url(/assets/images/gongzhu/felt/qing-sprig.svg?v=1) 0 0 / 100% 100% no-repeat; pointer-events: none; }
  #gzTable.is-qing .gz-center::after { left: calc(50% + var(--tu) / 2 - 1.72vh); bottom: calc(max(2%, 50% - var(--th) * 1.9) - 3.67vh); translate: 0 var(--gzr-dv, 0px); }
  .is-tutorial #gzTable.is-qing .gz-center::after, #gzTable.is-tutorial.is-qing .gz-center::after { content: none; }   /* 教程里桌心要放讲解的字 */
  /* 桌上没有我出的牌就不画：联机等人页 / 两局之间的「准备」、小屏的「明牌」「出牌」正好也在这儿，花枝会盖在键上（2026-12-26 刁钻测试）。认不得 :has 的旧浏览器至少收掉前两处 */
  .gz-app:is(.is-lobby, .gzr2-on) #gzTable.is-qing .gz-center::after { content: none; }
  #gzTable.is-qing .gz-center:not(:has(.gz-slot-0 .gz-card))::after { content: none; }
  .gzh-paused #gzTable.is-qing .gz-center::after { z-index: 29; }   /* 暂停那层纱是 30：别从纱上面透出来 */
  .gzsh-full.is-qing .c0::after { left: calc(100% - 1.72vh); top: calc(100% - 1.6vh); }
}
/* 尺寸照牌桌量的：手牌宽 --fu（390 屏 49px，最大 78px），桌上的牌大两成，对手头像 34px 在顶栏下面，我在手牌左上 */
.gzsh-ft { --fu: min(78px, (100vw - 22px) / 7.5); --ft: calc(var(--fu) * 1.2); --cy: 54%; --dx: min(36.3vw, 298px); --dy: min(var(--ft) * 2, 17vh - 10px); --b: env(safe-area-inset-bottom, 0px); position: absolute; inset: 0; pointer-events: none; }
.gzsh-ft .gz-card.gzsh-fc { --q: var(--w); display: block; width: var(--w); height: calc(var(--w) * 1.44); margin: 0; }
.gzsh-ft .c { --w: var(--ft); position: absolute; left: calc(50% - var(--w) / 2); top: calc(var(--cy) - var(--w) * .72); } .gzsh-ft .c0 { transform: translateY(var(--dy)); } .gzsh-ft .c2 { transform: translateY(calc(var(--dy) * -1)); } .gzsh-ft .c1 { transform: translateX(var(--dx)); } .gzsh-ft .c3 { transform: translateX(calc(var(--dx) * -1)); }
.gzsh-ft .h { --w: var(--fu); position: absolute; left: calc(50% + var(--fu) * var(--x)); bottom: calc(var(--b) + 13px); }
.gzsh-ft .ld { position: absolute; left: 0; right: 0; top: calc(var(--cy) - var(--fu)); height: calc(var(--fu) * 2); display: grid; place-items: center; color: #1d1b18; opacity: .18; } .gzsh-ft .ld svg { display: block; width: auto !important; height: calc(var(--fu) * 1.62); fill: currentColor; overflow: visible; }
.gzsh-ft .s { position: absolute; top: calc(env(safe-area-inset-top, 0px) + 66px); width: 0; display: grid; justify-items: center; justify-content: center; gap: 6px; } .gzsh-ft .s3 { left: 18.2%; } .gzsh-ft .s2 { left: 50%; } .gzsh-ft .s1 { left: 81.8%; }
.gzsh-ft .s .gzsh-face { position: static; display: block; width: 34px; height: 34px; border-radius: 50%; overflow: hidden; background: #fffdf8; box-shadow: 0 0 0 1px rgba(29, 27, 24, .45); } .gzsh-ft .s .gzsh-face svg { display: block; width: 100%; height: 100%; }
.gzsh-ft .s b { font-size: 14px; line-height: 17px; white-space: nowrap; color: #1d1b18; } .gzsh-ft .s em { position: absolute; left: 8px; top: -6px; min-width: 20px; height: 21px; box-sizing: border-box; padding: 0 3px; border-radius: 4px; background: #b4392c; color: #fbf6ec; font: 700 12px/21px 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; text-align: center; }
.gzsh-ft .s0 { left: 9px; top: auto; bottom: calc(var(--b) + var(--fu) * 1.44 + 39px); width: auto; display: flex; align-items: center; gap: 8px; }
@media (orientation: landscape) { .gzsh-ft { --ft: var(--fu); --cy: 47%; --dx: min(22vw, 300px); --dy: min(var(--ft) * 1.88, 19vh); } .gzsh-ft .s { transform: translateY(0); } .gzsh-ft .s3 { left: 13.5%; top: 41%; } .gzsh-ft .s1 { left: 86.5%; top: 41%; } .gzsh-ft .s0 { left: 61px; } }
.gzsh-shop.is-day .gzsh-end { height: calc(env(safe-area-inset-bottom, 0px) + 20px); }
@media (max-width: 350px) { .gzsh-shop.is-day .gzsh-grid { padding-left: 4px; padding-right: 4px; } .gzsh-shop.is-day .gzsh-tile .gzsh-price b { font-size: 12px; } .gzsh-shop.is-day .gzsh-ad { gap: 8px; height: 92px; padding-left: 10px; padding-right: 10px; } .gzsh-shop.is-day .gzsh-ad .gzsh-act { height: 34px; padding: 0 9px; font-size: 13px; } .gzsh-shop.is-day .gzsh-mcx { width: 58px; height: 36px; } .gzsh-shop.is-day .gzsh-mcx .gzvt-mini { transform: rotate(-5deg) scale(.61); } .gzsh-shop.is-day .gzsh-vt > b { font-size: 15.5px; letter-spacing: .02em; } .gzsh-shop.is-day .gzsh-vt small { font-size: 12.5px; } .gzsh-vt strong { font-size: 15px; } .gzsh-vt strong i { margin-left: 4px; font-size: 32px; } .gzsh-adl { padding: 3px 6px; font-size: 10.5px; } .gzsh-adp { font-size: 10.5px; } .gzsh-adp > span { padding: 0 4px; } }
@media (min-width: 700px) { .gzsh-shop.is-day .gzsh-grid { grid-template-columns: repeat(5, 1fr); } }
@media (min-width: 700px) { .gzsh-shop.is-day .gzsh-g-frame { grid-template-columns: repeat(3, 1fr); } }   /* 头像框只有三样：按五列排会全挤在左边 */
/* ── 会员中心：白天，镀一层金 ── */
.gzmp.gzvc.is-day { background: #f8ebe0; color: #1d1b18; } .gzmp.gzvc.is-day .gzmp-top { border-bottom: 0; }
.gzmp.gzvc.is-day .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #15110d 45%); }
.gzmp.gzvc.is-day .gzvc-in { flex: 1 0 auto; gap: 0; width: 100%; max-width: none; padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 24px); background: #15110d; }
.gzdy.is-club { --gnd: #241d16; flex: none; min-height: 0; padding: 8px 20px 248px; background: var(--gnd) linear-gradient(#f8ebe0, #f8e7d8 46%, #f8dfc4 82%, #f8dfc4 calc(100% - 4px), var(--gnd) calc(100% - 4px)) no-repeat; --pg: 58px; }
.gzdy .cd { position: relative; z-index: 2; max-width: 400px; margin: 0 auto; } .gzdy .cd .gzvc-card { box-shadow: 0 14px 26px rgba(122, 82, 20, .34), 0 0 0 1.5px #d9b35c; }
.gzdy.is-club .gd { position: absolute; left: 0; right: 0; bottom: 0; height: 36px; background: #241d16; } .gzdy.is-club .sp { bottom: 35px; }
.gzdy.is-club .r0 { stroke: #a9853f; } .gzdy.is-club .r1 path { stroke: #f0cf86; } .gzdy.is-club .tf path { stroke: #5b4a2e; } .gzdy.is-club.is-none .r1 { display: none; }
.gzdy .post { width: 0; height: 0; } .gzdy .post > * { position: absolute; } .gzdy .sp .post em { left: 0; top: 0; width: 18px; height: 18px; margin: -9px 0 0 -9px; border: 3px solid #c99a3a; background: #241d16; } .gzdy .sp .post:is(.is-past, .is-cur) em { background: #f0cf86; border-color: #f0cf86; box-shadow: inset 0 0 0 2px #241d16; }
.gzdy .sp em.me { background: #f0cf86; border-color: #f0cf86; box-shadow: inset 0 0 0 1.5px #241d16; }
.gzdy.is-club .who { margin-top: calc(var(--pg) * -.815 - 8px); } .gzdy.is-club.is-atp .who { margin-top: calc(var(--pg) * -.815 - 10.5px); }
.gzdy .sp .pole { position: absolute; width: 76px; height: 142px; margin: -122px 0 0 -42px; fill: none; stroke: #b98d3a; stroke-width: 3.6; stroke-linecap: round; } .gzdy .sp .pole .hi { stroke: #f0d592; stroke-width: 1.1; } .gzdy .sp .pole .bk { stroke: #94702c; stroke-width: 1.4; }
.gzdy .post .mc { left: -31px; bottom: 65px; width: 68px; height: 42px; } .gzdy .post .mc .rg { position: absolute; z-index: 1; left: 0; top: -15px; width: 68px; height: 24px; fill: none; stroke: #c99a3a; stroke-width: 1.5; stroke-linecap: round; } .gzdy .post .mc .rg circle { fill: #2a1e0e; stroke: #d9b45c; stroke-width: .7; } .gzdy .post .mc .gzvt-mini { margin: 0; transform: scale(.708); transform-origin: 0 0; border-radius: 9px; box-shadow: 0 4px 8px rgba(122, 82, 20, .3); }
.gzdy .post.is-cur .mc .gzvt-mini { box-shadow: 0 0 0 2.5px #fff6dc, 0 0 0 4px #c99a3a, 0 5px 12px rgba(122, 82, 20, .4); }
.gzdy .post .nm { left: -44px; top: 17px; width: 88px; display: grid; justify-items: center; gap: 4px; } .gzdy .post .nm b { font-size: 14px; line-height: 1; color: #f6e8c4; } .gzdy .post .nm small { font-size: 11.5px; line-height: 1; color: rgba(246, 232, 196, .65); white-space: nowrap; }
.gzdy .post.is-hi .mc { animation: gzdyBox 1s ease-in-out 2; } @keyframes gzdyBox { 0%, 45%, 100% { transform: none; } 10% { transform: scale(1.06, .92); } 22% { transform: translateY(-9px) rotate(-5deg); } 32% { transform: translateY(-3px) rotate(4deg); } }
.gzdy .cd .gzvc-buy small { white-space: nowrap; }
@media (max-width: 350px) { .gzdy .cd .gzvc-card { padding: 14px 18px 13px; } .gzdy .cd .gzvc-ch .gzsh-mc-em { width: 28px; height: 28px; } .gzdy .cd .gzvc-ch :is(b, small) { font-size: 18px; } .gzdy .cd .gzvc-ch b { letter-spacing: .18em; } .gzdy .cd .gzvc-cf b { font-size: 17px; letter-spacing: .02em; } }
.gzmp.gzvc.is-day .gzvc-lvl { display: flex; align-items: center; justify-content: center; gap: 6px 16px; flex-wrap: wrap; margin: 0; padding: 0 20px 4px; font-size: 13px; color: rgba(246, 232, 196, .75); background: #241d16; } .gzmp.gzvc.is-day .gzvc-lvl .gzvc-perkbtn { margin: 0; padding: 6px 0; }
.gzmp.gzvc.is-day .gzvc-sec { box-sizing: border-box; width: 100%; max-width: 600px; margin: 0 auto; padding: 14px 20px 0; border-radius: 0; background: none; box-shadow: none; }
.gzmp.gzvc.is-day .gzvc-sec h3 { gap: 10px; margin: 0 0 8px; font-size: 14px; letter-spacing: .1em; white-space: nowrap; } .gzmp.gzvc.is-day .gzvc-sec h3::before, .gzmp.gzvc.is-day .gzvc-sec h3::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(230, 201, 131, .6)); } .gzmp.gzvc.is-day .gzvc-sec h3::after { transform: scaleX(-1); }
.gzmp.gzvc.is-day .gzvc-lookw { padding: 18px 0 0; max-width: none; } .gzmp.gzvc.is-day .gzvc-lookw h3 { box-sizing: border-box; max-width: 600px; margin-left: auto; margin-right: auto; padding: 0 20px; }
.gzmp.gzvc.is-day .gzvc-looks { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 0; padding: 12px max(10px, calc(50% - 300px)) 0; background: none; } .gzmp.gzvc.is-day .gzvc-lk { flex: 0 0 25%; box-sizing: border-box; }   /* 一排四样，末排不满就居中 */
.gzmp.gzvc.is-day .gzvc-lk { gap: 7px; padding: 0 2px 6px; background: none; box-shadow: none; border-radius: 0; } .gzmp.gzvc.is-day .gzvc-pv { display: flex; align-items: center; height: 74px; margin-bottom: 4px; } .gzmp.gzvc.is-day .gzvc-pv .gzsh-bk.tile { width: 50px; height: 70px; } .gzmp.gzvc.is-day .gzvc-pv .gzsh-felt { position: relative; width: 66px; height: 66px; border-radius: 14px; } .gzmp.gzvc.is-day .gzvc-pv .gzsh-fav { width: 68px; height: 68px; }
.gzmp.gzvc.is-day .gzvc-lk b { font-size: clamp(11px, 3.3vw, 14px); line-height: 1; white-space: nowrap; } .gzmp.gzvc.is-day .gzvc-lk small { font-size: 12px; }
.gzmp.gzvc.is-day .gzvc-foot { box-sizing: border-box; width: 100%; max-width: 520px; margin: auto auto 0; padding: 26px 20px 0; }
.gzmp.gzvc.is-day .gzmp-top { color: #1d1b18; } .gzmp.is-b.is-pol.gzvc.is-day .gzmp-top h2 { background: none; color: #1d1b18; -webkit-text-fill-color: currentColor; }
.gzmp.gzvc.is-day .gzmp-x { color: #1d1b18; } .gzmp.gzvc.is-day .gzsh-bal { background: #fffdf8; border-color: #1d1b18; color: #a57a1f; }
.gzdy.is-club .sky { -webkit-mask: linear-gradient(transparent, #000 90px); mask: linear-gradient(transparent, #000 90px); }
.gzdy.is-club .ry { left: 50%; top: 128px; width: 900px; height: 900px; margin: -450px 0 0 -450px; background: repeating-conic-gradient(from 4deg, rgba(255, 240, 206, .8) 0 7deg, transparent 7deg 18deg); -webkit-mask: radial-gradient(circle, #000 18%, transparent 58%); mask: radial-gradient(circle, #000 18%, transparent 58%); }
.gzdy.is-club .sun { left: 50%; right: auto; top: 128px; width: 560px; height: 560px; margin: -280px 0 0 -280px; background: radial-gradient(circle, rgba(251, 220, 170, .95) 0 34%, rgba(252, 226, 184, .6) 48%, transparent 70%); }
.gzmp.gzvc.is-day .gzvc-perkbtn { font-weight: 700; } .gzmp.gzvc.is-day .gzvc-lk { color: #f6e8c4; }
/* 会员权益 + 通过会员权益获得：黑底金字 */
.gzvc-gold { padding: 18px max(20px, calc(50% - 280px)) 6px; color: #f6e8c4; background: repeating-linear-gradient(135deg, rgba(230, 201, 131, .045) 0 1px, transparent 1px 7px), linear-gradient(#241d16, #15110d); }
.gzvc-gold h3 { display: flex; align-items: center; gap: 14px; margin: 0 0 18px; font-size: 16px; line-height: 1; letter-spacing: .16em; white-space: nowrap; } .gzvc-gold h3 span { margin-right: -.16em; background: linear-gradient(#f8e7b4, #d0a64c); -webkit-background-clip: text; background-clip: text; color: transparent; }
.gzvc-gold h3::before, .gzvc-gold h3::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(230, 201, 131, .6)); } .gzvc-gold h3::after { transform: scaleX(-1); }
.gzvg-4 { display: grid; grid-template-columns: repeat(4, 1fr); margin: 0 -8px; padding: 0; list-style: none; }
.gzvg-4 li { position: relative; display: grid; justify-items: center; align-content: start; gap: 9px; min-width: 0; } .gzvg-4 li + li::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 4px; width: 1px; background: linear-gradient(transparent, rgba(230, 201, 131, .34), transparent); }
.gzvg-4 .gzvc-ic { width: 42px; height: 42px; margin: 0 0 3px; box-shadow: 0 0 0 1px #8a6a2a, 0 0 0 3.5px rgba(230, 201, 131, .16); } .gzvg-4 .gzvc-ic svg { width: 25px; height: 25px; }
.gzvg-4 b { height: 22px; font: 700 22px/22px 'GZ Num', 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; font-variant-numeric: lining-nums; white-space: nowrap; background: linear-gradient(#fbeec4 10%, #d6b061 80%); -webkit-background-clip: text; background-clip: text; color: transparent; } .gzvg-4 li:nth-child(3) b { font-size: 17px; letter-spacing: .02em; } .gzvg-4 b small { margin-left: 2px; font-size: 14px; }
.gzvg-4 span { font-size: 13.5px; line-height: 1; letter-spacing: .08em; color: rgba(246, 232, 196, .78); }
.gzvg-4 + h3 { margin-top: 30px; }
.gzvg-n { display: flex; justify-content: center; } .gzvg-n p { flex: 1; display: grid; justify-items: center; gap: 10px; margin: 0; } .gzvg-n p + p { border-left: 1px solid rgba(230, 201, 131, .26); }
.gzvg-n small { font-size: 13px; line-height: 1; letter-spacing: .1em; color: rgba(246, 232, 196, .7); } .gzvg-n b { display: flex; align-items: center; gap: 6px; font: 700 28px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #f3dc9b; } .gzvg-n b svg { width: 24px; height: 24px; }
.gzvg-it { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 18px; margin: 18px 0 0; font-size: 13px; line-height: 1; color: rgba(246, 232, 196, .7); } .gzvg-it b { font: 700 14px/1 'GZ Num', Georgia, serif; font-variant-numeric: lining-nums; color: #e6c983; }
.gzvc-gold .gzvc-roi { margin: 0 0 22px; padding: 0; border: 0; } .gzvc-gold .gzvc-roi > small { letter-spacing: .08em; } .gzvc-gold .gzvc-big b { font-size: 40px; }
@media (max-width: 350px) { .gzvc-gold { padding-left: 14px; padding-right: 14px; } .gzvg-4 b { font-size: 19px; } .gzvg-4 li:nth-child(3) b { font-size: 15px; } .gzvg-n b { font-size: 23px; } .gzvc-gold h3 { gap: 10px; font-size: 15px; letter-spacing: .08em; } }
@media (min-width: 900px) { .gzmp.is-v-task:not(.is-tks) .gzmp-tks { max-width: 980px; display: grid; grid-template-columns: 1fr 1fr; gap: 0 56px; align-items: start; }
  .gzmp.is-v-task:not(.is-tks) .gzmp-tks:has(> [data-tkpane="a"]) > [data-tkpane="p"] { grid-column: 2; grid-row: 1 / span 3; } .gzmp.is-v-task:not(.is-tks) .gzmp-tks > [data-tkpane="a"] { grid-column: 1; grid-row: 2; } .gzmp.is-v-task:not(.is-tks) .gzmp-tks > [data-tkpane="a"] ~ [data-tkpane="k"] { grid-column: 1; grid-row: 3; } }
@media (prefers-reduced-motion: reduce) { .gzdy .cl, .gzdy.is-walk .who svg { animation: none !important; } }
`;
  // 每条之间本来就没有横线（2026-12-23 定稿）：线上 gongzhu-me-pv.css 比这段后到，它那条 border-top 同样高、会盖过来，这里写高一级
  if (TI) css.textContent += '.gzmp.is-v-task.tk-a .gzmp-tkpane > .gzmp-tk { border: 0; }';
  document.head.appendChild(css);
})(window);
