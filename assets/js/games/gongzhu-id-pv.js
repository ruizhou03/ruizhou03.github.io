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
 *  · 登录框顶上「玩家号 / 邮箱」切换，玩家号那栏 = 玩家号 + 密码，「忘了密码」切到邮箱。
 * 开关：?gzid=b 打开并记在本机（gzid.pv），?gzid=0 关。看单个弹窗：?gzid=b,pw（设置密码）,in（登录框）,bind（绑定邮箱） */
(function (root) {
  'use strict';
  const q = location.search;
  try {
    if (/[?&]gzid=0/.test(q)) { localStorage.removeItem('gzid.pv'); return; }
    if (/[?&]gzid=b/.test(q)) localStorage.setItem('gzid.pv', 'b');
    if (localStorage.getItem('gzid.pv') !== 'b') return;
  } catch (_) { return; }
  document.documentElement.classList.add('gzid-on');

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
    const u = user(), seed = (u && u.accountId) || get('gs.did.v1') || 'x';
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
    return String(1000000 + (h % 9000000));
  }
  const hasPw = () => !!st().pw;
  const mail = () => { const u = user(); return (u && u.email) || ''; };
  const keyed = () => hasPw() || !!mail();          // 有了任意一把钥匙（密码 / 邮箱）
  const pwGift = () => !st().pwGift && !hasPw();     // 设密码、绑邮箱各发一次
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

  function mask(html, label) {
    const m = document.createElement('div');
    m.className = 'gzmp-mask gzme-low gzac-m gzid-m';
    m.innerHTML = '<div class="gzmp-rc gzac-rc" role="dialog" aria-label="' + esc(label) + '">' + html + '</div>';
    document.body.appendChild(m);
    m.querySelector('.gzmp-rc').animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
    return m;
  }
  const close = (m) => { if (m && m.parentNode) m.remove(); };

  // 太常见的密码直接拒（正式版服务器用几百个的表）
  const WEAK = /^(?:(\d)\1+|123456\d*|654321|abc123|qwerty\w*|password\w*|111111|000000|a123456|123123|520520|5201314)$/i;

  /* ── 设置 / 修改密码 ── */
  function pwDialog() {
    const again = hasPw();
    const m = mask(ART + '<b class="gzme-low-t gzid-ttl">' + (again ? '修改密码' : '设置密码') + '</b>' +   // 2026-12-17 用户：标题写「设置密码」，不写玩家号
      '<label class="gzid-pw"><input type="password" autocomplete="new-password" maxlength="32" placeholder="' + (again ? '请输入新密码' : '请输入密码') + '（至少 6 位）" data-pw>' +
      '<button type="button" class="gzid-eye" data-eye aria-label="显示密码">' + IC.eye + '</button></label>' +
      '<p class="gzid-err" data-err></p>' +
      '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-later>取消</button><button type="button" class="gzmp-btn is-pri" data-save>保存</button></div>', again ? '修改密码' : '设置密码');
    const inp = m.querySelector('[data-pw]'), err = m.querySelector('[data-err]');
    setTimeout(() => inp.focus(), 250);
    inp.addEventListener('input', () => { err.textContent = ''; inp.classList.remove('is-bad'); });
    const save = () => {
      const v = inp.value;
      const bad = v.length < 6 ? '至少 6 位' : WEAK.test(v) ? '太简单了，换一个' : '';
      if (bad) { err.textContent = bad; inp.classList.add('is-bad'); inp.focus(); return; }
      const first = pwGift();
      setSt({ pw: 1, pwGift: 1 });
      close(m); paint();
      const Me = root.GongzhuMePv && root.GongzhuMePv.api;
      if (first && Me && Me.gotCoins) Me.gotCoins(GIFT, '设置成功');
      else toast(again ? '密码已修改' : '密码已设置');
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    m.addEventListener('click', (e) => {
      const eye = e.target.closest('[data-eye]');
      if (eye) { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; eye.innerHTML = show ? IC.eyeOff : IC.eye; inp.focus(); return; }
      if (e.target === m || e.target.closest('[data-later]')) close(m);
      else if (e.target.closest('[data-save]')) save();
    });
  }

  function toast(t) {
    const el = document.createElement('div');
    el.className = 'gzid-toast'; el.textContent = t;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1400);
    setTimeout(() => el.remove(), 1800);
  }

  /* ── 登录框：顶上「玩家号 / 邮箱」切换 ── */
  let mode = 'in';   // in = 登录（两栏）；bind = 绑定邮箱（只有邮箱）
  function login(tab) { mode = 'in'; openBox(tab || 'id'); }
  function bindMail() { mode = 'bind'; openBox('mail'); }
  function openBox(tab) {
    const A = root.GongzhuAcct;
    if (A && A.login) A.login(); else if (Auth() && Auth().openLogin) Auth().openLogin();
    setTimeout(() => tuneBox(tab), 0);
  }
  function tuneBox(tab) {
    const $ = (id) => document.getElementById(id);
    const card = document.querySelector('#sa-overlay .sa-card'), title = $('sa-title'), form = $('sa-form');
    if (!card || !title || !form) return;
    let sw = card.querySelector('.gzid-sw'), idf = card.querySelector('.gzid-form');
    if (!sw) {
      sw = document.createElement('div');
      sw.className = 'gzid-sw'; sw.setAttribute('role', 'tablist');
      sw.innerHTML = '<button type="button" data-t="id">玩家号</button><button type="button" data-t="mail">邮箱</button>';
      title.after(sw);
      idf = document.createElement('form');
      idf.className = 'gzid-form'; idf.setAttribute('autocomplete', 'on'); idf.noValidate = true;
      idf.innerHTML = '<div class="sa-field"><label for="gzid-in-id">玩家号</label><input id="gzid-in-id" inputmode="numeric" autocomplete="username" maxlength="7" placeholder="请输入 7 位玩家号"></div>' +
        '<div class="sa-field"><label for="gzid-in-pw">密码</label><div class="gzid-pw"><input id="gzid-in-pw" type="password" autocomplete="current-password" maxlength="32" placeholder="请输入密码"><button type="button" class="gzid-eye" data-eye aria-label="显示密码">' + IC.eye + '</button></div></div>' +
        '<p class="gzid-err" data-err></p>' +
        '<button type="submit" class="sa-submit">登录</button>' +
        '<button type="button" class="gzid-forgot" data-forgot>忘了密码</button>';
      sw.after(idf);
      sw.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); });
      const id = idf.querySelector('#gzid-in-id'), pw = idf.querySelector('#gzid-in-pw'), err = idf.querySelector('[data-err]');
      id.addEventListener('input', () => { id.value = id.value.replace(/\D/g, ''); err.textContent = ''; id.classList.remove('is-bad'); pw.classList.remove('is-bad'); });
      pw.addEventListener('input', () => { err.textContent = ''; id.classList.remove('is-bad'); pw.classList.remove('is-bad'); });
      idf.addEventListener('click', (e) => {
        const eye = e.target.closest('[data-eye]');
        if (eye) { const s = pw.type === 'password'; pw.type = s ? 'text' : 'password'; eye.innerHTML = s ? IC.eyeOff : IC.eye; }
        else if (e.target.closest('[data-forgot]')) show('mail');
      });
      idf.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!/^\d{7}$/.test(id.value)) { err.textContent = '请输入 7 位玩家号'; id.classList.add('is-bad'); return; }
        if (!pw.value) { err.textContent = '请输入密码'; pw.classList.add('is-bad'); return; }
        // 预览：服务器还没接口，一律当作不对（正式版：号不存在 / 密码错都报这一句）
        err.textContent = '玩家号或密码不对'; id.classList.add('is-bad'); pw.classList.add('is-bad');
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
    sw.hidden = mode === 'bind';
    title.textContent = mode === 'bind' ? '绑定邮箱' : '登录';
    card.classList.toggle('gzid-bind', mode === 'bind');
    if (gw) gw.classList.toggle('gzid-hide', false);
    show(mode === 'bind' ? 'mail' : tab);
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
      if (card) card.classList.remove('gzid-isid', 'gzid-bind');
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
    bal.insertAdjacentHTML('beforebegin', '<button type="button" class="gzid-line" data-copy data-v="' + v + '">ID ' + v + '<i>' + IC.copy + '</i></button>');
  }
  let cardEl = null;
  function rows() {
    const a = J(get('gz.acct.v1'), {});
    const rwf = (g) => g ? '<small><i class="gzac-rw">' + COIN + '+' + fmt(GIFT) + '</i></small>' : '';
    const pw = '<button type="button" class="gzac-home gzid-row" data-pwrow><i class="gzac-ic is-home">' + IC.lock + '</i><span class="gzac-t"><b>' + (hasPw() ? '修改密码' : '设置密码') + '</b>' + rwf(pwGift()) + '</span>' + IC.chev + '</button>';
    const m = mail();
    const ml = m ? '<div class="gzac-home gzid-row is-done"><i class="gzac-ic is-home">' + IC.mail + '</i><span class="gzac-t"><b>邮箱</b><small>' + esc(m) + '</small></span></div>'
      : '<button type="button" class="gzac-home gzid-row" data-mailrow><i class="gzac-ic is-home">' + IC.mail + '</i><span class="gzac-t"><b>绑定邮箱</b>' + rwf(mailGift()) + '</span>' + IC.chev + '</button>';
    const home = STANDALONE || a.home ? '' : '<button type="button" class="gzac-home gzid-row" data-homerow><i class="gzac-ic is-home">' + IC.home + '</i><span class="gzac-t"><b>添加拱猪到手机桌面</b><small><i class="gzac-rw">' + COIN + '+' + fmt(HOME_GIFT) + '</i></small></span>' + IC.chev + '</button>';
    return [pw, ml, home].filter(Boolean).join('<hr class="gzac-hr">');
  }
  function paintCard() {
    const hero = document.querySelector('.gzmp-hero');
    if (!hero) return;
    // 排在原来那张账号卡（gongzhu-acct-pv.js，预览时藏起来）后面：它认「紧跟头卡」，抢同一个位置会两边来回重插
    const old = hero.nextElementSibling && hero.nextElementSibling.matches('.gzac-card:not(.gzid-card)') ? hero.nextElementSibling : hero;
    if (!cardEl || !cardEl.isConnected || cardEl.previousElementSibling !== old) {
      if (cardEl) cardEl.remove();
      cardEl = document.createElement('div');
      cardEl.className = 'gzmp-card gzac-card gzid-card';
      old.after(cardEl);
      cardEl.addEventListener('click', (e) => {
        if (e.target.closest('[data-pwrow]')) pwDialog();
        else if (e.target.closest('[data-mailrow]')) bindMail();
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
  function paint() { paintHero(); paintCard(); paintIn(); }

  /* ── 开局：「开始游戏」（= 游客，分到玩家号）/「我有账号」── */
  function paintEntry() {
    const box = document.querySelector('.gzac-entry');
    if (!box || box.dataset.gzid) return;
    box.dataset.gzid = '1';
    const g = box.querySelector('[data-ent="guest"]'), l = box.querySelector('[data-ent="login"]');
    if (!g || !l) return;
    // 2026-12-17 用户：主流玩家一上来只点「开始游戏」，不用想；换设备的少数人点下面一行小字「已有账号登录」
    g.querySelector('b').textContent = '开始游戏';
    g.classList.add('is-primary');
    l.hidden = true; l.style.display = 'none';
    box.insertAdjacentHTML('beforeend', '<button type="button" class="gzid-has" data-idlogin>已有账号登录</button>');
  }

  // 点击：复制玩家号、底下登录；游客没钥匙时点名字 / 头像 = 设置密码（原来是去登录）
  root.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const cp = t.closest('[data-copy]');
    if (cp) {
      e.preventDefault();
      try { navigator.clipboard.writeText(cp.dataset.v); } catch (_) { /* */ }
      const i = cp.querySelector('i'); i.innerHTML = IC.ok; cp.classList.add('is-ok');
      clearTimeout(cp.t); cp.t = setTimeout(() => { i.innerHTML = IC.copy; cp.classList.remove('is-ok'); }, 1300);
      return;
    }
    if (t.closest('[data-idlogin]')) { e.preventDefault(); login('id'); return; }
    if (!user() && !keyed() && t.closest('.gzmp-hero [data-edit], .gzmp-hero [data-gtag]')) {
      e.preventDefault(); e.stopImmediatePropagation(); pwDialog();
    }
  }, true);

  function boot() {
    new MutationObserver(() => { paint(); paintEntry(); watchBox(); }).observe(document.body, { childList: true, subtree: true });
    paint(); paintEntry(); watchBox();
    const A = Auth(); if (A && A.onChange) A.onChange(() => setTimeout(paint, 0));
    const v = (q.match(/[?&]gzid=([^&]*)/) || [])[1] || '';
    if (/pw/.test(v)) setTimeout(pwDialog, 1500);
    if (/in/.test(v)) setTimeout(() => login('id'), 1500);
    if (/bind/.test(v)) setTimeout(bindMail, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/assets/css/gongzhu-id-pv.css' + (root.GZ_BUILD ? '?v=' + root.GZ_BUILD : '');
  document.head.appendChild(css);
  root.GongzhuId = { pid, pwDialog, login, bindMail };
})(window);
