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
  const m = played(8), ts = [3, 7, 11], say = boot(), now = ts.map((t, i) => say(i ? { t } : { m, t })[0]);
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

test('红桃、猪、羊、变压器各变了几分，加起来正好是总数，差的都过门槛（2026-12-29 用户：「把所有的分都给列出来，这样更贴合分数」「可以稍微再放宽松一些」）', () => {
  let n = 0;
  for (const [seed, team] of [[2002, true], [2005, true], [8, false], [9, false]]) for (const { hit } of boot()(played(seed, team))) {
    if (!hit || hit.t < 0) continue;
    n++;
    assert.deepEqual(Object.keys(hit.items), ['red', 'pig', 'sheep', 'dbl']);
    assert.ok(Math.abs(Object.values(hit.items).reduce((q, [a, b]) => q + b - a, 0) - hit.gain) < 1e-6, '第 ' + (hit.t + 1) + ' 轮');
    assert.ok(hit.gain >= (team ? 60 : 30) * 0.85, '第 ' + (hit.t + 1) + ' 轮只差 ' + hit.gain);
  }
  assert.ok(n >= 3, '至少核对到几处');
});

test('全红在望时差上千分的大错，也要写出差在哪（2026-12-27 刁钻测试第六十四轮：门槛跟着差的分涨，机会差了一半还被当成「一点点」）', () => {
  // 队友收齐了 13 张红桃，还吃了羊和猪；第 10 轮稳是他的，我攥着变压器没给
  const plays = [[1, 0], [2, 4], [3, 12], [0, 6], [3, 15], [0, 20], [1, 16], [2, 24], [2, 43], [3, 46], [0, 50], [1, 45], [0, 8], [1, 5], [2, 1], [3, 3], [0, 9], [1, 22], [2, 10], [3, 2], [2, 25], [3, 21], [0, 35], [1, 23], [2, 19], [3, 13], [0, 27], [1, 14], [2, 18], [3, 11], [0, 39], [1, 42], [2, 17], [3, 30], [0, 51], [1, 31], [2, 7], [3, 44], [0, 26], [1, 32], [2, 49], [3, 48], [0, 40], [1, 41], [2, 34], [3, 33], [0, 38], [1, 29], [0, 47], [1, 37], [2, 36], [3, 28]];
  const [{ hit }] = boot()({ m: { plays, exposed: [[35, 0], [47, 0], [10, 2]], leader: 1, mustLead: 0, rules: R.normalizeRules({}), team: true, auto: [] }, t: 9 });
  assert.ok(hit && hit.best === R.DOUBLER && hit.gain > 800);
  assert.equal(hit.why && hit.why.k, 'dbl');
  assert.ok(hit.why.b - hit.why.a > 0.3);
});

test('明牌：一手能全红的牌没明 ♥A，要写出全红的概率（2026-12-27 刁钻测试第六十一轮：原来这种差得最多，却什么都不写）', () => {
  const plays = [[0, 0], [1, 4], [2, 5], [3, 11], [3, 6], [0, 1], [1, 9], [2, 3], [1, 43], [2, 46], [3, 48], [0, 45], [3, 8], [0, 26], [1, 12], [2, 2], [1, 17], [2, 15], [3, 16], [0, 23], [0, 25], [1, 18], [2, 14], [3, 22], [0, 19], [1, 10], [2, 7], [3, 20], [3, 39], [0, 24], [1, 42], [2, 47], [2, 41], [3, 50], [0, 21], [1, 44], [3, 29], [0, 31], [1, 30], [2, 28], [0, 13], [1, 49], [2, 35], [3, 33], [0, 32], [1, 36], [2, 37], [3, 27], [2, 40], [3, 38], [0, 34], [1, 51]];
  const [{ hit }] = boot()({ m: { plays, exposed: [[10, 1], [35, 2], [47, 2]], leader: 0, mustLead: 0, rules: R.normalizeRules({}), team: true, auto: [], exMe: true, ex: true }, t: -1 });
  assert.ok(hit && hit.best.includes(R.HEART_ACE), '该明 ♥A');
  assert.ok(hit.eat || hit.all >= 0.4, '写得出原因');
  assert.ok(hit.all > 0.4 && hit.all < 0.8);
});
