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
 *   go(毫秒, 做什么) / when(承诺, 做什么)   牌局接着往下走，见下
 *
 * 接力棒（go / when）：牌局往下走一步，同一时刻只许一处拿着。两处都拿着 = 两条线一起推牌局（出两张牌、最后几张留在桌上，
 *   以前出过好几次），所以后拿的顶掉先拿的，并在控制台报一声；测试里一报就红。 */
(function (root) {
  'use strict';
  if (root.GZStage) return;
  const LATE = 2000;

  function act(name, up, ok) {
    const parts = new Map(), undo = new Set();
    let live = true;
    const on = () => live && (up ? up.live : ok());
    const own = (fn) => { undo.add(fn); return () => undo.delete(fn); };
    // 场已经不算数了、只是还没人来收：到点的那一刻替它收掉
    const fire = (fn) => { if (on()) fn(); else me.top.cut(); };
    const me = {
      name,
      top: null,
      get live() { return on(); },
      later(fn, ms) {
        const stop = () => clearTimeout(id), free = own(stop);
        const id = setTimeout(() => { free(); fire(fn); }, ms);
        return () => { free(); stop(); };
      },
      every(fn, ms) {
        const stop = () => clearInterval(id), free = own(stop);
        const id = setInterval(() => fire(fn), ms);
        return () => { free(); stop(); };
      },
      wait: (ms) => new Promise((done) => { me.later(done, ms); }),
      play(el, frames, opts) {
        const a = el.animate(frames, opts);
        return new Promise((done) => {
          const end = () => { if (!undo.has(stop)) return; free(); clearTimeout(id); fire(() => done(a)); };
          const stop = () => { clearTimeout(id); a.cancel(); }, free = own(stop);
          const id = setTimeout(end, (opts.delay || 0) + opts.duration + LATE);
          if (a.finished) a.finished.then(end, end);
        });
      },
      mine: (fn) => (x) => { if (on()) fn(x); },
      put(el, into, ms) {
        into.appendChild(el);
        el._gzOff = own(() => el.remove());
        if (ms != null) me.later(() => me.take(el), ms);
        return el;
      },
      take(el) { if (el._gzOff) { el._gzOff(); el._gzOff = null; } el.remove(); },
      mark(el, cls) {
        const k = '_gz-' + cls;
        el.classList.add(cls);
        if (!el[k]) { const free = own(() => { el[k] = null; el.classList.remove(cls); }); el[k] = () => { free(); el[k] = null; }; }
      },
      unmark(el, cls) { const k = '_gz-' + cls; if (el[k]) el[k](); el.classList.remove(cls); },
      gone: own,
      part(key) {
        const was = parts.get(key);
        if (was) was.cut();
        const p = act(key, me);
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
      go(ms, fn) { const b = baton(); b.later(() => { b.cut(); fn(); }, ms); },
      when(p, fn) { const b = baton(); p.then((x) => { if (b.live) { b.cut(); fn(x); } }); },
    };
    me.top = up ? up.top : me;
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

  root.GZStage = {
    open: (ok) => act('一场', null, ok || (() => true)),
    clash: () => root.console.error('[gzstage] 两处同时在推牌局，先来的那处作废', new Error().stack),
    trick,
  };
})(window);
