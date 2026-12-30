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
