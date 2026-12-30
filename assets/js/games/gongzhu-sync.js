/* 拱猪联机 · 判断层（window.GZSync / Node require 共用；无 DOM、不发请求、不开定时器）
 *
 * 联机分三层，各管各的：
 *   gongzhu-net.js   请求怎么发、没送到怎么重发
 *   这一份            只回答「现在该怎么办」：给它一份房间、一个被拒的理由，回一个结论，自己什么都不动
 *   gongzhu.js       「联机」那一段：照结论动手（画桌子、放动画、弹窗、发请求）
 * 为什么分开（2026-12-30 用户：把逻辑层级构建好，边界情形放进框架里去定位）：以前「该怎么办」和「怎么画」写在一起，
 * 网慢、断线、重发、换视角、房主暂停凑到一块时，要把画面代码从头读一遍才知道会走哪条；现在每种情形都落在下面某张表的某一行，
 * 而且不用开网页就能拿真服务器跑几千局来核对（一条条的例子在 tests/gongzhu-sync.test.js）。
 *
 * 行话：o = 手上这间房（gongzhu.js 的 online）；st = 服务器给的一份房间；gv = st.game 正打着的这一盘；
 *       「第几家」一律从自己数起（0 = 下方的我，1 下家，2 对家，3 上家），服务器的座位号要减掉 o.mySeat。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GZSync = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ───── 一、收到一份房间 ───── */

  /* 先看收不收。again = 拿手上那份重画一遍，不比新旧。
   *   drop   不要：不是这间房的 / 比手上的旧（迟到的）/ 正在换视角、这份还是换之前的。
   *          最后一种带 hold = 它的版本：记下来，不然长轮询拿旧版本去问，服务器立刻又回同一份，一直空转
   *   out    我已经不在座上了：退回主页面，说这句话
   *   否则   收下：spec 我在观战，me 我是谁，view 从服务器哪一座看过去，moved 看的方向变了（观战 ↔ 坐下、换视角、换座） */
  function arrive(o, st, again) {
    if (!o || !st || st.code !== o.code) return { drop: true };
    if (o.st && st.version < o.st.version && !again) return { drop: true };
    const spec = !!st.spectator;
    if (spec && o.viewPending >= 0 && st.viewSeat !== o.viewPending) return { drop: true, hold: st.version };
    const me = st.players.find((p) => p.id === st.me);
    if (!spec && (!me || me.left || st.mySeat < 0)) return { out: st.kicked ? '房主请你离开了房间' : '你已经不在这个房间里了' };
    const view = spec ? st.viewSeat | 0 : st.mySeat;
    return { spec, me, view, moved: o.mySeat !== view || o.watching !== spec };
  }

  /* 收下以后往哪走。scr = 屏幕上现在是什么样：
   *   { match 牌桌上这一盘, moved 见上, counting 房主的 3、2、1 还没数完, team 认不认得组队, now 服务器现在几点, back 刚从后台回来 }
   *   lobby   等人页
   *   count   先记着，数完再进
   *   enter   进牌桌、整桌重画：头一次进 / 看的方向变了 / 换了玩法（remode）/ 开了新的一盘
   *   redraw  整桌重画：服务器倒退过（back）/ 中间漏了几条（gap）/ 落后太多，不一张张补了（far）
   *   play    接着播 fresh 这几条 */
  function route(o, st, scr) {
    const m = scr.match, gv = st.game;
    if (st.phase === 'lobby') return { go: 'lobby' };
    if (scr.counting) return { go: 'count' };
    const on = !!(m && m.online && !m.lobby), same = on && m.matchNo === gv.matchNo;
    const remode = !!(o.inGame && same && !!m.team !== !!(gv.team && scr.team));   // 两局之间换了玩法：比分条、队色、结算页都要重来
    if (scr.moved || remode || !o.inGame || !same) return { go: 'enter', remode };
    if (gv.seq < o.applied) return { go: 'redraw', due: 'back' };
    const last = o.queue.length ? o.queue[o.queue.length - 1].n : o.applied, fresh = gv.log.filter((e) => e.n > last);
    if (fresh.length && fresh[0].n !== last + 1) return { go: 'redraw', due: 'gap' };
    if (farBehind(o, gv, o.queue.concat(fresh), scr.now, scr.back)) return { go: 'redraw', due: 'far' };
    return { go: 'play', fresh };
  }

  /* 桌上放得比服务器慢太多（断线、切后台回来）：不再一张张补，直接按快照画到现在（2026-12-22 边界排查：以前补放十几秒到半分钟，
   * 轮到我了还点不动牌，钟走完就被代打）。估法和服务器一样：每条事件大概放多久，全放完比它估的（animUntil）晚 4 秒以上、
   * 而且攒了一墩多，才算；服务器一口气打完的（大家都托管）本来就排好了时间，照常慢慢放。
   * 刚从后台回来（back）不看时间，攒了一墩多就跳。我刚出的那张还没确认时不跳 */
  const STEP_MS = { deal: 4300, expose: 1800, play: 500, trick: 1050 };   // = zircon-urge lib/gongzhu-room.js 的 ANIM
  function farBehind(o, gv, queue, now, back) {
    if (queue.length <= 6 || o.pending >= 0 || !gv.animUntil) return false;
    if (back) return true;
    return at(gv, now) + queue.reduce((a, e) => a + (STEP_MS[e.t] || 0), 0) - gv.animUntil > 4000;
  }
  const at = (gv, now) => (gv.paused && gv.pausedAt ? gv.pausedAt : now);   // 房主暂停：钟停在暂停那一刻

  /* ───── 二、桌上的牌和房间对得上吗 ───── */

  const seatsOf = (o) => ({ srv: (l) => (l + o.mySeat) % 4, loc: (s) => (s - o.mySeat + 4) % 4 });   // 第几家 ↔ 服务器座位

  /* 别家没亮的手牌用占位 HIDDEN 顶着（只用来数张数）。占位必须不属于任何花色：
   * 早先用 -1，可 suitOf(-1) 算出来是 0（♠）——♠ 领出时别家垫牌，规则引擎以为他手里还有 ♠、判「必须跟牌」，
   * 这一手就对不上、整桌按快照重画（这一轮的收牌动画直接跳过，看着像牌被别人吃了）。 */
  const HIDDEN = 52;

  // 照快照摆出这一局（R = gongzhu-rules.js）：座位换成第几家，别家只有张数
  function mirror(R, o, gv) {
    const v = gv.round, { srv, loc } = seatsOf(o), rot = (a) => [0, 1, 2, 3].map((l) => a[srv(l)]);
    const exposed = v.exposed.map(([c, s]) => [c, loc(s)]);
    const hands = [0, 1, 2, 3].map((l) => {
      if (l === 0 && (!o.watching || v.hand.length)) return v.hand.slice();   // 观战：那一家公开了手牌才有
      const known = exposed.filter(([c, w]) => w === l && !v.played[c]).map(([c]) => c);
      return known.concat(new Array(Math.max(0, v.counts[srv(l)] - known.length)).fill(HIDDEN));
    });
    const plays = (a) => a.map((p) => ({ seat: loc(p.seat), card: p.card }));
    return Object.assign(R.createRound(hands, loc(v.leader), v.mustLead, gv.rules), {
      exposed, led: v.led.slice(), firstOfSuit: v.firstOfSuit, turn: loc(v.turn), trickNo: v.trickNo,
      trick: plays(v.trick),
      captured: rot(v.captured).map((c) => c.slice()),
      history: v.history.map((h) => ({ leader: loc(h.leader), winner: loc(h.winner), plays: plays(h.plays) })),
      voids: rot(v.voids).map((x) => x.slice()),
      pigTaker: v.pigTaker < 0 ? -1 : loc(v.pigTaker),
      played: v.played.slice(),
    });
  }

  // 别家打出 / 亮出某张牌之前：把一个占位换成这张牌，规则引擎才认
  function ensureCard(o, r, l, c) {
    if (l === 0 && !o.watching) return;
    const h = r.hands[l];
    if (h.includes(c)) return;
    const i = h.indexOf(HIDDEN);
    if (i >= 0) h[i] = c; else h.push(c);
  }

  // 播完以后桌上这一局 r 和快照一样不一样（快照里没有这一局的牌就不比）
  function same(R, o, r, gv) {
    const v = gv.round;
    if (!v) return true;
    const { srv, loc } = seatsOf(o);
    if (!(r.trickNo === v.trickNo && r.trick.length === v.trick.length && r.turn === loc(v.turn))) return false;
    const mine = r.hands[0];
    // 观战、那一家没公开：只对张数（本地手里只能是牌背 + 亮出来的牌，公开后又关掉就得重画）
    if (o.watching && !v.hand.length) return mine.length === v.counts[srv(0)] && mine.every((c) => c === HIDDEN || R.exposedOwner(r, c) >= 0);
    const line = (a) => a.slice().sort((x, y) => x - y).join();
    return line(mine) === line(v.hand);
  }

  /* ───── 三、播完了：现在该谁动、钟剩多久 ───── */

  const roundKey = (gv) => gv.matchNo + ':' + gv.roundNo;   // 这一局的名字：明牌表没表过态、是不是我自己点的，都按它记

  /* 倒计时还剩多久（毫秒，0 = 不限时）。服务器的截止时刻比我这边多等一截宽限，先让我自己的钟走完：
   * 宽限由服务器按网络给、随视图下发 game.grace，老后端没有这个字段 = 3 秒。
   * 明牌也要留这一截（2026-12-27 第六十七轮刁钻测试）：以前圈走完就是服务器到点，踩着最后半秒点「明牌」、路上晚一点就白点了；明牌一律 15 秒 */
  const EXPOSE_MS = 15000;
  function remainMs(gv, now) {
    if (!gv.deadline) return 0;
    const ex = gv.phase === 'expose', grace = gv.phase === 'playing' || ex ? (gv.grace > 0 ? gv.grace : 3000) : 0;
    return Math.min(Math.max(gv.deadline - at(gv, now) - grace, 0), ex ? EXPOSE_MS : Math.max(gv.turnSec, 15) * 1000);
  }

  /* 事件都播完了，照快照看现在是哪一种。scr = { match, now }，R = 规则。
   *   between  两局之间 / 盘终：看结算页和准备。halted = 「不设终点」刚被房主叫停，该换成盘终了
   *   wait     我刚出的那张还没回音：先别让我动
   *   redraw   桌上的和快照对不上：整桌重画
   *   expose   明牌阶段。ask = 轮到我表态；held = 服务器记着我已经明了哪几张
   *   play     正在出牌。mine = 能不能出（房主暂停着谁都不能）
   *   idle     别的阶段：等着
   * clock = 钟走给谁：{ seat 第几家, left 还剩, full 一圈多久 }；null = 收掉。hold = 房主暂停着，钟停在这一刻 */
  function rest(R, o, gv, scr) {
    const r = scr.match.round, hold = !!gv.paused;
    if (!r) return { is: 'between', halted: gv.phase === 'match_end' && !scr.match.over };
    if (o.pending >= 0) return { is: 'wait' };
    if (!same(R, o, r, gv)) return { is: 'redraw' };
    const clock = (seat, full) => ({ seat, left: remainMs(gv, scr.now), full });
    if (gv.phase === 'expose') {
      // 每个真人都要表态（没有可明的牌也点一下「不明牌」），亮牌阶段长短才不会泄露谁有特殊牌
      // 我已经点过（请求还在路上）：服务器在收到之前发出的快照仍写着「没表态」，不能凭它再把按钮弹出来
      const ask = !!(gv.expose && !gv.expose.decided) && o.exposeSent !== roundKey(gv);
      return { is: 'expose', ask, hold, held: !o.watching && gv.expose ? gv.expose.held || [] : [], clock: ask ? clock(0, EXPOSE_MS) : null };
    }
    if (gv.phase !== 'playing') return { is: 'idle' };
    return { is: 'play', mine: r.turn === 0 && gv.legal.length > 0 && !hold, hold, clock: clock(r.turn, gv.turnSec * 1000) };
  }

  return { arrive, route, farBehind, STEP_MS, HIDDEN, mirror, ensureCard, same, roundKey, remainMs, rest };
});
