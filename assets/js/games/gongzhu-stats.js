/* 拱猪 · 战绩（window.GongzhuStats；Node 下 require 得到纯函数部分，测试在 tests/gongzhu-stats.test.js）
 *
 * 2026-11-22 定：战绩先只存本机（不上传、不接小鱼干、不做排行榜）。单机、联机都记；教程 / 动画演示 / 观战不记。
 *
 * 记录方式：gongzhu.js 在「一局结束」（单机 finishRound、联机 round 事件、联机快照恢复到局终）和「联机叫停」处调 note(snap)。
 *   每局先把「我」这一局的情况记进 live（按局号去重，重复调用无害），这样中途刷新不丢；
 *   snap.over（一盘结束）时把 live 落成 games 里的一条，并把这一盘的 id 记进 done，防止快照重放时再记一次。
 *   中途放弃（重开一盘、离开房间）的盘不落成一条，只把 abandoned 加一：
 *     · 同一槽位（单机 / 联机各一个）来了新一盘的 id，而旧 live 里已经记了至少一局 → 旧的算放弃；
 *     · 打开战绩时 reconcile：单机 live 和存档里那一盘（gz.match.v1 的 seed）对不上，或联机 live 超过 12 小时没动 → 算放弃。
 *
 * ── 数据格式 gz.stats.v1 ──
 * { v: 1,
 *   games: [Game]          // 最早的在前，最多 CAP（500）条；更早的折叠进 fold
 *   fold: Agg | null       // 折叠掉的老盘的汇总（就是汇总器 step() 的中间状态，所以名次 / 连续不当猪 / 徽章都接得上）
 *   abandoned: n           // 中途放弃的盘数
 *   cum: { r, sh, db, fi, ps, fr }  // 从头累计的局数：打了 / 收到羊 / 吃到变压器 / 单局第一（并列也算）/ 单局得分为正 / 有别的真人一起（2026-12-24 起记，给「新手五天乐」用；rx 只留 96 小时，不够）
 *   live: { solo: Live|null, net: Live|null }
 *   done: { id: 落成时间 } // 最近落成过的盘（去重用，只留 24 小时 / 60 条）
 *   team: { games: [TGame], fold: TAgg | null, live: { solo, net } } }   // 组队（2026-12-26 起）：单独一份，没打过组队的人没有这一项。见下面「组队」
 * Live = { id, t0, at, r: { 局号: Round } }
 * Round = { s: 我这局得分, ah: 全红 0/1, gs: 大满贯 0/1, pig: 吃到猪 0/1, sh: 收到羊 0/1, dbl: 吃到变压器 0/1, au: 这局托管过 0/1,
 *           z: 一分不吃（没收红桃、没吃猪）0/1, ex: 我明过牌 0/1, fr: 联机这局桌上有别的真人、我没托管 0/1 }（z / ex 2026-12-11 起才记，给每日挑战用）
 * Game = {
 *   t: 结束时间(ms), m: 's' 单机 | 'n' 联机,
 *   tiers: 单机三家机器人档位 ['easy'|'normal'|'hard'|'master' ×3]，联机 null,
 *   rules: { end, hearts, allHeartsPig, expose, doublerAlone, leader, spadeTwoFirst }（规则全集就 7 个开关，整份存下）,
 *   tot: 四家累计分（[0] 是我）, rank: 我的名次 1..4, pig: 我当猪, stop: 「不设终点」被叫停（不计名次 / 当猪统计）,
 *   n: 这一盘打了几局, seen: 其中有明细的局数（联机中途加入、没看着打的局没有明细）,
 *   ah, gs, eatPig, sheep, dbl: 我全红 / 大满贯 / 吃到猪 / 收到羊 / 吃到变压器的局数, auto: 我托管过的局数,
 *   z, ex: 一分不吃 / 我明过牌的局数（2026-12-11 起） }
 *
 * 名次的并列规则（与盘终结算页一致）：按累计分「同分同名次」——名次 = 1 + 累计分严格高于我的人数，
 * 所以并列第一是两个 1、下一位是 3（1、1、3、4）。当猪 = 累计分最低（并列最低都当猪；联机以服务器给的 losers 为准）。
 * 叫停的盘名次照记（给最近十盘看），但不进名次分布、平均名次、当猪率和「连续不当猪」。
 *
 * ── 组队（2026-12-26 用户：接上任务和战绩）──
 * 两队比总分，没有四家名次，所以打完的盘不进 games / fold / 徽章，另存在 team 里，老玩家经典的战绩一个数都不动。
 * 每局的 cum / rx（每日任务、新手任务用）和经典共用：吃猪、吃羊、打满几局，在哪种玩法里做到都算；cum.fi = 我自己这一局的分是四家最高。
 * TGame = { t, m: 's' | 'n', k: 'easy' | 'normal' | 'hard' | 'master' | 'net', n, seen, tot: 四家累计分（0、2 = 我方）, w: 1 赢 | 0 平 | -1 输,
 *           d: [每局打完时两队累计差几分]（联机补记的没有）, ah, gs, eatPig, sheep, dbl, auto, z, ex, fr（同 Game）}
 * 勋章里和名次无关的四种（盘数 / 片猪不沾 / 全红 / 吃羊）连组队一起数，和名次有关的（头名 / 胜高手 / 不当猪 / 联机第一）只看经典，见 gongzhu-medals.js */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory(isNode ? require('./gongzhu-rules.js') : root.GongzhuRules);
  if (isNode) module.exports = api;
  else root.GongzhuStats = Object.assign(root.GongzhuStats || {}, api, api.browser(root));
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  const VER = 1;
  const KEY = 'gz.stats.v1';
  const CAP = 500;
  /* 联机的账要留得比房间久：房间 24 小时没有动静才散，睡一觉第二天还能从微信里的链接回去接着打（2026-12-26 刁钻测试）。
   * NET_STALE = 正打着的一盘多久没动才算放弃：以前 12 小时，第二天先看一眼主页面再回房间，昨晚打的几局就从这一盘里丢了；
   * DONE_KEEP = 记成过的盘记多久：以前 24 小时，隔天又看到同一个领奖台会再记一盘 */
  const NET_STALE = 48 * 3600e3, DONE_KEEP = 72 * 3600e3;
  const ECON_T0 = 1796681283000;   // 积分场设为默认上线的时刻（main d08094b）
  const TIERS = ['easy', 'normal', 'hard', 'master'];
  const RULE_KEYS = ['end', 'hearts', 'allHeartsPig', 'expose', 'doublerAlone', 'leader', 'spadeTwoFirst'];

  /* 徽章：顺序就是展示顺序。test(g, a) 在汇总器按时间顺序逐盘走的时候判定，第一次满足记下那一盘的时间 */
  const BADGES = [
    { id: 'first', name: '初登场', how: '打完第一盘', test: () => true },
    { id: 'top', name: '头名', how: '一盘拿第一', test: (g) => !g.stop && g.rank === 1 },
    { id: 'ah', name: '全红', how: '一局收齐十三张红桃', test: (g) => g.ah > 0 },
    { id: 'gs', name: '大满贯', how: '一局红桃、猪、羊、变压器全收', test: (g) => g.gs > 0 },
    { id: 'five', name: '五连不当猪', how: '连续五盘不当猪', test: (g, a) => a.streak.best >= 5 },
    { id: 'clean', name: '片猪不沾', how: '一整盘（至少三局）没吃过猪', test: (g) => !g.stop && g.n >= 3 && g.seen === g.n && g.eatPig === 0 },
    { id: 'hard', name: '胜高手', how: '对三位高手拿第一', test: (g) => !g.stop && g.rank === 1 && !!g.tiers && g.tiers.every((t) => t === 'hard' || t === 'master') },
    { id: 'ten', name: '十盘', how: '打完十盘', test: (g, a) => a.games >= 10 },
  ];

  function empty() { return { v: VER, games: [], fold: null, abandoned: 0, live: { solo: null, net: null }, done: {}, ec1: 1 }; }

  function emptyTeam() { return { games: [], fold: null, live: { solo: null, net: null } }; }
  // 这一盘记在哪儿：组队的在 store.team，经典的就在 store
  const boxOf = (store, team) => (team ? store.team || (store.team = emptyTeam()) : store);
  // 联机两局之间房主换了玩法（2026-12-27）：同一盘前面几局记在另一种玩法那边，挪过来接着记（不然同一局会记两遍，那边还算中途放弃）
  function carryLive(store, team, slot, same) {
    const from = team ? store : store.team, x = from && from.live[slot], to = boxOf(store, team);
    if (x && same(x) && !(to.live[slot] && same(to.live[slot]))) {
      if (!team && liveRounds(to.live[slot])) store.abandoned++;
      to.live[slot] = x; from.live[slot] = null;
    }
    return to;
  }

  function normalize(x) {
    if (!x || x.v !== VER || !Array.isArray(x.games)) return empty();
    const s = Object.assign(empty(), x);
    // 存档里坏了一小块（某一盘写成空的、汇总里少一样）：只把坏的那块丢掉，不然战绩页、勋章页整页空白（2026-12-26 刁钻测试第二十五轮）
    const whole = (l) => (l.every((g) => g && (g.stop || Array.isArray(g.tot))) ? l : l.filter((g) => g && (g.stop || Array.isArray(g.tot))));
    const same = (v, b) => b == null || (v != null && typeof v === typeof b && Array.isArray(v) === Array.isArray(b));
    const mend = (f, base) => (!f || typeof f !== 'object' ? null : Object.keys(base).every((k) => same(f[k], base[k])) ? f : Object.assign(base, Object.fromEntries(Object.entries(f).filter(([k, v]) => same(v, base[k])))));
    s.games = whole(x.games); s.fold = mend(x.fold, emptyAgg());
    const lives = (l) => Object.fromEntries(['solo', 'net'].map((k) => [k, l && l[k] && l[k].r && typeof l[k].r === 'object' ? l[k] : null]));
    s.live = lives(x.live);
    s.done = x.done && typeof x.done === 'object' ? x.done : {};
    s.abandoned = x.abandoned | 0;
    if (x.team) s.team = Object.assign(emptyTeam(), x.team, { games: Array.isArray(x.team.games) ? whole(x.team.games) : [], fold: mend(x.team.fold, emptyT()), live: lives(x.team.live) });
    // 一次性补救（2026-12-08）：积分场上线（2026-12-07 22:08 UTC）以后的单机盘，规则终点都是 none、被误记成叫停——改回打完的盘
    if (!x.ec1) {
      s.games = s.games.map((g) => (g && g.m === 's' && g.stop && g.t >= ECON_T0 && g.rules && g.rules.end === 'none' && Array.isArray(g.tot)
        ? Object.assign({}, g, { stop: false, ec: 1, pig: g.tot[0] === Math.min(...g.tot) }) : g));
      s.ec1 = 1;
    }
    return s;
  }

  function roundOf(last) {
    const mine = (last.captured && last.captured[0]) || [];
    const sc = R.scoreCaptured(mine, last.ctx || {});
    return {
      s: (last.scores && last.scores[0]) | 0,
      ah: sc.allHearts ? 1 : 0, gs: sc.grandSlam ? 1 : 0,
      pig: sc.pig ? 1 : 0, sh: sc.sheep ? 1 : 0, dbl: sc.doubler ? 1 : 0, au: 0,
      z: !sc.hearts && !sc.pig ? 1 : 0, ex: last.myEx ? 1 : 0,
    };
  }
  function pickRules(rules) {
    const n = R.normalizeRules(rules), out = {};
    for (const k of RULE_KEYS) out[k] = n[k];
    return out;
  }
  function liveRounds(live) { return live ? Object.keys(live.r).length : 0; }

  /* 一局结束 / 一盘结束都调这个（纯函数式：就地改 store 并返回它）。
   * snap = { mode: 'solo'|'net', id, rules, totals[4], last: { roundNo, captured[4][], scores[4], ctx } | null,
   *          over, losers: 联机服务器给的当猪座位（已转成「我 = 0」）| null, tiers: 单机三家档位 | null, auto: 这一局我托管过,
   *          team: 组队 { tier, scores: 这一盘每局的四家得分 }，经典不带 | null,
   *          catchup: 补记上一局（那时我不在）——只补正记着的这一盘, rec: 联机盘终时 { code, no: 房间战绩里这是第几盘 }（见 missed）| null } */
  function note(store, snap, now) {
    now = now || Date.now();
    if (!snap || !snap.id) return store;
    if (snap.rec) markRec(store, snap.rec.code, snap.rec.no, now);
    if (store.done[snap.id]) return store;   // 这一盘已经落成过（联机快照重放）
    const slot = snap.mode === 'net' ? 'net' : 'solo';
    const team = !!snap.team, box = slot === 'net' ? carryLive(store, team, slot, (l) => l.id === snap.id) : boxOf(store, team);
    let live = box.live[slot];
    if (snap.catchup && !(live && live.id === snap.id)) return store;
    if (live && live.id !== snap.id) {
      if (liveRounds(live) && !team) store.abandoned++;   // 组队不数放弃了几盘
      live = null;
    }
    if (!live) live = box.live[slot] = { id: snap.id, t0: now, at: now, r: {} };
    live.at = now;
    const L = snap.last;
    if (L && L.captured && L.roundNo != null) {
      const k = String(L.roundNo);
      const fresh = !live.r[k];
      if (fresh) live.r[k] = Object.assign(roundOf(L), { fr: snap.mode === 'net' && snap.friends > 0 && !snap.auto ? 1 : 0 });
      if (snap.auto) { live.r[k].au = 1; live.r[k].fr = 0; }
      // 每日任务用的逐局流水（2026-12-13 用户：联机里吃猪 / 羊 / 全红也要算进任务）：以前任务只看打完的盘，
      // 联机那盘没打完就散了（有人走了、房间解散）这些局就永远不算。这里每打完一局就记一笔，留 96 小时
      // （2026-12-22 边界排查：新手限时任务看前 3 天的累计，留 48 小时第 3 天进度会倒退；每日任务照旧自己按当天过滤）
      if (fresh) {
        const x = live.r[k];
        const c = store.cum || (store.cum = (store.rx || []).reduce((a, y) => ({ r: a.r + 1, sh: a.sh + (y.sh ? 1 : 0), db: a.db + (y.dbl ? 1 : 0), fi: 0, ps: 0, fr: a.fr + (y.fr ? 1 : 0) }), { r: 0, sh: 0, db: 0, fi: 0, ps: 0, fr: 0 }));
        c.r++; c.sh += x.sh ? 1 : 0; c.db += x.dbl ? 1 : 0; c.fr += x.fr ? 1 : 0;
        const fi = Array.isArray(L.scores) && L.scores.every((v) => v <= L.scores[0]);
        if (fi) c.fi++;
        if (x.s > 0) c.ps++;
        store.rx = (store.rx || []).filter((y) => now - y.t < 96 * 3600e3);
        // tm = 这一局是组队打的，tw = 我们队这一局比对方多（每日任务「组队打满 3 局」「组队赢 1 局」用）；经典的局不带这两项
        // i = 哪一盘第几局，f / p = 单局第一 / 得分为正：两台设备的合到一起时认得出同一局、补得回 cum（gongzhu-acct-pv.js roundsOn，2026-12-26）
        store.rx.push(Object.assign({ t: now, i: snap.id + ':' + k, m: slot === 'net' ? 'n' : 's', pig: x.pig, sh: x.sh, dbl: x.dbl, ah: x.ah, gs: x.gs, fr: x.fr }, fi ? { f: 1 } : {}, x.s > 0 ? { p: 1 } : {}, team ? { tm: 1, tw: Array.isArray(L.scores) && lead(L.scores) > 0 ? 1 : 0 } : {}));
      }
    }
    if (snap.over) (team ? finishTeam : finish)(store, slot, snap, now);
    return store;
  }

  function finish(store, slot, snap, now) {
    const live = store.live[slot];
    store.live[slot] = null;
    if (!liveRounds(live)) return;   // 一局都没看着打（比如进房时这一盘已经结束）：不记
    const tot = snap.totals.slice(0, 4).map((x) => x | 0);
    const rules = pickRules(snap.rules);
    // 「不设终点」不会自己结束，结束了就是被叫停。积分场（snap.econ）例外：规则里的终点写的是 none，
    // 其实按选好的局数 / ±1000 自己结束，是打完的一盘（2026-12-08 修：以前积分场的盘全被当成叫停，平均名次、头名率、当猪率都不动）
    const stop = rules.end === 'none' && !snap.econ;
    const losers = stop ? [] : Array.isArray(snap.losers) ? snap.losers : R.matchLosers(tot);
    const rs = Object.values(live.r);
    const sum = (k) => rs.reduce((a, r) => a + (r[k] | 0), 0);
    const n = Math.max(snap.last && snap.last.roundNo | 0, ...Object.keys(live.r).map(Number));
    store.games.push({
      t: now, m: slot === 'net' ? 'n' : 's',
      tiers: slot === 'solo' && Array.isArray(snap.tiers) ? snap.tiers.slice(0, 3) : null,
      rules, tot,
      rank: 1 + tot.filter((x) => x > tot[0]).length,
      pig: losers.includes(0), stop,
      n, seen: rs.length, ...(snap.econ ? { ec: 1 } : {}),
      ah: sum('ah'), gs: sum('gs'), eatPig: sum('pig'), sheep: sum('sh'), dbl: sum('dbl'), auto: sum('au'), z: sum('z'), ex: sum('ex'), fr: sum('fr'),
    });
    markDone(store, snap.id, now);
    foldOld(store);
  }
  function markDone(store, id, now) {
    store.done[id] = now;
    const at = (k) => (store.done[k] > now ? 0 : store.done[k]);   // 手机日期跑到前面时记的排最后：不然占满 60 个位子，改回日期后新记的一写就被挤掉，同一盘会再记一次（2026-12-26 刁钻测试第二十五轮）
    const ids = Object.keys(store.done).filter((k) => now - store.done[k] < DONE_KEEP).sort((a, b) => at(b) - at(a)).slice(0, 60);
    store.done = Object.fromEntries(ids.map((id) => [id, store.done[id]]));
  }
  const FLAGS = ['ah', 'gs', 'pig', 'sh', 'dbl', 'au', 'z', 'ex', 'fr'], NAMES = { pig: 'eatPig', sh: 'sheep', au: 'auto' };
  const tally = (rs) => Object.fromEntries(FLAGS.map((k) => [NAMES[k] || k, rs.reduce((a, r) => a + (r[k] | 0), 0)]));
  const lead = (a) => (a[0] | 0) + (a[2] | 0) - (a[1] | 0) - (a[3] | 0);   // 我方比对方多几分
  function finishTeam(store, slot, snap, now) {
    const T = boxOf(store, true), live = T.live[slot];
    T.live[slot] = null;
    if (!liveRounds(live)) return;
    const tot = snap.totals.slice(0, 4).map((x) => x | 0), sc = snap.team.scores, rs = Object.values(live.r);
    const n = Math.max(snap.last && snap.last.roundNo | 0, ...Object.keys(live.r).map(Number));
    let c = 0;
    T.games.push(Object.assign({ t: now, m: slot === 'net' ? 'n' : 's', k: slot === 'net' ? 'net' : TIERS.includes(snap.team.tier) ? snap.team.tier : 'normal', n, seen: rs.length, tot, w: Math.sign(lead(tot)) },
      Array.isArray(sc) && sc.length === n ? { d: sc.map((x) => (c += lead(x))) } : {}, tally(rs)));
    markDone(store, snap.id, now);
    foldTeam(T);
  }
  function foldTeam(T) {
    if (T.games.length > CAP) T.fold = T.games.splice(0, T.games.length - CAP).reduce(stepT, T.fold ? clone(T.fold) : emptyT());
  }
  function foldOld(store) {
    if (store.games.length > CAP) {
      const old = store.games.splice(0, store.games.length - CAP);
      store.fold = old.reduce(step, store.fold ? clone(store.fold) : emptyAgg());
    }
  }

  /* 联机补记（2026-12-22 边界排查）：一盘打完时我不在（锁屏、断线、托管着在主页面），房主又开了新的 / 回了房间——牌桌上看不到那一盘了，
   * 以前就漏记（打了几局的还算成中途放弃）。服务器每份状态都带房间战绩（最近十盘的四家累计分），照它补一条。
   * store.rec[房号] = 这个房间里处理到第几盘：头一次见到这个房间时已有的盘都算处理过（可能是老版本记过的、或者我来之前打的），不会重复。
   * 补的只有名次和累计分；吃了几只猪、几个全红只有我看着打完的那几局有（seen < n）
   * x = { code, me: 我在房间里的 id, record: { n, games }, rules, ended: 现在正停在盘终（最后一盘归 note 记）} */
  function markRec(store, code, no, now) {
    const all = store.rec || (store.rec = {});
    all[code] = { no, t: now };
    const old = Object.keys(all).sort((a, b) => all[b].t - all[a].t).slice(12);
    for (const k of old) delete all[k];
  }
  function missed(store, x, now) {
    now = now || Date.now();
    const b = (store.rec || {})[x.code], upto = x.record.n - (x.ended ? 1 : 0);
    const from = b && b.no <= x.record.n ? b.no : upto;   // 比记着的还小 = 房号被别的新房间用了
    markRec(store, x.code, Math.max(from, upto), now);
    for (const gm of x.record.games) {
      if (gm.no <= from || gm.no > upto) continue;
      const k = gm.seats.findIndex((p) => p.id === x.me && !p.isAi);
      if (k < 0) continue;   // 那一盘我不在座
      const its = (l) => l.id.startsWith('n:' + x.code + ':') && Object.keys(l.r).every((r) => +r <= gm.rounds);
      const team = !!gm.team, box = carryLive(store, team, 'net', its), live = box.live.net;
      const mine = live && its(live) ? live : null;
      const rs = mine ? Object.values(mine.r) : [], sum = (f) => rs.reduce((a, r) => a + (r[f] | 0), 0);
      const tot = [0, 1, 2, 3].map((i) => gm.seats[(k + i) % 4].total | 0);
      if (team) box.games.push(Object.assign({ t: gm.at || now, m: 'n', k: 'net', n: gm.rounds | 0, seen: rs.length, tot, w: Math.sign(lead(tot)) }, tally(rs)));
      else store.games.push({
        t: gm.at || now, m: 'n', tiers: null, rules: pickRules(x.rules), tot,
        rank: 1 + tot.filter((v) => v > tot[0]).length, pig: !!gm.seats[k].pig, stop: gm.endedBy !== 'rule',
        n: gm.rounds | 0, seen: rs.length,
        ah: sum('ah'), gs: sum('gs'), eatPig: sum('pig'), sheep: sum('sh'), dbl: sum('dbl'), auto: sum('au'), z: sum('z'), ex: sum('ex'), fr: sum('fr'),
      });
      if (mine) { box.live.net = null; store.done[mine.id] = now; }
      if (team) foldTeam(box); else foldOld(store);
    }
    return store;
  }

  /* 打开战绩时对一遍账：存档里已经不是这一盘了（重开 / 存档没了）→ 单机 live 算放弃；联机 live 太久没动 → 算放弃 */
  function reconcile(store, soloSeedId, now, teamSeedId) {
    now = now || Date.now();
    const L = store.team && store.team.live;
    if (L && L.solo && L.solo.id !== teamSeedId) L.solo = null;
    if (L && L.net && now - (L.net.at || L.net.t0 || 0) > NET_STALE) L.net = null;
    const s = store.live.solo;
    if (s && s.id !== soloSeedId) { if (liveRounds(s)) store.abandoned++; store.live.solo = null; }
    const n = store.live.net;
    if (n && now - (n.at || n.t0 || 0) > NET_STALE) { if (liveRounds(n)) store.abandoned++; store.live.net = null; }
    return store;
  }

  /* ───── 汇总器（纯函数） ───── */

  function emptyAgg() {
    return {
      games: 0, rounds: 0, seen: 0, stops: 0, ranked: 0, dist: [0, 0, 0, 0], rankSum: 0, pigs: 0,
      streak: { cur: 0, best: 0 }, tiers: {},
      ah: 0, gs: 0, eatPig: 0, sheep: 0, dbl: 0, auto: 0, badges: {},
    };
  }
  function clone(a) { return JSON.parse(JSON.stringify(a)); }
  function tierKey(g) {
    if (g.m === 'n') return 'net';
    const t = g.tiers || [];
    return t.length && t.every((x) => x === t[0]) && TIERS.includes(t[0]) ? t[0] : 'mix';
  }
  /* 最高的一盘和连着第一（组队 = 最多赢和连赢）：全部 a / 单机 s / 联机 n 各一份。以前只从留着明细的 500 盘里数，
   * 打到第 501 盘「最好成绩」反而变低（2026-12-26 刁钻测试第十二轮）。v = null 不算最高 */
  function mark(a, g, v, win) {
    const T = a.top || (a.top = {});
    for (const k of ['a', g.m === 'n' ? 'n' : 's']) {
      const b = T[k] || (T[k] = { hi: null, cur: 0, win: 0 });
      if (v != null && (!b.hi || v > b.hi.n)) b.hi = { n: v, t: g.t };
      b.cur = win ? b.cur + 1 : 0; b.win = Math.max(b.win, b.cur);
    }
  }
  function step(a, g) {
    a.games++; a.rounds += g.n | 0; a.seen += g.seen | 0;
    for (const k of ['ah', 'gs', 'eatPig', 'sheep', 'dbl', 'auto']) a[k] += g[k] | 0;
    if (!g.stop && g.n >= 3 && g.seen === g.n && g.eatPig === 0) a.clean = (a.clean | 0) + 1;   // 片猪不沾的盘数（勋章系列用；老 fold 没这项按 0 起）
    if (g.z != null && g.seen) { a.z = (a.z | 0) + g.z; a.zs = (a.zs | 0) + g.seen; }   // 「一分不吃」2026-12-11 起才记：zs = 记了它的局数
    if (g.stop) a.stops++;
    else {
      mark(a, g, g.tot[0], g.rank === 1);
      a.ranked++; a.dist[g.rank - 1]++; a.rankSum += g.rank;
      if (g.pig) { a.pigs++; a.streak.cur = 0; } else { a.streak.cur++; a.streak.best = Math.max(a.streak.best, a.streak.cur); }
      const k = tierKey(g), T = a.tiers[k] || (a.tiers[k] = { n: 0, rankSum: 0, pigs: 0, dist: [0, 0, 0, 0] });
      T.n++; T.rankSum += g.rank; T.pigs += g.pig ? 1 : 0; T.dist[g.rank - 1]++;
    }
    for (const b of BADGES) if (!a.badges[b.id] && b.test(g, a)) a.badges[b.id] = g.t;
    return a;
  }
  /* 组队的汇总器：赢 / 平 / 输、连赢、翻盘（中途落后过、最后赢了）、最多赢几分，按档位分 */
  function emptyT() {
    return { games: 0, rounds: 0, seen: 0, w: [0, 0, 0], lead: 0, run: { cur: 0, best: 0 }, back: 0, hi: null, clean: 0, tiers: {}, ah: 0, gs: 0, eatPig: 0, sheep: 0, dbl: 0, auto: 0, z: 0 };
  }
  function stepT(a, g) {
    const x = lead(g.tot), i = 1 - g.w;   // w = [赢, 平, 输]
    a.games++; a.rounds += g.n | 0; a.seen += g.seen | 0; a.w[i]++; a.lead += x;
    for (const k of ['ah', 'gs', 'eatPig', 'sheep', 'dbl', 'auto', 'z']) a[k] += g[k] | 0;
    if (g.n >= 3 && g.seen === g.n && g.eatPig === 0) a.clean++;
    mark(a, g, g.w > 0 ? x : null, g.w > 0);
    if (g.w > 0) {
      a.run.cur++; a.run.best = Math.max(a.run.best, a.run.cur);
      if (g.d && g.d.some((v) => v < 0)) a.back++;
      if (!a.hi || x > a.hi.n) a.hi = { n: x, t: g.t };
    } else a.run.cur = 0;
    (a.tiers[g.k] || (a.tiers[g.k] = [0, 0, 0]))[i]++;
    return a;
  }
  // 打过组队没有（打满一局就算，不用整盘打完；新手任务用）。x = 存档原样，没读到也行
  const teamPlayed = (x) => { const T = x && x.team; return !!(T && (T.fold || (T.games || []).length || Object.values(T.live || {}).some(liveRounds))); };
  const sumT = (store) => (store.team ? store.team.games.reduce(stepT, store.team.fold ? clone(store.team.fold) : emptyT()) : null);
  const ratio = (x, n) => (n ? x / n : null);

  function summarize(store) {
    store = normalize(store);
    const a = store.games.reduce(step, store.fold ? clone(store.fold) : emptyAgg());
    const order = ['easy', 'normal', 'hard', 'master', 'mix', 'net'];
    return {
      games: a.games, rounds: a.rounds, ranked: a.ranked, stops: a.stops, abandoned: store.abandoned,
      dist: a.dist.slice(),
      avgRank: ratio(a.rankSum, a.ranked),
      pigs: a.pigs, pigRate: ratio(a.pigs, a.ranked),
      avgRounds: ratio(a.rounds, a.games),
      streakBest: a.streak.best, streakCur: a.streak.cur,
      tiers: order.filter((k) => a.tiers[k]).map((k) => {
        const T = a.tiers[k];
        return { key: k, n: T.n, avgRank: T.rankSum / T.n, pigRate: T.pigs / T.n, dist: T.dist.slice() };
      }),
      recent: store.games.slice(-10),
      recent60: store.games.slice(-60),   // 每日任务数「今天」的盘用（一天打超过十盘时 recent 不够）
      counts: { ah: a.ah, gs: a.gs, eatPig: a.eatPig, sheep: a.sheep, dbl: a.dbl, auto: a.auto, seen: a.seen, clean: a.clean | 0 },
      badges: BADGES.map((b) => ({ id: b.id, name: b.name, how: b.how, got: a.badges[b.id] || 0 })),
      live: !!(store.live.solo || store.live.net),
      team: sumT(store),   // 组队（没打过 = null）
      rx: (store.rx || []).slice(),   // 近 96 小时每一局（每日任务用，不管那盘打没打完）
      liveR: [store.live.solo, store.live.net].filter(Boolean).map((l) => ({ t: l.at || l.t0, n: liveRounds(l), fr: Object.values(l.r).filter((r) => r.fr).length })),   // 还没打完的盘里已经打完几局（每日任务数局用）
    };
  }

  /* ───── 演示数据（?demo=1）：固定种子，40 盘，各档位都有，夹一盘联机叫停 ───── */
  function demoStore(count, seed, now) {
    count = count || 40; now = now || Date.UTC(2026, 10, 22, 12);
    let x = (seed || 387) >>> 0;   // 387：挑了一个最近十盘名次有起有落的种子
    const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
    const s = empty();
    const pickTier = (i) => (i < 12 ? 'easy' : i < 28 ? 'normal' : 'hard');
    for (let i = 0; i < count; i++) {
      const net = i % 9 === 7, stop = i === 30;
      const tier = pickTier(i), mixed = i % 11 === 5;
      const skill = net ? 0.45 : tier === 'easy' ? 0.62 : tier === 'normal' ? 0.48 : 0.36;
      const u = rnd();
      let rank = u < skill * 0.55 ? 1 : u < skill ? 2 : u < 0.45 + skill * 0.5 ? 3 : 4;
      if (rank === 1 && tier === 'hard' && !net && !mixed) rank = 2;   // 演示里留几枚没拿到的徽章（胜高手 / 大满贯）
      const n = 5 + Math.floor(rnd() * 9);
      const meTot = rank === 1 ? 120 + Math.round(rnd() * 300) : rank === 2 ? -150 + Math.round(rnd() * 200) : rank === 3 ? -500 + Math.round(rnd() * 250) : -1000 - Math.round(rnd() * 160);
      const others = [480 - Math.round(rnd() * 200), -300 + Math.round(rnd() * 200), -1050 + Math.round(rnd() * 40)];
      const tot = [meTot].concat(others).map((v) => Math.round(v / 5) * 5);
      tot[0] = meTot;   // 名次以 rank 为准（演示不追求四家分一致）
      const eatPig = rank === 4 ? 2 + Math.floor(rnd() * 3) : Math.floor(rnd() * (rank === 1 ? 1.4 : 3));
      s.games.push({
        t: now - (count - i) * 86400e3 * 0.7 - Math.round(rnd() * 3600e3 * 5),
        m: net ? 'n' : 's', tiers: net ? null : mixed ? ['hard', 'normal', 'easy'] : [tier, tier, tier],
        rules: pickRules(stop ? { end: 'none' } : i % 13 === 3 ? { end: 'rounds10' } : {}),
        tot, rank, pig: !stop && rank === 4, stop,
        n, seen: n, ah: i === 9 || i === 33 ? 1 : 0, gs: 0,
        eatPig, sheep: Math.floor(rnd() * 3), dbl: Math.floor(rnd() * 2), auto: i % 6 === 0 ? 1 : 0,
      });
    }
    s.abandoned = 3;
    return s;
  }

  /* ───── 浏览器部分：localStorage 读写、给 gongzhu.js 的 note、open() ───── */
  /* 「新手五天乐」上线（2026-12-24）以后才有的新号：看猪币账本第一笔是哪天的；还没有账本就看有没有打过牌。老玩家一律 false。
   * 用在 gongzhu-new-pv.js（右上角出不出「新手」）和 gongzhu.js（没改过设置的新号默认打入门机器人） */
  const NEW_AT = Date.UTC(2026, 11, 24, 22, 36);
  function newborn(me, st) {
    if (st && (st.fold || (Array.isArray(st.games) && st.games.some((g) => g && g.t < NEW_AT)))) return false;
    const t0 = me && Array.isArray(me.led) && me.led[0] && me.led[0].t;
    return t0 ? t0 >= NEW_AT : !(me && typeof me.coins === 'number');
  }
  function browser(root) {
    if (typeof root.document === 'undefined' && typeof root.localStorage === 'undefined') return {};   // 先看 document：浏览器关掉网站数据时，碰一下 localStorage 就报错，整个战绩就装不上了
    const qs = new URLSearchParams(root.location ? root.location.search : '');
    const PV = qs.get('gzstats') === 'a' ? 'a' : null;   // 直接打开战绩页（&demo=1 用演示数据）；乙丙两版 2026-12-15 已删
    const DEMO = !!PV && qs.get('demo') === '1';
    // 组队的战绩和勋章（2026-12-25 用户说上线，默认开）：?gzts=0 关，这次打开网页一直有效。记录本身和任务不受这个开关管
    const TV = (() => { const q = qs.get('gzts'); try { if (q) root.sessionStorage.setItem('gzts.pv', q); return (q || root.sessionStorage.getItem('gzts.pv')) !== '0'; } catch (_) { return q !== '0'; } })();
    const read = () => { try { return normalize(JSON.parse(root.localStorage.getItem(KEY) || 'null')); } catch (_) { return empty(); } };
    const write = (s) => { try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* 无痕模式：不记也能玩 */ } };
    function soloId(key) {
      try { const sv = JSON.parse(root.localStorage.getItem(key || 'gz.match.v1') || 'null'); return sv && sv.match && sv.match.seed != null ? 's:' + sv.match.seed : null; } catch (_) { return null; }
    }
    const B = {
      KEY,
      newborn() { const J = (k) => { try { return JSON.parse(root.localStorage.getItem(k) || 'null'); } catch (_) { return null; } }; return newborn(J('gz.mepv.v1'), J(KEY)); },
      variant: PV,
      picked: true,   // 2026-11-23 用户挑定甲（档案卡）
      note(snap) { const s = read(); note(s, snap); write(s); },
      missed(x) { const s = read(); missed(s, x); write(s); },
      /* 只有真对出了变化才写回去（2026-12-26 刁钻测试）：主页面、战绩、勋章、任务一直在读，以前每读一次都原样写一遍；
       * 同时开着两个窗口时，那边刚打完记上的一盘会被这边手里的旧数盖掉，猪币到账了战绩却少一盘 */
      load() {
        const s = read(); reconcile(s, soloId(), 0, soloId('gz.tmatch.v1') || soloId('gzteam.match.pv'));
        let old = null; try { old = root.localStorage.getItem(KEY); } catch (_) { /* */ }
        if (JSON.stringify(s) !== old) write(s);
        return s;
      },
      data() { return DEMO ? demoStore() : B.load(); },
      teamView: TV,
      summary() { const x = summarize(B.data()); if (!TV) x.team = null; return x; },
      open(opts) {
        const UI = root.GongzhuStatsUI;
        if (!UI) return;
        const v = (opts && opts.variant) || B.variant || 'a';
        const store = opts && opts.empty ? empty() : B.data();
        UI.open(v, summarize(store), store, B);
      },
      close() { if (root.GongzhuStatsUI) root.GongzhuStatsUI.close(); },
    };
    if (PV && root.document) {
      const go = () => setTimeout(() => B.open({ empty: qs.get('empty') === '1' }), 300);
      if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', go); else go();
    }
    return B;
  }

  return { VER, CAP, BADGES, NEW_AT, newborn, teamPlayed, empty, normalize, note, missed, reconcile, summarize, step, emptyAgg, stepT, emptyT, lead, tierKey, demoStore, browser };
});
