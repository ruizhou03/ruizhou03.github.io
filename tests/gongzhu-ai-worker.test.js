// 机器人的后台线程：网络权重第一次没下成，下一局开头再下一次，下成了就换回原来的机器人
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '../assets/js/games/');
const R = require(DIR + 'gongzhu-rules.js');

function boot() {
  const net = { down: true, asked: 0 }, out = [];
  let now = 1000;
  const box = { console, atob, performance: { now: () => now }, location: { search: '' }, postMessage: (m) => out.push(m) };
  box.self = box;
  box.importScripts = (...urls) => urls.forEach((u) => {
    const f = u.split('/').pop();
    if (f === 'gongzhu-dmc.js') { net.asked++; if (net.down) throw new Error('NetworkError'); }
    vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), box);
  });
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(DIR + 'gongzhu-ai-worker.js', 'utf8'), box);
  const say = (data) => box.onmessage({ data });
  return { net, out, box, say, wait: (ms) => { now += ms; } };
}

test('网络权重没下成：下一局开头再下，下成了换回原来的机器人', () => {
  const { net, out, box, say, wait } = boot();
  const hands = R.deal(R.makeRng(7)), st = R.roundStart(null, hands, true, -1);
  const round = R.createRound(hands, st.leader, st.mustLead, R.normalizeRules({}));
  const ask = () => { say({ id: 1, round, seat: round.turn, tier: 'normal', seed: 3 }); return out.pop().card; };
  const warm = () => say({ kind: 'warm', tiers: ['normal'] });

  warm();
  assert.ok(R.legalFor(round, round.turn).includes(ask()), '没有网络也照样出牌');
  ask(); ask();
  assert.equal(net.asked, 1, '一局当中不重下，免得出牌时干等');
  warm();
  assert.equal(net.asked, 1, '刚失败过：先不连着试');

  net.down = false; wait(60000);
  warm();
  assert.equal(net.asked, 2);
  assert.equal(ask(), box.GongzhuAI.TIERS.normal()(round, round.turn, box.GongzhuRules.makeRng(3)), '换回用网络的那个');
  warm(); wait(60000); warm();
  assert.equal(net.asked, 2, '下好了就不再下');
});

// 大师的帮手：同一步分给几条线程各猜各的，合起来挑；帮手没回话也照样出牌
for (const tier of ['teamMaster', 'master']) test('大师：有帮手就分着猜，合起来挑；帮手不回话也按时出牌 ' + tier, () => {
  const { out, box, say } = boot(), timers = [];
  box.setTimeout = (f) => timers.push(f); box.clearTimeout = () => {};
  const mk = () => { const p = { sent: [], postMessage: (m) => p.sent.push(m) }; return p; };
  const inside = mk(), toMate = mk();                       // inside = 帮手那头，toMate = 主线程那头
  box.onmessage({ data: { kind: 'join', tier }, ports: [inside] });
  assert.deepEqual(JSON.parse(JSON.stringify(inside.sent)), [{ n: 0 }], '帮手备好了说一声');
  box.onmessage({ data: { kind: 'crew', tier }, ports: [toMate] });
  toMate.onmessage({ data: { n: 0 } });

  const AI = box.GongzhuAI, r = R.createRound(R.deal(R.makeRng(11)), 0, false, R.normalizeRules({})), g = R.makeRng(5);
  while (r.trickNo < 4) R.playCard(r, r.turn, AI.TIERS.teamEasy()(r, r.turn, g));
  while (R.legalFor(r, r.turn).length < 3) R.playCard(r, r.turn, AI.TIERS.teamEasy()(r, r.turn, g));
  const seat = r.turn, legal = R.legalFor(r, seat), ask = (id) => say({ id, round: r, seat, tier, seed: 9 });

  out.length = 0; ask(1);
  const job = toMate.sent.pop();
  assert.equal(job.k, 2); assert.ok(legal.includes(job.card));
  assert.equal(out.length, 0, '等帮手');
  inside.onmessage({ data: job });                          // 帮手真的算一份
  const back = inside.sent.pop();
  assert.equal(back.n, job.n);
  assert.ok(Math.max(...legal.map((_, i) => back.part.sum[3 * i + 2])) >= 24, '帮手也猜了一批');
  toMate.onmessage({ data: back });
  assert.equal(out.length, 1); assert.equal(out[0].id, 1); assert.ok(legal.includes(out[0].card));

  out.length = 0; timers.length = 0; ask(2);                // 这回帮手不回话
  assert.equal(out.length, 0);
  timers.forEach((f) => f());
  assert.equal(out.length, 1); assert.ok(legal.includes(out[0].card));
  const sent = toMate.sent.length; ask(3);
  assert.equal(toMate.sent.length, sent, '上一步还没回话的先不派活');
  assert.equal(out.length, 2);
});

test('组队大师：几份推演合起来挑，够好才换', () => {
  const { box } = boot();
  box.onmessage({ data: { kind: 'warm', tiers: ['teamMaster'] } });
  const { pick } = box.GongzhuAI.TIERS.teamMaster().roll;
  const part = (m, plain) => ({ cards: [5, 7, 9], b: 0, plain: [false, plain, false], sum: [0, 0, 0].concat(...m.map((x) => [x * 64, 64 * (x * x + 400), 64])) });
  assert.equal(pick(5, [part([4, 1], false)]), 7, '多赚 4 分、超过 1 倍误差：换');
  assert.equal(pick(5, [part([2, 1], false)]), 5, '不到 1 倍误差：不换');
  assert.equal(pick(5, [part([2, 1], false), part([4, -9], false)]), 7, '两份合起来误差小了：换');
  assert.equal(pick(5, [part([15, 1], true)]), 5, '一眼就该做的事不照做，要多赚 20 分');
  assert.equal(pick(5, [null]), 5);
});

test('红桃 200 分制：只在选了大师时下它自己的网络，经典、组队各下各的', () => {
  for (const [tiers, heart, want] of [[['teamMaster'], true, ['team']], [['master'], true, ['classic']], [['master', 'teamMaster'], false, []], [['teamHard'], true, []]]) {
    const { box } = boot();
    box.onmessage({ data: { kind: 'warm', tiers, heart } });
    assert.deepEqual(Object.keys(box.GONGZHU_HEART_NET || {}), want);
    assert.equal(!!box.GONGZHU_HEART, want.length > 0);
  }
});
