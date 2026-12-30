/* 拱猪 · 牌桌上「谁先谁后」归一处管（window.GZStage，2026-12-30）
 *
 * 牌桌上的事分三层，上一层说了算，下一层只跟着走，不许倒过来：
 *   牌局  gongzhu-rules.js 那一份 round：一步到位，谁出了什么、谁吃了什么，它说了算；
 *   先后  这里：现在演到哪、下一步什么时候走、临时摆上去的东西归谁收；
 *   画面  任何时候照「牌局 + 显示层 ov」从头画一遍都是对的；动画只是从旧样子走到新样子，放不放完都不改变停下来的样子。
 *
 * 一场（open）：从一次清场到下一次清场。等一会儿再做、等动画放完再做、临时摆上去的牌、临时加的样式，都向它要；
 *   场一收（cut），没到点的不再做、等着的不再往下说、摆上去的全拿走、加上去的样式全摘掉。
 *   以前每样东西各自记一个「我还算不算数」（token、发牌那份 D、想牌的计时器、倒计时……），清场时再挨个点名，漏一样就留一样。
 * 一段（part）：场里的一小截（发牌、想牌、倒计时……）。同名的只有一段：再开一次，上一段自动收掉。场收了，段跟着收。
 *
 *   later(做什么, 毫秒)      到点做；返回一个函数，叫它就是不做了
 *   every(做什么, 毫秒)      每隔多久做一次
 *   wait(毫秒)               await 用：场收了就停在这里，后面的话不会再说
 *   play(元素, 帧, 选项)     放一段动画，await 等它放完。浏览器一直不报「放完」也最多多等两秒（2026-12-26 刁钻测试第二十三轮：整局停在发牌）
 *   mine(做什么)             包一个从外面回来的结果（机器人想好了、网络回话了）：场换了就不理它
 *   put(元素, 放哪, 毫秒) / take   临时摆上去（写了毫秒，到点自己拿走）/ 提前拿走
 *   mark(元素, 类名) / unmark  临时加的样式 / 提前摘掉
 *   gone(做什么)             这一段收掉时顺手要做的（不管是演完了收、还是半路收）
 *   go(毫秒, 做什么) / when(承诺, 做什么) / now(做什么)   牌局接着往下走，见下
 *
 * 接力棒（go / when / now）：牌局往下走一步，同一时刻只许一处拿着。两处都拿着 = 两条线一起推牌局（出两张牌、最后几张留在桌上，
 *   以前出过好几次），所以后拿的顶掉先拿的，并在控制台报一声；测试里一报就红。
 *   接过棒的那一步自己出了错、棒没递下去，就交给开场时给的 oops 接上——画面出一次错，不该让整局停住。
 *   now = 牌局停着等（轮到我、等服务器）的时候外面来了事，现在就走一步：出错一样有人接。 */
(function (root) {
  'use strict';
  if (root.GZStage) return;
  const LATE = 2000;

  function act(name, oops) {
    const parts = new Map(), undo = new Set();
    let live = true;
    const own = (fn) => { undo.add(fn); return () => undo.delete(fn); };
    const me = {
      name,
      get live() { return live; },
      // 已经收掉的场 / 段再向它要东西：什么都不给（半路收掉以后还有一截没停的代码，不许再往外摆）
      later(fn, ms) {
        if (!live) return () => {};
        const stop = () => clearTimeout(id), free = own(stop);
        const id = setTimeout(() => { free(); fn(); }, ms);
        return () => { free(); stop(); };
      },
      every(fn, ms) {
        if (!live) return () => {};
        const stop = () => clearInterval(id), free = own(stop);
        const id = setInterval(fn, ms);
        return () => { free(); stop(); };
      },
      wait: (ms) => new Promise((done) => { me.later(done, ms); }),
      play(el, frames, opts) {
        if (!live) return new Promise(() => {});
        const a = el.animate(frames, opts);
        return new Promise((done) => {
          const end = () => { if (!undo.has(stop)) return; free(); clearTimeout(id); done(a); };
          const stop = () => { clearTimeout(id); a.cancel(); }, free = own(stop);
          const id = setTimeout(end, (opts.delay || 0) + opts.duration + LATE);
          if (a.finished) a.finished.then(end, end);
        });
      },
      mine: (fn) => (x) => { if (live) fn(x); },
      put(el, into, ms) {
        if (!live) return el;
        into.appendChild(el);
        el._gzOff = own(() => el.remove());
        if (ms != null) me.later(() => me.take(el), ms);
        return el;
      },
      take(el) { if (el._gzOff) { el._gzOff(); el._gzOff = null; } el.remove(); },
      mark(el, cls) {
        if (!live) return;
        const k = '_gz-' + cls;
        el.classList.add(cls);
        if (!el[k]) { const free = own(() => { el[k] = null; el.classList.remove(cls); }); el[k] = () => { free(); el[k] = null; }; }
      },
      unmark(el, cls) { const k = '_gz-' + cls; if (el[k]) el[k](); el.classList.remove(cls); },
      gone: own,
      part(key) {
        const was = parts.get(key);
        if (was) was.cut();
        const p = act(key);
        parts.set(key, p);
        p.gone(() => { if (parts.get(key) === p) parts.delete(key); });
        return p;
      },
      has: (key) => parts.has(key),
      end(key) { const p = parts.get(key); if (p) p.cut(); },
      cut() {
        if (!live) return;
        live = false;
        [...parts.values()].forEach((p) => p.cut());
        [...undo].reverse().forEach((fn) => { try { fn(); } catch (e) { root.console.error('[gzstage] 收「' + name + '」时出错', e); } });
        undo.clear();
      },
      now(fn) { baton().cut(); walk(fn); },
      go(ms, fn) { const b = baton(); b.later(() => { b.cut(); walk(fn); }, ms); },
      when(p, fn) { const b = baton(); p.then((x) => { if (b.live) { b.cut(); walk(fn, x); } }, (e) => { if (b.live) { b.cut(); walk(() => { throw e; }); } }); },
    };
    // 接过棒走一步。这一步出了错、棒又没递下去，牌局就永远停在那儿了：交给 oops 接上；错照样报出来（oops 说它记下了就不重复报）
    function walk(fn, x) {
      try { fn(x); } catch (e) {
        let told = false;
        try { told = !!oops && !parts.has('往下走') && oops(e); } finally { if (!told) setTimeout(() => { throw e; }, 0); }
      }
    }
    function baton() {
      if (parts.has('往下走')) root.GZStage.clash();
      return me.part('往下走');
    }
    return me;
  }

  /* 一墩四张落齐以后的节拍：全在这一处定，别处不写数字。单位毫秒，都从「开始收这一墩」算起。
   *   fx 特效一共演多久（没有 = 0）；n 这一墩有几张分牌；fly 见 gongzhu.js PACE；still 减弱动态效果
   *   sweepAt  四张牌往赢家那边收：特效最后 150 毫秒已经淡出，不用等它完全没了
   *   placeAt  牌都进了头像，分牌从头像里拿出来、一张隔 gap 一张放进吃牌区，每张走 one
   *   landAt(i) 第 i 张放稳；最后一张放稳才翻分（分还在滚就可以出下一张，滚分不挡牌局）
   *   nextAt   牌局接着往下走 */
  function trick({ fx, n, fly, still }) {
    const sweepAt = fx ? Math.max(0, fx - 150) : 0, sweep = still ? 1 : Math.round(fly * 1.6), one = Math.round(fly * 2), gap = 110;
    const placeAt = sweepAt + sweep, place = n && !still ? one + gap * (n - 1) : 0;
    return { sweepAt, sweep, placeAt, one, gap, place, landAt: (i) => placeAt + one + gap * i, nextAt: placeAt + place + 40 };
  }

  /* ───── 量位置：只有两种问法 ─────
   *   nowAt(元素)    现在看着在哪。只用来当「从哪滑过来」的起点。数字按字量，不按格子（格子可能撑满整行、字在正中）
   *   restAt(元素)   停下来在哪。排版、往哪飞、放不放得下，一律问这个：正在放的动画（滑、鼓一下、落牌、翻分放大）全扣掉。
   *                  动画放到一半去量，量到的是那一刻的样子，拿它排版就会先排错、动画一停又改回来（以前同一类毛病修过好几轮）
   * 扣得出来的前提：动画只用 transform / translate / scale，不动大小和边距。平时就带着平移的元素（四个出牌位）别问 restAt。
   *   gap(元素, 原来)          从原来那儿到现在这儿差多少 [左右, 上下]；数字按中心对齐（字号、位数会变），别的按左上角；mid = 也按中心（大小会变的）
   *   slide([[元素, 差多少, 怎么滑], …])   从差的那么多滑到位，见下 */
  const px = (v) => parseFloat(v) || 0, on = (v) => !!v && v !== 'none';
  const isNum = (el) => el.classList.contains('gz-num');
  const HOME = '.gz-caps-row, .gz-seat';   // 量到这一层为止：再往外平时都不动

  // 身上的 translate、scale、transform 合起来：x y 挪了多少，a b c d 怎么变形。一样都没有 = null
  function bend(st) {
    if (!on(st.transform) && !on(st.translate) && !on(st.scale)) return null;
    const t = on(st.translate) ? st.translate.split(' ').map(px) : [0], s = on(st.scale) ? st.scale.split(' ').map(px) : [1];
    const m = on(st.transform) ? st.transform.slice(st.transform.indexOf('(') + 1).split(',').map(px) : [1, 0, 0, 1, 0, 0];
    const [a, b, c, d, e, f] = m.length > 6 ? [m[0], m[1], m[4], m[5], m[12], m[13]] : m, sx = s[0], sy = s.length > 1 ? s[1] : s[0];
    return { x: t[0] + sx * e, y: (t[1] || 0) + sy * f, a: sx * a, b: sy * b, c: sx * c, d: sy * d };
  }
  /* 数字翻的时候会放大：按没放大时的字量（放大的那个点不动，别的往它那儿收回去）。不然翻分和挪地方赶在一起时，
   * 放大也被当成挪了一截 */
  function nowAt(el) {
    const q = el.getBoundingClientRect();
    if (!isNum(el) || !el.firstChild) return q;
    const g = document.createRange();
    g.selectNodeContents(el);
    const b = g.getBoundingClientRect();
    if (!b.width) return q;
    const st = getComputedStyle(el), k = bend(st);
    if (!k || k.b || k.c || k.a < 0.01 || k.d < 0.01 || (k.a === 1 && k.d === 1)) return b;
    const [ox, oy] = st.transformOrigin.split(' ').map(px), X = q.left + k.a * ox, Y = q.top + k.d * oy;
    const left = X + (b.left - X) / k.a, top = Y + (b.top - Y) / k.d, width = b.width / k.a, height = b.height / k.d;
    return { left, top, right: left + width, bottom: top + height, width, height };
  }
  function restAt(el) {
    const q = el.getBoundingClientRect(), st = getComputedStyle(el), k = bend(st);
    let x = 0, y = 0, w = q.width, h = q.height;
    if (k) {
      const flat = !k.b && !k.c && Math.abs(k.a) > 0.01 && Math.abs(k.d) > 0.01, [ox, oy] = st.transformOrigin.split(' ').map(px);
      w = flat ? q.width / Math.abs(k.a) : el.offsetWidth; h = flat ? q.height / Math.abs(k.d) : el.offsetHeight;
      // 变形是绕着 (ox, oy) 转的：四个角变到哪，最左最上的那个就是量到的左上角
      const X = [-ox, w - ox], Y = [-oy, h - oy];
      x = k.x + ox + Math.min(...X.flatMap((i) => Y.map((j) => k.a * i + k.c * j)));
      y = k.y + oy + Math.min(...X.flatMap((i) => Y.map((j) => k.b * i + k.d * j)));
    }
    if (!el.matches(HOME)) for (let n = el.parentElement; n && !n.matches(HOME); n = n.parentElement) { const g = bend(getComputedStyle(n)); if (g) { x += g.x; y += g.y; } }
    if (!x && !y && !k) return q;
    const left = q.left - x, top = q.top - y;
    return { left, top, right: left + w, bottom: top + h, width: w, height: h };
  }

  function gap(el, was, mid) {
    const b = nowAt(el);
    if (!was.width || !b.width) return [0, 0];
    return mid || isNum(el) ? [(was.left + was.right - b.left - b.right) / 2, (was.top + was.bottom - b.top - b.bottom) / 2] : [was.left - b.left, was.top - b.top];
  }
  /* ───── 挪地方：一样东西同一时刻只有一段滑动 ─────
   * list = [[元素, 差多少 [左右, 上下], 怎么滑], …]，一次挪的东西一起给：先全量完，再一起动。
   * 正滑着又要挪：没走完的那一截并进来，旧的一段收掉，从眼下看得见的地方一口气滑到新的位置。差得不到半像素的不碰，正滑着的照样滑完。
   *
   * 动作各走各的属性，不许叠加（composite: 'add'）：
   *   translate   挪地方，只有这里写；
   *   scale       鼓一下（头像、分数）；
   *   transform   自己演的动作（落牌、飞牌、抖、翻分放大）。
   * 叠加的动画，苹果内核不交给显卡、改由网页自己一格格画：吃牌那一下网页正忙，牌就先停在原地、再一下跳过去大半截——
   * 看着像「犹豫了一下，突然闪成另一种摆法」。Chrome 照样顺，在 Chrome 里怎么量都量不出来（2026-12-30 用户在手机上报的，
   * 当天早上刚把几种滑法并成叠加的一种）。查这类事要看苹果内核真画出来的画面，只问网页「在哪」问不出来。 */
  const sliding = new WeakMap();   // 元素 → 正在滑的那一段 { a: 动画, x, y: 从差多少起步, bx, by: 它平时就带着的平移 }
  const CATCH = 'cubic-bezier(.25, .45, .3, 1)';   // 半路接着滑：一起步就有速度，不再从停着慢慢起步
  const going = (g) => !!g && g.a.playState === 'running';
  function slide(list) {
    const go = [];
    for (const [el, [x, y], how] of list) {
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
      const g = sliding.get(el), was = going(g) ? g : null;
      const left = was ? 1 - (was.a.effect.getComputedTiming().progress || 0) : 0;   // 上一段还剩多少没走
      const t = was ? null : getComputedStyle(el).translate, [bx, by] = was ? [was.bx, was.by] : on(t) ? t.split(' ').map(px).concat(0) : [0, 0];
      go.push({ el, was, how, bx, by, x: x + (was ? was.x * left : 0), y: y + (was ? was.y * left : 0) });
    }
    for (const { el, was, how, bx, by, x, y } of go) {
      if (was) was.a.cancel();
      const at = (i, j) => ({ translate: (bx + i).toFixed(1) + 'px ' + (by + j).toFixed(1) + 'px' });
      sliding.set(el, { a: el.animate([at(x, y), at(0, 0)], was ? Object.assign({}, how, { easing: CATCH }) : how), x, y, bx, by });
    }
  }
  // 不滑了，直接到位（整张牌桌换了大小）
  function still(el) { const g = sliding.get(el); if (g) { g.a.cancel(); sliding.delete(el); } }

  root.GZStage = {
    nowAt, restAt, gap, slide, still,
    open: (oops) => act('一场', oops),
    clash: () => root.console.error('[gzstage] 两处同时在推牌局，先来的那处作废', new Error().stack),
    trick,
  };
})(window);
