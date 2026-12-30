/* 联机的判断层（gongzhu-sync.js）：每一种情形给一份房间，看它说「该怎么办」。
 * 一行一种情形；以后碰到没想到的，先在这里添一行，再去改那张表。 */
const test = require('node:test');
const assert = require('node:assert');
const S = require('../assets/js/games/gongzhu-sync.js');

const player = (seat, more) => Object.assign({ id: 'p' + seat, nick: '甲乙丙丁'[seat], seat, left: false }, more);
const game = (more) => Object.assign({ matchNo: 1, roundNo: 2, phase: 'playing', seq: 10, log: [], team: 0, paused: false, animUntil: 0 }, more);
const state = (more, g) => Object.assign({ code: '1234', version: 5, me: 'p1', mySeat: 1, spectator: false, phase: 'game', players: [0, 1, 2, 3].map((s) => player(s)), game: game(g) }, more);
const room = (more) => Object.assign({ code: '1234', st: state(), mySeat: 1, watching: false, viewPending: -1, applied: 10, queue: [], pending: -1, inGame: true }, more);
const scr = (more) => Object.assign({ match: { online: true, matchNo: 1 }, moved: false, counting: false, team: true, now: 0, back: false }, more);
const ev = (n, t = 'play') => ({ n, t });

test('收到一份房间：收不收', () => {
  const old = room({ st: state({ version: 9 }) });
  assert.deepStrictEqual(S.arrive(null, state()), { drop: true }, '已经离开了');
  assert.deepStrictEqual(S.arrive(room(), state({ code: '9999' })), { drop: true }, '别的房间的');
  assert.deepStrictEqual(S.arrive(old, state({ version: 8 })), { drop: true }, '迟到的');
  assert.ok(!S.arrive(old, state({ version: 9 })).drop, '同一版再来一份：照收');
  assert.ok(!S.arrive(old, state({ version: 8 }), true).drop, '拿手上那份重画：不比新旧');
  const view = room({ watching: true, mySeat: 0, viewPending: 2 }), spec = (v, n) => state({ spectator: true, mySeat: -1, viewSeat: v, me: 'x', version: n });
  assert.deepStrictEqual(S.arrive(view, spec(0, 7)), { drop: true, hold: 7 }, '正在换视角，这份还是换之前的：不要，但记下版本');
  assert.ok(!S.arrive(view, spec(2, 8)).drop, '换过来的那份');
});
test('收到一份房间：我还在不在座上、从哪家看过去', () => {
  const gone = [player(0), player(1, { left: true }), player(2), player(3)];
  assert.strictEqual(S.arrive(room(), state({ players: gone })).out, '你已经不在这个房间里了');
  assert.strictEqual(S.arrive(room(), state({ players: gone, kicked: true })).out, '房主请你离开了房间');
  assert.strictEqual(S.arrive(room(), state({ me: '谁也不是' })).out, '你已经不在这个房间里了');
  const same = S.arrive(room(), state());
  assert.deepStrictEqual([same.spec, same.view, same.moved, same.me.id], [false, 1, false, 'p1']);
  assert.strictEqual(S.arrive(room({ mySeat: 3 }), state()).moved, true, '换了座位');
  const sit = S.arrive(room({ watching: true }), state());
  assert.strictEqual(sit.moved, true, '观战变坐下：就算看的是同一家也要重画（手牌露出来了）');
  const spec = S.arrive(room({ watching: true, mySeat: 2 }), state({ spectator: true, mySeat: -1, viewSeat: 2, me: 'x' }));
  assert.deepStrictEqual([spec.spec, spec.view, spec.moved, spec.me], [true, 2, false, undefined]);
});
test('收下以后往哪走', () => {
  const go = (o, st, s) => { const r = S.route(o, st, s); return r.go + (r.due ? ':' + r.due : ''); };
  assert.strictEqual(go(room(), state({ phase: 'lobby' }), scr()), 'lobby');
  assert.strictEqual(go(room({ inGame: false }), state(), scr({ counting: true })), 'count', '房主的 3、2、1 没数完');
  assert.strictEqual(go(room({ inGame: false }), state(), scr({ match: null })), 'enter', '头一次进');
  assert.strictEqual(go(room(), state(), scr({ match: { online: true, lobby: true } })), 'enter', '从等人页进来');
  assert.strictEqual(go(room(), state(), scr({ moved: true })), 'enter');
  assert.strictEqual(go(room(), state({}, { matchNo: 2 }), scr()), 'enter', '新的一盘');
  assert.deepStrictEqual(S.route(room(), state({}, { team: 1 }), scr()), { go: 'enter', remode: true }, '两局之间换了玩法');
  assert.strictEqual(go(room(), state({}, { team: 1 }), scr({ team: false })), 'play', '老网页不认得组队：不会每来一份就重画一遍');
  assert.strictEqual(go(room(), state({}, { seq: 7 }), scr()), 'redraw:back', '服务器倒退过');
  assert.strictEqual(go(room(), state({}, { seq: 13, log: [ev(12), ev(13)] }), scr()), 'redraw:gap', '中间漏了一条');
  const q = room({ applied: 10, queue: [ev(11), ev(12)] });
  assert.deepStrictEqual(S.route(q, state({}, { seq: 14, log: [9, 10, 11, 12, 13, 14].map((n) => ev(n)) }), scr()), { go: 'play', fresh: [ev(13), ev(14)] }, '只要没排过队的');
  assert.deepStrictEqual(S.route(room(), state(), scr()), { go: 'play', fresh: [] }, '没有新的事');
});
test('落后太多就不一张张补', () => {
  const q = Array.from({ length: 7 }, (_, i) => ev(i)), gv = game({ animUntil: 100000 });
  assert.strictEqual(S.farBehind(room(), gv, q, 100000 - 3500 + 4001, false), true, '7 张 3.5 秒，比服务器估的晚 4 秒以上');
  assert.strictEqual(S.farBehind(room(), gv, q, 100000 - 3500 + 3999, false), false);
  assert.strictEqual(S.farBehind(room(), gv, q.slice(1), 999999, true), false, '不到一墩多：慢慢放');
  assert.strictEqual(S.farBehind(room(), gv, q, 0, true), true, '刚从后台回来：攒了一墩多就跳');
  assert.strictEqual(S.farBehind(room({ pending: 3 }), gv, q, 999999, true), false, '我刚出的那张还没确认');
  assert.strictEqual(S.farBehind(room(), game({ animUntil: 100000, paused: true, pausedAt: 90000 }), q, 999999, false), false, '暂停着：按暂停那一刻算');
});

/* ── 播完以后：桌上的和房间对得上吗、该谁动、钟剩多久 ── */
const R = require('../assets/js/games/gongzhu-rules.js');
const H = S.HIDDEN;
// 服务器第 1 座是我，第 3 座明了 ♣10（编号以规则为准），正打第一墩
function table(more) {
  const cards = Array.from({ length: 52 }, (_, i) => i), hand = cards.filter((c) => c % 4 === 1);
  const r = R.createRound([0, 1, 2, 3].map((s) => cards.filter((c) => c % 4 === s)), 1, null, undefined);
  return Object.assign({ hand, counts: [13, 13, 13, 13], exposed: [[7, 3]], leader: 1, mustLead: r.mustLead, turn: 1, trickNo: 0, trick: [], led: r.led, firstOfSuit: r.firstOfSuit,
    captured: [[], [], [], []], history: [], voids: r.voids, pigTaker: -1, played: r.played }, more);
}
const playing = (more, g) => game(Object.assign({ phase: 'playing', turnSec: 20, deadline: 100000, legal: [1, 5], round: table(more) }, g));
const rest = (o, gv, m, now) => S.rest(R, o, gv, { match: m, now: now || 90000 });

test('照房间摆出来的牌桌：座位换成第几家，别家只有张数', () => {
  const o = room(), r = S.mirror(R, o, playing({ turn: 2, trick: [{ seat: 1, card: 9 }], pigTaker: 0 }));
  assert.strictEqual(r.turn, 1); assert.strictEqual(r.pigTaker, 3); assert.deepStrictEqual(r.trick, [{ seat: 0, card: 9 }]);
  assert.deepStrictEqual(r.exposed, [[7, 2]]);
  assert.deepStrictEqual(r.hands[2], [7].concat(new Array(12).fill(H)), '明了的那张是真牌，别的都是占位');
  assert.deepStrictEqual(r.hands[1], new Array(13).fill(H));
  S.ensureCard(o, r, 1, 30); S.ensureCard(o, r, 1, 30);
  assert.strictEqual(r.hands[1].filter((c) => c === 30).length, 1); assert.strictEqual(r.hands[1].length, 13);
  S.ensureCard(o, r, 0, 30); assert.ok(!r.hands[0].includes(30), '我自己的手牌是真的，不用换');
});
test('桌上的和房间对得上吗', () => {
  const o = room(), gv = playing(), r = S.mirror(R, o, gv);
  assert.ok(S.same(R, o, r, gv));
  assert.ok(S.same(R, o, Object.assign({}, r, { hands: [r.hands[0].slice().reverse(), ...r.hands.slice(1)] }), gv), '手牌先后不算');
  assert.ok(!S.same(R, o, r, playing({ turn: 2 })), '轮到谁不一样');
  assert.ok(!S.same(R, o, r, playing({ trickNo: 1 })));
  assert.ok(!S.same(R, o, r, playing({ hand: gv.round.hand.slice(1) })));
  assert.ok(S.same(R, o, r, game({ round: null })), '房间里没有这一局的牌：不比');
  const w = room({ watching: true, mySeat: 1 }), hid = playing({ hand: [] }), rw = S.mirror(R, w, hid);
  assert.ok(S.same(R, w, rw, hid), '观战、没公开：对张数');
  assert.ok(!S.same(R, w, r, hid), '公开过又关掉：手里还是真牌，要重画');
});
test('播完了：现在是哪一种', () => {
  const o = room(), gv = playing(), m = { round: S.mirror(R, o, gv) };
  assert.deepStrictEqual(rest(o, gv, m), { is: 'play', mine: true, hold: false, clock: { seat: 0, left: 7000, full: 20000 } });
  assert.strictEqual(rest(o, playing({}, { legal: [] }), m).mine, false);
  const held = rest(o, playing({}, { paused: true, pausedAt: 85000 }), m);
  assert.deepStrictEqual([held.mine, held.hold, held.clock.left], [false, true, 12000], '房主暂停：谁都不能出，钟停在那一刻');
  assert.deepStrictEqual(rest(room({ pending: 5 }), gv, m), { is: 'wait' }, '我刚出的那张还没回音');
  assert.deepStrictEqual(rest(o, playing({ turn: 0 }), m), { is: 'redraw' });
  assert.strictEqual(rest(o, playing({}, { phase: 'round_end' }), m).is, 'idle');
  assert.deepStrictEqual(rest(o, game({ phase: 'round_end' }), { round: null }), { is: 'between', halted: false });
  assert.deepStrictEqual(rest(o, game({ phase: 'match_end' }), { round: null, over: true }), { is: 'between', halted: false }, '自己打完的');
  assert.deepStrictEqual(rest(o, game({ phase: 'match_end' }), { round: null, over: false }), { is: 'between', halted: true }, '房主叫停的');
});
test('明牌：问不问我、钟给多久', () => {
  const o = room(), ex = (expose, g) => playing({}, Object.assign({ phase: 'expose', expose }, g)), m = { round: S.mirror(R, o, playing()) };
  assert.deepStrictEqual(rest(o, ex({ decided: false, held: [1] }), m), { is: 'expose', ask: true, hold: false, held: [1], clock: { seat: 0, left: 7000, full: 15000 } });
  const sent = rest(room({ exposeSent: S.roundKey(game()) }), ex({ decided: false }), m);
  assert.deepStrictEqual([sent.ask, sent.clock], [false, null], '我点过了，路上那几份还写着「没表态」：不再问');
  assert.strictEqual(rest(room({ exposeSent: '1:1' }), ex({ decided: false }), m).ask, true, '那是上一局点的');
  assert.strictEqual(rest(o, ex({ decided: true }), m).ask, false);
  assert.strictEqual(rest(o, ex(null), m).ask, false, '观战 / 托管：没有这一栏');
  assert.strictEqual(rest(o, ex({ decided: false }), m, 10).clock.left, 15000, '一律 15 秒');
});
test('钟剩多久', () => {
  assert.strictEqual(S.remainMs(playing({}, { deadline: 0 }), 5), 0, '不限时');
  assert.strictEqual(S.remainMs(playing({}, { grace: 8000 }), 90000), 2000, '宽限听服务器的');
  assert.strictEqual(S.remainMs(playing(), 99999), 0, '不会是负的');
  assert.strictEqual(S.remainMs(playing(), 1), 20000, '不会比一圈还长');
  assert.strictEqual(S.remainMs(playing({}, { turnSec: 10 }), 1), 15000);
});
