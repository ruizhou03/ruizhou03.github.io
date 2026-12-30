/* 没送到怎么重发（gongzhu-net.js 的 AGAIN 表 + resend）：一直没网时，每一种在第几毫秒发、发到什么时候算了。
 * 钟是假的：等多久都立刻走完。改了表上的数，这里跟着改。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page() {
  let now = 0, id = 0;
  const timers = new Map(), store = new Map(), sent = [];
  const w = {
    location: { hostname: 'x', search: '', href: 'https://x/' }, navigator: { onLine: true }, URL, URLSearchParams, AbortController, console,
    performance: { now: () => now }, Date: { now: () => now },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    addEventListener() {}, setTimeout: (f, ms) => { timers.set(++id, { f, at: now + (ms || 0) }); return id; }, clearTimeout: (i) => timers.delete(i),
    fetch: async (u, o) => { const q = new URLSearchParams(u.split('?')[1]); sent.push({ at: now, action: q.get('action'), body: o && o.body && JSON.parse(o.body) }); return w.reply(q); },
    reply: () => { throw new Error('没网'); },
  };
  w.window = w;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/games/gongzhu-net.js'), 'utf8'), w);
  // 把钟往前拨，直到没有要等的了（或到了 end）
  w.run = async (end) => {
    for (;;) {
      for (let i = 0; i < 40; i++) await null;
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) return;
      timers.delete(next[0]); now = Math.max(now, next[1].at); next[1].f();
    }
  };
  w.sent = sent; w.now = () => now;
  return w;
}
const offline = () => Object.assign(new Error('x'), { net: true });
async function when(how, still, err) {
  const w = page(), at = [];
  let end = '一直发';
  w.GongzhuNet.resend(how, async () => { at.push(w.now()); throw (err || offline)(); }, still && ((wait) => still(wait, w.now()))).catch((e) => { end = e.again ? '重发过' : '没重发'; });
  await w.run(how === 'dev' ? 21000 : 1e7);
  return { at, end };
}

test('一直没网：每一种隔多久发一次、发到什么时候算了', async () => {
  const at = async (how) => (await when(how)).at;
  assert.deepStrictEqual(await at('enter'), [0, 600, 1800, 4200, 6600], '8 秒内');
  assert.deepStrictEqual(await at('act'), [0, 600, 1800, 4200, 6600, 9000, 11400, 13800], '15 秒内');
  assert.deepStrictEqual(await at('emote'), [0, 800, 2800]);
  assert.deepStrictEqual(await at('face'), [0, 2500, 7500]);
  assert.deepStrictEqual(await at('dev'), [0, 5000, 10000, 15000, 20000], '一直到送到');
  const home = await at('home'), leave = await at('leave');
  assert.strictEqual(home.length, 10); assert.ok(home[9] > 45000 && home[9] < 70000, '约一分钟');
  assert.strictEqual(leave.length, 20); assert.strictEqual(leave[19] - leave[18], 20000);
});
test('服务器明说不行的不重发；「太快了」只有没人盯着的事才等一会儿再发', async () => {
  const no = () => Object.assign(new Error('x'), { status: 409, error: 'host_only' }), fast = () => Object.assign(new Error('x'), { status: 429 }), down = () => Object.assign(new Error('x'), { status: 503 });
  for (const how of ['enter', 'act', 'emote', 'face', 'dev', 'home', 'leave']) {
    assert.deepStrictEqual(await when(how, null, no), { at: [0], end: '没重发' }, how);
    assert.strictEqual((await when(how, null, fast)).at.length > 1, ['face', 'home', 'leave'].includes(how), how + ' 429');
    assert.ok((await when(how, null, down)).at.length > 1, how + ' 服务器正在重启');
  }
});
test('没意义了就不发：等之前问一次，等完了再问一次', async () => {
  assert.deepStrictEqual(await when('act', (wait, now) => now + wait <= 2000), { at: [0, 600, 1800], end: '重发过' }, '只在这一步的时限里');
  assert.deepStrictEqual(await when('act', (wait) => wait > 0), { at: [0], end: '没重发' }, '等的时候牌局走过去了');
  const w = page();
  let got = null;
  w.GongzhuNet.resend('act', async () => { throw offline(); }, (wait) => { if (!wait) throw Object.assign(new Error('stale'), { error: 'stale' }); return true; }).catch((e) => { got = e.error; });
  await w.run(1e6);
  assert.strictEqual(got, 'stale', '自己说清楚为什么不发');
});
test('手机自己说没网：进房当场告诉玩家，不转圈干等', async () => {
  const w = page(); w.navigator.onLine = false;
  let err = 0;
  w.GongzhuNet.join('1234', '', 'play').catch(() => { err++; });
  await w.run(1e6);
  assert.strictEqual(err, 1); assert.strictEqual(w.sent.filter((x) => x.action === 'join').length, 1);
});
test('「离开」：没送到的留着，送到了、或者房间早没了才划掉；又进了同一间就作废', async () => {
  const left = (w) => JSON.parse(w.localStorage.getItem('gongzhu.leaves.v1') || '[]').length, n = (w) => w.sent.filter((x) => x.action === 'leave').length;
  const w = page(); w.GongzhuNet.leave('1234', 't1', 7, 'p2');
  await w.run(1e7);
  assert.strictEqual(n(w), 20); assert.strictEqual(left(w), 1, '还没送到：下次打开接着补');
  assert.deepStrictEqual(w.sent.find((x) => x.action === 'leave').body, { code: '1234', v: 7, heir: 'p2' });
  const ok = page(); ok.reply = () => ({ ok: true, status: 200, json: async () => ({}) }); ok.GongzhuNet.leave('1234', 't1');
  await ok.run(1e7);
  assert.deepStrictEqual([n(ok), left(ok)], [1, 0]);
  const gone = page(); gone.reply = () => ({ ok: false, status: 404, json: async () => ({ error: 'room_not_found' }) }); gone.GongzhuNet.leave('1234', 't1');
  await gone.run(1e7);
  assert.deepStrictEqual([n(gone), left(gone)], [1, 0]);
  const back = page(); back.GongzhuNet.leave('1234', 't1');
  await back.run(100); back.GongzhuNet.writeSession({ code: '1234', token: 't2' });
  await back.run(1e7);
  assert.deepStrictEqual([n(back), left(back)], [1, 0], '凭旧的补发会把刚坐回去的自己踢走');
});
