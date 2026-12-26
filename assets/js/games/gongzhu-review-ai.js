/* 拱猪 · 打完复盘的算法（后台线程，2026-12-24；页面在 gongzhu-review.js，只有点了「复盘」才加载）
 * 从头重放这一局，挨个看我（0 号座）出的每张牌：只按我当时看得到的牌判断（自己的手牌、打过的、明出来的），不拿事后才知道的牌挑刺。
 *   1. v2 网络（线上高手筛牌用的同一份）给每张能出的牌估个数，我出的和最好的差得不多就过；
 *   2. 差得多的再细算：按当时的局面猜别家手牌几百副，两张牌各打到底，比平均得分。差 12 分以上、而且不是碰巧，才算「可惜」。
 *   2026-12-24 用另一套算法（四家都按网络出牌）复核 52 局里挑出的 77 手：约八成换了确实更好，平均差的分是这里算的八成左右，所以报出去的数乘 REAL。
 *   3. 换一套打法（四家都按「普通」档的网络）再打一遍，也说更好才报（2026-12-26 刁钻测试）：第 2 步的模拟会低估收全红，会打的人出 ♥A 眼看要收齐，反倒被说可惜。
 *   183 局里原来报 156 处、84% 真更好，加这一道剩 99 处、98% 真更好；报出去的数平均 65 分，裁判打出来 65–69 分。
 * 用的是完整记牌 + 从出牌反推手牌的那套（gongzhu-ai.js hardFull 的参数），不是给人当对手的削弱版高手。
 * 不和出牌用的后台线程共用：正算着点了「下一局」，机器人不用排队等它。
 * 组队（m.team，2026-12-25 用户：组队也保留复盘）：比的是「我们队比他们队多几分」，四家照会配合队友的打法打到底；不用 v2 网络筛（它估的是我自己赚多少，会先把帮队友的那张筛掉），
 *   改成每张都先粗比 TRY 副、留最好的三张再细算；明牌那一步先不看。
 *   只这样算不够准（请组队高手四家真打当裁判，47 局 69 处里只有 58% 真更好），所以再用普通档的网络打一遍，两套都说更好才报：
 *   新的 101 局里报 46 处，裁判说真更好的约九成，平均差的分是这里算的 0.68，所以乘 REAL_T。脚本在项目文件 gongzhu-team/rev/。
 * 收 { plays: [[座, 牌] × 52], exposed, leader, mustLead, rules, auto: [第几墩是托管替我出的], exMe: 明不明是不是我自己点的, ex: 要不要看明牌 }
 * 发（ex 时先来一条 { at: -1, hit: null | { t: -1, own, had, best, gain, eat } }）{ at: 看到第几墩, hit: null | { t, card, best, gain, why } } × 13，最后 { done: true } */
(function (root) {
  'use strict';
  const WORKER = typeof importScripts === 'function';
  if (WORKER) {
    importScripts('/assets/js/games/gongzhu-rules.js' + root.location.search, '/assets/js/games/gongzhu-ai.js' + root.location.search);
    try { importScripts('/assets/js/games/gongzhu-v2net.js' + root.location.search); } catch (_) { /* 没下来：不筛，每张都细算 */ }
  }
  const R = WORKER ? root.GongzhuRules : require('./gongzhu-rules.js'), AI = WORKER ? root.GongzhuAI : require('./gongzhu-ai.js');
  const G = AI.GEN2, ME = 0;
  const NEAR = 0.06, WIDE = 120, DEEP = 360, MIN = 12, SURE = 3, REAL = 0.8;   // 网络估值差（×100 分）/ 初比几副 / 细比几副 / 至少差几分 / 至少几倍误差 / 报给玩家时打几折
  const TRY = 40, PEEK = 24, AGAIN = 100, SURE2 = 3, REAL_T = 0.65;   // 粗比几副（组队） / 换套打法先看几副 / 一共几副 / 至少几倍误差（组队，经典 1 倍就够） / 打几折（组队）
  let team = false;

  // 同一副猜出来的牌、同一串随机数，几张候选各打到底
  function compare(r, cards, n, rng, pol) {
    const roll = pol || (team ? AI.teamRoll : G.rollout), ours = team ? [ME, 2] : [ME], out = cards.map(() => ({ own: 0, ut: 0, pig: 0, sheep: 0, dbl: 0, red: 0, all: 0 })), last = cards.length - 1;
    let sum = 0, sq = 0;
    for (let k = 0; k < n; k++) {
      const d0 = AI.inferredDeal(r, ME, rng, G.infer, 8), seed = (rng() * 2 ** 31) | 0, own = [];
      cards.forEach((c, i) => {
        const d = R.cloneRound(d0), o = out[i];
        R.playCard(d, ME, c);
        const s = AI.rollout(d, roll, R.makeRng(seed)), v = team ? s[0] + s[2] - s[1] - s[3] : s[ME];
        own.push(v);
        o.own += v / n; o.ut += (team ? v : s[0] - G.alpha * (s[1] + s[2] + s[3]) / 3) / n;
        ours.forEach((p) => { const x = R.scoreCaptured(d.captured[p], R.scoreCtx(d)); o.pig += x.pig / n; o.sheep += x.sheep / n; o.dbl += x.doubler / n; o.all += x.allHearts / n; o.red += x.allHearts ? 0 : x.heartScore / n; });
      });
      const g = own[last] - own[0]; sum += g; sq += g * g;
    }
    const m = sum / n;
    return { out, gain: m, se: Math.sqrt(Math.max(0, sq / n - m * m) / n) };
  }
  /* 差在哪：猪、羊、全红、红桃、变压器里，哪一样让分数差得最多；占不到四成就不说（说了反而看不懂）。给两张牌各自的数：吃到的机会（0–1），红桃是平均几分 */
  function why(r, a, b, gain) {
    const ex = R.exposedCards(r), v = (c) => (ex.includes(c) ? 200 : 100), base = Math.abs(a.own + b.own) / 2;
    const L = [['pig', -v(R.PIG)], ['sheep', v(R.SHEEP)], ['all', 290 * (ex.includes(R.HEART_ACE) ? 2 : 1)], ['red', 1], ['dbl', (a.own + b.own < 0 ? -1 : 1) * base / 2]].map(([k, w]) => [k, (b[k] - a[k]) * w * (team && k !== 'dbl' ? 2 : 1)]);   // 组队：猪从我们这边到了他们那边，两队的差动两倍
    L.sort((x, y) => y[1] - x[1]);
    const [k, w] = b.all - a.all > 0.25 ? L.find((x) => x[0] === 'all') : L[0];   // 眼看着能全红：别的都是顺带的
    return w >= gain * 0.4 ? { k, a: a[k], b: b[k] } : null;
  }
  function judge(r, card, rng) {
    const legal = R.legalFor(r, ME);
    if (legal.length < 2) return null;
    const net = !team && AI.v2Net();
    let cand = legal.filter((c) => c !== card);
    if (team && cand.length > 3) {
      const u = compare(r, cand, TRY, rng).out;
      cand = cand.map((c, i) => [c, u[i].ut]).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    }
    if (net) {
      const q = AI.v2Q(net, r, ME, legal), mine = q[legal.indexOf(card)];
      cand = cand.filter((c) => q[legal.indexOf(c)] - mine >= NEAR).sort((a, b) => q[legal.indexOf(b)] - q[legal.indexOf(a)]).slice(0, 3);
    }
    if (!cand.length) return null;
    let best = cand[0];
    if (cand.length > 1) { const w = compare(r, cand, WIDE, rng).out; best = cand[w.reduce((m, x, i) => (x.ut > w[m].ut ? i : m), 0)]; }
    const d = compare(r, [card, best], DEEP, rng), [a, b] = d.out;
    const min = team ? MIN * 2 : MIN;   // 两队的差动起来是一个人的分的两倍
    if (d.gain < min || d.gain < SURE * d.se || b.ut - a.ut < min) return null;
    // 再换一套打法（四家都按「普通」档的网络，组队还会配合）打一遍，两边都说更好才算
    const P = AI.policyForTier(team ? 'teamNormal' : 'normal');
    if (compare(r, [card, best], PEEK, rng, P).gain < 0) return null;   // 方向都不对：不用再算
    const e = compare(r, [card, best], AGAIN, rng, P);
    if (team ? e.gain < min || e.gain < SURE2 * e.se : e.gain < e.se) return null;
    return { card, best, gain: team ? (d.gain + e.gain) / 2 * REAL_T : d.gain * REAL, why: why(r, a, b, d.gain) };
  }
  /* 明牌（2026-12-25 用户：复盘也看看当时明得对不对）：四家同时决定，所以只看我自己的 13 张（第一局连谁先出都不知道）。
   *   手里能明的牌，每种明法（最多 16 种）都放进同一批猜出来的牌里：别家按高手的明法明，出到轮到我，看 v2 网络估我这一局能比别家多几分，取平均。
   *   2026-12-25 拿 146 手和「四家按网络打到底 160 遍」对过：相关 0.9、斜率约 1，快几百倍。便宜的模拟（compare 用的那套）在这里不准（相关 0.4），别换回去。
   *   估值对各张牌有一点固定的偏差，EX_FIX 补上（正 = 其实比估的更该明）。没参与定偏差的 56 手里，差 45 分以上的 98% 换了确实更好；四家换成普通档来打也有七成多，平均差的分小一半，所以也乘 REAL。
   *   差 EX_MIN 分以上才说；几种都差不多好，就挑和我当时只差最少几张的那种。eat = 差的那张牌最后进我自己手里的概率。 */
  /*   劝别明猪的要差 EX_PIG 分以上才说（2026-12-26 刁钻测试）：最强网络四家对打时明猪很亏，普通机器人却没那么会往我这儿赶，差得少的那些换了反而更差——
   *   拿普通机器人四家真打核对，75 处劝别明猪只有 48 处真更好，差 100 分以上的 37 处里有 34 处（另 147 处别的建议 132 处真更好） */
  const EX_DEALS = 32, EX_LOOK = 8, EX_MIN = 45, EX_PIG = 100, EX_FIX = { [R.HEART_ACE]: 20, [R.PIG]: 20, [R.SHEEP]: -28, [R.DOUBLER]: -15 }, EAT_N = 48;
  function greedy(net, d) {
    const l = R.legalFor(d, d.turn);
    if (l.length < 2) return l[0];
    const q = AI.v2Q(net, d, d.turn, l);
    return l[q.reduce((b, v, i) => (v > q[b] ? i : b), 0)];
  }
  function dealFor(m, hand, rng) {
    const rest = [];
    for (let c = 0; c < 52; c++) if (!hand.includes(c)) rest.push(c);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const hands = [hand.slice(), rest.slice(0, 13), rest.slice(13, 26), rest.slice(26)];
    return R.createRound(hands, m.mustLead >= 0 ? hands.findIndex((h) => h.includes(m.mustLead)) : m.leader, m.mustLead, m.rules);
  }
  function judgeExpose(m, hand, rng) {
    const net = AI.v2Net(), own = R.EXPOSABLE.filter((c) => hand.includes(c));
    if (!net || !own.length || !m.exMe || !m.rules.expose) return null;
    const had = own.filter((c) => m.exposed.some((e) => e[0] === c)), other = AI.makeV2Exposer(net, 1);
    const subs = [];
    for (let k = 0; k < 1 << own.length; k++) subs.push(own.filter((_, i) => k & (1 << i)));
    const mine = subs.findIndex((x) => x.join() === had.join()), sum = subs.map(() => 0), sq = subs.map(() => 0);
    const at = (d0, ex, sub) => { const d = R.cloneRound(d0); d.exposed = ex.concat(sub.map((c) => [c, ME])); return d; };
    const deal = () => { const d = dealFor(m, hand, rng); return [d, [].concat(...[1, 2, 3].map((s) => other(d, s, rng).map((c) => [c, s])))]; };
    const seen = [];
    let n = 0;
    while (n < EX_DEALS) {
      seen.push(deal());
      const [d0, ex] = seen[n], v = subs.map((sub) => { const d = at(d0, ex, sub); while (d.turn !== ME) R.playCard(d, d.turn, greedy(net, d)); return Math.max(...AI.v2Q(net, d, ME, R.legalFor(d, ME))) * 100 + sub.reduce((a, c) => a + EX_FIX[c], 0); });
      v.forEach((x, i) => { const g = x - v[mine]; sum[i] += g; sq[i] += g * g; });
      if (++n === EX_LOOK && Math.max(...sum) / n < EX_MIN / 2) return null;   // 差得远：不用再算
    }
    const g = sum.map((x) => x / n), top = Math.max(...g), far = (x) => own.filter((c) => x.includes(c) !== had.includes(c)).length;
    if (top < EX_MIN) return null;
    const i = g.map((x, k) => k).filter((k) => g[k] >= EX_MIN && g[k] >= top * 0.75).sort((a, b) => far(subs[a]) - far(subs[b]) || g[b] - g[a])[0];
    if (g[i] < SURE * Math.sqrt(Math.max(0, sq[i] / n - g[i] * g[i]) / n)) return null;
    if (had.includes(R.PIG) && !subs[i].includes(R.PIG) && g[i] < EX_PIG) return null;
    // 说明用：差的那张（好几张就挑最说明问题的）最后进我自己手里的概率；变压器要看吃到时是赚是亏（s = ±1）。说服不了人的（比如劝别明猪、可自己吃到的概率才三成）就不说
    const diff = [R.PIG, R.SHEEP, R.HEART_ACE, R.DOUBLER].filter((x) => subs[i].includes(x) !== had.includes(x)), cnt = diff.map(() => 0);
    for (let k = 0; k < EAT_N; k++) {
      const [d0, ex] = seen[k] || deal(), d = at(d0, ex, had), all = diff.includes(R.DOUBLER);
      while (!R.isRoundOver(d) && (all || !diff.every((c) => d.captured.some((x) => x.includes(c))))) R.playCard(d, d.turn, greedy(net, d));
      diff.forEach((c, j) => { cnt[j] += d.captured[ME].includes(c) && (c !== R.DOUBLER || (R.roundScores(d)[ME] > 0) === subs[i].includes(c)); });
    }
    const eat = diff.map((c, j) => ({ c, p: cnt[j] / EAT_N, s: c === R.DOUBLER ? (subs[i].includes(c) ? 1 : -1) : 0 }))
      .find((x) => { const up = subs[i].includes(x.c), hi = x.p >= 0.4, lo = x.p <= 0.2; return x.c === R.DOUBLER ? x.p >= 0.25 : (x.c === R.SHEEP) === up ? hi : lo; }) || null;
    return { own, had, best: subs[i], gain: g[i] * REAL, eat };
  }
  function review(m, post) {
    team = !!m.team;
    if (WORKER && !root.GONGZHU_DMC) try { importScripts('/assets/js/games/gongzhu-dmc.js' + root.location.search); } catch (_) { /* 没下来：退回按牌面估分的那套 */ }
    const hands = [[], [], [], []];
    m.plays.forEach(([s, c]) => hands[s].push(c));
    const r = R.createRound(hands, m.leader, m.mustLead, m.rules), rng = R.makeRng(20261224);
    r.exposed = (m.exposed || []).map((e) => e.slice());
    if (m.ex && !team) { const h = judgeExpose(m, hands[ME], R.makeRng(20261225)); post({ at: -1, hit: h && Object.assign({ t: -1 }, h) }); }
    m.plays.forEach(([s, c]) => {
      if (s === ME) { const t = r.trickNo, h = (m.auto || []).includes(t) ? null : judge(r, c, rng); post({ at: t, hit: h && Object.assign({ t }, h) }); }
      R.playCard(r, s, c);
    });
    post({ done: true });
  }
  if (WORKER) root.onmessage = (e) => { try { review(e.data, (x) => root.postMessage(x)); } catch (_) { root.postMessage({ done: true, bad: true }); } };
  else module.exports = { review, judge, compare, judgeExpose };
})(typeof self !== 'undefined' ? self : globalThis);
