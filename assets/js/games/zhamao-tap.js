/* 百变小咪 · 连点的第二下只认原来那颗键（2026-12-26 刁钻测试第二十三轮，照拱猪 gongzhu-tap.js ③；?zmtap=0 关）
 * 点一下就弹窗 / 换页的键，手快连点两下，第二下会落在刚出来的东西上：
 * 档案里点勋章、改头像、登录，窗口一闪就没；开局单上点余额，进了档案又退回主页面；等人页点「离开」，主页面的「设置」跟着弹出来。
 * 原来那颗键已经不在手指底下了，紧跟着落在同一个地方的点按就收掉；键还在原地的（开关、加减、摸牌）照样每下都算。以后新加的键不用管这件事。
 * 挂在 window 的捕获阶段，要比别的脚本先跑（页面里排在 zhamao.js 前面）。 */
(function () {
  'use strict';
  if (/[?&]zmtap=0/.test(location.search)) return;
  const KEYS = 'button, [role="button"], [role="tab"], a[href], summary, .zm-seat .zm-avatar';
  const HAND = '.zm-hand';   // 手牌有自己的一套：出掉一张，后面的牌补上来，接着点是真要点
  const AGAIN = 450, MOST = 1200;   // 隔这么久以内算连点；一直狂点最多收这么久，免得怎么点都没反应
  const now = () => performance.now();
  let last = null, heldAt = -1e9;
  // 按住回车不放，浏览器一秒点二三十下：道具一会儿选上一会儿取消、弹窗一层接一层点下去。只认按下的头一下（2026-12-27，和拱猪一起改）
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) heldAt = now(); }, true);
  addEventListener('click', (e) => {
    if (!e.detail && e.isTrusted && now() - heldAt < 80) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.detail && twice(e)) { e.preventDefault(); e.stopImmediatePropagation(); }   // detail = 0：键盘、脚本点的，不管
  }, true);
  function twice(e) {
    const n = now(), t = e.timeStamp > 0 && Math.abs(n - e.timeStamp) < 5000 ? e.timeStamp : n, raw = e.target, l = last;   // 按手指点下的时刻算：慢手机上换页要卡一下，第二下轮到时早过了 0.45 秒
    if (!raw.closest || raw.closest(HAND)) { last = null; return false; }
    if (l && t - l.at < AGAIN && t - l.first < MOST && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 30 && !still(l)) { l.at = t; return true; }
    const key = raw.closest(KEYS), up = [];
    for (let p = (key || raw).parentElement; p; p = p.parentElement) up.push(p);
    last = { at: t, first: t, x: e.clientX, y: e.clientY, key: key || raw, up, isKey: !!key, twin: key ? twinSel(key) : '', text: key ? key.textContent : '' };
    return false;
  }
  function still(l) {   // 刚点的那个还在手指底下吗（原地重画过的，认同一个容器里的同一个键）
    const h = document.elementFromPoint(l.x, l.y);
    if (!h || l.key.contains(h)) return true;
    const k = h.closest(KEYS);
    if (!l.isKey) return !k;   // 点的是空白处：底下露出来一颗键才算换了
    if (l.key.isConnected || !k) return false;
    const box = l.up.find((p) => p.isConnected);
    return !!box && box !== document.body && box.contains(k) && k.matches(l.twin) && k.textContent === l.text;
  }
  function twinSel(k) {
    if (k.id) return '#' + CSS.escape(k.id);
    const d = [...k.attributes].filter((a) => a.name.startsWith('data-') && a.value.length < 80);
    return k.tagName.toLowerCase() + (d.length ? d.map((a) => '[' + a.name + '="' + CSS.escape(a.value) + '"]').join('') : k.classList[0] ? '.' + CSS.escape(k.classList[0]) : '');
  }
})();
