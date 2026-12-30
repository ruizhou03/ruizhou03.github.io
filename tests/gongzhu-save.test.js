/* 一笔写好几处存档（gongzhu-flow.js 的 GZSave.tx）：手机剩多少空间都一样——要么全写进去，要么一处都不变。
 * 下面把真的发奖励代码取出来，空间从 0 一格一格放到够，每一档都查：钱和「领过了」同进同退，别的存档一个字不动。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (_) { return d; } };
const src = (f) => fs.readFileSync(path.join(__dirname, '../assets/js/games', f), 'utf8');
const ACCT_SRC = src('gongzhu-acct-pv.js');
// 取出一个函数的原文（到同缩进的那个右括号为止）
const fnOf = (s, head) => { const i = s.indexOf(head); assert.ok(i >= 0, head); return s.slice(i, s.indexOf('\n  }\n', i) + 4); };

// 只有 cap 个字的存储：照浏览器的规矩，放不下就抛错、原来的值不动
function store(init, cap) {
  const m = new Map(Object.entries(init));
  const size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { v = String(v); if (size() - (m.has(k) ? k.length + m.get(k).length : 0) + k.length + v.length > cap()) throw new Error('QuotaExceededError'); m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
    all: () => Object.fromEntries([...m].sort()), size,
  };
}
function world(init, spare) {
  let cap = Infinity;
  const localStorage = store(init, () => cap), errs = [];
  cap = localStorage.size() + spare;
  const document = { readyState: 'complete', getElementById: () => null, addEventListener() {}, querySelectorAll: () => [] };
  const window = { localStorage, console: { error: (...a) => errs.push(a.join(' ')) } };
  vm.runInNewContext(src('gongzhu-flow.js'), { window, document, performance, setTimeout, clearTimeout, console });
  return { ls: { get: localStorage.getItem, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* 满 */ } }, del: localStorage.removeItem }, localStorage, S: window.GZSave, errs };
}
const COINS = JSON.stringify({ coins: 5000, led: [{ t: 1, why: '新手礼', n: 5000 }] });

test('tx：没写进去、中途说不成、代码出错，都一字不差退回去', () => {
  const init = { a: 'x'.repeat(50), b: 'y'.repeat(50), other: '别动我' };
  for (let spare = 0; spare <= 130; spare++) {
    const w = world(init, spare), before = w.localStorage.all();
    const ok = w.S.tx(['a', 'b', 'c'], (put) => { put('a', 'x'.repeat(90)); put('b', ''); put('c', 'z'.repeat(80)); });
    assert.deepEqual(w.localStorage.all(), ok ? { a: 'x'.repeat(90), b: '', c: 'z'.repeat(80), other: '别动我' } : before, '剩 ' + spare);
    assert.equal(ok, spare >= 71, '剩 ' + spare);
  }
  const w = world(init, 999), before = w.localStorage.all();
  assert.equal(w.S.tx(['a', 'c'], (put) => { put('c', '1'); put('a', '2'); return false; }), false);
  assert.deepEqual(w.localStorage.all(), before);
  assert.equal(w.S.tx(['a'], (put) => { put('a', '2'); throw new Error('坏了'); }), false);
  assert.deepEqual(w.localStorage.all(), before);
  assert.equal(w.S.tx(['a'], (put) => { put('a', '2'); put('b', '3'); }), false, '动了单子里没写的键');
  assert.deepEqual(w.localStorage.all(), before);
  assert.equal(w.errs.length, 2);
});

// 账号脚本里的几处：在假环境里跑原来的代码
function acct(init, spare, fn, extra) {
  const w = world(init, spare), told = [];
  const ctx = Object.assign({ root: { GZSave: w.S }, ls: w.ls, J, ACCT: 'gz.acct.v1', NICK: 'gz.nick.v1', GIFT: 2000, HOME_GIFT: 1000, STANDALONE: true, IOS: false, HAND: true, FL: null, giftNow: false, giftReload: false, whose: '', frozen: false, waitHome: false,
    user: () => ({ email: 1 }), snapshot: () => ({}), fresh: () => false, calm: () => true, vnow: () => 1e12, putFlash() {}, dropFlash() {}, touched() {}, flash() {}, reload() {}, note() {}, ensureGid: () => Promise.resolve(), push: () => Promise.resolve(),
    tellFull: () => told.push('满'), api: (a, b) => { told.push(a + b.id); return Promise.resolve(); }, document: { querySelectorAll: () => [] }, setTimeout: () => 0, Date, JSON, Math, Set, Array, Promise, console }, extra);
  vm.createContext(ctx); vm.runInContext(fn.src + ';this.go = ' + fn.name, ctx);
  return { w, told, ctx };
}
const coins = (w) => J(w.ls.get('gz.mepv.v1'), {}).coins;

test('登录礼 / 桌面礼：剩多少空间，猪币和「领过」都同进同退', () => {
  for (const [name, mark, n] of [['giveGift', 'gift', 2000], ['homeOpened', 'home', 1000]]) {
    let got = 0, no = 0;
    const fn = { name, src: fnOf(ACCT_SRC, 'function ' + name + '(') };
    for (let spare = 0; spare < 160; spare++) {
      const init = { 'gz.mepv.v1': COINS, 'gz.shop.v1': '{}' }, { w, ctx } = acct(init, spare, fn);
      ctx.go();
      const paid = coins(w) === 5000 + n, noted = !!J(w.ls.get('gz.acct.v1'), {})[mark];
      assert.equal(paid, noted, name + ' 剩 ' + spare);
      if (!paid) assert.deepEqual(w.localStorage.all(), init);
      if (paid) got++; else no++;
    }
    assert.ok(got && no, name);
  }
});

test('站长补偿：猪币、会员、改名、「领过」一起进；没进全就不跟服务器说领过', async () => {
  const fn = { name: 'grants', src: fnOf(ACCT_SRC, 'async function grants(') };
  const init = { 'gz.mepv.v1': COINS, 'gz.shop.v1': '{"own":{}}', 'gz.profile.v1': '{"nick":"旧名"}', 'gz.nick.v1': '旧名', 'gs.nick.v1': '旧名' };
  let got = 0, no = 0;
  for (let spare = 0; spare < 420; spare += 3) {
    const { w, told, ctx } = acct(init, spare, fn);
    await ctx.go([{ id: 'g1', n: 3000, vip: 7, nick: '新名字', why: '测试' }]);
    if (coins(w) === 8000) {
      got++;
      assert.ok(J(w.ls.get('gz.shop.v1'), {}).vip > 1e12); assert.equal(w.ls.get('gz.nick.v1'), '新名字'); assert.equal(w.ls.get('gs.nick.v1'), '新名字');
      assert.deepEqual(J(w.ls.get('gzacct.granted')), ['g1']); assert.deepEqual(J(w.ls.get('gz.acct.v1')).gr, ['g1']); assert.ok(told.includes('ackg1'));
    } else { no++; assert.deepEqual(w.localStorage.all(), Object.fromEntries(Object.entries(init).sort()), '剩 ' + spare); assert.deepEqual(told, ['满']); }
  }
  assert.ok(got && no);
});

test('账号设密码那 2,000 带过来：猪币和「给过」同进同退', () => {
  const fn = { name: 'keepPw', src: fnOf(ACCT_SRC, 'function keepPw(') };
  const from = { 'gz.acct.v1.pw': '123', 'gz.mepv.v1': JSON.stringify({ coins: 1, led: [{ t: 2, why: '设置密码', n: 2000 }] }) };
  for (let spare = 0; spare < 120; spare++) {
    const { w, ctx } = acct({ 'gz.mepv.v1': COINS }, spare, fn);
    const ok = ctx.go(from);
    assert.equal(coins(w) === 7000, ok); assert.equal(w.ls.get('gz.acct.v1.pw') === '123', ok);
  }
});

test('发奖励不再各写各的退回办法', () => {
  for (const f of ['gongzhu-id-pv.js', 'gongzhu-new-pv.js', 'gongzhu-me-pv.js', 'gongzhu-acct-pv.js']) assert.match(src(f), /GZSave\.tx\(/, f);
});
