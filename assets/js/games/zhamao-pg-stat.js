/* 百变小咪 · 档案拆页「战绩」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套 */
(function (root) {
  'use strict';
  const CSS = `
.zmp-v .zmp-rings{gap:6px}
.zmp-v .zmp-ring svg{width:min(76px,100%);max-width:none;display:block;margin:0 auto}
.zmp-v .zmp-ring b{margin-top:4px;font-size:13.5px;white-space:nowrap}
.zmp-v .zmp-ring b small{margin-left:2px}
.zmv-sum{display:grid;grid-template-columns:repeat(3,1fr);text-align:center}
.zmv-sum span{display:flex;flex-direction:column;gap:6px;font:600 13px ZM Serif,'Songti SC',serif;color:#6a6358}
.zmv-sum span+span{border-left:1px solid #e6dccb}
.zmv-sum b{font:800 24px/1 ZM Num,ZM Serif,Georgia,serif;color:#1d1b18}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  function html(p, K) {
    once();
    const { W, MD, esc, fmt, sign, MODES, ring, medal, seriesState, calHtml, fwHtml, ledHtml, ledItems, dayKey, localToday, ZMCAL, scene, trail, sec, OKI, YARN, PAW, shown } = K;
    const led = K.led(), FISH = W().FISH;
    let G = 0, Wn = 0; MODES.forEach(([k]) => { G += p.modes[k].g; Wn += p.modes[k].w; });
    // 坡线 = 最近 12 局一路走来（第一名 / 赢了往上，其余往下），我的头像立在最近一局
    const games = ledItems(p.ledger || []).filter((it) => it.game && it.res).slice(0, 12).reverse();
    let P, dots = [], pin;
    if (games.length > 1) {
      let y = 0; const ys = games.map((it) => (y += (it.res.won || it.res.rank === 1) ? -1 : 0.6));
      const mx = Math.max(0, ...ys), mn = Math.min(0, ...ys), n = games.length;
      P = ys.map((v, i) => [10 + (i / (n - 1)) * 78, 62 + ((v - mn) / (mx - mn || 1)) * 22]);
      dots = P.map(([x, yy], i) => ({ x, y: yy, c: games[i].res.won || games[i].res.rank === 1 ? 'on' : '' }));
      pin = { x: P[n - 1][0], y: P[n - 1][1] };
      P = [[4, P[0][1] + 2]].concat(P, [[94, P[n - 1][1]]]);
    } else { P = [[6, 85]].concat(trail(6, 22, 86, 82, 64)); dots = trail(6, 22, 86, 82, 64).map(([x, y]) => ({ x, y })); pin = { x: 8, y: 87 }; }
    const rate = G ? Math.round((Wn / G) * 100) + '%' : '—';
    return '<div class="zmp-in zmp-v">' + scene({ big: G, unit: '局', sub: G ? '赢了 ' + Wn + ' 局' : '打完一局，这里就有了', pts: P, dots, pin }) +
      '<div class="zmp-vb">' + sec('玩法') + '<div class="zmp-rings">' + MODES.map(([k, name, c]) => '<div class="zmp-ring">' + ring(p.modes[k].w, p.modes[k].g, c) + '<b>' + name + '<small>' + p.modes[k].g + '局</small></b></div>').join('') + '</div>' +
      sec('合计') + '<div class="zmv-sum"><span><b>' + G + '</b>局数</span><span><b>' + Wn + '</b>赢</span><span><b>' + rate + '</b>胜率</span></div></div></div>';
  }
  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.stat = { html };
})(window);
