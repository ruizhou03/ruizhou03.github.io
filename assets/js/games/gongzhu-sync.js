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

  return { arrive, route, farBehind, STEP_MS };
});
