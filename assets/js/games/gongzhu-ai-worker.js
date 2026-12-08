/* 拱猪 AI 后台线程：搜索类 AI 每步几十毫秒，放这里免得卡住动画。
 * 出牌 { id, round, seat, tier, seed } → { id, card }
 * 亮牌 { id, kind: 'expose', round, seat, tier, seed } → { id, cards } */
importScripts('/assets/js/games/gongzhu-rules.js' + self.location.search, '/assets/js/games/gongzhu-ai.js' + self.location.search);

let netLoaded = false, v2Loaded = false;
self.onmessage = function (e) {
  const { id, kind, round, seat, tier, seed } = e.data;
  if (tier === 'normal' && !netLoaded) {
    try { importScripts('/assets/js/games/gongzhu-dmc.js' + self.location.search); } catch (_) { /* 退回 counting */ }
    netLoaded = true;
  }
  // 高手：v2 网络权重（1.5MB，只在高手档才下）；下不来就退回原来的纯搜索
  if (tier === 'hard' && kind !== 'expose' && !v2Loaded) {
    try { importScripts('/assets/js/games/gongzhu-v2net.js' + self.location.search); } catch (_) { /* 退回原高手 */ }
    v2Loaded = true;
  }
  const rng = GongzhuRules.makeRng(seed);
  if (kind === 'expose') { self.postMessage({ id, cards: GongzhuAI.exposerForTier(tier)(round, seat, rng) }); return; }
  const card = GongzhuAI.policyForTier(tier)(round, seat, rng);
  self.postMessage({ id, card });
};
