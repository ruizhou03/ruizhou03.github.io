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
 *   done: { id: 落成时间 } // 最近落成过的盘（去重用，只留 24 小时 / 60 条） }
 * Live = { id, t0, at, r: { 局号: Round } }
 * Round = { s: 我这局得分, ah: 全红 0/1, gs: 大满贯 0/1, pig: 吃到猪 0/1, sh: 收到羊 0/1, dbl: 吃到变压器 0/1, au: 这局托管过 0/1,
 *           z: 一分不吃（没收红桃、没吃猪）0/1, ex: 我明过牌 0/1, fr: 联机这局桌上有别的真人、我没托管 0/1 }（z / ex 2026-12-11 起才记，给每日挑战用）
 * Game = {
 *   t: 结束时间(ms), m: 's' 单机 | 'n' 联机,
 *   tiers: 单机三家机器人档位 ['easy'|'normal'|'hard' ×3]，联机 null,
 *   rules: { end, hearts, allHeartsPig, expose, doublerAlone, leader, spadeTwoFirst }（规则全集就 7 个开关，整份存下）,
 *   tot: 四家累计分（[0] 是我）, rank: 我的名次 1..4, pig: 我当猪, stop: 「不设终点」被叫停（不计名次 / 当猪统计）,
 *   n: 这一盘打了几局, seen: 其中有明细的局数（联机中途加入、没看着打的局没有明细）,
 *   ah, gs, eatPig, sheep, dbl: 我全红 / 大满贯 / 吃到猪 / 收到羊 / 吃到变压器的局数, auto: 我托管过的局数,
 *   z, ex: 一分不吃 / 我明过牌的局数（2026-12-11 起）,
 *   rv: 每局的牌谱，战绩页拿它复盘（只有最近 20 盘有，格式见 packRounds；预览 ?gzrevh=b|c，不带就不存） }
 *
 * 名次的并列规则（与盘终结算页一致）：按累计分「同分同名次」——名次 = 1 + 累计分严格高于我的人数，
 * 所以并列第一是两个 1、下一位是 3（1、1、3、4）。当猪 = 累计分最低（并列最低都当猪；联机以服务器给的 losers 为准）。
 * 叫停的盘名次照记（给最近十盘看），但不进名次分布、平均名次、当猪率和「连续不当猪」。 */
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
  const NET_STALE = 12 * 3600e3;
  const ECON_T0 = 1796681283000;   // 积分场设为默认上线的时刻（main d08094b）
  const TIERS = ['easy', 'normal', 'hard'];
  const RULE_KEYS = ['end', 'hearts', 'allHeartsPig', 'expose', 'doublerAlone', 'leader', 'spadeTwoFirst'];

  /* 徽章：顺序就是展示顺序。test(g, a) 在汇总器按时间顺序逐盘走的时候判定，第一次满足记下那一盘的时间 */
  const BADGES = [
    { id: 'first', name: '初登场', how: '打完第一盘', test: () => true },
    { id: 'top', name: '头名', how: '一盘拿第一', test: (g) => !g.stop && g.rank === 1 },
    { id: 'ah', name: '全红', how: '一局收齐十三张红桃', test: (g) => g.ah > 0 },
    { id: 'gs', name: '大满贯', how: '一局红桃、猪、羊、变压器全收', test: (g) => g.gs > 0 },
    { id: 'five', name: '五连不当猪', how: '连续五盘不当猪', test: (g, a) => a.streak.best >= 5 },
    { id: 'clean', name: '片猪不沾', how: '一整盘（至少三局）没吃过猪', test: (g) => !g.stop && g.n >= 3 && g.seen === g.n && g.eatPig === 0 },
    { id: 'hard', name: '胜高手', how: '对三位高手拿第一', test: (g) => !g.stop && g.rank === 1 && !!g.tiers && g.tiers.every((t) => t === 'hard') },
    { id: 'ten', name: '十盘', how: '打完十盘', test: (g, a) => a.games >= 10 },
  ];

  function empty() { return { v: VER, games: [], fold: null, abandoned: 0, live: { solo: null, net: null }, done: {}, ec1: 1 }; }

  function normalize(x) {
    if (!x || x.v !== VER || !Array.isArray(x.games)) return empty();
    const s = Object.assign(empty(), x);
    s.live = Object.assign({ solo: null, net: null }, x.live || {});
    s.done = x.done && typeof x.done === 'object' ? x.done : {};
    s.abandoned = x.abandoned | 0;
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
   *          rounds: 盘终时这一盘每局的牌谱（见 packRounds）| null, who: 三家的 [名字, 头像],
   *          catchup: 补记上一局（那时我不在）——只补正记着的这一盘, rec: 联机盘终时 { code, no: 房间战绩里这是第几盘 }（见 missed）| null } */
  function note(store, snap, now) {
    now = now || Date.now();
    if (!snap || !snap.id) return store;
    if (snap.rec) markRec(store, snap.rec.code, snap.rec.no, now);
    if (store.done[snap.id]) return store;   // 这一盘已经落成过（联机快照重放）
    const slot = snap.mode === 'net' ? 'net' : 'solo';
    let live = store.live[slot];
    if (snap.catchup && !(live && live.id === snap.id)) return store;
    if (live && live.id !== snap.id) {
      if (liveRounds(live)) store.abandoned++;
      live = null;
    }
    if (!live) live = store.live[slot] = { id: snap.id, t0: now, at: now, r: {} };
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
        if (Array.isArray(L.scores) && L.scores.every((v) => v <= L.scores[0])) c.fi++;
        if (x.s > 0) c.ps++;
        store.rx = (store.rx || []).filter((y) => now - y.t < 96 * 3600e3);
        store.rx.push({ t: now, m: slot === 'net' ? 'n' : 's', pig: x.pig, sh: x.sh, dbl: x.dbl, ah: x.ah, gs: x.gs, fr: x.fr });
      }
    }
    if (snap.over) finish(store, slot, snap, now);
    return store;
  }

  /* ───── 牌谱：过去的对局也能复盘（2026-12-25 用户要看预览） ─────
   * 一局压成一小串字：先手座位 + 必须先出的牌（没有写 -）+ 52 张牌按出牌顺序一张一个字母 / 谁明了什么 / 哪几轮是托管替我出的。
   * 每张牌是谁出的不用记：先手定了，后面每一轮谁赢谁先出，照规则推得回来。一局约 60 个字，20 盘一共十几 KB。
   * rv = { w: [三家的 [名字, 头像], …], r: [[第几局, 我这局得分, 牌谱（没有写 0）, 第几组名字, 规则（和这一盘的不一样才写）], …] } */
  const RV_GAMES = 20, RV_ROUNDS = 300;
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  function packRound(rv) {
    const s = rv.leader + (rv.mustLead >= 0 ? CH[rv.mustLead] : '-') + rv.plays.map((p) => CH[p[1]]).join('') + '/' + rv.exposed.map((e) => e[1] + CH[e[0]]).join('') + '/' + rv.auto.map((i) => i.toString(16)).join('');
    const x = unpackRound(s), J = JSON.stringify;
    return J([x.plays, x.exposed, x.auto]) === J([rv.plays, rv.exposed, rv.auto]) ? s : 0;   // 还原不出一模一样的就不存
  }
  function unpackRound(s) {
    const [a, ex, au] = s.split('/'), plays = [];
    let lead = +a[0];
    for (let i = 0; i < 52; i += 4) {
      const t = [0, 1, 2, 3].map((k) => ({ seat: (lead + k) % 4, card: CH.indexOf(a[2 + i + k]) }));
      t.forEach((p) => plays.push([p.seat, p.card]));
      lead = R.trickWinner(t);
    }
    return { plays, exposed: (ex.match(/../g) || []).map((e) => [CH.indexOf(e[1]), +e[0]]), leader: +a[0], mustLead: a[1] === '-' ? -1 : CH.indexOf(a[1]), auto: [...au].map((c) => parseInt(c, 16)) };
  }
  // rounds = [{ no, s: 我这局得分, rv: gongzhu.js revOf 给的记录 | null }]，who = 三家现在的 [名字, 头像]（老记录里没写当时是谁时用）
  function packRounds(rounds, rules, who) {
    const w = [], J = JSON.stringify;
    const r = rounds.map((x) => {
      const p = x.rv ? packRound(x.rv) : 0;
      if (!p) return [x.no, x.s, 0];
      const me = J(x.rv.who || who), ru = pickRules(x.rv.rules);
      let k = w.findIndex((y) => J(y) === me);
      if (k < 0) k = w.push(x.rv.who || who) - 1;
      return [x.no, x.s, p, k].concat(J(ru) === J(rules) ? [] : [ru]);
    });
    return r.some((x) => x[2]) ? { w, r } : null;
  }
  // 战绩页用：这一盘每局 { no, s, rv: 能复盘的才有（和 revOf 给的同一个样子）, who }；没存牌谱的盘回 []
  function replays(g) {
    if (!g.rv || !Array.isArray(g.rv.r)) return [];
    return g.rv.r.map(([no, s, p, k, ru]) => ({ no, s, rv: p ? Object.assign(unpackRound(p), { rules: ru || g.rules }) : null, who: g.rv.w[k] }));
  }
  // 只留最近 20 盘的（不设终点的盘可能很长，局数也封个顶）
  function trimRv(store) {
    let n = 0, m = 0;
    for (let i = store.games.length - 1; i >= 0; i--) {
      const g = store.games[i];
      if (!g.rv) continue;
      m += g.rv.r.length;
      if (++n > RV_GAMES || (n > 1 && m > RV_ROUNDS)) delete g.rv;
    }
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
    if (snap.rounds) keepRv(store, store.games[store.games.length - 1], snap.rounds, snap.who);
    store.done[snap.id] = now;
    const ids = Object.keys(store.done).filter((id) => now - store.done[id] < 24 * 3600e3).sort((a, b) => store.done[b] - store.done[a]).slice(0, 60);
    store.done = Object.fromEntries(ids.map((id) => [id, store.done[id]]));
    foldOld(store);
  }
  function keepRv(store, g, rounds, who) {
    let rv = null;
    try { rv = packRounds(rounds, g.rules, who); } catch (_) { /* 牌谱存不下来不影响战绩 */ }
    if (rv) { g.rv = rv; trimRv(store); }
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
      const live = store.live.net;
      const mine = live && live.id.startsWith('n:' + x.code + ':') && Object.keys(live.r).every((r) => +r <= gm.rounds) ? live : null;
      const rs = mine ? Object.values(mine.r) : [], sum = (f) => rs.reduce((a, r) => a + (r[f] | 0), 0);
      const tot = [0, 1, 2, 3].map((i) => gm.seats[(k + i) % 4].total | 0);
      store.games.push({
        t: gm.at || now, m: 'n', tiers: null, rules: pickRules(x.rules), tot,
        rank: 1 + tot.filter((v) => v > tot[0]).length, pig: !!gm.seats[k].pig, stop: gm.endedBy !== 'rule',
        n: gm.rounds | 0, seen: rs.length,
        ah: sum('ah'), gs: sum('gs'), eatPig: sum('pig'), sheep: sum('sh'), dbl: sum('dbl'), auto: sum('au'), z: sum('z'), ex: sum('ex'), fr: sum('fr'),
      });
      if (mine) { store.live.net = null; store.done[mine.id] = now; }
      foldOld(store);
    }
    return store;
  }

  /* 打开战绩时对一遍账：存档里已经不是这一盘了（重开 / 存档没了）→ 单机 live 算放弃；联机 live 太久没动 → 算放弃 */
  function reconcile(store, soloSeedId, now) {
    now = now || Date.now();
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
  function step(a, g) {
    a.games++; a.rounds += g.n | 0; a.seen += g.seen | 0;
    for (const k of ['ah', 'gs', 'eatPig', 'sheep', 'dbl', 'auto']) a[k] += g[k] | 0;
    if (!g.stop && g.n >= 3 && g.seen === g.n && g.eatPig === 0) a.clean = (a.clean | 0) + 1;   // 片猪不沾的盘数（勋章系列用；老 fold 没这项按 0 起）
    if (g.stop) a.stops++;
    else {
      a.ranked++; a.dist[g.rank - 1]++; a.rankSum += g.rank;
      if (g.pig) { a.pigs++; a.streak.cur = 0; } else { a.streak.cur++; a.streak.best = Math.max(a.streak.best, a.streak.cur); }
      const k = tierKey(g), T = a.tiers[k] || (a.tiers[k] = { n: 0, rankSum: 0, pigs: 0, dist: [0, 0, 0, 0] });
      T.n++; T.rankSum += g.rank; T.pigs += g.pig ? 1 : 0; T.dist[g.rank - 1]++;
    }
    for (const b of BADGES) if (!a.badges[b.id] && b.test(g, a)) a.badges[b.id] = g.t;
    return a;
  }
  const ratio = (x, n) => (n ? x / n : null);

  function summarize(store) {
    store = normalize(store);
    const a = store.games.reduce(step, store.fold ? clone(store.fold) : emptyAgg());
    const order = ['easy', 'normal', 'hard', 'mix', 'net'];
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
    if (typeof root.localStorage === 'undefined' && typeof root.document === 'undefined') return {};
    const qs = new URLSearchParams(root.location ? root.location.search : '');
    const PV = qs.get('gzstats') === 'a' ? 'a' : null;   // 直接打开战绩页（&demo=1 用演示数据）；乙丙两版 2026-12-15 已删
    const DEMO = !!PV && qs.get('demo') === '1';
    const HIST = /^[bc]$/.test(qs.get('gzrevh') || '');   // 过去的对局也能复盘（预览）
    // 开这个功能之前刚打完的那一盘：单机存档里还留着整盘的出牌，补上
    function backfill(s) {
      try {
        const m = (JSON.parse(root.localStorage.getItem('gz.match.v1') || 'null') || {}).match, t = m && m.over && s.done['s:' + m.seed];
        const g = t && s.games.find((x) => x.t === t && x.m === 's');
        if (g && !g.rv && Array.isArray(m.bots)) keepRv(s, g, m.history.map((h) => ({ no: h.roundNo, s: h.scores[0], rv: h.rv && h.rv.auto.length < 13 ? h.rv : null })), m.bots.map((x) => [x.nick, 'svg:' + x.avatar]));
      } catch (_) { /* 补不上就算了 */ }
    }
    const read = () => { try { return normalize(JSON.parse(root.localStorage.getItem(KEY) || 'null')); } catch (_) { return empty(); } };
    const write = (s) => { try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* 无痕模式：不记也能玩 */ } };
    function soloId() {
      try { const sv = JSON.parse(root.localStorage.getItem('gz.match.v1') || 'null'); return sv && sv.match && sv.match.seed != null ? 's:' + sv.match.seed : null; } catch (_) { return null; }
    }
    const B = {
      KEY,
      newborn() { const J = (k) => { try { return JSON.parse(root.localStorage.getItem(k) || 'null'); } catch (_) { return null; } }; return newborn(J('gz.mepv.v1'), J(KEY)); },
      variant: PV,
      picked: true,   // 2026-11-23 用户挑定甲（档案卡）
      note(snap) { const s = read(); note(s, snap); write(s); },
      missed(x) { const s = read(); missed(s, x); write(s); },
      load() { const s = read(); reconcile(s, soloId()); if (HIST) backfill(s); write(s); return s; },
      data() { return DEMO ? demoStore() : B.load(); },
      summary() { return summarize(B.data()); },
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

  return { VER, CAP, BADGES, NEW_AT, newborn, empty, normalize, note, missed, reconcile, summarize, step, emptyAgg, tierKey, demoStore, browser, packRounds, replays };
});
