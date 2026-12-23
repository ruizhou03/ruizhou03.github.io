/* 拱猪 · 商店 / 记牌器 / 加倍卡 / 会员 —— 由 gongzhu.js loadShopPv 加载（2026-12-13 上线默认开，?gzshop=0 关）
 *
 * 方案（用户 2026-12-12 基本同意，先看预览再定上不上线）：
 *   记牌器：单机一局一买一用，入门 / 普通 100、高手 300；这一局里随时能买，也能在每局结算页预约下一局。样子见下面「记牌器」一节（第二版：桌心左下角小牌板，不遮牌）。
 *   加倍卡：这一盘最后输赢 ×2（输了也 ×2，入场费不翻），开局单里开，普通每 3 局 200、高手每 3 局 300；入门场不卖。牌桌上我名字旁一枚 ×2 小印。
 *   商店：主页「新手教程 / 设置」旁加「商店」，「我的」右上「兑换」左边加「商店」。上面会员（3 万 / 30 天），下面外观（牌背 / 桌布 / 头像框），点一款上面小牌桌当场换上看。
 * 2026-12-13 用户说上线：gongzhu.js 默认加载（?gzshop=0 关）。一律扣真猪币（gongzhu-me-pv.js pay），存档换成 gz.shop.v1（预览时 gz.shop.pv 里的假账作废）；
 * 加倍卡 = gongzhu.js 里 match.x2：每局分 + 名次奖 ×2。只管单机。
 * 联机（2026-12-13 用户）：记牌器是房间规则 rules.counter（大厅里房主开 / 关、大家重新准备），开了全桌都有同一个「正」字气泡，不花猪币；加倍卡、道具卡联机不出现。
 */
(function (root) {
  'use strict';
  const KEY = 'gz.shop.v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return null; } };   // null = 存着的读不懂
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const SUIT = ['♠', '♥', '♦', '♣'], RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const RED = (s) => s === 1 || s === 2;
  const PIG = 10, SHEEP = 2 * 13 + 9, DBL = 3 * 13 + 8;

  // 记牌器图标：一张牌上画「正」字（同百变小咪）
  const CTR_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="2.5" width="15" height="19" rx="2.2" fill="#fffdf8" stroke="currentColor" stroke-width="1.5"/><g stroke="#b4392c" stroke-width="1.7" stroke-linecap="round"><path d="M8.2 7h7.6M12 7v10.3M12 11.8h3.2M8.8 11.2v6.1M7.6 17.3h8.8"/></g></svg>';
  const X2_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="#fbf6ec" stroke="#b4392c" stroke-width="1.8" transform="rotate(-8 12 12)"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="700" fill="#b4392c" font-family="Georgia,serif" transform="rotate(-8 12 12)">×2</text></svg>';
  const BACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PROPS_IC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="4" y="8" width="16" height="11.5" rx="2"/><path d="M9 8V6.2A1.2 1.2 0 0 1 10.2 5h3.6A1.2 1.2 0 0 1 15 6.2V8M4 12.5h16"/><path d="M10.5 12.5v2h3v-2"/></svg>';
  const BAG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 8.5h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 10V7a3 3 0 0 1 6 0v3" stroke-linecap="round"/></svg>';
  const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17.5 3 8l5 4 4-6.5 4 6.5 5-4-1 9.5z" fill="#e3b64a" stroke="#8a6a2a" stroke-width="1.3" stroke-linejoin="round"/><path d="M4.5 19.5h15" stroke="#8a6a2a" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const PERK_IC = {
    ctr: CTR_IC.replace('currentColor', '#1d1b18'),
    x2: X2_IC,
    // 补签：日历 + 红「+」（和签到的日历 + 红勾成对；2026-12-14 用户嫌旧的回转箭头不好看，说上线后默认，?gzic=0 回旧）
    mk: !/[?&]gzic=0/.test(location.search)
      ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke-linecap="round"/><path d="M12 12.4v5.6M9.2 15.2h5.6" stroke="#b4392c" stroke-width="1.9" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke-linecap="round"/><path d="M15 16.2a3.2 3.2 0 1 1-.9-3.1" stroke="#b4392c" stroke-width="1.7" stroke-linecap="round"/><path d="m14.6 11.2-.2 2.3 2.3-.1" stroke="#b4392c" stroke-width="1.7" stroke-linecap="round"/></svg>',
    gold: CROWN,
    sg: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke-linecap="round"/><path d="m9 15 2 2 4-4" stroke="#b4392c" stroke-width="1.9" stroke-linecap="round"/></svg>',
    tk: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V2.8h6V4" stroke-linecap="round"/><path d="m8.5 10.5 1.6 1.6 3-3M8.5 16.2h7" stroke="#b4392c" stroke-width="1.8" stroke-linecap="round"/></svg>',
    lk: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="6" y="3.5" width="12" height="17" rx="2"/><rect x="8.3" y="5.8" width="7.4" height="12.4" rx="1" stroke="#a9802f" stroke-width="1.1"/><ellipse cx="12" cy="12" rx="2.6" ry="1.9" stroke="#b4392c" stroke-width="1.4"/><path d="M11.1 11.6v.8M12.9 11.6v.8" stroke="#b4392c" stroke-width="1.3" stroke-linecap="round"/></svg>',
  };

  // ── 目录（价格是方案初值）── 会员专属款（价 -1）排第二、紧跟默认款（2026-12-14 用户）
  const CAT = {
    back: [['o', '酒红猪鼻', 0], ['vip', '墨金', -1], ['q', '墨绿', 10000], ['r', '藏青', 10000], ['s', '炭黑', 10000], ['t', '豆沙', 20000], ['v', '酒紫', 20000], ['n', '金猪鼻', 30000], ['p', '金猪头', 50000], ['g', '朱红金猪', 80000]],
    felt: [['paper', '宣纸', 0], ['vip', '香槟', -1], ['celadon', '青瓷', 10000], ['apricot', '杏黄', 10000], ['bamboo', '竹影', 20000], ['lilac', '雪青', 20000], ['ink', '水墨', 30000]],
    frame: [['none', '无', 0], ['vip', '会员金框', -1], ['gold', '金线', 20000], ['snout', '猪鼻', 30000], ['suits', '花色', 30000]],
  };
  const TAB_NAME = { back: '牌背', felt: '桌布', frame: '头像框' };
  const FELT = {
    paper: { bg: '#f3eee3' },
    celadon: { bg: '#dfe9e1', pat: 'radial-gradient(circle at 20% 25%, rgba(255,255,255,.35), transparent 40%), radial-gradient(circle at 80% 75%, rgba(255,255,255,.28), transparent 38%)' },
    apricot: { bg: '#f4e6c8' },
    bamboo: { bg: '#e4ead8', pat: 'repeating-linear-gradient(90deg, rgba(111,143,87,.10) 0 7px, transparent 7px 58px)' },
    lilac: { bg: '#e7e3ee' },
    // 会员专属桌布「香槟」：浅香槟底 + 极淡金色斜格（深色桌布会压住黑字头像，所以不做墨色）
    vip: { bg: '#f1e8d3', pat: 'repeating-linear-gradient(45deg, rgba(184,147,63,.09) 0 1px, transparent 1px 26px), repeating-linear-gradient(-45deg, rgba(184,147,63,.09) 0 1px, transparent 1px 26px)' },
    ink: { bg: '#ecebe6', pat: 'radial-gradient(ellipse at 15% 85%, rgba(29,27,24,.10), transparent 45%), radial-gradient(ellipse at 90% 10%, rgba(29,27,24,.07), transparent 40%)' },
  };
  const feltCss = (id) => { const f = FELT[id] || FELT.paper; return 'background-color:' + f.bg + ';background-image:' + (f.pat || 'none'); };
  /* 头像框（照百变小咪 zhamao-frames.js 的约定）：只画在头像外面一圈装饰带（viewBox 64，半径 26.2–33.6），不动、不画缺一段的弧；
   * 轮到谁 / 明牌转圈 / 托管这些状态圈一律画在框外面 */
  const ring = (r, c, w, extra) => '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"' + (extra || '') + '/>';
  const FRAME_SVG = {
    none: '',
    gold: ring(28.2, '#c9a96e', 2.6) + ring(31.6, '#c9a96e', 1),
    snout: ring(29, '#e7a3a8', 4) + '<g transform="translate(32 59)"><ellipse rx="7.2" ry="5.2" fill="#f2b8bc" stroke="#1d1b18" stroke-width="1.3"/><ellipse cx="-2.4" rx="1.2" ry="1.8" fill="#1d1b18"/><ellipse cx="2.4" rx="1.2" ry="1.8" fill="#1d1b18"/></g>',
    suits: ring(29.2, '#1d1b18', 1.2) + [['♠', 225, '#1d1b18'], ['♥', 315, '#b4392c'], ['♦', 45, '#b4392c'], ['♣', 135, '#1d1b18']].map(([s, a, c]) => { const x = 32 + Math.cos(a * Math.PI / 180) * 29.2, y = 32 + Math.sin(a * Math.PI / 180) * 29.2; return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.6" fill="#fffdf8" stroke="#1d1b18" stroke-width="1"/><text x="' + x.toFixed(1) + '" y="' + (y + 2.6).toFixed(1) + '" text-anchor="middle" font-size="7" fill="' + c + '">' + s + '</text>'; }).join(''),
    // 会员金框（2026-12-13 用户嫌皇冠廉价）：墨圈 + 金细双线，左右上下四颗小金菱，正下方一枚金圈猪鼻徽记（同会员卡）
    vip: '<defs><linearGradient id="gzshG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dc9b"/><stop offset=".5" stop-color="#c9a24a"/><stop offset="1" stop-color="#e6c983"/></linearGradient></defs>' +
      ring(29.6, '#1f1b17', 4.6) + ring(27.1, 'url(#gzshG)', 1) + ring(32.1, 'url(#gzshG)', 1) +
      [[32, 2.4], [32 - 29.6, 32], [32 + 29.6, 32]].map(([x, y]) => '<path d="M' + x + ' ' + (y - 2.6) + 'l2 2.6-2 2.6-2-2.6z" fill="#e6c983"/>').join('') +
      '<g transform="translate(32 61.2)"><circle r="5.4" fill="#1f1b17" stroke="url(#gzshG)" stroke-width="1"/><ellipse rx="3.1" ry="2.2" fill="none" stroke="#e6c983" stroke-width=".9"/><ellipse cx="-1.1" rx=".55" ry=".85" fill="#e6c983"/><ellipse cx="1.1" rx=".55" ry=".85" fill="#e6c983"/></g>',
  };
  const frameSvg = (id) => '<svg class="gzsh-frame" viewBox="0 0 64 64" aria-hidden="true">' + (FRAME_SVG[id] || '') + '</svg>';

  function create(api) {
    const d = load() || {}, str = JSON.stringify, FREE = { back: 'o', felt: 'paper', frame: 'none' };
    function norm() {
      d.own = d.own || {}; d.use = d.use || {};
      Object.keys(FREE).forEach((k) => { if (!Array.isArray(d.own[k])) d.own[k] = [FREE[k]]; d.use[k] = d.use[k] || FREE[k]; });
    }
    /* 2026-12-22 边界排查：开着两个标签页时，每页手里各有一份，后写的把整份盖回去——另一页刚买的会员 / 外观（或站长补发的会员）就没了。
     * 现在写之前先重读，别处改过的字段收进来，只写自己改过的（两边都改了：外观取并集，会员累计天数以存着的为准、vtick 会接着算）。
     * seen = 上次读到 / 写下时存着的样子 */
    let seen = load() || {};
    function pull() {
      const now = load();
      if (!now) return;
      new Set(Object.keys(now).concat(Object.keys(seen))).forEach((k) => {
        if (str(now[k]) === str(seen[k])) return;
        if (k === 'own' && d.own && now.own && str(d.own) !== str(seen.own)) Object.keys(FREE).forEach((c) => { d.own[c] = [...new Set((now.own[c] || []).concat(d.own[c] || []))]; });
        else if (k === 'vacc' || k === 'vlast' || str(d[k]) === str(seen[k])) { if (now[k] === undefined) delete d[k]; else d[k] = now[k]; }
      });
      seen = now; norm();
    }
    // 写完读回来对一下：手机存满时 setItem 会失败，返回 false
    function save() {
      pull();
      const t = str(d);
      try { localStorage.setItem(KEY, t); } catch (_) { /* 无痕 / 存满 */ }
      const ok = localStorage.getItem(KEY) === t;
      if (ok) seen = JSON.parse(t);
      return ok;
    }
    norm();
    delete d.x2next; delete d.ctrNext;   // 老版本留下的「下一盘要扣」，见下面 want
    save();
    const coin = () => (api.me() && api.me().COIN) || '';
    const bal = () => (api.me() && api.me().coins ? api.me().coins() : 0);   // 上线（2026-12-13）：一律真猪币，不再有预览账
    /* 花猪币只走这里（2026-12-22 边界排查）：按这一刻的余额算，货（give 改 d）先记上、再扣钱，两样都真写进去了才算成；
     * 有一样没写进去就都退回原样、说一声，不演「买到了」 */
    function deal(p, why, give, quiet) {
      pull();
      if (p > bal()) return false;
      const was = str(d);
      give();
      if (save() && (!(p > 0) || api.me().pay(-p, why) !== false)) return true;
      Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, JSON.parse(was)); save();
      if (!quiet && window.GZ_NOTICE) window.GZ_NOTICE({ kind: 'say', title: '未能保存', note: '手机空间不足' });
      return false;
    }
    const vipOn = () => !!(d.vip && d.vip > Date.now());
    vipNow = vipOn;
    /* ?gzvp=b（2026-12-13 预览，用户：会员每天有特定福利、签到任务乘系数、商店打折）：会员签到 ×1.5、任务 ×1.2（gongzhu-me-pv.js 发），
     * 商店外观 9 折（乘完不取整；记牌器 / 加倍卡已有每日免费额度、续费已有档位价，不再打折） */
    const GZVP = !/[?&]gzvp=0/.test(location.search), VP_OFF = 0.9;   // 2026-12-13 用户说上线：默认开，?gzvp=0 回旧
    const disc = () => GZVP && vipOn();
    /* ?gzvt=b 会员资历（2026-12-13 用户同意的折中）：只看累计当会员的天数（开通、续费都算，断了不清零、只是暂停累计），
     * 0–89 天金卡、90–179 天铂金卡、180 天起黑金卡。只变外观（卡面、名字后的签、头像金边），外加记牌器每天免费 3 → 5 → 8 局；签到 / 任务倍数不随档变。
     * 累计：d.vacc（毫秒）+ d.vlast（上次结算到哪），vtick() 把 [vlast, 现在] 与会员期重叠的部分加进去；改 d.vip 之前一定先 vtick() */
    const GZVT = !/[?&]gzvt=0/.test(location.search);   // 2026-12-13 用户说上线：默认开，?gzvt=0 回旧
    const VT = [[0, '金卡'], [90, '铂金卡'], [180, '黑金卡']], VT_CTR = [3, 5, 8];   // 2026-12-13 用户：10 局太多，金卡 3、铂金 5、黑金 8
    function vtick() {
      const now = Date.now();
      if (d.vlast == null) { d.vlast = d.vsince || now; d.vacc = 0; }
      if (d.vip && d.vlast < d.vip) d.vacc = (d.vacc || 0) + Math.max(0, Math.min(now, d.vip) - d.vlast);
      d.vlast = now;
    }
    const vdays = () => { vtick(); return Math.floor((d.vacc || 0) / 864e5) + 1; };
    // 会员一共花了多少猪币（12-13 起记 d.vpay；更早开过的按累计天数每 30 天 30,000 估）
    const vpaid = () => d.vpay || Math.ceil(vdays() / 30) * 30000;
    const vtier = () => (!GZVT ? 0 : vdays() >= 180 ? 2 : vdays() >= 90 ? 1 : 0);
    const ctrCap = () => (GZVT ? VT_CTR[vtier()] : 10);
    // 各档倍数 / 折扣
    const VT_RATE = [{ sg: 1.2, tk: 1.2, off: 0.95 }, { sg: 1.3, tk: 1.3, off: 0.9 }, { sg: 1.5, tk: 1.5, off: 0.85 }];
    // 2026-12-14 用户定：签到、每日任务（含看视频领）都按档 金卡 ×1.2 / 铂金 ×1.3 / 黑金 ×1.5
    // 2026-12-13 用户（别小气）：签到 / 任务各档一样 ×1.5 / ×1.2；商店 95 / 9 / 85 折（黑金我选 85，不到 8 折）；加倍卡每天 1 / 2 / 3 张
    const VT_X2 = [1, 2, 3];
    const x2Cap = () => (GZVT ? VT_X2[vtier()] : 1);
    const VT_MK = [1, 1, 1];   // 每天能补签几天：三档会员和普通玩家一样都是 1 天，会员只是免广告（2026-12-23 用户定；之前写过不限次、2 天）
    const mkCap = () => (GZVT ? VT_MK[vtier()] : VT_MK[0]);
    mkCapNow = mkCap;
    const x2N = () => { const t = new Date().toDateString(), v = d.vipX2; return !v ? 0 : typeof v === 'string' ? (v === t ? 1 : 0) : v.d === t ? v.n : 0; };
    const x2Free = () => vipOn() && x2N() < x2Cap();
    const rate = () => (GZVT ? VT_RATE[vtier()] : { sg: 1.2, tk: 1.2, off: VP_OFF });
    const offTxt = (o) => { const n = Math.round(o * 100); return (n % 10 ? n : n / 10) + ' 折'; };
    rateNow = rate;
    const costOf = (p) => (p > 0 && disc() ? Math.round(p * rate().off) : p);
    /* 会员账本（会员中心「本月为你省下」）：按月记，免费记牌器 / 免费加倍卡 按原价算省下的，补签只记次数（省的是看视频），续费记比原价少付的 */
    const monthKey = () => { const t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1); };
    function note(kind, saved) {
      pull();
      const k = monthKey();
      if (!d.vlog || d.vlog.m !== k) d.vlog = { m: k, ctr: 0, ctrS: 0, x2: 0, x2S: 0, mk: 0, rn: 0, rnS: 0, bn: 0, bnS: 0, dc: 0, dcS: 0 };
      d.vlog[kind] = (d.vlog[kind] || 0) + 1;
      if (!(kind + 'S' in d.vlog) && /^(sg|tk|dc)$/.test(kind)) d.vlog[kind + 'S'] = 0;
      if (kind + 'S' in d.vlog) d.vlog[kind + 'S'] += saved || 0;
      d.vtot = (d.vtot || 0) + (saved || 0);
      save();
      // 2026-12-14 用户：领完任务进会员中心要马上看到加了多少 → 会员中心开着（垫在「我的」底下）也当场重画
      if (vc && !vc.__fly) paintVc();
    }
    noteNow = note;
    if (GZVT) { vtick(); save(); }
    const tierOf = (m) => (m && m.econ && m.econ.tier) || 'normal';

    // ── 外观套到牌桌上 ──
    function applyLooks() {
      const h = document.documentElement;
      [...h.classList].filter((c) => /^gzk-/.test(c)).forEach((c) => h.classList.remove(c));
      // 会员专属外观：会员到期了自动换回默认（不删，续上会员又回来）
      h.classList.add('gzk-' + (d.use.back === 'vip' && !vipOn() ? 'o' : d.use.back));
      const t = document.getElementById('gzTable');
      if (t) t.style.cssText += ';' + feltCss(d.use.felt === 'vip' && !vipOn() ? 'paper' : d.use.felt);
      h.classList.toggle('gzsh-vip', vipOn());
      h.classList.toggle('gzsh-vt1', vipOn() && vtier() === 1); h.classList.toggle('gzsh-vt2', vipOn() && vtier() === 2);
    }
    applyLooks();
    // 会员在页面开着时到期 / 升档，或者另一个标签页刚买了东西：外观、入口、开着的商店和会员中心都跟着换（2026-12-22 边界排查）
    const vipSt = () => (vipOn() ? 1 + vtier() : 0);
    let vipWas = vipSt();
    function relook() {
      vipWas = vipSt(); applyLooks(); addEntries();
      if (shop && !shop.__fly) paintShop();
      if (vc && !vc.__fly) paintVc();
    }
    addEventListener('storage', (e) => { if (e.key === KEY || e.key == null) { pull(); relook(); } });

    // 牌背缩略图：临时换一下 html 上的牌背类，读出那款牌背的底图（同步做完，不会闪）
    const backImg = {};
    function grabBacks() {
      const h = document.documentElement, keep = [...h.classList].filter((c) => /^gzk-/.test(c));
      const probe = document.createElement('span'); probe.className = 'gz-back'; probe.style.cssText = 'position:fixed;left:-99px;top:0';
      document.body.appendChild(probe);
      CAT.back.forEach(([id]) => {
        keep.forEach((c) => h.classList.remove(c)); [...h.classList].filter((c) => /^gzk-/.test(c)).forEach((c) => h.classList.remove(c));
        h.classList.add('gzk-' + id);
        backImg[id] = getComputedStyle(probe).backgroundImage;
        h.classList.remove('gzk-' + id);
      });
      keep.forEach((c) => h.classList.add(c));
      probe.remove();
    }
    const backHtml = (id, cls) => '<i class="gzsh-bk ' + (cls || '') + '" style="background-image:' + (backImg[id] || 'none').replace(/"/g, '&quot;') + '"></i>';

    // ═════ 记牌器 ═════
    /* 第三版（2026-12-12 用户）：局中不能买（照斗地主），只在开局前选——开局单「记牌器」开关（这一盘第 1 局起）、每局结算页「下一局用记牌器」开关（沿用上一局的选择）。
     * 每局发完牌扣一次；猪币不够时道具小卡整张灰掉，不让开，所以局中永远不会出现补钱。局中不显示余额（结算页已有）。
     * 样子：桌心左下角（四张出的牌摆成菱形，角上永远空），四排小牌面——每排一门花色里别人手里还剩的牌（出过的、我手里的都不画），
     * 和吃牌区同一种小牌；猪 / 羊 / 变压器本来就有自己的画，一眼认得。放不下按「我出的牌左边 / 左家出的牌下面」现量缩小。 */
    const roundKey = (m) => (m && m.roundNo ? (m.online ? 'n' + (m.matchNo || 0) : m.seed || 0) + ':' + m.roundNo : '');   // 结算时 match.round 已清空，只看第几局
    function ctrOn(m) { return !!(m && d.ctr && d.ctr.k === roundKey(m)); }
    function ctrFree() { if (!vipOn()) return false; const t = new Date().toDateString(); return !d.vipCtr || d.vipCtr.d !== t || d.vipCtr.n < ctrCap(); }
    const ctrPriceT = (tier) => (ctrFree() ? 0 : tier === 'hard' ? 300 : 100);
    function charge(m) {
      pull();
      const p = ctrPriceT(tierOf(m));   // 发牌时钱不够了（中途输了）：这局不开，不倒扣（deal 里看余额）
      return deal(p, '记牌器', () => {
        d.ctr = { k: roundKey(m) };
        if (vipOn() && p === 0) { const t = new Date().toDateString(); if (!d.vipCtr || d.vipCtr.d !== t) d.vipCtr = { d: t, n: 0 }; d.vipCtr.n++; note('ctr', tierOf(m) === 'hard' ? 300 : 100); }
      });
    }
    // 第四版（2026-12-13 用户：小牌像是另画的、圆角大）：直接用手牌那张真牌（同一套版式、同样大小），整块按比例缩小（zoom），不另起样式
    function boardHtml(r) {
      const mine = new Set(r.hands[0]);
      return '<div class="gzsh-cards">' + [0, 1, 3, 2].map((s) => {
        const left = []; for (let i = 0; i < 13; i++) { const c = s * 13 + i; if (!r.played[c] && !mine.has(c)) left.push(c); }
        return '<span class="gzsh-row">' + (left.length ? left.map((c) => api.cardHtml(c, 'gzsh-c')).join('') : '<i class="gzsh-empty">' + SUIT[s] + '</i>') + '</span>';
      }).join('') + '</div>';
    }
    let box = null, lastSig = '';
    function room() {
      const c = document.getElementById('gzCenter').getBoundingClientRect();
      const s0 = document.querySelector('.gz-slot-0').getBoundingClientRect(), s3 = document.querySelector('.gz-slot-3').getBoundingClientRect();
      const bt = box ? box.getBoundingClientRect().top : c.bottom;
      return { w: Math.max(80, s0.left - c.left - 12), h: Math.max(60, bt - 15 - s3.bottom - 8) };   // 气泡底在「正」字钮上面 15（尾巴）
    }
    /* 第八版（2026-12-13 用户）：「正」字钮挪到我那一栏——名字和「出牌」中间（跟头像同一行、上下居中），不再压在头像上面。
     * 名字太长、两者之间放不下（< 44px）时退回桌心左下角。「出牌」位置会动，每 250ms 重量一次 */
    function rootEl() { let e = document.getElementById('gzSeat0'); while (e && e !== document.body && getComputedStyle(e).position !== 'fixed') e = e.parentElement; return e || document.body; }
    function place() {
      if (!box || !box.isConnected) return;
      const root = box.parentElement.getBoundingClientRect(), c = document.getElementById('gzCenter').getBoundingClientRect();
      const nm = document.querySelector('#gzSeat0 .gz-name'), av = document.querySelector('#gzSeat0 .gz-avatar'), pb = document.getElementById('gzPlayBtn');
      let x, y;
      if (nm && av && pb && pb.offsetParent) {
        const a = nm.getBoundingClientRect(), v = av.getBoundingClientRect(), b = pb.getBoundingClientRect();
        const l = Math.max(a.right, (document.querySelector('#gzSeat0 .gzsh-x2') || nm).getBoundingClientRect().right);
        if (b.left - l >= 44) { x = (l + b.left) / 2 - 18; y = v.top + v.height / 2 - 18; }
      }
      if (x == null) { x = c.left + 6; y = c.bottom - 42; }
      const L = Math.round(x - root.left) + 'px', T = Math.round(y - root.top) + 'px';
      if (box.style.left !== L) box.style.left = L;
      if (box.style.top !== T) box.style.top = T;
      const pan = box.querySelector('.gzsh-pan'), pl = Math.round(c.left + 6 - x) + 'px';   // 气泡左边贴桌心左边
      if (pan.style.left !== pl) { pan.style.left = pl; sizePan(); tail(); }
    }
    function paint(m) {
      const center = document.getElementById('gzCenter');
      const playing = center && m && m.round && !m.tutorial && !m.demo && m.round.trickNo < 13;
      // 联机：记牌器是房间规则（rules.counter），不花猪币、全桌都有；单机才是道具
      const roomCtr = !!(playing && m.online && m.rules && m.rules.counter);
      if (playing && !m.online && d.pre && d.pre === roundKey(m) && !ctrOn(m)) { d.pre = ''; if (!charge(m)) save(); }
      // 2026-12-13 用户：明牌 / 不明牌那一段还没人出牌，记牌器先不出（还会被明牌键挡住）；明牌键收下去再出
      const exposing = !!(playing && ((m.exposing && m.exposing.length) || m.preplay));
      if (!playing || exposing || !(roomCtr || (!m.online && ctrOn(m)))) { dropGrid(center); if (box) { box.remove(); box = null; roomyTable(); } lastSig = ''; return; }
      if (CTRV) return paintGrid(m, center);
      const sig = [m.round.played.join(''), m.round.hands[0].length, innerWidth, innerHeight].join('|');
      if (box && box.isConnected && sig === lastSig) return;
      lastSig = sig;
      if (!box || !box.isConnected) {
        box = document.createElement('div'); box.className = 'gzsh-ctr'; box.setAttribute('aria-label', '记牌器'); rootEl().appendChild(box);
        box.innerHTML = '<div class="gzsh-pan"></div><button type="button" class="gzsh-btn" aria-label="记牌器">' + CTR_IC + '</button>';
        box.addEventListener('click', (e) => { e.stopPropagation(); d.ctrOpen = !box.classList.contains('is-open'); save(); box.classList.toggle('is-open', d.ctrOpen); roomyTable(); tail(); });
      }
      /* 第七版（2026-12-13 用户）：只留一个「正」字圆钮，点开 = 对话气泡（照菜单 / 说一句那种墨边气泡，尾巴尖指着「正」），再点收起；开着就一直开着（跨墩、跨局），点过记住。
       * 第九版（同日，用户问气泡会不会越缩越小）：气泡大小整盘固定——按「一排 13 张」的宽、四排的高定下 zoom 和宽度，牌少了只是里面空出来，框不缩，尾巴永远对着「正」。
       * 别人出一张，牌板里那张马上（≤250ms）往上一飘淡出，同排后面的牌顺势往左合拢（动画收的是它自己的右边距，正好抵掉它占的一格）；整排出完换成虚线空位淡入。 */
      const pan = box.querySelector('.gzsh-pan'), rk = roundKey(m) + '|' + innerWidth + 'x' + innerHeight;
      const left = new Set(); { const mine = new Set(m.round.hands[0]); for (let c = 0; c < 52; c++) if (!m.round.played[c] && !mine.has(c)) left.add(c); }
      place();
      if (box.__rk !== rk || !pan.querySelector('.gzsh-cards')) {
        box.__rk = rk;
        pan.innerHTML = boardHtml(m.round);
        layout(center);
      } else {
        pan.querySelectorAll('.gzsh-cards .gz-card').forEach((el) => {
          const c = +el.dataset.card; if (left.has(c) || el.__gone) return;
          el.__gone = 1;
          const row = el.parentElement, gone = () => {
            el.remove();
            if (!row.querySelector('.gz-card')) { const i = document.createElement('i'); i.className = 'gzsh-empty'; i.textContent = SUIT[Math.floor(c / 13)]; row.appendChild(i); i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); }
          };
          if (!el.animate || !box.classList.contains('is-open')) return gone();
          el.animate([{ opacity: 1, transform: 'none', marginRight: '0px' }, { opacity: 0, transform: 'translateY(-34px) scale(0.92)', marginRight: '-22px' }],
            { duration: 340, easing: 'cubic-bezier(.4, 0, .7, .4)', fill: 'forwards' }).onfinish = gone;
        });
      }
      place();
      tail();
    }
    /* ?gzctr=a|b|c（2026-12-23 用户：对局里的记牌器太丑，好好重新设计）：不要气泡、不要「正」钮，直接画在四家出的牌围着的那块空地上——
     * 量过各种手机，那里最少也有 206×114，永远空着，什么牌都不挡。每张牌的格子整局固定：还在别人手里的是实色，出过的 / 我手里的淡下去。
     *  a 印在桌面上：只有数字；轮到哪门，那一排亮、别的退后（桌心原来的大花色让给它）
     *  b 小牌墙：每张还在的牌是一枚小白牌，出掉就从墙上掉下来，留个浅坑
     *  c 跟着花色走：只摊开这一轮的花色（我领出时 = 我挑中的那张的花色），字最大；别的三门只写还剩几张，点一下也能看 */
    let CTRV = (/[?&]gzctr=([a-f])/.exec(location.search) || [])[1] || '';
    let grid = null, gridSig = '', focus = 0, pin = -1;
    function dropGrid(center) { if (grid) { grid.remove(); grid = null; gridSig = ''; } if (center) [...center.classList].forEach((c) => { if (/^gzct-/.test(c)) center.classList.remove(c); }); }
    const ART3 = {
      [PIG]: () => (window.GongzhuPig ? '<svg viewBox="0 0 140 122">' + GongzhuPig.small('awake') + '</svg>' : api.pig('awake')),
      [SHEEP]: () => (window.GongzhuSocial ? GongzhuSocial.SHEEP_HEAD || '' : ''),
      [DBL]: () => '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="none" stroke="currentColor" stroke-width="1.7"/><text x="12" y="16.6" text-anchor="middle" font-size="12.5" font-weight="700" font-family="GZ Num, Georgia, serif" fill="currentColor">×2</text></svg>',
    };
    function gridHtml() {
      const cell = (c) => '<b data-c="' + c + '"' + (ART3[c] ? ' class="is-art"' : c % 13 === 8 ? ' class="is-ten"' : '') + '>' + (ART3[c] ? ART3[c]() : api.rank(c % 13)) + '</b>';
      const rows = [0, 1, 3, 2].map((s) => '<div class="gzct-r' + (RED(s) ? ' is-red' : '') + '" data-s="' + s + '"><i>' + api.suit(s) + '</i>' + RANK.map((_, k) => cell(s * 13 + k)).join('') + '</div>').join('');
      if (CTRV !== 'c') return rows;
      return '<div class="gzct-line"></div><div class="gzct-tabs">' + [0, 1, 3, 2].map((s) => '<button type="button" class="' + (RED(s) ? 'is-red' : '') + '" data-t="' + s + '"><i>' + api.suit(s) + '</i><em></em></button>').join('') + '</div>';
    }
    // 四张出的牌围着的空地：左右家牌之间 × 对家牌下沿到我牌上沿
    function hole(center) {
      const q = (n) => center.querySelector('.gz-slot-' + n).getBoundingClientRect(), c = center.getBoundingClientRect();
      const a = q(3), b = q(1), t = q(2), d2 = q(0);
      return { x: (a.right + b.left) / 2 - c.left, y: (t.bottom + d2.top) / 2 - c.top, w: b.left - a.right, h: d2.top - t.bottom };
    }
    function paintGrid(m, center) {
      const mine = new Set(m.round.hands[0]), out = (c) => !m.round.played[c] && !mine.has(c);
      const o = hole(center), k = roundKey(m) + '|' + [o.x, o.y, o.w, o.h].map(Math.round).join();
      if (!grid || !grid.isConnected) { dropGrid(center); grid = document.createElement('div'); grid.className = 'gzct is-' + (/[def]/.test(CTRV) ? 'b is-' : '') + CTRV; grid.setAttribute('aria-label', '记牌器'); center.insertBefore(grid, center.querySelector('.gz-slot')); center.classList.add('gzct-on', 'gzct-' + CTRV); gridSig = ''; }
      if (gridSig !== k) {
        gridSig = k;
        const cw = Math.min(26, (o.w - 14) / (/[bdf]/.test(CTRV) ? 14.1 : 14.2)), rh = Math.min(cw * (/[bdf]/.test(CTRV) ? 1.75 : 1.62), (o.h - 8) / 4);
        grid.style.cssText = 'left:' + o.x.toFixed(1) + 'px;top:' + o.y.toFixed(1) + 'px;--cw:' + cw.toFixed(2) + 'px;--rh:' + rh.toFixed(2) + 'px;--ow:' + (o.w - 14).toFixed(0) + 'px;--oh:' + (o.h - 8).toFixed(0) + 'px;--fs:' + Math.max(21, Math.min(34, o.w / 9.6, (o.h - 40) / 3)).toFixed(1) + 'px';
        if (CTRV === 'e') {
          // 左家牌下面、右家牌下面两块空角：每门两行（2–8 / 9–A），格子固定；桌心一点不动
          const q = (n) => center.querySelector('.gz-slot-' + n).getBoundingClientRect(), c = center.getBoundingClientRect(), s0 = q(0), s3 = q(3);
          const w = s0.left - s3.left - 10, hh = c.bottom - s3.bottom - 10, cw2 = Math.min(26, w / 7.95), rh2 = Math.min(cw2 * 1.42, hh / 4.24);
          grid.style.cssText = 'left:' + (s3.left - c.left).toFixed(1) + 'px;right:' + (s3.left - c.left).toFixed(1) + 'px;top:' + (s3.bottom - c.top + 8 + Math.max(0, (hh - rh2 * 4.24) * 0.3)).toFixed(1) + 'px;--cw:' + cw2.toFixed(2) + 'px;--rh:' + rh2.toFixed(2) + 'px';
        }
        grid.innerHTML = gridHtml();
        grid.querySelectorAll('[data-c]').forEach((el) => el.classList.toggle('is-gone', !out(+el.dataset.c)));
        if (CTRV === 'c') grid.querySelectorAll('[data-t]').forEach((el) => el.addEventListener('click', (e) => { e.stopPropagation(); pin = +el.dataset.t; paintGrid(nowM, center); }));
      }
      if (CTRV === 'c') return paintLine(m, center, out);
      if (CTRV === 'e') return packRows(out);
      grid.querySelectorAll('[data-c]:not(.is-gone)').forEach((el) => { if (!out(+el.dataset.c)) el.classList.add('is-gone', 'is-going'); });
    }
    // e 版：出掉的那张往上一飘淡出，同一门后面的牌顺势靠拢
    function packRows(out) {
      grid.querySelectorAll('.gzct-r').forEach((row) => {
        const live = [...row.querySelectorAll('[data-c]:not(.is-gone)')], bye = live.filter((el) => !out(+el.dataset.c));
        if (!bye.length) return;
        const r0 = row.getBoundingClientRect(), at = new Map(live.map((el) => [el, el.getBoundingClientRect()]));
        bye.forEach((el) => {
          const r = at.get(el), g = el.cloneNode(true); el.classList.add('is-gone');
          if (!g.animate) return;
          g.removeAttribute('data-c'); g.dataset.g = el.dataset.c; g.style.cssText = 'position:absolute;left:' + (r.left - r0.left) + 'px;top:' + (r.top - r0.top) + 'px'; row.appendChild(g);
          g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).onfinish = () => g.remove();
        });
        live.forEach((el) => { if (el.classList.contains('is-gone') || !el.animate) return; const a = at.get(el), b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 0.5) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 300, delay: 140, fill: 'backwards', easing: 'cubic-bezier(.3,.7,.3,1)' }); });
      });
    }
    let nowM = null, trickKey = '';
    // c 版：看哪门 = 点过的 > 我挑中那张的花色 > 这一轮的花色 > 上一次看的
    function paintLine(m, center, out) {
      nowM = m;
      const le = center.querySelector('.gz-lead.on'), lead = le ? +le.dataset.suit : -1, sel = api.picked ? api.picked() : null;
      const tk = m.round.trickNo + ':' + lead + ':' + sel; if (tk !== trickKey) { trickKey = tk; pin = -1; }
      const f = pin >= 0 ? pin : sel != null && sel >= 0 ? Math.floor(sel / 13) : lead >= 0 ? lead : focus;
      focus = f;
      grid.classList.toggle('is-other', lead >= 0 && lead !== f);   // 看的不是这一轮的花色：桌心那个大花色先收起来，免得以为是它
      center.classList.toggle('gzct-other', lead >= 0 && lead !== f);
      [0, 1, 2, 3].forEach((s) => { const el = grid.querySelector('[data-t="' + s + '"]'); let n = 0; for (let i = 0; i < 13; i++) if (out(s * 13 + i)) n++; const e = el.querySelector('em'); if (e.textContent !== String(n)) e.textContent = n; el.classList.toggle('is-on', s === f); el.classList.toggle('is-none', !n); });
      const ln = grid.querySelector('.gzct-line'), cs = []; for (let i = 0; i < 13; i++) if (out(f * 13 + i)) cs.push(f * 13 + i);
      const sg = f + ':' + cs.join(); if (ln.dataset.k === sg) return;
      const same = ln.dataset.k && ln.dataset.k.split(':')[0] === String(f), was = new Map();
      ln.dataset.k = sg;
      if (same) ln.querySelectorAll('[data-n]').forEach((el) => { const r = el.getBoundingClientRect(); was.set(+el.dataset.n, [r.left, r.top, el]); });
      const wrap = cs.length > 7, per = wrap ? Math.ceil(cs.length / 2) : 7;
      const html = (a) => '<div>' + a.map((c) => '<b data-n="' + c + '"' + (ART3[c] ? ' class="is-art"' : '') + '>' + (ART3[c] ? ART3[c]() : api.rank(c % 13)) + '</b>').join('') + '</div>';
      ln.className = 'gzct-line' + (RED(f) ? ' is-red' : '') + (wrap ? ' is-two' : '');
      const old = ln.getBoundingClientRect(), gone = [...was].filter(([c]) => !cs.includes(c));
      ln.innerHTML = cs.length ? html(cs.slice(0, per)) + (wrap ? html(cs.slice(per)) : '') : '';
      if (!ln.animate) return;
      if (!same) { ln.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); return; }
      ln.querySelectorAll('[data-n]').forEach((el) => { const w = was.get(+el.dataset.n); if (!w) return; const r = el.getBoundingClientRect(); if (Math.abs(w[0] - r.left) + Math.abs(w[1] - r.top) > 0.5) el.animate([{ transform: 'translate(' + (w[0] - r.left) + 'px,' + (w[1] - r.top) + 'px)' }, { transform: 'none' }], { duration: 320, delay: 160, fill: 'backwards', easing: 'cubic-bezier(.3,.7,.3,1)' }); });
      gone.forEach(([, w]) => { const g = w[2]; delete g.dataset.n; g.style.cssText = 'position:absolute;left:' + (w[0] - old.left) + 'px;top:' + (w[1] - old.top) + 'px'; ln.appendChild(g); g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).onfinish = () => g.remove(); });
    }
    /* 第十版（2026-12-13 用户：打开时最好什么牌都不挡）：开着记牌器时，桌心那四张出的牌整体缩到 85%、挪到桌心右边那块摆成紧凑的菱形，
     * 左边空出来整条给记牌器气泡（从「正」往上开）。收起时出牌位滑回原位。只有右边连紧凑菱形都摆不下时，才退回「浮在桌面上」的老办法。
     * 气泡大小整盘固定：一排 13 张的宽（56 + 12×22）、四排的高（4×81 + 3×10）。 */
    const NW = 56 + 12 * 22, NH = 4 * 81 + 3 * 10, GAP = 8, K = 0.85;
    let baseTu = 0, baseTh = 0;
    function layout(center) {
      const cards = box.querySelector('.gzsh-cards');
      center.classList.remove('gzsh-roomy'); center.style.removeProperty('--tu'); center.style.removeProperty('--th');   // 量原尺寸
      const s0 = document.querySelector('.gz-slot-0');
      baseTu = s0.offsetWidth; baseTh = s0.offsetHeight;
      const c = center.getBoundingClientRect(), bt = box.getBoundingClientRect().top;
      const tu = baseTu * K, W = c.width;
      const availH = bt - 15 - c.top - 8 - 26.4;
      // 2026-12-13 用户试过「出牌区让位」嫌难看，回到第九版：角上放得下就照角上的大小，放不下就开大一点浮在桌面上。出牌区不动（roomyTable 留着但不再打开）
      const rm = room();
      let z = Math.min(0.5, (rm.w - 28) / NW, (rm.h - 30) / NH);
      const fits = z >= 0.34, roomy = false;
      if (!fits) z = Math.min(0.5, (W - 44) / NW, (c.height - 90) / NH);
      cards.style.zoom = z.toFixed(3);
      box.__w = Math.ceil(NW * z + 26.4);
      box.__roomy = roomy;
      box.__cx = Math.round((6 + box.__w + 6 + W) / 2);
      sizePan();
      box.classList.toggle('is-over', !fits);
      box.classList.toggle('is-open', d.ctrOpen == null ? fits : !!d.ctrOpen);
      roomyTable();
    }
    function roomyTable() {
      const center = document.getElementById('gzCenter');
      if (!center) return;
      const on = !!(box && box.isConnected && box.__roomy && box.classList.contains('is-open'));
      if (on) {
        center.style.setProperty('--gzsh-cx', box.__cx + 'px');
        center.style.setProperty('--tu', (baseTu * K).toFixed(1) + 'px'); center.style.setProperty('--th', (baseTh * K).toFixed(1) + 'px');
      }
      if (center.classList.contains('gzsh-roomy') !== on) {
        center.classList.add('gzsh-slide'); clearTimeout(center.__gzshT); center.__gzshT = setTimeout(() => center.classList.remove('gzsh-slide'), 400);
        center.classList.toggle('gzsh-roomy', on);
      }
      if (!on) { center.style.removeProperty('--gzsh-cx'); center.style.removeProperty('--tu'); center.style.removeProperty('--th'); }
    }
    function sizePan() {   // 宽 = 一排 13 张的宽；「正」比这还靠右时再放宽，让尾巴落在框里
      const pan = box && box.querySelector('.gzsh-pan'), btn = box && box.querySelector('.gzsh-btn');
      if (!pan || !box.__w) return;
      const tip = btn.offsetLeft + btn.offsetWidth / 2 - (parseFloat(pan.style.left) || 0);
      const w = Math.max(box.__w, Math.ceil(tip + 30)) + 'px';
      if (pan.style.width !== w) pan.style.width = w;
    }
    // 气泡尾巴：借「说一句」那套 popTail 画（它画在上沿），再翻到下沿，尖对着「正」字钮的中线
    function tail() {
      const pan = box && box.querySelector('.gzsh-pan'), btn = box && box.querySelector('.gzsh-btn');
      if (!pan || !box.classList.contains('is-open') || !(window.GongzhuSocial && GongzhuSocial.popTail)) return;
      GongzhuSocial.popTail(pan, btn.offsetLeft + btn.offsetWidth / 2 - pan.offsetLeft);
      const t = pan.querySelector(':scope > .gz-pop-tail');
      if (t) { t.style.bottom = t.style.top; t.style.top = 'auto'; t.style.transform = 'scaleY(-1)'; }
      pan.style.borderBottomLeftRadius = pan.style.borderTopLeftRadius; pan.style.borderBottomRightRadius = pan.style.borderTopRightRadius;
      pan.style.borderTopLeftRadius = pan.style.borderTopRightRadius = '';
      pan.style.transformOrigin = (btn.offsetLeft + btn.offsetWidth / 2) + 'px 100%';
    }
    /* 开局单上选的道具（2026-12-22 边界排查）：以前点「开始」就记进存档、之后碰到任何一张新牌桌都扣——没开成（弹救济粮卡、没确认新开、
     * 改点「接着打」）也留着，入门场、联机、打完摆在主页面后面的空盘都被扣过。现在每点一次「开始」按当时的开关重写 want，只记在内存里；
     * gongzhu.js startRound 扣门票的同一刻叫 start(m)，真开了才扣（m.x2 跟着那一刻的牌局存档一起存下）；没开成就在 tick 里清掉 */
    let want = null;
    function start(m) {
      const w = want, e = m.econ;
      want = null;
      if (!w || !e) return;
      const p = w.x2 && e.tier !== 'easy' ? x2Cost(e.tier, e.n) : 0;
      if (p) {   // 入场费扣完再扣加倍卡；不够就不开（不倒扣）。m.x2 让 gongzhu.js 结算 ×2（每局分 + 名次奖）
        pull();
        const fr = x2Free();
        if (deal(fr ? 0 : p, '加倍卡', () => { if (fr) { d.vipX2 = { d: new Date().toDateString(), n: x2N() + 1 }; note('x2', p); } d.x2m = m.seed || 0; })) m.x2 = 1;
      }
      d.pre = w.ctr ? (m.seed || 0) + ':1' : ''; save();   // 开局单开了记牌器：第 1 局发完牌扣
    }
    startNow = start;
    function tick() {
      const m = api.match();
      if (m && !m.__gzsh) {
        m.__gzsh = 1;
        if (d.x2m && d.x2m === m.seed && !m.x2 && !m.online) m.x2 = 1;   // 以前扣了加倍卡、牌局还没存就关了页面的那些盘：补回来
      }
      if (want && !document.querySelector('.gzrl')) want = null;   // 没开成（救济粮卡开着时还等着，卡上能接着「开始」）
      if (vipSt() !== vipWas) relook();
      paintSeat(m); paintFrame(); paint(m); place(); paintSettle(m); paintTag(); paintVn(m);
    }
    /* ?gzvn2=a|b（2026-12-14 预览，用户：联机里会员要不要特殊标志、昵称字体会不会变）。
     * 现网：只有自己屏幕上自己的名字变金（.gzsh-vip #gzSeat0），别人看不到——会员只记在本机，服务器不知道谁是会员。
     *  a 只改名字颜色：金卡金字 / 铂金卡银灰字 / 黑金卡黑底金字小牌
     *  b 名字颜色同 a，名字后再跟一枚小皇冠签（底色同会员卡：金 / 铂金 / 黑金）
     * 牌桌四家、每局结算、领奖台的名字都照这个画。别人的档位要服务器在房间里带上（每位玩家多一个 vt：-1 不是会员 / 0 金 / 1 铂金 / 2 黑金），
     * （zircon-urge profile 动作收 vt、players[].vt 发给大家；gongzhu.js 给 api.vtAt / myVt / act）；本机看样子加 &gzvdemo=1：三家机器人假装分别是 金 / 铂金 / 黑金 */
    // 2026-12-14 用户选 a 上线；2026-12-15 用户改定 b（名字颜色 + 小皇冠签）为默认：?gzvn2=a 回只改颜色，?gzvn2=0 回旧（只有自己名字变金）
    const VN2 = /[?&]gzvn2=0/.test(location.search) ? '' : (/[?&]gzvn2=([ab])/.exec(location.search) || [])[1] || 'b';
    const VDEMO = /[?&]gzvdemo=1/.test(location.search);
    const CROWN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.6 12.2 1.8 5.4l3.5 2.7L8 3.4l2.7 4.7 3.5-2.7-.8 6.8Z"/><rect x="2.6" y="12.9" width="10.8" height="1.6" rx=".8"/></svg>';
    function vnTier(m, s) {
      const on = m && m.online && api.online ? api.online() : null;
      if (s === 0 && !(on && on.watching)) return vipOn() ? vtier() : -1;   // 观战时正下方是别人，按他自己的档位画
      if (VDEMO && m && !m.online) return [-1, 0, 1, 2][s];
      return m && m.online && api.vtAt ? api.vtAt(s) : -1;
    }
    // 联机：服务器上记的我的档位和本机不一样就报一次（老服务器不认 vt：只报一次，不来回刷）
    let vtSent = null, vtRoom = null;
    if (window.GongzhuNet) window.GongzhuNet.myVt = () => (vipOn() ? vtier() : -1);   // 建房 / 进房时就报上（gongzhu-net.js mine）
    function sendVt(m) {
      if (!m || !m.online || !api.myVt || !api.act) return;
      if (vtRoom !== api.online()) { vtRoom = api.online(); vtSent = null; }   // 换了房间重新报：以前只报第一间，第二间起别人看不到会员色
      const mine = vipOn() ? vtier() : -1, there = api.myVt();
      if (there == null || there === mine || vtSent === mine) return;
      vtSent = mine;
      Promise.resolve(api.act('profile', { vt: mine })).catch(() => { vtSent = null; });
    }
    function vnMark(el, t) {
      if (!el) return;
      const want = t < 0 ? '' : 'gzvn gzvn-' + VN2 + ' gzvn-t' + t;
      if ((el.dataset.vn || '') !== want) {
        if (el.dataset.vn) el.dataset.vn.split(' ').forEach((c) => el.classList.remove(c));
        if (want) want.split(' ').forEach((c) => el.classList.add(c));
        el.dataset.vn = want;
      }
      const cr = el.querySelector(':scope > .gzvn-cr');
      if (VN2 === 'b' && t >= 0) { if (!cr) el.insertAdjacentHTML('beforeend', '<i class="gzvn-cr" aria-label="' + ['会员', '铂金会员', '黑金会员'][t] + '">' + CROWN + '</i>'); }
      else if (cr) cr.remove();
    }
    function paintVn(m) {
      if (!VN2) return;
      sendVt(m);
      markVn(m);
    }
    function markVn(m) {
      document.documentElement.classList.add('gzvn-on');
      for (let s = 0; s < 4; s++) {
        const t = vnTier(m, s);
        document.querySelectorAll('#gzSeat' + s + ' .gz-name, #gzSeat' + s + ' .gz-lobby-name').forEach((n) => vnMark(n, t));   // 牌桌 + 等人页
        document.querySelectorAll('.gz-dialog [data-seat="' + s + '"] .gz-fin-nm, .gz-dialog [data-seat="' + s + '"] .gzb-nm').forEach((n) => vnMark(n, t));
      }
    }
    // 「我的」名字后面的会员签（真按钮）：点了直接开商店、停在会员卡（2026-12-13 用户）。「我的」重画时整块换掉，这里每 250ms 补一次
    function paintTag() {
      const nick = document.querySelector('.gzmp:not(.gzsh-shop) .gzmp-nick');
      if (!nick) return;
      const row = nick.parentElement.classList.contains('gzsh-nrow') ? nick.parentElement : null;
      if (!vipOn()) { if (row) { row.before(nick); row.remove(); } return; }
      const tg = ['会员', '铂金会员', '黑金会员'][vtier()];
      if (row) { const b0 = row.querySelector('.gzsh-vtag'); if (b0 && b0.textContent !== tg) b0.textContent = tg; return; }
      const r = document.createElement('span'); r.className = 'gzsh-nrow';
      nick.before(r); r.appendChild(nick);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'gzsh-vtag'; b.textContent = tg; b.setAttribute('aria-label', '会员');
      b.addEventListener('click', (e) => { e.stopPropagation(); if (GZVC) openVc(); else { openShop(); setTimeout(goVip, 60); } });
      r.appendChild(b);
    }
    /* 头像框（2026-12-13 用户：牌桌上头像套框像土星、太臃肿，影响牌桌）：牌桌上一律不画，只套在「我的」那个大头像外面 */
    function paintFrame() {
      document.querySelectorAll('#gzSeat0 .gzsh-sframe').forEach((f) => f.remove());
      const av = document.querySelector('.gzmp:not(.gzsh-shop) .gzmp-av');
      const id0 = d.use.frame, id = id0 === 'vip' && !vipOn() ? 'none' : id0;
      if (!av) return;
      const host = av.parentElement;
      let f = host.querySelector(':scope > .gzsh-pframe');
      if (id === 'none') { if (f) f.remove(); host.classList.remove('gzsh-hasframe'); return; }
      if (!f) { f = document.createElement('span'); f.className = 'gzsh-pframe'; host.appendChild(f); }
      host.classList.add('gzsh-hasframe');
      const L = av.offsetLeft + 'px', T = av.offsetTop + 'px', W = av.offsetWidth + 'px';
      if (f.style.left !== L) f.style.left = L;
      if (f.style.top !== T) f.style.top = T;
      if (f.style.width !== W) { f.style.width = W; f.style.height = W; }
      if (f.dataset.id !== id) { f.dataset.id = id; f.innerHTML = frameSvg(id); }
    }
    /* 加倍（2026-12-13 用户：歪着的「×2」章不好看）：分数后面跟一枚小红签「×2」，跟分数同一行，表示这一盘输赢 ×2 */
    function paintSeat(m) {
      const tot = document.querySelector('#gzSeat0 .gz-total');
      if (!tot) return;
      const playing = m && m.round && !m.tutorial && !m.demo && !m.online;
      const want = playing && !!m.x2;   // 和结算看同一份（以前看 d.x2m：扣了没翻倍也写着 ×2）
      const row = tot.parentElement.classList.contains('gzsh-trow') ? tot.parentElement : null;
      if (want && !row) {
        const r = document.createElement('span'); r.className = 'gzsh-trow';
        tot.before(r); r.appendChild(tot);
        const x = document.createElement('span'); x.className = 'gzsh-x2'; x.textContent = '×2'; x.setAttribute('aria-label', '加倍'); r.appendChild(x);
      } else if (!want && row) { row.before(tot); row.remove(); }
    }
    // 道具（开局单 / 结算页共用）：照百变小咪的开局道具——小卡片图标 + 名字 + 价，点了红圈抬起；猪币不够整张灰掉
    function itemHtml(kind, label, row) {
      const tx = '<small>' + label + '</small><span class="pr"></span>';
      return '<button type="button" class="gzsh-it' + (row ? ' is-row' : '') + '" data-it="' + kind + '" aria-pressed="false"><i class="gzsh-mc" style="--bg:' + (kind === 'ctr' ? '#f3e6cf' : '#f6e0da') + '">' + (kind === 'ctr' ? CTR_IC : X2_IC) + '</i>' + (row ? '<span class="gzsh-tx">' + tx + '</span>' : tx) + '</button>';
    }
    function syncItem(btn, on, p, extra) {
      const poor = p > bal(), want = String(!!on && !poor);
      if (btn.getAttribute('aria-pressed') !== want) btn.setAttribute('aria-pressed', want);
      btn.classList.toggle('is-short', poor); btn.disabled = poor;
      const h = p ? coin() + '<b>' + fmt(p) + '</b>' + (extra || '') : '<span class="gzsh-free">' + CROWN + '免费</span>';
      const pe = btn.querySelector('.pr'); if (pe.__h !== h) { pe.__h = h; pe.innerHTML = h; }
      return !!on && !poor;
    }
    const syncToggle = (btn, on, tier) => syncItem(btn, on, ctrPriceT(tier), '<small>/局</small>');
    // 每局结算页：「下一局用记牌器」，默认沿用这一局用没用
    let preOn = false, settleSeen = null;
    function paintSettle(m) {
      const dlg = document.querySelector('#gzDialog.is-settle'), next = dlg && dlg.querySelector('[data-act="next"]');
      if (!next || !m || m.online || m.tutorial || m.demo) { settleSeen = null; return; }
      if (settleSeen !== dlg) { settleSeen = dlg; preOn = ctrOn(m) || (d.ctr && d.ctr.k === roundKey(m)); }
      let row = dlg.querySelector('.gzsh-pre');
      if (!row) {
        row = document.createElement('div'); row.className = 'gzsh-pre'; row.innerHTML = '<span class="gzsh-pl">下一局</span>' + itemHtml('ctr', '记牌器', true);
        next.parentElement.parentElement.insertBefore(row, next.parentElement);
        if (GZPRE) {   // 这一行是弹窗打开后才插的：补判一次要不要滚动，并把它算进这一盘结算框的高度（?gzsize 只涨不缩）
          const body = dlg.querySelector('.gz-dialog-body');
          if (body) dlg.classList.toggle('is-scroll', body.scrollHeight > body.clientHeight + 1);
          if (m.settleH) m.settleH = Math.max(m.settleH, Math.round(dlg.getBoundingClientRect().height));
        }
        row.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); preOn = !preOn; paintSettle(api.match()); });
        next.addEventListener('click', () => { const mm = api.match(); if (mm) { d.pre = syncToggle(row.querySelector('button'), preOn, tierOf(mm)) ? (mm.seed || 0) + ':' + (mm.roundNo + 1) : ''; save(); } }, true);   // 关着也要写：上一次点了又没打成的别留着
      }
      syncToggle(row.querySelector('button'), preOn, tierOf(m));
    }
    setInterval(tick, 250);
    /* 2026-12-22 用户：会员进对局时名字一会儿黑、一会儿又变回会员色。根因：等人页每来一条房间消息、进牌桌、断线重画都会把名字整个重建，
     * 会员色却要等上面 250ms 一次的巡查才补上。现在名字一重建就当场补（MutationObserver 在画到屏幕之前跑），巡查照旧兜底 */
    if (VN2) {
      const mo = new MutationObserver(() => markVn(api.match()));
      api.els.seats.concat(api.els.dialog || []).forEach((el) => mo.observe(el, { childList: true, subtree: true }));
    }

    // ═════ 开局单：加倍卡 ═════
    const x2Cost = (tier, n) => (tier === 'easy' ? 0 : (tier === 'hard' ? 300 : 200) * Math.ceil(n / 3));
    function x2Price(sheet) {
      const room = (sheet.querySelector('.gzc-room[aria-pressed="true"]') || {}).dataset;
      const tier = room ? room.room : 'normal';
      const n = +((sheet.querySelector('[data-ecn][aria-pressed="true"]') || {}).dataset || {}).ecn || 6;
      return { tier, p: x2Cost(tier, n) };
    }
    // 开局单：局数下面一道分隔线（道具图标），一排两个开关：记牌器（每局扣）/ 加倍卡（这一盘）；入门场没有加倍卡
    function paintSheet(sheet) {
      const body = sheet.querySelector('.gzc-body'), start = sheet.querySelector('.gzc-start');
      if (!body || !start) return;
      let row = body.querySelector('.gzsh-x2row');
      const { tier, p } = x2Price(sheet);
      const free = x2Free();
      const set = (el, h) => { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } };   // 只在变了时写，免得 MutationObserver 自己转圈
      if (!row) {
        row = document.createElement('div'); row.className = 'gzc-row gzsh-x2row';
        row.innerHTML = '<span class="gzc-k gzsh-k">' + PROPS_IC + '</span><div class="gzc-v"><div class="gzsh-items">' + itemHtml('ctr', '记牌器') + itemHtml('x2', '加倍卡') + '</div></div>';
        body.insertBefore(row, start);
        row.querySelector('[data-it="ctr"]').addEventListener('click', (e) => { d.ctrPick = !d.ctrPick; save(); paintSheet(sheet); e.stopPropagation(); });
        row.querySelector('[data-it="x2"]').addEventListener('click', (e) => { d.x2pick = !d.x2pick; save(); paintSheet(sheet); e.stopPropagation(); });
        start.addEventListener('click', () => {
          const q = x2Price(sheet);
          want = { x2: !!q.p && row.querySelector('[data-it="x2"]').getAttribute('aria-pressed') === 'true', ctr: syncToggle(row.querySelector('[data-it="ctr"]'), !!d.ctrPick, q.tier) };
        }, true);
      }
      const ctrOnNow = syncToggle(row.querySelector('[data-it="ctr"]'), !!d.ctrPick, tier);
      const x = row.querySelector('[data-it="x2"]');
      if (x.hidden !== (tier === 'easy')) x.hidden = tier === 'easy';
      const on = syncItem(x, !!d.x2pick && tier !== 'easy', free ? 0 : p);
      // 开始键下面那行：门票 200 → 门票 200 · 记牌器 100/局 · 加倍 400
      // 开始键下面只写门票，不写道具（2026-12-13 用户）
    }
    let moQ = false;
    /* ?gzpre（2026-12-16 用户：局间结算页弹出来后又突然变大一下）：「下一局 · 记牌器」那一行原来靠每 250ms 的 tick 才插进去，
     * 弹窗先按没有这一行的大小画出来，最多 1/4 秒后再撑高约 70px。现在弹窗内容一变就当场补上（画出来之前），一出来就是最终大小。?gzpre=0 回旧 */
    const GZPRE = new URLSearchParams(location.search).get('gzpre') !== '0';
    new MutationObserver(() => {
      if (GZPRE) paintSettle(api.match());
      if (moQ) return; moQ = true;
      requestAnimationFrame(() => { moQ = false; const sheet = document.querySelector('.gzc-sheet[data-kind="solo"]'); if (sheet) paintSheet(sheet); addEntries(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

    // ═════ 入口 ═════
    function addEntries() {
      const foot = document.querySelector('.gz-cover-foot[data-cover-step="main"]');
      if (foot && !foot.querySelector('.gzsh-cv')) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gz-cover-link gzsh-cv'; b.textContent = '商店';
        b.addEventListener('click', () => openShop());
        foot.insertBefore(b, foot.firstChild);
      }
      // 主页「会员中心」入口（2026-12-13 用户）：只有会员看得到，跟在「商店」后面
      if (foot && !/[?&]gzvc=0/.test(location.search)) {
        let v = foot.querySelector('.gzsh-cvv');
        if (!v) { v = document.createElement('button'); v.type = 'button'; v.className = 'gz-cover-link gzsh-cvv'; v.textContent = '会员中心'; v.addEventListener('click', () => openVc()); const sb = foot.querySelector('.gzsh-cv'); foot.insertBefore(v, sb ? sb.nextSibling : foot.firstChild); }
        if (v.hidden !== !vipOn()) v.hidden = !vipOn();
      }
      const top = document.querySelector('.gzmp:not(.gzsh-shop) .gzmp-top');   // 商店页自己也套「我的」外壳，那里不放「商店」键
      if (top && !top.querySelector('.gzsh-mpb')) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gzmp-redeem gzsh-mpb'; b.innerHTML = BAG + '商店';
        b.addEventListener('click', () => openShop());
        const rd = top.querySelector('.gzmp-redeem:not(.gzsh-mpb)');
        top.insertBefore(b, rd || null);
      }
    }
    addEntries();

    // ═════ 商店 ═════
    let shop = null, tab = 'back', pick = null;
    function myFace() {
      const a = document.querySelector('.gzmp-av svg') || document.querySelector('.gzme-chip svg') || document.querySelector('#gzSeat0 .gz-av-face svg');
      return a ? a.outerHTML : '';
    }
    function myName() {   // 2026-12-13 用户：写自己的名字，不写「我」——和牌桌 / 「我的」同一个来源（GamesShell 共用昵称 → 本机 gz.profile.v1）
      const n = document.querySelector('.gzmp-nick') || document.querySelector('#gzSeat0 .gz-name');
      const nt = n ? Array.from(n.childNodes).filter((x) => !(x.matches && x.matches('[data-gtag], svg'))).map((x) => x.textContent).join('').trim() : '';   // 名字里的「游客」小签不算名字（2026-12-17）
      if (nt && nt !== '我') return nt;
      const id = window.GamesShell && GamesShell.Identity, shared = id && id.getNick ? id.getNick() : '';
      let p = {}; try { p = JSON.parse(localStorage.getItem('gz.profile.v1') || '{}') || {}; } catch (e) {}
      return String(shared || p.nick || '我').replace(/[<>&]/g, '');
    }
    const priceHtml = (p) => '<span class="gzsh-price">' + coin() + '<b>' + fmt(p) + '</b></span>';
    function stageHtml() {
      const cur = Object.assign({}, d.use, pick ? { [tab]: pick } : {});
      return '<div class="gzsh-stage" style="' + feltCss(cur.felt) + '">' +
        (tab === 'frame' ? '' : '<div class="gzsh-fan">' + backHtml(cur.back, 'f1') + backHtml(cur.back, 'f2') + backHtml(cur.back, 'f3') + '</div>') +
        // 2026-12-13 用户：不写名字（名字长了会撞牌）；看牌背 / 桌布不放头像，只有看头像框时才放
        (tab === 'frame' ? '<div class="gzsh-me is-solo"><span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(cur.frame) + '</span></div>' : '') + '</div>';
    }
    function tileHtml(cat, [id, nm, p]) {
      const own = d.own[cat].includes(id) || (id === 'vip' && vipOn()), use = d.use[cat] === id, sel = (pick || d.use[tab]) === id;
      const pv = cat === 'back' ? backHtml(id, 'tile') : cat === 'felt' ? '<i class="gzsh-felt" style="' + feltCss(id) + '"></i>' : '<i class="gzsh-fav"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(id) + '</i>';
      const tag = use ? '<span class="gzsh-tag is-use">使用中</span>' : own ? '<span class="gzsh-tag">已拥有</span>' : p < 0 ? '<span class="gzsh-tag is-vip">会员专属</span>' : costOf(p) < p ? '<span class="gzsh-price is-off"><s>' + fmt(p) + '</s>' + coin() + '<b>' + fmt(costOf(p)) + '</b></span>' : priceHtml(p);
      // 2026-12-13 用户：商店不救济，买不起就整格灰、点不动（不像牌局那样点了再弹卡）
      const poor = !own && p >= 0 && costOf(p) > bal();
      return '<button type="button" class="gzsh-tile' + (sel ? ' is-sel' : '') + (p < 0 ? ' is-vipx' : '') + (poor ? ' is-short' : '') + '" data-id="' + id + '"' + (poor ? ' disabled' : '') + '>' + pv + '<span class="gzsh-tn">' + nm + '</span>' + tag + '</button>';
    }
    function actHtml() {
      const id = pick || d.use[tab], it = CAT[tab].find((x) => x[0] === id);
      if (!it) return '';
      const own = d.own[tab].includes(id) || (id === 'vip' && vipOn());
      if (d.use[tab] === id) return '<button type="button" class="gzsh-act is-dim" disabled>使用中</button>';
      if (own) return '<button type="button" class="gzsh-act" data-act="use">使用</button>';
      if (it[2] < 0) return '<button type="button" class="gzsh-act is-gold" data-act="govip">会员专属 · 开通会员</button>';
      const c = costOf(it[2]);
      if (bal() < c) return '<button type="button" class="gzsh-act is-dim" disabled>还差' + priceHtml(c - bal()) + '</button>';
      return '<button type="button" class="gzsh-act is-buy" data-act="buy">' + (c < it[2] ? '会员 ' + offTxt(rate().off) + '购买' : '购买') + priceHtml(c) + '</button>';
    }
    /* 会员卡（2026-12-13 用户第二轮：猪戴冠不好看、顶上那块要重做）：上面一张真的「会员卡」——墨色卡面、金色细边，
     * 左上猪鼻徽记 +「拱猪会员」，底下写状态（未开通 / 有效期至哪天），右下一块金色芯片；卡面极淡的四花色暗纹。
     * 续费：开着也能再买，天数往后加（d.vip = max(现在, 到期) + 30 天）。刚买下（vipJust）卡片抬一下、扫过一道金光，猪币飞进卡里 */
    const SNOUT_EM = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="20" cy="21" rx="10.5" ry="7.6" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="16.3" cy="21" rx="1.9" ry="2.9" fill="currentColor"/><ellipse cx="23.7" cy="21" rx="1.9" ry="2.9" fill="currentColor"/></svg>';
    const PIPS = '<svg class="gzsh-mc-bg" viewBox="0 0 320 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      [[38, 30, '♠'], [118, 58, '♥'], [206, 26, '♦'], [288, 66, '♣'], [64, 118, '♦'], [160, 140, '♣'], [250, 132, '♠'], [20, 178, '♥'], [300, 182, '♥']].map(([x, y, c]) => '<text x="' + x + '" y="' + y + '" font-size="30" text-anchor="middle">' + c + '</text>').join('') + '</svg>';
    const ymd = (t) => { const x = new Date(t); return x.getFullYear() + '.' + String(x.getMonth() + 1).padStart(2, '0') + '.' + String(x.getDate()).padStart(2, '0'); };
    let vipJust = false;
    function perksHtml() {
      const perk = (ic, a, b) => '<li><span class="gzsh-pic">' + ic + '</span><b>' + a + '</b><small>' + b + '</small></li>';
      if (!GZVP) return '<ul class="gzsh-perks">' + perk(PERK_IC.ctr, '记牌器', '每天 ' + ctrCap() + ' 局免费') + perk(PERK_IC.x2, '加倍卡', '每天 ' + x2Cap() + ' 张') + perk(PERK_IC.mk, '补签免广告', '每天 ' + mkCap() + ' 次') + perk(PERK_IC.gold, '金色名字', '会员头像框') + '</ul>';
      return '<ul class="gzsh-perks">' + perk(PERK_IC.sg, '签到', '奖励 ×' + rate().sg) + perk(PERK_IC.tk, '每日任务', '奖励 ×' + rate().tk) +
        perk(PERK_IC.ctr, '记牌器', '每天 ' + ctrCap() + ' 局免费') + perk(PERK_IC.x2, '加倍卡', '每天 ' + x2Cap() + ' 张') +
        perk(PERK_IC.mk, '补签免广告', '每天 ' + mkCap() + ' 次') + perk(PERK_IC.lk, '外观 ' + offTxt(rate().off), '专属牌背 / 桌布 / 框') + '</ul>';
    }
    function vipHtml() {
      const on = vipOn(), left = on ? Math.ceil((d.vip - Date.now()) / 864e5) : 0;
      const perk = (ic, a, b) => '<li><span class="gzsh-pic">' + ic + '</span><b>' + a + '</b><small>' + b + '</small></li>';
      const tr = on ? vtier() : 0;
      // 2026-12-14：商店里这张卡点了去会员中心（卡只是摘要，详情在会员中心）
      const card = '<div class="gzsh-mcard' + (on ? ' is-on' : '') + (tr ? ' is-t' + tr : '') + '"' + (GZVC ? ' data-act="vc" role="button" aria-label="会员中心"' : '') + '>' + PIPS +
        '<div class="gzsh-mc-h"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b><small>' + (on ? (GZVT ? VT[tr][1] : '生效中') : '30 天') + '</small></div>' +
        '<div class="gzsh-mc-ft"><div class="gzsh-mc-st">' + (on ? '<small>有效期至</small><b>' + ymd(d.vip) + '</b>' : '<small>尚未开通</small><b>—</b>') + '</div>' +
        (on ? '<span class="gzsh-mc-left">剩余 <b>' + left + '</b> 天</span>' : '<i class="gzsh-mc-chip" aria-hidden="true"></i>') + '</div></div>';
      // 2026-12-13 用户：开通 / 过期了是「开通 30 天」直接买；会员期间按钮是「续费会员」，点开弹续费窗（1 / 2 / 3 个月，越多越便宜）
      if (on) return '<section class="gzmp-card gzsh-vipc is-on' + (vipJust ? ' is-just' : '') + '">' + card +
        perksHtml() +
        (bal() < RENEW[0][1] ? '<button type="button" class="gzsh-act is-dim" disabled>续费会员</button>' : '<button type="button" class="gzsh-act is-gold" data-act="renew">续费会员</button>') + (GZVC ? '<button type="button" class="gzsh-vclink" data-act="vc">会员中心<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') + '</section>';
      const label = '开通 30 天', poor = bal() < 30000;
      return '<section class="gzmp-card gzsh-vipc' + (on ? ' is-on' : '') + (vipJust ? ' is-just' : '') + '">' + card +
        perksHtml() +
        '<button type="button" class="gzsh-act ' + (poor ? 'is-dim" disabled' : 'is-gold" data-act="vip"') + '>' + label + priceHtml(30000) + '</button>' +
'</section>';
    }
    /* 整页一体（2026-12-23 用户：商店、会员中心往签到 / 任务页的风格靠）：上面一幕布景（gongzhu-day-pv.js shop），坡上摆的就是正在看的那件；
     * 底下白地上一条会员、三个分类、一排排外观，没有卡片；选了别的，屏幕底才出「购买 / 使用」。?gzmn=0（不加载 gongzhu-day-pv.js）还是旧的两张卡 */
    const DAY = () => (window.GongzhuDay && window.GongzhuDay.shop ? window.GongzhuDay : null);
    function dayHtml(D) {
      const cur = Object.assign({}, d.use, pick ? { [tab]: pick } : {}), id = pick || d.use[tab], it = CAT[tab].find((x) => x[0] === id) || CAT[tab][0], on = vipOn(), poor = 30000 - bal();
      const own = d.own[tab].includes(id) || (id === 'vip' && on);
      const tag = d.use[tab] === id ? '<span class="gzsh-tag is-use">使用中</span>' : own ? '<span class="gzsh-tag">已拥有</span>' : it[2] < 0 ? '<span class="gzsh-tag is-vip">会员专属</span>' : priceHtml(costOf(it[2]));
      const art = tab === 'frame' ? '<span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(cur.frame) + '</span>' : '<div class="gzsh-fan">' + backHtml(cur.back, 'f1') + backHtml(cur.back, 'f2') + backHtml(cur.back, 'f3') + '</div>';
      const strip = '<section class="gzsh-vipc' + (on ? ' is-on' : '') + (vipJust ? ' is-just' : '') + '" data-act="vc" role="button" aria-label="会员中心"><span class="gzsh-mcx">' + miniCard(on ? vtier() : 0) + '</span><span class="gzsh-vt"><b>拱猪俱乐部</b><small>' +
        (on ? '剩余 <b>' + Math.ceil((d.vip - Date.now()) / 864e5) + '</b> 天' : '30 天' + priceHtml(30000)) + '</small></span>' +
        (on ? '<button type="button" class="gzsh-act ' + (bal() < RENEW[0][1] ? 'is-dim" disabled' : 'is-gold" data-act="renew"') + '>续费</button>' : '<button type="button" class="gzsh-act ' + (poor > 0 ? 'is-dim" disabled' : 'is-gold" data-act="vip"') + '>开通</button>') + '</section>';
      return D.shop({ kind: tab, cloth: feltCss(cur.felt), head: '<p>' + it[1] + '</p><div>' + tag + '</div>', art }) + strip +
        '<section class="gzsh-looks"><div class="gzsh-tabrow"><span class="gzmp-tktabs gzsh-tabs" role="tablist">' + Object.keys(TAB_NAME).map((k) => '<button type="button" role="tab" aria-selected="' + (k === tab) + '" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + TAB_NAME[k] + '</button>').join('') + '</span></div>' +
        '<div class="gzsh-grid gzsh-g-' + tab + '">' + CAT[tab].map((x) => tileHtml(tab, x)).join('') + '</div></section>' + (id === d.use[tab] ? '<div class="gzsh-end"></div>' : '<div class="gzsh-dock">' + actHtml() + '</div>');
    }
    function paintShop() {
      if (!shop) return;
      const body = shop.querySelector('.gzsh-in'), y = shop.querySelector('.gzmp-body').scrollTop, D = DAY();
      shop.classList.toggle('is-day', !!D);
      if (D) body.innerHTML = dayHtml(D); else
      body.innerHTML = vipHtml() + '<section class="gzmp-card gzsh-looks">' + stageHtml() +
        '<div class="gzsh-tabrow"><span class="gzmp-tktabs gzsh-tabs" role="tablist">' + Object.keys(TAB_NAME).map((k) => '<button type="button" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + TAB_NAME[k] + '</button>').join('') + '</span></div>' +
        '<div class="gzsh-grid gzsh-g-' + tab + '">' + CAT[tab].map((it) => tileHtml(tab, it)).join('') + '</div>' + actHtml() + '</section>';
      if (!shop.__fly) shop.querySelector('.gzsh-bal b').textContent = fmt(bal());
      shop.classList.toggle('is-vip', vipOn());
      shop.querySelector('.gzmp-body').scrollTop = y;
    }
    function confirmBuy(title, p, ok, host, yes) {   // yes：会员类（开通）用金键、写「开通」
      const m = document.createElement('div'); m.className = 'gzsh-cf';
      m.innerHTML = '<div class="gzsh-cfb' + (yes ? ' is-vip' : '') + '">' + (yes ? '<div class="gzsh-cfart" aria-hidden="true">' + bigCard(vipOn() ? vtier() : 0) + '</div>' : '') + '<p class="gzsh-cft">' + title + '</p><p class="gzsh-cfp">' + priceHtml(p) + '</p><div class="gzsh-cfk"><button type="button" data-k="no">再想想</button><button type="button" data-k="yes" class="is-p' + (yes ? ' is-g' : '') + '">' + (yes || '购买') + '</button></div></div>';
      m.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (e.target === m || (k && k.dataset.k === 'no')) m.remove(); else if (k) { m.remove(); ok(); } });
      (host || shop).appendChild(m);
    }
    // 扣猪币（2026-12-13 用户：开会员没有扣钱的动画）：余额旁冒「−30,000」，金币从余额飞到买的东西上，余额往下数（同「我的」里领钱那套 flyCoins）
    function payFx(b0, to, root) {
      root = root || shop;
      const me = api.me(), balEl = root.querySelector('.gzsh-bal'), b1 = bal();
      const fl = document.createElement('span'); fl.className = 'gzsh-paid'; fl.textContent = '−' + fmt(b0 - b1);
      balEl.appendChild(fl); setTimeout(() => fl.remove(), 1400);
      if (me && me.fly && to) me.fly(to, balEl, b0, b1, true);
      else balEl.querySelector('b').textContent = fmt(b1);
      setTimeout(() => { if (!root.isConnected) return; root.__fly = 0; root.querySelector('.gzsh-bal b').textContent = fmt(bal()); }, 1300);
    }
    /* 续费窗（2026-12-13 用户：这是门面，要好看）：顶上一张小会员卡（同商店那张），下面写到期日「现在 → 续完」，
     * 三档价签横排：1 个月 28,888 / 2 个月每月 26,666 / 3 个月每月 19,999（单次最多 3 个月），每档写总价、标「省多少」（比开通价 30,000 / 月）；
     * 买不起的那档整张灰、点不动（同商店规则）；默认选买得起的最多那档。底下金色主键「续费 · 总价」，左边「再想想」 */
    const RENEW = [[1, 28888], [2, 24999], [3, 19999]];   // 2026-12-13 用户定价
    // 资历三档的小卡（真卡缩小版：卡面底色、内框、猪鼻徽记、金芯片、两道字线）
    // 开通确认框的配图：将拿到的那张俱乐部卡（同 miniCard，大一号、微斜、扫光）
    const bigCard = (i) => miniCard(i).replace('gzvt-mini', 'gzvt-mini gzvt-big');
    const miniCard = (i) => '<span class="gzvt-mini" aria-hidden="true"><span class="gzvc-card' + (i ? ' is-t' + i : '') + '">' + PIPS +
      '<span class="gzvc-ch"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b><small>' + VT[i][1] + '</small></span>' +
      '<span class="gzvc-holder"><small>持卡人</small><b>' + myName() + '</b></span>' +
      '<span class="gzvc-cf"><span><small>有效期至</small><b>' + ymd(vipOn() ? d.vip : Date.now() + 30 * 864e5) + '</b></span></span></span></span>';   // 有效期：会员写自己真的到期日，没开 / 过期写「今天 + 30 天」（开通后会到哪天），永远跟着今天走
    // 「各卡待遇」底部弹窗：三列对照，不一样的那行标金
    function openTiers(host) {
      const m = document.createElement('div'); m.className = 'gzsh-rn';
      // 2026-12-13 用户：只列真有差别的待遇（卡面、名字签不算），底下不写说明
      const rows = [['记牌器', VT_CTR.map((n) => '每天 ' + n + ' 局')], ['加倍卡', VT_X2.map((n) => '每天 ' + n + ' 张')], ['商店', VT_RATE.map((r) => offTxt(r.off))],
        ['签到', VT_RATE.map((r) => '×' + r.sg)], ['每日任务', VT_RATE.map((r) => '×' + r.tk)], ['补签免广告', VT_MK.map((n) => '每天 ' + n + ' 次')]];
      const tr = vipOn() ? vtier() : -1;   // 非会员不标「现在这档」
      m.innerHTML = '<div class="gzsh-rnb gzvt-sheet" role="dialog" aria-label="各卡待遇"><button type="button" class="gzvt-x" data-k="x" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button><h3>各卡待遇</h3><div class="gzvt-tbl">' +
        '<span></span>' + VT.map(([dd, nm], i) => '<span class="gzvt-th' + (i === tr ? ' is-cur' : '') + '">' + miniCard(i) + '<b>' + nm + '</b><small>' + (dd ? '满 ' + dd + ' 天' : '开通即得') + '</small></span>').join('') +
        rows.map(([k, v]) => { const diff = v[0] !== v[1]; return '<span class="gzvt-k">' + k + '</span>' + v.map((x, i) => '<span class="gzvt-v' + (diff ? ' is-diff' : '') + (i === tr ? ' is-cur' : '') + '">' + x + '</span>').join(''); }).join('') +
        '</div><div class="gzsh-rn-k">' + (vipOn() || bal() >= 30000 ? '<button type="button" data-k="buy" class="is-p is-g">' + (vipOn() ? '续费会员' : '开通会员') + '</button>' : '<button type="button" class="is-p" disabled>还差 ' + fmt(30000 - bal()) + '</button>') + '</div></div>';   // 2026-12-13 用户：看完待遇当场就能续 / 开，不要「知道了」（点空白处照样关）
      host.appendChild(m);
      requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('is-on')));
      m.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (e.target === m || k) { m.classList.add('is-out'); setTimeout(() => m.remove(), 220); }
        if (k && k.dataset.k === 'buy') { const b = host.querySelector(vipOn() ? '[data-vc="renew"]' : '[data-vc="open"]'); if (b) setTimeout(() => b.click(), 120); } });
    }
    // 开通 / 续费：天数往后叠，扣得出、存得下才算
    function addVip(days, price, why, more) {
      if (!deal(price, why, () => {
        vtick(); if (!vipOn()) d.vsince = Date.now();
        d.vip = Math.max(Date.now(), d.vip || 0) + days * 864e5; d.vpay = vpaid() + price;
        if (more) more();
      })) return false;
      vipWas = vipSt(); applyLooks();
      return true;
    }
    function openRenew(host, done) {
      host = host || shop;
      const m = document.createElement('div'); m.className = 'gzsh-rn';
      let sel = 0; RENEW.forEach(([n, p], i) => { if (n * p <= bal()) sel = i; });
      const paint = () => {
        const [n, p] = RENEW[sel], ok = n * p <= bal(), to = Math.max(Date.now(), d.vip || 0) + n * 30 * 864e5;
        m.innerHTML = '<div class="gzsh-rnb" role="dialog" aria-label="续费会员"><h3>续费会员</h3>' +
          '<div class="gzsh-rn-card"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b>' +
          '<div class="gzsh-rn-dt"><span><small>' + (vipOn() ? '现在到期' : '已于') + '</small><em>' + ymd(d.vip) + '</em></span><i aria-hidden="true">→</i><span class="is-new"><small>续费后</small><em>' + ymd(to) + '</em></span></div></div>' +
          '<div class="gzsh-rn-opts" role="radiogroup">' + RENEW.map(([k, q], i) => {
            const tot = k * q, save = k * 30000 - tot, poor = tot > bal();
            return '<button type="button" role="radio" aria-checked="' + (i === sel) + '" class="gzsh-rn-o' + (i === sel ? ' is-sel' : '') + (poor ? ' is-short' : '') + '" data-i="' + i + '"' + (poor ? ' disabled' : '') + '>' +
              (i === 2 ? '<span class="gzsh-rn-tag">超值</span>' : '') + '<b class="gzsh-rn-m">' + k + '<small>个月</small></b>' +
              '<s class="gzsh-rn-old">' + fmt(30000) + '</s><span class="gzsh-rn-pm">' + coin() + '<b>' + fmt(q) + '</b><small>/月</small></span>' +
              '<span class="gzsh-rn-sv">省 ' + Math.round(save / (k * 30000) * 100) + '%</span></button>';
          }).join('') + '</div>' +
          '<div class="gzsh-rn-k"><button type="button" data-k="no">再想想</button><button type="button" data-k="yes" class="is-p"' + (ok ? '' : ' disabled') + '>续费 ' + priceHtml(n * p) + '</button></div></div>';
      };
      paint();
      m.addEventListener('click', (e) => {
        const o = e.target.closest('.gzsh-rn-o'), k = e.target.closest('[data-k]');
        if (o && !o.disabled) { sel = +o.dataset.i; paint(); return; }
        if (e.target === m || (k && k.dataset.k === 'no')) { m.classList.add('is-out'); setTimeout(() => m.remove(), 220); return; }
        if (k && k.dataset.k === 'yes' && !k.disabled) {
          const [n, p] = RENEW[sel], b0 = bal();
          m.remove();
          pull();
          if (!vipOn()) {   // 这张单子开着的时候到期了：续费价只给在期会员，改走「开通 30 天」（2026-12-22 边界排查）
            relook();
            const b = host.querySelector('[data-vc="open"], [data-act="vip"]'); if (b && !b.disabled) b.click();
            return;
          }
          if (!addVip(n * 30, n * p, '会员续费 ' + n + ' 个月', () => note('rn', n * 30000 - n * p))) { relook(); return; }
          if (done) { done(b0); return; }
          if (shop) { shop.__fly = 1; vipJust = true; paintShop(); vipJust = false; payFx(b0, shop.querySelector('.gzsh-mcard, .gzsh-mcx')); }
          if (vc) paintVc();
        }
      });
      host.appendChild(m);
      requestAnimationFrame(() => m.classList.add('is-on'));
    }
    // 滚回会员卡、卡片轻轻一亮（会员签 / 会员专属外观「开通会员」都到这里）
    function goVip() {
      const body = shop && shop.querySelector('.gzmp-body'), c = shop && shop.querySelector('.gzsh-vipc');
      if (!c) return;
      body.scrollTo({ top: 0, behavior: 'smooth' });
      c.classList.remove('is-ping'); void c.offsetWidth; c.classList.add('is-ping');
    }
    /* ═════ 会员中心（2026-12-13 用户：要有会员中心，列权益、这个月省了多少，要好看、有尊贵感；预览 ?gzvc=b） ═════
     * 整页墨底金字（商店是奶白，会员中心换一身黑金）：顶上一张大会员卡（持卡人名字、会员第几天、有效期），
     * 「本月为你省下」大金数字 + 明细（免费记牌器 / 免费加倍卡 / 补签免看视频 / 续费优惠），「今日权益」三格（记牌器还剩几局免费、加倍卡今天用没用、补签不限），
     * 「会员专属外观」三款（点了去商店那一栏），底下金色「续费会员」。会员过期了：卡变灰写「已过期」，底下「重新开通」 */
    const GZVC = !/[?&]gzvc=0/.test(location.search), GZVN = !/[?&]gzvn=0/.test(location.search);   // 2026-12-13 用户说上线：默认开，?gzvn=0 回旧
    const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke-linecap="round"/></svg>';   // 2026-12-13 用户说上线：默认开，?gzvc=0 回旧
    let vc = null;
    function vcHtml() {
      const on = vipOn(), now = Date.now(), t = new Date().toDateString();
      const since = d.vsince || (d.vip ? d.vip - 30 * 864e5 : now), day = Math.max(1, Math.floor((now - since) / 864e5) + 1);
      const left = on ? Math.ceil((d.vip - now) / 864e5) : 0;
      const lg = d.vlog && d.vlog.m === monthKey() ? d.vlog : { ctr: 0, ctrS: 0, x2: 0, x2S: 0, mk: 0, rn: 0, rnS: 0 };
      const saved = ['ctrS', 'x2S', 'rnS', 'sgS', 'tkS', 'dcS'].reduce((a, k) => a + (lg[k] || 0), 0), mon = new Date().getMonth() + 1;
      const ic = (svg) => '<i class="gzvc-ic">' + svg + '</i>';
      const row = (svg, a, b, v) => '<li>' + ic(svg) + '<span><b>' + a + '</b>' + (b ? '<small>' + b + '</small>' : '') + '</span><em>' + v + '</em></li>';
      const ctrUsed = d.vipCtr && d.vipCtr.d === t ? d.vipCtr.n : 0, x2Cap_ = x2Cap(), x2Left = Math.max(0, x2Cap_ - x2N()), cap = ctrCap(), ctrLeft = Math.max(0, cap - ctrUsed);
      const me = api.me(), mkLeft = me && me.mkLeft ? Math.min(mkCap(), me.mkLeft()) : mkCap();
      const vd = vdays(), tr = vtier();
      // 2026-12-14：会员中心大卡点了弹「各卡待遇」（看这张卡和别的卡差在哪），不另开页面
      const card = '<div class="gzvc-card' + (on ? '' : ' is-off') + (tr ? ' is-t' + tr : '') + '" data-vc="tiers" role="button" aria-label="各卡待遇">' + PIPS +
        '<div class="gzvc-ch"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b><small>' + (on ? (GZVT ? VT[tr][1] : '第 ' + day + ' 天') : '已过期') + '</small></div>' +
        '<div class="gzvc-holder"><small>持卡人</small><b>' + myName() + '</b></div>' +
        '<div class="gzvc-cf"><span><small>有效期至</small><b>' + (d.vip ? ymd(d.vip) : '—') + '</b></span>' + (on ? '<span class="gzvc-left">剩余 <b>' + left + '</b> 天</span>' : '') + '</div></div>';
      // 2026-12-13 用户：这个月没从哪一项省到钱，那一行就不出现（不写「+0」）
      const rows = (lg.ctr ? row(PERK_IC.ctr, '记牌器', '免费用了 ' + lg.ctr + ' 局', '+' + fmt(lg.ctrS)) : '') +
        (lg.x2 ? row(PERK_IC.x2, '加倍卡', '免费用了 ' + lg.x2 + ' 张', '+' + fmt(lg.x2S)) : '') +
        (lg.mk ? row(PERK_IC.mk, '补签免广告', '', lg.mk + ' 次') : '') +
        (GZVP && lg.sgS ? row(PERK_IC.sg, '签到加成', '×' + rate().sg, '+' + fmt(lg.sgS)) : '') +
        (GZVP && lg.tkS ? row(PERK_IC.tk, '任务加成', '×' + rate().tk, '+' + fmt(lg.tkS)) : '') +
        (GZVP && lg.dcS ? row(PERK_IC.lk, '外观折扣', '买了 ' + lg.dc + ' 件', '+' + fmt(lg.dcS)) : '') +
        (lg.rn ? row(CROWN, '续费优惠', '续费 ' + lg.rn + ' 次', '+' + fmt(lg.rnS)) : '');
      const save = '<section class="gzvc-sec gzvc-save"><h3><span>本月通过会员权益获得</span><small>' + mon + ' 月</small></h3>' +
        '<div class="gzvc-big">' + coin() + '<b>' + fmt(saved) + '</b></div>' +
        ((d.vtot || 0) > saved ? '<p class="gzvc-sub">成为会员以来共获得 ' + fmt(d.vtot) + ' 猪币</p>' : '') +   // 2026-12-14 用户：第一个月累计 = 本月，不写
        '<ul class="gzvc-rows">' + (rows || '<li class="gzvc-none">这个月还没用上，签到、任务都会多给</li>') + '</ul></section>';
      // 2026-12-13 用户：「今日权益」改「会员权益」；签到 / 任务加成分两格；记牌器小字只写「今天」，补签不写说明
      const tile = (svg, nm, sm, em, w) => '<div class="gzvc-t">' + ic(svg) + '<b>' + nm + '</b>' + (sm ? '<small>' + sm + '</small>' : '') + '<em>' + em + '</em><span class="gzvc-bar"><i style="width:' + w + '%"></i></span></div>';
      const today = '<section class="gzvc-sec"><h3><span>' + (GZVP ? '会员权益' : '今日权益') + '</span></h3><div class="gzvc-today' + (GZVP ? ' is-6' : '') + '">' +
        (GZVP ? tile(PERK_IC.sg, '签到', '奖励', '×' + rate().sg, 100) + tile(PERK_IC.tk, '每日任务', '奖励', '×' + rate().tk, 100) : '') +
        tile(PERK_IC.ctr, '记牌器', GZVP ? '今天' : '免费还剩', ctrLeft ? ctrLeft + '<i> / ' + cap + ' 局</i>' : '已用完', Math.round(ctrLeft / cap * 100)) +
        tile(PERK_IC.x2, '加倍卡', '今天', x2Left ? x2Left + '<i> / ' + x2Cap_ + ' 张</i>' : '已用完', Math.round(x2Left / x2Cap_ * 100)) +
        tile(PERK_IC.mk, '补签免广告', '今天', mkLeft ? mkLeft + '<i> / ' + mkCap() + ' 次</i>' : '已用完', Math.round(mkLeft / mkCap() * 100)) +
        (GZVP ? tile(BAG.replace('currentColor', '#1d1b18'), '商店', '', offTxt(rate().off).replace(' 折', '<i> 折</i>'), 100) : '') + '</div></section>';
      const lk = (cat, pv, nm) => { const use = d.use[cat] === 'vip'; return '<button type="button" class="gzvc-lk" data-vl="' + cat + '">' + pv + '<b>' + nm + '</b><small' + (use ? ' class="is-use">使用中' : '>去换上') + '</small></button>'; };
      const looks = '<section class="gzvc-sec"><h3><span>会员专属外观</span></h3><div class="gzvc-looks">' +
        lk('back', '<i class="gzvc-pv">' + backHtml('vip', 'tile') + '</i>', '墨金牌背') +
        lk('felt', '<i class="gzvc-pv"><i class="gzsh-felt" style="' + feltCss('vip') + '"></i></i>', '香槟桌布') +
        lk('frame', '<i class="gzvc-pv"><i class="gzsh-fav"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg('vip') + '</i></i>', '会员金框') + '</div></section>';
      const foot = '<div class="gzvc-foot"><button type="button" class="gzsh-act is-gold" data-vc="' + (on ? 'renew' : 'open') + '"' + (!on && bal() < 30000 ? ' disabled' : '') + '>' + (on ? '续费会员' : '重新开通' + priceHtml(30000)) + '</button></div>';
      // 会员资历：三档一条线，现在在哪、再多少天升下一档
      const nx = VT[tr + 1], pct = nx ? Math.min(100, Math.round((vd - VT[tr][0]) / (nx[0] - VT[tr][0]) * 100)) : 100;
      const rank = !GZVT ? '' : '<section class="gzvc-sec gzvc-rank"><h3><span>会员等级</span><small>累计 ' + vd + ' 天</small></h3><ol class="gzvc-steps">' +
        VT.map(([dd, nm], i) => '<li class="' + (i < tr ? 'is-past' : i === tr ? 'is-cur' : '') + '">' + miniCard(i) + '<b>' + nm + '</b><small>' + (dd ? '满 ' + dd + ' 天' : '开通即得') + '</small></li>').join('') + '</ol>' +
        '<div class="gzvc-rbar"><i style="width:' + pct + '%"></i></div><p class="gzvc-sub">' + (nx ? '再当 ' + (nx[0] - vd + 1) + ' 天会员升' + nx[1] + (on ? '' : '（续上会员接着累计）') : '已是最高一档') + '</p><button type="button" class="gzvc-perkbtn" data-vc="tiers">各卡待遇<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></section>';
      const D = GZVT && GZVN && GZVP ? DAY() : null;
      if (GZVN && !on) return vnHtml(card, rank, tile, D);
      if (D) return clubHtml(D, card, 'on') + today + save + looks.replace('gzvc-sec', 'gzvc-sec gzvc-lookw') + foot;
      return card + (on ? today + save : '') + rank + looks + foot;   // 2026-12-13 用户让重排：卡 → 会员权益 → 本月获得 → 等级 → 外观 → 续费
    }
    /* ?gzvn=b 非会员的会员中心（2026-12-13 用户：会员入口对所有人开放，非会员进来要有自己的页面和引导）：
     * 没开过 = 卡面压暗 +「未开通」章、有效期写「开通后至 今天 + 30 天」；过期 = 「已过期」章、写哪天到期、资历续上接着累计。
     * 下面一句讲值不值（一个月 30,000，每天用满按原价约拿回多少），六格写开通后每天有什么（金卡那档），资历三张卡，专属外观挂「会员专享」（点了去商店试看），
     * 最底下金键「开通会员 30 天」，不够就灰、写还差多少（商店不救济）。开通成功就地切成会员版 */
    // 整页一体：夜里的山，卡悬在天上，山脊 = 会员等级（st：on 会员 / pause 过期 / none 没开过）
    function clubHtml(D, card, st) {
      const vd = st === 'none' ? 0 : vdays(), tr = st === 'none' ? -1 : vtier(), nx = VT[tr + 1], mx = VT[2][0];
      const more = '<button type="button" class="gzvc-perkbtn" data-vc="tiers">各卡待遇<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      return D.club({ card, u: Math.min(1, vd / mx), st: st === 'on' ? '' : st, posts: VT.map(([dd, nm], i) => ({ u: dd / mx, card: miniCard(i), nm, sub: dd ? '满 ' + dd + ' 天' : '开通即得', st: i < tr ? 'past' : i === tr ? 'cur' : '' })) }) +
        '<div class="gzvc-lvl">' + (st === 'on' ? '<span>' + (nx ? '再当 ' + (nx[0] - vd + 1) + ' 天会员升' + nx[1] : '已是最高一档') + '</span>' : st === 'pause' ? '<span>累计 ' + vd + ' 天</span>' : '') + more + '</div>';
    }
    function vnHtml(card, rank, tile, D) {
      const ever = !!d.vip, now = Date.now(), r0 = GZVT ? VT_RATE[0] : rate(), c0 = GZVT ? VT_CTR[0] : 10, x0 = GZVT ? VT_X2[0] : 1;
      const back = c0 * 100 + x0 * 200 + Math.round(800 * (r0.sg - 1)) + Math.round(2000 * (r0.tk - 1)), month = Math.round(back * 30 / 1000) * 1000;
      const cardN = card.replace('gzvc-card is-off', ever ? 'gzvc-card is-exp' : 'gzvc-card').replace(/<small>已过期<\/small>/, '<small>' + (ever ? '已过期' : VT[0][1]) + '</small>')
        .replace(/<span><small>有效期至<\/small><b>[^<]*<\/b><\/span>/, ever ? '<span><small>到期于</small><b>' + ymd(d.vip) + '</b></span>' : '<span><small>开通后有效至</small><b>' + ymd(now + 30 * 864e5) + '</b></span>')
        ;   // 2026-12-13 用户：不盖「未开通」章（太 low）——没开过的照会员版亮着、角上写「金卡」（开通会拿到的那张）；过期的稍去色、角上写「已过期」
      // 2026-12-13 用户：不先甩价格、不要说明字 → 卡和开通合成一块；又嫌卡下面伸出来一截托板层次怪 → 价钱和开通键直接放进卡里右下角（有效期在左下），一整张卡
      // 2026-12-13 用户：过期的点「续费」也进 1 / 2 / 3 个月续费窗（同会员续费价，卡上写一个月的价 28,888）；没开过的照旧 30,000 开通
      const p1 = 30000, short = p1 - bal();   // 2026-12-14 用户：过期 / 没开过都得先买首月 30,000，续费价只给在期会员
      const buy = '<span class="gzvc-buy"><span class="gzvc-pl-t"><small>30 天</small>' + coin() + '<b>' + fmt(p1) + '</b></span>' +
        (short > 0 ? '<button type="button" class="gzvc-pl-b" disabled>还差 ' + fmt(short) + '</button>' : '<button type="button" class="gzvc-pl-b" data-vc="open">开通</button>') + '</span>';
      const cardB = cardN.replace(/<\/div><\/div>$/, buy + '</div></div>');
      /* 2026-12-13 用户：「当会员时为你省下」单独一小块太孤立 → 并进「开通 / 续上后每天」那块顶上，带回报倍数。
       * 两种算法取回报高的那个：过去当会员真省下的（vtot ÷ 真花的 vpaid）、按最近 14 天的玩法估开通后一个月能省的（÷ 30,000）；
       * 都不到 1 倍就整条不出（用户：没收回成本就不写）。估法：签到所得 ×0.5 + 任务所得 ×0.2 + 记牌器 min(局数, 3) × 100 + 有打就算 1 张加倍卡 200 + 外观花费 × 5% */
      const hb = api.me() && api.me().habit ? api.me().habit(14) : [];
      const r0d = r0, perDay = hb.length ? hb.reduce((a, o) => a + o.sg * (r0d.sg - 1) + o.tk * (r0d.tk - 1) + Math.min(o.r, c0) * 100 + (o.r ? x0 * 200 : 0) + o.shop * (1 - r0d.off), 0) / hb.length : 0;
      const est = Math.round(perDay * 30 / 100) * 100, estR = est / 30000;
      const pastR = ever && d.vtot ? d.vtot / vpaid() : 0;
      const usePast = pastR >= estR, roi = Math.max(pastR, estR);
      const was = roi >= 1 ? '<div class="gzvc-roi"><small>' + (usePast ? '你曾经通过会员权益获得' : '按你最近的玩法，开通后每月可多获得') + '</small><div class="gzvc-big">' + coin() + '<b>' + fmt(usePast ? d.vtot : est) + '</b></div><span class="gzvc-roi-x">回报 <b>' + (Math.floor(roi * 10) / 10).toFixed(1) + '</b> 倍</span></div>' : '';
      const perks = '<section class="gzvc-sec">' + was + '<h3><span>' + '开通后可享受会员权益' + '</span></h3><div class="gzvc-today is-6 is-pre">' +
        tile(PERK_IC.sg, '每日签到', '奖励', '×' + r0.sg, 100) + tile(PERK_IC.tk, '每日任务', '奖励', '×' + r0.tk, 100) +
        tile(PERK_IC.ctr, '记牌器', '每日免费', c0 + '<i> 局</i>', 100) + tile(PERK_IC.x2, '加倍卡', '每日免费', x0 + '<i> 张</i>', 100) +
        tile(PERK_IC.mk, '补签免广告', '每日', VT_MK[0] + '<i> 次</i>', 100) + tile(BAG.replace('currentColor', '#1d1b18'), '商店', '', offTxt(r0.off).replace(' 折', '<i> 折</i>'), 100) + '</div></section>';
      const lk = (cat, pv, nm) => '<button type="button" class="gzvc-lk is-lock" data-vl="' + cat + '">' + pv + '<b>' + nm + '</b><small class="gzvc-lock">' + LOCK + '会员专享</small></button>';
      const looks = '<section class="gzvc-sec"><h3><span>会员专属外观</span></h3><div class="gzvc-looks">' +
        lk('back', '<i class="gzvc-pv">' + backHtml('vip', 'tile') + '</i>', '墨金牌背') +
        lk('felt', '<i class="gzvc-pv"><i class="gzsh-felt" style="' + feltCss('vip') + '"></i></i>', '香槟桌布') +
        lk('frame', '<i class="gzvc-pv"><i class="gzsh-fav"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg('vip') + '</i></i>', '会员金框') + '</div></section>';

      /* 2026-12-13 用户：没开过的，资历只放三张卡（金卡下面已写「开通即得」），不要进度条、不写累计、不提示升档；
       * 开过又过期的：到过的那档卡点亮 +「曾是」小签，进度条变灰（暂停），写「已累计 N 天 · 续上接着累计，再 M 天升 X」；另加一块「当会员时一共省下」 */
      const vd = vdays(), tr = vtier(), nx = VT[tr + 1];
      const steps = '<ol class="gzvc-steps">' + VT.map(([dd, nm], i) => '<li class="' + (ever && i === tr ? 'is-was' : '') + '">' + miniCard(i) + (ever && i === tr ? '<span class="gzvc-was">曾是</span>' : '') + '<b>' + nm + '</b><small>' + (dd ? '满 ' + dd + ' 天' : '开通即得') + '</small></li>').join('') + '</ol>';
      const more = '<button type="button" class="gzvc-perkbtn" data-vc="tiers">各卡待遇<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      const pct = nx ? Math.min(100, Math.round((vd - VT[tr][0]) / (nx[0] - VT[tr][0]) * 100)) : 100;
      const rankN = !GZVT ? '' : '<section class="gzvc-sec gzvc-rank"><h3><span>会员等级</span>' + (ever ? '<small>累计 ' + vd + ' 天</small>' : '') + '</h3>' + steps +
        (ever ? '<div class="gzvc-rbar is-pause"><i style="width:' + pct + '%"></i></div>' : '') + more + '</section>';   // 用户：不要说明字
      if (D) return clubHtml(D, cardB, ever ? 'pause' : 'none') + perks + looks.replace('gzvc-sec', 'gzvc-sec gzvc-lookw');
      return '<div class="gzvc-hero">' + cardB + '</div>' + perks + rankN + looks + '<div class="gzvc-endpad"></div>';
    }
    function paintVc(just) {
      if (!vc) return;
      const body = vc.querySelector('.gzvc-in'), y = vc.querySelector('.gzmp-body').scrollTop;
      vc.classList.toggle('is-day', !!(GZVT && GZVN && GZVP && DAY()));
      body.innerHTML = vcHtml();
      if (just) body.querySelector('.gzvc-card').classList.add('is-just');
      if (!vc.__fly) vc.querySelector('.gzsh-bal b').textContent = fmt(bal());
      vc.querySelector('.gzmp-body').scrollTop = y;
    }
    function openVc() {
      if (!Object.keys(backImg).length) grabBacks();
      if (vc) vc.remove();
      vc = document.createElement('div');
      vc.className = 'gzmp is-b is-pol gzsh-shop gzvc';
      vc.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-vc="close" aria-label="返回">' + BACK_SVG + '</button><h2>会员中心</h2><span class="gzsh-bal">' + coin() + '<b data-coins></b></span></div><div class="gzmp-body"><div class="gzmp-in gzvc-in"></div></div>';
      document.body.appendChild(vc);
      vc.addEventListener('click', (e) => {
        const a = e.target.closest('[data-vc]'), l = e.target.closest('[data-vl]');
        if (l) {
          openShop(); tab = l.dataset.vl; pick = 'vip'; paintShop();
          if (!DAY()) setTimeout(() => { const g = shop && shop.querySelector('.gzsh-looks'); if (g) shop.querySelector('.gzmp-body').scrollTo({ top: g.offsetTop - 70, behavior: 'smooth' }); }, 80);
          return;
        }
        if (!a) return;
        if (a.dataset.vc === 'close') { vc.classList.remove('is-on'); const v = vc; setTimeout(() => { v.remove(); if (vc === v) vc = null; }, 320); return; }
        if (a.dataset.vc === 'tiers') { openTiers(vc); return; }
        if (a.dataset.vc === 'renew') { openRenew(vc, (b0) => { vc.__fly = 1; paintVc(true); payFx(b0, vc.querySelector('.gzvc-card'), vc); }); return; }
        if (a.dataset.vc === 'open') {
          const go = () => {
            const b0 = bal(); pull();
            if (vipOn() || !addVip(30, 30000, '会员 30 天')) { relook(); return; }   // 另一个标签页刚开通过：不再收一次首月价
            vc.__fly = 1; paintVc(true); payFx(b0, vc.querySelector('.gzvc-card'), vc);
          };
          if (GZVN) confirmBuy('开通会员 30 天', 30000, go, vc, '开通'); else go();
        }
      });
      paintVc();
      requestAnimationFrame(() => requestAnimationFrame(() => vc.classList.add('is-on')));
    }
    function openShop() {
      if (!Object.keys(backImg).length) grabBacks();
      if (shop) shop.remove();
      pick = null;
      shop = document.createElement('div');
      shop.className = 'gzmp is-b is-pol gzsh-shop';
      shop.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-act="close" aria-label="返回">' + BACK_SVG + '</button><h2>商店</h2><span class="gzsh-vbadge" data-act="vc" role="button" aria-label="会员中心">会员</span><span class="gzsh-bal">' + coin() + '<b data-coins></b></span></div><div class="gzmp-body"><div class="gzmp-in gzsh-in"></div></div>';
      document.body.appendChild(shop);
      shop.addEventListener('click', (e) => {
        const a = e.target.closest('[data-act]'), t = e.target.closest('[data-tab]'), tl = e.target.closest('.gzsh-tile');
        if (t) { tab = t.dataset.tab; pick = null; paintShop(); return; }
        if (tl) { pick = tl.dataset.id; paintShop(); return; }
        if (!a) return;
        if (a.dataset.act === 'close') { shop.classList.remove('is-on'); if (vc) paintVc(); setTimeout(() => { if (shop) { shop.remove(); shop = null; } }, 320); return; }
        if (a.dataset.act === 'use') { d.use[tab] = pick || d.use[tab]; pick = null; save(); applyLooks(); paintShop(); return; }
        if (a.dataset.act === 'buy') { const id = pick, it = CAT[tab].find((x) => x[0] === id); const c = costOf(it[2]); confirmBuy(TAB_NAME[tab] + '「' + it[1] + '」', c, () => {
          const b0 = bal(); pull();
          // 确认框开着的时候会员到期（折扣没了）、或者另一个标签页刚买过：不扣，重画成现在的价 / 已拥有
          if (d.own[tab].includes(id) || costOf(it[2]) !== c || !deal(c, '商店 · ' + it[1], () => { d.own[tab].push(id); d.use[tab] = id; if (c < it[2]) note('dc', it[2] - c); })) { relook(); return; }
          pick = null; applyLooks(); shop.__fly = 1; paintShop(); payFx(b0, shop.querySelector('.gzsh-looks .gzsh-act') || shop.querySelector('.gzsh-tile.is-sel')); }); return; }
        if (a.dataset.act === 'renew') { openRenew(); return; }
        if (a.dataset.act === 'govip') { goVip(); return; }
        if (a.dataset.act === 'vc') { openVc(); return; }
        if (a.dataset.act === 'vip') { confirmBuy('开通会员 30 天', 30000, () => { const b0 = bal(); pull(); if (vipOn() || !addVip(30, 30000, '会员 30 天')) { relook(); return; } shop.__fly = 1; vipJust = true; paintShop(); vipJust = false; payFx(b0, shop.querySelector('.gzsh-mcard, .gzsh-mcx')); }, null, '开通'); }
      });
      paintShop();
      requestAnimationFrame(() => requestAnimationFrame(() => shop.classList.add('is-on')));
    }

    // 清本机商店存档：?gzshopreset=1（只在 localhost）
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]gzshopreset=1/.test(location.search)) { localStorage.removeItem(KEY);   /* 只在本机调试用 */ location.replace(location.href.replace(/[?&]gzshopreset=1/, '')); }
    /* ?gzvpop=b 会员提醒弹窗（2026-12-13 用户：升档、到期要有对应的弹窗）：只在主页面上、没有别的弹窗时出，一次只出一个，每件事只出一次。
     * 到期（d.vexpSeen 记已提醒的那个到期日）> 快到期（还剩 ≤3 天，d.vwarnSeen）> 升档（d.vtSeen 记看过的最高档；老会员第一次进来默默记下、不补弹）。
     * 升档：新卡浮在金光里 +「升级为 X」+ 这档多了什么（旧 → 新，只列变了的）；快到期 / 到期：卡 + 到期日 + 金键续费 / 续上（到期的另写当会员时共获得多少） */
    const GZVPOP = !/[?&]gzvpop=0/.test(location.search);   // 2026-12-13 用户确认上线：默认开，?gzvpop=0 关
    function vpopKind() {
      pull();   // 站长刚补发的会员（acct-pv 直接写存档）：别照手里的旧到期日弹「会员已到期」
      const now = Date.now();
      if (d.vip && !vipOn()) return d.vexpSeen === d.vip ? '' : 'exp';
      if (!vipOn()) return '';
      // 2026-12-13 用户：快到期和升档撞在同一天 → 只弹升档（升档更要紧，要能「前往查看」），快到期往后挪到还剩 ≤2 天再提醒（d.vwarnLate 记推迟过的那个到期日）
      const lim = (d.vwarnLate === d.vip ? 2 : 3) * 864e5, warn = d.vip - now <= lim && d.vwarnSeen !== d.vip;
      let up = false;
      if (GZVT) { const tr = vtier(); if (d.vtSeen == null) { d.vtSeen = tr; save(); } else if (tr > d.vtSeen) up = true; }
      if (up && warn) { d.vwarnLate = d.vip; save(); return 'up'; }
      return warn ? 'warn' : up ? 'up' : '';
    }
    function vpop(kind) {
      const tr = vtier(), m = document.createElement('div'); m.className = 'gzsh-cf gzsh-vpop is-' + kind;
      const art = (cls) => '<div class="gzsh-cfart gzsh-vp-art' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + (kind === 'up' ? '<i class="gzsh-vp-rays"></i>' : '') + bigCard(tr) + '</div>';
      let body = '', keys = '';
      if (kind === 'up') {
        const was = Math.max(0, tr - 1), diff = [['记牌器', '每天 ' + VT_CTR[was] + ' 局', '每天 ' + VT_CTR[tr] + ' 局'], ['加倍卡', '每天 ' + VT_X2[was] + ' 张', '每天 ' + VT_X2[tr] + ' 张'], ['商店', offTxt(VT_RATE[was].off), offTxt(VT_RATE[tr].off)]].filter((r) => r[1] !== r[2]);
        body = art() + '<p class="gzsh-cft gzsh-vp-big">你已升级为' + ['会员', '铂金会员', '黑金会员'][tr] + '</p>';   // 2026-12-13 用户：弹窗里不列权益变化，只写升到哪档
        keys = '<button type="button" data-k="no">我知道了</button><button type="button" data-k="rank" class="is-p is-g">前往查看</button>';
        d.vtSeen = tr;
      } else if (kind === 'warn') {
        const left = Math.max(1, Math.ceil((d.vip - Date.now()) / 864e5));
        body = art() + '<p class="gzsh-cft">会员剩余 ' + left + ' 天</p><p class="gzsh-vp-dt">' + ymd(d.vip) + ' 到期</p>';
        keys = '<button type="button" data-k="no">再想想</button><button type="button" data-k="renew" class="is-p is-g">续费</button>';
        d.vwarnSeen = d.vip;
      } else {
        body = art('is-gone').replace('<small>有效期至</small><b>' + ymd(Date.now() + 30 * 864e5), '<small>到期于</small><b>' + ymd(d.vip)) + '<p class="gzsh-cft">会员已到期</p><p class="gzsh-vp-dt">' + ymd(d.vip) + ' 到期</p>' +
          (d.vtot ? '<p class="gzsh-vp-got"><small>享受会员权益时共获得</small>' + coin() + '<b>' + fmt(d.vtot) + '</b></p>' : '');
        keys = '<button type="button" data-k="no">再想想</button><button type="button" data-k="back" class="is-p is-g">重新开通</button>';   // 2026-12-14 用户：过期要先买首月，不走续费价
        d.vexpSeen = d.vip;
      }
      save();
      m.innerHTML = '<div class="gzsh-cfb is-vip" role="dialog">' + body + '<div class="gzsh-cfk">' + keys + '</div></div>';
      m.addEventListener('click', (e) => {
        const k = e.target.closest('[data-k]');
        if (e.target !== m && !k) return;
        // 2026-12-13 用户：去会员中心不能硬切 → 弹窗缩着淡出（220ms）的同时会员中心从右边滑进来（320ms，在弹窗底下），滑停了再做下一步：
        // 续费 = 升起续费窗 / 开通确认；前往查看 = 平滑滚到「会员等级」、新到的那张卡亮一下（变化在那三张卡和「各卡待遇」里，「会员权益」只写现在的数）
        if (!k || k.dataset.k === 'no') { m.classList.add('is-out'); setTimeout(() => m.remove(), 240); return; }
        m.classList.add('is-leave'); setTimeout(() => m.remove(), 800);   // 底色留着、只收弹窗本身，会员中心从右边滑过来盖住它
        const go = k.dataset.k;
        setTimeout(() => {
          openVc(); if (vc) vc.style.zIndex = '96';   // 压在弹窗的暗底上面滑进来，不露出底下主页面
          setTimeout(() => {
            if (!vc) return;
            if (go === 'rank') {
              const r = vc.querySelector('.gzvc-rank'), body = vc.querySelector('.gzmp-body');
              if (r && body) body.scrollTo({ top: r.offsetTop - 70, behavior: 'smooth' });
              const cur = vc.querySelector('.gzvc-steps li.is-cur, .gzdy .post.is-cur'); if (cur) setTimeout(() => cur.classList.add('is-hi'), 450);
              return;
            }
            const b = vc.querySelector(go === 'renew' ? '[data-vc="renew"]' : '[data-vc="open"]'); if (b) b.click();
          }, 420);
        }, 60);
      });
      document.body.appendChild(m);
      requestAnimationFrame(() => m.classList.add('is-on'));
    }
    if (GZVPOP && window.GZFlow) window.GZFlow.add({ id: 'vip', tier: 'vip', when: () => !!vpopKind(), show: () => vpop(vpopKind()) });   // 排队出（gongzhu-flow.js），不再自己盯着
    else if (GZVPOP) {
      let tries = 0;
      const tick = () => {
        if (++tries > 40) return;
        const foot = document.querySelector('.gz-cover-foot[data-cover-step="main"]');
        const home = foot && foot.getClientRects().length && getComputedStyle(foot).visibility !== 'hidden';
        const busy = Array.from(document.querySelectorAll('.gzsh-cf, .gzsh-rn, .gzmp.is-on, .gzme-low, .gzad, [role="dialog"], [aria-modal="true"]')).some((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
        if (!home || busy) { setTimeout(tick, 1500); return; }
        const k = vpopKind(); if (k) vpop(k);
      };
      setTimeout(tick, 1500);
    }
    root.__gzShop = { openShop, openVc, d, save, applyLooks, match: api.match, vpop, setCtr: (v) => { dropGrid(document.getElementById('gzCenter')); CTRV = v; if (box) { box.remove(); box = null; } lastSig = ''; tick(); } };
    /* 兑换码送会员（2026-12-13 用户：兑换页也能兑会员）：同买会员一样往后叠天数、计入累计会员天数（资历档位），但不记 vpay（白送的不算花钱）。
     * 返回新到期时间和兑换后所在档，给「我的」兑换成功弹窗画卡 */
    grantNow = (days) => {
      const ok = deal(0, '', () => { vtick(); if (!vipOn()) d.vsince = Date.now(); d.vip = Math.max(Date.now(), d.vip || 0) + days * 864e5; }, true);   // 没存进去 ok = false，由叫的那边说
      vipWas = vipSt(); applyLooks();
      if (vc) paintVc();
      return { until: d.vip, tier: vtier(), ok };
    };
    cardNow = (i) => bigCard(i == null ? (vipOn() ? vtier() : 0) : i);   // 不给档位 = 自己现在这档（名字、到期日本来就是真的）
    vcOpen = openVc;
    everNow = () => !!(d.vip || d.vsince);
  }

  let grantNow = null, startNow = null, cardNow = () => '', vcOpen = () => {}, everNow = () => false;

  let vipNow = () => false;
  let noteNow = () => {};
  let rateNow = () => ({ sg: 1.2, tk: 1.2, off: 0.9 });
  let mkCapNow = () => 1;
  root.GongzhuShopPv = { create, vip: () => vipNow(), note: (k, n) => noteNow(k, n), rates: () => rateNow(), mkCap: () => mkCapNow(), grant: (n) => (grantNow ? grantNow(n) : null), start: (m) => { if (startNow) startNow(m); }, card: (i) => cardNow(i), openVc: () => vcOpen(), ever: () => everNow() };
})(window);
