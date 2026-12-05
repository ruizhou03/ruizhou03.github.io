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
  const norm = (s) => String(s || '').toUpperCase().replace(/[\s\-_]/g, '');
  const loggedIn = () => !!(W() && W().loggedIn && W().loggedIn());

  const CSS = `
.zx-btn{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 13px 0 10px;border-radius:18px;border:1.5px solid #1d1b18;background:#fffdf8;color:#1d1b18;font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;box-shadow:0 2px 0 #1d1b18;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zx-btn svg{width:18px;height:18px}
.zx-btn:active{transform:translateY(2px);box-shadow:none}
.zx-mask{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(29,27,24,.42);opacity:0;transition:opacity .2s ease}
.zx-mask.is-on{opacity:1}
.zx-card{box-sizing:border-box;position:relative;width:min(360px,100%);max-height:calc(100vh - 40px);overflow:auto;padding:20px 18px 18px;border:1.5px solid #1d1b18;border-radius:18px;background:#fffdf8;color:#1d1b18;box-shadow:0 4px 0 #1d1b18;font:500 14px/1.45 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;transform:translateY(10px);transition:transform .2s ease}
.zx-mask.is-on .zx-card{transform:none}
.zx-card h3{margin:0 0 12px;font:900 19px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;text-align:center}
.zx-x{position:absolute;top:10px;right:10px;width:32px;height:32px;padding:0;border:0;background:transparent;color:#6a6358;font-size:22px;line-height:1;cursor:pointer}
.zx-row{display:flex;gap:8px}
.zx-in{box-sizing:border-box;flex:1;min-width:0;height:44px;padding:0 12px;border:1.5px solid #1d1b18;border-radius:12px;background:#f8f4ea;color:#1d1b18;font:700 18px/1 ZM Num,ZM Serif,Georgia,serif;letter-spacing:.12em;text-transform:uppercase;outline:none}
.zx-in::placeholder{letter-spacing:0;font:500 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#a39a8c}
.zx-in:focus{border-color:#b4392c}
.zx-go{flex:none;height:44px;padding:0 18px;border:1.5px solid #1d1b18;border-radius:12px;background:#b4392c;color:#fffdf8;font:700 15px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;box-shadow:0 2px 0 #1d1b18;cursor:pointer}
.zx-go:active{transform:translateY(2px);box-shadow:none}
.zx-go[disabled]{opacity:.55;cursor:default}
.zx-msg{min-height:1.45em;margin:8px 2px 0;font-size:13.5px;color:#6a6358}
.zx-msg:empty{min-height:0;margin:0}
.zx-msg.is-no{color:#b4392c}
.zx-msg.is-ok{color:#3f7a52;font-weight:700}
.zx-msg button{margin-left:6px;padding:3px 10px;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8;color:#1d1b18;font:700 13px/1.2 inherit;cursor:pointer}
.zx-hint{margin:12px 0 0;padding:10px 12px;border-radius:12px;background:#f3ecdd;font-size:13px;color:#6a6358}
.zx-hint p{margin:0 0 3px}
.zx-hint p:last-child{margin:0}
.zx-hint b{color:#b4392c}
.zx-hint .sm{margin-top:6px;font-size:12px;color:#8a8275}
.zx-adm{margin-top:16px;padding-top:14px;border-top:1px dashed rgba(29,27,24,.3)}
.zx-adm h4{margin:0 0 10px;font:900 15px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif}
.zx-adm h4 small{margin-left:6px;font-weight:500;font-size:12px;color:#8a8275}
.zx-f{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.zx-f label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#6a6358}
.zx-f label.w{grid-column:1/-1}
.zx-f input{box-sizing:border-box;width:100%;height:36px;padding:0 10px;border:1.5px solid #1d1b18;border-radius:10px;background:#f8f4ea;color:#1d1b18;font:700 15px/1 ZM Num,ZM Serif,Georgia,serif;outline:none;min-width:0}
.zx-f input[name=note]{font:500 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif}
.zx-mk{margin-top:10px;width:100%;height:40px;border:1.5px solid #1d1b18;border-radius:12px;background:#1d1b18;color:#fffdf8;font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zx-new{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding:10px 12px;border-radius:12px;background:#efe6d2}
.zx-new b{font:900 22px/1 ZM Num,Georgia,serif;letter-spacing:.1em}
.zx-new button,.zx-list button{padding:4px 10px;border:1.5px solid #1d1b18;border-radius:999px;background:#fffdf8;color:#1d1b18;font:700 12.5px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zx-list{margin:12px 0 0;padding:0;list-style:none}
.zx-list li{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid rgba(29,27,24,.1);font-size:12.5px;color:#6a6358}
.zx-list li>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zx-list li b{font:700 13.5px/1 ZM Num,Georgia,serif;color:#1d1b18;letter-spacing:.06em;margin-right:4px}
.zx-list li.is-dead{opacity:.5}
`;
  const TICKET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3.5 7.5a1.5 1.5 0 0 1 1.5-1.5h14a1.5 1.5 0 0 1 1.5 1.5v2.2a2.3 2.3 0 0 0 0 4.6v2.2a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-2.2a2.3 2.3 0 0 0 0-4.6z"/><path d="M14.5 6.5v11" stroke-dasharray="1.6 2"/></svg>';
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

  let mask = null;
  function close() {
    if (!mask) return;
    const m = mask; mask = null;
    m.classList.remove('is-on');
    setTimeout(() => m.remove(), 220);
  }

  function open(prefill) {
    css();
    if (mask) close();
    const m = mask = document.createElement('div');
    m.className = 'zx-mask';
    m.innerHTML = '<div class="zx-card" role="dialog" aria-label="兑换码"><button type="button" class="zx-x" aria-label="关闭">×</button>' +
      '<h3>兑换码</h3>' +
      '<div class="zx-row"><input class="zx-in" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="输入兑换码" value="' + esc(norm(prefill)) + '"><button type="button" class="zx-go">兑换</button></div>' +
      '<div class="zx-msg"></div>' +
      '<div class="zx-hint"><p>兑换码在这些地方发放：</p><p>小红书搜索「<b>百变小咪</b>」</p><p>微信公众号搜索「<b>百变小咪</b>」</p><p class="sm">每个码每个账号只能兑换一次。</p></div>' +
      '<div class="zx-adm" hidden></div></div>';
    document.body.appendChild(m);
    requestAnimationFrame(() => m.classList.add('is-on'));
    const card = m.querySelector('.zx-card'), inp = m.querySelector('.zx-in'), go = m.querySelector('.zx-go'), msg = m.querySelector('.zx-msg');
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    m.querySelector('.zx-x').addEventListener('click', close);
    const say = (t, cls, html) => { msg.className = 'zx-msg' + (cls ? ' is-' + cls : ''); if (html) msg.innerHTML = html; else msg.textContent = t || ''; };
    const needLogin = () => {
      say('', 'no', esc(ERR.need_login) + '<button type="button" data-zrlogin>登录</button>');
      const b = msg.querySelector('[data-zrlogin]');
      if (b) b.addEventListener('click', () => { if (root.ZhamaoProfile && root.ZhamaoProfile.login) root.ZhamaoProfile.login(); else if (root.SiteAuth && root.SiteAuth.openLogin) root.SiteAuth.openLogin(); });
    };
    inp.addEventListener('input', () => { if (msg.classList.contains('is-no')) say(''); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    let busy = false;
    async function submit() {
      if (busy) return;
      const c = norm(inp.value);
      if (!c) { say('先输入兑换码', 'no'); inp.focus(); return; }
      if (!/^[A-Z0-9]{4,16}$/.test(c)) { say(ERR.no_code, 'no'); return; }
      if (!loggedIn()) { needLogin(); return; }
      if (!W() || !W().redeem) { say('网络不太好，过一会儿再试', 'no'); return; }
      busy = true; go.disabled = true; say('兑换中…');
      try {
        const r = await W().redeem(c);
        const amt = (r && r.d) || 0;
        say('兑换成功，+' + fmt(amt) + ' 小鱼干', 'ok');
        inp.value = '';
        if (root.ZhamaoProfile && root.ZhamaoProfile.isOpen && root.ZhamaoProfile.isOpen() && root.ZhamaoProfile.addFish) setTimeout(() => { close(); root.ZhamaoProfile.addFish(null, amt); }, 900);
        else if (W().nudge) W().nudge();
      } catch (e) {
        const code = e && e.body && e.body.error;
        if (code === 'need_login') needLogin();
        else say(ERR[code] || '网络不太好，过一会儿再试', 'no');
      } finally { busy = false; go.disabled = false; }
    }
    go.addEventListener('click', submit);
    if (!prefill) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (_) { /* */ } }, 240);
    if (loggedIn() && W() && W().codeAdmin) admin(card.querySelector('.zx-adm'));
    return m;
  }

  /* 站长：发码（金额 / 能兑几次 / 几天内有效 / 说明）+ 最近发过的码（用了几次、停用）。服务器说不是站长就不出这一栏 */
  async function admin(box) {
    let r;
    try { r = await W().codeAdmin({ do: 'list' }); } catch (e) {
      // 白名单里的邮箱却没被认成站长：把服务器看到的写出来（只有站长邮箱的账号会看到这一行，普通玩家不出）
      const w = e && e.body && e.body.why;
      if (w && w.wl && box.isConnected) { box.hidden = false; box.innerHTML = '<div class="zx-msg is-no">站长账号没被认出：' + esc(JSON.stringify(w)) + '</div>'; }
      return;
    }
    if (!box.isConnected) return;
    box.hidden = false;
    box.innerHTML = '<h4>发码<small>只有站长看得到</small></h4>' +
      '<div class="zx-f"><label>每次给多少<input name="amt" inputmode="numeric" value="10000"></label><label>能兑几次<input name="max" inputmode="numeric" value="1"></label>' +
      '<label>几天内有效<input name="days" inputmode="numeric" value="30"></label><label>说明（写进流水）<input name="note" maxlength="24" value="补鱼"></label>' +
      '<label class="w">指定码（不填自动生成）<input name="code" maxlength="16" autocapitalize="characters" spellcheck="false" placeholder="如 XIAOMI2026"></label></div>' +
      '<button type="button" class="zx-mk">生成兑换码</button><div class="zx-msg"></div><div data-zrnew></div><ul class="zx-list"></ul>';
    const v = (n) => box.querySelector('[name=' + n + ']').value.trim();
    const msg = box.querySelector('.zx-msg'), list = box.querySelector('.zx-list'), nw = box.querySelector('[data-zrnew]');
    const EMSG = { bad_amt: '金额要是 100 的整数倍、不超过 100 万', bad_max: '次数 1 到 10 万', bad_days: '天数 0 到 3650（0 = 不过期）', bad_code: '指定码只能用 4–16 位字母和数字', taken: '这个码已经有了，换一个' };
    const day = (ms) => { const d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate(); };
    const paint = (codes) => {
      list.innerHTML = (codes || []).slice(0, 12).map((c) => '<li class="' + (c.dead ? 'is-dead' : '') + '"><span><b>' + esc(c.code) + '</b>' + fmt(c.amt) + ' · ' + c.used + '/' + c.max + (c.exp ? ' · ' + day(c.exp) + '到期' : '') + (c.note ? ' · ' + esc(c.note) : '') + '</span>' +
        (c.dead ? '' : '<button type="button" data-zrcp="' + esc(c.code) + '">复制</button><button type="button" data-zrstop="' + esc(c.code) + '">停用</button>') + '</li>').join('');
    };
    const copy = (t, btn) => {
      const done = () => { if (btn) { const o = btn.textContent; btn.textContent = '已复制'; setTimeout(() => { btn.textContent = o; }, 1200); } };
      try { navigator.clipboard.writeText(t).then(done, done); } catch (_) { done(); }
    };
    paint(r.codes);
    list.addEventListener('click', async (e) => {
      const cp = e.target.closest('[data-zrcp]'), st = e.target.closest('[data-zrstop]');
      if (cp) copy(cp.dataset.zrcp, cp);
      if (st) { try { const x = await W().codeAdmin({ do: 'stop', code: st.dataset.zrstop }); paint(x.codes); } catch (_) { /* */ } }
    });
    box.querySelector('.zx-mk').addEventListener('click', async () => {
      msg.className = 'zx-msg'; msg.textContent = '生成中…';
      try {
        const x = await W().codeAdmin({ do: 'make', amt: Number(v('amt')), max: Number(v('max')), days: Number(v('days')), note: v('note'), code: v('code') || undefined });
        msg.textContent = '';
        nw.innerHTML = '<div class="zx-new"><b>' + esc(x.code) + '</b><button type="button">复制</button></div>';
        nw.querySelector('button').addEventListener('click', (e) => copy(x.code, e.currentTarget));
        box.querySelector('[name=code]').value = '';
        paint(x.codes);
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
      q.delete('zmcode');
      try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (_) { /* */ }
      let n = 0;
      const t = setInterval(() => { if ((W() && document.body) || ++n > 40) { clearInterval(t); open(c); } }, 150);
    }
  } catch (_) { /* */ }

  root.ZhamaoRedeem = { open, close };
})(typeof window !== 'undefined' ? window : globalThis);
