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

  /* ───── 零、手上这间房（gongzhu.js 的 online）：每一样是什么、什么时候作废 ─────
   * 进房间时新建一份，离开就整份丢掉（请求回来时 online !== my = 人已经不在那间房里了，什么都别动）。加新的一样，先在这里写明它什么时候作废 */
  function room(st, token, dev, more) {
    return Object.assign({
      // 凭证：整段时间不变（dev = 服务器记着我是哪个设备号，换账号时补报）
      code: st.code, token, dev,
      // 服务器给的：只在 onState 里换。st = 画面用的（等人页上叠着我还没确认的操作），base = 服务器原样
      st: null, base: null,
      // 从哪一座看过去：只在 onState 里跟着 st 换
      mySeat: st.mySeat, watching: false, watchSeat: st.spectator ? st.viewSeat | 0 : 0,
      // 放动画：放到第几条、排着队还没放的、是不是都放完了；整桌重画时清零（resync）
      applied: 0, queue: [], idle: true, inGame: false,

      /* 我点了、还没回音的。每一样三种结局都要有着落：送到了 / 没成 / 牌局自己走过去了
       *   pending      出的那张牌。送到 = 它的出牌事件来了；没成 = 整桌重画，牌回手里；走过去了（被代打 / 换了局）= 同上
       *   exposeSent   哪一局表过明牌的态（局名）。没成 = 清掉，重新问我；换了局自己就对不上了
       *   wish         两局之间点的「准备」「看复盘」，见 wish / seat。送到 / 没成 = 划掉，露出服务器的说法；走到下一步 = 自己对不上了
       *                （seatBusy 正在送；revTold 上一次替我报「在不在看复盘」是什么时候、报的什么，免得没完没了地报）
       *   viewPending  观战时点了哪一家，viewWant = 还没换过去又点了哪一家（-1 = 没有）。换成 / 没换成都清掉
       *   ops          等人页上点的（加机器人、准备、开始……），按先后一个一个送；被拒就连同后面同一座位的一起丢掉
       *   face         刚换的头像，服务器认了 / 又换了就清掉
       *   voteSent     哪一次提议我表过态了（没送到就清掉，再问我一次） */
      pending: -1, exposeSent: null, wish: null, seatBusy: false, revTold: null, viewPending: -1, viewWant: -1, ops: [], pumping: false, face: '', voteSent: null,

      // 对时：srvNow 用。skew = 服务器比我快多少；clk = 对时那一刻「手机的钟 − 不停表的钟」，差出 3 秒 = 手机的钟被改过
      skew: 0, pingSkew: null, clk: null,
      // 长轮询：挂着的那条、收过却不要的版本、上一条卡了多久、叫醒它；stopped = 离开了
      pollReq: null, skipVer: 0, stallMs: 0, wake: null, stopped: false,

      // 弹过没有：结果说过的那次提议、弹过的那次改规则（null = 刚进来，以前的不再提），以及正开着的那张单子从哪一份比起
      voteDone: null, voteWatch: null, voteSnap: null, ruleDone: null, ruleSeen: null, ruleHi: null, ruleHeld: 0, ruleOpen: null, joinRules: false, seenCfg: null, sheetBase: null,
      // 复盘和结算页要用的：这一盘每一局各家吃了什么（跟着标签页存）
      prevTotals: null, roundCaps: {}, capsSw: null,
    }, more);
  }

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

  /* 播完以后桌上这一局 r 和房间里的一样不一样（房间里没有这一局的牌就不比）：照房间摆一桌，凡是看得见的都比一遍。
   * 以前只比我的手牌、第几墩、轮到谁：服务器突然断电重启、退回几秒前的样子又接着打时，恰好这几样都一样，桌上别家出的牌、
   * 吃进的牌和服务器对不上，一直错到这一局完（2026-12-30） */
  function same(R, o, r, gv) {
    if (!gv.round) return true;
    const w = mirror(R, o, gv), set = (a) => a.map(String).sort().join(' ');
    return r.trickNo === w.trickNo && r.turn === w.turn &&
      r.trick.map((p) => p.seat + ':' + p.card).join() === w.trick.map((p) => p.seat + ':' + p.card).join() &&
      set(r.exposed) === set(w.exposed) &&
      r.hands.every((h, l) => set(h) === set(w.hands[l])) &&   // 别家没亮的都是占位，等于比张数
      r.captured.every((c, l) => set(c) === set(w.captured[l]));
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

  /* ───── 四、我点的那一下没成：怎么办 ───── */

  /* 因为牌局已经往前走了才被拒的操作（点的那一下，服务器那边这一局 / 这次表态已经过去了；或者重发时第一次其实已经送到）：
   * 不是玩家的错、也没有要他做的事，不提示，照新状态重画就好 */
  const STALE = new Set(['stale', 'not_playing', 'not_expose', 'already_decided', 'nothing_to_expose', 'bad_cards', 'not_your_turn', 'illegal_card', 'paused', 'not_round_end', 'no_vote', 'not_voter',
    'vote_pending', 'nothing_to_change', 'end_fixed_by_rules', 'match_not_over', 'no_game', 'no_ai_there', 'no_player_there', 'not_spectator']);
  /* 房间真没了 / 我的凭证不认了：只认服务器明说的这三种（2026-12-22 边界排查）。以前凡是 401 / 404 都算，
   * 路由器登录页、代理、服务器正在部署时回的 404 也会把人请出房间、把记着的房间忘掉 */
  const gone = (e) => !!e && (e.error === 'room_not_found' || e.error === 'bad_token' || e.error === 'no_token');
  /* 同一个账号在别的设备上进了这个房间：座位跟着过去，这台退出来，问要不要接着在这台打（2026-12-26 用户定）。
   * 房间还在，只是这张凭证不认了：按房号再进一次就又接回来，那台退出 */
  const movedAway = (e) => !!e && e.error === 'moved';

  /* 重发之前再看一眼（2026-12-22 边界排查）：牌局已经走到下一步了，就别把这一下送到后面那一步头上（比如上一局的「准备」算成再下一局的） */
  const STAGED = new Set(['play', 'expose', 'ready', 'propose', 'vote', 'end_match', 'rematch', 'again', 'start']);
  const stageOf = (o) => { const st = o.st, g = st && st.phase !== 'lobby' && st.game; return g ? roundKey(g) + ':' + g.phase : 'lobby'; };
  const passed = (o, action, body, stage) => STAGED.has(action) && (stageOf(o) !== stage ||
    (action === 'play' && !!o.st.game.round && !o.st.game.round.hand.includes(body.card)));

  /* 没成的都归到这几种。e = 服务器的拒绝（error）或没送到，e.again = 重发过；scr = { net 算不算网络问题, naming 正开着改名弹窗 }
   *   done    其实送到了、只是第一次的回音丢了（重发的那次说「提议已经在表决了」「已经开局了」）：当成功
   *   moved   座位跟着账号去别的设备了
   *   field   撞名：写在改名弹窗里，不换掉那张弹窗
   *   ask     服务器说我不在座、我这边还显示坐着：掉线时座位让出去了，屏幕还是旧的。别说「坐下才能打」，拿一份新的房间，由它来说（2026-12-26 刁钻测试）
   *   gone    房间没了：退回主页面
   *   late    这一步牌局已经走过去了：重发的那次多半第一次已经送到，后面的事件照常会来，不用整桌重画（2026-12-22 边界排查：以前会把正放着的动画掐掉）
   *   undo    真没成：改回点之前的样子
   * say = 跟玩家说什么：net 盖「正在重新连接」（下一次对时通了自己收，不弹要点掉的窗）/ why 说服务器的理由 / full 座位已满 / 没有 = 不说 */
  function refused(o, action, body, e, scr) {
    const err = e.error, g = o.st && o.st.game;
    if (action === 'propose' && err === 'vote_pending' && (e.again || (g && g.vote && g.vote.by === o.mySeat))) return { is: 'done' };
    if (action === 'start' && err === 'room_in_progress' && e.again) return { is: 'done' };
    if (movedAway(e)) return { is: 'moved' };
    if (action === 'profile' && err === 'nick_taken_in_room' && scr.naming) return { is: 'field' };
    if (err === 'not_in_room' && o.st && !o.st.spectator) return { is: 'ask' };
    if (gone(e)) return { is: 'gone' };
    const auto = action === 'profile' && !!body && body.nick === undefined && body.avatar === undefined;   // 自动报会员档位（vt）不是玩家点的，没成也不说
    const say = auto ? '' : scr.net ? 'net' : e.again || STALE.has(err) ? '' : action === 'sit' && err === 'room_full' ? 'full' : 'why';   // 他已经在这间房里观战了，不能说「请换一个房间」
    const late = STALE.has(err) && err !== 'paused' && (e.again || action === 'auto' || action === 'ready');
    return { is: late ? 'late' : 'undo', say };
  }

  /* ───── 五、两局之间我是什么样：准备了没有、在不在看复盘 ─────
   * 服务器说了算，自己不另记一份（2026-12-30：以前另记着一个「我准备了没有」，每点一下排队送一条，被拒、丢了、房主改规则时
   * 十几处各改各的，漏一处就和服务器一直对不上：别人看我准备了、我自己看没准备，或者反过来，整桌干等）。
   * 唯一的例外：刚点的那一下还没回音，先照我点的画，记在 o.wish = { at 哪一步点的, ready, rev }，
   * 每样是 { on, v 点的时候看到的是哪一版, late 说这一步已经走过去了：不用再送，等新的房间来，来了就作废（late = 那时手里是哪一版） }。连着点好几下，只送最后的样子 */
  function wishes(o) {
    if (!o.wish || o.wish.at !== stageOf(o)) return {};
    // 走过去了、新的房间却还停在两局之间（服务器重启，退回去几秒）：那一下没人记得，不能还照我点的画，不然我看自己准备了、整桌在等我
    const on = (w) => (w && w.late && w.late.v !== o.st.version ? undefined : w);
    return { ready: on(o.wish.ready), rev: on(o.wish.rev) };
  }
  function wish(o, k, on) {
    if (!o.wish || o.wish.at !== stageOf(o)) o.wish = { at: stageOf(o) };
    o.wish[k] = { on, v: o.st.version };
    if (k === 'rev' && on) delete o.wish.ready;   // 一打开复盘就算没准备，看完自己再点（服务器也这么算）
  }
  // 下一个要送的（没有 = null）：复盘先送，它会清掉准备
  function nextWish(o) {
    const w = wishes(o), k = ['rev', 'ready'].find((x) => w[x] && !w[x].late);
    return k ? { k, it: w[k] } : null;
  }
  // 送完一个（送到了、没成都算；late = 被拒是因为牌局走过去了）：这中间我又点了就留着新的那一下
  function wished(o, w, late) {
    if (!o.wish || o.wish[w.k] !== w.it) return;
    if (late) w.it.late = { v: o.st.version }; else delete o.wish[w.k];
  }
  // m = 牌桌上这一盘。下一局已经开了、桌上还停在结算页：算准备好了，等发牌
  function seat(o, m) {
    const gv = o.st && o.st.game, w = wishes(o), me = o.mySeat;
    if (!gv || o.watching) return { ready: false, rev: false };
    if (gv.phase !== 'round_end' && gv.phase !== 'match_end') return { ready: !(m && m.round), rev: false };
    return {
      ready: w.ready ? w.ready.on : !(w.rev && w.rev.on) && !!(gv.ready && gv.ready[me]),
      rev: w.rev ? w.rev.on : !!(gv.rev && gv.rev[me]),
    };
  }

  return { room, arrive, route, farBehind, STEP_MS, HIDDEN, mirror, ensureCard, same, roundKey, remainMs, rest, STALE, gone, movedAway, stageOf, passed, refused, wish, nextWish, wished, seat };
});
