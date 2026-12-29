/* 拱猪 · 打完复盘的算法（后台线程，2026-12-24；页面在 gongzhu-review.js，只有点了「复盘」才加载）
 * 从头重放这一局，挨个看我（0 号座）出的每张牌：只按我当时看得到的牌判断（自己的手牌、打过的、明出来的），不拿事后才知道的牌挑刺。
 * 2026-12-26 重做（用户：「复盘整体上很宽容，自己有些步骤挺蠢的也没提示」「应该用最严格、最聪明的网络来衡量，容错缩小一些」）：
 *   从头到尾只用最强的网络——经典是高手筛牌的 v2 网络，组队是组队高手的网络。按当时的局面猜别家手牌，我能出的每一张都放进同一批猜出来的牌里，四家都照这个网络打到底，比平均得分（组队比两队之差）。
 *   先每张打 STEPS[0] 副，明显不如我出的先去掉，剩下的越打越多；最后留一张，差 MIN 分以上、又不是碰巧（SURE 倍误差）才报。
 *   原来是：网络先筛（差 0.06 以上才往下算）→ 用一套简单打法模拟 → 「普通」档再打一遍也同意才报。三关里前两关看走眼的多，别再加回去。
 *   拿 C++ 裁判（每张能出的牌都让四家最强的打到底 160 遍）对过，像真人打的经典 132 局、组队 120 局，旧 → 新：
 *     经典：亏 50 分以上的错说中 37% → 91%，15–50 分的 29% → 71%；说出来的里头真更好 86% → 99%；每局说 0.58 → 1.23 处，说「没错」的局 55% → 28%。
 *     组队（两队之差）：亏 100 分以上的说中 33% → 79%，30–100 分的 13% → 60%；真更好 84% → 99%；每局 0.42 → 1.26 处，说「没错」的局 63% → 23%。
 *     裁判和复盘用的是同一份最强网络，所以说对的比例偏乐观：组队换一份网络（s2-12240k）来算、还用 s3-15608k 当裁判，说对的是 92%。
 *     MIN 从 10 提到 30 只会少说小错，大错说中的几乎一样多：宽不宽松不在这个数，在判得准不准。
 * 2026-12-29 放宽（用户：「有点过于严格了，可以稍微放宽松一些」「前 25% 的大概不提示，底下的都会被提示」）：MIN 10 → 30，明牌 35 → 50、劝别明猪 70 → 100。
 *   拿 46 位真人的 736 局经典试过：按每局亏多少排，前四分之一的人没有提示的局从约一半到约四分之三，全体每局提示 0.96 → 0.50 处；亏 50 分以上的错说中的一样多（54/59）。再往上（40）大错就开始漏了。
 * 网络这部分是一小段 WebAssembly（源码 scripts/gongzhu-review-net.c），和 gongzhu-ai.js 的 v2Eval 算出来一样、快十倍，不然手机上等不起；太旧的浏览器没有 SIMD 就用不带的那份，再不行退回 JS（副数减到四分之一）。
 * 不和出牌用的后台线程共用：正算着点了「下一局」，机器人不用排队等它。
 * 后台线程：第一次收 { m: { plays: [[座, 牌] × 52], exposed, leader, mustLead, rules, team, auto: [第几轮是托管替我出的], exMe: 明不明是不是我自己点的 }, t: 先算第几轮（-1 = 明牌）}，以后每次只收 { t }
 * 回 { at: t, hit: null | { t, card, best, gain, why }，明牌是 null | { t: -1, own, had, best, gain, eat } }；算不出来回 { bad: true } */
(function (root) {
  'use strict';
  const WORKER = typeof importScripts === 'function';
  if (WORKER) importScripts('/assets/js/games/gongzhu-rules.js' + root.location.search, '/assets/js/games/gongzhu-ai.js' + root.location.search);
  const R = WORKER ? root.GongzhuRules : require('./gongzhu-rules.js'), AI = WORKER ? root.GongzhuAI : require('./gongzhu-ai.js');
  const G = AI.GEN2, ME = 0;
  const STEPS = [20, 60, 150, 320], KEEP = [4, 2, 1, 1], DROP = [1.2, 0.7, 0.3, 9];   // 打到第几副看一次 / 这时最多留几张 / 平均加几倍误差还不到 MIN 的去掉
  const AGAIN = 80;   // 换成普通牌友再打几副
  const MIN = 30, SURE = 2.5, CLEAR = 3.5, REAL = 0.85;   // 至少差几分（组队看两队之差，乘 2）/ 至少几倍误差 / 超出这么多倍误差就不用再打了 / 报给玩家时打几折
  let team = false, brain = null, plain = null;

  /* ── 网络 ── */
  const SIMD = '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';
  const PLAIN = 'AGFzbQEAAAABFgRgAAF/YAJ/fwBgAX8AYAR/f39/AX8DBgUAAQACAwQFAXABAQEFAwEAAgYIAX8BQfCIBQsHJAUGbWVtb3J5AgADbWVtAAAEc2l6ZQABBGluaXQAAgNydW4AAwrsGQUOAEHwiIWAAEE/akFAcQseAEEAIAA2AqCIgIAAIABBAnRBgIiAgABqIAE2AgALgAMBB39BAEHwiIWAAEE/akFAcSIANgKkiICAAEEAIABBACgChIiAgAAiAUEAKAKAiICAAGxBAnRqIgA2AqiIgIAAIAAgAUECdGohAgJAQQAoAqCIgIAAIgBBAkgNAEEBIQMgAEF/aiIEQQFxIQUCQCAAQQJGDQAgBEF+cSEGQQAhAEEAIQQDQCAAQbSIgIAAaiACNgIAIABB1IiAgABqIAIgAEGIiICAAGooAgAiAyABbEECdGoiAjYCACAAQbiIgIAAaiACIANBAnRqIgI2AgAgAEHYiICAAGogAiADIABBjIiAgABqKAIAIgFsQQJ0aiICNgIAIAIgAUECdGohAiAAQQhqIQAgBiAEQQJqIgRHDQALIARBAWohAwsgBUUNACADQQJ0IgBBsIiAgABqIAI2AgAgAEHQiICAAGogAiAAQYSIgIAAaigCACIAIAFsQQJ0aiICNgIAIAIgAEECdGohAgtBACACNgLoiICAAEEAIAJBgMAAajYC7IiAgAAgAgviEAIcfwR9QQAhAUEAKALoiICAACICQQRqIQMgAigCACEEAkBBACgChIiAgAAiBUEBSA0AIAVBA3EhBkEAKAKoiICAACEHAkAgBUEESQ0AIAVB/P///wdxIQhBACECQQAhAQNAIAJB8IiAgABqIAcgAmoiCSoCADgCACACQfSIgIAAaiAJQQRqKgIAOAIAIAJB+IiAgABqIAlBCGoqAgA4AgAgAkH8iICAAGogCUEMaioCADgCACACQRBqIQIgCCABQQRqIgFHDQALCyAGRQ0AIAFBAnQhAgNAIAJB8IiAgABqIAcgAmoqAgA4AgAgAkEEaiECIAZBf2oiBg0ACwtB8IiAgAAgAyAEIAUQhICAgAAhCgJAIABBAUgNAEEAKALsiICAACELAkBBACgCoIiAgAAiDEECSA0AIAVB/P///wdxIQ0gBUEDcSEOIAVBAUghDyAFQQRJIRBBACERA0ACQCAPDQBBACEJAkAgEA0AQQAhAkEAIQkDQCACQfCogIAAaiACQfCIgIAAaioCADgCACACQfSogIAAaiACQfSIgIAAaioCADgCACACQfiogIAAaiACQfiIgIAAaioCADgCACACQfyogIAAaiACQfyIgIAAaioCADgCACACQRBqIQIgDSAJQQRqIglHDQALCyAORQ0AIAlBAnQhAiAOIQkDQCACQfCogIAAaiACQfCIgIAAaioCADgCACACQQRqIQIgCUF/aiIJDQALC0HwqICAACESQQEhE0HwqICAACAKQQRqIAooAgAgBRCEgICAACEKIAUhA0EBIRQDQCASIRUgAyEWIBQiF0EBcUEMdCEYIBNBDHRBgCBxIhlB8KiAgABqIRoCQCAXQQFqIhRBAnRBgIiAgABqKAIAIgNBAEoiG0UNACADQQNxIQcgF0ECdEHQiICAAGooAgAhCEEAIQECQCADQQRJDQAgA0H8////B3EhBEEAIQJBACEBA0AgGiACaiIJIAggAmoiBioCADgCACAJQQRqIAZBBGoqAgA4AgAgCUEIaiAGQQhqKgIAOAIAIAlBDGogBkEMaioCADgCACACQRBqIQIgBCABQQRqIgFHDQALCyAHRQ0AIAggAUECdCIJaiECIBkgCWpB8KiAgABqIQkDQCAJIAIqAgA4AgAgAkEEaiECIAlBBGohCSAHQX9qIgcNAAsLIBhB8KiAgABqIRICQCAWQQFIDQBBACECQQAhGAJAIBZBAUYNACAWQf7///8HcSEHQQAhAiAVIQlBACEYA0AgGEECdEHw6ICAAGogAjYCACAYIAkqAgBDAAAAAF5qIgZBAnRB8OiAgABqIAJBAWo2AgAgBiAJQQRqKgIAQwAAAABeaiEYIAlBCGohCSACQQJqIgIgB0cNAAsLAkAgFkEBcUUNACAYQQJ0QfDogIAAaiACNgIAIBggFSACQQJ0aioCAEMAAAAAXmohGAtBACEEAkAgGEEESQ0AIBdBAnRBsIiAgABqKAIAIRZBACEJQQQhAgNAIAIhBAJAIANBAUgNACAWIAlBAnQiAkH86ICAAGooAgAiCCADbEECdGohCSAWIAJB+OiAgABqKAIAIhkgA2xBAnRqIQYgFiACQfTogIAAaigCACIcIANsQQJ0aiEHIBYgAkHw6ICAAGooAgAiAiADbEECdGohASAVIAhBAnRqKgIAIR0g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';
  const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  let slow = false;
  // net = AI.loadV2Net 出来的；返回 (局面, 座, 能出的牌) → 每张的估值
  function quick(net) {
    let W = null;
    for (const b of [SIMD, PLAIN]) if (!W) try { W = new WebAssembly.Instance(new WebAssembly.Module(bytes(b))).exports; } catch (_) { /* 不认得：换下一种 */ }
    if (!W) { slow = true; return (r, s, legal) => AI.v2Q(net, r, s, legal); }
    const parts = [net.emb, net.b0]; net.WT.forEach((w, i) => parts.push(w, net.b[i]));
    const at = W.mem() / 4, need = Math.ceil(((at + parts.reduce((n, p) => n + p.length, 4096)) * 4 - W.memory.buffer.byteLength) / 65536);
    if (need > 0) W.memory.grow(need);
    net.sizes.forEach((n, i) => W.size(i, n));
    const f = new Float32Array(W.memory.buffer), I = new Int32Array(W.memory.buffer);
    parts.reduce((o, p) => (f.set(p, o), o + p.length), at);
    const F = W.init() / 4, Q = F + 2048;
    return (r, s, legal) => {
      const st = AI.v2State(r, s), n = st.f.length;
      let p = F;
      I[p++] = n; I.set(st.f, p); p += n;
      for (const c of legal) { const a = AI.v2Action(st, r, c); I[p++] = a.length - n; for (let k = n; k < a.length; k++) I[p++] = a[k]; }
      W.run(legal.length);
      return f.subarray(Q, Q + legal.length);
    };
  }
  // 最强的打法：网络最想出的那张，外加机器人那套「一眼就该这么出」的护栏（组队时队友正赢着就只听网络的）
  function pick(d) {
    const s = d.turn, l = R.legalFor(d, s);
    if (l.length < 2) return l[0];
    const t = AI.trickState(d);
    if (!team || !t || t.topSeat !== (s + 2) % 4) { const c = AI.tacticalMove(d, s); if (c >= 0) return c; }
    const q = brain(d, s, l);
    let b = 0;
    for (let i = 1; i < l.length; i++) if (q[i] > q[b]) b = i;
    return l[b];
  }
  // 打到底；十六张分牌都有主了就不用再打
  function finish(d, mates) {   // mates：另外三家照「普通」档打
    while (!R.isRoundOver(d)) { R.playCard(d, d.turn, mates && d.turn !== ME ? plain(d, d.turn) : pick(d)); if (!d.trick.length && d.captured.reduce((n, c) => n + c.length, 0) === 16) break; }
    return R.roundScores(d);
  }
  const PART = { pig: (c) => c === R.PIG, sheep: (c) => c === R.SHEEP, dbl: (c) => c === R.DOUBLER, red: R.isHeart };
  /* 差在哪：猪、羊、全红、红桃、变压器里，哪一样让分数差得最多；占不到四成就不说；机会只变了一点点、分却差很多的也不说（说了反而看不懂）。给两张牌各自的数：吃到的机会（0–1），红桃是平均几分。
   * 每一样值几分 = 每打一副，把它从四家吃的牌里拿掉重算一遍，少了几分（o.w）。原来拿「概率 × 牌面分」估：翻倍没算进去，组队里变压器落在对方手里翻的是对方的分也没算，
   * 差几百分的大错反而有一多半什么都不写（2026-12-27 刁钻测试第六十轮） */
  function why(a, b, gain) {
    const d = (k) => b[k] - a[k], w = (k) => b.w[k] - a.w[k], few = Math.max(0.05, Math.min(0.25, gain / (team ? 2500 : 1250)));   // 机会差到四分之一就不算「一点点」：全红翻倍一差就是上千分，不封顶反而什么都不写（第六十四轮）
    if (d('all') > 0.25) return { k: 'all', a: a.all, b: b.all };   // 眼看着能全红：别的都是顺带的
    const L = [d('all') > few && 'all', d('all') <= 0.05 && d('red') > Math.max(3, gain / 15) && 'red', d('pig') < -few && 'pig', d('sheep') > few && 'sheep', Math.abs(d('dbl')) > few && 'dbl']
      .filter(Boolean).map((k) => [k, w(k === 'all' ? 'red' : k)]).sort((x, y) => y[1] - x[1]);
    return L.length && L[0][1] >= gain * 0.4 ? { k: L[0][0], a: a[L[0][0]], b: b[L[0][0]] } : null;
  }
  /* 换张牌多出来的分，一样一样拆开：红桃（全红也算在里面）/ 猪 / 羊 / 变压器各占几分，加起来正好是总数（2026-12-29 用户：「红桃从 −100 变成 −50，上面写的却是平均 +90，对不上」）。
   * x = 每家每样的底分和翻几倍。变压器没换人：翻的倍算在各样东西自己头上；换了人：两头各摊一半，剩下的算变压器的 */
  const ITEMS = ['red', 'pig', 'sheep'];
  const sheet = (d, cx) => d.captured.map((l) => {
    const x = R.scoreCaptured(l, cx);
    return { red: x.heartScore, pig: x.pigScore, sheep: x.sheepScore, m: x.doubler ? (cx.exposed.includes(R.DOUBLER) ? 4 : 2) : 1, total: x.total };
  });
  function parts(x, y, add) {
    x.forEach((a, p) => {
      const b = y[p], k = team ? (p % 2 ? -1 : 1) : p === ME ? 1 : 0;
      if (!k) return;
      let left = b.total - a.total;
      ITEMS.forEach((i) => { const v = (b[i] - a[i]) * (a.m + b.m) / 2; add(i, v * k); left -= v; });
      if (left) add('dbl', left * k);
    });
  }
  function judge(r, card, rng) {
    const legal = R.legalFor(r, ME);
    if (legal.length < 2) return null;
    const min = team ? MIN * 2 : MIN, ours = team ? [ME, 2] : [ME];   // 两队的差动起来是一个人的分的两倍
    const row = (c) => ({ c, g: 0, sq: 0, ut: 0, pig: 0, sheep: 0, dbl: 0, red: 0, all: 0, w: { pig: 0, sheep: 0, dbl: 0, red: 0 }, own: 0, by: {} });
    const play = (d0, o) => {
      const d = R.cloneRound(d0);
      R.playCard(d, ME, o.c);
      const s = finish(d), v = team ? s[0] + s[2] - s[1] - s[3] : s[ME], cx = R.scoreCtx(d);
      (team ? [0, 1, 2, 3] : ours).forEach((p) => { for (const k in PART) { const l = d.captured[p].filter((c) => !PART[k](c)); if (l.length < d.captured[p].length) o.w[k] += (p % 2 ? -1 : 1) * (s[p] - R.scoreCaptured(l, cx).total); } });
      ours.forEach((p) => { const x = R.scoreCaptured(d.captured[p], cx); o.pig += x.pig; o.sheep += x.sheep; o.dbl += x.doubler; o.all += x.allHearts; o.red += x.allHearts ? 0 : x.heartScore; });
      o.own += v;
      return [v, team ? v : v - G.alpha * (s[1] + s[2] + s[3]) / 3, sheet(d, cx)];
    };
    const a = row(card);
    // 等价的牌（同一门、都没分、中间隔着的要么在我手里要么早就打过了）只算一张；和我出的等价的不算
    const past = (c) => r.hands[ME].includes(c) || (r.played[c] && !r.trick.some((p) => p.card === c));
    const same = (x, y) => { if (R.suitOf(x) !== R.suitOf(y) || R.isScoring(x) || R.isScoring(y)) return false; for (let c = Math.min(x, y) + 1; c < Math.max(x, y); c++) if (!past(c)) return false; return true; };
    let cand = legal.filter((c, i) => c !== card && !same(c, card) && !legal.some((x, k) => k < i && x !== card && same(x, c))).map(row), n = 0;
    for (let i = 0; i < STEPS.length; i++) {
      for (const to = slow ? STEPS[i] / 4 : STEPS[i]; n < to; n++) {
        const d0 = AI.inferredDeal(r, ME, rng, G.infer, 8), x = play(d0, a);
        cand.forEach((o) => { const y = play(d0, o), g = y[0] - x[0]; o.g += g; o.sq += g * g; o.ut += y[1] - x[1]; parts(x[2], y[2], (i, v) => { o.by[i] = (o.by[i] || 0) + v; }); });
      }
      cand.forEach((o) => { o.m = o.g / n; o.se = Math.sqrt(Math.max(0, o.sq / n - o.m * o.m) / n); });
      cand = cand.filter((o) => o.m + DROP[i] * o.se >= Math.max(min, SURE * o.se * Math.sqrt(STEPS[i] / STEPS[3])))   // 后半句：照这样打满也到不了 SURE 倍误差
        .sort((x, y) => y.m - x.m).slice(0, KEEP[i]);
      if (!cand.length) return null;
      if (i > 1 && cand[0].m - min >= CLEAR * cand[0].se) break;
    }
    const b = cand[0];
    if (b.m < min || b.m < SURE * b.se || b.ut / n < min / 2) return null;
    // 上面是四家都打得最好。再把另外三家换成「普通」档打一遍：两种牌友平均下来还得更好才说（只有碰上高手才对、碰上普通人反而亏的，不算错）
    let e = 0;
    const N = slow ? AGAIN / 4 : AGAIN;
    for (let k = 0; k < N; k++) {
      const d0 = AI.inferredDeal(r, ME, rng, G.infer, 8), [x, y] = [a, b].map((o) => { const d = R.cloneRound(d0); R.playCard(d, ME, o.c); const s = finish(d, true); return team ? s[0] + s[2] - s[1] - s[3] : s[ME]; });
      e += (y - x) / N;
    }
    if ((b.m + e) / 2 < min) return null;
    const avg = (o) => { const x = { w: {} }; ['pig', 'sheep', 'dbl', 'red', 'all'].forEach((k) => { x[k] = o[k] / n; }); for (const k in PART) x.w[k] = o.w[k] / n; return x; };
    const by = {};
    for (const k in b.by) by[k] = b.by[k] / n * REAL;
    return { card, best: b.c, gain: b.m * REAL, own: a.own / n, by, why: why(avg(a), avg(b), b.m) };   // own：照我出的那张打完，平均几分（组队是两队之差）；why 是给换新版之前打开的旧页面看的
  }
  /* 明牌（2026-12-25 用户：复盘也看看当时明得对不对）：四家同时决定，所以只看我自己的 13 张（第一局连谁先出都不知道）。
   *   手里能明的牌，每种明法（最多 16 种）都放进同一批猜出来的牌里：别家按高手的明法明，出到轮到我，看 v2 网络估我这一局能比别家多几分，取平均。
   *   2026-12-25 拿 146 手和「四家按网络打到底 160 遍」对过：相关 0.9、斜率约 1，快几百倍。便宜的模拟在这里不准（相关 0.4），别换回去。
   *   估值对各张牌有一点固定的偏差，EX_FIX 补上（正 = 其实比估的更该明）。
   *   差 EX_MIN 分以上才说；几种都差不多好，就挑和我当时只差最少几张的那种。eat = 差的那张牌最后进我自己（组队是我们两家）手里的概率。
   *   劝别明猪的要差 EX_PIG 分以上才说：最强网络四家对打时明猪很亏，普通水平的人却没那么会往我这儿赶，差得少的那些换了反而更差。
   *   组队：组队高手的明牌小网络直接给出每种明法比不明多赚几分（两队之差），不用猜牌。
   *   2026-12-26 收紧（45 → 35 分、劝别明猪 100 → 70 分，组队也看）：另造了经典、组队各 90 手，每种明法打到底 500 遍核对（把每种明法都当一次玩家的选择）。
   *     经典：差 45 分以上的说中 60% → 84%，说错 7% → 6%；组队（差 90 分以上，两队之差）说中 90%，说错 4%。 */
  const EX_DEALS = 32, EX_LOOK = 8, EX_MIN = 50, EX_PIG = 100, EX_SURE = 3, EX_FIX = { [R.HEART_ACE]: 20, [R.PIG]: 20, [R.SHEEP]: -28, [R.DOUBLER]: -15 }, EAT_N = 48;
  function greedy(d) {   // 只听网络的，不套护栏（EX_FIX 就是照这个量的）
    const l = R.legalFor(d, d.turn);
    if (l.length < 2) return l[0];
    const q = brain(d, d.turn, l);
    return l[q.reduce((b, v, i) => (v > q[b] ? i : b), 0)];
  }
  const worth = (d, s) => { while (d.turn !== s) R.playCard(d, d.turn, greedy(d)); return Math.max(...brain(d, s, R.legalFor(d, s))) * 100; };   // 出到轮到 s，网络估他这一局能比别家多几分
  const subsets = (own) => Array.from({ length: 1 << own.length }, (_, k) => own.filter((_, i) => k & (1 << i)));
  // 高手的明法（同 gongzhu-ai.js makeV2Exposer，猜 1 副；用快的那套网络）
  function exposeAs(d, s, rng) {
    const own = R.EXPOSABLE.filter((c) => d.hands[s].includes(c));
    if (!own.length) return [];
    const w = AI.determinize(d, s, rng), v = subsets(own).map((x) => { const e = R.cloneRound(w); e.exposed = x.map((c) => [c, s]); return worth(e, s); });
    return subsets(own)[v.indexOf(Math.max(...v))];
  }
  function dealFor(m, hand, rng) {
    const rest = [];
    for (let c = 0; c < 52; c++) if (!hand.includes(c)) rest.push(c);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const hands = [hand.slice(), rest.slice(0, 13), rest.slice(13, 26), rest.slice(26)];
    return R.createRound(hands, m.mustLead >= 0 ? hands.findIndex((h) => h.includes(m.mustLead)) : m.leader, m.mustLead, m.rules);
  }
  function judgeExpose(m, hand, rng) {
    const own = R.EXPOSABLE.filter((c) => hand.includes(c)), min = team ? EX_MIN * 2 : EX_MIN;
    if (!own.length || !m.exMe || !m.rules.expose) return null;
    const had = own.filter((c) => m.exposed.some((e) => e[0] === c)), other = team ? AI.exposerForTier('teamHard') : exposeAs, subs = subsets(own);
    const mine = subs.findIndex((x) => x.join() === had.join()), sum = subs.map(() => 0), sq = subs.map(() => 0);
    const at = (d0, ex, sub) => { const d = R.cloneRound(d0); d.exposed = ex.concat(sub.map((c) => [c, ME])); return d; };
    const deal = () => { const d = dealFor(m, hand, rng); return [d, [].concat(...[1, 2, 3].map((s) => other(d, s, rng).map((c) => [c, s])))]; };
    const seen = [];
    let n = 0;
    if (team) {
      const x = AI.loadV2Net(root.GONGZHU_TEAM.x), last = m.mustLead >= 0 && !hand.includes(m.mustLead) ? [1, 2, 3] : [m.mustLead >= 0 ? 0 : (4 - m.leader) % 4];   // 我排在先手后面第几个；第一局 ♠2 不在我手里就不知道谁先出，三种都算
      last.forEach((p) => {
        const f = hand.concat(52 + p, R.EXPOSABLE.map((_, k) => 56 + 4 * k));
        AI.v2Eval(x, { f }, [f]);
        const q = x.bufs[x.bufs.length - 1], v = subs.map((s) => { const k = s.reduce((a, c) => a | (1 << R.EXPOSABLE.indexOf(c)), 0); return k ? q[k] * 200 : 0; });
        v.forEach((y, i) => { sum[i] += y - v[mine]; });
      });
      n = last.length;
    } else while (n < EX_DEALS) {
      seen.push(deal());
      const [d0, ex] = seen[n], v = subs.map((sub) => worth(at(d0, ex, sub), ME) + sub.reduce((a, c) => a + EX_FIX[c], 0));
      v.forEach((x, i) => { const g = x - v[mine]; sum[i] += g; sq[i] += g * g; });
      if (++n === EX_LOOK && Math.max(...sum) / n < min / 2) return null;   // 差得远：不用再算
    }
    const g = sum.map((x) => x / n), top = Math.max(...g), far = (x) => own.filter((c) => x.includes(c) !== had.includes(c)).length;
    if (top < min) return null;
    const i = g.map((x, k) => k).filter((k) => g[k] >= min && g[k] >= top * 0.75).sort((a, b) => far(subs[a]) - far(subs[b]) || g[b] - g[a])[0];
    if (!team && g[i] < EX_SURE * Math.sqrt(Math.max(0, sq[i] / n - g[i] * g[i]) / n)) return null;
    if (!team && had.includes(R.PIG) && !subs[i].includes(R.PIG) && g[i] < EX_PIG) return null;
    // 说明用：差的那张（好几张就挑最说明问题的）最后进我自己手里的概率；变压器要看吃到时是赚是亏（s = ±1）。说服不了人的（比如劝别明猪、可自己吃到的概率才三成）就不说
    const diff = [R.PIG, R.SHEEP, R.HEART_ACE, R.DOUBLER].filter((x) => subs[i].includes(x) !== had.includes(x)), cnt = diff.map(() => 0), ours = team ? [ME, 2] : [ME], red = diff.includes(R.HEART_ACE) && subs[i].includes(R.HEART_ACE);
    let slam = 0;
    for (let k = 0; k < EAT_N; k++) {
      const [d0, ex] = seen[k] || deal(), d = at(d0, ex, had), all = red || diff.includes(R.DOUBLER);
      while (!R.isRoundOver(d) && (all || !diff.every((c) => d.captured.some((x) => x.includes(c))))) R.playCard(d, d.turn, greedy(d));
      diff.forEach((c, j) => { ours.forEach((p) => { cnt[j] += d.captured[p].includes(c) && (c !== R.DOUBLER || (R.roundScores(d)[p] > 0) === subs[i].includes(c)); }); });
      if (red) slam += ours.some((p) => d.captured[p].filter(R.isHeart).length === 13);
    }
    const eat = diff.map((c, j) => ({ c, p: cnt[j] / EAT_N, s: c === R.DOUBLER ? (subs[i].includes(c) ? 1 : -1) : 0 }))
      .find((x) => { const up = subs[i].includes(x.c), hi = x.p >= 0.4, lo = x.p <= 0.2; return x.c === R.DOUBLER ? x.p >= 0.25 : (x.c === R.SHEEP) === up ? hi : lo; }) || null;
    return { own, had, best: subs[i], gain: g[i] * REAL, eat, all: !eat && slam / EAT_N >= 0.4 ? slam / EAT_N : 0 };   // 劝明 ♥A、它八九成还是进自己手里：多半是冲着全红去的，写全红的概率（另起一个名字：换新版之前打开的旧页面不认得，照旧空着）
  }
  /* 先把这一局摆好，返回 (t) => 第 t 轮（从 0 数，-1 = 明牌）说什么；没有可说的是 null。
   * 每一轮的随机数各起各的，谁来算、先算哪一轮，结果都一样 */
  function start(m) {
    team = !!m.team;
    if (WORKER) importScripts(...[team ? 'teamnet' : 'v2net', 'dmc'].map((f) => '/assets/js/games/gongzhu-' + f + '.js' + root.location.search));   // 没下来：整个算不出来，页面会说「暂时无法复盘」
    plain = AI.policyForTier(team ? 'teamNormal' : 'normal');
    brain = quick(AI.loadV2Net(team ? root.GONGZHU_TEAM.net : root.GONGZHU_V2));
    const hands = [[], [], [], []], at = [];
    m.plays.forEach(([s, c]) => hands[s].push(c));
    const r = R.createRound(hands, m.leader, m.mustLead, m.rules);
    r.exposed = (m.exposed || []).map((e) => e.slice());
    const own = hands[ME].slice();
    m.plays.forEach(([s, c]) => { if (s === ME) at[r.trickNo] = [R.cloneRound(r), c]; R.playCard(r, s, c); });
    return (t) => {
      const h = t < 0 ? judgeExpose(m, own, R.makeRng(20261225)) : (m.auto || []).includes(t) ? null : judge(at[t][0], at[t][1], R.makeRng(20261226 + t * 7919));
      return h && Object.assign({ t }, h);
    };
  }
  // 从头到尾一个人算完（核对用、旧页面用；现在的页面是几个后台线程一轮一轮地领，见 gongzhu-review.js 的 worker）。m.part = [我是第几个线程, 一共几个]
  function review(m, post) {
    const go = start(m), [k, n] = m.part || [0, 1];
    for (let t = m.ex ? -1 : 0; t < 13; t++) if ((t + 1) % n === k) post({ at: t, hit: go(t) });
    post({ done: true });
  }
  if (WORKER) {
    let go = null;
    root.onmessage = (e) => {
      /* 页面是换新版之前打开的、一直没关，这个文件点了「复盘」才下，要到的已经是新的（苹果手机的微信里没有离线缓存，拿不到旧的）：
       * 旧页面把整局直接送来（没有 m、t），照旧的说法答。不答的话它一直跳点、40 秒后说「暂时无法复盘」。以后再改这里的说法，也要留着旧的（2026-12-27 刁钻测试第三十八轮） */
      if (e.data.plays) { try { review(e.data, (x) => root.postMessage(x)); } catch (_) { root.postMessage({ done: true, bad: true }); } return; }
      const { m, t } = e.data;
      try { if (m) go = start(m); root.postMessage({ at: t, hit: go(t) }); } catch (_) { root.postMessage({ bad: true }); }
    };
  } else module.exports = { review };
})(typeof self !== 'undefined' ? self : globalThis);
