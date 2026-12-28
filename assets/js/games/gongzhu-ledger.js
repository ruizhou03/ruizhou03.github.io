/* 拱猪 · 猪币流水（window.GongzhuLedger，2026-12-23 用户：图没说清横轴是什么、要能点进去细看、要实时）
 *
 *  · 横轴一律是时间，不是笔数：近 7 天 / 近 30 天 / 全部 = 每天一个点（那天收盘时的余额，没动的日子照样占一格）；
 *    今天 = 从 0:00 到现在的真实钟点，动一笔拐一下。横轴写日期 / 钟点，纵轴写余额。
 *    左边起点是这段时间开始前的余额，所以线的起落 = 上面写的那个增减。
 *  · 「我的」里是一张摘要卡（近 7 天增减 + 走势 + 最近三笔），点开是整页：时间段、走势（按住看某天）、收支分类、每天每笔（带当时余额）。
 *  · 实时：me-pv 每次写账都会叫 sync()；别处直接改存档的（账号补偿、另一个标签页、换设备同步）靠 storage 事件 + 每秒对一次兜底；
 *    过了零点「今天」也会跟着换。新来的那笔底色亮一下。
 *
 * 数据还是 gz.mepv.v1 的 led（{t 时间, why 原因, n 增减, d? 签到算哪天, k? 会员加成归签到 sg / 任务 tk}），这里只读不写。
 * build / view / ticks 是纯函数，tests/gongzhu-ledger.test.js 会跑。?gzled=0 回旧版折叠流水 */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const dayAt = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);
  const partsOf = (d) => { const u = new Date(d * DAY); return [u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCDay()]; };
  const dayStart = (d) => { const p = partsOf(d); return new Date(p[0], p[1], p[2]).getTime(); };   // 当地零点
  // 快一年以前的日子带上年份：隔了一年回来，「2月10日」会被看成前几天（2026-12-26 刁钻测试第十二轮）。t = 今天
  const OLD = 300;
  const mdS = (d, len) => { const p = partsOf(d); return len > OLD ? p[0] + '/' + (p[1] + 1) : (p[1] + 1) + '/' + p[2]; };   // 横轴上的；len = 整条轴几天，长的一律写「年/月」
  const mdL = (d, t) => { const p = partsOf(d); return ((t == null ? dayAt(Date.now()) : t) - d > OLD ? p[0] + '年' : '') + (p[1] + 1) + '月' + p[2] + '日'; };
  const wk = (d) => '周' + '日一二三四五六'[partsOf(d)[3]];
  const hm = (t) => { const x = new Date(t); return x.getHours() + ':' + String(x.getMinutes()).padStart(2, '0'); };

  const CATS = [['game', '对局'], ['sign', '签到'], ['task', '任务'], ['medal', '勋章'], ['gift', '礼包'], ['shop', '商店']];
  const GAME = /场入场|场第 \d+ 局|场中途离开|^名次奖|^当猪|^组队(获胜|落败|打平)$/;
  const SIGN = /^(签到|补签|签到翻倍|连签补差|签到宝箱)$/;
  const TASK = /^(打满|打完|组队打满|组队赢 |吃 1 次|拿 1 次|今日首|和好友联机|看视频|新手任务|新手宝箱|任务宝箱)/;
  // 「记牌器」「加倍卡」12-23 起不再卖，以前的账照旧归商店，别删
  const SHOP = /^(商店 · |会员 \d+ 天|会员续费|记牌器|加倍卡)/;
  const ADW = root.location && /[?&]gzadp=0/.test(root.location.search) ? '视频奖励' : '广告奖励';
  const SAY = { 看视频: ADW };   // 账上记的名目 → 流水里写的字（以前的旧账也跟着换）
  function catOf(x) {
    if (GAME.test(x.why)) return 'game';
    if (x.why === '会员加成') return x.k === 'tk' ? 'task' : 'sign';
    if (SIGN.test(x.why)) return 'sign';
    if (/^勋章/.test(x.why)) return 'medal';
    if (TASK.test(x.why)) return 'task';
    return SHOP.test(x.why) || x.n < 0 ? 'shop' : 'gift';
  }

  /* 一盘的名次。2026-12-23 起入账时记在 r 上（gongzhu.js bindEndPays / quitSettle）；以前的账没记，按「名次奖 ÷ 局数」对当时的奖表推回来：
   * 每局底数 普通 300/100/0/−100（12-09 前 100/30/−30/−100），高手 ×3、大师 ×5，入门只有第一名有；以前的加倍卡 ×2 也落在同一边。推不准就不写 */
  const RANK = { 1: '第一名', 2: '第二名', 3: '第三名', 4: '第四名', w: '获胜', l: '落败', e: '打平' }, PAY_B = Date.UTC(2026, 11, 9, 1, 33);
  const PRIZE = /^(名次奖|当猪|组队(获胜|落败|打平))$|场中途离开/, EXTRA = /^(名次奖翻倍|当猪少扣)$/;
  const QUIT = /场中途离开|机器人代打$/;   // 中途离开：没打完的那局机器人替他打完，再按名次扣；扣的是 0 就没有「中途离开」那笔
  // 后面又开了同一种玩法的一盘，这一盘却没有名次奖（12-24 起第三名的 0 也记）= 中途离开了，只是没得扣、一笔也没留下。
  // 原来只写「1 / 3 局」，和正打着的那盘分不出来（2026-12-26 刁钻测试第二十五轮）
  const ZERO = Date.UTC(2026, 11, 24, 5), left = (it) => it.t0 >= ZERO && !(it.plan && it.rounds >= it.plan) && !it.parts.some((x) => PRIZE.test(x.why));
  function rankOf(it, later) {
    const p = it.parts.find((x) => PRIZE.test(x.why));
    if (p && p.r) return p.r;
    if (!p && it.parts.some((x) => QUIT.test(x.why))) return 0;   // 中途离开、名次上没得扣：不是第三名（2026-12-26 刁钻测试第二十四轮）
    if (/^组队/.test(it.name)) return 0;   // 组队的输赢一直记在 r 上，没记到的不猜
    const easy = /入门/.test(it.name), old = it.t0 < PAY_B, per = p ? p.n / (Math.max(1, it.rounds) * (/大师/.test(it.name) ? 5 : /高手/.test(it.name) ? 3 : 1)) : 0;
    if (per > 0) return easy || per > (old ? 65 : 220) ? 1 : 2;
    if (per < 0) return old && per > -65 ? 3 : 4;
    // 打完了却没有名次奖那笔 = 第三名（那时 0 不记账）；后面还没开新的一盘（领奖台可能还没看）、输到 0 没得扣的都说不准
    return later && !old && !easy && it.rounds && it.rounds >= it.plan && it.bal > 0 ? 3 : 0;
  }
  // 账上的名目 → 界面上写的字；it = 这笔所在的那一盘
  function say(x, it) {
    if (/场入场/.test(x.why)) return '入场券';
    if (EXTRA.test(x.why)) return ADW;
    if (PRIZE.test(x.why)) return (it && RANK[it.rank]) || (x.why === '当猪' ? RANK[4] : x.why.replace(/ · 名次$/, ''));
    return SAY[x.why] || (it && it.cat === 'game' && !it.loose ? x.why.replace(/^.*场(第 \d+ 局).*$/, '$1') : x.why);
  }

  /* 账是一笔接一笔记的，先后就照记的先后。时间倒着走 = 当时手机日期错了（后来又改回来）：留下时间对得上的最长一串，对不上的几笔照它前面那笔的时间算。
   * 以前按时间重排，一盘会拆成两条、每条后面的余额也乱（2026-12-26 刁钻测试）
   * 比现在还晚的一定是错的，不拿来排：不然日期跑到前面去的那天记得多，改回来以后今天新记的反倒被当成错的，跟着算到那天去（2026-12-26 刁钻测试第十轮） */
  function inOrder(led, now) {
    const past = led.some((x) => x.t <= now), ok = (x) => !past || x.t <= now + 60000;
    if (led.every((x, i) => ok(x) && (!i || led[i - 1].t <= x.t))) return led;
    const tail = [], prev = [], good = new Set();
    led.forEach((x, i) => {
      if (!ok(x)) return;
      let a = 0, b = tail.length;
      while (a < b) { const m = (a + b) >> 1; if (led[tail[m]].t <= x.t) a = m + 1; else b = m; }
      prev[i] = a ? tail[a - 1] : -1; tail[a] = i;
    });
    for (let i = tail[tail.length - 1]; i >= 0; i = prev[i]) good.add(i);
    let t = led[Math.min(...good)].t;
    let end = led.length;
    while (!ok(led[end - 1])) end--;   // 最后这几笔都比现在晚：刚把日期改回来、还没记过新的，照旧算今天
    led.forEach((x, i) => { if (good.has(i)) t = x.t; else if (i >= end) t = x.t = Math.max(t, x.t); else x.t = t; });
    return led;
  }

  /* 账 → 一条条：入场 → 各局 → 名次奖合成「一盘」；会员加成并进它前面那一笔。每条带 bal = 这条最后一笔之后的余额。
   * 一条算在最后一笔那天（跨零点的一盘算第二天），走势、增减、明细都照这个归，三处永远对得上 */
  function build(s, now) {
    const led = inOrder((s.led || []).map((x, i) => ({ t: +(x && x.t) || 0, why: String((x && x.why) || ''), n: +(x && x.n) || 0, d: x && x.d, k: x && x.k, r: x && x.r, i })), now);
    let bal = s.coins - led.reduce((a, x) => a + x.n, 0), last = null;
    const opens = [null, null];   // 经典、组队各有一盘没打完的，可以打几局这个、再打几局那个，账要各归各的
    const items = [], today = dayAt(now);
    const put = (it, x) => { it.parts.push(x); it.n += x.n; it.t = x.t; it.bal = bal; };
    const make = (o, x) => { const it = Object.assign({ parts: [], n: 0, t0: x.t }, o); put(it, x); items.push(it); return it; };
    led.forEach((x) => {
      bal += x.n;
      const cat = catOf(x);
      if (cat === 'game') {
        const m = /^组队/.test(x.why) ? 1 : 0, open = opens[m];
        if (/场入场/.test(x.why)) {
          opens[m] = last = make({ cat, name: x.why.replace(/入场.*$/, ''), plan: +((x.why.match(/(\d+) 局/) || [])[1] || 0), rounds: 0, no: 0 }, x);
          return;
        }
        // 入门场不收入场券：从它的第一局起算一盘；局数往回走 / 换了场次 = 又开了一盘
        const rd = x.why.match(/^(.+场)第 (\d+) 局/), no = rd ? +rd[2] : 0;
        if (rd && (!open || open.name !== rd[1] || no <= open.no)) {
          opens[m] = last = make({ cat, name: rd[1], plan: 0, rounds: 1, no }, x);
          return;
        }
        const it = open || (EXTRA.test(x.why) ? last : null);
        if (it) {
          put(it, x);
          if (rd) { it.rounds++; it.no = no; } else opens[m] = null;
          return;
        }
        make({ cat, name: say(x), loose: true }, x);
        return;
      }
      const p = items[items.length - 1];
      if (x.why === '会员加成' && p && p.cat === cat && !p.vip && x.t - p.t < 500) { const t = p.t; put(p, x); p.t = t; p.vip = x.n; return; }
      const m = x.why.match(/^(商店|勋章|补偿|新手任务) · (.+)$/);
      make({ cat, name: m ? m[2] : say(x), tag: m ? m[1] : '', d: x.d }, x);
    });
    for (let i = items.length - 1, later = [false, false]; i >= 0; i--) {   // 经典、组队各看各的
      const it = items[i];
      if (it.cat !== 'game' || it.loose) continue;
      const m = /^组队/.test(it.name) ? 1 : 0;
      it.rank = rankOf(it, later[m]); it.quit = it.parts.some((x) => QUIT.test(x.why)) || (later[m] && left(it)); later[m] = true;
    }
    items.forEach((it, i) => { it.i = i; it.day = Math.min(today, dayAt(it.t)); it.key = it.t0 + '|' + it.parts[0].why; });
    items.sort((a, b) => b.t - a.t || b.i - a.i);
    return { items, coins: s.coins, today, first: items.reduce((a, it) => Math.min(a, it.day), today) };
  }

  const RANGES = [['d1', '今天', '今天', 1], ['d7', '7 天', '近 7 天', 7], ['d30', '30 天', '近 30 天', 30], ['all', '全部', '全部', 0]];

  // 某段时间：{ label, net, list, cats, pts:[{x 0–1, v 余额, n 增减, at 说明}], step 是否台阶线, xt:[{x, label}] }
  function view(b, range, now) {
    const R = RANGES.find((r) => r[0] === range) || RANGES[1], today = b.today;
    const from = Math.max(b.first, R[3] ? today - R[3] + 1 : b.first);
    const list = b.items.filter((it) => it.day >= from), net = list.reduce((a, it) => a + it.n, 0);
    const rel = b.coins > 5e14, base = rel ? 0 : b.coins - net, before = list.length < b.items.length;   // before = 这段之前就有账 → 左边从那时的余额画起；rel = 猪币无穷（特供兑换码，gongzhu-me-pv.js GZAll）：没有余额可画，从 0 起画这段时间的增减
    const out = { label: R[2], rel, net, list, from, pts: [], xt: [], step: from === today, cats: [] };
    CATS.forEach(([k, name]) => {
      const l = list.filter((it) => it.cat === k);
      if (l.length) out.cats.push({ k, name, n: l.reduce((a, it) => a + it.n, 0) });
    });
    let v = base;
    if (out.step) {
      const mid = dayStart(today), ps = [];
      list.forEach((it) => it.parts.forEach((x) => ps.push(Object.assign({ w: (it.cat === 'game' && !it.loose ? it.name + ' ' : '') + say(x, it) }, x))));
      ps.sort((a, c) => a.t - c.t || a.i - c.i);
      const t0 = before || !ps.length ? mid : Math.max(mid, Math.min(ps[0].t, now - 1800000)), T0 = Math.min(t0, now - 60000), len = now - T0;
      const X = (t) => Math.max(0, Math.min(1, (t - T0) / len));
      if (before || !ps.length) out.pts.push({ x: X(mid), v, n: 0, at: hm(mid), lead: true });
      ps.forEach((x) => { v += x.n; out.pts.push({ x: X(x.t), v, n: x.n, at: hm(Math.max(mid, Math.min(now, x.t))) + ' ' + x.w }); });
      // 图上任意一刻：那时的钟点和余额（2026-12-23 用户：看当天时指标要跟着箭头走，不能只停在有变化的点上）
      out.read = (q) => {
        const x = Math.max(out.pts[0].x, Math.min(1, q));
        let i = 0;
        while (i < out.pts.length - 1 && out.pts[i + 1].x <= x) i++;
        return { i, x, v: out.pts[i].v, n: 0, at: hm(T0 + x * len), lead: true };
      };
      out.end = 1;   // 最后一笔之后余额没动：线平着画到现在
      const hrs = len / 3600000, st = [0.25, 0.5, 1, 2, 3, 4, 6].find((h) => hrs / h <= 4) || 6;
      out.xt.push({ x: 0, label: hm(T0), a: 'start' });
      for (let t = mid; t < now; t += st * 3600000) { const x = X(t); if (t > T0 && x > 0.14 && x < 0.86) out.xt.push({ x, label: hm(t) }); }
      out.xt.push({ x: 1, label: '现在', a: 'end' });
      return out;
    }
    const days = today - from + 1, every = Math.ceil(days / 100), sum = new Map();   // 超过 100 天：几天并成一个点
    list.forEach((it) => sum.set(it.day, (sum.get(it.day) || 0) + it.n));
    if (before) out.pts.push({ x: 0, v, n: 0, at: mdL(from - 1, today), lead: true });
    let acc = 0, d0 = from;
    for (let d = from; d <= today; d++) {
      const n = sum.get(d) || 0; v += n; acc += n;
      if ((today - d) % every) continue;
      out.pts.push({ x: (d - from + 0.5) / days, v, n: acc, at: d0 === d ? (d === today ? '今天' : mdL(d, today) + ' ' + wk(d)) : mdL(d0, today) + '–' + mdL(d, partsOf(d)[0] === partsOf(d0)[0] ? d : today) });
      acc = 0; d0 = d + 1;
    }
    const gap = days <= 7 ? 1 : Math.ceil(days / 5);
    for (let d = today; d >= from; d -= gap) out.xt.unshift({ x: (d - from + 0.5) / days, label: d === today ? '今天' : mdS(d, days) });
    return out;
  }

  /* 纵轴：几条整数线（want = 大概分几格）。四个时间段同一条规矩（2026-12-24 用户：范围太窄，小波动看着像大起大落）：
   * 上下至少差 5,000，余额过 5 万的至少差余额的一成；真实起落比这更大才跟着放大。撑开时数据居中，不画到 0 以下 */
  function ticks(vals, want) {
    let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    const span = Math.max(5000, Math.abs(hi) * 0.1);
    if (hi - lo < span) { const m = (hi + lo) / 2; lo = lo >= 0 ? Math.max(0, m - span / 2) : m - span / 2; hi = lo + span; }
    const raw = (hi - lo) / (want || 2), k = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map((q) => q * k).find((q) => q >= raw) || 10 * k;
    const y0 = Math.floor(lo / st) * st, y1 = Math.ceil(hi / st) * st, out = [];
    for (let y = y0; y <= y1 + st / 2; y += st) out.push(y);
    return out;
  }

  /* 今天的台阶线：挨得太近的几笔（不到 gap，横轴 0–1）并成一级，停在最后那笔之后的余额上。不然打完一盘输了、紧接着领任务，
   * 一下一上两道竖线叠在一起，看着像悬空的线头。只管线怎么画，每一笔照样按得到、读得出 */
  function thin(pts, gap) {
    const out = [];
    pts.forEach((p, i) => { const q = out[out.length - 1]; if (i > 1 && p.x - q.x < gap) q.v = p.v; else out.push({ x: p.x, v: p.v }); });
    return out;
  }

  /* 会员权益多给的猪币，一笔一笔（会员中心「查看明细」，2026-12-24）。
   * 签到、任务 = 账上的「会员加成」；续费 = 比每月 30,000 少付的；外观折扣 = 买的时候记在 d.vdt 上的，12-24 以前买的没记，按三档折扣推回原价，
   * 和当时记下的合计（d.vlog.dcS）对得上才用。账上找不到出处的（免费记牌器 / 加倍卡、推不出的折扣）按月合计补一条，没有日子。
   * led = 账，d = 商店存档 gz.shop.v1，priceOf(外观名) = [现价…]。每条 { k, w 名目, n 多得, a 原来, b 实际（a − n 或 a + n）, t, day, m 年-月 }；mon / tot = 本月 / 一共 */
  const KEYM = (t) => { const x = new Date(t); return x.getFullYear() + '-' + (x.getMonth() + 1); };
  function gains(led, d, now, priceOf) {
    const L = (led || []).map((x, i) => ({ t: +(x && x.t) || 0, why: String((x && x.why) || ''), n: +(x && x.n) || 0, k: x && x.k, i })).sort((a, b) => a.t - b.t || a.i - b.i);
    const logs = (d.vold || []).concat(d.vlog || []).filter((x) => x && x.m), kept = d.vdt || [], items = [], guess = [];
    const add = (l, k, w, n, a, b, t) => l.push({ k, w, n, a, b, t, day: dayAt(t), m: KEYM(t) });
    L.forEach((x, i) => {
      let m;
      if (x.why === '会员加成') {
        const p = L[i - 1], q = p && p.why !== '会员加成' && x.t - p.t < 500 ? p : null, k = x.k === 'tk' || (!x.k && q && catOf(q) === 'task') ? 'tk' : 'sg';
        add(items, k, q ? say(q) : k === 'tk' ? '任务' : '签到', x.n, q ? q.n : 0, q ? q.n + x.n : 0, x.t);
      } else if ((m = x.why.match(/^会员续费 (\d+) 个月$/)) && m[1] * 30000 + x.n > 0) add(items, 'rn', '续费 ' + m[1] + ' 个月', m[1] * 30000 + x.n, m[1] * 30000, -x.n, x.t);
      else if ((m = x.why.match(/^商店 · (.+)$/)) && x.n < 0 && !kept.some((o) => o.w === m[1] && Math.abs(o.t - x.t) < 5000)) {
        const fit = (p) => [0.95, 0.9, 0.85].some((r) => Math.round(p * r) === -x.n), a = ((priceOf && priceOf(m[1])) || []).concat([0.95, 0.9, 0.85].map((r) => Math.round(-x.n / r / 100) * 100)).find(fit);
        if (a) add(guess, 'dc', m[1], a + x.n, a, -x.n, x.t);
      }
    });
    kept.forEach((o) => add(items, 'dc', o.w, o.n, o.a, o.a - o.n, o.t));
    const sum = (l, k) => l.reduce((a, x) => a + (!k || x.k === k ? x.n : 0), 0), want = (k) => logs.reduce((a, o) => a + (o[k + 'S'] || 0), 0);
    if (guess.length && sum(guess) === want('dc') - sum(items, 'dc')) items.push(...guess);
    ['sg', 'tk', 'dc', 'rn', 'ctr', 'x2'].forEach((k) => {
      const n = want(k) - sum(items, k), o = logs.filter((x) => x[k + 'S']);
      if (n <= 0) return;
      if (items.some((x) => x.k === k)) items.push({ k, n, day: null, m: o[o.length - 1].m });
      else o.forEach((x) => items.push({ k, n: x[k + 'S'], c: x[k], day: null, m: x.m }));
    });
    const rest = (d.vtot || 0) - sum(items);
    if (rest > 0) items.push({ k: 'old', n: rest, day: null, m: '' });
    items.sort((a, b) => (b.day != null) - (a.day != null) || (b.t || 0) - (a.t || 0));
    const m = KEYM(now);
    return { items, m, mon: sum(items.filter((x) => x.m === m)), tot: sum(items), today: dayAt(now) };
  }

  /* api = { read, COIN, fmt, esc, back, chev, raw() 存档原文, panel() 「我的」, external() 账被别处改了, settle() 余额数字对齐 } */
  function create(api) {
    const fmt = api.fmt, esc = api.esc;
    const sgn = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
    const cls = (n) => (n > 0 ? 'up' : n < 0 ? 'dn' : 'ze');
    const RG = () => root.GongzhuRidge;   // 整页一体的布景（?gzone=0 不加载 = 卡片）
    const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
    // 图标都从 gongzhu-icons.js 取：分类一张，名目自己有图标的（会员、兑换码、救济粮、看广告、补签、新手…）用它自己那张，和别处看到的一样（2026-12-25）
    const G = root.GZIC, IC = Object.fromEntries(CATS.map(([k]) => [k, G.svg(k)]));
    const OWN = [[/^会员( \d+ 天|续费)/, () => G.vip()], [/^兑换码/, () => G.svg('code')], [/^救济粮/, G.bowl], [/^(看视频|广告奖励|视频奖励)/, G.ad], [/^补签/, () => G.svg('makeup')], [/^新手/, G.novice]];
    const icOf = (it) => { const o = it.cat !== 'game' && OWN.find(([r]) => r.test(it.name)); return o ? o[1]() : IC[it.cat]; };

    // 收着朝右、点开转朝下（2026-12-23 用户：收着时朝下像是已经打开了）
    const FOLD = '<svg class="fd" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.3 2.5L7.8 6l-3.5 3.5"/></svg>';

    /* ───── 走势图 ───── */
    function draw(box, v, full) {
      const W = Math.round(box.clientWidth), H = Math.round(box.clientHeight);
      if (!W || !H || !v.pts.length) return null;
      const L = v.step ? thin(v.pts, 12 / Math.max(120, Math.min(W, W < 900 ? 600 : 980) - 125)) : v.pts;   // 12 像素（125 = 左边纵轴的字 + 右边留空）
      const on = (x) => { let y = L[0].v; L.forEach((p) => { if (p.x <= x) y = p.v; }); return y; };   // 线上这一处的高度：按住时小猪站在线上，不跟着并掉的那几笔跳
      const ys = ticks(L.map((p) => p.v), full ? 3 : 2), lab = ys.map(v.rel ? sgn : fmt);
      if (full && RG()) {   // 整页一体：这条线就是山脊，小猪站在上面（gongzhu-ridge-pv.js）
        const g = RG().draw(box, { pts: L.map((p) => [p.x, p.v]), lo: ys[0], hi: ys[ys.length - 1], lines: ys.map((y, i) => [y, lab[i]]), xt: v.xt, step: v.step, tail: v.end,
          dot: (i) => (!v.step && v.pts.length <= 12 && !v.pts[i].lead && i < v.pts.length - 1 ? '#c08a2c' : ''), who: ((root.GongzhuSocial || {}).PIG_B || '').replace(/gzpO/g, 'gzpOl') });   // 白边滤镜换个自己的名字：底下任务页里藏着的那只猪同名，会借到它的、白边变成黑边
        return g && v.step ? Object.assign({}, g, { on, P: v.pts.map((p) => [g.X(p.x), g.Y(on(p.x))]) }) : g;
      }
      const gl = Math.max.apply(null, lab.map((s) => s.length)) * 6.7 + 9, pr = 7, pt = 8, pb = 20;
      const X = (x) => gl + x * (W - gl - pr), Y = (y) => pt + (1 - (y - ys[0]) / (ys[ys.length - 1] - ys[0])) * (H - pt - pb);
      const P = L.map((p) => [X(p.x), Y(p.v)]), f = (n) => n.toFixed(1), end = P[P.length - 1];
      let d = 'M' + f(P[0][0]) + ' ' + f(P[0][1]);
      for (let i = 1; i < P.length; i++) d += (v.step ? 'H' + f(P[i][0]) + 'V' + f(P[i][1]) : 'L' + f(P[i][0]) + ' ' + f(P[i][1]));
      const ex = v.end ? X(1) : end[0];
      if (v.end) d += 'H' + f(ex);
      // 横轴的字挤着了就隔一个 / 隔两个写（320 宽的手机放不下七个日期），间隔一律相等，「今天 / 现在」总在
      const place = (k) => {
        const l = v.xt.filter((_, i) => (v.xt.length - 1 - i) % k === 0).map((t) => {
          const x = X(t.x), w = t.label.length * (/[^\d/:]/.test(t.label) ? 11.5 : 6.6), a = t.a || (x + w / 2 > W ? 'end' : 'middle');
          return { a, x: a === 'end' ? W : x, w, l: a === 'end' ? W - w : a === 'start' ? x : x - w / 2, s: t.label };
        });
        return l.every((t, i) => !i || l[i - 1].l + l[i - 1].w + 4 <= t.l) ? l : null;
      };
      let k = 1, xl = null;
      while (!(xl = place(k))) k++;
      const svg = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
        ys.map((y, i) => '<path class="gd" d="M' + f(gl) + ' ' + f(Y(y)) + 'H' + W + '"/><text class="yl" x="' + f(gl - 7) + '" y="' + f(Y(y) + 3.8) + '">' + lab[i] + '</text>').join('') +
        xl.map((t) => '<text class="xl" text-anchor="' + t.a + '" x="' + f(t.x) + '" y="' + (H - 4) + '">' + t.s + '</text>').join('') +
        '<path class="ln" d="' + d + '"/>' +
        (!v.step && v.pts.length <= 12 ? P.slice(0, -1).map((p, i) => (v.pts[i].lead ? '' : '<circle class="pt" cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="2.6"/>')).join('') : '') +
        (full ? '<path class="cx" d=""/>' : '') + '<circle class="ed" cx="' + f(ex) + '" cy="' + f(end[1]) + '" r="4.5"/>' + (full ? '<circle class="cd" r="4.5"/>' : '') + '</svg>';
      if (box.__svg !== svg) { box.innerHTML = svg; box.__svg = svg; }
      return { P: v.step ? v.pts.map((p) => [X(p.x), Y(on(p.x))]) : P, on, H, pt, pb, X, Y, q: (px) => (px - gl) / (W - gl - pr) };
    }

    /* ───── 一条条 ───── */
    /* 一盘点开（2026-12-23 用户：能折叠；入场券、每一局、最后的名次分量不一样）：名次最重放最上，各局两列小格，入场券最轻 */
    function gameHtml(it) {
      const ln = (c, w, n, k) => '<span class="' + c + '"><em>' + w + '</em><b' + (k ? ' class="' + cls(n) + '"' : '') + '>' + sgn(n) + '</b></span>';
      const of = (re) => it.parts.filter((x) => re.test(x.why)), pz = of(PRIZE), rd = of(/场第 \d+ 局/);
      const rk = pz.length ? pz.map((x) => ln('rk', esc(say(x, it)), x.n, true)).join('') : it.rank ? ln('rk', RANK[it.rank], 0, true) : '';
      return '<div class="parts"><div><div class="in">' + rk + of(EXTRA).map((x) => ln('rk', say(x, it), x.n, true)).join('') +
        (rd.length ? '<div class="rd">' + rd.map((x) => ln('', esc(say(x, it)) + (/代打/.test(x.why) ? '<i>代打</i>' : ''), x.n)).join('') + '</div>' : '') +
        of(/场入场/).map((x) => ln('fe', say(x, it), x.n)).join('') + '</div></div></div>';
    }
    function rowHtml(it, o) {
      const sub = [o.day ? (it.day === o.today ? hm(it.t) : it.day === o.today - 1 ? '昨天 ' + hm(it.t) : mdL(it.day, o.today)) : hm(it.t)], game = it.cat === 'game' && !it.loose;
      if (game) sub.push(it.rounds + (it.plan && it.rounds < it.plan ? ' / ' + it.plan : '') + ' 局', it.quit ? '中途离开' : RANK[it.rank]);
      if (typeof it.d === 'number' && it.d !== it.day && it.cat === 'sign') sub.push(mdL(it.d, o.today));
      if (it.tag) sub.push(it.tag);
      if (it.vip) sub.push('会员 +' + fmt(it.vip));
      const g = o.full && game && it.parts.length > 1, on = g && o.open.has(it.key);
      return '<li class="' + (g ? 'g' + (on ? ' open' : '') : '') + (o.fresh && o.fresh(it) ? ' is-new' : '') + '"' + (g ? ' data-lgk="' + esc(it.key) + '" role="button" tabindex="0" aria-expanded="' + on + '"' : '') + '>' +
        '<span class="ic">' + icOf(it) + '</span><span class="nm">' + esc(it.name) + (g ? FOLD : '') + '<small>' + esc(sub.filter(Boolean).join(' · ')) + '</small></span>' +
        '<span class="am"><b class="' + cls(it.n) + '">' + sgn(it.n) + '</b>' + (o.full && it.bal < 5e14 ? '<small>余额 ' + fmt(it.bal) + '</small>' : '') + '</span>' + (g ? gameHtml(it) : '') + '</li>';
    }

    // 上一次摆出来的样子：新来的 / 变了数的那条亮一下
    const seen = (items) => new Map(items.map((it) => [it.key, it.n]));
    const freshOf = (old) => (old ? (it) => old.get(it.key) !== it.n : null);

    /* ───── 「我的」里的摘要卡 ───── */
    const cardRange = (b) => (b.first === b.today ? 'd1' : 'd7');
    let cardSeen = null;
    function card() {
      const now = Date.now(), b = build(api.read(), now);
      if (!b.items.length) return '';
      const v = view(b, cardRange(b), now), fresh = freshOf(cardSeen);
      cardSeen = seen(b.items);
      return '<div class="gzmp-card gzlg-card" data-lgopen><button type="button" class="gzlg-hd" aria-label="流水">流水' + api.chev + '</button>' +
        '<div class="gzlg-sub"><span>' + v.label + '</span><b class="' + cls(v.net) + '">' + sgn(v.net) + '</b></div>' +
        '<div class="gzlg-ch" data-lgch></div><ul class="gzlg-ul">' + b.items.slice(0, 3).map((it) => rowHtml(it, { day: true, today: b.today, fresh })).join('') + '</ul></div>';
    }
    function paintCard() {
      const p = api.panel(), box = p && p.querySelector('.gzlg-card [data-lgch]');
      if (!box) return;
      const now = Date.now(), b = build(api.read(), now);
      draw(box, view(b, cardRange(b), now), false);
    }
    // 「我的」每次重摆完叫一下：画图、开始盯着账
    let ro = null, timer = 0, raw = null, day = 0;
    function mount() {
      paintCard();
      const p = api.panel(), box = p && p.querySelector('.gzlg-card [data-lgch]');
      if (ro) ro.disconnect();
      if (box && root.ResizeObserver) { ro = new root.ResizeObserver(() => paintCard()); ro.observe(box); }
      raw = api.raw(); day = dayAt(Date.now());
      if (!timer) timer = setInterval(check, 1000);
    }
    function sync() {
      const p = api.panel(), old = p && p.querySelector('.gzlg-card');
      raw = api.raw(); day = dayAt(Date.now());
      if (old) {
        const t = document.createElement('div'); t.innerHTML = card();
        if (t.firstElementChild) { old.replaceWith(t.firstElementChild); mount(); }
      }
      if (page) paint();
    }
    // 兜底：账被别处改了（不经过 me-pv 的 write），或者过了零点
    function check() {
      const p = api.panel();
      if (!p && !page) { clearInterval(timer); timer = 0; return; }
      if (p && !document.hidden) api.settle();
      if (page && cur.step && at < 0 && !document.hidden && Date.now() - cur.now > 60000) paint();   // 今天的图右端是「现在」：开着不动也一分钟往前走一次
      const told = page && hold && !document.querySelector('[data-hold="' + hold + '"]');   // 两根手指前后脚点了「余额」和「查看排行榜」：领奖台已经在底下揭晓了，这一笔照常列（2026-12-26 刁钻测试第二十轮）
      if (told) hold = 0;
      if (document.hidden || (!told && api.raw() === raw && dayAt(Date.now()) === day)) return;
      raw = api.raw(); day = dayAt(Date.now());
      if (p) api.external();
      if (page) paint();
    }
    root.addEventListener('storage', () => { if (timer) check(); });
    document.addEventListener('visibilitychange', () => { if (timer) check(); });
    root.addEventListener('gz-day', () => { if (page) paint(); });

    /* ───── 整页 ───── */
    /* 各页右上角的余额胶囊（签到、任务、商店、会员中心、兑换中心，一局 / 一盘的结算；都标了 data-ledgo）点开就是流水（用户 2026-12-24）。
     * 流水盖在那一页上面、那一页原样留着，返回自然回到原处；再返回照那一页自己的来路走（菜单 / 主页面，见 gongzhu-mn-pv.js 的 ret） */
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-ledgo]');
      if (!b) return;
      e.stopPropagation();   // 底下那一页别再当成点了空白
      open(b);
    }, true);
    document.addEventListener('keydown', (e) => {
      const b = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-ledgo]');
      if (b) { e.preventDefault(); e.stopPropagation(); open(b); return; }
      if (e.key !== 'Escape' || !page || e.target.closest('.gz-notice, .gzmd-up')) return;
      e.stopImmediatePropagation(); close();   // 只收流水，底下那一页 / 结算页不跟着一起关
    }, true);
    /* 最后一局的结算页：名次奖已经在账上，但要留到领奖台才揭晓（gongzhu.js endHeld，余额框也先不算它）→ 从那里点进来先不列这一笔 */
    let hold = 0;
    const acct = () => {
      const s = api.read(), i = hold ? s.led.map((x) => x.r && x.n === hold).lastIndexOf(true) : -1;
      return i < 0 ? s : Object.assign({}, s, { coins: s.coins - hold, led: s.led.filter((x, k) => k !== i) });
    };
    let page = null, range = '', cat = 'all', show = 30, opened = new Set(), pageSeen = null, cur = null, geo = null, pro = null, balNow = null, rollId = 0;
    const $ = (q) => page.querySelector(q);
    function open(from) {
      if (page) return;
      const under = from && from.closest && from.closest('.gzmp');
      hold = (from && from.dataset && +from.dataset.hold) || 0;
      if (api.stopFly) api.stopFly();   // 刚领的金币还在往胶囊里飞：先收掉，别飘在流水上面
      const b = build(acct(), Date.now());
      range = b.first === b.today ? 'd1' : 'd7'; cat = 'all'; show = 30; opened = new Set(); pageSeen = null; balNow = null;
      page = document.createElement('section');
      const one = RG(), tabs = '<span class="gzmp-tktabs gzlg-rg" role="tablist">' + RANGES.map((r) => '<button type="button" role="tab" data-lgr="' + r[0] + '">' + r[1] + '</button>').join('') + '</span>';   // 一体式：放在走势图底下（顶栏正中间是页名）
      const bal = '<div class="gzlg-bal">' + api.COIN + '<b></b></div><div class="gzlg-sub" aria-live="polite"><span></span><b></b></div>';
      page.className = 'gzmp is-b is-pol gzlg' + (one ? ' is-one' : '');
      page.setAttribute('role', 'dialog');
      page.setAttribute('aria-label', '流水');
      page.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-lgx aria-label="返回">' + api.back + '</button><h2>流水</h2>' + (one ? '' : tabs) + '</div>' +
        '<div class="gzmp-body"><div class="gzmp-in">' + (one ? one.scene('led', bal, 'data-lgch tabindex="0" role="img"') + '<div class="gzon-rg">' + tabs + '</div><div class="gzon-w"><div class="gzlg-cats"></div><div class="gzlg-list"></div></div>'
          : '<div class="gzmp-card">' + bal + '<div class="gzlg-ch is-full" data-lgch tabindex="0" role="img"></div></div><div class="gzmp-card gzlg-cats"></div><div class="gzmp-card gzlg-list"></div>') + '</div></div>';
      if (under) page.style.zIndex = getComputedStyle(under).zIndex;   // 商店、会员中心比别的页高一层：跟它同一层、排在后面，才盖得住
      document.body.appendChild(page);
      // 从主页面、菜单、结算页直接点开的也盯着：开着的时候勋章奖励到账、别的窗口领了花了，跟着变（以前只有从「我的」进来的才盯；2026-12-26 刁钻测试第十八轮）
      if (!timer) { raw = api.raw(); day = dayAt(Date.now()); timer = setInterval(check, 1000); }
      page.addEventListener('click', click);
      page.addEventListener('keydown', key);
      bindScrub($('[data-lgch]'));
      paint();
      if (root.ResizeObserver) { pro = new root.ResizeObserver(() => { if (page && cur) geo = draw($('[data-lgch]'), cur, true); }); pro.observe($('[data-lgch]')); }
      if (document.hidden || /[?&]still=1/.test(location.search) || reduce()) { page.style.transition = 'none'; page.classList.add('is-on'); }
      else { requestAnimationFrame(() => requestAnimationFrame(() => page && page.classList.add('is-on'))); if (geo && geo.walk) geo.walk(); }
    }
    function close() {
      if (!page) return;
      const p = page; page = null; cur = geo = null;
      if (pro) { pro.disconnect(); pro = null; }
      cancelAnimationFrame(rollId);
      p.classList.remove('is-on');
      setTimeout(() => p.remove(), 340);
    }
    // 上面三行字：平时 = 现在的余额 + 这段时间的增减；按住图上某一点 = 那天收盘的余额 + 那天的增减
    function head(p) {
      const s = $('.gzlg-sub'), b = $('.gzlg-bal b');
      s.firstChild.textContent = p ? p.at : cur.label;
      s.lastChild.textContent = p && p.lead ? '' : sgn(p ? p.n : cur.net);
      s.lastChild.className = cls(p ? p.n : cur.net);
      cancelAnimationFrame(rollId);
      // 余额过百万时，小屏手机上大字会伸出右边：几位数写进 --n，字号照它缩（gongzhu-ridge-pv.js 的 .gzlg-bal b；2026-12-26 刁钻测试第八轮）
      const put = (n) => { const t = fmt(n), w = b.parentElement.style; b.textContent = t; if (t.length > (+w.getPropertyValue('--n') || 0)) w.setProperty('--n', t.length); };
      if (p && !cur.rel) { put(p.v); return; }
      const to = cur.coins, from = balNow;
      balNow = to;
      if (from == null || from === to || reduce()) { put(to); return; }
      const t0 = performance.now(), tick = (t) => {   // 开着页面时变了：数字滚过去
        const k = Math.max(0, Math.min(1, (t - t0) / 500));
        put(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) rollId = requestAnimationFrame(tick);
      };
      rollId = requestAnimationFrame(tick);
    }
    function paint() {
      const now = Date.now(), b = build(acct(), now), ch = $('[data-lgch]');
      cur = view(b, range, now); cur.coins = b.coins; cur.now = now;
      page.querySelectorAll('[data-lgr]').forEach((x) => { const on = x.dataset.lgr === range; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
      head(null);   // 先写字再画：整页一体时山脊要让开上面这几行字的高度
      geo = draw(ch, cur, true);
      ch.setAttribute('aria-label', cur.label + '余额变化，' + sgn(cur.net));
      ch.classList.remove('is-at'); at = -1;
      // 收支：各类加起来 = 上面那个增减
      // 有支出时同每局结算的分数条：0 在正中一道墨线，收入往右、支出往左，两边一个刻度；全是收入时 0 就在最左（2026-12-24 用户：都朝一个方向，正负就模糊了）
      const max = Math.max.apply(null, cur.cats.map((c) => Math.abs(c.n)).concat(1)), cs = $('.gzlg-cats'), two = cur.cats.some((c) => c.n < 0);
      cs.hidden = !cur.cats.length;
      cs.innerHTML = (RG() ? RG().h2('收支') : '<div class="gzmp-h">收支</div>') + cur.cats.slice().sort((a, c) => c.n - a.n).map((c) =>
        '<button type="button" data-lgc="' + c.k + '" data-go="1"><span class="ic">' + IC[c.k] + '</span><span class="nm">' + c.name + '</span>' +
        '<i' + (two ? ' class="two"' : '') + '>' + (c.n ? '<u class="' + cls(c.n) + '" style="width:' + (Math.abs(c.n) / max * (two ? 50 : 100)).toFixed(1) + '%"></u>' : '') + '</i><b class="' + cls(c.n) + '">' + sgn(c.n) + '</b></button>').join('');
      fitAm();
      paintList(b, freshOf(pageSeen));
      pageSeen = seen(b.items);
    }
    // 收支右边数字那一列照最长的那个数定宽，各行的条才一样长：几十万以上原来那点宽放不下，会伸出右边。折叠屏展开、平板转向时字号会变，跟着重量（2026-12-26 刁钻测试）
    function fitAm() {
      const cs = $('.gzlg-cats'), bs = [...cs.querySelectorAll('b')];
      cs.style.removeProperty('--am');
      if (bs.length) cs.style.setProperty('--am', Math.max(...bs.map((x) => x.scrollWidth)) + 'px');
    }
    window.addEventListener('resize', () => { if (page) fitAm(); });
    function paintList(b, fresh) {
      if (cat !== 'all' && !cur.cats.some((c) => c.k === cat)) cat = 'all';
      const list = cur.list.filter((it) => cat === 'all' || it.cat === cat), sum = new Map();
      list.forEach((it) => sum.set(it.day, (sum.get(it.day) || 0) + it.n));
      let h = (RG() ? RG().h2('明细') : '') + '<div class="gzlg-lf">' + [['all', '全部']].concat(cur.cats.map((c) => [c.k, c.name])).map(([k, t]) => '<button type="button" data-lgc="' + k + '"' + (k === cat ? ' class="on"' : '') + '>' + t + '</button>').join('') + '</div>', d = null;
      list.slice(0, show).forEach((it) => {
        if (it.day !== d) {
          if (d != null) h += '</ul>';
          d = it.day;
          h += '<div class="gzlg-day"><span>' + (d === b.today ? '今天' : d === b.today - 1 ? '昨天' : mdL(d, b.today)) + '<small>' + wk(d) + '</small></span><b class="' + cls(sum.get(d)) + '">' + sgn(sum.get(d)) + '</b></div><ul class="gzlg-ul">';
        }
        h += rowHtml(it, { full: true, today: b.today, open: opened, fresh });
      });
      h += d != null ? '</ul>' : '<div class="gzmp-lempty">还没有流水</div>';
      if (list.length > show) h += '<button type="button" class="gzmp-lmore" data-lgm>更多</button>';
      const box = $('.gzlg-list'), lf = box.querySelector('.gzlg-lf'), sx = lf ? lf.scrollLeft : 0;
      box.innerHTML = h;
      box.querySelector('.gzlg-lf').scrollLeft = sx;
    }
    const again = () => paintList(build(acct(), Date.now()), null);
    function click(e) {
      if (!page) return;   // 正在滑出去的 0.3 秒里又点到上面的键：已经收了，不理
      const t = e.target, q = (s) => t.closest(s);
      if (q('[data-lgx]')) { close(); return; }
      const r = q('[data-lgr]');
      if (r) { range = r.dataset.lgr; show = 30; pageSeen = null; paint(); return; }
      const c = q('[data-lgc]');
      if (c) {
        cat = c.dataset.lgc; show = 30; again();
        const on = $('.gzlg-lf .on'), lf = $('.gzlg-lf');
        if (c.dataset.go) { lf.scrollLeft = on.offsetLeft - 40; $('.gzlg-list').scrollIntoView({ block: 'start', behavior: reduce() ? 'auto' : 'smooth' }); }
        return;
      }
      if (q('[data-lgm]')) { show += 30; again(); return; }
      const g = q('[data-lgk]');
      if (g) { const k = g.dataset.lgk, on = !opened.has(k); if (on) opened.add(k); else opened.delete(k); g.classList.toggle('open', on); g.setAttribute('aria-expanded', on); }
    }
    let at = -1;
    function mark(i, r) {   // i = 第几个点（−1 = 收起）；r = 两点之间的某一刻（view.read）
      const ch = $('[data-lgch]');
      at = i;
      if (i < 0 || !geo) { ch.classList.remove('is-at'); if (geo && geo.put) geo.put(); if (cur) head(null); return; }
      const p = r ? [geo.X(r.x), geo.Y(geo.on(r.x))] : geo.P[i];
      if (geo.put) { geo.put(p); head(r || cur.pts[i]); return; }
      ch.classList.add('is-at');
      ch.querySelector('.cx').setAttribute('d', 'M' + p[0].toFixed(1) + ' ' + geo.pt + 'V' + (geo.H - geo.pb));
      const c = ch.querySelector('.cd'); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]);
      head(r || cur.pts[i]);
    }
    function key(e) {
      const g = e.target.closest('[data-lgk]');
      if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.click(); return; }
      if (!e.target.closest('[data-lgch]') || !cur || !/^Arrow(Left|Right)$/.test(e.key)) return;
      e.preventDefault();
      const n = cur.pts.length;
      mark(at < 0 ? n - 1 : Math.max(0, Math.min(n - 1, at + (e.key === 'ArrowLeft' ? -1 : 1))));
    }
    // 按住 / 滑过走势：今天的图竖线跟着手走，挨到某一笔才吸上去、写出是哪一笔；7 天以上吸到最近那天。松手回到现在。上下划照样滚页面（touch-action: pan-y）
    function bindScrub(ch) {
      const go = (e) => {
        if (!geo) return;
        const x = e.clientX - ch.getBoundingClientRect().left;
        let k = 0;
        geo.P.forEach((p, i) => { if (Math.abs(p[0] - x) <= Math.abs(geo.P[k][0] - x)) k = i; });
        if (cur.read && Math.abs(geo.P[k][0] - x) > (e.pointerType === 'mouse' ? 4 : 7)) { const r = cur.read(geo.q(x)); mark(r.i, r); return; }
        mark(k);
      };
      const off = () => { if (page) mark(-1); };
      ch.addEventListener('pointerdown', go);
      ch.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) go(e); });
      ['pointerleave', 'pointercancel', 'blur'].forEach((n) => ch.addEventListener(n, off));
      ch.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') off(); });
    }

    return { card, mount, sync, open, close };
  }

  const lib = { create, build, view, ticks, thin, catOf, gains, day: { md: mdL, s: mdS, wk } };
  root.GongzhuLedger = lib;
  if (typeof module !== 'undefined' && module.exports) module.exports = lib;
})(typeof window !== 'undefined' ? window : globalThis);
