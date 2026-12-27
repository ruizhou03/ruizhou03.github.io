// 拱猪：关掉背景音乐以后，静下来就一直静着（2026-12-27 刁钻测试第四十四轮：0.9 秒后把音乐总线抬回来，还没散的尾音又冒出来一截）
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load() {
  let now = 0, timers = [], id = 0;
  const param = (v) => ({ value: v, setValueAtTime(x) { this.value = x; }, exponentialRampToValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, setTargetAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
  const node = (kind) => {
    const n = { kind, out: new Set(), connect(d) { this.out.add(d); return d; }, disconnect() { this.out.clear(); }, start() { sources.push(this); }, stop() {} };
    for (const k of ['gain', 'frequency', 'Q', 'detune', 'delayTime', 'threshold', 'knee', 'ratio', 'attack', 'release', 'playbackRate']) n[k] = param(1);
    return n;
  };
  const sources = [], dest = node('dest');
  function AudioContext() {
    const c = { state: 'running', sampleRate: 8000, destination: dest, stuck: null, dead: false,
      suspend: () => { if (c.dead) return new Promise(() => {}); c.state = 'suspended'; return Promise.resolve(); },
      resume: () => { if (c.state === 'closed') return Promise.reject(new Error('closed')); if (c.state !== 'running') { c.state = 'running'; c.stuck = null; } return Promise.resolve(); },
      close: () => { c.state = 'closed'; return Promise.resolve(); }, createBuffer: (ch, n) => ({ getChannelData: () => new Float32Array(n) }) };
    Object.defineProperty(c, 'currentTime', { get: () => (c.stuck != null ? c.stuck : now / 1000) });
    for (const k of ['Gain', 'Oscillator', 'BufferSource', 'BiquadFilter', 'Delay', 'DynamicsCompressor', 'WaveShaper', 'StereoPanner', 'Convolver']) c['create' + k] = () => node(k);
    ctxs.push(c);
    return c;
  }
  const ctxs = [], on = {};
  const set = (f, ms, every) => { timers.push({ id: ++id, at: now + (ms || 0), f, every }); return id; };
  const clear = (x) => { timers = timers.filter((t) => t.id !== x); };
  const document = { hidden: false, addEventListener: (k, f) => { on[k] = f; } };
  const window = { AudioContext, addEventListener() {} };
  const store = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/games/gongzhu-audio.js'), 'utf8'), {
    window, document, navigator: {}, localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    setTimeout: (f, ms) => set(f, ms), clearTimeout: clear, setInterval: (f, ms) => set(f, ms, ms), clearInterval: clear, Math, Float32Array, Promise, console, performance: { now: () => now },
  });
  const run = (ms) => {
    for (const end = now + ms; ;) {
      const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!t) { now = end; return; }
      now = Math.max(now, t.at);
      if (t.every) t.at = now + t.every; else clear(t.id);
      t.f();
    }
  };
  // 还接不接得到喇叭
  const heard = (n, seen = new Set()) => {
    if (n === dest) return true;
    if (seen.has(n)) return false;
    seen.add(n);
    return [...(n.out || [])].some((d) => heard(d, seen));
  };
  // 直接接喇叭的那一个是解锁用的空白声音，不算
  return { A: window.GongzhuAudio, ctxs, document, seen: () => on.visibilitychange(), tap: () => on.click(), run, sources, heard: (s) => !s.out.has(dest) && heard(s) };
}

test('关掉背景音乐：已经排好的音一个都不会再响出来', () => {
  const g = load();
  g.tap(); g.run(3000);
  assert.ok(g.sources.length > 20, '音乐响起来了');
  assert.ok(g.sources.some((s) => g.heard(s)));
  g.A.set('music', false);
  g.run(900);
  assert.strictEqual(g.sources.filter((s) => g.heard(s)).length, 0);
  const n = g.sources.length;
  g.run(5000);
  assert.strictEqual(g.sources.length, n);
  assert.strictEqual(g.sources.filter((s) => g.heard(s)).length, 0);
});

test('关了再打开：新排的音听得见，旧的不会叠上来', () => {
  const g = load();
  g.tap(); g.run(3000);
  g.A.set('music', false); g.run(120);
  const old = g.sources.slice();
  g.A.set('music', true); g.run(2000);
  assert.ok(g.sources.length > old.length);
  assert.ok(g.sources.slice(old.length).filter((s) => g.heard(s)).length > 20);
  assert.strictEqual(old.filter((s) => g.heard(s)).length, 0);
});

// 2026-12-27 刁钻测试第五十二轮：iPhone 上接电话、切出去、别的 App 抢了声音以后，状态还写着 running，钟却不走了
const settle = () => new Promise((r) => setImmediate(r));
test('声音的钟停了：停一下再开，音乐接着响', async () => {
  const g = load();
  g.tap(); g.run(3000);
  const c = g.ctxs[0];
  c.stuck = c.currentTime;
  for (let i = 0; i < 4; i++) { g.run(500); await settle(); }
  assert.strictEqual(c.stuck, null);
  const n = g.sources.length;
  g.run(1000);
  assert.ok(g.sources.length > n);
  assert.strictEqual(g.ctxs.length, 1);
});
test('叫不醒的（停死、被系统关掉）：扔掉重建，再点一下就有声', async () => {
  for (const kill of [(c) => { c.stuck = c.currentTime; c.dead = true; }, (c) => { c.state = 'closed'; }]) {
    const g = load();
    g.tap(); g.run(3000);
    kill(g.ctxs[0]);
    for (let i = 0; i < 6; i++) { g.run(500); await settle(); }
    g.tap(); g.run(200); g.tap();
    const n = g.sources.length;
    g.run(2000);
    assert.strictEqual(g.ctxs.length, 2);
    assert.ok(g.sources.slice(n).filter((s) => g.heard(s)).length > 10);
  }
});
test('切到后台就停，音效叫不醒它；回来接着放', async () => {
  const g = load();
  g.tap(); g.run(3000);
  g.document.hidden = true; g.seen(); await settle();
  assert.strictEqual(g.ctxs[0].state, 'suspended');
  g.A.sfx('turn'); g.run(500); await settle();
  assert.strictEqual(g.ctxs[0].state, 'suspended');
  g.document.hidden = false; g.seen(); await settle();
  assert.strictEqual(g.ctxs[0].state, 'running');
});
