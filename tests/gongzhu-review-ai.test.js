// 复盘的后台线程：页面是换新版之前打开的、一直没关，点「复盘」时要到的是新的算法文件，旧页面的问法也要答得出来
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '../assets/js/games/');
const R = require(DIR + 'gongzhu-rules.js');
const AI = require(DIR + 'gongzhu-ai.js');

function boot() {
  const out = [], box = { console, atob, performance, WebAssembly, location: { search: '' }, postMessage: (m) => out.push(m) };
  box.self = box;
  box.importScripts = (...urls) => urls.forEach((u) => vm.runInContext(fs.readFileSync(DIR + u.split('/').pop(), 'utf8'), box));
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(DIR + 'gongzhu-review-ai.js', 'utf8'), box);
  return (data) => { out.length = 0; box.onmessage({ data }); return JSON.parse(JSON.stringify(out)); };
}
// 乱出一局：每家都随便出，总有几手可惜的
function played(seed, team = false) {
  const rng = R.makeRng(seed), hands = R.deal(rng), st = R.roundStart(null, hands, true, -1), r = R.createRound(hands, st.leader, st.mustLead, R.normalizeRules({}));
  const plays = [], bot = AI.policyForTier('easy');
  while (!R.isRoundOver(r)) { const s = r.turn, l = R.legalFor(r, s), c = s ? bot(r, s, rng) : l[Math.floor(rng() * l.length)]; plays.push([s, c]); R.playCard(r, s, c); }
  return { plays, exposed: [], leader: st.leader, mustLead: st.mustLead, rules: r.rules, team, auto: [] };
}

test('复盘的后台线程：两种旧页面的问法，答的和现在的问法一样', () => {
  const m = played(5), ts = [3, 7, 11], say = boot(), now = ts.map((t, i) => say(i ? { t } : { m, t })[0]);
  assert.deepEqual(now.map((x) => x.at), ts, '现在的问法：一次问一轮');

  const all = boot()(m);
  assert.deepEqual(all.pop(), { done: true }, '最早的问法：整局送来，算完说一声');
  assert.deepEqual(all.map((x) => x.at), Array.from({ length: 13 }, (_, t) => t));
  assert.ok(all.some((x) => x.hit), '这一局总该有几手可惜的');
  assert.deepEqual(ts.map((t) => all[t]), now);

  assert.deepEqual(boot()(Object.assign({ part: [0, 4] }, m)), now.concat({ done: true }), '第二种问法：几个线程轮流领，这是四个里的第一个');
});

test('组队：差了一百多分、变压器翻的是对方的分，也要写出差在哪（2026-12-27 刁钻测试第六十轮：原来差得越多越常空着）', () => {
  const [{ hit }] = boot()({ m: played(2002, true), t: 8 });
  assert.ok(hit && hit.gain > 100, '第 9 轮有一手差一百多分');
  assert.equal(hit.why && hit.why.k, 'dbl');
  assert.ok(hit.why.a - hit.why.b > 0.3, '打更好的那张，吃到变压器的机会少一大截');
});
