/* 拱猪 AI 后台线程：搜索类 AI 每步几十毫秒，放这里免得卡住动画。
 * 出牌 { id, round, seat, tier, seed } → { id, card }
 * 亮牌 { id, kind: 'expose', round, seat, tier, seed } → { id, cards }
 * tier 除了三档，还有对家组队的 teamEasy / teamNormal / teamHard（见 gongzhu-ai.js） */
importScripts('/assets/js/games/gongzhu-rules.js' + self.location.search, '/assets/js/games/gongzhu-ai.js' + self.location.search);

let netLoaded = false, v2Loaded = false, teamLoaded = false;
function loadNets(tier) {
  if ((tier === 'normal' || tier === 'teamNormal') && !netLoaded) {
    try { importScripts('/assets/js/games/gongzhu-dmc.js' + self.location.search); } catch (_) { /* 退回 counting */ }
    netLoaded = true;
  }
  // 高手：v2 网络权重（1.5MB，只在高手档才下；出牌筛牌和亮牌都用）；下不来就退回原来的纯搜索 / 模拟亮牌
  if ((tier === 'hard' || tier === 'hardFull') && !v2Loaded) {
    try { importScripts('/assets/js/games/gongzhu-v2net.js' + self.location.search); } catch (_) { /* 退回原高手 */ }
    v2Loaded = true;
  }
  // 组队高手：专门练的网络（0.9MB）；下不来就退回原来的搜索
  if (tier === 'teamHard' && !teamLoaded) {
    try { importScripts('/assets/js/games/gongzhu-teamnet.js' + self.location.search); } catch (_) { /* 退回原来的组队高手 */ }
    teamLoaded = true;
  }
}
self.onmessage = function (e) {
  const { id, kind, round, seat, tier, seed } = e.data;
  /* 预热（2026-12-13，国内开局卡）：主菜单停着、或刚点开局发牌时就先把这一档的网络下好，
   * 不再等到机器人第一次出牌才同步下 1.5MB（国内要卡十几秒）。不回消息 */
  if (kind === 'warm') { (e.data.tiers || [tier]).forEach(loadNets); return; }
  loadNets(tier);
  const rng = GongzhuRules.makeRng(seed);
  if (kind === 'expose') { self.postMessage({ id, cards: GongzhuAI.exposerForTier(tier)(round, seat, rng) }); return; }
  const card = GongzhuAI.policyForTier(tier)(round, seat, rng);
  self.postMessage({ id, card });
};
