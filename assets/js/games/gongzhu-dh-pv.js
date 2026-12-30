/* 拱猪 · 兑换中心（window.GongzhuDh，2026-12-23 用户：兑换码从一张小弹窗做成一整页，最上面兑换、下面兑换历史；没兑换过就不出历史。样子照签到 / 任务的整页一体）
 *  · 天上挂着一张兑换券：左半张填码（字居中），右边红的那截就是「兑换」
 *  · 坡上是兑换亭，小猪坐在窗口里：平时坏笑、码不对时疑惑、兑成了笑开
 *  · 兑成了（2026-12-26 用户嫌原来「票根撕下来」不好看，改了六轮）：写着码的大券缩成一张小券，原位留下空白的输入框；小券直直落到小猪手里 → 小猪接住、笑开、收到柜台底下 → 弹窗。
 *    用户定的：输入框别整个摘下来；小猪别离开窗口、别拿一大张券盖住招牌和棚子（「像这个店被拆掉了」）；直接从天而降，不要绕弧线；大券要看得出是缩成小券的；动作要流畅利落：段与段之间不停顿、不回弹
 *  · 没有历史 = 布景铺满整屏，一条小路通到亭子；有了历史，单子占多高布景就让多少，最少收到半屏（layout），所以只兑过一两个时底下也不会空一大片
 * 只管这一页的样子和点按：认码、发奖、历史从哪来都在 gongzhu-me-pv.js（api.code 的 use / log / vip），兑换成功的两张弹窗也还是那边的。
 * 输入框放最上面：手机键盘升起来也挡不着。?gzdh=0 不加载 = 回到原来的小弹窗 */
(function (root) {
  'use strict';
  const Me = () => root.GongzhuMePv.api;
  const fmt = (n) => n > 5e14 ? '∞' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const still = () => document.hidden || /[?&]still=1/.test(location.search) || reduce();
  const f = (n) => Math.round(n * 10) / 10;
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const INK = '#1d1b18', RED = '#b4392c', CREAM = '#fffdf8', GOLD = '#e3c27a';

  /* ───── 画 ───── */
  const coin = (x, y, d) => Me().COIN.replace(/class="[^"]*"/, 'x="' + x + '" y="' + y + '" width="' + d + '" height="' + d + '"');
  const nose = (x, y, k, a, b) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><ellipse rx="10" ry="7.4" fill="' + a + '"/><ellipse cx="-3.5" rx="1.9" ry="3" fill="' + b + '"/><ellipse cx="3.5" rx="1.9" ry="3" fill="' + b + '"/></g>';
  const pig = (m) => (root.GongzhuPig ? root.GongzhuPig.head(m) : root.GZ_PIG ? root.GZ_PIG(m === 'hmm' ? 'sad' : m) : '');
  // 兑换亭：红白棚子、「兑换」招牌、柜台上一摞猪币和一张会员卡（能兑到的就是这两样）
  function booth() {
    const st = (w) => 'stroke="' + INK + '" stroke-width="' + (w || 2.6) + '" stroke-linejoin="round" stroke-linecap="round"';
    const N = 7, T = [34, 206], B = [14, 226], tx = (i) => f(T[0] + (T[1] - T[0]) * i / N), bx = (i) => f(B[0] + (B[1] - B[0]) * i / N), r = (B[1] - B[0]) / N / 2;
    let aw = '';
    for (let i = 0; i < N; i++) aw += '<path d="M' + tx(i) + ' 24H' + tx(i + 1) + 'L' + bx(i + 1) + ' 58a' + f(r) + ' ' + f(r) + ' 0 0 1-' + f(2 * r) + ' 0Z" fill="' + (i % 2 ? CREAM : RED) + '" ' + st(2.2) + '/>';
    const hoof = (x) => '<g transform="translate(' + x + ' 157)"><ellipse rx="12" ry="8.4" fill="#ee9cad"/><path d="M-12 1a12 8.4 0 0 0 24 0Z" fill="#c96a80"/><path d="M0 1v7.400" stroke="#a9546a" stroke-width="1.5" stroke-linecap="round"/></g>';
    const lay = (c, x) => '<svg class="bt' + c + '" viewBox="0 -22 240 240" aria-hidden="true">' + x + '</svg>';
    return lay('', '<ellipse cx="120" cy="212" rx="112" ry="7" fill="' + INK + '" opacity=".1"/>' +
      '<rect x="32" y="50" width="176" height="106" fill="#f0d9bd"/><path d="M32 50h176v26q-88 14-176 0Z" fill="#8a5a3a" opacity=".2"/>' +
      '<clipPath id="gzdhL"><path d="M0-22H240V153H0Z"/></clipPath>' +   // 蹄子把券收到柜台底下时，台面以下看不见
      '<g class="hd"><g class="pg" transform="translate(120 64) scale(.84) translate(-70 0)">' + ['awake', 'hmm', 'happy'].map((m) => '<g class="m-' + m + '">' + pig(m) + '</g>').join('') + '</g></g>' +
      '<rect x="27" y="44" width="11" height="116" fill="#c98a55" ' + st() + '/><rect x="202" y="44" width="11" height="116" fill="#c98a55" ' + st() + '/>' +
      coin(46.5, 119, 20) + coin(38.5, 136, 20) + coin(55, 136, 20) +
      '<g transform="translate(192 143) rotate(8)"><rect x="-17" y="-11" width="34" height="23" rx="3.6" fill="#211c17" stroke="#e3c27a" stroke-width="1.8"/>' + nose(0, .6, .66, '#e6c983', '#211c17') + '</g>' +
      aw + '<path d="M32 24h176" ' + st(3.4) + '/>' +
      '<path d="M84 24v-6M156 24v-6" ' + st(4) + '/><rect x="70" y="-17" width="100" height="36" rx="9" fill="' + INK + '"/><rect x="74.500" y="-12.500" width="91" height="27" rx="5.500" fill="none" stroke="#e3c27a" stroke-width="1.300"/><text x="122" y="8" text-anchor="middle" class="sg">兑换</text>') +
      // 柜台和两只蹄子单独一层，盖在兑换券上面：券是从柜台后面收进去的
      lay(' fr', '<path d="M30 164h180v44a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4Z" fill="' + CREAM + '" ' + st() + '/><path d="M31.500 165.500h177v8h-177Z" fill="#e6d3b4"/>' +
      '<g transform="translate(120 192)"><path d="M-30-13h60v8a5 5 0 0 0 0 10v8h-60v-8a5 5 0 0 0 0-10Z" fill="' + RED + '" ' + st(2.2) + '/><path d="M14-10v20" stroke="#f3d9c9" stroke-width="1.8" stroke-dasharray="3 3"/>' + nose(-7, 0, .92, '#f3d9c9', RED) + '</g>' +
      '<rect x="18" y="154" width="204" height="12" rx="4" fill="' + GOLD + '" ' + st() + '/><g class="hw"><g class="hf">' + hoof(88) + hoof(152) + '</g></g>');
  }
  // 小路：从亭子脚下弯下来，越近越宽
  function road() {
    const W = 390, H = 300, L = [], R = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, e = t * t * (3 - 2 * t), c = W / 2 + 62 * Math.sin(t * 5.200) * (.25 + .75 * e) - 20 * e, w = 24 + 20 * t + 52 * t * t; L.push(f(c - w) + ' ' + f(t * H)); R.unshift(f(c + w) + ' ' + f(t * H)); }
    return '<svg class="rd" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="M' + L.concat(R).join('L') + 'Z"/></svg>';
  }
  function scene() {
    const K = (root.GongzhuDay && root.GongzhuDay.kit) || null, cl = K ? K.cloud : () => '', far = (u) => 46 + 17 * Math.sin(u * 6.200 + 2.500) + 6 * Math.sin(u * 13 + 1), mid = (u) => 74 + 13 * Math.sin(u * 5.400 - .6);
    const hill = (g, c) => { let d = ''; for (let i = 0; i <= 50; i++) d += (i ? 'L' : 'M') + i * 2 + ' ' + f(g(i / 50)); return '<svg class="hl" aria-hidden="true" viewBox="0 0 100 130" preserveAspectRatio="none"><path d="' + d + 'V131H0Z" fill="' + c + '"/></svg>'; };
    const tr = (u, k, w) => (K ? K.tree(u, far, k, w, '#ead2c4') : ''), tf = (l, t, w) => (K ? K.tuft(l, t, w) : '');
    return '<div class="sky" aria-hidden="true"><i class="sun"></i>' + cl('8%', '118px', 46, 0) + cl('78%', '146px', 54, -9) + cl('60%', '104px', 30, -16) + '</div>' +
      '<div class="hs" aria-hidden="true">' + hill(far, '#efdccf') + tr(.1, 's', 28) + tr(.9, 'h', 28) + tr(.26, 'c', 24) + hill(mid, '#ead2c4') + '</div>' +
      '<div class="gd" aria-hidden="true"><svg class="dm" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M-2 42C25 10 75 10 102 42V61H-2Z" fill="#fffdf8"/><path class="r" d="M-2 42C25 10 75 10 102 42"/></svg><i class="fl"></i><div class="rw">' + road() + tf(.14, 44, 22) + tf(.83, 42, 20) + tf(.8, 128, 26) + tf(.1, 176, 24) + tf(.88, 252, 22) + '<span class="sh">' + ((root.GongzhuSocial || {}).SHEEP_B || '') + '</span></div></div>' + booth();
  }
  // 兑换过的券：猪币 = 红券，会员 = 黑金券
  function stub(v) {
    const a = v ? '#211c17' : RED, b = v ? '#e6c983' : '#f8e3d6';
    return '<svg class="tk" viewBox="0 0 44 44" aria-hidden="true" style="--dash:' + b + '"><g transform="rotate(-9 22 22) translate(3 3) scale(1.58)" fill="' + a + '" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">' + root.GZIC.p.code + '</g></svg>';   // 和菜单里「兑换中心」同一张券
  }

  /* ───── 历史 ───── */
  const day = (t) => { const d = new Date(t); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
  function when(t) {
    const d = new Date(t), k = day(Date.now()) - day(t), hm = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    return (k === 0 ? '今天' : k === 1 ? '昨天' : (d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '年') + (d.getMonth() + 1) + '月' + d.getDate() + '日') + ' ' + hm;
  }
  const vipIc = () => (root.GongzhuPig ? root.GongzhuPig.vip() : '');
  const row = (r) => '<li><i>' + stub(!!(r.v || r.all)) + '</i><span><b>' + esc(r.c) + '</b>' + (r.t ? '<small>' + when(r.t) + '</small>' : '') + '</span><em>' + (r.all ? vipIc() + '全部解锁' : r.v ? vipIc() + '+' + r.v + ' 天' : Me().COIN + '+' + fmt(r.n)) + '</em></li>';

  /* ───── 整页 ───── */
  let page = null, keyH = null, ro = null, busy = false, moodT = 0;
  const $ = (q) => page && page.querySelector(q);
  function mood(m, back) {
    clearTimeout(moodT);
    const s = $('.gzdy'); if (!s) return;
    s.dataset.m = m;
    if (back) moodT = setTimeout(() => mood('awake'), back);
  }
  const say = (t) => { const m = $('.gzdh-msg'); if (m) m.textContent = t || ''; };
  /* 布景多高：整页减掉历史那段，最少半屏；坡和亭子跟着缩放。go = 从现在的样子滑过去 */
  let lw = 0, vh = 0;
  function layout(go) {
    if (!page) return;
    const sc = $('.gzdy'), body = $('.gzmp-body'), ls = $('.gzdh-ls'), W = body.clientWidth;
    if (!W) return;
    if (document.activeElement !== $('.gzdh-in input') || W !== lw) { vh = body.clientHeight; lw = W; }   // 正在输入：键盘把屏幕顶矮了，画面别跟着缩
    const low = vh < 560, min = low ? 292 : Math.min(396, vh * .48), H = Math.round(Math.max(min, vh - (ls.hidden ? 0 : ls.offsetHeight))), t = Math.min(1, (H - min) / 330);
    const gd = Math.round(60 + t * (.41 * H - 60)), bw = Math.round(Math.max(140, Math.min(H - gd - 116, Math.max(190, vh * .35), 310, W * .74)));
    sc.classList.toggle('is-go', !!go && !still());
    sc.style.height = H + 'px'; sc.style.setProperty('--gd', gd + 'px'); sc.style.setProperty('--bw', bw + 'px');
    sc.classList.toggle('no-rd', gd < 130); sc.classList.toggle('no-sh', gd < 250);
  }
  // 历史重画；fresh = 刚兑完：最新那条滑进来，布景让出地方
  function paint(fresh) {
    if (!page) return;
    const log = Me().code.log(), ls = $('.gzdh-ls');
    ls.hidden = !log.length;
    ls.innerHTML = log.length ? '<h3>兑换历史</h3><ul>' + log.map(row).join('') + '</ul>' : '';
    page.classList.toggle('has-log', !!log.length);
    if (fresh && log.length) ls.querySelector('li').classList.add('is-new');
    layout(fresh);
  }
  /* 兑成了的那一段，回「多久以后弹窗」（毫秒）。大券带着码缩成一张小券（边缩边收窄到刚好装下码），底下露出空白的输入框；小券直直落下来，越落越快；小猪伸手接住、笑开，收到柜台底下，手再搭回台面 */
  const later = (f, t) => { const p = page; setTimeout(() => { if (page === p) f(); }, t); };   // 等着的时候这一页关了就算了
  // 上下挪：L = [[第几毫秒, 挪到哪, 到下一步的快慢], …]
  const move = (el, L, tf) => { const a = L[0][0], d = L[L.length - 1][0] - a; el.animate(L.map((x) => ({ transform: tf ? tf(x[1]) : 'translateY(' + f(x[1]) + 'px)', offset: (x[0] - a) / d, easing: x[2] || 'linear' })), { delay: a, duration: d, fill: tf ? 'forwards' : 'none' }); };
  function hand(tk, inp) {
    /* 时间表（毫秒）。要利落：缩小一上手就快、收得软；还没缩完已经开始往下掉，中间不停；接住以后券和蹄子走同一条线（sink）：顺着来势往下缓一缓、再越收越快，一直在动，不停也不回弹
     * SHUT 缩好 / FALL 开始掉 / GET 接住 / DOWN 收到台面底下；UP、IN 是亭子那张图的格数：蹄子抬到刚好高过台面 / 收到台面底下 */
    const SHUT = 220, FALL = 80, GET = 540, DOWN = GET + 180, UP = -13, IN = 34;
    const bt = $('.bt').getBoundingClientRect(), a = tk.getBoundingClientRect(), u = bt.width / 240;   // u：那张图一格多大
    const el = document.createElement('div');
    el.className = 'gzdh-tk gzdh-sl'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="gzdh-in"><b>' + esc(inp.value) + '</b></span><span class="gzdh-go"><span>兑换</span></span>';
    tk.after(el);
    const w = Math.min(a.width, Math.max(110, el.querySelector('b').offsetWidth + 40) + el.lastChild.offsetWidth), s = 96 * u / w, s1 = Math.max(s, 120 / w), D = bt.top + (153 + 22) * u - a.height * s / 2 - a.top - a.height / 2;   // w：收窄以后多宽；s1：在天上缩到几成（亭子再小也看得出是张券）；s：落到小猪手里时几成；D：到台面要落多少
    const at = (y, k) => 'translateX(-50%) translateY(' + f(y) + 'px) scale(' + k.toFixed(4) + ')', K = [], N = 45;
    for (let i = 0; i <= N; i++) {
      const t = GET * i / N, q = 1 - Math.pow(1 - Math.pow(Math.min(1, t / SHUT), 1.35), 3.2), y = Math.pow(Math.max(0, t - FALL) / (GET - FALL), 2.1);   // q：缩了几成；y：掉了几成（重力）
      K.push({ transform: at(D * y, 1 + (s1 - 1) * q + (s - s1) * y), width: f(a.width + (w - a.width) * q) + 'px' });
    }
    el.animate(K, { duration: GET, fill: 'forwards' });
    const sink = (tf) => Array.from({ length: 19 }, (_, i) => { const p = i / 18; return { transform: tf(IN * (.6 * p - .75 * p * p + 1.15 * p * p * p)) }; }), S = { delay: GET, duration: DOWN - GET };
    el.animate(sink((v) => at(D + v * u, s)), Object.assign({ fill: 'forwards' }, S));
    later(() => el.remove(), DOWN + 20);
    inp.value = ''; inp.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: 480 });
    tk.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: 230 });   // 空白的输入框等大券缩开了再显出来：一上来就露着的话是券里套券，看不清哪张在缩
    const hw = $('.hw');   // 蹄子：抬起来等 → 跟着券一路收下去 → 冒上来 → 搭回台面
    move($('.hf'), [[GET - 130, 0, 'ease-out'], [GET, UP]]);
    $('.hf').animate(sink((v) => 'translateY(' + f(UP + v) + 'px)'), S);
    move($('.hf'), [[DOWN, UP + IN, 'cubic-bezier(.2, .5, .4, 1)'], [DOWN + 130, UP, 'cubic-bezier(.4, 0, .8, .7)'], [DOWN + 210, 0]]);
    later(() => hw.setAttribute('clip-path', 'url(#gzdhL)'), GET - 10);
    later(() => hw.removeAttribute('clip-path'), DOWN + 130);
    move($('.hd'), [[GET, 0, 'cubic-bezier(.3, 0, .5, 1)'], [DOWN - 20, 7, 'cubic-bezier(.4, 0, .3, 1)'], [DOWN + 200, 0]]);   // 只点一下头
    later(() => mood('happy'), GET);
    const Au = root.GongzhuAudio; if (Au) { Au.sfx('play', GET); Au.sfx('tuck', GET + 70); }
    return DOWN + 180;
  }
  async function submit() {
    if (busy || !page) return;
    const p = page, inp = $('.gzdh-in input'), tk = $('.gzdh-tk');
    busy = true;
    const r = await Me().code.use(inp.value);
    if (page !== p) { busy = false; return; }
    if (r.err) {
      busy = false;
      say(r.err); mood('hmm', 2200);
      tk.classList.remove('is-shake'); void tk.offsetWidth; tk.classList.add('is-shake');
      if (!inp.value.trim()) inp.focus();
      return;
    }
    Me().code.off();   // 从链接进来的：兑到了，地址栏里的码抹掉，刷新不再弹
    if (r.all) inp.value = '';   // 特供码别留在画面上，截图时会带出去
    say(''); inp.blur();
    const shut = () => { busy = false; if (page !== p) return; mood('happy', 1800); paint(true); };
    const T = still() ? 0 : hand(tk, inp);
    if (!T) { inp.value = ''; mood('happy'); }
    setTimeout(() => {
      if (r.vip || r.all) Me().code.vip(r, shut); else Me().gotCoins(r.n, '兑换成功', null, null, shut);
    }, T);
  }
  function open(prefill) {
    if (page) close();
    page = document.createElement('section');
    page.className = 'gzmp is-b is-pol gzdh';
    page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', '兑换中心');
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>兑换中心</h2><span class="gzsh-bal" data-ledgo role="button" tabindex="0" aria-description="猪币流水">' + Me().COIN + '<b data-coins>' + fmt(Me().coins()) + '</b></span></div>' +
      '<div class="gzmp-body"><div class="gzdy" data-m="awake">' + scene() +
      '<form class="gzdh-tk"><label class="gzdh-in"><input autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="输入兑换码" aria-label="兑换码"></label><button type="submit" class="gzdh-go"><span>兑换</span></button></form><p class="gzdh-msg" role="status"></p></div>' +
      '<div class="gzdh-ls" hidden></div></div>';
    document.body.appendChild(page);
    const inp = $('.gzdh-in input');
    if (prefill) inp.value = String(prefill).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
    paint();
    if (root.ResizeObserver) { ro = new root.ResizeObserver(() => layout()); ro.observe($('.gzmp-body')); }
    inp.addEventListener('blur', () => setTimeout(layout, 350));
    page.querySelector('[data-x]').addEventListener('click', close);
    page.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    // 输入法自己的「点一下粘贴」是当打字送进来的，没有 paste 事件，以前被 24 个字的上限切掉了后面的码（2026-12-26 刁钻测试第二十轮）→ 不设上限，长了就同样认一遍
    const long = async () => {
      const t = inp.value; if (t.trim().length <= 24) return;
      const c = await Me().code.find(t).catch(() => '');
      if (page && inp.isConnected && inp.value === t) inp.value = c || t.trim().slice(0, 24);
    };
    inp.addEventListener('input', (e) => { say(''); if (!e.isComposing) long(); });
    inp.addEventListener('compositionend', long);
    // 贴进来的比框长（公众号里整句复制、贴的是兑换链接）：框只装 24 个字，会把码切掉 → 先从整段里认出码，只放码
    inp.addEventListener('paste', async (e) => {
      const t = (e.clipboardData && e.clipboardData.getData('text')) || '';
      if (t.trim().length <= 24) return;
      e.preventDefault();
      const c = await Me().code.find(t).catch(() => '');
      if (page && inp.isConnected) { inp.value = c || t.trim().slice(0, 24); say(''); }
    });
    keyH = (e) => { if (e.key === 'Escape' && page && !root.GZFlow.on('card', { in: page })) close(); };
    document.addEventListener('keydown', keyH);
    if (still()) { page.style.transition = 'none'; page.classList.add('is-on'); }
    else requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on')));
  }
  function close() {
    if (!page) return;
    const p = page; page = null; busy = false; Me().code.off();
    clearTimeout(moodT); document.removeEventListener('keydown', keyH); if (ro) { ro.disconnect(); ro = null; }
    p.classList.remove('is-on');
    setTimeout(() => p.remove(), 340);
  }

  const css = document.createElement('style');
  // 券的两半：四角圆，撕口那边上下各缺一个小半圆；外面一层墨线、里面一层底色
  const cut = (x, r) => { const g = (y) => 'radial-gradient(circle at ' + x + ' ' + y + ', transparent ' + r + 'px, #000 ' + (r + .6) + 'px)', m = g('0') + ' 0 0 / 100% 51% no-repeat, ' + g('100%') + ' 0 100% / 100% 51% no-repeat'; return '-webkit-mask: ' + m + '; mask: ' + m + ';'; };
  css.textContent = `
.gzmp.gzdh { background: #f8ebe0; }
.gzdh .gzsh-mpb { display: none !important; }   /* 商店模块会往顶栏塞一颗「商店」 */
.gzdh .gzsh-bal.is-pop { animation: gzme-pop .4s ease-out; }
.gzdh .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #fffdf8 45%); }
/* 布景：高矮、坡高 --gd、亭子宽 --bw 都由 layout 定 */
.gzdh .gzdy { --gd: 300px; --bw: 260px; --go: 0s; flex: none; min-height: 0; height: 60vh; transition: height var(--go) cubic-bezier(.4, 0, .2, 1); } .gzdh .gzdy.is-go { --go: .55s; }
.gzdh .gzdy > * { position: absolute; }
.gzdh .sun { right: 9%; top: 84px; }
.gzdh .hs { left: 0; right: 0; bottom: calc(var(--gd) - 34px); height: 130px; transition: bottom var(--go) cubic-bezier(.4, 0, .2, 1); } .gzdh .hs > * { position: absolute; } .gzdh .hs .hl { inset: 0; width: 100%; height: 100%; }
.gzdh .gd { left: 0; right: 0; bottom: 0; height: var(--gd); transition: height var(--go) cubic-bezier(.4, 0, .2, 1); } .gzdh .gd > * { position: absolute; }
.gzdh .gd .dm { left: 0; top: 0; width: 100%; height: 60px; overflow: visible; } .gzdh .gd .dm .r { fill: none; stroke: #dccbb2; stroke-width: 5; vector-effect: non-scaling-stroke; }
.gzdh .gd .fl { left: 0; right: 0; top: 59px; bottom: 0; background: #fffdf8; }
.gzdh .rw { inset: 0; overflow: hidden; } .gzdh .rw > * { position: absolute; } .gzdh.has-log .rw { -webkit-mask: linear-gradient(#000 calc(100% - 90px), transparent); mask: linear-gradient(#000 calc(100% - 90px), transparent); } .gzdh.has-log .no-rd .rw { -webkit-mask: none; mask: none; }
.gzdh .rd { left: 50%; top: 20px; width: min(100%, 460px); height: max(300px, calc(var(--gd) - 20px)); transform: translateX(-50%); transition: opacity .3s; } .gzdh .rd path { fill: #f3e7d2; } .gzdh .no-rd .rd { opacity: 0; }
.gzdh .sh { left: 50%; top: calc(var(--gd) * .4); width: 74px; height: 74px; margin-left: -34px; transition: opacity .3s; } .gzdh .sh svg { display: block; width: 100%; height: 100%; } .gzdh .no-sh .sh { opacity: 0; }
.gzdh .bt { left: 50%; bottom: calc(var(--gd) - 30px); width: var(--bw); height: var(--bw); margin-left: calc(var(--bw) / -2); overflow: visible; transition: bottom var(--go) cubic-bezier(.4, 0, .2, 1), width var(--go) cubic-bezier(.4, 0, .2, 1), height var(--go) cubic-bezier(.4, 0, .2, 1), margin var(--go) cubic-bezier(.4, 0, .2, 1); }
.gzdh .gzdy { isolation: isolate; } .gzdh .bt.fr { z-index: 4; pointer-events: none; }   /* 柜台和蹄子盖在券上面；圈在布景里，别压到弹窗 */
.gzdh .bt .sg { font: 700 19px 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: 4px; fill: #f6e2a6; }
.gzdh .bt .pg > g { display: none; } .gzdh [data-m="awake"] .m-awake, .gzdh [data-m="hmm"] .m-hmm, .gzdh [data-m="happy"] .m-happy { display: inline !important; }
/* 平时：下巴搁在柜台后面，绕着脖子歪歪头、停一停；兑到了：歪得勤一点，中间乐呵呵地一沉一抬，不蹦（2026-12-26 用户：别像氢气球那样上下飘，动的幅度也别太大） */
.gzdh .bt .pg > g { transform-origin: 70px 116px; animation: gzdhBob 7.6s ease-in-out infinite; } @keyframes gzdhBob { 0%, 14%, 96%, 100% { transform: none; } 23%, 46% { transform: rotate(-2.2deg); } 58%, 86% { transform: rotate(2deg); } }
.gzdh [data-m="happy"] .bt .pg > g { animation: gzdhJoy 3.4s ease-in-out infinite; } @keyframes gzdhJoy { 0%, 6%, 100% { transform: none; } 13% { transform: translateY(2.5px) scale(1.018, .975); } 21%, 40% { transform: rotate(-2.6deg); } 50% { transform: none; } 57% { transform: translateY(2.5px) scale(1.018, .975); } 65%, 86% { transform: rotate(2.6deg); } }
/* 兑换券 */
.gzdh .gzdy { --s: 96px; }   /* 红票根多宽 */
.gzdh-tk { z-index: 3; left: 50%; top: 14px; width: min(calc(100% - 40px), 440px); height: 62px; margin: 0; display: flex; transform: translateX(-50%); filter: drop-shadow(0 3px 0 ${INK}); }
.gzdh-in, .gzdh-go { position: relative; height: 100%; border: 0; margin: 0; padding: 0; background: ${INK}; }
.gzdh-in { flex: 1; min-width: 0; border-radius: 16px 0 0 16px; ${cut('100%', 7)} }
.gzdh-go { display: grid; place-items: center; flex: none; width: var(--s); border-radius: 0 16px 16px 0; color: #fff; font: 700 18px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .12em; cursor: pointer; -webkit-tap-highlight-color: transparent; ${cut('0', 7)} }
.gzdh-in::before, .gzdh-go::before { content: ''; position: absolute; inset: 1.6px 0 1.6px 1.6px; border-radius: 14.4px 0 0 14.4px; background: ${CREAM}; ${cut('100%', 7)} }
.gzdh-go::before { inset: 1.6px 1.6px 1.6px 0; border-radius: 0 14.4px 14.4px 0; background: ${RED}; ${cut('0', 7)} }
.gzdh-go:active::before { background: #9c2f24; }
.gzdh-sl { pointer-events: none; } .gzdh-sl b { position: absolute; left: calc(50% + .03em); top: 50%; transform: translate(-50%, -50%); font: 700 20px/1 'GZ Num', 'GZ Serif', 'Noto Serif SC', Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: .06em; text-transform: uppercase; white-space: pre; color: ${INK}; }   /* 会缩小飞走的那一张：和输入框一模一样，叠在它上面 */
.gzdh-go::after { content: ''; position: absolute; left: -1px; top: 11px; bottom: 11px; border-left: 2px dashed rgba(255, 253, 248, .75); }
.gzdh-go span { position: relative; padding-left: .12em; }
.gzdh-in input { position: absolute; inset: 0; width: 100%; height: 100%; box-sizing: border-box; padding: 0 12px 0 calc(12px + .06em); border: 0; outline: none; text-align: center; background: none; color: ${INK}; -webkit-user-select: text; user-select: text; text-transform: uppercase;
  font: 700 20px/1 'GZ Num', 'GZ Serif', 'Noto Serif SC', Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: .06em; caret-color: ${RED}; }
.gzdh-in input::placeholder { font: 400 17px/1.2 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; letter-spacing: .08em; color: #a0967f; opacity: 1; transition: opacity .15s; }
.gzdh-in input:focus::placeholder { opacity: 0; }   /* 字居中以后光标也在正中，提示字让开，不然光标插在字中间 */
.gzdh-msg { z-index: 3; left: 50%; width: min(calc(100% - 40px), 440px); box-sizing: border-box; padding-right: var(--s); top: 90px; margin: 0; transform: translateX(-50%); text-align: center; font-size: 14.5px; font-weight: 700; line-height: 1.2; color: ${RED}; }
.gzdh-tk.is-shake { animation: gzdhShake .36s ease-in-out; } @keyframes gzdhShake { 20%, 60% { transform: translateX(calc(-50% - 7px)); } 40%, 80% { transform: translateX(calc(-50% + 7px)); } }
/* 兑换历史 */
.gzdh-ls { box-sizing: border-box; flex: none; width: 100%; max-width: 600px; margin: 0 auto; padding: 0 20px calc(env(safe-area-inset-bottom, 0px) + 36px); }
.gzdh-ls h3 { display: flex; align-items: center; gap: 16px; margin: 0; padding: 14px 0 6px; font-size: 14px; font-weight: 700; line-height: 1.3; letter-spacing: .3em; color: #6a6358; white-space: nowrap; }
.gzdh-ls h3::before, .gzdh-ls h3::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gzdh-ls h3::before { margin-right: .3em; }
.gzdh-ls ul { list-style: none; margin: 0; padding: 0; }
.gzdh-ls li { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; align-items: center; column-gap: 12px; min-height: 68px; } .gzdh-ls li + li { border-top: 1px solid #f0e9dc; }
.gzdh-ls li i, .gzdh-ls li .tk { display: block; width: 44px; height: 44px; } .gzdh-ls li .tk path + path { stroke: var(--dash); }
.gzdh-ls li span b { display: block; overflow: hidden; text-overflow: ellipsis; font: 700 16.5px/1.25 'GZ Num', 'GZ Serif', 'Noto Serif SC', Georgia, serif; font-variant-numeric: lining-nums; letter-spacing: .04em; white-space: nowrap; }
.gzdh-ls li small { display: block; margin-top: 4px; font-size: 13px; line-height: 1.2; color: #8a8172; }
.gzdh-ls li em { display: inline-flex; align-items: center; gap: 5px; font: 700 18px/1 'GZ Num', 'GZ Serif', 'Noto Serif SC', Georgia, serif; font-variant-numeric: lining-nums; color: #a57a1f; white-space: nowrap; }
.gzdh-ls li em .gzme-coin { width: 19px; height: 19px; } .gzdh-ls li em .gzpg-vip { width: 24px; height: 24px; }
.gzdh-ls li.is-new { animation: gzdhNew .5s .12s cubic-bezier(.2, .8, .3, 1) both; } @keyframes gzdhNew { from { opacity: 0; transform: translateY(-16px); } }
@media (max-width: 350px) { .gzdh .gzdy { --s: 80px; } .gzdh-in input, .gzdh-sl b { font-size: 18px; } .gzdh-in input::placeholder { font-size: 16px; } }
@media (prefers-reduced-motion: reduce) { .gzdh .bt .pg > g, .gzdh-ls li.is-new { animation: none !important; } }
`;
  document.head.appendChild(css);
  root.GongzhuDh = { open, close, page: () => page };
})(window);
