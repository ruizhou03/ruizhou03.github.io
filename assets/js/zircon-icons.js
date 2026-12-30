(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var XLINK = '/assets/icons/zircon-ui.svg#i-';
  var MARKER = /\[\[zi:([a-z0-9-]+)(?::([a-z0-9-]+))?\]\]/gi;
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|PRE|CODE|SVG|MATH)$/;
  var scheduled = false;
  var started = false;
  var pendingRoots = [];
  var MANY = 24;

  function icon(name, variant) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'zi-icon' + (variant ? ' zi-icon--' + variant : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = document.createElementNS(NS, 'use');
    use.setAttribute('href', XLINK + name);
    svg.appendChild(use);
    return svg;
  }

  function shouldSkip(node) {
    var parent = node && node.parentElement;
    if (!parent || SKIP.test(parent.tagName)) return true;
    return !!parent.closest('[data-zi-native], .waline, [contenteditable="true"]');
  }

  function hydrateText(node) {
    if (!node || !node.nodeValue || node.nodeValue.indexOf('[[zi:') === -1 || shouldSkip(node)) return;
    var text = node.nodeValue;
    var fragment = document.createDocumentFragment();
    var last = 0;
    var found = false;
    text.replace(MARKER, function (whole, name, variant, offset) {
      found = true;
      if (offset > last) fragment.appendChild(document.createTextNode(text.slice(last, offset)));
      fragment.appendChild(icon(name, variant));
      last = offset + whole.length;
      return whole;
    });
    if (!found) return;
    if (last < text.length) fragment.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(fragment, node);
  }

  function cleanAttributes(root) {
    if (!root.querySelectorAll) return;
    var elements = [];
    if (root.nodeType === 1) elements.push(root);
    elements = elements.concat(Array.prototype.slice.call(root.querySelectorAll('[title*="[[zi:"], [aria-label*="[[zi:"]')));
    elements.forEach(function (el) {
      ['title', 'aria-label'].forEach(function (name) {
        var value = el.getAttribute(name);
        if (value && value.indexOf('[[zi:') !== -1) {
          el.setAttribute(name, value.replace(MARKER, '').replace(/\s{2,}/g, ' ').trim());
        }
      });
    });
  }

  function hydrate(root) {
    root = root || document.body;
    if (!root) return;
    cleanAttributes(root);
    if (root.nodeType === 3) {
      hydrateText(root);
      return;
    }
    var nodes = [];
    // XPath 直接筛出含 marker 的文本节点，避免在 JS 中遍历大型牌桌的全部文本。
    try {
      var result = document.evaluate(
        './/text()[contains(., "[[zi:")]',
        root,
        null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null
      );
      for (var i = 0; i < result.snapshotLength; i++) nodes.push(result.snapshotItem(i));
    } catch (_) {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      var node;
      while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.indexOf('[[zi:') !== -1) nodes.push(node);
      }
    }
    nodes.forEach(hydrateText);
  }

  function flush() {
    scheduled = false;
    var roots = pendingRoots;
    pendingRoots = [];
    // 一帧里冒出来的东西太多（网页刚加载、牌桌整块重画）：整页只扫一遍就完，不逐个排队。
    // 以前是排成队每帧处理 3 个，牌桌上新东西来得比处理得快，队伍越排越长：每一帧都在空跑，
    // 早就拿掉的节点也一直被攥着不放，越玩越卡、手机发烫（2026-12-30 线上量到：打一分钟从 800 个排到 3000 个）。
    if (roots.length > MANY) { hydrate(document.documentElement); return; }
    var minimal = [];
    roots.forEach(function (root) {
      var candidate = root && root.nodeType === 3 ? root.parentNode : root;
      if (!candidate || !candidate.isConnected) return;
      if (minimal.some(function (kept) { return kept === candidate || kept.contains(candidate); })) return;
      minimal = minimal.filter(function (kept) { return !candidate.contains(kept); });
      minimal.push(candidate);
    });
    minimal.forEach(hydrate);
  }

  function schedule(root) {
    if (pendingRoots.length <= MANY) pendingRoots.push(root);   // 再多就是整页扫一遍，不用一个个记着
    if (scheduled) return;
    scheduled = true;
    // rAF 在首帧绘制前执行，既保持 marker 无闪烁，又把同一解析帧的变更合并。
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flush);
    else setTimeout(flush, 0);
  }

  function start() {
    if (started) return;
    started = true;
    new MutationObserver(function (records) {
      records.forEach(function (record) {
        if (record.type === 'characterData') schedule(record.target);
        Array.prototype.forEach.call(record.addedNodes || [], schedule);
      });
    }).observe(document.documentElement, {subtree: true, childList: true, characterData: true});
    hydrate(document.body || document.documentElement);
  }

  window.ZirconIcons = {
    create: icon,
    hydrate: hydrate,
    marker: function (name, variant) {
      return '[[zi:' + name + (variant ? ':' + variant : '') + ']]';
    }
  };

  start();
}());
