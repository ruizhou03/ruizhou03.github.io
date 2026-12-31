/* 拱猪 · 玩家号 + 可选密码 + 可绑邮箱（预览 ?gzid=b，2026-12-17 用户：很多玩家不愿用邮箱注册）
 *
 * 用户定方向：每人（包括游客）一进来就有一个独一无二的玩家号；密码可选但鼓励设；也能同时绑邮箱；几种方式任选一种都能登录同一个号。
 * 方案文档：https://claude.ai/artifact/PD6MzWxWLaVsCGjcbRAGGM
 *
 * 这一版只是界面预览（服务器还没有玩家号 / 密码接口）：玩家号按设备号本机算一个 7 位数，设密码只记在本机（gzid.pv.st），
 * 不碰存档、不发真奖励记号。界面：
 *  · 开局两个键「开始游戏」（= 游客，分到玩家号）/「我有账号」；
 *  · 「我的」名字下「ID 3826417」点一下复制；账号卡换成「设置密码」「绑定邮箱」「添加拱猪到手机桌面」三行；游客最底下「登录已有账号」；
 *  · 设置密码弹窗（图在上、字在下）；
 *  · 登录框顶上「玩家号 / 邮箱」切换，玩家号那栏 = 玩家号 + 密码，「忘记密码」切到邮箱。
 * 开关：?gzid=b 打开并记在本机（gzid.pv），?gzid=0 关。看单个弹窗：?gzid=b,pw（设置密码）,in（登录框）,bind（绑定邮箱） */
(function (root) {
  'use strict';
  const q = location.search;
  /* 2026-12-22 用户：「新手限时任务」和今日任务「账号」栏正式上线——这部分默认开（NBON）；
   * 拱猪号登录 / 设置密码 / 开局键等其余界面还要等服务器接口，仍只在 ?gzid=b 预览里（ID）。没有 ID 时不出「设置密码」那条 */
  let ID = false;
  try {
    if (/[?&]gzid=0/.test(q)) localStorage.removeItem('gzid.pv');
    else if (/[?&]gzid=b/.test(q)) localStorage.setItem('gzid.pv', 'b');
    ID = localStorage.getItem('gzid.pv') === 'b';
  } catch (_) { /* */ }
  const NBON = !/[?&]gznb=0/.test(q);
  if (!ID && !NBON) return;
  /* 设置密码 / 拱猪号登录（2026-12-22 接上真接口：zircon-urge /api/auth gz-pw-set、gz-pw-login）。
   * 服务器部署前只在 ?gzid=b 预览里出；部署后把 PW_LIVE 改成 true，「为账号设置密码」那条就对所有人出 */
  const PW_LIVE = true;   // 2026-12-22 服务器 v336 + #40 部署后放出
  const PW = ID || PW_LIVE;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const AUTH_URL = (LOCAL ? 'http://127.0.0.1:8789' : 'https://zircon-urge.fly.dev') + '/api/auth';
  document.documentElement.classList.add(ID ? 'gzid-on' : 'gznb-on');

  const ST = 'gzid.pv.st';   // 本机预览状态：{ pw: 设过密码, gift: 领过保护账号礼 }
  const GIFT = 2000, HOME_GIFT = 5000;   // 2026-12-17 用户：设密码 / 绑邮箱很简单，各 +2,000；放桌面以后常回来，+5,000（正式上线时 acct-pv 的桌面礼一起改）
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; } };
  const get = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* */ } };
  const st = () => J(get(ST), {});
  const setSt = (o) => set(ST, JSON.stringify(Object.assign(st(), o)));
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const Auth = () => root.SiteAuth || null;
  const user = () => { const A = Auth(); return A && A.isLoggedIn() ? A.getUser() : null; };
  const STANDALONE = (() => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (_) { return false; } })();

  // 玩家号：正式版由服务器随机发（不按顺序）；预览按设备号 / 账号号本机算一个 7 位数
  function pid() {
    const g = get('gz.gid.v1');   // 真拱猪号（gongzhu-acct-pv.js 向服务器要的，存档里）
    if (/^[1-9]\d{6}$/.test(g || '')) return g;
    const u = user(), seed = (u && u.accountId) || get('gs.did.v1') || 'x';
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
    return String(1000000 + (h % 9000000));
  }
  const hasPw = () => { const u = user(); return PW && !!(u && u.gzPassword); };   // 服务器记着：这个账号设过拱猪号密码
  const mail = () => { const u = user(); return (u && u.email) || ''; };
  const keyed = () => hasPw() || !!mail();          // 有了任意一把钥匙（密码 / 邮箱）
  const PWG = 'gz.acct.v1.pw';   // 领过设密码礼（进存档：换设备、重设密码都不再发）
  const pwGift = () => !get(PWG) && !hasPw();     // 设密码、绑邮箱各发一次
  const mailGift = () => !st().mailGift && !mail();

  const COIN = '<svg viewBox="0 0 32 32" class="gzac-coin" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></svg>';
  const IC = {
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.4"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/><path d="M12 14.4v2.4"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.4"/><path d="m4.5 7 7.5 6 7.5-6"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.6"/><rect x="8" y="6" width="3.2" height="3.2" rx=".8"/><rect x="12.8" y="6" width="3.2" height="3.2" rx=".8"/><rect x="8" y="10.8" width="3.2" height="3.2" rx=".8"/><path d="M14.4 11v4.4M12.2 13.2h4.4"/></svg>',
    chev: '<svg viewBox="0 0 24 24" class="gzac-chev" aria-hidden="true"><path d="M9 5.5l6.5 6.5L9 18.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/></svg>',
    ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>',
  };
  // 设置密码弹窗头图：一把粉色小锁，锁孔是猪鼻子
  const ART = '<svg viewBox="0 0 120 92" class="gzid-art" aria-hidden="true">' +
    '<path d="M42 44V31a18 18 0 0 1 36 0v13" fill="none" stroke="#1d1b18" stroke-width="7" stroke-linecap="round"/>' +
    '<path d="M42 44V31a18 18 0 0 1 36 0v13" fill="none" stroke="#e9c66e" stroke-width="3.6" stroke-linecap="round"/>' +
    '<rect x="26" y="42" width="68" height="46" rx="12" fill="#f4b8b0" stroke="#1d1b18" stroke-width="2.4"/>' +
    '<path d="M24 52l-6-8 10 2M96 52l6-8-10 2" fill="#f4b8b0" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="47" cy="58" r="2.4" fill="#1d1b18"/><circle cx="73" cy="58" r="2.4" fill="#1d1b18"/>' +
    '<ellipse cx="60" cy="70" rx="11" ry="7.6" fill="#e8958b" stroke="#1d1b18" stroke-width="2"/>' +
    '<ellipse cx="56" cy="70" rx="1.8" ry="2.8" fill="#1d1b18"/><ellipse cx="64" cy="70" rx="1.8" ry="2.8" fill="#1d1b18"/>' +
    '<circle cx="38" cy="66" r="4" fill="#ee9cad" opacity=".7"/><circle cx="82" cy="66" r="4" fill="#ee9cad" opacity=".7"/></svg>';

  /* ── 三种成功图（2026-12-17 用户：设密码 / 绑邮箱 / 放桌面成功各画一张和含义有关的图，给点成就感，别都用猪抱金币）──
   * 都放进兑换成功那张卡（me-pv gotCoins 第 4 个参数），.gzrd-big 是金币雨起点 */
  const K = '#1d1b18';
  const coinAt = (x, y, d, big) => '<g' + (big ? ' class="gzrd-big"' : '') + ' transform="translate(' + x + ' ' + y + ') scale(' + (d / 32) + ')">' +
    '<circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></g>';
  const star = (x, y, r, i) => '<path class="gzid-tw" style="--i:' + i + '" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="#e9c66e"/>';
  const snout = (x, y, rx, ry) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#e8958b" stroke="' + K + '" stroke-width="2"/><ellipse cx="' + (x - rx * .36) + '" cy="' + y + '" rx="' + rx * .16 + '" ry="' + ry * .36 + '" fill="' + K + '"/><ellipse cx="' + (x + rx * .36) + '" cy="' + y + '" rx="' + rx * .16 + '" ry="' + ry * .36 + '" fill="' + K + '"/>';
  const shadow = '<ellipse cx="100" cy="178" rx="66" ry="6" fill="' + K + '" opacity=".1"/>';
  // 密码：小猪锁「咔」一声锁上，金钥匙插着，右上一个绿勾
  const ART_PW = '<svg class="gzart-svg gzid-ok-pw" viewBox="0 0 200 186" aria-hidden="true">' + shadow +
    '<g class="gzid-shackle"><path d="M68 94V66a32 32 0 0 1 64 0v28" fill="none" stroke="' + K + '" stroke-width="12" stroke-linecap="round"/><path d="M68 94V66a32 32 0 0 1 64 0v28" fill="none" stroke="#e9c66e" stroke-width="6.5" stroke-linecap="round"/></g>' +
    '<g class="gzid-body"><path d="M38 100l-10-13 16 4M162 100l10-13-16 4" fill="#f4b8b0" stroke="' + K + '" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<rect x="40" y="88" width="120" height="84" rx="20" fill="#f4b8b0" stroke="' + K + '" stroke-width="2.6"/>' +
    '<circle cx="74" cy="116" r="4" fill="' + K + '"/><circle cx="126" cy="116" r="4" fill="' + K + '"/><path d="M70 109q4-4 8 0M122 109q4-4 8 0" fill="none" stroke="' + K + '" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="62" cy="134" r="7" fill="#ee9cad" opacity=".75"/><circle cx="138" cy="134" r="7" fill="#ee9cad" opacity=".75"/>' + snout(100, 138, 18, 12.5) +
    '<path d="M88 156q12 7 24 0" fill="none" stroke="' + K + '" stroke-width="2.2" stroke-linecap="round"/></g>' +
    '<g class="gzid-check"><circle cx="160" cy="70" r="17" fill="#3f7a52" stroke="' + K + '" stroke-width="2.4"/><path d="M151 70l6.5 6.5 12-13" fill="none" stroke="#fffdf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    coinAt(14, 140, 30, 1) + coinAt(36, 152, 22) +
    star(30, 60, 8, 0) + star(178, 128, 7, 1) + star(52, 24, 5, 2) + '</svg>';
  const sealPath = (cx, cy, r, w, n) => {   // 花边圆：n 个圆弧凸起，围着 (cx, cy) 一圈
    let d = '';
    for (let i = 0; i <= n * 8; i++) {
      const t = (i / (n * 8)) * Math.PI * 2, rr = r + w * Math.cos(t * n);
      d += (i ? 'L' : 'M') + (cx + rr * Math.sin(t)).toFixed(2) + ' ' + (cy - rr * Math.cos(t)).toFixed(2);
    }
    return d + 'Z';
  };
  // 邮箱：一封信塞进信封，红火漆印是猪鼻子
  const ART_MAIL = '<svg class="gzart-svg gzid-ok-mail" viewBox="0 0 200 186" aria-hidden="true">' + shadow +
    '<rect x="34" y="78" width="132" height="94" rx="10" fill="#f2ebdc" stroke="' + K + '" stroke-width="2.6"/>' +
    '<g class="gzid-letter"><rect x="50" y="44" width="100" height="92" rx="6" fill="#fffdf8" stroke="' + K + '" stroke-width="2.4"/>' +
    '<path d="M64 64h46M64 78h72M64 92h60" stroke="#d9cfbd" stroke-width="4" stroke-linecap="round"/>' + coinAt(112, 52, 28, 1) + '</g>' +
    '<path d="M34 96l66 46 66-46v66a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10Z" fill="#fbf6ec" stroke="' + K + '" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M36 170l50-40M164 170l-50-40" stroke="' + K + '" stroke-width="2" stroke-linecap="round" opacity=".5"/>' +
    '<g class="gzid-seal"><path d="' + sealPath(100, 140, 19.5, 2.2, 10) + '" fill="#b4392c" stroke="' + K + '" stroke-width="2.4" stroke-linejoin="round"/>' +   // 火漆印：以猪鼻子为圆心的一圈花边（2026-12-17 用户嫌歪）
    '<circle cx="100" cy="140" r="14" fill="none" stroke="#7a1e1a" stroke-width="1.6"/>' +
    '<ellipse cx="100" cy="140" rx="9" ry="6.6" fill="#d45a4c" stroke="#7a1e1a" stroke-width="1.6"/><ellipse cx="96.6" cy="140" rx="1.6" ry="2.4" fill="#7a1e1a"/><ellipse cx="103.4" cy="140" rx="1.6" ry="2.4" fill="#7a1e1a"/></g>' +
    star(24, 70, 8, 0) + star(178, 92, 7, 1) + star(172, 34, 5, 2) + star(30, 30, 5, 3) + '</svg>';
  // 放桌面：手机桌面一排排图标，正中间「拱猪」图标蹦上来
  const icon = (x, y, c) => '<rect x="' + x + '" y="' + y + '" width="24" height="24" rx="6.5" fill="' + c + '"/>';
  const ART_HOME = '<svg class="gzart-svg gzid-ok-home" viewBox="0 0 200 186" aria-hidden="true">' + shadow +
    '<rect x="52" y="6" width="96" height="172" rx="18" fill="#fffdf8" stroke="' + K + '" stroke-width="2.6"/>' +
    '<rect x="60" y="20" width="80" height="146" rx="8" fill="#f2ebdc"/><rect x="86" y="11" width="28" height="5" rx="2.5" fill="' + K + '"/>' +
    icon(64, 28, '#d9cfbd') + icon(88, 28, '#e3d9c6') + icon(112, 28, '#d9cfbd') +
    icon(64, 58, '#e3d9c6') + icon(112, 58, '#e3d9c6') +
    icon(64, 88, '#d9cfbd') + icon(88, 88, '#e3d9c6') + icon(112, 88, '#d9cfbd') +
    '<rect x="64" y="140" width="72" height="20" rx="8" fill="#e3d9c6"/>' +
    '<g class="gzid-app"><rect x="80" y="50" width="40" height="40" rx="11" fill="#f4b8b0" stroke="' + K + '" stroke-width="2.4"/>' +
    '<path d="M83 58l-3-8 8 3M117 58l3-8-8 3" fill="#f4b8b0" stroke="' + K + '" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<circle cx="92" cy="64" r="2" fill="' + K + '"/><circle cx="108" cy="64" r="2" fill="' + K + '"/>' + snout(100, 75, 9, 6.4) + '</g>' +
    '<text x="100" y="104" text-anchor="middle" font-size="9" font-weight="700" fill="' + K + '" class="gzid-applabel">拱猪</text>' +
    coinAt(150, 112, 32, 1) + coinAt(166, 140, 22) +
    star(36, 60, 9, 0) + star(164, 40, 7, 1) + star(30, 130, 6, 2) + '</svg>';
  const OK = { pw: [ART_PW, '已成功设置密码'], mail: [ART_MAIL, '已成功绑定邮箱'], home: [ART_HOME, '「拱猪」已添加到桌面'] };   // 2026-12-17 用户：写规整
  function okCard(k, n, then) {
    const Me = root.GongzhuMePv && root.GongzhuMePv.api;
    if (Me && Me.gotCoins) {
      const P = root.GongzhuPig, art = P && (k === 'pw' ? P.lock() : k === 'home' ? P.phone() : '');   // 标准猪（?gzpigs=0 回旧）
      Me.gotCoins(n, OK[k][1], then, art || OK[k][0]);
    }
  }

  function mask(html, label, sky, o) {
    const m = document.createElement('div');
    m.className = 'gzmp-mask gzme-low gzac-m gzid-m';
    m.innerHTML = '<div class="gzmp-rc gzac-rc" role="dialog" aria-label="' + esc(label) + '">' + html + '</div>';
    document.body.appendChild(m);
    // 有图的套上公用的样子（一幕景 + 猪高出上沿，gongzhu-pop.js）；没图的照旧弹一下
    const rc = m.querySelector('.gzmp-rc');
    if (!(sky && root.GZPop && root.GZPop.dress(rc, sky, o))) rc.animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
    return m;
  }
  const close = (m) => { if (m && m.parentNode) m.remove(); };

  /* 密码规则（2026-12-17 用户：游戏不用太复杂；太简单要说清楚为什么）：至少 6 位、至少 1 个字母。报错直接说缺哪条 */
  const pwWhy = (v) => v.length < 6 ? '密码需至少 6 位' : !/[A-Za-z]/.test(v) ? '密码需包含字母' : '';

  /* 点开小眼睛看着密码打，手机会把第一个字母自动变大写、联想词后面补空格：设的人没察觉，下次照原样打就「密码错误」（2026-12-26 刁钻测试第十轮）
   * 三样都关掉；头尾的空格设的时候去掉。已经设歪了的，服务器登录时认（lib/gz-password.js gzVariants） */
  const RAW = ' autocapitalize="off" autocorrect="off" spellcheck="false"';
  // 中文输入法停在全角时打出「ａｂｃ１２３」，看着和 abc123 差不多：原来报「需包含字母」，或者收下了、换手机照常打就「密码错误」（同日第十三轮）→ 当半角收
  const half = (v) => v.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\u3000/g, ' ').trim();

  /* ── 设置 / 修改密码：新密码输两遍（2026-12-17 用户） ──
   * 修改（入口在「设置」页）分两步：先输原密码，对了才到设新密码那一步；改完其他设备都要重新登录（2026-12-25 用户）。
   * verified = 刚用邮箱验证过，直接到第二步 */
  function pwDialog(verified) {
    if (back()) return;
    const again = hasPw(), label = again ? '修改密码' : '设置密码';
    const box = (k, ph, ac) => '<label class="gzid-pw"><input type="password" autocomplete="' + ac + '" maxlength="32"' + RAW + ' placeholder="' + ph + '" data-' + k + '>' +
      '<button type="button" class="gzid-eye" data-eye aria-label="显示密码">' + IC.eye + '</button></label>';
    const foot = (t) => '<p class="gzid-err" data-err></p><div class="gzmp-ra"><button type="button" class="gzmp-btn" data-later>取消</button><button type="button" class="gzmp-btn is-pri" data-go>' + t + '</button></div>';
    // 看不见的「拱猪号」：手机问「要不要记住密码」时，记的就是这个号。原来只记下一串密码、没有号，换手机自动填时不知道是哪个号的（2026-12-26 刁钻测试第十四轮）
    const who = () => '<input class="gzid-un" type="text" autocomplete="username" readonly tabindex="-1" aria-hidden="true" style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;pointer-events:none" value="' + (/^[1-9]\d{6}$/.test(get('gz.gid.v1') || '') ? get('gz.gid.v1') : '') + '">';
    const STEP = {
      old: () => who() + box('old', '输入原密码', 'current-password') + foot('下一步') + '<button type="button" class="gzid-forgot" data-forgot>忘记密码</button>',
      pw: () => who() + box('pw', '输入新密码', 'new-password') + '<div class="gzid-gap"></div>' + box('pw2', '确认密码', 'new-password') + foot('保存'),
    };
    const m = mask(ART + '<b class="gzme-low-t gzid-ttl"></b>', label), card = m.firstElementChild, ttl = m.querySelector('.gzid-ttl');   // 2026-12-17 用户：标题写「设置密码」，不写玩家号
    if (Auth() && Auth().kbFit) Auth().kbFit(m, '[data-go]');   // 手机键盘弹起时让到键盘上面（auth.html）
    let step = '', body = null, old = '', busy = false, ready = null;
    const $ = (k) => body.querySelector('[data-' + k + ']');
    const say = (t, k) => { $('err').textContent = t; if (k) { $(k).classList.add('is-bad'); $(k).focus(); } };
    const show = (k) => {
      const was = body, h = was && getComputedStyle(card).height;
      if (k === 'old') ready = pwReady();
      step = k; body = document.createElement('form'); body.className = 'gzid-step'; body.noValidate = true; body.innerHTML = STEP[k]();
      body.addEventListener('submit', (e) => e.preventDefault());
      const ins = [...body.querySelectorAll('input:not(.gzid-un)')];
      ins.forEach((x, i) => {
        x.addEventListener('input', () => { $('err').textContent = ''; ins.forEach((y) => y.classList.remove('is-bad')); });
        x.addEventListener('keydown', (e) => { if (e.key === 'Enter') { if (ins[i + 1]) ins[i + 1].focus(); else go(); } });
      });
      card.appendChild(body); ttl.textContent = !again ? label : k === 'pw' ? '设置新密码' : label;
      if (!was) { setTimeout(() => ins[0].focus(), 250); return; }
      ins[0].focus({ preventScroll: true }); was.remove();   // 先把光标挪过去再拿掉旧的：手机键盘不会收起来又弹一次
      if (!card.animate) return;
      const o = { duration: 260, easing: 'cubic-bezier(.3,.8,.4,1)' };
      card.animate([{ height: h, overflow: 'hidden' }, { height: getComputedStyle(card).height, overflow: 'hidden' }], o);
      [ttl, body].forEach((x) => x.animate([{ opacity: 0, transform: 'translateX(' + (k === 'pw' ? 28 : -28) + 'px)' }, { opacity: 1, transform: 'none' }], o));
    };
    const send = async (f) => { busy = true; const r = await root.GZPop.wait($('go'), f); busy = false; return r; };
    const why = (r) => PW_ERR[r.j.error] || (r.s === 429 ? '尝试次数过多，请稍后再试' : '网络不可用，请稍后再试');
    const next = async () => {
      const v = $('old').value;
      if (!v) { say('请输入原密码', 'old'); return; }
      const r = await send(() => pwCheck(ready, v));
      if (!m.isConnected) return;
      if (r.s !== 200 || !r.j.ok) { say(why(r), r.s === 403 ? 'old' : ''); return; }
      old = v; show('pw');
    };
    const save = async () => {
      const v = half($('pw').value), bad = pwWhy(v);
      if (bad) { say(bad, 'pw'); return; }
      if (half($('pw2').value) !== v) { say('两次输入的密码不一致', 'pw2'); return; }
      const noGid = () => !/^[1-9]\d{6}$/.test(get('gz.gid.v1') || '');
      if (noGid() && root.GongzhuAcct && root.GongzhuAcct.needGid) { await send(() => root.GongzhuAcct.needGid().catch(() => {})); if (!m.isConnected) return; }   // 拱猪号还没从服务器要到：当场要
      if (noGid()) { say('网络不可用，请稍后再试'); return; }
      const gid = get('gz.gid.v1');
      body.querySelector('.gzid-un').value = gid;
      if (pwGift() && !room()) { say('未能保存，手机空间不足'); return; }   // 手机存满了：设完那 2,000 记不上、以后也不会再送，先不设（2026-12-26 刁钻测试）
      const r = await send(() => authApi('gz-pw-set', { gid, pw: v, old, renew: true, nick: get('gz.nick.v1') || '' }));
      if (r.j.error === 'bad_old') { show('old'); if (old) say(why(r), 'old'); return; }   // 邮箱验证过太久了，或者密码刚在别处改过：回去输原密码
      if (r.s !== 200 || !r.j.ok) { say(why(r)); return; }
      const first = pwGift();
      if (first) set(PWG, String(Date.now()));
      if (r.j.token && Auth() && Auth().useSession) { if (noRoom(await Auth().useSession(r.j))) { close(m); return; } }   // 游客：服务器新开了只有拱猪号 + 密码的账号，进度照「注册新号」整份搬进去
      else if (r.j.user) setUser(r.j.user);
      // 这个拱猪号已被自己的另一个账号占着（微信、浏览器各用一个邮箱登录过）：服务器给换了新号，跟着改存档，再告诉玩家
      const ng = !r.j.token && r.j.user && String(r.j.user.gzgid || ''), moved = /^[1-9]\d{6}$/.test(ng || '') && ng !== gid;
      if (moved) { set('gz.gid.v1', ng); if (root.GongzhuAcct && root.GongzhuAcct.push) root.GongzhuAcct.push(); }
      const told = () => { if (moved && root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'lock', title: '拱猪号已更换', note: '新的拱猪号是 ' + ng }); };
      if (again) try { localStorage.removeItem('gzacct.ht'); } catch (_) { /* */ }   // 改密码后其他设备都退出登录，以前备给桌面图标的票也作废了：让 gongzhu-acct-pv.js 换一张新的
      close(m); paint();
      const Me = root.GongzhuMePv && root.GongzhuMePv.api;
      if (first && Me && Me.pay) { Me.pay(GIFT, '设置密码'); okCard('pw', GIFT, told); }
      else if (moved) told();
      else if (again && root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'lock', title: '密码已修改' });   // 不写「其他设备需要重新登录」：通行做法，不用解释（2026-12-25 用户）
      else toast(again ? '密码已修改' : '密码已设置');
    };
    const go = () => { if (!busy) (step === 'old' ? next : save)(); };
    m.addEventListener('click', (e) => {
      const eye = e.target.closest('[data-eye]');
      if (eye) { const x = eye.parentNode.querySelector('input'), on = x.type === 'password'; x.type = on ? 'text' : 'password'; eye.innerHTML = on ? IC.eyeOff : IC.eye; x.focus(); return; }
      if (e.target === m || e.target.closest('[data-later]')) close(m);
      else if (e.target.closest('[data-forgot]')) { close(m); pwForgot(); }
      else if (e.target.closest('[data-go]')) go();
    });
    show(again && verified !== true ? 'old' : 'pw');
  }
  // 核对原密码：一打开就让服务器先备好（它把密码串读进自己的内存、回一张票），点「下一步」带票去对，一来一回就有结果（2026-12-25 用户：别让玩家等）
  const pwReady = () => authApi('gz-pw-ready', {});
  async function pwCheck(ready, pw) {
    let p = await ready;
    if (!p.j.t) p = await pwReady();   // 打开那会儿正好没网：再备一次
    for (let i = 0; p.j.t; i++) {
      const r = await authApi('gz-pw-check', { t: p.j.t, pw }, true, true);
      if (r.s !== 410 || i) return r;
      p = await pwReady();             // 停太久、票过期了：换一张
    }
    return p;
  }
  // 忘记原密码：用绑着的邮箱收验证码，验过了直接设新密码；没绑邮箱的先绑上
  function pwForgot() {
    const me = user().accountId;
    if (!mail()) {
      bindMail();
      const ov = document.getElementById('sa-overlay');
      const next = () => {   // 「已成功绑定邮箱」那张收走了，再接着设新密码（别两张叠着）
        if (document.querySelector('.gzrd-coin')) { setTimeout(next, 300); return; }
        const u = user(); if (u && u.accountId === me && u.email) pwDialog(true);
      };
      const mo = ov && new MutationObserver(() => { if (ov.classList.contains('open')) return; mo.disconnect(); setTimeout(next, 700); });
      if (mo) mo.observe(ov, { attributes: true, attributeFilter: ['class'] });
      return;
    }
    const A = Auth(), was = A.getRefreshToken();
    mode = 'reset'; openBox('mail');
    const ov = document.getElementById('sa-overlay'), em = document.getElementById('sa-email');
    if (!ov || !em) return;
    em.value = mail(); em.readOnly = true;
    const mo = new MutationObserver(() => {
      if (ov.classList.contains('open')) return;
      mo.disconnect(); em.readOnly = false;
      const u = user();
      if (u && u.accountId === me && A.getRefreshToken() !== was) pwDialog(true);
    });
    mo.observe(ov, { attributes: true, attributeFilter: ['class'] });
  }

  const PW_ERR = { pw_short: '密码需至少 6 位', pw_letter: '密码需包含字母', pw_long: '密码最多 64 位', gid_has_account: '这个拱猪号已有账号，请直接登录', gid_taken: '这个拱猪号已有账号，请直接登录', gid_not_yours: '网络不可用，请稍后再试', bad_old: '原密码错误', bad_gid: '网络不可用，请稍后再试' };
  // 手机里还写得下一笔流水、一份账号资料吗
  function room() { const k = 'gzacct.room'; let ok = true; try { localStorage.setItem(k, 'x'.repeat(600)); } catch (_) { ok = false; } try { localStorage.removeItem(k); } catch (_) { /* */ } return ok; }
  // 手机空间满了，登录没存下来（auth.js hasRoom）：说一声，返回 true
  function noRoom(r) {
    if (!r || r.error !== 'storage_full') return false;
    if (root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'say', title: '未能登录', note: '手机空间不足' });
    return true;
  }
  // bare：不带这台设备的登录凭证，服务器就不用先查一遍它还算不算数
  const authApi = (action, body, retried, bare) => root.GZAsk(25000, (signal) => authAsk(signal, action, body, retried, bare)).catch(() => ({ s: 0, j: {} }));   // 到点没回音 = 没连上
  async function authAsk(signal, action, body, retried, bare) {
    const h = { 'Content-Type': 'application/json' }, A = Auth(), t = !bare && A && A.getToken && A.getToken(), d = get('gs.did.v1');
    if (t) h.Authorization = 'Bearer ' + t;
    if (d) h['X-Device-Id'] = d;
    try {
      const r = await fetch(AUTH_URL + '?action=' + action, { method: 'POST', headers: h, body: JSON.stringify(body), signal });
      let j = {}; try { j = await r.json(); } catch (_) { /* */ }
      if (r.status === 401 && j && /^(login_required|session_invalid)$/.test(j.error) && t && !retried) {   // 页面开着超过 15 分钟，手上的凭证过期了：换一张再发
        await A.refresh();
        if (A.getToken() && A.getToken() !== t) return authAsk(signal, action, body, true);
      }
      return { s: r.status, j: j || {} };
    } catch (_) { return { s: 0, j: {} }; }
  }
  // 服务器回了新的账号资料（同一个账号，没换凭据）：只换本机缓存
  function setUser(u) { try { const o = J(get('site.auth.user.v1'), {}); set('site.auth.user.v1', JSON.stringify(Object.assign(o, u))); } catch (_) { /* */ } }

  /* 绑定邮箱那 +2,000。写不下就先不给，下次打开再补；流水里有过登录礼 / 绑定邮箱的不再给 */
  function mailPay() {
    const a = J(get('gz.acct.v1'), {}), me = J(get('gz.mepv.v1'), {}), Me = root.GongzhuMePv && root.GongzhuMePv.api;
    if (a.gift || !Me || !Me.pay || (Array.isArray(me.led) && me.led.some((x) => x && /^(登录礼|绑定邮箱)$/.test(x.why)))) return false;
    a.gift = Date.now();
    return root.GZSave.tx(['gz.acct.v1', 'gz.mepv.v1'], (put) => { put('gz.acct.v1', JSON.stringify(a)); return Me.pay(GIFT, '绑定邮箱') !== false; });
  }

  (function watchBind() {
    const A = Auth();
    if (!A || !A.onChange) return;
    let was = user();
    A.onChange(() => {
      const u = user(), before = was; was = u;
      if (!u || !before || u.accountId !== before.accountId || !u.email || before.email) return;
      const paid = mailPay(); paint(); if (paid) okCard('mail', GIFT);
    });
    // 上次写不下、没给成的：打开网页、跟服务器对过账以后，人在主页面就补上
    const S = root.GongzhuAcct;
    if (S && S.synced && S.synced.then) S.synced.then(() => setTimeout(() => {
      const u = user(), cv = document.getElementById('gzCover');
      if (!u || !u.email || !cv || cv.hidden || J(get('gzacct.meta'), {}).owner !== 'a:' + u.accountId) return;
      const pay = () => { if (mailPay()) { paint(); okCard('mail', GIFT); } };
      // 跟别的弹窗一起排队：换手机登录时「进度回来了」还开着，两张原来叠在一起（2026-12-27 刁钻测试第三十轮）
      if (root.GZFlow) root.GZFlow.add({ id: 'mailgift', tier: 'got', ord: 1, when: () => { const n = user(); return !!n && n.accountId === u.accountId; }, show: pay }); else pay();
    }, 1500));
  })();

  function toast(t) {
    const el = document.createElement('div');
    el.className = 'gzid-toast'; el.textContent = t;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1400);
    setTimeout(() => el.remove(), 1800);
  }

  /* ── 登录框：顶上「玩家号 / 邮箱」切换 ── */
  let mode = 'in';   // in = 登录（两栏）；bind = 绑定邮箱（只有邮箱）
  // 登录掉了的老玩家（gongzhu-acct-pv.js 的 stray）：点什么都先请他重新登录；plain = 切换账号 / 重新登录自己来开框
  const back = () => { const A = root.GongzhuAcct, S = root.GongzhuSw; if (!(A && A.stray && A.stray() && S)) return false; S.again(); return true; };
  function login(tab, plain) { if (plain !== true && back()) return; mode = 'in'; openBox(tab || 'id'); }
  function bindMail() {
    if (back()) return;
    if (!ID && hasPw()) { mode = 'bind'; openBox('mail'); return; }   // 拱猪号账号来绑邮箱：只出邮箱一栏、标题「绑定邮箱」
    if (!ID) {
      const A = root.GongzhuAcct; if (A && A.login) A.login();
      if (hasPw()) { const t = document.getElementById('sa-title'); if (t) t.textContent = '绑定邮箱'; }   // 拱猪号账号来绑邮箱，不是登录别的号
      return;
    }   // 正式版：绑邮箱 = 原来的邮箱 / Google 登录（登录礼即这一条的奖励）
    mode = 'bind'; openBox('mail');
  }
  let opening = false;
  function openBox(tab) {
    const A = root.GongzhuAcct;
    opening = true;
    try { if (A && A.login) A.login(true); else if (Auth() && Auth().openLogin) Auth().openLogin(); } finally { opening = false; }
    tuneBox(tab);   // 当场换好再露出来：晚一拍的话，会先闪一下只有邮箱的「注册 / 登录账号」（2026-12-27 刁钻测试第五十八轮）
  }
  /* 设置密码对所有人放出后（PW_LIVE）：别处打开的登录框（开局「已有账号登录」、打完几盘提醒登录等，gongzhu-acct-pv.js login()）
   * 也加上「拱猪号 / 邮箱」两栏，默认停在邮箱、标题不改（新人照旧注册）；从这里 login('id') 打开的停在拱猪号 */
  function wrapLogin() {
    const A = root.GongzhuAcct;
    if (!PW || !A || !A.login || A.login.__gzid) return;
    const f = A.login;
    A.login = function () { if (!opening && arguments[0] !== true && back()) return; const r = f.apply(this, arguments); if (!opening) { mode = 'in'; tuneBox('mail'); } return r; };
    A.login.__gzid = 1;
  }
  function tuneBox(tab, keepTitle) {
    const $ = (id) => document.getElementById(id);
    const card = document.querySelector('#sa-overlay .sa-card'), title = $('sa-title'), form = $('sa-form');
    if (!card || !title || !form) return;
    // 「忘记密码」的码寄出去以后，框收起来过 / 网页被重开过，接着填的还是「忘记密码」：没绑过的邮箱照样说没有，别就此注册成新号（2026-12-26 刁钻测试第十三轮）
    const sent = Auth() && mode === 'in' && Auth().sentTo ? Auth().sentTo() : null;
    if (Auth()) { Auth().known = !!(sent && sent.known); Auth().expect = ''; Auth().binding = mode === 'bind' && hasPw() && !user().email ? user().accountId : ''; }   // 新开的登录框：没绑过账号的邮箱照旧能注册
    const ov = $('sa-overlay');
    if (Auth() && Auth().binding && ov) { const mo = new MutationObserver(() => { if (ov.classList.contains('open')) return; mo.disconnect(); Auth().binding = ''; }); mo.observe(ov, { attributes: true, attributeFilter: ['class'] }); }
    let sw = card.querySelector('.gzid-sw'), idf = card.querySelector('.gzid-form');
    if (!sw) {
      sw = document.createElement('div');
      sw.className = 'gzid-sw'; sw.setAttribute('role', 'tablist');
      sw.innerHTML = '<button type="button" data-t="id">拱猪号</button><button type="button" data-t="mail">邮箱</button>';
      title.after(sw);
      idf = document.createElement('form');
      idf.className = 'gzid-form'; idf.setAttribute('autocomplete', 'on'); idf.noValidate = true;
      idf.innerHTML = '<div class="sa-field"><label for="gzid-in-id">拱猪号</label><input id="gzid-in-id" inputmode="numeric" autocomplete="username" placeholder="请输入 7 位拱猪号"></div>' +
        '<div class="sa-field"><label for="gzid-in-pw">密码</label><div class="gzid-pw"><input id="gzid-in-pw" type="password" autocomplete="current-password" maxlength="32"' + RAW + ' placeholder="请输入密码"><button type="button" class="gzid-eye" data-eye aria-label="显示密码">' + IC.eye + '</button></div></div>' +
        '<p class="gzid-err" data-err></p>' +
        '<button type="submit" class="sa-submit">登录</button>' +
        '<button type="button" class="gzid-forgot" data-forgot>忘记密码</button>';
      sw.after(idf);
      sw.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { if (Auth().known !== 2 && $('sa-code-field').hidden) Auth().known = false; show(b.dataset.t); } });
      const id = idf.querySelector('#gzid-in-id'), pw = idf.querySelector('#gzid-in-pw'), err = idf.querySelector('[data-err]');
      id.addEventListener('input', () => { id.value = id.value.replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/\D/g, '').slice(0, 7); err.textContent = ''; id.classList.remove('is-bad'); pw.classList.remove('is-bad'); });
      pw.addEventListener('input', () => { err.textContent = ''; id.classList.remove('is-bad'); pw.classList.remove('is-bad'); });
      idf.addEventListener('click', (e) => {
        const eye = e.target.closest('[data-eye]');
        if (eye) { const s = pw.type === 'password'; pw.type = s ? 'text' : 'password'; eye.innerHTML = s ? IC.eyeOff : IC.eye; }
        else if (e.target.closest('[data-forgot]')) { Auth().known = true; show('mail'); }   // 忘了密码：邮箱要绑过账号才行，没绑过的别悄悄注册成新号（2026-12-26 刁钻测试）
      });
      idf.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!/^\d{7}$/.test(id.value)) { err.textContent = '请输入 7 位拱猪号'; id.classList.add('is-bad'); return; }
        if (!pw.value) { err.textContent = '请输入密码'; pw.classList.add('is-bad'); return; }
        if (idf.dataset.busy) return;
        idf.dataset.busy = '1';
        root.GZPop.wait(idf.querySelector('.sa-submit'), () => authApi('gz-pw-login', { gid: id.value, pw: pw.value })).then(async (r) => {
          delete idf.dataset.busy;
          if (r.s === 200 && r.j.token && Auth() && Auth().useSession) {
            const ov = document.getElementById('sa-overlay'); if (ov) { Auth().late = !ov.classList.contains('open'); ov.classList.remove('open'); }   // late：网慢，框早被他自己关掉了
            pw.value = ''; Auth().expect = '';   // 拱猪号和密码都对：就是这个人
            noRoom(await Auth().useSession(r.j));
            return;
          }
          // 号不存在 / 没设过密码 / 密码错都报同一句
          err.textContent = r.s === 429 ? '尝试次数过多，请 15 分钟后再试' : r.s === 401 ? '拱猪号或密码错误' : '网络不可用，请稍后再试';
          if (r.s === 401) { id.classList.add('is-bad'); pw.classList.add('is-bad'); }
        });
      });
    }
    const gw = $('sa-google-wrap');
    function show(t) {
      sw.querySelectorAll('[data-t]').forEach((b) => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-selected', b.dataset.t === t); });
      const isId = t === 'id';
      idf.hidden = !isId; form.hidden = isId;
      const er = $('sa-error'); if (er) er.hidden = isId;
      card.classList.toggle('gzid-isid', isId);
      if (isId) setTimeout(() => { const i = idf.querySelector('#gzid-in-id'); if (i && !i.value) i.focus(); }, 60);
    }
    // 邮箱那栏发完码后底部键「验证并登录」→ 游戏里叫「登录」（绑定时叫「绑定」）
    const sb = $('sa-submit');
    const sbText = () => { const t = sb.textContent, want = card.classList.contains('gzid-bind') ? '绑定' : card.classList.contains('gzid-reset') ? '下一步' : '登录'; if (t === '验证并登录' || ((t === '登录' || t === '绑定' || t === '下一步') && t !== want)) sb.textContent = want; };
    if (sb && !sb.dataset.gzid) {
      sb.dataset.gzid = '1';
      new MutationObserver(sbText).observe(sb, { childList: true, characterData: true, subtree: true });
    }
    sw.hidden = mode !== 'in';
    if (!keepTitle) title.textContent = mode === 'bind' ? '绑定邮箱' : mode === 'reset' ? '验证邮箱' : '登录';
    card.classList.toggle('gzid-bind', mode === 'bind'); card.classList.toggle('gzid-reset', mode === 'reset');
    if (gw) gw.classList.toggle('gzid-hide', mode === 'reset');   // 找回密码只认绑着的那个邮箱，不出 Google
    if (sb) sbText();
    show(mode === 'in' && $('sa-code-field').hidden ? tab : 'mail');   // 码寄出去了、页面被重开过：直接停在填码那一步（auth.js sentTo）
  }
  // 登录框关掉后复原（别的地方打开时是原来的样子）
  function watchBox() {
    const ov = document.getElementById('sa-overlay');
    if (!ov || ov.dataset.gzid) return;
    ov.dataset.gzid = '1';
    new MutationObserver(() => {
      if (ov.classList.contains('open')) return;
      const card = ov.querySelector('.sa-card'), f = document.getElementById('sa-form');
      if (f) f.hidden = false;
      const er = document.getElementById('sa-error'); if (er) er.hidden = false;
      ['.gzid-sw', '.gzid-form'].forEach((s) => { const x = ov.querySelector(s); if (x) x.remove(); });
      if (card) card.classList.remove('gzid-isid', 'gzid-bind', 'gzid-reset');
    }).observe(ov, { attributes: true, attributeFilter: ['class'] });
  }

  /* ── 「我的」──
   * 名字下面「ID 3826417」：点一下复制 */
  function paintHero() {
    const hero = document.querySelector('.gzmp-hero');
    if (!hero) return;
    const info = hero.querySelector('.info'), bal = hero.querySelector('.gzmp-bal');
    if (!info || !bal) return;
    let el = info.querySelector('.gzid-line');
    const v = pid();
    if (el && el.dataset.v === v) return;
    if (el) el.remove();
    bal.insertAdjacentHTML('beforebegin', '<button type="button" class="gzid-line" data-copy data-v="' + v + '">拱猪号 ' + v + '<i>' + IC.copy + '</i></button>');
  }
  let cardEl = null;
  /* 「猪猪推荐」卡（2026-12-17 用户：单独一张卡；要有紧迫感、让人尽快去做）：
   * 标题右边 0 / 3 + 三格进度条；没做的行：朱红小圈图标 + 金色奖励 + 红色「去设置」键（第一条没做的轻轻跳）；做完的行：绿勾灰字 */
  const ITEMS = () => {
    const a = J(get('gz.acct.v1'), {}), m = mail(), mDone = !!m || !!a.gift;   // 登录过（领过登录礼）= 绑过邮箱：老玩家不重复领
    return [
      { k: 'pw', ic: IC.lock, t: hasPw() ? '密码已设置' : '设置密码', go: '去设置', done: hasPw(), n: pwGift() ? GIFT : 0 },
      { k: 'mail', ic: IC.mail, t: mDone ? '邮箱已绑定' : '绑定邮箱', sub: m, go: '去绑定', done: mDone, n: ID ? (mailGift() ? GIFT : 0) : (a.gift ? 0 : GIFT) },
      { k: 'home', ic: IC.home, t: STANDALONE || a.home ? '「拱猪」已添加到桌面' : '添加「拱猪」到手机桌面', go: '去添加', done: STANDALONE || !!a.home, n: HOME_GIFT },
    ].filter((x) => PW || x.k !== 'pw');   // 设置密码等服务器接口上线再出
  };
  function rows() {
    const it = ITEMS(), nd = it.filter((x) => x.done).length;
    let first = true;
    const row = (x) => {
      const hot = !x.done && first; if (!x.done) first = false;
      const sub = x.done ? (x.sub ? '<small class="gzid-ml">' + esc(x.sub) + '</small>' : '') : x.n ? '<small><i class="gzac-rw">' + COIN + '+' + fmt(x.n) + '</i></small>' : '';
      const act = x.done ? '<em class="gzid-done">' + IC.ok + '</em>' : '<span class="gzid-go' + (hot ? ' is-hot' : '') + '">' + x.go + '</span>';
      const tag = x.done && x.k === 'mail' ? 'div' : 'button type="button"';
      return '<' + tag + ' class="gzac-home gzid-row' + (x.done ? ' is-done' : '') + '" data-' + x.k + 'row><i class="gzac-ic gzid-ic">' + x.ic + '</i><span class="gzac-t"><b>' + x.t + '</b>' + sub + '</span>' + act + '</' + tag.split(' ')[0] + '>';
    };
    const bar = '<span class="gzid-bar">' + it.map((x) => '<i' + (x.done ? ' class="on"' : '') + '></i>').join('') + '</span>';
    return '<div class="gzmp-h gzid-h">猪猪推荐<small class="gzid-cnt' + (nd === it.length ? ' is-all' : '') + '">' + nd + ' / ' + it.length + '</small></div>' + bar +
      it.map(row).join('<hr class="gzac-hr">');
  }
  /* ── 新手 3 天（2026-12-17 用户：做成新手任务，3 天自动过期；设密码 / 绑邮箱 / 放桌面分在三天里；过期没做完的这三条回到「猪猪推荐」卡）──
   * 第 1 天 = 第一次打开的那天（自然日），第 3 天晚上 12 点过期。之前几天的任务三天里随时能补；后面的天到了才开（灰着写「明天开启」）。
   * 三天里「猪猪推荐」卡收起，换成这张；全部做完再领一个大礼。预览：开始时间记本机 gzid.pv.nb，?gzid=b,nbd2 / nbd3 / nbend 假装第 2、3 天 / 已过期 */
  // 2026-12-22 上线：进度进存档（gz.nb.v1，跟账号同步、换设备不重复领）。只在领奖 / 弹过期提示时才写——空存档时不写，免得新设备把账号那份顶掉
  const NB = 'gz.nb.v1';
  // 上线这天之前就有的老玩家不算新手：没有新手卡、也不弹「已结束」，直接看「账号」栏
  const LAUNCH = Date.UTC(2026, 11, 22) / 864e5;   // 当地日历 2026-12-22（dayNo 按当地日子数）
  const dayNo = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5);
  // 第 1 天 = 这份存档诞生那天（猪币账本第一笔「新手礼」的时间）；没有存档就是今天
  const nbD0 = (o) => { if (o && o.d0) return o.d0; const me = J(get('gz.mepv.v1'), null), t0 = me && Array.isArray(me.led) && me.led[0] && me.led[0].t; return dayNo(t0 || Date.now()); };
  /* 2026-12-24 用户定（=b 不看哪天开始都用新数）：任务最少从 3 局起，新手第 1 天「打满 1 局」也改成 3 局（键仍是 r1，领过的不会再领）；新手宝箱 5,000 → 2,000。
   * 已经在做新手任务的人（WKD0 那天及以前开始的）照旧数做完，免得打满了 1 局没领、或点开看过 5,000 的人被改掉 */
  const WKD0 = Date.UTC(2026, 11, 24) / 864e5, NBW = !/[?&]gzwk=0/.test(q) && (/[?&]gzwk=b/.test(q) || nbD0(J(get(NB), null)) > WKD0);
  const R1 = NBW ? 3 : 1;
  const NB_DAYS_ALL = [
    [['tut', '学会玩法', 500], ['r1', '打满 ' + R1 + ' 局', 500], ['pw', '为账号设置密码', GIFT]],
    [['r5', '累计打满 5 局', 1000], ['pig', '吃 1 次猪', 500], ['mail', '为账号绑定邮箱', GIFT]],
    [['r10', '累计打满 10 局', 1000], ['net', '和好友联机', 1000], ['home', '添加「拱猪」到手机桌面', HOME_GIFT]],
  ];
  const NB_DAYS = NB_DAYS_ALL.map((d) => d.filter(([k]) => PW || k !== 'pw'));
  const NB_ALL = NBW ? 2000 : 5000, NB_VIP = 7;   // 九条全做完的大礼：猪币 + 7 天会员（2026-12-17 用户：没关注小红书 / 公众号、不知道券码的新人，靠这里兜底）
  function nb() {
    let o = J(get(NB), null);
    if (!o || !o.d0) o = { d0: nbD0(o), got: (o && o.got) || {}, exp: o && o.exp };
    let d = dayNo(Date.now()) - o.d0 + 1;
    o.newb = ID || o.d0 >= LAUNCH;
    const fake = (q.match(/[?&]gzid=[^&]*nb(d[23]|end)/) || [])[1];
    if (fake) d = fake === 'end' ? 4 : +fake[1];
    if (/[?&]gzid=[^&]*nbfull/.test(q)) { o.got = Object.assign({}, o.got); NB_DAYS.flat().forEach(([k]) => { o.got[k] = 1; }); }   // 预览：九条都领过
    return Object.assign(o, { day: d, live: o.newb && d <= 3 });
  }
  const nbStr = (o) => JSON.stringify({ d0: o.d0, got: o.got || {}, exp: o.exp || 0 }), setNb = (o) => set(NB, nbStr(o));
  const NB_FULL = /[?&]gzid=[^&]*nbfull/.test(q);
  function nbState(o) {
    let sm = null;
    try { sm = root.GongzhuStats && root.GongzhuStats.summary ? root.GongzhuStats.summary() : null; } catch (_) { /* */ }
    const t0 = (o.d0 * 864e5) + new Date().getTimezoneOffset() * 60000;
    const rx = sm && sm.rx ? sm.rx.filter((x) => x.t >= t0) : [];
    const gm = sm ? (sm.recent60 || sm.recent || []).filter((x) => x.t >= t0) : [];
    const rounds = Math.max(rx.length, gm.reduce((a, x) => a + (x.seen | 0), 0));
    const a = J(get('gz.acct.v1'), {});
    const r = {
      tut: [get('gz.tut.v1') ? 1 : 0, 1], r1: [Math.min(R1, rounds), R1], r5: [Math.min(5, rounds), 5], r10: [Math.min(10, rounds), 10],
      pig: [rx.some((x) => x.pig > 0) || gm.some((x) => x.eatPig > 0) ? 1 : 0, 1], net: [rx.some((x) => x.fr > 0) || gm.some((x) => x.fr > 0) ? 1 : 0, 1],
      pw: [hasPw() ? 1 : 0, 1], mail: [mail() ? 1 : 0, 1], home: [STANDALONE || a.home ? 1 : 0, 1],
    };
    if (NB_FULL) Object.keys(r).forEach((k) => { r[k] = [r[k][1], r[k][1]]; });   // 预览 ,nbfull：九条都算做完
    return r;
  }
  const NB_GO = { pw: '去设置', mail: '去绑定', home: '去添加' };
  let nbTab = 0, nbFullGot = false;
  function nbHtml(o) {
    const st = nbState(o), got = o.got || {};
    const all = NB_DAYS.flat(), nDone = all.filter(([k]) => got[k] || (['pw', 'mail', 'home'].includes(k) && st[k][0])).length;
    // 倒计时：到第 3 天晚上 12 点（今天还剩几小时 + 后面还有几天）
    const nw = new Date(), hh = Math.max(1, 24 - nw.getHours() - (nw.getMinutes() ? 1 : 0)), dd = 3 - o.day;
    const cd = '剩余 ' + (dd > 0 ? dd + ' 天 ' : '') + hh + ' 小时';
    if (!nbTab) nbTab = Math.min(o.day, 3);
    const tabs = '<div class="gzid-nbtabs">' + NB_DAYS.map((_, i) => {
      const lock = i + 1 > o.day, can = !lock && NB_DAYS[i].some(([k]) => !got[k] && st[k][0] >= st[k][1] && !['pw', 'mail', 'home'].includes(k));
      return '<button type="button" data-nbtab="' + (i + 1) + '"' + (nbTab === i + 1 ? ' class="on"' : '') + '>第 ' + (i + 1) + ' 天' + (lock ? '<svg viewBox="0 0 24 24" class="gzid-lk" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/></svg>' : '') + (can ? '<i></i>' : '') + '</button>';
    }).join('') + '</div>';
    const lockedDay = nbTab > o.day;
    const row = ([k, nm, n]) => {
      const [v, m] = st[k], acct = ['pw', 'mail', 'home'].includes(k), done = acct ? v >= m : !!got[k], ready = !acct && !got[k] && v >= m;
      const prog = !done && !ready && m > 1 && v > 0 ? '<small class="gzid-pg">（' + v + '/' + m + '）</small>' : '';
      const lkb = (t) => '<button type="button" class="gzid-go is-ghost is-lkd" disabled>' + t + '</button>';   // 没到的天：按钮照样放出来、盖灰（2026-12-17 用户）
      const btn = lockedDay ? lkb(acct ? NB_GO[k] : '去完成') : done ? '<em class="gzid-go is-got">' + (acct ? '已完成' : '已领取') + '</em>' : ready ? '<button type="button" class="gzid-go is-claim" data-nbget="' + k + '">领取</button>'
        : acct ? '<button type="button" class="gzid-go is-ghost" data-' + k + 'row>' + NB_GO[k] + '</button>' : '<button type="button" class="gzid-go is-ghost" data-nbgo="' + k + '">去完成</button>';
      return '<div class="gzid-nbrow' + (done ? ' is-done' : '') + '"><span class="gzac-t">' + dayIc(k === 'r1' ? 'r' + R1 : k) + '<b>' + nm + prog + '</b><small><i class="gzac-rw">' + COIN + '+' + fmt(n) + '</i></small></span>' + btn + '</div>';
    };
    const body = NB_DAYS[nbTab - 1].map(row).join('');   // 没到的天：标签上有锁、任务灰着，不再写「明天开启」（2026-12-17 用户）
    const bigReady = nDone === all.length && !got.all && !nbFullGot, bigDone = !!got.all || nbFullGot;
    // 宝箱怎么动、怎么画：和签到、任务的宝箱同一套（gongzhu-chest.js），看做完几条、能不能领
    const big = '<div class="gzid-nbbig' + (bigReady ? ' is-ready' : '') + (bigDone ? ' is-done' : '') + '">' + root.GZChest.btn({ n: nDone, m: all.length, can: bigReady, got: bigDone, cls: 'gzid-chest', attr: 'data-chest', label: '新手宝箱' }) + '<span class="gzac-t"><b>' + (bigReady ? '恭喜完成全部新手任务' : '完成全部新手任务解锁') + '</b><span class="gzid-nbbw"><span class="gzid-nbbar"><i style="width:' + Math.round(nDone / all.length * 100) + '%"></i></span><small>' + nDone + ' / ' + all.length + '</small></span></span>' +
      (bigDone ? '<em class="gzid-go is-got">已领取</em>' : '') + '</div>';   // 九条做完：不放「领取」键，点宝箱开（2026-12-17 用户）   // 宝箱里有什么不写在这一条上，点宝箱看（2026-12-17 用户）
    return '<div class="gzmp-h gzid-h">新手限时任务<small class="gzid-cd">' + cd + '</small></div>' + tabs + '<div class="gzid-nbbody' + (lockedDay ? ' is-lk' : '') + '">' + body + '</div>' + big;
  }
  // 宝箱奖励里的小会员卡（2026-12-17 用户：画一张卡 + 「7 天」更形象）：黑底金边、左上猪鼻徽、金色细纹
  const VCARD = '<svg viewBox="0 0 34 22" aria-hidden="true"><defs><linearGradient id="gzidvc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a322a"/><stop offset="1" stop-color="#14110e"/></linearGradient></defs>' +
    '<g transform="rotate(-6 17 11)"><rect x="2" y="2.5" width="30" height="18" rx="3" fill="url(#gzidvc)" stroke="#c99a3a" stroke-width="1.2"/>' +
    '<circle cx="8" cy="8" r="3" fill="none" stroke="#e9c66e" stroke-width="1"/><circle cx="7" cy="8" r=".7" fill="#e9c66e"/><circle cx="9" cy="8" r=".7" fill="#e9c66e"/>' +
    '<path d="M13 8h12M6 15h20" stroke="#e9c66e" stroke-width="1.2" stroke-linecap="round" opacity=".75"/><path d="M6 17.6h9" stroke="#e9c66e" stroke-width="1" stroke-linecap="round" opacity=".45"/></g></svg>';
  const N5 = () => root.GongzhuNew;   // 新手五天乐（gongzhu-new-pv.js）：mine = 这个号归它管（三天版不出）；live = 还在 7 天里（账号三条在它的「更多奖励」里）
  let nbEl = null;
  function paintNb() {
    const o = nb();
    if (N5() && N5().mine()) o.live = false;   // 「新手五天乐」上线以后的新号：新手任务都在那一页，任务页不再放
    const hero = document.querySelector('.gzmp-hero');
    if (!o.live) { if (nbEl) { nbEl.remove(); nbEl = null; } return false; }
    if (!hero) return true;
    const bx = nbEl && nbEl.isConnected && nbEl.querySelector('[data-chest]'); if (bx && bx._op) return true;   // 宝箱正开着、猪币还在往外飞：演完再重画
    // 排在头卡后面那张账号卡（gongzhu-acct-pv.js）后面：它认「紧跟头卡」，抢同一个位置会两边来回重插
    const ac = hero.nextElementSibling && hero.nextElementSibling.matches('.gzac-card') ? hero.nextElementSibling : null;
    const anchor = cardEl && cardEl.isConnected ? cardEl : ac || hero;
    if (!nbEl || !nbEl.isConnected || nbEl.previousElementSibling !== anchor) {
      if (nbEl) nbEl.remove();
      nbEl = document.createElement('div');
      nbEl.className = 'gzmp-card gzid-nb';
      anchor.after(nbEl);
      nbEl.addEventListener('click', (e) => {
        const tb = e.target.closest('[data-nbtab]');
        if (tb) { nbTab = +tb.dataset.nbtab; paintNb(); return; }
        if (e.target.closest('[data-pwrow]')) { pwDialog(); return; }
        if (e.target.closest('[data-mailrow]')) { bindMail(); return; }
        if (e.target.closest('[data-homerow]')) { const A = root.GongzhuAcct; if (A && A.homeGuide) A.homeGuide(); return; }
        if (e.target.closest('[data-chest]')) {   // 能领时点宝箱 = 开箱：猪币飞进余额，再单独出一张会员卡（让人知道有会员、想去看权益）
          const oo = nb(), st2 = nbState(oo), g2 = oo.got || {};
          const ready = NB_DAYS.flat().every(([k]) => g2[k] || (['pw', 'mail', 'home'].includes(k) && st2[k][0])) && !g2.all;
          if (!ready) { chestPop(); return; }
          root.GZChest.open(nbEl.querySelector('[data-chest]'), 'coin', openNb); return;
        }
        const g = e.target.closest('[data-nbget]');
        if (g) {
          const k = g.dataset.nbget, oo = nb(), it = NB_DAYS.flat().find((x) => x[0] === k);
          if (!it || (oo.got && oo.got[k])) { paintNb(); return; }
          const Me = root.GongzhuMePv && root.GongzhuMePv.api;
          if (!Me || !Me.pay) return;
          oo.got = oo.got || {}; oo.got[k] = 1;
          if (!root.GZSave.tx([NB, 'gz.mepv.v1'], (put) => { put(NB, nbStr(oo)); return Me.pay(it[2], '新手任务 · ' + it[1]) !== false; })) { notSaved(); paintNb(); return; }   // 手机存满、没存进去：不演「已领取」，还能再领
          if (Me.gotCoins) Me.gotCoins(it[2], '已领取');
          paintNb(); return;
        }
        if (e.target.closest('[data-nbgo]')) { const c = document.querySelector('.gzmp-x[data-close]'); if (c) c.click(); }   // 去完成 = 回主页面打一局
      });
    }
    const h = nbHtml(o);
    if (nbEl.dataset.h !== h) { nbEl.dataset.h = h; nbEl.innerHTML = h; }
    return true;
  }

  /* 新手 3 天过期后（2026-12-17 用户）：设密码 / 绑邮箱 / 放桌面挪进「今日任务」第三栏「必做」常驻，没做完的栏名带红点；三条都做完这一栏就收掉 */
  let tkSel = false;
  const dayIc = (n) => (root.GongzhuDay ? root.GongzhuDay.ic(n) : '');   // 任务页每条前面的图；?gzmn=0 的旧合页没有
  function paintTk() {
    const tabs = document.querySelector('.gzmp-sign .gzmp-tktabs');
    if (!tabs) return;
    const it = ITEMS(), left = it.filter((x) => !x.done).length, TKS = !!tabs.closest('.gzmp.is-tks');   // 按钮切换分类的任务页（?gztks=0 才没有）：三条直接放进「福利」那栏里一起排
    let b = tabs.querySelector('[data-tktab="k"]'), pane = tabs.closest('.gzmp-sign').querySelector('[data-tkpane="k"]');
    if (N5() && N5().mine() ? N5().live() || !left : nb().live || !left) { if (b) b.remove(); if (pane) pane.remove(); return; }
    const NM = { pw: '为账号设置密码', mail: '为账号绑定邮箱', home: '添加「拱猪」到<span class="wd">手机</span>桌面' };   // 最窄的手机上「手机」两个字收起来，不然伸到按键底下
    const RW = { pw: GIFT, mail: GIFT, home: HOME_GIFT };   // 做完了也标着奖励是多少（2026-12-23 用户）
    const rowsH = it.map((x) => { const n = x.done ? RW[x.k] : x.n; return '<div class="gzmp-tk' + (TKS && x.done ? ' is-got' : '') + '"' + (TKS ? root.GongzhuMePv.api.tkOrd(x.k, x.done ? 3 : 1) : '') + '><span class="nm">' + dayIc(x.k) + '<span class="t">' + NM[x.k] + '</span>' + (n ? '<b>' + COIN.replace('gzac-coin', 'gzme-coin') + '+' + fmt(n) + '</b>' : '') + '</span>' +
      (x.done ? '<em>已完成</em>' : '<button type="button" class="go" data-' + x.k + 'row>' + x.go + '</button>') + '</div>'; }).join('');
    if (!b) {
      tabs.insertAdjacentHTML('beforeend', '<button type="button" role="tab" data-tktab="k" class="gzid-dot">账号</button>');
      b = tabs.lastElementChild;
    }
    const panes = tabs.closest('.gzmp-sign').querySelectorAll('[data-tkpane]');
    if (!pane) {
      const last = panes[panes.length - 1], into = TKS && last.dataset.tkpane === 'a';
      last.insertAdjacentHTML(into ? 'beforeend' : 'afterend', '<div class="gzmp-tkpane" data-tkpane="k"' + (into && !last.hidden ? '' : ' hidden') + '></div>');
      pane = into ? last.lastElementChild : last.nextElementSibling;
      if (tkSel && !into) {   // 我的「必做」开着时卡片被重画了：接着显示它
        tabs.querySelectorAll('[data-tktab]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
        tabs.closest('.gzmp-sign').querySelectorAll('[data-tkpane]').forEach((x) => { x.hidden = x !== pane; });
      }
    }
    if (pane.dataset.h !== rowsH) { pane.dataset.h = rowsH; pane.innerHTML = rowsH; }
  }
  // 挂在 document 上、别挂 window：这份代码比 gongzhu-tap.js 先跑，挂 window 会抢在它前面，「猪币不够了」里连点「前往」的第二下就穿到刚打开的任务页、弹出「设置密码」（2026-12-26 刁钻测试）
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest && e.target.closest('[data-tktab]');
    if (t) tkSel = t.dataset.tktab === 'k';
    const r = e.target && e.target.closest && e.target.closest('.gzmp-tkpane [data-pwrow], .gzmp-tkpane [data-mailrow], .gzmp-tkpane [data-homerow]');
    if (!r) return;
    e.stopPropagation();
    if (r.matches('[data-pwrow]')) pwDialog();
    else if (r.matches('[data-mailrow]')) bindMail();
    else { const A = root.GongzhuAcct; if (A && A.homeGuide) A.homeGuide(); }
  }, true);

  // 宝箱第二份：7 天会员（猪币飞进余额以后接着弹会员卡）
  // 能领时点宝箱，箱子掀开以后（gongzhu-chest.js open）
  function openNb() {
    if (!nbEl) return;
    nbEl.dataset.h = '';   // 箱子刚演完开箱：不管发没发成，都要重画
    /* 2026-12-22 边界排查：猪币和 7 天会员当场一起发，两张卡只管展示。以前会员等关掉猪币卡才发，没关就刷新，会员没了、宝箱却记成领过。
     * 商店还没加载好就先不开箱；有一样没存进去就都退回点之前的样子 */
    const Me = root.GongzhuMePv && root.GongzhuMePv.api, Sp = root.GongzhuShopPv, o = nb();
    o.got = o.got || {};
    if (!Me || !Me.pay || !Sp || !Sp.grant || o.got.all) { paintNb(); return; }
    const was = !!(Sp.vip && Sp.vip());
    let v = null;
    o.got.all = 1;
    if (!root.GZSave.tx([NB, 'gz.mepv.v1'], (put) => {
      if (!NB_FULL) put(NB, nbStr(o));
      if (Me.pay(NB_ALL, '新手宝箱') === false) return false;
      v = Sp.grant(NB_VIP); return !!(v && v.ok);   // 会员没记上，商店那边自己会退
    })) { notSaved(); if (Me.refresh) Me.refresh(); paintNb(); return; }
    if (NB_FULL) nbFullGot = true;
    // 猪币从箱子里飞进余额，都落进去了再出会员卡（2026-12-25 用户：不要点「收下」才结算）
    Me.chestCoins(nbEl.querySelector('[data-chest]'), null, NB_ALL, paintNb, () => vipCard(v, was, NB_VIP, { red: 0, title: '已开启新手宝箱' }));
  }
  /* 还不能领时点宝箱：看里面有什么（2026-12-17 用户：奖励不写在任务条上，点了才看到） */
  function chestPop() {
    const done = !!(nb().got || {}).all;
    const m = mask('<div class="gzid-chestbig">' + root.GZChest.art(0, done ? 'empty' : '') + '</div><b class="gzme-low-t">新手宝箱</b>' +
      '<div class="gzid-loot"><div><i class="gzid-loot-c">' + COIN + '</i><b>+' + fmt(NB_ALL) + '</b></div><div><i class="gzid-loot-v"><span class="gzid-loot-vc">' + (root.GongzhuShopPv && root.GongzhuShopPv.card ? root.GongzhuShopPv.card(0) : VCARD) + '</span></i><b>会员 ' + NB_VIP + ' 天</b></div></div>' +
      '<div class="gzmp-ra">' + '<button type="button" class="gzmp-btn' + (done ? '' : ' is-pri') + '" data-x>' + (done ? '已领取' : '知道了') + '</button>' + '</div>', '新手宝箱');
    m.classList.add('gzid-chestm');
    const cf = m.querySelector('.gzid-loot-vc .gzvc-cf b');   // 卡上的有效期写成「今天 + 7 天」，跟领到后一致
    if (cf) { const t = new Date(Date.now() + NB_VIP * 864e5); cf.textContent = t.getFullYear() + '.' + String(t.getMonth() + 1).padStart(2, '0') + '.' + String(t.getDate()).padStart(2, '0'); }
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-x]')) close(m);
    });
  }
  root.__gzidVipGift = () => { const Sp = root.GongzhuShopPv; if (Sp && Sp.grant) { const was = Sp.vip(), g = Sp.grant(NB_VIP); if (g) vipCard(g, was); } };   // 截图用（本机存档，控制台本来就能改）
  const notSaved = () => { if (root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'say', title: '未能保存', note: '手机空间不足' }); };
  // 会员已经发好了，这张只是告诉他。box = { red, title }：从宝箱里开出来的，和开出猪币的那张同一个样子（2026-12-25 用户）
  function vipCard(g, was, days, box) {
    const Sp = root.GongzhuShopPv;
    const ymd = root.GZAll.till(g.until);
    const m = mask(box ? '<div class="gzart gzrd-art">' + root.GZChest.big(box.red, 'card', Sp.card ? Sp.card(g.tier || 0) : '') + '</div><b class="gzme-low-t">' + esc(box.title) + '</b>' + root.GZChest.days(days || NB_VIP) + root.GZPop.X
      : '<div class="gzrd-cardart" aria-hidden="true">' + (Sp.card ? Sp.card(g.tier || 0) : '') + '</div><b class="gzme-low-t">' + (was ? '拱猪会员' : '会员体验卡') + ' · ' + (days || NB_VIP) + ' 天</b>' +
      '<p class="gzrd-until">有效期至 <b>' + ymd + '</b></p>' + root.GZPop.X + '<div class="gzmp-ra"><button type="button" class="gzmp-btn is-pri gzrd-gold" data-vc>查看会员权益</button></div>', '会员', 'sun');
    m.classList.add('gzrd', ...(box ? ['gzrd-coin', 'gztz-got'] : ['gzrd-vip']));
    const Au = root.GongzhuAudio; if (Au) Au.sfx('redeem');
    m.addEventListener('click', (e) => {
      if (e.target.closest('[data-vc]')) { close(m); if (Sp.openVc) Sp.openVc(); return; }
      if (e.target === m || e.target.closest('[data-x]')) close(m);
    });
  }
  /* 第 4 天（新手限时任务过期）第一次打开「我的」：三条账号任务还有没做完的 → 弹一次，告诉玩家挪到了「今日任务 · 账号」、做完照样有奖励（2026-12-17 用户）。?gzid=b,nbend,exp 每次都弹 */
  const ART_EXP = '<svg class="gzid-exp-art" viewBox="0 0 200 120" aria-hidden="true"><rect x="22" y="22" width="156" height="84" rx="16" fill="#fffdf8" stroke="#1d1b18" stroke-width="2.4"/>' +
    '<path d="M22 46h156" stroke="#1d1b18" stroke-width="2"/><rect x="34" y="30" width="38" height="10" rx="5" fill="#1d1b18"/><rect x="80" y="30" width="38" height="10" rx="5" fill="#e6dccb"/><rect x="126" y="30" width="38" height="10" rx="5" fill="#b4392c"/><circle cx="164" cy="30" r="5" fill="#b4392c" stroke="#fffdf8" stroke-width="2"/>' +
    '<g fill="none" stroke="#b4392c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="40" y="62" width="22" height="17" rx="4"/><path d="M45 62v-4a6 6 0 0 1 12 0v4"/><rect x="88" y="58" width="26" height="20" rx="4"/><path d="m89 60 12 9 12-9"/><rect x="140" y="54" width="18" height="30" rx="4"/></g>' +
    '<path d="M36 94h130" stroke="#e6dccb" stroke-width="5" stroke-linecap="round"/></svg>';
  let expForced = false;
  function expPop() {
    const o = nb(), force = !expForced && /[?&]gzid=[^&]*,exp/.test(q);
    if (o.live || (N5() && N5().live()) || (o.exp && !force) || document.querySelector('.gzid-exp')) return;
    if (!o.newb && !force) return;   // 上线前的老玩家没当过新手，不弹「已结束」
    if (root.GZFlow.on('card buy login')) return;   // 别的弹窗开着：等下次打开「我的」再弹
    if (!document.querySelector('.gzmp-sign .gzmp-tktabs [data-tktab="k"]')) return;   // 只在打开「我的」时弹（2026-12-17 用户），一进游戏不弹
    const left = ITEMS().filter((x) => !x.done);
    if (!left.length) return;
    o.exp = 1; setNb(o); expForced = true;
    const END = N5() && N5().mine() ? '新手五天乐已结束' : '新手限时任务已结束';
    const NM = { pw: '为账号设置密码', mail: '为账号绑定邮箱', home: '添加「拱猪」到手机桌面' };
    const m = mask(ART_EXP + '<b class="gzme-low-t">' + END + '</b><p class="gzid-exp-p">以下任务已移入「任务 · ' + (document.querySelector('.gzmp-sign [data-tkpane="a"]') ? '福利' : '账号') + '」<br>完成仍可领取奖励</p>' +
      '<div class="gzid-exp-list">' + left.map((x) => '<div><i class="gzid-ic">' + x.ic + '</i><b>' + NM[x.k] + '</b>' + (x.n ? '<i class="gzac-rw">' + COIN + '+' + fmt(x.n) + '</i>' : '') + '</div>').join('') + '</div>' +
      '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-x>知道了</button><button type="button" class="gzmp-btn is-pri" data-go>去完成</button></div>', END);
    m.classList.add('gzid-exp');
    // 点「知道了」或「去完成」都一样（2026-12-17 用户）：关窗 → 页面自己滑到今日任务、「账号」栏居中 → 切到「账号」、栏名亮一圈 → 三条的「去…」键闪两下
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-x], [data-go]')) { close(m); toTask(!!e.target.closest('[data-go]')); }
    });
  }
  // 签到、任务拆成两页以后，这个弹窗多半弹在签到页：点「去完成」要先换到任务页（以前点了哪也不去，2026-12-26 刁钻测试）；点「知道了」就留在签到页
  function toTask(go) {
    if (!document.querySelector('.gzmp.is-v-sign')) { guide(); return; }
    if (!go) return;
    root.GongzhuMePv.api.open('task');
    const p = document.querySelector('.gzmp.is-v-task');
    if (p) { p.style.transition = 'none'; p.classList.add('is-on'); }   // 就地换页：再滑一次会露一下主页面
    setTimeout(() => { if (p) p.style.transition = ''; guide(); }, 120);   // 「福利」那栏是这份文件自己晚一步插进去的
  }
  function guide() {
    const b = document.querySelector('.gzmp-sign .gzmp-tktabs [data-tktab="k"]');
    if (!b) return;
    if (b.closest('.gztk-bar')) b.click();   // 先切到「福利」，才有地方可滑
    const bv = b.getClientRects().length ? b : document.querySelector('.gzmp-sign [data-tkpane="k"] button.go') || b;   // 任务页不分栏、全铺开：直接滑到「账号」那段
    bv.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => {
      b.click();
      b.classList.remove('gzid-hl'); void b.offsetWidth; b.classList.add('gzid-hl');
      setTimeout(() => {
        document.querySelectorAll('.gzmp-sign [data-tkpane="k"] button.go').forEach((x) => { x.classList.remove('gzid-flash'); void x.offsetWidth; x.classList.add('gzid-flash'); });
      }, 450);
      setTimeout(() => { b.classList.remove('gzid-hl'); document.querySelectorAll('.gzid-flash').forEach((x) => x.classList.remove('gzid-flash')); }, 2600);
    }, 650);
  }

  function paintCard() {
    const hero = document.querySelector('.gzmp-hero');
    if (!hero) return;
    // 排在原来那张账号卡（gongzhu-acct-pv.js，预览时藏起来）后面：它认「紧跟头卡」，抢同一个位置会两边来回重插
    const old = hero.nextElementSibling && hero.nextElementSibling.matches('.gzac-card:not(.gzid-card)') ? hero.nextElementSibling : hero;
    // 两种摆法（2026-12-17 用户问）：默认单独一张卡、顶上写标题；?gzid=b,hero 并进头卡（个人信息下面一条虚线接着三行）
    const inHero = /[?&]gzid=[^&]*hero/.test(q) || get('gzid.pv.lay') === 'hero';
    if (/[?&]gzid=/.test(q)) set('gzid.pv.lay', /hero/.test(q) ? 'hero' : 'card');
    const ok = cardEl && cardEl.isConnected && (inHero ? cardEl.parentNode === hero && cardEl === hero.lastElementChild : cardEl.previousElementSibling === old);
    if (!ok) {
      if (cardEl) cardEl.remove();
      cardEl = document.createElement('div');
      cardEl.className = inHero ? 'gzid-card gzid-inhero' : 'gzmp-card gzac-card gzid-card';
      if (inHero) hero.appendChild(cardEl); else old.after(cardEl);
      cardEl.addEventListener('click', (e) => {
        if (e.target.closest('[data-pwrow]')) pwDialog();
        else if (e.target.closest('button[data-mailrow]')) bindMail();
        else if (e.target.closest('[data-homerow]')) { const A = root.GongzhuAcct; if (A && A.homeGuide) A.homeGuide(); }
      });
    }
    const h = rows();
    if (cardEl.dataset.h !== h) { cardEl.dataset.h = h; cardEl.innerHTML = h; }
  }
  // 游客最底下：「登录已有账号」（换设备回来的人从这里进）；登录了是原来的「退出账号」
  function paintIn() {
    const body = document.querySelector('.gzmp-body');
    if (!body) return;
    const b = body.querySelector('.gzid-login');
    if (user()) { if (b) b.remove(); return; }
    if (!b || b !== body.lastElementChild) { if (b) b.remove(); body.insertAdjacentHTML('beforeend', '<button type="button" class="gzid-login" data-idlogin>登录已有账号</button>'); }
  }
  let expT = 0, paintQ = 0;
  const paintSoon = () => { if (paintQ) return; paintQ = requestAnimationFrame(() => { paintQ = 0; paint(); if (ID) watchBox(); }); };
  function paint() {
    wrapLogin();
    if (!ID) {   // 正式版只有新手卡 / 「账号」栏 / 过期提示，且只在「我的」开着时才动（打牌时 DOM 变得很勤，别每次都读存档）
      if (!document.querySelector('.gzmp-hero')) return;
      paintNb(); paintTk(); clearTimeout(expT); expT = setTimeout(expPop, 400); return;
    }
    paintHero(); paintCard(); paintNb(); if (cardEl) cardEl.hidden = true; paintTk(); paintIn(); setTimeout(expPop, 400);
  }   // 猪猪推荐卡：三天里是新手卡，过期后挪进今日任务「必做」栏

  // 点击：复制玩家号、底下登录；游客没钥匙时点名字 / 头像 = 设置密码（原来是去登录）
  root.addEventListener('click', (e) => {
    const t = e.target;
    if (!ID || !t || !t.closest) return;
    const cp = t.closest('[data-copy]');
    if (cp) {
      e.preventDefault();
      if (root.GZ_COPY) root.GZ_COPY(cp.dataset.v, '我的拱猪号', () => {
        const i = cp.querySelector('i'); i.innerHTML = IC.ok; cp.classList.add('is-ok');
        clearTimeout(cp.t); cp.t = setTimeout(() => { i.innerHTML = IC.copy; cp.classList.remove('is-ok'); }, 1300);
      });
      return;
    }
    if (t.closest('[data-idlogin]')) { e.preventDefault(); login('id'); return; }
    /* 2026-12-17 用户：人人都有拱猪号，不再分游客和正式账号 → 没设密码也能改名字头像（原来游客点名字 = 去登录，gongzhu-acct-pv.js 在 document 上拦）。
     * 这里先拦下，借面板里一个不在头卡里的 [data-edit] 走原来的改名流程 */
    if (!user() && t.closest('.gzmp-hero [data-edit], .gzmp-hero [data-gtag]')) {
      e.preventDefault(); e.stopImmediatePropagation();
      const body = document.querySelector('.gzmp-body');
      if (!body) return;
      const x = document.createElement('i'); x.setAttribute('data-edit', ''); x.hidden = true;
      body.appendChild(x); x.click(); x.remove();
    }
  }, true);

  function boot() {
    new MutationObserver(paintSoon).observe(document.body, { childList: true, subtree: true });
    paint(); if (ID) watchBox();
    const A = Auth(); if (A && A.onChange) A.onChange(() => setTimeout(paint, 0));
    const v = (q.match(/[?&]gzid=([^&]*)/) || [])[1] || '';
    const has = (w) => new RegExp('(?:^|,)' + w + '(?:,|$)').test(v);
    if (has('pw')) setTimeout(pwDialog, 1500);
    if (has('in')) setTimeout(() => login('id'), 1500);
    if (has('bind')) setTimeout(bindMail, 1500);
    const ok = v.match(/ok-(pw|mail|home)/);   // 预览：直接看某张成功卡（?gzid=b,ok-home）
    if (ok) setTimeout(() => { const c = document.querySelector('.gzme-chip'); if (c && !document.querySelector('.gzmp-body')) c.click(); setTimeout(() => okCard(ok[1], ok[1] === 'home' ? HOME_GIFT : GIFT), 900); }, 1500);
    // 放桌面礼（gongzhu-acct-pv.js 桌面首开时弹「欢迎回来」）也换成桌面那张图
    const Me = root.GongzhuMePv && root.GongzhuMePv.api;
    if (Me && Me.gotCoins && !Me.gotCoins.__gzid) { const f = Me.gotCoins; Me.gotCoins = function (n, t, th, art, shut) { const k = t === '欢迎回来' ? 'home' : t === '登录成功' ? 'mail' : ''; const P = root.GongzhuPig, pa = k && P && (k === 'home' ? P.phone() : '');   // 标准猪（?gzpigs=b）有就用它
      return f.call(this, n, k ? OK[k][1] : t, th, art || (k ? pa || OK[k][0] : undefined), shut); }; Me.gotCoins.__gzid = 1; }   // 登录礼 = 「为账号绑定邮箱」那条的奖励（2026-12-22 上线）
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.media = 'print'; css.fetchPriority = 'high';   // 下好了才生效，不然苹果手机上别的样式都等着它（见 gongzhu.js lateCss）
  css.onload = () => { css.sheet.media.mediaText = 'all'; };
  css.href = '/assets/css/gongzhu-id-pv.css' + (root.GZ_BUILD ? '?v=' + root.GZ_BUILD : '');
  document.head.appendChild(css);
  root.GongzhuId = { pid, pwDialog, hasPw, login, bindMail, vipCard, acct: () => { const o = {}; ITEMS().forEach((x) => { o[x.k] = x.done ? 1 : 0; }); return o; } };
})(window);
