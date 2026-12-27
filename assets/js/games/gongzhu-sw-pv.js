/* 拱猪「切换账号」的界面（2026-12-22 上线，?gzsw=0 不加载）。真正换号（存好、拉存档、换会话）在 gongzhu-acct-pv.js 的 swapTo，这里只管画。
 * 菜单最底下单独一行（gongzhu-mn-pv.js 看到 window.GongzhuSw 才画）→ 点开是账号清单：
 *   现在用的打勾；这台设备上登录过的，点一下就换，不输密码（用户 12-22）；登录过期了的点了再登录一次；两种右边都画箭头（用户 12-22：要统一）；
 *   最后一行「其他账号」（加号，右边不画箭头，用户 12-22）→ 登录框。登录着的时候，登录成功才整个换过去，中途关掉还是原来的账号。
 *   「管理」：把某个账号从清单里移除（公用的设备）。最底下「退出账号」：登录着才有（用户 12-23 去掉个人档案后从那里挪来）。 */
(function () {
  'use strict';
  const A = () => window.GongzhuAcct && window.GongzhuAcct.sw;
  if (!A()) return;
  const INK = '#1d1b18';
  const sv = (p, w) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = {
    chev: sv('<path d="m9.5 6 6 6-6 6"/>'), x: sv('<path d="M7 7l10 10M17 7 7 17"/>'), ok: sv('<path d="m6.5 12.5 3.8 3.8 7.4-8.3"/>', 2.6), plus: sv('<path d="M12 6v12M6 12h12"/>', 1.9),
  };
  const css = document.createElement('style');
  css.textContent = `
/* 切换账号：账号清单 */
.gzsw .gzsw-card { position: relative; width: min(320px, 100%); padding: 22px 14px 14px; border-radius: 18px; border: 1.5px solid ${INK}; box-shadow: 0 3px 0 ${INK}; background: #fffdf8; color: ${INK}; animation: gz-sp-pop .22s cubic-bezier(.3,.8,.4,1); }
.gzsw h2 { margin: 0 0 14px; font-family: inherit; color: inherit; font-size: 19px; font-weight: 700; letter-spacing: .08em; text-align: center; }
.gzsw-x { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; padding: 0; border-radius: 50%; border: 1.5px solid ${INK}; background: #fffdf8; color: ${INK}; display: grid; place-items: center; cursor: pointer; }
.gzsw-x::before { content: ''; position: absolute; inset: -8px; }
.gzsw-x svg { width: 20px; height: 20px; }
.gzsw-row { appearance: none; border: 1.5px solid transparent; background: none; font: inherit; color: inherit; text-align: left; width: 100%; display: grid; grid-template-columns: 46px minmax(0, 1fr) 24px; align-items: center; gap: 12px; padding: 8px 12px 8px 10px; border-radius: 14px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.gzsw-row + .gzsw-row { margin-top: 4px; }
.gzsw-row:active { background: #ebe5d8; } .gzsw-row:focus-visible { outline-offset: -5px; }   /* 这一框能滚，伸出去的焦点框会被切掉 */
.gzsw-row.is-now { border-color: ${INK}; background: #f7f1e4; cursor: default; }
.gzsw-row > i { width: 46px; height: 46px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font-style: normal; font-weight: 700; }
.gzsw-row > i svg { width: 100%; height: 100%; display: block; }
.gzsw-row.is-add > i { border-style: dashed; border-color: rgba(29,27,24,.45); background: none; color: rgba(29,27,24,.7); }
.gzsw-row.is-add > i svg { width: 24px; height: 24px; }
.gzsw-row b { display: block; font-size: 16px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gzsw-row small { display: block; font-size: 12px; line-height: 1.4; color: rgba(29,27,24,.55); font-variant-numeric: lining-nums; }
.gzsw-row > em { width: 24px; height: 24px; border-radius: 50%; background: ${INK}; color: #fffdf8; display: grid; place-items: center; }
.gzsw-row > em svg { width: 17px; height: 17px; }
.gzsw-row > svg { width: 18px; height: 18px; color: rgba(29,27,24,.4); justify-self: center; }
.gzsw-list { max-height: calc(100vh - 150px); overflow-x: hidden; overflow-y: auto; }
.gzsw-out { display: block; margin: 10px auto 0; padding: 8px 18px; border: 0; background: none; font: inherit; font-size: 14px; color: rgba(29,27,24,.55); cursor: pointer; }   /* 登录着才有 */
.gzsw.is-ed .gzsw-out, .gzsw.is-busy .gzsw-out { opacity: .4; pointer-events: none; }
/* 登录框：换到某个认识的账号时，拱猪号那栏换成头像 + 名字，只剩密码 */
.gzsw-to { display: flex; flex-direction: column; align-items: center; margin: -4px 0 14px; color: ${INK}; font-family: 'GZ Serif', 'Noto Serif SC', 'Songti SC', serif; }
.gzsw-to i { width: 72px; height: 72px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; box-sizing: border-box; font-style: normal; }
.gzsw-to i svg { width: 100%; height: 100%; display: block; }
.gzsw-to b { margin-top: 8px; font-size: 18px; line-height: 1.35; }
.gzsw-to small { font-size: 12.5px; color: rgba(29,27,24,.55); font-variant-numeric: lining-nums; }
#sa-overlay.gzsw-known .gzid-sw, #sa-overlay.gzsw-known .gzid-form > .sa-field:first-child { display: none !important; }
/* 点了哪个：那一行转圈，别的先点不动 */
.gzsw.is-busy .gzsw-row, .gzsw.is-busy .gzsw-x, .gzsw.is-busy .gzsw-ed { pointer-events: none; }
.gzsw.is-busy .gzsw-row:not(.is-go) { opacity: .45; }
.gzsw-row > u { width: 20px; height: 20px; justify-self: center; border-radius: 50%; border: 2.2px solid rgba(29,27,24,.18); border-top-color: ${INK}; box-sizing: border-box; animation: gzswSpin .8s linear infinite; }
@keyframes gzswSpin { to { transform: rotate(1turn); } }
.gzsw-ed { position: absolute; top: 12px; left: 14px; height: 32px; padding: 0 4px; border: 0; background: none; font: inherit; font-size: 14px; color: rgba(29,27,24,.62); cursor: pointer; }
.gzsw-row .gzsw-rm { font-weight: 400; justify-self: end; white-space: nowrap; font-size: 13px; line-height: 26px; padding: 0 11px; border-radius: 13px; border: 1.3px solid #b4392c; color: #b4392c; }
.gzsw.is-ed .gzsw-row { grid-template-columns: 46px minmax(0, 1fr) auto; }
.gzsw.is-ed .gzsw-row:is(.is-now, .is-add) { opacity: .4; pointer-events: none; }
.gzsw-row, .gzsw-row > * { transition: opacity .16s; }
/* 移除确认 / 换好了：头像在上、字在下 */
.gzsw-cf { width: min(300px, 100%); padding: 24px 18px 18px; border-radius: 18px; border: 1.5px solid ${INK}; box-shadow: 0 3px 0 ${INK}; background: #fffdf8; color: ${INK}; text-align: center; animation: gz-sp-pop .22s cubic-bezier(.3,.8,.4,1); }
.gzsw-cf > i { width: 76px; height: 76px; margin: 0 auto 12px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font-style: normal; font-weight: 700; }
.gzsw-cf > i svg { width: 100%; height: 100%; display: block; }
.gzsw-cf > b { display: block; font-size: 19px; line-height: 1.4; }
.gzsw-cf > p { margin: 6px 0 0; font-size: 13.5px; line-height: 1.6; color: rgba(29,27,24,.62); }
.gzsw-cf .gzmp-ra { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 18px; }
.gzsw-done { background: rgba(29,27,24,.18); transition: opacity .25s; }
.gzsw-done .gzsw-cf { width: auto; min-width: 190px; padding: 22px 26px 18px; }
.gzsw-done.is-off { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .gzsw .gzsw-card, .gzsw-cf { animation: none; } }
`;
  document.head.appendChild(css);

  const q = (s, r) => (r || document).querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const face = (id) => { const G = window.GongzhuAvatars; return (id && G && G.svg && G.svg(id)) || '我'; };
  const busyNote = () => { if (window.GZ_NOTICE) window.GZ_NOTICE({ kind: 'net', title: '网络不可用', note: '请稍后再试' }); };
  const layer = (html, cls) => { const m = document.createElement('div'); m.className = 'gzmp-mask is-solo ' + (cls || ''); m.innerHTML = html; document.body.appendChild(m); return m; };
  let box = null, wasH = 0;   // 开着的清单；wasH：刚收掉那张多高
  const shut = () => { if (box) { wasH = q('.gzsw-card', box).offsetHeight; box.remove(); box = null; } };

  function rows(ed) {
    const l = A().list();
    return l.map((x, i) => '<button type="button" class="gzsw-row' + (x.now ? ' is-now' : '') + '" data-o="' + esc(x.o) + '"' + (x.now ? ' aria-current="true"' : '') + '><i>' + face(x.av) + '</i><span><b>' + esc(x.nick || '拱猪玩家') + '</b>' + (x.gid ? '<small>拱猪号 ' + esc(x.gid) + '</small>' : '') + '</span>' +
      (x.now ? '<em>' + IC.ok + '</em>' : ed ? '<strong class="gzsw-rm">移除</strong>' : IC.chev) + '</button>').join('') +
      '<button type="button" class="gzsw-row is-add" data-o=""><i>' + IC.plus + '</i><span><b>其他账号</b></span></button>';
  }
  function open(ed) {
    shut();
    const more = A().list().length > 1; ed = !!ed && more;
    const m = box = layer('<div class="gzsw-card" role="dialog" aria-label="切换账号"><h2>切换账号</h2>' + (more ? '<button type="button" class="gzsw-ed" data-ed>' + (ed ? '完成' : '管理') + '</button>' : '') +
      '<button type="button" class="gzsw-x" data-x aria-label="关闭">' + IC.x + '</button><div class="gzsw-list">' + rows(ed) + '</div>' + (window.SiteAuth && window.SiteAuth.isLoggedIn() ? '<button type="button" class="gzsw-out" data-logout>退出账号</button>' : '') + '</div>', 'gzsw' + (ed ? ' is-ed' : ''));
    if (open.quiet) { q('.gzsw-card', m).style.animation = 'none'; open.quiet = false; }
    m.addEventListener('click', (e) => {
      if (m.classList.contains('is-busy')) return;
      if (e.target === m || e.target.closest('[data-x], [data-logout]')) { shut(); return; }   // 退出账号：确认弹窗由 gongzhu-acct-pv.js 认 data-logout 来开
      if (e.target.closest('[data-ed]')) { open.quiet = true; open(!ed); return; }
      const b = e.target.closest('[data-o]'); if (!b) return;
      const x = A().list().find((y) => y.o === b.dataset.o);
      if (ed) { if (x && !x.now) remove(x); return; }
      if (!b.dataset.o) { shut(); signIn(null); return; }
      if (!x || x.now) { shut(); return; }
      go(x, b);
    });
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !m.classList.contains('is-busy')) shut(); });
    q('.gzsw-row', m).focus({ preventScroll: true });
  }
  const spin = (b) => { const m = box; if (!m || !b) return; m.classList.add('is-busy'); b.classList.add('is-go'); [...b.children].slice(2).forEach((c) => c.remove()); b.insertAdjacentHTML('beforeend', '<u role="status" aria-label="正在切换"></u>'); };
  async function go(x, b) {
    spin(b);
    if (!x.ready) { shut(); signIn(x); return; }
    end(await A().to(x.o), x);
  }
  function end(r, x) {
    if (r === 'ok') return;   // 页面马上刷新，转圈留着
    shut();
    if (r === 'login') signIn(x); else if (r === 'net') busyNote();
  }
  function remove(x) {
    const m = layer('<div class="gzsw-cf" role="alertdialog" aria-label="移除账号"><i>' + face(x.av) + '</i><b>移除「' + esc(x.nick) + '」？</b>' + (x.pw || x.mail ? '' : '<p>未设置密码，移除后无法找回</p>') +
      '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-no>取消</button><button type="button" class="gzmp-btn is-pri" data-yes>移除</button></div></div>');
    m.addEventListener('click', (e) => {
      const y = e.target.closest('[data-yes]');
      if (!y && e.target !== m && !e.target.closest('[data-no]')) return;
      m.remove();
      if (y) { A().drop(x.o); open.quiet = true; open(true); }
    });
  }

  /* 登录框（x = 清单里登录过期的那个；null = 其他账号）。登录着、或者选定了是谁：登上了整个换过去，现在的进度留在原来的账号里；
   * 游客点「其他账号」就是平常的登录：手上的进度照旧跟着进账号 / 问留哪一份。
   * again = 菜单里的「重新登录」：登录掉了、还是同一个账号，走平常的登录，本机这份接着用 */
  function signIn(x, again) {
    const G = window.GongzhuId, S = window.GongzhuAcct, on = !!(window.SiteAuth && window.SiteAuth.isLoggedIn()), swap = !again && (on || !!x);
    const h = wasH; wasH = 0;
    if (G && G.login) G.login('id', true); else S.login(true);
    // 登录框接着清单那么高露出来，再长到自己的高度（长的那段是 gongzhu-acct-pv.js 的 ResizeObserver），别一下子大一圈（2026-12-27 刁钻测试第五十八轮）
    const c = h && q('#sa-overlay .sa-card');
    if (c && c.offsetHeight > h) {
      c.style.height = h + 'px'; c.style.overflow = 'hidden';
      requestAnimationFrame(() => requestAnimationFrame(() => { c.style.height = c.style.overflow = ''; }));
    }
    if (!swap && !again) return;
    if (swap) A().login({
      start: (o, u) => { const ov = q('#sa-overlay'); if (ov) ov.classList.remove('open'); open(); const b = [...box.querySelectorAll('[data-o]')].find((y) => y.dataset.o === o) || q('.is-add', box); spin(b); },
      end: (r) => end(r === 'same' ? 'same' : r, x),
    });
    let n = 0;
    const iv = setInterval(() => {
      const ov = q('#sa-overlay'), t = q('#sa-title'), f = ov && q('.gzid-form', ov);
      if (!ov || !ov.classList.contains('open') || !f) { if (++n > 100) clearInterval(iv); return; }
      clearInterval(iv);
      const id = q('#gzid-in-id', f), pw = q('#gzid-in-pw', f), sb = q('.sa-submit', f), mail = q('#sa-email'), tab = (k) => { const b = q('.gzid-sw [data-t="' + k + '"]', ov); if (b) b.click(); };
      const plain = () => { ov.classList.remove('gzsw-known'); const h = q('.gzsw-to', ov); if (h) h.remove(); id.readOnly = false; };
      t.textContent = again ? '重新登录' : '切换账号'; if (!again) sb.textContent = '切换';
      if (x) {
        t.insertAdjacentHTML('afterend', '<div class="gzsw-to"><i>' + face(x.av) + '</i><b>' + esc(x.nick) + '</b>' + (x.gid ? '<small>拱猪号 ' + esc(x.gid) + '</small>' : '') + '</div>');
        ov.classList.add('gzsw-known');
        if (mail && x.mail) window.SiteAuth.fillEmail(x.mail); else if (mail && x.tip) mail.placeholder = x.tip;
        // 号这一格是藏着的：手机记着别人的密码（两个人共用一台），自动填会连号一起换掉，上面写着老张、登上的却是老李 → 只读，只认清单里点的这个号（2026-12-27 刁钻测试第三十三轮）
        if (x.pw || !(x.mail || x.tip)) { id.value = x.gid || ''; id.readOnly = !!x.gid; setTimeout(() => pw.focus(), 90); } else tab('mail');
        if (/^a:/.test(x.o || '')) window.SiteAuth.expect = x.o.slice(2);   // 登上的是别的账号（邮箱记错了）：说一声，不换过去
      }
      if (x || again) window.SiteAuth.known = 2;   // 要登的是已经有的号：邮箱没绑过账号就说没有，别注册一个新号换上去（2 = 在「拱猪号 / 邮箱」两栏之间换也一直算）
      const mo = new MutationObserver(() => { if (ov.classList.contains('open')) return; mo.disconnect(); window.SiteAuth.expect = ''; A().off(); plain(); id.value = ''; sb.textContent = '登录'; });
      mo.observe(ov, { attributes: true, attributeFilter: ['class'] });
    }, 50);
  }

  // 换好了、页面刷新后：露一下是谁，自己收
  function done() {
    let k = ''; try { k = sessionStorage.getItem('gzacct.swok'); sessionStorage.removeItem('gzacct.swok'); } catch (_) { /* */ }
    if (!k) return;
    const show = () => {
      const x = A().list()[0], m = layer('<div class="gzsw-cf" role="status"><i>' + face(x.av) + '</i><b>' + esc(x.nick) + '</b><p>已切换账号</p></div>', 'gzsw-done');
      const off = () => { m.classList.add('is-off'); setTimeout(() => m.remove(), 260); };
      const t = setTimeout(off, 1500);
      m.addEventListener('click', () => { clearTimeout(t); off(); });
    };
    if (window.GZFlow) window.GZFlow.add({ id: 'swok', tier: 'who', ord: -1, show }); else setTimeout(show, 1200);
  }
  // 上一次点了切换 / 退出、正赶上页面刷新（gongzhu-acct-pv.js 的 want）：接着替他做完
  function resume() {
    let w = null; try { w = JSON.parse(sessionStorage.getItem('gzacct.want')); sessionStorage.removeItem('gzacct.want'); } catch (_) { /* */ }
    if (!w || Math.abs(Date.now() - w[1]) > 60000) return;
    let n = 0;
    const seen = () => { const b = q('[data-cover=solo]'); return !!b && b.getClientRects().length > 0; };
    const iv = setInterval(() => {
      if (++n > 100) { clearInterval(iv); return; }
      if (!window.GongzhuAcct || !A() || !seen()) return;
      clearInterval(iv);
      const all = A().list(), x = all.find((y) => y.o === w[0]);
      if (w[0] === 'out') { if (window.SiteAuth && window.SiteAuth.isLoggedIn() && all[0].o === w[2]) A().out(); return; }
      if (!x || x.now || box) return;
      open.quiet = true; open();
      go(x, [...box.querySelectorAll('[data-o]')].find((y) => y.dataset.o === x.o));
    }, 100);
  }
  window.GongzhuSw = { open: () => open(), again: () => { const x = window.GongzhuAcct.lapsed(); signIn(x && x.o ? x : null, true); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { done(); resume(); }); else { done(); resume(); }
})();
