'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const R = require('../assets/js/games/gongzhu-rules.js');
const AI = require('../assets/js/games/gongzhu-ai.js');

function playOut(policies, seed) {
  const rng = R.makeRng(seed);
  const hands = R.deal(rng);
  const r = R.createRound(hands, R.firstLeader(hands));
  while (!R.isRoundOver(r)) {
    const s = r.turn;
    const card = policies[s](r, s, rng);
    assert.ok(R.legalFor(r, s).includes(card), `seat ${s} played illegal ${R.cardLabel(card)}`);
    R.playCard(r, s, card);
  }
  return R.roundScores(r);
}

test('heuristic policies only play legal cards', () => {
  for (let g = 0; g < 300; g++) playOut([AI.basicPolicy, AI.countingPolicy, AI.randomPolicy, AI.countingPolicy], g + 1);
});

test('search policies only play legal cards', () => {
  const pimc = AI.makePimc({ samples: 6 });
  const ismcts = AI.makeIsmcts({ iterations: 80 });
  for (let g = 0; g < 6; g++) playOut([pimc, AI.countingPolicy, ismcts, AI.basicPolicy], 100 + g);
});

test('every tier resolves to a working policy', () => {
  for (const tier of Object.keys(AI.TIERS)) playOut([0, 1, 2, 3].map(() => AI.policyForTier(tier)), 7);
});

test('determinize keeps own hand, hand sizes and known voids', () => {
  const rng = R.makeRng(9);
  for (let g = 0; g < 200; g++) {
    const hands = R.deal(rng);
    const r = R.createRound(hands, R.firstLeader(hands));
    const stop = (rng() * 40) | 0;
    for (let i = 0; i < stop; i++) R.playCard(r, r.turn, AI.basicPolicy(r, r.turn, rng));
    const seat = r.turn;
    const d = AI.determinize(r, seat, rng);
    assert.deepEqual(d.hands[seat], r.hands[seat]);
    const all = d.hands.flat().concat(Array.from({ length: 52 }, (_, c) => c).filter((c) => r.played[c]));
    assert.deepEqual(all.sort((a, b) => a - b), Array.from({ length: 52 }, (_, c) => c));
    for (let s = 0; s < 4; s++) {
      assert.equal(d.hands[s].length, r.hands[s].length);
      for (const c of d.hands[s]) assert.ok(s === seat || !r.voids[s][R.suitOf(c)], 'sampled card breaks a known void');
    }
  }
});

test('counting dumps the pig under a higher spade', () => {
  // 我（座位 3）手里 ♠Q ♠5 ♥2，别人领 ♠3、♠K 已经压上：该垫猪
  const hands = [[1], [11], [2], [R.PIG, 3, 14]];
  const r = R.createRound(hands, 0);
  r.hands = [[1, 20], [11, 21], [2, 22], [R.PIG, 3, 14]];
  R.playCard(r, 0, 1);
  R.playCard(r, 1, 11);
  R.playCard(r, 2, 2);
  assert.equal(AI.countingPolicy(r, 3), R.PIG);
});

test('determinize keeps exposed cards with their owners', () => {
  const rng = R.makeRng(11);
  for (let g = 0; g < 50; g++) {
    const hands = R.deal(rng);
    const r = R.createRound(hands, R.firstLeader(hands), -1);
    for (const c of R.EXPOSABLE) R.expose(r, hands.findIndex((h) => h.includes(c)), c);
    const viewer = g % 4;
    const d = AI.determinize(r, viewer, rng);
    for (const [c, o] of r.exposed) assert.ok(d.hands[o].includes(c));
    d.hands.forEach((h, s) => assert.equal(h.length, hands[s].length));
    assert.equal(new Set(d.hands.flat()).size, 52);
  }
});

test('exposers return only exposable cards from the own hand, and nothing when disabled', () => {
  const rng = R.makeRng(12);
  for (let g = 0; g < 10; g++) {
    const hands = R.deal(rng);
    const r = R.createRound(hands, R.firstLeader(hands), R.SPADE_TWO);
    for (let s = 0; s < 4; s++) {
      for (const tier of ['easy', 'normal', 'hard', 'master']) {
        const e = AI.exposerForTier(tier)(r, s, rng);
        for (const c of e) assert.ok(R.EXPOSABLE.includes(c) && hands[s].includes(c));
      }
    }
    const off = R.createRound(hands, 0, -1, { expose: false });
    assert.deepEqual(AI.exposerForTier('hard')(off, 0, rng), []);
  }
});

test('all tiers play legal cards with exposures and other rules', () => {
  const rng = R.makeRng(13);
  const rulesList = [{ hearts: 'classic', allHeartsPig: 'swap' }, { leader: 'pig', allHeartsPig: 'manjuan' }];
  for (const rules of rulesList) {
    const hands = R.deal(rng);
    const r = R.createRound(hands, R.firstLeader(hands), R.SPADE_TWO, rules);
    for (const c of R.EXPOSABLE) R.expose(r, hands.findIndex((h) => h.includes(c)), c);
    const tiers = ['easy', 'master', 'hard', 'normal'];
    while (!R.isRoundOver(r)) {
      const s = r.turn;
      const pol = s === 2 ? AI.makeIsmcts({ iterations: 200 }) : AI.policyForTier(tiers[s]);
      const c = pol(r, s, rng);
      assert.ok(R.legalFor(r, s).includes(c));
      R.playCard(r, s, c);
    }
  }
});

test('v2 net: root filter keeps the 2 best cards and the search only plays them', () => {
  const fs = require('fs');
  const txt = fs.readFileSync(require.resolve('../assets/js/games/gongzhu-v2net.js'), 'utf8');
  const w = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
  const net = AI.loadV2Net(w);
  const filt = AI.makeV2Filter(net, 2);
  const pol = AI.makeIsmcts({ iterations: 60, rootFilter: filt });
  const rng = R.makeRng(9);
  const hands = R.deal(rng);
  const r = R.createRound(hands, R.firstLeader(hands));
  let checked = 0;
  while (!R.isRoundOver(r)) {
    const s = r.turn, legal = R.legalFor(r, s);
    const q = AI.v2Q(net, r, s, legal);
    assert.equal(q.length, legal.length);
    assert.ok(Array.from(q).every(Number.isFinite));
    const keep = filt(r, s, legal);
    const card = pol(r, s, R.makeRng(checked + 1));
    if (legal.length > 2) {
      assert.equal(keep.size, 2);
      const best = legal[q.indexOf(Math.max(...q))];
      assert.ok(keep.has(best));
      assert.ok(keep.has(card), 'search played a card outside the filter');
      checked++;
    } else assert.equal(keep, null);
    R.playCard(r, s, card);
  }
  assert.ok(checked > 5);
});

test('v2 exposer only shows own exposable cards, nothing when expose is off', () => {
  const fs = require('fs');
  const txt = fs.readFileSync(require.resolve('../assets/js/games/gongzhu-v2net.js'), 'utf8');
  const ex = AI.makeV2Exposer(AI.loadV2Net(JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1))), 3);
  for (let g = 0; g < 12; g++) {
    const rng = R.makeRng(300 + g);
    const hands = R.deal(rng);
    const off = R.createRound(hands, 0, -1, R.normalizeRules({ expose: false }));
    assert.deepEqual(ex(off, 1, rng), []);
    const r = R.createRound(hands, g % 4, -1, R.normalizeRules({}));
    for (let d = 0; d < 4; d++) {
      const s = (g + d) % 4;
      const cards = ex(r, s, rng);
      for (const c of cards) { assert.ok(R.EXPOSABLE.includes(c) && r.hands[s].includes(c)); R.expose(r, s, c); }
    }
  }
});

test('team bots do not drop the pig on a mate who already won the spade trick', () => {
  const { SPADE, PIG } = R;
  for (const tier of ['teamEasy', 'teamNormal']) {
    const pol = AI.policyForTier(tier);
    let seen = 0;
    for (let g = 0; g < 4000 && seen < 40; g++) {
      const rng = R.makeRng(9000 + g);
      const hands = R.deal(rng);
      const r = R.createRound(hands, R.firstLeader(hands));
      while (!R.isRoundOver(r)) {
        const s = r.turn, legal = R.legalFor(r, s), t = AI.trickState(r);
        const card = pol(r, s, rng);
        assert.ok(legal.includes(card));
        if (t && t.topSeat === (s + 2) % 4 && t.lead === SPADE && t.topRank > R.rankOf(PIG) && legal.includes(PIG) && legal.length > 1) {
          seen++;
          assert.notEqual(card, PIG);
        }
        R.playCard(r, s, card);
      }
    }
    assert.ok(seen > 10, tier + ' ' + seen);
  }
});

test('normal bots do not feed hearts to someone who is collecting all of them', () => {
  const hearts = (r, s) => r.captured[s].filter(R.isHeart).length;
  for (const tier of ['normal', 'teamNormal']) {
    const pol = AI.policyForTier(tier);
    let seen = 0;
    for (let g = 0; g < 1500; g++) {
      const rng = R.makeRng(500 + g);
      const hands = R.deal(rng);
      const r = R.createRound(hands, R.firstLeader(hands));
      while (!R.isRoundOver(r)) {
        const s = r.turn, legal = R.legalFor(r, s), t = AI.trickState(r);
        const card = pol(r, s, rng);
        assert.ok(legal.includes(card));
        const n = [0, 1, 2, 3].map((x) => hearts(r, x));
        const alone = t && n[t.topSeat] >= 3 && n.filter((x) => x).length === 1 && t.topSeat !== s && !(tier === 'teamNormal' && t.topSeat === (s + 2) % 4);
        if (alone && !r.hands[s].some((c) => R.suitOf(c) === t.lead) && legal.some((c) => !R.isHeart(c))) {
          seen++;
          assert.ok(!R.isHeart(card), tier);
        }
        R.playCard(r, s, card);
      }
    }
    assert.ok(seen > 20, tier + ' ' + seen);
  }
});

test('team hard: the trained nets play and expose legally, are cheap, and fall back to the search without the file', () => {
  const file = require.resolve('../assets/js/games/gongzhu-teamnet.js');
  const load = (nets) => {   // 每次重新装一份：档位第一次用时就定下来了
    const self = { GongzhuRules: R, GONGZHU_TEAM: nets }, mod = { exports: {} };
    new Function('self', 'module', 'require', require('fs').readFileSync(require.resolve('../assets/js/games/gongzhu-ai.js'), 'utf8'))(self, mod, () => R);
    return mod.exports;
  };
  const w = {};
  new Function('self', require('fs').readFileSync(file, 'utf8'))(w);
  const A = load(w.GONGZHU_TEAM), OLD = load(undefined);
  assert.deepEqual(w.GONGZHU_TEAM.net.sizes.slice(-1), [1]);
  assert.deepEqual([w.GONGZHU_TEAM.x.sizes[0], w.GONGZHU_TEAM.x.sizes.slice(-1)[0]], [72, 16]);
  const play = A.policyForTier('teamHard'), show = A.exposerForTier('teamHard'), rules = R.normalizeRules({ expose: true });
  let exposed = 0, n = 0, odd = 0;
  const t0 = Date.now();
  assert.equal(play.name, 'teamHuman');   // 2026-12-28 起高手是照着人削过的，最强的那个是大师
  for (let seed = 1; seed <= 60; seed++) {
    const rng = R.makeRng(seed), hands = R.deal(rng), st = R.roundStart(rules, hands, true, 0), r = R.createRound(hands, st.leader, st.mustLead, rules);
    const picks = [0, 1, 2, 3].map((s) => show(r, s, rng));   // 网站上四家同时想
    picks.forEach((cards, s) => { for (const c of cards) { assert.ok(R.EXPOSABLE.includes(c) && r.hands[s].includes(c)); R.expose(r, s, c); exposed++; } });
    while (!R.isRoundOver(r)) { const s = r.turn, c = play(r, s, rng); assert.ok(R.legalFor(r, s).includes(c)); if (A.plainMove(r, s, c)) odd++; R.playCard(r, s, c); n++; }
  }
  assert.equal(n, 60 * 52);
  assert.equal(odd, 0);   // 眼前一眼就该做的，削弱以后也一步不漏
  assert.ok(exposed > 10 && exposed < 200, `exposed ${exposed}`);
  assert.ok((Date.now() - t0) / n < 40, 'cheap enough');   // 最后 6 轮要往后推演，云端平均约 5 毫秒
  const off = R.normalizeRules({ expose: false }), hands = R.deal(R.makeRng(3)), st = R.roundStart(off, hands, true, 0), r = R.createRound(hands, st.leader, st.mustLead, off);
  for (let s = 0; s < 4; s++) assert.deepEqual(show(r, s, R.makeRng(1)), []);
  assert.ok(R.legalFor(r, r.turn).includes(OLD.policyForTier('teamHard')(r, r.turn, R.makeRng(5))));
  assert.ok(Array.isArray(OLD.exposerForTier('teamHard')(r, r.turn, R.makeRng(5))));
});

// 后面还有人没出、但谁也盖不过队友了：羊照样要送（2026-12-26 刁钻测试第二十一轮，原来只管「我最后一家」）
test('team normal gives the sheep to a mate nobody can beat any more, even when it is not last', () => {
  const { SHEEP, suitOf, rankOf } = R;
  const pol = AI.policyForTier('teamNormal');
  let early = 0;
  for (let g = 0; g < 4000 && early < 30; g++) {
    const rng = R.makeRng(12000 + g), hands = R.deal(rng), r = R.createRound(hands, R.firstLeader(hands));
    while (!R.isRoundOver(r)) {
      const s = r.turn, legal = R.legalFor(r, s), t = AI.trickState(r), card = pol(r, s, rng);
      assert.ok(legal.includes(card));
      const beat = t && [1, 2, 3].some((d) => r.hands[(s + d) % 4].some((c) => suitOf(c) === t.lead && rankOf(c) > t.topRank));
      if (t && t.left && t.topSeat === (s + 2) % 4 && !beat && legal.includes(SHEEP) && legal.length > 1 && !(t.lead === suitOf(SHEEP) && rankOf(SHEEP) > t.topRank)) {
        early++;
        assert.equal(card, SHEEP);
      }
      R.playCard(r, s, card);
    }
  }
  assert.ok(early > 10, String(early));
});

test('team hard: rechecks when the net skips the obvious (sheep to a mate who surely wins, no sheep to a sure foe)', () => {
  const D = 26, C = 39, SHEEP = D + 9, rules = R.normalizeRules({ expose: true });
  // 第 12 轮：对家领 ♦A，下家垫 ♣2，我手里 ♦7 ♦J（羊明着）
  const at = (lead, hands) => {
    const r = R.createRound(hands, 2, -1, rules), left = new Set(hands.flat());
    for (let c = 0; c < 52; c++) if (!left.has(c)) r.played[c] = true;
    r.led = [true, true, true, true]; r.trickNo = 11; r.exposed = [[SHEEP, 0]]; r.turn = lead;
    return r;
  };
  let r = at(2, [[D + 5, SHEEP], [D + 1, C + 1], [D + 12, C + 2], [C, C + 3]]);
  R.playCard(r, 2, D + 12); R.playCard(r, 3, C);
  assert.deepEqual(AI.plainMove(r, 0, D + 5), [SHEEP]);
  assert.equal(AI.plainMove(r, 0, SHEEP), null);
  const w = {};
  new Function('self', require('fs').readFileSync(require.resolve('../assets/js/games/gongzhu-teamnet.js'), 'utf8'))(w);
  const bad = AI.loadV2Net(w.GONGZHU_TEAM.net), last = bad.WT.length - 1;
  for (let i = 0; i < bad.WT[last].length; i++) bad.WT[last][i] = 0;   // 什么都不会的网络：每张一样好，总出第一张（♦7），推演以后要改成给羊
  assert.equal(AI.makeTeamNet(bad)(r, 0, R.makeRng(4)), SHEEP);
  // 下家（对方）领 ♦A：别出羊
  r = at(1, [[D + 5, SHEEP], [D + 12, C + 1], [D + 1, C + 2], [C, C + 3]]);
  R.playCard(r, 1, D + 12); R.playCard(r, 2, D + 1); R.playCard(r, 3, C);
  assert.deepEqual(AI.plainMove(r, 0, SHEEP), [D + 5]);
});

// 2026-12-26 用户的一局：启明一家收着红桃，领 ♥J，我手里剩 ♥K ♥9。该不该拿 ♥K 去破全红，要看他最后一张还可能是什么
test('team hard: breaks the other side\'s all-hearts run when it can still happen, and not when it cannot', () => {
  const w = {};
  new Function('self', require('fs').readFileSync(require.resolve('../assets/js/games/gongzhu-teamnet.js'), 'utf8'))(w);
  const self = { GongzhuRules: R, GONGZHU_TEAM: w.GONGZHU_TEAM }, mod = { exports: {} };
  new Function('self', 'module', 'require', require('fs').readFileSync(require.resolve('../assets/js/games/gongzhu-ai.js'), 'utf8'))(self, mod, () => R);
  const play = mod.exports.policyForTier('teamHard'), H = (v) => 13 + (v === 14 ? 12 : v - 2), rules = R.normalizeRules({ expose: true });
  const at = (took, trick, rest) => {   // 0 我 1 启明 2 队友 3 摇光；trick = 启明起的三张；rest = 另外三家最后一张
    const r = R.createRound([[H(13), H(9)], [trick[0], rest[0]], [trick[1], rest[1]], [trick[2], rest[2]]], 1, -1, rules);
    for (const c of [R.HEART_ACE, R.PIG, R.SHEEP]) r.exposed.push([c, 1]);
    r.captured[1] = took.concat(R.PIG, R.SHEEP, R.DOUBLER);
    r.trickNo = 11; r.led = [true, true, true, true];
    const left = new Set(r.hands.flat());
    for (let c = 0; c < 52; c++) if (!left.has(c)) r.played[c] = true;
    for (const c of trick) R.playCard(r, r.turn, c);
    return r;
  };
  for (let seed = 1; seed <= 8; seed++) {
    // 队友垫了 ♠，外面只剩 ♥3 ♥6：他最后只能领小红桃，♥K 必赢，全红成不了 → 这一轮让他吃
    assert.equal(play(at([14, 2, 5, 7, 8, 10, 12].map(H), [H(11), 9, H(4)], [H(6), 40, H(3)]), 0, R.makeRng(seed)), H(9));
    // 外面只剩一张红桃、两张别的大牌：他最后多半领别的，♥K 垫出去就收齐了 → 现在就拿 ♥K 破掉
    assert.equal(play(at([14, 2, 5, 7, 8, 10, 12].map(H), [H(11), H(4), H(6)], [51, H(3), 12]), 0, R.makeRng(seed)), H(13));
  }
});

// 猪被别家明了，第一轮黑桃它出不来：普通档把 ♠A / ♠K 趁这一轮扔掉（2026-12-27 刁钻测试第六十二轮，原来三次里有两次出小的）
test('normal bots throw ♠A / ♠K in the first spade trick when someone else has exposed the pig', () => {
  const make = (tier, owner, mine) => {
    const rng = R.makeRng(3), rest = [];
    for (let c = 0; c < 52; c++) if (!mine.includes(c) && c !== 0 && c !== R.PIG) rest.push(c);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const hands = [mine.slice(), [], [], []];
    hands[3].push(0); hands[owner].push(R.PIG);   // 3 号位有 ♠2 先出，接着轮到我（0 号位）
    if (!hands[owner].some((c) => c < 10 && c > 0)) hands[owner].push(rest.splice(rest.findIndex((c) => c < 10), 1)[0]);
    for (const h of hands) while (h.length < 13) h.push(rest.pop());
    const r = R.createRound(hands, 3, 0, R.normalizeRules({}));
    R.expose(r, owner, R.PIG);
    R.playCard(r, 3, 0);
    return AI.policyForTier(tier)(r, 0, rng);
  };
  const low = [15, 17, 20, 28, 30, 33, 41, 43, 45];   // 凑数的小牌
  assert.equal(make('normal', 1, [3, 5, 11, 12].concat(low)), 12, '有 A 又有 K：扔 A');
  assert.equal(make('normal', 2, [3, 5, 8, 11].concat(low)), 11, '只有 K：扔 K');
  assert.equal(make('teamNormal', 1, [3, 5, 11, 12].concat(low)), 12, '组队：对方明的猪，照扔');
});

test('teamNormal gives the doubler to a partner who has (almost) every heart, and keeps it from an opponent who does', () => {
  const hearts = [...Array(13).keys()].map((k) => 13 + k), D = R.DOUBLER;
  // 剩三轮：3 号位领 ♦3，0 号位压 ♦A，1 号位跟 ♦8，轮到 2 号位（没有方块）。owner = 0 时红桃都在队友手里吃着；让 1 号位赢就换成对方
  const make = (taker, mine, extra) => {
    const win = 38, hands = [[win, 1, 2], [34, 3, 4], mine.slice(), [28, 5, 6]];
    if (taker === 1) { hands[0][0] = 34; hands[1][0] = win; }
    const r = R.createRound(hands, 3, 28, R.normalizeRules({}));
    for (let c = 0; c < 52; c++) if (!hands.some((h) => h.includes(c))) r.played[c] = 1;
    r.trickNo = 10; r.mustLead = -1;
    r.captured = [[], [], [], []];
    r.captured[taker] = hearts.concat(extra || []);
    R.playCard(r, 3, 28); R.playCard(r, 0, hands[0][0] === win ? win : 34); R.playCard(r, 1, hands[1].includes(win) ? win : 34);
    return AI.policyForTier('teamNormal')(r, 2, R.makeRng(1));
  };
  assert.equal(make(0, [D, 49, 40]), D, '队友收齐了红桃：变压器给他');
  assert.equal(make(0, [D, 49, 40], [R.PIG]), D, '吃了猪也还是正分：照给');
  assert.equal(make(0, [R.PIG, 49, 40], [R.SHEEP, D]), R.PIG, '红桃、羊、变压器都在队友那：连猪一起给，凑成大满贯');
  assert.notEqual(make(1, [D, 49, 40]), D, '对方收齐了红桃：变压器不给他');
});

// 组队大师：先猜手牌再推演
for (const file of ['gongzhu-teammaster.js', 'gongzhu-teambel.js']) test('team master with ' + file + ': plays whole rounds legally, mostly the obvious cards, and falls back when the belief file is missing', () => {
  const w = {}, src = (f) => require('fs').readFileSync(require.resolve('../assets/js/games/' + f), 'utf8');
  for (const f of ['gongzhu-teamnet.js', file]) new Function('self', src(f))(w);
  const load = (self) => { const mod = { exports: {} }; new Function('self', 'module', 'require', src('gongzhu-ai.js'))(self, mod, () => R); return mod.exports; };
  const A = load(Object.assign({ GongzhuRules: R }, w)), play = A.TIERS.teamMaster(60), rules = R.normalizeRules({ expose: true });
  let odd = 0, moves = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const rng = R.makeRng(seed), hands = R.deal(rng), st = R.roundStart(rules, hands, true, -1), r = R.createRound(hands, st.leader, st.mustLead, rules);
    while (!R.isRoundOver(r)) {
      const c = play(r, r.turn, rng);
      if (A.plainMove(r, r.turn, c)) odd++;
      moves++; R.playCard(r, r.turn, c);   // 不合规矩的牌会报错
    }
  }
  assert.ok(play.roll, file + '：没推演');
  assert.equal(moves, 156);
  assert.ok(odd <= 2, String(odd));
  assert.equal(load({ GongzhuRules: R, GONGZHU_TEAM: w.GONGZHU_TEAM }).TIERS.teamMaster().name, 'teamNetPolicy');
});

// 经典大师（2026-12-29）：专门练的网络 + 先猜手牌再推演
test('classic master: plays whole rounds legally, keeps the guard rails, falls back when the file is missing', () => {
  const w = {}, src = (f) => require('fs').readFileSync(require.resolve('../assets/js/games/' + f), 'utf8');
  for (const f of ['gongzhu-v2net.js', 'gongzhu-classicnet.js']) new Function('self', src(f))(w);
  const load = (self) => { const mod = { exports: {} }; new Function('self', 'module', 'require', src('gongzhu-ai.js'))(self, mod, () => R); return mod.exports; };
  const A = load(Object.assign({ GongzhuRules: R }, w)), play = A.TIERS.master(60), rules = R.normalizeRules({ expose: true });
  assert.equal(play.name, 'classicNetPolicy');
  let odd = 0, moves = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const rng = R.makeRng(seed), hands = R.deal(rng), st = R.roundStart(rules, hands, true, -1), r = R.createRound(hands, st.leader, st.mustLead, rules);
    while (!R.isRoundOver(r)) {
      const c = play(r, r.turn, rng), duty = A.tacticalMove(r, r.turn);
      if (duty >= 0 && duty !== c) odd++;
      moves++; R.playCard(r, r.turn, c);
    }
  }
  assert.equal(moves, 156);
  assert.ok(odd <= 2, String(odd));
  assert.notEqual(load({ GongzhuRules: R, GONGZHU_V2: w.GONGZHU_V2 }).TIERS.master().name, 'classicNetPolicy');
});

// 红桃 200 分制（2026-12-29）：两个大师用带红桃开关的推演程序；没下到时照真分的老办法打
test('masters under 200-point hearts: use the heart build for rollouts, fall back when it is missing', () => {
  const w = {}, src = (f) => require('fs').readFileSync(require.resolve('../assets/js/games/' + f), 'utf8');
  for (const f of ['v2net', 'classicnet', 'teamnet', 'teammaster']) new Function('self', src('gongzhu-' + f + '.js'))(w);
  const load = (self) => { const mod = { exports: {} }; new Function('self', 'module', 'require', src('gongzhu-ai.js'))(self, mod, () => R); return mod.exports; };
  const heart = {}; new Function('self', src('gongzhu-heart.js'))(heart);
  const A = load(Object.assign({ GongzhuRules: R }, w, heart)), B = load(Object.assign({ GongzhuRules: R }, w));
  const rules = R.normalizeRules({ expose: true, hearts: 'classic' });
  for (const tier of ['master', 'teamMaster']) {
    const play = A.TIERS[tier](60), old = B.TIERS[tier](60);
    let rolled = 0, moves = 0;
    const rng = R.makeRng(5), hands = R.deal(rng), st = R.roundStart(rules, hands, true, -1), r = R.createRound(hands, st.leader, st.mustLead, rules);
    while (!R.isRoundOver(r)) {
      if (r.trickNo >= 2 && play.plan(r, r.turn, R.makeRng(1)).from !== undefined) { rolled++; assert.equal(old.plan(r, r.turn, R.makeRng(1)).from, undefined, tier + '：没有新程序就不推演'); }
      const c = play(r, r.turn, rng);
      moves++; R.playCard(r, r.turn, c);
    }
    assert.equal(moves, 52); assert.ok(rolled > 5, tier + ' ' + rolled);
  }
});

// 200 分制专门练的出牌、猜牌网络（2026-12-30）：下到了就用，91 分制不受影响；没下到照旧
test('masters under 200-point hearts: own networks when loaded, 91-point play untouched', () => {
  const src = (f) => require('fs').readFileSync(require.resolve('../assets/js/games/' + f), 'utf8');
  const get = (...fs) => { const w = { GongzhuRules: R }; for (const f of fs) new Function('self', src('gongzhu-' + f + '.js'))(w); return w; };
  const load = (self) => { const mod = { exports: {} }; new Function('self', 'module', 'require', src('gongzhu-ai.js'))(self, mod, () => R); return mod.exports; };
  const base = ['v2net', 'classicnet', 'teamnet', 'teammaster', 'heart'], A = load(get(...base, 'heart-team', 'heart-classic')), B = load(get(...base));
  for (const tier of ['master', 'teamMaster']) {
    const now = A.TIERS[tier](60000, 24), old = B.TIERS[tier](60000, 24), differ = { face: 0, classic: 0 };
    assert.equal(now.name, old.name);
    for (const hearts of ['face', 'classic']) for (let seed = 1; seed <= 2; seed++) {
      const rules = R.normalizeRules({ expose: true, hearts }), hands = R.deal(R.makeRng(seed)), st = R.roundStart(rules, hands, true, -1), r = R.createRound(hands, st.leader, st.mustLead, rules);
      while (!R.isRoundOver(r)) {
        const s = r.turn, a = now.plan(r, s, R.makeRng(1)), b = old.plan(r, s, R.makeRng(1));
        if (a.from !== undefined) {
          const x = now.roll.run(r, s, a.from, R.makeRng(2), 24, 24, 60000), y = old.roll.run(r, s, a.from, R.makeRng(2), 24, 24, 60000);
          if (JSON.stringify(x) !== JSON.stringify(y)) differ[hearts]++;
        }
        if (a.from !== b.from || a.card !== b.card) differ[hearts]++;
        R.playCard(r, s, a.from === undefined ? a.card : a.from);
      }
    }
    assert.equal(differ.face, 0, tier); assert.ok(differ.classic > 20, tier + ' ' + differ.classic);
  }
});
