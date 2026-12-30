// 账号对账（assets/js/games/gongzhu-acct-pv.js）：守住两条——本机没存上的进度，换掉之前一定先有另一处留着；服务器那份有本机没有的，不盖。
// 前半用随机造的两份存档试「合」和「留」，后半看那张表（RULES）和照办的那一段（DO）有没有绕开这两条。
// 运行：node --test tests/gongzhu-acct-plan.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../assets/js/games/gongzhu-acct-pv.js'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a + ' 换了地方'); return src.slice(i, j); };
const fn = (n) => { const i = src.indexOf('\n  function ' + n + '('); assert.ok(i > 0, n + ' 换了地方'); const l = src.indexOf('\n', i + 1), one = src.slice(i, l); return /\}\s*(\/\/.*)?$/.test(one) ? one : src.slice(i, src.indexOf('\n  }\n', i) + 5); };
const J = (t, d) => { try { const x = JSON.parse(t); return x == null ? d : x; } catch (_) { return d; } };
const disk = {}, ls = { get: (k) => (k in disk ? disk[k] : null), set: (k, v) => { if (!ls.full) disk[k] = v; }, del: (k) => { delete disk[k]; } };
const A = new Function('J', 'ls', 'root', 'looksOn', "const NICK = 'gz.nick.v1', ACCT = 'gz.acct.v1', GID = 'gz.gid.v1', did = () => 'dev1', lookOf = () => [];" +
  ['progKey', 'covers', 'hashOf', 'summary', 'fresh', 'vnow', 'ever'].map(fn).join('') + '\n' +
  cut("  const STATS = 'gz.stats.v1';", '  /* 2026-12-23 用户：「进度回来了」写明').replace(/\n  function (vnow|ever|summary)\([\s\S]*$/, '\n') +
  cut('  function addOwn(sh, a)', '  // 账号设密码时送的') + cut("  const HOLD = 'gzacct.hold'", '  const AUTO_WHY') +
  '; return { covers, bothOf, hashOf, progKey, saved, leave, stay, holdGet, fresh };')(J, ls, {}, () => null);

const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* 一份随机的进度：从同一段开头分出两支，各自接着打牌、签到、拿勋章、买外观。每一盘的 tot[0] 是它自己的编号，丢了哪一盘查得出来 */
const T = Date.now() - 20 * 864e5;
let no = 0;
const start = () => ({ me: { coins: 10000, led: [{ t: T, why: '新手礼', n: 10000 }] }, st: { v: 1, games: [], fold: null, live: {}, done: {}, team: { games: [], fold: null } }, sh: { own: { felt: ['paper'] } } });
const pay = (x, t, why, n, o) => { x.me.coins += n; x.me.led.push(Object.assign({ t, why, n }, o)); };
function live(x, r, steps, t) {
  x = JSON.parse(JSON.stringify(x));
  for (let i = 0; i < steps; i++) {
    t += 6e4 + Math.floor(r() * 9e6); const k = r(), day = Math.floor((t - T) / 864e5), has = (w) => x.me.led.some((l) => l.why === w);
    if (k < 0.45) { no++; pay(x, t, '普通场第 1 局', Math.floor(r() * 20) * 100 - 900); (r() < 0.3 ? x.st.team.games : x.st.games).push({ t, m: 's', tot: [no, 0, 0, 0], n: 3 }); }
    else if (k < 0.65) { if (!x.me.led.some((l) => l.why === '签到' && l.d === day)) pay(x, t, '签到', 200, { d: day }); }
    else if (k < 0.8) { const w = '勋章 · ' + Math.floor(r() * 4); if (!has(w)) pay(x, t, w, 300); }
    else if (k < 0.9) { const w = 'felt' + Math.floor(r() * 4); if (!has('商店 · ' + w)) { pay(x, t, '商店 · ' + w, -1000); x.sh.own.felt.push(w); } }
    else pay(x, t, '补偿 · 站长', 500);
  }
  return [x, t];
}
const pack = (x) => ({ 'gz.mepv.v1': JSON.stringify(x.me), 'gz.stats.v1': JSON.stringify(x.st), 'gz.shop.v1': JSON.stringify(x.sh), 'gz.acct.v1': '{}', 'gz.nick.v1': '旺仔' });
const games = (d) => { const s = J(d['gz.stats.v1']); return s.games.concat(s.team.games).map((g) => g.tot[0]).sort((a, b) => a - b); };
const sum = (d) => { const m = J(d['gz.mepv.v1']); return m.led.reduce((a, l) => a + l.n, 0); };
const pair = (seed) => { const r = rng(seed), [x, t] = live(start(), r, Math.floor(r() * 12), T), one = () => pack(live(x, r, Math.floor(r() * 10), t + Math.floor(r() * 9e6))[0]); return { a: one(), b: one(), r }; };
const N = 400;

test('随便两支接着打的进度合成一份：哪一盘都在、只算一次，猪币等于流水加起来，谁先谁后一个样', () => {
  for (let s = 1; s <= N; s++) {
    const { a, b } = pair(s), x = A.bothOf(a, b, null, 1), y = A.bothOf(b, a, null, 1);
    assert.ok(x && y, '种子 ' + s + ' 没合成');
    assert.deepEqual(games(x), [...new Set(games(a).concat(games(b)))].sort((p, q) => p - q), '种子 ' + s);
    assert.equal(J(x['gz.mepv.v1']).coins, sum(x), '种子 ' + s + ' 猪币和流水对不上');
    assert.equal(J(x['gz.mepv.v1']).coins, J(y['gz.mepv.v1']).coins, '种子 ' + s); assert.deepEqual(games(x), games(y));
    assert.ok(A.covers(x, a) && A.covers(x, b), '种子 ' + s + ' 合好的里还缺');
    assert.equal(A.progKey(A.bothOf(x, b, null, 1)), A.progKey(x), '种子 ' + s + ' 再合一次多算了');
  }
});

test('三台手机的三份，先合哪两份都一样', () => {
  for (let s = 1; s <= N / 4; s++) {
    const { a, b } = pair(s), r = rng(s * 7), c = pack(live({ me: J(a['gz.mepv.v1']), st: J(a['gz.stats.v1']), sh: J(a['gz.shop.v1']) }, r, 5, T + 15 * 864e5)[0]), j = (p, q) => A.bothOf(p, q, null, 1);
    const x = j(j(a, b), c), y = j(a, j(b, c));
    assert.deepEqual(games(x), games(y), '种子 ' + s); assert.equal(J(x['gz.mepv.v1']).coins, J(y['gz.mepv.v1']).coins, '种子 ' + s);
  }
});

test('「都有了」要一笔一笔看：中间缺一盘也算没有（原来只看最后一笔）', () => {
  let seen = 0;
  for (let s = 1; s <= N; s++) {
    const { a, b } = pair(s), miss = games(b).filter((g) => !games(a).includes(g));
    if (miss.length) { seen++; assert.equal(A.covers(a, b), false, '种子 ' + s + '：缺了 ' + miss + ' 还当成都有'); }
    assert.ok(A.covers(a, a));
  }
  assert.ok(seen > N / 3);
});

test('本机这份要被换掉：没存上、换上的那份里又没有的，一定先留在这台设备上；早先留着的不会被盖掉', () => {
  let kept = 0;
  for (let s = 1; s <= N; s++) {
    Object.keys(disk).forEach((k) => delete disk[k]);
    const { a, b, r } = pair(s), m = { owner: 'a:zhang', rev: 3, hash: r() < 0.3 ? A.hashOf(a) : 'old', pk: '' }, old = r() < 0.5 ? pair(s + 9000).a : null;
    if (old) A.leave({ owner: 'a:zhang', rev: 2, hash: 'x' }, old);
    assert.ok(A.stay(m, a, b));
    const h = A.holdGet('a:zhang'), here = games(b).concat(h ? games(h.data) : []);
    if (m.hash === 'old') { games(a).forEach((g) => assert.ok(here.includes(g), '种子 ' + s + ' 第 ' + g + ' 盘不见了')); if (h) kept++; }
    if (old && !A.fresh(old)) games(old).forEach((g) => assert.ok(h && games(h.data).includes(g), '种子 ' + s + ' 早先留着的第 ' + g + ' 盘被盖掉'));
  }
  assert.ok(kept > N / 3);
  Object.keys(disk).forEach((k) => delete disk[k]); ls.full = 1;
  const q = pair(2); assert.equal(A.stay({ owner: 'a:zhang', rev: 1, hash: 'old' }, pack(live(start(), rng(1), 9, T)[0]), q.b), false, '手机存满、留不下：要说留不下'); ls.full = 0;
});

// ── 那张表 ──
const RULES = new Function(cut('  const RULES = [', '\n  ];') + '\n  ]; return RULES;')();
const doing = cut('  const DO = {', '\n  };\n').split(/\n(?=    (?:async )?\w+\([^)]*\) \{)/).slice(1);
const DO = Object.fromEntries(doing.map((t) => [t.match(/(\w+)\(/)[1], t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')]));

test('对账表：每一行有自己的名字、都有人照办；照办的没有闲着的；最后一行兜底', () => {
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length);
  RULES.forEach((r) => assert.ok(DO[r.do], r.id + '：没有 ' + r.do));
  Object.keys(DO).forEach((k) => assert.ok(RULES.some((r) => r.do === k), k + ' 没人用'));
  assert.equal(RULES[RULES.length - 1].do, 'ask'); assert.ok(RULES[RULES.length - 1].when({}, {}));
});

test('会换存档、刷新页面的，都等人回主页面', () => {
  // 前一行已经等过的（换了账号那几行跟在 stash 后面）、缺了一块要马上补的，不用再等
  const ok = { toHeld: '跟在 stash 后面', toAcct: '跟在 stash 后面', toFirst: '跟在 stash 后面', dropHeld: '不换', mend: '缺着一块不能接着打', useAcct1: '早就并过、没再打' };
  RULES.forEach((r) => { if (/\b(apply|takeAcct)\(/.test(DO[r.do]) && !r.home) assert.ok(ok[r.do], r.id + '：会刷新页面，要写 home: 1'); });
});

test('照办的时候要等服务器，等完一律先看还是不是同一个人', () => {
  Object.entries(DO).forEach(([k, t]) => (t.match(/await (\w+)/g) || []).forEach((x) => assert.match(x, /await (wait|push)$/, k + '：' + x + '，要写成 await wait(c, …)')));
});

test('换存档只有 apply 一个出口：先留好再换；说「本机这份不要了」的只有这几处', () => {
  const t = fn('apply'), i = t.indexOf('if (!drop && !stay(meta(), keep, data))');
  assert.ok(i > 0 && i < t.indexOf('ls.del(k)') && i < t.indexOf('ls.set(k, want[k])'), '要在动存档之前先留好');
  const drops = src.split('\n').filter((l) => /\bdrop: 1/.test(l) && !/^\s*(\/\/|\*)/.test(l));
  assert.equal(drops.length, 4, '站长找回、只领过签到、老玩家存档被清空又打了几局、他自己选的：多一处就要想清楚本机这份还要不要');
});

test('往服务器存：只有「退出账号后从新游客开始」硬盖，别的都认版本号，撞了就重新对账', () => {
  const hard = src.split('\n').filter((l) => /force: true/.test(l));
  assert.equal(hard.length, 3); hard.forEach((l) => assert.ok(/reset \? \{ force: true, reset: true \}/.test(l) || /X-Device-Id': sd/.test(l), '硬盖了：' + l.trim().slice(0, 80)));   // sd：登录掉了另存的那份，只有这台设备会写
});

test('去拿没登录时的那份：没有 / 服务器明确说不行 = 没有；没连上、服务器忙 = 过会儿再来，两样不能混', async () => {
  let back = null, asked = 0;
  const f = new Function('post', 'ls', 'URL', cut('  const DID = ', '  async function flushGuest') + cut('  async function guestSave(id)', '  // 退出账号的最后一步') + '; return guestSave;')(async () => { asked++; if (back === 'net') throw new TypeError('net'); return back; }, { get: () => null }, 'x');
  const at = async (r, d = 'd-abc123') => { back = r; const x = await f(d); return x === undefined ? '再来' : x === null ? '没有' : x.rev; };
  assert.equal(await at({ s: 200, j: { save: { rev: 3, data: {} } } }), 3);
  assert.equal(await at({ s: 200, j: {} }), '没有'); assert.equal(await at({ s: 400, j: {} }), '没有');   // 原来当成没连上：账号那份一直等着，一次也不往上存（2026-12-30）
  for (const r of ['net', { s: 500, j: {} }, { s: 503, j: {} }, { s: 429, j: {} }]) assert.equal(await at(r), '再来');
  asked = 0; assert.equal(await at({ s: 200, j: {} }, 'dev-电脑'), '没有'); assert.equal(await at({ s: 200, j: {} }, 'a_zhang'), '没有'); assert.equal(asked, 0);
});
