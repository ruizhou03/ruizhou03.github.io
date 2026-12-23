'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const R = require('../assets/js/games/gongzhu-rules.js');
const T = require('../assets/js/games/gongzhu-tutorial.js');
const AI = require('../assets/js/games/gongzhu-ai.js');

/* 剧本检查：每墩打完立刻核对 */
function trickProblem(done, tn) {
  const cs = done.plays.map((p) => p.card), w = done.winner;
  for (const x of cs) {
    if (R.isHeart(x) && w !== 2) return '红桃落到座位 ' + w;
    if (x === R.PIG && (w === 0 || w === 2)) return '猪落到座位 ' + w;
    if ((x === R.SHEEP || x === R.DOUBLER) && w !== 0) return '羊 / 变压器落到座位 ' + w;
  }
  if (tn === 0 && w !== 3) return '第 1 墩不是上家吃';
  if (tn === 1 && (R.suitOf(cs[0]) !== R.CLUB || cs.some(R.isScoring) || w === 0)) return '第 2 墩不对';
  if (tn === 2 && (R.suitOf(cs[0]) !== R.DIAMOND || w !== 0)) return '第 3 墩不对';
  return '';
}

test('the tutorial deal is a full deck', () => {
  const all = T.HANDS.flat();
  assert.equal(new Set(all).size, 52);
  T.HANDS.forEach((h) => assert.equal(h.length, 13));
});

test('every possible beginner line follows the script (exhaustive)', () => {
  let lines = 0;
  const finals = new Set();
  const minDiscards = { n: 99 };
  function walk(r, disc) {
    if (R.isRoundOver(r)) { lines++; finals.add(R.roundScores(r).join(',')); minDiscards.n = Math.min(minDiscards.n, disc); return; }
    const s = r.turn, lead = R.leadSuitOf(r);
    const moves = s === 0 ? R.legalFor(r, s) : [T.director(r, s)];
    for (const c of moves) {
      assert.ok(R.legalFor(r, s).includes(c));
      const d = R.cloneRound(r), tn = d.trickNo;
      const done = R.playCard(d, s, c);
      if (done) assert.equal(trickProblem(done, tn), '');
      walk(d, disc + (s === 0 && lead >= 0 && R.suitOf(c) !== lead ? 1 : 0));
    }
  }
  walk(T.createRound(), 0);
  assert.ok(lines > 1000);
  assert.deepEqual([...finals], ['200,-100,200,0']);
  assert.ok(minDiscards.n >= 3, '每条路线至少连续垫 3 次');
});

test('coach explains every key event exactly where it happens', () => {
  const rng = R.makeRng(5);
  for (let g = 0; g < 400; g++) {
    const r = T.createRound();
    const coach = T.createCoach();
    const said = [];
    while (!R.isRoundOver(r)) {
      const s = r.turn;
      let c;
      if (s === 0) { const h = coach.hint(r); if (h) said.push(h); const l = R.legalFor(r, 0); c = l[(rng() * l.length) | 0]; }
      else c = T.director(r, s);
      const done = R.playCard(r, s, c);
      if (done) { const t = coach.afterTrick(done, r); for (const m of t.before.concat(t.after)) said.push(m.text); }
    }
    const all = said.join('\n');
    for (const word of ['「羊」', '「吃羊」', '「猪」', '「变压器」', '每张红桃都要扣分', '「垫牌」', '「全红」']) assert.ok(all.includes(word), word + ' 没讲到：\n' + all);
  }
});

/* ───── 进阶教程 · 明牌 ───── */
const A = T.advanced;

test('advanced tutorial: full deck, one exposable card each', () => {
  assert.equal(new Set(A.HANDS.flat()).size, 52);
  A.HANDS.forEach((h) => assert.equal(h.length, 13));
  assert.ok(A.HANDS[0].includes(R.HEART_ACE));
  for (const [s, cs] of A.EXPOSE) for (const c of cs) assert.ok(A.HANDS[s].includes(c));
});

test('advanced tutorial: every line I can play follows the script (exhaustive over the scripted tricks)', () => {
  let lines = 0;
  const has = (t, c) => t.plays.some((p) => p.card === c);
  function walk(r) {
    if (r.trickNo >= A.SCRIPTED) {
      lines++;
      const H = r.history;
      assert.ok(!has(H[0], R.PIG) && H[0].winner === 3, '墩1：下家出不了明猪，上家吃');
      assert.ok(H[1].winner === 2 && !has(H[1], R.HEART_ACE), '墩2：我出不了明 ♥A，对家收红桃');
      assert.ok(!has(H[2], R.DOUBLER) && H[2].winner === 0, '墩3：上家出不了明变压器，我吃');
      assert.ok(has(H[3], R.SHEEP) && H[3].winner === 0, '墩4：对家只剩羊、被迫出，我吃羊');
      assert.ok(has(H[4], R.DOUBLER) && H[4].winner === 0, '墩5：我吃变压器');
      assert.ok(has(H[5], R.PIG) && H[5].winner === 3, '墩6：上家吃明猪');
      assert.equal(R.scoreCaptured(r.captured[0], R.scoreCtx(r)).total, 800);
      return;
    }
    const s = r.turn;
    let moves;
    if (s === 0) {
      const g = A.guide(r);
      moves = g >= 0 ? [g] : R.legalFor(r, 0);
    } else moves = [A.director(r, s)];
    for (const c of moves) {
      assert.ok(R.legalFor(r, s).includes(c), '座位 ' + s + ' 出了不合法的 ' + R.cardLabel(c));
      const d = R.cloneRound(r);
      R.playCard(d, s, c);
      walk(d);
    }
  }
  const r = A.createRound();
  R.expose(r, 0, R.HEART_ACE);
  for (const [s, cs] of A.EXPOSE) for (const c of cs) R.expose(r, s, c);
  walk(r);
  assert.equal(lines, 8);
});

test('advanced tutorial: the coach has something to say at every beat', () => {
  const coach = A.createCoach();
  assert.ok(coach.intro.length && coach.pick && coach.afterExpose.length === 2);
  const r = A.createRound();
  R.expose(r, 0, R.HEART_ACE);
  for (const [s, cs] of A.EXPOSE) for (const c of cs) R.expose(r, s, c);
  const said = [];
  while (r.trickNo < A.SCRIPTED) {
    const s = r.turn;
    let c;
    if (s === 0) {
      const h = coach.hint(r);
      if (r.trickNo !== 2 || !r.trick.length) said.push(!!h || r.trickNo === 2);
      const g = A.guide(r);
      c = g >= 0 ? g : R.legalFor(r, 0)[0];
    } else c = A.director(r, s);
    const done = R.playCard(r, s, c);
    if (done) {
      const talk = coach.afterTrick(done, r);
      assert.ok(talk.before.length > 0, '墩 ' + r.trickNo + ' 牌还在桌上时要讲');
    }
  }
  assert.ok(said.every(Boolean));
});

/* ───── 压短的新手教程（?gztut=a|b 预览） ─────
 * 穷举新手每一步的所有合法牌：都要在 MAX 轮内收尾，四件事都讲到，总句数不超过 12 */
function walkShort(S, onLeaf) {
  let leaves = 0;
  function walk(r, line) {
    if (S.isDone(r)) { leaves++; onLeaf(r, line); return; }
    assert.ok(!R.isRoundOver(r) && r.trickNo < S.MAX, S.id + '：没在 ' + S.MAX + ' 轮内收尾');
    const s = r.turn;
    const moves = s === 0 ? R.legalFor(r, 0) : [S.director(r, s)];
    for (const c of moves) {
      assert.ok(R.legalFor(r, s).includes(c), S.id + '：座位 ' + s + ' 出了不合法的 ' + R.cardLabel(c));
      const d = R.cloneRound(r);
      R.playCard(d, s, c);
      walk(d, line.concat([c]));
    }
  }
  walk(S.createRound(), []);
  return leaves;
}
// 照着一条路线重放，收集讲解（和界面一样：轮到我出牌前 hint；一轮打满 afterTrick；收尾 outro）
function replayShort(S, line) {
  const r = S.createRound(), coach = S.createCoach(), said = coach.intro.map((m) => m.text);
  let k = 0;
  while (!S.isDone(r)) {
    const s = r.turn;
    let c;
    if (s === 0) { const h = coach.hint(r); if (h) said.push(h); }
    c = line[k++];
    const done = R.playCard(r, s, c);
    if (done) { const t = coach.afterTrick(done, r); for (const m of t.before.concat(t.after)) said.push(m.text); }
  }
  for (const m of coach.outro(r)) said.push(m.text);
  return { r, said };
}

for (const id of ['a', 'b']) {
  const S = T.short[id];
  test('short tutorial ' + id + ': full deck', () => {
    assert.equal(new Set(S.HANDS.flat()).size, 52);
    S.HANDS.forEach((h) => assert.equal(h.length, 13));
  });
  test('short tutorial ' + id + ': every beginner line finishes the script (exhaustive)', () => {
    let maxLines = 0, maxChars = 0, sheepMine = 0, sheepLost = 0;
    const leaves = walkShort(S, (r, line) => {
      const { said } = replayShort(S, line);
      const all = said.join('\n');
      maxLines = Math.max(maxLines, said.length);
      maxChars = Math.max(maxChars, ...said.map((x) => x.replace(/\{[^}]+\}/g, '牌').length));
      assert.ok(said.length <= 12, id + '：讲了 ' + said.length + ' 句：\n' + all);
      assert.ok(r.played[R.PIG], id + '：猪没出现');
      assert.ok(!r.captured[0].includes(R.PIG), id + '：猪落到我手里');
      assert.ok(r.history.some((t) => t.plays.some((p) => R.suitOf(p.card) !== R.suitOf(t.plays[0].card))), id + '：没人垫过牌');
      assert.ok(!r.played[R.DOUBLER], id + '：变压器出现了（留给实战讲）');
      for (const word of ['猪', '羊', '垫']) assert.ok(all.includes(word), id + '：没讲「' + word + '」：\n' + all);
      if (r.captured[0].includes(R.SHEEP)) sheepMine++; else sheepLost++;
      if (id === 'a') assert.ok(r.captured[0].includes(R.SHEEP) && r.captured[1].includes(R.PIG), 'a：羊归我、猪归下家');
      if (id === 'b') {
        assert.ok(r.played[R.SHEEP], 'b：羊没出现');
        const mine = r.history[1].plays.find((p) => p.seat === 0).card;
        assert.notEqual(R.suitOf(mine), R.CLUB, 'b：第 2 轮我必须是垫牌');
      }
    });
    assert.ok(leaves > 10, id + '：路线太少 ' + leaves);
    if (id === 'b') assert.ok(sheepMine && sheepLost, 'b：羊要能抢到、也要能错过');
    console.log('  short ' + id + ': ' + leaves + ' 条路线，最多 ' + maxLines + ' 句，最长一句 ' + maxChars + ' 字');
  });
}

/* ───── 进阶教程 · 新剧本（?gzlearn=b 预览）：四张能明的都在我手里 ───── */
const A2 = T.advanced2;

test('advanced tutorial v2: full deck, all four exposable cards are mine', () => {
  assert.equal(new Set(A2.HANDS.flat()).size, 52);
  A2.HANDS.forEach((h) => assert.equal(h.length, 13));
  for (const c of R.EXPOSABLE) assert.ok(A2.HANDS[0].includes(c));
  assert.deepEqual(A2.EXPOSE, []);
});

test('advanced tutorial v2: every line I can play follows the script', () => {
  let lines = 0;
  const has = (t, c) => t.plays.some((p) => p.card === c);
  const mine = (t) => t.plays.find((p) => p.seat === 0).card;
  function walk(r) {
    if (r.trickNo >= A2.SCRIPTED) {
      lines++;
      const H = r.history;
      assert.ok(!has(H[0], R.PIG) && H[0].winner === 1, '墩1：明猪出不了，下家吃');
      assert.ok(!has(H[1], R.HEART_ACE) && H[1].winner === 2, '墩2：明 ♥A 出不了，对家收红桃');
      assert.ok(!has(H[2], R.DOUBLER) && H[2].winner === 1, '墩3：明变压器出不了，下家吃');
      assert.ok(mine(H[3]) === R.SHEEP && H[3].winner === 0, '墩4：只剩羊一张方块，被迫出、自己吃');
      assert.ok(mine(H[4]) === R.DOUBLER && H[4].winner === 0, '墩5：领变压器、自己收回');
      assert.ok(mine(H[5]) === R.PIG && H[5].winner === 3, '墩6：领猪、上家吃');
      assert.equal(R.scoreCaptured(r.captured[0], R.scoreCtx(r)).total, 800);
      assert.equal(R.scoreCaptured(r.captured[3], R.scoreCtx(r)).total, -200);
      return;
    }
    const s = r.turn;
    let moves;
    if (s === 0) { const g = A2.guide(r); moves = g >= 0 ? [g] : R.legalFor(r, 0); }
    else moves = [A2.director(r, s)];
    for (const c of moves) {
      assert.ok(R.legalFor(r, s).includes(c), '座位 ' + s + ' 出了不合法的 ' + R.cardLabel(c));
      const d = R.cloneRound(r);
      R.playCard(d, s, c);
      walk(d);
    }
  }
  const r = A2.createRound();
  for (const c of A2.MINE) R.expose(r, 0, c);
  walk(r);
  assert.equal(lines, 12);
});

test('advanced tutorial v2: coach talks at every beat and never writes 猪 / 羊 / 变压器 as words', () => {
  const coach = A2.createCoach();
  const r = A2.createRound();
  for (const c of A2.MINE) R.expose(r, 0, c);
  const all = [...coach.intro, ...coach.afterExpose].map((m) => m.text).concat([coach.pick, A2.TIP]);
  while (r.trickNo < A2.SCRIPTED) {
    const s = r.turn;
    let c;
    if (s === 0) {
      const h = coach.hint(r);
      assert.ok(h, '墩 ' + (r.trickNo + 1) + ' 轮到我时要有提示');
      all.push(h);
      const g = A2.guide(r);
      c = g >= 0 ? g : R.legalFor(r, 0)[0];
    } else c = A2.director(r, s);
    const done = R.playCard(r, s, c);
    if (done) {
      const talk = coach.afterTrick(done, r);
      assert.ok(talk.before.length > 0, '墩 ' + r.trickNo + ' 牌还在桌上时要讲');
      for (const m of [...talk.before, ...talk.after]) all.push(m.text);
    }
  }
  const text = all.join('\n');
  for (const w of ['猪', '羊', '变压器']) assert.ok(!text.includes(w), '讲解里还写着「' + w + '」');
  assert.ok(text.includes('两倍'));
});

/* ───── ?gzteach=b（2026-12-22）：一步一句 ───── */
const len = (x) => x.replace(/\{[^}]+\}/g, '牌').replace(/[0-9A-Z]+/g, '1').replace(/\s/g, '').length;   // 一个数字 / 字母算一个字，换行和空格不算
// 点名的牌一律画成牌面（{♥J}），不直接写字母数字（2026-12-22 用户）
const spelled = (x) => /[JQKA♠♥♦♣]|(^|[^0-9+−×÷])([2-9]|10) ?(最|叫)/.test(x.replace(/\{[^}]+\}/g, ''));
const OUT = (s) => (s === 0 ? '你' : ['', '下家', '对家', '上家'][s]);
const C = T.short.c;

test('teach basic: full deck, deals before it starts', () => {
  assert.equal(new Set(C.HANDS.flat()).size, 52);
  C.HANDS.forEach((h) => assert.equal(h.length, 13));
  assert.ok(C.deal);
});

test('teach basic: every line I can play follows the script, one short sentence a step (exhaustive)', () => {
  let lines = 0, most = 0, longest = 0;
  const has = (t, c) => t.plays.some((p) => p.card === c);
  // 照真的流程走一遍：mid（停下讲）→ hint → 出牌 → before / after。前几轮我照 line 出，剧本讲完以后四家都交给机器人，打满 13 轮
  function replay(line) {
    const coach = C.createCoach(), r = C.createRound(), said = [...coach.intro, ...coach.dealt], free = [];
    let k = 0;
    while (!C.isDone(r)) {
      const script = r.trickNo < C.MAX, out = script ? said : free;
      const mid = coach.mid(r);
      if (mid.length) {
        assert.deepEqual(coach.mid(r), [], '同一段不讲第二遍');
        // 桌上有牌时讲解要让开
        for (const m of mid) assert.equal(!!m.at, r.trick.length > 0, m.text);
        out.push(...mid);
      }
      let c;
      if (r.turn === 0) {
        const h = coach.hint(r);
        assert.ok(h, '第 ' + (r.trickNo + 1) + ' 轮轮到我要有提示');
        out.push({ text: h, hint: true });
        // 跟牌的提示每一轮都是同一句规则，反复强化（2026-12-22 用户）
        if (r.trick.length && r.trickNo) assert.match(h, /^这一轮是「..」轮，(所以你要出..。|你没有..，可以垫任意一张。)$/);
        if (!r.trick.length && r.trickNo) assert.equal(h, '上一轮是你最大，所以这一轮接着由你先出。');
        assert.equal(typeof h, 'string', '只说规则，不指着某一张牌叫他出（2026-12-22 用户）');
        c = script ? line[k++] : AI.countingPolicy(r, 0);
      } else {
        c = C.director(r, r.turn);
        assert.equal(c < 0, !script, '剧本里的牌都写好了，讲完才交给机器人');
        if (c < 0) c = AI.countingPolicy(r, r.turn);
      }
      const done = R.playCard(r, r.turn, c);
      if (done) {
        const t = coach.afterTrick(done, r);
        for (const m of t.after) if (m.parts) { m.cap = r.captured[m.focus].filter(R.isScoring); m.net = R.roundScores(r)[m.focus]; }   // 这一刻头像旁边摆的牌和总分
        out.push(...t.before, ...t.after);
      }
    }
    assert.equal(r.history.length, 13, '整局打完');
    assert.deepEqual(coach.outro(r), []);
    return { said, free };
  }
  (function walk(r, line) {
    if (r.trickNo >= C.MAX) {
      lines++;
      const H = r.history;
      assert.ok(H[0].plays[0].seat === 0 && H[0].plays[0].card === R.SPADE_TWO && H[0].winner === 3, '第 1 轮：我出 ♠2、上家吃');
      assert.ok(H[1].winner === 2, '第 2 轮：对家吃');
      for (const i of [0, 1]) assert.ok(!H[i].plays.some((p) => R.isScoring(p.card)), '前两轮吃到的牌都没有分');
      assert.ok(H[2].winner === 1 && has(H[2], R.PIG), '第 3 轮：下家自己吃下猪');
      assert.ok(H[3].winner === 1 && has(H[3], R.DOUBLER) && H[3].plays.filter((p) => R.isScoring(p.card)).length === 1, '第 4 轮：下家吃到变压器');
      assert.ok(H[4].plays.every((p) => R.isHeart(p.card)) && has(H[4], R.HEART_ACE) && H[4].winner === 2, '第 5 轮：四张都是红桃，对家的 ♥A 吃');
      const mine = H[5].plays.find((p) => p.seat === 0).card;
      assert.ok(R.suitOf(H[5].plays[0].card) === R.CLUB && H[5].plays.every((p) => p.seat === 0 || R.suitOf(p.card) === R.CLUB) && R.suitOf(mine) !== R.CLUB && H[5].winner === 3, '第 6 轮：只有我垫牌、上家吃');
      assert.ok(H[6].winner === 0 && has(H[6], R.SHEEP) && H[6].plays.filter((p) => R.isScoring(p.card)).length === 1, '第 7 轮：羊归我，这一轮没有别的分牌');
      const sc = R.roundScores(r);
      assert.equal(sc[0], 100); assert.equal(sc[1], -200);
      const { said: msgs, free } = replay(line), said = msgs.map((m) => m.text);
      // 分数和牌的外号要等真的吃到了才说，不预告（2026-12-22 用户）
      const at = (w) => said.findIndex((x) => x.includes(w));
      assert.ok(at('上家吃牌') < at('} 最小'), '先说谁吃牌，再讲大小');
      assert.ok(at('牌面是几，就扣几分') >= 0 && at('牌面是几') < at('集齐'), '先讲红桃怎么扣，再讲全红');
      assert.ok(at('全红') < at('垫牌'), '红桃单独一轮讲完，再讲垫牌（2026-12-22 用户）');
      assert.ok(at('同样是按牌面扣分') < at('它最大，但是只扣 1 分') && at('它最大') < at('集齐'), 'J Q K 照牌面扣；A 是特例，单独说（2026-12-22 用户）');
      // 红桃那五步是同一排牌、只换字：每句正好两行，位置才不会动
      const row = msgs.filter((m) => m.heartChart || m.allHearts);
      assert.equal(row.length, 5);
      for (const m of row) assert.equal(m.text.split('\n').length, 2, m.text);
      for (const w of ['猪', '羊', '变压器', '分']) assert.ok(said.slice(1).findIndex((x) => x.replace(/「拱猪」/g, '').includes(w)) + 1 > at('下家吃牌'), '「' + w + '」说早了');
      most = Math.max(most, said.length); longest = Math.max(longest, ...msgs.filter((m) => !m.parts && !m.text.includes('「垫牌」')).map((m) => len(m.text)), ...free.filter((m) => !m.parts).map((m) => len(m.text)));   // 摆算式的那步要写明每张是几，可以长一点
      const talk = msgs.filter((m) => !m.hint).map((m) => m.text);
      assert.equal(new Set(talk).size, talk.length, '停下来讲的话没有重复的');
      assert.ok(!/花色/.test(said[at('} 最小')]), '讲大小时不提花色（2026-12-22 用户：后面会专门讲）');
      for (const x of [...said, ...free.map((m) => m.text)]) assert.ok(!spelled(x), '点名的牌要画成牌面：' + x);
      for (const x of [...said, ...free.map((m) => m.text)]) assert.ok(!/这一轮是(?!「..」轮)/.test(x), '花色轮要写成「X」轮：' + x);
      // 讲过的 7 轮和自己打的 6 轮，每一轮都先点明花色、再说谁最大谁吃牌
      assert.equal(said.filter((x) => /^这一轮是「..」轮，\n.+的 \{.+\} 最大，.+吃牌。$/.test(x)).length, C.MAX, '每一轮都要先说这一轮是什么花色');
      assert.equal(free.filter((m) => /^这一轮是「..」轮，\n.+最大，.+吃牌。$/.test(m.text)).length, 6);
      // 吃到红桃的那步摆出算式：结果就是这家到现在的总分，之前吃到的猪、羊、红桃都算在里面（2026-12-22 用户）
      const num = (x) => (x[0] === '−' ? -1 : 1) * Number(x.replace(/[−+]/, ''));
      for (const m of [...msgs, ...free].filter((x) => /吃到了红桃/.test(x.text) && x.parts)) {
        const cs = m.parts.flatMap((p) => p.cards || [p.card]), dbl = cs.includes(R.DOUBLER);
        const total = m.parts.filter((p) => p.card !== R.DOUBLER).reduce((n, p) => n + num(p.label), 0);
        assert.equal(total, cs.reduce((n, c) => n + (R.isHeart(c) ? R.heartValue(c, C.RULES) : c === R.PIG ? -100 : c === R.SHEEP ? 100 : 0), 0));
        assert.deepEqual([...cs].sort((x, y) => x - y), [...m.cap].sort((x, y) => x - y), '算式里要有这家吃到的每一张分牌');
        assert.equal(total * (dbl ? 2 : 1), m.net, '算式的结果要和头像旁边的总分一样');
        assert.equal(m.sum && num(m.sum), m.parts.length > 1 ? m.net : null);
        if (m.focus === 1) assert.ok(dbl && cs.includes(R.PIG), '下家有猪和变压器，算式里都要有');
      }
      // 「垫牌」那句是用户给的原话，三行，可以长一点；翻倍那步要摆出算式
      assert.ok(said.some((x) => /不受「草花」轮的花色限制，\n可以出手上的任意一张牌。\n这叫「垫牌」。$/.test(x)));
      assert.ok(msgs.some((m) => m.parts && m.parts.length === 2 && m.parts[0].card === R.PIG && m.parts[1].card === R.DOUBLER && m.sum === '−200'));
      assert.ok(said.some((x) => x.endsWith('{♠Q} 的 −100 变成了 −200。')), '说 −100 时要画上猪：这是猪的分（2026-12-22 用户）');
      for (const w of ['「猪」', '「羊」']) assert.match(said.find((x) => x.includes('它叫' + w)), /，它叫「.」。$/, '猪、羊只说名字，分数看底下那张牌，不说「要扣分」「能加分」（2026-12-22 用户）');
      const all = said.join('\n');
      for (const w of ['52 张', '13 张', '「羊」', '「猪」', '「变压器」', '「垫牌」', '「全红」', '「拱猪」']) assert.ok(all.includes(w), '没讲 ' + w);
      return;
    }
    const s = r.turn;   // 我这边不指定、不拦：每张合法的牌都走一遍
    for (const c of s !== 0 ? [C.director(r, s)] : R.legalFor(r, 0)) {
      assert.ok(R.legalFor(r, s).includes(c), OUT(s) + '出了不合法的牌');
      const d = R.cloneRound(r);
      R.playCard(d, s, c);
      walk(d, s === 0 ? line.concat(c) : line);
    }
  })(C.createRound(), []);
  assert.ok(lines > 20, '路线太少 ' + lines);
  assert.ok(longest <= 26, '最长一句 ' + longest + ' 字');
  console.log('  teach basic: ' + lines + ' 条路线，' + most + ' 步，最长一句 ' + longest + ' 字');
});

const A4 = T.advanced4;
test('teach advanced: one short sentence a step, cards drawn instead of 猪 / 羊 / 变压器', () => {
  const coach = A4.createCoach(), r = A4.createRound();
  for (const c of A4.MINE) R.expose(r, 0, c);
  const said = [...coach.intro, { text: coach.pick }, ...coach.afterExpose].map((m) => m.text);
  while (r.trickNo < A4.SCRIPTED) {
    const s = r.turn;
    let c;
    if (s === 0) {
      const h = coach.hint(r), g = A4.guide(r);
      assert.ok(h, '第 ' + (r.trickNo + 1) + ' 轮轮到我要有提示');
      said.push(h);
      c = g >= 0 ? g : R.legalFor(r, 0)[0];
    } else c = A4.director(r, s);
    const done = R.playCard(r, s, c);
    if (done) for (const m of coach.afterTrick(done, r).after) said.push(m.text);
  }
  A4.QUIZ.forEach((q, i) => {
    said.push(coach.quizAsk(i));
    for (const did of [true, false]) {
      const out = coach.quizSay(i, did);
      assert.equal(out[0].ok, did === q.yes);
      assert.equal(out[0].text.startsWith('对！'), did === q.yes);
      said.push(...out.map((m) => m.text));
    }
  });
  for (const x of said) assert.ok(!spelled(x), '点名的牌要画成牌面：' + x);
  const text = said.join('\n');
  for (const w of ['猪', '羊', '变压器']) assert.ok(!text.includes(w), '讲解里还写着「' + w + '」');
  const longest = Math.max(...said.map(len));
  assert.ok(longest <= 26, '最长一句 ' + longest + ' 字');
  console.log('  teach advanced: 最长一句 ' + longest + ' 字');
});

test('teach advanced: the three quiz hands are real deals with exactly one card to decide on', () => {
  A4.QUIZ.forEach((q, i) => {
    const r = A4.quizRound(i);
    assert.equal(new Set(r.hands.flat()).size, 52);
    r.hands.forEach((h) => assert.equal(h.length, 13));
    assert.deepEqual(R.EXPOSABLE.filter((c) => r.hands[0].includes(c)), [q.card]);
    assert.ok(r.hands[r.leader].includes(R.SPADE_TWO));
    for (const c of q.show) assert.ok(q.hand.includes(c), '举证的牌要在手里');
    R.expose(r, 0, q.card);
    assert.equal(r.exposed.length, 1);
  });
});
