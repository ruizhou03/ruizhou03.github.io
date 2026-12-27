/* 拱猪 · 出牌 AI（浏览器 window.GongzhuAI / Node require 共用，无 DOM）
 *
 * 所有策略的签名都是 policy(r, seat, rng) → card：
 *   r 是 GongzhuRules.createRound 的局面。策略只许读自己的手牌 r.hands[seat]
 *   和公开信息（trick / history / captured / voids / played），不许偷看别家手牌；
 *   搜索类策略（PIMC / ISMCTS）自己按公开信息随机「猜」别家手牌再模拟。
 *
 * 候选策略（~/gongzhu-rl 里复式循环赛排名后，按名次选为入门 / 普通 / 高手）：
 *   random   随机合法牌（基线）
 *   basic    规则启发式：按牌面估分，能躲就躲、没门先垫猪和大红桃
 *   counting 启发式 + 记牌：边际计分、断门跟踪、拱猪、抢羊、拦全红
 *   pimc     完美信息蒙特卡洛：猜 N 副手牌 × 每个候选牌用 counting 打完，取平均分最高
 *   ismcts   信息集蒙特卡洛树搜索（单观察者 SO-ISMCTS）
 *   mlp      自博弈 DMC 训练出的 Q(s,a) 小网络（权重另行加载）
 *
 * 规则开关（r.rules）和亮牌（r.exposed）都在局面里：计分一律走 R.scoreCtx(r)，
 * 搜索类直接按规则推演；亮牌决策另有 makeExposer（开局前、出第一张牌之前调用）。
 */
(function (root, factory) {
  const rules = (typeof module === 'object' && module.exports)
    ? require('./gongzhu-rules.js')
    : root.GongzhuRules;
  const api = factory(rules);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GongzhuAI = api;
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  const { suitOf, rankOf, isHeart, PIG, SHEEP, DOUBLER, SPADE, HEART, DIAMOND } = R;

  /* ───── 公共小工具 ───── */

  function pick(arr, rng) { return arr[(rng() * arr.length) | 0]; }
  function maxBy(arr, f) { let b = arr[0], bv = f(b); for (let i = 1; i < arr.length; i++) { const v = f(arr[i]); if (v > bv) { bv = v; b = arr[i]; } } return b; }
  function minBy(arr, f) { return maxBy(arr, (x) => -f(x)); }

  /* 当前墩：领出花色、目前最大的牌、谁领先 */
  function trickState(r) {
    if (!r.trick.length) return null;
    const lead = suitOf(r.trick[0].card);
    let top = r.trick[0];
    for (const p of r.trick) if (suitOf(p.card) === lead && rankOf(p.card) > rankOf(top.card)) top = p;
    return { lead, topRank: rankOf(top.card), topSeat: top.seat, left: 3 - r.trick.length };
  }

  /* seat 视角下还没露面的牌（不在自己手里、也没打出） */
  function unseenOf(r, seat) {
    const mine = new Array(52).fill(false);
    for (const c of r.hands[seat]) mine[c] = true;
    const out = [];
    for (let c = 0; c < 52; c++) if (!mine[c] && !r.played[c]) out.push(c);
    return out;
  }

  /* 吃下 cards 之后 seat 的分数变化（只看当前已知，含变压器 / 全红修正） */
  function marginal(r, seat, cards) {
    const ctx = R.scoreCtx(r);
    const before = R.scoreCaptured(r.captured[seat], ctx).total;
    const after = R.scoreCaptured(r.captured[seat].concat(cards.filter(R.isScoring)), ctx).total;
    return after - before;
  }

  /* ───── random ───── */

  function randomPolicy(r, seat, rng) {
    return pick(R.legalFor(r, seat), rng);
  }

  /* ───── basic：只看牌面，不记牌 ───── */

  function basicPolicy(r, seat) {
    const hand = r.hands[seat];
    const legal = R.legalFor(r, seat);
    if (legal.length === 1) return legal[0];
    const t = trickState(r);

    if (!t) {
      // 领出：避开红桃、猪、羊，出最小的牌
      const safe = legal.filter((c) => !isHeart(c) && c !== PIG && c !== SHEEP);
      return minBy(safe.length ? safe : legal, rankOf);
    }

    const following = suitOf(legal[0]) === t.lead && hand.some((c) => suitOf(c) === t.lead);
    if (!following) {
      // 垫牌：猪 > 大红桃 > ♠A/♠K > 最大的牌（羊留着）
      if (legal.includes(PIG)) return PIG;
      const hearts = legal.filter(isHeart);
      if (hearts.length) return maxBy(hearts, rankOf);
      const bigSpade = legal.filter((c) => suitOf(c) === SPADE && rankOf(c) > 10);
      if (bigSpade.length) return maxBy(bigSpade, rankOf);
      const rest = legal.filter((c) => c !== SHEEP);
      return maxBy(rest.length ? rest : legal, rankOf);
    }

    const pts = r.trick.reduce((s, p) => s + R.rawValue(p.card, r.rules), 0);
    const below = legal.filter((c) => rankOf(c) < t.topRank);
    if (pts > 0) {
      const above = legal.filter((c) => rankOf(c) > t.topRank && c !== PIG);
      if (above.length) return maxBy(above, rankOf);
    }
    if (below.length) return maxBy(below, rankOf);
    const noPig = legal.filter((c) => c !== PIG);
    return t.left === 0 ? maxBy(noPig.length ? noPig : legal, rankOf) : minBy(noPig.length ? noPig : legal, rankOf);
  }

  /* ───── counting：边际计分 + 记牌 ───── */

  function countingPolicy(r, seat) {
    const hand = r.hands[seat];
    const legal = R.legalFor(r, seat);
    if (legal.length === 1) return legal[0];
    const unseen = unseenOf(r, seat);
    const unseenSet = new Array(52).fill(false);
    for (const c of unseen) unseenSet[c] = true;
    const pigOut = !unseenSet[PIG] && !hand.includes(PIG);
    const iHavePig = hand.includes(PIG);
    const sheepUnseen = unseenSet[SHEEP];
    const higherUnseen = (c) => { let n = 0; for (let k = rankOf(c) + 1; k < 13; k++) if (unseenSet[suitOf(c) * 13 + k]) n++; return n; };
    const others = [1, 2, 3].map((d) => (seat + d) % 4);
    const moonThreat = moonThreatOf(r);
    const t = trickState(r);

    if (!t) return countingLead(r, seat, legal, { unseenSet, pigOut, iHavePig, sheepUnseen, higherUnseen, others, moonThreat });

    const following = hand.some((c) => suitOf(c) === t.lead);
    const trickCards = r.trick.map((p) => p.card);

    if (!following) {
      // 垫牌：赢家一定不是我。把坏牌塞给别人。
      const winner = t.topSeat;
      const helpMoon = moonThreat === winner;
      if (legal.includes(PIG) && !helpMoon) return PIG;
      const hearts = legal.filter(isHeart);
      if (hearts.length && !helpMoon) return maxBy(hearts, rankOf);
      if (legal.includes(DOUBLER)) {
        const sctx = R.scoreCtx(r);
        const theirs = R.scoreCaptured(r.captured[winner].concat(trickCards.filter(R.isScoring)), sctx).total;
        const mine = R.scoreCaptured(r.captured[seat], sctx).total;
        if (theirs < 0 || mine < 0) return DOUBLER;
      }
      // 猪还没出：♠A ♠K 是祸根，先扔
      if (!pigOut && !iHavePig) {
        const bigSpade = legal.filter((c) => suitOf(c) === SPADE && rankOf(c) > 10);
        if (bigSpade.length) return maxBy(bigSpade, rankOf);
      }
      // 其余：扔「最可能赢墩」的大牌，优先短门（造断门），羊留着
      const pool = legal.filter((c) => c !== SHEEP && !(c === DOUBLER));
      const cand = pool.length ? pool : legal;
      return maxBy(cand, (c) => rankOf(c) * 4 - higherUnseen(c) * 6 - suitLen(hand, suitOf(c)));
    }

    // 跟牌
    const winners = legal.filter((c) => rankOf(c) > t.topRank);
    const losers = legal.filter((c) => rankOf(c) < t.topRank);
    const last = t.left === 0;
    // 我赢下这墩、并且后面的人可能垫进来的坏牌
    const valueIfWin = (c) => {
      let v = marginal(r, seat, trickCards.concat([c]));
      if (!last) {
        // 后面断门的人可能垫猪 / 红桃
        const behind = [];
        for (let d = 1; d <= t.left; d++) behind.push((seat + d) % 4);
        const voidBehind = behind.some((s) => r.voids[s][t.lead]);
        if (voidBehind) {
          if (unseenSet[PIG]) v -= 60;
          v -= 15;
        }
        // 领先牌后面还有更大的没露面：未必赢得住
      }
      return v;
    };

    // 想吃：有羊或者要拦全红
    const wantWin = (c) => valueIfWin(c) > 0 || (moonThreat >= 0 && moonThreat !== seat && trickCards.some(isHeart) && valueIfWin(c) > -60);
    if (winners.length) {
      const good = winners.filter((c) => c !== PIG && wantWin(c));
      if (good.length) {
        if (last) return minBy(good, rankOf);
        // 不是最后：出最大的，争取拿住
        return maxBy(good, rankOf);
      }
    }
    // 不想吃：出能输的最大一张
    if (losers.length) {
      // 猪：赢家已是 ♠K/♠A，正好垫给他
      if (losers.includes(PIG)) return PIG;
      return maxBy(losers, rankOf);
    }
    // 只能压过：最后一手随便出最大的（顺便甩大牌），猪绝不自己吃
    const noPig = winners.filter((c) => c !== PIG);
    const cand = noPig.length ? noPig : winners;
    if (last) return maxBy(cand, rankOf);
    // 不是最后：黑桃且猪未出时，出能被别人压过的最小牌；其余甩最大
    if (t.lead === SPADE && !pigOut) return minBy(cand, rankOf);
    return maxBy(cand, (c) => rankOf(c));
  }

  function suitLen(hand, s) { let n = 0; for (const c of hand) if (suitOf(c) === s) n++; return n; }

  /* 有人在冲全红：吃进的红桃全是他一人、已经 ≥ 7 张（least 可另给）→ 返回座位，否则 -1 */
  function moonThreatOf(r, least) {
    let holder = -1, n = 0;
    for (let s = 0; s < 4; s++) {
      const h = r.captured[s].filter(isHeart).length;
      if (h > 0) { if (holder >= 0) return -1; holder = s; n = h; }
    }
    return n >= (least || 7) ? holder : -1;
  }

  function countingLead(r, seat, legal, ctx) {
    const hand = r.hands[seat];
    const { unseenSet, pigOut, iHavePig, higherUnseen, others } = ctx;
    const risk = (c) => {
      const s = suitOf(c);
      const hi = higherUnseen(c);
      let unseenInSuit = 0;
      for (let k = 0; k < 13; k++) if (unseenSet[s * 13 + k]) unseenInSuit++;
      const voidOthers = others.filter((o) => r.voids[o][s]).length;
      // 估一个「我赢下这墩」的概率
      let pWin = hi === 0 ? 1 : hi === 1 ? 0.35 : hi === 2 ? 0.15 : 0.04;
      if (unseenInSuit === 0) pWin = 1;
      // 赢下之后的损失：自己这张 + 别人可能垫进来的
      let loss = 0;
      if (isHeart(c)) loss += -R.heartValue(c, r.rules) + 10;
      if (voidOthers > 0 || unseenInSuit < 3) {
        if (unseenSet[PIG]) loss += 100 * (voidOthers > 0 ? 0.6 : 0.2);
        loss += 25 * voidOthers;
      }
      let r0 = pWin * loss;
      if (c === PIG) r0 += 400;                     // 自己领猪：基本等于自杀
      if (s === SPADE && !pigOut && !iHavePig) {
        if (rankOf(c) < 10) r0 -= 25;                // 拱猪：小黑桃逼猪
        else r0 += 120;                              // ♠K ♠A 领出容易吃到猪
      }
      if (s === SPADE && iHavePig && c !== PIG) r0 += 30; // 有猪别自己开黑桃
      if (c === SHEEP) r0 += pWin === 1 ? -60 : 80; // 羊：稳赢就领，否则别送
      if (s === DIAMOND && ctx.sheepUnseen && hi === 0 && c !== SHEEP) r0 -= 10; // 最大方块领出可能逼出羊
      if (s === HEART) r0 += 8;
      // 短门优先打光（造断门方便垫牌）
      r0 += suitLen(hand, s) * 1.5;
      return r0 + rankOf(c) * 0.5;
    };
    return minBy(legal, risk);
  }

  /* ───── 搜索：按公开信息猜别家手牌 ───── */

  /* 把 seat 看不到的牌随机分给另外三家，满足张数与已知断门；别人亮出还没打的牌一定在他手里。
   * 返回新局面（自己的手牌不变）。 */
  function determinize(r, seat, rng) {
    const fixed = [[], [], [], []];
    for (const [c, o] of r.exposed) if (o !== seat && !r.played[c]) fixed[o].push(c);
    const unseen = fixed.some((f) => f.length) ? unseenOf(r, seat).filter((c) => R.exposedOwner(r, c) < 0 || r.played[c]) : unseenOf(r, seat);
    const need = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) if (s !== seat) need[s] = r.hands[s].length - fixed[s].length;
    for (let attempt = 0; attempt < 30; attempt++) {
      const cards = unseen.slice();
      for (let i = cards.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const tmp = cards[i]; cards[i] = cards[j]; cards[j] = tmp; }
      // 约束最多的牌先放（能接它的人最少）
      const elig = (c) => { const out = []; for (let s = 0; s < 4; s++) if (s !== seat && !r.voids[s][suitOf(c)]) out.push(s); return out; };
      cards.sort((a, b) => elig(a).length - elig(b).length);
      const left = need.slice();
      const hands = [[], [], [], []];
      let ok = true;
      for (const c of cards) {
        const e = elig(c).filter((s) => left[s] > 0);
        if (!e.length) { ok = false; break; }
        // 按剩余容量加权，避免把小容量的人塞满
        let tot = 0; for (const s of e) tot += left[s];
        let x = rng() * tot, chosen = e[e.length - 1];
        for (const s of e) { x -= left[s]; if (x < 0) { chosen = s; break; } }
        hands[chosen].push(c); left[chosen]--;
      }
      if (!ok) continue;
      const d = R.cloneRound(r);
      for (let s = 0; s < 4; s++) if (s !== seat) d.hands[s] = fixed[s].concat(hands[s]);
      return d;
    }
    // 实在凑不出（理论上不会）：忽略断门硬分
    const d = R.cloneRound(r);
    const cards = unseen.slice();
    for (let s = 0; s < 4; s++) if (s !== seat) d.hands[s] = fixed[s].concat(cards.splice(0, need[s]));
    return d;
  }

  /* ───── 亮牌决策 ─────
   * 手里每张可亮的牌依次试：猜 samples 副别家手牌，同一副牌用 counting 打两遍（亮 / 不亮，counting 不用随机数，
   * 两遍只差在亮没亮），比相对分；平均多赚 margin 分以上才亮。前面的人亮了什么已在 r.exposed 里。 */
  function makeExposer(opts) {
    const samples = (opts && opts.samples) || 40;
    const margin = (opts && opts.margin) || 5;
    return function exposer(r, seat, rng) {
      if (!r.rules.expose) return [];
      const mine = R.EXPOSABLE.filter((c) => r.hands[seat].includes(c) && R.exposedOwner(r, c) < 0);
      const chosen = [];
      for (const c of mine) {
        let gain = 0;
        for (let k = 0; k < samples; k++) {
          const d0 = determinize(r, seat, rng);
          const base = d0.exposed.concat(chosen.map((x) => [x, seat]));
          const yes = R.cloneRound(d0); yes.exposed = base.concat([[c, seat]]);
          const no = R.cloneRound(d0); no.exposed = base;
          gain += utility(rollout(yes, countingPolicy, rng), seat, true) - utility(rollout(no, countingPolicy, rng), seat, true);
        }
        if (gain / samples > margin) chosen.push(c);
      }
      return chosen;
    };
  }
  function neverExpose() { return []; }

  function rollout(d, policy, rng) {
    while (!R.isRoundOver(d)) R.playCard(d, d.turn, policy(d, d.turn, rng));
    return R.roundScores(d);
  }

  /* 搜索的目标：自己的分 − 另三家平均（相对分；同时惩罚「把猪送给领先者」之外的无谓失分） */
  function utility(scores, seat, rel) {
    if (!rel) return scores[seat];
    let o = 0; for (let s = 0; s < 4; s++) if (s !== seat) o += scores[s];
    return scores[seat] - o / 3;
  }

  function makePimc(opts) {
    const samples = (opts && opts.samples) || 40;
    const inner = (opts && opts.rollout) || countingPolicy;
    const rel = !!(opts && opts.relative);
    return function pimcPolicy(r, seat, rng) {
      const legal = R.legalFor(r, seat);
      if (legal.length === 1) return legal[0];
      const sum = new Array(legal.length).fill(0);
      for (let k = 0; k < samples; k++) {
        const d0 = determinize(r, seat, rng);
        for (let i = 0; i < legal.length; i++) {
          const d = R.cloneRound(d0);
          R.playCard(d, seat, legal[i]);
          sum[i] += utility(rollout(d, inner, rng), seat, rel);
        }
      }
      let best = 0; for (let i = 1; i < legal.length; i++) if (sum[i] > sum[best]) best = i;
      return legal[best];
    };
  }

  /* 猜牌推理：别人以前的出牌暴露了什么。对一副猜出来的牌，逐条检查「他当时明明可以、却没那么出」：
   *   · 猪：他手里有猪（猜的这副里）却在能稳垫猪的时候没垫——垫牌时垫了别的 / ♠ 墩里 ♠K、♠A 已在桌上还跟了别的 ♠；
   *   · 羊：他手里有 ♦J、是 ♦ 墩最后一家、桌上方块都比 J 小、却没出 J。
   * 每条证据把这副牌的可信度乘 w（0 = 完全不信，1 = 不推理）。用拒绝采样：以可信度为概率留下，不留就重猜。 */
  function evidenceWeight(d, seat, w) {
    if (w >= 1) return 1;
    let p = 1;
    const holds = (s, c) => d.hands[s].includes(c);
    const tricks = d.history.map((h) => h.plays).concat(d.trick.length ? [d.trick] : []);
    for (const plays of tricks) {
      const lead = suitOf(plays[0].card);
      let topRank = rankOf(plays[0].card);
      for (let i = 1; i < plays.length; i++) {
        const { seat: s, card } = plays[i];
        if (s !== seat) {
          if (card !== PIG && holds(s, PIG) && (suitOf(card) !== lead || (lead === SPADE && topRank > rankOf(PIG)))) p *= w;
          if (lead === suitOf(SHEEP) && i === 3 && card !== SHEEP && holds(s, SHEEP) && topRank < rankOf(SHEEP)) p *= w;
        }
        if (suitOf(card) === lead && rankOf(card) > topRank) topRank = rankOf(card);
      }
    }
    return p;
  }
  function inferredDeal(r, seat, rng, w, tries) {
    let d = determinize(r, seat, rng);
    for (let k = 1; k < tries && rng() >= evidenceWeight(d, seat, w); k++) d = determinize(r, seat, rng);
    return d;
  }

  /* ───── 像人一样记牌 ─────
   * 高手以前等于自带记牌器：打过的 52 张一张不漏。这里只让它记住人也会记的：
   *   · 桌面上看得见的：吃进的分牌（红桃、猪、羊、变压器）、亮出的牌、这一轮；
   *   · 自己手里的牌、自己出过的牌、最近 recent 轮；
   *   · keep 里的关键牌（默认 ♦Q ♦K ♦A）；谁缺哪一门；每门大概还剩几张（slack = 每次猜时随机挪错几张）。
   * 其余打过的小牌分不清「出没出过」，猜牌时和没露面的牌混在一起随机抽。 */
  function makeMemory(opts) {
    const o = opts || {};
    const keep = new Set(o.keep || [36, 37, 38]);
    const recent = o.recent == null ? 1 : o.recent;
    const slack = o.slack == null ? 2 : o.slack;
    const infer = o.infer == null ? 1 : o.infer, tries = o.inferTries || 8;
    function split(r, seat) {
      const known = new Array(52).fill(false);
      const H = r.history;
      for (let i = 0; i < H.length; i++) for (const p of H[i].plays) if (i >= H.length - recent || p.seat === seat) known[p.card] = true;
      for (const p of r.trick) known[p.card] = true;
      const sure = [], out = [[], [], [], []], gone = [[], [], [], []];
      const mine = new Array(52).fill(false);
      for (const c of r.hands[seat]) mine[c] = true;
      for (let c = 0; c < 52; c++) {
        if (mine[c]) continue;
        const key = R.isScoring(c) || keep.has(c);
        if (!r.played[c]) { if (key) sure.push(c); else out[suitOf(c)].push(c); }
        else if (!key && !known[c]) gone[suitOf(c)].push(c);
      }
      return { sure, out, gone };
    }
    function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function one(r, seat, rng, m) {
      const fixed = [[], [], [], []];
      for (const [c, w] of r.exposed) if (w !== seat && !r.played[c]) fixed[w].push(c);
      const sure = m.sure.filter((c) => !fixed.some((f) => f.includes(c)));
      const open = [0, 1, 2, 3].map((su) => [0, 1, 2, 3].some((s) => s !== seat && !r.voids[s][su]));
      for (let attempt = 0; attempt < 30; attempt++) {
        const cnt = m.out.map((a) => a.length);
        const cap = [0, 1, 2, 3].map((su) => m.out[su].length + m.gone[su].length);
        for (let k = 0; k < slack; k++) {
          const a = (rng() * 4) | 0, b = (rng() * 4) | 0;
          if (a !== b && cnt[a] > 0 && cnt[b] < cap[b] && open[b]) { cnt[a]--; cnt[b]++; }
        }
        let cards = sure.slice();
        const back = [[], [], [], []], lost = [[], [], [], []];
        for (let su = 0; su < 4; su++) {
          const pool = shuffle(m.out[su].concat(m.gone[su]), rng);
          pool.forEach((c, i) => { if (i < cnt[su]) { cards.push(c); if (r.played[c]) back[su].push(c); } else if (!r.played[c]) lost[su].push(c); });
        }
        shuffle(cards, rng);
        const left = [0, 0, 0, 0];
        for (let s = 0; s < 4; s++) if (s !== seat) left[s] = r.hands[s].length - fixed[s].length;
        const elig = (c) => { const e = []; for (let s = 0; s < 4; s++) if (s !== seat && !r.voids[s][suitOf(c)]) e.push(s); return e; };
        cards.sort((a, b) => elig(a).length - elig(b).length);
        const hands = [[], [], [], []];
        let ok = true;
        for (const c of cards) {
          const e = elig(c).filter((s) => left[s] > 0);
          if (!e.length) { ok = false; break; }
          let tot = 0; for (const s of e) tot += left[s];
          let x = rng() * tot, ch = e[e.length - 1];
          for (const s of e) { x -= left[s]; if (x < 0) { ch = s; break; } }
          hands[ch].push(c); left[ch]--;
        }
        if (!ok) continue;
        const d = R.cloneRound(r);
        const swap = new Map();
        for (let su = 0; su < 4; su++) {
          for (const c of back[su]) d.played[c] = false;
          for (const c of lost[su]) d.played[c] = true;
          back[su].forEach((c, i) => { if (i < lost[su].length) swap.set(c, lost[su][i]); });
        }
        if (swap.size) d.history = d.history.map((h) => (h.plays.some((p) => swap.has(p.card))
          ? { leader: h.leader, winner: h.winner, plays: h.plays.map((p) => (swap.has(p.card) ? { seat: p.seat, card: swap.get(p.card) } : p)) } : h));
        for (let s = 0; s < 4; s++) if (s !== seat) d.hands[s] = fixed[s].concat(hands[s]);
        return d;
      }
      makeMemory.misses = (makeMemory.misses || 0) + 1;
      return determinize(r, seat, rng);
    }
    let lastR = null, lastKey = '', lastM = null;
    function dealer(r, seat, rng) {
      const key = seat + '/' + r.trickNo + '/' + r.trick.length;
      if (lastR !== r || lastKey !== key) { lastR = r; lastKey = key; lastM = split(r, seat); }
      let d = one(r, seat, rng, lastM);
      for (let k = 1; infer < 1 && k < tries && rng() >= evidenceWeight(d, seat, infer); k++) d = one(r, seat, rng, lastM);
      return d;
    }
    /* 网络筛牌也只能看记得住的：在几副猜出来的局面上取平均 */
    function filter(net, top, views) {
      return function memFilter(r, seat, legal, rng) {
        if (legal.length <= top) return null;
        const q = new Float64Array(legal.length);
        for (let k = 0; k < views; k++) { const x = v2Q(net, dealer(r, seat, rng), seat, legal); for (let i = 0; i < q.length; i++) q[i] += x[i]; }
        const idx = legal.map((_, i) => i).sort((a, b) => q[b] - q[a]);
        return new Set(idx.slice(0, top).map((i) => legal[i]));
      };
    }
    return { dealer, filter, split };
  }

  /* SO-ISMCTS：每次迭代重新猜一副牌，树按「出了哪张牌」分叉，四家共用一棵树。
   * 可调（默认值 = 线上现役，炼丹在 ~/gongzhu-rl/forge.js 里比）：
   *   iterations 搜索次数；c 探索系数；scale 分数缩放；alpha 目标 = 自己分 − alpha × 另三家平均；
   *   rollout 模拟往后打的策略；infer 猜牌推理强度（1 = 不推理，越小越信「他当时没那么出」），inferTries 每次最多重猜几副。
   * 不在树里硬塞规则（用户定：垫猪 / 拿羊这类行为应该是搜索自己算出来的，护栏只是过渡期的保险）。 */
  function makeIsmcts(opts) {
    const o = opts || {};
    const iters = o.iterations || 1500;
    const C = o.c || 0.7;
    const inner = o.rollout || basicPolicy;
    const SCALE = o.scale || 200;
    const alpha = o.alpha == null ? 1 : o.alpha;
    const infer = o.infer == null ? 1 : o.infer;
    const tries = o.inferTries || 8;
    const dealer = o.dealer || null;           // (r, seat, rng) → 猜出来的局面；不给就按完整记牌猜
    const rootFilter = o.rootFilter || null;   // (r, seat, legal) → Set | null：根节点只搜这几张（高手档用 v2 网络筛前 2 张）
    const util = o.util || ((scores, s) => {   // o.util：换掉搜索的目标（对家组队用 teamUtil）
      if (alpha === 1) return utility(scores, s, true);
      let x = 0; for (let k = 0; k < 4; k++) if (k !== s) x += scores[k];
      return scores[s] - alpha * x / 3;
    });
    function node(parent, card, mover) { return { parent, card, mover, kids: [], n: 0, avail: 0, w: 0 }; }
    return function ismctsPolicy(r, seat, rng) {
      const legal = R.legalFor(r, seat);
      if (legal.length === 1) return legal[0];
      const allowed = rootFilter ? rootFilter(r, seat, legal, rng) : null;
      const rootN = node(null, -1, -1);
      for (let it = 0; it < iters; it++) {
        const d = dealer ? dealer(r, seat, rng) : infer < 1 ? inferredDeal(r, seat, rng, infer, tries) : determinize(r, seat, rng);
        let n = rootN;
        // 选择 / 扩展
        while (!R.isRoundOver(d)) {
          let moves = R.legalFor(d, d.turn);
          if (allowed && n === rootN) moves = moves.filter((c) => allowed.has(c));
          const untried = moves.filter((c) => !n.kids.some((k) => k.card === c));
          for (const k of n.kids) if (moves.includes(k.card)) k.avail++;
          if (untried.length) {
            const c = pick(untried, rng);
            const kid = node(n, c, d.turn);
            kid.avail = 1;
            n.kids.push(kid);
            R.playCard(d, d.turn, c);
            n = kid;
            break;
          }
          let best = null, bv = -Infinity;
          for (const k of n.kids) {
            if (!moves.includes(k.card)) continue;
            const v = k.w / k.n + C * Math.sqrt(Math.log(k.avail) / k.n);
            if (v > bv) { bv = v; best = k; }
          }
          R.playCard(d, d.turn, best.card);
          n = best;
        }
        const scores = rollout(d, inner, rng);
        for (let x = n; x && x.parent; x = x.parent) { x.n++; x.w += util(scores, x.mover) / SCALE; }
        rootN.n++;
      }
      const best = maxBy(rootN.kids, (k) => k.n);
      return best.card;
    };
  }

  /* ───── MLP：DMC 自博弈训练的 Q(s,a) ───── */

  /* 特征：稀疏二值，返回激活的下标数组（第一层直接按列累加，训练和推理共用）
   *   [0,52)     我的手牌
   *   [52,104)   已打出的牌（含当前墩）
   *   [104,156)  当前墩里别人出的牌
   *   [156,220)  4 家（按相对座位）吃进的 16 张分牌
   *   [220,232)  另 3 家（相对座位）× 4 花色 已断门
   *   [232,236)  我在本墩的出牌位次
   *   [236,240)  本墩目前领先者的相对座位（领出时全 0）
   *   [240,292)  这次要出的牌
   *   [292,296)  这张牌：会赢下本墩（就目前而言）/ 是领出 / 垫牌 / 跟牌
   *   [296,312)  亮出的牌（♥A ♠Q ♦J ♣10）× 亮牌人相对座位
   *   [312,314)  红桃计分：按牌面 / 经典
   *   [314,318)  全红时的猪：slam / hearts / manjuan / swap
   *   318        单吃变压器记 +50（否则记 0）
   * 老权重输入维度更小：mlpForward 自动忽略超出输入维度的特征。
   */
  const FEAT_DIM = 319;
  const PIG_MODES = ['slam', 'hearts', 'manjuan', 'swap'];
  const SCORING_LIST = [...Array.from({ length: 13 }, (_, i) => 13 + i), PIG, SHEEP, DOUBLER];
  const SCORING_IDX = new Array(52).fill(-1);
  SCORING_LIST.forEach((c, i) => { SCORING_IDX[c] = i; });

  function baseFeatures(r, seat) {
    const f = [];
    for (const c of r.hands[seat]) f.push(c);
    for (let c = 0; c < 52; c++) if (r.played[c]) f.push(52 + c);
    for (const p of r.trick) f.push(104 + p.card);
    for (let d = 0; d < 4; d++) {
      const s = (seat + d) % 4;
      for (const c of r.captured[s]) f.push(156 + d * 16 + SCORING_IDX[c]);
    }
    for (let d = 1; d < 4; d++) {
      const s = (seat + d) % 4;
      for (let su = 0; su < 4; su++) if (r.voids[s][su]) f.push(220 + (d - 1) * 4 + su);
    }
    f.push(232 + r.trick.length);
    for (const [c, o] of r.exposed) f.push(296 + R.EXPOSABLE.indexOf(c) * 4 + ((o - seat + 4) % 4));
    f.push(r.rules.hearts === 'classic' ? 313 : 312);
    f.push(314 + Math.max(0, PIG_MODES.indexOf(r.rules.allHeartsPig)));
    if (r.rules.doublerAlone === 50) f.push(318);
    const t = trickState(r);
    if (t) f.push(236 + ((t.topSeat - seat + 4) % 4));
    return { f, t };
  }

  function actionFeatures(base, t, hand, card) {
    const f = base.slice();
    f.push(240 + card);
    if (!t) f.push(293);
    else if (suitOf(card) !== t.lead) f.push(294);
    else { f.push(295); if (rankOf(card) > t.topRank) f.push(292); }
    return f;
  }

  /* net = { sizes:[FEAT_DIM,h1,h2,1], W:[Float32Array...], b:[...] }，W[l] 行主序 out×in */
  function mlpForward(net, feats) {
    const [, h1] = net.sizes;
    const W0 = net.W[0], b0 = net.b[0];
    const a1 = new Float32Array(h1);
    const inDim = net.sizes[0];
    for (let j = 0; j < h1; j++) {
      let s = b0[j];
      const row = j * inDim;
      for (let k = 0; k < feats.length; k++) if (feats[k] < inDim) s += W0[row + feats[k]];
      a1[j] = s > 0 ? s : 0;
    }
    let a = a1;
    for (let l = 1; l < net.W.length; l++) {
      const out = net.sizes[l + 1], inn = net.sizes[l];
      const W = net.W[l], b = net.b[l];
      const z = new Float32Array(out);
      for (let j = 0; j < out; j++) {
        let s = b[j];
        const row = j * inn;
        for (let k = 0; k < inn; k++) s += W[row + k] * a[k];
        z[j] = (l < net.W.length - 1) ? (s > 0 ? s : 0) : s;
      }
      a = z;
    }
    return a[0];
  }

  function makeMlp(net, opts) {
    const eps = (opts && opts.epsilon) || 0;
    return function mlpPolicy(r, seat, rng) {
      const legal = R.legalFor(r, seat);
      if (legal.length === 1) return legal[0];
      if (eps > 0 && rng() < eps) return pick(legal, rng);
      const { f, t } = baseFeatures(r, seat);
      let best = legal[0], bv = -Infinity;
      for (const c of legal) {
        const v = mlpForward(net, actionFeatures(f, t, r.hands[seat], c));
        if (v > bv) { bv = v; best = c; }
      }
      return best;
    };
  }

  /* 权重序列化：{ sizes, data: base64(Float32 W0,b0,W1,b1,...) }
   * 或网页用的压缩版 { sizes, fmt:'i8', w: base64(Int8 各层权重), s: base64(Float32 每行缩放), b: base64(Float32 偏置) } */
  function b64bytes(str) {
    return typeof atob === 'function'
      ? Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0))
      : new Uint8Array(Buffer.from(str, 'base64'));
  }
  function b64f32(str) { const u = b64bytes(str); return new Float32Array(u.buffer, u.byteOffset, u.byteLength / 4); }
  function loadNet(json) {
    const W = [], b = [];
    const L = json.sizes.length - 1;
    if (json.fmt === 'i8') {
      const wu = b64bytes(json.w), w8 = new Int8Array(wu.buffer, wu.byteOffset, wu.byteLength);
      const sc = b64f32(json.s), bs = b64f32(json.b);
      let o = 0, so = 0, bo = 0;
      for (let l = 0; l < L; l++) {
        const inn = json.sizes[l], out = json.sizes[l + 1];
        const m = new Float32Array(inn * out);
        for (let j = 0; j < out; j++) { const k = sc[so + j]; for (let i = 0; i < inn; i++) m[j * inn + i] = w8[o + j * inn + i] * k; }
        o += inn * out; so += out;
        W.push(m); b.push(bs.slice(bo, bo + out)); bo += out;
      }
      return { sizes: json.sizes, W, b };
    }
    const all = b64f32(json.data);
    let o = 0;
    for (let l = 0; l < L; l++) {
      const n = json.sizes[l] * json.sizes[l + 1];
      W.push(all.slice(o, o + n)); o += n;
      b.push(all.slice(o, o + json.sizes[l + 1])); o += json.sizes[l + 1];
    }
    return { sizes: json.sizes, W, b };
  }


  /* ───── v2 网络（~/gongzhu-rl/v2，2026-12-08）：高手档搜索的「根节点筛牌」 ─────
   * DMC 自博弈 582 万局训练的 Q(s,a) 网络，816 维稀疏特征、512/256/128。单独出牌比高手（ISMCTS）弱一点，
   * 但用来给搜索剪枝很准：每步先让网络挑 Q 最高的 2 张，ISMCTS 只在这 2 张里搜（其余照常）。
   * 复式对打（各 1500 副）：剪枝版 1000 次 对 原高手 1000 次 +14.8 ± 3.9、对 原高手 3000 次 +10.2 ± 3.8 分/局，每步耗时和 1000 次差不多。
   * 2026-12-09 筛牌网络换成 run3-13854k（在上面基础上加「自己出牌时部分决策交给搜索」再练到 1385 万局，单打对普通档 +60 左右）：
   *   新网络筛牌 对 旧网络筛牌（都是 1000 次）四组共 5500 副约 +6.5 ± 1.9 分/局。
   * 特征 = 上面 319 维 +
   *   [319,527)  4 个相对座位 × 52：这张牌是谁打出的（含本墩）
   *   [527,683)  本墩：相对座位 1..3 × 52 出的牌
   *   [683,688)  冲全红威胁：相对座位 0..3 / 无
   *   [688,716)  我各花色张数 4 × 7 桶（0..5, 6+）
   *   [716,772)  各花色「没露面」张数 4 × 14
   *   [772,785)  第几墩
   *   785        本墩是我领出的花色第一次出（firstOfSuit）
   *   动作：786 本花色没露面里最大 / [787,800) 比它大且没露面的张数 / [800,807) 出完我这门剩几张 / [807,811) 花色 / 811 分牌 /
   *         [812,816) 本墩桌上已有分牌：没有 / 红桃 / 猪 / 羊或变压器
   * 权重在 gongzhu-v2net.js（int16 每行一个缩放，和原版 float 筛出的前 2 张 约 1.8 万个局面里只有个位数不同），只在高手档加载。 */
  function v2State(r, seat) {
    const { f, t } = baseFeatures(r, seat);
    for (const h of r.history) for (const p of h.plays) f.push(319 + ((p.seat - seat + 4) % 4) * 52 + p.card);
    for (const p of r.trick) {
      const d = (p.seat - seat + 4) % 4;
      f.push(319 + d * 52 + p.card);
      f.push(527 + (d - 1) * 52 + p.card);
    }
    const moon = moonThreatOf(r);
    f.push(683 + (moon < 0 ? 4 : (moon - seat + 4) % 4));
    const hand = r.hands[seat];
    const mine = [0, 0, 0, 0];
    for (const c of hand) mine[suitOf(c)]++;
    const unseen = [13, 13, 13, 13];
    for (let c = 0; c < 52; c++) if (r.played[c]) unseen[suitOf(c)]--;
    for (let su = 0; su < 4; su++) {
      unseen[su] -= mine[su];
      f.push(688 + su * 7 + Math.min(6, mine[su]));
      f.push(716 + su * 14 + unseen[su]);
    }
    f.push(772 + Math.min(12, r.trickNo));
    if (r.trick.length && r.firstOfSuit) f.push(785);
    let tp = -1;
    if (r.trick.length) {
      tp = 812;
      for (const p of r.trick) {
        if (p.card === PIG) tp = 814;
        else if ((p.card === SHEEP || p.card === DOUBLER) && tp !== 814) tp = 815;
        else if (isHeart(p.card) && tp === 812) tp = 813;
      }
    }
    const inHand = new Array(52).fill(false);
    for (const c of hand) inHand[c] = true;
    return { f, t, mine, inHand, tp };
  }
  function v2Action(st, r, card) {
    const f = actionFeatures(st.f, st.t, null, card);
    const su = suitOf(card), rk = rankOf(card);
    let higher = 0;
    for (let k = rk + 1; k < 13; k++) { const c = su * 13 + k; if (!r.played[c] && !st.inHand[c]) higher++; }
    if (higher === 0) f.push(786);
    f.push(787 + higher);
    f.push(800 + Math.min(6, st.mine[su] - 1));
    f.push(807 + su);
    if (R.isScoring(card)) f.push(811);
    if (st.tp >= 0) f.push(st.tp);
    return f;
  }
  /* 权重 { sizes:[816,H1,...,1], fmt:'i16'|'i8', w: base64(整数：emb 按特征行，再各稠密层按输出行), s: base64(Float32 每行缩放), b: base64(Float32 b0,b1,...) }
   * 载入成：emb（行 = 特征）、稠密层转置成「按输入列存」（前向只累加 ReLU 后非零的输入） */
  function loadV2Net(json) {
    const S = json.sizes, H1 = S[1];
    const wu = b64bytes(json.w);
    const wbuf = wu.buffer.slice(wu.byteOffset, wu.byteOffset + wu.byteLength);
    const wi = json.fmt === 'i16' ? new Int16Array(wbuf) : new Int8Array(wbuf);
    const sc = b64f32(json.s), bs = b64f32(json.b);
    let o = 0, ri = 0, bo = 0;
    const emb = new Float32Array(S[0] * H1);
    for (let f = 0; f < S[0]; f++, ri++) { const k = sc[ri]; for (let j = 0; j < H1; j++) emb[f * H1 + j] = wi[o++] * k; }
    const b0 = bs.slice(bo, bo += H1);
    const WT = [], b = [];
    for (let l = 1; l < S.length - 1; l++) {
      const inn = S[l], on = S[l + 1];
      const t = new Float32Array(inn * on);
      for (let j = 0; j < on; j++, ri++) { const k = sc[ri]; for (let i = 0; i < inn; i++) t[i * on + j] = wi[o++] * k; }
      WT.push(t); b.push(bs.slice(bo, bo += on));
    }
    return { sizes: S, emb, b0, WT, b, bufs: S.slice(1).map((n) => new Float32Array(n)), base: new Float32Array(H1) };
  }
  function v2Eval(net, st, feats) {
    const H1 = net.sizes[1], emb = net.emb, base = net.base;
    base.set(net.b0);
    const nState = st.f.length;
    for (let k = 0; k < nState; k++) { const row = st.f[k] * H1; for (let j = 0; j < H1; j++) base[j] += emb[row + j]; }
    const out = new Float32Array(feats.length);
    const L = net.WT.length;
    for (let i = 0; i < feats.length; i++) {
      let a = net.bufs[0];
      a.set(base);
      const fa = feats[i];
      for (let k = nState; k < fa.length; k++) { const row = fa[k] * H1; for (let j = 0; j < H1; j++) a[j] += emb[row + j]; }
      for (let l = 0; l < L; l++) {
        const inn = net.sizes[l + 1], on = net.sizes[l + 2];
        const WT = net.WT[l], z = net.bufs[l + 1];
        z.set(net.b[l]);
        for (let k = 0; k < inn; k++) {
          const v = a[k];
          if (v <= 0) continue;   // ReLU
          const row = k * on;
          for (let j = 0; j < on; j++) z[j] += WT[row + j] * v;
        }
        a = z;
      }
      out[i] = a[0];
    }
    return out;
  }
  function v2Q(net, r, seat, legal) {
    const st = v2State(r, seat);
    return v2Eval(net, st, legal.map((c) => v2Action(st, r, c)));
  }
  /* 根节点筛牌：合法牌多于 top 张时留 Q 最高的 top 张（同分按合法牌顺序） */
  function makeV2Filter(net, top) {
    return function v2Filter(r, seat, legal) {
      if (legal.length <= top) return null;
      const q = v2Q(net, r, seat, legal);
      const idx = legal.map((_, i) => i).sort((a, b) => q[b] - q[a]);
      return new Set(idx.slice(0, top).map((i) => legal[i]));
    };
  }
  /* 亮牌器（2026-12-09，~/gongzhu-rl explore/expose）：明牌只能点一次，所以对手里能亮的牌的每个子集（最多 16 个）整体比较：
   * 猜 samples 副别家手牌（我是第一个出牌就不用猜），用网络替前面的人出到轮到我，取我这一步 max Q 当这个子集的价值，选最高的（同分不亮）。
   * 复式（四家出牌都是高手，只换亮牌器）：对 300 次模拟亮牌 约 +16 ± 2.5 分/局（3000 副），对 30 次模拟 +7.2 ± 4.0（1000 副）；
   * 每次约 10ms（300 次模拟约 90ms）。比模拟亮得少：平均每人 0.5 张 vs 0.8 张。 */
  function v2Greedy(net, d, s) {
    const legal = R.legalFor(d, s);
    const q = v2Q(net, d, s, legal);
    let bi = 0; for (let i = 1; i < q.length; i++) if (q[i] > q[bi]) bi = i;
    return legal[bi];
  }
  function makeV2Exposer(net, samples) {
    return function v2Exposer(r, seat, rng) {
      if (!r.rules.expose) return [];
      const mine = R.EXPOSABLE.filter((c) => r.hands[seat].includes(c) && R.exposedOwner(r, c) < 0);
      if (!mine.length) return [];
      const subs = [];
      for (let m = 0; m < (1 << mine.length); m++) subs.push(mine.filter((_, i) => m & (1 << i)));
      const val = new Float64Array(subs.length);
      const leaderMe = r.turn === seat && r.trick.length === 0;
      const k = leaderMe ? 1 : samples;
      for (let n = 0; n < k; n++) {
        const d0 = leaderMe ? r : determinize(r, seat, rng);
        for (let i = 0; i < subs.length; i++) {
          const d = R.cloneRound(d0);
          d.exposed = d0.exposed.concat(subs[i].map((c) => [c, seat]));
          while (d.turn !== seat) R.playCard(d, d.turn, v2Greedy(net, d, d.turn));
          const q = v2Q(net, d, seat, R.legalFor(d, seat));
          let mx = -1e9; for (const x of q) if (x > mx) mx = x;
          val[i] += mx * 100 / k;
        }
      }
      let bi = 0; for (let i = 1; i < subs.length; i++) if (val[i] > val[bi]) bi = i;
      if (val[bi] - val[0] <= 0) bi = 0;
      return subs[bi];
    };
  }
  let v2NetCache = null;
  function v2Net() {
    const w = v2Weights();
    return w ? (v2NetCache || (v2NetCache = loadV2Net(w))) : null;
  }
  function v2Weights() {
    return typeof self !== 'undefined' && self.GONGZHU_V2 ? self.GONGZHU_V2 : (typeof globalThis !== 'undefined' ? globalThis.GONGZHU_V2 : null);
  }

  /* 三档难度 ← ~/gongzhu-rl 复式循环赛排名（见 RESULTS.md r6，默认规则含亮牌）：
   *   入门 = basic 规则启发式（末位）；普通 = DMC 自博弈训练的网络 dmc-f（认得规则开关和亮牌，权重在 gongzhu-dmc.js，未加载时退回 counting）；
   *   高手 = ISMCTS（第 1，正面对打赢网络 48 分 / 局） */
  /* 三档：入门 = basic（故意留着笨，给新手）；普通 = DMC 网络；高手 = ISMCTS。普通 / 高手套战术护栏（见下）。
   * 高手的搜索参数是 ~/gongzhu-rl 炼丹（forge）炼出的「第 2 代」：猜牌推理 0.15、目标 自己−0.6×别人、c=1.0、
   * 模拟用 counting 带 20% 随机——对原来的默认参数（basic 模拟）：1000 次 +29.8、3000 次 +16.5 ± 6.0 分/局。
   * hardLite：服务器联机用，1000 次（每步约 20ms、峰值 RSS 约 104MB）；单机 3000 次。
   * 2026-12-08 起：v2 网络权重（gongzhu-v2net.js）载入时，单机和联机的高手都换成「v2 筛前 2 张 + 上面的搜索 1000 次」（见上 v2 一节）；没载入时照旧。
   * 2026-12-15 起：高手 = 像人一样记牌的 hardMemPolicy（见下），上面说的是 hardFull。 */
  const countingRandom = (eps) => (r, seat, rng) => (rng() < eps ? randomPolicy(r, seat, rng) : countingPolicy(r, seat, rng));
  const GEN2 = { infer: 0.15, alpha: 0.6, c: 1, rollout: countingRandom(0.2) };
  /* ───── 拦全红（2026-12-26 刁钻测试查出）─────
   * 普通档的网络只学过「自己多得分」，没学过拦别人：四家普通约 39% 的局有人收齐红桃（高手约 14%）。
   * 一家独占了 ≥ STOP_AT 张红桃、别家一张没有时：能稳拿一张红桃就去拿；垫牌不再把红桃垫给他。其余照旧听网络。
   * 四家普通：38% → 24%；一个人对三家普通，那三家里有人收齐 29% → 20%（3,900 副成对比，无明牌；有明牌 1,100 副，降幅差不多）。加上的那家每局多 2.4 ± 0.7 分。 */
  const STOP_AT = 3;
  function redHolder(r) {   // 独占红桃的那家和张数；没人吃过或分在两家以上 = null
    let seat = -1, n = 0;
    for (let s = 0; s < 4; s++) {
      const k = r.captured[s].filter(isHeart).length;
      if (!k) continue;
      if (seat >= 0) return null;
      seat = s; n = k;
    }
    return seat < 0 ? null : { seat, n };
  }
  // 该拦的时候返回只该从哪几张里挑，不用拦就 null。mate = 对家组队时队友的座位（队友在收就让他收）
  function stopRed(r, seat, mate) {
    const h = redHolder(r);
    if (!h || h.seat === seat || h.seat === mate || h.n < STOP_AT) return null;
    const legal = R.legalFor(r, seat);
    if (legal.length < 2) return null;
    const left = unseenOf(r, seat).filter(isHeart);
    const boss = (c) => isHeart(c) && !left.some((x) => rankOf(x) > rankOf(c));   // 外面没有比它大的红桃
    const low = (cards) => (cards.length ? [minBy(cards, rankOf)] : null);
    const t = trickState(r);
    if (!t) return low(legal.filter(boss));
    if (!r.hands[seat].some((c) => suitOf(c) === t.lead)) {   // 垫牌：这一轮正归他，就留着红桃
      const keep = t.topSeat === h.seat ? legal.filter((c) => !isHeart(c)) : [];
      return keep.length ? keep : null;
    }
    const on = r.trick.map((p) => p.card);
    if (on.includes(PIG) || !(on.some(isHeart))) return null;   // 没有红桃不用拿；带着猪的不值得
    const win = legal.filter((c) => suitOf(c) === t.lead && rankOf(c) > t.topRank);
    return t.left === 0 ? low(win.filter((c) => c !== PIG)) : low(win.filter(boss));
  }
  function withStop(policy, team) {
    return function stopper(r, seat, rng) {
      const only = stopRed(r, seat, team ? mateOf(seat) : -1);
      if (!only) return policy(r, seat, rng);
      if (only.length === 1) return only[0];
      const c = policy(r, seat, rng);
      if (only.includes(c)) return c;
      const d = R.cloneRound(r);
      d.hands[seat] = d.hands[seat].filter((x) => only.includes(x));
      return policy(d, seat, rng);
    };
  }

  const TIERS = {
    easy: () => basicPolicy,
    normal: () => {
      const w = typeof self !== 'undefined' ? self.GONGZHU_DMC : (typeof globalThis !== 'undefined' ? globalThis.GONGZHU_DMC : null);
      return withStop(withTactics(w ? makeMlp(loadNet(w)) : countingPolicy));
    },
    hard: () => hardMemPolicy(),       // 单机高手
    hardLite: () => hardMemPolicy(),   // 联机高手（同一个）
    hardFull: () => hardPolicy(3000),  // 2026-12-15 以前的高手（完整记牌），单机 ?gzhard=0 能用回
  };
  /* 高手「像人一样记牌」版（2026-12-15 用户要：弱在人没有的超强记忆 / 推算上，常规推理留着）。当天用户同意后设为默认；单机 ?gzhard=0 = 原来的高手。
   * = 有限记牌 makeMemory（不从以前的出牌反推手牌）+ 搜索 300 次 + 护栏。~/gongzhu-rl/v2/explore/fog（丙版）：
   * 对原来的高手 −15.1 ± 4.3、对普通 +54.4 ± 5.8 分/局；明显坏棋 5.1%（原来的高手 4.0%、普通 12.3%）。没载入 v2 网络时不筛牌。 */
  function hardMemPolicy() {
    const net = v2Net();
    const m = makeMemory({ recent: 1, slack: 4, infer: 1 });
    return withTactics(makeIsmcts(Object.assign({}, GEN2, { iterations: 300, dealer: m.dealer, rootFilter: net ? m.filter(net, 2, 6) : null })));
  }
  function hardPolicy(fallbackIters) {
    const net = v2Net();
    if (net) return withTactics(makeIsmcts(Object.assign({ iterations: 1000, rootFilter: makeV2Filter(net, 2) }, GEN2)));
    return withTactics(makeIsmcts(Object.assign({ iterations: fallbackIters }, GEN2)));
  }
  /* ───── 战术护栏：几种「一眼就该这么出」的局面，不交给模型 / 搜索去赌 ─────
   * 自博弈统计里，DMC 网络 14% 的时候 ♠A 已在桌上还不把猪垫出去、16% 垫牌时不垫猪、7% 稳拿的羊不拿；ISMCTS 也有（用户实战遇到）。
   * 对总分几乎没影响（g:DMC 对 DMC −0.6 ± 1.4，2000 副）——这些错下一墩多半还能补回来——但在人眼里很蠢，所以拦掉。
   *   ① 跟 ♠：桌上已有 ♠K / ♠A 压着 → 垫猪（猪一定归那个人）；
   *   ② 垫牌（没有领出的花色）→ 垫猪给这一墩现在的赢家；
   *   ③ 跟 ♦：出 ♦J 必赢（我最后一家 / 后面的人都已知缺 ♦ / 比 J 大的方块都出过或在我手里），且这一墩吃下来净赚 → 出 ♦J。
   * 例外：有人在冲全红（拦不住时猪会变正分），不把猪送给他。
   * 这是过渡期的保险，不是目标：用户的原则是这些行为应该由模型 / 搜索自己算出来（像人一样按效用出牌）。
   * ~/gongzhu-rl 的炼丹里候选一律不套护栏比强弱，另用「考卷」（probe）量它们自己会不会这么出；有不套也及格的冠军就撤掉护栏。 */
  function tacticalMove(r, seat) {
    const legal = R.legalFor(r, seat);
    if (legal.length < 2 || !r.trick.length) return -1;
    const t = trickState(r);
    const moon = moonThreatOf(r);
    const hand = r.hands[seat];
    if (legal.includes(PIG) && moon !== t.topSeat) {
      const following = hand.some((c) => suitOf(c) === t.lead);
      if (!following) return PIG;
      if (t.lead === SPADE && t.topRank > rankOf(PIG)) return PIG;
    }
    if (t.lead === suitOf(SHEEP) && legal.includes(SHEEP) && t.topRank < rankOf(SHEEP)) {
      const later = [];
      for (let d = 1; d <= t.left; d++) later.push((seat + d) % 4);
      const higherGone = [SHEEP + 1, SHEEP + 2, SHEEP + 3].every((c) => r.played[c] || hand.includes(c));
      const sure = t.left === 0 || higherGone || later.every((p) => r.voids[p][t.lead]);
      // 后面还有人出牌时，他们可能垫进来分牌：只在我最后一家时把这墩现有的分算全，其余情况至少羊本身要赚
      if (sure && marginal(r, seat, r.trick.map((p) => p.card).concat([SHEEP])) > 0) return SHEEP;
    }
    return -1;
  }
  function withTactics(policy) {
    return function guarded(r, seat, rng) {
      const c = tacticalMove(r, seat);
      return c >= 0 ? c : policy(r, seat, rng);
    };
  }
  /* ───── 对家组队（2026-12-25 预览 ?gzteam=b）：0+2 对 1+3，各算各的分再相加 ─────
   * 不重新训练，只改两处，都用机器人对打量过（项目文件 gongzhu-team/sim/，两队分差，1 倍标准误）：
   *   高手：2026-12-26 起换成专门练的网络，见下面「组队高手」；网络没下来、或 ?gzhard=0，退回原来的：搜索目标换成「我们队 − 他们队」，
   *         战术护栏在队友正赢着这一轮时不套 → 每局 +34.3 ± 12.9（600 副）；
   *   普通：队友正赢着、我又没这门花色时不垫猪，其余照旧听网络 → +15.7 ± 2.0（5000 副），把猪扔给队友从 45% 降到 7%。
   *         （「队友赢着就只垫没分的大牌」反而 −25.6 ± 4.8，别用）
   *   入门：照旧只看牌面，也加上「不把猪垫给队友」。
   * 档位名写成 teamEasy / teamNormal / teamHard，走同一个 policyForTier / exposerForTier。 */
  const mateOf = (seat) => (seat + 2) % 4;
  function teamUtil(scores, s) { return (scores[s] + scores[mateOf(s)] - scores[(s + 1) % 4] - scores[(s + 3) % 4]) / 2; }
  // 队友正赢着这一轮：我没这门时不垫猪；跟 ♠ 时队友出的是 ♠K / ♠A，也先出别的 ♠（2026-12-26：原来只管垫牌，跟 ♠ 照样把猪压给队友）。返回剩下能出的牌；否则 null
  function sparePig(r, seat) {
    const t = trickState(r);
    if (!t || t.topSeat !== mateOf(seat)) return null;
    const legal = R.legalFor(r, seat);
    if (legal.length < 2 || !legal.includes(PIG)) return null;
    if (r.hands[seat].some((c) => suitOf(c) === t.lead) && !(t.lead === SPADE && t.topRank > rankOf(PIG))) return null;
    return legal.filter((c) => c !== PIG);
  }
  // 出牌策略不认「只准挑这几张」：先把猪从手里拿掉再问它
  function withoutPig(policy, r, seat, rng) {
    const d = R.cloneRound(r);
    d.hands[seat] = d.hands[seat].filter((c) => c !== PIG);
    return policy(d, seat, rng);
  }
  // 这一轮已经稳是队友的（我最后一家，或者后面的人谁也盖不过了）：手里的羊能送就送；轮里有羊就别压过去抢。返回只该从哪几张里挑，没有这种事就 null
  // 「谁也盖不过」2026-12-26 补（刁钻测试第二十一轮）：队友出了 A、我后面还有人时，普通机器人六成多会把羊攥着，一次平均少 300 分
  function sheepForMate(r, seat) {
    const t = trickState(r);
    if (!t || t.topSeat !== mateOf(seat)) return null;
    if (t.left && unseenOf(r, seat).some((c) => suitOf(c) === t.lead && rankOf(c) > t.topRank)) return null;
    const legal = R.legalFor(r, seat), under = legal.filter((c) => suitOf(c) !== t.lead || rankOf(c) < t.topRank);
    if (under.includes(SHEEP)) return [SHEEP];
    return r.trick.some((p) => p.card === SHEEP) && under.length && under.length < legal.length ? under : null;
  }
  // free：队友赢着时也照策略自己的意思出（高手的搜索已经按两队之差算，不用替它挡）
  function withMate(policy, free) {
    return function mated(r, seat, rng) {
      const t = trickState(r);
      if (t && t.topSeat === mateOf(seat)) return !free && sparePig(r, seat) ? withoutPig(policy, r, seat, rng) : policy(r, seat, rng);
      const c = tacticalMove(r, seat);
      return c >= 0 ? c : policy(r, seat, rng);
    };
  }
  // 只给高手往后模拟用：队友赢着、我没这门时垫最大的没分的牌（我最后一家就送他羊），其余同 counting
  function mateCounting(r, seat, rng) {
    const t = trickState(r);
    if (t && t.topSeat === mateOf(seat) && !r.hands[seat].some((c) => suitOf(c) === t.lead)) {
      const legal = R.legalFor(r, seat);
      if (legal.length > 1) {
        if (t.left === 0 && legal.includes(SHEEP)) return SHEEP;
        const safe = legal.filter((c) => !R.isScoring(c));
        if (safe.length) return maxBy(safe, rankOf);
      }
    }
    return countingPolicy(r, seat, rng);
  }
  const teamRoll = (r, seat, rng) => (rng() < 0.2 ? randomPolicy(r, seat, rng) : mateCounting(r, seat, rng));   // 高手往后模拟、组队复盘打到底都用它
  /* 组队高手（2026-12-26 用户定：队友和对手都换）：专门按「两队之差」自博弈练出来的网络，直接出它最想出的那张，不搜索（一步约 1 毫秒）。
   * 权重在 gongzhu-teamnet.js（self.GONGZHU_TEAM = { net, x }，0.9MB，只在组队高手才下），来历和成绩见 ~/gongzhu-rl 分支 explore/team 的 team/fast/RESULTS.md。
   *   net：和 v2 网络同一套特征，输出越大越想出。对原来的高手（搜索）每局两队分差 +107 ± 8（两批共 1900 副，连明牌），对组队普通 +265 ± 12。
   *        别再给它套「像人一样记牌」的搜索：反而 −14.6 ± 6.8。护栏照旧套，队友赢着时听它的。
   *   x：明牌。看自己的 13 张、坐在先手后第几个、前面的人亮了什么（网站是四家同时想，都算没亮），一次给出手里能亮的每个子集比不亮多赚多少，挑最高的。 */
  const teamNets = {};
  function teamNet(k) {
    const w = typeof self !== 'undefined' && self.GONGZHU_TEAM ? self.GONGZHU_TEAM : (typeof globalThis !== 'undefined' ? globalThis.GONGZHU_TEAM : null);
    return w && w[k] ? teamNets[k] || (teamNets[k] = loadV2Net(w[k])) : null;
  }
  function makeTeamExposer(net) {
    return function teamExposer(r, seat) {
      if (!r.rules.expose) return [];
      const E = R.EXPOSABLE, mine = E.map((c) => r.hands[seat].includes(c) && R.exposedOwner(r, c) < 0);
      if (!mine.includes(true)) return [];
      const f = r.hands[seat].concat(52 + ((seat - r.turn + 4) % 4), E.map((c, k) => { const o = R.exposedOwner(r, c); return 56 + 4 * k + (o < 0 ? 0 : (o - seat + 4) % 4); }));
      v2Eval(net, { f }, [f]);
      const q = net.bufs[net.bufs.length - 1];   // 16 格：第 m 格 = 亮子集 m（按 EXPOSABLE 的顺序，一张一位）比一张不亮多赚多少
      let best = 0, v = 0;
      for (let m = 1; m < 16; m++) if (q[m] > v && E.every((_, k) => !(m >> k & 1) || mine[k])) { v = q[m]; best = m; }
      return E.filter((_, k) => best >> k & 1);
    };
  }
  /* 复查（2026-12-26 用户：我第二圈出 ♦A 收他明着的羊，他能出却一直攥着，太蠢）：
   * 网络偶尔会漏掉一眼就该做的事，这种局面它 100 次里漏 1–7 次，一次平均亏 300 分。所以它想出的牌没照做下面几件事时，
   * 先猜几副别家的牌，两种出法各用网络四家打到底，留着要明显更合算才留着，否则照做（不是死规矩）。
   * 量过（C++，~/gongzhu-rl team/fast 的 exam / arena）：漏掉的几乎没了，整体 +0.5 ± 0.2（2 万副）。
   *   羊：我们队稳拿这一轮 → 把羊放进去；对方稳拿 → 别出羊
   *   猪：队友稳拿 → 别出猪；对方稳拿 → 送他猪
   *   我最后一家、对方赢着：桌上有羊没猪、我压得过 → 收；有猪没羊 → 躲开
   * 返回该从哪几张里挑，网络已经照做 / 不是这几种 → null */
  function plainMove(r, seat, card) {
    const t = trickState(r), legal = R.legalFor(r, seat);
    if (!t || legal.length < 2 || moonThreatOf(r, 5) >= 0) return null;
    const mate = mateOf(seat), unseen = unseenOf(r, seat), on = (c) => r.trick.some((p) => p.card === c);
    // 我出 c 以后谁稳拿这一轮（后面的人盖不过）；-1 = 说不准
    const taker = (c) => {
      const up = suitOf(c) === t.lead && rankOf(c) > t.topRank, top = up ? rankOf(c) : t.topRank;
      return t.left && unseen.some((x) => suitOf(x) === t.lead && rankOf(x) > top) ? -1 : up ? seat : t.topSeat;
    };
    const foe = (s) => s >= 0 && s !== seat && s !== mate, lists = [];
    if (legal.includes(SHEEP)) {
      if (t.topSeat === mate && taker(SHEEP) === mate) lists.push([SHEEP]);
      if (foe(taker(SHEEP))) lists.push(legal.filter((c) => c !== SHEEP));
    }
    if (legal.includes(PIG)) {
      if (t.topSeat === mate && taker(PIG) === mate) lists.push(legal.filter((c) => c !== PIG));
      if (foe(taker(PIG))) lists.push([PIG]);
    }
    if (!t.left && foe(t.topSeat) && on(PIG) !== on(SHEEP)) {
      const over = legal.filter((c) => suitOf(c) === t.lead && rankOf(c) > t.topRank);
      if (over.length && on(SHEEP)) lists.push(over);
      if (over.length && over.length < legal.length && on(PIG)) lists.push(legal.filter((c) => !over.includes(c)));
    }
    return lists.find((l) => !l.includes(card)) || null;
  }
  /* 网络前向的 WebAssembly 版（源码 scripts/gongzhu-review-net.c，和复盘用的是同一段），和 v2Eval 算出来一样、快十倍：往后推演要算几千次，JS 版在手机上等不起。
   * 先试带 SIMD 的，不认得就用不带的，再不行返回 null（用回 v2Q） */
  const WASM = ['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EA0AQQAhAkEAIQkDQCACQfCogIAAaiACQfCIgIAAaioCADgCACACQfSogIAAaiACQfSIgIAAaioCADgCACACQfiogIAAaiACQfiIgIAAaioCADgCACACQfyogIAAaiACQfyIgIAAaioCADgCACACQRBqIQIgDSAJQQRqIglHDQALCyAORQ0AIAlBAnQhAiAOIQkDQCACQfCogIAAaiACQfCIgIAAaioCADgCACACQQRqIQIgCUF/aiIJDQALC0HwqICAACESQQEhE0HwqICAACAKQQRqIAooAgAgBRCEgICAACEKIAUhA0EBIRQDQCASIRUgAyEWIBQiF0EBcUEMdCEYIBNBDHRBgCBxIhlB8KiAgABqIRoCQCAXQQFqIhRBAnRBgIiAgABqKAIAIgNBAEoiG0UNACADQQNxIQcgF0ECdEHQiICAAGooAgAhCEEAIQECQCADQQRJDQAgA0H8////B3EhBEEAIQJBACEBA0AgGiACaiIJIAggAmoiBioCADgCACAJQQRqIAZBBGoqAgA4AgAgCUEIaiAGQQhqKgIAOAIAIAlBDGogBkEMaioCADgCACACQRBqIQIgBCABQQRqIgFHDQALCyAHRQ0AIAggAUECdCIJaiECIBkgCWpB8KiAgABqIQkDQCAJIAIqAgA4AgAgAkEEaiECIAlBBGohCSAHQX9qIgcNAAsLIBhB8KiAgABqIRICQCAWQQFIDQBBACECQQAhGAJAIBZBAUYNACAWQf7///8HcSEHQQAhAiAVIQlBACEYA0AgGEECdEHw6ICAAGogAjYCACAYIAkqAgBDAAAAAF5qIgZBAnRB8OiAgABqIAJBAWo2AgAgBiAJQQRqKgIAQwAAAABeaiEYIAlBCGohCSACQQJqIgIgB0cNAAsLAkAgFkEBcUUNACAYQQJ0QfDogIAAaiACNgIAIBggFSACQQJ0aioCAEMAAAAAXmohGAtBACEEAkAgGEEESQ0AIBdBAnRBsIiAgABqKAIAIRZBACEJQQQhAgNAIAIhBAJAIANBAUgNACAWIAlBAnQiAkH86ICAAGooAgAiCCADbEECdGohCSAWIAJB+OiAgABqKAIAIhkgA2xBAnRqIQYgFiACQfTogIAAaigCACIcIANsQQJ0aiEHIBYgAkHw6ICAAGooAgAiAiADbEECdGohASAVIAhBAnRqKgIAIR0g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'];
  function fastQ(net) {
    let W = null;
    for (const b of WASM) if (!W) try { W = new WebAssembly.Instance(new WebAssembly.Module(b64bytes(b))).exports; } catch (_) { /* 换下一种 */ }
    if (!W) return null;
    const parts = [net.emb, net.b0]; net.WT.forEach((w, i) => parts.push(w, net.b[i]));
    const at = W.mem() / 4, need = Math.ceil(((at + parts.reduce((n, p) => n + p.length, 4096)) * 4 - W.memory.buffer.byteLength) / 65536);
    if (need > 0) W.memory.grow(need);
    net.sizes.forEach((n, i) => W.size(i, n));
    const f = new Float32Array(W.memory.buffer), I = new Int32Array(W.memory.buffer);
    parts.reduce((o, p) => (f.set(p, o), o + p.length), at);
    const F = W.init() / 4, Q = F + 2048;
    return (r, s, legal) => {
      const st = v2State(r, s), n = st.f.length;
      let p = F;
      I[p++] = n; I.set(st.f, p); p += n;
      for (const c of legal) { const a = v2Action(st, r, c); I[p++] = a.length - n; for (let k = n; k < a.length; k++) I[p++] = a[k]; }
      W.run(legal.length);
      return f.subarray(Q, Q + legal.length);
    };
  }
  /* 先猜手牌、再往后推演（2026-12-27）：猜牌网络看「谁先出了什么、第几轮垫的什么」，说出每张没露面的牌在各家手里的可能；照它抽一副一副的牌，
   * 网络最想出的 4 张各由四家照出牌网络打到底，别的牌平均多赚 10 分以上、超过 1.5 倍误差才换。边比边淘汰：看着翻不了身的早点不比，省下的时间多猜几副。
   * 整段在 WebAssembly 里跑（源码 ~/gongzhu-rl 分支 explore/team 的 team/fast/wasm/rollout.c，和训练用的 C++ 逐个局面核对过），打一副约 0.3 毫秒。
   * 返回 (局面, 座位, 网络想出的牌, rng, 最多猜几副, 最多想几毫秒) → 牌；浏览器跑不了 WebAssembly 时返回 null */
  const ROLL = ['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QQJ0QaCSgIAAaiEBA0AgASAHej4CACABQQRqIAdCf3wgB4MiB3o+AgAgAUEIaiAHQn98IAeDIgd6PgIAIAFBDGogB0J/fCAHgyIHej4CACAHQn98IAeDIQcgAUEQaiEBIABBfGoiAEECTw0ACwtBACAJNgLUkoCAAEHAkICAACAIQaCSgIAAIAkgAhCKgICAABoCQEEAKALUkoCAACIFQQFIDQBBACEKAkAgBUEESQ0A/QwAAAAAAQAAAAIAAAADAAAAIRJBACEBIAVB/P///wdxIgohAANAIBJBAf2rASIG/RsAQQJ0QZCNgIAAaiABQaCSgIAAav0ABAD9+gEiC/0fADgCACAG/QwBAAAAAQAAAAEAAAABAAAA/VAiE/0bAEECdEGQjYCAAGogAiABav0ABAAiFP0fADgCACAG/RsBQQJ0QZCNgIAAaiAL/R8BOAIAIBP9GwFBAnRBkI2AgABqIBT9HwE4AgAgBv0bAkECdEGQjYCAAGogC/0fAjgCACAT/RsCQQJ0QZCNgIAAaiAU/R8COAIAIAb9GwNBAnRBkI2AgABqIAv9HwM4AgAgE/0bA0ECdEGQjYCAAGogFP0fAzgCACABQRBqIQEgEv0MBAAAAAQAAAAEAAAABAAAAP2uASESIABBfGoiAA0ACyAFIApGDQELIApBAnQhASAFIAprIQUgCkEDdEGQjYCAAGohAANAIABBBGogAiABaioCADgCACAAIAFBoJKAgABqKAIAsjgCACAAQQhqIQAgAUEEaiEBIAVBf2oiBQ0ACwsCQAJAQQAoAqSJgIAADQBBACAD/QsEkJmAgABBACAD/QsEgJmAgABBACAD/QsE8JiAgABBACAD/QsE4JiAgABBACAD/QsE0JiAgABBACAD/QsEwJiAgABBACAD/QsEsJiAgABBACAD/QsEoJiAgABBACAD/QsEkJiAgABBACAD/QsEgJiAgABBACAD/QsE8JeAgABBACAD/QsE4JeAgABBACAD/QsE0JeAgABBACAD/QsEwJeAgABBACAD/QsEsJeAgABBACAD/QsEoJeAgABBACAD/QsEkJeAgABBACAD/QsEgJeAgABBACAD/QsE8JaAgABBACAD/QsE4JaAgABBACAD/QsE0JaAgABBACAD/QsEwJaAgABBACAD/QsEsJaAgABBACAD/QsEoJaAgABBACAD/QsEkJaAgABBACAD/QsEgJaAgABBACAD/QsE8JWAgABBACAD/QsE4JWAgABBACAD/QsE0JWAgABBACAD/QsEwJWAgABBACAD/QsEsJWAgABBACAD/QsEoJWAgABBACAD/QsEkJWAgABBACAD/QsEgJWAgABBACAD/QsE8JSAgABBACAD/QsE4JSAgABBACAD/QsE0JSAgABBACAD/QsEwJSAgABBACAD/QsEsJSAgABBACAD/QsEoJSAgABBACAD/QsEkJSAgABBACAD/QsEgJSAgABBACAD/QsE8JOAgABBACAD/QsE4JOAgABBACAD/QsE0JOAgABBACAD/QsEwJOAgABBACAD/QsEsJOAgABBACAD/QsEoJOAgABBACAD/QsEkJOAgABBACAD/QsEgJOAgABBACAD/QsE8JKAgABBACAD/QsE4JKAgABBACgClJKAgAAhFQwBC0HAkICAAEEAKAKUkoCAACIVIAJBwABqEIuAgIAAIRECQCAEQQFIDQBBACEJQQAhAQNAIAFB4JGAgABqLQAAIgBBgIiAgABqLAAAIQUCQCABQQNxDQAgAkHAAGogEUEBdGogAEHUC2o7AQAgEUEBaiERIAUhCQsgAkHAAGogEUEBdGogAUECdkE0bCAAakGwBmo7AQAgEUEBaiEKAkACQCAJIAVHDQAgCiERDAELIAJBwABqIApBAXRqIAAgCUE0bGpBiAxqOwEAIBFBAmohEQsgBCABQQFqIgFHDQALCwJAAkACQEEAKAKsiYCAACIWQQFIDQBBACEFQQAoAsyJgIAAIQECQAJAIBZBBEkNAEGwmoCAACABa0EQSQ0AQQAhACAWQfz///8HcSIFIQQDQCAAQbCagIAAaiABIABq/QACAP0LBAAgAEEQaiEAIARBfGoiBA0ACyAWIAVGDQELIAUhCQJAIBZBA3EiBEUNACAFIARqIQkgBUECdCEAA0AgAEGwmoCAAGogASAAaioCADgCACAAQQRqIQAgBEF/aiIEDQALCyAFIBZrQXxLDQAgCUECdCEKIBYgCWshCUGwmoCAACEFA0AgBSAKaiIAIAEgCmoiBCoCADgCACAAQQRqIARBBGoqAgA4AgAgAEEIaiAEQQhqKgIAOAIAIABBDGogBEEMaioCADgCACABQRBqIQEgBUEQaiEFIAlBfGoiCQ0ACwtBACgCyImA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fCANgyENIANBEGohAyABQXxqIgFBAUsNAAsLIBJBf2ohDgsCQCAOIAhMDQAgDiAQa0EBaiEBIAJBwABqIA5BAnRqIQMgCK0hDCAOrSENA0AgAygCACEAIAMgAkHAAGogCCAGQpX4qfqXt96bnn98IgZCHoggBoVCucuT59Htkay/f34iCUIbiCAJhULro8SZsbeS6JR/fiIJQj+IIAlCIIiFIAGtfkIgiKdqQQJ0aiIEKAIANgIAIAQgADYCACADQXxqIQMgAUF/aiEBIA1Cf3wiDSAMVQ0AC0EAIAY3A8iRgIAACwJAIBJBAUgNACAlIAVqQQJ0IRNBACEDIDdBxgFLIREgN0HHAUkhHwNAAkACQCARDQBBACACKALsBSIIQQEgAkHAAGogA2ooAgBBgIiAgABqLQAAdCIAQQAtALqRgIAAcRtBACACKALwBSIBIABBAC0AuZGAgABxG2pBACACKALoBSIQIABBAC0Au5GAgABxG2pBACACKALkBSISIABBAC0AvJGAgABxG2oiAA0BIDdBAWohNwwECyACKALsBSIIIAIoAvAFIgFqIAIoAugFIhBqIAIoAuQFIhJqIgANAEEAIQMMBAtBACAGQpX4qfqXt96bnn98IgY3A8iRgIAAIAZCHoggBoVCucuT59Htkay/f34iDUIbiCANhULro8SZsbeS6JR/fiINQj+IIA1CIIiFIACtfkIgiKchAAJAAkACQAJAAkAgHw0AQQAhBCAAIAFrIgBBAE4NASACQfAFaiEADAILAkBBASACQcAAaiADaigCACIFQYCIgIAAai0AAHQiDkEALQC5kYCAAHENAEEAIQQgACABayIAQQBODQAgAkHwBWohAAwDCwJAIA5BAC0AupGAgABxDQAgACAIayIAQQBODQBBASEEIAJB7AVqIQAgCCEBDAMLAkAgDkEALQC7kYCAAHENACAAIBBrIgBBAE4NAEECIQQgAkHoBWohACAQIQEMAwsgDkEALQC8kYCAAHENAyAAIBJODQNBAyEEIAJB5AVqIQAgEiEBDAILAkAgACAIayIBQQBODQAgAkHsBWohAEEBIQQgCCEBDAELAkAgASAQayIBQQBODQAgAkHoBWohAEECIQQgECEBDAELIAEgEk4NAiACQeQFaiEAQQMhBCASIQELIAJBwABqIANqKAIAIQULIAAgAUF/ajYCACACQcAFaiAEQQN0aiIBIAEpAwBCASAFrYaENwMACyATIANBBGoiA0cNAAsLC0GQmYCAAEG4kICAAEGIAfwKAAAgNkEDdEEYcSIDQZCZgIAAaiACQcAFaiADaikDACIGNwMAQQAhAEEAQQA2AsCagYAAAkAgBiACQZAGaiADaikDAEJ/hYMiBnunIgVFDQAgBUEDcSEBAkAgBUEESQ0AIAVB/ABxIQRBACEAQdCagYAAIQMDQCADIAZ6PgIAIANBBGogBkJ/fCAGgyIGej4CACADQQhqIAZCf3wgBoMiBno+AgAgA0EMaiAGQn98IAaDIgZ6PgIAIAZCf3wgBoMhBiADQRBqIQMgBCAAQQRqIgBHDQALCwJAIAFFDQAgAEECdEHQmoGAAGohAwNAIAMgBno+AgAgA0EEaiEDIAZCf3wgBoMhBiABQX9qIgENAAsLQQAgBTYCwJqBgAALIA9BA3FBAnNBA3QiA0GQmYCAAGogAkHABWogA2opAwAiBjcDAEEAIQBBAEEANgLEmoGAAAJAIAYgAkGQBmogA2opAwBCf4WDIgZ7pyIFRQ0AIAVBA3EhAQJAIAVBBEkNACAFQfwAcSEEQQAhAEGQm4GAACEDA0AgA0F0aiAGej4CACADQXhqIAZCf3wgBoMiBno+AgAgA0F8aiAGQn98IAaDIgZ6PgIAIAMgBkJ/fCAGgyIGej4CACAGQn98IAaDIQYgA0EQaiEDIAQgAEEEaiIARw0ACwsCQCABRQ0AIABBAnRBhJuBgABqIQMDQCADIAZ6PgIAIANBBGohAyAGQn98IAaDIQYgAUF/aiIBDQALC0EAIAU2AsSagYAACyAPQX9qQQNxQQN0IgNBkJmAgABqIAJBwAVqIANqKQMAIgY3AwBBACEAQQBBADYCyJqBgAACQCAGIAJBkAZqIANqKQMAQn+FgyIGe6ciBUUNACAFQQNxIQECQCAFQQRJDQAgBUH8AHEhBEEAIQBBxJuBgAAhAwNAIANBdGogBno+AgAgA0F4aiAGQn98IAaDIgZ6PgIAIANBfGogBkJ/fCAGgyIGej4CACADIAZCf3wgBoMiBno+AgAgBkJ/fCAGgyEGIANBEGohAyAEIABBBGoiAEcNAAsLAkAgAUUNACAAQQJ0QbibgYAAaiEDA0AgAyAGej4CACADQQRqIQMgBkJ/fCAGgyEGIAFBf2oiAQ0ACwtBACAFNgLImoGAAAtBrAIQjYCAgABBACgCxJKAgAAhAwsgAkGwBmokgICAgAAgAwvJAwIEfwF+IAFBgIiAgABqLQAAIQIgACwAfiEDAkACQCAALQB8IgRFDQACQCAALAB0QYCIgIAAai0AACIFIAJGDQAgACADakGBAWoiAiACLQAAQQEgBXRyOgAAIAAtAHwhBAwCCyAALACAASABTg0BIAAgAzoAfyAAIAE6AIABDAELIAAgAToAgAEgACADOgB/IAAgAC0AhQEiBEEBIAJ0IgJyOgCFASAAIAIgBHFFOgCGAUEAIQQLIAAgA0EDdGoiAiACKQMAQn4gAa0iBomDNwMAIAAgACkDYEIBIAaGIgaENwNgIAJBwABqIgIgAikDACAGhDcDACAAIATAakH0AGogAToAACAAIAAsAHxqQfgAaiADOgAAIAAgAC0AfEEBaiIBOgB8AkAgAcBBBEgNACAAQQA6AHwgACAALQB9QQFqOgB9IAAgACwAfyIBQQN0akEgaiIDIAMpAwBCASAAQfcAajAAAEL/////D4OGQgEgAEH2AGowAABC/////w+DhkIBIABB9QBqMAAAQv////8Pg4ZCASAAMAB0Qv////8Pg4aEhIRCgMj/n4CBIIOENwMAIAAgAToAfg8LIAAgA0EBakEDcToAfgvdAgMDfgF/AX4gACABQQN0aikDACECIAAtAHwhAQJAAkAgAC0AfQ0AIAFB/wFxDQBCASEDIAJCAYNCAFINAQsCQCABQf8BcUUNACACQv8/IAAsAHRBgIiAgABqLQAAIgGtwkINfkL/////D4OGIAKDIgQgBFAbIQMgACkDaCACgyIEUA0BIAFB/wFxIQUDQAJAIAUgBHoiBqdBgIiAgABqLQAAIgFHDQAgAC0AhgFFDQBCf0J+IAaJIgYgBkL/PyABrcJCDX5C/////w+DhoMgAoNQGyADgyEDCyAEQn98IASDIgRCAFINAAwCCwsCQCAAKQNoIAKDIgRQRQ0AIAIPCyAALQCFASEAIAIhAwNAAkAgACAEeiIGp0GAiICAAGosAAAiAXZBAXENAEJ/Qn4gBokiBiAGQv8/IAFBDWythoMgAoNQGyADgyEDCyAEQn98IASDIgRQRQ0ACwsgAwv1EQMVfwN+AX0jgICAgABBkANrIgUkgICAgABBACEGIAAgASAFEIuAgIAAIQcCQAJAAkACQEEAKALIiICAACIIQQFIDQBBACgC6IiAgAAhCSAIQQNxIQoCQCAIQQRJDQAgCEH8////B3EhC0EAIQxBACEGA0AgDEGgmoCAAGogCSAMaiINKgIAOAIAIAxBpJqAgABqIA1BBGoqAgA4AgAgDEGomoCAAGogDUEIaioCADgCACAMQayagIAAaiANQQxqKgIAOAIAIAxBEGohDCALIAZBBGoiBkcNAAsLAkAgCkUNACAGQQJ0IQwDQCAMQaCagIAAaiAJIAxqKgIAOAIAIAxBBGohDCAKQX9qIgoNAAsLQQAoAuSIgIAAIQ4gBSEPIAdBA0wNAiAIQQFIDQEgBSEPA0AgDiAIIA8uAQZsQQJ0aiEJIA4gCCAPLgEEbEECdGohBiAOIAggDy4BAmxBAnRqIQsgDiAIIA8uAQBsQQJ0aiEQQQAhDCAIIQ0DQCAMQaCagIAAaiIKIAsgDGoqAgAgECAMaioCAJIgBiAMaioCAJIgCSAMaioCAJIgCioCAJI4AgAgDEEEaiEMIA1Bf2oiDQ0ACyAPQQhqIQ8gB0EHSiEMIAdBfGoiDSEHIAwNAAsgDSEHDAILIAdBA0wNAkEAKALkiICAACEOCyAFIQ8DQCAPQQhqIQ8gB0EHSyEMIAdBfGoiDSEHIAwNAAsgDSEHCyAIQQFIDQAgB0UNACAIQXxxIQsgCEEDcSEQIAhBBEkhEQNAIA4gCCAPLgEAbEECdGohCUEAIQoCQCARDQBBACEMQQAhCgNAIAxBoJqAgABqIg0gDSoCACAJIAxqIg0qAgCSOAIAIAxBpJqAgABqIgYgBioCACANQQRqKgIAkjgCACAMQaiagIAAaiIGIAYqAgAgDUEIaioCAJI4AgAgDEGsmoCAAGoiBiAGKgIAIA1BDGoqAgCSOAIAIAxBEGohDCALIApBBGoiCkcNAAsLAkAgEEUNACAKQQJ0IQwgECENA0AgDEGgmoCAAGoiCiAKKgIAIAkgDGoqAgCSOAIAIAxBBGohDCANQX9qIg0NAAsLIA9BAmohDyAHQX9qIgcNAAsLAkACQCADQQFODQBBACESDAELIAhB/P///wdxIRMgCEEDcSEUIAAgAUEDdGohFSAFQRBqIRYgBUEIciEXQQAoArD6gIAAIRhBACESQQAhAQNAIAUgAiABQQJ0IhlqKAIAIgpB8AFqOwEAIApBgIiAgABqLAAAIQ0CQAJAIAAtAHwNACAFQaUCOwECQQIhDAwBCwJAIA1B/wFxIAAsAHRBgIiAgABqLQAARg0AIAVBpgI7AQJBAiEMDAELIAVBpwI7AQJBAiEMIAogACwAgAFMDQAgBUGkAjsBBEEDIQwLQv8/IA1BDWythkJ+IAqtIhqGgyAVKQMAIAApA2CEQn+FgyIbeyEcQgEgGoYhGgJAIBtCAFINACAFIAxBAXRyQZIGOwEAIAxBAWohDAsgBSAMQQF0ciIKIBynQZMGajsBACAKQQRqIA1BpwZqOwEAIApBAmogDUECdEGg+oCAAGooAgAiDUGfBmpBpgYgDUEHSBs7AQAgDEEDaiEPAkAgGkKAyP+fgIEgg1ANACAFIA9BAXRqQasGOwEAIAxBBGohDwsCQCAYQQBIDQAgBSAPQQF0aiAYOwEAIA9BAWohDwsCQAJAAkAgCEEBSA0AQQAhDQJAIAhBBEkNAEEAIQxBACENA0AgDEGguoCAAGogDEGgmoCAAGoqAgA4AgAgDEGkuoCAAGogDEGkmoCAAGoqAgA4AgAgDEGouoCAAGogDEGomoCAAGoqAgA4AgAgDEGsuoCAAGogDEGsmoCAAGoqAgA4AgAgDEEQaiEMIBMgDUEEaiINRw0ACwsCQCAURQ0AIA1BAnQhDCAUIQ0DQCAMQaC6gIAAaiAMQaCagIAAaioCADgCACAMQQRqIQwgDUF/aiINDQALC0EAKALkiICAACERQQAoAsiIgIAAIQcgBSEQIA9BBE4NAQwCC0EAKALkiICAACERQQAoAsiIgIAAIQcLAkAgB0EBSA0AIBEgByAFLgEGbEECdGohCSARIAcgBS4BBGxBAnRqIQYgESAHIAUuAQJsQQJ0aiELIBEgByAFLgEAbEECdGohEEEAIQwgByENA0AgDEGguoCAAGoiCiALIAxqKgIAIBAgDGoqAgCSIAYgDGoqAgCSIAkgDGoqAgCSIAoqAgCSOAIAIAxBBGohDCANQX9qIg0NAAsCQCAPQQhPDQAgD0F8aiEPIBchEAwCCyARIAcgBS4BDmxBAnRqIQkgESAHIAUuAQxsQQJ0aiEGIBEgByAFLgEKbEECdGohCyARIAcgBS4BCGxBAnRqIRBBACEMIAchDQNAIAxBoLqAgABqIgogCyAMaioCACAQIAxqKgIAkiAGIAxqKgIAkiAJIAxqKgIAkiAKKgIAkjgCACAMQQRqIQwgDUF/aiINDQALIA9BeGohDyAWIRAMAQsgD0F4aiAPQXxqIA9BB0siDBshDyAWIBcgDBshEAsCQCAPRQ0AIAdBAUgNACAHQXxxIQsgB0EDcSEOA0AgESAHIBAuAQBsQQJ0aiEJQQAhCgJAIAdBBEkNAEEAIQxBACEKA0AgDEGguoCAAGoiDSANKgIAIAkgDGoiDSoCAJI4AgAgDEGkuoCAAGoiBiAGKgIAIA1BBGoqAgCSOAIAIAxBqLqAgABqIgYgBioCACANQQhqKgIAkjgCACAMQay6gIAAaiIGIAYqAgAgDUEMaioCAJI4AgAgDEEQaiEMIAsgCkEEaiIKRw0ACwsCQCAORQ0AIApBAnQhDCAOIQ0DQCAMQaC6gIAAaiIKIAoqAgAgCSAMaioCAJI4AgAgDEEEaiEMIA1Bf2oiDQ0ACwsgEEECaiEQIA9Bf2oiDw0ACwsgBCAZakHAiICAAEGguoCAABCMgICAACoCACIdOAIAIAEgEiAdIAQgEkECdGoqAgBeGyESIAFBAWoiASADRw0ACwsgBUGQA2okgICAgAAgEgv3HAcBfgN/AX4CfwF+BH8BfgJAIAAgAUEDdGopAwAiA3unIgRFDQAgBEEDcSEFQQAhBiADIQcCQCAEQQRJDQAgBEH8AHEhCEEAIQYgAiEJIAMhBwNAIAkgB3o9AQAgCUECaiAHQn98IAeDIgd6PQEAIAlBBGogB0J/fCAHgyIHej0BACAJQQZqIAdCf3wgB4MiB3o9AQAgB0J/fCAHgyEHIAlBCGohCSAIIAZBBGoiBkcNAAsLIAVFDQAgAiAGQQF0aiEJA0AgCSAHej0BACAJQQJqIQkgB0J/fCAHgyEHIAVBf2oiBQ0ACwsCQCAAKQNgIgp7pyIJRQ0AIAkhBSAEIQYgCiEHAkAgCUEBcUUNACACIARBAXRqIAp6p0E0ajsBACAJQX9qIQUgBEEBaiEGIApCf3wgCoMhBwsgBCAJaiEEIAlBAUYNACAFQQFqIQUgAiAGQQF0aiEJA0AgCSAHeqdBNGo7AQAgCUECaiAHQn98IAeDIgd6p0E0ajsBACAHQn98IAeDIQcgCUEEaiEJIAVBfmoiBUECTw0ACwsCQCAALAB8IgZBAUgNACAGQQNxIQsCQAJAIAZBBE8NAEEAIQgMAQsgBkH8AHEhDCACIARBAXRqIQlBACEIA0AgCSAAIAhqIgVB9ABqLAAAQegAajsBACAJQQJqIAVB9QBqLAAAQegAajsBACAJQQRqIAVB9gBqLAAAQegAajsBACAJQQZqIAVB9wBqLAAAQegAajsBACAJQQhqIQkgDCAIQQRqIghHDQALIAQgCGohBAsgC0UNACAEIAtqIQUgCCAAakH0AGohCSACIARBAXRqIQQDQCAEIAksAABB6ABqOwEAIAlBAWohCSAEQQJqIQQgC0F/aiILDQALIAUhBAsCQCAAIAFBA3EiDUEDdGpBIGopAwAiB1ANACACIARBAXRqIQkDQAJAAkAgB3qnIgVBCkcNAEENIQUMAQsCQCAFQSNGDQBBDyAFQXNqIAVBL0YbIQUMAQtBDiEFCyAJIAVBnAFqOwEAIAlBAmohCSAEQQFqIQQgB0J/fCAHgyIHUEUNAAsLAkAgACABQQFqQQNxIgtBA3RqQSBqKQMAIgdQDQAgAiAEQQF0aiEJA0ACQAJAIAd6pyIFQQpHDQBBDSEFDAELAkAgBUEjRw0AQQ4hBQwBC0EPIAVBc2ogBUEvRhshBQsgCSAFQawBajsBACAJQQJqIQkgBEEBaiEEIAdCf3wgB4MiB0IAUg0ACwsCQCAAIAFBA3FBAnMiDEEDdGpBIGopAwAiB1ANACACIARBAXRqIQkDQAJAAkAgB3qnIgVBCkcNAEENIQUMAQsCQCAFQSNHDQBBDiEFDAELQQ8gBUFzaiAFQS9GGyEFCyAJIAVBvAFqOwEAIAlBAmohCSAEQQFqIQQgB0J/fCAHgyIHQgBSDQALCwJAIAAgAUF/akEDcSIOQQN0akEgaikDACIHUA0AIAIgBEEBdGohCQNAAkACQCAHeqciBUEKRw0AQQ0hBQwBCwJAIAVBI0cNAEEOIQUMAQtBDyAFQXNqIAVBL0YbIQULIAkgBUHMAWo7AQAgCUECaiEJIARBAWohBCAHQn98IAeDIgdCAFINAAsLAkAgACALakGBAWoiBS0AACIJQQFxRQ0AIAIgBEEBdGpB3AE7AQAgBEEBaiEEIAUtAAAhCQsCQCAJQQJxRQ0AIAIgBEEBdGpB3QE7AQAgBEEBaiEEIAUtAAAhCQsCQCAJQQRxRQ0AIAIgBEEBdGpB3gE7AQAgBEEBaiEEIAUtAAAhCQsCQCAJQQhxRQ0AIAIgBEEBdGpB3wE7AQAgBEEBaiEECwJAIAAgDGpBgQFqIgUtAAAiCUEBcUUNACACIARBAXRqQeABOwEAIARBAWohBCAFLQAAIQkLAkAgCUECcUUNACACIARBAXRqQeEBOwEAIARBAWohBCAFLQAAIQkLAkAgCUEEcUUNACACIARBAXRqQeIBOwEAIARBAWohBCAFLQAAIQkLAkAgCUEIcUUNACACIARBAXRqQeMBOwEAIARBAWohBAsCQCAAIA5qQYEBaiIFLQAAIglBAXFFDQAgAiAEQQF0akHkATsBACAEQQFqIQQgBS0AACEJCwJAIAlBAnFFDQAgAiAEQQF0akHlATsBACAEQQFqIQQgBS0AACEJCwJAIAlBBHFFDQAgAiAEQQF0akHmATsBACAEQQFqIQQgBS0AACEJCwJAIAlBCHFFDQAgAiAEQQF0akHnATsBACAEQQFqIQQLIAIgBEEBdGogBkHoAWo7AQAgBEEBaiEJAkAgACwAcCIFQQBIDQAgAiAJQQF0aiAFQf8BcSABa0EDcUGoAnI7AQAgBEECaiEJCwJAIABB8QBqLAAAIgRBAEgNACACIAlBAXRqIARB/wFxIAFrQQNxQawCcjsBACAJQQFqIQkLAkAgAEHyAGosAAAiBEEASA0AIAIgCUEBdGogBEH/AXEgAWtBA3FBsAJyOwEAIAlBAWohCQsCQCAAQfMAaiwAACIEQQBIDQAgAiAJQQF0aiAEQf8BcSABa0EDcUG0AnI7AQAgCUEBaiEJCyACIAlBAXRqQbiC6Ak2AQAgCUECaiEIAkAgBkUNACACIAhBAXRqIAAtAH8gAWtBA3FB7AFyOwEAIAlBA2ohCAsCQCAAIA1BA3RqQcAAaikDACIHe6ciBEUNAAJAAkAgBEEBcQ0AIAQhCSAIIQUMAQsgAiAIQQF0aiAHeqdBvwJqOwEAIARBf2ohCSAIQQFqIQUgB0J/fCAHgyEHCyAIIARqIQggBEEBRg0AIAlBAWohCSACIAVBAXRqIQQDQCAEIAd6p0G/Amo7AQAgBEECaiAHQn98IAeDIgd6p0G/Amo7AQAgB0J/fCAHgyEHIARBBGohBCAJQX5qIglBAk8NAAsLAkAgACALQQN0akHAAGopAwAiB3unIgRFDQACQAJAIARBAXENACAEIQkgCCEFDAELIAIgCEEBdGogB3qnQfMCajsBACAEQX9qIQkgCEEBaiEFIAdCf3wgB4MhBwsgCCAEaiEIIARBAUYNACAJQQFqIQkgAiAFQQF0aiEEA0AgBCAHeqdB8wJqOwEAIARBAmogB0J/fCAHgyIHeqdB8wJqOwEAIAdCf3wgB4MhByAEQQRqIQQgCUF+aiIJQQFLDQALCwJAIAAgDEEDdGpBwABqKQMAIgd7pyIERQ0AAkACQCAEQQFxDQAgBCEJIAghBQwBCyACIAhBAXRqIAd6p0GnA2o7AQAgBEF/aiEJIAhBAWohBSAHQn98IAeDIQcLIAggBGohCCAEQQFGDQAgCUEBaiEJIAIgBUEBdGohBANAIAQgB3qnQacDajsBACAEQQJqIAdCf3wgB4MiB3qnQacDajsBACAHQn98IAeDIQcgBEEEaiEEIAlBfmoiCUEBSw0ACwsCQCAAIA5BA3RqQcAAaikDACIHe6ciBEUNAAJAAkAgBEEBcQ0AIAQhCSAIIQUMAQsgAiAIQQF0aiAHeqdB2wNqOwEAIARBf2ohCSAIQQFqIQUgB0J/fCAHgyEHCyAIIARqIQggBEEBRg0AIAlBAWohCSACIAVBAXRqIQQDQCAEIAd6p0HbA2o7AQAgBEECaiAHQn98IAeDIgd6p0HbA2o7AQAgB0J/fCAHgyEHIARBBGohBCAJQX5qIglBAUsNAAsLAkAgBkEBSA0AIAZBAXEhDAJAAkAgBkEBRw0AQQAhBQwBCyAGQf4AcSELIAIgCEEBdGohBEEAIQUDQCAEIAAgBWoiCUH0AGosAAAgCUH4AGotAAAgAWtBA3FBNGxqQdsDajsBACAEQQJqIAlB9QBqLAAAIAlB+QBqLQAAIAFrQQNxQTRsakHbA2o7AQAgBEEEaiEEIAsgBUECaiIFRw0ACyAIIAVqIQgLIAxFDQAgAiAIQQF0aiAAIAVqIgRB9ABqLAAAIARB+ABqLQAAIAFrQQNxQTRsakHbA2o7AQAgCEEBaiEIC0GvBSEJAkAgAEE4aigCAEGAwP8fcSIMRUECQX9BACAAKQMgQoDA/x+DIgdQIgUbQQEgAEEoaikDAEKAwP8fgyIPUCILGyAAQTBqKAIAQYDA/x9xIgQbIg5BAEhyQQFHDQAgBEUgDyAHhFByRQ0AIAsgBXJFDQBBAyAOIAwbIgRBf0wNACAAIARBA3RqQSBqKQMAQoDA/x+De6dBB0kNACAEIAFrQQNxQasFaiEJCyACIAhBAXRqIgQgCTsBAEEAIANC/z+De6ciCTYCoPqAgABBACADQoDA/x+De6ciBTYCpPqAgABBACADQoCAgOD/D4N7pyIBNgKo+oCAAEEAIANCgICAgIDw/weDe6ciCzYCrPqAgAAgBEESaiAALAB9IgxBhAZqQZAGIAxBDEgbOwEAIARBBGpB2QUgCSAKQv8/g3unams7AQAgBEEIakHnBSAFIApCgMD/H4N7p2prOwEAIARBDGpB9QUgASAKQoCAgOD/D4N7p2prOwEAIARBEGpBgwYgCyAKQoCAgICA8P8Hg3unams7AQAgBEECaiAJQQYgCUEGSRtBsAVyOwEAIARBBmogBUEGIAVBBkkbQbcFajsBACAEQQpqIAFBBiABQQZJG0G+BWo7AQAgBEEOaiALQQYgC0EGSRtBxQVqOwEAIAhBCmohAQJAAkAgBkUNAAJAIAAtAIYBRQ0AIAIgAUEBdGpBkQY7AQAgCEELaiEBC0EAQawGNgKw+oCAACAGQQFIDQEgAEH0AGohCUGsBiEFA0BBrgYhBAJAAkAgCS0AACIAQQpGDQACQCAAQSNHIABBL0dxDQBBrwYhBCAFQa4GRw0BCyAAwEFzakEMSw0BQa0GIQQgBUGsBkcNAQtBACAENgKw+oCAACAEIQULIAlBAWohCSAGQX9qIgYNAAwCCwtBAEF/NgKw+oCAAAsgAQvOCAITfwR9AkAgACgCAEECSA0AIAAoAgAhAiAAQQRqIQNBASEEQQEhBQNAIAEhBiADIAUiB0ECdCIIaigCACEJIAdBAXFBDHQhCiAEQQx0QYAgcSILQaC6gIAAaiEMIAAgCGoiCEEsaigCACENAkAgAyAHQQFqIgVBAnRqKAIAIg5BAUgiDw0AIAhByABqKAIAIRAgDkEDcSERQQAhEgJAIA5BBEkNACAOQfz///8HcSETQQAhB0EAIRIDQCAMIAdqIgggECAHaiIUKgIAOAIAIAhBBGogFEEEaioCADgCACAIQQhqIBRBCGoqAgA4AgAgCEEMaiAUQQxqKgIAOAIAIAdBEGohByATIBJBBGoiEkcNAAsLIBFFDQAgECASQQJ0IghqIQcgCyAIakGguoCAAGohCANAIAggByoCADgCACAHQQRqIQcgCEEEaiEIIBFBf2oiEQ0ACwsgCkGguoCAAGohAQJAIAlBAUgNACAJQQFxIRJBACEHQQAhCgJAIAlBAUYNACAJQf7///8HcSERQQAhByAGIQhBACEKA0AgCkECdEHA+oCAAGogBzYCACAKIAgqAgBDAAAAAF5qIhRBAnRBwPqAgABqIAdBAWo2AgAgFCAIQQRqKgIAQwAAAABeaiEKIAhBCGohCCAHQQJqIgcgEUcNAAsLAkAgEkUNACAKQQJ0QcD6gIAAaiAHNgIAIAogBiAHQQJ0aioCAEMAAAAAXmohCgtBACETAkAgCkEESQ0AQQAhCEEEIQcDQCAHIRMCQCAPDQAgDSAIQQJ0IgdBzPqAgABqKAIAIhAgDmxBAnRqIQggDSAHQcj6gIAAaigCACIJIA5sQQJ0aiEUIA0gB0HE+oCAAGooAgAiCyAObEECdGohESANIAdBwPqAgABqKAIAIgcgDmxBAnRqIRIgBiAQQQJ0aioCACEVIAYgCUECdGoqAgAhFiAGIAtBAnRqKgIAIRcgBiAHQQJ0aioCACEYIAwhByAOIRADQCAHIBEqAgAgF5QgEioCACAYlJIgFCoCACAWlJIgCCoCACAVlJIgByoCAJI4AgAgEkEEaiESIBFBBGohESAUQQRqIRQgCEEEaiEIIAdBBGohByAQQX9qIhANAAsLIBMhCCATQQRqIgcgCk0NAAsLIBMgCk8NACAPDQAgDkF+cSESIA5BAXEhCQNAIA0gE0ECdEHA+oCAAGooAgAiByAObEECdGohECAGIAdBAnRqKgIAIRVBACEUAkAgDkEBRg0AQQAhFCAMIQcgECEIA0AgByAHKgIAIAgqAgAgFZSSOAIAIAdBBGoiESARKgIAIAhBBGoqAgAgFZSSOAIAIAdBCGohByAIQQhqIQggEiAUQQJqIhRHDQALCwJAIAlFDQAgASAUQQJ0IgdqIgggCCoCACAQIAdqKgIAIBWUkjgCAAsgE0EBaiITIApHDQALCyAEQQFqIQQgBSACSA0ACwsgAQuNBwQBfwN+Cn8DfQJAIABBAUgNAEEAKAKEkoCAAEEBaiEBQQApA8iRgIAAIQIDQCACIgNCqvDT9K/uvLc8fCECAkAgA0KV+Kn6l7fem55/fCIEQh6IIASFQrnLk+fR7ZGsv39+IgRCG4ggBIVC66PEmbG3kuiUf34iBEI/iCAEQiCIhUIDfkIgiKciBUECdEHAmoGAAGooAgAiBkUNACACQh6IIAKFQrnLk+fR7ZGsv39+IgRCG4ggBIVC66PEmbG3kuiUf35CP4inIAVqIgdBAWoiCCAHQX5qIAhBA0kbIgdBAnRBwJqBgABqKAIAIghFDQAgA0LU4Kfp39z57vgAfCECIAEgB2pBA3EiCUGRmoCAAGotAAAgBUE0bCADQr/o/e7HpZvTWnwiBEIeiCAEhUK5y5Pn0e2RrL9/fiIEQhuIIASFQuujxJmxt5LolH9+IgRCP4ggBEIgiIUgBq1+QiCIp0ECdGpB0JqBgABqIgooAgAiBkGAiICAAGotAAB2QQFxDQAgASAFakEDcSILQZGagIAAai0AACAHQTRsIAJCHoggAoVCucuT59Htkay/f34iBEIbiCAEhULro8SZsbeS6JR/fiIEQj+IIARCIIiFIAitfkIgiKdBAnRqQdCagYAAaiIHKAIAIgVBgIiAgABqLQAAdkEBcQ0AAkAgC0HQAWxB0JKAgABqIgggBUECdCIMaioCACAJQdABbEHQkoCAAGoiDSAGQQJ0Ig5qKgIAkiAIIA5qKgIAIA0gDGoqAgCSkyIPQwAAAABgDQAgA0Lp2NHj95PYihd8IgJCHoggAoVCucuT59Htkay/f34iA0IbiCADhULro8SZsbeS6JR/fiIDQj+IIANCIIiFp7NDAACAL5QhEEMAAAAAIRECQCAPQwAAIMJdDQAgD0M7qrg/lCIPIA+PXSEIAkACQCAPi0MAAABPXUUNACAPqCEMDAELQYCAgIB4IQwLIA8gDCAIayIIspMiD0M8lR08lENEWGM9kiAPlEPw/XU+kiAPlEMYcjE/kiAPlEMAAIA/kiAIQRd0QYCAgPwDar6UIRELIBAgEWANAQsgCiAFNgIAIAtBA3RBkJmAgABqIgggCCkDAEIBIAWthkIBIAathoQiA4U3AwAgByAGNgIAIAlBA3RBkJmAgABqIgUgBSkDACADhTcDAAsgAEF/aiIADQALQQAgAjcDyJGAgAALC9IGAw1/AX4BfCOAgICAAEGQAWsiAySAgICAAAJAAkAgAEEASg0AQQAoAsCRgIAAIQQMAQsgAUECdEGQkoCAAGohBQNAQSgQjYCAgAAgA0EIakGQmYCAAEGIAfwKAAAgA0EIaiAFKAIAEIiAgIAAIANBCGpBACgChJKAgAAiBhCPgICAACEHAkBBACgCxJKAgAAiCEEBSA0AQQAhBEGAjoCAACEJQZCSgIAAIQoDQAJAIAEgBEYNAEEBIAR0IAJxRQ0AIANBCGpBkJmAgABBiAH8CgAAIAooAgAiC0GAiICAAGotAAAhDCADLACGASENAkACQCADLQCEASIORQ0AAkAgAywAfEGAiICAAGotAAAiDyAMRg0AIANBCGogDWpBgQFqIgwgDC0AAEEBIA90cjoAACADLQCEASEODAILIAsgAywAiAFMDQEgAyANOgCHASADIAs6AIgBDAELIAMgCzoAiAEgAyANOgCHASADIAMtAI0BIg5BASAMdCIMcjoAjQEgAyAMIA5xRToAjgFBACEOCyADQQhqIA1BA3RqIgwgDCkDAEJ+IAutIhCJgzcDACADIAMpA2hCASAQhiIQhDcDaCAMQcAAaiIMIAwpAwAgEIQ3AwAgA0EIaiAOwGpB9ABqIAs6AAAgA0EIaiADLACEAWpB+ABqIA06AAAgAyADLQCEAUEBaiILOgCEAQJAAkAgC8BBBEgNACADQQhqIAMsAIcBIg1BA3RqQSBqIgtCASADMAB9Qv////8Pg4ZCASADMAB8Qv////8Pg4aEQgEgAzAAfkL/////D4OGhEIBIAMwAH9C/////w+DhoRCgMj/n4CBIIMgCykDAIQ3AwAgA0EAOgCEASADIAMtAIUBQQFqOgCFAQwBCyANQQFqQQNxIQ0LIAMgDToAhgEgA0EIaiAGEI+AgIAAIQ0gCUEQaiILIAsrAwBEAAAAAAAA8D+gOQMAIAkgCSsDACANIAdrtyIRoDkDACAJQQhqIg0gDSsDACARIBGioDkDAAsgCkEEaiEKIAlBGGohCSAIIARBAWoiBEcNAAsLQQBBACgCwJGAgABBAWoiBDYCwJGAgAAgAEEBSiEJIABBf2ohACAJDQALCyADQZABaiSAgICAACAEC5ESBAJ/An4GfwF+I4CAgIAAQYABayICJICAgIAAAkAgACwAfUEMSg0AA0ACQCAALQB8DQAgACkDKCAAKQMghCAAKQMwhCAAKQM4hHtCEFENAgsCQAJAIAAgACwAfiIDEImAgIAAIgQgBEJ/fINCAFINACAAIAR6pxCIgICAAAwBCwJAIARC/z+DIgV7pyIGRQ0AIAZBA3EhB0EAIQgCQCAGQQRJDQAgBkEMcSEJQQAhCCACQcAAaiEKA0AgCiAFej4CACAKQQRqIAVCf3wgBYMiBXo+AgAgCkEIaiAFQn98IAWDIgV6PgIAIApBDGogBUJ/fCAFgyIFej4CACAFQn98IAWDIQUgCkEQaiEKIAkgCEEEaiIIRw0ACwsgB0UNACACQcAAaiAIQQJ0aiEKA0AgCiAFej4CACAKQQRqIQogBUJ/fCAFgyEFIAdBf2oiBw0ACwsCQCAEQoDA/x+DIgV7pyILRQ0AAkACQCALQQNxIgkNACALIQcgBiEIDAELIAJBwABqIAZBAnRqIQogCyEHIAYhCANAIAogBXo+AgAgCkEEaiEKIAdBf2ohByAIQQFqIQggBUJ/fCAFgyEFIAlBf2oiCQ0ACwsgBiALaiEGIAtBBEkNACAHQQFqIQcgAkHAAGogCEECdGohCgNAIAogBXo+AgAgCkEEaiAFQn98IAWDIgV6PgIAIApBCGogBUJ/fCAFgyIFej4CACAKQQxqIAVCf3wgBYMiBXo+AgAgBUJ/fCAFgyEFIApBEGohCiAHQXxqIgdBAUsNAAsLAkAgBEKAgICAgPD/B4MiBXunIgtFDQACQAJAIAtBA3EiCQ0AIAshByAGIQgMAQsgAkHAAGogBkECdGohCiALIQcgBiEIA0AgCiAFej4CACAKQQRqIQogB0F/aiEHIAhBAWohCCAFQn98IAWDIQUgCUF/aiIJDQALCyAGIAtqIQYgC0EESQ0AIAdBAWohByACQcAAaiAIQQJ0aiEKA0AgCiAFej4CACAKQQRqIAVCf3wgBYMiBXo+AgAgCkEIaiAFQn98IAWDIgV6PgIAIApBDGogBUJ/fCAFgyIFej4CACAFQn98IAWDIQUgCkEQaiEKIAdBfGoiB0EBSw0ACwsCQCAEQoCAgOD/D4MiBXunIgtFDQACQAJAIAtBA3EiCQ0AIAshByAGIQgMAQsgAkHAAGogBkECdGohCiALIQcgBiEIA0AgCiAFej4CACAKQQRqIQogB0F/aiEHIAhBAWohCCAFQn98IAWDIQUgCUF/aiIJDQALCyAGIAtqIQYgC0EESQ0AIAdBAWohByACQcAAaiAIQQJ0aiEKA0AgCiAFej4CACAKQQRqIAVCf3wgBYMiBXo+AgAgCkEIaiAFQn98IAWDIgV6PgIAIApBDGogBUJ/fCAFgyIFej4CACAFQn98IAWDIQUgCkEQaiEKIAdBfGoiB0ECTw0ACwsgACACQcAAaiAAIAMgAkHAAGogBiACEIqAgIAAQQJ0aigCABCIgICAAAsgACwAfUENSA0ACwsgACABQQN0akEgaikDACIEQi+Ip0EBcSEJIARCgMD/H4MiBXunIQYCQAJAIARCgIiAgIABg0IAUg0AIAlFDQBBACEIIAZFDQELIARCgICAgIABgyEMIARCgAiDIQRByAEhCgJAIAZBDUYNAEEAIQogBVANAANAIApBASAFeqciB0F1aiAHQRlGG2shCiAFQn98IAWDIgVCAFINAAsLIAogACkDaCIFp0EZdkEBcXRB5ABByAEgBUKAgICAgAGDUBtBACAMQgBSIgobaiEIAkAgBFANACAIQeQAQcgBIAVCgAiDUBsiB0EAIAdrIgcgCRsgByAKGyAHIAZBDUYbaiEICyAJRQ0AIAhBAUECIAVCgICAgICAIINQG3QhCAsgACABQQJzQQN0akEgaikDACIEQi+Ip0EBcSEGIARCgMD/H4MiBXunIQsCQAJAIARCgIiAgIABg0IAUg0AIAZFDQBBACEJIAtFDQELIARCgICAgIABgyEMIARCgAiDIQRByAEhCgJAIAtBDUYNAEEAIQogBVANAANAIApBASAFeqciB0F1aiAHQRlGG2shCiAFQn98IAWDIgVCAFINAAsLIAogACkDaCIFp0EZdkEBcXRB5ABByAEgBUKAgICAgAGDUBtBACAMQgBSIgobaiEJAkAgBFANACAJQeQAQcgBIAVCgAiDUBsiB0EAIAdrIgcgBhsgByAKGyAHIAtBDUYbaiEJCyAGRQ0AIAlBAUECIAVCgICAgICAIINQG3QhCQsgACABQQFzQQN0akEgaikDACIEQi+Ip0EBcSELIARCgMD/H4MiBXunIQMCQAJAIARCgIiAgIABg0IAUg0AIAtFDQBBACEGIANFDQELIARCgICAgIABgyEMIARCgAiDIQRByAEhCgJAIANBDUYNAEEAIQogBVANAANAIApBASAFeqciB0F1aiAHQRlGG2shCiAFQn98IAWDIgVCAFINAAsLIAogACkDaCIFp0EZdkEBcXRB5ABByAEgBUKAgICAgAGDUBtBACAMQgBSIgobaiEGAkAgBFANACAGQeQAQcgBIAVCgAiDUBsiB0EAIAdrIgcgCxsgByAKGyAHIANBDUYbaiEGCyALRQ0AIAZBAUECIAVCgICAgICAIINQG3QhBgsgACABQQNzQQN0akEgaikDACIEQi+Ip0EBcSELIARCgMD/H4MiBXunIQMCQAJAIARCgIiAgIABg0IAUg0AIAtFDQBBACEKIANFDQELIARCgICAgIABgyEMIARCgAiDIQRByAEhCgJAIANBDUYNAEEAIQogBVANAANAIApBASAFeqciB0F1aiAHQRlGG2shCiAFQn98IAWDIgVCAFINAAsLIAogACkDaCIFp0EZdkEBcXRB5ABByAEgBUKAgICAgAGDUBtBACAMQgBSIgcbaiEKAkAgBFANACAKQeQAQcgBIAVCgAiDUBsiAEEAIABrIgAgCxsgACAHGyAAIANBDUYbaiEKCyALRQ0AIApBAUECIAVCgICAgICAIINQG3QhCgsgAkGAAWokgICAgAAgCSAIaiAGIApqawsLOwEAQYAICzQAAAAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQICAgICAgICAgICAgIDAwMDAwMDAwMDAwMD'];
  function fastRoll(net, bel) {
    let W = null;
    for (const b of ROLL) if (!W) try { W = new WebAssembly.Instance(new WebAssembly.Module(b64bytes(b))).exports; } catch (_) { /* 换下一种 */ }
    if (!W) return null;
    const nets = [net, bel].map((n) => [n, [n.emb, n.b0].concat(...n.WT.map((w, i) => [w, n.b[i]]))]);
    const need = Math.ceil((W.mem() + nets.reduce((n, x) => x[1].reduce((m, p) => m + p.length * 4, n), 65536) - W.memory.buffer.byteLength) / 65536);
    if (need > 0) W.memory.grow(need);
    let at = W.mem();
    nets.forEach(([n, parts], k) => {
      W.net(k, n.sizes.length - 1); n.sizes.forEach((x, l) => W.size(k, l, x));
      const f = new Float32Array(W.memory.buffer); parts.reduce((o, p) => (f.set(p, o), o + p.length), at / 4);
      at = W.place(k, at);
    });
    const I = new Int32Array(W.memory.buffer, W.in(), 96), O = new Float32Array(W.memory.buffer, W.out(), 26), S = new Float64Array(W.memory.buffer, W.sum(), 39);
    return (r, seat, card, rng, most, ms) => {
      const plays = r.history.reduce((a, h) => a.concat(h.plays), []).concat(r.trick), hand = r.hands[seat], t0 = Date.now();
      I[0] = plays.length; plays.forEach((p, i) => { I[1 + i] = p.card; });
      I.set([plays.length ? plays[0].seat : r.turn].concat(R.EXPOSABLE.map((c) => R.exposedOwner(r, c)), seat, hand.length, hand), 53);
      const n = W.prep(rng() * 4294967296 >>> 0, rng() * 4294967296 >>> 0);
      if (n < 2) return card;
      const ids = Array.from({ length: n }, (_, i) => i), b = ids.find((i) => O[2 * i] === card);
      if (b === undefined) return card;
      let want = ids.filter((i) => i !== b).sort((x, y) => O[2 * y + 1] - O[2 * x + 1]).slice(0, 3);
      const stat = (i) => { const k = S[3 * i + 2], m = S[3 * i] / k; return [m, Math.sqrt(Math.max(0, S[3 * i + 1] / k - m * m) / (k - 1))]; };
      for (let k = 0; k < most && want.length && (k < 24 || Date.now() - t0 < ms);) {
        k = W.go(8, b, want.reduce((m, i) => m | 1 << i, 0));
        if (k >= 24) want = want.filter((i) => { const [m, se] = stat(i); return m + 1.5 * se >= 10; });
      }
      let best = card, top = 0;
      for (const i of want) { const [m, se] = stat(i); if (m > 10 && m > 1.5 * se && m > top) { top = m; best = O[2 * i]; } }
      return best;
    };
  }
  function netBest(net, r, seat, cards) {
    if (cards.length < 2) return cards[0];
    if (net.fast === undefined) net.fast = fastQ(net);
    const q = net.fast ? net.fast(r, seat, cards) : v2Q(net, r, seat, cards);
    let b = 0;
    for (let i = 1; i < q.length; i++) if (q[i] > q[b]) b = i;
    return cards[b];
  }
  // 从 w 出 c，四家都照网络打到底，两队差多少分。十六张分牌都有主了就不用再打
  function playOn(net, w, seat, c) {
    const x = R.cloneRound(w);
    R.playCard(x, seat, c);
    while (!R.isRoundOver(x)) {
      R.playCard(x, x.turn, netBest(net, x, x.turn, R.legalFor(x, x.turn)));
      if (!x.trick.length && x.captured[0].length + x.captured[1].length + x.captured[2].length + x.captured[3].length === 16) break;
    }
    return 2 * teamUtil(R.roundScores(x), seat);
  }
  // 网络想出 a、照做该出 b：猜 24 副牌（慢的手机最多想 ms 毫秒，至少 6 副），每副两种出法都打到底；a 平均多赚 20 分以上、且超过 1.5 倍误差才出 a
  function playOut(net, r, seat, a, b, rng, ms) {
    const t0 = Date.now(), gain = [];
    for (let k = 0; k < 24 && (k < 6 || Date.now() - t0 < ms); k++) {
      const w = determinize(r, seat, rng);
      gain.push(playOn(net, w, seat, a) - playOn(net, w, seat, b));
    }
    const n = gain.length, m = gain.reduce((x, y) => x + y, 0) / n;
    const se = Math.sqrt(gain.reduce((x, y) => x + (y - m) * (y - m), 0) / n / (n - 1));
    return m > 20 && m > 1.5 * se ? a : b;
  }
  /* 往后推演（2026-12-26 用户：我出 ♥K 收红桃是为了不让对家收齐全红，这种时候机器人也该牺牲一点自己）：
   * 考下来网络单看一眼，有人快收齐红桃时常常判错（该破没破、不用破却白白牺牲），最后几轮也算不细。所以这两种时候都把它最想出的 4 张
   * 放进同一批猜出来的牌里各打到底，别的牌平均多赚 10 分以上、超过 1 倍误差才换。
   * 猜 24 副，最多想 ms 毫秒（至少 6 副）。量过的数见 ~/gongzhu-rl explore/team 的 team/fast/RESULTS.md 第 12 节 */
  const LAST = 6;
  function lookAhead(net, r, seat, card, rng, ms) {
    const legal = R.legalFor(r, seat);
    if (legal.length < 2) return card;
    const q = Array.from(net.fast ? net.fast(r, seat, legal) : v2Q(net, r, seat, legal));
    const cand = [card].concat(legal.map((c, i) => [c, q[i]]).filter((x) => x[0] !== card).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]));
    const t0 = Date.now(), sum = cand.map(() => 0), sq = cand.map(() => 0);
    let n = 0;
    for (; n < 24 && (n < 6 || Date.now() - t0 < ms); n++) {
      const w = determinize(r, seat, rng);
      let v0 = 0;
      cand.forEach((c, i) => {
        const v = playOn(net, w, seat, c);
        if (!i) v0 = v; else { sum[i] += v - v0; sq[i] += (v - v0) * (v - v0); }
      });
    }
    let best = 0, top = 0;
    for (let i = 1; i < cand.length; i++) {
      const m = sum[i] / n, se = Math.sqrt(Math.max(0, sq[i] / n - m * m) / (n - 1));
      if (m > 10 && m > se && m > top) { top = m; best = i; }
    }
    return cand[best];
  }
  let belief = null;
  function makeTeamNet(net, ms, bel) {
    const base = withMate((r, seat) => netBest(net, r, seat, R.legalFor(r, seat)), true), roll = bel ? fastRoll(net, bel) : null;
    return function teamNetPolicy(r, seat, rng) {
      const c = base(r, seat, rng);
      if (roll && (r.trickNo >= 2 || moonThreatOf(r) >= 0)) return roll(r, seat, c, rng, 256, ms || 800);
      if (13 - r.trickNo <= LAST || moonThreatOf(r) >= 0) return lookAhead(net, r, seat, c, rng, ms || 800);
      const plain = plainMove(r, seat, c);
      return plain ? playOut(net, r, seat, c, netBest(net, r, seat, plain), rng, ms || 800) : c;
    };
  }
  Object.assign(TIERS, {
    teamEasy: () => (r, seat, rng) => (sparePig(r, seat) ? withoutPig(basicPolicy, r, seat, rng) : basicPolicy(r, seat, rng)),
    teamNormal: () => {
      const w = typeof self !== 'undefined' ? self.GONGZHU_DMC : (typeof globalThis !== 'undefined' ? globalThis.GONGZHU_DMC : null);
      const p = withMate(w ? makeMlp(loadNet(w)) : countingPolicy);
      return withStop(function teamNormal(r, seat, rng) {   // 拦全红：对方在收才拦，每局两队分差 +19.7 ± 1.3（7,100 副成对比，2026-12-26）
        const only = sheepForMate(r, seat);
        if (!only) return p(r, seat, rng);
        if (only.length === 1) return only[0];
        const d = R.cloneRound(r);
        d.hands[seat] = d.hands[seat].filter((c) => only.includes(c) || suitOf(c) !== suitOf(only[0]));   // 能压过去的先拿掉，剩下的照旧问网络
        return p(d, seat, rng);
      }, true);
    },
    teamHard: () => {
      const net = teamNet('net');
      return net ? makeTeamNet(net) : TIERS.teamHardOld();
    },
    teamHardLite: () => {   // 联机：服务器上所有房间共用一个核，复查最多想 0.2 秒（几十局才遇上一次）
      const net = teamNet('net');
      return net ? makeTeamNet(net, 200) : TIERS.teamHardOld();
    },
    teamGuess: (ms) => {   // 高手 + 先猜手牌再推演（2026-12-27 夜里练的，还没上线，单机加 ?gzguess=b 试）；猜牌网络在 gongzhu-teambel.js
      const net = teamNet('net'), g = typeof self !== 'undefined' ? self : globalThis;
      if (!net || !g.GONGZHU_TEAM_BEL) return TIERS.teamHard();
      return makeTeamNet(net, ms || 800, belief || (belief = loadV2Net(g.GONGZHU_TEAM_BEL)));
    },
    teamHardOld: () => {   // 不用 v2 网络筛牌：它估的是「我自己赚多少」，会先把帮队友的那张筛掉
      return withMate(makeIsmcts(Object.assign({}, GEN2, { iterations: 300, dealer: makeMemory({ recent: 1, slack: 4, infer: 1 }).dealer, rollout: teamRoll, util: teamUtil })), true);
    },
  });
  const tierCache = {};
  function policyForTier(tier) {
    return tierCache[tier] || (tierCache[tier] = (TIERS[tier] || TIERS.normal)());
  }
  /* 亮牌：入门不亮；普通按模拟比较；高手（单机 / 联机）载入 v2 网络时用网络估值（makeV2Exposer，猜 3 副），没载入时退回模拟（300 / 30 次） */
  const EXPOSERS = {
    easy: () => neverExpose,
    normal: () => makeExposer({ samples: 30 }),
    hard: () => { const net = v2Net(); return net ? makeV2Exposer(net, 3) : makeExposer({ samples: 300 }); },
    hardLite: () => { const net = v2Net(); return net ? makeV2Exposer(net, 3) : makeExposer({ samples: 30 }); },
    hardFull: () => EXPOSERS.hard(),
  };
  // 对家组队：明牌照普通档那样按自己的分决定。试过改成按两队之差，没有差别（−5.7 ± 7.1，1600 副）。高手用专门练的小网络（makeTeamExposer），没下来时同普通
  Object.assign(EXPOSERS, {
    teamEasy: EXPOSERS.easy, teamNormal: EXPOSERS.normal, teamHardOld: EXPOSERS.normal,
    teamHard: () => { const net = teamNet('x'); return net ? makeTeamExposer(net) : EXPOSERS.normal(); },
    teamHardLite: () => EXPOSERS.teamHard(),  teamGuess: () => EXPOSERS.teamHard(),
  });
  const exposerCache = {};
  function exposerForTier(tier) {
    return exposerCache[tier] || (exposerCache[tier] = (EXPOSERS[tier] || EXPOSERS.normal)());
  }

  return {
    TIERS, policyForTier, EXPOSERS, exposerForTier, makeExposer, neverExpose,
    trickState, unseenOf, marginal, moonThreatOf, determinize, rollout, utility,
    randomPolicy, basicPolicy, countingPolicy, makePimc, makeIsmcts, tacticalMove, withTactics, evidenceWeight,
    FEAT_DIM, baseFeatures, actionFeatures, mlpForward, makeMlp, loadNet,
    teamUtil, teamRoll, makeMemory, inferredDeal, GEN2, v2Net,
    v2State, v2Action, loadV2Net, v2Eval, v2Q, makeV2Filter, makeV2Exposer, makeTeamExposer, plainMove, makeTeamNet,
  };
});
