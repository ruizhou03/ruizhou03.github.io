/* 百变小咪 · 档案拆页「签到」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套 */
(function (root) {
  'use strict';
  const CSS = `
.zsc-fish .zmw-fish{width:58px;height:36px;display:block;filter:drop-shadow(0 3px 2px rgba(29,27,24,.15))}
.zmp-go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:50px;margin:22px auto 0;border-radius:999px;border:1.5px solid #1d1b18;background:#b4392c;color:#fffdf8;font:700 17px/1 ZM Serif,'Songti SC',serif;letter-spacing:.08em;box-shadow:0 3px 0 #1d1b18;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zmp-go i{display:inline-flex;align-items:center;gap:4px;font:700 16px ZM Num,ZM Serif,Georgia,serif;font-style:normal;letter-spacing:0}
.zmp-go .zmw-fish{width:28px;height:17px}
.zmp-go:active{transform:translateY(3px);box-shadow:none}
.zmp-go.is-done{background:#f3eee3;color:#6a6358;border-color:#d9cfbd;box-shadow:none;font-size:15px;cursor:default}
.zmp-go.is-done svg{width:18px;height:18px}
.zmp.is-v-sign [data-zbcard]{display:none}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  function html(p, K) {
    once();
    const { W, MD, esc, fmt, sign, MODES, ring, medal, seriesState, calHtml, fwHtml, ledHtml, ledItems, dayKey, localToday, ZMCAL, scene, trail, sec, OKI, YARN, PAW, shown } = K;
    const led = K.led(), FISH = W().FISH;
    const cal = ZMCAL && p.cal ? calHtml(p) : null, st = cal ? cal.streak : p.checkin.streak, done = !!p.checkin.today;
    const cyc = (p.cal && p.cal.cycle) || p.checkin.cycle, amt = cyc[((st % 7) + 7) % 7];
    const r = done ? (((st - 1) % 7) + 7) % 7 + 1 : ((st % 7) + 7) % 7;   // 这一轮七天里走到第几格
    const T7 = trail(7, 20, 80, 82, 64), P = [[6, 85]].concat(T7, [[92, 59]]);
    const dots = T7.map(([x, y], i) => ({ x, y, c: i < r ? 'on' : (!done && i === r ? 'nx' : '') }));
    const pin = r ? { x: T7[r - 1][0], y: T7[r - 1][1] } : { x: 8, y: 87 };
    const week = cal ? '<div class="zmp-week zmp-cal" aria-label="本月签到">' + cal.grid + '</div>' : '<div class="zmp-week">' + cyc.map((a, i) => '<span class="zmp-day' + (i < r ? ' is-done' : '') + '">' + FISH + a + '</span>').join('') + '</div>';
    return '<div class="zmp-in zmp-v">' + scene({ pre: '连签', big: st, unit: '天', pts: P, dots, pin, end: { x: 92, y: 60, h: '<span class="zsc-fish">' + FISH + '</span>' } }) +
      '<div class="zmp-vb">' + week + (done ? '<div class="zmp-go is-done">' + OKI + '今天已签到</div>' : '<button type="button" class="zmp-go" data-ckgo>签到<i>' + FISH + '+' + fmt(amt) + '</i></button>') + '</div></div>';
  }
  // 底下那颗「签到 +N」：点的是月历里今天那格（同一套签到、鱼游进顶栏余额），这颗当场换成「今天已签到」
  function click(e, K) {
    const cg = e.target.closest('[data-ckgo]');
    if (!cg) return false;
    const cell = K.body().querySelector('.zmp-week [data-ck]');
    if (cell) { cg.outerHTML = '<div class="zmp-go is-done">' + K.OKI + '今天已签到</div>'; K.checkinNow(cell); }
    return true;
  }
  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.sign = { html, click };
})(window);
