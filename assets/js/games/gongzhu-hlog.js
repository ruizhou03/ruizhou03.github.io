/* 拱猪 · 真人单机对局匿名日志（window.GongzhuHlog，2026-12-07，照百变小咪 zhamao-hlog.js）
 * 单机每打完一局，把「规则 + 四家起手牌 + 谁先出 + 亮牌 + 52 张出牌（谁、哪张、本局开始后第几毫秒、是不是超时 / 托管替我出的）+ 机器人档位」
 * 发给 zircon-urge（/api/gongzhu?action=hlog），用来校准 / 改进机器人：训练场在规则引擎里重放，还原真人每次出牌时看到的局面。
 * 玩家编号 pids（2026-12-09）：[我的匿名编号, null, null, null]，用来分清哪几局是同一个人打的。编号 = sha256(设备号的服务器哈希) 前 12 位，
 * 与服务器联机日志（zircon-urge lib/gongzhu-hlog.js 的 hlogPid）同一算法，所以同一台设备单机、联机编号一样；反推不出设备号。
 * 不带昵称、头像、账号、设备号；教程 / 演示 / 联机（联机由服务器自己记）/ 本机调试的局不发；浏览器开了「请勿追踪 / GPC」也不发。 */
(function (root) {
  'use strict';
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const URL = root.GONGZHU_HLOG_URL || (LOCAL ? 'http://127.0.0.1:8789' : 'https://zircon-urge.fly.dev') + '/api/gongzhu?action=hlog';   // GONGZHU_HLOG_URL：本机验收时指到别的端口
  const optOut = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || root.doNotTrack === '1';
  const build = (() => {
    const s = document.querySelector('script[src*="gongzhu-ai.js"]');
    const m = s && /[?&]v=(\d+)/.exec(s.src);
    return m ? 'b' + m[1] : 'dev';
  })();
  // 匿名玩家编号：deviceHash = sha256('gongzhu-device\0' + 设备号) 前 32 位（服务器 api/gongzhu.js），pid = sha256('gongzhu-hlog-pid\0' + deviceHash) 前 12 位
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  const sha = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(hex);
  let PID = null;
  try {
    const did = String((root.GongzhuNet && root.GongzhuNet.deviceId()) || '').trim().slice(0, 64);
    if (did.length >= 6 && root.crypto && crypto.subtle) sha('gongzhu-device\0' + did).then((d) => sha('gongzhu-hlog-pid\0' + d.slice(0, 32))).then((p) => { PID = p.slice(0, 12); }).catch(() => {});
  } catch (_) { /* 没有 Web Crypto：不带编号照发 */ }
  const rid = () => Array.from({ length: 12 }, () => '0123456789abcdef'[(Math.random() * 16) | 0]).join('');

  // 一局开始（发完牌、亮牌之前）：tiers = 四座的机器人档位（我 = null）
  function start(match, round, tiers) {
    if (optOut()) { match.hl = null; return; }
    if (!match.hlMid) match.hlMid = rid();
    match.hl = {
      v: 1, id: rid(), ver: build, at: Date.now(), mid: match.hlMid, roundNo: match.roundNo,
      rules: JSON.parse(JSON.stringify(match.rules || {})), tiers: tiers.slice(), human: [0],
      hands: round.hands.map((h) => h.slice()), leader: round.leader, mustLead: round.mustLead,
      totals: match.totals.slice(), plays: [], t0: Date.now(),
    };
  }
  // 我的亮牌是怎么定的：'me' 自己点的 / 'timeout' 倒计时到了 / 'auto' 托管替选
  function expose(match, how) { if (match && match.hl) match.hl.ex0 = how; }
  // sub：1 = 这张是机器人替我出的（超时 / 托管）
  function play(match, seat, card, sub) {
    const h = match && match.hl;
    if (!h || h.plays.length >= 52) return;
    const a = [seat, card, Math.max(0, Date.now() - h.t0)];
    if (sub && seat === 0) a.push(1);
    h.plays.push(a);
  }
  // 一局打完（round = 打完的局面）：发出去
  function finish(match, round) {
    const h = match && match.hl;
    if (!h) return;
    match.hl = null;
    if (h.plays.length !== 52) return;   // 中途接着打的老存档 / 换过档等：对不上就不发
    const body = Object.assign({}, h, { exposed: round.exposed.map((e) => [e[0], e[1]]) });
    if (PID) body.pids = [PID, null, null, null];
    delete body.t0;
    try { fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (_) { /* 离线 */ }
  }
  // 接着打存档：t0 按「已经过了多久」往后接，中间离开的时间不算
  function restore(match) {
    const h = match && match.hl;
    if (!h || !Array.isArray(h.plays) || optOut()) { if (match) match.hl = null; return; }
    h.t0 = Date.now() - (h.plays.length ? h.plays[h.plays.length - 1][2] : 0);
  }
  root.GongzhuHlog = { ver: build, pid: () => (optOut() ? null : PID), start, expose, play, finish, restore };
})(typeof window !== 'undefined' ? window : this);
