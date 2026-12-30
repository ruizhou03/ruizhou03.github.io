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
    // 一个字一个字地转会先堆出十几 MB 的临时东西（联机服务器内存小，2026-12-29）：有 Buffer 用 Buffer，浏览器里直接写进数组
    if (typeof Buffer === 'function' && Buffer.from) return new Uint8Array(Buffer.from(str, 'base64'));
    const s = atob(str), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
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

  /* 猪被别家明了，第一轮黑桃它出不来（除非那家黑桃只剩它）：手里的 ♠A / ♠K 以后多半要替人收猪，趁这一轮把最大的扔掉。
   * 普通档的网络不懂明牌的这条规矩，三次里有两次出小的（高手不到两成）。同一副牌成对比：改掉的每次 +36.9 ± 9.6 分，摊到每局约 +2.8（1,324 副，2026-12-27 刁钻测试第六十二轮）。
   * 「我最后一家、这一轮没猪，就扔 ♠A / ♠K」也量过：−5.4 ± 14.9，没用，别加。mate = 对家组队时队友的座位（他明的猪不归这里管） */
  function dumpSpade(r, seat, mate) {
    if (!r.trick.length || !r.firstOfSuit || R.leadSuitOf(r) !== SPADE || r.trick.some((p) => p.card === PIG)) return -1;
    const owner = R.exposedOwner(r, PIG);
    if (owner < 0 || owner === seat || owner === mate) return -1;
    const legal = R.legalFor(r, seat).filter((c) => suitOf(c) === SPADE);
    if (legal.length < 2) return -1;
    const top = maxBy(legal, rankOf);
    return rankOf(top) > rankOf(PIG) ? top : -1;
  }
  function withDump(policy, team) {
    return function dumper(r, seat, rng) {
      const c = dumpSpade(r, seat, team ? mateOf(seat) : -1);
      return c >= 0 ? c : policy(r, seat, rng);
    };
  }

  const TIERS = {
    easy: () => basicPolicy,
    normal: () => {
      const w = typeof self !== 'undefined' ? self.GONGZHU_DMC : (typeof globalThis !== 'undefined' ? globalThis.GONGZHU_DMC : null);
      return withStop(withDump(withTactics(w ? makeMlp(loadNet(w)) : countingPolicy)));
    },
    hard: () => hardMemPolicy(),       // 单机高手
    hardLite: () => hardMemPolicy(),   // 联机高手（同一个）
    /* 大师（2026-12-29 起）= 专门练的出牌网络 + 先猜手牌再往后推演（makeClassicNet），毫无保留；gongzhu-classicnet.js 没下到就用原来的大师 hardFull */
    master: (ms, most) => {
      const w = (typeof self !== 'undefined' ? self : globalThis).GONGZHU_CLASSIC;
      return byHearts('classic', (w && makeClassicNet(loadV2Net(w.net), ms, w, most)) || TIERS.hardFull(), (net, bel, wasm) => makeClassicNet(net, ms, { bel, wasm }, most));
    },
    masterLite: () => TIERS.master(100, 256),   // 联机大师：一步最多想 0.1 秒
    hardFull: () => hardPolicy(3000),  // 2026-12-15 以前的高手、2026-12-29 以前的大师：完整记牌、会从出过的牌反推手牌；单机 ?gzhard=0 高手用它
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
  /* 变压器给谁（2026-12-27 刁钻测试第六十三轮：四家组队普通、同一副牌成对比，用上的那局平均 +345 ± 44，摊到每局两队分差 +13.5 ± 1.9，7,069 副）。网络只学过「自己多得分」，不懂队友翻倍也是我们赚：
   *   队友快把 13 张红桃收齐了（独自收了 ≥ SLAM_AT 张，全红是 +200 / +400），这一轮稳是他的 → 给他（原来只给一成）；
   *   队友吃到了羊、猪已经在别人那，眼下总分是正的 → 也给他；
   *   队友收齐了，羊和变压器也都在他那 → 连猪一起给（大满贯，猪变正分）；
   *   对方快收齐了、这一轮眼看归他 → 别把变压器给他。
   * 帮队友送红桃、给对方送猪也量过，没差别。经典一个人打量过，差 12 ± 11，不用管 */
  const SLAM_AT = 10;
  const hisCards = (r, seat) => r.captured[seat].concat(r.trick.map((p) => p.card));   // 这一轮归他的话，他吃到的牌
  function nearSlam(r, seat) {   // 只有他收了红桃，算上这一轮至少 SLAM_AT 张
    const h = redHolder(r);
    return !!h && h.seat === seat && hisCards(r, seat).filter(isHeart).length >= SLAM_AT;
  }
  function giftForMate(r, seat) {   // 该给队友的那张；没有就 -1
    const t = trickState(r), mate = mateOf(seat);
    if (!t || t.topSeat !== mate) return -1;
    if (t.left && unseenOf(r, seat).some((c) => suitOf(c) === t.lead && rankOf(c) > t.topRank)) return -1;
    const legal = R.legalFor(r, seat);
    const under = (c) => legal.includes(c) && (suitOf(c) !== t.lead || rankOf(c) < t.topRank);
    if (!under(DOUBLER) && !under(PIG)) return -1;
    const his = hisCards(r, mate), ctx = R.scoreCtx(r), slam = nearSlam(r, mate);
    if (under(PIG) && his.includes(SHEEP) && his.includes(DOUBLER) && his.filter(isHeart).length === 13) return PIG;
    if (!under(DOUBLER) || !(slam || (r.played[PIG] && !his.includes(PIG)))) return -1;
    let all = his;
    if (slam) {   // 当他收齐了算：吃了明着的猪，全红可能一分不剩，翻倍也没用
      all = his.filter((c) => !isHeart(c));
      for (let k = 0; k < 13; k++) all.push(HEART * 13 + k);
    }
    return R.scoreCaptured(all, ctx).total > 0 ? DOUBLER : -1;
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
  /* 组队高手、大师用的网络（2026-12-26 用户定：队友和对手都换）：专门按「两队之差」自博弈练出来的网络，直接出它最想出的那张，不搜索（一步约 1 毫秒）。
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
   * 能出的每一张各由四家照出牌网络打到底，别的牌平均更赚、超过 1 倍误差就换（一眼就该做的事不照做的：多赚 20 分、2 倍）。
   * 边比边淘汰：看着翻不了身的早点不比，省下的时间多猜几副。
   * （2026-12-28 前只比网络最想出的 4 张、多赚 10 分且超过 1.5 倍误差才换：放宽以后整局对打每局多 9.2 ± 4.4，500 副，RESULTS.md 第 15 节）
   * 猜几副：猜够 least 副才停（最多想 ms 毫秒）；想得快的接着猜到 most 副，但不超过 SPARE 毫秒——反正机器人出牌前本来就要停 0.4 秒。
   * 几条线程可以分着猜：各自 roll.run（种子不同）→ 把几份交给 roll.pick 合起来挑（gongzhu-ai-worker.js 的「帮手」）。
   * 整段在 WebAssembly 里跑（源码 ~/gongzhu-rl 分支 explore/team 的 team/fast/wasm/rollout.c，和训练用的 C++ 逐个局面核对过），打一副约 0.3 毫秒。
   * wasm：带 SIMD 的、不带的各一份，和猜牌网络放在同一个文件 gongzhu-teambel.js 里（team/export-site.js 生成）。
   * 返回 (局面, 座位, 网络想出的牌, rng, 至少几副, 最多几副, 最多想几毫秒) → 牌；浏览器跑不了 WebAssembly 时返回 null */
  const SPARE = 360;
  /* classic = 经典大师：推演程序是另编的一份，算的是「自己 − 另三家平均」的 3 倍（unit 除回来）；基准是护栏说该出的那张时，换成别的都算不照做；
   * 只比网络最想出的 4 张、多赚 5 分且超过 1.5 倍误差才换（像组队那样每张都比、放宽门槛：对打 −1.5 ± 6.0，240 副，没更强还多花四成时间） */
  /* 省内存（2026-12-29：联机服务器只有 256MB，一次把几套都备齐撑爆过）：真轮到那种红桃分制才把那一套装进 WebAssembly，解开的猜牌网络装完就放手；bel 传打包的那份（{ sizes, w… }） */
  function fastRoll(net, bel, wasm, classic) {
    // 红桃通行算法：推演程序要用带 heart 开关的那份（gongzhu-heart.js），网络还是同一份；没下到时这一步只用网络想出的牌。bel.std = 专门按通行算法练的那套（见 byHearts），只算通行算法
    if (!wasmOf(wasm)) return null;
    let face, std;
    const of = (r) => {
      if (!bel.std && r.rules.hearts !== 'classic') return face === undefined ? (face = fastRollOf(net, bel, wasm, classic, 0)) : face;
      const w = bel.std ? wasm : ((typeof self !== 'undefined' ? self : globalThis).GONGZHU_HEART || {})[classic ? 'classic' : 'team'];
      if (std === undefined && w) std = fastRollOf(net, bel, w, classic, 1);
      return std || null;
    };
    const run = (r, ...a) => { const f = of(r); return f ? f(r, ...a) : null; }, pick = rollPick(classic);
    return Object.assign((r, seat, card, ...how) => pick(card, [run(r, seat, card, ...how)]), { run, pick });
  }
  const mods = new Map();   // 编译好的程序：同一份只编一次；浏览器一种都不认得 → null
  function wasmOf(list) {
    if (!mods.has(list[0])) {
      let m = null;
      for (const b of list) if (!m) try { m = new WebAssembly.Module(b64bytes(b)); } catch (_) { /* 换下一种 */ }
      mods.set(list[0], m);
    }
    return mods.get(list[0]);
  }
  const rollUnit = (classic) => (classic ? 3 : 1), rollMore = (classic) => (classic ? 5 : 0);
  const rollStat = (s, i, unit) => { const k = s[3 * i + 2], m = s[3 * i] / k; return [m / unit, Math.sqrt(Math.max(0, s[3 * i + 1] / k - m * m) / (k - 1)) / unit]; };
  /* 猜牌网络的新结构（2026-12-30，组队大师）：52 张牌各一个记号 + 一个全局记号，几层注意力互相看（rollout.c 的 cards）。
   * 打包的样子 { cards: [宽, 层数 + 256 × 另猜每家每门几张, 头], w: int8, s: 每 96 个一个缩放 } → 一整串 float32 */
  function loadCards(json) {
    const w = b64bytes(json.w), s = b64f32(json.s), q = new Int8Array(w.buffer, w.byteOffset, w.byteLength);
    return { cards: json.cards, p: Float32Array.from(q, (x, i) => x * s[i / 96 | 0]) };
  }
  // 返回「猜一批」的 run；装不进去返回 null
  function fastRollOf(net, packed, wasm, classic, heart) {
    const bel = packed.cards ? loadCards(packed) : loadV2Net(packed);
    if (heart && !packed.std) {   // 猜牌网络没见过通行算法：那一格照按点数的来（新结构里是全局记号的第 37 行，前面是 36 行牌的来历、52 张牌、4 门花色）
      if (bel.cards) { const D = bel.cards[0]; bel.p.copyWithin((37 + 56 + 37) * D, (37 + 56 + 36) * D, (37 + 56 + 37) * D); }
      else { const H = bel.sizes[1]; bel.emb.copyWithin(313 * H, 312 * H, 313 * H); }
    }
    const unit = rollUnit(classic), MORE = rollMore(classic);
    let W = null;
    try { W = new WebAssembly.Instance(wasmOf(wasm)).exports; } catch (_) { return null; }
    const nets = [net, bel].map((n) => [n, n.cards ? [n.p] : [n.emb, n.b0].concat(...n.WT.map((w, i) => [w, n.b[i]]))]);
    const need = Math.ceil((W.mem() + nets.reduce((n, x) => x[1].reduce((m, p) => m + p.length * 4, n), 65536) - W.memory.buffer.byteLength) / 65536);
    if (need > 0) W.memory.grow(need);
    let at = W.mem();
    nets.forEach(([n, parts], k) => {
      if (n.cards) W.cards(k, ...n.cards, at);
      else { W.net(k, n.sizes.length - 1); n.sizes.forEach((x, l) => W.size(k, l, x)); }
      const f = new Float32Array(W.memory.buffer); parts.reduce((o, p) => (f.set(p, o), o + p.length), at / 4);
      at = n.cards ? at + n.p.length * 4 : W.place(k, at);
    });
    if (heart) W.heart(1);
    if (!classic && W.exact) W.exact(4);   // 组队：推演到最后 4 轮不再照网络打，四家看着牌打到最好、直接算出结果。每局多 10.4 ± 2.6 分（1,500 副），不多花时间；经典试过没用
    const I = new Int32Array(W.memory.buffer, W.in(), 96), O = new Float32Array(W.memory.buffer, W.out(), 26), S = new Float64Array(W.memory.buffer, W.sum(), 39);
    // 猜一批 → { cards 能出的牌, b 基准是第几张, plain 哪几张是「一眼就该做的」不照做, sum 每张 [差的和, 差的平方和, 几副] }；没什么可比的返回 null
    return function run(r, seat, card, rng, least, most, ms) {
      const plays = r.history.reduce((a, h) => a.concat(h.plays), []).concat(r.trick), hand = r.hands[seat], t0 = Date.now();
      I[0] = plays.length; plays.forEach((p, i) => { I[1 + i] = p.card; });
      I.set([plays.length ? plays[0].seat : r.turn].concat(R.EXPOSABLE.map((c) => R.exposedOwner(r, c)), seat, hand.length, hand), 53);
      const n = W.prep(rng() * 4294967296 >>> 0, rng() * 4294967296 >>> 0);
      if (n < 2) return null;
      const ids = Array.from({ length: n }, (_, i) => i), cards = ids.map((i) => O[2 * i]), b = cards.indexOf(card);
      if (b < 0) return null;
      const duty = classic && tacticalMove(r, seat) === card;
      const plain = cards.map((c, i) => i !== b && (classic ? duty : !!plainMove(r, seat, c))), spare = Math.min(SPARE, ms);
      let want = ids.filter((i) => i !== b);
      if (classic) want = want.sort((x, y) => O[2 * y + 1] - O[2 * x + 1]).slice(0, 3);
      for (let k = 0; want.length && k < most;) {
        const t = Date.now() - t0;
        if (k >= 24 && t >= (k < least ? ms : spare)) break;
        k = W.go(8, b, want.reduce((m, i) => m | 1 << i, 0));
        if (k >= 24) want = want.filter((i) => { const [m, se] = rollStat(S, i, unit); return m + 1.5 * se >= (plain[i] ? 20 : MORE); });
      }
      return { cards, b, plain, sum: Array.from(S) };
    };
  }
  function rollPick(classic) {
    const unit = rollUnit(classic), MORE = rollMore(classic), SURE = classic ? 1.5 : 1;
    return function pick(card, parts) {
      const p = parts.filter(Boolean);
      if (!p.length) return card;
      const { cards, b, plain } = p[0], sum = p[0].sum.map((_, i) => p.reduce((t, x) => t + x.sum[i], 0));
      let best = card, top = 0;
      cards.forEach((c, i) => {
        if (i === b || sum[3 * i + 2] < 2) return;
        const [m, se] = rollStat(sum, i, unit);
        const least = plain[i] ? 20 : MORE;
        if (m + 1.5 * se >= least && m > least && m > (plain[i] ? 2 : SURE) * se && m > top) { top = m; best = c; }
      });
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
  /* 原来那份往后推演的程序红桃分值写死按点数（91 分制）；200 分制（rules.hearts = classic）要用 gongzhu-heart.js 那份（见 fastRoll）。
   * 那份没下到时不能照错的分去算：经典大师退回 hardFull（搜索）、组队大师用出牌网络 + JS 的 lookAhead，都照真分 */
  const canRoll = (r) => r.rules.hearts !== 'classic' || !!(typeof self !== 'undefined' ? self : globalThis).GONGZHU_HEART;
  /* 200 分制另有专门练的出牌、猜牌网络（2026-12-30 用户点了「单机、联机都换」）：gongzhu-heart-team.js / gongzhu-heart-classic.js，推演程序还是 gongzhu-heart.js 那份。
   * 每一步看这局的规则：200 分制、两个文件都下到了就用专门的，否则用原来那个机器人（91 分制一点没变）。
   * 用这份代码新旧整局对打：经典（每人）明牌开 +18 ± 7（500 副）；组队（两队分差）明牌关 +9 ± 6（450 副），明牌开 −1 ± 12（1,000 副，看不出更强；随机明牌时 +43 ± 12）。见 ~/gongzhu-rl 分支 explore/heart-std 的 classic/RESULTS.md */
  function byHearts(kind, old, make) {
    let mine = null;
    const of = (r) => {
      if (r.rules.hearts !== 'classic') return old;
      if (mine) return mine;
      const g = typeof self !== 'undefined' ? self : globalThis, w = g.GONGZHU_HEART && g.GONGZHU_HEART_NET && g.GONGZHU_HEART_NET[kind];
      return w ? (mine = make(loadV2Net(w.net), Object.assign({ std: 1 }, w.bel), g.GONGZHU_HEART[kind]) || old) : old;
    };
    const policy = { [old.name]: (r, seat, rng) => of(r)(r, seat, rng) }[old.name];
    policy.quick = (r) => { const p = of(r); return p.quick ? p.quick(r) : null; };
    if (!old.roll) return policy;
    return Object.assign(policy, { plan: (r, ...a) => of(r).plan(r, ...a), roll: Object.assign((r, ...a) => of(r).roll(r, ...a), { run: (r, ...a) => of(r).roll.run(r, ...a), pick: old.roll.pick }) });
  }
  function makeTeamNet(net, ms, bel, most) {
    const base = withMate((r, seat) => netBest(net, r, seat, R.legalFor(r, seat)), true), roll = bel ? fastRoll(net, bel.net, bel.wasm) : null;
    // 这一步要猜手牌往后推演的，返回 { from: 以哪张当基准 }，不用的直接返回 { card }
    function plan(r, seat, rng) {
      const c = base(r, seat, rng), far = canRoll(r) && (r.trickNo >= 2 || moonThreatOf(r) >= 0);
      if (!(roll && far) && (13 - r.trickNo <= LAST || moonThreatOf(r) >= 0)) return { card: lookAhead(net, r, seat, c, rng, ms || 800) };
      const plain = plainMove(r, seat, c);
      if (roll && far) return { from: plain ? netBest(net, r, seat, plain) : c };
      return { card: plain ? playOut(net, r, seat, c, netBest(net, r, seat, plain), rng, ms || 800) : c };
    }
    function teamNetPolicy(r, seat, rng) {
      const p = plan(r, seat, rng);
      return p.from === undefined ? p.card : roll(r, seat, p.from, rng, 256, most || 1024, ms || 800);
    }
    let fast;   // 不猜手牌、只用同一个网络（联机一口气想太久时用）：不另装一份
    return Object.assign(teamNetPolicy, { plan, roll, quick: () => fast || (fast = makeTeamNet(net, 50)) });
  }
  /* 经典大师（2026-12-29 用户点头「单机、联机都换」）：专门按「自己 − 另三家平均」自博弈练的出牌网络 + 猜牌网络，从第 3 轮起每步猜手牌、照网络打到底再挑（和组队大师同一套）。
   * 对原来的大师（v2 网络筛 2 张 + 搜 1,000 次）每人每局多 42 ± 5 分（明牌开，720 副）/ 16 ± 2（明牌关，640 副）；光出牌网络不推演也多 14 ± 4 / 14 ± 2。
   * 来历和成绩见 ~/gongzhu-rl 分支 explore/classic-master 的 classic/RESULTS.md。不给 bel 就只出网络想出的（联机一口气想太久时用）；浏览器跑不了 WebAssembly 时返回 null */
  function makeClassicNet(net, ms, bel, most) {
    const roll = bel ? fastRoll(net, bel.bel, bel.wasm, true) : null;
    if (bel && !roll) return null;
    function plan(r, seat, rng) {
      if (roll && !canRoll(r)) return { card: policyForTier('hardFull')(r, seat, rng) };
      const legal = R.legalFor(r, seat), duty = tacticalMove(r, seat), c = duty >= 0 ? duty : netBest(net, r, seat, legal);
      return roll && legal.length > 1 && (r.trickNo >= 2 || moonThreatOf(r) >= 0) ? { from: c } : { card: c };
    }
    function classicNetPolicy(r, seat, rng) {
      const p = plan(r, seat, rng);
      return p.from === undefined ? p.card : roll(r, seat, p.from, rng, 256, most || 1024, ms || 800);
    }
    let fast;   // 同 makeTeamNet 的 quick
    return Object.assign(classicNetPolicy, { plan, roll, quick: () => fast || (fast = makeClassicNet(net)) });
  }
  /* 组队高手（2026-12-28 用户：削弱，但不是削智商——眼前明显该做的照做，拿掉人做不到的完美记牌和很久以后的推算；没削过的那版单独开成「大师」）：
   *   记性和经典高手同一套（makeMemory）：分牌、♦QKA、最近一轮、自己出过的、谁断了哪门都记得，别的小牌只记得大概。照记得的样子猜 4 副，网络各看一眼取平均，挑最想出的；
   *   一眼就该做的几件事（plainMove）一律照做，不再琢磨「留着会不会更赚」；
   *   只有两种时候往后想：有人快收齐红桃（摆在桌上谁都看得见）；要把猪垫给队友、或者羊还不稳就放出去。照样只凭记得的猜 12 副、比 3 张，
   *   红桃那种多赚 20 分以上、超过 1.5 倍误差才换，猪羊那种只要别的更好就换。
   * 量过（项目文件 gongzhu-master/）：普通水平的人坐进来，6 局一盘和经典高手场差不多难 */
  function makeTeamHuman(net) {
    const mem = makeMemory({ recent: 1, slack: 4, infer: 1 }), VIEWS = 4, WORLDS = 12;
    const ask = (r, seat, legal) => (net.fast ? net.fast(r, seat, legal) : v2Q(net, r, seat, legal));
    let want = null;   // 这一步每张能出的牌，网络有多想出（几副平均）
    const best = (cards) => cards.reduce((b, c) => (want.get(c) > want.get(b) ? c : b));
    const base = withMate((r, seat) => best(R.legalFor(r, seat)), true);
    return function teamHuman(r, seat, rng) {
      const legal = R.legalFor(r, seat);
      if (legal.length < 2) return legal[0];
      if (net.fast === undefined) net.fast = fastQ(net);
      want = new Map(legal.map((c) => [c, 0]));
      for (let k = 0; k < VIEWS; k++) {
        const q = ask(mem.dealer(r, seat, rng), seat, legal), top = Math.max(...q), all = top + Math.log(q.reduce((t, x) => t + Math.exp(x - top), 0));
        legal.forEach((c, i) => want.set(c, want.get(c) + q[i] - all));
      }
      const c = base(r, seat, rng), plain = plainMove(r, seat, c);
      if (plain) return best(plain);
      const t = trickState(r), other = legal.find((x) => x !== c), sure = plainMove(r, seat, other);
      if (sure && sure.length === 1 && sure[0] === c) return c;   // 这张就是一眼该出的
      const odd = !!t && (c === SHEEP || (c === PIG && t.topSeat === mateOf(seat)));   // 羊放得不稳、猪垫给队友：多想一下
      if (!odd && moonThreatOf(r) < 0) return c;
      const cand = [c].concat(legal.filter((x) => x !== c).sort((a, b) => want.get(b) - want.get(a)).slice(0, 2)), sum = cand.map(() => 0), sq = cand.map(() => 0);
      for (let k = 0; k < WORLDS; k++) {
        const w = mem.dealer(r, seat, rng), v = cand.map((x) => playOn(net, w, seat, x));
        v.forEach((x, i) => { const d = x - v[0]; sum[i] += d; sq[i] += d * d; });
      }
      let at = 0, top = 0;
      for (let i = 1; i < cand.length; i++) {
        const m = sum[i] / WORLDS, se = Math.sqrt(Math.max(0, sq[i] / WORLDS - m * m) / (WORLDS - 1));
        if (m > top && (odd || (m > 20 && m > 1.5 * se))) { top = m; at = i; }
      }
      return cand[at];
    };
  }
  Object.assign(TIERS, {
    teamEasy: () => (r, seat, rng) => (sparePig(r, seat) ? withoutPig(basicPolicy, r, seat, rng) : basicPolicy(r, seat, rng)),
    teamNormal: () => {
      const w = typeof self !== 'undefined' ? self.GONGZHU_DMC : (typeof globalThis !== 'undefined' ? globalThis.GONGZHU_DMC : null);
      const p = withDump(withMate(w ? makeMlp(loadNet(w)) : countingPolicy), true);
      return withStop(function teamNormal(r, seat, rng) {   // 拦全红：对方在收才拦，每局两队分差 +19.7 ± 1.3（7,100 副成对比，2026-12-26）
        const gift = giftForMate(r, seat);
        if (gift >= 0) return gift;
        const only = sheepForMate(r, seat);
        if (!only) {
          const c = p(r, seat, rng), t = trickState(r);
          if (c !== DOUBLER || !t || t.topSeat === mateOf(seat) || !nearSlam(r, t.topSeat) || R.legalFor(r, seat).length < 2) return c;
          const d = R.cloneRound(r);
          d.hands[seat] = d.hands[seat].filter((x) => x !== DOUBLER);
          return p(d, seat, rng);
        }
        if (only.length === 1) return only[0];
        const d = R.cloneRound(r);
        d.hands[seat] = d.hands[seat].filter((c) => only.includes(c) || suitOf(c) !== suitOf(only[0]));   // 能压过去的先拿掉，剩下的照旧问网络
        return p(d, seat, rng);
      }, true);
    },
    teamHard: () => { const net = teamNet('net'); return net ? makeTeamHuman(net) : TIERS.teamHardOld(); },
    teamHardLite: () => TIERS.teamHard(),   // 联机：同一个（一步约 1 毫秒）
    /* 大师 = 出牌网络 + 先猜手牌再往后推演，毫无保留（2026-12-27 – 12-28 是组队高手；C++ 量过：对原来只推演最后 6 轮的，明牌开每局 +102 ± 10、明牌关 +34 ± 4，各 800 副）。
     * 2026-12-30 换：大师自己的出牌网络（s5）、新结构的猜牌网络和推演程序都在 gongzhu-teammaster.js（没有就用 teamnet + 原来的 gongzhu-teambel.js）；都没下到就照原来的打：出牌网络 + 复查 + 最后 6 轮推演 */
    teamMaster: (ms, most) => {
      const g = typeof self !== 'undefined' ? self : globalThis, m = g.GONGZHU_TEAM_MASTER, net = m ? loadV2Net(m.net) : teamNet('net');
      return net ? byHearts('team', makeTeamNet(net, ms, m ? { net: m.bel, wasm: m.wasm } : g.GONGZHU_TEAM_BEL, most), (n, bel, wasm) => makeTeamNet(n, ms, { net: bel, wasm }, most)) : TIERS.teamHardOld();
    },
    teamMasterLite: () => TIERS.teamMaster(100, 256),   // 联机：服务器上所有房间共用一个核，一步最多想 0.1 秒（每步只猜 64 副也有 +23 ± 7、128 副 +31 ± 8，明牌关）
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
    hardFull: () => EXPOSERS.hard(), master: () => EXPOSERS.hard(), masterLite: () => EXPOSERS.hardLite(),
  };
  // 对家组队：明牌照普通档那样按自己的分决定。试过改成按两队之差，没有差别（−5.7 ± 7.1，1600 副）。高手用专门练的小网络（makeTeamExposer），没下来时同普通
  Object.assign(EXPOSERS, {
    teamEasy: EXPOSERS.easy, teamNormal: EXPOSERS.normal, teamHardOld: EXPOSERS.normal,
    teamHard: () => { const net = teamNet('x'); return net ? makeTeamExposer(net) : EXPOSERS.normal(); },
    teamHardLite: () => EXPOSERS.teamHard(), teamMaster: () => EXPOSERS.teamHard(), teamMasterLite: () => EXPOSERS.teamHard(),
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
    v2State, v2Action, loadV2Net, v2Eval, v2Q, makeV2Filter, makeV2Exposer, makeTeamExposer, plainMove, makeTeamNet, makeClassicNet,
  };
});
