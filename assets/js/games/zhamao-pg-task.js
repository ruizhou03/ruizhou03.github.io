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
/* 2026-12-26 打磨（照拱猪任务页，不照搬）：
 *  · 「对局 / 成就」切换键放大，摆在一条两头带细线的小标题里，滚动时贴在顶上；红数字挂在键的右上角，不压字
 *  · 每条：左边一张小图 | 名字，下一行奖励 + 进度条 | 右边按键；条与条之间不画线，靠留白
 *  · 领过的：小图、奖励淡下去 */
.zmp.is-v-task{--tkh:clamp(64px,8.6vh,76px)}
.zmp.is-v-task .zmp-vb.zmp-card{display:flex;flex-direction:column;min-height:calc(var(--tkh) * 6 + 72px);padding-bottom:calc(env(safe-area-inset-bottom,0px) + 28px)}
.zmp.is-v-task .zmp-vb [data-zbcard],.zmp.is-v-task .zmp-vb .zb-pane{display:contents}
.zmp.is-v-task .zmp-vb .zb-pane[hidden],.zmp.is-v-task .zmp-vb .zmp-task.zb-off{display:none}
.zmp.is-v-task .zmp-vb .zmp-h2.zmp-h2{position:sticky;top:0;z-index:2;order:0;display:flex;align-items:center;gap:14px;margin:0 -2px 4px;padding:14px 0 8px;background:#fffdf8}
.zmp.is-v-task .zmp-vb .zmp-h2::before,.zmp.is-v-task .zmp-vb .zmp-h2::after{content:'';flex:1;height:1px;background:#ded3c0}
.zmp.is-v-task .zmp-vb .zmp-h2 .zb-tktabs{margin:0;padding:2px}
.zmp.is-v-task .zmp-vb .zmp-h2 .zb-tktabs button{padding:8px 22px;font-size:15px;letter-spacing:.06em}
.zmp.is-v-task .zmp-vb .zmp-h2 .zb-tktabs i{top:-8px;right:2px}
.zmp.is-v-task .zmp-vb .zmp-task.zb-tkr{min-height:var(--tkh);box-sizing:border-box;margin:0;padding:6px 0;border:0;gap:10px;color:#1d1b18}
.zb-tkr .nm{flex:1;display:grid;grid-template-columns:48px auto 1fr;align-items:center;justify-items:start;gap:5px 0;min-width:0}
.zb-tkr .ti{display:grid;place-items:center;grid-row:1/3;width:44px;height:44px;transition:opacity .2s,filter .2s}
.zb-tkr .ti svg{display:block;width:100%;height:100%;overflow:visible}
.zb-tkr .t{grid-column:2/4;padding-left:4px;font:700 16px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;white-space:nowrap;transition:color .2s}
.zb-tkr .t .zb-sub{margin-left:8px;font-size:12.5px;font-weight:600;color:#8a8273}
.zmp.is-v-task .zb-tkr .nm>b{grid-column:2;margin:0;padding-left:4px;font-size:15px;color:#a57a1f}
.zmp.is-v-task .zb-tkr .nm>b .zmw-fish{width:24px;height:15px}
.zb-tkr .pr{grid-column:3;display:flex;align-items:center;gap:6px;width:100%;max-width:128px;padding-left:12px;box-sizing:border-box}
.zb-tkr .br{flex:1;height:6px;border-radius:3px;background:#ece4d5;overflow:hidden}
.zb-tkr .br i{display:block;height:100%;border-radius:3px;background:#b4392c}
.zb-tkr .pr small{flex:none;font:700 12px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:lining-nums;color:#8a8273}
.zb-tkr.is-got .ti{opacity:.45;filter:grayscale(.6)}
.zb-tkr.is-got .t{color:#8a8273}
.zmp.is-v-task .zb-tkr.is-got .nm>b{color:#b5a98f}
.zb-tkr.is-got .nm>b .zmw-fish{opacity:.5}
/* 右边按键（2026-12-26 用户：去完成 / 领取 / 已领取 不管哪种状态都一样大）：定宽定高，字居中 */
.zmp.is-v-task .zb-tkr>:is(button,em){flex:none;display:inline-flex;align-items:center;justify-content:center;width:5.6em;min-width:0;height:36px;padding:0;box-sizing:border-box;font-size:14px;line-height:1;white-space:nowrap}
@media (max-width:350px){.zb-tkr .br{display:none}.zb-tkr .t{font-size:15px;white-space:normal;line-height:1.25}.zmp.is-v-task .zb-tkr>:is(button,em){width:5em}.zmp.is-v-task .zmp-vb .zmp-h2 .zb-tktabs button{padding:7px 16px}}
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
  /* 每条左边的小图（2026-12-26）：用牌桌上的东西画——打满 N 局 = 手里 N 张牌背，联机 = 两只猫头，第一名 = 金奖牌（和拱猪共用那枚），
   * 逗猫棒 / 作废 = 那张牌，九人桌 = 一圈九个座，组队 = 并肩两只猫，今日首胜 = 金杯 */
  const TKI = (() => {
    const ART = () => root.ZhamaoArt, INK = '#1d1b18', sv = (h) => '<svg viewBox="0 0 44 44" aria-hidden="true">' + h + '</svg>';
    const nest = (svg, x, y, w, h) => svg.replace('<svg ', '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" ');
    const back = (r, oy, w) => '<g transform="rotate(' + r + ' 22 ' + oy + ')">' + nest(ART().BACK, 22 - w / 2, oy - 40, w, w * 1.4) + '</g>';
    const fan = (n, a, w) => sv(Array.from({ length: n }, (_, i) => back(((i - (n - 1) / 2) * a).toFixed(1), 42, w)).join(''));
    const face = (k) => { const T = ART().TONE[k]; return sv('<g transform="rotate(-8 22 22)"><rect x="9" y="3.5" width="26" height="36.5" rx="4" fill="' + T.bg + '" stroke="' + INK + '" stroke-width="1.6"/>' + nest(ART().face(k), 10, 8, 24, 24) + '<path d="M9.8 33h24.4v3.2a3.2 3.2 0 0 1-3.2 3.2H13a3.2 3.2 0 0 1-3.2-3.2Z" fill="' + T.band + '"/></g>'); };
    let cid = 0;
    const head = (cx, cy, r, fur, bg, o) => { const id = 'zbtk' + (++cid); return '<clipPath id="' + id + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 0.8) + '"/></clipPath><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + bg + '"/><g clip-path="url(#' + id + ')">' + ART().catHead(cx, cy + r * 0.2, r / 27, fur, o) + '</g><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + INK + '" stroke-width="1.5"/>'; };
    const IC = {
      g1: () => fan(1, 0, 19), games: () => fan(3, 15, 17), g10: () => fan(6, 9, 15),
      online: () => sv(head(15, 16, 11, '#f0a35e', '#f6e9c6') + head(29, 28, 11, '#9aa3ad', '#fbe3dc')),
      win: () => (root.GZIC ? root.GZIC.rank(0, '-6 -4 40 40') : ''),
      defuse: () => face('defuse'), nope: () => face('nope'),
      nine: () => sv('<ellipse cx="22" cy="23" rx="13" ry="11" fill="#3f7a52" stroke="' + INK + '" stroke-width="1.6"/><ellipse cx="22" cy="23" rx="9" ry="7.2" fill="none" stroke="#6fa07d" stroke-width="1.1"/>' +
        Array.from({ length: 9 }, (_, i) => { const t = Math.PI / 2 + (i * 2 * Math.PI) / 9; return '<circle cx="' + (22 + 18 * Math.cos(t)).toFixed(1) + '" cy="' + (23 + 16 * Math.sin(t)).toFixed(1) + '" r="3.1" fill="' + (i ? '#fffdf8' : '#f0a35e') + '" stroke="' + INK + '" stroke-width="1.3"/>'; }).join('')),
      teamw: () => sv(head(13.5, 27, 10.5, '#f0a35e', '#f6e9c6', { eyes: 'happy' }) + head(30.5, 27, 10.5, '#5a5a62', '#e3ecf3', { eyes: 'happy', ear: '#f2a0a0' }) + '<path d="M22 14c-4.6-3-6-5.2-6-7.2a3 3 0 0 1 6-1.2 3 3 0 0 1 6 1.2c0 2-1.4 4.2-6 7.2Z" fill="#c8463a" stroke="' + INK + '" stroke-width="1.3"/>'),
      fw: () => sv('<path d="M13 6h18v9.5a9 9 0 0 1-18 0Z" fill="#f3d480" stroke="#a97a2e" stroke-width="1.7" stroke-linejoin="round"/><path d="M13 9H8.5a4.5 4.5 0 0 0 5 6.5M31 9h4.5a4.5 4.5 0 0 1-5 6.5" fill="none" stroke="#a97a2e" stroke-width="1.7"/><path d="M20 24.3h4v6h-4Z" fill="#cf9636"/><rect x="14" y="30" width="16" height="6.5" rx="2" fill="#cf9636" stroke="#a97a2e" stroke-width="1.5"/>' +
        '<g transform="translate(22 15) scale(.6)" fill="#a97a2e"><ellipse cx="0" cy="2.5" rx="4.6" ry="3.8"/><circle cx="-5.2" cy="-2.6" r="1.9"/><circle cx="-1.8" cy="-5.4" r="1.9"/><circle cx="1.8" cy="-5.4" r="1.9"/><circle cx="5.2" cy="-2.6" r="1.9"/></g>'),
    };
    return (k) => { try { return IC[k] && ART() ? IC[k]() : ''; } catch (_) { return ''; } };
  })();
  // 任务表照 zhamao-beta.js TASKS 的名字认（行是内测那边画的，没带键）：名字 → [键, 要几次]
  const TK = { '打满 1 局': ['g1', 1], '打满 3 局': ['games', 3], '打满 10 局': ['g10', 10], '联机对战 1 局': ['online', 1], '拿 1 次第一名': ['win', 1], '用逗猫棒拆 1 只炸弹猫': ['defuse', 1], '打出 1 张作废': ['nope', 1], '打 1 局九人桌': ['nine', 1], '组队赢 1 局': ['teamw', 1], '单机首胜': ['fw', 1], '今日首胜': ['fw', 1] /* 旧名：缓存里还是旧的档案文件时用 */ };
  const SEQ = ['fw', 'g1', 'games', 'g10', 'online', 'win', 'defuse', 'nope', 'nine', 'teamw'];
  /* 每栏里排先后：可领取 → 没做完 → 领过了。次序在打开档案时定下（open 清掉），刚领完的留在原位变灰，下次打开再沉下去（照拱猪：连着领时按键不乱跳） */
  let ord = {};
  function open() { ord = {}; }
  // 把内测那边画的一行（名字<b>鱼+数</b> | 按键）改成整页的样子：小图 | 名字 / 奖励 + 进度条 | 按键。按键原样留着（领取的点击还走原来那套）
  function dress(row) {
    const sp = row.firstElementChild; if (!sp || sp.tagName !== 'SPAN') return;
    const b = sp.querySelector(':scope > b'), sub = sp.querySelector(':scope > .zb-sub');
    let name = ''; sp.childNodes.forEach((n) => { if (n.nodeType === 3) name += n.textContent; });
    name = name.trim();
    let v = null; const m = /^(.*?)（(\d+)\/(\d+)）$/.exec(name); if (m) { name = m[1]; v = +m[2]; }
    const t = TK[name] || ['', 1], k = t[0], goal = t[1], right = row.lastElementChild;
    const got = !!right && right !== sp && (right.tagName === 'EM' || right.classList.contains('zb-adb'));
    const ready = !got && row.classList.contains('is-ready');
    if (v == null) v = got || ready ? goal : 0;
    const tier = ready ? 0 : got ? 3 : 1;
    if (k && !(k in ord)) ord[k] = tier;
    const nm = document.createElement('span'); nm.className = 'nm';
    nm.innerHTML = '<i class="ti">' + TKI(k) + '</i><span class="t"></span>';
    nm.querySelector('.t').textContent = name; if (sub) nm.querySelector('.t').appendChild(sub);
    if (b) nm.appendChild(b);
    if (goal > 1 && !got) nm.insertAdjacentHTML('beforeend', '<span class="pr"><span class="br"><i style="width:' + Math.round(Math.min(1, v / goal) * 100) + '%"></i></span><small>' + Math.min(v, goal) + ' / ' + goal + '</small></span>');
    sp.replaceWith(nm);
    row.classList.add('zb-tkr'); row.classList.toggle('is-got', got); row.dataset.tkd = '1';
    if (k) { row.dataset.tk = k; row.style.order = (k in ord ? ord[k] : tier) * 20 + 1 + SEQ.indexOf(k); }
  }
  // 领完一条（按键当场变「已领取」）：那一行跟着变灰，位置不动
  function regot(row) {
    const right = row.lastElementChild, got = !!right && (right.tagName === 'EM' || right.classList.contains('zb-adb'));
    if (got !== row.classList.contains('is-got')) { row.classList.toggle('is-got', got); if (got) { row.classList.remove('is-ready'); const pr = row.querySelector('.pr'); if (pr) pr.remove(); } }
  }
  // 任务页：内测任务行插进来 / 领了一样以后，景里的「今日 x / n」和坡上的爪印跟着对（两栏都算）
  function after(K) {
    const body = K.body(); if (K.view() !== 'task' || !body) return;
    const vb = body.querySelector('.zmp-vb');
    if (vb) {
      vb.querySelectorAll('.zmp-task').forEach((r) => (r.dataset.tkd ? regot(r) : dress(r)));
      // 今日首胜（档案那边画、在任务表外面）：算进「成就」栏，只在看「成就」时露出来
      const fw = vb.querySelector(':scope > .zmp-task[data-tk="fw"]'), pa = vb.querySelector('.zb-pane[data-zbpane="a"]');
      if (fw && pa) {
        if (fw.classList.contains('zb-off') !== pa.hidden) fw.classList.toggle('zb-off', pa.hidden);
        const tab = vb.querySelector('[data-zbtab="a"]'), fr = fw.classList.contains('is-ready') && !fw.classList.contains('is-got');
        if (tab && fr && !tab.dataset.fw) {   // 「成就」键上的红数字把首胜也算上
          tab.dataset.fw = '1'; let i = tab.querySelector('i'); if (!i) { i = document.createElement('i'); tab.appendChild(i); }
          i.textContent = String((parseInt(i.textContent, 10) || 0) + 1);
        }
      }
    }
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
  root.ZhamaoPages.task = { html, after, open };
})(window);
