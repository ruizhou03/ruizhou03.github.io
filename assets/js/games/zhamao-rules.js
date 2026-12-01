/* 猫咪炸毛 · 纯规则模块（浏览器 window.ZhamaoRules / Node require 共用，无 DOM）
 *
 * 原创猫咪主题卡牌游戏：牌名、形象、百变 / 角色 / 组队玩法均为本站原创（2026-11-11 起）。
 *
 * 一副 56 张（2–5 人）：
 *   炸弹猫 ×4    摸到就炸毛出局，除非手里有逗猫棒
 *   逗猫棒 ×6    摸到炸弹猫时自动打出，把炸弹猫偷偷塞回牌堆任意位置
 *   喵？不行 ×5  作废别人刚出的牌（也能作废「不行」，叠来叠去，单数张=作废）。不能挡炸弹猫 / 逗猫棒
 *   攻击 ×4      结束自己的回合、不摸牌，下家连着摸两回合
 *   跳过 ×4      结束一个回合、不摸牌（被攻击时只顶掉其中一回合）
 *   索要 ×4      指定一人，他自己挑一张给你
 *   洗牌 ×4      把牌堆洗乱
 *   窥探 ×5      看牌堆最上面三张（不改顺序、别人看不到）
 *   橘猫 / 三花 / 奶牛 / 狸花 / 暹罗 各 ×4   本身没用，凑组合
 * 组合（任何同名牌都算，炸弹猫除外）：
 *   两张同样   指定一人，从他手里随机抽一张
 *   三张同样   指定一人并点名一种牌，他有就得给你一张，没有就落空
 *   五张各不同 从弃牌堆里挑任意一张（炸弹猫除外）
 * 开局：抽出炸弹猫和逗猫棒，余下洗匀每人发 4 张，再每人发 1 张逗猫棒；
 *       放回「人数 −1」张炸弹猫，再把剩下的逗猫棒全放回，洗匀；
 *       多出来的收进盒子（state.removed），这局不用。
 * 回合：可以出任意多张 / 组合（每出一次都留一个「不行」反应窗），最后摸一张牌结束回合。
 *       甩锅叠加（RULES.stackAttack）：默认开 = 被甩锅的人再甩锅，剩下的回合 +2 一起甩走（可以一路越叠越多）；关 = 下家仍只摸两回合。
 *   自由甩锅 ×3  同甩锅，但甩给任意一个还在场的人（不一定是下家，也可以甩给自己）
 *   交换（可选，RULES.swap，默认关）  和指定的一个人整手交换——各自的逗猫棒默认不换（RULES.swapDefuse 开了就连逗猫棒一起换）。整副里有 3 张，开局只放 min(3, 人数−1) 张进来
 *     （2 人 1 张、3 人 2 张、4–5 人 3 张：人越多、每人摸到的机会越被摊薄，所以随人数加；但封顶 3 张，免得满桌一直换手），其余收进盒子
 * 只剩一人没炸毛时他赢。
 *
 * 牌编码：card = 0..DECK_SIZE-1 的整数 id，KIND_OF[id] 是牌种（字符串）。牌堆 deck[0] 是最上面那张。
 * 座位 0..n-1，出牌顺序 seat → 下一个还没出局的人（UI 负责画成逆时针）。
 *
 * 状态机（state.phase）：
 *   'act'    轮到 state.turn 出牌或摸牌
 *   'react'  有人刚出了牌（state.pending），等大家决定要不要「不行」：nope() / pass()，全部表态后 closeReaction()
 *   'give'   被「蹭一张」的人挑一张给出：give()
 *   'pick'   五种猫各一张：出牌人从弃牌堆挑一张：pickDiscard()
 *   'steal'  两张一样：出牌人从对方扣着的手牌里点一张（顺序打乱过，看不出是哪张）：stealPick()
 *   'alter'  「重排」：出牌人把牌堆最上面（至多）三张按自己想要的顺序放回去：alterTop()
 *   'save'   百变「急救」：摸到炸弹猫、没逗猫棒但手里有一对——自己挑哪一对顶逗猫棒：catSave()（不给牌 = 自动挑最便宜的一对，超时 / 托管 / 机器猫；decline = 点了「取消」，照常炸）
 *   'defuse' 刚用逗猫棒拆了炸弹猫，把它塞回去：insertKitten()
 *   'over'   结束，state.winner
 * 每个改状态的函数都返回事件数组（UI 播动画 / 服务器转发）。带 priv 字段的事件只有 priv 里列的座位能看到全部内容，
 * redactEvents(events, seat) 给别人去掉 card / cards / pos。
 *
 * 知识（state.memo[seat]，给机器人用，规则本身不依赖）：
 *   deck  该座位确切知道位置的牌 id 集合（看未来 / 自己塞回的炸弹猫）；别人塞炸弹猫或洗牌后作废
 *   hands 该座位知道「别人手里有」的牌 id（被蹭走 / 偷走 / 点名要走 / 弃牌堆捡走 / 从自己知道的牌堆顶摸走）
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ZhamaoRules = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BOOM = 'boom', DEFUSE = 'defuse', NOPE = 'nope', ATTACK = 'attack', TATTACK = 'tattack', SKIP = 'skip', BOTTOM = 'bottom',
    FAVOR = 'favor', SHUFFLE = 'shuffle', FUTURE = 'future', ALTER = 'alter', SWAP = 'swap', WILD = 'wild', REVERSE = 'reverse', FLUX = 'flux';
  const CATS = Object.freeze(['orange', 'calico', 'cow', 'tabby', 'siamese']);
  const ACTIONS = Object.freeze([ATTACK, TATTACK, SKIP, REVERSE, BOTTOM, FAVOR, SHUFFLE, FUTURE, ALTER, SWAP, FLUX]);
  const COUNTS = Object.freeze({
    boom: 4, defuse: 6, nope: 5, attack: 4, tattack: 3, skip: 4, favor: 4, shuffle: 4, future: 4, alter: 3, swap: 3, bottom: 4,
    orange: 4, calico: 4, cow: 4, tabby: 4, siamese: 4, wild: 4, reverse: 4, flux: 10,
  });
  const KINDS = Object.freeze(Object.keys(COUNTS));
  /* 多语言（2026-11-19）：界面文案一律写成 T('键', '简体原文', { 占位 })，占位写 {name}。
   * 站点网页不装语言包 → 原样返回简体原文（和以前一字不差）；App 先加载 app/i18n.js（window.PuffcatI18n），
   * 按系统语言换成繁体 / 英文，缺的键回落到这里写的简体原文。键和原文由 puffcat-app 的 build-i18n 从源码里抽，
   * 所以键和原文都要写成字面量（别拼键名）。英文单复数：语言包里写 { one, other }，按 vars.n 挑 */
  const i18n = () => { const g = typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : null; return (g && g.PuffcatI18n) || null; };
  function T(key, zh, vars) {
    const I = i18n();
    let s = I && I.lookup ? I.lookup(key) : null;
    if (s == null) s = zh;
    if (typeof s === 'object') s = vars && +vars.n === 1 ? s.one : s.other;
    return vars ? String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m)) : s;
  }
  const lang = () => { const I = i18n(); return (I && I.lang) || 'zh-Hans'; };
  const NAMES = Object.freeze({
    boom: T('card.boom.name', '炸弹猫'), defuse: T('card.defuse.name', '逗猫棒'), nope: T('card.nope.name', '作废'), attack: T('card.attack.name', '甩锅'),
    tattack: T('card.tattack.name', '自由甩锅'), skip: T('card.skip.name', '跳过'), bottom: T('card.bottom.name', '抽底'), favor: T('card.favor.name', '索要'),
    shuffle: T('card.shuffle.name', '洗牌'), future: T('card.future.name', '窥探'), alter: T('card.alter.name', '改命'), swap: T('card.swap.name', '交换'),
    orange: T('card.orange.name', '橘猫'), calico: T('card.calico.name', '三花'), cow: T('card.cow.name', '奶牛猫'), tabby: T('card.tabby.name', '狸花'),
    siamese: T('card.siamese.name', '暹罗'), wild: T('card.wild.name', '万能猫'), reverse: T('card.reverse.name', '转向'), flux: T('card.flux.name', '百变'),
  });
  /* 第二副牌（2026-11-12 起最多 9 人）：6 人以上开局把它也洗进来——炸弹猫最多 8 只、逗猫棒最多 11 根，功能牌和猫牌也多一倍；
   * 5 人及以下它一开局就整副收进盒子。牌号接在第一副后面（0..67 不变，旧存档 / 联机局照常） */
  const COUNTS2 = Object.freeze({
    boom: 4, defuse: 5, nope: 5, attack: 4, tattack: 3, skip: 4, favor: 4, shuffle: 4, future: 4, alter: 3, swap: 3, bottom: 4,
    orange: 4, calico: 4, cow: 4, tabby: 4, siamese: 4, wild: 4, reverse: 4, flux: 10,
  });
  /* 2026-11-13 加万能猫（每副 4 张）：为了旧存档 / 联机局的牌号不变，它们的牌号接在最后——135..138 属第一副、139..142 属第二副。
   * 所以「是哪一副的牌」不能再拿 id < 68 判断，用 DECK_OF[id]（1 | 2）/ inSecondDeck(id) */
  /* 同一天又加转向（每副 4 张）：接在万能猫后面——143..146 第一副、147..150 第二副（万能猫的牌号不变） */
  /* 2026-11-15 又加「百变」（只在百变模式里用）：接在转向后面——每副 10 张，151..160 第一副、161..170 第二副（开局每人发一张，所以要多） */
  const LATE = [WILD, REVERSE, FLUX];   // 后加的牌种：牌号排在两副老牌之后，按这个顺序一种种往后接
  const KIND_OF = [], DECK_OF = [];
  for (const k of KINDS) if (LATE.indexOf(k) < 0) for (let i = 0; i < COUNTS[k]; i++) { KIND_OF.push(k); DECK_OF.push(1); }
  for (const k of KINDS) if (LATE.indexOf(k) < 0) for (let i = 0; i < (COUNTS2[k] || 0); i++) { KIND_OF.push(k); DECK_OF.push(2); }
  for (const k of LATE) {
    for (let i = 0; i < COUNTS[k]; i++) { KIND_OF.push(k); DECK_OF.push(1); }
    for (let i = 0; i < (COUNTS2[k] || 0); i++) { KIND_OF.push(k); DECK_OF.push(2); }
  }
  Object.freeze(KIND_OF); Object.freeze(DECK_OF);
  const BASE_SIZE = KINDS.reduce((t, k) => t + COUNTS[k], 0);   // 76：第一副的张数（含 3 张交换、4 张抽底、4 张万能猫、4 张转向）
  const DECK_SIZE = KIND_OF.length;                              // 151：两副的牌号总数
  const LEGACY_SIZES = Object.freeze([159, 151, 143, 135, 68, 64]);   // 以前的存档：百变每副 4 张时 / 加百变前 / 加转向前 / 加万能猫前两副 / 一副 / 一副没抽底
  const inSecondDeck = (id) => DECK_OF[id] === 2;
  const MIN_PLAYERS = 2, MAX_PLAYERS = 9, TWO_DECKS_FROM = 6;
  const usesSecondDeck = (n) => n >= TWO_DECKS_FROM;

  const RULE_OPTIONS = Object.freeze({
    stackAttack: [true],   // 2026-11-13 用户：甩锅次数永远累加——不再是可选项，老存档 / 老房间读进来也一律按叠加
    extraDefuse: ['all'],   // 2026-11-13 用户：开关拿掉，固定「剩下的逗猫棒全放回」；老存档 / 老房间读进来也按这个
    swap: [false, true],
    swapDefuse: [false, true],   // 2026-11-13 用户：交换要不要连逗猫棒一起换（以前玩的是整副手牌全换）；默认不换，开房的人 / 单机自己选
    deckSize: ['std', 'quick', 'more'],   // 牌量（2026-11-13 用户：牌太多、炸弹猫太稀）：标准 ≈ 一副 56 张的密度 / 快局更短 / 多 = 以前的整副（两副）
    insertSeen: [true, false],
    mode: ['classic', 'flux', 'team', 'roles'],
    // 组队（2026-11-18 用户）：队形（每队人数相等，不做以少打多）+ 座位排法（同队坐一起 / 随机打乱）。只在 mode = team 时有用
    teamForm: ['2v2', '3v3', '4v4', '2v2v2', '2v2v2v2', '3v3v3'],
    teamSeat: ['together', 'random'],   // roles = 角色猫（2026-11-15）   // team = 2v2 组队（2026-11-15，只能 4 人：0、2 一队，1、3 一队）   // 2026-11-15：经典 / 百变（牌堆里加「百变」牌，打出就从百变规则堆里抽一条换上）   // 塞回炸弹猫看得出大概位置（2026-11-14 用户，默认开）：动画插在真实高度，像线下一样最上 / 最底一眼看得出、中间只能估；不报第几张。选「随机」的照旧看不出
  });
  // 2026-11-25 用户：塞回炸弹猫默认看不出位置（insertSeen 默认关；设置里的开关叫「塞回看不出位置」，默认开）
  // 2026-11-13 起「多的逗猫棒全放回」默认开（每人先发 1 根逗猫棒，剩下的全洗回牌堆）
  const DEFAULT_RULES = Object.freeze({ stackAttack: true, extraDefuse: 'all', swap: false, swapDefuse: false, deckSize: 'std', insertSeen: false, mode: 'classic', teamForm: '2v2', teamSeat: 'together' });
  const TEAM_FORMS = Object.freeze({ '2v2': [2, 2], '3v3': [3, 3], '4v4': [4, 4], '2v2v2': [2, 2, 2], '2v2v2v2': [2, 2, 2, 2], '3v3v3': [3, 3, 3] });
  const teamPlayers = (rules) => { const f = TEAM_FORMS[(rules && rules.teamForm) || '2v2'] || TEAM_FORMS['2v2']; return f.reduce((a, b) => a + b, 0); };
  /* 百变规则（2026-11-15 用户：不预告，打「百变」就抽一条，抽到什么算什么；桌上固定一张「百变规则」牌）。
   * id 进状态 s.flux；desc 是桌上规则牌 / 说明里的一句话 */
  // 2026-11-15 用户：不叠锅 / 暗塞 / 千里眼 / 慷慨太弱、感觉不到 → 换成 九命 / 掀顶 / 烫手 / 双猫急救
  // 2026-11-15 用户定的名字和说法（掀顶→透视（2026-11-19 改天眼、11-26 改回透视）、明塞→火眼、静音→静默、双猫急救→急救）；id 不变（老存档照常）
  const FLUX_RULES = Object.freeze([
    { id: 'nine', name: T('flux.nine.name', '九命'), desc: T('flux.nine.desc', '摸到炸弹猫时若无逗猫棒，大喊「九命」并存活，再把炸弹猫塞回牌堆任意位置。每人最多生效一次') },
    { id: 'peektop', name: T('flux.peektop.name', '透视'), desc: T('flux.peektop.desc', '牌堆第一张牌对所有人可见') },
    { id: 'exact', name: T('flux.exact.name', '火眼'), desc: T('flux.exact.desc', '炸弹猫塞回的位置对所有人可见') },
    { id: 'bottom', name: T('flux.bottom.name', '摸底'), desc: T('flux.bottom.desc', '摸牌改从牌堆底部摸') },
    { id: 'hot', name: T('flux.hot.name', '烫手'), desc: T('flux.hot.desc', '每个人的回合一开始就像被甩了一次锅') },
    { id: 'mute', name: T('flux.mute.name', '静默'), desc: T('flux.mute.desc', '不能打「作废」') },
    { id: 'catsave', name: T('flux.catsave.name', '急救'), desc: T('flux.catsave.desc', '摸到炸弹猫时若无逗猫棒，可打出两张相同的牌代替逗猫棒，再把炸弹猫塞回牌堆任意位置。每人最多生效一次') },
    // 2026-11-26 用户：「百搭」——所有猫都变成万能猫：任意两只猫算一对、任意三只算三张一样、任意五只算五种各一张；换走就变回来
    { id: 'allwild', name: T('flux.allwild.name', '百搭'), desc: T('flux.allwild.desc', '所有猫都变成万能猫') },
  ]);
  /* 2026-11-15 用户：删掉无关痛痒的——逆行（和「转向」牌重复）拿掉；静音（玩家对战里挺有用）、双猫急救（改成任意一对一样的牌都行，功能牌也算）留着。
   * 逆行的代码留着：老存档里正生效的照常结算 */
  const FLUX_IDS = FLUX_RULES.map((r) => r.id);
  /* 角色猫（2026-11-15 用户同意提案：技能全部自动触发、不加按钮）。开局每人随机一只，大家都看得到 */
  // 2026-11-15 用户：技能要简单直接、一句话一个效果，不靠打补丁平衡；哪个方向平衡不了就换方向
  // 2026-11-18 改名（用户定）：角色名不再用品种名——以前「三花 / 奶牛猫 / 狸花」和猫牌同名、「胖橘」和橘猫牌几乎一样，说起来分不清是牌还是人。
  // id 不变（存档 / 机器猫照旧）
  // 2026-11-27 用户：技能说明改成宣传图上那版更短的说法
  const ROLES = Object.freeze([
    { id: 'timid', name: T('role.timid.name', '胆小猫'), desc: T('role.timid.desc', '被甩锅，先看三张'), once: false },
    { id: 'fat', name: T('role.fat.name', '贪吃猫'), desc: T('role.fat.desc', '索要时，对方给两张'), once: false },
    { id: 'shadow', name: T('role.shadow.name', '影子猫'), desc: T('role.shadow.desc', '凑对偷牌，偷不到它'), once: false },
    { id: 'cow', name: T('role.cow.name', '扛锅猫'), desc: T('role.cow.desc', '锅再多，也只摸一张'), once: false },
    { id: 'calico', name: T('role.calico.name', '百搭猫'), desc: T('role.calico.desc', '手里的猫都是万能猫'), once: false },
    { id: 'tabby', name: T('role.tabby.name', '截胡猫'), desc: T('role.tabby.desc', '作废成功，顺走一张'), once: false },
  ]);
  const ROLE_IDS = ROLES.map((r) => r.id);
  const roleOf = (s, seat) => (s.roles ? s.roles[seat] : null);
  const roleReady = (s, seat, id) => roleOf(s, seat) === id && s.roleUsed && !s.roleUsed[seat];
  // 生效规则 = 基本规则 + 百变那条叠上去（机器猫的 view.rules 给的就是这个）
  function rulesOf(s) {
    const r = Object.assign({}, s.rules);
    if (s.flux === 'exact') r.insertSeen = 'exact';
    return r;
  }
  const swapsInPlay = (n) => Math.min(usesSecondDeck(n) ? 6 : 3, n - 1);
  /* 牌量（2026-11-13 用户）：以前 5 人及以下整副 63 张普通牌、6 人起两副 126 张，牌堆是一副 56 张的 2–7 倍，炸弹猫只占 4–8%。
   * 「标准」「快局」按人数定这一局用多少张普通牌（不算炸弹猫 / 逗猫棒 / 交换）：63 × 人数系数 × 档位系数，人数系数 = 人数 / 5，夹在 0.8–1.8；
   * 减的时候分三档：猫牌（含万能猫）砍得最多，转向 / 抽底 / 改命 / 洗牌 / 窥探次之，作废 / 跳过 / 甩锅 / 索要 / 自由甩锅基本保住；
   * 牌堆里多放的逗猫棒也跟着收（「多」照旧全放回）。炸弹猫永远 人数 − 1 */
  const DECK_FACTOR = { std: 0.7, quick: 0.5 };
  const KEEP = { nope: 1, skip: 1, attack: 1, favor: 1, tattack: 1, shuffle: 0.75, future: 0.75, alter: 0.75, bottom: 0.75, reverse: 0.75 };   // 其余（猫 / 万能猫）0.55
  const MIN_KEEP = { nope: 2, skip: 2, attack: 2, favor: 1, tattack: 1, wild: 1 };   // 猫每种至少 2 张（凑得出对子），其余至少 1 张
  function deckQuota(n, size, avail) {
    const f = DECK_FACTOR[size];
    if (!f) return null;
    const target = Math.round(63 * Math.max(0.8, Math.min(1.8, n / 5)) * f);
    const kinds = Object.keys(avail).filter((k) => avail[k] > 0);
    const w = (k) => avail[k] * (KEEP[k] || 0.55);
    const minOf = (k) => Math.min(avail[k], MIN_KEEP[k] || (isCat(k) ? 2 : 1));
    // 按权重分，四舍五入用最大余数法；不少于下限、不多于手上有的
    let sc = target / kinds.reduce((t, k) => t + w(k), 0);
    let q = {};
    for (let it = 0; it < 30; it++) {
      const raw = kinds.map((k) => [k, Math.max(minOf(k), Math.min(avail[k], w(k) * sc))]);
      const base = raw.map(([k, v]) => [k, Math.floor(v), v - Math.floor(v)]);
      let left = target - base.reduce((t, x) => t + x[1], 0);
      base.sort((a, b) => b[2] - a[2]);
      q = {};
      for (const [k, v] of base) { q[k] = v; }
      for (const x of base) { if (left <= 0) break; if (q[x[0]] < avail[x[0]]) { q[x[0]]++; left--; } }
      const sum = Object.values(q).reduce((t, v) => t + v, 0);
      if (Math.abs(sum - target) <= 1) break;
      sc *= target / Math.max(1, sum);
    }
    return q;
  }
  function normalizeRules(r) {
    const out = {};
    for (const k of Object.keys(DEFAULT_RULES)) {
      const v = r && r[k];
      out[k] = RULE_OPTIONS[k].indexOf(v) >= 0 ? v : DEFAULT_RULES[k];
    }
    return out;
  }

  const kindOf = (id) => KIND_OF[id];
  const isCat = (k) => CATS.indexOf(k) >= 0;
  const catLike = (k) => k === WILD || isCat(k);   // 能当猫用：五种猫 + 万能猫
  const cardName = (id) => NAMES[KIND_OF[id]];

  /* ───── 随机数：状态里只存一个整数 rs，可序列化（服务器 / 克隆都方便） ───── */
  function rand(state) {
    state.rs = (state.rs + 0x6D2B79F5) >>> 0;
    let t = state.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffleIn(state, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (rand(state) * (i + 1)) | 0;
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* 手牌排序：逗猫棒、不行、行动牌、猫，同种挨着 */
  const ORDER = [DEFUSE, NOPE, ATTACK, TATTACK, SKIP, REVERSE, BOTTOM, FAVOR, SWAP, SHUFFLE, FUTURE, ALTER, FLUX].concat(CATS, [WILD, BOOM]);
  function sortHand(hand) {
    return hand.slice().sort((a, b) => (ORDER.indexOf(KIND_OF[a]) - ORDER.indexOf(KIND_OF[b])) || (a - b));
  }

  function newMemo(n) {
    const m = [];
    for (let s = 0; s < n; s++) m.push({ deck: [], hands: Array.from({ length: n }, () => []) });
    return m;
  }

  /* ───── 开局 ───── */
  function createGame(n, seed, rules) {
    if (!(n >= MIN_PLAYERS && n <= MAX_PLAYERS)) throw new Error('bad player count');
    rules = normalizeRules(rules);
    if (rules.mode === 'team' && n !== teamPlayers(rules)) rules = Object.assign({}, rules, { mode: 'classic' });   // 组队：人数必须正好是队形的人数
    const state = {
      n, rules, rs: (seed >>> 0) || 1,
      deck: [], discard: [], removed: [], hands: [], alive: [], outOrder: [],
      turn: 0, turnsLeft: 1, phase: 'act', pending: null, give: null, pick: null, defuse: null, alter: null, steal: null,
      winner: -1, seq: 0, memo: newMemo(n), ins: null, peek: null,
      grudge: Array.from({ length: n }, () => new Array(n).fill(0)),   // 公开的「谁打过谁」：grudge[被打的][打人的]，机器猫记仇用（见 noteGrudge）
      flux: null, fluxDeck: [], rescue: null, winnerTeam: -1, roles: null, roleUsed: null, cowCut: -1, hotGiven: -1,   // 百变模式：现在生效的那条百变规则（null = 还没有）、还没抽到的规则（洗好的，从末尾抽）
      dir: 1,   // 出牌方向：1 = 座位号往上走（桌上画成逆时针），-1 = 打过单数张转向后反过来
    };
    const booms = [], defuses = [], rest = [], swaps = [], unused = [], fluxes = [];
    const two = usesSecondDeck(n);   // 5 人及以下只用第一副
    for (let id = 0; id < DECK_SIZE; id++) {
      if (inSecondDeck(id) && !two) { unused.push(id); continue; }
      const k = KIND_OF[id];
      if (k === FLUX) { if (rules.mode === 'flux') fluxes.push(id); else unused.push(id); continue; }   // 百变牌只在百变模式里用，不进牌量配额
      if (k === BOOM) booms.push(id); else if (k === DEFUSE) defuses.push(id); else if (k === SWAP) swaps.push(id); else rest.push(id);
    }
    // 牌量：标准 / 快局按配额每种留前几张，其余收进盒子
    const avail = {};
    for (const id of rest) avail[KIND_OF[id]] = (avail[KIND_OF[id]] || 0) + 1;
    const quota = deckQuota(n, rules.deckSize, avail);
    if (quota) {
      const seen = {};
      const keep = [];
      for (const id of rest) { const k = KIND_OF[id]; seen[k] = (seen[k] || 0) + 1; if (seen[k] <= quota[k]) keep.push(id); else unused.push(id); }
      rest.length = 0; rest.push(...keep);
    }
    const nSwaps = quota ? Math.min(swapsInPlay(n), Math.max(1, Math.round((n - 1) / 2))) : swapsInPlay(n);
    const swapIn = rules.swap ? swaps.slice(0, nSwaps) : [];
    rest.push(...swapIn);
    // 百变（2026-11-15 用户：它只是抽奖、本身不如跳过好用，开局人人白送一张，牌堆里也多放）：
    // 开局每人额外一张（不占那 4 张）；牌堆里标准 / 快局按人数放 2–7 张（4 人 3 张），「多」把剩下的都放
    const handFlux = rules.mode === 'flux' ? fluxes.splice(0, n) : [];
    const nFlux = quota ? Math.max(2, Math.min(7, Math.round(n * 0.8))) : fluxes.length;
    rest.push(...fluxes.slice(0, nFlux));
    unused.push(...fluxes.slice(nFlux));
    if (rules.mode === 'flux') { state.fluxDeck = shuffleIn(state, FLUX_IDS.slice()); state.nineUsed = Array.from({ length: n }, () => false); }
    shuffleIn(state, rest);
    // 角色猫：每人随机一只（人多于 6 时会有重复）；胖橘多发一张
    if (rules.mode === 'roles') {
      const bag = [];
      while (bag.length < n) bag.push(...shuffleIn(state, ROLE_IDS.slice()));
      state.roles = bag.slice(0, n);
      state.roleUsed = Array.from({ length: n }, () => false);
    }
    for (let s = 0; s < n; s++) {
      const extra = 0;
      const bonus = [];
      state.hands.push(sortHand(rest.splice(0, 4 + extra).concat(defuses.shift(), handFlux.length ? [handFlux[s]] : [], bonus)));
      state.alive.push(true);
    }
    shuffleIn(state, booms);
    let extra = rules.extraDefuse === 'all' ? defuses.length : Math.min(2, defuses.length);
    if (quota) extra = Math.min(extra, Math.max(1, Math.round((n - 1) * 0.6)));   // 牌堆变小了，多放的逗猫棒也跟着收
    state.deck = shuffleIn(state, rest.concat(booms.slice(0, n - 1), defuses.slice(0, extra)));
    state.removed = booms.slice(n - 1).concat(defuses.slice(extra), swaps.slice(swapIn.length), unused); // 这局不用的，收进盒子

    state.turn = (rand(state) * n) | 0;
    if (rules.mode === 'team') { state.teams = seatTeams(state, rules); state.noHelp = Array(n).fill(false); }   // 组队「别救我」开关（2026-11-19 用户），每局默认都是可以救
    turnStarts(state, null);
    return state;
  }

  /* 组队排座（2026-11-18）：s.teams[座位] = 队号，0 号座位（单机里就是我）那队永远是 0 队，其余按出牌顺序先出现的编 1、2…
   *   together：同队连着坐，一圈分成几段；我在自己那段里排第几随机（2v2 就是「队友是我下家 / 上家」各一半，和以前一样）
   *   random：整圈随机打乱，可能挨着、可能被拆开、也可能一人隔一人 */
  function seatTeams(state, rules) {
    const form = TEAM_FORMS[rules.teamForm] || TEAM_FORMS['2v2'];
    let seq = [];
    form.forEach((k, t) => { for (let i = 0; i < k; i++) seq.push(t); });
    if (rules.teamSeat === 'random') seq = shuffleIn(state, seq);
    else { const off = (rand(state) * seq.length) | 0; seq = seq.slice(off).concat(seq.slice(0, off)); }
    const map = {}; let next = 0;
    return seq.map((t) => { if (!(t in map)) map[t] = next++; return map[t]; });
  }

  function cloneGame(s) {
    return {
      n: s.n, rules: s.rules, rs: s.rs,
      deck: s.deck.slice(), discard: s.discard.slice(), removed: s.removed.slice(), hands: s.hands.map((h) => h.slice()),
      alive: s.alive.slice(), outOrder: s.outOrder.slice(),
      turn: s.turn, turnsLeft: s.turnsLeft, phase: s.phase,
      pending: s.pending && Object.assign({}, s.pending, { cards: s.pending.cards.slice(), nopes: s.pending.nopes.slice(), passed: s.pending.passed.slice() }),
      give: s.give && Object.assign({}, s.give), pick: s.pick && Object.assign({}, s.pick), defuse: s.defuse && Object.assign({}, s.defuse), save: s.save ? Object.assign({}, s.save) : null,
      alter: s.alter && { by: s.alter.by, cards: s.alter.cards.slice() },
      steal: s.steal && { by: s.steal.by, from: s.steal.from, perm: s.steal.perm.slice() },
      winner: s.winner, seq: s.seq, grudge: s.grudge ? s.grudge.map((r) => r.slice()) : null, ins: s.ins ? Object.assign({}, s.ins) : null, peek: s.peek ? Object.assign({}, s.peek) : null, dir: s.dir || 1,
      flux: s.flux || null, fluxDeck: (s.fluxDeck || []).slice(), nineUsed: s.nineUsed ? s.nineUsed.slice() : null, saveUsed: s.saveUsed ? s.saveUsed.slice() : null,
      rescue: s.rescue ? (rescueOf(s), Object.assign({}, s.rescue, { mates: s.rescue.mates.slice(), wait: s.rescue.wait.slice() })) : null, winnerTeam: s.winnerTeam != null ? s.winnerTeam : -1, teams: s.teams ? s.teams.slice() : null, noHelp: s.noHelp ? s.noHelp.slice() : null,
      roles: s.roles ? s.roles.slice() : null, roleUsed: s.roleUsed ? s.roleUsed.slice() : null, cowCut: s.cowCut != null ? s.cowCut : -1, hotGiven: s.hotGiven != null ? s.hotGiven : -1,
      memo: s.memo.map((m) => ({ deck: m.deck.slice(), hands: m.hands.map((h) => h.slice()) })),
    };
  }

  /* ───── 查询 ───── */
  // 2v2 组队（2026-11-15 用户改：队友和我出牌顺序挨着——我是队友的上家或下家，不再两队交替）：
  // s.teams[座位] = 队号（0 号座位那队永远是 0 队）。开局随机 [0,0,1,1]（队友是我下家）或 [0,1,1,0]（队友是我上家）。
  // 老存档没有 s.teams：照旧对面是队友（0、2 一队，1、3 一队）
  const isTeam = (s) => !!(s.rules && s.rules.mode === 'team' && (s.teams ? s.teams.length === s.n : s.n === 4));
  const teamOf = (s, seat) => (typeof s === 'number' ? s % 2 : s && s.teams ? s.teams[seat] : seat % 2);
  // 队友（2026-11-18 起一队可以 2–4 人）：按出牌顺序从近到远排；mateOf 只给第一个（老代码 / 2v2 用）
  const matesOf = (s, seat) => {
    if (!isTeam(s)) return [];
    const d = s.dir === -1 ? -1 : 1, out = [];
    for (let i = 1; i < s.n; i++) { const k = (((seat + d * i) % s.n) + s.n) % s.n; if (teamOf(s, k) === teamOf(s, seat)) out.push(k); }
    return out;
  };
  const mateOf = (s, seat) => { const m = matesOf(s, seat); return m.length ? m[0] : -1; };
  const teamCount = (s) => (isTeam(s) ? Math.max(...s.alive.map((_, k) => teamOf(s, k))) + 1 : 0);
  const aliveCount = (s) => s.alive.reduce((a, b) => a + (b ? 1 : 0), 0);
  // 按当前方向的下一个还在场的人（老存档没有 dir：按 1）
  function nextAlive(s, seat) {
    const d = s.dir === -1 ? -1 : 1;
    for (let i = 1; i <= s.n; i++) { const t = (((seat + d * i) % s.n) + s.n) % s.n; if (s.alive[t]) return t; }
    return seat;
  }
  const countKind = (hand, k) => hand.reduce((a, id) => a + (KIND_OF[id] === k ? 1 : 0), 0);
  const findKind = (hand, k) => hand.find((id) => KIND_OF[id] === k);
  // 百变「双猫急救」用的一对（2026-11-15 用户：任意一对一样的牌都行，功能牌也算）：先交最不值钱的——
  // 一样的猫 → 真猫 + 万能猫 → 两张万能猫 → 功能牌（洗牌 / 抽底 / 窥探 … 由便宜到金贵）
  const PAIR_ORDER = [SHUFFLE, BOTTOM, FUTURE, REVERSE, ALTER, FAVOR, SKIP, SWAP, FLUX, ATTACK, TATTACK, NOPE];
  function catPairIds(hand) {
    const by = {};
    for (const id of hand) { const k = KIND_OF[id]; (by[k] = by[k] || []).push(id); }
    for (const k of CATS) if ((by[k] || []).length >= 2) return by[k].slice(0, 2);
    for (const k of CATS) if ((by[k] || []).length && (by[WILD] || []).length) return [by[k][0], by[WILD][0]];
    if ((by[WILD] || []).length >= 2) return by[WILD].slice(0, 2);
    for (const k of PAIR_ORDER) if ((by[k] || []).length >= 2) return by[k].slice(0, 2);
    return null;
  }
  // 急救：这两张能不能凑成一对顶逗猫棒（同 catPairIds 认的：一样的猫 / 猫 + 万能猫 / 两张万能猫 / 一样的行动牌）
  function savePairOk(hand, cards) {
    if (!cards || cards.length !== 2 || cards[0] === cards[1] || cards.some((c) => hand.indexOf(c) < 0)) return false;
    const a = KIND_OF[cards[0]], b = KIND_OF[cards[1]], cat = (k) => CATS.indexOf(k) >= 0;
    if (a === b) return cat(a) || a === WILD || PAIR_ORDER.indexOf(a) >= 0;
    return (a === WILD && cat(b)) || (b === WILD && cat(a));
  }
  const kittensInDeck = (s) => s.deck.reduce((a, id) => a + (KIND_OF[id] === BOOM ? 1 : 0), 0);

  /* 一组牌是什么：返回 { type, needsTarget, needsName } 或 null（不能出）
   * type：五种行动牌名 | 'pair' | 'triple' | 'five' */
  function classify(cards) {
    if (!cards || !cards.length) return null;
    if (new Set(cards).size !== cards.length) return null;
    const kinds = cards.map((id) => KIND_OF[id]);
    if (kinds.indexOf(BOOM) >= 0) return null;
    if (cards.length === 1) {
      const k = kinds[0];
      if (ACTIONS.indexOf(k) < 0) return null;
      return { type: k, needsTarget: k === FAVOR || k === TATTACK || k === SWAP, needsName: false };
    }
    // 一样的牌，或者猫凑猫：万能猫能顶任何一种猫（两张万能猫也算一对）
    const real = kinds.filter((k) => k !== WILD);
    const same = kinds.every((k) => k === kinds[0]) || (kinds.every(catLike) && new Set(real).size <= 1);
    if (cards.length === 2 && same) return { type: 'pair', needsTarget: true, needsName: false };
    if (cards.length === 3 && same) return { type: 'triple', needsTarget: true, needsName: true };
    // 五张：五种猫各一张（橘猫 / 三花 / 奶牛猫 / 狸花 / 暹罗），缺哪种都能拿万能猫顶；行动牌、「作废」都不算
    if (cards.length === 5 && kinds.every(catLike) && new Set(real).size === real.length) return { type: 'five', needsTarget: false, needsName: false };
    return null;
  }

  /* 这个座位出这组牌算什么（考虑「所有猫都是万能猫」）——界面判断能不能出也用它
   * 百变「百搭」（2026-11-26 用户）：所有人的猫都是万能猫；角色「百搭猫」（2026-11-26 用户改成和百搭一样）：这一家手里的猫都是万能猫。
   * 都是：任意两只 = 一对、任意三只 = 三张一样、任意五只 = 五种各一张 */
  const allWildFor = (s, seat) => !!s && (s.flux === 'allwild' || roleOf(s, seat) === 'calico');
  function classifyFor(s, seat, cards) {
    const c = classify(cards);
    if (c || !allWildFor(s, seat) || !cards || new Set(cards).size !== cards.length || !cards.every((id) => catLike(KIND_OF[id]))) return c;
    if (cards.length === 2) return { type: 'pair', needsTarget: true, needsName: false };
    if (cards.length === 3) return { type: 'triple', needsTarget: true, needsName: true };
    if (cards.length === 5) return { type: 'five', needsTarget: false, needsName: false };
    return c;
  }
  /* 能被指定的人：还在场、不是自己、手里有牌（指定甩锅不看手牌：在场的人都能甩）。
   * 自由甩锅还能甩给自己（2026-11-26 用户：用来发育——自己多摸，被甩锅时再甩自己照样 +2 叠上去） */
  function validTargets(s, seat, type) {
    const out = [];
    for (let t = 0; t < s.n; t++) if ((t !== seat || type === TATTACK) && s.alive[t] && (type === TATTACK || type === SWAP || s.hands[t].length > 0) && !(type === 'pair' && roleOf(s, t) === 'shadow')) out.push(t);   // 黑猫：两张偷牌不能指他（指了也白指）
    return out;
  }

  /* 出牌前的完整合法性检查；ok 时返回 classify 结果 */
  function checkPlay(s, seat, cards, opts) {
    opts = opts || {};
    if (s.phase !== 'act' || s.turn !== seat) return null;
    const hand = s.hands[seat];
    if (!cards.every((id) => hand.indexOf(id) >= 0)) return null;
    const c = classifyFor(s, seat, cards);
    if (!c) return null;
    if (c.needsTarget && validTargets(s, seat, c.type).indexOf(opts.target) < 0) return null;
    if (c.needsName && (KINDS.indexOf(opts.named) < 0 || opts.named === BOOM)) return null;
    // 五张各不同：弃牌堆空着也能出（出完这五张自己就在弃牌堆里了，可以捡回其中一张）
    return c;
  }

  /* ───── 知识维护 ───── */
  function forgetCard(s, id) { // 牌离开手牌进弃牌堆 / 出局：所有人关于它在谁手里的记忆作废
    for (const m of s.memo) for (const h of m.hands) { const i = h.indexOf(id); if (i >= 0) h.splice(i, 1); }
  }
  function learnHand(s, knower, holder, id) {
    const h = s.memo[knower].hands[holder];
    if (knower !== holder && h.indexOf(id) < 0) h.push(id);
  }
  function moveCard(s, from, to, id, witnesses) { // witnesses: 'all' | 座位数组（知道是哪张的人）
    const i = s.hands[from].indexOf(id);
    s.hands[from].splice(i, 1);
    s.hands[to].push(id);
    s.hands[to] = sortHand(s.hands[to]);
    forgetCard(s, id);
    for (let k = 0; k < s.n; k++) if (witnesses === 'all' || witnesses.indexOf(k) >= 0) learnHand(s, k, to, id);
  }

  /* 角色猫「胆小猫」：第一次轮到他时自动偷看牌堆顶 1 张（ev 为空 = 开局，那时不发事件，只记在他的记忆里） */
  function turnStarts(s, ev) {
    const seat = s.turn;
    if (true) return;   // 2026-11-15 胆小猫改成「被甩锅时偷看 2 张」，开局 / 第一次轮到不再偷看
    s.roleUsed[seat] = true;
    const top = s.deck[0], m = s.memo[seat].deck;
    if (m.indexOf(top) < 0) m.push(top);
    if (ev) ev.push({ t: 'role', seat, role: 'timid', cards: [top], priv: [seat] });
  }

  /* ───── 回合推进 ───── */
  function endOneTurn(s, ev) {
    s.turnsLeft -= 1;
    if (s.turnsLeft <= 0) {
      s.cowCut = -1;   // 奶牛猫这一串甩锅结束了
      s.turn = nextAlive(s, s.turn);
      s.turnsLeft = s.flux === 'hot' ? 2 : 1;   // 百变「烫手」：每人的回合都摸两张
      s.hotGiven = s.flux === 'hot' ? s.turn : -1;
      s.phase = 'act';
      ev.push({ t: 'turn', seat: s.turn, turnsLeft: s.turnsLeft });
      turnStarts(s, ev);
      return;
    }
    s.phase = 'act';
    ev.push({ t: 'turn', seat: s.turn, turnsLeft: s.turnsLeft });
  }

  /* ───── 出牌（进入反应窗） ───── */
  function play(s, seat, cards, opts) {
    opts = opts || {};
    const c = checkPlay(s, seat, cards, opts);
    if (!c) throw new Error('illegal play');
    if (s.peek && s.peek.by === seat && s.peek.act == null && s.peek.top === 0 && [ATTACK, TATTACK, SKIP, REVERSE, BOTTOM].indexOf(c.type) >= 0) s.peek.act = 'dodge';   // 看过顶上、接着就躲（大家都看得到）
    for (const id of cards) { s.hands[seat].splice(s.hands[seat].indexOf(id), 1); s.discard.push(id); forgetCard(s, id); }
    s.seq += 1;
    s.tabbyLater = null;   // 上一张牌没走完就被打断（有人离场之类）：欠着的截胡不再补
    s.pending = {
      by: seat, type: c.type, cards: cards.slice(),
      target: c.needsTarget ? opts.target : -1, named: c.needsName ? opts.named : null,
      nopes: [], passed: [],
    };
    s.phase = 'react';
    return [{ t: 'play', seat, cards: cards.slice(), type: c.type, target: s.pending.target, named: s.pending.named }];
  }

  /* 反应窗：谁还要表态（最后出牌 / 出「不行」的人自己不用） */
  function lastActor(s) { const p = s.pending; return p.nopes.length ? p.nopes[p.nopes.length - 1].seat : p.by; }
  function awaitingReaction(s) {
    if (s.phase !== 'react') return [];
    if (s.flux === 'mute' || s.pending.locked) return [];   // 百变「静音」：谁都不能作废，反应窗直接关；狸花锁死的也一样
    const last = lastActor(s), out = [];
    for (let t = 0; t < s.n; t++) if (s.alive[t] && t !== last && s.pending.passed.indexOf(t) < 0) out.push(t);
    return out;
  }
  function canNope(s, seat) {
    return s.phase === 'react' && s.flux !== 'mute' && !s.pending.locked && s.alive[seat] && seat !== lastActor(s) && countKind(s.hands[seat], NOPE) > 0;
  }
  function nope(s, seat) {
    if (!canNope(s, seat)) throw new Error('illegal nope');
    const id = findKind(s.hands[seat], NOPE);
    s.hands[seat].splice(s.hands[seat].indexOf(id), 1);
    s.discard.push(id);
    forgetCard(s, id);
    s.pending.nopes.push({ seat, card: id });
    s.pending.passed = [];
    s.seq += 1;
    const ev = [{ t: 'nope', seat, card: id, count: s.pending.nopes.length }];
    return ev;
  }
  function pass(s, seat) {
    if (s.phase !== 'react') return [];
    if (s.pending.passed.indexOf(seat) < 0) s.pending.passed.push(seat);
    return [];
  }
  const reactionDone = (s) => s.phase === 'react' && awaitingReaction(s).length === 0;
  const isCancelled = (s) => s.phase === 'react' && s.pending.nopes.length % 2 === 1;

  /* 反应窗关闭：结算（被作废就什么都不发生，牌照样进弃牌堆） */
  /* 记仇（2026-11-27 用户：人会报复——你偷过我 / 找我索要 / 甩锅给我，我回头也打你）：桌上公开看得到谁对谁出了索要 / 偷牌 / 点名 / 甩锅，
   * 记进 grudge[被打的][打人的]；每张牌结算完全桌 ×GRUDGE_FADE 慢慢淡掉；打回去了就消掉一笔 */
  const GRUDGE_FADE = 0.9;
  function noteGrudge(s, p) {
    if (!s.grudge) return;
    for (const r of s.grudge) for (let j = 0; j < r.length; j++) r[j] *= GRUDGE_FADE;
    const by = p.by;
    let victim = -1;
    if (p.type === FAVOR || p.type === 'pair' || p.type === 'triple' || p.type === TATTACK) victim = p.target;
    else if (p.type === ATTACK) victim = nextAlive(s, by);
    if (victim == null || victim < 0 || victim === by) return;
    s.grudge[victim][by] += 1;
    if (s.grudge[by][victim] > 0) s.grudge[by][victim] = Math.max(0, s.grudge[by][victim] - 1);   // 报了仇：这一笔清掉
  }
  function closeReaction(s) {
    if (s.phase !== 'react') throw new Error('no reaction');
    const p = s.pending, ev = [];
    const cancelled = p.nopes.length % 2 === 1;
    s.pending = null;
    s.phase = 'act';
    ev.push({ t: 'resolve', seat: p.by, type: p.type, cancelled, target: p.target, named: p.named });
    // 角色猫「截胡猫」：作废成功（这张作废最后算数了）就顺走被他作废的那个人一张随机的牌。
    // 2026-11-26 用户：原牌照常生效时（截胡猫作废了别人的作废），先让原牌整个走完（点名要到牌、索要给完、偷完、捡完、排完），再顺牌
    const tabby = [];
    if (s.roles) p.nopes.forEach((nx, i) => {
      if (roleOf(s, nx.seat) !== 'tabby') return;
      const won = i % 2 === 0 ? cancelled : !cancelled;   // 第 1、3… 张作废是挡原牌的；第 2、4… 张是挡别人的作废
      const victim = i === 0 ? p.by : p.nopes[i - 1].seat;
      if (won && victim !== nx.seat) tabby.push({ seat: nx.seat, victim });
    });
    if (cancelled) { runTabby(s, tabby, ev); return ev; }
    noteGrudge(s, p);
    const me = p.by;
    // 角色猫「黑猫」：第一次被索要 / 偷 / 点名——溜走了，什么都不发生
    if (p.type === 'pair' && p.target >= 0 && roleOf(s, p.target) === 'shadow') {   // 黑猫：两张偷牌整局都扑空
      runTabby(s, tabby, ev);
      ev.push({ t: 'role', seat: p.target, role: 'shadow', by: me });
      return ev;
    }
    // 抽底会摸牌（可能摸到炸弹猫、出局）：照旧先顺牌
    if (p.type === BOTTOM) runTabby(s, tabby, ev);
    else if (tabby.length) s.tabbyLater = tabby;
    switch (p.type) {
      case SKIP:
        endOneTurn(s, ev);
        break;
      case REVERSE:
        // 转向：出牌方向反过来，然后像「跳过」一样结束一个回合、不摸牌（被甩锅时只顶掉其中一回合；两个人玩就等于跳过）
        s.dir = s.dir === -1 ? 1 : -1;
        ev.push({ t: 'reverse', seat: me, dir: s.dir });
        endOneTurn(s, ev);
        break;
      case BOTTOM:
        // 抽底：这一回合不从顶上摸，改从牌堆最底下摸一张（摸完照常结束这一回合；摸到炸弹猫照样炸）
        if (s.deck.length) ev.push(...takeCard(s, me, s.flux !== 'bottom'));   // 百变「摸底」生效时反过来：抽底变「抽顶」，从最上面摸（2026-11-15 用户）
        break;
      case ATTACK:
      case TATTACK: {
        const left = s.turnsLeft;
        const next = p.type === TATTACK && p.target >= 0 && s.alive[p.target] ? p.target : nextAlive(s, me);   // 自由甩锅可以甩给自己
        s.turn = next;
        // 被甩锅的人再甩：剩下的回合 +2 一起甩走。奶牛猫把 2 减成 1 以后再甩，下家照样是 1 + 2 = 3（2026-11-15 用户：减的那一张跟着传下去）
        const viaCow = left === 1 && s.cowCut === me;
        // 烫手（2026-11-15 晚 用户定「套一层甩锅」）：烫手回合一开始就像被甩了一次锅，所以这时再甩锅照常叠加（下家 2 + 2 = 4）——以前烫手给的两次不算，甩锅等于白出
        const chained = left > 1 || viaCow;
        s.turnsLeft = s.rules.stackAttack && chained ? left + 2 : 2;
        s.cowCut = -1; s.hotGiven = -1;   // 被甩锅的回合数不算烫手给的
        if (roleOf(s, next) === 'timid' && s.deck.length) { const top = s.deck.slice(0, 3), m = s.memo[next].deck; for (const id of top) if (m.indexOf(id) < 0) m.push(id); ev.push({ t: 'role', seat: next, role: 'timid', cards: top, priv: [next] }); }   // 角色猫「胆小猫」：被甩锅先偷看 3 张
        if (roleOf(s, next) === 'cow' && s.turnsLeft > 1) { const was = s.turnsLeft; s.turnsLeft = 1; s.cowCut = next; ev.push({ t: 'role', seat: next, role: 'cow', from: was }); }   // from：本来要摸几张（界面先挂 ×from 再翻成 ×1）   // 角色猫「奶牛猫」：每次被甩锅少摸 1 张
        ev.push({ t: 'turn', seat: next, turnsLeft: s.turnsLeft, attacked: true });
        if (next !== me) turnStarts(s, ev);
        break;
      }
      case SHUFFLE:
        shuffleIn(s, s.deck);
        s.ins = null;
        s.peek = null;
        for (const m of s.memo) m.deck = [];
        ev.push({ t: 'shuffle', seat: me });
        break;
      case FUTURE: {
        const top = s.deck.slice(0, 3);
        const who = [me].concat(matesOf(s, me));   // 组队：全队都看得到
        for (const k of who) { const m = s.memo[k].deck; for (const id of top) if (m.indexOf(id) < 0) m.push(id); }
        ev.push({ t: 'future', seat: me, cards: top, priv: who });
        s.peek = { by: me, kind: 'future', top: 0, act: null };
        break;
      }
      case ALTER: {
        const top = s.deck.slice(0, 3);
        const who = [me].concat(matesOf(s, me));
        for (const k of who) { const m = s.memo[k].deck; for (const id of top) if (m.indexOf(id) < 0) m.push(id); }
        if (top.length >= 2) {
          s.phase = 'alter';
          s.alter = { by: me, cards: top.slice() };
          ev.push({ t: 'alter', seat: me, cards: top, priv: who });
        } else {
          ev.push({ t: 'future', seat: me, cards: top, priv: who }); // 只剩一张：没得排，等于偷看
        }
        break;
      }
      case SWAP: {
        // 整手交换，逗猫棒默认各自留着（规则 swapDefuse 开了就连逗猫棒一起换）；两人都看得到对方换过来的是哪些，别人只知道换了几张、以前记得的全作废
        const a = me, b = p.target;
        if (!s.alive[b]) break;
        const stays = (id) => KIND_OF[id] === DEFUSE && !(s.rules && s.rules.swapDefuse);
        const keepA = s.hands[a].filter(stays), keepB = s.hands[b].filter(stays);
        const moveA = s.hands[a].filter((id) => !stays(id)), moveB = s.hands[b].filter((id) => !stays(id));
        for (const id of moveA.concat(moveB)) forgetCard(s, id);
        s.hands[a] = sortHand(keepA.concat(moveB));
        s.hands[b] = sortHand(keepB.concat(moveA));
        for (const id of moveA) learnHand(s, a, b, id);
        for (const id of moveB) learnHand(s, b, a, id);
        ev.push({ t: 'swap', a, b, toB: moveA.length, toA: moveB.length, cardsA: moveA, cardsB: moveB, priv: [a, b] });
        break;
      }
      case FAVOR:
        if (s.hands[p.target].length) {
          s.phase = 'give';
          s.give = { from: p.target, to: me, left: roleOf(s, me) === 'fat' ? 2 : 1 };
          ev.push({ t: 'askGive', from: p.target, to: me, left: s.give.left });
        }
        break;
      case FLUX: {
        // 百变：从百变规则堆里抽一条换上（抽完了：除了现在这条，其余洗回去）；「逆行」换上 / 换走时各转一次方向
        if (!s.fluxDeck || !s.fluxDeck.length) s.fluxDeck = shuffleIn(s, FLUX_IDS.filter((id) => id !== s.flux));
        const prev = s.flux || null, rule = s.fluxDeck.pop();
        s.flux = rule;
        if ((prev === 'reverse') !== (rule === 'reverse')) s.dir = s.dir === -1 ? 1 : -1;
        // 九命 / 急救：「每人最多一次」按每次转到这条算（2026-11-15 用户）——转到就重置
        if (rule === 'nine') s.nineUsed = Array.from({ length: s.n }, () => false);
        if (rule === 'catsave') s.saveUsed = Array.from({ length: s.n }, () => false);
        ev.push({ t: 'flux', seat: me, rule, prev, dir: s.dir });
        // 烫手立刻生效、双向都算（用户 2026-11-15）：转到烫手，这个回合马上要摸两次；烫手时把它换走，这回合多出来的那一次也没了
        // hot：'on' / 'off' 告诉网页这口锅是百变「烫手」扣上的 / 收走的（动画从规则牌飞出来、飞回去）
        // 边界（2026-11-17 用户排查）：
        //  · 已经被甩锅、头上有好几口锅（turnsLeft > 1）时转到烫手：不再加——烫手 = 「回合一开始像被甩了一次锅」，这一回合开头已经是真被甩的了，不重复算
        //  · 这一回合烫手给的那一次已经摸掉了（hotGiven 还是我）：换走再换回来不再给第二次
        if (rule === 'hot' && prev !== 'hot' && s.turnsLeft === 1 && s.cowCut !== me && s.hotGiven !== me) { s.turnsLeft = 2; s.hotGiven = me; ev.push({ t: 'turn', seat: me, turnsLeft: 2, hot: 'on' }); }
        //  · 烫手的两张已经摸了一张、剩一张（turnsLeft 1、hotGiven 还是我）时把它换走：剩下那张也免了，这回合直接结束（2026-11-26 用户定：离开烫手就收回锅，他已经在履行烫手的义务）。
        //    只免烫手给的：被真甩过锅的回合 hotGiven 已经是 -1，照常摸
        else if (prev === 'hot' && rule !== 'hot' && s.hotGiven === me && s.turnsLeft >= 1) {
          s.hotGiven = -1;
          if (s.turnsLeft > 1) { s.turnsLeft -= 1; ev.push({ t: 'turn', seat: me, turnsLeft: s.turnsLeft, hot: 'off' }); }
          else { ev.push({ t: 'turn', seat: me, turnsLeft: 1, hot: 'off' }); endOneTurn(s, ev); }
        }
        break;
      }
      case 'pair': {
        // 不再随机抽：对方的手牌打乱顺序扣着摆出来，出牌人自己点一张（stealPick）
        const h = s.hands[p.target];
        if (h.length) {
          s.phase = 'steal';
          s.steal = { by: me, from: p.target, perm: shuffleIn(s, h.slice()) };
          ev.push({ t: 'askSteal', by: me, from: p.target, count: h.length });
        }
        break;
      }
      case 'triple': {
        const id = findKind(s.hands[p.target], p.named);
        if (id != null) {
          moveCard(s, p.target, me, id, 'all');
          ev.push({ t: 'take', from: p.target, to: me, card: id, named: p.named });
        } else {
          ev.push({ t: 'miss', from: p.target, to: me, named: p.named });
        }
        break;
      }
      case 'five':
        if (s.discard.some((id) => KIND_OF[id] !== BOOM)) {
          s.phase = 'pick';
          s.pick = { by: me };
          ev.push({ t: 'askPick', seat: me });
        }
        break;
    }
    if (s.phase === 'act') runLater(s, ev);   // 要不要等：索要 / 偷牌 / 捡牌 / 改命还要人挑，挑完再顺
    return ev;
  }
  /* 截胡猫顺牌：被作废的人还在场、手里有牌就随机顺一张；没牌了照样发事件（miss），界面演扑空 */
  function runTabby(s, list, ev) {
    for (const x of list) {
      if (!s.alive[x.victim] || !s.alive[x.seat]) continue;
      if (!s.hands[x.victim].length) { ev.push({ t: 'role', seat: x.seat, role: 'tabby', from: x.victim, miss: true }); continue; }
      const pick = s.hands[x.victim][(rand(s) * s.hands[x.victim].length) | 0];
      moveCard(s, x.victim, x.seat, pick, [x.seat, x.victim]);
      ev.push({ t: 'role', seat: x.seat, role: 'tabby', from: x.victim });
      ev.push({ t: 'steal', from: x.victim, to: x.seat, card: pick, idx: 0, priv: [x.seat, x.victim], role: 'tabby' });
    }
  }
  function runLater(s, ev) { const l = s.tabbyLater; if (!l) return ev; s.tabbyLater = null; runTabby(s, l, ev); return ev; }

  // 贪吃猫（2026-11-27 用户）：一次问询里把两张一起交出去——give(s, seat, [a, b])，只发一个 give 事件（cards 两张、n = 2）；
  // 对方只剩一张就交那一张。旧的一张一张给（传单张 id）照样认：给完第一张再问一次
  function give(s, seat, x) {
    const ids = Array.isArray(x) ? x : [x];
    if (s.phase !== 'give' || s.give.from !== seat || !ids.length) throw new Error('illegal give');
    const h = s.hands[seat], need = Math.min(s.give.left || 1, h.length);
    if (ids.length > need || (ids.length > 1 && ids.length !== need) || new Set(ids).size !== ids.length || ids.some((id) => h.indexOf(id) < 0)) throw new Error('illegal give');
    const to = s.give.to;
    for (const id of ids) moveCard(s, seat, to, id, [seat, to]);
    const e = ids.length > 1 ? { t: 'give', from: seat, to, card: ids[0], cards: ids.slice(), n: ids.length, cnt: ids.length, priv: [seat, to] }   /* cnt：联机时 n 会被事件序号盖掉，几张另记一份 */ : { t: 'give', from: seat, to, card: ids[0], priv: [seat, to] };
    s.give.left -= ids.length;
    if (s.give.left > 0 && s.hands[seat].length) return [e, { t: 'askGive', from: seat, to, left: s.give.left }];
    s.give = null;
    s.phase = 'act';
    return runLater(s, [e]);   // 胖橘被索要不补牌（2026-11-15 平衡：索要本来就由他自己挑）
  }

  function pickDiscard(s, seat, id) {
    if (s.phase !== 'pick' || s.pick.by !== seat) throw new Error('illegal pick');
    const i = s.discard.indexOf(id);
    if (i < 0 || KIND_OF[id] === BOOM) throw new Error('illegal pick');
    s.discard.splice(i, 1);
    s.hands[seat].push(id);
    s.hands[seat] = sortHand(s.hands[seat]);
    for (let k = 0; k < s.n; k++) learnHand(s, k, seat, id);
    s.pick = null;
    s.phase = 'act';
    return runLater(s, [{ t: 'pick', seat, card: id }]);
  }

  /* 两张一样偷牌：点对方扣着的第 idx 张（perm 是开局就打乱好的顺序，idx 公开、是哪张只有两个人知道） */
  function stealPick(s, seat, idx) {
    if (s.phase !== 'steal' || s.steal.by !== seat) throw new Error('illegal steal');
    const perm = s.steal.perm;
    if (!(idx >= 0 && idx < perm.length) || (idx | 0) !== idx) throw new Error('illegal steal index');
    const from = s.steal.from, id = perm[idx];
    moveCard(s, from, seat, id, [seat, from]);
    s.steal = null;
    s.phase = 'act';
    return runLater(s, [{ t: 'steal', from, to: seat, card: id, idx, priv: [seat, from] }]);
  }

  /* 「重排」：按 order（就是 s.alter.cards 换个顺序）放回牌堆顶；别人之前知道的这几张的位置作废 */
  function alterTop(s, seat, order) {
    if (s.phase !== 'alter' || s.alter.by !== seat) throw new Error('illegal alter');
    const cards = s.alter.cards;
    if (!Array.isArray(order) || order.length !== cards.length || order.some((id) => cards.indexOf(id) < 0) || new Set(order).size !== order.length) throw new Error('illegal alter order');
    s.deck.splice(0, order.length, ...order);
    const mates = matesOf(s, seat);
    for (let k = 0; k < s.n; k++) if (k !== seat && mates.indexOf(k) < 0) s.memo[k].deck = s.memo[k].deck.filter((id) => cards.indexOf(id) < 0);
    if (s.ins && s.ins.seen) s.ins.seen = null;   // 改命动过顶上几张：大家看到它塞在最上 / 最底的那点信息不准了
    s.alter = null;
    s.phase = 'act';
    s.peek = { by: seat, kind: 'alter', top: 0, act: null };
    return runLater(s, [{ t: 'altered', seat, cards: order.slice(), priv: [seat].concat(mates) }]);
  }

  /* ───── 摸牌（结束一个回合） ───── */
  function draw(s, seat) {
    if (s.phase !== 'act' || s.turn !== seat) throw new Error('illegal draw');
    return takeCard(s, seat, s.flux === 'bottom');   // 百变「摸底」：结束回合从最底下摸
  }
  // 摸一张（bottom = 从最底下摸，抽底用）：事件带 bottom 标记，动画从牌堆底下抽
  function takeCard(s, seat, bottom) {
    if (s.peek && !bottom) { if (s.peek.by === seat && s.peek.act == null && s.peek.top === 0) s.peek.act = 'draw'; s.peek.top += 1; }
    const id = bottom ? s.deck.pop() : s.deck.shift();
    const B = bottom ? { bottom: true } : null;
    s.seq += 1;
    if (s.ins) { if (bottom) s.ins.bot += 1; else s.ins.top += 1; }
    const ev = [];
    const topSeen = s.flux === 'peektop' && !bottom;   // 百变「掀顶」：顶上那张人人看得见，谁摸走了大家都知道
    for (let k = 0; k < s.n; k++) { // 知道牌堆顶是哪张的人，也就知道它进了谁手里
      const d = s.memo[k].deck, i = d.indexOf(id);
      if (i >= 0) d.splice(i, 1);
      if ((i >= 0 || topSeen) && KIND_OF[id] !== BOOM) learnHand(s, k, seat, id);
    }
    if (KIND_OF[id] !== BOOM) {
      s.hands[seat].push(id);
      s.hands[seat] = sortHand(s.hands[seat]);
      // 掀顶时摸走的是大家都看着的那张：不藏（联机去敏不去掉 card，seen 告诉网页镜像「这张大家都知道进了他手里」）
      ev.push(Object.assign({ t: 'draw', seat, card: id }, topSeen ? { seen: true } : { priv: [seat] }, B));
      endOneTurn(s, ev);
      return ev;
    }
    ev.push(Object.assign({ t: 'boom', seat, card: id }, B));
    s.ins = null;
    const def = findKind(s.hands[seat], DEFUSE);
    if (def != null) {
      s.hands[seat].splice(s.hands[seat].indexOf(def), 1);
      s.discard.push(def);
      forgetCard(s, def);
      s.phase = 'defuse';
      s.defuse = { by: seat, card: id };
      ev.push({ t: 'defuse', seat, card: def, kitten: id });
      return ev;
    }
    // 百变「双猫急救」：没逗猫棒，交出一对一样的猫牌（万能猫能顶）当逗猫棒用，照样塞回去
    // 急救（用户 2026-11-15）：交出一对相同的牌；每人最多一次
    // 2026-11-26 用户：自己挑哪一对（以前自动挑）——先进「急救」阶段（phase 'save'），catSave() 交牌；超时 / 托管 / 机器猫不给牌 = 自动挑最便宜的一对（不会因为超时炸死）。
    // 手里凑不出一对就不进这一步，照常往下（九命 / 组队求救 / 出局）
    const pair = s.flux === 'catsave' && !(s.saveUsed && s.saveUsed[seat]) ? catPairIds(s.hands[seat]) : null;
    if (pair) {
      s.phase = 'save';
      s.save = { by: seat, card: id };
      ev.push({ t: 'save', seat, kitten: id });
      return ev;
    }
    return boomUnsaved(s, seat, id, ev);
  }
  // 摸到炸弹猫、没逗猫棒、急救也没用上（凑不出对 / 用过了 / 自己点了「取消」）：九命 → 组队求救 → 出局
  function boomUnsaved(s, seat, id, ev) {
    // 百变「九命」：每人一局一次，不出局；2026-11-26 用户：喊完九命也和逗猫棒一样自己挑塞回第几张（以前随机放回）——进入塞回阶段（insertKitten）
    // 事件 nine 带 pick：网页 / 联机镜像据此只演「喊九命」、不再自己往牌堆里放（之后的 insert 事件才放）
    if (s.flux === 'nine' && s.nineUsed && !s.nineUsed[seat]) {
      s.nineUsed[seat] = true;
      s.phase = 'defuse';
      s.defuse = { by: seat, card: id };
      ev.push({ t: 'nine', seat, card: id, pick: true });
      return ev;
    }
    // 组队（2026-11-19 用户改）：还有活着的队友就当众喊「救我！」，所有队友同时被问，谁先点「救」用谁的逗猫棒。
    // 当众的只有「他喊救了、哪几个队友在想」——不管队友手里有没有逗猫棒都一样（以前只在有的时候才问，等于说出「他队友有逗猫棒」）。
    // 真正弹窗问的只是手里有逗猫棒的队友（wait，私密）；不救也不公开。都不救 / 没人有 → 由驾驶的一方（单机网页 / 联机服务器）
    // 等够一段固定的「想一想」再 closeRescue，所以没人有和有人不肯看起来一样
    // 「别救我」（2026-11-19 用户）：他事先关了求救——谁都不问（wait 空），照样走一遍求救流程、等够「想一想」再出局。
    // 只有同队知道是他自己不要救（refused 只发给同队，网页演「别救我！」）；对手看到的仍是喊救、队友想了想、没救成
    const mates = matesOf(s, seat).filter((k) => s.alive[k]);
    if (mates.length) {
      const refused = !!(s.noHelp && s.noHelp[seat]);
      s.phase = 'rescue';
      s.rescue = { for: seat, card: id, mates, wait: refused ? [] : mates.filter((k) => findKind(s.hands[k], DEFUSE) != null) };
      if (refused) s.rescue.refused = true;
      ev.push(refused ? { t: 'askRescue', for: seat, mates: mates.slice(), refused: true, priv: teamSeats(s, seat) } : { t: 'askRescue', for: seat, mates: mates.slice() });
      return ev;
    }
    return eliminate(s, seat, id, ev);
  }
  /* 急救：交出一对顶逗猫棒（cards 不给 / 给的不成对 → 自动挑 catPairIds 那一对，最便宜的）。之后和逗猫棒一样进 defuse、自己挑位置塞回（insertKitten） */
  // decline = 玩家点了「取消」（2026-11-26 用户：要给他不救的权利）：不交牌、急救也不算用过，照常炸（组队仍会喊队友救）
  function catSave(s, seat, cards, decline) {
    if (s.phase !== 'save' || !s.save || s.save.by !== seat) throw new Error('illegal save');
    if (decline) {
      const kid = s.save.card;
      s.save = null;
      s.seq += 1;
      return boomUnsaved(s, seat, kid, [{ t: 'noSave', seat }]);
    }
    const hand = s.hands[seat];
    const pair = savePairOk(hand, cards) ? cards.slice() : catPairIds(hand);
    if (!pair) throw new Error('illegal save');
    const id = s.save.card;
    if (!s.saveUsed) s.saveUsed = Array.from({ length: s.n }, () => false);
    s.saveUsed[seat] = true;
    for (const c of pair) { hand.splice(hand.indexOf(c), 1); s.discard.push(c); forgetCard(s, c); }
    s.save = null;
    s.seq += 1;
    s.phase = 'defuse';
    s.defuse = { by: seat, card: id };
    return [{ t: 'defuse', seat, card: pair[0], extra: pair[1], kitten: id, save: 'cats' }];
  }
  // 炸毛出局：手牌连同炸弹猫全进弃牌堆，剩下的回合作废
  function eliminate(s, seat, id, ev) {
    s.alive[seat] = false;
    s.outOrder.push(seat);
    const hand = s.hands[seat];
    s.hands[seat] = [];
    for (const c of hand) { s.discard.push(c); forgetCard(s, c); }
    s.discard.push(id);
    for (const m of s.memo) m.hands[seat] = [];
    ev.push({ t: 'out', seat, cards: hand });
    const teams = isTeam(s) ? new Set(s.alive.map((a, k) => (a ? teamOf(s, k) : -1)).filter((x) => x >= 0)) : null;
    if (teams ? teams.size <= 1 : aliveCount(s) <= 1) {
      s.phase = 'over';
      s.winner = s.alive.indexOf(true);
      if (teams) s.winnerTeam = teamOf(s, s.winner);   // 组队：剩下的那一队赢（只剩一人也算）
      ev.push({ t: 'win', seat: s.winner, team: teams ? s.winnerTeam : undefined });
      return ev;
    }
    s.turn = nextAlive(s, seat);
    s.turnsLeft = s.flux === 'hot' ? 2 : 1;
    s.hotGiven = s.flux === 'hot' ? s.turn : -1;
    s.phase = 'act';
    ev.push({ t: 'turn', seat: s.turn, turnsLeft: s.turnsLeft });
    turnStarts(s, ev);
    return ev;
  }

  /* 组队「别救我」开关：活着的时候随时开 / 关（不占回合、不出事件；联机靠状态里的 noHelp 同步，只给同队看） */
  function setNoHelp(s, seat, on) {
    if (!isTeam(s) || !s.alive[seat]) throw new Error('illegal noHelp');
    if (!s.noHelp) s.noHelp = Array(s.n).fill(false);
    s.noHelp[seat] = !!on;
    return [];
  }
  const teamSeats = (s, seat) => { const out = []; for (let k = 0; k < s.n; k++) if (teamOf(s, k) === teamOf(s, seat)) out.push(k); return out; };
  /* 组队：老存档里的 rescue 是 { by, for, card, queue }（一个个问）——读出来时换成同时问的样子 */
  function rescueOf(s) {
    const r = s.rescue;
    if (r && !r.wait) {
      r.mates = matesOf(s, r.for).filter((k) => s.alive[k]);
      r.wait = r.mates.filter((k) => findKind(s.hands[k], DEFUSE) != null);
      delete r.by; delete r.queue;
    }
    return r;
  }
  /* 还没表态、手里有逗猫棒的队友（按出牌顺序离被炸的人从近到远）。私密：只给驾驶的一方用，别发给别人 */
  function rescueWaiting(s) { const r = s.phase === 'rescue' && rescueOf(s); return r ? r.wait.slice() : []; }
  /* 组队：一个队友表态。yes 且手里有逗猫棒 = 救下（先到先得——救下以后别人再点就是 illegal，逗猫棒不会白掉）；
   * 不救 = 从等着的名单里划掉，不出任何事件（不公开谁不肯救） */
  function rescue(s, seat, yes) {
    const r = s.phase === 'rescue' && rescueOf(s);
    if (!r || r.wait.indexOf(seat) < 0) throw new Error('illegal rescue');
    const def = yes ? findKind(s.hands[seat], DEFUSE) : null;
    if (def == null) { r.wait = r.wait.filter((k) => k !== seat); return []; }
    s.rescue = null;
    s.seq += 1;
    s.hands[seat].splice(s.hands[seat].indexOf(def), 1);
    s.discard.push(def);
    forgetCard(s, def);
    s.phase = 'defuse';
    s.defuse = { by: r.for, card: r.card };
    return [{ t: 'defuse', seat: r.for, card: def, kitten: r.card, from: seat, rescue: true, mates: r.mates.slice() }];
  }
  /* 组队：没人救（都不肯 / 没人有 / 到点了）→ 被炸的人出局 */
  function closeRescue(s) {
    const r = s.phase === 'rescue' && rescueOf(s);
    if (!r) throw new Error('illegal closeRescue');
    s.rescue = null;
    s.seq += 1;
    return eliminate(s, r.for, r.card, [{ t: 'noRescue', for: r.for, mates: r.mates.slice() }]);
  }

  /* pos：0 = 最上面，deck.length = 最底下；rand = 玩家点的「随机」（或倒计时到了随机塞），连他自己都不知道在哪 */
  function insertKitten(s, seat, pos, rand) {
    if (s.phase !== 'defuse' || s.defuse.by !== seat) throw new Error('illegal insert');
    pos = Math.max(0, Math.min(s.deck.length, pos | 0));
    const id = s.defuse.card;
    s.deck.splice(pos, 0, id);
    // 百变「火眼」（2026-11-16 用户：塞回的位置对所有人可见——第二只塞回去时第一只的位置不该跟着丢）：塞在哪大家都看见，
    // 原先记得的牌也就还记得（位置是按牌算的，插一张进来大家都知道它们往下挪了一格）；点「随机」/ 超时随机塞也照样可见
    // 2026-11-25 用户：百变「透视」（顶上那张人人看得见）时塞在最上面，顶上那张一换大家立刻知道——这时也按精确的来（缝开在顶上、人人记住），逻辑统一
    const exactAll = rulesOf(s).insertSeen === 'exact' || (s.flux === 'peektop' && pos === 0);
    // 组队（2026-11-18）：队友之间顶上几张的情报共享（窥探 / 改命都是），塞回去的位置也一样——队友看得见塞在第几张，原先记的也不乱
    const mates = matesOf(s, seat);
    if (!exactAll) for (let k = 0; k < s.n; k++) if (k !== seat && mates.indexOf(k) < 0) s.memo[k].deck = []; // 别人不知道塞在哪，原先记的位置全乱了
    // 点「随机」/ 倒计时到了随机塞：连他自己（和队友）都不知道塞在哪，不记进记忆（2026-11-18 用户：以前照记，它转到牌堆顶时牌堆发红光，等于把炸弹猫露出来了）
    if (!rand) for (const k of [seat].concat(mates)) if (s.memo[k].deck.indexOf(id) < 0) s.memo[k].deck.push(id);
    s.defuse = null;
    // 规则「看得出大概位置」：动画插在牌堆的真实高度，所有人都看得到——但只发一个粗略的高度 vis（0 = 最上、1 = 最底、中间取到 1/8），
    // 不发第几张：懂技术的人抓网络数据，拿到的也只和肉眼看到的一样多
    let vis = null;
    const R0 = rulesOf(s);
    if (!rand && R0.insertSeen !== false) {
      const last = s.deck.length - 1;
      vis = pos <= 0 ? 0 : pos >= last ? 1 : Math.min(7 / 8, Math.max(1 / 8, Math.round((pos / last) * 8) / 8));
    }
    if (vis == null && exactAll && pos === 0) vis = 0;   // 透视 / 火眼塞在最上面：人人看得见，机器猫也当作知道
    // seen：别人「看得出」它在最上 / 最底（中间的看不准，不算知道）；之后从那头摸走一张、洗牌、改命、再塞一只就作废
    // vis 也放进公开历史：动画里人人看得到的那个粗略高度，机器猫也按它估（2026-11-14 重训）
    s.ins = { by: seat, size: s.deck.length, top: 0, bot: 0, vis, seen: vis === 0 ? 'top' : vis === 1 ? 'bottom' : null, card: vis === 0 || vis === 1 ? id : null };
    s.seq += 1;
    s.peek = null;
    const ev = [{ t: 'insert', seat, card: id, pos, size: s.deck.length, vis, priv: [seat].concat(mates) }];
    if (rand) ev[0].rand = true;   // 联机镜像据此不把它记成「我知道的牌」
    // 百变「火眼」：人人知道塞在第几张——等于所有人都记住了这张牌在牌堆里的位置
    if (exactAll) {
      for (let k = 0; k < s.n; k++) if (s.memo[k].deck.indexOf(id) < 0) s.memo[k].deck.push(id);
      ev[0].at = pos;
    }
    endOneTurn(s, ev);
    return ev;
  }

  /* 现在该谁做决定（反应窗返回还没表态的所有人） */
  function whoActs(s) {
    switch (s.phase) {
      case 'act': return [s.turn];
      case 'react': return awaitingReaction(s);
      case 'give': return [s.give.from];
      case 'pick': return [s.pick.by];
      case 'defuse': return [s.defuse.by];
      case 'save': return [s.save.by];
      case 'alter': return [s.alter.by];
      case 'steal': return [s.steal.by];
      case 'rescue': return rescueWaiting(s);
      default: return [];
    }
  }

  /* 给某个座位看的公开信息 + 他自己的私有知识（机器人只能用这个） */
  function view(s, seat) {
    const memo = s.memo[seat];
    const known = [];
    for (const id of memo.deck) { const pos = s.deck.indexOf(id); if (pos >= 0) known.push({ pos, id }); }
    if (s.flux === 'peektop' && s.deck.length && !known.some((x) => x.pos === 0)) known.push({ pos: 0, id: s.deck[0] });   // 百变「掀顶」
    known.sort((a, b) => a.pos - b.pos);
    return {
      me: seat, n: s.n, rules: rulesOf(s), flux: s.flux || null, nineUsed: s.nineUsed ? s.nineUsed.slice() : null,
      roles: s.roles ? s.roles.slice() : null, roleUsed: s.roleUsed ? s.roleUsed.slice() : null,
      mate: mateOf(s, seat), mates: matesOf(s, seat), teams: s.teams ? s.teams.slice() : null, rescue: s.rescue ? Object.assign({ for: s.rescue.for, mates: (rescueOf(s).mates || []).slice() }, s.rescue.refused && teamOf(s, seat) === teamOf(s, s.rescue.for) ? { refused: true } : null) : null,
      noHelp: s.noHelp && s.teams ? s.noHelp.map((v, k) => !!v && teamOf(s, k) === teamOf(s, seat)) : null, winnerTeam: s.winnerTeam != null ? s.winnerTeam : -1,
      hand: s.hands[seat].slice(),
      counts: s.hands.map((h) => h.length),
      alive: s.alive.slice(),
      deckSize: s.deck.length,
      kittens: kittensInDeck(s),
      discard: s.discard.slice(),
      known,
      handKnown: memo.hands.map((h) => h.slice()),
      turn: s.turn, turnsLeft: s.turnsLeft, phase: s.phase, dir: s.dir === -1 ? -1 : 1,
      pending: s.pending && { by: s.pending.by, type: s.pending.type, target: s.pending.target, named: s.pending.named, nopes: s.pending.nopes.length, cards: s.pending.cards.slice() },
      give: s.give, pick: s.pick,
      defuse: s.defuse && (s.defuse.by === seat ? { by: seat, card: s.defuse.card } : { by: s.defuse.by }),
      save: s.save ? { by: s.save.by, card: s.save.card } : null,   // 急救：谁在挑对子、炸弹猫是哪张（摸出来时翻开了，公开）
      alter: s.alter && (s.alter.by === seat ? { by: seat, cards: s.alter.cards.slice() } : { by: s.alter.by }),
      steal: s.steal && { by: s.steal.by, from: s.steal.from, count: s.steal.perm.length },
      peek: s.peek ? Object.assign({}, s.peek) : null, // 公开：最近谁窥探 / 改命过顶上三张、之后从顶上摸走了几张、他自己接着是躲了（dodge）还是摸了（draw）
      ins: s.ins ? Object.assign({}, s.ins) : null, // 公开：最近一次塞回炸弹猫的人、塞完后牌堆张数、之后从顶 / 底各摸走几张
      grudge: s.grudge ? s.grudge.map((r) => r.slice()) : null,   // 公开：谁打过谁（记仇）
      removed: s.removed.slice(), // 收进盒子的牌种是公开的（多余的炸弹猫 / 逗猫棒）
    };
  }

  /* 事件去敏：priv 不含 seat 的，去掉具体是哪张 / 位置 */
  function redactEvents(events, seat) {
    return events.map((e) => {
      if (!e.priv || e.priv.indexOf(seat) >= 0) { const o = Object.assign({}, e); delete o.priv; return o; }
      const o = Object.assign({}, e);
      delete o.priv; delete o.card; delete o.cards; delete o.pos; delete o.cardsA; delete o.cardsB; delete o.refused;
      if (e.t === 'future' || e.t === 'alter' || e.t === 'altered') o.count = e.cards.length;
      return o;
    });
  }

  return {
    T, lang,
    BOOM, DEFUSE, NOPE, ATTACK, TATTACK, SKIP, BOTTOM, FAVOR, SHUFFLE, FUTURE, ALTER, SWAP, WILD, REVERSE, FLUX, FLUX_RULES, rulesOf, catPairIds, savePairOk, catSave, isTeam, mateOf, matesOf, teamOf, teamCount, TEAM_FORMS, teamPlayers, rescue, rescueWaiting, closeRescue, setNoHelp, ROLES, roleOf, classifyFor, CATS, ACTIONS, COUNTS, KINDS, NAMES, KIND_OF, DECK_SIZE,
    MIN_PLAYERS, MAX_PLAYERS, TWO_DECKS_FROM, BASE_SIZE, DECK_OF, LEGACY_SIZES, inSecondDeck, usesSecondDeck, RULE_OPTIONS, DEFAULT_RULES, normalizeRules, swapsInPlay, deckQuota,
    kindOf, isCat, catLike, cardName, sortHand, rand, shuffleIn,
    createGame, cloneGame, aliveCount, nextAlive, countKind, findKind, kittensInDeck,
    classify, validTargets, checkPlay, play, awaitingReaction, canNope, nope, pass, reactionDone, isCancelled, closeReaction,
    give, pickDiscard, alterTop, stealPick, draw, insertKitten, whoActs, view, redactEvents,
  };
});
