/* 百变小咪 · 切换账号 + 退出确认 + 登录掉了请他登回来（2026-12-26 照拱猪 gongzhu-acct-pv.js / gongzhu-sw-pv.js 迁过来；?zmacct=0 关）
 *
 * 和拱猪的差别：拱猪的猪币 / 战绩整份存在本机、靠「整份存档备份到服务器 + 对账」跟账号走；百变小咪的小鱼干、流水、勋章、签到、任务
 * 本来就以服务器为准（/api/zmw，按 a:账号 / d:设备号分开；登录时游客钱包并进账号），所以存档同步那一大块不用搬，只搬账号这层：
 *  · 切换账号：这台设备上登录过的账号点一下就换、不输密码（换走时留下的登录凭证，服务器那边一年不用 / 改过密码就失效，失效了点了再登录一次）；
 *    最后一行「其他账号」→ 登录框，登录成功才整个换过去，中途关掉还是原来的账号；「管理」把某个账号从清单里移除；最底下「退出账号」。
 *    没有拱猪的「玩家号」（百变小咪没有对外的号）。游客号平时不列（登录时小鱼干已经并进账号）；只有被另一个游客换下来的才列（见 keepGuest）。
 *  · 退出账号先问一句；退出、切换之前都等手上没确认的小鱼干加减落定，落不了（断网）就先不动，免得那几笔丢了。
 *  · 换个浏览器接着玩：微信 → Safari → 桌面图标，带一张一次性的票接上同一个账号 / 游客（见 handIn）。
 *  · 登录过的账号突然没了登录（登录过期 / 在别的页面退了）：不弹窗（用户 12-26），切换账号清单里还留着他，点一下登回来。
 * 换号的先后（同拱猪 swapTo）：①小鱼干落定 → ②拿到对方能用的会话（失效了才请他登录）→ ③一口气换掉会话 + 这个账号自己的名字头像 / 单机存档 / 联机房间，刷新。
 * 前两步哪步不成都原地不动。只在主页面换（打着牌、在房间里都不换）。 */
(function (root) {
  'use strict';
  if (/[?&]zmacct=0\b/.test(location.search)) return;
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const AUTH_URL = (root.ZMACCT_URL || (LOCAL ? 'http://127.0.0.1:8789' : 'https://zircon-urge.fly.dev')) + '/api/auth';
  const LIST = 'zm.acct.list';   // 本机：[{ o: 'a:账号号' | 'd:换下来的游客设备号', nick, av, mail, rt, prof, game, room }]；rt 只留给「换走了的」账号，正在用的那个在 site.auth 里
  const CUR = 'zm.acct.cur';     // 本机：现在（上次）登录着的是谁；自己点退出时清掉。打开时没登录、这里却还记着 = 登录掉了
  const SWAP = 'zm.acct.swap';   // 另开着的标签页看到它变了就刷新
  const OK = 'zmacct.swok';      // sessionStorage：刷新后露一下换成了谁
  const KEEP = { prof: 'zm.profile.v1', game: 'zm.game.v1', room: 'zhamao.online.v1' };   // 跟着账号走的本机东西：名字头像、单机没打完的那局、联机房间
  const INK = '#1d1b18';

  const A = () => root.SiteAuth || null;
  const W = () => root.ZhamaoWallet || null;
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* 满了 / 无痕 */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch (_) { /* */ } },
  };
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; } };
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const user = () => { const a = A(); return a && a.isLoggedIn && a.isLoggedIn() && a.getUser ? a.getUser() : null; };
  const owner = () => { const u = user(); const id = u && (u.accountId || u.id); return id ? 'a:' + id : ''; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const why = (w) => { try { if (root.__zmWhy) root.__zmWhy('账号：' + (w || '')); } catch (_) { /* */ } };   // 重新加载记原因（index.html）

  // ── 清单 ──
  /* 从清单里点着换来换去的游客和账号：各玩各的，游客的金币不并进账号，要能原样换回来（zhamao-wallet.js 的 apart 看这张单子，在上面就不带 guest）。
   * { 游客设备号: ['a:账号号', …] }，一直记着：原来只记最近一个游客，退出账号、登录过期就忘了，同一个账号再登回来，
   * 清单里的那个游客就被并进去、清单里没了他、福利那部分金币也没了（2026-12-27 刁钻测试第三十四轮）。
   * 单子上没有的账号（新注册的、头一次在这里登录的），他自己在登录框里登录照旧并进去 */
  const BY = 'zm.acct.by', APART = 'zm.acct.apart';   // APART：2026-12-27 上午那一版记的，只有一个设备号；读一次、并进 BY 就删
  const byAll = () => { const m = J(ls.get(BY), {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; };
  const apart = (d, o) => { const l = d && byAll()[d]; return Array.isArray(l) && l.includes(o); };
  function setApart(d, o) {
    if (!d || !/^a:./.test(o || '') || apart(d, o)) return;
    const m = byAll(), l = (Array.isArray(m[d]) ? m[d] : []).concat(o).slice(-8);
    delete m[d]; m[d] = l; Object.keys(m).slice(0, -24).forEach((k) => delete m[k]);   // 清单里游客最多留 20 个
    ls.set(BY, JSON.stringify(m));
  }
  /* 游客自己登录、并进了哪些账号 { 游客设备号: ['a:账号号', …] }：他后来点着换去别的账号、再点回来，还是并在里面的，不能又当成各玩各的——
   * 不然清单里冒出一个空的「小号」，账号手里打到一半的局也被收到它名下（2026-12-27 刁钻测试第三十七轮） */
  const INTO = 'zm.acct.into', intoAll = () => { const m = J(ls.get(INTO), {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; };
  const into = (d, o) => { const l = d && intoAll()[d]; return Array.isArray(l) && l.includes(o); };
  function setInto(d, o) {
    if (!d || !/^a:./.test(o || '') || into(d, o)) return;
    const m = intoAll(), l = (Array.isArray(m[d]) ? m[d] : []).concat(o).slice(-8);
    delete m[d]; m[d] = l; Object.keys(m).slice(0, -24).forEach((k) => delete m[k]);
    ls.set(INTO, JSON.stringify(m));
  }
  const GUEST = 'zm.acct.guest';   // 从账号点着换成的那个游客：「拱猪」据此知道不是登录掉了，也跟着换
  const anon = () => ls.get('gs.did.anon.v1') || '';
  const list = () => { const l = J(ls.get(LIST), []), g = user() && anon() && !apart(anon(), owner()) ? 'd:' + anon() : ''; return (Array.isArray(l) ? l : []).filter((x) => x && /^[ad]:./.test(x.o || '') && x.o !== g); };   // g：这个游客已经并进现在的账号了，不再单独列
  const putList = (l) => {   // 账号最多留 8 个，去掉的能再登录回来；没登录的只有这里一个入口，不跟账号抢位置（2026-12-27 刁钻测试第三十四轮）
    const many = (g, n) => l.filter((x) => isG(x.o) === g).slice(-n), keep = new Set(many(false, 8).concat(many(true, 20)));
    ls.set(LIST, JSON.stringify(l.filter((x) => keep.has(x))));
  };
  const upsert = (l, x) => { const i = l.findIndex((y) => y.o === x.o), n = l.slice(); if (i < 0) n.push(x); else n[i] = Object.assign({}, n[i], x); return n; };
  function face() {
    const p = J(ls.get(KEEP.prof), {}), u = user();
    return { nick: p.nick || (u && u.nick) || '', av: p.avatar || '', mail: (u && u.email) || '' };
  }
  // 登录着的随手记进清单（名字、头像、邮箱）：以后登录掉了、或者换走了，清单里还认得他
  function note() {
    const o = owner(); if (!o || frozen) return;
    if (ls.get(CUR) !== o) ls.set(CUR, o);
    const l = list(), x = Object.assign({ o }, face()), y = l.find((q) => q.o === o);
    if (!y || ['nick', 'av', 'mail'].some((k) => y[k] !== x[k])) putList(upsert(l, x));
  }
  const avSvg = (id) => { const G = root.GongzhuAvatars; return id && G && G.byId && G.byId[id] ? G.byId[id].svg : ''; };
  const faceHtml = (x) => avSvg(x.av) || esc(String(x.nick || x.mail || '我').slice(0, 1));
  const isG = (o) => /^d:/.test(o || '');
  const label = (x) => x.nick || (x.mail ? x.mail.split('@')[0] : '') || '小咪玩家';
  const mailHint = (m) => { if (!m) return ''; const [a, b] = m.split('@'); return (a.length <= 2 ? a : a.slice(0, 2) + '…') + (b ? '@' + b : ''); };

  // ── 换号前后 ──
  const atHome = () => { const c = document.getElementById('zmCover'); return !!c && !c.hidden; };
  // 小鱼干没确认的加减落定了没有（最多等 8 秒；没有钱包就当落定）
  async function settled() {
    const w = W(); if (!w || !w.idle) return true;
    for (let t = Date.now(); Date.now() - t < 8000; await wait(250)) if (w.idle()) return true;
    return false;
  }
  async function post(url, body, head) {
    const ac = root.AbortController ? new AbortController() : null, tm = ac && setTimeout(() => ac.abort(), 15000);
    try {
      const res = await fetch(url, Object.assign({ method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head || {}), body: JSON.stringify(body || {}) }, ac ? { signal: ac.signal } : {}));
      return { s: res.status, j: await res.json().catch(() => ({})) };
    } finally { clearTimeout(tm); }
  }
  // 用留下的凭证换一对新的。回话半路丢了再要一次：旧票 30 秒内重放，服务器回同一对
  const renew = (rt) => { const f = () => post(AUTH_URL + '?action=refresh', { refreshToken: rt }); return f().catch(() => wait(600).then(f)); };
  const dropSession = (tok) => { if (tok) post(AUTH_URL + '?action=logout', {}, { Authorization: 'Bearer ' + tok }).catch(() => {}); };

  /* 换人要把两边的名字、局、登录凭证都写进本机。手机存满时写进去一半：换走的那个从清单里没了（没登录的就再也点不回去），
   * 或者凭证没写进去、设备号却换了，成了 0 金币的空号（2026-12-27 刁钻测试第三十六轮）→ 动手前先试写一下，不够就先不换 */
  function fits(t) {
    const len = (v) => String(v || '').length, need = 5000 + len(ls.get(LIST)) + ['prof', 'game', 'room'].reduce((n, k) => n + 2 * len(ls.get(KEEP[k])) + len(t && t[k]), 0);
    const ok = () => { try { localStorage.setItem('zm.fit', 'x'.repeat(need)); return true; } catch (_) { return false; } finally { ls.del('zm.fit'); } };
    return ok();
  }

  let swapping = false, frozen = false, outing = false;
  // 要刷新换人了：这一页手里的局 / 房间凭证都是上一个身份的，zhamao.js 的 save() / markAway 看到 __zmFrozen 就不再写回去
  // （以前刷新那一下 pagehide 会把上一个账号没打完的局写进刚摆好的存档，换过去的账号接着打的是别人的局）
  const freeze = () => { frozen = true; root.__zmFrozen = true; };
  /* 换到 o；got = 刚在登录框里登上的会话。结果：'ok'（马上刷新）/ 'same' / 'login'（要登录）/ 'net' / 'full'（手机存满了）/ 'busy' */
  async function swapTo(o, got) {
    if (swapping || frozen || outing || !atHome()) return 'busy';
    swapping = true;
    try { return await swap0(o, got); } catch (_) { return 'net'; } finally { swapping = false; }
  }
  /* 本机摆着的单机局 / 联机房间是谁的：先前退出的人留下的、还没过期的也摆在原处（各自认主人，别人看不到「继续」「回到房间」）。
   * 换号、后来的人开局 / 进房要占这个位置时，先收进 LEFT，写着是谁的；他登回来再摆上。
   * 以前换号时一起收进了现在这个人的清单、开局时直接盖掉：两个人轮流用一台手机，前一个人打到一半的局和房间都没了（2026-12-26 刁钻测试第二十一轮） */
  const LEFT = 'zm.acct.left', SLOT = ['game', 'room'];   // { 'a:账号号': { game, room, at } }，三小时内（局和房间自己半小时就过期）
  const whose = (k) => { const x = J(ls.get(KEEP[k]), null); const w = x && (k === 'room' ? x.who : x.wt && x.wt.who); return /^a:./.test(w || '') ? w : ''; };
  const leftAll = () => { const l = J(ls.get(LEFT), {}), r = {}; Object.keys(l).forEach((o) => { if (l[o] && Date.now() - l[o].at < 3 * 3600e3) r[o] = l[o]; }); return r; };
  const putLeft = (l) => { if (Object.keys(l).length) ls.set(LEFT, JSON.stringify(l)); else ls.del(LEFT); };
  // 摆着的是别人的：收好，腾出位置
  function stow(k) {
    const w = whose(k); if (!w || w === owner()) return;
    const l = leftAll(); l[w] = Object.assign({}, l[w], { [k]: ls.get(KEEP[k]), at: Date.now() });
    putLeft(l); ls.del(KEEP[k]);
  }
  // 收着的 o 的那份，拿出来就不再留着
  function take(o) { const l = leftAll(), x = l[o] || {}; if (l[o]) { delete l[o]; putLeft(l); } return x; }
  // 登录着的这个人有收着的局 / 房间：位置空着（或摆着别人的）就给他摆上；他手里已经有更新的，收着的不要了
  function give() {
    const o = owner(); if (!o || frozen) return;
    const x = take(o), y = list().find((z) => z.o === o) || {}, rest = {};
    let n = 0;
    SLOT.forEach((k) => {
      const v = x[k] || y[k]; if (!v) return;
      stow(k);
      const at = J(ls.get(KEEP[k]), null), id = k === 'game' && at && at.done, w = (J(v, {}) || {}).wt || {};
      if (at && !id) { if (whose(k) !== o) rest[k] = v; return; }   // 游客自己打到一半的先留着，打完再摆
      if (id && (id === w.gid || id === w.tid)) return;   // 就是这一局，已经打完了
      ls.set(KEEP[k], v); n++;
    });
    if (y.game || y.room) putList(upsert(list(), { o, game: null, room: null }));
    if (rest.game || rest.room) { const l = leftAll(); l[o] = Object.assign(rest, { at: x.at || Date.now() }); putLeft(l); }
    const T = root.ZhamaoTable; if (n && T && T.resumeCard) T.resumeCard();
  }
  /* 游客被另一个游客换下来（从微信换过来点了「接着玩」，或在「拱猪」那边换了人）：他的金币还在服务器上，但这台设备再也没有入口回去
   * → 名字头像、打到一半的局收进清单，「切换账号」里点一下就换回来（2026-12-27 刁钻测试第三十三轮）。什么都没玩过的不留 */
  function guestGame(o) { const g = J(ls.get(KEEP.game), null), w = g && g.state && ((g.wt && g.wt.who) || o); return w === o ? ls.get(KEEP.game) : null; }
  function keepGuest(o, n, av) {
    const rm = J(ls.get(KEEP.room), null), room = rm && rm.token && !rm.who ? ls.get(KEEP.room) : null;   // 他坐着的联机房间也收好：不然换过来的人点「回到房间」，坐的是他的座位（第三十五轮）
    if (!isG(o) || !(played(o) || guestGame(o) || room)) return;
    const game = guestGame(o), x = { o, nick: n || '', av: av || '', prof: n ? JSON.stringify({ nick: n, avatar: av || 'cat', own: 1 }) : null, game, room };
    putList(upsert(list(), x));
    if (game) ls.del(KEEP.game);
    if (room) ls.del(KEEP.room);
  }
  /* 登录着的账号和这台设备上的游客各玩各的（退出了、登录过期了又登回来）：跟从清单里点着换一样，他打到一半的局收进他那一行，
   * 不给账号「继续」（票是他的，账号打完服务器不认）；清单里没有他就补上 */
  function aside(here) {   // here = 就在这一页登录的：本机摆着的名字头像还是他的
    const d = anon() || did(); if (!user() || frozen || /^a_/.test(d)) return;
    const due = J(ls.get('zm.acct.due'), {})[d]; if (due && due !== owner()) return;   // 他在另一个游戏里已经并进别的账号了，金币等那个账号来拿（zhamao-wallet.js guestOf）
    if (!apart(d, owner())) {   // 已经并进这个账号：清单里他那一行、存着的档案都不算数了。不去掉的话，再点别的账号时会当成还在，多出一个空的「小号」（2026-12-27 刁钻测试第三十五轮）
      setInto(d, owner());
      /* 他当游客打完、还没报上去的局：金币已经并进这个账号，奖励也归它。不写上的话，没补成就退出、再登录另一个账号，奖励跑到那个账号去了（2026-12-27 刁钻测试第三十八轮） */
      const pl = J(ls.get('zm.wallet.pending'), []);
      if (Array.isArray(pl) && pl.some((x) => x && x.who === 'd:' + d)) { pl.forEach((x) => { if (x && x.who === 'd:' + d) x.who = owner(); }); ls.set('zm.wallet.pending', JSON.stringify(pl)); }
      if ((J(ls.get('zm.wprof.v1'), null) || {}).who === 'd:' + d) ls.del('zm.wprof.v1');
      if (J(ls.get(LIST), []).some((x) => x && x.o === 'd:' + d)) putList(list());
      return;
    }
    const o = 'd:' + d, game = guestGame(o), y = list().find((x) => x.o === o);
    if (!game && (y || !played(o))) return;
    const p = here ? J(ls.get(KEEP.prof), {}) : { nick: ls.get('gs.nick.anon.v1') || '' };
    putList(upsert(list(), Object.assign({ o }, y ? null : { nick: p.nick || '', av: p.avatar || '', prof: p.nick ? JSON.stringify({ nick: p.nick, avatar: p.avatar || 'cat', own: 1 }) : null }, game ? { game } : null)));
    if (!game) return;
    ls.del(KEEP.game);
    const T = root.ZhamaoTable; if (T && T.resumeCard) T.resumeCard();
  }
  // 打开时发现换了游客（在「拱猪」那边换的）：zm.face.v1 里记着原来是谁
  function guestGone() {
    const b = J(ls.get(FO), null), now = meNow();
    if (!b || !isG(b.o) || !isG(now) || b.o === now || user()) return;
    keepGuest(b.o, b.n, b.a);
    giveG();
  }
  // 现在是没登录的游客、清单里他那一行收着打到一半的局（换回来了，或账号退出后又轮到他）：摆上
  function giveG() {
    const o = meNow(), y = !user() && !frozen && isG(o) && list().find((x) => x.o === o); if (!y || !(y.game || y.room)) return;
    SLOT.forEach((k) => { if (!y[k]) return; stow(k); if (!ls.get(KEEP[k])) ls.set(KEEP[k], y[k]); });
    putList(upsert(list(), { o, game: null, room: null }));
    const T = root.ZhamaoTable; if (T && T.resumeCard) T.resumeCard();
  }
  async function swap0(o, got) {
    const a = A(), me = owner() || (isG(o) ? meNow() : nowO()), at = meNow();   // me：换走时留在清单里的那个；平常的游客点账号 = 登录，不留
    if (!a || !a.swapSession) return 'busy';
    if (o === me) { if (got) dropSession(got.token); return 'same'; }
    let s = got || null, t = list().find((x) => x.o === o) || { o };
    if (!fits(t)) { if (got) dropSession(got.token); return 'full'; }
    if (s) putList(upsert(list(), { o, rt: s.refreshToken || '', nick: t.nick || (s.user && s.user.nick) || '', mail: (s.user && s.user.email) || '' }));   // 登上了却没换成（断网）：凭证先留着，下次点一下就行
    if (!(await settled())) return 'net';
    if (isG(o) && navigator.onLine === false) return 'net';   // 换过去要刷新，没网时刷出来的是浏览器的错误页
    if (!s && !isG(o)) {
      if (!t.rt) return 'login';
      const r = await renew(t.rt);
      if (r.s === 401) { putList(upsert(list(), { o, rt: '' })); return 'login'; }
      if (r.s !== 200 || !r.j.token || !r.j.user || 'a:' + r.j.user.accountId !== o) return 'net';
      s = r.j;
      putList(upsert(list(), { o, rt: s.refreshToken || '', mail: s.user.email || '' }));   // 旧票已经作废：新的马上写回
    }
    await a.idle();
    if (meNow() !== at || frozen || !atHome()) return 'busy';
    if (!(await settled())) return 'net';
    // ── 从这里到刷新不再等任何东西 ──
    freeze();
    SLOT.forEach(stow);
    const kept = take(o);
    t = list().find((x) => x.o === o) || t;
    let l = list();
    const keep = !isG(me) || played(me) || !!guestGame(me);
    if (me && keep) l = upsert(l, Object.assign({ o: me, rt: (a.getRefreshToken && a.getRefreshToken()) || '' }, face(), { prof: ls.get(KEEP.prof), game: ls.get(KEEP.game), room: ls.get(KEEP.room) }));
    t = Object.assign({}, t, kept);
    l = upsert(l, { o, rt: '', prof: null, game: null, room: null });   // 换过去以后，凭证在 site.auth 里轮换，这里不留旧的
    putList(l);
    const nick = t.nick || (s && s.user && s.user.nick) || '';
    const prof = t.prof || (nick || t.av ? JSON.stringify({ nick, avatar: t.av || 'cat' }) : null);
    if (prof) ls.set(KEEP.prof, prof); else ls.del(KEEP.prof);   // 这台设备上还没玩过的账号：名字跟账号走，头像照默认的
    ls.del(FO);   // 摆着的已经是他的了（syncFace）
    ['game', 'room'].forEach((k) => { if (t[k]) ls.set(KEEP[k], t[k]); else ls.del(KEEP[k]); });
    // CUR 要赶在换登录之前写：另一个标签页一收到「登录换了」就来看它，看到还是旧的，会当成没人收过、再收一遍，把刚摆好的局收到别人名下（2026-12-27 刁钻测试第三十五轮）
    if (isG(o)) ls.del(CUR); else ls.set(CUR, o);
    if (isG(o)) { a.swapSession(null, o.slice(2)); setApart(o.slice(2), me); ls.set(GUEST, o.slice(2)); ls.del('gzacct.mig'); }   // gzacct.mig：「拱猪」记的「上一个游客已经并进账号」，换了游客就不算数
    else {
      if (isG(me) ? keep : apart(anon(), me) && !into(anon(), o)) setApart(isG(me) ? me.slice(2) : anon(), o);   // 账号换账号：这台设备上的游客和上一个各玩各的，和下一个也是
      a.swapSession(s, null); ls.del(GUEST);
    }
    if (nick) ls.set('gs.nick.v1', nick);
    dropTickets();
    ls.set(SWAP, String(Date.now()));
    try { sessionStorage.setItem(OK, '1'); } catch (_) { /* */ }
    why('本页切换账号');
    location.reload();
    return 'ok';
  }
  function drop(o) {
    const x = list().find((y) => y.o === o);
    if (!x || o === nowO()) return;
    putList(list().filter((y) => y.o !== o));
    if (x.rt) renew(x.rt).then((r) => { if (r.s === 200 && r.j.token) dropSession(r.j.token); }).catch(() => {});   // 凭证顺手吊销
  }
  // 别的标签页换了账号：这一页手里还是上一个账号的，马上停笔、刷新
  root.addEventListener('storage', (e) => {
    if (frozen) return;
    if (e.key === SWAP && e.newValue) { freeze(); reloadSoon('别的页面换了账号'); return; }
    if (e.key === 'gs.did.v1' && !user() && !swapping && isG(pageG) && isG(meNow()) && meNow() !== pageG) { freeze(); reloadSoon('别的页面换了游客'); return; }   // 「拱猪」那边换成了另一个游客
    // 别的页面（拱猪、别的标签）登录 / 退出 / 换了号，没经过这里。等 1.2 秒落定了再比（2026-12-31）：另一页换凭证时可能先清掉、再写回同一个号，
    // 一清一写各来一条通知，以前第一条就当成「退出了」、打着牌整页刷新一次
    if (e.key === AUTH_USER) { clearTimeout(authSettle); authSettle = setTimeout(outside, 1200); }
    if (e.key === KEEP.prof && e.newValue) {   // 另一个窗口改了名字头像：这一页开新局、进房间也用新的（只换手里这份，不碰正打着的局）
      const T = root.ZhamaoTable, me = T && T.profile && T.profile(), n = J(e.newValue, {});
      if (me && n.nick) Object.assign(me, { nick: n.nick, avatar: n.avatar || me.avatar });
    }
  });
  /* 登录变了、却不是在本页换的（拱猪刁钻测试第七轮 67 条 + 第三轮 42 条②）：两个游戏共用一份登录，在拱猪里换了号、
   * 或者另一个标签页登录 / 退出，这一页手里的名字头像、没打完的局、联机房间还是上一个人的，钱包请求却已经按新身份发了。
   * 上一个是账号、现在是另一个账号：把上一个的那几样收进清单、摆上这个账号自己的（没有就空着），刷新后露一下「已切换账号」；
   * 别的变化（游客登录了 / 退出了）：本机东西不动，停笔刷新。打着牌也刷新——再打下去输赢就记到别人头上了（每步都存过，回来能接着打） */
  const AUTH_USER = 'site.auth.user.v1';
  let pageO = '', pageG = '', authSettle = 0;
  function outside() {
    const now = owner();
    if (frozen || swapping || now === pageO) return false;
    const was = pageO, cur = ls.get(CUR);
    pageO = now;
    if (outing && !now) return false;   // 自己点的退出：照旧，不刷新
    freeze();
    // 另一个百变小咪标签页走的 swapTo 已经收好、摆好了（CUR 已是新的）；只有没人收过才收
    if (/^a:/.test(was) && /^a:/.test(now) && cur !== now) {
      SLOT.forEach(stow);   // 上一个人的收好；摆着的正好是现在这个人先前留下的，就不动
      const own = {}; SLOT.forEach((k) => { if (whose(k) === now) own[k] = ls.get(KEEP[k]); });
      const t = Object.assign({}, list().find((x) => x.o === now) || { o: now }, take(now), own);
      // 名字头像：zhamao.js 一打开就把共用昵称（已是新账号的）写进了 zm.profile.v1，所以上一个人的以清单里随手记的为准
      const w = list().find((x) => x.o === was) || {}, p0 = J(ls.get(KEEP.prof), {});
      const wasProf = w.nick || w.av ? JSON.stringify(Object.assign({}, p0, { nick: w.nick || p0.nick, avatar: w.av || p0.avatar })) : ls.get(KEEP.prof);
      let l = upsert(list(), { o: was, prof: wasProf, game: own.game ? null : ls.get(KEEP.game), room: own.room ? null : ls.get(KEEP.room) });
      l = upsert(l, { o: now, prof: null, game: null, room: null });
      putList(l);
      const u = user(), nick = t.nick || (u && u.nick) || '';
      const prof = t.prof || (nick || t.av ? JSON.stringify({ nick, avatar: t.av || 'cat' }) : null);
      if (prof) ls.set(KEEP.prof, prof); else ls.del(KEEP.prof);
      ls.del(FO);
      ['game', 'room'].forEach((k) => { if (t[k]) ls.set(KEEP[k], t[k]); else ls.del(KEEP[k]); });
      ls.set(CUR, now); dropTickets();
      try { sessionStorage.setItem(OK, '1'); } catch (_) { /* */ }
    }
    reloadSoon('登录变了 ' + (was || '游客') + ' → ' + (now || '游客'));
    return true;
  }
  // 正在进联机房间（zhamao.js withConn 里 ZM_ENTERING > 0）：等进房有了结果再刷新，最多等 10 秒（2026-12-26 照拱猪刁钻测试 118 条）
  function reloadSoon(w) {
    let i = 0;
    const go = () => {
      if (root.ZM_ENTERING > 0 && i++ < 100) { setTimeout(go, 100); return; }
      // 座位是上一个人的、不在手上了：网址里的房号先拿掉，不然刷新完又当新来的坐进那间房（2026-12-26 照拱猪）
      const u = new root.URL(location.href), c = u.searchParams.get('room'), N = root.ZhamaoNet;
      if (c && N && (N.readSession() || {}).code !== c) { u.searchParams.delete('room'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
      why(w);
      location.reload();
    };
    setTimeout(go, 200);
  }
  // 返回上一页时浏览器（苹果、微信）把这页冻住又解冻，冻着时收不到 storage 通知（49 条）：解冻回来比一比是不是还是那个人
  root.addEventListener('pageshow', (e) => { if (e.persisted) outside(); });

  // ── 界面 ──
  const sv = (p, w) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const IC = { chev: sv('<path d="m9.5 6 6 6-6 6"/>'), x: sv('<path d="M7 7l10 10M17 7 7 17"/>'), ok: sv('<path d="m6.5 12.5 3.8 3.8 7.4-8.3"/>', 2.6), plus: sv('<path d="M12 6v12M6 12h12"/>', 1.9) };
  const css = document.createElement('style');
  css.textContent = `
.zmac-mask { position: fixed; inset: 0; z-index: var(--zmz-pop, 300); display: grid; place-items: center; padding: 16px; box-sizing: border-box; background: rgba(29,27,24,.38); font-family: 'ZM Serif', 'Songti SC', 'Noto Serif SC', serif; animation: zmacFade .16s ease-out both; }
@keyframes zmacFade { from { opacity: 0; } }
@keyframes zmacPop { from { transform: scale(.94); opacity: 0; } }
.zmac-card, .zmac-cf { position: relative; box-sizing: border-box; border-radius: 18px; border: 1.5px solid ${INK}; box-shadow: 0 3px 0 ${INK}; background: #fffdf8; color: ${INK}; animation: zmacPop .22s cubic-bezier(.3,.8,.4,1); }
.zmac-card { width: min(320px, 100%); padding: 22px 14px 14px; }
.zmac h2 { margin: 0 0 14px; font: 700 19px/1.3 inherit; font-family: inherit; letter-spacing: .08em; text-align: center; }
.zmac-x { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; padding: 0; border-radius: 50%; border: 1.5px solid ${INK}; background: #fffdf8; color: ${INK}; display: grid; place-items: center; cursor: pointer; }
.zmac-x::before { content: ''; position: absolute; inset: -8px; }
.zmac-x svg { width: 20px; height: 20px; }
.zmac-ed { position: absolute; top: 12px; left: 14px; height: 32px; padding: 0 4px; border: 0; background: none; font: inherit; font-size: 14px; color: rgba(29,27,24,.62); cursor: pointer; }
.zmac-list { max-height: calc(100vh - 150px); overflow-x: hidden; overflow-y: auto; }
.zmac-row { appearance: none; border: 1.5px solid transparent; background: none; font: inherit; color: inherit; text-align: left; width: 100%; display: grid; grid-template-columns: 46px 1fr 24px; align-items: center; gap: 12px; padding: 8px 12px 8px 10px; border-radius: 14px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.zmac-row + .zmac-row { margin-top: 4px; }
.zmac-row:active { background: #ebe5d8; }
.zmac-row.is-now { border-color: ${INK}; background: #f7f1e4; cursor: default; }
.zmac-row > i, .zmac-cf > i { border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; font-style: normal; font-weight: 700; box-sizing: border-box; }
.zmac-row > i { width: 46px; height: 46px; font-size: 18px; }
.zmac-row > i svg, .zmac-cf > i svg { width: 100%; height: 100%; display: block; }
.zmac-row.is-add > i { border-style: dashed; border-color: rgba(29,27,24,.45); background: none; color: rgba(29,27,24,.7); }
.zmac-row.is-add > i svg { width: 24px; height: 24px; }
.zmac-row b { display: block; font-size: 16px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.zmac-row small { display: block; font-size: 12px; line-height: 1.4; color: rgba(29,27,24,.55); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.zmac-row > em { width: 24px; height: 24px; border-radius: 50%; background: ${INK}; color: #fffdf8; display: grid; place-items: center; }
.zmac-row > em svg { width: 17px; height: 17px; }
.zmac-row > svg { width: 18px; height: 18px; color: rgba(29,27,24,.4); justify-self: center; }
.zmac-row .zmac-rm { font-weight: 400; justify-self: end; white-space: nowrap; font-size: 13px; line-height: 26px; padding: 0 11px; border-radius: 13px; border: 1.3px solid #b4392c; color: #b4392c; }
.zmac.is-ed .zmac-row { grid-template-columns: 46px 1fr auto; }
.zmac.is-ed .zmac-row:is(.is-now, .is-add) { opacity: .4; pointer-events: none; }
.zmac-out { display: block; margin: 10px auto 0; padding: 8px 18px; border: 0; background: none; font: inherit; font-size: 14px; color: rgba(29,27,24,.55); cursor: pointer; }
.zmac.is-ed .zmac-out, .zmac.is-busy .zmac-out { opacity: .4; pointer-events: none; }
.zmac.is-busy .zmac-row, .zmac.is-busy .zmac-x, .zmac.is-busy .zmac-ed { pointer-events: none; }
.zmac.is-busy .zmac-row:not(.is-go) { opacity: .45; }
.zmac-row > u { width: 20px; height: 20px; justify-self: center; border-radius: 50%; border: 2.2px solid rgba(29,27,24,.18); border-top-color: ${INK}; box-sizing: border-box; animation: zmacSpin .8s linear infinite; }
@keyframes zmacSpin { to { transform: rotate(1turn); } }
.zmac-cf { width: min(300px, 100%); padding: 24px 18px 18px; text-align: center; }
.zmac-cf > i { width: 76px; height: 76px; margin: 0 auto 12px; font-size: 28px; }
.zmac-cf > b { display: block; font-size: 19px; line-height: 1.4; }
.zmac-cf > p { margin: 6px 0 0; font-size: 13.5px; line-height: 1.6; color: rgba(29,27,24,.62); }
.zmac-ra { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 18px; }
.zmac-ra.is-one { grid-template-columns: 1fr; }
.zmac-ra button { appearance: none; height: 42px; border-radius: 999px; border: 1.5px solid ${INK}; background: #fffdf8; color: ${INK}; font: inherit; font-size: 15px; font-weight: 700; letter-spacing: .06em; cursor: pointer; }
.zmac-ra button.is-pri { background: ${INK}; color: #fffdf8; }
.zmac-ra button:active { transform: translateY(1px); }
.zmac-done { background: rgba(29,27,24,.18); transition: opacity .25s; }
.zmac-done .zmac-cf { width: auto; min-width: 190px; padding: 22px 26px 18px; }
.zmac-done.is-off { opacity: 0; }
/* 登录框：换到某个认识的账号时，顶上露他的头像 + 名字 */
.zmac-to { display: flex; flex-direction: column; align-items: center; margin: -4px 0 14px; color: ${INK}; font-family: 'ZM Serif', 'Songti SC', 'Noto Serif SC', serif; }
.zmac-to i { width: 64px; height: 64px; border-radius: 50%; overflow: hidden; border: 1.5px solid ${INK}; display: grid; place-items: center; background: #ebe5d8; box-sizing: border-box; font-style: normal; font-weight: 700; font-size: 24px; }
.zmac-to i svg { width: 100%; height: 100%; display: block; }
.zmac-to b { margin-top: 8px; font-size: 17px; line-height: 1.35; }
@media (prefers-reduced-motion: reduce) { .zmac-mask, .zmac-card, .zmac-cf { animation: none; } }
`;
  document.head.appendChild(css);

  const q = (s, r) => (r || document).querySelector(s);
  const layer = (html, cls) => { const m = document.createElement('div'); m.className = 'zmac-mask ' + (cls || ''); m.innerHTML = html; document.body.appendChild(m); return m; };
  const netNote = () => { if (root.ZhamaoNetCard) root.ZhamaoNetCard('off', '网络不可用，请稍后再试'); };
  function fullNote(x) {
    const m = layer('<div class="zmac-cf" role="alertdialog" aria-label="未能切换"><i>' + faceHtml(x || {}) + '</i><b>未能切换</b><p>手机空间不足</p><div class="zmac-ra is-one"><button type="button" class="is-pri" data-no>知道了</button></div></div>');
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-no]')) m.remove(); });
  }
  let box = null;
  const shut = () => { if (box) { box.remove(); box = null; } };

  function rows(ed) {
    const me = nowO(), l = list(), cur = (!isG(me) && l.find((x) => x.o === me)) || (me ? Object.assign({ o: me }, face()) : null);
    const all = (cur ? [Object.assign({ now: 1 }, cur)] : []).concat(l.filter((x) => x.o !== me));
    return all.map((x) => '<button type="button" class="zmac-row' + (x.now ? ' is-now' : '') + '" data-o="' + esc(x.o) + '"' + (x.now ? ' aria-current="true"' : '') + '><i>' + faceHtml(x) + '</i><span><b>' + esc(label(x)) + '</b>' + (x.mail ? '<small>' + esc(mailHint(x.mail)) + '</small>' : '') + '</span>' +
      (x.now ? '<em>' + IC.ok + '</em>' : ed ? '<strong class="zmac-rm">移除</strong>' : IC.chev) + '</button>').join('') +
      '<button type="button" class="zmac-row is-add" data-o=""><i>' + IC.plus + '</i><span><b>其他账号</b></span></button>';
  }
  function open(ed, quiet) {
    shut(); note();
    const more = list().filter((x) => x.o !== nowO()).length > 0; ed = !!ed && more;
    const m = box = layer('<div class="zmac-card" role="dialog" aria-label="切换账号"><h2>切换账号</h2>' + (more ? '<button type="button" class="zmac-ed" data-ed>' + (ed ? '完成' : '管理') + '</button>' : '') +
      '<button type="button" class="zmac-x" data-x aria-label="关闭">' + IC.x + '</button><div class="zmac-list">' + rows(ed) + '</div>' + (user() ? '<button type="button" class="zmac-out" data-out>退出账号</button>' : '') + '</div>', 'zmac' + (ed ? ' is-ed' : ''));
    if (quiet) { m.style.animation = 'none'; q('.zmac-card', m).style.animation = 'none'; }
    m.addEventListener('click', (e) => {
      if (m.classList.contains('is-busy')) return;
      if (e.target === m || e.target.closest('[data-x]')) { shut(); return; }
      if (e.target.closest('[data-out]')) { shut(); askOut(); return; }
      if (e.target.closest('[data-ed]')) { open(!ed, true); return; }
      const b = e.target.closest('[data-o]'); if (!b) return;
      if (!b.dataset.o) { shut(); signIn(null); return; }
      const x = list().find((y) => y.o === b.dataset.o);
      if (ed) { if (x && x.o !== nowO()) remove(x); return; }
      if (!x || x.o === nowO()) { shut(); return; }
      go(x, b);
    });
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !m.classList.contains('is-busy')) shut(); });
    const f = q('.zmac-row', m); if (f) f.focus({ preventScroll: true });
  }
  const spin = (b) => { const m = box; if (!m || !b) return; m.classList.add('is-busy'); b.classList.add('is-go'); [...b.children].slice(2).forEach((c) => c.remove()); b.insertAdjacentHTML('beforeend', '<u role="status" aria-label="正在切换"></u>'); };
  async function go(x, b) {
    if (!x.rt && !isG(x.o)) { shut(); signIn(x); return; }
    spin(b);
    end(await swapTo(x.o), x);
  }
  function end(r, x) {
    if (r === 'ok') return;   // 页面马上刷新，转圈留着
    shut();
    if (r === 'login') signIn(x); else if (r === 'net') netNote(); else if (r === 'full') fullNote(x);
  }
  function remove(x) {
    const m = layer('<div class="zmac-cf" role="alertdialog" aria-label="移除账号"><i>' + faceHtml(x) + '</i><b>移除「' + esc(label(x)) + '」？</b><p>' + (isG(x.o) ? '未登录，移除后无法恢复' : '金币和战绩还在账号里，下次登录就回来') + '</p>' +
      '<div class="zmac-ra"><button type="button" data-no>取消</button><button type="button" class="is-pri" data-yes>移除</button></div></div>');
    m.addEventListener('click', (e) => {
      const y = e.target.closest('[data-yes]');
      if (!y && e.target !== m && !e.target.closest('[data-no]')) return;
      m.remove();
      if (y) { drop(x.o); open(true, true); }
    });
  }

  /* 登录框（x = 清单里要重新登录的那个；null = 其他账号）。登录着：登上了整个换过去，现在的账号原样留着；
   * 没登录（游客）：就是平常的登录，游客的小鱼干照旧并进账号 */
  function signIn(x) {
    const a = A(); if (!a || !a.openLogin) return;
    const P = root.ZhamaoProfile;
    if (P && P.login) P.login(); else a.openLogin();   // 走档案那条：登录框没登上时补小咪卡
    if (!user()) return;
    a.takeover = async (d) => {
      a.takeover = null;
      const o = 'a:' + d.user.accountId, ov = q('#sa-overlay');
      if (ov) ov.classList.remove('open');
      open(); const b = [...box.querySelectorAll('[data-o]')].find((y) => y.dataset.o === o) || q('.is-add', box); spin(b);
      const r = await swapTo(o, d);
      end(r, x);
      return r === 'ok' ? new Promise(() => {}) : { ok: r === 'same', error: 'network' };
    };
    let n = 0;
    const iv = setInterval(() => {
      const ov = q('#sa-overlay'), t = q('#sa-title');
      if (!ov || !ov.classList.contains('open')) { if (++n > 100) { clearInterval(iv); a.takeover = null; } return; }
      clearInterval(iv);
      const t0 = t ? t.textContent : '';
      if (t) t.textContent = '切换账号';
      if (x && t) {
        t.insertAdjacentHTML('afterend', '<div class="zmac-to"><i>' + faceHtml(x) + '</i><b>' + esc(label(x)) + '</b></div>');
        const mail = q('#sa-email'); if (mail && x.mail) a.fillEmail(x.mail);
      }
      const mo = new MutationObserver(() => {
        if (ov.classList.contains('open')) return;
        mo.disconnect(); a.takeover = null;
        const h = q('.zmac-to', ov); if (h) h.remove();
        if (t && t.textContent === '切换账号') t.textContent = t0;
      });
      mo.observe(ov, { attributes: true, attributeFilter: ['class'] });
    }, 50);
  }

  /* ── 换个浏览器接着玩（照拱猪 handOut / handIn；服务器 /api/auth?action=handoff / handoff-claim 是两个游戏共用的）──
   * 微信、Safari、桌面图标三处各存一份本机数据，不登录的话在微信里攒的小鱼干到了 Safari 就是另一个游客。
   *  · 在微信里：地址栏一直挂一张票（?zmx=，5 分钟、用一次、换了网络服务器不认，2 分半换一张）——点右上角「在浏览器打开」带过去的就是它；
   *  · 在 iPhone Safari 里：cookie 里备一张 30 天的票，加到桌面后第一次从图标打开时接上（只给空的桌面图标认）；
   *  · 新浏览器打开时凭票接上同一个账号（新会话）或同一个游客号。这边已经玩过的先问一句「接着谁的玩」；换了网络就不接，什么都不弹。
   * 微信里点开带票的链接不认（链接被转发给朋友时，朋友不会接上你的号）。打着牌 / 在联机房间 / 链接带房号时不接，免得刷新丢了房间 */
  const HX = 'zmx', HT = 'zm.acct.ht', CK_PATH = '/toolbox/puffcat/';
  const UA = navigator.userAgent;
  const IOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const STANDALONE = (() => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (_) { return false; } })();
  // 在别的 App 里打开的：CHAT = 聊天、社交 App（链接在里面转来转去，带票的链接在这里点开不认）；INAPP 再加上认得出的其他内置网页。
  // 原来只管微信：在 QQ、微博里玩的人点「用浏览器打开」，到那边是 10,000 的新号（2026-12-27 刁钻测试第三十一轮）
  const CHAT = /MicroMessenger|\bQQ\/\d|Weibo|AlipayClient|DingTalk|\bLark\/|Feishu|aweme|xhsdiscover|xiaohongshu|FBAN|FBAV|Instagram|\bLine\//i.test(UA), INAPP = !STANDALONE && (CHAT || /; wv\)/.test(UA) || (/iPhone|iPad|iPod/i.test(UA) && !/Safari\//.test(UA)));
  /* 这台是什么、屏幕多大：票只给同一台手机换到浏览器用，服务器拿它跟开票那边比，种类不同就不认，说不准的先问一句。
   * 先看系统名再看浏览器自称：iPad 的 Safari、「请求桌面网站」、安卓的「电脑版网页」都会自称电脑，认错了老玩家在自己手机上就成了新手号。
   * i 苹果 / a 安卓 / h 鸿蒙 / p 没有触摸屏的电脑 / t 自称电脑、又能触摸，说不准 */
  const HERE = (() => {
    const pf = navigator.platform || '', touch = navigator.maxTouchPoints > 0 || 'ontouchend' in document;
    const k = /^iP/.test(pf) || (/^Mac/.test(pf) && touch) ? 'i' : /Linux|Android/i.test(pf) && touch ? 'a'
      : /iPhone|iPad|iPod/i.test(UA) ? 'i' : /Android/i.test(UA) ? 'a' : /OpenHarmony/i.test(UA) ? 'h' : touch ? 't' : 'p';
    return { k, s: [screen.width, screen.height].map(Math.round).sort((x, y) => x - y).join('x') };
  })();
  const did = () => ls.get('gs.did.v1') || '';
  const nickNow = () => String(J(ls.get(KEEP.prof), {}).nick || '').slice(0, 12);
  // 这个浏览器上的游客还什么都没玩过：没存局、档案里没打过牌、流水里只有新手礼包（钱包一打开就会去拿档案，所以不能只看有没有缓存）
  function blank() {
    if (user() || (J(ls.get(KEEP.game), null) || {}).state) return false;
    return !played();
  }
  // 存着的档案里有没有玩过的痕迹；o = 只看是他的那份
  function played(o) {
    // 刚签到 / 刚打完一局，档案还没拉回来：看左上角那份余额，不是 0、也不是刚送的 10,000，就是玩过的（2026-12-27 刁钻测试第三十四轮：点得快时他从清单里消失，金币点不回去）
    const w = J(ls.get('zm.wallet.v1'), null) || {}, c = J(ls.get('zm.wprof.v1'), null), p = c && c.p;
    if (w.who === (o || meNow()) && w.bal > 0 && w.bal !== 10000) return true;
    if (!p || (o && c.who !== o)) return false;
    return Object.values(p.modes || {}).some((m) => m && m.g > 0) || !(p.ledger || []).every((x) => x && x.why === 'newbie');
  }
  async function ticket(home) {
    const a = A(), opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ n: nickNow(), home: !!home }, HERE)) };
    let res;
    if (user() && a.authedFetch) res = await a.authedFetch(AUTH_URL + '?action=handoff', opts);
    else { if (!did() || /^a_/.test(did())) return ''; opts.headers['X-Device-Id'] = did(); res = await fetch(AUTH_URL + '?action=handoff', opts); }
    const j = await res.json().catch(() => ({}));
    return res.ok && j.t ? j.t : '';
  }
  const meNow = () => owner() || (did() && !/^a_/.test(did()) ? 'd:' + did() : '');
  // 清单里打勾的那个：登录着 = 账号；没登录 = 清单里有别的游客时才把自己也列出来
  const nowO = () => owner() || (list().some((x) => isG(x.o)) ? meNow() : '');
  let urlAt = 0, urlO = '', urlN = 0, urlNick = '';
  async function handOut(ck) {
    const o = meNow(); if (!o || frozen) return;
    if (ck) { const l = J(ls.get(HT), {}); if (l.o === o && Math.abs(Date.now() - l.at) < 864e5 && /(?:^|;\s*)zmx=/.test(document.cookie)) return; }   // 取绝对值：手机日期跑到前面时写的，日期改回来后算过期，马上换新的
    const t = await ticket(ck).catch(() => '');
    // 票没要到（没网、同一个 Wi-Fi 人太多被挡、服务器重启）：过十来秒再要，别等两分半（照拱猪，2026-12-27 刁钻测试第三十轮）
    if (!t && !ck) { urlAt = 0; if (urlN++ < 6) setTimeout(keepTicket, 12000); }
    if (!t || frozen || meNow() !== o) return;   // 等票时换了人：这张是旧身份的，不要
    if (!ck) {
      urlN = 0;
      try { const u = new root.URL(location.href); u.searchParams.set(HX, t); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) { /* */ }
    } else {
      document.cookie = HX + '=' + t + '; max-age=2592000; path=' + CK_PATH + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      ls.set(HT, JSON.stringify({ o, at: Date.now() }));
    }
  }
  function keepTicket() {
    if (document.hidden || frozen || swapping || outing) return;
    const o = meNow(); if (!o || blank()) return;   // 什么都没玩过的游客：没什么可接的
    if (INAPP && /[?&]room=/.test(location.search)) { dropUrlTicket(); urlO = ''; return; }   // 在房间里：地址栏是给朋友转发的邀请链接，不挂票
    if (INAPP) { if (urlO !== o || urlNick !== nickNow() || Date.now() - urlAt > 150000) { urlAt = Date.now(); urlO = o; urlNick = nickNow(); handOut(false); } }
    else if (IOS && !STANDALONE) handOut(true);
  }
  function dropUrlTicket() { try { const u = new root.URL(location.href); if (!u.searchParams.has(HX)) return; u.searchParams.delete(HX); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) { /* */ } }
  function askSame(n) {
    return new Promise((res) => {
      const m = layer('<div class="zmac-cf" role="alertdialog" aria-label="接着玩"><i>' + faceHtml({ nick: n || '我' }) + '</i><b>' + (n ? '接着「' + esc(n) + '」玩？' : '接着玩？') + '</b>' +
        '<div class="zmac-ra"><button type="button" data-no>不是我</button><button type="button" class="is-pri" data-yes>接着玩</button></div></div>');
      m.addEventListener('click', (e) => {
        const y = e.target.closest('[data-yes]');
        if (!y && !e.target.closest('[data-no]')) return;
        m.remove(); res(!!y);
      });
    });
  }
  /* 拿票去换号。票服务器收了、回话没到手机，或服务器正在重启：隔一会儿再问，同一台设备问几次都给同一个号。
   * 一直连不上：链接里的票地址栏已经拿掉了，记在这个窗口里（HW），过会儿、网回来、刷新时接着问（照拱猪，2026-12-26 刁钻测试第十六轮） */
  const HW = 'zmacct.hx';
  const ses = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (_) { /* */ } return null; };
  let hxWait = false;
  async function claimTicket(body) {
    const t0 = Date.now();
    for (let i = 0; ; i++) {
      const c = root.AbortController ? new root.AbortController() : null, t = c ? setTimeout(() => c.abort(), 8000) : 0;
      try {
        const res = await fetch(AUTH_URL + '?action=handoff-claim', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Device-Id': did() }, body: JSON.stringify(body), signal: c ? c.signal : undefined });
        const j = await res.json().catch(() => null);
        if (j && res.status < 500 && res.status !== 429) return { s: res.status, j };
      } catch (_) { /* 没连上 */ } finally { clearTimeout(t); }
      if (i >= 2 || Date.now() - t0 > 9000) throw new Error('net');
      await new Promise((r) => setTimeout(r, 900 * (i + 1)));
    }
  }
  function handLater() {
    let left = 6, busy = false, iv = 0;
    const go = async () => {
      if (busy || document.hidden) return;
      if (!hxWait || !left || frozen || user() || !blank()) { clearInterval(iv); return; }   // 接上了 / 这边已经玩起来了：不再问
      if (!atHome()) return;
      busy = true; left--;
      await handIn().catch(() => false);
      busy = false;
    };
    iv = setInterval(go, 10000);
    root.addEventListener('online', go); document.addEventListener('visibilitychange', go);
  }
  async function handIn() {
    const u = new root.URL(location.href), kept = J(ses(HW), null);
    const fromUrl = u.searchParams.get(HX) || (kept && Date.now() - kept.at < 288000 ? kept.t : '');
    const ck = (document.cookie.match(/(?:^|;\s*)zmx=([\w-]+)/) || [])[1];
    if (fromUrl) dropUrlTicket();
    if ((fromUrl && CHAT) || user()) return false;
    if (/[?&]room=/.test(location.search) || ls.get(KEEP.room) || !atHome()) return false;
    ses(HW, null);
    const empty = blank(), t = fromUrl || (empty && STANDALONE ? ck : '');
    if (!t) return false;
    if (!empty && !fits(null)) { fullNote(face()); return false; }
    const claim = (ok) => claimTicket(Object.assign({ t, v: 2, ask: !empty, ok: !!ok }, HERE));
    const first = !hxWait; hxWait = false;
    // 先记下再问：地址栏里的票已经拿掉了，等的时候刷新一下，原来票就没了，变成新号（照拱猪，2026-12-27 刁钻测试第三十轮）
    if (fromUrl) ses(HW, JSON.stringify({ t, at: kept && kept.t === t ? kept.at : Date.now() }));
    let r;
    try {
      r = await claim();
      if (r.s === 409 && r.j.error === 'confirm') { const yes = await askSame(r.j.n), full = yes && !empty && !fits(null); if (full) fullNote(face()); r = yes && !full ? await claim(true) : null; }
    } catch (_) {   // 一直连不上：票留着（cookie 那张本来就在），过会儿再接
      hxWait = true; if (first) handLater();
      return false;
    }
    ses(HW, null);
    if (t === ck) { document.cookie = HX + '=; max-age=0; path=' + CK_PATH; ls.del(HT); }
    const j = r && r.s === 200 ? r.j : null;
    if (!j || !j.ok || j.same || (j.did && j.did === did())) return false;
    if (j.did) {   // 游客：换成那边的设备号；钱包按设备号认人，刷新一下最干净
      const f = face(); freeze(); keepGuest('d:' + did(), f.nick, f.av);
      ls.set('gs.did.v1', j.did); ls.set('gzacct.came', j.did); ls.del('gzacct.mig'); ls.set(SWAP, String(Date.now())); ls.del('zm.wallet.v1'); ls.del('zm.wprof.v1');
      why('接着玩的票换了游客'); location.reload(); return true;
    }
    if (j.token && A() && A().useSession) { await A().useSession(j); return true; }   // 账号：跟登录成功一样，钱包自己跟着换
    return false;
  }
  // 退出 / 换号时：备着的票是旧身份的，清掉
  function dropTickets() { dropUrlTicket(); urlO = ''; document.cookie = HX + '=; max-age=0; path=' + CK_PATH; ls.del(HT); }

  // ── 退出账号：先问一句，小鱼干落定了才退 ──
  function askOut() {
    if (!user() || outing || swapping || frozen) return;
    const x = Object.assign({ o: owner() }, face());
    const m = layer('<div class="zmac-cf" role="alertdialog" aria-label="退出账号"><i>' + faceHtml(x) + '</i><b>退出账号？</b><p>金币和战绩都在账号里，登录就回来</p>' +
      '<div class="zmac-ra"><button type="button" data-no>取消</button><button type="button" class="is-pri" data-yes>退出</button></div></div>');
    m.addEventListener('click', async (e) => {
      const y = e.target.closest('[data-yes]');
      if (!y && e.target !== m && !e.target.closest('[data-no]')) return;
      m.remove();
      if (!y) return;
      outing = true;
      const ok = await settled();
      if (!ok) { outing = false; netNote(); return; }
      putList(list().filter((z) => z.o !== x.o));   // 自己点的退出：从清单里拿掉，也不再提醒「账号已退出」
      ls.del(CUR); dropTickets();
      const rm = J(ls.get(KEEP.room), null);   // 坐着的联机房间：记下是他的，退出后不给别人「回到房间」（见 zhamao-net.js readSession）
      if (rm && rm.token && (!rm.who || rm.who === x.o)) ls.set(KEEP.room, JSON.stringify(Object.assign(rm, { who: x.o, out: 1 })));
      try { await Promise.race([A().logout(), wait(6000)]); } catch (_) { /* */ }
      pageO = owner();
      outing = false;
    });
  }
  // 层级照 zhamao.css 顶上那张表：弹窗档 --zmz-pop，盖在档案整页（--zmz-page）上面
  // 档案里原来的「退出」（data-logout）、菜单里的「切换账号」都先到这里（捕获阶段，原来的处理不再跑）
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-logout]');
    if (!b || b.closest('.zmac-mask')) return;
    e.stopPropagation(); e.preventDefault();
    askOut();
  }, true);

  /* ── 名字和头像跟着人走（2026-12-26 刁钻测试第十七轮）──
   * 以前只存在这台手机上：老张退出后，游客还叫老张、顶着他的头像；小李来登录，头像还是老张的；自己换一台手机又变回默认的猫。
   * 现在存在各自的钱包里（服务器 me 摘要的 face）。FO = 这台手机上摆着的是谁的、上次和服务器一致时是什么样：
   *  · 摆着的就是他的：这边改过 → 报上去；没改过、服务器的不一样（在别的手机改了）→ 照服务器的摆；
   *  · 摆着的是别人的（刚登录 / 退出 / 换了设备号）：服务器有 → 照它摆；没有 → 账号（老账号头一次用这一版）名字用账号的、头像先留着；游客用原来的游客名，没有就新起一个。 */
  const FO = 'zm.face.v1';
  let faceBusy = 0, facePut = false;
  async function syncFace(s) {
    const w = W(), T = root.ZhamaoTable, o = w && w.who ? w.who() : '';
    if (!s || s.face === undefined || s.who !== o || !w.face || !T || !T.setProfile || facePut || frozen || swapping || Date.now() < faceBusy) return;
    const p = J(ls.get(KEEP.prof), {}), cur = { n: p.nick || '', a: p.avatar || '' }, same = (x, y) => !!x && !!y && x.n === y.n && x.a === y.a;
    const b = J(ls.get(FO), null) || { o, n: cur.n, a: cur.a };
    const put = (x) => {
      facePut = true;
      try { if (!same(x, cur)) T.setProfile(x.n, x.a || cur.a); } finally { facePut = false; }
      ls.set(FO, JSON.stringify(x.n ? { o, n: x.n, a: x.a || cur.a } : { o, n: '', a: '' })); note();
    };
    // 刚登录到一个头一次玩百变小咪的账号，游客的名字跟着钱包带了过来：要是随机起的、没改过，而账号有自己的名字（比如拱猪里起的），用账号的
    const un = T.ownNick(user());
    if (s.face && b.o !== o && p.auto && same(s.face, cur) && un && un !== cur.n) {
      put({ n: un, a: cur.a }); ls.set(FO, JSON.stringify({ o, n: s.face.n, a: s.face.a }));
      return syncFace(s);
    }
    if (s.face && (b.o !== o || same(b, cur))) { if (b.o !== o || !same(s.face, b)) put(s.face); return; }
    if (b.o !== o) {   // 服务器没有他的：账号 = 账号的昵称（自己起过的），没有就接着用这台手机上他登录前的名字；游客 = 他原来的名字；没有就新起一个
      const u = user(), g = ls.get('gs.nick.v1') || '', n = u ? T.ownNick(u) || (p.auto || !/^a:/.test(b.o) ? cur.n : '') : T.noName(g) ? '' : g;
      put(n ? { n, a: u ? cur.a : 'cat' } : { n: '', a: 'cat' });
      return syncFace(s);
    }
    if (s.face && same(s.face, cur)) { ls.set(FO, JSON.stringify({ o, n: cur.n, a: cur.a })); return; }
    if (!cur.n) return;
    faceBusy = Date.now() + 8000;   // 报上去的回音里就带着新的 face，会再走一遍这里，对上了就停
    await w.face(cur.n, cur.a).then(() => {
      faceBusy = 0;
      if (w.who() !== o) return;
      ls.set(FO, JSON.stringify({ o, n: cur.n, a: cur.a }));
      const q = J(ls.get(KEEP.prof), {});
      if (!same({ n: q.nick || '', a: q.avatar || '' }, cur)) syncFace(w.state && w.state());   // 正报着的时候又改了名：接着报新的，不然换一台手机还是旧名字（2026-12-27 刁钻测试第二十九轮）
    }, () => {});
  }

  // ── 登录掉了：回到主页面提醒一次 ──
  function lapsed() {
    const o = ls.get(CUR);
    if (!o || user()) return null;
    return list().find((x) => x.o === o) || { o };
  }
  // 换好了、页面刷新后：露一下是谁，自己收
  function done() {
    let k = ''; try { k = sessionStorage.getItem(OK); sessionStorage.removeItem(OK); } catch (_) { /* */ }
    if (!k) return;
    const x = Object.assign({ o: meNow() }, face()), m = layer('<div class="zmac-cf" role="status"><i>' + faceHtml(x) + '</i><b>' + esc(label(x)) + '</b><p>已切换账号</p></div>', 'zmac-done');
    const off = () => { m.classList.add('is-off'); setTimeout(() => m.remove(), 260); };
    const t = setTimeout(off, 1500);
    m.addEventListener('click', () => { clearTimeout(t); off(); });
  }

  function boot() {
    const a = A();
    // 打开时登录着的账号不是上次在这里登录着的那个（在拱猪里换了号）：收好上一个的、摆上这个的，刷新一次
    pageO = owner(); pageG = meNow();
    const last = ls.get(CUR);
    if (/^a:/.test(last || '') && /^a:/.test(pageO) && last !== pageO) {
      let again = true; try { again = Date.now() - Number(sessionStorage.getItem('zmacct.out') || 0) < 10e3; sessionStorage.setItem('zmacct.out', String(Date.now())); } catch (_) { /* */ }   // 存不进本机、刷新回来还是对不上：别一直刷新
      if (!again) { pageO = last; if (outside()) return; }
      pageO = owner();
    }
    // 本页自己的登录 / 换号（登录框、接着玩的票）：跟着记下，不当成「别处换的」
    if (a && a.onChange) a.onChange(() => { const here = !pageO; if (!frozen) { pageO = owner(); pageG = meNow(); } if (user()) { ls.del(GUEST); aside(here); note(); give(); } else giveG(); });
    aside(); note(); give(); giveG();
    const w = W();
    if (w && w.onChange && w.who) {
      if (!ls.get(FO)) { const p = J(ls.get(KEEP.prof), {}); ls.set(FO, JSON.stringify({ o: w.who(), n: p.nick || '', a: p.avatar || '' })); }   // 头一次用这一版 / 刚换过号：摆着的就算现在这个人的
      w.onChange(syncFace); syncFace(w.state && w.state());
    }
    if (lapsed()) ls.del(CUR);   // 2026-12-26 用户：「账号已退出」弹窗像断网、「算了」更怪——不弹了；清单里他还在，点他就能登回来
    setTimeout(done, 900);
    // 换浏览器接着玩：等主页面露出来再接票（开场加载那几秒 zmCover 还在 loading）
    let n = 0;
    const iv = setInterval(() => {
      const c = document.getElementById('zmCover');
      if (++n > 60 || (c && !c.hidden && !c.classList.contains('is-loading'))) {
        clearInterval(iv);
        handIn().catch(() => false).then((moved) => {
          if (moved && frozen) return;
          keepTicket(); setInterval(keepTicket, 60000);
          if (INAPP) setInterval(() => { if (urlO && urlNick !== nickNow()) keepTicket(); }, 2000);   // 刚改了名字，地址栏里的票还写着旧名字，到浏览器那边问「接着「旧名字」玩？」，像是别人的号 → 名字变了马上换一张（2026-12-27 刁钻测试第三十七轮）
          document.addEventListener('visibilitychange', keepTicket);
          if (a && a.onChange) a.onChange(() => { urlO = ''; setTimeout(keepTicket, 0); });
        });
      }
    }, 250);
  }
  if (ls.get(APART)) { setApart(ls.get(APART), owner()); ls.del(APART); }
  guestGone();   // 赶在钱包把档案换成现在这个人的之前
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  root.ZhamaoSw = { open: () => open(), list, to: swapTo, drop, logout: askOut, lapsed, stow, face: () => syncFace(W() && W().state && W().state()) };
})(window);
