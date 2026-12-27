/* 百变小咪 · 兑换码（2026-12-05 用户：档案里加一个兑换中心，输码换小鱼干。
 * 不能只是给站长开的后门——普通玩家也要有拿码的途径：码由站长在这里发，活动 / 公众号 / 小红书 / 新手礼包往外送）
 *
 * 入口：猫咪档案右上角「兑换」（所有玩家）；链接 ?zmcode=<码> 打开游戏直接弹兑换卡并填好码。
 * 兑换要登录（后端 action=redeem，每个账号每个码一次）。站长账号在同一张卡下面多一栏「发码」（后端 action=code，只认站长）。
 */
(function (root) {
  'use strict';
  const W = () => root.ZhamaoWallet || null;
  const fmt = (x) => Math.round(Math.abs(x)).toLocaleString('en-US');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 中文输入法打出来的全角字母、数字（ＡＢＣ１２３）先换成普通的；复制来的零宽字去掉（照拱猪刁钻测试第七轮 62 条，2026-12-26）
  const narrow = (v) => { v = String(v || ''); try { v = v.normalize('NFKC'); } catch (_) { /* */ } return v.replace(/[\u200b-\u200d\u2060\ufeff]/g, ''); };
  const norm = (s) => narrow(s).toUpperCase().replace(/[\s\-_]/g, '');
  const CODE_RE = /^[A-Z0-9]{4,16}$/;
  /* 从一段话里认出码：公众号里整句复制（「兑换码：ABCD1234 +10,000」）、贴的是链接，整串去掉空格当然不是码。
   * 整串是码就用整串；不是就一段段看，先挑带字母的那段（「10,000」这种纯数字是金额），再看相邻两段并起来（「ABCD 1234」）；都不是 → 原样（照旧报「没有这个兑换码」） */
  const NOT_CODE = /^(HTTPS?|WWW|COM|CN|RUIZHOU03|TOOLBOX|PUFFCAT|ZHAMAO|ZMCODE|FROM|CODE)$/;
  function pick(raw) {
    const whole = norm(raw);
    if (CODE_RE.test(whole)) return whole;
    const ps = (narrow(raw).slice(0, 2000).toUpperCase().match(/[A-Z0-9]+/g) || []).filter((x) => !NOT_CODE.test(x));
    // 整条链接贴进来：?zmcode= 后面那一段就是（以前把「ZMCODE」也并进去，框里成了 ZMCODEMEOW8888，2026-12-26 刁钻测试）
    const lk = /[?&]zmcode=([^&#\s]+)/i.exec(narrow(raw));
    if (lk) { let c = lk[1]; try { c = decodeURIComponent(c); } catch (_) { /* */ } c = norm(c); if (CODE_RE.test(c)) return c; }
    // 单独一段就是码的先认，再看相邻两段并起来的（「活动 VIP ABCD1234」别并成 VIPABCD1234）
    const cand = ps.concat(ps.slice(1).map((x, i) => ps[i] + x));
    return cand.find((c) => CODE_RE.test(c) && /[A-Z]/.test(c) && /\d/.test(c)) || cand.find((c) => CODE_RE.test(c) && /[A-Z]/.test(c)) || whole;
  }
  const loggedIn = () => !!(W() && W().loggedIn && W().loggedIn());

  const CSS = `
.zx-btn{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 13px 0 10px;border-radius:18px;border:1.5px solid #1d1b18;background:#fffdf8;color:#1d1b18;font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;box-shadow:0 2px 0 #1d1b18;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zx-btn svg{width:18px;height:18px}
.zx-btn:active{transform:translateY(2px);box-shadow:none}
.zx-mask{position:fixed;left:0;right:0;bottom:0;top:0;z-index:var(--zmz-pop,300);display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(29,27,24,.38);opacity:0;transition:opacity .2s ease}
.zx-mask.is-on{opacity:1}
.zx-card{box-sizing:border-box;position:relative;width:min(340px,100%);max-height:calc(100% - 20px);overflow:auto;padding:22px 20px 18px;border:1.5px solid #1d1b18;border-radius:20px;background:#fffdf8;color:#1d1b18;box-shadow:0 4px 0 #1d1b18;font:500 14px/1.45 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;transform:translateY(10px) scale(.98);transition:transform .22s cubic-bezier(.3,.8,.3,1)}
.zx-mask.is-on .zx-card{transform:none}
.zx-card h3{display:flex;align-items:center;justify-content:center;gap:7px;margin:0 0 16px;font:900 19px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif}
.zx-card h3 svg{width:22px;height:22px;color:#b4392c}
.zx-x{position:absolute;top:12px;right:12px;width:30px;height:30px;padding:0;border:0;border-radius:50%;background:transparent;color:#8a8275;font-size:22px;line-height:1;cursor:pointer}
.zx-row{display:flex;align-items:stretch;height:48px;border:1.5px solid #1d1b18;border-radius:14px;background:#f8f4ea;overflow:hidden;transition:border-color .15s}
.zx-row:focus-within{border-color:#b4392c}
.zx-in{box-sizing:border-box;flex:1;min-width:0;padding:0 14px;border:0;background:transparent;color:#1d1b18;font:700 18px/1 ZM Num,ZM Serif,Georgia,serif;letter-spacing:.14em;text-transform:uppercase;outline:none}
.zx-in::placeholder{letter-spacing:0;font:500 15px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#a39a8c}
.zx-go{flex:none;padding:0 20px;border:0;border-left:1.5px solid #1d1b18;background:#b4392c;color:#fffdf8;font:700 15px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zx-go:active{background:#9a2f24}
.zx-go[disabled]{opacity:.6;cursor:default}
.zx-msg{min-height:1.45em;margin:9px 2px 0;font-size:13.5px;text-align:center;color:#6a6358}
.zx-msg:empty{min-height:0;margin:0}
.zx-msg.is-no{color:#b4392c}
.zx-msg.is-ok{color:#3f7a52;font-weight:700}
.zx-msg button{margin-left:6px;padding:3px 10px;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8;color:#1d1b18;font:700 13px/1.2 inherit;cursor:pointer}
.zx-hint{margin:16px 0 0;text-align:center;font-size:12.5px;line-height:1.7;color:#8a8275}
.zx-hint b{font-weight:700;color:#1d1b18}
.zx-admt{display:block;margin:12px auto 0;padding:4px 10px;border:0;background:transparent;color:#8a8275;font:500 12.5px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zx-admt::after{content:' ›';display:inline-block;transition:transform .15s}
.zx-adm.is-open .zx-admt::after{transform:rotate(90deg)}
.zx-admb{display:none;margin-top:10px;padding-top:14px;border-top:1px dashed rgba(29,27,24,.28)}
.zx-adm.is-open .zx-admb{display:block}
.zx-f{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.zx-f label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#8a8275}
.zx-f label.w2{grid-column:span 2}
.zx-f label.w3{grid-column:1/-1}
.zx-f input{box-sizing:border-box;width:100%;min-width:0;height:36px;padding:0 10px;border:1.5px solid rgba(29,27,24,.5);border-radius:10px;background:#f8f4ea;color:#1d1b18;font:700 15px/1 ZM Num,ZM Serif,Georgia,serif;outline:none}
.zx-f input:focus{border-color:#1d1b18}
.zx-f input[name=note]{font:500 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif}
.zx-f input[name=code]::placeholder{font:500 13px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#a39a8c}
.zx-mk{margin-top:12px;width:100%;height:40px;border:1.5px solid #1d1b18;border-radius:12px;background:#1d1b18;color:#fffdf8;font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zx-new{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding:10px 12px 10px 14px;border-radius:12px;background:#efe6d2}
.zx-new b{font:900 21px/1 ZM Num,Georgia,serif;letter-spacing:.1em}
.zx-new button{padding:5px 12px;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8;color:#1d1b18;font:700 13px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
`;
  const TICKET = window.ZMIC ? window.ZMIC.svg('code') : '';   // 兑换码：图标表那张带骑缝的票
  const ERR = {
    no_code: '没有这个兑换码，检查一下有没有抄错',
    expired: '这个兑换码已经过期了',
    used_up: '这个兑换码已经被领完了',
    already: '这个兑换码你已经兑换过了',
    need_login: '登录后才能兑换',
  };

  function css() {
    if (document.getElementById('zxCss')) return;
    const s = document.createElement('style'); s.id = 'zxCss'; s.textContent = CSS; document.head.appendChild(s);
  }
  const PF = () => root.ZhamaoProfile || null;
  const profOpen = () => !!(PF() && PF().isOpen && PF().isOpen());

  // 从链接 ?zmcode= 进来的：码留在地址栏里，兑到了、或自己关掉卡片才抹掉（以前一打开就抹，刷新一下、换到浏览器，填好的码就没了，2026-12-27 刁钻测试第三十一轮）
  const linkOff = () => {
    try {
      const q = new URLSearchParams(location.search); if (!q.has('zmcode')) return;
      q.delete('zmcode');
      history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    } catch (_) { /* */ }
  };
  // 兑换要先登录：登录框关上、人登上了，兑换卡自己回来，码还填着（以前登录回来卡片没了，得再找一遍入口、再输一遍）
  let backT = 0;
  function backAfterLogin(c) {
    clearInterval(backT);
    let seen = false;
    const t0 = Date.now();
    backT = setInterval(() => {
      const on = !!document.querySelector('#sa-overlay.open');
      if (on) seen = true;
      if (on || (!seen && Date.now() - t0 < 3000)) return;
      clearInterval(backT);
      setTimeout(() => { if (loggedIn() && !mask) open(c); }, 600);   // 关掉没登上：码还在地址栏里，不再弹
    }, 250);
  }

  let mask = null, unsure = null;   // unsure：上一次点了没等到回音的那个码 { c, w 谁的, bal 点之前的余额 }
  function close() {
    if (!mask) return;
    const m = mask; mask = null;
    m.classList.remove('is-on');
    if (PF() && PF().pinMini) PF().pinMini(false);
    setTimeout(() => m.remove(), 220);
  }

  /* 2026-12-05 用户：卡片要简洁好看；档案开着时，蒙版让出档案顶栏、顶栏常驻小鱼干余额（第一格被卡片挡住），兑换成功鱼游进顶栏；流水当场刷新 */
  function open(prefill) {
    css();
    if (mask) close();
    const m = mask = document.createElement('div');
    m.className = 'zx-mask';
    m.innerHTML = '<div class="zx-card" role="dialog" aria-label="兑换码"><button type="button" class="zx-x" aria-label="关闭">×</button>' +
      '<h3>' + TICKET + '兑换码</h3>' +
      '<div class="zx-row"><input class="zx-in" maxlength="400" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="输入兑换码" value="' + esc(pick(prefill)) + '"><button type="button" class="zx-go">兑换</button></div>' +
      '<div class="zx-msg"></div>' +
      '<div class="zx-hint">小红书、微信公众号搜索「<b>百变小咪</b>」<br>关注就能领兑换码</div>' +
      '<div class="zx-adm" hidden></div></div>';
    if (profOpen()) {
      const top = document.querySelector('.zmp .zmp-top');
      if (top) m.style.top = Math.round(top.getBoundingClientRect().bottom) + 'px';
      if (PF().pinMini) PF().pinMini(true);
    }
    document.body.appendChild(m);
    requestAnimationFrame(() => m.classList.add('is-on'));
    const card = m.querySelector('.zx-card'), inp = m.querySelector('.zx-in'), go = m.querySelector('.zx-go'), msg = m.querySelector('.zx-msg');
    const quit = () => { linkOff(); close(); };
    m.addEventListener('click', (e) => { if (e.target === m) quit(); });
    m.querySelector('.zx-x').addEventListener('click', quit);
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing) { e.stopPropagation(); if (!busy) quit(); } });   // Esc / 安卓「返回」：关卡片（底下开着的档案不跟着退）；正在兑换时等它回来
    const say = (t, cls, html) => { msg.className = 'zx-msg' + (cls ? ' is-' + cls : ''); if (html) msg.innerHTML = html; else msg.textContent = t || ''; };
    const needLogin = () => {
      say('', 'no', esc(ERR.need_login) + '<button type="button" data-zrlogin>登录</button>');
      const b = msg.querySelector('[data-zrlogin]');
      if (b) b.addEventListener('click', () => { const c = pick(inp.value); close(); if (c) backAfterLogin(c); if (PF() && PF().login) PF().login(); else if (root.SiteAuth && root.SiteAuth.openLogin) root.SiteAuth.openLogin(); });
    };
    inp.addEventListener('input', (e) => {
      if (msg.classList.contains('is-no')) say('');
      if (!e.isComposing && inp.value.length > 16) inp.value = pick(inp.value).slice(0, 16);   // 贴进来一整句 / 一条链接：框里只留认出来的码（框不再按 20 个字截，以前截掉的正是后面的码）
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    let busy = false;
    async function submit() {
      if (busy) return;
      const c = pick(inp.value);
      if (!c) { say('先输入兑换码', 'no'); inp.focus(); return; }
      if (!CODE_RE.test(c)) { say(ERR.no_code, 'no'); return; }
      if (!loggedIn()) { needLogin(); return; }
      if (!W() || !W().redeem) { say('网络不太好，过一会儿再试', 'no'); return; }
      busy = true; go.disabled = true; say('');
      const balNow = () => (W().state() || {}).bal || 0;
      const me = W().who ? W().who() : '', was = unsure && unsure.c === c && unsure.w === me ? unsure : { c, w: me, bal: balNow() };
      try {
        const r = await W().redeem(c).catch((e) => {
          /* 上一次其实兑上了、只是回话丢在路上：再点一次服务器说「兑换过了」，照兑换成功说，别冲刚兑的人报红字（2026-12-27 刁钻测试第二十八轮） */
          if (was === unsure && e && e.body && e.body.error === 'already' && balNow() > was.bal) return { d: balNow() - was.bal, bal: balNow() };
          throw e;
        });
        unsure = null; linkOff();
        const amt = (r && r.d) || 0, to = (r && r.bal) != null ? r.bal : balNow();
        say('兑换成功 +' + fmt(amt), 'ok');
        inp.value = '';
        if (profOpen() && PF().fishTo) {
          PF().fishTo(go, Math.max(0, to - amt), to, Math.min(5, 2 + Math.round(Math.log10(Math.max(10, amt)) - 2))).then(() => { if (PF().reload) PF().reload(); });
        } else if (W().nudge) W().nudge();
      } catch (e) {
        const code = e && e.body && e.body.error;
        if (!(e && e.status >= 400 && e.status < 500)) unsure = was;
        if (code === 'need_login') needLogin();
        else say(ERR[code] || '网络不太好，过一会儿再试', 'no');
      } finally { busy = false; go.disabled = false; }
    }
    go.addEventListener('click', submit);
    if (!prefill) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (_) { /* */ } }, 240);
    if (loggedIn() && W() && W().codeAdmin) admin(card.querySelector('.zx-adm'));
    return m;
  }

  /* 站长：收在卡片底部一行「发码」里，点开才有表单（2026-12-05 用户：卡片要简洁；发过的码列表不放这里，兑换记录看流水） */
  async function admin(box) {
    let r;
    try { r = await W().codeAdmin({ do: 'list' }); } catch (e) {
      // 白名单里的邮箱却没被认成站长：把服务器看到的写出来（只有站长邮箱的账号会看到这一行，普通玩家不出）
      const w = e && e.body && e.body.why;
      if (w && w.wl && box.isConnected) { box.hidden = false; box.innerHTML = '<div class="zx-msg is-no">站长账号没被认出：' + esc(JSON.stringify(w)) + '</div>'; }
      return;
    }
    if (!box.isConnected || !r) return;
    box.hidden = false;
    box.innerHTML = '<button type="button" class="zx-admt">发码</button><div class="zx-admb">' +
      '<div class="zx-f"><label>金额<input name="amt" inputmode="numeric" value="10000"></label><label>能兑几次<input name="max" inputmode="numeric" value="1"></label><label>有效天数<input name="days" inputmode="numeric" value="30"></label>' +
      '<label>说明<input name="note" maxlength="24" value="福利"></label><label class="w2">指定码<input name="code" maxlength="16" autocapitalize="characters" spellcheck="false" placeholder="不填自动生成"></label></div>' +
      '<button type="button" class="zx-mk">生成兑换码</button><div class="zx-msg"></div><div data-zrnew></div></div>';
    box.querySelector('.zx-admt').addEventListener('click', () => box.classList.toggle('is-open'));
    const v = (n) => box.querySelector('[name=' + n + ']').value.trim();
    const msg = box.querySelector('.zx-admb .zx-msg'), nw = box.querySelector('[data-zrnew]');
    const EMSG = { bad_amt: '金额要是 100 的整数倍、不超过 100 万', bad_max: '次数 1 到 10 万', bad_days: '天数 0 到 3650（0 = 不过期）', bad_code: '指定码只能用 4–16 位字母和数字', taken: '这个码已经有了，换一个' };
    const copy = (t, btn) => {
      const o = btn && btn.textContent;   // 以前不管成没成都写「已复制」
      Promise.resolve(root.ZhamaoCopy && root.ZhamaoCopy(t)).then((ok) => { if (btn) { btn.textContent = ok ? '已复制' : '复制不了'; setTimeout(() => { btn.textContent = o; }, 1200); } });
    };
    box.querySelector('.zx-mk').addEventListener('click', async () => {
      msg.className = 'zx-msg'; msg.textContent = '';
      try {
        const x = await W().codeAdmin({ do: 'make', amt: Number(v('amt')), max: Number(v('max')), days: Number(v('days')), note: v('note'), code: v('code') || undefined });
        nw.innerHTML = '<div class="zx-new"><b>' + esc(x.code) + '</b><button type="button">复制</button></div>';
        nw.querySelector('button').addEventListener('click', (e) => copy(x.code, e.currentTarget));
        box.querySelector('[name=code]').value = '';
      } catch (e) {
        msg.className = 'zx-msg is-no';
        msg.textContent = EMSG[e && e.body && e.body.error] || '没生成成功，过一会儿再试';
      }
    });
  }

  // 档案右上角的入口（在「商店」左边）
  function mount() {
    const host = document.querySelector('.zmp .zmp-topr');
    if (!host || host.querySelector('[data-zrbtn]')) return;
    css();
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'zx-btn'; b.dataset.zrbtn = '1'; b.innerHTML = TICKET + '<span>兑换</span>';
    b.addEventListener('click', (e) => { e.stopPropagation(); open(''); });
    host.insertBefore(b, host.firstChild);
  }
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
  mount();

  // ?zmcode=<码>：打开就弹兑换卡、填好码（等钱包到位）
  try {
    const q = new URLSearchParams(location.search), c = q.get('zmcode');
    if (c) {
      let n = 0;
      const t = setInterval(() => { if ((W() && document.body) || ++n > 40) { clearInterval(t); open(c); } }, 150);
    }
  } catch (_) { /* */ }

  root.ZhamaoRedeem = { open, close };
})(typeof window !== 'undefined' ? window : globalThis);
