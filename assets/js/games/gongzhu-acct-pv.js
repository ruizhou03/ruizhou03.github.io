/* 拱猪 · 存档跟着账号走（预览 ?gzacct=b，2026-12-17 用户：玩得好好的不能突然变成新号）
 *
 * 为什么：拱猪的猪币 / 战绩 / 会员 / 签到 / 昵称原本只存在浏览器 localStorage（gz.*）。微信内置浏览器会无故整份清空，
 * iPhone 上微信、Safari、主屏幕图标三处的存档也互不相通。
 *
 * 做法：
 *  · 整份 gz.* / gongzhu.* 存档（去掉联机房间、埋点这些临时的）+ 昵称，备份到 zircon-urge /api/gzsave：
 *    登录了 = 存在账号名下；没登录 = 按设备号存（留给以后的找回码 / 客服恢复）。有改动 10 秒后发、切走页面马上发。
 *  · 打开页面先问服务器：服务器上的比本机新（别的设备打过）、本机又没新改动 → 用服务器那份，刷新一下页面；
 *    本机是刚冒出来的新号（被清空了）→ 同上，自动拉回；两边都改过 → 弹窗让玩家挑留哪份（另一份服务器留快照）。
 *  · 登录：「我的」页头卡下面一张小卡（没登录：登录保存进度 + 首次登录送 5,000；登录了：已保存到账号）；
 *    打完第 3 盘起回主页面提醒一次（3 天内不再问，最多问 3 次）。登录弹层用全站那张（auth.js + auth.html）。
 *  · 站长补偿（服务器 grants：猪币 / 会员天数）下次打开到账，刷新后弹一张卡。
 *  · 请浏览器把本站存储标成「别自动清」（navigator.storage.persist，安卓 Chrome 有用，iPhone 作用有限）。
 * 本机自测：localhost 连 http://127.0.0.1:8789（zircon-urge 本地服务）；GZACCT_URL 可改 */
(function (root) {
  'use strict';
  // 2026-12-17 用户说上线：默认开，?gzacct=0 关（只关这一次打开）
  if (/[?&]gzacct=0/.test(location.search)) return;

  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const URL = root.GZACCT_URL || (LOCAL ? 'http://127.0.0.1:8789' : 'https://zircon-urge.fly.dev') + '/api/gzsave';
  const META = 'gzacct.meta';           // 本机同步状态（不进存档）：{ owner, rev, hash, at }
  // 猪币统一（2026-12-17 用户说上线；同 gongzhu-me-pv.js AMT）：得到猪币 = 猪币图标 + 金色 +N。这里是 class 尾巴 + 开头的猪币图标
  const AMT = ' is-c">' + '<svg viewBox="0 0 32 32" class="gzme-coin" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></svg>';
  const FLASH = 'gzacct.flash';         // sessionStorage：刷新后要弹的卡
  const ACCT = 'gz.acct.v1';            // 进存档：{ gift: 首次登录礼领过, ask: 问过几次, askAt }
  const NICK = 'gz.nick.v1';
  const MIG = 'gzacct.mig';             // 本机（不进存档）：'1' = 这台设备的游客进度已经搬进账号；'0' = 游客那份还留着（选了账号的 / 游客是空号）            // 进存档：拱猪里的昵称（gs.nick.v1 是全站共用的，登录时会被账号昵称盖掉）
  /* ?gzhand=b（2026-12-17 预览，用户真机登录反馈）：①登录礼不刷新页面，直接弹猪币卡；②这台设备的游客一盘没打过 → 不问「留哪一份」，直接用账号的（桌面礼照给）；
   * ③换浏览器接着玩：微信里看放桌面步骤时把一张 30 分钟的票写进链接，Safari 打开自动接上同一个账号 / 游客；Safari 再把票放进 cookie，桌面图标第一次打开接上。 */
  // 2026-12-17 用户说上线：默认开；?gzhand=0 回旧（只关这一次打开）
  let HAND = true;
  const AUTH_URL = URL.replace(/\/api\/gzsave$/, '/api/auth');
  const GIFT = 2000;                    // 2026-12-22 用户说上线：登录礼 = 今日任务「账号」栏「为账号绑定邮箱」那条，+2,000（原 5,000）
  const HOME_GIFT = 5000;               // 第一次从桌面图标打开（2026-12-22 用户说上线：同「账号」栏那条，+5,000，原 3,000）
  const UA = navigator.userAgent;
  // t 是不是刚过去 ms 以内。手机日期跑到前面时记下的 t、日期改回来后会落在「以后」：那样的不算，不然要等到那一天才再做（2026-12-26 刁钻测试第二十六轮）
  const within = (t, ms) => { const d = Date.now() - (t || 0); return d >= 0 && d < ms; };
  const WX = /MicroMessenger/i.test(UA), IOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), AND = /Android/i.test(UA);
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
  const SKIP = new Set(['gz.trk.v1', 'gz.trk.gift', 'gz.roundcaps.v1', 'gz.firstask.pv', 'gongzhu.online.v1', 'gongzhu.leftRoom.v1', 'gongzhu.devPort',
    'gongzhu.leaves.v1']);   // 还没送到的「离开房间」：在哪台点的就由哪台补发，换了账号也得送到（原来跟着存档走，换账号就停发、那个座位一直占着）
  // 每个键归哪一类都登记在 tests/gongzhu-keys.test.js：新加一样存档，先去那里登记
  const synced = (k) => /^(gz|gongzhu)\./.test(k) && !SKIP.has(k);

  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { rawSet.call(localStorage, k, v); } catch (_) { /* 满了 / 无痕 */ } },
    del: (k) => { try { rawDel.call(localStorage, k); } catch (_) { /* */ } },
  };
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; } };
  const fmt = (n) => n > 5e14 ? '∞' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ── 改动侦测：拦 localStorage 写入（只看要备份的键）──
  const rawSet = Storage.prototype.setItem, rawDel = Storage.prototype.removeItem;
  let timer = 0, firstDirty = 0, ready = false;
  let frozen = false;   // 2026-12-22：存档刚整份换好 / 清空、正等刷新 → 各模块手里还是旧的，不许它们再写回去
  function touched(k) {
    if (!ready || !synced(k)) return;
    if (!firstDirty) firstDirty = Date.now();
    clearTimeout(timer);
    timer = setTimeout(push, Date.now() - firstDirty > 50000 ? 0 : 10000);
  }
  Storage.prototype.setItem = function (k, v) { if (frozen && this === localStorage && synced(String(k))) return; rawSet.call(this, k, v); if (this === localStorage) touched(String(k)); };
  Storage.prototype.removeItem = function (k) { if (frozen && this === localStorage && synced(String(k))) return; rawDel.call(this, k); if (this === localStorage) touched(String(k)); };

  // ── 身份 ──
  const Auth = () => root.SiteAuth || null;
  const user = () => { const A = Auth(); return A && A.isLoggedIn() ? A.getUser() : null; };
  const did = () => ls.get('gs.did.v1') || '';
  function owner() {
    const u = user();
    if (u && u.accountId) return 'a:' + u.accountId;
    const d = did();
    return d && !d.startsWith('a_') ? 'd:' + d : '';
  }

  // ── 昵称：拱猪自己记一份（gz.nick.v1），每次打开盖回全站那份 ──
  /* 2026-12-18 模拟查出：两台设备轮流玩，后打开的那台老弹「留哪一份」——因为打开页面时各模块会自动改几笔（任务换日、提醒计数…），
   * 一比就像本机也改过。所以记下本页任何模块动手之前的样子：那时跟上次同步的一样，就说明本机没真改过，直接用服务器那份 */
  const BOOT_HASH = hashOf(snapshot());
  // 进度指纹：猪币、盘数、账本条数。跟上次同步时一样 = 本机没打过牌、没花没挣，只是些自动的小改动
  function progKey(d) { const x = summary(d), me = J(d['gz.mepv.v1'], {}); return [x.c, x.g, Array.isArray(me.led) ? me.led.length : 0, x.vip].join('|'); }
  const book = (d) => { const s = J(d['gz.stats.v1'], {}), T = s.team || {}; return JSON.stringify([J(d['gz.mepv.v1'], {}).led, s.games, s.fold, T.games, T.fold]); };   // 流水和战绩逐笔
  /* a 里有没有 b 的全部进度：b 的流水、经典战绩、组队战绩，每一笔 a 里都有。
   * a 太久、早先的合并掉了的（流水里没有开头那笔新手礼、战绩有折叠掉的老盘），b 的比 a 留着的都早，也算；只能领一次、两边都领过的，a 里是另一笔也算。
   * 2026-12-30 摆局面查出：原来只看 b 的最后一笔。两份合过以后一前一后穿插着，最后一笔在、前面的不在，也当成都有了；两份毫不相干、只是 a 打得晚，也当成「早先的合并掉了」 */
  function covers(a, b) {
    const rows = (d) => { const s = J(d['gz.stats.v1'], {}), T = s.team || {}, list = (x) => (Array.isArray(x) ? x.filter(Boolean) : []), led = list(J(d['gz.mepv.v1'], {}).led); return { led, games: list(s.games), team: list(T.games), done: s.done || {}, cut: { led: headless(led), games: !!s.fold, team: !!T.fold } }; };
    const A = rows(a), B = rows(b);
    return ['led', 'games', 'team'].every((k) => {
      const p = A[k], had = new Set(p.map((x) => [x.t, x.why, x.n].join('|'))), old = A.cut[k] && p.length ? p[0].t : 0;
      return B[k].every((x) => had.has([x.t, x.why, x.n].join('|')) || x.t < old || (k === 'led' ? x.why === '会员加成' || twice(p, x) : bothDone(B.done, A.done, x.t)));
    });
  }
  const BOOT_PK = progKey(snapshot());
  // 存过的号，战绩 / 账本 / 商店里却有一块没了或坏了：先记下（各模块马上会补一份空的），对账时从服务器补回来，补好之前不往上存
  let holes = J(ls.get('gzacct.meta'), {}).owner ? ['gz.stats.v1', 'gz.mepv.v1', 'gz.shop.v1'].filter((k) => !J(ls.get(k), null)) : [];
  let synced1 = false;
  /* 2026-12-18 查出：系统随机起的名字（豆包 / 桂花 / 橙子…）只记在 gz.profile.v1、没有 gz.nick.v1 → 登录时被账号名（邮箱前缀）
   * 或新设备的「游客xxxxxx」顶掉。所以档案里的名字排在账号名 / 游客名前面 */
  const profNick = (d) => J(d ? d['gz.profile.v1'] : ls.get('gz.profile.v1'), {}).nick || '';
  /* 2026-12-23 用户：名字上限 6 个字（汉字算 1 个、字母数字算半个），12-16 定上限以前起的超长老名字截到前 6 个字，不清空重起。
   * 只看长度，不碰上限以内的名字；「我的」/ 牌桌读的 gz.profile.v1 一起改。组合表情里的胶水、样式符、肤色不占宽度（同 gongzhu.js nickW） */
  function trimNick(v) {
    let out = '', n = 0;
    for (const ch of v) { n += /[\u200D\uFE0F\u{1F3FB}-\u{1F3FF}]/u.test(ch) ? 0 : ch.codePointAt(0) > 0x2e7f ? 2 : 1; if (n > 12) return out.trim() || v; out += ch; }
    return v;
  }
  (function keepNick() {
    const old = ls.get(NICK) || profNick(), mine = trimNick(old);
    if (mine !== old) { const pf = J(ls.get('gz.profile.v1'), {}); if (pf.nick) { pf.nick = mine; ls.set('gz.profile.v1', JSON.stringify(pf)); } }
    if (mine) { ls.set(NICK, mine); ls.set('gs.nick.v1', mine); return; }
    const cur = user() ? ls.get('gs.nick.anon.v1') : ls.get('gs.nick.v1');   // 登录状态下 gs.nick.v1 是账号昵称，原来的在 anon 备份里
    if (cur) { ls.set(NICK, cur); ls.set('gs.nick.v1', cur); }
  })();
  /* 游客名（2026-12-17 用户：没登录默认叫「游客123456」，名字本身就提醒他去注册）：只给全新设备起；已经有名字的老玩家不动 */
  function guestNick(d) { let h = 7; for (let i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) >>> 0; return '游客' + String(100000 + (h % 900000)); }
  (function guestName() {
    if (user() || ls.get(NICK) || ls.get('gs.nick.v1') || J(ls.get('gz.profile.v1'), {}).nick || !fresh(snapshot())) return;   // 2026-12-18：本机有进度就绝不改名
    const n = guestNick(did() || String(Math.random()));
    ls.set(NICK, n); ls.set('gs.nick.v1', n);
    ls.set('gz.profile.v1', JSON.stringify({ nick: n, avatar: 'guest' }));   // 游客统一小猪头像（gongzhu-avatars.js GUEST）
    const a = J(ls.get(ACCT), {}); a.gname = n; ls.set(ACCT, JSON.stringify(a));
  })();
  /* 拱猪里的名字以自己这份（NICK）为准，读和写都是。共用的那个（gs.nick.v1）别的游戏也会写：百变小咪开在另一个标签页、
   * 或者按「返回」回到这一页（网页没重新加载），那边改的名字以前就成了这边的，联机时同桌看到的也跟着变（2026-12-27 刁钻测试第四十四轮） */
  function wrapSetNick() {
    const I = root.GamesShell && root.GamesShell.Identity;
    if (!I || !I.setNick || I.setNick.__gzacct) return;
    const f = I.setNick, g = I.getNick, c = I.clearNick;
    let cleared = false;   // 名字留空进房间：等服务器起一个（givenNick）
    I.setNick = function (n) { const r = f.apply(this, arguments); if (r && r.ok) { cleared = false; ls.set(NICK, r.nick); touched(NICK); } return r; };
    if (g) I.getNick = function () { return (!cleared && ls.get(NICK)) || g.apply(this, arguments); };
    if (c) I.clearNick = function () { cleared = true; return c.apply(this, arguments); };
    I.setNick.__gzacct = 1;
  }

  // ── 存档快照 ──
  function snapshot() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (synced(k)) { const v = ls.get(k); if (v != null) data[k] = v; }
      }
    } catch (_) { /* 浏览器设成不让网页存东西：当作空存档。以前在这里报错，这份脚本后面的全没了，菜单里也登录不了（2026-12-26 刁钻测试） */ }
    return data;
  }
  function hashOf(data) {
    const s = JSON.stringify(Object.keys(data).sort().map((k) => [k, data[k]]));
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + ':' + s.length;
  }
  /* 名字头像、换上的外观（不算进度，两边不一样也不问）。一台只改了名、另一台打了牌：原来整份用打了牌的那台，刚改的名字悄悄变回去（2026-12-26 刁钻测试第十三轮）。
   * 上次两边一致时各是什么样记在 meta.lk 里，合的时候谁改过用谁的；两边都改过，用打了牌的那台 */
  const useOf = (d) => J(d['gz.shop.v1'], {}).use || {};
  const LOOKS = [
    { of: (d) => [d[NICK] || '', d['gz.profile.v1'] || ''], put: (to, by) => { [NICK, 'gz.profile.v1'].forEach((k) => { if (by[k] != null) to[k] = by[k]; }); } },
    { of: (d) => Object.entries(useOf(d)).sort(), put: (to, by) => { to['gz.shop.v1'] = JSON.stringify(Object.assign(J(to['gz.shop.v1'], {}), { use: useOf(by) })); } },
  ];
  /* 设置、看过的引导也一样（同日第十三轮）：手机上刚关了声音、换了难度，电脑接着打两盘，手机再打开声音又响了。
   * 一项一项记：手机关了音乐、电脑换了难度，两样都留得住。以后加新设置要补进来；只往后加，前面的次序别动（lk 按次序记） */
  const field = (k, ...fs) => ({
    of: (d) => { const x = J(d[k], {}); return fs.map((f) => (x[f] === undefined ? null : x[f])); },
    put: (to, by) => { const x = J(to[k], {}), y = J(by[k], {}); fs.forEach((f) => { if (y[f] === undefined) delete x[f]; else x[f] = y[f]; }); to[k] = JSON.stringify(x); },
  });
  const whole = (k) => ({ of: (d) => d[k] || '', put: (to, by) => { if (by[k] != null) to[k] = by[k]; } });
  const AUD = 'gongzhu.audio.v1', SET = 'gz.settings.v1';
  LOOKS.push(field(AUD, 'music'), field(AUD, 'sfx'), field(SET, 'tier', 'botTiers'), field(SET, 'econN', 'econEarly'), ...['expose', 'handSize', 'turnSec', 'rules', 'team', 'artFaces'].map((f) => field(SET, f)),
    ...['gz.live.v1', 'gz.social.v1', 'gz.roomcfg.v1', 'gz.guide.v1', 'gz.tut.v1', 'gz.tutadv.v1', 'gz.tutdone.v1', 'gz.expask.v1', 'gz.exposetip.v1', 'gz.firstask.v1'].map(whole));
  // 换上的外观再分开各记一次：手机换了桌布、电脑换了牌背，两样都留
  LOOKS.push(...['back', 'felt', 'frame', 'face'].map((c) => ({ of: (d) => useOf(d)[c] || 0, put: (to, by) => { const v = useOf(by)[c]; if (v) to['gz.shop.v1'] = JSON.stringify(Object.assign(J(to['gz.shop.v1'], {}), { use: Object.assign({}, useOf(to), { [c]: v }) })); } })));
  /* 不花猪币就到手的东西：新手五天乐礼盒里挑的桌布、牌背，和开过哪几个礼盒。余额、盘数都没动，原来也跟着整份被盖掉（同日第十三轮）。
   * 只会变多，所以两边都有新的（both）就合在一起 */
  LOOKS.push({ both: 1,
    of: (d) => { const s = J(d['gz.shop.v1'], {}); return [Object.entries(s.own || {}).map(([k, v]) => [k, Array.isArray(v) ? v.slice().sort() : v]).sort(), s.rfd || 0]; },
    put: (to, by) => { const x = J(to['gz.shop.v1'], {}); if (addOwn(x, J(by['gz.shop.v1'], {}))) to['gz.shop.v1'] = JSON.stringify(x); } },
  { both: 1, of: (d) => d['gz.nw.v1'] || '',
    put: (to, by) => {
      const x = J(to['gz.nw.v1'], {}), y = J(by['gz.nw.v1'], {});
      const z = Object.assign({}, y, x, { open: Object.assign({}, y.open, x.open), got: Object.assign({}, y.got, x.got) });
      ['felt', 'box', 'emo'].forEach((k) => { if (!z[k] && y[k]) z[k] = y[k]; });
      to['gz.nw.v1'] = JSON.stringify(z);
    } });
  const lookOf = (d) => LOOKS.map((x) => hashOf({ x: x.of(d) }));
  function looksOn(to, by, was) {   // to 没改过、by 改过的那几样换成 by 的；没有要换的 → null
    if (!Array.isArray(was)) return null;
    const a = lookOf(to), b = lookOf(by), l = LOOKS.filter((x, i) => was[i] && b[i] !== was[i] && (a[i] === was[i] || (x.both && a[i] !== b[i])));
    if (!l.length) return null;
    const d = Object.assign({}, to);
    l.forEach((x) => x.put(d, by));
    return d;
  }
  /* 联机打的局不进猪币流水，一盘没打完也不进战绩，progKey 看不出来。一台联机打了 3 局、另一台签了个到，打牌那台回主页面整份换成签到那台的，
   * 「打满 3 局」从 3/3 变回 1/3（2026-12-26 刁钻测试猪币第十三轮）→ 换之前把 to 里没有的几局补进去：每日任务的 rx、累计 cum、正打着的那盘 live。
   * 同一局两台都记过的只算一次（i = 哪一盘第几局）；rx 只留 96 小时，快到期的不补，免得对方早已删掉、又算一遍。没有要补的 → null */
  const STATS = 'gz.stats.v1';
  function roundsOn(to, by) {
    const a = J(to[STATS], null), b = J(by[STATS], null), now = Date.now();
    if (!b || (a && !Array.isArray(a.games))) return null;
    const s = a || { v: b.v, games: [], ec1: 1 }, rx = Array.isArray(s.rx) ? s.rx : [], had = new Set(rx.map((x) => x.i || x.t));
    const add = (Array.isArray(b.rx) ? b.rx : []).filter((x) => x && now - x.t < 90 * 3600e3 && !had.has(x.i || x.t));
    if (!add.length) return null;
    const sum = (l, c) => l.reduce((o, x) => { o.r++; [['sh', x.sh], ['db', x.dbl], ['fi', x.f], ['ps', x.p], ['fr', x.fr]].forEach(([k, v]) => { o[k] = (o[k] | 0) + (v ? 1 : 0); }); return o; }, Object.assign({ r: 0, sh: 0, db: 0, fi: 0, ps: 0, fr: 0 }, c));
    s.cum = sum(add, s.cum || sum(rx));
    s.rx = rx.concat(add).sort((x, y) => x.t - y.t);
    const net = (o, p) => {
      const l = p && p.live && p.live.net;
      if (!l || !l.r || (s.done || {})[l.id]) return;
      const c = (o.live = o.live || { solo: null, net: null }).net;
      if (c && c.id === l.id) { c.r = Object.assign({}, l.r, c.r); c.at = Math.max(c.at || 0, l.at || 0); } else if (!c || (l.at || 0) > (c.at || 0)) o.live.net = l;
    };
    net(s, b);
    if (b.team) net(s.team = s.team || { games: [], fold: null }, b.team);
    return JSON.stringify(s);
  }
  /* 先当游客坐进联机房间、在房里登录了老账号：账号的进度要等回主页面才换上，登录以后在房里打的都还记在游客那份里。
   * 换上之前把登录以后的联机局、打完的盘补到账号那份上（2026-12-27 刁钻测试第四十轮）。登录以前打的仍归游客号 */
  const SINCE = 'gzacct.since';
  function netSince(to, by, o) {
    let t = 0;
    try { const x = J(sessionStorage.getItem(SINCE), null); if (x && x.o === o) t = x.t; sessionStorage.removeItem(SINCE); } catch (_) { /* */ }
    const b = t && J(by[STATS], null);
    if (!b) return to;
    const late = (l) => (Array.isArray(l) ? l : []).filter((x) => x && x.m === 'n' && x.t >= t);
    const live = (p) => { const l = p && p.live && p.live.net; return { live: { solo: null, net: l && l.at >= t ? l : null } }; };
    const T = b.team, part = Object.assign({ v: b.v, rx: late(b.rx) }, live(b), T ? { team: live(T) } : {});
    const rd = roundsOn(to, { [STATS]: JSON.stringify(part) }), g = late(b.games), tg = late(T && T.games);
    if (!rd) return to;
    const s = J(rd, {}), done = Object.entries(b.done || {}).filter(([k, v]) => k.startsWith('n:') && v >= t);
    // 「这间房记到第几盘了」一起带上：账号以前在这间房打过，不带的话回到房间会把刚补的这一盘当漏记的、又记一遍（2026-12-27 刁钻测试第四十一轮）
    Object.entries(b.rec || {}).forEach(([c, r]) => { if (r && r.t >= t && !(((s.rec = s.rec || {})[c] || {}).no >= r.no)) s.rec[c] = r; });
    if (done.some(([k]) => (s.done || {})[k])) return Object.assign({}, to, { [STATS]: JSON.stringify(s) });   // 同一盘账号在别的手机上已经记过了
    s.games = s.games.concat(g);
    if (tg.length) { s.team = s.team || { games: [], fold: null, live: { solo: null, net: null } }; s.team.games = (s.team.games || []).concat(tg); }
    s.done = Object.assign({}, s.done, Object.fromEntries(done));
    return Object.assign({}, to, { [STATS]: JSON.stringify(s) });
  }
  /* 同一个账号两边都打过：自动合成一份，不问「留哪一份」（2026-12-30 用户：登录同一个账号，不管在哪里登录，进度都该一样，不该再问）。
   * 微信和桌面图标各有各的存档，微信里没等到对账就先打了一局、或那边打的时候这边开着，就会各多出几笔。
   * 流水、战绩两边多出来的都留，猪币照流水补。
   * 只能领一次的（同一天的签到 / 任务、勋章、兑换码、同一件外观）两边都领了只算一次。
   * 找不到相同的一笔（不是从同一份打下来的）→ null，照旧问 */
  const ONCE = /^(新手礼|登录礼|放到桌面|设置密码|绑定邮箱|新手宝箱|补回老号|(新手任务|新手礼物|勋章|补偿|商店) · .*|兑换码 .*)$/;
  const DAILY = /^(签到|签到翻倍|签到宝箱|补签|连签补差|任务宝箱 · .*|(打满|打完|组队打满|组队赢 |吃 1 次|拿 1 次|今日首|和好友联机).*)$/;
  // x 是只能算一次的（同一天的签到 / 任务也是；g = 哪一盘哪一局的结算），l 里已经有了
  function twice(l, x) {
    const dOf = (y) => (typeof y.d === 'number' ? 'd' + y.d : new Date(y.t).setHours(0, 0, 0, 0));
    return l.some((y) => (x.g && y.g === x.g) || (y.why === x.why && (ONCE.test(x.why) ? y.n === x.n || !/^补偿/.test(x.why) : DAILY.test(x.why) && dOf(y) === dOf(x))));
  }
  // a 里 t 这一刻打完的那盘，b 也打完过（同一盘在两台手机上各打完一次）。同一刻碰巧有两盘的，要每盘都对得上
  function bothDone(a, b, t) { const l = Object.keys(a).filter((id) => a[id] === t); return l.length > 0 && l.every((id) => b[id]); }
  /* 两串记录各自多出来的；都有东西却没有一笔相同 → null。cut：那一串更早的已经折叠掉了，另一串里比它留着的都早的不算多出来的。
   * 原来只看最后一笔相同的往后：合过一次以后两边的穿插着，再合时夹在前面的就漏了（2026-12-30 摆局面查出） */
  function split(a, b, key, cutA, cutB) {
    const A = new Set(a.map(key)), B = new Set(b.map(key)), old = (l, cut) => (cut && l.length ? l[0].t : 0), a0 = old(a, cutA), b0 = old(b, cutB);
    if (a.length && b.length && !b.some((x) => A.has(key(x)))) return null;
    return { a: a.filter((x) => !B.has(key(x)) && !(x.t < b0)), b: b.filter((x) => !A.has(key(x)) && !(x.t < a0)) };
  }
  const sameRoot = (a, b) => { const l = (d) => { const x = J(d['gz.mepv.v1'], {}).led; return (Array.isArray(x) ? x : []).filter(Boolean).map((y) => [y.t, y.why, y.n].join('|')); }, A = new Set(l(a)); return l(b).some((x) => A.has(x)); };
  const headless = (led) => !led.some((x) => x.why === '新手礼');   // 流水开头那几笔没了
  function bothOf(local, sv, lk, any) {
    const list = (x) => (Array.isArray(x) ? x.filter(Boolean) : []), row = (x) => [x.t, x.why, x.n].join('|'), ledOf = (d) => list(J(d['gz.mepv.v1'], {}).led);
    // any：知道是同一个人的，没有一笔相同也合（存档被清空后又从头打的；账号还空着时两台设备各自并进去的）。两本账都算，新手礼只算一份，名字这些用服务器那份的
    const two = !!any && !split(ledOf(local), ledOf(sv), row);
    const late = (d) => summary(d).la, flip = two || late(sv) > late(local), to = flip ? sv : local, by = flip ? local : sv;   // 以最近玩过的那份打底，另一份补进来
    const obj = (d, k) => J(d[k], {}), out = Object.assign({}, by, to);
    ['gz.match.v1', 'gz.tmatch.v1'].forEach((k) => { if (!to[k]) delete out[k]; });
    // 流水和猪币
    const m = J(to['gz.mepv.v1'], null), n = J(by['gz.mepv.v1'], null);
    if (!m || !n || typeof m.coins !== 'number' || typeof n.coins !== 'number') return null;
    const led = two ? { a: list(m.led), b: list(n.led) } : split(list(m.led), list(n.led), row, headless(list(m.led)), headless(list(n.led)));
    if (!led || !list(m.led).length || !list(n.led).length) return null;
    const same = (x) => (two && x.why === '新手礼') || twice(led.a, x);
    let gone = null;   // 不算的那笔后面跟着的「会员加成」也不算
    const add = led.b.filter((x) => { if (x.why === '会员加成' && gone && x.t - gone.t <= 1) return false; gone = same(x) ? x : null; return !gone; });
    const sumN = (l) => l.reduce((s, x) => s + (+x.n || 0), 0);
    m.coins = Math.max(0, m.coins + (two ? n.coins - sumN(led.b) - (led.b.some((x) => x.why === '新手礼') ? 0 : 10000) : 0) + sumN(add));   // two：流水只留最近的，更早挣的在余额里
    m.led = list(m.led).concat(add).sort((x, y) => x.t - y.t);
    const uni = (p, q) => [...new Set(list(p).concat(list(q)))];
    ['codes', 'tkr', 'sgz'].forEach((k) => { if (m[k] || n[k]) m[k] = uni(m[k], n[k]); });
    if (n.ct) m.ct = Object.assign({}, n.ct, m.ct);
    ['mdp', 'mds'].forEach((k) => { if (n[k]) { const o = m[k] = Object.assign({}, m[k]); Object.keys(n[k]).forEach((s) => { o[s] = typeof n[k][s] === 'number' ? Math.max(o[s] | 0, n[k][s]) : o[s] || n[k][s]; }); } });
    ['last', 'adDay', 'mkd', 'mkw'].forEach((k) => { if (n[k] > (m[k] == null ? -2 : m[k])) m[k] = n[k]; });
    if (n.rl) m.rl = Object.assign({}, n.rl, m.rl);
    out['gz.mepv.v1'] = JSON.stringify(m);
    // 战绩：打完的盘两边都留；同一盘两边都打完了只算一次
    const rd = roundsOn(to, by) || to[STATS] || by[STATS], s = J(rd, null), z = J(by[STATS], null);
    if (s && z) {
      const doneAt = (g) => bothDone(z.done || {}, s.done || {}, g.t);
      const join = (p, q) => {
        let x = split(list(p.games), list(q.games), (g) => [g.t, g.m, (g.tot || []).join()].join('|'), !!p.fold, !!q.fold);
        // 流水对得上、只是各自打的盘没有一盘相同（登录时一盘没打，两台设备各打各的）：都留。两边都折叠过老战绩的分不开，不合
        if (!x && !(p.fold && q.fold)) { x = { b: list(q.games) }; if (q.fold) p.fold = q.fold; } else if (!x || (!list(p.games).length && p.fold) || (!list(q.games).length && q.fold)) return false;
        p.games = list(p.games).concat(x.b.filter((g) => !doneAt(g))).sort((g, h) => g.t - h.t);
        return true;
      };
      if (!Array.isArray(s.games)) return null;
      if (!join(s, z)) return null;
      if (z.team) { s.team = s.team || { games: [], fold: null, live: { solo: null, net: null } }; if (!join(s.team, z.team)) return null; }
      s.done = Object.assign({}, z.done, s.done);
      Object.entries(z.rec || {}).forEach(([c, r]) => { if (r && !(((s.rec = s.rec || {})[c] || {}).no >= r.no)) s.rec[c] = r; });
      // 单机没打完的那盘只有一个位子：同一盘留打得多的；打底的那份没有，另一份在分开以后还打着，就接过来
      [['gz.match.v1', s, z], ['gz.tmatch.v1', s.team || {}, z.team || {}]].forEach(([k, p, q]) => {
        const one = (d) => (J(d[k], {}) || {}).match || null, x = one(to), y = one(by), id = (g) => 's:' + g.seed, liveOf = (g) => (g.live && g.live.solo) || null;
        const since = add.length ? add[0].t : Infinity;
        if (y && y.seed != null && !s.done[id(y)] && (x ? x.seed === y.seed && (y.roundNo | 0) > (x.roundNo | 0) : liveOf(q) && liveOf(q).at >= since)) { out[k] = by[k]; p.live = Object.assign({ solo: null, net: null }, p.live, { solo: liveOf(q) }); }
        else if (x && s.done[id(x)] && !(J(to[STATS], {}).done || {})[id(x)]) { delete out[k]; if (p.live) p.live.solo = null; }
        if (p.live && p.live.net && s.done[p.live.net.id]) p.live.net = null;
      });
      out[STATS] = JSON.stringify(s);
    }
    // 哪盘哪局记过账
    const pd = obj(by, 'gz.paid.v1'), po = obj(to, 'gz.paid.v1');
    Object.keys(pd).forEach((k) => { const x = po[k], y = pd[k]; if (y && Array.isArray(y.p)) po[k] = x && Array.isArray(x.p) ? { t: Math.max(x.t, y.t), p: uni(x.p, y.p) } : y; });
    if (Object.keys(po).length) out['gz.paid.v1'] = JSON.stringify(po);
    // 会员取晚的到期日；两边都另外买过的，天数接着加
    const sh = obj(to, 'gz.shop.v1'), sb = obj(by, 'gz.shop.v1'), buys = (l) => l.filter((x) => /^会员(续费)? \d/.test(x.why)), paid = buys(add);
    addOwn(sh, sb);
    if (sb.vip > (sh.vip || 0)) ['vip', 'vsince', 'vlast', 'vacc', 'vgot', 'vgv', 'vv', 'vs', 'vpay'].forEach((k) => { if (sb[k] != null) sh[k] = sb[k]; });
    if (paid.length && buys(led.a).length && !ever(sh.vip)) {
      const own = sb.vip > (obj(to, 'gz.shop.v1').vip || 0) ? buys(led.a) : paid;
      own.forEach((x) => { const k = +x.why.match(/\d+/)[0]; sh.vip += (/个月/.test(x.why) ? k * 30 : k) * 864e5; sh.vpay = (sh.vpay || 0) - x.n; });
    }
    if (to['gz.shop.v1'] || by['gz.shop.v1']) out['gz.shop.v1'] = JSON.stringify(sh);
    // 领过、做过的记号两边并起来
    const ac = obj(to, ACCT), ab = obj(by, ACCT);
    if (to[ACCT] || by[ACCT]) out[ACCT] = JSON.stringify(Object.assign({}, ab, ac, ac.gr || ab.gr ? { gr: uni(ab.gr, ac.gr).slice(-20) } : {}));
    ['gz.nw.v1', 'gz.nb.v1'].forEach((k) => {
      const x = obj(to, k), y = obj(by, k); if (!to[k] || !by[k]) return;
      const o = Object.assign({}, y, x); ['open', 'got'].forEach((f) => { if (x[f] && y[f] && typeof x[f] === 'object') o[f] = Array.isArray(x[f]) ? uni(x[f], y[f]) : Object.assign({}, y[f], x[f]); });
      out[k] = JSON.stringify(o);
    });
    if (sv[GID]) out[GID] = sv[GID];
    if (two) { const nk = (d) => d[NICK] || profNick(d) || '', G = /^(游客\d{6})?$/; if (G.test(nk(to)) && !G.test(nk(by))) [NICK, 'gz.profile.v1'].forEach((k) => { if (by[k]) out[k] = by[k]; }); }
    return looksOn(out, by, lk) || out;   // 名字、外观、设置：只有另一份改过的，用改过的
  }
  function vnow() { return (root.GZClock || Date).now(); }   // 会员到期日用的钟（gongzhu-me-pv.js）：手机日期不准时照网站的真实时间
  function ever(t) { return !!root.GZAll && t >= root.GZAll.EVER; }   // 永久会员（特供兑换码，gongzhu-me-pv.js GZAll）；写成 function：上面 BOOT_PK 一加载就会用到 summary
  function summary(data) {
    const me = J(data['gz.mepv.v1'], {}), st = J(data['gz.stats.v1'], {}), sh = J(data['gz.shop.v1'], {}), pf = J(data['gz.profile.v1'], {});
    const T = st.team || {}, box = [st, T];   // T = 组队的那一份（gongzhu-stats.js）
    const g = box.reduce((a, x) => a + (Array.isArray(x.games) ? x.games.length : 0) + ((x.fold && x.fold.games) || 0), 0);
    // 会员档：照 shop-pv 按累计会员天数 0 / 90 / 180 天 = 会员 / 铂金会员 / 黑金会员；过期了 vt = -1
    const now = vnow(), on = sh.vip && sh.vip > now;
    const acc = (sh.vacc || 0) + (on ? Math.max(0, now - Math.max(sh.vlast || sh.vsince || now, 0)) : 0);
    const vd = Math.floor(acc / 864e5) + 1;
    // 最近活跃：账本最后一笔 / 最后一盘的时间（2026-12-17 用户：选进度时看最近什么时候玩过，不看盘数）
    let la = 0;
    (Array.isArray(me.led) ? me.led : []).forEach((x) => { if (x && x.t > la) la = x.t; });
    box.forEach((b) => {
      (Array.isArray(b.games) ? b.games : []).forEach((x) => { if (x && x.t > la) la = x.t; });
      if (b.live) Object.values(b.live).forEach((x) => { if (x && x.at > la) la = x.at; });
    });
    return { la, c: typeof me.coins === 'number' ? me.coins : 0, g, sk: me.streak || 0, vip: sh.vip || 0, vt: on ? (vd >= 180 || ever(sh.vip) ? 2 : vd >= 90 ? 1 : 0) : -1, nick: data[NICK] || pf.nick || '' };
  }
  /* 2026-12-23 用户：「进度回来了」写明比换上之前多了多少猪币、多了几天会员（少了的、没变的不写）。
   * 本机还没有账本时，屏幕上显示的是新手的 START_COINS，按这个数比 */
  const START_COINS = 10000;
  function gained(was, now) {
    const t = vnow(), c0 = was.la || was.c ? was.c : START_COINS, up = now.c - c0;
    const days = now.vip > t ? (was.vip > t ? Math.round((now.vip - was.vip) / 864e5) : Math.ceil((now.vip - t) / 864e5)) : 0;
    return { up: now.c > 5e14 ? 0 : Math.max(0, up), upv: ever(now.vip) ? 0 : Math.max(0, days), c0, v0: was.vip || 0, t0: was.vt };   // c0 / v0 / t0 = 换上之前的余额、会员到期日、会员档（-1 = 不是会员），翻数动画用
  }
  // 本机是不是刚冒出来的新号（被清空了 / 第一次来）：没有账本，或者只有新手礼、一盘没打
  function fresh(data) {
    if (summary(data).g > 0) return false;   // 2026-12-18：经济系统上线前的老玩家没有猪币账本，但有战绩——不算新号
    const me = J(data['gz.mepv.v1'], null);
    if (!me || typeof me.coins !== 'number') return true;
    if (me.coins > 5e14) return false;   // 兑过特供码的，一盘没打也不是空号
    const led = Array.isArray(me.led) ? me.led : [];
    return led.every((x) => x && x.why === '新手礼');
  }

  // ── 网络 ──
  async function gz(z) { // 压缩：CompressionStream（iOS 16.4+ / 新安卓）；没有就发原文
    if (!root.CompressionStream) return null;
    const buf = await new Response(new Blob([z]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    let s = ''; const b = new Uint8Array(buf);
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function api(action, body, keepalive) {
    const opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) };
    if (keepalive && opts.body.length < 60000) opts.keepalive = true;
    const u = URL + '?action=' + action;
    // 2026-12-22：连上了却一直不回 → 25 秒算失败，不然后面的保存全被它堵住
    const send = async (signal) => {
      if (signal) opts.signal = signal;
      let res;
      if (user() && Auth().authedFetch) res = await Auth().authedFetch(u, opts);
      else { opts.headers['X-Device-Id'] = did(); res = await fetch(u, opts); }
      let j = null; try { j = await res.json(); } catch (_) { /* */ }
      return { status: res.status, j: j || {} };
    };
    return root.GZAsk ? root.GZAsk(25000, send) : send();
  }
  async function packed(data) { const z = await gz(JSON.stringify(data)).catch(() => null); return Object.assign(z ? { z } : { data }, { sum: summary(data) }); }

  const meta = () => J(ls.get(META), {});
  const setMeta = (m) => ls.set(META, JSON.stringify(m));
  let state = { owner: '', at: 0, busy: false, err: false };
  let n409 = 0;

  let pushing = '', slipped = '';   // slipped：在另一个标签页（百变小咪）退出了、这一页没收到通知，还接着打了的那个账号
  let choosing = false, retryN = 0;
  const later = () => Math.min(300000, (wantIn ? 5000 : 15000) * Math.pow(2, retryN++));   // 没存上：15 秒、30 秒、1 分钟…最多隔 5 分钟再试；刚登录、进度还没拉下来的从 5 秒起
  /* 往服务器存。只认自己上次看到的那一版：别的设备抢先存过 → 服务器退回来，重新对账、两份合。
   * 唯一硬盖的是「退出账号后从新游客开始」（reset）。原来并进账号、选了留本机时也硬盖：两台手机同一瞬间存，后到的把先到的几盘盖没了（2026-12-30 随机走查出） */
  async function push(opt) {
    clearTimeout(timer); timer = 0;
    if (holes.length) { timer = setTimeout(push, 5000); return; }   // 还没补回来：别拿缺了一块的去盖服务器
    if (frozen || choosing) return;          // 正在问「留哪一份」：等玩家选
    const o = owner();
    if (!o || state.busy || getting === o) { if (o) timer = setTimeout(push, 3000); return; }
    const m = meta();
    if (m.owner !== o) {                     // 换了身份还没对上：等 sync() 决定
      if (m.owner && m.owner.startsWith('a:') && o.startsWith('d:')) { slipped = m.owner; shadow(); }   // 登录过期、还没重新登录：先另存一份
      return;
    }
    const data = snapshot(), h = hashOf(data);
    if (h === m.hash && !(opt && opt.reset)) { firstDirty = 0; return; }
    state.busy = true; pushing = o;
    try {
      const reset = !!((opt && opt.reset) || (m.reset && o.startsWith('d:')));   // reset：服务器只认这一种「空号盖有进度的号」（退出账号后从新游客开始）；没送到就一直留着，下次再送
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const body = Object.assign(await packed(data), { base: m.rev || 0, id }, from && o.startsWith('a:') ? { from: from.d, fromPk: from.pk } : {}, reset ? { force: true, reset: true } : {});
      if (owner() !== o || meta().owner !== o) { state.busy = false; return; }
      /* 2026-12-22 模拟查出：打完马上关页面，服务器收到了、本机没等到回执 → 下次打开以为别的设备改过，弹「留哪一份」。
       * 发之前先记下这一笔的编号，下次打开看服务器收过没有 */
      setMeta(Object.assign({}, m, { sent: (m.sent || []).concat({ id, h, pk: progKey(data), lk: lookOf(data) }).slice(-6) }));
      const r = await api('put', body, opt && opt.hide);
      if (owner() !== o || meta().owner !== o || frozen) { state.busy = false; return; }   // 等回执时登录 / 退出了：这份回执跟现在的身份无关
      if (r.status === 200 && r.j.ok) {
        setMeta({ owner: o, rev: r.j.rev, hash: h, at: r.j.at, pk: progKey(data), lk: lookOf(data) });
        state.at = r.j.at; state.err = false; retryN = 0; if (body.from) from = null; memoWrite(data); setTimeout(keepTicket, 0);
        if (hashOf(snapshot()) === h) firstDirty = 0; else if (!timer) timer = setTimeout(push, 10000);   // 等回执时又改过：接着存
        if (r.j.more) setTimeout(() => sync(), 300);   // 站长补给游客、还没领的，刚跟着他进了账号：现在就去领（2026-12-27 刁钻测试第二十六轮）
      }
      // 别的设备刚写过：回到打开时那套判断。2026-12-21 模拟查出：本机变成空号、服务器拒收（不许空号盖有进度的）时会 推送→409→再推 一直转——
      // 一次打开最多回头 3 次，再撞就停下等下次打开（服务器那份原样在）
      else if (r.status === 409) { state.busy = false; if (++n409 <= 3) return sync(); state.err = true; }
      else { state.err = true; if (!timer && r.status !== 413 && r.status !== 422) timer = setTimeout(push, later()); }
    } catch (_) { state.err = true; if (!timer) timer = setTimeout(push, later()); }
    state.busy = false;
    paintCard();
  }

  /* 登录过期、玩家先不登录接着玩（2026-12-22 模拟查出：这段进度原来哪儿都没备份，微信再一清就没了）：
   * 另存在这台设备的「<设备号>.x」名下（不动游客自己那份），并记住它；存档被清空后先从这份接回来 */
  const SHADOW = 'gzacct.x';
  let shadowing = false;
  async function shadow() {
    const data = snapshot(), d = did();
    if (shadowing || !d || d.startsWith('a_') || d.length > 76 || fresh(data)) return;
    const s0 = J(ls.get(SHADOW), {}), sd = d + '.x', h = hashOf(data);
    if (s0.d === sd && s0.h === h) { firstDirty = 0; return; }
    shadowing = true;
    try {
      const b = await packed(data);
      const put = (base, force, signal) => fetch(URL + '?action=put', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Device-Id': sd }, body: JSON.stringify(Object.assign({ base }, b, force ? { force: true } : {})), signal });
      const j = await root.GZAsk(25000, async (signal) => {
        let res = await put(s0.d === sd ? s0.rev || 0 : 0, false, signal);
        if (res.status === 409) res = await put(0, true, signal);   // 上一回过期时留的旧的：盖掉（服务器会留快照）
        return res.json();
      });
      if (j.ok) { ls.set(SHADOW, JSON.stringify({ d: sd, rev: j.rev, h })); firstDirty = 0; if (!user()) memoSet('d.' + sd); }
    } catch (_) { if (!timer) timer = setTimeout(push, later()); }
    shadowing = false;
  }

  /* 登录后要刷新页面才能换上账号的存档。2026-12-17 用户：在「我的」里点登录 → 登完要回到「我的」，不能掉回主页面。
   * 刷新前记下「我的」开着，刷新后直接打开（不播滑入动画），奖励卡再盖在上面 */
  const BACK = 'gzacct.back';
  function reload() {
    try { if (document.querySelector('.gzmp-body')) sessionStorage.setItem(BACK, 'me'); else if (soloSheet()) sessionStorage.setItem(BACK, 'solo'); } catch (_) { /* */ }
    location.reload();
  }
  // 开着「单机」那张开局单、还没按「开始」（没在收门票、没在收起）
  function soloSheet() {
    const q = document.querySelector('.gzc-sheet[data-kind="solo"]');
    return q && q.getClientRects().length && !q.closest('.is-out') && !document.querySelector('.gzfee') ? q : null;
  }
  function reopenMe(then) {
    let b = null;
    try { b = sessionStorage.getItem(BACK); sessionStorage.removeItem(BACK); } catch (_) { /* */ }
    if (b === 'solo') {
      const go = (n) => { const k = document.querySelector('[data-cover="solo"]'); if (k && calm() && k.getClientRects().length) k.click(); else if (n < 40) setTimeout(() => go(n + 1), 100); };
      go(0);
    }
    if (b !== 'me') { then(); return; }
    const go = (n) => {
      const chip = document.querySelector('.gzme-chip');
      if (!chip) { if (n < 40) setTimeout(() => go(n + 1), 100); else then(); return; }
      document.documentElement.classList.add('gzac-noanim');
      chip.click();
      setTimeout(() => { document.documentElement.classList.remove('gzac-noanim'); then(); }, 300);
    };
    go(0);
  }

  /* 把服务器那份写回本机：本机要备份的键全换成服务器的，然后刷新页面（各模块打开时才读存档） */
  const LOOP = 'gzacct.loop';
  // 人自己点的退出 / 登录 / 切换账号：从头数。原来也算进那 6 次里，两个人轮流用一台手机、一分钟里来回登了几次，下一次登录就登上了却不换存档，
  // 屏幕上还是游客的进度，接着打的几局后来没了（2026-12-26 刁钻测试第二十四轮）
  const loop0 = () => { try { sessionStorage.removeItem(LOOP); } catch (_) { /* */ } };
  // 还能再存 n 个字吗：登录凭证这些写不进去时没有声音，换之前先试一下（2026-12-26 测试查出：空间快满时会话只存进去一半）
  function fits(n) { const k = 'gzacct.room'; ls.set(k, 'x'.repeat(n)); const ok = ls.get(k) != null; ls.del(k); return ok; }
  function tellFull() { state.err = true; if (root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'say', title: '未能保存', note: '手机空间不足' }); }
  /* pre：存档写好、刷新之前还要一起换掉的东西（切换账号：会话、设备号）。
   * drop：本机这份就是不要了（玩家自己选的 / 服务器留了快照 / 只领过签到）。没写 drop 的，本机要是还有没存上、换上的那份里也没有的进度，
   * 先替它留在这台设备上（stay），那个号再回来就接上——不管是哪条路走到这里的，2026-12-30 */
  function apply(data, flash, m, { pre, drop } = {}) {
    // 换上 → 刷新 → 又要换：一分钟里转了 6 次就停下（存不进去 / 出了没料到的情况），别让页面一直闪
    let lp = [];
    try { lp = J(sessionStorage.getItem(LOOP), []).filter((t) => Date.now() - t < 60000); } catch (_) { /* */ }
    if (lp.length >= 6) { state.err = true; return; }
    try { sessionStorage.setItem(LOOP, JSON.stringify(lp.concat(Date.now()))); } catch (_) { /* */ }
    if (m && m.owner !== meta().owner) ls.set(SWAP, String(Date.now()));   // 换成另一个号的存档：另开着的标签页也停手、刷新，别拿着原来那个号的牌局接着往里写（2026-12-26 刁钻测试第三轮）
    const keep = snapshot(), nick0 = ls.get('gs.nick.v1');
    if (!drop && !stay(meta(), keep, data)) { tellFull(); return; }
    const want = {};
    Object.keys(data).forEach((k) => { if (synced(k)) want[k] = data[k]; });
    const nk = data[NICK] || profNick(data);   // 2026-12-18：老存档没有 gz.nick.v1 时用档案里的名字，免得留着本机的「游客xxxxxx」
    Object.keys(keep).forEach((k) => { if (!(k in want)) ls.del(k); });
    Object.keys(want).forEach((k) => ls.set(k, want[k]));
    if (Object.keys(want).some((k) => ls.get(k) !== want[k]) || !fits(pre ? 9000 : 600)) {   // 手机存满了，写不全：原样退回，不能留半份
      Object.keys(want).forEach((k) => ls.del(k));
      Object.keys(keep).forEach((k) => ls.set(k, keep[k]));
      if (nick0) ls.set('gs.nick.v1', nick0);
      tellFull();
      return;
    }
    if (nk) { ls.set('gs.nick.v1', nk); ls.set(NICK, nk); }
    if (flash && flash.k === 'restored') Object.assign(flash, gained(summary(keep), summary(want)));
    if (m) setMeta(m.hash && m.hash === hashOf(data) ? Object.assign(m, { lk: lookOf(data) }) : m);
    frozen = true;
    if (pre) pre();
    if (homeSeen && atHome()) { const v = ls.get(ROOM[0]); if (v) ls.set(ROOM[0], park(v)); }   // 人在主页面上登录 / 换号：刷新完还停在主页面（见 park）
    if (flash) putFlash(flash);
    reload();
  }
  /* 本机要被换掉的那份，先送到服务器留个快照（选了另一份时；老服务器不认就算了） */
  const keepCopy = async (data) => { if (fresh(data)) return; try { const b = await packed(data); await Promise.race([api('keep', b), new Promise((r) => setTimeout(r, 5000))]); } catch (_) { /* */ } };
  /* 游客没存完的改动存到他自己名下（登录那一刻、换走之前）。服务器上那份别处又打过（同一个游客号，微信和浏览器各开着；存档被清空过）→ 两份合好再存。
   * 原来是硬盖上去的，那边打的几盘只剩服务器快照里有（2026-12-30 摆局面查出）。返回 { ok, more } more：服务器上还有本机没有的；没连上 → null */
  const DID = /^(?!a_)[\w.:-]{4,80}$/;   // 没登录时的设备号。写成别的样子的，服务器不认
  const nope = (s) => s >= 400 && s < 500 && ![408, 409, 429].includes(s);   // 服务器明确说不行：再试也一样，别当成没连上一直等
  async function flushGuest(d, m, data, reset) {   // reset：服务器上那份已经并进账号了，从这份重新开始
    if (!DID.test(d)) return { ok: false };
    const put = async (base, x) => {
      const b = await packed(x);
      return root.GZAsk(8000, (signal) => fetch(URL + '?action=put', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Device-Id': d }, body: JSON.stringify(Object.assign({ base }, b, reset ? { force: true, reset: true } : {})), signal }).then(async (r) => Object.assign({ s: r.status }, await r.json())));
    };
    try {
      let r = await put(m.rev || 0, data);
      if (!r || r.ok || !r.save || !r.save.data) return r && (r.ok || nope(r.s)) ? { ok: !!r.ok } : null;
      const had = covers(data, r.save.data), all = had ? data : bothOf(data, r.save.data, m.lk, 1);
      if (!all) return { ok: false, more: true };
      r = await put(r.save.rev, all);
      return r && (r.ok || nope(r.s)) ? { ok: !!r.ok, more: !had } : null;
    } catch (_) { return null; }
  }
  // 在主页面（没在打牌）。认不出主页面时当作在
  const atHome = () => !document.getElementById('gzCover') || !!cover();
  /* 点房间链接进来（index.html 的 GZ_JOINING，2026-12-22）：直接进房间，「登录接着玩」「进度回来了」这类弹窗不拦在半路，攒着，回到主页面再弹 */
  const LINK = !!root.GZ_JOINING;
  const away = () => LINK && (!!root.GZ_JOINING || !atHome());
  let homeQ = [];
  const onHome = (fn) => { if (!homeQ.includes(fn)) homeQ.push(fn); };
  /* 自己跳出来的弹窗都交给 gongzhu-flow.js 排队（先后表在那边）；没加载到时照旧各弹各的 */
  const FL = root.GZFlow;
  const calm = () => atHome() && !(FL && (FL.dialog() || FL.waiting().some((x) => /^(got|name|choose)/.test(x))));   // 要刷新页面的事：别把正开着的弹窗冲掉
  let waitHome = false, syncT = 0, pendReset = false;
  // 主页面上开着要打字的框（登录、改名字、兑换码、房号）
  const typing = () => [...document.querySelectorAll('input, textarea')].some((x) => !x.readOnly && !/^(checkbox|radio|range|button|hidden)$/.test(x.type) && x.getClientRects().length > 0);
  if (FL) setInterval(() => { if (waitHome && calm() && !typing()) { waitHome = false; sync(); } }, 1200);   // 因为开着弹窗压下的对账 / 补偿：弹窗关了就接着做，不用等下次回主页面
  /* 游客那份的去向：退出时没送到的「从新游客开始」还欠着，就仍算已并进账号。
   * 并进去过的不会再「还留着」：接上别的设备打的新进度、共用手机换人登录时原来都改记成 '0'，退出账号后出来的是登录前的旧进度、还弹「登录接着玩」（第十四轮） */
  const CAME = 'gzacct.came';   // 百变小咪那边换过来的游客设备号（zhamao-acct.js handIn 记的）：登录后先看看他在服务器上有没有「拱猪」的进度。平常登录不看，免得多等一趟
  // 在百变小咪那边并进了这个账号的游客（zhamao-acct.js setInto 记的）
  const intoOf = (o) => { const l = J(ls.get('zm.acct.into'), null) || {}; return Object.keys(l).filter((d) => !/^a_/.test(d) && Array.isArray(l[d]) && l[d][0] === o); };
  const setMig = (v) => ls.set(MIG, pendReset || ls.get(MIG) === '1' ? '1' : v);
  function syncLater() { state.err = true; paintCard(); clearTimeout(syncT); syncT = setTimeout(() => sync(), later()); }
  /* 2026-12-22 用户：微信和浏览器用着同一个游客号，微信里注册了、浏览器还是游客 → 两边各玩各的，再登录就「打架」。
   * 游客并进账号时告诉服务器；还在用这个游客号的那边，菜单里出「重新登录」（2026-12-25 起不弹窗），登上后本机没再打过就直接换成账号的，不问 */
  const MV = 'gzacct.mv';
  let crowd = '';   // 登录那一刻查到：这个游客在服务器上还有本机没有的进度（别处打的）
  let from = null;   // { d: 游客设备号, pk: 并进去那一刻的进度 }，随下一次保存带上
  const mergeFrom = (m, pk) => { const d = m.owner && m.owner.startsWith('d:') ? m.owner.slice(2) : ls.get('gs.did.anon.v1') || ''; if (d && !d.startsWith('a_')) { from = { d, pk }; owe(d); } };
  // 游客并进了这个账号：百变小咪那边的金币也该归它。记一笔，等这个账号去百变小咪时并过来（zhamao-wallet.js guestOf；2026-12-27 刁钻测试第四十轮）
  const owe = (d) => {
    const o = owner(), l = (J(ls.get('zm.acct.into'), null) || {})[d], a = (J(ls.get('zm.acct.by'), null) || {})[d];
    if (!/^a:/.test(o) || (Array.isArray(l) && l.length) || (Array.isArray(a) && a.includes(o))) return;
    const m = J(ls.get('zm.acct.due'), null) || {}; if (m[d]) return;
    m[d] = o; Object.keys(m).slice(0, -12).forEach((k) => delete m[k]); ls.set('zm.acct.due', JSON.stringify(m));
  };
  // 登录过期 / 换了人时，上一个账号没存上的进度（本机，不进存档）：那个账号再登回来就接上
  // 一个账号一格。原来只有一格：几个人轮着用一台手机、都碰上断网，后一个把前一个没存上的几盘盖掉了（2026-12-26 刁钻测试第八轮）；老的那一格照样认
  const HOLD = 'gzacct.hold', oldHold = () => J(ls.get(HOLD), null) || {};
  const holdGet = (o) => { const h = J(ls.get(HOLD + ':' + o), null) || oldHold(); return h.owner === o && h.data ? h : null; };
  const holdDel = (o) => { ls.del(HOLD + ':' + o); if (oldHold().owner === o) ls.del(HOLD); };
  const heldOf = (m, local) => JSON.stringify({ owner: m.owner, rev: m.rev, hash: m.hash, pk: m.pk, sent: m.sent, data: local });
  // 本机这份存过了吗：跟上次对上时一样，或者只是些自动的小改动
  const saved = (m, d) => fresh(d) || hashOf(d) === m.hash || (!!m.pk && m.pk === progKey(d));
  // 留在这台设备上，等他回来接上。他早先留着的还在：两份合在一起留，别盖掉。返回 false = 留不下（存满了）
  function leave(m, d) {
    const gd = ls.get('gs.did.anon.v1') || did(), who = m.owner || (gd && !gd.startsWith('a_') ? 'd:' + gd : ''), was = who && holdGet(who);
    if (!who || (was && covers(was.data, d))) return true;
    return holdSet(who, heldOf(Object.assign({}, m, { owner: who, rev: m.rev || 0, hash: m.hash || '' }), (was && !covers(d, was.data) && bothOf(d, was.data, m.lk, 1)) || d));
  }
  const stay = (m, d, by) => saved(m, d) || covers(by, d) || leave(m, d);   // 本机这份马上要换成 by：没存上、by 里也没有的才用留
  function holdSet(o, v) { ls.set(HOLD + ':' + o, v); if (ls.get(HOLD + ':' + o) !== v) return false; if (oldHold().owner === o) ls.del(HOLD); return true; }
  const AUTO_WHY = /^(新手礼|登录礼|放到桌面|签到|会员加成|连签补差|救济粮)$/;
  // 没什么可留的账号：一盘没打、没会员、账本里全是自动送的（站长补偿 / 兑换码 / 勋章都算有东西）
  /* 设密码、绑邮箱、新手那几天送的，打了几局、一盘没打完的，都算没什么可留的（账号原来那份服务器留快照）。
   * 原来漏了：先在微信里设了密码或试了两局，再回浏览器登录，十几盘的老进度没并进去，眼前是一万来猪币的新号（2026-12-26 刁钻测试第十一轮） */
  const FREE_WHY = /^(新手礼|登录礼|放到桌面|签到|签到翻倍|签到宝箱|补签|会员加成|连签补差|救济粮|看视频|设置密码|绑定邮箱|新手宝箱|任务宝箱.*|新手任务 · .*|新手礼物 · .*|(打满|打完|组队打满|组队赢 |吃 1 次|拿 1 次|今日首|和好友联机).*|.{2,6}场(入场|第 \d+ 局|中途离开).*)$/;
  function trivial(d) { const x = summary(d), me = J(d['gz.mepv.v1'], {}); return x.g === 0 && !(x.vip > vnow()) && (Array.isArray(me.led) ? me.led : []).every((q) => q && FREE_WHY.test(q.why)); }

  // 一盘没打完、另外只兑过码、领过勋章、在商店买过东西的账号也并：码、买的外观、会员都带过来（keepCodes、keepOwn、keepAcct），不会少
  function slim(d) { return summary(d).g === 0 && (J(d['gz.mepv.v1'], {}).led || []).every((q) => q && (FREE_WHY.test(q.why) || /^(兑换码 |勋章 · |商店 · |会员 30 天$|会员续费 )/.test(q.why))); }

  /* 这份游客进度并进账号以后（pk = 并进去那一刻的 progKey），本机没再打过，最多多了几笔自动送的（签到、放到桌面…）。
   * 2026-12-26 刁钻测试：加到桌面以后才在 Safari 里登录的，第一次从桌面点开是并进去之前的旧进度，桌面礼 +5,000 又让它「比并进去时多了一笔」→ 登录时问「留哪一份」，旧的那份余额还更多，一选错就丢了账号里打的 */
  function idleSince(d, pk) {
    const [c, g, n, v] = String(pk || '').split('|'), x = summary(d), led = J(d['gz.mepv.v1'], {}).led;
    if (!v || !Array.isArray(led) || String(x.g) !== g || String(x.vip) !== v || led.length < +n) return false;
    const more = led.slice(+n);
    return more.every((q) => q && AUTO_WHY.test(q.why)) && more.reduce((a, q) => a + (+q.n || 0), +c) === x.c;
  }
  const WHOSE = 'gzacct.whose';   // 跟着百变小咪换到了一个没玩过拱猪的账号：刷新后打开「切换账号」
  let whose = ''; try { whose = sessionStorage.getItem(WHOSE) || ''; } catch (_) { /* */ }
  const MVASK = 'gzacct.mvask';   // 刚拉回来的是并进账号之前的旧进度：刷新后请他登录接着玩，不说「进度回来了」

  // 对账和保存排队走，不许交叉（2026-12-22 随机模拟查出：交叉时会拿旧的同步记录盖新的，然后把自己刚存的当成别的设备）
  let getting = '', getP = null;
  let hurry = false;   // 有人点了键在等这次对账的结果（needGid）
  let wantIn = null;   // 刚登录、进度还没拉下来的账号：{ o, n: 登录那一下的名字 }。隔一会儿再拉时照「刚登录」办
  function sync(loginNick) {
    const o = owner();
    if (!o || frozen || choosing) return Promise.resolve();
    if (wantIn && wantIn.o !== o) wantIn = null;
    if (loginNick === undefined && wantIn && atHome()) loginNick = wantIn.n;
    if (getting === o) return getP;
    getting = o;
    const p = sync0(loginNick, o).finally(() => { if (getP === p && getting === o) getting = ''; });
    getP = p;
    return p;
  }
  /* 告诉服务器这台设备上的进度是哪个游客的：账号刚在别的手机上注册好、进度还没搬进来就断了，服务器据此把那边的游客进度先搬进来；
   * 就是在这台设备上注册的（同一个游客），照旧由网页搬（2026-12-27 刁钻测试第三十轮：换手机登录成了新号，回到旧手机 30 盘也被换掉） */
  const wasOf = () => { const w = meta().owner || ''; return w.startsWith('d:') ? w.slice(2) : w ? '' : 'new'; };
  let lateIn = '';   // 登录结果到的时候，登录框早被关掉、人已经离开主页面了：这个账号
  /* ══ 对账：本机这份、现在登录的是谁、服务器那份，三样摆在一起怎么办 ══
   * 2026-12-30 重排。原来是一大段从上走到下，一边判断一边动手：前面那条改了什么、等了多久，后面那条都得自己记着再查一遍，漏一处就是一个 bug。现在分四段：
   *   pull   去服务器拿那一份（断了就隔几秒再拿）
   *   see    看清情况：每一样是一句能答「是 / 不是」的话，只看、不动手
   *   RULES  一张表，从上往下第一条对得上的算数。加新情况 = 加一行，写清楚排在谁前面；别在 DO 里再拐弯
   *   DO     照那一行办。要等服务器的一律走 wait()：等完先看还是不是同一个人，不是就整个停下（那边会自己再对一次账）；
   *          等来了新情况（游客在服务器上那份、游客号存好没有）就回到 see 从头再看，返回 AGAIN
   * 不变的两条：本机没存上的进度，换掉之前一定先有另一处留着；服务器那份有本机没有的进度，不盖 */
  const AGAIN = {}, GONE = {};
  const still = (o) => owner() === o && !frozen && !choosing;
  const wait = async (c, p) => { const x = await p; if (!still(c.o)) throw GONE; return x; };
  const metaOf = (o, sv, more) => Object.assign({ owner: o, rev: sv.rev, hash: hashOf(sv.data), pk: progKey(sv.data) }, more);
  const ssSet = (k) => { try { sessionStorage.setItem(k, '1'); } catch (_) { /* */ } };

  async function pull(loginNick, o) {
    for (let i = 0; state.busy && pushing === o && i < 260; i++) await new Promise((r) => setTimeout(r, 100));   // 同一个号的保存还在路上：等它回来
    if (!still(o)) { if (getting === o) getting = ''; return null; }
    /* 断了一下：一两秒就再拉。原来要等 15 秒，屏幕上还是登录前的进度（新手机上就是个新手号），什么也不说，
     * 看着像没登上、进度丢了，有人就在这当口开打了（2026-12-26 刁钻测试第十六轮） */
    let r = null;
    for (let i = 0; ; i++) {
      r = await api('get', { was: wasOf() }).catch(() => null);
      if (i >= 3 || hurry || !still(o) || navigator.onLine === false || (r && r.j.ok) || (r && r.status >= 400 && r.status < 500)) break;
      for (let w = 1000 * Math.pow(2, i); w > 0 && !hurry; w -= 200) await new Promise((q) => setTimeout(q, 200));
    }
    if (loginNick !== undefined && owner() === o && !(r && r.j.ok)) {
      if (!wantIn && atHome() && root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'net', title: '进度暂未同步', note: '稍后会自动重试' });   // 人刚登录，屏幕上还不是他的进度：说一声
      wantIn = { o, n: loginNick };
    }
    if (!r) { if (getting === o) getting = ''; if (owner() === o) syncLater(); return null; }
    for (let i = 0; root.GZ_ENTERING && i < 200; i++) await new Promise((q) => setTimeout(q, 100));   // 正在进房间：等有了结果再说，别在半路刷新页面（2026-12-26 刁钻测试）
    if (getting === o) getting = '';
    if (!still(o)) return null;   // 2026-12-22：等的时候登录 / 退出了，这份不是现在这个身份的（那边会自己再问一次）
    if (r.status !== 200 || !r.j.ok || (r.j.owner === 'account') !== o.startsWith('a:')) { syncLater(); return null; }
    state.err = false; retryN = 0; wantIn = null;
    return r.j;
  }
  async function sync0(loginNick, o) {
    clearTimeout(syncT);
    const home0 = atHome(), early = unseen(o, meta(), () => fresh(snapshot())) ? guestSave() : null, j = await pull(loginNick, o);   // 要看的两份一起去拿：一份拿完再拿一份，网慢时加载页等不及，先露出 10,000 猪币、0 盘
    if (!j) return;
    const c = begin({ o, loginNick, home0, early, acct: o.startsWith('a:'), sv: j.save, moved: j.moved, grants: j.grants, local: snapshot(), m: meta() });
    try {
      for (;;) {
        const f = see(c), q = RULES.find((x) => x.when(f, c));
        if (q.home && !(q.seen && c.free) && busyNow(c)) return;
        if (q.seen) synced1 = c.free = true;
        let x = DO[q.do](c, f);
        if (x && x.then) x = await x;
        if (x !== AGAIN) return x;
      }
    } catch (e) { if (e !== GONE) throw e; }
  }
  // 换存档要刷新页面，现在不是时候 → 记下来，回到主页面 / 关了框再对一次账
  // 2026-12-22 模拟查出：慢网时牌打到一半页面突然刷新。自动对账（不是玩家点登录）要换存档 / 弹窗时，人在打牌就等回主页面再说；本机是空号的照旧马上接回
  // 2026-12-26 刁钻测试：刚登录、账号的存档还没拉到，就点开单机打起来了 → 打到一半页面突然换成账号的。在主页面登录的也等回主页面再换；在牌桌上点的登录照旧马上换
  // 点了登录、网慢等不及，关掉登录框先打起来了，登录才到（lateIn）：他人已经在打牌，也等回主页面再换（第十轮）
  // 网慢时一打开就点登录 / 改名字，字打到一半，别的设备的新进度才拉到、页面一刷新框就没了 → 等框关了再换（第十四轮）
  function busyNow(c) {
    if (atHome() ? !(c.loginNick === undefined && !swapping && !outing && typing()) : lateIn !== c.o && (fresh(c.local) || (c.loginNick !== undefined && !c.home0))) return false;
    waitHome = true;
    return true;
  }
  // 开头：把留着的几个记号对齐，后面只看对齐以后的
  function begin(c) {
    const { o, sv } = c;
    c.h = hashOf(c.local);
    if (c.m.reset && c.acct) { pendReset = true; c.m = {}; setMeta(c.m); }   // 退出后还没送到「从新游客开始」又登录了：这个记号只对游客号有效，绝不能拿空号去盖账号
    if (c.m.reset) return c;
    if (!c.acct) { ls.del(CAME); if (c.moved) ls.set(MV, c.moved.pk || '-'); else ls.del(MV); }
    // 上次发出去、没等到回执的那几笔：服务器收过哪一笔，就从那一笔算起
    const m = c.m;
    if (sv && sv.data && m.owner === o && m.rev !== sv.rev && Array.isArray(m.sent)) {
      const sh = hashOf(sv.data), got = m.sent.filter((x) => (sv.ids || []).includes(x.id) || x.h === sh).pop();
      if (got) { c.m = { owner: o, rev: sh === got.h ? sv.rev : -1, hash: got.h, pk: got.pk, lk: got.lk }; setMeta(c.m); }
    }
    c.takes = (c.grants || []).filter((g) => g && g.take);
    c.hd = holdGet(o);
    return c;
  }

  /* 登录的这个游客，服务器上可能还有本机没有的进度，先去看看：
   * 本机这份是另一个游客的（从微信换过来的）；登录那一刻存他的时候查到那边更多；本机缺了一块；本机还没跟服务器对过账（存档被清空过、断着网打的）。
   * 返回 must = 没看到就不能往下走；ask = 本机是空的，问一声，没问到也不耽误（他那份还在服务器上，退出账号就回到它） */
  function unseen(o, m, empty) {
    const gd = ls.get('gs.did.anon.v1') || '';
    if (!o.startsWith('a:') || !DID.test(gd) || ls.get(MIG) === '1' || pendReset) return '';
    if ((/^d:/.test(m.owner || '') || ls.get(CAME) === gd) && m.owner !== 'd:' + gd && !(m.owner && intoOf(o).includes(m.owner.slice(2)))) return 'must';
    if (m.owner === o) return '';
    if (crowd === gd || holes.length || holdGet('d:' + gd)) return 'must';
    return m.owner ? '' : empty() ? 'ask' : 'must';
  }

  /* 看清情况。用到哪句才算哪句（有几句要把整份存档比一遍），算过的记着 */
  function see(c) {
    const { o, sv, local, m, h, acct } = c, there = !!(sv && sv.data), F = {
      // 本机这份是谁的：same 就是现在这个号 / acct 另一个账号 / guest 一个游客 / none 没有记录（新来的，或者存档被清过）
      whose: () => (m.owner === o ? 'same' : /^a:/.test(m.owner || '') ? 'acct' : m.owner ? 'guest' : 'none'),
      same: () => f.whose === 'same',
      empty: () => fresh(local),                                   // 本机是空的（没什么进度）
      there: () => there,                                          // 服务器上有
      blank: () => there && fresh(sv.data),                        // 服务器上有，是空的
      dirty: () => !f.same || h !== m.hash,                        // 本机跟上次对上时不一样
      granted: () => { const l = J(ls.get('gzacct.granted'), []); return there && c.takes.some((g) => !l.includes(g.id)); },   // 站长刚把老存档搬到这个号上
      picked: () => ls.get('zm.acct.guest') === did(),             // 他在百变小咪那边点了这个游客
      stale: () => c.behind && c.behind.moved && idleSince(c.behind.data, c.behind.moved.pk),
      unseen: () => unseen(o, m, () => f.empty),
      missing: () => !!c.behind && !fresh(c.behind.data) && !f.stale && !(there && covers(sv.data, c.behind.data)) && !covers(local, c.behind.data),   // 他确实有本机和账号里都没有的
      his: () => f.whose === 'none' || m.owner === (c.behind || {}).o,   // 本机这份就是他的
      into: () => !!ls.get(MV) && idleSince(local, ls.get(MV)),    // 本机这份早就并进过账号，之后没再打过
      g0: () => summary(local).g === 0,                            // 本机一盘没打完
      // 服务器的版本号反而比本机存过的小：服务器丢过数据、用旧备份顶上的（版本号平时只会往上走）
      lag: () => f.same && sv.rev < (m.rev || 0) && !f.empty,
      // 打开时跟上次对上的一样，打开以后也没打过牌（2026-12-22：只看打开时不够，慢网 / 断网时打的会悄悄丢掉）
      idle: () => f.same && ((!synced1 && BOOT_HASH === m.hash && BOOT_PK === progKey(local)) || (!!m.pk && m.pk === progKey(local))),
      // 同一个人的两份进度，不是两个号：拱猪号相同，或者两本账里有同一笔（时刻精确到毫秒，只会是从同一份打下来的）
      kin: () => (!!local[GID] && local[GID] === sv.data[GID]) || sameRoot(local, sv.data),
      // 两边都没登录、各有进度，本机这份是另一个游客的
      twoGuests: () => !acct && !f.kin && !f.empty && !f.blank && /^d:/.test(m.owner || '') && !f.same,
      keepable: () => (acct ? !f.same && !f.kin : f.twoGuests),   // 是另一个号：换之前把本机这个游客整个留下，放进「切换账号」
      equal: () => hashOf(sv.data) === h || (!f.same && !acct && progKey(sv.data) === progKey(local) && book(sv.data) === book(local)),
      twin: () => progKey(local) === progKey(sv.data) && ((f.kin && book(local) === book(sv.data)) || (trivial(local) && trivial(sv.data))),
      // 是同一个人的两份：同一个账号 / 同一个游客号；存档被清空后又打的（没登录，设备号还是他）；微信和浏览器本来是同一个游客，一边先登录了
      mine: () => f.same || (!acct && f.whose === 'none') || f.kin,
      both: () => f.mine && !c.apart && !!bothOf(local, sv.data, m.lk, 1),
    }, f = {};
    Object.keys(F).forEach((k) => Object.defineProperty(f, k, { configurable: true, enumerable: true, get() { const v = F[k](); Object.defineProperty(f, k, { value: v }); return v; } }));
    return f;
  }

  /* 从上往下，第一条对得上的算数。home：要换存档、会刷新页面，人在打牌就等回主页面；seen：到这一步算是跟服务器对过了 */
  const RULES = [
    // ── 先办的：不看谁多谁少 ──
    { id: '刚退出账号', do: 'startOver', when: (f, c) => c.m.reset },
    { id: '站长找回的老存档', do: 'takeGranted', home: 1, when: (f) => f.granted },
    { id: '找回过的，再确认一声', do: 'ackTakes', when: (f, c) => c.takes.length > 0 && !c.acked },
    // ── 本机这份是另一个账号的 ──
    { id: '没登录，在百变小咪点了这个游客', do: 'toPicked', home: 1, when: (f, c) => !c.acct && f.whose === 'acct' && !f.empty && f.picked && f.there && !f.blank },
    { id: '没登录，本机是账号的：登录掉了，原样留着', do: 'lapse', when: (f, c) => !c.acct && f.whose === 'acct' && !f.empty },
    { id: '换了账号：先把上一个账号没存上的留好', do: 'stash', home: 1, when: (f, c) => c.acct && f.whose === 'acct' && !c.stashed },
    { id: '换了账号：他上次没存上的还在本机', do: 'toHeld', when: (f, c) => c.stashed && c.hd },
    { id: '换了账号：用服务器那份', do: 'toAcct', when: (f, c) => c.stashed && f.there },
    { id: '换了账号：服务器上没有，看看百变小咪那边', do: 'toFirst', when: (f, c) => c.stashed },
    { id: '登回来了，先换回没存上的那份', do: 'toHeld', home: 1, when: (f, c) => c.hd && !f.same },
    { id: '没存上的那份已经换上了', do: 'dropHeld', when: (f, c) => c.hd && covers(c.local, c.hd.data) },
    { id: '没存上的那份还有本机没有的', do: 'joinHeld', home: 1, when: (f, c) => c.hd },
    // ── 登录之前是个游客：他的进度都到齐了吗 ──
    { id: '登录的这个游客，服务器上可能还有：先拿来看看', do: 'askGuest', when: (f, c) => c.behind === undefined && f.unseen },
    { id: '还有，本机这份也是他的：合成一份', do: 'joinGuest', home: 1, when: (f) => f.missing && f.his && !f.empty },
    { id: '还有，本机这份不是他的：先摆上他的', do: 'toBehind', home: 1, when: (f) => f.missing },
    // ── 本机的毛病先补好 ──
    { id: '本机少了一块', do: 'mend', when: () => holes.length > 0 },
    { id: '刚登录，把名字对齐', do: 'name', when: (f, c) => c.loginNick && !c.named },
    // ── 不用换存档，存上去就行 ──
    { id: '服务器上还没有', do: 'upload', when: (f) => !f.there },
    { id: '以前并进过这个账号，之后没打过', do: 'useAcct1', when: (f, c) => c.acct && !f.same && f.into },
    { id: '账号那份没什么可留的，本机打过：并进去', do: 'intoAcct', when: (f, c) => c.acct && !f.same && !f.g0 && slim(c.sv.data) },
    { id: '服务器上只是空号', do: 'pushOver', when: (f, c) => (!c.acct || f.same) && !f.empty && f.blank },
    { id: '版本对得上', do: 'even', seen: 1, when: (f, c) => f.same && c.m.rev === c.sv.rev && !(c.m.hash && f.empty && !f.blank) },
    { id: '服务器退回了旧备份，本机的都包着它', do: 'pushOver', seen: 1, when: (f, c) => f.lag && covers(c.local, c.sv.data) },
    { id: '别的设备只是打开过，真打了的是本机', do: 'pushMixed', seen: 1, when: (f, c) => f.same && !f.idle && f.dirty && !f.empty && c.m.pk && c.m.pk === progKey(c.sv.data) },
    // ── 服务器上的比本机知道的新：要换存档 ──
    { id: '账号那份就是接着本机这份打的', do: 'grown', home: 1, seen: 1, when: (f, c) => c.acct && !f.same && f.kin && !f.empty && covers(c.sv.data, c.local) },
    { id: '是别的号：先把本机这个游客留好', do: 'keepFirst', home: 1, seen: 1, when: (f, c) => c.kept === undefined && f.keepable },
    { id: '本机只领过签到、桌面礼', do: 'useAcct', home: 1, seen: 1, when: (f, c) => HAND && c.acct && f.dirty && !f.idle && !f.empty && !f.same && f.g0 },
    { id: '老玩家存档被清空，又打了几局', do: 'backOld', home: 1, seen: 1, when: (f, c) => !c.acct && !f.same && !f.empty && f.g0 && !(summary(c.local).vip > vnow()) && summary(c.sv.data).g > 0 },
    { id: '游客号留好了，换过去', do: 'switched', home: 1, seen: 1, when: (f, c) => c.kept },
    { id: '本机没打过', do: 'newer', home: 1, seen: 1, when: (f) => !f.lag && (!f.dirty || f.idle || f.empty) },
    { id: '两份一样', do: 'same', home: 1, seen: 1, when: (f) => f.equal },
    { id: '同一份，只是记录丢了 / 都没打过', do: 'useSv', home: 1, seen: 1, when: (f, c) => c.acct && f.twin },
    { id: '同一个人两边都打过：合成一份', do: 'merge', home: 1, seen: 1, when: (f) => f.both },
    { id: '分不清，请他选', do: 'ask', home: 1, seen: 1, when: () => true },
  ];

  // 游客：服务器那份拉回来以后弹什么。早就并进账号、之后没再打过的旧进度 → 请他登录接着玩
  const gotBack = (c) => { if (c.moved && idleSince(c.sv.data, c.moved.pk)) { ssSet(MVASK); return null; } return { k: 'restored', c: c.sv.sum && c.sv.sum.c }; };
  const backCard = (c) => (c.acct ? { k: 'restored', c: c.sv.sum && c.sv.sum.c, acct: true } : gotBack(c));
  const withRounds = (c, f, to) => { const rd = f.same && f.dirty && roundsOn(to, c.local); return rd ? Object.assign({}, to, { [STATS]: rd }) : to; };   // 换成服务器那份之前，带上本机没存上去的几局
  const mvOf = (g) => { if (g.moved) ls.set(MV, g.moved.pk || '-'); else ls.del(MV); };
  const done = (c) => grants(c.grants);
  const lineOf = (m, local) => { const pf = J(local['gz.profile.v1'], {}); putList(upsert(swList(), { o: m.owner, gid: local[GID] || '', nick: local[NICK] || pf.nick || '', av: pf.avatar || '' })); };
  const DO = {
    // 刚退出账号：这台设备从一个新游客开始，盖掉服务器上这台设备登录前的旧游客备份（那份已经并进账号了）
    async startOver(c) {
      setMeta({ owner: c.o, rev: c.sv ? c.sv.rev : 0, hash: '', reset: 1 });
      holdDel(c.o);
      await push({ reset: true });
      return done(c);
    },
    // 站长「报号找回」把老存档搬到了这个号上（grant 带 take）：直接换上，不问
    // 2026-12-21 模拟查出：确认请求被刷新打断没送到 → 下次打开又换一遍、又刷新，一直转。换过的记在本机，只换一次；确认照发（keepalive，刷新也送得出去）
    async takeGranted(c) {
      await wait(c, keepCopy(c.local));
      DO.ackTakes(c);
      ls.set('gzacct.granted', JSON.stringify([...new Set(J(ls.get('gzacct.granted'), []).concat(c.takes.map((g) => g.id)))].slice(-50)));
      return apply(c.sv.data, { k: 'restored', c: c.sv.sum && c.sv.sum.c, acct: c.acct }, metaOf(c.o, c.sv), { drop: 1 });
    },
    ackTakes(c) { c.acked = true; c.takes.forEach((g) => api('ack', { id: g.id }, true).catch(() => {})); return AGAIN; },
    // 不是登录掉了，是他在百变小咪的「切换账号」里点了这个游客：「拱猪」也跟着换成他，账号那份收好（2026-12-27 刁钻测试第三十三轮）
    toPicked(c) {
      const { m, local } = c;
      if (!saved(m, local) && !leave(m, local)) { tellFull(); return; }
      lineOf(m, local);
      apply(c.sv.data, null, metaOf(c.o, c.sv));
      if (frozen) ssSet('gzacct.swok');
    },
    /* 2026-12-18 用户（女朋友登录变游客）：本机是账号的进度、却没登录（登录过期 / 被自动退出，不是点了「退出账号」）→
     * 不拿这份去跟游客备份比、更不换成游客那份，原样留着；登回来就接上。
     * 2026-12-25 用户：进度就在这台设备上，别弹「登录接着玩」→ 直接玩，菜单头像下面放一颗「重新登录」（lapsed） */
    lapse() { shadow(); },
    /* 2026-12-22 模拟查出：共用一台手机，A 的登录过期后 B 在这里登录，A 的进度被并进 B 的账号 →
     * 本机是另一个账号的进度：换成 B 自己的（没有就从新号开始）；A 没存上的那几盘留在本机，A 登回来再接上。
     * 正打着牌（在百变小咪那一页换的登录，切回来）：等回主页面再换，别打断 */
    stash(c, f) {
      const { m, local } = c;
      if (!f.empty && c.h !== m.hash && !leave(m, local) && !saved(m, local)) { tellFull(); return; }   // 留不下：先不换，不能把 A 的几盘丢了（只动过设置、没打过的不算）
      lineOf(m, local);
      setMig('0');
      c.stashed = true;
      return AGAIN;
    },
    // 他上次没存上的几盘还留在本机：换那份，刷新后照平常对账（服务器没变就补上去，变了就合）。原来换的是服务器那份，留着的下一步就被当成「已经换上了」删掉
    toHeld(c) {
      if (!c.stashed) setMig('0');
      apply(c.hd.data, null, { owner: c.o, rev: c.hd.rev, hash: c.hd.hash, pk: c.hd.pk, sent: c.hd.sent });
      if (c.stashed) told(c, 'gzacct.swok');
    },
    toAcct(c, f) { apply(c.sv.data, null, metaOf(c.o, c.sv)); told(c, f.blank ? WHOSE : 'gzacct.swok'); },
    /* 从微信换过来的老张在百变小咪登录了这个账号，没开「拱猪」就换到别的账号，再换回来：老张那 12 盘还没人搬，账号成了 0 盘 →
     * 先摆上老张那份，刷新后照平常登录并进来（2026-12-27 刁钻测试第三十八轮）；都没有就从新号开始 */
    async toFirst(c) {
      for (const d of intoOf(c.o).reverse().slice(0, 3)) {
        const g = await wait(c, guestSave(d));
        if (g === undefined) { syncLater(); return; }
        if (g && !fresh(g.data) && !(g.moved && idleSince(g.data, g.moved.pk))) return apply(g.data, null, metaOf(g.o, g), { pre: () => { ls.del(MIG); mvOf(g); } });
      }
      const nn = (user() || {}).nick || '';
      apply(Object.assign({ [ACCT]: JSON.stringify({ entry: 'acct' }) }, nn ? { [NICK]: nn } : {}), null, { owner: c.o, rev: 0, hash: '' }); told(c, WHOSE);
    },
    // 都在本机了才删。原来只看「本机这份记的是他」就当成已经换上，另有来路的就跟着没了（2026-12-30 摆局面查出）
    dropHeld(c) { holdDel(c.o); c.hd = null; return AGAIN; },
    joinHeld(c) {
      const two = bothOf(c.local, c.hd.data, c.m.lk, 1);
      c.hd = null;
      return two ? apply(two, null, c.m, { pre: () => holdDel(c.o) }) : AGAIN;   // 合不到一起（两边都折叠过老战绩）：留着，不删
    },
    /* 在百变小咪那边从微信换过来（设备号成了那边的游客）、接着登录了，再打开「拱猪」：登录的是微信那个游客，本机这份却是空的、或是浏览器里另一个游客的。
     * 原来拿本机这份并进账号，微信里的 12 盘谁也看不到了 → 先换成登录的那个游客自己的，刷新后照平常登录办；本机原来那个存好、放进清单（2026-12-27 刁钻测试第三十三轮） */
    async askGuest(c, f) {
      let g = await wait(c, c.early || guestSave());
      if (g === undefined && f.unseen === 'ask') g = null;
      if (g === undefined) { syncLater(); return; }   // 没连上：别急着拿本机这份去建账号的存档，过会儿再来
      ls.del(CAME); crowd = '';
      const hd = holdGet('d:' + ls.get('gs.did.anon.v1'));   // 他还有一份没存上的留在这台设备上：一起算
      c.behind = hd ? Object.assign({ o: hd.owner, rev: 0 }, g, { dirty: { hash: '', pk: '' }, data: (g && !covers(hd.data, g.data) && bothOf(hd.data, g.data, hd.lk, 1)) || hd.data }) : g || null;
      return AGAIN;
    },
    joinGuest(c) {
      const g = c.behind, two = bothOf(c.local, g.data, c.m.lk, 1);
      if (two) return apply(two, null, metaOf(g.o, g, g.dirty), { pre: () => { mvOf(g); holdDel(g.o); } });
      c.behind = null; c.alone = true;   // 合不到一起（两边都折叠过老战绩）：账号里只并本机这份，他在服务器上那份不动
      return AGAIN;
    },
    async toBehind(c, f) {
      const g = c.behind, m = c.m, kept = f.empty ? null : m.owner && await wait(c, keepGuest(m, m.owner.slice(2)));
      if (kept === undefined) { syncLater(); return; }
      if (f.empty || kept) return apply(g.data, null, metaOf(g.o, g, g.dirty), { pre: () => { if (kept) kept(); mvOf(g); holdDel(g.o); } });
      c.behind = null;   // 本机这个留不下：不换
      return AGAIN;
    },
    mend(c, f) {
      const { sv, local } = c, back = f.same && f.there ? holes.filter((k) => J(sv.data[k], null)) : [];
      holes = [];
      if (!back.length) return AGAIN;
      const d = Object.assign({}, local);
      back.forEach((k) => { d[k] = sv.data[k]; });
      // 别的设备又存过、本机别的几块里还有没存上的：先只补缺的那块，刷新后照平常两份合。原来整份换成服务器的，本机没存上的几盘就没了（2026-12-30 摆局面查出）
      if (c.m.rev !== sv.rev && !covers(sv.data, d)) return apply(d, null, c.m);
      return apply(c.m.rev === sv.rev ? d : sv.data, null, metaOf(c.o, sv));
    },
    name(c) {
      if (!c.local[NICK]) { c.local[NICK] = c.loginNick; ls.set(NICK, c.loginNick); }
      ls.set('gs.nick.v1', ls.get(NICK) || c.loginNick);   // 登录那一下全站昵称被换成账号昵称：拱猪里还用原来的
      c.named = true;
      return AGAIN;
    },
    // 服务器上还没有：本机这份传上去（首次登录 = 游客进度并进账号）
    async upload(c, f) {
      const { m, local } = c;
      setMeta({ owner: c.o, rev: c.sv ? c.sv.rev : 0, hash: '' });
      if (c.acct && !f.same && !f.empty) mergeFrom(m, progKey(local));
      else if (c.acct && !f.same && /^d:/.test(m.owner || '')) owe(m.owner.slice(2));
      if (c.acct) { giveGift(); if (!f.empty || pendReset) ls.set(MIG, c.alone ? '0' : '1'); }   // 游客进度整份搬进新账号（「绑定」）：之后退出账号就从新游客开始
      await push();
      return done(c);
    },
    useAcct1(c) { ls.del(MV); return takeAcct(c.local, c.sv, c.o, null, '1'); },   // 桌面礼带过去，别的用账号的
    /* 2026-12-21 第二轮模拟查出：有真进度的游客登录一个「在别处注册了、一盘没打」的账号（账号那份只有新手礼 / 登录礼），
     * 原来会弹「留哪一份」、一不小心选错就丢了本机的进度。这种账号那份没什么可留的 → 直接把本机进度并进账号，不问；
     * 账号原来那份服务器留快照。登录礼按本机这份算（没领过就领）。2026-12-22：账号里有补偿 / 兑换码 / 勋章的照旧问；账号自己的拱猪号留着 */
    async intoAcct(c) {
      const d = c.sv.data;
      setMeta({ owner: c.o, rev: c.sv.rev, hash: '' });
      mergeFrom(c.m, progKey(c.local));
      const ch = [keepAcct, keepPw, keepCodes, keepOwn].map((fn) => fn(d)).some(Boolean); giveGift(); ls.set(MIG, c.alone ? '0' : '1');
      keepCopy(d);   // 账号原来那份留快照
      await push();
      if (ch && atHome() && !frozen) giftReload = true;   // 名字 / 会员换了：刷新一下，各处才显示对
      return done(c);
    },
    /* 存本机的。用在两处：服务器上只是空号；服务器退回了旧备份（原来照样当成「更新的一份」换上，
     * 存得好好的 14 盘一打开悄悄变回昨天的 12 盘，2026-12-26 刁钻测试第十二轮；它还有本机没有的：不走这条，不悄悄换） */
    async pushOver(c) {
      setMeta({ owner: c.o, rev: c.sv.rev, hash: '' });
      await push();
      return done(c);
    },
    // 2026-12-21 模拟查出：版本号对得上、本机却成了空号（被清 / 写坏），服务器那份有进度 → 不能拿空号去推（服务器会拒、来回转），不走这条，拉回服务器那份
    async even(c, f) {
      if (f.dirty) await push(); else memoWrite(c.local);
      return done(c);
    },
    // 别的设备只是打开过（自动的小改动，猪币 / 盘数 / 账本没动），真打了牌的是本机 → 存本机的，不问（2026-12-22 随机模拟查出）；那边改过的名字、外观、几局带过来
    async pushMixed(c) {
      const { sv, local, m } = c, mix = looksOn(local, sv.data, m.lk);
      if (mix && fits(600)) {
        Object.keys(mix).forEach((k) => { if (mix[k] != null && mix[k] !== local[k]) ls.set(k, mix[k]); });
        if (mix[NICK]) ls.set('gs.nick.v1', mix[NICK]);
        if (atHome()) giftReload = true; else onHome(() => { if (calm() && !frozen) reload(); });   // 刷新一下，各处才显示对
      }
      const rd = roundsOn(local, sv.data);
      if (rd && fits(600 + rd.length - (local[STATS] || '').length)) ls.set(STATS, rd);
      setMeta({ owner: c.o, rev: sv.rev, hash: m.hash, pk: m.pk, lk: lookOf(sv.data) });
      await push();
      return done(c);
    },
    // 在这台注册好、进度没搬完就断了，换手机接着打过：没什么可选的，用账号的（2026-12-27 刁钻测试第三十轮）
    async grown(c) {
      mergeFrom(c.m, progKey(c.local)); setMig('0');
      await wait(c, keepCopy(c.local));
      return apply(c.sv.data, null, metaOf(c.o, c.sv));
    },
    /* 2026-12-22 用户：游客 002 登录了账号 001，还要能切回 002 → 不问「留哪一份」：换成账号那份，游客号整个留着、放进「切换账号」清单。
     * 走到这里的都是账号里已经有进度的（空账号上面已经把游客进度并进去了）；游客那份没存上（断网）就照旧问。
     * 拱猪号相同（微信和浏览器本来是同一个游客、一边先登录了；登录过期又被清过存档）、两本账里有同一笔的：是同一个人的两份进度，不是两个号 → 绝不拆成两个号，合成一份（2026-12-30 用户：同一个人不该再问留哪一份）。
     * 两边都没登录、各有进度（浏览器里自己玩过几盘，再从微信换过来、点了「接着玩」；或者在百变小咪那边换了人）：设备号已经是那边的了，本机这份是另一个游客的。
     * 原来又问一遍「留哪一份」；盘数和余额碰巧一样时不问，直接拿本机这份盖掉那边的，微信里的进度也跟着没了（2026-12-27 刁钻测试第三十二轮）→ 照样办 */
    async keepFirst(c) {
      const k = await wait(c, keepGuest(c.m, (c.m.owner || '').slice(2)));
      if (k === undefined) { syncLater(); return; }   // 没连上：过会儿再来，别拿这个去问他留哪一份
      c.kept = k;
      return AGAIN;
    },
    useAcct(c) { return takeAcct(c.local, c.sv, c.o, c.kept); },
    // 没登录的老玩家存档被清空、没重开页面就又打了几局（一盘没打完）：直接接回原来那份，不问——选错一下老进度就没了（2026-12-26 刁钻测试）
    async backOld(c) {
      await wait(c, keepCopy(c.local));
      return apply(c.sv.data, gotBack(c), metaOf(c.o, c.sv), { drop: 1 });
    },
    // 游客号有进度 = 换了个号，弹「已切换账号」（两个号的余额放一起翻没意义）；游客号是空的 = 老玩家在新设备登录，照旧弹「进度回来了」
    switched(c, f) {
      const sw = !f.empty; if (c.acct) setMig('0');
      return apply(c.acct ? netSince(c.sv.data, c.local, c.o) : c.sv.data, sw || f.blank ? null : { k: 'restored', c: c.sv.sum && c.sv.sum.c, acct: true }, metaOf(c.o, c.sv), { pre: () => { c.kept(); if (sw) ssSet('gzacct.swok'); } });
    },
    newer(c, f) {
      if (outing && f.same && !f.dirty) return;   // 正要退出账号，这台没有没存的：不用换上别的设备那份。换了页面会刷新，退出就断在半路、人还登着（第十四轮）
      if (c.acct) setMig('0');
      // 2026-12-18 模拟查出：拉回来的也是一份空号（比如退出账号后回到这台设备原来的空游客）就别弹「进度回来了 10,000」
      // 两台设备之间平常的接续（本机没坏）就静静换上，不弹卡；只有本机真是空的、拉回来的才弹「进度回来了」
      const to = (f.same && f.dirty && !f.empty && looksOn(c.sv.data, c.local, c.m.lk)) || c.sv.data;
      return apply(withRounds(c, f, to), !f.empty || f.blank ? null : backCard(c), metaOf(c.o, c.sv, { lk: lookOf(c.sv.data) }));
    },
    same(c) { setMeta({ owner: c.o, rev: c.sv.rev, hash: hashOf(c.sv.data), pk: progKey(c.local), lk: lookOf(c.sv.data) }); return done(c); },
    // 刚注册的号同时在两台设备上打开、都一盘没打、数目也一样（只有新手礼 / 登录礼）：没什么可选的，用服务器那份（2026-12-22 随机换号模拟查出）
    // 同一个拱猪号、流水和战绩一笔不差（同步记录丢了）：本来就是同一份，也不问。只比总数不行：两台手机各打一盘、碰巧都赢 500，数目一样却是两盘（2026-12-26）
    useSv(c, f) { return apply(withRounds(c, f, c.sv.data), null, metaOf(c.o, c.sv)); },
    // 两边打的都留下，合好了静静换上
    async merge(c, f) {
      await wait(c, keepCopy(c.local));
      if (busyNow(c)) return;
      const two = bothOf(snapshot(), c.sv.data, c.m.lk, 1);   // 留快照这一会儿本机可能又动过：照现在的合
      if (two && c.acct && !f.same) { mergeFrom(c.m, progKey(c.local)); ls.set(MIG, '1'); }   // 游客这份也进了账号
      if (two) return apply(two, null, metaOf(c.o, c.sv, { lk: lookOf(c.sv.data) }));   // 跟服务器不一样，刷新后自动存上去
      c.apart = true;
      return AGAIN;
    },
    ask(c) { chooseDialog(c.local, c.sv, c.o, c.m); },
  };
  /* 不是在这一页登的 = 在百变小咪那边换了登录（两个游戏共用），打开拱猪跟着换。原来悄悄就换了；新账号还没玩过拱猪的，老玩家看到的是 12,000 的新号，还弹「已成功绑定邮箱」，以为自己的号没了。
   * 有进度的：露一下「已切换账号」；没玩过的：直接打开「切换账号」，原来的号就在里面，点一下输密码就回去（2026-12-26 刁钻测试） */
  const told = (c, k) => { if (c.loginNick === undefined && frozen) ssSet(k); };
  // 账号兑过、本机没兑过的码：猪币和「兑换过」的记号一起带过来（会员由 keepAcct 带）
  function keepCodes(d) {
    const a = J(d['gz.mepv.v1'], {}), me = J(ls.get('gz.mepv.v1'), null), codes = Array.isArray(a.codes) ? a.codes : [];
    if (!me || typeof me.coins !== 'number' || !codes.length || !fits(600 + codes.length * 200)) return false;
    me.codes = Array.isArray(me.codes) ? me.codes : [];
    const add = codes.filter((h) => !me.codes.includes(h));
    add.forEach((h) => {
      const c = (a.ct || {})[h];
      me.codes.push(h);
      if (c) me.ct = Object.assign({}, me.ct, { [h]: c });
      if (c && c.n > 0) { me.coins += c.n; (me.led = Array.isArray(me.led) ? me.led : []).push({ t: Date.now(), why: '兑换码 ' + c.c, n: c.n }); }
    });
    if (add.length) ls.set('gz.mepv.v1', JSON.stringify(me));
    return !!add.length;
  }
  // 账号买下的外观、互动也带过来；退过钱的（rfd）一起带，不然会再退一次
  function keepOwn(d) {
    const sh = J(ls.get('gz.shop.v1'), {});
    if (!addOwn(sh, J(d['gz.shop.v1'], {}))) return false;
    ls.set('gz.shop.v1', JSON.stringify(sh));
    return true;
  }
  function addOwn(sh, a) {   // 把 a 有的外观、互动并进 sh；多了东西 → true
    const was = JSON.stringify([sh.own, sh.rfd]);
    sh.own = Object.assign({}, sh.own);
    Object.keys(a.own || {}).forEach((k) => { if (Array.isArray(a.own[k])) sh.own[k] = [...new Set((sh.own[k] || []).concat(a.own[k]))]; });
    if (a.rfd) sh.rfd = Object.assign({}, a.rfd, sh.rfd);
    return JSON.stringify([sh.own, sh.rfd]) !== was;
  }
  // 账号设密码时送的 2,000 也带过来：密码只设一次，不带就再也领不到了
  function keepPw(d) {
    const PW = 'gz.acct.v1.pw', q = (J(d['gz.mepv.v1'], {}).led || []).find((x) => x && x.why === '设置密码'), me = J(ls.get('gz.mepv.v1'), null);
    if (!d[PW] || !q || !(q.n > 0) || ls.get(PW) || !me || typeof me.coins !== 'number' || !root.GZSave) return false;
    me.coins += q.n; (me.led = Array.isArray(me.led) ? me.led : []).push({ t: Date.now(), why: q.why, n: q.n });
    return root.GZSave.tx(['gz.mepv.v1', PW], (put) => { put('gz.mepv.v1', JSON.stringify(me)); put(PW, d[PW]); }, ls);
  }
  // 账号的拱猪号跟着账号：拿本机进度换掉账号那份时，号不变
  function keepGid(d) { if (/^[1-9]\d{6}$/.test(d[GID] || '')) ls.set(GID, d[GID]); }
  /* 2026-12-22 核对真实玩家查出：选了本机那份，账号原来起的名字、没过期的会员被游客名和「没有会员」换掉 → 这两样也跟着账号：
   * 本机还是游客名 / 游客头像才换回账号的；会员取较晚的到期日。同一账号两台设备（same）且会员是另一台花猪币买的不带，免得猪币和会员都拿。返回 true = 改了，要刷新 */
  function keepAcct(d, same) {
    keepGid(d);
    let ch = false;
    const G = /^游客\d{6}$/, a = J(d['gz.profile.v1'], {}), pf = J(ls.get('gz.profile.v1'), {}), an = d[NICK] || a.nick || '', ln = ls.get(NICK) || pf.nick || '';
    if (an && !G.test(an) && (!ln || G.test(ln))) {
      pf.nick = an; if (a.avatar && (!pf.avatar || pf.avatar === 'guest')) pf.avatar = a.avatar;
      ls.set('gz.profile.v1', JSON.stringify(pf)); ls.set(NICK, an); ls.set('gs.nick.v1', an); ch = true;
    }
    const mj = J(ls.get('gz.mepv.v1'), null);   // 账号兑过特供码：码也跟着账号，不然会员是永久的、猪币和外观却没了
    if (root.GZAll && root.GZAll.carry(J(d['gz.mepv.v1'], null), mj)) { ls.set('gz.mepv.v1', JSON.stringify(mj)); ch = true; }
    const v = J(d['gz.shop.v1'], {}), sh = J(ls.get('gz.shop.v1'), {});
    if (v.vip > vnow() && v.vip > (sh.vip || 0) && !(same && (v.vpay || 0) > (sh.vpay || 0))) {
      if (!(sh.vip > vnow())) ['vsince', 'vlast', 'vacc'].forEach((k) => { if (v[k] != null) sh[k] = v[k]; });
      sh.vip = v.vip; ls.set('gz.shop.v1', JSON.stringify(sh)); ch = true;
    }
    return ch;
  }

  /* ?gzhand=b：这台设备的游客一盘没打（只领过签到 / 桌面礼之类）→ 不问留哪份，直接用账号那份；
   * 桌面礼是这台设备挣的、账号又没领过 → 带进账号，刷新后弹猪币卡 */
  function takeAcct(local, sv, o, pre, mig) {
    const data = Object.assign({}, sv.data);
    const la = J(local[ACCT], {}), sa = J(data[ACCT], {}), me = J(data['gz.mepv.v1'], null);
    let f = { k: 'restored', c: sv.sum && sv.sum.c, acct: true };
    if (la.home && !sa.home && me && typeof me.coins === 'number') {
      me.coins += HOME_GIFT; (me.led = Array.isArray(me.led) ? me.led : []).push({ t: Date.now(), why: '放到桌面', n: HOME_GIFT });
      sa.home = la.home; data['gz.mepv.v1'] = JSON.stringify(me); data[ACCT] = JSON.stringify(sa);
      f = { k: 'home', n: HOME_GIFT };
    }
    setMig(mig || '0');
    apply(data, f, Object.assign({ owner: o, rev: sv.rev, hash: hashOf(sv.data) }, f.k === 'home' ? {} : { pk: progKey(sv.data) }), { pre, drop: 1 });   // 带了桌面礼：本机跟服务器不一样，打开后会自动存上去
  }

  // ── 首次登录礼：记在存档里（gz.acct.v1.gift），跟着账号走，换号不能重复领 ──
  function giveGift() {
    const a = J(ls.get(ACCT), {});
    if (a.gift) return;
    const u = user(); if (u && !u.email) return;   // 2026-12-22：只设了拱猪号 + 密码的账号没绑邮箱，登录礼（= 绑定邮箱那条）等它绑上邮箱再发（gongzhu-id-pv.js）
    const me = J(ls.get('gz.mepv.v1'), null);
    if (!me || typeof me.coins !== 'number' || !root.GZSave) return;
    me.coins += GIFT;
    (me.led = Array.isArray(me.led) ? me.led : []).push({ t: Date.now(), why: '登录礼', n: GIFT });
    a.gift = Date.now();
    if (!root.GZSave.tx([ACCT, 'gz.mepv.v1'], (put) => { put(ACCT, JSON.stringify(a)); put('gz.mepv.v1', JSON.stringify(me)); }, ls)) return;   // 手机快存满，没写全：这次不发，gongzhu-id-pv.js 的 mailPay 下次打开再补
    if (whose) return;   // 不弹「已成功绑定邮箱」：绑的不是他原来那个号，看了会以为老号绑上了、猪币却没了
    if (HAND) { giftNow = true; return; }   // 存档没换，不用刷新：push 完直接弹猪币卡
    putFlash({ k: 'gift', n: GIFT });
    giftReload = true;
  }
  let giftReload = false, giftNow = false;

  // ── 站长补偿：写进账本 / 会员，确认到账，刷新后弹卡 ──
  async function grants(list) {
    setTimeout(() => ensureGid().then(() => { note(); }), 1500);   // 有了拱猪号再记进清单：刚登录、还没重开过页面的也认得
    if (giftReload) {   // 要刷新的：登录礼那张卡留到刷新后再弹
      giftReload = false;
      if (giftNow) { giftNow = false; putFlash({ k: 'gift', n: GIFT }); }
      setTimeout(() => reload(), 300);
    }
    if (giftNow && FL) { giftNow = false; putFlash({ k: 'gift', n: GIFT }); if (!(Array.isArray(list) && list.length && calm())) setTimeout(flash, 350); }   // 紧接着有补偿要刷新：礼这张刷新后先出，补偿跟在后面
    if (giftNow) { giftNow = false; setTimeout(() => { putFlash({ k: 'gift', n: GIFT }); flash(); }, 350); }
    if (!Array.isArray(list) || !list.length) return;
    if (!calm()) { waitHome = true; return; }   // 到账要刷新页面：别打断正在打的牌
    const me = J(ls.get('gz.mepv.v1'), null);
    if (!me || typeof me.coins !== 'number') return;
    const sh = J(ls.get('gz.shop.v1'), {}), ac = J(ls.get(ACCT), {});
    const done = [...new Set(J(ls.get('gzacct.granted'), []).concat(Array.isArray(ac.gr) ? ac.gr : []))];   // 领过的也记进存档（ac.gr）：同一个账号另一台设备不会再领一遍
    if (!root.GZSave) return;
    let n = 0, vip = 0, nick = '';
    for (const g of list) {
      if (done.includes(g.id)) { api('ack', { id: g.id }).catch(() => {}); continue; }
      if (g.n > 0) { me.coins += g.n; (me.led = me.led || []).push({ t: Date.now(), why: '补偿 · ' + String(g.why || '').slice(0, 12), n: g.n }); n += g.n; }
      if (g.vip > 0) { sh.vip = Math.max(vnow(), sh.vip || 0) + g.vip * 864e5; vip += g.vip; }
      if (typeof g.nick === 'string' && g.nick.trim()) nick = g.nick.trim();   // 2026-12-18：站长把被顶掉的名字改回来
      done.push(g.id); ac.gr = (Array.isArray(ac.gr) ? ac.gr : []).concat(g.id).slice(-20);
    }
    if (!n && !vip && !nick) return;
    // 手机存满了，写不全：一样都先不领、也不跟服务器说领过了，腾出空间后下次打开再到账
    if (!root.GZSave.tx([ACCT, 'gz.profile.v1', NICK, 'gs.nick.v1', 'gz.mepv.v1', 'gz.shop.v1', 'gzacct.granted'], (put) => {
      put(ACCT, JSON.stringify(ac)); put('gzacct.granted', JSON.stringify(done.slice(-50)));
      if (nick) { const pf = J(ls.get('gz.profile.v1'), {}); pf.nick = nick; put('gz.profile.v1', JSON.stringify(pf)); put(NICK, nick); put('gs.nick.v1', nick); }
      if (n || vip) put('gz.mepv.v1', JSON.stringify(me));
      if (vip) put('gz.shop.v1', JSON.stringify(sh));
    }, ls)) { tellFull(); return; }
    if (!n && !vip) {   // 只改名：不弹猪币卡，存上去、刷新一下就好
      await push();
      list.forEach((g) => api('ack', { id: g.id }, true).catch(() => {}));   // keepalive：紧接着要刷新，别让确认被打断（打断了另一台设备会再发一遍）
      frozen = true; reload();
      return;
    }
    await push();
    list.forEach((g) => api('ack', { id: g.id }, true).catch(() => {}));   // keepalive：紧接着要刷新，别让确认被打断（打断了另一台设备会再发一遍）
    putFlash({ k: 'grant', n, vip, why: list[0].why });
    frozen = true; reload();
  }

  // ── 界面 ──
  const I = {
    cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10.2a4.3 4.3 0 0 0 .6-8.56A6 6 0 0 0 6.3 9.1 4.7 4.7 0 0 0 7 18.5Z"/><path d="M9.3 13.6l2 2 3.6-3.8"/></svg>',
    cloudOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10.2a4.3 4.3 0 0 0 .6-8.56A6 6 0 0 0 6.3 9.1 4.7 4.7 0 0 0 7 18.5Z"/><path d="M12 10.6v3.4M12 16.3v.1"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.6"/><rect x="8" y="6" width="3.2" height="3.2" rx=".8"/><rect x="12.8" y="6" width="3.2" height="3.2" rx=".8"/><rect x="8" y="10.8" width="3.2" height="3.2" rx=".8"/><path d="M14.4 11v4.4M12.2 13.2h4.4"/></svg>',
    chev: '<svg viewBox="0 0 24 24" class="gzac-chev" aria-hidden="true"><path d="M9 5.5l6.5 6.5L9 18.5"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9.5H6.5v10h11v-10H16"/><path d="M12 3.5v11M8.6 6.8 12 3.4l3.4 3.4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8v8M8 12h8"/></svg>',
    dots: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/></svg>',
    compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/></svg>',
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18" r="1.6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="3" width="11" height="18" rx="2.2"/><path d="M10.5 18h3"/></svg>',
    coin: '<svg viewBox="0 0 32 32" class="gzac-coin" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/><circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></svg>',
  };
  // 一只抱着云朵存档的小猪（弹窗头图）
  const ART = '<svg viewBox="0 0 120 84" class="gzac-art" aria-hidden="true">' +
    '<path d="M30 52h56a14 14 0 0 0 1.8-27.9A21 21 0 0 0 47.6 20 16 16 0 0 0 30 52Z" fill="#fbf6ec" stroke="#1d1b18" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M48 36l7 7 13-14" fill="none" stroke="#3f7a52" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<g transform="translate(60 66)"><ellipse rx="22" ry="15" fill="#f4b8b0" stroke="#1d1b18" stroke-width="2.4"/>' +
    '<ellipse cx="0" cy="3" rx="9" ry="6.4" fill="#e8958b" stroke="#1d1b18" stroke-width="2"/><ellipse cx="-3.4" cy="3" rx="1.5" ry="2.3" fill="#1d1b18"/><ellipse cx="3.4" cy="3" rx="1.5" ry="2.3" fill="#1d1b18"/>' +
    '<circle cx="-10" cy="-5" r="2" fill="#1d1b18"/><circle cx="10" cy="-5" r="2" fill="#1d1b18"/>' +
    '<path d="M-17-11l-5-8 9 3M17-11l5-8-9 3" fill="#f4b8b0" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round"/></g></svg>';

  /* 登录弹窗的图（2026-12-22 用户：云朵打勾像云同步，不像登录）：头像框里的小猪 + 一把钥匙 */
  const pig2 = () => root.GongzhuPig && root.GongzhuPig.scene;   // 弹窗里的猪重画（gongzhu-pig2.js，?gzpp=0 回旧）
  function loginArt() {
    if (pig2()) return pig2().login();
    const H = root.GZ_PIG;
    if (!H) return ART;
    return '<div class="gzac-key" aria-hidden="true"><svg viewBox="0 0 150 118"><circle cx="70" cy="58" r="52" fill="#f6ead2" stroke="#1d1b18" stroke-width="3.4"/>' +
      '<g transform="translate(20.3 9) scale(.71)">' + H('happy') + '</g>' +
      '<g class="gzac-key-k"><g transform="translate(112 84) rotate(-38)" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M-8-4.5h-31v9h4v7h7v-7h5v5h6v-5h9Z" fill="#e9b949" stroke="#1d1b18" stroke-width="3"/><circle r="15" fill="#e9b949" stroke="#1d1b18" stroke-width="3"/><circle cx="4" r="5" fill="#fffdf7" stroke="#1d1b18" stroke-width="2.6"/><path d="M-8.5-5a10 10 0 0 1 6-5" fill="none" stroke="#fff3c9" stroke-width="2.6"/></g></g></svg></div>';
  }

  /* 断网弹窗的图（2026-12-22 用户：这张也要有图）：游戏里那只发愁猪 + 一格格亮不起来的信号、红叉 */
  function netArt() {
    if (pig2()) return pig2().tip('net');
    const H = root.GZ_PIG;
    if (!H) return '';
    return '<div class="gzac-net" aria-hidden="true"><svg viewBox="0 0 190 122"><g transform="translate(14 0)">' + H('sad') + '</g>' +
      '<g transform="translate(152 40)"><g class="gzac-net-w" fill="none" stroke="#1d1b18" stroke-width="6.5" stroke-linecap="round">' +
      '<path d="M-9-8.5a13 13 0 0 1 18 0"/><path d="M-18-18a26 26 0 0 1 36 0"/><path d="M-27-27.5a39 39 0 0 1 54 0"/></g><circle cy="2" r="4.6" fill="#1d1b18"/>' +
      '<g transform="translate(19 3)"><circle r="11.5" fill="#b4392c" stroke="#fffdf7" stroke-width="3"/><path d="M-4-4 4 4M4-4-4 4" stroke="#fffdf7" stroke-width="3" stroke-linecap="round"/></g></g></svg></div>';
  }

  /* 退出账号弹窗的小猪（2026-12-17 用户：照暂停浮窗那样有动画；第一版自己画的不好看 → 借游戏里暂停那只猪的身子和头）
   * 用户选 a：舍不得——发愁脸、眼角一滴泪往下掉，身子轻轻起伏；点一下醒过来蹦一下 */
  let pigN = 0;
  function byePig() {
    const H = root.GZ_PIG;
    if (!H) return '';
    if (pig2()) return '<button type="button" class="gzac-bye gzac-bye-a" aria-label="小猪">' + pig2().bye() + '</button>';
    const n = 'ac' + (++pigN);
    const leg = (x, sh) => '<g transform="translate(' + x + ' 0)"><path d="M-8 128v20a8 7 0 0 0 16 0v-20Z" fill="' + (sh ? '#e48a9c' : '#ee9cad') + '"/>' +
      '<path d="M-8 144a8 7 0 0 0 16 0v-1h-16Z" fill="#c96a80"/><path d="M0 145v6" stroke="#a9546a" stroke-width="1.3" stroke-linecap="round"/></g>';
    return '<button type="button" class="gzac-bye gzac-bye-a" aria-label="小猪"><svg viewBox="0 56 200 106" aria-hidden="true">' +
      '<defs><radialGradient id="gzacB' + n + '" cx=".55" cy=".3" r=".8"><stop offset="0" stop-color="#fbc6cf"/><stop offset=".65" stop-color="#f2a6b3"/><stop offset="1" stop-color="#e48a9c"/></radialGradient></defs>' +
      '<ellipse cx="112" cy="153" rx="70" ry="6" fill="#1d1b18" opacity=".1"/>' +
      leg(134, 1) + leg(74, 1) + leg(148, 0) + leg(90, 0) +
      '<path d="M166 106c7-1 12-5 11-10c-1-4-6-5-8-2c-2 3 1 6 5 5" fill="none" stroke="#e48a9c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="gz-nap-body"><ellipse cx="112" cy="118" rx="58" ry="31" fill="url(#gzacB' + n + ')"/><ellipse cx="126" cy="100" rx="26" ry="8" fill="#fff" opacity=".28"/></g>' +
      '<g class="gzac-bye-head" transform="translate(14 42) scale(.82)"><g class="gz-nap-shut">' + H('sad') + '</g><g class="gz-nap-open">' + H('awake') + '</g>' +
      ('<path class="gzac-tear" d="M47 70c-3 5-4.5 8-4.5 10a4.5 4.5 0 0 0 9 0c0-2-1.5-5-4.5-10Z" fill="#9fd3f2" stroke="#5b9cc4" stroke-width="1.2"/>') + '</g>' +
      '</svg></button>';
  }

  function mask(html, label, sky, o) {
    const m = document.createElement('div');
    m.className = 'gzmp-mask gzme-low gzac-m';
    m.innerHTML = '<div class="gzmp-rc gzac-rc" role="dialog" aria-label="' + esc(label) + '">' + html + '</div>';
    document.body.appendChild(m);
    // 有图的套上公用的样子（一幕景 + 猪高出上沿，gongzhu-pop.js）；没图的照旧弹一下
    const rc = m.querySelector('.gzmp-rc');
    if (!(sky && root.GZPop && root.GZPop.dress(rc, sky, o))) rc.animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
    return m;
  }
  const close = (m) => { if (m && m.parentNode) m.remove(); };
  // 点了要等服务器的：窗先不关，点的那颗跳三个点（GZPop.wait），这时别的键也不算；马上要刷新页面的 await gone，点一直跳到页面换掉
  const waits = (m) => !!m.querySelector('.gzw');
  const gone = new Promise(() => {});

  /* 游戏里的注册 / 登录框，照常见 App 的做法重排（2026-12-17 用户：提示别放在按钮底下那种怪地方）：
   * 重发键放进验证码框右边，发完倒计时 60 秒「60 秒后重发」；提示 / 报错贴在出问题的框下面、框描红；
   * 发出去写「验证码已发送至 邮箱」（灰字），输错写「验证码不对或已过期」（红字）。全站别的页面不动。 */
  let cdT = 0;
  function tuneLoginBox() {
    const $ = (id) => document.getElementById(id);
    const er = $('sa-error'), code = $('sa-code'), mail = $('sa-email'), rs = $('sa-resend'), cf = $('sa-code-field');
    if (!er || !code || !rs || !cf || er.dataset.gz) return;
    er.dataset.gz = '1';
    const box = document.createElement('div');
    box.className = 'gzac-codebox';
    code.parentNode.insertBefore(box, code); box.appendChild(code); box.appendChild(rs);
    const ef = mail.closest('.sa-field');
    // 2026-12-17 用户：发了码想换邮箱 → 邮箱框里「修改」：回到填邮箱那一步（站点 openLogin 在开着时只重置表单），邮箱留着好改
    const mb = document.createElement('div');
    mb.className = 'gzac-codebox gzac-mailbox';
    mail.parentNode.insertBefore(mb, mail); mb.appendChild(mail);
    mb.insertAdjacentHTML('beforeend', '<button type="button" class="sa-resend gzac-edit" hidden>修改</button>');
    const edit = mb.lastElementChild;
    edit.addEventListener('click', () => {
      const v = mail.value, t = $('sa-title').textContent;
      clearInterval(cdT);
      if (Auth().sentTo) Auth().sentTo(false);   // 要换邮箱：别又停回给原来那个填码
      login(true);
      $('sa-title').textContent = t;   // login() 会把标题写回「注册 / 登录账号」：绑定邮箱 / 重新登录时照旧
      mail.value = v; mail.classList.remove('is-bad'); code.classList.remove('is-bad');
      setTimeout(() => { mail.focus(); try { mail.setSelectionRange(v.length, v.length); } catch (_) { /* type=email 不支持 */ } }, 60);
    });
    const place = () => { const tgt = cf.hidden ? ef : cf; if (er.previousElementSibling !== tgt) tgt.after(er); };
    const countdown = () => {
      clearInterval(cdT);
      const s = Auth().sentTo && Auth().sentTo();
      let n = s ? Math.max(0, Math.ceil(60 - s.ago)) : 60;   // 去看码时页面被重开、接着填的：从寄的那一刻算
      const tick = () => { if (n <= 0) { clearInterval(cdT); rs.disabled = false; rs.textContent = '重新发送'; return; } rs.disabled = true; rs.textContent = n + ' 秒后重发'; n--; };
      tick(); cdT = setInterval(tick, 1000);
    };
    let busy = false;
    new MutationObserver(() => {
      if (busy) return; busy = true;
      place();
      const v = er.textContent;
      let bad = '';
      if (/验证码邮件已发送/.test(v)) { er.textContent = '验证码已发送至 ' + (mail.value || ''); er.className = 'sa-error ok'; countdown(); }
      else if (/验证码不正确|验证码不对/.test(v)) { if (v !== '验证码不对或已过期') er.textContent = '验证码不对或已过期'; bad = 'code'; }
      else if (/有效邮箱|未绑定账号|绑定其他账号/.test(v)) bad = 'mail';
      code.classList.toggle('is-bad', bad === 'code'); mail.classList.toggle('is-bad', bad === 'mail');
      busy = false;
    }).observe(er, { childList: true, characterData: true, subtree: true });
    new MutationObserver(() => {
      place();
      edit.hidden = cf.hidden;
      if (!cf.hidden && cf.animate) cf.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 60, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
    }).observe(cf, { attributes: true, attributeFilter: ['hidden'] });
    // 2026-12-17 用户：框变高（出验证码栏 / 出提示）不要瞬间跳，要有过渡 —— 卡片高度从旧值滑到新值
    const card = er.closest('.sa-card');
    if (card && root.ResizeObserver && card.animate) {
      let prevH = 0, anim = null;
      new ResizeObserver(() => {
        if (anim) return;
        const h = card.offsetHeight;
        if (!h || !document.getElementById('sa-overlay').classList.contains('open')) { prevH = 0; return; }
        if (prevH && Math.abs(h - prevH) > 2) {
          card.style.overflow = 'hidden';
          anim = card.animate([{ height: prevH + 'px' }, { height: h + 'px' }], { duration: 280, easing: 'cubic-bezier(.3,.8,.4,1)' });
          anim.onfinish = anim.oncancel = () => { anim = null; card.style.overflow = ''; prevH = card.offsetHeight; };
        }
        prevH = h;
      }).observe(card);
    }
    // 等服务器：点的那颗键上跳三个点；全站那层「正在登录…」只留给 Google（发验证码时也盖着它，字不对）
    const ld = $('sa-loading'), sb = $('sa-submit');
    let on = null;
    new MutationObserver(() => {
      if (on) { root.GZPop.dots(on, false); on = null; }
      if (ld.hidden) return;
      on = sb.disabled ? sb : rs.disabled && !/\d/.test(rs.textContent) ? rs : null;   // 有数字 = 在倒计时
      if (on) root.GZPop.dots(on, true);
    }).observe(ld, { attributes: true, attributeFilter: ['hidden'] });
    [code, mail].forEach((x) => x.addEventListener('input', () => x.classList.remove('is-bad')));
    place();
    if (!cf.hidden) { edit.hidden = false; const t = er.textContent; er.textContent = ''; er.textContent = t; }   // 一打开就停在填码那一步（去看码时页面被重开过）：上面几样补做一遍
  }

  /* 登录掉了、本机这份还是那个账号的进度：不管从哪个入口点的登录（提醒登录、绑定邮箱、头像…），都走「重新登录」。
   * 2026-12-26 刁钻测试：走平常的登录，填一个没绑过的邮箱会注册新号，老号当场被换成 12,000 猪币的新号。真要换别的号走「切换账号 → 其他账号」（plain） */
  const stray = () => !user() && (meta().owner || '').startsWith('a:') && !fresh(snapshot());
  function login(plain) {
    if (plain !== true && stray() && root.GongzhuSw) { root.GongzhuSw.again(); return; }
    const A = Auth();
    if (A && A.openLogin) A.openLogin();
    // 邮箱验证码 / Google：没账号的直接注册。2026-12-17 用户：标题写全「注册 / 登录账号」；输入框照常见做法：标签短、框里写「请输入…」
    const $ = (id) => document.getElementById(id);
    if ($('sa-title')) $('sa-title').textContent = '注册 / 登录账号';
    if ($('sa-email')) $('sa-email').placeholder = '请输入邮箱';
    if ($('sa-code')) $('sa-code').placeholder = '请输入 6 位验证码';
    const cl = document.querySelector('label[for="sa-code"]'); if (cl) cl.textContent = '验证码';
    tuneLoginBox();
  }

  // 提醒登录（打完第 3 盘起回主页面；3 天内不再问、最多 3 次）
  function askLogin(force) {
    if (user() || document.querySelector('.gzac-m') || (!force && stray())) return;   // 登录掉了的有账号了，菜单里有「重新登录」；这里写的「+2,000」他登回来也不会再有
    const a = J(ls.get(ACCT), {}), sm = summary(snapshot());
    if (!force && (sm.g < 3 || (a.ask || 0) >= 3 || within(a.askAt, 3 * 864e5))) return;
    if (!force) { a.ask = (a.ask || 0) + 1; a.askAt = Date.now(); ls.set(ACCT, JSON.stringify(a)); }
    // 2026-12-17 用户：说明别多，普通玩家看不懂后果——没领过礼：标题就是「登录领奖励」+ 大数字；领过了：一句「登录后换手机也不丢」
    const m = mask(loginArt() + (a.gift ? '<b class="gzme-low-t">登录保存进度</b><p class="gzac-p">登录后换手机也不丢</p>'
      : '<b class="gzme-low-t">登录领奖励</b><b class="gzad-amt' + AMT + '+' + fmt(GIFT) + '</b>') +
      '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-later>以后再说</button><button type="button" class="gzmp-btn is-pri" data-login>登录</button></div>', '登录', 'day');
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-later]')) close(m);
      else if (e.target.closest('[data-login]')) { close(m); login(); }
    });
  }

  // 两边都改过：挑一份（另一份服务器留着快照，客服能找回）
  function chooseDialog(local, sv, o, m0, again) {
    if (FL && !again) {
      choosing = true;
      FL.drop('login');   // 都登录上了，不用再请他登录
      // 往房间里走时也马上问（房间那边等他选完再进）；排队时换了人：重新对账
      if (!FL.add({ id: 'choose', tier: 'who', now: !!root.GZ_JOINING, when: () => sv.demo || owner() === o, show: () => chooseDialog(local, sv, o, m0, 1), drop: () => { choosing = false; sync(); } })) return;
      return;
    }
    choosing = true;   // 开着时不再自动保存 / 对账，免得又叠一张
    const a = summary(local), b = Object.assign({}, sv.data && Object.keys(sv.data).length ? summary(sv.data) : sv.sum || {});
    if (sv.at && !(b.la > 0)) b.la = sv.at;
    // 2026-12-17 用户：数字要标明是余额；有会员要把会员身份标出来（影响选哪份）
    const ago = (t) => {   // 今天：刚刚 / N 小时前；昨天；30 天内 N 天前；再早写日期
      const d = Date.now() - t, day = (x) => new Date(x).setHours(0, 0, 0, 0), dd = Math.round((day(Date.now()) - day(t)) / 864e5);
      if (dd <= 0) return d < 3600e3 ? '刚刚' : Math.floor(d / 3600e3) + ' 小时前';
      if (dd === 1) return '昨天';
      if (dd < 30) return dd + ' 天前';
      const x = new Date(t); return (dd > 300 ? x.getFullYear() + '年' : '') + (x.getMonth() + 1) + '月' + x.getDate() + '日';
    };
    const vtag = (s) => s.vt >= 0 && s.vip > vnow() ? '<i class="gzac-vt gzac-vt' + s.vt + '">' + ['会员', '铂金会员', '黑金会员'][s.vt] + '</i>' : '';
    const opt = (k, ic, title, s) => '<button type="button" class="gzac-opt" data-pick="' + k + '"><i>' + ic + '</i><span><b>' + title + vtag(s) + '</b><small>' + esc(s.nick || '') + (s.la ? ' · ' + ago(s.la) : '') + '</small></span>' +
      '<span class="gzac-n"><small>余额</small><em>' + I.coin + fmt(s.c || 0) + '</em></span></button>';
    const m = mask('<b class="gzme-low-t">留哪一份进度？</b>' +
      // 2026-12-18 模拟查出：同一个账号两台设备都改过（不是游客 vs 账号）时，原来的标签「游客账号 / 登录账号」是错的
      // 2026-12-22：没登录的（同一个游客号的两份）也不能叫「登录账号」
      (meta().owner === o || !o.startsWith('a:') ? opt('local', I.phone, '这台设备', a) + opt('server', I.cloud, '其他设备', b)
        : opt('local', I.phone, '游客账号', a) + opt('server', I.cloud, '登录账号', b)), '有两份进度');
    m.addEventListener('click', async (e) => {
      const p = e.target.closest('[data-pick]');
      if (!p || waits(m)) return;
      if (sv.demo) { close(m); choosing = false; return; }
      if (owner() !== o) { close(m); choosing = false; sync(); return; }   // 开着弹窗时登录过期 / 换了人：重新对账
      // 选账号的：游客那份原样留在服务器（这台设备的游客号），退出账号就回到它。选这台设备的：再确认一次，账号原来那份服务器留快照
      if (p.dataset.pick === 'server') {
        await root.GZPop.wait(p, async () => {
          const now = snapshot(), gd = ls.get('gs.did.anon.v1') || '';
          if (m0 && m0.owner && m0.owner.startsWith('d:') && m0.owner === 'd:' + gd && hashOf(now) !== m0.hash) await flushGuest(gd, m0, now);
          await keepCopy(now);   // 没选的这份服务器也留快照
          choosing = false;
          if (owner() !== o) { sync(); return; }
          setMig('0'); apply(sv.data, { k: 'restored', c: b.c, acct: o.startsWith('a:') }, metaOf(o, sv), { drop: 1 });
          if (frozen) await gone;
        });
        close(m); return;
      }
      close(m);
      if (!o.startsWith('a:')) { choosing = false; setMeta({ owner: o, rev: sv.rev, hash: '' }); keepCopy(sv.data); push(); return; }
      const c = mask('<b class="gzme-low-t">替换账号里的进度？</b><div class="gzmp-ra"><button type="button" class="gzmp-btn" data-back>返回</button><button type="button" class="gzmp-btn is-pri" data-go>替换</button></div>', '替换账号里的进度');
      c.addEventListener('click', (ev) => {
        if (waits(c)) return;
        if (ev.target === c || ev.target.closest('[data-back]')) { close(c); chooseDialog(local, sv, o, m0, 1); return; }
        const go = ev.target.closest('[data-go]');
        if (!go) return;
        choosing = false;
        if (owner() !== o) { close(c); sync(); return; }
        if (m0) mergeFrom(m0, progKey(local));
        ls.set(MIG, '1'); const ch = keepAcct(sv.data, !!m0 && m0.owner === o); setMeta({ owner: o, rev: sv.rev, hash: '' });
        root.GZPop.wait(go, async () => {
          keepCopy(sv.data); await push();
          if (!frozen && owner() === o && ch) { frozen = true; reload(); }
          if (frozen) await gone;
        }).then(() => { close(c); if (owner() === o && FL) sync(); });   // 选完再对一次账：挂着的补偿马上到，不用等下次打开
      });
    });
  }

  /* 登录后还顶着游客名 / 游客头像 → 直接打开「名字和头像」（2026-12-17 用户：登录回来引导改名字和头像） */
  function guestNamed() { const pf = J(ls.get('gz.profile.v1'), {}); return !!user() && (pf.avatar === 'guest' || /^游客\d{6}$/.test(ls.get(NICK) || '')); }
  function nameGuide() {
    if (!guestNamed()) return;
    const ed = document.querySelector('.gzmp-hero [data-edit]'), Me = root.GongzhuMePv && root.GongzhuMePv.api;
    if (Me && Me.edit) { Me.edit(); return; }   // 2026-12-23 个人档案那页去掉了：改名弹窗直接开
    if (ed) { ed.click(); return; }
    // 排队版：在首页登录的也一样引导（原来只有从「我的」里登录才会打开）
    const chip = FL && document.querySelector('.gzme-chip');
    if (chip) { chip.click(); setTimeout(() => { const e = document.querySelector('.gzmp-hero [data-edit]'); if (e) e.click(); }, 420); }
  }

  // 刷新后要弹的卡记在 sessionStorage。排队版能记好几张（原来只有一格，登录礼和补偿撞上会丢一张）
  function putFlash(f) {
    try {
      const old = FL ? J(sessionStorage.getItem(FLASH), null) : null, l = Array.isArray(old) ? old : old ? [old] : [];
      if (FL) f.id = 'got-' + f.k + (f.k === 'grant' ? '-' + Date.now().toString(36) : '');
      sessionStorage.setItem(FLASH, JSON.stringify(FL ? l.filter((x) => x.id !== f.id).concat(f) : f));
    } catch (_) { /* */ }
  }
  // 排队版：真弹出来了才划掉。排着队时页面又刷新，下次打开接着弹，不会丢
  function dropFlash(f) {
    try { const l = [].concat(J(sessionStorage.getItem(FLASH), null) || []).filter((x) => x.id !== f.id); if (l.length) sessionStorage.setItem(FLASH, JSON.stringify(l)); else sessionStorage.removeItem(FLASH); } catch (_) { /* */ }
  }
  // 刷新后弹的卡：拉回进度 / 登录礼 / 补偿（2026-12-17 用户定：弹窗一律图在上、字在下）
  function flash(held, tries) {
    if (away()) { onHome(held ? () => flash(held, tries) : flash); return; }
    let f = held || null;
    if (!f) { try { f = J(sessionStorage.getItem(FLASH), null); if (!FL) sessionStorage.removeItem(FLASH); } catch (_) { /* */ } }
    if (!f) return;
    const ready = (x) => !(root.GongzhuPig && withCard(x)) || !!root.GongzhuShopPv;   // 见 flashCard 里的会员卡
    if (FL) {
      const l = [].concat(f), put = () => l.forEach((x) => { x.id = x.id || 'got-' + x.k; FL.add({ id: x.id, tier: 'got', ord: { restored: 0, gift: 1, home: 2, grant: 3 }[x.k] || 0, show: () => { dropFlash(x); flashCard(x); } }); });
      if (!l.every(ready)) FL.hold(new Promise((r) => { const t = setInterval(() => { if (l.every(ready)) { clearInterval(t); r(); } }, 100); setTimeout(() => { clearInterval(t); r(); }, 4000); }), 4000);   // 商店代码（会员卡）来了再出，最多等 4 秒
      put();
      return;
    }
    // 补偿里有会员 → 弹窗要画自己那张真会员卡，商店代码是后加载的，等它一下（最多 4 秒，等不到就用小标识）
    if (!ready(f) && (tries || 0) < 20) { setTimeout(() => flash(f, (tries || 0) + 1), 200); return; }
    flashCard(f);
  }
  // 2026-12-22 用户：是会员的，「进度回来了」里也要把会员身份摆出来（和补偿里同一张真会员卡：等级、名字、到期日）
  const withCard = (x) => (x.k === 'grant' ? !!x.vip : x.k === 'restored' && ((v) => v.vt >= 0 || (x.t0 >= 0 && v.vip > 0))(summary(snapshot())));   // 换上之前是会员、现在到期了的也摆（灰卡）
  /* 「进度回来了」翻数动画（2026-12-22 用户定「直接翻上去」；同日看过变少 / 到期 / 升级后上线，?gzroll=0 回静态版）：先显示换上之前的，再翻到现在的，不单说加了多少。
   * 余额变少就往下翻，不用红字；会员：天数一起翻，升降级 = 卡翻面，到期 = 卡变灰写「已到期」，新开通 = 灰卡亮起来 */
  const TIER = ['会员', '铂金会员', '黑金会员'], daysTo = (t) => Math.max(0, Math.ceil((t - vnow()) / 864e5));   // 会员剩几天：手机日期不准时照网站的真实时间（登录那张「进度回来了」原来写「剩余 0 天」，2026-12-26）
  const ymd = (t) => root.GZAll.till(t);
  const cardOf = (tier, till, over) => root.GongzhuShopPv.card(Math.max(0, tier)).replace(/<small>有效期至<\/small><b>[^<]+/, '<small>' + (over ? '到期于' : '有效期至') + '</small><b>' + ymd(till)).replace(over ? /<\/b><small>[^<]*/ : /$^/, '</b><small>已过期');   // 到期的卡：右上角写「已过期」，同会员中心
  // 一行余额、一行会员，不垫灰底、不画猪币堆（2026-12-25 用户：太高，「弹窗里再嵌套一个大块的阴影区域」不好看）；会员卡让猪抱着
  function rollHtml(f, vs, card) {
    return '<div class="gzac-roll"><span class="gzac-num" data-num>' + I.coin + '<b data-n>' + fmt(f.c || 0) + '</b></span>' +
      (card ? '<span class="gzac-vl">' + (root.GZIC ? root.GZIC.vip() : '') + '<b data-tn></b><small data-d></small></span>' : '') + '</div>';
  }
  function rollRun(m, f, vs) {
    const $ = (q) => m.querySelector(q), num = $('[data-n]'), box = $('[data-num]'), cd = $('[data-cd]'), tn = $('[data-tn]'), day = $('[data-d]');
    if (!num) return;
    const c1 = f.c || 0, c0 = f.c0 == null || c1 > 5e14 || f.c0 > 5e14 ? c1 : f.c0, dc = c1 - c0, T = 800, LEN = 1000, END = 2150;
    const k = (t, a, d) => Math.max(0, Math.min(1, (t - a) / d)), out = (x) => 1 - Math.pow(1 - x, 3);
    const chips = () => document.querySelectorAll('.gzme-chip [data-coins]');
    // 会员：on0 / on1 = 换上之前 / 现在是不是会员
    const on1 = vs.vt >= 0, on0 = f.t0 == null ? on1 : f.t0 >= 0, t1 = on1 ? vs.vt : Math.max(0, f.t0), t0 = on0 ? (f.t0 == null ? t1 : f.t0) : t1;
    const v1 = vs.vip, v0 = f.v0 == null ? v1 : f.v0, d1 = daysTo(v1), d0 = on0 ? daysTo(v0) : 0, flip = !!cd && t0 !== t1, same = on0 === on1 && !flip && d0 === d1;
    const left = (v, n) => (ever(v) ? '永久' : '剩余 ' + n + ' 天'), evr = ever(v0) || ever(v1);   // 有一头是永久会员：天数不翻，直接换
    let face = -1;
    function side(b) {   // b = 1 现在这面，0 换上之前那面
      if (!cd || face === b) return;
      face = b;
      const on = b ? on1 : on0;
      cd.innerHTML = '<span>' + cardOf(b ? t1 : t0, b || !on0 ? v1 : v0, b && !on1) + '</span>';
      tn.textContent = TIER[b ? t1 : t0];
      cd.classList.toggle('is-dim', !on);
    }
    if (!dc && same) { side(1); if (day) day.textContent = left(v1, d1); return; }
    const nw = [c0, c1].map((v) => { num.textContent = fmt(v); return num.offsetWidth; }).reduce((a, b) => Math.max(a, b)) + 'px';   // 翻的时候宽度不变，数字不抖
    function seek(t) {
      const x = k(t, T, LEN), e = out(x);
      num.textContent = fmt(x <= 0 ? c0 : x < 1 ? Math.round((c0 + dc * e) / 10) * 10 : c1);
      num.style.minWidth = x > 0 && x < 1 ? nw : '';
      box.style.transform = dc > 0 ? 'scale(' + (1 + 0.12 * Math.sin(Math.PI * k(t, T, 420))).toFixed(3) + ')' : '';
      if (dc) chips().forEach((c) => { c.textContent = num.textContent; });
      if (!cd) return;
      const h = k(t, T, 460);
      side(h >= 0.5 ? 1 : 0);
      cd.style.transform = flip ? 'perspective(600px) rotateY(' + (h < 0.5 ? h * 180 : (h - 1) * 180).toFixed(1) + 'deg)' : '';
      const from = on0 ? left(v0, d0) : f.v0 ? '已到期' : '未开通';
      day.textContent = x <= 0 ? from : !on1 ? (h < 0.5 ? from : '已到期') : evr ? left(v1, d1) : '剩余 ' + Math.round(d0 + (d1 - d0) * e) + ' 天';
    }
    m.__seek = seek; m.__end = END;
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) { seek(END); return; }
    seek(0);
    const at = performance.now();
    (function go() { const t = m.isConnected ? performance.now() - at : END; seek(Math.min(t, END)); if (t < END) requestAnimationFrame(go); })();   // 提前关掉：左上角余额直接到位
  }
  function flashCard(f) {
    const card = root.GongzhuPig && withCard(f) && root.GongzhuShopPv ? root.GongzhuShopPv.card() : '';
    // 2026-12-17 用户：发猪币一律用游戏里兑换成功那张猪币卡（猪抱金币 +N 猪币、收下、金币雨落进余额）
    const Me = root.GongzhuMePv && root.GongzhuMePv.api;
    if (Me && Me.gotCoins && (f.k === 'gift' || f.k === 'home')) {
      Me.gotCoins(f.n, f.k === 'gift' ? '登录成功' : '欢迎回来', f.k !== 'gift' ? null : FL ? () => FL.add({ id: 'name', tier: 'name', when: guestNamed, show: nameGuide }) : nameGuide);
      return;
    }
    const P = root.GongzhuPig;   // 猪的形象统一（?gzpigs=0 回旧）：进度回来了 = 猪抱自己的牌，补偿 = 猪抱金币
    const vs = summary(snapshot());
    const hug = (c) => (card && P && P.scene && P.scene.member ? P.scene.member(c) : '');   // 是会员：猪抱着自己那张卡
    let html;
    if (f.k === 'restored') html = (P ? hug('') || P.save('gzpg-dlg') : ART) + '<b class="gzme-low-t">进度回来了</b>' + (P && f.c != null ? rollHtml(f, vs, card) :
      // 2026-12-22 用户：只多了一样时另一格下面不能空着 → 两格都固定两行：多了写金色 +N，没多就写「余额」/「剩余 N 天」（灰）
      (card ? '<div class="gzac-bal">' + P.loot(f.c != null ? fmt(f.c) + (f.up ? '<em>+' + fmt(f.up) + '</em>' : '<em class="is-q">余额</em>') : '', I.coin, (['会员', '铂金会员', '黑金会员'][vs.vt] || '会员') + (f.upv ? '<em>+' + f.upv + ' 天</em>' : '<em class="is-q">' + (ever(vs.vip) ? '永久' : '剩余 ' + Math.ceil((vs.vip - vnow()) / 864e5) + ' 天') + '</em>'), card) + '</div>'
        : f.c != null ? '<div class="gzac-keep">' + I.coin + '<b>' + fmt(f.c) + '</b></div>' + (f.up ? '<b class="gzad-amt' + AMT + '+' + fmt(f.up) + '</b>' : '') : ''));
    else if (f.k === 'gift') html = ART + '<b class="gzme-low-t">登录成功</b>' +
      '<b class="gzad-amt' + AMT + '+' + fmt(f.n) + '</b>';
    else if (f.k === 'home') html = ART + '<b class="gzme-low-t">欢迎回来</b><b class="gzad-amt' + AMT + '+' + fmt(f.n) + '</b>';
    else if (f.k === 'grant') html = (hug(card) || (P && Me && Me.redeemArt ? Me.redeemArt().replace('gzart-svg', 'gzart-svg gzpg-dlg') : ART)) + '<b class="gzme-low-t">' + esc(f.why || '补偿到账') + '</b>' +
      (f.n ? '<b class="gzad-amt' + AMT + '+' + fmt(f.n) + '</b>' : '') + (f.vip ? (P ? P.vipDays(f.vip) : '<p class="gzac-p">会员 +' + f.vip + ' 天</p>') : '');
    if (!html) return;
    const m = mask(html + root.GZPop.X, '提示', 'sun');
    if (P && f.k === 'restored') rollRun(m, f, vs);
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-x]')) { close(m); if (f.k === 'gift') setTimeout(() => askHome(), 400); } });
  }

  // ── 放到桌面：按微信 / iPhone / 安卓给图文步骤；安卓 Chrome 能直接弹「安装」──
  let bip = null;
  root.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); bip = e; });
  function homeSteps(gift) {
    const st = (ic, html) => '<li><i>' + ic + '</i><span>' + html + '</span></li>';
    // 2026-12-17 用户：最后一步「从桌面打开拱猪」，后面画金币 +3,000
    const last = '<li class="gzac-last"><i>' + I.home + '</i><span>从桌面打开「拱猪」</span>' + (gift ? '<i class="gzac-rw">' + I.coin + '+' + fmt(HOME_GIFT) + '</i>' : '') + '</li>';
    return homeSteps0().concat(last);
  }
  function homeSteps0() {
    const st = (ic, html) => '<li><i>' + ic + '</i><span>' + html + '</span></li>';
    const btn = (ic, t) => '<b class="gzac-ui">' + ic + t + '</b>';
    if (INAPP) return [
      st(I.dots, '点右上角 ' + btn(I.dots, '')),
      st(I.compass, '选 ' + btn(I.compass, WX ? '在浏览器打开' : '用浏览器打开')),   // 2026-12-17 用户：认不出默认浏览器，不写 Safari
      IOS ? st(I.share, '点 ' + btn(I.share, '分享')) : st(I.menu, '点 ' + btn(I.menu, '菜单')),
      st(I.plus, '选 ' + btn(I.plus, IOS ? '添加到主屏幕' : '添加到主屏幕 / 安装应用')),
    ];
    if (IOS) return [st(I.share, '点 ' + btn(I.share, '分享')), st(I.plus, '往下滑，选 ' + btn(I.plus, '添加到主屏幕')), st(I.home, '点右上角「添加」')];
    return [st(I.menu, '点 ' + btn(I.menu, '菜单')), st(I.plus, '选 ' + btn(I.plus, '添加到主屏幕 / 安装应用')), st(I.home, '点「安装」或「添加」')];
  }
  // 2026-12-17 用户：放桌面这件事本身就复杂，弹窗里不再提示登录
  function homeGuide() {
    if (document.querySelector('.gzac-m')) return;
    if (HAND && INAPP) handOut('url');
    const a = J(ls.get(ACCT), {});
    const m = mask('<div class="gzac-homeart">' + I.home + '</div><b class="gzme-low-t">把拱猪放到桌面</b>' +
      (bip && !WX ? (a.home ? '' : '<p class="gzac-gift">' + I.coin + '从桌面打开 <b>+' + fmt(HOME_GIFT) + '</b></p>') : '<ol class="gzac-steps">' + homeSteps(!a.home).join('') + '</ol>') +
      '<div class="gzmp-ra">' + (bip && !WX ? '<button type="button" class="gzmp-btn" data-later>以后再说</button><button type="button" class="gzmp-btn is-pri" data-install>放到桌面</button>'
        : '<button type="button" class="gzmp-btn is-pri gzac-wide" data-later>知道了</button>') + '</div>', '把拱猪放到桌面');
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-later]')) close(m);
      else if (e.target.closest('[data-login]')) { close(m); login(); }
      else if (e.target.closest('[data-install]')) { close(m); const ev = bip; bip = null; ev.prompt(); }
    });
  }
  // ── 换个浏览器接着玩（?gzhand=b）：票 = 5 分钟、用一次、只认同一个网络；服务器 /api/auth?action=handoff / handoff-claim ──
  const HX = 'gzx';
  const nickNow = () => (ls.get(NICK) || profNick() || '').slice(0, 12);
  async function ticket(home) {
    const A = Auth(), opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ n: nickNow(), home: !!home }, HERE)) };
    let res;
    if (user() && A.authedFetch) res = await A.authedFetch(AUTH_URL + '?action=handoff', opts);
    else { if (!did()) return ''; opts.headers['X-Device-Id'] = did(); res = await fetch(AUTH_URL + '?action=handoff', opts); }
    const j = await res.json().catch(() => ({}));
    return res.ok && j.t ? j.t : '';
  }
  // 'url'：写进地址栏（微信、QQ、微博「在浏览器打开」带的是当前地址）；'cookie'：iPhone Safari 加到桌面时 cookie 会带进桌面图标
  // 2026-12-22：桌面图标那张票 30 天有效（原来 30 分钟，加完桌面隔天才点开就接不上了）；一天换一张就够
  const HT = 'gzacct.ht';
  async function handOut(where) {
    const o = owner(), ck = where === 'cookie';
    if (!o) return;
    if (ck) { const l = J(ls.get(HT), {}); if (l.o === o && within(l.at, 864e5) && /(?:^|;\s*)gzx=/.test(document.cookie)) return; }
    const t = await ticket(ck).catch(() => '');
    // 票没要到（没网、同一个 Wi-Fi 人太多被挡、服务器重启）：过十来秒再要，别等两分半。地址里没有票时点「在浏览器打开」，老玩家到那边就是新手号（2026-12-27 刁钻测试第三十轮）
    if (!t && !ck) { urlAt = 0; if (urlN++ < 6) setTimeout(keepTicket, 12000); }
    if (!t || loggingOut || owner() !== o) return;   // 等票时登录 / 退出了：这张票是旧身份的，不要
    if (!ck) {
      urlN = 0;
      const u = new root.URL(location.href); u.searchParams.set(HX, t);
      try { history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) { /* */ }
      urlAt = Date.now(); urlO = o;
    } else {
      document.cookie = HX + '=' + t + '; max-age=2592000; path=/toolbox/gongzhu/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      ls.set(HT, JSON.stringify({ o, at: Date.now() }));
    }
  }
  /* 2026-12-22 用户：微信里已经登录 / 玩过，点「在浏览器打开」再加到桌面，不能变成另一个号。
   * 原来只有打开过「放到桌面」步骤才带票，玩家自己点右上角「在浏览器打开」就断了 → 微信里只要有进度，地址栏一直带着一张没过期的票
   * 同日用户：别人拿到链接冒名怎么办 → 票只有 5 分钟、换了网络服务器一律不认（只能正常登录），这里 2 分半换一张 */
  let urlAt = 0, urlO = '', urlN = 0, urlNick = '';
  function keepTicket() {
    if (!HAND || document.hidden || loggingOut || frozen || choosing) return;
    const o = owner();
    if (!o || meta().owner !== o || fresh(snapshot())) return;   // 存档对上了账、有进度才发
    if (INAPP) { if (urlO !== o || urlNick !== nickNow() || Date.now() - urlAt > 150000) { urlAt = Date.now(); urlO = o; urlNick = nickNow(); handOut('url'); } } else if (IOS && !STANDALONE) handOut('cookie');
  }
  /* 拿票去换号。票服务器收了、回话没到手机（刚切换网络、电梯里），或服务器正在重启：隔一会儿再问，同一台设备问几次都给同一个号。
   * 原来只问一次，老玩家换到浏览器 / 桌面图标，看到的就是一个新手号，刷新也回不来（2026-12-26 刁钻测试第十六轮）。
   * 一直连不上：链接里的票地址栏已经拿掉了，记在这个窗口里（HW），过会儿、网回来、刷新时接着问 */
  const HW = 'gzacct.hx';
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
      if (busy || document.hidden || !ready) return;
      if (!hxWait || !left || frozen || user() || !fresh(snapshot())) { clearInterval(iv); return; }   // 接上了 / 这边已经玩起来了：不再问
      if (!atHome()) return;
      busy = true; left--;
      const ok = await handIn().catch(() => false);
      busy = false;
      if (ok && !user() && !frozen) { frozen = true; location.reload(); }   // 游客号：换好设备号，重开一次把进度拉下来（登录账号的，登录那一下自己会拉）
    };
    iv = setInterval(go, 10000);
    root.addEventListener('online', go); document.addEventListener('visibilitychange', go);
  }
  // 打开时：链接或 cookie 里有票、这里又没登录 → 接上那边的账号 / 游客号
  async function handIn() {
    const u = new root.URL(location.href), kept = J(ses(HW), null);
    const fromUrl = u.searchParams.get(HX) || (kept && Date.now() - kept.at < 288000 ? kept.t : '');
    const ck = (document.cookie.match(/(?:^|;\s*)gzx=([\w-]+)/) || [])[1];
    ses(HW, null);
    if (u.searchParams.has(HX)) { u.searchParams.delete(HX); try { history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) { /* */ } }
    // 2026-12-22 模拟查出：带票的链接在微信里被转发，朋友点开会接上你的号 → 票只在「换到浏览器」时认，微信里点开不认
    if ((fromUrl && CHAT) || user()) return false;
    const empty = fresh(snapshot()), t = fromUrl || (empty && STANDALONE ? ck : '');   // cookie 那张只给空的桌面图标认；Safari 自己认会认回自己、清掉对账记录，一直刷新
    if (!t) return false;
    // 带着房号的是牌局里的网址，常常是复制给朋友的邀请：同一个 Wi-Fi、同样大小的手机点开也先问一句。
    // 原来不声不响就进了发链接的人的号，把他从座位上顶下来（2026-12-27 刁钻测试第五十四轮）
    const invite = !!fromUrl && u.searchParams.has('room');
    const claim = (ok) => claimTicket(Object.assign({ t, v: 2, ask: !empty || invite, ok: !!ok }, HERE));
    const first = !hxWait; hxWait = false;
    // 先记下再问：地址栏里的票已经拿掉了，等的时候嫌慢刷新一下，原来票就没了，老玩家变成 10,000 猪币的新号（2026-12-27 刁钻测试第三十轮）
    if (fromUrl) ses(HW, JSON.stringify({ t, at: kept && kept.t === t ? kept.at : Date.now() }));
    let a = null;
    try {
      a = await claim();
      // 这里已经有自己的进度、或屏幕大小跟开票那边不一样（折叠屏，也可能是朋友的手机）：先问一句要不要接那边的
      if (a.s === 409 && a.j.error === 'confirm') a = await askSame(a.j.n, () => claim(true));
    } catch (_) {   // 一直连不上：票留着（cookie 那张本来就在），过会儿再接
      hxWait = true; if (first) handLater();
      return false;
    }
    ses(HW, null);
    if (a && a.s === 403 && a.j.error === 'other_network' && a.j.a) linkIn = true, setTimeout(() => { if (!frozen && !user()) { if (atHome()) askRelogin(); else waitHome = true; } }, 900);   // 换了网络：不接，要进那个账号就正常登录
    if (t === ck) { document.cookie = HX + '=; max-age=0; path=/toolbox/gongzhu/'; ls.del(HT); }
    const j = a && a.s === 200 ? a.j : null;
    if (!j || !j.ok || j.same) return false;
    if (j.did && j.did === did()) return false;   // 就是本机自己
    if (j.did) { ls.set('gs.did.v1', j.did); if (empty) setMeta({}); return true; }   // 游客：用那边的设备号，sync 会把它的备份拉下来
    if (j.token && Auth() && Auth().useSession) { const x = await Auth().useSession(j); return !(x && x.error === 'storage_full'); }
    return false;
  }
  function askSame(n, go) {   // 回 go() 的结果；「不是我」回 null
    return new Promise((res) => {
      const off = FL ? FL.hold(null, 6e5) : null, end = () => { if (off) off(); close(m); };
      const m = mask((root.GongzhuPig ? loginArt() : ART) + '<b class="gzme-low-t">' + (n ? '接着「' + esc(n) + '」的进度玩？' : '接着原来的进度玩？') + '</b>' +
        '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-no>不是我</button><button type="button" class="gzmp-btn is-pri" data-yes>接着玩</button></div>', '接着玩', 'day');
      m.addEventListener('click', (e) => {
        const y = e.target.closest('[data-yes]');
        if (waits(m)) return;
        if (y) { const p = root.GZPop.wait(y, go); res(p); p.then(end, end); } else if (e.target.closest('[data-no]')) { end(); res(null); }
      });
    });
  }

  /* ── 拱猪号（2026-12-18 用户：老玩家原地分一个号，存档不动）──
   * 号写在存档自己的 gz.gid.v1 里，跟着存档走（游客并进账号、换设备拉回都不变）；服务器分号、记谁存过这个号。
   * 「我的」名字下面一行「拱猪号 1234567」，点一下复制。变成新号了报这个号，站长能把老存档搬回来 */
  const GID = 'gz.gid.v1';
  let gidP = null;
  function ensureGid() {
    if (gidP) return gidP;
    // 设过密码的账号，能登录的只有 user.gzgid 那个号：存档是站长从别处搬来的，里面写着另一个号，照着登就「拱猪号或密码错误」（2026-12-26 刁钻测试第十一轮）
    const lg = String((user() || {}).gzgid || '');
    if (/^[1-9]\d{6}$/.test(lg) && ls.get(GID) && ls.get(GID) !== lg && meta().owner === owner() && !frozen && !choosing) { ls.set(GID, lg); touched(GID); paintGid(); }
    if (ls.get(GID) || !owner() || meta().owner !== owner()) return Promise.resolve();
    return gidP = (async () => {
      try {
        const r = await api('gid');
        if (r.status === 200 && /^[1-9]\d{6}$/.test(r.j.gid || '') && !ls.get(GID)) { ls.set(GID, r.j.gid); touched(GID); paintGid(); }
      } catch (_) { /* 下次打开再要 */ }
      gidP = null;
    })();
  }
  // 现在就要用拱猪号（设置密码）：打开时没要到的，当场对一次账、再要一次。原来网早就好了也一直说「网络不可用」，要重开页面（2026-12-26 刁钻测试第九轮）
  async function needGid() {
    if (ls.get(GID)) return;
    hurry = true;   // 人在等着：拉一次就给准话，别一遍遍重试
    try {
      if (owner() && meta().owner !== owner()) await sync();
      if (!frozen) await ensureGid();
    } finally { hurry = false; }
  }
  const COPY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/></svg>';
  const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  function paintGid() {
    const hero = document.querySelector('.gzmp-hero');
    if (!hero || hero.querySelector('.gzid-line')) return;   // 拱猪号预览（?gzid=b）自己画了就不重复
    const info = hero.querySelector('.info'), bal = hero.querySelector('.gzmp-bal'), v = ls.get(GID) || '';
    if (!info || !bal) return;
    let row = info.querySelector('.gzac-idr');   // 左边拱猪号，右边「登录」（paintGuest）
    if (!row) { row = document.createElement('div'); row.className = 'gzac-idr'; bal.before(row); }
    const el = row.querySelector('.gzac-gid');
    if (el && el.dataset.v === v) return;
    if (el) el.remove();
    if (v) row.insertAdjacentHTML('afterbegin', '<button type="button" class="gzac-gid" data-gcopy data-v="' + v + '">拱猪号 ' + v + '<i>' + COPY + '</i></button>');
  }
  document.addEventListener('click', (e) => {
    const cp = e.target.closest && e.target.closest('[data-gcopy]');
    if (!cp) return;
    e.preventDefault(); e.stopPropagation();
    if (window.GZ_COPY) window.GZ_COPY(cp.dataset.v, '我的拱猪号', () => {
      const i = cp.querySelector('i'); i.innerHTML = OK; cp.classList.add('is-ok');
      clearTimeout(cp.t); cp.t = setTimeout(() => { i.innerHTML = COPY; cp.classList.remove('is-ok'); }, 1300);
    });
  }, true);

  /* ── 记住「这台设备上的进度是谁的」（2026-12-18 用户：老玩家绝不能被刷成新游客）──
   * 网页存档（localStorage）被微信等清空后，设备号也跟着没了，服务器上的备份就对不上人。
   * 所以另外记一份在 cookie 和 IndexedDB（两处都清掉的话这招也救不了，但能多挡一些）：
   *   'd.<设备号>' = 游客进度备份在这个设备号下；'a' = 这台设备上是登录账号在玩。
   * 只在本机有真进度、且刚成功备份到服务器时写，新冒出来的空号不会盖掉它 */
  const MEMO = 'gzmemo';
  /* 「切换账号」清单也另记一份（2026-12-26 刁钻测试：存档被清空、再登回账号，清单里那个游客号就没了，进度还在服务器上却点不回去；
   * 只设过密码的，请他登录时也得自己记得 7 位拱猪号）。只记号、名字、头像、设没设密码、邮箱的头两个字，不记登录凭证。n = 最后在这里玩的账号 */
  const MEMOL = 'gzmemol';
  let relogin = false;
  function idb(write, val, key) {
    key = key || MEMO;
    return new Promise((res) => {
      const done = (v) => { clearTimeout(tm); res(v); }, tm = setTimeout(() => res(null), 1200);
      try {
        const r = indexedDB.open('gongzhu-memo', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onerror = () => done(null);
        r.onsuccess = () => {
          try {
            const tx = r.result.transaction('kv', write ? 'readwrite' : 'readonly'), st = tx.objectStore('kv');
            const q = write ? (val == null ? st.delete(key) : st.put(val, key)) : st.get(key);
            tx.oncomplete = () => { done(write ? true : q.result || null); r.result.close(); };
            tx.onerror = () => done(null);
          } catch (_) { done(null); }
        };
      } catch (_) { done(null); }
    });
  }
  const memoCookie = (v, key) => { document.cookie = (key || MEMO) + '=' + (v == null ? '; max-age=0' : encodeURIComponent(v) + '; max-age=34560000') + '; path=' + (key ? '/toolbox/gongzhu/' : '/') + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); };
  function memoWrite(data) {
    if (fresh(data || snapshot())) return;
    const u = user(), d = did();
    const v = u && u.accountId ? 'a' : d && !d.startsWith('a_') ? 'd.' + d : '';
    if (!v) return;
    memoSet(v);
  }
  function memoSet(v) { try { memoCookie(v); } catch (_) { /* */ } idb(true, v).catch(() => {}); }
  function memoClear() { try { memoCookie(null); } catch (_) { /* */ } return idb(true, null).catch(() => {}); }
  async function memoRead(key) {
    const ck = (document.cookie.match(new RegExp('(?:^|;\\s*)' + (key || MEMO) + '=([^;]+)')) || [])[1];
    if (ck) { try { return decodeURIComponent(ck); } catch (_) { /* */ } }
    return idb(false, null, key);
  }
  const mailTip = (m) => String(m || '').replace(/^(.{1,2})[^@]*(@.+)$/, '$1***$2');
  function memoList() {
    if (ls.get(LIST) == null) return;   // 还没有清单 / 刚被清空：别拿空的盖掉
    const w = meta().owner || '', l = swList().map((x) => [x.o, x.gid || '', x.nick || '', x.av || '', x.pw ? 1 : 0, x.mail ? mailTip(x.mail) : x.tip || '']);
    const pack = () => (l.length ? JSON.stringify({ n: !loggingOut && w.startsWith('a:') ? w : '', l }) : null);
    // cookie 一条放不下太多：先舍账号（记得拱猪号还能登回来），没有密码的游客号只认这份清单，一直留着
    let v = pack();
    try {
      while (l.length > 1 && encodeURIComponent(v).length > 3000) { const i = l.findIndex((x) => x[0].startsWith('a:') && x[0] !== w); l.splice(Math.max(0, i), 1); v = pack(); }
      memoCookie(v, MEMOL);
    } catch (_) { /* */ }
    idb(true, v, MEMOL).catch(() => {});
  }
  // 存档被清空、清单也没了：照另记的那份补回来（账号的要再输一次密码）。返回最后在这里玩的账号
  function memoBack(v) {
    const m = J(v, {}), l = (Array.isArray(m.l) ? m.l : []).filter((x) => Array.isArray(x) && /^[ad]:[\w.:-]{2,80}$/.test(x[0] || ''));
    if (l.length && ls.get(LIST) == null) ls.set(LIST, JSON.stringify(l.map((x) => ({ o: x[0], gid: x[1], nick: x[2], av: x[3], pw: x[4], tip: x[5] }))));
    return l.some((x) => x[0] === m.n) ? m.n : '';
  }
  // 打开时：本机是空存档、又没登录，但记得以前在这里玩过 → 游客：换回原来的设备号，sync 把备份拉回来；账号：请他登录
  const LOST = 'gzacct.lost';   // 这台设备上原来有登录账号的进度、被清掉了，还没登回来：是哪个账号（不知道就是 '1'）
  let lostNow = false;
  async function recall() {
    if (user()) { ls.del(LOST); return; }
    if (!fresh(snapshot()) && meta().owner) { if (ls.get(LOST)) relogin = true; return; }   // 有同步记录 = 这份就是这台设备自己的；没有 = 存档被清过、之后又玩了几局
    const [v, l] = await Promise.all([memoRead(), memoRead(MEMOL)]), n = memoBack(l);
    if (!v) return;
    if (v === 'a') { relogin = lostNow = true; ls.set(LOST, n || '1'); return; }
    const old = v.startsWith('d.') ? v.slice(2) : '';
    if (old && /^[\w.:-]{4,80}$/.test(old) && old !== did()) { ls.set('gs.did.v1', old); setMeta({}); return true; }
  }
  /* 登录掉了、还没登回来：菜单头像下面放「重新登录」（gongzhu-mn-pv.js）。返回那个账号在「切换账号」清单里记着的样子；
   * 只知道该登录、不知道是哪个账号的返回 {}；不用登录的返回 null */
  function lapsed() {
    if (user()) return null;
    const w = meta().owner || '';
    if (w.startsWith('a:')) {
      const x = Object.assign({}, swList().find((y) => y.o === w)); x.gid = ls.get(GID) || x.gid || '';
      return x.o && (x.gid || x.mail) ? x : {};
    }
    return relogin || ls.get(MV) ? swList().find((y) => y.o === ls.get(LOST) && (y.gid || y.tip)) || {} : null;
  }
  // 「登录接着玩」里点登录：认得是哪个号就只让他输密码（或收验证码），不认得走外层那个（带「拱猪号 / 邮箱」两栏）
  function loginBack() { if (root.GongzhuSw) root.GongzhuSw.again(); else root.GongzhuAcct.login(); }
  // 请他登录接着玩：只在本机存档是空的、登录才拿得回进度时弹（2026-12-25 用户：进度还在就别弹）。一次打开只问一次
  // linkIn：从带票的链接进来、换了网络没接上。可能是本人，也可能是收到转发的新朋友 → 菜单里照旧是「登录」（能注册），不写「重新登录」
  let reloginAsked = false, linkIn = false, mvNow = false;
  function askRelogin(turn) {
    if (reloginAsked || user() || !(lostNow || mvNow || fresh(snapshot()))) return;
    if (!linkIn) relogin = true;
    if (FL && !turn) { FL.add({ id: 'login', tier: 'who', ord: 1, when: () => !user() && !reloginAsked && !frozen, show: () => askRelogin(1) }); return; }
    if (away()) { onHome(askRelogin); return; }
    if (document.querySelector('.gzac-m')) { setTimeout(askRelogin, 1500); return; }
    reloginAsked = true;
    const m = mask(loginArt() + '<b class="gzme-low-t">登录接着玩</b>' +
      '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-later>以后再说</button><button type="button" class="gzmp-btn is-pri" data-login>登录</button></div>', '登录接着玩', 'day');
    m.dataset.relogin = '1';   // 登上了就自己收掉
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-later]')) close(m); else if (e.target.closest('[data-login]')) { close(m); loginBack(); } });
  }

  // 从桌面图标打开：第一次送猪币；iPhone 上是空存档又没登录 → 请他登录接回进度
  function homeOpened(turn) {
    if (!STANDALONE) return false;
    const local = snapshot();
    if (IOS && !user() && fresh(local)) {
      if (FL && !turn) { FL.add({ id: 'login', tier: 'who', ord: 1, when: () => !user() && fresh(snapshot()) && !frozen, show: () => homeOpened(1) }); return true; }
      const m = mask(loginArt() + '<b class="gzme-low-t">登录接着玩</b>' +
        '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-later>当新号玩</button><button type="button" class="gzmp-btn is-pri" data-login>登录</button></div>', '登录接着玩', 'day');
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-later]')) close(m); else if (e.target.closest('[data-login]')) { close(m); loginBack(); } });
      return true;
    }
    const a = J(ls.get(ACCT), {});
    const me = J(ls.get('gz.mepv.v1'), null);
    if (a.home || !me || typeof me.coins !== 'number' || !root.GZSave) return false;
    me.coins += HOME_GIFT; (me.led = me.led || []).push({ t: Date.now(), why: '放到桌面', n: HOME_GIFT }); a.home = Date.now();
    if (!root.GZSave.tx([ACCT, 'gz.mepv.v1'], (put) => { put(ACCT, JSON.stringify(a)); put('gz.mepv.v1', JSON.stringify(me)); }, ls)) { tellFull(); return false; }   // 没写全：下次打开再送
    touched(ACCT);
    putFlash({ k: 'home', n: HOME_GIFT });
    if (FL) { FL.drop('got-restored'); dropFlash({ id: 'got-restored' }); }   // 图标第一次打开：有「欢迎回来」就不再说「进度回来了」
    if (HAND) { document.querySelectorAll('.gzac-m').forEach((x) => x.remove()); flash(); } else reload();   // ?gzhand=b：不刷新，直接弹猪币卡（刚接上进度的「进度回来了」让给它）
    return true;
  }
  // 提醒放到桌面：登录成功那张卡关掉后 / 打完第 2 盘起回主页面（3 天内不再问，最多 2 次）
  function askHome(turn) {
    if (FL && turn !== 1) { FL.add({ id: 'desk', tier: 'tip', ord: 1, show: () => askHome(1) }); return; }
    if (STANDALONE || document.querySelector('.gzac-m')) return;
    const a = J(ls.get(ACCT), {});
    if (a.home || (a.hask || 0) >= 2 || within(a.haskAt, 3 * 864e5)) return;
    a.hask = (a.hask || 0) + 1; a.haskAt = Date.now(); ls.set(ACCT, JSON.stringify(a));
    homeGuide();
  }

  // 「我的」页头卡下面的账号小卡
  let cardEl = null;
  function ago(t) {
    if (!t) return '';
    const s = (Date.now() - t) / 1000;
    return s < 60 ? '刚刚' : s < 3600 ? Math.floor(s / 60) + ' 分钟前' : s < 86400 ? Math.floor(s / 3600) + ' 小时前' : Math.floor(s / 86400) + ' 天前';
  }
  function cardHtml() {
    if (user()) return '';   // 2026-12-17 用户：登录了就不再提示，只有游客才有这张卡
    const a = J(ls.get(ACCT), {});
    return '<i class="gzac-ic">' + I.cloudOff + '</i><span class="gzac-t"><b>注册并登录拱猪</b>' + (a.gift ? '' : '<small><i class="gzac-rw">' + I.coin + '+' + fmt(GIFT) + '</i></small>') + '</span>' +
      '<button type="button" class="gzmp-btn is-pri gzac-in" data-in>登录</button>';
  }
  function homeRow() {
    const a = J(ls.get(ACCT), {});
    if (STANDALONE || a.home) return '';
    return '<button type="button" class="gzac-home" data-home><i class="gzac-ic is-home">' + I.home + '</i><span class="gzac-t"><b>添加拱猪到手机桌面</b><small><i class="gzac-rw">' + I.coin + '+' + fmt(HOME_GIFT) + '</i></small></span>' + I.chev + '</button>';
  }
  function paintCard() {
    if (!cardEl) return;
    const c = cardHtml(), h = homeRow();
    cardEl.innerHTML = c + (c && h ? '<hr class="gzac-hr">' : '') + h;
    if (cardEl.hidden !== (!c && !h)) cardEl.hidden = !c && !h;
  }
  function mountCard() {
    const hero = document.querySelector('.gzmp-hero');
    if (!hero || (cardEl && cardEl.isConnected && cardEl.previousElementSibling === hero)) return;
    cardEl = document.createElement('div');
    cardEl.className = 'gzmp-card gzac-card';
    hero.after(cardEl);
    paintCard();
    cardEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-in]')) login();
      else if (e.target.closest('[data-home]')) homeGuide();
    });
  }

  /* 开局二选一（2026-12-17 用户）：没登录、这台设备还没选过 → 进度条跑完，「单机 / 联机」那排先换成「登录 / 游客进入」。
   * 选过一次（gz.acct.v1.entry）就不再问；登录了也不问 */
  /* 2026-12-22 用户说上线（?gzstart=0 回「注册 / 游客」二选一，只管当前标签页）：推广阶段新人别一进来就要做选择：不问，直接是游客（自带拱猪号），主页面就能开玩；
   * 2026-12-22 用户嫌「已有账号登录」小字放主页面不好看 → 登录挪进「我的」头卡，跟在拱猪号那一行右端（paintGuest），名字长、有会员签和勋章也不会撞上 */
  let entryEl = null;
  function entryOn() {
    if (user() || J(ls.get(ACCT), {}).entry) return false;
    // 2026-12-18 用户：老玩家（改革前就有进度）平滑过渡——不弹「注册 / 游客」二选一，原样进游戏
    if (!fresh(snapshot())) { setEntry('old'); return false; }
    setEntry('guest'); return false;
  }
  function setEntry(v) { const a = J(ls.get(ACCT), {}); a.entry = v; ls.set(ACCT, JSON.stringify(a)); touched(ACCT); }
  function paintEntry() {
    const c = document.getElementById('gzCover');
    if (!c) return;
    const on = entryOn();
    if (c.classList.contains('gzac-choose') !== on) { c.classList.toggle('gzac-choose', on); document.documentElement.classList.toggle('gzac-choosing', on); }   // 2026-12-17 用户：这一步不露左上头像 / 猪币、底下图标   // 只在变了才动 DOM（MutationObserver 会自己再叫回来）
    const main = c.querySelector('.gz-cover-btns[data-cover-step="main"]');
    if (!main) return;
    if (on && !entryEl) {
      const a = J(ls.get(ACCT), {});
      entryEl = document.createElement('div');
      entryEl.className = 'gz-cover-btns gzac-entry';
      entryEl.innerHTML = '<button type="button" class="gz-cover-btn is-primary" data-ent="login"><b>注册 / 登录账号</b><small></small></button>' +   // 2026-12-17 用户：不写 +5,000（新人不认得猪币）；注册登录是同一步
        '<button type="button" class="gz-cover-btn" data-ent="guest"><b>游客登录</b><small></small></button>';
      main.after(entryEl);
      entryEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ent]');
        if (!b) return;
        if (b.dataset.ent === 'guest') { setEntry('guest'); paintEntry(); }
        else login();
      });
    }
    if (entryEl && entryEl.hidden !== (!on || main.hidden)) entryEl.hidden = !on || main.hidden;
    if (!on && entryEl) { entryEl.remove(); entryEl = null; }
  }
  const toLogin = () => { const G = root.GongzhuId; if (G && G.login) G.login('id'); else login(); };
  // 「我的」页：游客名字旁边一个「游客」小签，点名字 / 头像 / 小签 = 登录（游客不能改名）
  function paintGuest() {
    const hero = document.querySelector('.gzmp-hero');
    if (!hero) return;
    const nk = hero.querySelector('.gzmp-nick');
    const tag = hero.querySelector('.gzac-tag');
    // 没登录的都有一颗「登录」；名字本来就叫「游客xxxxxx」，不再挂「游客」小签
    const lk = hero.querySelector('.gzac-in'), row = hero.querySelector('.gzac-idr');
    if (user()) { if (lk) lk.remove(); } else if (!lk && row) row.insertAdjacentHTML('beforeend', '<button type="button" class="gzmp-btn gzac-in" data-signin>登录</button>');
    if (tag) tag.remove();
    hero.classList.toggle('is-guest', !user() && isGuestName());   // 游客点名字 = 去登录，不画改名的小笔
    return;
  }
  function isGuestName() { return /^游客\d{6}$/.test(ls.get(NICK) || ls.get('gs.nick.v1') || profNick()); }
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('.gzac-in')) { toLogin(); return; }
    if (user() || !isGuestName()) return;   // 老玩家照常改名字头像
    const t = e.target.closest && e.target.closest('.gzmp-hero [data-edit], .gzmp-hero [data-gtag]');
    if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation();
    login();
  }, true);

  /* 退出账号（2026-12-17 用户：档案里要有退出账号的地方）。账号里的进度在服务器上；退出后这台设备回到一个新的游客（本机存档清掉、
   * 开局重新二选一），不然账号的猪币会留在本机变成游客的、再登别的号又并进去一份。切换账号见下面 swapTo */
  let loggingOut = false, outing = false;
  // 等本机这份真的存到服务器上
  // 点了「切换账号」（o = 换到谁）/「退出账号」（o = 'out'），正赶上页面自己刷新：先记下，刷新完 gongzhu-sw-pv.js 接着做；o = '' 不记了
  const want = (o) => { try { if (o) sessionStorage.setItem('gzacct.want', JSON.stringify([o, Date.now(), owner()])); else sessionStorage.removeItem('gzacct.want'); } catch (_) { /* 记不下就照旧，得再点一次 */ } };
  async function settle(any) {   // any：游客的也存（切换账号）
    const until = Date.now() + 15000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const ok = () => { const m = meta(); return m.owner === owner() && !!m.hash && (m.pk === progKey(snapshot()) || m.hash === hashOf(snapshot())) && !state.err; };
    state.err = false;
    for (let i = 0; i < 3 && Date.now() < until; i++) {
      while ((state.busy || getting) && Date.now() < until) await wait(150);
      if ((!any && !user()) || choosing) return false;
      if (meta().owner !== owner()) await sync(null); else await push();
      if (frozen) return false;                  // 对账时换了存档、正要刷新
      if (!state.busy && ok()) return true;
      if (state.err) return false;
    }
    return false;
  }
  function paintOut() {
    const body = document.querySelector('.gzmp-body');
    if (!body) return;
    const b = body.querySelector('.gzac-logout');
    if (!user() || root.GongzhuSw) { if (b) b.remove(); return; }   // 2026-12-23：退出账号挪到「切换账号」弹窗最底下（gongzhu-sw-pv.js）
    if (!b || b !== body.lastElementChild) { if (b) b.remove(); body.insertAdjacentHTML('beforeend', '<button type="button" class="gzac-logout" data-logout>退出账号</button>'); }
  }
  function askOut() {
    const m = mask(byePig() + '<b class="gzme-low-t">退出账号？</b><div class="gzmp-ra"><button type="button" class="gzmp-btn" data-later>取消</button><button type="button" class="gzmp-btn is-pri" data-go>退出</button></div>', '退出账号', 'dim', { w: 300, sh: 136 });
    m.addEventListener('click', async (e) => {
      const pig = e.target.closest('.gzac-bye');
      if (pig) { pig.classList.add('is-awake'); clearTimeout(pig.t); pig.t = setTimeout(() => pig.classList.remove('is-awake'), 1600); return; }
      if (waits(m)) return;
      if (e.target === m || e.target.closest('[data-later]')) { close(m); return; }
      const go = e.target.closest('[data-go]');
      if (!go) return;
      await root.GZPop.wait(go, out);
      close(m);
    });
  }
  /* 记号已经被擦成 '0' 的老玩家：问一次服务器，这台设备的游客那份跟账号是同一个拱猪号（老备份里没有号的：最后一笔流水一模一样）、里面的账号都有 → 也算并进去了 */
  function guestIn(d) {
    const l = snapshot(), led = (x) => { const a = J(x['gz.mepv.v1'], {}).led; return Array.isArray(a) ? a.filter(Boolean) : []; }, q = led(d).pop();
    return (d[GID] ? d[GID] === l[GID] : !!q && led(l).some((x) => x.t === q.t && x.why === q.why && x.n === q.n)) && covers(l, d);
  }
  // 服务器上这台设备没登录时的那份；没有 = null，没连上 = undefined
  async function guestSave(id) {
    const d = id || ls.get('gs.did.anon.v1') || '';
    if (!DID.test(d)) return null;
    const r = await Promise.race([post(URL + '?action=get', {}, { 'X-Device-Id': d }), new Promise((x) => setTimeout(x, 8000))]).catch(() => null), sv = r && r.s === 200 && r.j.owner !== 'account' && r.j.save;
    return sv && sv.data ? { o: 'd:' + d, rev: sv.rev, data: sv.data, moved: r.j.moved } : r && (r.s === 200 || nope(r.s)) ? null : undefined;
  }
  // 退出账号的最后一步：没登录的那份直接摆上（写不全就不摆，刷新后照旧自己去拉）
  function putGuest(g) {
    const want = {};
    Object.keys(g.data).forEach((k) => { if (synced(k)) want[k] = g.data[k]; });
    Object.keys(snapshot()).forEach((k) => ls.del(k));
    Object.keys(want).forEach((k) => ls.set(k, want[k]));
    if (Object.keys(want).some((k) => ls.get(k) !== want[k]) || !fits(600)) { Object.keys(want).forEach((k) => ls.del(k)); return; }
    const nk = want[NICK] || profNick(want);
    if (nk) { ls.set(NICK, nk); ls.set('gs.nick.v1', nk); }
    setMeta({ owner: g.o, rev: g.rev, hash: hashOf(g.data), pk: progKey(g.data), lk: lookOf(g.data) });
    const t = swList().find((x) => x.o === g.o);   // 切换账号时替他收着的联机座位：和切回去一样摆上
    if (t && t.room && !ROOM.some((k) => ls.get(k))) { ROOM.forEach((k, i) => { if (t.room[i]) ls.set(k, t.room[i]); }); putList(upsert(swList(), { o: g.o, room: null })); }
  }
  async function out() {
    /* 2026-12-22 模拟查出：断网时退出，没存上的几盘跟着本机一起清掉了 → 存好了才退；存不上就先不退 */
    if (outing || swapping) return;
    outing = true;
    want('out');   // 存的时候页面自己刷新了：刷新完接着退
    /* 没登录的那份还单独留着的，跟着存账号这份一起先拉下来，最后一口气换上。原来是清成空的、刷新后再去拉：
     * 网慢时主页面先露出 10,000 猪币、0 盘，过几秒才变回来（2026-12-27 刁钻测试第二十七轮） */
    const gs0 = ls.get(MIG) === '1' ? null : guestSave();
    const saved = await settle().catch(() => false);
    let gs = saved && !frozen && user() ? await gs0 : null;
    const got = !!gs;
    if (gs && !frozen && ls.get(MIG) !== '1' && guestIn(gs.data)) ls.set(MIG, '1');
    if (gs && (ls.get(MIG) === '1' || fresh(gs.data) || (gs.moved && idleSince(gs.data, gs.moved.pk)))) gs = null;
    outing = false;
    if (!frozen) want('');
    if (frozen) return;                         // 等的时候已经换了存档、正要刷新
    if (!saved) {
      if (!user()) { sync(); return; }          // 登录刚好失效：照「登录过期」走
      if (choosing) return;                     // 有两份进度要先选
      const w = mask(netArt() + '<b class="gzme-low-t">网络不可用</b><p class="gzac-p">请稍后再退出账号</p><div class="gzmp-ra gzac-one"><button type="button" class="gzmp-btn is-pri" data-ok>知道了</button></div>', '网络不可用', 'dim');
      w.addEventListener('click', (ev) => { if (ev.target === w || ev.target.closest('[data-ok]')) close(w); });
      return;
    }
    want(''); loop0();
    loggingOut = true; frozen = true; clearTimeout(timer); clearTimeout(syncT);
    ls.set(OUT, String(Date.now()));   // 另开着的标签页：先停手（不然名字、头像、打到一半的牌会写进退出后的新游客），等这边退完再一起刷新
    if (user()) roomOut(owner());
    if (ls.get(LIST)) putList(swList().filter((x) => x.o !== owner()));   // 自己点的退出：从「切换账号」清单里拿掉
    ls.del(HT); try { const u = new root.URL(location.href); u.searchParams.delete(HX); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) { /* */ }
    document.cookie = HX + '=; max-age=0; path=/toolbox/gongzhu/';   // iPhone Safari 备着的「换浏览器」票：不清掉，刷新后又凭它登回去了
    Object.keys(snapshot()).forEach((k) => ls.del(k));
    ls.del(NICK); ls.del('gzacct.granted');
    // 游客进度搬进过账号 → 从新游客开始（盖掉旧游客备份，免得多出一份）；游客那份还在 → 回到它（打开时按空号从服务器拉回来）
    setMeta(ls.get(MIG) === '1' ? { reset: 1 } : {});
    if (ls.get(MIG) === '1') ls.del('gs.nick.anon.v1');   // 名字也跟进账号了：新游客用新的「游客xxxxxx」，别顶着原来的名字
    ls.del(MIG);
    const wiped = memoClear();   // 自己点的退出：别再请他「登录接着玩」
    const A = Auth();
    try { if (A) await Promise.race([A.logout(), new Promise((r) => setTimeout(r, 6000))]); } catch (_) { /* */ }
    if (user()) ['site.auth.token.v1', 'site.auth.refresh.v1', 'site.auth.user.v1'].forEach((k) => ls.del(k));   // 服务器没回：本机先退（设备号在打开时换回）
    await Promise.race([wiped, new Promise((r) => setTimeout(r, 1500))]);   // 记号真的擦掉了再刷新：刷新会打断还没写完的 IndexedDB，下次打开又认出「以前登录过」、弹「登录接着玩」（2026-12-26 刁钻测试）
    if (gs) putGuest(gs); else if (gs0 && !got) ses(BRING, '1');   // 从这里到刷新不再等任何东西。没拉到的：刷新后在加载页上等它
    ls.del(OUT); ls.set(SWAP, String(Date.now()));
    location.reload();   // 退出：回主页面（开局二选一）
    await gone;
  }
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-logout]')) askOut(); });

  /* ── 切换账号（2026-12-22 用户：在自己设备上登录过的账号，点一下就换，不再输密码；界面在 gongzhu-sw-pv.js）──
   * 清单 gzacct.list（只在本机，不进存档）：[{ o: 'a:账号号' | 'd:游客设备号', gid, nick, av, mail, pw, rt, room }]，rt = 换走时留下的登录凭证（服务器那边一年不用、或那个账号改过密码就失效）。
   * 先后不能乱：①现在这份真的存到服务器上 → ②拿到对方能用的会话（失效了才请他登录）→ ③把对方的存档拉下来 → ④一口气换掉存档 + 会话 + 设备号，刷新。
   * 前三步哪步不成都原地不动，还是原来的账号。 */
  const LIST = 'gzacct.list', SWAP = 'gzacct.swap', OUT = 'gzacct.out', ROOM = ['gongzhu.online.v1', 'gongzhu.leftRoom.v1'];
  /* 坐着联机房间时退出账号：座位跟着这个账号收起来（OUTROOM），退出后的新游客、别的账号都看不到「回到房间」；两小时内本人登回来再摆上。
   * 以前留在原处，下一个人能坐回上一个人的座位、替他打完（2026-12-26 刁钻测试第二十轮） */
  const OUTROOM = 'gzacct.outroom';   // [{ o, room, t }]，每个人一条：两个人轮流用一台手机，后退出的别把先退出的盖掉（第二十一轮）；以前只存一条，没有外面那层 []
  const outRooms = () => { const r = J(ls.get(OUTROOM), null); return (Array.isArray(r) ? r : [r]).filter((x) => x && x.o && Date.now() - x.t < 2 * 3600e3); };
  /* 收起来的座位一律写成「人在主页面」（home），gongzhu.js 打开时就只在「联机」上亮黄点、留「回到房间」，不会自己坐回去。
   * 打开网页时服务器几秒没回音、先停在主页面的，记录里还没有 home：以前这时登录 / 换号 / 退出再登回来，页面一刷新服务器也醒了，人就莫名其妙进了那个房间（2026-12-31 用户报） */
  const park = (v) => { const r = J(v, null); return r && r.token && !r.home ? JSON.stringify(Object.assign(r, { home: true, at: Date.now() })) : v; };
  const rooms = () => ROOM.map((k, i) => (i ? ls.get(k) : park(ls.get(k))));
  const putOut = (l) => { if (l.length) ls.set(OUTROOM, JSON.stringify(l.slice(-6))); else ls.del(OUTROOM); };
  function roomOut(o) {
    const room = rooms();
    if (room.some(Boolean)) putOut(outRooms().filter((x) => x.o !== o).concat({ o, room, t: Date.now() }));
    ROOM.forEach((k) => ls.del(k));
    const z = J(ls.get('zhamao.online.v1'), null);   // 百变小咪的房间：同一个登录，也记下是他的（zhamao-net.js readSession 认）
    if (z && z.token && (!z.who || z.who === o)) ls.set('zhamao.online.v1', JSON.stringify(Object.assign(z, { who: o, out: 1 })));
  }
  function roomBack() {
    if (!ls.get(OUTROOM)) return;
    const l = outRooms(), o = owner(), r = o && l.find((x) => x.o === o);
    putOut(l.filter((x) => x !== r));
    if (r && !ROOM.some((k) => ls.get(k))) ROOM.forEach((k, i) => { if (r.room && r.room[i]) ls.set(k, r.room[i]); });
  }
  // 在百变小咪退出、换别的账号登录了，再打开「拱猪」：本机摆着的座位是上一个账号的，先替他收好。以前一打开就自动坐回去，后来的人替他打（2026-12-26 刁钻测试第二十二轮）
  // 座位是谁的看记录里的 dev（登录着坐下的 = 账号号），不看存档：换号的那次打开，存档要等回主页面才换
  // 在百变小咪里点着换成了没登录的号（zm.acct.guest）、或从微信换过来（gzacct.came），座位也一样替上一个人收好；登录掉了的、游客自己去登录的不算（2026-12-27 刁钻测试第三十五轮）
  { const dv = (J(ls.get(ROOM[0]), null) || {}).dev || '', v = dv ? (/^a_/.test(dv) ? 'a:' : 'd:') + dv : '', o = owner();
    const moved = /^d:/.test(o) && (ls.get('zm.acct.guest') === did() || ls.get('gzacct.came') === did());
    if (v && v !== o && ((/^a:/.test(v) && /^a:/.test(o)) || moved)) roomOut(v); }
  if (meta().owner === owner()) roomBack();   // 存档还是上一个人的：等换成他自己的、刷新以后再摆。先摆的话会顶着上一个人的名字和猪币坐回去
  const putList = (l) => { ls.set(LIST, JSON.stringify(l)); memoList(); };
  function swList() {
    const l = J(ls.get(LIST), []), g = user() && ls.get(MIG) === '1' ? 'd:' + (ls.get('gs.did.anon.v1') || '') : '';   // 这个游客号已经并进账号了：不再单独列
    return (Array.isArray(l) ? l : []).filter((x) => x && /^[ad]:./.test(x.o || '') && x.o !== g);
  }
  const upsert = (l, x) => { const i = l.findIndex((y) => y.o === x.o), n = l.slice(); if (i < 0) n.push(x); else n[i] = Object.assign({}, n[i], x); return n; };
  const face = () => { const d = J(ls.get('gz.profile.v1'), {}), u = user(); return Object.assign({ gid: ls.get(GID) || '', nick: ls.get(NICK) || d.nick || ls.get('gs.nick.v1') || '', av: d.avatar || '' }, u ? { mail: u.email || '', pw: u.gzPassword ? 1 : 0 } : {}); };
  // 登录着的随手记进清单（只有号、名字、头像）：以后登录过期了，清单里还认得他
  function note() { const o = owner(); if (user() && o && meta().owner === o && !frozen) { const l = swList(), x = Object.assign({ o }, face()), y = l.find((q) => q.o === o); if (!y || Object.keys(x).some((k) => y[k] !== x[k])) putList(upsert(l, x)); } }
  // 登录前的游客号留进清单：先确认它的进度都存在它自己名下了。返回 null = 留不了；undefined = 没连上；否则是换存档那一刻要一起做的事（见 apply 的 pre）
  async function keepGuest(m, id) {
    const gd = id || ls.get('gs.did.anon.v1') || '', g = 'd:' + gd;
    if (!gd || gd.startsWith('a_') || (m.owner || g) !== g) return null;   // m.owner 空着：这个游客还没跟服务器对过账（刚打开、断着网打的）
    for (let i = 0; i < 3; i++) {
      const d = snapshot(), h = hashOf(d), blank = fresh(d);
      if (blank && (pendReset || !d[GID] || lostNow)) return null;   // 刚打开、连拱猪号都还没有；或者是存档被清空才冒出来的空号：没有可留的
      if (!blank && h !== m.hash) { const x = await flushGuest(gd, m, d, pendReset); if (!x) return undefined; if (!x.ok) return null; pendReset = false; }
      if (hashOf(snapshot()) !== h) continue;        // 存的时候又变了：再存一次
      const pf = J(d['gz.profile.v1'], {});
      // 座位不跟着游客号收走：先当游客坐下、再登录的是同一个人。以前收走了，回到主页面「回到房间」就没了（2026-12-27 刁钻测试第三十九轮；百变小咪也是留着的）
      return () => putList(upsert(swList(), { o: g, gid: d[GID] || '', nick: d[NICK] || pf.nick || guestNick(gd), av: pf.avatar || 'guest', room: null }));
    }
    return null;
  }
  async function post(url, body, head) {
    const ac = root.AbortController ? new AbortController() : null, tm = ac && setTimeout(() => ac.abort(), 15000);
    try {
      const res = await fetch(url, Object.assign({ method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, head || {}), body: JSON.stringify(body || {}) }, ac ? { signal: ac.signal } : {}));
      return { s: res.status, j: await res.json().catch(() => ({})) };
    } finally { clearTimeout(tm); }
  }
  // 用留下的凭证换一对新的。回话半路丢了再要一次：旧票 30 秒内重放，服务器回同一对
  const renew = (rt) => { const f = () => post(AUTH_URL + '?action=refresh', { refreshToken: rt }); return f().catch(() => new Promise((r) => setTimeout(r, 600)).then(f)); };
  const upToDate = () => { const m = meta(), d = snapshot(); return m.owner === owner() && !state.busy && (m.hash === hashOf(d) || m.pk === progKey(d)); };
  let swapping = false;
  /* 换到 o；got = 刚在登录框里登上的会话。结果：'ok'（马上刷新）/ 'login'（要登录）/ 'net' / 'busy' */
  async function swapTo(o, got) {
    if (swapping || choosing || loggingOut || outing || !atHome()) return 'busy';
    /* 点的时候正赶上这台换成别的设备刚打的进度、页面自己刷新：原来刷新完还是原来的账号，得再点一次（2026-12-26 刁钻测试第十四轮）。
     * 先记下要换谁，刷新完 gongzhu-sw-pv.js 接着替他换；换不成、要登录的就不记了 */
    want(o);
    if (frozen) return 'ok';
    swapping = true;
    let r = 'net';
    try { r = await swap0(o, got); } catch (_) { /* net */ } finally { swapping = false; }
    if (r === 'ok' || (r === 'busy' && frozen && !loggingOut)) return 'ok';   // 页面马上刷新
    want('');
    return r;
  }
  async function swap0(o, got) {
    const me = owner(), isA = o.startsWith('a:'), id = o.slice(2), A = Auth();
    if (!me || !A || !A.swapSession) return 'busy';
    if (o === me) { if (got) post(AUTH_URL + '?action=logout', {}, { Authorization: 'Bearer ' + got.token }).catch(() => {}); return 'same'; }
    const stale = () => { const w = meta().owner || ''; return !user() && w.startsWith('a:') && !fresh(snapshot()) ? w : ''; };   // 登录过期了，本机还是那个账号的进度
    const idle = () => !stale() && !user() && fresh(snapshot());   // 空的游客号：没什么可存（有拱猪号的照样进清单）
    const saved = async () => stale() || idle() || (await settle(true).catch(() => false));
    let s = got || null, t = swList().find((x) => x.o === o) || { o };
    if (s) putList(upsert(swList(), { o, rt: s.refreshToken || '', nick: t.nick || s.user.nick || '', mail: s.user.email || '', pw: s.user.gzPassword ? 1 : 0 }));   // 登上了却没换成（断网）：凭证先留着，下次点一下就行
    if (!(await saved())) return frozen || choosing ? 'busy' : 'net';
    if (isA && !s) {
      if (!t.rt) return 'login';
      const r = await renew(t.rt);
      if (r.s === 401) { putList(upsert(swList(), { o, rt: '' })); return 'login'; }
      if (r.s !== 200 || !r.j.token || !r.j.user || 'a:' + r.j.user.accountId !== o) return 'net';
      s = r.j;
      putList(upsert(swList(), { o, rt: s.refreshToken || t.rt, mail: s.user.email || '', pw: s.user.gzPassword ? 1 : 0 }));   // 旧票已经作废：新的马上写回
    }
    const g = await post(URL + '?action=get', isA ? { was: wasOf() } : {}, Object.assign({ 'X-Device-Id': id }, isA ? { Authorization: 'Bearer ' + s.token } : {}));
    if (g.s !== 200 || !g.j.ok || (g.j.owner === 'account') !== isA) return 'net';
    // 等的时候又存了别的 / 票正在换：都等它落定
    for (let i = 0; ; i++) {
      await A.idle();
      if (owner() !== me || frozen || choosing) return 'busy';
      if (stale() || idle() || upToDate()) break;
      if (i > 3 || !(await saved())) return 'net';
    }
    // ── 从这里到刷新不再等任何东西 ──
    const m0 = meta(), was = stale(), u0 = user(), hd = isA ? holdGet(o) : null, useH = !!hd, sv = g.j.save;
    t = swList().find((x) => x.o === o) || t;
    const nick = isA && !t.gid ? guestNick(o) : t.nick || guestNick(o);   // 这个账号还没玩过拱猪：先叫「游客xxxxxx」（会请他起名字），别拿邮箱前缀当名字
    const data = useH ? hd.data : sv && sv.data ? sv.data : Object.assign({ [ACCT]: JSON.stringify({ entry: isA ? 'acct' : 'guest' }) }, { [NICK]: nick, 'gz.profile.v1': JSON.stringify({ nick, avatar: t.av || 'guest' }) });
    if (t.gid && !data[GID]) data[GID] = t.gid;   // 一盘没打的号，存档里可能还没记拱猪号：清单里记着的就是它自己的
    const m1 = useH ? { owner: o, rev: hd.rev, hash: hd.hash, pk: hd.pk, sent: hd.sent } : sv && sv.data ? { owner: o, rev: sv.rev, hash: hashOf(sv.data), pk: progKey(sv.data) } : { owner: o, rev: 0, hash: '' };
    const room = rooms(), rt0 = u0 && A.getRefreshToken ? A.getRefreshToken() || '' : '';
    let l = swList();
    if (u0) l = upsert(l, Object.assign({ o: me, rt: rt0, room }, face()));
    else if (was) l = upsert(l, Object.assign({ o: was, rt: '', room }, { gid: ls.get(GID) || '', nick: ls.get(NICK) || '', av: J(ls.get('gz.profile.v1'), {}).avatar || '' }));
    else if ((!idle() || ls.get(GID)) && !m0.reset) l = upsert(l, Object.assign({ o: me, room }, face()));
    l = upsert(l, { o, rt: '', room: null });   // 换过去以后，凭证在 site.auth 里轮换，这里不留旧的
    const mig = !isA ? '' : u0 || was ? ls.get(MIG) : m0.reset ? '1' : '0';
    loop0();
    clearTimeout(timer); timer = 0; clearTimeout(syncT); firstDirty = 0;
    ls.set(SWAP, String(Date.now()));   // 另开着的标签页：看到就停手、刷新
    apply(data, null, m1, { pre: () => {   // 过期那个账号没存上的几盘，apply 会先留在这台设备上：他登回来再接上
      if (useH) holdDel(o);
      [MV, HT, 'gzacct.granted', SHADOW].forEach((k) => ls.del(k));
      try { const u = new root.URL(location.href); u.searchParams.delete(HX); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (_) { /* */ }
      document.cookie = HX + '=; max-age=0; path=/toolbox/gongzhu/';
      putList(l);
      ROOM.forEach((k, i) => { const v = t.room && t.room[i]; if (v) ls.set(k, v); else ls.del(k); });
      loggingOut = true;
      A.swapSession(isA ? s : null, id);
      if (mig) ls.set(MIG, mig); else ls.del(MIG);
      const nk = data[NICK] || profNick(data) || nick; if (nk) ls.set('gs.nick.v1', nk);
      memoSet(isA ? 'a' : 'd.' + id);
      try { sessionStorage.setItem('gzacct.swok', '1'); } catch (_) { /* */ }
    } });
    return frozen ? 'ok' : 'net';   // 手机存满了，写不进去：原样没动
  }
  // 从清单里移除：账号的凭证顺手吊销
  function swDrop(o) {
    const x = swList().find((y) => y.o === o);
    if (!x || o === owner()) return;
    putList(swList().filter((y) => y.o !== o));
    if (x.rt) renew(x.rt).then((r) => { if (r.s === 200 && r.j.token) return post(AUTH_URL + '?action=logout', {}, { Authorization: 'Bearer ' + r.j.token }); }).catch(() => {});
  }
  const swApi = {
    list: () => { note(); const me = owner(), was = !user() && (meta().owner || '').startsWith('a:') ? meta().owner : ''; return [Object.assign({ o: me, now: 1, guest: !user() }, face())].concat(swList().filter((x) => x.o !== me && x.o !== was).map((x) => ({ o: x.o, gid: x.gid, nick: x.nick, av: x.av, mail: x.mail, pw: x.pw, guest: x.o.startsWith('d:'), ready: x.o.startsWith('d:') || !!x.rt }))); },
    to: swapTo, drop: swDrop,
    out: () => { askOut(); const b = [...document.querySelectorAll('.gzac-m [data-go]')].pop(); if (b) b.click(); },   // 接着退出（上一次点了，正赶上页面刷新）
    // 登录框里登上的账号不直接用，交给 swapTo 整个换过去；cb(结果, 账号)
    login: (cb) => { const A = Auth(); if (A) A.takeover = async (d) => { A.takeover = null; const o = 'a:' + d.user.accountId; if (cb.start) cb.start(o, d.user); const r = await swapTo(o, d); cb.end(r, o); return r === 'ok' ? new Promise(() => {}) : { ok: r === 'same', error: 'network' }; }; },
    off: () => { const A = Auth(); if (A) A.takeover = null; },
  };
  // 别的标签页换了账号：这一页手里还是上一个账号的，马上停笔、刷新
  // 退出账号分两步：那边开始退（OUT）→ 只停笔；退完了（SWAP）→ 刷新。早刷新的话登录还没退掉，又会把账号的进度拉回来；那边半路被关掉就等 8 秒自己刷新
  let swT = 0;
  /* 这一页正坐在联机房里：座位（凭证）跟着原来那个号收进清单了，网址里却还挂着房号，刷新完新换上的号会自己坐进去、房里凭空多一个人（第十四轮）→
   * 座位已经不在手上的先把房号拿掉，刷新完停在主页面；座位还在手上的（游客登录自己的账号）照旧接回房间 */
  const again = () => {
    try {
      const u = new root.URL(location.href), c = u.searchParams.get('room');
      if (c && !root.GZ_JOINING && (J(ls.get(ROOM[0]), null) || {}).code !== c) { u.searchParams.delete('room'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
    } catch (_) { /* */ }
    location.reload();
  };
  root.addEventListener('storage', (e) => {
    if ((e.key !== SWAP && e.key !== OUT) || !e.newValue || (frozen && !swT)) return;
    frozen = true; loggingOut = true; clearTimeout(timer); clearTimeout(syncT); clearTimeout(swT);
    swT = setTimeout(again, e.key === OUT ? 8000 : 200);
  });
  // 离开网页再按「返回」回来：浏览器（苹果、微信都会）把原来那一页整个冻住再解冻，冻着的时候收不到上面这个通知。
  // 中间在别处换了账号 / 花了猪币 / 打完了这一盘 → 这一页手里全是旧的，停笔、刷新；什么都没变就原样接着用（2026-12-26 刁钻测试第四轮）
  const stamp = () => (ls.get(SWAP) || '') + '|' + hashOf(snapshot());
  let left = '';
  root.addEventListener('pagehide', () => { left = stamp(); });
  root.addEventListener('pageshow', (e) => {
    if (!e.persisted || !left || frozen || left === stamp()) return;
    frozen = true; loggingOut = true; clearTimeout(timer); clearTimeout(syncT);
    again();
  });

  // ── 启动 ──
  function cover() { const c = document.getElementById('gzCover'); return c && !c.hidden && document.querySelector('.gz-app.is-cover'); }
  let lastG = -1, homeSeen = false;   // homeSeen：这次打开，主页面已经露出来过（不是还在加载页上）
  function onCover() {
    if (!cover()) return;
    if (!homeSeen) homeSeen = !!document.querySelector('#gzCover .gz-cover-btns[data-cover-step="main"]:not([hidden])');
    if (homeQ.length && !away()) { const q = homeQ; homeQ = []; setTimeout(() => q.forEach((f) => f()), 500); }
    if (waitHome) { waitHome = false; setTimeout(() => sync(), 0); }   // 打牌时压着的对账：回主页面了再做
    const g = summary(snapshot()).g;
    if (lastG >= 0 && g > lastG) setTimeout(() => { if (!cover()) return; if (g >= 2) askHome(); }, 900);   // 2026-12-17：游客名 + 开局二选一代替「打完 3 盘提醒登录」
    lastG = g;
  }

  // 点房间链接直接入座要等这两件事（gongzhu.js bootDirect）：who = 这台设备是谁认清楚了（票 / 清过存档的接回原设备号），synced = 打开后第一次对账做完了
  /* 本机是空的、但知道有进度要拿回来（在浏览器打开、桌面图标第一次打开、网页存档被清过、登录着却没有存档）：gongzhu.js 停在加载页上等，最多 12 秒。
   * 原来 1 秒就露出主页面，网慢时先是 10,000 猪币、0 盘，像变成了新手号，几秒后才刷新回来（2026-12-27 刁钻测试第二十八轮）
   * 1 = 刚打开，还没弄清有没有；2 = 正在拿；0 = 没有要拿的 / 拿完了 */
  const BRING = 'gzacct.bring';
  let bring = fresh(snapshot()) ? 1 : 0;
  let whoDone, syncedDone;
  const who = new Promise((r) => { whoDone = r; }), firstSync = new Promise((r) => { syncedDone = r; });

  async function boot() {
    // 2026-12-21 第二轮模拟查出：没登录、全站设备号却还是账号 id（a_…，以前退出时没还原）→ owner() 为空，进度一直没备份。
    // 换回登录前的设备号；没有就给这台设备起一个新的（只影响备份用的设备号，本机进度不动）
    if (!user() && did().startsWith('a_')) {
      const anon = ls.get('gs.did.anon.v1');
      ls.set('gs.did.v1', anon && DID.test(anon) ? anon : 'gz-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    }
    // 链接 / cookie 里带着票（只有开了预览的那边才会发票）→ 这边也算开了预览，接上
    let handed = false;
    if (HAND || /[?&]gzx=/.test(location.search) || /(?:^|;\s*)gzx=/.test(document.cookie) || ses(HW)) {
      if (await handIn().catch(() => false)) { HAND = true; handed = true; }
    }
    const old = !handed && await recall().catch(() => false);   // 2026-12-18：网页存档被清空 → 按记下的设备号接回服务器上的备份
    if (bring) bring = handed || old || ses(BRING) || (user() && meta().owner !== owner()) ? 2 : 0;
    ses(BRING, bring ? '1' : null);   // 拿回来之前记着：等的时候刷新了，接着在加载页上等（2026-12-27 刁钻测试第三十轮）
    whoDone();
    wrapSetNick();
    ready = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist(); }).catch(() => {}); } catch (_) { /* */ }
    // 登录 / 退出：setSession 先发通知、再把全站身份换成账号——这一刻 gs.nick.v1 还是登录前的名字
    let prev = owner();
    const A = Auth();
    if (A && A.onChange) A.onChange(() => {
      if (loggingOut) return;
      const now = owner();
      // 在另一个标签页退出的，这一页不知道：登回同一个账号也要对账，不然那之后打的几盘要等下次打开才存上（2026-12-27 刁钻测试第二十五轮）
      if (now === prev && now !== slipped) { paintCard(); return; }
      slipped = '';
      const ov = document.getElementById('sa-overlay'), gone = typeof A.late === 'boolean' ? A.late : !!ov && !ov.classList.contains('open');   // 拱猪号登录是先关框再换人的，关之前记在 A.late（gongzhu-id-pv.js）
      A.late = null; lateIn = gone && !atHome() ? now : '';
      const wasGuest = prev.startsWith('d:');
      if (wasGuest && now.startsWith('a:') && !atHome()) try { sessionStorage.setItem(SINCE, JSON.stringify({ o: now, t: Date.now() })); } catch (_) { /* */ }
      const nick = ls.get(NICK) || profNick() || ls.get('gs.nick.v1');
      // 登录这一刻（全站身份还没换成账号）：游客还没来得及自动保存的改动先存到游客号下，选账号那份时游客进度才完整
      let flushed = Promise.resolve();
      if (wasGuest && now.startsWith('a:')) {
        const gm = meta(), data = snapshot(), gdid = prev.slice(2);
        if (gm.owner === prev && hashOf(data) !== gm.hash && !fresh(data)) {
          clearTimeout(timer); timer = 0; firstDirty = 0;
          flushed = flushGuest(gdid, gm, data).then((x) => { if (x && x.more) crowd = gdid; });
        }
      }
      prev = now;
      if (now.startsWith('a:')) { loop0(); ls.del(LOST); relogin = false; document.querySelectorAll('.gzac-m[data-relogin]').forEach((x) => x.remove()); setEntry('acct'); paintEntry();
        if (nick) setTimeout(() => { if (user()) ls.set('gs.nick.v1', ls.get(NICK) || nick); }, 0);   // 登录那一下全站昵称被换成账号昵称：马上换回来，不等网络
        const got = flushed.then(() => sync(wasGuest ? nick || '' : null)); got.then(keepTicket);
        if (root.GZ_HOLD && atHome() && fresh(snapshot())) { bring = 2; const end = () => { bring = 0; }; got.then(end, end); root.GZ_HOLD(got); } }   // 备着的票换成这个账号的
      else { const n = ls.get(NICK); setTimeout(() => { if (n) ls.set('gs.nick.v1', n); sync(); }, 0); }   // 2026-12-18：不清 meta——登录掉了 sync 会认出这是账号的进度、请他重新登录
      paintCard(); paintGuest();
    });
    const first = sync();
    first.then(() => { bring = 0; if (!state.err) ses(BRING, null); }, () => { bring = 0; });
    if (FL) FL.hold(first, bring ? 13000 : 6000);   // 第一次对账没回来前，后面的都先等着（断网最多等 6 秒；有进度要拿回来的，跟着加载页等）
    first.then(() => { if (!frozen) { syncedDone(); note(); memoList(); } });   // frozen = 换了存档、马上要刷新页面
    first.then(keepTicket);
    setInterval(keepTicket, 60000);
    if (INAPP) setInterval(() => { if (urlO && urlNick !== nickNow()) keepTicket(); }, 2000);   // 刚改了名字，地址栏里的票还写着旧名字，到浏览器那边问「接着「旧名字」玩？」，像是别人的号 → 名字变了马上换一张（2026-12-27 刁钻测试第三十七轮）
    reopenMe(flash);   // 先回到「我的」，奖励卡再盖上去
    const hello = () => {
      if (away()) { onHome(hello); return; }
      if (bring) { first.then(() => { if (!frozen) hello(); }); return; }   // 正在拿回来：别先弹「登录接着玩 / 当新号玩」
      try { sessionStorage.removeItem(WHOSE); } catch (_) { /* */ }
      if (whose && user() && root.GongzhuSw) { const show = () => root.GongzhuSw.open(); if (FL) FL.add({ id: 'whose', tier: 'who', ord: -1, show }); else show(); }
      try { mvNow = !!sessionStorage.getItem(MVASK) && !!ls.get(MV); sessionStorage.removeItem(MVASK); } catch (_) { /* */ }
      if ((relogin || mvNow) && !user()) askRelogin(); else homeOpened();
    };
    setTimeout(hello, 1200);
    new MutationObserver(() => { mountCard(); paintGid(); paintGuest(); paintOut(); paintEntry(); onCover(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    document.addEventListener('visibilitychange', () => { if (document.hidden && firstDirty) push({ hide: true }); });
    // 网络回来 / 切回页面：打开时没对上账的马上再对
    const again = () => { if (!document.hidden && state.err && !state.busy && !getting) { retryN = 0; if (meta().owner === owner() && synced1) push(); else sync(); } };
    root.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    document.addEventListener('visibilitychange', keepTicket);
    /* 2026-12-22 边界排查：同一个号两台设备轮流玩，切回来的那台手里还是旧的，签个到就跟那边撞上、弹「留哪一份」。
     * 切回页面时：本机改的都存上了、离打开 / 上次问过满 60 秒 → 悄悄问一下服务器，版本真变了，等人停在主页面、什么都没开着，才走平常的对账（换上、刷新一次）。
     * 没问到就算了，不重试、不标「没同步」；本机还有没存上的也不做，等下次切回来 */
    let askedAt = Date.now();
    const open1 = (but) => root.GZFlow.any(but);   // 弹窗、整页都算
    const clean = () => { const m = meta(); return !document.hidden && !frozen && !choosing && !loggingOut && !getting && !state.busy && !state.err && !firstDirty && !waitHome && m.owner === owner() && !m.reset && hashOf(snapshot()) === m.hash; };
    const idle = () => { const q = newer && newer.real && atHome() && soloSheet(); return (q ? !open1(q) : calm() && !open1()) && clean(); };   // 刚点开「单机」、还没开始，那边又真打过牌：也换，换完替他再打开
    let reT = 0, tried = [], newer = null;   // newer：问到服务器有更新的一份，等人回到主页面再换；real = 猪币、盘数动过，不只是改了设置
    const recheck = async (n) => {
      clearTimeout(reT);
      if (document.hidden) return;
      const o = owner(), again1 = (ms) => { reT = setTimeout(() => recheck(n + 1), ms); };
      // 这一页开着没动，人在百变小咪那边（另一页）换了账号、或者登录了：回来马上对账换过去。原来要等下次打开，中间打的都不备份，菜单里写着新账号、猪币却是旧账号的（2026-12-26 刁钻测试第八轮）
      // 换成的是没登录的号也一样；登录掉了（账号 → 没点过换人的游客）不算，那要请他重新登录（2026-12-27 刁钻测试第三十五轮）
      const mo = meta().owner || '';
      if (mo && mo !== o && (o.startsWith('a:') || mo.startsWith('d:') || ls.get('zm.acct.guest') === did())) {
        if (!atHome()) waitHome = true;   // 正打着牌：回主页面再换
        else if (frozen || choosing || loggingOut || getting || state.busy || !calm() || open1()) { if (n < 750) again1(400); } else sync();
        return;
      }
      if (newer && (newer.o !== o || (meta().rev || 0) >= newer.rev)) newer = null;
      // 锁屏时停在战绩页、菜单上的，回来照样先问好，关掉那页马上换（最多等 5 分钟）。原来开着东西就不问、8 秒后作罢：关掉接着打就跟别的手机撞上、弹「留哪一份」（2026-12-26 刁钻测试第三轮）
      if (newer) { if (idle()) { newer = null; sync(); } else if (n < 750) again1(400); return; }
      if (Date.now() - askedAt < 60000) return;
      if (!clean()) {   // 切走那一刻发出去的保存可能还没收到回执：等一下
        if (firstDirty && atHome() && !frozen && !choosing && !state.busy && !getting && meta().owner === o) push();   // 只是还没轮到自动保存的（刚要到拱猪号之类）：现在就存，服务器有更新的会当场说；干等 10 秒，人已经接着打了
        if (n < 3) again1(2000);
        return;
      }
      askedAt = Date.now();
      let r; try { r = await api('get'); } catch (_) { return; }
      const sv = r.status === 200 && r.j.ok && (r.j.owner === 'account') === o.startsWith('a:') && r.j.save;
      if (sv && sv.data && owner() === o && sv.rev > (meta().rev || 0)) { newer = { o, rev: sv.rev, real: progKey(sv.data) !== meta().pk }; recheck(n); }
      // 站长刚补发的：切回来就到账。原来只有存档变了才算「有新的」，补发的要等重开页面（2026-12-27 刁钻测试第二十六轮）。同一笔这一页只试一次
      else if (sv && owner() === o) {
        const got = J(ls.get('gzacct.granted'), []), g = (r.j.grants || []).filter((x) => x && !got.includes(x.id) && !tried.includes(x.id));
        if (g.length) { tried = tried.concat(g.map((x) => x.id)); newer = { o, rev: Infinity }; recheck(n); }
      }
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => recheck(0), 800); });
    /* 电脑上网页一直开着、窗口也看得见，人拿手机打了几盘再回来：没有「切回来」这一下，不会去问，接着打就跟手机撞上、弹「留哪一份」（2026-12-26 刁钻测试第十二轮）
     * → 停在主页面时，点回这个窗口、动一下鼠标、碰一下屏幕也算回来（同样满 60 秒才问一次） */
    let pokeAt = 0;
    const poke = () => { const t = Date.now(); if (t - askedAt < 60000 || Math.abs(t - pokeAt) < 5000 || document.hidden || newer || !atHome()) return; pokeAt = t; recheck(0); };
    root.addEventListener('focus', poke);
    ['pointermove', 'pointerdown', 'keydown'].forEach((k) => document.addEventListener(k, poke, { capture: true, passive: true }));
    root.addEventListener('pagehide', () => { if (firstDirty) push({ hide: true }); });
    // 预览：?gzacct=b,ask 进来直接弹登录提醒；,two 模拟「有两份进度」
    const q = (location.search.match(/[?&]gzacct=([^&]*)/) || [])[1] || '';
    if (/ask/.test(q)) setTimeout(() => askLogin(true), 1500);
    if (/home/.test(q)) setTimeout(homeGuide, 1500);
    if (/two/.test(q)) setTimeout(() => chooseDialog(snapshot(), { demo: 1, rev: 9, at: Date.now() - 3 * 3600e3, sum: { c: 58780, g: 54, la: Date.now() - 2 * 864e5, nick: '周旺仔爸爸', vip: Date.now() + 3 * 864e5, vt: 0 }, data: {} }, owner()), 1500);
    if (/flash-(\w+)/.test(q)) { try { sessionStorage.setItem(FLASH, JSON.stringify({ restored: { k: 'restored', c: 58780, acct: true }, gift: { k: 'gift', n: GIFT }, grant: { k: 'grant', n: 48780, vip: 4, why: '补回老号' } }[q.match(/flash-(\w+)/)[1]])); } catch (_) { /* */ } setTimeout(flash, 1500); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  // 样式
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.media = 'print'; css.fetchPriority = 'high';   // 下好了才生效，不然苹果手机上别的样式都等着它（见 gongzhu.js lateCss）
  css.onload = () => { css.sheet.media.mediaText = 'all'; };
  css.href = '/assets/css/gongzhu-acct-pv.css' + (root.GZ_BUILD ? '?v=' + root.GZ_BUILD : '');
  document.head.appendChild(css);
  root.GongzhuAcct = { sync, push, needGid, askLogin, login, lapsed, stray, homeGuide, who, synced: firstSync, going: () => frozen, bringing: () => !!bring, asGuest: () => { if (entryOn()) setEntry('guest'); }, sw: swApi };
})(window);
