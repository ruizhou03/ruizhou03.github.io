/* 手机系统的「字体大小」调大（或调小）以后，有的 App 打开网页时会把字一起放大（2026-12-26 刁钻测试第十七轮）：
 * 只有字变大，格子、按键、图都不变，于是结算页的猪币压住「第 1 局」、「95 折」钻到按键底下、会员卡上两行字叠在一起。
 * 各页和牌桌都是照原大小一格一格量好的，所以和微信里一样（toolbox/gongzhu/index.html 的 setFontSizeCallback）：按原大小显示。
 *
 * 只有真的被放大了才会下载这份文件。放大了几倍由 toolbox/gongzhu/index.html 开头那一段量出来，写在 <html> 上：
 *   --gz-tz  字放大了几倍        --gz-tl  写成 px 的行高放大了几倍
 * 这里把每条样式里的字号改成「原来的 ÷ 倍数」，放大以后正好是原来那么大。倍数是现量的，玩家中途改了字体大小也跟着变。
 * em、% 的字号跟着上一层走，不用改；图（svg）里的字浏览器本来就不放大，在 svg 里倍数写回 1。
 * 脚本里直接写 style.fontSize 的，用 gongzhu.js 的 fontPx()。百变小咪要用的话照样引这一份就行。 */
(function () {
  'use strict';
  var TZ = 'var(--gz-tz, 1)', TL = 'var(--gz-tl, 1)', done = new WeakSet();
  // 是不是「定死多大」的字号：px、vw、或者照格子算的 var()；跟着上一层走的（em / %）和已经改过的不算
  function fixed(v) { return /\dpx|\dv(w|h|min|max)\b|var\(/.test(v) && !/[\d.](em|rem|%)|--gz-tz/.test(v) && !/^0(px)?$/.test(v.trim()); }
  function cut(s, ch) {   // 按最外层的 ch 切开，括号里的不切
    var out = [], d = 0, a = 0;
    for (var i = 0; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') d--; else if (s[i] === ch && !d) { out.push(s.slice(a, i)); a = i + 1; } }
    out.push(s.slice(a)); return out;
  }
  var over = function (v, by) { return 'calc(' + v.trim() + ' / ' + by + ')'; };
  // font: 700 15px/1 var(--f) 这种里头带 var() 的，浏览器拆不出字号，自己找：第一段像字号的就是
  function font(v) {
    var w = cut(v.trim(), ' '), i, p;
    for (i = 0; i < w.length; i++) {
      p = cut(w[i], '/');
      if (!/^([\d.]|calc\(|min\(|max\(|clamp\(|var\()/.test(p[0]) || !fixed(p[0]) || (w.length < 2 && !p[1])) continue;   // 只有一个 var()：整串字体都在里头，拆不了
      if (p[1] && /^[\d.]+px$/.test(p[1]) && parseFloat(p[1])) p[1] = over(p[1], TL);
      w[i] = over(p[0], TZ) + (p.length > 1 ? '/' + p[1] : ''); return w.join(' ');
    }
    return v;
  }
  function decl(st) {
    var f = st.getPropertyValue('font-size'), h = st.getPropertyValue('line-height'), a = !f && st.getPropertyValue('font'), b;
    if (f && fixed(f)) st.setProperty('font-size', over(f, TZ), st.getPropertyPriority('font-size'));
    if (/^[\d.]+px$/.test(h) && parseFloat(h)) st.setProperty('line-height', over(h, TL), st.getPropertyPriority('line-height'));
    if (a && (b = font(a)) !== a) st.setProperty('font', b, st.getPropertyPriority('font'));
  }
  function rules(list) {
    for (var i = 0; i < list.length; i++) { if (list[i].style) decl(list[i].style); if (list[i].cssRules) rules(list[i].cssRules); }
  }
  function go() {   // 新来的样式表各改一遍；还没下好的读不到，下好了（load）再来
    [].forEach.call(document.styleSheets, function (s) {
      if (done.has(s)) return;
      var r; try { r = s.cssRules; } catch (_) { return; }
      if (r) { done.add(s); rules(r); }
    });
  }
  // 没写字号的地方用的是浏览器自己的默认大小，也要除；放在最前面，别的样式都能盖过它
  var base = document.createElement('style');
  base.textContent = 'html { font-size: 16px; } button, input, select, textarea { font-size: 13.3333px; } svg { --gz-tz: 1; --gz-tl: 1; } foreignObject { --gz-tz: var(--gz-tz0, 1); --gz-tl: var(--gz-tl0, 1); }';
  document.head.insertBefore(base, document.head.firstChild);
  new MutationObserver(function (ms) {
    if (ms.some(function (m) { return m.target.tagName === 'STYLE' || [].some.call(m.addedNodes, function (n) { return n.tagName === 'STYLE' || n.tagName === 'LINK' || (n.firstElementChild && n.querySelector('style')); }); })) go();
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('load', function (e) { if (e.target.tagName === 'LINK') go(); }, true);
  go();
  window.GZ_BIGTEXT = { font: font, decl: decl, go: go };
})();
