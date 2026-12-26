/* 百变小咪 · 猫咪档案（window.ZhamaoProfile，2026-11-22）
 * 用户：档案要内嵌在游戏里，不能跳到网站的个人页（像进了另一个系统）。所以这是游戏页里的一层面板：
 * 从右边滑进来盖住游戏，左上角折号退回。⚠️ 不碰浏览器历史（不 pushState、不跳页）：微信 / iOS 浏览器一有历史记录，
 * 屏幕最下面就会冒出一条前进后退的左右箭头条（2026-11-22 用户：很丑）。
 * 内容（2026-11-22 用户挑定第二轮「甲」四块）：头像 + 一排徽章（点开看怎么拿、进度、奖励）+ 余额；签到七格 + 近四周活跃；玩法胜率环（2026-11-23 用户：「最近对局」拿掉，只留看得出东西的图）；
 * 流水折叠，标题旁一条余额走势细线。
 * 数据走 ZhamaoWallet.profile()（zircon-urge /api/zmw?action=profile）。登录用站点的登录弹层（游戏页里也挂了 auth.html），不离开游戏。 */
(function (root) {
  'use strict';
  const W = () => root.ZhamaoWallet || null;
  const AV = () => root.GongzhuAvatars || null;
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = (x) => Math.round(Math.abs(x || 0)).toLocaleString('en-US');
  const sign = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(x);
  const MODES = [['classic', '经典', '#c8463a'], ['flux', '百变', '#8e4a9c'], ['roles', '角色', '#e58e46'], ['team', '组队', '#2f4a6d']];   // 由便宜到贵，和主菜单玩法牌一个顺序

  const CSS = `
/* ?zmcal=b 签到月历（2026-12-15 照拱猪 ?gzsq=b：格子正方、日期居中放大、小鱼干 + 数缩小在下） */
.zmp-week.zmp-cal{gap:4px}
.zmp-cal .mo{grid-column:1/-1;font:700 14px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;margin:0 0 2px}
.zmp-cal em{font:600 11px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;font-style:normal;color:#8a8275;text-align:center;padding:2px 0 4px}
.zmp-cal>i,.zmp-cal>button{position:relative;aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:9px;background:#f3eee3;border:1.5px solid transparent;font:inherit;color:#6a6358;padding:0;min-width:0}
.zmp-cal>i.pad{background:none}
.zmp-cal u{text-decoration:none;font:800 15px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:lining-nums}
.zmp-cal b{display:flex;align-items:center;gap:1px;font:700 9.5px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:lining-nums}
.zmp-cal b .zmw-fish{width:13px;height:8px}
.zmp-cal .ck{background:#1d1b18;color:#f3eee3}
.zmp-cal .ck.now{box-shadow:0 0 0 2px #b4392c}
.zmp-cal .fu{color:#b3aa98}
.zmp-cal .fu b .zmw-fish{opacity:.45}
.zmp-cal .big b{color:#c9932e}
.zmp-cal .ck.big b{color:#e9b949}
.zmp-cal .tdy{border-color:#b4392c;background:#fbeeea;color:#b4392c;cursor:pointer}
.zmp-cal .mk{border:1.5px dashed #b4392c;background:#fffdf8;color:#1d1b18;cursor:pointer}
.zmp-cal .mk s{text-decoration:none;font:700 10px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#b4392c;margin-top:2px}
.zmp-cal .miss{color:#c9c0ae}

.zmp-ring svg{max-width:80px}
.zmp{position:fixed;inset:0;z-index:var(--zmz-page,200);background:#f3eee3;color:#1d1b18;display:flex;flex-direction:column;font-family:ZM Serif,'Songti SC','STSong','Noto Serif SC','Noto Serif CJK SC','Source Han Serif SC','PingFang SC',serif;-webkit-user-select:none;user-select:none;transform:translateX(100%);transition:transform .32s cubic-bezier(.3,.8,.3,1)}
.zmp.is-on{transform:none}
.zmp[hidden]{display:none}
@media(prefers-reduced-motion:reduce){.zmp{transition:none}}
.zmp *{box-sizing:border-box;min-width:0}
.zmp-top{flex:none;display:flex;align-items:center;gap:6px;padding:calc(env(safe-area-inset-top,0px) + 8px) 14px 6px calc(env(safe-area-inset-left,0px) + 8px)}
.zmp-x{width:44px;height:44px;border:0;background:none;padding:0;cursor:pointer;display:grid;place-items:center;border-radius:50%}
.zmp-x svg{width:30px;height:30px}
.zmp-x:active svg{transform:scale(.92)}
.zmp-mini{display:inline-flex;align-items:center;gap:5px;margin:0 auto;padding:5px 11px 5px 8px;border-radius:999px;background:#fffdf8;border:1.5px solid #1d1b18;font:700 16px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums;opacity:0;transform:translateY(-4px) scale(.92);transition:opacity .2s,transform .2s;pointer-events:none}
.zmp-mini.on{opacity:1;transform:none}
.zmp-mini .zmw-fish{width:26px;height:16px}
.zmp-topr{margin-left:auto;display:flex;align-items:center;gap:8px;padding-right:env(safe-area-inset-right,0px)}
.zmp-top h2{margin:0;font-size:22px;font-weight:900;letter-spacing:.04em}
.zmp-body{flex:1;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:4px 14px calc(env(safe-area-inset-bottom,0px) + 24px)}
.zmp-in{max-width:760px;margin:0 auto}
.zmp-card{background:#fffdf8;border:1.5px solid #1d1b18;border-radius:18px;padding:14px;box-shadow:0 3px 0 #1d1b18}
.zmp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
.zmp-grid .wide{grid-column:1/-1}
@media(max-width:620px){.zmp-grid{grid-template-columns:minmax(0,1fr)}}
.zmp-hero{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;background:#f8f4ea}
.zmp-av{width:60px;height:60px;border-radius:50%;overflow:hidden;border:2px solid #1d1b18;background:#ebe5d8;display:grid;place-items:center;font-size:22px;font-weight:900}
.zmp-av svg{width:100%;height:100%;display:block}
.zmp-nick{font-size:19px;font-weight:900;line-height:1.2}
.zmp-login{border:1.5px solid #b4392c;color:#b4392c;background:#fffdf8;border-radius:999px;padding:7px 15px;font:700 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zmp-logout{display:block;margin:18px auto 6px;padding:8px 18px;border:0;background:transparent;color:#8a8275;font:500 13px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.zmp-bal{text-align:right}
.zmp-bal .n b{font:inherit;display:inline-block}
.zmp-bal .n{display:inline-flex;align-items:center;gap:8px;font:900 clamp(30px,8vw,42px)/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zmp-bal .zmw-fish{width:46px;height:29px}
.zmp-bal .sub{display:flex;gap:10px;justify-content:flex-end;margin-top:6px;font:700 13px/1 ZM Num,ZM Serif,Georgia,serif;color:#6a6358}
.zmp-bal .up{color:#3f7a52}.zmp-bal .dn{color:#b4392c}
@media(max-width:480px){.zmp-hero{grid-template-columns:auto minmax(0,1fr)}.zmp-bal{grid-column:1/-1;text-align:left}.zmp-bal .sub{justify-content:flex-start}}
.zmp-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;font-size:15px;font-weight:700}
.zmp-h small{font:600 12px ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.zmp-day{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 0 7px;border:1.5px solid #d9cfbd;border-radius:14px;background:#f3eee3;font:700 13px/1 ZM Num,ZM Serif,Georgia,serif;color:#6a6358;cursor:default}
.zmp-day .zmw-fish{width:26px;height:16px;opacity:.35}
.zmp-day.is-done{background:#1d1b18;border-color:#1d1b18;color:#f3eee3}
.zmp-day.is-done .zmw-fish{opacity:1}
.zmp-day.is-now{border-color:#b4392c;color:#b4392c;background:#fffdf8;cursor:pointer;box-shadow:0 0 0 3px rgba(180,57,44,.18)}
.zmp-day.is-now .zmw-fish{opacity:1}
.zmp-task{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;padding:9px 10px 9px 12px;border:1.5px solid #d9cfbd;border-radius:14px;background:#f3eee3;font:600 14px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-task b{display:inline-flex;align-items:center;gap:4px;margin-left:8px;font:700 14px/1 ZM Num,ZM Serif,Georgia,serif;color:#6a6358}
.zmp-task b .zmw-fish{width:22px;height:14px}
.zmp-task.is-ready{border-color:#b4392c;background:#fffdf8;color:#1d1b18;box-shadow:0 0 0 3px rgba(180,57,44,.12)}
.zmp-task.is-ready b{color:#3f7a52}
.zmp-task button{cursor:pointer;flex:none;min-width:5.4em;text-align:center;padding:8px 14px;border-radius:999px;border:1.5px solid #1d1b18;background:#b4392c;color:#fffdf8;font:600 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;box-shadow:0 2px 0 #1d1b18}
.zmp-task button.go{background:#fffdf8;color:#1d1b18}
.zmp-task button:active{transform:translateY(2px);box-shadow:none}
/* 领过 / 暂时领不了（2026-11-27 用户：「已领取」要在原来按钮的位置、居中，按钮样子留着、整颗变灰） */
.zmp-task em{flex:none;min-width:5.4em;text-align:center;padding:8px 14px;border-radius:999px;border:1.5px solid #cfc6b6;background:#ebe5d8;color:#a69c8a;font:600 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;font-style:normal;box-shadow:0 2px 0 #cfc6b6}
.zmp-day.is-big{background-image:radial-gradient(circle at 50% 30%,rgba(227,168,63,.28),transparent 70%)}
@media(prefers-reduced-motion:no-preference){.zmp-day.is-now{animation:zmpPulse 1.6s ease-in-out infinite}@keyframes zmpPulse{50%{box-shadow:0 0 0 7px rgba(180,57,44,.08)}}}
.zmp-spark{position:relative;height:118px}
.zmp-spark svg{position:absolute;inset:0;width:100%;height:100%}
.zmp-heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,minmax(0,1fr));gap:3px}
.zmp-heat i{aspect-ratio:1;border-radius:3px;background:#ebe5d8}
.zmp-heat i.l1{background:#f0c9bb}.zmp-heat i.l2{background:#dc8b76}.zmp-heat i.l3{background:#c4553f}.zmp-heat i.l4{background:#b4392c}.zmp-heat i.fut{background:transparent}
.zmp-rings{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;text-align:center}
.zmp-ring svg{width:100%;max-width:88px;height:auto}
.zmp-ring b{display:block;font-size:14px}
.zmp-ring small{color:#6a6358;font:700 12px ZM Num,ZM Serif,Georgia,serif}
.zmp-bars{display:grid;gap:10px}
.zmp-bar{display:grid;grid-template-columns:3em minmax(0,1fr) 3.2em;gap:8px;align-items:center;font-size:14px}
.zmp-bar .t{height:14px;border-radius:7px;background:#ebe5d8;overflow:hidden}
.zmp-bar .t i{display:block;height:100%;border-radius:7px;background:#1d1b18}
.zmp-bar span:last-child{text-align:right;font:700 14px ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zmp-recs{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:8px}
.zmp-rec{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px 7px;border-radius:14px;background:#f3eee3;border:1.5px solid #d9cfbd}
.zmp-rec .m{position:absolute;top:6px;left:6px;width:8px;height:8px;border-radius:50%}
.zmp-rec .rk{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font:700 14px/1 ZM Num,ZM Serif,Georgia,serif;background:#ebe5d8;color:#6a6358}
.zmp-rec .rk.g1{background:#e9c46a;color:#6b4a12}.zmp-rec .rk.g2{background:#cfd3d9;color:#4b5058}.zmp-rec .rk.g3{background:#d9a477;color:#5e3517}
.zmp-rec .rk svg{width:18px;height:18px}
.zmp-rec .d{font:700 13px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zmp-rec .d.up{color:#3f7a52}.zmp-rec .d.dn{color:#b4392c}
.zmp-rec .nn{font:600 11px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-legend{display:flex;gap:12px;flex-wrap:wrap;margin-top:8px;font:12px ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px}
.zmp details{margin-top:14px}
.zmp summary{cursor:pointer;font-size:15px;font-weight:700;padding:6px 0}
.zmp-led{list-style:none;margin:6px 0 0;padding:0}
.zmp-led li{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:8px;align-items:center;padding:7px 0;border-bottom:1px dashed #d9cfbd;font-size:14px}
.zmp-led .ic{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#ebe5d8}
.zmp-led .ic svg{width:15px;height:15px}
.zmp-led time{color:#6a6358;font:12px ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;white-space:nowrap}
.zmp-led b{font:700 14px ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums;white-space:nowrap;text-align:right;min-width:3.5em}
.zmp-led b.up{color:#3f7a52}.zmp-led b.dn{color:#b4392c}
.zmp-empty{color:#6a6358;font:14px ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;text-align:center;padding:12px 0}
/* 加载态（2026-12-01 用户：登录后档案还在拉，要看得出是在努力加载、不是卡死）：不写字——
 * 顶上一根红线、毛线团滚着走（和加载页同一套）；下面按真档案的排法摆一份「空架子」，头像名字先用本机的，其余灰条一格格扫光。
 * 慢了（5 秒）：毛线团放慢，线下冒信号图标 + 圆形重试键；断了：线断、毛线团掉下来，重试键变红 */
.zmp-yarn{margin:-6px 4px 0}
.zmp-yl{position:relative;height:22px;margin:0 4px 8px}
.zmp-yl .rail{position:absolute;left:0;right:0;top:10px;height:2px;border-radius:2px;background:rgba(29,27,24,.1)}
/* 毛线不是笔直的（2026-12-01 用户）：带一点点很小的起伏 */
.zmp-yl .line{position:absolute;left:0;top:7px;height:8px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='8' viewBox='0 0 96 8'%3E%3Cpath d='M0 4q12 -1.5 24 0t24 0t24 0t24 0' fill='none' stroke='%23b4392c' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") 0 0/96px 8px repeat-x;width:0;animation:zmpYl 9s cubic-bezier(.1,.7,.2,1) forwards}
.zmp-yl .ball{position:absolute;top:0;left:0;width:22px;height:22px;margin-left:-11px;animation:zmpYb 9s cubic-bezier(.1,.7,.2,1) forwards}
.zmp-yl .ball svg{width:22px;height:22px;display:block;animation:zmpRoll 1.4s linear infinite}
@keyframes zmpYl{to{width:90%}}
@keyframes zmpYb{to{left:90%}}
@keyframes zmpRoll{to{transform:rotate(360deg)}}
.zmp-yl .tail{display:none;position:absolute;top:9px;width:22px;height:20px}
.zmp-sk.is-slow .zmp-yl .ball svg{animation-duration:4.5s}
.zmp-sk.is-bad .zmp-yl .line{animation:zmpSnap .3s ease-out forwards}
@keyframes zmpSnap{from{width:var(--at,60%)}to{width:calc(var(--at,60%) - 10px)}}
.zmp-sk.is-bad .zmp-yl .tail{display:block;left:calc(var(--at,60%) - 10px);animation:zmpTail .45s ease-out both}
@keyframes zmpTail{from{opacity:0;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(0)}}
.zmp-sk.is-bad .zmp-yl .ball{animation:zmpDrop .6s ease-in forwards}
.zmp-sk.is-bad .zmp-yl .ball svg{animation:zmpRollEnd .6s ease-out forwards}
@keyframes zmpRollEnd{from{transform:rotate(0)}to{transform:rotate(130deg)}}
@keyframes zmpDrop{from{top:0;left:var(--at,60%)}55%{top:18px}75%{top:12px}to{top:16px;left:calc(var(--at,60%) + 16px)}}
.zmp-skrow{display:flex;align-items:center;justify-content:center;gap:12px;height:0;overflow:hidden;opacity:0;color:#2f4a6d;transition:height .3s,opacity .3s,margin .3s}
.zmp-sk.is-slow .zmp-skrow,.zmp-sk.is-bad .zmp-skrow{height:46px;opacity:1;margin:2px 0 12px}
.zmp-skrow>svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.zmp-skrow .off{display:none}
.zmp-sk.is-bad .zmp-skrow{color:#b4392c}
.zmp-sk.is-bad .zmp-skrow .weak{display:none}.zmp-sk.is-bad .zmp-skrow .off{display:block}
.zmp-sk.is-slow .zmp-skrow .weak path{animation:zmpSig 1.8s ease-in-out infinite}
.zmp-sk.is-slow .zmp-skrow .weak path:nth-child(2){animation-delay:.2s}.zmp-sk.is-slow .zmp-skrow .weak path:nth-child(1){animation-delay:.4s}
@keyframes zmpSig{0%,100%{opacity:.25}50%{opacity:1}}
.zmp-retry{width:44px;height:44px;flex:none;padding:0;border-radius:50%;border:1.5px solid #1d1b18;background:#fffdf8;color:#1d1b18;box-shadow:0 2px 0 #1d1b18;cursor:pointer;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
.zmp-retry svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.zmp-retry:active{transform:translateY(2px);box-shadow:none}
.zmp-sk.is-bad .zmp-retry{background:#b4392c;color:#fffdf8;box-shadow:0 2px 0 #1d1b18,0 0 0 5px rgba(180,57,44,.14)}
.zmp-skb{display:block;border-radius:6px;background:linear-gradient(100deg,#ebe5d8 30%,#f8f4ea 50%,#ebe5d8 70%);background-size:300% 100%;animation:zmpSkb 1.5s linear infinite}
@keyframes zmpSkb{from{background-position:100% 0}to{background-position:0 0}}
.zmp-sk .zmp-av,.zmp-sk .zmp-nick{cursor:default}
.zmp-sk .zmp-bal .n{gap:8px}
.zmp-sk .zmp-ring svg circle{animation:zmpSkp 1.5s ease-in-out infinite}
.zmp-sk .zmp-ring b{color:#a69c8a}
.zmp-sk .zmp-ring:nth-child(2) circle{animation-delay:.12s}.zmp-sk .zmp-ring:nth-child(3) circle{animation-delay:.24s}.zmp-sk .zmp-ring:nth-child(4) circle{animation-delay:.36s}
.zmp-sk .zmp-day{animation:zmpSkp 1.5s ease-in-out infinite;animation-delay:calc(var(--i)*.09s)}
.zmp-sk .zmp-day .zmp-skb{animation:none;background:#e2dacb}
.zmp-sk .zmp-h{color:#a69c8a}
.zmp-skweek{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.zmp-sk .zmp-wall span{display:flex;flex-direction:column;align-items:center;gap:6px;animation:zmpSkp 1.5s ease-in-out infinite;animation-delay:calc(var(--i)*.08s)}
.zmp-skm{display:block;width:min(68px,100%);aspect-ratio:1;border-radius:50%;background:#ebe5d8;box-shadow:inset 0 0 0 5px #f3eee3,inset 0 0 0 6.5px #e2dacb}
.zmp-sk .zmp-wall .zmp-skb{animation:none;background:#ebe5d8}
@keyframes zmpSkp{0%,60%,100%{opacity:1}30%{opacity:.45}}
.zmp-sk.is-bad .zmp-skb,.zmp-sk.is-bad .zmp-day,.zmp-sk.is-bad .zmp-wall span,.zmp-sk.is-bad .zmp-ring svg circle{animation:none}
.zmp-sk.is-bad .zmp-card{opacity:.55;transition:opacity .4s}
.zmp-in:not(.zmp-sk) .zmp-ring svg circle{transition:stroke-dasharray .6s cubic-bezier(.3,.7,.3,1)}
@media(prefers-reduced-motion:reduce){.zmp-in .zmp-ring svg circle{transition:none}}
.zmp-in.is-fresh .zmp-card,.zmp-in.is-fresh>details{animation:zmpIn .28s ease-out both}
.zmp-in.is-fresh>:nth-child(2){animation-delay:.05s}.zmp-in.is-fresh>:nth-child(3),.zmp-in.is-fresh .zmp-grid .zmp-card{animation-delay:.1s}
@keyframes zmpIn{from{opacity:0;transform:translateY(6px)}}
@media(prefers-reduced-motion:reduce){.zmp-skb,.zmp-sk .zmp-day,.zmp-sk .zmp-wall span,.zmp-sk .zmp-ring svg circle,.zmp-yl .ball svg,.zmp-in.is-fresh .zmp-card{animation:none}}
.zmp-act{display:grid;grid-template-columns:repeat(28,minmax(0,1fr));gap:2px;margin-top:8px}
.zmp-act i{position:relative;aspect-ratio:1;border-radius:3px;background:#ebe5d8}
.zmp-act i.ck{background:#1d1b18}
.zmp-act i.now{box-shadow:0 0 0 1.5px #b4392c}
.zmp-lf{display:flex;gap:6px;margin:8px 0 2px}
.zmp-lf button{border:1.5px solid #d9cfbd;background:#f3eee3;color:#6a6358;border-radius:999px;padding:6px 13px;font:600 13px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zmp-lf button.on{border-color:#1d1b18;background:#1d1b18;color:#f3eee3}
.zmp-lday{display:flex;justify-content:space-between;align-items:baseline;margin:14px 0 0;padding-bottom:4px;border-bottom:1.5px solid #1d1b18;font:700 13px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#1d1b18}
.zmp-lday b{font:700 13px ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zmp-lday b.up{color:#3f7a52}.zmp-lday b.dn{color:#b4392c}
.zmp-led li.g{cursor:pointer}
.zmp-led .nm small{display:block;margin-top:2px;font:12px/1.2 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-led .nm small.warn{color:#b4392c}
.zmp-led li .parts{grid-column:2/-1;display:none;font:12px/1.6 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-led li.open .parts{display:block}
.zmp-led li .parts span{display:flex;justify-content:space-between}
.zmp-led li .parts em{font-style:normal}
.zmp-led li .parts b{font:600 12px ZM Num,ZM Serif,Georgia,serif;min-width:0;color:#6a6358}
.zmp-lmore{display:block;width:100%;margin-top:10px;padding:10px;border:1.5px dashed #d9cfbd;border-radius:12px;background:none;color:#6a6358;font:600 14px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer}
.zmp-ledsum{display:flex;align-items:center;gap:10px}
.zmp-ledsum .sp{flex:1;height:28px;min-width:60px}
.zmp-ledsum .sp svg{width:100%;height:100%;display:block}
.zmp details.zmp-card{margin-top:12px}
.zmp-bmask{position:absolute;inset:0;z-index:2;background:rgba(29,27,24,.28);display:flex;align-items:center;justify-content:center;padding:20px}
.zmp-bcard{width:min(320px,100%);background:#fffdf8;border:1.5px solid #1d1b18;border-radius:18px;box-shadow:0 3px 0 #1d1b18;padding:18px 16px 16px;text-align:center}
.zmp-bcard .big svg{width:120px;height:120px;filter:drop-shadow(0 4px 6px rgba(29,27,24,.18))}
.zmp-bcard h3{margin:4px 0 2px;font-size:21px;letter-spacing:.04em}
.zmp-bcard .how{font:14px/1.4 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#6a6358}
.zmp-bcard .lad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:14px}
.zmp-bcard .lad div{border:1.5px solid #d9cfbd;border-radius:12px;padding:8px 2px 7px;background:#f3eee3;color:#a69c8a;display:flex;flex-direction:column;align-items:center;gap:3px}
.zmp-bcard .lad svg{width:38px;height:38px;display:block}
.zmp-bcard .lad span{font:700 12.5px/1.2 ZM Serif,Georgia,serif}
.zmp-bcard .lad i{display:inline-flex;align-items:center;gap:3px;font:700 12px/1 ZM Num,ZM Serif,Georgia,serif;font-style:normal;color:#6a6358;min-height:16px}
.zmp-bcard .lad i .zmw-fish{width:18px;height:11px}
.zmp-bcard .lad i svg{width:16px;height:16px}
.zmp-bcard .lad .got{background:#fffdf8;border-color:#1d1b18;color:#1d1b18}
.zmp-bcard .lad .now{background:#fffdf8;border-color:#b4392c;color:#1d1b18}
.zmp-bcard .lad .now i{color:#3f7a52}
.zmp-bcard .pg{height:6px;border-radius:3px;background:#ebe5d8;overflow:hidden;margin:12px 6px 4px}
.zmp-bcard .pg i{display:block;height:100%;border-radius:3px}
.zmp-bcard .pn{font:700 13px ZM Num,ZM Serif,Georgia,serif;color:#6a6358}
.zmp-medals{margin-top:12px}
.zmp-h2{margin:16px 0 0;padding-top:12px;border-top:1px dashed #d9cfbd}
.zmp-h2+.zmp-task{margin-top:8px}
.zmp-wall{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 6px;text-align:center}
.zmp-wall button{border:0;background:none;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;color:#1d1b18;-webkit-tap-highlight-color:transparent}
.zmp-wall svg{width:min(68px,100%);height:auto;aspect-ratio:1;display:block;transition:transform .15s}
.zmp-wall button:active svg{transform:scale(.94)}
.zmp-wall b{font:700 12.5px/1.2 ZM Serif,Georgia,serif;white-space:nowrap}
.zmp-wall .off b{color:#a69c8a}
@media(min-width:621px){.zmp-wall{grid-template-columns:repeat(8,minmax(0,1fr))}}
/* 第一格（2026-11-27 第四版，用户：左半列太空、要想好 8 枚勋章全齐怎么排）：上半「身份」整行——头像在左，右边自上而下 名字 / 勋章（一行排到 8 枚，像一摞硬币微微叠着）/ 余额；
 * 下半虚线隔开，四个玩法胜率环一排。宽屏（≥620）身份在左、四个环在右 */
.zmp-hero3{display:flex;flex-direction:column;gap:14px;background:#f8f4ea}
.zmp-id{display:flex;align-items:center;gap:14px;min-width:0}
.zmp-id .zmp-av{flex:none;width:84px;height:84px;padding:0;border:2px solid #1d1b18;background:#ebe5d8;cursor:pointer;transition:transform .12s;-webkit-tap-highlight-color:transparent}
.zmp-id .zmp-av:active{transform:scale(.95)}
.zmp-id .info{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.zmp-id .zmp-nick{display:inline-flex;align-items:center;gap:5px;max-width:100%;border:0;background:none;padding:0;margin:0;color:inherit;cursor:pointer;white-space:nowrap;font-family:inherit;font-size:20px;font-weight:900;line-height:1.2;-webkit-tap-highlight-color:transparent}
.zmp-id .zmp-nick span{overflow:hidden;text-overflow:ellipsis}
.zmp-id .zmp-nick svg{flex:none;width:14px;height:14px;opacity:.45}
.zmp-tops{display:flex;padding-left:2px}
.zmp-tops button{position:relative;flex:none;width:30px;height:30px;padding:0;margin-left:-6px;border:0;background:#f8f4ea;cursor:pointer;border-radius:50%;box-shadow:0 0 0 2px #f8f4ea;-webkit-tap-highlight-color:transparent}
.zmp-tops button:first-child{margin-left:0}
.zmp-tops svg{width:30px;height:30px;display:block}
.zmp-hero3 .zmp-bal{text-align:left;margin-top:2px}
.zmp-hero3 .zmp-bal .n{font-size:clamp(26px,7.6vw,38px);gap:6px}
.zmp-hero3 .zmp-bal .zmw-fish{width:38px;height:24px}
.zmp-hero3 .zmp-rings{grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding-top:12px;border-top:1px dashed #d9cfbd}
.zmp-hero3 .zmp-ring svg{width:min(66px,100%);max-width:none;display:block;margin:0 auto}
.zmp-hero3 .zmp-ring b{margin-top:3px;font-size:13px;white-space:nowrap}
.zmp-hero3 .zmp-ring b small{margin-left:2px;font-size:10.5px}
@media(max-width:374px){.zmp-id{gap:10px}.zmp-id .zmp-av{width:64px;height:64px}.zmp-id .zmp-nick{font-size:17px}.zmp-tops svg,.zmp-tops button{width:25px;height:25px}.zmp-hero3 .zmp-bal .n{font-size:24px;gap:4px}.zmp-hero3 .zmp-bal .zmw-fish{width:32px;height:20px}.zmp-hero3 .zmp-ring b{font-size:11.5px}.zmp-hero3 .zmp-ring b small{font-size:9.5px;margin-left:1px}}
@media(min-width:620px){.zmp-hero3{flex-direction:row;align-items:center;gap:18px}.zmp-id{flex:1}.zmp-hero3 .zmp-rings{flex:none;grid-template-columns:repeat(4,84px);padding:0 0 0 18px;border-top:0;border-left:1px dashed #d9cfbd}.zmp-hero3 .zmp-ring svg{width:76px}}
.zmp-ed{width:min(360px,100%);background:#fffdf8;border:1.5px solid #1d1b18;border-radius:18px;box-shadow:0 3px 0 #1d1b18;padding:16px}
.zmp-ed .top{display:flex;align-items:center;gap:12px}
.zmp-ed .top .zmp-av{flex:none}
.zmp-ed input{flex:1;min-width:0;height:44px;padding:0 12px;border:1.5px solid #d9cfbd;border-radius:12px;background:#f8f4ea;color:#1d1b18;font:700 18px/1 ZM Serif,'Songti SC',serif;outline:none;-webkit-user-select:text;user-select:text}
.zmp-ed input:focus{border-color:#1d1b18}
.zmp-ed .avs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-top:14px}
.zmp-ed .avs button{aspect-ratio:1;padding:0;border:2px solid transparent;border-radius:50%;background:none;cursor:pointer;overflow:hidden;-webkit-tap-highlight-color:transparent}
.zmp-ed .avs button svg{width:100%;height:100%;display:block}
.zmp-ed .avs button.on{border-color:#b4392c;box-shadow:0 0 0 2px #fffdf8,0 0 0 4px rgba(180,57,44,.35)}
.zmp-ed .err{margin:10px 0 0;color:#b4392c;font:13px/1.4 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif}
.zmp-ed .act{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}
.zmp-ed .act button{padding:10px 20px;border-radius:999px;border:1.5px solid #1d1b18;background:#fffdf8;color:#1d1b18;font:600 15px/1 ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;cursor:pointer;box-shadow:0 2px 0 #1d1b18}
.zmp-ed .act button.go{background:#b4392c;color:#fffdf8}
.zmp-ed .act button:active{transform:translateY(2px);box-shadow:none}
/* 站点登录弹层（auth.html）在游戏页里没有站点的颜色变量：给它一套游戏的 */
#sa-overlay{--color-bg:#fffdf8;--color-bg-warm:#f3eee3;--color-border:#d9cfbd;--color-muted:#6a6358;--color-light:#8a8274;--color-ink:#1d1b18;--color-text:#1d1b18;--color-highlight:#b4392c;--color-accent:#b4392c;--font-display:ZM Serif,'Songti SC','Noto Serif SC',serif;font-family:system-ui,-apple-system,'PingFang SC',sans-serif}
/* ?zmmn=b 档案拆页（2026-12-26 照拱猪）：一体整页——顶栏「‹ | 页名 | 余额」，顶上一幕景兼进度，坡线以下白地铺到底，内容直接摆在地上，不再一块块卡片 */
.zmp.is-b{background:#fffdf8}
.zmp.is-b .zmp-top{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;background:#f4e4d6;padding-right:calc(env(safe-area-inset-right,0px) + 12px)}
.zmp.is-b .zmp-top>*{grid-row:1}
.zmp.is-b .zmp-top>.zmp-x{grid-column:1;justify-self:start}
.zmp.is-b .zmp-top>h2{grid-column:2;font-size:19px;letter-spacing:.14em;margin-right:-.14em;white-space:nowrap}
.zmp.is-b .zmp-top>:is(.zmp-mini,.zmp-bal2){grid-column:3;justify-self:end;margin:0}
.zmp.is-b .zmp-topr{display:none}
.zmp-bal2{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 13px 0 9px;border-radius:999px;border:1.5px solid #1d1b18;background:#fffdf8;color:#1d1b18;font:700 16px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums;cursor:pointer;box-shadow:0 2px 0 #1d1b18;-webkit-tap-highlight-color:transparent}
.zmp-bal2[hidden]{display:none}
.zmp-bal2 .zmw-fish{width:26px;height:16px}
.zmp-bal2:active{transform:translateY(2px);box-shadow:none}
.zmp.is-b .zmp-body{padding:0 0 calc(env(safe-area-inset-bottom,0px) + 28px)}
.zmp-in.zmp-v{max-width:none}
.zmp-vb{max-width:560px;margin:0 auto;padding:0 20px}
.zmp-vb.zmp-card{background:none;border:0;box-shadow:none;border-radius:0;padding:0 20px}
.zsc{position:relative;height:236px;overflow:hidden;-webkit-user-select:none;user-select:none}
.zsc-bg{position:absolute;inset:0;width:100%;height:100%;display:block}
.zsc-sun{position:absolute;right:12%;top:14px;width:96px;height:96px;border-radius:50%;background:radial-gradient(circle,#f7c995 0 32%,rgba(247,201,149,.32) 33%,rgba(247,201,149,0) 70%)}
.zsc-cl{position:absolute;width:58px;height:23px;display:block}
.zsc-cl.is-s{width:38px;height:15px;opacity:.85}
.zsc-cl svg,.zsc-tf svg{width:100%;height:100%;display:block}
.zsc-tf{position:absolute;width:20px;height:10px;margin:-10px 0 0 -10px}
.zsc-t{position:absolute;left:calc(env(safe-area-inset-left,0px) + 22px);top:6px;display:flex;align-items:baseline;gap:7px;color:#1d1b18;white-space:nowrap}
.zsc-t small{font:700 17px/1 ZM Serif,'Songti SC','Noto Serif SC',serif}
.zsc-t b{font:900 62px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:lining-nums}
.zsc-t i{font:700 22px/1 ZM Num,ZM Serif,Georgia,serif;font-style:normal;color:#8a8275}
.zsc-bal{display:inline-flex;align-items:center;gap:10px;font:900 50px/1 ZM Num,ZM Serif,Georgia,serif;font-variant-numeric:tabular-nums}
.zsc-bal .zmw-fish{width:54px;height:34px}
.zsc-bal b{font:inherit}
.zsc-sub{position:absolute;left:calc(env(safe-area-inset-left,0px) + 23px);top:78px;font:600 14px/1.3 ZM Serif,'Songti SC','Noto Serif SC',serif;color:#6a6358}
.zsc-sub b{font:700 15px ZM Num,ZM Serif,Georgia,serif;margin-left:4px}
.zsc-sub b.up{color:#3f7a52}.zsc-sub b.dn{color:#b4392c}
.zsc-d{position:absolute;width:13px;height:13px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#fffdf8;border:2px solid #d4bfa6;box-sizing:border-box;display:grid;place-items:center}
.zsc-d.on{width:20px;height:20px;margin:-10px 0 0 -10px;border:0;background:none}
.zsc-d.on svg{width:20px;height:20px;display:block}
.zsc-d.nx{border-color:#b4392c;box-shadow:0 0 0 4px rgba(180,57,44,.15)}
.zsc-pin{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;pointer-events:none}
.zsc-pin i{width:46px;height:46px;border-radius:50%;overflow:hidden;border:1.8px solid #1d1b18;background:#ebe5d8;display:grid;place-items:center;font:900 19px ZM Serif,serif;box-shadow:0 0 0 2.5px #fffdf8}
.zsc-pin i svg{width:100%;height:100%;display:block}
.zsc-pin::after{content:'';width:2px;height:12px;background:#1d1b18;border-radius:1px}
.zsc-end{position:absolute;transform:translate(-50%,-86%)}
.zsc-fish .zmw-fish{width:58px;height:36px;display:block;filter:drop-shadow(0 3px 2px rgba(29,27,24,.15))}
.zsc-yarn svg{width:40px;height:40px;display:block}
.zmv-st{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center}
.zmv-st i{width:64px;height:64px;display:block}
.zmv-st.is-big i{width:98px;height:98px}
.zmv-st svg{width:100%;height:100%;display:block;filter:drop-shadow(0 3px 4px rgba(29,27,24,.16))}
.zmv-st::after{content:'';width:2.5px;height:14px;background:#6b5a48;border-radius:1px}
.zmv-stn{position:absolute;transform:translateX(-50%);display:flex;align-items:baseline;gap:5px;font:700 14px ZM Serif,'Songti SC',serif;color:#8a7f70;white-space:nowrap}
.zmv-stn b{font:700 20px ZM Num,ZM Serif,Georgia,serif;color:#a69c8a}
.zsc-sec{display:flex;align-items:center;gap:14px;margin:18px 0 12px;font:700 15px ZM Serif,'Songti SC',serif;letter-spacing:.18em;color:#1d1b18}
.zsc-sec::before,.zsc-sec::after{content:'';flex:1;height:1px;background:#dccfbb}
.zmp-vb>.zsc-sec:first-child{margin-top:4px}
.zmp-go{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:50px;margin:22px auto 0;border-radius:999px;border:1.5px solid #1d1b18;background:#b4392c;color:#fffdf8;font:700 17px/1 ZM Serif,'Songti SC',serif;letter-spacing:.08em;box-shadow:0 3px 0 #1d1b18;cursor:pointer;-webkit-tap-highlight-color:transparent}
.zmp-go i{display:inline-flex;align-items:center;gap:4px;font:700 16px ZM Num,ZM Serif,Georgia,serif;font-style:normal;letter-spacing:0}
.zmp-go .zmw-fish{width:28px;height:17px}
.zmp-go:active{transform:translateY(3px);box-shadow:none}
.zmp-go.is-done{background:#f3eee3;color:#6a6358;border-color:#d9cfbd;box-shadow:none;font-size:15px;cursor:default}
.zmp-go.is-done svg{width:18px;height:18px}
.zmp.is-v-sign [data-zbcard]{display:none}
.zmp.is-v-task .zmp-vb .zmp-h2 .zb-tktabs{margin:0 auto}
.zmp.is-v-task .zmp-vb .zmp-h2{justify-content:center;margin:0 0 6px;padding:0;border:0;min-height:0}
.zmp.is-v-task .zmp-vb .zmp-task{margin-top:0;border-radius:0;border:0;border-bottom:1px solid #ebe3d4;background:none;padding:14px 2px;box-shadow:none}
.zmp.is-v-task .zmp-vb .zmp-task.is-ready{background:none}
.zmp-v .zmp-rings{gap:6px}
.zmp-v .zmp-ring svg{width:min(76px,100%);max-width:none;display:block;margin:0 auto}
.zmp-v .zmp-ring b{margin-top:4px;font-size:13.5px;white-space:nowrap}
.zmp-v .zmp-ring b small{margin-left:2px}
.zmv-sum{display:grid;grid-template-columns:repeat(3,1fr);text-align:center}
.zmv-sum span{display:flex;flex-direction:column;gap:6px;font:600 13px ZM Serif,'Songti SC',serif;color:#6a6358}
.zmv-sum span+span{border-left:1px solid #e6dccb}
.zmv-sum b{font:800 24px/1 ZM Num,ZM Serif,Georgia,serif;color:#1d1b18}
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
.zmp-v .zmp-led li{padding:10px 0}
.zmp-v .zmp-yarn{margin-top:16px}
.zmp-bmask.is-solo{position:fixed;z-index:var(--zmz-pop,300);font-family:ZM Serif,'Songti SC','STSong','Noto Serif SC',serif;color:#1d1b18}
.zmp-bmask.is-solo *{box-sizing:border-box}
@media(max-width:360px){.zsc-t b{font-size:52px}.zsc-bal{font-size:40px}.zsc-bal .zmw-fish{width:44px;height:28px}.zmv-st.is-big i{width:82px;height:82px}.zmv-st i{width:54px;height:54px}}
@media(max-height:500px) and (orientation:landscape){.zsc{height:196px}.zsc-t b{font-size:50px}}
`;
  const BACK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M24.5 6.5 13 20l11.5 13.5" fill="none" stroke="#b4392c" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PEN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 2.6l2.8 2.8-7.7 7.7-3.4.6.6-3.4z" fill="none" stroke="#1d1b18" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const TICK = '<svg viewBox="0 0 16 16"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const IC = {
    newbie: '<svg viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="11" rx="2" fill="#e3a83f" stroke="#1d1b18" stroke-width="1.5"/><path d="M12 9v11M4 13h16" stroke="#1d1b18" stroke-width="1.5"/><path d="M12 9c-3-4-7-2-4 0M12 9c3-4 7-2 4 0" fill="none" stroke="#b4392c" stroke-width="1.6"/></svg>',
    checkin: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.5"/><path d="M4 10h16M9 3v4M15 3v4" stroke="#1d1b18" stroke-width="1.5"/><path d="M9 15l2 2 4-4" fill="none" stroke="#3f7a52" stroke-width="1.8"/></svg>',
    ticket: '<svg viewBox="0 0 24 24"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2Z" fill="#f0c9bb" stroke="#1d1b18" stroke-width="1.5"/><path d="M14 6v12" stroke="#1d1b18" stroke-dasharray="2 2"/></svg>',
    win: '<svg viewBox="0 0 24 24"><path d="M7 4h10v4a5 5 0 0 1-10 0Z" fill="#e9c46a" stroke="#1d1b18" stroke-width="1.5"/><path d="M12 13v4M8 20h8" stroke="#1d1b18" stroke-width="1.5"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.2 1.2 6L12 16.6l-5.3 2.9 1.2-6L3.4 9.3l6-.7Z" fill="#e9b949" stroke="#b07420" stroke-width="1.3"/></svg>',
    relief: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#dc8b76" stroke="#1d1b18" stroke-width="1.5"/></svg>',
    feedback: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.5"/><path d="M9 10h.01M15 10h.01M9 15.5c2-1.4 4-1.4 6 0" stroke="#1d1b18" stroke-width="1.8" stroke-linecap="round"/></svg>',
    merge: '<svg viewBox="0 0 24 24"><path d="M6 4v6a6 6 0 0 0 6 6h6M14 12l4 4-4 4" fill="none" stroke="#1d1b18" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  const LED = { newbie: 'newbie', checkin: 'checkin', ticket: 'ticket', win: 'win', online: 'win', firstwin: 'star', broke1: 'relief', relief: 'relief', feedback: 'feedback', badge: 'star', penalty: 'ticket', refund: 'ticket', item: 'ticket', x2: 'win', task: 'star', merge: 'merge', merged: 'merge', opened: 'merge', beta: 'star', code: 'star' };   // beta：内测记账（2026-11-27，后端 action=beta，说明在 note）
  const LED_NAME = { newbie: '新手礼包', checkin: '签到', ticket: '门票', win: '名次结算', online: '联机结算', firstwin: '今日首胜', broke1: '第一次亏空', relief: '救济', feedback: '这步不对', badge: '徽章奖励', penalty: '中途离开', refund: '门票退回', item: '开局道具', x2: '加倍', task: '每日任务', merge: '游客小鱼干并入', merged: '并入账号', opened: '账号钱包', beta: '内测', code: '兑换码' };
  // 勋章（规则在后端 lib/zhamao-econ.js BADGES，服务器判断、拿到时自动发奖励）。2026-11-26 改版：8 个系列 × 铜银金，图和名字在 zhamao-medals.js
  const MD = () => root.ZhamaoMedals;
  const badgeSvg = (id) => (MD() ? MD().of(id) : '');
  const badgeHow = (id) => { const m = MD() && MD().meta(id); return m ? m.how : ''; };
  // 服务器给的 badgeList（每档一条：id / got / progress / goal / reward）→ 按系列：拿到的最高档、朝下一档的进度
  function seriesState(list) {
    const by = {}; (list || []).forEach((b) => { by[b.id] = b; });
    return (MD() ? MD().SERIES : []).map(([sid, sname, tiers]) => {
      let tier = 0;
      tiers.forEach(([id], i) => { if (by[id] && by[id].got) tier = i + 1; });
      const nx = tier < 3 ? tiers[tier] : null, nb = nx ? by[nx[0]] : null;
      const goal = nb ? nb.goal || nx[3] : 0, prog = nb ? Math.min(nb.progress || 0, goal) : 0;
      return { sid, sname, tier, tiers: tiers.map(([id, name, how, g, rw]) => ({ id, name, how, goal: (by[id] && by[id].goal) || g, reward: (by[id] && by[id].reward) || rw, got: !!(by[id] && by[id].got) })), prog, goal, k: goal ? prog / goal : 1 };
    });
  }
  const medal = (st) => (MD() ? MD().svg(st.sid, st.tier, st.tier < 3 ? { prog: st.k } : null) : '');

  function myFace() {
    let p = null; try { p = JSON.parse(localStorage.getItem('zm.profile.v1')); } catch (_) { /* */ }
    const u = root.SiteAuth && root.SiteAuth.getUser ? root.SiteAuth.getUser() : null;
    const nick = (p && p.nick) || (u && u.nick) || '我';
    const av = AV();
    const svg = p && p.avatar && av && av.byId[p.avatar] ? av.byId[p.avatar].svg : '';
    return { nick, face: svg || esc(nick.slice(0, 1)) };
  }
  function ring(w, g, color) {
    const r = 30, c = 2 * Math.PI * r, k = g ? w / g : 0;
    return '<svg viewBox="0 0 80 80" role="img" aria-label="胜率 ' + Math.round(k * 100) + '%"><circle cx="40" cy="40" r="' + r + '" fill="none" stroke="#ebe5d8" stroke-width="10"/>' +
      (g ? '<circle cx="40" cy="40" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (c * k).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 40 40)"/>' : '') +
      '<text x="40" y="45" text-anchor="middle" font-family="ZM Num,ZM Serif,Georgia,serif" font-size="16" font-weight="700" fill="#1d1b18">' + (g ? Math.round(k * 100) + '%' : '–') + '</text></svg>';
  }
  /* 近四周（2026-11-24 用户：签了三天，底下格子只亮一个——以前这排是「每天打了几局」，看着像签到）：
   * 28 格 = 28 天（当地日期，最右是今天），签到过的那天涂黑。只表示签到（用户：标对局很 misleading，红点和图例都拿掉） */
  const localToday = () => W().today();   // 凌晨 4 点换日（2026-11-26 用户）
  function actHtml(p) {
    const ck = new Set(p.ckDays || []), day0 = Date.parse((p.today || localToday()) + 'T00:00:00Z');
    let out = '';
    for (let i = 27; i >= 0; i--) {
      const d = new Date(day0 - i * 86400e3).toISOString().slice(0, 10);
      out += '<i class="' + (ck.has(d) ? 'ck' : '') + (i === 0 ? ' now' : '') + '" title="' + d.slice(5).replace('-', '/') + (ck.has(d) ? ' 签到' : '') + '"></i>';
    }
    return out;
  }

  /* ── 流水（2026-11-24 用户：点开一股脑全列出来不理性）──
   * 按天分组（标题右边是当天净变化）；一局的门票 / 名次奖励 / 首胜 / 离开罚票合成一行（点开看明细）；先列 20 行，「更多」每次再加 20 行，
   * 本机拿到的不够了再向服务器要下一页；上面三个筛选：全部 / 对局 / 福利 */
  const TIER_NAME = { easy: '入门', normal: '普通', hard: '高手' };
  const MODE_NAME = { classic: '经典', flux: '百变', roles: '角色', team: '组队' };
  const GAME_WHY = new Set(['ticket', 'win', 'online', 'penalty']);
  function ledItems(ledger) {
    const items = [], byG = new Map(), open = [];   // open：老流水没有对局号，按「门票之后第一笔同玩法同人数同档位的结果」配对
    const sig = (x) => (x.mode || '') + '|' + (x.n || '') + '|' + (x.tier || '');
    const asc = ledger.slice().sort((a, b) => (a.at || 0) - (b.at || 0));
    let lastGame = null;
    for (const x of asc) {
      let it = null;
      if (x.g && byG.has(x.g)) it = byG.get(x.g);
      else if (x.why === 'ticket' || (x.g && GAME_WHY.has(x.why))) { it = { game: true, parts: [] }; if (x.g) byG.set(x.g, it); else open.push(it); items.push(it); }
      else if (!x.g && (x.why === 'win' || x.why === 'online')) { const k = open.findIndex((o) => sig(o.parts[0]) === sig(x)); if (k >= 0) { it = open[k]; open.splice(k, 1); } }
      else if (!x.g && x.why === 'firstwin' && lastGame && Math.abs((x.at || 0) - (lastGame.at || 0)) < 10000) it = lastGame;
      else if (!x.g && x.why === 'penalty') it = items.slice().reverse().find((o) => o.game && o.parts[0] && o.parts[0].mode === x.mode && o.parts[0].n === x.n) || null;
      if (!it) { items.push({ game: false, parts: [x], at: x.at }); continue; }
      it.parts.push(x); it.at = x.at;
      if (x.why === 'win' || x.why === 'online') { it.res = x; lastGame = it; }
    }
    for (const it of items) { it.d = it.parts.reduce((a, x) => a + (Number(x.d) || 0), 0); if (it.game) it.head = it.parts.find((x) => x.why === 'ticket') || it.parts[0]; }
    return items.sort((a, b) => (b.at || 0) - (a.at || 0));
  }
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function dayTitle(k) {
    if (k === localToday()) return '今天';
    if (k === dayKey(Date.now() - 86400e3)) return '昨天';
    const d = new Date(k + 'T12:00:00');
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + '日一二三四五六'[d.getDay()];
  }
  function gameLine(it) {
    const h = it.head || {}, r = it.res;
    const name = (MODE_NAME[h.mode] || '对局') + (h.n ? ' · ' + h.n + ' 人' : '') + (TIER_NAME[h.tier] ? ' · ' + TIER_NAME[h.tier] : '') + (h.src === 'online' ? ' · 联机' : '');
    let sub = '', warn = false;
    // 联机门票点「再来一局 / 准备」就扣（2026-11-27）：没开成退回 = 一进一出；还没打完 = 对局中
    if (!r && it.parts.some((x) => x.why === 'refund')) sub = '没开成，门票退回';
    else if (!r && h.src === 'online') sub = '对局中';
    else if (!r) { sub = it.parts.some((x) => x.why === 'penalty') ? '中途离开' : '没打完，门票不退'; warn = true; }
    else {
      sub = r.left ? '中途离开' : h.mode === 'team' || r.rank == null ? (r.won ? '赢了' : '输了') : '第 ' + r.rank + ' 名';
      if (r.auto > 0.7) { sub += ' · 托管七成以上，不发奖'; warn = true; } else if (r.auto > 0.3) { sub += ' · 托管三成以上，奖励减半'; warn = true; }
    }
    const NAMES = { ticket: '门票', win: '名次结算', online: '名次结算', firstwin: '今日首胜', penalty: '中途离开罚票', refund: '门票退回', x2: '加倍' };
    const parts = it.parts.filter((x) => x.d || x.why === 'ticket').map((x) => '<span><em>' + (NAMES[x.why] || LED_NAME[x.why] || esc(x.why)) + '</em><b>' + sign(x.d) + '</b></span>').join('');
    return '<li class="g" data-lg><span class="ic">' + (r && r.won ? IC.win : IC.ticket) + '</span><span class="nm">' + name + '<small' + (warn ? ' class="warn"' : '') + '>' + sub + '</small></span><b class="' + (it.d > 0 ? 'up' : it.d < 0 ? 'dn' : '') + '">' + sign(it.d) + '</b><div class="parts">' + parts + '</div></li>';
  }
  function oneLine(x) {
    const extra = x.why === 'checkin' && x.day ? '连签第 ' + x.day + ' 天' : x.why === 'badge' && x.badge && badgeHow(x.badge) ? (MD().meta(x.badge).name + ' · ' + badgeHow(x.badge)) : x.why === 'feedback' && x.steps ? x.steps + ' 步' : '';
    return '<li><span class="ic">' + (IC[LED[x.why]] || IC.ticket) + '</span><span class="nm">' + ((x.why === 'beta' || x.why === 'item' || x.why === 'task') && x.note ? esc(x.note) : x.why === 'code' ? '兑换码' + (x.note ? '·' + esc(x.note) : '') : LED_NAME[x.why] || esc(x.why)) + (extra ? '<small>' + esc(extra) + '</small>' : '') + '</span><b class="' + (x.d > 0 ? 'up' : x.d < 0 ? 'dn' : '') + '">' + sign(x.d) + '</b></li>';
  }
  const LED_STEP = 20;
  let led = { all: [], more: false, filter: 'all', show: LED_STEP, busy: false, open: false };
  const ledList = () => ledItems(led.all).filter((it) => led.filter === 'all' || (led.filter === 'game') === it.game);
  function ledHtml() {
    const items = ledList(), shown = items.slice(0, led.show), days = new Map();
    for (const it of items) { const k = dayKey(it.at); days.set(k, (days.get(k) || 0) + it.d); }
    let out = '', cur = '';
    for (const it of shown) {
      const k = dayKey(it.at);
      if (k !== cur) { if (cur) out += '</ul>'; cur = k; const n = days.get(k); out += '<div class="zmp-lday">' + dayTitle(k) + '<b class="' + (n > 0 ? 'up' : n < 0 ? 'dn' : '') + '">' + sign(n) + '</b></div><ul class="zmp-led">'; }
      out += it.game ? gameLine(it) : oneLine(it.parts[0]);
    }
    if (cur) out += '</ul>';
    if (!shown.length) out = '<div class="zmp-empty">' + (led.filter === 'game' ? '还没有对局' : led.filter === 'perk' ? '还没有福利' : '还没有流水') + '</div>';
    const canMore = items.length > led.show || led.more;
    const chip = (k, t) => '<button type="button" data-lf="' + k + '"' + (led.filter === k ? ' class="on"' : '') + '>' + t + '</button>';
    return '<div class="zmp-lf">' + chip('all', '全部') + chip('game', '对局') + chip('perk', '福利') + '</div>' + out +
      (canMore ? '<button type="button" class="zmp-lmore" data-lmore>' + (led.busy ? '…' : '更多') + '</button>' : '');
  }
  function paintLed() { const box = body && body.querySelector('[data-led]'); if (box) { box.innerHTML = ledHtml(); box.__zmpLed = box.innerHTML; } }
  function moreLed() {
    led.show += LED_STEP;
    if (ledList().length >= led.show || !led.more || led.busy || !W().ledger) { paintLed(); return; }
    led.busy = true; paintLed();
    W().ledger(led.all.length).then((r) => {
      const seen = new Set(led.all.map((x) => x.at + x.why + x.d));
      led.all = led.all.concat((r.ledger || []).filter((x) => !seen.has(x.at + x.why + x.d)));
      led.more = !!r.more;
    }).catch(() => { /* 连不上：先这样 */ }).then(() => { led.busy = false; paintLed(); });
  }
  // 流水标题旁的余额走势细线（老到新）
  function sparkSvg(ledger, W0, H) {
    const pts = ledger.slice().reverse().map((x) => Number(x.bal) || 0);
    if (pts.length < 2) return '';
    const max = Math.max(...pts, 1), min = Math.min(...pts), pad = 3, w = W0 - pad * 2, h = H - pad * 2;
    const X = (i) => pad + (i / (pts.length - 1)) * w, Y = (v) => pad + h - ((v - min) / (max - min || 1)) * h;
    const line = pts.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
    return '<svg viewBox="0 0 ' + W0 + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + line + '" fill="none" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="' + X(pts.length - 1).toFixed(1) + '" cy="' + Y(pts[pts.length - 1]).toFixed(1) + '" r="3.5" fill="#b4392c"/></svg>';
  }

  /* ?zmcal=b 签到月历（2026-12-15 照拱猪）：一整月一张，格里写「日期 + 小鱼干 + 那天的数」：签过 = 黑底；今天没签 = 红框可点；
   * 最近 7 天漏签的日子 = 「补签」（每周免费 1 次）；往后 = 照连签推算的数（淡）。连签断一天退 3 天、不清零（服务器 cal 那套） */
  const ZMCAL = !/[?&]zmcal=0\b/.test(location.search);
  const dNo = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5), dStr = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  function calHtml(p) {
    const FISH = W().FISH, c = p.cal, cyc = c.cycle || p.checkin.cycle, amt = (st) => cyc[(((st - 1) % 7) + 7) % 7];
    const t = p.today || localToday(), tn = dNo(t), done = !!p.checkin.today, paid = Object.assign({}, c.paid);
    let st = c.streak;
    if (c.day !== t) {   // 存的是昨天那份：按签过的日子在本机先推一遍（服务器回来再按它的）
      const days = Object.keys(paid).map(dNo); st = 0;
      if (days.length) for (let d = Math.min(...days); d < tn; d++) st = paid[dStr(d)] ? st + 1 : Math.max(0, st - 3);
      if (done) st++;
    } else if (done && !c.today) st++;   // 刚签完、档案还没重拉
    if (done && !paid[t]) paid[t] = amt(st);
    const base = done ? st : st + 1, first = c.first || (done ? t : ''), mk = c.day === t ? c.mkFree : true;
    const [y, m] = t.split('-').map(Number), nDays = new Date(Date.UTC(y, m, 0)).getUTCDate(), d1 = tn - (Number(t.slice(8)) - 1);
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    let h = '<b class="mo">' + m + ' 月</b>' + '一二三四五六日'.split('').map((w) => '<em>' + w + '</em>').join('');
    for (let k = 0; k < lead; k++) h += '<i class="pad"></i>';
    for (let k = 0; k < nDays; k++) {
      const d = d1 + k, ds = dStr(d), dt = '<u>' + (k + 1) + '</u>';
      if (paid[ds]) { const n = paid[ds]; h += '<i class="ck' + (d === tn ? ' now' : '') + (n >= cyc[6] ? ' big' : '') + '">' + dt + '<b>' + FISH + '<span>' + n + '</span></b></i>'; continue; }
      if (d === tn) { const n = amt(base); h += '<button type="button" class="tdy' + (n >= cyc[6] ? ' big' : '') + '" data-ck aria-label="签到 ' + n + '">' + dt + '<b>' + FISH + '<span>' + n + '</span></b></button>'; continue; }
      if (d > tn) { const n = amt(base + d - tn); h += '<i class="fu' + (n >= cyc[6] ? ' big' : '') + '">' + dt + '<b>' + FISH + '<span>' + n + '</span></b></i>'; continue; }
      if (mk && first && ds >= first && d >= tn - 7) { h += '<button type="button" class="mk" data-mk="' + ds + '">' + dt + '<s>补签</s></button>'; continue; }
      h += '<i class="miss">' + dt + '</i>';
    }
    return { grid: h, streak: st };
  }
  function makeUpNow(btn) {
    if (!last || btn.dataset.busy || !W().makeUp) return;
    btn.dataset.busy = '1'; btn.disabled = true;
    const ds = btn.dataset.mk, from = shown(last.bal);
    // 补上那天按接上以后的连签算：本机照服务器同一套先推一遍，摆上去；服务器回来再按它的
    const paid = Object.assign({}, (last.cal && last.cal.paid) || {}, { [ds]: 1 }), cyc = (last.cal && last.cal.cycle) || last.checkin.cycle;
    const days = Object.keys(paid).map(dNo); let st = 0;
    for (let d = Math.min(...days); d <= dNo(ds); d++) st = paid[dStr(d)] ? st + 1 : Math.max(0, st - 3);
    const amt = cyc[(((st - 1) % 7) + 7) % 7];
    btn.className = 'ck'; btn.innerHTML = '<u>' + Number(ds.slice(8)) + '</u><b>' + W().FISH + '<span>' + amt + '</span></b>';
    const anim = fishTo(btn, from, from + amt, Math.min(4, 2 + Math.round(amt / 100)));
    W().makeUp(ds, amt).then(() => anim).then(() => { delete btn.dataset.busy; setTimeout(() => load(true), 350); })
      .catch(() => { delete btn.dataset.busy; if (raw) paint(); if (btn.isConnected) shake(btn); load(true); });
  }

  function html(p) {
    if (vw) return viewHtml(p);
    const me = myFace(), FISH = W().FISH, cyc = p.checkin.cycle;
    const k0 = p.checkin.today ? p.checkin.streak - 1 : p.checkin.streak, round0 = k0 - (((k0 % 7) + 7) % 7);
    const week = cyc.map((amt, i) => {
      const n = round0 + i, done = n < p.checkin.streak, now = !p.checkin.today && n === p.checkin.streak;
      return '<button type="button" class="zmp-day' + (done ? ' is-done' : '') + (now ? ' is-now' : '') + (i === 6 ? ' is-big' : '') + '"' + (now ? ' data-ck' : ' disabled') + ' aria-label="第 ' + (i + 1) + ' 天 ' + amt + '">' + FISH + amt + '</button>';
    }).join('');
    const hasLed = !!(p.ledger && p.ledger.length), cal = ZMCAL && p.cal ? calHtml(p) : null;
    // 名字下面：拿到的最高几枚（档高的在前，最多 4 枚）；下面单独一张「勋章」卡放全部系列
    const ss = seriesState(p.badgeList), nGot = (p.badgeList || []).filter((b) => b.got).length;
    const wall = ss.length ? '<div class="zmp-card zmp-medals"><div class="zmp-h">勋章<small>' + nGot + ' / ' + MD().total + '</small></div><div class="zmp-wall">' +
      ss.map((x) => '<button type="button" data-ser="' + x.sid + '"' + (x.tier ? '' : ' class="off"') + '>' + medal(x) + '<b>' + esc(x.tier ? x.tiers[x.tier - 1].name : x.sname) + '</b></button>').join('') + '</div></div>' : '';
    // 第一格（2026-11-27 用户）：已登录不再挂绿勾（没登录才有「登录保存」）；名字下放每个系列拿到的最高档（档高在前，最多 8 枚一行）；
    // 玩法胜率并进这一格（排法见 CSS .zmp-hero3）；点头像 / 名字改名换头像
    const tops = ss.filter((x) => x.tier).sort((x, y) => y.tier - x.tier).map((x) => '<button type="button" data-ser="' + x.sid + '" aria-label="' + esc(x.tiers[x.tier - 1].name) + '">' + MD().svg(x.sid, x.tier) + '</button>').join('');
    const rings = '<div class="zmp-rings">' + MODES.map(([k, name, c]) => '<div class="zmp-ring">' + ring(p.modes[k].w, p.modes[k].g, c) + '<b>' + name + '<small>' + p.modes[k].g + '局</small></b></div>').join('') + '</div>';
    return '<div class="zmp-in">' +
      '<div class="zmp-card zmp-hero3"><div class="zmp-id"><button type="button" class="zmp-av" data-edit aria-label="改头像">' + me.face + '</button><div class="info">' +
        '<button type="button" class="zmp-nick" data-edit aria-label="改名字"><span>' + esc(me.nick) + '</span>' + PEN + '</button>' +
        (tops ? '<div class="zmp-tops">' + tops + '</div>' : '') +
        '<div class="zmp-bal"><span class="n">' + FISH + '<b data-num>' + fmt(shown(p.bal)) + '</b></span></div>' +   // 2026-11-26 用户：余额旁边不要「近 7 天对局」和「多少局」
        (p.owner === 'account' ? '' : '<button type="button" class="zmp-login" data-login>登录保存</button>') +
        '</div></div>' + rings + '</div>' +
      wall +
      '<div class="zmp-grid">' +
        (cal ? '<div class="zmp-card wide"><div class="zmp-h">签到<small>连签 ' + cal.streak + ' 天</small></div><div class="zmp-week zmp-cal" aria-label="本月签到">' + cal.grid + '</div>'
          : '<div class="zmp-card wide"><div class="zmp-h">签到<small>连签 ' + p.checkin.streak + ' 天</small></div><div class="zmp-week">' + week + '</div><div class="zmp-act" aria-label="近四周签到">' + actHtml(p) + '</div>') +
          (p.firstWin ? '<div class="zmp-h zmp-h2">今日任务</div>' + fwHtml(p) : '') + '</div>' +   // 2026-11-27 用户：任务不算签到，下面单起小标题；28 格挪到七格正下方
      '</div>' +
      (hasLed ? '<details class="zmp-card"' + (led.open ? ' open' : '') + '><summary class="zmp-ledsum"><span>流水</span><span class="sp" data-spark></span></summary><div data-led>' + ledHtml() + '</div></details>' : '') +
      (p.owner === 'account' ? '<button type="button" class="zmp-logout" data-logout>退出登录</button>' : '') + '</div>';   // 2026-12-05 用户：游戏里没有退出登录的地方
  }
  // 点勋章：小卡——当前这档的大图、名字；铜银金三格（拿到的亮、正在冲的描红）；朝下一档的进度和奖励。点哪儿都收起
  function badgeCard(sid) {
    const x = seriesState(last && last.badgeList).find((y) => y.sid === sid);
    if (!x) return;
    const cur = x.tier ? x.tiers[x.tier - 1] : null, nx = x.tier < 3 ? x.tiers[x.tier] : null, FISH = W().FISH;
    const m = document.createElement('div');
    m.className = 'zmp-bmask';
    const lad = x.tiers.map((t, i) => '<div class="' + (t.got ? 'got' : i === x.tier ? 'now' : '') + '">' + MD().svg(x.sid, t.got ? i + 1 : 0) + '<span>' + esc(t.name) + '</span><i>' + (t.got ? TICK.replace('#fff', '#3f7a52') : FISH + fmt(t.reward)) + '</i></div>').join('');
    m.innerHTML = '<div class="zmp-bcard" role="dialog" aria-label="' + esc(cur ? cur.name : x.sname) + '"><div class="big">' + medal(x) + '</div><h3>' + esc(cur ? cur.name : x.sname) + '</h3><div class="how">' + esc((cur || nx).how) + '</div>' +
      '<div class="lad">' + lad + '</div>' +
      (nx && nx.goal > 1 ? '<div class="pg"><i style="width:' + Math.round(x.k * 100) + '%;background:' + MD().METAL[x.tier + 1][1] + '"></i></div><div class="pn">' + fmt(x.prog) + ' / ' + fmt(nx.goal) + '</div>' : '') + '</div>';
    m.addEventListener('click', () => m.remove());
    el.appendChild(m);
  }

  /* 点自己的头像 / 名字（2026-11-27 用户）：就地弹一张小卡改名换头像，存的路子和牌桌菜单「修改昵称/头像」同一个（ZhamaoTable.setProfile） */
  function editMe(solo) {
    const T = root.ZhamaoTable, av = AV();
    if (!T || !T.setProfile || !av || !av.HUMAN) return;
    const cur = T.profile ? T.profile() : null;
    let pick = (cur && cur.avatar) || 'cat';
    const m = document.createElement('div');
    m.className = 'zmp-bmask' + (solo ? ' is-solo' : '');   // solo：从主页面菜单点头像改（档案没开着），挂在页面最外层
    const face = (id) => (av.byId[id] ? av.byId[id].svg : '');
    m.innerHTML = '<div class="zmp-ed" role="dialog" aria-label="改名字和头像"><div class="top"><span class="zmp-av" data-face>' + face(pick) + '</span>' +
      '<input data-nick maxlength="12" autocomplete="nickname" aria-label="名字" placeholder="删空就随机起一个" value="' + esc(cur ? cur.nick : myFace().nick) + '"></div>' +
      '<div class="avs" role="group" aria-label="头像">' + av.HUMAN.map((a) => '<button type="button" data-av="' + a.id + '" aria-label="' + esc(a.name) + '"' + (a.id === pick ? ' class="on"' : '') + '>' + a.svg + '</button>').join('') + '</div>' +
      '<p class="err" data-err hidden></p><div class="act"><button type="button" data-no>取消</button><button type="button" class="go" data-ok>保存</button></div></div>';
    const card = m.firstChild, inp = card.querySelector('[data-nick]'), err = card.querySelector('[data-err]');
    const shut = () => m.remove();
    m.addEventListener('click', (e) => {
      if (!card.contains(e.target)) { shut(); return; }
      const b = e.target.closest('[data-av]');
      if (b) { pick = b.dataset.av; card.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('on', x === b)); card.querySelector('[data-face]').innerHTML = face(pick); return; }
      if (e.target.closest('[data-no]')) { shut(); return; }
      if (e.target.closest('[data-ok]')) {
        const bad = T.setProfile(inp.value, pick);
        if (bad) { err.textContent = bad; err.hidden = false; inp.focus(); return; }
        shut();
        const me = myFace(), h = body && body.querySelector('.zmp-id');
        if (typeof onEdited === 'function') onEdited();
        if (h) { h.querySelector('.zmp-av').innerHTML = me.face; h.querySelector('.zmp-nick span').textContent = me.nick; }
      }
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') card.querySelector('[data-ok]').click(); });
    (solo ? document.body : el).appendChild(m);
    if (solo) setTimeout(() => inp.focus(), 50);
  }

  /* ── ?zmmn=b 档案拆页（2026-12-26，照拱猪「我的」拆开：菜单 zhamao-menu.js 里点进来）──
   * 签到、任务、流水、战绩、勋章各一整页：不用一块块卡片，顶上一幕景（米色天、坡线、我的头像站在进度上）兼作进度，坡线以下白地铺到底，内容直接摆在地上。
   * 顶栏：左返回、中间页名、右边余额（流水页没有，大数字就在景里）；点余额进流水，流水点返回回到原来那页原来的位置（vStack）。
   * 从菜单进的（opts.onBack）点返回 / Esc 关掉时交回菜单；「去完成」那类关掉不交（回主页面）。
   * 数据、领奖、动画全走原来那套（同一份 html → paint / morph），只是按页摆；内测任务行（zhamao-beta.js）照旧插进 .zmp-week 那张卡 */
  const ZMMN = /[?&]zmmn=b\b/.test(location.search);
  const VIEWS = { sign: '签到', task: '任务', led: '流水', stat: '战绩', medal: '勋章' };
  let vw = '', vStack = [], onBack = null, onEdited = null;
  const r1 = (n) => Math.round(n * 10) / 10;
  // 过每个点的光滑曲线（Catmull-Rom），两头各伸出一点、放平
  function hillPath(P) {
    const Q = [[-2, P[0][1]]].concat(P, [[102, P[P.length - 1][1]]]);
    let d = 'M' + Q[0][0] + ' ' + Q[0][1];
    for (let i = 0; i < Q.length - 1; i++) {
      const p0 = Q[i - 1] || Q[i], p1 = Q[i], p2 = Q[i + 1], p3 = Q[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += 'C' + [c1, c2, p2].map((q) => r1(q[0]) + ' ' + r1(q[1])).join(' ');
    }
    return d;
  }
  const PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="15.6" rx="5" ry="4.3" fill="#1d1b18"/><circle cx="6.2" cy="9.6" r="2.2" fill="#1d1b18"/><circle cx="10" cy="6.3" r="2.3" fill="#1d1b18"/><circle cx="14" cy="6.3" r="2.3" fill="#1d1b18"/><circle cx="17.8" cy="9.6" r="2.2" fill="#1d1b18"/></svg>';
  const CLOUD = '<svg viewBox="0 0 60 24" aria-hidden="true"><path d="M8 22h44a8 8 0 0 0 0-16 11 11 0 0 0-20-3 9 9 0 0 0-15 6A7 7 0 0 0 8 22Z" fill="#fffdf8"/></svg>';
  const TUFT = '<svg viewBox="0 0 20 10" aria-hidden="true"><path d="M4 10q0-5-2-8M10 10q0-6 1-9M16 10q0-5 2-8" fill="none" stroke="#d9c9b4" stroke-width="1.4" stroke-linecap="round"/></svg>';
  /* 一幕景。o：pre / big / unit 顶上的大数（pre 前缀小字、unit 后缀）；sub 下面一行；pts 坡线经过的点（x、y 都是 0–100，占整幕的百分比）；
   * dots 坡上的小圆点 {x,y,c:'on' 已走过（爪印）| 'nx' 下一个（红圈）}；pin 我的头像立在哪；end 坡尽头摆的东西 {x,y,h}；extra 另外叠上去的 */
  function scene(o) {
    const P = o.pts && o.pts.length > 1 ? o.pts : [[8, 84], [50, 72], [92, 62]], d = hillPath(P), me = myFace();
    const at = (x, y) => 'left:' + r1(x) + '%;top:' + r1(y) + '%';
    let h = '<div class="zsc"><svg class="zsc-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="zscSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4e4d6"/><stop offset="1" stop-color="#f8eee4"/></linearGradient></defs>' +
      '<rect x="-1" y="-1" width="102" height="102" fill="url(#zscSky)"/><path d="' + hillPath([[0, 70], [26, 57], [52, 66], [78, 54], [100, 60]]) + 'V101H-2Z" fill="#f1e1d3"/>' +
      '<path d="' + d + 'V101H-2Z" fill="#fffdf8"/><path d="' + d + '" fill="none" stroke="#dcc6ae" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>' +
      '<i class="zsc-sun"></i><i class="zsc-cl" style="right:4%;top:62px">' + CLOUD + '</i><i class="zsc-cl is-s" style="right:36%;top:96px">' + CLOUD + '</i>' +
      '<i class="zsc-tf" style="' + at(18, 93) + '">' + TUFT + '</i><i class="zsc-tf" style="' + at(57, 90) + '">' + TUFT + '</i><i class="zsc-tf" style="' + at(83, 92) + '">' + TUFT + '</i>' +
      '<div class="zsc-t">' + (o.pre ? '<small>' + o.pre + '</small>' : '') + '<b>' + (o.big == null ? '' : o.big) + '</b>' + (o.unit ? '<i>' + o.unit + '</i>' : '') + '</div>' +
      (o.sub ? '<div class="zsc-sub">' + o.sub + '</div>' : '');
    (o.dots || []).forEach((q) => { h += '<i class="zsc-d' + (q.c ? ' ' + q.c : '') + '" style="' + at(q.x, q.y) + '">' + (q.c === 'on' ? PAW : '') + '</i>'; });
    if (o.end) h += '<i class="zsc-end" style="' + at(o.end.x, o.end.y) + '">' + o.end.h + '</i>';
    if (o.extra) h += o.extra;
    if (o.pin) h += '<span class="zsc-pin" style="' + at(o.pin.x, o.pin.y) + '"><i>' + me.face + '</i></span>';
    return h + '</div>';
  }
  // 沿一段往上走的坡排 n 个点（x0→x1，y0→y1）。2026-12-26 用户：点不要一上一下（像奖励一会儿多一会儿少）——一路平顺往上
  const trail = (n, x0, x1, y0, y1) => Array.from({ length: n }, (_, i) => { const k = n > 1 ? i / (n - 1) : 0; return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * (1 - Math.pow(1 - k, 1.7))]; });   // 照拱猪签到 / 任务页：前段爬得快、后段渐缓，平顺不折返
  const sec = (t) => '<div class="zsc-sec"><span>' + t + '</span></div>';
  const OKI = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="#3f7a52" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function viewHtml(p) {
    const FISH = W().FISH;
    if (vw === 'sign') {
      const cal = ZMCAL && p.cal ? calHtml(p) : null, st = cal ? cal.streak : p.checkin.streak, done = !!p.checkin.today;
      const cyc = (p.cal && p.cal.cycle) || p.checkin.cycle, amt = cyc[((st % 7) + 7) % 7];
      const r = done ? (((st - 1) % 7) + 7) % 7 + 1 : ((st % 7) + 7) % 7;   // 这一轮七天里走到第几格
      const T7 = trail(7, 20, 80, 82, 64), P = [[6, 85]].concat(T7, [[92, 59]]);
      const dots = T7.map(([x, y], i) => ({ x, y, c: i < r ? 'on' : (!done && i === r ? 'nx' : '') }));
      const pin = r ? { x: T7[r - 1][0], y: T7[r - 1][1] } : { x: 8, y: 87 };
      const week = cal ? '<div class="zmp-week zmp-cal" aria-label="本月签到">' + cal.grid + '</div>' : '<div class="zmp-week">' + cyc.map((a, i) => '<span class="zmp-day' + (i < r ? ' is-done' : '') + '">' + FISH + a + '</span>').join('') + '</div>';
      return '<div class="zmp-in zmp-v">' + scene({ pre: '连签', big: st, unit: '天', pts: P, dots, pin, end: { x: 92, y: 60, h: '<span class="zsc-fish">' + FISH + '</span>' } }) +
        '<div class="zmp-vb">' + week + (done ? '<div class="zmp-go is-done">' + OKI + '今天已签到</div>' : '<button type="button" class="zmp-go" data-ckgo>签到<i>' + FISH + '+' + fmt(amt) + '</i></button>') + '</div></div>';
    }
    if (vw === 'task') {
      // 景里的数（今日 领了几样 / 一共几样）等内测任务行插进来以后照着行数补（taskScene）
      return '<div class="zmp-in zmp-v">' + taskScene0(0, 0) + '<div class="zmp-vb zmp-card"><div class="zmp-week" hidden></div><div class="zmp-h zmp-h2"></div>' + fwHtml(p) + '</div></div>';
    }
    if (vw === 'led') {
      const pts0 = (p.ledger || []).slice(0, 30).reverse().map((x) => Number(x.bal) || 0);
      const t0 = localToday(), today = (p.ledger || []).filter((x) => dayKey(x.at) === t0).reduce((a, x) => a + (Number(x.d) || 0), 0);
      let P = [[8, 80], [50, 74], [92, 70]], pin = { x: 86, y: 71 };
      if (pts0.length > 1) {
        const mx = Math.max(...pts0), mn = Math.min(...pts0), n = pts0.length;
        P = pts0.map((v, i) => [6 + (i / (n - 1)) * 82, 84 - ((v - mn) / (mx - mn || 1)) * 22]);
        pin = { x: P[n - 1][0], y: P[n - 1][1] };
      }
      return '<div class="zmp-in zmp-v">' + scene({ big: '<span class="zsc-bal">' + FISH + '<b data-num>' + fmt(shown(p.bal)) + '</b></span>', sub: '今天 <b class="' + (today > 0 ? 'up' : today < 0 ? 'dn' : '') + '">' + sign(today) + '</b>', pts: P, pin, dots: [] }) +
        '<div class="zmp-vb">' + sec('明细') + '<div data-led>' + ledHtml() + '</div></div></div>';
    }
    if (vw === 'stat') {
      let G = 0, Wn = 0; MODES.forEach(([k]) => { G += p.modes[k].g; Wn += p.modes[k].w; });
      // 坡线 = 最近 12 局一路走来（第一名 / 赢了往上，其余往下），我的头像立在最近一局
      const games = ledItems(p.ledger || []).filter((it) => it.game && it.res).slice(0, 12).reverse();
      let P, dots = [], pin;
      if (games.length > 1) {
        let y = 0; const ys = games.map((it) => (y += (it.res.won || it.res.rank === 1) ? -1 : 0.6));
        const mx = Math.max(0, ...ys), mn = Math.min(0, ...ys), n = games.length;
        P = ys.map((v, i) => [10 + (i / (n - 1)) * 78, 62 + ((v - mn) / (mx - mn || 1)) * 22]);
        dots = P.map(([x, yy], i) => ({ x, y: yy, c: games[i].res.won || games[i].res.rank === 1 ? 'on' : '' }));
        pin = { x: P[n - 1][0], y: P[n - 1][1] };
        P = [[4, P[0][1] + 2]].concat(P, [[94, P[n - 1][1]]]);
      } else { P = [[6, 85]].concat(trail(6, 22, 86, 82, 64)); dots = trail(6, 22, 86, 82, 64).map(([x, y]) => ({ x, y })); pin = { x: 8, y: 87 }; }
      const rate = G ? Math.round((Wn / G) * 100) + '%' : '—';
      return '<div class="zmp-in zmp-v">' + scene({ big: G, unit: '局', sub: G ? '赢了 ' + Wn + ' 局' : '打完一局，这里就有了', pts: P, dots, pin }) +
        '<div class="zmp-vb">' + sec('玩法') + '<div class="zmp-rings">' + MODES.map(([k, name, c]) => '<div class="zmp-ring">' + ring(p.modes[k].w, p.modes[k].g, c) + '<b>' + name + '<small>' + p.modes[k].g + '局</small></b></div>').join('') + '</div>' +
        sec('合计') + '<div class="zmv-sum"><span><b>' + G + '</b>局数</span><span><b>' + Wn + '</b>赢</span><span><b>' + rate + '</b>胜率</span></div></div></div>';
    }
    if (vw === 'medal') {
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
    return '';
  }
  function taskScene0(done, n) {
    const N = Math.max(n, 3), T = trail(N, 18, 82, 82, 64), P = [[6, 85]].concat(T, [[92, 59]]);
    const dots = T.map(([x, y], i) => ({ x, y, c: i < done ? 'on' : i === done && n ? 'nx' : '' }));
    const pin = done ? { x: T[done - 1][0], y: T[done - 1][1] } : { x: 8, y: 87 };
    return scene({ pre: '今日', big: done, unit: '/ ' + n, pts: P, dots, pin, end: { x: 92, y: 60, h: '<span class="zsc-yarn">' + YARN + '</span>' } }).replace('<div class="zsc">', '<div class="zsc" data-tsig="' + done + '/' + n + '">');
  }
  // 任务页：内测任务行插进来 / 领了一样以后，景里的「今日 x / n」和坡上的爪印跟着对（两栏都算）
  function taskScene() {
    if (vw !== 'task' || !body) return;
    const sc = body.querySelector('.zsc[data-tsig]'), rows = body.querySelectorAll('.zmp-vb .zmp-task');
    if (!sc || !rows.length) return;
    let done = 0; rows.forEach((r) => { if (r.querySelector('em')) done++; });
    const sig = done + '/' + rows.length;
    if (sc.dataset.tsig === sig) return;
    const t = document.createElement('template'); t.innerHTML = taskScene0(done, rows.length); sc.replaceWith(t.content.firstChild);
  }
  function setHead() {
    if (!el) return;
    el.classList.toggle('is-b', !!vw);
    Object.keys(VIEWS).forEach((k) => el.classList.toggle('is-v-' + k, vw === k));
    el.querySelector('.zmp-top h2').textContent = vw ? VIEWS[vw] : '猫咪档案';
    el.setAttribute('aria-label', vw ? VIEWS[vw] : '猫咪档案');
    const b2 = el.querySelector('.zmp-bal2'); if (b2) b2.hidden = !vw || vw === 'led';
    const m = el.querySelector('.zmp-mini'); if (m) m.classList.remove('on');
  }
  // 换一页（余额 → 流水 / 返回）：整页换掉，从右边（往里）或左边（返回）轻轻滑进来，滚到记着的位置
  function switchTo(v, top, dir) {
    vw = v; setHead();
    if (raw) { body.innerHTML = ''; paint(); } else wait();
    body.scrollTop = top || 0;
    const c = body.firstElementChild;
    if (c && c.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) c.animate([{ transform: 'translateX(' + (dir * 36) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.3,.8,.3,1)' });
    requestAnimationFrame(syncMini);
  }
  function goView(v) { if (!vw || v === vw || !VIEWS[v]) return; vStack.push({ v: vw, top: body.scrollTop }); switchTo(v, 0, 1); }
  function back() {
    if (vStack.length) { const s = vStack.pop(); switchTo(s.v, s.top, -1); return; }
    const cb = onBack; onBack = null;
    hide();
    if (cb) cb();
  }

  // ── 面板 ──
  let el = null, body = null, spark = null, last = null, lastKey = '';
  function build() {
    if (el) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('section');
    el.className = 'zmp'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '猫咪档案');
    el.innerHTML = '<div class="zmp-top"><button type="button" class="zmp-x" aria-label="返回">' + BACK + '</button><h2>猫咪档案</h2><span class="zmp-topr" data-topr></span>' + (ZMMN ? '<button type="button" class="zmp-bal2" aria-label="小鱼干流水" hidden>' + W().FISH + '<b data-num>0</b></button>' : '') + '</div><div class="zmp-body"></div>';
    document.body.appendChild(el);
    body = el.querySelector('.zmp-body');
    el.querySelector('.zmp-x').addEventListener('click', back);
    if (ZMMN) {
      el.querySelector('.zmp-bal2').addEventListener('click', () => goView('led'));
      new MutationObserver(() => { if (vw === 'task') requestAnimationFrame(taskScene); }).observe(body, { childList: true, subtree: true });
    }
    body.addEventListener('scroll', syncMini, { passive: true });
    body.addEventListener('click', (e) => {
      const bd = e.target.closest('[data-ser]');
      if (bd && last) { badgeCard(bd.dataset.ser); return; }
      const lf = e.target.closest('[data-lf]');
      if (lf) { led.filter = lf.dataset.lf; led.show = LED_STEP; paintLed(); return; }
      if (e.target.closest('[data-lmore]')) { moreLed(); return; }
      const lg = e.target.closest('[data-lg]');
      if (lg) { lg.classList.toggle('open'); return; }
      const fwb = e.target.closest('[data-fw]');
      if (fwb) { claimFw(fwb); return; }
      const ck = e.target.closest('[data-ck]');
      if (ck) { checkinNow(ck); return; }
      const mkb = e.target.closest('[data-mk]');
      if (mkb) { makeUpNow(mkb); return; }
      if (e.target.closest('[data-retry]')) { wait(); load(true); return; }
      if (e.target.closest('[data-login]')) { login(); return; }
      if (e.target.closest('[data-logout]')) { if (root.SiteAuth && root.SiteAuth.logout) root.SiteAuth.logout(); return; }
      if (e.target.closest('[data-edit]')) { editMe(); return; }
      const cg = e.target.closest('[data-ckgo]');
      if (cg) { const cell = body.querySelector('.zmp-week [data-ck]'); if (cell) { cg.outerHTML = '<div class="zmp-go is-done">' + OKI + '今天已签到</div>'; checkinNow(cell); } return; }
      if (e.target.closest('[data-go]')) close();
    });
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !isOpen() || document.querySelector('#sa-overlay.open')) return; const bm = el.querySelector('.zmp-bmask'); if (bm) bm.remove(); else back(); });
    // 登录 / 登出（2026-11-26 事故：在档案里点「登录保存」，档案先摆了一份 6,000、流水全空的，像账号被清空）：
    // 换了身份就先收掉旧那份、转圈，等钱包那边并完游客钱包再拉档案
    let was = W() && W().who ? W().who() : '';
    if (root.SiteAuth && root.SiteAuth.onChange) root.SiteAuth.onChange(() => {
      const now = W() && W().who ? W().who() : '';
      const changed = now !== was; was = now;
      if (!isOpen()) return;
      if (!changed) { load(true); return; }
      last = null; raw = null; led = { all: [], more: false, filter: 'all', show: LED_STEP, busy: false, open: false };
      wait();
      Promise.resolve(W().synced ? W().synced() : null).then(() => { if (isOpen()) load(true); });
    });
  }
  const isOpen = () => !!(el && !el.hidden);
  /* 余额 / 签到 / 今日首胜一律以钱包（zhamao-wallet.js 的 state = 服务器最新说的 + 待确认的）为准，档案自己不再记一份
   * （2026-11-28 前后端一致性第一步：以前领奖时这里自己加、失败了不退，余额越点越多；晚到的旧档案还会把刚领的盖回「领取」） */
  let raw = null;   // 服务器给的那份档案，原样留着；last = 它叠上钱包现在的状态
  function view(p0) {
    const s = W() && W().state ? W().state() : null;
    if (!p0 || !s || s.bal == null) return p0;
    const p = Object.assign({}, p0);
    p.bal = s.bal;
    if (p.checkin && !p.checkin.today && s.ck === W().today()) { p.checkin = Object.assign({}, p.checkin, { today: true, streak: p.checkin.streak + 1 }); if (p.ckDays && p.ckDays.indexOf(s.ck) < 0) p.ckDays = p.ckDays.concat(s.ck); }
    if (p.firstWin && s.fw) p.firstWin = Object.assign({}, p.firstWin, s.fw);
    return p;
  }
  let wired = false;
  function wire() { if (wired || !W() || !W().onChange) return; wired = true; W().onChange(() => { if (raw) last = view(raw); setTimeout(easeBal, 0); }); }   // 钱包变了：手里这份跟着对上（不重画；没有动画在放时大数字当场对上，比如服务器说这笔别处领过了）
  const shake = (elx) => { if (elx && elx.animate) elx.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 320 }); };
  const YARN = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.5" fill="#b4392c"/><path d="M-8.5 -5q8 -5 16 2M-10 1q10 -6 19.5 3M-7.5 7q8 -4 14 -1M-3 -10q-5 9 1 20M4 -9.8q-4 9 3 18" stroke="#f3c9bf" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".85"/></svg>';
  function skHtml() {
    if (vw) return '<div class="zmp-in zmp-sk zmp-v" aria-busy="true" aria-label="正在加载">' + scene({ big: '' }) + (NUI() ? '<div class="zmp-vb"><div class="zmp-yarn" data-yarn></div></div>' : '') + '</div>';
    const me = myFace(), FISH = W() && W().FISH ? W().FISH : '';
    const bar = (w, h) => '<i class="zmp-skb" style="width:' + w + ';height:' + h + 'px"></i>';
    const rings = '<div class="zmp-rings">' + MODES.map(([, name]) => '<div class="zmp-ring"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="30" fill="none" stroke="#ebe5d8" stroke-width="10"/></svg><b>' + name + '</b></div>').join('') + '</div>';
    let week = ''; for (let i = 0; i < 7; i++) week += '<span class="zmp-day" style="--i:' + i + '">' + FISH + bar('60%', 9) + '</span>';
    let act = ''; for (let i = 0; i < 28; i++) act += '<i></i>';
    let wall = ''; for (let i = 0; i < 8; i++) wall += '<span style="--i:' + i + '"><i class="zmp-skm"></i>' + bar('2.6em', 11) + '</span>';
    return '<div class="zmp-in zmp-sk" aria-busy="true" aria-label="正在加载">' +
      (NUI() ? '<div class="zmp-yarn" data-yarn></div>' : '<div class="zmp-yl"><span class="rail"></span><span class="line"></span><svg class="tail" viewBox="0 0 22 20" aria-hidden="true"><path d="M0 2q6 -1 8 5t9 8" stroke="#b4392c" stroke-width="2" fill="none" stroke-linecap="round"/></svg><span class="ball">' + YARN + '</span></div>' +
      '<div class="zmp-skrow"><svg class="weak" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 9.2a14 14 0 0 1 19 0"/><path d="M6 12.9a9 9 0 0 1 12 0"/><path d="M9.3 16.4a4.2 4.2 0 0 1 5.4 0"/><circle cx="12" cy="19.6" r="1.1" fill="currentColor" stroke="none"/></svg>' +
        '<svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 9.2a14 14 0 0 1 5-3.2M11 4.6a14 14 0 0 1 10.5 4.6M6 12.9a9 9 0 0 1 4-2.1M15 11.2a9 9 0 0 1 3 1.7M9.3 16.4a4.2 4.2 0 0 1 5.4 0"/><circle cx="12" cy="19.6" r="1.1" fill="currentColor" stroke="none"/><path d="M4 3.5l16 17"/></svg>' +
        '<button type="button" class="zmp-retry" data-retry aria-label="重试"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5"/><path d="M19.8 3.6v4.2h-4.2"/></svg></button></div>') +
      '<div class="zmp-card zmp-hero3"><div class="zmp-id"><span class="zmp-av">' + me.face + '</span><div class="info"><span class="zmp-nick"><span>' + esc(me.nick) + '</span></span>' +
        '<div class="zmp-bal"><span class="n">' + FISH + bar('4.2em', 30) + '</span></div></div></div>' + rings + '</div>' +
      '<div class="zmp-card zmp-medals"><div class="zmp-h">勋章</div><div class="zmp-wall">' + wall + '</div></div>' +
      '<div class="zmp-grid"><div class="zmp-card wide"><div class="zmp-h">签到</div><div class="zmp-skweek">' + week + '</div><div class="zmp-act">' + act + '</div></div></div></div>';
  }
  /* 2026-12-01 用户定稿：毛线和毛线团做成一体（断了 = 整根线松下来、带着团一起垂下去），重试图标重画——和加载页同一个零件（zhamao-netui.js）。
   * 那个文件没到时退回上面老的那套 */
  const NUI = () => root.ZhamaoNetUI || null;
  let skT = 0, skY = null, skCrawl = 0;
  function skMount() {
    clearInterval(skCrawl); skY = null;
    const host = body.querySelector('[data-yarn]');
    if (!host || !NUI()) return;
    skY = NUI().yarn(host, { p: 0, onRetry: () => { wait(); load(true); } });
    let p = 0;
    skCrawl = setInterval(() => { if (!host.isConnected) { clearInterval(skCrawl); return; } p += (0.9 - p) * 0.04; skY.set(p); }, 250);
  }
  function wait() {
    clearTimeout(skT);
    body.innerHTML = skHtml();
    skMount();
    if (skY) { skT = setTimeout(() => { if (skY && skY.el.isConnected) skY.slow(); }, 5000); return; }
    skT = setTimeout(() => { const k = body.querySelector('.zmp-sk'); if (k && !k.classList.contains('is-bad')) k.classList.add('is-slow'); }, 5000);
  }
  function waitBad() {
    clearTimeout(skT);
    let k = body.querySelector('.zmp-sk');
    if (!k) { body.innerHTML = skHtml(); k = body.querySelector('.zmp-sk'); skMount(); }
    if (skY && skY.el.isConnected) { clearInterval(skCrawl); skY.bad(); return; }
    const yl = k.querySelector('.zmp-yl'), ball = k.querySelector('.ball');
    const at = yl && ball && yl.clientWidth ? ((ball.offsetLeft + 11) / yl.clientWidth) * 100 : 60;   // 线就断在毛线团滚到的地方
    k.style.setProperty('--at', at.toFixed(1) + '%');
    k.classList.remove('is-slow'); k.classList.add('is-bad');
  }
  let openAt = 0;
  function load(force) {
    if (!W()) return;
    W().profile(force).then((p) => {
      const go = () => {
        if (!isOpen() || body.querySelector('[data-busy]')) return;   // 正在签到 / 领首胜的动画：那边放完会自己再拉
        if (last && JSON.stringify(p) === lastKey) return;   // 和摆着的（后台预取的那份）一样：不重摆，流水不跳
        render(p);
      };
      // 先摆了存的那份、档案还在滑进来：等它滑到位再对新数（2026-12-04 用户：进来以后像被硬刷了一下——滑到一半整页重画会卡一下）
      const lag = last ? openAt + 380 - Date.now() : 0;
      if (lag > 0) setTimeout(go, lag); else go();
    }).catch((e) => { if (e && e.message === 'who_changed') return; if (!last) waitBad(); });
  }
  function render(p) { raw = p; lastKey = JSON.stringify(p); paint(); }
  /* 已经摆着一份真档案时再来一份（服务器的新数 / 领完东西对数）：不整页重画，照着新的一处处对（2026-12-04 用户：进档案后那次刷新要平滑）——
   * 没变的地方原样不动（滚到哪、点开的流水、正在跳的签到格都不受影响）；余额数字原地滚过去；胜率环的弧长原地长 / 缩（CSS 过渡），
   * 百分比和局数原地换；真的多了少了东西的那一小块（新流水、新勋章）才换掉，换上来的淡入一下。
   * 内测插进签到卡的任务行（[data-zbcard]）不是这里画的：对的时候跳过它，卡片没被换掉它就一直在 */
  const ours = (el) => Array.prototype.filter.call(el.childNodes, (c) => !(c.nodeType === 1 && c.hasAttribute('data-zbcard')));
  function swapIn(o, n) {
    o.replaceWith(n);
    if (n.nodeType === 1 && n.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
  function morph(o, n, top) {
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { swapIn(o, n); return; }
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    if (o.hasAttribute('data-spark')) return;   // 走势线是摆好以后量着宽度画的，下面单独重画
    if (o.hasAttribute('data-led')) { const h = n.innerHTML; if (o.__zmpLed !== h) { o.innerHTML = h; o.__zmpLed = h; } return; }   // 流水没变就不动（点开的那几行留着）
    if (o.hasAttribute('data-num')) {
      if (o.textContent !== n.textContent && !animN) {
        const num = (t) => Number(String(t).replace(/[^0-9]/g, '')) || 0, fx = root.ZhamaoWalletFx;
        if (fx && W().fxOn && W().fxOn()) fx.roll(o, num(o.textContent), num(n.textContent), 480, { snd: false }).then(snapBal, snapBal); else o.textContent = n.textContent;
      }
      return;
    }
    if (!top) {   // 最外层那格的 class（刚浮上来的 is-fresh）不碰
      for (const a of o.getAttributeNames()) if (!n.hasAttribute(a) && a !== 'data-busy') o.removeAttribute(a);
      for (const a of n.getAttributeNames()) { const v = n.getAttribute(a); if (o.getAttribute(a) !== v) o.setAttribute(a, v); }
    }
    const oc = ours(o), nc = Array.from(n.childNodes);
    if (oc.length !== nc.length) { swapIn(o, n); return; }
    for (let i = 0; i < oc.length; i++) morph(oc[i], nc[i]);
  }
  function paint() {
    {
      const p = last = view(raw);
      const keep = led.all.length > (p.ledger || []).length && led.all[0] && p.ledger && p.ledger[0] && led.all[0].at === p.ledger[0].at;   // 翻过页、又没有新流水：留着翻到的
      if (!keep) led = Object.assign({}, led, { all: (p.ledger || []).slice(), more: !!p.ledgerMore });
      const cur = body.firstElementChild;
      const fresh = !!(cur && cur.classList.contains('zmp-sk'));   // 从空架子换成真档案：卡片轻轻浮上来
      clearTimeout(skT);
      if (cur && !fresh && cur.classList.contains('zmp-in')) {
        const t = document.createElement('template');
        t.innerHTML = html(p);
        morph(cur, t.content.firstChild, true);
        const zb = cur.querySelector('[data-zbcard]'); if (zb) zb.remove();   // 内测任务行按新数重插（zhamao-beta.js 看到没有了会当场补上，同一帧里，看不出来）
      } else {
        body.innerHTML = html(p);
        if (fresh) body.firstChild.classList.add('is-fresh');
        const box = body.querySelector('[data-led]'); if (box) box.__zmpLed = box.innerHTML;
      }
      if (vw && vw !== 'led' && !animN) { const n2 = el.querySelector('.zmp-bal2 [data-num]'); if (n2) n2.textContent = fmt(shown(p.bal)); }
      if (vw === 'task') requestAnimationFrame(taskScene);
      requestAnimationFrame(syncMini);
      const dt = body.querySelector('details.zmp-card'); if (dt && !dt.__zmpT) { dt.__zmpT = 1; dt.addEventListener('toggle', () => { led.open = dt.open; }); }
      // 打开档案就算看过了：拿到的徽章不再让左上角亮小黄点
      if (W().markBadgesSeen) W().markBadgesSeen((p.badgeList || []).filter((b) => b.got).map((b) => b.id));
      spark = body.querySelector('[data-spark]');
      const draw = () => { if (!spark || !spark.isConnected || !last) return; const svg = sparkSvg(last.ledger || [], Math.max(60, spark.clientWidth), spark.clientHeight || 28); if (spark.__zmpSvg !== svg) { spark.__zmpSvg = svg; spark.innerHTML = svg; } };
      if (spark) { draw(); if (root.ResizeObserver && !spark.__zmpRo) { spark.__zmpRo = new ResizeObserver(draw); spark.__zmpRo.observe(spark); } }
    }
  }
  /* 今日首胜（2026-11-26 用户：不在结算里发，像签到一样在档案里自己领）：签到那张卡里一行，
   * 赢了还没领 = 红框 +「领取」；领过 = 已领；今天还没赢 = 灰字「赢一局就有」 */
  function fwHtml(p) {
    const f = p.firstWin;
    if (!f) return '';
    const st = f.ready ? '<button type="button" data-fw>领取</button>' : f.done ? '<em>已领取</em>' : '<button type="button" class="go" data-go>去完成</button>';   // 2026-11-27 用户：「赢一局就有」不对，改「去完成」（点了回主页面开局）
    return '<div class="zmp-task' + (f.ready ? ' is-ready' : '') + '"><span>今日首胜<b>' + W().FISH + '+' + fmt(f.amount || 1000) + '</b></span>' + st + '</div>';
  }
  /* 2026-11-26 用户：点了领取，按钮要当场变「已领」（以前等服务器回来要好几秒，中间还能一直点）。
   * 点下去：这一行马上换成「已领」、鱼游进余额；服务器回来再按服务器的重摆；没领成就摆回「领取」、余额退回去 */
  /* 鱼游进余额（签到、今日首胜、内测任务共用，ZhamaoProfile.fishTo）。2026-11-27 用户：滑到「今日任务」时上面的余额已经看不见了——
   * 余额在屏上就游进余额；看不见就在顶栏（返回键旁）冒出一枚小鱼干胶囊，从当时的数滚上去，鱼游进它，放完一会儿胶囊淡掉。
   * 两种情况第一格里的大数字都会改成新数。返回动画的 Promise */
  // 内测本机账（zhamao-beta.js 挂 ZhamaoProfileBalAdj）：档案里显示的余额 = 服务器余额 + 这份，内测加的鱼直接算进总额（2026-11-27 用户：不要单独一行小计）
  const adj = () => { try { return typeof root.ZhamaoProfileBalAdj === 'function' ? Number(root.ZhamaoProfileBalAdj()) || 0 : 0; } catch (_) { return 0; } };
  const shown = (b) => Math.max(0, b + adj());
  /* 顶栏小鱼干（2026-11-27 用户：往上滑到看不见第一格的余额时，顶栏中间一直挂着余额；滑回来就收起） */
  let miniBusy = false;
  let miniPin = false;   // 2026-12-05 兑换卡开着：第一格余额被卡片挡住，顶栏常驻小鱼干胶囊，兑换的鱼游进这里
  function miniEl() {
    let mini = el.querySelector('.zmp-mini');
    if (!mini) { mini = document.createElement('span'); mini.className = 'zmp-mini'; mini.innerHTML = W().FISH + '<b></b>'; el.querySelector('.zmp-top h2').after(mini); }
    return mini;
  }
  const numEl = () => (body && body.querySelector('[data-num]')) || (vw && el && el.querySelector('.zmp-bal2 [data-num]')) || null;
  const heroSeen = (num) => { if (!body.contains(num)) return true; const br = body.getBoundingClientRect(), r = num.getBoundingClientRect(); return r.bottom > br.top + 8 && r.top < br.bottom - 8; };
  function syncMini() {
    if (!el || miniBusy) return;
    const num = numEl();
    const show = !!num && (miniPin || !heroSeen(num)), mini = el.querySelector('.zmp-mini');
    if (!show) { if (mini) mini.classList.remove('on'); return; }
    const m = miniEl(); m.querySelector('b').textContent = num.textContent; m.classList.add('on');
  }
  // 几笔进账动画可以叠着放（首胜的鱼还在游又点了任务）：每笔各滚各的，全部放完那一刻把大数字摆回钱包现在的数
  let animN = 0;
  function fishTo(fromEl, from, to, n) {
    animN++;
    const end = () => { animN = Math.max(0, animN - 1); if (!animN) snapBal(); };
    let p; try { p = fishTo0(fromEl, from, to, n); } catch (_) { p = Promise.resolve(); }
    return Promise.resolve(p).then(end, end);
  }
  function fishTo0(fromEl, from, to, n) {
    const num = numEl(), fx = root.ZhamaoWalletFx, on = fx && W().fxOn && W().fxOn();
    if (!num) return Promise.resolve();
    if ((heroSeen(num) && !miniPin) || !on) {
      if (on) return to > from ? fx.gain(W().FISH, fromEl, num.parentNode, from, to, { nums: num }) : fx.roll(num, from, to, 420);   // 加鱼统一一套（walletfx gain，条数按金额定，不再各处各写）
      if (fx) return fx.roll(num, from, to, 420);
      num.textContent = fmt(to); return Promise.resolve();
    }
    const mini = miniEl(), b = mini.querySelector('b');
    miniBusy = true;
    b.textContent = fmt(from); num.__zmwRoll = {}; num.textContent = fmt(to); mini.classList.add('on');
    return fx.gain(W().FISH, fromEl, mini, from, to, { nums: b, size: 24 })
      .then(() => { miniBusy = false; syncMini(); }, () => { miniBusy = false; syncMini(); });
  }
  // 从某处加 amt 条鱼进显示的余额（内测：任务、广告翻倍、救济）：按眼下摆着的数往上滚
  function addFish(fromEl, amt, n) {
    const num = numEl();
    if (!num) return Promise.resolve();
    // 滚到钱包现在的数（已经算上这一笔和别的还在路上的），不从屏幕上正在滚的数往上加——几笔动画叠在一起也落在对的数上
    const to = last && last.bal != null ? shown(last.bal) : (Number(String(num.textContent).replace(/[^0-9]/g, '')) || 0) + amt;
    return fishTo(fromEl || num, Math.max(0, to - amt), to, n || Math.min(4, 2 + Math.round(Math.log10(Math.max(10, amt)) - 2))).then(snapBal, snapBal);
  }
  function snapBal() { const num = numEl(); if (num && last && last.bal != null && !animN) { num.__zmwRoll = {}; num.textContent = fmt(shown(last.bal)); syncMini(); } }
  // 钱包的数变了（服务器对完数）而档案开着、没有鱼在游：大数字原地滚过去，不直接跳（2026-12-04）
  function easeBal() {
    const num = numEl(), fx = root.ZhamaoWalletFx;
    if (!num || !last || last.bal == null || animN) return;
    const to = shown(last.bal), from = Number(String(num.textContent).replace(/[^0-9]/g, '')) || 0;
    if (from === to) return;
    if (isOpen() && fx && W().fxOn && W().fxOn()) fx.roll(num, from, to, 480, { snd: false }).then(snapBal, snapBal); else snapBal();
  }
  let fwBusy = false;
  function claimFw(btn) {
    if (!last || fwBusy || !last.firstWin || !last.firstWin.ready) return;
    fwBusy = true;
    const prev = last.firstWin, amt = prev.amount || 1000, from = shown(last.bal), to = from + amt;
    const row = btn.closest('.zmp-task');
    const anim = fishTo(btn, from, to, 3);
    if (row) { row.classList.remove('is-ready'); row.dataset.busy = '1'; btn.outerHTML = '<em>已领取</em>'; }   // data-busy：领的路上不重画
    const done = () => { fwBusy = false; if (row) delete row.dataset.busy; };
    // 钱包那边记进待确认单（余额、「已领」当场算数；网断了它自己重发）。服务器明确不给：按服务器的样子摆回去，这一行轻抖一下
    W().claimFirstWin().then(() => anim).then(() => { done(); setTimeout(() => load(true), 350); })
      .catch(() => { done(); if (raw) { paint(); shake(body.querySelector('.zmp-task')); } load(true); });
  }
  /* 签到（2026-11-22 用户：点了要马上有反应，鱼要飞进档案里的余额，不是飞去后面的左上角）：
   * 点下去这格当场变成「已签」，连签数 +1，余额从格子里游出几条鱼进到上面的大数字、数字滚上去；同时发给服务器，
   * 服务器回来且动画放完再按服务器的数据重摆一遍；失败就按服务器的样子摆回去 */
  function checkinNow(ck) {
    if (!last || ck.dataset.busy) return;
    ck.dataset.busy = '1';
    ck.disabled = true;
    const amt = Number(ck.getAttribute('aria-label').split(' ').pop()) || 0, from = shown(last.bal), to = from + amt;
    ck.classList.remove('is-now'); ck.classList.add('is-done');
    if (ck.classList.contains('tdy')) ck.className = 'ck now' + (ck.classList.contains('big') ? ' big' : '');   // ?zmcal=b 月历格：当场涂黑
    const wk = ck.closest('.zmp-card'), sk = wk && wk.querySelector('.zmp-h small'); if (sk) sk.textContent = '连签 ' + (last.checkin.streak + 1) + ' 天';
    const anim = fishTo(ck, from, to, Math.min(4, 2 + Math.round(amt / 100)));
    // 签成功、鱼游完：交给 root.ZhamaoAfterCheckin(amt)（2026-11-27 用户：签到成功弹窗「知道了 / 看广告领翻倍」，关了就没有第二次机会；弹窗由内测 zhamao-beta.js 挂这个钩子）
    W().checkin(amt).then(() => anim).then(() => { delete ck.dataset.busy; setTimeout(() => load(true), 350); if (typeof root.ZhamaoAfterCheckin === 'function') { try { root.ZhamaoAfterCheckin(amt); } catch (_) { /* 内测钩子出错不影响签到 */ } } })
      .catch(() => { delete ck.dataset.busy; if (raw) paint(); load(true); });
  }
  function login() {
    watchLogin();
    if (root.SiteAuth && root.SiteAuth.openLogin) root.SiteAuth.openLogin();
  }
  /* 登录没成功（2026-12-01 用户）：登录框是全站共用的那张，关掉以后游戏这边补一张小咪卡片——
   * · 登录框里报过错、关掉时还没登上：机器猫 +「没登上」+「再试」
   * · 在微信这类 App 自带的浏览器里（Google 的通行密钥验证在里面过不了），开了一阵子、关掉时还没登上：「换个浏览器打开」+「复制链接」 */
  let loginWatched = false;
  function watchLogin() {
    if (loginWatched || !root.MutationObserver) return;
    const ov = document.getElementById('sa-overlay'), errEl = document.getElementById('sa-error');
    if (!ov) return;
    loginWatched = true;
    let openAt = 0, hadErr = false;
    const inAuthed = () => { try { return !!(root.SiteAuth && root.SiteAuth.getUser && root.SiteAuth.getUser()); } catch (_) { return false; } };
    if (errEl) new MutationObserver(() => { if (errEl.textContent && !errEl.classList.contains('ok')) hadErr = true; }).observe(errEl, { childList: true, characterData: true, subtree: true });
    new MutationObserver(() => {
      const on = ov.classList.contains('open');
      if (on) { if (!openAt) { openAt = Date.now(); hadErr = false; } return; }
      if (!openAt) return;
      const dur = Date.now() - openAt, bad = hadErr; openAt = 0; hadErr = false;
      setTimeout(() => {
        const card = root.ZhamaoNetCard, N = NUI();
        if (!card || !N || inAuthed()) return;
        const again = () => { if (root.SiteAuth && root.SiteAuth.openLogin) root.SiteAuth.openLogin(); };
        if (N.inApp() && (bad || dur > 5000)) {
          card('globe', '换个浏览器打开', again, { label: '复制链接', icon: 'link', on: (b) => {
            const url = location.origin + location.pathname;
            const ok = () => { b.innerHTML = N.ICON.check.replace('zn-ic', 'zn-ic ln') + '已复制'; };
            try { navigator.clipboard.writeText(url).then(ok, () => {}); } catch (_) { /* 复制不了：卡片留着 */ }
            return false;
          } });
        } else if (bad) card('user', '没登上', again);
      }, 350);
    }).observe(ov, { attributes: true, attributeFilter: ['class'] });
  }
  function open(v, o) {
    build(); wire();
    vw = ZMMN && VIEWS[v] ? v : ''; vStack = []; onBack = (vw && o && o.onBack) || null; setHead();
    if (root.ZhamaoWalletFx) root.ZhamaoWalletFx.cancelAll();   // 左上角还在放的进账动画收掉（档案盖上来了）
    last = null; raw = null;
    led = { all: [], more: false, filter: 'all', show: LED_STEP, busy: false, open: false };
    const cached = W() && W().profileCached ? W().profileCached() : null;   // 先摆上次存的，服务器回来再换（2026-11-23 用户：等两秒太久）
    openAt = Date.now();
    if (cached) { body.innerHTML = ''; render(cached); } else wait();   // 打开时整页摆一次（上次关掉时留着的不拿来对）
    if (el.hidden && el.nextElementSibling) document.body.appendChild(el);   // 层级表：整页同一档，后开的盖住先开的（商店开着再点开流水 = 档案挂到最后）
    el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-on')));
    load();
  }
  function hide() {
    if (!el || el.hidden) return;
    if (root.ZhamaoWalletFx) root.ZhamaoWalletFx.cancelAll();
    el.classList.remove('is-on');
    const done = () => { el.hidden = true; };
    const bm = el.querySelector('.zmp-bmask'); if (bm) bm.remove();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else setTimeout(done, 320);
    if (W()) W().me();
  }
  function close() { hide(); }

  root.ZhamaoProfile = { open, close, back, login, isOpen, VIEWS: ZMMN ? VIEWS : null, face: myFace,
    edit: (cb) => { build(); onEdited = cb || null; editMe(true); },   // ?zmmn=b 菜单头像：改名字头像（不开档案）
    bump: () => {}, shake, fishTo: (fromEl, from, to, n) => (body ? fishTo(fromEl, from, to, n || 3) : Promise.resolve()), addFish, refreshBal: () => { const num = numEl(); if (num && last) num.textContent = fmt(shown(last.bal)); syncMini(); }, badgeSvg: (id) => badgeSvg(id), badgeHow,
    pinMini: (on) => { miniPin = !!on; if (el) { if (on) syncMini(); else { const m = el.querySelector('.zmp-mini'); if (m) m.classList.remove('on'); syncMini(); } } },   // 兑换卡（zhamao-redeem.js）
    reload: () => { if (isOpen()) load(true); } };   // 「解锁勋章」整页弹窗借用勋章图和说明（zhamao-wallet.js badgeShow）
})(window);
