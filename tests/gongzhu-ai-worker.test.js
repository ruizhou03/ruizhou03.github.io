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
