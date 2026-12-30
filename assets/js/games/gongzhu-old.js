/* 旧浏览器补丁（2026-12-26 刁钻测试第八轮）：只有不认下面这几样写法的浏览器才会下载这份文件（toolbox/gongzhu/index.html 开头那句判断；百变小咪 toolbox/puffcat/index.html 也用这一份）。
 *
 * 样式照新写法写就行，这里在旧浏览器里把整份样式表换成它认得的写法再用：
 *   · inset: a b c d                → top / right / bottom / left        （Chrome 87、iOS 14.5 以前不认）
 *   · A:is(b, c) D、:where()        → A b D, A c D                       （Chrome 88、iOS 14 以前不认，整条规则都会丢）
 *   · :not(a, b)                    → :not(a):not(b)                     （同上）
 *   · translate / scale / rotate 单写 → transform: translate() …          （Chrome 104、iOS 14.1 以前不认）
 *   · aspect-ratio                  → 量好宽度直接写高度                 （Chrome 88、iOS 15 以前不认）
 * :has() 和 svh 补不了，写样式时要自己留后路（docs/LESSONS-from-gongzhu.md 第 73、74 条）。 */
(function () {
  'use strict';
  var S = function (p, v) { try { return CSS.supports(p, v); } catch (_) { return false; } };
  var sel = function (s) { try { document.createDocumentFragment().querySelector(s); return true; } catch (_) { return false; } };
  var NO_INSET = !S('inset', '0'), NO_IS = !sel(':is(a, b)') || !sel(':not(a, b)'), NO_TR = !S('translate', '1px'), NO_AR = !S('aspect-ratio', '1');

  /* ───── 选择器 ───── */
  function cut(s, ch) {   // 按最外层的逗号切开
    var out = [], d = 0, q = '', a = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") q = c;
      else if (c === '(' || c === '[') d++;
      else if (c === ')' || c === ']') d--;
      else if (c === ch && !d) { out.push(s.slice(a, i)); a = i + 1; }
    }
    out.push(s.slice(a));
    return out;
  }
  function close(s, i) { for (var d = 0; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')' && !--d) return i; } return -1; }
  function open(s) {   // 一条（不含最外层逗号的）选择器 → 展开成几条旧浏览器认得的
    var m = /:(is|where)\(/.exec(s);
    if (m) {
      var a = m.index + m[0].length - 1, b = close(s, a);
      if (b < 0) return [s];
      var pre = s.slice(0, m.index), post = s.slice(b + 1), out = [];
      var inNot = /:not\($/.test(pre);
      if (inNot) return open(pre + s.slice(a + 1, b) + post);   // :not(:is(a, b)) = :not(a, b)
      cut(s.slice(a + 1, b), ',').forEach(function (x) {
        x = x.trim();
        // .a:is(div) 这种标签名要放到最前面
        var tag = /^[a-z][\w-]*/i.exec(x), at = Math.max(pre.lastIndexOf(' '), pre.lastIndexOf('>'), pre.lastIndexOf('+'), pre.lastIndexOf('~'), pre.lastIndexOf('(')) + 1;
        out = out.concat(open(tag && at < pre.length ? pre.slice(0, at) + tag[0] + pre.slice(at) + x.slice(tag[0].length) + post : pre + x + post));
      });
      return out;
    }
    var from = 0, r = '', n;
    while ((n = s.indexOf(':not(', from)) >= 0) {
      var e = close(s, n + 4); if (e < 0) break;
      r += s.slice(from, n) + cut(s.slice(n + 5, e), ',').map(function (x) { return ':not(' + x.trim() + ')'; }).join('');
      from = e + 1;
    }
    return [r + s.slice(from)];
  }
  function selector(s) {
    if (!/:(is|where|not)\(/.test(s)) return s;
    var list = [];
    cut(s, ',').forEach(function (x) { list = list.concat(open(x)); });
    var ok = list.filter(function (x) { return !x.trim() || sel(x.replace(/::[\w-]+(\([^)]*\))?/g, '').replace(/([\s>+~]|^)$/, '$1*')); });   // 里头还有它不认的：只丢那一条，别连累整条规则
    return (ok.length ? ok : list).join(',');
  }

  /* ───── 声明 ───── */
  function words(v) {   // 按空格切开，括号里的不切
    return cut(v.trim().replace(/\s+/g, ' '), ' ').filter(Boolean);
  }
  function decls(body) {
    if (!/inset|translate|scale|rotate|aspect-ratio/.test(body)) return body;
    var list = cut(body, ';'), tr = [], hasT = false, out = [];
    list.forEach(function (d) { if (/^\s*transform\s*:/.test(d)) hasT = true; });
    list.forEach(function (d) {
      var m = /^((?:\s|\/\*[\s\S]*?\*\/)*)(inset|translate|scale|rotate|aspect-ratio)\s*:([\s\S]*)$/.exec(d);
      if (!m) { out.push(d); return; }
      var v = m[3], imp = /!important/.test(v) ? ' !important' : '', k = m[2]; v = v.replace(/!important/, '').trim();
      if (k === 'inset') {
        if (!NO_INSET) { out.push(d); return; }
        var w = words(v), t = w[0], r = w[1] || t, b = w[2] || t, l = w[3] || r;
        out.push('top:' + t + imp, 'right:' + r + imp, 'bottom:' + b + imp, 'left:' + l + imp);
      } else if (k === 'aspect-ratio') { out.push(d); if (NO_AR) out.push('--gz-ar:' + v); }
      else if (!NO_TR) out.push(d);
      else tr.push(func(k, v) + (imp && '\u0001'));
    });
    if (tr.length) {   // 同一条里本来就有 transform 的：单写的排在它前面（浏览器自己也是这个次序）
      var add = tr.join(' ').replace(/\u0001/g, ''), im = /\u0001/.test(tr.join('')) ? ' !important' : '';
      if (!hasT) out.push('transform:' + add + im);
      else out = out.map(function (d) { return d.replace(/^(\s*transform\s*:\s*)(none\b)?/, '$1' + add + ' '); });
    }
    return out.join(';');
  }
  function func(k, v) {
    v = String(v);
    if (!v || v === 'none') return k === 'scale' ? 'scale(1)' : k === 'rotate' ? 'rotate(0deg)' : 'translate(0, 0)';
    var w = words(v).map(function (x) { return x === '0' && k !== 'scale' ? (k === 'rotate' ? '0deg' : '0px') : x; });
    return k + '(' + (k === 'translate' && w.length < 2 ? [w[0], '0px'] : w).join(', ') + ')';
  }

  /* ───── 一整份样式 ───── */
  var AR = {};   // 写了 aspect-ratio 的选择器
  function css(t) {
    t = t.replace(/\/\*[\s\S]*?\*\//g, '');
    var out = '', i = 0, a = 0, q = '';
    // stack：每层是「组」（@media、@keyframes…，里面还是规则）还是「规则」（里面是声明）
    var stack = [], who = [];
    for (; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === '(' && /url$/i.test(t.slice(i - 3, i))) { var e = /["']/.test(t[i + 1]) ? t.indexOf(t[i + 1] + ')', i + 2) : t.indexOf(')', i); if (e > 0) i = e; continue; }
      if (c === '{') {
        var pre = t.slice(a, i), at = /^\s*@/.test(pre), font = /^\s*@(font-face|page|property)/.test(pre);
        pre = at || !NO_IS ? pre : selector(pre);
        stack.push(at && !font ? 1 : 0); who.push(pre);
        out += pre + '{'; a = i + 1;
      } else if (c === '}') {
        var body = t.slice(a, i), name = who.pop();
        if (NO_AR && /(^|[\s;])aspect-ratio\s*:/.test(body)) cut(name, ',').forEach(function (x) { if (sel(x)) AR[x.trim()] = 1; });
        out += (stack.pop() ? body : decls(body)) + '}'; a = i + 1;
      } else if (c === ';' && (!stack.length || stack[stack.length - 1])) { out += t.slice(a, i + 1); a = i + 1; }
    }
    return out + t.slice(a);
  }
  var need = function (t) {
    return (NO_INSET && /\binset\s*:/.test(t)) || (NO_IS && /:(is|where)\(|:not\([^)]*,/.test(t)) || (NO_TR && /[\s;{](translate|scale|rotate)\s*:/.test(t)) || (NO_AR && /[\s;{]aspect-ratio\s*:/.test(t));
  };

  /* ───── 换上去：写在页面里的 <style> 当场换；样式文件下好后在原位置接一份换好的，原来那份停用 ───── */
  function style(el) {
    if (el.__gzOld === el.textContent) return;
    var t = el.textContent;
    if (need(t)) el.textContent = css(t);
    el.__gzOld = el.textContent; ratio();
  }
  function link(l) {
    if (l.__gzOld || l.rel !== 'stylesheet' || !/^\/assets\/css\//.test(l.getAttribute('href') || '')) return;
    l.__gzOld = 1;
    var x = new XMLHttpRequest(), go = function () {
      if (x.status !== 200 || !l.parentNode || !need(x.responseText)) return;
      var s = document.createElement('style'); s.textContent = css(x.responseText); s.__gzOld = s.textContent;
      l.parentNode.insertBefore(s, l.nextSibling); ratio();
      var off = function () { l.media = 'not all'; }; if (l.sheet) off(); else l.addEventListener('load', off);
    };
    x.open('GET', l.getAttribute('href')); x.onload = go; x.send();
  }
  var see = function (n) { if (n.tagName === 'STYLE') style(n); else if (n.tagName === 'LINK') link(n); };
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 3) n = n.parentNode || n; if (n.nodeType === 1) { see(n); if (n.tagName !== 'STYLE' && n.firstElementChild) [].forEach.call(n.querySelectorAll('style, link'), see); } }); });
    ratio();
  }).observe(document.documentElement, { childList: true, subtree: true });
  [].forEach.call(document.querySelectorAll('style, link'), see);

  /* ───── aspect-ratio：样式里留个 --gz-ar 记号，照这会儿的宽度写高度 ───── */
  var busy = 0;
  function ratio() { if (NO_AR && !busy) busy = requestAnimationFrame(function () { busy = 0; fit(); }); }
  function fit() {
    var q = Object.keys(AR); if (!q.length) return;
    [].forEach.call(document.querySelectorAll(q.join(',')), function (e) {
      var m = /^\s*([\d.]+)(?:\s*\/\s*([\d.]+))?/.exec(getComputedStyle(e).getPropertyValue('--gz-ar')), w = e.offsetWidth;
      if (!w) return;
      var h = m ? Math.round(w * (m[2] || 1) / m[1] * 100) / 100 + 'px' : '';   // auto = 别的规则又说不用按比例了
      if ((m || e.__gzAr) && e.style.height !== h) { e.style.height = h; e.__gzAr = 1; }
    });
  }
  if (NO_AR) addEventListener('resize', ratio);

  /* ───── 脚本里用到的 ───── */
  var P = Element.prototype;
  if (!P.getAnimations) P.getAnimations = function () { return []; };
  if (window.Animation && !('finished' in Animation.prototype)) Object.defineProperty(Animation.prototype, 'finished', { configurable: true, get: function () {   // Chrome 84 以前
    var me = this; return this.__gzFin || (this.__gzFin = new Promise(function (ok, no) { if (me.playState === 'finished') ok(me); else { me.addEventListener('finish', function () { ok(me); }); me.addEventListener('cancel', function () { no(new Error('cancel')); }); } }));
  } });
  if (!P.replaceChildren) P.replaceChildren = function () { while (this.firstChild) this.removeChild(this.firstChild); this.append.apply(this, arguments); };
  if (NO_TR) {
    var K = ['translate', 'rotate', 'scale'], an = P.animate;
    /* 动画里单写的 translate / rotate / scale 也并进 transform。新浏览器里它们和 transform 各走各的、谁也不挤掉谁，
     * 并到一起就得叠着放（composite: 'add'），不然牌一挪地方，正在演的落牌就没了。叠加也不认的更老的浏览器由 games-fx.js 补，所以从最外面那层 animate 再走一遍 */
    if (an) P.animate = function (f, o) {
      var own = false, hit = false;
      if (Array.isArray(f)) f = f.map(function (x) {
        if (x && 'transform' in x) own = true;
        if (!x || !K.some(function (k) { return k in x; })) return x;
        hit = true;
        var y = {}, t = []; for (var k in x) if (K.indexOf(k) < 0) y[k] = x[k];
        K.forEach(function (k) { if (k in x) t.push(func(k, x[k])); });
        y.transform = t.join(' ') + (y.transform && y.transform !== 'none' ? ' ' + y.transform : ''); return y;
      });
      if (hit && !own && o && typeof o === 'object' && !o.composite) return this.animate(f, Object.assign({}, o, { composite: 'add' }));
      return an.call(this, f, o);
    };
    K.forEach(function (k) {   // el.style.translate = '3px 0'
      if (k in CSSStyleDeclaration.prototype) return;
      Object.defineProperty(CSSStyleDeclaration.prototype, k, { configurable: true, get: function () { return (this.__gz && this.__gz[k]) || ''; }, set: function (v) {
        var g = this.__gz || (this.__gz = {}); g[k] = v; this.transform = K.filter(function (q) { return g[q] && g[q] !== 'none'; }).map(function (q) { return func(q, g[q]); }).join(' ');
      } });
    });
  }
  window.GZ_OLD = { css: css, selector: selector, NO_INSET: NO_INSET, NO_IS: NO_IS, NO_TR: NO_TR, NO_AR: NO_AR };
})();
