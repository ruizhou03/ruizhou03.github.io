/* 百变小咪 · 档案拆页「流水」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套 */
(function (root) {
  'use strict';
  const CSS = `
.zmp-v .zmp-led li{padding:10px 0}
.zmv-rg{display:flex;width:max-content;margin:2px auto 4px;padding:3px;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8}
.zmv-rg button{border:0;background:none;padding:7px 15px;border-radius:999px;font:600 14px/1 ZM Serif,'Songti SC',serif;color:#6a6358;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zmv-rg button.on{background:#1d1b18;color:#fffdf8}
.zmv-cats{display:grid;gap:12px}
.zmv-cats div{display:grid;grid-template-columns:3.2em minmax(0,1fr) auto;gap:12px;align-items:center;font:700 15px ZM Serif,'Songti SC',serif}
.zmv-cats i{height:8px;border-radius:4px;background:#f1ebe0;overflow:hidden}
.zmv-cats u{display:block;height:100%;border-radius:4px;background:#3f7a52}
.zmv-cats u.dn{background:#b4392c}
.zmv-cats b{min-width:4.5em;text-align:right;font:700 15px ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zmv-cats b.up{color:#3f7a52}.zmv-cats b.dn{color:#b4392c}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  // ?zmmn=b 流水页的时间段（照拱猪）：今天 / 近 7 天 / 近 30 天 / 全部；明细也只列这段时间里的
  const RANGES = [['d1', '今天', '今天', 1], ['d7', '7 天', '近 7 天', 7], ['d30', '30 天', '近 30 天', 30], ['all', '全部', '全部', 0]];
  let range = 'd7';
  const rangeFrom = (k) => { const R = RANGES.find((r) => r[0] === k); if (!R || !R[3]) return 0; const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (R[3] - 1)); return d.getTime(); };
  const LCATS = [['game', '对局'], ['sign', '签到'], ['task', '任务'], ['medal', '勋章'], ['relief', '救济'], ['other', '其他']];
  const LCAT = { ticket: 'game', win: 'game', online: 'game', penalty: 'game', refund: 'game', item: 'game', x2: 'game', checkin: 'sign', mkup: 'sign', task: 'task', firstwin: 'task', badge: 'medal', broke1: 'relief', relief: 'relief' };

  function html(p, K) {
    once();
    const { W, MD, esc, fmt, sign, MODES, ring, medal, seriesState, calHtml, fwHtml, ledHtml, ledItems, dayKey, localToday, ZMCAL, scene, trail, sec, OKI, YARN, PAW, shown } = K;
    const led = K.led(), FISH = W().FISH;
    // 2026-12-26 用户：照拱猪分「今天 / 7 天 / 30 天 / 全部」。坡线横轴是时间：今天 = 0:00 到现在、动一笔拐一下；其余 = 每天收盘余额（没动的日子照样占一格）
    const R = RANGES.find((r) => r[0] === range) || RANGES[1], from = rangeFrom(R[0]);
    const asc = (led.all.length ? led.all : (p.ledger || [])).filter((x) => (x.at || 0) >= from).sort((a, b) => (a.at || 0) - (b.at || 0));
    const net = asc.reduce((a, x) => a + (Number(x.d) || 0), 0), now = shown(p.bal);
    const start = asc.length ? (Number(asc[0].bal) || 0) - (Number(asc[0].d) || 0) : now;
    let vs = [];
    if (R[0] === 'd1') {
      const t0 = from, span = Math.max(1, Date.now() - t0);
      vs = [[0, start]].concat(asc.map((x) => [Math.min(1, ((x.at || 0) - t0) / span), Number(x.bal) || 0]), [[1, now]]);   // 手机钟比服务器慢：刚记的那笔时间在「现在」之后，别画出坡外（照拱猪刁钻测试第十轮 88 条）
    } else {
      const day0 = new Date(R[3] ? from : (asc.length ? asc[0].at : Date.now())); day0.setHours(0, 0, 0, 0);
      const days = Math.max(1, Math.round((new Date().setHours(0, 0, 0, 0) - day0.getTime()) / 864e5) + 1);
      let v = start, k = 0;
      for (let d = 0; d < days; d++) {
        const end = day0.getTime() + (d + 1) * 864e5;
        while (k < asc.length && (asc[k].at || 0) < end) { v = Number(asc[k].bal) || v; k++; }
        vs.push([days > 1 ? d / (days - 1) : 1, d === days - 1 ? now : v]);
      }
      if (vs.length === 1) vs.unshift([0, start]);
    }
    const mx = Math.max(...vs.map((q) => q[1])), mn = Math.min(...vs.map((q) => q[1]));
    const P = vs.map(([x, v]) => [6 + x * 82, mx === mn ? 76 : 84 - ((v - mn) / (mx - mn)) * 22]), pin = { x: P[P.length - 1][0], y: P[P.length - 1][1] };
    // 收支：各类加起来 = 上面那个增减
    const cats = {}; asc.forEach((x) => { const c = LCAT[x.why] || 'other'; cats[c] = (cats[c] || 0) + (Number(x.d) || 0); });
    const cl = LCATS.filter(([k]) => cats[k]).map(([k, nm]) => [k, nm, cats[k]]).sort((a, b) => b[2] - a[2]);
    const cmax = Math.max(1, ...cl.map((c) => Math.abs(c[2])));
    const catH = cl.length ? sec('收支') + '<div class="zmv-cats">' + cl.map(([k, nm, n]) => '<div><span>' + nm + '</span><i><u class="' + (n < 0 ? 'dn' : '') + '" style="width:' + Math.max(4, Math.round(Math.abs(n) / cmax * 100)) + '%"></u></i><b class="' + (n > 0 ? 'up' : n < 0 ? 'dn' : '') + '">' + sign(n) + '</b></div>').join('') + '</div>' : '';
    return '<div class="zmp-in zmp-v">' + scene({ big: '<span class="zsc-bal" style="--n:' + Math.max(6, fmt(now).length) + '">' + FISH + '<b data-num>' + fmt(now) + '</b></span>', sub: R[2] + ' <b class="' + (net > 0 ? 'up' : net < 0 ? 'dn' : '') + '">' + sign(net) + '</b>', pts: P, pin, dots: [] }) +
      '<div class="zmp-vb"><div class="zmv-rg" role="tablist">' + RANGES.map(([k, t]) => '<button type="button" role="tab" data-lgr="' + k + '" aria-selected="' + (k === R[0]) + '"' + (k === R[0] ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>' +
      catH + sec('明细') + '<div data-led>' + ledHtml() + '</div></div></div>';
  }
  function click(e, K) {
    const b = e.target.closest('[data-lgr]');
    if (!b) return false;
    range = b.dataset.lgr; K.resetLedShow(); K.repaint();
    return true;
  }
  /* 头上的增减、收支、坡线要这段时间的流水都在手里才算得对：服务器一次只给 100 条，一天打十来局的人连「近 7 天」都不够 →
   * 手里最早的一条还没到这段时间的头，就接着要（2026-12-27 刁钻测试第三十一轮；照战绩页 fetchMore）。
   * 服务器一共只留 300 条，更早的要不来：上线前要定「30 天」「全部」不够时怎么写 */
  let busy = false, stop = false;
  function after(K) {
    const led = K.led(), W = K.W();
    if (busy || stop || !led.more || !W.ledger || !led.all.length || led.all.reduce((a, x) => Math.min(a, x.at || 0), Infinity) < rangeFrom(range)) return;
    busy = true;
    W.ledger(led.all.length).then((r) => {
      const seen = new Set(led.all.map((x) => x.at + x.why + x.d));
      led.all = led.all.concat((r.ledger || []).filter((x) => !seen.has(x.at + x.why + x.d)));
      led.more = !!r.more;
    }).catch(() => { stop = true; }).then(() => { busy = false; K.repaint(); });
  }
  const open = () => { range = 'd7'; stop = false; };   // 每次打开都从近 7 天看起（拱猪：头一天用的人看「今天」）
  const from = () => rangeFrom(range);
  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.led = { html, click, after, open, from };
})(window);
