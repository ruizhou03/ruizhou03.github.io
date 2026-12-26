/* 拱猪 · 手机横屏提示转回竖屏（2026-12-14 用户选 b，已默认；?gzrot=0 关、?gzrot=a 看整页版）
 * 只拦「手机横着拿」：横屏 + 屏幕高 ≤ 500 + 触屏（没有鼠标悬停）。平板横屏高都在 740 以上、电脑有鼠标，都不拦。
 * a：整页奶白盖住，只剩转手机的动画和一句话；
 * b：牌桌 / 主页面照旧在后面（变淡、模糊），中间一张弹窗样式的小卡。
 * 窗口横竖由 CSS 判断，手机是不是真横着拿由 lying() 把关；转回竖屏提示自己消失，游戏本身不暂停、不改任何状态。 */
(function () {
  /* 手机是不是真横着拿。只看窗口宽高会认错（2026-12-26 刁钻测试）：安卓（微信里尤其）弹出键盘会把网页压矮，分屏也只剩半截，
   * 手机明明竖着、窗口却宽过高，输房号 / 改名字时就被「请把手机竖过来」盖住。所以先问系统手机的朝向；问不到的老手机，正在打字就不算横着 */
  function lying() {
    var o = window.screen && screen.orientation, a = document.activeElement;
    if (o && o.type) return o.type.indexOf('landscape') === 0;
    if (typeof window.orientation === 'number') return window.orientation % 180 !== 0;
    return !(a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) && window.innerWidth > window.innerHeight;
  }
  window.GZLying = lying;   // gongzhu.js 的「放不下牌桌」也要用
  if (/[?&]gzrot=0/.test(location.search)) return;
  var V = 'b';   // 2026-12-15 落选的 a（整页奶白）已删
  var Q = '(orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)';

  // 手机里画牌上的那只猪（同 ♠Q 牌面）；转向箭头在手机外圈（半径 36，手机最远角只到 30），自己慢慢绕圈转，不会压到手机
  var PIG = '<svg x="20" y="22" width="24" height="20.9" viewBox="0 0 140 122"><path d="M44 28C37 16 38 5 47 0c-2 10 2 18 9 22Z" style="fill:var(--pg-horn,#7a1e1a)"/><path d="M96 28c7-12 6-23-3-28 2 10-2 18-9 22Z" style="fill:var(--pg-horn,#7a1e1a)"/><path d="M22 44 28 12 52 32Z" style="fill:var(--pg-ear,#e0889a)"/><path d="M118 44 112 12 88 32Z" style="fill:var(--pg-ear,#e0889a)"/><ellipse cx="70" cy="70" rx="53" ry="47" style="fill:var(--pg-skin,#f2a9b5)"/><ellipse cx="40" cy="84" rx="9" ry="5.5" style="fill:var(--pg-cheek,#e98698)" opacity=".6"/><ellipse cx="100" cy="84" rx="9" ry="5.5" style="fill:var(--pg-cheek,#e98698)" opacity=".6"/><ellipse cx="52" cy="62" rx="9" ry="5.5" fill="#fff"/><ellipse cx="88" cy="62" rx="9" ry="5.5" fill="#fff"/><circle cx="54.5" cy="63" r="3.6" style="fill:var(--pg-eye,#b4392c)"/><circle cx="85.5" cy="63" r="3.6" style="fill:var(--pg-eye,#b4392c)"/><path d="M38 47 61 57M102 47 79 57" style="stroke:var(--pg-line,#3a2420)" stroke-width="6.5" stroke-linecap="round"/><path d="M70 27c5 5 10 8.5 10 13 0 3.4-3.2 5.2-6 3.8-1-.5-1.8-1.3-2.4-2.4L73 47h-6l1.4-5.6c-.6 1.1-1.4 1.9-2.4 2.4-2.8 1.4-6-.4-6-3.8 0-4.5 5-8 10-13Z" style="fill:var(--pg-spade,#1f1c18)"/><ellipse cx="70" cy="84" rx="21" ry="14" style="fill:var(--pg-snout,#ea8f9f)"/><ellipse cx="62" cy="84" rx="3.6" ry="5.4" style="fill:var(--pg-nose,#a94a5e)"/><ellipse cx="78" cy="84" rx="3.6" ry="5.4" style="fill:var(--pg-nose,#a94a5e)"/><path d="M50 103q22 10 42-6" style="stroke:var(--pg-line,#3a2420)" stroke-width="4" fill="none" stroke-linecap="round"/><path d="m80 103 4 8 3-11Z" fill="#fffaf3" style="stroke:var(--pg-line,#3a2420)" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  if (window.GongzhuPig) PIG = '<svg x="19" y="21.2" width="26" height="22.7" viewBox="0 0 140 122">' + window.GongzhuPig.small('awake') + '</svg>';   // 标准猪（?gzpigs=0 回旧）
  var phone = '<svg class="gzrt-ph" viewBox="-8 -8 80 80" aria-hidden="true">' +
    '<g class="gzrt-turn"><rect x="17" y="6" width="30" height="52" rx="6" fill="#fffdf8" stroke="#1d1b18" stroke-width="2.6"/>' +
    '<rect x="29" y="10.2" width="6" height="1.8" rx=".9" fill="#1d1b18"/>' + PIG + '</g>' +
    '<g class="gzrt-spin"><path d="M19.7 -1.8A36 36 0 0 1 65.8 19.7" fill="none" stroke="#b4392c" stroke-width="2.6" stroke-linecap="round"/>' +
    '<path d="M60.3 16.4 65.8 19.7 67.9 13.6" fill="none" stroke="#b4392c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '</svg>';

  var css = [
    '.gzrt { display: none; }',
    '@media ' + Q + ' {',
    '  .gzrt { display: flex; position: fixed; inset: 0; z-index: 2147483000; align-items: center; justify-content: center;',
    '    font-family: "GZ Serif", "Noto Serif SC", "Songti SC", "STSong", serif; color: #1d1b18; text-align: center;',
    '    -webkit-user-select: none; user-select: none; touch-action: none; }',
    '  .gzrt-b { background: rgba(243, 238, 227, 0.55); -webkit-backdrop-filter: blur(6px) saturate(.9); backdrop-filter: blur(6px) saturate(.9); }',
    '  .gzrt-card { display: flex; flex-direction: column; align-items: center; }',
    '  .gzrt-b .gzrt-card { width: 260px; padding: 22px 22px 24px; border-radius: 22px; background: #fffdf8;',
    '    box-shadow: 0 0 0 1px rgba(29, 27, 24, .08), 0 20px 46px rgba(29, 27, 24, .28); }',
    '  .gzrt-ph { width: 116px; height: 116px; overflow: visible; }',
    '  .gzrt-b .gzrt-ph { width: 104px; height: 104px; }',
    '  .gzrt-turn { transform-box: view-box; transform-origin: 32px 32px; animation: gzrtTurn 2.6s cubic-bezier(.6,0,.3,1) infinite; }',
    '  .gzrt-spin { transform-box: view-box; transform-origin: 32px 32px; animation: gzrtSpin 5.2s linear infinite; }',
    '  .gzrt h2 { margin: 14px 0 0; font-size: 21px; font-weight: 700; letter-spacing: .08em; }',
    '}',
    '@keyframes gzrtTurn { 0%, 18% { transform: rotate(-90deg); } 55%, 100% { transform: rotate(0deg); } }',
    '@keyframes gzrtSpin { to { transform: rotate(360deg); } }',
    '@media (prefers-reduced-motion: reduce) { .gzrt-turn, .gzrt-spin { animation: none; } }',
    '.gzrt.is-up { display: none; }'
  ].join('\n');

  function mount() {
    if (document.querySelector('.gzrt')) return;
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    var el = document.createElement('div');
    el.className = 'gzrt gzrt-' + V;
    el.setAttribute('role', 'alert');
    el.innerHTML = '<div class="gzrt-card">' + phone +
      '<h2>请把手机竖过来</h2></div>';
    // 挡住下面的点击，免得横着误点出牌
    ['click', 'touchstart', 'pointerdown'].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
    document.body.appendChild(el);
    var look = function () { el.classList.toggle('is-up', !lying()); };
    look();
    window.addEventListener('resize', look);
    window.addEventListener('orientationchange', look);
    document.addEventListener('focusin', look);
    document.addEventListener('focusout', function () { setTimeout(look); });
    if (window.screen && screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', look);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
