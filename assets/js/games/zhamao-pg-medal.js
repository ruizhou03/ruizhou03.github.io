/* 百变小咪 · 档案拆页「勋章」（?zmmn=b，2026-12-26 从 zhamao-profile.js 拆出来，好几个对话分头打磨）
 * 只管这一页长什么样：html(p, K) 返回整页；K 是档案给的工具箱（scene 景、trail 坡上排点、sec 小标题、W 钱包、fmt / sign 数字……，见 zhamao-profile.js kit()）。
 * 公用的景 / 坡线 / 顶栏 / 余额胶囊 / 红数字不在这里改（菜单那个对话管）；数据、领奖、动画还走档案原来那套 */
(function (root) {
  'use strict';
  const CSS = `
.zmv-st{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center}
.zmv-st i{width:64px;height:64px;display:block}
.zmv-st.is-big i{width:98px;height:98px}
.zmv-st svg{width:100%;height:100%;display:block;filter:drop-shadow(0 3px 4px rgba(29,27,24,.16))}
.zmv-st::after{content:'';width:2.5px;height:14px;background:#6b5a48;border-radius:1px}
.zmv-stn{position:absolute;transform:translateX(-50%);display:flex;align-items:baseline;gap:5px;font:700 14px ZM Serif,'Songti SC',serif;color:#8a7f70;white-space:nowrap}
.zmv-stn b{font:700 20px ZM Num,ZM Serif,Georgia,serif;color:#a69c8a}
.zmv-next{display:grid;grid-template-columns:58px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;padding:0;border:0;background:none;text-align:left;cursor:pointer;color:#1d1b18;font:inherit}
.zmv-next>svg{width:58px;height:58px}
.zmv-next b{display:block;font:800 17px ZM Serif,'Songti SC',serif}
.zmv-next small{display:block;margin-top:2px;font:13px ZM Serif,'Songti SC',serif;color:#6a6358}
.zmv-next em{display:block;height:6px;margin-top:8px;border-radius:3px;background:#ebe5d8;overflow:hidden}
.zmv-next em i{display:block;height:100%;border-radius:3px;background:#c9932e}
.zmv-next u{display:block;margin-top:4px;text-decoration:none;font:700 12px ZM Num,ZM Serif,Georgia,serif;color:#8a8275}
.zmv-next strong{display:inline-flex;align-items:center;gap:3px;font:800 16px ZM Num,ZM Serif,Georgia,serif;color:#a57a1f}
.zmv-next strong .zmw-fish{width:24px;height:15px}
.zmv-row{display:grid;grid-template-columns:1fr 22px 1fr 22px 1fr;align-items:start;margin:4px 0 16px}
.zmv-row button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:0;border:0;background:none;cursor:pointer;color:#a69c8a;font:inherit;-webkit-tap-highlight-color:transparent}
.zmv-row svg{width:min(70px,100%);height:auto;aspect-ratio:1;display:block;transition:transform .15s}
.zmv-row button:active svg{transform:scale(.94)}
.zmv-row b{font:700 14px ZM Serif,'Songti SC',serif;white-space:nowrap}
.zmv-row small{font:11.5px/1.3 ZM Serif,'Songti SC',serif;text-align:center;color:#b3aa98}
.zmv-row .got{color:#1d1b18}.zmv-row .got small{color:#6a6358}
.zmv-row .now b{color:#1d1b18}.zmv-row .now small{color:#a57a1f}
.zmv-ln{height:4px;margin-top:33px;border-radius:2px;background:#ebe5d8}
`;
  let css = false;
  const once = () => { if (css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  function html(p, K) {
    once();
    const { W, MD, esc, fmt, sign, MODES, ring, medal, seriesState, calHtml, fwHtml, ledHtml, ledItems, dayKey, localToday, ZMCAL, scene, trail, sec, OKI, YARN, PAW, shown } = K;
    const led = K.led(), FISH = W().FISH;
    const ss = seriesState(p.badgeList), got = (p.badgeList || []).filter((b) => b.got), cnt = [0, 0, 0, 0];
    ss.forEach((x) => x.tiers.forEach((t, i) => { if (t.got) cnt[i + 1]++; }));
    // 坡上三座台子：中间金、左银、右铜；台上摆拿到这一档的一枚（没有就是米色盲压），下面写这一档拿了几枚
    const best = (t) => { const x = ss.find((y) => y.tier >= t); return x ? MD().svg(x.sid, t) : MD().svg(ss[0] ? ss[0].sid : 'games', 0); };
    const stand = (x, y, t, nm, big) => '<span class="zmv-st' + (big ? ' is-big' : '') + '" style="left:' + x + '%;top:' + y + '%"><i>' + best(t) + '</i></span><span class="zmv-stn" style="left:' + x + '%;top:' + (y + (big ? 8 : 6)) + '%">' + nm + '<b>' + cnt[t] + '</b></span>';
    const P = [[6, 86], [26, 74], [50, 62], [74, 74], [94, 86]];
    const nx = ss.filter((x) => x.tier < 3 && x.goal).sort((a, b) => b.k - a.k)[0] || ss.find((x) => x.tier < 3);   // 离下一档最近的（服务器没给进度的系列不算）
    const nt = nx ? nx.tiers[nx.tier] : null;
    const row = (x) => '<div class="zmv-row">' + x.tiers.map((t, i) => '<button type="button" data-ser="' + x.sid + '" class="' + (t.got ? 'got' : i === x.tier ? 'now' : '') + '">' + MD().svg(x.sid, t.got ? i + 1 : 0, !t.got && i === x.tier ? { prog: x.k } : null) + '<b>' + esc(t.name) + '</b><small>' + esc(t.how) + '</small></button>').join('<i class="zmv-ln"></i>') + '</div>';
    return '<div class="zmp-in zmp-v">' + scene({ big: got.length, unit: '/ ' + MD().total, pts: P, extra: stand(50, 62, 3, '金', true) + stand(24, 75, 2, '银') + stand(76, 75, 1, '铜') }) +
      '<div class="zmp-vb">' + (nt ? sec('下一个') + '<button type="button" class="zmv-next" data-ser="' + nx.sid + '">' + medal(nx) + '<span><b>' + esc(nt.name) + '</b><small>' + esc(nt.how) + '</small>' +
        (nt.goal > 1 ? '<em><i style="width:' + Math.round(nx.k * 100) + '%"></i></em><u>' + fmt(nx.prog) + ' / ' + fmt(nt.goal) + '</u>' : '') + '</span><strong>' + FISH + '+' + fmt(nt.reward) + '</strong></button>' : '') +
      sec('全部勋章') + ss.map(row).join('') + '</div></div>';
  }
  root.ZhamaoPages = root.ZhamaoPages || {};
  root.ZhamaoPages.medal = { html };
})(window);
