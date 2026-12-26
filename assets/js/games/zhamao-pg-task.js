/* 百变小咪 · 档案拆页「任务」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套 */
(function (root) {
  'use strict';
  const CSS = `
.zsc-yarn svg{width:40px;height:40px;display:block}
.zmp.is-v-task .zmp-vb .zmp-h2 .zb-tktabs{margin:0 auto}
.zmp.is-v-task .zmp-vb .zmp-h2{justify-content:center;margin:0 0 6px;padding:0;border:0;min-height:0}
.zmp.is-v-task .zmp-vb .zmp-task{margin-top:0;border-radius:0;border:0;border-bottom:1px solid #ebe3d4;background:none;padding:14px 2px;box-shadow:none}
.zmp.is-v-task .zmp-vb .zmp-task.is-ready{background:none}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  function scene0(done, n, K) {
    const { scene, trail, YARN } = K;
    const N = Math.max(n, 3), T = trail(N, 18, 82, 82, 64), P = [[6, 85]].concat(T, [[92, 59]]);
    const dots = T.map(([x, y], i) => ({ x, y, c: i < done ? 'on' : i === done && n ? 'nx' : '' }));
    const pin = done ? { x: T[done - 1][0], y: T[done - 1][1] } : { x: 8, y: 87 };
    return scene({ pre: '今日', big: done, unit: '/ ' + n, pts: P, dots, pin, end: { x: 92, y: 60, h: '<span class="zsc-yarn">' + YARN + '</span>' } }).replace('<div class="zsc">', '<div class="zsc" data-tsig="' + done + '/' + n + '">');
  }
  // 任务页：内测任务行插进来 / 领了一样以后，景里的「今日 x / n」和坡上的爪印跟着对（两栏都算）
  function after(K) {
    const body = K.body(); if (K.view() !== 'task' || !body) return;
    const sc = body.querySelector('.zsc[data-tsig]'), rows = body.querySelectorAll('.zmp-vb .zmp-task');
    if (!sc || !rows.length) return;
    let done = 0; rows.forEach((r) => { if (r.querySelector('em')) done++; });
    const sig = done + '/' + rows.length;
    if (sc.dataset.tsig === sig) return;
    const t = document.createElement('template'); t.innerHTML = scene0(done, rows.length, K); sc.replaceWith(t.content.firstChild);
  }
  function html(p, K) {
    once();
    const { W, MD, esc, fmt, sign, MODES, ring, medal, seriesState, calHtml, fwHtml, ledHtml, ledItems, dayKey, localToday, ZMCAL, scene, trail, sec, OKI, YARN, PAW, shown } = K;
    const led = K.led(), FISH = W().FISH;
    // 景里的数（今日 领了几样 / 一共几样）等内测任务行插进来以后照着行数补（taskScene）
    return '<div class="zmp-in zmp-v">' + scene0(0, 0, K) + '<div class="zmp-vb zmp-card"><div class="zmp-week" hidden></div><div class="zmp-h zmp-h2"></div>' + fwHtml(p) + '</div></div>';
  }
  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.task = { html, after };
})(window);
