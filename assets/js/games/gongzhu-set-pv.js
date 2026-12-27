/* 拱猪 · 设置页 / 教程页（window.GongzhuSet，2026-12-24 用户：「设置和教程，点击就是进入全屏幕的，和菜单里面的其他按钮类似」）
 * 两页都照签到 / 任务的整页一体：同一片天和山，白地铺到底，没有卡片；从右边滑进来，左上「‹」返回（菜单接回来见 gongzhu-mn-pv.js 的 backTo）
 *  · 设置：山脊上立着小 / 中 / 大三张牌，就是这块屏幕上真打时的大小，点哪张用哪张，坡下那手牌当场跟着变；底下是音效、背景音乐两个开关
 *  · 教程：那两本线装书（用户定稿的样子）立在坡上，一条路从小猪脚下分成两股，各通一本；点哪本学哪套
 * 只管样子：改设置、预览的那手牌在 gongzhu-me-pv.js（api.size），两本书和开教程在 gongzhu.js（tutPicks / tutGo）。
 * 牌局里的「设置」、第一次点单机问要不要学教程还是弹窗，不归这里。?gzset=0 不加载 = 回到原来的两张弹窗 */
(function (root) {
  'use strict';
  const VER = '1.0.0';   // 给玩家看的版本号，写在设置页最底下。发新版才改，步骤见 docs/gongzhu-changelog.md
  const Me = () => root.GongzhuMePv.api, K = () => root.GongzhuDay.kit;
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
  const still = () => document.hidden || /[?&]still=1/.test(location.search) || reduce();
  const f = (n) => Math.round(n * 10) / 10;
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const INK = '#1d1b18', RED = '#b4392c', CREAM = '#fffdf8', A = '#efdccf', B = '#ead2c4';

  /* ───── 整页的壳 ───── */
  let page = null, keyH = null;
  function shell(cls, name, html) {
    close();
    page = document.createElement('section');
    page.className = 'gzmp is-b is-pol gzst ' + cls;
    page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', name);
    page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-x aria-label="返回">' + BACK + '</button><h2>' + name + '</h2></div><div class="gzmp-body">' + html + '</div>';
    document.body.appendChild(page);
    page.querySelector('[data-x]').addEventListener('click', close);
    keyH = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', keyH);
    if (still()) { page.style.transition = 'none'; page.classList.add('is-on'); }
    else requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on')));
    return page;
  }
  // 往右滑走 = 返回上一页；how === 'fade' = 往前走、上了牌桌，原地淡掉（.gzmp.is-fade）
  function close(how) {
    if (!page) return;
    const p = page; page = null;
    document.removeEventListener('keydown', keyH);
    p.classList.remove('is-on');
    if (how === 'fade') p.classList.add('is-fade');
    setTimeout(() => p.remove(), 340);
  }
  const layer = (g, c) => '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + K().H + '" preserveAspectRatio="none">' + K().hill(g, c) + '</svg>';

  /* ───── 设置 ───── */
  const SIZES = [['s', '小', .08], ['m', '中', .47], ['l', '大', .9]];
  const IC = {
    sfx: '<g transform="translate(4 4) scale(1.5)" stroke-width="1.27" fill="' + RED + '">' + root.GZIC.p.sound + '</g>',   // 和顶栏「声音」同一只喇叭
    live: '<g transform="translate(4 4) scale(1.5)" stroke-width="1.27" fill="' + RED + '">' + root.GZIC.p.felt + '</g>',
    pw: '<g transform="translate(4 4) scale(1.5)" stroke-width="1.27" fill="' + RED + '">' + root.GZIC.p.pw.replace('<path d="M12', '<path stroke="' + CREAM + '" d="M12') + '</g>',
    music: '<path d="M16 31V11.500l19-4V27" fill="none"/><path d="M16 11.500l19-4v5.500l-19 4Z" fill="' + INK + '"/><ellipse cx="11.500" cy="31.500" rx="5" ry="4" fill="' + RED + '" transform="rotate(-18 11.500 31.500)"/><ellipse cx="30.500" cy="27.500" rx="5" ry="4" fill="' + RED + '" transform="rotate(-18 30.500 27.500)"/>',
  };
  const sw = (k, t, on, at) => '<li><i><svg viewBox="0 0 44 44" aria-hidden="true"><g stroke="' + INK + '" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">' + IC[k] + '</g></svg></i><b>' + t + '</b>' +
    '<button type="button" role="switch" ' + (at || 'data-snd') + '="' + k + '" aria-checked="' + !!on + '" aria-label="' + t + '"><i></i></button></li>';
  // 点进去的一行：整行都能点，右边一个箭头
  const goRow = (k, t) => '<li><button type="button" class="gzst-go" data-go="' + k + '"><i><svg viewBox="0 0 44 44" aria-hidden="true"><g stroke="' + INK + '" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">' + IC[k] + '</g></svg></i><b>' + t + '</b>' +
    '<svg class="ch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li>';
  function set() {
    const Id = root.GongzhuId, k = K(), Z = Me().size, now = Z.now(), Au = root.GongzhuAudio, pr = Au ? Au.prefs() : null, Lv = root.GongzhuLive;
    const card = (x) => { const u = Z.u(x); return Z.card(12, 'position:relative;display:block;width:' + f(u) + 'px;height:' + f(u * 1.44) + 'px;--q:' + f(u) + 'px;'); };
    const top = '<div class="gzdy is-set" style="--ch:' + f(Z.u('l') * 1.44) + 'px"><div class="sky" aria-hidden="true"><i class="sun"></i>' + k.cloud('46%', '20%', 50, 0) + k.cloud('8%', '40%', 38, -9) + k.cloud('86%', '9%', 34, -16) + '</div><h3>手牌大小</h3>' +
      '<div class="sp"><i class="bk" aria-hidden="true">' + layer(k.far, A) + k.tree(.28, k.far, 'c', 28, B) + k.tree(.7, k.far, 'h', 28, B) + k.tree(-.5, k.far, 's', 28, B) + k.tree(1.5, k.far, 's', 28, B) + layer(k.mid, B) +
      '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + k.H + '" preserveAspectRatio="none">' + k.hill(k.yy, CREAM) + '<path class="r0" d="' + k.line(k.yy, -3, 4, 200) + '"/></svg>' + k.tuft(.27, 100, 20) + k.tuft(.69, 86, 22) + '</i>' +
      '<div role="group" aria-label="手牌大小">' + SIZES.map(([v, t, u]) => '<button type="button" class="sz" data-hs="' + v + '" aria-pressed="' + (v === now) + '" aria-label="' + t + '" style="left:' + f(u * 100) + '%;top:' + f(k.yy(u)) + 'px;--c:' + f(Z.u(v) * 1.44) + 'px">' + card(v) + '<i class="szp"></i><em></em><b>' + t + '</b></button>').join('') + '</div></div></div>';
    const p = shell('is-set', '设置', top + '<div class="gzst-hand" data-pv="hand" aria-hidden="true">' + Z.hand(now) + '</div>' +
      (pr ? '<div class="gzst-ls"><h3>声音</h3><ul>' + sw('sfx', '音效', pr.sfx) + sw('music', '背景音乐', pr.music) + '</ul></div>' : '') +
      (Lv ? '<div class="gzst-ls"><h3>画面</h3><ul>' + sw('live', '桌布动效', Lv.on(), 'data-live') + '</ul></div>' : '') +
      (Id && Id.hasPw && Id.hasPw() ? '<div class="gzst-ls"><h3>账号</h3><ul>' + goRow('pw', '修改密码') + '</ul></div>' : '') + '<i class="gzst-end" aria-hidden="true">' + k.tuft(.14, 22, 22) + k.tuft(.88, 34, 24) + k.tuft(.32, 96, 24) + '<span class="sh">' + ((root.GongzhuSocial || {}).SHEEP_B || '') + '</span></i><p class="gzst-ver">版本 ' + VER + '</p>');
    Z.bind(p.querySelector('.gzmp-body'));
    // 折叠屏展开 / 合上、平板转向、电脑拖窗口：这块屏幕上的牌变大变小，坡上三张和底下那手牌跟着重摆（2026-12-26：合上以后那手牌还是大屏的尺寸，两头被切掉）
    // 牌多宽是 gongzhu.js onResize 等窗口停下来才量的（80 毫秒一次、再过 320 毫秒复核一次），这里跟在它后面
    let timer = 0;
    const fit = () => {
      if (page !== p) return;
      p.querySelector('.gzdy').style.setProperty('--ch', f(Z.u('l') * 1.44) + 'px');
      p.querySelectorAll('.sz').forEach((b) => { b.style.setProperty('--c', f(Z.u(b.dataset.hs) * 1.44) + 'px'); b.querySelector('.gz-card').outerHTML = card(b.dataset.hs); });
      p.querySelector('.gzst-hand').innerHTML = Z.hand(Z.now());
    };
    const later = () => {
      clearTimeout(timer);
      if (page !== p) { root.removeEventListener('resize', later); return; }
      timer = setTimeout(() => { fit(); timer = setTimeout(fit, 340); }, 120);
    };
    root.addEventListener('resize', later);
    const go = p.querySelector('[data-go="pw"]');
    if (go) go.addEventListener('click', () => Id.pwDialog());
    const lv = p.querySelector('[data-live]');
    if (lv) lv.addEventListener('click', () => { const v = !Lv.on(); lv.setAttribute('aria-checked', String(v)); Lv.flip(v); });
  }

  /* ───── 教程 ───── */
  // 一条路从底下上来，半路分成两股，各到一本书脚下
  function fork() {
    const W = 390, H = 300, one = (s) => {
      const L = [], R = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40, e = Math.min(1, t / .66), c = W / 2 + s * 92 * (1 - e * e * (3 - 2 * e)), w = 15 + 14 * t + 40 * t * t; L.push(f(c - w) + ' ' + f(t * H)); R.unshift(f(c + w) + ' ' + f(t * H)); }
      return 'M' + L.concat(R).join('L') + 'Z';
    };
    return '<svg class="rd" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + one(-1) + one(1) + '"/></svg>';
  }
  // o = { books: 两本书的 html（.gzt-picks）, go(k): 开哪一套 }
  function tut(o) {
    const k = K(), S = root.GongzhuSocial || {};
    const p = shell('is-tut', '教程', '<div class="gzdy is-tut"><div class="sky" aria-hidden="true"><i class="sun"></i>' + k.cloud('10%', '7%', 50, 0) + k.cloud('72%', '15%', 56, -9) + k.cloud('40%', '3%', 32, -16) + '</div>' +
      '<div class="sp" aria-hidden="true">' + layer(k.far, A) + k.tree(.02, k.far, 's', 30, B) + k.tree(.5, k.far, 'h', 30, B) + k.tree(.98, k.far, 'c', 30, B) + k.tree(-.5, k.far, 'c', 30, B) + k.tree(1.5, k.far, 's', 30, B) + layer(k.mid, B) + '</div>' +
      '<div class="gd" aria-hidden="true"><svg class="dm" viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M-2 42C25 10 75 10 102 42V61H-2Z" fill="' + CREAM + '"/><path class="r" d="M-2 42C25 10 75 10 102 42"/></svg><i class="fl"></i><div class="rw">' + fork() + k.tuft(.06, 96, 22) + k.tuft(.93, 88, 24) + k.tuft(.5, 58, 20) + k.tuft(.16, 210, 26) + k.tuft(.86, 226, 24) + '<span class="who">' + (S.PIG_B || '') + '</span></div></div>' + o.books + '</div>');
    p.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { if (page !== p) return; o.go(b.dataset.pick); close('fade'); }));   // 先开教程、封面收起，这一页再原地淡掉，底下露出来的就是牌桌。别往右滑走：那是「返回」的样子，明明是往里走（2026-12-25 用户觉得怪）
  }

  const css = document.createElement('style');
  css.textContent = `
/* 一律写 .gzmp.gzst：<html> 上也有个 gzst（gongzhu-day-pv.js 结算页布景的开关），只写 .gzst 会管到整个游戏的标题和整页（2026-12-24） */
.gzmp.gzst { background: #f8ebe0; --gz-card: #fffdf8; --gz-ink: #1d1b18; --gz-red: #a8322a; --gz-black: #1f1c18; --gz-seal: #b4392c; --gz-gold: #c9a96e; }   /* 牌面和书用的颜色：牌桌里是 .gz-app 给的，整页挂在外面要自己带上 */
.gzmp.gzst .gzsh-mpb { display: none !important; }   /* 商店模块会往顶栏塞一颗「商店」 */
.gzmp.gzst .gzmp-body { display: flex; flex-direction: column; padding: 0; background: linear-gradient(#f8ebe0 45%, #fffdf8 45%) local; }   /* local：底色跟着内容一起滚。不写的话小屏往下滑，「声音」那行会垫上一条粉底 */
.gzmp.gzst .gzmp-body > * { flex: none; }
/* 设置：天和坡占掉别的剩下的高，但不会矮过一张大牌加坡 */
.gzmp.gzst .gzdy.is-set { flex: 3 0 auto; min-height: calc(var(--ch) + 148px); max-height: calc(var(--ch) + 250px); } .gzmp.gzst .gzdy.is-set { background: #fffdf8 linear-gradient(#f8ebe0, #f6e2d5 calc(100% - 18px), #fffdf8 calc(100% - 18px)) no-repeat; }
.gzdy.is-set .sun { left: 30%; right: auto; top: 22%; }
.gzdy.is-set .sp { bottom: 16px; } .gzdy.is-set .sp > * { inset: 0; } .gzdy.is-set .bk > * { position: absolute; }
.gzdy .sz { position: absolute; display: grid; justify-items: center; margin: 0; padding: 0 9px 4px; border: 0; background: none; color: #6a6358; font: inherit; cursor: pointer; transform: translate(-50%, calc(-16px - var(--c))); -webkit-tap-highlight-color: transparent; }
.gzdy .sz .gz-card { transform-origin: 50% 100%; box-shadow: 0 3px 8px rgba(20, 18, 15, .2); transition: transform .24s cubic-bezier(.3, 1.4, .5, 1), box-shadow .2s; }
.gzdy .sz .szp { width: 3px; height: 16px; background: #cdb99b; transition: background .2s; }   /* 牌立在杆上，和会员中心的路牌一个样：2026-12-24 用户说牌压着圆圈，位置关系怪。别叫 .pole：会员中心挂卡的旗杆叫这个（gongzhu-day-pv.js），撞名后这根会飞到天上 */
.gzdy.is-set .sz em { position: relative; margin: -6.5px 0 0; transition: background .2s, border-color .2s; }
.gzdy .sz b { margin-top: 7px; padding: 0 .1em 0 .2em; font-size: 17px; line-height: 1.2; letter-spacing: .1em; }
.gzdy .sz[aria-pressed="true"] { color: #b4392c; z-index: 1; }
.gzdy .sz[aria-pressed="true"] .gz-card { box-shadow: 0 0 0 2.5px #b4392c, 0 5px 12px rgba(20, 18, 15, .28); }
.gzdy .sz[aria-pressed="true"] .szp { background: #b4392c; }
.gzdy.is-set .sz[aria-pressed="true"] em { border-color: #b4392c; background: #b4392c; box-shadow: inset 0 0 0 1.5px #fffdf8; }
.gzdy .sz:active .gz-card { transform: scale(.96); }
.gzdy .sz:focus-visible { outline: 2px solid #b4392c; outline-offset: 2px; border-radius: 10px; }
.gzst-hand { padding: 6px 0 4px; background: #fffdf8; overflow: hidden; } .gzst-hand .gzme-ref-hand { margin: 0; } .gzst-hand .gzme-pvh { transform-origin: 50% 100%; }
.gzst-ls { padding: 12px max(20px, calc(50% - 280px)) 0; background: #fffdf8; }
/* 两段的标题一个样：细线夹着小字、居中（「手牌大小」原来是左上角一行大字，比页名还大，2026-12-24 用户说奇怪） */
.gzmp.gzst h3 { display: flex; align-items: center; gap: 16px; margin: 0; padding: 6px 0; font-size: 14px; font-weight: 700; line-height: 1.3; letter-spacing: .3em; color: #6a6358; white-space: nowrap; }
.gzmp.gzst h3::before, .gzmp.gzst h3::after { content: ''; flex: 1; height: 1px; background: #ded3c0; } .gzmp.gzst h3::before { margin-right: .3em; }
.gzmp.gzst .gzdy h3 { position: absolute; z-index: 2; left: max(20px, calc(50% - 280px)); right: max(20px, calc(50% - 280px)); top: 2px; } .gzmp.gzst .gzdy h3::before, .gzmp.gzst .gzdy h3::after { background: #dcc6b6; }
.gzst-ls ul { list-style: none; margin: 0; padding: 0; }
.gzst-ls li { display: flex; align-items: center; gap: 12px; min-height: 64px; } .gzst-ls li + li { border-top: 1px solid #f0e9dc; }
.gzst-go { display: flex; flex: 1; align-items: center; gap: 12px; min-height: 64px; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; } .gzst-go .ch { flex: none; width: 20px; height: 20px; color: #a89d8b; }
.gzst-ls li > i, .gzst-go > i { flex: none; width: 44px; height: 44px; } .gzst-ls li i svg { display: block; width: 100%; height: 100%; }
.gzst-ls li > b, .gzst-go > b { flex: 1; font-size: 17px; letter-spacing: .04em; }
.gzst-ls [role="switch"] { position: relative; flex: none; width: 56px; height: 32px; margin: 0; padding: 0; box-sizing: border-box; border-radius: 16px; border: 0; box-shadow: inset 0 0 0 1.6px #1d1b18; background: #ebe5d8; cursor: pointer; transition: background .2s; -webkit-tap-highlight-color: transparent; }
.gzst-ls [role="switch"] i { position: absolute; left: 4px; top: 4px; width: 24px; height: 24px; border-radius: 50%; background: #fffdf8; box-shadow: inset 0 0 0 1.6px #1d1b18; transition: transform .2s; }   /* 描边用内阴影：写成 border 会被浏览器取整变细，圆钮就偏上（2026-12-24 用户看出来的） */
.gzst-ls [role="switch"][aria-checked="true"] { background: #b4392c; } .gzst-ls [role="switch"][aria-checked="true"] i { transform: translateX(24px); }
.gzmp.gzst .gzst-end { flex: 1 0 auto; position: relative; display: block; min-height: 8px; overflow: hidden; background: #fffdf8; } .gzst-end > * { position: absolute; }
.gzst-end .sh { left: 58%; top: calc(50% - 40px); width: 76px; height: clamp(0px, calc((100% - 88px) * 999), 76px); } .gzst-end .sh svg { display: block; width: 100%; height: 100%; }   /* 底下剩得多才有这只羊 */
.gzmp.gzst .gzst-ver { margin: 0; padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 14px); background: #fffdf8; color: #7d7567; font-size: 13px; line-height: 1.4; letter-spacing: .06em; text-align: center; font-variant-numeric: lining-nums; }
/* 教程：--bw = 一本书多宽，--gd = 坡有多高 */
.gzmp.gzst .gzdy.is-tut { --bw: min(calc((100vw - 84px) / 2), 29vh, 230px); --gd: 43%; flex: 1 0 auto; min-height: calc(var(--bw) * 1.42 + 150px); }
.gzdy.is-tut > * { position: absolute; }
.gzdy.is-tut .sun { left: 50%; right: auto; top: 5%; width: 236px; height: 236px; margin-left: -118px; }
.gzdy.is-tut .sp { left: 0; right: 0; bottom: calc(var(--gd) - 26px); }
.gzdy.is-tut .gd { left: 0; right: 0; bottom: 0; height: var(--gd); } .gzdy.is-tut .gd > * { position: absolute; }
.gzdy.is-tut .dm { left: 0; top: 0; width: 100%; height: 60px; overflow: visible; } .gzdy.is-tut .dm .r { fill: none; stroke: #dccbb2; stroke-width: 5; vector-effect: non-scaling-stroke; }
.gzdy.is-tut .fl { left: 0; right: 0; top: 59px; bottom: 0; background: #fffdf8; }
.gzdy.is-tut .rw { inset: 0; overflow: hidden; } .gzdy.is-tut .rw > * { position: absolute; }
.gzdy.is-tut .rd { left: 50%; top: 40px; width: calc(var(--bw) * 2.35); height: calc(100% - 40px); transform: translateX(-50%); } .gzdy.is-tut .rd path { fill: #f3e7d2; }
.gzdy.is-tut .who { left: 50%; top: 52%; width: 84px; height: 84px; margin: 0 0 0 -42px; }
.gzdy.is-tut .gzt-picks { left: 0; right: 0; bottom: calc(var(--gd) - 58px); gap: calc(var(--bw) * .17); padding: 0; }
.gzdy.is-tut .gzt-pick { --fw: calc(var(--bw) * .26); flex: none; width: var(--bw); height: calc(var(--bw) * 1.42); }
.gzdy.is-tut .gzt-pick b { left: 7.5%; top: 5.2%; padding: .55em .38em; font-size: calc(var(--bw) * .118); }
.gzdy.is-tut .gzt-did { right: 17%; top: 5.6%; width: calc(var(--bw) * .15); height: calc(var(--bw) * .15); }
@media (prefers-reduced-motion: reduce) { .gzdy .sz :is(.gz-card, .szp, em) { transition: none; } }
`;
  document.head.appendChild(css);
  root.GongzhuSet = { set, tut, close, page: () => page };
})(window);
