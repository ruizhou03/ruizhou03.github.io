/* 拱猪 · 打完复盘的算法（后台线程，2026-12-24；页面在 gongzhu-review.js，只有点了「复盘」才加载）
 * 从头重放这一局，挨个看我（0 号座）出的每张牌：只按我当时看得到的牌判断（自己的手牌、打过的、明出来的），不拿事后才知道的牌挑刺。
 *   1. v2 网络（线上高手筛牌用的同一份）给每张能出的牌估个数，我出的和最好的差得不多就过；
 *   2. 差得多的再细算：按当时的局面猜别家手牌几百副，两张牌各打到底，比平均得分。差 12 分以上、而且不是碰巧，才算「可惜」。
 *   2026-12-24 用另一套算法（四家都按网络出牌）复核 52 局里挑出的 77 手：约八成换了确实更好，平均差的分是这里算的八成左右，所以报出去的数乘 REAL。
 * 用的是完整记牌 + 从出牌反推手牌的那套（gongzhu-ai.js hardFull 的参数），不是给人当对手的削弱版高手。
 * 不和出牌用的后台线程共用：正算着点了「下一局」，机器人不用排队等它。
 * 收 { plays: [[座, 牌] × 52], exposed, leader, mustLead, rules, auto: [第几墩是托管替我出的] }
 * 发 { at: 看到第几墩, hit: null | { t, card, best, gain, why } } × 13，最后 { done: true } */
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

  // 同一副猜出来的牌、同一串随机数，几张候选各打到底
  function compare(r, cards, n, rng) {
    const out = cards.map(() => ({ own: 0, ut: 0, pig: 0, sheep: 0, dbl: 0, red: 0, all: 0 })), last = cards.length - 1;
    let sum = 0, sq = 0;
    for (let k = 0; k < n; k++) {
      const d0 = AI.inferredDeal(r, ME, rng, G.infer, 8), seed = (rng() * 2 ** 31) | 0, own = [];
      cards.forEach((c, i) => {
        const d = R.cloneRound(d0), o = out[i];
        R.playCard(d, ME, c);
        const s = AI.rollout(d, G.rollout, R.makeRng(seed)), x = R.scoreCaptured(d.captured[ME], R.scoreCtx(d));
        own.push(s[ME]);
        o.own += s[ME] / n; o.ut += (s[0] - G.alpha * (s[1] + s[2] + s[3]) / 3) / n;
        o.pig += x.pig / n; o.sheep += x.sheep / n; o.dbl += x.doubler / n; o.all += x.allHearts / n; o.red += x.allHearts ? 0 : x.heartScore / n;
      });
      const g = own[last] - own[0]; sum += g; sq += g * g;
    }
    const m = sum / n;
    return { out, gain: m, se: Math.sqrt(Math.max(0, sq / n - m * m) / n) };
  }
  /* 差在哪：猪、羊、全红、红桃、变压器里，哪一样让分数差得最多；占不到四成就不说（说了反而看不懂）。给两张牌各自的数：吃到的机会（0–1），红桃是平均几分 */
  function why(r, a, b, gain) {
    const ex = R.exposedCards(r), v = (c) => (ex.includes(c) ? 200 : 100), base = Math.abs(a.own + b.own) / 2;
    const L = [['pig', -v(R.PIG)], ['sheep', v(R.SHEEP)], ['all', 290 * (ex.includes(R.HEART_ACE) ? 2 : 1)], ['red', 1], ['dbl', (a.own + b.own < 0 ? -1 : 1) * base / 2]].map(([k, w]) => [k, (b[k] - a[k]) * w]);
    L.sort((x, y) => y[1] - x[1]);
    const [k, w] = b.all - a.all > 0.25 ? L.find((x) => x[0] === 'all') : L[0];   // 眼看着能全红：别的都是顺带的
    return w >= gain * 0.4 ? { k, a: a[k], b: b[k] } : null;
  }
  function judge(r, card, rng) {
    const legal = R.legalFor(r, ME);
    if (legal.length < 2) return null;
    const net = AI.v2Net();
    let cand = legal.filter((c) => c !== card);
    if (net) {
      const q = AI.v2Q(net, r, ME, legal), mine = q[legal.indexOf(card)];
      cand = cand.filter((c) => q[legal.indexOf(c)] - mine >= NEAR).sort((a, b) => q[legal.indexOf(b)] - q[legal.indexOf(a)]).slice(0, 3);
    }
    if (!cand.length) return null;
    let best = cand[0];
    if (cand.length > 1) { const w = compare(r, cand, WIDE, rng).out; best = cand[w.reduce((m, x, i) => (x.ut > w[m].ut ? i : m), 0)]; }
    const d = compare(r, [card, best], DEEP, rng), [a, b] = d.out;
    if (d.gain < MIN || d.gain < SURE * d.se || b.ut - a.ut < MIN) return null;
    return { card, best, gain: d.gain * REAL, why: why(r, a, b, d.gain) };
  }
  function review(m, post) {
    const hands = [[], [], [], []];
    m.plays.forEach(([s, c]) => hands[s].push(c));
    const r = R.createRound(hands, m.leader, m.mustLead, m.rules), rng = R.makeRng(20261224);
    r.exposed = (m.exposed || []).map((e) => e.slice());
    m.plays.forEach(([s, c]) => {
      if (s === ME) { const t = r.trickNo, h = (m.auto || []).includes(t) ? null : judge(r, c, rng); post({ at: t, hit: h && Object.assign({ t }, h) }); }
      R.playCard(r, s, c);
    });
    post({ done: true });
  }
  if (WORKER) root.onmessage = (e) => { try { review(e.data, (x) => root.postMessage(x)); } catch (_) { root.postMessage({ done: true, bad: true }); } };
  else module.exports = { review, judge, compare };
})(typeof self !== 'undefined' ? self : globalThis);
