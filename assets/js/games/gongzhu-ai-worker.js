/* 拱猪 AI 后台线程：搜索类 AI 每步几十毫秒，放这里免得卡住动画。
 * 出牌 { id, round, seat, tier, seed } → { id, card }
 * 亮牌 { id, kind: 'expose', round, seat, tier, seed } → { id, cards }
 * 大师（经典、组队）要猜手牌往后推演，猜得越多越准：手机、电脑有富余的核就多开几条同样的线程当「帮手」（页面开的，见 gongzhu.js 的 crew），
 *   { kind: 'join', tier } + 端口 = 你是这一档的帮手，备好了在端口上回一句 0；{ kind: 'crew', tier } + 端口 = 这一档你多了一个帮手。同一步各猜各的，最后合起来挑
 * tier 除了四档，还有对家组队的 teamEasy / teamNormal / teamHard / teamMaster（见 gongzhu-ai.js） */
importScripts('/assets/js/games/gongzhu-rules.js' + self.location.search, '/assets/js/games/gongzhu-ai.js' + self.location.search);

// 每一档要用的网络权重。高手 1.5MB，经典大师再加 1.8MB（出牌 + 猜牌；原来那份明牌时还要用），组队高手 0.9MB（出牌），组队大师再加 1.3MB（自己的出牌 + 猜牌；明牌还用组队高手那份），只在用得上的档才下；下不来就退回不用网络的算法（弱不少）
const FILE = { normal: 'gongzhu-dmc.js', teamNormal: 'gongzhu-dmc.js', hard: 'gongzhu-v2net.js', master: ['gongzhu-v2net.js', 'gongzhu-classicnet.js'], hardFull: 'gongzhu-v2net.js', teamHard: 'gongzhu-teamnet.js', teamMaster: ['gongzhu-teamnet.js', 'gongzhu-teammaster.js'] };
// 红桃按 200 分制时，两个大师往后推演要用的程序（160KB）+ 专门按这种分练的出牌、猜牌网络（各 2.2MB，压缩后 1.6MB，2026-12-30）；选了这条规则才下
const HEART = { master: ['gongzhu-heart.js', 'gongzhu-heart-classic.js'], teamMaster: ['gongzhu-heart.js', 'gongzhu-heart-team.js'] };
const needHeart = (round, tier) => (round && round.rules.hearts === 'classic' && HEART[tier]) || [];
const got = {};   // 文件 → true = 下好了；数字 = 没下成的时刻
let bots = {};    // 配好的机器人
/* 没下成的不是就此算了：每一局开头（again）再下一次。以前断过一下网，到关掉页面为止都是退下来的笨机器人（2026-12-26 刁钻测试第二十九轮）。
 * 只在开局时补：下文件时整条线程都在等，出牌出到一半去下，网不好会让人干等 */
function loadNet(file, again) {
  if (!file || got[file] === true || (got[file] && !(again && performance.now() - got[file] > 20000))) return;
  try {
    importScripts('/assets/js/games/' + file + self.location.search);
    got[file] = true; bots = {};   // 之前没有网络时配的那几个不要了
  } catch (_) { got[file] = performance.now(); }
}
function bot(kind, tier) {
  const set = GongzhuAI[kind], k = kind + tier;
  return bots[k] || (bots[k] = (set[tier] || set.normal)());
}
const LEAST = 256, MOST = 1024, CREW_WAIT = 150;
let crew = [], asked = 0;
const share = (n, k) => Math.ceil(n / k / 8) * 8;
function join(port, tier) {
  const file = tier === 'master' ? ['gongzhu-classicnet.js'] : [].concat(FILE.teamMaster);
  port.onmessage = ({ data: { n, round, seat, card, seed, k } }) => {
    needHeart(round, tier).forEach((f) => loadNet(f));
    const b = bot('TIERS', tier);
    port.postMessage({ n, part: b.roll ? b.roll.run(round, seat, card, GongzhuRules.makeRng(seed), share(LEAST, k), share(MOST, k), 800) : null });
  };
  file.forEach((f) => loadNet(f));
  if (file.every((f) => got[f] === true) && bot('TIERS', tier).roll) port.postMessage({ n: 0 });
}
function enlist(port, tier) {
  const mate = { port, tier, ready: false, busy: false, got: null };
  port.onmessage = ({ data }) => { mate.ready = true; mate.busy = false; if (mate.got) mate.got(data); };
  crew.push(mate);
}
// 帮手都备好了才分；自己猜完，帮手最多再等 0.15 秒，没回来的不等了
const free = (tier) => crew.filter((m) => m.tier === tier && m.ready && !m.busy);
function together(id, b, tier, round, seat, rng) {
  const p = b.plan(round, seat, rng);
  if (p.from === undefined) return self.postMessage({ id, card: p.card });
  const mates = free(tier), k = mates.length + 1, n = ++asked, parts = [];
  let left = mates.length, t = 0;
  const done = () => { clearTimeout(t); mates.forEach((m) => { m.got = null; }); self.postMessage({ id, card: b.roll.pick(p.from, parts) }); };
  mates.forEach((m) => {
    m.busy = true;
    m.got = (data) => { if (data.n !== n) return; parts.push(data.part); if (!--left) done(); };
    m.port.postMessage({ n, round, seat, card: p.from, seed: rng() * 4294967296 >>> 0, k });
  });
  parts.push(b.roll.run(round, seat, p.from, rng, share(LEAST, k), share(MOST, k), 800));
  if (left) t = setTimeout(done, CREW_WAIT); else done();
}
self.onmessage = function (e) {
  const { id, kind, round, seat, tier, seed } = e.data;
  if (kind === 'join') { join(e.ports[0], tier || 'teamMaster'); return; }
  if (kind === 'crew') { enlist(e.ports[0], tier || 'teamMaster'); return; }
  /* 预热（2026-12-13，国内开局卡）：主菜单停着、或刚点开局发牌时就先把这一档的网络下好，
   * 不再等到机器人第一次出牌才同步下 1.5MB（国内要卡十几秒）。每一局开头也来一次，顺便补上回没下成的。不回消息 */
  if (kind === 'warm') { new Set([].concat(...(e.data.tiers || [tier]).map((t) => FILE[t]), Object.keys(got), ...(e.data.heart ? e.data.tiers.map((t) => HEART[t] || []) : []))).forEach((f) => loadNet(f, true)); return; }
  [].concat(FILE[tier], needHeart(round, tier)).forEach((f) => loadNet(f));
  const rng = GongzhuRules.makeRng(seed);
  if (kind === 'expose') { self.postMessage({ id, cards: bot('EXPOSERS', tier)(round, seat, rng) }); return; }
  const b = bot('TIERS', tier);
  if (b.roll && free(tier).length) { together(id, b, tier, round, seat, rng); return; }
  const card = b(round, seat, rng);
  self.postMessage({ id, card });
};
