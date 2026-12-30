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
  const mid = (more) => playing(Object.assign({ turn: 2, trick: [{ seat: 1, card: 9 }], captured: [[3, 7], [], [], []] }, more)), rm = S.mirror(R, o, mid());
  assert.ok(S.same(R, o, rm, mid({ captured: [[7, 3], [], [], []] })), '吃进的牌先后不算');
  assert.ok(!S.same(R, o, rm, mid({ trick: [{ seat: 1, card: 13 }] })), '桌上那张不是这张（服务器断电重启退回去过）');
  assert.ok(!S.same(R, o, rm, mid({ captured: [[3, 11], [], [], []] })), '吃进的不一样');
  assert.ok(!S.same(R, o, rm, mid({ exposed: [] })), '谁明了什么不一样');
  assert.ok(!S.same(R, o, rm, mid({ counts: [12, 13, 13, 13] })), '别家张数不一样');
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

/* ── 我点的那一下没成 ── */
const no = (action, error, more) => { more = more || {}; const e = Object.assign(new Error(error || 'x'), { error, again: !!more.again }); const r = S.refused(more.room || room(), action, more.body || {}, e, { net: !error, naming: !!more.naming }); return r.is + (r.say ? ':' + r.say : ''); };
test('没成的都归到这几种', () => {
  const rows = [
    // 哪个动作, 服务器的理由（空 = 没送到）, 别的情况, 该怎么办
    ['play', '', {}, 'undo:net', '没送到：盖「正在重新连接」，牌放回手里'],
    ['play', '', { again: true }, 'undo:net', '重发了还没送到'],
    ['play', 'not_your_turn', {}, 'undo', '头一次就说没轮到我：桌上是旧的，照新的重画，不怪玩家'],
    ['play', 'not_your_turn', { again: true }, 'late', '重发的那次才说：第一次多半送到了，别把正放着的动画掐掉'],
    ['play', 'paused', { again: true }, 'undo', '房主暂停了：牌一定没收，放回手里'],
    ['expose', 'already_decided', {}, 'undo'],
    ['expose', 'stale', { again: true }, 'late'],
    ['ready', 'not_round_end', {}, 'late', '下一局已经开了'],
    ['auto', 'not_playing', {}, 'late', '这一局刚打完'],
    ['auto', 'paused', {}, 'undo'],
    ['propose', 'vote_pending', { again: true }, 'done', '第一次送到了，回音丢了'],
    ['propose', 'vote_pending', {}, 'undo', '别人先提了'],
    ['propose', 'vote_pending', { room: room({ st: state({}, { vote: { by: 1 } }) }) }, 'done', '正表决的就是我提的'],
    ['start', 'room_in_progress', { again: true }, 'done'],
    ['start', 'room_in_progress', {}, 'undo:why'],
    ['start', 'need_two_humans', {}, 'undo:why'],
    ['sit', 'room_full', {}, 'undo:full'],
    ['profile', 'nick_taken_in_room', { naming: true, body: { nick: '乙' } }, 'field'],
    ['profile', 'nick_taken_in_room', { body: { nick: '乙' } }, 'undo:why'],
    ['profile', 'bad_avatar', { body: { vt: 1 } }, 'undo', '自动报会员档位没成：不说'],
    ['profile', '', { body: { vt: 1 } }, 'undo', '没送到也不说'],
    ['play', 'not_in_room', {}, 'ask', '座位让出去了，屏幕还是旧的'],
    ['play', 'not_in_room', { room: room({ st: state({ spectator: true }) }) }, 'undo:why'],
    ['play', 'moved', {}, 'moved'],
    ['play', 'room_not_found', { again: true }, 'gone'],
    ['ready', 'bad_token', {}, 'gone'],
  ];
  for (const [a, err, more, want, why] of rows) assert.strictEqual(no(a, err, more), want, a + ' ' + (err || '没送到') + '：' + (why || ''));
});
test('重发之前再看一眼：牌局走到下一步了就不送', () => {
  const o = room({ st: state({}, { round: table() }) }), at = S.stageOf(o), passed = (st, a, b) => S.passed(room({ st }), a, b || {}, at);
  assert.strictEqual(at, '1:2:playing');
  assert.strictEqual(passed(state({}, { round: table() }), 'play', { card: 5 }), false);
  assert.strictEqual(passed(state({}, { round: table({ hand: [9] }) }), 'play', { card: 5 }), true, '这张已经出掉了');
  assert.strictEqual(passed(state({}, { phase: 'round_end' }), 'ready'), true);
  assert.strictEqual(passed(state({}, { roundNo: 3, round: table() }), 'play', { card: 5 }), true);
  assert.strictEqual(passed(state({}, { roundNo: 3 }), 'profile'), false, '改名字哪一步都行');
  assert.strictEqual(S.stageOf({ st: state({ phase: 'lobby' }) }), 'lobby');
});

/* ── 两局之间：我准备了没有、在不在看复盘 ── */
const between = (ready, rev, more) => state(Object.assign({ version: 9 }, more), { phase: 'round_end', ready: [false, !!ready, true, true], rev: [false, !!rev, false, false] });
const done = { round: null };
test('准备了没有：服务器说了算，刚点的那一下还没回音先照我点的', () => {
  const o = room({ st: between(false) });
  assert.deepStrictEqual(S.seat(o, done), { ready: false, rev: false });
  o.st = between(true); assert.strictEqual(S.seat(o, done).ready, true, '别处替我准备了（托管 / 另一台设备）：照服务器的');
  o.st = between(false); S.wish(o, 'ready', true);
  assert.strictEqual(S.seat(o, done).ready, true, '刚点：不等回音');
  const w = S.nextWish(o); assert.deepStrictEqual([w.k, w.it.on, w.it.v], ['ready', true, 9]);
  S.wished(o, w); assert.strictEqual(S.nextWish(o), null);
  assert.strictEqual(S.seat(o, done).ready, false, '送完了房间里还是没准备（房主刚改了规则、被拒）：露出服务器的说法');
});
test('连着点好几下：只送最后的样子', () => {
  const o = room({ st: between(false) });
  S.wish(o, 'ready', true); const first = S.nextWish(o);   // 正在路上
  S.wish(o, 'ready', false); S.wish(o, 'ready', true); S.wish(o, 'ready', false);
  S.wished(o, first);
  assert.strictEqual(S.nextWish(o).it.on, false, '回来以后再送最后那一下');
  assert.strictEqual(S.seat(o, done).ready, false);
});
test('打开复盘就算没准备；看完再点准备，复盘先送', () => {
  const o = room({ st: between(true) });
  S.wish(o, 'rev', true);
  assert.deepStrictEqual(S.seat(o, done), { ready: false, rev: true });
  S.wish(o, 'rev', false); S.wish(o, 'ready', true);
  const w = S.nextWish(o); assert.strictEqual(w.k, 'rev'); S.wished(o, w);
  assert.strictEqual(S.nextWish(o).k, 'ready');
  assert.deepStrictEqual(S.seat(o, done), { ready: true, rev: false });
});
test('点准备时服务器说「走过去了」，它却重启、退回两局之间：照新的房间，不能我看自己准备了、整桌在等我', () => {
  const o = room({ st: between(false) });
  S.wish(o, 'ready', true); S.wished(o, S.nextWish(o), true);
  o.st = between(false, false, { version: 40 });
  assert.strictEqual(S.seat(o, done).ready, false);
  S.wish(o, 'ready', true); assert.strictEqual(S.nextWish(o).it.on, true, '再点一下照样送得出去');
});
test('牌局走到下一步：上一步点的都作废', () => {
  const o = room({ st: between(false) });
  S.wish(o, 'ready', true); const w = S.nextWish(o);
  S.wished(o, w, true);
  assert.strictEqual(S.seat(o, done).ready, true, '说「这一步已经走过去了」：先别变回没准备，等新的房间来');
  assert.strictEqual(S.nextWish(o), null, '也不再送');
  o.st = state({}, { roundNo: 3, phase: 'expose', ready: null });
  assert.strictEqual(S.seat(o, done).ready, true, '下一局开了、桌上还停在结算页');
  assert.strictEqual(S.seat(o, { round: {} }).ready, false, '牌已经发了');
  o.st = state({}, { roundNo: 3, phase: 'round_end', ready: [false, false, true, true] });
  assert.strictEqual(S.seat(o, done).ready, false, '下一局打完：上一局点的不算到这一局头上');
  assert.deepStrictEqual(S.seat(room({ st: between(true), watching: true }), done), { ready: false, rev: false }, '观战的没有准备这回事');
});
