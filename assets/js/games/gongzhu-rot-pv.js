/* 拱猪 · 手机横屏提示转回竖屏（预览 ?gzrot=a|b，2026-12-14）
 * 只拦「手机横着拿」：横屏 + 屏幕高 ≤ 500 + 触屏（没有鼠标悬停）。平板横屏高都在 740 以上、电脑有鼠标，都不拦。
 * a：整页奶白盖住，只剩转手机的动画和一句话；
 * b：牌桌 / 主页面照旧在后面（变淡、模糊），中间一张弹窗样式的小卡。
 * 纯 CSS 判断横竖，转回竖屏提示自己消失，游戏本身不暂停、不改任何状态。 */
(function () {
  var m = /[?&]gzrot=([ab])/.exec(location.search);
  if (!m) return;
  var V = m[1];
  var Q = '(orientation: landscape) and (max-height: 500px) and (hover: none) and (pointer: coarse)';

  var phone = '<svg class="gzrt-ph" viewBox="0 0 64 64" aria-hidden="true">' +
    '<g class="gzrt-turn"><rect x="20" y="6" width="24" height="52" rx="5" fill="#fffdf8" stroke="#1d1b18" stroke-width="2.6"/>' +
    '<rect x="29" y="10" width="6" height="1.8" rx=".9" fill="#1d1b18"/>' +
    '<path d="M32 39c-7-5-10-8.2-10-11.4 0-2.6 2-4.4 4.3-4.4 2.4 0 4.2 1.5 5.7 3.6 1.5-2.1 3.3-3.6 5.7-3.6 2.3 0 4.3 1.8 4.3 4.4 0 3.2-3 6.4-10 11.4z" fill="#b4392c"/></g>' +
    '<path class="gzrt-arc" d="M10 22a24 24 0 0 1 12-14" fill="none" stroke="#b4392c" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path class="gzrt-arc" d="M17.5 6.2l5 1.6-1.9 4.9" fill="none" stroke="#b4392c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  var css = [
    '.gzrt { display: none; }',
    '@media ' + Q + ' {',
    '  .gzrt { display: flex; position: fixed; inset: 0; z-index: 2147483000; align-items: center; justify-content: center;',
    '    font-family: "GZ Serif", "Songti SC", "STSong", "Noto Serif SC", serif; color: #1d1b18; text-align: center;',
    '    -webkit-user-select: none; user-select: none; touch-action: none; }',
    '  .gzrt-a { background: #f3eee3; }',
    '  .gzrt-b { background: rgba(243, 238, 227, 0.55); -webkit-backdrop-filter: blur(6px) saturate(.9); backdrop-filter: blur(6px) saturate(.9); }',
    '  .gzrt-card { display: flex; flex-direction: column; align-items: center; }',
    '  .gzrt-b .gzrt-card { width: 300px; padding: 20px 22px 22px; border-radius: 22px; background: #fffdf8;',
    '    box-shadow: 0 0 0 1px rgba(29, 27, 24, .08), 0 20px 46px rgba(29, 27, 24, .28); }',
    '  .gzrt-ph { width: 92px; height: 92px; overflow: visible; }',
    '  .gzrt-b .gzrt-ph { width: 76px; height: 76px; }',
    '  .gzrt-turn { transform-box: view-box; transform-origin: 32px 32px; animation: gzrtTurn 2.6s cubic-bezier(.6,0,.3,1) infinite; }',
    '  .gzrt-arc { animation: gzrtArc 2.6s ease infinite; }',
    '  .gzrt h2 { margin: 14px 0 0; font-size: 21px; font-weight: 700; letter-spacing: .08em; }',
    '  .gzrt p { margin: 8px 0 0; font-size: 14px; line-height: 1.6; color: #6a6358; letter-spacing: .04em; }',
    '}',
    '@keyframes gzrtTurn { 0%, 18% { transform: rotate(-90deg); } 55%, 100% { transform: rotate(0deg); } }',
    '@keyframes gzrtArc { 0%, 18% { opacity: 0; } 30%, 60% { opacity: 1; } 80%, 100% { opacity: 0; } }',
    '@media (prefers-reduced-motion: reduce) { .gzrt-turn, .gzrt-arc { animation: none; } }'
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
      '<h2>请把手机竖过来</h2>' +
      '<p>拱猪是照竖屏排的牌桌<br>竖着拿，牌更大、看得更清楚</p></div>';
    // 挡住下面的点击，免得横着误点出牌
    ['click', 'touchstart', 'pointerdown'].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
    document.body.appendChild(el);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
