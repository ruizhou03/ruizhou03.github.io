/* 拱猪 · 商店 / 会员 —— 由 gongzhu.js loadShopPv 加载（2026-12-13 上线默认开，?gzshop=0 关）
 *
 *   商店：主页「新手教程 / 设置」旁加「商店」，「我的」右上「兑换」左边加「商店」。上面会员（3 万 / 30 天），下面外观（牌背 / 桌布 / 头像框），点一款上面小牌桌当场换上看。
 * 一律扣真猪币（gongzhu-me-pv.js pay），存档 gz.shop.v1。
 * 记牌器、加倍卡两样道具 2026-12-23 用户决定整个拿掉（绝版，单机 / 联机 / 会员权益都不再有）。只留着看得见的历史：
 *   流水里「记牌器」「加倍卡」照旧归在商店（gongzhu-ledger.js），会员中心「本月获得」当月用过的照旧列（d.vlog 的 ctr / x2）；
 *   拿掉之前已经付过加倍卡、还没打完的那一盘照样 ×2 算完（match.x2，见 tick / paintSeat 和 gongzhu.js 结算）。
 */
(function (root) {
  'use strict';
  const KEY = 'gz.shop.v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return null; } };   // null = 存着的读不懂
  const fmt = (n) => n > 5e14 ? '∞' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // 记牌器 / 加倍卡的图标：只剩会员中心「本月获得」的历史行在用
  const CTR_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="2.5" width="15" height="19" rx="2.2" fill="#fffdf8" stroke="currentColor" stroke-width="1.5"/><g stroke="#b4392c" stroke-width="1.7" stroke-linecap="round"><path d="M8.2 7h7.6M12 7v10.3M12 11.8h3.2M8.8 11.2v6.1M7.6 17.3h8.8"/></g></svg>';
  const X2_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="#fbf6ec" stroke="#b4392c" stroke-width="1.8" transform="rotate(-8 12 12)"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="700" fill="#b4392c" font-family="Georgia,serif" transform="rotate(-8 12 12)">×2</text></svg>';
  const BACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const G = window.GZIC, BAG = G.svg('shop');   // 每个名称的图标都从 gongzhu-icons.js 取
  const PERK_IC = {
    ctr: CTR_IC.replace('currentColor', '#1d1b18'),
    x2: X2_IC,
    mk: G.ink('makeup'),
    gold: G.vip(),
    sg: G.ink('sign'),
    tk: G.ink('task'),
    lk: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.6" stroke-linejoin="round"><rect x="6" y="3.5" width="12" height="17" rx="2"/><rect x="8.3" y="5.8" width="7.4" height="12.4" rx="1" stroke="#a9802f" stroke-width="1.1"/><ellipse cx="12" cy="12" rx="2.6" ry="1.9" stroke="#b4392c" stroke-width="1.4"/><path d="M11.1 11.6v.8M12.9 11.6v.8" stroke="#b4392c" stroke-width="1.3" stroke-linecap="round"/></svg>',
  };

  // ── 目录 ── 会员专属款（价 -1）排第二、紧跟默认款（2026-12-14 用户）
  // 价格 2026-12-24 重定（奖励收紧到五六成以后，原来 10,000–30,000 的都太贵）：只换底色的牌背一个价，纯色桌布最便宜，猪鼻头像框 12,000
  const CAT = {
    back: [['o', '酒红猪鼻', 0], ['vip', '墨金', -1], ['shan', '千里江山', -1], ['qing', '晴山', 10000], ['pond', '荷塘', 10000], ['snow', '雪地', 10000], ['wheat', '麦田', 10000], ['moon', '月亮猪鼻', 15000], ['q', '墨绿', 6000], ['r', '藏青', 6000], ['s', '炭黑', 6000], ['t', '豆沙', 6000], ['v', '酒紫', 6000], ['n', '金猪鼻', 12000], ['p', '金猪头', 50000], ['g', '朱红金猪', 80000]],
    felt: [['paper', '宣纸', 0], ['vip', '千里江山', -1], ['celadon', '青瓷', 4000], ['apricot', '杏黄', 4000], ['bamboo', '竹影', 20000], ['lilac', '雪青', 20000], ['ink', '水墨', 8000], ['qing', '晴山', 10000], ['pond', '荷塘', 10000], ['snow', '雪地', 10000], ['wheat', '麦田', 10000]],
    frame: [['none', '无', 0], ['vip', '会员金框', -1], ['gold', '金线', 20000], ['snout', '猪鼻', 12000], ['suits', '花色', 30000]],
  };
  /* 下架的（2026-12-24 用户精简；金猪鼻牌背 n 同日晚些时候也下架，用户说丑；纯色桌布除默认的宣纸外也都拿掉；同日用户再撤下五款换底色的牌背：豆沙 t 留着底稿，以后可能给女生用，墨绿 / 藏青 / 炭黑 / 酒紫不再要，样式只为买过的人留着）：不再出售，商店里看不到；买过的人照旧看得到、照旧能用，猪币不白花 */
  const OFF = { back: ['p', 'g', 'n', 'q', 'r', 's', 't', 'v'], felt: ['bamboo', 'lilac', 'celadon', 'apricot', 'ink'], frame: ['gold', 'suits'] };
  const BACK_ART = ['shan', 'qing', 'pond', 'snow', 'wheat'];   // 画在 assets/images/gongzhu/back/ 里的牌背（样式在 gongzhu-back-pv.css 末尾，改了图两处 ?v= 都要加 1）
  const TAB_NAME = { back: '牌背', felt: '桌布', frame: '头像框' };
  /* 互动（12-24 上线，?gzemx=0 关掉，2026-12-24 用户：互动能不能有花猪币买的、会员才有的）：图和动画在 gongzhu-emx.js，没加载就没有这一栏。
   * 买断；没有「使用」这回事，有了就在牌桌上的互动面板里随时能扔。只在新布局里卖（上半页大图 = 当场演一遍） */
  const EMX = root.GongzhuEmoX || null;
  if (EMX) {
    CAT.emo = [['tea', '奶茶', 5000], ['pinch', '捏脸', 6000], ['ufo', '飞碟', -1], ['fire', '烟花', 10000], ['koi', '锦鲤', -1], ['skate', '滑板', 8000], ['plug', EMX.NAMES.plug, 5000]];   // 哪几样对真人、哪几样对机器人：EMX.SETS；两边都有的买一次两边都能用
    if (EMX.ONE) CAT.emo = CAT.emo.filter(([id]) => EMX.SHELF.includes(id));
    OFF.emo = []; TAB_NAME.emo = '互动';
  }
  /* 牌面（2026-12-25 用户：整副 52 张都重画了，单独卖，配哪块桌布都行）：画在 gongzhu-cardskin.js，没加载 / ?gzcf=0 就没有这一栏。只在新布局里卖。
   * 千里江山和同名的牌背、桌布一样是会员专属、不单卖（2026-12-25 用户）；上线头半天卖过 15,000，买过的人在 own 里，一直能用 */
  if (root.GongzhuCardSkin && root.GongzhuCardSkin.ON) {
    CAT.face = [['std', '经典', 0], ['shan', '千里江山', -1], ['qing', '晴山', 15000], ['pond', '荷塘', 15000], ['snow', '雪地', 15000], ['wheat', '麦田', 15000]].filter(([id]) => id === 'std' || window.GongzhuCardSkin.has(id));
    OFF.face = []; TAB_NAME.face = '牌面';
  }
  const FELT = {
    paper: { bg: '#f3eee3' },
    celadon: { bg: '#dfe9e1', pat: 'radial-gradient(circle at 20% 25%, rgba(255,255,255,.35), transparent 40%), radial-gradient(circle at 80% 75%, rgba(255,255,255,.28), transparent 38%)' },
    apricot: { bg: '#f4e6c8' },
    bamboo: { bg: '#e4ead8', pat: 'repeating-linear-gradient(90deg, rgba(111,143,87,.10) 0 7px, transparent 7px 58px)' },
    lilac: { bg: '#e7e3ee' },
    ink: { bg: '#ecebe6', pat: 'radial-gradient(ellipse at 15% 85%, rgba(29,27,24,.10), transparent 45%), radial-gradient(ellipse at 90% 10%, rgba(29,27,24,.07), transparent 40%)' },
    /* 有图案的桌布（2026-12-24 用户：纯色的不值 1 万）：sky 底色渐变，art 一层一张图 [文件, 竖屏位置, 竖屏大小, 横屏位置, 横屏大小]；
     * tile / strip = 商店小格子 / 坡上那条，mini / scene = 新布局的小格子 / 上半页大图里怎么摆，buy = 购买弹窗里怎么摆 [第几层, 位置, 大小]。第几层也可以直接写文件名（只给小格子用的图）：
     * 会员中心的千里江山就是单画的一张近景（2026-12-24 用户：缩小后核心元素没呈现出来），山铺满、红日完整、金线加粗
     * 用户定的规矩：图案任何时候都不能碰到牌桌中间表示花色的那一块；主图一律靠右下，左下留给自己的名字 */
    vip: { bg: '#f1e4c6', sky: 'linear-gradient(180deg, #f6eedb 0%, #f1e4c6 62%, #e9d8b0 100%)', art: [
      ['jiangshan-hills', 'right bottom', 'auto 37%', 'right bottom', 'max(64%, 540px) auto'], ['jiangshan-cloud', '7% 28%', '112px', '24% 27%', '136px'], ['jiangshan-cloud', '91% 36%', '74px', '72% 21%', '92px']],
    tile: [['jiangshan-tile', '50% 80%', 'cover']], strip: [[0, '100% 100%', 'auto 128px']], scene: [[0, 'right bottom', 'auto 52%'], [1, '56% 32%', '84px']], mini: [[0, '100% 100%', 'auto 58%'], [1, '10% 18%', '28px']] },
    qing: { bg: '#fcebe0', sky: 'linear-gradient(180deg, #fdf5ec 0%, #fcebe0 50%, #f9dfd2 100%)', art: [
      ['qing-hills', 'right bottom', 'auto 38%', 'right bottom', '100% auto'], ['qing-sun', '86% 30%', '130px', '70% 26%', '140px'], ['qing-clouds', '0 34%', '100% auto', '4% 22%', '34% auto']],
    tile: [[0, '86% 100%', 'auto 74%'], [1, '14% 8%', '34px']], strip: [[0, '100% 100%', 'max(100%, 400px) auto']], scene: [[0, 'right bottom', 'max(100%, var(--sh) * 1.42) auto'], [1, '90% 36%', '104px'], [2, '0 44%', 'min(100%, 460px) auto']], buy: [[0, '100% calc(100% - 4px)', '150% auto'], [1, '40% 14%', '104px'], [2, '0 12%', '100% auto']], mini: [[0, '97% 100%', 'auto 56%'], [1, '82% 12%', '26px']] },
    pond: { bg: '#d8e9e3', sky: 'linear-gradient(180deg, #eaf3ee 0%, #d8e9e3 55%, #bcd9d1 100%)', art: [
      ['pond-lotus', 'right bottom', 'auto 36%', 'right bottom', 'auto min(47%, 400px)'], ['pond-pads', 'left 30%', '128px', 'left 22%', '168px']],
    tile: [[0, '60% 30%', 'auto 118%']], strip: [[0, '100% 60%', 'auto 170px']], scene: [[0, 'right bottom', 'auto 64%']], buy: [[0, 'right calc(100% - 6px)', 'auto 100%'], [1, 'left 22%', '92px']], mini: [[0, '78% 100%', 'auto 66%']] },
    snow: { bg: '#e3ebf1', sky: 'linear-gradient(180deg, #eef3f6 0%, #e3ebf1 60%, #d5e2ea 100%)', art: [
      ['snow-pines', 'right bottom', 'auto 30%', 'right bottom', 'auto min(46%, 350px)'], ['snow-steps', 'right 74%', '32% auto', '0 0', '0 0'], ['snow-steps-wide', '0 0', '0 0', '80% 58%', 'auto 58%'],
      ['snow-flakes', '0 0', '100% auto', '0 12%', '38% auto'], ['snow-flakes2', '0 100%', '100% auto', '96% 20%', '38% auto']],
    tile: [[0, '100% 100%', 'auto 92%'], [1, '10% 0', 'auto 150%']], strip: [[0, '100% 100%', 'auto 136px'], [2, '14% 0', 'auto 220px']], scene: [[0, 'right bottom', 'auto 62%'], [1, '42% 140%', 'auto 76%'], [3, '0 0', 'min(100%, 460px) auto'], [4, '100% 12%', 'min(100%, 460px) auto']], buy: [[0, 'right calc(100% - 8px)', 'auto 96%'], [1, '16% 150%', 'auto 96%'], [3, '0 0', '100% auto'], [4, '100% 12%', '100% auto']], mini: [[0, '100% 100%', 'auto 64%'], [1, '14% 0', 'auto 150%']] },
    wheat: { bg: '#fbefd0', sky: 'linear-gradient(180deg, #fdf7e7 0%, #fbefd0 55%, #f8e4b4 100%)', art: [
      ['wheat-field', 'right bottom', 'auto 37%', 'right bottom', '100% auto'], ['wheat-sun', '88% 28%', '128px', '76% 17%', '170px'], ['wheat-birds', '9% 31%', '96px', '24% 24%', '124px']],
    tile: [[0, '94% 0', 'auto 118%'], [1, '-4px -4px', '36px']], strip: [[0, '100% 40%', 'max(100%, 446px) auto']], scene: [[0, 'right bottom', 'max(100%, var(--sh) * 1.5) auto'], [1, '86% 34%', '96px'], [2, '52% 26%', '78px']], buy: [[0, 'right bottom', '160% auto'], [1, '40% 24%', '104px'], [2, '10% 20%', '84px']], mini: [[0, '91% 100%', 'auto 70%'], [1, '80% 10%', '30px']] },
  };
  const feltUrl = (f) => '/assets/images/gongzhu/felt/' + f + '.svg?v=3';   // 改了图要把 v 加 1
  /* 商店新布局（2026-12-24 用户：牌背看得清，桌布要全屏看才看得出美感；同日点头上线）：上半页固定不动，看桌布时整块桌布铺满上半页、还能「全屏预览」，
   * 下面只有外观那几排自己滚；?gzsl=0 回旧布局（当前标签页记住） */
  const LAY = (() => {
    const q = /[?&]gzsl=(\w+)/.exec(location.search);
    try { if (q) sessionStorage.setItem('gzsl.pv', q[1]); return sessionStorage.getItem('gzsl.pv') !== '0'; } catch (_) { return !q || q[1] !== '0'; }
  })();
  /* 搭配预览（2026-12-26 用户：桌布、牌背、牌面要能跨分类挑、合起来看，原来只能在一类里看一件；2026-12-25 晚用户说上线，?gzmix=0 回旧）：
   * 这三类点开看过的一直留着，换分类不丢；大图、全屏预览都按「挑中的 + 正在用的」拼成一套；底下只留一颗键，管正在看的那件，已解锁的「全部使用」一次换上；
   * 购买弹窗里顺手能把搭着的另外几件一起勾上（2026-12-25 用户：购物车 + 加入购物车 + 购买三颗键臃肿，从头做就不要购物车） */
  const MIX = LAY && !/[?&]gzmix=0\b/.test(location.search);
  // at 不写 = 牌桌（横竖屏位置不同，写成变量，gongzhu-shop-pv.css 的 #gzTable.is-art 来取）；'tile' = 小格子，'strip' = 坡上那条
  const feltCss = (id, at) => {
    const f = FELT[id] || FELT.paper, base = 'background-color:' + f.bg + ';background-image:';
    if (!f.art) return base + (f.pat || 'none');
    const ls = at ? f[at] : f.art.map((a, i) => [i]), img = ls.map(([i]) => 'url(' + feltUrl(f.art[i] ? f.art[i][0] : i) + ')').join() + ',' + f.sky;
    if (at) return base + img + ';background-repeat:no-repeat;background-position:' + ls.map((l) => l[1]).join() + ',0 0;background-size:' + ls.map((l) => l[2]).join() + ',100% 100%';
    const col = (k, z) => f.art.map((a) => a[k]).join() + ',' + z;
    return base + img + ';--fp:' + col(1, '0 0') + ';--fs:' + col(2, '100% 100%') + ';--fpl:' + col(3, '0 0') + ';--fsl:' + col(4, '100% 100%');
  };
  // 牌变淡时往牌面上盖的颜色（gongzhu.css 的 --gz-felt）：桌布最浅的那一头，盖上去才像淡掉的牌，不发黄
  const feltTone = (id) => { const f = FELT[id] || FELT.paper; return ((f.sky || '').match(/#[0-9a-f]{6}/) || [f.bg])[0]; };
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
    const d = load() || {}, str = JSON.stringify, FREE = Object.assign({ back: 'o', felt: 'paper', frame: 'none' }, CAT.face && { face: 'std' });
    function norm() {
      ['own', 'use'].forEach((k) => { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });   // 存着的这一块坏了：当没有，别让游戏打不开
      Object.keys(FREE).forEach((k) => { if (!Array.isArray(d.own[k])) d.own[k] = [FREE[k]]; d.use[k] = d.use[k] || FREE[k]; });
      if (EMX && !Array.isArray(d.own.emo)) d.own.emo = [];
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
        if (k === 'own' && d.own && now.own && str(d.own) !== str(seen.own)) Object.keys(Object.assign({}, now.own, d.own)).forEach((c) => { d.own[c] = [...new Set((now.own[c] || []).concat(d.own[c] || []))]; });
        else if (k === 'vacc' || k === 'vlast' || str(d[k]) === str(seen[k])) { if (now[k] === undefined) delete d[k]; else d[k] = now[k]; }
      });
      seen = JSON.parse(str(now)); norm();   // 要存一份拷贝：和 d 共用同一个对象的话，别处改过以后这一页第一次换 / 买外观会被当成「别处改的」退回去（2026-12-24）
    }
    // 写完读回来对一下：手机存满时 setItem 会失败，返回 false
    function save() {
      pull();
      const t = str(d);
      let ok = false;
      try { localStorage.setItem(KEY, t); } catch (_) { /* 无痕 / 存满 */ }
      try { ok = localStorage.getItem(KEY) === t; } catch (_) { /* 浏览器关掉了网站数据：连读都会报错，以前整个商店就装不上了 */ }
      if (ok) seen = JSON.parse(t);
      return ok;
    }
    norm();
    ['x2next', 'ctrNext', 'ctrPick', 'x2pick', 'ctrOpen', 'ctr', 'pre', 'vipCtr', 'vipX2'].forEach((k) => delete d[k]);   // 记牌器 / 加倍卡拿掉了：开关和每日次数不用再记（d.x2m 留着，见 tick）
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
    /* 撤下的互动，买过的按原价把猪币退回去（2026-12-25 用户拿走拔电源、滑板；锦鲤是会员专属，没人单买）。
     * 退过记在 d.rfd，每样只退一次；d.own 里那条留着不删——几个标签页的 own 是取并集，删了还会并回来。
     * 哪天滑板放回来：退过的要重新买，has() 得先看 d.rfd */
    const EMO_GONE = { plug: ['拔电源', 5000], skate: ['滑板', 8000] };
    function emoRefund() {
      Object.keys(EMO_GONE).forEach((id) => {
        pull();
        if (!d.own.emo.includes(id) || (d.rfd && d.rfd[id])) return;
        d.rfd = Object.assign({}, d.rfd, { [id]: Date.now() });
        if (save() && api.me().pay(EMO_GONE[id][1], '商店 · 退回' + EMO_GONE[id][0]) !== false) return;
        d.rfd = Object.assign({}, d.rfd); delete d.rfd[id]; save();   // 没存进去：下次打开再退
      });
    }
    const T = () => window.GZClock.now();   // 会员的事一律用这个钟（手机日期不准时按网站的真实时间校正，gongzhu-me-pv.js）
    const vipOn = () => !!(d.vip && d.vip > T());
    vipNow = vipOn;
    /* ?gzvp=b（2026-12-13 预览，用户：会员每天有特定福利、签到任务乘系数、商店打折）：会员签到 ×1.5、任务 ×1.2（gongzhu-me-pv.js 发），
     * 商店外观 9 折（乘完不取整；续费已有档位价，不再打折） */
    const GZVP = !/[?&]gzvp=0/.test(location.search), VP_OFF = 0.9;   // 2026-12-13 用户说上线：默认开，?gzvp=0 回旧
    const disc = () => GZVP && vipOn();
    /* ?gzvt=b 会员资历（2026-12-13 用户同意的折中）：只看累计当会员的天数（开通、续费都算，断了不清零、只是暂停累计），
     * 0–89 天金卡、90–179 天铂金卡、180 天起黑金卡。卡面、名字后的签、头像金边跟着变，签到 / 任务 / 商店折扣见 VT_RATE。
     * 累计 d.vacc（毫秒，算到 d.vlast 为止）= 一共拿到过的会员天数 d.vgot − 还没用掉的（d.vip − 现在）；d.vgv = d.vgot 是照哪个到期日算的。
     * 2026-12-26 刁钻测试改的：以前是把 [vlast, 现在] 一段段加上去，手机日期往后拨、再拨回来就多加一段，30 天会员几分钟能刷成黑金 */
    const GZVT = !/[?&]gzvt=0/.test(location.search);   // 2026-12-13 用户说上线：默认开，?gzvt=0 回旧
    const VT = [[0, '金卡'], [90, '铂金卡'], [180, '黑金卡']];
    function vtick() {
      const now = T();
      if (d.vlast == null) { d.vlast = d.vsince || now; d.vacc = 0; }
      const till = d.vip || 0;
      if (d.vgot == null || d.vgv !== till) { d.vgot = (d.vacc || 0) + Math.max(0, till - d.vlast); d.vgv = d.vv = till; d.vs = 0; }   // 第一次，或到期日在别处改过（补偿、换账号、旧版网页）：从存着的累计推出来
      d.vacc = Math.max(0, d.vgot - Math.max(0, till - now));
      d.vlast = now;
    }
    // 加会员天数（买、兑换码、宝箱、礼盒都走这里）：从今天或现在的到期日往后叠
    function vadd(days) {
      vtick();
      if (!vipOn()) d.vsince = T();
      d.vip = d.vgv = Math.max(T(), d.vip || 0) + days * 864e5;
      d.vgot += days * 864e5; d.vs = (d.vs || 0) + days * 864e5;
      window.GZClock.ask();
    }
    /* 问到真实时间就核对一次到期日：d.vv = 上次核对过的到期日、d.vr = 那时的真实时间、d.vs = 从那以后加过的会员（毫秒）。
     * 到期日最晚 = 现在（或上次的到期日）往后加 d.vs，超出来的是当时日期调快多算的；最早 = 上次核对那时往后加 d.vs，比它还早是当时日期调慢少算的，补上 */
    function vcheck() {
      if (all()) return;
      pull(); vtick();
      const now = T(), base = d.vv || 0, s = d.vs || 0, was = d.vip;
      if (s) {
        const top = Math.max(now, base) + s, low = Math.max(d.vr || 0, base) + s;
        if (d.vip > top + 36e5) d.vip = top; else if (d.vip < low) d.vip = low;
        if (d.vip !== was && d.vsince > now) d.vsince = now;
      }
      if (!d.vip) return;
      d.vgv = d.vv = d.vip; d.vr = now; d.vs = 0;
      vtick(); save();
      if (vipSt() === vipWas && d.vip === was) return;
      relookAll();
    }
    /* 全解锁（特供兑换码，2026-12-25 用户）：认账本里有没有那枚码（gongzhu-me-pv.js GZAll），这里只把会员到期日对上：有 = 永久、黑金档，没有了 = 退回兑换前的到期日。
     * 外观不往 d.own 里塞，看 all() 就行：以后新上架的自然也有 */
    const AL = window.GZAll, all = () => d.vip >= AL.EVER;
    function syncAll() {
      pull();
      const on = AL.on();
      if (on === all()) return;
      vtick();
      if (on) { if (!vipOn()) d.vsince = T(); d.vip0 = d.vip || 0; d.vip = AL.EVER; d.vtSeen = 2; }
      else { d.vip = d.vip0 || 0; delete d.vip0; }
      save(); vipWas = vipSt(); applyLooks();
      if (shop && !shop.__fly) paintShop();
      if (vc && !vc.__fly) paintVc();
    }
    /* 当了几天会员：正当着 = 今天是第几天（刚开通就是第 1 天）；已经到期 = 一共当满几天。
     * 以前到期了也多数「今天」这一天，买 30 天到期后写「累计 31 天」；「再当 N 天」也多写一天，第 90 天就升的，第 89 天还写再当 2 天（2026-12-26 刁钻测试第二十六轮） */
    const vdays = () => { vtick(); const n = (d.vacc || 0) / 864e5; return vipOn() ? Math.floor(n) + 1 : Math.max(1, Math.ceil(n - 0.05)); };
    // 会员一共花了多少猪币（12-13 起记 d.vpay；更早开过的按累计天数每 30 天 30,000 估）
    const vpaid = () => d.vpay || Math.ceil(vdays() / 30) * 30000;
    const vtier = () => (!GZVT ? 0 : all() ? 2 : vdays() >= 180 ? 2 : vdays() >= 90 ? 1 : 0);
    // 各档倍数 / 折扣
    const VT_RATE = [{ sg: 1.2, tk: 1.2, off: 0.95 }, { sg: 1.3, tk: 1.3, off: 0.9 }, { sg: 1.5, tk: 1.5, off: 0.85 }];
    // 2026-12-14 用户定：签到、每日任务（含看视频领）都按档 金卡 ×1.2 / 铂金 ×1.3 / 黑金 ×1.5
    // 2026-12-13 用户（别小气）：签到 / 任务各档一样 ×1.5 / ×1.2；商店 95 / 9 / 85 折（黑金我选 85，不到 8 折）
    const VT_MK = [1, 1, 1];   // 每天能补签几天：三档会员和普通玩家一样都是 1 天，会员只是免广告（2026-12-23 用户定；之前写过不限次、2 天）
    const mkCap = () => (GZVT ? VT_MK[vtier()] : VT_MK[0]);
    mkCapNow = mkCap;
    const rate = () => (GZVT ? VT_RATE[vtier()] : { sg: 1.2, tk: 1.2, off: VP_OFF });
    const offTxt = (o) => { const n = Math.round(o * 100); return (n % 10 ? n : n / 10) + ' 折'; };
    rateNow = rate;
    const costOf = (p) => (p > 0 && disc() ? Math.round(p * rate().off) : p);
    /* 会员账本（会员中心「本月为你省下」）：按月记，签到 / 任务 / 外观折扣记多得或少付的，补签只记次数（省的是看视频），续费记比原价少付的；
     * 12-23 以前当月用过的免费记牌器 / 加倍卡（ctr / x2，按原价算）还在里面，照旧列出来 */
    const monthKey = () => { const t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1); };
    function note(kind, saved, item) {   // item = 买外观时 { w 名字, a 原价 }：收益明细要写得出是哪一件（账上只有折后价）
      pull();
      const k = monthKey();
      if (item) d.vdt = (d.vdt || []).concat({ t: Date.now(), w: item.w, a: item.a, n: saved });
      if (d.vlog && d.vlog.m !== k) d.vold = (d.vold || []).concat(d.vlog);   // 换月：上个月的合计留着，收益明细的「累计」要用
      if (!d.vlog || d.vlog.m !== k) d.vlog = { m: k, mk: 0, rn: 0, rnS: 0, bn: 0, bnS: 0, dc: 0, dcS: 0 };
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

    // ── 外观套到牌桌上 ──
    const isVip = (cat, id) => (CAT[cat].find((x) => x[0] === id) || [])[2] < 0;   // 会员专属款（价 -1）
    const byVip = (cat, id) => isVip(cat, id) && !d.own[cat].includes(id);   // 靠会员才能用着的：自己买下过的不算（千里江山牌面单卖过半天）
    let trying = null;   // 全屏预览正在牌桌上试的那几样：{ felt, face, back }，没写的照正在用的（见 openFull）
    function applyLooks() {
      const h = document.documentElement;
      [...h.classList].filter((c) => /^gzk-/.test(c)).forEach((c) => h.classList.remove(c));
      // 会员专属外观：会员到期了自动换回默认（不删，续上会员又回来）
      const bk = (trying && trying.back) || (isVip('back', d.use.back) && !vipOn() ? 'o' : d.use.back);
      h.classList.add('gzk-' + bk);
      if (BACK_ART.includes(bk)) new Image().src = '/assets/images/gongzhu/back/' + bk + '.svg?v=6';   // 先下好，发牌时图就在
      const t = document.getElementById('gzTable'), ft = isVip('felt', d.use.felt) && !vipOn() ? 'paper' : d.use.felt, art = (FELT[ft] || FELT.paper).art;
      h.dataset.gzft = ft;   // 结算页、领奖台的布景跟着桌布走（gongzhu-day-pv.js settle / podium）
      const tf = (trying && trying.felt) || ft;
      if (t) { t.style.cssText += ';' + feltCss(tf) + ';--gz-felt:' + feltTone(tf); t.classList.toggle('is-art', !!(FELT[tf] || FELT.paper).art); t.classList.toggle('is-qing', tf === 'qing'); }
      if (root.GongzhuLive) root.GongzhuLive.set(tf, FELT[tf]);   // 会动的桌布（gongzhu-felt-live.js，?gzlive=0 时没有它）
      if (CAT.face && api.skin) api.skin.set((trying && trying.face) || (byVip('face', d.use.face) && !vipOn() ? 'std' : d.use.face));
      if (art) art.forEach((a) => { new Image().src = feltUrl(a[0]); });   // 牌桌还没露出来浏览器不会去下，先下好，进牌桌时图就在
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
    // 会员到期 / 升档 / 别处开通了：主页面、「我的」上的会员标志和倍率也要跟着换，不然任务页还写着 +360、领到手 300
    function relookAll() { relook(); const M = api.me(); if (M && M.refresh) M.refresh(); }
    addEventListener('storage', (e) => { if (e.key === KEY || e.key === 'gz.mepv.v1' || e.key == null) { pull(); if (vipSt() !== vipWas) relookAll(); else relook(); } });   // 猪币变了也重画：开着的商店、会员中心写的余额不能是旧的

    // 牌背缩略图：先把 html 上正用着的牌背类摘掉，每款各放一小块、一次全读出来，再装回去（同步做完，不会闪）
    // 以前一款一款换 html 上的类，每换一次整页样式重算一遍，慢手机第一次点开商店 / 会员中心要多等小半秒（2026-12-27 刁钻测试第三十一轮）
    const backImg = {}, backCol = {};
    function grabBacks() {
      const h = document.documentElement, keep = [...h.classList].filter((c) => /^gzk-/.test(c)), box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-99px;top:0';
      box.innerHTML = CAT.back.map(([id]) => '<div class="gzpg gzk-' + id + '"><span class="gz-back"></span></div>').join('');
      h.classList.remove(...keep);
      document.body.appendChild(box);
      CAT.back.forEach(([id], i) => {
        const cs = getComputedStyle(box.children[i].firstChild); backImg[id] = cs.backgroundImage; backCol[id] = cs.backgroundColor;   // 底色一起抄：图还没下来（或者断了）时先看到这个颜色，不是一块白的
      });
      box.remove();
      h.classList.add(...keep);
    }
    const backHtml = (id, cls) => '<i class="gzsh-bk ' + (cls || '') + '" style="background-color:' + (backCol[id] || 'transparent') + ';background-image:' + (backImg[id] || 'none').replace(/"/g, '&quot;') + '"></i>';

    function tick() {
      const m = api.match();
      if (m && !m.__gzsh) {
        m.__gzsh = 1;
        if (d.x2m && d.x2m === m.seed && !m.x2 && !m.online) m.x2 = 1;   // 拿掉加倍卡之前付过、还没打完的那一盘：照样 ×2 算完
      }
      if (vipSt() !== vipWas) relookAll();
      paintSeat(m); paintTag(); paintVn(m);
    }
    /* ?gzvn2=a|b（2026-12-14 预览，用户：联机里会员要不要特殊标志、昵称字体会不会变）。
     * 现网：只有自己屏幕上自己的名字变金（.gzsh-vip #gzSeat0），别人看不到——会员只记在本机，服务器不知道谁是会员。
     *  a 只改名字颜色：金卡金字 / 铂金卡银灰字 / 黑金卡黑底金字小牌
     *  b 名字颜色同 a，名字后再跟一颗小菱形猪鼻（会员的图标，底色同会员卡：金 / 铂金 / 黑金；2026-12-25 用户：一个名称只对应一个图标，原来的小皇冠换掉）
     * 牌桌四家、每局结算、领奖台的名字都照这个画。别人的档位要服务器在房间里带上（每位玩家多一个 vt：-1 不是会员 / 0 金 / 1 铂金 / 2 黑金），
     * （zircon-urge profile 动作收 vt、players[].vt 发给大家；gongzhu.js 给 api.vtAt / myVt / act）；本机看样子加 &gzvdemo=1：三家机器人假装分别是 金 / 铂金 / 黑金 */
    // 2026-12-14 用户选 a 上线；2026-12-15 用户改定 b（名字颜色 + 小皇冠签）为默认：?gzvn2=a 回只改颜色，?gzvn2=0 回旧（只有自己名字变金）
    const VN2 = /[?&]gzvn2=0/.test(location.search) ? '' : (/[?&]gzvn2=([ab])/.exec(location.search) || [])[1] || 'b';
    const VDEMO = /[?&]gzvdemo=1/.test(location.search);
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
      if (VN2 === 'b' && t >= 0) { if (!cr) el.insertAdjacentHTML('beforeend', '<i class="gzvn-cr" aria-label="' + ['会员', '铂金会员', '黑金会员'][t] + '">' + G.vipTag() + '</i>'); }
      else if (cr) cr.remove();
    }
    function paintVn(m) {
      if (!VN2) return;
      sendVt(m);
      markVn(m);
    }
    function markVn(m) {
      document.documentElement.classList.add('gzvn-on');
      const dlgs = document.querySelectorAll('.gz-dialog');   // 每 250 毫秒来一次：先找到座位 / 弹窗再往里找，别整页从头翻八遍
      for (let s = 0; s < 4; s++) {
        const t = vnTier(m, s);
        const seat = document.getElementById('gzSeat' + s);
        if (seat) seat.querySelectorAll('.gz-name, .gz-lobby-name').forEach((n) => vnMark(n, t));   // 牌桌 + 等人页
        dlgs.forEach((D) => D.querySelectorAll('[data-seat="' + s + '"] .gz-fin-nm, [data-seat="' + s + '"] .gzb-nm, [data-seat="' + s + '"] .gzv-nm, .gzv-by[data-seat="' + s + '"]').forEach((n) => vnMark(n, t)));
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
    /* 头像框（2026-12-13 用户：牌桌上头像套框像土星、太臃肿，影响牌桌）：牌桌上一律不画，只套在自己的大头像外面。
     * 原来套在「我的」顶上，那一页 12-23 拆掉以后框就哪儿都看不见了（2026-12-26 刁钻测试）：现在套在菜单顶上那个头像外面，gongzhu-mn-pv.js 摆菜单时来要 */
    frameNow = () => { const id = using('frame'); return FRAME_SVG[id] ? frameSvg(id) : ''; };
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
    setInterval(tick, 250);
    /* 2026-12-22 用户：会员进对局时名字一会儿黑、一会儿又变回会员色。根因：等人页每来一条房间消息、进牌桌、断线重画都会把名字整个重建，
     * 会员色却要等上面 250ms 一次的巡查才补上。现在名字一重建就当场补（MutationObserver 在画到屏幕之前跑），巡查照旧兜底 */
    if (VN2) {
      const mo = new MutationObserver(() => markVn(api.match()));
      api.els.seats.concat(api.els.dialog || []).forEach((el) => mo.observe(el, { childList: true, subtree: true }));
      namesNow = () => markVn(api.match());   // 见 gongzhu.js dyeNames：弹窗自己排版之前先上好色、摆好皇冠
    }

    let moQ = false;
    new MutationObserver(() => {
      if (moQ) return; moQ = true;
      requestAnimationFrame(() => { moQ = false; addEntries(); });
    }).observe(document.body, { childList: true, subtree: true });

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
    const has = (cat, id) => all() || d.own[cat].includes(id) || (isVip(cat, id) && vipOn());
    // 会员过期了：牌桌上已经换回默认款，商店里也照实写。认不出的款也一样（另一台手机先更新、用上了这边还没有的新款，存档同步过来）：存档不动，更新以后照样是它
    const using = (cat) => { const u = d.use[cat]; return CAT[cat] && u && (!CAT[cat].some((x) => x[0] === u) || (byVip(cat, u) && !vipOn())) ? FREE[cat] : u; };
    const shelf = (cat) => CAT[cat].filter(([id, , p]) => !OFF[cat].includes(id) || using(cat) === id || (p >= 0 && d.own[cat].includes(id)))
      .filter(([id]) => cat !== 'emo' || emoSet().includes(id))
      .sort((a, b) => (LAY && cat === 'felt' ? rankFelt(a) - rankFelt(b) : cat === 'emo' ? emoSet().indexOf(a[0]) - emoSet().indexOf(b[0]) : 0));
    const rankFelt = ([id, , p]) => (p <= 0 ? 0 : FELT[id].art ? 1 : 2);   // 新布局：默认、会员之后先排有图案的，再排纯色的
    let shop = null, tab = 'back', pick = null;
    const tabs = () => ['back', 'face', 'felt', 'frame', 'emo'].filter((k) => TAB_NAME[k] && ((k !== 'emo' && k !== 'face') || (LAY && DAY())));
    /* 搭配：pick = 眼前这一类点开看的那件；mix = 别的分类里留着的。只有桌布、牌背、牌面会一起出现在牌桌上，头像框、互动照旧各看各的 */
    const MIXED = ['back', 'face', 'felt'], mixes = (c) => MIX && MIXED.includes(c) && !!TAB_NAME[c] && !!DAY();
    let mix = {}, worn = {};   // worn = 这次进店里换上的：大图照旧把它和别的画在一起，不会一按「使用」画面就散开
    const picked = (c) => (c === tab ? pick : mix[c]) || null;
    const look = () => { const o = {}; ['back', 'felt', 'frame', 'face'].forEach((c) => { if (CAT[c]) o[c] = picked(c) || using(c); }); return o; };   // 大图、全屏预览都按这一套画
    const pend = () => MIXED.filter((c) => mixes(c) && picked(c) && picked(c) !== using(c));   // 挑了、还没换上的
    const joins = (c) => mixes(c) && (pend().includes(c) || (!!worn[c] && worn[c] === using(c)));   // 大图里要不要带上这一类
    // 没解锁、要花猪币买的（会员专属的不算）
    const toBuy = (c, id) => { const x = !has(c, id) && !OFF[c].includes(id) && CAT[c].find((y) => y[0] === id); return !!x && x[2] > 0; };
    // 匿名数据：商店里的一步（事件写法见 gongzhu-track.js 文件头）。sawSp：一趟商店里同一栏 / 同一件只记一次
    let sawSp = new Set();
    const nmOf = (c, id) => (CAT[c].find((x) => x[0] === id) || [])[1] || '';
    function spTrk(sp, c, w, p, tb) {
      if (sp === 'tab' || sp === 'see') { const k = sp + c + w; if (sawSp.has(k)) return; sawSp.add(k); }
      try { if (root.GongzhuTrack) root.GongzhuTrack.ev('me', { sp, c, w, p, tb }); } catch (_) { /* 记不上不要紧 */ }
    }
    function goTab(k) { spTrk('tab', k); if (mixes(tab)) mix[tab] = pick; tab = k; pick = mix[k] || pick0(); }
    let emoWho = 'me';   // 互动那一栏正在看哪一套：me = 对真人、bot = 对机器人
    const emoSet = () => (EMX.ONE ? EMX.SHELF : EMX.SETS[emoWho]);   // 合成一套（?gzall=0 回旧）：一个架子，对谁都是这几样
    const pick0 = () => (tab === 'emo' ? emoSet()[0] : null);   // 互动没有「使用中」的那件，进来先看第一样
    const faceHtml = (id, cards, hand) => cards.map((c) => (api.skin ? api.skin.card(c, id, 'gzsh-fc', hand) : '')).join('');
    const COVER = { qing: 23, pond: 23 };   // 小格的封面：默认 ♠K，晴山用桃花树、荷塘用粉荷（和同名桌布上的那棵树、那朵花对得上；12-24 用户：晴山的封面和自己的背景不搭）
    const FACE7 = [11, 23, 48, 10, 25, 47, 35];   // 大图里摆两排：后排 ♠K ♥Q ♣J，前排四张特殊牌 ♠Q 猪、♥A、♣10 变压器、♦J 羊（2026-12-25 用户：变压器和 A 也要摆出来）
    /* 搭着牌背看牌面时摆九张（2026-12-26 用户：原来的七张各有特色，别为了露牌背盖掉一张；前排四张照旧，后排五张、最右那张扣着）：七张画各不相同，后排多补一张 ♦K，正好四门一样一张 */
    const FACE9 = [11, 23, 48, 37, -1, 10, 25, 47, 35];
    /* 只翻开一张的时候（桌布页、牌背页、购买弹窗）翻哪张：每套画得最好的那张（2026-12-26 用户）。默认 ♠K（千里江山的飞瀑红日、麦田的风车），晴山 ♥Q 花树秋千，荷塘 ♥K 跃出水的锦鲤，雪地 ♥K 红围巾雪人，经典 ♠Q 猪 */
    const STAR = { std: 10, qing: 23, pond: 24, snow: 24 };
    const emoIc = (id) => '<i class="gzsh-emo">' + root.GongzhuSocial.sticker(EMX.DRAW[id]()) + '</i>';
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
      const cur = look();
      return '<div class="gzsh-stage" style="' + feltCss(cur.felt, 'strip') + '">' +
        (tab === 'frame' ? '' : '<div class="gzsh-fan">' + backHtml(cur.back, 'f1') + backHtml(cur.back, 'f2') + backHtml(cur.back, 'f3') + '</div>') +
        // 2026-12-13 用户：不写名字（名字长了会撞牌）；看牌背 / 桌布不放头像，只有看头像框时才放
        (tab === 'frame' ? '<div class="gzsh-me is-solo"><span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(cur.frame) + '</span></div>' : '') + '</div>';
    }
    /* 会员打折的价钱（2026-12-25 用户：商店列表里的打折价不好看；第一行的原价也要带上猪币，别只写一个数）：
     * 两行都是「猪币 + 数」、一样大，每行各自居中（看图选的）；原价淡、划掉，会员价红。单写会员价的金色小牌、小牌底下再写原价、两行一大一小靠左，用户都说不好看。
     * 底下的购买键（dealHtml）和购买弹窗里的金色横条同一个样子，用户要保留 */
    const offHtml = (p) => '<span class="gzsh-off"><span>' + coin() + '<s>' + fmt(p) + '</s></span><span>' + coin() + '<b>' + fmt(costOf(p)) + '</b></span></span>';
    const wasHtml = (p) => '<span class="gzsh-was">' + coin() + '<s>' + fmt(p) + '</s></span>';   // 划掉的原价也带猪币，和小格里一样
    const dealHtml = (p, ic) => '<span class="l">' + (ic || '') + '购买' + priceHtml(costOf(p)) + wasHtml(p) + '</span><b class="r">会员 ' + offTxt(rate().off) + '</b>';
    function tileHtml(cat, [id, nm, p]) {
      const own = has(cat, id), use = using(cat) === id, sel = (pick || using(tab)) === id;
      const pv = cat === 'emo' ? emoIc(id) : cat === 'face' ? '<i class="gzsh-fc1">' + faceHtml(id, [COVER[id] || 11]) + '</i>' : cat === 'back' ? backHtml(id, 'tile') : cat === 'felt' ? '<i class="gzsh-felt" style="' + feltCss(id, LAY && DAY() ? 'mini' : 'tile') + '"></i>' : '<i class="gzsh-fav"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(id) + '</i>';
      // 2026-12-25 用户：预览和使用要分开 → 点小格只是看，换上只有底下那颗「使用」（小格上也放一颗「使用」用户说多余）；
      // 小格上写的都是状态：使用中 / 已解锁（和互动那一栏同一个说法）/ 会员专属 / 价钱
      const tag = use ? '<span class="gzsh-tag is-use">使用中</span>' : own ? '<span class="gzsh-tag is-own">已解锁</span>' : p < 0 ? '<span class="gzsh-tag is-vip">会员专属</span>' : costOf(p) < p ? offHtml(p) : priceHtml(p);
      // 2026-12-13 用户：商店不救济，买不起就整格灰、点不动（不像牌局那样点了再弹卡）；2026-12-26 用户改了：买不起的也能点开看、拿来搭，只是买不了（底下的键写「余额不足」）
      const poor = !MIX && cat !== 'emo' && !own && p >= 0 && costOf(p) > bal();   // 互动买不起也能点开看演示
      return '<button type="button" class="gzsh-tile' + (sel ? ' is-sel' : '') + (p < 0 ? ' is-vipx' : '') + (poor ? ' is-short' : '') + '" data-id="' + id + '"' + (poor ? ' disabled' : '') + '>' + pv + '<span class="gzsh-tn">' + nm + '</span>' + tag + '</button>';
    }
    // cat 不写 = 眼前这一类；ic = 键里左边摆的小图（只挑了别的分类里的一件时，键就是给那一件的，要看得出是哪件）
    function actHtml(cat, ic) {
      const c0 = cat || tab, id = picked(c0) || using(c0), it = CAT[c0].find((x) => x[0] === id), at = '" data-cat="' + c0 + '" data-act="';
      if (!it) return '';
      const own = has(c0, id); ic = ic || '';
      if (using(c0) === id) return '<button type="button" class="gzsh-act is-dim" disabled>使用中</button>';
      if (own) return '<button type="button" class="gzsh-act' + at + 'use">' + ic + '使用</button>';
      if (it[2] < 0) return '<button type="button" class="gzsh-act is-gold' + at + 'govip">' + ic + '<span class="gzsh-lg">会员专属 · </span>开通会员</button>';
      const c = costOf(it[2]);
      if (!MIX && bal() < c) return '<button type="button" class="gzsh-act is-dim' + at + 'lack">' + ic + LACK + '</button>';
      return '<button type="button" class="gzsh-act is-buy' + (c < it[2] ? ' is-dc' + at + 'buy">' + dealHtml(it[2], ic) : at + 'buy">' + ic + '购买' + priceHtml(c)) + '</button>';
    }
    /* 底下那一条（搭配预览）只有一颗键，管眼前这一件（使用 / 购买 / 会员专属）。好几类都挑了已解锁的 → 「全部使用」，一下换齐；
     * 眼前这一类没挑、别的分类里有已解锁的 → 是那几件的「使用」，左边摆小图看得出是哪几件 */
    const thumbHtml = (c, id) => '<i class="gzsh-th is-' + c + '">' + (c === 'back' ? backHtml(id) : c === 'face' ? faceHtml(id, [COVER[id] || 11]) : c === 'felt' ? '<i class="m" style="' + feltCss(id, 'mini') + '"></i>' : c === 'emo' ? emoIc(id) : '<span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(id) + '</span>') + '</i>';
    const owned = () => pend().filter((c) => has(c, picked(c)));   // 挑了、已解锁、还没换上的
    function dockHtml() {
      const id = pick || using(tab), idle = id === using(tab) || (tab === 'emo' && has(tab, id)), O = owned();
      const ths = O.length ? '<span class="gzsh-ths" aria-hidden="true">' + O.map((c) => thumbHtml(c, picked(c))).join('') + '</span>' : '';
      const k = O.length > 1 && (idle || O.includes(tab)) ? '<button type="button" class="gzsh-act" data-act="useset">' + ths + '全部使用</button>' : !idle ? actHtml() : O.length ? actHtml(O[0], ths) : '';
      return k ? '<div class="gzsh-dock">' + k + '</div>' : '<div class="gzsh-end"></div>';
    }
    /* 会员卡（2026-12-13 用户第二轮：猪戴冠不好看、顶上那块要重做）：上面一张真的「会员卡」——墨色卡面、金色细边，
     * 左上猪鼻徽记 +「拱猪会员」，底下写状态（未开通 / 有效期至哪天），右下一块金色芯片；卡面极淡的四花色暗纹。
     * 续费：开着也能再买，天数往后加（d.vip = max(现在, 到期) + 30 天）。刚买下（vipJust）卡片抬一下、扫过一道金光，猪币飞进卡里 */
    const SNOUT_EM = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="20" cy="21" rx="10.5" ry="7.6" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="16.3" cy="21" rx="1.9" ry="2.9" fill="currentColor"/><ellipse cx="23.7" cy="21" rx="1.9" ry="2.9" fill="currentColor"/></svg>';
    const PIPS = '<svg class="gzsh-mc-bg" viewBox="0 0 320 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      [[38, 30, '♠'], [118, 58, '♥'], [206, 26, '♦'], [288, 66, '♣'], [64, 118, '♦'], [160, 140, '♣'], [250, 132, '♠'], [20, 178, '♥'], [300, 182, '♥']].map(([x, y, c]) => '<text x="' + x + '" y="' + y + '" font-size="30" text-anchor="middle">' + c + '</text>').join('') + '</svg>';
    const ymd = AL.till;
    let vipJust = false;
    function perksHtml() {
      const perk = (ic, a, b) => '<li><span class="gzsh-pic">' + ic + '</span><b>' + a + '</b><small>' + b + '</small></li>';
      if (!GZVP) return '<ul class="gzsh-perks">' + perk(PERK_IC.mk, '补签免广告', '每天 ' + mkCap() + ' 次') + perk(PERK_IC.gold, '金色名字', '会员头像框') + '</ul>';
      return '<ul class="gzsh-perks">' + perk(PERK_IC.sg, '签到', '奖励 ×' + rate().sg) + perk(PERK_IC.tk, '每日任务', '奖励 ×' + rate().tk) +
        perk(PERK_IC.mk, '补签免广告', '每天 ' + mkCap() + ' 次') + perk(PERK_IC.lk, '外观 ' + offTxt(rate().off), '专属牌背 / 桌布 / 框') + '</ul>';
    }
    function vipHtml() {
      const on = vipOn(), left = on ? Math.ceil((d.vip - T()) / 864e5) : 0;
      const perk = (ic, a, b) => '<li><span class="gzsh-pic">' + ic + '</span><b>' + a + '</b><small>' + b + '</small></li>';
      const tr = on ? vtier() : 0;
      // 2026-12-14：商店里这张卡点了去会员中心（卡只是摘要，详情在会员中心）
      const card = '<div class="gzsh-mcard' + (on ? ' is-on' : '') + (tr ? ' is-t' + tr : '') + '"' + (GZVC ? ' data-act="vc" role="button" aria-label="会员中心"' : '') + '>' + PIPS +
        '<div class="gzsh-mc-h"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b><small>' + (on ? (GZVT ? VT[tr][1] : '生效中') : '30 天') + '</small></div>' +
        '<div class="gzsh-mc-ft"><div class="gzsh-mc-st">' + (on ? '<small>有效期至</small><b>' + ymd(d.vip) + '</b>' : '<small>尚未开通</small><b>—</b>') + '</div>' +
        (all() ? '' : on ? '<span class="gzsh-mc-left">剩余 <b>' + left + '</b> 天</span>' : '<i class="gzsh-mc-chip" aria-hidden="true"></i>') + '</div></div>';
      // 2026-12-13 用户：开通 / 过期了是「开通 30 天」直接买；会员期间按钮是「续费会员」，点开弹续费窗（1 / 2 / 3 个月，越多越便宜）
      if (on) return '<section class="gzmp-card gzsh-vipc is-on' + (vipJust ? ' is-just' : '') + '">' + card +
        perksHtml() +
        (all() ? '' : bal() < RENEW[0][1] ? '<button type="button" class="gzsh-act is-dim" disabled>续费会员</button>' : '<button type="button" class="gzsh-act is-gold" data-act="renew">续费会员</button>') + (GZVC ? '<button type="button" class="gzsh-vclink" data-act="vc">会员中心<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') + '</section>';
      const label = '开通 30 天', poor = bal() < 30000;
      return '<section class="gzmp-card gzsh-vipc' + (on ? ' is-on' : '') + (vipJust ? ' is-just' : '') + '">' + card +
        perksHtml() +
        '<button type="button" class="gzsh-act ' + (poor ? 'is-dim" disabled' : 'is-gold" data-act="vip"') + '>' + label + priceHtml(30000) + '</button>' +
'</section>';
    }
    /* 整页一体（2026-12-23 用户：商店、会员中心往签到 / 任务页的风格靠）：上面一幕布景（gongzhu-day-pv.js shop），坡上摆的就是正在看的那件；
     * 底下白地上一条会员、三个分类、一排排外观，没有卡片；选了别的，屏幕底才出「购买 / 使用」。?gzmn=0（不加载 gongzhu-day-pv.js）还是旧的两张卡 */
    const DAY = () => (window.GongzhuDay && window.GongzhuDay.shop ? window.GongzhuDay : null);
    /* 会员那一条 = 一条广告（2026-12-24 用户）：底色和下面的牌背 / 桌布 / 头像框分开，右上角能关；关只管这一次，下次进商店还在。
     * 该不该出：没开过 / 到期了 → 开通；会员剩余 ≤ AD_LEFT 天 → 续费；还早就不出（要续去会员中心）。
     * 宝箱、新手任务、体验卡送的短会员（这一轮从头到尾 ≤ AD_RUN 天，花钱买的至少 30 天）不催续费，到期了才又是「开通」。
     * 在这条上刚买完（adBuy = 已开通 / 已续费）先留着，看得见猪币飞进卡里、剩余几天，这一趟都在，下次进来按上面的算 */
    const AD_LEFT = 7, AD_RUN = 14;
    let adOff = false, adBuy = '';
    function adKind() {
      if (adOff) return '';
      if (!vipOn()) return 'open';
      if (adBuy) return 'done';
      const left = (d.vip - T()) / 864e5, run = (d.vip - (d.vsince || d.vip - 30 * 864e5)) / 864e5;
      return left <= AD_LEFT && run > AD_RUN + 0.1 ? 'renew' : '';
    }
    /* 上面写什么（2026-12-24 用户）：第一行「拱猪俱乐部会员」，不写价格（点了开通 / 续费自然看得到）；写一句广告语看不出福利 →
     * 直接摆三格数字：签到、任务多领多少、外观打几折，按他那一档算，过期的人按原来那档。快到期的只突出一样：大大的「最多省 N%」，剩余几天挂在卡上（两行差不多大时用户说没重点、字多） */
    const adLeft = () => '会员剩余 <i>' + Math.ceil((d.vip - T()) / 864e5) + '</i> 天';
    function adSay(k) {
      if (k === 'renew') return '<small>到期前续费</small><strong>最多省<i>' + Math.round((1 - RENEW[2][1] / 30000) * 100) + '%</i></strong>';
      if (k === 'done') return '<b>拱猪俱乐部会员</b><small>' + adBuy + '，' + adLeft() + '</small>';
      const r = rate(), up = (x) => '+' + Math.round((x - 1) * 100) + '%', cell = (t, v) => '<span>' + t + '<i>' + v + '</i></span>';
      return '<b>拱猪俱乐部会员</b><span class="gzsh-adp">' + cell('签到多领', up(r.sg)) + cell('任务多领', up(r.tk)) + cell('外观优惠', offTxt(r.off).replace(' 折', '<em>折</em>')) + '</span>';
    }
    function adHtml() {
      const k = adKind(); if (!k) return '';
      // 猪币不够键也照样亮着：点了弹「猪币不够了」（poor），价格和怎么赚都在里面
      const key = k === 'done' ? '' : '<button type="button" class="gzsh-act is-gold" data-act="' + (k === 'renew' ? 'renew">立即续费' : 'vip">' + (d.vip ? '重新开通' : '立即开通')) + '</button>';
      return '<section class="gzsh-vipc gzsh-ad' + (k === 'open' ? '' : ' is-on') + (k === 'renew' ? ' is-renew' : '') + (vipJust ? ' is-just' : '') + '" data-act="vc" role="button" aria-label="会员中心"><span class="gzsh-mcx">' + miniCard(vtier()) + (k === 'renew' ? '<em class="gzsh-adl">' + adLeft().replace('会员', '') + '</em>' : '') + '</span><span class="gzsh-vt">' + adSay(k) + '</span>' + key +
        '<button type="button" class="gzsh-adx" data-act="adx" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></section>';
    }
    // 换上：点「使用」才走到这里。底下那颗键先变成「使用中」停一下再收下去，看得见换上了
    const unpick = (set) => Object.keys(set).forEach((c) => { if (c === tab) pick = null; delete mix[c]; if (mixes(c)) worn[c] = set[c]; });
    function wearAll(set) {   // { 分类: 款 }，可以一次换好几样
      const k = shop.querySelector('.gzsh-dock :is([data-act="use"], [data-act="useset"])'), seen = k && Object.keys(set).every((c) => picked(c) === set[c]), id = set[tab];
      Object.keys(set).forEach((c) => spTrk('use', c, nmOf(c, set[c])));
      Object.assign(d.use, set); unpick(set); save(); applyLooks(); paintShop();
      const t = id && shop.querySelector('.gzsh-tile[data-id="' + id + '"] .is-use'); if (t) t.classList.add('is-new');
      if (!seen || !DAY() || pend().length) return;   // 还有别的没换上：底下那颗键还在，别盖住
      const g = document.createElement('div'); g.className = 'gzsh-dock is-done';   // 挂在最后，下一次重画（patchDay）自己会清掉
      g.innerHTML = '<span class="gzsh-act">' + TICK + '使用中</span>';
      shop.querySelector('.gzsh-in').appendChild(g);
      setTimeout(() => g.remove(), 1100);
    }
    function closeAd() {
      adOff = true;
      const a = shop && shop.querySelector('.gzsh-ad'); if (!a) return;
      a.style.height = a.offsetHeight + 'px'; void a.offsetWidth; a.classList.add('is-bye');
      setTimeout(() => a.remove(), 300);
    }
    function dayHtml(D) {
      const cur = look(), id = pick || using(tab), it = CAT[tab].find((x) => x[0] === id) || CAT[tab][0], on = vipOn();
      // 大图上只说一件事：正在用的写「使用中」，点开看看的写「预览中」（2026-12-25 用户：两样没分清）；价钱在小格和底下的键上。互动没有「使用中」，照旧写价钱
      const tag = tab !== 'emo' ? (using(tab) === id ? '<span class="gzsh-tag is-use">使用中</span>' : '<span class="gzsh-tag is-look">预览中</span>') : has(tab, id) ? '' : it[2] < 0 ? '<span class="gzsh-tag is-vip">会员专属</span>' : priceHtml(costOf(it[2]));
      const art = tab === 'emo' ? duoHtml() : tab === 'frame' ? '<span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(cur.frame) + '</span>' : tab === 'face' ? (joins('back') ? facesHtml(id, cur.back) : '<div class="gzsh-fan is-cards">' + faceHtml(id, FACE7) + '</div>') : fanHtml(cur, joins('face'));
      const strip = adHtml();
      return D.shop({ lay: LAY, kind: tab, all: mixes(tab) && !!(FELT[cur.felt] || FELT.paper).art, cloth: feltCss(cur.felt, LAY ? 'scene' : 'strip'), full: fullable() ? '<button type="button" class="gzsh-fk" data-act="full">' + FULL_IC + '全屏预览</button>' : '', head: '<p>' + it[1] + '</p><div>' + tag + '</div>', art }) + strip +
        '<section class="gzsh-looks"><div class="gzsh-tabrow"><span class="gzmp-tktabs gzsh-tabs" role="tablist">' + tabs().map((k) => '<button type="button" role="tab" aria-selected="' + (k === tab) + '" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + TAB_NAME[k] + '</button>').join('') + '</span></div>' +
        '<div class="gzsh-grid gzsh-g-' + tab + '">' + shelf(tab).map((x) => tileHtml(tab, x)).join('') + '</div></section>' + dockHtml();
    }
    const fullable = () => LAY && (tab === 'felt' || tab === 'face' || mixes(tab));   // 能「全屏预览」的分类
    /* 搭配时牌背、牌面怎么同框：总是翻开 / 扣下一张。看牌背 = 三张里最前那张翻开，露出挑中的牌面；看桌布 = 一张扣着、一张翻开；看牌面 = 后排最右多一张扣着的，露出挑中的牌背。
     * 只有另一样也挑了别的、或这次刚换上才这样，没搭配时还是原来的摆法 */
    const fanHtml = (cur, open) => '<div class="gzsh-fan">' + backHtml(cur.back, 'f1') + backHtml(cur.back, 'f2') + (open ? '<span class="gzsh-op f3">' + faceHtml(cur.face, [STAR[cur.face] || 11]) + '</span>' : backHtml(cur.back, 'f3')) + '</div>';
    const facesHtml = (id, back) => '<div class="gzsh-fan is-cards is-nine">' + FACE9.map((c) => (c < 0 ? '<span class="gz-card gzsh-cl">' + backHtml(back) + '</span>' : faceHtml(id, [c]))).join('') + '</div>';
    /* 重画时只换真变了的那几块（2026-12-24 用户：切牌背 / 桌布时背景不动、牌突然缩一下）：天、云、山、坡上的牌原地不动；
     * 换桌布淡着换色，换牌背新的叠上来，牌换成头像才一个淡出一个淡进 */
    function patchDay(body, html) {
      const g0 = body.querySelector('.gzsh-grid'), y0 = g0 ? g0.scrollTop : 0, was = g0 && g0.className;
      const t = document.createElement('template'); t.innerHTML = html;
      const old = [...body.children], next = [...t.content.children];
      next.forEach((n, i) => {
        const o = old[i], src = n.outerHTML;
        if (o && o.__src === src) return;
        if (o && o.matches('.gzdy') && n.matches('.gzdy')) { patchScene(o, n); o.__src = src; return; }
        n.__src = src;
        if (o && o.matches('.gzsh-dock') && n.matches('.gzsh-dock')) n.classList.add('is-still');   // 主键已经在那儿了，不用再从底下升一次
        if (o) o.replaceWith(n); else body.appendChild(n);
      });
      old.slice(next.length).forEach((o) => o.remove());
      const g1 = body.querySelector('.gzsh-grid'); if (LAY && g1 && g1 !== g0 && g1.className === was) g1.scrollTop = y0;   // 新布局：外观那几排自己滚，重画后停在原处
    }
    function patchScene(o, n) {
      const box = o.querySelector('.arts'), a = box.lastElementChild, b = n.querySelector('.art'), swap = a.innerHTML !== b.innerHTML, same = a.firstElementChild.className === b.firstElementChild.className;
      if (same) {   // 都是牌扇：先照现在的摆法叠上去，再改分类，收拢 / 摊开时新旧两份一起动；已经让位给头像的那份（__bye）不跟
        const to = b.className;
        if (swap) { b.className = a.className; swapArt(box, b); void b.offsetWidth; }
        for (const x of box.children) if (!x.__bye) x.className = to;
      }
      o.className = n.className;
      o.querySelector('.hd').innerHTML = n.querySelector('.hd').innerHTML;
      if (LAY) {   // 桌布整块换：新的淡着盖上来；切到「桌布」时坡上那块布往上铺满（clip-path 过渡，样子在 gongzhu-day-pv.js）
        const c = [...o.querySelectorAll('.fl')].pop(), m = n.querySelector('.fl'), k = o.querySelector('.gzsh-fk'), k1 = n.querySelector('.gzsh-fk');
        if (c.style.backgroundImage !== m.style.backgroundImage || c.style.backgroundColor !== m.style.backgroundColor) { m.classList.add('is-in'); c.after(m); setTimeout(() => c.remove(), 460); }
        if (k && !k1) k.remove(); else if (!k && k1) o.appendChild(k1);
      } else o.querySelector('.ct').style.cssText = n.querySelector('.ct').style.cssText;
      if (swap && !same) { for (const x of box.children) x.__bye = 1; swapArt(box, b, LAY && (a.matches('.is-felt') || b.matches('.is-felt'))); }
    }
    /* 2026-12-24 用户：换牌背的动画快结束时有一下不连续。原来新牌淡进来时旧牌一直实着垫在底下，两份阴影越叠越深，最后抽走旧牌，阴影一下子浅回去；
     * 手机忙的时候计时器还会赶在淡完之前就把旧牌抽走。现在旧的淡掉多少新的就补多少（相加混合，.arts.is-x），一路加起来都是一份；淡完了才抽。
     * 连着点：半路上的几份从这会儿的深浅一起淡掉，加起来还是一份。浏览器不认相加混合就照旧垫着。
     * ride = 桌布和头像框 / 互动之间切（2026-12-25 用户：桌布切到头像框，一张牌莫名其妙摊成三张，要更自然）：那张牌一直是一张，桌布往下收它就跟着滑下去淡掉，
     * 头像从坡上长起来；切回桌布倒着来，头像缩回坡上，牌跟着桌布升上来 */
    const PLUS = !!(window.CSS && CSS.supports && CSS.supports('mix-blend-mode', 'plus-lighter'));
    function swapArt(box, b, ride) {
      const olds = [...box.children], was = olds.map((x) => { const c = getComputedStyle(x); return { opacity: c.opacity, translate: c.translate, scale: c.scale }; });
      const T = { duration: 240, easing: 'ease-out', fill: 'forwards' }, still = { translate: 'none', scale: '1' };
      const off = (x) => (!ride || matchMedia('(prefers-reduced-motion: reduce)').matches ? still : x.matches('.is-felt') ? { translate: '0 64px', scale: '1' } : { translate: 'none', scale: '.8' });
      box.appendChild(b); box.classList.toggle('is-x', PLUS);
      if (PLUS || ride) olds.forEach((x, i) => { x.getAnimations().forEach((k) => k.cancel()); x.__to = x.__to || off(x); x.animate([was[i], Object.assign({ opacity: 0 }, x.__to)], T); });
      const k = b.animate([Object.assign({ opacity: 0 }, off(b)), Object.assign({ opacity: 1 }, still)], ride ? Object.assign({}, T, { duration: 320, easing: 'cubic-bezier(.3, .7, .3, 1)' }) : T);
      k.onfinish = () => { olds.forEach((x) => x.remove()); if (b === box.lastElementChild) box.classList.remove('is-x'); k.cancel(); };
    }
    /* 互动那一栏的演示：坡上站着一个头像，点哪样演哪样，点头像重演；底下「对真人 / 对机器人」换一套，下面的架子跟着换。
     * 用的就是牌桌那套（gongzhu-social.js 再开一个，挂在商店页上），所以看到的和牌桌上一模一样 */
    let demo = null, demoFx = null, demoT = 0, demoT2 = 0;
    // 合成一套（?gzall=0 回旧）：坡上站两个，前面大的先演，演完换后面那个上来再演一遍；点谁谁上来演，不要切换按钮
    const duoHtml = () => { const A = window.GongzhuAvatars; if (EMX.ONE) return '<div class="gzsh-duo is-one">' + [['me', myFace()], ['bot', A ? A.svg(A.ROBOT[0].id) : '']].map(([w, f]) => '<span class="gzsh-dpos" data-who="' + w + '"><span class="gzsh-dav"><span class="gzsh-face">' + f + '</span></span></span>').join('') + '</div>'; return '<div class="gzsh-duo"><span class="gzsh-dav"><span class="gzsh-face me">' + myFace() + '</span><span class="gzsh-face bot">' + (A ? A.svg(A.ROBOT[0].id) : '') + '</span></span><span class="gzsh-dwho"><button type="button" data-who="me">对真人</button><button type="button" data-who="bot">对机器人</button></span></div>'; };
    function demoStop() {
      clearTimeout(demoT); clearTimeout(demoT2);
      if (demo) demo.clear();
      if (shop) shop.querySelectorAll('.gzsh-dav').forEach((av) => av.getAnimations().forEach((a) => a.cancel()));
    }
    function demoSwap(w) {   // 换位：后面那个跳到前面，前面那个退到后面，走抛物线；位置大小由 CSS 按 data-who 管，这里只补中间那段
      if (!shop || w === emoWho) return 0;
      const L = [...shop.querySelectorAll('.gzsh-dpos')], B = [0, 0, 1], Q = [104, -20, 0.62];
      emoWho = shop.dataset.who = w;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 60;
      L.forEach((x) => { const up = x.dataset.who === w, a = up ? Q : B, b = up ? B : Q, f = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12, k = t * t * (3 - 2 * t); f.push({ transform: 'translate(' + (a[0] + (b[0] - a[0]) * t) + 'px,' + (a[1] + (b[1] - a[1]) * t - (up ? 40 : 12) * 4 * t * (1 - t)) + 'px) scale(' + (a[2] + (b[2] - a[2]) * k) + ')', zIndex: (up ? t > 0.4 : t < 0.4) ? 2 : 1 }); }
        x.getAnimations().forEach((n) => n.cancel()); x.animate(f, { duration: 460, easing: 'linear' }); });
      return 520;
    }
    function demoRun(wait, solo) {
      demoStop();
      if (!shop || tab !== 'emo' || shop.__fly) return;
      const id = pick || pick0(), S = root.GongzhuSocial, Au = window.GongzhuAudio;
      if (!demo) {
        demoFx = document.createElement('div'); demoFx.className = 'gzsh-dfx';
        demo = S.create({ root: demoFx, big: 1.7, name: () => '', canSend: () => false, send() {}, isBot: (l) => l === 2, isAi: (l) => l === 2, autoBots: () => false,
          avatar: (l) => shop && (l ? shop.querySelector(EMX.ONE ? '.gzsh-dpos[data-who="' + (l === 2 ? 'bot' : 'me') + '"] .gzsh-dav' : '.gzsh-dav') : shop.querySelector('.gzsh-tile.is-sel > i')),
          sfx: (n, ms) => { if (Au) Au.sfx(n, ms); }, reduce: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
      }
      if (demoFx.parentNode !== shop) shop.appendChild(demoFx);
      const who = shop.dataset.who = emoWho;
      demoT = setTimeout(() => demo.play({ kind: 'prop', from: 0, to: who === 'bot' ? 2 : 1, prop: id }), wait || 260);   // 等坡上的头像淡进来、站稳
      if (!EMX.ONE || solo) return;
      const run0 = demoT, len = EMX.CD_LEN[id + (who === 'bot' ? 'x' : '')] || EMX.CD_LEN[id];
      demoT2 = setTimeout(() => { if (demoT === run0 && tab === 'emo' && !loopM) demoRun(demoSwap(who === 'bot' ? 'me' : 'bot'), true); }, (wait || 260) + len[0] + 250);
    }
    function paintShop() {
      if (!shop) return;
      const body = shop.querySelector('.gzsh-in'), y = shop.querySelector('.gzmp-body').scrollTop, D = DAY();
      shop.classList.toggle('is-day', !!D); shop.classList.toggle('is-lay', !!D && LAY);
      if (D) patchDay(body, dayHtml(D)); else
      body.innerHTML = vipHtml() + '<section class="gzmp-card gzsh-looks">' + stageHtml() +
        '<div class="gzsh-tabrow"><span class="gzmp-tktabs gzsh-tabs" role="tablist">' + tabs().map((k) => '<button type="button" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + TAB_NAME[k] + '</button>').join('') + '</span></div>' +
        '<div class="gzsh-grid gzsh-g-' + tab + '">' + shelf(tab).map((it) => tileHtml(tab, it)).join('') + '</div>' + actHtml() + '</section>';
      if (!shop.__fly) shop.querySelector('.gzsh-bal b').textContent = fmt(bal());
      shop.classList.toggle('is-vip', vipOn());
      shop.querySelector('.gzmp-body').scrollTop = y;
    }
    /* 全屏预览（2026-12-24 用户：桌布要全屏看；同日晚些时候：要真实展现对局的状态）：把桌布真铺到牌桌上，商店淡掉，底下就是真牌桌自己在打（gongzhu.js showTable）；
     * 开不了真牌桌的时候（牌局里 / 房间里从会员中心点过来的）照旧画一张静止的：三家对手、我的头像和手牌、中间一墩牌。
     * 顶上一条和别的整页一样：返回箭头、桌布名居中（名字挨着箭头会读成「返回千里江山」）。
     * 这里只看不买：购买 / 使用 / 开通会员的键都不放（12-24 用户：不破坏预览的整体氛围），返回商店底下就有 */
    const X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
    const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const FULL_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    let full = null, liveT = 0;
    const under = [];   // 商店底下还垫着的整页（会员中心…）：牌桌露出来时先藏着
    // 换回一个挑过东西的分类：挑中的那件可能在底下几排，滚到看得见
    function seeSel() {
      const g = MIX && shop.querySelector('.gzsh-grid'), s = g && g.querySelector('.is-sel'); if (!s) return;
      const a = g.getBoundingClientRect(), b = s.getBoundingClientRect(), over = b.bottom - (a.bottom - 92); if (over > 0) g.scrollTop += Math.min(over, b.top - a.top - 16);
    }
    function endLive() {
      clearTimeout(liveT);
      if (!trying) return;
      trying = null;
      if (shop) shop.classList.remove('is-live');
      document.documentElement.classList.remove('gzsh-live');
      under.splice(0).forEach((x) => { x.style.visibility = ''; });
      api.live.stop();
      applyLooks();
    }
    function closeFull() {
      if (!full) return;
      const f = full; full = null; f.classList.remove('is-on');
      setTimeout(() => f.remove(), 260);
      if (trying) { shop.classList.remove('is-live'); liveT = setTimeout(endLive, 300); }   // 商店淡回来盖住了，再收牌桌
    }
    function openFull() {
      if (full) full.remove();
      endLive();
      const cat = tab === 'face' ? 'face' : tab === 'back' ? 'back' : 'felt', L = look(), P = pend(), id0 = L[cat], id = L.felt, f = full = document.createElement('div'); spTrk('full', cat, nmOf(cat, id0));   // id = 铺哪块桌布：看牌面时就铺挑中的 / 正在用的
      const deal = MIX && (tab === 'back' || joins('back'));   // 牌背只有发牌时看得见：看牌背、或搭了牌背，就从发牌开始
      const one = P.length === 1 ? P[0] : cat, name = P.length > 1 ? '搭配预览' : CAT[one].find((x) => x[0] === L[one])[1];
      // 牌：♠ 0、♥ 1、♦ 2、♣ 3，每门 2…A 是 0…12。手牌同门叠 0.6 张、换门 0.82 张（和牌桌一样）
      const fc = CAT.face && api.skin ? L.face : '', card = (su, r, hand) => (fc ? api.skin.card(su * 13 + r, fc, 'gzsh-fc', hand) : api.card ? api.card(su * 13 + r, 'gzsh-fc', hand) : '');
      const HAND = cat === 'face' ? [[0, 3], [0, 10], [0, 11], [1, 5], [1, 10], [1, 12], [3, 8], [3, 9], [2, 4], [2, 9]] : [[0, 3], [0, 6], [0, 12], [1, 1], [1, 5], [1, 10], [3, 2], [3, 12], [2, 4], [2, 8]];   // 看牌面时手里多拿几张有画的
      let x = 0; const at = HAND.map(([su], i) => (x += i ? (su === HAND[i - 1][0] ? 0.6 : 0.82) : 0));
      const club = (/class="bigsuit">(.*?)<\/span>/.exec(card(3, 0)) || [])[1] || '', A = window.GongzhuAvatars, bot = (n, k) => '<div class="s s' + n + '"><span class="gzsh-face">' + (A ? A.svg(A.ROBOT[k % A.ROBOT.length].id) : '') + '</span><em>10</em><b>' + (A ? A.BOT_NICKS[k] : '') + '</b></div>';
      const top = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-act="unfull" aria-label="返回">' + BACK_SVG + '</button><h2>' + name + '</h2></div>';
      trying = MIX ? { back: L.back, felt: L.felt, face: L.face } : { [cat]: id0 }; applyLooks();   // 先换好再开牌桌：发牌一开始就是这副牌背
      if (api.live && api.live.start(deal)) {
        document.querySelectorAll('body > .gzmp').forEach((x) => { if (x !== shop) { x.style.visibility = 'hidden'; under.push(x); } });
        f.className = 'gzsh-full'; f.innerHTML = top;
        document.documentElement.classList.add('gzsh-live');
        shop.appendChild(f);
        requestAnimationFrame(() => requestAnimationFrame(() => { if (full === f) { shop.classList.add('is-live'); f.classList.add('is-on'); } }));
        return;
      }
      trying = null; applyLooks();
      f.className = 'gzsh-full' + (FELT[id].art ? ' is-art' : '') + (id === 'qing' ? ' is-qing' : ''); f.style.cssText = feltCss(id);
      f.innerHTML = top + '<div class="gzsh-ft" aria-hidden="true">' + bot(3, 0) + bot(2, 3) + bot(1, 5) +
        '<div class="s s0"><span class="gzsh-face">' + myFace() + '</span><b>' + myName() + '</b></div><i class="ld">' + (deal ? '' : club) + '</i>' + [[7, 2], [4, 3], [11, 1], [9, 0]].map(([r, n]) => '<span class="c c' + n + '">' + (deal ? backHtml(L.back) : card(3, r)) + '</span>').join('') +
        HAND.map(([su, r], i) => '<span class="h" style="--x:' + (at[i] - (x + 1) / 2).toFixed(2) + '">' + card(su, r, true) + '</span>').join('') + '</div>';
      shop.appendChild(f);
      requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('is-on')));
    }
    /* 猪币不够（2026-12-24 用户）：键写「余额不足」、灰，点了弹「猪币不够了」，列出怎么赚（gongzhu-me-pv.js poor）；
     * 去签到 / 任务那一页是盖上来的，返回还在这里、余额跟着变；要去打牌就把这几页都收掉 */
    const LACK = '余额不足';
    /* 搭配预览里（2026-12-25 用户）：买不起时购买键也照样是红的，不提前变灰（一灰就以为点不了）；点了才知道不够：
     * 键上先跳三个点，再变灰写「余额不足」，弹窗收掉，换成「猪币不够了」。开通 / 续费会员也一样（同日用户「四种都改」）：
     * 商店那条、会员中心、各卡待遇的键照常是「开通」，续费窗里几档都能选，到弹窗里按下那颗键才知道不够 */
    function tryLack(m, shut, why, need) {
      const b = m.querySelector('[data-k="yes"]'), P = root.GZPop, step = (t, f) => setTimeout(() => { if (m.isConnected && !m.matches('.is-out')) f(); }, t);
      m.addEventListener('click', (e) => { if (!m.matches('.is-out') && (e.target === m || e.target.closest('[data-k="no"]'))) shut(); });   // 跳着点的这一秒多也能反悔
      m.classList.add('is-try'); if (P && P.dots) P.dots(b, true);
      step(950, () => {
        if (P && P.dots) P.dots(b, false);
        const gold = !b.matches('.gzsh-cfk .is-p:not(.is-g)'); b.classList.add('is-lack'); b.textContent = LACK;
        if (gold) b.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });   // 会员那两处是金色渐变，颜色没法慢慢变，淡一下接上
        step(650, () => { shut(); poor(why, need); });
      });
    }
    function poor(why, need) {
      const M = api.me(); if (!M || !M.poor || bal() >= need) return false;
      spTrk('lack', '', why, need);
      if (vc) vc.style.zIndex = '';
      M.poor({ why, need, back: relook, leave: () => { endLive(); const a = [shop, vc]; shop = vc = null; a.forEach((x) => { if (x) { x.classList.remove('is-on'); setTimeout(() => x.remove(), 320); } }); } });
      return true;
    }
    /* 购买 / 开通会员的确认弹窗（2026-12-24 用户：「这种购买的弹窗也希望好好设计样式」，同日上线）：上半截是一幕景，要买的东西立在坡上、高出弹窗上沿，
     * 坡下面是名字、价钱、两颗键。桌布 = 整幕就是那幅画、不摆牌（用户：此时的卖点是桌布），构图见 FELT 的 buy；牌背 / 头像框 / 互动 = 站在自己正在用的桌布上（宣纸没图案，用商店那片天和山）；会员 = 黑金底、金卡。
     * 会员有折扣时价钱那一行换成金色横条（buyPrice）。look = { cat, id, nm, was: 原价 }，不给就是开通会员 30 天 */
    /* 互动弹窗里站着头像，把买的那个一遍遍演（2026-12-24 用户看过静态和循环两版，选了循环）；系统设了「减弱动态效果」就摆静态贴纸 */
    const canLoop = () => !!root.GongzhuSocial && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let loop = null, loopFx = null, loopM = null, loopT = 0;
    function buyLoopStop() { clearTimeout(loopT); if (loop) loop.clear(); loopM = null; }
    function buyLoop(m, look) {
      const id = look.id, bot0 = look.face ? look.bot : emoWho === 'bot';
      buyLoopStop(); loopM = m;
      setTimeout(() => { if (loopM === m) demoStop(); }, 240);   // 等弹窗盖住了再收坡上那一遍，不当面断掉
      if (!loop) {
        loopFx = document.createElement('div'); loopFx.className = 'gzsh-dfx';
        loop = root.GongzhuSocial.create({ root: loopFx, big: 1.7, name: () => '', canSend: () => false, send() {}, isBot: (l) => l === 2, isAi: (l) => l === 2, autoBots: () => false,
          avatar: (l) => loopM && loopM.querySelector(l ? '.gzcb-dav' : '.gzcb-from'), sfx() {}, reduce: () => false });   // 没声音：一遍遍响会吵
      }
      m.appendChild(loopFx);
      let bot = bot0; const len = () => (EMX.CD_LEN[id + (bot ? 'x' : '')] || EMX.CD_LEN[id])[0] + 500;
      const run = () => { if (loopM !== m || !m.isConnected) return; loop.play({ kind: 'prop', from: 0, to: bot ? 2 : 1, prop: id }); loopT = setTimeout(EMX.ONE ? turn : run, len()); };
      const turn = () => {   // 合成一套：演完一遍换另一个头像再演
        const f = loopM === m && m.querySelector('.gzcb-dav .gzsh-face'), T = { duration: 170, fill: 'forwards' }; if (!f) return; bot = !bot;
        f.animate([{}, { transform: 'scale(.6)', opacity: 0 }], Object.assign({ easing: 'ease-in' }, T)).onfinish = () => { f.innerHTML = look.face && bot === bot0 ? look.face : whoFace(bot); f.getAnimations().forEach((a) => a.cancel()); f.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.7 }, {}], { duration: 260, easing: 'ease-out' }); loopT = setTimeout(run, 380); };
      };
      loopT = setTimeout(run, 460);   // 弹窗站稳了再演
    }
    // 会员打折：价钱和「会员 95 折」拼成一条金色横条（2026-12-24 用户从三种里选的）
    const buyPrice = (p, was) => '<div class="gzcb-dc"><span class="l">' + priceHtml(p) + wasHtml(was) + '</span><b class="r">会员 ' + offTxt(rate().off) + '</b></div>';
    const whoFace = (bot) => (bot && window.GongzhuAvatars ? window.GongzhuAvatars.svg(window.GongzhuAvatars.ROBOT[0].id) : myFace());
    function buyArt({ cat, id, face, L }) {   // cat = 'set'：几样一起买，桌布、牌背、牌面照 L 摆
      const K = (window.GongzhuDay || {}).kit, set = cat === 'set', cloth = cat === 'felt' ? id : set ? L.felt : using('felt'), art = cat && (cat === 'felt' || (FELT[cloth] || FELT.paper).art);
      const sky = art || !cat || !K ? '' : K.cloud('9%', '22%', 40, 0) + K.cloud('79%', '14%', 48, -9) + '<svg class="hl" aria-hidden="true" viewBox="0 0 100 ' + K.H + '" preserveAspectRatio="none">' + K.hill(K.far, '#efdccf') + K.hill(K.mid, '#ead2c4') + '</svg>';
      const it = !cat ? bigCard(vtier()) : cat === 'felt' ? '' : set ? fanHtml(L, true) : cat === 'back' ? '<div class="gzsh-fan">' + backHtml(id, 'f1') + backHtml(id, 'f2') + backHtml(id, 'f3') + '</div>' : cat === 'face' ? '<div class="gzsh-fan is-cards">' + faceHtml(id, FACE7) + '</div>' : cat === 'emo' ? (canLoop() ? '<span class="gzcb-dav"><span class="gzsh-face">' + (face || whoFace(emoWho === 'bot')) + '</span></span><i class="gzcb-from"></i>' : emoIc(id)) : '<span class="gzsh-av"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg(id) + '</span>';
      return '<div class="gzcb-sc"' + (art ? ' style="' + feltCss(cloth, (set || cat === 'felt') && FELT[cloth].buy ? 'buy' : 'scene') + '"' : '') + ' aria-hidden="true">' + sky + '<svg class="rg" aria-hidden="true" viewBox="0 0 100 24" preserveAspectRatio="none"><path class="f" d="M0 15Q50 -7 100 15V25H0Z"/><path class="e" d="M0 15Q50 -7 100 15"/></svg></div><div class="gzcb-it" aria-hidden="true">' + it + '</div>';
    }
    // ok = 真的扣钱：成了返回 { b0, show }（交给 payFx 演），没成返回 null（弹窗直接关）
    function confirmBuy(p, ok, look, host) {
      const yes = look ? (look.vip ? '开通会员' : '') : '开通';   // look.vip = 会员专属的（牌桌上点开的）：没有价钱，键去会员中心
      const tb = !!look && !!host;   // 牌桌上点开的互动小窗：照旧
      spTrk('ask', look ? look.cat : 'vip', look ? nmOf(look.cat, look.id) : '开通会员', p, tb ? 1 : undefined);
      look = look || { nm: '开通会员', sm: '30 天' };
      const m = document.createElement('div'), off = look.was > p, late = MIX && !tb, lack = !late && p > bal(); m.className = 'gzsh-cf gzcb is-' + (look.cat || 'vip');
      m.innerHTML = '<div class="gzsh-cfb" role="dialog" aria-modal="true" aria-label="' + (yes ? '' : '购买') + look.nm + '">' + buyArt(look) + '<p class="gzcb-nm">' + look.nm + (look.sm ? '<small>' + look.sm + '</small>' : '') + '</p>' +
        (look.vip ? '<p class="gzcb-pr"><span class="gzcb-vx">' + root.GZIC.vip() + '会员专属</span></p>' : off ? buyPrice(p, look.was) : '<p class="gzcb-pr">' + priceHtml(p) + '</p>') +
        '<div class="gzsh-cfk"><button type="button" data-k="no">再想想</button><button type="button" data-k="yes" class="is-p' + (yes ? ' is-g' : '') + '"' + (lack ? ' disabled>' + LACK : '>' + (yes || '购买')) + '</button></div></div>';
      const shut = () => { m.classList.add('is-out'); if (loopM === m) clearTimeout(loopT); setTimeout(() => { if (loopM === m) buyLoopStop(); m.remove(); if (look.end) look.end(); }, 220); };   // 演到一半的跟着弹窗一起淡掉
      m.addEventListener('click', (e) => {
        const k = e.target.closest('[data-k]'); if (m.matches('.is-out, .is-pay, .is-try') || (e.target !== m && !k)) return;
        if (late && k && k.dataset.k === 'yes' && p > bal()) { tryLack(m, shut, look.nm, p); return; }
        const r = k && k.dataset.k === 'yes' && ok();
        if (r) payFx(r, host || shop, m, shut); else shut();
      });
      (host || shop).appendChild(m);
      requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('is-on')));
      if (look.cat === 'emo' && canLoop()) buyLoop(m, look);
    }
    /* 搭配预览里点「购买」，要是还搭着别的没解锁的，弹窗底下把它们列出来，默认都不勾，想要就顺手勾上，合计跟着变。
     * 上半截和单买的弹窗一样；勾了别的，景里就换成买完以后的样子（买下的 + 正在用的）。没搭别的走 confirmBuy */
    const more = (c1) => (!mixes(c1) ? [] : pend()).filter((c) => c !== c1 && toBuy(c, picked(c)));
    function openMore(c1, id1) {
      spTrk('ask', c1, nmOf(c1, id1), costOf(CAT[c1].find((y) => y[0] === id1)[2]));
      const mk = (c, id, on) => { const it = CAT[c].find((y) => y[0] === id); return { c, id, on, nm: it[1], was: it[2], p: costOf(it[2]) }; };
      const A = mk(c1, id1, true), S = more(c1).map((c) => mk(c, picked(c), false)), go = () => [A].concat(S.filter((x) => x.on)), sum = () => go().reduce((n, x) => n + x.p, 0);
      const m = document.createElement('div'), nm = A.nm + TAB_NAME[c1]; let drawn = ''; m.className = 'gzsh-cf gzcb is-more';
      const row = (x) => '<div class="gzcb-rw"><button type="button" class="ln" data-rw="' + x.c + '" role="checkbox" aria-checked="false"><i class="ck">' + TICK + '</i>' + thumbHtml(x.c, x.id) + '<span>' + x.nm + '<small>' + TAB_NAME[x.c] + '</small></span>' + (x.p < x.was ? offHtml(x.was) : priceHtml(x.p)) + '</button></div>';
      const yes = () => '<button type="button" data-k="yes" class="is-p">购买' + priceHtml(sum()) + '</button>';
      m.innerHTML = '<div class="gzsh-cfb" role="dialog" aria-modal="true" aria-label="购买' + nm + '"><p class="gzcb-nm">' + nm + '</p>' + (A.p < A.was ? buyPrice(A.p, A.was) : '<p class="gzcb-pr">' + priceHtml(A.p) + '</p>') +
        '<p class="gzcb-tg"><span>搭配购买</span></p><div class="gzcb-rws">' + S.map(row).join('') + '</div><div class="gzsh-cfk"><button type="button" data-k="no">再想想</button>' + yes() + '</div></div>';
      const box = m.firstChild;
      const art = () => {   // 旧的盖在上面淡掉
        const g = go(), a = g.length < 2 ? { cat: c1, id: id1 } : { cat: 'set', L: Object.fromEntries(MIXED.map((c) => [c, (g.find((x) => x.c === c) || {}).id || using(c)])) }, h = buyArt(a); if (h === drawn) return;
        const old = [...box.querySelectorAll('.gzcb-sc, .gzcb-it')]; drawn = h;
        MIXED.concat('set').forEach((c) => m.classList.toggle('is-' + c, a.cat === c)); box.insertAdjacentHTML('afterbegin', h);
        old.forEach((x) => { x.classList.add('is-old'); x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'both' }).onfinish = () => x.remove(); });
      };
      const shut = () => { m.classList.add('is-out'); setTimeout(() => m.remove(), 220); };
      m.addEventListener('click', (e) => {
        if (m.matches('.is-out, .is-pay, .is-try')) return;
        const r = e.target.closest('[data-rw]'), k = e.target.closest('[data-k]');
        if (r) { const x = S.find((y) => y.c === r.dataset.rw); x.on = !x.on; r.setAttribute('aria-checked', x.on); m.querySelector('[data-k="yes"]').outerHTML = yes(); art(); return; }
        if (!k) { if (e.target === m) shut(); return; }
        if (k.dataset.k === 'no') { shut(); return; }
        if (sum() > bal()) { tryLack(m, shut, go().length > 1 ? '共 ' + go().length + ' 件' : nm, sum()); return; }
        const b0 = bal(), set = {}; let n = 0;
        for (const x of go()) {   // 一样一样扣，中间有一样没买成就停在那儿，前面的照样算数；别的窗口刚买了的只换上，不耽误后面的
          pull();
          if (has(x.c, x.id)) { d.use[x.c] = x.id; save(); } else if (buyLook(x.c, x.id, x.p) == null) break; else n++;
          set[x.c] = x.id;
        }
        if (!n) { shut(); unpick(set); relook(); return; }
        applyLooks(); payFx({ b0, show: () => { unpick(set); paintShop(); } }, shop, m, shut);
      });
      art(); shop.appendChild(m);
      requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('is-on')));
    }
    function buyLook(cat, id, c) {
      const it = CAT[cat].find((x) => x[0] === id), b0 = bal(); pull();
      if (d.own[cat].includes(id) || costOf(it[2]) !== c || !deal(c, '商店 · ' + it[1], () => { d.own[cat].push(id); if (cat !== 'emo') d.use[cat] = id; if (c < it[2]) note('dc', it[2] - c, { w: it[1], a: it[2] }); })) { relook(); return null; }
      spTrk('buy', cat, it[1], c);
      return b0;
    }
    /* 扣猪币（2026-12-25 用户：余额底下写「−N」不好看，金币飞到买的东西上也奇怪；要金币涌向购买键，涌完弹窗自己关）。
     * r = { b0 买之前的余额, show 把页面画成买下以后的样子 }，钱这时已经扣好、存好了，下面只是演。
     * 弹窗先不关：余额在暗下去的页面上亮起来，金币从它流进购买键（pour），键跟着像一池水那样从下往上涨成金色，涨满打个勾，弹窗关上，底下才换成买下以后的样子 */
    function payFx(r, root, m, shut) {
      const me = api.me(), yes = m && m.querySelector('[data-k="yes"]');
      const got = () => { root.__fly = 0; me.setCoins(bal()); if (root.isConnected) r.show(); if (m && m.isConnected) shut(); };
      if (!yes || matchMedia('(prefers-reduced-motion: reduce)').matches) { got(); return; }
      root.__fly = 1; m.classList.add('is-pay'); me.setCoins(r.b0);
      const old = root.querySelector('.gzsh-bal'), o = old.getBoundingClientRect(), q = m.getBoundingClientRect(), pill = old.cloneNode(true), b1 = bal();
      pill.classList.add('gzcb-bal'); pill.removeAttribute('data-ledgo'); pill.style.left = (o.left - q.left) + 'px'; pill.style.top = (o.top - q.top) + 'px'; pill.style.width = o.width + 'px';
      m.appendChild(pill); pill.animate([{ opacity: 0 }, { opacity: 1 }], 160);
      pour(m, pill, yes, (k) => me.setCoins(Math.round(r.b0 + (b1 - r.b0) * k)), got);
    }
    /* 一小股猪币从余额流进购买键（2026-12-25 用户：只有一排太单薄；四十多枚一大股又「过于夸张」，所以收在中间；键涨成金色、涨满打勾「是很好的设计」，留着）：
     * 每枚大小、弧线、翻面的快慢略有不同，合成细细一股，到键前收拢；键按落进去的枚数从下往上涨成金色，每落一枚轻轻动一下。画布画，猪币先画成三种明暗的小图再贴。out(k) = 余额倒出去几成 */
    /* 键里的一池金水（2026-12-26 用户：水位上涨别那么规整，带一点波浪，更随意也更好看；开局收门票、买外观、开通、续费都一样）：
     * 水面 = 左右轻轻晃 + 两道方向相反的细浪 + 每枚猪币砸下去荡开的一圈；后面再衬一层浅一点、错开半拍的浪，有前后。
     * 不到底不起浪，快满时整池水漫过上沿，所以最后一定盖严。hit(x) = 有一枚落在横向 x（0–1）处，draw(fill, dt) 每帧画一次 */
    function water(yes, full, w, h) {
      const n = 30, e = new Float32Array(n + 1), v = new Float32Array(n + 1), A = Math.max(3.4, Math.min(6.4, h * 0.085)), PI2 = Math.PI * 2, p0 = Math.random() * PI2, bk = document.createElement('i');
      const top = [];   // 前面那层水面的线（猪币沉进去时照它遮）
      let t = 0;
      bk.className = 'gzcb-wv'; bk.setAttribute('aria-hidden', 'true'); bk.style.cssText = full.style.cssText; bk.style.borderRadius = getComputedStyle(yes).borderRadius; yes.after(bk);
      const face = (el, fill, ph, up) => {
        const env = Math.min(1, fill / 0.1), P = [], N = Math.max(n, Math.round(w / 4));
        if (el === full) top.length = 0;
        for (let j = 0; j <= N; j++) {
          const x = j / N * w, i = Math.min(n - 1, Math.floor(j / N * n)), f = j / N * n - i, e0 = e[Math.max(0, i - 1)], e1 = e[i], e2 = e[i + 1], e3 = e[Math.min(n, i + 2)];
          const rp = e1 + 0.5 * f * (e2 - e0 + f * (2 * e0 - 5 * e1 + 4 * e2 - e3 + f * (3 * (e1 - e2) + e3 - e0)));   // 圈圈只算 30 个点，中间按曲线补，不出棱角
          const sl = Math.cos(Math.PI * j / N) * Math.sin(PI2 * t / 640 + p0 + ph) * 0.5, a = Math.sin(PI2 * (x / 156 + t / 720) + p0 * 2 + ph * 2) * 0.55, b = Math.sin(PI2 * (x / 84 - t / 560) + ph * 3) * 0.28;
          const y = h - fill * (h + 2 * A) - env * (A * (sl + a + b + up) + Math.max(-A, Math.min(A, rp)));
          P.push(x.toFixed(1) + 'px ' + y.toFixed(1) + 'px');
          if (el === full) top.push(x, y);
        }
        el.style.clipPath = 'polygon(0 ' + (h + 4) + 'px,' + P.join() + ',' + w + 'px ' + (h + 4) + 'px)';
      };
      return {
        bk, off: () => bk.remove(),
        // 把画布上水面以下的那块擦掉：猪币是沉进水里的，不是浮在上面淡掉
        dip(x, ox, oy) { if (!top.length) return; x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(ox, oy + h); for (let i = 0; i < top.length; i += 2) x.lineTo(ox + top[i], oy + Math.max(0, top[i + 1])); x.lineTo(ox + w, oy + h); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over'; },
        hit(x) { for (let i = 0; i <= n; i++) { const d = (i / n - x) * w / 15; v[i] -= 1.5 * Math.exp(-d * d); } },
        draw(fill, dt) {
          t += dt;
          for (let k = Math.max(1, Math.round(dt / 8)); k--;) {
            for (let i = 0; i <= n; i++) v[i] = (v[i] + 0.22 * (e[Math.max(0, i - 1)] + e[Math.min(n, i + 1)] - 2 * e[i]) - 0.012 * e[i]) * 0.965;
            for (let i = 0; i <= n; i++) e[i] += v[i];
          }
          face(bk, fill, 2.1, 0.55); face(full, fill, 0, 0);
        },
      };
    }
    function pour(m, pill, yes, out, done) {
      const q = m.getBoundingClientRect(), a = pill.getBoundingClientRect(), b = yes.getBoundingClientRect(), W = q.width, H = q.height, dpr = Math.min(2, window.devicePixelRatio || 1);
      const cv = document.createElement('canvas'), x = cv.getContext('2d'), Au = window.GongzhuAudio, PI = Math.PI, R = 13, C = 36, rnd = Math.random, jt = (k) => (rnd() - 0.5) * 2 * k;
      cv.className = 'gzcb-pour'; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); m.appendChild(cv);
      const full = yes.cloneNode(true); full.classList.remove('gz-pr'); full.classList.add('gzcb-full'); ['data-k', 'data-cv', 'data-act', 'data-yes'].forEach((n) => full.removeAttribute(n)); full.setAttribute('aria-hidden', 'true'); full.tabIndex = -1;   // gz-pr = 按下变淡
      full.style.cssText = 'left:' + yes.offsetLeft + 'px;top:' + yes.offsetTop + 'px;width:' + yes.offsetWidth + 'px;height:' + yes.offsetHeight + 'px;clip-path:inset(100% 0 0)';
      yes.after(full);
      // 小图：正面三种明暗（翻过来的时候亮、暗轮着），同 COIN 那枚
      const at = document.createElement('canvas'), g = at.getContext('2d'), Z = Math.ceil(C * dpr * 1.5);
      at.width = Z * 3; at.height = Z;
      [['#f6dc8d', '#fff0bd', '#e2b356'], ['#e9c66e', '#f7e2a6', '#d6a443'], ['#d3a94c', '#e6c777', '#b98a34']].forEach(([f, l, s], i) => {
        const e = (cx, rx, ry, fill, w) => { g.beginPath(); g.ellipse(cx, 0, rx, ry, 0, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.lineWidth = w; g.stroke(); } };
        g.setTransform(Z / C, 0, 0, Z / C, (i + 0.5) * Z, Z / 2);
        g.strokeStyle = '#8f6a24'; e(0, R, R, f, 1.3); g.strokeStyle = l; e(0, 9.8, 9.8, '', 1.3); g.strokeStyle = '#a9802f'; e(0, 6.3, 4.7, s, 1); e(-2.4, 1.2, 1.8, '#7c5a1c'); e(2.4, 1.2, 1.8, '#7c5a1c');
      });
      const N = 20, T = 600, sea = water(yes, full, yes.offsetWidth, yes.offsetHeight);   // T = 往外涌多久
      const ax = a.left - q.left, ay = a.top - q.top + a.height / 2, bx = b.left - q.left + b.width / 2;
      const L = [];
      // 往上冒多高：从余额那枚图标上跳起来，约 22 像素，刚好探出胶囊上沿（屏幕顶上没那么多地方就矮一点，不被切掉），再翻下来。算的是曲线第一个控制点要提多高
      const hop = (y0, y2, s) => { const up = Math.max(10, Math.min(20 + rnd() * 8, y0 - R * s + 1)); return up + Math.sqrt(up * up + up * Math.max(60, y2 - y0) * 1.15); };
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N, t0 = 40 + T * (0.5 + 0.5 * Math.sign(u - 0.5) * Math.pow(Math.abs(2 * u - 1), 1.35)) + jt(10), s = 0.72 + rnd() * 0.26;
        const X0 = ax + 18 + jt(5), Y0 = ay + jt(4), X3 = bx + jt(b.width * 0.12), Y3 = b.bottom - q.top - b.height * 0.8 * u, dx = X3 - X0, dy = Y3 - Y0, D = Math.hypot(dx, dy) || 1;
        // 弧往页面中间鼓；每枚鼓多少不一样，合起来是有宽度的一股
        const side = ax + a.width / 2 > W / 2 ? 1 : -1, nx = -dy / D * side, ny = dx / D * side, bow = Math.min(90, D * 0.16) * (0.45 + 0.75 * rnd()), lane = jt(6);
        L.push({ t0, s, f: 520 + Math.min(150, D * 0.18) + jt(40), X0, Y0, X3, x1: X0 + dx * 0.08 + nx * bow * 0.9 + lane, y1: Y0 - hop(Y0, Y3 - Math.max(90, Math.abs(dy) * 0.38) + ny * bow * 0.3, s), x2: X3 - dx * 0.1 + nx * bow * 0.75, y2: Y3 - Math.max(90, Math.abs(dy) * 0.38) + ny * bow * 0.3, ph: rnd() * 2 * PI, w: (rnd() < 0.5 ? -1 : 1) * (4 + rnd() * 4), ax: rnd() * PI, aw: jt(1.6) });
      }
      const Q = L.slice().sort((c, d) => c.s - d.s), end = Math.max(...L.map((c) => c.t0 + c.f)) + 30;   // 小的在后、大的在前
      let t0 = 0, was = 0, puff = 0, got = 0, fill = 0, rang = 0, over = false;
      const fin = () => { if (over) return; over = true; cv.remove(); at.width = 0; sea.off(); done(); };
      const frame = (now) => {
        if (over) return;
        if (!m.isConnected) { fin(); return; }
        if (!t0) t0 = now;
        const ms = now - t0; let gone = 0, land = 0;
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
        Q.forEach((c) => {
          const t = (ms - c.t0) / c.f; if (t <= 0) return; gone++;
          if (t >= 1) { land++; if (!c.in) { c.in = true; sea.hit((c.X3 - (b.left - q.left)) / b.width); } return; }
          const Y3 = Math.min(b.bottom - q.top - 5, b.bottom - q.top - b.height * fill + R * c.s + 3);   // 落点跟着水面走：刚好没进水里
          const u = 0.42 * t + 0.58 * Math.pow(t, 2.3), v = 1 - u, px = v * v * v * c.X0 + 3 * v * v * u * c.x1 + 3 * v * u * u * c.x2 + u * u * u * c.X3, py = v * v * v * c.Y0 + 3 * v * v * u * c.y1 + 3 * v * u * u * c.y2 + u * u * u * Y3;
          const sc = c.s * (0.8 + 0.2 * Math.sin(PI * u)), al = Math.min(1, t / 0.06, (1 - t) / 0.02);
          const an = c.ph + c.w * t, k = Math.max(0.16, Math.abs(Math.cos(an))), th = 3.4 * Math.abs(Math.sin(an)), ro = c.ax + c.aw * t, co = Math.cos(ro) * sc * dpr, si = Math.sin(ro) * sc * dpr;
          x.globalAlpha = al * 0.2; x.setTransform(sc * dpr, 0, 0, sc * dpr, px * dpr, (py + 5 * sc) * dpr); x.fillStyle = '#1d1204'; x.beginPath(); x.arc(0, 0, R * (0.55 + 0.45 * k), 0, 7); x.fill();
          x.globalAlpha = al; x.setTransform(co, si, -si, co, px * dpr, py * dpr);
          x.fillStyle = '#9a7126'; x.beginPath(); x.ellipse(0, th / 2, R + 0.6, R * k + 0.6, 0, 0, PI); x.lineTo(-R - 0.6, -th / 2); x.lineTo(R + 0.6, -th / 2); x.closePath(); x.fill();   // 币边
          x.transform(1, 0, 0, k, 0, -th / 2); x.drawImage(at, (Math.cos(an) > 0.75 ? 0 : Math.cos(an) > -0.2 ? 1 : 2) * Z, 0, Z, Z, -C / 2, -C / 2, C, C);
        });
        x.globalAlpha = 1; x.setTransform(dpr, 0, 0, dpr, 0, 0); sea.dip(x, b.left - q.left, b.top - q.top);
        const dt = was ? Math.min(50, now - was) : 16; was = now;
        out(gone / N);
        if (land > got) { got = land; puff = Math.min(1, puff + 0.4); if (Au && ms - rang > 85) { rang = ms; Au.sfx('coinPay', 0, (land - 1) / N); } }
        fill += (land / N - fill) * Math.min(1, dt / 70); puff *= Math.pow(0.86, dt / 16);
        sea.draw(fill, dt);
        yes.style.transform = full.style.transform = sea.bk.style.transform = 'scale(' + (1 + 0.03 * puff).toFixed(4) + ')';
        if (ms < end) { requestAnimationFrame(frame); return; }
        sea.off(); out(1); yes.style.transform = full.style.transform = full.style.clipPath = ''; x.clearRect(0, 0, cv.width, cv.height);
        full.classList.add('is-ok'); full.innerHTML = TICK; if (Au) Au.sfx('coinPaid'); setTimeout(fin, 380);
      };
      requestAnimationFrame(frame); setTimeout(fin, end + 1500);   // 切到后台画面会停：到点照样收尾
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
      '<span class="gzvc-cf"><span><small>有效期至</small><b>' + ymd(vipOn() ? d.vip : T() + 30 * 864e5) + '</b></span></span></span></span>';   // 有效期：会员写自己真的到期日，没开 / 过期写「今天 + 30 天」（开通后会到哪天），永远跟着今天走
    // 「各卡待遇」底部弹窗：三列对照，不一样的那行标金
    function openTiers(host) {
      const m = document.createElement('div'); m.className = 'gzsh-rn';
      // 2026-12-13 用户：只列真有差别的待遇（卡面、名字签不算），底下不写说明
      const rows = [['商店', VT_RATE.map((r) => offTxt(r.off))],
        ['签到', VT_RATE.map((r) => '×' + r.sg)], ['每日任务', VT_RATE.map((r) => '×' + r.tk)], ['补签免广告', VT_MK.map((n) => '每天 ' + n + ' 次')]];
      const tr = vipOn() ? vtier() : -1;   // 非会员不标「现在这档」
      m.innerHTML = '<div class="gzsh-rnb gzvt-sheet" role="dialog" aria-label="各卡待遇"><button type="button" class="gzvt-x" data-k="x" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button><h3>各卡待遇</h3><div class="gzvt-tbl">' +
        '<span></span>' + VT.map(([dd, nm], i) => '<span class="gzvt-th' + (i === tr ? ' is-cur' : '') + '">' + miniCard(i) + '<b>' + nm + '</b><small>' + (dd ? '满 ' + dd + ' 天' : '开通即得') + '</small></span>').join('') +
        rows.map(([k, v]) => { const diff = v[0] !== v[1]; return '<span class="gzvt-k">' + k + '</span>' + v.map((x, i) => '<span class="gzvt-v' + (diff ? ' is-diff' : '') + (i === tr ? ' is-cur' : '') + '">' + x + '</span>').join(''); }).join('') +
        '</div><div class="gzsh-rn-k">' + (all() ? '' : MIX || vipOn() || bal() >= 30000 ? '<button type="button" data-k="buy" class="is-p is-g">' + (vipOn() ? '续费会员' : '开通会员') + '</button>' : '<button type="button" data-k="lack" class="is-p is-lack">' + LACK + '</button>') + '</div></div>';   // 2026-12-13 用户：看完待遇当场就能续 / 开，不要「知道了」（点空白处照样关）
      host.appendChild(m);
      requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('is-on')));
      m.addEventListener('click', (e) => { const k = e.target.closest('[data-k]'); if (e.target === m || k) { m.classList.add('is-out'); setTimeout(() => m.remove(), 220); }
        if (k && k.dataset.k === 'lack') poor('开通会员', 30000);
        if (k && k.dataset.k === 'buy') { const b = host.querySelector(vipOn() ? '[data-vc="renew"]' : '[data-vc="open"]'); if (b) setTimeout(() => b.click(), 120); } });
    }
    // 开通 / 续费：天数往后叠，扣得出、存得下才算
    function addVip(days, price, why, more) {
      if (!deal(price, why, () => {
        d.vpay = vpaid() + price; vadd(days);
        if (more) more();
      })) return false;
      spTrk('buy', 'vip', why, price);
      vipWas = vipSt(); applyLooks();
      return true;
    }
    function openRenew(host, done) {
      if (!MIX && poor('续费 1 个月', RENEW[0][1])) return;
      host = host || shop;
      spTrk('ask', 'vip', '续费会员');
      const m = document.createElement('div'); m.className = 'gzsh-rn';
      let sel = 0; RENEW.forEach(([n, p], i) => { if (n * p <= bal()) sel = i; });
      const paint = () => {
        const [n, p] = RENEW[sel], ok = MIX || n * p <= bal(), to = Math.max(T(), d.vip || 0) + n * 30 * 864e5;
        m.innerHTML = '<div class="gzsh-rnb" role="dialog" aria-label="续费会员"><h3>续费会员</h3>' +
          '<div class="gzsh-rn-card is-t' + vtier() + '"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b>' +
          '<div class="gzsh-rn-dt"><span><small>' + (vipOn() ? '现在到期' : '已于') + '</small><em>' + ymd(d.vip) + '</em></span><i aria-hidden="true">→</i><span class="is-new"><small>续费后</small><em>' + ymd(to) + '</em></span></div></div>' +
          '<div class="gzsh-rn-opts" role="radiogroup">' + RENEW.map(([k, q], i) => {
            const tot = k * q, save = k * 30000 - tot, poor = !MIX && tot > bal();
            return '<button type="button" role="radio" aria-checked="' + (i === sel) + '" class="gzsh-rn-o' + (i === sel ? ' is-sel' : '') + (poor ? ' is-short' : '') + '" data-i="' + i + '"' + (poor ? ' disabled' : '') + '>' +
              (i === 2 ? '<span class="gzsh-rn-tag">超值</span>' : '') + '<b class="gzsh-rn-m">' + k + '<small>个月</small></b>' +
              '<s class="gzsh-rn-old">' + fmt(30000) + '</s><span class="gzsh-rn-pm">' + coin() + '<b>' + fmt(q) + '</b><small>/月</small></span>' +
              '<span class="gzsh-rn-sv">省 ' + Math.round(save / (k * 30000) * 100) + '%</span></button>';
          }).join('') + '</div>' +
          '<div class="gzsh-rn-k"><button type="button" data-k="no">再想想</button><button type="button" data-k="yes" class="is-p"' + (ok ? '>续费 ' + priceHtml(n * p) : ' disabled>' + LACK) + '</button></div></div>';
      };
      paint();
      const shut = () => { m.classList.add('is-out'); setTimeout(() => m.remove(), 220); };
      // 刚弹出来的 0.6 秒不认点按：「续费 · 总价」正好盖在刚点的那颗「续费会员」上，连点两下第二下会直接扣猪币（2026-12-26 排查）
      let up = performance.now(), hit = -1e9;
      m.addEventListener('click', (e) => {
        const t = performance.now(); if (t - up < 600 || t - hit < 350) { hit = t; return; }   // 一直狂点也不算，停下来再点才算
        const o = e.target.closest('.gzsh-rn-o'), k = e.target.closest('[data-k]');
        if (m.matches('.is-try')) return;
        if (o && !o.disabled && !m.matches('.is-pay')) { sel = +o.dataset.i; paint(); return; }
        if ((e.target === m || (k && k.dataset.k === 'no')) && !m.matches('.is-pay')) { shut(); return; }
        if (k && k.dataset.k === 'yes' && !k.disabled) {
          if (m.matches('.is-out, .is-pay')) return;
          const [n, p] = RENEW[sel], b0 = bal();
          if (n * p > b0) { tryLack(m, shut, '续费 ' + n + ' 个月', n * p); return; }
          pull();
          if (!vipOn()) {   // 这张单子开着的时候到期了：续费价只给在期会员，改走「开通 30 天」（2026-12-22 边界排查）
            m.remove(); relook();
            const b = host.querySelector('[data-vc="open"], [data-act="vip"]'); if (b && !b.disabled) b.click();
            return;
          }
          if (!addVip(n * 30, n * p, '会员续费 ' + n + ' 个月', () => note('rn', n * 30000 - n * p))) { m.remove(); relook(); return; }
          payFx({ b0, show: done || (() => { vipJust = true; adBuy = '已续费'; paintShop(); vipJust = false; if (vc) paintVc(); }) }, host, m, shut);
        }
      });
      host.appendChild(m);
      requestAnimationFrame(() => { up = performance.now(); m.classList.add('is-on'); });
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
     * 「本月为你省下」大金数字 + 明细（签到 / 任务加成 / 补签免广告 / 外观折扣 / 续费优惠），「会员权益」四格（签到、任务、补签、商店），
     * 「会员专属外观」三款（点了去商店那一栏），底下金色「续费会员」。会员过期了：卡变灰写「已过期」，底下「重新开通」 */
    const GZVC = !/[?&]gzvc=0/.test(location.search), GZVN = !/[?&]gzvn=0/.test(location.search);   // 2026-12-13 用户说上线：默认开，?gzvn=0 回旧
    const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke-linecap="round"/></svg>';   // 2026-12-13 用户说上线：默认开，?gzvc=0 回旧
    /* 会员权益 + 通过会员获得：黑底金字、精简版（2026-12-24 用户：这两块贴近原先黑底会员中心，更高贵，也精简一些；山脊以下整片黑金是用户挑的）。样子在 gongzhu-day-pv.js */
    const goldBand = (h3, r, top, save) => {
      const cell = (svg, v, nm) => '<li><i class="gzvc-ic">' + svg + '</i><b>' + v + '</b><span>' + nm + '</span></li>';
      return '<div class="gzvc-gold">' + top + '<h3><span>' + h3 + '</span></h3><ul class="gzvg-4">' + cell(PERK_IC.sg, '×' + r.sg, '签到') + cell(PERK_IC.tk, '×' + r.tk, '任务') +
        cell(PERK_IC.mk, '免广告', '补签') + cell(G.ink('shop'), offTxt(r.off).replace(' 折', '<small>折</small>'), '商店') + '</ul>' + (save || '') + '</div>';
    };
    const goldSave = (lg, saved) => {   // 一分没得到就整段不出；明细一行字，只列得到猪币的
      const g = gainOf();
      if (g) return !g.tot ? '' : '<h3><span>通过会员权益获得</span></h3><div class="gzvg-big" data-vc="gain" style="--n:' + fmt(g.tot).length + '"><b data-to="' + g.tot + '">' + fmt(g.tot) + '</b>' +
        (g.mon && g.mon < g.tot ? '<p>本月 <em>+' + fmt(g.mon) + '</em></p>' : '') + (HILL ? '<canvas class="gzvg-hl" width="' + HW + '" height="' + hillH(g.tot, hillUp(g.mon && g.mon < g.tot)) + '" data-up="' + hillUp(g.mon && g.mon < g.tot) + '" style="--up:' + hillUp(g.mon && g.mon < g.tot) + '" aria-hidden="true"></canvas>' : hoard(g.tot)) + '</div>' + GAIN_GO;
      const tot = d.vtot || 0, it = [['签到', lg.sgS], ['任务', lg.tkS], ['商店', lg.dcS], ['续费', lg.rnS], ['记牌器', lg.ctrS], ['加倍卡', lg.x2S]].filter((x) => x[1]);
      if (!saved && !tot) return '';
      return '<h3><span>通过会员权益获得</span></h3><div class="gzvg-n"><p>' + '<small>本月</small><b>' + coin() + fmt(saved) + '</b></p>' + (tot > saved ? '<p><small>累计</small><b>' + coin() + fmt(tot) + '</b></p>' : '') + '</div>' +
        (it.length > 1 ? '<p class="gzvg-it">' + it.map((x) => '<span>' + x[0] + ' <b>+' + fmt(x[1]) + '</b></span>').join('') + '</p>' : '');
    };
    /* ═════ 收益明细（2026-12-24 用户：通过会员权益获得的只显示猪币，放一个查看明细的入口；12-24 用户点「上线」，已默认，?gzgain=0 回旧） ═════
     * 会员中心同一套：白天的天和山，山脊以下黑金。山脊 = 会员多给的猪币一天天攒起来（只升不降），小猪站在今天，按住往回划看那天多得多少；
     * 下面「来源」各占多少，「明细」一天一组：签到、任务各并成一条（点开看每一笔），商店折扣、续费一笔一条，名目写「签到加成」这样。
     * 数从 GongzhuLedger.gains 来，会员中心那两个大数也是它算的，三处永远对得上 */
    const GAIN = !/[?&]gzgain=0/.test(location.search);
    const gainOf = () => {
      const L = window.GongzhuLedger, M = api.me();
      if (!GAIN || !DAY() || !window.GongzhuRidge || !L || !L.gains || !M || !M.led) return null;
      return L.gains(M.led(), d, Date.now(), (w) => Object.keys(CAT).map((c) => (CAT[c].find((x) => x[1] === w) || [])[2]).filter((p) => p > 0));
    };
    /* 金山：一枚枚猪币堆出来的（用户 2026-12-24：这一块要更有冲击力）。攒得越多堆得越高：不到 1,000 一小堆、不到 5,000 半堆、再往上满堆。
     * 每枚 = 侧面厚度 + 正面 + 猪鼻，越靠下越暗；位置用固定的伪随机，每次画出来都一样 */
    function hoard(n) {
      const K = n < 1000 ? 0 : n < 5000 ? 1 : 2, rows = [4, 6, 8][K], half = [84, 128, 172][K], W = 390, base = 150, L = [];
      let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let r = 0; r < rows; r++) {   // r = 0 是山顶（最靠后），一排排往前盖
        const q = (r + 0.6) / rows, w = half * Math.pow(q, 0.8), y = base - (rows - 1 - r) * 13.5, m = r ? Math.max(2, Math.round(w * 2 / 25)) : 1;   // 山尖只有一枚
       
        for (let i = 0; i < m; i++) L.push([W / 2 + (m > 1 ? (i / (m - 1) * 2 - 1) * w : 0) + (rnd() - 0.5) * 9, y + (rnd() - 0.5) * 6, 0.42 + rnd() * 0.24, (rnd() - 0.5) * 34 + (m > 1 ? (i / (m - 1) * 2 - 1) * 14 : 0), q, (rows - 1 - r) * 65 + Math.round(rnd() * 70)]);
      }
      const one = ([x, y, k, a, q, dl]) => { const R = 17, t = 5, s = q < 0.45 ? 0 : q < 0.8 ? 1 : 2, f = ['#f7d983', '#eec568', '#dfb153'][s], e = ['#c08f35', '#ad7d2b', '#946823'][s];
        return '<g class="c" style="animation-delay:' + dl + 'ms"><g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + a.toFixed(0) + ')"><path d="M-' + R + ' 0V' + t + 'A' + R + ' ' + (R * k).toFixed(1) + ' 0 0 0 ' + R + ' ' + t + 'V0Z" fill="' + e + '" stroke="#5f4214" stroke-width="1"/><g transform="scale(1 ' + k.toFixed(2) + ')"><circle r="' + R + '" fill="' + f + '" stroke="#5f4214" stroke-width="1.2"/><circle r="12.6" fill="none" stroke="' + e + '" stroke-width="1.3"/><ellipse rx="7" ry="5.2" fill="' + e + '"/><circle cx="-2.5" r="1.5" fill="#5f4214"/><circle cx="2.5" r="1.5" fill="#5f4214"/></g></g></g>'; };
      const top = base - (rows - 1) * 13.5;
      return '<svg class="gzvg-hd" viewBox="0 ' + (top - 26).toFixed(0) + ' ' + W + ' ' + (base + 22 - top + 26).toFixed(0) + '" aria-hidden="true">' + L.map(one).join('') + '</svg>';
    }
    /* 立体的金山（用户 2026-12-24：猪币落下来像「一层」，不像「山」；又定：「一个顶上的出口不断撒下金币，自然在下方堆叠成山的感觉最好」——是「像有个出口」，别真画一个洞；流速要快，「喷涌下来一样的」；12-24 晚点了「上线」，默认开，?gzhill=0 回旧的平铺那堆）。
     * 真的按立体算：山是一个椭圆底的锥，从斜上方看。第 i 枚停在「当时那么大的山」的坡面上，山的大小跟着倒下来的枚数的立方根长（真沙堆就是这样：先冒尖、后慢慢变大）。
     * 每一枚：从大数字背后同一处直直掉到当时的山尖 → 顺着坡蹦几下滚到自己的位置。最后越倒越稀。画布往上伸到数字背后，最上面一截渐渐显出来。
     * 顺着坡面躺（法线定扁多少、朝哪歪），照左上的光定明暗；远的先画、近的后画。画布画，猪币先按朝向画成 96 种小图再贴。
     * 回 { at(毫秒), end, free() }，at(end) = 堆好的样子 */
    const HILL = !/[?&]gzhill=0/.test(location.search), HILL_KEEP = /[?&]gzhill=bk/.test(location.search) /* 录动画用：不放掉 */, HW = 390, HSLOT = 12, HGAP = 34, hillUp = (mon) => (mon ? 86 : 62);   // hillUp = 往上伸多少（有「本月」一行就多伸一行）
    const hillS = (n) => Math.max(0.46, Math.min(1, 0.46 + 0.54 * (Math.log10(Math.max(n, 100)) - 2) / 2.2));   // 100 一小堆，一万六以上满山
    const HCO = 0.88, HSI = 0.475;   // 镜头抬高约 28 度
    const hillH = (n, up) => Math.round(up + HGAP + 112 * hillS(n) * HCO + 104 * hillS(n) * HSI + 28);
    function hill(cv, n) {
      const S = hillS(n), RX = 160 * S, RZ = 104 * S, HM = 112 * S, R = 16.5, T = 5, UP = +cv.dataset.up, H = hillH(n, UP), CX = HW / 2, cy = H - RZ * HSI - 28, q = Math.min(3, window.devicePixelRatio || 1), PI = Math.PI;
      let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, jt = (k) => (rnd() - 0.5) * 2 * k;
      const f = (r) => (r >= 1 ? 0 : 0.62 * (1 - r) + 0.38 * (Math.cos(PI * r) + 1) / 2);
      // 小图：朝哪边 12 份 × 离山心多远 4 份 × 2 种歪法，最后一排平躺的（山尖、滚出山脚的用）
      const A = 12, B = 4, C = Math.ceil((R * 2 + T * 2 + 6) * q), at = document.createElement('canvas'), a = at.getContext('2d'), A0 = -20, A1 = 220;
      at.width = C * A; at.height = C * (B * 2 + 1);
      const mix = (l, dk) => { const st = [[112, 70, 18], [194, 136, 42], [238, 188, 78], [255, 226, 138]], v = Math.max(0, Math.min(2.999, l * 3)), i = v | 0; return 'rgb(' + st[i].map((c, j) => Math.round((c + (st[i + 1][j] - c) * (v - i)) * (dk || 1))).join() + ')'; };
      for (let v = 0; v < 3; v++) for (let bi = 0; bi < (v < 2 ? B : 1); bi++) for (let ai = 0; ai < A; ai++) {
        const th = (A0 + (ai + 0.5) * (A1 - A0) / A) * PI / 180, r = (bi + 0.5) / B, g = v < 2 ? HM * (0.62 + 0.6 * Math.sin(PI * r)) * 0.72 : HM * 0.12;
        let nx = g * Math.cos(th) / RX + jt(0.26), ny = 1, nz = g * Math.sin(th) / RZ + jt(0.26); const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
        // 躺在坡上的圆片从斜上方看 = 一个椭圆：短轴朝着法线在画面上的方向，扁多少看法线朝不朝镜头
        const fv = Math.max(0.36, ny * HSI + nz * HCO), up = ny * HCO - nz * HSI, al = Math.atan2(nx, up), hh = T * Math.max(0.35, Math.hypot(nx, up));
        const lit = 0.1 + 0.95 * Math.max(0, -0.5 * nx + 0.72 * ny + 0.48 * nz) - 0.1 * Math.max(0, r * Math.cos(th)) - 0.1 * r, side = mix(lit - 0.18, 0.72), line = '#573b10';
        a.setTransform(q, 0, 0, q, (ai + 0.5) * C, ((v * B + bi) + 0.5) * C); a.rotate(al);
        a.lineWidth = 1; a.strokeStyle = line; a.fillStyle = side;
        a.beginPath(); a.moveTo(-R, 0); a.lineTo(-R, hh); a.ellipse(0, hh, R, R * fv, 0, PI, 0, true); a.lineTo(R, 0); a.closePath(); a.fill(); a.stroke();
        a.scale(1, fv); a.beginPath(); a.arc(0, 0, R, 0, 7); a.fillStyle = mix(lit); a.fill(); a.lineWidth = 1.1; a.stroke();
        a.lineWidth = 1.3; a.strokeStyle = mix(lit + 0.3); a.beginPath(); a.arc(0, 0, R - 1.5, PI * 1.05, PI * 1.75); a.stroke();
        a.strokeStyle = side; a.beginPath(); a.arc(0, 0, 12.2, 0, 7); a.stroke();
        a.rotate(-al + jt(0.45)); a.fillStyle = side; a.beginPath(); a.ellipse(0, 0, 7, 5.3, 0, 0, 7); a.fill();
        a.fillStyle = line; [-2.6, 2.6].forEach((x) => { a.beginPath(); a.ellipse(x, 0, 1.35, 1.8, 0, 0, 7); a.fill(); });
      }
      const N = Math.round(330 * S * S), TT = 420 + 760 * S * S, L = [], G = 0.0032, V = 0.5;
      for (let i = 0; i < N; i++) {
        const u = (i + 1) / N, k = Math.max(0.2, Math.cbrt(u)), near = Math.min(i, Math.max(3, Math.round(100 * S * S * k * k)));   // near = 盖满一层大约要几枚：只和这几枚比远近，挑最空的地方停
        let br = 0, bt = 0, far = -1;
        for (let j = 0; j < 10; j++) {
          const r = Math.sqrt(rnd()), th = (rnd() * 216 - 18) * PI / 180, X = RX * k * r * Math.cos(th), Y = -HM * k * f(r) * HCO + RZ * k * r * Math.sin(th) * HSI; let d = 1e9;
          for (let m = i - near; m < i; m++) { const o = L[m], e = (o.fx - X) ** 2 + ((o.fy - Y) * 1.3) ** 2; if (e < d) d = e; }
          if (d > far) { far = d; br = r; bt = th; }
        }
        if (i > N - 4) { br = [0.2, 0.14, 0.02][i - N + 3]; bt = [3.1, 0.1, 1.5][i - N + 3]; }   // 最后三枚就停在山尖，最后一枚平躺在最上面
        else if (u > 0.55 && i % 31 === 7) { br = (1.09 + rnd() * 0.06) / k; bt = [24, 64, 118, 155][(i / 31 | 0) % 4] * PI / 180; }   // 几枚滚出山脚
        const c = { k, r: br, th: bt, co: Math.cos(bt), si: Math.sin(bt), j: Math.cos(bt) * rnd() * 26 + jt(17), w: jt(2.2), ph: rnd(), z: rnd() };
        c.r0 = Math.min(br, (3 + rnd() * 30) / (RX * k));
        const P = (r) => ({ X: RX * k * r * c.co, Y: HM * k * f(r), Z: RZ * k * r * c.si });
        const e = P(br), o = P(c.r0); c.fx = e.X; c.fy = -e.Y * HCO + e.Z * HSI; c.dep = e.Z * HCO + e.Y * HSI;
        c.lx = CX + o.X; c.ly = cy - o.Y * HCO + o.Z * HSI;
        const D = Math.max(6, c.ly - HSLOT), dist = Math.hypot(c.fx - o.X, c.fy - (c.ly - cy));
        c.F = (-V + Math.sqrt(V * V + 2 * G * D)) / G; c.M = 170 + dist * 2.3 + c.z * 90; c.hop = 1 + Math.round(dist / 55); c.am = i > N - 4 ? 6 : 6 + c.z * c.z * 46;   // 砸上去溅起来，有高有低
       
        c.t0 = 60 + TT * (u + (u > 0.82 ? 1.1 * (u - 0.82) * (u - 0.82) / 0.18 : 0)) + rnd() * 18;   // 末尾越倒越稀
        c.s = (Math.min(A - 1, Math.max(0, Math.floor((bt * 180 / PI - A0) / (A1 - A0) * A)))) * C; c.v = (br > 1 || br < 0.05 ? B * 2 : (i % 2) * B + Math.min(B - 1, Math.floor(br * B))) * C;
        L.push(c);
      }
      const end = Math.max(...L.map((c) => c.t0 + c.F + c.M)) + 40, x = cv.getContext('2d'), Q = L.slice();
      cv.width = Math.round(HW * q); cv.height = Math.round(H * q);
      return { end, at(ms) {
        if (!at.width) return;   // 已经放掉小图（动到一半切去别的 App，回来时已收尾）：留着堆好的样子
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
        const got = L.reduce((k, c) => k + (ms >= c.t0 + c.F ? 1 : 0), 0) / N;
        if (got) {   // 山脚的影子跟着山长大
          const g = Math.cbrt(got); x.setTransform(q * g * (RX + 30), 0, 0, q * g * (RZ * HSI + 20), CX * q, (cy + 7) * q);
          const sh = x.createRadialGradient(0, 0, 0.45, 0, 0, 1); sh.addColorStop(0, 'rgba(8, 5, 2, .72)'); sh.addColorStop(1, 'rgba(8, 5, 2, 0)'); x.fillStyle = sh; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill();
        }
        // 每枚现在在哪
        L.forEach((c) => {
          const t = ms - c.t0; c.on = t > 0; if (!c.on) return;
          c.ro = 0; c.sy = 1;
          if (t < c.F) {
            const u = t / c.F; c.x = CX + c.j + (c.lx - CX - c.j) * u * u; c.y = HSLOT + V * t + G * t * t / 2; c.d = 1e6 + t;
            c.ro = c.w * (1 - u * 0.5); c.sy = Math.max(0.34, Math.abs(Math.cos(PI * (c.ph + t / 170)))); c.air = 1; return;
          }
          c.air = 0;
          const u = Math.min(1, (t - c.F) / c.M), e = 1 - Math.pow(1 - u, 1.9), r = c.r0 + (c.r - c.r0) * e, X = RX * c.k * r * c.co, Y = HM * c.k * f(r), Z = RZ * c.k * r * c.si;
          c.x = CX + X; c.y = cy - Y * HCO + Z * HSI; c.d = Z * HCO + Y * HSI;
          if (u < 1) { c.y -= c.am * (1 - u) * Math.abs(Math.sin(PI * c.hop * u)); c.d += 9 * (1 - u * u); c.ro = c.w * 0.5 * (1 - u) * (1 - u); c.sy = 1 - (1 - Math.max(0.4, Math.abs(Math.cos(PI * c.hop * u)))) * (1 - u); }
        });
        Q.sort((p, o) => p.d - o.d);
        Q.forEach((c) => {
          if (!c.on) return;
          const co = Math.cos(c.ro), si = Math.sin(c.ro);
          x.setTransform(co, si, -si * c.sy, co * c.sy, c.x * q, c.y * q); x.drawImage(at, c.s, c.v, C, C, -C / 2, -C / 2, C, C);
        });
        // 数字背后那一截：越往上越淡，像从看不见的地方倒出来
        x.save(); x.setTransform(q, 0, 0, q, 0, 0); x.beginPath(); x.rect(0, 0, HW, 52); x.clip(); x.globalCompositeOperation = 'destination-in';
        const fd = x.createLinearGradient(0, 8, 0, 52); fd.addColorStop(0, 'rgba(0, 0, 0, 0)'); fd.addColorStop(1, '#000'); x.fillStyle = fd; x.fillRect(0, 0, HW, 52); x.restore();
      }, free() { if (!HILL_KEEP) at.width = at.height = 0; } };   // 小图用完就放掉，手机上占好几兆
    }
    /* 滑到这一块时：猪币从底下一排排落成一堆，数字跟着滚上去。每次打开会员中心只放一次；不支持 / 关了动画的手机直接是堆好的样子 */
    function playGain() {
      const el = vc.querySelector('.gzvg-big'), b = el && el.querySelector('b'), v = vc, cv = el && el.querySelector('canvas');
      if (!el) return;
      const n = +b.dataset.to; let H = null;
      if (cv && v.__cv && v.__cv.__n === n && v.__gp) { cv.replaceWith(v.__cv); return; }   // 页面重画、数没变：堆好的那张接着用
      const build = () => { if (!cv || H) return; try { H = cv.__hill = hill(cv, n); cv.__n = n; v.__cv = cv; } catch (_) { H = null; } };   // 画不出来也别耽误数字
      if (v.__gp || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) { build(); if (H) { H.at(H.end); H.free(); } return; }
      el.classList.add('is-wait'); b.textContent = '0';
      if (cv) setTimeout(() => { if (cv.isConnected) build(); }, 450);   // 算和画那两百多枚要一会儿，等页面滑进来再做，别卡住打开
      const io = new IntersectionObserver((es) => {
        if (!es.some((x) => x.isIntersecting)) return;
        io.disconnect(); build(); v.__gp = 1; el.classList.replace('is-wait', 'is-go');
        const to = n, t0 = performance.now(), D = H ? H.end : 950;
        const f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / D)); b.textContent = fmt(Math.round(to * (H ? 1 - Math.pow(1 - Math.min(1, k * 1.2), 1.5) : 1 - Math.pow(1 - k, 3)))); if (H) { H.at(k < 1 ? t - t0 : H.end); if (k > 0.72) el.classList.add('is-done'); } if (k < 1 && b.isConnected) requestAnimationFrame(f); };
        requestAnimationFrame(f); setTimeout(() => { b.textContent = fmt(to); el.classList.add('is-done'); if (H) { H.at(H.end); H.free(); } }, D + 300);
      }, { root: v.querySelector('.gzmp-body'), threshold: 0.35 });
      io.observe(el);
    }
    const GAIN_GO = '<button type="button" class="gzvc-perkbtn gzvg-go" data-vc="gain">查看明细<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    const GK = { sg: ['签到加成', PERK_IC.sg], tk: ['任务加成', PERK_IC.tk], dc: ['商店折扣', G.ink('shop')], rn: ['续费优惠', G.vip()], ctr: ['记牌器', PERK_IC.ctr], x2: ['加倍卡', PERK_IC.x2], old: ['其他', G.ink('more')] };
    const FOLD = '<svg class="fd" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.3 2.5L7.8 6l-3.5 3.5"/></svg>';
    let gn = null;
    function openGain() {
      const g = gainOf(), R = window.GongzhuRidge, T = window.GongzhuLedger.day;
      if (gn || !g || !g.tot) return;
      const two = g.tot > g.mon && g.mon > 0, add = (n) => '+' + fmt(n), dayW = (q) => (q === g.today ? '今天' : q === g.today - 1 ? '昨天' : T.md(q));
      let all = true, show = 30, geo = null, cur = null, opened = new Set();
      const p = gn = document.createElement('section'), $ = (q) => p.querySelector(q);
      p.className = 'gzmp is-b is-pol gzlg is-one gzgn'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', '收益明细');
      p.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-gn="x" aria-label="返回">' + BACK_SVG + '</button><h2>收益明细</h2></div><div class="gzmp-body"><div class="gzmp-in">' +
        R.scene('gain', '<div class="gzlg-bal">' + coin() + '<b></b></div><div class="gzlg-sub" aria-live="polite"><span></span><b></b></div>', 'data-gnch tabindex="0" role="img"') +
        (two ? '<div class="gzon-rg"><span class="gzmp-tktabs gzlg-rg" role="tablist"><button type="button" role="tab" data-gn="all">累计</button><button type="button" role="tab" data-gn="mon">本月</button></span></div>' : '') +
        '<div class="gzon-w"><div class="gzgn-src"></div><div class="gzgn-ls"></div></div></div></div>';
      p.style.zIndex = getComputedStyle(vc).zIndex;   // 从会员提醒弹窗进来的会员中心层级更高，跟着它才盖得住
      document.body.appendChild(p);
      const ch = $('[data-gnch]'), who = ((window.GongzhuSocial || {}).PIG_B || '').replace(/gzpO/g, 'gzpOn');
      const head = (q) => {
        const t = fmt(q ? q.v : cur.n), w = $('.gzlg-bal').style; $('.gzlg-bal b').textContent = t; if (t.length > (+w.getPropertyValue('--n') || 0)) w.setProperty('--n', t.length);   // 位数多了字号跟着缩，同流水页
        const s = $('.gzlg-sub'); s.firstChild.textContent = q ? q.at : all ? '累计' : '本月'; s.lastChild.textContent = q && q.n ? add(q.n) : '';
      };
      const plot = () => { geo = R.draw(ch, { pts: cur.pts.map((q) => [q.x, q.v]), lo: 0, hi: cur.ys[cur.ys.length - 1], lines: cur.ys.slice(1).map((y) => [y, fmt(y)]), xt: cur.xt, dot: (i) => (cur.pts.length <= 32 && cur.pts[i].n && i < cur.pts.length - 1 ? '#f7e2ab' : ''), dotR: 3.6, who }); };
      // 山脊：第一笔的前一天（只有没日子的那几条）起，一天一个点往上加；太长就几天并一个点
      function curve(list) {
        const by = new Map(), dated = list.filter((x) => x.day != null); dated.forEach((x) => by.set(x.day, (by.get(x.day) || 0) + x.n));
        const n = list.reduce((a, x) => a + x.n, 0), from = Math.min(g.today, ...by.keys()), len = g.today - from + 1, ev = Math.ceil(len / 100);
        let v = n - dated.reduce((a, x) => a + x.n, 0), acc = 0;
        const pts = [{ x: 0, v, n: 0, at: T.md(from - 1) }], xt = [];
        for (let q = from; q <= g.today; q++) {
          const m = by.get(q) || 0; v += m; acc += m;
          if ((g.today - q) % ev) continue;
          pts.push({ x: (q - from + 1) / len, v, n: acc, at: dayW(q) + (q < g.today - 1 ? ' ' + T.wk(q) : '') }); acc = 0;
        }
        for (let q = g.today, gap = len <= 6 ? 1 : Math.ceil(len / 5); q >= from; q -= gap) xt.unshift({ x: (q - from + 1) / len, label: q === g.today ? '今天' : T.s(q, len) });
        const raw = n / 2.4, k = Math.pow(10, Math.floor(Math.log10(raw))), st = Math.max(10, [1, 2, 2.5, 5, 10].map((q) => q * k).find((q) => q >= raw)), ys = [];
        for (let y = 0; ; y += st) { ys.push(y); if (y >= n) break; }
        return { n, pts, xt, ys };
      }
      // 签到、任务的加成怎么来的：「300 ×1.2」排在 +60 左边，自成一列（2026-12-24 用户：「100 → 168」多余、写「原本」又太土；
      // 一级只写名目和 +N，点开的每一笔才写算式）。所以签到、任务哪怕一天只有一笔也能点开
      const calc = (x) => ((x.k === 'sg' || x.k === 'tk') && x.a ? '<span class="ca">' + fmt(x.a) + '<i>×' + Math.round((1 + x.n / x.a) * 20) / 20 + '</i></span>' : '');
      const folds = (parts) => !!parts && (parts.length > 1 || !!calc(parts[0]));
      const li = (k, nm, sub, n, parts, key) => { const f = folds(parts), on = f && opened.has(key); return '<li class="' + (f ? 'g' + (on ? ' open' : '') : '') + '"' + (f ? ' data-gnk="' + key + '" role="button" tabindex="0" aria-expanded="' + on + '"' : '') + '><i class="gzvc-ic">' + GK[k][1] + '</i><span class="nm">' + nm + (f ? FOLD : '') + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="am"><b class="up">' + add(n) + '</b></span>' +
        (f ? '<div class="parts"><div><div class="in">' + parts.map((x) => '<span><em>' + x.w.replace(/^任务宝箱.*/, '任务宝箱') + '</em>' + calc(x) + '<b>' + add(x.n) + '</b></span>').join('') + '</div></div></div>' : '') + '</li>'; };
      function list(items) {
        const rows = [], at = new Map();   // 签到、任务一天并一条
        items.forEach((x) => {
          const key = x.day + x.k, o = x.day != null && (x.k === 'sg' || x.k === 'tk') && at.get(key);
          if (o) { o.n += x.n; o.parts.unshift(x); return; }
          const r = Object.assign({}, x, { parts: [x], key }); rows.push(r); at.set(key, r);
        });
        const sum = new Map(); rows.forEach((r) => sum.set(r.day, (sum.get(r.day) || 0) + r.n));
        let h = R.h2('明细'), q;
        rows.slice(0, show).forEach((r) => {
          if (r.day !== q) { h += (q === undefined ? '' : '</ul>') + '<div class="gzlg-day"><span>' + (r.day == null ? '其他' : dayW(r.day) + '<small>' + T.wk(r.day) + '</small>') + '</span><b>' + add(sum.get(r.day)) + '</b></div><ul class="gzlg-ul">'; q = r.day; }
          // 名目一律写「签到加成」这样，右边只算多给的那份。底下小字写是哪一件；签到、任务点开才写是哪几笔、怎么算的，见 calc
          const w = r.w === '签到' ? '' : r.k === 'rn' ? (r.w || '').replace('续费 ', '') : r.w || (r.c && /^(ctr|x2)$/.test(r.k) ? '免费用了 ' + r.c + (r.k === 'ctr' ? ' 局' : ' 张') : '');
          h += li(r.k, GK[r.k][0], folds(r.parts) ? '' : w, r.n, r.parts, r.key);
        });
        return h + '</ul>' + (rows.length > show ? '<button type="button" class="gzmp-lmore" data-gn="more">更多</button>' : '');
      }
      function paint(keep) {
        const items = g.items.filter((x) => all || x.m === g.m), by = {};
        items.forEach((x) => { by[x.k] = (by[x.k] || 0) + x.n; });
        const ks = Object.keys(by).sort((a, b) => by[b] - by[a]), max = Math.max(...ks.map((k) => by[k]));
        $('.gzgn-ls').innerHTML = list(items);
        if (keep) return;
        cur = curve(items); head(); plot();
        ch.setAttribute('aria-label', (all ? '累计' : '本月') + '通过会员权益获得 ' + fmt(cur.n));
        p.querySelectorAll('[role="tab"]').forEach((b) => { const on = (b.dataset.gn === 'all') === all; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
        const sr = $('.gzgn-src'); sr.innerHTML = R.h2('来源') + ks.map((k) => '<div class="r"><i class="gzvc-ic">' + GK[k][1] + '</i><span>' + GK[k][0] + '</span><i class="br"><u style="width:' + Math.max(2, by[k] / max * 100).toFixed(1) + '%"></u></i><b>' + add(by[k]) + '</b></div>').join('');
        sr.style.removeProperty('--am'); sr.style.setProperty('--am', Math.ceil(Math.max(...[...sr.querySelectorAll('b')].map((x) => x.getBoundingClientRect().width))) + 'px');   // 几行的数一样宽，前面的条才一样长、右头对齐（2026-12-27 刁钻测试第三十四轮，同流水页）
      }
      const ro = window.ResizeObserver ? new ResizeObserver(() => { if (gn === p) plot(); }) : null;
      const close = () => { if (gn !== p) return; gn = null; if (ro) ro.disconnect(); document.removeEventListener('keydown', esc, true); p.classList.remove('is-on'); setTimeout(() => p.remove(), 340); };
      const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
      let at = -1;
      const mark = (i) => { at = i; geo.put(i < 0 ? null : geo.P[i]); head(i < 0 ? null : cur.pts[i]); };
      const near = (e) => { const x = e.clientX - ch.getBoundingClientRect().left; let k = 0; geo.P.forEach((q, i) => { if (Math.abs(q[0] - x) <= Math.abs(geo.P[k][0] - x)) k = i; }); mark(k); };
      ch.addEventListener('pointerdown', near);
      ch.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) near(e); });
      ['pointerleave', 'pointercancel', 'blur'].forEach((n) => ch.addEventListener(n, () => mark(-1)));
      ch.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') mark(-1); });
      p.addEventListener('click', (e) => {
        const b = e.target.closest('[data-gn]'), f = e.target.closest('[data-gnk]'), k = b && b.dataset.gn;
        if (f) { const on = !opened.has(f.dataset.gnk); opened[on ? 'add' : 'delete'](f.dataset.gnk); f.classList.toggle('open', on); f.setAttribute('aria-expanded', on); }
        if (k === 'x') close();
        if (k === 'mon' || k === 'all') { all = k === 'all'; show = 30; paint(); }
        if (k === 'more') { show += 30; paint(true); }
      });
      p.addEventListener('keydown', (e) => {
        const f = e.target.closest('[data-gnk]'), n = cur.pts.length;
        if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f.click(); }
        if (e.target === ch && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); mark(at < 0 ? n - 1 : Math.max(0, Math.min(n - 1, at + (e.key === 'ArrowLeft' ? -1 : 1)))); }
      });
      document.addEventListener('keydown', esc, true);
      paint();
      if (ro) ro.observe(ch);
      requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('is-on')));
      geo.walk();
    }
    let vc = null;
    // 会员专属的互动，排在外观后面
    const emoLk = (lk) => (EMX && LAY && DAY() ? CAT.emo.filter((x) => x[2] < 0).map(([id, nm]) => lk('emo', id, '<i class="gzvc-pv">' + emoIc(id) + '</i>', nm + '互动')).join('') : '');
    // 千里江山牌面（2026-12-25 用户）：和同名的牌背、桌布排在一起
    const faceLk = (lk) => (CAT.face && LAY && DAY() ? CAT.face.filter((x) => x[2] < 0).map(([id, nm]) => lk('face', id, '<i class="gzvc-pv"><i class="gzsh-fc1">' + faceHtml(id, [COVER[id] || 11]) + '</i></i>', nm + '牌面')).join('') : '');
    const looksHtml = (lk) => { const more = faceLk(lk) + emoLk(lk); return '<section class="gzvc-sec"><h3><span>会员专属' + (more ? '' : '外观') + '</span></h3><div class="gzvc-looks' + (more ? ' is-6' : '') + (EMX && EMX.ONE ? ' is-32' : '') + '">' +   // is-32：拿走锦鲤后正好六样，三个一排
      lk('back', 'vip', '<i class="gzvc-pv">' + backHtml('vip', 'tile') + '</i>', '墨金牌背') +
      lk('back', 'shan', '<i class="gzvc-pv">' + backHtml('shan', 'tile') + '</i>', '千里江山牌背') +
      lk('felt', 'vip', '<i class="gzvc-pv"><i class="gzsh-felt" style="' + feltCss('vip', 'tile') + '"></i></i>', '千里江山桌布') + faceLk(lk) +
      lk('frame', 'vip', '<i class="gzvc-pv"><i class="gzsh-fav"><span class="gzsh-face">' + myFace() + '</span>' + frameSvg('vip') + '</i></i>', '会员金框') + emoLk(lk) + '</div></section>'; };
    function vcHtml() {
      const on = vipOn(), now = T();
      const since = d.vsince || (d.vip ? d.vip - 30 * 864e5 : now), day = Math.max(1, Math.floor((now - since) / 864e5) + 1);
      const left = on ? Math.ceil((d.vip - now) / 864e5) : 0;
      const lg = d.vlog && d.vlog.m === monthKey() ? d.vlog : { mk: 0, rn: 0, rnS: 0 };
      const saved = ['ctrS', 'x2S', 'rnS', 'sgS', 'tkS', 'dcS'].reduce((a, k) => a + (lg[k] || 0), 0), mon = new Date().getMonth() + 1;
      const ic = (svg) => '<i class="gzvc-ic">' + svg + '</i>';
      const row = (svg, a, b, v) => '<li>' + ic(svg) + '<span><b>' + a + '</b>' + (b ? '<small>' + b + '</small>' : '') + '</span><em>' + v + '</em></li>';
      const me = api.me(), mkLeft = me && me.mkLeft ? Math.min(mkCap(), me.mkLeft()) : mkCap();
      const vd = vdays(), tr = vtier();
      // 2026-12-14：会员中心大卡点了弹「各卡待遇」（看这张卡和别的卡差在哪），不另开页面
      const card = '<div class="gzvc-card' + (on ? '' : ' is-off') + (tr ? ' is-t' + tr : '') + '" data-vc="tiers" role="button" aria-description="各卡待遇">' + PIPS +
        '<div class="gzvc-ch"><span class="gzsh-mc-em">' + SNOUT_EM + '</span><b>拱猪俱乐部</b><small>' + (on ? (GZVT ? VT[tr][1] : '第 ' + day + ' 天') : '已过期') + '</small></div>' +
        '<div class="gzvc-holder"><small>持卡人</small><b>' + myName() + '</b></div>' +
        '<div class="gzvc-cf"><span><small>有效期至</small><b>' + (d.vip ? ymd(d.vip) : '—') + '</b></span>' + (on && !all() ? '<span class="gzvc-left">剩余 <b>' + left + '</b> 天</span>' : '') + '</div></div>';
      // 2026-12-13 用户：这个月没从哪一项省到钱，那一行就不出现（不写「+0」）
      // 记牌器 / 加倍卡 12-23 已拿掉：这两行只有当月用过的人还看得到，下个月自然没有
      const rows = (lg.ctr ? row(PERK_IC.ctr, '记牌器', '免费用了 ' + lg.ctr + ' 局', '+' + fmt(lg.ctrS)) : '') +
        (lg.x2 ? row(PERK_IC.x2, '加倍卡', '免费用了 ' + lg.x2 + ' 张', '+' + fmt(lg.x2S)) : '') +
        (lg.mk ? row(PERK_IC.mk, '补签免广告', '', lg.mk + ' 次') : '') +
        (GZVP && lg.sgS ? row(PERK_IC.sg, '签到加成', '×' + rate().sg, '+' + fmt(lg.sgS)) : '') +
        (GZVP && lg.tkS ? row(PERK_IC.tk, '任务加成', '×' + rate().tk, '+' + fmt(lg.tkS)) : '') +
        (GZVP && lg.dcS ? row(PERK_IC.lk, '外观折扣', '买了 ' + lg.dc + ' 件', '+' + fmt(lg.dcS)) : '') +
        (lg.rn ? row(G.vip(), '续费优惠', '续费 ' + lg.rn + ' 次', '+' + fmt(lg.rnS)) : '');
      const save = '<section class="gzvc-sec gzvc-save"><h3><span>本月通过会员权益获得</span><small>' + mon + ' 月</small></h3>' +
        '<div class="gzvc-big">' + coin() + '<b>' + fmt(saved) + '</b></div>' +
        ((d.vtot || 0) > saved ? '<p class="gzvc-sub">成为会员以来共获得 ' + fmt(d.vtot) + ' 猪币</p>' : '') +   // 2026-12-14 用户：第一个月累计 = 本月，不写
        '<ul class="gzvc-rows">' + (rows || '<li class="gzvc-none">这个月还没用上，签到、任务都会多给</li>') + '</ul></section>';
      // 2026-12-13 用户：「今日权益」改「会员权益」；签到 / 任务加成分两格，补签不写说明
      const tile = (svg, nm, sm, em, w) => '<div class="gzvc-t">' + ic(svg) + '<b>' + nm + '</b>' + (sm ? '<small>' + sm + '</small>' : '') + '<em>' + em + '</em><span class="gzvc-bar"><i style="width:' + w + '%"></i></span></div>';
      const today = '<section class="gzvc-sec"><h3><span>' + (GZVP ? '会员权益' : '今日权益') + '</span></h3><div class="gzvc-today' + (GZVP ? ' is-6' : '') + '">' +
        (GZVP ? tile(PERK_IC.sg, '签到', '奖励', '×' + rate().sg, 100) + tile(PERK_IC.tk, '每日任务', '奖励', '×' + rate().tk, 100) : '') +
        tile(PERK_IC.mk, '补签免广告', '今天', mkLeft ? mkLeft + '<i> / ' + mkCap() + ' 次</i>' : '已用完', Math.round(mkLeft / mkCap() * 100)) +
        (GZVP ? tile(G.ink('shop'), '商店', '', offTxt(rate().off).replace(' 折', '<i> 折</i>'), 100) : '') + '</div></section>';
      const lk = (cat, id, pv, nm) => { const use = d.use[cat] === id; return '<button type="button" class="gzvc-lk" data-vl="' + cat + '" data-id="' + id + '">' + pv + '<b>' + nm + '</b><small' + (use ? ' class="is-use">使用中' : cat === 'emo' ? '>去看看' : '>去换上') + '</small></button>'; };
      const looks = looksHtml(lk);
      const foot = all() ? '<div class="gzvc-endpad"></div>' : '<div class="gzvc-foot"><button type="button" class="gzsh-act is-gold" data-vc="' + (on ? 'renew' : 'open') + '"' + (!MIX && !on && bal() < 30000 ? ' disabled' : '') + '>' + (on ? '续费会员' : '重新开通' + priceHtml(30000)) + '</button></div>';
      // 会员资历：三档一条线，现在在哪、再多少天升下一档
      const nx = VT[tr + 1], pct = nx ? Math.min(100, Math.round((vd - VT[tr][0]) / (nx[0] - VT[tr][0]) * 100)) : 100;
      const rank = !GZVT ? '' : '<section class="gzvc-sec gzvc-rank"><h3><span>会员等级</span><small>累计 ' + vd + ' 天</small></h3><ol class="gzvc-steps">' +
        VT.map(([dd, nm], i) => '<li class="' + (i < tr ? 'is-past' : i === tr ? 'is-cur' : '') + '">' + miniCard(i) + '<b>' + nm + '</b><small>' + (dd ? '满 ' + dd + ' 天' : '开通即得') + '</small></li>').join('') + '</ol>' +
        '<div class="gzvc-rbar"><i style="width:' + pct + '%"></i></div><p class="gzvc-sub">' + (nx ? '再当 ' + (nx[0] - vd) + ' 天会员升' + nx[1] + (on ? '' : '（续上会员接着累计）') : '已是最高一档') + '</p><button type="button" class="gzvc-perkbtn" data-vc="tiers">各卡待遇<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></section>';
      const D = GZVT && GZVN && GZVP ? DAY() : null;
      if (GZVN && !on) return vnHtml(card, rank, tile, D);
      if (D) return clubHtml(D, card, 'on') + goldBand('会员权益', rate(), '', goldSave(lg, saved)) + looks.replace('gzvc-sec', 'gzvc-sec gzvc-lookw') + foot;
      return card + (on ? today + save : '') + rank + looks + foot;   // 2026-12-13 用户让重排：卡 → 会员权益 → 本月获得 → 等级 → 外观 → 续费
    }
    /* ?gzvn=b 非会员的会员中心（2026-12-13 用户：会员入口对所有人开放，非会员进来要有自己的页面和引导）：
     * 没开过 = 卡面压暗 +「未开通」章、有效期写「开通后至 今天 + 30 天」；过期 = 「已过期」章、写哪天到期、资历续上接着累计。
     * 下面一句讲值不值（一个月 30,000，每天用满按原价约拿回多少），四格写开通后有什么（金卡那档），资历三张卡，专属外观挂「会员专享」（点了去商店试看），
     * 最底下金键「开通会员 30 天」，不够就灰、写还差多少（商店不救济）。开通成功就地切成会员版 */
    // 整页一体：和签到同一片天和山，卡悬在天上，山脊 = 会员等级（st：on 会员 / pause 过期 / none 没开过）
    function clubHtml(D, card, st) {
      const vd = st === 'none' ? 0 : vdays(), tr = st === 'none' ? -1 : vtier(), nx = VT[tr + 1], mx = VT[2][0];
      const more = '<button type="button" class="gzvc-perkbtn" data-vc="tiers">各卡待遇<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      return D.club({ card, u: all() ? 1 : Math.min(1, vd / mx), st: st === 'on' ? '' : st, posts: VT.map(([dd, nm], i) => ({ u: dd / mx, card: miniCard(i), nm, sub: dd ? '满 ' + dd + ' 天' : '开通即得', st: i < tr ? 'past' : i === tr ? 'cur' : '' })) }) +
        '<div class="gzvc-lvl">' + (st === 'on' ? '<span>' + (nx ? '再当 ' + (nx[0] - vd) + ' 天会员升' + nx[1] : '已是最高一档') + '</span>' : st === 'pause' ? '<span>累计 ' + vd + ' 天</span>' : '') + more + '</div>';
    }
    function vnHtml(card, rank, tile, D) {
      const ever = !!d.vip, now = T(), r0 = rate();   // 过期的重新开通还是原来那一档：以前一律写金卡的数，过期的黑金卡在商店写 +50%、这里写 ×1.2（2026-12-26 刁钻测试第二十六轮）
      const cardN = card.replace('gzvc-card is-off', ever ? 'gzvc-card is-exp' : 'gzvc-card').replace(/<small>已过期<\/small>/, '<small>' + (ever ? '已过期' : VT[0][1]) + '</small>')
        .replace(/<span><small>有效期至<\/small><b>[^<]*<\/b><\/span>/, ever ? '<span><small>到期于</small><b>' + ymd(d.vip) + '</b></span>' : '<span><small>开通后有效至</small><b>' + ymd(now + 30 * 864e5) + '</b></span>')
        ;   // 2026-12-13 用户：不盖「未开通」章（太 low）——没开过的照会员版亮着、角上写「金卡」（开通会拿到的那张）；过期的稍去色、角上写「已过期」
      // 2026-12-13 用户：不先甩价格、不要说明字 → 卡和开通合成一块；又嫌卡下面伸出来一截托板层次怪 → 价钱和开通键直接放进卡里右下角（有效期在左下），一整张卡
      // 2026-12-13 用户：过期的点「续费」也进 1 / 2 / 3 个月续费窗（同会员续费价，卡上写一个月的价 28,888）；没开过的照旧 30,000 开通
      const p1 = 30000, short = MIX ? 0 : p1 - bal();   // 2026-12-14 用户：过期 / 没开过都得先买首月 30,000，续费价只给在期会员
      const buy = '<span class="gzvc-buy"><span class="gzvc-pl-t"><small>30 天</small>' + coin() + '<b>' + fmt(p1) + '</b></span>' +
        (short > 0 ? '<button type="button" class="gzvc-pl-b is-lack" data-vc="lack">' + LACK + '</button>' : '<button type="button" class="gzvc-pl-b" data-vc="open">开通</button>') + '</span>';
      const cardB = cardN.replace(/<\/div><\/div>$/, buy + '</div></div>');
      /* 2026-12-13 用户：「当会员时为你省下」单独一小块太孤立 → 并进「开通 / 续上后每天」那块顶上，带回报倍数。
       * 两种算法取回报高的那个：过去当会员真省下的（vtot ÷ 真花的 vpaid）、按最近 14 天的玩法估开通后一个月能省的（÷ 30,000）；
       * 都不到 1 倍就整条不出（用户：没收回成本就不写）。估法：签到、任务所得按开通后那一档多出来的 + 外观省下的 */
      const hb = api.me() && api.me().habit ? api.me().habit(14) : [];
      const r0d = r0, perDay = hb.length ? hb.reduce((a, o) => a + o.sg * (r0d.sg - 1) + o.tk * (r0d.tk - 1) + o.shop * (1 - r0d.off), 0) / hb.length : 0;
      const est = Math.round(perDay * 30 / 100) * 100, estR = est / 30000;
      const pastR = ever && d.vtot ? d.vtot / vpaid() : 0;
      const usePast = pastR >= estR, roi = Math.max(pastR, estR);
      const g = usePast ? gainOf() : null;   // 曾经是会员的，这里也能点进去看明细
      const was = roi >= 1 ? '<div class="gzvc-roi"><small>' + (usePast ? '你曾经通过会员权益获得' : '按你最近的玩法，开通后每月可多获得') + '</small><div class="gzvc-big">' + coin() + '<b>' + fmt(g ? g.tot : usePast ? d.vtot : est) + '</b></div><span class="gzvc-roi-x">回报 <b>' + (Math.floor(roi * 10) / 10).toFixed(1) + '</b> 倍</span>' + (g ? GAIN_GO : '') + '</div>' : '';
      const perks = '<section class="gzvc-sec">' + was + '<h3><span>' + '开通后可享受会员权益' + '</span></h3><div class="gzvc-today is-6 is-pre">' +
        tile(PERK_IC.sg, '每日签到', '奖励', '×' + r0.sg, 100) + tile(PERK_IC.tk, '每日任务', '奖励', '×' + r0.tk, 100) +
        tile(PERK_IC.mk, '补签免广告', '每日', VT_MK[0] + '<i> 次</i>', 100) + tile(G.ink('shop'), '商店', '', offTxt(r0.off).replace(' 折', '<i> 折</i>'), 100) + '</div></section>';
      const lk = (cat, id, pv, nm) => '<button type="button" class="gzvc-lk is-lock" data-vl="' + cat + '" data-id="' + id + '">' + pv + '<b>' + nm + '</b><small class="gzvc-lock">' + (has(cat, id) ? '已解锁' : LOCK + '会员专享') + '</small></button>';
      const looks = looksHtml(lk);

      /* 2026-12-13 用户：没开过的，资历只放三张卡（金卡下面已写「开通即得」），不要进度条、不写累计、不提示升档；
       * 开过又过期的：到过的那档卡点亮 +「曾是」小签，进度条变灰（暂停），写「已累计 N 天 · 续上接着累计，再 M 天升 X」；另加一块「当会员时一共省下」 */
      const vd = vdays(), tr = vtier(), nx = VT[tr + 1];
      const steps = '<ol class="gzvc-steps">' + VT.map(([dd, nm], i) => '<li class="' + (ever && i === tr ? 'is-was' : '') + '">' + miniCard(i) + (ever && i === tr ? '<span class="gzvc-was">曾是</span>' : '') + '<b>' + nm + '</b><small>' + (dd ? '满 ' + dd + ' 天' : '开通即得') + '</small></li>').join('') + '</ol>';
      const more = '<button type="button" class="gzvc-perkbtn" data-vc="tiers">各卡待遇<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      const pct = nx ? Math.min(100, Math.round((vd - VT[tr][0]) / (nx[0] - VT[tr][0]) * 100)) : 100;
      const rankN = !GZVT ? '' : '<section class="gzvc-sec gzvc-rank"><h3><span>会员等级</span>' + (ever ? '<small>累计 ' + vd + ' 天</small>' : '') + '</h3>' + steps +
        (ever ? '<div class="gzvc-rbar is-pause"><i style="width:' + pct + '%"></i></div>' : '') + more + '</section>';   // 用户：不要说明字
      if (D) return clubHtml(D, cardB, ever ? 'pause' : 'none') + goldBand('开通后可享受会员权益', r0, was) + looks.replace('gzvc-sec', 'gzvc-sec gzvc-lookw');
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
      if (GAIN) playGain();
    }
    function openVc() {
      if (!Object.keys(backImg).length) grabBacks();
      if (vc) vc.remove();
      vc = document.createElement('div');
      vc.className = 'gzmp is-b is-pol gzsh-shop gzvc';
      vc.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-vc="close" aria-label="返回">' + BACK_SVG + '</button><h2>会员中心</h2><span class="gzsh-bal" data-ledgo role="button" tabindex="0" aria-description="猪币流水">' + coin() + '<b data-coins></b></span></div><div class="gzmp-body"><div class="gzmp-in gzvc-in"></div></div>';
      document.body.appendChild(vc);
      vc.addEventListener('click', (e) => {
        const a = e.target.closest('[data-vc]'), l = e.target.closest('[data-vl]');
        if (l) {
          openShop(); tab = l.dataset.vl; pick = l.dataset.id; if (tab === 'emo' && !emoSet().includes(pick)) emoWho = emoWho === 'me' ? 'bot' : 'me'; paintShop(); if (tab === 'emo') { clearTimeout(demoT); demoT = setTimeout(demoRun, 360); }
          if (!DAY()) setTimeout(() => { const g = shop && shop.querySelector('.gzsh-looks'); if (g) shop.querySelector('.gzmp-body').scrollTo({ top: g.offsetTop - 70, behavior: 'smooth' }); }, 80);
          return;
        }
        if (!a) return;
        if (a.dataset.vc === 'close') { vc.classList.remove('is-on'); if (shop && !shop.__fly) paintShop(); const v = vc; setTimeout(() => { v.remove(); if (vc === v) vc = null; }, 320); return; }
        if (a.dataset.vc === 'tiers') { openTiers(vc); return; }
        if (a.dataset.vc === 'gain') { openGain(); return; }
        if (a.dataset.vc === 'lack') { poor('开通会员', 30000); return; }
        if (a.dataset.vc === 'renew') { openRenew(vc, () => paintVc(true)); return; }
        if (a.dataset.vc === 'open') {
          const go = () => {
            const b0 = bal(); pull();
            if (vipOn() || !addVip(30, 30000, '会员 30 天')) { relook(); return null; }   // 另一个标签页刚开通过：不再收一次首月价
            return { b0, show: () => paintVc(true) };
          };
          if (GZVN) confirmBuy(30000, go, null, vc); else { const r = go(); if (r) payFx(r, vc); }
        }
      });
      paintVc();
      requestAnimationFrame(() => requestAnimationFrame(() => vc.classList.add('is-on')));
    }
    function openShop() {
      if (!Object.keys(backImg).length) grabBacks();
      endLive();
      if (shop) shop.remove();
      demoStop(); mix = {}; worn = {}; pick = pick0(); full = null; sawSp = new Set(); adOff = false; adBuy = '';
      shop = document.createElement('div');
      shop.className = 'gzmp is-b is-pol gzsh-shop' + (EMX && EMX.ONE ? ' is-one' : '') + (MIX ? ' is-mix' : '');
      shop.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-act="close" aria-label="返回">' + BACK_SVG + '</button><h2>商店</h2><span class="gzsh-vbadge" data-act="vc" role="button" aria-label="会员中心">会员</span><span class="gzsh-bal" data-ledgo role="button" tabindex="0" aria-description="猪币流水">' + coin() + '<b data-coins></b></span></div><div class="gzmp-body"><div class="gzmp-in gzsh-in"></div></div>';
      document.body.appendChild(shop);
      shop.addEventListener('click', (e) => {
        const a = e.target.closest('[data-act]') || (fullable() && e.target.closest('.gzdy.is-lay') && { dataset: { act: 'full' } }), t = e.target.closest('[data-tab]'), tl = e.target.closest('.gzsh-tile');
        if (a && a.dataset.act === 'full') { openFull(); return; }
        if (a && a.dataset.act === 'unfull') { closeFull(); return; }
        const who = tab === 'emo' && (e.target.closest('.gzdy [data-who]') || (e.target.closest('.gzsh-dav') && { dataset: shop.dataset }));
        if (who && who !== shop) {
          const w = who.dataset.who || emoWho;
          if (EMX.ONE) { const p = e.target.closest('.gzsh-dpos'); if (p) { demoStop(); demoRun(demoSwap(p.dataset.who), true); } return; }
          if (w !== emoWho) { emoWho = shop.dataset.who = w; if (!EMX.SETS[w].includes(pick)) pick = pick0(); paintShop(); }
          demoRun(); return;
        }
        if (t) { if (tab === t.dataset.tab && tab === 'emo') return; demoStop(); goTab(t.dataset.tab); paintShop(); seeSel(); if (tab === 'emo') demoRun(340); return; }
        if (tl) {
          const id = tl.dataset.id;
          if (id !== using(tab)) spTrk('see', tab, nmOf(tab, id));
          if (tab === 'emo') { pick = id; paintShop(); demoRun(); return; }
          pick = id === using(tab) ? null : id;   // 点图只是看：坡上换成这件，正在用的不动（2026-12-25 用户；12-24 那版是已有的点一下直接换上）
          paintShop(); return;
        }
        if (!a) return;
        if (a.dataset.act === 'close') { demoStop(); const s = shop; s.classList.remove('is-on'); if (vc) paintVc(); setTimeout(() => { s.remove(); if (shop === s) shop = null; }, 320); return; }   // 只收自己这一张：滑出去的 0.3 秒里又点了「商店」，新开的那张不能跟着没
        const c1 = a.dataset.cat || tab;   // 这颗键是给哪一类的（搭配时可能是别的分类里挑的那件）
        if (a.dataset.act === 'use') { wearAll({ [c1]: picked(c1) || d.use[c1] }); return; }
        if (a.dataset.act === 'useset') { wearAll(Object.fromEntries(owned().map((c) => [c, picked(c)]))); return; }
        if (a.dataset.act === 'buy') { const id = picked(c1), it = CAT[c1].find((x) => x[0] === id); if (more(c1).length) { openMore(c1, id); return; } const c = costOf(it[2]); confirmBuy(c, () => {
          const b0 = buyLook(c1, id, c); if (b0 == null) return null;
          applyLooks(); return { b0, show: () => { unpick({ [c1]: id }); if (c1 === 'emo') pick = id; paintShop(); } }; }, { cat: c1, id, nm: it[1] + TAB_NAME[c1], was: it[2] }); return; }
        if (a.dataset.act === 'renew') { openRenew(); return; }
        if (a.dataset.act === 'adx') { closeAd(); return; }
        if (a.dataset.act === 'govip') { if (DAY()) openVc(); else goVip(); return; }   // 那一条可能关掉了，直接去会员中心开通
        if (a.dataset.act === 'vc') { openVc(); return; }
        if (a.dataset.act === 'lack') { const it = CAT[c1].find((x) => x[0] === picked(c1)); if (it) poor(it[1], costOf(it[2])); return; }
        if (a.dataset.act === 'vip') { if (!MIX && poor('开通会员', 30000)) return; confirmBuy(30000, () => { const b0 = bal(); pull(); if (vipOn() || !addVip(30, 30000, '会员 30 天')) { relook(); return null; } return { b0, show: () => { vipJust = true; adBuy = '已开通'; paintShop(); vipJust = false; } }; }); }
      });
      paintShop();
      requestAnimationFrame(() => requestAnimationFrame(() => shop.classList.add('is-on')));
      if (tab === 'emo') demoT = setTimeout(demoRun, 360);   // 页滑进来以后再演
    }

    // 电脑上按 Esc：和别的整页一样，从最上面那层开始一层层收（确认窗、全屏预览、商店、会员中心）
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const h = document.elementFromPoint(innerWidth / 2, innerHeight / 2), top = h && h.closest('.gzsh-cf, .gzsh-rn, .gzsh-full, .gzmp');
      // 主页面上自己弹出来的会员提醒（到期 / 快到期 / 升档）：以前 Esc、安卓的返回键都收不掉它（2026-12-26 刁钻测试第十七轮）
      if (top && top.matches('.gzsh-vpop')) { e.stopPropagation(); if (!top.matches('.is-out, .is-leave')) top.click(); return; }
      if (!(shop || vc)) return;
      if (!top || !(shop && shop.contains(top) || vc && vc.contains(top)) || top.querySelector('.gz-notice')) return;
      e.stopPropagation();
      const x = top.matches('.gzsh-cf, .gzsh-rn') ? top : top.querySelector('.gzmp-x'); if (x) x.click();
    }, true);

    // 清本机商店存档：?gzshopreset=1（只在 localhost）
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]gzshopreset=1/.test(location.search)) { localStorage.removeItem(KEY);   /* 只在本机调试用 */ location.replace(location.href.replace(/[?&]gzshopreset=1/, '')); }
    /* ?gzvpop=b 会员提醒弹窗（2026-12-13 用户：升档、到期要有对应的弹窗）：只在主页面上、没有别的弹窗时出，一次只出一个，每件事只出一次。
     * 到期（d.vexpSeen 记已提醒的那个到期日）> 快到期（还剩 ≤3 天，d.vwarnSeen）> 升档（d.vtSeen 记看过的最高档；老会员第一次进来默默记下、不补弹）。
     * 升档：新卡浮在金光里 +「升级为 X」；快到期 / 到期：卡 + 到期日 + 金键续费 / 续上（到期的另写当会员时共获得多少） */
    const GZVPOP = !/[?&]gzvpop=0/.test(location.search);   // 2026-12-13 用户确认上线：默认开，?gzvpop=0 关
    function vpopKind() {
      pull();   // 站长刚补发的会员（acct-pv 直接写存档）：别照手里的旧到期日弹「会员已到期」
      const now = T();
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
        body = art() + '<p class="gzsh-cft gzsh-vp-big">你已升级为' + ['会员', '铂金会员', '黑金会员'][tr] + '</p>';   // 2026-12-13 用户：弹窗里不列权益变化，只写升到哪档
        keys = '<button type="button" data-k="no">我知道了</button><button type="button" data-k="rank" class="is-p is-g">前往查看</button>';
        d.vtSeen = tr;
      } else if (kind === 'warn') {
        const left = Math.max(1, Math.ceil((d.vip - T()) / 864e5));
        body = art() + '<p class="gzsh-cft">会员剩余 ' + left + ' 天</p><p class="gzsh-vp-dt">' + ymd(d.vip) + ' 到期</p>';
        keys = '<button type="button" data-k="no">再想想</button><button type="button" data-k="renew" class="is-p is-g">续费</button>';
        d.vwarnSeen = d.vip;
      } else {
        body = art('is-gone').replace('<small>有效期至</small><b>' + ymd(T() + 30 * 864e5), '<small>到期于</small><b>' + ymd(d.vip)) + '<p class="gzsh-cft">会员已到期</p><p class="gzsh-vp-dt">' + ymd(d.vip) + ' 到期</p>' +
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
        m.classList.add('is-leave'); setTimeout(() => { m.remove(); if (vc) vc.style.zIndex = ''; }, 800);   // 底色留着、只收弹窗本身，会员中心从右边滑过来盖住它；弹窗撤了再放回平常那一层（不然在会员中心里点外观，商店开在它底下、看着像没反应）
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
    root.__gzShop = { openShop, openVc, d, save, applyLooks, match: api.match, vpop };
    if (EMX) {   // 牌桌上的互动面板问这里：有没有、多少钱、当场买
      const price = (id) => costOf(CAT.emo.find((x) => x[0] === id)[2]);
      root.__gzShop.emo = {
        has: (id) => has('emo', id), openVc,
        badge: (id) => '<i class="gz-sp-lk' + (isVip('emo', id) ? ' is-vip">' + root.GZIC.vip() : '">' + coin()) + '</i>',
        // 牌桌上点了还没有的：弹商店那张购买窗，先演给要扔的那位看，右上角放余额。o = { bot, face 那位的头像, done(买到了吗 / 'vip' = 去会员中心了) }
        open: (id, o) => {
          const it = CAT.emo.find((x) => x[0] === id), v = isVip('emo', id), c = v ? 0 : price(id), h = document.createElement('div'); let ok = false;
          h.className = 'gzcb-tb'; h.innerHTML = '<span class="gzsh-bal">' + coin() + '<b data-coins>' + fmt(bal()) + '</b></span>'; document.body.appendChild(h);
          confirmBuy(c, () => { if (v) { ok = 'vip'; openVc(); return null; } const b0 = buyLook('emo', id, c); if (b0 == null) return null; ok = true; return { b0, show() {} }; },
            { cat: 'emo', id, nm: it[1] + TAB_NAME.emo, was: it[2], vip: v, bot: o.bot, face: o.face, end: () => { h.remove(); o.done(ok); } }, h);
        },
      };
    }
    /* 兑换码送会员（2026-12-13 用户：兑换页也能兑会员）：同买会员一样往后叠天数、计入累计会员天数（资历档位），但不记 vpay（白送的不算花钱）。
     * 返回新到期时间和兑换后所在档，给「我的」兑换成功弹窗画卡 */
    /* quiet（宝箱送的短会员，2026-12-24）：1 = 「会员剩余 N 天」「会员已到期」都不弹（签到宝箱每周送 1 天，不能每周来一遍）；2 = 只是不弹「剩余」（刚送 3 天就提醒快到期）。
     * 本来就是会员的只是到期日往后挪：提醒过的跟着挪、不重弹，没提醒过的照常提醒 */
    grantNow = (days, quiet) => {
      const ok = deal(0, '', () => { const was = vipOn(), old = d.vip; vadd(days);
        if (quiet) ['vwarnSeen', 'vwarnLate', 'vexpSeen'].forEach((k) => { if (was ? d[k] === old : k === 'vwarnSeen' || (k === 'vexpSeen' && quiet === 1)) d[k] = d.vip; }); }, true);   // 没存进去 ok = false，由叫的那边说
      vipWas = vipSt(); applyLooks();
      if (vc) paintVc();
      return { until: d.vip, tier: vtier(), ok };
    };
    // 新手五天乐送的桌布 / 牌背（2026-12-24）：记成已有、当场换上；没存进去返回 false，由叫的那边说
    giveNow = (cat, id) => { const ok = deal(0, '', () => { if (!d.own[cat].includes(id)) d.own[cat].push(id); d.use[cat] = id; }, true); applyLooks(); return ok; };
    ownNow = (cat, id) => { pull(); return has(cat, id); };
    syncAllNow = syncAll; syncAll();
    window.GZClock.sub(vcheck); window.GZClock.ask();
    if (EMX && EMX.ONE && api.me()) emoRefund();
    cardNow = (i) => bigCard(i == null ? (vipOn() ? vtier() : 0) : i);   // 不给档位 = 自己现在这档（名字、到期日本来就是真的）
    vcOpen = openVc;
    everNow = () => !!(d.vip || d.vsince);
    pourNow = pour;
  }

  let syncAllNow = null;
  const syncAll = () => { if (syncAllNow) syncAllNow(); };
  syncAll.ready = () => !!syncAllNow;
  let grantNow = null, giveNow = null, ownNow = () => false, cardNow = () => '', frameNow = () => '', vcOpen = () => {}, everNow = () => false, pourNow = null;

  let vipNow = () => false;
  let noteNow = () => {};
  let rateNow = () => ({ sg: 1.2, tk: 1.2, off: 0.9 });
  let mkCapNow = () => 1;
  let namesNow = () => {};
  root.GongzhuShopPv = { create, syncAll, felt: feltCss, vip: () => vipNow(), note: (k, n) => noteNow(k, n), rates: () => rateNow(), mkCap: () => mkCapNow(), names: () => namesNow(), grant: (n, quiet) => (grantNow ? grantNow(n, quiet) : null), give: (cat, id) => (giveNow ? giveNow(cat, id) : false), own: (cat, id) => ownNow(cat, id), card: (i) => cardNow(i), frame: () => frameNow(), openVc: () => vcOpen(), ever: () => everNow(),
    get pour() { return pourNow; } };   // 开局收门票借同一段动画（gongzhu.js feeFx）
})(window);
