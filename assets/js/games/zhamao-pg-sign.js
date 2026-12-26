/* 百变小咪 · 档案拆页「签到」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套
 *
 * 2026-12-26 打磨（用户：签到别做成一上一下，会觉得一下奖励多、一下奖励少；平平往上走可以，拱猪就是这样）：
 *  · 奖励改爬坡（服务器 ladder: 1）：第 1–6 天每天多 100（500→1,000），第 7 天起天天 1,000，不再回到 500；月历里的数一路不往下掉，也不再给某几格描金
 *  · 坡尽头的小鱼干换成一罐小鱼干罐头：连签走到 7 的倍数那天签完，罐头轻轻晃，点了才开（拉环掀盖、小鱼干一条条游进顶栏余额）；
 *    没走到点它 = 冒个小气泡看里面有多少；开过 = 盖子掀着、罐里空了。照拱猪的签到宝箱（gongzhu-chest.js），画成百变小咪自己的东西
 *  · 老服务器（没带 ladder / box）照旧：七格一轮、坡尽头是一条小鱼干 */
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
.zsg-can{position:relative;display:block;width:50px;height:54px;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transform-origin:50% 100%}
.zsg-can svg{width:100%;height:100%;display:block;overflow:visible;filter:drop-shadow(0 3px 2px rgba(29,27,24,.16))}
.zsg-can .lid{transform-box:fill-box;transform-origin:100% 100%;transition:transform .32s cubic-bezier(.3,1.4,.5,1)}
.zsg-can .in{opacity:0}
.zsg-can.is-ready{animation:zsgWob 2.4s ease-in-out infinite}
.zsg-can.is-ready::before{content:'';position:absolute;left:50%;top:58%;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:radial-gradient(closest-side,rgba(233,185,73,.42),rgba(233,185,73,0));animation:zsgGlow 2.4s ease-in-out infinite;pointer-events:none}
.zsg-can.is-open .lid,.zsg-can.is-pop .lid{transform:translate(3px,-15px) rotate(26deg)}
.zsg-can.is-open .in,.zsg-can.is-pop .in{opacity:1}
.zsg-can.is-pop{animation:zsgPop .36s cubic-bezier(.3,1.5,.5,1)}
.zsg-can:active:not(.is-open){transform:scale(.94)}
@keyframes zsgWob{0%,62%,100%{transform:rotate(0)}68%{transform:rotate(-7deg)}74%{transform:rotate(6deg)}80%{transform:rotate(-4deg)}86%{transform:rotate(2deg)}}
@keyframes zsgGlow{0%,100%{opacity:.55;transform:scale(.9)}50%{opacity:1;transform:scale(1.05)}}
@keyframes zsgPop{0%{transform:scale(1)}35%{transform:scale(.88,1.08)}100%{transform:scale(1)}}
.zsg-tip{position:absolute;right:-4px;bottom:calc(100% + 6px);display:flex;align-items:center;gap:3px;padding:5px 9px 5px 6px;border-radius:999px;background:#fffdf8;border:1.5px solid #1d1b18;box-shadow:0 2px 0 #1d1b18;font:700 13px/1 ZM Num,ZM Serif,Georgia,serif;color:#1d1b18;white-space:nowrap;pointer-events:none;animation:zsgTip 1.8s ease both}
.zsg-tip .zmw-fish{width:20px;height:12px}
@keyframes zsgTip{0%{opacity:0;transform:translateY(4px) scale(.9)}12%,80%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-3px)}}
@media (prefers-reduced-motion:reduce){.zsg-can.is-ready,.zsg-can.is-ready::before,.zsg-can.is-pop{animation:none}.zsg-can .lid{transition:none}}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  /* 小鱼干罐头：米白罐身、红标签上一条小鱼干、银盖带拉环。.lid 掀开（绕右边沿转），.in 是罐口里露出的暗色 + 空了 */
  const CAN = '<svg viewBox="0 0 56 60" aria-hidden="true">' +
    '<path d="M6 22v28c0 4.4 9.8 8 22 8s22-3.6 22-8V22" fill="#f3ece0" stroke="#1d1b18" stroke-width="1.8"/>' +
    '<path d="M6 30c0 4.4 9.8 8 22 8s22-3.6 22-8v14c0 4.4-9.8 8-22 8S6 48.4 6 44Z" fill="#b4392c" stroke="#1d1b18" stroke-width="1.5"/>' +
    '<g transform="translate(17 38) scale(.7)"><path d="M3 10c4-6 11-8 17-6 3 1 5 3 6 6-1 3-3 5-6 6-6 2-13 0-17-6Z" fill="#e9b949" stroke="#1d1b18" stroke-width="1.8" stroke-linejoin="round"/><path d="M25 10l5-5v10Z" fill="#e9b949" stroke="#1d1b18" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.5" cy="9" r="1.4" fill="#1d1b18"/></g>' +
    '<g class="in"><ellipse cx="28" cy="22" rx="22" ry="8" fill="#5d4a3a" stroke="#1d1b18" stroke-width="1.8"/><ellipse cx="28" cy="23.5" rx="17" ry="5" fill="#463628"/></g>' +
    '<g class="lid"><ellipse cx="28" cy="22" rx="22" ry="8" fill="#e6e1d8" stroke="#1d1b18" stroke-width="1.8"/><ellipse cx="28" cy="22" rx="16.5" ry="5.4" fill="none" stroke="#bdb5a7" stroke-width="1.2"/>' +
    '<path d="M24 20.5h8a2.6 2.6 0 0 1 0 5.2h-8a2.6 2.6 0 0 1 0-5.2Z" fill="#f6f3ee" stroke="#1d1b18" stroke-width="1.5"/><ellipse cx="28" cy="23.1" rx="2.6" ry="1.1" fill="#bdb5a7"/></g>' +
    '</svg>';

  const box0 = (p) => !!(p.checkin && p.checkin.box);
  function html(p, K) {
    once();
    const { W, fmt, calHtml, ZMCAL, scene, trail, OKI, ckAmt } = K;
    const FISH = W().FISH;
    const cal = ZMCAL && p.cal ? calHtml(p) : null, st = cal ? cal.streak : p.checkin.streak, done = !!p.checkin.today;
    const ck = { cycle: (p.cal && p.cal.cycle) || p.checkin.cycle, ladder: (p.cal && p.cal.ladder) || p.checkin.ladder };
    const amt = ckAmt ? ckAmt(ck, st + 1) : ck.cycle[((st % 7) + 7) % 7];   // 今天签能拿多少（还没签 = 连签第 st+1 天）
    const r = done ? (((st - 1) % 7) + 7) % 7 + 1 : ((st % 7) + 7) % 7;   // 这一周七天里走到第几格
    const T7 = box0(p) ? trail(7, 17, 74, 83, 65) : trail(7, 20, 80, 82, 64), P = [[6, 85]].concat(T7, box0(p) ? [[89, 60]] : [[92, 59]]);   // 有罐头：点往左收一点，第 7 天站着的头像不挡罐头
    const dots = T7.map(([x, y], i) => ({ x, y, c: i < r ? 'on' : (!done && i === r ? 'nx' : '') }));
    const pin = r ? { x: T7[r - 1][0], y: T7[r - 1][1] } : { x: 8, y: 87 };
    const box = p.checkin.box;
    // 坡尽头：有罐头（新服务器）= 罐头三态；没有 = 原来那条小鱼干
    let end;
    if (box) {
      const ready = !!(box.ready || (W().state && W().state() && W().state().bx));
      const opened = !ready && done && r === 7;   // 今天走到第 7 格、罐头已经开过
      end = '<button type="button" class="zsg-can' + (ready ? ' is-ready' : opened ? ' is-open' : '') + '" data-ckbox="' + (ready ? 'go' : opened ? 'done' : 'peek') + '" data-amt="' + (box.amt || 0) + '" aria-label="' + (ready ? '打开罐头' : '罐头') + ' ' + fmt(box.amt || 0) + '">' + CAN + '</button>';
    } else end = '<span class="zsc-fish">' + FISH + '</span>';
    const week = cal ? '<div class="zmp-week zmp-cal" aria-label="本月签到">' + cal.grid + '</div>' : '<div class="zmp-week">' + ck.cycle.map((a, i) => '<span class="zmp-day' + (i < r ? ' is-done' : '') + '">' + FISH + a + '</span>').join('') + '</div>';
    return '<div class="zmp-in zmp-v">' + scene({ pre: '连签', big: st, unit: '天', pts: P, dots, pin, end: box ? { x: 88.5, y: 61, h: end } : { x: 92, y: 60, h: end } }) +
      '<div class="zmp-vb">' + week + (done ? '<div class="zmp-go is-done">' + OKI + '今天已签到</div>' : '<button type="button" class="zmp-go" data-ckgo>签到<i>' + FISH + '+' + fmt(amt) + '</i></button>') + '</div></div>';
  }

  // 开罐头：盖子当场掀开、罐身一压一弹，小鱼干从罐口游进顶栏余额（档案的 fishTo = 统一加鱼动画）；同时发给服务器，回来再按服务器的重摆
  let busy = false;
  function openCan(can, K) {
    if (busy) return;
    const last = K.raw && K.raw(), amt = Number(can.dataset.amt) || 0, PF = root.ZhamaoProfile;
    if (!amt || !W(K).openBox) return;
    busy = true;
    can.classList.remove('is-ready'); can.classList.add('is-pop'); can.dataset.ckbox = 'done';
    const from = last ? K.shown(last.bal) : 0;
    const anim = PF && PF.fishTo ? PF.fishTo(can, from, from + amt, 4) : Promise.resolve();   // 先接住余额（钱包一记账顶栏就会自己滚），再发服务器
    W(K).openBox(amt).then(() => anim).then(() => { busy = false; can.classList.replace('is-pop', 'is-open'); if (PF && PF.reload) setTimeout(PF.reload, 350); })
      .catch(() => { busy = false; K.repaint(); if (PF && PF.reload) PF.reload(); });
  }
  const W = (K) => K.W();
  // 没走到：冒个小气泡看里面有多少，一会儿自己消失
  function peek(can) {
    const old = can.querySelector('.zsg-tip'); if (old) old.remove();
    const t = document.createElement('i'); t.className = 'zsg-tip';
    t.innerHTML = root.ZhamaoWallet.FISH + '+' + Math.round(Number(can.dataset.amt) || 0).toLocaleString('en-US');
    can.appendChild(t); setTimeout(() => t.remove(), 1900);
  }

  // 底下那颗「签到 +N」：点的是月历里今天那格（同一套签到、鱼游进顶栏余额），这颗当场换成「今天已签到」
  function click(e, K) {
    const can = e.target.closest('[data-ckbox]');
    if (can) { const m = can.dataset.ckbox; if (m === 'go') openCan(can, K); else if (m === 'peek') peek(can); return true; }
    const cg = e.target.closest('[data-ckgo]');
    if (!cg) return false;
    const cell = K.body().querySelector('.zmp-week [data-ck]');
    if (cell) { cg.outerHTML = '<div class="zmp-go is-done">' + K.OKI + '今天已签到</div>'; K.checkinNow(cell); }
    return true;
  }
  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.sign = { html, click };
})(window);
