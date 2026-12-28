/* 拱猪 · 真人单机对局匿名日志（window.GongzhuHlog，2026-12-07，照百变小咪 zhamao-hlog.js）
 * 单机每打完一局，把「规则 + 四家起手牌 + 谁先出 + 亮牌 + 52 张出牌（谁、哪张、本局开始后第几毫秒、是不是超时 / 托管替我出的）+ 机器人档位」
 * 发给 zircon-urge（/api/gongzhu?action=hlog），用来校准 / 改进机器人：训练场在规则引擎里重放，还原真人每次出牌时看到的局面。
 * 玩家编号 pids（2026-12-09）：[我的匿名编号, null, null, null]，用来分清哪几局是同一个人打的。编号 = sha256(设备号的服务器哈希) 前 12 位，
 * 与服务器联机日志（zircon-urge lib/gongzhu-hlog.js 的 hlogPid）同一算法，所以同一台设备单机、联机编号一样；反推不出设备号。
 * 组队的局（2026-12-28 起）带 team: 1，坐对面的是一队（0、2 对 1、3），发到 action=hlogt，服务器另存一处，不混进经典的训练数据。
 * 没发出去的（断网、服务器在重启、页面被关掉）留在本机，下次打开补发，见下面 outbox；运营数据 gongzhu-track.js 也用它。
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
  /* 待发箱：先记在本机、再发，服务器收到了才划掉。发不出去的下次打开、网络恢复、或者后面哪次发成了时接着发，留 14 天。
   * 最多占 max 个字，超了丢最老的；手机存满写不进去就只当场发一次。键名不带 gz. 开头，不会跟着存档备份上传。
   * 可能发重（服务器收到了、回音没等到），取数的脚本按内容去重。late(b, 隔了多少毫秒)：补发前给内容添一笔 */
  const KEEPALIVE = typeof Request === 'function' && 'keepalive' in Request.prototype;
  function outbox(key, urlOf, type, max, late) {
    const busy = new Set();
    let draining = false;
    const read = () => { try { const l = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(l) ? l.filter((e) => e && e.k && e.b && Date.now() - e.t < 14 * 86400000) : []; } catch (_) { return []; } };
    const write = (l) => { try { if (l.length) localStorage.setItem(key, JSON.stringify(l)); else localStorage.removeItem(key); } catch (_) { /* 存满 / 无痕 */ } };
    const drop = (k) => { const l = read(), n = l.filter((e) => e.k !== k); if (n.length !== l.length || !n.length) write(n); };
    // 发一条；true = 服务器收下了（或者说了不收，再发也没用）
    async function send(e, leaving) {
      if (busy.has(e.k)) return false;
      busy.add(e.k);
      try {
        const ago = Math.max(0, Date.now() - e.t), body = JSON.stringify(late && ago > 60000 ? late(e.b, ago) : e.b), url = urlOf(e.b);
        if (leaving && !KEEPALIVE && navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) { drop(e.k); return true; }   // 老浏览器关页面时只能交给它，听不到回音
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body, keepalive: true });
        if (!r.ok && r.status !== 413 && r.status !== 422) return false;
        drop(e.k);
        return true;
      } catch (_) { return false; } finally { busy.delete(e.k); }
    }
    // 攒着的从老到新一条条补发，有一条发不出去就先停
    async function drain() {
      if (draining) return;
      draining = true;
      try { for (const e of read()) if (!busy.has(e.k) && !(await send(e))) break; } finally { draining = false; }
    }
    root.addEventListener('online', drain);
    return {
      drain,
      put(b, leaving) {
        const e = { k: rid(), t: Date.now(), b }, l = read().concat([e]);
        while (l.length > 1 && JSON.stringify(l).length > max) l.shift();
        write(l);
        send(e, leaving).then((ok) => { if (ok && !leaving) drain(); });
      },
    };
  }
  const rid = () => Array.from({ length: 12 }, () => '0123456789abcdef'[(Math.random() * 16) | 0]).join('');

  const box = outbox('gzq.hl', (b) => (b.team ? URL + 't' : URL), 'application/json', 24000);
  if (!optOut()) setTimeout(box.drain, 5000);

  // 一局开始（发完牌、亮牌之前）：tiers = 四座的机器人档位（我 = null）；组队的盘看 match.team
  function start(match, round, tiers) {
    if (optOut()) { match.hl = null; return; }
    if (!match.hlMid) match.hlMid = rid();
    match.hl = {
      v: 1, id: rid(), ver: build, at: Date.now(), mid: match.hlMid, roundNo: match.roundNo,
      rules: JSON.parse(JSON.stringify(match.rules || {})), tiers: tiers.slice(), human: [0],
      hands: round.hands.map((h) => h.slice()), leader: round.leader, mustLead: round.mustLead,
      totals: match.totals.slice(), plays: [], t0: Date.now(),
    };
    if (match.team) match.hl.team = 1;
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
    box.put(body);
  }
  // 接着打存档：t0 按「已经过了多久」往后接，中间离开的时间不算
  function restore(match) {
    const h = match && match.hl;
    if (!h || !Array.isArray(h.plays) || optOut()) { if (match) match.hl = null; return; }
    h.t0 = Date.now() - (h.plays.length ? h.plays[h.plays.length - 1][2] : 0);
  }
  root.GongzhuHlog = { ver: build, pid: () => (optOut() ? null : PID), start, expose, play, finish, restore, outbox };
})(typeof window !== 'undefined' ? window : this);
