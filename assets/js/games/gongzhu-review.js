/* 拱猪 · 打完复盘（window.GongzhuReview，2026-12-24 上线；?gzrev=0 不加载）
 * 用户：不做实时「提示」，改成打完以后看「哪张牌最可惜」；对所有人免费、不限次。
 * 流程：每局结算页（或「分数」里某一局的明细）点「复盘」→ 从右边滑进来一整页：
 *   · 山脊 = 我这一局的分一路怎么走的，十三个点是十三轮；我的头像先从头走一遍（后台一边走一边算），可惜的那几轮点成红的
 *     头像旁边写着走到这一轮「本局」是几分，吃到猪 / 羊 / 变压器 / 红桃的那一轮在点底下放个小图（用户 2026-12-24：没写之前看不懂这条线是什么）
 *   · 走完停在第一处可惜的：上面一排是四家按先后出的牌，下面左边「你出的」、右边「更好的」，中间写差多少分，牌底下写差在哪（吃到猪的概率 81% → 9%）
 *   · 底下是当时的手牌：抬着的是我出的，发金光的是更好的
 *   · 一颗键：「下一处」，看完了变成「下一局」；左上「‹」随时回结算页；点 / 划山脊看任意一轮
 *   · 没有可惜的：下半页是一整片山坡，横幅写一句提气的（SAY），小猪和羊一起蹦；没打错但还是负分：换另外几句，安静站着
 *   · 明牌（2026-12-25 用户定，已上线）：我手里有能明的牌、又是我自己点的，山脊起点那里多一个点 = 明牌，先看它再看第 1 轮；
 *     明错 / 漏明得明显才说：左边「你的选择」、右边「更好的」，只摆差的那张，底下写「吃到（那张牌）的概率 70%」
 * 怎么算的在 gongzhu-review-ai.js（自己的后台线程）。只管样子和走法：数据由 gongzhu.js 的 revOf / openReview 给 */
(function (root) {
  'use strict';
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const still = () => document.hidden || /[?&]still=1/.test(location.search) || reduce();
  const f = (n) => Math.round(n * 10) / 10, sg = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'), tone = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const TO = '<svg viewBox="0 0 44 16" aria-hidden="true"><path d="M2 8h38M33 2l7 6-7 6" fill="none" stroke="#c9a96e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const MOST = 5;   // 一局最多说几处（2026-12-26 用户嫌复盘太宽容、点了上线：从 3 处放到 5 处，判法见 gongzhu-review-ai.js）
  const WAIT = 40;   // 复盘等后台算，最多多少秒没动静
  const TWICE = 1.5;   // 同一张牌早该出、连着几轮都没出（比如一直捏着 ♠K）：说过一次了，后面差得比那次大这么多倍才再说
  const FAST = 2000, SLOW = 4000;   // 从头走到尾最快 / 最慢多少毫秒：算得再快，也看得见是从头走过来的
  let took = 2200;   // 上一次从点开到算完用了多少毫秒，这一次就走这么久
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.600 1.500 12 1.500 7.500 1.500 4.200 4 2 6.900 2 9.100 2 11 3.200 12 5.200 13 3.200 14.900 2 17.100 2 20 2 22.500 4.200 22.500 7.500 22.500 12 19 15.600 12 21Z" fill="#c0392f"/></svg>';
  /* 没有可惜的那一页（用户 2026-12-24：底下别大片留白）：山脊底下接着画成一整片山坡，一层比一层近、比一层绿，
   * 一条路从远处绕下来，四种花色的树立在两边，小猪和羊在最近的坡上蹦，头顶拉一条横幅。
   * W、H = 山脊以下整块白地的宽高；k = 东西的大小，跟着高矮走 */
  const TREE = {
    s: ['M0-62c13 15 28 23 28 38 0 10-9.200 15.600-17.600 12.400-4.400-1.600-7.200-4-10.400-8-3.200 4-6 6.400-10.400 8C-18.800-8.400-28-14-28-24-28-39-13-47 0-62Z', '#5f8263'],
    c: ['M0-64a15.500 15.500 0 0 1 14 22 15.500 15.500 0 1 1-9 27h-10a15.500 15.500 0 1 1-9-27A15.500 15.500 0 0 1 0-64Z', '#7f9f74'],
    h: ['M0-8C-22-24-29-35-29-45.500A15 15 0 0 1 0-52 15 15 0 0 1 29-45.500C29-35 22-24 0-8Z', '#cf7463'],
    d: ['M0-66C6-54 14-45 24-36 14-27 6-18 0-6-6-18-14-27-24-36-14-45-6-54 0-66Z', '#dfae55'],
  };
  /* 横幅上的话（用户 2026-12-24：原来两句太素，要有意思、提气）：先看这一局出了什么事，再从合适的几句里挑一句；同一局每次打开都是同一句 */
  const SAY = {
    red: ['满堂红，满堂彩'],
    sheep: ['顺手牵羊，深藏功名'],
    nopig: ['猪见了你都绕道走'],
    win: ['行云流水，一气呵成', '这一局能写进教科书', '十三张牌，张张漂亮'],
    pig: ['猪太想你了，拦不住'],
    lose: ['牌是烂牌，人是高手', '输了牌，没输手艺', '好运正在赶来的路上'],
  };
  // lead：比四家平均多几分（组队 = 两队之差），和结算页发猪币一个算法。0 分、可别人收了全红，猪币是倒扣的，不能说「一气呵成」；负分、可别人更惨，猪币是赚的，不说「输了牌」（2026-12-26 刁钻测试第二十二轮）
  function say(v, mine, seed, lead) {
    const hearts = mine.filter((c) => c >= 13 && c < 26).length, pig = mine.includes(10);
    const L = v >= 0 && lead >= 0 ? (hearts === 13 ? SAY.red : [].concat(mine.includes(35) ? SAY.sheep : [], pig ? [] : SAY.nopig, SAY.win)) : [].concat(pig ? SAY.pig : [], lead > 0 ? SAY.lose[0] : SAY.lose);
    return L[seed % L.length];
  }
  const scaleOf = (W, H) => Math.max(0.62, Math.min(1.35, H / 582, Math.max(W, 390) / 390));   // 整幅画放大几倍
  function joy(W, H, pig, sheep, words, party) {
    const k = scaleOf(W, H), cx = W / 2, U = (x) => (x - cx) / k;   // 离正中多远（按 390 宽那一版的尺子）
    const Y = [0.05, 0.215, 0.5, 0.845].map((v) => v * H);
    const top = [
      (x) => Y[0] + k * (17 * Math.sin(U(x) * 0.0125 + 0.7) + 5 * Math.sin(U(x) * 0.031)),
      (x) => Y[1] + k * (24 * Math.sin(U(x) * 0.0115 + 3.5) + 6 * Math.sin(U(x) * 0.027 + 1)),
      (x) => Y[2] + k * (-30 * Math.cos(U(x) * 0.0098) + 5 * Math.sin(U(x) * 0.021)),
      (x) => Y[3] + k * (13 * Math.sin(U(x) * 0.0118 + 2.2)),
    ];
    const FILL = ['#eef0dc', '#f4e6bf', '#d9e4c3', '#c3d5aa'], EDGE = ['#e0e4c8', '#ead6a2', '#c5d5a9', '#adc391'];
    const hill = (i) => { let d = ''; for (let x = -8; x <= W + 8; x += 8) d += (d ? 'L' : 'M') + x + ' ' + f(top[i](x)); return '<path d="' + d + 'V' + (H + 2) + 'H-8Z" fill="' + FILL[i] + '"/><path d="' + d + '" fill="none" stroke="' + EDGE[i] + '" stroke-width="' + f(2.4 * k) + '"/>'; };
    // 路：每一层各画一段，从这层坡顶出来、被前一层的坡顶盖住；越近越宽
    const road = (i, x0, w0, x1, w1, bend) => { const a = cx + x0 * k, b = cx + x1 * k, y0 = top[i](a) - 0.5, y1 = Math.min(H, (top[i + 1] ? top[i + 1](b) : H) + 26 * k), m = (y0 + y1) / 2, q = bend * k;
      return '<path d="M' + [a - w0 * k, y0].map(f).join(' ') + 'C' + [a - w0 * k + q, m, b - w1 * k - q, m, b - w1 * k, y1].map(f).join(' ') + 'H' + f(b + w1 * k) + 'C' + [b + w1 * k - q, m, a + w0 * k + q, m, a + w0 * k, y0].map(f).join(' ') + 'Z" fill="#fff8e6"/>'; };
    const tree = (i, x, t, z) => { const X = cx + x * k; if (X < -30 || X > W + 30) return ''; const y = top[i](X) + 4 * k; return '<g transform="translate(' + f(X) + ' ' + f(y) + ') scale(' + f(z * k * 100) / 100 + ')"><path d="M0 0v-26" stroke="#a98a66" stroke-width="5.500" stroke-linecap="round"/><path d="' + TREE[t][0] + '" transform="translate(0 -12)" fill="' + TREE[t][1] + '"/></g>'; };
    const grass = (i, x, dy) => { const X = cx + x * k; if (X < 0 || X > W) return ''; return '<path transform="translate(' + f(X) + ' ' + f(top[i](X) + dy * k) + ') scale(' + f(k * 10) / 10 + ')" d="M-8 0q-1-5-3-7M-3 0q0-7-2-10M2 0q1-6 4-9M7 0q2-4 5-5" fill="none" stroke="' + EDGE[i] + '" stroke-width="2.200" stroke-linecap="round"/>'; };
    const bloom = (i, x, dy, c) => { const X = cx + x * k; if (X < 0 || X > W) return ''; return '<g transform="translate(' + f(X) + ' ' + f(top[i](X) + dy * k) + ') scale(' + f(k * 10) / 10 + ')"><path d="M0 0v9" stroke="#8fab74" stroke-width="2"/><g fill="' + c + '"><circle cy="-3.600" r="3.200"/><circle cx="3.400" cy="-1.100" r="3.200"/><circle cx="2.100" cy="2.900" r="3.200"/><circle cx="-2.100" cy="2.900" r="3.200"/><circle cx="-3.400" cy="-1.100" r="3.200"/></g><circle r="2" fill="#e9bf5e"/></g>'; };
    // 横幅：两根杆子之间拉一条，中间微微往下坠
    const bw = Math.min(156, (W / 2 - 26) / k) * k, by = Y[2] - 104 * k, bh = 38 * k, sag = 15 * k, L = cx - bw, R = cx + bw, pole = (x) => '<path d="M' + f(x) + ' ' + f(by - 12 * k) + 'V' + f(top[2](x) + 6 * k) + '" stroke="#a98a66" stroke-width="' + f(5 * k) + '" stroke-linecap="round"/><circle cx="' + f(x) + '" cy="' + f(by - 15 * k) + '" r="' + f(5.5 * k) + '" fill="#dfae55"/>';
    const arc = (y) => f(cx) + ' ' + f(y + sag * 2);
    const banner = '<path d="M' + f(L) + ' ' + f(by) + 'Q' + arc(by) + ' ' + f(R) + ' ' + f(by) + 'V' + f(by + bh) + 'Q' + arc(by + bh) + ' ' + f(L) + ' ' + f(by + bh) + 'Z" fill="#b4392c"/><path d="M' + f(L) + ' ' + f(by + 4 * k) + 'Q' + arc(by + 4 * k) + ' ' + f(R) + ' ' + f(by + 4 * k) + 'M' + f(L) + ' ' + f(by + bh - 4 * k) + 'Q' + arc(by + bh - 4 * k) + ' ' + f(R) + ' ' + f(by + bh - 4 * k) + '" fill="none" stroke="#e9b9a4" stroke-width="' + f(1.2 * k) + '"/>' +
      '<path id="gzrvArc" d="M' + f(L) + ' ' + f(by + 27.500 * k) + 'Q' + arc(by + 27.500 * k) + ' ' + f(R) + ' ' + f(by + 27.500 * k) + '" fill="none"/><text font-size="' + f(23 * k) + '" fill="#fffdf8"><textPath href="#gzrvArc" startOffset="50%" text-anchor="middle">' + words + '</textPath></text>';
    const big = 138 * k, foot = Y[2] + 100 * k, who = (x, s, c, z, dy, sx) => '<ellipse class="sh ' + c + '" cx="' + f(cx + (x + sx) * k) + '" cy="' + f(foot + 3 * k) + '" rx="' + f(42 * k) + '" ry="' + f(6 * k) + '" fill="#b7c99a"/><g transform="translate(' + f(cx + x * k - big * z / 2) + ' ' + f(foot - big * z + dy * k) + ')"><g class="hop ' + c + '">' + s.replace('<svg ', '<svg width="' + f(big * z) + '" height="' + f(big * z) + '" ') + '</g></g>';
    // 飘下来的彩纸：四种花色
    const bits = !party ? '' : Array.from({ length: Math.round(W / 24) }, (_, i) => { const z = (n) => { const q = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return q - Math.floor(q); }, t = 'shdc'[i % 4], x = (i + z(1)) / Math.round(W / 24) * W, T = 6 + z(2) * 3.5; return '<g transform="translate(' + f(x) + ' 0)"><g class="bit" style="--h:' + f(H * 0.8) + 'px;--t:' + f(T) + 's;--d:-' + f(z(3) * T) + 's"><path d="' + TREE[t][0] + '" transform="scale(.2)" fill="' + TREE[t][1] + '"/></g></g>'; }).join('');
    return '<svg class="gzrv-joy' + (party ? ' is-party' : '') + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      tree(0, -128, 'c', 0.42) + tree(0, -96, 's', 0.36) + tree(0, 70, 'h', 0.36) + tree(0, 168, 'c', 0.44) + tree(0, 330, 's', 0.44) + tree(0, -320, 'd', 0.42) + tree(0, 470, 'c', 0.44) + tree(0, -480, 'h', 0.42) + hill(0) + road(0, 122, 3, 20, 8, -46) + grass(0, -60, 24) + grass(0, 150, 34) +
      tree(1, -168, 'd', 0.66) + tree(1, 150, 's', 0.7) + tree(1, 118, 'c', 0.56) + tree(1, 300, 'h', 0.7) + tree(1, -290, 's', 0.7) + tree(1, 440, 'd', 0.66) + tree(1, -430, 'c', 0.7) + hill(1) + road(1, 12, 9, -40, 20, 50) + grass(1, -120, 30) + grass(1, 96, 40) + bloom(1, 130, 24, '#fffdf8') + bloom(1, -150, 44, '#e69b8a') +
      tree(2, 260, 'c', 1) + tree(2, -270, 'h', 1) + tree(2, 420, 's', 1.05) + tree(2, -410, 'd', 1) + hill(2) + road(2, -30, 15, 34, 42, 96) + bits + pole(L) + pole(R) + banner + grass(2, -164, 40) + grass(2, 158, 56) + bloom(2, -140, 78, '#e69b8a') + bloom(2, 142, 26, '#fffdf8') + bloom(2, 172, 92, '#e69b8a') + bloom(2, -172, 24, '#fffdf8') +
      who(-72, pig, 'p', 1, 21, -10) + who(76, sheep, 'q', 1.14, 28, 0) + hill(3) + grass(3, -150, 18) + grass(3, 120, 14) + bloom(3, 164, 22, '#fffdf8') + bloom(3, -110, 12, '#fffdf8') + '</svg>';
  }
  /* 小猪和羊蹦跳（2026-12-25 用户：「运动规律有点假」。原来整张图匀匀地上下飘：离地、落地都不用力，腿和耳朵一动不动，两只一上一下像跷跷板）。
   * 现在是算出来的：蹲一下 → 蹬地 → 抛物线（两只同一个重力，所以羊跳得高、在空中也久）→ 落地压扁再弹起来；一串跳两三下，歇口气再来。
   * 脚着地时钉在地上，只有身子往下压；头、耳朵、尾巴、羊毛各是一根弹簧，被身子拽着慢半拍。每一帧直接写 transform 属性，不走 CSS 动画：影子和身子永远对得上。
   * Y = 身子离站姿多高（往上为正；负的 = 脚踩着地、身子往下压了多少） */
  const RIG = {
    // u = 画里一格合几像素（按 k = 1）；cx / bot / tall = 身子中线、肚皮、多高；neck / hip / rump = 头、腿、尾巴绕着哪儿转；hops = 每一串跳多高；dip = 蹲多深；ear = 耳朵有多软
    p: { u: 0.8625, cx: 62, bot: 108, tall: 66, neck: [92, 70], hip: 90, rump: [17, 70], hops: [[13, 21], [15, 14, 23]], rest: [0.7, 1.1], dip: 9, reach: 3, soft: 0.6, ear: 1, lean: 5, wait: 0.35 },
    q: { u: 2.114, cx: 29.5, bot: 53, tall: 30, neck: [43, 34], hip: 46.5, rump: [17, 37], hops: [[17, 25, 36], [21, 33]], rest: [0.5, 0.85], dip: 9.5, reach: 1.3, soft: 1, ear: 1.3, lean: 8, wait: 0.75 },
  };
  function rig(svg, id, k) {
    const C = RIG[id], root = svg.querySelector('.hop.' + id), sh = svg.querySelector('.sh.' + id), G = 1000 * k, u = C.u * k, art = root.querySelector('svg');
    const flat = art && art.querySelector('.p2-tail');   // 扁平小猪；剩下的就是羊
    if (!art || !flat === (id === 'p')) return null;   // 画没下来（或者下来的是旧小猪）：那只就站着
    // 每个会动的零件外面套一层自己的 <g>：里面原来的摇尾巴、眨眼照旧
    const wrap = (els) => { els = els.filter(Boolean); if (!els.length) return null; const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); els[0].before(g); g.append(...els); return g; };
    const kids = [...(flat ? art : art.querySelector('.gzp-tail').parentNode).children], is = (c) => (e) => e.classList.contains(c);
    const tailE = kids.find(is(flat ? 'p2-tail' : 'gzp-tail')), headE = flat ? kids[kids.length - 1] : kids.find(is('gzp-head'));
    const legE = flat ? kids.filter((e) => e.querySelector('.p2-la, .p2-lb') && e !== headE) : [...art.querySelectorAll('.gzp-la rect, .gzp-lb rect')];
    const at = (e) => (flat ? +/\(([\d.]+)/.exec(e.getAttribute('transform'))[1] : +e.getAttribute('x') + 2.5);
    const legs = legE.map((e, i) => ({ x: at(e), g: wrap([e]), far: flat ? i < 2 : i > 1 })), body = wrap(kids.filter((e) => e !== tailE && e !== headE && !legE.includes(e) && !e.matches('defs, .gzp-la, .gzp-lb')));
    // 耳朵：猪的画在 140 格的脸上（右边那只是镜像，转同一个角度就对称），羊的一左一右各转各的
    const ears = flat ? [...headE.querySelectorAll('path[d^="M22 54"], path[d^="M24.500 48"]')].map((e) => [wrap([e]), -1, '31 44'])
      : [[wrap([headE.querySelector('ellipse')]), -1, '43 25'], [wrap([headE.querySelector('.gzp-ear')]), 1, '51 24.500']];
    const tail = wrap([tailE]), head = wrap([headE]);
    const X0 = +sh.getAttribute('cx'), RX = +sh.getAttribute('rx'), RY = +sh.getAttribute('ry');
    // 一根弹簧：hz = 多快，z = 多快停下来，gain = 被身子拽得多厉害
    const spring = (hz, z, gain) => { const w = 2 * Math.PI * hz; let x = 0, v = 0; return (dt, a) => { v += (gain * a / k - w * w * x - 2 * z * w * v) * dt; x += v * dt; return x; }; };
    const S = { head: spring(4.4, 0.34, 0.95), ear: spring(3.4, 0.24, 2.6 * C.ear), tail: spring(3, 0.26, 3), wool: spring(4.8, 0.24, 0.0125 * C.soft) };
    const lim = (x, m) => m * Math.tanh(x / m);   // 弹簧再使劲也不超过 m
    let Q = [], n = 0, sp = 0, x = 0, Y = 0, V = 0, T = 0, t = 0, fly = -1, dx = 0, o = { head: 0, ear: 0, tail: 0, wool: 0 }, lean = 0, leanV = 0;
    const push = (h) => Math.sqrt(2 * G * h * k);   // 跳 h 高，离地那一下要多快
    // 排一串：[时长, 这一刻身子在哪, 是不是在空中, 横着挪到哪]
    function plan() {
      const hs = C.hops[n % C.hops.length], A = C.dip * k, E = (q) => q * q * (3 - 2 * q), y0 = Y;
      if (!n) Q.push([C.wait, () => 0]);
      Q.push([0.24, (t) => y0 + (-A - y0) * E(t / 0.24)]);                                        // 蹲
      hs.forEach((h, i) => {
        const v = push(h), a = A * (i ? 0.85 + 0.15 * h / hs[i - 1] : 1), to = [4, -3, 2, -4, 0][sp++ % 5] * k;
        Q.push([Math.PI / 2 * a / v, (t) => -a * Math.cos(v / a * t)]);                           // 蹬
        Q.push([2 * v / G, (t) => v * t - G * t * t / 2, 1, to]);                                 // 飞
        const nx = hs[i + 1], b = nx ? A * (0.85 + 0.15 * nx / h) : 0;
        if (nx) Q.push([Math.PI / 2 * b / v, (t) => -b * Math.sin(v / b * t)]);                   // 落地接着跳
        else { const w = v / (A * 1.5), r = C.rest[n % C.rest.length]; Q.push([0.5 + r, (t) => -A * 1.5 * Math.exp(-t / 0.15) * Math.sin(w * t)]); }   // 最后一下：晃两晃停住
      });
      n++;
    }
    function step(dt) {
      T += dt; t += dt;
      for (;;) { if (!Q.length) plan(); if (t < Q[0][0]) break; const q = Q.shift(); t -= q[0]; if (q[2]) x = q[3]; }
      const q = Q[0], y = q[1](t), v = (y - Y) / dt, a = Math.max(-4e3 * k, Math.min(5e3 * k, (v - V) / dt)); Y = y; V = v;
      fly = q[2] ? t / q[0] : -1; dx = q[2] ? x + (q[3] - x) * fly : x;
      // 起跳抬头、下落低头
      const want = fly < 0 ? 0 : -C.lean * V / (260 * k); leanV += ((want - lean) * 330 - leanV * 24) * dt; lean += leanV * dt;
      o = { head: S.head(dt, a), ear: S.ear(dt, a), tail: S.tail(dt, a), wool: S.wool(dt, a) };
    }
    const put = (g, t) => g && g.setAttribute('transform', t), rot = (a, p) => 'rotate(' + a.toFixed(2) + ' ' + p + ')';
    function draw() {
      const up = fly >= 0, h = up ? Y : 0, c = up ? 0 : -Y / u, air = up ? Math.sin(Math.PI * fly) : 0;   // h = 离地多高（像素），c = 踩着地压下去几格
      const br = Math.sin(T * 5.2), sy = 1 - 0.65 * c / C.tall + (up ? 0.05 * Math.abs(V) / (240 * k) : 0) - lim(o.wool, 0.09) + 0.007 * br, sx = 1 + (1 - sy) * 0.62;
      const mid = C.cx + ' ' + (C.bot - C.tall / 2), R = rot(lean, mid) + ' ', drop = 0.35 * c, top = (y) => C.bot + drop + (y - C.bot) * sy - y;   // 原来在 y 的地方跟着压到哪
      put(root, 'translate(' + dx.toFixed(2) + ' ' + (-h).toFixed(2) + ')');
      put(body, R + 'translate(' + (C.cx * (1 - sx)).toFixed(3) + ' ' + (C.bot + drop - C.bot * sy).toFixed(3) + ') scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ')');
      const hd = lim(o.head, 9), hx = (C.neck[0] - C.cx) * (sx - 1);
      put(head, R + 'translate(' + hx.toFixed(3) + ' ' + (top(C.neck[1]) + hd * k / u - 0.25 * br * k / u).toFixed(3) + ') ' + rot(hd * 0.9 - lean * 0.45 + 1.4 * Math.sin(T * 1.9), C.neck.join(' ')));
      const ea = lim(o.ear, 24), ta = lim(o.tail, 30);
      ears.forEach(([g, d, p]) => put(g, rot(ea * d, p)));
      put(tail, R + 'translate(' + ((C.rump[0] - C.cx) * (sx - 1)).toFixed(3) + ' ' + top(C.rump[1]).toFixed(3) + ') ' + rot(-ta, C.rump.join(' ')));
      // 腿：蹬出去时后腿往后甩、前腿往前收，落地前伸直去够地；远的那两条慢一点点
      const RL = rot(lean * Math.min(1, h / (7 * k)), mid) + ' ';
      legs.forEach((l) => {
        const F = !up ? 0 : l.far ? fly * fly * 0.25 + fly * 0.75 : fly, w = Math.sin(Math.PI * F), hind = l.x < C.cx, r = !up ? 0 : hind ? 36 * w * Math.cos(Math.PI * F * 0.85) : -25 * w * (1 - 0.35 * F);
        put(l.g, RL + 'translate(0 ' + (C.reach * air).toFixed(3) + ') ' + rot(r, l.x + ' ' + C.hip));
      });
      const z = up ? 1 / (1 + 0.016 * h / k) : 1 + 0.006 * Math.max(0, c * C.u);
      sh.setAttribute('cx', (X0 + dx).toFixed(2)); sh.setAttribute('rx', (RX * z).toFixed(2)); sh.setAttribute('ry', (RY * z).toFixed(2)); sh.setAttribute('opacity', (1 - 0.012 * h / k).toFixed(3));
    }
    return { step, draw };
  }
  function frolic(svg, k) {
    const L = ['p', 'q'].map((id) => rig(svg, id, k)).filter(Boolean); let last = 0;
    const run = (now) => {
      if (!svg.isConnected) return;   // 换页 / 关掉就停
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0, m = Math.ceil(dt * 240 - 0.01); last = now;   // 每帧切成几小步算，正好走满这一帧的时间，快慢才匀
      for (let i = 0; i < m; i++) L.forEach((r) => r.step(dt / m));
      L.forEach((r) => r.draw()); requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  let page = null, cur = null;

  /* 组队（m.team）：山脊 = 我们队领先几分，小图 = 我们两个吃到的，判断也按两队的差（gongzhu-review-ai.js） */
  /* o = { rv: 这一局的记录（gongzhu.js revOf）, roundNo, faces: [四家头像 html], names, next: { label, go }, closed: 关掉时叫一声, B: { card(c, 叠着), R } } */
  function open(o) {
    close();
    const { R, card } = o.B, m = o.rv, team = !!m.team, ex = m.exposed.map((e) => e[0]);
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
      if (d) {
        t.win = d.winner;
        if (d.winner === 0 || (team && d.winner === 2)) t.ate = t.plays.map((p) => p[1]);
        const got = (s) => R.scoreCaptured(r.captured[s], R.scoreCtx(r)).total;
        t.pts = team ? got(0) + got(2) - got(1) - got(3) : got(0);
      }
    });
    const pts = [0].concat(T.map((t) => t.pts)), lo = Math.min(...pts), hi = Math.max(...pts), mid = (lo + hi) / 2, span = Math.max(hi - lo, 60);
    const marks = [[0, '0']].concat([lo, hi].filter((v) => Math.abs(v) > span * 0.3).map((v) => [v, sg(v)]));   // 山脊的高低是几分：0 和到过的最低 / 最高

    // 明牌：山脊的起点（S.at = -1）。没开明牌、手里没有能明的、不是我自己点的，就没有这一步
    const own = R.EXPOSABLE.filter((c) => T[0].hand.includes(c)), had = own.filter((c) => m.exposed.some((e) => e[0] === c));
    const X = m.rules.expose && m.exMe && own.length > 0, FIRST = X ? -1 : 0;

    page = document.createElement('section');
    const me = page;
    page.className = 'gzmp is-b is-pol gzrv is-go' + (ex.includes(R.HEART_ACE) ? ' is-hx2' : '');   // 这一局明了 ♥A：红桃都垫淡红底，和牌桌上一样（见 gongzhu.css「明牌牌面」）
    page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', '复盘');
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>第 ' + o.roundNo + ' 局复盘</h2>' + (o.fb ? '<button type="button" class="gzrv-fb" data-fb>' + root.GZIC.svg('fb') + '反馈</button>' : '') + '</div><div class="gzmp-body">' +
      root.GongzhuRidge.scene('rv', '', 'tabindex="0" role="slider" aria-label="第几轮" aria-valuemin="' + (X ? 0 : 1) + '" aria-valuemax="13"') +
      '<div class="gzrv-st"></div><div class="gzrv-hd"></div><div class="gzrv-ft"><button type="button" class="gz-btn gz-btn-primary" data-go disabled><i></i><i></i><i></i></button></div></div>';
    document.body.appendChild(page);
    const $ = (s) => me.querySelector(s), rd = $('.rd'), go = $('[data-go]');
    cur = { at: 0, far: -1, hits: [], done: false, seen: new Set(), closed: o.closed, from: document.activeElement };
    const S = cur;
    me.tabIndex = -1; me.style.outline = 'none'; me.focus({ preventScroll: true });   // 键盘的焦点跟着过来，别留在盖住的结算页上；收起时还回去

    const cd = (c, cls, stack) => card(c, 'gzrv-c ' + (cls || '') + (ex.includes(c) ? ' is-exposed' : ''), stack);
    /* ── 山脊 ── */
    let geo = null, way = null;
    const RED = '#b4392c';
    function ridge() {
      geo = root.GongzhuRidge.draw(rd, {
        // 第一个点尽量靠左（2026-12-26 用户：「感觉比较后面才开始出现，可以在更靠近左边就直接出现」）：只让开左边那个「0」；没有明牌那个点的，开头那段线只留半步
        pts: pts.map((v, i) => [X ? i / 13 : i ? (i - 0.5) / 12.5 : 0, v]), from: X ? 22 : 14, lo: mid - span / 2, hi: mid + span / 2, lines: marks, xt: [], foot: 34,
        dot: (i) => (!i && !X ? '' : S.hits.some((h) => h.t === i - 1) ? RED : '#d9c8ab'), who: '<i>' + o.faces[0] + '</i><em class="gzrv-tag"></em>', layer: true,
      });
      if (!geo) return;
      way = [0];
      for (let x = 0; x <= geo.P[13][0] + 1; x++) way.push(way[x] + Math.hypot(1, geo.y(x + 1) - geo.y(x)));
      if (!rd.querySelector('.gzrv-eat')) rd.lastChild.insertAdjacentHTML('beforebegin', T.map((t, i) => { const p = ate(t); return p ? '<span class="gzrv-eat' + (p === HEART ? ' is-h' : '') + (seen(i) ? ' is-on' : '') + '" data-t="' + i + '" style="left:' + f(geo.P[i + 1][0]) + 'px;top:' + f(geo.P[i + 1][1]) + 'px">' + p + '</span>' : ''; }).join(''));
      stand();
    }
    // 那一轮我吃到了什么（一轮里有好几样就放最要紧的）
    const A = root.GZ_ART || {};
    const ate = (t) => { const c = t.ate || []; return c.includes(10) ? (root.GZ_PIG ? '<svg viewBox="0 0 140 128" aria-hidden="true">' + root.GZ_PIG() + '</svg>' : '') : c.includes(35) ? A.sheep || '' : c.includes(47) ? A.dbl || '' : c.some((x) => R.suitOf(x) === 1) ? HEART : ''; };
    const ICON = { red: HEART, pig: root.GZ_PIG ? '<svg viewBox="0 0 140 128" aria-hidden="true">' + root.GZ_PIG() + '</svg>' : '', sheep: A.sheep || '', dbl: A.dbl || '' };
    const seen = (i) => S.done || i <= S.far;
    /* 头像去哪都沿着山脊走（2026-12-26 用户：「快速滑动的时候不会沿着曲线走，只有比较慢的时候才会」）：原来是两点之间拉直线的过渡，慢慢滑一次只挪一格看不出，
     * 滑快了一次跨好几格就抄了近路。现在照线的长短走，陡坡上也一步步下来；半路换了目的地就从当下的位置接着走 */
    let cx = null, tx = 0, mv = 0, ml = 0;   // 这会儿的横向位置（null = 还没站过）/ 要去的 / 正在走的那一帧 / 上一帧的时刻
    let gliding = false;   // 刚打开从头走的那一趟：位置由 tick 一帧一帧地给
    const place = (x, rest) => { cx = x; const y = geo.y(x); if (rest) geo.at(Math.round(x), Math.round(y)); else geo.at(x, y); };   // 停下来的时候对齐整像素，旁边的字才清楚
    // 从横向 a 沿着线往 b 走 go 像素，走到哪了（一像素一像素地加）
    function along(a, b, go) {
      const d = Math.sign(b - a);
      for (let x = a, y = geo.y(a); ;) {
        const n = Math.abs(b - x) > 1 ? x + d : b, ny = geo.y(n), w = Math.hypot(n - x, ny - y);
        if (w >= go && w) return x + (n - x) * go / w;
        if (n === b) return b;
        go -= w; x = n; y = ny;
      }
    }
    const len = (a, b) => Math.abs(sum(a) - sum(b)), sum = (x) => { const i = Math.floor(x); return way[i] + (way[i + 1] - way[i]) * (x - i); };   // 线上两处之间有多长：画好时一像素一像素量过一遍，这里查表
    function walkTo(x) {
      tx = x;
      if (cx == null || still()) place(x, true); else { place(cx); if (!mv) { ml = performance.now(); mv = requestAnimationFrame(walk); } }
    }
    function walk(now) {
      mv = 0;
      if (page !== me || !geo || gliding) return;
      const dt = Math.max(0, Math.min(50, now - ml)), left = len(cx, tx);
      ml = now;
      if (left < 0.5) { place(tx, true); return; }
      place(along(cx, tx, Math.min(left * (1 - Math.exp(-dt / 45)), dt * 2.4)));   // 快到了慢下来；最快一毫秒 2.4 像素，再快就看不出走的是哪条路了
      mv = requestAnimationFrame(walk);
    }
    // 头像站到这一轮，旁边写到这一轮为止本局几分；靠右边就写在左手边
    function stand() {
      const p = geo.P[S.at + 1], v = pts[S.at + 1], tag = rd.querySelector('.gzrv-tag');
      if (gliding && cx != null) place(cx); else walkTo(p[0]);
      S.far = Math.max(S.far, S.at);
      rd.querySelectorAll('.gzrv-eat').forEach((e) => e.classList.toggle('is-on', seen(+e.dataset.t)));
      tag.innerHTML = team ? (v ? (v > 0 ? '领先' : '落后') + ' <b class="gz-num ' + tone(v) + '">' + Math.abs(v) + '</b>' : '打平') : '本局 <b class="gz-num ' + tone(v) + '">' + sg(v) + '</b>';
      // 平时写在右手边；右边放不下、或者右边正好有一道坡会从字底下穿过去，就写左手边
      const w = tag.offsetWidth + 6, half = rd.querySelector('.who').offsetWidth / 2, mid = p[1] - half * 2;
      const hit = (a, b) => { for (let x = a; x <= b; x += 4) { const i = geo.P.findIndex((q) => q[0] >= x); if (i > 0) { const [m, n] = [geo.P[i - 1], geo.P[i]], y = m[1] + (n[1] - m[1]) * (x - m[0]) / (n[0] - m[0]); if (Math.abs(y - mid) < 18) return true; } } return false; };
      const l = p[0] - half - w, r = p[0] + half, W = rd.clientWidth;
      const left = tag.classList.toggle('is-l', r + w > W - 8 || (l > 8 && hit(r, r + w) && !hit(l, l + w)));
      // 站在最左边时正好挡着左边的刻度：那个刻度先收起来，走开再出现
      const x1 = left ? l : p[0] - half, x2 = left ? r : r + w;
      rd.querySelectorAll('.yl').forEach((e) => { const x = +e.getAttribute('x'), y = +e.getAttribute('y') - 4; e.classList.toggle('is-off', Math.abs(y - mid) < half + 9 && x < x2 + 3 && x + e.getComputedTextLength() > x1 - 3); });
    }
    /* ── 一轮 ── */
    const hitAt = (t) => S.hits.find((h) => h.t === t);
    const NOTE = { pig: 10, sheep: 35, dbl: 47 }, WHAT = { pig: '吃到的概率', sheep: '吃到的概率', dbl: '吃到的概率', all: '全红的概率', red: '红桃平均' }, OURS = team ? '我方' : '';
    const whyHtml = (w, k) => (!w ? '' : '<span class="gzrv-w">' + (w.k === 'red' ? '<b class="gz-num ' + tone(Math.round(w[k])) + '">' + sg(Math.round(w[k])) + '</b>'
      : (NOTE[w.k] ? cd(NOTE[w.k], 'is-s') : '') + '<b class="gz-num">' + Math.round(w[k] * 100) + '%</b>') + '</span>');
    /* 换张牌，红桃 / 猪 / 羊 / 变压器各变了几分，全写出来，加起来正好是总数（2026-12-29 用户：「把所有的分，比如吃到了红桃、羊、猪、加倍器的变化情况都给列出来」「只写出来一个会有点奇怪」「不那么丑、视觉上不那么占空间」） */
    const PV = (/[?&]gzby=(\w)/.exec(location.search) || [])[1] || 'a';
    function rows(h) {
      const r5 = (n) => Math.round(n / 5) * 5 || 0, L = Object.keys(ICON).map((k) => ({ k, a: r5(h.items[k][0]), d: r5(h.items[k][1] - h.items[k][0]) }));
      L.slice().sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0].d += round(h.gain) - L.reduce((q, x) => q + x.d, 0);   // 凑整差的几分并到变得最多的那样
      L.forEach((x) => { x.b = x.a + x.d; });
      return L;
    }
    const num = (n) => '<b class="gz-num ' + tone(n) + '">' + sg(n) + '</b>', ic = (k, c) => '<i class="' + (k === 'red' ? 'is-h' : '') + (c || '') + '">' + ICON[k] + '</i>';
    function byHtml(h) {
      const L = rows(h), off = (x) => (x.d ? '' : ' is-off');
      if (PV === 'a') return L.map((x) => '<span class="gzrv-l' + off(x) + '">' + num(x.a) + ic(x.k) + num(x.b) + '</span>').join('');
      if (PV === 'c') return L.map((x) => '<span class="gzrv-t' + off(x) + '">' + ic(x.k) + num(x.d) + '<small>' + sg(x.a) + '<s></s>' + sg(x.b) + '</small></span>').join('');
      const V = L.flatMap((x) => [x.a, x.b, 0]), lo = Math.min(...V), hi = Math.max(...V), at = (v) => ((v - lo) / (hi - lo || 1) * 100).toFixed(1);
      return '<u style="left:calc(15px + (100% - 78px) * ' + at(0) / 100 + ')"></u>' + L.map((x) => '<span class="gzrv-k' + off(x) + '"><em>' + (x.d ? '<s class="' + tone(x.d) + '" style="left:' + at(Math.min(x.a, x.b)) + '%;right:' + (100 - at(Math.max(x.a, x.b))) + '%"></s><span style="left:' + at(x.a) + '%">' + ic(x.k, ' is-was') + '</span>' : '') + '<span style="left:' + at(x.b) + '%">' + ic(x.k) + '</span></em>' + num(x.d) + '</span>').join('');
    }
    function show(t, slow) {
      S.at = t; me.classList.remove('is-joy');
      me.classList.toggle('is-hx2', (t < 0 ? had : ex).includes(R.HEART_ACE));   // 定明牌的时候还不知道别家会不会明 ♥A
      if (t < 0) { showEx(slow); return; }
      // 头像从头走过去的时候只看四家的牌（牌一样大、不动地方），走完停下来才摆对比
      const x = T[t], h = S.done || S.user ? hitAt(t) : null, anim = !!h && slow && !still();
      rd.setAttribute('aria-valuenow', t + 1);
      if (geo) stand();
      // 放的顺序：我之前出的先摆着 → 我那张 → 后面几家一张张落 → 更好的那张
      const dl = (i) => (anim && i > x.me ? 'animation-delay:' + (420 + (i - x.me) * 190) + 'ms' : ''), end = 420 + (4 - x.me) * 190 + 160;
      // 四家（连我自己）按出牌先后从左到右排成一排，头一家写「先出」（2026-12-25 用户选的：原来另外三家照牌桌左 / 上 / 右摆在我上面，我先出的那一轮看着像是他们先出、我在跟）；
      // 可惜的那一轮底下再摆「你出的 → 更好的」，没可惜的就这一排，牌放大
      const slot = ([s, c], i) => '<div class="gzrv-o' + (s ? '' : ' is-me') + '"><span class="gzrv-who"><i>' + o.faces[s] + '</i><b>' + (s ? esc(o.names[s]) : '你') + '</b></span><span class="gzrv-p' + (anim && i > x.me ? ' in' : '') + (x.win === s ? ' win' : '') + '" style="' + dl(i) + '">' + cd(c) + '</span><small>' + (i ? '' : '先出') + '</small></div>';
      const mine = x.plays[x.me][1], de = (ms) => (anim ? ' style="animation-delay:' + ms + 'ms"' : '');
      $('.gzrv-st').className = 'gzrv-st is-row' + (h ? ' is-hit' : '') + (anim ? ' is-anim' : '');
      $('.gzrv-st').innerHTML = '<h3>第 ' + (t + 1) + ' 轮</h3><div class="gzrv-r">' + x.plays.map(slot).join('<span class="gzrv-ar"></span>') + '</div>' +
        (h ? '<div class="gzrv-m' + (h.items ? ' is-' + PV : '') + '"><div class="gzrv-o"' + de(end) + '><span class="gzrv-lb">' + (x.me ? '你出的' : '你先出的') + '</span><span class="gzrv-p' + (x.win === 0 ? ' win' : '') + '">' + cd(mine) + '</span>' + (h.items ? '' : whyHtml(h.why, 'a')) + '</div>' +
          '<div class="gzrv-to"' + de(end) + '><small>平均</small><b class="gz-num pos">+' + round(h.gain) + '<i>分</i></b>' + (h.items && PV !== 'c' ? '<div class="gzrv-by">' + byHtml(h) + '</div>' : TO) + (h.why && !h.items ? '<small class="wt">' + OURS + WHAT[h.why.k] + '</small>' : '') + '</div>' +
          '<div class="gzrv-o is-good"' + de(end + 120) + '><span class="gzrv-lb">更好的</span><span class="gzrv-p">' + cd(h.best) + '</span>' + (h.items ? '' : whyHtml(h.why, 'b')) + '</div></div>' + (h.items && PV === 'c' ? '<div class="gzrv-ts"' + de(end + 240) + '>' + byHtml(h) + '</div>' : '') : '');
      hand(x.hand, [mine], h ? [h.best] : []);
      foot();
    }
    // 说明那一行：一句短话，说到牌就摆那张牌、不写字（用户 2026-12-25）。变压器是赚是亏看当时的分，所以前面带上正分 / 负分
    const pct = (p) => '<b class="gz-num">' + Math.min(95, Math.max(5, Math.round(p * 20) * 5)) + '%</b>';
    const eatHtml = (e) => '<span>' + (e.s ? (e.s > 0 ? '正' : '负') + '分' : '') + OURS + '吃到</span>' + card(e.c, 'gzrv-c is-s' + (had.includes(e.c) ? ' is-exposed' : ''), false) + '<span>的概率</span>' + pct(e.p);
    /* ── 明牌那一步 ── 没说的：摆我手里能明的几张，各写明 / 不明；说了的：左右两边只摆该换的那几张 */
    function showEx(slow) {
      const h = hitAt(-1), anim = !!h && slow && !still(), L = h ? own.filter((c) => h.best.includes(c) !== had.includes(c)) : own;
      rd.setAttribute('aria-valuenow', 0);
      if (geo) stand();
      const pile = (on) => '<span class="gzrv-xs" style="--n:' + L.length + '">' + L.map((c) => '<span class="gzrv-xc' + (on.includes(c) ? ' is-on' : '') + '">' + card(c, 'gzrv-c' + (on.includes(c) ? ' is-exposed' : ''), false) + '<b>' + (on.includes(c) ? '明' : '不明') + '</b></span>').join('') + '</span>';
      const w = (k, html) => '<div class="' + k + '">' + html + '</div>', de = (ms) => (anim ? ' style="animation-delay:' + ms + 'ms"' : '');
      $('.gzrv-st').className = 'gzrv-st is-ex' + (h ? ' is-hit' : '') + (anim ? ' is-anim' : '');
      $('.gzrv-st').innerHTML = '<h3>明牌</h3><div class="gzrv-xg"><div class="gzrv-m"><div class="gzrv-o"><span class="gzrv-lb">你的选择</span>' + pile(had) + '</div>' +
        (h ? '<div class="gzrv-to"' + de(620) + '><small>' + (team ? '平均' : '平均比别家') + '</small><b class="gz-num pos">+' + round(h.gain) + '<i>分</i></b>' + TO + '</div>' +
          '<div class="gzrv-o is-good"' + de(760) + '><span class="gzrv-lb">更好的</span>' + pile(h.best) + '</div>' : '') + '</div>' +
        (h && (h.eat || h.all) ? '<div class="gzrv-w gzrv-xe"' + de(1000) + '>' + (h.eat ? eatHtml(h.eat) : '<span>' + OURS + '全红的概率</span>' + pct(h.all)) + '</div>' : '') + '</div>';
      hand(T[0].hand, h ? L : [], []);
      foot();
    }
    const round = (n) => (n >= 100 ? Math.round(n / 10) * 10 : Math.max(5, Math.round(n / 5) * 5));
    // 当时的手牌：排法和牌桌上一样（右边压左边、花色之间空一点）。
    // 摆过的牌留着接着用、宽度量一次记着（页面变大小再量）：以前每走一轮十三张整排重画、当场重排一遍，慢手机上头像每一轮都顿一下（2026-12-27 刁钻测试第四十三轮）
    let handW = 0, handU = 0;
    const laid = new Map();
    function hand(cards, sel, tip) {
      const box = $('.gzrv-hd');
      if (!handW) { handW = box.clientWidth; handU = Math.min(58, Math.max(38, Math.min(handW / 6.9, innerHeight * 0.074))); }   // 问 innerHeight 也会让浏览器当场重排
      const W = handW, u = handU, n = cards.length;
      const cut = cards.map((c, i) => (i && R.suitOf(c) !== R.suitOf(cards[i - 1]) ? 1 : 0)), gw = u * 0.22, gaps = cut.reduce((a, b) => a + b, 0) * gw;
      const step = n > 1 ? Math.min(u * 0.62, (W - u - gaps) / (n - 1)) : 0;
      let px = Math.max(0, (W - (u + step * (n - 1) + gaps)) / 2);
      box.style.setProperty('--hu', f(u) + 'px');
      laid.forEach((e, c) => { if (!cards.includes(c)) e.remove(); });
      cards.forEach((c, i) => {
        px += (i ? step : 0) + cut[i] * gw;
        let e = laid.get(c);
        if (!e) { laid.set(c, e = document.createElement('span')); e.innerHTML = cd(c, '', true); }
        e.className = 'gzrv-h' + (sel.includes(c) ? ' is-sel' : '') + (tip.includes(c) ? ' is-tip' : '');
        e.style.left = f(px) + 'px'; e.style.zIndex = i + 1;
        if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
      });
    }
    /* ── 底下那颗键 ── */
    const rest = () => S.hits.filter((h) => !S.seen.has(h.t));
    function foot() {
      if (!S.done) return;
      const n = rest().filter((h) => h.t !== S.at).length;
      go.disabled = false;
      go.textContent = n ? '下一处' : o.next.label;
    }
    let calm = 0;   // 「下一处」和「下一局」是同一颗键：刚翻完一处的 0.6 秒内再点不算，连着点就一直不算，免得最后一处没看到就进了下一局（2026-12-26）
    go.addEventListener('click', () => {
      const n = rest().filter((h) => h.t !== S.at), now = performance.now();
      if (n.length) { const h = n.find((q) => q.t > S.at) || n[0]; S.seen.add(h.t); show(h.t, true); calm = now + 600; return; }
      if (now < calm) { calm = now + 600; return; }
      const g = o.next.go; close(); g();
    });
    function good() {
      const s = root.GongzhuSocial || {};
      S.at = 12; if (geo) stand();
      $('.gzrv-st').className = 'gzrv-st is-good';
      me.classList.add('is-joy');
      $('.gzrv-hd').innerHTML = '';
      const st = $('.gzrv-st');
      const sc = R.roundScores(r), lead = team ? pts[13] : sc[0] * 4 - sc.reduce((a, x) => a + x, 0);
      const won = pts[13] >= 0 && lead >= 0, words = say(pts[13], [].concat(...T.map((t) => t.ate || [])), m.plays.reduce((a, p, i) => (a * 31 + p[1] * (i + 1)) % 99991, 7), lead);   // 一张都没打错还是输了：别敲锣打鼓，小猪和羊安静站着
      const pig2 = root.GongzhuPig && root.GongzhuPig.flat && root.GongzhuPig.flat.walk;   // 笑着的整只猪；没有就用互动面板那只
      const pig = pig2 ? '<svg viewBox="-2 -10 160 138" overflow="visible">' + pig2(won ? 'happy' : 'calm') + '</svg>' : s.PIG_B || '', sheep = (s.SHEEP_B || '').replace(/ filter="[^"]*"/g, '');   // 站在画里，不要贴纸那圈白边
      const lift = geo ? Math.max(0, rd.clientHeight - Math.max(...geo.P.map((p) => p[1])) - 44) : 0;   // 分一直是平的时候山脊在半腰，山坡往上接，别空一截
      const W = st.clientWidth, H = st.clientHeight + $('.gzrv-ft').offsetHeight + lift;
      st.innerHTML = joy(W, H, pig, sheep, words, won);
      st.firstChild.style.top = -lift + 'px';
      if (won && !reduce()) frolic(st.firstChild, scaleOf(W, H));
      st.setAttribute('aria-label', words);
      foot();
    }

    /* ── 走一遍、一边算 ──
     * 头像沿着山脊一个速度走到头，不等算完（2026-12-26 用户：「差不多前 1/3 的某一个点会卡一下」）：原来 0.11 秒迈一步、下一轮没算完就停住，正好停在最费时间的前几轮。
     * 后来按每一轮要算多久定步子，前八轮慢慢蹭、后五轮一下子窜过去，快慢差三四倍，还是觉得卡（12-27 用户：「希望先走一遍每一个点时能流畅一些」）。
     * 现在全程多长只看这台机器上次算了多久，沿着线的长短匀着走，陡坡上也不变快；走到了还没算完的照走，那一轮算出来再点红 */
    const got = [];   // 第几轮算完了：true = 没什么可说，不然是那一处
    let over = false, bad = false, i = FIRST - 1, next = FIRST, tm = 0, raf = 0;
    const w = S.w = worker(m, X, (x) => { if (x.done) { over = true; bad = !!x.bad; if (!bad) took = Math.max(800, Math.min(6000, performance.now() - born)); } else got[x.at] = x.hit || true; });
    if (!w) { over = bad = true; }
    /* 点红的规矩（2026-12-26 用户：「原先变红的点又恢复了」）：一个点红不红，只看它自己和前面几轮，按先后一轮一轮地定，红了就不再变回来。
     * 原来是算完了再挑差得最多的几处，先点红的就有落选变回去的。满了 MOST 处，后面有比已经说的都大的，照样说：别光说了几处小的，最亏的那一手没说（2026-12-27 刁钻测试第三十三轮） */
    function mark(to) {
      const n = S.hits.length;
      for (; next <= to && (got[next] || over); next++) {
        const h = got[next];
        if (h && h.best != null && (S.hits.length < MOST || S.hits.every((q) => h.gain > q.gain)) && S.hits.every((q) => String(q.best) !== String(h.best) || h.gain >= q.gain * TWICE)) S.hits.push(h);
      }
      if (S.hits.length === n) return;
      if (geo) S.hits.slice(n).forEach((h) => geo.dot(h.t + 1, RED));   // 只点红这一个点：整片山重画一遍的话，云会跳回起点、头像也要顿一下
      if (S.user && S.hits.slice(n).some((h) => h.t === S.at)) show(S.at);   // 正停在这一轮看牌，刚算出来有可惜的：把「更好的」摆上
    }
    const born = performance.now(), all = Math.max(FAST, Math.min(SLOW, took));   // 这一趟走多久
    let v = 0, last = 0;   // 每毫秒走几像素 / 上一帧的时刻
    function tick(now) {
      if (page !== me) return;
      if (S.user) { /* 自己在翻：头像听他的 */ } else if (still()) { gliding = false; while (i < 12 && (got[i + 1] || over)) i++; if (i >= FIRST && i !== S.at) show(i); }   // 不要动画的：算到哪就站到哪
      else if (i < 12) {
        gliding = true;
        const dt = last ? Math.min(40, now - last) : 0;   // 哪一帧来晚了，就晚到一点点，别一下子跳过去
        if (geo) {
          const end = geo.P[13][0], left = len(cx, end), to = len(geo.P[0][0], end) / all * Math.min(1, 0.25 + left / 80);   // 快到头了收一收
          v += (to - v) * Math.min(1, dt / 120);
          if (left < 0.5) place(end, true); else place(along(cx, end, v * dt));
        }
        let t = i;
        while (t < 12 && (!geo || cx >= geo.P[t + 2][0] - 0.01)) t++;
        if (t > i) { i = t; if (i !== S.at) show(i); }
        mark(i);
      }
      last = now;
      mark(S.user ? 12 : i);
      if (over && (i >= 12 || S.user)) { finish(); return; }
      step();
    }
    const step = () => { if (still()) tm = setTimeout(() => tick(performance.now()), 16); else raf = requestAnimationFrame(tick); };
    function finish() {
      gliding = false; S.done = true; me.classList.remove('is-go');
      if (bad && !S.hits.length && root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'net', title: '暂时无法复盘', note: '请稍后再试' });   // 断网、算不出来：说一声，别让人以为没有可惜的（2026-12-26 刁钻测试）；四家的牌照样能翻
      if (geo) stand();
      if (S.user) { show(S.at); return; }
      if (S.hits.length) { S.seen.add(S.hits[0].t); setTimeout(() => page === me && !S.user && show(S.hits[0].t, true), still() ? 0 : 260); } else if (!bad) good(); else show(FIRST);
    }
    /* ── 点 / 划山脊 ── */
    const pick = (e) => {
      if (!geo) return;
      const x = e.clientX - rd.getBoundingClientRect().left;
      let b = FIRST + 1; geo.P.forEach((p, k) => { if (k > FIRST && Math.abs(p[0] - x) < Math.abs(geo.P[b][0] - x)) b = k; });
      S.user = true; gliding = false;
      if (b - 1 === S.at && !$('.gzrv-st.is-good')) return;
      S.seen.add(b - 1); show(b - 1, e.type === 'pointerdown');
    };
    rd.addEventListener('pointerdown', (e) => { S.drag = true; try { rd.setPointerCapture(e.pointerId); } catch (_) { /* 无所谓 */ } pick(e); });
    rd.addEventListener('pointermove', (e) => { if (S.drag) pick(e); });
    ['pointerup', 'pointercancel'].forEach((k) => rd.addEventListener(k, () => { S.drag = false; }));
    S.key = (e) => {
      if (document.querySelector('.gz-notice:not([hidden]), .gzfb')) return;   // 上面盖着提示（如「暂时无法复盘」）：先收提示，别隔着它关复盘 / 进下一局（2026-12-26 刁钻测试第十四轮）
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      // 回车 / 空格 = 底下那颗大键（以前按了没反应；2026-12-26 刁钻测试第十一轮）。按住不放只算一下
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target.closest && e.target.closest('.gzrv button'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) go.click(); }
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, t = S.at + d;
      if (d && t >= FIRST && t < 13) { S.user = true; gliding = false; S.seen.add(t); show(t, true); }
    };
    document.addEventListener('keydown', S.key, true);
    $('[data-x]').addEventListener('click', close);
    if (o.fb) $('[data-fb]').addEventListener('click', () => { S.user = true; gliding = false; o.fb(S.at); });   // 机器人这一轮打得蠢：点出来发给我们（gongzhu-feedback.js）
    /* 页面大小变了就重排。光听 resize 不够（2026-12-26 用户：微信里不小心横屏一下再转回来，走势图和手牌还是横屏那么宽，伸到屏幕外面）：
     * 苹果手机转屏时 resize 报得早，这时量到的还是转之前的宽度，之后不再报。所以再盯着页面本身的大小，排好版真变了才重画 */
    let size = '';
    S.size = () => {
      const k = [me.clientWidth, me.clientHeight, rd.clientWidth, rd.clientHeight].join();
      if (page !== me || k === size) return;
      size = k; cx = null; handW = 0; ridge();
      if ($('.gzrv-st.is-good')) good(); else if (S.at < 0) showEx(); else { const x = T[S.at], h = hitAt(S.at); hand(x.hand, [x.plays[x.me][1]], h ? [h.best] : []); }
    };
    const ro = root.ResizeObserver ? new root.ResizeObserver(S.size) : null;
    if (ro) { ro.observe(me); ro.observe(rd); }
    const turn = () => { S.size(); if (!ro) [150, 500, 1000].forEach((ms) => setTimeout(S.size, ms)); };   // 太老的浏览器盯不了大小：过一会儿再量几次
    addEventListener('resize', turn);
    size = [me.clientWidth, me.clientHeight, rd.clientWidth, rd.clientHeight].join();
    ridge(); show(FIRST);
    if (geo) place(geo.P[0][0], true);
    gliding = !still();
    if (still()) { page.style.transition = 'none'; page.classList.add('is-on'); step(); } else {
      requestAnimationFrame(() => requestAnimationFrame(() => page === me && page.classList.add('is-on')));
      tm = setTimeout(step, 420);
    }
    // 盖在底下的牌桌、结算页里一直在动的（甩尾巴、眨眼）先停着：看不见，却每一帧都让整页重画；收起时接着动
    const under = [].concat(...[...document.querySelectorAll('#gzTable, #gzDialog')].map((e) => (e.getAnimations ? e.getAnimations({ subtree: true }) : []))).filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity);
    under.forEach((a) => a.pause());
    S.stop = () => { under.forEach((a) => a.play()); clearTimeout(tm); cancelAnimationFrame(raf); cancelAnimationFrame(mv); removeEventListener('resize', turn); if (ro) ro.disconnect(); };
  }
  /* 后台算：几个线程一轮一轮地领，谁算完谁领下一轮（原来是一开始就分死，常有一个早早闲着、另一个还剩一半）。on({ at, hit }) 一轮，on({ done, bad }) 完了 */
  function worker(m, ex, on) {
    if (typeof Worker === 'undefined') return null;
    try {
      const N = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 3) - 1)), ws = [];   // 分给几个后台线程（留一个核给画面）
      const todo = Array.from({ length: ex ? 14 : 13 }, (_, k) => (ex ? k - 1 : k));
      let left = todo.length;
      for (let k = 0; k < N; k++) ws.push(new Worker('/assets/js/games/gongzhu-review-ai.js?v=' + (root.GZ_BUILD || '1')));
      /* 网络半路僵住（没断、也不再来数据）：后台线程一直等着文件，页面就一直跳点。整整 WAIT 秒没一点进展就当算不出来（2026-12-26 刁钻测试第十六轮）。
       * 一秒一秒地数、不看钟：锁屏时两边都停着，回来不能算成等了很久。线程不掐：文件要是还在慢慢下，下完了下次就有 */
      const me = page;
      let n = 0, over = false;
      const end = (bad) => { over = true; clearInterval(t); on({ done: true, bad }); };
      const t = setInterval(() => { if (page !== me) clearInterval(t); else if (++n > WAIT) end(true); }, 1000);
      const job = new Map(ws.map((w) => [w, null]));   // 还干得了活的线程 → 手里是第几轮（null = 闲着）
      const deal = () => job.forEach((x, w) => { if (x != null || !todo.length) return; const t = todo.shift(); job.set(w, t); w.postMessage(w.on ? { t } : { m, t }); w.on = true; });
      ws.forEach((w) => {
        // 这个线程算不了：手里那一轮还回去给别人；一个都不剩才算「算不出来」
        const drop = () => { if (over || !job.has(w)) return; const x = job.get(w); if (x != null) todo.unshift(x); job.delete(w); if (job.size) deal(); else end(true); };
        w.onmessage = (e) => {
          if (over) return;
          n = 0;
          if (e.data.bad) { drop(); return; }
          job.set(w, null); on(e.data);
          if (--left) deal(); else end(false);
        };
        w.onerror = drop;
      });
      deal();
      return { terminate: () => ws.forEach((w) => w.terminate()) };
    } catch (_) { return null; }
  }
  function close() {
    if (!page) return;
    const p = page, s = cur; page = cur = null;
    if (s) { if (s.stop) s.stop(); if (s.w) s.w.terminate(); document.removeEventListener('keydown', s.key, true); }
    if (s && s.from && s.from.isConnected && p.contains(document.activeElement)) s.from.focus({ preventScroll: true });
    p.classList.remove('is-on');
    setTimeout(() => p.remove(), 340);
    if (s && s.closed) s.closed();
  }

  const css = document.createElement('style');
  css.textContent = `
.gzmp.gzrv { background: #f8ebe0; --gz-card: #fffdf8; --gz-paper: #fffdf8; --gz-ink: #1d1b18; --gz-red: #a8322a; --gz-black: #1f1c18; --gz-seal: #b4392c; --gz-seal-ink: #fffdf8; --gz-gold: #c9a96e; }
.gzrv .gzsh-mpb { display: none !important; }
.gzrv-fb { position: absolute; right: calc(env(safe-area-inset-right, 0px) + 12px); bottom: 8px; display: flex; align-items: center; gap: 4px; height: 40px; padding: 0 4px; border: 0; background: none; font: 700 14px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; color: #4a453d; cursor: pointer; } .gzrv-fb svg { width: 21px; height: 21px; }
.gzrv .gzmp-body { display: flex; flex-direction: column; padding: 0; overflow-x: hidden; background: linear-gradient(#f8ebe0 40%, #fffdf8 40%); }
.gzrv .gzmp-body > * { flex: none; box-sizing: border-box; width: 100%; }
.gzrv .gzdy.is-ridge { height: clamp(150px, 23vh, 214px); }
.gzrv .gzdy .hd { height: 20px; } .gzrv .gzdy .cl + .cl { display: none; }   /* 头像站在最高处时要有地方 */
.gzrv h3 { display: flex; align-items: center; gap: 16px; box-sizing: border-box; width: 100%; max-width: 620px; margin: 0; padding: 0 8px; font-size: 15px; font-weight: 700; line-height: 1.3; letter-spacing: .12em; color: #6a6358; white-space: nowrap; } .gzrv h3::before, .gzrv h3::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gzrv h3::before { margin-right: .12em; }
.gzrv .pos { color: #3f7350 !important; } .gzrv .neg { color: #b4392c !important; }
.gzrv .gzdy.is-ridge .rd .who { width: 38px; height: 52px; margin: -58px 0 0 -19px; transition: none; }   /* 和战绩页站在走势图上的那个头像一个样 */
.gzrv .yl { transition: opacity .16s; } .gzrv .yl.is-off { opacity: 0; }
.gzrv .who i { position: relative; z-index: 1; display: block; width: 38px; height: 38px; box-sizing: border-box; border-radius: 50%; overflow: hidden; border: 2.5px solid #fffdf8; box-shadow: 0 0 0 1.5px #1d1b18; background: #fffdf8; } .gzrv .who i svg { display: block; width: 100%; height: 100%; } .gzrv .who::after { content: ''; position: absolute; left: 50%; top: 37px; width: 3px; height: 14px; margin-left: -1.5px; border-radius: 2px; background: #1d1b18; }
/* 走着的时候不眨眼；四家那排的小头像、点底下的小图一直不眨（才二十来个像素，眨一下却要整页重画） */
.gzrv.is-go .who svg *, .gzrv-who svg *, .gzrv-eat svg * { animation: none !important; }
/* 头像旁边的「本局 −200」；点底下那一轮吃到的东西 */
.gzrv .who .gzrv-tag { position: absolute; left: calc(100% + 6px); top: 50%; margin-top: -20px; box-sizing: border-box; height: 26px; padding: 0 10px; border-radius: 13px; background: #fffdf8; box-shadow: 0 0 0 1px #e3d6c0; font: 400 13px/26px 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; white-space: nowrap; color: #6a6358; } .gzrv .gzrv-tag.is-l { left: auto; right: calc(100% + 6px); } .gzrv .gzrv-tag b { font-size: 16px; font-variant-numeric: lining-nums; }
.gzrv-eat { position: absolute; width: 24px; height: 22px; margin: 9px 0 0 -12px; opacity: 0; transform: scale(.3); transition: transform .28s cubic-bezier(.3, 1.6, .5, 1), opacity .16s; } .gzrv-eat.is-on { opacity: 1; transform: none; } .gzrv-eat svg { display: block; width: 100%; height: 100%; overflow: visible; } .gzrv-eat.is-h { width: 18px; margin: 9px 0 0 -9px; } .gzrv .rd .tf { display: none; }
.gzrv-st { flex: 1 0 auto !important; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 8px; padding: 0 12px 10px; background: #fffdf8; --c: clamp(38px, 6.9vh, 60px); --m: clamp(46px, 8.2vh, 72px); }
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
/* 红桃 / 猪 / 羊 / 变压器各变了几分 */
.gzrv-m:is(.is-a, .is-b) { align-items: center; width: 100%; max-width: 420px; } .gzrv-m:is(.is-a, .is-b) .gzrv-o { flex: none; width: 88px; }
.gzrv-m:is(.is-a, .is-b) .gzrv-to { flex: 1 1 0; width: auto; height: auto; margin: 0; gap: 0; } .gzrv-m:is(.is-a, .is-b) .gzrv-to > b { position: relative; } .gzrv-m:is(.is-a, .is-b) .gzrv-to > small { display: none; } .gzrv-m:is(.is-a, .is-b) .gzrv-to > b::before { content: '平均'; position: absolute; right: calc(100% + 6px); bottom: 4px; font: 400 13px/1 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; color: #8a7a68; }
.gzrv-by { position: relative; width: 100%; margin-top: 8px; } .gzrv-by .gz-num, .gzrv-ts .gz-num { font-size: 17px; line-height: 1; font-variant-numeric: lining-nums; }
.gzrv-by i, .gzrv-ts i { display: flex; align-items: center; justify-content: center; width: 22px; height: 20px; } .gzrv-by i svg, .gzrv-ts i svg { display: block; width: 100%; height: 100%; overflow: visible; animation: none; } .gzrv-by i.is-h svg, .gzrv-ts i.is-h svg { width: 17px; }
.gzrv-l { display: grid; grid-template-columns: 1fr 22px 1fr; align-items: center; column-gap: 10px; height: 26px; } .gzrv-l b:first-child { text-align: right; } .gzrv-l b:last-child { text-align: left; } .gzrv-l b:first-child { opacity: .7; } .is-off { opacity: .38; }
.gzrv-m.is-b .gzrv-by { padding: 0 8px 0 4px; box-sizing: border-box; } .gzrv-k { display: flex; align-items: center; gap: 12px; height: 26px; padding-left: 11px; } .gzrv-k em { position: relative; flex: 1; height: 100%; } .gzrv-k em > span { position: absolute; top: 3px; margin-left: -11px; } .gzrv-k b { flex: none; width: 43px; text-align: right; } .gzrv-k .is-was { opacity: .28; filter: grayscale(.6); }
.gzrv-k s { position: absolute; top: 11px; height: 4px; border-radius: 2px; background: #a9c6a4; } .gzrv-k s.neg { background: #e2aa9f; } .gzrv-by u { position: absolute; top: 0; bottom: 0; width: 0; border-left: 1.5px dashed #ddcfb8; }
.gzrv-ts { display: flex; justify-content: center; width: 100%; max-width: 420px; } .gzrv-t { flex: 1 1 0; display: grid; grid-template-columns: auto auto; justify-content: center; align-items: center; gap: 5px; } .gzrv-t + .gzrv-t { border-left: 1px solid #ece1cd; } .gzrv-t small { grid-column: 1 / -1; font-size: 12px; line-height: 14px; text-align: center; color: #8a7a68; font-variant-numeric: lining-nums; } .gzrv-t s { display: inline-block; width: 5px; height: 5px; margin: 0 6px 1px 3px; border: solid #c9a96e; border-width: 1.5px 1.5px 0 0; transform: rotate(45deg); }
@media (max-height: 720px) { .gzrv-l, .gzrv-k { height: 22px; } .gzrv-k em > span { top: 1px; } .gzrv-k s { top: 9px; } .gzrv-by { margin-top: 5px; } }
@media (max-height: 600px) { .gzrv-l, .gzrv-k { height: 18px; } .gzrv-by { margin-top: 3px; } .gzrv-by i, .gzrv-ts i { width: 18px; height: 16px; } .gzrv-by i.is-h svg, .gzrv-ts i.is-h svg { width: 14px; } .gzrv-by .gz-num, .gzrv-ts .gz-num { font-size: 15px; } .gzrv-k s { top: 7px; } }
@media (max-width: 350px) { .gzrv-m:is(.is-a, .is-b) .gzrv-o { width: 66px; } .gzrv-t small { font-size: 11px; } }
/* 一轮：四家按出牌先后排成一排，中间小箭头。--wh = 头像加名字多高（箭头要对着牌的正中） */
.gzrv-st.is-row { --wh: 46px; --rg: 6px; } .gzrv-r { display: flex; justify-content: center; width: 100%; max-width: 420px; } .gzrv-r .gzrv-o { flex: 1 1 0; gap: var(--rg); }
.gzrv-r .gzrv-who { flex-direction: column; justify-content: space-between; gap: 0; height: var(--wh); font-size: clamp(11px, 3.4vw, 13px); line-height: 1.3; } .gzrv-r .gzrv-who i { width: 26px; height: 26px; } .gzrv-r .is-me .gzrv-who b { color: #b4392c; }
.gzrv-ar { flex: none; box-sizing: border-box; width: 8px; height: 8px; margin: calc(var(--wh) + var(--rg) + var(--c) * .72 - 4px) -4px 0; border: solid #c9a96e; border-width: 2.2px 2.2px 0 0; border-radius: 1px; transform: translateX(-2px) rotate(45deg); }
.gzrv-st.is-row:not(.is-hit) { --c: min(clamp(46px, 10vh, 88px), 21vw); } .gzrv-st.is-row:not(.is-hit) .gzrv-r { margin: auto 0; }
/* 明牌那一步：没有另外三家的牌，两边的牌放大；有几张要换就并排摆几张 */
.gzrv-xg { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(10px, 3vh, 26px); flex: 1; width: 100%; }
.gzrv-st.is-ex { --w: 300px; } .gzrv-st.is-ex.is-hit { --w: min(132px, calc(50vw - 58px)); } .gzrv-st.is-ex .gzrv-m { margin: 0; } .gzrv-st.is-ex .gzrv-m .gzrv-o { width: var(--w); } .gzrv-st.is-ex .gzrv-to { width: 92px; height: calc(var(--m) * 1.25 * 1.44); }
.gzrv-xs { display: flex; justify-content: center; gap: 8px; --x: min(calc(var(--m) * 1.25), calc((var(--w) - (var(--n) - 1) * 8px) / var(--n))); } .gzrv-xc { display: flex; flex-direction: column; align-items: center; gap: 8px; } .gzrv-xc .gzrv-c.gz-card { --q: var(--x); }
.gzrv-xc b { font-size: 15px; line-height: 1.2; letter-spacing: .06em; color: #8a7a68; } .gzrv-xc.is-on b { color: #1d1b18; }
.gzrv.is-hx2 .gzrv-xc:not(.is-on) .gz-card.is-heart { background: #fffdf8; border-color: rgba(29, 27, 24, .28); }   /* 「不明」的 ♥A：白底 */
.gzrv-st.is-ex .is-good .gzrv-c { box-shadow: 0 0 0 2.5px #d6b25e, 0 0 14px 3px rgba(214, 178, 94, .55); } .gzrv-xe { height: 40px; font-size: 15px; color: #6a6358; } .gzrv-xe .gz-num { margin-left: 3px; color: #1d1b18; } .gzrv-xe .gzrv-c { --q: 27px; }
.gzrv-hd { position: relative; z-index: 0; height: calc(var(--hu, 54px) * 1.44 + var(--hu, 54px) * .3 + 6px); width: auto !important; margin: 0 max(10px, calc(50% - 300px)); background: #fffdf8; }
.gzrv-h { position: absolute; bottom: 4px; } .gzrv-h .gzrv-c { --q: var(--hu); } .gzrv-h.is-sel { transform: translateY(calc(var(--hu) * -.3)); }
.gzrv-h.is-tip .gzrv-c { box-shadow: 0 0 0 2.5px #d6b25e, 0 0 12px 3px rgba(214, 178, 94, .6), inset 0 0 14px 3px rgba(214, 178, 94, .5); }
.gzrv-ft { position: sticky; bottom: 0; z-index: 2; display: flex; justify-content: center; padding: 12px 20px calc(env(safe-area-inset-bottom, 0px) + 18px); background: #fffdf8; }   /* 屏幕再矮、字再大，「下一处」也总在底下看得到（2026-12-27 刁钻测试第三十四轮） */
.gzrv-ft .gz-btn { width: 100%; max-width: 340px; height: 50px; padding: 0; border-radius: 999px; font-size: 17px; } .gzrv-ft .gz-btn:active { transform: scale(.97); }
.gzrv-ft .gz-btn:disabled { display: flex; align-items: center; justify-content: center; gap: 7px; border: 0; background: #f1e9db; } .gzrv-ft .gz-btn:disabled i { width: 7px; height: 7px; border-radius: 50%; background: #b9ab93; animation: gzrvDot 1s ease-in-out infinite; } .gzrv-ft .gz-btn i:nth-child(2) { animation-delay: .15s; } .gzrv-ft .gz-btn i:nth-child(3) { animation-delay: .3s; }
@keyframes gzrvDot { 0%, 60%, 100% { transform: none; opacity: .5; } 30% { transform: translateY(-4px); opacity: 1; } }
/* 没有可惜的：整片山坡铺到页底，键浮在最近的那道坡上 */
.gzrv-st.is-good { display: block; position: relative; padding: 0; } .gzrv.is-joy .gzrv-hd { display: none; } .gzrv.is-joy .gzrv-ft { position: relative; z-index: 1; background: none; }
.gzrv-joy { position: absolute; left: 0; top: 0; display: block; overflow: visible; pointer-events: none; } .gzrv-joy text { font-family: 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; font-weight: 700; letter-spacing: .12em; }
.gzrv-joy .bit { animation: gzrvBit var(--t) linear var(--d) infinite; }
@keyframes gzrvBit { 0% { transform: translate(0, -14px) rotate(-30deg); opacity: 0; } 8% { opacity: .95; } 50% { transform: translate(16px, calc(var(--h) * .5)) rotate(60deg); } 88% { opacity: .95; } 100% { transform: translate(-6px, var(--h)) rotate(170deg); opacity: 0; } }
.gzrv-p.in { animation: gzrvIn .26s ease-out backwards; } .is-anim .gzrv-m .gzrv-o:first-child .gzrv-p { animation: gzrvUp .3s cubic-bezier(.3, .8, .4, 1) backwards; }
.is-anim :is(.gzrv-to, .is-good, .gzrv-xe) { animation: gzrvUp .34s cubic-bezier(.3, .8, .4, 1) backwards; } .is-anim .gzrv-o:first-child .gzrv-w { animation: gzrvIn .3s ease-out 1.2s backwards; }
.is-row.is-anim .gzrv-m .gzrv-o { animation: gzrvUp .34s cubic-bezier(.3, .8, .4, 1) backwards; } .is-row.is-anim .gzrv-m .gzrv-o:first-child :is(.gzrv-p, .gzrv-w) { animation: none; }
@keyframes gzrvIn { from { opacity: 0; transform: translateY(-16px); } } @keyframes gzrvUp { from { opacity: 0; transform: translateY(34px); } }
@media (min-width: 700px) { .gzrv-st.is-ex { --w: 420px; } .gzrv-st.is-ex.is-hit { --w: 190px; } .gzrv-st.is-ex .gzrv-to { width: 130px; } }
@media (min-width: 700px) and (min-height: 940px) { .gzrv-st { justify-content: flex-start; gap: 34px; --c: 76px; --m: 92px; } .gzrv h3, .gzrv-m { margin-bottom: auto; } .gzrv-m .gzrv-o { width: 130px; } .gzrv-m .gzrv-to b { font-size: 34px; } }
@media (max-height: 780px) { .gzrv-st.is-row.is-hit { --wh: 38px; --rg: 4px; --c: 6.2vh; gap: 4px; } .is-hit .gzrv-r .gzrv-who i { width: 21px; height: 21px; } }
@media (max-height: 720px) {
  .gzrv .gzdy.is-ridge { height: 120px; } .gzrv .gzdy .hd { height: 12px; } .gzrv .gzdy.is-ridge .rd .who { width: 32px; height: 43px; margin: -49px 0 0 -16px; } .gzrv .who i { width: 32px; height: 32px; } .gzrv .who::after { top: 31px; height: 12px; }
  .gzrv-st { gap: 3px; padding-bottom: 2px; --c: clamp(32px, 6.3vh, 46px); --m: clamp(38px, 7.4vh, 54px); } .gzrv h3 { font-size: 14px; } .gzrv-w, .gzrv-to .wt { height: 30px; line-height: 30px; } .gzrv-o { gap: 4px; } .gzrv-m .gzrv-o { gap: 4px; } .gzrv-to { margin-top: 22px; } .gzrv-to .wt { top: calc(100% + 4px); }
  .gzrv-st.is-row.is-hit { gap: 3px; }
  .gzrv-ft { padding: 8px 20px calc(env(safe-area-inset-bottom, 0px) + 12px); } .gzrv-ft .gz-btn { height: 46px; }
}
@media (max-height: 660px) { .gzrv .gzdy.is-ridge { height: 102px; } .gzrv-st.is-row.is-hit { --wh: 32px; --rg: 3px; --c: 5.7vh; gap: 2px; } .is-hit .gzrv-r .gzrv-who i { width: 18px; height: 18px; } .is-hit .gzrv-r .gzrv-who { line-height: 1.15; } .is-hit .gzrv-r .gzrv-o > small { height: 12px; font-size: 11px; line-height: 12px; } .gzrv-m .gzrv-o { gap: 3px; } }
@media (max-height: 600px) { .gzrv-st.is-row.is-hit { --wh: 30px; --c: 29px; } .is-hit .gzrv-r .gzrv-who i { width: 16px; height: 16px; } .gzrv .gzdy.is-ridge { height: 88px; } .gzrv-st { --c: 31px; --m: 36px; } .gzrv .gzdy .hd { height: 4px; } .gzrv .gzdy.is-ridge .rd .who { width: 26px; height: 34px; margin: -40px 0 0 -13px; } .gzrv .who i { width: 26px; height: 26px; border-width: 1.5px; } .gzrv .who::after { top: 25px; height: 9px; } .gzrv-to b { font-size: 24px; } .gzrv-to svg { display: none; } .gzrv-ft { padding-top: 5px; padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); } .gzrv-ft .gz-btn { height: 42px; } }
/* 再矮一点（iPhone SE 上微信上下两条都在；笔记本把系统放大后的矮窗口）：底下那颗键也要一眼看得到。够宽的窗口把「这一轮」和「更好的」左右并排 */
@media (max-height: 570px) { .gzrv .gzdy.is-ridge { min-height: 0; height: 132px; } .gzrv-ft { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 6px); } }
@media (max-height: 540px) and (max-width: 699px) { .gzrv .gzdy.is-ridge { height: 116px; } }   /* 小安卓手机在微信里（360 × 520 上下） */
/* 手机上下分屏，只剩半截（390 × 360～440）：标题压矮，走势图跟着窗口伸缩，「更好的」那张牌、吃到什么的概率不能埋在「下一处」底下；
   再矮就不写「第几轮」「先出」、不画四家的小头像和左边的刻度（2026-12-27 刁钻测试第五十六轮） */
@media (max-height: 450px) and (max-width: 699px) { .gzrv .gzmp-top { height: 42px; padding-top: 0; padding-bottom: 0; } .gzrv .gzdy.is-ridge { height: clamp(80px, calc(100vh - 322px), 116px); height: clamp(80px, calc(100dvh - 322px), 116px); } }
@media (max-height: 420px) and (max-width: 699px) {
  .gzrv .gzdy.is-ridge { height: clamp(78px, calc(100vh - 269px), 116px); height: clamp(78px, calc(100dvh - 269px), 116px); } .gzrv .gzdy.is-ridge .yl { display: none; }
  .gzrv-st.is-row.is-hit > h3, .is-hit .gzrv-r .gzrv-o > small, .is-hit .gzrv-r .gzrv-who i { display: none; } .gzrv-st.is-row.is-hit { --wh: 16px; } .is-hit .gzrv-r .gzrv-who { justify-content: flex-end; }
  .gzrv-xe { height: 30px; } .gzrv-xe .gzrv-c { --q: 20px; }
}
@media (max-height: 570px) and (min-width: 700px) {
  .gzrv-st.is-row.is-hit { display: grid; grid-template-columns: minmax(0, 380px) auto; justify-content: center; align-content: space-evenly; gap: 6px 32px; --wh: 34px; --c: 38px; --m: 42px; } .gzrv-st.is-row.is-hit > h3 { grid-column: 1 / -1; justify-self: center; }
}
@media (max-width: 310px) { .gzrv-m .gzrv-o { width: 84px; } .gzrv-m .gzrv-to { width: 92px; } .gzrv-r .gzrv-who { font-size: 10px; } }   /* 折叠屏合着只有 280 宽：两边不伸出屏幕，四家六个字的名字不挨在一起 */
@media (prefers-reduced-motion: reduce) { .gzrv *, .gzrv .rd .who { animation: none !important; transition: none !important; } }
/* 结算页底下三颗键：两颗浅色的刚好装下字，红键占剩下的 */
.gz-dialog .gz-dialog-foot.has-rev .gz-btn:not(.gz-btn-primary) { flex: 0 0 auto; padding: 0 15px; } .gz-dialog .gz-dialog-foot.has-rev { gap: 9px !important; } .gz-dialog .gz-dialog-foot.has-rev .gz-btn-primary { flex: 1 1 0; max-width: none; }
@media (max-width: 360px) { .gz-dialog .gz-dialog-foot.has-rev .gz-btn-ic { display: none; } }
`;
  document.head.appendChild(css);
  root.GongzhuReview = { open, close, page: () => page, state: () => cur };
})(window);
