/* 拱猪 · 新手教程（浏览器 window.GongzhuTutorial / Node require 共用，无 DOM）
 *
 * 一局打完就教会：固定发好的一副牌 + 三家机器人的「导演」出牌规则 + 按事件触发的讲解。
 * 新手每一步都可以出任何合法牌；不管怎么出，导演都能把剧本演完（tests/gongzhu-tutorial.test.js 穷举验证）：
 *   第 1 墩 ♠2 先出，上家 ♠A 吃（跟牌、A 最大）；第 2 墩上家领草花（必须跟）；
 *   第 3 墩上家领方块，新手唯一的方块 ♦J 吃下 → 羊 +100；
 *   之后顺序随新手的出法变化，但一定都会发生：
 *     新手亲手打出猪、被下家 ♠K 吃走（−100；对家领小黑桃逼猪 = 拱猪）；
 *     下家的 ♣10 落到新手手里 → 变压器把 +100 翻成 +200；
 *     对家吃红桃（按牌面扣分）；新手没方块时连续垫牌、垫出去的红桃也归对家；
 *     最后对家收齐 13 张红桃 → 全红 +200。
 *   终局：我 +200 / 下家 −100 / 对家 +200 / 上家 0。
 * 教学规则 = 默认规则（按牌面、大满贯才变正、变压器单吃 0），教程里不亮牌、不计时。
 */
(function (root, factory) {
  const rules = (typeof module === 'object' && module.exports)
    ? require('./gongzhu-rules.js')
    : root.GongzhuRules;
  const api = factory(rules);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GongzhuTutorial = api;
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  const { suitOf, rankOf, PIG, SHEEP, DOUBLER, SPADE, HEART, DIAMOND, CLUB } = R;
  const SUITS = { '♠': SPADE, '♥': HEART, '♦': DIAMOND, '♣': CLUB };
  const card = (t) => SUITS[t[0]] * 13 + R.RANK_LABELS.indexOf(t.slice(1));
  const cards = (s) => s.trim().split(/\s+/).map(card);

  // 座位 0 我 / 1 下家 / 2 对家 / 3 上家
  const HANDS = [
    cards('♠2 ♠Q ♦J ♣K ♣Q ♥2 ♥3 ♥4 ♥5 ♥6 ♥7 ♥8 ♥9'),
    cards('♠3 ♠6 ♠K ♣3 ♣4 ♣5 ♣10 ♦3 ♦5 ♦6 ♦7 ♦8 ♦9'),
    cards('♠4 ♠5 ♣2 ♣6 ♦4 ♦Q ♦K ♦A ♥10 ♥J ♥Q ♥K ♥A'),
    cards('♠A ♠7 ♠8 ♠9 ♠10 ♠J ♣A ♦10 ♣7 ♣8 ♣9 ♣J ♦2'),
  ];
  const RULES = Object.freeze(Object.assign({}, R.DEFAULT_RULES, { expose: false }));
  const K_SPADE = card('♠K');

  function createRound() {
    return R.createRound(HANDS, 0, R.SPADE_TWO, RULES);
  }

  /* ───── 导演：三家机器人的出牌 ───── */

  const lo = (a) => a.reduce((x, y) => (rankOf(y) < rankOf(x) ? y : x));
  const hi = (a) => a.reduce((x, y) => (rankOf(y) > rankOf(x) ? y : x));
  const of = (a, s) => a.filter((x) => suitOf(x) === s);

  function director(r, s) {
    const legal = R.legalFor(r, s), hand = r.hands[s];
    const lead = R.leadSuitOf(r);
    const pigMine = r.hands[0].includes(PIG), dblOut = r.played[DOUBLER];
    const has = (x) => legal.includes(x);
    // 垫牌：不垫红桃（红桃只能落进对家的墩）、不垫 ♠K / ♣10（剧本要用）
    const safeDiscard = () => {
      const pool = legal.filter((x) => !R.isHeart(x) && x !== K_SPADE && x !== DOUBLER);
      return lo(pool.length ? pool : legal);
    };

    if (s === 3) { // 上家：♠A 吃第一墩，领 ♣A、领小方块；之后只出小牌
      if (lead < 0) {
        if (r.trickNo === 1 && has(card('♣A'))) return card('♣A');
        if (r.trickNo === 2 && of(legal, DIAMOND).length) return lo(of(legal, DIAMOND));
        return safeDiscard();
      }
      if (lead === SPADE && r.trickNo === 0 && has(card('♠A'))) return card('♠A');
      return of(legal, lead).length ? lo(of(legal, lead)) : safeDiscard();
    }

    if (s === 1) { // 下家：♠K 专门吃猪，♣10 专门送给新手
      if (lead < 0) {
        if (!dblOut && has(DOUBLER)) return DOUBLER;
        if (of(legal, DIAMOND).length) return lo(of(legal, DIAMOND));
        return safeDiscard();
      }
      if (lead === SPADE) {
        const pigComing = r.trick.some((p) => p.card === PIG) || (pigMine && !r.trick.some((p) => p.seat === 0));
        if (pigComing && has(K_SPADE)) return K_SPADE;
        const rest = legal.filter((x) => x !== K_SPADE);
        return lo(rest.length ? rest : legal);
      }
      if (lead === CLUB && !dblOut && has(DOUBLER)) {
        // 只在新手一定赢下这一轮时才把 ♣10 交出去：他已出的草花比 ♣10 大且领先，或者还没出、手里草花都比 ♣10 和已出的大
        const mine = r.trick.find((p) => p.seat === 0);
        const clubs = r.trick.filter((p) => suitOf(p.card) === CLUB).map((p) => rankOf(p.card));
        const top = Math.max(rankOf(DOUBLER), ...clubs);
        const meWins = mine ? suitOf(mine.card) === CLUB && rankOf(mine.card) >= top
          : of(r.hands[0], CLUB).length > 0 && of(r.hands[0], CLUB).every((c) => rankOf(c) > top);
        if (meWins) return DOUBLER;
      }
      if (of(legal, lead).length) {
        const rest = legal.filter((x) => x !== DOUBLER && x !== K_SPADE);
        return lo(rest.length ? rest : legal);
      }
      return safeDiscard();
    }

    // 对家：收下全部红桃；猪还在新手手里就先领小黑桃「拱猪」
    if (lead < 0) {
      if (pigMine && of(hand, SPADE).length) return lo(of(hand, SPADE));
      if (r.hands[0].some(R.isHeart) && of(hand, DIAMOND).length) return hi(of(hand, DIAMOND));
      if (of(hand, HEART).length) return hi(of(hand, HEART));
      return lo(legal);
    }
    if (lead === HEART && of(legal, HEART).length) {
      const top = Math.max(...r.trick.filter((p) => suitOf(p.card) === HEART).map((p) => rankOf(p.card)));
      const over = of(legal, HEART).filter((x) => rankOf(x) > top);
      return over.length ? lo(over) : hi(of(legal, HEART));
    }
    if (lead === DIAMOND && of(legal, DIAMOND).length) return r.trickNo === 2 ? lo(of(legal, DIAMOND)) : hi(of(legal, DIAMOND));
    if (of(legal, lead).length) return lo(of(legal, lead));
    const nonHeart = legal.filter((x) => !R.isHeart(x));
    if (!pigMine && of(nonHeart, SPADE).length) return lo(of(nonHeart, SPADE));
    const keepSpade = nonHeart.filter((x) => suitOf(x) !== SPADE);   // 猪还在新手手里：留着黑桃去拱猪
    if (keepSpade.length) return lo(keepSpade);
    return lo(nonHeart.length ? nonHeart : legal);
  }

  /* ───── 讲解：按事件触发，每种只讲一次 ─────
   * 文字里的牌用 {♥10} 这种记号，界面把它画成小牌。 */

  const NAMES = ['你', '下家', '对家', '上家'];
  const label = (c) => '{' + R.cardLabel(c) + '}';

  function createCoach() {
    const seen = new Set();
    const once = (k) => (seen.has(k) ? false : (seen.add(k), true));

    /* 轮到新手出牌前：返回提示（不需要点「继续」，出牌就是回应） */
    function hint(r) {
      const lead = R.leadSuitOf(r);
      const hand = r.hands[0];
      if (r.trickNo === 0 && lead < 0) return '你手里有 ' + label(R.SPADE_TWO) + '，第一局由你先出，第一张必须是它。已经帮你选好了，点「出牌」。';
      // 每次轮到新手领出都说一句，免得他愣着等别人出
      if (lead < 0) return once('lead') ? '上一轮是你赢的，这一轮由你先出，手里哪张都可以。' : '这一轮由你先出。';
      const follow = of(hand, lead).length > 0;
      if (!follow) {
        const suit = ['黑桃', '红桃', '方块', '草花'][lead];
        if (!once('discard')) return null;
        return seen.has('discard-taught')
          ? '这一轮的花色是' + suit + '，你已经没有' + suit + '了，可以垫任意一张。'
          : '这一轮的花色是' + suit + '，你已经没有' + suit + '了——这时可以出任意一张，叫「垫牌」。';
      }
      if (lead === SPADE && hand.includes(PIG) && of(hand, SPADE).length === 1 && once('forced-pig')) {
        return NAMES[r.trick[0].seat] + '领出了黑桃。你只剩 ' + label(PIG) + ' 这一张黑桃，只能把它打出去。';
      }
      if (once('follow-' + lead)) {
        const suit = ['黑桃', '红桃', '方块', '草花'][lead];
        if (of(hand, lead).length === 1) return NAMES[r.trick[0].seat] + '领出了' + suit + '。你只有一张' + suit + '，就只能出它。';
        return NAMES[r.trick[0].seat] + '领出了' + suit + '。你手里有' + suit + '，就必须出' + suit + '，出哪张由你挑。';
      }
      return null;
    }

    /* 一轮打满：返回 { before, after } 两组讲解（每段点「继续」）。
     *   before：牌还摆在桌上、还没收走时讲——这一轮的花色、谁最大、谁赢（trick 让界面把四家出的牌排出来，mark 标出最大的一张）；
     *   after：收牌结算之后讲——分数怎么变（focus 点亮某家的吃牌区，parts / heartChart / allHearts 画红桃示意）。 */
    const SUIT_CN = ['黑桃', '红桃', '方块', '草花'];
    function afterTrick(done, r) {
      const before = [], after = [];
      const plays = done.plays, w = done.winner;
      const cs = plays.map((p) => p.card);
      const leadSuit = suitOf(cs[0]);
      const suit = SUIT_CN[leadSuit];
      const top = plays.find((p) => p.seat === w).card;
      const leader = plays[0].seat;
      const who = (s) => (s === 0 ? '你' : NAMES[s]);
      const meCard = plays.find((p) => p.seat === 0).card;
      const trick = { plays, winner: w };
      if (r.trickNo === 1) {
        before.push({ text: '这一轮第一张牌是你出的 ' + label(R.SPADE_TWO) + '，所以这一轮的花色是黑桃。其他人手里有黑桃，就必须出黑桃。', trick });
        before.push({ text: '每种花色都是 2 最小、A 最大：', ranks: true });
        before.push({ text: '比较这一轮的黑桃：上家的 ' + label(top) + ' 最大，所以上家赢下这一轮，收走这一轮的所有牌；下一轮由他第一个出牌。', trick, mark: true });
        return { before, after };
      }
      if (r.trickNo === 2) {
        before.push({ text: '这一轮上家先出 ' + label(cs[0]) + '，花色是草花。草花里 ' + label(top) + ' 最大，还是上家赢。这一轮的牌都不带分数；一局里只有少数几张牌带分数，它们出现时会逐一为你介绍。', trick, mark: true });
        return { before, after };
      }
      const discard = suitOf(meCard) !== leadSuit;
      // 别人先于新手垫了牌：就在这一刻把「垫牌」讲清楚（新手自己第一次垫时就不再重复）
      const otherDisc = plays.filter((p) => p.seat !== 0 && suitOf(p.card) !== leadSuit);
      if (otherDisc.length && !discard && !seen.has('discard-taught')) {
        seen.add('discard-taught');
        const names = otherDisc.map((p) => NAMES[p.seat]).join('和');
        before.push({ text: '这一轮的花色是' + suit + '。' + names + '手里已经没有' + suit + '，' + (otherDisc.length > 1 ? '各' : '') + '出了一张别的牌，这叫「垫牌」：手里没有这一轮的花色时，可以出任意一张。垫的牌不参与比较，' +
          suit + '里最大的是 ' + label(top) + '，' + who(w) + '赢下这一轮。', trick, mark: true });
      }
      const hearts = cs.filter(R.isHeart);
      const dHearts = r.captured[2].filter(R.isHeart);
      const allHearts = hearts.length && w === 2 && dHearts.length === 13;
      const firstHearts = hearts.length && w === 2 && !allHearts && !seen.has('hearts');
      // 这一轮的红桃归对家：扣多少、他这一局的红桃累计到多少（每一轮都讲，重复也没关系）
      const heartLine = () => {
        const sum = hearts.reduce((a, c) => a + R.heartValue(c, RULES), 0);
        const tot = dHearts.reduce((a, c) => a + R.heartValue(c, RULES), 0);
        return '这一轮的红桃 ' + hearts.slice().sort((a, b) => rankOf(a) - rankOf(b)).map(label).join(' ') + ' 都归他，共扣 ' + (-sum) + ' 分，他的红桃累计扣到 −' + (-tot) + ' 分。';
      };
      // 新手每次垫牌都讲一遍这一轮怎么结算；第一次多讲一句「垫的牌不参与比较」
      if (discard) {
        const first = !seen.has('discard-after');
        seen.add('discard-after');
        seen.add('discard-taught');
        let t = '这一轮的花色是' + suit + '。你已经没有' + suit + '，垫了 ' + label(meCard) + '。' +
          (first ? '垫的牌不论多大都不参与比较：' : '') + suit + '里最大的是 ' + label(top) + '，' + who(w) + '赢下这一轮，收下这一轮的所有牌。';
        if (hearts.length && w === 2 && !allHearts && !firstHearts) t += heartLine();
        before.push({ text: t, trick, mark: true });
      } else if (hearts.length && w === 2 && !allHearts && !firstHearts && leadSuit === HEART) {
        // 对家领红桃、新手跟红桃的那几轮，也每轮讲一遍
        before.push({ text: who(leader) + '先出 ' + label(cs[0]) + '，这一轮的花色是红桃' + (leader === 0 ? '。' : '，你有红桃就必须跟。') +
          '红桃里最大的是 ' + label(top) + '，' + who(w) + '赢下这一轮。' + heartLine(), trick, mark: true });
      }
      if (cs.includes(SHEEP) && w === 0) {
        before.push({ text: '这一轮' + who(leader) + '先出，花色是方块。你的 ' + label(SHEEP) + ' 是方块里最大的，这一轮你赢，收下这一轮的所有牌。', trick, mark: true });
        after.push({ text: '收下的牌里，带分数的会摆在你的头像旁边，计入你这一局的分数。' + label(SHEEP) + ' 叫「羊」，收下它就叫「吃羊」，这一局 +100。', focus: 0 });
      }
      if (cs.includes(PIG)) {
        const gong = leader !== 0;
        before.push({ text: label(PIG) + ' 叫「猪」，谁收下它，这一局 −100。这一轮的花色是黑桃，' + who(w) + '的 ' + label(top) + ' 最大，你打出的猪归了他，这就叫他「吃猪」。' +
          (gong ? '对家先出小黑桃，把你手里的猪逼了出来，这就叫「拱猪」。' : ''), trick, mark: true });
      }
      if (cs.includes(DOUBLER) && w === 0) {
        // 先讲清变压器是什么、收下它会怎样，再结算放 ×2 动画——不然分数突然翻倍会让人发蒙
        const ctx = R.scoreCtx(r);
        const aft = R.scoreCaptured(r.captured[0], ctx).total;
        const bef = R.scoreCaptured(r.captured[0].filter((c) => c !== DOUBLER), ctx).total;
        const sg = (n) => (n > 0 ? '+' : '') + n;
        before.push({ text: '这一轮的花色是草花，你的 ' + label(top) + ' 最大，这一轮你赢，收下这一轮的所有牌。', trick, mark: true });
        before.push({ text: '这一轮里有 ' + label(DOUBLER) + '，它叫「变压器」：它本身不带分数，但谁收下它，这一局的总分就翻倍。你这一局现在是 ' +
          sg(bef) + ' 分，收下它就变成 ' + sg(aft) + '。', trick, mark: true });
        after.push({ text: '翻倍了：你这一局的分数从 ' + sg(bef) + ' 变成了 ' + sg(aft) + '。', focus: 0 });
      }
      // 红桃：先在牌还没收走时讲清怎么扣、这一轮扣多少，再让红桃飞去对家
      if (hearts.length && w === 2) {
        if (allHearts) {
          before.push({ text: '对家又赢下这一轮，这一下他收齐了全部 13 张红桃，这叫「全红」：红桃不再扣分，反而一共 +200。你垫给他的红桃，最后反倒帮他凑齐了。', allHearts: true });
        } else if (firstHearts) {
          seen.add('hearts');
          before.push({ text: '对家赢下这一轮，收下的牌里有红桃。每张红桃都要扣分，扣多少看牌面：', heartChart: true });
          before.push({
            text: '所以这一轮对家要扣：',
            parts: hearts.slice().sort((a, b) => rankOf(b) - rankOf(a)).map((c) => ({ card: c, value: R.heartValue(c, RULES) })),
          });
        }
      }
      return { before, after };
    }

    return { hint, afterTrick };
  }

  /* ───── 进阶教程 · 明牌（用户 2026-11-05 过目定稿的剧本） ─────
   * 四家各拿一张能明的牌：我 ♥A、下家猪 ♠Q、对家羊 ♦J（他唯一的方块）、上家变压器 ♣10，开打前四家一起明。
   * 前六墩把明牌的规矩一条条演一遍，之后剩下的牌自动快速打完：
   *   墩1 我 ♠2 → 下家有黑桃却出不了明出的猪（首轮限制）→ 上家 ♠A 吃
   *   墩2 上家领 ♥2（红桃首轮）→ 我的明 ♥A 变灰、出别的红桃 → 对家 ♥K 收下红桃（明 ♥A：扣分 ×2）
   *   墩3 对家领小草花 → 上家的明 ♣10 出不了、只能 ♣2 → 我 ♣K / ♣A 吃
   *   墩4 引导出 ♦A → 对家只剩 ♦J 一张方块，明出的牌也得出（「只剩一张除外」）→ 我吃羊 +200
   *   墩5 引导出剩下那张草花 → 上家只剩 ♣10 → 我吃变压器 ×4：+200 × 4 = +800
   *   墩6 引导出 ♠4 → 下家出猪、上家 ♠K 吃：−200
   * 我在第 2、3 墩可以自由出（共 8 种走法，tests/gongzhu-tutorial.test.js 穷举验证都按剧本走）；第 4–6 墩只能出指定的那张。 */
  const ADV_HANDS = [
    cards('♠2 ♠4 ♥3 ♥5 ♥7 ♥9 ♥A ♦2 ♦3 ♦4 ♦A ♣K ♣A'),
    cards('♠5 ♠6 ♠Q ♥4 ♥6 ♥8 ♦6 ♦8 ♦10 ♣4 ♣6 ♣8 ♣Q'),
    cards('♠3 ♠7 ♠8 ♥10 ♥J ♥Q ♥K ♦J ♣3 ♣5 ♣7 ♣9 ♣J'),
    cards('♠9 ♠10 ♠J ♠K ♠A ♥2 ♦5 ♦7 ♦9 ♦Q ♦K ♣2 ♣10'),
  ];
  const ADV_RULES = Object.freeze(Object.assign({}, R.DEFAULT_RULES, { expose: true }));
  const ADV_EXPOSE = [[1, [PIG]], [2, [SHEEP]], [3, [DOUBLER]]];   // 三家机器人明的牌
  const ADV_SCRIPTED = 6;   // 前几墩照剧本讲，之后快进

  function advRound() { return R.createRound(ADV_HANDS, 0, R.SPADE_TWO, ADV_RULES); }

  // 引导：这几墩我只能出这一张（界面上其余变灰），-1 = 不限
  function advGuide(r) {
    if (r.turn !== 0 || r.trick.length) return -1;
    if (r.trickNo === 3) return card('♦A');
    if (r.trickNo === 4) { const c = of(r.hands[0], CLUB); return c.length ? c[0] : -1; }
    if (r.trickNo === 5) return card('♠4');
    return -1;
  }

  function advDirector(r, s) {
    const legal = R.legalFor(r, s);
    const lead = R.leadSuitOf(r), t = r.trickNo;
    const pick = (c) => (legal.includes(c) ? c : -1);
    const quiet = () => { const q = legal.filter((x) => !R.isScoring(x)); return lo(q.length ? q : legal); };
    if (lead < 0) {
      if (s === 3 && t === 1 && pick(card('♥2')) >= 0) return card('♥2');
      if (s === 2 && t === 2 && of(legal, CLUB).length) return lo(of(legal, CLUB));
      return quiet();
    }
    if (s === 3 && t === 0 && pick(card('♠A')) >= 0) return card('♠A');
    if (s === 2 && t === 1 && pick(card('♥K')) >= 0) return card('♥K');
    if (s === 1 && t === 5 && pick(PIG) >= 0) return PIG;
    if (s === 3 && t === 5 && pick(card('♠K')) >= 0) return card('♠K');
    const f = of(legal, lead);
    return f.length ? lo(f) : quiet();
  }

  function createAdvCoach() {
    const seen = new Set();
    const once = (k) => (seen.has(k) ? false : (seen.add(k), true));
    const who = (s) => (s === 0 ? '你' : NAMES[s]);
    const sg = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

    // 开局：明牌这一步讲什么（intro 等点继续；pick 是之后贴在出牌处的提示）
    const intro = [{ text: '这一局开打前多了一步：明牌。' + label(R.HEART_ACE) + '、猪 ' + label(PIG) + '、羊 ' + label(SHEEP) + '、变压器 ' + label(DOUBLER) +
      ' 这四张，开打前可以亮出来给大家看，亮了效果翻倍。' }];
    const pick = '你手里有 ' + label(R.HEART_ACE) + '。点一下它，再点「明牌」。';
    const afterExpose = [
      { text: '四家都明了牌：你明了 ' + label(R.HEART_ACE) + '，下家明了猪，对家明了羊，上家明了变压器。明出的牌摆在各家旁边，大家都看得见。' },
      { text: '效果翻倍：明 ' + label(R.HEART_ACE) + '，这一局每张红桃的分都 ×2；明猪 −200；明羊 +200；明变压器 ×4。' },
    ];

    function hint(r) {
      const lead = R.leadSuitOf(r), t = r.trickNo;
      if (t === 0 && lead < 0) return '你有 ' + label(R.SPADE_TWO) + '，由你先出，已经帮你选好了，点「出牌」。';
      if (t === 1 && lead === HEART && once('h1')) return '上家领出了红桃，这是红桃第一次被领出。你的 ' + label(R.HEART_ACE) + ' 是明出来的，这一轮不能出它（它变灰了），出别的红桃。';
      if (t === 2 && lead === CLUB && once('h2')) return '对家领出了草花。你的草花最大，出哪张都能赢下这一轮。';
      if (t === 3) return '对家明了羊 ' + label(SHEEP) + '，而且他只剩这一张方块。出 ' + label(card('♦A')) + '，看看会怎样。';
      if (t === 4) { const c = of(r.hands[0], CLUB)[0]; return '再出草花 ' + label(c) + '：上家手里只剩明出来的变压器了。'; }
      if (t === 5) return '出 ' + label(card('♠4')) + '。黑桃已经领出过一次，下家这回可以出猪了。';
      return null;
    }

    function afterTrick(done, r) {
      const before = [], after = [];
      const t = r.trickNo, w = done.winner, plays = done.plays;
      const trick = { plays, winner: w };
      const ctx = R.scoreCtx(r);
      const cardOf = (s) => plays.find((p) => p.seat === s).card;
      if (t === 1) {
        before.push({ text: '这一轮的花色是黑桃。下家手里有明出的猪 ' + label(PIG) + '，却没出它——明出来的牌，在它那个花色第一次被领出的那一轮里不能出；手里这门只剩它一张时除外。', trick, mark: true });
      } else if (t === 2) {
        const hearts = plays.map((p) => p.card).filter(R.isHeart);
        const base = hearts.reduce((a, c) => a + R.heartValue(c, ADV_RULES), 0);
        before.push({ text: who(w) + '的 ' + label(cardOf(w)) + ' 最大，收下这一轮的红桃。', trick, mark: true });
        after.push({ text: '你明了 ' + label(R.HEART_ACE) + '，这一局每张红桃的扣分都翻倍：这一轮' + who(w) + '扣 ' + (-base * 2) + ' 分（不明是 ' + (-base) + '）。', focus: w });
      } else if (t === 3) {
        before.push({ text: '上家明了变压器 ' + label(DOUBLER) + '，这是草花第一次被领出，他也不能出它，只能出 ' + label(cardOf(3)) + '。' + who(w) + '的 ' + label(cardOf(w)) + ' 最大。', trick, mark: true });
      } else if (t === 4) {
        before.push({ text: '方块第一次被领出，可对家只剩 ' + label(SHEEP) + ' 这一张方块——这就是刚才说的「除外」：只能打出来。' + who(w) + '的 ' + label(cardOf(w)) + ' 最大。', trick, mark: true });
        if (w === 0) after.push({ text: '你吃到明出来的羊：+200（不明是 +100）。', focus: 0 });
      } else if (t === 5) {
        before.push({ text: '草花已经领出过，限制没了；上家只剩 ' + label(DOUBLER) + '，只能打出来，' + who(w) + '又赢了。', trick, mark: true });
        if (w === 0) {
          const sc = R.scoreCaptured(r.captured[0], ctx);
          const base = sc.heartScore + sc.pigScore + sc.sheepScore;
          after.push({ text: '你收下明出来的变压器：这一局的分 ×4（不明是 ×2）。你这一局：' + sg(base) + ' × 4 = ' + sg(sc.total) + '。', focus: 0 });
        }
      } else if (t === 6) {
        before.push({ text: '下家打出了明出来的猪，' + who(w) + '的 ' + label(cardOf(w)) + ' 最大。', trick, mark: true });
        after.push({ text: who(w) + '吃到明出来的猪：−200（不明是 −100）。', focus: w });
        after.push({ text: '明牌的规矩就这些。剩下 ' + (13 - t) + ' 墩帮你快速打完。' });
      }
      return { before, after };
    }

    return { intro, pick, afterExpose, hint, afterTrick };
  }

  const ADV_TIP = '明牌就是加码：明了好牌（羊），自己吃到更赚；明了坏牌（猪、' + label(R.HEART_ACE) + '）是向大家示威——可要是最后落到自己手里，扣得也更多。';

  const advanced = {
    HANDS: ADV_HANDS, RULES: ADV_RULES, EXPOSE: ADV_EXPOSE, SCRIPTED: ADV_SCRIPTED, TIP: ADV_TIP,
    createRound: advRound, director: advDirector, guide: advGuide, createCoach: createAdvCoach,
  };

  /* ───── 进阶教程 · 明牌 · 新剧本（?gzlearn=b 预览，2026-12-09 用户提） ─────
   * 四张能明的牌（♥A、猪 ♠Q、羊 ♦J、变压器 ♣10）全在我手里、四张都明，别家一张不明。前六墩让我亲手碰到「什么时候不能出、什么时候能出」：
   *   墩1 上家领 ♠2 → 黑桃首轮，我的明猪变灰，只能出 ♠4；下家 ♠A 吃
   *   墩2 下家领 ♥2 → 红桃首轮，我的明 ♥A 变灰，出别的红桃；对家 ♥K 收下红桃 → 讲红桃翻倍怎么扣（每张都是原来的两倍）
   *   墩3 对家领 ♣2 → 草花首轮，我的明变压器变灰，出别的草花；下家 ♣K 吃
   *   墩4 下家领 ♦2 → 方块首轮，可我只剩 ♦J 一张方块 → 「只剩一张除外」，必须出；它最大，我自己吃下明羊 +200
   *   墩5 我领 ♣10（草花领出过，不再受限）→ 别家都小，我收回自己的变压器：+200 × 4 = +800
   *   墩6 我领 ♠Q（黑桃领出过）→ 上家 ♠K 吃下明猪 −200
   * 讲完直接按已经吃到的牌结算（不再快进打完剩下的牌）。墩2、3 我可以自由出（6 × 2 = 12 种走法，测试穷举）。
   * 讲解里提到猪 / 羊 / 变压器一律画成牌（{♠Q} 这种写法），不写字。 */
  const ADV2_HANDS = [
    cards('♠4 ♠Q ♥3 ♥4 ♥5 ♥6 ♥7 ♥8 ♥A ♦J ♣3 ♣4 ♣10'),
    cards('♠A ♠3 ♠6 ♥2 ♦2 ♦5 ♦6 ♦7 ♦8 ♦9 ♣K ♣8 ♣9'),
    cards('♠5 ♠7 ♥10 ♥J ♥Q ♥K ♦3 ♦10 ♦Q ♦K ♦A ♣2 ♣7'),
    cards('♠2 ♠8 ♠9 ♠10 ♠J ♠K ♥9 ♦4 ♣5 ♣6 ♣J ♣Q ♣A'),
  ];
  const ADV2_MINE = [R.HEART_ACE, PIG, SHEEP, DOUBLER];
  const ADV2_SCRIPTED = 6;

  function adv2Round() { return R.createRound(ADV2_HANDS, 3, R.SPADE_TWO, ADV_RULES); }

  function adv2Guide(r) {
    if (r.turn !== 0 || r.trick.length) return -1;
    if (r.trickNo === 4) return DOUBLER;
    if (r.trickNo === 5) return PIG;
    return -1;
  }

  function adv2Director(r, s) {
    const legal = R.legalFor(r, s);
    const lead = R.leadSuitOf(r), t = r.trickNo;
    const pick = (c) => legal.includes(c);
    const quiet = () => { const q = legal.filter((x) => !R.isScoring(x)); return lo(q.length ? q : legal); };
    if (lead < 0) {
      if (s === 1 && t === 1 && pick(card('♥2'))) return card('♥2');
      if (s === 2 && t === 2 && pick(card('♣2'))) return card('♣2');
      if (s === 1 && t === 3 && pick(card('♦2'))) return card('♦2');
      return quiet();
    }
    if (s === 1 && t === 0 && pick(card('♠A'))) return card('♠A');
    if (s === 2 && t === 1 && pick(card('♥K'))) return card('♥K');
    if (s === 1 && t === 2 && pick(card('♣K'))) return card('♣K');
    if (s === 3 && t === 5 && pick(card('♠K'))) return card('♠K');
    const f = of(legal, lead);
    return f.length ? lo(f) : quiet();
  }

  function createAdv2Coach() {
    const who = (s) => (s === 0 ? '你' : NAMES[s]);
    const sg = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    const HA = label(R.HEART_ACE), PG = label(PIG), SH = label(SHEEP), DB = label(DOUBLER);
    const intro = [
      { text: '这一局开打前多了一步：明牌。' + HA + PG + SH + DB + ' 这四张牌，开打前可以亮出来给大家看，亮了效果翻倍。' },
      { text: '这一局，这四张全在你手里。' },
    ];
    const pick = '把 ' + HA + PG + SH + DB + ' 四张都点上，再点「明牌」。';
    const afterExpose = [
      { text: '四张都明了，摆在你旁边，大家都看得见。明了以后效果翻倍：' +
          '<span class="gz-fx-list"><span>' + HA + ' 每张红桃扣的分 ×2</span><span>' + PG + ' −100 变 −200</span><span>' + SH + ' +100 变 +200</span><span>' + DB + ' ×2 变 ×4</span></span>' },
      { text: '明出来的牌有一条限制：它那门花色第一次被领出的那一轮，不能出它；手里这门只剩它一张时除外。下面你会一张张碰到。' },
    ];

    function hint(r) {
      const lead = R.leadSuitOf(r), t = r.trickNo;
      if (t === 0 && lead === SPADE) return '上家领出 ' + label(R.SPADE_TWO) + '，黑桃第一次被领出。你的 ' + PG + ' 是明出来的，这一轮不能出（它变灰了），只能出 ' + label(card('♠4')) + '。';
      if (t === 1 && lead === HEART) return '下家领出红桃，红桃第一次被领出。你的 ' + HA + ' 这一轮不能出（它变灰了），出别的红桃。';
      if (t === 2 && lead === CLUB) return '对家领出草花，草花第一次被领出。你的 ' + DB + ' 这一轮不能出，出别的草花。';
      if (t === 3 && lead === DIAMOND) return '下家领出方块，方块第一次被领出。可你手里只有 ' + SH + ' 这一张方块——只剩它一张时例外，必须出它。';
      if (t === 4) return '这一轮你先出。草花已经领出过一次，' + DB + ' 不再受限了。出 ' + DB + '，看看会怎样。';
      if (t === 5) return '黑桃也领出过了，' + PG + ' 现在能出了。把它领出去：谁出的黑桃比它大，谁就得吃下它。';
      return null;
    }

    function afterTrick(done, r) {
      const before = [], after = [];
      const t = r.trickNo, w = done.winner, plays = done.plays;
      const trick = { plays, winner: w };
      const cardOf = (s) => plays.find((p) => p.seat === s).card;
      if (t === 1) {
        before.push({ text: '黑桃第一次被领出，你的 ' + PG + ' 出不了。' + who(w) + '的 ' + label(cardOf(w)) + ' 最大，赢下这一轮。', trick, mark: true });
      } else if (t === 2) {
        const hearts = plays.map((p) => p.card).filter(R.isHeart).sort((a, b) => rankOf(b) - rankOf(a));
        const base = hearts.reduce((a, c) => a + R.heartValue(c, ADV_RULES), 0);
        before.push({ text: who(w) + '的 ' + label(cardOf(w)) + ' 最大，收下这一轮的红桃。', trick, mark: true });
        after.push({ text: '你明了 ' + HA + '，这一局每张红桃扣的分，都是原来的两倍：', heartChart: 2 });
        after.push({ text: who(w) + '收下 ' + hearts.length + ' 张红桃：不明是 ' + sg(base) + '，翻倍后是 ' + sg(base * 2) + '。',
          parts: hearts.map((c) => ({ card: c, value: R.heartValue(c, ADV_RULES) * 2 })), focus: w });
        after.push({ text: '红桃已经领出过一次，从下一轮起你的 ' + HA + ' 就不再变灰了。' });
      } else if (t === 3) {
        before.push({ text: '草花第一次被领出，你的 ' + DB + ' 出不了。' + who(w) + '的 ' + label(cardOf(w)) + ' 最大，赢下这一轮。', trick, mark: true });
      } else if (t === 4) {
        before.push({ text: '你只有 ' + SH + ' 一张方块，只好出它；它正好是这一轮最大的方块，你自己吃下了它。', trick, mark: true });
        if (w === 0) after.push({ text: '你吃到了明出来的它：', exp: { card: SHEEP, now: '+200', was: '+100', tone: 'pos' }, focus: 0 });
      } else if (t === 5) {
        before.push({ text: '别家的草花都比 ' + DB + ' 小，你收回了自己的 ' + DB + '。', trick, mark: true });
        if (w === 0) {
          const sc = R.scoreCaptured(r.captured[0], R.scoreCtx(r));
          const base = sc.heartScore + sc.pigScore + sc.sheepScore;
          after.push({ text: '你收回了明出来的它，这一局的分要乘上它：' + sg(base) + ' × 4 = ' + sg(sc.total) + '。', exp: { card: DOUBLER, now: '×4', was: '×2', tone: 'gold' }, focus: 0 });
        }
      } else if (t === 6) {
        before.push({ text: who(w) + '的 ' + label(cardOf(w)) + ' 比 ' + PG + ' 大，' + who(w) + '吃下了它。', trick, mark: true });
        after.push({ text: who(w) + '吃到了明出来的它：', exp: { card: PIG, now: '−200', was: '−100', tone: 'neg' }, focus: w });
        after.push({ text: '明牌的规矩就这些：明了效果翻倍；明出来的牌，它那门第一次被领出的那一轮不能出，只剩它一张时除外。' });
      }
      return { before, after };
    }

    return { intro, pick, afterExpose, hint, afterTrick };
  }

  const advanced2 = {
    HANDS: ADV2_HANDS, RULES: ADV_RULES, EXPOSE: [], MINE: ADV2_MINE, SCRIPTED: ADV2_SCRIPTED, EARLY: true,
    TIP: '明牌就是加码：明了好牌（' + label(SHEEP) + '），自己吃到更赚；明了坏牌（' + label(PIG) + '、' + label(R.HEART_ACE) + '）是向大家示威——可要是最后落到自己手里，扣得也更多。',
    createRound: adv2Round, director: adv2Director, guide: adv2Guide, createCoach: createAdv2Coach,
  };

  /* ───── 进阶教程 · 明牌 · 精简版（?gztut= 预览，2026-12-10 用户：明牌教程字太多、重复）─────
   * 牌和出法跟 advanced2 一模一样，只把要点「继续」的讲解从十几段压到 7 段：
   *   开场一句 → 明完一句（效果翻倍列表）→ 红桃翻倍怎么扣 → 吃明羊 → 收回明变压器 → 明猪被吃 → 一句话总结。
   * 「这一轮不能出 / 只剩一张除外」只放在出牌前的提示里（不用点继续），牌摆在桌上时不再把同一句话重说一遍。 */
  function createAdv3Coach() {
    const who = (s) => (s === 0 ? '你' : NAMES[s]);
    const sg = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    const HA = label(R.HEART_ACE), PG = label(PIG), SH = label(SHEEP), DB = label(DOUBLER);
    const intro = [{ text: '开打前可以「明牌」：' + HA + PG + SH + DB + ' 这四张亮出来给大家看，效果翻倍。这一局四张都在你手里。' }];
    const pick = '四张都点上，再点「明牌」。';
    const afterExpose = [{ text: '明了以后：' +
      '<span class="gz-fx-list"><span>' + HA + ' 红桃扣分 ×2</span><span>' + PG + ' −200</span><span>' + SH + ' +200</span><span>' + DB + ' ×4</span></span>' }];
    function hint(r) {
      const lead = R.leadSuitOf(r), t = r.trickNo;
      if (t === 0 && lead === SPADE) return '黑桃第一次被领出：明出来的 ' + PG + ' 这一轮不能出，出 ' + label(card('♠4')) + '。';
      if (t === 1 && lead === HEART) return '红桃第一次被领出：' + HA + ' 这一轮不能出，出别的红桃。';
      if (t === 2 && lead === CLUB) return '草花第一次被领出：' + DB + ' 这一轮不能出，出别的草花。';
      if (t === 3 && lead === DIAMOND) return '方块你只剩 ' + SH + ' 一张——只剩一张时例外，出它。';
      if (t === 4) return '草花领出过了，' + DB + ' 能出了。出它。';
      if (t === 5) return '黑桃也领出过了，把 ' + PG + ' 领出去。';
      return null;
    }
    function afterTrick(done, r) {
      const after = [];
      const t = r.trickNo, w = done.winner, plays = done.plays;
      if (t === 2) {
        const hearts = plays.map((p) => p.card).filter(R.isHeart).sort((a, b) => rankOf(b) - rankOf(a));
        const base = hearts.reduce((a, c) => a + R.heartValue(c, ADV_RULES), 0);
        after.push({ text: who(w) + '收下红桃。你明了 ' + HA + '，每张红桃扣两倍：' + sg(base) + ' 变 ' + sg(base * 2) + '。',
          parts: hearts.map((c) => ({ card: c, value: R.heartValue(c, ADV_RULES) * 2 })), focus: w });
      } else if (t === 4 && w === 0) {
        after.push({ text: '你自己吃到明出来的羊：', exp: { card: SHEEP, now: '+200', was: '+100', tone: 'pos' }, focus: 0 });
      } else if (t === 5 && w === 0) {
        const sc = R.scoreCaptured(r.captured[0], R.scoreCtx(r));
        const base = sc.heartScore + sc.pigScore + sc.sheepScore;
        after.push({ text: '收回明出来的变压器：' + sg(base) + ' × 4 = ' + sg(sc.total) + '。', exp: { card: DOUBLER, now: '×4', was: '×2', tone: 'gold' }, focus: 0 });
      } else if (t === 6) {
        after.push({ text: who(w) + '吃到明出来的猪：', exp: { card: PIG, now: '−200', was: '−100', tone: 'neg' }, focus: w });
        after.push({ text: '就这些：明了翻倍；明出来的牌，那门花色第一次被领出时不能出，只剩它一张除外。' });
      }
      return { before: [], after };
    }
    return { intro, pick, afterExpose, hint, afterTrick };
  }
  const advanced3 = Object.assign({}, advanced2, { createCoach: createAdv3Coach });

  /* ───── 压短的新手教程（预览中，?gztut=a|b；2026-11-22 对照百变小咪审查 D5） ─────
   * 只教四件事：跟牌、没有这门就垫牌、猪要躲、羊要抢。红桃、变压器、明牌、全红留给实战里第一次碰到时讲（gongzhu.js 的 guide）。
   * 两版共用一套接口：createRound / director / createCoach() → { intro, hint, afterTrick, outro } / isDone(r)（打到哪收尾）。
   * 收尾不再把剩下的牌演完：讲完最后一句直接出结算（按已经吃到的牌算分）。
   * 任意合法牌都能演完：tests/gongzhu-tutorial.test.js 穷举。 */

  const SUIT_NAME = ['黑桃', '红桃', '方块', '草花'];
  const whoName = (s) => (s === 0 ? '你' : NAMES[s]);
  const iDiscarded = (r) => r.history.some((t) => { const m = t.plays.find((p) => p.seat === 0); return m && suitOf(m.card) !== suitOf(t.plays[0].card); });

  /* 甲：还是原来那副牌，只打前几轮——猪打出去、我自己垫过一次（或已经打满六轮）就收尾。
   * 前三轮和原教程一样（♠2 先出 → 上家 ♠A 吃；跟草花；唯一的方块 ♦J 吃下 = 抢到羊），
   * 第 4 轮起我先出：先出猪 → 下家 ♠K 吃；先出红桃 → 对家收、再领小黑桃拱出我的猪；先出草花 → 我又赢、接着出。
   * 收尾前下家不交出 ♣10（变压器留到实战里讲）。 */
  const A_MAX = 6;
  function aDirector(r, s) {
    const c = director(r, s);
    if (c !== DOUBLER || r.trickNo >= A_MAX) return c;
    const legal = R.legalFor(r, s).filter((x) => x !== DOUBLER && x !== K_SPADE);
    const lead = R.leadSuitOf(r);
    const pool = lead < 0 ? (of(legal, DIAMOND).length ? of(legal, DIAMOND) : legal)
      : (of(legal, lead).length ? of(legal, lead) : legal.filter((x) => !R.isHeart(x)));
    return lo(pool.length ? pool : R.legalFor(r, s));
  }
  function aDone(r) {
    if (r.trick.length || !r.trickNo) return false;
    return r.played[PIG] && (iDiscarded(r) || r.trickNo >= A_MAX);
  }
  function createACoach() {
    const seen = new Set();
    const once = (k) => (seen.has(k) ? false : (seen.add(k), true));
    function hint(r) {
      const lead = R.leadSuitOf(r), hand = r.hands[0];
      if (r.trickNo === 0 && lead < 0) return '第一局 ' + label(R.SPADE_TWO) + ' 先出，已经帮你选好，点「出牌」。';
      if (lead < 0) return once('lead') ? '这一轮你先出，哪张都行。' + (hand.includes(PIG) ? label(PIG) + ' 是猪，谁收下谁 −100。' : '') : null;
      if (!of(hand, lead).length) return once('discard') ? '你没有' + SUIT_NAME[lead] + '了，可以垫任意一张。' : null;
      if (lead === SPADE && hand.includes(PIG) && of(hand, SPADE).length === 1 && once('forced-pig')) return '你只剩猪这一张黑桃，只能出它。';
      if (once('follow')) return whoName(r.trick[0].seat) + '出了' + SUIT_NAME[lead] + '，你有' + SUIT_NAME[lead] + '就得出' + SUIT_NAME[lead] + '。';
      return null;
    }
    function afterTrick(done, r) {
      const before = [], plays = done.plays, w = done.winner, trick = { plays, winner: w };
      const cs = plays.map((p) => p.card), lead = suitOf(cs[0]), top = plays.find((p) => p.seat === w).card;
      const me = plays.find((p) => p.seat === 0).card;
      if (r.trickNo === 1) {
        before.push({ text: '每门花色都是 2 最小、A 最大。' + whoName(w) + '的 ' + label(top) + ' 最大，收走这一轮，下一轮由他先出。', trick, mark: true });
        return { before, after: [] };
      }
      if (cs.includes(SHEEP) && w === 0) before.push({ text: label(SHEEP) + ' 是羊，谁收下谁 +100。你的方块只有它，又正好最大——抢到了。', trick, mark: true });
      if (cs.includes(PIG)) {
        const t = plays[0].card === PIG ? '你先把猪出了，' + whoName(w) + '的 ' + label(top) + ' 比它大，猪归' + whoName(w) + '，−100。'
          : whoName(plays[0].seat) + '出小黑桃，把你的猪逼了出来，这叫「拱猪」。' + whoName(w) + '的 ' + label(top) + ' 最大，猪归他，−100。';
        before.push({ text: t, trick, mark: true });
      }
      const others = plays.filter((p) => p.seat !== 0 && suitOf(p.card) !== lead);
      if (suitOf(me) !== lead && once('disc-after')) {
        seen.add('disc-told');
        before.push({ text: '垫的牌不比大小。' + SUIT_NAME[lead] + '里 ' + label(top) + ' 最大，' + whoName(w) + '收走这一轮。', trick, mark: true });
      } else if (others.length && !seen.has('disc-told')) {
        seen.add('disc-told');
        before.push({ text: others.map((p) => NAMES[p.seat]).join('和') + '没有' + SUIT_NAME[lead] + '，' + (others.length > 1 ? '各' : '') + '垫了一张：没这门花色时，出哪张都行，叫「垫牌」。垫的牌不比大小。', trick, mark: true });
      }
      return { before, after: [] };
    }
    function outro(r) {
      const sc = R.roundScores(r), bits = [];
      if (r.captured[0].includes(SHEEP)) bits.push('你吃羊 +100');
      const pt = [0, 1, 2, 3].find((s) => r.captured[s].includes(PIG));
      if (pt != null) bits.push(whoName(pt) + '吃猪 −100');
      return [{ text: '先打到这里：' + bits.join('，') + '。剩下的牌照这样打完；红桃、变压器这些，碰到时再讲。', scores: sc }];
    }
    return { intro: [], hint, afterTrick, outro };
  }

  /* 乙：专门为这四件事配的一副牌，上家拿 ♠2 先出，四轮收尾：
   *   第 1 轮 上家领 ♠2 → 我跟黑桃（♠3 或猪 ♠Q）→ 对家 ♠A 吃（我在这出猪 = 躲掉）
   *   第 2 轮 对家领草花，我一张草花都没有 → 亲手垫一张（垫猪 = 躲掉）→ 上家 ♣A 吃
   *   第 3 轮 上家领小黑桃：猪还在我手里就被拱出来，下家 ♠K 吃 → 下家先出
   *   第 4 轮 下家领小方块，对家只有羊 ♦J、上家 ♦Q，我最后出：♦A / ♦K 抢到羊，小的就让上家收走
   * 猪无论怎样都不会落到我手里；羊抢不抢得到看我自己。 */
  const B_HANDS = [
    cards('♠3 ♠Q ♦A ♦K ♦4 ♦2 ♥2 ♥3 ♥4 ♥5 ♥6 ♥7 ♥8'),
    cards('♠4 ♠6 ♠K ♣7 ♣8 ♣10 ♦3 ♦5 ♦6 ♦7 ♦8 ♦9 ♦10'),
    cards('♠A ♦J ♣2 ♣3 ♣4 ♣5 ♣6 ♥9 ♥10 ♥J ♥Q ♥K ♥A'),
    cards('♠2 ♠5 ♠7 ♠8 ♠9 ♠10 ♠J ♣A ♣9 ♣J ♣Q ♣K ♦Q'),
  ];
  const B_MAX = 4;
  function bRound() { return R.createRound(B_HANDS, 3, R.SPADE_TWO, RULES); }
  function bDirector(r, s) {
    const legal = R.legalFor(r, s), lead = R.leadSuitOf(r);
    const want = (t) => (legal.includes(card(t)) ? card(t) : -1);
    const quiet = () => { const q = legal.filter((x) => !R.isScoring(x) && x !== K_SPADE && x !== DOUBLER); return lo(q.length ? q : legal); };
    if (lead < 0) {
      if (s === 3) return lo(of(legal, SPADE).length ? of(legal, SPADE) : legal);   // 第 1、3 轮：上家领小黑桃
      if (s === 2) return lo(of(legal, CLUB).length ? of(legal, CLUB) : legal);     // 第 2 轮：对家领小草花
      return lo(of(legal, DIAMOND).length ? of(legal, DIAMOND) : legal);            // 第 4 轮：下家领小方块
    }
    const pick = [want('♠A'), want('♣A'), want('♦Q'), r.trickNo === 2 ? want('♠K') : -1].find((x) => x >= 0 && suitOf(x) === lead);
    if (pick != null) return pick;
    const f = of(legal, lead).filter((x) => x !== DOUBLER && x !== K_SPADE);
    return f.length ? lo(f) : quiet();
  }
  function bDone(r) { return !r.trick.length && r.trickNo >= B_MAX; }
  function createBCoach() {
    const intro = [{ text: label(PIG) + ' 是猪，谁收下谁 −100；' + label(SHEEP) + ' 是羊，谁收下谁 +100。你手里有猪。' }];
    function hint(r) {
      const lead = R.leadSuitOf(r), hand = r.hands[0], t = r.trickNo;
      if (t === 0) return '上家出了黑桃。你有黑桃，就得出黑桃。';
      if (t === 1) return '这一轮是草花，你一张草花都没有——可以垫任意一张。';
      if (t === 2 && hand.includes(PIG) && of(hand, SPADE).length === 1) return '你只剩猪这一张黑桃，只能出它。';
      if (t === 3 && lead === DIAMOND && r.trick.some((p) => p.card === SHEEP)) return '羊已经在桌上了。';
      return null;
    }
    function afterTrick(done, r) {
      const before = [], plays = done.plays, w = done.winner, trick = { plays, winner: w };
      const top = plays.find((p) => p.seat === w).card, me = plays.find((p) => p.seat === 0).card;
      const t = r.trickNo;
      if (t === 1) before.push({ text: '每门花色都是 2 最小、A 最大：' + whoName(w) + '的 ' + label(top) + ' 最大，收走这一轮。' + (me === PIG ? '你的猪也跟着归了他——躲掉了。' : ''), trick, mark: true });
      else if (t === 2) before.push({ text: '垫的牌不比大小，' + whoName(w) + '的 ' + label(top) + ' 最大，收走这一轮。' + (me === PIG ? '你把猪垫给了他——躲掉了。' : ''), trick, mark: true });
      else if (t === 3 && me === PIG) before.push({ text: '猪被小黑桃逼了出来，这叫「拱猪」。幸好' + whoName(w) + '的 ' + label(top) + ' 更大，猪归了他。', trick, mark: true });
      else if (t === 4) {
        if (w === 0) before.push({ text: '你的 ' + label(me) + ' 最大，抢到了羊：+100。', trick, mark: true });
        else {
          const could = [card('♦A'), card('♦K')].filter((c) => B_HANDS[0].includes(c) && !r.history.slice(0, 3).some((h) => h.plays.some((p) => p.card === c)));
          before.push({ text: whoName(w) + '的 ' + label(top) + ' 收走了羊。' + (could.length ? '刚才出 ' + could.map(label).join(' 或 ') + ' 就能抢到。' : ''), trick, mark: true });
        }
      }
      return { before, after: [] };
    }
    function outro() { return [{ text: '跟牌、垫牌、躲猪、抢羊，就这四样。红桃、变压器这些，打的时候碰到再讲。' }]; }
    return { intro, hint, afterTrick, outro };
  }

  /* ───── 新手教程 · 一步一句（2026-12-22 用户，已默认；?gzteach=0 回旧）─────
   * 用户要的：无微不至、一步步带着走，每一步只有一个意思、一句话，多余的字不要。
   * 顺序（用户看过第一版后定的）：先让人习惯「怎么吃牌」，再讲分数——
   *   花色重要 → 最大的人把四张牌都吃掉 → 从 2 到 A 的大小 → 吃牌的人下一轮先出；
   *   前两轮吃到的牌什么用也没有，后面吃到特别的牌才有分，吃到的那一刻才介绍它是谁、值多少。
   *   台词里点名的牌一律用 label() 画成牌面，不写「J、Q、K」「A」这种字母数字（2026-12-22 用户）。
   *   我每一步都能出任何合法的牌，不指定、不拦（用户：突然只能出一张会觉得奇怪）；♠2 那张是规矩。
   *   发牌前「一副牌 52 张」→ 真的发一遍牌 →「每人 13 张」
   *   第 1 轮 我出 ♠2 —— 花色、跟牌、大小、吃牌、下一轮谁先出；上家 ♠A 吃
   *   第 2 轮 上家出草花 —— 同样的事再来一遍，这次对家 ♣A 吃，先出的人跟着换
   *   第 3 轮 对家出黑桃 —— 下家的黑桃只剩猪，自己吃下 −100：认识「猪」（为什么叫「拱猪」不讲：这时基本规则还没吃透，听不懂「逼出来」，2026-12-22 用户）
   *   第 4 轮 下家出草花 —— 对家跟出变压器，下家自己吃下：−100 变 −200。变压器和羊分在两轮讲，一轮只认一张新牌（2026-12-22 用户）
   *   第 5 轮 下家出红桃 —— 对家 ♥A 吃下四张红桃：牌面是几就扣几分（J Q K 就是 11、12、13）、只有 A 特殊（最大却只扣 1 分）、全红
   *     （2026-12-22 用户：红桃单独一轮、放在垫牌前面；原来和垫牌挤在同一轮，一次要学的太多）
   *   第 6 轮 对家出草花 —— 我没有草花了，垫哪张都行，不指着哪一张（2026-12-22 用户：这时他什么都不知道，限制他出牌很奇怪）；上家吃，这一轮只讲垫牌
   *   第 7 轮 上家出方块 —— 我的方块最大，对家的羊归我：+100
   *   第 8 轮起 规则讲完，剩下的牌自己打完：我先出，三家交给机器人（director 返回 −1），每一轮还是说谁最大、谁吃牌，吃到红桃摆算式，打完 13 轮走正常结算
   *     （2026-12-22 用户：讲完就结束，太短、很奇怪；「13 张牌出完，按吃到的牌算分……」是废话，删）
   * 测试把我能走的每一条路都走一遍。 */
  const C_HANDS = [
    cards('♠2 ♠7 ♠9 ♥3 ♥5 ♥6 ♥9 ♥K ♦Q ♦K ♦A ♣6 ♣9'),
    cards('♠5 ♠Q ♥7 ♥J ♥Q ♦3 ♦8 ♦10 ♣2 ♣3 ♣4 ♣7 ♣K'),
    cards('♠3 ♠4 ♠6 ♠8 ♠J ♠K ♥4 ♥8 ♥A ♦J ♣8 ♣10 ♣A'),
    cards('♠10 ♠A ♥2 ♥10 ♦2 ♦4 ♦5 ♦6 ♦7 ♦9 ♣5 ♣J ♣Q'),
  ];
  const C_PLAN = [   // 三家每一轮出什么（1 下家 / 2 对家 / 3 上家）
    { 1: '♠5', 2: '♠3', 3: '♠A' },
    { 3: '♣J', 1: '♣3', 2: '♣A' },
    { 2: '♠8', 3: '♠10', 1: '♠Q' },
    { 1: '♣K', 2: '♣10', 3: '♣5' },
    { 1: '♥7', 2: '♥A', 3: '♥10' },
    { 2: '♣8', 3: '♣Q', 1: '♣4' },
    { 3: '♦2', 1: '♦3', 2: '♦J' },
  ];
  const C_MAX = C_PLAN.length;   // 讲到第几轮
  function cRound() { return R.createRound(C_HANDS, 0, R.SPADE_TWO, RULES); }
  function cDirector(r, s) {
    const plan = C_PLAN[r.trickNo];
    if (!plan) return -1;   // 剧本讲完了：交给机器人（gongzhu.js tutStep）
    const legal = R.legalFor(r, s), c = plan[s] ? card(plan[s]) : -1;
    return legal.includes(c) ? c : lo(legal);
  }
  const cDone = (r) => R.isRoundOver(r);
  function createCCoach() {
    const PG = label(PIG), SH = label(SHEEP), DB = label(DOUBLER), S2 = label(R.SPADE_TWO);
    const sg = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    const seen = new Set();
    const once = (k) => (seen.has(k) ? false : (seen.add(k), true));
    const intro = [{ text: '「拱猪」用一副扑克牌，去掉大小王，共 52 张。', show: [card('♠A'), card('♥A'), card('♣A'), card('♦A')] }];   // 发牌前
    const dealt = [{ text: '平均发给 4 个人，每人 13 张。' }];   // 发完
    // 牌打到一半停下来讲（等点继续）。at：桌上已经有牌，讲解避开它们（up 上半桌 / low 我出牌的位置）；suit：桌子中间那颗大花色亮起来
    function mid(r) {
      const t = r.trickNo, n = r.trick.length;
      if (t === 0 && !n && once('start')) return [{ text: '游戏开始。\n由持有 ' + S2 + ' 的人先出，第一张必须出 ' + S2 + '。' }];
      if (t === 0 && n === 1 && once('suit0')) {
        return [
          { text: '每一轮的花色，由第一个人出的牌决定。', at: 'up' },
          { text: '你先出了 ' + S2 + '，所以这一轮是「黑桃」轮。', at: 'up', suit: true },
          { text: '其他人手里有黑桃，就必须出黑桃。', at: 'up', suit: true },
        ];
      }
      // 后面每一轮都像第一轮那样：第一张刚落桌就停下，说谁先出了什么、所以是什么花色（用户：这里要慢一点）
      if (n === 1 && t < C_MAX && once('suit' + t)) {
        const p = r.trick[0];
        return [{ text: whoName(p.seat) + '先出了 ' + label(p.card) + '，所以这一轮是「' + ['黑桃', '红桃', '方块', '草花'][suitOf(p.card)] + '」轮。', at: 'low', suit: true }];
      }
      if (t === 5 && n === 2 && once('discard')) return [{ text: '你没有草花，所以不受「草花」轮的花色限制，\n可以出手上的任意一张牌。\n这叫「垫牌」。', at: 'low', suit: true }];
      return [];
    }
    function hint(r) {
      const t = r.trickNo;
      if (t === 0) return S2 + ' 在你手里，点「出牌」。';
      // 其余每一轮都说同一句规则，一直到自己打的那几轮：要反复强化才会留下印象；不说「只剩一张，就出它」这种碰巧的理由（2026-12-22 用户）
      const lead = R.leadSuitOf(r), su = SUIT_NAME[lead];
      if (lead < 0) return '上一轮是你最大，所以这一轮接着由你先出。';
      if (of(r.hands[0], lead).length) return '这一轮是「' + su + '」轮，所以你要出' + su + '。';
      return '这一轮是「' + su + '」轮，你没有' + su + '，可以垫任意一张。';
    }
    function afterTrick(done, r) {
      const before = [], after = [], t = r.trickNo, plays = done.plays, w = done.winner;
      const top = label(plays.find((p) => p.seat === w).card);
      const say = (text, win = w) => before.push({ text, trick: { plays, winner: win }, table: true });   // 四张牌留在桌上讲；win = -1：先不点出谁最大
      const big = () => say('这一轮是「' + SUIT_NAME[suitOf(plays[0].card)] + '」轮，\n' + whoName(w) + '的 ' + top + ' 最大，' + whoName(w) + '吃牌。');   // 每一轮都先点明是什么花色的轮，再说谁最大（2026-12-22 用户）
      const next = (s) => { const he = s === 0 ? '你' : '他'; return whoName(s) + '的牌最大，' + he + '吃了牌，\n所以下一轮由' + he + '先出。'; };   // 三件事连起来说：最大 = 吃牌 = 下一轮先出（2026-12-22 用户）
      // 有人吃到红桃：摆出算式。算的是这家到现在的总分，连同之前吃到的猪、羊、红桃，和头像旁边那个数对得上（2026-12-22 用户：下家还有猪，翻倍要把 −100 一起算进去）
      const eatHearts = () => {
        const who = whoName(w), cap = r.captured[w], byRank = (a, b) => rankOf(a) - rankOf(b);
        const hs = plays.map((p) => p.card).filter(R.isHeart).sort(byRank), old = cap.filter((c) => R.isHeart(c) && !hs.includes(c)).sort(byRank);
        if (hs.length && hs.length + old.length === 13) {
          after.push({ text: who + '集齐了 13 张红桃，\n这就是「全红」。', allHearts: true, focus: w });
        } else if (hs.length && (w === 0 || once('heart' + w))) {   // 我吃到的每次都算，别家各算一次
          const v = (c) => R.heartValue(c, RULES), add = (l) => l.reduce((n, c) => n + v(c), 0), dbl = cap.includes(DOUBLER);
          const parts = [], had = [];
          if (cap.includes(PIG)) { parts.push({ card: PIG, label: '−100' }); had.push('「猪」'); }
          if (cap.includes(SHEEP)) { parts.push({ card: SHEEP, label: '+100', tone: 'pos' }); had.push('「羊」'); }
          if (old.length) { parts.push({ card: old[0], cards: old, label: sg(add(old)) }); had.push('之前的红桃'); }   // 之前吃到的红桃叠成一摞，下面写小计
          hs.forEach((c) => parts.push({ card: c, label: sg(v(c)) }));
          if (dbl) parts.push({ card: DOUBLER, label: '×2', tone: 'gold' });
          const sum = ((cap.includes(PIG) ? -100 : 0) + (cap.includes(SHEEP) ? 100 : 0) + add(old) + add(hs)) * (dbl ? 2 : 1);
          const face = hs.filter((c) => rankOf(c) > 8);   // J Q K A 从牌面上看不出数字，再说一遍
          const more = had.length ? '加上' + had.join('、') + (dbl ? '，再一起翻倍。' : '，一起算。')
            : dbl ? '有「变压器」，再翻倍。' : face.length ? face.map((c) => label(c) + ' 是 ' + -v(c)).join('，') + '。' : '';
          after.push({ text: who + '吃到了红桃，牌面是几，就扣几分。' + (more && '\n' + more), parts, sum: parts.length > 1 ? sg(sum) : null, focus: w });
        }
      };
      if (t === 1) {
        // 先说吃牌（牌还在桌上），牌被收走以后再摊开讲大小——一上来就讲大小会让人发懵（2026-12-22 用户）
        say('谁的牌最大，谁就把这四张牌吃掉。', -1);
        big();
        after.push({ text: '「拱猪」里的大小顺序是：' + S2 + ' 最小，' + label(card('♠A')) + ' 最大。', ranks: true });
        after.push({ text: next(w) });
      } else if (t === 2) {
        big();
        after.push({ text: next(w) });
      } else if (t === 3) {
        big();
        after.push({ text: '下家吃到了 ' + PG + '，它叫「猪」。', worth: { card: PIG, now: '−100', tone: 'neg' }, focus: 1 });
      } else if (t === 4) {
        big();
        after.push({ text: '下家吃到了 ' + DB + '，它叫「变压器」。', worth: { card: DOUBLER, now: '×2', tone: 'gold', note: '这一局的得分翻倍' }, focus: 1 });
        // 摆出算式：猪 −100 × 变压器 2 = −200，和红桃累计扣分同一种摆法（2026-12-22 用户）
        after.push({ text: '下家的得分翻倍，\n' + PG + ' 的 −100 变成了 −200。', parts: [{ card: PIG, label: '−100' }, { card: DOUBLER, label: '×2', tone: 'gold' }], sum: '−200', focus: 1 });
      } else if (t === 5) {
        big();
        // 下面几步是同一排红桃，位置一动不动，只换字：每句都是两行（2026-12-22 用户：像一个连贯的变化，文字要有起承转合）
        after.push({ text: '对家吃到了红桃。\n牌面是几，就扣几分。', heartChart: true, focus: 2 });
        // J Q K 不是特例，只是有人玩牌少、不知道它们就是 11、12、13；真正特殊的只有 A，要单独说（2026-12-22 用户）
        after.push({ text: ['♥J', '♥Q', '♥K'].map((x) => label(card(x))).join(' ') + ' 就是 11、12、13，\n同样是按牌面扣分。', heartChart: true, lit: 'jqk' });
        after.push({ text: '只有 ' + label(R.HEART_ACE) + ' 特殊：\n它最大，但是只扣 1 分。', heartChart: true, lit: 'ace' });
        after.push({ text: '但是，如果集齐 13 张红桃，\n局势就会逆转。', heartChart: true });
        after.push({ text: '红桃由负变正，一共 +200。\n这叫「全红」。', allHearts: true });
      } else if (t === 6) {
        const mine = label(plays.find((p) => p.seat === 0).card);
        say('这一轮是「草花」轮，只在草花里比大小。', -1);
        say('你出的 ' + mine + ' 不是草花，不参与比较。', -1);
        big();
        eatHearts();   // 我垫的是红桃：上家要扣分，摆一下算式
      } else if (t === 7) {
        big();
        after.push({ text: '你吃到了 ' + SH + '，它叫「羊」。', worth: { card: SHEEP, now: '+100', tone: 'pos' }, focus: 0 });
        after.push({ text: next(0) });
        after.push({ text: '规则就这些。\n剩下的牌，由你自己打完。' });
      } else {
        // 自己打的那几轮：每一轮都再说一遍谁最大、谁吃牌；吃到红桃就摆出算式（用户：不能默认讲一遍就都记住了，2026-12-22）
        big();
        eatHearts();
      }
      return { before, after };
    }
    const outro = () => [];   // 13 轮真的打完了，直接出结算
    return { intro, dealt, mid, hint, afterTrick, outro };
  }

  /* ───── 进阶教程 · 明牌 · 一步一句 + 自己选（2026-12-22，已默认；?gzteach=0 回旧）─────
   * 前半还是用户定的那副牌（四张能明的都在我手里，见 advanced2），改成一句一步，规矩在碰到的那一刻才讲。
   * 后半是新的：三手牌，自己决定明不明（数据：学完明牌教程的人里，后来真的亮过牌的很少——只讲了规矩，没讲什么时候该明）。
   * 三道题的答案用机器人模拟过（每题 4000 副随机牌，明比不明平均差多少分）：羊 +120、短黑桃的猪 −81、长黑桃的猪 +45。 */
  const QUIZ = [
    { hand: cards('♠3 ♠7 ♥2 ♥5 ♥8 ♣4 ♣7 ♣J ♦6 ♦J ♦Q ♦K ♦A'), card: SHEEP, yes: true, show: cards('♦J ♦Q ♦K ♦A'), why: '方块你最大，{♦J} 吃得回来。' },
    { hand: cards('♠5 ♠Q ♥2 ♥4 ♥7 ♥9 ♣4 ♣7 ♣9 ♦3 ♦6 ♦8 ♦10'), card: PIG, yes: false, show: cards('♠5 ♠Q'), why: '黑桃只有两张，{♠Q} 很快会被拱出来。' },
    { hand: cards('♠3 ♠4 ♠6 ♠7 ♠9 ♠J ♠Q ♥2 ♥5 ♣3 ♣6 ♦4 ♦7'), card: PIG, yes: true, show: cards('♠3 ♠4 ♠6 ♠7 ♠9 ♠J ♠Q'), why: '黑桃够多，{♠Q} 能留着垫给别人。' },
  ];
  // 一道题的牌局：我的牌是题目，别家发剩下的（只看张数，不会打）
  function quizRound(i) {
    const mine = QUIZ[i].hand, rest = [];
    for (let c = 0; c < 52; c++) if (!mine.includes(c)) rest.push(c);
    const hands = [mine.slice(), [], [], []];
    rest.forEach((c, k) => hands[1 + (k % 3)].push(c));
    return R.createRound(hands, hands.findIndex((h) => h.includes(R.SPADE_TWO)), R.SPADE_TWO, ADV_RULES);
  }
  function createAdv4Coach() {
    const who = (s) => (s === 0 ? '你' : NAMES[s]);
    const sg = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    const HA = label(R.HEART_ACE), PG = label(PIG), SH = label(SHEEP), DB = label(DOUBLER);
    const intro = [
      { text: '发完牌、开打前，可以先「明牌」。' },
      { text: '能明的只有这四张：', show: [R.HEART_ACE, PIG, SHEEP, DOUBLER] },
      { text: '明牌就是亮给大家看，换来效果翻倍。' },
    ];
    const pick = '这四张都在你手里。全点上，再点「明牌」。';
    const afterExpose = [
      { text: '明了以后，效果翻倍：', worths: [
        { card: R.HEART_ACE, now: '×2', tone: 'neg', note: '红桃扣分' },
        { card: PIG, now: '−200', was: '−100', tone: 'neg' },
        { card: SHEEP, now: '+200', was: '+100', tone: 'pos' },
        { card: DOUBLER, now: '×4', was: '×2', tone: 'gold' }] },
      { text: '但明了的牌，那门花色第一次出现的那一轮不能出。' },
    ];
    function hint(r) {
      const lead = R.leadSuitOf(r), t = r.trickNo;
      if (t === 0 && lead === SPADE) return '第一次打「黑桃」轮，' + PG + ' 不能出，出 ' + label(card('♠4')) + '。';
      if (t === 1 && lead === HEART) return '第一次打「红桃」轮，' + HA + ' 也不能出，出别的红桃。';
      if (t === 2 && lead === CLUB) return '第一次打「草花」轮，' + DB + ' 也不能出。';
      if (t === 3 && lead === DIAMOND) return '方块你只有 ' + SH + ' 一张。只剩它时例外，可以出。';
      if (t === 4) return '「草花」轮打过了，' + DB + ' 现在能出了。';
      if (t === 5) return '「黑桃」轮也打过了，把 ' + PG + ' 打出去。';
      return null;
    }
    function afterTrick(done, r) {
      const after = [];
      const t = r.trickNo, w = done.winner, plays = done.plays;
      if (t === 2) {
        const hearts = plays.map((p) => p.card).filter(R.isHeart).sort((a, b) => rankOf(b) - rankOf(a));
        after.push({ text: who(w) + '吃到了红桃。你明了 ' + HA + '，每张都扣两倍：',
          parts: hearts.map((c) => ({ card: c, value: R.heartValue(c, ADV_RULES) * 2 })), focus: w });
      } else if (t === 4 && w === 0) {
        after.push({ text: '你吃到了明的 ' + SH + '：', worth: { card: SHEEP, now: '+200', was: '+100', tone: 'pos' }, focus: 0 });
      } else if (t === 5 && w === 0) {
        const sc = R.scoreCaptured(r.captured[0], R.scoreCtx(r));
        const base = sc.heartScore + sc.pigScore + sc.sheepScore;
        // 和新手教程讲「变压器」那步同一种说法、同一种算式：分数前面画上它是哪张牌的分（2026-12-22 用户）
        after.push(base === 200
          ? { text: DB + ' 也吃回来了，\n' + SH + ' 的 ' + sg(base) + ' 变成了 ' + sg(sc.total) + '。', parts: [{ card: SHEEP, label: sg(base), tone: 'pos' }, { card: DOUBLER, label: '×4', tone: 'gold' }], sum: sg(sc.total), focus: 0 }
          : { text: DB + ' 也吃回来了：' + sg(base) + ' × 4 = ' + sg(sc.total) + '。', worth: { card: DOUBLER, now: '×4', was: '×2', tone: 'gold' }, focus: 0 });
      } else if (t === 6) {
        after.push({ text: who(w) + '吃到了明的 ' + PG + '：', worth: { card: PIG, now: '−200', was: '−100', tone: 'neg' }, focus: w });
        after.push({ text: '那什么时候该明？三手牌，你来定。' });
      }
      return { before: [], after };
    }
    const quizAsk = (i) => ['这手牌，', '换一手，', '再换一手，'][i] + label(QUIZ[i].card) + ' 明不明？';
    // ok：选对没有。先说对不对，再说一句为什么
    function quizSay(i, did) {
      const q = QUIZ[i], ok = did === q.yes;
      const head = ok ? '对！' : q.yes ? '这手可以明。' : '这手别明。';
      const out = [{ text: head + q.why, show: q.show, mark: q.card, ok }];   // 摆出这手牌里说明问题的那几张，明的那张画成明牌样子（只在该明时）
      if (!q.yes) delete out[0].mark;
      if (i === QUIZ.length - 1) out.push({ text: '记住：有把握才明。' });
      return out;
    }
    return { intro, pick, afterExpose, hint, afterTrick, quizAsk, quizSay };
  }
  const advanced4 = Object.assign({}, advanced2, { createCoach: createAdv4Coach, QUIZ, quizRound });

  const short = {
    a: { id: 'a', HANDS, RULES, MAX: A_MAX, createRound, director: aDirector, createCoach: createACoach, isDone: aDone },
    b: { id: 'b', HANDS: B_HANDS, RULES, MAX: B_MAX, createRound: bRound, director: bDirector, createCoach: createBCoach, isDone: bDone },
    c: { id: 'c', HANDS: C_HANDS, RULES, MAX: C_MAX, createRound: cRound, director: cDirector, createCoach: createCCoach, isDone: cDone, deal: true },
  };

  return { HANDS, RULES, createRound, director, createCoach, card, cards, advanced, advanced2, advanced3, advanced4, short };
});
