/* 百变小咪 · 档案拆页「勋章」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套
 *
 * 2026-12-26 细节打磨（照拱猪勋章页 gongzhu-rec-pv.js，按百变小咪自己的景改）：
 *   坡上三座台子 = 金 / 银 / 铜：台上叠着这一档拿到的那几枚（最多露三枚，最近拿到的在前），底下「金牌 N」；一枚都没有的台子立一枚还没拿到的（离得近的先，三座不重样）。进页时三座台子从坡里弹上来。
 *   下一个 = 离下一档最近的（一样近挑档低的）。
 *   全部勋章：一行一个系列（不加分类标签），铜 → 银 → 金的连线走到哪亮到哪；正在冲的那一枚底下写进度（几 / 几），别的写怎么拿。
 *   点一枚 / 点台子：大卡（拿到的背后一圈慢转的光；名字、怎么拿、哪天拿到 / 进度和奖励），底下一排点着换、3D 翻一下：点一枚 = 这个系列的铜银金，点台子 = 这一档拿到的每一枚。
 *   ?zmpop=b 时大卡套弹窗统一外壳（ZMPop.dress）：勋章立在坡上，拿到的放晴、没拿到的平常天。
 * 页里的按钮用 data-md（不用 data-ser：那个会先被档案的老勋章小卡接走） */
(function (root) {
  'use strict';
  const CSS = `
.zmv-st{--w:66px;position:absolute;width:var(--w);height:var(--w);margin:calc(var(--w) * -1 - 14px) 0 0 calc(var(--w) / -2);padding:0;border:0;background:none;color:#1d1b18;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zmv-st.is-big{--w:100px}
.zmv-st>span{position:relative;display:block;width:100%;height:100%;filter:drop-shadow(0 3px 3px rgba(90,60,30,.26))}
.zmv-st.off>span{filter:none}
.zmv-st u{position:absolute;inset:0;text-decoration:none}
.zmv-st u.l{transform:translate(-26%,-12%) rotate(-12deg) scale(.8)}
.zmv-st u.r{transform:translate(26%,-12%) rotate(12deg) scale(.8)}
.zmv-st svg{width:100%;height:100%;display:block}
.zmv-st:active>span{transform:scale(.96)}
.zmv-st>s{position:absolute;text-decoration:none;left:calc(50% - 1.5px);top:100%;width:3px;height:15px;border-radius:2px;background:#8a6a45}
.zmv-st>b{position:absolute;left:50%;top:calc(100% + 26px);transform:translateX(-50%);display:flex;align-items:baseline;gap:5px;font:700 14px/1 ZM Serif,'Songti SC',serif;color:#6a6358;white-space:nowrap}
.zmv-st>b em{font:700 22px/1 ZM Num,ZM Serif,Georgia,serif;font-style:normal;font-variant-numeric:lining-nums;color:#1d1b18}
.zmv-st.is-big>b{top:calc(100% + 30px);font-size:16px}.zmv-st.is-big>b em{font-size:28px}
.zmv-st.off>b,.zmv-st.off>b em{color:#a69c8a}
.zsc.is-in .zmv-st>span{animation:zmvUp .55s cubic-bezier(.3,1.3,.5,1) backwards}.zsc.is-in .zmv-st.is-big>span{animation-delay:.12s}
@keyframes zmvUp{from{transform:translateY(40px) scale(.7);opacity:0}}
.zmv-next{display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;padding:0;border:0;background:none;text-align:left;cursor:pointer;color:#1d1b18;font:inherit}
.zmv-next>svg{width:58px;height:58px}
.zmv-next b{display:block;font:800 17px ZM Serif,'Songti SC',serif}
.zmv-next small{display:block;margin-top:2px;font:13px ZM Serif,'Songti SC',serif;color:#6a6358}
.zmv-next em{display:block;height:6px;margin-top:8px;border-radius:3px;background:#ebe5d8;overflow:hidden}
.zmv-next em i{display:block;height:100%;border-radius:3px;background:#c9932e}
.zmv-next u{display:block;margin-top:4px;text-decoration:none;font:700 12px ZM Num,ZM Serif,Georgia,serif;color:#8a8275}
.zmv-next strong{display:inline-flex;align-items:center;gap:3px;font:800 16px ZM Num,ZM Serif,Georgia,serif;color:#a57a1f}
.zmv-next strong .zmw-fish{width:24px;height:15px}
.zmv-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;padding:14px 0 13px}
.zmv-row+.zmv-row{border-top:1px solid #efe7d9}
.zmv-row button{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:0 2px;border:0;background:none;cursor:pointer;color:#a69c8a;font:inherit;-webkit-tap-highlight-color:transparent}
.zmv-row svg{position:relative;width:68px;height:68px;display:block;transition:transform .15s}
.zmv-row button:active svg{transform:scale(.94)}
.zmv-row b{margin-top:3px;font:700 14px/1.2 ZM Serif,'Songti SC',serif;white-space:nowrap}
.zmv-row small{font:11.5px/1.3 ZM Serif,'Songti SC',serif;text-align:center;color:#b3aa98;text-wrap:balance}
.zmv-row .got{color:#1d1b18}.zmv-row .got small{color:#8a8172}
.zmv-row .now b{color:#1d1b18}.zmv-row .now small{color:#a57a1f}.zmv-row .now small.n{font:700 12.5px/1.3 ZM Num,ZM Serif,Georgia,serif}
.zmv-row button .zmv-ln{position:absolute;top:32px;right:calc(50% + 38px);width:calc(100% - 76px);height:4px;border-radius:2px;background:#ebe5d8;overflow:hidden}
.zmv-ln u{display:block;height:100%;border-radius:2px;background:#c9932e}
@media(min-width:380px){.zmv-row small{word-break:keep-all}}
@media(min-width:700px){.zmv-all{display:grid;grid-template-columns:1fr 1fr;column-gap:28px}.zmv-all>.zmv-row:nth-child(2){border-top:0}}
.zmv-bg{position:relative;width:min(312px,100%);padding:26px 18px 16px;border:1.5px solid #1d1b18;border-radius:22px;box-shadow:0 3px 0 #1d1b18;background:#fffdf8;color:#1d1b18;text-align:center;overflow:hidden;box-sizing:border-box}
.zmv-bg .art{position:relative;display:grid;place-items:center;height:150px}
.zmv-bg .art span{position:relative;display:block;width:146px;height:146px}
.zmv-bg .art span svg{width:100%;height:100%;display:block}
.zmv-bg.is-got .art span{filter:drop-shadow(0 8px 8px rgba(29,27,24,.26))}
.zmv-bg .art>i{display:none}
.zmv-bg.is-got .art>i{display:block;position:absolute;left:50%;top:50%;width:330px;height:330px;margin:-165px;border-radius:50%;background:repeating-conic-gradient(var(--m) 0 8deg,transparent 8deg 22.5deg);opacity:.3;-webkit-mask:radial-gradient(circle,#000 34%,transparent 70%);mask:radial-gradient(circle,#000 34%,transparent 70%);animation:zmvSpin 40s linear infinite}
@keyframes zmvSpin{to{transform:rotate(360deg)}}
.zmv-bg h3{position:relative;margin:14px 0 5px;font:700 22px/1.2 ZM Serif,'Songti SC',serif;letter-spacing:.08em}
.zmv-bg p{position:relative;margin:0;font:14px/1.45 ZM Serif,'Songti SC',serif;color:#6a6358}
.zmv-bg .ft{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:76px}
.zmv-bg .ft>span{display:flex;align-items:center;gap:10px}
.zmv-bg .ft small{font:400 13px/1 ZM Num,ZM Serif,Georgia,serif;color:#8a8172}
.zmv-bg .pg{display:block;width:130px;height:7px;border-radius:4px;background:#ebe5d8;overflow:hidden}
.zmv-bg .pg u{display:block;height:100%;border-radius:4px;background:#c9932e}
.zmv-bg .ft em{display:inline-flex;align-items:center;gap:4px;font:800 17px/1 ZM Num,ZM Serif,Georgia,serif;font-style:normal;color:#a57a1f}
.zmv-bg .ft em .zmw-fish{width:26px;height:16px}
.zmv-bg .ft em svg:not(.zmw-fish){width:15px;height:15px}
.zmv-bg .ft em.off{font-size:14px;color:#a69c8a}.zmv-bg .ft em.off .zmw-fish{width:21px;height:13px;opacity:.6}
.zmv-bg .ld{position:relative;display:flex;justify-content:center;gap:12px;padding-top:12px;border-top:1px solid #ebe5d8}
.zmv-bg .ld button{appearance:none;padding:4px;border:1.5px solid transparent;border-radius:50%;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zmv-bg .ld .on{border-color:#1d1b18}
.zmv-bg .ld svg{width:46px;height:46px;display:block}
.zmv-bg .ld.is-many{gap:2px}.zmv-bg .ld.is-many button{flex:0 1 48px;min-width:0;padding:3px}.zmv-bg .ld.is-many svg{width:100%;height:auto}
.zmv-bg.zmps{overflow:visible;border:0;box-shadow:0 0 0 1px rgba(29,27,24,.08),0 20px 46px rgba(29,27,24,.28);padding:0 18px 16px}
.zmv-bg.zmps>.zmps-sc{margin:0 -18px}
.zmv-bg.zmps .art{height:auto;display:block}.zmv-bg.zmps .art span{width:100%;height:auto;aspect-ratio:1}.zmv-bg.zmps .art>i{display:none}
.zmv-bg.zmps h3{margin-top:10px}
@media(max-height:480px){.zmv-bg{padding:14px 18px 10px}.zmv-bg .art{height:100px}.zmv-bg .art span{width:98px;height:98px}.zmv-bg h3{margin-top:8px;font-size:19px}.zmv-bg .ft{min-height:62px}.zmv-bg .ld{padding-top:8px}.zmv-bg .ld svg{width:36px;height:36px}}
@media(prefers-reduced-motion:reduce){.zmv-bg .art>i{animation:none}}
@media(max-width:360px){.zmv-st.is-big{--w:84px}.zmv-st{--w:56px}}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="#3f7a52" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TN = ['', '铜', '银', '金'];
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still=1/.test(location.search); } catch (_) { return false; } };
  // 每一档哪天拿到的：翻流水里的「勋章奖励」那几条（流水只留最近一段，更早拿到的查不到就不写日子）
  function dates(p) { const o = {}; ((p && p.ledger) || []).forEach((x) => { if (x.why === 'badge' && x.badge && x.at && !o[x.badge]) o[x.badge] = x.at; }); return o; }
  // 下一个：离下一档最近的（一样近挑档低的；服务器没给进度的系列不算）
  const near = (ss) => ss.filter((x) => x.tier < 3 && x.goal).sort((a, b) => b.k - a.k || a.tier - b.tier)[0] || ss.find((x) => x.tier < 3) || null;
  // 某一档拿到的都有谁：最高就停在这一档的在前，新拿到的在前
  const tierGot = (ss, dt, t) => ss.filter((x) => x.tier >= t).sort((a, b) => (b.tier === t) - (a.tier === t) || (dt[b.tiers[t - 1].id] || 0) - (dt[a.tiers[t - 1].id] || 0));
  let lastP = null;

  function html(p, K) {
    once();
    lastP = p;
    const { W, MD, esc, fmt, scene, sec } = K, FISH = W().FISH;
    const ss = K.seriesState(p.badgeList), dt = dates(p), got = ss.reduce((a, x) => a + x.tier, 0);
    const far = ss.slice().sort((a, b) => b.tier - a.tier || b.k - a.k), used = [];
    const stand = (x, y, t, big) => {
      const g = tierGot(ss, dt, t), one = g[0] || far.find((z) => !used.includes(z) && z.tier < t) || ss[0];
      used.push(one);
      const back = (z, c) => (z ? '<u class="' + c + '">' + MD().svg(z.sid, t) + '</u>' : '');
      return '<button type="button" class="zmv-st' + (big ? ' is-big' : '') + (g.length ? '' : ' off') + '" data-md="' + one.sid + '" data-tier="' + t + '" data-t="' + (t - 1) + '" style="left:' + x + '%;top:' + y + '%" aria-label="' + TN[t] + '牌 ' + g.length + ' 枚">' +
        '<span>' + back(g[1], 'l') + back(g[2], 'r') + '<u>' + MD().svg(one.sid, g.length ? t : 0) + '</u></span><s></s><b>' + TN[t] + '牌<em>' + g.length + '</em></b></button>';
    };
    const P = [[6, 86], [26, 74], [50, 62], [74, 74], [94, 86]];
    const nx = near(ss), nt = nx ? nx.tiers[nx.tier] : null;
    const cnt = (x) => fmt(x.prog) + ' / ' + fmt(x.goal);
    const brk = (t) => esc(t).replace(/[，、）]/g, '$&<wbr>').replace(/（/g, '<wbr>（');   // 苹果内核配 keep-all 在「、」「）」处也不折行：自己标出能折的地方
    const row = (x) => '<div class="zmv-row">' + x.tiers.map((t, i) => {
      const now = !t.got && i === x.tier;
      return '<button type="button" data-md="' + x.sid + '" data-t="' + i + '" class="' + (t.got ? 'got' : now ? 'now' : '') + '">' +
        (i ? '<i class="zmv-ln"><u style="width:' + (t.got ? 100 : now ? Math.round(x.k * 100) : 0) + '%"></u></i>' : '') +
        MD().svg(x.sid, t.got ? i + 1 : 0, now ? { prog: x.k } : null) + '<b>' + esc(t.name) + '</b>' +
        (now && x.goal > 1 ? '<small class="n">' + cnt(x) + '</small>' : '<small>' + brk(t.how) + '</small>') + '</button>';
    }).join('') + '</div>';
    const sc = scene({ big: got, unit: '/ ' + MD().total, pts: P, extra: stand(50, 62, 3, true) + stand(24, 75, 2) + stand(76, 75, 1) });
    return '<div class="zmp-in zmp-v">' + (calm() ? sc : sc.replace('<div class="zsc">', '<div class="zsc is-in">')) +
      '<div class="zmp-vb">' + (nt ? sec('下一个') + '<button type="button" class="zmv-next" data-md="' + nx.sid + '" data-t="' + nx.tier + '">' + MD().svg(nx.sid, 0, { prog: nx.k }) + '<span><b>' + esc(nt.name) + '</b><small>' + esc(nt.how) + '</small>' +
        (nx.goal > 1 ? '<em><i style="width:' + Math.max(nx.k ? 4 : 0, Math.round(nx.k * 100)) + '%"></i></em><u>' + cnt(nx) + '</u>' : '') + '</span><strong>' + FISH + '+' + fmt(nt.reward) + '</strong></button>' : '') +
      sec('全部勋章') + '<div class="zmv-all">' + ss.map(row).join('') + '</div></div></div>';
  }

  function click(e, K) {
    const b = e.target.closest('[data-md]');
    if (!b || !lastP) return false;
    big(b.dataset, K);
    return true;
  }

  function big(ds, K) {
    const { W, MD, esc, fmt } = K, FISH = W().FISH;
    const ss = K.seriesState(lastP.badgeList), dt = dates(lastP), x = ss.find((y) => y.sid === ds.md);
    if (!x) return;
    const tier = +ds.tier || 0, g = tier ? tierGot(ss, dt, tier) : [];
    let list, on = 0;
    if (g.length) list = g.map((y) => [y, tier - 1]);
    else { list = [0, 1, 2].map((i) => [x, i]); on = ds.t != null && ds.t !== '' ? +ds.t : Math.max(0, x.tier - 1); }
    const PP = root.ZMPop && root.ZMPop.on ? root.ZMPop : null, host = K.body() && K.body().parentNode;
    if (!host) return;
    const m = document.createElement('div');
    m.className = 'zmp-bmask zmv-mk';
    m.innerHTML = '<div class="zmv-bg" role="dialog" aria-modal="true">' + (PP ? PP.X() : '') + '<div class="art"><i></i><span></span></div><h3></h3><p></p><div class="ft"></div>' +
      (list.length > 1 ? '<div class="ld' + (list.length > 4 ? ' is-many' : '') + '">' + list.map(([y, k], i) => '<button type="button" data-i="' + i + '" aria-label="' + esc(y.tiers[k].name) + '">' + MD().svg(y.sid, y.tiers[k].got ? k + 1 : 0) + '</button>').join('') + '</div>' : '') + '</div>';
    const card = m.firstChild, art = card.querySelector('.art');
    host.appendChild(m);
    if (PP) PP.dress(card, 'day', { w: 132, dy: -4, paws: false, pop: !calm() });
    const day = (d) => { const q = new Date(d); return q.getFullYear() + '年' + (q.getMonth() + 1) + '月' + q.getDate() + '日 获得'; };
    const paint = (first) => {
      const [y, at] = list[on], t = y.tiers[at], d = dt[t.id];
      card.classList.toggle('is-got', t.got);
      if (PP) { card.classList.toggle('is-sun', t.got); card.classList.toggle('is-day', !t.got); }
      card.style.setProperty('--m', MD().METAL[at + 1][1]);
      card.setAttribute('aria-label', t.name);
      art.querySelector('span').innerHTML = MD().svg(y.sid, t.got ? at + 1 : 0);
      card.querySelector('h3').textContent = t.name;
      card.querySelector('p').textContent = t.how;
      const now = !t.got && at === y.tier && y.goal > 1;
      card.querySelector('.ft').innerHTML = t.got ? '<small>' + (d ? day(d) : '已获得') + '</small><em class="off">' + TICK + FISH + '+' + fmt(t.reward) + '</em>'
        : (now ? '<span><i class="pg"><u style="width:' + Math.max(y.k ? 4 : 0, Math.round(y.k * 100)) + '%"></u></i><small>' + fmt(y.prog) + ' / ' + fmt(y.goal) + '</small></span>' : '') + '<em>' + FISH + '+' + fmt(t.reward) + '</em>';
      card.querySelectorAll('.ld [data-i]').forEach((b) => b.classList.toggle('on', +b.dataset.i === on));
      if (calm()) return;
      if (first && !PP) card.animate([{ transform: 'scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
      art.querySelector('span').animate([{ transform: 'perspective(500px) rotateY(' + (first ? -200 : -90) + 'deg)' }, { transform: 'perspective(500px) rotateY(0)' }], { duration: first ? 720 : 360, easing: 'cubic-bezier(.2,.8,.3,1)' });
    };
    paint(true);
    m.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-i]'); if (b) { on = +b.dataset.i; paint(); } else m.remove(); });
  }

  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.medal = { html, click };
})(window);
