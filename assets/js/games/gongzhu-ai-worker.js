/* 拱猪 AI 后台线程：搜索类 AI 每步几十毫秒，放这里免得卡住动画。
 * 出牌 { id, round, seat, tier, seed } → { id, card }
 * 亮牌 { id, kind: 'expose', round, seat, tier, seed } → { id, cards }
 * tier 除了四档，还有对家组队的 teamEasy / teamNormal / teamHard / teamMaster（见 gongzhu-ai.js） */
importScripts('/assets/js/games/gongzhu-rules.js' + self.location.search, '/assets/js/games/gongzhu-ai.js' + self.location.search);

// 每一档要用的网络权重。高手、大师 1.5MB，组队高手 0.9MB（出牌），组队大师再加 1.5MB（猜牌），只在用得上的档才下；下不来就退回不用网络的算法（弱不少）
const FILE = { normal: 'gongzhu-dmc.js', teamNormal: 'gongzhu-dmc.js', hard: 'gongzhu-v2net.js', master: 'gongzhu-v2net.js', hardFull: 'gongzhu-v2net.js', teamHard: 'gongzhu-teamnet.js', teamMaster: ['gongzhu-teamnet.js', 'gongzhu-teambel.js'] };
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
self.onmessage = function (e) {
  const { id, kind, round, seat, tier, seed } = e.data;
  /* 预热（2026-12-13，国内开局卡）：主菜单停着、或刚点开局发牌时就先把这一档的网络下好，
   * 不再等到机器人第一次出牌才同步下 1.5MB（国内要卡十几秒）。每一局开头也来一次，顺便补上回没下成的。不回消息 */
  if (kind === 'warm') { new Set([].concat(...(e.data.tiers || [tier]).map((t) => FILE[t]), Object.keys(got))).forEach((f) => loadNet(f, true)); return; }
  [].concat(FILE[tier]).forEach((f) => loadNet(f));
  const rng = GongzhuRules.makeRng(seed);
  if (kind === 'expose') { self.postMessage({ id, cards: bot('EXPOSERS', tier)(round, seat, rng) }); return; }
  const card = bot('TIERS', tier)(round, seat, rng);
  self.postMessage({ id, card });
};
