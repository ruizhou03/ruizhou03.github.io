/* 拱猪 · 单机牌桌（我 + 3 家 AI）。规则在 gongzhu-rules.js，AI 在 gongzhu-ai.js。
 * 座位：0 我（下方）→ 1 下家（右）→ 2 对家（上）→ 3 上家（左），出牌按逆时针。
 * 界面尽量不用文字提示：轮到谁看头像描边，能出哪张看手牌亮暗，吃了什么看吃牌区的真牌面。 */
(() => {
  'use strict';

  const R = window.GongzhuRules;
  const AI = window.GongzhuAI;
  const HL = window.GongzhuHlog || null;
  // 匿名运营数据（gongzhu-track.js，2026-12-10）：主页点了什么、教程走到第几段、开盘 / 打完一盘
  const trk = (name, p) => { try { if (window.GongzhuTrack) window.GongzhuTrack.ev(name, p); } catch (_) { /* 记不上不要紧 */ } };   // 真人单机对局匿名日志（gongzhu-hlog.js，2026-12-07）：每局打完发一条，联机由服务器自己记
  const T = window.GongzhuTutorial;
  const TUT_KEY = 'gz.tut.v1';
  const TUT_DONE_KEY = 'gz.tutdone.v1';  // ?gzteach=b：真的从头学到尾的那几套 { basic, adv }（下面两个键跳过也会记，只管「不再提醒」）
  const ADV_KEY = 'gz.tutadv.v1';        // 学过进阶教程（明牌）
  const EXPOSE_TIP_KEY = 'gz.exposetip.v1';   // 正式对局里第一次碰到明牌的小提示，出过一次就不再出
  const STORE_KEY = 'gz.match.v1';
  const TM = window.GongzhuTeam || null;   // 组队玩法（gongzhu-team-pv.js，?gzteam=0 关）：没加载到时是 null，下面凡是 TM / match.team 的地方都不走
  const CAPS_KEY = 'gz.roundcaps.v1';   // 联机「每局得分」里各家吃了什么（见 keepRoundCaps）
  const SETTINGS_KEY = 'gz.settings.v1';
  const VERSION = '20261101d';   // 加了规则开关和亮牌，局面结构变了，旧存档作废

  const SOLO_NAMES = ['我', '下家', '对家', '上家'];
  const SOLO_AVATARS = ['我', '下', '对', '上'];
  let NAMES = SOLO_NAMES.slice();       // 联机时换成三家的昵称（我永远在下方）
  let AVATARS = SOLO_AVATARS.slice();
  const TIER_LABELS = { easy: '入门', normal: '普通', hard: '高手', master: '大师' };   // 大师（2026-12-28 用户）：最强的机器人，毫无保留；高手是照着人削过记牌和推算的
  const TIER_ORDER = ['easy', 'normal', 'hard', 'master'];
  const TURN_SEC_OPTS = { 10: '10 秒', 20: '20 秒', 0: '不限时' };
  /* ?gzpol=b（2026-12-08 预览，用户一批细节）：限时 10 秒 / 20 秒 / 不限时；牌桌左上放小号「拱猪」字标（gongzhu-me-pv.js 画）；
   * 其余（「我的」顶栏、手牌参照、门票）在 gongzhu-me-pv.js / gongzhu-cover.js */
  const GZPOL = new URLSearchParams(location.search).get('gzpol') !== '0';
  /* ?gztime=b（2026-12-11，已默认上线）：单机不让选思考时间，一律不限时——开局单和设置里都没有这一栏；存过 10 / 20 秒也照不限时算。
   * settings.turnSec 留着不动，只用作开联机房间时的默认限时；联机房间的限时规则不变 */
  const GZTIME = new URLSearchParams(location.search).get('gztime') !== '0';   // 2026-12-11 用户说上线：默认开，?gztime=0 回旧版
  /* ?gzland=b（2026-12-08 预览）：手机横屏重排——对家头像落在正中、我的头像和左边那家对齐（不再贴最左），见 gongzhu.css 末尾 */
  if (new URLSearchParams(location.search).get('gzland') !== '0') document.documentElement.classList.add('gz-land-b');   // 2026-12-08 用户同意上线；?gzland=0 回旧版
  /* gztab（2026-12-14 用户说上线，默认；?gztab=0 回旧）：平板 / 电脑横屏，左右两家头像和各自出牌那张牌上下对齐（原来整组居中，头像被下面的吃牌区顶得偏上），吃牌照旧挂头像下方。见 gongzhu.css 末尾 */
  if (new URLSearchParams(location.search).get('gztab') !== '0') document.documentElement.classList.add('gz-tab-b');
  const SEC_CHOICES = GZPOL ? [[10, '10 秒'], [20, '20 秒'], [0, '不限时']] : [[20, '20 秒'], [30, '30 秒'], [0, '不限时']];
  /* ?gzthink=a|b（2026-12-08 预览，用户：明牌等待别用桌子中间那行字）：明牌阶段还没表态的别家，头像外圈转一道弧、头上冒「…」气泡，表完就停；
   * 桌子中间「等其他玩家决定明牌 · N」不再出。机器人 / 秒回的人也假装想 1–3 秒，免得一眼看出谁手里没特殊牌。
   * a 手里没牌可明：照旧不问我（过一两秒替我回「不明牌」）；b 照样出「明牌 / 不明牌」，「明牌」灰着点不了，只能点「不明牌」 */
  // 2026-12-08 用户选 b，已设默认；?gzthink=0 回旧版（桌子中间一行字），?gzthink=a 是没选上的甲
  const GZTHINK = new URLSearchParams(location.search).get('gzthink') === '0' ? '' : 'b';   // 2026-12-15 用户：落选的 a 版删掉
  if (GZTHINK) document.documentElement.classList.add('gz-think-on');
  const HURRY_MS = 5000;   // 最后 5 秒头像开始跳
  const SUIT_NAMES = ['黑桃', '红桃', '方块', '草花'];

  // trickShow：一墩打满停多久；fly：分牌飞进吃牌区；fade：没分的牌就地淡出
  // roundEnd：最后一张分牌落进吃牌区后，等本局分数完（最长约 0.9 秒）再结这一局
  const PACE = { aiMin: 400, trickShow: 450, fly: 320, fade: 200, roundEnd: 800 };   // 2026-11-09 整体快约四分之一（一墩约 2.6 秒）
  const PIGS = window.GongzhuPig || null;   // 猪的形象统一（gongzhu-pig.js；?gzpigs=0 没加载就是 null，用旧图）
  const POP = window.GZPop;   // 弹窗的公用样子：一幕景、猪站在坡上高出上沿（gongzhu-pop.js）
  const PIG2 = (PIGS && PIGS.scene) || null;   // 扁平猪（gongzhu-pig2.js，?gzpp=0 回旧；没加载就是 null，用原来的画）
  // 本机调试：?gzauto=1 让「我」也由 AI 代打并加速，用来一口气验到结算 / 一盘结束
  const AUTO = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('gzauto') === '1';
  /* 盘终收尾预览（待用户挑）：?gzpv=final-a 领奖台 / final-b 墨园榜单 / final-c 原表加奖章；进页面读一次，不带参数 = 现状 */
  const GZPV = (() => { const v = new URLSearchParams(location.search).get('gzpv') || ''; return /^final-([abc]|b[123]|b3[a-d]|b3a[12])$/.test(v) ? v : ''; })();
  const ROLL = GZPV.startsWith('final-b3');
  // 甲（素绢灰青）里猪印放哪：final-b3a1 盖在分数左边 / final-b3a2 头像直接换成猪（final-b3a 原样：印压在头像角上）
  const SEAL_AT = ROLL ? GZPV.slice(9) : '';   // 乙三宣纸卷及它的几套配色（final-b3a～b3d 只换颜色和装裱，结构相同）
  /* 房主管人 / 暂停 / 本房间战绩（画法全在 gongzhu-host-pv.js，这里只留挂钩）：
   * 用户 2026-11-23 定 = 房主那一排甲（三颗图标）+ 暂停一（顶栏键 + 罩桌）+ 战绩三（排行榜：大厅右上角标签 / 局中菜单，按累计分），不带参数就是这一套。
   * 还能拿 ?gzhost=<a|b|c><1|2><1|2|3> 看别的版本对比；暂停卡样式另用 ?gzpause=（见 gongzhu-host-pv.js） */
  const GZHOST = (() => {
    const m = /^([abc])([12])?([123])?$/.exec(new URLSearchParams(location.search).get('gzhost') || '');
    if (!m) return { row: 'a', pause: '1', rec: '3' };
    const d = { a: '11', b: '22', c: '12' }[m[1]];
    return { row: m[1], pause: m[2] || d[0], rec: m[3] || d[1] };
  })();
  let hostPv = null;
  /* 桌沿金线 + 大厅名帖（画法全在 gongzhu-rim-pv.js）：2026-11-24 用户定 = f（三家在上、小圆角金线穿过四家头像、正菱形出牌区）+ 名帖大厅，不带参数就是这一套。
   * 还能拿 ?gzrim=<a|b|c|d|e|f><1|2> 看别的版本对比；?gzrim=0 = 改版前的牌桌（没有金线）
   * 2026-11-30 用户改定 = g：回到金线之前的原版牌桌（不画金线，座位、吃牌区排法一概照旧），只改两处——
   *   别家手牌数从一排牌背收成头像右上角一个数字角标（打完最后一张角标就撤掉）；「上家 / 对家 / 下家」签不写。大厅仍是名帖。
   *   不带参数就是这一套；?gzrim=f = 上一版（金线穿头像），?gzrim=0 = 连大厅也是改版前 */
  const GZRIM = (() => {
    const q = new URLSearchParams(location.search).get('gzrim');
    if (q === '0') return null;
    const m = /^([abcdefg])([12])?$/.exec(q || '');
    return m ? { rim: m[1], lobby: m[2] || '1' } : { rim: 'g', lobby: '2' };
  })();
  const OPEN_TABLE = !!GZRIM && GZRIM.rim === 'g';
  let rimPv = null;
  /* 房间首页（画法全在 gongzhu-room-pv.js）：2026-11-24 用户定 = b 整页请帖（邀请链接进来，封面下半截换成请帖），「联机」单子房号框换名帖，不带参数就是这一套。
   * ?gzroom=a = 邀请弹窗版对比；?gzroom=0 = 改版前（普通加入弹窗） */
  const GZROOM = (() => {
    const q = new URLSearchParams(location.search).get('gzroom');
    if (q === '0') return null;
    return /^[ab]$/.test(q || '') ? q : 'b';
  })();
  let roomPv = null, roomPvReady = null;
  /* 局中菜单 / 顶栏 / 暂停页 / 单机身份预览（待用户挑）：?gzmenu=menu-a|b|c, bar-a|b, pause-a|b, me-a|b，逗号分隔可组合；进页面读一次，不带参数 = 现状 */
  const MENU_PV = (() => {
    const set = new Set((new URLSearchParams(location.search).get('gzmenu') || '').split(',').map((x) => x.trim()));
    const one = (keys) => keys.find((k) => set.has(k)) || '';
    return { menu: one(['menu-a', 'menu-b', 'menu-c']), bar: one(['bar-a', 'bar-b']), pause: one(['pause-a', 'pause-b']), me: one(['me-a', 'me-b']) };
  })();
  /* 新手教程 / 实战引导预览（待用户挑；2026-11-22 对照百变小咪审查 D5 + A8）：?gztut=a|b 选剧本，
   * 可以用逗号接 guide-a|guide-b（实战引导的呈现：桌中放大亮相 / 原位发光加小气泡）、
   * reset（清掉看过的引导，从头再看一遍）。例：?gztut=b,guide-b。不带参数 = 现状（旧教程、旧的明牌小提示） */
  const GZTUT_PV = (() => {
    const toks = (new URLSearchParams(location.search).get('gztut') || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!toks.length) return null;
    const v = { script: 'a', guide: 'a', reset: false };
    for (const t of toks) {
      if (/^[ab]$/.test(t)) v.script = t;
      else if (/^guide-[ab]$/.test(t)) v.guide = t.slice(6);
      else if (t === 'reset') v.reset = true;
    }
    return v;
  })();
  /* 2026-12-22 用户（原预览 ?gzteach=b）：两套教程重做成一步一句——新手教程先发一遍牌再开打、牌打到一半停下来讲花色；
   * 进阶教程（明牌）后面加三手牌自己选明不明；主页面点「教程」先选哪一套；教程里顶栏能直接换另一套。剧本在 gongzhu-tutorial.js short.c / advanced4 */
  const GZTEACH = new URLSearchParams(location.search).get('gzteach') !== '0';   // 2026-12-22 用户同意上线；?gzteach=0 回旧教程
  if (GZTEACH) document.documentElement.classList.add('gzt-b');
  /* 封面和「我的」预览（2026-12-07 UI 升级第一步，待用户挑）：?gzcover=b —— 封面淡色剪影背景、猪入场 + 眨眼、左上头像和积分胶囊，
   * 点开是「我的」（头像名字、积分、签到、原战绩）。积分和签到都是假数据，只存本机预览用的 key。画法全在 gongzhu-me-pv.js / .css；不带参数 = 现状 */
  const GZCOVER = new URLSearchParams(location.search).get('gzcover') === '0' ? '' : 'b';
  // ?gzend=b（2026-12-07 UI 升级第二步，预览）：一盘打完 = 照百变小咪的领奖台（2-1-3 台子 + 每人积分奖罚 + 我的积分数上去、金币飞进余额 + 看视频翻倍位）；画法见 showFinal 的 GZEND 分支
  // ?gzres=b（2026-12-07 用户提的，预览）：每局结算每家一行 = 头像名字 · 吃牌 · 本局；下面一根以 0 为中线的条画累计分，这一局的增减另画一段（会长出来）
  const GZRES = new URLSearchParams(location.search).get('gzres') !== '0';   // 2026-12-07 用户同意上线；?gzres=0 回原来的表格
  /* ?gzhome=b（2026-12-07 用户，预览，照百变小咪）：主页「单机」「联机」一行两个、不带任何小字（有没打完的单机 / 还在的房间只亮一个小黄点）；
   * 点「联机」直接建房进房间（上次的房间还在就回那间）；房间中间房号下面一排规则小牌（房主点了改，客人点了只看）；
   * 单机开局单有存档时：左下一颗「继续」，「新开一盘」往右缩 */
  const HOME_B = new URLSearchParams(location.search).get('gzhome') !== '0';   // 2026-12-07 用户同意上线；?gzhome=0 回旧版
  if (HOME_B) document.documentElement.classList.add('gzh-b');
  /* 联机入口与房间权限（2026-12-08 用户提并同意上线，默认开；?gzroom2=0 回旧版）：主页「联机」先给「创建房间 / 加入房间」两个选项（不再直接建房），
   * 房间菜单去掉「加入别的房间」；观战一律看得到所坐那家的牌、菜单不再有「让观战看我的牌」；房主请离只在大厅 / 两局之间 */
  const ROOM2 = new URLSearchParams(location.search).get('gzroom2') !== '0';
  if (ROOM2) document.documentElement.classList.add('gzr2-b');
  /* ?gzleave=b（2026-12-10 用户，预览）：房间里「回到主页面」和「离开房间」分开。
   *   回到主页面 = 座位还是我的：一局正打着就先开托管（机器人替我打），本机停下、记着这个房间；主页面「联机」单子顶上一张「回到房间」卡，点了接着打（托管自动收回）。
   *   离开房间 = 真走了：座位交给机器人打完这一盘、输赢照算，不再记这个房间，「联机」不会再把我带回去。
   *   记着一个房间时去开新房间 / 进别的房间：先问一句「离开房间 NNNN？」，点了才走。
   *   每局结算页的「退出」换成「主页面」（同回到主页面） */
  const GZLEAVE = new URLSearchParams(location.search).get('gzleave') !== '0';   // 2026-12-10 用户说上线：默认开，?gzleave=0 回旧版
  /* ?gzhome=b（2026-12-12 用户，预览）：牌局里点左上角「拱猪」两个字 = 回到主页面。
   *   单机 / 教程跟菜单里「回到主页面」一样（单机存着、主页「继续」接着打）；联机同「回到主页面」（局中先开托管、记着房间，主页有「回到房间」卡），不是离开房间 */
  const GZHOME = new URLSearchParams(location.search).get('gzhome') !== '0';   // 2026-12-12 用户说上线：默认开，?gzhome=0 回旧版
  /* ?gzswipe=b（2026-12-12 用户，预览）：「回到房间」卡照苹果通知左滑——慢滑露出「清除」、快滑 / 滑过大半直接删；清掉 = 真离开那个房间（座位交给机器人），卡和「联机」小黄点都没了。
   * 同时修「10 小时还记着房间」：以前记着的房间只看服务器在不在，而服务器每被问一次就续 24 小时，于是一直在。现在：
   *   · 回主页面 / 退出超过 HOME_TTL（2 小时）就不再提示，顺手替我离开那个房间；
   *   · 服务器说房间没了，卡和小黄点直接消失（以前是卡变灰、黄点还亮着）。 */
  const GZSWIPE = new URLSearchParams(location.search).get('gzswipe') !== '0';   // 2026-12-12 用户说上线：默认开，?gzswipe=0 回旧版
  const HOME_TTL = 2 * 3600e3;
  /* ?gzmsg=b（2026-12-10 用户，预览）：少弹那种黑底文字条。托管 / 坐下 / 请离 / 房主托管别人这几句不弹（头像旁的小机器人、座位本身就说明了）；
   *   还要说的（网络、出错、屏蔽…）换成奶白小帖子，金色细框，放在牌桌上方，不压手牌和出牌键 */
  const GZMSG = new URLSearchParams(location.search).get('gzmsg') !== '0';   // 2026-12-10 用户说上线：默认开，?gzmsg=0 回旧版
  if (GZMSG) document.documentElement.classList.add('gzmsg-b');
  /* 2026-12-22 用户报：时不时弹一行「网络出了点问题，再试一次」；并要求所有提示都用正式的悬浮弹窗，不要一行文字（?gztip=0 回旧）。
   *   查出来几乎都是误报：一局打完（或两局之间）点「主页面」/ 左上角字标 / 自己头像，网页会发「开托管」，
   *   服务器 12-17 起两局之间不许开（not_playing），而 NET.message 把不认识的拒绝一律写成网络问题。现在：
   *   ① 两局之间不再发开托管；② 因为牌局已经往前走而被拒的操作（见 STALE）不提示，等新状态重画；
   *   ③ 真断网 / 服务器重启时先自动重发几次（见 actRetry），连不上才盖「正在重新连接」，连上自己收；
   *   ④ 界面代码自己出错不再当成网络问题；⑤ toast() 的话统一变成弹窗（见 NOTICES） */
  const GZTIP = new URLSearchParams(location.search).get('gztip') !== '0';
  /* ?gzmenu2=b（2026-12-10 用户，预览）：房间菜单重排。「每局得分」「战绩」「排行榜」三个看着都是分数、分不清——
   *   合成一条「分数」，点开一个弹窗两页：这一盘（每局得分表）/ 房间排行（这个房间历来累计）；个人「战绩」挪回主页面「我的」里，房间菜单不放。
   *   「回到主页面」「离开房间」和上面用一道浅线隔开 */
  // 2026-12-11 用户说上线：已设默认（「分数」只留这一盘，排行榜不放）；?gzmenu2=0 回旧菜单
  const GZMENU2 = new URLSearchParams(location.search).get('gzmenu2') !== '0';
  /* ?gzsc=b（2026-12-12 用户，预览）：联机房间右上角的奖杯（点开是旧样式「排行榜」）和菜单里的「分数」只留一个——
   *   右上角常驻一颗「分数」圆图标（菜单「分数」那个柱状图样式，不用奖杯：不是发奖、也不是排名，是累计分），等人时、打牌时都在，
   *   点开就是新的「分数」页（累计在上、每局在下）；菜单里不再放「分数」。
   * ?gzsc=a：反过来，只留菜单里的「分数」（新样式），等人页右上角的奖杯（旧样式排行榜）拿掉——
   *   牌桌上每家头像下本来就写着累计分；打牌时顶栏已有暂停 / 说一句 / 声音 / 规则 / 菜单五颗，360 宽的手机再加一颗就放不下 */
  // 2026-12-12 用户说上线 a：默认只放菜单、奖杯拿掉；?gzsc=0 回旧（奖杯 + 菜单都有），?gzsc=b 看右上角那版
  const GZSC = new URLSearchParams(location.search).get('gzsc') === '0' ? '' : 'a';   // 2026-12-15 落选的 b 版（右上角常驻）已删
  /* ?gzfen=b（2026-12-16 用户：房间里「结算」键名不副实——点了并不会结束这一盘，只是看分数）预览：
   *   两局之间桌上那颗「结算」改叫「分数」（柱状图标），点开就是菜单原来那张「分数」页；菜单里不再放「分数」；
   *   打牌时左上角「第 N 局」后面加一个小柱状图，点它也开「分数」页（顶栏右边不再加键，360 宽放不下）
   *   2026-12-16 用户说上线：已默认，?gzfen=0 回旧 */
  const GZFEN = new URLSearchParams(location.search).get('gzfen') !== '0';
  if (GZFEN) document.documentElement.classList.add('gzx-fen');
  /* ?gzwait=a|b|c（2026-12-12 用户，预览）：联机等人页「自己那一栏空、头像靠左显得怪」，重排等人页——
   *   a 我坐正下方：我的头像挪到正中、头像在上名字在下（和上面三家一个样子），空着的手牌区收掉，整页上下对称
   *   b 牌背等发牌：a 的基础上，手牌区摆一把扣着的牌背（13 张小扇形），像牌已经放好、等开局
   *   c 四人一排：上面一排和我那一栏都不放，房号牌下面一排四个座位（我在最左，往后是下家 / 对家 / 上家），全挤在中间一块 */
  // 2026-12-12 用户说上线 a（连同开局动画）：默认 a；?gzwait=0 回旧版，?gzwait=b|c 看另两版
  /* ?gzbot=b（2026-12-17 用户，预览；要服务器认 add_ai / set_ai 带来的 nick / avatar）：房主加机器人时先叫「机器人」、一两秒后才变成随机名字——
   *   改成网页这边给每一档备好两个名字和头像（联机每档最多也就两个），点了直接用、一起发给服务器，画面上一出来就是定好的名字 */
  // 2026-12-17 用户说上线（服务器 v319 已部署）：已默认，?gzbot=0 回旧
  const GZBOT = new URLSearchParams(location.search).get('gzbot') !== '0';
  if (GZBOT) document.documentElement.classList.add('gzbot-b');
  const GZWAIT = new URLSearchParams(location.search).get('gzwait') === '0' ? '' : 'a';   // 2026-12-15 落选的 b / c 版已删
  if (GZWAIT) document.documentElement.classList.add('gzw-' + GZWAIT);
  /* ?gzvote=b（2026-12-10 用户，预览；要服务器 propose / vote 动作）：两局之间房主可以提「分数清零重来」「改终点 / 限时」，坐着的真人都点同意才生效。
   *   只改规则时，按现在累计分一改就会结束这一盘的终点选项置灰（比如有人已经 −1000，不能改成「有人到 −1000」）；勾了清零就不受限 */
  // 2026-12-11 用户说上线：已设默认（改规则房主直接改、分数清零要大家同意，服务器 zircon-urge#15）；?gzvote=0 回旧版
  const GZVOTE = new URLSearchParams(location.search).get('gzvote') !== '0';
  const GZONL = new URLSearchParams(location.search).get('gzonl') !== '0';   // 联机暂停弹窗，说明见 VOTE_ROWS 上面
  const GZEND = new URLSearchParams(location.search).get('gzend') !== '0';   // 2026-12-07 用户同意上线；?gzend=0 回原来的分数表
  const END_ADS = false;   // 领奖台下「×2 / 少扣一半」看视频入口：用户 2026-12-07 说先不放
  const GUIDE_KEY = 'gz.guide.v1';          // 实战引导看过哪几样（预览中，见 guideShow）
  const FIRST_KEY = 'gz.firstask.v1';       // 第一次点「单机」问过要不要学教程了（见 firstAsk）
  let guideSet = null, guideCur = null;
  if (GZTUT_PV && GZTUT_PV.reset) { try { localStorage.removeItem(GUIDE_KEY); } catch (_) { /* 无痕 */ } }
  /* 出牌预览（待用户挑，2026-11-22）：?gzplay=fly-a,one-b,exp-c ——逗号分隔、三组任意组合，不带 = 现状（见「出牌预览」一节）。
   *   fly-a 直线 / b 弧线 / c 弧线 + 落定转正压一下 / d 丙 + 别家翻面   牌怎么到出牌位（另带手牌滑动合拢）
   *   one-a 现状 / b 出牌键亮起等点 / c 隔一拍自动出                     只剩一张能出时（三版都另带：最后一轮自动出、点空白取消、先选好）
   *   exp-a 「不明牌」放主键上方 / b 两键等宽并排 / c 主键角上小键          明牌阶段的按钮 */
  /* 出牌键（2026-12-08 用户定乙，默认）：不轮到我时不显示（位置留着），轮到我才出来——先是红描边空心键，选好牌变实心红。
   * ?gzbtn=0 回旧版（平时灰虚线框）；?gzbtn=c 是没选上的丙（出来就实心红，没选牌点它 = 能出的牌抖一下）。明牌阶段照旧 */
  const GZBTN = new URLSearchParams(location.search).get('gzbtn') === '0' ? '' : 'b';   // 2026-12-15 落选的 c 版已删
  if (GZBTN) document.documentElement.classList.add('gzb-' + GZBTN);
  /* 领出花色的 A（2026-12-08 用户定乙，默认）：不再盖「照单全收」字，什么都不加。?gzace=1 回旧版小印；?gzace=b 是没选上的金边光圈 */
  const GZACE = new URLSearchParams(location.search).get('gzace') === '1' ? '' : '0';   // 2026-12-15 落选的 b 版（金边光圈）已删
  if (GZACE) document.documentElement.classList.add('gza-' + GZACE);
  /* 暂停页打盹猪（2026-12-11 用户说上线）：原版只换脚和尾巴（napPigB）；?gznap=0 回旧画法 */
  const GZNAP = new URLSearchParams(location.search).get('gznap') !== '0';
  /* 牌背（2026-12-11 用户挑定 o：酒红底 + 奶白框 + 奶白猪鼻，照百变小咪爪印那种，设为默认）：?gzback=a 上一版酒红金框 / b 满铺猪鼻 / c 藏蓝金，?gzback=0 回原来的纯红；样式在 gongzhu-back-pv.css */
  const GZPIG = new URLSearchParams(location.search).get('gzpig') !== '0';   // 坏猪新画法（2026-12-08），0 = 旧画法
  const GZBACK = (() => { const v = new URLSearchParams(location.search).get('gzback'); return v === '0' ? '' : v === 'a' ? 'a' : 'o'; })();   // 2026-12-15 落选的牌背（b / c、?gzbk 各轮）已删，?gzback=a 看上一版、0 纯红
  if (GZBACK) document.documentElement.classList.add('gzk-' + GZBACK);
  const GZPLAY = (() => {
    const o = { fly: '', one: '', exp: '' };
    for (const x of (new URLSearchParams(location.search).get('gzplay') || '').split(',')) {
      const m = /^(fly|one|exp)-([a-d])$/.exec(x.trim());
      if (m && (m[1] === 'fly' || m[2] !== 'd')) o[m[1]] = m[2];
    }
    return o;
  })();
  /* 出牌后手牌平滑合拢（2026-12-08 用户同意上线，默认；?gzslide=0 回瞬间跳的旧版）：打出一张后，剩下的牌从原位滑到新位置（FLIP，借用下面 ?gzplay=fly 那套手牌滑动，
   * 不带飞牌）。窗口大小 / 手牌大小变了的那次重画不滑，免得一缩放整手牌乱飘 */
  const GZSLIDE = new URLSearchParams(location.search).get('gzslide') !== '0';
  // 2026-12-12 用户说上线，已默认（?gzjump=0 回旧）：新一局开头我那排的位置不跟着上一局走。上一局我吃的红桃多、吃牌区挤到第二行（is-me-spill），
  // 新一局吃牌区清空时这个标记没摘，头像和明牌键就整排往上提一截，直到我吃进第一墩才落回去——看着每局开头忽高忽低
  const GZJUMP = new URLSearchParams(location.search).get('gzjump') !== '0';
  // 2026-12-14 用户报（默认上线，?gzov=0 回旧）：竖屏上面三家吃牌区排在同一行，对家红桃吃得多、往两边伸开时，
  // 跟在红桃后面的本局分会压到下家的变压器 / 羊上（反过来也会压上家的）。现在对家这一行先量出左右两家实际占到哪儿，
  // 整行挪进两家中间的空当；空当不够宽就把红桃叠紧一点（最少露 16%）再挪进去。见 avoidTopNeighbors
  const GZOV = new URLSearchParams(location.search).get('gzov') !== '0';
  /* 点了没反应（2026-12-25 用户报；默认开，?gztap=0 回旧）：
   *   ① 不轮到我、或这一墩还在收的时候点手牌：先抬起来（再点一下放下），轮到我时能出就留着、不能出就放下，不会替我打出去。见 preSelect
   *   ② 按下去有变化、手机漏掉的那一下补上：gongzhu-tap.js
   *   ③ 「继续对局」点下去不再卡住：见 digitsW
   *   ④ 手指一碰到手牌就抬起 / 放下，不等松手（同日用户：变灰到跳起「有一些延迟」）；打出去仍等松手。见 handDown
   *   ⑤ 同日上午用户：出牌时手牌莫名抖一下、反应钝——赢了这一墩、桌上还在收牌时点第二下，记着，一能出就打出去（原来会把牌放下）；
   *      手牌不再每走一步整排重画（renderHand 里留着原来的牌只改位置和明暗），出牌后合拢也就不会走到一半又冲一下 */
  const GZTAP = new URLSearchParams(location.search).get('gztap') !== '0';
  /* ?gzsca=b（2026-12-17 用户报，预览）：别家只吃红桃、6–9 张时（自己那一栏放不下「红桃 + 分」、但红桃一行还放得下），
   *   红桃换到第二行、本局分孤零零留在第一行，看着像写在红桃上面。改成分一律写在红桃下面（和 10 张以上时一样） */
  const GZSCA = new URLSearchParams(location.search).get('gzsca') !== '0';
  /* ?gzhold=b（2026-12-17 用户报，预览）：吃了牌，牌落进吃牌区后整排又往旁边挪一截（像「举棋不定」）。
   *   原因：牌在飞的时候本局分还是旧数字（第一次吃分时干脆是空的），落位按旧宽度排；全部落好才翻成新分，数字变宽，
   *   居中排的那几家整排往左让半个差值、我那排分往右挤——牌刚落定又挪。现在牌一起飞就按新分的宽度给分留好位置，落下去就不再动 */
  const GZHOLD = new URLSearchParams(location.search).get('gzhold') !== '0';
  /* 2026-12-22 用户报（默认上线，?gzsteady=0 回旧）：吃了牌以后吃牌区还是常常「往一边走一半又改主意」、偶尔卡在怪样子。
   * 逐帧模拟四种屏幕约 40 局，找到几处底层原因（吃牌区静止时的排法一概不动，只管过程）：
   *   ① 本局分一位位往上翻时，每个数字宽窄不一（1 窄 0 宽），分数忽宽忽窄，居中排的整排跟着左右抖（局终累计分往上数时同理）；
   *      现在翻的过程中分数宽度锁在翻完的宽度上，翻完再放开（同一个宽度，不会再动）；
   *   ② 分刚开始翻，下一墩一开头的重画就把它截断（直接跳到终值）、顺手撤掉 GZHOLD 留的位置，整排当场一跳；
   *      现在重画遇到同一个终值、正在翻的分就让它接着翻完；
   *   ③（最显眼的一处）GZHOLD 留位时，分要是正写在红桃下面，那一格撑满整行，量出来的是整行宽：新吃的猪 / 羊就落到老远的左边、
   *      跟分隔着一大截，停在怪样子，等下一墩重画才跳回来；字号变小也没算。现在量字本身的宽度、按 em 留，跟着字号走；
   *   ④ 吃牌区因为别的原因要重排（邻座吃了牌把对家挤开、变压器翻倍、下一墩开头重画）时，原来是瞬间跳过去，现在都滑过去；
   *   ⑤ 对家避让左右两家时量位置会把正在播的动画（落牌、滑开）算进去，挪的距离偶尔算错；现在量的是牌落定后的位置；
   *     各家自己排的时候也一样：正在放大着翻的分被量宽了，整排以为放不下、换一种排法，数完又换回来；
   *   ⑥ 每局结算页画自己的吃牌时会顺手把牌桌上对家那一排也重排一遍（结算页弹出那一下对家牌在底下跳）；现在只有牌桌上的座位才牵动对家；
   *   ⑦ 分从牌后面挪到红桃下面（或挪回来）时，字先往反方向蹦半行再滑回来；现在按字的位置滑；
   *   ⑧ 横屏：红桃间距是接着上一次的间距量的，同样的牌会因为之前怎么排过而排成不同样子；现在每次都从头量 */
  const GZSTEADY = new URLSearchParams(location.search).get('gzsteady') !== '0';
  /* 2026-12-25 用户报、挑定后默认上线（?gzrl=0 回旧）：对家吃了变压器 + 猪（−400）又吃到羊，分数从 −400 滚到 0 的那一秒多，
   *   数字几乎整个被右边那家的一排红桃盖住，滚完只剩一个「0」才露出来。
   *   原因：牌一起飞就按翻完的分（「0」很窄）留位置，旧的宽数字还没翻就已经伸进邻座的牌底下，滚动时又放大到 1.32 倍。
   *   用户：整排往左让会偏得不好看，牌要保持居中 → 牌照旧一步到位、一张都不多动，只让数字自己想办法（只在真的放不下时）：
   *   数字在原位滚、不放大，浮在最上层，被它压着的几张邻座红桃先淡下去，滚完再恢复。
   *   右边就是桌边、没有牌可以浮的（右家自己），让到自己的牌下面滚完再回来。差几个像素才碰到的，少放大一点就行，见 rollFit。
   *   （落选：一律让到牌下面滚；新牌盖掉旧分、新分冒出来） */
  const GZRL = new URLSearchParams(location.search).get('gzrl') !== '0';
  /* ?gzrst=b（2026-12-17 用户报，预览）：分数清零通过时，房主那边有时只弹一行文字条、没出设计好的「「分数清零」通过」弹窗。
   *   原因：另一位玩家托管 / 已离开（不用表态），或者表态太快，房主还没收到「等大家表态」那一份状态，提议就已经通过了——
   *   手上没有这次提议的底稿，就退回文字条。现在缺底稿时用结果补一份；清零通过对谁都弹这张卡，不再弹文字条 */
  const GZRST = new URLSearchParams(location.search).get('gzrst') !== '0';
  /*   同在 ?gzrst=b 下（2026-12-17 用户）：清零的几张卡发起 → 等表态 → 结果之间换内容时，弹窗高度平滑过渡、内容淡入，不再一下子跳大跳小。
   *   字仍在画下面（用户 12-17 定：所有弹窗都是老设计，字在图下面） */
  const GZTOP = false;   // ?gztop=b（字在图上面）落选、已删（2026-12-17 用户：所有弹窗字一律在图下面）；清零几处还看它，留个常量
  // 2026-12-14 用户报（预览 ?gzmid=b）：对家吃了变压器 / 猪 / 羊又吃了一长串红桃时，红桃那一行没有真正居中（给跟在后面的分让了位），
  // 分数还常常被挤到第三行、偏在一边（量宽度时分数正在往上翻，量的是旧数字，翻完变宽就掉下去了）。
  // b：对家的分写到第一行、跟在变压器 / 猪 / 羊后面（第一行一起居中），红桃那一行只放红桃、正对头像居中，最多两行
  // 12-14 用户说上线（默认，?gzmid=0 回旧）；用户又要：第一行（特殊牌 + 分）整体居中，视觉重心不往右歪
  const GZMID = new URLSearchParams(location.search).get('gzmid') !== '0';
  // 2026-12-16 用户报：对家吃了变压器 / 羊 + 一排红桃，分数有时先掉在两排牌中间，过一会儿才回到第一排右边。
  // 根因：GZMID 量分数宽度时只量旧值（dataset.v）——分牌还在飞时新分存在 dataset.next；分数一路翻过去时中间的数（−100）还可能比两头（−90 / −116）都宽；
  // 变压器落进头像时分数当场翻倍也没重排。第一行一时放不下，分就被挤成单独一行（夹在特殊牌和红桃之间），数翻到窄的才回去。
  // 现在按新旧值里最多的位数、量这么多位最宽的写法给第一行留够，翻倍后立刻重排（?gzmid2=0 回旧）
  const GZMID2 = new URLSearchParams(location.search).get('gzmid2') !== '0';
  // 2026-12-16 用户报：吃牌区空着（或吃到前分数不会变）时吃到变压器，动画放完要干等一下才收牌。
  // 根因：变压器特效固定多留 800ms「等分数翻倍滚完」，可没有分可翻时也照等。现在只在分数真的要翻时才多等（?gzdbl=0 回旧）
  const GZDBL = new URLSearchParams(location.search).get('gzdbl') !== '0';
  /* 2026-12-23 用户：变压器不管好事坏事都是上扬的「叮——叮」，分变低时听着不对。用户从两版里挑定、已默认（?gzdsnd=0 回旧）：
   * ×2 亮相那声一律中性，分数当场翻倍那声才分好坏。好坏只看吃到的人这一轮前后的本局分：高了上扬、低了下沉、没变中性
   * （光看吃之前的正负不行：同一轮的红桃、全红会让分反转） */
  const GZDSND = new URLSearchParams(location.search).get('gzdsnd') !== '0';
  // 2026-12-15 玩家反馈：牌桌上名字旁的累计分正数是灰的（只有负数上了红），看不出是正分。现在正数写绿色（默认，?gzgreen=0 回旧的灰）
  const GZGREEN = new URLSearchParams(location.search).get('gzgreen') !== '0';
  if (!GZGREEN) document.documentElement.classList.add('gz-nogreen');   // 旧版：数分时按涨跌闪色
  // 2026-12-16 用户报：名字长了（会员名字后面还多一枚小皇冠）会和自己吃的牌、「明牌 / 不明牌」键叠在一起。预览 ?gzname=b：
  // 牌桌我这一家：名字放不下先缩字（14 → 11px）再省略号，皇冠始终露全；明牌阶段两颗键往右让开名字（见 nameFit）；
  // 每局结算页：名字超长省略号、皇冠 / 猪露全，吃牌跟名字挤到一起就整排换到下一行；
  // 改名按显示宽度限长（汉字 2、字母数字 1，共 12 = 6 个汉字 / 12 个字母），打字时超了自动截掉（见 nickErr / nickLimit）
  // 12-16 用户说上线，已默认（?gzname=0 回旧）
  const GZNAME = new URLSearchParams(location.search).get('gzname') !== '0';
  if (GZNAME) document.documentElement.classList.add('gzname-b');
  /* 2026-12-23 用户：领奖台上六个字的名字 + 会员皇冠放不下，要求把所有显示名字的地方按「六个字 + 皇冠」都放得下来做（?gznm6=0 回旧）：
   * 领奖台三个台子一样宽、把整行用满，去掉「我」签（自己已有红圈）；「分数」弹窗里名字放不下就折成均匀的两行；每局明细名字不再折行；
   * 等人页的长名字收在自己那一格里（以前会把整桌顶宽，375 宽的手机误报「窗口太窄」）。
   * 第二轮（同日用户）：名字一律不出省略号——再宽也只缩字（fitNames；牌桌上我这一家见 nameFit）；大写字母比小写宽一半，起名时按一个半字母算（nickW）；
   *   以前起的超过 6 个字的老名字开页时截到 6 个字（gongzhu-acct-pv.js trimNick）；领奖台先照常放完，再把我那根柱子 / 第四名那一行慢慢染成豆沙红（dyeMine；用户嫌大红太鲜艳）；
   *   点了准备只写「已准备…」、不列名字；「分数」里点开某一局，和每局结算页同一套行（showRoundCard） */
  const GZNM6 = new URLSearchParams(location.search).get('gznm6') !== '0';
  if (GZNM6) document.documentElement.classList.add('gznm6');
  /* 2026-12-23 用户：联机房间里点规则小牌弹出来的设置卡片太丑（四格的终点塞在药丸框里，成了两头大圆角的格子表）。
   * 选项就是桌上那种规则小牌，点中的那张上色、翘起来，选什么桌上就摆什么（用户 12-23 选定上线）。
   * 等人页改规则 / 两局之间改规则 / 别人看规则 / 「房主修改了规则」四处一起换（rulePick / ruleShow / ruleDiff）。?gzrs=0 回旧 */
  const GZRS = new URLSearchParams(location.search).get('gzrs') !== '0';
  let slideW = 0, slideU = 0;
  if (AUTO) Object.assign(PACE, { aiMin: 30, trickShow: 120, fly: 200, fade: 120, roundEnd: 60 });
  const SETTLE_HOLD = AUTO ? 60 : 1700;   // 累计分在桌上数完（最长约 0.9 秒）后再停一会儿，才弹结算页
  // 教程放慢：机器人出牌、收墩都留足时间看清
  const TUT_PACE = { aiMin: 950, trickShow: 1100, fly: 520, fade: 320, roundEnd: 1000 };
  const FAST_PACE = { aiMin: 140, trickShow: 320, fly: 300, fade: 160, roundEnd: 400 };   // 进阶教程讲完后快进剩下的牌
  /* 新手教程改进预览（2026-12-09 用户提，待挑）：?gzlearn=b —— 教程里出牌、吃牌动画回到正式对局的速度（不再特意放慢）；
   * 「牌从小到大」「红桃每张扣几分」「全红」那几排牌按可用宽度尽量放大，放不下就像手牌一样叠着露出左上角。不带参数 = 现状 */
  const GZLEARN = new URLSearchParams(location.search).get('gzlearn') !== '0';   // 2026-12-09 用户同意上线；?gzlearn=0 回旧教程
  // ?gzlearn=b 的进阶教程换新剧本：四张能明的牌都在我手里（gongzhu-tutorial.js advanced2）
  /* ?gzexp=b（2026-12-16 用户，预览）：明牌改成一条能开关的规则（像「±1000 提前结束」）。
   * 新来的人学完新手教程默认不明牌；打完一局回到主页面问一次要不要试明牌，点「学习教程」进明牌教程，学完自动打开。
   * 已经玩过的老设备（存过设置 / 学过明牌教程）默认照旧开着。?gzexp=b,new 每次打开都当新人看（关掉明牌、重新问） */
  const GZEXP_Q = new URLSearchParams(location.search).get('gzexp') || '';
  const GZEXP = GZEXP_Q !== '0', GZEXP_NEW = GZEXP && /new/.test(GZEXP_Q);   // 2026-12-16 用户说上线：默认开，?gzexp=0 回旧
  const EXP_ASK_KEY = 'gz.expask.v1';   // 问过「试试明牌」了
  const TADV = () => (GZTEACH && T.advanced4) || (GZTUT_PV && T.advanced3) || (GZLEARN && T.advanced2) || T.advanced;   // ?gztut= 预览：精简版明牌教程（2026-12-10）
  // 教程示意牌放大（fitRankRows）：2026-12-09 用户看过截图同意上线，默认开；?gztutbig=0 回原来的小牌
  const TUT_BIG = new URLSearchParams(location.search).get('gztutbig') !== '0';
  const pace = () => (match && match.tutorial ? (tut && tut.fast ? FAST_PACE : GZLEARN ? PACE : TUT_PACE) : PACE);

  const $ = (id) => document.getElementById(id);
  const els = {
    app: $('gzApp'), table: $('gzTable'), center: $('gzCenter'),
    hand: $('gzHand'), play: $('gzPlayBtn'), noExpose: $('gzNoExposeBtn'),
    roundNo: $('gzRoundNo'),
    mask: $('gzDialogMask'), dialog: $('gzDialog'),
    coach: $('gzCoach'), fx: $('gzFx'),
    seats: [0, 1, 2, 3].map((s) => $('gzSeat' + s)),
    slots: [0, 1, 2, 3].map((s) => document.querySelector('.gz-slot-' + s)),
  };

  /* ?gzname=b：名字长度（见 GZNAME）。显示宽度：汉字 / 全角 / 表情算 2，字母数字算 1，最多 12；
   * 见 GZNM6：大写字母算 1.5，M、W 和一个汉字一样宽、算 2 */
  const NICK_W = 12;
  // 看不见的字（韩文填充符、盲文空白、软连字符……）：整个名字会像没写，和服务器 validateNick 一份（2026-12-26 刁钻测试）
  const NICK_BLANK = /[\u00AD\u034F\u115F\u1160\u17B4\u17B5\u180E\u2060-\u206F\u2800\u3164\uFFA0]/;
  // 复制名字时带来的零宽字、方向控制符：看不见，留着没有用处，打进来就去掉（服务器也去）。「🙋‍♀️」里的胶水（\u200D）、表情样式符、肤色不去，也不占宽度（2026-12-26 刁钻测试）
  const NICK_ZERO = /[\u200B\u200C\u200E\u200F\u202A-\u202E\uFEFF]/g;
  const NICK_GLUE = /[\u200D\uFE0F\u{1F3FB}-\u{1F3FF}]/gu;
  // 一个字头上叠三个以上的声调、符号（「ก็็็็็็」）：不占宽度、一路往上长，会伸到别的字上面（2026-12-26 刁钻测试第十一轮）
  const NICK_PILE = /[\u0300-\u036F\u0483-\u0489\u0591-\u05BD\u0610-\u061A\u064B-\u065F\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0EB1-\u0EBC\u0EC8-\u0ECD\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]{3}/;
  const nickW = (v) => [...v.replace(NICK_GLUE, '')].reduce((n, ch) => n + (ch.codePointAt(0) > 0x2e7f || (GZNM6 && /[MW]/.test(ch)) ? 2 : GZNM6 && /[A-Z]/.test(ch) ? 1.5 : 1), 0);
  // 不合格回要显示的那句话，合格回 ''；orig = 原来的名字（老名字超了也照样能存，只是改头像时别卡住）
  function nickErr(v, label, orig) {
    label = label || '名字';
    if (!v) return '';
    if (NICK_BLANK.test(v) || !v.replace(NICK_ZERO, '').replace(NICK_GLUE, '')) return label + '不能有特殊符号';
    if (v !== orig && NICK_PILE.test(v)) return label + '不能有特殊符号';
    if (!GZNAME) return [...v].length > 12 || /[<>&"'/\\]/.test(v) ? label + '最多 12 个字，不能有特殊符号' : '';
    if (/[<>&"'/\\]/.test(v)) return label + '不能有特殊符号';
    return v !== orig && nickW(v) > NICK_W ? label + '最多 6 个字' : '';
  }
  // 输入框：超了就把尾巴截掉（拼音输入法还在选字时不截）
  function nickLimit(inp) {
    if (!GZNAME || !inp) return;
    const orig = inp.value;
    const cut = () => {
      if (inp.value === orig) return;
      const raw = inp.value.replace(NICK_ZERO, '');
      let v = '';
      for (const ch of raw) { if (nickW(v + ch) > NICK_W) break; v += ch; }
      if (v !== raw) v = v.replace(/\u200D+$/, '');   // 截在组合表情中间：别留半截胶水
      if (v !== inp.value) { inp.value = v; if (v !== raw) over(); }
    };
    // 打满了还往里打：输入框描红、抖一下，下面露一行「最多 6 个字」，1.6 秒后收起（2026-12-16 用户：要有反馈、说明别写多）
    let tip = null, tm = 0;
    const over = () => {
      if (!tip) { tip = document.createElement('p'); tip.className = 'gz-nick-tip'; tip.textContent = '最多 6 个字'; inp.after(tip); }
      inp.classList.remove('is-over'); void inp.offsetWidth; inp.classList.add('is-over'); tip.hidden = false;
      clearTimeout(tm); tm = setTimeout(() => { inp.classList.remove('is-over'); tip.hidden = true; }, 1600);
    };
    inp.addEventListener('input', (e) => { if (!e.isComposing) cut(); });
    inp.addEventListener('compositionend', cut);
  }

  /* ?gzname=b：牌桌上我这一家的名字别伸进出牌键；明牌阶段「不明牌 / 明牌」两颗键比出牌键宽，往右让开名字 */
  const BAND_R = 56;   // 竖屏我吃的牌从正中往右 62px 开始排：键的右边缘最多到 56，中间留 6px
  let nameFitQ = 0;
  function nameFitSoon() { if (!GZNAME || nameFitQ) return; nameFitQ = requestAnimationFrame(() => { nameFitQ = 0; nameFit(); }); }
  function nameFit() {
    const seat = els.seats[0], band = els.play.parentElement, nm = seat && seat.querySelector('.gz-name');
    // 两颗键点完正在淡出：让开的位置先别收，不然字还没淡就先跳回正中、看着闪一下（2026-12-22 用户）。淡完「不明牌」藏起来时会再量一次
    if (!els.noExpose.hidden && els.noExpose.classList.contains('is-away')) return;
    if (band.style.translate) band.style.translate = '';
    if (!nm || !nm.offsetParent) return;
    nm.style.fontSize = ''; nm.style.maxWidth = '';
    if (nm.dataset.l2) { delete nm.dataset.l2; nm.style.width = ''; }
    delete els.table.dataset.nt;
    const sr = seat.getBoundingClientRect(), left = nm.getBoundingClientRect().left;
    // 出牌键（半宽 half）在这一排正中、再往右让 dx：名字最多写到它左边 8px
    const room = (half, dx) => { const w = Math.max(40, Math.floor(sr.left + sr.width / 2 + dx - half - 8 - left)); nm.style.maxWidth = w + 'px'; return w; };
    let slide = 0;
    const w0 = room(44, 0);
    if (GZNM6) {
      /* 名字尽量一行写完（2026-12-23 用户：一行最好看，键可以往右让一点）。放不下就：
       * ① 出牌键往右让，差多少让多少，右边缘最多到正中往右 BAND_R；名字随后最多缩到 12px；
       * ② 还不够（长英文名）：键再收窄到 76（data-nt），右边缘不动、左边再让出 12；③ 名字接着缩，连 8px 都放不下才折两行。
       * 让多少只看名字和屏幕宽，跟轮到谁、吃了什么牌都无关——键淡出、再出现都在同一个地方，不会闪回正中。横屏键左边很空，不用让 */
      if (nameOver(nm) && getComputedStyle(seat).display === 'grid') {
        const need = nameW(nm);
        slide = Math.min(BAND_R - 44, Math.ceil(need - w0)); room(44, slide);
        shrinkName(nm, 12, nm);
        if (nameOver(nm)) { els.table.dataset.nt = '1'; nm.style.fontSize = ''; slide = Math.min(BAND_R - 38, Math.ceil(need - w0 - 6)); room(38, slide); }
      }
      shrinkName(nm, 8, nm);
      if (nameOver(nm)) foldMine(nm);
    } else for (let f = 13; f >= 11 && nm.scrollWidth > nm.clientWidth + 0.5; f--) nm.style.fontSize = fontPx(f);
    if (!els.noExpose.hidden && !els.noExpose.classList.contains('is-away')) {
      const br = band.getBoundingClientRect(), need = nm.getBoundingClientRect().right + 10 - br.left;
      const dx = Math.min(need, sr.right - 8 - br.right);   // 开打前没人吃牌，右边空着
      if (dx > 0.5) band.style.translate = dx.toFixed(1) + 'px 0';
    } else if (slide > 0) band.style.translate = slide + 'px 0';
  }
  if (GZNAME) {
    const mo = new MutationObserver(nameFitSoon);
    const opt = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] };
    mo.observe(els.seats[0], opt);
    mo.observe(els.play.parentElement, opt);
    addEventListener('resize', nameFitSoon);
  }

  /* 见 GZNM6：弹窗 / 上面三家 / 等人页里的名字，放不下就半像素半像素地缩小，直到放得下（到 7px 为止，正常起得出来的名字用不到这么小）。
   * 弹窗和座位的内容会反复重建、会员皇冠又是随后补上的，所以盯着结构变化，在画到屏幕之前量好；同一个名字、同样宽的格子不重复量 */
  const NAME_FIT = '.gz-fin-nm, .gzb-nm, .gzv-nm, .gz-res-name, .gz-seat:not(.gz-seat-me) .gz-name, .gz-lobby-name';
  // 名字对半折：按显示宽度在正中间断开，左右一样长（不靠浏览器的 text-wrap: balance，老 iPhone 没有）
  function halfName(v) {
    const ch = [...v], all = nickW(v);
    let i = 0, w = 0;
    while (i < ch.length - 1 && w + nickW(ch[i]) / 2 < all / 2) { w += nickW(ch[i]); i++; }
    return [ch.slice(0, i).join(''), ch.slice(i).join('')];
  }
  /* 名字放不放得下：只差零点几像素浏览器也会出省略号，scrollWidth 取了整看不出来 → 拿文字的真实宽度跟格子的真实宽度比
   * （格子正放着缩放动画时两边一起缩，除回去；皇冠是绝对定位 / 单独一格，只量文字那一段） */
  function nameOver(t) {
    const tx = [...t.childNodes].find((x) => x.nodeType === 3), st = getComputedStyle(t), w = parseFloat(st.width);
    if (!tx || !w) return t.scrollWidth > t.clientWidth;
    const pad = parseFloat(st.paddingLeft) + parseFloat(st.paddingRight), bb = st.boxSizing === 'border-box' ? w : w + pad;
    const r = document.createRange();
    r.selectNodeContents(tx);
    return r.getBoundingClientRect().width / (t.getBoundingClientRect().width / bb || 1) > bb - pad + 0.02;
  }
  // 名字一行写完（含右边给皇冠留的空）要多宽
  function nameW(t) {
    const tx = [...t.childNodes].find((x) => x.nodeType === 3), st = getComputedStyle(t), r = document.createRange();
    if (!tx) return t.scrollWidth;
    r.selectNodeContents(tx);
    return r.getBoundingClientRect().width + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight);
  }
  // 直接写字号都走这里：手机系统把字放大时要除回去（gongzhu-bigtext.js；平时 --gz-tz 没有，就是 n px）
  const fontPx = (n) => 'calc(' + n + 'px / var(--gz-tz, 1))';
  // n 的字号往下缩（不小于 min），直到 list 里每一段字都放得下
  function shrinkName(n, min, ...list) {
    for (let f = Math.ceil(parseFloat(getComputedStyle(n).fontSize)) - 0.5; f >= min && list.some(nameOver); f -= 0.5) n.style.fontSize = fontPx(f);
  }
  /* 牌桌上我这一家，最窄的手机配最宽的英文名，一行缩到 8px 还放不下（见 nameFit）：折成两行（样式不占额外高度，手牌和分数不动）。
   * 只改宽度让它自己折，不动里面的字和皇冠；用 data-l2 不用 class——nameFit 就挂在 class 的变化上，改 class 会没完没了地重量 */
  function foldMine(nm) {
    const tx = [...nm.childNodes].find((x) => x.nodeType === 3);
    if (!tx) return;
    const cut = halfName(tx.data)[0].length, max = parseFloat(nm.style.maxWidth), r = document.createRange();
    const w = (a, b) => { r.setStart(tx, a); r.setEnd(tx, b); return r.getBoundingClientRect().width; };
    const st = getComputedStyle(nm), pad = parseFloat(st.paddingLeft) + parseFloat(st.paddingRight);
    for (let f = 12; f >= 7; f -= 0.5) {
      nm.style.fontSize = fontPx(f);
      const need = Math.ceil(Math.max(w(0, cut), w(cut, tx.data.length)) + 0.5);
      if (need + pad > max && f > 7) continue;
      nm.style.width = need + 'px';
      nm.dataset.l2 = '1';
      return;
    }
  }
  function fitNames(root) {
    root.querySelectorAll('.gzsc-nm:not(.is-2)').forEach((n) => {
      if (!n.clientWidth || !nameOver(n)) return;
      const [a, b] = halfName(n.textContent);
      n.innerHTML = '<span>' + esc(a) + '</span><span>' + esc(b) + '</span>';
      n.classList.add('is-2');
      shrinkName(n, 7, ...n.children);
    });
    root.querySelectorAll(NAME_FIT).forEach((n) => {
      const box = n.parentElement.clientWidth;
      const key = [n.textContent, n.childElementCount, box, innerWidth, document.fonts ? document.fonts.size : 0].join('|');   // 字体数：完整字体后台下好换上后字宽会变，要重量
      if (!box || n.dataset.fit === key) return;
      n.style.fontSize = '';
      const t = n.querySelector(':scope > .gz-fin-nt, :scope > .gzb-nt') || n;
      shrinkName(n, 7, t);
      n.dataset.fit = key;
    });
  }
  if (GZNM6) {
    const roots = [els.dialog, ...els.seats].filter(Boolean);
    const mo = new MutationObserver(() => roots.forEach(fitNames));
    roots.forEach((r) => mo.observe(r, { childList: true, subtree: true, characterData: true }));
    addEventListener('resize', () => roots.forEach(fitNames));
  }

  /* ───── 声音（见 gongzhu-audio.js）：没加载上就静悄悄地打 ───── */
  let showing = null;   // 桌布全屏预览正开着（见 showTable）：原来那一盘先收在这里
  const snd = (name, delay, arg) => { if (window.GongzhuAudio && !showing) window.GongzhuAudio.sfx(name, delay, arg); };
  let social = null;   // 牌桌互动（扔道具 / 说一句，见 gongzhu-social.js 和下面「牌桌互动」）
  // 轮到我：同一手只响一次（联机里一份快照会反复触发 onlineIdle）
  let turnDing = '';
  function dingMyTurn() {
    const r = match.round;
    const key = match.roundNo + ':' + (r ? r.trickNo * 4 + r.trick.length : -1) + ':' + (match.exposing.length ? 'x' : 'p');
    if (key === turnDing) return;
    turnDing = key;
    snd('turn');
    if (window.innerHeight < 620) fitSoon(true);   // 半屏高的小窗：打到后面吃的牌占了两行，会把手牌往下挤
  }

  // ?gzpop=b：面板已经摆在按钮下面了，量出尾巴该在哪（--tx = 离面板左边多远，对准按钮中间）
  function popTail(panel, btn) {
    if (!POP_B) return;
    // 面板刚显示、弹出动画正缩放着，量 getBoundingClientRect 会偏：用不受动画影响的 offsetLeft
    const a = btn.getBoundingClientRect();
    if (window.GongzhuSocial && GongzhuSocial.popTail) GongzhuSocial.popTail(panel, a.left + a.width / 2 - panel.offsetLeft);
  }
  const SOUND_TRACKS = [['sfx', '音效'], ['music', '背景音乐']];   // 开关在「设置」里（记在本机）；顶栏的声音键 2026-12-25 拿掉了

  function faceHtml(v) {
    const s = String(v || '');
    return s.startsWith('svg:') && window.GongzhuAvatars ? GongzhuAvatars.svg(s.slice(4)) : esc(s);
  }

  /* ───── 存档 ───── */

  function readJSON(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; } }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (_) { return false; /* 无痕模式等：不存也能玩 */ } }

  // ?gztut= 预览（2026-12-10）：第一次来的设备默认入门场（数据：新人直接进普通场交门票，没打完第一局就走）
  // 2026-12-24 跟「新手五天乐」一起上线：那以后才有的新号，没自己改过档位的一律默认入门（以前只有从教程进来的才是入门，直接点「我会玩」的默认普通，一上来就老输）
  const NEWBORN = !!(window.GongzhuStats && GongzhuStats.newborn && GongzhuStats.newborn());
  const settings = Object.assign({ tier: NEWBORN || (GZTUT_PV && !readJSON(SETTINGS_KEY)) ? 'easy' : 'normal', turnSec: 20 }, readJSON(SETTINGS_KEY) || {});
  if (!TIER_ORDER.includes(settings.tier)) { settings.tier = 'normal'; delete settings.botTiers; }   // 存坏了、或别的版本留下的不认识的场次：以前照样开局，流水里写成「undefined场」、门票和输赢乱算（2026-12-26 刁钻测试第十七轮）
  // 玩法变体不开放（2026-12-07 用户定，只打基础玩法）：以前存过的变体一律作废，只留「终点」——单机开局、开联机房间都按基础玩法
  settings.rules = R.normalizeRules(HOME_B ? { end: (settings.rules || {}).end } : settings.rules);
  if (GZEXP && (GZEXP_NEW || typeof settings.expose !== 'boolean')) settings.expose = !GZEXP_NEW && !!(readJSON(ADV_KEY) || readJSON(SETTINGS_KEY));
  /* 红桃怎么算（2026-12-29 用户：小红书读者提的通行算法做成选项，默认和教程仍按点数扣）：单机开局单、联机房间规则都能选。
   * 另存一项 settings.hearts，不用 settings.rules.hearts：那里可能还留着 12-07 以前「玩法变体」里选过的，不能让老玩家不知不觉换了规则 */
  if (settings.hearts !== 'classic') settings.hearts = 'face';
  if (GZEXP_NEW) { try { localStorage.removeItem(EXP_ASK_KEY); } catch (_) { /* 无所谓 */ } }
  delete settings.artFaces;   // 猪羊 ×2 的卡通牌面是游戏特色，不再给切换（老设置里存的「普通牌面」作废）
  /* 同一个浏览器开着两个窗口，各改各的设置：原来整份写回去，那边刚调的手牌大小、难度就没了（2026-12-26 刁钻测试第十四轮）。
   * 只写这个窗口改过的那几样，别的照本机现在存着的。难度和三家各自的档位、局数和提前结束是一起选的，一起写 */
  const setCopy = (x) => JSON.parse(JSON.stringify(x || {})), setTwin = { tier: 'botTiers', botTiers: 'tier', econN: 'econEarly', econEarly: 'econN' };
  let setMine = setCopy(settings), setDisk = setCopy(readJSON(SETTINGS_KEY));
  function saveSettings() {
    const now = readJSON(SETTINGS_KEY) || {}, out = Object.assign({}, now), diff = (k) => !!k && JSON.stringify(settings[k]) !== JSON.stringify(setMine[k]);
    new Set([...Object.keys(settings), ...Object.keys(setMine)]).forEach((k) => {
      if (!diff(k) && !diff(setTwin[k]) && (k in now || k in setDisk)) return;
      if (settings[k] === undefined) delete out[k]; else out[k] = settings[k];
    });
    setMine = setCopy(settings); setDisk = setCopy(out);
    return writeJSON(SETTINGS_KEY, out);
  }

  let match = null;     // { rules, totals, roundNo, pigTaker, seed, round, exposing, last, over }
  let selected = -1;
  let exposePick = [];  // 明牌环节里我点选要明的牌
  /* 显示层：规则引擎（match.round）一步到位，画面跟着动画一步步追上来——动画还没播到的那部分记在这里，画面一律照它画，
   * 动画播到哪就放掉哪一项。（原来是 flying / dealing / exposeHeld 三个散落的临时标记）
   *   deal   发牌中：{ have: 每家已经到手几张, mine: 我已经到手的牌, skip }
   *   trick  一轮刚打满、还在桌上放特效 / 收牌：{ match, done, talk, hold: 还没放进吃牌区的分牌, onTable: 四张牌还摆在桌上,
   *          taken: 已经开始收了（三叶草按收完的分变色，见 takeDbl）, lead: 桌心还亮着领出花色, fxing: 特效正放着（桌上的牌调暗）, replay: 暂停打断了，继续时从头重放 }
   *   held   我已经点了「明牌」、还在等别家决定（或等服务器）的那几张：这期间照样按明牌的样子画 */
  const ov = { deal: null, trick: null, held: [] };
  const landing = new Set();   // 出牌预览（?gzplay=fly-*）：正飞向出牌位的牌，桌上那张先占位不显示（见 flyIn）
  const one = { key: '', noSel: '' };   // 出牌预览（?gzplay=one-*）：已排了自动出牌的那一手 / 我点空白放下了的那一手（见 oneHook）
  // 这一轮还没收完的那份显示（只认当前这一盘的；换了一盘就当没有）
  const liveTrick = () => (ov.trick && ov.trick.match === match ? ov.trick : null);
  const heldCap = (c) => { const t = liveTrick(); return !!(t && t.hold.has(c)); };
  let busy = false;     // 动画 / AI 思考中，屏蔽我的操作
  let token = 0;        // 重开时作废旧的定时回调
  let autopilot = false;  // 托管：连续两次超时自动打开，点手牌 / 头像取消
  let timeouts = 0;       // 连续超时次数，我自己出一张就清零

  function newMatch() {
    try { settleOwed(); settleStale(); } catch (_) { /* 补不上不影响开局 */ }   // 对账还没回来就开新盘：先补，别被新盘盖掉
    // 规则在开盘时定下，中途改设置从下一盘起生效
    // ?gzhome=b：玩法变体拿掉了——只认终点和红桃怎么算，其余一律标准（以前改过的变体不再带进来）
    match = { rules: R.normalizeRules(HOME_B ? { end: settings.rules.end, hearts: settings.hearts } : settings.rules), totals: [0, 0, 0, 0], roundNo: 0, pigTaker: -1, seed: (Math.random() * 2 ** 31) | 0, round: null, exposing: [], last: null, over: false, bots: drawBots() };
    // ?gzecon=b 积分场：这一盘记下场次；余额不够这一场的门槛 → 换到够得着的最高一场（再来一盘时可能发生）
    const tm = teamOn(), ec = (!tm || TM.paid) && mePv && mePv.econ;
    if (ec) {
      if (ec.locked(settings.tier)) {
        const ok = TIER_ORDER.slice().reverse().find((k) => !ec.locked(k)) || TIER_ORDER[0];
        settings.tier = ok; delete settings.botTiers; saveSettings();
        match.bots = drawBots();
        if (!coverOn) after(() => toast('猪币不够，换到' + ec.ROOM_NAME[ok] + '场'), 400);
      }
      // 局数 1/3/6/9（默认 6）；「有人到 ±1000 提前结束」可选——终点按这个走，不看规则里的 end（结算条照它画 ±1000 线）
      const n = ec.ROUND_OPTS.includes(settings.econN) ? settings.econN : 6, early = !tm && !GZEXP && !!settings.econEarly;   // ?gzexp：单机不再有「±1000 提前结束」
      match.rules = R.normalizeRules(Object.assign({}, match.rules, { end: early ? 'pm1000' : 'none' }));
      match.econ = { tier: settings.tier, n, early, pays: [] };
      // 开盘交入场：每 3 局一份（1 局也收一份）。真发第一局牌时才扣（startRound）——
      // 2026-12-10 用户：打完一盘点「回到主页面」也会走 newMatch 先摆一盘空的，以前这时就扣了门票，主页余额比领奖台上少一张门票
      const f = ec.fee(settings.tier, n);
      if (f) { match.econ.fee = f; match.econ.feeDue = true; }
      if (!tm) trk('g0', { t: settings.tier, n, f: f || 0 });
    }
    // 组队：打满局数比两队总分（场次、门票和经典同一套，见上面；算法不同，见 roundCoins / bookEnd）
    if (tm) {
      match.team = { n: [1, 3, 6, 9].includes(settings.econN) ? settings.econN : 6, tier: settings.tier };
      match.rules = R.normalizeRules(Object.assign({}, match.rules, { end: 'none', expose: !!settings.expose }));
      trk('g0', { m: 'team', t: match.team.tier, n: match.team.n, f: (match.econ && match.econ.fee) || 0 });
      applySoloIdentity();
      return;
    }
    if (GZEXP) match.rules = R.normalizeRules(Object.assign({}, match.rules, { expose: !!settings.expose }));   // ?gzexp=b：明牌按开局单上的开关
    applySoloIdentity();
  }

  /* 单机的三家机器人：每一盘开局按当前 AI 水平抽签起名字、分头像（同百变小咪：高手北斗星名 + 深色金眼、普通希腊字母、
   * 入门零一…零九 + 马卡龙大眼睛，看名字和头像就知道是哪一档），记进存档，下次进来还是这三位（老存档里抽好的名字不动）。
   * 名字下面一枚小签写方位（下家 / 对家 / 上家），免得分不清谁坐哪。教程里仍叫「上家 / 对家 / 下家」——讲解词里就是这么称呼的 */
  const SOLO_DIRS = ['', '下家', '对家', '上家'];
  function tierPool(tier) {
    const A = window.GongzhuAvatars;
    const BT = A.BOT_TIERS && (A.BOT_TIERS[tier] || A.BOT_TIERS.normal);
    return BT ? { nicks: BT.nicks, faces: BT.faces.map((x) => x.id) } : { nicks: A.BOT_NICKS, faces: A.ROBOT.map((x) => x.id) };
  }
  function drawBots(tier) {
    const A = window.GongzhuAvatars;
    if (!A) return null;
    const P = tierPool(tier || settings.tier), me = soloMe().nick.trim(), names = P.nicks.filter((n) => n !== me), faces = P.faces.slice();   // 我也叫「贝塔」：不再来一个同名的（联机早就这样，2026-12-26 刁钻测试第十五轮）
    const take = (arr) => arr.splice((Math.random() * arr.length) | 0, 1)[0];
    return [1, 2, 3].map(() => ({ nick: take(names), avatar: take(faces) }));
  }
  function soloBots() { return match && !match.online && !match.tutorial && !match.demo && match.bots ? match.bots : null; }
  function applySoloIdentity() {
    const b = soloBots();
    const me = soloMe();
    NAMES = b ? [me.nick].concat(b.map((x) => x.nick)) : SOLO_NAMES.slice();
    AVATARS = b ? [me.face].concat(b.map((x) => 'svg:' + x.avatar)) : SOLO_AVATARS.slice();
    $('gzPauseBtn').hidden = !b;   // 暂停键只给单机：联机要照顾别人，教程不计时
    syncBarPv();
    buildSeats();
  }
  // 组队和各打各的各存各的一份，互不影响；开局单上选着哪种，「继续对局」就是哪种的那一盘
  const teamOn = () => !!(TM && settings.team);
  const keyOf = (team) => (team ? TM.KEY : STORE_KEY);
  function save() {
    if (match.tutorial || match.online || match.demo || match === soloDropped) return;   // 左滑清掉的那盘不再存回去（2026-12-22 边界排查：进一次联机它又回来了）
    if (soloStale(match)) { catchUp(match); return; }
    if (writeJSON(keyOf(match.team), { v: VERSION, match })) keptSeeds.add(match.seed);
    else tellFull();
  }
  let saveTold = false;   // 一次打开只说一遍：整盘存不进、猪币记不上（payOr）常常一起来，别连弹两个
  function tellFull() { if (saveTold) return; saveTold = true; notice({ kind: 'say', title: '未能保存', note: '手机空间不足' }); }
  /* 同一盘开在两个标签页（2026-12-22 边界排查）：另一页可能已经打到更后面、打完、或换了新的一盘，这一页手里的就旧了——以存档为准，
   * 旧的既不接着打、也不盖回去。只在这一页确实存成过 / 读出过这一盘时才拿存档来比（存不进本机时存档是老的，不能信） */
  const keptSeeds = new Set();
  const soloAt = (m) => (m.over ? 1e6 : 0) + (m.roundNo | 0) * 100 + (m.round ? m.round.trickNo * 4 + m.round.trick.length : m.last ? 99 : 0);
  function soloStale(m) {
    if (!keptSeeds.has(m.seed)) return false;
    const s = readJSON(keyOf(m.team)), x = s && s.v === VERSION ? s.match : null;
    return !!x && (x.seed !== m.seed || soloAt(x) > soloAt(m));
  }
  /* 电脑上并排开着两个窗口、另一个已经打到前面去了：这一个接过去，不能照着旧的再打一遍（看过各家的牌再打一次，2026-12-26 刁钻测试）。
   * 等这一张牌的事都办完再换，玩家没在牌桌上（主页面、暂停着）就不动，回来时 playSolo 自己会接 */
  function catchUp(m) {
    setTimeout(() => {
      if (match !== m || coverOn || document.hidden || !els.mask.hidden || !soloStale(m)) return;
      clearScene(); closeMenu();
      playSolo(m);
    });
  }
  const soloNow = (m) => (soloStale(m) ? loadSaved(!!m.team) : m);   // 存档里的已经打完 = null
  /* 单机身份（预览 ?gzmenu=me-a|me-b）：单机也用联机那套名字和矢量头像，名字和联机共用 GamesShell.Identity，头像记在本机；
   * 没设过就随机起一个（同百变小咪）。不带预览参数时仍是一个「我」字 */
  const PROFILE_KEY = 'gz.profile.v1';
  function soloProfile() {
    const A = window.GongzhuAvatars, ident = window.GamesShell && GamesShell.Identity;
    const p = readJSON(PROFILE_KEY) || {};
    const shared = ident && ident.getNick ? ident.getNick() : null;
    const nick = shared || p.nick || (A ? A.randomNick() : '我');
    const avatar = p.avatar && A && A.byId[p.avatar] ? p.avatar : A ? A.randomHuman() : null;
    if (nick !== p.nick || avatar !== p.avatar) writeJSON(PROFILE_KEY, { nick, avatar });
    return { nick, avatar };
  }
  // 记住我挑的头像（联机里改的也记：下次进房间、单机、「我的」都是它）
  function keepAvatar(id) { writeJSON(PROFILE_KEY, Object.assign(soloProfile(), { avatar: id })); if (mePv) mePv.refresh(); }
  function soloMe() {
    if (!(MENU_PV.me || GZCOVER) || !window.GongzhuAvatars) return { nick: '我', face: '我' };
    const p = soloProfile();
    return { nick: p.nick, face: p.avatar ? 'svg:' + p.avatar : '我' };
  }
  // 改完名字 / 头像：就地换掉我这一座的名字和头像（不重建座位）
  function refreshSoloMe() {
    if (!soloBots()) return;
    const me = soloMe(), el = els.seats[0];
    NAMES[0] = me.nick; AVATARS[0] = me.face;
    const n = el.querySelector('.gz-name'), f = el.querySelector('.gz-av-face');
    if (n) n.textContent = me.nick;
    if (f) { f.dataset.v = me.face; f.innerHTML = faceHtml(me.face); }
    el.setAttribute('aria-label', me.nick);
  }
  /* 改名字 / 改头像弹窗新样式（2026-12-17 用户从 ?gzname2=a|b|c 里挑了 a「聚光」、去掉头像后面的光芒，已默认；?gzname2=0 回旧）。
   * 单机「我的」、登录后引导、联机都走这里。规矩：图在上、字在下；不写说明；大小不跳（报错 / 超长提示占固定一行）；骰子 = 随机起个名字。
   * 大头像（金细圈）换头像时弹一下；名字大字居中；下面一盘小头像 */
  const GZNAME2 = !/[?&]gzname2=0/.test(location.search);
  const NM2_DICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="8.6" cy="8.6" r="1.5"/><circle cx="15.4" cy="15.4" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="15.4" cy="8.6" r="1.5"/><circle cx="8.6" cy="15.4" r="1.5"/></svg>';
  // o = { nick, avatar, save(v, pick) }：save 回 true（或 Promise→true）就关窗；回一句话 = 没改成，写在名字底下
  let nameDraft = null;   // 打到一半被别的弹窗顶掉（开局、表态、结算页）：两分钟内再点开，刚才打的字、挑的头像还在；自己点取消 / 保存才忘掉（2026-12-26 刁钻测试）
  function nameDlg2(o) {
    const A = window.GongzhuAvatars;
    const was = nameDraft && nameDraft.was === o.nick && Date.now() - nameDraft.at < 120000 ? nameDraft : null;
    nameDraft = null;
    let pick = was ? was.pick : o.avatar;
    const svgOf = (id) => (A.byId[id] || A.HUMAN[0]).svg;
    const picks = A.HUMAN.map((a) => '<button type="button" class="nm2-pick" data-av="' + a.id + '" aria-label="' + esc(a.name) + '" aria-pressed="' + (a.id === pick) + '">' + a.svg + '</button>').join('');
    openDialog('<div class="nm2-stage"><div class="nm2-big" data-pv>' + svgOf(pick) + '</div></div>' +
      '<div class="nm2-name"><input class="gz-input nm2-in" data-nick maxlength="12" autocomplete="nickname" aria-label="名字" value="' + esc(was ? was.nick : o.nick) + '">' +
      '<button type="button" class="nm2-dice" data-dice aria-label="随机">' + NM2_DICE + '</button><p class="nm2-err" data-err></p></div>' +
      '<div class="nm2-grid" role="group">' + picks + '</div>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="save">保存</button></div>',
      (d) => {
        d.classList.add('is-nm2');
        const err = d.querySelector('[data-err]'), nickIn = d.querySelector('[data-nick]'), pv = d.querySelector('[data-pv]');
        nickLimit(nickIn);
        const clr = () => { err.textContent = ''; keep(); };
        const keep = () => { nameDraft = { was: o.nick, nick: nickIn.value, pick, at: Date.now() }; };
        nickIn.addEventListener('input', clr);
        nickIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); d.querySelector('[data-act="save"]').click(); } });   // 打完名字按回车 / 手机键盘的「完成」就是保存（百变小咪一直是这样）
        d.querySelector('[data-dice]').addEventListener('click', (e) => {
          let n = A.randomNick(); for (let i = 0; i < 6 && n === nickIn.value.trim(); i++) n = A.randomNick();
          nickIn.value = n; clr();
          const b = e.currentTarget; b.classList.remove('is-roll'); void b.offsetWidth; b.classList.add('is-roll');
        });
        d.querySelectorAll('[data-av]').forEach((b) => b.addEventListener('click', () => {
          if (b.dataset.av === pick) return;
          pick = b.dataset.av;
          d.querySelectorAll('[data-av]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          pv.innerHTML = svgOf(pick); pv.classList.remove('is-pop'); void pv.offsetWidth; pv.classList.add('is-pop');
          keep();
        }));
        d.querySelector('[data-close]').addEventListener('click', () => { nameDraft = null; closeDialog(); });
        d.querySelector('[data-act="save"]').addEventListener('click', async (e) => {
          const v = nickIn.value.trim();
          const bad = nickErr(v, '名字', o.nick);
          if (bad) { err.textContent = bad; nickIn.focus(); return; }
          const b = e.currentTarget;
          const r = await POP.wait(b, () => o.save(v, pick));
          if (!b.isConnected) return;
          if (r === true) { nameDraft = null; closeDialog(); } else if (r) { err.textContent = r; nickIn.focus(); }
        });
      });
  }
  function showSoloProfile() {
    const A = window.GongzhuAvatars;
    if (!A) return;
    const prof = soloProfile();
    if (GZNAME2) {
      nameDlg2({ nick: prof.nick, avatar: prof.avatar, save: (v, pick) => {
        const ident = window.GamesShell && GamesShell.Identity;
        const n = v || A.randomNick();
        if (ident && ident.setNick) ident.setNick(n, true);   // 删空 = 随机起一个，也算我的新名字：以前只把记着的擦掉，账号那份（gz.nick.v1）还是旧的，刷新又叫回去（2026-12-27 刁钻测试第三十八轮）
        writeJSON(PROFILE_KEY, { nick: n, avatar: pick });
        setTimeout(() => { refreshSoloMe(); if (mePv) mePv.refresh(); });
        return true;
      } });
      return;
    }
    let pick = prof.avatar;
    openDialog('<h2>名字和头像</h2><div class="gz-field-label">名字（删空 = 随机起一个）</div>' +
      '<input class="gz-input" data-nick maxlength="12" autocomplete="nickname" value="' + esc(prof.nick) + '">' +
      '<div class="gz-field-label">头像</div><div class="gz-av-grid" role="group">' +
      A.HUMAN.map((a) => '<button type="button" class="gz-av-pick" data-av="' + a.id + '" aria-label="' + esc(a.name) + '" aria-pressed="' + (a.id === pick) + '">' + a.svg + '</button>').join('') +
      '</div><p class="gz-note gz-err" data-err hidden></p>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="save" data-autofocus>保存</button></div>',
      (d) => {
        const err = d.querySelector('[data-err]'), nickIn = d.querySelector('[data-nick]');
        nickLimit(nickIn);
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        d.querySelectorAll('[data-av]').forEach((b) => b.addEventListener('click', () => {
          pick = b.dataset.av;
          d.querySelectorAll('[data-av]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        }));
        d.querySelector('[data-act="save"]').addEventListener('click', () => {
          const v = nickIn.value.trim();
          const bad = nickErr(v, '名字', prof.nick);
          if (bad) { err.textContent = bad; err.hidden = false; nickIn.focus(); return; }
          const ident = window.GamesShell && GamesShell.Identity;
          if (v) { if (ident && ident.setNick) ident.setNick(v, true); } else if (ident && ident.clearNick) ident.clearNick();
          writeJSON(PROFILE_KEY, { nick: v || A.randomNick(), avatar: pick });
          closeDialog();
          refreshSoloMe();
          if (mePv) mePv.refresh();
        });
      });
  }
  /* 顶栏只有 暂停（单机）· 说一句 · 菜单：声音在「设置」里、规则在菜单里（2026-12-25 用户定）。?gzmenu=bar-a|bar-b 预览：单机的「说一句」也收进菜单 */
  const chatInMenu = () => !!MENU_PV.bar && !(match && match.online);
  function syncBarPv() {
    if (MENU_PV.me) els.app.classList.add('gzm-' + MENU_PV.me);
    if (!MENU_PV.bar) return;
    els.app.classList.add('gzm-' + MENU_PV.bar);
  }
  syncBarPv();   // 一进页面就定下顶栏（直接进联机房间时不经过单机那条路）


  /* ───── 卡面（四象限，参数逐字取自掼蛋 / 斗地主定稿） ───── */

  const SVG_SUITS = {
    1: { t: 'translate(500 500) scale(0.80349) translate(-715.0 -1473.5)', d: 'M714 2046 658 1955Q540 1762 352 1581Q241 1473 196.5 1387.0Q152 1301 152 1195Q152 1075 235.0 988.0Q318 901 432 901Q590 901 716 1141Q850 906 1009 906Q1125 906 1201.5 992.0Q1278 1078 1278 1210Q1278 1299 1241.5 1387.5Q1205 1476 1146 1528L1067 1599Q960 1696 857 1848L803 1928Q790 1947 714 2046Z' },
    2: { t: 'translate(500 500) scale(0.80349) translate(-616.0 -1475.5)', d: 'M1057 1475 617 2044 175 1479 616 907Z' },
  };
  /* ♠ ♣ 以前是文字字符：苹果上用 Apple Symbols 画，安卓上却会变成 emoji。这里把 Apple Symbols 的原字形（2048 单位一个字宽）
   * 直接画成矢量，并按文字排版的同一套几何摆放：宽 = 字的步进宽度，高 1em，基线落在 line-height:1 时文字基线的位置
   * （(2048 − 上伸 1365 − 下伸 512) / 2 + 1365 = 1450.5）。在苹果上与原来的文字逐像素重合，在任何系统上都长一个样。 */
  const GLYPH_SUITS = {
    0: { adv: 1248, d: 'M679 -334 652 -335Q652 -199 664 -133.5Q676 -68 713 1H534Q572 -42 588 -102.5Q604 -163 604 -266L606 -333H574Q548 -260 492.5 -211.5Q437 -163 380 -163Q295 -163 233 -235Q171 -307 171 -406Q171 -545 306 -704Q326 -729 361 -773Q401 -821 416 -839Q548 -1000 619 -1142Q649 -1095 659 -1080L717 -997L786 -898Q844 -817 908 -745Q1082 -553 1082 -407Q1082 -309 1022.5 -238Q963 -167 881 -167Q810 -167 763.5 -205.5Q717 -244 679 -334Z' },
    3: { adv: 1420, d: 'M789 0 615 1Q660 -71 674.5 -134Q689 -197 689 -322Q629 -225 570.5 -185Q512 -145 431 -145Q327 -145 254 -218Q181 -291 181 -396Q181 -513 268 -586Q355 -659 494 -659L552 -658Q461 -793 461 -894Q461 -998 534.5 -1071Q608 -1144 713 -1144Q820 -1144 894.5 -1070.5Q969 -997 969 -891Q969 -795 867 -658Q919 -661 936 -661Q1067 -661 1152 -587Q1237 -513 1237 -399Q1237 -297 1162 -220Q1087 -143 988 -143Q903 -143 843 -185.5Q783 -228 728 -328Q728 -205 739.5 -143Q751 -81 789 0Z' },
  };
  /* 点数（2–10、J Q K A）和牌面上的「×2 / ×4」以前也是文字：字体栈是 Georgia，苹果 / Windows 上有，安卓上没有，
   * 就落到各家自带的衬线字（字形、粗细、数字高低都不一样）。这里同样画成矢量，哪台机器上都一个样。
   * 字形取自 Gelasio Bold 1.008（Copyright 2022 The Gelasio Project Authors，SIL Open Font License 1.1，
   * https://github.com/SorkinType/Gelasio）——专门照着 Georgia 的尺寸做的开源字体，数字同样是高低错落的旧式数字。
   * 摆法照文字排版原样：宽 = 各字步进宽度之和，高 1em，基线落在 Georgia 在 line-height:1 时的位置
   * （(2048 − 上伸 1878 − 下伸 449) / 2 + 1878 = 1738.5），所以原来那套字号 / 位置参数一个都不用动。 */
  const RANK_GLYPHS = {
    '0': { adv: 1436, d: 'M716 29Q524 29 387 -46Q250 -120 176 -257Q103 -394 103 -582Q103 -774 178 -914Q253 -1053 392 -1129Q531 -1205 723 -1205Q1015 -1205 1174 -1037Q1333 -869 1333 -582Q1333 -394 1260 -257Q1186 -120 1048 -46Q910 29 716 29ZM719 -66Q824 -66 880 -122Q935 -179 956 -294Q976 -408 976 -582Q976 -848 924 -979Q872 -1110 715 -1110Q610 -1110 554 -1052Q499 -994 478 -876Q458 -759 458 -582Q458 -321 510 -194Q562 -66 719 -66Z' },
    '1': { adv: 1003, d: 'M163 0Q146 0 138 -15Q129 -30 129 -41Q129 -57 136 -70Q143 -83 162 -85Q194 -88 240 -94Q286 -101 322 -114Q357 -127 357 -149L358 -969Q315 -935 266 -914Q216 -893 182 -893Q148 -893 138 -920Q127 -946 127 -957Q127 -980 134 -1006Q142 -1032 163 -1033Q186 -1035 232 -1050Q277 -1066 328 -1090Q380 -1113 424 -1140Q467 -1166 486 -1189H685L684 -182Q684 -146 708 -126Q733 -105 774 -96Q815 -87 866 -85Q887 -84 894 -74Q902 -64 902 -41Q902 -30 894 -15Q885 0 868 0Z' },
    '2': { adv: 1283, d: 'M114 0V-32Q114 -46 120 -62Q127 -79 138 -88Q245 -174 360 -257Q474 -340 572 -429Q670 -518 730 -621Q791 -724 791 -850Q791 -901 774 -962Q757 -1022 714 -1066Q672 -1109 594 -1109Q539 -1109 506 -1092Q474 -1074 458 -1049Q441 -1024 434 -1002Q417 -957 400 -912Q383 -867 366 -822Q356 -790 338 -760Q321 -730 268 -730Q231 -730 194 -744Q158 -758 134 -788Q109 -819 109 -866Q109 -913 138 -972Q168 -1032 237 -1085Q306 -1138 406 -1172Q507 -1205 628 -1205Q888 -1205 1014 -1114Q1140 -1022 1140 -851Q1140 -748 1082 -661Q1024 -574 930 -500Q835 -427 724 -365Q612 -303 505 -249H1176L1166 0Z' },
    '3': { adv: 1279, d: 'M547 392Q453 392 366 371Q279 350 212 310Q144 269 104 211Q65 153 65 78Q65 14 93 -29Q121 -72 159 -94Q197 -117 226 -117Q291 -117 321 -94Q351 -71 358 -46L295 197Q295 197 318 222Q342 247 395 272Q448 297 538 297Q684 297 757 201Q830 105 830 -46Q830 -146 806 -213Q783 -280 740 -320Q698 -359 640 -376Q583 -393 515 -393H422Q410 -393 404 -403Q398 -413 398 -449Q398 -484 404 -494Q410 -505 422 -505H495Q548 -505 600 -524Q651 -543 692 -582Q734 -621 759 -680Q784 -740 784 -821Q784 -859 774 -908Q765 -957 740 -1002Q716 -1048 672 -1078Q628 -1108 560 -1108Q525 -1108 494 -1098Q464 -1089 439 -1066Q414 -1043 394 -1002Q379 -956 367 -910Q355 -863 344 -834Q329 -792 300 -774Q271 -755 238 -755Q203 -755 170 -773Q137 -791 116 -823Q94 -855 94 -896Q94 -965 136 -1022Q177 -1078 250 -1119Q322 -1160 414 -1182Q506 -1205 606 -1205Q847 -1205 982 -1104Q1116 -1004 1116 -840Q1116 -763 1090 -698Q1063 -632 1015 -582Q967 -532 902 -500Q837 -467 761 -456Q891 -455 989 -408Q1087 -361 1142 -276Q1197 -190 1197 -73Q1197 54 1124 160Q1051 265 906 328Q762 392 547 392Z' },
    '4': { adv: 1330, d: 'M743 328V0H98Q91 0 83 -20Q75 -39 75 -62Q75 -78 76 -92Q77 -107 86 -125L609 -1158Q629 -1184 649 -1194Q669 -1204 693 -1204Q750 -1204 810 -1172Q870 -1141 912 -1100Q953 -1058 953 -1028L293 -164H743L763 -478L1019 -510V-164H1269L1256 0H1019V328Z' },
    '5': { adv: 1227, d: 'M536 392Q460 392 378 371Q296 350 225 310Q154 269 110 211Q66 153 66 78Q66 14 92 -29Q117 -72 152 -94Q188 -117 217 -117Q282 -117 312 -94Q342 -71 349 -46L286 197Q301 215 330 238Q360 262 412 280Q465 297 549 297Q616 297 665 267Q714 237 746 180Q777 124 792 44Q808 -36 808 -136Q808 -224 781 -304Q754 -384 696 -435Q637 -486 542 -486Q451 -486 374 -446Q296 -405 237 -340L169 -373L238 -1190H1099L1083 -911H347L305 -499Q369 -543 466 -575Q564 -607 671 -607Q832 -607 940 -550Q1047 -492 1101 -392Q1155 -291 1155 -160Q1155 -6 1081 120Q1007 245 868 318Q730 392 536 392Z' },
    '6': { adv: 1327, d: 'M652 29Q502 29 396 -18Q290 -66 224 -150Q157 -234 126 -345Q95 -456 95 -582Q95 -695 126 -822Q158 -949 224 -1072Q291 -1196 396 -1299Q501 -1402 647 -1469Q793 -1536 984 -1549L985 -1457Q849 -1432 756 -1371Q662 -1310 603 -1228Q544 -1145 512 -1052Q479 -958 465 -867Q521 -906 596 -934Q672 -963 775 -963Q931 -963 1032 -902Q1133 -842 1182 -738Q1232 -634 1232 -502Q1232 -357 1162 -236Q1092 -115 962 -43Q832 29 652 29ZM648 -66Q737 -66 786 -118Q835 -170 855 -262Q875 -353 875 -472Q875 -648 821 -746Q767 -845 649 -845Q589 -845 540 -823Q491 -801 453 -766Q449 -720 448 -678Q447 -637 447 -602Q447 -450 464 -328Q482 -207 526 -136Q570 -66 648 -66Z' },
    '7': { adv: 1135, d: 'M314 349 872 -911H356Q310 -911 284 -895Q257 -879 243 -852Q229 -824 220 -788Q211 -753 200 -715Q195 -696 178 -689Q160 -682 144 -682Q133 -682 113 -690Q93 -699 93 -716L128 -1190H1065L1108 -1152L556 350Z' },
    '8': { adv: 1385, d: 'M691 30Q503 30 372 -19Q241 -68 174 -158Q106 -249 106 -373Q106 -477 160 -549Q214 -621 290 -664Q365 -707 431 -723Q361 -771 303 -822Q245 -872 210 -935Q176 -998 176 -1082Q176 -1177 236 -1260Q297 -1344 412 -1396Q528 -1449 693 -1449Q866 -1449 978 -1405Q1089 -1361 1143 -1284Q1197 -1208 1197 -1111Q1197 -1033 1154 -972Q1111 -911 1045 -868Q979 -825 908 -800Q1008 -751 1090 -694Q1172 -637 1221 -556Q1270 -476 1270 -358Q1270 -250 1197 -162Q1124 -74 994 -22Q863 30 691 30ZM809 -846Q853 -875 884 -938Q915 -1000 915 -1122Q915 -1183 892 -1236Q870 -1288 820 -1321Q771 -1354 690 -1354Q583 -1354 523 -1304Q463 -1254 463 -1147Q463 -1088 498 -1042Q532 -995 608 -949Q684 -903 809 -846ZM704 -65Q829 -65 901 -126Q973 -187 973 -303Q973 -375 931 -429Q889 -483 826 -522Q762 -560 699 -586Q651 -607 602 -630Q554 -653 507 -678Q469 -642 442 -572Q416 -502 408 -386Q408 -322 427 -264Q446 -206 483 -162Q520 -117 576 -91Q631 -65 704 -65Z' },
    '9': { adv: 1327, d: 'M343 374 342 282Q479 256 572 196Q665 135 724 52Q783 -30 816 -124Q848 -217 862 -308Q807 -269 731 -240Q655 -212 552 -212Q397 -212 296 -272Q194 -333 144 -438Q95 -542 95 -673Q95 -819 165 -940Q235 -1060 366 -1132Q496 -1204 675 -1204Q825 -1204 931 -1156Q1037 -1109 1104 -1025Q1170 -941 1201 -830Q1232 -719 1232 -593Q1232 -480 1200 -353Q1169 -226 1102 -102Q1036 21 931 124Q826 227 680 294Q534 361 343 374ZM678 -330Q738 -330 787 -352Q836 -375 874 -409Q878 -456 879 -498Q880 -539 880 -573Q880 -725 862 -846Q845 -968 802 -1038Q758 -1109 679 -1109Q591 -1109 542 -1057Q492 -1005 472 -914Q452 -822 452 -703Q452 -528 506 -429Q560 -330 678 -330Z' },
    'J': { adv: 1219, d: 'M449 30Q377 30 292 -2Q208 -33 137 -94Q85 -138 62 -198Q39 -258 39 -318Q39 -421 92 -481Q144 -541 246 -541Q303 -541 336 -514Q370 -488 370 -462L311 -84Q338 -73 370 -66Q403 -59 440 -59Q546 -59 597 -140Q648 -222 648 -406L649 -1234Q649 -1277 614 -1296Q580 -1316 532 -1322Q484 -1329 443 -1331Q422 -1333 414 -1340Q407 -1346 407 -1368Q407 -1379 416 -1399Q424 -1419 441 -1419H1146Q1163 -1419 1172 -1399Q1180 -1379 1180 -1368Q1180 -1332 1147 -1331Q1071 -1328 1026 -1314Q981 -1300 981 -1267V-439Q981 -292 931 -200Q881 -108 800 -58Q720 -8 627 11Q534 30 449 30Z' },
    'Q': { adv: 1679, d: 'M1047 4Q1051 47 1068 100Q1085 152 1126 199Q1167 246 1244 276Q1321 305 1445 303V393Q1425 402 1370 410Q1314 419 1232 419Q1150 419 1061 404Q972 390 892 348Q811 306 751 225Q691 144 666 12Q487 -24 359 -129Q231 -234 163 -386Q95 -538 95 -716Q95 -921 184 -1087Q274 -1253 440 -1351Q607 -1449 839 -1449Q1071 -1449 1238 -1351Q1405 -1253 1494 -1087Q1584 -921 1584 -716Q1584 -544 1520 -396Q1456 -248 1336 -143Q1216 -38 1047 4ZM477 -714Q477 -513 516 -368Q555 -222 636 -144Q717 -65 843 -65Q970 -65 1048 -144Q1127 -222 1164 -368Q1201 -513 1201 -714Q1201 -915 1162 -1059Q1124 -1203 1044 -1280Q964 -1356 837 -1356Q711 -1356 632 -1280Q552 -1203 514 -1059Q477 -915 477 -714Z' },
    'K': { adv: 1673, d: 'M144 0Q127 0 118 -20Q110 -40 110 -51Q110 -84 143 -88Q191 -92 240 -110Q288 -129 288 -162L289 -1234Q289 -1277 264 -1296Q238 -1315 203 -1322Q168 -1328 137 -1331Q116 -1333 108 -1340Q101 -1346 101 -1368Q101 -1379 110 -1399Q118 -1419 135 -1419H760Q777 -1419 786 -1399Q794 -1379 794 -1368Q794 -1334 761 -1331Q721 -1328 674 -1314Q626 -1300 626 -1267L625 -185Q625 -142 648 -123Q671 -104 704 -98Q737 -92 767 -88Q788 -86 796 -80Q803 -74 803 -51Q803 -40 794 -20Q786 0 769 0ZM1225 0Q1182 0 1150 -34Q1118 -68 1084 -122Q1044 -186 1002 -264Q960 -342 916 -420Q873 -498 828 -562Q783 -626 736 -664Q689 -701 640 -697L1178 -1276Q1187 -1287 1187 -1294Q1187 -1308 1166 -1315Q1145 -1322 1118 -1325Q1091 -1328 1072 -1330Q1053 -1332 1047 -1342Q1041 -1351 1041 -1367Q1041 -1378 1050 -1398Q1058 -1419 1074 -1419H1567Q1584 -1419 1592 -1398Q1601 -1378 1601 -1367Q1601 -1330 1568 -1330Q1517 -1330 1460 -1312Q1402 -1295 1367 -1260L970 -861Q1009 -843 1061 -778Q1113 -714 1170 -626Q1228 -539 1284 -450Q1340 -360 1387 -293Q1460 -190 1514 -142Q1569 -93 1606 -89Q1627 -87 1634 -78Q1642 -69 1642 -46Q1642 -35 1634 -18Q1625 0 1608 0Z' },
    'A': { adv: 1553, d: 'M23 0Q7 0 -2 -16Q-11 -31 -11 -51Q-11 -74 -4 -80Q4 -86 25 -88Q50 -91 80 -92Q109 -93 136 -108Q162 -122 178 -165L658 -1441H892L1367 -165Q1384 -120 1412 -106Q1441 -91 1472 -91Q1504 -91 1528 -88Q1549 -86 1556 -80Q1564 -74 1564 -51Q1564 -40 1556 -20Q1547 0 1530 0H908Q891 0 882 -20Q874 -40 874 -51Q874 -84 907 -88Q966 -91 1000 -92Q1034 -94 1034 -116Q1034 -123 1031 -132L893 -512L943 -477L393 -478L443 -522L303 -132Q300 -125 300 -119Q300 -95 343 -93Q386 -91 447 -88Q480 -84 480 -51Q480 -40 472 -20Q463 0 446 0ZM452 -555 435 -563H910L879 -554L688 -1190Z' },
    '×': { adv: 1440, d: 'M359 -103 257 -208 617 -573 257 -939 359 -1045 720 -678 1081 -1045 1183 -939 823 -573 1183 -208 1081 -103 720 -469Z' },
  };
  const RANK_BASE = 1738.5;
  function glyphRun(label) {
    let x = 0, h = '';
    for (const ch of label) { const g = RANK_GLYPHS[ch]; h += '<path' + (x ? ' transform="translate(' + x + ' 0)"' : '') + ' d="' + g.d + '"/>'; x += g.adv; }
    return { adv: x, h };
  }
  function rankSVG(label) {
    const r = glyphRun(label);
    return '<svg class="rank-svg" style="width:' + (r.adv / 2048).toFixed(4) + 'em" viewBox="0 ' + -RANK_BASE + ' ' + r.adv + ' 2048" aria-hidden="true">' + r.h + '</svg>';
  }
  // 牌面插画（SVG）里居中的一行字：x 是中线，y 是基线，size 是字号（都按那张插画自己的坐标）
  function faceText(label, x, y, size, attrs) {
    const r = glyphRun(label), k = size / 2048;
    return '<g ' + attrs + ' transform="translate(' + (x - r.adv * k / 2).toFixed(2) + ' ' + y + ') scale(' + k.toFixed(5) + ')">' + r.h + '</g>';
  }
  function suitSVG(suit) {
    const g = GLYPH_SUITS[suit];
    if (g) return '<svg class="suit-svg" style="width:' + (g.adv / 2048).toFixed(4) + 'em" viewBox="0 -1450.5 ' + g.adv + ' 2048" aria-hidden="true"><path d="' + g.d + '"/></svg>';
    const s = SVG_SUITS[suit];
    return '<svg class="suit-svg" viewBox="0 0 1000 1000" aria-hidden="true"><g transform="' + s.t + '"><path d="' + s.d + '"/></g></svg>';
  }
  const SUITP = {
    0: { tr: 0.335, bl: 0.34, big: 1.13, br: -0.08, bb: -0.045, op: 1, bigH: 1.13, brH: -0.125, bbH: -0.135, opH: 1, trY: 0.02, blY: -0.175 },
    1: { tr: 0.19, bl: 0.2, big: 0.6, br: 0.17, bb: 0.245, op: 1, bigH: 0.6, brH: 0.09, bbH: 0.2, opH: 1, trY: 0, blY: -0.2 },
    2: { tr: 0.22, bl: 0.22, big: 0.74, br: 0.115, bb: 0.19, op: 0.9, bigH: 0.68, brH: 0.075, bbH: 0.175, opH: 0.9, trY: 0, blY: -0.2 },
    3: { tr: 0.325, bl: 0.34, big: 1.04, br: -0.04, bb: -0.015, op: 0.9, bigH: 0.99, brH: -0.055, bbH: -0.065, opH: 1, trY: 0, blY: -0.17 },
  };
  const SUIT_TRY_ALL = 0.02, SUIT_BLY_ALL = -0.2;

  function cardName(c) { return SUIT_NAMES[R.suitOf(c)] + R.RANK_LABELS[R.rankOf(c)]; }

  function buildCard(c) {
    const suit = R.suitOf(c);
    const rank = R.RANK_LABELS[R.rankOf(c)];
    const el = document.createElement('span');
    el.className = 'gz-card ' + (suit === 1 || suit === 2 ? 'suit-red' : 'suit-black') + (rank === 'J' ? ' rank-j' : '') + (R.isHeart(c) ? ' is-heart' : '');
    el.dataset.card = c;
    const p = SUITP[suit];
    const st = el.style;
    st.setProperty('--gz-tr', p.tr); st.setProperty('--gz-bl', p.bl);
    st.setProperty('--gz-big', p.big); st.setProperty('--gz-br', p.br); st.setProperty('--gz-bb', p.bb); st.setProperty('--gz-op', p.op);
    st.setProperty('--gz-bigH', p.bigH); st.setProperty('--gz-brH', p.brH); st.setProperty('--gz-bbH', p.bbH); st.setProperty('--gz-opH', p.opH);
    st.setProperty('--gz-try', SUIT_TRY_ALL + (p.trY || 0)); st.setProperty('--gz-bly', SUIT_BLY_ALL + (p.blY || 0));
    const sv = suitSVG(suit);
    el.innerHTML = '<span class="q q-tl">' + rankSVG(rank) + '</span><span class="q q-tr">' + sv + '</span>' +
      '<span class="q q-bl">' + sv + '</span><span class="bigsuit">' + sv + '</span>';
    // 特色牌面：猪 / 羊画成动画里那只，变压器写「×2」（颜色跟着持有人这一局的分数走）；角上的 Q♠ / J♦ / 10♣ 不变。
    // 明出来（.is-exposed）：换底色（猪泥土色、羊麦黄、变压器青绿），变压器写 ×4——见 gongzhu.css「明牌牌面」。
    // 默认就是画的（教程里也一样）；设置里可以换回普通牌面
    if (c === R.PIG || c === R.SHEEP || c === R.DOUBLER) {
      el.classList.add('has-art');
      const f = document.createElement('span');
      f.className = 'gz-face';
      f.innerHTML = c === R.PIG ? ART.pig : c === R.SHEEP ? ART.sheep : DOUBLER_FACE;
      el.appendChild(f);
    } else if (c === R.HEART_ACE) {
      // ♥A 平时就是普通牌面；明出来（红桃全部翻倍）时换成一颗写着 ×2 的大红心（CSS 切换）
      el.classList.add('has-ha');
      const f = document.createElement('span');
      f.className = 'gz-face gz-face-ha';
      f.innerHTML = HEART_ACE_FACE;
      el.appendChild(f);
    }
    return el;
  }
  /* 牌桌上的牌（手牌、出到桌上的、飞着的、发牌翻开的）：换成正在用的那款牌面（商店「牌面」，画在 gongzhu-cardskin.js；
   * 用哪款记在 <html data-gzcf>，gongzhu-shop-pv.js applyLooks 写）。吃牌区小牌、教程、规则、复盘里直接用 buildCard，一直是默认牌面 */
  const SKIN = window.GongzhuCardSkin || null;
  function tableCard(c, face) {
    const el = buildCard(c), id = face || document.documentElement.dataset.gzcf, h = SKIN && !(match && match.tutorial) &&
      SKIN.face(id, c, { text: faceText, dbl: DBL, pig: PIG2 ? PIGS.flat.head('mad') : '' });
    if (h) {
      el.classList.add('has-skin');
      if (!SKIN.keeps(c, id)) el.querySelectorAll('.bigsuit, .gz-face').forEach((x) => x.remove());   // 数字牌和 A 的大花色照旧用原来那个（♥A 明了也照旧变成 ×2 的红心）
      el.insertAdjacentHTML('afterbegin', h);
    }
    return el;
  }
  // 打着牌换了牌面（或全屏预览试看 / 收掉）：手里和桌上那几张当场换面，元素不动，正在演的动画不受影响
  function reskin() {
    if (SKIN) els.app.querySelectorAll('.gz-hand .gz-card[data-card], .gz-slot .gz-card[data-card]').forEach((el) => {
      const f = tableCard(+el.dataset.card);
      el.classList.toggle('has-skin', f.classList.contains('has-skin'));
      el.replaceChildren(...f.childNodes);
      if (el._fk !== undefined) el._fk = faceKey();
    });
  }
  const HEART_ACE_FACE = '<svg viewBox="0 0 100 92" aria-hidden="true">' +
    '<path d="M50 89C20 67 3 51 3 30 3 15 15 4 29 4c9 0 16 5 21 13 5-8 12-13 21-13 14 0 26 11 26 26 0 21-17 37-47 59Z" fill="#b4392c"/>' +
    '<path d="M50 89C20 67 3 51 3 30 3 15 15 4 29 4c9 0 16 5 21 13 5-8 12-13 21-13 14 0 26 11 26 26 0 21-17 37-47 59Z" fill="none" stroke="#e9c97a" stroke-width="3" transform="translate(9 7.5) scale(.82)"/>' +
    faceText('×2', 50, 55, 34, 'fill="#fbefe4"') + '</svg>';
  /* 变压器 = 三叶草（2026-12-24 用户点「上线」，已默认；?gzx2=0 回到圆环 ×2）。用户：猪、羊、全红在任务页用的就是牌桌上那个样子，而且都看得出花色，
   * 只有变压器是光秃秃一个 ×2。试过三轮，选定：一株真的三叶草，× 和 2 是左右两片叶子上长出来的花纹。
   * 牌面、吃到时的动画、对撞、任务页小图同一个；明出来（×4）长成四叶草。
   * 颜色跟着吃到它的人这一局的分走：正分 / 零分是绿的，负分叶子枯黄（[data-dbl="ash"]，见 gongzhu.css） */
  const X2 = !/[?&]gzx2=0/.test(location.search);
  const DBL = X2 ? (() => {
    const leaf = (x, y, rot, k, vein) => '<g class="lf" style="transform-origin:' + x + 'px ' + y + 'px"><g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + k + ')">' +
      '<path d="M0 0C-9-6-25-14-25-29c0-9 7-15 14.5-15C-5-44-1-41 0-37c1-4 5-7 10.5-7C18-44 25-38 25-29 25-14 9-6 0 0Z" style="fill:var(--cl,#5f9d63);stroke:var(--cd,#33593a)" stroke-width="3" stroke-linejoin="round"/>' +
      (vein ? '<path d="M-16-26c6-6 11-6 16 0 5-6 10-6 16 0" style="stroke:var(--cm,#a9d39c)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : '') +
      '<path d="M0-3v-30" style="stroke:var(--cd,#33593a)" stroke-width="1.6" opacity=".4"/></g></g>';
    const STEM = 'M60 62c-1 18 3 32 13 45', line = (v, c, w) => '<path d="' + STEM + '" style="stroke:var(' + v + ',' + c + ')" stroke-width="' + w + '" fill="none" stroke-linecap="round"/>';
    const stem = '<g class="st" style="transform-origin:73px 107px">' + line('--cd', '#33593a', 8) + line('--cs', '#6aa66c', 3) + '</g>';
    const ch = (t, x, y, k) => '<g class="ch" style="transform-origin:' + x + 'px ' + y + 'px">' + faceText(t, x, (y + k * (t === '4' ? 0.214 : 0.294)).toFixed(1), k, 'fill="#f3fae6" stroke="#f3fae6" stroke-width="50"') + '</g>';   // 按字形外框上下居中（4 是老式数字，往下拖一截）
    return {
      three: stem + leaf(57, 61, -104, 1.12, 0) + leaf(63, 61, 104, 1.12, 0) + leaf(60, 56, 0, 1.16, 1) + ch('×', 31, 69, 42) + ch('2', 89, 69, 40),
      four: stem + leaf(57, 59, -128, 1.04, 0) + leaf(63, 59, 128, 1.04, 0) + leaf(57, 54, -44, 1.04, 1) + leaf(63, 54, 44, 1.04, 1) + ch('×', 36.5, 74.5, 37) + ch('4', 83, 73.5, 34),
      sparks: { ash: ['#a29a5c', '#8a8048', '#bdb478'], '': ['#4f9063', '#5f9d63', '#33593a', '#8bbd8e'] },
    };
  })() : null;
  const dblSvg = (body, box) => '<svg class="gz-dbl is-c" viewBox="' + (box || '0 0 120 112') + '" aria-hidden="true">' + body + '</svg>';
  const dblSparks = (tone) => DBL.sparks[tone === 'ash' ? 'ash' : ''];
  const DOUBLER_FACE = DBL ? dblSvg('<g class="x2">' + DBL.three + '</g><g class="x4">' + DBL.four + '</g>') : '<svg class="gz-dbl" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" stroke-width="5"/>' +
    '<circle cx="50" cy="50" r="33" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".55"/>' +
    faceText('×2', 50, 64, 40, 'class="x2" fill="currentColor"') + faceText('×4', 50, 64, 40, 'class="x4" fill="currentColor"') + '</svg>';   // 明出来的变压器显示 ×4（CSS 切换）
  // 变压器的颜色：持有人这一局（不算变压器）的分数为正 gold、为负 ash、零分 navy——和 ×2 动画同一套（三叶草只有 ash 枯黄，旧圆环是金 / 灰 / 藏蓝）
  function dblTone(cards, ctx) {
    return toneOf(R.scoreCaptured(cards.filter((x) => x !== R.DOUBLER), ctx).total);
  }

  /* 三叶草枯 / 绿的切换（2026-12-24 用户：枯了底色也要跟着变，越过临界值时要有过程；手牌里、亮在头像边、桌上、吃牌区都一样）。
   * 临界 = 这家的本局分：负的枯，0 或正分是绿的。
   * 什么时候变（2026-12-25 用户）：收这一轮的大动画一开始就变，和动画同时——桌上被吃走的 ♣10、赢家手里 / 吃牌区里那张都是（takeDbl），
   * 不等牌收进来、分数翻完。桌上被吃走的那张自己带着 data-dbl（按赢家的分），收进吃牌区、分数落定才摘掉。 */
  const DBL_TURN = 1000;
  const dblTurns = [null, null, null, null];   // 每家正在演的：{ ash, t0 }——手牌每次重画都是新元素，从演到的地方接着演
  const toneOf = (v) => (v > 0 ? 'gold' : v < 0 ? 'ash' : 'navy');
  function dblCardOf(s) {
    for (const box of [els.hand, els.seats[s], els.slots[s]]) {
      const c = box === els.hand && s !== 0 ? null : box.querySelector('.gz-card[data-card="' + R.DOUBLER + '"]:not([data-dbl])');
      if (c) return c;
    }
    return null;
  }
  function seatDbl(s, v, still) {
    const seat = els.seats[s], tone = toneOf(v), old = seat.dataset.dbl;
    if (old === tone) return;
    [seat, els.slots[s]].concat(s === 0 ? [els.hand] : []).forEach((x) => { x.dataset.dbl = tone; });
    const ash = tone === 'ash';
    if (!old || (old === 'ash') === ash) return;
    dblTurns[s] = still || !DBL || reduceMotion() ? null : { ash, t0: performance.now() };
    dblResume(s);
  }
  function dblResume(s) {
    const t = dblTurns[s];
    if (!t) return;
    const at = performance.now() - t.t0;
    if (at >= DBL_TURN) { dblTurns[s] = null; return; }
    const c = dblCardOf(s);
    if (c) dblTurn(c, t.ash, at);
  }
  // 这一刻该按哪些牌算这家的枯 / 绿：这一轮还没开始收，桌上的分牌先不算；一开始收（takeDbl）就算进去，比吃牌区和分数早
  function dblScore(s) {
    const r = match.round, t = liveTrick();
    if (!r) return 0;
    return R.scoreCaptured(t && t.taken ? r.captured[s] : r.captured[s].filter((c) => !heldCap(c)), R.scoreCtx(r)).total;
  }
  const unlit = (slot) => { if (slot._dblLit) { clearTimeout(slot._dblLit); slot._dblLit = 0; slot.classList.remove('is-lit'); } };
  // 开始收这一轮（特效开头；没有特效就是牌往赢家收的那一下）：桌上被吃走的 ♣10 和赢家自己那张，马上按收完的分变色
  function takeDbl(done) {
    const t = liveTrick(), w = done.winner;
    if (t) t.taken = true;
    const v = dblScore(w), p = done.plays.find((x) => x.card === R.DOUBLER), slot = p && els.slots[p.seat], c = slot && slot.querySelector('.gz-card');
    if (c && DBL) {
      const tone = toneOf(v), was = slot.dataset.dbl;
      c.dataset.dbl = tone;
      if ((was === 'ash') !== (tone === 'ash') && !reduceMotion()) {
        dblTurn(c, tone === 'ash', 0);
        // 特效一开始桌上的牌都调暗，这张等变完色再暗下去，不然看不见它在变
        slot.classList.add('is-lit');
        slot._dblLit = setTimeout(() => unlit(slot), DBL_TURN);
      }
    }
    seatDbl(w, v);
  }
  /* 演一遍：叶子一片接一片变色——枯是耷拉着缩一下，返青是缩一下再弹开；底色从草心往外洇开。at = 已经演了多少毫秒 */
  function dblTurn(card, ash, at) {
    const g = card.querySelector('.gz-dbl ' + (card.classList.contains('is-exposed') ? '.x4' : '.x2'));
    if (!g || !card.animate) return;
    if (card._dblOff) card._dblOff();
    const paths = [...g.querySelectorAll('path')];
    const look = () => { const c = getComputedStyle(card); return { bg: c.backgroundImage, bd: c.borderTopColor, p: paths.map((x) => { const k = getComputedStyle(x); return { fill: k.fill, stroke: k.stroke }; }) }; };
    const own = card.dataset.dbl;
    card.dataset.dbl = ash ? 'navy' : 'ash';
    const a = look();
    if (own) card.dataset.dbl = own; else delete card.dataset.dbl;
    const b = look();
    const runs = [], run = (el, frames, o) => { const x = el.animate(frames, Object.assign({ fill: 'backwards', easing: 'ease-in-out' }, o)); x.currentTime = at; runs.push(x); return x; };
    card._dblOff = () => { card._dblOff = null; runs.forEach((x) => { x.onfinish = null; x.cancel(); }); };   // 没演完又要翻回去：先收掉这一遍
    // 叶子按从左到右排：三叶 0 2 1、四叶 0 2 3 1（和 dblGrow 同一个顺序）；两片下叶上的字（× 和倍数）跟着自己那片动
    const lf = [...g.querySelectorAll('.lf')], ch = [...g.querySelectorAll('.ch')], four = lf.length === 4;
    const order = four ? [0, 2, 3, 1] : [0, 2, 1], STEP = four ? 80 : 110;
    const wait = new Map([[g.querySelector('.st'), ash ? 300 : 0]]);
    order.forEach((k, i) => {
      const delay = (ash ? 0 : 90) + i * STEP, turn = (i < lf.length / 2 ? -1 : 1) * (!four && k === 2 ? 0.6 : 1);
      wait.set(lf[k], delay);
      const move = ash
        ? [{ transform: 'none' }, { transform: 'rotate(' + turn * 11 + 'deg) scale(.84)', offset: 0.5 }, { transform: 'none' }]
        : [{ transform: 'none' }, { transform: 'scale(.8)', offset: 0.28 }, { transform: 'scale(1.13)', offset: 0.66 }, { transform: 'none' }];
      run(lf[k], move, { duration: 620, delay });
      if (ch[k]) run(ch[k], move.map((m) => Object.assign({}, m, { transform: m.transform.replace(/rotate\([^)]*\) /, '') })), { duration: 620, delay });
    });
    paths.forEach((x, i) => {
      if (a.p[i].fill === b.p[i].fill && a.p[i].stroke === b.p[i].stroke) return;
      run(x, [a.p[i], b.p[i]], { duration: 460, delay: (wait.get(x.closest('.lf, .st')) || 0) + 60 });
    });
    if (a.bg === b.bg || a.bg === 'none') return;   // 没明出来的是白纸底，只有叶子变
    // 底色：牌先留着原来的底，新底色铺在上面，用一块软边的圆从草心放大露出来
    const wash = document.createElement('i');
    wash.className = 'gz-dblwash';
    wash.style.backgroundImage = b.bg;
    const w = card.clientWidth, h = card.clientHeight, cx = w / 2, cy = h * 0.64, D = Math.hypot(cx, cy) * 2 / 0.7;
    const at2 = (d) => { const size = d + 'px ' + d + 'px', pos = (cx - d / 2) + 'px ' + (cy - d / 2) + 'px'; return { maskSize: size, webkitMaskSize: size, maskPosition: pos, webkitMaskPosition: pos }; };
    const clear = () => { wash.remove(); card.style.backgroundImage = ''; }, stop = card._dblOff;
    card._dblOff = () => { stop(); clear(); };
    card.style.backgroundImage = a.bg;
    card.prepend(wash);
    run(wash, [at2(D * 0.12), at2(D)], { duration: 760, delay: 160, fill: 'both', easing: 'cubic-bezier(.4, .1, .4, 1)' }).onfinish = clear;
    run(card, [{ borderColor: a.bd }, { borderColor: b.bd }], { duration: 420, delay: 340 });
  }

  /* 明出来的牌（见 gongzhu.css「明牌牌面」） */
  function isExposedCard(c) { const r = match && match.round; return !!r && R.exposedOwner(r, c) >= 0; }

  /* ───── 尺寸：只算 --u ───── */

  // 正在输入（昵称 / 房号）：手机键盘弹起会把窗口压矮，这时不量——否则会误弹「把手机横过来」盖住输入框
  function typing() {
    const a = document.activeElement;
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable);
  }
  /* 手机键盘（2026-12-08 用户：微信 iOS 里输房号，底下升起的单子不跟着键盘上去，打字看不见）：
   * iOS 弹键盘不把窗口压矮，只把「看得见的那块」（visualViewport）变矮。正在输入时量出键盘挡住的高度写进 --gz-kb，
   * 单子 / 弹窗的遮罩按它垫高底部，内容就整体抬到键盘上面；收起键盘归零。?gzkb=0 关掉 */
  if (window.visualViewport && new URLSearchParams(location.search).get('gzkb') !== '0') {
    const vv = window.visualViewport, root = document.documentElement;
    let kbNow = 0, liftNow = 0, liftEl = null, polls = [];
    /* 2026-12-10 用户截图（微信 iOS，点邀请链接进来输房号）：整页请帖那种不在单子 / 弹窗里，上面的垫高管不到，键盘一盖就看不见。
     * 现在输入框不在单子 / 弹窗里时，把封面下半截整块往上推，推到这一块的底边露在键盘上面（太高就推到输入框顶上留 8px 为止）。
     * 微信里键盘弹起有时不发 visualViewport 的 resize：聚焦后 0.1 / 0.3 / 0.6 / 1 / 1.6 秒各补量一次，打字期间每 0.4 秒也量一次 */
    const lift = (a, h) => {
      const host = h > 0 && a && a.closest && !a.closest('.gzc-mask, .gz-dialog-mask') ? a.closest('#gzCover .gz-cover-inner') : null;
      if (liftEl && liftEl !== host) { liftEl.style.transform = ''; liftEl.classList.remove('gz-kb-lift'); liftNow = 0; }
      liftEl = host;
      if (!host) return;
      // 2026-12-10 用户：键盘上沿正好贴在「观战 / 入座」那排下面，底下的「返回」让键盘盖掉（同联机单子）
      const pg = a.closest('.gzrm-page, .gzrm-inv, .gzrm-join');
      const box = (pg && pg.querySelector('.gzrm-row, .gzr2-row')) || pg || a;
      const visBottom = vv.offsetTop + vv.height, visTop = vv.offsetTop;
      const bottom = box.getBoundingClientRect().bottom + liftNow, top = a.getBoundingClientRect().top + liftNow;
      const want = Math.round(Math.max(0, Math.min(bottom + 12 - visBottom, top - visTop - 8)));
      if (Math.abs(want - liftNow) < 2) return;
      liftNow = want;
      host.classList.add('gz-kb-lift');
      host.style.transform = want ? 'translateY(' + -want + 'px)' : '';
    };
    /* 2026-12-11 用户截图（微信 iOS，联机单子上面多了「回到房间」卡，单子比键盘上面那块高）：单子自己滚，
     * 但只滚到输入框露出来，「观战 / 加入」那排还压在键盘底下。现在把那排滚到单子可见区的底边上 */
    const sheetFit = (a) => {
      const sh = a && a.closest && a.closest('.gzc-sheet');
      if (!sh) return;
      const row = sh.querySelector('.gzrm-row, .gzr2-row, .gzc-join') || a;
      const sb = sh.getBoundingClientRect().bottom - 10, rb = row.getBoundingClientRect().bottom;
      if (rb > sb + 1) sh.scrollTop += Math.ceil(rb - sb);
    };
    const kb = () => {
      const a = document.activeElement;
      // 触控板两指放大网页，看得见的那块也会变矮，那不是键盘：乘回放大倍数还差得远才算（2026-12-27 刁钻测试第三十三轮：放大后点输入框，弹窗往上窜一截）
      const zoomed = vv.scale > 1.02 && window.innerHeight - vv.height * vv.scale < 80;
      const h = typing() && !zoomed ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      lift(a, h);
      if (h > 0) requestAnimationFrame(() => sheetFit(a));
      if (h === kbNow) return;
      kbNow = h;
      root.style.setProperty('--gz-kb', h + 'px');
      root.classList.toggle('gz-kb-up', h > 0);
      if (h > 0 && a && a.scrollIntoView) requestAnimationFrame(() => { try { a.scrollIntoView({ block: 'nearest' }); } catch (_) { /* ignore */ } lift(a, kbNow); });
    };
    let tick = 0;
    vv.addEventListener('resize', kb);
    vv.addEventListener('scroll', kb);
    document.addEventListener('focusin', () => {
      polls.forEach(clearTimeout);
      polls = [60, 120, 300, 600, 1000, 1600].map((t) => setTimeout(kb, t));
      clearInterval(tick);
      tick = setInterval(() => { if (!typing()) { clearInterval(tick); tick = 0; } kb(); }, 400);
    });
    document.addEventListener('focusout', () => { setTimeout(kb, 60); setTimeout(kb, 400); });
  }
  let sizeW = 0;   // 上次量尺寸时的窗口宽度（牌局里宽度变化不到 40px 不重算，见 onResize）
  let squeezedH = 0;   // 上次量尺寸时因为放不下把牌缩小了：记下当时的窗口高度（没缩是 0）。之后窗口变高了要重量，见 resizeNow
  // 牌桌中间多留一截再量牌多大：吃的牌后来占到两行，就从这一截里让。以前量完也一直撑着，矮手机（苹果 SE 的浏览器里只有 553 高）打到第六七轮手牌被挤出屏幕（2026-12-27 刁钻测试第五十轮）
  const spare = (on) => {   // 组队那几行样式在 gongzhu-team-pv.js，中间留得少一点
    for (const [k, v] of [['--midgap', window.innerHeight > 520 ? '40px' : ''], ['--midgap-tm', '22px']]) if (on && v) els.table.style.setProperty(k, v); else els.table.style.removeProperty(k);
  };
  const LOW_H = 500;   // 比这还矮的窗口（手机上下分屏）：不管宽和高谁大，左右两家都排在两边。和 gongzhu.css「竖屏 / 窄屏」那条线要一样
  // 照现在的窗口，牌面最大能多大（还没管放不放得下）
  function wantU() {
    const w = els.table.clientWidth - 20, h = window.innerHeight, portrait = h > window.innerWidth && h >= LOW_H;
    // 竖屏手牌叠得紧一点，换更大的牌面
    return Math.max(38, Math.min(78, w / (12 * (portrait ? 0.5 : 0.6) + 1 + 0.5), portrait ? h / 8.4 : h / 6.6));
  }
  let sizeU = 0;   // 上次量尺寸时 wantU() 是多少，见 resizeNow
  function solveSize(quiet, tight) {   // quiet：还是放不下也不盖上「放不下」那层（只切掉一点边、照样能打的别拦）；tight：一局打到一半，那一截已经让出去了，不再多留
    if (typing()) return;
    sizeW = document.documentElement.clientWidth || window.innerWidth;
    const h = window.innerHeight;
    let u = sizeU = wantU();
    // 手牌还是按上次的大小摆着的：量的时候手牌的高度先跟着新牌面走、左右位置先不算（量完 renderHand 才重摆）。
    // 不然电脑上打着牌把窗口拉小，先按旧位置量成「放不下」缩到最小，再量又当成放得下，手牌下半截被切掉（2026-12-26 刁钻测试第四轮）
    const put = () => {
      els.app.style.setProperty('--u', u.toFixed(1) + 'px');
      els.hand.style.setProperty('--hu', (u * handScale()).toFixed(1) + 'px');   // 手牌大小选「大」时按大的量
    };
    els.hand.style.overflow = 'hidden';
    spare(!tight);
    put();
    // 按公式算出来还放不下（各种奇怪的窗口比例）：牌面一档档缩小再试；缩到底还放不下，就请对方转屏 / 调窗口
    let squeezed = false;
    for (let k = 0; k < 16 && !tableFits() && u > 30; k++) {
      u = Math.max(30, u * 0.93);
      put();
      squeezed = true;
    }
    squeezedH = squeezed ? h : 0;
    spare(false);
    const fits = tableFits();
    els.hand.style.overflow = '';
    const small = tutSmall();
    if (fits || small || !quiet) showFitHint(els.mask.hidden && (small || (!fits && handCut())));   // 结算页这些弹窗自己能滚，别盖住它们；收掉以后轮到我时会再量（fitSoon）
  }
  // 教程另外要给讲解留地方：手机上下分屏那么宽、又比宽还矮的窗口，牌局能打，讲解却只能叠在头像和牌上，看不清（2026-12-27 刁钻测试第五十五轮）
  function tutSmall() {
    const w = window.innerWidth, h = window.innerHeight;
    return !!match && !!match.tutorial && !coverOn && w < 480 && h < 430;
  }
  // 牌缩到最小还放不下：手牌只切掉一条边、照样看得清点得准的不拦，掉出去小半张（三成）才算放不下。已经盖着提示的，要多露出来一点才收，免得来回闪
  function handCut() {
    const b = els.hand.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight;
    if (match && match.lobby) return w < 300 || h < 300;   // 等人页没有手牌：名字长一点、谁头上多一枚「房主」就算溢出，不能为这个整页盖住（2026-12-27 刁钻测试第五十七轮）
    if (!match || !match.round || !b.height || w < 300 || h < 260) return true;
    if (match.round.history.length === 13) return false;   // 手牌打空了，马上就是结算页
    return b.bottom - h > b.height * ($('gzFit').hidden ? 0.3 : 0.2) || b.right > w + 6 || b.left < -6;
  }
  function tableFits() {
    const t = els.table;
    /* 量溢出时有两样不算（2026-12-22 边界排查，以前这时量一下就整桌盖上「放不下」）：
     * 分数数的时候临时放大、位子也临时按两头里宽的留着——正在数的先不占地方，刚数完还在缩回去的按原大小量，量完放回去，不让它重新过渡一遍；顶栏自己横着挤出去的（和牌桌放不放得下无关） */
    const roll = t.querySelectorAll('.gz-cap-score, .gz-total'), bar = t.querySelector('.gz-topbar');
    roll.forEach((x) => { x.style.transition = 'none'; x.style.transform = 'none'; if (x.classList.contains('is-rolling')) x.style.display = 'none'; });
    if (bar) bar.style.overflow = 'hidden';
    // 特效（火花画布铺满整个窗口、比牌桌宽）量的时候先裁在牌桌里：不然电脑上吃羊时点一下牌，就误弹「窗口太矮」。
    // 以前是看见画布就当没溢出，可画布放完了只是藏起来、一直留着——放过一次特效以后再分屏，手牌掉到屏幕底下也不缩、不提示（2026-12-27 刁钻测试第四十六轮）
    els.fx.style.overflow = 'hidden';
    const over = t.scrollHeight > t.clientHeight + 2 || t.scrollWidth > t.clientWidth + 2;
    els.fx.style.overflow = '';
    if (bar) bar.style.overflow = '';
    roll.forEach((x) => { x.style.transform = x.style.display = ''; });
    void t.offsetWidth;
    roll.forEach((x) => { x.style.transition = ''; });
    if (over) return false;
    if (window.innerWidth < 300 || window.innerHeight < 260) return false;
    // 中间出牌区至少要竖着放得下两张牌（我和对家的出牌）、横着放得下三张
    const u = parseFloat(getComputedStyle(els.app).getPropertyValue('--u')) || 56;
    const c = els.center.getBoundingClientRect();
    return c.height >= Math.min(u * 1.44, els.slots[0].offsetHeight || Infinity) * 2 && c.width >= u * 3.4;   // 组队矮屏时桌上的牌比手牌小，按桌上那张的实际高矮算
  }
  /* 放不下时盖一层提示（不硬挤着显示）；放得下了自动收起。
   * 单机一局正打着：整局停下（机器人、动画、钟都停，同切后台暂停走的 freezeSolo），提示收起后从 playSolo 原样接着打；
   * 联机 / 教程只停我的钟（联机的钟以服务器为准） */
  let fitFrozen = false, fitTimer = 0;
  // 手机竖着还放不下 = 分屏或小窗只给了半截：叫人全屏打开。以前写「把手机横过来试试」，横过来又弹「请把手机竖过来」，来回转也进不去（2026-12-26 刁钻测试）
  function fitText(el) {
    const wide = window.innerWidth > window.innerHeight;
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches, half = touch && !(window.GZLying ? window.GZLying() : wide);
    const what = match && match.tutorial ? '教程' : '牌桌';
    el.querySelector('.gz-fit-text').textContent = half ? '窗口太小，放不下' + what + '。请全屏打开。'
      : touch ? '屏幕太矮，放不下' + what + '。把手机竖过来试试。'
        : wide ? '窗口太矮了，放不下' + what + '。把窗口拉高一些。' : '窗口太窄了，放不下' + what + '。把窗口拉宽一些。';
    el.classList.toggle('to-portrait', wide && !half);
    el.classList.toggle('is-half', half);
  }
  function showFitHint(on) {
    const el = $('gzFit');
    if (!el || el.hidden === !on) return;
    el.hidden = !on;
    els.app.classList.toggle('is-nofit', on);
    clearInterval(fitTimer);
    if (on) {
      // 盖着时自己隔一会儿重量一次（2026-12-22 边界排查）：以前只等窗口变化才重量，一时量错就一直盖着、什么都点不了
      fitTimer = setInterval(() => { if (document.hidden) return; solveSize(); if (!el.hidden) fitText(el); else if (match) { renderHand(); refitCaps(); } }, 500);
      fitText(el);
      if (match && !AUTO && !coverOn && soloBots() && match.round && els.mask.hidden) {
        closeMenu();
        freezeSolo();
        fitFrozen = true;
      } else if (match) pauseClock();
    } else if (fitFrozen) {
      fitFrozen = false;
      // 这期间切过后台（弹了「暂停」）或回了主菜单：交给那边的「继续」
      if (!coverOn && els.mask.hidden && soloBots()) playSolo(match);
    } else if (match && els.mask.hidden) resumeClock();
  }

  /* ───── 吃牌区：真牌面小牌，固定顺序 变压器 · 猪 · 羊 · 红桃扇，末尾是本局分 ─────
   * 顺序固定、不随吃进先后变：一眼能比较四家。变压器打头，像算式前面的系数「2 ×」；
   * 红桃扇放最后，张数再多也只往后长，前面几张的位置不动。
   * 红桃按点数叠成扇形，只露左上角；吃齐 13 张（全红 / 大满贯）本局分变金色。 */

  /* 增量更新：已有的小牌节点原样复用，只插入新来的、删掉没了的。
   * slide=true 时用 FLIP：先记下旧位置，改完 DOM 再从旧位置平移回来——
   * 新牌（incoming，先隐身占位）两边的牌在飞牌途中让开一个空位，飞来的牌正好落进去，之后不再收紧。 */
  function renderCaps(box, cards, incoming, ctx, slide) {
    if (!cards.length) {
      if (GZRL) { const x = box.querySelector('.gz-cap-score'); if (x) dropRoller(x); }
      box.innerHTML = '';
      if (GZJUMP && box.parentElement === els.seats[0]) els.table.classList.remove('is-me-spill');   // 见 GZJUMP
      return;
    }
    const hidden = new Set(incoming || []);
    const r = match.round;
    ctx = ctx || (r ? R.scoreCtx(r) : { rules: match.rules, exposed: [] });
    const sc = R.scoreCaptured(cards, ctx);
    let row = box.querySelector('.gz-caps-row');
    if (!row) { row = document.createElement('div'); row.className = 'gz-caps-row'; box.appendChild(row); }
    const old = new Map();
    row.querySelectorAll('.gz-mini').forEach((el) => old.set(+el.dataset.card, el));
    const before = new Map();
    if (slide) for (const [c, el] of old) before.set(c, el.getBoundingClientRect());
    // 见 GZSTEADY ④：不是插新牌的重画（下一墩开头、翻倍等）：排法有变化就滑过去
    let flipNow = null;
    if (GZSTEADY && !slide && !capsFlipping.has(row) && els.seats.includes(box.parentElement) && row.children.length) {
      const items = [...row.querySelectorAll('.gz-mini, .gz-cap-score')].filter((el) => !el.classList.contains('incoming'));
      const b0 = items.map(flipRect);
      flipNow = () => slideFrom(items, b0);
      capsFlipping.add(row);
    }
    // 本局分紧跟在牌后面：牌让开空位时它也跟着一起滑（和最后一张牌的距离不变），新牌插好之后才翻数
    const score0 = slide ? row.querySelector('.gz-cap-score') : null;
    const scoreBefore = score0 ? flipRect(score0) : null;

    const mini = (c) => {
      let el = old.get(c);
      if (!el) {
        el = buildCard(c);
        el.classList.add('gz-mini');
        if (hidden.has(c)) { el.classList.add('incoming'); if (c === R.DOUBLER) el.dataset.dbl = toneOf(sc.total); }   // 见 seatDbl：刚吃进来的按最后的分上色
      }
      el.classList.toggle('is-exposed', ctx.exposed.includes(c));
      old.delete(c);
      return el;
    };
    const want = [];
    if (sc.doubler) { const d = mini(R.DOUBLER); d.classList.add('is-doubler'); want.push(d); }
    if (sc.pig) want.push(mini(R.PIG));
    if (sc.sheep) want.push(mini(R.SHEEP));
    let fan = row.querySelector('.gz-fan');
    if (sc.hearts) {
      if (!fan) { fan = document.createElement('span'); fan.className = 'gz-fan'; }
      fan.querySelectorAll('.gz-fan-br').forEach((x) => x.remove());   // 两行红桃的断行点：先拿掉，fitFan 再按需要放
      // 全红也照样一张张排开（放不下时由 fitFan 换行 / 拆两行，不收成一叠：用户要看得见 13 张）
      const hs = cards.filter(R.isHeart).sort((a, b) => a - b).map(mini);
      hs.forEach((el, k) => { if (fan.children[k] !== el) fan.insertBefore(el, fan.children[k] || null); });
      while (fan.children.length > hs.length) fan.lastChild.remove();
      want.push(fan);
    } else if (fan) { fan.remove(); fan = null; }
    let score = row.querySelector('.gz-cap-score');
    const fresh = !score;
    if (!score) { score = document.createElement('span'); score.className = 'gz-cap-score gz-num'; }
    score.dataset.gold = sc.allHearts || sc.grandSlam ? '1' : '';   // 全红 / 大满贯：分数翻完变金色（不再给牌描金框）
    if (hidden.size && !fresh) score.dataset.next = sc.total;          // 牌在飞：旧分先留着，落地再翻
    else if (fresh && hidden.size) { score.dataset.next = sc.total; score.textContent = ''; score.dataset.v = ''; }
    else { if (GZSTEADY) delete score.dataset.next; rollNumber(score, sc.total); }
    if (GZHOLD) {
      // 见 GZHOLD：牌在飞时按翻完的新分给分留宽度（落地后翻分不再挤动整排）；不在飞就不留
      if (!GZSTEADY || !score._lockW) score.style.minWidth = '';
      if (hidden.size) {
        if (!score.isConnected) row.appendChild(score);
        const txt = score.textContent;
        score.textContent = signed(sc.total);
        const w = GZSTEADY ? capScoreW(score, signed(sc.total)) : score.getBoundingClientRect().width;
        score.textContent = txt;
        // 见 GZSTEADY ①：分变短（+100 → +92）也按新分留位，不然落地后又缩一截
        if (w && GZSTEADY) holdScoreW(score, w);
        else if (w) score.style.minWidth = w.toFixed(1) + 'px';
      }
    }
    want.push(score);
    want.forEach((el, k) => { if (row.children[k] !== el) row.insertBefore(el, row.children[k] || null); });
    for (const el of old.values()) el.remove();   // 新的一局：清掉上局的
    while (row.children.length > want.length) row.lastChild.remove();
    fitFan(box, row, fan);
    if (flipNow) { capsFlipping.delete(row); flipNow(); }
    if (GZRL && slide && hidden.size && scoreBefore && score === score0) rollAway(score, scoreBefore, sc.total);   // 见 GZRL

    if (!slide) return;
    const dur = pace().fly;
    if (scoreBefore && score === score0 && score.isConnected) {
      const b = flipRect(score);
      const [dx, dy] = flipDelta(score, scoreBefore, b);
      // 用独立的 translate 属性，不跟数字翻动时的 transform: scale 打架
      if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) {
        score.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0px 0px' }], { duration: dur, easing: 'cubic-bezier(.45, 0, .3, 1)' });
      }
    }
    if (!before.size) return;
    for (const [c, a] of before) {
      const el = row.querySelector('.gz-mini[data-card="' + c + '"]');
      if (!el) continue;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: dur, easing: 'cubic-bezier(.45, 0, .3, 1)' });
    }
  }

  /* 红桃扇的叠放间距：放得下就露 44%，放不下就叠紧一点（最少露 16%），整行永远不折 */
  /* 座位窄（左右两家；竖屏时顶上三家）的吃牌区留了两排高：红桃挤得看不清（每张露不到 30%）就整扇挪到第二排，
   * 第二排独占整行宽度。换排不改吃牌区高度，不挤动布局。
   * 我自己那排（出牌键在正中）：挤了就挪到更宽的地方——竖屏整排吃牌区另起一行、占满整宽；
   * 横屏没有多余的高度，就把红桃扇连同本局分挪到出牌键右边那半边（变压器 / 猪 / 羊留在头像旁）。 */
  function fitFan(box, row, fan) {
    fitFan0(box, row, fan);
    if (GZSTEADY) {
      // 见 GZSTEADY ⑥：只有牌桌上的左右两家 / 对家自己牵动对家；结算页、回看里的吃牌不碰牌桌。
      // 见 GZSTEADY ④：左右两家吃牌把对家挤开时，对家那一排滑过去
      const p = box.parentElement;
      if (!GZOV || !OPEN_TABLE) return;
      if (p === els.seats[2]) avoidTopNeighbors();
      else if (p === els.seats[1] || p === els.seats[3]) {
        const r2 = els.seats[2] && els.seats[2].querySelector('.gz-caps-row');
        capsFlip(r2, avoidTopNeighbors);
      }
      return;
    }
    if (GZOV && OPEN_TABLE && box.parentElement !== els.seats[0]) avoidTopNeighbors();
  }

  /* 见 GZOV：对家（上方正中）吃牌区和左右两家同一高度时，不许压到两家的牌和分。
   * 两家的吃牌区自己怎么排不动（它们只往桌子里面伸），只挪对家这一行：先照原样排好，量出两家伸到哪儿，
   * 放得下就整行平移进空当，放不下就把红桃扇叠紧（每张最少露 16%）再平移。 */
  function avoidTopNeighbors() {
    const box = els.seats[2] && els.seats[2].querySelector('.gz-caps');
    const row = box && box.querySelector('.gz-caps-row');
    if (!row) return;
    const fan = row.querySelector('.gz-fan');
    row.style.translate = '';
    fitFan0(box, row, fan);
    const parts = (r) => [...r.children].flatMap((el) => (el.classList.contains('gz-fan') ? [...el.children] : [el]))
      .map((el) => settledRect(el)).filter((b) => b.width > 0);   // 见 GZSTEADY ⑤
    const mine = parts(row);
    if (!mine.length) return;
    const top = Math.min(...mine.map((b) => b.top)), bottom = Math.max(...mine.map((b) => b.bottom));
    const cx = box.getBoundingClientRect().left + box.clientWidth / 2;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 6;
    const tb = els.table.getBoundingClientRect();
    let L = tb.left + 6, Rr = tb.right - 6;
    for (const s of [1, 3]) {
      const nr = els.seats[s] && els.seats[s].querySelector('.gz-caps-row');
      if (!nr) continue;
      for (const b of parts(nr)) {
        if (b.bottom <= top + 1 || b.top >= bottom - 1) continue;   // 不在同一高度（横屏左右两家在两边）：不管
        if (b.left + b.width / 2 < cx) L = Math.max(L, b.right + gap);
        else Rr = Math.min(Rr, b.left - gap);
      }
    }
    // 矮窗口里对家的名字、分数和吃的牌站一排：往左让也不许盖住名字（又窄又矮的窗口，对家吃了一大把红桃；2026-12-27 刁钻测试第五十九轮）
    const low = window.innerHeight < LOW_H;
    if (low) {
      els.seats[2].querySelectorAll('.gz-name, .gz-total').forEach((e) => { const b = e.getBoundingClientRect(); if (b.width) L = Math.max(L, b.right + 8); });
      Rr = Math.min(Rr, tb.right - 14);
    }
    const span = () => { const ps = parts(row); return [Math.min(...ps.map((b) => b.left)), Math.max(...ps.map((b) => b.right))]; };
    let [l, r] = span();
    if (l >= L - 0.5 && r <= Rr + 0.5) return;
    const room = Rr - L;
    const n0 = fan ? fan.children.length : 0, sc = row.querySelector('.gz-cap-score'), m0 = n0 ? layoutW(fan.children[0]) : 0;
    const slack = n0 ? (n0 - 1) * ((parseFloat(fan.style.getPropertyValue('--fanstep')) || 0) - m0 * 0.16) : 0;   // 红桃叠到最紧能省出多少
    if (low && sc && row.firstElementChild !== sc && r - l - slack > room) {   // 还是放不下：只有红桃时分数写到红桃下面；有特殊牌时和我那排一样分两排（见 fitFan0 的 is-pile）
      const only = row.firstElementChild === fan;
      row.classList.add('is-pile'); row.classList.toggle('is-only', only);
      if (n0) fan.style.setProperty('--fanstep', Math.max(m0 * 0.08, Math.min(m0 * 0.44, (room - (only ? 0 : layoutW(sc) + gap + 6) - m0) / Math.max(1, n0 - 1))).toFixed(1) + 'px');
      [l, r] = span();
    } else if (r - l > room && fan && fan.children.length > 1) {
      // 空当不够：红桃叠紧。少掉的宽度从红桃扇里出；扇子的外边距（往两边伸的那部分）跟着收，免得整行偏到一边
      const n = fan.children.length;
      const m = layoutW(fan.children[0]);
      const step0 = parseFloat(fan.style.getPropertyValue('--fanstep')) || m * 0.44;
      const step = Math.max(m * 0.16, step0 - (r - l - room) / (n - 1));
      fan.style.setProperty('--fanstep', step.toFixed(1) + 'px');
      [l, r] = span();
    }
    // 平移进空当：放得下就挪最少的距离；还是放不下就居中在空当里
    const dx = r - l > room ? (low ? Rr - r : (L + Rr) / 2 - (l + r) / 2) : l < L ? L - l : r > Rr ? Rr - r : 0;
    if (Math.abs(dx) >= 0.5) row.style.translate = dx.toFixed(1) + 'px 0';
  }

  /* 我吃的牌一挤（is-me-spill），整排一起挪、不许被出牌键隔成两截（2026-12-23 用户）：竖屏、平板和电脑另起一行，排在头像下面；
   * 矮窗口（高 480 以内）下面没地方，整排跳到出牌键右边。返回 true = 另起了一行 */
  /* 竖着也只剩半屏高（手机上下分屏）：另起一行会把手牌顶出窗口，打到后半局就被「窗口太小」盖住、打不下去——也照矮窗口的样子跳到键右边（2026-12-27 刁钻测试第五十六轮） */
  function spillMe() {
    const h = window.innerHeight;
    els.table.classList.toggle('is-beside', !!match && !!match.team && h >= window.innerWidth && h >= LOW_H && h <= 510);
    els.table.classList.add('is-me-spill');
  }
  function meRowBelow() {
    if (els.table.classList.contains('is-beside')) return false;
    const st = getComputedStyle(els.seats[0]);
    return st.display === 'grid' || (GZNM6 && st.flexWrap === 'wrap');
  }
  /* 我吃的牌占到第二行，头像、名字、按键那一排要往上让一行，新一局再落回来：滑过去。以前是一帧里跳过去 41 像素，牌桌上别的东西都是滑的（2026-12-27 刁钻测试第五十一轮）。
   * 量一次排版里 is-me-spill 会摘了又加，等这一趟跑完再看到底变没变；窗口大小刚变过的不滑 */
  function whoSlide(el) {   // 正滑着的时候量我的头像：离停下来的地方还差多少（飞进头像的猪、羊照停下来的地方飞）
    const w = el.closest('.gz-who'), t = w ? getComputedStyle(w).transform : 'none';
    return t && t !== 'none' ? parseFloat(t.split(',')[5]) || 0 : 0;
  }
  if (window.MutationObserver) {
    let was = false, size = '';
    const mo = new MutationObserver(() => {
      const cl = els.table.classList, on = cl.contains('is-me-spill'), sz = window.innerWidth + 'x' + window.innerHeight, same = sz === size;
      size = sz;
      if (on === was) return;
      was = on;
      if (!same || coverOn || document.hidden || reduceMotion()) return;
      const parts = [els.seats[0].querySelector('.gz-who'), els.play.parentElement].filter((x) => x && x.animate);
      const top = () => parts.map((x) => x.getBoundingClientRect().top);
      const now = top();
      cl.toggle('is-me-spill', !on);
      const old = top();
      cl.toggle('is-me-spill', on);
      mo.takeRecords();
      parts.forEach((x, i) => { const d = old[i] - now[i]; if (Math.abs(d) > 2) x.animate([{ transform: 'translateY(' + d.toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,.8,.3,1)' }); });
      setTimeout(() => { if (rimPv) rimPv.sync(); }, 300);   // 桌沿那圈线按头像的位置画：停下来再量一次
    });
    mo.observe(els.table, { attributes: true, attributeFilter: ['class'] });
  }
  /* 整排跳到出牌键右边以后还是装不下（手机上下分屏那种又窄又矮的窗口：牌多了，分数伸出牌桌右边 22～36 像素）：分数放到牌下面一行，正中对着这几张牌（2026-12-27 刁钻测试第五十四轮） */
  function scoreUnder(box, row, score, start) {
    const lead = Math.max(0, start - row.getBoundingClientRect().left);
    row.classList.add('is-under', 'score-below');
    score.style.marginLeft = lead.toFixed(1) + 'px'; score.style.flexBasis = 'calc(100% - ' + lead.toFixed(1) + 'px)';
    return box.getBoundingClientRect().right - start - 6;
  }
  function hopBand(row) {
    const el = row.children[0];
    if (!GZNM6 || meRowBelow() || el.classList.contains('gz-fan')) return;   // 只有红桃：fitFan0 自己会把红桃扇放到键右边
    const b = settledRect(el);
    el.style.marginLeft = ((parseFloat(getComputedStyle(el).marginLeft) || 0) + els.play.parentElement.getBoundingClientRect().right + 12 - b.left).toFixed(1) + 'px';
  }

  /* 见 GZTAP ③：上面「各个数字、正负号都试一遍」要排版 20 次，进牌桌时四家来回要量好几轮，慢手机上「继续对局」点下去要卡一两秒。
   * 同样的字体、字号、位数量出来都一样：量过就记着，字体下好了再重量 */
  const digitsMemo = new Map();
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => digitsMemo.clear());
  function digitsW(score, nd, measure) {
    const st = getComputedStyle(score);
    const key = [nd, st.fontFamily, st.fontSize, st.fontWeight, st.letterSpacing, st.paddingLeft, st.paddingRight, st.marginLeft, st.marginRight].join('|');
    let w = digitsMemo.get(key);
    if (!w) { w = measure(); if (w) digitsMemo.set(key, w); }
    return w;
  }
  function fitFan0(box, row, fan) {
    row.classList.remove('is-wrapped', 'is-under', 'is-pile', 'is-only', 'score-down', 'score-below');
    box.classList.remove('is-tall');
    // 见 GZSTEADY ⑧：上一次算出来的红桃间距先撤掉再量。横屏时这一栏多宽是被里面的牌撑出来的，留着旧间距量，
    // 同样的牌会因为之前怎么排过而排成不同样子（卡在怪样子，一重画又变）
    if (GZSTEADY && fan) { fan.style.removeProperty('--fanstep'); fan.style.width = ''; }
    const mine = box.parentElement === els.seats[0];
    if (mine) {
      els.table.classList.remove('is-me-spill');
      if (fan) fan.style.marginLeft = '';
      if (GZNM6 && row.querySelector('.gz-cap-score')) { const st = row.querySelector('.gz-cap-score').style; st.marginLeft = st.flexBasis = ''; }
    } else if (fan) { fan.style.marginLeft = ''; fan.style.marginRight = ''; }
    const sc0 = row.querySelector('.gz-cap-score');
    if (sc0) sc0.style.marginRight = '';
    for (const el of row.children) if (el !== sc0 && !el.classList.contains('gz-fan')) el.style.marginLeft = '';   // GZMID 第一行两边伸出的那一点
    const cs = getComputedStyle(box);
    const rows = parseInt(cs.getPropertyValue('--caps-rows'), 10) || 1;
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const score = row.querySelector('.gz-cap-score');
    // 量宽度要连外边距（本局分左边有 3px）
    const outer = (el) => { const st = getComputedStyle(el); return layoutW(el, st) + (parseFloat(st.marginLeft) || 0) + (parseFloat(st.marginRight) || 0); };
    const scoreW = score ? outer(score) : 0;
    // 第一行（变压器 / 猪 / 羊 + 本局分）有多宽
    let specW = 0, specN = 0;
    for (const el of row.children) if (el !== fan && el !== score) { specW += outer(el); specN++; }
    const line1W = specW + scoreW + gap * Math.max(0, specN + (score ? 1 : 0) - 1);
    const W = box.clientWidth - 10;   // 留出行内边距和小牌的影子
    if (!fan) {
      // 没有红桃，但三张特殊牌 + 本局分一行放不下：窄座位把分挪到第二行；我自己那排（竖屏）整排另起一行
      if (line1W > W && mine) {
        spillMe(); hopBand(row);
        if (score && specN && !meRowBelow() && settledRect(score).right > box.getBoundingClientRect().right - 4) scoreUnder(box, row, score, settledRect(row.children[0]).left);
      }
      else if (rows > 1 && score && line1W > W) row.classList.add('is-wrapped', 'score-down');
      return;
    }
    // --m 是 clamp() 表达式，parseFloat 读不出来：直接量一张小牌的实际宽度
    const first = fan.querySelector('.gz-mini');
    const m = (first && layoutW(first)) || 28;
    fan.querySelectorAll('.gz-fan-br').forEach((x) => x.remove());
    const n = fan.children.length;
    let split = false;
    const fanAvail = () => {
      let others = 0;
      for (const el of row.children) if (el !== fan) others += outer(el);
      return box.clientWidth - others - gap * (row.children.length - 1) - 10;
    };
    const tight = (w) => (n > 1 ? (w - m) / (n - 1) < m * 0.44 : w < m);
    let avail = fanAvail();
    if (mine && tight(avail)) {
      spillMe();
      if (meRowBelow()) avail = fanAvail();   // 另起一行，宽度变成整排
      else {
        hopBand(row);
        const band = els.play.parentElement.getBoundingClientRect();
        const start = GZNM6 ? Math.max(band.right + 12, settledRect(fan).left) : band.right + 12;   // 前面的牌也跳过来了，红桃就从它们后面排起
        fan.style.marginLeft = Math.max(0, start - fan.getBoundingClientRect().left) + 'px';
        const score = row.querySelector('.gz-cap-score');
        avail = box.getBoundingClientRect().right - start - (score ? layoutW(score) + gap : 0) - 6;
        if (score && avail < m + (n - 1) * m * 0.3) avail = scoreUnder(box, row, score, specN ? settledRect(row.children[0]).left : start) - (specN ? start - settledRect(row.children[0]).left : 0);
        // 又窄又矮的窗口里吃了三张特殊牌（或两张 + 一大把红桃）：右边这半截一排放不下，红桃会自己折到出牌键底下、压在手牌上。分两排：特殊牌在上，红桃和分数在下，左边对齐（2026-12-27 刁钻测试第五十九轮）
        if (score && specN && avail < m + (n - 1) * m * 0.16) {
          const left = settledRect(row.children[0]).left;
          row.classList.remove('is-under', 'score-below');
          row.classList.add('is-pile');
          score.style.marginLeft = score.style.flexBasis = '';
          fan.style.marginLeft = Math.max(0, left - row.getBoundingClientRect().left).toFixed(1) + 'px';
          avail = box.getBoundingClientRect().right - left - outer(score) - gap - 14;
        }
      }
    } else if (rows > 1 && tight(avail)) {
      row.classList.add('is-wrapped');
      avail = W;
      // 见 GZMID：对家有特殊牌时分数留在第一行，红桃自己一行居中
      const midTop = GZMID && OPEN_TABLE && !!score && specN > 0 && box.parentElement === els.seats[2];
      if (midTop) {
        // 特殊牌 + 分整行居中（用户：分挂在右边视觉重心往右歪）。量翻完以后的数字（正在翻时显示的旧数字比终值窄），
        // 第一行比这一栏宽就两边各伸出一半，分永远不会被挤到下一行
        const txt = score.textContent;
        let sw;
        if (GZMID2) {
          // 见 GZMID2：分数从旧值翻到新值，中途的数（如 −90 → −116 中间的 −100）可能比两头都宽。
          // 按旧值 / 新值里最多的位数，量这么多位里最宽的写法（各个数字、正负号都试），给第一行留够
          const lw = score.style.width, lm = score.style.minWidth;
          if (GZSTEADY) score.style.width = score.style.minWidth = '';   // 见 GZSTEADY ①：翻分时宽度锁着，量字宽前先放开
          sw = outer(score);
          let nd = 1;
          for (const v of [score.dataset.v, score.dataset.next]) if (v !== undefined && v !== '') nd = Math.max(nd, String(Math.abs(+v)).length);
          const widest = () => { let x = 0; for (const sg of ['+', '−']) for (let d = 0; d < 10; d++) { score.textContent = sg + String(d).repeat(nd); x = Math.max(x, outer(score)); } return x; };
          sw = Math.max(sw, GZTAP ? digitsW(score, nd, widest) : widest());
          if (GZSTEADY) { score.style.width = lw; score.style.minWidth = lm; }
        } else {
          if (score.dataset.v !== undefined && score.dataset.v !== '') score.textContent = signed(+score.dataset.v);
          sw = outer(score);
        }
        const w1 = specW + sw + gap * specN;
        score.textContent = txt;
        const ov = w1 > W ? (w1 - W) / 2 + 1 : 0;
        if (ov) { row.children[0].style.marginLeft = (-ov).toFixed(1) + 'px'; score.style.marginRight = (-ov).toFixed(1) + 'px'; }
      }
      // 第一行连本局分也放不下：分跟到第二行、排在红桃后面
      if (score && line1W > W && !midTop) { row.classList.add('score-down'); avail = W - outer(score) - gap; }
      // 见 GZSCA：只有红桃时，第一行就只剩分一个——写到红桃下面，别留在红桃上面
      else if (GZSCA && score && specN === 0) row.classList.add('score-below');   // 挪下来的分字号小一点，重新量
      // 第二行还是挤（每张露不到 32%）：红桃再拆成上下两行（吃牌区临时长高一行）
      if (OPEN_TABLE) {
        /* 原版牌桌（2026-11-30 用户）：红桃永远排成一行、每张露足 44%，不拆两行。比自己那一列宽就往旁边伸——
         * 一副牌只有 13 张红桃，这家吃得多、邻座就吃得少，伸过去的地方是空的。左右两家贴着桌边，只往桌子里面伸；对家两边各伸一半 */
        const need = m + (n - 1) * m * 0.44;
        if (need > avail) {
          /* 2026-12-10 用户：红桃一行伸出自己那一栏时，分数单独写到红桃下面一行（原来挤在红桃后面会被盖住）；
           * 特殊牌那一行、红桃那一行、分数都居中对齐这一栏，红桃往两边各伸一半，碰到牌桌边就整体往里挪 */
          /* 2026-12-10 用户：对家（上方正中）下面就是桌心出的牌，分数写到红桃下面会和出的牌互相压住——
           * 对家的分留在红桃同一行、跟在红桃右边，红桃 + 分整体居中往两边伸 */
          const side = box.parentElement === els.seats[1] || box.parentElement === els.seats[3];
          // GZOV：对家只有红桃一行（没吃变压器 / 猪 / 羊）时，分数也写到红桃下面正中——那样不比两行的高，压不到桌心出的牌
          const inline = !!score && !side && !(GZOV && specN === 0) && !midTop;
          row.classList.remove('score-down', 'score-below');
          if (score && !midTop) row.classList.add(inline ? 'score-down' : 'score-below');
          const tail = inline ? outer(score) + gap : 0;
          const over = Math.max(0, need + tail - W);
          const last = inline ? score : fan;
          const setM = (sh) => {
            fan.style.marginLeft = (-over / 2 + sh).toFixed(1) + 'px';
            last.style.marginRight = (-over / 2 - sh).toFixed(1) + 'px';
            if (inline) fan.style.marginRight = '';
          };
          setM(0);
          const tb = els.table.getBoundingClientRect(), fl = fan.getBoundingClientRect().left, lr = settledRect(last).right;
          const shift = fl < tb.left + 6 ? tb.left + 6 - fl : lr > tb.right - 6 ? tb.right - 6 - lr : 0;
          if (shift) setM(shift);
          avail = need;
        }
      } else if (n >= 6 && (avail - m) / (n - 1) < m * 0.32) {
        const k = Math.ceil(n / 2);
        split = true;
        const st = Math.max(m * 0.16, Math.min(m * 0.44, (avail - 4 - m) / (k - 1)));   // −4：扇子宽度里那 4px（见下）
        const br = document.createElement('i');
        br.className = 'gz-fan-br';
        fan.insertBefore(br, fan.children[k]);
        fan.style.width = (m + (k - 1) * st + 4).toFixed(1) + 'px';   // 扇子自身左右各 1px 内边距（border-box），再留 2px 舍入余量，否则第一行最后一张会被挤到第三行
        fan.style.setProperty('--fanstep', st.toFixed(1) + 'px');
      }
    }
    box.classList.toggle('is-tall', split);
    fan.classList.toggle('is-split', split);
    if (split) return;
    fan.style.width = '';
    const step = n > 1 ? Math.max(m * (row.classList.contains('is-pile') ? 0.08 : 0.16), Math.min(m * 0.44, (avail - m) / (n - 1))) : 0;
    fan.style.setProperty('--fanstep', step.toFixed(1) + 'px');
  }

  // 窗口变了：四家吃牌区按现在的宽度重排（红桃扇间距、换排、我那排挪位都是按像素算的）
  function refitCaps() {
    els.seats.forEach((el) => {
      const box = el.querySelector('.gz-caps'), row = box && box.querySelector('.gz-caps-row');
      if (row) fitFan(box, row, row.querySelector('.gz-fan'));
    });
    // 结算页 / 某一局的明细正开着，宽度变了（折叠屏合上、平板转屏、拉窗口）：每行的吃牌也重排，不然红桃会压住本局分（2026-12-26 刁钻测试第七轮）
    let again = false;
    [els.dialog, subMask].forEach((d) => d && d.querySelectorAll('.gz-res-row, .gzb-row').forEach((row) => {
      if (!row.gzH || !row.clientWidth || row.gzW === rowKey(row)) return;
      row.classList.remove('is-stack'); rowCaps(row, row.gzH); again = true;
    }));
    const body = again && !els.mask.hidden && els.dialog.querySelector('.gz-dialog-body');
    if (body) els.dialog.classList.toggle('is-scroll', body.scrollHeight > body.clientHeight + 1);
    barFit();
  }

  // 红桃扇是不是被挤得露不到 44%（看不清点数）了
  function fanSqueezed(box) {
    const fan = box.querySelector('.gz-fan');
    const first = fan && fan.querySelector('.gz-mini');
    if (!first || fan.children.length < 2) return false;
    const step = parseFloat(fan.style.getPropertyValue('--fanstep')) || 0;
    return step < first.getBoundingClientRect().width * 0.44 - 0.5;
  }

  // ?gzname=b：结算页这一行的吃牌伸到名字（连皇冠 / 猪）上了没有
  function capsHitName(row) {
    const nm = row.querySelector('.gzb-nm, .gz-res-name');
    if (!nm) return false;
    const r = nm.getBoundingClientRect().right + 4;
    return [...row.querySelectorAll('.gz-res-caps .gz-mini')].some((m) => m.getBoundingClientRect().left < r);
  }

  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }

  /* 见 GZSTEADY：本局分写成 txt 时自然有多宽，按 em 算（量排版宽度，不算正在放的缩放动画）。
   * 用 em：分换到红桃下面时字号会从 16px 变 13px，留的宽度跟着字号一起缩放，不会按错字号留位、来回换行 */
  function capScoreW(el, txt) {
    // 分写到红桃下面时这一格撑满整行（flex 100%）：量字本身的宽度，先按「不伸缩」量
    const cur = el.textContent, w0 = el.style.width, m0 = el.style.minWidth, f0 = el.style.flex;
    el.style.width = ''; el.style.minWidth = ''; el.style.flex = '0 0 auto';
    el.textContent = txt;
    const st = getComputedStyle(el), w = el.offsetWidth ? layoutW(el, st) : 0, fs = parseFloat(st.fontSize) || 16;
    el.textContent = cur; el.style.width = w0; el.style.minWidth = m0; el.style.flex = f0;
    return w ? w / fs : 0;
  }
  // 分的宽度锁在 w em（0 = 放开）。最小宽度也要写死：一排挤的时候，字短的分会被 flex 压窄，等于没锁
  function holdScoreW(el, w) {
    el._lockW = !!w;
    el.style.width = el.style.minWidth = w ? w.toFixed(4) + 'em' : '';
  }
  // 见 GZSTEADY ①：翻分期间宽度锁在终值的宽度上；锁上那一下宽度变了（第一次吃分、翻倍）就重排，牌滑过去
  function lockCapScore(el, txt) {
    const w = capScoreW(el, txt);
    if (!w) return;
    // 名字下面的累计分也一样：局终往上数时忽宽忽窄，跟它同一行的吃牌也被带着抖
    const seatEl = els.seats.find((x) => x.contains(el));
    const box = el.closest('.gz-caps') || (seatEl && seatEl.querySelector('.gz-caps')), row = box && box.querySelector('.gz-caps-row');
    const seat = box && els.seats.indexOf(box.parentElement);
    const w0 = el.offsetWidth;
    const apply = () => holdScoreW(el, w);
    apply();
    if (row && seat >= 0 && Math.abs(el.offsetWidth - w0) >= 1) { holdScoreW(el, 0); capsFlip(row, () => { apply(); fitFan(box, row, row.querySelector('.gz-fan')); }); }
  }
  /* 见 GZSTEADY ④：吃牌区重排（不是新牌插进来的那种）时，已经在的牌和分从原来的位置滑到新位置，不再瞬间跳过去。
   * 用独立的 translate 属性叠加（composite add），不跟落牌 / 滑开那几段 transform 动画打架 */
  function slideFrom(items, before) {
    if (reduceMotion()) return;
    items.forEach((el, i) => {
      if (!el.isConnected || el.classList.contains('incoming')) return;
      const a = before[i], b = flipRect(el);
      if (!a.width || !b.width) return;
      const [dx, dy] = flipDelta(el, a, b);
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      el.animate([{ translate: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px' }, { translate: '0px 0px' }],
        { duration: pace().fly, easing: 'cubic-bezier(.45, 0, .3, 1)', composite: 'add' });
    });
  }
  const capsFlipping = new Set();   // 正在记前后位置的那几排（同一排不重复记）
  function capsFlip(row, fn) {
    if (!GZSTEADY || !row || capsFlipping.has(row) || !row.isConnected || reduceMotion()) { fn(); return; }
    const items = [...row.querySelectorAll('.gz-mini, .gz-cap-score')].filter((el) => !el.classList.contains('incoming'));
    const before = items.map(flipRect);
    capsFlipping.add(row);
    try { fn(); } finally { capsFlipping.delete(row); }
    slideFrom(items, before);
  }
  /* 见 GZSTEADY ⑤：排版用的宽度 / 位置，不算动画。正在翻的分是放大着的、刚落下的牌也在缩放和平移，
   * getBoundingClientRect 量到的是动画里那一刻的样子：分被量宽了，整排就以为放不下、换一种排法，数完又换回来 */
  function layoutW(el, st) {
    if (GZSTEADY) { const w = parseFloat((st || getComputedStyle(el)).width); if (w > 0) return w; }
    return el.getBoundingClientRect().width;
  }
  function settledRect(el) {
    const b = el.getBoundingClientRect();
    if (!GZSTEADY) return b;
    const st = getComputedStyle(el), on = (v) => !!v && v !== 'none';
    if (!on(st.transform) && !on(st.translate) && !on(st.scale)) return b;
    const row = el.closest('.gz-caps-row');
    if (!row) return b;
    // 一层层加 offsetLeft（它不含动画），加到这一排为止；这一排自己的平移（避让左右两家）算在 row 的位置里
    let x = 0, y = 0, n = el;
    while (n && n !== row && n !== row.offsetParent) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    if (n !== row) { x -= row.offsetLeft; y -= row.offsetTop; }
    const rb = row.getBoundingClientRect(), w = layoutW(el, st), h = el.offsetHeight;
    return { left: rb.left + x, right: rb.left + x + w, top: rb.top + y, bottom: rb.top + y + h, width: w, height: h };
  }
  /* 见 GZSTEADY ⑦：滑动时分按「字」对齐，不按格子：写到红桃下面时格子撑满整行、字在正中，
   * 按格子左边对齐，字会先往右蹦半行再滑回来 */
  function flipRect(el) {
    if (GZSTEADY && el.classList.contains('gz-cap-score') && el.firstChild) {
      const g = document.createRange();
      g.selectNodeContents(el);
      const b = g.getBoundingClientRect();
      if (b.width) return b;
    }
    return el.getBoundingClientRect();
  }
  // 从 a 滑到 b 要先退回多少：分的字号会变，按中心对齐；牌按左上角
  function flipDelta(el, a, b) {
    return GZSTEADY && el.classList.contains('gz-cap-score')
      ? [(a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2]
      : [a.left - b.left, a.top - b.top];
  }

  /* ───── 见 GZRL：滚动的数字放不下时，换一个浮着的替身来滚（真的那个留在原位占位、先藏着） ───── */
  const glyphEm = new Map();   // 每个字多宽（em）：量过就记着，字体下好了再重量
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => glyphEm.clear());
  // 从 from 滚到 to 的路上，最宽的那个数有多宽
  function rollW(score, from, to) {
    const em = (ch) => { let w = glyphEm.get(ch); if (!w) { w = capScoreW(score, ch.repeat(4)) / 4; if (w) glyphEm.set(ch, w); } return w || 0.6; };
    let w = 0;
    for (let k = 0; k <= 30; k++) w = Math.max(w, [...signed(Math.round(from + (to - from) * k / 30))].reduce((x, ch) => x + em(ch), 0));
    return w * (parseFloat(getComputedStyle(score).fontSize) || 16);
  }
  // 上下在 top–bottom 之间、别家的牌和分各占哪一段（量落定后的位置）
  function othersIn(seat, top, bottom) {
    const out = [];
    els.seats.forEach((s, i) => {
      if (i === seat) return;
      s.querySelectorAll('.gz-caps .gz-mini, .gz-caps .gz-cap-score:not(:empty)').forEach((el) => {
        const b = settledRect(el);
        let l = b.left, r = b.right;
        if (el.classList.contains('gz-cap-score')) { const w = flipRect(el).width; if (el.closest('.score-below')) { l = (l + r - w) / 2; r = l + w; } }
        if (b.width > 0 && b.bottom > top + 1 && b.top < bottom - 1) out.push({ el, l, r });
      });
    });
    return out;
  }
  // 分在它自己的位置上，最多能放大到几倍而不碰到别家 / 桌边（小于 1 = 不放大也放不下）
  function rollRoom(score, seat, w) {
    const b = settledRect(score), tb = els.table.getBoundingClientRect(), below = !!score.closest('.score-below');
    const x = below ? (b.left + b.right) / 2 : b.left;
    let L = tb.left + 3, Rr = tb.right - 3;
    for (const o of othersIn(seat, b.top, b.bottom)) { if ((o.l + o.r) / 2 > x) Rr = Math.min(Rr, o.l - 1); else L = Math.max(L, o.r + 1); }
    return (below ? 2 * Math.min(x - L, Rr - x) : Rr - x) / w;
  }
  const seatOfScore = (score) => els.seats.findIndex((x) => x && x.contains(score));
  // 滚动时放大多少：照旧 1.32，会碰到旁边就少放大一点
  function rollFit(score, from, to) {
    const seat = seatOfScore(score), w = seat >= 0 && rollW(score, from, to);
    score.style.removeProperty('--rs');
    if (!w) return 1.32;
    const k = Math.max(1, Math.min(1.32, rollRoom(score, seat, w)));
    if (k < 1.32) score.style.setProperty('--rs', k.toFixed(3));
    return k;
  }
  function dropRoller(score) {
    const g = score._rg;
    if (!g) return;
    score._rg = null;
    score.classList.remove('is-rl-away');
    g.dim.forEach((el) => el.classList.remove('gz-rl-dim'));
    g.el.remove();
  }
  // 牌刚起飞：旧数字在新位置上放不下，就请替身出来。a0 = 起飞前字在哪
  function rollAway(score, a0, to) {
    const seat = seatOfScore(score), from = +score.dataset.v;
    if (score._rg) { a0 = flipRect(score._rg.el); dropRoller(score); }
    if (seat < 0 || score.dataset.v === '' || from === to || !a0.width || reduceMotion()) return;
    const w = rollW(score, from, to);
    if (!w || rollRoom(score, seat, w) >= 1) return;
    const cell = settledRect(score), below = !!score.closest('.score-below'), tb = els.table.getBoundingClientRect(), dur = pace().fly;
    const st = getComputedStyle(score), fs = parseFloat(st.fontSize) || 16, W = Math.ceil(w) + 2;
    // 右边是桌边、没有牌可以浮：让到自己的牌下面
    const down = !below && cell.left + W > tb.right - 4;
    const el = document.createElement('span');
    el.className = 'gz-rollg gz-num' + (down ? ' is-down' : '') + (els.table.classList.contains('is-art') ? ' is-art' : '') + (from < 0 ? ' neg' : from > 0 ? ' pos' : '');
    el.textContent = signed(from);
    el.style.fontSize = fontPx(fs);
    const g = score._rg = { el, dim: [], down };
    let left, top;
    if (down) {
      // 自己那几张牌的正下方；我自己那家下面是手牌，改到牌上面
      const ms = [...score.closest('.gz-caps').querySelectorAll('.gz-mini')].map(settledRect);
      const cx = (Math.min(...ms.map((b) => b.left)) + Math.max(...ms.map((b) => b.right))) / 2, half = W * 0.66 + 2;
      top = seat === 0 ? Math.min(...ms.map((b) => b.top)) - fs - 9 : Math.max(...ms.map((b) => b.bottom)) + 9;
      let L = tb.left + 6, Rr = tb.right - 6;
      for (const o of othersIn(seat, top - 3, top + fs + 3)) { if ((o.l + o.r) / 2 > cx) Rr = Math.min(Rr, o.l - 4); else L = Math.max(L, o.r + 4); }
      left = Math.max(L + half, Math.min(Rr - half, cx)) - W / 2;
    } else {
      left = below ? (cell.left + cell.right) / 2 - W / 2 : cell.left;
      top = cell.top + (cell.bottom - cell.top - fs) / 2;
      if (!below) el.style.textAlign = 'left';
      g.dim = othersIn(seat, top, top + fs).filter((o) => o.r > left - 2 && o.l < left + W + 2).map((o) => o.el);
      g.dim.forEach((x) => x.classList.add('gz-rl-dim'));
    }
    el.style.cssText += ';left:' + left.toFixed(1) + 'px;top:' + top.toFixed(1) + 'px;width:' + W + 'px;height:' + fs + 'px';
    els.app.appendChild(el);
    score.classList.add('is-rl-away');
    const b = flipRect(el), dx = (a0.left + a0.right - b.left - b.right) / 2, dy = (a0.top + a0.bottom - b.top - b.bottom) / 2;
    el.animate(elbow(dx, dy, 0, 0, 0), { duration: down ? Math.round(dur * 1.25) : dur });
  }
  /* 从 (x0, y0) 走到 (x1, y1)，拐个圆弯，别从自己的牌上斜着擦过去：xFirst = 先左右、后上下；不写 = 先上下、后左右 */
  function elbow(x0, y0, x1, y1, xFirst) {
    const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2), cl = (t) => Math.max(0, Math.min(1, t)), out = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16, a = io(cl(t / 0.7)), b = io(cl((t - 0.3) / 0.7)), tx = xFirst ? a : b, ty = xFirst ? b : a;
      out.push({ translate: (x0 + (x1 - x0) * tx).toFixed(1) + 'px ' + (y0 + (y1 - y0) * ty).toFixed(1) + 'px', easing: 'linear' });
    }
    return out;
  }
  // 滚完：替身回到分自己的位置上，交还给真的那个
  function rollHome(score) {
    const g = score._rg;
    if (!g || g.home) return;
    if (!score.isConnected || !g.down) { dropRoller(score); return; }
    g.home = true;
    const b = flipRect(score), el = g.el, x = parseFloat(el.style.left) + parseFloat(el.style.width) / 2, y = parseFloat(el.style.top) + parseFloat(el.style.height) / 2;
    el.animate([{ transform: 'scale(1.32)' }, { transform: 'scale(1)' }], { duration: 360, delay: 120, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'both' });
    const an = el.animate(elbow(0, 0, (b.left + b.right) / 2 - x, (b.top + b.bottom) / 2 - y, 1), { duration: 360, delay: 120, fill: 'both' });
    const end = () => { if (score._rg === g) dropRoller(score); };
    an.onfinish = end;
    setTimeout(end, 520);
  }

  /* 分数变化：从旧值一路数到新值（变化越大数得越久，最长约 0.9 秒），数的时候数字放大、涨分闪墨绿扣分闪朱红，数完回原样。
   * 用 setInterval 而不是 rAF：后台页也能数到终点。 */
  function rollNumber(el, n, slow) {
    // 见 GZSTEADY ②：正在往同一个终值翻：接着翻，别截断
    if (GZSTEADY && el.classList.contains('is-rolling') && +el.dataset.v === n && el.dataset.v !== '' && !reduceMotion()) return;
    const prev = el.dataset.v;
    el.dataset.v = n;
    clearInterval(el._roll);
    // 2026-12-16 用户定分数颜色：累计分和本局分一律正绿 / 负红 / 0 灰。原来 .gz-total 数完会被摘掉 pos（正分数完变灰、下次重画又绿）；
    // 数的过程中也按最终正负上色，不再按涨跌闪绿 / 红（?gzgreen=0 回旧）
    const sign = () => {
      el.classList.toggle('neg', n < 0);
      el.classList.toggle('pos', n > 0 && (el.classList.contains('gz-cap-score') || (GZGREEN && el.classList.contains('gz-total'))));
    };
    const seat = el.classList.contains('gz-cap-score') ? els.seats.findIndex((x) => x && x.contains(el)) : -1;
    const settle = () => {
      if (seat >= 0) els.seats[seat].querySelectorAll('.gz-caps .gz-card[data-dbl]').forEach((x) => { delete x.dataset.dbl; });   // 刚吃进来的三叶草：往后跟着座位枯 / 绿，见 seatDbl
      el.textContent = signed(n);
      if (el._lockW && el.dataset.next === undefined) holdScoreW(el, 0);   // 见 GZSTEADY ①（又有牌在飞：位子已经按下一个分留好，别撤）
      sign();
      el.classList.toggle('is-gold', el.dataset.gold === '1');
      el.classList.remove('is-rolling', 'up', 'down');
      if (GZRL && el._rg && el.dataset.next === undefined) { el._rg.el.textContent = el.textContent; rollHome(el); }
    };
    if (prev === undefined || prev === '' || +prev === n || reduceMotion()) { settle(); return; }
    const from = +prev, dur = slow || Math.min(900, 320 + Math.abs(n - from) * 3);
    const t0 = performance.now();
    const who = el.classList.contains('gz-total') ? el.closest('.gz-seat-top .gz-who') : null, wx = who ? who.getBoundingClientRect().left : 0;
    if (GZSTEADY && (el.classList.contains('gz-cap-score') || el.classList.contains('gz-total'))) lockCapScore(el, signed(n));   // 见 GZSTEADY ①
    /* 宽屏上对家那一块（头像 + 名字 + 累计分）是整块居中的：累计分从 0 变成 +100 宽出一截，头像和名字就一下子往左跳十来个像素。从原位滑过去（2026-12-27 刁钻测试第五十五轮） */
    const dx = who ? wx - who.getBoundingClientRect().left : 0;
    if (Math.abs(dx) > 1 && who.animate) who.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.3, 0, .2, 1)' });
    if (GZRL && seat >= 0) { if (el._rg) el.style.setProperty('--rs', 1); else rollFit(el, from, n); }   // 替身没放大：换回真的那个时也不许大一下再缩
    el.classList.add('is-rolling', n > from ? 'up' : 'down');
    if (GZGREEN) sign();
    const rg = GZRL && el._rg && !el._rg.home ? el._rg.el : null;
    if (rg) { rg.classList.toggle('neg', n < 0); rg.classList.toggle('pos', n > 0); rg.classList.add('is-on'); }
    el._roll = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / dur);
      if (t >= 1) { clearInterval(el._roll); settle(); return; }
      const e = 1 - Math.pow(1 - t, 3), v = Math.round(from + (n - from) * e);
      el.textContent = signed(v);
      if (rg) rg.textContent = el.textContent;
    }, 30);
  }

  /* ───── 座位：结构只建一次，之后只更新内容（飞牌动画要拿稳定的落点） ───── */

  // 头像外圈的倒计时环：轮到谁谁亮，环随时间收走
  const CLOCK_SVG = '<svg class="gz-clock" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="23" pathLength="100"/></svg>';
  // ?gzthink：明牌阶段还在想的人——外圈转的弧 + 头上「…」气泡（见 gongzhu.css「明牌：谁还在想」）
  const THINK_HTML = '<span class="gz-think" aria-hidden="true"><svg class="gz-think-ring" viewBox="0 0 50 50"><circle cx="25" cy="25" r="23" pathLength="100"/></svg>' +
    '<span class="gz-think-bub"><i></i><i></i><i></i></span></span>';

  const HOLD_HTML = '<div class="gz-hold"><span class="gz-backs" aria-hidden="true"></span><span class="gz-shown"></span></div>';
  const GZOFF = new URLSearchParams(location.search).get('gzoff') !== '0';   // 2026-12-17 用户说上线：两局之间点头像能收回托管，?gzoff=0 回旧
  const GZSEAT = new URLSearchParams(location.search).get('gzseat') !== '0';   // 2026-12-15 修：重建座位时清掉联机留下的托管小标
  function buildSeats() {
    els.seats.forEach((el, s) => {
      el.innerHTML =
        '<div class="gz-who"><span class="gz-avatar"><span class="gz-av-face" data-v="' + esc(AVATARS[s]) + '">' + faceHtml(AVATARS[s]) + '</span>' + CLOCK_SVG + (GZTHINK && s > 0 ? THINK_HTML : '') +
        (OPEN_TABLE && s > 0 ? '<span class="gz-count gz-num" aria-hidden="true"></span>' + HOLD_HTML : '') + '</span>' +
        '<span class="gz-name-line"><span class="gz-name">' + esc(NAMES[s]) + '</span><span class="gz-total gz-num"></span>' +
        (s > 0 && !online && soloBots() ? '<span class="gz-tag is-dir">' + SOLO_DIRS[s] + '</span>' : '') +
        (s === 0 && !online && soloBots() && MENU_PV.me === 'me-a' ? '<span class="gz-tag is-dir is-me">我</span>' : '') + '</span></div>' +
        (s === 0 || OPEN_TABLE ? '' : HOLD_HTML) +   // 原版牌桌（g）：牌背那一行不占位，吃牌区紧跟在分数下面；亮着的牌挂在头像左边
        '<div class="gz-caps"></div>';
      el.setAttribute('aria-label', NAMES[s]);
      // 2026-12-15 用户：联机里有人被托管、退出房间进单机后，同一座位的机器人还挂着托管小标——
      // 座位节点是复用的，innerHTML 重建不会摘掉联机时 renderOnlineBadges 加在座位上的 is-auto。重建时按本机状态重新定（?gzseat=0 回旧）
      if (GZSEAT) el.classList.toggle('is-auto', !online && s === 0 && autopilot);
    });
    fitSoon();
  }
  /* 牌多大是打开网页时量的，那时四家还是空位、比坐满了矮：窗口矮的（安卓分屏、电脑矮窗口）一开局就把手牌底下挤出屏幕。
   * 坐好以后看一眼，放不下才重量（2026-12-26 刁钻测试第四轮） */
  let fitRaf = 0;
  function fitSoon(tight) {
    cancelAnimationFrame(fitRaf);
    fitRaf = requestAnimationFrame(() => {
      if (coverOn || !match || typing()) return;
      spare(!tight);
      const ok = tableFits();
      spare(false);
      if (ok && !tutSmall()) return;
      solveSize(true, tight); renderHand(); refitCaps();
      if (els.mask.hidden && !tableFits() && handCut()) showFitHint(true);
    });
  }

  /* 一轮刚打满、分牌还没飞到：规则引擎已经记进了赢家的吃牌，界面先别画（显示层 ov.trick.hold），等飞过去时再「划开插入」 */

  function renderSeat(s, incoming, slide) {
    const r = match.round;
    const el = els.seats[s];
    const tot = el.querySelector('.gz-total');
    rollNumber(tot, match.totals[s]);
    tot.classList.toggle('neg', match.totals[s] < 0);
    tot.classList.toggle('pos', GZGREEN && match.totals[s] > 0);
    const backs = el.querySelector('.gz-backs');
    if (backs) {
      const left = ov.deal ? ov.deal.have[s] : r ? r.hands[s].length : 0;
      if (backs.childElementCount !== left) backs.innerHTML = '<span class="gz-back"></span>'.repeat(left);
      const cnt = el.querySelector('.gz-count');
      if (cnt && cnt.textContent !== String(left || '')) cnt.textContent = left || '';
    }
    // 别家亮出、还在手里的牌：牌背旁边摊开给大家看
    const shown = el.querySelector('.gz-shown');
    if (shown) {
      const want = r ? r.exposed.filter(([c, o]) => o === s && r.hands[s].includes(c)).map(([c]) => c) : [];
      const have = [...shown.children].map((x) => +x.dataset.card);
      if (want.join() !== have.join()) {
        shown.innerHTML = '';
        for (const c of want) {
          const m = buildCard(c);
          m.classList.add('gz-mini', 'is-exposed');
          shown.appendChild(m);
        }
      }
    }
    const caps = r ? r.captured[s].filter((c) => !heldCap(c)) : [];
    const had = !!el.querySelector('.gz-cap-score');
    renderCaps(el.querySelector('.gz-caps'), caps, incoming, null, slide);
    seatDbl(s, dblScore(s), !had || !caps.length);   // 三叶草枯 / 绿；新一局、刚进牌桌直接换，不演
    el.classList.toggle('is-turn', turnSeat() === s);
  }

  /* 现在轮到谁：亮牌环节是正在决定亮不亮的人，打牌时是该出牌的人 */
  function turnSeat() {
    const r = match.round;
    if (!r || R.isRoundOver(r)) return -1;
    // 亮牌阶段：只有我自己（手里有可亮牌、还没决定时）亮起，别家一律不显示
    if (match.exposing.length || (GZLEAD && match.preplay)) return match.exposing.includes(0) && !busy ? 0 : -1;
    return r.turn;
  }
  /* 2026-12-12 用户：联机里我表完明牌、别家还在想时，拿♠2 的那家头像已经亮红（轮到他出），等于提前露了谁先出。
   * 联机从发牌到明牌亮出来（expose 事件 / 快照进 playing）之间记 match.preplay，这段里谁都不亮。?gzlead=0 回旧 */
  const GZLEAD = new URLSearchParams(location.search).get('gzlead') !== '0';
  function exposingMe() { return !!(match.round && match.exposing.includes(0)); }
  /* 追加明牌（2026-12-07 用户）：明牌阶段里按了「明牌」、手里还有能明的牌，就先不结束——这几张定了（ov.held，收不回），
   * 还能接着点别的再明；点「好了」或到点才算表完。单机存在 match.exHeld（暂停回来不丢），联机以服务器下发的 expose.held 为准 */
  function exposeLeft(held) { const h = match.round ? match.round.hands[0] : []; return R.EXPOSABLE.filter((c) => h.includes(c) && !held.includes(c)); }
  /* 2026-12-08 用户改主意：明牌只有一次机会——点了「明牌」就撤掉两颗键，不能再追加（免得「好了」让人糊涂）。?gzonce=0 回追加明牌那版。
   * 服务器照旧认不带 more 的「一次定」，不用改 */
  const GZONCE = new URLSearchParams(location.search).get('gzonce') !== '0';
  function canExposeMore(held) { return !GZONCE && held.length > 0 && exposeLeft(held).length > 0 && !match.tutorial && !AUTO && !autopilot; }
  function myLegal(r) {
    const g = match.tutorial && tut ? (tut.adv ? TADV().guide(r) : -1) : -1;
    return g >= 0 ? [g] : R.legalFor(r, 0);
  }

  /* 明了 ♥A（这一局红桃全部翻倍）：牌桌上所有红桃都垫一层淡红底（见 gongzhu.css「明牌牌面」）。
   * 打牌时看这一局的明牌；一局结束、结算页还开着时看刚结束那局的。 */
  // 我点选了 ♥A、或已经明出去还在等别家 / 服务器：先按明了算，和 ♥A 自己的明牌底色同一刻变
  function syncHeartsX2() {
    const r = match && match.round;
    const ex = r ? r.exposed.map((e) => e[0]).concat(ov.held, exposingMe() ? exposePick : [])
      : (match && match.last && match.last.ctx && match.last.ctx.exposed) || [];
    els.app.classList.toggle('is-hx2', ex.includes(R.HEART_ACE));
  }

  function renderSeats() {
    syncSocialUi();
    syncHeartsX2();
    for (let s = 0; s < 4; s++) renderSeat(s);
    if (rimPv) rimPv.sync();
    if (TM) TM.table({ app: els.app, seats: els.seats, bar: els.roundNo.closest('.gz-topleft'), match: () => match, scores: showScores });
    renderRoundNo();
  }
  function renderRoundNo() {
    if (match.online && match.lobby) return;
    els.roundNo.textContent = match.tutorial ? (match.adv ? '明牌教程' : '新手教程') : '第 ' + (notBegun() ? 1 : match.roundNo) + (match.team && match.team.n ? ' / ' + match.team.n : match.econ && match.econ.n && mePv && mePv.econ ? ' / ' + match.econ.n : match.rules.end === 'rounds10' ? ' / 10' : '') + ' 局';
  }

  /* 这一轮打什么花色：首家出牌后，桌子正中淡淡浮出一个大花色（压在牌下面），一轮结束放特效 / 收牌前就淡掉，
   * 不跟着牌一起收走——它不是牌，收进头像反倒像被谁吃了。 */
  // 四种花色字形的「墨量」差得很多（同字号下 ♥ 的面积约是 ♠ 的 3.9 倍，♦ 2.4 倍，♣ 1.2 倍），重心也高低不一：
  // 按实测墨量把面积拉齐、按墨的重心挪回正中——四个花色看起来一样大、都在桌子正中。[缩放, 下移 em]
  const LEAD_FIT = { 0: [1.3, 0.068], 1: [0.664, 0.067], 2: [0.836, 0.002], 3: [1.185, 0.072] };
  function showLead(suit) {
    let el = els.center.querySelector('.gz-lead');
    if (!el) { el = document.createElement('div'); el.className = 'gz-lead'; el.setAttribute('aria-hidden', 'true'); els.center.prepend(el); }
    if (suit < 0) { el.classList.remove('on'); return; }
    if (el.dataset.suit !== String(suit)) {
      // 换花色：先瞬间藏起来再浮出，不让上一轮的花色变形成这一轮的
      el.classList.remove('on');
      el.dataset.suit = suit;
      el.classList.toggle('red', suit === 1 || suit === 2);
      el.innerHTML = suitSVG(suit);
      el.style.setProperty('--ls', LEAD_FIT[suit][0]);
      el.style.setProperty('--ldy', LEAD_FIT[suit][1] + 'em');
      void el.offsetWidth;
    }
    el.classList.add('on');
  }

  // ?gzteach=b（2026-12-22 用户）：教程讲到「这一轮是什么花色」、等我跟牌时，中间的大花色一明一暗地呼吸
  function leadHot(on) {
    const el = els.center.querySelector('.gz-lead');
    if (el) el.classList.toggle('is-hot', on && el.classList.contains('on'));
  }

  // 现在桌上摆着的牌（一轮刚打满、还没收走的也算）
  function tablePlays() {
    const r = match.round, t = liveTrick();
    return t ? (t.onTable ? t.done.plays : []) : r ? r.trick : [];
  }

  /* plays 缺省为当前墩；一墩刚打完时 r.trick 已清空，传入完成的那一墩继续展示 */
  function renderTrick(plays, enteringSeat) {
    const r = match.round;
    els.slots.forEach((slot) => { slot.innerHTML = ''; });
    const t = liveTrick();
    const fromOv = !plays && !!t;
    plays = plays || (pastAt >= 0 ? past[pastAt].plays : tablePlays());   // 教程里正往回翻着：重画也画当时桌上的牌
    showLead(plays.length && (!fromOv || t.lead) ? R.suitOf(plays[0].card) : -1);
    setFxing(!!(t && t.fxing));
    if (plays.length < 2) spreadTrick();
    if (!plays.length) return;
    const lead = R.suitOf(plays[0].card);
    let top = plays[0];
    for (const p of plays) if (R.suitOf(p.card) === lead && R.rankOf(p.card) > R.rankOf(top.card)) top = p;
    plays.forEach((p) => {
      const card = tableCard(p.card);
      if (isExposedCard(p.card)) card.classList.add('is-exposed');   // 明出来的牌打到桌上也还是明牌的样子（变压器 ×4）
      if (p === top && plays.length > 1) card.classList.add('is-top');
      if (landing.has(p.card)) card.classList.add('gz-landing');   // 出牌预览：还在飞的那张先占位不显示
      else if (p.seat === enteringSeat) card.classList.add('in');
      els.slots[p.seat].appendChild(card);
    });
  }

  const HAND_SCALE = { s: 0.88, m: 1, l: 1.15 };
  const handScale = () => (GZCOVER && HAND_SCALE[settings.handSize]) || 1;
  let noExpT = 0;
  /* 「出牌 / 明牌 / 不明牌」跟着这一局走：换了一局、换了一桌（进出教程、新开一盘、进房间），上一副样子当场收起，不走淡出。
   * 原来只是照平常那样淡掉，于是新的一局刚露面时，上一局（或页面刚打开时）留下的键会先亮一下再消失（2026-12-22 用户） */
  let bandOf;
  function bandFor(r) {
    const key = !r ? null : match.online ? 'o' + (online && online.st ? online.st.code : '') + ':' + match.roundNo : r;
    if (key === bandOf) return;
    bandOf = key;
    if (!GZBTN) return;
    clearTimeout(noExpT);
    els.play.style.transition = 'none';
    els.play.classList.add('is-away');
    els.play.classList.remove('gz-exp-none', 'is-suggest');
    els.play.hidden = false; els.play.disabled = true; els.play.textContent = '出牌';
    els.noExpose.classList.remove('is-away');
    els.noExpose.hidden = true;
    if (GZPLAY.exp) expBand(false, false);
    void els.play.offsetWidth;
    els.play.style.transition = '';
  }
  let handOf = null;   // 手牌区现在画的是哪一局
  const faceKey = () => (match && match.tutorial ? 't' : '') + (document.documentElement.dataset.gzcf || '');   // 牌面换了才重画那张牌，见 tableCard
  function handCard(c, fk) {
    const el = tableCard(c);
    el._fk = fk;
    el.setAttribute('role', 'option');
    el.setAttribute('aria-label', cardName(c));
    el.addEventListener('click', (e) => { if (!e.gzTook) onCardTap(c, el); });
    el.addEventListener('animationend', (e) => { if (e.target === el) el.classList.remove('nope'); });   // 抖完就摘掉，不然收起牌桌再回来会又抖一遍
    return el;
  }
  // 这张牌的位置挪了：从现在看得见的地方滑过去。正滑着又挪，接着滑；位置没变的不碰它
  function slideCard(el, dx) {
    const a = el._slide, go = a && a.playState === 'running' ? parseFloat(getComputedStyle(el).translate) || 0 : 0;
    if (a) a.cancel();
    el._slide = dx ? el.animate([{ translate: (dx + go).toFixed(1) + 'px 0px' }, { translate: '0px 0px' }], { duration: 240, easing: 'cubic-bezier(.25, .8, .35, 1)' }) : null;
  }
  function renderHand() {
    const r = match.round;
    bandFor(r);
    // 同一局里手牌留着原来的节点，只改位置 / 明暗 / 抬没抬：整排重画在慢手机上一次要卡 0.1–0.2 秒（带画的牌面更久），正在动的牌也会从头再动一遍
    const keep = GZTAP && r && r === handOf && !watching() && !GZPLAY.fly;
    handOf = r;
    let was = !keep && (GZPLAY.fly || GZSLIDE) && !ov.deal ? handRects() : null;   // 出牌预览：记下每张牌现在在哪，重画后从原处滑过去（FLIP）
    if (!keep) els.hand.innerHTML = '';
    if (!r) { els.play.disabled = true; if (GZBTN) els.play.classList.add('is-away'); return; }
    if (watching()) { renderWatchHand(r); return; }
    const hold = ov.deal && DEAL_B ? ov.deal : null;   // 发牌预览 b：整手牌的位置先留好，没到手的先藏着
    const hand = ov.deal && !hold ? r.hands[0].filter((c) => ov.deal.mine.includes(c)) : r.hands[0].slice();
    R.sortHand(hand);
    const exposing = exposingMe() && !busy;
    const myTurn = !exposing && !match.exposing.length && !R.isRoundOver(r) && r.turn === 0 && !busy;
    // 亮牌环节：能亮的那几张亮着，点一下盖印 / 再点取消
    const legal = exposing ? R.EXPOSABLE.filter((c) => hand.includes(c) && !ov.held.includes(c)) : myTurn ? myLegal(r) : hand;
    // 手牌大小（?gzcover=b 的设置里：小 / 中 / 大）：只放大缩小我自己的手牌，牌桌其它不动；挤不下就叠得更紧
    const u = (parseFloat(getComputedStyle(els.app).getPropertyValue('--u')) || 56) * handScale();
    const hu = u.toFixed(1) + 'px';
    if (els.hand.style.getPropertyValue('--hu') !== hu) els.hand.style.setProperty('--hu', hu);   // 一样也写一遍的话，整手牌的样式都要重算
    const W = els.hand.clientWidth;
    let slide = keep && GZSLIDE && !ov.deal && CAN_TRANSLATE && !reduceMotion();
    if (GZSLIDE && !GZPLAY.fly) { if (Math.abs(W - slideW) > 0.5 || Math.abs(u - slideU) > 0.05) { was = null; slide = false; } slideW = W; slideU = u; }
    const n = hand.length;
    let gaps = 0;
    for (let i = 1; i < n; i++) if (R.suitOf(hand[i]) !== R.suitOf(hand[i - 1])) gaps++;
    const gapW = u * 0.22;
    const step = n > 1 ? Math.min(u * 0.62, (W - u - gaps * gapW) / (n - 1)) : 0;
    const total = u + step * (n - 1) + gaps * gapW;
    let x = Math.max(0, (W - total) / 2);
    els.hand.classList.toggle('my-turn', myTurn || exposing);
    if (GZTEACH) els.hand.classList.toggle('is-quiz', quizOn());
    // 只剩一张能出（比如开局的 ♠2）就直接替我选好
    if ((GZPLAY.one || GZTAP) && myTurn && selected >= 0 && !legal.includes(selected)) selected = -1;   // 先选好的那张轮到我时不能出：放下
    // 已经领出了花色，先抬着的那张不能跟：当场放下（不等轮到我那一刻才忽然掉下去）
    if (GZTAP && !match.tutorial && !exposing && selected >= 0 && r.trick.length && r.turn !== 0 && !R.legalFor(r, 0).includes(selected)) selected = -1;
    const mine = !match.exposing.length && !R.isRoundOver(r) && r.turn === 0;   // 上家的牌一落桌就算轮到我，不等收完
    if (mine && !wasMine) turnAt = performance.now();
    wasMine = mine;
    if (myTurn && legal.length === 1 && selected < 0 && !(GZPLAY.one && one.noSel === turnKey())) selected = legal[0];
    const fk = faceKey(), old = new Map();
    let at = null, dblNew = false;
    [...els.hand.children].forEach((el) => {
      const c = el._fk === fk && el.dataset.card !== undefined ? +el.dataset.card : -1;
      if (hand.includes(c)) old.set(c, el); else el.remove();
    });
    hand.forEach((c, i) => {
      if (i > 0 && R.suitOf(c) !== R.suitOf(hand[i - 1])) x += gapW;
      const el = old.get(c) || handCard(c, fk);
      if (c === R.DOUBLER && !old.has(c)) dblNew = true;
      const lx = x.toFixed(1);
      if (el._x !== lx) {
        if (el._x !== undefined) slideCard(el, slide ? el._x - lx : 0);
        el._x = lx;
        el.style.left = lx + 'px';
      }
      if (el.style.zIndex !== String(i + 1)) el.style.zIndex = String(i + 1);
      const mark = (k, on) => el.classList.toggle(k, !!on);
      const bad = (myTurn || exposing) && !legal.includes(c) && !(exposing && ov.held.includes(c));
      mark('is-illegal', bad);
      if (bad) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
      mark('is-exposed', isExposedCard(c) || (exposing && exposePick.includes(c)) || ov.held.includes(c));
      mark('is-suggest', c === suggestCard && myTurn || (exposing && quizOn() && legal.includes(c) && !exposePick.includes(c)));
      const up = exposing ? exposePick.includes(c) : c === selected;
      mark('selected', up);
      if (up) el.setAttribute('aria-selected', 'true'); else el.removeAttribute('aria-selected');
      mark('is-queued', up && isQueued(c));
      el.style.visibility = hold && !hold.mine.includes(c) ? 'hidden' : '';
      const next = at ? at.nextSibling : els.hand.firstChild;
      if (el !== next) els.hand.insertBefore(el, next);
      at = el;
      x += step;
    });
    syncHeartsX2();
    if (dblNew || !keep) dblResume(0);   // 牌还是原来那张：正演着的变色接着演，不用重来
    if (was) flipHand(was);
    // 出牌键乙：明牌一结束两颗键一起原地淡出——先把「不明牌」藏掉的话，「明牌」会先跳到正中再淡掉，看着闪一下
    const away = !!GZBTN && !(myTurn || exposing);
    const noExpWas = !els.noExpose.hidden && !els.noExpose.classList.contains('is-away');
    if (!exposing && noExpWas && away) {
      els.noExpose.classList.add('is-away');
      clearTimeout(noExpT);
      // 手机卡的时候动画会晚开始：看着真淡没了才撤（撤早了「明牌」会带着残影跳到正中），最多多等半秒
      const gone = (n) => {
        if (n && (+getComputedStyle(els.noExpose).opacity > 0.02 || +getComputedStyle(els.play).opacity > 0.02)) { noExpT = setTimeout(gone, 40, n - 1); return; }
        els.noExpose.hidden = true; els.noExpose.classList.remove('is-away');
      };
      noExpT = setTimeout(gone, 220, 12);
    } else if (!(away && els.noExpose.classList.contains('is-away'))) {   // 正在淡出就让它淡完
      clearTimeout(noExpT);
      if (!away && els.noExpose.classList.contains('is-away') && !els.noExpose.hidden) {
        // 还没淡完就轮到我了：旧的当场收掉，「出牌」在它自己的位置（见 nameFit）从头淡入，不从让开的位置半透明地跳过来
        els.play.style.transition = 'none';
        els.noExpose.hidden = true; els.play.parentElement.style.translate = '';
        if (GZNAME) nameFit();
        void els.play.offsetWidth;
        els.play.style.transition = '';
      }
      els.noExpose.classList.remove('is-away');
      els.noExpose.hidden = !exposing || (!!match.tutorial && !quizOn());   // 进阶教程里这一步要明牌（「该不该明」那三题两颗键都要）
    }
    const more = exposing && ov.held.length > 0;   // 已经明了几张、还能追加：「不明牌」变「好了」
    if (exposing) els.noExpose.textContent = more ? '好了' : '不明牌';
    if (!exposing) hideExposeTip();
    const askAll = exposing && GZTHINK === 'b';   // ?gzthink=b：没牌可明也出两颗键，「明牌」灰着
    // 出牌键乙：不轮到我时淡出。淡出那 0.18 秒里字和样子都别动——否则明牌一结束，「明牌」当场变成「出牌」再淡掉，看着像闪了一下「出牌」
    if (GZTHINK && !away) els.play.classList.toggle('gz-exp-none', askAll && !legal.length);
    if (GZPLAY.exp) expBand(exposing, legal.length > 0 || askAll);
    if (GZBTN) els.play.classList.toggle('is-away', !(myTurn || exposing));
    if (exposing && GZPLAY.exp) { els.play.textContent = '明牌'; els.play.disabled = !exposePick.length; els.play.hidden = !legal.length && !askAll; return; }
    if (exposing) {
      // 两个键分开：「不明牌」（明过之后叫「好了」）随时能点；「明牌」要先在手牌里点选（再点一下取消）。
      // 2026-12-07 用户：这个键始终只写「明牌」，不带张数、不写「再明」
      els.play.textContent = '明牌';
      els.play.disabled = !exposePick.length;
      els.play.hidden = !legal.length && !askAll;   // 手里没有能明的牌（联机也要表个态）：只留「不明牌」（?gzthink=b 留着灰的「明牌」）
      return;
    }
    if (away) { if (GZPLAY.one) oneHook(r, myTurn, legal, hand.length); return; }   // 见上：淡出时保持原样，下次轮到我再换成「出牌」
    els.play.hidden = false;
    if (els.play.textContent !== '出牌') els.play.textContent = '出牌';
    els.play.disabled = !(myTurn && selected >= 0 && legal.includes(selected));
    if (GZPLAY.one) oneHook(r, myTurn, legal, hand.length);
  }

  /* 观战：下面这一家的手牌只画牌背（亮出来的牌照常翻开），和别家一样只看得到张数 */
  function renderWatchHand(r) {
    const known = r.hands[0].filter((c) => c !== HIDDEN);
    R.sortHand(known);
    const cards = known.concat(r.hands[0].filter((c) => c === HIDDEN));
    const u = parseFloat(getComputedStyle(els.app).getPropertyValue('--u')) || 56;
    const W = els.hand.clientWidth;
    const n = cards.length;
    const step = n > 1 ? Math.min(u * 0.62, (W - u) / (n - 1)) : 0;
    let x = Math.max(0, (W - (u + step * (n - 1))) / 2);
    els.hand.classList.remove('my-turn');
    cards.forEach((c, i) => {
      let el;
      if (c === HIDDEN) { el = document.createElement('span'); el.className = 'gz-card gz-card-back'; }
      else { el = tableCard(c); if (isExposedCard(c)) el.classList.add('is-exposed'); }
      el.style.left = x.toFixed(1) + 'px';
      el.style.zIndex = String(i + 1);
      el.setAttribute('aria-hidden', 'true');
      els.hand.appendChild(el);
      x += step;
    });
    syncHeartsX2();
    dblResume(0);
    els.noExpose.hidden = true;
    els.play.disabled = true;
  }

  function renderAll() { renderSeats(); renderTrick(); renderHand(); }

  /* ───── 流程 ───── */

  function startRound() {
    payFeeDue();
    match.roundNo++;
    if (!match.tutorial && !match.demo) { workerOk = true; warmAi(botTiers(), !!match.team); }   // 机器人的文件上回没下成（断过一下网）：每局开头再试一次，别到关掉页面为止都跟笨一档的打（2026-12-26 刁钻测试第二十九轮）
    const rng = R.makeRng((match.seed + match.roundNo * 7919) >>> 0);
    let hands = R.deal(rng);
    if (showing) ({ hands, plays: showing.plays } = showPick(match.rules, false, match.pigTaker));
    const st = R.roundStart(match.rules, hands, match.roundNo === 1, match.pigTaker);
    match.round = R.createRound(hands, st.leader, st.mustLead, match.rules);
    if (HL && soloBots() && !AUTO) HL.start(match, match.round, [null, seatTier(1), seatTier(2), seatTier(3)]); else match.hl = null;
    // 亮牌：手里有可亮牌的人同时决定，最后一起亮出（不再一家一家轮着问——谁头上转倒计时就等于告诉大家他有特殊牌）
    match.subs = [];
    match.exHeld = null; match.exMine = null; match.exMe = false;   // exMe：明不明是我自己点的（托管 / 到点的不算），复盘看明牌要用
    if (GZTHINK) { think.t.forEach(clearTimeout); think.ends = [0, 0, 0, 0]; setThinking([]); }
    match.exposing = match.rules.expose
      ? [0, 1, 2, 3].filter((s) => R.EXPOSABLE.some((c) => hands[s].includes(c)) || (s === 0 && GZTHINK === 'b' && !match.tutorial))   // ?gzthink=b：没牌可明也问我
      : [];
    selected = -1;
    exposePick = [];
    ov.held = [];
    save();
    if (DEAL_FX && !match.tutorial) { dealIntro().then(guard(() => step())); return; }
    renderAll();
    snd('deal');
    schedule(step, 450);
  }

  /* ───── 开局发牌动画（2026-11-12，照百变小咪的做法；用户试了甲乙丙三种洗法，选定乙「鸽尾洗」）─────
   * 牌堆是真的一摞：52 张每张一层奶油色纸边（位置带一点点随机偏差，看着是手码的），最上面一张牌背；影子长在最底下那层上。
   * 落下后鸽尾洗：整摞分成左右两半（各带各的厚度和影子）往两边一掰，两边交替往中间落、中间那摞一层层长高，拍齐。
   * 然后从下家开始一圈圈发，拿一张牌堆就真少一层：别家的飞到头像（头像旁的牌背一张张多起来），
   * 我的飞进手里（落地就翻开、按花色排好）。点一下桌面直接发完。?gzdeal=0 关掉（排查用），?fxdemo=deal 循环看。 */
  const DEAL_FX = new URLSearchParams(location.search).get('gzdeal') !== '0';
  /* 发给我的那几张（2026-12-05 照百变小咪做，12-07 用户看过截图同意上线，设为默认；?gzdeal=a 回到原来的）：手牌 13 个位置一开始就按排好的顺序留着（空着），
   * 发给我的牌半路翻成正面、各自落到自己的位置上方，再滑进去——不再是牌背飞到手牌正中、整手牌每落一张就重排一次。 */
  const DEAL_B = new URLSearchParams(location.search).get('gzdeal') !== 'a';
  // 发牌中的显示记在 ov.deal：{ have: 每家已经到手几张, mine: 我已经到手的牌, skip }

  /* 一摞牌（发牌 / 洗牌用）：fixed 定位在 (x, y) 为中心，n 张就 n 层纸边 + 顶上一张牌背；整摞是一个元素，挪它就连厚度带影子一起挪 */
  const PILE_EDGES = ['#f7f0e1', '#efe6d3', '#f3ebda', '#e8ddc7'];
  const pileJit = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  function makePile(x, y, w, h, n) {
    const el = document.createElement('span');
    el.className = 'gz-pile';
    el.style.cssText = 'left:' + (x - w / 2) + 'px;top:' + (y - h / 2) + 'px;width:' + w + 'px;height:' + h + 'px';
    el.innerHTML = '<b class="gz-pile-top"></b>';
    el._w = w;
    els.app.appendChild(el);
    setPile(el, n);
    return el;
  }
  const pileStep = (w) => w * 0.0102;   // 每张牌多高（同百变小咪「乙」：笔直往上叠）
  function setPile(el, n) {
    const w = el._w, top = el.lastElementChild;
    let sheets = el.querySelectorAll('.gz-sheet');
    const want = Math.max(0, n - 1);
    for (let i = sheets.length - 1; i >= want; i--) sheets[i].remove();
    for (let i = sheets.length; i < want; i++) {
      const d = document.createElement('i');
      d.className = 'gz-sheet' + (i === 0 ? ' is-floor' : '');
      d.style.background = PILE_EDGES[Math.floor(pileJit(i, 1) * PILE_EDGES.length)];
      d.style.transform = 'translate(' + ((pileJit(i, 2) - 0.5) * 0.019 * w).toFixed(2) + 'px,' + (-i * pileStep(w)).toFixed(2) + 'px) rotate(' + ((pileJit(i, 3) - 0.5) * 0.9).toFixed(2) + 'deg)';
      el.insertBefore(d, top);
    }
    el._n = n;
    top.hidden = !n;
    top.classList.toggle('is-floor', n === 1);
    top.style.transform = 'translateY(' + (-Math.max(0, n - 1) * pileStep(w)).toFixed(2) + 'px)';
  }
  // 一摞顶上那张牌在屏幕上的中心
  // （按整摞的框算、再往上抬它的厚度：空摞的顶牌是藏着的，量不到位置）
  function pileTop(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 - Math.max(0, (el._n || 0) - 1) * pileStep(el._w) }; }

  async function dealIntro() {
    const r = match.round;
    if (!r) return;
    const my = token;
    const D = ov.deal = { have: [0, 0, 0, 0], mine: [], skip: false };
    const alive = () => my === token && ov.deal === D && !D.skip;
    const done = () => { if (ov.deal === D) ov.deal = null; };
    busy = true;
    renderAll();
    const reduce = reduceMotion();
    const cs = getComputedStyle(els.app);
    const u = parseFloat(cs.getPropertyValue('--u')) || 56, h = parseFloat(cs.getPropertyValue('--h')) || u * 1.4;
    const c = els.center.getBoundingClientRect();
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    const w = u * 0.86, hh = h * 0.86;
    const total = r.hands.reduce((a, x) => a + x.length, 0);
    const sleep = (ms) => new Promise((res) => setTimeout(res, reduce ? 0 : ms));
    // 等动画放完，最多比它该放的时间多等两秒：万一浏览器一直不报「放完」，牌照样发下去，不会整局停在发牌（2026-12-26 刁钻测试第二十三轮）
    const told = (a, ms) => Promise.race([a.finished, new Promise((res) => setTimeout(res, ms + 2000))]);
    const anim = (el, kf, o) => told(el.animate(kf, o), o.duration).catch(() => {});
    const own = [];   // 这一次发牌自己摆的牌堆 / 飞的牌：收尾只拿掉自己的（2026-12-22 边界排查：发牌中点「重开」，旧的收尾会把新一局的牌堆也删掉）
    const keep = (el) => { own.push(el); return el; };
    const mkBack = () => { const el = keep(document.createElement('span')); el.className = 'gz-deal-card'; el.style.cssText = 'left:0;top:0;width:' + w + 'px;height:' + hh + 'px'; els.app.appendChild(el); return el; };
    const at = (p, extra) => 'translate(' + (p.x - w / 2).toFixed(1) + 'px,' + (p.y - hh / 2).toFixed(1) + 'px)' + (extra || '');
    const deck = keep(makePile(cx, cy, w, hh, total));
    const cleanup = () => own.forEach((x) => x.remove());
    if (!reduce) {
      // 牌堆落下
      await anim(deck, [{ transform: 'translateY(-50px) scale(1.15)', opacity: 0 }, { transform: 'translateY(3px) scale(.98)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,.7,.4,1)' });
      if (alive()) await shuffleRiffle();
    }
    // 鸽尾洗——整摞分成左右两半（各带各的厚度和影子）往两边一掰，两边交替往中间落，中间那摞一层层长高，最后拍齐
    async function shuffleRiffle() {
      const half = Math.ceil(total / 2), dx = w * 0.66;
      const L = keep(makePile(cx, cy, w, hh, half)), Rt = keep(makePile(cx, cy, w, hh, total - half));
      deck.style.visibility = 'hidden';
      setPile(deck, 0);
      snd('deal');
      await Promise.all([
        anim(L, [{ transform: 'none' }, { transform: 'translate(' + (-dx) + 'px,4px) rotate(-9deg)' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }),
        anim(Rt, [{ transform: 'none' }, { transform: 'translate(' + dx + 'px,4px) rotate(9deg)' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }),
      ]);
      deck.style.visibility = '';
      const drops = [];
      let k = 0;
      while ((L._n || Rt._n) && alive()) {
        const src = (k % 2 === 0 && L._n) || !Rt._n ? L : Rt, take = Math.min(src._n, 1 + (k % 3 === 1 ? 1 : 0) + (pileJit(k, 5) > 0.6 ? 1 : 0));
        const from = pileTop(src);
        setPile(src, src._n - take);
        const fl = mkBack(), land = pileTop(deck), tilt = src === L ? -9 : 9;
        if (k % 3 === 0) snd('deal');
        drops.push(anim(fl, [
          { transform: at(from, ' rotate(' + tilt + 'deg)') },
          { transform: at({ x: (from.x + land.x) / 2, y: Math.min(from.y, land.y) - hh * 0.12 }, ' rotate(' + (tilt / 2) + 'deg)'), offset: 0.5 },
          { transform: at({ x: land.x, y: land.y - take * pileStep(w) }) },
        ], { duration: 150, easing: 'ease-in', fill: 'forwards' }).then(() => { fl.remove(); setPile(deck, deck._n + take); }));
        k++;
        await sleep(34);
      }
      await Promise.all(drops);
      L.remove(); Rt.remove();
      setPile(deck, total);
      snd('deal');
      await anim(deck, [{ transform: 'scaleX(1.05) translateY(-2px)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
    }
    if (!(my === token && ov.deal === D)) { cleanup(); done(); return; }
    const target = (s) => {
      if (s === 0) { const hr = els.hand.getBoundingClientRect(); return { x: hr.left + hr.width / 2, y: hr.top + hr.height / 2 }; }
      const av = els.seats[s].querySelector('.gz-avatar').getBoundingClientRect();
      return { x: av.left + av.width / 2, y: av.top + av.height / 2 };
    };
    const order = [];   // 一圈一圈：下家、对家、上家、我；续局时手里可能已经不足 13 张
    /* 发给我的一律照手牌从左到右的顺序发，不管这手牌存的是什么顺序（教程的牌是手写的，方块写在草花前面，2026-12-22 用户看到先发方块、最后才补草花）。
     * 从左到右发，在飞的那张永远在最右边，就不会盖住它右边的牌 */
    const mine = R.sortHand(r.hands[0].slice());
    for (let k = 0; k < 13; k++) for (let d = 1; d <= 4; d++) { const s = d % 4; if (k < r.hands[s].length) order.push([s, s ? r.hands[s][k] : mine[k]]); }
    const flights = [];
    for (let i = 0; i < order.length; i++) {
      if (!alive()) break;
      const [s, card] = order[i];
      const land = () => { if (ov.deal !== D) return; if (s === 0) { D.mine.push(card); renderHand(); } else { D.have[s]++; renderSeat(s); } };
      if (reduce) { land(); continue; }
      const slot = DEAL_B && s === 0 ? els.hand.querySelector('.gz-card[data-card="' + card + '"]') : null;
      if (slot) {
        // 发给我的：从牌堆顶拿起、半路翻开，落在自己那个位置的上方；然后手牌里真的那张从那儿滑进去（插到右边压着它的牌后面）
        const from = pileTop(deck), sr = slot.getBoundingClientRect(), up = h * 0.34;
        const to = { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 - up };
        setPile(deck, deck._n - 1);
        const fl = keep(document.createElement('span'));
        fl.className = 'gz-deal-flip';
        fl.style.cssText = 'left:0;top:0;width:' + u + 'px;height:' + h + 'px';
        fl.innerHTML = '<span class="gz-deal-turn"><span class="gz-deal-card gz-deal-side"></span></span>';
        const face = tableCard(card);
        face.classList.add('gz-deal-side', 'gz-deal-front');
        fl.firstChild.appendChild(face);
        els.app.appendChild(fl);
        const P = (p, sc, rot) => 'translate(' + (p.x - u / 2).toFixed(1) + 'px,' + (p.y - h / 2).toFixed(1) + 'px) scale(' + sc + ') rotate(' + rot + 'deg)';
        const mid = { x: from.x + (to.x - from.x) * 0.5, y: Math.min(from.y, to.y) + (Math.abs(to.y - from.y)) * 0.38 - h * 0.3 };
        if (i % 2 === 0) snd('deal');
        fl.firstChild.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.22 }, { transform: 'rotateY(0deg)', offset: 0.62 }, { transform: 'rotateY(0deg)' }], { duration: 400, easing: 'ease-in-out', fill: 'forwards' });
        flights.push(told(fl.animate([
          { transform: P(from, 0.86, -8), easing: 'cubic-bezier(.3,.5,.5,1)' },
          { transform: P(mid, 0.98, -4), offset: 0.45, easing: 'cubic-bezier(.3,.3,.4,1)' },
          { transform: P(to, 1, 0) },
        ], { duration: 400, fill: 'forwards' }), 400).then(() => {
          fl.remove();
          if (ov.deal !== D) return;
          D.mine.push(card);
          const el = slot.isConnected ? slot : els.hand.querySelector('.gz-card[data-card="' + card + '"]');   // 发牌途中手牌重画过（联机来了新消息、转屏）：找现在的那张
          if (!el) return;
          el.style.visibility = '';
          el.animate([{ transform: 'translateY(' + (-up).toFixed(1) + 'px)' }, { transform: 'translateY(2px)', offset: 0.8 }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,.7,.4,1)' });
        }, () => fl.remove()));
        await sleep(38);
        continue;
      }
      const from = pileTop(deck), t = target(s);
      setPile(deck, deck._n - 1);
      const fl = mkBack();
      const rot = ((i * 37) % 30 - 15), sc = s === 0 ? 1 : 0.45;
      if (i % 2 === 0) snd('deal');
      // 拿起来先抬一点（离桌、变大一丁点），再落到那一家
      flights.push(told(fl.animate([
        { transform: at(from), opacity: 1 },
        { transform: at({ x: from.x + (t.x - from.x) * 0.35, y: from.y + (t.y - from.y) * 0.35 - hh * 0.18 }, ' rotate(' + (rot * 0.5) + 'deg) scale(' + (1.08 - (1 - sc) * 0.3).toFixed(3) + ')'), opacity: 1, offset: 0.35 },
        { transform: at(t, ' rotate(' + rot + 'deg) scale(' + sc + ')'), opacity: 1 },
      ], { duration: 280, easing: 'cubic-bezier(.3,.6,.35,1)', fill: 'forwards' }), 280).then(() => { fl.remove(); land(); }, () => fl.remove()));
      await sleep(38);
    }
    await Promise.all(flights);
    cleanup();
    done();
    if (my !== token) return;
    renderAll();
  }
  /* 2026-12-11 用户：关掉「发牌中点屏幕跳过」——动画本来就快，联机里有人跳有人不跳反而要干等。单机联机都关；?gzdskip=1 回旧版 */
  const DEAL_TAP_SKIP = new URLSearchParams(location.search).get('gzdskip') === '1';
  function skipDeal() { if (ov.deal) ov.deal.skip = true; }

  // 排着的回调都记账：清场时一把清掉（光换 token 只是让它们到点不干活）
  const fxTimers = new Set();
  function schedule(fn, ms) {
    const my = token;
    const id = setTimeout(() => { fxTimers.delete(id); if (my === token) fn(); }, ms);
    fxTimers.add(id);
    return id;
  }
  // 特效的善后（到点把放完的元素拿掉）：不认 token——拿掉一个已经放完的元素什么时候都无害；记账是为了清场时一起清
  function after(fn, ms) {
    const id = setTimeout(() => { fxTimers.delete(id); fn(); }, ms);
    fxTimers.add(id);
    return id;
  }

  /* 统一清场：重开 / 进出教程 / 联机重新同步 / 暂停都走这里。作废所有排着的回调、掐掉排在音频时钟上的音效、
   * 清空动画层（特效、飞着的牌、发牌的牌堆）、撤掉临时样式、放掉显示层；画面按状态重画由调用方接着做。
   * keepTrick（暂停）：这一轮没收完的那份显示留着，继续时从桌上四张牌重放特效和收牌（见 step） */
  function clearScene(keepTrick) {
    token++;
    fxTimers.forEach((id) => clearTimeout(id));
    fxTimers.clear();
    if (window.GongzhuAudio && window.GongzhuAudio.hush) window.GongzhuAudio.hush();
    fxLayers.forEach((l) => { l._gfx.clear(); if (l !== els.fx) fxLayers.delete(l); });
    els.fx.innerHTML = '';
    els.app.querySelectorAll('.gz-flyer, .gz-pile, .gz-deal-card, .gz-deal-flip, .gzw-ghost').forEach((x) => x.remove());
    if (GZRL) els.seats.forEach((el) => { const x = el.querySelector('.gz-cap-score'); if (x) dropRoller(x); });
    els.app.classList.remove('gzw-flying');   // 等人页进牌局那段动画半路被打断（见 lobbyFly）：出牌键那一排别一直藏着
    // 头像咽一下、分牌落进吃牌区这些挂在真元素上的动画：直接停在终点
    els.seats.forEach((el) => el.querySelectorAll('.gz-avatar, .gz-caps .gz-mini').forEach((x) => x.getAnimations().forEach((a) => a.cancel())));
    els.center.classList.remove('is-fxing', 'is-review'); keepTable(null); spreadTrick();
    els.slots.forEach(unlit);   // 见 takeDbl
    guideHide(false);
    landing.clear(); one.key = '';   // 出牌预览：在飞的牌、排着的自动出牌一起作废（飞的那张替身是 .gz-flyer，上面已经拿掉）
    els.app.querySelectorAll('.gz-landing').forEach((x) => x.classList.remove('gz-landing'));
    ov.deal = null;
    const t = keepTrick ? liveTrick() : null;
    if (t) Object.assign(t, { onTable: true, lead: true, fxing: false, replay: true });
    ov.trick = t;
  }
  // 桌上这一轮的牌调暗（特效正在桌心放）：跟着显示层走，清场 / 重画时不会残留
  function setFxing(on) {
    const t = liveTrick();
    if (t) t.fxing = on;
    els.center.classList.toggle('is-fxing', on);
    if (GZTUT_PV) {   // 教程预览：桌心放印章时实战引导先收起（不算看过），放完再补出来
      if (on) guideHide(false);
      else setTimeout(guideCheck, 0);
    }
  }
  // AI 结果是异步回来的：发请求时就记下 token，回来时已经重开 / 进了教程就丢掉
  function guard(fn) {
    const my = token;
    return (x) => { if (my === token) fn(x); };
  }

  function step() {
    if (match && match.online) { onlineStep(); return; }   // 联机：不跑 AI，按服务器发来的事件一条条播
    const r = match.round;
    if (!r) return;
    // 一轮结束的流程被暂停打断：四张牌摆回桌上，停一下，从头重放特效和收牌
    const rt = liveTrick();
    if (rt && rt.replay) { rt.replay = false; busy = true; renderAll(); schedule(settleTrick, pace().trickShow); return; }
    if (R.isRoundOver(r)) { schedule(showing ? showNext : finishRound, pace().roundEnd); return; }
    if (match.tutorial) { tutStep(); return; }
    guideCheck();
    if (match.exposing.length) { exposeStep(); return; }
    renderSeats();
    if (r.turn === 0 && !AUTO && !autopilot) { busy = false; renderHand(); if (showing) { showMine(); return; } if (playQueued()) return; startClock(0, onMyTimeout); dingMyTurn(); return; }
    busy = true;
    renderHand();
    const started = performance.now();
    const seat = r.turn;
    if (seat !== 0) startClock(seat, null);
    (showing ? Promise.resolve(showCard(r)) : chooseAi(r, seat, seat === 0 ? takeoverTier(botTiers()) : seatTier(seat))).then(guard((card) => {
      const wait = Math.max(0, pace().aiMin - (performance.now() - started));
      schedule(() => commit(seat, card, seat === 0), wait);   // 轮到我还走到这里 = 托管替我出
    }));
  }

  /* ───── 亮牌环节 ───── */

  /* 机器人在后台同时想好（谁也看不到谁在想），我有可亮牌就等我选，选完一起亮出。
   * 这样亮牌阶段的长短、谁头上有倒计时，都跟别家手里有没有特殊牌无关。 */
  let exposeWait = null;   // { bots: Promise<[seat, cards][]> }
  function exposeStep() {
    const r = match.round;
    const bots = match.exposing.filter((s) => s !== 0);
    exposeWait = { bots: Promise.all(bots.map((s) => chooseExpose(r, s, seatTier(s)).then((cards) => [s, cards]))) };
    const meIn = match.exposing.includes(0);
    ov.held = meIn ? (match.exHeld || []).slice() : [];   // 暂停回来：已经明了的那几张还在
    renderSeats();
    if (meIn) soloThink();
    // 我已经表过态、还在等机器人时停下来的（暂停 / 切后台 / 刷新）：接着等，不再问一遍
    if (meIn && match.exMine) { busy = true; ov.held = match.exMine.slice(); renderSeats(); renderHand(); finishExpose(match.exMine); return; }
    // ?gzthink：上面 renderSeats 时还 busy，我头像的红环没亮——下面轮到我时补一次 renderSeat(0)
    if (meIn && !AUTO && !autopilot) { busy = false; renderHand(); if (GZTHINK) renderSeat(0); startClock(0, onMyExposeTimeout, EXPOSE_MS); dingMyTurn(); maybeExposeTip(); return; }
    busy = true;
    renderHand();
    if (meIn) {
      const held = ov.held.slice();
      chooseExpose(r, 0, takeoverTier(botTiers())).then(guard((cards) => { if (HL) HL.expose(match, 'auto'); applyExpose(0, held.concat(cards.filter((c) => !held.includes(c)))); }));
    }
    else finishExpose([]);
  }

  // 我选好了（或超时由机器人替我选）
  function applyExpose(seat, cards) {
    stopClock();
    busy = true;
    exposePick = [];
    if (seat === 0) { ov.held = cards.slice(); match.exMine = cards.slice(); save(); }   // 表过的态记进牌局（2026-12-22 边界排查）
    renderSeats();
    renderHand();
    finishExpose(cards);
  }

  function finishExpose(mine) {
    const w = exposeWait;
    if (!w) return;
    Promise.all([w.bots, thinkWait()]).then(guard(([list]) => {
      if (exposeWait !== w) return;
      setThinking([]);
      const r = match.round;
      const all = list.concat([[0, mine]]);
      for (let d = 0; d < 4; d++) {
        const s = (r.leader + d) % 4;
        const e = all.find((x) => x[0] === s);
        if (e) for (const c of e[1]) if (r.hands[s].includes(c)) R.expose(r, s, c);
      }
      match.exposing = [];
      match.exHeld = null; match.exMine = null;
      exposeWait = null;
      ov.held = [];
      renderSeats();
      renderHand();
      r.exposed.forEach((_, i) => snd('stamp', i * 160));
      save();
      schedule(step, r.exposed.length ? 700 : 120);
    }));
  }

  /* ?gzthink：头像上「还在想」——seats 是本地座位（不含我）。单机三家机器人一律假装想 0.9–3.2 秒（不管手里有没有能明的），
   * 我先表完态就等它们想完再一起亮（最多等这么久）；没开 ?gzthink 什么都不做 */
  const think = { ends: [0, 0, 0, 0], t: [] };
  function setThinking(seats) {
    if (!GZTHINK) return;
    for (let s = 1; s < 4; s++) els.seats[s].classList.toggle('is-thinking', seats.includes(s));
  }
  function soloThink() {
    think.t.forEach(clearTimeout); think.t = [];
    if (!GZTHINK || match.tutorial || AUTO) { think.ends = [0, 0, 0, 0]; return; }
    const now = performance.now();
    think.ends = [0, 1, 2, 3].map((s) => (s ? now + 900 + Math.random() * 2300 : 0));
    setThinking([1, 2, 3]);
    for (let s = 1; s < 4; s++) think.t.push(setTimeout(() => els.seats[s].classList.remove('is-thinking'), think.ends[s] - now));
  }
  function thinkWait() {
    const left = Math.max(...think.ends) - performance.now();
    return left > 0 && GZTHINK && !match.online ? new Promise((ok) => setTimeout(ok, left)) : Promise.resolve();
  }

  // 明牌倒计时到了：算不明牌（和联机服务器一样），不让机器人替我选、也不算超时次数
  function onMyExposeTimeout() {
    if (!exposingMe() || busy) return;
    busy = true;
    exposePick = [];
    if (HL && !ov.held.length) HL.expose(match, 'timeout');
    applyExpose(0, ov.held.slice());   // 已经明了的照算
  }

  /* 正式对局里第一次碰到明牌、手里真有能明的牌、还没学过进阶教程：桌子中间出一次小提示「第一次碰到明牌？」，
   * 单机可以直接去学进阶教程（学完回来接着这一局），联机给看规则（直接翻到「明牌」）。出过一次就不再出，不挡出牌 */
  let exposeTip = null;
  function maybeExposeTip() {
    if (match.tutorial || AUTO || GZTUT_PV || readJSON(ADV_KEY) || readJSON(EXPOSE_TIP_KEY)) return;   // 预览里换成实战引导（guideCheck）
    if (!match.round || !R.EXPOSABLE.some((c) => match.round.hands[0].includes(c))) return;
    writeJSON(EXPOSE_TIP_KEY, 1);
    if (!exposeTip) {
      exposeTip = document.createElement('div');
      exposeTip.className = 'gz-tip';
      els.center.appendChild(exposeTip);
      exposeTip.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tip]');
        if (!b) return;
        hideExposeTip();
        if (b.dataset.tip === 'learn') { if (match.online) showRules(); else startTutorial(false, 'adv'); }
      });
    }
    exposeTip.innerHTML = '<span>第一次碰到明牌？</span><button type="button" class="gz-btn" data-tip="learn">' + '学习规则</button>' +
      '<button type="button" class="gz-btn" data-tip="ok">跳过</button>';
    exposeTip.hidden = false;
  }
  function hideExposeTip() { if (exposeTip) exposeTip.hidden = true; }

  // 明牌阶段的倒计时（不限时也有）：转在我自己头像上，和出牌一样；联机按服务器的截止时间
  const EXPOSE_MS = 15000;

  function commit(seat, card, sub) {
    const r = match.round;
    if (HL && match.hl) HL.play(match, seat, card, sub);
    if (sub && seat === 0) (match.subs = match.subs || []).push(card);
    const src = playFrom(seat, card);   // 出牌预览（?gzplay=fly-*）：起点——我的从手里原位，别家的从头像；不带参数为 null
    stopClock();
    const done = R.playCard(r, seat, card);
    snd('play');
    if (seat === 0) selected = -1;
    if (seat === 0 && match.tutorial) { hideCoach(); clearTimeout(idleTimer); suggestCard = -1; els.play.classList.remove('is-suggest'); }
    busy = true;   // 下一手由 step() 接手，轮到我时它再放开；早放开会让我抢在 step 前出牌、排出两次 step
    if (done) ov.trick = { match, done, talk: null, hold: new Set(done.plays.map((p) => p.card).filter(R.isScoring)), onTable: true, lead: true, fxing: false, replay: false };
    renderTrick(done ? done.plays : null, seat);
    if (src) flyIn(seat, card, src);
    markAce(done ? done.plays : r.trick, seat, card);
    renderSeat(seat);
    renderHand();
    save();   // 一墩满了也当场存（2026-12-26 刁钻测试：以前等收完牌才存，这两三秒里刷新，最后那张会退回手里、高手还会换一张出）
    if (!done) { schedule(step, 60); return; }
    // 一墩完成：停一下让人看清，分牌飞进赢家的吃牌区，没分的牌就地淡出
    for (let s = 0; s < 4; s++) els.seats[s].classList.remove('is-turn');
    // 教程：牌还在桌上时先讲这一轮（桌上的牌调暗，讲解里把四家的牌排出来），讲完再收牌结算，结算后再讲分数
    const talk = ov.trick.talk = match.tutorial ? tut.coach.afterTrick(done, r) : { before: [], after: [] };
    schedule(() => {
      if (!talk.before.length) { settleTrick(); return; }
      els.center.classList.add('is-review');
      coachSay(talk.before, () => { els.center.classList.remove('is-review'); settleTrick(); });
    }, pace().trickShow);
  }

  // 一轮打满后的收尾：先在桌子中间放完猪 / 羊 / 变压器等特效（四张牌还在桌上、调暗），再把四张牌一起收走、分牌放进吃牌区
  function settleTrick() {
    const t = liveTrick();
    if (!t) return;
    const { done, talk } = t;
    t.lead = false;
    showLead(-1);
    const fxMs = playTrickFx(done, planTrickFx(done));
    if (fxMs) setFxing(true);
    schedule(() => {
      setFxing(false);
      const ms = flyTrick(done.plays, done.winner);
      schedule(() => {
        save();
        if (match.tutorial) coachSay(talk.after, step);
        else step();
      }, ms + 40);
    }, fxMs ? Math.max(0, fxMs - 150) : 0);
  }

  /* 一轮结束（猪 / 羊 / 变压器等特效已经先在桌子中间放完）：
   * ① 收：四张牌先往赢的那张牌那边一拢，再一起滑进赢家的头像，头像「咽」一下——一眼看清谁赢、下一轮谁先出；
   * ② 放：赢家吃牌区给新来的分牌让出空位（后面的牌和本局分一起滑开），分牌从头像那边出来、
   *    先到空位正上方，再从上往下放进去；全部放好才翻分。返回总时长。 */
  function flyTrick(plays, winner) {
    const seatEl = els.seats[winner];
    const caps = seatEl.querySelector('.gz-caps');
    const fresh = plays.map((p) => p.card).filter(R.isScoring);
    const reduce = reduceMotion();
    const avatar = seatEl.querySelector('.gz-avatar');
    const av = avatar.getBoundingClientRect();
    const ws = els.slots[winner].getBoundingClientRect();
    const GATHER = 0.55;   // 往赢牌那边拢多少（0 不动，1 叠到赢牌上）
    const sweepMs = reduce ? 1 : Math.round(pace().fly * 1.6);
    const flyers = [];
    plays.forEach((p) => {
      const slot = els.slots[p.seat], on = slot.querySelector('.gz-card');
      if (!on) return;
      const a = slot.getBoundingClientRect();
      const fl = tableCard(p.card);
      fl.classList.add('gz-flyer');
      if (isExposedCard(p.card)) fl.classList.add('is-exposed');
      if (p.card === R.DOUBLER) fl.dataset.dbl = on.dataset.dbl || slot.dataset.dbl || 'navy';   // 飞着的替身不在座位里，枯 / 绿自己带着
      fl.style.cssText += ';left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px;--q:' + a.width + 'px';
      els.app.appendChild(fl);
      flyers.push({ fl, a });
    });
    els.slots.forEach((slot) => { slot.innerHTML = ''; slot.classList.remove('is-ace'); });
    if (liveTrick()) ov.trick.onTable = false;
    for (const { fl, a } of flyers) {
      const dx = av.left + av.width / 2 - a.left - a.width / 2, dy = av.top + av.height / 2 - a.top - a.height / 2;
      const gx = (ws.left + ws.width / 2 - a.left - a.width / 2) * GATHER, gy = (ws.top + ws.height / 2 - a.top - a.height / 2) * GATHER;
      fl.style.transition = 'none';
      animate(fl, [
        { transform: 'none' },
        { transform: 'translate(' + gx + 'px,' + gy + 'px) scale(0.94)', offset: 0.27 },
        { transform: 'translate(' + gx + 'px,' + gy + 'px) scale(0.94)', offset: 0.36 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.16)', easing: 'cubic-bezier(.5, 0, .75, 0)' },
      ], { duration: sweepMs, fill: 'forwards' }, 'cubic-bezier(.3, 0, .3, 1)');
      // 一路都是实的，钻进头像了才淡掉：半路就半透明的话，桌布上的云会透过牌（2026-12-26 用户）
      fl.animate([{ opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0.15 }], { duration: sweepMs, fill: 'forwards' });
    }
    if (flyers.length) { snd('sweep', 0, sweepMs); snd('gulp', sweepMs * 0.8); }
    // 赢家的头像「咽」一下：牌钻进去的那一刻鼓一下再回原样
    if (flyers.length && !reduce) {
      avatar.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.45 }, { transform: 'scale(1)' }],
        { duration: 340, delay: sweepMs * 0.82, easing: 'cubic-bezier(.3, .8, .4, 1.2)' });
    }
    const STAGGER = match && match.tutorial && !GZLEARN ? 140 : 110;
    const ONE = Math.round(pace().fly * 2);
    const placeMs = fresh.length && !reduce ? ONE + STAGGER * (fresh.length - 1) : 0;
    schedule(() => {
      flyers.forEach(({ fl }) => fl.remove());
      if (liveTrick()) ov.trick = null;   // 显示层放掉：分牌这才进吃牌区
      renderSeat(winner, fresh, true);   // 让出空位：后面的牌和本局分一起滑开
      if (!fresh.length) return;
      const done = () => { caps.querySelectorAll('.incoming').forEach((el) => el.classList.remove('incoming')); rollCapsScore(caps); };
      if (reduce) { done(); return; }
      const ar = avatar.getBoundingClientRect();
      // 放牌：像是把牌从自己那儿拿出来、放到桌上——
      // 从头像里小小地冒出来（略歪）→ 沿一道弧线滑到空位上方 → 停一下摆正 → 往下一落、落桌轻轻一压；
      // 拿在手里时影子大，放下时影子收紧
      const LIFT = '0 10px 18px rgba(20, 18, 15, 0.28)', REST = '0 1px 2px rgba(20, 18, 15, 0.16)';
      // 层次：浮在最上层的替身只负责「从头像飞到空位上方」；在空位上方那一刻交给吃牌区里的真牌，
      // 由真牌自己落下去——它在红桃扇里的前后顺序是对的（压在左边那张上、被右边那张压着），像真的插进去
      const HAND_OFF = 0.66;
      let landed = 0;
      fresh.forEach((c, i) => {
        const target = caps.querySelector('.gz-mini[data-card="' + c + '"]');
        if (!target) return;
        const b = target.getBoundingClientRect();
        const fl = buildCard(c);
        fl.classList.add('gz-flyer', 'gz-mini');
        if (target.classList.contains('is-exposed')) fl.classList.add('is-exposed');
        if (c === R.DOUBLER) fl.dataset.dbl = target.dataset.dbl || seatEl.dataset.dbl || 'navy';
        fl.style.cssText += ';left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px;--q:' + b.width + 'px';
        els.app.appendChild(fl);
        const fx = ar.left + ar.width / 2 - b.left - b.width / 2, fy = ar.top + ar.height / 2 - b.top - b.height / 2;
        const hover = -b.height * 1.08;   // 悬停在整排牌的正上方、不跟任何一张重叠——交接时上下层不会跳
        const T = (x, y, sc, rot) => 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + sc + ') rotate(' + rot + 'deg)';
        // 从头像里一路走到空位上方：一条连续的二次贝塞尔弧（控制点在两端中点再往上提），整段先快后慢——哪个座位出发都顺；
        // 一出头像就淡入、由小变大、由歪摆正
        const cx = fx / 2, cy = Math.min(fy, hover) - b.height * 0.5;
        const ease = (t) => 1 - Math.pow(1 - t, 2.2);
        const N = 9, arc = [];
        for (let k = 0; k <= N; k++) {
          const t = ease(k / N), u = 1 - t;
          arc.push({
            transform: T(u * u * fx + 2 * u * t * cx, u * u * fy + 2 * u * t * cy + t * t * hover, (0.3 + 0.76 * t).toFixed(3), (-10 + 8 * t).toFixed(1)),
            opacity: k === 0 ? 0 : 1, boxShadow: LIFT, offset: 0.62 * (k / N), easing: 'linear',
          });
        }
        animate(fl, [
          ...arc,
          { transform: T(0, hover, 1.06, 0), opacity: 1, offset: HAND_OFF },
          { transform: T(0, hover, 1.06, 0), opacity: 0, offset: HAND_OFF },
          { transform: T(0, hover, 1.06, 0), opacity: 0 },
        ], { duration: ONE, delay: i * STAGGER, fill: 'both' });
        // 真牌：交接之前不显示，交接那一刻出现在同一位置，往下一落、落桌轻轻一压
        target.classList.remove('incoming');
        animate(target, [
          { transform: T(0, hover, 1.06, 0), opacity: 0, boxShadow: LIFT },
          { transform: T(0, hover, 1.06, 0), opacity: 0, boxShadow: LIFT, offset: HAND_OFF },
          { transform: T(0, hover, 1.06, 0), opacity: 1, boxShadow: LIFT, offset: HAND_OFF, easing: 'cubic-bezier(.55, 0, .9, .4)' },
          { transform: T(0, 0, 0.96, 0), opacity: 1, boxShadow: REST, offset: 0.86, easing: 'cubic-bezier(.3, .7, .35, 1)' },
          { transform: T(0, 0, 1, 0), opacity: 1, boxShadow: REST },
        ], { duration: ONE, delay: i * STAGGER, fill: 'backwards' });
        snd('tuck', i * STAGGER + ONE * 0.86);
        // 每拿出一张，头像轻轻一动
        avatar.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'scale(1)' }],
          { duration: 240, delay: i * STAGGER, easing: 'ease-out' });
        schedule(() => {
          fl.remove();
          if (++landed === fresh.length) rollCapsScore(caps);   // 全部放好才翻分
        }, ONE + i * STAGGER);
      });
      schedule(done, placeMs + 40);   // 兜底：万一哪张没找到落点，也把分翻了
    }, sweepMs);
    return sweepMs + placeMs;
  }

  function rollCapsScore(caps) {
    const sc = caps.querySelector('.gz-cap-score');
    if (sc && sc.dataset.next !== undefined) {
      const from = +(sc.dataset.v || 0), to = +sc.dataset.next;
      if (to !== from) snd(to > from ? 'up' : 'down');
      if (GZSTEADY) delete sc.dataset.next;
      rollNumber(sc, to); delete sc.dataset.next;
    }
  }

  /* ───── 出牌倒计时与托管 ─────
   * 轮到谁，谁的头像外圈亮起一道红环并随时间收走；最后 5 秒头像轻跳。
   * 我超时：由场上最强的那档机器人替我出这一张；连续两次超时转成托管，点手牌或头像收回。
   * 弹窗开着时计时暂停。 */

  const clock = { seat: -1, left: 0, at: 0, onTimeout: null, paused: false, t1: 0, t2: 0, tk: 0 };

  function startClock(seat, onTimeout, totalMs, fullMs) {
    stopClock();
    if (match.tutorial) return;   // 教程不计时
    const total = totalMs != null ? Math.round(totalMs) : turnSec() * 1000;
    if (!(total > 0)) return;
    Object.assign(clock, { seat, left: total, onTimeout, paused: false });
    const el = els.seats[seat];
    const full = Math.max(total, fullMs || 0);   // 一圈 = 这一手一共多久；剩得比一圈少（刷新、断网回来、房主继续）就从半路接着走，不再从满圈重来（2026-12-26 刁钻测试第二十二轮）
    el.style.setProperty('--turn-ms', full + 'ms'); el.style.setProperty('--turn-at', (total - full) + 'ms');
    el.classList.remove('is-timed', 'is-hurry', 'is-paused');
    void el.offsetWidth;   // 同一座位连着两回合也要从满环重新开始
    el.classList.add('is-timed');
    if ((!els.mask.hidden || panelOn()) && !match.online) pauseClock();
    else runClock();
  }
  function runClock() {
    const my = token, seat = clock.seat;
    clock.at = performance.now();
    clock.t1 = setTimeout(() => {
      if (my !== token) return;
      els.seats[seat].classList.add('is-hurry');
      // 最后几秒轮到的是我：每秒一声木鱼
      if (seat === 0) { snd('tick'); clearInterval(clock.tk); clock.tk = setInterval(() => { if (my === token && clock.seat === 0 && !clock.paused) snd('tick'); }, 1000); }
    }, Math.max(0, clock.left - HURRY_MS));
    if (clock.onTimeout) clock.t2 = setTimeout(() => { if (my !== token) return; const f = clock.onTimeout; stopClock(); f(); }, clock.left);
  }
  function pauseClock() {
    if (clock.seat < 0 || clock.paused || (match && match.online)) return;   // 联机的钟以服务器为准，弹窗开着也照走
    clearTimeout(clock.t1); clearTimeout(clock.t2); clearInterval(clock.tk);
    if (clock.at) clock.left = Math.max(0, clock.left - (performance.now() - clock.at));
    clock.at = 0;
    clock.paused = true;
    els.seats[clock.seat].classList.add('is-paused');
  }
  function resumeClock() {
    if (clock.seat < 0 || !clock.paused || (!(match && match.online) && panelOn())) return;
    if (match && match.online && online && online.st && online.st.game && online.st.game.paused) return;   // 房主暂停着：关掉菜单 / 分数，钟不能跟着走起来（2026-12-26 刁钻测试第二十二轮）
    clock.paused = false;
    els.seats[clock.seat].classList.remove('is-paused');
    runClock();
  }
  // 联机房主暂停：钟停住（pauseClock 联机不停，这里专门停）
  function holdClock() {
    if (clock.seat < 0) return;
    clearTimeout(clock.t1); clearTimeout(clock.t2); clearInterval(clock.tk);
    clock.paused = true;
    els.seats[clock.seat].classList.add('is-paused');
  }
  function stopClock() {
    clearTimeout(clock.t1); clearTimeout(clock.t2); clearInterval(clock.tk);
    if (clock.seat >= 0) els.seats[clock.seat].classList.remove('is-timed', 'is-hurry', 'is-paused');
    Object.assign(clock, { seat: -1, onTimeout: null, paused: false, at: 0 });
  }

  // 单机三家机器人同一档；联机时真人座位返回 null
  function seatTier(seat) {
    if (seat === 0) return null;
    const b = soloBots();
    if (b && match.team) return match.team.tier;
    if (b && match.econ) return match.econ.tier;   // 积分场：机器人就是这一场的档位，中途在主页单子上点别的场次只管下一盘（2026-12-22 边界排查：以前高手场的赔率能打入门机器人）
    return (b && b[seat - 1] && b[seat - 1].tier) || settings.tier;
  }
  function turnSec() { if (GZTIME && !(match && match.online)) return 0; return match && match.turnSec != null ? match.turnSec | 0 : settings.turnSec | 0; }
  function botTiers() { return [1, 2, 3].map(seatTier).filter(Boolean); }
  // 单机替我出牌的机器人：场上最强的那一档，但最多「普通」；场上没有机器人也按「普通」。
  // 以前高手场是高手替我打，点一下头像放着不管，6 局一盘平均白赚约 940 猪币（2026-12-26 用户定：换成普通）。联机的代打在服务器上，不走这里
  function takeoverTier(tiers) {
    const top = TIER_ORDER.indexOf('normal');
    let best = -1;
    for (const t of tiers) best = Math.max(best, TIER_ORDER.indexOf(t));
    return TIER_ORDER[best < 0 ? top : Math.min(best, top)];
  }

  function onMyTimeout() {
    const r = match.round;
    if (!r || turnSeat() !== 0 || busy) return;
    timeouts++;
    if (timeouts >= 2) setAutopilot(true);
    busy = true;
    selected = -1;
    renderHand();
    chooseAi(r, 0, takeoverTier(botTiers())).then(guard((card) => schedule(() => commit(0, card, true), 0)));
  }

  function setAutopilot(on) {
    if (autopilot === on) return;
    autopilot = on;
    if (on) statsAuto = true;
    if (!on) timeouts = 0;
    els.seats[0].classList.toggle('is-auto', on);
    els.seats[0].setAttribute('aria-label', NAMES[0] + (on ? '（托管中，点头像或手牌收回）' : ''));
    const r = match && match.round;
    // 收回托管时正轮到我、机器人还没动手：直接把这一手交还给我
    if (!on && r && turnSeat() === 0 && !busy) { stopClock(); step(); }
  }

  /* ───── 战绩（gongzhu-stats.js）：一局结束记一笔，一盘结束落成一条；教程 / 演示 / 大厅 / 观战不记 ───── */
  let statsAuto = false;   // 单机：这一局里我托管过
  /* 联机：哪几局里我托管过（房号:盘:局）。托管在服务器上，自己点的、连着超时、掉线接管的都算，收到状态时看见就记（noteAuto）；
   * 局终时服务器已经把托管都收回了，那时再看 onlineAuto() 总是没有（2026-12-22 边界排查） */
  const netAuto = new Set();
  const autoKey = (code, matchNo, roundNo) => code + ':' + matchNo + ':' + roundNo;
  function noteAuto(st) {
    const g = st.game;
    if (g && st.phase !== 'lobby' && !st.spectator && (g.phase === 'expose' || g.phase === 'playing') && g.auto[st.mySeat]) netAuto.add(autoKey(st.code, g.matchNo, g.roundNo));
  }
  // catchup：回来时已经打到下一局了，把上一局补记上（只补我确实在打的那一盘；记过的不会重复）
  function statsNote(catchup) {
    const S = window.GongzhuStats;
    if (!S || !S.note || !match || match.tutorial || match.demo || match.lobby || watching()) return;
    const rec = match.online && match.over && online.st.record;
    // 一局打完才坐下的（看客入座、离开又回来）：刚打完的那局是机器人 / 别人打的，不记到我头上（2026-12-26 刁钻测试）。老服务器没有 from，照旧
    const from = match.online && online.st.game && online.st.game.from, L = match.last;
    const last = L && from && from[online.mySeat] > L.roundNo ? { roundNo: L.roundNo } : L;
    try {
      S.note({
        mode: match.online ? 'net' : 'solo', id: match.online ? netStatsId() : 's:' + match.seed,
        rules: match.rules, totals: match.totals.slice(), last, over: !!match.over,
        losers: match.online ? match.losers || [] : null, tiers: match.online ? null : botTiers(), friends: match.online ? onlineFriends() : 0, econ: !!(match.econ && !match.online),
        auto: match.online ? !!match.last && netAuto.has(autoKey(online.code, match.matchNo, match.last.roundNo)) : statsAuto || autopilot,
        team: match.team ? { tier: match.team.tier, scores: roundHistory().map((h) => h.scores) } : null,
        catchup: !!catchup, rec: rec ? { code: online.code, no: rec.n } : null,
      });
    } catch (_) { /* 战绩记不上不影响打牌 */ }
    if (catchup) return;
    statsAuto = autopilot;
    if (match.over && !match.team) {   // 组队的 g1 在 bookRound 里发
      const t = match.totals;
      trk('g1', { m: match.online ? 'net' : 'solo', t: match.online ? '' : match.econ ? match.econ.tier : '', rk: 1 + t.filter((x) => x > t[0]).length, r: match.roundNo });
    }
  }
  /* 我不在的时候（锁屏、断线、托管着在主页面）一盘打完、房主又开了新的：牌桌上看不到那一盘了，照服务器记的房间战绩补一条 */
  function statsMissed(st) {
    const S = window.GongzhuStats, rec = st.record, g = st.phase !== 'lobby' && st.game;
    if (!S || !S.missed || !rec || !Array.isArray(rec.games)) return;
    const ended = !!(g && g.phase === 'match_end'), key = rec.n + ':' + ended;   // 正停在盘终的这一盘归 statsNote 记
    if (online.recKey === key) return;
    online.recKey = key;
    try { S.missed({ code: st.code, me: st.me, record: rec, rules: (g && g.rules) || st.config.rules, ended }); } catch (_) { /* 同上 */ }
  }
  // 联机一盘的 id：房号 + 盘号还不够（「回到房间」后服务器盘号从 1 重数），再拼上第 1 局的四家得分当指纹——一盘里固定不变、刷新也拿得到
  function netStatsId() {
    const g = online && online.st && online.st.game, h0 = g && g.history && g.history[0], fp = (g && g.fp) || (h0 && h0.scores);   // fp：两局之间对调过座位的，服务器给第 1 局原来的得分
    return 'n:' + (online && online.code) + ':' + match.matchNo + (fp ? ':' + fp.join('.') : '');
  }
  if (window.GongzhuStats) window.GongzhuStats.teamSel = () => teamOn();   // 主页面这会儿选着组队：战绩页先看组队的
  if (window.GongzhuStats) window.GongzhuStats.art = () => ART;   // 战绩页借牌桌上的猪 / 羊 / 红桃 / 皇冠

  // 手动托管时正轮到我（出牌或决定明牌）、钟在走：马上交给机器人，不用等超时
  function takeOverNow() {
    const r = match.round;
    if (!r || busy) return;
    const tier = takeoverTier(botTiers());
    if (exposingMe()) {
      stopClock(); busy = true; exposePick = []; renderHand();
      const held = ov.held.slice();   // 已经明了的收不回，机器人在这基础上再加
      chooseExpose(r, 0, tier).then(guard((cards) => schedule(() => { if (HL) HL.expose(match, 'auto'); applyExpose(0, held.concat(cards.filter((c) => !held.includes(c)))); }, 0)));
    } else if (turnSeat() === 0 && !R.isRoundOver(r) && !match.exposing.length) {
      stopClock(); busy = true; selected = -1; renderHand();
      chooseAi(r, 0, tier).then(guard((card) => schedule(() => commit(0, card, true), 0)));
    }
  }

  /* 点手牌（?gztap=0 回到只认浏览器的 click）：
   *   手指一碰到就办的——抬起、放下、点选要明的牌、点了不能出的抖一下，都是能反悔的；
   *   松手才办的——已经抬着、再点一下打出去（滑开手指还能反悔）。不等浏览器的 click：它来得慢，牌一挪它还会丢。
   * 浏览器随后补来的 click 一律收掉（eatTill），不然一下会算两下。收回托管、教程里点一下继续，照旧走 click */
  let eatTill = 0, played = { t: -1e9, x: 0, y: 0 };   // 上一张牌是什么时候、点在哪儿打出去的
  function cardAt(target, x, y) {
    // 抬着的牌脚下露出来的是它左边那张：点在那一截上，要的还是抬着的这张
    for (const el of els.hand.querySelectorAll('.gz-card.selected')) {
      const b = el.getBoundingClientRect(), n = el.nextElementSibling;
      if (x >= b.left && x < (n ? Math.min(b.right, n.getBoundingClientRect().left) : b.right) && y >= b.top) return el;
    }
    return target.closest && target.closest('.gz-hand .gz-card[data-card]');
  }
  function handDown(target, x, y) {
    if (!match || !match.round || watching()) return null;
    const el = cardAt(target, x, y);
    if (!el || el.dataset.card === undefined) return null;
    const c = +el.dataset.card, r = match.round, g = { c, el, x, y, t: performance.now(), act: '' };
    if ((match.online && onlineAuto()) || autopilot || (match.tutorial && coachNext)) return g;
    if (g.t - played.t < 380 && Math.hypot(x - played.x, y - played.y) < 44) g.act = 'none';   // 牌刚从这儿打出去，手快多点的那一下：旁边那张刚滑到手指底下，别把它抬起来
    else if (selected === c && r.turn === 0 && !(busy && match.tutorial) && !match.exposing.length && !ov.deal && !R.isRoundOver(r)) g.act = 'play';
    else if (onCardTap(c, el)) g.act = 'done';
    if (g.act && window.GZ_TAPFIX) window.GZ_TAPFIX.taken(g.act === 'play' && el.contains(target));   // 牌自己会动，不用再变灰，也不用补点；要打出去的那一下，按着时暗一点
    return g;
  }
  function handUp(g, moved) {
    eatTill = g.act ? performance.now() + 700 : 0;
    if (g.act !== 'play' || moved || performance.now() - g.t > 900 || !match || !match.round || selected !== g.c) return;
    if (playOrQueue(g.c, g.t)) played = { t: performance.now(), x: g.x, y: g.y };
  }
  // 抬着的牌再点一下 = 打出去。上家的牌刚落桌那一瞬点的不算（那一下多半是想放下，打出去就收不回了）；桌上还在收牌：先记着，一能出就打
  let queued = null;
  const isQueued = (c) => !!queued && queued.c === c && queued.k === turnKey();
  function playOrQueue(c, t) {
    if (t - turnAt < 180) return false;
    if (!busy) { queued = null; playSelected(); return true; }
    if (match.online && online.st.game && online.st.game.paused) return false;
    if (!myLegal(match.round).includes(c)) { shake(els.hand.querySelector('.gz-card[data-card="' + c + '"]')); return false; }
    queued = { c, k: turnKey() };
    snd('pick');
    renderHand();
    return true;
  }
  function playQueued() {
    const c = queued && isQueued(queued.c) ? queued.c : -1;
    queued = null;
    if (c < 0 || c !== selected || busy || autopilot || !els.mask.hidden || panelOn()) return false;
    playSelected();
    return busy;
  }
  if (GZTAP) {
    els.hand.addEventListener('touchstart', (e) => {
      if (e.changedTouches.length !== 1) return;
      const t = e.changedTouches[0], raw = e.target, g = handDown(raw, t.clientX, t.clientY);
      if (!g) return;
      eatTill = g.act ? Infinity : 0;
      // 挂在被按的东西自己身上：它半路被拿掉的话，松手的消息只发给它
      let moved = false;
      const mine = (ev) => [...ev.changedTouches].find((k) => k.identifier === t.identifier);
      const move = (ev) => { const m = mine(ev); if (m && Math.hypot(m.clientX - g.x, m.clientY - g.y) > 18) moved = true; };
      const off = () => { raw.removeEventListener('touchmove', move); raw.removeEventListener('touchend', end); raw.removeEventListener('touchcancel', end); };
      const end = (ev) => { if (!mine(ev)) return; off(); handUp(g, moved || ev.type === 'touchcancel'); };
      raw.addEventListener('touchmove', move, { passive: true });
      raw.addEventListener('touchend', end);
      raw.addEventListener('touchcancel', end);
    }, { passive: true });
    els.hand.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button) return;
      const g = handDown(e.target, e.clientX, e.clientY);
      if (!g) return;
      eatTill = g.act ? Infinity : 0;
      addEventListener('pointerup', (ev) => handUp(g, Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 18), { once: true, capture: true });
    });
    els.app.addEventListener('click', (e) => {
      if (!e.isTrusted || !e.detail || performance.now() > eatTill || !els.hand.contains(e.target)) return;   // detail 0 = 键盘按的
      e.gzTook = true;
      if (match && match.tutorial) e.stopPropagation();   // 教程：刚才那一下可能已经换到下一句了，别再当成「继续」
    }, true);
  }

  // 这一下有没有管用（抬起 / 放下 / 点选 / 抖一下）：管用就返回 true，见 handDown
  function onCardTap(c, el) {
    if (match.online && onlineAuto()) { faceWait(0, () => onlineAct('auto', { on: false })); return; }
    if (autopilot) { setAutopilot(false); return; }
    if (match.tutorial) { suggestCard = -1; armIdle(); }
    if (exposingMe()) {
      if (busy) return;
      if (!R.EXPOSABLE.includes(c) || ov.held.includes(c)) { shake(el); return true; }   // 已经明了的收不回
      exposePick = exposePick.includes(c) ? exposePick.filter((x) => x !== c) : exposePick.concat([c]);
      snd('pick');
      renderHand();
      renderSeats();   // ♥A 点上 / 取消：桌上所有红桃一起变色
      return true;
    }
    const r = match.round;
    if (preSelect(c, r, el)) return true;   // 还没轮到我：先抬起 / 放下
    if (busy || !r || R.isRoundOver(r) || r.turn !== 0) return;
    if (!myLegal(r).includes(c)) { shake(el); return true; }
    if (selected === c) {
      if (GZTAP) playOrQueue(c, performance.now()); else playSelected();
      return;
    }
    selected = c;
    snd('pick');
    queued = null;
    renderHand();
    return true;
  }
  // 不能出：抖一下，亮着的那些就是能出的
  function shake(el) {
    snd('nope');
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
    if (match && match.tutorial && !els.coach.hidden) {   // 教程里点错：提示框也跟着闪一下，再看一遍
      els.coach.classList.remove('pulse');
      void els.coach.offsetWidth;
      els.coach.classList.add('pulse');
    }
  }

  // 预览 ?gzbtn=c：没选牌就点了出牌——能出的那几张一起抖一下
  function nudgeLegal() {
    snd('nope');
    els.hand.querySelectorAll('.gz-card:not(.is-illegal)').forEach((el) => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); });
  }

  function playSelected() {
    if (match.online) { onlinePlaySelected(); return; }
    if (quizOn()) { if (exposePick.length) quizAnswer(true); return; }   // 和正式明牌一样：先点牌，再点「明牌」
    if (exposingMe()) {
      if (busy || !exposePick.length) return;   // 「明牌」要先选牌；不明走「不明牌」键
      const must = match.tutorial && tut && tut.adv && TADV().MINE;   // 新进阶教程：四张都点上才能明
      if (must && must.some((c) => !exposePick.includes(c))) {
        snd('nope'); els.coach.classList.remove('pulse'); void els.coach.offsetWidth; els.coach.classList.add('pulse');
        must.filter((c) => !exposePick.includes(c)).forEach((c) => { const el = els.hand.querySelector('[data-card="' + c + '"]'); if (el) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); } });
        return;
      }
      timeouts = 0; match.exMe = true;
      const held = ov.held.concat(exposePick.filter((c) => !ov.held.includes(c)));
      exposePick = [];
      if (HL) HL.expose(match, 'me');
      if (canExposeMore(held)) {   // 还有能明的：这几张先定下，钟接着走，可以再明或点「好了」
        ov.held = held; match.exHeld = held.slice(); save();
        snd('stamp');
        renderHand(); renderSeats();
        return;
      }
      busy = true;
      applyExpose(0, held);
      return;
    }
    const r = match.round;
    if (busy || !r || r.turn !== 0 || selected < 0) return;
    if (!myLegal(r).includes(selected)) return;
    busy = true;
    timeouts = 0;
    commit(0, selected);
  }

  /* ───── 出牌预览（?gzplay=…，待用户挑；不带参数这一节什么都不做）─────
   * fly：牌从哪儿来——我的从手里原位、别家的从头像，落到出牌位（端正）。真牌先在出牌位占好位置不显示，替身飞到、交给真牌。
   *      时长都比一轮里等的时间短（AI 至少 400ms、一轮打满停 450ms），不拖慢一轮。手牌另外改成 FLIP：重画前量每张牌在哪，
   *      重画后从原处滑过去——选中抬起有过渡、出掉一张其余的滑着合拢。替身是 .gz-flyer，clearScene 一并拿掉。
   * one：只剩一张能出时 甲 现状（替我选好、等我点）/ 乙 另外出牌键呼吸亮起 / 丙 隔一拍自动打出；三版都带：
   *      最后一轮只剩一张自动出、点牌桌空白放下选中的牌、别人出牌时先抬起一张（轮到我时不能出就放下，能出也不替我出）。
   * exp：明牌阶段两颗键怎么摆（主键位置、大小始终和「出牌」一样）：甲「不明牌」在主键正上方 / 乙 两键等宽并排占原来那一格 /
   *      丙「不明牌」做成主键右上角的小签。 */
  if (GZPLAY.exp) els.app.classList.add('gzx-exp-' + GZPLAY.exp);
  // 弹窗 / 按钮照百变小咪（2026-12-07 用户同意上线，设为默认；?gzui=0 回到原来的方角样子）：圆角卡片、药丸形按钮、带投影，暂停页是打盹的猪。样式见 gongzhu.css「弹窗预览」
  const UI_B = new URLSearchParams(location.search).get('gzui') !== '0';
  // 新互动（2026-12-07 用户同意上线，默认；?gzemo=0 回旧版）：送猪新动画 + 道具面板做成指向头像的气泡（见 gongzhu-social.js），机器人不挂「入门 / 普通 / 高手」小签
  const EMO_B = new URLSearchParams(location.search).get('gzemo') !== '0';
  // 少写字（2026-12-07 用户同意上线，默认；?gzicon=0 回旧版）：规则页右上角一个 ×、去掉底下的「知道了」；确认框的键配图标。开局设置那边见 gongzhu-cover.js
  const ICON_B = new URLSearchParams(location.search).get('gzicon') !== '0';
  if (UI_B) document.documentElement.classList.add('gzx-ui-b');
  // 气泡弹框（2026-12-08 用户同意上线，默认；?gzpop=0 回旧版）：菜单 / 声音 / 说一句点开都是对话气泡，尾巴尖指着点开它的按钮；说一句只能挑现成的话（见 gongzhu-social.js）；
  // 菜单去掉创建 / 加入房间和新手教程、重开一盘挪到线下并按中途离开结算；确认框照百变小咪暂停页、中间一只会动的猪
  const POP_B = new URLSearchParams(location.search).get('gzpop') !== '0';
  if (POP_B) document.documentElement.classList.add('gzx-pop-b');
  // 弹窗统一（2026-12-08 用户同意上线，默认；?gzdlg=0 回旧版）：所有弹窗照确认框 / 暂停页的样子（奶白底、大圆角、标题居中、药丸键）；
  // 小弹窗再收成 300 宽（is-cf）。空位加机器人改成三张机器人头像一点就加，排行榜空着时画一个空领奖台，邀请链接复制好了弹一张小卡（gongzhu-dlg.css）
  const DLG_B = new URLSearchParams(location.search).get('gzdlg') !== '0';
  if (DLG_B) document.documentElement.classList.add('gzx-dlg-b');
  if (GZPLAY.fly) els.app.classList.add('gzx-fly-' + GZPLAY.fly);

  function playFrom(seat, card) {
    if (!GZPLAY.fly || reduceMotion() || !match || match.lobby) return null;
    const h = seat === 0 && !watching() ? els.hand.querySelector('.gz-card[data-card="' + card + '"]') : null;
    const av = els.seats[seat] && els.seats[seat].querySelector('.gz-avatar');
    const el = h || av;
    if (!el) return null;
    landing.add(card);
    return { r: el.getBoundingClientRect(), hand: !!h };
  }
  const FLY_MS = { a: 200, b: 250, c: 300, d: 320 };
  const FLY_TILT = [-6, 11, -9, -11];   // 丙丁：出手时略歪（按座位方向），落定时转正
  function flyIn(seat, card, src) {
    const slot = els.slots[seat];
    const target = slot.querySelector('.gz-card[data-card="' + card + '"]');
    if (!target) { landing.delete(card); return; }
    const b = target.getBoundingClientRect(), a = src.r, v = GZPLAY.fly;
    const back = v === 'd' && !src.hand;
    const dur = Math.max(120, Math.min(FLY_MS[v], pace().trickShow - 40));
    const fl = tableCard(card);
    fl.classList.add('gz-flyer', 'gz-pfly');
    if (target.classList.contains('is-exposed')) fl.classList.add('is-exposed');
    if (card === R.DOUBLER) fl.dataset.dbl = slot.dataset.dbl || 'navy';
    fl.style.cssText += ';left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px;--q:' + b.width + 'px';
    let bk = null;
    if (back) { bk = document.createElement('span'); bk.className = 'gz-pfly-back'; fl.appendChild(bk); }
    els.app.appendChild(fl);
    const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
    const s0 = src.hand ? a.width / b.width : Math.min(0.62, a.width / b.width);
    const c = els.center.getBoundingClientRect();
    const toC = { x: c.left + c.width / 2 - b.left - b.width / 2, y: c.top + c.height / 2 - b.top - b.height / 2 };
    const f = cardFrames(v, seat, dx, dy, s0, !src.hand, back, toC);
    fl.animate(f.frames, { duration: dur, fill: 'both', easing: 'linear' });
    if (bk) bk.animate([{ opacity: 1 }, { opacity: 1, offset: f.flipAt }, { opacity: 0, offset: f.flipAt }, { opacity: 0 }], { duration: dur, fill: 'both' });
    after(() => {
      fl.remove();
      landing.delete(card);
      const t = els.slots[seat].querySelector('.gz-card[data-card="' + card + '"]');
      if (t) t.classList.remove('gz-landing');
    }, dur);
  }
  // 飞行关键帧：坐标相对终点（出牌位）；甲 直线减速 / 乙 二次贝塞尔弧线、途中略鼓起 / 丙 弧线 + 歪着出手、落定转正、落桌一压 / 丁 丙 + 背面朝上飞、半路翻开
  function cardFrames(v, seat, dx, dy, s0, fadeIn, back, toC) {
    const N = 10, frames = [];
    const arcV = v !== 'a', settle = v === 'c' || v === 'd';
    const lift = arcV ? Math.min(70, Math.hypot(dx, dy) * 0.28) : 0;
    // 从下面 / 旁边出手：往上抛一道弧；从上面下来（竖屏的三家）：不先往上蹿，往桌子中间那边弯
    let cx = dx / 2, cy = Math.min(dy, 0) - lift;
    if (dy < -12 && toC) {
      const L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
      const sg = nx * (toC.x - dx / 2) + ny * (toC.y - dy / 2) >= 0 ? 1 : -1;
      cx = dx / 2 + nx * lift * 0.8 * sg; cy = dy / 2 + ny * lift * 0.8 * sg;
    }
    const rot0 = settle ? FLY_TILT[seat] : 0;
    const travel = settle ? 0.78 : 1;
    const ease = (t) => 1 - Math.pow(1 - t, arcV ? 2.4 : 3);
    const SH = (k) => '0 ' + (2 + 12 * k).toFixed(1) + 'px ' + (6 + 16 * k).toFixed(1) + 'px rgba(20, 18, 15, ' + (0.16 + 0.12 * k).toFixed(3) + ')';
    const T = (x, y, r, sx, sy) => 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + r.toFixed(2) + 'deg) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    for (let k = 0; k <= N; k++) {
      const p = k / N, t = ease(p), u = 1 - t, arc = Math.sin(Math.PI * p);
      const x = arcV ? u * u * dx + 2 * u * t * cx : dx * u;
      const y = arcV ? u * u * dy + 2 * u * t * cy : dy * u;
      const s = s0 + ((settle ? 1.05 : 1) - s0) * t + (arcV ? 0.07 * arc : 0);
      // 从头像出来：一出手就歪着、慢慢回正一些；从手里出来：起手端正，半空里歪过去——落桌那一下才转正
      const r = !settle ? 0 : fadeIn ? rot0 * (1 - 0.75 * t) : rot0 * Math.sin(Math.PI * 0.8 * t);
      const sx = back ? s * Math.abs(Math.cos(Math.PI * Math.min(1, Math.max(0, (p - 0.25) / 0.5)))) : s;
      frames.push({ transform: T(x, y, r, sx, s), boxShadow: SH(arcV ? (settle ? Math.max(arc, 0.7 * t) : arc) : 0), opacity: k === 0 && fadeIn ? 0 : 1, offset: travel * p });
    }
    if (settle) {
      frames.push({ transform: T(0, 0, -0.08 * rot0, 0.96, 0.96), boxShadow: SH(0), opacity: 1, offset: 0.9, easing: 'cubic-bezier(.3, .7, .4, 1)' });
      frames.push({ transform: T(0, 0, 0, 1, 1), boxShadow: SH(0), opacity: 1, offset: 1 });
      frames[frames.length - 3].easing = 'cubic-bezier(.55, 0, .9, .4)';
    }
    return { frames, flipAt: travel * 0.5 };
  }

  // 手牌 FLIP：重画前每张牌在屏幕上的位置（含抬起）；重画后从那儿滑到新位置。独立的 translate 属性，不和抬起用的 transform 打架
  const CAN_TRANSLATE = !!(window.CSS && CSS.supports && CSS.supports('translate', '1px'));
  function handRects() {
    const m = new Map();
    if (!CAN_TRANSLATE || reduceMotion()) return m;
    els.hand.querySelectorAll('.gz-card[data-card]').forEach((el) => m.set(el.dataset.card, el.getBoundingClientRect()));
    return m;
  }
  function flipHand(was) {
    if (!was.size) return;
    els.hand.querySelectorAll('.gz-card[data-card]').forEach((el) => {
      const a = was.get(el.dataset.card);
      if (!a) return;
      const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      el.animate([{ translate: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px' }, { translate: '0px 0px' }],
        { duration: Math.abs(dx) >= 0.5 ? 240 : 150, easing: 'cubic-bezier(.25, .8, .35, 1)' });
    });
  }

  // 这一手是谁的哪一手：同一手里重画多少次都是同一个键（联机加上第几盘）
  function turnKey() {
    const r = match && match.round;
    if (!r) return '';
    const g = match.online && online && online.st && online.st.game;
    return (g ? g.matchNo : 's') + ':' + match.roundNo + ':' + r.hands[0].length;
  }
  function oneHook(r, myTurn, legal, n) {
    const ready = myTurn && legal.length === 1 && selected === legal[0] && !match.tutorial;
    els.play.classList.toggle('gz-ready', GZPLAY.one === 'b' && ready);
    if (!ready || watching() || !(GZPLAY.one === 'c' || n === 1)) return;
    const key = turnKey();
    if (one.key === key) return;
    one.key = key;
    const card = legal[0];
    schedule(() => {
      const rr = match.round;
      if (one.key !== key || busy || !rr || rr.turn !== 0 || selected !== card || turnKey() !== key) return;
      playSelected();
    }, GZPLAY.one === 'c' ? 560 : 380);
  }
  // 别人出牌（或这一轮还在收）时点手牌：先抬起 / 放下，不出
  let preAt = 0, turnAt = 0, wasMine = false;   // 上次先抬起是什么时候；什么时候轮到我的（上家的牌落桌那一刻）
  function preSelect(c, r, el) {
    if (!(GZPLAY.one || (GZTAP && !match.demo)) || !r || match.tutorial || ov.deal || R.isRoundOver(r) || match.exposing.length || watching()) return false;
    if (r.turn === 0 && !busy) return false;
    if (autopilot || !r.hands[0].includes(c)) return false;
    if (GZTAP) {
      if (selected !== c && (r.turn === 0 || r.trick.length) && !R.legalFor(r, 0).includes(c)) { shake(el); return true; }   // 已经知道出不了：现在就说，别抬起来过一会儿又掉下去
      if (selected === c && r.turn === 0) { playOrQueue(c, performance.now()); return true; }
      if (selected === c && performance.now() - preAt < 260) return true;   // 急着连点两下：还是抬着，别又放下去
    }
    preAt = performance.now();
    queued = null;
    selected = selected === c ? -1 : c;
    snd('pick');
    renderHand();
    return true;
  }
  // 点牌桌空白处：放下选中的牌（这一手里就不再替我选上）
  els.table.addEventListener('click', (e) => {
    if (!GZPLAY.one || !match || !match.round || match.tutorial || selected < 0 || ov.deal || exposingMe()) return;
    if (e.target.closest('.gz-card, button, a, input, select, .gz-avatar, .gz-coach, .gz-lobby, .gz-tip, .gz-demo')) return;
    selected = -1;
    one.noSel = turnKey();
    renderHand();
  });
  function expBand(exposing, hasLegal) {
    els.play.parentElement.classList.toggle('is-exp2', exposing && hasLegal && (!match.tutorial || quizOn()));
  }
  /* ?fxdemo=play（配 &gzplay=…）：不用真打就能看——一局接一局自己打（不出结算页），「我」由脚本替手点
   * （点选 → 停一下 → 再点打出；只剩一张能出时让 one-* 自己处理；别人出牌时偶尔先抬起一张；有明牌就点一张再按明牌 / 不明牌）。
   * 走的是正式出牌的同一套代码，不动存档 */
  function startPlayDemo() {
    const rules = R.normalizeRules({});
    match = { demo: 'play', rules, totals: [0, 0, 0, 0], roundNo: 0, pigTaker: -1, seed: 1, round: null, exposing: [], last: null, over: false };
    let seed = 11, lead = 0, nExp = 0, preKey = '';
    const fresh = () => {
      clearScene(); stopClock();
      let hands;
      for (;;) {
        hands = R.deal(R.makeRng(seed++));   // 整副牌（只发几张 AI 会算错别家的牌）
        if (R.EXPOSABLE.some((c) => hands[0].includes(c))) break;   // 每局我都有能明的牌：明牌阶段的按钮也看得到
      }
      match.roundNo++;
      match.round = R.createRound(hands, lead, -1, rules);
      lead = (lead + 1) % 4;
      match.exposing = [0, 1, 2, 3].filter((s) => R.EXPOSABLE.some((c) => hands[s].includes(c)));
      selected = -1; exposePick = []; ov.held = []; busy = true;
      renderAll();
      schedule(step, 600);
    };
    const bar = document.createElement('div');
    bar.className = 'gz-demo gz-demo-play';
    const opt = (k, labels) => '<select data-k="' + k + '" aria-label="' + k + '">' + Object.keys(labels).map((x) =>
      '<option value="' + x + '"' + (GZPLAY[k] === x ? ' selected' : '') + '>' + labels[x] + '</option>').join('') + '</select>';
    const q = () => ['fly', 'one', 'exp'].map((k) => (GZPLAY[k] ? k + '-' + GZPLAY[k] : '')).filter(Boolean).join(',');
    bar.innerHTML = '<b>出牌预览</b>' +
      opt('fly', { '': '飞·现状', a: '飞·甲 直线', b: '飞·乙 弧线', c: '飞·丙 转正', d: '飞·丁 翻面' }) +
      opt('one', { '': '一张·现状', a: '一张·甲', b: '一张·乙 亮键', c: '一张·丙 自动' }) +
      opt('exp', { '': '明牌·现状', a: '明牌·甲', b: '明牌·乙', c: '明牌·丙' }) +
      '<a href="' + location.pathname + (q() ? '?gzplay=' + q() : '') + '">去牌桌</a>';
    bar.addEventListener('click', (e) => e.stopPropagation());
    bar.addEventListener('change', () => {
      const v = [...bar.querySelectorAll('[data-k]')].filter((x) => x.value).map((x) => x.dataset.k + '-' + x.value).join(',');
      location.search = '?fxdemo=play' + (v ? '&gzplay=' + v : '');
    });
    document.body.appendChild(bar);
    let acting = false, restartAt = 0;
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const handEl = (c) => els.hand.querySelector('.gz-card[data-card="' + c + '"]');
    const tap = (c) => { const el = handEl(c); if (el) onCardTap(c, el); };
    const act = async (fn) => { acting = true; const my = token; try { await fn(() => my === token); } finally { acting = false; } };
    setInterval(() => {
      if (!match || match.demo !== 'play' || acting || !els.mask.hidden) return;
      const r = match.round;
      if (!r) return;
      if (R.isRoundOver(r)) {
        if (els.app.querySelector('.gz-flyer') || liveTrick()) { restartAt = 0; return; }
        if (!restartAt) restartAt = performance.now() + 500;
        else if (performance.now() > restartAt) { restartAt = 0; fresh(); }
        return;
      }
      if (exposingMe() && !busy) {
        act(async (ok) => {
          await wait(500); if (!ok()) return;
          tap(R.EXPOSABLE.find((c) => r.hands[0].includes(c)));
          await wait(1400); if (!ok() || !exposingMe() || busy) return;
          (nExp++ % 2 ? els.noExpose : els.play).click();
        });
        return;
      }
      if (match.exposing.length) return;
      // 别人出牌时：每轮在我前一家出牌时先抬起一张（演示「先选好」）
      if (GZPLAY.one && r.turn === 3 && r.trick.length && selected < 0 && preKey !== turnKey()) {
        preKey = turnKey();
        const c = R.legalFor(r, 0).find((x) => r.hands[0].includes(x));
        if (c != null) tap(c);
        return;
      }
      if (r.turn !== 0 || busy) return;
      act(async (ok) => {
        const legal = myLegal(r);
        if (GZPLAY.one && legal.length === 1 && (GZPLAY.one === 'c' || r.hands[0].length === 1)) { await wait(1200); return; }   // 让 one-* 自己出
        await wait(380); if (!ok() || busy || r.turn !== 0) return;
        if (!(selected >= 0 && legal.includes(selected))) tap(chooseLocal(r, 0, 'normal'));
        await wait(520); if (!ok() || busy || r.turn !== 0) return;
        if (selected >= 0) tap(selected);
      });
    }, 120);
    fresh();
  }

  /* 桌布全屏预览里的真牌桌（2026-12-24 用户：预览要「真实展现对局的状态」）：商店点「全屏预览」，就在这张牌桌上现场发一局、四家自己打，
   * 发牌、出牌、吃猪、翻分走的都是正式那套代码；不出声、不存档、不记战绩。牌是现场随机发的，只挑我这边顺的（见 showPick）；
   * 一打开停在我吃到羊的前一墩（桌上正摆着牌），打完接着发下一局。
   * deal = 从发牌开始（商店里看牌背 / 搭了牌背：牌背只有洗牌、发牌时看得见），当作一盘打到第二局。
   * 只在主页面上开得了；牌局里、房间里从会员中心点过来的返回 false，商店那边改画一张静止的。showStop 把原来那一盘原样放回去 */
  function showTable(deal) {
    if (showing || !coverOn || online || tut || countdown || (match && match.online) || !window.GongzhuAvatars || !$('gzFit').hidden) return false;
    const rules = R.normalizeRules({ end: 'none' }), pig = deal ? 1 + Math.floor(Math.random() * 3) : -1, x = showPick(rules, !deal, pig), st = R.roundStart(rules, x.hands, !deal, pig);
    const round = R.createRound(x.hands, st.leader, st.mustLead, rules);
    if (!deal) for (let i = 0; i < Math.max(0, x.at - 1) * 4 + 2; i++) R.playCard(round, round.turn, x.plays[i]);
    const me = soloMe(), bots = drawBots();
    const was = { plays: x.plays, match, trick: ov.trick, held: ov.held, exposeWait, exposePick, selected, busy, autopilot };
    clearScene(); stopClock();
    showing = was;
    match = { demo: 'show', rules, totals: [0, 0, 0, 0], roundNo: deal ? 2 : 1, pigTaker: pig, seed: (Math.random() * 2 ** 31) | 0, round, exposing: [], last: null, over: false };
    exposeWait = null; exposePick = []; ov.held = []; selected = -1; busy = true; autopilot = false;
    NAMES = [me.nick].concat(bots.map((x) => x.nick));
    AVATARS = [me.face].concat(bots.map((x) => 'svg:' + x.avatar));
    buildSeats();
    if (deal) ov.deal = { have: [0, 0, 0, 0], mine: [], skip: false };   // 商店淡掉这一会儿先空着桌子
    renderAll();
    if (deal) schedule(() => dealIntro().then(guard(() => step())), 360); else schedule(step, 900);
    return true;
  }
  /* 挑一副我这边顺的牌（2026-12-24 用户：「in favor of myself」，自己吃羊、吃不到猪、吃不到红桃，看的人情绪更高）：
   * 现场随机发，四家在心里先打完一遍，不合意就重发（一遍约 0.1 毫秒，平均二三十遍），中意的那遍的出牌顺序记下来，牌桌上照着打。
   * 第一局四个座位谁吃了羊就让谁当我；后面的局先手定死了（上局吃猪的），只看我这一家。
   * 返回 { hands, plays: 52 张出牌顺序, at: 羊在第几墩 } */
  function showPick(rules, first, pigTaker) {
    const t0 = performance.now();
    let best = null, most = -1;
    for (let n = 0; n < 500 && most < 15 && (n < 60 || performance.now() - t0 < 90); n++) {
      const hands = R.deal(R.makeRng((Math.random() * 2 ** 31) | 0)), st = R.roundStart(rules, hands, first, pigTaker);
      const r = R.createRound(hands, st.leader, st.mustLead, rules), plays = [];
      while (!R.isRoundOver(r)) { const c = chooseLocal(r, r.turn, 'normal'); plays.push(c); R.playCard(r, r.turn, c); }
      const when = (card) => r.history.findIndex((h) => h.plays.some((p) => p.card === card)), at = when(R.SHEEP);
      const me = first ? r.captured.findIndex((c) => c.includes(R.SHEEP)) : 0, got = r.captured[me];
      const ok = (got.includes(R.SHEEP) ? 8 : 0) + (got.includes(R.PIG) ? 0 : 4) + (got.some(R.isHeart) ? 0 : 2) +
        (!first || (at >= 4 && at <= 8 && when(R.PIG) > at) ? 1 : 0);   // 第一局：羊别太早（桌上太空），猪留到后面让别人吃
      if (ok > most) { most = ok; best = { hands: hands.map((_, s) => hands[(s + me) % 4]), plays, at }; }
    }
    return best;
  }
  const showCard = (r) => showing.plays[r.trickNo * 4 + r.trick.length];
  // 轮到「我」：和真打一样，先抬起一张、停一下再出
  function showMine() {
    schedule(() => {
      const r = match.round;
      if (busy || r.turn !== 0) return;
      const c = showCard(r);
      if (selected !== c) { selected = c; renderHand(); }
      schedule(playSelected, 460);
    }, 460);
  }
  // 一局打完：各家累计分照真的数一遍，再洗牌发下一局
  function showNext() {
    const sc = R.roundScores(match.round);
    for (let s = 0; s < 4; s++) match.totals[s] += sc[s];
    match.pigTaker = match.round.pigTaker;
    settleOnTable(startRound);
  }
  function showStop() {
    if (!showing) return;
    const was = showing;
    clearScene(); stopClock();
    showing = null;
    match = was.match; exposeWait = was.exposeWait; exposePick = was.exposePick; selected = was.selected; busy = was.busy; autopilot = was.autopilot;
    ov.trick = was.trick; ov.held = was.held;
    applySoloIdentity();
    els.hand.innerHTML = '';
    els.slots.forEach((x) => { x.innerHTML = ''; });
    els.table.classList.remove('is-me-spill');
    showLead(-1);
  }

  /* 2026-12-22 边界排查：同一盘可能在两个标签页里都打到（或打完以后又从旧页面接着打），每局结算和名次奖以前会各记一遍。
   * 记过账的写进几个页面共用的一份本机记录（盘 seed → 局号 / 'e' = 名次奖），记过就不再记；只留最近 40 盘 */
  const PAID_KEY = 'gz.paid.v1';
  function firstPay(part) {
    const all = readJSON(PAID_KEY) || {}, k = String(match.seed), x = all[k] || (all[k] = { t: 0, p: [] });
    if (x.p.includes(part)) return false;
    const now = x.t = Date.now(), at = (y) => { const t = (all[y] && all[y].t) || 0; return t > now ? 0 : t; };   // 手机日期跑到前面那阵子记的，时刻比现在还晚：先丢它们。原来它们占着 40 个位子，改回日期后新记的一写就被挤掉（2026-12-26 刁钻测试第二十五轮）
    x.p.push(part);
    Object.keys(all).sort((a, b) => at(b) - at(a)).slice(40).forEach((old) => { delete all[old]; });
    writeJSON(PAID_KEY, all);
    return true;
  }
  /* 手机存储满了，这一笔猪币没记上（2026-12-26 刁钻测试：以前牌局照样往前走，赢的不到账、输的也不扣，一声不响）：
   * 弹一次「未能保存」，先欠在这一盘的存档里（match.econ.owe），打完下一局、下次打开或开新盘时再记 */
  function payOr(n, why, r) {
    if (mePv.pay(n, why, r) !== false) return;
    (match.econ.owe = match.econ.owe || []).push([n, why, r]);
    tellFull();
  }
  function payOwed(m) {   // 记上一笔就划掉一笔，返回有没有记上的
    const l = (m && m.econ && m.econ.owe) || [], n = l.length;
    while (l.length && mePv.pay(...l[0]) !== false) l.shift();
    if (n && !l.length) delete m.econ.owe;
    return l.length < n;
  }
  function settleOwed() {
    [STORE_KEY, TM && TM.KEY].forEach((key) => {
      const sv = key && readJSON(key);
      if (!sv || sv.v !== VERSION || !payOwed(sv.match)) return;
      writeJSON(key, sv);
      if (match && match.econ && match.seed === sv.match.seed) match.econ.owe = sv.match.econ.owe;
    });
  }
  /* 名次奖：最后一局结算的同一刻就入账、记进存档（match.endPaid），领奖台只演动画。
   * 以前要等点了「查看排行榜」才发，这时刷新 / 关掉页面，名次奖就没了（垫底的也能躲掉）——2026-12-22 边界排查 */
  function bookEnd() {
    if (!GZEND || GZPV || !mePv || !match.over || match.endPaid || match.online || match.demo || match.tutorial) return;
    if (match.team) {
      if (!match.econ || !mePv.econ) return;   // 组队还不收门票时开的盘：照旧不算猪币
      const gap = teamLead(match.totals), one = firstPay('e'), n = one ? ownCoins(mePv.econ.teamPrize(match.econ.tier, match.roundNo, gap)) : 0;
      if (one) payOr(n, '组队' + (gap > 0 ? '获胜' : gap < 0 ? '落败' : '打平'), gap > 0 ? 'w' : gap < 0 ? 'l' : 'e');
      match.endPaid = { done: true, ad: false, bal: mePv.coins(), my: n };
      return;
    }
    const { order, rank, losers } = finalData();
    const first = firstPay('e'), pays = first ? endPays(order, rank, losers) : null, my = first ? pays[0] : 0;
    if (first) payOr(my, my < 0 ? '当猪' : '名次奖', pays.r);   // 0 也记：流水要写得出第三名
    match.endPaid = { done: true, ad: false, bal: mePv.coins(), my };
  }
  // 落到我自己账上的数：余额不到 1 万，输的减半；最多输到 0
  const ownCoins = (n) => mePv.econ.floor(mePv.econ.half(n));
  const roundCoins = (tier, sc) => (match.team ? mePv.econ.teamPay(tier, sc) : mePv.econ.roundPay(tier, sc));   // 这一局换多少猪币
  const roomName = (tier) => (match.team ? '组队' : '') + mePv.econ.ROOM_NAME[tier] + '场';   // 流水里写的场名
  // 名次奖已经入账、领奖台还没演：结算页和领奖台开头的余额先不算它
  const endHeld = () => (match.over && match.endPaid && match.endPaid.my && !match.finShown && !match.online && !match.demo ? match.endPaid.my : 0);
  // 旧版留下的：最后一局打完、没点「查看排行榜」就关掉的盘（存档 over 而没有 endPaid），名次奖在下次打开时补上
  function settleStale() {
    const sv = readJSON(STORE_KEY), m = sv && sv.v === VERSION ? sv.match : null, keep = match;
    if (!m || !m.over || !m.econ || m.endPaid || !Array.isArray(m.totals)) return;
    match = m;
    try {
      const { order, rank, losers } = finalData();
      if (endPays(order, rank, losers)[0] > 0) { bookEnd(); save(); }   // 只补该得的：隔了好些天才打开的，不突然扣一笔
    } finally { match = keep; }
  }

  function finishRound() {
    bookRound();
    settleOnTable(() => { if (match.over) matchEndSound(); else roundEndSound(match.team ? teamLead(match.last.scores) : match.last.scores[0]); showSettlement(); });
  }
  // 这一局入账：累计分、猪币、战绩一起记好并存档（画面由 finishRound 接着演）
  function bookRound() {
    const r = match.round;
    const subs = (match.subs || []).concat(match.hl ? match.hl.plays.filter((p) => p[3] && p[0] === 0).map((p) => p[1]) : []);   // 托管 / 超时替我出的牌：复盘不算到我头上。浏览器不让记日志（hl 为空）时靠自己记的 subs（2026-12-26 刁钻测试第七轮）
    if (HL && match.hl) HL.finish(match, r);
    const scores = R.roundScores(r);
    for (let s = 0; s < 4; s++) match.totals[s] += scores[s];
    match.pigTaker = r.pigTaker;
    if (GZEXP && !match.online && !match.demo && !match.tutorial && !match.team && !match.rules.expose) expAskDue = true;   // 打完一局不明牌的：回主页面时问一次要不要试明牌
    match.last = { roundNo: match.roundNo, captured: r.captured.map((c) => c.slice()), scores, ctx: R.scoreCtx(r), myEx: r.exposed.some((e) => e[1] === 0) };
    if (GZREV) match.last.rv = revOf(r, subs);
    match.history = (match.history || []).concat([match.last]);   // 每局得分：这一盘每一局的分和各家吃了什么
    match.round = null;
    match.over = R.isMatchOver(match.totals, match.rules, match.roundNo);
    if (match.team) { match.over = match.roundNo >= match.team.n; if (match.over) { match.losers = TM.losers(match.totals); trk('g1', { m: 'team', t: match.team.tier, w: teamLead(match.totals) > 0 ? 1 : 0, r: match.roundNo }); } }
    // 积分场：一盘固定 8 局；每局打完当场入账（扣入场 + 按分差换积分），结算页上再演一遍金币飞进余额
    if (match.econ && mePv && mePv.econ && !match.online && !match.demo && !match.tutorial) {
      const e = match.econ;
      match.over = match.roundNo >= (e.n || 6) || (e.early && match.totals.some((x) => Math.abs(x) >= 1000));
      payOwed(match);   // 上一局没记上的先补
      const fresh = firstPay(match.roundNo);   // 别的标签页已经记过这一局：不再记
      const p = !fresh ? 0 : ownCoins(roundCoins(e.tier, scores) * (match.x2 ? 2 : 1));   // 余额不到 1 万：输的减半；?gzrelief=b：最多输到 0；match.x2 = 12-23 拿掉加倍卡之前付过的那一盘，照样 ×2 算完
      match.econ.bal0 = mePv.coins();
      match.econ.pays[match.roundNo - 1] = p;
      match.econ.anim = match.roundNo;
      if (fresh) payOr(p, roomName(match.econ.tier) + '第 ' + match.roundNo + ' 局');
    }
    bookEnd();
    save();
    statsNote();
    setAutopilot(false); statsAuto = false;   // 不管什么原因托管，一局打完一律收回（站主对联机定的规则，单机照此，2026-12-22）
  }

  /* 一局打完不急着弹结算：牌桌保持最后的样子（吃牌区都还在），四家头像下的累计分一起数到新值，
   * 数完再停一下，才出结算页。调用时最后一轮的本局分应该已经翻完（step 到这里前已等了 pace().roundEnd）。 */
  function settleOnTable(then) {
    for (let s = 0; s < 4; s++) {
      els.seats[s].classList.remove('is-turn');
      const tot = els.seats[s].querySelector('.gz-total');
      rollNumber(tot, match.totals[s]);
      tot.classList.toggle('neg', match.totals[s] < 0);
      tot.classList.toggle('pos', GZGREEN && match.totals[s] > 0);
    }
    renderHand();   // 手牌已空：出牌键收起
    schedule(then, reduceMotion() ? 300 : SETTLE_HOLD);
  }

  function teamLead(scores) { const [a, b] = TM.sums(scores); return a - b; }   // 我们队比他们队多几分
  function roundEndSound(mine) { snd(mine > 0 ? 'win' : mine < 0 ? 'lose' : 'even'); }
  /* 一盘结束按这一盘的名次放（不看最后一局）：累计分并列最高 = 赢，并列最低 = 输（规则里并列最低都当猪；
   * 「不设终点」被叫停不评猪，垫底也放输），中间两名 = 平；四家同分 = 平。观战没有「我」，放平 */
  function matchOutcome() {
    if (match.online && watching()) return 'even';
    if (match.team) { const x = teamLead(match.totals); return x > 0 ? 'win' : x < 0 ? 'lose' : 'even'; }
    const t = match.totals, hi = Math.max(...t), lo = Math.min(...t);
    if (hi === lo) return 'even';
    return t[0] === hi ? 'win' : t[0] === lo ? 'lose' : 'even';
  }
  function matchEndSound() { const o = matchOutcome(); if (GZPV === 'final-c') snd('finale', 0, o); else snd(o); }

  /* ───── AI 调度：优先后台线程，失败就在主线程算 ───── */

  // 高手 2026-12-15 起是「像人一样记牌」版（gongzhu-ai.js hardMemPolicy）；?gzhard=0：单机用回原来完整记牌的高手，组队用回 2026-12-26 换新网络以前的高手
  const HARD_OLD = new URLSearchParams(location.search).get('gzhard') === '0';
  const tierFor = (t, team) => (HARD_OLD && t === 'hard' ? (team ? 'teamHardOld' : 'hardFull') : team ? TM.tier(t) : t);   // 组队：同一档里会配合队友的那种
  const aiTier = (t) => tierFor(t, !!(match && match.team));
  let worker = null, workerOk = true, reqId = 0;
  const pending = new Map();
  /* 后台线程卡住（多半是网络文件下到一半不动了）：以前会一直等，机器人永远不出牌（2026-12-22 边界排查）。
   * 这么久没有任何回音就改用本机现成的算法，迟到的结果丢掉；它哪天回了话再接着用它。
   * 平时高手一手最多约 0.1 秒（电脑上量的），慢十几倍的手机也远不到这个数 */
  const AI_WAIT = 4500;
  let aiHeard = 0, aiStuck = false;
  function askWorker(w, msg, local, late) {
    if (aiStuck) return Promise.resolve(late());
    return new Promise((resolve) => {
      const id = ++reqId, t0 = performance.now();
      let t = 0;
      const check = () => {
        const left = AI_WAIT - (performance.now() - Math.max(t0, aiHeard));   // 前面还有别人的在算：从它最近一次回话起算
        if (left > 0) { t = setTimeout(check, left); return; }
        pending.delete(id); aiStuck = true;
        resolve(late());
      };
      pending.set(id, (data) => { clearTimeout(t); resolve(local(data)); });
      t = setTimeout(check, AI_WAIT);
      w.postMessage(Object.assign({ id }, msg));
    });
  }
  function getWorker() {
    if (!workerOk || typeof Worker === 'undefined') return null;
    if (worker) return worker;
    try {
      worker = new Worker('/assets/js/games/gongzhu-ai-worker.js?v=' + (window.GZ_BUILD || VERSION));
      worker.onmessage = (e) => { aiHeard = performance.now(); aiStuck = false; const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); p(e.data); } };
      worker.onerror = () => { workerOk = false; worker = null; for (const [, p] of pending) p({}); pending.clear(); };
    } catch (_) { workerOk = false; worker = null; }
    return worker;
  }
  /* 大师的帮手（组队 2026-12-28，经典 12-29）：有富余的核就多开几条后台线程，同一步各猜各的手牌、合起来挑，不多等也能多猜几倍。
   * 自己、画面各留一个核；核少、内存小的不开。帮手没备好、没回话都不碍事，那条后台线程自己照样算完 */
  let crewed = null, mates = [], crewFor = {};
  function crew(tier) {
    const w = getWorker(), n = Math.min(3, (navigator.hardwareConcurrency || 1) - 2);
    if (!w || (crewed === w && crewFor[tier]) || n < 1 || (navigator.deviceMemory || 8) < 3 || typeof MessageChannel === 'undefined') return;
    if (crewed !== w) { mates.forEach((h) => h.terminate()); mates = []; crewFor = {}; crewed = w; }   // 原来那条后台线程出过错、换了新的
    crewFor[tier] = 1;
    for (let i = 0; i < n; i++) try {   // 经典、组队都打过的：同几条线程两档都帮
      const h = mates[i] || new Worker('/assets/js/games/gongzhu-ai-worker.js?v=' + (window.GZ_BUILD || VERSION)), ch = new MessageChannel();
      h.onerror = () => {};
      mates[i] = h;
      h.postMessage({ kind: 'join', tier }, [ch.port2]);
      w.postMessage({ kind: 'crew', tier }, [ch.port1]);
    } catch (_) { return; }
  }
  /* 先把机器人要用的网络下好（2026-12-13）：见 gongzhu-ai-worker.js 的 warm。下好了的不会重下；没下成的每一局开头再试（startRound） */
  function warmAi(tiers, team) {
    const want = (tiers || []).filter((t) => t === 'master' || t === 'hard' || t === 'normal').map((t) => tierFor(t, team));
    if (!want.length) return;
    const w = getWorker();
    if (!w) return;
    const big = want.filter((t) => t === 'master' || t === 'teamMaster');
    w.postMessage({ kind: 'warm', tiers: want, heart: big.length > 0 && (coverOn || !match ? settings.hearts : match.rules.hearts) === 'classic' });
    if (!coverOn) big.forEach(crew);   // 开打了才开，停在主菜单时先不占内存
  }
  // 没有后台线程时在主线程上算：大师一步要想很久，会卡住画面，换成高手
  const lighter = (t) => (t === 'master' || t === 'hardFull' ? 'hard' : t === 'teamMaster' ? 'teamHard' : t);
  function chooseLocal(r, seat, tier) {
    return AI.policyForTier(lighter(tier))(r, seat, R.makeRng((Math.random() * 2 ** 31) | 0));
  }
  function chooseAi(r, seat, tier) {
    tier = aiTier(tier);
    const w = getWorker();
    if (!w) return Promise.resolve(chooseLocal(r, seat, tier));
    return askWorker(w, { round: r, seat, tier, seed: (Math.random() * 2 ** 31) | 0 },
      ({ card }) => (card >= 0 && R.legalFor(r, seat).includes(card) ? card : chooseLocal(r, seat, tier)), () => chooseLocal(r, seat, tier));
  }
  function exposeLocal(r, seat, tier) {
    return AI.exposerForTier(tier)(r, seat, R.makeRng((Math.random() * 2 ** 31) | 0));
  }
  function chooseExpose(r, seat, tier) {
    tier = aiTier(tier);
    const ok = (cards) => Array.isArray(cards) && cards.every((c) => R.EXPOSABLE.includes(c) && r.hands[seat].includes(c));
    const w = getWorker();
    if (!w) return Promise.resolve(exposeLocal(r, seat, tier));
    return askWorker(w, { kind: 'expose', round: r, seat, tier, seed: (Math.random() * 2 ** 31) | 0 },
      ({ cards }) => (ok(cards) ? cards : exposeLocal(r, seat, tier)), () => exposeLocal(r, seat, lighter(tier) === 'hard' ? 'hardLite' : tier));   // 高手没有网络时要模拟 300 次，在主线程上会卡住画面：用 30 次的
  }

  /* ───── 弹窗 ───── */

  // 正文里的 ♠♥♦♣ 后面补一个「按文字显示」的变体选择符，免得安卓把它们画成彩色 emoji
  function textSuits(html) { return String(html).replace(/([♠♥♦♣])(?!\uFE0E)/g, '$1\uFE0E'); }
  /* 弹窗统一三段：标题钉在顶上、最后一排按钮钉在底下，只有中间内容滚动；打开时从内容的最上面看起。
   * 点弹窗外面 / Esc = 点它的「好 / 取消 / 知道了」（[data-close]）；没有这个键的（结算）必须点按钮选。
   * 叠在弹窗上面的确认框 / 小窗另走一层（askConfirm / subBox） */
  /* 不是我点出来、自己冒出来的弹窗（房主的提议、改了规则）：刚弹出来 0.6 秒里的点按和回车不算。手指正按向底下的「准备下一局」、
   * 弹窗这时候到，「同意」刚好盖在同一个地方，一下就把全桌的分数清零了（2026-12-26 刁钻测试第七轮） */
  function unasked(d) {
    const t = performance.now(), keys = new Set(d.querySelectorAll('button'));
    const stop = (e) => { if (performance.now() - t < 600 && keys.has(e.target.closest('button'))) { e.preventDefault(); e.stopImmediatePropagation(); } };
    d.addEventListener('click', stop, true);
    setTimeout(() => d.removeEventListener('click', stop, true), 700);
  }
  function openDialog(html, onMount) {
    const d = els.dialog;
    d.className = 'gz-dialog';   // 上一个弹窗加的样式（暂停页等）不带过来
    POP.strip(d);
    d.style.minHeight = '';
    d.innerHTML = textSuits(html);
    const head = d.firstElementChild && d.firstElementChild.tagName === 'H2' ? d.firstElementChild : null;
    const foot = [...d.children].reverse().find((x) => x.classList.contains('gz-actions')) || null;
    const body = document.createElement('div');
    body.className = 'gz-dialog-body';
    [...d.children].forEach((x) => { if (x !== head && x !== foot) body.appendChild(x); });
    d.insertBefore(body, foot);
    if (foot) foot.classList.add('gz-dialog-foot');
    els.mask.hidden = false;
    closeMenu();   // 菜单正开着时弹窗自己来了（房主改规则、这一局打完）：菜单浮在弹窗上面，会盖掉半张
    if (social) social.close();   // 道具面板 / 说一句也收：不收会从结算页后面露出一截（2026-12-26 刁钻测试）
    if (nextBar) nextBar.hidden = true;
    pauseClock();
    if (guideCur) guideHide(false);   // 弹窗 = 要我表态：实战引导先收起、不算看过
    if (onMount) onMount(d);
    const nm = d.querySelector('h2, h3');   // 读屏：弹窗要有名字，不然只念「对话框」。没有标题的两张自己写
    d.setAttribute('aria-label', (nm && nm.textContent.trim()) || (d.classList.contains('is-nm2') ? '名字和头像' : d.classList.contains('is-pause') ? '暂停' : '提示'));
    body.scrollTop = 0;
    // ?gzsize=b：领奖台入场时人从上面落下来，会被误判成要滚动（底下多一道线、放完又收掉，框跳 7px）——放完 runFinIntro 会再判一次
    if (!(GZSIZE && d.classList.contains('is-intro'))) d.classList.toggle('is-scroll', body.scrollHeight > body.clientHeight + 1);
    if (GZSIZE && match && d.classList.contains('is-settle') && !(GZFIT && d.classList.contains('is-final'))) match.settleH = Math.max(GZFIT ? 0 : match.settleH || 0, Math.round(d.getBoundingClientRect().height));
    const first = d.querySelector('[data-autofocus]') || d.querySelector('button');
    if (first && !(d.classList.contains('is-settle') && panelOn())) first.focus({ preventScroll: true });   // 结算页垫在「我的」/ 商店底下弹出来：别抢焦点，免得回车按到「下一局」
  }
  /* 「我的」/ 商店 / 战绩 / 勋章这些盖住整页的面板（各自挂在 body 上，不走 openDialog） */
  function panelOn() { return [...document.querySelectorAll('body > .gzmp, body > .gzmp-mask, body > .gzmd-up, body > .gzs, body > .gzsh-vpop, body > .gzfb, #sa-overlay.open')].some((x) => !x.hidden && x.getClientRects().length); }
  // 整页面板开着：单机的钟（明牌 15 秒）停住，关掉再走（2026-12-22 边界排查：以前只有弹窗和菜单才停）
  new MutationObserver(() => {
    if (clock.seat < 0 || !match || match.online) return;
    if (panelOn()) pauseClock();
    else if (els.mask.hidden && [subMask, noticeEl, menuPanel].every((x) => !x || x.hidden)) resumeClock();
  }).observe(document.body, { childList: true });
  /* 结算页和改名 / 规则 / 设置共用这一个弹窗：被它们顶掉以后，关上要回到结算页，不然牌桌上一颗键都没有（2026-12-22 边界排查）。
   * 联机两局之间另有「准备下一局」那一排键，不用管；盘终没有，一样要回来 */
  let settleSeen = null;   // 结算页已经弹过的那一局（match.last）：分还在桌上数的时候不提前弹
  function backToSettle() {
    if (!els.mask.hidden || coverOn || !match || match.round || !match.last || match.last !== settleSeen || match.tutorial || match.demo || match.lobby || (match.online && !match.over)) return;
    showSettlement();
  }
  // 键盘 Tab 只在开着的弹窗里转，不走到底下的顶栏、手牌上
  function trapTab(e) {
    const on = (x) => !!x && !x.hidden;
    const box = on(noticeEl) ? noticeEl : on(subMask) ? subMask : on(els.mask) && (!panelOn() || els.app.classList.contains('gzmp-over')) ? els.dialog : null;
    if (!box) return;
    const fs = [...box.querySelectorAll('button, input, textarea, select, a[href], summary, [tabindex]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length);
    const i = fs.indexOf(document.activeElement), to = e.shiftKey ? (i <= 0 ? fs.length - 1 : -1) : i < 0 || i === fs.length - 1 ? 0 : -1;
    if (!fs.length) e.preventDefault();
    else if (to >= 0) { e.preventDefault(); fs[to].focus(); }
  }
  function closeDialog() {
    const back = !els.mask.hidden && !els.dialog.classList.contains('is-settle');
    // 输入框还拿着焦点 / 选区就被整个拿掉：微信会把「搜一搜 / 复制」留在屏幕上，先收掉
    const a = document.activeElement;
    if (a && els.dialog.contains(a) && a.blur) a.blur();
    clearSelection();
    try { if (mePv && mePv.stopFly) mePv.stopFly(els.dialog); } catch (_) {}   // 结算 / 领奖台上还在飞的金币跟着弹窗一起收掉
    closeSub(); els.mask.hidden = true; els.dialog.innerHTML = ''; resumeClock();
    if (!revStays()) closeReview();   // 换了别的：跟着收
    if (ROOM2 && online) syncNextBar();
    if (back) Promise.resolve().then(backToSettle);   // 等这一下点击做完：接着开局 / 回主页 / 换别的弹窗的就不用回
  }
  function dismissDialog() {
    if (els.mask.hidden) return;
    const close = els.dialog.querySelector('[data-close]');
    if (close) close.click();
  }

  /* 会员名字的颜色和小皇冠（gongzhu-shop-pv.js markVn）：弹窗里的名字一写进去就上好，再量名字、排吃牌。
   * 2026-12-24 用户：点开某一局的详细信息，会员色和皇冠晚一拍才出来——那个小窗不在它盯着的地方，要等 250ms 一次的巡查，吃牌还会被皇冠顶得往右一跳 */
  const dyeNames = () => { if (window.GongzhuShopPv && GongzhuShopPv.names) GongzhuShopPv.names(); };
  // 结算页 / 某一局明细的一行：画这家这一局吃的牌；挤得看不清、或压到名字，就换成吃牌单独一行
  const rowKey = (row) => row.clientWidth + '/' + els.app.style.getPropertyValue('--u');   // 牌面大小也要算进去：窗口从宽变窄，先按宽排好了行、牌才重新量大小，只看宽度就不再重排（2026-12-27 刁钻测试第五十二轮）
  function rowCaps(row, h) {
    const box = row.querySelector('.gz-res-caps'), cap = h.captured[+row.dataset.seat];
    row.dataset.dbl = dblTone(cap, h.ctx);
    row.gzH = h; row.gzW = rowKey(row);   // 宽度、牌面大小变了要重排，见 refitCaps
    const draw = () => {
      renderCaps(box, cap, null, h.ctx);
      const sc = box.querySelector('.gz-cap-score');
      if (sc) sc.remove();
    };
    draw();
    if (fanSqueezed(box)) { row.classList.add('is-stack'); draw(); }
    if (GZNAME && !row.classList.contains('is-stack') && capsHitName(row)) { row.classList.add('is-stack'); draw(); }   // 见 GZNAME
  }
  /* 打完复盘（2026-12-24 用户：不做实时提示，改成打完复盘，所有人免费；同天点了上线，?gzrev=0 回到没有这颗键）：每局结算页「下一局」左边、「分数」里某一局的明细底下各一颗「复盘」，
   * 点开一整页（gongzhu-review.js），看这一局最可惜的几手。一局打完就能从出牌记录还原四家的牌，不用另外问服务器 */
  const GZREV = new URLSearchParams(location.search).get('gzrev') !== '0';
  function revOf(r, subs) { try { return revLog(r, subs); } catch (_) { return null; } }   // 记不全就不给复盘，别耽误结算
  function revLog(r, subs) {
    const plays = [].concat(...r.history.map((h) => h.plays.map((p) => [p.seat, p.card])));
    if (r.history.length !== 13 || plays.length !== 52 || plays.some((p) => !(p[1] >= 0 && p[1] < 52))) return null;   // 中途进房、没看全的：不给
    return { plays, exposed: r.exposed.map((e) => [e[0], e[1]]), leader: r.history[0].leader, mustLead: r.mustLead, rules: r.rules, exMe: !!match.exMe, team: !!match.team, tiers: fbTiers(), auto: r.history.map((h, i) => (h.plays.some((p) => p.seat === 0 && subs.includes(p.card)) ? i : -1)).filter((i) => i >= 0) };
  }
  const canRev = (h) => !!(GZREV && window.GongzhuReview && window.GongzhuRidge && h && h.rv && h.rv.auto.length < 13 && (match.online || !match.team === !h.rv.team) && !match.tutorial && !match.demo && !watching());   // team 对不上 = 加上组队复盘以前存的那一局，按个人评会评错；联机两局之间能换玩法，照那一局的玩法评
  /* 「反馈」（2026-12-27 用户：机器人打得特别蠢的一步，能点出来发给我们；gongzhu-feedback.js，?gzfb=0 没有这一条）。
   * 牌局菜单里一条、复盘页右上角一颗：一轮一轮翻，点机器人那张牌，发送。发的是「打到现在的整局牌 + 哪张牌」，存在服务器 gz:fb，拿来改机器人。
   * 联机这一局还没打完时，别家的牌网页不知道，只发是哪张牌，整局牌由服务器自己拿 */
  function fbTiers() { return [0, 1, 2, 3].map((l) => { if (!match.online) return l ? seatTier(l) : null; const p = playerAt(srv(l)); return p && p.isAi ? p.aiLevel : null; }); }
  // h = 复盘的那一局；不给 = 牌桌上正打着的，这一局机器人还没出过牌就用刚打完的那一局。没有机器人的牌可挑 = null
  function fbSrc(h) {
    if (!window.GongzhuFeedback || !NET || !NET.fb || !match || match.tutorial || match.demo || match.lobby || watching()) return null;
    const seats = (tiers, tricks, exposed) => tiers.some((t, s) => t && (exposed.some((e) => e[1] === s) || tricks.some((T) => T.some((p) => p[0] === s))));
    const r = h ? null : match.round, of = (ps) => ps.map((p) => [p.seat, p.card]);
    if (r) {
      const tricks = r.history.map((x) => of(x.plays)).concat(r.trick.length ? [of(r.trick)] : []), tiers = fbTiers(), exposed = r.exposed.map((e) => [e[0], e[1]]);
      if (seats(tiers, tricks, exposed)) return { live: true, roundNo: match.roundNo, tricks, exposed, tiers, team: !!match.team, faces: AVATARS, names: NAMES, rules: r.rules, mustLead: r.mustLead, leader: tricks.length ? tricks[0][0][0] : r.turn,
        left: r.hands.map((x) => x.slice()) };   // 翻着的时候机器人可能还在往下打：手里的牌也照点开这一刻的
    }
    const last = h || match.last, v = last && last.rv;
    if (!v || !v.tiers) return null;   // 加上「反馈」以前存的那一局，不知道谁是机器人
    const tricks = Array.from({ length: 13 }, (_, i) => v.plays.slice(i * 4, i * 4 + 4));
    return seats(v.tiers, tricks, v.exposed) ? { roundNo: last.roundNo, old: !h, tricks, exposed: v.exposed, tiers: v.tiers, team: v.team, faces: v.av || AVATARS, names: v.nm || NAMES, rules: v.rules, mustLead: v.mustLead, leader: v.leader, left: [[], [], [], []] } : null;
  }
  function openFeedback(src, at) {
    if (!src) return;
    window.GongzhuFeedback.open({ src, at, card: (c, cls, stack) => cardHtml(c, cls.trim().split(/\s+/), stack), face: (s) => { const f = faceHtml(src.faces[s]); return src.team && TM ? TM.dress(f, s % 2) : f; },
      send: (fb) => sendFeedback(src, fb), fail: (e) => toast(NET.message(e)), wait: POP.wait });
  }
  async function sendFeedback(src, fb) {
    const my = online, onl = !!match.online;
    if (src.live && onl) {
      try { return await NET.act(my.code, my.token, 'fb', { round: src.roundNo, fb }); } catch (e) {
        // 挑牌的工夫这一局打完了、下一局都发了：牌都摊开了，整局由网页发
        const t0 = src.tricks[0], done = () => { const l = online === my && match && match.last, v = l && l.roundNo === src.roundNo && l.rv; return v && (!t0 || v.plays[0][1] === t0[0][1]) ? v : null; };
        for (let i = 0; e.error === 'stale_trick' && !done() && i < 20; i++) await new Promise((ok) => setTimeout(ok, 400));   // 牌桌上还在补着打，没走到结算：等它一会儿
        const v = done();
        if (e.error !== 'stale_trick' || !v) throw e;
        src = Object.assign({}, src, { tricks: [v.plays], left: [[], [], [], []] });
      }
    }
    const plays = [].concat(...src.tricks), hands = src.left.map((x) => x.slice()), pid = HL && HL.pid();
    plays.forEach((p) => hands[p[0]].push(p[1]));
    return NET.fb(Object.assign({ v: 1, src: onl ? 'online' : 'solo', id: 'f' + Math.random().toString(16).slice(2, 14), ver: (HL && HL.ver) || 'dev', at: Date.now(), roundNo: src.roundNo, rules: src.rules,
      tiers: src.tiers, human: [0, 1, 2, 3].filter((s) => !src.tiers[s]), hands, leader: src.leader, mustLead: src.mustLead, exposed: src.exposed, plays: plays.map((p) => [p[0], p[1], 0]), team: !!src.team, fb }, pid ? { pids: [pid, null, null, null] } : {}));
  }
  const REV_IC = '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.3 7.7A9.2 9.2 0 1 1 2.8 12.7"/><path d="M3.3 3.3l.8 4.8 4.7-.7"/><g fill="currentColor" stroke="none"><ellipse cx="9" cy="13" rx="1.8" ry="2.9"/><ellipse cx="15" cy="13" rx="1.8" ry="2.9"/></g></svg>';
  const REV_BTN = '<button type="button" class="gz-btn" data-rev>' + REV_IC + '复盘</button>';
  function openReview(h, next) {
    window.GongzhuReview.open({ rv: h.rv, roundNo: h.roundNo, faces: (h.rv.av || AVATARS).map((a, s) => (h.rv.team && TM ? TM.dress(faceHtml(a), s % 2) : faceHtml(a))), names: (h.rv.nm || NAMES).slice(), next, fb: fbSrc(h) ? (t) => openFeedback(fbSrc(h), t) : null, closed: () => { reviewing(false); afterReview(); },
      B: { R, card: (c, cls, stack) => cardHtml(c, cls.trim().split(/\s+/), stack) } });
    reviewing(true);
  }
  const revOpen = () => !!(window.GongzhuReview && window.GongzhuReview.page());
  /* 看着复盘时不拿弹窗盖他（2026-12-26 用户报：「结束这一盘」会挡住别的玩家的复盘）：要他表态的提议、领奖台上的新勋章都等他看完、回到结算页再弹。
   * 服务器那边表态的钟也在等他（VOTE_REV_MS） */
  function afterReview() {
    setTimeout(() => {
      if (revOpen()) return;
      if (GZVOTE && online && online.inGame && online.st && online.st.game && match && match.online && !match.lobby) syncVote();
      if (match && match.mdHeld && !coverOn && !els.mask.hidden && els.dialog.classList.contains('is-final') && !feeOn) { match.mdHeld = false; mePv.medals(); }
    }, 350);
  }
  // 领奖台上该弹勋章了：正看着复盘就先记下，见 afterReview
  function showMedals() { if (revOpen() && match && !coverOn) match.mdHeld = true; else mePv.medals(); }
  function closeReview() { if (window.GongzhuReview) window.GongzhuReview.close(); }
  /* 联机两局之间、盘终（2026-12-25 用户报：队友正看着复盘，被我一点「准备下一局」关掉了）：房主叫停、改规则、断线重连、回等人页都不关他的复盘，
   * 只有真的又发牌了才关。这时房间本来就在等他：打开复盘 = 没准备（见 reviewing） */
  const revStays = () => !!(revOpen() && online && match && match.online && !match.round);
  /* 结算：每家一行 = 名字 · 吃牌（同一套小牌陈列） · 本局 · 累计；不写算式文字 */
  function showSettlement() {
    const last = settleSeen = match.last;
    if (!match.round) syncHeartsX2();
    const podium = match.over && !match.tutorial && ((GZPV && GZPV !== 'final-c') || (GZEND && mePv));
    /* ?gzlast=b（2026-12-08 用户）：最后一局也先出这一局的结算页（条 + 本局积分），点「看排行榜」再出名次领奖台（名次奖）——两步各算各的 */
    const lastStep = podium && GZLAST && GZRES && last && match.finStep !== last.roundNo;
    if (podium && !lastStep) { showFinal(); return; }
    const over = match.over && !lastStep;   // 最后一局的那一页：按普通一局排、不评猪
    const losers = lastStep ? [] : match.online || match.losers ? match.losers || [] : match.over ? R.matchLosers(match.totals) : [];   // 演示「叫停」时 losers = []
    const cls = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : '');
    // 自己永远在最上面；其余三家按分从高到低（整盘结束按累计，平时按本局），同分按出牌顺序（下家 → 对家 → 上家）
    // 2026-12-13 用户：按累计分排（GZRANK 下每局都按累计，不按这一局的加减）
    const key = (s) => (over || GZRANK ? match.totals[s] : last.scores[s]);
    // ?gzrank=b（2026-12-12 用户）：自己不固定在最上面，四家一起按真实名次排；和别人同分时自己排前面（a − b 让 0 号座先）
    // ?gzrank=c（2026-12-14 用户：结算页视线总先落第一行，自己不在第一行还得找）：自己永远第一行，其余三家按累计分排（同分按出牌顺序）
    const order = GZRANK === 'c' ? [0].concat([1, 2, 3].sort((a, b) => match.totals[b] - match.totals[a] || a - b)) : GZRANK ? [0, 1, 2, 3].sort((a, b) => key(b) - key(a) || a - b) : [0].concat([1, 2, 3].sort((a, b) => key(b) - key(a) || a - b));
    const mine = key(0);
    const meRow = (s) => s === 0 && !watching();   // 观战时 0 号座是被看的那家，不是「我」
    const rows = order.map((s) =>
      '<div class="gz-res-row' + (meRow(s) ? ' me is-' + (mine > 0 ? 'up' : mine < 0 ? 'down' : 'even') : '') + (losers.includes(s) ? ' loser' : '') + '" data-seat="' + s + '">' +
      '<span class="gz-res-name">' + esc(NAMES[s]) + (losers.includes(s) ? '<span class="gz-pig-badge">猪</span>' : '') + '</span>' +
      '<span class="gz-res-caps gz-caps"></span>' +
      '<span class="gz-res-n gz-num ' + cls(last.scores[s]) + '">' + signed(last.scores[s]) + '</span>' +
      '<span class="gz-res-n gz-res-tot gz-num ' + cls(match.totals[s]) + '">' + signed(match.totals[s]) + '</span></div>').join('');
    if (match.tutorial) { tutTrk('done'); tutLearned(); }
    const title = match.tutorial ? (GZTEACH ? '恭喜你！<small>' + (match.adv ? '学完了「明牌教程」' : '成功入门「拱猪」') + '</small>' : match.adv ? '明牌教程完成' : '恭喜，学会了基本玩法') : over ? finalTitle(losers) : '第 ' + last.roundNo + ' 局';
    const table = match.team ? teamBars(last) : GZRES ? resBars(order, last, losers, meRow) :
      '<div class="gz-res"><div class="gz-res-row gz-res-head"><span></span><span></span><span class="gz-res-n">本局</span><span class="gz-res-n">累计</span></div>' + rows + '</div>';
    const canClose = !lastStep && settleClosable();
    openDialog(
      '<h2>' + title + '</h2>' + (canClose ? '<button type="button" class="gzr2-x" data-close aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>' : '') + econStrip(last) + table +
      (match.tutorial && match.adv && !GZLEARN ? '<p class="gz-tut-tip">' + inlineCards(TADV().TIP) + '</p>' : '') +   // ?gzlearn=b：进阶教程完成页不加说明（用户 2026-12-09）
      '<div class="gz-actions">' + (lastStep ? '<button type="button" class="gz-btn gz-btn-primary" data-act="to-final" data-autofocus>' + (match.team ? '查看结果' : '查看排行榜') + '</button>' : settleActions()) + '</div>',
      (d) => {
        const go = d.querySelector('.gz-dialog-foot .gz-btn-primary');
        if (canRev(last) && go && (lastStep || !match.over)) {
          (d.querySelector('[data-act="end-match"]') || go).insertAdjacentHTML('beforebegin', REV_BTN);
          go.parentNode.classList.add('has-rev');
          d.querySelector('[data-rev]').addEventListener('click', () => openReview(last, match.online && !match.over ? { label: '返回', go: () => {} }   // 联机两局之间：看完回结算页，自己再点准备（2026-12-25 用户报：看完复盘，游戏自己进了下一局——那颗键就是「准备下一局」，和「下一处」在同一个位置）
            : { label: go.textContent, go: () => { if (go.isConnected && !go.disabled) go.click(); } }));
        }
        // 默认一行：名字 · 吃牌 · 本局 · 累计。谁的牌在这一行里挤得看不清，谁就换成「名字和分数一行、吃牌放下一行」，
        // 下一行还放不下就把红桃扇再挪到第三行；放得下的人照旧一行，不硬撑开
        settleBox(d);
        if (GZTEACH && match.tutorial) d.classList.add('is-tutend');
        if (window.GongzhuDay && window.GongzhuDay.settle) window.GongzhuDay.settle(d);   // 顶上的布景，跟着桌布走（?gzst=0 回旧）
        if (match.team) TM.stage(d); else if (GZRES) growBars(d);
        renderReadyMarks(); if (online) syncEndMatch();
        dyeNames();   // 先摆好皇冠再排吃牌：以前量的时候还没有皇冠，窄屏上六字会员名那一行的吃牌会被顶到分数上
        d.querySelectorAll('.gz-res-row[data-seat], .gzb-row[data-seat]').forEach((row) => rowCaps(row, last));
        if (match.over && GZPV === 'final-c' && !match.tutorial) finalMarks(d, losers);
        econRoundAnim(d, last);
        if (lastStep) d.querySelector('[data-act="to-final"]').addEventListener('click', () => { match.finStep = last.roundNo; if (GZFIT) match.settleH = Math.round(d.getBoundingClientRect().height); showFinal(); });   // 以点下去那一刻的真实高度起步（会员小皇冠是弹出后才补上的，窄屏会多挤出一行）
        else bindSettle(d);
        if (canClose) { d.classList.add('gzr2-closable'); d.querySelector('.gzr2-x').addEventListener('click', () => { closeDialog(); syncNextBar(); }); }
        if (GZTUT_PV && (!match.tutorial || (tut && tut.short)) && !match.online && !match.demo && !AUTO && !guideSeen('settle')) {
          after(() => { if (!els.mask.hidden && d.querySelector('.gz-res')) guideShow({ key: 'settle', text: '每一行是一家：吃到的分牌、这一局的分、累计的分。', at: 'settle' }); }, 350);
        }
      }
    );
  }
  // 一盘打完，顶上始终只写「排行榜」（用户 2026-12-07 定；以前写「X 当了猪」/「这一盘结束」）
  function finalTitle() { return '排行榜'; }
  // ?gzteach=b 学完那页右边的键（2026-12-22 用户）：对局里进来的「回到对局」= 接着打那一盘；主页面进来的「上桌开打」= 回主页面，「单机」键发光引他自己去点（inviteSolo）
  const tutDoneLabel = () => (tutBack() ? '回到对局' : '上桌开打');
  function settleActions() {
    return match.online ? onlineSettleActions()
      : match.tutorial && match.adv ? '<button type="button" class="gz-btn gz-btn-primary" data-act="tut-done" data-autofocus>' + (GZTEACH ? tutDoneLabel() : GZLEARN ? '学完了' : '开始对局') + '</button>'
      : match.tutorial ? '<button type="button" class="gz-btn" data-act="tut-adv">' + (GZTEACH ? '继续「明牌教程」' : '明牌教程') + '</button>' +
        '<button type="button" class="gz-btn gz-btn-primary" data-act="tut-done" data-autofocus>' + (GZTEACH ? tutDoneLabel() : GZLEARN ? '学完了' : '开始第一盘') + '</button>'
      : match.over ? '<button type="button" class="gz-btn" data-act="home">回到主页面</button><button type="button" class="gz-btn gz-btn-primary" data-act="again" data-autofocus>再来一盘</button>'
      : (GZQUIT && !match.demo ? quitBtn() : '') + '<button type="button" class="gz-btn gz-btn-primary" data-act="next" data-autofocus>下一局</button>';
  }
  // ?gzrelief=b：单机积分场一盘中途，余额不够「输一局最多输的」（普通 500 / 高手 1,500）→ 点「下一局」先弹救济粮卡（键一直是红的，2026-12-12 用户）
  function soloShort() {
    const ec = mePv && mePv.econ;
    return !!(ec && ec.relief && match && match.econ && match.econ.n && !match.online && !match.demo && !match.tutorial && !match.over && mePv.coins() < ec.midLine(match.econ.tier));
  }
  function bindSettle(d) {
    if (match.online) { bindOnlineSettle(d); return; }
    d.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', (e) => {
      if (match.demo && finDemoReplay) { finDemoReplay(); return; }   // 盘终演示：按钮只是重播
      if (e.currentTarget.dataset.act === 'next' && soloBots() && soloStale(match)) { closeDialog(); playSolo(match); return; }   // 别的标签页已经打到后面去了：接那边的
      // ?gzrelief=b：「再来一盘」松露不够这一场——以前悄悄换到够得着的场，现在弹救济粮卡（领够了「开始」/ 去够得着的场 / 取消留在领奖台）
      const ec = mePv && mePv.econ;
      if (e.currentTarget.dataset.act === 'again') keepTier();
      // 2026-12-12 用户：点了这一页的「下一局」也变灰，等卡上领够了两颗一起变红；卡上的「下一局」直接开下一局
      if (e.currentTarget.dataset.act === 'next' && soloShort()) {
        const nb = e.currentTarget;
        nb.classList.add('is-off');
        const sync = () => { if (!nb.isConnected) { removeEventListener('gz-coins', sync); return; } nb.classList.toggle('is-off', soloShort()); };
        addEventListener('gz-coins', sync);
        ec.broke({ mode: 'mid', tier: match.econ.tier, go: () => { closeDialog(); startRound(); }, closed: sync });
        return;
      }
      const ab = e.currentTarget, again = () => feeFx(els.mask, ab, d.querySelector('.gzp-bal'), () => { closeDialog(); token++; setAutopilot(false); openNext(); });
      if (e.currentTarget.dataset.act === 'again' && ec && ec.relief && (match.econ || (match.team && TM.paid)) && ec.locked(settings.tier)) {
        ec.broke({ mode: 'start', tier: settings.tier, go: again, alt: (k) => { settings.tier = k; delete settings.botTiers; saveSettings(); again(); } });
        return;
      }
      if (e.currentTarget.dataset.act === 'again') { again(); return; }
      closeDialog();
      if (e.currentTarget.dataset.act === 'tut-adv') { finishBasicTutorial(); if (GZTEACH) tutDone(false); startTutorial(false, 'adv'); return; }
      if (e.currentTarget.dataset.act === 'tut-done') { endTutorial(); return; }
      if (e.currentTarget.dataset.act === 'home') { leaveFinishedSolo(); return; }
      if (e.currentTarget.dataset.act === 'quit') { save(); showCover(); return; }   // 单机退出 = 暂停：存着，主页面「继续」回到这一页
      startRound();
    }));
  }

  /* ───── 盘终收尾（预览中，?gzpv= 挑版本；见 GZPV） ─────
   * 每局结束仍是上面那张结算表；一盘打完改走这里：名次一眼看清、当猪的人头上落一只猪、最后才露出按钮。
   * 入场动画都在弹窗里（Web Animations + 少量定时音效），不超过 3 秒；放的时候点哪里都直接跳到最后的样子。
   * 名次按累计分「同分同名次」（1、1、3、4）；规则里并列最低都当猪；「不设终点」被房主叫停不评猪（losers 为空）。 */
  let finIntro = null;   // 入场动画放着时 = 跳过函数
  let finDemoReplay = null;
  function finalData() {
    const t = match.totals;
    const losers = match.online || match.losers ? match.losers || [] : R.matchLosers(t);
    const me = watching() ? -1 : 0;
    const order = [0, 1, 2, 3].sort((a, b) => t[b] - t[a] || a - b);
    const rank = (s) => 1 + t.filter((x) => x > t[s]).length;
    // 这一盘各家吃过几次猪 / 羊（联机里没看着打完的局没有明细：缺一局就不显示，免得少算）
    const hist = roundHistory();
    const full = hist.length > 0 && hist.every((h) => h.captured);
    const tally = [0, 1, 2, 3].map((s) => (full ? {
      pig: hist.filter((h) => h.captured[s].includes(R.PIG)).length,
      sheep: hist.filter((h) => h.captured[s].includes(R.SHEEP)).length,
    } : null));
    return { t, losers, me, order, rank, tally };
  }
  const MEDAL_C = [['#f6e3a8', '#c9a96e', '#8a6a2c'], ['#f4f4f2', '#b4b7bc', '#6f747b'], ['#f2c9a2', '#c98a55', '#7c4a22']];
  // 奖章：金 / 银 / 铜，不刻数字（颜色已经说明了）
  function medalSvg(i) {
    const [a, b, c] = MEDAL_C[i];
    return '<svg class="gz-medal" data-k="' + i + '" viewBox="0 0 28 34" aria-hidden="true"><path d="M8 1h6l-3 11H5z" fill="#b4392c"/><path d="M20 1h-6l3 11h6z" fill="#8f2c22"/>' +
      '<circle cx="14" cy="21" r="11" fill="' + b + '" stroke="' + c + '" stroke-width="1.4"/><circle cx="14" cy="21" r="7.4" fill="none" stroke="' + a + '" stroke-width="1.6"/>' +
      '<path d="M9.5 16.5a6.5 6.5 0 0 1 6-2.8" stroke="' + a + '" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/></svg>';
  }
  function pigOn(cls) { return '<span class="gz-fin-pig ' + (cls || '') + '" aria-hidden="true">' + ART.pig + '<i class="gz-fin-dust"></i><i class="gz-fin-dust"></i></span>'; }
  function tallyHtml(x) {
    if (!x) return '';
    const one = (k, n) => (n ? '<span class="gz-fin-tl is-' + k + '"><i>' + ART[k] + '</i>' + (n > 1 ? '<b class="gz-num">×' + n + '</b>' : '') + '</span>' : '');
    return one('pig', x.pig) + one('sheep', x.sheep);
  }
  // 乙一～乙三的猪 / 羊次数：用牌桌上同一套小牌面（Q♠ 猪、J♦ 羊），两次以上旁边写 ×n
  function cardTally(x) {
    if (!x) return '';
    const one = (c, k, n) => {
      if (!n) return '';
      const el = buildCard(c);
      el.classList.add('gz-mini');
      return '<span class="gz-fin-ct is-' + k + '">' + el.outerHTML + (n > 1 ? '<b class="gz-num">×' + n + '</b>' : '') + '</span>';
    };
    return one(R.PIG, 'pig', x.pig) + one(R.SHEEP, 'sheep', x.sheep);
  }
  // 乙三：猪盖成一枚朱印（方印里是同一只猪）
  function sealOn() { return '<span class="gz-fin-pig gz-fin-seal" aria-hidden="true"><span class="gz-seal-in">' + ART.pig + '</span><i class="gz-fin-dust"></i><i class="gz-fin-dust"></i></span>'; }
  // 猪从上面掉下来、落在头像上（压扁一下再弹回），落地「哼」一声、扬两团灰
  function dropPig(pig, at, stamp) {
    if (stamp) {   // 乙：像盖章——猪从大往下一按，落定略歪
      pig.animate([
        { transform: 'scale(2.6) rotate(-24deg)', opacity: 0, easing: 'ease-out' },
        { transform: 'scale(2.2) rotate(-20deg)', opacity: 1, offset: 0.25, easing: 'cubic-bezier(.55,0,.9,.5)' },
        { transform: 'scale(.86, .8) rotate(-6deg)', opacity: 1, offset: 0.72, easing: 'cubic-bezier(.3,.9,.4,1)' },
        { transform: 'rotate(-8deg)', opacity: 1 },
      ], { duration: 560, delay: at, fill: 'both' });
      pig.querySelectorAll('.gz-fin-dust').forEach((d, i) => d.animate([{ transform: 'translateX(0) scale(.3)', opacity: 0.9 }, { transform: 'translateX(' + (i ? 18 : -18) + 'px) scale(1.3)', opacity: 0 }],
        { duration: 420, delay: at + 400, easing: 'ease-out', fill: 'forwards' }));
      return at + 400;
    }
    // 从所在那一块的上沿外面掉进来（甲：台下那一片；丙：那一行；它们裁掉上沿以外的部分）——不从别人头上穿过去
    const box = pig.closest('.gz-fin-under, .gz-res-row, .gz-dialog-body');
    const pr = pig.getBoundingClientRect();
    const fall = Math.max(150, Math.round(pr.bottom - (box ? box.getBoundingClientRect().top : pr.top - 150)));
    const from = 'translateY(' + (-fall) + 'px) rotate(-18deg)';
    pig.animate([
      { transform: from, opacity: 1, easing: 'cubic-bezier(.55,0,.9,.5)' },
      { transform: 'translateY(0) rotate(4deg) scale(1.08, .82)', opacity: 1, offset: 0.62, easing: 'cubic-bezier(.3,.9,.4,1)' },
      { transform: 'translateY(-10px) rotate(-6deg)', opacity: 1, offset: 0.8, easing: 'cubic-bezier(.33,0,.67,.33)' },   // 弹起来那一下也按重力落回去
      { transform: 'none', opacity: 1 },
    ], { duration: 640, delay: at, fill: 'backwards' });
    pig.querySelectorAll('.gz-fin-dust').forEach((d, i) => d.animate([{ transform: 'translateX(0) scale(.3)', opacity: 0.9 }, { transform: 'translateX(' + (i ? 18 : -18) + 'px) scale(1.3)', opacity: 0 }],
      { duration: 420, delay: at + 390, easing: 'ease-out', fill: 'forwards' }));
    return at + 400;   // 落地的时刻
  }
  /* 放入场：anims 已在 d 里建好（带 delay）；ms 后收尾；sounds = [[时刻, 名字, 参数]] 用定时器排，跳过时一起取消 */
  /* 见 GZNM6：台子和人一站好（第四名那一行 1260 落定），就把我那根柱子从下往上、第四名那一行从左往右染成我的颜色，颜色爬到顶头像的圈再长出来。
   * 不等猪币（1700 起飞）：用户嫌等猪币走完才上色太慢，要半秒以内就开始。圈从 2000 起，正好接在第一名那圈金光散完之后（两段动画都管头像的 boxShadow） */
  function dyeMine(d) {
    const el = d.querySelector('.gzp-dye');
    if (!el) return;
    const row = !!el.closest('li'), av = el.closest('.is-me').querySelector('.gz-fin-av');
    const t = (delay, duration, easing) => ({ delay, duration, easing, fill: 'backwards' });
    // 首尾都写全：安卓微信的老内核不认只写一头的关键帧
    el.animate(row ? [{ backgroundPosition: '100% 0', boxShadow: 'inset 0 0 0 1.5px rgba(184, 106, 96, 0)' }, { backgroundPosition: '0 0', boxShadow: 'inset 0 0 0 1.5px rgba(184, 106, 96, 1)' }]
      : [{ backgroundPosition: '0 0' }, { backgroundPosition: '0 100%' }], t(1500, 1000, 'cubic-bezier(.4,.1,.4,1)'));
    av.animate(row ? [{ boxShadow: '0 0 0 2px var(--gz-ink-faint)' }, { boxShadow: '0 0 0 3px var(--mine)' }]
      : [{ boxShadow: '0 0 0 3px var(--pc), 0 0 0 3px var(--pc)' }, { boxShadow: '0 0 0 3px var(--pc), 0 0 0 6px var(--mine)' }], row ? t(1500, 600, 'ease-out') : t(2000, 600, 'ease-out'));
  }
  function runFinIntro(d, ms, sounds) {
    const foot = d.querySelector('.gz-dialog-foot');
    if (foot) foot.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.max(0, ms - 260), easing: 'ease-out', fill: 'backwards' });
    if (reduceMotion()) { d.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch (_) { /* */ } }); return; }
    match.finShown = true;
    d.classList.add('is-intro');
    const ids = sounds.map(([at, name, arg]) => setTimeout(() => snd(name, 0, arg), at));
    let tid = 0;
    const done = () => {
      if (finIntro !== skip) return;
      finIntro = null; clearTimeout(tid); ids.forEach(clearTimeout);
      d.classList.remove('is-intro');
      const body = d.querySelector('.gz-dialog-body');   // 入场时位移过的元素可能让 openDialog 误判成要滚动，放完重算一次
      if (body) d.classList.toggle('is-scroll', body.scrollHeight > body.clientHeight + 1);
      const b = d.querySelector('[data-autofocus]') || d.querySelector('button');
      if (b) b.focus({ preventScroll: true });
    };
    const skip = () => { d.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch (_) { /* */ } }); done(); };
    finIntro = skip;
    tid = setTimeout(done, ms);
    d.addEventListener('click', (e) => { if (finIntro === skip) { e.stopPropagation(); e.preventDefault(); skip(); } }, true);
  }
  /* ── ?gzend=b 领奖台的积分（示意数，等积分方案定；只记在「我的」那份假账 gz.mepv.v1 里）──
   * 名次奖：第一 +300、第二 +120、第三 0、第四 −150；当猪 −300（并列同名次同奖）。单机真打完才入账，演示 / 联机不记 */
  const END_PC = ['#c9a96e', '#a9adb5', '#c98a55'];
  const END_PAY = [300, 120, 0, -150], END_PIG = -300;
  const fmtN = (n) => Math.abs(n) > 5e14 ? '∞' : String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const signedPay = (n) => (n < 0 ? '−' : '+') + fmtN(n);
  function endPays(order, rank, losers) {
    const out = [0, 0, 0, 0];
    const ec = match.econ && match.econ.n && mePv && mePv.econ ? mePv.econ : null;   // 积分场：照场次、按实际打了几局的名次奖（第 4 名 = 当猪）
    order.forEach((s) => {
      out[s] = ec ? ec.prize(match.econ.tier, match.roundNo, losers.includes(s) ? 4 : rank(s)) : losers.includes(s) ? END_PIG : END_PAY[rank(s) - 1];
    });
    out.r = rank(0);   // 我的名次：跟着名次奖一起记进流水。并列最低的也照领奖台、战绩上写的那个名次；原来一律记第四名，三处对不上（2026-12-26 刁钻测试第二十五轮）
    if (ec && !match.demo && match.x2) out[0] *= 2;   // 付过加倍卡还没打完的那一盘（见 bookRound）：名次奖 / 当猪也 ×2（只算我自己）
    if (ec && !match.demo) out[0] = ec.half(out[0]);   // 余额不到 1 万：输的减半（只算我自己）
    // ?gzrelief=b：最多输到 0——入账前按余额封底，入账后（回来再看领奖台）照记下的数摆，不能再按已经是 0 的余额算一遍
    if (ec && !match.demo && ec.relief) out[0] = ec.floor(out[0]);
    if (!match.demo && match.endPaid && match.endPaid.my != null) out[0] = match.endPaid.my;
    return out;
  }
  // 我那格从 0 数上去，几枚金币飞进右上角的余额；放完冒出「看视频翻倍 / 少扣一半」（广告位，示意：点了直接按看完算）
  function bindEndPays(d, pays, me, intro, at = 1700) {   // at = 入场后多久猪币开始飞
    if (!pays || me < 0) return;
    const my = pays[me], tagEl = d.querySelector('[data-mypay]'), bal = d.querySelector('.gzp-bal');
    const ad = d.querySelector('[data-endad]');
    const fin = match.endPaid || (match.endPaid = { done: false, ad: false, bal: mePv.coins() });
    if (fin.my == null) fin.my = my;   // bal = 余额框里该显示的数（演示不入账，也照样数）
    const unreal = !!(match.demo || match.online);   // 先记下：金币飞完时可能已经回主页面、没有 match 了
    const book = (n, why) => { if (unreal) return; mePv.pay(n, why, pays.r); };   // 0 也记：流水要写得出第三名
    // 余额框最后一律写真实余额（演示不入账才用 fin.bal）：2026-12-10 用户——领奖台数字没跟着加、回主页又对不上
    const show = () => { if (tagEl) tagEl.querySelector('i').textContent = signedPay(fin.ad ? (my > 0 ? my * 2 : my - Math.round(my / 2)) : my); if (ad && !fin.ad) ad.hidden = false; if (bal) mePv.setCoins(unreal ? fin.bal : mePv.coins()); };
    // 名次奖入账后马上存档（连 endPaid 一起）：以前不存，领奖台上切走 / 微信把页面收掉再回来，会把名次奖再发一遍、余额框按旧数演
    // 正常打完的盘在 bookEnd 就入过账了；这里只剩演示（不真入账）
    if (!fin.done) { fin.done = true; fin.bal += my; book(my, my < 0 ? '当猪' : '名次奖'); save(); }
    if (!intro || !my) show();
    else {
      const b0 = (unreal ? fin.bal : mePv.coins()) - my;
      setTimeout(() => {
        if (!tagEl || !tagEl.isConnected) return;
        const t0 = performance.now(), dur = 700, i = tagEl.querySelector('i');
        const tick = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); i.textContent = signedPay(my * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        mePv.fly(tagEl, bal, b0, b0 + my, my < 0);
        setTimeout(show, 1100);
      }, at);
    }
    if (ad) ad.addEventListener('click', (e) => {
      e.stopPropagation();
      if (fin.ad) return;
      fin.ad = true;
      const n = my > 0 ? my : Math.round(-my / 2), b0 = fin.bal;
      fin.bal += n;
      book(n, my > 0 ? '名次奖翻倍' : '当猪少扣');
      ad.disabled = true;
      ad.classList.add('is-done');
      mePv.fly(ad, bal, b0, b0 + n);
      if (tagEl) setTimeout(() => { tagEl.querySelector('i').textContent = signedPay(my > 0 ? my * 2 : my + n); tagEl.classList.add('is-pop'); }, 500);
      setTimeout(() => { ad.hidden = true; }, 700);
    });
  }
  /* 积分场每局结算：标题下一行——左边「本局」这一局的积分（从 0 数上去），右边余额；第一次打开时金币从左飞到右 */
  function econStrip(last) {
    const e = match.econ, p = e && e.pays ? e.pays[last.roundNo - 1] : null;
    if (p == null || !mePv) return '';
    const first = e.anim === last.roundNo;
    return '<div class="gze-strip"><span class="gzp-pay is-me' + (p > 0 ? ' is-up' : p < 0 ? ' is-down' : '') + '" data-rpay>' + mePv.COIN + '<i>' + (first ? '+0' : signedPay(p)) + '</i></span>' +
      '<span class="gzp-bal gze-bal" data-ledgo role="button" tabindex="0" aria-description="猪币流水" data-hold="' + endHeld() + '">' + mePv.COIN + '<b data-coins>' + fmtN(first ? e.bal0 : mePv.coins() - endHeld()) + '</b></span></div>';
  }
  function econRoundAnim(d, last) {
    const e = match.econ, tag = d.querySelector('[data-rpay]');
    // 最后一局：名次奖已经在账上了，金币飞完对齐真实余额时这一页先扣着不写，留给领奖台演
    const num = d.querySelector('.gze-bal b'), held = endHeld();
    if (num && held) new MutationObserver(() => { const c = mePv.coins(); if (num.textContent === fmtN(c)) num.textContent = fmtN(c - held); }).observe(num, { childList: true });
    if (!e || !tag || e.anim !== last.roundNo) return;
    e.anim = 0;
    save();   // 这一局的金币只演一次：存下来，回来再看这一页不会从旧余额重演
    const p = e.pays[last.roundNo - 1], bal = d.querySelector('.gze-bal'), i = tag.querySelector('i');
    setTimeout(() => {
      if (!tag.isConnected) return;
      const t0 = performance.now(), dur = 600;
      // 头一帧的时刻可能比 t0 还早（那一帧在 t0 之前就排上了）：不垫到 0，赢了 +200 会先闪一下 −29（2026-12-27 刁钻测试第四十轮）
      const tick = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)); i.textContent = signedPay(p * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      if (p) mePv.fly(tag, bal, e.bal0, e.bal0 + p, p < 0);
      else bal.querySelector('b').textContent = fmtN(e.bal0);
    }, 350);
  }
  /* 一根条（2026-12-07 用户：累计和这一局别拆成两根；变短也别用虚线框）：
   * 实心 = 上一局和这一局都有的那截（颜色看现在的正负：正绿负红）；
   * 斜纹 = 这一局变了的那截，颜色看这一局是加分（绿斜纹）还是减分（红斜纹）——
   *   +60 → +100：实心绿 0~60 + 绿斜纹 60~100；+100 → +60：实心绿 0~60 + 红斜纹 60~100（淡一点：已经不算在累计里）；
   *   −100 → −60：实心红 0~−60 + 绿斜纹 −60~−100（淡）；翻边：没有实心，两边都是这一局的斜纹 */
  function barSegs(a, b, d, S) {   // a = 上一局的累计，b = 现在的，d = 这一局，S = 刻度（两边各到 ±S）
    const pct = (v) => 50 + (v / S) * 50;
    const dir = d > 0 ? 'is-up' : 'is-dn';
    const parts = [];   // [from, to, 类, 是否最外]
    const same = a !== 0 && b !== 0 && (a > 0) === (b > 0);
    if (same) {
      const k = Math.abs(a) < Math.abs(b) ? a : b, far = Math.abs(a) < Math.abs(b) ? b : a;
      parts.push([0, k, 'gzb-keep ' + (b > 0 ? 'is-pos' : 'is-neg'), k === far]);
      if (d !== 0) parts.push([k, far, 'gzb-chg ' + dir + (far === a ? ' is-out' : ''), true]);
    } else if (d !== 0) {
      if (a !== 0) parts.push([0, a, 'gzb-chg ' + dir + ' is-out', true]);
      if (b !== 0) parts.push([0, b, 'gzb-chg ' + dir, true]);
    } else if (b !== 0) parts.push([0, b, 'gzb-keep ' + (b > 0 ? 'is-pos' : 'is-neg'), true]);
    /* 每一边的几截装进一个外壳，圆头画在外壳上（2026-12-07 用户：最外那截很短时圆角被压扁成方头，和别人的不统一） */
    return [-1, 1].map((sg) => {
      const ps = parts.filter(([f, to]) => (f + to) * sg > 0);
      const e = Math.max(0, ...ps.map(([f, to]) => Math.max(Math.abs(f), Math.abs(to))));
      if (!ps.length || Math.abs(pct(e) - pct(0)) < 0.01) return '';
      const inner = ps.map(([f, to, c]) => {
        const lo = Math.min(Math.abs(f), Math.abs(to)), hi = Math.max(Math.abs(f), Math.abs(to));
        const l = sg > 0 ? lo / e * 100 : (e - hi) / e * 100, w = (hi - lo) / e * 100;
        return w > 0.01 ? '<i class="' + c + (sg < 0 ? ' at-l' : ' at-r') + '" style="left:' + l.toFixed(2) + '%;width:' + w.toFixed(2) + '%"></i>' : '';
      }).join('');
      const w = Math.abs(pct(e) - pct(0)), at = sg > 0 ? 'left:' + pct(0).toFixed(2) : 'right:' + (100 - pct(0)).toFixed(2);   // 靠 0 那头固定，太短时往外撑到最短宽
      return '<i class="gzb-side ' + (sg < 0 ? 'at-l' : 'at-r') + '" style="' + at + '%;width:' + w.toFixed(2) + '%">' + inner + '</i>';
    }).join('');
  }
  /* ?gzres=b 每局结算的条形版：刻度 = 这桌最大的 |累计|（至少 300）再留一成余量；以 0 为中线；刻度够得着 −1000 时画一道虚线（到这儿就是猪，只在「到 −1000 结束」时画） */
  function resBars(order, last, losers, meRow, tot) {
    const t = tot || match.totals, prev = t.map((x, s) => x - last.scores[s]);
    const end = match.rules.end, lose = end === 'lose1000' || end === 'pm1000';
    const S = barScale(t, prev, lose);
    const S0 = GZSCALE ? prevBarScale(prev, last) : S;   // 上一局结算页用的刻度：不一样就先演一遍换刻度（growBars）
    const pct = (v) => 50 + (v / S) * 50;
    const cls = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : '');
    return '<div class="gzb" data-s="' + S + '" data-s0="' + S0 + '">' + order.map((s) => {
      const a = prev[s], b = t[s], d = last.scores[s], seg = barSegs(a, b, d, S);
      return '<div class="gzb-row' + (meRow(s) ? ' is-me' + (d > 0 ? ' me-up' : d < 0 ? ' me-dn' : '') : '') + (losers.includes(s) ? ' loser' : '') + '" data-seat="' + s + '">' +
        '<div class="gzb-top"><span class="gzb-avw"><span class="gzb-av">' + faceHtml(AVATARS[s]) + '</span></span><span class="gzb-nm">' + (GZNAME ? '<span class="gzb-nt">' + esc(NAMES[s]) + '</span>' : esc(NAMES[s])) + (losers.includes(s) ? '<i class="gzb-pig" role="img" aria-label="当猪">' + ART.pig + '</i>' : '') + '</span>' +
        '<span class="gz-res-caps gz-caps"></span><span class="gzb-d gz-num ' + cls(d) + '">' + signed(d) + '</span></div>' +
        '<div class="gzb-bar"><i class="gzb-track"></i>' + (lose && S >= 1000 ? '<i class="gzb-line" style="left:' + pct(-1000).toFixed(2) + '%"></i>' : '') + (end === 'pm1000' && S >= 1000 ? '<i class="gzb-line" style="left:' + pct(1000).toFixed(2) + '%"></i>' : '') +
        seg + '<i class="gzb-zero" style="left:' + pct(0).toFixed(2) + '%"></i>' +
        '<b class="gzb-tot gz-num ' + cls(b) + '">' + signed(b) + '</b></div></div>';
    }).join('') + '</div>';
  }
  const teamBars = (last) => TM.bars({ last, totals: match.totals, face: (s) => faceHtml(AVATARS[s]), name: (s) => esc(NAMES[s]) });
  // 这一局的斜纹从靠 0 的一头长出来（离开累计的那截：从外头往里缩回去似的淡入）
  /* 刻度（2026-12-07 用户，分两种）：0 永远在正中、两边对称 ±S；条上不标刻度数字，只看长短。
   * · 开了「到 −1000（或 ±1000）结束」：一开始就是 ±1000，−1000 处一道当猪线（±1000 两边都画）。
   *   有人越过 1000（最后一局常见，大满贯 +2400 之类）→ S 放大到装得下的整百（多留 5%），线跟着往里挪；仍然左右对称，免得 0 不在中间、各局之间没法比。
   * · 没开这条规则：不画线，S 从 300 / 600 / 1,000 / 2,000 / 4,000 / 8,000 里挑第一个装得下的。
   * 两种都按「这一盘到现在出现过的最大 |累计|」算，只放大不缩小；悬殊时小的那家条至少留 3px 看得出方向 */
  const BAR_STEPS = [300, 600, 1000, 2000, 4000, 8000, 16000];
  /* ?gzrange=b（2026-12-08 用户：刻度只放大不缩回；起步也嫌大）：只看「这一局前后」四家的 |累计|，不看整盘历史——分数回落刻度跟着缩。
   * 大家都在 ±500 以内就固定 ±500；再往外按 1,200（当猪线不贴边）/ 1,500 / 2,000 / 2,500 / 3,000 / 4,000 / 5,000 / 6,000 / 8,000… 挑第一个装得下的
   * （正好顶到也算装得下：+1,500 就是 ±1,500，条顶满）。当猪线只在刻度够得着时画 */
  const GZLAST = new URLSearchParams(location.search).get('gzlast') !== '0';   // 2026-12-08 用户说上线；?gzlast=0 最后一局直接出领奖台
  const GZRANGE = new URLSearchParams(location.search).get('gzrange') !== '0';   // 2026-12-08 用户说上线：默认开，?gzrange=0 回旧刻度
  const RANGE_STEPS = [500, 1200, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 12000, 16000];
  /* ?gzscale=b（2026-12-08 用户第二轮）：开局 ±500；有人超过 500 → ±1,200；再往外不分档，跟着最大那家走：向上取整到整百再加 100
   * （+1,234 → ±1,400）。换了刻度时结算页先把上一局的条按新刻度压缩 / 放开，再长出这一局（growBars） */
  const GZSCALE = new URLSearchParams(location.search).get('gzscale') !== '0';
  /* ?gzsize=b（2026-12-11 用户：进排行榜、真正结算时弹窗突然缩一下）：每局结算页 / 最后一局 / 领奖台用同一个宽度，
   * 高度只涨不缩——这一盘里出过的结算框最高多高，后面的结算框和领奖台就至少这么高（内容在中间那段居中），切换不跳 */
  const GZSIZE = new URLSearchParams(location.search).get('gzsize') !== '0';   // 2026-12-11 用户说上线；?gzsize=0 回旧版
  if (GZSIZE) document.documentElement.classList.add('gzx-size-b');
  /* ?gzfit（2026-12-23 用户：单局结算页标题下面、按钮上面空了一大块）：根因是上面的「只涨不缩」——前几局有人吃牌多、一行放不下换成两行，
   * 框就高了，后面的局跟着撑到一样高，多出来的全成了空白。
   * 现在每局按自己的内容定高（两局之间隔着整整一局牌，看不出高矮变化）；唯一当面切换的「最后一局 → 领奖台」从结算页的高度顺滑过渡过去 */
  const GZFIT = GZSIZE && new URLSearchParams(location.search).get('gzfit') !== '0';   // ?gzfit=0 回旧（只涨不缩）
  function settleBox(d, fin) {
    if (!GZSIZE || !match) return;
    d.classList.add('is-settle');
    if (GZFIT) {
      if (!fin) return;
      const h0 = match.settleH, h1 = match.settleH = Math.round(d.getBoundingClientRect().height);   // 记成领奖台自己的高度：联机等房主时重画，不再从头收一遍
      if (h0 && Math.abs(h0 - h1) > 2 && !reduceMotion()) {
        const how = { duration: 360, easing: 'cubic-bezier(.3,.8,.4,1)' }, bal = d.querySelector('.gzp-bal');
        const gap = () => (bal ? bal.getBoundingClientRect().top - d.getBoundingClientRect().top : 0), g1 = gap();
        d.animate([{ height: 'min(' + h0 + 'px, 100%)' }, { height: h1 + 'px' }], how);
        // 从高收到矮时内容居中，右上角的余额会先跳下去一截：让它一直贴着弹窗的上沿走（2026-12-27 刁钻测试第四十八轮）
        const dy = g1 - gap();
        if (Math.abs(dy) > 1) bal.animate([{ translate: '0 ' + dy + 'px' }, { translate: '0 0' }], how);
      }
      return;
    }
    if (!match.settleH) return;
    const from = 'min(' + match.settleH + 'px, 100%)';
    if (!fin || !GZFINH) { d.style.minHeight = from; return; }
    /* ?gzfinh（2026-12-13 用户：一盘打完的领奖台留白太多，局中结算页才需要撑那么高）：盘终领奖台不再撑到局中结算页的高度，
     * 从上一个结算框的高度顺滑收到自己的高度（不是一下缩回去） */
    const to = d.getBoundingClientRect().height;
    if (match.settleH - to > 2 && !reduceMotion()) d.animate([{ minHeight: from }, { minHeight: to + 'px' }], { duration: 360, easing: 'cubic-bezier(.3,.8,.4,1)' });
  }
  const GZFINH = new URLSearchParams(location.search).get('gzfinh') !== '0';   // 2026-12-13 用户要的，直接上线；?gzfinh=0 回旧（领奖台照旧撑高）   // 2026-12-08 用户说上线；?gzscale=0 回分档刻度
  /* ?gzquit=b（2026-12-08 用户同意的方案，预览）：每局结算页「下一局」左边一颗浅色「退出」（出门图标），回主页面。
   *   单机 = 暂停：这一盘存着，主页面「单机」亮小黄点、点「继续」接着打（回来先看到这一页结算）。
   *   联机 = 离开：先确认「机器人会替你打完，输赢照算」；座位交给机器人代打到这一盘结束，分数照记在这个座位上。
   *     这一盘打完之前，主页面「联机」亮小黄点，点了回到原来的座位接着打（服务器认这台设备，原座位随时可以拿回）。
   *     房间里只剩自己一个真人时，走了房间就散，确认框照实说、也不留回去的路。局中菜单「离开房间」同样记下回去的路。 */
  const GZQUIT = new URLSearchParams(location.search).get('gzquit') !== '0';   // 2026-12-08 用户说上线：默认开，?gzquit=0 回没有退出键的旧版
  const QUIT_KEY = 'gongzhu.leftRoom.v1';
  const QUIT_TTL = GZSWIPE ? HOME_TTL : 6 * 3600e3;   // 离开超过 6 小时就不再提示回去（一盘早打完了）；?gzswipe=b 和回主页面一样 2 小时
  function readLeftRoom() {
    const x = readJSON(QUIT_KEY);
    if (!x || !/^\d{4}$/.test(x.code || '') || !x.token || !(Date.now() - (x.at || 0) < QUIT_TTL)) return null;
    return x;
  }
  function writeLeftRoom(x) { if (x) writeJSON(QUIT_KEY, x); else { try { localStorage.removeItem(QUIT_KEY); } catch (_) { /* 无痕 */ } } }
  // 2026-12-08 用户：退出的箭头朝左（整个出门图标转 180°）——这个游戏里往左 = 回上一级
  const QUIT_IC = '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + window.GZIC.p.leave + '</svg>';
  const quitBtn = () => (GZLEAVE && match && match.online
    ? '<button type="button" class="gz-btn gz-quit" data-act="quit"><svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS.cover + '</svg>主页面</button>'
    : '<button type="button" class="gz-btn gz-quit" data-act="quit">' + QUIT_IC + '退出</button>');
  const scaleFor = (m) => (m <= 500 ? 500 : m <= 1200 ? 1200 : Math.ceil(m / 100) * 100 + 100);
  // 上一局结算页的刻度 = 按「上一局前后」的累计算；第 1 局之前全是 0 → ±500
  function prevBarScale(prev, last) {
    const q = match.demo && new URLSearchParams(location.search).get('gzs0');
    if (q) return +q;   // 演示用：直接指定上一局的刻度
    const h = roundHistory().find((x) => x.roundNo === last.roundNo - 1 && x.scores);
    const pp = h ? prev.map((x, s) => x - h.scores[s]) : prev;
    return last.roundNo <= 1 ? 500 : scaleFor(Math.max(...prev.map(Math.abs), ...pp.map(Math.abs)));
  }
  function barScale(t, prev, lose) {
    if (GZSCALE) return scaleFor(Math.max(...t.map(Math.abs), ...prev.map(Math.abs)));
    if (GZRANGE) {
      const m = Math.max(...t.map(Math.abs), ...prev.map(Math.abs));
      return RANGE_STEPS.find((x) => x >= m) || Math.ceil(m / 4000) * 4000;
    }
    let m = Math.max(...t.map(Math.abs), ...prev.map(Math.abs));
    const run = [0, 0, 0, 0];
    roundHistory().forEach((h) => { if (!h.scores) return; for (let s = 0; s < 4; s++) { run[s] += h.scores[s]; m = Math.max(m, Math.abs(run[s])); } });
    if (lose) return m <= 1000 ? 1000 : Math.ceil(m * 1.05 / 100) * 100;
    return BAR_STEPS.find((x) => x >= m * 1.04) || Math.ceil(m * 1.04 / 1000) * 1000;
  }
  function growBars(d) {
    if (reduceMotion()) return;
    /* 换刻度（?gzscale=b）：先停一下让人看清上一局的条（旧刻度），再一起压缩 / 放开到新刻度，然后才长出这一局 */
    const box = d.querySelector('.gzb'), S = box ? +box.dataset.s : 0, S0 = box ? +box.dataset.s0 : 0;
    const re = !!(S && S0 && S !== S0), k = re ? S / S0 : 1;
    const HOLD = 450, MOVE = 650, base = re ? HOLD + MOVE + 120 : 280;
    if (re) {
      const ez = { duration: MOVE, delay: HOLD, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards' };
      d.querySelectorAll('.gzb-side').forEach((x) => {
        const w = parseFloat(x.style.width);
        x.animate([{ width: Math.min(50, w * k).toFixed(2) + '%' }, { width: w.toFixed(2) + '%' }], ez);
      });
      d.querySelectorAll('.gzb-line').forEach((x) => {
        const l = parseFloat(x.style.left), o = 50 + (l - 50) * k;
        x.animate(o < 0 || o > 100 ? [{ opacity: 0 }, { opacity: 1 }] : [{ left: o.toFixed(2) + '%' }, { left: l.toFixed(2) + '%' }], ez);
      });
    }
    d.querySelectorAll('.gzb-chg').forEach((x, i) => {
      const left = x.classList.contains('at-l');   // 在 0 的左边：从右往左长
      if (x.classList.contains('is-out')) {
        if (!re) x.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1 }], { duration: 700, delay: 280 + i * 90, fill: 'backwards' });
        return;   // 换刻度时这截是上一局累计的一部分：一开始就在，跟着一起缩放
      }
      x.animate([{ clipPath: left ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 560, delay: base + i * 90, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
    });
  }
  // 组队打完：不排名次，赢的一队站在坡顶，猪走到坡下输的一队身边（样子都在 gongzhu-team-pv.js）
  function showTeamFinal() {
    const intro = !match.finShown, losers = match.losers || [];
    // 算猪币的盘：标题下面是我这一盘的输赢，右上角余额，飞法和排行榜一样（以前免费开的盘没有这两样）
    const my = match.econ && mePv && match.endPaid && !match.online && !match.demo ? match.endPaid.my : null;
    const pay = my == null ? '' : '<div class="gzp-bal" data-ledgo role="button" tabindex="0" aria-description="猪币流水">' + mePv.COIN + '<b data-coins>' + fmtN(mePv.coins() - endHeld()) + '</b></div>' +
      '<span class="gzp-pay is-me' + (my > 0 ? ' is-up' : my < 0 ? ' is-down' : '') + '" data-mypay>' + mePv.COIN + '<i>+0</i></span>';
    openDialog('<h2 class="gz-sr">' + finalTitle() + '</h2>' + TM.podium({ pay, totals: match.totals, rounds: roundHistory().map((h) => h.scores), face: (s) => faceHtml(AVATARS[s]), name: (s) => esc(NAMES[s]) }) +
      '<div class="gz-actions">' + settleActions() + '</div>', (d) => {
      d.classList.add('is-final', 'is-final-p', 'is-tmfin');
      if (window.GongzhuDay && window.GongzhuDay.podium) window.GongzhuDay.podium(d);
      settleBox(d, true);   // 放在 podium() 后面：它给内容往上提了 18 像素，先量会记高 18，高矮滑到位以后又猛地缩一下（2026-12-27 刁钻测试第四十八轮）
      dyeNames();
      bindSettle(d);
      const at = intro ? TM.finIn(d) : 0;   // 猪走到输的那一队身边的时刻
      if (my != null) bindEndPays(d, [my], 0, intro, at + 160);
      if (!intro) return;
      const m = match, SV = window.GongzhuStats;   // 新拿到的勋章等猪走到了再弹（同 showFinal）
      if (SV && SV.teamView && mePv && mePv.medals) setTimeout(() => { if (coverOn ? els.mask.hidden : match === m && !els.mask.hidden && d.classList.contains('is-final') && !feeOn) showMedals(); }, at + 1200);
      runFinIntro(d, at + 400, losers.length ? [[at, 'pig']] : []);
    });
  }
  // 一座台子从底下长出来，人随后落到台上，第一名冒一圈金光
  function podIn(p, at) {
    p.querySelector('.gzp-blk').animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.06)', offset: 0.75 }, { transform: 'scaleY(1)' }], { duration: 460, delay: at, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
    p.querySelectorAll('.gzp-blk > *').forEach((n) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: at + 380, fill: 'backwards' }));
    p.querySelectorAll('.gz-fin-av, .gz-fin-nm, .gz-fin-tot').forEach((n) => n.animate([{ transform: 'translateY(-36px)', opacity: 0 }, { transform: 'translateY(4px)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 440, delay: at + 300, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' }));
    if (p.classList.contains('is-p1')) p.querySelectorAll('.gz-fin-av').forEach((n) => n.animate([{ boxShadow: '0 0 0 3px var(--pc), 0 0 0 0 rgba(233,196,106,.9)' }, { boxShadow: '0 0 0 3px var(--pc), 0 0 0 18px rgba(233,196,106,0)' }], { duration: 800, delay: at + 640, fill: 'backwards' }));
  }
  function showFinal() {
    if (match.team) { showTeamFinal(); return; }
    const { t, losers, me, order, rank, tally } = finalData();
    const intro = !match.finShown;   // 联机里等房主时会重画，只有第一次放入场
    const face = (s) => '<span class="gz-fin-face">' + faceHtml(AVATARS[s]) + '</span>';
    const nm = (s) => (GZNM6 && GZEND && mePv && !GZPV) ? '<b class="gz-fin-nm"><span class="gz-fin-nt">' + esc(NAMES[s]) + '</span></b>' : '<b class="gz-fin-nm">' + esc(NAMES[s]) + (s === me && NAMES[s] !== '我' ? '<i class="gz-fin-me">我</i>' : '') + '</b>';
    const tot = (s) => '<span class="gz-fin-tot gz-num' + (t[s] < 0 ? ' neg' : t[s] > 0 ? ' pos' : '') + '">' + signed(t[s]) + '</span>';
    const pig = (s) => (losers.includes(s) ? pigOn() : '');
    let body;
    const pod = GZEND && mePv && !GZPV;
    let pays = null;
    if (pod) {
      pays = match.online ? null : endPays(order, rank, losers);   // 朋友联机房不算积分（积分方案初稿）：只排名次
      const tag = (s) => (pays ? '<span class="gzp-pay' + (pays[s] > 0 ? ' is-up' : pays[s] < 0 ? ' is-down' : '') + (s === me ? ' is-me' : '') + '"' + (s === me ? ' data-mypay' : '') + '>' + mePv.COIN + '<i>' + (s === me ? '+0' : signedPay(pays[s])) + '</i></span>' : '');
      const dye = (s) => (GZNM6 && s === me ? '<i class="gzp-dye" aria-hidden="true"></i>' : '');
      const col = (i) => {
        const s = order[i];
        if (s == null) return '';
        const k = Math.min(3, rank(s));
        return '<div class="gzp-pod is-p' + (i + 1) + (s === me ? ' is-me' : '') + (losers.includes(s) ? ' is-pig' : '') + '" style="--pc:' + END_PC[k - 1] + '" data-seat="' + s + '">' +
          '<span class="gz-fin-av">' + face(s) + pig(s) + '</span>' + nm(s) + tot(s) +
          '<span class="gzp-blk">' + dye(s) + '<span class="gzp-num gz-num">' + k + '</span>' + tag(s) + '</span></div>';
      };
      const rest = order.slice(3);
      body = '<div class="gz-fin gz-fin-p">' + (pays ? '<div class="gzp-bal" data-ledgo role="button" tabindex="0" aria-description="猪币流水">' + mePv.COIN + '<b data-coins>' + fmtN(mePv.coins() - endHeld()) + '</b></div>' : '') +
        '<div class="gzp-podium">' + col(1) + col(0) + col(2) + '</div>' +
        (rest.length ? '<ol class="gzp-rest">' + rest.map((s) => '<li class="' + (s === me ? 'is-me' : '') + (losers.includes(s) ? ' is-pig' : '') + '" data-seat="' + s + '">' + dye(s) + '<span class="gzp-pos gz-num">' + rank(s) + '</span>' +
          '<span class="gz-fin-av">' + face(s) + pig(s) + '</span>' + nm(s) + tot(s) + tag(s) + '</li>').join('') + '</ol>' : '') +
        (END_ADS && pays && me >= 0 && pays[me] ? '<button type="button" class="gzp-ad" data-endad hidden>' + mePv.PLAY + (pays[me] > 0 ? '×2' : '少扣一半') + '</button>' : '') +
        '</div>';
    } else if (GZPV === 'final-a') {
      // 甲 · 领奖台：不当猪的前三位上 2-1-3 的台子（同分同高），其余（猪 / 叫停时的第四名）站在台下
      const up = order.filter((s) => !losers.includes(s)).slice(0, 3);
      const down = order.filter((s) => !up.includes(s));
      const col = (i) => {
        const s = up[i];
        if (s == null) return '<div class="gz-pod is-empty"></div>';
        const k = Math.min(3, rank(s));
        return '<div class="gz-pod is-p' + k + (s === me ? ' is-me' : '') + '" data-seat="' + s + '"><span class="gz-fin-av">' + face(s) + '</span>' + nm(s) + tot(s) + '<span class="gz-pod-blk"></span></div>';
      };
      body = '<div class="gz-fin gz-fin-a"><div class="gz-podium">' + col(1) + col(0) + col(2) + '</div>' +
        (down.length ? '<div class="gz-fin-under">' + down.map((s) => '<div class="gz-fin-low' + (s === me ? ' is-me' : '') + (losers.includes(s) ? ' is-pig' : '') + '" data-seat="' + s + '">' +
          '<span class="gz-fin-av">' + face(s) + pig(s) + '</span>' + nm(s) + tot(s) + '</div>').join('') + '</div>' : '') + '</div>';
    } else if (GZPV === 'final-b1') {
      // 乙一 · 红榜：一块朱红榜板，四张宣纸帖子按名次一张张贴上去；猪盖在垫底那张帖子的头像上
      body = '<div class="gz-fin gz-fin-b1"><div class="gz-hb"><i class="gz-hb-knot is-l"></i><i class="gz-hb-knot is-r"></i>' +
        order.map((s, i) => '<div class="gz-slip' + (s === me ? ' is-me' : '') + (rank(s) === 1 && !losers.includes(s) ? ' is-top' : '') + (losers.includes(s) ? ' is-pig' : '') + '" style="--tilt:' + [-0.6, 0.5, -0.4, 0.7][i] + 'deg" data-seat="' + s + '">' +
          '<span class="gz-fin-av">' + face(s) + pig(s) + '</span><span class="gz-slip-mid">' + nm(s) + '<span class="gz-fin-tally">' + cardTally(tally[s]) + '</span></span>' + tot(s) + '</div>').join('') +
        '</div></div>';
    } else if (GZPV === 'final-b2') {
      // 乙二 · 经折册页：靛蓝封皮夹着四折宣纸，一折一位、从左到右按名次；翻开后名字竖排，猪盖在最后一折的头像上
      body = '<div class="gz-fin gz-fin-b2"><div class="gz-fold">' +
        order.map((s) => '<div class="gz-leaf' + (s === me ? ' is-me' : '') + (rank(s) === 1 && !losers.includes(s) ? ' is-top' : '') + (losers.includes(s) ? ' is-pig' : '') + '" data-seat="' + s + '">' +
          '<span class="gz-fin-av">' + face(s) + pig(s) + '</span>' + nm(s) + '<span class="gz-fin-tally">' + cardTally(tally[s]) + '</span>' + tot(s) + '</div>').join('') +
        '</div></div>';
    } else if (ROLL) {
      // 乙三 · 宣纸卷（精修）：黑漆细轴、金色轴头，纸从上往下展开；第一名那行大一号；猪是一枚朱印，按在垫底那行的头像角上
      body = '<div class="gz-fin gz-fin-b3"><div class="gz-roll"><i class="gz-axis"></i><div class="gz-roll-mount"><div class="gz-roll-paper">' +
        order.map((s) => '<div class="gz-roll-row' + (s === me ? ' is-me' : '') + (rank(s) === 1 && !losers.includes(s) ? ' is-top' : '') + (losers.includes(s) ? ' is-pig' : '') + '" data-seat="' + s + '">' +
          '<span class="gz-fin-av">' + face(s) + (losers.includes(s) ? (SEAL_AT === '2' ? '<span class="gz-fin-pigface" aria-hidden="true">' + ART.pig + '</span>' : SEAL_AT === '1' ? '' : sealOn()) : '') + '</span>' +
          '<span class="gz-slip-mid">' + nm(s) + '<span class="gz-fin-tally">' + cardTally(tally[s]) + '</span></span>' +
          (SEAL_AT === '1' ? '<span class="gz-roll-score">' + (losers.includes(s) ? sealOn() : '') + tot(s) + '</span>' : tot(s)) + '</div>').join('') +
        '</div></div><i class="gz-axis is-bot"></i></div></div>';
    } else {
      // 乙 · 墨园榜单：一卷纸从上往下展开，四行按累计分排；猪盖在垫底那一行的头像上，像一枚章
      body = '<div class="gz-fin gz-fin-b"><div class="gz-scroll"><i class="gz-rod is-top"></i><div class="gz-scroll-paper"><ol class="gz-board">' +
        order.map((s) => '<li class="gz-board-row' + (s === me ? ' is-me' : '') + (rank(s) === 1 && !losers.includes(s) ? ' is-top' : '') + (losers.includes(s) ? ' is-pig' : '') + '" data-seat="' + s + '">' +
          '<span class="gz-fin-av">' + face(s) + pig(s) + '</span>' + nm(s) + '<span class="gz-fin-tally">' + tallyHtml(tally[s]) + '</span>' + tot(s) + '</li>').join('') +
        '</ol></div><i class="gz-rod is-bot"></i></div></div>';
    }
    openDialog('<h2 class="gz-sr">' + finalTitle(losers) + '</h2>' + body + '<div class="gz-actions">' + settleActions() + '</div>', (d) => {
      d.classList.add('is-final', 'is-' + (pod ? 'final-p' : GZPV));
      settleBox(d, true);
      if (pod && window.GongzhuDay && window.GongzhuDay.podium) window.GongzhuDay.podium(d);
      if (pod) bindEndPays(d, pays, me, intro);
      // ?gzmdr=b（2026-12-14 预览）：这一盘新拿到的勋章，等领奖台的金币放完再一枚枚整页弹（gongzhu-me-pv.js mdRun）
      if (intro && mePv && mePv.medals && !match.demo && !match.tutorial) {
        // 弹窗那个框一直在页面里，光看 isConnected 认不出领奖台还在不在：很快点了「再来一盘」，勋章会盖在新一局的发牌上（2026-12-22 边界排查）。
        // 还停在领奖台上、或者已经回到主页面才弹；没弹成的不丢，下一次领奖台一起弹（mdOwed）
        const m = match;
        setTimeout(() => { if (coverOn ? els.mask.hidden : match === m && !els.mask.hidden && d.classList.contains('is-final') && !feeOn) showMedals(); }, pays && me >= 0 && pays[me] ? 3300 : GZNM6 && pod ? 2800 : 1700);   // 2800：等我那根柱子染完（2600）再弹
      }
      if (ROLL) d.classList.add('is-final-b3', 'tone-' + (GZPV.slice(8, 9) || '0'), 'seal-at-' + (SEAL_AT || '0'));
      bindSettle(d);
      if (!intro) return;
      const sounds = [];
      let end = 0;
      if (pod) {
        dyeMine(d);
        // 照百变小咪：台子三、二、一依次从底下长出来，人随后落到台上，第一名冒一圈金光；台下的人淡入，猪最后落下
        ['.is-p3', '.is-p2', '.is-p1'].forEach((sel, j) => {
          const p = d.querySelector('.gzp-pod' + sel);
          if (!p) return;
          const at = 120 + j * 220;
          podIn(p, at);
        });
        d.querySelectorAll('.gzp-rest li').forEach((li, i) => li.animate([{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 900 + i * 70, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' }));
        end = 1150;
      } else if (GZPV === 'final-a') {
        // 台子三、二、一依次从地面长出来，人随后落到台上；台下的人淡入，猪最后落下
        const pods = [...d.querySelectorAll('.gz-pod:not(.is-empty)')].sort((a, b) => b.className.localeCompare(a.className));
        pods.forEach((p, j) => {
          const at = j * 170;
          p.querySelector('.gz-pod-blk').animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.06)', offset: 0.75 }, { transform: 'scaleY(1)' }], { duration: 440, delay: at, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
          p.querySelectorAll('.gz-fin-av, .gz-fin-nm, .gz-fin-tot').forEach((n) => n.animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'translateY(3px)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 400, delay: at + 260, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' }));
          if (p.classList.contains('is-p1')) p.querySelector('.gz-fin-av').animate([{ boxShadow: '0 0 0 0 rgba(201,169,110,.9)' }, { boxShadow: '0 0 0 14px rgba(201,169,110,0)' }], { duration: 700, delay: at + 620, fill: 'backwards' });
        });
        d.querySelectorAll('.gz-fin-low').forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 760 + i * 90, easing: 'ease-out', fill: 'backwards' }));
        end = 1150;
      } else if (GZPV === 'final-b1') {
        // 榜板先亮出来，帖子从上到下一张张「贴」上去（略放大、带影子落定），小牌随后冒出
        d.querySelector('.gz-hb').animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out', fill: 'backwards' });
        d.querySelectorAll('.gz-slip').forEach((x, i) => { const tl = 'rotate(' + x.style.getPropertyValue('--tilt') + ')'; x.animate([
          { opacity: 0, transform: 'translateY(-14px) scale(1.06) ' + tl, boxShadow: '0 14px 22px rgba(60,10,5,.35)' },
          { opacity: 1, transform: tl, boxShadow: '0 2px 6px rgba(60,10,5,.28)' },
        ], { duration: 300, delay: 260 + i * 170, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' }); });
        d.querySelectorAll('.gz-fin-ct').forEach((x, i) => x.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'none' }], { duration: 280, delay: 900 + i * 50, easing: 'ease-out', fill: 'backwards' }));
        end = 1250;
      } else if (GZPV === 'final-b2') {
        // 一折一折翻开（绕左边的折痕转过来），小牌随后冒出
        d.querySelectorAll('.gz-leaf').forEach((x, i) => x.animate([{ transform: 'perspective(700px) rotateY(-88deg)', opacity: 0.2 }, { transform: 'perspective(700px) rotateY(6deg)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }],
          { duration: 420, delay: 80 + i * 180, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' }));
        d.querySelectorAll('.gz-fin-ct').forEach((x, i) => x.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'none' }], { duration: 280, delay: 900 + i * 50, easing: 'ease-out', fill: 'backwards' }));
        end = 1250;
      } else if (ROLL) {
        const paper = d.querySelector('.gz-roll-mount'), axis = d.querySelector('.gz-axis.is-bot');
        const h = paper.offsetHeight;
        paper.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 760, delay: 100, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'backwards' });
        axis.animate([{ transform: 'translateY(' + (-h) + 'px)' }, { transform: 'none' }], { duration: 760, delay: 100, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'backwards' });
        d.querySelectorAll('.gz-roll-row').forEach((x, i) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay: 260 + i * 150, easing: 'ease-out', fill: 'backwards' }));
        d.querySelectorAll('.gz-fin-ct').forEach((x, i) => x.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'none' }], { duration: 280, delay: 800 + i * 50, easing: 'ease-out', fill: 'backwards' }));
        end = 1150;
        // 头像换成猪：原头像绕竖轴翻过去，背面翻出来的就是猪（几个人同时当猪依次翻）
        d.querySelectorAll('.gz-fin-pigface').forEach((pf, i) => {
          const at = end + i * 160, fc = pf.parentNode.querySelector('.gz-fin-face');
          if (fc) fc.animate([{ transform: 'none' }, { transform: 'perspective(300px) rotateY(90deg)' }], { duration: 180, delay: at, easing: 'ease-in' });
          pf.animate([{ transform: 'perspective(300px) rotateY(-90deg)' }, { transform: 'perspective(300px) rotateY(0) scale(1.1)', offset: 0.7 }, { transform: 'none' }], { duration: 340, delay: at + 180, easing: 'ease-out', fill: 'backwards' });
          if (!i) sounds.push([at + 260, 'pig']);
        });
        if (SEAL_AT === '2') end += d.querySelectorAll('.gz-fin-pigface').length * 160 + 420;
      } else {
        const paper = d.querySelector('.gz-scroll-paper'), rod = d.querySelector('.gz-rod.is-bot');
        const h = paper.offsetHeight;
        paper.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 820, delay: 120, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'backwards' });
        rod.animate([{ transform: 'translateY(' + (-h) + 'px)' }, { transform: 'none' }], { duration: 820, delay: 120, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'backwards' });
        d.querySelectorAll('.gz-board-row').forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 300 + i * 150, easing: 'ease-out', fill: 'backwards' }));
        d.querySelectorAll('.gz-fin-tl').forEach((x, i) => x.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'none' }], { duration: 320, delay: 700 + i * 60, easing: 'ease-out', fill: 'backwards' }));
        end = 1250;
      }
      const pigs = d.querySelectorAll('.gz-fin-pig');
      pigs.forEach((p, i) => { const land = dropPig(p, end + i * 160, !pod && GZPV !== 'final-a'); if (i === 0) sounds.push([land, 'pig']); });
      runFinIntro(d, (pigs.length ? end + (pigs.length - 1) * 160 + 640 : end) + 200, sounds);
    });
  }
  // 丙 · 原表上加记号：前三名（不当猪的）名字旁落一枚金 / 银 / 铜奖章，当猪的「猪」字签换成猪掉下来落在名字旁
  function finalMarks(d, losers) {
    const { rank } = finalData();
    const intro = !match.finShown;
    let n = 0;
    d.querySelectorAll('.gz-res-row[data-seat]').forEach((row) => {
      const s = +row.dataset.seat, name = row.querySelector('.gz-res-name');
      const badge = name.querySelector('.gz-pig-badge');
      if (badge) badge.remove();
      const mark = document.createElement('span');
      mark.className = 'gz-fin-mark';
      if (losers.includes(s)) mark.innerHTML = pigOn('is-mini');
      else if (rank(s) <= 3) mark.innerHTML = medalSvg(rank(s) - 1);
      else return;
      name.appendChild(mark);
      n++;
    });
    if (!intro || !n) return;
    const sounds = [];
    d.querySelectorAll('.gz-medal').forEach((m) => {
      const k = +m.dataset.k;
      m.animate([{ transform: 'translateY(-14px) scale(0) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.25) rotate(8deg)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 200 + k * 180, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
    });
    const pigs = d.querySelectorAll('.gz-fin-pig');
    pigs.forEach((p, i) => { const land = dropPig(p, 820 + i * 160); if (i === 0) sounds.push([land, 'pig']); });
    runFinIntro(d, (pigs.length ? 820 + (pigs.length - 1) * 160 + 640 : 900) + 150, sounds);
  }

  // 门票：开盘时记下、发第一局牌时才扣（老存档里没有 feeDue 的早已扣过）
  function payFeeDue() {
    const e = match && match.econ;
    if (!e || !e.feeDue || match.online || match.demo || match.tutorial || !mePv || !mePv.econ) return;
    e.feeDue = false;
    payOr(-e.fee, roomName(e.tier) + '入场 · ' + e.n + ' 局');   // 存储满了记不上：先欠着，和输赢一样以后补
  }
  /* 收门票也演一下（2026-12-26 用户：开局收门票，按道理也该有扣钱的动画，照续费那样猪币飞下来、把键填满；?gzfee=0 回旧）：
   * 猪币从余额流进点的那颗键，键从下往上涨成金色、涨满打勾，再进牌桌——和商店付钱是同一段（gongzhu-shop-pv.js 的 pour）。
   * 这里只演，钱照旧等发第一局牌时才扣（payFeeDue）：演到一半关掉页面 = 没开局，也没扣钱。
   * host = 盖满屏的那层弹窗，btn = 点的那颗键，go = 开局，off = 演到一半弹窗被收掉了怎么办。
   * pill = 余额：就在弹窗里的直接用；垫在底下被压暗的照着抄一份亮在上面；没有就在右上角摆一枚。
   * 入门场不收门票、系统设了「减弱动态效果」、商店代码还没下来：不演，直接开局 */
  const GZFEE = new URLSearchParams(location.search).get('gzfee') !== '0';
  let feeOn = false, feeAt = -1e9;
  // 接下来这一盘要收多少门票（算法同 newMatch）
  function feeNext() {
    const ec = (!teamOn() || TM.paid) && mePv && mePv.econ;
    return ec && !ec.locked(settings.tier) ? ec.fee(settings.tier, ec.ROUND_OPTS.includes(settings.econN) ? settings.econN : 6) : 0;
  }
  function feeFx(host, btn, pill, go, off) {
    if (feeOn) return;
    const fee = GZFEE && !AUTO ? feeNext() : 0, SP = window.GongzhuShopPv;
    if (!fee || !host || !btn || !btn.isConnected || !SP || !SP.pour || reduceMotion()) {
      // 不演动画（手机开了「减少动态效果」）就没有 feeOn 挡着：同一颗键连着来两下点击，会开两盘、收两次入场费（2026-12-26 刁钻测试第十轮）
      const t = performance.now(), dup = fee && t - feeAt < 600;
      if (dup) return;
      feeAt = t; go(); return;
    }
    feeOn = true;
    mePv.stopFly();   // 领奖台上名次奖的猪币还在飞：先到账，再从真实余额往下扣
    const b0 = mePv.coins(), top = document.createElement('div');
    top.className = 'gzfee';   // 盖在弹窗上面：猪币画在这一层，演的时候别处也点不动
    host.appendChild(top);
    if (!pill || !host.contains(pill)) {
      const q = top.getBoundingClientRect(), o = pill && pill.getBoundingClientRect(), c = pill ? pill.cloneNode(true) : document.createElement('span');
      if (pill) c.style.cssText = 'left:' + (o.left - q.left) + 'px;top:' + (o.top - q.top) + 'px;width:' + o.width + 'px;height:' + o.height + 'px';
      else { c.className = 'gzsh-bal is-tr'; c.innerHTML = mePv.COIN + '<b data-coins>' + fmtN(b0) + '</b>'; }
      c.classList.add('gzfee-bal'); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1;
      top.appendChild(c); c.animate([{ opacity: 0 }, { opacity: 1 }], 160);
      pill = c;
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // 焦点还在键上，回车会再按一次
    SP.pour(top, pill, btn, (k) => { if (b0 < 5e14) mePv.setCoins(Math.round(b0 - fee * k)); }, () => {   // ∞ 的不用往下数
      const live = top.getClientRects().length > 0;
      feeOn = false; top.remove();
      if (btn.parentNode) btn.parentNode.querySelectorAll('.gzcb-full').forEach((x) => x.remove());
      if (live) { go(); mePv.setCoins(mePv.coins()); return; }   // 演着的时候别的窗口花过钱、换了场：以存着的为准
      mePv.setCoins(mePv.coins());
      if (off) off();
    });
  }
  // 打完一盘回主页面：桌子收干净就行（存档里这一盘已经 over，主页面不会写「接着打」）。
  // 以前这里会先摆一盘新的垫着，于是余额不够时弹「已换到入门场」、场次被悄悄改掉，运营数据也多记一次开盘（2026-12-22 边界排查）
  function leaveFinishedSolo() { clearSolo(); showCover(); }
  function clearSolo() {
    busy = true; setAutopilot(false); stopClock(); clearScene();
    busy = false; selected = -1; exposePick = []; ov.held = [];
    match = null;
    applySoloIdentity();
    els.hand.innerHTML = '';
    els.slots.forEach((x) => { x.innerHTML = ''; });
  }

  /* 每局得分：一行一局（最新的在上面），四列是四家，最底下累计；点某一局展开看那一局各家吃了什么（和结算页同一套小牌）。
   * 单机记在存档里；联机的分来自服务器（刷新也在），各家吃了什么只有自己看着打完的那几局才有 */
  function keepRoundCaps(matchNo, last) {
    if (!online || !last || !last.captured) return;
    const key = matchNo + ':' + last.roundNo;
    if (!last.rv && online.roundCaps[key]) last.rv = online.roundCaps[key].rv;   // 结算页上刷新：服务器的视图里没有复盘记录，接上我刷新前存的那份（以前反而把它盖没了，「复盘」键就不见了；2026-12-26 刁钻测试）
    online.roundCaps[key] = Object.assign({ captured: last.captured, ctx: last.ctx }, last.rv && { rv: last.rv });
    // 跟着联机会话存一份：刷新页面后，之前看着打完的那几局还能点开。只留这一盘的（换了一盘就丢掉上一盘的）
    const keep = {};
    Object.keys(online.roundCaps).forEach((k) => { if (k.split(':')[0] === String(matchNo)) keep[k] = online.roundCaps[k]; });
    online.roundCaps = keep;
    saveRoundCaps();
  }
  function saveRoundCaps() { writeJSON(CAPS_KEY, { code: online.code, token: online.token, caps: online.roundCaps, sw: online.capsSw }); }
  /* 两局之间换成组队时，服务器可能对调了两座（两个真人自动坐一队，gv.swap，n = 这一盘第几次）：我存着的每局明细是按「从我这儿数第几家」摆的，
   * 跟着换过来；复盘还是那一局的座次，记下当时坐的是谁。漏掉了不止一次的（离开了很久）对不上，就不要了 */
  function syncCapsSeats(gv) {
    const n = gv.swap ? gv.swap.n : 0, had = online.capsSw && online.capsSw.m === gv.matchNo ? online.capsSw.n : online.capsSw ? n : 0;
    online.capsSw = { m: gv.matchNo, n };
    if (had === n) return;
    if (n !== had + 1) { online.roundCaps = {}; saveRoundCaps(); return; }
    const { a, b } = gv.swap, at = (s) => (s === a ? b : s === b ? a : s), v0 = at(srv(0));
    const old = [0, 1, 2, 3].map((l) => (at(srv(l)) - v0 + 4) % 4);   // 现在的第 l 家，那时是第几家
    Object.keys(online.roundCaps).forEach((k) => {
      const c = online.roundCaps[k];
      if (k.split(':')[0] !== String(gv.matchNo)) return;
      const nx = Object.assign({}, c, { captured: old.map((o) => c.captured[o]) });
      if (c.rv && !c.rv.nm) { const nm = [], av = []; old.forEach((o, l) => { nm[o] = NAMES[l]; av[o] = AVATARS[l]; }); nx.rv = Object.assign({}, c.rv, { nm, av }); }
      online.roundCaps[k] = nx;
    });
    saveRoundCaps();
  }
  // 同一个房间、同一个身份回来才接上；别的房间的明细作废
  function loadRoundCaps(code, tok) {
    const s = readJSON(CAPS_KEY);
    return s && s.code === code && s.token === tok && s.caps && typeof s.caps === 'object' ? s.caps : {};
  }
  function loadCapsSw(code, tok) { const s = readJSON(CAPS_KEY); return (s && s.code === code && s.token === tok && s.sw) || null; }
  function roundHistory() {
    if (!match.online) return match.history || [];
    const gv = online && online.st && online.st.game;
    if (!gv) return [];
    return (gv.history || []).map((h) => Object.assign({ roundNo: h.roundNo, scores: rot(h.scores) }, online.roundCaps[gv.matchNo + ':' + h.roundNo] || {}));
  }
  function showHistory() {
    const list = roundHistory().slice().reverse();
    const cls = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : '');
    const cell = (n) => '<td class="n gz-num ' + cls(n) + '">' + signed(n) + '</td>';
    const rows = list.map((h, i) =>
      '<tr class="gz-hist-row' + (h.captured ? ' can-open' : '') + '" data-i="' + i + '"><th scope="row">第 ' + h.roundNo + ' 局' +
      (h.captured ? '<span class="gz-hist-caret" aria-hidden="true"></span>' : '') + '</th>' + h.scores.map(cell).join('') + '</tr>').join('');
    openDialog('<h2>每局得分</h2>' +
      (list.length ? '<table class="gz-hist" style="--n:' + Math.max(...list.map((h) => h.scores).concat([match.totals]).flat().map((n) => signed(n).length)) + '"><thead><tr><th></th>' + [0, 1, 2, 3].map((s) => '<th scope="col"><span>' + esc(NAMES[s]) + '</span></th>').join('') + '</tr></thead>' +
        '<tbody>' + rows + '</tbody><tfoot><tr><th scope="row">累计</th>' + match.totals.map(cell).join('') + '</tr></tfoot></table>'
        : '<p class="gz-note">这一盘还没打完一局。</p>') +
      '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>',
      (d) => {
        if (DLG_B && !list.length) d.classList.add('is-cf');
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        d.querySelectorAll('.gz-hist-row.can-open').forEach((tr) => tr.addEventListener('click', () => showRoundCard(list[+tr.dataset.i])));
      });
  }
  /* ?gzmenu2=b「分数」：只有这一盘每局得分（点一行看那一局明细）。2026-12-10 用户：排行榜就是把分数排个序，不放；页面要好看些——
   * 表头四家头像 + 名字，我那一列淡金底，每局一行（斑马纹），底下「累计」一条金线框的横带、数字大一号 */
  function showScores() {
    const list = roundHistory().slice().reverse();
    const cls = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : '');
    const meCol = watching() ? -1 : 0;
    const cell = (n, x) => '<span class="gzsc-n gz-num ' + cls(n) + (x === meCol ? ' is-me' : '') + '">' + signed(n) + '</span>';
    let body;
    if (match.lobby || !list.length) body = DLG_B ? dlgArt('rank0') + '<p class="gz-note">这一盘还没打完一局</p>' : '<p class="gz-note">这一盘还没打完一局。</p>';
    else {
      // 2026-12-11 用户：累计和每一局要一眼分开——累计并进表头（头像、名字底下一个大数字，整块奶白金线底）；只打了一局就不写累计
      const many = list.length > 1;
      // 只打了一局：那一局的分就是累计，直接写在头像底下（标「第 1 局」），下面不再另列（2026-12-11 用户：一局时太空）。
      // 用户不要高亮框：累计靠大字和位置区分，和每局之间隔一道写「每局」的细线
      const big = many ? match.totals : list[0].scores;
      const wide = big.some((n) => signed(n).length > 6);   // 有一家到了六位数：四家一起用小一号的字
      body = '<div class="gzsc-g">' +
        '<div class="gzsc-r gzsc-head has-tot' + (many ? '' : ' is-one' + (list[0].captured ? ' can-open' : '')) + '"' + (!many && list[0].captured ? ' data-i="0" role="button" tabindex="0"' : '') + '><span class="gzsc-k">' + (many ? '累计' : '第 ' + list[0].roundNo + ' 局' + (list[0].captured ? '<span class="gz-hist-caret" aria-hidden="true"></span>' : '')) + '</span>' + [0, 1, 2, 3].map((x) => '<span class="gzsc-p' + (x === meCol ? ' is-me' : '') + '"><span class="gzsc-av">' + (match.team ? TM.dress(faceHtml(AVATARS[x]), x % 2) : faceHtml(AVATARS[x])) + '</span><span class="gzsc-nm">' + esc(NAMES[x]) + '</span>' +
          '<span class="gzsc-big gz-num ' + cls(big[x]) + ' is-l' + (wide ? 7 : signed(big[x]).length) + '">' + signed(big[x]) + '</span></span>').join('') + '</div>' +
        (many ? '<div class="gzsc-sep" aria-hidden="true"><span>每局</span></div><div class="gzsc-list">' + list.map((h, i) => '<div class="gzsc-r gz-hist-row' + (h.captured ? ' can-open' : '') + '" data-i="' + i + '"' + (h.captured ? ' role="button" tabindex="0"' : '') + '><span class="gzsc-k">第 ' + h.roundNo + ' 局' +
          (h.captured ? '<span class="gz-hist-caret" aria-hidden="true"></span>' : '') + '</span>' + h.scores.map(cell).join('') + '</div>').join('') + '</div>' : '') + '</div>';
    }
    openDialog('<h2>分数</h2><div class="gzsc-body">' + (match.team && list.length ? TM.line(match.totals) : '') + body + '</div>' +
      '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>',
      (d) => {
        d.classList.add('gzsc-dlg');
        if (match.lobby || !list.length) POP.dress(d, 'day', { w: 236 });
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        d.querySelectorAll('.gz-hist-row.can-open, .gzsc-head.is-one.can-open').forEach((tr) => tr.addEventListener('click', () => showRoundCard(list[+tr.dataset.i])));
      });
  }
  /* ───── ?gzvote=b 两局之间房主提议：清零重来 / 改规则，大家同意才生效（服务器 lib/gongzhu-room.js propose）───── */
  const voteOk = () => !!(GZVOTE && online && online.st && online.st.game && 'vote' in online.st.game);
  function canPropose() {
    const g = online && online.st && online.st.game;
    return voteOk() && isHost() && !online.watching && settleClosable() && g.phase === 'round_end' && !g.vote && !g.paused;
  }
  /* 2026-12-22 用户说上线（?gzonl=0 回旧）联机：房主暂停时的样子换成和单机一样的弹窗（打盹的猪，见 gongzhu-host-pv.js pauseCard）——
   *   12-07 换新弹窗时只换了单机，联机还是 11-23 那版 */
  // 两局之间能改的：限时、终点、明牌、玩法（2026-12-27 用户：房主改规则时玩法也要能换；老服务器没有 modeOk，不出这一行）
  const modeOk = () => !!(online && online.st && online.st.game && online.st.game.modeOk);
  const VOTE_ROWS = (cfg) => ruleRows(cfg).filter(([k]) => k === 'turnSec' || k === 'end' || k === 'expose' || k === 'hearts' || (k === 'mode' && modeOk()));
  // 换成 team 这种玩法，各家（各队）现在是多少分：累计分不动，只有两个真人时自动坐成一队，和服务器 setRulesBetween 一样算
  function totalsAs(g, team) {
    if (!team) return g.totals;
    const t = g.totals.slice(), hs = online.st.players.filter((p) => !p.isAi && !p.left), h = hs.find((p) => p.id === online.st.me), to = h ? (h.seat + 2) % 4 : -1;
    const mate = !g.team && h && hs.length === 2 ? hs.find((p) => p !== h).seat : to;
    if (mate !== to) [t[mate], t[to]] = [t[to], t[mate]];
    return TM.sums(t);
  }
  const gameCfg = (g) => ({ turnSec: g.turnSec | 0, team: g.team ? 1 : 0, rules: g.rules });   // 正打着的这一盘用的规则，写成和房间设置同一个样子
  // 一条提议说成几行字：清零 / 终点 A → B / 限时 A → B
  function voteLines(v, g) {
    const out = [];
    if (v.reset) out.push(['reset', '分数清零，从第 1 局重新打']);
    const cur = gameCfg(g);
    const nxt = { turnSec: v.turnSec != null ? v.turnSec : g.turnSec | 0, team: cur.team, rules: v.rules || g.rules };
    VOTE_ROWS(cur).forEach(([k, label, opts]) => { if (cfgVal(cur, k) !== cfgVal(nxt, k)) out.push([k, label + '：' + cfgText(cur, k, opts) + ' → ' + cfgText(nxt, k, opts)]); });
    return out;
  }
  /* 两局之间房主改规则（2026-12-10 用户）：不投票，点「修改」就生效、不再弹提示；别人的「准备」被清掉，看到改了什么再点准备
   * （准备 = 接受，不接受就离开）。会让这一盘立刻结束的终点（比如有人已经 −1000，再选「有人到 −1000」）灰着点不了。
   * 入口：两局之间牌桌正中的规则签（房主点得动）；菜单里不再放「房间规则」 */
  function editRulesBetween() {
    if (!canPropose()) return;
    const g = online.st.game;
    const now = gameCfg(g), rows = VOTE_ROWS(now);
    const draft = Object.assign({}, now, { rules: Object.assign({}, g.rules) });
    const ends = (k, v) => k === 'end' && R.isMatchOver(totalsAs(g, draft.team), Object.assign({}, g.rules, { end: v }), g.roundNo);   // 改成它这一盘就立刻结束了
    const secHead = (k, label) => (CHIP_IC[k] ? '<div class="gzl-sec" role="img" aria-label="' + label + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + CHIP_IC[k] + '</svg></div>' : '<div class="gz-field-label">' + label + '</div>');
    openDialog('<h2>房间规则</h2>' +
      (GZRS ? rulePick(rows, draft) : rows.map(([k, label, opts]) => secHead(k, label) + '<div class="gz-seg' + (opts.length > 3 ? ' is-4' : '') + '" role="group">' +
        opts.map(([v, t], i) => '<button type="button" data-rk="' + k + '" data-ri="' + i + '" aria-pressed="' + (cfgVal(draft, k) === v) + '">' + t + '</button>').join('') + '</div>').join('')) +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="save" disabled>修改</button></div>',
      (d) => {
        d.classList.add('gzv-dlg', GZRS ? 'gzrs-dlg' : 'is-cf', 'is-hostdlg');
        const paint = () => {
          d.querySelectorAll('[data-rk]').forEach((b) => {
            const k = b.dataset.rk, v = rows.find((x) => x[0] === k)[2][+b.dataset.ri][0];
            const off = (draft.team !== now.team || v !== cfgVal(now, k)) && ends(k, v);
            b.disabled = off; b.classList.toggle('is-off', off);
            b.setAttribute('aria-pressed', String(cfgVal(draft, k) === v));
          });
          d.querySelector('[data-act="save"]').disabled = !ruleChanged(now, draft).length;
        };
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        let endPick = null;   // 这次自己点过的终点：换玩法就不动它
        d.querySelectorAll('[data-rk]').forEach((b) => b.addEventListener('click', () => {
          if (b.disabled) return;
          const k = b.dataset.rk;
          cfgSet(draft, k, rows.find((x) => x[0] === k)[2][+b.dataset.ri][0]);
          if (k === 'end') endPick = draft.rules.end;
          if (k === 'mode') {   // 终点跟着换成新玩法的默认（同等人页）；照新玩法一算就该结束了的，改成「不设终点」
            draft.rules.end = endPick || (draft.team === now.team ? g.rules.end : endFor(g.rules.end, now.team, draft.team));
            if (draft.team !== now.team && ends('end', draft.rules.end)) draft.rules.end = 'none';
          }
          paint();
        }));
        d.querySelector('[data-act="save"]').addEventListener('click', (e) => {
          const b = e.currentTarget;
          rememberRoomCfg(draft);
          const body = { reset: false };
          if (draft.turnSec !== now.turnSec) body.turnSec = draft.turnSec;
          if (draft.team !== now.team) body.team = draft.team;
          if (draft.rules.end !== g.rules.end || draft.rules.expose !== g.rules.expose || draft.rules.hearts !== g.rules.hearts) body.rules = Object.assign({ end: draft.rules.end, hearts: draft.rules.hearts }, GZEXP ? { expose: !!draft.rules.expose } : {});
          POP.wait(b, () => onlineAct('propose', body)).then((res) => { if (res && b.isConnected) closeDialog(); });
        });
        paint();
      });
  }

  /* ───── 分数清零（2026-12-10 用户）─────
   * 房主点菜单「分数清零」→ 弹窗（画：转圈的箭头围着一块记分牌，−158 翻成 0，猪在旁边蹦），右下「发起提议」；
   * 发起后不关弹窗，原地换成「等大家表态」：每个要表态的人一行，思考中… / 同意 / 不同意。一票否决：有人不同意就立刻收场，
   * 没表态的那几行灰掉写「不用表态了」，底下一句「X 不同意，分数没清零」+「好」。都同意 → 记分牌翻成 0、「分数清零了」，一会儿自己收起。
   * 客人：弹「房主提议分数清零」，同一幅画，「分数清零」四个字用直角引号框起来，「不同意 / 同意」；点了同意也换成同一张进度表 */
  function resetArt(done, fail) {
    // 记分牌上翻的是看卡的人自己现在的累计分（2026-12-11 用户）；自己是 0（或观战）就拿桌上绝对值最大的那家；位数多了字自动缩小
    const tt = (match && match.totals) || [0, 0, 0, 0];
    let n0 = watching() ? 0 : tt[0];
    if (!n0) n0 = tt.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0);
    if (PIG2) return PIG2.reset({ n: signed(n0), pos: n0 > 0, ok: done, no: fail });
    const board = '<div class="gzv-board"><span class="gzv-b-a gz-num is-l' + Math.min(6, signed(n0).length) + (n0 > 0 ? ' pos' : '') + '">' + signed(n0) + '</span><span class="gzv-b-b gz-num">0</span></div>';
    const pig = dlgPig();
    const INK = '#1d1b18';
    return '<div class="gz-cf-art is-reset' + (done ? ' is-done' : fail ? ' is-fail' : '') + '" aria-hidden="true">' +
      '<svg class="gz-cf-ring" viewBox="0 0 120 120"><g fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round">' +
      '<path d="M60 12A48 48 0 0 1 106.6 48.4"/><path d="M60 108A48 48 0 0 1 13.4 71.6"/></g>' +
      '<path d="M114.8 48.4L109.9 63.7L99.1 51.7Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M5.2 71.6L10.1 56.3L20.9 68.3Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/></svg>' +
      board +
      (pig ? '<div class="gz-cf-pig">' + pig + '</div>' : '') + '</div>';
  }
  /* 「结束这一盘」走同一套表态（2026-12-26 用户：结束也要全体成员同意，经典、组队都一样）：end = 提议的是结束。
   * 都同意就直接上领奖台，不另弹「通过」；离开、掉线的人不用等 */
  const voteQ = (end) => '<span class="gzv-q">「</span>' + (end ? '结束这一盘' : '分数清零') + '<span class="gzv-q">」</span>';
  const voteArt = (end, ok, no) => (!end ? resetArt(ok, no) : no && PIG2 ? PIG2.end(true) : confirmArt('结束'));
  const RESET_IC = '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4"/><path d="M19.6 4.2v4.2h-4.2"/>';
  function showReset(end) {
    if (!canPropose()) return;
    openDialog((GZTOP ? '<p class="gzv-what">' + voteQ(end) + '</p>' + voteArt(end) : voteArt(end) + '<p class="gzv-what">' + voteQ(end) + '</p>') + '<p class="gz-note gzv-note">发起提议后，在线成员一致同意方可生效</p>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="send" data-autofocus>发起提议</button></div>',
      (d) => {
        d.classList.add('gzv-dlg', 'is-cf', 'gzv-reset');
        POP.dress(d, 'day');
        d.dataset.vk = 'ask';
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        d.querySelector('[data-act="send"]').addEventListener('click', (e) => {
          online.voteWatch = -1;   // 等服务器回来那份提议，就地换成进度表
          POP.wait(e.currentTarget, () => (end ? onlineAct('end_match') : onlineAct('propose', { reset: true }))).then((res) => { if (!res) { online.voteWatch = null; closeDialog(); } });
        });
      });
  }
  // 进度表：v = 进行中的提议，或刚结束的那份（online.voteSnap）+ 结果 L
  function voteBoardHtml(v, L) {
    const me = online.mySeat;
    const who = (s) => { const p = playerAt(s); return p ? p.nick : s === me ? '我' : '空位'; };   // 名字和牌桌上一样：加粗、会员色、菱形猪鼻（2026-12-27 用户），自己也写自己的名字
    const face = (s) => { const p = playerAt(s); return '<span class="gzv-av">' + faceHtml(p ? avatarOf(p) : '') + '</span>'; };
    const seats = [v.by].concat(v.need.filter((s) => s !== v.by));
    const gone = (s) => { const p = playerAt(s); return !!p && !p.online; };
    const row = (s) => {
      let st, c;
      if (s === v.by) { st = '发起'; c = 'is-by'; }
      else if (L && !L.ok && L.who === s) { st = '不同意'; c = 'is-no'; }
      else if (L && L.skip && L.skip.includes(s)) { st = gone(s) ? '掉线' : '未表态'; c = 'is-off'; }   // 没等他（掉线、托管的，规矩在服务器 voters 上面）
      else if (v.yes[s] || (L && L.ok)) { st = '同意'; c = 'is-yes'; }
      else if (L) { st = '不用表态了'; c = 'is-off'; }
      else if (gone(s)) { st = '掉线'; c = 'is-off'; }
      else if (online.st.game.rev && online.st.game.rev[s]) { st = '在看复盘'; c = 'is-wait'; }   // 不打扰他，看完了才会问他
      else { st = '思考中<i class="gzv-dots"><b>.</b><b>.</b><b>.</b></i>'; c = 'is-wait'; }
      return '<div class="gzv-row ' + c + '" data-seat="' + loc(s) + '">' + face(s) + '<span class="gzv-nm">' + esc(who(s)) + '</span><span class="gzv-st">' + st + '</span></div>';
    };
    // 2026-12-10 用户：结果只写「「分数清零」通过 / 未通过」，不写谁不同意之类的说明
    const head = !L ? '<p class="gzv-sub">等大家表态</p><p class="gzv-what">' + voteQ(v.end) + '</p>'
      : '<p class="gzv-what' + (L.ok ? ' is-ok' : ' is-no') + '">' + voteQ(v.end) + '<em>' + (L.ok ? '通过' : '未通过') + '</em></p>';
    return (GZTOP ? head + voteArt(v.end, L && L.ok, L && !L.ok) : voteArt(v.end, L && L.ok, L && !L.ok) + head) +
      '<div class="gzv-list">' + seats.map(row).join('') + '</div>' +
      (L ? '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>' : '');
  }
  function showVoteBoard(v, L) {
    // 见 GZRST：从上一张清零卡换过来（发起 → 等表态 → 结果）时，高度从旧的平滑过渡到新的，内容淡入；同一阶段里刷新进度不动画
    const kind = L ? 'res' : 'wait';
    const morph = GZRST && !GZTOP && !els.mask.hidden && els.dialog.classList.contains('gzv-reset') && els.dialog.dataset.vk !== kind && !reduceMotion();
    const h0 = morph ? els.dialog.getBoundingClientRect().height : 0;
    const fresh = !dlgIs('gzv-reset');   // 从上一张清零卡换过来的不再弹一下，只有第一次打开才弹
    openDialog(voteBoardHtml(v, L), (d) => {
      d.classList.add('gzv-dlg', 'is-cf', 'gzv-reset', 'gzv-board-dlg');
      dyeNames();
      const sc = POP.dress(d, !L ? 'day' : L.ok ? 'sun' : 'dim', { pop: fresh });
      d.dataset.vk = kind;
      const c = d.querySelector('[data-close]');
      if (c) c.addEventListener('click', closeDialog);
      if (morph) {
        const h1 = d.getBoundingClientRect().height;
        if (Math.abs(h1 - h0) > 1) {
          // 猪头高出上沿：不能整张裁，只裁底下（高度还没长到的那截）
          d.style[sc ? 'clipPath' : 'overflow'] = sc ? 'inset(-60px -8px -4px)' : 'hidden';
          d.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 280, easing: 'cubic-bezier(.3, .7, .35, 1)' })
            .finished.then(() => { d.style.overflow = d.style.clipPath = ''; }, () => { d.style.overflow = d.style.clipPath = ''; });
        }
        [...d.children].filter((x) => !x.matches('.gzps-sc, .gzps-art')).forEach((x) => x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }));
      }
    });
  }

  /* 清零通过：牌桌上四家头像下的累计分，不管原来正负，一起慢慢滚到 0（新一盘已经从 0 画好了，这里把旧数字接上再滚下来） */
  function rollTotalsToZero() {
    const prev = online.prevTotals;
    if (!prev) return;
    for (let s = 0; s < 4; s++) {
      const tot = els.seats[s] && els.seats[s].querySelector('.gz-total');
      if (!tot || !prev[s]) continue;
      tot.dataset.v = prev[s];
      tot.textContent = signed(prev[s]);
      tot.classList.toggle('neg', prev[s] < 0);
      tot.classList.toggle('pos', GZGREEN && prev[s] > 0);
      rollNumber(tot, 0, 1500);
    }
  }
  const dlgIs = (c) => !els.mask.hidden && els.dialog.classList.contains(c);
  const boardOpen = () => !!els.dialog.querySelector('.gzv-list') && !els.mask.hidden;
  // 收到新状态：有我要表态的提议 → 弹「同意 / 不同意」；我在看进度表 → 刷新；提议有了结果 → 进度表上写结果（没在看就说一句）
  function syncVote() {
    if (!voteOk()) return;
    const g = online.st.game, v = g.vote, me = online.mySeat;
    if (online.voteDone == null) online.voteDone = g.voteLast ? g.voteLast.id : 0;   // 刚进来 / 刷新：以前的结果不再提
    if (v) online.voteSnap = { id: v.id, by: v.by, end: !!v.end, need: v.need.slice(), yes: v.yes.slice() };
    if (g.voteLast && online.voteDone !== g.voteLast.id) {
      online.voteDone = g.voteLast.id;
      const L = g.voteLast;
      let snap = online.voteSnap && online.voteSnap.id === L.id ? online.voteSnap : null;
      // 见 GZRST：没收到过这次提议（别人托管 / 离开不用表态，或表态太快）就用结果补一份：发起的是房主，要表态的是在座、没离开、没托管的真人
      if (GZRST && !snap && L.reset) {
        const host = online.st.players.find((p) => p.id === online.st.hostId);
        const by = host ? host.seat : me;
        // 要表态的：在座的真人，离开了房间的、被请离的不算；通过了就是都同意了，跳过的写在 L.skip 里
        const need = online.st.players.filter((p) => !p.isAi && !p.kicked && !p.left && p.seat >= 0).map((p) => p.seat).filter((s, i, a) => s !== by && a.indexOf(s) === i);
        const yes = [false, false, false, false]; yes[by] = true;
        snap = { id: L.id, by, end: false, need: [by].concat(need), yes };
      }
      const watching = boardOpen() || online.voteWatch === L.id || dlgIs('gzv-ask') ||
        (GZRST && L.ok && L.reset);   // 见 GZRST：清零通过对谁都弹结果卡（旧结算页已经没用了，直接换掉）
      online.voteWatch = null;
      if (Date.now() - (L.at || 0) < 30000 && !(L.end && L.ok)) {   // 同意结束的：盘终直接上领奖台（onlineIdle）
        if (snap && watching && !(L.why === 'no' && L.who === me)) {
          showVoteBoard(snap, L);
          if (L.ok) rollTotalsToZero();
          if (L.ok) { const id = L.id; setTimeout(() => { if (boardOpen() && online && online.voteDone === id) closeDialog(); }, 2600); }
        } else if (!(L.why === 'no' && L.who === me) && !(online.watching && !L.ok)) {   // 观战的没见过这次提议，没通过 = 什么都没变，不拿弹窗打断他（2026-12-26 刁钻测试）
          if (dlgIs('gzv-ask')) closeDialog();
          toast(L.ok ? '大家都同意了：分数清零，重新开始' : (L.why === 'no' ? (playerAt(L.who) || { nick: '有人' }).nick + '不同意，' : '没等到大家都同意，') + (L.end ? '接着打' : '分数没清零'));
        }
      }
    }
    if (!v) { if (dlgIs('gzv-ask')) closeDialog(); return; }
    if (online.watching) return;
    // 房主刚发起 / 我点了同意：进度表就地刷新
    if (online.voteWatch === -1 && v.by === me) online.voteWatch = v.id;
    // 刷新 / 退出去又回来：我发起的、我同意过的那次还没完，进度表接着摆，不然只剩一张结算页，像没提过一样；晚到的结算页把它盖掉时也一样（2026-12-26 刁钻测试第二十轮）
    if (online.voteWatch == null && (v.by === me || v.yes[me]) && !revOpen()) { online.voteWatch = v.id; showVoteBoard(v, null); return; }
    if (online.voteWatch === v.id) { if (boardOpen() || dlgIs('gzv-reset') || dlgIs('is-settle')) showVoteBoard(v, null); return; }
    /* 还等着我表态就一直摆着（2026-12-22 边界排查）：以前弹过一次就算问过了，被晚到的结算页盖掉、或者点了没送到，都不再问，
     * 发起的人干等到时间、白白不通过。voteSent = 我点过、已经送出去的那一份 */
    if (!v.need.includes(me) || v.yes[me] || online.voteSent === v.id || (dlgIs('gzv-ask') && els.dialog.dataset.vid === String(v.id))) return;
    if (revOpen()) return;   // 正看着复盘：看完再问，见 afterReview
    if (match.round || !online.idle) return;   // 桌上还在放最后几墩：先看完、出了结算页再问（onlineIdle 里会再来）。以前当场弹，桌子停在半路，还不知道这局多少分就让他表态（2026-12-26 刁钻测试第二十轮）
    const by = playerAt(v.by);   // 提议以后房主走了、换了人（可能就是我）：写提议那个人的名字，别再说「房主」
    const askHead = '<p class="gzv-sub">' + (by && by.id !== online.st.hostId ? '<b class="gzv-by" data-seat="' + loc(v.by) + '">' + esc(by.nick) + '</b>' : '房主') + '提议</p><p class="gzv-what">' + voteQ(v.end) + '</p>';
    openDialog((GZTOP ? askHead + voteArt(v.end) : voteArt(v.end) + askHead) +
      '<p class="gz-note gzv-note">在线成员一致同意后方可生效</p>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-vote="0">不同意</button><button type="button" class="gz-btn gz-btn-primary" data-vote="1" data-autofocus>同意</button></div>',
      (d) => {
        d.classList.add('gzv-dlg', 'is-cf', 'gzv-reset', 'gzv-ask');
        POP.dress(d, 'day');
        d.dataset.vk = 'ask'; d.dataset.vid = v.id;
        dyeNames();
        unasked(d);
        d.querySelectorAll('[data-vote]').forEach((b) => b.addEventListener('click', () => {
          const on = b.dataset.vote === '1';
          if (on) { online.voteWatch = v.id; const snap = online.voteSnap; snap.yes[me] = true; showVoteBoard(snap, null); }
          else closeDialog();
          const my = online;
          my.voteSent = v.id;
          onlineAct('vote', { on, id: v.id }, (e) => { if (!STALE.has(e.error)) { my.voteSent = my.voteWatch = null; syncVote(); } });   // 没送到：再问我一次
        }));
      });
  }
  /* 房主改了规则（服务器 ruleChange）：别人弹一张「房主修改了规则」，前后对比，「离开房间 / 知道了」（知道了 ≠ 准备），
   * 不写说明字，点框外 = 知道了。改过的那项在牌桌正中的规则签里标红，到下一局开打为止 */
  // 我正在改名字：等我关掉再说，别把打到一半的字顶掉（刚进房间大家都在改名字，房主正好在调规则。2026-12-26 刁钻测试）
  function holdForName(go) {
    if (!dlgIs('is-nm2')) return false;
    const my = online;
    clearInterval(holdForName.t);
    holdForName.t = setInterval(() => {
      if (online === my && dlgIs('is-nm2')) return;
      clearInterval(holdForName.t);
      if (online === my && my.st) go();
    }, 300);
    return true;
  }
  function syncRuleChange() {
    const g = online.st.game, rc = g.ruleChange;
    if (online.ruleDone == null || !rc || online.ruleDone === rc.id) { online.ruleDone = rc ? rc.id : 0; if (!online.ruleOpen || online.ruleOpen.round !== g.roundNo) online.ruleSeen = gameCfg(g); return; }
    if (g.phase === 'round_end' && (match.round || !online.idle)) return;   // 桌上还在放最后几墩：等结算页出来再弹（onlineIdle 里会再来），不然一弹就被它盖掉
    if (!isHost() && holdForName(() => { if (online.inGame && online.st.game) syncRuleChange(); })) { online.ruleHeld = rc.id; return; }
    online.ruleDone = rc.id;
    /* 从哪儿比起：我上次看过的那一份。房主接连改两次、我还没点「知道了」，要把两次并在一起说，不能只剩后一次的（2026-12-26 刁钻测试） */
    const to = gameCfg(rc.to), from = online.ruleSeen || gameCfg(rc.from), chg = ruleChanged(from, to), hi = online.ruleHi && online.ruleHi.round === g.roundNo ? online.ruleHi : { round: g.roundNo, from };
    online.ruleHi = { round: g.roundNo, from: hi.from, keys: ruleChanged(hi.from, to).map(([k]) => k) };
    renderRoundNo();   // 改成 / 不再是「打满 10 局」：「第 3 / 10 局」的 10 跟着有没有
    online.seenCfg = online.st.config;
    if (g.ready && online.mySeat >= 0 && !g.ready[online.mySeat]) online.readySent = false;   // 改规则清掉了我的准备
    const open = !els.mask.hidden && els.dialog.querySelector('[data-sheet="rules"]'), was = online.ruleOpen;
    online.ruleOpen = null;
    if (isHost() || (!open && online.ruleHeld !== rc.id && Date.now() - (rc.at || 0) > 60000)) { online.ruleSeen = to; return; }
    const back = dlgIs('is-settle') || !!(open && was && was.back);   // 从结算页弹出来的：看完回结算页
    const home = () => { if (back && online && online.st.game && online.st.game.phase === 'round_end' && match && match.last && !match.round) showSettlement(); };
    if (open) closeDialog();
    if (!chg.length) { online.ruleSeen = to; if (open) home(); return; }   // 改了又改回来：等于没改
    const rows = GZRS ? ruleDiff(chg, from, to) : chg.map(([k, label, opts]) =>
      '<div class="gzl-chg-row"><svg class="gzl-chg-ic" viewBox="0 0 24 24" role="img" aria-label="' + label + '">' + CHIP_IC[k] + '</svg><s>' + esc(cfgText(from, k, opts)) + '</s><i class="gzl-arrow" aria-hidden="true">→</i><b>' + esc(cfgText(to, k, opts)) + '</b></div>').join('');
    const canLeave = !online.watching;
    online.ruleOpen = { back, round: g.roundNo };
    openDialog('<h2>房主修改了规则</h2><div class="' + (GZRS ? 'gzrs-list' : 'gz-rulelist gzl-chg') + '" data-sheet="rules" data-kind="changed">' + rows + '</div>' +
      '<div class="gz-actions">' + (canLeave ? '<button type="button" class="gz-btn" data-act="leave">离开房间</button>' : '') +
      '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>知道了</button></div>',
      (d) => {
        d.classList.add('gzv-dlg', ...(GZRS ? ['gzrs-dlg', 'is-see'] : ['is-cf']));
        unasked(d);
        d.querySelector('[data-close]').addEventListener('click', () => { if (online) { online.ruleOpen = null; online.ruleSeen = to; } closeDialog(); home(); });
        const lv = d.querySelector('[data-act="leave"]');
        if (lv) lv.addEventListener('click', () => { closeDialog(); askLeaveForGood(); });
      });
  }
  /* 两局之间牌桌正中：房号牌（四角小花色，底下「复制邀请链接」）+ 牌下面两枚规则签（限时 · 终点，写全「不设终点」），
   * 刚改过的那枚红底白字；房主的签点得动（改规则） */
  function rulesTagsHtml() {
    if (!voteOk()) return '';
    const g = online.st.game;
    const hi = online.ruleHi && online.ruleHi.round === g.roundNo ? online.ruleHi.keys : [];
    const cfg = gameCfg(g);
    const can = canPropose();
    const card = (k, label, opts) => '<span class="gzv-rc' + (hi.includes(k) ? ' is-new' : '') + '"><i class="gzv-mc is-' + k + '">' + ruleCardSvg(k, cfg) + (hi.includes(k) ? '<b class="gzv-seal">新</b>' : '') + '</i><small>' + esc(cfgText(cfg, k, opts)) + '</small></span>' + ruleSep(k);
    const rows = VOTE_ROWS(cfg);
    const inner = rows.map(([k, label, opts]) => card(k, label, opts)).join('');
    const aria = rows.map(([k, label, opts]) => label + '：' + cfgText(cfg, k, opts)).join('，');
    return can ? '<button type="button" class="gzv-rules is-host" data-nb="rules" aria-label="改规则（' + esc(aria) + '）">' + inner + '</button>'
      : '<div class="gzv-rules" role="img" aria-label="' + esc(aria) + '">' + inner + '</div>';
  }
  /* 规则小牌（照百变小咪大厅的规则小牌）：限时 = 秒表，红扇形按秒数走（不限时 = 空表盘里一道 ∞ 形的发条）；终点 = 红旗，旗上写 −1000 / ±1000 / 10 / ∞ */
  function ruleCardSvg(k, cfg) {
    const INK = '#1d1b18', RED = '#b4392c', CREAM = '#fffdf8';
    let s;
    if (k === 'turnSec') {
      const t = cfg.turnSec | 0;
      s = '<rect x="42" y="12" width="16" height="9" rx="3" fill="' + INK + '"/><circle cx="50" cy="56" r="29" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="7"/>';
      if (!t) s += '<path d="M50 56c-4-6-8-9-12-9a9 9 0 0 0 0 18c4 0 8-3 12-9s8-9 12-9a9 9 0 0 1 0 18c-4 0-8-3-12-9Z" fill="none" stroke="' + RED + '" stroke-width="5.5" stroke-linejoin="round"/>';
      else {
        const a = (t <= 10 ? 120 : t <= 20 ? 240 : 300) * Math.PI / 180, r = 21, x = 50 + r * Math.sin(a), y = 56 - r * Math.cos(a);
        s += '<path d="M50 56V' + (56 - r) + 'A' + r + ' ' + r + ' 0 ' + (a > Math.PI ? 1 : 0) + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) + 'Z" fill="' + RED + '" opacity=".85"/><circle cx="50" cy="56" r="4" fill="' + INK + '"/>';
      }
    } else if (k === 'mode') {
      // 玩法（2026-12-26 用户：原来两张都是一桌四个点、只差颜色，分不出来）：经典 = 一只猪头，组队 = 主页面那张牌上的蓝帆船（gongzhu-icons.js 的 boat）
      s = !cfg.team ? '<g transform="translate(3 9) scale(.67)">' + pigHead(++pigSeq + 'rc', 'calm') + '</g>' : window.GZIC.boat;
    } else if (k === 'expose') {
      // 明牌（2026-12-16 用户：一眼分得清）：一张牌上一只眼睛；不明牌 = 整张灰掉、斜一道红杠
      const on = !!cfg.rules.expose, ink = on ? INK : '#b9b1a4';
      s = '<rect x="24" y="12" width="52" height="76" rx="8" fill="' + CREAM + '" stroke="' + INK + '" stroke-width="5"/>' +
        '<path d="M32 50s8-14 18-14 18 14 18 14-8 14-18 14-18-14-18-14Z" fill="none" stroke="' + ink + '" stroke-width="5.5" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="50" r="6.5" fill="' + ink + '"/>' +
        (on ? '' : '<path d="M28 84 72 16" stroke="' + RED + '" stroke-width="6" stroke-linecap="round"/>');
    } else if (k === 'hearts') {
      // 红桃（2026-12-29 用户选的「扇形牌加红绸带」）：三张红桃牌，绸带上写 13 张红桃一共扣几分；数字是描好的轮廓（Tinos 粗体），不靠字体
      const DEEP = '#7d221a', rc = (x, y, w, h, f) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="7" fill="' + f + '" stroke="' + INK + '" stroke-width="3.6"/>';
      const N = cfg.rules.hearts === 'classic'
        ? 'M41.8 79H30.2V76.4Q31.4 75.2 32.3 74.2Q34.5 72 35.5 70.8Q36.6 69.5 37 68.2Q37.5 66.9 37.5 65.2Q37.5 63.7 36.8 62.8Q36.1 61.9 34.9 61.9Q34 61.9 33.5 62Q33 62.2 32.6 62.6L32 65.2H30.8V61Q31.9 60.8 32.9 60.6Q34 60.5 35.2 60.5Q38.2 60.5 39.8 61.7Q41.4 62.9 41.4 65.2Q41.4 66.7 41 67.9Q40.5 69 39.5 70.1Q38.4 71.2 35.3 73.7Q34.2 74.7 32.8 75.9H41.8ZM55.9 69.8Q55.9 79.3 49.9 79.3Q47 79.3 45.5 76.8Q44.1 74.4 44.1 69.8Q44.1 65.2 45.5 62.8Q47 60.4 50 60.4Q52.9 60.4 54.4 62.8Q55.9 65.2 55.9 69.8ZM51.9 69.8Q51.9 65.5 51.4 63.6Q51 61.8 49.9 61.8Q48.9 61.8 48.5 63.6Q48.1 65.4 48.1 69.8Q48.1 74.2 48.5 76.1Q48.9 77.9 49.9 77.9Q51 77.9 51.4 76Q51.9 74.1 51.9 69.8ZM69.9 69.8Q69.9 79.3 63.9 79.3Q61 79.3 59.5 76.8Q58.1 74.4 58.1 69.8Q58.1 65.2 59.5 62.8Q61 60.4 64 60.4Q66.9 60.4 68.4 62.8Q69.9 65.2 69.9 69.8ZM65.9 69.8Q65.9 65.5 65.4 63.6Q65 61.8 63.9 61.8Q62.9 61.8 62.5 63.6Q62.1 65.4 62.1 69.8Q62.1 74.2 62.5 76.1Q62.9 77.9 63.9 77.9Q65 77.9 65.4 76Q65.9 74.1 65.9 69.8Z'
        : 'M36.8 66.3Q36.8 63.5 38.4 62Q40 60.5 42.8 60.5Q46 60.5 47.5 62.7Q49 65 49 69.8Q49 72.9 48.1 75Q47.3 77.1 45.6 78.2Q44 79.3 41.7 79.3Q39.4 79.3 37.5 78.7V74.5H38.7L39.2 77.2Q39.7 77.5 40.4 77.7Q41 77.9 41.7 77.9Q43.1 77.9 44 76.2Q44.8 74.5 44.9 71.4Q43.5 71.9 42.1 71.9Q39.6 71.9 38.2 70.4Q36.8 68.9 36.8 66.3ZM40.8 66.3Q40.8 70.2 42.9 70.2Q44 70.2 45 70V69.8Q45 65.8 44.5 63.8Q44 61.8 42.8 61.8Q40.8 61.8 40.8 66.3ZM59.4 77.5 62.6 77.8V79H52.2V77.8L55.4 77.5V63.7L52.3 64.7V63.6L57.4 60.5H59.4Z';
      s = '<g transform="rotate(-16 50 88)">' + rc(29, 12, 42, 58, '#eeb9b0') + '</g><g transform="rotate(16 50 88)">' + rc(29, 12, 42, 58, '#eeb9b0') + '</g>' + rc(28, 7, 44, 62, CREAM) +
        '<path transform="translate(32 15.4) scale(.36)" d="M50 88C20 66 7 50 7 33 7 19 17 10 29 10 39 10 46 15 50 24 54 15 61 10 71 10 83 10 93 19 93 33 93 50 80 66 50 88Z" fill="' + RED + '"/>' +
        '<path d="M4 66h16v24H4l6-12ZM96 66H80v24h16l-6-12Z" fill="#8f2b20" stroke="' + DEEP + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M13 58Q50 52 87 58V84Q50 78 13 84Z" fill="' + RED + '" stroke="' + DEEP + '" stroke-width="3" stroke-linejoin="round"/><path d="' + N + '" fill="' + CREAM + '"/>';
    } else {
      // 终点（2026-12-26 用户：黑框奶白旗「有点丑」）：四面同一种飘着的红旗、木旗杆，和盘终插的那面一样；字写在旗上（12-16 用户），用自带的 GZ Num，各系统一样。
      // 写 1000 的旗面宽、旗杆靠左，另外两面窄一点；整面旗在牌正中（12-24 用户：图标要正）
      const e = cfg.rules.end, big = e === 'lose1000' || e === 'pm1000', x = big ? 11 : 21, DEEP = '#7d221a', WOOD = '#6b3d22';
      const line = (c, w, d) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
      const num = (cx, y, size, t) => '<text x="' + cx + '" y="' + y + '" text-anchor="middle" font-family="GZ Num, Georgia, serif" font-weight="700" font-size="' + size + '"' + (big ? ' textLength="55" lengthAdjust="spacingAndGlyphs"' : '') + ' style="font-variant-numeric:lining-nums" fill="' + CREAM + '">' + t + '</text>';
      const cloth = big ? 'M12 20C27 13 39 25 55 20S83 14 94 19V59C81 54 69 63 53 60S27 53 12 60Z' : 'M22 18C34 11 46 23 58 18S76 14 84 17V57C76 53 66 61 56 58S36 51 22 58Z';
      s = '<path d="' + cloth + '" fill="' + RED + '"/>' + line(DEEP, 3.2, cloth) + line(WOOD, 6, 'M' + x + ' 12V90') + line('#c08a50', 2.4, 'M' + x + ' 12V90') +
        '<circle cx="' + x + '" cy="11" r="5" fill="#e3b45a" stroke="' + WOOD + '" stroke-width="2.6"/>' +
        (e === 'lose1000' ? line(CREAM, 5, 'M20 40h9') + num(62, 48.5, 25, '1000')
          : e === 'pm1000' ? line(CREAM, 4.4, 'M24.5 31v10M19.5 36h10M19.5 46h10') + num(62, 48.5, 25, '1000')
          : /^rounds\d+$/.test(e) ? num(54, 49, 32, e.slice(6))   // 联机的 10 局、单机开局单的 1 / 3 / 6 / 9 局
          // 「不设终点」= 「不限时」那道 ∞（同一条路径）
          : '<path transform="translate(53 38) scale(1.02) translate(-50 -56)" d="M50 56c-4-6-8-9-12-9a9 9 0 0 0 0 18c4 0 8-3 12-9s8-9 12-9a9 9 0 0 1 0 18c-4 0-8-3-12-9Z" fill="none" stroke="' + CREAM + '" stroke-width="6" stroke-linejoin="round"/>');
    }
    // width / height 写死一个小尺寸：样式表万一没下来，也只是一枚小图标，不会撑成整块（有样式时被 CSS 覆盖）
    return '<svg viewBox="0 0 100 100" width="34" height="34" aria-hidden="true">' + s + '</svg>';
  }


  /* 见 GZRS。改规则：一组一排小牌，组和组之间是开局单那种细线夹图标；看规则：三张摆开；改了什么：旧牌 → 新牌 */
  const ruleOne = (k, v) => ruleCardSvg(k, { turnSec: k === 'turnSec' ? v : 0, team: k === 'mode' && v ? 1 : 0, rules: { [k]: v } });
  const ruleFace = (k, v, t, cls) => '<span class="gzrs-c' + (cls ? ' ' + cls : '') + '"><i class="gzv-mc is-' + k + '">' + ruleOne(k, v) + '</i><small>' + esc(t) + '</small></span>';
  // 「玩法」和一局里的规则之间一道分割线（2026-12-26 用户，照百变小咪）：弹窗里玩法单占最上面一截，等人页 / 看规则那排是一道竖线
  const ruleSep = (k) => (k === 'mode' ? '<i class="gzrs-sep" aria-hidden="true"></i>' : '');
  function rulePick(rows, draft) {
    const m = rows[0][0] === 'mode';
    return '<div class="gzrs-pick' + (m ? ' is-m' : '') + '">' + rows.map(([k, label, opts]) =>
      '<div class="gzrs-sec is-' + k + '">' + (k === 'mode' ? '' : '<div class="gzl-sec" aria-hidden="true"><svg viewBox="0 0 24 24">' + CHIP_IC[k] + '</svg></div>') +
      '<div class="gzrs-row is-n' + opts.length + '" role="group" aria-label="' + label + '">' + opts.map(([v, t], i) =>
        '<button type="button" class="gzrs-o" data-rk="' + k + '" data-ri="' + i + '" aria-pressed="' + (cfgVal(draft, k) === v) + '">' +
        ruleFace(k, v, t) + '</button>').join('') + '</div></div>').join('') + '</div>';
  }
  const ruleShow = (rows, cfg) => '<div class="gzrs-show">' + rows.map(([k, , opts]) => ruleFace(k, cfgVal(cfg, k), cfgText(cfg, k, opts)) + ruleSep(k)).join('') + '</div>';
  const ruleDiff = (rows, a, b) => rows.map(([k, , opts]) => '<div class="gzrs-diff">' + ruleFace(k, cfgVal(a, k), cfgText(a, k, opts), 'is-old') +
    '<i class="gzl-arrow" aria-label="改成">→</i>' + ruleFace(k, cfgVal(b, k), cfgText(b, k, opts)) + '</div>').join('');

  /* 某一局的明细：叠在「每局得分」上面的小窗（不展开在表格里，展开多了一大串很乱）。
   * 和结算页同一套行：名字 · 吃牌 · 本局；挤得看不清的那家换成两行。
   * 见 GZNM6：结算页 2026-12-07 换成头像 + 条形时漏了这里（12-23 用户），现在就是那一局的结算页：条和累计按打完那一局时算 */
  let subMask = null;
  function editableEl(n) { return !!(n && n.closest && n.closest('input, textarea')); }
  function nodeEl(n) { return n && n.nodeType === 1 ? n : n && n.parentElement; }
  // force：连输入框里的选区也清（复制用的那个看不见的输入框）
  function clearSelection(force) {
    const sel = window.getSelection && window.getSelection();
    if (!sel || !sel.rangeCount) return;
    if (!force && editableEl(document.activeElement)) return;
    try { sel.removeAllRanges(); } catch (_) { /* ignore */ }
  }
  let subOnClose = null;   // 小窗关掉时要做的事（确认框：没开别的弹窗时把钟接着走）
  function closeSub() {
    if (!subMask || subMask.hidden) return;
    const a = document.activeElement;
    if (a && subMask.contains(a) && a.blur) a.blur();
    clearSelection(true);
    subMask.hidden = true; subMask.firstChild.innerHTML = '';
    const f = subOnClose; subOnClose = null;
    if (f) f();
  }
  function subBox() {
    if (!subMask) {
      subMask = document.createElement('div');
      subMask.className = 'gz-dialog-mask gz-sub-mask';
      subMask.innerHTML = '<div class="gz-dialog gz-sub" role="dialog" aria-modal="true"></div>';
      subMask.addEventListener('click', (e) => { if (e.target === subMask || e.target.closest('[data-sub-close]')) closeSub(); });
      els.app.appendChild(subMask);
    }
    closeSub();
    subMask.firstChild.classList.remove('is-cf', 'is-note', 'is-hx2', 'is-hx0');
    POP.strip(subMask.firstChild);
    // 底下没开弹窗（从菜单直接点的）：问的这会儿钟先停，关掉再走
    if (els.mask.hidden) { pauseClock(); subOnClose = () => { if (els.mask.hidden) resumeClock(); }; }
    return subMask.firstChild;
  }
  /* 确认框：不用系统的 confirm()——微信内置浏览器会把它吞掉（点了没反应）。叠在当前弹窗上面的小窗，
   * 取消 / 点外面 / Esc = 什么也不做、回到原来那一层；确定才做。底下的弹窗（结算、房间设置）原样留着 */
  // 确认框主键的图标（?gzicon=b）：按键上的字挑；没有对应的就打一个勾
  const CONFIRM_IC = {
    '重开': window.GZIC.p.restart, '离开': window.GZIC.p.leave, '退出': window.GZIC.p.leave, '请他离开': window.GZIC.p.kick,
    '结束': window.GZIC.p.end,
    '好': '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  };
  CONFIRM_IC['新开'] = CONFIRM_IC['重开'];
  // 弹窗里的小全身猪：不带贴纸白边、和大脸一样的明暗，hmm = 疑惑（空排行榜）
  function dlgPig(hmm) {
    const So = window.GongzhuSocial;
    return (So && (PIGS && So.pigDlg ? So.pigDlg(hmm && 'hmm') : So.PIG_B)) || '';
  }
  /* ?gzpop=b：确认框照百变小咪暂停页的比例（300 宽、大圆角），正中一个会动的小猪：
   *   重开 = 小猪在一圈转着的箭头里原地小跑；离开 = 小猪一路小跑出门；结束 = 小猪在终点旗旁边蹦 */
  function confirmArt(okLabel) {
    const pig = dlgPig();
    if (!pig) return '';
    const kind = okLabel === '重开' || okLabel === '新开' ? 'again' : okLabel === '结束' ? 'end' : 'leave';
    if (PIG2) return PIG2[kind]();
    const INK = '#1d1b18';
    const prop = kind === 'again'
      ? '<svg class="gz-cf-ring" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round">' +
        '<path d="M60 12A48 48 0 0 1 106.6 48.4"/><path d="M60 108A48 48 0 0 1 13.4 71.6"/></g>' +
        '<path d="M114.8 48.4L109.9 63.7L99.1 51.7Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M5.2 71.6L10.1 56.3L20.9 68.3Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/></svg>'
      : kind === 'leave'
        ? '<svg class="gz-cf-door" viewBox="0 0 60 100" aria-hidden="true"><rect x="6" y="6" width="44" height="90" rx="3" fill="#3a3026"/>' +
          '<path d="M10 10h36v86H10Z" fill="#f6e3b5"/><path d="M10 10 30 16v86L10 96Z" fill="#b98a5a" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
          '<circle cx="26" cy="58" r="2.4" fill="#f0c95c"/><path d="M0 98h60" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></svg>'
        : '<svg class="gz-cf-flag" viewBox="0 0 60 100" aria-hidden="true"><path d="M10 96V8" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>' +
          '<g class="gz-cf-cloth"><path d="M12 10h40v28H12Z" fill="#fffdf8" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M12 10h10v7H12ZM32 10h10v7H32ZM22 17h10v7H22ZM42 17h10v7H42ZM12 24h10v7H12ZM32 24h10v7H32ZM22 31h10v7H22ZM42 31h10v7H42Z" fill="' + INK + '"/></g>' +
          '<path d="M0 98h30" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></svg>';
    return '<div class="gz-cf-art is-' + kind + '" aria-hidden="true">' + prop + '<div class="gz-cf-pig">' + pig + '</div></div>';
  }
  // onOk 要等服务器的（slow）：键上跳三个点，回来了再关
  function askConfirm(title, text, okLabel, onOk, slow) {
    const box = subBox();
    box.classList.toggle('is-cf', POP_B);
    box.innerHTML = textSuits((POP_B ? confirmArt(okLabel) : '') + '<h2>' + esc(title) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-sub-close>' + (ICON_B ? '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>' : '') + '取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-yes>' + (ICON_B ? '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + (CONFIRM_IC[okLabel] || CONFIRM_IC['好']) + '</svg>' : '') + esc(okLabel) + '</button></div>');
    subMask.hidden = false;
    POP.dress(box, okLabel === '结束' ? 'sun' : 'day', { w: okLabel === '离开' || okLabel === '退出' ? 250 : 0 });
    const yes = box.querySelector('[data-yes]');
    yes.addEventListener('click', () => {
      if (slow === 'own') onOk(yes);   // 什么时候关由 onOk 自己管（重开一盘：门票收完才关）
      else if (slow) POP.wait(yes, onOk).then(() => { if (yes.isConnected) closeSub(); });
      else { closeSub(); onOk(); }
    });
    box.querySelector('[data-yes]').focus({ preventScroll: true });
  }
  /* ?gzdlg=b 小弹窗的画（和 confirmArt 同一个框、同一只猪）：
   *   invite = 信封带着链接飞出去、猪在旁边蹦；rank0 = 空领奖台，猪站在第一名的台子上东张西望 */
  function dlgArt(kind) {
    if (PIG2) return PIG2[kind === 'invite' ? 'invite' : 'rank0']();
    const pig = dlgPig(kind === 'rank0');
    const INK = '#1d1b18';
    if (kind === 'invite') {
      return '<div class="gz-cf-art is-invite" aria-hidden="true">' +
        '<svg class="gz-dl-env" viewBox="0 0 76 56"><rect x="3" y="5" width="70" height="46" rx="5" fill="#fffdf8" stroke="' + INK + '" stroke-width="2.6"/>' +
        '<path d="M5 9 38 32 71 9" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<circle cx="38" cy="32" r="7" fill="#b4392c"/><path d="M35 31.2c.6-1.6 2.6-1.2 3 .1.4-1.3 2.4-1.7 3-.1.5 1.6-1.6 3-3 4-1.4-1-3.5-2.4-3-4Z" fill="#fffdf8"/></svg>' +
        '<svg class="gz-dl-whoosh" viewBox="0 0 40 30"><g stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"><path d="M2 8h16"/><path d="M8 16h20"/><path d="M4 24h12"/></g></svg>' +
        (pig ? '<div class="gz-cf-pig">' + pig + '</div>' : '') + '</div>';
    }
    // rank0：三个台子（2 · 1 · 3），都空着；猪站在中间最高的那个上，头上一个问号
    const step = (x, y, h, n) => '<rect x="' + x + '" y="' + y + '" width="40" height="' + h + '" rx="3" fill="#fffdf8" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<text x="' + (x + 20) + '" y="' + (y + 21) + '" text-anchor="middle" font-size="16" font-weight="700" fill="' + (n === 1 ? '#c9a96e' : INK) + '" font-family="GZ Num, Georgia, serif">' + n + '</text>';
    return '<div class="gz-cf-art is-rank0" aria-hidden="true"><svg class="gz-dl-pod" viewBox="0 0 132 64">' +
      step(4, 26, 36, 2) + step(46, 10, 52, 1) + step(88, 34, 28, 3) + '<path d="M0 62.5h132" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/></svg>' +
      '<svg class="gz-dl-q" viewBox="0 0 20 28"><path d="M5 8a5 5 0 1 1 7 4.6c-1.4.6-2 1.6-2 3.2v1.4" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><circle cx="10" cy="23.5" r="2" fill="' + INK + '"/></svg>' +
      (pig ? '<div class="gz-cf-pig">' + pig + '</div>' : '') + '</div>';
  }
  // ?gzdlg=b 邀请链接复制好了：一张小卡（画 + 一句话），点哪儿都收，自己 1.8 秒后也收
  function showCopied(title) {
    const box = subBox();
    box.classList.add('is-cf', 'is-note');
    box.innerHTML = dlgArt('invite') + '<h2>' + esc(title) + '</h2>';
    subMask.hidden = false;
    POP.dress(box, 'sun');
    const n = box.dataset.n = String((+box.dataset.n || 0) + 1);
    const t = setTimeout(() => { if (box.dataset.n === n && box.classList.contains('is-note')) closeSub(); }, 1800);
    box.addEventListener('click', () => { clearTimeout(t); closeSub(); }, { once: true });
  }
  // 复制不了（剪贴板接口和 execCommand 都不让）：把内容摆在小窗里，长按自己选中复制
  function showCopyBox(title, text) {
    const box = subBox();
    if (DLG_B) box.classList.add('is-cf');
    box.innerHTML = '<h2>' + esc(title) + '</h2><textarea class="gz-copy-text" readonly rows="' + (text.length > 20 ? 3 : 1) + '"></textarea>' +
      '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-sub-close>好</button></div>';
    const ta = box.querySelector('textarea');
    ta.value = text;
    subMask.hidden = false;
    ta.addEventListener('focus', () => { try { ta.setSelectionRange(0, text.length); } catch (_) { ta.select(); } });
    box.querySelector('[data-sub-close]').focus({ preventScroll: true });
  }
  function showRoundCard(h) {
    subBox();
    const cls = (n) => (n < 0 ? 'neg' : n > 0 ? 'pos' : '');
    const box = subMask.firstChild;
    const full = GZNM6 && GZRES;
    box.classList.add(h.ctx && h.ctx.exposed.includes(R.HEART_ACE) ? 'is-hx2' : 'is-hx0');   // 红桃的淡红底看这一局明没明 ♥A（见 gongzhu.css「明牌牌面」）
    // 打完那一局时的累计 = 现在的累计 − 后面几局
    const t = match.totals.map((x, s) => roundHistory().reduce((n, r) => (r.scores && r.roundNo > h.roundNo ? n - r.scores[s] : n), x));
    const order = [0].concat([1, 2, 3].sort((a, b) => t[b] - t[a] || a - b));
    box.innerHTML = textSuits('<h2>第 ' + h.roundNo + ' 局</h2>' + (full ? resBars(order, h, [], (s) => s === 0 && !watching(), t) : '<div class="gz-res">' +
      [0, 1, 2, 3].map((s) => '<div class="gz-res-row is-3col" data-seat="' + s + '"><span class="gz-res-name">' + esc(NAMES[s]) + '</span>' +
        '<span class="gz-res-caps gz-caps"></span><span class="gz-res-n gz-num ' + cls(h.scores[s]) + '">' + signed(h.scores[s]) + '</span></div>').join('') + '</div>') +
      '<div class="gz-actions">' + (canRev(h) ? REV_BTN : '') + '<button type="button" class="gz-btn gz-btn-primary" data-sub-close>好</button></div>');
    subMask.hidden = false;
    if (canRev(h)) box.querySelector('[data-rev]').addEventListener('click', () => openReview(h, { label: '好', go: () => {} }));
    dyeNames();
    if (full) fitNames(box);
    box.querySelectorAll('.gz-res-row, .gzb-row').forEach((row) => rowCaps(row, h));
    box.querySelector('[data-sub-close]').focus({ preventScroll: true });
  }

  /* 规则说明跟着本盘的规则开关走 */
  function rulesHtml(rules, team, n) {   // team = 组队的盘（match.team）：单机写着打几局 n，联机看房间的终点；n = 单机经典这一盘打几局（rules.end 恒为 none，不能照它写「不设终点」）
    const lead = rules.leader === 'spade2'
      ? '每局都由有 ♠2 的人先出' + (rules.spadeTwoFirst ? '，第一张必须打 ♠2' : '') + '。'
      : '第一局有 ♠2 的人先出' + (rules.spadeTwoFirst ? '，第一张必须打 ♠2' : '') + '；之后由上局吃到猪的人先出，领什么都行。';
    const hearts = rules.hearts === 'classic'
      ? '红桃（200 分制）A −50、K −40、Q −30、J −20，10 到 5 各 −10，4、3、2 记 0 分（但仍算带分数的牌）。'
      : '红桃（91 分制）按牌面扣分：2 到 10 扣对应点数，J −11、Q −12、K −13，A 只扣 1 分。';
    const pigLine = {
      slam: '猪羊照常；红桃、猪、羊、变压器全吃齐是大满贯，猪也变正，共 +800。',
      hearts: '这时谁吃了猪，猪也变 +100；全吃齐是大满贯，共 +800。',
      manjuan: '红桃、猪、羊都吃齐（猪羊满圈），猪也变 +100；再加变压器是大满贯，共 +800。',
      swap: '这一局所有人的猪羊互换：吃猪 +100、吃羊 −100（猪羊变色）；全吃齐的大满贯不换，共 +800。',
    }[rules.allHeartsPig];
    const end = {
      lose1000: '有人累计到 −1000，这一盘结束。',
      pm1000: '有人累计到 −1000 或 +1000，这一盘结束。',
      rounds10: '打满 10 局，这一盘结束。',
      none: '不设终点，一直累计下去。',
    }[rules.end];
    const one = !team ? (n ? '打满 ' + n + ' 局，这一盘结束。' : end) + '分最低的人当猪，并列都是。'
      : '坐对面的两家是一队，分数相加。' + (team.n ? '打满 ' + team.n + ' 局，这一盘结束。' : end.replace('有人累计', '一队累计')) + '总分高的一队获胜。';
    return '<dl class="gz-rules">' +
      '<dt>出牌</dt><dd>四人各 13 张。' + lead + '每一轮第一张出的牌决定这一轮的花色：如果你手里有这个花色，就必须出这个花色的牌；没有才可以出任意一张（叫「垫牌」）。出了这一轮花色里最大一张的人赢下这一轮，收走这一轮的牌，下一轮由他先出。</dd>' +
      '<dt>带分数的牌</dt><dd>猪 ♠Q −100；羊 ♦J +100。' + hearts + '</dd>' +
      '<dt>变压器 ♣10</dt><dd>它本身不算分，吃到它，你这一局的分数（不论正负）翻倍' + (rules.doublerAlone === 50 ? '；只吃到它一张、别的带分数的牌都没吃到，算 +50。' : '。') + '</dd>' +
      '<dt>全红</dt><dd>一个人吃齐 13 张红桃，红桃改记 +200。' + pigLine + '</dd>' +
      (rules.expose ? '<dt>明牌</dt><dd>开打前，♥A、♠Q、♦J、♣10 可以明出来给大家看，效果翻倍：明 ♥A 红桃全部 ×2，明猪 −200，明羊 +200，明变压器 ×4' + (rules.doublerAlone === 50 ? '（单吃 +100）' : '') + '。这个花色第一次被领出的那一轮里，明出的牌不能出，也不能用它来领这个花色，除非你这个花色只剩它一张；垫牌不受限。</dd>' : '') +
      '<dt>一盘</dt><dd>' + one + '</dd></dl>';
  }
  // 规则里点名的牌（♠2、猪 ♠Q、羊 ♦J、变压器 ♣10、♥A）直接画成小牌，和新手教程里一样
  function rulesWithCards(rules, team, n) {
    return inlineCards(rulesHtml(rules, team, n).replace(/([♠♥♦♣])(10|[2-9JQKA])/g, '{$1$2}'));
  }

  function showRules() {
    const tutOk = !match.online;
    const ic = (k) => (ICON_B ? '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS[k] + '</svg>' : '');
    openDialog((ICON_B ? '<h2 class="gz-h-x">拱猪规则<button type="button" class="gz-x" data-close data-autofocus aria-label="关上"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></h2>' : '<h2>拱猪规则</h2>') +
      rulesWithCards(match.rules, match.team, !match.online && !match.tutorial && match.econ && !match.econ.early ? match.econ.n : 0) +
      ((tutOk || !ICON_B) ? '<div class="gz-actions">' + (tutOk ? '<button type="button" class="gz-btn" data-act="tutorial">' + ic('tutorial') + '新手教程</button>' +
        '<button type="button" class="gz-btn" data-act="tut-adv">' + ic('advtut') + '明牌教程</button>' : '') +
      (ICON_B ? '' : '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>知道了</button>') + '</div>' : ''),
      (d) => {
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        if (tutOk) {
          d.querySelector('[data-act="tutorial"]').addEventListener('click', () => { closeDialog(); startTutorial(); });
          d.querySelector('[data-act="tut-adv"]').addEventListener('click', () => { closeDialog(); startTutorial(false, 'adv'); });
        }
        // 正在明牌：直接翻到「明牌」那一段
        const gv = match.online && online && online.st && online.st.game;
        if (exposingMe() || (gv && gv.phase === 'expose')) {
          const dt = [...d.querySelectorAll('.gz-rules dt')].find((x) => x.textContent === '明牌');
          const body = d.querySelector('.gz-dialog-body');
          if (dt && body) body.scrollTop += dt.getBoundingClientRect().top - body.getBoundingClientRect().top - 6;
        }
      });
  }

  /* 设置里的规则开关：[键, 标题, [[值, 选项文字], ...]] */
  const RULE_UI = [
    ['spadeTwoFirst', '♠2 先出时', [[true, '第一张必须 ♠2'], [false, '随便出']]],
    ['leader', '每局谁先出', [['spade2', '有 ♠2 的人'], ['pig', '上局吃猪的人']]],
    ['hearts', '红桃', [['face', '91 分制'], ['classic', '200 分制']]],   // classic = 通行算法：A −50 K −40 Q −30 J −20，10–5 各 −10，4–2 为 0
    ['allHeartsPig', '全红时的猪', [['slam', '大满贯才变正'], ['hearts', '全红就变正'], ['manjuan', '猪羊满圈'], ['swap', '猪羊变色']]],
    ['doublerAlone', '单吃变压器', [[0, '不加分'], [50, '+50']]],
    ['expose', '明牌', [[true, '可以明牌'], [false, '无明牌']]],
    ['end', '一盘结束', [['lose1000', '−1000'], ['pm1000', '±1000'], ['rounds10', '10 局'], ['none', '不设终点']]],
  ];

  // 「再来一盘」「重开一盘」沿用这一盘的难度：开局单上点过别的难度、却又点「继续对局」的，不会打完莫名其妙换了场、门票也跟着变（2026-12-25）
  function keepTier() {
    if (!soloBots() || !match.econ || settings.tier === match.econ.tier) return;
    settings.tier = match.econ.tier; delete settings.botTiers;
    saveSettings();
  }
  // 接着开一盘。收门票的动画演着时别的窗口先开好了一盘：接那一盘，不然把它盖掉、门票也白收一份
  function openNext() {
    const m = loadSaved();
    if (m && (!match || m.seed !== match.seed)) { playSolo(m); return; }
    newMatch(); startRound();
  }
  function restartMatch() {
    const ec = POP_B && match && !match.online && !match.tutorial && !match.demo && match.econ && !match.over && mePv && mePv.econ ? mePv.econ : null;
    askConfirm(ec ? '重开一盘？' : '放弃这一盘，从 0 分重新开始？', ec ? '这一盘按中途离开结算' : '', '重开', (yes) => {
      if (!match) return;   // 连点：第一下已经收了桌子（余额不够、弹着救济粮卡）
      stopClock(); clearScene(); busy = true; setAutopilot(false); busy = false; if (social) social.clear();
      // 这一盘在别的窗口里打到更后面了：按那边的进度结算；已经打完、或已经换了新的一盘，就没有「中途离开」可算（2026-12-26 刁钻测试）
      if (soloBots() && soloStale(match)) { const m = soloNow(match); if (m && m.seed === match.seed) match = m; else match.over = true; }
      // 问着的时候牌可能已经打完了（2026-12-22 边界排查）：13 墩打完、只是动画没放完的这一局照常入账；整盘打完的名次奖也已照常发过，不再按中途离开算
      if (match.round && !match.tutorial && R.isRoundOver(match.round)) bookRound();
      if (ec && !match.over) quitSettle(ec);
      keepTier();
      // 结算完余额不够这一场了：和开局一样弹救济粮卡，不悄悄换场
      if (ec && ec.relief && ec.locked(settings.tier)) {
        closeDialog(); leaveFinishedSolo();
        const go = () => { if (GZFEE && coverUi && coverUi.start) coverUi.start(); else playSoloFresh(); };   // 开局单升起来、替他按「开始」：门票从那颗键上收
        ec.broke({ mode: 'start', tier: settings.tier, go, alt: (k) => { settings.tier = k; delete settings.botTiers; saveSettings(); go(); } });
        return;
      }
      feeFx(subMask, yes, null, () => { closeDialog(); openNext(); }, () => { if (!coverOn) leaveFinishedSolo(); });
    }, 'own');
  }
  /* ?gzpop=b：重开一盘 = 按中途离开结算这一盘（2026-12-07 用户认可的离开规则），再照现在的设置开一盘新的：
   *   打完的局早已入账、入场费不退；正在打的这局由机器人替我打完——输了照扣、赢了不给；
   *   盘终名次奖按打完这局后的名次、按实际打了几局算——扣的照扣、加的不给 */
  function quitSettle(ec) {
    const e = match.econ, tot = match.totals.slice();
    let played = match.round ? match.roundNo - 1 : match.roundNo;
    if (match.round && !R.isRoundOver(match.round)) {
      const r = R.cloneRound(match.round);
      let guard = 60;
      while (!R.isRoundOver(r) && guard--) {
        let c;
        try { c = chooseLocal(r, r.turn, match.team ? aiTier('normal') : 'normal'); } catch (_) { c = -1; }
        const legal = R.legalFor(r, r.turn);
        R.playCard(r, r.turn, legal.includes(c) ? c : legal[0]);
      }
      if (R.isRoundOver(r)) {
        const sc = R.roundScores(r);
        sc.forEach((x, i) => { tot[i] += x; });
        played = match.roundNo;
        const p = Math.min(0, ownCoins(roundCoins(e.tier, sc) * (match.x2 ? 2 : 1)));
        if (p && firstPay(match.roundNo)) mePv.pay(p, roomName(e.tier) + '第 ' + match.roundNo + ' 局 · 机器人代打');
      }
    }
    if (played > 0) {
      const losers = R.matchLosers(tot);
      const rank = match.team ? 'l' : losers.includes(0) ? 4 : 1 + tot.filter((x) => x > tot[0]).length;   // 组队只在落后时扣，所以一定是输
      const p = Math.min(0, ownCoins((match.team ? ec.teamPrize(e.tier, played, teamLead(tot)) : ec.prize(e.tier, played, rank)) * (match.x2 ? 2 : 1)));
      if (p && firstPay('e')) mePv.pay(p, roomName(e.tier) + '中途离开 · 名次', rank);
    }
    match.over = true;
    match.endPaid = { done: true, ad: false, bal: mePv.coins(), my: 0 };   // 结过了：别被 settleStale 当成「打完没结」再补一次
    save();
  }

  /* 主页面「新开一盘」、左滑「清除」都会丢下没打完的那盘：和「重开一盘」一样，按中途离开结算
   * （2026-12-23 用户定；以前直接作废，快输的时候这样一点就躲掉了）。 */
  const soloEc = (m) => (POP_B && m && m.econ && !m.over && mePv && mePv.econ ? mePv.econ : null);
  function endSolo() {
    const cur = curSolo(), ec = soloEc(cur);   // 重新取一次：别的标签页可能已经接着打、或者打完了
    clearSolo();
    if (ec) {
      match = cur;
      if (match.round && R.isRoundOver(match.round)) bookRound();
      if (!match.over) quitSettle(ec);
      clearSolo();
    }
    if (tut && tut.saved) tut.saved = null;
    coverNoSolo();
  }
  // 新开一盘：先问。返回 false = 不是积分场的老存档，照旧由开局单自己点两下确认；then = 结完账接着开新盘
  function quitSolo(m, then) {
    if (!soloEc(m)) return false;
    askConfirm('新开一盘？', '上一盘按中途离开结算', '新开', () => {
      const cur = curSolo();
      if (cur && cur.seed !== m.seed) { playSolo(cur); return; }   // 问着的时候，别的窗口已经丢掉这一盘、另开了一盘：答应丢的不是那一盘，接着它打，不再扣一次（2026-12-26 刁钻测试第二十四轮）
      endSolo(); then();
    });
    return true;
  }

  /* ───── 右上角菜单 ─────
   * 顶栏：声音、规则、菜单，单机多一个暂停、联机多一个「说一句」。能做的事都收进菜单、写成字，前面一个线条小图标；
   * 按场合换内容：单机 / 联机房间里 / 教程里。比分不进菜单：每家头像旁边就写着累计分。 */
  let menuPanel = null;
  // 「返回百宝奇巧」只给从本站点进来的人（记在这个标签页里，刷新也还在）；
  // 单独打开的（分享链接、微信里点开、装到桌面）只是来玩这个游戏，菜单里不占这一条
  const FROM_SITE = (() => {
    const K = 'gz-from-site';
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === location.origin && !ref.pathname.startsWith('/toolbox/gongzhu')) sessionStorage.setItem(K, '1');
      return sessionStorage.getItem(K) === '1';
    } catch (_) { return false; }
  })();
  // 每个名称的图标都从 gongzhu-icons.js 取（同一个名称在哪里都是同一张），这里只剩牌局里才有的几张
  const G = window.GZIC.p;
  const MENU_ICONS = {
    restart: G.restart,
    join: '<path d="M10 4.5H17.5A1.5 1.5 0 0 1 19 6v12a1.5 1.5 0 0 1-1.5 1.5H10"/><path d="M4 12h10M10.5 8.5 14 12l-3.5 3.5"/>',
    create: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c.5-3.3 2.6-5.2 5.5-5.2s5 1.9 5.5 5.2"/><circle cx="16.8" cy="9.3" r="2.4"/><path d="M15.8 14.3c2.6-.2 4.4 1.5 4.8 4.4"/>',
    settings: G.set,
    tutorial: G.tut,
    skip: '<path d="M4.5 6.5 11 12l-6.5 5.5Z"/><path d="M12.5 6.5 19 12l-6.5 5.5Z"/>',
    exit: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    room: '<path d="M10.2 13.8a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1.1 1.1"/><path d="M13.8 10.2a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1.1-1.1"/>',
    roomrules: '<path d="M4 7h9M17 7h3M4 17h4M12 17h8"/><circle cx="15" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    leave: G.leave,
    profile: G.pen,
    history: G.score,
    cover: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.5 9.5v10h11v-10"/><path d="M10 19.5v-5h4v5"/>',
    reset: G.zero,
    scores: G.score,
    roomhome: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.5 9.5v10h11v-10"/><path d="M10 19.5v-5h4v5"/>',
    reveal: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    sit: '<path d="M7 4v8h10"/><path d="M7 12v8M17 12v8M7 16h10"/>',
    rules: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6"/><path d="M12 16.9h.01"/>',
    chat: '<path d="M5.5 5.5h13a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-6.7L7.4 20v-2.9H5.5a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2z"/><path d="M8.6 11.3h.01M12 11.3h.01M15.4 11.3h.01"/>',
    advtut: G.adv,
    stats: G.stat,
    gzrrank: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>',
    feedback: G.fb,
  };
  // 每条一个图标 + 一行字，不写说明小字（意思本身就清楚）
  function menuItems() {
    if (MENU_PV.menu) return pvMenuItems();
    const exit = FROM_SITE ? [['exit', '返回百宝奇巧']] : [];
    const moved = movedTools();
    if (match && match.tutorial) {
      return [...(GZTEACH ? [match.adv ? ['tutswitch', '新手教程'] : ['tutswitch', '明牌教程']] : []), ['skip', '跳过教程'], ...moved, ['cover', '回到主页面'], ...exit];
    }
    if (match && match.online && online && GZMENU2) {
      return [
        ['head', '房间 ' + online.code],
        ...(GZFEN ? [] : [['scores', '分数']]),
        ['profile', '改名字 / 头像'],
        ['room', '邀请朋友'],
        ...(watching() && online.st.seatOpen ? [['sit', '坐下']] : []),
        ...(voteOk() ? [] : [['roomrules', roomRulesLabel()]]),   // ?gzvote=b：规则摆在两局之间的桌面上（房主点规则签改），菜单不再放
        ...(canPropose() && !notBegun() ? [['reset', '分数清零']] : []),
        ...(hostPv ? hostPv.menuItems().filter(([k]) => k !== 'gzrrank') : []),
        ...moved,
        ['line'],
        ['roomhome', '回到主页面'],
        ['leave', '离开房间'],
        ...exit,
      ];
    }
    if (match && match.online && online) {
      return [
        ['head', '房间 ' + online.code],
        ...(match.lobby ? [] : [['history', '每局得分']]),
        ['profile', '改名字 / 头像'],
        ...(statsOk() && !online.watching ? [['stats', '战绩']] : []),
        ['room', '邀请朋友'],
        ...(HOME_B && !ROOM2 && match.lobby ? [['join', '加入别的房间']] : []),   // 主页「联机」直接建房了：输房号进别人房间挪到这里
        ...(watching() && online.st.seatOpen ? [['sit', '坐下']] : []),
        ...(!online.watching && !ROOM2 ? [['reveal', meRevealing() ? '不让观战看我的牌' : '让观战看我的牌']] : []),
        ['roomrules', roomRulesLabel()],
        ...(canPropose() && !notBegun() ? [['reset', '分数清零']] : []),
        ...(hostPv ? hostPv.menuItems() : []),
        ...moved,
        ...(GZLEAVE ? [['roomhome', '回到主页面']] : []),
        ['leave', '离开房间'],
        ...exit,
      ];
    }
    // ?gzpop=b：牌局里不放创建 / 加入房间（打着牌去开房怪）；重开一盘挪到线下面、和回到主页面放一起；新手教程挪进规则页
    if (POP_B) {
      return [
        ['history', '每局得分'],
        ...(MENU_PV.me ? [['profile', '名字 / 头像']] : []),
        ...(statsOk() ? [['stats', '战绩']] : []),
        ...moved,
        ['line'],
        ['restart', '重开一盘'],
        ['cover', '回到主页面'],
        ...exit,
      ];
    }
    return [
      ['history', '每局得分'],
      ['restart', '重开一盘'],
      ...(NET ? [['create', '创建房间'], ['join', '加入房间']] : []),
      ...(MENU_PV.me ? [['profile', '名字 / 头像']] : []),
      ...(statsOk() ? [['stats', '战绩']] : []),
      ...moved,
      ['tutorial', '新手教程'],
      ['line'],
      ['cover', '回到主页面'],
      ...exit,
    ];
  }
  const roomRulesLabel = () => (isHost() && match && match.lobby && !HOME_B ? '自定义规则' : '房间规则');
  // 顶栏收进来的几样：规则、设置（声音在里面）单机 / 联机 / 教程的菜单都有
  function movedTools() {
    return [
      ...(chatInMenu() && social && socialOk() ? [['chat', '说一句']] : []),
      ...(feedbackOk() ? [['feedback', '反馈']] : []),
      ['rules', '规则'],   // 用户 2026-12-25 定：就叫「规则」
      ['settings', '设置'],
    ];
  }
  /* 菜单预览（?gzmenu=menu-a|b|c）：
   *   甲 照百变小咪分四组 本局 / 我 / 帮助 / 离开，组间一道细线，不写组名；乙 同样分组、每组上面一个很小的组名；
   *   丙 保持平铺，只去掉单机局里的创建 / 加入房间，补上缺的入口（名字头像、进阶教程、战绩、这步不对）。
   * 「战绩」要等对应模块落地（window.GongzhuStats）才露出；「反馈」见 fbSrc */
  const statsOk = () => !!(window.GongzhuStats && typeof window.GongzhuStats.open === 'function');
  const feedbackOk = () => !!fbSrc();
  function pvMenuGroups() {
    const exit = FROM_SITE ? [['exit', '返回百宝奇巧']] : [];
    const chat = chatInMenu() && social && socialOk() ? [['chat', '说一句']] : [];
    const rules = [['rules', '规则']];
    const fb = feedbackOk() ? [['feedback', '反馈']] : [];
    const stats = statsOk() ? [['stats', '战绩']] : [];
    if (match && match.tutorial) {
      return [['教程', [...(GZTEACH ? [['tutswitch', match.adv ? '新手教程' : '明牌教程']] : []), ['skip', '跳过教程']]], ['帮助', [...rules, ['settings', '设置']]], ['离开', [['cover', '回到主页面'], ...exit]]];
    }
    if (match && match.online && online) {
      return [
        ['房间 ' + online.code, [
          ...(match.lobby ? [] : [['history', '每局得分']]),
          ['room', '邀请朋友'],
          ...(watching() && online.st.seatOpen ? [['sit', '坐下']] : []),
          ['roomrules', roomRulesLabel()],
          ...fb,
        ]],
        ['我', [
          ['profile', '名字 / 头像'],
          ...(!online.watching && !ROOM2 ? [['reveal', meRevealing() ? '不让观战看我的牌' : '让观战看我的牌']] : []),
          ...stats,
          ['settings', '设置'],
        ]],
        ['帮助', rules],
        ['离开', [...(GZLEAVE ? [['roomhome', '回到主页面']] : []), ['leave', '离开房间'], ...exit]],
      ];
    }
    return [
      ['本局', [['history', '每局得分'], ['restart', '重开一盘'], ...chat, ...fb]],
      ['我', [['profile', '名字 / 头像'], ...stats, ['settings', '设置']]],
      ['帮助', [...rules, ['tutorial', '新手教程'], ['advtut', '明牌教程']]],
      ['离开', [['cover', '回到主页面'], ...exit]],
    ];
  }
  // 预览菜单：每组包一层（横屏矮屏时排成两栏，一组不拆开；见 gongzhu-menu-pv.css）
  function pvWrapGroups(panel) {
    panel.classList.add('is-pv', 'is-' + MENU_PV.menu);
    if (MENU_PV.menu === 'menu-c') return;
    let g = null;
    [...panel.children].forEach((el) => {
      if (!g || el.tagName === 'HR' || el.classList.contains('gz-menu-grp')) {
        g = document.createElement('div');
        g.className = 'gz-menu-g';
        panel.insertBefore(g, el);
      }
      g.appendChild(el);
    });
  }
  function pvMenuItems() {
    const groups = pvMenuGroups().filter(([, items]) => items.length);
    const online1 = match && match.online && online;
    if (MENU_PV.menu === 'menu-c') {
      // 平铺：离开那一组前面一道线（同现状），其余首尾相接
      const flat = [];
      groups.forEach(([, items], i) => { if (i === groups.length - 1) flat.push(['line']); flat.push(...items); });
      return online1 ? [['head', '房间 ' + online.code], ...flat] : flat;
    }
    const out = [];
    groups.forEach(([label, items], i) => {
      if (MENU_PV.menu === 'menu-b') out.push(['grp', label]);
      else if (i) out.push(['line']);
      else if (online1) out.push(['head', label]);
      out.push(...items);
    });
    return out;
  }
  function menuAct(k) {
    closeMenu();
    if (k === 'restart') restartMatch();
    else if (k === 'history') showHistory();
    else if (k === 'profile') { if (match && match.online) showProfile(); else showSoloProfile(); }
    else if (k === 'rules') showRules();
    else if (k === 'advtut') startTutorial(false, 'adv');
    else if (k === 'tutswitch') switchTut(!match.adv);
    else if (k === 'stats') { if (window.GongzhuRec) window.GongzhuRec.stat(); else if (statsOk()) window.GongzhuStats.open(); }
    else if (k === 'feedback') openFeedback(fbSrc());
    else if (k === 'chat') { if (social && socialOk()) social.openChat($('gzMenuBtn')); }
    else if (k === 'create') createRoom();
    else if (k === 'join') showJoin('');
    else if (k === 'settings') showSettings();
    else if (k === 'tutorial') startTutorial();
    else if (k === 'skip') endTutorial(true);
    else if (k === 'room') copyText(NET.inviteUrl(online.code), '邀请链接已复制，发给朋友就能进房间');
    else if (k === 'roomrules' && canPropose()) { holdReady(); editRulesBetween(); }   // ?gzvote=b：两局之间房主直接改，立刻生效
    else if (k === 'roomrules') showRoomRules('view');
    else if (hostPv && hostPv.menuAct(k)) { /* 预览模块接走了 */ }
    else if (k === 'sit') watchSit();
    else if (k === 'reveal') {
      const on = !meRevealing();
      faceWait(0, () => onlineAct('reveal', { on })).then((res) => { if (res) toast(on ? '观战的人现在能看到你的手牌' : '观战的人看不到你的手牌了'); });
    }
    else if (k === 'roomhome') goHomeOnline();
    else if (k === 'scores') showScores();
    else if (k === 'reset') { holdReady(); showReset(); }
    else if (k === 'leave' && GZLEAVE) askLeaveForGood();
    else if (k === 'leave') {
      if (GZQUIT && !match.lobby && !watching() && !match.over) { askQuitOnline('离开房间？', '离开'); return; }
      askConfirm('离开房间？', match.lobby || watching() ? '' : '你的座位会交给机器人接着打', '离开', () => leaveOnline(null, true));
    } else if (k === 'cover') {
      if (match && match.tutorial) quitTutorial(); else freezeSolo();
      showCover();
    } else if (k === 'exit') location.href = '/toolbox/';
  }
  function closeMenu() {
    if (!menuPanel || menuPanel.hidden) return;
    menuPanel.hidden = true;
    $('gzMenuBtn').setAttribute('aria-expanded', 'false');
    if (els.mask.hidden) resumeClock();
  }
  function toggleMenu(e) {
    if (e) e.stopPropagation();
    if (!menuPanel) {
      menuPanel = document.createElement('div');
      menuPanel.className = 'gz-menu';
      menuPanel.setAttribute('role', 'menu');
      menuPanel.hidden = true;
      menuPanel.addEventListener('click', (ev) => { const b = ev.target.closest('[data-menu]'); if (b) menuAct(b.dataset.menu); });
      menuPanel.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') { closeMenu(); $('gzMenuBtn').focus(); return; }
        // 上下方向键在各条之间走（首尾相接），Home / End 跳到头尾
        const bs = Array.from(menuPanel.querySelectorAll('button')), i = bs.indexOf(document.activeElement);
        const to = ev.key === 'ArrowDown' ? (i + 1) % bs.length : ev.key === 'ArrowUp' ? (i - 1 + bs.length) % bs.length : ev.key === 'Home' ? 0 : ev.key === 'End' ? bs.length - 1 : -1;
        if (to < 0 || !bs.length) return;
        ev.preventDefault();
        bs[to].focus();
      });
      document.addEventListener('click', (ev) => { if (!ev.target.closest('.gz-menu, #gzMenuBtn')) closeMenu(); });
      els.app.appendChild(menuPanel);
    }
    if (!menuPanel.hidden) { closeMenu(); return; }
    menuPanel.innerHTML = (POP_B ? '<div class="gz-menu-in">' : '') + menuItems().map(([k, t]) =>
      k === 'line' ? '<hr>' : k === 'head' ? '<div class="gz-menu-head">' + esc(t) + '</div>'
        : k === 'grp' ? '<div class="gz-menu-grp" role="presentation">' + esc(t) + '</div>'
        : '<button type="button" role="menuitem" data-menu="' + k + '">' +
          '<svg class="gz-menu-ic" viewBox="0 0 24 24" aria-hidden="true">' + (MENU_ICONS[k === 'tutswitch' ? 'tutorial' : k] || '') + '</svg>' +
          '<b>' + esc(t) + '</b></button>').join('') + (POP_B ? '</div>' : '');   // 气泡版：尾巴伸在框外，滚动挪到里面这层，免得尾巴被裁掉
    if (MENU_PV.menu) pvWrapGroups(menuPanel);
    menuPanel.hidden = false;
    $('gzMenuBtn').setAttribute('aria-expanded', 'true');
    pauseClock();   // 翻菜单时不计时（同弹窗）
    placeMenu();
    const first = menuPanel.querySelector('button');
    if (first) first.focus();
  }
  function placeMenu() {
    if (!menuPanel || menuPanel.hidden) return;
    const r = $('gzMenuBtn').getBoundingClientRect();
    menuPanel.style.top = Math.round(r.bottom + 8) + 'px';
    menuPanel.style.right = Math.round(Math.max(8, window.innerWidth - r.right)) + 'px';
    // 圆钮 2026-12-22 缩小后中心离面板右边太近，尖角顶到圆角、把角挤成方的：面板往右多探 8px（离屏边至少留 8px）
    if (POP_B) { menuPanel.style.top = Math.round(r.bottom + 12) + 'px'; menuPanel.style.right = Math.round(Math.max(8, window.innerWidth - r.right - 8)) + 'px'; popTail(menuPanel, $('gzMenuBtn')); }
  }
  window.addEventListener('resize', placeMenu);   // 菜单开着时拉窗口 / 转屏：跟着菜单键走，不然尖角指到别的键上（2026-12-26 刁钻测试第二十六轮）

  // 机器人难度不在这里调（2026-12-25 用户）：一盘的场次开盘就定死了，在这里选也只管下一盘；要换难度，回主页面点「单机」在开局单上选
  function showSettings() {
    // 这一盘的限时不是 20 秒 / 不限时（从联机大厅带来的 30 秒）：照实多画一格亮着，不然两格都不亮
    const secOpts = GZPOL ? [10, 20, 0] : [20, 0];
    if (!secOpts.includes(turnSec())) secOpts.splice(1, 0, turnSec());
    const secs = secOpts.map((k) => '<button type="button" data-sec="' + k + '" aria-pressed="' + (turnSec() === k) + '">' + (TURN_SEC_OPTS[k] || k + ' 秒') + '</button>').join('');
    // 手牌大小（2026-12-11 用户：牌局设置里也能调）：同「我的 · 设置」那项（settings.handSize），点了身后的手牌当场变
    const handB = GZTIME && GZCOVER ? '<div class="gzl-sec gzs-sec" role="img" aria-label="手牌大小"><svg viewBox="0 0 24 24" aria-hidden="true">' + G.hand + '</svg></div>' +
        '<div class="gzc-rooms" role="group" aria-label="手牌大小">' + [['s', '小'], ['m', '中'], ['l', '大']].map(([k, t]) => '<button type="button" class="gzc-room" data-hs="' + k + '" aria-pressed="' + ((HAND_SCALE[settings.handSize] ? settings.handSize : 'm') === k) + '"><b>' + t + '</b></button>').join('') + '</div>' +
        (mePv && mePv.sizeRef ? '<div class="gzme-pvbox is-ref gzs-ref" data-pv>' + mePv.sizeRef(HAND_SCALE[settings.handSize] ? settings.handSize : 'm') + '</div>' : '') : '';
    // 声音（2026-12-25 用户定，合进来）：和主页面「设置」一样两个开关。顶栏的声音键随后拿掉了，联机、教程的菜单里也都有「设置」
    const Au = GZTIME ? window.GongzhuAudio : null, pr = Au ? Au.prefs() : null;
    const sndB = pr ? '<div class="gzl-sec gzs-sec" role="img" aria-label="声音"><svg viewBox="0 0 24 24" aria-hidden="true">' + G.sound + '</svg></div><div class="gzme-sws">' +
      SOUND_TRACKS.map(([k, t]) => '<div class="gzme-sw"><span>' + t + '</span><button type="button" role="switch" data-snd="' + k + '" aria-checked="' + !!pr[k] + '" aria-label="' + t + '"><i></i></button></div>').join('') + '</div>' : '';
    openDialog(
      '<h2>设置</h2>' + handB + sndB +
      (GZTIME ? '' : '<div class="gz-field-label">出牌限时</div><div class="gz-seg" role="group">' + secs + '</div>') +
      // 玩法变体：2026-12-07 用户定不开放（只打基础玩法，开局本来就只带「终点」），?gzhome=b（默认）下设置里也不再摆出来
      (HOME_B ? '' :
      // 规则开关收在「玩法变体」里，默认折叠：新手先学一套完整规则，变体以后自己发现
      '<details class="gz-variants"' + (JSON.stringify(settings.rules) !== JSON.stringify(R.normalizeRules({})) ? ' open' : '') + '><summary>玩法变体</summary>' +
      RULE_UI.map(([k, label, opts]) => '<div class="gz-field-label">' + label + '</div><div class="gz-seg' + (opts.length > 2 ? ' is-4' : '') + '" role="group">' +
        opts.map(([v, t]) => '<button type="button" data-rule="' + k + '" data-val="' + v + '" aria-pressed="' + (settings.rules[k] === v) + '">' + t + '</button>').join('') +
        '</div>').join('') +
      '<p class="gz-note" data-rule-note hidden>规则改动从下一盘起生效。</p></details>') +
      '<div class="gz-actions">' + (soloBots() ? '<button type="button" class="gz-btn" data-act="restart">重开一盘</button>' : '') +
      '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>',
      (d) => {
        d.querySelectorAll('[data-hs]').forEach((b) => b.addEventListener('click', () => {
          settings.handSize = b.dataset.hs;
          saveSettings();
          d.querySelectorAll('[data-hs]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          // 参照图照「我的 · 设置」：桌上那张不动，手牌和尺子里那张从旧尺寸长到新尺寸
          const pv = d.querySelector('[data-pv]');
          if (pv) {
            const old = pv.querySelector('.gzme-pvh .gz-card'), w0 = old ? old.offsetWidth : 0;
            pv.innerHTML = mePv.sizeRef(b.dataset.hs);
            const c1 = pv.querySelector('.gzme-pvh .gz-card'), w1 = c1 ? c1.offsetWidth : 0;
            if (w0 && w1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) pv.querySelectorAll('.gzme-pvh, .gzme-rul > .gz-card').forEach((el) => el.animate && el.animate([{ transform: 'scale(' + (w0 / w1).toFixed(3) + ')' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.4,.5,1)' }));
          }
          if (match && match.round) { solveSize(); renderHand(); }
        }));
        d.querySelectorAll('[data-snd]').forEach((b) => b.addEventListener('click', () => {
          const on = b.getAttribute('aria-checked') !== 'true';
          b.setAttribute('aria-checked', String(on));
          Au.set(b.dataset.snd, on);
        }));
        d.querySelectorAll('[data-sec]').forEach((b) => b.addEventListener('click', () => {
          settings.turnSec = +b.dataset.sec;
          saveSettings();
          if (match && match.turnSec != null) { delete match.turnSec; save(); }
          d.querySelectorAll('[data-sec]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          // 改了限时：当前这一手按新设置重新计
          if (clock.seat >= 0) { const seat = clock.seat, f = clock.onTimeout; startClock(seat, f); }
        }));
        const syncNote = () => {
          if (!d.querySelector('[data-rule-note]')) return;
          const differs = JSON.stringify(settings.rules) !== JSON.stringify(match.rules);
          d.querySelector('[data-rule-note]').hidden = !differs;
          const rb = d.querySelector('[data-act="restart"]');
          if (rb) rb.classList.toggle('gz-btn-primary', differs);
        };
        d.querySelectorAll('[data-rule]').forEach((b) => b.addEventListener('click', () => {
          const k = b.dataset.rule;
          const opt = RULE_UI.find((x) => x[0] === k)[2].find(([v]) => String(v) === b.dataset.val);
          settings.rules = R.normalizeRules(Object.assign({}, settings.rules, { [k]: opt[0] }));
          saveSettings();
          d.querySelectorAll('[data-rule="' + k + '"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          syncNote();
        }));
        syncNote();
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        const again = d.querySelector('[data-act="restart"]');
        if (again) again.addEventListener('click', restartMatch);
      });
  }

  /* ───── 特殊事件动画（牌桌中央，绝对定位、不占布局） ─────
   * 猪：粉色小猪头弹出、左右扭两下，然后朝吃猪的人跑过去；羊：卷毛小羊蹦两下再跑过去；
   * 变压器：一株三叶草长开，× 和 2 长在叶子上（负分枯黄；明出来的长成四叶草写 ×4）；全红：三处红心烟花接连炸开，再浮出「全红」；
   * 大满贯：金冠落下 + 金色烟花。领出花色的 A 一出：那张牌旁边盖一个小「照单全收」。 */

  const FX_DRIFT = [[0, 90], [120, 0], [0, -90], [-120, 0]];   // 朝各座位跑的方向（我 / 下 / 对 / 上）
  const FX_GAP = 600;
  const FX_DUR = { pig: 1900, sheep: 1900, doubler: X2 ? 2000 : 1700, allhearts: 2700, slam: 2600, clash: 2900 };
  /* ?gzfx=b（2026-12-12 预览，用户要五条一起看再评）：猪 / 羊 / ×2 / 全红 / 对撞的整体搭配
   *  1 特效演完不在桌心淡掉，缩小飞进吃到的人的头像：头像一抖，分数在头像旁边跳出来
   *  2 变压器：×2 也飞进头像，随后本局分一鼓、当场翻倍滚过去（不盖章）
   *  3 全红：大红心先跳出来、再放烟花（量减半）；落进头像时吃牌区的红桃从左到右依次亮一下
   *  4 对撞：三张对撞的碎片减三分之一（撞完亮净分飞走的做法用户不要，已拿掉）
   *  5 我自己吃到：坏事（猪、灰色 ×2、净分为负）整桌一抖 + 屏幕边缘泛淡红；好事（羊、全红、金色 ×2）边缘泛淡金 */
  const GZFX = new URLSearchParams(location.search).get('gzfx') !== '0';   // 2026-12-12 用户说上线；?gzfx=0 回旧动画
  // 某个座位（头像 / 本局分）中心相对当前特效层正中的位置，换成层自己的坐标（层可能被缩放过）
  function fxTo(el) {
    const L = els.fx.getBoundingClientRect(), r = el.getBoundingClientRect();
    const k = els.fx.offsetWidth ? L.width / els.fx.offsetWidth : 1;
    return [(r.left + r.width / 2 - L.left - L.width / 2) / k, (r.top - whoSlide(el) + r.height / 2 - L.top - L.height / 2) / k];
  }
  const seatAvatar = (w) => els.seats[w].querySelector('.gz-avatar');
  const seatScore = (w) => { const s = els.seats[w].querySelector('.gz-cap-score'); return s && s.offsetWidth && s.textContent ? s : null; };
  // 特效的最后一段换成「蓄一下 → 缩小飞进目标」：返回替换 LAND 的几帧，和撞上的时刻（占整段的比例）
  const FLY_HIT = 0.95;
  function flyFrames(hold, to, sc) {
    const [x, y] = to;
    return [
      { transform: FT(0, -6, 1.1), opacity: 1, offset: Math.min(0.9, hold + 0.035) },
      { transform: FT(x, y, sc || 0.2), opacity: 1, offset: FLY_HIT, easing: 'cubic-bezier(.5, 0, .8, .5)' },
      { transform: FT(x, y, (sc || 0.2) * 0.6), opacity: 0 },
    ];
  }
  // 撞上头像：头像一抖一鼓，分数从头像旁边冒出来往上飘；mood 'bad' | 'good' | ''（只有我自己吃到才加整桌反应）
  function fxImpact(w, sub, mood) {
    const av = seatAvatar(w);
    if (!av) return;
    const g = fxOf(els.fx);
    g.shake(av, { amp: mood === 'bad' ? 6 : 4, dur: 380 });
    av.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)', offset: 0.35 }, { transform: 'scale(1)' }],
      { duration: 420, easing: 'cubic-bezier(.3, .8, .4, 1.2)', composite: 'add' });
    snd('gulp', 0);
    if (sub) {
      const r = av.getBoundingClientRect();
      const p = document.createElement('div');
      p.className = 'gz-fxpop ' + (sub[0] === '−' ? 'neg' : sub === '±0' ? 'zero' : 'pos');
      p.textContent = sub;
      p.style.top = (r.top - 4) + 'px';
      els.app.appendChild(p);
      const edge = p.offsetWidth * 0.575 + 6;   // 贴边的座位别让数字出屏：最大时 1.15 倍，按这个数有多宽留（+1600 比 +100 宽）
      p.style.left = Math.max(edge, Math.min(window.innerWidth - edge, r.left + r.width / 2)) + 'px';
      p.animate([
        { transform: 'translate(-50%, 0) scale(0.4)', opacity: 0 },
        { transform: 'translate(-50%, -16px) scale(1.15)', opacity: 1, offset: 0.18 },
        { transform: 'translate(-50%, -22px) scale(1)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%, -34px) scale(1)', opacity: 0 },
      ], { duration: 1300, easing: 'cubic-bezier(.25, .8, .35, 1)', fill: 'forwards' });
      after(() => p.remove(), 1400);
    }
    if (w === 0 && mood) fxEdge(mood);
  }
  // 我自己吃到坏事：屏幕边缘泛一圈淡红 + 整桌一抖。
  // 好事原来泛一圈淡金，2026-12-23 用户：跟红光一样从四边围上来，像警报、不踏实——拿掉，好事不再打光（?gzlit=0 回旧）
  const GZLIT = new URLSearchParams(location.search).get('gzlit') !== '0';
  function fxEdge(mood) {
    if (mood === 'good' && GZLIT) return;
    const g = fxOf(els.fx);
    const v = document.createElement('div');
    v.className = 'gz-fxedge is-' + mood;
    els.app.appendChild(v);
    v.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' });
    after(() => v.remove(), 1400);
    if (mood === 'bad') { g.shake(els.table, { amp: 7, dur: 460, rot: 0.35 }); if (window.GongzhuLive) window.GongzhuLive.jolt(els.table); }   // 会动的桌布垫在牌桌后面，要跟着一起抖
  }
  // 全红落进头像：吃牌区那排红桃从左到右依次跳一下、亮一下
  function heartRipple(w) {
    const hs = [...els.seats[w].querySelectorAll('.gz-caps .gz-fan .gz-mini')];
    hs.forEach((el, i) => el.animate([
      { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' },
      { transform: 'translateY(-7px) scale(1.18)', filter: 'brightness(1.12) drop-shadow(0 0 5px rgba(214, 70, 52, 0.75))', offset: 0.4 },
      { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' },
    ], { duration: 420, delay: i * 55, easing: 'cubic-bezier(.3, .8, .4, 1.1)', composite: 'add' }));
    hs.forEach((_, i) => { if (i % 3 === 0) snd('tuck', i * 55); });
  }
  const DOUBLER_TONE = {
    gold: { ink: '#b8924a', ring: '#c9a96e', sparks: ['#c9a96e', '#dcb86c'] },
    ash: { ink: '#7b756b', ring: '#a39c90', sparks: ['#a39c90', '#8c867b'] },
    navy: { ink: '#3d5878', ring: '#6c84a2', sparks: ['#6c84a2', '#8ea2bb'] },
  };
  const HEART_REDS = ['#b4392c', '#c9473a', '#d65f4f', '#a8322a', '#e07463'];
  let pigSeq = 0;
  const pigNew = (n) => '<svg viewBox="0 0 140 122" aria-hidden="true">' +
      '<defs><radialGradient id="gzpS' + n + '" cx=".45" cy=".35" r=".75"><stop offset="0" style="stop-color:var(--pg-skin-hi,#fbc6cf)"/><stop offset=".7" style="stop-color:var(--pg-skin,#f2a6b3)"/><stop offset="1" style="stop-color:var(--pg-rim,#e48a9c)"/></radialGradient>' +
      '<radialGradient id="gzpN' + n + '" cx=".45" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--pg-snout-hi,#f7aab7)"/><stop offset="1" style="stop-color:var(--pg-snout,#e07f93)"/></radialGradient>' +
      '<linearGradient id="gzpH' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--pg-horn-hi,#d0453a)"/><stop offset="1" style="stop-color:var(--pg-horn,#7a1e1a)"/></linearGradient></defs>' +
      '<path d="M23 56Q4 40 12 24Q30 18 42 34Z" style="fill:var(--pg-ear,#e48a9c)"/><path d="M25 51Q10 40 16 28Q29 24 38 35Z" style="fill:var(--pg-ear-in,#c96a80)"/>' +
      '<path d="M117 56Q136 40 128 24Q110 18 98 34Z" style="fill:var(--pg-ear,#e48a9c)"/><path d="M115 51Q130 40 124 28Q111 24 102 35Z" style="fill:var(--pg-ear-in,#c96a80)"/>' +
      '<ellipse cx="70" cy="70" rx="53" ry="47" fill="url(#gzpS' + n + ')"/>' +
      // 角长在头顶上（画在脸前面、根部压进脑门），2026-12-08 用户要
      '<path d="M46 34C39 22 40 11 49 6c-2 10 2 18 9 22Z" fill="url(#gzpH' + n + ')"/><path d="M94 34c7-12 6-23-3-28 2 10-2 18-9 22Z" fill="url(#gzpH' + n + ')"/>' +
      '<ellipse cx="40" cy="84" rx="9" ry="5.5" style="fill:var(--pg-cheek,#e98698)" opacity=".5"/><ellipse cx="100" cy="84" rx="9" ry="5.5" style="fill:var(--pg-cheek,#e98698)" opacity=".5"/>' +
      '<ellipse cx="52" cy="62" rx="9" ry="5.5" fill="#fff"/><ellipse cx="88" cy="62" rx="9" ry="5.5" fill="#fff"/><circle cx="54.5" cy="63" r="3.8" style="fill:var(--pg-eye,#b4392c)"/><circle cx="85.5" cy="63" r="3.8" style="fill:var(--pg-eye,#b4392c)"/>' +
      '<circle cx="54.5" cy="63" r="1.5" style="fill:var(--pg-pupil,#3a0d0d)"/><circle cx="85.5" cy="63" r="1.5" style="fill:var(--pg-pupil,#3a0d0d)"/><circle cx="55.8" cy="61.5" r="1.1" fill="#fff"/><circle cx="86.8" cy="61.5" r="1.1" fill="#fff"/>' +
      '<path d="M38 47 61 57M102 47 79 57" style="stroke:var(--pg-line,#3a2420)" stroke-width="5.5" stroke-linecap="round"/>' +
      '<path d="M70 26c5 5 10 8.5 10 13 0 3.4-3.2 5.2-6 3.8-1-.5-1.8-1.3-2.4-2.4L73 46h-6l1.4-5.6c-.6 1.1-1.4 1.9-2.4 2.4-2.8 1.4-6-.4-6-3.8 0-4.5 5-8 10-13Z" style="fill:var(--pg-spade,#231a20)"/>' +
      '<ellipse cx="70" cy="84" rx="21" ry="14" fill="url(#gzpN' + n + ')"/>' +
      '<ellipse cx="64" cy="84" rx="7" ry="2.4" transform="translate(0 -6.5)" fill="#fff" opacity=".4"/>' +
      '<ellipse cx="62" cy="84" rx="3.4" ry="5.2" style="fill:var(--pg-nose,#8e3348)"/><ellipse cx="78" cy="84" rx="3.4" ry="5.2" style="fill:var(--pg-nose,#8e3348)"/>' +
      '<path d="M50 103q22 10 42-6" style="stroke:var(--pg-line,#3a2420)" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="m80 103 4 8 3-11Z" fill="#fffaf3" style="stroke:var(--pg-line,#3a2420)" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  /* 坏猪的头（和 pigNew 同一套新质感：耳朵从脑后长出、脸 / 鼻子渐变、角在头顶、眼睛高光），换表情用（140×122 格，不带外层 svg）。
   * mood：awake 原版凶相 / sleep 闭眼打盹 / happy 眯眼笑。hat：在脸和角之间插一层（学士帽）。暂停页的打盹猪、学完教程那只戴帽猪都用它（2026-12-09 用户：跟新图标一个质感） */
  function pigHead(n, mood, hat) {
    if (PIG2) return PIGS.flat.head(mood, hat);
    const line = 'style="stroke:var(--pg-line,#3a2420)"';
    const X = PIGS && PIGS.MOOD[mood];   // 得意 / 疑惑（gongzhu-pig.js）
    const eyes = X ? X.eyes : mood === 'awake'
      ? '<ellipse cx="52" cy="62" rx="9" ry="5.5" fill="#fff"/><ellipse cx="88" cy="62" rx="9" ry="5.5" fill="#fff"/><circle cx="54.5" cy="63" r="3.8" fill="#b4392c"/><circle cx="85.5" cy="63" r="3.8" fill="#b4392c"/>' +
        '<circle cx="54.5" cy="63" r="1.5" fill="#3a0d0d"/><circle cx="85.5" cy="63" r="1.5" fill="#3a0d0d"/><circle cx="55.8" cy="61.5" r="1.1" fill="#fff"/><circle cx="86.8" cy="61.5" r="1.1" fill="#fff"/>' +
        '<path d="M38 47 61 57M102 47 79 57" ' + line + ' stroke-width="5.5" stroke-linecap="round"/>'
      : mood === 'sad'   // 发愁（救济粮卡，?gzart=b）：眉头往中间上挑、小圆眼含泪光
        ? '<path d="M40 52 58 46M100 52 82 46" ' + line + ' stroke-width="4" stroke-linecap="round"/><ellipse cx="52" cy="63" rx="5" ry="6" fill="#3a2420"/><ellipse cx="88" cy="63" rx="5" ry="6" fill="#3a2420"/><circle cx="53.6" cy="61" r="1.8" fill="#fff"/><circle cx="89.6" cy="61" r="1.8" fill="#fff"/>'
      : mood === 'doze'
        ? '<path d="M42 62q10 8 20 0M78 62q10 8 20 0" ' + line + ' stroke-width="3.6" fill="none" stroke-linecap="round"/>'
      : mood === 'sleep'
        ? '<path d="M43 61q9 7 18 0M79 61q9 7 18 0" ' + line + ' stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M42 50 58 55M98 50 82 55" ' + line + ' stroke-width="4" stroke-linecap="round" opacity=".55"/>'
        : '<path d="M43 64q9-9 18 0M79 64q9-9 18 0" ' + line + ' stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M41 53q9-6 19-4M99 53q-9-6-19-4" ' + line + ' stroke-width="4.4" fill="none" stroke-linecap="round"/>';
    const mouth = X ? X.mouth : mood === 'awake'
      ? '<path d="M50 103q22 10 42-6" ' + line + ' stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="m80 103 4 8 3-11Z" fill="#fffaf3" ' + line + ' stroke-width="1.3" stroke-linejoin="round"/>'
      : mood === 'sad'
        ? '<path d="M60 107q10-7 20 0" ' + line + ' stroke-width="3.4" fill="none" stroke-linecap="round"/>'
      : mood === 'sleep' || mood === 'doze'
        ? '<path d="M63 104q7 4 14 0" ' + line + ' stroke-width="3.2" fill="none" stroke-linecap="round"/>'
        : '<path d="M50 100q20 15 40 0" ' + line + ' stroke-width="3.6" fill="#8e3348" stroke-linecap="round" stroke-linejoin="round"/><path d="M62 104.5q8 4 16 0" fill="#e98698"/><path d="m80 103 3.6 7 3.2-9.4Z" fill="#fffaf3" ' + line + ' stroke-width="1.2" stroke-linejoin="round"/>';
    return '<defs><radialGradient id="gzhS' + n + '" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="#fbc6cf"/><stop offset=".7" stop-color="#f2a6b3"/><stop offset="1" stop-color="#e48a9c"/></radialGradient>' +
      '<radialGradient id="gzhN' + n + '" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#f7aab7"/><stop offset="1" stop-color="#e07f93"/></radialGradient>' +
      '<linearGradient id="gzhH' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d0453a"/><stop offset="1" stop-color="#7a1e1a"/></linearGradient></defs>' +
      '<path d="M23 56Q4 40 12 24Q30 18 42 34Z" fill="#e48a9c"/><path d="M25 51Q10 40 16 28Q29 24 38 35Z" fill="#c96a80"/>' +
      '<path d="M117 56Q136 40 128 24Q110 18 98 34Z" fill="#e48a9c"/><path d="M115 51Q130 40 124 28Q111 24 102 35Z" fill="#c96a80"/>' +
      '<ellipse cx="70" cy="70" rx="53" ry="47" fill="url(#gzhS' + n + ')"/>' + (hat || '') +
      '<path d="M46 34C39 22 40 11 49 6c-2 10 2 18 9 22Z" fill="url(#gzhH' + n + ')"/><path d="M94 34c7-12 6-23-3-28 2 10-2 18-9 22Z" fill="url(#gzhH' + n + ')"/>' +
      '<ellipse cx="40" cy="84" rx="9" ry="5.5" fill="#e98698" opacity="' + (mood === 'happy' ? '.75' : '.5') + '"/><ellipse cx="100" cy="84" rx="9" ry="5.5" fill="#e98698" opacity="' + (mood === 'happy' ? '.75' : '.5') + '"/>' +
      eyes + (hat ? '' : '<path d="M70 26c5 5 10 8.5 10 13 0 3.4-3.2 5.2-6 3.8-1-.5-1.8-1.3-2.4-2.4L73 46h-6l1.4-5.6c-.6 1.1-1.4 1.9-2.4 2.4-2.8 1.4-6-.4-6-3.8 0-4.5 5-8 10-13Z" fill="#231a20"/>') +
      '<ellipse cx="70" cy="84" rx="21" ry="14" fill="url(#gzhN' + n + ')"/><ellipse cx="64" cy="77.5" rx="7" ry="2.4" fill="#fff" opacity=".4"/>' +
      '<ellipse cx="62" cy="84" rx="3.4" ry="5.2" fill="#8e3348"/><ellipse cx="78" cy="84" rx="3.4" ry="5.2" fill="#8e3348"/>' + mouth;
  }
  const ART = {
    // 坏猪：小恶魔角、倒竖眉、红瞳、斜嘴獠牙（2026-12-08 用户定：表情不动，耳朵从脑后长出来、脸上加明暗、鼻子 / 眼睛加高光；?gzpig=0 回旧画法）
    // 封面动画（gongzhu-me-pv.js dressPig）靠 ellipse[cx=70][cy=84] 找鼻子、path[d^="M38 47"] 找眉毛，这两处的写法别改
    // 渐变要 id：同一页上会同时有好几只猪（有的藏着，藏着的 svg 里定义的渐变别处借不到），所以每次取都给一套新 id
    get pig() { return PIG2 ? PIGS.flat.table() : GZPIG ? pigNew(++pigSeq) : this._pigOld; },
    _pigOld: '<svg viewBox="0 0 140 122" aria-hidden="true">' +
      '<path d="M44 28C37 16 38 5 47 0c-2 10 2 18 9 22Z" style="fill:var(--pg-horn,#7a1e1a)"/><path d="M96 28c7-12 6-23-3-28 2 10-2 18-9 22Z" style="fill:var(--pg-horn,#7a1e1a)"/>' +
      '<path d="M22 44 28 12 52 32Z" style="fill:var(--pg-ear,#e0889a)"/><path d="M118 44 112 12 88 32Z" style="fill:var(--pg-ear,#e0889a)"/>' +
      '<ellipse cx="70" cy="70" rx="53" ry="47" style="fill:var(--pg-skin,#f2a9b5)"/><ellipse cx="40" cy="84" rx="9" ry="5.5" style="fill:var(--pg-cheek,#e98698)" opacity=".6"/><ellipse cx="100" cy="84" rx="9" ry="5.5" style="fill:var(--pg-cheek,#e98698)" opacity=".6"/>' +
      '<ellipse cx="52" cy="62" rx="9" ry="5.5" fill="#fff"/><ellipse cx="88" cy="62" rx="9" ry="5.5" fill="#fff"/><circle cx="54.5" cy="63" r="3.6" style="fill:var(--pg-eye,#b4392c)"/><circle cx="85.5" cy="63" r="3.6" style="fill:var(--pg-eye,#b4392c)"/>' +
      '<path d="M38 47 61 57M102 47 79 57" style="stroke:var(--pg-line,#3a2420)" stroke-width="6.5" stroke-linecap="round"/>' +
      // 额头一颗小黑桃（呼应 ♠Q）
      '<path d="M70 27c5 5 10 8.5 10 13 0 3.4-3.2 5.2-6 3.8-1-.5-1.8-1.3-2.4-2.4L73 47h-6l1.4-5.6c-.6 1.1-1.4 1.9-2.4 2.4-2.8 1.4-6-.4-6-3.8 0-4.5 5-8 10-13Z" style="fill:var(--pg-spade,#1f1c18)"/>' +
      '<ellipse cx="70" cy="84" rx="21" ry="14" style="fill:var(--pg-snout,#ea8f9f)"/><ellipse cx="62" cy="84" rx="3.6" ry="5.4" style="fill:var(--pg-nose,#a94a5e)"/><ellipse cx="78" cy="84" rx="3.6" ry="5.4" style="fill:var(--pg-nose,#a94a5e)"/>' +
      '<path d="M50 103q22 10 42-6" style="stroke:var(--pg-line,#3a2420)" stroke-width="4" fill="none" stroke-linecap="round"/><path d="m80 103 4 8 3-11Z" fill="#fffaf3" style="stroke:var(--pg-line,#3a2420)" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    // 羊：羊毛先描一圈外轮廓再整块填色（像一整朵云，不是一个个圆），暖米色、腮红，额头一颗小红方块呼应 ♦J
    sheep: (() => {
      const wool = [[34, 42, 16], [52, 28, 17], [72, 28, 17], [88, 43, 16], [93, 63, 15], [78, 80, 16], [42, 80, 16], [27, 63, 15], [60, 86, 15], [60, 52, 30]];
      const tuft = [[50, 37, 9], [70, 37, 9], [60, 31, 10]];
      const circ = (a, attrs) => a.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + attrs + '/>').join('');
      return '<svg viewBox="0 0 120 106" aria-hidden="true">' +
        '<g style="fill:var(--sh-edge,#e7cfc0);stroke:var(--sh-line,#b98f80)">' + circ(wool, ' stroke-width="5"') + '</g><g style="fill:var(--sh-wool,#fbefe4)">' + circ(wool, '') + '</g>' +
        '<ellipse cx="31" cy="55" rx="12" ry="6" transform="rotate(-24 31 55)" fill="#4b3a34"/><ellipse cx="89" cy="55" rx="12" ry="6" transform="rotate(24 89 55)" fill="#4b3a34"/>' +
        '<ellipse cx="60" cy="61" rx="20" ry="25" fill="#4b3a34"/>' +
        '<g style="fill:var(--sh-edge,#e7cfc0);stroke:var(--sh-line,#b98f80)">' + circ(tuft, ' stroke-width="4"') + '</g><g style="fill:var(--sh-wool,#fbefe4)">' + circ(tuft, '') + '</g>' +
        '<path d="M60 26 65 33 60 40 55 33Z" style="fill:var(--sh-gem,#b4392c)"/>' +
        '<circle cx="52" cy="59" r="5" fill="#fff"/><circle cx="68" cy="59" r="5" fill="#fff"/><circle cx="53" cy="60" r="2.6" fill="#1d1b18"/><circle cx="69" cy="60" r="2.6" fill="#1d1b18"/>' +
        '<ellipse cx="46" cy="70" rx="4.5" ry="2.8" fill="#d9786c" opacity=".7"/><ellipse cx="74" cy="70" rx="4.5" ry="2.8" fill="#d9786c" opacity=".7"/>' +
        '<path d="M55 75Q60 80 65 75" stroke="#d9b9a6" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
    })(),
    dbl: DBL ? dblSvg(DBL.three) : '', dbl4: DBL ? dblSvg(DBL.four) : '',   // 变压器：三叶草 / 明出来的四叶草
    heart: '<svg viewBox="0 0 100 92" aria-hidden="true"><path d="M50 89C20 67 3 51 3 30 3 15 15 4 29 4c9 0 16 5 21 13 5-8 12-13 21-13 14 0 26 11 26 26 0 21-17 37-47 59Z" fill="#b4392c"/>' +
      '<path d="M22 18c-6 2-10 8-10 14" stroke="#e8857a" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/></svg>',
    crown: window.GZIC.crown(),   // 大满贯
  };

  function markAce(plays, seat, card) {
    if (!plays.length || R.rankOf(card) !== 12) return;
    if (R.suitOf(card) !== R.suitOf(plays[0].card)) return;
    els.slots[seat].classList.add('is-ace');
  }

  // 一轮里可能同时有好几件事（猪 + 变压器……）：依次上演。返回整段时长（无事件返回 0）
  function planTrickFx(done) {
    const r = match.round;
    const w = done.winner;
    const cs = done.plays.map((p) => p.card);
    const sc = R.scoreCaptured(r.captured[w], R.scoreCtx(r));
    const list = [];
    const hadAll = r.captured[w].filter(R.isHeart).length === 13 && cs.some(R.isHeart);
    // 大满贯要吃齐全部 16 张分牌：凑齐的必然是最后一张分牌所在的这一轮——不管这一轮里有没有红桃
    // （原来只认「这轮有红桃」：先吃齐红桃、最后才吃到猪 / 羊 / 变压器时，大满贯和那张牌的动画都不放）
    const slamNow = sc.grandSlam && cs.some(R.isScoring);
    // 猪 / 羊 / 全红标的数要和本局分真正的变化对得上（2026-12-25 用户）：明牌已经算在 pigScore 等里；这家之前就吃到了变压器的，
    // 这张牌一进来就是 ×2 / ×4 的，直接标乘完的数。变压器是同一轮一起吃到的不乘——×2 自己在旁边演着
    const mul = !cs.includes(R.DOUBLER) && sc.doubler ? (R.scoreCtx(r).exposed.includes(R.DOUBLER) ? 4 : 2) : 1;
    // 动画只写效果 / 分数，不写是谁吃的（飘向谁已经说明了）
    if (slamNow) list.push({ kind: 'slam', word: '大满贯', sub: signed(sc.total) });
    else if (hadAll) list.push({ kind: 'allhearts', word: '全红', sub: signed(sc.heartScore * mul) });
    if (!slamNow) {
      const prior = r.captured[w].filter((c) => !cs.includes(c));
      const d = sc.total - R.scoreCaptured(prior, R.scoreCtx(r)).total;   // 吃到的人这一轮前后的本局分之差
      // 变压器的颜色看吃到它的人现在的分：正分金色（翻倍是好事）、负分灰色（雪上加霜）、0 分藏青
      const dbl = { word: '×' + (R.scoreCtx(r).exposed.includes(R.DOUBLER) ? 4 : 2), tone: sc.total > 0 ? 'gold' : sc.total < 0 ? 'ash' : 'navy' };
      // 见 GZDBL：吃牌区里原来就有牌、而且这一轮之后分数会变，×2 落进头像后分数才会当场翻；否则不用多等
      const dblRolls = !GZDBL || (prior.length > 0 && d !== 0);
      const specials = [R.SHEEP, R.PIG, R.DOUBLER].filter((c) => cs.includes(c));
      if (specials.length >= 2) {
        // 猪 / 羊 / 变压器有两张以上同一轮被吃：不各放各的，改成对撞（见 playClash）；三张一起是三角对撞，烟花更大
        const base = specials.length === 3 ? 3500 : FX_DUR.clash;
        // ?gzfx=b：撞完亮出这一轮的净分（d）
        list.push({ kind: 'clash', cards: specials, base, dur: base,
          pigSub: signed(sc.pigScore * mul), sheepSub: signed(sc.sheepScore * mul), dbl, net: d ? signed(d) : '±0', netSign: Math.sign(d) });
      } else {
        if (cs.includes(R.PIG)) list.push({ kind: 'pig', card: R.PIG, sub: signed(sc.pigScore * mul) });
        if (cs.includes(R.SHEEP)) list.push({ kind: 'sheep', card: R.SHEEP, sub: signed(sc.sheepScore * mul) });
        if (cs.includes(R.DOUBLER)) list.push({ kind: 'doubler', card: R.DOUBLER, word: dbl.word, sub: '', tone: dbl.tone, turn: Math.sign(d), to: sc.total,
          dur: GZFX ? FX_DUR.doubler + (dblRolls ? 800 : 0) : undefined });   // ?gzfx=b：等分数翻倍滚完再收牌（滚的时候量吃牌区会量歪）
      }
    }
    // 全红和猪 / 羊 / ×2 同一轮：接力——全红整段放完，再放猪 / 羊 / ×2（或对撞），两段不叠（用户从四版里挑定「甲」）
    if (hadAll && !slamNow && list.length === 2) {
      const spec = list[1];
      return reduceMotion() ? [] : [{ kind: 'combo', all: list[0], spec, dur: COMBO_GAP + (spec.dur || FX_DUR[spec.kind]) }];
    }
    return reduceMotion() ? [] : list;
  }

  function playTrickFx(done, list) {
    const w = done.winner;
    takeDbl(done);
    if (rimPv && list.length) rimPv.fx(list, w);
    if (!list.length) return 0;
    if (window.GongzhuAudio && !showing) window.GongzhuAudio.duck(list.reduce((m, fx, k) => Math.max(m, k * FX_GAP + (fx.dur || FX_DUR[fx.kind])), 0));
    let end = 0;
    list.forEach((fx, k) => {
      schedule(() => playFx(fx, w), k * FX_GAP);
      end = Math.max(end, k * FX_GAP + (fx.dur || FX_DUR[fx.kind]));
    });
    return end;
  }

  // 多段关键帧：缓动按段给（Web Animations 的整体 easing 会把整条时间线压歪，停顿变短、淡出提前）
  function animate(el, frames, opts, ease) {
    const e = ease || 'cubic-bezier(.25, .8, .35, 1)';
    return el.animate(frames.map((f) => Object.assign({ easing: e }, f)), Object.assign({ easing: 'linear' }, opts));
  }
  const FT = (x, y, sc, rot) => 'translate(-50%, -50%) translate(' + (x || 0) + 'px,' + (y || 0) + 'px) scale(' + (sc == null ? 1 : sc) + ') rotate(' + (rot || 0) + 'deg)';

  /* ───── 特效引擎（games-fx.js，和百变小咪共用）─────
   * 每个动画层一台：平时是 #gzFx，对撞放不下时是临时搭的缩放舞台。坐标是层自己的坐标，原点在左上角；
   * 拱猪的特效都以桌子正中为原点写（FT 的 left:50% top:50%），换算一下：fxOrigin() + (x, y)。
   * 粒子画布盖满整个视口（cover）：#gzFx 只是桌子中间一块，烟花会飞出去。善后定时器走 after（清场时一起清）。 */
  const fxLayers = new Set();
  function fxOf(layer) {
    if (!layer._gfx) {
      layer._gfx = window.GamesFx.create(layer, { prefix: 'gz', cardRatio: 1.44, cover: true, exact: true, later: after, sound: snd });
      fxLayers.add(layer);
    }
    return layer._gfx;
  }
  const fxOrigin = () => ({ x: els.fx.clientWidth / 2, y: els.fx.clientHeight / 2 });
  // 拱猪烟花的手感（和原来的 DOM 粒子逐项一样：起飞错开、下坠、大个飞近一点、转角、各段缩放、寿命 1250 / 大个 1400、字号取整）
  const GZ_SPARK = { lag: { double: 110, spiral: 16, fountain: 140, scatter: 170 }, fallBig: 0.65, fountain: [2.75, 1.75], bigDist: 0.85,
    spin: { steady: [6, 10], near: [14, 40], free: [40, 150, 320] }, scale: [0.3, 0.6, 1.12, 1, 1, 0.75], bigLife: 1.12, round: true };
  // 中心晕光（原 .gz-flash：90px 圆、径向渐变）；transparent 写成末色的透明版，和 CSS 的预乘插值一致
  const GLOW_GOLD = [[0, 'rgba(255, 236, 200, 0.95)'], [0.45, 'rgba(201, 169, 110, 0.35)'], [0.7, 'rgba(201, 169, 110, 0)']];
  const GLOW_RED = [[0, 'rgba(255, 214, 205, 0.9)'], [0.45, 'rgba(180, 57, 44, 0.28)'], [0.7, 'rgba(180, 57, 44, 0)']];
  /* 粒子形状：四种花色用牌面同一套矢量（和原来 span 里的 suitSVG 同一几何：♠♣ 宽 = 字的步进宽、高 1em、基线 1450.5；♥♦ 1em 见方），
   * 其余字符（✦）照原样用文字画：line-height 1 的行盒里基线在正中往下 (上伸 − 下伸) / 2 */
  const SPARK_SHAPES = {};
  function sparkShape(ch) {
    if (SPARK_SHAPES[ch]) return SPARK_SHAPES[ch];
    let draw;
    const suit = SUIT_OF_CHAR[ch];
    if (suit != null && GLYPH_SUITS[suit]) {
      const gl = GLYPH_SUITS[suit], path = new Path2D(gl.d);
      draw = (g, sz, color) => { const k = sz / 2048; g.translate(-gl.adv * k / 2, -sz / 2); g.scale(k, k); g.translate(0, 1450.5); g.fillStyle = color; g.fill(path); };
    } else if (suit != null) {
      const sv = SVG_SUITS[suit], path = new Path2D(sv.d);
      const ops = [...sv.t.matchAll(/(translate|scale)\(([^)]+)\)/g)].map((m) => [m[1], m[2].trim().split(/[\s,]+/).map(Number)]);
      draw = (g, sz, color) => {
        g.translate(-sz / 2, -sz / 2); g.scale(sz / 1000, sz / 1000);
        for (const [op, v] of ops) { if (op === 'translate') g.translate(v[0], v[1] || 0); else g.scale(v[0], v[1] == null ? v[0] : v[1]); }
        g.fillStyle = color; g.fill(path);
      };
    } else {
      const txt = ch + '\uFE0E', metric = {};
      draw = (g, sz, color) => {
        g.font = sz + "px 'Apple Symbols', 'Segoe UI Symbol', serif";
        const m = metric[sz] || (metric[sz] = (() => { const t = g.measureText(txt); const A = t.fontBoundingBoxAscent, D = t.fontBoundingBoxDescent; return { w: t.width, dy: A != null ? (A - D) / 2 : sz * 0.3 }; })());
        g.fillStyle = color; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
        g.fillText(txt, -m.w / 2, m.dy);
      };
    }
    return (SPARK_SHAPES[ch] = { draw });
  }

  /* 大元素的影子 / 光晕预先画好垫在下面（2026-11-22）：原来插画、大红心、对撞的大花色带 CSS drop-shadow，
   * 一边缩放一边算大半径模糊；现在按同样的偏移、模糊、颜色在画布上画一次「只有影子」的底，元素本身不再带 filter。
   * 插画是 SVG 转成图片画的，要先解码：页面空下来时预先载好；万一还没好，这一次照旧用 CSS 的 filter（.is-baked 才去掉） */
  const BAKE = {   // 插画 → 影子层（由内到外）：[dx, dy, 模糊, 颜色]；第二层是给「插画 + 第一层影子」整体再加的光晕（猪）
    pig: [[0, 4, 6, 'rgba(20, 18, 15, 0.16)'], [0, 0, 18, 'rgba(122, 30, 26, 0.45)']],
    sheep: [[0, 4, 6, 'rgba(20, 18, 15, 0.16)']],
    crown: [[0, 4, 6, 'rgba(20, 18, 15, 0.16)']],   // 扁平以后和羊同一层淡影，不再垫金色光晕
    heart: [[0, 6, 10, 'rgba(180, 57, 44, 0.3)']],
  };
  if (DBL) BAKE.dbl = BAKE.dbl4 = BAKE.sheep;
  const artImg = {};
  function loadArt() {
    for (const k of Object.keys(BAKE)) {
      if (artImg[k]) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART[k].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
      artImg[k] = img;
      if (img.decode) img.decode().catch(() => {});
    }
  }
  if (window.requestIdleCallback) requestIdleCallback(loadArt, { timeout: 3000 }); else setTimeout(loadArt, 1200);
  // 只画影子：把东西画在画布外很远处、影子偏移回来（画布的影子偏移和模糊都按像素算，不跟 transform 走）
  function shadowOnly(g, src, x, y, w, h, R, [dx, dy, blur, color]) {
    const FAR = 10000;
    g.save();
    g.shadowColor = color; g.shadowBlur = blur * R; g.shadowOffsetX = FAR + dx * R; g.shadowOffsetY = dy * R;
    g.drawImage(src, x - FAR, y, w, h);
    g.restore();
  }
  function bakeLayer(w, h, layers, paint) {
    const R = Math.min(2, window.devicePixelRatio || 1) * 1.25;   // 元素会放大到 1.2 倍左右，按这个分辨率画
    const pad = Math.ceil(layers.reduce((m, l) => Math.max(m, Math.abs(l[0]) + Math.abs(l[1]) + l[2] * 2), 0)) + 2;
    const W = Math.ceil((w + pad * 2) * R), H = Math.ceil((h + pad * 2) * R);
    const shape = document.createElement('canvas');
    shape.width = W; shape.height = H;
    const sg = shape.getContext('2d');
    sg.setTransform(R, 0, 0, R, pad * R, pad * R);
    paint(sg);
    sg.setTransform(1, 0, 0, 1, 0, 0);
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const og = out.getContext('2d');
    shadowOnly(og, shape, 0, 0, W, H, R, layers[0]);
    if (layers[1]) {
      // 外层光晕是给「本体 + 内层影子」整体加的：先合成一份，再取它的影子
      const both = document.createElement('canvas');
      both.width = W; both.height = H;
      const bg = both.getContext('2d');
      shadowOnly(bg, shape, 0, 0, W, H, R, layers[0]);
      bg.drawImage(shape, 0, 0);
      const tmp = document.createElement('canvas');
      tmp.width = W; tmp.height = H;
      const tg = tmp.getContext('2d');
      shadowOnly(tg, both, 0, 0, W, H, R, layers[1]);
      tg.drawImage(out, 0, 0);
      return { cv: tmp, pad };
    }
    return { cv: out, pad };
  }
  function placeBake(host, baked, w, h) {
    const c = baked.cv;
    c.className = 'gz-bake';
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'left:' + (-baked.pad) + 'px;top:' + (-baked.pad) + 'px;width:' + (w + baked.pad * 2) + 'px;height:' + (h + baked.pad * 2) + 'px';
    host.prepend(c);
    host.classList.add('is-baked');
  }
  const bakeCache = new Map();
  function cachedBake(key, w, h, layers, paint) {
    let b = bakeCache.get(key);
    if (!b) { b = bakeLayer(w, h, layers, paint); bakeCache.set(key, b); }
    const c = document.createElement('canvas');
    c.width = b.cv.width; c.height = b.cv.height;
    c.getContext('2d').drawImage(b.cv, 0, 0);
    return { cv: c, pad: b.pad };
  }
  // 一个特效元素里的插画 / 大红心：量出它摆出来的大小，垫上影子
  function bakeIn(el) {
    el.querySelectorAll('.gz-fxart, .gz-fxheart').forEach((art) => bakeArt(el, art));   // 变压器 ×4 有两份：三叶草和四叶草
  }
  function bakeArt(el, art) {
    const svg = art.querySelector('svg');
    const k = art.classList.contains('gz-fxheart') ? 'heart' : el.classList.contains('kind-pig') ? 'pig' : el.classList.contains('kind-sheep') ? 'sheep' : el.classList.contains('kind-slam') ? 'crown' : art.dataset.art || '';
    const img = artImg[k];
    if (!k || !svg || !img || !img.complete || !img.naturalWidth) return;
    const vb = svg.viewBox.baseVal, w = parseFloat(getComputedStyle(svg).width), h = w * vb.height / vb.width;
    if (!(w > 0)) return;
    placeBake(art, cachedBake(k + ':' + w, w, h, BAKE[k], (g) => g.drawImage(img, 0, 0, w, h)), w, h);
  }
  // 对撞中央的大花色：路径就是花色矢量，直接画
  function bakeGiant(el, suit, size) {
    const gl = GLYPH_SUITS[suit], w = gl ? size * gl.adv / 2048 : size, h = size;
    const shape = sparkShape(['♠', '♥', '♦', '♣'][suit]);
    placeBake(el, cachedBake('giant:' + suit + ':' + size, w, h, [[0, 6, 14, 'rgba(20, 18, 15, 0.22)']],
      (g) => { g.translate(w / 2, h / 2); shape.draw(g, size, '#000'); }), w, h);
  }

  /* 对撞：猪 / 羊 / 变压器有两张以上同一轮被吃。
   * 两张：一左一右（羊 + 猪：羊左猪右；羊 / 猪 + 变压器：羊或猪在左、×2 在右）；三张：正三角，羊左上、猪右上、×2 在下。
   * 各自亮相（羊蹦两下、猪刨两下地、×2 一鼓一鼓），往后一缩，一起冲向中间撞上——白光一闪、一团烟把它们吞掉，
   * 接着用参与者的花色放烟花（羊 ♦、猪 ♠、变压器 ♣；三张一起再加金星、多放两轮），不写字；
   * 最后这几张牌在吃到的人的吃牌区翻出来。 */
  /* 对撞的构图按宽屏排的（左右两位离中心 170px，三张时三角摆开）：手机竖屏放不下，就把整场——位置、大小、烟花——
   * 按同一比例缩进画幅，构图不变。做法：临时搭一层缩放过的舞台，这一场的元素都往舞台里放（全是同步创建的），放完拆掉 */
  function playClash(fx, w) {
    const three = fx.cards.length === 3;
    const box = els.fx.getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const roomX = Math.min(cx, window.innerWidth - cx) - 8, roomY = Math.min(cy, window.innerHeight - cy) - 8;
    // 角色最外沿离中心多远：站位 + 蓄力往后缩的 20px + 半个身子（两张：猪羊各 150 宽；三张：上两位 + 下面的 ×2）
    const f = Math.min(1, roomX / (three ? 235 : 265), roomY / (three ? 225 : 150));
    if (f >= 0.99) { playClashScene(fx, w); return; }
    const host = els.fx;
    const stage = document.createElement('div');
    stage.className = 'gz-fx-stage';
    stage.style.transform = 'scale(' + f.toFixed(3) + ')';
    host.appendChild(stage);
    els.fx = stage;
    try { playClashScene(fx, w); } finally { els.fx = host; }
    after(() => { stage.remove(); fxLayers.delete(stage); }, (fx.dur || FX_DUR.clash) + 3200);
  }
  function playClashScene(fx, w) {
    const dur = fx.base || fx.dur || FX_DUR.clash;
    const three = fx.cards.length === 3;
    const N = (n) => (GZFX && three ? Math.round(n * 0.66) : n);   // ?gzfx=b：三张对撞碎片减三分之一
    const pos = three
      ? { [R.SHEEP]: [-140, -80], [R.PIG]: [140, -80], [R.DOUBLER]: [0, 150] }
      : (() => { const [l, r] = fx.cards; return { [l]: [-170, 0], [r]: [170, 0] }; })();
    const tag = (v) => '<div class="gz-fxscore ' + (v[0] === '−' ? 'neg' : 'pos') + '">' + v + '</div>';
    const IN = 'cubic-bezier(.55, 0, .9, .45)';   // 冲锋：越跑越快
    const OUT = 'cubic-bezier(.25, .8, .35, 1)';
    const actors = fx.cards.map((c) => {
      const el = document.createElement('div');
      if (c === R.DOUBLER) {
        const tone = DOUBLER_TONE[fx.dbl.tone || 'gold'];
        el.className = 'gz-fxitem kind-doubler is-duel';
        el.innerHTML = '<div class="gz-fxcoin" style="--tone:' + tone.ring + ';color:' + tone.ink + '"><span>' + fx.dbl.word + '</span></div>';
        if (DBL) dressDbl(el, fx.dbl.tone, fx.dbl.word === '×4' ? 'dbl4' : 'dbl');
      } else {
        const pig = c === R.PIG;
        el.className = 'gz-fxitem kind-' + (pig ? 'pig' : 'sheep') + ' is-duel';
        el.innerHTML = '<div class="gz-fxart">' + ART[pig ? 'pig' : 'sheep'] + '</div>' + tag(pig ? fx.pigSub : fx.sheepSub);
      }
      els.fx.appendChild(el);
      bakeIn(el);
      const [x, y] = pos[c];
      const len = Math.hypot(x, y) || 1, ux = x / len, uy = y / len;   // 从中间指向它的方向
      const at = (k, sc, rot) => FT(x * k, y * k, sc, rot);
      const lean = (ux || uy) * 8;
      // 亮相后的小动作：羊蹦、猪刨地、×2 一鼓一鼓
      const idle = c === R.SHEEP
        ? [{ transform: FT(x, y - 22, 1), offset: 0.19 }, { transform: at(1, 1), offset: 0.24 }, { transform: FT(x, y - 12, 1), offset: 0.28 }]
        : c === R.PIG
          ? [{ transform: FT(x - 9, y, 1, -4), offset: 0.18 }, { transform: FT(x + 9, y, 1, 3), offset: 0.23 }, { transform: FT(x - 4, y, 1, -2), offset: 0.28 }]
          : [{ transform: at(1, 1.14), offset: 0.18 }, { transform: at(1, 0.96), offset: 0.23 }, { transform: at(1, 1.08), offset: 0.28 }];
      const frames = [
        { transform: at(1.25, 0.2), opacity: 0 },
        { transform: at(1, 1.08), opacity: 1, offset: 0.08 },
        { transform: at(1, 1), offset: 0.13 },
        ...idle,
        { transform: FT(x + ux * 20, y + uy * 20, 0.96, -lean), offset: 0.33 },   // 往后一缩，蓄力
        { transform: at(0.22, 1.06, lean), offset: 0.43 },
        { transform: at(0.17, 0.86), opacity: 1, offset: 0.46 },
        { transform: at(0.15, 0.4), opacity: 0, offset: 0.54 },
        { transform: at(0.15, 0.4), opacity: 0 },
      ].map((f, i, all) => Object.assign({ easing: all[i + 1] && all[i + 1].offset === 0.43 ? IN : OUT }, f));
      el.animate(frames, { duration: dur, fill: 'forwards', easing: 'linear' });
      const label = el.querySelector('.gz-fxscore');
      if (label) label.animate([{ opacity: 1 }, { opacity: 1, offset: 0.27 }, { opacity: 0, offset: 0.33 }, { opacity: 0 }], { duration: dur, fill: 'forwards' });
      return el;
    });

    const hit = Math.round(dur * 0.44);
    // 声音：各自亮相时叫一声（羊咩、猪哼、×2 叮）→ 蓄力冲锋的风声 → 撞上「轰」
    fx.cards.forEach((c, i) => snd(c === R.SHEEP ? 'sheep' : c === R.PIG ? 'pig' : dblSound(0), 60 + i * 140));
    snd('charge', dur * 0.33, dur * 0.11);
    snd('boom', hit, three);
    const glyphs = fx.cards.map((c) => (c === R.SHEEP ? '♦' : c === R.PIG ? '♠' : '♣'));
    const clubInk = DBL ? dblSparks(fx.dbl.tone)[0] : DOUBLER_TONE[fx.dbl.tone || 'gold'].ink;
    const tint = (g) => (g === '♣' ? clubInk : SUIT_TINT(g));
    // 撞上：白光 + 参与者的花色四溅
    burst(0, -18, N(three ? 56 : 44), glyphs, tint, hit, three ? 220 : 190, { glow: 'gold', spin: true, size: [16, three ? 80 : 72] });
    // 一团烟：一圈圈灰白的云团鼓起来、往上飘散（引擎的 smoke，参数是拱猪原来那一组）
    const oc = fxOrigin();
    fxOf(els.fx).smoke(oc.x, oc.y - 18, { n: three ? 15 : 11, spread: three ? 60 : 46, size: [70, three ? 160 : 140], delay: hit,
      rise: 40, alpha: 0.85, life: [1100, 1600], spreadK: [1.2, 1.7] });
    // 爆炸中央浮出巨大的花色：猪 ♠、羊 ♦（变压器只是倍数，两张时不单独出大花色）；
    // 猪羊对撞两个依次冒出、再一起淡掉；三张一起是三个大花色在三角位置接连冒出，各自炸碎成一把同花色的碎片
    const giants = three ? [[R.SHEEP, -70, -55], [R.PIG, 70, -55], [R.DOUBLER, 0, 55]]
      : fx.cards.filter((c) => c !== R.DOUBLER).map((c, i, all) => [c, all.length > 1 ? (i ? 46 : -46) : 0, -18]);
    giants.forEach(([c, gx, gy], i) => {
      const suit = c === R.SHEEP ? 2 : c === R.PIG ? 0 : 3;
      const g = document.createElement('div');
      g.className = 'gz-giant';
      g.style.color = c === R.DOUBLER ? clubInk : suit === 2 ? '#b4392c' : '#1f1c18';
      g.style.fontSize = fontPx(three ? 200 : 260);
      g.innerHTML = suitSVG(suit);
      bakeGiant(g, suit, three ? 200 : 260);
      els.fx.appendChild(g);
      const delay = hit + 90 + i * (three ? 260 : 380);
      const life = three ? 1200 - i * 120 : 1500;
      snd('gong', delay + life * 0.08, suit);
      if (three) snd('shatter', delay + life * 0.62);
      animate(g, three ? [
        { transform: FT(gx, gy, 0.15, -12), opacity: 0 },
        { transform: FT(gx, gy, 1.22, 4), opacity: 1, offset: 0.2 },
        { transform: FT(gx, gy, 1, 0), opacity: 1, offset: 0.34 },
        { transform: FT(gx, gy, 1.04, 0), opacity: 1, offset: 0.62 },
        { transform: FT(gx, gy, 1.55, 0), opacity: 0 },
      ] : [
        { transform: FT(gx, gy, 0.15, -10), opacity: 0 },
        { transform: FT(gx, gy, 1.2, 3), opacity: 1, offset: 0.16 },
        { transform: FT(gx, gy, 1, 0), opacity: 1, offset: 0.28 },
        { transform: FT(gx, gy, 1.03, 0), opacity: 0.95, offset: 0.66 },
        { transform: FT(gx, gy, 1.28, 0), opacity: 0 },
      ], { duration: life, delay, fill: 'both' });   // 缓动逐段给（整体 easing 会把停留段压没）
      // 三张一起：大花色在淡出的那一刻炸碎成一把同花色碎片
      if (three) burst(gx, gy, N(30), [['♠', '♥', '♦', '♣'][suit]], tint, delay + life * 0.62, 200, { glow: 'none', spin: true, size: [18, 84] });
      after(() => g.remove(), delay + life + 60);
    });
    // 撞完的烟花：两侧、上方接连再炸几朵；三张一起再多两轮、加金星
    const more = three ? glyphs.concat(['✦']) : glyphs;
    const tint2 = (g) => (g === '✦' ? '#c9a96e' : tint(g));
    burst(-120, -50, N(24), more, tint2, hit + 260, 130, { glow: 'none', spin: true, size: [16, 64] });
    burst(125, -40, N(24), more, tint2, hit + 480, 130, { glow: 'none', spin: true, size: [16, 64] });
    burst(0, -90, N(30), more, tint2, hit + 700, 160, { glow: 'gold', spin: true, size: [16, 72] });
    if (three) {
      burst(-90, 70, N(26), more, tint2, hit + 900, 140, { glow: 'none', spin: true, size: [16, 70] });
      if (!GZFX) burst(95, 75, N(26), more, tint2, hit + 1080, 140, { glow: 'none', spin: true, size: [16, 70] });
      burst(0, -10, N(44), more, tint2, hit + 1280, 210, { glow: 'gold', spin: true, size: [18, 86] });
    }
    after(() => {
      actors.forEach((el) => el.remove());
    }, dur);
    // ?gzfx=b：撞上那一下，要是我自己吃到——净分为负整桌一抖 + 边缘淡红，为正边缘淡金（2026-12-12 用户：撞完不再亮净分飞走）
    if (GZFX && w === 0 && fx.netSign) schedule(() => fxEdge(fx.netSign < 0 ? 'bad' : 'good'), hit);
  }
  // 变压器的三叶草（见 DBL）：装上三叶或四叶那份插画；枯黄还是绿由 CSS 按 data-dbl 定
  function dressDbl(el, tone, art) {
    el.dataset.dbl = tone || 'gold';
    el.innerHTML = '<div class="gz-fxart" data-art="' + art + '">' + ART[art] + '</div>';
  }
  /* 吃到变压器：茎先冒出来，叶子从左到右一片片展开（三叶 / 四叶），× 和 2（4）从叶子上长出来。
   * 明出来的一开始就是四叶草、只出现 ×4：先 ×2 再换成 ×4 用户看着像 bug（2026-12-24），别再这么做。时刻都是毫秒，两种一样长 */
  const DBL_T = { stem: 40, leaf: 130, last: 390, ch: 560 };
  function dblGrow(item) {
    const T = DBL_T, lf = item.querySelectorAll('.lf'), four = lf.length === 4;
    const pop = (el, delay, from, dur) => el.animate([{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'scale(1.14) rotate(0deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }],
      { duration: dur, delay, easing: 'cubic-bezier(.3, .7, .4, 1)', fill: 'backwards' });
    pop(item.querySelector('.st'), T.stem, 'scale(0)', 260);
    const step = (T.last - T.leaf) / (lf.length - 1), turn = four ? [70, 35, -35, -70] : [70, 0, -70];
    (four ? [0, 2, 3, 1] : [0, 2, 1]).forEach((k, i) => { pop(lf[k], T.leaf + i * step, 'scale(0) rotate(' + turn[i] + 'deg)', 340); snd('tuck', T.leaf + i * step + 60); });
    item.querySelectorAll('.ch').forEach((c, i) => pop(c, T.ch + i * 90, 'scale(0)', 300));
    const bake = item.querySelector('.gz-bake');   // 垫底的影子是整株的：叶子长齐了再露出来
    if (bake) bake.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: T.last + 200, fill: 'backwards' });
  }
  function playFx(fx, w) {
    if (fx.kind === 'clash') { playClash(fx, w); return; }
    if (fx.kind === 'combo') { playCombo(fx, w); return; }
    const [dx, dy] = FX_DRIFT[w];
    const dblC = DBL && fx.kind === 'doubler';
    const dur = FX_DUR[fx.kind];
    const item = document.createElement('div');
    item.className = 'gz-fxitem kind-' + fx.kind;
    const art = fx.kind === 'pig' || fx.kind === 'sheep' ? ART[fx.kind] : fx.kind === 'slam' ? ART.crown : '';
    const tone = fx.kind === 'doubler' ? DOUBLER_TONE[fx.tone || 'gold'] : null;
    item.innerHTML = (art ? '<div class="gz-fxart">' + art + '</div>' : '') +
      (fx.kind === 'allhearts' ? '<div class="gz-fxheart">' + ART.heart + '<span class="w">' + fx.word + '</span></div>' : '') +
      (fx.kind === 'doubler' ? '<div class="gz-fxcoin" style="--tone:' + tone.ring + ';color:' + tone.ink + '"><span>' + fx.word + '</span></div>' : '') +
      (fx.kind === 'slam' ? '<div class="gz-fxword">大满贯</div>' : '') +
      (fx.sub ? '<div class="gz-fxscore ' + (fx.sub[0] === '−' ? 'neg' : 'pos') + '">' + fx.sub + '</div>' : '');
    if (dblC) dressDbl(item, fx.tone, fx.word === '×4' ? 'dbl4' : 'dbl');
    els.fx.appendChild(item);
    bakeIn(item);
    // 声音跟着动作：猪抖身子时哼两声再刨地、羊一出场就咩、变压器落定时叮、全红大红心跳时怦怦、金冠落下时奏一串
    ({ pig: () => snd('pig', 250), sheep: () => snd('sheep', 120), doubler: () => snd(dblSound(0), dblC ? DBL_T.ch : 180),
      allhearts: () => snd('heartbeat', GZFX ? dur * 0.06 : dur * 0.33), slam: () => snd('slam', dur * 0.13) })[fx.kind]();

    // 最后一段：缩成牌那么大、飞进吃牌区；落地瞬间淡掉，换成真牌翻出来
    // 收尾：特效就地缩小淡出、略朝吃到的人那边飘一点（牌随后再整轮收过去）
    const LAND = [{ transform: FT(dx * 0.3, dy * 0.3, 0.6), opacity: 0 }];
    let frames;
    if (fx.kind === 'pig') {
      // 猪是 ♠Q：四散的全是大大小小、边飞边转的黑桃
      bloom(['♠'], ['#1f1c18', '#3a2420', '#4a3a36', '#7a1e1a'], 180, 190, [16, 82]);
      frames = [
        { transform: FT(0, 0, 0.2), opacity: 0 }, { transform: FT(0, 0, 1.15), opacity: 1, offset: 0.16 }, { transform: FT(0, 0, 1), offset: 0.26 },
        { transform: FT(-9, 0, 1), offset: 0.34 }, { transform: FT(9, 0, 1), offset: 0.42 }, { transform: FT(-6, 0, 1), offset: 0.5 },
        { transform: FT(4, 0, 1), offset: 0.57 }, { transform: FT(0, 0, 1), opacity: 1, offset: 0.66 }, ...LAND
      ];
    } else if (fx.kind === 'sheep') {
      // 羊是 ♦J：四散的是红方块
      bloom(['♦'], ['#b4392c', '#c9473a', '#d65f4f', '#a8322a'], 180, 190, [16, 76]);
      frames = [
        { transform: FT(0, 0, 0.2), opacity: 0 }, { transform: FT(0, 0, 1.12), opacity: 1, offset: 0.16 }, { transform: FT(0, 0, 1), offset: 0.26 },
        { transform: FT(0, -22, 1), offset: 0.36 }, { transform: FT(0, 0, 1), offset: 0.46 }, { transform: FT(0, -13, 1), offset: 0.54 },
        { transform: FT(0, 0, 1), opacity: 1, offset: 0.66 }, ...LAND
      ];
    } else if (dblC) {
      dblGrow(item);
      bloom(['♣'], dblSparks(fx.tone), DBL_T.ch, 170, [16, 72]);
      const o = (ms) => ms / dur;
      frames = [
        { transform: FT(0, 0, 1), opacity: 1 }, { transform: FT(0, 0, 1), offset: o(DBL_T.ch) }, { transform: FT(0, 0, 1.1), offset: o(DBL_T.ch + 150) }, { transform: FT(0, 0, 1), offset: o(DBL_T.ch + 300) },
        { transform: FT(0, 0, 1), opacity: 1, offset: 0.74 }, ...LAND
      ];
    } else if (fx.kind === 'doubler') {
      frames = [
        { transform: FT(0, 0, 2.2), opacity: 0 }, { transform: FT(0, 0, 0.92), opacity: 1, offset: 0.16 }, { transform: FT(0, 0, 1.04), offset: 0.24 },
        { transform: FT(0, 0, 1), opacity: 1, offset: 0.7 }, ...LAND
      ];
      // 变压器是 ♣10：四散的是草花，颜色跟着圆环
      bloom(['♣'], tone.sparks, 120, 160, [16, 66], 0);
    } else if (fx.kind === 'allhearts' && GZFX) {
      // ?gzfx=b：大红心先跳出来「怦、怦」，再放红心烟花（量减半）
      burst(-150, -60, 14, ['♥'], HEART_REDS, 420, 125, { glow: 'red', spin: true, size: [20, 74] });
      burst(150, -50, 14, ['♥'], HEART_REDS, 620, 125, { glow: 'red', spin: true, size: [20, 74] });
      burst(0, -10, 24, ['♥'], HEART_REDS, 860, 180, { glow: 'red', spin: true, size: [20, 78] });
      frames = [
        { transform: FT(0, 0, 0), opacity: 0 },
        { transform: FT(0, 0, 1.2), opacity: 1, offset: 0.08 }, { transform: FT(0, 0, 0.94), offset: 0.14 },
        { transform: FT(0, 0, 1.12), offset: 0.2 }, { transform: FT(0, 0, 1), offset: 0.27 },
        { transform: FT(0, 0, 1), opacity: 1, offset: 0.74 }, ...LAND
      ];
    } else if (fx.kind === 'allhearts') {
      // 只用红心：五朵红心烟花接连炸开，中间一颗大红心「怦、怦」跳两下
      burst(-150, -60, 26, ['♥'], HEART_REDS, 0, 135, { glow: 'red', spin: true, size: [20, 78] });
      burst(150, -50, 26, ['♥'], HEART_REDS, 220, 135, { glow: 'red', spin: true, size: [20, 78] });
      burst(-90, 70, 24, ['♥'], HEART_REDS, 440, 120, { glow: 'red', spin: true, size: [20, 78] });
      burst(100, 75, 24, ['♥'], HEART_REDS, 620, 120, { glow: 'red', spin: true, size: [20, 78] });
      burst(0, -10, 40, ['♥'], HEART_REDS, 820, 190, { glow: 'red', spin: true, size: [20, 78] });
      frames = [
        { transform: FT(0, 0, 0), opacity: 0 }, { transform: FT(0, 0, 0), opacity: 0, offset: 0.26 },
        { transform: FT(0, 0, 1.18), opacity: 1, offset: 0.34 }, { transform: FT(0, 0, 0.94), offset: 0.4 },
        { transform: FT(0, 0, 1.1), offset: 0.46 }, { transform: FT(0, 0, 1), offset: 0.53 },
        { transform: FT(0, 0, 1), opacity: 1, offset: 0.82 }, ...LAND
      ];
    } else {   // slam
      // 大满贯：四种花色混在一起，加几颗金星
      burst(-140, -40, 26, ['♠', '♥', '♦', '♣', '✦'], SUIT_TINT, 250, 140, { spin: true, size: [18, 72] });
      burst(140, -40, 26, ['♣', '♦', '♥', '♠', '✦'], SUIT_TINT, 520, 140, { spin: true, size: [18, 72] });
      burst(0, 20, 36, ['♥', '♠', '♦', '♣', '✦'], SUIT_TINT, 800, 175, { spin: true, size: [18, 82] });
      frames = [
        { transform: FT(0, -120, 1), opacity: 0 }, { transform: FT(0, 6, 1), opacity: 1, offset: 0.14 }, { transform: FT(0, -6, 1), offset: 0.2 },
        { transform: FT(0, 0, 1), offset: 0.26 }, { transform: FT(0, 0, 1), opacity: 1, offset: 0.82 }, ...LAND
      ];
    }
    const holdEnd = frames[frames.length - 2].offset || 0.66;
    if (GZFX) {
      // ?gzfx=b：不在桌心淡掉，缩小飞进吃到的人（×2 飞到他的本局分上），撞上时头像一抖、分数冒出来
      const score = fx.kind === 'doubler' ? seatScore(w) : null;
      frames = frames.slice(0, -1).concat(flyFrames(holdEnd, fxTo(seatAvatar(w)), 0.2));
      const mood = fx.kind === 'pig' ? 'bad' : fx.kind === 'doubler' ? (fx.tone === 'ash' ? 'bad' : fx.tone === 'gold' ? 'good' : '') : 'good';
      schedule(() => {
        if (fx.kind === 'doubler') { fxImpact(w, '', mood); schedule(() => dblStamp(w, score, fx), 160); return; }
        fxImpact(w, fx.sub, mood);
        if (fx.kind === 'allhearts') heartRipple(w);
      }, dur * FLY_HIT);
    }
    animate(item, frames, { duration: dur, fill: 'forwards' });
    // 分数大字在起飞前先淡掉，只让插画飞过去
    const label = item.querySelector('.gz-fxscore');
    if (label) {
      animate(label, [{ opacity: 1 }, { opacity: 1, offset: holdEnd }, { opacity: 0, offset: Math.min(0.95, holdEnd + 0.08) }, { opacity: 0 }], { duration: dur, fill: 'forwards' }, 'ease-out');
    }
    after(() => item.remove(), dur);
  }

  // 变压器这一声用哪个音效：turn = 吃到的人这一轮分数高了（正）/ 低了（负）/ 没变或还没揭晓（0），见 GZDSND
  const dblSound = (turn) => (!GZDSND || turn > 0 ? 'doubler' : turn < 0 ? 'doublerBad' : 'doublerFlat');

  // ?gzfx=b：×2 飞进头像后，本局分一鼓、当场翻倍滚过去（2026-12-12 用户：不要盖章和小印子）；还没分就只落在头像上
  function dblStamp(w, score, fx) {
    if (!score) return;
    snd(dblSound(fx.turn), 0);
    score.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 520, easing: 'cubic-bezier(.3, .8, .4, 1.2)', composite: 'add' });
    if (fx.to != null && +score.dataset.v !== fx.to) {
      snd(fx.to > +score.dataset.v ? 'up' : 'down', 120);
      rollNumber(score, fx.to, 700);
      // 见 GZMID2：分数翻倍会变宽，按翻完的值马上重排（对家第一行放不下时会被挤成单独一行）
      if (GZMID2 && w === 2) { const box = score.closest('.gz-caps'), row = box && box.querySelector('.gz-caps-row'); if (row) capsFlip(row, () => fitFan(box, row, row.querySelector('.gz-fan'))); }
    }
  }

  /* 全红 + 猪 / 羊 / ×2 同一轮：全红放到快收尾时接上猪 / 羊 / ×2（或对撞） */
  const COMBO_GAP = 2300;
  function playCombo(fx, w) {
    playFx(fx.all, w);
    schedule(() => playFx(fx.spec, w), COMBO_GAP);
  }

  // 一朵烟花：n 颗粒子从 (x, y) 炸开，往外飞、再带点下坠淡出
  // 一次「绽放」：主朵 + 一半概率再追一小朵（换个样式、偏开一点），每回都不一样
  function bloom(glyphs, colors, delay, radius, size, y0 = -30) {
    burst(0, y0, 30, glyphs, colors, delay, radius, { glow: 'none', spin: true, size });
    if (Math.random() < 0.5) {
      const side = Math.random() < 0.5 ? -1 : 1;
      burst(side * (60 + Math.random() * 60), -40 + Math.random() * 50, 14, glyphs, colors, delay + 260, radius * 0.6,
        { glow: 'none', spin: true, size: [size[0], size[1] * 0.75] });
    }
  }

  /* opts：glow 'gold' | 'red' | 'none'（中心晕光）；spin 允许旋转；size [最小, 最大] 字号 px。
   * colors 可以是数组（按顺序轮换）或函数 glyph → 颜色。
   * 粒子的姿态：大小拉开（少数很大），大部分接近正放；越大的越正、越稳，只有少数小的会大角度翻飞。
   * 2026-11-22 粒子改画在画布上（引擎 games-fx.js）：原来每粒一个 span + 一段 SVG + 一条动画，三张对撞那一场同步建三百多个元素；
   * 轨迹、大小分布、角度、每段缓动、晕光都照原来的逐项搬过去（GZ_SPARK），调用方式不变 */
  function burst(x, y, n, glyphs, colors, delay, radius, opts) {
    const o = Object.assign({ glow: 'gold', spin: false, size: [15, 28] }, opts);
    snd('pop', delay, n / 44);   // 每朵烟花「嘭」一下，跟着粒子数大小
    const fx = fxOf(els.fx), c = fxOrigin();
    if (o.glow !== 'none') fx.glow(c.x + x, c.y + y, { stops: o.glow === 'red' ? GLOW_RED : GLOW_GOLD, delay });
    const tints = [];
    for (let k = 0; k < n; k++) tints.push(typeof colors === 'function' ? colors(glyphs[k % glyphs.length]) : colors[k % colors.length]);
    // 绽放样式：每次随机一种（一整圈 / 内外两圈 / 螺旋 / 喷泉 / 随意散开），同一种动画每回看起来都不一样
    fx.burst(c.x + x, c.y + y, { n, shapes: glyphs.map(sparkShape), colors: tints, radius, size: o.size, delay, life: 1250, gravity: 40,
      spin: o.spin, pattern: o.pattern, profile: GZ_SPARK });
  }
  // 花色本色：黑桃草花墨黑、红桃方块朱红、星点金色
  const SUIT_TINT = (g) => (g === '♠' || g === '♣' ? '#1f1c18' : g === '♥' || g === '♦' ? '#b4392c' : '#c9a96e');

  // 本机调试：控制台里 __gzDebug.playFx({ kind: 'pig', sub: '下家 −100' }, 1) 单独放一段动画
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__gzDebug = { playFx, ruleCardSvg, copyText, askConfirm, showScores, resetArt: (d, f) => resetArt(d, f), match: () => match, render: () => renderAll(), step: () => step(),
 solveSize: () => { solveSize(); if (match) renderHand(); }, showCoach: (m) => showCoach(m, () => hideCoach()),
 social: () => social,
 parts: () => [...fxLayers].flatMap((l) => {   // 画布粒子此刻的状态（换成视口坐标，逐帧比对用）
   const r = l.getBoundingClientRect(), k = l.offsetWidth ? r.width / l.offsetWidth : 1;
   return l._gfx.peek().map((q) => Object.assign(q, { x: r.left + q.x * k, y: r.top + q.y * k, s: q.s * k }));
 }) };   // __gzDebug.social().play({ kind: 'prop', from: 3, to: 0, prop: 'pig' })

  function reduceMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /* ───── 新手教程：固定一副牌 + 三家「导演」出牌 + 按事件讲解（内容在 gongzhu-tutorial.js） ───── */

  let tut = null;   // { coach, saved: 教程前的那一盘（教完放回去）, firstRun }
  let coachNext = null, coachHideTimer = 0;
  let past = [], pastAt = -1, live = null, backSoon = false;   // 教程「上一步」，见 coachBack
  let said = null;   // 正显示着的那一句（窗口大小变了要照它重排，见 refitCoach）
  /* 教程里久不出牌：呼吸提示一张牌（或已选好时提示「出牌」）。
   * 提示的牌留在原地发金光，不抬起来——抬起来只有一个意思：已经选中（2026-12-22 用户：半抬着以为选好了，一直点「出牌」没反应）。
   * 提示了也要自己点：没点之前「出牌」不亮、点不动——教程也在教操作：先点牌，再点「出牌」（2026-12-22 用户） */
  let idleTimer = 0, suggestCard = -1;
  const IDLE_MS = 8000;

  function armIdle() {
    clearTimeout(idleTimer);
    clearSuggest();
    if (!match.tutorial) return;
    const my = token;
    idleTimer = setTimeout(() => {
      const r = match.round;
      if (my !== token || !r || busy || r.turn !== 0 || coachNext || quizOn()) return;
      if (selected >= 0) { els.play.classList.add('is-suggest'); return; }
      suggestCard = AI.countingPolicy(r, 0);
      renderHand();
    }, IDLE_MS);
  }
  function clearSuggest() {
    els.play.classList.remove('is-suggest');
    if (suggestCard >= 0) { suggestCard = -1; if (match && match.round) renderHand(); }
  }

  /* kind 'adv' = 进阶教程（明牌）：开局四家一起明牌（我点 ♥A 再点「明牌」，三家机器人跟着明），
   * 前几墩照剧本讲（第 4–6 墩只能出指定那张），讲完剩下的牌全部自动快进打完 */
  function startTutorial(firstRun, kind) {
    const adv = kind === 'adv';
    const short = adv || !T.short ? null : GZTEACH ? T.short.c : GZTUT_PV ? T.short[GZTUT_PV.script] : null;   // 预览：另写的剧本（见 GZTEACH / GZTUT_PV）
    const M = adv ? TADV() : short || T;
    // ?gzlearn=b：记下是从哪儿进的教程——单机对局里（菜单 / 明牌小提示）进的，学完回这一盘；从主页进的，学完回主页
    const fromGame = (tut && tut.fromGame) || (!coverOn && !tutFromCover && !!soloBots() && !match.over && !!(match.round || match.last));
    tutFromCover = false;
    clearScene();
    if (social) social.clear();
    stopClock();
    setAutopilot(false);
    hideExposeTip();
    tut = { coach: M.createCoach(), saved: match && !match.tutorial ? match : (tut && tut.saved), firstRun: !!firstRun && neverPlayed(), adv, short, fast: false, introDone: false, exposeTalked: false, fromGame, quiz: null, k: GZTEACH ? (adv ? 'adv2' : 'basic2') : adv ? 'adv' : short ? 'short' : 'basic', s: 0 };
    match = { tutorial: true, adv, rules: M.RULES, totals: [0, 0, 0, 0], roundNo: 1, pigTaker: -1, seed: 0, round: M.createRound(), exposing: adv ? [0] : [], last: null, over: false };
    exposePick = []; ov.held = [];
    exposeWait = adv ? { bots: Promise.resolve(M.EXPOSE) } : null;
    applySoloIdentity();
    selected = -1;
    busy = true;
    els.table.classList.add('is-tutorial');
    past = []; backSoon = false;
    syncTutBar();
    hideCoach();
    tutTrk('start', { fr: !!firstRun, gm: fromGame });
    if (short && short.deal) {   // 先空着桌子说一副牌，再真的发一遍，发完说每人几张
      tut.introDone = true;
      const coach = tut.coach;
      ov.deal = { have: [0, 0, 0, 0], mine: [], skip: false };
      renderAll();
      schedule(() => coachSay(coach.intro, () => {
        const talk = guard(() => coachSay(coach.dealt, step));
        if (DEAL_FX) dealIntro().then(talk);
        else { ov.deal = null; renderAll(); talk(); }
      }), 350);
      return;
    }
    renderAll();
    schedule(step, 500);
  }
  // 换成另一套教程（菜单里的「新手教程 / 明牌教程」），从头开始；对局里进来的，换过去以后学完照样回那一盘
  function switchTut(adv) {
    if (!match || !match.tutorial || !!match.adv === !!adv) return;
    tutTrk('switch');
    startTutorial(!adv && !readJSON(TUT_KEY), adv ? 'adv' : '');
  }
  /* ?gzteach=b：顶栏左边「上一步」「跳过教程」，灰字下划线、不加任何框和底色（2026-12-22 用户看了描边 / 纯文字 / 灰底胶囊 / 圆钮后定的）；换教程走菜单 */
  function syncTutBar() {
    if (!GZTEACH) return;
    if (!els.back) {
      const b = els.back = document.createElement('button');
      b.type = 'button';
      b.id = 'gzTutBack'; b.className = 'gzt-back';
      b.textContent = '上一步';
      b.addEventListener('click', (e) => { e.stopPropagation(); if (e.detail) b.blur(); coachBack(); });   // 点完不留焦点：空格 / 回车接着往下讲，不是又退一步
      $('gzSkipTut').before(b);
    }
    syncBack();
  }
  // 一本线装书的书面：缝线、题签、四张牌（cls = 牌的样子：普通 / 明牌）。外面包 .gzt-pick
  function tutBook(name, cls) {
    const four = [R.HEART_ACE, R.DOUBLER, R.SHEEP, R.PIG];   // 两本同样四张、同样摆法，只差明没明（2026-12-22 用户定的顺序：红桃、加倍、羊、猪）
    return '<svg class="gzt-sew" viewBox="0 0 20 236" preserveAspectRatio="none" aria-hidden="true"><path d="M8 0V236M8 22H20M8 28H20M8 86H20M8 150H20M8 208H20M8 214H20"/></svg><b>' + name + '</b>' +
      '<span class="gzt-fan" aria-hidden="true">' + four.map((c, i) => '<span style="--i:' + (i - 1.5) + '">' + cardHtml(c, cls, true) + '</span>').join('') + '</span>';
  }
  /* ?gzteach=b：主页面点「教程」先选哪一套。图在上、名字在下；两份一样大、不替人推荐（2026-12-22 用户），从头学完的打勾。
   * 2026-12-22 用户嫌原来两张白卡太单薄，三版里挑了两本线装书；书面上不要「教」字印章 */
  function tutPicks() {
    const fin = readJSON(TUT_DONE_KEY) || {};
    const tick = '<i class="gzt-did" aria-label="已学完"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 12.5l3.6 3.6 7.4-8"/></svg></i>';
    const one = (k, name, cls, did) => '<button type="button" class="gzt-pick is-' + k + '" data-pick="' + k + '" aria-label="' + name + '">' + tutBook(name, cls) + (did ? tick : '') + '</button>';
    return '<div class="gzt-picks">' + one('basic', '新手教程', 'gzt-c', fin.basic) + one('adv', '明牌教程', 'is-exposed', fin.adv) + '</div>';
  }
  const tutGo = (k) => { hideCover(); tutFromCover = true; startTutorial(k !== 'adv' && !readJSON(TUT_KEY), k === 'adv' ? 'adv' : ''); };
  function pickTutorial() {
    if (window.GongzhuSet) { window.GongzhuSet.tut({ books: tutPicks(), go: tutGo }); return; }   // 2026-12-24 用户：点「教程」进整页（gongzhu-set-pv.js），两本书立在山坡上；没加载它（?gzset=0）才弹窗
    const html = tutPicks();
    openDialog('<h2>选择教程</h2><button type="button" class="gzr2-x" data-close aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>' + html,
    (d) => {
      d.classList.add('is-tutpick', 'gzr2-closable');
      d.querySelector('[data-close]').addEventListener('click', () => closeDialog());
      d.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { closeDialog(true); tutGo(b.dataset.pick); }));
    });
    els.dialog.tabIndex = -1;
    els.dialog.focus({ preventScroll: true });   // 焦点放在弹窗上，不落在左边那份：否则电脑上它会自己套一圈红框，像是在推荐它（2026-12-22 用户截图）
  }
  /* ?gzteach=b 进阶教程后半：三手牌，自己选明不明（牌面、按钮就是正式明牌那一套），选完马上说对不对、为什么 */
  function quizOn() { return !!(match && match.tutorial && tut && tut.quiz); }
  function quizAsk() {
    match.round = TADV().quizRound(tut.quiz.i);
    match.exposing = [0];
    exposePick = []; ov.held = []; ov.trick = null; selected = -1;
    busy = false;
    snd('deal');
    renderAll();
    showCoach({ text: tut.coach.quizAsk(tut.quiz.i) }, null);
  }
  function quizAnswer(did) {
    if (busy || !match.exposing.length) return;
    busy = true;
    const i = tut.quiz.i, says = tut.coach.quizSay(i, did);
    exposePick = []; match.exposing = [];
    if (did) { R.expose(match.round, 0, TADV().QUIZ[i].card); snd('stamp'); } else snd('pick');
    hideCoach();
    renderAll();
    tutTrk('quiz', { q: i, ok: says[0].ok ? 1 : 0 });
    // 隔一拍再说：看清牌明出来 / 键收起，也免得点「明牌」的这一下同时被当成「点任意处继续」
    schedule(() => coachSay(says, () => {
      tut.quiz.i++;
      if (tut.quiz.i < TADV().QUIZ.length) { quizAsk(); return; }
      tutTrk('done');
      tutLearned();
      // 明牌教程没有结算页，在这里道一句恭喜（戴学士帽的猪）；那颗键和新手教程学完那页一样
      openDialog('<div class="gz-cap-art">' + capPig() + '</div><h2>恭喜你！学完了「明牌教程」</h2>' +
        '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-act="tut-done" data-autofocus>' + tutDoneLabel() + '</button></div>',
      (d) => {
        d.classList.add('is-tut-done', 'is-tutend');
        POP.dress(d, 'sun');
        d.querySelector('[data-act="tut-done"]').addEventListener('click', () => { closeDialog(); endTutorial(); });
      });
    }), 450);
  }
  // 教程漏斗：a = start / step（每段讲解）/ skip / quit / done / leave（教程里切走或关掉页面），s = 讲到第几段，tr = 第几墩
  function tutTrk(a, extra) {
    if (!tut) return;
    trk('tut', Object.assign({ k: tut.k, a, s: tut.s, tr: match && match.round ? match.round.trickNo : -1 }, extra));
  }
  if (window.GongzhuTrack) window.GongzhuTrack.onHide = () => { if (match && match.tutorial) tutTrk('leave'); };

  // 新手教程学完：记下来；第一次学完的人先跟「入门」机器人打。已经打过牌、只是一直没学过教程的人不算：他选好的场次别动（2026-12-26 刁钻测试第十四轮：选着高手场去学一下，回来变成了入门场）
  function finishBasicTutorial() {
    writeJSON(TUT_KEY, 1);
    if (tut && tut.firstRun) { settings.tier = 'easy'; saveSettings(); }
    if (tut) tut.firstRun = false;
  }
  function tutDone(adv) { writeJSON(TUT_DONE_KEY, Object.assign({}, readJSON(TUT_DONE_KEY), { [adv ? 'adv' : 'basic']: 1 })); }
  // 一到「恭喜你」就记上学完了：以前等点了那页上的键才记，看完直接关掉页面的人白学一遍——新手任务不算、明牌不替他打开、下次还问学不学（2026-12-26 刁钻测试第十轮）
  function tutLearned() {
    if (!GZLEARN || !GZTEACH || !tut) return;
    if (tut.adv) writeJSON(ADV_KEY, 1); else finishBasicTutorial();
    tutDone(tut.adv);
    if (GZEXP && tut.adv && !settings.expose) { settings.expose = true; saveSettings(); }
  }
  let tutFromCover = false;   // 主页上点的「新手教程」（hideCover 之后才进 startTutorial，coverOn 已经是 false）
  function endTutorial(skipped) {
    if (skipped) tutTrk('skip');
    if (GZLEARN) { endTutorialB(skipped); return; }
    clearScene();
    clearTimeout(idleTimer);
    suggestCard = -1;
    els.play.classList.remove('is-suggest');
    if (tut && tut.adv) writeJSON(ADV_KEY, 1); else finishBasicTutorial();
    els.table.classList.remove('is-tutorial');
    showFitHint(false);
    hideCoach();
    const back = (tut && tut.saved) || loadSaved();
    tut = null;
    busy = false;
    selected = -1;
    if (back && !back.over && (back.round || back.last)) {
      match = back;
      if (!match.bots) match.bots = drawBots();
      applySoloIdentity();
      renderAll();
      if (match.round) step();
      else showSettlement();
      return;
    }
    newMatch();
    startRound();
  }

  /* ?gzlearn=b（2026-12-09 用户）：教程结束 / 跳过后不再替人直接开一盘（以前会按当前场次直接开局、收门票）。
   *   对局里进的教程：回到那一盘的牌桌（停着），弹窗选「接着打」或「主页面」；
   *   主页进的：回主页。学完的弹一句「开一盘试试」——点了只是打开单机的开局设置单，场次 / 局数 / 门票由他自己定；跳过的直接回主页，不弹 */
  /* 学完教程：一只笑眯眯的猪戴学士帽，帽穗摆、身边金星闪（照暂停页那只打盹猪的画法） */
  function capPig() {
    if (PIG2) return PIG2.cap();
    const n = ++pigSeq;
    const star = (x, y, r, i) => '<path class="gz-cap-star" style="--i:' + i + '" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="#d6b06a"/>';
    // 学士帽压在脑门上、两只角从帽檐两边顶出来；帽穗挂在右边会晃
    const hat = '<g class="gz-cap-hat"><path d="M46 30v12q24 11 48 0V30Z" fill="#2b2722"/><path d="M50 32q20 8 40 0" stroke="#4a4239" stroke-width="2" fill="none"/>' +
      '<path d="M70 9 118 25 70 41 22 25Z" fill="#1f1c18"/><path d="M70 9 118 25 70 29 22 25Z" fill="#3a332b" opacity=".55"/><circle cx="70" cy="25" r="3.2" fill="#c9a96e"/>' +
      '<g class="gz-cap-tassel"><path d="M70 25 108 31V52" stroke="#c9a96e" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M104 50h8l2 12h-12Z" fill="#c9a96e"/></g></g>';
    return '<svg viewBox="0 0 200 170" aria-hidden="true">' +
      '<ellipse cx="100" cy="160" rx="62" ry="7" fill="#1d1b18" opacity=".1"/>' +
      '<g class="gz-cap-pig"><g transform="translate(30 34)">' + pigHead(n, 'happy', hat) + '</g></g>' +
      star(26, 56, 10, 0) + star(176, 96, 8, 1) + star(168, 22, 7, 2) + star(32, 128, 6, 3) + '</svg>';
  }
  // 教程是从单机对局里进的、那一盘还能接着打：给出那一盘
  function tutBack() {
    const m = tut && tut.fromGame && tut.saved;
    return m && !m.over && (m.round || m.last) ? m : null;
  }
  // 主页面上打开单机的开局设置单（场次 / 局数 / 门票由玩家自己定）
  function openSoloSheet() {
    const btn = $('gzCover').querySelector('[data-cover="solo"]');
    if (!(coverUi && coverUi.click('solo', btn))) playSolo(curSolo());
  }
  // 学完教程回到主页面：「单机」键一圈圈泛光，引他去点；点了就停。不直接打开开局单——第一次来的人还不知道自己在哪儿（2026-12-22 用户）
  function inviteSolo() {
    const btn = $('gzCover').querySelector('[data-cover="solo"]');
    btn.classList.add('is-invite');
    btn.addEventListener('click', () => btn.classList.remove('is-invite'), { once: true });
  }
  function endTutorialB(skipped) {
    clearScene();
    clearTimeout(idleTimer);
    suggestCard = -1;
    els.play.classList.remove('is-suggest');
    if (tut && tut.adv) writeJSON(ADV_KEY, 1); else finishBasicTutorial();
    if (GZTEACH && tut && (!skipped || (tut.short && match && match.round && match.round.trickNo >= tut.short.MAX))) tutDone(tut.adv);   // 规则讲完、自己打的时候跳过，也算学过
    if (GZEXP && tut && tut.adv && !skipped && !settings.expose) { settings.expose = true; saveSettings(); }   // ?gzexp=b：学完明牌教程 → 开局单上的明牌替他打开
    els.table.classList.remove('is-tutorial');
    showFitHint(false);
    hideCoach();
    const back = tut && tut.saved, fromGame = !!tutBack();
    tut = null;
    busy = false;
    selected = -1;
    if (fromGame) {
      if (GZTEACH && !skipped) { playSolo(back); return; }   // 点的就是「回到对局」：直接接着打，不再停一页
      match = back;
      if (!match.bots) match.bots = drawBots();
      applySoloIdentity();
      renderAll();
      busy = true;   // 停着，等他选：就是暂停页（打盹猪 + 主页面 / 继续），和对局里暂停一个样
      save();
      showPause();
      return;
    }
    match = back && !back.tutorial ? back : null;   // 主页上那盘没打完的照样留着（主页「单机」上的小黄点）
    showCover();
    if (skipped) return;
    if (GZTEACH) { inviteSolo(); return; }   // 结算页已经说过恭喜，不再弹一张「学会了」
    openDialog('<div class="gz-cap-art">' + capPig() + '</div><h2>学会了</h2>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>' + HOME_IC + '主页面</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="solo" data-autofocus>' + PLAY_IC + '开一盘</button></div>',
    (d) => {
      d.classList.add('is-tut-done');
      POP.dress(d, 'sun');
      d.querySelector('[data-close]').addEventListener('click', () => closeDialog());
      d.querySelector('[data-act="solo"]').addEventListener('click', () => {
        closeDialog();
        openSoloSheet();
      });
    });
  }

  // 教程打到一半回封面：收拾教程的样子，不记「学过了」，原来那一盘留在内存里（封面上点单机接着打）
  function quitTutorial() {
    tutTrk('quit');
    clearScene();
    clearTimeout(idleTimer);
    suggestCard = -1;
    els.play.classList.remove('is-suggest');
    els.table.classList.remove('is-tutorial');
    showFitHint(false);
    hideCoach();
    match = (tut && tut.saved) || null;
    tut = null;
    selected = -1;
  }

  function tutStep() {
    const r = match.round;
    renderSeats();
    if (tut.adv) {
      // 明牌这一步：先讲一段（点继续），再让我点 ♥A、点「明牌」（提示贴在出牌处，不挡操作）
      if (match.exposing.length) {
        if (!tut.introDone) { tut.introDone = true; busy = true; renderHand(); coachSay(tut.coach.intro, tutStep); return; }
        busy = false; renderHand(); showCoach({ text: tut.coach.pick }, null);
        return;
      }
      if (!tut.exposeTalked) { tut.exposeTalked = true; busy = true; renderHand(); coachSay(tut.coach.afterExpose, tutStep); return; }
      // 讲完了：剩下的牌四家（包括我）都自动、快速地打完
      if (r.trickNo >= TADV().SCRIPTED && TADV().QUIZ) { tut.quiz = { i: 0 }; quizAsk(); return; }   // ?gzteach=b：讲完规矩，换三手牌自己选
      if (r.trickNo >= TADV().SCRIPTED && TADV().EARLY) { busy = true; renderHand(); finishShortTutorial(); return; }   // 新剧本：讲完就按吃到的牌结算
      if (r.trickNo >= TADV().SCRIPTED) {
        tut.fast = true;
        hideCoach();
        busy = true;
        renderHand();
        const seat = r.turn;
        schedule(() => commit(seat, AI.countingPolicy(r, seat)), pace().aiMin);
        return;
      }
    }
    if (tut.short) {
      // 压短的剧本：开打前先说一段（乙：猪和羊）；打到收尾点就讲最后一句、按已经吃到的牌出结算
      if (!tut.introDone) { tut.introDone = true; if (tut.coach.intro.length) { busy = true; renderHand(); coachSay(tut.coach.intro, tutStep); return; } }
      if (tut.short.isDone(r)) { busy = true; renderHand(); coachSay(tut.coach.outro(r), finishShortTutorial); return; }
    }
    const mid = tut.coach.mid ? tut.coach.mid(r) : [];   // 牌打到一半停下来讲（每段只讲一次，讲完再回到这里）
    if (mid.length) { busy = true; renderHand(); coachSay(mid, tutStep); return; }
    if (r.turn === 0) {
      busy = false;
      renderHand();
      const h = tut.coach.hint(r);
      if (h) showCoach({ text: h, suit: r.trick.length > 0 }, null);
      armIdle();
      return;
    }
    busy = true;
    renderHand();
    const seat = r.turn;
    const pick = (tut.adv ? TADV() : tut.short || T).director(r, seat);
    schedule(() => commit(seat, pick >= 0 ? pick : AI.countingPolicy(r, seat)), pace().aiMin);   // −1 = 剧本讲完了，剩下的牌照平常打
  }

  // 压短的剧本收尾：剩下的牌不演了，按已经吃到的牌算这一局，出和原来一样的「学会了」结算（去向不变）
  function finishShortTutorial() {
    const r = match.round;
    const scores = R.roundScores(r);
    for (let s = 0; s < 4; s++) match.totals[s] += scores[s];
    match.last = { roundNo: 1, captured: r.captured.map((c) => c.slice()), scores, ctx: R.scoreCtx(r) };
    match.round = null;
    match.over = false;
    settleOnTable(() => { roundEndSound(scores[0]); showSettlement(); });
  }

  // 讲解一段段地说，每段点「继续」；说完回到 done
  function coachSay(msgs, done) {
    if (!msgs.length) { hideCoach(); done(); return; }
    showCoach(msgs[0], () => coachSay(msgs.slice(1), done));
  }

  // 讲解里的 {♠Q} 画成嵌在字里的真牌面（跟手牌完全同一套版式，只是缩小）
  const SUIT_OF_CHAR = { '♠': 0, '♥': 1, '♦': 2, '♣': 3 };
  // 单张、并排不叠的牌：花色在右上（和打到桌上的牌一样）；叠着的（stacked）只露左边一条，花色写在左边点数下面（和手牌一样）。2026-12-22 用户
  function cardHtml(c, cls, stacked) {
    const el = buildCard(c);
    el.classList.add(...[].concat(cls));
    el.classList.toggle('gz-handlike', !!stacked);
    return el.outerHTML;
  }
  function inlineCards(text) {
    return text.replace(/\{([♠♥♦♣])([0-9JQKA]+)\}/g, (_, su, rk) => cardHtml(SUIT_OF_CHAR[su] * 13 + R.RANK_LABELS.indexOf(rk), 'gz-inline'));
  }
  // 一笔由细到粗、尾巴淡出的金色箭杆，箭头是两道弧
  const ARROW = '<div class="gz-rank-arrow"><span>小</span><svg viewBox="0 0 240 16" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><linearGradient id="gzArrowG" x1="0" x2="1"><stop offset="0" stop-color="#c9a96e" stop-opacity="0"/><stop offset=".35" stop-color="#c9a96e" stop-opacity=".7"/><stop offset="1" stop-color="#a8843e"/></linearGradient></defs>' +
    '<path d="M2 8 222 6.4Q228 8 222 9.6Z" fill="url(#gzArrowG)"/><path d="M214 1.5Q224 6 237 8Q224 10 214 14.5Q222 8 214 1.5Z" fill="#a8843e"/></svg><span>大</span></div>';
  // ?gzteach=b（用户 2026-12-22）：「小」「大」放到箭头上面、分在两头，箭头自己占一行——原来「小」字和自己的头像挨得太近
  const ARROW2 = GZTEACH ? '<div class="gzt-arrow">' + ARROW.replace('<div class="gz-rank-arrow"><span>小</span>', '<p><span>小</span><span>大</span></p>').replace('<span>大</span></div>', '') + '</div>' : ARROW;
  // 牌的大小：每种花色各一排真牌 2…A，底下一支从小指到大的箭头
  function rankChart() {
    const rows = [0, 1, 3, 2].map((su) => '<div class="gz-rank-row">' +
      R.RANK_LABELS.map((_, rk) => cardHtml(su * 13 + rk, 'gz-rank-card')).join('') + '</div>').join('');
    return '<div class="gz-ranks">' + rows + ARROW2 + '</div>';
  }

  /* ?gzteach=b（2026-12-22 用户）：讲「这一轮谁最大」时四家的牌留在桌上原位，讲解写在四张牌中间；最大的那张描金边，垫的牌调暗。t = null 收起记号 */
  function keepTable(t) {
    els.center.classList.toggle('is-table', !!t);
    const lead = t && R.suitOf(t.plays[0].card);
    els.slots.forEach((x, s) => {
      const p = t && t.plays.find((q) => q.seat === s);
      x.classList.toggle('gzt-win', !!p && s === t.winner);
      x.classList.toggle('gzt-off', !!p && R.suitOf(p.card) !== lead);
    });
  }
  // 这一轮四家出的牌：按出牌顺序排开，下面写是谁；首出、垫牌、最大的那张各有标记
  function trickRow(t, mark) {
    const lead = R.suitOf(t.plays[0].card);
    return '<div class="gz-trickrow">' + t.plays.map((p, k) => {
      const tag = mark && p.seat === t.winner ? '最大' : k === 0 ? '首出' : R.suitOf(p.card) !== lead ? '垫牌' : '';
      const cls = (mark && p.seat === t.winner ? ' is-win' : '') + (R.suitOf(p.card) !== lead ? ' is-off' : '');
      return '<span class="gz-tr-cell' + cls + '">' + cardHtml(p.card, 'gz-tr-card') +
        '<span class="gz-tr-name">' + (p.seat === 0 ? '你' : NAMES[p.seat]) + '</span><span class="gz-tr-tag">' + tag + '</span></span>';
    }).join('') + '</div>';
  }
  // 红桃扣分：2…A 一排，每张下面写扣几分，底下一支从小到大的箭头
  function heartChart(mul, cls) {   // cls（?gzteach=b）：is-lit-jqk / is-lit-ace 只留 J Q K / A 醒目；is-all 负分原地变成 +200
    const k = mul > 1 ? mul : 1;   // 明了 ♥A：每张下面先写原来的分（划掉），再写翻倍后的
    const cells = R.RANK_LABELS.map((_, rk) => {
      const c = R.HEART * 13 + rk, v = R.heartValue(c, match.rules);
      return '<span class="gz-hc-cell">' + cardHtml(c, 'gz-rank-card') + (k > 1 ? '<span class="gz-num gz-hc-old">' + signed(v) + '</span>' : '') +
        '<span class="gz-num neg"' + (GZTEACH ? ' style="--i:' + rk + '"' : '') + '>' + signed(v * k) + '</span></span>';
    }).join('');
    if (GZTEACH) return '<div class="gz-ranks gzt-hearts ' + (cls || '') + '"><div class="gz-rank-row gz-hc-row">' + cells + '</div>' + (cls === 'is-all' ? '<i class="gzt-line" aria-hidden="true"></i><span class="gz-num gzt-total">+200</span>' : '') + '</div>';
    return '<div class="gz-ranks"><div class="gz-rank-row gz-hc-row">' + cells + '</div>' + ARROW + '</div>';
  }
  // 全红：13 张红桃、每张下面写扣几分；一道黑线从左往右把负分全部划掉，然后浮出一个大大的 +200
  function allHeartsRow() {
    if (GZTEACH) return heartChart(1, 'is-all');
    const cells = R.RANK_LABELS.map((_, rk) => {
      const c = R.HEART * 13 + rk;
      return '<span class="gz-hc-cell">' + cardHtml(c, 'gz-rank-card') + '<span class="gz-num neg">' + signed(R.heartValue(c, match.rules)) + '</span></span>';
    }).join('');
    return '<div class="gz-allhearts"><div class="gz-rank-row gz-hc-row">' + cells + '<span class="gz-strike" aria-hidden="true"></span></div>' +
      '<span class="gz-ah-total gz-num">+200</span></div>';
  }

  /* ?gzlearn=b：13 张一排的示意牌按可用宽度放大。先试不叠（牌宽封顶 rows 越多越小，免得四排太高）；
   * 不叠放不下到封顶，就像竖屏手牌那样叠（最多叠到只露半张），把整排撑满可用宽度 */
  function fitRankRows(coach, rows) {
    const tb = els.table.getBoundingClientRect();
    const box = coach.querySelector('.gz-coach-parts');
    const W = coach.clientWidth - (rows === 1 && box.querySelector('.gz-allhearts') ? 18 : 6);   // 全红那排外面还有一圈金框
    const capH = (tb.height * (rows > 1 ? 0.5 : 0.24)) / rows / 1.43 - 4;   // 高度：四排牌不超过桌高一半，一排不超过约四分之一
    const cap = Math.max(24, Math.min(64, capH));
    const GAP = 3;
    let u, step;
    if (13 * cap + 12 * GAP <= W) { u = cap; step = u + GAP; }
    else { u = Math.max(22, Math.min(cap, W / 7)); step = Math.min(u + GAP, (W - u) / 12); }
    box.querySelectorAll('.gz-rank-card').forEach((el) => el.classList.toggle('gz-handlike', step < u));   // 叠起来了才用手牌那种版式
    coach.style.setProperty('--rk', u.toFixed(1) + 'px');
    coach.style.setProperty('--rks', step.toFixed(1) + 'px');
    coach.style.setProperty('--rkn', Math.max(13, Math.min(17, step * 0.5)).toFixed(1) + 'px');
  }
  /* 算式里叠着的牌、几组牌之间排松一点（2026-12-22 用户：挨得太紧）：每张露出 21px、组间空 18px；一行放不下才一点点收紧，最紧是原来的 14 / 12 */
  function loosenParts(box) {
    const oneRow = () => { const a = box.firstElementChild, b = box.lastElementChild; return b.offsetTop < a.offsetTop + a.offsetHeight; };
    for (const [step, gap] of [[21, 18], [19, 16], [17, 14], [14, 12]]) {
      box.style.setProperty('--ps', step + 'px');
      box.style.gap = gap + 'px';
      if (oneRow()) return;
    }
  }
  /* ?gzteach=b：桌上有牌时讲解让开——up 在中间那颗大花色上面，low 在它下面，table 写在四张牌正中间。
   * 矮屏幕（小手机、微信里有上下两条栏）放不下时：先收掉「教」字印和金线，再把对家、我的那两张牌往上下挪开，还不够才整段缩小——不压头像、手牌、桌上的牌和那颗大花色 */
  function fitCoach(c, msg) {
    c.classList.remove('is-tight');
    ['--cs', 'top', 'width'].forEach((k) => c.style.removeProperty(k));
    const box = els.center.getBoundingClientRect(), sl = els.slots, th = sl[0].offsetHeight, mid = box.height / 2;
    const lo = Math.max(...[...els.seats[2].querySelectorAll('.gz-avatar, .gz-who, .gz-caps > *')].map((x) => x.getBoundingClientRect().bottom)) - box.top + 6, hi = els.hand.getBoundingClientRect().top - box.top - 8;   // 讲解时没有按钮，最多用到对家名字下沿和手牌上沿
    if (msg.suit) spreadTrick(mid - th * 0.56, mid + th * 0.56, lo, hi);   // 亮着的大花色两头别被牌压住
    if (!c.classList.contains('is-say')) {   // 提示：矮屏两行字会碰到那颗大花色，收掉「教」字印
      if (msg.suit && c.offsetTop < mid + th * 0.56) c.classList.add('is-tight');
      if (hintHits(c, box, 1)) c.classList.add('is-tight');
      let k = 1;
      while (k > 0.56 && hintHits(c, box, k)) k -= 0.05;
      if (k < 1) c.style.setProperty('--cs', k.toFixed(2));
      return;
    }
    const tooTall = (room) => c.offsetHeight > room && (c.classList.add('is-tight'), c.offsetHeight > room);
    let room = box.height;
    if (msg.at === 'up') {
      room = mid - th * 0.6 - lo;
    } else if (msg.at === 'low') {
      const y = c.offsetTop;
      room = tooTall(box.height - y) ? hi - y : box.height - y;
    } else if (msg.table) {
      c.style.width = sl[1].offsetLeft - sl[3].offsetLeft - sl[3].offsetWidth - 12 + 'px';
      room = sl[0].offsetTop - sl[2].offsetTop - th - 8;
      if (tooTall(room)) {
        const h = c.offsetHeight / 2 + 4;
        room = spreadTrick(mid - h, mid + h, lo, hi) - 8;
        // 对家那张顶到吃牌区、没挪够时，空当的正中就不在桌子正中了：字跟着挪过去，别压在对家那张牌的下沿上（1366×657 的笔记本，2026-12-26）
        const y = (e) => e.offsetTop + (parseFloat((e.style.translate || '').split(' ')[1]) || 0), at = (y(sl[2]) + th + y(sl[0])) / 2;
        if (Math.abs(at - mid) > 1) c.style.top = at.toFixed(1) + 'px';
      }
    }
    if (msg.ranks && tooTall(room) && room / c.offsetHeight < 0.85) {   // 四排牌要缩得太小才放得下：只摆这一轮的花色那一排，牌大一点
      c.querySelectorAll('.gz-ranks .gz-rank-row').forEach((x, i) => { if (i) x.remove(); });
      fitRankRows(c, 1);
    }
    if (!tooTall(room)) return;
    // 缩小以后两边就空出来了：按缩小的倍数写宽一点，少折几行，不用缩那么小（手机上下分屏，2026-12-27）
    if (!msg.ranks) {
      const w = c.offsetWidth;
      let k = 1;
      do {
        k -= 0.05;
        c.style.width = (w / k).toFixed(1) + 'px';
      } while (k > 0.51 && c.offsetHeight * k > room);
      c.style.setProperty('--cs', k.toFixed(2));
      return;
    }
    c.style.setProperty('--cs', Math.max(0.55, room / c.offsetHeight).toFixed(3));
  }
  // 提示缩到 k 倍时（下沿不动），有没有哪句压到桌上已经出的牌。又窄又矮的窗口（手机上下分屏）里两三行字会盖住左右两家的牌（2026-12-27 刁钻测试第五十五轮）
  function hintHits(c, box, k) {
    const cards = els.slots.filter((x) => x.querySelector('.gz-card')).map((x) => x.getBoundingClientRect());
    const cx = box.left + c.offsetLeft, by = box.top + c.offsetTop + c.offsetHeight;
    return [...c.querySelectorAll('.gzt-cl')].some((x) => {
      const l = cx + (x.offsetLeft - c.offsetWidth / 2) * k, t = by - (c.offsetHeight - x.offsetTop) * k, r = l + x.offsetWidth * k, b = t + x.offsetHeight * k;
      return cards.some((q) => Math.min(r, q.right) - Math.max(l, q.left) > 3 && Math.min(b, q.bottom) - Math.max(t, q.top) > 3);
    });
  }
  // 把桌上对家（上）、我（下）那两张牌挪开，中间空出 top～bot；够空就不动。返回两张牌之间实际的空当。不带参数 = 归位（下一轮第一张落桌时）
  function spreadTrick(top, bot, lo, hi) {
    const a = els.slots[2], b = els.slots[0], th = b.offsetHeight;
    const up = top == null ? 0 : Math.max(Math.min(0, top - a.offsetTop - th), Math.min(0, lo - a.offsetTop));
    const dn = top == null ? 0 : Math.min(Math.max(0, bot - b.offsetTop), Math.max(0, hi - b.offsetTop - th));
    a.style.translate = up ? '0 ' + up.toFixed(1) + 'px' : '';
    b.style.translate = dn ? '0 ' + dn.toFixed(1) + 'px' : '';
    return b.offsetTop + dn - a.offsetTop - th - up;
  }
  // 平板转屏、拉窗口、手机地址栏收起：字的大小和让开的位置都是按原来的桌子量的，不重排就压在牌上或伸出屏幕（2026-12-26 刁钻测试第六轮）
  function refitCoach() {
    if (!GZTEACH || !said || !match || !match.tutorial || !els.coach.classList.contains('on') || (said.next && !coachNext)) return;
    spreadTrick();
    showCoach(said.msg, said.next, true);
  }
  function showCoach(msg, onNext, again) {   // again：上一步翻回来的、翻完回到原处的，不重复记
    if (match && match.tutorial && tut && !again) {
      tut.s++; tutTrk('step');
      live = { msg, next: onNext };
      if (GZTEACH && onNext) past.push(Object.assign({ msg }, tableNow()));
    }
    if (TUT_BIG) { els.coach.classList.remove('is-wide'); els.coach.style.removeProperty('--rk'); els.coach.style.removeProperty('--rks'); if (GZTEACH) els.coach.style.removeProperty('width'); }
    const c = els.coach;
    // ?gzteach=b：只在标点处换行，不把一个词拆到两行（「反 / 而」）；台词里的 \n 一定换行
    c.querySelector('.gz-coach-text').innerHTML = GZTEACH ? msg.text.match(/[^，。！？：]+[，。！？：]*/g).map((x) => (x[0] === '\n' ? '<br>' : '') + '<span class="gzt-cl">' + textSuits(inlineCards(x.trim())) + '</span>').join('') : textSuits(inlineCards(msg.text));
    const parts = c.querySelector('.gz-coach-parts');
    parts.style.gap = '';
    parts.innerHTML = msg.ranks ? rankChart() : msg.trick && !msg.table ? trickRow(msg.trick, msg.mark) : msg.heartChart ? heartChart(msg.heartChart, msg.lit ? 'is-lit-' + msg.lit : '') : msg.allHearts ? allHeartsRow() : '';
    // 进阶教程（?gzlearn=b）：明牌的效果——明牌样子的那张牌，下面写现在的分，再下面写不明时的分（划掉）
    if (msg.exp) {
      const el = buildCard(msg.exp.card);
      el.classList.add('is-exposed');
      const cell = document.createElement('span');
      cell.className = 'gz-exp-cell';
      cell.innerHTML = el.outerHTML + '<span class="gz-num gz-exp-now ' + (msg.exp.tone || '') + '">' + msg.exp.now + '</span><span class="gz-num gz-exp-was">' + msg.exp.was + '</span>';
      parts.appendChild(cell);
    }
    if (msg.show) {   // ?gzteach=b：摆一排牌（mark 那张画成明牌样子）
      const row = document.createElement('div');
      row.className = 'gzt-show' + (msg.show.length > 5 ? ' is-many' : '');
      row.innerHTML = msg.show.map((x) => cardHtml(x, x === msg.mark ? 'is-exposed' : 'gzt-sc', msg.show.length > 5)).join('');
      parts.appendChild(row);
    }
    for (const w of msg.worths || (msg.worth ? [msg.worth] : [])) {   // 一张牌 + 值多少分（划掉的是不明时的）；进阶教程里画成明牌样子
      const el = buildCard(w.card);
      if (match.adv) el.classList.add('is-exposed');
      const cell = document.createElement('span');
      cell.className = 'gz-exp-cell' + (msg.worths ? ' is-four' : '');
      cell.innerHTML = el.outerHTML + '<span class="gz-num gz-exp-now ' + (w.tone || '') + '">' + w.now + '</span>' +
        (w.was ? '<span class="gz-num gz-exp-was">' + w.was + '</span>' : '') + (w.note ? '<span class="gzt-note">' + w.note + '</span>' : '');
      parts.appendChild(cell);
    }
    if (msg.parts) {
      let sum = 0;
      for (const p of msg.parts) {
        sum += p.value;
        const cell = document.createElement('span');
        cell.className = 'gz-part';
        const pile = document.createElement('span');   // cards：几张叠成一摞，下面只写一个小计
        pile.className = 'gz-part-pile';
        const cs = p.cards || [p.card];
        for (const x of cs) { const m = buildCard(x); m.classList.toggle('gz-handlike', cs.length > 1); if (GZTEACH && match.adv && R.EXPOSABLE.includes(x)) m.classList.add('is-exposed'); pile.appendChild(m); }
        const v = document.createElement('span');
        v.className = 'gz-num ' + (p.tone || 'neg');
        v.textContent = p.label || signed(p.value);   // label：直接写好的（「×2」），不参加连加
        cell.append(pile, v);
        parts.appendChild(cell);
      }
      if (msg.sum !== null) {   // null：只有一张牌，牌底下那个数就是答案，不再写「= −11」
        const eq = document.createElement('span');
        eq.className = 'gz-part-sum gz-num ' + (msg.sum && msg.sum[0] === '+' ? 'pos' : 'neg');
        eq.textContent = '= ' + (msg.sum || signed(sum));
        parts.appendChild(eq);
      }
    }
    focusCaps(msg.focus === undefined ? -1 : msg.focus);
    // 说（等点继续）居中大字；提示（等我出牌）落在我出牌的位置
    coachNext = onNext || null;
    c.classList.toggle('is-say', !!onNext);
    c.classList.toggle('is-hint', !onNext);
    c.classList.toggle('is-up', msg.at === 'up');     // ?gzteach=b：桌上有牌时讲解让开（见 gongzhu-guide.css）
    c.classList.toggle('is-low', msg.at === 'low');
    c.classList.toggle('is-ring', !!msg.table);
    c.classList.toggle('is-hearts', GZTEACH && !!(msg.heartChart || msg.allHearts));   // 红桃那几步：字里嵌的牌不许把行撑高，底下那排牌才不会挪
    keepTable(msg.table ? msg.trick : null);
    if (GZTEACH) leadHot(!!msg.suit);
    c.classList.remove('pulse');
    clearTimeout(coachHideTimer);
    if (c.hidden) { c.hidden = false; void c.offsetWidth; }
    if (TUT_BIG && (msg.ranks || msg.heartChart || msg.allHearts)) { c.classList.add('is-wide'); fitRankRows(c, msg.ranks ? 4 : 1); }
    if (GZTEACH && msg.parts) loosenParts(parts);
    if (GZTEACH) { syncBack(); fitCoach(c, msg); }
    said = { msg, next: onNext };
    c.classList.add('on');
    if (backSoon && !again) { backSoon = false; Promise.resolve().then(coachBack); }   // 等这一步停稳（轮到谁、能不能出都定好）再退
  }
  /* 讲到吃牌区时把那一家的吃牌区点亮：等它自己静下来，再整排轻轻鼓一下、描一圈金边。
   * 原来话一出来就同时放：牌刚落下、分数正放大着往上数，整排又在一帧里跳到 1.45 倍再缩回来，三样叠在一起，看着一跳一跳的（2026-12-22 用户） */
  let focusSeat = -1, focusT = 0, focusPop = null;
  function focusCaps(k) {
    parkFocusPop();
    if (k === focusSeat) return;   // 接着讲同一家：不再鼓第二遍
    clearTimeout(focusT);
    focusSeat = k;
    els.seats.forEach((seat) => seat.querySelector('.gz-caps').classList.remove('is-focus'));
    if (k < 0) return;
    const caps = els.seats[k].querySelector('.gz-caps'), my = token, t0 = performance.now();
    const go = () => {
      if (my !== token || focusSeat !== k) return;
      const row = caps.querySelector('.gz-caps-row');
      if (!row) return;
      const busyRow = row.querySelector('.is-rolling, .incoming') || (row.getAnimations ? row.getAnimations({ subtree: true }) : []).some((a) => a.playState === 'running');
      if (busyRow && performance.now() - t0 < 2500) { focusT = setTimeout(go, 60); return; }
      caps.classList.add('is-focus');
      if (reduceMotion()) return;
      focusPop = row.animate([{ transform: 'scale(1)', easing: 'cubic-bezier(.3, 0, .3, 1)' }, { transform: 'scale(1.18)', offset: 0.42, easing: 'cubic-bezier(.4, 0, .3, 1)' }, { transform: 'scale(1)' }], { duration: 560 });
    };
    go();
  }
  // 正鼓着就点了继续：这一下里要量牌的位置（排版、滑动都靠量），先按没放大的样子量，量完从刚才那里接着放
  function parkFocusPop() {
    const a = focusPop;
    if (!a || a.playState !== 'running') return;
    const at = a.currentTime;
    a.currentTime = 0;
    Promise.resolve().then(() => { if (a.playState === 'running') a.currentTime = at; });
  }
  function hideCoach() {
    coachNext = null;
    live = null; pastAt = -1;
    if (GZTEACH) syncBack();
    focusCaps(-1);
    const c = els.coach;
    keepTable(null);
    leadHot(false);
    c.classList.remove('on');
    clearTimeout(coachHideTimer);
    coachHideTimer = setTimeout(() => { if (!c.classList.contains('on')) c.hidden = true; }, 240);
  }
  // 点任意处 / 空格 / 回车：往下讲
  function coachAdvance() {
    const f = coachNext;
    if (!f) return false;
    coachNext = null;
    f();
    return true;
  }

  /* ?gzteach=b：讲解能回上一步（2026-12-22 用户问要不要支持）。只往回翻讲过的话，牌局不退：出过的牌收不回来，正式对局也没有悔牌。
   * 「上一步」固定在顶栏左边（syncTutBar），连着点几下都点得中（跟着字走的话，第二下会落空、变成「点任意处继续」）。
   * 讲过的每一句连同当时桌上的牌都记在 past 里；翻回去时桌上摆回当时那几张，点任意处一句句走回来，走完接着原来停的那一步 */
  const tableNow = () => ({ plays: tablePlays().slice(), review: els.center.classList.contains('is-review') });
  function setTable(t) {
    els.center.classList.toggle('is-review', t.review);
    renderTrick(t.plays);
  }
  const backTo = () => (!live ? -1 : pastAt >= 0 ? pastAt - 1 : past.length - (live.next ? 2 : 1));
  function coachBack() {
    if (!live) { backSoon = past.length > 0; return; }
    const n = backTo();
    if (n < 0) return;
    if (pastAt < 0) {
      Object.assign(live, tableNow(), { busy });
      clearTimeout(idleTimer);
      clearSuggest();
      busy = true;   // 翻看的时候不能出牌
      if (!live.busy) renderHand();
    }
    pastAt = n;
    showPast();
  }
  function showPast() {
    setTable(past[pastAt]);
    showCoach(past[pastAt].msg, coachForth, true);
  }
  function coachForth() {
    const l = live;
    if (++pastAt < past.length - (l.next ? 1 : 0)) { showPast(); return; }
    pastAt = -1;
    setTable(l);
    busy = l.busy;
    if (!busy) renderHand();
    showCoach(l.msg, l.next, true);
    if (!busy && !quizOn() && !match.exposing.length) armIdle();
  }
  // 退得动才亮。牌正在走的那一会儿也照样亮着（不然每出一墩灰一下），点了记着，等下一次停下来再退
  function syncBack() {
    if (els.back) els.back.disabled = !(live ? backTo() >= 0 : past.length);
  }

  /* ───── 实战引导（预览中，GZTUT_PV 开着才有；2026-11-22 对照百变小咪审查 D5） ─────
   * 新手教程不再讲的东西，实战里第一次碰到时讲一句，每样只讲一次（记在 gz.guide.v1）：
   *   手里第一次有猪 / 羊 / 变压器；第一次轮到我可以明牌（替掉旧的「第一次碰到明牌？」小提示）；第一次有别家明牌；
   *   第一次有红桃被收走；第一次有人红桃快收齐（全红的苗头）；第一次看结算表。
   * 不打断牌局：只盖一层、不拦操作（点哪儿都照常生效，顺带算看过）；桌上一有事要我表态（明牌、弹窗）就自己收起、不算看过，下次安静时再讲。
   * 两种呈现（?gztut=…,guide-a|guide-b）：甲 桌子中间把那张牌放大亮一下配一句；乙 就在手牌 / 明牌 / 吃牌区原位发金光，旁边一个小气泡。 */
  function guideLoad() {
    if (guideSet) return guideSet;
    let raw = null;
    try { raw = localStorage.getItem(GUIDE_KEY); } catch (_) { /* 无痕 */ }
    try { guideSet = new Set(raw ? JSON.parse(raw) : []); } catch (_) { guideSet = new Set(); }
    return guideSet;
  }
  const guideSeen = (k) => guideLoad().has(k);
  function guideMark(k) { guideLoad().add(k); try { localStorage.setItem(GUIDE_KEY, JSON.stringify([...guideSet])); } catch (_) { /* 无痕 */ } }
  const whoCn = (s) => (s === 0 ? '你' : NAMES[s]);

  // 现在该讲哪一样：{ key, text, cards, at: 'hand' | 'shown' | 'caps' | 'settle', seat }
  function guideNext() {
    const r = match.round;
    if (!r) return null;
    const hand = r.hands[0];
    if (match.exposing.length) {
      const mine = R.EXPOSABLE.filter((c) => hand.includes(c));
      if (match.exposing.includes(0) && mine.length && !guideSeen('expose-me')) return { key: 'expose-me', at: 'hand', cards: mine, text: '开打前可以把' + (mine.length > 1 ? '这几张' : '它') + '明出来：大家都看得见，效果翻倍。不想明就点「不明牌」。' };
      return null;
    }
    const other = r.exposed.find(([c, o]) => o !== 0 && r.hands[o].includes(c));
    if (other && !guideSeen('exposed')) {
      const c = other[0];
      const eff = c === R.PIG ? '谁收下猪 −200' : c === R.SHEEP ? '谁收下羊 +200' : c === R.DOUBLER ? '谁收下它，这一局的分 ×4' : '这一局红桃的扣分全部翻倍';
      return { key: 'exposed', at: 'shown', seat: other[1], cards: [c], text: NAMES[other[1]] + '明了这张牌：' + eff + '。' };
    }
    // 我明出来的牌这一轮出不了（那门花色第一次被领出）：讲一句，免得以为卡住了（2026-12-10）
    if (r.turn === 0 && r.trick.length && !guideSeen('exp-lock')) {
      const lead = R.leadSuitOf(r), legal = R.legalFor(r, 0);
      const lock = r.exposed.find(([c, o]) => o === 0 && hand.includes(c) && R.suitOf(c) === lead && !legal.includes(c));
      if (lock) return { key: 'exp-lock', at: 'hand', cards: [lock[0]], text: '明出来的牌，在它那门花色第一次被领出的这一轮不能出；只剩它一张时除外。' };
    }
    const ONE = [['pig', R.PIG, '猪：谁收下它 −100。能躲就躲，没这门花色时可以把它垫出去。'], ['sheep', R.SHEEP, '羊：谁收下它 +100。'],
      ['dbl', R.DOUBLER, '变压器：谁收下它，这一局的分翻倍——好的更好，坏的更坏。']];
    for (const [k, c, t] of ONE) if (hand.includes(c) && !guideSeen(k)) return { key: k, at: 'hand', cards: [c], text: t };
    const hs = r.captured.map((cs) => cs.filter(R.isHeart).sort((a, b) => R.rankOf(b) - R.rankOf(a)));
    const has = [0, 1, 2, 3].filter((s) => hs[s].length);
    if (has.length && !guideSeen('hearts')) {
      const flat = R.heartValue(R.HEART * 13 + 12, match.rules) === R.heartValue(R.HEART * 13, match.rules);
      return { key: 'hearts', at: 'caps', seat: has[0], cards: hs[has[0]].slice(0, 1), text: '红桃都扣分' + (flat ? '' : '，牌越大扣得越多') + '。' };
    }
    if (has.length === 1 && hs[has[0]].length >= 8 && !guideSeen('allred')) {
      const all = R.scoreCaptured(Array.from({ length: 13 }, (_, i) => R.HEART * 13 + i), R.scoreCtx(r)).heartScore;
      if (all > 0) return { key: 'allred', at: 'caps', seat: has[0], cards: hs[has[0]].slice(0, 3), text: whoCn(has[0]) + '已经收了 ' + hs[has[0]].length + ' 张红桃。收齐 13 张，红桃反而一共 +' + all + '，叫「全红」。' };
    }
    return null;
  }
  // 桌上安静时看看有没有要讲的（step 里每一手调一次）；到了要我表态的时候（明牌）先把别的收起来
  function guideCheck() {
    if (!GZTUT_PV || !match || match.tutorial || match.online || match.demo || match.lobby || AUTO || ov.deal) return;
    const item = guideNext();
    if (guideCur && match.exposing.length && guideCur.key !== 'expose-me') guideHide(false);
    if (guideCur || !els.mask.hidden || !item) return;
    if (els.center.classList.contains('is-fxing')) return;   // 桌心正放吃猪 / 吃羊的印章，别抢镜（放完 setFxing 会再叫一次）
    guideShow(item);
  }
  function guideTargets(g) {
    if (g.at === 'hand') return [...els.hand.querySelectorAll('.gz-card')].filter((x) => g.cards.includes(+x.dataset.card));
    if (g.at === 'shown') return [...els.seats[g.seat].querySelectorAll('.gz-shown .gz-card')].filter((x) => g.cards.includes(+x.dataset.card));
    if (g.at === 'caps') return [els.seats[g.seat].querySelector('.gz-caps')].filter(Boolean);
    if (g.at === 'settle') {   // 指着一行吃到了分牌的（先看自己那行）
      const rows = [...els.dialog.querySelectorAll('.gz-res-row[data-seat]')];
      const row = rows.find((x) => x.classList.contains('me') && x.querySelector('.gz-res-caps .gz-card')) || rows.find((x) => x.querySelector('.gz-res-caps .gz-card')) || rows[0];
      return row ? [row] : [];
    }
    return [];
  }
  function guideShow(item) {
    const ver = GZTUT_PV.guide;
    const el = document.createElement('div');
    el.className = 'gz-guide is-' + ver + (item.at === 'settle' ? ' on-dialog' : '');
    el.setAttribute('aria-live', 'polite');
    const cards = (item.cards || []).map((c) => cardHtml(c, 'gz-guide-card')).join('');
    el.innerHTML = ver === 'a'
      ? (cards ? '<div class="gz-guide-cards">' + cards + '</div>' : '') + '<p>' + textSuits(item.text) + '</p>'
      : '<p>' + textSuits(item.text) + '</p><i class="gz-guide-tail" aria-hidden="true"></i>';
    els.app.appendChild(el);
    guideCur = Object.assign({ el, glow: [] }, item);
    snd('bubble');
    guidePlace();
    // 手牌 / 座位会整块重画：重画后把金光和气泡位置补回来
    guideCur.mo = new MutationObserver(() => guidePlace());
    [els.hand, ...els.seats].forEach((x) => guideCur.mo.observe(x, { childList: true, subtree: true }));
  }
  function guidePlace() {
    const g = guideCur;
    if (!g) return;
    const tg = guideTargets(g);
    g.glow.forEach((x) => { if (!tg.includes(x)) x.classList.remove('gz-guide-glow'); });
    tg.forEach((x) => x.classList.add('gz-guide-glow'));
    g.glow = tg;
    const el = g.el, W = window.innerWidth, H = window.innerHeight;
    if (el.classList.contains('is-a')) {
      // 甲：桌子正中；结算时浮在结算框上沿外面（不挡住要讲的那几行），上面放不下就压住框的顶边
      const box = (g.at === 'settle' ? els.dialog : els.center).getBoundingClientRect();
      el.style.left = (box.left + box.width / 2) + 'px';
      el.style.top = (g.at === 'settle' ? Math.max(8 + el.offsetHeight / 2, box.top - 10 - el.offsetHeight / 2) : box.top + box.height / 2) + 'px';
      return;
    }
    // 乙：贴着发光的那几样，放在上方（放不下就放下方），左右夹在屏幕里
    if (!tg.length) { el.style.left = W / 2 + 'px'; el.style.top = H / 2 + 'px'; return; }
    const rs = tg.map((x) => x.getBoundingClientRect());
    const L = Math.min(...rs.map((q) => q.left)), R2 = Math.max(...rs.map((q) => q.right));
    let T2 = Math.min(...rs.map((q) => q.top));
    const B2 = Math.max(...rs.map((q) => q.bottom));
    // 手牌：气泡放到出牌 / 明牌那排键的上面，别挡住键
    const band = g.at === 'hand' && els.play.closest('.gz-band');
    if (band) { const bb = band.getBoundingClientRect(); if (bb.height) T2 = Math.min(T2, bb.top); }
    const bw = el.offsetWidth, bh = el.offsetHeight, cx = (L + R2) / 2;
    const up = T2 - bh - 14 > 8 && (T2 + B2) / 2 > H * 0.4;   // 上半屏的（别家的明牌、吃牌区）气泡放下面，不挡头像
    const x = Math.max(8 + bw / 2, Math.min(W - 8 - bw / 2, cx));
    el.style.left = x + 'px';
    el.style.top = (up ? T2 - 12 - bh / 2 : B2 + 12 + bh / 2) + 'px';
    el.classList.toggle('is-below', !up);
    el.style.setProperty('--tail', Math.max(14, Math.min(bw - 14, cx - (x - bw / 2))) + 'px');
  }
  // seen：点过（看过了）才记下；被要我表态的事挤掉的不记，下次安静时再讲
  function guideHide(seen) {
    const g = guideCur;
    if (!g) return;
    guideCur = null;
    if (g.mo) g.mo.disconnect();
    g.glow.forEach((x) => x.classList.remove('gz-guide-glow'));
    if (seen) guideMark(g.key);
    g.el.classList.add('is-out');
    setTimeout(() => g.el.remove(), 220);
  }
  // 点任意处：照常生效（选牌、出牌、按钮都不拦），引导顺带收起、算看过
  document.addEventListener('pointerdown', () => { if (guideCur) guideHide(true); }, true);
  document.addEventListener('keydown', (e) => { if (guideCur && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) guideHide(true); }, true);
  window.addEventListener('resize', () => guidePlace());

  /* ───── 第一次点「单机」：先问要不要学教程（2026-12-23 用户看过预览同意上线） ─────
   * 教程入口收在左上角菜单里，第一次来的人在主页面看不到。没学过、也没打过一局的人点「单机」时问一次：
   * 「学习教程」进新手教程；「我会玩」照常打开开局单。问过就不再问；点弹窗外面不关，主键晃一下（同别的二选一弹窗）。
   * ?gzfirst=0 = 不问；?gzfirst=b = 谁点都问、每次都问（看样子用） */
  const GZFIRST = new URLSearchParams(location.search).get('gzfirst');
  // 打过一局就算会玩：战绩里有打完的 / 折叠掉的 / 放弃的盘，或正打着的那盘记了至少一局（格式见 gongzhu-stats.js）
  function playedAny() {
    const st = readJSON('gz.stats.v1');
    if (!st) return false;
    const live = st.live || {};
    if (st.cum && st.cum.r) return true;   // 组队打过的局也算（不进 games）
    return !!((st.games && st.games.length) || st.fold || st.abandoned || [live.solo, live.net].some((l) => l && l.r && Object.keys(l.r).length));
  }
  const neverPlayed = () => !playedAny() && !(match && !match.tutorial) && !(tut && tut.saved) && !loadSaved(false) && !loadSaved(true);
  function firstTime() {
    return !readJSON(FIRST_KEY) && !readJSON(TUT_KEY) && !readJSON(ADV_KEY) && !loadSaved() && !(match && !match.tutorial) && !playedAny();
  }
  function firstAsk(btn) {
    if (GZFIRST === '0' || (GZFIRST !== 'b' && !firstTime())) return false;
    trk('tut', { k: 'first', a: 'show' });
    const done = (a) => { trk('tut', { k: 'first', a }); if (GZFIRST !== 'b') writeJSON(FIRST_KEY, 1); closeDialog(); };
    openDialog('<div class="gzt-first-art" aria-hidden="true"><span class="gzt-pick is-basic">' + tutBook('新手教程', 'gzt-c') + '</span></div><h2>第一次玩「拱猪」？</h2>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-act="play">我会玩</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="learn" data-autofocus>学习教程</button></div>',
    (d) => {
      d.classList.add('is-first');
      POP.dress(d, 'day');
      d.querySelector('[data-act="play"]').addEventListener('click', () => { done('play'); if (!(coverUi && coverUi.click('solo', btn))) playSolo(curSolo()); });
      d.querySelector('[data-act="learn"]').addEventListener('click', () => { done('learn'); hideCover(); tutFromCover = true; startTutorial(!readJSON(TUT_KEY)); });
    });
    return true;
  }

  /* ───── 联机 ─────
   * 服务器说了算（backends/urge/api/gongzhu.js）：发牌、校验、机器人、超时代打都在服务器上。
   * 这边只做三件事：长轮询拿房间视图；把视图里的事件日志（发牌 / 亮牌 / 出牌 / 收牌 / 结算）按顺序播成和单机一样的动画；
   * 把我的操作（出牌 / 亮牌 / 下一局 / 大厅设置）发出去。
   * 座位换算：服务器座位 0..3 → 我这边的位置（我永远在下方 0，下家 1、对家 2、上家 3）。
   * 别家的手牌只知道张数：镜像局面里用 HIDDEN 占位，亮出的牌按真牌放进去；轮到他出某张时把一个占位换成那张再交给规则引擎。
   * 播完事件后和快照对一遍（手牌 / 轮到谁 / 第几轮），对不上就按快照直接重画——断线、漏消息都靠这个自愈。 */

  const NET = window.GongzhuNet || null;
  let online = null;   // { code, token, st, mySeat, applied, queue, pending, idle, inGame, readySent, skew, stopped }

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]); }
  const srv = (l) => (l + online.mySeat) % 4;
  const loc = (s) => (s - online.mySeat + 4) % 4;
  const rot = (arr) => [0, 1, 2, 3].map((l) => arr[srv(l)]);
  function playerAt(s) { return online && online.st ? online.st.players.find((p) => p.seat === s) || null : null; }
  function isHost() { return !!(online && online.st && online.st.hostId === online.st.me); }
  function onlineAuto() { const g = online && online.st && online.st.game; return !!(g && !online.watching && g.auto[online.mySeat]); }
  /* 观战：没有座位，牌桌固定从 0 号座看过去（mySeat 记成 0 只为了转座位方向）；看不到任何手牌、不能出牌 */
  function watching() { return !!(online && online.watching && match && match.online); }
  // 我有没有打开「观战能看我的牌」（默认不给看）
  function meRevealing() { const st = online && online.st; const me = st && st.players.find((p) => p.id === st.me); return !!(me && me.showHand); }
  /* 头像：联机里每人有服务器分的矢量头像（见 gongzhu-avatars.js），记作 'svg:<编号>'；
   * 单机的「我 / 上 / 对 / 下」、老房间没头像的人仍是一个字 */
  function avatarOf(p) {
    if (!p) return '+';
    if (p.avatar && window.GongzhuAvatars && GongzhuAvatars.byId[p.avatar]) return 'svg:' + p.avatar;
    return [...String(p.nick)][0] || '?';
  }
  // 这一刻桌上另外几家里有几位真人（不算机器人、不算已离开的；托管着的真人照算）——每日任务「和好友联机」用
  function onlineFriends() {
    try { return [1, 2, 3].filter((l) => { const p = playerAt(srv(l)); return p && !p.isAi && !p.left; }).length; } catch (_) { return 0; }
  }
  function seatIsBot(l) {
    const p = playerAt(srv(l));
    const g = online.st.game;
    return !p || p.isAi || p.left || !!(g && g.auto[srv(l)]);
  }

  /* 提示弹窗（?gztip=0 回一行文字条）：toast(那句话) 照旧叫，这里按那句话换成标题 + 最多一句说明 + 图。
   * 每条 = [认哪句话, 图, 标题, 说明, 自己收]；标题 / 说明里的 $1 = 名字。表里没有的就拿原话当标题。
   * 自己收 = 我刚点的操作的回执（屏蔽、禁言），1.8 秒后收；其余等点「知道了」（点框外也行） */
  const NOTICES = [
    [/^开局没有回音/, 'net', '网络不可用', '请重新点击「开始」'],
    [/^(网络出了点问题|网络不太稳|连不上服务器|房间有点忙)/, 'net', '网络不可用', '请稍后再试'],
    [/^(操作太快了|慢一点)/, 'clock', '操作过于频繁', '请稍后再试'],
    [/^操作未成功/, 'clock', '操作未成功', '请稍后再试'],
    [/^现在开的房间太多了/, 'clock', '暂时无法创建房间', '请稍后再试'],
    [/^房间满了/, 'eye', '房间已满', '已进入观战'],
    [/^你离开太久/, 'eye', '座位已让出', '已进入观战'],
    [/^这一局还在打，先观战/, 'eye', '本局正在进行', '已进入观战'],
    [/^房主请你离开了房间，/, 'clock', '暂时无法入座', '房主刚刚请你离开了房间'],
    [/^房主请你离开了房间/, 'leave', '房主请你离开了房间'],
    [/^你已经不在这个房间里/, 'leave', '你已离开房间'],
    [/^(房间已经解散了|那个房间已经散了|那一盘已经散了|房间 \d+ 已经散了|房间不存在)/, 'leave', '房间已解散'],
    [/^(那一盘已经打完了|这一盘已经结束了)/, 'end', '本盘已结束'],
    [/^游戏已经开始了/, 'clock', '牌局已经开始'],
    [/^房间链接不完整/, 'say', '房间链接不完整', '请让好友重新发送'],
    [/^这一局还在打/, 'clock', '本局正在进行', '本局结束后可以入座'],
    [/^房间已满/, 'eye', '房间已满', '请换一个房间'],
    [/^座位已满/, 'eye', '座位已满'],
    [/^观战的人太多了/, 'eye', '观战人数已满', '请稍后再试'],
    [/^这个昵称房间里已经有人用了/, 'say', '名字已被使用', '请换一个名字'],
    [/^昵称最多/, 'say', '名字不符合要求', '最多 6 个字，不能有特殊符号'],
    [/^四个座位都坐满/, 'say', '座位未坐满', '四个座位坐满后才能开始'],
    [/^至少要 2 个人/, 'say', '至少需要两名玩家', '请邀请朋友加入'],
    [/^这个座位已经有人了/, 'say', '该座位已有人'],
    [/^只有房主能这么做/, 'say', '仅房主可以操作'],
    [/^这一局打完才能请人离开/, 'clock', '本局结束后才能请离'],
    [/^房主把你禁言了/, 'mute', '你已被房主禁言'],
    [/^先打完或跳过教程/, 'book', '请先完成教程'],
    [/^猪币不够，换到(.+)场/, 'coin', '猪币不足', '已换到$1场'],
    [/^已屏蔽(.+)的互动$/, 'mute', '已屏蔽「$1」', '', 1],
    [/^不再屏蔽(.+)$/, 'say', '已取消屏蔽「$1」', '', 1],
    [/^已禁言(.+)$/, 'mute', '已禁言「$1」', '', 1],
    [/^已解除(.+)的禁言$/, 'say', '已解除禁言「$1」', '', 1],
    [/分数没清零$/, 'reset', '「分数清零」未通过'],
  ];
  /* 弹窗的画：和断网退出账号那张（gongzhu-acct-pv.js netArt）一个样子——标准猪头 + 右边一件道具；离开 / 结束 / 清零沿用确认框那几张 */
  function noticeArt(kind) {
    if (kind === 'leave') return confirmArt('离开');
    if (kind === 'end') return confirmArt('结束');
    if (kind === 'reset') return match && match.totals ? resetArt(false, true) : '';
    if (kind === 'coin') { const ec = mePv && mePv.econ, a = ec && ec.poorArt ? ec.poorArt() : ''; return a && '<div class="gzart" aria-hidden="true">' + a + '</div>'; }   // 2026-12-22 用户：直接用救济粮卡那只扒着空碗的
    if (PIG2) return PIG2.tip(kind);
    const INK = '#1d1b18', ln = 'fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
    const no = (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="11.5" fill="#b4392c" stroke="#fffdf8" stroke-width="3"/><path d="M-4-4 4 4M4-4-4 4" stroke="#fffdf8" stroke-width="3" stroke-linecap="round"/></g>';
    const bubble = '<path d="M-23-17h46a7 7 0 0 1 7 7v18a7 7 0 0 1-7 7H-5l-12 11 1.500-11H-23a7 7 0 0 1-7-7v-18a7 7 0 0 1 7-7Z" fill="#fffdf8" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<g fill="' + INK + '"><circle cx="-12" cy="-1" r="3.4"/><circle cy="-1" r="3.4"/><circle cx="12" cy="-1" r="3.4"/></g>';
    const [mood, prop] = {
      net: ['sad', '<g class="gz-tip-sig" fill="none" stroke="' + INK + '" stroke-width="6.5" stroke-linecap="round"><path d="M-9-8.500a13 13 0 0 1 18 0"/><path d="M-18-18a26 26 0 0 1 36 0"/><path d="M-27-27.500a39 39 0 0 1 54 0"/></g><circle cy="2" r="4.6" fill="' + INK + '"/>' + no(19, 3)],
      clock: ['awake', '<circle r="26" fill="#fffdf8" stroke="' + INK + '" stroke-width="5"/><path d="M0 0V-15" ' + ln + '/><g class="gz-tip-hand"><path d="M0 0H11" ' + ln + '/></g><circle r="3" fill="' + INK + '"/>'],
      eye: ['awake', '<path d="M-31 0Q-15-21 0-21T31 0Q15 21 0 21T-31 0Z" fill="#fffdf8" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/><g class="gz-tip-look"><circle r="10.5" fill="#b4392c"/><circle r="4.4" fill="' + INK + '"/><circle cx="3.6" cy="-3.6" r="2.4" fill="#fff"/></g>'],
      say: ['awake', bubble],
      mute: ['happy', bubble + no(25, 14)],
      book: ['happy', '<path d="M0-13C-9-21-21-22-31-19V15c10-3 22-2 31 6 9-8 21-9 31-6v-34C21-22 9-21 0-13Z" fill="#fffdf8" stroke="' + INK + '" stroke-width="4.6" stroke-linejoin="round"/><path d="M0-13V21M-23-9q8-1 15 4M-23 1q8-1 15 4M23-9q-8-1-15 4M23 1q-8-1-15 4" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>'],
    }[kind] || [];
    if (!mood) return '';
    return '<div class="gz-tip-art is-' + kind + '" aria-hidden="true"><svg viewBox="0 0 204 122"><g transform="translate(12 0)">' + pigHead(++pigSeq + 'tp', mood) + '</g>' +
      '<g transform="translate(' + (kind === 'net' ? '156 40' : '165 48') + ')">' + prop + '</g></svg></div>';
  }
  /* 存不进有两种：手机满了；浏览器设成不让网页存东西（苹果手机「阻止所有 Cookie」，一碰 localStorage 就报错）。后一种清手机没有用，要说对（2026-12-26 刁钻测试） */
  const whyFull = window.GZ_FULL = () => { try { if (window.localStorage) return '手机空间不足'; } catch (_) { /* */ } return '请在浏览器设置里打开 Cookie'; };
  const noticeQ = [];
  let noticeEl = null;
  const NOTICE_SKY = { net: 'dim', mute: 'dim', coin: 'dim', reset: 'dim' };   // 没成、不够的天阴着，其余平常
  // 别的弹窗（确认框、账号 / 登录、「我的」里的卡、会员提醒、解锁勋章）正开着就等它关了再弹，不叠
  const noticeBusy = () => (noticeEl && !noticeEl.hidden) || (subMask && !subMask.hidden) || !!document.querySelector('.gzac-m, .gzmp-mask:not([hidden]), .gzsh-vpop, .gzmd-up, #sa-overlay.open');
  function notice(text) {
    let n = typeof text === 'object' ? text : null;   // 别的模块（window.GZ_NOTICE）直接给 { kind, title, note, self }
    for (const [re, kind, title, note, self] of n ? [] : NOTICES) {
      const m = re.exec(text);
      if (m) { const fill = (t) => (t || '').replace('$1', m[1] || ''); n = { kind, title: fill(title), note: fill(note), self }; break; }
    }
    if (!n) n = { kind: 'say', title: text, note: '' };
    if (typeof text !== 'object') n.room = online;   // 在哪间房里说的：离开那间房就不用再说了（见 dropRoomNotices）
    if (n.note === '手机空间不足') n = Object.assign({}, n, { note: whyFull() });
    if (n.kind === 'net' && netCard.on) return;   // 已经盖着「正在重新连接」：同一件事不说两遍
    if (noticeQ.some((x) => x.title === n.title) || (noticeEl && !noticeEl.hidden && noticeEl.dataset.t === n.title)) return;
    noticeQ.push(n);
    pumpNotice();
  }
  function pumpNotice() {
    clearTimeout(pumpNotice.t);
    if (!noticeQ.length) return;
    if (noticeBusy()) { pumpNotice.t = setTimeout(pumpNotice, 250); return; }
    const n = noticeQ.shift();
    if (!noticeEl) {
      noticeEl = document.createElement('div');
      noticeEl.className = 'gz-dialog-mask gz-sub-mask gz-notice';
      noticeEl.addEventListener('click', (e) => { const go = e.target.closest('[data-go]') && noticeEl.go; if (go || e.target === noticeEl || e.target.closest('[data-ok]') || noticeEl.dataset.self) closeNotice(); if (go) go(); });
      noticeEl.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return;
        e.stopPropagation();   // 底下的教程 / 牌桌别跟着动
        if (e.key !== 'Escape' && e.target.closest('button')) return;   // 用 Tab 走到某一颗键上了：按的就是它
        e.preventDefault(); closeNotice();
      });
      els.app.appendChild(noticeEl);
    }
    noticeEl.dataset.t = n.title;
    noticeEl.dataset.self = n.self ? '1' : '';
    noticeEl.room = n.room;
    noticeEl.innerHTML = '<div class="gz-dialog gz-sub is-cf' + (n.self ? ' is-note' : '') + '" role="alertdialog" aria-modal="true" tabindex="-1">' + noticeArt(n.kind) + '<h2>' + esc(n.title) + '</h2>' +
      (n.note ? '<p>' + esc(n.note) + '</p>' : '') + (n.self ? '' : '<div class="gz-actions"><button type="button" class="gz-btn' + (n.go ? '' : ' gz-btn-primary') + '" data-ok>知道了</button>' +
        (n.go ? '<button type="button" class="gz-btn gz-btn-primary" data-go>' + esc(n.go[0]) + '</button>' : '') + '</div>') + '</div>';
    noticeEl.go = n.go && n.go[1];   // go: [字, 点了做什么]：右边多一颗主键；off：收掉时做什么
    noticeEl.off = n.off;
    noticeEl.hidden = false;
    noticeUp(); clearInterval(notice.up); notice.up = setInterval(noticeUp, 200);   // 提示还开着，底下又翻开 / 收起了一页：跟着换
    POP.dress(noticeEl.firstChild, NOTICE_SKY[n.kind] || 'day');
    if (els.mask.hidden) pauseClock();
    clearTimeout(notice.t);
    if (n.self) notice.t = setTimeout(closeNotice, 1800);
    noticeEl.firstChild.focus({ preventScroll: true });   // 焦点给整张卡（回车 / Esc 收），按钮上不描一圈焦点框
  }
  const noticeUp = () => els.app.classList.toggle('is-ntup', !!document.querySelector('body > .gzmp.is-on, body > .gzfb'));   // 整页（或「反馈」）开着：把提示抬到它上面（gongzhu-me-pv.css）
  function closeNotice() {
    if (!noticeEl || noticeEl.hidden) return;
    clearTimeout(notice.t);
    noticeEl.hidden = true; noticeEl.innerHTML = ''; clearInterval(notice.up); els.app.classList.remove('is-ntup');
    if (noticeEl.off) noticeEl.off();
    if (els.mask.hidden && (!subMask || subMask.hidden)) resumeClock();
    pumpNotice();
  }
  // 走了 / 被请离：房间里说的那几句（「已进入观战」「该座位已有人」……）收掉，不然它盖在主页面上，把为什么出来的那句挡在后面（2026-12-26 刁钻测试）
  function dropRoomNotices(my) {
    for (let i = noticeQ.length - 1; i >= 0; i--) if (noticeQ[i].room === my) noticeQ.splice(i, 1);
    if (noticeEl && !noticeEl.hidden && noticeEl.room === my) closeNotice();
  }
  /* 「正在重新连接」：联机时连丢两次对时（约 6 秒）才出，连上自己收。只在牌桌正中浮一张卡，不压暗、不挡手牌和按钮——
   * 这时选的牌照样能出，会自动重发（actRetry） */
  function netCard(on) {
    if (on === netCard.on || (on && document.hidden)) return;
    netCard.on = on;
    let el = $('gzNetCard');
    clearTimeout(netCard.t);
    // 至少露 1.2 秒再收：刚盖上就连上了也不闪一下
    if (!on) { if (el) netCard.t = setTimeout(() => { el.hidden = true; }, Math.max(0, netCard.at + 1200 - performance.now())); return; }
    netCard.at = performance.now();
    if (!el) {
      el = document.createElement('div');
      el.id = 'gzNetCard'; el.className = 'gz-netcard'; el.setAttribute('role', 'status');
      els.app.appendChild(el);
    }
    el.innerHTML = '<div class="gz-dialog gz-sub is-cf">' + noticeArt('net') + '<h2>正在重新连接</h2><span class="gz-netcard-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>';
    el.hidden = false;
  }
  netCard.on = false; netCard.at = 0;

  function toast(text) {
    if (GZTIP) { notice(text); return; }
    let el = $('gzToast');
    if (!el) { el = document.createElement('div'); el.id = 'gzToast'; el.className = 'gz-toast'; el.setAttribute('role', 'status'); els.app.appendChild(el); }
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ───── 牌桌互动：点别家头像扔道具、顶栏「说一句」（画和动画在 gongzhu-social.js）─────
   * 单机：纯本机，机器人挨了打有时回一句、偶尔扔回来（模块里定）。
   * 联机：我发的先在本机画，同时 POST emote；别人发的、服务器替机器人回的，跟着长轮询一起来（fx 序号），见 onFx。
   * 观战的人只看不发（点头像仍是换视角）；教程、动画预览、大厅里不出。屏蔽跟着这个标签页走。 */
  // 屏蔽了谁：记在这个标签页里。以前只在内存，刷新一下、手机收回页面再打开，屏蔽掉的人又冒出来（2026-12-26 刁钻测试）。每间房的人号都不一样，不会认错人
  const MUTE_KEY = 'gznet.muted.v1';
  const mutedIds = new Set((() => { try { const a = JSON.parse(sessionStorage.getItem(MUTE_KEY)); return Array.isArray(a) ? a : []; } catch (_) { return []; } })());
  const keepMuted = () => { try { sessionStorage.setItem(MUTE_KEY, JSON.stringify([...mutedIds].slice(-30))); } catch (_) {} };
  function socialOk() {
    if (!match || match.tutorial || match.demo || match.lobby) return false;
    // 联机：服务器回过互动序号（fxSeq）才算支持——后端没更新时不露出聊天键，免得发了别人看不到
    if (match.online) return !!(online && online.inGame && !online.watching && online.fxSeq != null);
    return true;
  }
  function syncSocialUi() {
    const ok = !!social && socialOk();
    const btn = $('gzChatBtn');
    if (btn) btn.hidden = !ok || chatInMenu();
    els.app.classList.toggle('can-social', ok);
    if (!social) return;
    const l = social.seat ? social.seat() : -1;
    if (!ok || (l >= 0 && propsAt !== whoAt(l))) social.close();   // 面板冲着的那个人走了、换了人：收掉，免得「托管」「请离」点到别人头上
    else if (match.online && social.sync) social.sync();
  }
  let propsAt = '';   // 点头像弹出的面板是冲着谁开的
  const whoAt = (l) => { const p = socialPlayer(l); return p ? p.id + (p.left ? '-' : '') : ''; };
  function socialPlayer(l) { return match && match.online && online && online.st ? playerAt(srv(l)) : null; }
  /* 说一句 / 扔道具没送到：隔 0.8 秒、2 秒各再发一次，不然自己屏幕上播了、别人什么都没看到（2026-12-27 刁钻测试第五十一轮）。
   * 每条带个编号 k，服务器认得出是同一条就不会播两遍；老服务器不认编号（回应里没有 k），就照旧只发一次 */
  let emoteK = false;
  async function emoteSend(my, body) {
    const b = Object.assign({ k: Math.random().toString(36).slice(2, 12) }, body);
    for (let i = 0; ; i++) {
      try { const r = await NET.act(my.code, my.token, 'emote', b); if (r && r.k) emoteK = true; return; } catch (e) {
        if (!emoteK || i > 1 || online !== my || !NET.isNet(e)) throw e;
        await new Promise((r) => setTimeout(r, i ? 2000 : 800));
        if (online !== my) return;
      }
    }
  }
  function initSocial() {
    if (!window.GongzhuSocial) return;
    social = GongzhuSocial.create({
      root: els.app,
      avatar: (l) => (els.seats[l] ? els.seats[l].querySelector('.gz-avatar') : null),
      name: (l) => NAMES[l],
      canSend() {   // 点了要发的那一下才问：被禁言了服务器不收，别只在自己屏幕上演一遍（2026-12-22 边界排查）
        if (!socialOk()) return false;
        const me = match.online && meIn(online.st);
        if (me && me.muted) { toast('房主把你禁言了'); return false; }
        return true;
      },
      send(ev) {
        if (ev.kind === 'prop' && window.GongzhuNew) window.GongzhuNew.mark('emo');   // 新手任务「点别家头像互动 1 次」
        if (!match || !match.online || !online) return;
        const body = ev.kind === 'prop' ? { to: srv(ev.to), prop: ev.prop } : { text: ev.text };
        if (ev.kind === 'prop' && Number.isInteger(ev.v)) body.v = ev.v;   // ?gzemo3：这次播第几套（大家按同一个 v 播）
        emoteSend(online, body).catch((e) => { if (e && e.status === 429 && !GZTIP) toast('慢一点，歇一下再发'); });   // 冷却在面板上看得出来（?gzcd），不用再说
      },
      autoBots: () => !!(match && !match.online),
      isBot: (l) => (match && match.online ? !!online && seatIsBot(l) : l > 0),
      isAi: (l) => (match && match.online ? !!(socialPlayer(l) || {}).isAi : l > 0),   // ?gzemo2：机器人那套道具只给真 AI（托管的真人不算）
      mutable: (l) => { const p = socialPlayer(l); return !!(p && !p.isAi); },
      muted: (l) => { const p = socialPlayer(l); return !!(p && mutedIds.has(p.id)); },
      setMuted(l, on) {
        const p = socialPlayer(l);
        if (!p) return;
        if (on) mutedIds.add(p.id); else mutedIds.delete(p.id);
        keepMuted();
        toast(on ? '已屏蔽' + p.nick + '的互动' : '不再屏蔽' + p.nick);
      },
      // 房主点一个真人：底下多一排（托管 / 禁言 / 请离），预览中（?gzhost=），见 gongzhu-host-pv.js
      extraTitle: (l) => (hostPv ? hostPv.extraTitle(l) : ''),
      extra: (l) => (hostPv ? hostPv.extra(l) : []),
      sfx: (name, delay) => snd(name, delay),
      reduce: reduceMotion,
    });
  }
  /* 断网 / 锁屏一阵再连上，服务器把这段时间的互动一起补过来；电脑上切到别的标签页时，动画停在半路，切回来一起落下。
   * 两种都是十来样道具、气泡同时砸在桌上，看不清也不知道在说什么：过去太久的、没人看着时扔的都不放（2026-12-26 刁钻测试）*/
  const fxLate = (e) => (e.ago || 0) - (e.delay || 0) > 6000 || (document.hidden && e.t === 'p');
  /* 长轮询带回来的互动：第一次只记下序号（不重放进房间前的）；我自己发的本机已经画过了 */
  function onFx(my, res) {
    const first = my.fxSeq == null;
    if (!first && res.fxSeq <= my.fxSeq) return;
    my.fxSeq = res.fxSeq;
    if (first) syncSocialUi();
    if (first || !social || !Array.isArray(res.fx) || !match || !match.online || match.lobby || !my.inGame) return;
    for (const e of res.fx) {
      if (!e || (!my.watching && e.from === my.mySeat)) continue;
      if (fxLate(e)) continue;
      const from = loc(e.from);
      const ev = e.t === 'p' ? { kind: 'prop', from, to: loc(e.to), prop: e.prop, v: e.v } : { kind: 'chat', from, text: e.text };
      social.play(ev, { echo: true, delay: e.delay || 0 });
    }
  }

  /* 后来才加的样式表（2026-12-26 用户：进来时加载页会闪出主页面的东西）。苹果手机上，只要有一份样式表还在下，这段时间里新写进页面的样式就全都先不算：
   * 菜单键、签到 / 任务 / 商店没有样式就露了出来，还把字标和进度条挤歪。先标成「打印用」，浏览器就不为它停；下好了再改成生效。
   * 改 sheet 上的 media，别改标签上的：改标签的话苹果会重新下一遍。gongzhu-acct-pv.js / gongzhu-id-pv.js 结尾、index.html 样式表重下那段是同一个写法 */
  function lateCss(name) {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.media = 'print'; css.fetchPriority = 'high';
    css.onload = () => { css.sheet.media.mediaText = 'all'; };
    css.href = '/assets/css/gongzhu-' + name + '.css?v=' + (window.GZ_BUILD || VERSION);
    document.head.appendChild(css);
  }

  // 商店、房主、头像框这几份是开着页面再加载的，断一下浏览器不会自己重试：补着要，最多 3 次（以前断一次就没有商店，要刷新才回来，2026-12-26 刁钻测试）
  function addJs(js, n = 0) {
    js.onerror = () => { if (n > 2) return; setTimeout(() => { const x = document.createElement('script'); x.src = js.src.replace(/&gzr=\d$/, '') + '&gzr=' + (n + 1); x.onload = js.onload; addJs(x, n + 1); }, (n + 1) * 800); };
    document.head.appendChild(js);
  }

  /* 预览模块（?gzhost=）：按需加载，拿到的是一组读状态 / 发动作 / 画弹框的接口，不直接碰这里的变量 */
  function loadHostPv() {
    const v = '?v=' + (window.GZ_BUILD || VERSION);
    lateCss('host-pv');
    const js = document.createElement('script');
    js.src = '/assets/js/games/gongzhu-host-pv.js' + v;
    js.onload = () => {
      if (!window.GongzhuHostPv) return;
      hostPv = GongzhuHostPv.create(GZHOST, {
        $, els, esc, faceHtml, avatarOf, toast, askConfirm, openDialog, closeDialog, snd,
        online: () => online, match: () => match, isHost, playerAt, srv, loc,
        act: (action, body) => onlineAct(action, body), faceWait: (seat, f) => faceWait(loc(seat), f),
        lobbyOp, hostStart, readyRoom: HOME_B, tierLabels: TIER_LABELS, tierOrder: TIER_ORDER,
        dlgB: DLG_B, dlgArt,
        pausePig: GZONL && UI_B ? pausePigHtml : null, wirePig: wirePausePig, homeIcon: HOME_IC, playIcon: PLAY_IC, goHome: () => goHomeOnline(),   // 见 GZONL
        scoresTool: GZMENU2 ? GZSC : '', showScores: () => showScores(), scoresIcon: MENU_ICONS.scores,
        quiet: GZMSG,   // ?gzmsg=b：托管别人 / 请离不弹字（头像上的小机器人、空出来的座位就说明了）
        names: () => NAMES,
        redraw: () => { if (!online || !online.st) return; if (online.st.phase === 'lobby') renderLobby(); else renderOnlineBadges(); },
      });
      if (online && online.st) { hostPv.onState(online.st); if (online.st.phase === 'lobby') hostPv.lobby(online.st); else renderOnlineBadges(); }
    };
    addJs(js);
  }

  /* 商店 / 会员 —— 2026-12-12 起预览，12-13 用户说上线：默认加载，?gzshop=0 不加载。方案文档见项目记忆 gongzhu-shop。
   * 记牌器 / 加倍卡 12-23 用户决定拿掉，见 gongzhu-shop-pv.js 开头 */
  const GZSHOP = new URLSearchParams(location.search).get('gzshop') !== '0';   // 2026-12-13 用户说上线：默认开，?gzshop=0 关
  // 2026-12-14 用户说上线：默认 c（自己第一行、其余按累计）；?gzrank=b 回 12-13 的四家按名次排，?gzrank=0 回更早的「我第一行、其余按这一局」
  const GZRANK = new URLSearchParams(location.search).get('gzrank') === '0' ? false : new URLSearchParams(location.search).get('gzrank') === 'b' ? true : 'c';   // 每局结算页按真实名次排（见 showRound 的 order）；12-13 上线，?gzrank=0 回「我永远第一行」
  /* ?gzhl=a|b（2026-12-12 用户：结算页我那行不管加减都是红底，第一眼像扣分）：a 加分浅绿底、扣分照旧红底；b 一律中性的淡金底。CSS 在 gongzhu-me-pv.css 末尾 */
  const GZHL = new URLSearchParams(location.search).get('gzhl') === '0' ? '' : 'a';   // 12-13 上线默认 a（赢浅绿 / 输红 / 0 分淡金），?gzhl=b 一律淡金，?gzhl=0 回旧（一律红）
  if (GZHL) document.documentElement.classList.add('gzhl-' + GZHL);
  function loadShopPv() {
    const v = '?v=' + (window.GZ_BUILD || VERSION);
    lateCss('shop-pv');
    const js = document.createElement('script');
    js.src = '/assets/js/games/gongzhu-shop-pv.js' + v;
    js.onload = () => { if (window.GongzhuShopPv) GongzhuShopPv.create({ $, els, match: () => match, me: () => mePv, online: () => online,
      // ?gzvn2（2026-12-14）：联机里每家报的会员档位（服务器 players[].vt，老服务器没有就 -1）、报自己的档位
      vtAt: (l) => { try { const p = online && online.st ? playerAt(srv(l)) : null; return p && !p.isAi && !p.left && Number.isInteger(p.vt) ? p.vt : -1; } catch (_) { return -1; } },
      myVt: () => { const st = online && online.st; const me = st && !st.spectator && st.players.find((p) => p.id === st.me); return me ? (Number.isInteger(me.vt) ? me.vt : -1) : null; },
      act: (a, b) => onlineAct(a, b), live: { start: showTable, stop: showStop }, card: cardHtml, skin: SKIN && SKIN.ON && { set: (id) => { const h = document.documentElement; if (h.dataset.gzcf !== id) { h.dataset.gzcf = id; reskin(); } },
        card: (c, id, cls, hand) => { const el = tableCard(c, id); el.classList.add(cls); el.classList.toggle('gz-handlike', !!hand); return el.outerHTML; } }, pig: (mood, hat) => pigHead(++pigSeq + 'sh', mood, hat) }); };
    addJs(js);
  }

  function loadRimPv() {
    const v = '?v=' + (window.GZ_BUILD || VERSION);
    if (!document.querySelector('link[rel="stylesheet"][href*="gongzhu-rim-pv.css"]')) lateCss('rim-pv');
    const js = document.createElement('script');
    js.src = '/assets/js/games/gongzhu-rim-pv.js' + v;
    js.onload = () => {
      if (!window.GongzhuRimPv) return;
      rimPv = GongzhuRimPv.create(GZRIM, { $, els, online: () => online, match: () => match, playerAt, srv });
      if (online && online.st && online.st.phase === 'lobby') rimPv.lobby(online.st);
      rimPv.sync();
    };
    addJs(js);
  }

  /* 分享卡片（微信右上角「…」转发给朋友）：微信在转发那一刻读页面上的说明 / 链接。
   * 在房间里：说明换成「邀请你加入房间 NNNN」、链接带 ?room=NNNN（朋友点开直接弹加入，房号已填好）；离开房间换回原样 */
  const SHARE_META = ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]', 'meta[itemprop="description"]'];
  const shareBase = { desc: (document.querySelector(SHARE_META[0]) || {}).content || '', url: (document.querySelector('meta[property="og:url"]') || {}).content || '' };
  function shareCard(code) {
    const desc = code ? '邀请你加入房间 ' + code : shareBase.desc;
    for (const q of SHARE_META) { const m = document.querySelector(q); if (m) m.setAttribute('content', desc); }
    const og = document.querySelector('meta[property="og:url"]');
    if (og) og.setAttribute('content', code && NET ? NET.inviteUrl(code) : shareBase.url);
  }

  /* 进入联机：先停掉单机这一盘（存档还在，离开房间时接着打） */
  const meIn = (st) => st.players.find((p) => p.id === st.me) || (st.spectators || []).find((p) => p.id === st.me);
  function givenNick(st) {   // 没填名字，房间里随机起了一个：从此就是我的名字
    const me = meIn(st), ident = window.GamesShell && GamesShell.Identity;
    if (!me || !me.nick) return;
    if (ident && ident.setNick) ident.setNick(me.nick, true);
    writeJSON(PROFILE_KEY, Object.assign(soloProfile(), { nick: me.nick }));
    if (mePv) mePv.refresh();
  }
  /* 联机里我的头像要和「我的」里的一样（2026-12-22 用户：名字每次都对，头像每次进来都换）。建房 / 进房已经带上了（gongzhu-net.js mine），
   * 这里兜底：老服务器不认、或回到以前坐过的座位时，服务器上记的还是另一个 → 补报一次；没送到隔几秒再试，最多三次，不打扰玩家。
   * 名字同理（2026-12-26 刁钻测试）：回到主页面改了名字再回房间，同桌看到的还是旧名字；房间里撞名的服务器不收，照旧 */
  function syncFace(st) {
    const my = online, want = soloProfile().avatar, me = meIn(st);
    if (!me) return;
    const ident = window.GamesShell && GamesShell.Identity, nickNow = () => (ident && ident.getNick && ident.getNick()) || '', nick = nickNow();
    const send = (body, still, n) => {
      if (online !== my || !still()) return;
      NET.act(my.code, my.token, 'profile', body).then((res) => { if (online === my && res && res.state) onState(res.state); },
        (e) => { if (n < 3 && !(e && e.status >= 400 && e.status < 500 && e.status !== 429)) setTimeout(() => send(body, still, n + 1), 2500 * n); });
    };
    if (want && me.avatar !== want) { my.face = want; send({ avatar: want }, () => my.face === want, 1); }
    if (nick && me.nick !== nick) send({ nick }, () => nickNow() === nick, 1);
  }
  /* 坐下以后才登录 / 换了账号：设备号跟着变了，告诉服务器，之后换设备进来才认得出是同一个人（2026-12-26）。
   * 服务器记的是哪个号，跟房间凭证存在一起，刷新不重报 */
  function syncDev() {
    const my = online, did = NET.deviceId();
    if (!my || !did || my.dev === did) return;
    const was = my.dev;
    my.dev = did;
    NET.act(my.code, my.token, 'profile', { deviceId: did }).then(() => {
      const x = NET.readSession();
      if (x && x.token === my.token) NET.writeSession(Object.assign(x, { dev: did }));
    }, (e) => { if (NET.isNet(e)) { my.dev = was; setTimeout(() => { if (online === my) syncDev(); }, 5000); } });   // 没送到过一会儿再报（2026-12-27 刁钻测试第五十一轮）
  }
  if (window.SiteAuth && SiteAuth.onChange) SiteAuth.onChange(() => setTimeout(syncDev, 0));   // 登录那一下先通知、后换设备号
  function startOnline(st, tok, joined) {
    if (match && !match.online && !match.tutorial) save();
    token++;
    if (social) social.clear();
    stopClock(); hideCoach(); closeDialog(); hideCover();
    $('gzPauseBtn').hidden = true;
    setAutopilot(false);
    const was = NET.readSession(), dev = was && was.token === tok ? was.dev || '' : NET.deviceId();   // 刚领的凭证 = 刚用现在这个设备号进来的
    online = { code: st.code, token: tok, dev, st: null, mySeat: st.mySeat, watching: false, watchSeat: st.spectator ? st.viewSeat | 0 : 0, viewPending: -1, applied: 0, queue: [], pending: -1, idle: true, inGame: false, readySent: false, skew: 0, stopped: false, joinRules: !!joined, seenCfg: null, sheetBase: null, base: null, ops: [], pumping: false, roundCaps: loadRoundCaps(st.code, tok), capsSw: loadCapsSw(st.code, tok) };
    NET.writeSession({ code: st.code, token: tok, dev });
    if (GZQUIT) writeLeftRoom(null);   // 进了（或回到了）一个房间：上次退出的那一盘就不再提示
    if (staleRoom && staleRoom.code !== st.code) NET.leave(staleRoom.code, staleRoom.token);
    staleRoom = null; liveRoom = null;
    try { const u = new URL(location.href); u.searchParams.set('room', st.code); history.replaceState(null, '', u); } catch (_) { /* ignore */ }
    shareCard(st.code);
    els.app.classList.add('is-online');
    syncFace(st);
    syncDev();
    onState(st);
    if (online) pollLoop(online);   // 画第一份状态时就发现座位没了（被请离 / 已经离开）：onState 里已经退出来了
  }

  function leaveOnline(msg, sendLeave, then, heir) {   // heir = 房主指定的下一个房主（见 askLeave）
    const my = online;
    if (!my) return;
    stopCountdown();
    if (GZTIP) netCard(false);
    if (sendLeave) NET.leave(my.code, my.token, my.st && my.st.version, heir);
    my.stopped = true;
    online = null;
    dropRoomNotices(my);
    if (nextBar) nextBar.hidden = true;   // 两局之间那张房号帖 + 两颗键是挂在牌桌上的：走了就收掉，别带进下一个房间
    els.app.classList.remove('gzr2-under');
    if (social) social.clear();
    NET.clearSession(my.token);
    try { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u); } catch (_) { /* ignore */ }
    shareCard('');
    clearScene();   // 2026-12-22 边界排查：发牌 / 收牌动画放到一半走的，显示层和飞着的牌一起清掉，别带进接着打的单机
    stopClock(); closeDialog();
    busy = false; selected = -1; exposePick = [];
    els.app.classList.remove('is-online', 'is-lobby', 'is-watching');
    if (hostPv) hostPv.reset();
    renderWatchUi();
    $('gzLobby').hidden = true;
    match = null;   // 单机那一盘进房间前已存档，封面上点「单机」接着打
    applySoloIdentity();
    els.hand.innerHTML = '';
    els.slots.forEach((x) => { x.innerHTML = ''; });
    if (then) then(); else showCover(msg);
  }

  /* ───── 房主点「开始」：3、2、1 ─────
   * 不管机器人有没有被服务器确认，点了就倒数 3 秒——这 3 秒正好给后端把排着的操作和开局做完，画面上一点就有反应。
   *  · 「开始」排在机器人后面发出去；服务器先开了也先不切画面，数完再进牌局。
   *    只有自己和机器人时服务器不开（至少两名真人）：2026-12-22 边界排查起不再悄悄把房间换成本机单机——房号散了，发出去的邀请就进不来
   *  · 数完服务器还没开局：写「正在开局…」接着等；开局被拒（比如有人刚走）→ 收起、留在大厅并提示；
   *    15 秒还没回音 → 收起、留在大厅提示网络慢（服务器那边要是其实开了，状态一到会自己进牌局） */
  let countdown = null;   // { t, done: 数完了在等服务器 }
  function countdownEl() {
    let el = $('gzCountdown');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gzCountdown';
      el.className = 'gz-countdown';
      el.setAttribute('aria-live', 'assertive');
      el.innerHTML = '<b></b><p></p>';
      els.app.appendChild(el);
    }
    return el;
  }
  function stopCountdown() {
    if (!countdown) return;
    clearTimeout(countdown.t);
    countdown = null;
    countdownEl().hidden = true;
  }
  function hostStart() {
    if (countdown || !online) return;
    const my = online;
    const el = countdownEl();
    const num = el.querySelector('b'), note = el.querySelector('p');
    note.textContent = '';
    el.hidden = false;
    countdown = { t: 0, done: false };
    // 开始现在就排进队（机器人确认完立刻发），数字数完时服务器多半已经开好了
    lobbyOp('start');
    let n = 3;
    const tick = () => {
      if (online !== my || !countdown) return;
      if (n > 0) {
        num.textContent = n;
        num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
        snd('tick');
        n--;
        countdown.t = setTimeout(tick, 1000);
        return;
      }
      if (online.base && online.base.phase !== 'lobby') { stopCountdown(); onState(online.base, true); return; }
      countdown.done = true;
      num.textContent = '';
      note.textContent = '正在开局…';
      countdown.t = setTimeout(() => { stopCountdown(); toast('开局没有回音，网络可能慢，再点一次「开始」试试'); }, 15000);
    };
    tick();
  }

  /* 长轮询卡住了怎么办（2026-11-22 照百变小咪）：每条长轮询记下发出的时间，用 AbortController 发；
   * 连接探测（ping，每 3 秒一次，页面在前台时）顺便问服务器房间进度 v：服务器已经比我新、这条却还挂着 = 卡住了 → 丢掉重发；
   * 挂得比服务器最长等待（20 秒）还久也丢。丢掉的那条卡了多久，下一条报给服务器记日志。
   * ping 也量来回、对时（比长轮询回来的 serverNow 准：长轮询回程不定）。老后端没有 ping：只剩「挂太久就丢」这一条 */
  const POLL_GIVEUP_MS = 26000, STALL_MIN_MS = 2500, PING_MS = 3000;
  function pollStalled(my, v) {
    const pr = my.pollReq;
    if (!pr || pr.ctl.signal.aborted) return;
    const age = performance.now() - pr.t0;
    if ((v != null && v > pr.since && age > STALL_MIN_MS) || age > POLL_GIVEUP_MS) { my.stallMs = age; pr.ctl.abort(); }
  }
  /* 对时兼当掉线哨兵（2026-12-02 照百变小咪）：以前对时请求自己没有时限，线路卡住时它也跟着挂住，后面「长轮询卡没卡」就再没人查了，
   * 牌桌看着正常、其实什么都收不到，要等浏览器自己放弃（几十秒到几分钟）。现在对时 3 秒没回音算丢一次，丢了马上再问一次；
   * 连丢两次（约 6 秒）就把挂着的长轮询丢掉重发，并提示一句。切后台不发对时，回来从头数 */
  async function pingLoop(my) {
    let miss = 0;
    while (online === my && !my.stopped) {
      if (!miss) await new Promise((r) => setTimeout(r, PING_MS));
      if (online !== my || my.stopped) return;
      if (document.hidden || my.noPing) { if (miss) { miss = 0; continue; } pollStalled(my, null); continue; }
      const t0 = performance.now();
      const j = await NET.ping(my.code);
      if (online !== my) return;
      if (j === false) my.noPing = true;   // 老后端：不再问（免得控制台一排 400），只剩「挂太久就丢」
      if (j) {
        const ms = performance.now() - t0;
        if (ms < 3000) { my.pingSkew = my.skew = j.serverNow + ms / 2 - Date.now(); my.clk = Date.now() - performance.now(); }   // 对时：服务器时间 + 半个来回
        // 刚从连丢里缓过来：断线期间发的那条长轮询多半挂在一条死连接上，换一条新的
        if (miss >= 2) { const pr = my.pollReq; if (pr && !pr.ctl.signal.aborted && performance.now() - pr.t0 > STALL_MIN_MS) pr.ctl.abort(); }
        miss = 0;
        if (GZTIP) netCard(false);
        pollWake();
        pollStalled(my, j.v);
      } else if (j === null) {
        miss++;
        if (miss >= 2) {
          const pr = my.pollReq;
          if (pr && !pr.ctl.signal.aborted && performance.now() - pr.t0 > STALL_MIN_MS) { my.stallMs = performance.now() - pr.t0; pr.ctl.abort(); }
          if (GZTIP) netCard(true); else if (miss === 2) toast('网络不太稳，正在重连…');
          await new Promise((r) => setTimeout(r, PING_MS));   // 已经在重连了：别连着猛问
        } else pollStalled(my, null);
      } else pollStalled(my, null);
    }
  }
  /* 连不上时等一会儿再问；网回来了 / 切回这一页 / 对时通了就别等了，马上问（2026-12-27 刁钻测试第五十六轮：
   * 断久了隔 8 秒才问一次，网早就好了，画面还要干等几秒，正问我的那几秒就过去了） */
  const pollNap = (my, ms) => new Promise((r) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); my.wake = null; r(); } my.wake = done; });
  const pollWake = () => { if (!document.hidden && online && online.wake) online.wake(); };
  window.addEventListener('online', pollWake); document.addEventListener('visibilitychange', pollWake);
  async function pollLoop(my) {
    let fails = 0;
    pingLoop(my);
    while (online === my && !my.stopped) {
      const ctl = new AbortController(), since = Math.max(my.st ? my.st.version : 0, my.skipVer || 0);
      my.pollReq = { ctl, t0: performance.now(), since };
      const stall = my.stallMs || 0;
      my.stallMs = 0;
      try {
        const res = await NET.state(my.code, my.token, since, ctl.signal, my.fxSeq == null ? -1 : my.fxSeq, stall, my.ps);
        fails = 0;
        if (online !== my) return;
        if (GZTIP) netCard(false);
        if (res.fxSeq != null) onFx(my, res);
        if (res.state) { my.ps = res.state.ps; showState(res.state); }
      } catch (e) {
        if (online !== my) return;
        if (ctl.signal.aborted) continue;   // 是我嫌它卡住、自己丢掉的：马上重发，不算失败
        if (roomGone(e)) { leaveOnline('房间已经解散了'); return; }
        if (movedAway(e)) { tellMoved(); return; }
        fails++;
        if (GZTIP) { if (fails >= 3) netCard(true); } else if (fails === 3) toast('网络不太稳，正在重连…');
        await pollNap(my, Math.min(8000, 800 * fails));
      }
    }
  }

  // 收到新状态就画。画的时候代码出错（不是网络的事）：按快照整桌重画，别报成网络问题、也别让长轮询以为断了
  function showState(st) {
    if (!GZTIP) { onState(st); return; }
    try { onState(st); } catch (e) {
      console.error('[gongzhu] 画新状态出错，按快照重画', e);
      try { if (online && online.inGame && online.st && online.st.game) resync(); } catch (_) { /* 等下一份状态 */ }
    }
  }
  /* 因为牌局已经往前走了才被拒的操作（点的那一下，服务器那边这一局 / 这次表态已经过去了；或者重发时第一次其实已经送到）：
   * 不是玩家的错、也没有要他做的事，不提示，照新状态重画就好 */
  const STALE = new Set(['stale', 'not_playing', 'not_expose', 'already_decided', 'nothing_to_expose', 'bad_cards', 'not_your_turn', 'illegal_card', 'paused', 'not_round_end', 'no_vote', 'not_voter',
    'vote_pending', 'nothing_to_change', 'end_fixed_by_rules', 'match_not_over', 'no_game', 'no_ai_there', 'no_player_there', 'not_spectator']);
  // 没送到（断网、服务器正在重启）：隔 0.6 / 1.2 / 2.4 秒自动再发，前后最多 15 秒。出牌 / 明牌只在这一步的时限里重发，免得过了点才送到、算到下一手头上
  const netErr = (e) => NET.isNet(e);
  /* 房间真没了 / 我的凭证不认了：只认服务器明说的这三种（2026-12-22 边界排查）。以前凡是 401 / 404 都算，
   * 路由器登录页、代理、服务器正在部署时回的 404 也会把人请出房间、把记着的房间忘掉 */
  const roomGone = (e) => !!e && (e.error === 'room_not_found' || e.error === 'bad_token' || e.error === 'no_token');
  /* 同一个账号在别的设备上进了这个房间：座位跟着过去，这台退出来，问要不要接着在这台打（2026-12-26 用户定）。
   * 房间还在，只是这张凭证不认了：按房号再进一次就又接回来，那台退出 */
  const movedAway = (e) => !!e && e.error === 'moved';
  function tellMoved() {
    const my = online;
    if (!my) return;
    leaveOnline();
    askMoved({ code: my.code, mode: my.watching ? 'watch' : 'play' });
  }
  // 刚回到主页面，账号对账常常正好换上那台设备的进度、刷新一次：先记下，刷新完再问；点了「知道了」、或者接回来了才忘掉
  function noteMoved(m) { try { if (m) sessionStorage.setItem('gz.moved', JSON.stringify(m)); else sessionStorage.removeItem('gz.moved'); } catch (_) { /* ignore */ } }
  function askMoved(m) {
    if (!m || !m.code) return;
    noteMoved(m);
    notice({ kind: 'leave', title: '已在其他设备进入房间', off: () => noteMoved(null),
      go: ['在这里继续', () => { noteMoved(m); joinByCode(m.code, m.mode).catch((e) => toast(NET.message(e))).finally(() => noteMoved(null)); }] });
  }
  /* 重发之前再看一眼（2026-12-22 边界排查）：牌局已经走到下一步了，就别把这一下送到后面那一步头上（比如上一局的「准备」算成再下一局的） */
  const STAGED = new Set(['play', 'expose', 'ready', 'propose', 'vote', 'end_match', 'rematch', 'again', 'start']);
  const stageOf = (my) => { const st = my.st, g = st && st.phase !== 'lobby' && st.game; return g ? g.matchNo + ':' + g.roundNo + ':' + g.phase : 'lobby'; };
  const movedOn = (my, action, body, stage) => STAGED.has(action) && (stageOf(my) !== stage ||
    (action === 'play' && !!my.st.game.round && !my.st.game.round.hand.includes(body.card)));
  async function actRetry(my, action, body) {
    const t0 = performance.now(), g = my.st && my.st.game, stage = stageOf(my);
    const until = (action === 'play' || action === 'expose') && g && g.deadline ? g.deadline : Infinity;
    for (let i = 0; ; i++) {
      try { return await NET.act(my.code, my.token, action, body); } catch (e) {
        if (!netErr(e)) { e.again = i > 0; throw e; }
        const wait = Math.min(2400, 600 * 2 ** i);
        if (online !== my || performance.now() - t0 + wait > 15000 || Date.now() + my.skew + wait > until) throw e;
        await new Promise((r) => setTimeout(r, wait));
        if (online !== my) throw e;
        if (movedOn(my, action, body, stage)) throw Object.assign(new Error('stale'), { error: 'stale', again: true });
      }
    }
  }
  // 现在开托管服务器收不收：只有一局正打着（明牌 / 出牌）才行，两局之间不行（2026-12-17 起）
  function canAutoNow() { const g = online && online.st && online.st.game; return !GZTIP || !!(g && (g.phase === 'playing' || g.phase === 'expose')); }

  // 点头像的动作（托管 / 换视角 / 禁言）没有自己的键：等服务器时三个点盖在那一家的头像上。l = 桌上第几家
  const faceWait = (l, f) => POP.wait(els.seats[l].querySelector('.gz-avatar'), f, true);
  // onFail(e)：没成时告诉叫它的地方为什么（照旧也会回 null）
  async function onlineAct(action, body, onFail) {
    const my = online;
    if (!my) return null;
    try {
      const res = GZTIP ? await actRetry(my, action, body || {}) : await NET.act(my.code, my.token, action, body || {});
      if (online === my && res && res.state) showState(res.state);
      return res;
    } catch (e) {
      if (online !== my) return null;
      // 重发的那次说「提议已经在表决了」「已经开局了」= 第一次其实送到了、只是回音丢了：算成了
      const g0 = my.st && my.st.game;
      if ((action === 'propose' && e.error === 'vote_pending' && (e.again || (g0 && g0.vote && g0.vote.by === my.mySeat))) || (action === 'start' && e.error === 'room_in_progress' && e.again)) return {};
      // 重发了还没送到：盖「正在重新连接」（下一次对时通了自己收），不弹要点掉的窗；自动报会员档位（vt）不是玩家点的，没成也不说
      const auto = action === 'profile' && body && body.nick === undefined && body.avatar === undefined;
      if (movedAway(e)) { tellMoved(); return null; }
      if (action === 'profile' && e.error === 'nick_taken_in_room' && dlgIs('is-nm2')) { if (onFail) onFail(e); return null; }   // 撞名：写在改名弹窗里，不换掉那张弹窗
      /* 我这边还显示坐着，服务器说我不在座：掉线时座位让出去了，屏幕还是旧的。别说「坐下才能打」，拿一份新的房间，由它来说（2026-12-26 刁钻测试） */
      if (e.error === 'not_in_room' && my.st && !my.st.spectator) {
        if (onFail) onFail(e);
        NET.state(my.code, my.token, 0).then((r) => { if (online === my && r && r.state) showState(r.state); }).catch(() => {});
        return null;
      }
      if (!GZTIP) toast(NET.message(e));
      else if (netErr(e)) { if (!auto) netCard(true); }
      else if (!(auto || e.again || STALE.has(e.error) || roomGone(e))) toast(action === 'sit' && e.error === 'room_full' ? '座位已满' : NET.message(e));   // 他已经在这间房里观战了，不能说「请换一个房间」
      if (GZTIP && roomGone(e)) { leaveOnline('房间已经解散了'); return null; }
      if (!GZTIP && (e.status === 401 || e.status === 404)) { leaveOnline(); return null; }
      if (onFail) onFail(e);
      /* 重发的那次才说「这一步已经过去了」：第一次多半已经送到，后面的事件照常会来，不用整桌重画（2026-12-22 边界排查：以前会把正放着的动画掐掉）。
       * 出牌怕万一真没收：等 2.5 秒那条出牌还没来，再按快照重画 */
      if ((e.again || action === 'auto' || action === 'ready') && e.error !== 'paused' && STALE.has(e.error)) {
        const c = my.pending;
        if (c >= 0) setTimeout(() => { if (online === my && my.pending === c && my.st && my.st.game) resync(); }, 2500);
        return null;
      }
      if (my.pending >= 0) my.pending = -1;
      if (action === 'expose') { my.exposeSent = null; ov.held = []; exMine(false); }   // 没送到：让我重新表态
      const g = my.inGame && my.st ? my.st.game : null;
      if (g && settledHere(g)) {   // 正停在两局之间 / 盘终：桌上没有要改回来的，别把看着的那一页关掉重开（2026-12-22 边界排查）
        my.readySent = !!(g.ready && g.ready[my.mySeat]);
        updateSettleWaiting();
      } else if (g) resync();
      return null;
    }
  }

  // 桌上已经和服务器一样停在同一局的局终 / 盘终了
  function settledHere(g) {
    return !!(match && match.online && !match.lobby && !match.round && online.idle && (g.phase === 'round_end' || g.phase === 'match_end') && match.matchNo === g.matchNo && match.roundNo === g.roundNo);
  }

  /* 座位让给别人了（st.gave = 让出去的时刻）：同一次只说一遍，刷新了也不再说；关掉网页再打开的照样说 */
  let gaveSaid = '';
  function newGave(at) {
    let was = gaveSaid;
    try { was = was || sessionStorage.getItem('gz.gave') || ''; sessionStorage.setItem('gz.gave', String(at)); } catch (_) { /* 存不了：这一页里记着 */ }
    gaveSaid = String(at);
    return was !== gaveSaid;
  }

  /* 收到一份房间视图（长轮询或自己动作的回应） */
  /* 现在服务器上几点。手机的钟打到一半可能被改（自己去设置里调、系统自动校准）：Date 一下跳了，不停表的 performance.now 没跳，
   * 上次对时算的差就不作数了 → 先按不停表的那个接着走，等下一次对时 / 下一份房间状态重新算（2026-12-26 刁钻测试第三十一轮） */
  const clockMoved = () => online.clk != null && Math.abs(Date.now() - performance.now() - online.clk) > 3000;
  const srvNow = () => (clockMoved() ? performance.now() + online.clk : Date.now()) + (online.skew || 0);
  function onState(st, again) {
    if (!online || !st || st.code !== online.code) return;
    if (online.st && st.version < online.st.version && !again) return;   // 迟到的旧视图
    if (st.spectator && online.viewPending >= 0 && st.viewSeat !== online.viewPending) { online.skipVer = st.version; return; }   // 正在换视角：换之前的快照不要了。记下版本：不然长轮询拿旧版本问，服务器立刻又回同一份，一直空转
    if (online.face) {   // 见 syncFace：服务器还没认我的头像之前，自己屏幕上先按自己的画
      const mine = meIn(st);
      if (mine && mine.avatar !== online.face) mine.avatar = online.face; else online.face = '';
    }
    const gave = !!(st.spectator && st.gave) && newGave(st.gave);   // 掉线太久，等人页坐满时座位让给了新来的人（服务器 yieldSeat）
    online.base = st;
    online.st = st.phase === 'lobby' ? withOps(st) : st;
    if (!again && (online.pingSkew == null || clockMoved())) { online.pingSkew = null; online.clk = Date.now() - performance.now(); online.skew = st.serverNow - Date.now(); }
    const spec = !!st.spectator;
    const me = st.players.find((p) => p.id === st.me);
    if (!spec && (!me || me.left || st.mySeat < 0)) { leaveOnline(st.kicked ? '房主请你离开了房间' : '你已经不在这个房间里了'); return; }
    if (!spec) { noteAuto(st); statsMissed(st); }
    // 观战 ↔ 坐下：看的方向变了，整桌按快照重画
    online.watchSeat = spec ? st.viewSeat | 0 : 0;
    const view = spec ? online.watchSeat : st.mySeat;
    const moved = online.mySeat !== view || online.watching !== spec;
    const sat = online.watching && !spec;
    online.mySeat = view;
    online.watching = spec;
    els.app.classList.toggle('is-watching', spec);
    const was = [NAMES, AVATARS];
    NAMES = [0, 1, 2, 3].map((l) => (l === 0 && !spec ? (me && me.nick) || '我' : (playerAt(srv(l)) || { nick: '空位' }).nick));   // 12-13 用户：联机自己也显示自己的名字（同单机），不写「我」
    AVATARS = [0, 1, 2, 3].map((l) => avatarOf(l === 0 && !spec ? me : playerAt(srv(l))));
    if (!moved && online.inGame && match && match.online) dlgSeats(was[0], was[1]);
    renderWatchUi();
    syncSocialUi();
    hostDlgCheck();
    if (hostPv) hostPv.onState(st);
    if (heirRow) heirRow();
    if (sat && !GZMSG) toast(st.phase === 'lobby' ? '坐下了' : '坐下了，下一局一起打');
    if (gave) toast('你离开太久，座位让给别人了，先观战');
    if (ROOM2) syncNextBar();   // 2026-12-10 用户截图：从上一个房间带过来的房号帖 +「结算 / 准备下一局」叠在新房间的大厅上——每次来新状态都对一下
    if (st.phase === 'lobby') { renderLobby(); return; }
    if (countdown && !countdown.done) return;   // 房主还在数 3、2、1：数完再进（见 hostStart）
    stopCountdown();
    online.joinRules = false;
    const gv = st.game;
    syncCapsSeats(gv);
    // 两局之间换了玩法：整桌按新玩法重画（比分条、队色、结算页）；本来已经关掉结算页、看着牌桌的，还是看着牌桌
    const remode = online.inGame && match && match.online && !match.lobby && match.matchNo === gv.matchNo && !!match.team !== !!(gv.team && TM);
    const onTable = remode && settledHere(gv) && !dlgIs('is-settle') && !dlgIs('is-see');
    if (match && match.online && match.totals) online.prevTotals = match.totals.slice();   // 清零通过时从这里滚到 0
    if (moved || remode || !online.inGame || !match || !match.online || match.lobby || match.matchNo !== gv.matchNo) {
      const fly = GZWAIT && !moved && !spec && match && match.lobby ? lobbySnap(gv) : null;   // ?gzwait：从等人页进牌局，先记下大厅里头像在哪
      enterGameView(); resync(); if (onTable && dlgIs('is-settle')) closeDialog();
      if (GZVOTE) { syncVote(); syncRuleChange(); }
      if (hostPv) hostPv.onState(st);   // 上面那次还没进牌局，房主的「暂停」没放出来；这份状态之后没人出牌就一直没有（2026-12-26 刁钻测试）
      if (fly) lobbyFly(fly);
      return;
    }
    const last = online.queue.length ? online.queue[online.queue.length - 1].n : online.applied;
    if (gv.seq < online.applied) { resync(); return; }
    const fresh = gv.log.filter((e) => e.n > last);
    if (fresh.length && fresh[0].n !== last + 1) { resync(); return; }
    online.queue.push(...fresh);
    if (farBehind(gv)) { resync(); if (GZVOTE) { syncVote(); syncRuleChange(); } return; }
    if (GZVOTE && match && gv.phase === 'round_end' && gv.rules) { match.rules = gv.rules; }   // 两局之间大家同意改了规则：这一盘接着打，规则换新
    renderOnlineBadges();
    if (GZVOTE) { syncVote(); syncRuleChange(); }
    if (online.idle) onlineStep();
    updateSettleWaiting();
  }

  /* 桌上放得比服务器慢太多（断线、切后台回来）：不再一张张补，直接按快照画到现在（2026-12-22 边界排查：以前补放十几秒到半分钟，
   * 轮到我了还点不动牌，钟走完就被代打）。估法和服务器一样：每条事件大概放多久，全放完比它估的（animUntil）晚 4 秒以上、
   * 而且攒了一墩多，才算；服务器一口气打完的（大家都托管）本来就排好了时间，照常慢慢放。
   * 刚从后台回来的 5 秒里不看时间，攒了一墩多就跳 */
  const STEP_MS = { deal: 4300, expose: 1800, play: 500, trick: 1050 };   // = zircon-urge lib/gongzhu-room.js 的 ANIM
  function farBehind(gv) {
    const q = online.queue;
    if (q.length <= 6 || online.pending >= 0 || !gv.animUntil) return false;
    if (Date.now() - backAt < 5000) return true;   // 刚从后台回来：攒了一墩多就直接跳
    const now = gv.paused && gv.pausedAt ? gv.pausedAt : srvNow();
    return now + q.reduce((a, e) => a + (STEP_MS[e.t] || 0), 0) - gv.animUntil > 4000;
  }
  let hidAt = 0, backAt = 0;   // 什么时候切走的 / 离开 3 秒以上后什么时候回来的
  document.addEventListener('visibilitychange', () => {   // 切到后台那段计时器被压慢，攒了一堆：回来先看要不要直接跳到现在
    if (document.hidden) hidAt = Date.now();
    else if (hidAt && Date.now() - hidAt > 3000) backAt = Date.now();
    if (!document.hidden && online && online.inGame && online.st && online.st.game && match && match.online && !match.lobby && farBehind(online.st.game)) resync();
  });

  /* ?gzwait（2026-12-12 用户：准备好开局时要有动画——头像移过去，再接发牌）：
   *   等人页上记下四家头像的位置和整块大厅（房号牌 / 规则 / 按钮，b 版还有那把牌背）；进了牌桌以后
   *   大厅那块原地淡出缩小，四家头像从大厅里的位置滑回牌桌上的座位（我那个从正下方中间滑到左下角、同时缩回原大小），
   *   名字 / 分数随后淡入；头像落定再接正常的发牌动画（落牌堆 → 洗牌 → 发牌）。只在这一盘第一局刚开时放
   *   2026-12-22 边界排查：「不明牌」的房间一开局就是 playing，这里原来写成了 'play'，第 1 局从来没放过发牌。这时机器人先手的话
   *   快照里桌上已经有牌，所以改从这一局的「发牌」那条事件放起（见 lobbyFly）；来晚了（服务器估的动画时间已过）就不放，直接按快照画 */
  function lobbySnap(gv) {
    const v = gv.round, ev0 = gv.log[0];
    if (gv.roundNo !== 1 || !v || v.trickNo > 1 || (gv.phase !== 'expose' && !(gv.phase === 'playing' && ev0 && ev0.t === 'deal')) || srvNow() > gv.animUntil || reduceMotion()) return null;
    const box = $('gzLobby');
    if (!box || box.hidden) return null;
    const pick = (l) => els.seats[l].querySelector('.gz-lobby-seat .gz-avatar');
    const av = [0, 1, 2, 3].map((l) => { const a = pick(l); return a ? a.getBoundingClientRect() : null; });
    const ghosts = [box].map((el) => {
      const r = el.getBoundingClientRect(), g = el.cloneNode(true);
      g.removeAttribute('id'); g.hidden = false; g.classList.add('gzw-ghost');
      Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', transform: 'none', margin: '0', zIndex: '40', pointerEvents: 'none', display: getComputedStyle(el).display });
      return g;
    });
    return { av, ghosts };
  }
  function lobbyFly(f) {
    const my = online, tk = token;
    my.idle = false;   // 动画期间来的新事件先排着，动画完按最新快照重画
    const replay = my.st.game.phase === 'playing';
    if (replay) { match.round.trick = []; busy = true; stopClock(); }   // 桌上已经出的牌先收起，发完牌再一张张放
    ov.deal = { have: [0, 0, 0, 0], mine: [], skip: false };   // 手牌 / 别家张数先空着，等发牌
    renderAll();
    els.app.classList.add('gzw-flying');
    // 刚才 resync 已经把「第一次碰到明牌？」小提示弹出来了：先收起、记号退回去，发完牌最后那次重画再弹
    if (exposeTip && !exposeTip.hidden) { hideExposeTip(); try { localStorage.removeItem(EXPOSE_TIP_KEY); } catch (_) { /* ignore */ } }
    f.ghosts.forEach((g) => {
      els.app.appendChild(g);
      g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => g.remove());
    });
    const D = 620;
    els.seats.forEach((el, l) => {
      const a = el.querySelector('.gz-avatar'), o = f.av[l];
      if (a && o) {
        const n = a.getBoundingClientRect();
        const dx = o.left + o.width / 2 - (n.left + n.width / 2), dy = o.top + o.height / 2 - (n.top + n.height / 2), k = o.width / (n.width || 1);
        a.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }, { transform: 'none' }], { duration: D, easing: 'cubic-bezier(.5,0,.2,1)' });
      }
      el.querySelectorAll('.gz-name-line, .gz-caps, .gz-backs, .gz-shown').forEach((x) => x.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: D + 180, easing: 'ease-out' }));
    });
    setTimeout(() => {
      if (online !== my || token !== tk) { els.app.classList.remove('gzw-flying'); return; }
      ov.deal = null;
      const log = my.st.game && my.st.game.log;
      if (replay && log && log[0] && log[0].t === 'deal') { my.applied = log[0].n - 1; my.queue = log.slice(); onlineStep(); return; }
      // 明牌键等发完牌、最后按快照重画时再露（resync 已经把它们摆上了，发牌这几秒先藏着）
      const t2 = token;
      dealIntro().then(() => { els.app.classList.remove('gzw-flying'); if (t2 === token && online === my && my.inGame && match && match.online) resync(); });
    }, D + 60);
  }

  function enterGameView() {
    online.inGame = true;
    renderWatchUi();
    if (els.dialog.querySelector('[data-sheet="rules"]')) closeDialog();
    els.app.classList.remove('is-lobby');
    $('gzLobby').hidden = true;
    buildSeats();
  }

  /* 按快照直接画出当前局面（不播动画）：刚进来、断线回来、或者播完对不上时 */
  function resync() {
    const gv = online.st.game;
    clearScene();
    stopClock();
    busy = true; selected = -1; exposePick = [];
    if (online.exposeSent !== exposeKey(gv)) ov.held = [];
    online.queue = []; online.applied = gv.seq; online.pending = -1;
    const ended = gv.phase === 'round_end' || gv.phase === 'match_end';
    match = {
      online: true, matchNo: gv.matchNo, rules: gv.rules, team: gv.team && TM ? {} : undefined, totals: rot(gv.totals), roundNo: gv.roundNo,
      round: ended || !gv.round ? null : mirrorFromSnapshot(gv), exposing: [], preplay: gv.phase === 'expose',
      last: gv.last && gv.last.roundNo ? { roundNo: gv.last.roundNo, scores: rot(gv.last.scores), captured: rot(gv.last.captured), ctx: gv.last.ctx,
        myEx: !!(ended && gv.round && gv.round.exposed.some((e) => loc(e[1]) === 0)) } : null,   // 这一局我明过牌没有（战绩、任务要用）
      over: gv.phase === 'match_end', losers: (gv.losers || []).map(loc), tutorial: false,
      revSubs: (gv.subs || []).slice(),   // 我不在时系统替我出的牌（服务器记着），复盘不算到我头上
      finStep: gv.endedBy === 'host' ? gv.roundNo : 0,   // 房主叫停的：最后一局的结算页早看过了，直接是领奖台
    };
    if (match.last) keepRoundCaps(gv.matchNo, match.last);
    if (match.last) statsNote(!ended);   // 刷新 / 重连回到局终：这一局补记（按局号去重）
    closeDialog();
    renderAll();
    renderOnlineBadges();
    if (ended) online.readySent = !!(gv.ready && gv.ready[online.mySeat]);
    if (ended && match.last) showSettlement();
    onlineIdle();
  }

  /* 别家没亮的手牌用占位 HIDDEN 顶着（只用来数张数）。占位必须不属于任何花色：
   * 早先用 -1，可 suitOf(-1) 算出来是 0（♠）——♠ 领出时别家垫牌，规则引擎以为他手里还有 ♠、判「必须跟牌」，
   * 这一手就对不上、整桌按快照重画（这一轮的收牌动画直接跳过，看着像牌被别人吃了）。 */
  const HIDDEN = 52;

  function mirrorFromSnapshot(gv) {
    const v = gv.round;
    const exposed = v.exposed.map(([c, s]) => [c, loc(s)]);
    const hands = [0, 1, 2, 3].map((l) => {
      if (l === 0 && (!online.watching || v.hand.length)) return v.hand.slice();   // 观战：那一家公开了手牌才有
      const known = exposed.filter(([c, o]) => o === l && !v.played[c]).map(([c]) => c);
      return known.concat(new Array(Math.max(0, v.counts[srv(l)] - known.length)).fill(HIDDEN));
    });
    const r = R.createRound(hands, loc(v.leader), v.mustLead, gv.rules);
    Object.assign(r, {
      exposed, led: v.led.slice(), firstOfSuit: v.firstOfSuit, turn: loc(v.turn), trickNo: v.trickNo,
      trick: v.trick.map((p) => ({ seat: loc(p.seat), card: p.card })),
      captured: rot(v.captured).map((c) => c.slice()),
      history: v.history.map((h) => ({ leader: loc(h.leader), winner: loc(h.winner), plays: h.plays.map((p) => ({ seat: loc(p.seat), card: p.card })) })),
      voids: rot(v.voids).map((x) => x.slice()),
      pigTaker: v.pigTaker < 0 ? -1 : loc(v.pigTaker),
      played: v.played.slice(),
    });
    return r;
  }

  /* 别家打出某张牌之前：把一个占位换成这张牌，规则引擎才认 */
  function ensureCard(r, l, c) {
    if (l === 0 && !online.watching) return;
    const h = r.hands[l];
    if (h.includes(c)) return;
    const i = h.indexOf(HIDDEN);
    if (i >= 0) h[i] = c; else h.push(c);
  }

  function sameAsSnapshot(r, gv) {
    const v = gv.round;
    if (!v) return true;
    // 观战、那一家没公开：只对张数（本地手里只能是牌背 + 亮出来的牌，公开后又关掉就得重画）
    if (online.watching && !v.hand.length) {
      return r.hands[0].length === v.counts[srv(0)] && r.hands[0].every((c) => c === HIDDEN || isExposedCard(c)) &&
        r.trickNo === v.trickNo && r.trick.length === v.trick.length && r.turn === loc(v.turn);
    }
    const a = r.hands[0].slice().sort((x, y) => x - y).join();
    const b = v.hand.slice().sort((x, y) => x - y).join();
    return a === b && r.trickNo === v.trickNo && r.trick.length === v.trick.length && r.turn === loc(v.turn);
  }

  // 一条事件出错就整体按快照重画，不让一处对不上卡死整桌
  function safely(fn) { return () => { try { fn(); } catch (e) { console.warn('[gongzhu] 联机事件对不上，按快照重画', e); resync(); } }; }

  function onlineStep() {
    if (!online || !match || !match.online || match.lobby) return;
    const ev = online.queue.shift();
    if (!ev) { onlineIdle(); return; }
    online.idle = false;
    online.applied = ev.n;
    stopClock();
    safely(() => {
      const r = match.round;
      if (ev.t === 'deal') {
        match.revSubs = [];
        closeReview(); closeDialog();
        const gv = online.st.game;
        const blank = () => new Array(13).fill(HIDDEN);
        match.roundNo = ev.roundNo; match.over = false; match.losers = [];
        match.round = R.createRound([gv.dealt ? gv.dealt.slice() : blank(), blank(), blank(), blank()], loc(ev.leader), ev.mustLead, match.rules);
        match.exposing = []; match.preplay = true;
        selected = -1; exposePick = []; ov.held = []; busy = true; online.readySent = false;
        if (DEAL_FX && !watching()) {
          const t2 = token;   // 发牌半路按快照重画过（手机卡、切出去再回来）：桌子已经接着走了，这里不能再推一次，不然两条线一起推，牌对不上、最后四张留在桌上（2026-12-26 刁钻测试）
          dealIntro().then(() => { els.app.classList.remove('gzw-flying'); if (t2 === token && match && match.online) schedule(step, 120); });
          return;
        }
        els.app.classList.remove('gzw-flying');
        renderAll();
        snd('deal');
        schedule(step, 450);
        return;
      }
      if (!r) { resync(); return; }
      if (ev.t === 'expose') {
        for (const [c, s] of ev.exposed) { const l = loc(s); ensureCard(r, l, c); R.expose(r, l, c); }
        match.exposing = []; match.preplay = false; ov.held = [];
        renderSeats(); renderHand();
        ev.exposed.forEach((_, i) => snd('stamp', i * 160));
        schedule(step, 900);
        return;
      }
      if (ev.t === 'play') {
        match.preplay = false;   // 没人明牌时服务器不发 expose 事件，第一张牌就是开打
        if (match.exposing.length) { match.exposing = []; exposePick = []; busy = true; renderSeats(); renderHand(); }   // 我没表态就开打了（到点 / 托管）：「明牌」「不明牌」跟着收，别留到这几张播完（2026-12-27 刁钻测试第三十四轮）
        const l = loc(ev.seat);
        if (l === 0 && online.pending === ev.card) { online.pending = -1; schedule(step, 0); return; }   // 我刚出的，已经先播过了
        if (l === 0) { online.pending = -1; selected = -1; (match.revSubs = match.revSubs || []).push(ev.card); }   // 不是我点的 = 托管 / 超时服务器替我出的：复盘不算到我头上
        ensureCard(r, l, ev.card);
        schedule(safely(() => commit(l, ev.card)), l === 0 && !online.watching ? 0 : seatIsBot(l) ? pace().aiMin : 160);
        return;
      }
      if (ev.t === 'round') {
        const gv = online.st.game;
        match.totals = rot(ev.totals);
        match.last = { roundNo: ev.roundNo, captured: r.captured.map((c) => c.slice()), scores: rot(ev.scores), ctx: R.scoreCtx(r), myEx: r.exposed.some((e) => e[1] === 0) };
        match.exMe = exMine(null, { matchNo: gv.matchNo, roundNo: ev.roundNo });
        if (GZREV && !online.watching) match.last.rv = revOf(r, match.revSubs || []);
        keepRoundCaps(gv.matchNo, match.last);
        match.round = null;
        match.over = gv.phase === 'match_end' && gv.roundNo === ev.roundNo;
        match.losers = match.over ? (gv.losers || []).map(loc) : [];
        statsNote();
        online.readySent = false;
        renderOnlineBadges();
        // 和单机一样：等最后一轮的本局分翻完，再在桌上把累计分数完，停一下才出结算页
        schedule(() => settleOnTable(() => { if (match.over) matchEndSound(); else roundEndSound(online.watching ? 0 : match.team ? teamLead(match.last.scores) : match.last.scores[0]); showSettlement(); step(); }), pace().roundEnd);
        return;
      }
      schedule(step, 0);   // trick：收牌动画在第四张牌的 commit 里已经播了
    })();
  }

  /* 事件播完了：按快照决定现在能不能动、钟走给谁 */
  function onlineIdle() {
    online.idle = true;
    const gv = online.st && online.st.game;
    if (!gv || !match || !match.online) return;
    if (gv.phase === 'match_end' && !match.over && !match.round) {   // 「不设终点」被房主叫停
      match.over = true;
      match.losers = (gv.losers || []).map(loc);
      statsNote();
      if (match.last) match.finStep = match.last.roundNo;   // 这一局的结算页大家刚看过：直接上领奖台
      showSettlement();   // 2026-12-22 边界排查：以前只在结算页还开着时换成盘终，回了牌桌的人（房主点「结束这一盘」必须先回牌桌）只剩一张空桌
    }
    if (online.pending >= 0) { busy = true; renderHand(); return; }   // 等服务器确认我刚出的牌
    const r = match.round;
    if (!r) { updateSettleWaiting(); if (GZVOTE) { syncVote(); syncRuleChange(); } return; }
    if (!sameAsSnapshot(r, gv)) { resync(); return; }
    if (gv.phase === 'expose') {
      // 每个真人都要表态（没有可明的牌也点一下「不明牌」），亮牌阶段长短才不会泄露谁有特殊牌
      // 我已经点过（请求还在路上）：服务器在收到之前发出的快照仍写着「没表态」，不能凭它再把按钮弹出来
      let mine = !!(gv.expose && !gv.expose.decided) && online.exposeSent !== exposeKey(gv);
      // 2026-11-30 用户：手里一张能明的牌都没有，就别问了——直接替我回「不明牌」（服务器照旧等所有真人交齐或 15 秒到点）
      // ?gzthink=b：照样问我（「明牌」灰着）；?gzthink=a：过一两秒再替我回，别家头像上的「…」才不会一下就停、露出我没牌
      if (mine && !gv.paused && !(gv.expose.mine || []).length && GZTHINK !== 'b') {
        const key = online.exposeSent = exposeKey(gv);
        if (GZTHINK) setTimeout(() => { const g2 = online && online.st && online.st.game; if (g2 && g2.phase === 'expose' && !g2.paused && exposeKey(g2) === key && !(GZTIP && g2.expose && g2.expose.decided)) onlineAct('expose', { cards: [] }); }, 900 + Math.random() * 2300);
        else onlineAct('expose', { cards: [] });
        mine = false;
      }
      match.exposing = mine ? [0] : []; match.preplay = true;
      if (!online.watching && gv.expose) { const sh = gv.expose.held || []; ov.held = ov.held.concat(sh.filter((c) => !ov.held.includes(c))); }   // 我已经明了的，还能追加的、定下来等别人的都算（刷新 / 重连回来也在）
      busy = !mine;
      renderSeats(); renderHand();
      if (gv.paused) { busy = true; match.exposing = []; renderHand(); }   // 房主暂停：服务器不收，先别让我点
      // 房主暂停：钟停在那一刻（以前这一步漏了，圈照样走完、最后五秒的滴答声一直响到继续）；我不用表态了（托管 / 在另一台设备上点过）：钟收掉，不然滴答声照响（2026-12-27 刁钻测试第三十五轮）
      if (mine) { startClock(0, null, remainMs(gv), EXPOSE_MS); if (gv.paused) holdClock(); else { dingMyTurn(); maybeExposeTip(); } }
      else stopClock();
      othersExposeHint();
      return;
    }
    match.exposing = []; match.preplay = false;
    othersExposeHint();
    if (gv.phase !== 'playing') return;
    busy = !(r.turn === 0 && gv.legal.length > 0) || !!gv.paused;   // 房主暂停：谁都不能出
    renderSeats(); renderHand();
    if (!busy && playQueued()) return;
    startClock(r.turn, null, remainMs(gv), gv.turnSec * 1000);
    if (gv.paused) holdClock();   // 暂停：钟停在暂停那一刻（继续时服务器把截止时刻整体后移，按新快照重新走）
    else if (!busy) dingMyTurn();
  }
  function exposeKey(gv) { return gv.matchNo + ':' + gv.roundNo; }
  // 这一局明不明是不是我自己点的（复盘看明牌要用，见 match.exMe）：联机记在这个标签页里，中途刷新 / 重新同步也不丢。exMine(true / false) 记，exMine() 查
  function exMine(on, gv) {
    const k = online.st.code + ':' + exposeKey(gv || online.st.game);
    try { if (on != null) sessionStorage.setItem('gz.exme.v1', on ? k : ''); return sessionStorage.getItem('gz.exme.v1') === k; } catch (_) { return false; }
  }

  /* 明牌阶段我已经表过态（或没牌可明、没被问），别人还在想：桌子正中写一句「等其他玩家决定明牌」带倒数，
   * 不然桌上什么都不动，看着像卡住了。每半秒自己看一眼，阶段一过（或开始播事件 / 暂停）就自己撤掉。 */
  let exposeWaitT = 0;
  function othersExposeHint() {
    const gv = online && online.st && online.st.game;
    if (GZTHINK) { onlineThink(gv); return; }
    let el = els.center.querySelector('.gz-expose-wait');
    const on = !!(gv && match && match.online && match.round && online.idle && gv.phase === 'expose' && !gv.paused && !exposingMe());
    if (!on) { if (el) el.hidden = true; clearInterval(exposeWaitT); exposeWaitT = 0; return; }
    if (!el) { el = document.createElement('div'); el.className = 'gz-expose-wait'; el.setAttribute('role', 'status'); els.center.appendChild(el); }
    const sec = Math.ceil(remainMs(gv) / 1000);
    const text = '等其他玩家决定明牌' + (sec > 0 ? ' · ' + sec : '…');
    if (el.textContent !== text) el.textContent = text;
    el.hidden = false;
    if (!exposeWaitT) exposeWaitT = setInterval(othersExposeHint, 500);
  }
  /* ?gzthink 联机：服务器（zircon-urge 新版）下发 expose.waiting = 还没表态的座位；老服务器没有这个字段就当别家都还在想。
   * 已经表完的（机器人、秒回的）也先假装想 0.9–3.2 秒（从我看到这一阶段算起），之后才停 */
  function onlineThink(gv) {
    const on = !!(gv && match && match.online && match.round && online.idle && gv.phase === 'expose');
    if (!on) { setThinking([]); clearInterval(exposeWaitT); exposeWaitT = 0; return; }
    const key = exposeKey(gv), now = performance.now();
    if (think.key !== key) { think.key = key; think.ends = [0, 1, 2, 3].map(() => now + 900 + Math.random() * 2300); }
    const waiting = gv.expose && Array.isArray(gv.expose.waiting) ? gv.expose.waiting.map(loc) : null;
    setThinking([1, 2, 3].filter((s) => !waiting || waiting.includes(s) || now < think.ends[s]));
    if (!exposeWaitT) exposeWaitT = setInterval(othersExposeHint, 300);
  }
  // 倒计时还剩多久：服务器的截止时刻（出牌时它比我这边多等一截宽限，先让我自己的钟走完；
  // 宽限由服务器按网络给、随视图下发 game.grace，老后端没有这个字段 = 3 秒）
  function remainMs(gv) {
    if (!gv.deadline) return 0;
    // 明牌也要留这一截（2026-12-27 第六十七轮刁钻测试）：以前圈走完就是服务器到点，踩着最后半秒点「明牌」、路上晚一点就白点了；明牌一律 15 秒
    const ex = gv.phase === 'expose', grace = gv.phase === 'playing' || ex ? (gv.grace > 0 ? gv.grace : 3000) : 0;
    const now = gv.paused && gv.pausedAt ? gv.pausedAt : srvNow();   // 暂停中：钟停在暂停那一刻
    const left = gv.deadline - now - grace;
    return Math.min(Math.max(left, 0), ex ? EXPOSE_MS : Math.max(gv.turnSec, 15) * 1000);
  }

  function onlinePlaySelected() {
    if (exposingMe()) {
      if (busy || !exposePick.length) return;
      exMine(true);
      const cards = ov.held.concat(exposePick.filter((c) => !ov.held.includes(c)));
      exposePick = [];
      if (canExposeMore(cards)) {   // 还有能明的：先交这几张（带 more，服务器不算我表完），钟接着走
        ov.held = cards.slice();
        snd('stamp');
        renderHand(); renderSeats();
        onlineAct('expose', { cards, more: true });
        return;
      }
      busy = true; match.exposing = []; ov.held = cards.slice();
      online.exposeSent = exposeKey(online.st.game);
      stopClock(); renderHand();
      onlineAct('expose', { cards });
      othersExposeHint();
      return;
    }
    const r = match.round;
    if (busy || !r || r.turn !== 0 || selected < 0 || !R.legalFor(r, 0).includes(selected)) return;
    const card = selected;
    busy = true;
    online.idle = false;
    online.pending = card;
    const at = { trick: r.trickNo, round: match.roundNo };   // 这张是在第几局第几墩点的：晚到了、已经被代打过，新服务器就不会把它算到后面一墩（老服务器不看）
    commit(0, card);   // 先在本地打出去（不等网络），服务器确认后那条出牌事件就跳过
    onlineAct('play', Object.assign({ card }, at));
  }

  /* 结算页 / 领奖台开着时有人改名字、换头像：牌桌上换了，盖在上面的这一页也跟着换（2026-12-26 刁钻测试） */
  function dlgSeats(names, faces) {
    for (let l = 0; l < 4; l++) {
      const at = '[data-seat="' + l + '"]', all = (q, f) => els.dialog.querySelectorAll(q).forEach(f);
      if (names[l] !== NAMES[l]) all(at + ' :is(.gzb-nt, .gz-fin-nt)', (n) => { n.textContent = NAMES[l]; });
      if (faces[l] !== AVATARS[l]) all(at + ' :is(.gzb-av, .gz-fin-face), .gztm-av' + at + ' > i', (n) => { const h = faceHtml(AVATARS[l]); n.innerHTML = match.team ? TM.dress(h, l % 2) : h; });
    }
  }

  /* 牌桌上的名字 / 头像 / 状态小签：掉线、已离开（机器人代打）；托管是头像右下角的小机器人 */
  const EYE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  function renderOnlineBadges() {
    if (!online || !online.inGame) return;
    const g = online.st.game;
    for (let l = 0; l < 4; l++) {
      const p = playerAt(srv(l));
      const el = els.seats[l];
      const name = el.querySelector('.gz-name');
      if (name && name.textContent !== NAMES[l]) name.textContent = NAMES[l];
      const face = el.querySelector('.gz-av-face');
      if (face && face.dataset.v !== AVATARS[l]) { face.innerHTML = faceHtml(AVATARS[l]); face.dataset.v = AVATARS[l]; }
      const line = el.querySelector('.gz-name-line');
      let tag = line && line.querySelector('.gz-tag');
      // 托管不写字：和我自己托管一样，头像右下角挂一枚小机器人
      const auto = !!(p && !p.left && g && g.auto[p.seat]);
      // 机器人不再把档位写进名字：名字旁边一个小签写「入门 / 普通 / 高手」
      const text = !p ? '' : p.left ? '已离开' : auto ? '' : p.isAi ? (EMO_B ? '' : TIER_LABELS[p.aiLevel] || '') : !p.online ? '掉线' : '';
      if (line && !tag && text) { tag = document.createElement('span'); tag.className = 'gz-tag'; line.appendChild(tag); }
      if (tag) { tag.textContent = text; tag.hidden = !text; tag.classList.toggle('is-level', !!(p && p.isAi && !p.left)); }
      el.classList.toggle('is-auto', auto);
      // 头像旁「眼睛 + 数字」：有几个观战的人站在这一家身后看
      const eyes = (online.st.spectators || []).filter((x) => x.online && (x.view | 0) === srv(l)).length;
      const av = el.querySelector('.gz-avatar');
      let eb = av && av.querySelector('.gz-eyes');
      if (av && !eb && eyes) { eb = document.createElement('span'); eb.className = 'gz-eyes'; eb.innerHTML = EYE_SVG + '<b></b>'; av.appendChild(eb); }
      if (eb) { eb.hidden = !eyes; eb.querySelector('b').textContent = eyes; }
      if (av) av.setAttribute('aria-label', eyes ? eyes + ' 人在这一家身后观战' : '');
      if (l > 0) { if (auto) el.setAttribute('aria-label', NAMES[l] + '（托管中）'); else el.removeAttribute('aria-label'); }
      if (hostPv) hostPv.badge(l, el, p);
    }
    renderReadyMarks();
    if (rimPv) rimPv.sync();
  }
  /* 两局之间：点了准备的人，头像右上角挂一枚小勾，和开局前等人页是同一枚（2026-12-24 用户报：自己已经准备了，头像上没有标识）。
   * 自己点了马上挂，不等服务器回话；机器人不挂（等人页也不挂）；桌上还在放最后几墩时先不挂，发下一局牌时摘掉。?gzrdy=0 回旧 */
  const GZRDY = new URLSearchParams(location.search).get('gzrdy') !== '0';
  function renderReadyMarks() {
    if (!GZRDY || !online || !online.inGame || !online.st) return;
    const g = online.st.game;
    const between = !!(g && g.phase === 'round_end' && match && match.online && !match.round && !match.over);
    for (let l = 0; l < 4; l++) {
      const p = playerAt(srv(l)), av = els.seats[l].querySelector('.gz-avatar');
      if (!av) continue;
      const mine = l === 0 && !online.watching, human = between && !!p && !p.isAi && !p.left;
      // 2026-12-25：准备能取消了，自己那枚只看自己点成什么样（不等服务器）；在看复盘的人挂复盘的图标，大家知道在等谁
      const on = !human ? '' : !mine && g.rev && g.rev[p.seat] ? 'rev' : (mine ? online.readySent : g.ready && g.ready[p.seat]) ? 'rdy' : '';
      const m = readyMark(av, on);
      const eb = av.querySelector('.gz-eyes');
      if (m) m.classList.toggle('is-low', !l && !!(eb && !eb.hidden));   // 我头像正上方有「眼睛 + 数字」（有人观战）：小勾让到右下角；别家的眼睛在左下角，不用让
      const row = els.dialog.querySelector('.gzb-row[data-seat="' + l + '"] .gzb-avw');   // 结算页盖住了牌桌：那一行的头像上也挂
      if (row) readyMark(row, on);
    }
  }
  function readyMark(box, k) {
    let m = box.querySelector('.gzl-rdy');
    if (m && m.dataset.k !== k) { m.remove(); m = null; }
    if (!k || m) return m;
    box.insertAdjacentHTML('beforeend', '<i class="gzl-rdy' + (k === 'rev' ? ' is-rev' : '') + '" data-k="' + k + '" role="img" aria-label="' + (k === 'rev' ? '在看复盘' : '已准备') + '">' + (k === 'rev' ? REV_IC : RDY_IC) + '</i>');
    return box.lastElementChild;
  }

  /* ───── 联机 · 结算页 ───── */

  const SIT_BTN = '<button type="button" class="gz-btn gz-btn-primary" data-act="sit" data-autofocus>坐下</button>';
  function onlineSettleActions() {
    // 盘终（2026-12-22 边界排查）：不是房主的也给一颗「主页面」——以前那一页只写着等房主，一个能点的键都没有。
    // 房主：真人不到两个时「再来一盘」开不了（服务器不收），不给，换成「主页面」
    if (online.watching) {
      return '<span class="gz-wait' + (match.over && online.st.seatOpen ? ' is-line' : '') + '" data-wait>' + (match.over ? '等房主回到房间…' : waitingText()) + '</span>' + (match.over ? quitBtn() : '') +
        (online.st.seatOpen ? SIT_BTN : '');
    }
    if (match.over) {
      // 房主：回到房间（可以改规则、换人）或者直接再来一盘（座位、机器人、规则都不变；离开的座位换成机器人）
      if (!isHost()) return '<span class="gz-wait" data-wait>等房主回到房间…</span>' + quitBtn();
      return othersHere() ? '<button type="button" class="gz-btn" data-act="rematch">回到房间</button>' +
        '<button type="button" class="gz-btn gz-btn-primary" data-act="again" data-autofocus' + (someReviewing() ? ' disabled' : '') + '>' + againLabel() + '</button>'
        : quitBtn() + '<button type="button" class="gz-btn gz-btn-primary" data-act="rematch" data-autofocus>回到房间</button>';
    }
    return (GZQUIT ? quitBtn() : '') + endMatchBtn('data-act') + readyBtn('data-act', ' data-autofocus');
  }
  /* 准备 ⇄ 取消准备（2026-12-25 用户：点了准备要能换回没准备），结算页和牌桌正中同一颗：没准备 = 红底「准备下一局」，准备了 = 浅底「取消准备」。
   * 视图里有 rev 的服务器才收得回；老服务器照旧灰着写「已准备…」 */
  // 分数刚清零、第 1 局还没发牌（服务器 holdFirst）：没有结算页，牌桌正中等大家准备（2026-12-26 用户：清零通过之后直接开局，算 Bug）
  function notBegun() { return !!(match && match.online && !match.lobby && !match.round && !match.over && match.roundNo === 0); }
  const canUnready = () => !!(online.st.game && online.st.game.rev);
  function readyLook() {
    const on = online.readySent, back = on && canUnready();
    return { text: !on ? (notBegun() ? '准备' : ROOM2 ? '准备下一局' : '下一局') : back ? '取消准备' : waitingText(), off: on && !back, on: back };
  }
  function readyBtn(key, more) {
    const k = readyLook();
    return '<button type="button" class="gz-btn gz-btn-primary' + (k.on ? ' is-on' : '') + '" ' + key + '="ready"' + (more || '') + (k.off ? ' disabled' : '') + '>' + esc(k.text) + '</button>';
  }
  function toggleReady() {
    if ((online.readySent && !canUnready()) || performance.now() - (online.readyAt || -999) < 500) return;   // 连点两下算一下，别刚准备就取消了
    online.readyAt = performance.now();
    setReady(!online.readySent);
  }
  function setReady(on) {
    online.readySent = on;
    seatAct('ready', canUnready() ? { on, v: online.st.version } : {});   // v：我点的时候看到的是哪一版，房主这时刚改了规则就不算数
    renderReadyMarks(); updateSettleWaiting();
  }
  // 房主打开「房间规则」「分数清零」：先收回自己的准备，不然别人这时点了准备，下一局就开了、单子跟着没了（2026-12-26 刁钻测试，同「结束这一盘」）
  function holdReady() { if (canPropose() && online.readySent && canUnready()) setReady(false); }
  /* 两局之间我自己的动作（准备 / 取消准备 / 开关复盘）一个一个送：连着点几下时后面的不会先到。轮到时牌局已经走到下一步了就不送 */
  function seatAct(action, body, onFail) {
    const my = online, stage = stageOf(my);
    my.seatBusy = (my.seatBusy || 0) + 1;
    const done = () => { my.seatBusy--; };
    my.seatQ = (my.seatQ || Promise.resolve()).then(() => (online === my && stageOf(my) === stage ? onlineAct(action, body, onFail) : null));
    my.seatQ.then(done, done);
  }
  /* 打开 / 关上复盘告诉服务器：看着的时候算没准备，看完自己再点。没送到的、刷新页面丢了的，下次来新状态时再对一次（见 updateSettleWaiting） */
  function reviewing(on) {
    const my = online, g = my && my.st && my.st.game;
    if (!g || !g.rev || my.watching || !settledHere(g)) return;
    my.revSaid = on;
    if (on) my.readySent = false;
    seatAct('review', { on }, (e) => { if (netErr(e)) my.revSaid = null; });
    renderReadyMarks(); updateSettleWaiting();
  }
  // 盘终有人还在看复盘：房主的「再来一盘」先等着（掉线的不等；真不想等，「回到房间」照样能点，也不会关掉他的复盘）
  function someReviewing() {
    const g = online.st.game;
    return !!(g && g.rev && online.st.players.some((p) => g.rev[p.seat] && p.online && p.id !== online.st.me));
  }
  const againLabel = () => (someReviewing() ? '有人在看复盘…' : '再来一盘');
  /* 「不设终点」的房间：房主叫停，按累计分上领奖台。2026-12-25 用户：原来要先关掉结算页、再去菜单里找，直接放在房主的结算页上；
   * 关掉结算页以后牌桌正中也有一颗。确认框开着时先把自己的「准备」收回，不然别人这时点了准备，下一局就开了 */
  const canEndMatch = () => !!(settleClosable() && !notBegun() && isHost() && !online.watching && match.rules.end === 'none');
  const endMatchBtn = (key) => '<button type="button" class="gz-btn" ' + key + '="end-match"' + (canEndMatch() ? '' : ' hidden') + '><svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + window.GZIC.p.end + '</svg>结束这一盘</button>';
  // 有这颗键时（has-end）：它和「主页面」「复盘」站一排，「准备下一局」自己占一整行；牌桌正中同样排（用户 12-25：单独一颗小圆条挂在角上 / 吊在底下不好看）
  function syncEndMatch() {
    const eb = els.dialog.querySelector('[data-act="end-match"]');
    if (!eb) return;
    eb.hidden = !canEndMatch();   // 房主换了人 / 改了终点
    eb.parentNode.classList.toggle('has-end', !eb.hidden);
  }
  function askEndMatch() {
    if (online.readySent && canUnready()) setReady(false);
    showReset(true);
  }
  function waitingText() {
    const g = online.st.game;
    if (!g || !g.ready) return '等其他人…';
    const names = [0, 1, 2, 3].filter((s) => !g.ready[s]).map((s) => (playerAt(s) || { nick: '' }).nick).filter(Boolean);
    // 见 GZNM6：不列等谁（名字一多就超出按钮）；省略号就是在等其他人。观战的没有准备这回事
    if (GZNM6 && names.length) return online.watching ? '等大家准备…' : '已准备…';
    return names.length ? '等' + names.join('、') + '…' : '马上开始…';
  }
  function bindOnlineSettle(d) {
    d.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'ready') toggleReady();
      if (act === 'end-match') askEndMatch();
      if (act === 'rematch' || act === 'again') POP.wait(b, () => onlineAct(act));
      if (act === 'sit') watchSit(null, b);
      if (act === 'quit') { if (GZLEAVE) goHomeOnline(); else askQuitOnline(); }
    }));
  }
  /* ?gzquit=b 联机退出：确认后座位交给机器人打完这一盘、输赢照算；记下房间，主页面「联机」可以回来接着打 */
  function othersHere() {
    const st = online && online.st;
    return !!(st && st.players.some((p) => !p.isAi && !p.left && p.id !== st.me));
  }
  function askQuitOnline(title, okLabel) {
    const alone = !othersHere();
    askConfirm(title || '退出这一盘？', alone ? '房间里只剩你一个人，退出后这一盘就散了' : '机器人会替你打完，输赢照算。这一盘打完之前，回主页面点「联机」还能回来接着打',
      okLabel || '退出', () => quitOnline(alone));
  }
  function quitOnline(alone) {
    const my = online;
    if (!my) return;
    const keep = !alone && match && match.online && !match.lobby && !my.watching && !match.over;
    leaveOnline(null, true, () => { writeLeftRoom(keep ? { code: my.code, token: my.token, at: Date.now(), seats: seatsOf(my.st) } : null); showCover(); });
  }
  // 主页面「联机」回到退出过的那一盘：一盘还没打完、我的座位还是「已离开」，就按房号进去拿回原座位；否则告诉他打完了
  async function rejoinLeft(lr) {
    let res = null;
    try { res = await withConn('正在回到房间…', () => NET.once(lr.code, lr.token, true)); } catch (e) {
      if (movedAway(e)) { writeLeftRoom(null); liveRoom = null; joinByCode(lr.code, 'play').catch((x) => showCover(NET.message(x))); }   // 离开以后在别的设备上打过
      else if (roomGone(e)) { writeLeftRoom(null); liveRoom = null; showCover('那一盘已经散了'); }
      else showCover('连不上服务器，过一会儿再试');
      return;
    }
    const st = res && res.state, g = st && st.game;
    const me = st && st.players && st.players.find((p) => p.id === st.me);
    writeLeftRoom(null); liveRoom = null;
    if (!st || st.phase === 'lobby' || !g || g.phase === 'match_end' || !me || !me.left) { showCover('那一盘已经打完了'); return; }
    try { await joinByCode(lr.code, 'play'); } catch (e) { showCover(NET.message(e)); }
  }
  /* ───── ?gzleave=b：回到主页面 / 离开房间 分开 ───── */
  // 回到主页面：座位留着。一局正打着、我没在托管：先开托管（机器人马上接手，不让别人干等），记下是我替自己开的，回来时收回
  function goHomeOnline() {
    const my = online;
    if (!my) return;
    const playing = !!(match && !match.lobby && !my.watching && !match.over && my.inGame);
    const autoOn = playing && !onlineAuto() && canAutoNow();   // 两局之间开不了托管（服务器不收），直接走
    const g = my.st && my.st.game;
    const unpause = isHost() && !!(g && g.paused);   // 我是房主、正暂停着：先替大家解开，不然一桌人干等到房主交接
    if (autoOn) netAuto.add(autoKey(my.code, g.matchNo, g.roundNo));
    // 点了准备又走：准备收回，别人不会对着空座位开局（2026-12-26 刁钻测试）。等人页也算；老服务器两局之间收不回，照旧
    const meHere = my.st && meIn(my.st);
    const unready = !my.watching && !!(my.st && (my.st.phase === 'lobby' ? meHere && meHere.ready : g && g.phase === 'round_end' && g.rev && (my.readySent || g.ready[my.mySeat])));
    leaveOnline(null, false, () => {
      liveRoom = { code: my.code, token: my.token, dev: my.dev, home: true, auto: autoOn, at: Date.now() };
      if (my.st) keepSeats(liveRoom, my.st);   // 四家头像、分数手上就有，直接留给「回到房间」卡
      const s = NET.readSession();
      if (!s || s.token === my.token) NET.writeSession(liveRoom);   // 别的标签页正在另一个房间：不顶掉它记着的
      showCover();
    });
    homeActs(my, (unpause ? [['pause', { on: false }]] : []).concat(unready ? [['ready', { on: false }]] : []).concat(autoOn ? [['auto', { on: true }]] : []));
  }
  /* 人已经回到主页面，那边的事接着交代完：没送到隔一会儿再发，前后约一分钟（2026-12-22 边界排查：以前要等送到了才走，
   * 断网时点「回到主页面」干等十几二十秒）。人又回到这个房间就不发了；回去那一刻正好送到的，替他收回来 */
  async function homeActs(my, acts) {
    const back = () => !!online && online.code === my.code;
    for (const [action, body] of acts) {
      for (let i = 0; i < 10 && !back(); i++) {
        try {
          await NET.act(my.code, my.token, action, body);
          if (action === 'auto' && back()) onlineAct('auto', { on: false });
          break;
        } catch (e) {
          if (!netErr(e) && e.status !== 429) break;
          await new Promise((r) => setTimeout(r, Math.min(8000, 600 * 2 ** i)));
        }
      }
    }
  }
  // 离开房间：真走了，回不来
  function askLeaveForGood() {
    const playing = !!(match && !match.lobby && !watching() && !match.over);
    const alone = !othersHere();
    const text = !playing ? '' : alone ? '房间里只剩你一个人，离开后这一盘就散了' : '离开后会交给笨笨的机器人代打哦，输赢照算';
    askLeave(text, (heir) => { writeLeftRoom(null); leaveOnline(null, true, null, heir); });
  }
  /* 房主离开、房里还有别的真人：确认弹窗里顺便选下一个房主（2026-12-26 用户）。点了谁，他直接成为房主；
   * 默认停在「随机」= 不指定，服务器从在线的人里抽一个。掉线的不能选。开着的时候有人进出、掉线，这一排跟着变 */
  let heirRow = null;
  function askLeave(text, go) {
    const others = () => (online && online.st && isHost() ? online.st.players.filter((p) => !p.isAi && !p.left && p.id !== online.st.me).sort((a, b) => a.seat - b.seat) : []);
    let pick = '';
    askConfirm('离开房间？', text, '离开', () => go(pick));
    if (!others().length) return;
    const box = subMask.firstChild, sec = document.createElement('div');
    sec.className = 'gzhr';
    box.querySelector('.gz-actions').before(sec);
    heirRow = () => {
      if (!sec.isConnected) { heirRow = null; return; }
      const list = others(), can = list.filter((p) => p.online);
      if (!can.some((p) => p.id === pick)) pick = '';
      const cell = (id, face, name, off) => '<button type="button" class="gzhr-o" data-heir="' + esc(id) + '" aria-pressed="' + (id === pick) + '"' + (off ? ' disabled' : '') + '><span class="gzhr-av">' + face + '</span><small>' + esc(name) + '</small>' + (off ? '<small class="gzhr-off">掉线</small>' : '') + '</button>';
      const html = list.length ? '<div class="gzl-sec"><span>下一个房主</span></div><div class="gzhr-row">' + cell('', NM2_DICE, '随机') + list.map((p) => cell(p.id, faceHtml(avatarOf(p)), p.nick, !p.online)).join('') + '</div>' : '';
      if (sec.dataset.h === html) return;
      sec.dataset.h = html; sec.innerHTML = html;
      sec.querySelectorAll('.gzhr-av + small').forEach((n) => {   // 一格放不下的名字先缩字，再放不下折成两行，别和旁边的叠在一起
        n.style.maxWidth = n.parentElement.clientWidth + 'px';
        shrinkName(n, 9, n);
        if (nameOver(n)) { n.innerHTML = halfName(n.textContent).map(esc).join('<br>'); n.style.fontSize = ''; shrinkName(n, 7, n); }
      });
    };
    sec.addEventListener('click', (e) => { const b = e.target.closest('[data-heir]'); if (b) { pick = b.dataset.heir; sec.querySelectorAll('[data-heir]').forEach((x) => x.setAttribute('aria-pressed', x === b)); } });
    heirRow();
  }
  // 从主页面回到记着的房间（回到主页面时替我开的托管，这时收回）
  async function backToRoom(lr) {
    if (lr.left) { rejoinLeft(lr); return; }
    const ok = await resumeOnline(lr);
    if (ok) { if (lr.auto && online && online.code === lr.code && (!GZTIP || onlineAuto())) onlineAct('auto', { on: false }); return; }
    if (!lr.gone) { showCover('连不上服务器，过一会儿再试'); return; }
    liveRoom = null; showCover('那个房间已经散了');
  }
  // 记着一个房间时要开新房间 / 进别的房间：先问一句，点了「离开」才把那边的座位交出去、再往下走。不用问就直接 then()
  // 真进了新房间才替他在旧的那边点「离开」（startOnline 里，2026-12-22 边界排查）：以前先离开再进，房号输错、没连上就两头都没了
  function dropHomeRoom(code, then) {
    const lr = liveRoom;
    if (!GZLEAVE || online || !lr || lr.code === code) { then(); return; }
    askConfirm('离开房间 ' + lr.code + '？', '你在那边的座位会交给机器人打完这一盘，之后就回不去了', '离开', () => {
      staleRoom = lr.left ? null : lr;
      then();
    });
  }
  /* ?gzswipe=b：不再记着那个房间——左滑清除、超过 2 小时、服务器说房间没了，都走这里。座位还是我的就替我点「离开」（机器人接着打），
   * 再把「联机」小黄点 / 小字收掉。quiet：房间本来就没了，不用再跟服务器说 */
  function forgetHomeRoom(quiet) {
    const lr = liveRoom;
    if (!lr) return;
    if (!quiet && !lr.left) NET.leave(lr.code, lr.token);
    const s = NET.readSession();
    if (s && s.code === lr.code) NET.writeSession(null);
    writeLeftRoom(null); liveRoom = null;
    const ob = $('gzCover').querySelector('[data-cover="online"]');
    if (ob) { ob.classList.remove('has-dot'); const sm = ob.querySelector('small'); if (sm && !HOME_B && sm.textContent.startsWith('回到房间')) sm.textContent = GZCOVER ? '' : '创建 / 加入房间'; }
  }
  // 回主页面那一刻记的时间；老版本记的没有时间，第一次看到时补上（从这会儿算 2 小时）
  function homeStale(s) {
    if (!GZSWIPE || !s || !s.home) return false;
    if (!s.at) { s.at = Date.now(); NET.writeSession(s); return false; }
    return Date.now() - s.at > HOME_TTL;
  }
  // 封面单子里输房号进房间（?gzleave=b）：输的就是记着的那个房间 → 当回到房间；记着别的房间 → 先问要不要离开那边（问了就不在单子上报错，出错弹一句）
  function coverJoin(c, m) {
    const lr = liveRoom;
    if (lr && lr.code === c && m !== 'watch') return backToRoom(lr);
    if (!lr || online) return joinByCode(c, m);
    dropHomeRoom(c, () => joinByCode(c, m).catch((e) => toast(NET.message(e))));
    return Promise.resolve();
  }
  /* 封面「联机」单子顶上那张「回到房间」卡要显示的：四家头像和累计分。
   * 2026-12-24 用户：点开单子先空一下才出头像，而且每次点开都重来。以前是点开了才去问服务器、问到的也不留。
   * 现在记在这个房间的记录里（liveRoom.seats，跟着 session / leftRoom 存本机，房间忘掉时一起没）：回主页面那一刻手上就有，直接留下；
   * 主页面一露出来、从后台切回来时先问好；点开单子立刻画记着的，同时再问一次，有变的那一格才换 */
  let homeAsk = { token: '', at: 0, run: null };   // 上一次问的：哪个房间、什么时候问到的、还没回来的那一问
  function seatsOf(st) {
    if (!st || !st.players) return null;
    const g = st.game, me = st.players.find((p) => p.id === st.me);
    const seat0 = me ? me.seat : 0;
    return [0, 1, 2, 3].map((k) => {
      const p = st.players.find((x) => x.seat === (seat0 + k) % 4);
      return p ? Object.assign({ face: avatarOf(p), me: k === 0, total: g && g.totals ? g.totals[p.seat] : null }, (g ? g.team : st.config.team) ? { tm: k % 2 + 1 } : null) : null;   // tm：组队时 1 = 我方、2 = 对方
    });
  }
  function keepSeats(lr, st) {
    const seats = seatsOf(st);
    homeAsk = { token: lr.token, at: Date.now(), run: null };
    if (JSON.stringify(seats) === JSON.stringify(lr.seats)) return;
    lr.seats = seats;
    const rec = lr.left ? readLeftRoom() : NET.readSession();
    if (!rec || rec.token !== lr.token) return;   // 这会儿记着的已经是别的房间
    rec.seats = seats;
    if (lr.left) writeLeftRoom(rec); else NET.writeSession(rec);
  }
  // 回 { players } 或 { gone: true }（房间没了）；问不到就是上次记着的。同一时间只问一条，5 秒内问过的不重问
  function homeRoomInfo() {
    const lr = liveRoom;
    if (!lr) return Promise.resolve(null);
    if (homeAsk.token === lr.token) {
      if (homeAsk.run) return homeAsk.run;
      if (Date.now() - homeAsk.at < 5000) return Promise.resolve({ players: lr.seats });
    }
    const ask = homeAsk = { token: lr.token, at: 0, run: null };
    ask.run = NET.once(lr.code, lr.token, true).then((res) => {
      if (res && res.state) keepSeats(lr, res.state);
      return { players: lr.seats };
    }, (e) => (roomGone(e) ? { gone: true } : { players: lr.seats })).finally(() => { ask.run = null; });
    return ask.run;
  }
  // 还没点开「联机」就先问好；房间已经散了就趁早忘掉，不用等点开了卡片再收走
  function peekHome() {
    const lr = liveRoom;
    if (!lr || !GZLEAVE) return;
    homeRoomInfo().then((info) => { if (info && info.gone && GZSWIPE && liveRoom === lr) forgetHomeRoom(true); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && coverOn) peekHome(); });

  /* 两局之间（2026-12-08 用户定，?gzroom2=0 回旧版）：每局结算页只留两件事——右上角 ×（或点结算页外面）关掉回牌桌、右下「准备下一局」。
   * 关掉后牌桌正中一张房号名帖，下面两颗键：「结算」重新打开这一页、「准备下一局」（观战的人：有空位时「坐下」）。
   * 回到牌桌就能点别人头像：房主那一排里有「请离」（一局正打着时不给，见 gongzhu-host-pv.js）。 */
  function settleClosable() {
    return !!(ROOM2 && match && match.online && online && !match.over && !match.tutorial && (match.last || notBegun()) && !match.round);
  }
  let nextBar = null;
  /* ?gzrc=b 预览（2026-12-17 用户：名帖不好看，照百变小咪）：「房间号」小字 + 四个大数字，底下两颗圆键「复制链接」「二维码」。
   * 点二维码：数字缩小留在上面，圆键淡出、二维码在同一位置淡入放大，中间那一格的高度跟着平滑变；点二维码 / 房号收回。
   * 不用裁切（overflow）做收放：裁切和放大一起动时，二维码和外框会分层、被切成两截（用户 12-17 截图）。二维码画成一张图片，和外框一起缩放 */
  const GZRC = new URLSearchParams(location.search).get('gzrc') !== '0';   // 2026-12-17 用户说上线，?gzrc=0 回旧名帖
  let rcQr = false;
  const RC_IC = {
    link: '<svg viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS.room + '</svg>',
    qr: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM20 14v2.5M17.5 20H20v-1M14 20h1"/></svg>',
  };
  function rcCardHtml(code) {
    return '<div class="gzrc-flip">' +
      '<div class="gzrc-code" data-nb="qrx"><small>房间号</small><b>' + esc(code) + '</b></div>' +
      '<div class="gzrc-swap"><div class="gzrc-inv"><button type="button" data-nb="copy" aria-label="复制邀请链接">' + RC_IC.link + '</button><button type="button" data-nb="qr" aria-label="二维码">' + RC_IC.qr + '</button></div>' +
      '<button type="button" class="gzrc-qrbox" data-nb="qr" aria-label="收起二维码"><img data-qr alt="房间邀请二维码"></button></div></div>';
  }
  // f：那张 .gzrc-flip（局间 nextBar 里 / 开局前大厅里各一张）；qr：现在是不是二维码那一面
  function rcSync(f, qr) {
    if (!f) { f = nextBar && nextBar.querySelector('.gzrc-flip'); qr = rcQr; }
    if (!f) return;
    const img = f.querySelector('img[data-qr]');
    if (img && !img.src) { try { img.src = window.GamesShell.QR.toCanvas(NET.inviteUrl(online.code), { scale: 6, margin: 2, dark: '#1d1b18', light: '#fffdf8' }).toDataURL(); } catch (_) { qr = false; if (f === lbFlip) lbQr = false; else rcQr = false; } }
    f.classList.toggle('is-qr', qr);
    if (f === lbFlip && f.parentNode) f.parentNode.classList.toggle('is-qr', !!qr);   // 等人页：矮屏打开二维码时，底下的规则小牌和「离开 / 准备」要让出地方（gongzhu-room-pv.css）
    const inv = f.querySelector('.gzrc-inv'), qb = f.querySelector('.gzrc-qrbox'), sw = f.querySelector('.gzrc-swap');
    inv.querySelectorAll('button').forEach((b) => { b.tabIndex = qr ? -1 : 0; });
    qb.tabIndex = qr ? 0 : -1;
    const on = qr ? qb : inv;
    sw.style.height = (on.offsetTop + on.offsetHeight) + 'px';   // 那一格的高度跟着当前这一面变（CSS 过渡）
  }
  function rcFlip(back) {
    if (back && !rcQr) return;
    rcQr = !rcQr; snd('pick'); rcSync(); barFit();
  }
  /* 2026-12-22 用户报「房间页突然变回旧样式」：gzrc 上线时只换了局间那张，开局前等人页还是旧名帖（框 + 「房间」+ 角上链接键）。
   * 等人页也换成同一张（?gzrc=0 两处一起回旧）。旧名帖和「复制邀请链接」键留在 DOM 里只是藏起来（gongzhu-room-pv.css #gzLobby.gzrc），
   * 免得 gongzhu-rim-pv.js 找不到它们 */
  let lbFlip = null, lbQr = false;
  function lobbyRc(box, code) {
    box.classList.toggle('gzrc', GZRC);
    if (!GZRC) return;
    if (!lbFlip || lbFlip.dataset.code !== code || !box.contains(lbFlip)) {
      if (lbFlip) lbFlip.remove();
      const t = document.createElement('div');
      t.innerHTML = rcCardHtml(code);
      lbFlip = t.firstChild;
      lbFlip.dataset.code = code;
      lbQr = false;
      box.querySelector('.gz-lobby-code').before(lbFlip);
    }
    rcSync(lbFlip, lbQr);
  }
  function lobbyRcClick(b) {
    const k = b.dataset.nb;
    if (k === 'copy') copyText(NET.inviteUrl(online.code), '邀请链接已复制，发给朋友就能进房间');
    if (k === 'qr' || k === 'qrx') { if (k === 'qrx' && !lbQr) return; lbQr = !lbQr; snd('pick'); rcSync(lbFlip, lbQr); }
  }
  function syncNextBar() {
    renderReadyMarks();
    const show = settleClosable() && online.idle && online.inGame && els.mask.hidden && !(online.st && (online.st.phase === 'lobby' || (online.st.game && online.st.game.paused)));   // 暂停着（老服务器两局之间也能停）：让开，别压着「继续」
    els.app.classList.toggle('gzr2-on', !!show);   // 房号帖露着：观战的人底下那颗「坐下」先收起，免得同时两颗
    if (!show) { if (nextBar) { nextBar.hidden = true; nextBar.dataset.fit = ''; } rcQr = false; if (match && (match.round || match.lobby)) els.app.classList.remove('gzr2-under'); return; }
    if (!nextBar) {
      nextBar = document.createElement('div');
      nextBar.className = 'gzr2-next';
      nextBar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-nb]');
        if (!b) return;
        if (b.dataset.nb === 'res') { if (GZFEN) showScores(); else showSettlement(); syncNextBar(); }
        if (b.dataset.nb === 'ready') toggleReady();
        if (b.dataset.nb === 'end-match') askEndMatch();
        if (b.dataset.nb === 'sit') watchSit(null, b);
        if (b.dataset.nb === 'copy') copyText(NET.inviteUrl(online.code), '邀请链接已复制，发给朋友就能进房间');
        if (b.dataset.nb === 'qr' || b.dataset.nb === 'qrx') rcFlip(b.dataset.nb === 'qrx');
        if (b.dataset.nb === 'rules') { holdReady(); editRulesBetween(); }
      });
      els.app.appendChild(nextBar);
    }
    const res = notBegun() ? '' : GZFEN   // 刚清零：没有分数可看
      ? '<button type="button" class="gz-btn" data-nb="res"><svg viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS.scores + '</svg>分数</button>'
      : '<button type="button" class="gz-btn" data-nb="res"><svg viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS.history + '</svg>结算</button>';
    const main = online.watching
      ? (online.st.seatOpen ? '<button type="button" class="gz-btn gz-btn-primary" data-nb="sit">坐下</button>' : '<span class="gzr2-wait">' + esc(waitingText()) + '</span>')
      : readyBtn('data-nb');
    // 2026-12-08 用户：正中写「房间」和房号（同房间里那张名帖），两颗键在它下面，不加白底
    const html = GZRC
      ? rcCardHtml(online.code) + rulesTagsHtml() + (canEndMatch() ? '<div class="gzr2-btns has-end">' + res + endMatchBtn('data-nb') : '<div class="gzr2-btns">' + res) + main + '</div>'
      : voteOk()
      ? '<div class="gzr2-card gzv-card"><span>房间</span><b>' + esc(online.code) + '</b>' +
        '<button type="button" class="gzv-copy" data-nb="copy" aria-label="复制邀请链接"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">' + MENU_ICONS.room + '</svg></button></div>' +
        rulesTagsHtml() + '<div class="gzr2-btns">' + res + main + '</div>'
      : '<div class="gzr2-card"><span>房间</span><b>' + esc(online.code) + '</b></div><div class="gzr2-btns">' + res + main + '</div>';
    if (nextBar.dataset.h !== html) { nextBar.innerHTML = html; nextBar.dataset.h = html; }
    nextBar.classList.toggle('gzrc', GZRC);
    nextBar.hidden = false;
    if (GZRC) rcSync();
    barFit();
  }
  /* 房号帖放在牌桌空着的那一段（2026-12-26 刁钻测试：矮屏、组队多一行比分、对家掉线多一个小签、翻开二维码时，房号会压在对家的名字和分数上，键压在我的名字上）：
   *  · 先让开上面几家这一局吃的牌：放得下就在正中，差一点上下挪，再不够收「房间号」小字，翻着二维码时再收规则那排；
   *  · 这样还放不下：那几张牌先不画（看牌点「分数」；刷新以后进来本来就没有它们），只让开名字和分数；
   *  · 最后才整张缩一点，不小于 0.72 */
  let barFitT = 0;
  function barFit(again) {
    if (!nextBar || nextBar.hidden || !GZRC) return;
    if (again !== true) { clearTimeout(barFitT); barFitT = setTimeout(barFit, 480, true); }   // 吃的牌可能正在挪、二维码可能正在翻，停稳了再对一次
    const app = els.app.getBoundingClientRect(), H = app.height, mid = app.left + app.width / 2;
    const half = { top: nextBar.querySelector('.gzrc-code b').offsetWidth / 2 + 6, bot: nextBar.offsetWidth / 2 };
    let top = 0, cap = 0, bot = H;
    els.seats.forEach((el) => el.querySelectorAll('.gz-avatar, .gz-name, .gz-total, .gz-tag, .gz-eyes, .gz-caps .gz-card, .gz-cap-score').forEach((x) => {
      const q = x.getBoundingClientRect(), me = el === els.seats[0], w = me ? half.bot : half.top;
      if (!q.width || q.right <= mid - w || q.left >= mid + w) return;
      if (me) bot = Math.min(bot, q.top - app.top);
      else if (q.bottom - app.top < H / 2) { if (x.closest('.gz-caps')) cap = Math.max(cap, q.bottom - app.top); else top = Math.max(top, q.bottom - app.top); }
    }));
    const key = [H, app.width, top, cap, bot, rcQr, nextBar.dataset.h].join('|');
    if (nextBar.dataset.fit === key) return;
    const first = !nextBar.dataset.fit;   // 刚露出来：直接在该在的地方，不从正中滑过去
    nextBar.dataset.fit = key;
    // 拿一张看不见的副本量「变完以后」多高：翻二维码的动画还没放完，量本尊会量到半路上的高度
    const g = nextBar.cloneNode(true), max = rcQr ? 2 : 1;
    g.classList.add('is-ghost');
    els.app.appendChild(g);
    const fit = (from) => {
      let t = 0, h;
      for (;; t++) {
        g.classList.toggle('is-t1', t > 0); g.classList.toggle('is-t2', t > 1);
        h = g.offsetHeight;
        if (h <= bot - from - 12 || t === max) return { t, h, from, ok: h <= bot - from - 12 };
      }
    };
    let r = fit(Math.max(top, cap));
    const under = !r.ok && cap > top;
    if (under) r = fit(top);
    g.remove();
    const k = Math.max(0.72, Math.min(1, (bot - r.from - 12) / r.h)), hh = r.h * k / 2;
    nextBar.classList.toggle('is-t1', r.t > 0); nextBar.classList.toggle('is-t2', r.t > 1);
    if (first) nextBar.style.transition = 'none';
    nextBar.style.top = Math.round(Math.max(r.from + 6 + hh, Math.min(H / 2, bot - 6 - hh))) + 'px';
    nextBar.style.setProperty('--fit', k.toFixed(3));
    if (first) { void nextBar.offsetWidth; nextBar.style.transition = ''; }
    els.app.classList.toggle('gzr2-under', under);
  }
  function updateSettleWaiting() {
    // 我切出去太久，服务器把我的准备收回了：键和头像上的小勾跟着变回来（手上还有没送完的动作就等它送完）
    const g0 = online && !online.watching && online.st && online.st.game;
    if (g0 && g0.rev && online.readySent && !online.seatBusy && g0.phase === 'round_end' && g0.ready && !g0.ready[online.mySeat] && settledHere(g0)) { online.readySent = false; renderReadyMarks(); }
    if (ROOM2) syncNextBar();
    if (!online) return;
    const g = online.st && online.st.game;
    if (g && g.rev && online.mySeat >= 0 && !online.watching && revOpen() !== !!g.rev[online.mySeat] && online.revSaid !== revOpen()) reviewing(revOpen());
    if (els.mask.hidden) return;
    if (online.watching) {
      const q = (x) => els.dialog.querySelector(x);
      if (!q('.gz-res, .gzb, .gz-fin') || q('[data-act="to-final"]')) return;   // 最后一局那一页（「查看排行榜」）没有坐下和等谁，不用管
      const w = q('[data-wait]');
      const want = match.over ? '等房主回到房间…' : waitingText();
      // 每局的结算页：只添 / 拿掉「坐下」那颗、改等谁那一行，不整页重画（条会再长一遍）。以前只认老样子的 .gz-res，座位坐满了「坐下」还在、空出来了又没有（2026-12-26 刁钻测试）
      if (w && !match.over && !q('.gz-fin')) {
        const b = q('[data-act="sit"]');
        if (b && !online.st.seatOpen) b.remove();
        else if (!b && online.st.seatOpen) { w.insertAdjacentHTML('afterend', SIT_BTN); const n = q('[data-act="sit"]'); n.addEventListener('click', () => watchSit(null, n)); }
        if (w.textContent !== want) w.textContent = want;
        return;
      }
      // 能不能坐下变了 / 整盘结束了：整页重画；否则只改等谁那一行
      if (!w || !!els.dialog.querySelector('[data-act="sit"]') !== !!online.st.seatOpen || (match.over && w.textContent !== want)) showSettlement();
      else w.textContent = want;
      return;
    }
    const b = els.dialog.querySelector('[data-act="ready"]');
    if (b) { const k = readyLook(); b.disabled = k.off; b.classList.toggle('is-on', k.on); if (b.textContent !== k.text) b.textContent = k.text; }
    syncEndMatch();
    const ab = els.dialog.querySelector('[data-act="again"]');
    if (ab && match.over && isHost()) { const t = againLabel(); if (ab.textContent !== t) { ab.textContent = t; ab.disabled = someReviewing(); } }
    // 盘终页：还没换成盘终按钮，或者房主换了人（原房主掉线太久，服务器把房主交给了我 / 别人）就整页重画
    if (match && match.over && els.dialog.querySelector('.gz-res, .gz-fin') &&
      (!els.dialog.querySelector('[data-act="rematch"], [data-wait]') || !!els.dialog.querySelector('[data-act="rematch"]') !== isHost() ||
        !!els.dialog.querySelector('[data-act="again"]') !== (isHost() && othersHere()))) showSettlement();
  }

  /* ───── 联机 · 观战 ─────
   * 满房（或这一局正打着）时点「加入」、或者直接点「观战」进来的人：没有座位，牌桌固定从 0 号座看；
   * 看得到吃牌、分数、每一轮的动画和结算页，看不到任何人的手牌，也不能出牌 / 准备。
   * 有空位（大厅里、或者一局打完有人走了 / 有机器人可以换下）时，顶栏下面出一个「坐下」。 */
  function renderWatchUi() {
    const on = !!(online && online.watching);
    // 观战的人：顶栏写「观战中」；坐着的人：有人观战时写「N 人观战」
    const watchers = online && online.st ? (online.st.spectators || []).filter((x) => x.online).length : 0;
    const text = on ? (online.inGame ? '观战中 · 点头像换视角' : '观战中') : watchers ? watchers + ' 人观战' : '';
    // 窄屏只留「眼睛 + 数字」/「观战中」（<i> 里的字由样式藏掉，2026-12-22 边界排查）：以前整句写着，把顶栏撑出屏、菜单键都看不见
    const html = on ? '观战中' + (online.inGame ? '<i> · 点头像换视角</i>' : '') : watchers ? EYE_SVG + watchers + '<i> 人观战</i>' : '';
    let tag = $('gzWatchTag');
    if (!tag && text) {
      tag = document.createElement('span');
      tag.id = 'gzWatchTag';
      tag.className = 'gz-watch-tag';
      $('gzRoundInfo').after(tag);
    }
    if (tag) {
      if (tag.dataset.h !== html) { tag.innerHTML = html && '<b>' + html + '</b>'; tag.dataset.h = html; }
      tag.setAttribute('aria-label', text);
      tag.hidden = !text;
    }
    let sit = $('gzSitBtn');
    if (!sit && on) {
      sit = document.createElement('button');
      sit.type = 'button';
      sit.id = 'gzSitBtn';
      sit.className = 'gz-btn gz-btn-primary';
      sit.textContent = '坐下';
      sit.addEventListener('click', () => watchSit());
      els.play.after(sit);
    }
    if (sit) sit.hidden = !(on && online.st && online.st.seatOpen);
    els.hand.setAttribute('aria-label', on ? '手牌（观战看不到）' : '我的手牌');
  }
  /* 观战：点哪家的头像，就坐到哪家身后看（那一家公开了手牌才看得到牌，否则只有牌背） */
  function switchView(seat) {
    const my = online;
    if (!my || !my.watching) return;
    if (my.viewPending >= 0) { my.viewWant = seat; return; }   // 上一次还没换过去又点了一家：记着，换完接着换，最后点的算数（2026-12-27 刁钻测试第五十七轮）
    if (seat === my.watchSeat) return;
    my.viewPending = seat;
    faceWait(loc(seat), () => onlineAct('view', { seat })).finally(() => {
      if (online !== my) return;
      my.viewPending = -1;
      if (my.skipVer > my.st.version && my.pollReq) my.pollReq.ctl.abort();   // 没换成：刚才丢掉的那几份再要一遍
      my.skipVer = 0;
      const want = my.viewWant;
      my.viewWant = -1;
      if (want >= 0) switchView(want);
    });
  }
  let sitting = false;
  // b = 点的那颗键；从菜单点的没有，就用桌上那颗「坐下」
  async function watchSit(seat, b) {
    if (!online || !online.watching || sitting) return;
    sitting = true;
    try { await POP.wait(b || $('gzSitBtn'), () => onlineAct('sit', seat == null ? {} : { seat })); } finally { sitting = false; }
  }

  /* ───── 联机 · 大厅（就用牌桌本身：四个座位在原位，中间是房号 / 邀请 / 规则 / 开始） ───── */

  function renderLobby() {
    const st = online.st;
    if (online.inGame) { online.inGame = false; online.started = false; token++; stopClock(); closeDialog(); renderWatchUi(); }
    match = { online: true, lobby: true, rules: st.config.rules, totals: [0, 0, 0, 0], roundNo: 0, round: null, exposing: [], last: null, over: false, losers: [] };
    busy = true; selected = -1; ov.trick = ov.deal = null;   // 正发着牌房间就回来了（大家都托管，服务器一口气打完，房主点了「回到房间」）：剩下的牌不再落座，不然报错、牌堆留在等人页上（2026-12-26 刁钻测试第二十一轮）
    els.app.classList.add('is-online', 'is-lobby');
    if (TM) TM.lobby(els.app, !!st.config.team);
    const from = lobbyFrom(), mid = lobbyMid();
    els.hand.innerHTML = '';
    els.slots.forEach((x) => { x.innerHTML = ''; });
    showLead(-1);   // 2026-12-12 用户：等人页房号下面不要那颗淡红桃（上一盘 / 单机最后一轮留下的出牌花色）
    bandFor(null);
    els.play.disabled = true;
    els.roundNo.textContent = '房间 ' + st.code;
    const host = isHost();
    const spec = online.watching;
    for (let l = 0; l < 4; l++) {
      const p = playerAt(srv(l));
      const el = els.seats[l];
      const mine = l === 0 && !spec;
      el.classList.remove('is-turn', 'is-timed', 'is-hurry', 'is-auto');
      el.innerHTML = p
        ? '<button type="button" class="gz-lobby-seat' + (p.pending ? ' is-pending' : '') + '" data-lseat="' + l + '"' + (mine ? ' aria-label="改名字和头像"' : '') + '>' +
          '<span class="gz-avatar' + (p.isAi ? ' is-bot' : '') + '"><span class="gz-av-face">' + faceHtml(avatarOf(p)) + '</span>' +
          (HOME_B && !p.isAi && p.ready ? '<i class="gzl-rdy" role="img" aria-label="已准备">' + RDY_IC + '</i>' : '') + '</span>' +   // 小勾挂在头像右上角
          '<span class="gz-lobby-name">' + esc(p.nick) + '</span>' +
          (mine ? '<svg class="gz-lobby-edit" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19h3.2L18.5 8.7l-3.2-3.2L5 15.8Z"/><path d="M13.6 7.2l3.2 3.2"/></svg>' : '') +
          (p.id === st.hostId ? '<span class="gz-tag is-host">房主</span>' : '') +
          (p.isAi && !EMO_B ? '<span class="gz-tag is-level">' + (TIER_LABELS[p.aiLevel] || '') + '</span>' : '') +
          (!p.isAi && !p.online ? '<span class="gz-tag">掉线</span>' : '') + '</button>'
        : HOME_B   // 空位不写字：房主那儿是一个虚线圈里的「+」（点了加机器人），别人那儿只是个空圈
          ? '<button type="button" class="gz-lobby-seat is-empty gzl-empty' + (host || spec ? ' can-add' : '') + '" data-lseat="' + l + '" aria-label="空位">' +
            '<span class="gz-avatar"><span class="gz-av-face">' + (host || spec ? ADD_IC : '') + '</span></span></button>'
          : '<button type="button" class="gz-lobby-seat is-empty" data-lseat="' + l + '">' +
          '<span class="gz-avatar"><span class="gz-av-face">+</span></span><span class="gz-lobby-name">空位</span></button>';
      el.dataset.pid = p ? p.id : '';
    }
    lobbyMoved(from);
    const box = $('gzLobby');
    box.hidden = false;
    box.querySelector('.gz-lobby-code b').textContent = st.code;
    lobbyRc(box, st.code);
    // 2026-11-23 用户定：大厅不要二维码、复制只留「复制邀请链接」、规则收进右上角菜单。老页面（HTML 还在缓存里）多出来的这几样直接拿掉
    box.querySelectorAll('.gz-lobby-qr, [data-lb="copy-code"], [data-lb="rules"]').forEach((x) => x.remove());
    const missing = 4 - st.players.length;
    const start = box.querySelector('[data-lb="start"]');
    start.hidden = !host;
    // ?gzhome=b（2026-12-07 用户选，照百变小咪）：联机至少 2 个真人才能开——一个人加机器人请去单机；联机从不扣积分
    const humans = st.players.filter((p) => !p.isAi && !p.left).length, lonely = HOME_B && humans < 2;
    start.disabled = missing > 0 || lonely;
    let sitLb = box.querySelector('[data-lb="sit"]');
    if (!sitLb) {   // 老页面（HTML 还在缓存里）没有这个键：补一个
      sitLb = document.createElement('button');
      sitLb.type = 'button'; sitLb.className = 'gz-btn gz-btn-primary'; sitLb.dataset.lb = 'sit'; sitLb.textContent = '坐下';
      start.after(sitLb);
    }
    sitLb.hidden = !(spec && st.seatOpen);
    if (HOME_B) lobbyReady(box, st, host, spec, start);
    else box.querySelector('.gz-lobby-wait').textContent = (spec
      ? (st.seatOpen ? '观战中，点「坐下」或空位入座' : '观战中，座位满了')
      : host
        ? (lonely ? '等朋友进来' : missing > 0 ? '还差 ' + missing + ' 人' : '人齐了，可以开始')
        : '等房主开始');
    if (HOME_B) lobbyChips(box, st, host);
    lobbyMidSlide(mid);
    seatDlgCheck(st);
    guestRulesCheck(st);
    if (hostPv) hostPv.lobby(st);
    if (rimPv) { rimPv.lobby(st); rimPv.sync(); }
  }
  /* 等人页上换了座位（换座、重新分队、刚换成组队）：头像连名字从原来的位子滑到新位子，看得清谁去了哪一边 */
  function lobbyFrom() {
    const m = new Map();
    els.seats.forEach((el) => { const s = el.dataset.pid && el.querySelector('.gz-lobby-seat'); if (s) m.set(el.dataset.pid, [el, s.querySelector('.gz-avatar').getBoundingClientRect()]); });
    return m;
  }
  function lobbyMoved(from) {
    if (reduceMotion()) return;
    els.seats.forEach((el) => {
      const f = el.dataset.pid && from.get(el.dataset.pid), s = f && f[1].width ? el.querySelector('.gz-lobby-seat') : null;
      if (!s) return;
      const a = s.querySelector('.gz-avatar').getBoundingClientRect(), dx = f[1].left + f[1].width / 2 - a.left - a.width / 2, dy = f[1].top + f[1].height / 2 - a.top - a.height / 2;
      if (Math.hypot(dx, dy) < 1) return;
      // 没换座也会挪：平板、电脑上头那一家坐进来人，多一行名字，左右两家往下 16 像素
      s.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: f[0] !== el ? 460 : 300, easing: 'cubic-bezier(.4,0,.2,1)' });
    });
  }
  /* 中间那一摞（房号、链接、规则、按键）是居中摆的：头上哪一家多一行字（坐进来人、房主换了人），或者按键变成两排，整摞就上下挪 11～29 像素。
   * 正要点「准备」的人眼前一跳（2026-12-27 刁钻测试第五十六轮逐帧量到的）→ 从原来的地方滑过去 */
  function lobbyMid() {
    const box = $('gzLobby'), m = new Map();
    if (!box.hidden) box.querySelectorAll('.gz-lobby > :not(.gz-lobby-links), .gz-lobby-links > .gz-btn').forEach((x) => { const r = x.getBoundingClientRect(); if (r.width) m.set(x, [r.left + r.width / 2, r.top + r.height / 2]); });
    return m;
  }
  function lobbyMidSlide(from) {
    if (reduceMotion()) return;
    from.forEach((f, x) => { if (x.gzSlide) x.gzSlide.cancel(); });   // 上一次还没滑完：先停住，不然量到的是半路上的位置
    const box = $('gzLobby'), fits = box.scrollHeight <= box.clientHeight + 1;
    let any = false;
    from.forEach((f, x) => {
      const r = x.getBoundingClientRect(), dx = f[0] - r.left - r.width / 2, dy = f[1] - r.top - r.height / 2;
      if (!r.width || Math.hypot(dx, dy) <= 1) return;
      any = true;
      x.gzSlide = x.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.3,0,.2,1)' });
    });
    // 这一摞放不下时能上下滑（overflow: auto），平时放得下：滑过去的这一会儿先别裁，不然「房间号」三个字被切掉上半截
    if (any && fits) { box.style.overflow = 'visible'; clearTimeout(box.gzClip); box.gzClip = setTimeout(() => { box.style.overflow = ''; }, 320); }
  }
  /* ?gzhome=b 房间中间的规则小牌：限时 · 终点 · 玩法（标准 / 改了几条）。房主的那排右下角一支小笔，点了改；客人点了只看 */
  const CHIP_IC = {
    turnSec: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3.5h4M18.2 6.8l1.3-1.3"/>',
    end: window.GZIC.p.end,
    mode: window.GZIC.p.mode,
    rules: '<rect x="4" y="5" width="9" height="13" rx="1.6" transform="rotate(-10 8.5 11.5)"/><rect x="10" y="5.5" width="9" height="13" rx="1.6"/><path d="M14.5 10.2c.9-1.2 2.6-.4 2 .9l-2 2.2-2-2.2c-.6-1.3 1.1-2.1 2-.9Z" fill="currentColor" stroke="none"/>',
    pen: G.pen,
    hearts: window.GZIC.p.hearts,
    expose: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M8.6 12s1.4-2.4 3.4-2.4 3.4 2.4 3.4 2.4-1.4 2.4-3.4 2.4-3.4-2.4-3.4-2.4Z"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',   // ?gzexp=b 明牌：一张牌上一只眼睛
  };
  // 空位那颗「+」：画出来的（原来是文字，字体里的加号偏低，不在圈正中）
  const ADD_IC = '<svg viewBox="0 0 31 31" aria-hidden="true"><path d="M15.5 9v13M9 15.5h13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const END_SHORT = { lose1000: '−1000', pm1000: '±1000', rounds10: '10 局', none: '不设' };
  /* ?gzhome=b「准备」（2026-12-07 用户，照百变小咪）：人人一颗「准备」（房主也是），准备了头像右上角一枚朱红小勾；
   * 至少 2 个真人、真人全准备了 → 房主这边自动把空位补上机器人、开局（不再写「还差 N 人」）。只有我一个真人时点了准备就等朋友。
   * 离开键配一个出门的图标。准备要服务器记（动作 ready，{ on }），现在的线上服务器还不认——上线前要一起改 */
  const RDY_IC = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 8.4 6.6 11.2 12.4 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LEAVE_IC = '<svg viewBox="0 0 24 24" aria-hidden="true">' + G.leave + '</svg>';
  function lobbyReady(box, st, host, spec, start) {
    const wait = box.querySelector('.gz-lobby-wait');
    wait.textContent = ''; wait.hidden = true;
    start.hidden = true;
    const lv = box.querySelector('[data-lb="leave"]');
    if (lv && !lv.querySelector('svg')) { lv.innerHTML = LEAVE_IC + '<span>离开</span>'; lv.classList.add('gzl-leave'); }
    let rb = box.querySelector('[data-lb="ready"]');
    if (!rb) { rb = document.createElement('button'); rb.type = 'button'; rb.className = 'gz-btn gz-btn-primary gzl-ready'; rb.dataset.lb = 'ready'; start.after(rb); }
    rb.hidden = !!spec;
    // 组队：房主能换一种分法（自己不动，换一个人坐到对面）。照两局之间那排：离开和它一排，「准备」自己占一整行
    let tb = box.querySelector('[data-lb="reteam"]');
    const canRe = host && !spec && !!(TM && st.config.team) && st.players.filter((p) => !p.isAi && !p.left).length > 1;
    if (!tb && canRe) { tb = document.createElement('button'); tb.type = 'button'; tb.className = 'gz-btn gzl-leave'; tb.dataset.lb = 'reteam'; tb.innerHTML = window.GZIC.svg('reteam') + '<span>重新分队</span>'; lv.after(tb); }
    if (tb) tb.hidden = !canRe;
    lv.parentNode.classList.toggle('has-end', canRe);
    const humans = st.players.filter((p) => !p.isAi && !p.left);
    const me = st.players.find((p) => p.id === st.me), on = !!(me && me.ready);
    rb.classList.toggle('is-on', on);
    const html = on ? (humans.length < 2 ? '<i>等朋友进来…</i>' : RDY_IC + '<span>已准备</span>') : '<span>准备</span>';
    if (rb.innerHTML !== html) rb.innerHTML = html;
    // 房主：真人到齐（≥2）且都准备了 → 补机器人、开局（排进机器人那条队，前面的加完才发 start）
    // 2026-12-12 修：lobbyOp 会立刻重画大厅、又回到这里——没挡住时里面那次已经补了后面的空位，外面这圈接着又补一遍，
    // 多出来的 add_ai 在开局后被拒（弹「游戏已经开始了」、整桌重画）。补位期间不再进来；开局成功后也不再补
    // 2026-12-22 边界排查：我正改着规则（单子开着 / 还在保存）就先不开——以前客人这时点了准备，直接按旧规则开了、单子也没了
    if (host && !spec && !online.started && !online.filling && !online.cfgBusy && !dlgIs('gz-edit-rules') && humans.length >= 2 && humans.every((p) => p.ready) && !(online.ops || []).some((o) => o.action === 'start')) {
      online.filling = true;
      try {
        for (let s = 0; s < 4; s++) if (!st.players.some((p) => p.seat === s)) lobbyOp('add_ai', { seat: s, level: settings.tier || 'normal' });
        lobbyOp('start', { rdy: 1 });   // rdy：路上有人取消了准备 / 刚坐下一位，服务器就先不开（2026-12-27 刁钻测试）
      } finally { online.filling = false; }
    }
  }
  function lobbyChips(box, st, host) {
    if (GZEXP) { lobbyCards(box, st, host); return; }
    const cfg = st.config, r = R.normalizeRules(cfg.rules), d0 = R.normalizeRules({});
    const ts = cfg.turnSec | 0;
    const nVar = RULE_UI.filter(([k]) => k !== 'end' && r[k] !== d0[k]).length;
    const ic = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + CHIP_IC[k] + '</svg>';
    const chip = (k, v) => '<span class="gzl-chip">' + ic(k) + '<b>' + v + '</b></span>';
    // 2026-12-07 用户：第三张「标准 / 变体」看不懂、玩法变体也拿掉了——只留限时、终点
    const html = chip('turnSec', ts ? ts + ' 秒' : '不限') + chip('end', END_SHORT[r.end] || '') + (GZEXP ? chip('expose', r.expose ? '明牌' : '无明牌') : '') + (nVar && !HOME_B ? chip('rules', '变体 ' + nVar) : '') +
      (host ? '<i class="gzl-pen">' + ic('pen') + '</i>' : '');
    let el = box.querySelector('.gzl-rules');
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.className = 'gzl-rules'; el.dataset.lb = 'rules2';
      box.querySelector('.gz-lobby-wait').before(el);
    }
    el.setAttribute('aria-label', host ? '改规则' : '房间规则');
    el.classList.toggle('is-host', host);
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  /* 2026-12-16 用户：大厅的规则也用两局之间那种小牌（限时 · 终点 · 明牌），不要白底方块和小笔；房主点整排改规则。12-24 用户：端正摆，不要歪 */
  function lobbyCards(box, st, host) {
    const cfg = Object.assign({}, st.config, { rules: R.normalizeRules(st.config.rules) });
    const items = ruleRows(cfg).map(([k, label, opts]) => [k, label, cfgText(cfg, k, opts)]);
    const html = items.map(([k, , t]) => '<span class="gzv-rc"><i class="gzv-mc is-' + k + '">' + ruleCardSvg(k, cfg) + '</i><small>' + esc(t) + '</small></span>' + ruleSep(k)).join('');
    let el = box.querySelector('.gzl-rules');
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.className = 'gzl-rules gzv-rules gzl-cards'; el.dataset.lb = 'rules2';
      box.querySelector('.gz-lobby-wait').before(el);
    }
    el.setAttribute('aria-label', (host ? '改规则：' : '房间规则：') + items.map(([, l, t]) => l + ' ' + t).join('，'));
    el.classList.toggle('is-host', host);
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  /* ───── 大厅里房主的机器人操作：先画上去，再排队慢慢发 ─────
   * 加 / 移除 / 换档机器人只有房主能做，结果房主自己说了算，所以点了就直接画出来（乐观更新），不等服务器那一两秒。自己的「准备」也是。
   * 换座 / 请人离开要服务器说了算：单子先不关，键上跳三个点，回来了再关（lobbyOp 回的 promise）。
   * 规矩：
   *  · 操作按点的顺序排队，一次只发一条，上一条回来了才发下一条——服务器看到的顺序和房主点的一模一样；
   *  · 画面 = 服务器最新视图 + 队列里还没确认的操作（withOps），轮询中途送来的旧视图不会把刚加的机器人「闪掉」；
   *  · 还没发出去的「加」被「移除」：两条互相抵消，都不发；还没发出去的「加」被换档：直接改那条「加」的档位；
   *  · 某条被服务器拒了（比如那个空位刚好有人坐进来）：提示一下，丢掉它和后面同一座位的操作，画面回到服务器的样子；
   *  · 「开始」也排进这条队，等前面的机器人都确认了才发，不会因为人还没凑齐被拒。 */
  function withOps(st) {
    const ops = online && online.ops;
    if (!ops || !ops.length) return st;
    let players = st.players.slice();
    for (const { action, body } of ops) {
      if (action === 'add_ai' && !players.some((p) => p.seat === body.seat)) {
        players.push({ id: 'pending_' + body.seat, nick: body.nick || '机器人', seat: body.seat, isAi: true, aiLevel: body.level, online: true, avatar: body.avatar || 'bot-navy', pending: true });
      } else if (action === 'ready') {
        players = players.map((p) => (p.id === st.me ? Object.assign({}, p, { ready: body.on }) : p));
      } else if (action === 'remove_ai') {
        players = players.filter((p) => !(p.seat === body.seat && p.isAi));
      } else if (action === 'set_ai') {
        players = players.map((p) => (p.seat === body.seat && p.isAi ? Object.assign({}, p, { aiLevel: body.level }, body.nick && p.aiLevel !== body.level ? { nick: body.nick, avatar: body.avatar } : null) : p));
      }
    }
    return Object.assign({}, st, { players });
  }
  /* ?gzbot=b：每一档备好两个「名字 + 头像」（避开房里已有的），加 / 换档时取一个、再补满 */
  function botDraw(level) {
    const A = window.GongzhuAvatars, st = online && online.st;
    if (!GZBOT || !A || !st) return null;
    const P = tierPool(TIER_LABELS[level] ? level : 'normal');
    const live = st.players.filter((p) => !p.left).concat(st.spectators || []);
    const nicks = live.map((p) => p.nick), faces = live.map((p) => p.avatar);
    const bags = online.botBags || (online.botBags = {});
    let bag = (bags[level] || []).filter((b) => !nicks.includes(b.nick) && !faces.includes(b.avatar));
    const pick = (pool, taken) => { const free = pool.filter((x) => !taken.includes(x)); const from = free.length ? free : pool; return from[(Math.random() * from.length) | 0]; };
    const fill = () => { while (bag.length < 2) bag.push({ nick: pick(P.nicks, nicks.concat(bag.map((b) => b.nick))), avatar: pick(P.faces, faces.concat(bag.map((b) => b.avatar))) }); };
    fill();
    const got = bag.shift();
    fill();
    bags[level] = bag;
    return got;
  }
  function redrawLobby() {
    if (!online || !online.base || online.base.phase !== 'lobby') return;
    online.st = withOps(online.base);
    renderLobby();
  }
  function lobbyOp(action, body) {
    const my = online;
    if (!my) return;
    body = Object.assign({}, body || {});
    const unsent = (a, seat) => my.ops.findIndex((o) => !o.sent && o.action === a && o.body.seat === seat);
    if (action === 'remove_ai' && unsent('add_ai', body.seat) >= 0) {
      my.ops = my.ops.filter((o) => o.sent || o.body.seat !== body.seat);
      redrawLobby();
      return;
    }
    if (GZBOT && (action === 'add_ai' || action === 'set_ai') && !body.nick) {
      const cur = action === 'set_ai' && my.st && my.st.players.find((p) => p.seat === body.seat && p.isAi);
      const got = cur && cur.aiLevel === body.level ? null : botDraw(body.level);   // 同档再点一下不换名
      if (got) Object.assign(body, got);
    }
    if (action === 'set_ai') {
      const i = unsent('add_ai', body.seat);
      if (i >= 0) { Object.assign(my.ops[i].body, { level: body.level }, body.nick ? { nick: body.nick, avatar: body.avatar } : null); redrawLobby(); return; }
    }
    if (action === 'start' && my.ops.some((o) => o.action === 'start')) return;
    const back = new Promise((done) => { my.ops.push({ action, body, sent: false, done }); });
    redrawLobby();
    pumpOps(my);
    return back;
  }
  async function pumpOps(my) {
    if (my.pumping) return;
    my.pumping = true;
    while (online === my && my.ops.length) {
      const op = my.ops[0];
      op.sent = true;
      if (op.action === 'reteam') op.body.v = my.base.version;   // 同一下送到两次时，服务器靠它认出第二次，不会换过去又换回来
      const res = await onlineAct(op.action, op.body);
      op.done(res);
      if (online !== my) break;
      my.ops.shift();
      if (res && op.action === 'start' && !(res.state && res.state.phase === 'lobby')) my.started = true;   // 开局已成：之后再晚到的大厅快照别又去补机器人（2026-12-12 发现：会多发一条 add_ai、弹「游戏已经开始了」）
      if (!res && op.action === 'start') stopCountdown();   // 开局被拒（提示已经弹了）：留在大厅
      if (!res) my.ops = my.ops.filter((o) => {
        const keep = o.action !== 'start' && (op.body.seat == null || o.body.seat !== op.body.seat);
        if (!keep) o.done(null);
        return keep;
      });
      redrawLobby();
    }
    my.pumping = false;
  }

  /* 改自己的名字 / 头像：大厅里点自己那一格，或者牌局里菜单「改名字 / 头像」 */
  function showProfile() {
    const st = online && online.st;
    const me = st && (st.players.find((p) => p.id === st.me) || (st.spectators || []).find((p) => p.id === st.me));
    const A = window.GongzhuAvatars;
    if (!me || !A) return;
    if (GZNAME2) {
      nameDlg2({ nick: me.nick, avatar: me.avatar, save: async (v, pick) => {
        const body = {};
        if (v !== me.nick) body.nick = v;
        if (pick !== me.avatar) body.avatar = pick;
        if (!Object.keys(body).length) return true;
        const ident = window.GamesShell && GamesShell.Identity;
        if (body.avatar && online) online.face = '';
        let why = '';
        const ok = !!(await onlineAct('profile', body, (e) => { if (e.error === 'nick_taken_in_room') why = '名字已被使用'; }));
        // 房间收下了才记到本机：以前先记再问，撞名被拒、点了取消，自己的名字也已经换掉了（2026-12-26 刁钻测试）
        if (ok && v && body.nick !== undefined && ident && ident.setNick) ident.setNick(v, true);
        // 名字删空：房间里随机起了一个，本机也记成它。以前本机还留着旧名字，回到主页面又叫回原来那个（2026-12-27 刁钻测试第三十八轮）
        if (ok && body.nick === '' && online && online.st) givenNick(online.st);
        if (ok && body.avatar) keepAvatar(pick);
        return ok || why;
      } });
      return;
    }
    let pick = me.avatar;
    openDialog('<h2>名字和头像</h2><div class="gz-field-label">名字（选填）</div>' +
      '<input class="gz-input" data-nick maxlength="12" autocomplete="nickname" value="' + esc(me.nick) + '">' +
      '<div class="gz-field-label">头像</div><div class="gz-av-grid" role="group">' +
      A.HUMAN.map((a) => '<button type="button" class="gz-av-pick" data-av="' + a.id + '" aria-label="' + esc(a.name) + '" aria-pressed="' + (a.id === pick) + '">' + a.svg + '</button>').join('') +
      '</div><p class="gz-note gz-err" data-err hidden></p>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="save">保存</button></div>',
      (d) => {
        const err = d.querySelector('[data-err]'), nickIn = d.querySelector('[data-nick]');
        nickLimit(nickIn);
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        d.querySelectorAll('[data-av]').forEach((b) => b.addEventListener('click', () => {
          pick = b.dataset.av;
          d.querySelectorAll('[data-av]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        }));
        d.querySelector('[data-act="save"]').addEventListener('click', async () => {
          const v = nickIn.value.trim();   // 删空 = 让服务器从昵称库里随机起一个（和加入房间一样）
          const bad = nickErr(v, '名字', me.nick);
          if (bad) { err.textContent = bad; err.hidden = false; nickIn.focus(); return; }
          const body = {};
          if (v !== me.nick) body.nick = v;
          if (pick !== me.avatar) body.avatar = pick;
          if (!Object.keys(body).length) { closeDialog(); return; }
          const ident = window.GamesShell && GamesShell.Identity;
          if (body.avatar && online) online.face = '';
          const res = await onlineAct('profile', body);
          if (res && body.nick !== undefined && ident) { if (v) { if (ident.setNick) ident.setNick(v, true); } else if (ident.clearNick) ident.clearNick(); }
          if (res && body.avatar) keepAvatar(pick);
          if (res) closeDialog();
        });
      });
  }

  function showSeatMenu(l) {
    const s = srv(l);
    const p = playerAt(s);
    if (online.watching) {   // 观战：点空位 / 机器人就坐过去
      if (p && !p.isAi) return;
      openDialog('<h2>' + (p ? esc(p.nick) : '空位') + '</h2>' +
        '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
        '<button type="button" class="gz-btn gz-btn-primary" data-act="sit" data-autofocus>' + (p ? '换下机器人，我来坐' : '我坐这里') + '</button></div>',
        (d) => {
          if (DLG_B) d.classList.add('is-cf');
          d.querySelector('[data-close]').addEventListener('click', closeDialog);
          const q = seatFollow(d, s, p);
          d.querySelector('[data-act="sit"]').addEventListener('click', (e) => { const b = e.currentTarget; watchSit(q.s, b).then(() => { if (b.isConnected) closeDialog(); }); });
        });
      return;
    }
    if (l === 0) { showProfile(); return; }
    if (DLG_B) { seatMenuB(s, p); return; }
    const host = isHost();
    let body = '';
    const acts = [];
    if (!p) {
      if (host) body += '<div class="gz-field-label">加一个机器人</div><div class="gz-seg" role="group">' +
        TIER_ORDER.map((k) => '<button type="button" data-ai="' + k + '">' + TIER_LABELS[k] + '</button>').join('') + '</div>';
      acts.push('<button type="button" class="gz-btn" data-seat-act="sit">我坐这里</button>');
    } else if (p.isAi) {
      if (host) {
        body += '<div class="gz-field-label">机器人水平</div><div class="gz-seg" role="group">' +
          TIER_ORDER.map((k) => '<button type="button" data-set-ai="' + k + '" aria-pressed="' + (p.aiLevel === k) + '">' + TIER_LABELS[k] + '</button>').join('') + '</div>';
        acts.push('<button type="button" class="gz-btn" data-seat-act="remove">移除机器人</button>');
      }
      acts.push('<button type="button" class="gz-btn" data-seat-act="sit">和它换座</button>');
    } else if (host) {
      acts.push('<button type="button" class="gz-btn" data-seat-act="kick">请' + esc(p.nick) + '离开</button>');
    }
    if (!body && !acts.length) return;
    openDialog('<h2>' + (p ? esc(p.nick) : '空位') + '</h2>' + body +
      '<div class="gz-actions">' + acts.join('') + '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>',
      (d) => {
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        d.querySelectorAll('[data-ai]').forEach((b) => b.addEventListener('click', () => { closeDialog(); lobbyOp('add_ai', { seat: s, level: b.dataset.ai }); }));
        d.querySelectorAll('[data-set-ai]').forEach((b) => b.addEventListener('click', () => {
          d.querySelectorAll('[data-set-ai]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          lobbyOp('set_ai', { seat: s, level: b.dataset.setAi });
        }));
        d.querySelectorAll('[data-seat-act]').forEach((b) => b.addEventListener('click', () => {
          closeDialog();
          const a = b.dataset.seatAct;
          if (a === 'sit') lobbyOp('sit', { seat: s });   // 也排队：和刚加、还没确认的机器人换座，得等它先落座
          if (a === 'remove') lobbyOp('remove_ai', { seat: s });
          if (a === 'kick') lobbyOp('kick', { pid: p.id });
        }));
      });
  }

  /* ?gzdlg=b 点座位（大厅里，不是我自己）：照确认框的样子，少写字
   *   空位（房主）：四张机器人头像（入门 / 普通 / 高手 / 大师各一个脸），点哪张就请哪位坐下；底下「取消 · 我坐这里」
   *   空位（别人）：「坐到这里？」取消 · 坐这里
   *   机器人：大头像 + 名字；房主多一排四张档位小卡（点了当场换）；底下「移除 · 换座」或「取消 · 和它换座」
   *   真人（房主）：大头像 + 名字；「取消 · 请他离开」
   * 点框外 = 关上（藏着的 data-close） */
  const SEAT_IC = {
    sit: '<path d="M7 4.5v9h10"/><path d="M7 13.5 5.5 20M17 13.5l1.5 6.5M7 17h10"/>',
    swap: G.seat,
    remove: '<path d="M5 7h14M10 4.5h4M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  };
  const seatBtn = (attr, ic, label, primary) => '<button type="button" class="gz-btn' + (primary ? ' gz-btn-primary' : '') + '" ' + attr + '>' +
    '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + SEAT_IC[ic] + '</svg>' + esc(label) + '</button>';
  function seatMenuB(s, p) {
    const host = isHost();
    const A = window.GongzhuAvatars;
    const tierFace = (k) => (A && A.BOT_TIERS && A.BOT_TIERS[k] ? A.BOT_TIERS[k].faces[0].svg : '');
    const tiles = (attr, cur) => '<div class="gz-dl-bots" role="group">' + TIER_ORDER.map((k) =>
      '<button type="button" class="gz-dl-bot" ' + attr + '="' + k + '" aria-pressed="' + (cur === k) + '"><span class="gz-avatar is-bot"><span class="gz-av-face">' + tierFace(k) + '</span></span>' +
      '<b>' + TIER_LABELS[k] + '</b></button>').join('') + '</div>';
    const who = (q) => '<div class="gz-dl-who"><span class="gz-avatar' + (q.isAi ? ' is-bot' : '') + '"><span class="gz-av-face">' + seatFace(q) + '</span></span></div>';
    const cancel = seatBtn('data-close', 'x', '取消');
    let html = '';
    if (!p) {
      html = host
        ? '<h2>请个机器人</h2>' + tiles('data-ai', '') + '<div class="gz-actions">' + cancel + seatBtn('data-seat-act="sit"', 'sit', '我坐这里') + '</div>'
        : '<h2>坐到这里？</h2><div class="gz-actions">' + cancel + seatBtn('data-seat-act="sit" data-autofocus', 'sit', '坐这里', true) + '</div>';
    } else if (p.isAi) {
      html = who(p) + '<h2>' + esc(p.nick) + '</h2>' + (host ? tiles('data-set-ai', p.aiLevel) : '') +
        '<div class="gz-actions">' + (host ? seatBtn('data-seat-act="remove"', 'remove', '移除') + seatBtn('data-seat-act="sit"', 'swap', '换座')
          : cancel + seatBtn('data-seat-act="sit" data-autofocus', 'swap', '和它换座', true)) + '</div>' +
        (host ? '<button type="button" data-close hidden></button>' : '');
    } else if (host) {
      html = who(p) + '<h2>' + esc(p.nick) + '</h2><div class="gz-actions">' + cancel + seatBtn('data-seat-act="kick"', 'remove', '请离开', true) + '</div>';
    } else return;
    openDialog(html, (d) => {
      d.classList.add('is-cf', 'is-seat');
      if (host) d.classList.add('is-hostdlg');
      const q = seatFollow(d, s, p);
      d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeDialog));
      d.querySelectorAll('[data-ai]').forEach((b) => b.addEventListener('click', () => { closeDialog(); lobbyOp('add_ai', { seat: s, level: b.dataset.ai }); }));
      d.querySelectorAll('[data-set-ai]').forEach((b) => b.addEventListener('click', () => {
        d.querySelectorAll('[data-set-ai]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        lobbyOp('set_ai', { seat: q.s, level: b.dataset.setAi });
      }));
      d.querySelectorAll('[data-seat-act]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.seatAct;
        if (a === 'remove') { closeDialog(); lobbyOp('remove_ai', { seat: q.s }); return; }
        POP.wait(b, () => (a === 'kick' ? lobbyOp('kick', { pid: p.id }) : lobbyOp('sit', { seat: q.s }))).then(() => { if (b.isConnected) closeDialog(); });
      }));
    });
  }
  // 组队：头像按他坐的那个位子上队色
  function seatFace(p) {
    const h = faceHtml(avatarOf(p));
    return TM && online.st.config.team ? TM.dress(h, loc(p.seat) % 2) : h;
  }
  /* 点开某个位子的弹窗后，大家还在换座、进出。弹窗说的是人，不是位子（2026-12-26 刁钻测试）：
   *  · 他换了座：跟着他走，「移除」「换座」用他现在的位子（以前按老位子发，点了什么都不发生）；
   *  · 他走了，或者空位被人坐了：弹窗收掉，不让人对着已经不在的人点「请离开」 */
  let seatDlg = null;
  const whoSig = (p) => (p ? p.nick + '|' + JSON.stringify(avatarOf(p)) : '');
  function seatFollow(d, s, p) { return (seatDlg = { el: d.firstElementChild, d, s, id: p ? p.id : '', nick: p ? p.nick : '', sig: whoSig(p) }); }
  /* 掉线久了房主交给了别人、我这儿还开着只有房主能用的弹窗（锁屏前打开的）：收掉，不让人点下去才说「只有房主能这么做」（2026-12-27 刁钻测试第五十八轮） */
  function hostDlgCheck() {
    if (!isHost() && !els.mask.hidden && els.dialog.classList.contains('is-hostdlg')) closeDialog();
  }
  function seatDlgCheck(st) {
    const q = seatDlg;
    if (!q) return;
    if (!q.el || !q.el.isConnected || els.mask.hidden) { seatDlg = null; return; }
    let p = st.players.find((x) => x.id === q.id);
    if (!p && q.id.startsWith('pending_')) { p = st.players.find((x) => x.seat === q.s && x.isAi); if (p) q.id = p.id; }   // 刚加的机器人落座了，编号换成正式的
    if (q.id ? !p : st.players.some((x) => x.seat === q.s)) { seatDlg = null; closeDialog(); return; }
    if (!p || (p.seat === q.s && whoSig(p) === q.sig)) return;   // 他改了名字 / 头像、机器人换了档（名字和脸都会换）也跟着变，以前一直是点开那一刻的（2026-12-27 刁钻测试第六十三轮）
    q.s = p.seat;
    q.sig = whoSig(p);
    const h = q.d.querySelector('h2');
    if (h && h.textContent === q.nick) { h.textContent = q.nick = p.nick; q.d.setAttribute('aria-label', p.nick); }
    const f = q.d.querySelector('.gz-dl-who .gz-av-face');
    if (f) f.innerHTML = seatFace(p);
  }

  // 剪贴板接口用不了（部分微信内置浏览器）：退回老办法 execCommand；再不行才弹框让人手动复制
  async function copyText(text, done) {
    // ?gzdlg=b：邀请链接复制好了不再是底下一行小字，弹一张只写「邀请链接已复制」的小卡
    const ok0 = DLG_B && /^邀请链接已复制/.test(done) ? () => showCopied('邀请链接已复制') : () => toast(done);
    if (await copyRaw(text)) ok0(); else showCopyBox('复制下面这段发给朋友', text);
  }
  async function copyRaw(text) {   // 复制成了没有
    // 有的内置浏览器问了不答（既不成也不报错）：等 1 秒就换老办法，不然点了一直没反应（2026-12-27 刁钻测试第五十二轮）
    try { await Promise.race([navigator.clipboard.writeText(text), new Promise((_, no) => setTimeout(no, 1000))]); return true; } catch (_) { /* 往下试 */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (_) { /* iPhone 上 select() 不一定选全 */ }
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { /* ignore */ }
    // 复制完马上把选区和焦点收掉再拿走这个看不见的输入框：不然微信的「搜一搜 / 复制」菜单会卡在屏幕上
    ta.blur();
    clearSelection(true);
    ta.remove();
    return ok;
  }
  // 「拱猪号」点一下复制（gongzhu-id-pv.js、gongzhu-acct-pv.js）：真复制上了才打勾；复制不了就摆出来让人长按。以前不管成没成都打勾（2026-12-26 刁钻测试）
  window.GZ_COPY = async (text, title, done) => { if (await copyRaw(text)) done(); else showCopyBox(title, text); };

  /* 房间规则：大厅里不再摆规则，全收在这一页。
   * 房主（大厅里）= 编辑，攒好一次「保存」才发出去（其他人只收到一次通知）；
   * 其他人 / 开局后 = 只读清单。kind：view 自己点开 · join 刚进房间 · changed 房主改了规则（改过的几行标出来）。
   * 不搞全体同意：不同意就在这一页「退出房间」。 */
  // ?gzhome=b（2026-12-07 用户：玩法变体拿掉）：房间规则只剩限时和终点，其余按标准
  const ROOM_RULE_ROWS = [['turnSec', '出牌限时', SEC_CHOICES]].concat(HOME_B ? RULE_UI.filter(([k]) => k === 'end') : RULE_UI)
    .concat(GZEXP && HOME_B ? [['expose', '明牌', [[true, '明牌'], [false, '无明牌']]]] : []).concat(HOME_B ? RULE_UI.filter(([k]) => k === 'hearts') : []);   // ?gzexp=b：明牌也是房间规则，房主改
  /* 组队（2026-12-26）：房间设置多一样 cfg.team，1 = 组队、0 = 各打各的（经典），最上面一行选玩法。其余几行两种玩法一样，
   * 只是组队的 −1000 / ±1000 看两队总分（用户 12-26：终点要和经典一样能选；底下的字精简成「−1000」，不再写「有人到 / 一队到」）。老服务器的房间没有这一项：不出「玩法」那一行，一切照旧 */
  const MODE_ROW = ['mode', '玩法', [[0, '经典'], [1, '组队']]];
  const ruleRows = (cfg) => (TM && HOME_B && cfg.team != null ? [MODE_ROW] : []).concat(ROOM_RULE_ROWS);
  const cfgVal = (cfg, k) => (k === 'turnSec' ? cfg.turnSec | 0 : k === 'mode' ? cfg.team | 0 : cfg.rules[k]);
  function cfgSet(cfg, k, v) { if (k === 'turnSec') cfg.turnSec = v; else if (k === 'mode') cfg.team = v; else cfg.rules[k] = v; }
  const ruleChanged = (a, b) => ruleRows(b).filter(([k]) => cfgVal(a, k) !== cfgVal(b, k));   // 改了哪几行
  const cfgText = (cfg, k, opts) => { const o = opts.find(([v]) => v === cfgVal(cfg, k)); return o ? o[1] : String(cfgVal(cfg, k)); };
  /* 记住我上次开房设的规则（2026-12-22 用户）：只记我当房主时自己点「保存 / 修改」的那份（限时 / 终点 / 明牌），
   * 进别人的房间不算；下次我开房就照这份开，没设过就照旧用默认。键名 gz. 开头，跟着存档备份 → 登录了换设备也在。?gzrmb=0 关 */
  const ROOMCFG_KEY = 'gz.roomcfg.v1';
  const GZRMB = !/[?&]gzrmb=0/.test(location.search);
  /* 没挑过终点时：经典 −1000、组队 ±1000（2026-12-26 用户；组队打到 −1000 太久，七成多的盘 40 局还打不完）。
   * 挑过的跟着走；停在默认上的算没挑过，换了玩法就用新玩法的默认，所以存的时候要连玩法一起记 */
  const endDefault = (team) => (team ? 'pm1000' : 'lose1000');
  const endFor = (end, was, team) => (end === endDefault(was) ? endDefault(team) : end);
  function rememberRoomCfg(draft) {
    if (!GZRMB) return;
    const rules = {};
    ROOM_RULE_ROWS.forEach(([k]) => { if (k !== 'turnSec' && draft.rules[k] !== undefined) rules[k] = draft.rules[k]; });
    writeJSON(ROOMCFG_KEY, { turnSec: draft.turnSec | 0, team: draft.team ? 1 : 0, rules });
  }
  function myRoomCfg() {
    const base = { rules: Object.assign({}, settings.rules, HOME_B ? { hearts: settings.hearts } : {}, GZEXP ? { expose: !!settings.expose } : {}), turnSec: settings.turnSec | 0, team: teamOn() ? 1 : 0 };   // 主页面停在哪张玩法牌，开出来就是哪种
    base.rules = Object.assign({}, base.rules, { end: endFor(base.rules.end, 0, base.team) });
    const sv = GZRMB ? readJSON(ROOMCFG_KEY) : null;
    if (!sv || typeof sv !== 'object') return base;
    const out = { rules: Object.assign({}, base.rules), turnSec: base.turnSec, team: base.team };
    if (typeof sv.turnSec === 'number' && SEC_CHOICES.some(([v]) => v === sv.turnSec)) out.turnSec = sv.turnSec;
    ROOM_RULE_ROWS.forEach(([k, , opts]) => {
      if (k === 'turnSec' || !sv.rules || !opts.some(([v]) => v === sv.rules[k])) return;
      if (k === 'expose' && !GZEXP) return;
      out.rules[k] = k === 'end' ? endFor(sv.rules.end, sv.team, base.team) : sv.rules[k];
    });
    return out;
  }

  function showRoomRules(kind, base) {
    const st = online.st;
    const cfg = st.config;
    if (st.phase === 'lobby' && isHost()) { editRoomRules(); return; }
    online.sheetBase = base || null;
    // ?gzhome=b（2026-12-07 用户）：房主改了规则 → 一张小表，只列改了的：图标 · 原来 → 现在；不写「只有房主可以改规则」
    const ico = (k, label) => (CHIP_IC[k] ? '<svg class="gzl-chg-ic" viewBox="0 0 24 24" role="img" aria-label="' + label + '">' + CHIP_IC[k] + '</svg>' : '<span class="gz-rl-k">' + label + '</span>');
    const rowsB = () => (kind === 'changed' && base ? ruleChanged(base, cfg) : ruleRows(cfg)).map(([k, label, opts]) =>
      '<div class="gzl-chg-row">' + ico(k, label) + (kind === 'changed' && base ? '<s>' + esc(cfgText(base, k, opts)) + '</s><i class="gzl-arrow" aria-hidden="true">→</i>' : '') + '<b>' + esc(cfgText(cfg, k, opts)) + '</b></div>').join('');
    const rows = HOME_B ? '' : ROOM_RULE_ROWS.map(([k, label, opts]) => {
      const changed = base && cfgVal(base, k) !== cfgVal(cfg, k);
      return '<div class="gz-rl-row' + (changed ? ' is-changed' : '') + '"><span class="gz-rl-k">' + label + '</span>' +
        '<span class="gz-rl-v">' + esc(cfgText(cfg, k, opts)) + (changed ? '<small>原来：' + esc(cfgText(base, k, opts)) + '</small>' : '') + '</span></div>';
    }).join('');
    const title = kind === 'changed' ? '房主改了规则' : '房间 ' + st.code + ' 的规则';
    const asking = kind === 'join' || kind === 'changed';
    const rsB = GZRS && HOME_B, diff = kind === 'changed' && base;
    openDialog('<h2>' + (HOME_B && kind !== 'changed' ? '房间规则' : rsB ? '房主修改了规则' : title) + '</h2><div class="' + (rsB ? 'gzrs-list' : 'gz-rulelist' + (HOME_B ? ' gzl-chg' : '')) + '" data-sheet="rules" data-kind="' + kind + '">' +
      (rsB ? (diff ? ruleDiff(ruleChanged(base, cfg), base, cfg) : ruleShow(ruleRows(cfg), cfg)) : HOME_B ? rowsB() : rows) + '</div>' +
      (st.phase === 'lobby' && !HOME_B ? '<p class="gz-note">只有房主可以改规则</p>' : '') +
      '<div class="gz-actions">' + (asking ? '<button type="button" class="gz-btn" data-act="leave">' + (rsB ? '离开房间' : '退出房间') + '</button>' : '') +
      '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>' + (kind === 'join' ? '继续' : rsB && asking ? '知道了' : '好') + '</button></div>',
      (d) => {
        if (rsB) d.classList.add('gzrs-dlg', 'is-see');
        d.querySelector('[data-close]').addEventListener('click', () => { online.sheetBase = null; closeDialog(); });
        const lv = d.querySelector('[data-act="leave"]');
        if (lv) lv.addEventListener('click', () => leaveOnline(null, true));
      });
  }

  function editRoomRules(keep) {
    const st = online.st;
    const draft = keep && keep.rules ? keep : { turnSec: st.config.turnSec | 0, team: st.config.team, rules: Object.assign({}, st.config.rules) };
    const others = st.players.some((p) => !p.isAi && p.id !== st.me && !p.left);
    // ?gzhome=b（2026-12-07 用户）：叫「房间规则」；每组上面不写字，正中一个图标（限时 = 闹钟、终点 = 旗子）两边细线，同开局单；底下不写提示
    const secHead = (k, label) => (HOME_B && CHIP_IC[k] ? '<div class="gzl-sec" role="img" aria-label="' + label + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + CHIP_IC[k] + '</svg></div>' : '<div class="gz-field-label">' + label + '</div>');
    openDialog('<h2>' + (HOME_B ? '房间规则' : '自定义规则') + '</h2>' +
      (GZRS && HOME_B ? rulePick(ruleRows(draft), draft) : ROOM_RULE_ROWS.map(([k, label, opts]) => secHead(k, label) + '<div class="gz-seg' + (opts.length > 3 ? ' is-4' : '') + '" role="group">' +
        opts.map(([v, t], i) => '<button type="button" data-rk="' + k + '" data-ri="' + i + '" aria-pressed="' + (cfgVal(draft, k) === v) + '">' + t + '</button>').join('') + '</div>').join('')) +
      (others && !HOME_B ? '<p class="gz-note">保存后，房间里的其他人会看到改了哪几条</p>' : '') +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="save" data-autofocus>保存</button></div>',
      (d) => {
        if (GZRS && HOME_B) d.classList.add('gzrs-dlg');
        d.classList.add('gz-edit-rules', 'is-hostdlg');   // 开着（或正在保存）时先不自动开局，见 lobbyReady；关掉再看一次大家是不是都准备好了
        d.querySelector('[data-close]').addEventListener('click', () => { closeDialog(); redrawLobby(); });
        let endPicked = false;   // 这次自己点过终点：换玩法就不动它
        d.querySelectorAll('[data-rk]').forEach((b) => b.addEventListener('click', () => {
          const k = b.dataset.rk, was = draft.team;
          cfgSet(draft, k, ruleRows(draft).find((x) => x[0] === k)[2][+b.dataset.ri][0]);
          d.querySelectorAll('[data-rk="' + k + '"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          if (k === 'end') endPicked = true;
          if (k === 'mode' && !endPicked) {
            draft.rules.end = endFor(draft.rules.end, was, draft.team);
            d.querySelectorAll('[data-rk="end"]').forEach((x, i) => x.setAttribute('aria-pressed', String(ROOM_RULE_ROWS.find((r) => r[0] === 'end')[2][i][0] === draft.rules.end)));
          }
        }));
        d.querySelector('[data-act="save"]').addEventListener('click', (e) => {
          const b = e.currentTarget;
          rememberRoomCfg(draft);
          const my = online, cur = online.st.config;
          const config = {};
          if (draft.turnSec !== (cur.turnSec | 0)) config.turnSec = draft.turnSec;
          if (draft.team !== cur.team) config.team = draft.team;
          const rules = {};
          RULE_UI.forEach(([k]) => { if (draft.rules[k] !== cur.rules[k]) rules[k] = draft.rules[k]; });
          if (Object.keys(rules).length) config.rules = rules;
          if (!Object.keys(config).length) { closeDialog(); redrawLobby(); return; }
          my.cfgBusy = true;   // 等的时候自己把单子关了，也算还在保存
          POP.wait(b, () => onlineAct('config', { config })).then((r) => {
            my.cfgBusy = false;
            if (online !== my) return;
            if (r && b.isConnected) closeDialog();   // 没存上：单子留着，改好的还在，能再点一次
            redrawLobby();
          });
        });
      });
  }

  /* 不是房主：刚进房间先看一眼规则；之后房主每改一次，弹一次「改了哪几条」 */
  function guestRulesCheck(st) {
    if (isHost()) { online.seenCfg = st.config; return; }
    if (online.joinRules) { online.joinRules = false; online.seenCfg = st.config; if (!HOME_B) showRoomRules('join'); return; }   // ?gzhome=b：规则就摆在房间中间，进门不再弹
    if (!online.seenCfg) { online.seenCfg = st.config; return; }
    if (!ruleChanged(online.seenCfg, st.config).length) return;
    if (holdForName(() => { if (online.st.phase === 'lobby') guestRulesCheck(online.st); })) return;
    const open = els.dialog.querySelector('[data-sheet="rules"]');
    const base = open && online.sheetBase ? online.sheetBase : online.seenCfg;
    online.seenCfg = st.config;
    if (open && base === online.sheetBase && !ruleChanged(base, st.config).length) { online.sheetBase = null; closeDialog(); return; }   // 提示还开着，房主又改回来了：等于没改，别留一张空的
    showRoomRules(open && open.dataset.kind === 'join' ? 'join' : 'changed', base);
  }

  /* 创建房间：不弹框，点了直接建好进大厅。昵称用上次填过的；没填过就让服务器从昵称库里随机起一个 */
  let creating = false;
  /* 连服务器时盖一层「正在连接」+ 一条假进度条（照百变小咪，2026-11-12）：
   * 匀速 1.2 秒走到 70%；还没好就放慢、再 4 秒走到 90%，然后停着等；一连上就 0.25 秒冲到 100% 收起。
   * 250ms 内就连上的不露（不闪）；盖着的时候底下什么都点不了。上面四个花色一个接一个亮 */
  let connEl = null, connTimer = 0, connStage = 0;
  function connecting(on, text) {
    clearTimeout(connTimer); clearTimeout(connStage);
    if (!on) {
      if (!connEl || connEl.hidden) return Promise.resolve();
      const bar = connEl.querySelector('.gz-conn-bar i');
      bar.style.transition = 'transform .25s ease-out';
      bar.style.transform = 'scaleX(1)';
      return new Promise((r) => setTimeout(() => { connEl.hidden = true; r(); }, 300));
    }
    connTimer = setTimeout(() => {
      if (!connEl) {
        connEl = document.createElement('div');
        connEl.className = 'gz-connecting';
        connEl.innerHTML = '<div class="gz-conn-box"><div class="gz-conn-suits">' + [0, 1, 3, 2].map((s) => '<i class="gz-conn-suit s' + s + '">' + suitSVG(s) + '</i>').join('') + '</div>' +
          '<b data-t></b><div class="gz-conn-bar" role="progressbar" aria-label="连接中"><i></i></div></div>';
        document.body.appendChild(connEl);
      }
      connEl.querySelector('[data-t]').textContent = text || '正在连接…';
      const bar = connEl.querySelector('.gz-conn-bar i');
      bar.style.transition = 'none';
      bar.style.transform = 'scaleX(0)';
      connEl.hidden = false;
      void bar.offsetWidth;
      bar.style.transition = 'transform 1.2s linear';
      bar.style.transform = 'scaleX(.7)';
      connStage = setTimeout(() => { bar.style.transition = 'transform 4s cubic-bezier(.2,.6,.4,1)'; bar.style.transform = 'scaleX(.9)'; }, 1200);
    }, 250);
    return Promise.resolve();
  }
  // 正在进房间：账号对账要刷新页面的先等一等（gongzhu-acct-pv.js），不然进房的回音丢在半路，人掉回主页面、座位却占着
  async function withConn(text, fn) {
    connecting(true, text);
    window.GZ_ENTERING = (window.GZ_ENTERING || 0) + 1;
    try { const r = await fn(); await connecting(false); return r; } catch (e) { connecting(false); throw e; } finally { setTimeout(() => { window.GZ_ENTERING--; }, 0); }
  }

  async function createRoom() {
    if (!NET || creating) return;
    if (match && match.tutorial) { toast('先打完或跳过教程，再开联机'); return; }
    creating = true;
    const ident = window.GamesShell && GamesShell.Identity;
    const nick = (ident && ident.getNick && ident.getNick()) || '';
    const cfg = myRoomCfg();
    try {
      if (cfg.team && !NET.teamOk() && await withConn('正在创建房间…', NET.ping) !== null && !NET.teamOk()) { notice('组队联机暂未开放'); return; }   // 服务器还没更新到认得组队的那一版
      const res = await withConn('正在创建房间…', () => NET.create(nick, cfg));
      startOnline(res.state, res.token);
    } catch (e) { toast(NET.message(e)); }
    finally { creating = false; }
  }

  // 房间首页预览用：按房号 + 名字进房间。成功回 null，失败回要显示的那句话（规则同 showJoin 里的 join）
  async function joinAs(c, v, mode) {
    if (mode !== 'watch') mode = 'play';
    c = String(c || '').trim(); v = String(v || '').trim();
    if (!/^\d{4}$/.test(c)) return '房号是 4 位数字';
    { const bad = nickErr(v, '名字', GamesShell.Identity && GamesShell.Identity.getNick && GamesShell.Identity.getNick()); if (bad) return bad; }
    const ident = window.GamesShell && GamesShell.Identity;
    if (ident) { if (v) { if (ident.setNick) ident.setNick(v, true); } else if (ident.clearNick) ident.clearNick(); }
    try {
      const res = await withConn(mode === 'watch' ? '正在进房间观战…' : '正在进房间…', () => NET.join(c, v, mode));
      closeDialog();
      if (!v) givenNick(res.state);
      startOnline(res.state, res.token, true);
      if (res.fellBack === 'room_full') toast('房间满了，先观战；有空位时可以坐下');
      else if (res.fellBack === 'wait_round_end') toast('这一局还在打，先观战；打完这一局就能坐下');
      return null;
    } catch (e) { return formErr(e); }
  }
  // 进房间的单子上：房号 / 名字填得不对，照旧写在输入框下面；网络、人数满这些不是填错的，弹窗说（回 false = 已经弹了，单子上别再写）
  function formErr(e) {
    if (!GZTIP || /^(bad_code|bad_nick|nick_taken_in_room|room_not_found|tutorial)$/.test((e && e.error) || '')) return NET.message(e);
    toast(NET.message(e));
    return false;
  }
  function loadRoomPv() {
    const v = '?v=' + (window.GZ_BUILD || VERSION);
    if (!document.querySelector('link[rel="stylesheet"][href*="gongzhu-room-pv.css"]')) lateCss('room-pv');
    roomPvReady = new Promise((done) => {
      const js = document.createElement('script');
      js.src = '/assets/js/games/gongzhu-room-pv.js' + v;
      js.onload = () => {
        const ident = window.GamesShell && GamesShell.Identity;
        if (window.GongzhuRoomPv) roomPv = GongzhuRoomPv.create(GZROOM, { $, els, esc, joinAs, onDecline: dropRoomParam, nickLimit, openDialog, closeDialog, cover: $('gzCover'), nick: () => (ident && ident.getNick && ident.getNick()) || '' });
        done();
      };
      js.onerror = () => done();
      document.head.appendChild(js);
    });
  }

  // 地址栏里的房号拿掉：没进房间时不能一直挂着，不然在微信里再转发，带出去的还是那个房间
  function dropRoomParam() { try { const u = new URL(location.href); if (!u.searchParams.has('room')) return; u.searchParams.delete('room'); history.replaceState(null, '', u); } catch (_) { /* ignore */ } }

  /* 点房间链接直接入座（2026-12-22 用户；?gzdirect=0 回旧）。身份 = 这台设备登录着的账号，没登录就是游客。
   * 跟「入座」同一个接口：坐满了 / 这一局正打着，服务器会让他先观战。名字在房间里撞了就在后面加个数字（只在这个房间里这么叫）。
   * 回 { res }（进去了）或 { err } */
  // mode 'back' = 换设备以后接回来：原来坐着就坐着、原来观战就观战，不顺手把看客按到空位上
  async function joinDirect(code, mode) {
    const ident = window.GamesShell && GamesShell.Identity;
    const nick = (ident && ident.getNick && ident.getNick()) || '';
    let err = null;
    for (const v of [nick, nick && [...nick].slice(0, 11).join('') + '2', nick && [...nick].slice(0, 11).join('') + '3', '']) {
      try { return { res: await NET.join(code, v, mode || 'play') }; } catch (e) { err = e; if (!v || !(e && (e.error === 'nick_taken_in_room' || e.error === 'bad_nick'))) break; }
    }
    return { err };
  }

  /* 点房间链接进来的启动（也管在房间里刷新）：主页面只当加载画面，跑完直接是房间。慢的几件事同时做：入座、完整字体、账号对账。
   * 顺序上只有一条不能省：先认出这台设备是谁（GongzhuAcct.who：微信清过存档的会换回原来的设备号），再去入座，不然会多坐一个「游客」 */
  async function bootDirect(code, sess) {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // 等一件事，最多 ms 毫秒；账号弹窗开着（「接着玩？」「留哪一份」）就等他点完
    const wait = async (p, ms) => {
      let done = !p;
      if (p) p.then(() => { done = true; }, () => { done = true; });
      for (const t0 = performance.now(); (!done && performance.now() - t0 < ms) || document.querySelector('.gzac-m');) await sleep(40);
    };
    const cover = $('gzCover');
    coverOn = true;
    els.app.classList.add('is-cover');
    coverStep('load');
    cover.querySelector('.gz-cover-art').innerHTML = ART.pig;
    const load = cover.querySelector('.gz-cover-load'), bump = (to) => { load.querySelector('i').style.transform = 'scaleX(' + to + ')'; };
    const note = document.createElement('p');
    note.className = 'gz-cover-joining';
    note.textContent = '正在进入房间 ' + code;
    load.after(note);
    bump(0.35);
    const Acct = window.GongzhuAcct || {};
    const fonts = window.GZ_FONTS_READY ? window.GZ_FONTS_READY() : null;
    const out = (msg, ask) => {   // 没进去：回主页面；ask = 停在「观战 / 入座」那一页让他自己点
      window.GZ_JOINING = false;
      note.remove();
      liveRoom = sess;
      if (!ask) dropRoomParam();
      showCover(msg);
      if (ask) { if (sess && sess.code !== code) staleRoom = sess; showJoin(code); }
    };
    const enter = async (res, tok, joined) => {
      bump(0.8);
      await Promise.all([wait(fonts, 4000), wait(Acct.synced, 5000)]);   // 对账要换存档时它会刷新页面，刷新完按网址再进来一次，还是原座位
      bump(1);
      await sleep(180);
      window.GZ_JOINING = false;
      note.remove();
      if (Acct.asGuest) Acct.asGuest();   // 没登录 = 游客，之后回主页面不用再选一遍
      if (sess && sess.code !== code) staleRoom = sess;
      startOnline(res.state, tok, joined);
      if (res.fellBack === 'room_full') toast('房间满了，先观战；有空位时可以坐下');
      else if (res.fellBack === 'wait_round_end') toast('这一局还在打，先观战；打完这一局就能坐下');
      else if (res.fellBack) toast(NET.message({ error: res.fellBack }));
    };
    await wait(Acct.who, 4000);
    bump(0.5);
    if (sess) {
      let r = await Promise.race([NET.once(sess.code, sess.token, sess.code !== code).then((x) => (x && x.state ? x : null), (e) => (roomGone(e) || movedAway(e) ? 'gone' : null)), sleep(sess.code === code ? 12000 : 4000).then(() => null)]);   // 回自己坐着的房间：NET.once 会自己再试几次，等它
      // 座位已经没了（在另一台设备上点了离开）、房间还在：点的是链接，就当新来的照常坐进去，别停在主页面说「你已离开房间」。被房主请离的照旧先说一声（2026-12-26 刁钻测试第二十三轮）
      if (r && r.state && !r.state.kicked && !r.state.spectator && !(r.state.players || []).some((p) => p.id === r.state.me && !p.left)) r = 'gone';
      if (r === 'gone') { NET.clearSession(sess.token); sess = null; }
      else if (sess.code === code) {   // 就是我还坐着的那个房间：接回去；「回到主页面」时替我开的托管收回来
        if (!r) { out('连不上服务器，过一会儿再试'); return; }
        await enter(r, sess.token);
        if (sess.auto && online && online.code === code && (!GZTIP || onlineAuto())) onlineAct('auto', { on: false });
        return;
      } else if (r) {   // 在别的房间里一盘正打着：不替他扔下那边，问一下
        const st = r.state, me = (st.players || []).find((p) => p.id === st.me);
        if (st.phase !== 'lobby' && st.game && st.game.phase !== 'match_end' && !st.spectator && me && !me.left) { out('', true); return; }
      }
    }
    const { res, err } = await joinDirect(code);
    if (res) enter(res, res.token, true);
    else if (err && err.error === 'room_not_found') out('房间 ' + code + ' 已经散了');
    else out(NET.message(err), true);
  }

  /* 加入房间：来的人脑子里记着的是那 4 位房号，所以房号放最上面、做大；昵称在下面，选填（填过的自动带上） */
  function showJoin(code, plain) {
    if (!NET) return;
    if (match && match.tutorial) { toast('先打完或跳过教程，再开联机'); return; }
    if (GZROOM && !plain) { NET.warm(); roomPvReady.then(() => (roomPv ? roomPv.showJoin(code) : showJoin(code, true))); return; }
    NET.warm();
    const ident = window.GamesShell && GamesShell.Identity;
    const nick = (ident && ident.getNick && ident.getNick()) || '';
    openDialog('<h2>加入房间</h2>' +
      '<input class="gz-input gz-code-input" data-code inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="4 位房号" aria-label="房号" value="' + esc(code || '') + '">' +
      '<div class="gz-field-label">昵称（选填）</div><input class="gz-input" data-nick maxlength="12" autocomplete="nickname" aria-label="昵称" value="' + esc(nick) + '">' +
      '<p class="gz-note gz-err" data-err hidden></p>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>取消</button>' +
      '<button type="button" class="gz-btn" data-act="watch">观战</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="join"' + (code ? ' data-autofocus' : '') + '>加入</button></div>',
      (d) => {
        const err = d.querySelector('[data-err]');
        const nickIn = d.querySelector('[data-nick]');
        nickLimit(nickIn);
        const codeIn = d.querySelector('[data-code]');
        const btn = d.querySelector('[data-act="join"]');
        const watchBtn = d.querySelector('[data-act="watch"]');
        const fail = (text) => { err.textContent = text; err.hidden = false; btn.disabled = false; watchBtn.disabled = false; };
        // 加入：先坐空位，没空位顶掉一个机器人；满了（四个真人）或这一局正打着，就先观战
        const join = async (mode) => {
          if (mode !== 'watch') mode = 'play';
          const c = codeIn.value.trim();
          if (!/^\d{4}$/.test(c)) { fail('房号是 4 位数字'); codeIn.focus(); return; }
          const v = nickIn.value.trim();   // 不填：服务器从昵称库里随机起一个
          { const bad = nickErr(v, '昵称', nick); if (bad) { fail(bad); nickIn.focus(); return; } }
          // 删空了就把记着的昵称也忘掉：下次创建房间同样随机起
          if (ident) { if (v) { if (ident.setNick) ident.setNick(v, true); } else if (ident.clearNick) ident.clearNick(); }
          err.hidden = true;
          btn.disabled = true; watchBtn.disabled = true;
          try {
            const res = await withConn(mode === 'watch' ? '正在进房间观战…' : '正在进房间…', () => NET.join(c, v, mode));
            startOnline(res.state, res.token, true);
            if (res.fellBack === 'room_full') toast('房间满了，先观战；有空位时可以坐下');
            else if (res.fellBack === 'wait_round_end') toast('这一局还在打，先观战；打完这一局就能坐下');
          } catch (e) { fail(formErr(e) || ''); }
        };
        d.querySelector('[data-close]').addEventListener('click', closeDialog);
        btn.addEventListener('click', () => join('play'));
        watchBtn.addEventListener('click', () => join('watch'));
        codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 4); });
        [codeIn, nickIn].forEach((x) => x.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); join('play'); } }));
        if (!code) setTimeout(() => codeIn.focus(), 0);
      });
  }

  // 刷新 / 重新打开页面：上次的房间还在就接回去
  async function resumeOnline(sess) {
    try {
      const res = await withConn('正在回到房间…', () => NET.once(sess.code, sess.token));
      startOnline(res.state, sess.token);
      return true;
    } catch (e) {
      // 只有服务器明确说房间没了 / 凭证不认（404 / 401）才忘掉；断网、服务器睡着之类的先留着，下次还能接（同百变小咪）
      if (movedAway(e)) {   // 中间在别的设备上打过：按房号进去，把座位接回这台
        const { res, err } = await withConn('正在回到房间…', () => joinDirect(sess.code, 'back'));
        if (res) { startOnline(res.state, res.token, true); return true; }
        e = err;
      }
      if (roomGone(e)) { sess.gone = true; NET.clearSession(sess.token); }
      return false;
    }
  }


  /* ───── 启动 ───── */

  /* 游戏里永远不选文字：只有正在输入的输入框（房号 / 昵称）可以；别处冒出来的选区（长按、双击、程序选中）立刻清掉。
   * CSS 那边也关了选字和长按菜单（见 gongzhu.css「只有输入框能选字」），这里兜住 CSS 管不到的情况。 */
  document.addEventListener('selectstart', (e) => { if (!editableEl(nodeEl(e.target))) e.preventDefault(); });
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed || editableEl(document.activeElement) || editableEl(nodeEl(sel.anchorNode))) return;
    sel.removeAllRanges();
  });
  document.addEventListener('contextmenu', (e) => { if (!editableEl(nodeEl(e.target))) e.preventDefault(); });

  els.play.addEventListener('click', playSelected);
  els.noExpose.addEventListener('click', () => {
    if (!match || !exposingMe() || busy) return;
    if (quizOn()) { quizAnswer(false); return; }
    exposePick = [];
    if (match.online) {
      exMine(true);
      busy = true; match.exposing = [];   // ov.held 留着：已经明了的（「好了」）照样显示到亮出来
      online.exposeSent = exposeKey(online.st.game);
      stopClock(); renderHand();
      onlineAct('expose', { cards: [] });
      othersExposeHint();
    } else { busy = true; timeouts = 0; match.exMe = true; if (HL) HL.expose(match, 'me'); applyExpose(0, ov.held.slice()); }   // 「好了」：按已经明了的算
  });
  $('gzRoundInfo').addEventListener('click', () => { if (match && !match.tutorial && !match.lobby && !match.demo) { if (GZFEN && match.online) showScores(); else showHistory(); } });
  if (GZFEN) $('gzRoundInfo').insertAdjacentHTML('beforeend', '<svg class="gz-round-fen" viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS.scores + '</svg>');
  $('gzSkipTut').addEventListener('click', () => { if (match.tutorial) endTutorial(true); });
  // 教程讲解时点牌桌任意处继续（顶栏按钮、弹窗照常）
  els.app.addEventListener('click', (e) => {
    // 看点下去时是从哪儿开始的（composedPath）：点「好」关掉设置 / 规则，弹窗先收了、这一下才传到这里，只看弹窗开没开会多往下讲一句（2026-12-26 刁钻测试第八轮）；菜单开着时点空白也只是收菜单
    if (!coachNext || !els.mask.hidden || (menuPanel && !menuPanel.hidden) || e.composedPath().some((x) => x === menuPanel || (x.matches && x.matches('.gz-dialog-mask, .gz-topbar, .gz-fit')))) return;
    const el = e.target.closest('#gzHand .gz-card'), c = el ? Number(el.dataset.card) : -1;
    coachAdvance();
    // 点的是自己的牌、这句讲完正好轮到我：这一下就把它选上。原来只算「继续」，像点了没反应，要再点一次才抬起来（2026-12-22 用户）
    if (c < 0 || coachNext || busy || !match.round) return;
    const now = els.hand.querySelector('[data-card="' + c + '"]');
    if (now) onCardTap(c, now);
  });
  // 点自己的头像：进入托管（机器人替我打）；托管中再点一下收回。教程、动画预览、大厅里不管
  // 观战：点别家的头像换到他身后看；打牌的人点别家头像 = 弹出道具面板扔过去（见「牌桌互动」）
  [1, 2, 3].forEach((l) => els.seats[l].addEventListener('click', (e) => {
    if (!e.target.closest('.gz-avatar')) return;
    if (online && online.watching && online.inGame) { switchView(srv(l)); return; }
    if (social && socialOk()) { propsAt = whoAt(l); social.openProps(l); }
  }));
  initSocial();
  if (GZHOST) loadHostPv();
  if (GZRIM) {
    // 类名先挂上（样式表在页面里直接引入），第一次画桌就是新排法；金线那层 svg 等脚本到了再画，不会先显示旧布局再跳
    const on = 'def'.includes(GZRIM.rim);
    els.app.classList.add('gzr', 'gzr-' + (on ? 'a' : GZRIM.rim), 'gzr-lobby-' + GZRIM.lobby, ...(on ? ['gzr-on', 'gzr-' + GZRIM.rim] : []));
    loadRimPv();
  }
  if (GZROOM) loadRoomPv();
  if (GZSHOP) loadShopPv();
  $('gzChatBtn').addEventListener('click', () => { if (social && socialOk()) social.openChat($('gzChatBtn')); });
  els.seats[0].addEventListener('click', (e) => {
    if (!e.target.closest('.gz-avatar') || !match || match.tutorial || match.demo || match.lobby || AUTO) return;
    if (match.online) {
      if (!online || !online.inGame || online.watching) return;
      // 两局之间桌上没牌：托管着可以点头像收回，没托管时点了不再开（?gzoff=b 预览）
      if (!match.round) { if (GZOFF && onlineAuto()) faceWait(0, () => onlineAct('auto', { on: false })); return; }
      const on = !onlineAuto();
      if (on && !canAutoNow()) return;   // 这一局服务器那边已经打完了，桌上还在放最后一墩
      faceWait(0, () => onlineAct('auto', { on }));
      if (on && !GZMSG) toast('托管中：机器人替你出牌。点头像或手牌收回');
      return;
    }
    if (autopilot) { setAutopilot(false); return; }
    if (!match.round) return;
    setAutopilot(true);
    takeOverNow();
    if (!GZMSG) toast('托管中：机器人替你出牌。点头像或手牌收回');
  });
  // 点弹窗外面关掉（见 openDialog）
  els.mask.addEventListener('click', (e) => {
    if (e.target !== els.mask) return;
    if (finIntro && els.dialog.classList.contains('is-intro')) { finIntro(); return; }   // 盘终收尾的入场动画还在放：点哪里都是跳过
    // 没有「好 / 取消」的弹窗（结算页等）点外面不关，主键晃一下提醒要点按钮（照百变小咪）
    const b = !els.dialog.querySelector('[data-close]') && els.dialog.querySelector('.gz-btn-primary:not([disabled])');
    if (b) { shake(b); return; }
    dismissDialog();
  });
  document.addEventListener('keydown', (e) => {
    if (feeOn) return;   // 正在收门票
    if (noticeEl && !noticeEl.hidden) return;   // 提示卡盖着：键盘归它自己管（2026-12-26 刁钻测试第十四轮：教程里按左右键，底下的讲解会跟着翻）
    if (e.key === 'Escape' && menuPanel && !menuPanel.hidden) { closeMenu(); $('gzMenuBtn').focus(); return; }   // 点过菜单里的空白，焦点就不在菜单上了（2026-12-26 刁钻测试第二十轮，百变小咪早就这样）
    if (e.key === 'Escape' && subMask && !subMask.hidden) { closeSub(); return; }
    if (e.key === 'Escape' && !els.mask.hidden) dismissDialog();
    if (e.key === 'Tab') trapTab(e);
    if (coverOn || !match || panelOn() || !$('gzFit').hidden) return;   // 「我的」/ 商店等整页面板、「窗口太小」盖着时，回车不能把底下选中的牌打出去（2026-12-22 边界排查）
    if ((menuPanel && !menuPanel.hidden) || (social && social.isOpen()) || e.repeat) return;   // 菜单、说一句、互动道具开着时也一样；按住不放只算一下（2026-12-26 刁钻测试第九轮）
    // 焦点停在按钮 / 输入框上：回车是按那个键（或在框里换行），不能顺带把选中的牌打出去
    const t = e.target, onControl = !!(t && t.closest && t.closest('button, input, textarea, select, a[href], [contenteditable="true"]'));
    if ((e.key === ' ' || e.key === 'Enter') && els.mask.hidden && coachNext && !onControl) { e.preventDefault(); coachAdvance(); return; }
    if (e.key === 'ArrowLeft' && GZTEACH && els.mask.hidden && !onControl) coachBack();
    if (e.key === 'Enter' && els.mask.hidden && !onControl && (!subMask || subMask.hidden)) playSelected();
  });
  /* 窗口变了：防抖后重算尺寸。牌局里（照百变小咪）只在页面在前台、且宽度真变了（转屏 / 拉窗口，差 40px 以上）时才重算——
   * 手机切后台截快照会把网页临时转成横屏、浏览器工具栏伸缩也发 resize，量到的是临时尺寸，回来就一直错着。
   * 「请转屏」提示正盖着、或牌桌已经放不下时照常重算（提示要能自己收起 / 弹出）。没在打牌（主菜单）就每次都算。
   * 尺寸不重算时，吃牌区的红桃扇还是按现在的座位宽度重排一遍（它的叠放间距是按像素写死的） */
  let resizeTimer = 0;
  const viewW = () => document.documentElement.clientWidth || window.innerWidth;
  const inGame = () => !!match && !coverOn;
  const resizeNow = (settled) => {
    if (inGame() && document.hidden) return;
    const fitOn = $('gzFit') && !$('gzFit').hidden;
    // 宽度没怎么变、牌桌也还放得下：不重算（只改高度把桌子挤出界了——比如电脑上把窗口拉矮——照样重算）
    // 例外：上次是在窗口临时变矮时把牌缩小的（微信里重进 / 收起键盘 / 小窗的一瞬间），现在窗口又高回来了——重量，不然牌一直小着
    const grewBack = squeezedH && window.innerHeight > squeezedH + 20;
    // 还有一个例外：宽度没变，可牌面该换一档大小了。手机退出上下分屏就是这样：宽度一点没变、分屏时也没缩过，手牌却一整盘都小着一成多（2026-12-27 刁钻测试第六十轮）
    if (inGame() && !fitOn && !grewBack && !(settled && squeezedH) && Math.abs(viewW() - sizeW) < 40 && Math.abs(wantU() - sizeU) < 1 && tableFits() && !tutSmall()) { refitCaps(); return; }
    // 先把吃的牌按现在的宽度排好再量：不然折叠屏合上、把窗口拉窄的时候，它们还按原来的宽度摊着、伸出牌桌，
    // 量成「放不下」，牌一路缩到最小（手牌只剩六成大），之后又量着放得下，就一直小着（2026-12-27 刁钻测试第五十一轮）。缩过的，等排版稳了再量一次
    if (inGame() && match.round) refitCaps();
    solveSize(); if (match) { renderHand(); refitCaps(); }
  };
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeNow(); refitCoach();
      if (lbFlip && lbFlip.isConnected) rcSync(lbFlip, lbQr);   // 等人页：圆键 / 二维码那一格的高矮跟着窗口变
      // 转屏时浏览器的布局常常晚一拍才稳定，过一会儿再量一次
      resizeTimer = setTimeout(() => { resizeNow(true); refitCoach(); }, 320);
    }, 80);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  /* 苹果手机（微信里常见）转屏时 resize 报得早：横过来又转回去，报的那一刻量到的还是横屏的宽，等排好版却不再报，手牌就一直按横屏排、伸出屏幕。
   * 所以盯着页面本身的宽度：真变了、又没人报过，就替它补报一次，所有听 resize 的地方一起跟上（2026-12-27 刁钻测试第四十五轮；复盘页 12-26 先碰到） */
  if (window.ResizeObserver) {
    let told = viewW();
    window.addEventListener('resize', () => { told = viewW(); }, true);
    new ResizeObserver(() => { if (Math.abs(viewW() - told) >= 40) window.dispatchEvent(new Event('resize')); }).observe(document.documentElement);
  }
  // 回到前台：在后台时没量，复核一次
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onResize(); });
  // 输完收起键盘：补量一次（输入时跳过了）
  document.addEventListener('focusout', () => { if (!typing()) onResize(); });

  /* 单机存档：封面「单机」接着打用（见 playSolo）；坏档 / 旧版本 / 打完的不认 */
  // 存档自检：任何一张牌在手牌 / 吃牌 / 桌上出现两次，就是坏档（旧版本留下的或被改过），直接作废重开
  function saneMatch(m) {
    const ok = (lists) => { const all = lists.flat(); return all.every((c) => Number.isInteger(c) && c >= 0 && c < 52) && new Set(all).size === all.length; };
    const four = (x, f) => Array.isArray(x) && x.length === 4 && x.every(f), num = Number.isFinite, seat = (x) => Number.isInteger(x) && x >= 0 && x < 4;
    const r = m.round, l = m.last;
    // 缺了一截（累计分、手牌、轮到谁……）的存档：以前照样「继续对局」，进去卡住不动或满屏 NaN，刷新也出不来（2026-12-26 刁钻测试第四轮）
    try {
      if (!four(m.totals, num) || !(m.roundNo >= 1) || !Array.isArray(m.exposing)) return false;
      if (r) {
        if (!r.rules || !seat(r.turn) || !seat(r.leader) || ![r.trick, r.history, r.exposed, r.played].every(Array.isArray) || ![r.hands, r.captured, r.voids].every((x) => four(x, Array.isArray)) || !four(r.led, () => true)) return false;
        if (!ok([...r.hands, ...r.captured, r.trick.map((p) => p.card)])) return false;
        const out = [0, 0, 0, 0]; r.history.forEach((t) => t.plays.forEach((p) => out[p.seat]++)); r.trick.forEach((p) => out[p.seat]++);
        if (r.trickNo !== r.history.length || !out.every((n, i) => n + r.hands[i].length === 13) || (r.trickNo < 13 && !R.legalFor(r, r.turn).length) || !R.roundScores(r).every(num)) return false;
      }
      if (l && (!ok(l.captured) || !four(l.scores, num) || !l.ctx || !Array.isArray(l.ctx.exposed) || !(l.roundNo >= 1))) return false;
      if (m.econ && !Array.isArray(m.econ.pays)) return false;
      if (m.econ && !TIER_ORDER.includes(m.econ.tier)) m.econ.tier = 'normal';
      if (m.history && !(Array.isArray(m.history) && m.history.every((h) => h && Array.isArray(h.scores) && Array.isArray(h.captured)))) delete m.history;   // 只是「分数」里前几局的明细，坏了就不显示，牌照打
      if (m.bots && !(Array.isArray(m.bots) && m.bots.length === 3 && m.bots.every((b) => b && b.nick))) m.bots = drawBots();
    } catch (_) { return false; }
    return true;
  }
  /* 单机「继续对局」卡左滑清除（2026-12-13 用户：照联机「回到房间」卡）：删掉存档；内存里暂停着的那一盘记下来不再认 */
  let soloDropped = null;
  const sameMode = () => soloBots() && !!match.team === teamOn();   // 桌上这一盘就是开局单上选着的那种
  function curSolo() { return sameMode() && match !== soloDropped ? soloNow(match) : loadSaved(teamOn()); }
  // seed = 那张「继续对局」卡上画的是哪一盘。别的窗口已经换了新的一盘：不清，返回 false
  function forgetSolo(seed) {
    const cur = curSolo();
    if (seed && cur && String(cur.seed) !== String(seed)) return false;
    if (soloEc(cur)) endSolo();   // 左滑「清除」：滑开再点、或用力一滑，已经算确认过了，不再弹窗问（2026-12-23 用户）
    if (sameMode()) soloDropped = match;
    if (tut && tut.saved) tut.saved = null;
    try { localStorage.removeItem(keyOf(teamOn())); } catch (_) { /* ignore */ }
    coverNoSolo();
  }
  function coverNoSolo() {   // 主页面「单机」上的小黄点 / 「接着打」一行撤掉
    const b = $('gzCover') && $('gzCover').querySelector('[data-cover="solo"]');
    if (b) { b.classList.remove('has-dot'); const sm = b.querySelector('small'); if (sm && sm.textContent.startsWith('接着打')) { sm.textContent = ''; sm.hidden = true; } }
  }
  function loadSaved(team = teamOn()) {
    const saved = readJSON(keyOf(team));
    if (!saved || saved.v !== VERSION || !saved.match || saved.match.over || !saneMatch(saved.match)) return null;
    const m = saved.match;
    if (!m.bots) {   // 12 月初以前的老存档：没有机器人名字、也没有场次
      // 一局都没打完的，「继续对局」卡上只有自己一个头像、一个 0，像凭空多出来的一盘（2026-12-22 用户）：当没有，顺手删掉；打过几局的补上三位机器人接着打
      if (!m.econ && !m.last && !(m.roundNo > 1)) { try { localStorage.removeItem(keyOf(team)); } catch (_) { /* ignore */ } return null; }
      m.bots = drawBots();
    }
    m.rules = R.normalizeRules(m.rules);
    if (HL) { try { HL.restore(m); } catch (_) { m.hl = null; } } else m.hl = null;
    keptSeeds.add(m.seed);
    return m;
  }

  /* ───── 封面 · 暂停 ─────
   * 进来时怎么走（boot，详见文件末尾）：
   *  · 动画预览 ?fxdemo=… → 预览；本机自测 ?gzauto=1 → 直接打单机，不出封面
   *  · 其余先停在封面（主菜单），进度条跑完露出「单机」「联机」，不硬接回上次的牌局：
   *    单机有存档 → 「单机」下面写「接着打第 N 局」；上次的联机房间问得到、还在 → 进度条跑完直接接回房间，
   *    问不到（断网 / 服务器没醒）→ 「联机」下面写「回到房间 1234」；
   *    点邀请链接 ?room=1234 进来 → 进度条跑完弹「加入房间」（房号已填好），单机存档原样不动
   * 打着单机切到后台（微信回个消息）也算暂停：机器人不偷跑、我的钟不走，回来点「继续」。联机不暂停（别人在等）。 */
  let coverOn = false;
  let mePv = null;   // 封面和「我的」预览（?gzcover=b，gongzhu-me-pv.js）
  let liveRoom = null;   // 上次在的联机房间（主菜单里「联机」= 回到这个房间）
  let staleRoom = null;   // 点了别的房间的邀请链接时丢下的上一个房间：真进了新房间，就替我在那边点「离开」，别一直占着座位
  function showCover(msg) {
    const el = $('gzCover');
    setTimeout(() => { if (coverOn) warmAi([settings.tier], teamOn()); }, 1500);   // 主菜单停着时：上次选的档位先下好
    coverOn = true;
    closeDialog(); closeMenu(); hideCoach();
    const art = el.querySelector('.gz-cover-art');
    if (!art.innerHTML) art.innerHTML = ART.pig;
    const m = curSolo();
    const resume = el.querySelector('[data-cover="solo"] small');
    resume.textContent = m && (m.round || m.last) ? '接着打第 ' + m.roundNo + ' 局' : '';
    resume.hidden = !resume.textContent;
    el.querySelector('[data-cover="online"]').hidden = !NET;
    if (liveRoom && !liveRoom.left && (!NET || !NET.readSession())) liveRoom = null;
    if (liveRoom && !liveRoom.left && homeStale(NET.readSession())) forgetHomeRoom();
    if (GZQUIT && NET && !liveRoom && !NET.readSession()) { const lr = readLeftRoom(); if (lr) liveRoom = Object.assign({ left: true }, lr); }   // 退出过的那一盘
    // ?gzcover=b（2026-12-07 用户）：「联机」不带说明小字（回房间那句照留）；底下小字一律「新手教程」，旁边并排「设置」
    el.querySelector('[data-cover="online"] small').textContent = HOME_B ? '' : liveRoom ? '回到房间 ' + liveRoom.code : GZCOVER ? '' : '创建 / 加入房间';
    if (HOME_B) {   // 不写字，只亮小黄点
      el.querySelector('[data-cover="solo"]').classList.toggle('has-dot', !resume.hidden);
      el.querySelector('[data-cover="online"]').classList.toggle('has-dot', !!liveRoom);
      resume.textContent = ''; resume.hidden = true;
    }
    el.querySelector('[data-cover="tutorial"]').textContent = GZCOVER || readJSON(TUT_KEY) ? '新手教程' : '第一次玩？先学一局';
    el.querySelector('[data-cover="exit"]').hidden = !FROM_SITE;
    if (mePv && mePv.paintChip) mePv.paintChip();   // ?gzclaim：回主页时重算「我的」里有没有能领的
    coverStep('main');
    el.hidden = false;
    els.app.classList.add('is-cover');
    if (coverUi) coverUi.show();
    peekHome();
    if (msg) toast(msg);
    if (GZEXP && expAskDue) { if (window.GZFlow) window.GZFlow.add({ id: 'expose', tier: 'tip', when: () => expAskDue && coverOn, show: askExpose }); else setTimeout(askExpose, 500); }
  }
  /* ?gzexp=b：不明牌打完一局、回到主页面 → 问一次「试试明牌？」（每台设备只问一次）。画：四张能明的牌明出来的样子摊成扇形。
   * 「学习教程」进明牌教程（学完开局单上的明牌自动打开）；「以后再说」就算了，想开自己去开局单上点 */
  let expAskDue = false;
  function askExpose() {
    if (!expAskDue || !coverOn || settings.expose || readJSON(EXP_ASK_KEY) || (!GZEXP_NEW && readJSON(ADV_KEY))) return;
    if (!$('gzDialogMask').hidden) return;   // 别的弹窗正开着：下次回主页面再问
    expAskDue = false;
    writeJSON(EXP_ASK_KEY, 1);
    trk('tut', { k: 'ask', a: 'show' });   // 用服务器认得的事件名（expask 不在放行名单里，一直被丢掉）
    const fan = R.EXPOSABLE.map((c, i) => '<span class="gz-expask-c" style="--i:' + (i - 1.5) + '">' + cardHtml(c, 'is-exposed', true) + '</span>').join('');
    openDialog('<div class="gz-expask-art" aria-hidden="true">' + fan + '</div><h2>试试明牌？</h2>' +
      '<div class="gz-actions"><button type="button" class="gz-btn" data-close>以后再说</button>' +
      '<button type="button" class="gz-btn gz-btn-primary" data-act="learn" data-autofocus>学习教程</button></div>',   // 2026-12-16 用户：不要博士帽
    (d) => {
      d.classList.add('is-expask');
      POP.dress(d, 'day');
      d.querySelector('[data-close]').addEventListener('click', () => { trk('tut', { k: 'ask', a: 'later' }); closeDialog(); });
      d.querySelector('[data-act="learn"]').addEventListener('click', () => {
        trk('tut', { k: 'ask', a: 'learn' });
        closeDialog(); hideCover(); tutFromCover = true; startTutorial(false, 'adv');
      });
    });
  }
  function hideCover() {
    coverOn = false;
    $('gzCover').hidden = true;
    els.app.classList.remove('is-cover');
    if (coverUi) coverUi.hide();
  }
  // 封面两步：先选单机 / 联机；联机再选创建 / 加入
  function coverStep(k) {
    $('gzCover').querySelectorAll('[data-cover-step]').forEach((x) => { x.hidden = x.dataset.coverStep !== k; });
  }

  /* 空的新手机登录了老账号：进度拉回来之前停在加载页上（换上以后刷新，也是从加载页开始），别顶着账号的名字露出 10,000 猪币、0 盘（2026-12-27 刁钻测试第二十八轮） */
  window.GZ_HOLD = (p) => {
    if (!coverOn || $('gzCover').hidden) return;
    const A = window.GongzhuAcct, t0 = performance.now(), i = $('gzCover').querySelector('.gz-cover-load i');
    let ok = false;
    const end = () => { ok = true; };
    p.then(end, end);
    i.style.transform = 'scaleX(.5)';
    coverStep('load');
    // 从签到、任务、战绩这些整页里登录的：整页盖在加载页上面，照样顶着账号露 10,000、0 盘，这几秒点的签到也会被换掉 → 先收起来，换好刷新后还是这一页（2026-12-27 刁钻测试第三十一轮）
    const pages = [...document.querySelectorAll('.gzmp')];
    pages.forEach((x) => { x.style.display = 'none'; });
    (async () => {
      while (performance.now() - t0 < (A && A.going() ? 15000 : ok ? 0 : 12000)) await new Promise((r) => setTimeout(r, 30));
      pages.forEach((x) => { x.style.display = ''; });
      if (coverOn) coverStep('main');
    })();
  };

  // 单机停下来：作废所有排着的回调（机器人出牌、动画），钟停住，存一下。之后从 playSolo 原样接着打——和刷新页面后接存档走的是同一条路
  function freezeSolo() {
    if (!soloBots()) return;
    clearScene(true);
    stopClock();
    busy = true;
    exposeWait = null;
    save();
  }
  /* 暂停页预览（?gzmenu=pause-a|pause-b）：甲 照百变小咪——正中一个大暂停图标，下面左「主页面」（小房子）右「继续」（播放三角）；
   * 乙 保留竖排两颗大键，只把「暂停」两个大字换成同一个图标。点窗外 / Esc 都等于继续（「继续」带 data-close） */
  const PAUSE_IC = '<div class="gz-pause-ic" role="img" aria-label="暂停"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><rect x="34" y="28" width="11" height="44" rx="3.5"/><rect x="55" y="28" width="11" height="44" rx="3.5"/></svg></div>';
  const PLAY_IC = '<svg class="gz-btn-ic is-fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const HOME_IC = '<svg class="gz-btn-ic" viewBox="0 0 24 24" aria-hidden="true">' + MENU_ICONS.cover + '</svg>';
  /* ?gzui=b 的暂停页（2026-12-07 用户：少写字、照百变小咪画一只会动的）：猪趴着打盹，头顶一串 Z 往上飘、肚子一起一伏；
   * 点它一下醒过来瞪你一眼（就是牌面上那只坏猪），过一会儿又睡回去。不写「暂停」两个字，两颗键各带图标。 */
  function napPig() {
    const n = ++pigSeq, z = '<path d="M0 0h9L0 11h9" fill="none" stroke="#3d5878" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
    return '<svg viewBox="0 0 200 170" aria-hidden="true">' +
      '<defs><radialGradient id="gznB' + n + '" cx=".55" cy=".3" r=".8"><stop offset="0" stop-color="#fbc6cf"/><stop offset=".65" stop-color="#f2a6b3"/><stop offset="1" stop-color="#e48a9c"/></radialGradient></defs>' +
      '<ellipse cx="100" cy="156" rx="74" ry="8" fill="#1d1b18" opacity=".1"/>' +
      '<path d="M158 120q22-4 16-20q-4-10-12-4q-6 6 2 10" fill="none" stroke="#e48a9c" stroke-width="5" stroke-linecap="round"/>' +   // 卷尾巴
      '<g class="gz-nap-body"><ellipse cx="112" cy="124" rx="58" ry="34" fill="url(#gznB' + n + ')"/><ellipse cx="126" cy="108" rx="26" ry="8" fill="#fff" opacity=".28"/></g>' +
      '<ellipse cx="66" cy="152" rx="15" ry="7" fill="#e48a9c"/><ellipse cx="140" cy="153" rx="15" ry="7" fill="#e48a9c"/><ellipse cx="62" cy="150" rx="6" ry="2" fill="#fff" opacity=".3"/><ellipse cx="136" cy="151" rx="6" ry="2" fill="#fff" opacity=".3"/>' +
      '<g class="gz-nap-head" transform="translate(14 46) scale(.82)"><g class="gz-nap-shut">' + pigHead(n + 's', 'sleep') + '</g><g class="gz-nap-open">' + pigHead(n + 'o', 'awake') + '</g></g>' +
      '<g class="gz-nap-z" transform="translate(132 50)">' + [0, 1, 2].map((k) => '<g style="--i:' + k + '">' + z + '</g>').join('') + '</g></svg>';
  }
  /* ?gznap=b（2026-12-11 用户：原来那只别的都行，就是脚像散落在地上、尾巴不好看）：身子、头、Z 全照原版，
   * 只换两处——四条短腿从肚子底下长出来、蹄尖一截深色（前腿一对在头下、后腿一对在屁股下），尾巴改成一根细的小卷 */
  function napPigB() {
    const n = ++pigSeq, z = '<path d="M0 0h9L0 11h9" fill="none" stroke="#3d5878" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
    // 一条腿：圆头短柱从身子底下伸出来，底下一截深一点的蹄子，中间一道蹄缝
    const leg = (x, sh) => '<g transform="translate(' + x + ' 0)"><path d="M-8 128v20a8 7 0 0 0 16 0v-20Z" fill="' + (sh ? '#e48a9c' : '#ee9cad') + '"/>' +
      '<path d="M-8 144a8 7 0 0 0 16 0v-1h-16Z" fill="#c96a80"/><path d="M0 145v6" stroke="#a9546a" stroke-width="1.3" stroke-linecap="round"/></g>';
    return '<svg viewBox="0 0 200 170" aria-hidden="true">' +
      '<defs><radialGradient id="gznB' + n + '" cx=".55" cy=".3" r=".8"><stop offset="0" stop-color="#fbc6cf"/><stop offset=".65" stop-color="#f2a6b3"/><stop offset="1" stop-color="#e48a9c"/></radialGradient></defs>' +
      '<ellipse cx="112" cy="153" rx="70" ry="6" fill="#1d1b18" opacity=".1"/>' +
      leg(134, 1) + leg(74, 1) + leg(148, 0) + leg(90, 0) +   // 四条腿都在身子后面，只露出底下一截；远侧两条暗一点
      '<path d="M166 106c7-1 12-5 11-10c-1-4-6-5-8-2c-2 3 1 6 5 5" fill="none" stroke="#e48a9c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +   // 小卷尾巴
      '<g class="gz-nap-body"><ellipse cx="112" cy="118" rx="58" ry="31" fill="url(#gznB' + n + ')"/><ellipse cx="126" cy="100" rx="26" ry="8" fill="#fff" opacity=".28"/></g>' +
      '<g class="gz-nap-head" transform="translate(14 42) scale(.82)"><g class="gz-nap-shut">' + pigHead(n + 's', 'sleep') + '</g><g class="gz-nap-open">' + pigHead(n + 'o', 'awake') + '</g></g>' +
      '<g class="gz-nap-z" transform="translate(132 50)">' + [0, 1, 2].map((k) => '<g style="--i:' + k + '">' + z + '</g>').join('') + '</g></svg>';
  }
  // 暂停弹窗里那只猪：单机、联机同一只；点一下醒过来，一会儿又睡回去
  function pausePigHtml() { return '<button type="button" class="gz-pause-pig" aria-label="暂停中，点一下逗逗猪">' + (PIG2 ? PIG2.nap() : GZNAP ? napPigB() : napPig()) + '</button>'; }
  function wirePausePig(d) {
    const pig = d.querySelector('.gz-pause-pig');
    let back = 0;
    pig.addEventListener('click', () => { pig.classList.add('is-awake'); snd('pig'); clearTimeout(back); back = setTimeout(() => pig.classList.remove('is-awake'), 1600); });
  }
  function showPause() {
    if (UI_B) {
      openDialog(pausePigHtml() +
        '<div class="gz-actions"><button type="button" class="gz-btn" data-act="cover">' + HOME_IC + '主页面</button>' +
        '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>' + PLAY_IC + '继续</button></div>',
      (d) => {
        d.classList.add('is-pause', 'is-pause-pig');
        POP.dress(d, 'eve', { w: 280, sh: 158 });
        d.querySelector('[data-close]').addEventListener('click', () => { closeDialog(); playSolo(match); });
        d.querySelector('[data-act="cover"]').addEventListener('click', () => showCover());
        wirePausePig(d);
      });
      return;
    }
    const html = MENU_PV.pause === 'pause-a'
      ? PAUSE_IC + '<div class="gz-actions"><button type="button" class="gz-btn" data-act="cover">' + HOME_IC + '主页面</button>' +
        '<button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>' + PLAY_IC + '继续</button></div>'
      : (MENU_PV.pause === 'pause-b' ? PAUSE_IC : '<h2>暂停</h2>') +
        '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>继续</button>' +
        '<button type="button" class="gz-btn" data-act="cover">回到主页面</button></div>';
    openDialog(html,
      (d) => {
        d.classList.add('is-pause');
        if (MENU_PV.pause) d.classList.add('is-' + MENU_PV.pause);
        d.querySelector('[data-close]').addEventListener('click', () => { closeDialog(); playSolo(match); });
        d.querySelector('[data-act="cover"]').addEventListener('click', () => showCover());
      });
  }
  // 进单机：给了这一盘就接着打（打到哪算哪），没给就新开一盘
  function playSolo(m) {
    if (m) {
      m = soloNow(m);
      if (!m) { leaveFinishedSolo(); return; }   // 这一盘已经在别的标签页里打完了
    }
    hideCover();
    warmAi([m && m.econ ? m.econ.tier : settings.tier].concat(m && Array.isArray(m.bots) ? m.bots.map((b) => b && b.tier).filter(Boolean) : []), m ? !!m.team : teamOn());
    stopClock();
    busy = false; selected = -1; exposePick = []; ov.held = []; exposeWait = null;   // ov.trick 留着：暂停打断的那一轮由 step 重放
    if (!m) { newMatch(); startRound(); return; }
    match = m;
    if (!match.bots) match.bots = drawBots();   // 老存档没有机器人名字：现在抽一次，记进去
    applySoloIdentity();
    save();
    renderAll();
    if (match.round) step();
    else if (match.last) showSettlement();
    else startRound();
  }
  // 切到后台：单机一局正打着、没开着别的弹窗，就停下来，回来看到「暂停中」
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || AUTO || coverOn || !soloBots() || !match.round || !els.mask.hidden) return;
    closeMenu();
    freezeSolo();
    showPause();
  });

  $('gzMenuBtn').addEventListener('click', toggleMenu);
  // ?gzhome=b：左上「拱猪」字标（gongzhu-me-pv.js 摆的 .gzme-brand）点了回主页面，走菜单「回到主页面」同一条路
  if (GZHOME) document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('.gzme-brand') || coverOn || !match) return;
    if (!els.mask.hidden) return;   // 有弹窗开着（结算、暂停…）时不管，免得跟弹窗里的键打架
    if (match.online) { if (online && GZLEAVE) menuAct('roomhome'); return; }
    menuAct('cover');
  });
  $('gzPauseBtn').addEventListener('click', () => {
    if (coverOn || !soloBots() || !match.round || !els.mask.hidden) return;
    closeMenu();
    freezeSolo();
    showPause();
  });
  $('gzCover').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cover]');
    if (!b) return;
    const k = b.dataset.cover;
    trk('cv', { k });
    if (k === 'solo' && firstAsk(b)) return;   // 第一次来的人先问要不要学教程（见 firstAsk）
    if (k === 'online' && HOME_B && NET && !liveRoom && !ROOM2) { createRoom(); return; }   // 直接建房进房间
    if (coverUi && coverUi.click(k, b)) return;
    if (k === 'solo') playSolo(curSolo());
    else if (k === 'online') {
      if (!liveRoom) { NET.warm(); coverStep('online'); return; }
      if (GZLEAVE) { backToRoom(liveRoom); return; }
      if (liveRoom.left) { rejoinLeft(liveRoom); return; }
      const sess = liveRoom;
      resumeOnline(sess).then((ok) => {
        if (ok) return;
        if (!sess.gone) { showCover('连不上服务器，过一会儿再试'); return; }
        liveRoom = null; showCover('上次的房间已经没了');
        if (!coverUi || !coverUi.click('online')) coverStep('online');
      });
    }
    else if (k === 'back') coverStep('main');
    else if (k === 'create') createRoom();
    else if (k === 'join') showJoin('');
    else if (k === 'tutorial' && GZTEACH) pickTutorial();
    else if (k === 'tutorial') { hideCover(); tutFromCover = true; startTutorial(!readJSON(TUT_KEY)); }
    else if (k === 'exit') location.href = '/toolbox/';
  });
  // 大厅：点座位（空位加机器人 / 坐过去，机器人换档，房主请人离开）；中间面板的几个按钮
  els.table.addEventListener('click', (e) => {
    if (ov.deal) { if (DEAL_TAP_SKIP) skipDeal(); return; }   // 发牌中点屏幕：默认不理（旧版 ?gzdskip=1 是直接发完）
    if (countdown) return;
    const seat = e.target.closest('[data-lseat]');
    if (seat && online && match && match.lobby) { showSeatMenu(+seat.dataset.lseat); return; }
    const nb = e.target.closest('#gzLobby [data-nb]');
    if (nb && online) { lobbyRcClick(nb); return; }
    const lb = e.target.closest('[data-lb]');
    if (!lb || !online) return;
    const act = lb.dataset.lb;
    if (act === 'copy-link') copyText(NET.inviteUrl(online.code), '邀请链接已复制');
    if (act === 'rules' || act === 'rules2') showRoomRules('view');   // 房主在大厅里点 = 改规则（showRoomRules 里转给 editRoomRules）
    if (act === 'start') hostStart();
    if (act === 'ready') {
      if (performance.now() - (online.readyAt || -999) < 500) return;   // 连点两下算一下，别刚准备就取消了（同两局之间 toggleReady）
      online.readyAt = performance.now();
      const me = online.st.players.find((p) => p.id === online.st.me);
      lobbyOp('ready', { on: !(me && me.ready), v: online.base.version });
    }
    if (act === 'sit') watchSit(null, lb);
    if (act === 'reteam') POP.wait(lb, () => lobbyOp('reteam'));
    if (act === 'leave') askLeave('', (heir) => leaveOnline(null, true, null, heir));
  });

  /* ───── 动画预览：?fxdemo=sweep|eat|clash|sheepdbl|pigdbl|triple ─────
   * 在真牌桌上反复放「一轮结束」那一下（走的就是正式出牌时的同一套收牌 / 特效代码），不动存档。 */
  const H12 = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
  const DEMOS = {
    sweep: ['没分的一轮', [1, 4, 7, 11]],
    pig: ['吃猪', [1, 10, 4, 7]],                    // ♠3 ♠Q ♠6 ♠9
    sheep: ['吃羊', [27, 35, 29, 31]],               // ♦3 ♦J ♦5 ♦7
    dbl: ['变压器（已有红桃）', [42, 47, 44, 50], [13, 15, 20]],   // ♣5 ♣10 ♣7 ♣K；赢家已吃 ♥2 ♥4 ♥9
    ah: ['收全红', [42, 50, 25, 44], H12],             // ♣5 ♣K ♥A ♣7            // ♠3 ♠6 ♠9 ♠K：全钻进赢家头像
    eat: ['有分的一轮', [42, 46, 18, 50]],           // ♣5 ♣9 ♥7(垫) ♣K：红桃插进吃牌区，其余进头像
    insert: ['插进红桃扇', [42, 46, 18, 50], [13, 15, 20, 22]],   // 赢家已有 ♥2 ♥4 ♥9 ♥J，♥7 要插到中间
    clash: ['猪羊对撞', [27, 35, 10, 38]],           // ♦3 ♦J ♠Q(垫) ♦A
    sheepdbl: ['羊 × 变压器', [28, 35, 47, 38]],     // ♦4 ♦J ♣10(垫) ♦A
    pigdbl: ['猪 × 变压器', [1, 10, 47, 12]],        // ♠3 ♠Q ♣10(垫) ♠A
    triple: ['猪羊变压器三角对撞', [27, 35, 10, 47, 38]],   // ♦3 ♦J ♠Q ♣10 ♦A（取后四张）
    // 全红 + 猪 / 羊 / ×2：赢家已吃 ♥2–♥K，这一轮再收 ♥A 凑齐 13 张
    ahpig: ['全红 + 猪', [42, 50, 25, 10], H12],               // ♣5 ♣K ♥A(垫) ♠Q(垫)
    ahsheep: ['全红 + 羊', [42, 50, 25, 35], H12],             // ♣5 ♣K ♥A ♦J
    ahdbl: ['全红 + ×2', [42, 47, 25, 50], H12],               // ♣5 ♣10 ♥A ♣K
    ahpigsheep: ['全红 + 猪羊', [42, 10, 25, 35], H12],        // ♣5 ♠Q ♥A ♦J
    ahpigdbl: ['全红 + 猪 ×2', [42, 10, 25, 47], H12],         // ♣5 ♠Q ♥A ♣10
    ahsheepdbl: ['全红 + 羊 ×2', [42, 35, 25, 47], H12],       // ♣5 ♦J ♥A ♣10
  };
  // ?fxdemo=deal：开局发牌一遍遍循环播，「再发一次」重播
  function startDealDemo() {
    match = { demo: true, rules: R.normalizeRules({}), totals: [0, 0, 0, 0], roundNo: 1, pigTaker: -1, seed: 1, round: null, exposing: [], last: null, over: false };
    let seed = 7;
    const fresh = () => { match.round = R.createRound(R.deal(R.makeRng(seed++)), 0, -1, match.rules); };
    fresh();
    busy = true;
    renderAll();
    const bar = document.createElement('div');
    bar.className = 'gz-demo';
    bar.innerHTML = '<b>发牌预览</b><button type="button" data-again>再发一次</button><a href="' + location.pathname + '">去牌桌</a>';
    bar.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-again]')) go(); });
    els.table.appendChild(bar);
    const cr = els.center.getBoundingClientRect();   // 挪到桌子中下方，别挡住上面三家
    bar.style.top = Math.round(cr.top + cr.height * 0.74) + 'px';
    let timer = 0;
    const go = () => {
      clearTimeout(timer);
      token++;
      fresh();
      dealIntro().then(() => { busy = true; renderHand(); timer = setTimeout(go, 2200); });
    };
    setTimeout(go, 500);
  }
  /* ?fxdemo=final（配 ?gzpv=final-a|b|c，不带 = 现状）：一组固定的假数据直接演「一盘结束」——桌上累计分数完 → 收尾页。
   * &case= one 下家当猪（默认）/ me 我当猪 / tie 两家并列当猪 + 两家并列第一 / stop 「不设终点」叫停、不评猪 */
  const FIN_CASES = {
    one: ['下家当猪', [185, -1045, 320, -160], [[1, 3], [2, 2], [3, 1]]],
    me: ['我当猪', [-1010, 240, 95, -310], [[0, 4], [3, 2], [1, 1]]],
    tie: ['两家并列当猪', [140, -1020, 140, -1020], [[1, 3], [3, 3], [2, 1]]],
    stop: ['叫停不评猪', [-380, 210, 455, -90], [[0, 2], [3, 1], [1, 1]]],
    // 结算条刻度演示（?fxdemo=final&gzend=0&gzres=b&case=…）：小 / 中 / 大 / 极端
    s300: ['刻度·两三百', [120, -80, 210, -250], [[1, 1]]],
    s600: ['刻度·五六百', [540, -380, 180, -100], [[1, 1], [3, 1]]],
    s2k: ['刻度·上千', [1350, -820, 300, -560], [[1, 2], [3, 1]]],
    s4k: ['刻度·几千', [3400, -160, 900, -2300], [[1, 2], [3, 2]]],
    // ?gzrange=b 演示（照默认「到 −1000 结束」）：开局都在 ±500 内 / 像截图那局 +784 / 有人回落到 +1,500
    k500: ['新刻度·开局', [210, -130, 60, -140], [[1, 1]]],
    k800: ['新刻度·七八百', [128, -330, -580, 784], [[1, 1], [2, 1]]],
    k1500: ['新刻度·一千五', [1480, -760, -420, -320], [[1, 2], [2, 1]]],
    // ?gzscale=b 换刻度演示（配 &gzs0=上一局刻度）：上一局都在 ±500 内、这一局有人过 500
    kup: ['换刻度·过五百', [128, -330, -480, 590], [[1, 1], [2, 1]]],
  };
  const FIN_VERS = { '': '现状', 'final-b1': '乙一 红榜', 'final-b2': '乙二 经折', 'final-b3': '乙三 宣纸卷', 'final-b3a': '卷·素绢灰青', 'final-b3a1': '素绢·章在分数左', 'final-b3a2': '素绢·头像换成猪', 'final-b3b': '卷·檀木赭石', 'final-b3c': '卷·水墨', 'final-b3d': '卷·青绿', 'final-b': '乙 旧卷轴', 'final-c': '丙 原表加奖章', 'final-a': '甲 领奖台' };
  function startFinalDemo() {
    const q = new URLSearchParams(location.search);
    const cs = FIN_CASES[q.get('case')] ? q.get('case') : 'one';
    const [, totals, pigBy] = FIN_CASES[cs];
    const A = window.GongzhuAvatars;
    if (A) { NAMES = ['我', A.BOT_NICKS[0], A.BOT_NICKS[4], A.BOT_NICKS[7]]; AVATARS = ['我'].concat([0, 3, 5].map((i) => 'svg:' + A.ROBOT[i % A.ROBOT.length].id)); buildSeats(); }
    const rules = R.normalizeRules((cs === 'stop' || /^s\d/.test(cs)) ? { end: 'none' } : {});
    // 九局的吃牌：猪 / 羊按 pigBy 分给各家（[座位, 吃猪次数]），羊轮着给；最后一局再配一手红桃，结算表有东西看
    const pigSeats = [].concat(...pigBy.map(([seat, n]) => Array(n).fill(seat)));
    const history = [];
    for (let k = 1; k <= 9; k++) {
      const r = R.createRound(R.deal(R.makeRng(k)), 0, -1, rules);
      r.captured = [[], [], [], []];
      if (k <= pigSeats.length) r.captured[pigSeats[k - 1]].push(R.PIG);
      if (!(k === 9 && /^s\d/.test(cs))) r.captured[(k * 3) % 4].push(R.SHEEP);   // 刻度演示：末局下家什么都没吃
      if (k === 9) { r.captured[2].push(13, 15, 20, R.DOUBLER); r.captured[1].push(17, 22, 24); r.captured[0].push(14); }
      history.push({ roundNo: k, captured: r.captured, scores: R.roundScores(r), ctx: R.scoreCtx(r) });
    }
    const last = history[8];
    const before = totals.map((x, s) => x - last.scores[s]);
    let boot = 0;
    const go = () => {
      clearTimeout(boot);   // 开场那一下还没到就点了「重播」：别再播第二遍
      token++; closeDialog();
      match = { demo: true, rules, totals: before.slice(), roundNo: 9, pigTaker: -1, seed: 1, round: null, exposing: [], last, history, over: true, losers: rules.end === 'none' ? [] : undefined };
      busy = true;
      renderAll();
      const my = token;
      setTimeout(() => {
        if (my !== token) return;
        match.totals = totals.slice();
        settleOnTable(() => { matchEndSound(); showSettlement(); });
      }, 700);
    };
    finDemoReplay = go;
    const bar = document.createElement('div');
    bar.className = 'gz-demo gz-demo-fin';
    const opt = (o, cur) => Object.keys(o).map((k) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + o[k][0] + '</option>').join('');
    bar.innerHTML = '<b>盘终预览</b><select data-v aria-label="版本">' + Object.keys(FIN_VERS).map((k) => '<option value="' + k + '"' + (k === GZPV ? ' selected' : '') + '>' + FIN_VERS[k] + '</option>').join('') + '</select>' +
      '<select data-c aria-label="局面">' + opt(FIN_CASES, cs) + '</select><button type="button" data-again>重播</button>';
    bar.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-again]')) go(); });
    bar.addEventListener('change', () => {
      const u = new URLSearchParams({ fxdemo: 'final' });
      if (bar.querySelector('[data-v]').value) u.set('gzpv', bar.querySelector('[data-v]').value);
      u.set('case', bar.querySelector('[data-c]').value);
      location.search = '?' + u.toString();
    });
    els.app.appendChild(bar);
    boot = setTimeout(go, 400);
  }
  function startDemo(kind) {
    if (kind === 'deal') { startDealDemo(); return; }
    if (kind === 'final') { startFinalDemo(); return; }
    if (kind === 'play') { startPlayDemo(); return; }
    const demo = DEMOS[kind] ? kind : 'sweep';
    match = { demo: true, rules: R.normalizeRules({}), totals: [0, 0, 0, 0], roundNo: 1, pigTaker: -1, seed: 1, round: null, exposing: [], last: null, over: false };
    match.round = R.createRound(R.deal(R.makeRng(7)), 0, -1, match.rules);
    busy = true;
    renderAll();
    const bar = document.createElement('div');
    bar.className = 'gz-demo';
    bar.innerHTML = '<b>动画预览</b><select data-demo aria-label="局面">' +
      Object.keys(DEMOS).map((k) => '<option value="' + k + '"' + (k === demo ? ' selected' : '') + '>' + DEMOS[k][0] + '</option>').join('') + '</select>' +
      '<a href="' + location.pathname + '">回到牌桌</a>';
    bar.addEventListener('change', () => { const u = new URLSearchParams(location.search); u.set('fxdemo', bar.querySelector('[data-demo]').value); location.search = '?' + u; });   // 其它开关（?gzfx=b 等）留着
    els.table.appendChild(bar);
    let k = +(new URLSearchParams(location.search).get('lead') || 0) || 0;   // &lead=1..3：第一轮换人先出（看不同座位吃到）
    const loop = () => {
      const r = match.round;
      const cards = DEMOS[demo][1].slice(-4);
      const leader = k++ % 4;
      const plays = cards.map((c, i) => ({ seat: (leader + i) % 4, card: c }));
      const w = R.trickWinner(plays);
      const pre = DEMOS[demo][2] || [];
      r.captured = [[], [], [], []];
      r.captured[w] = pre.slice();
      r.exposed = [];
      ov.trick = null;
      renderSeats();
      renderTrick(plays);
      schedule(() => {
        r.captured[w] = pre.concat(cards.filter(R.isScoring));
        const done = { winner: w, plays };
        ov.trick = { match, done, talk: null, hold: new Set(cards.filter(R.isScoring)), onTable: true, lead: false, fxing: false, replay: false };
        showLead(-1);
        const fxMs = playTrickFx(done, planTrickFx(done));
        if (fxMs) setFxing(true);
        schedule(() => {
          setFxing(false);
          schedule(loop, flyTrick(plays, w) + 1500);
        }, fxMs ? Math.max(0, fxMs - 150) : 0);
      }, 1100);
    };
    schedule(loop, 500);
  }

  /* ───── 封面：单机 / 联机的设置单（2026-11-22 用户在三版预览里挑了甲，界面在 gongzhu-cover.js）─────
   * 这里只把它要用的几样递过去；它没装上（脚本没加载到）就照老样子：单机一步开局、联机两层 */
  let coverUi = null;
  // 单机新开一盘（不管有没有存档）；bots 给了就用这三位（设置单上先摆出来、各自选了档位的那三位）
  function playSoloFresh(bots) {
    hideCover();
    warmAi([settings.tier], teamOn());
    stopClock();
    clearScene();
    busy = true; setAutopilot(false);   // 先收托管再放开：收的时候别把旧局的明牌接着跑起来
    busy = false; selected = -1; exposePick = []; ov.held = []; exposeWait = null;
    if (social) social.clear();
    newMatch();
    if (bots && bots.length === 3) { match.bots = bots; applySoloIdentity(); }
    startRound();
  }
  // 封面上直接用房号进房间（不弹「加入房间」框）：昵称用记着的，没有就让服务器随机起；失败抛出去由封面显示
  async function joinByCode(code, mode) {
    if (match && match.tutorial) throw { error: 'tutorial' };
    const ident = window.GamesShell && GamesShell.Identity;
    const nick = (ident && ident.getNick && ident.getNick()) || '';
    const res = await withConn(mode === 'watch' ? '正在进房间观战…' : '正在进房间…', () => NET.join(code, nick, mode === 'watch' || mode === 'back' ? mode : 'play'));
    startOnline(res.state, res.token, true);
    if (res.fellBack === 'room_full') toast('房间满了，先观战；有空位时可以坐下');
    else if (res.fellBack === 'wait_round_end') toast('这一局还在打，先观战；打完这一局就能坐下');
  }
  try {
    coverUi = window.GongzhuCover && window.GongzhuCover.install({
      cover: $('gzCover'), settings, R, NET, TIER_LABELS, TIER_ORDER, RULE_UI,
      saveSettings,
      saved: () => (curSolo()),
      resume: (m) => playSolo(m),
      fresh: playSoloFresh, quitSolo, feeFx,
      drawBots,
      face: (id) => (window.GongzhuAvatars ? GongzhuAvatars.svg(id) : ''),
      me: soloMe,
      createRoom: GZLEAVE ? () => dropHomeRoom('', createRoom) : createRoom,
      showJoin,
      joinByCode: GZLEAVE ? coverJoin : joinByCode, formErr,
      liveRoom: () => liveRoom,
      leaveB: GZLEAVE, homeRoomInfo, backToRoom: () => liveRoom && backToRoom(liveRoom),
      swipeB: GZSWIPE, forgetHomeRoom, forgetSolo,
      openDialog, closeDialog, toast, coverStep, esc,
      econ: () => (mePv ? mePv.econ : null),
      expB: GZEXP, team: TM, sheep: ART.sheep, ruleFace: GZRS ? ruleFace : null, ruleIc: CHIP_IC,
      redot: () => { const m = curSolo(); $('gzCover').querySelector('[data-cover="solo"]').classList.toggle('has-dot', !!(m && (m.round || m.last))); },   // 换了玩法：「单机」上的小黄点按那种玩法有没有没打完的算
    });
  } catch (_) { coverUi = null; }

  // 封面和「我的」预览（?gzcover=b）
  try {
    mePv = GZCOVER && window.GongzhuMePv ? window.GongzhuMePv.install({
      cover: $('gzCover'), profile: soloProfile, face: (id) => (window.GongzhuAvatars ? GongzhuAvatars.svg(id) : ''),
      editProfile: showSoloProfile, stats: () => (statsOk() ? window.GongzhuStats : null), esc,
      settings, saveSettings, HAND_SCALE,
      cardHtml: (c) => buildCard(c).outerHTML,
      handW: () => els.hand.clientWidth || 0,   // 手牌区实际宽度（设置里手牌参照按它摆）
      handChanged: () => { if (match && match.round) { solveSize(); renderHand(); } },
      sheet: (html, bind) => (coverUi && coverUi.sheet ? coverUi.sheet(html, bind) : false),
      dialog: (html, bind) => openDialog(html, (d) => { d.querySelector('[data-close]').addEventListener('click', closeDialog); bind(d.querySelector('.gz-dialog-body')); }),   // 听点击挂在这次新建的正文上：弹窗壳子一直是同一个，挂它会越挂越多
      tutorial: () => { const b = $('gzCover').querySelector('[data-cover="tutorial"]'); if (b) b.click(); },
      pigHead: (mood) => pigHead(++pigSeq + 'ad', mood),   // 「广告位招租」小窗里那只猪（?gzad=b）
    }) : null;
    window.GZ_TUT = tutGo;   // 新手五天乐（gongzhu-new-pv.js）的「去学习」：直接进新手教程 / 明牌教程
    window.GZ_NOTICE = notice;   // 别的模块要弹提示也走这里（同一个样子、会排队）
    window.GZ_CARD = (c) => buildCard(c).outerHTML;   // 战绩页（gongzhu-rec-pv.js）借牌面画小牌
    window.GZ_PIG = (mood) => pigHead(++pigSeq + 'ac', mood);   // 账号弹窗（gongzhu-acct-pv.js）借同一只猪头
    window.GZ_ART = { sheep: ART.sheep, text: faceText, dbl: DBL ? dblSvg(DBL.three, '-6 -10 132 132') : '' };   // 任务页的小图（gongzhu-day-pv.js）借牌桌上那只羊和 ×2 的字形
  } catch (_) { mePv = null; }
  const stale = () => { try { settleOwed(); settleStale(); } catch (_) { /* 补不上不影响打开 */ } };
  const syncd = window.GongzhuAcct && window.GongzhuAcct.synced;   // 等第一次对账做完再补，免得两台设备各补一次、误弹「留哪一份进度」
  if (syncd && syncd.then) syncd.then(stale, stale); else stale();

  buildSeats();
  solveSize();
  const demoParam = new URLSearchParams(location.search).get('fxdemo');
  if (demoParam) { hideCover(); startDemo(demoParam); return; }
  /* 进来先停在主菜单：拱猪大字下面跑一条进度条（字体、上次的房间还在不在），跑完才露出「单机」「联机」。
   * 不再一进来就硬接回上次的牌局 / 房间（接房间要等服务器醒过来，常常白屏好几秒）：
   *  · 单机有存档 → 「单机」下面写「接着打第 N 局」，点了接着打
   *  · 上次在联机房间里、房间还在 → 进度条跑完直接接回房间；服务器明确说房间没了（401 / 404）就悄悄忘掉；
   *    连不上 / 问不到 → 「联机」下面写「回到房间 1234」，点了再试
   *  · 点邀请链接进来 → 直接坐进那个房间，不停在主页面（2026-12-22，joinDirect；?gzdirect=0 回旧 = 进度条跑完弹「观战 / 入座」）；
   *    邀请的就是上次那个房间 → 接回去；正在另一个房间打着一盘 → 才停在「观战 / 入座」那一页让他自己点
   * 本机自测 ?gzauto=1 不出主菜单，直接打单机 */
  window.GZ_BOOTED = true;   // 页面里那段「代码还没下完」的进度到此交棒（见 index.html）
  const roomParam = (new URLSearchParams(location.search).get('room') || '').trim();
  /* 读到房号就从地址栏拿掉（2026-12-08 用户：分享链接总进同一个房间）：以前点邀请进来、没入座就退回主页，地址栏还挂着 ?room=，
   * 这时在微信里再转发 / 刷新，带出去的还是那个房号。真进了房间 startOnline 会再挂上，离开时 leaveOnline 拿掉 */
  // 直接进房间时先留着、有了结果再拿掉：账号那边可能要刷新一次页面换存档，提前拿掉的话刷新完就不知道要进哪个房间、掉在主页面上（12-22 模拟查出）
  const DIRECT = !!window.GZ_JOINING;   // index.html 顶上按网址定的
  if (!DIRECT) dropRoomParam();
  // 房号前后粘了空格、句号，或者打成了全角数字：认得出来就照进（2026-12-26 刁钻测试）；认不出来的回主页面说一句，别一声不吭
  let invite = NET ? NET.roomCode(roomParam) : '';
  const roomMsg = NET && roomParam && !invite ? '房间链接不完整' : '';
  if (DIRECT && !invite) dropRoomParam();
  let sess = NET && NET.readSession();
  if (DIRECT && invite && !AUTO) { bootDirect(invite, sess); return; }
  window.GZ_JOINING = false;
  if (sess && invite && invite !== sess.code) { staleRoom = sess; NET.writeSession(null); sess = null; }   // 换了个房间的邀请：上一个房间就不回了
  if (sess && invite === sess.code) invite = '';
  if (sess && homeStale(sess)) { NET.leave(sess.code, sess.token); NET.writeSession(null); sess = null; }   // ?gzswipe=b：回主页面 2 小时以上，不再记着
  if (AUTO) { hideCover(); playSolo(loadSaved()); return; }
  coverOn = true;
  els.app.classList.add('is-cover');
  coverStep('load');
  const cover = $('gzCover');
  cover.querySelector('.gz-cover-art').innerHTML = ART.pig;
  const bar = cover.querySelector('.gz-cover-load i');
  let got = 0.12;
  const bump = (to) => { got = Math.max(got, to); bar.style.transform = 'scaleX(' + got.toFixed(3) + ')'; };
  bump(0.25);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const t0 = performance.now();
  let roomNow = null;   // 启动时问到的房间现状（房间还在才有）
  let moved = null;   // 页面没开着的时候，座位跟着去了别的设备
  let inviteGone = false;   // 邀请的房间已经散了（服务器明说 room_not_found）：不弹加入，回主页提示一句
  Promise.all([
    (document.fonts ? Promise.race([document.fonts.ready, sleep(1500)]) : Promise.resolve()).then(() => bump(got + 0.3)),
    // 上次的房间还在不在（顺带把可能睡着的服务器叫醒，之后建房 / 进房快）；最多等 4 秒。
    // 只有服务器明确回 401 / 404 才算房间没了；连不上 / 等不到都当它还在，封面上留「回到房间」，点的时候再说
    (sess ? Promise.race([NET.once(sess.code, sess.token, !!(GZLEAVE && sess.home)).then((res) => (res && res.state ? res : 'unknown'),
      (e) => (movedAway(e) && !sess.home ? 'moved' : roomGone(e) ? 'gone' : 'unknown')), sleep(4000).then(() => 'unknown')]) : Promise.resolve(null))
      .then((r) => { if (sess && r === 'moved') { moved = { code: sess.code, mode: 'back' }; noteMoved(moved); r = 'gone'; } if (sess && r === 'gone') { NET.clearSession(sess.token); sess = null; } if (r && r.state) roomNow = r; bump(got + 0.3); }),
    // 邀请链接的房间还在不在：拿一个假 token 问一下，服务器先找房间、找不到回 room_not_found（找到了才验 token，回 401 就说明房间在）。问不到就当它在
    (invite ? Promise.race([NET.state(invite, 'x', 0).then(() => null, (e) => { if (e && e.error === 'room_not_found') inviteGone = true; }), sleep(4000)]) : Promise.resolve()),
    /* 同一个号在别的设备上打过：第一次对账会换上那边的进度、刷新一次。以前主页面已经露出来了才刷，像闪了一下又重来（2026-12-26 用户）。
     * 所以进度存过服务器的先等对账有了结果再露主页面：没变化就马上露，最多等到 1.6 秒；真要刷新的就留在加载页上等它刷（最多 8 秒） */
    (async () => {
      const A = window.GongzhuAcct, m = readJSON('gzacct.meta');
      if (!A || !A.synced) return;
      let ok = false, was = false;
      A.synced.then(() => { ok = true; });
      // 本机是空的、但知道有进度要拿回来（bringing）：最多等 12 秒，别先露出 10,000 猪币、0 盘
      const cap = () => { if (A.bringing && A.bringing()) { was = true; return 12000; } return A.going && A.going() ? (was ? 15000 : 8000) : m && m.rev ? 1600 : 0; };
      while (!ok && performance.now() - t0 < cap()) await sleep(30);
    })(),
  ]).then(async () => {
    await sleep(Math.max(0, 650 - (performance.now() - t0)));   // 太快也让进度条走完一程，不闪
    bump(1);
    await sleep(220);
    liveRoom = sess;
    if (sess && roomNow) keepSeats(sess, roomNow.state);   // 刚问到的四家头像、分数留给「回到房间」卡
    // 房间确实还在：直接接回去，不用再点「回到房间」（封面垫在底下，接回去就收起）
    if (sess && roomNow && !(GZLEAVE && sess.home)) { showCover(); startOnline(roomNow.state, sess.token); return; }   // ?gzleave=b：自己点「回到主页面」走的，不硬拉回去
    showCover();
    try { askMoved(moved || JSON.parse(sessionStorage.getItem('gz.moved') || 'null')); } catch (_) { /* ignore */ }
    if (roomMsg) toast(roomMsg);
    if (invite && inviteGone) toast('房间 ' + invite + ' 已经散了');
    else if (invite) showJoin(invite);
  });
})();
