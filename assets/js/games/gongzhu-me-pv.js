/* 拱猪 · 封面和「我的」预览（?gzcover=b，2026-12-07 UI 升级第一步，照百变小咪的封面和猫咪档案；待用户挑，默认不变）
 * 第二轮（2026-12-07 用户提的）：
 *  · 封面背景：左上整只坏猪、右下一只羊（♠Q 和 ♦J 两个主角），单色剪影但五官都在，不再是一团色块
 *  · 「联机」不带小字；底下「新手教程 · 设置」并排；设置 = 手牌大小（小 / 中 / 大，带预览）+ 音效 / 背景音乐
 *  · 进入页：一只小猪顺着线一路小跑（进度）；慢了跑不动、底下出信号和重试；断网了趴下睡着冒 z，线松下来
 *  · 左上：头像和积分合成一枚胶囊（头像嵌在胶囊里，不再压着叠）
 *  · 「我的」照猫咪档案：第一格 = 头像 / 名字 / 拿到的勋章 / 积分 + 四个头名率环；勋章墙；签到七格和今日任务同一张（签完可看视频翻倍：广告位）；
 *    战绩摘要；流水；右上「兑换」；往下滑看不见积分时，顶栏中间冒出积分小胶囊
 * 积分、签到、任务、兑换、广告全是假的（积分规则还没定），只存在本机 gz.mepv.v1，不碰真存档 */
(function (root) {
  'use strict';

  const KEY = 'gz.mepv.v1';
  /* ?gzecon=b（2026-12-07，预览）：积分场外壳，数字照「拱猪积分经济方案」已定稿（2026-12-07 用户全部采纳）：
   * 积分叫「松露」；入门 / 普通 / 高手三场 = 三档机器人；局数 1 / 3 / 6 / 9 自选（默认 6），可选「有人到 ±1000 提前结束」；
   * 开盘交入场（每 3 局一份，1 局也收一份）；每局按（我 − 四家平均）每 100 分换多少、封顶；盘终名次奖按局数放大（提前结束按实际局数）；
   * 金额一律整百；新号 10,000，余额不到 1 万时输的减半。全是假账（本机 gz.mepv.v1） */
  const ECON = new URLSearchParams(location.search).get('gzecon') !== '0';   // 2026-12-07 用户同意上线；?gzecon=0 回原来的示意积分
  /* ?gzme=b（2026-12-08 预览，照百变小咪猫咪档案）：战绩并进第一格；勋章换成一整枚的铜银金章、名字一律四字（gongzhu-medals.js）；
   * 签到七格下面加近四周 28 格、今日任务收成一行三格；流水标题旁一根余额走势线，点开分 全部 / 对局 / 福利，按天分组、一盘的账合成一行；
   * 往下滑：顶栏右边出余额，左边 = 头像 + 名字（?gzmetop=menu 换成「主菜单」）。
   * 深色模式：网站的 h1–h3 在深色下用浅色字（main.css），拱猪一律浅底 → 整页钉成浅色（data-theme=light + color-scheme） */
  const QS = new URLSearchParams(location.search);
  /* 猪币统一两种样子（2026-12-17 用户说上线：默认开，?gzamt=0 回旧）——
   *   余额（有多少）= 猪币图标 + 黑字数字，奶油色胶囊；增加（得到多少）= 猪币图标 + 金色「+N」，不带胶囊、不写「猪币」 */
  const AMT = QS.get('gzamt') !== '0';
  const ME_B = QS.get('gzme') !== '0',   // 2026-12-08 用户同意上线；?gzme=0 回旧版
    TOP_MENU = true;   // 上滑后顶栏左边：用户 2026-12-08 定写「主菜单」，12-13 用户要求全游戏统一叫「主页面」（?gzmetop=me 看头像名字版）
  /* ?gzpol=b（2026-12-08 预览，用户一批细节）：「我的」顶栏一进来就写「主菜单」（不等上滑）；设置里手牌大小带参照；
   * 限时 10 秒 / 20 秒 / 不限时；「开始」下写「门票」；牌桌左上放小号「拱猪」字标 */
  // ?gzvbal=a|b（2026-12-13 预览）：会员的猪币余额 a 金色数字 / b 黑字加金描边（主页左上胶囊、「我的」、上滑小胶囊、商店顶栏）
  // 2026-12-13 用户挑 a（金色数字），设为默认；?gzvbal=0 回黑字，b（淡金描边）仍可看
  const VBAL = QS.get('gzvbal') === '0' ? '' : 'a';   // 2026-12-15 落选的 b 已删
  if (VBAL) document.documentElement.classList.add('gzvbal-' + VBAL);
  const HERO_B = QS.get('gzhero') !== '0';   // 2026-12-13 用户说可以：设为默认，?gzhero=0 回分档环 + 详情入口
  const POL = QS.get('gzpol') !== '0';   // 2026-12-08 用户同意上线；?gzpol=0 回旧版
  /* ?gzcal=a|b（2026-12-11 预览，用户：签到下面那排格子像从最后开始填）：a = 第一次签到那天是第一格、往右填，28 天一张；
   * b = 照真实月历（一行一周、写日期）。不带参数 = 原来的近 28 天（今天在最右） */
  /* ?gzsign=b（2026-12-11 预览，用户：照日历签到、连签奖励慢慢涨、断了退回去）：见 read() / signAmt；默认配月历（gzcal 不写就当 b） */
  /* ?gzsign=c（2026-12-11 预览，用户：奖励直接写在日历上、不要上面那排；点日子签到；加补签）：同 b 的爬坡 / 断签退 3 天，
   * 但连签天数按签到记录逐天重算（补签补上了就接得上）；七格那排拿掉，月历格里写奖励；最近 7 天漏签的日子可补签：
   * 每周（周一起）一次免费，用完看视频补（广告示意，点了直接算看完） */
  const GZSIGN = QS.get('gzsign') === '0' ? '0' : 'c';   // 2026-12-15 落选的 b（七格爬坡版）已关   // 2026-12-11 用户说上线：c 设为默认；?gzsign=0 回原来的七格一轮 + 近 28 天，?gzsign=b 看上面七格的爬坡版
  const SIGNC = GZSIGN !== '0' && GZSIGN !== 'b';
  const LADDER = GZSIGN === 'b' || SIGNC;
  /* ?gzsq=a|b（2026-12-12 预览，用户：签到月历丑、格子不是正方形）：a 格子正方 + 数字不高低错落（齐线数字）+ 字和金币略收；
   * b 在 a 上再把金币挪到格子正中、数字放金币下面（窄屏 1500 不再挤边） */
  // 2026-12-12 用户选 b，设为默认；?gzsq=0 回原来的定高格，?gzsq=a 看排法照旧的正方格
  const SQ = QS.get('gzsq') === '0' ? '' : ' sq sq-b';   // 2026-12-15 落选的 a 已删
  /* 流水改版（2026-12-23 用户：横轴要说清、能点进去细看、随时是最新的）：摘要卡 + 整页都在 gongzhu-ledger.js；?gzled=0 回折叠的旧流水 */
  const LEDV = QS.get('gzled') !== '0' && !!root.GongzhuLedger;
  let onWrite = null;   // 账一写就叫流水重画（install 里接上）
  const RELIEF = QS.get('gzrelief') !== '0';   // 2026-12-12 用户说上线：余额不够 / 输光时的救济粮卡（见 broke）设为默认；?gzrelief=0 回旧
  const CAL = LADDER ? 'b' : null;   // 2026-12-15 ?gzcal=a（28 格往右填）已删
  if (ME_B) { try { document.documentElement.setAttribute('data-theme', 'light'); document.documentElement.style.colorScheme = 'light'; document.documentElement.style.colorScheme = 'only light'; } catch (_) { /* 老浏览器 */ } }
  const ROOMS = {
    easy: { min: 0, fee3: 0, rate: 50, cap: 500, end1: [100, 0, 0, 0] },
    normal: { min: 3000, fee3: 100, rate: 100, cap: 1000, end1: [100, 30, -30, -100] },
    hard: { min: 15000, fee3: 200, rate: 300, cap: 3000, end1: [300, 100, -100, -300] },
    // 大师场（2026-12-28 开）：最强的机器人，每一项都是高手场的一倍多
    master: { min: 50000, fee3: 400, rate: 500, cap: 5000, end1: [1500, 500, 0, -500] },
  };
  /* ?gzpay=b|c|d|f（2026-12-09 预览，用户：打了几十局普通积分原地不动 → 期望调高、方差拉大）。只动普通 / 高手场，入门不变；默认不变。
   * 模拟（econ3.js，普通场 6 局、真人和普通机器人打平）：现行每盘期望 −250、波动 1,060
   *  b 名次奖加大偏正：每局底数 300/100/0/−100（6 局 +1800/+600/0/−600）→ 期望 +230、波动 1,490
   *  c 头名大奖：500/0/−50/−100（6 局 +3000/0/−300/−600）→ +290、2,000（多数盘小亏、拿第一大赚）
   *  d 赢的 ×1.5：每局赢的那一面放大 1.5 倍、封顶翻倍 → +60、1,320
   *  f 组合：赢的 ×1.5 + 分差 1.3 次方（差得越多放得越大）+ 名次奖 300/50/−50/−100、封顶 3 倍 → +480、2,280
   * 高手场照同样的形状放大（名次奖 ×3、封顶 ×3）。2026-12-09 用户选 b，已设为默认 */
  const PAYV = ({
    b: { normal: { end1: [300, 100, 0, -100] }, hard: { end1: [900, 300, 0, -300] } },
    c: { normal: { end1: [500, 0, -50, -100] }, hard: { end1: [1500, 0, -150, -300] } },
    d: { normal: { winMul: 1.5, cap: 2000 }, hard: { winMul: 1.5, cap: 6000 } },
    f: { normal: { pow: 1.3, winMul: 1.5, cap: 3000, end1: [300, 50, -50, -100] }, hard: { pow: 1.3, winMul: 1.5, cap: 9000, end1: [900, 150, -150, -300] } },
  })[QS.get('gzpay') || 'b'];   // 2026-12-09 用户选 b 上线；?gzpay=0 回原来的名次奖
  if (PAYV) for (const k in PAYV) Object.assign(ROOMS[k], PAYV[k]);
  const ROOM_NAME = { easy: '入门', normal: '普通', hard: '高手', master: '大师' };
  const ROUND_OPTS = [1, 3, 6, 9];
  const H = (x) => Math.round(x / 100) * 100 || 0;
  const R_ = (t) => ROOMS[t] || ROOMS.normal;
  const fee = (t, n) => R_(t).fee3 * Math.ceil(n / 3);   // 普通场 1/3/6/9 局 → 100/100/200/300
  // 一局：（我 − 四家平均）× 每百分 / 100，取整到百、封顶（例：普通场我 −100、平均 −40 → −60 → −100；差不到 50 分记 0）
  // ?gzpay：pow = 分差几次方（1 = 线性）、winMul = 赢的那一面再乘（1 = 不放大）；两个都是 1 时和原来一模一样
  function roundPay(tier, sc) {
    const T = R_(tier), d = sc[0] - (sc[0] + sc[1] + sc[2] + sc[3]) / 4;
    const a = T.rate * Math.pow(Math.abs(d) / 100, T.pow || 1) * (d > 0 ? T.winMul || 1 : 1);
    return Math.max(-T.cap, Math.min(T.cap, H(Math.sign(d) * a)));
  }
  // 盘终名次奖：每局的底数 × 局数取整到百（普通场 6 局 +1800/+600/0/−600，2026-12-09 起；原来 +600/+200/−200/−600）；入门场只有第一名，每 3 局 100
  const prize = (t, n, rank) => (t === 'easy' ? (rank === 1 ? 100 * Math.ceil(n / 3) : 0) : H(R_(t).end1[rank - 1] * n));
  /* 组队（单机，2026-12-26 上线，?gztmc=0 关）：场次、门槛、门票、一局封顶都和经典一样，只换两样算法——
   *  · 每局：我们队两个人平均比他们队两个人平均多几分（= 两队总分之差 ÷ 2），每 100 分换多少照这一场的 rate；
   *  · 盘终不排名次，只有赢 / 输：每局底数 普通 +250 / −100（6 局 +1,500 / −600，输的和经典第四名一样多），高手 ×3；入门只有赢了给、照经典第一名；打平 0。
   * 模拟（项目文件 gongzhu-team/coin/，机器人真打）：和普通机器人水平相当的真人，普通场 6 局一盘组队期望 +250、经典 +240，波动 1,750 比 1,460；入门、高手两场和其他局数也对过 */
  const TEAM1 = { normal: [250, -100], hard: [750, -300], master: [1250, -500] };
  const teamGap = (sc) => sc[0] + sc[2] - sc[1] - sc[3];
  const teamPay = (tier, sc) => { const T = R_(tier), g = teamGap(sc); return Math.sign(g) * Math.min(T.cap, H(Math.abs(g) / 2 * T.rate / 100)) || 0; };   // 先取绝对值再取整：同样的分差，赢多少就输多少
  const teamPrize = (t, n, gap) => (!gap ? 0 : t === 'easy' ? (gap > 0 ? prize(t, n, 1) : 0) : H((TEAM1[t] || TEAM1.normal)[gap > 0 ? 0 : 1] * n));
  /* ?gzad=b（2026-12-12 预览，用户定）：广告入口（激励视频）。还没接真广告：点了弹「广告位招租」小窗（打盹猪那种小动画），关掉就算看完、照样给。
   *  · 签到：签完弹「签到成功」小卡（好的 / ▶ 再领一份）；关了当天标题旁还有「▶ ×2」
   *  · 救济粮：每天第一次免费（这辈子第一次 +5,000，之后 +3,000），再领两次要看视频；不翻倍
   *  · 任务：不翻倍；多一条「看视频领松露」，每天 3 次、每次 +500（数是我定的）
   *  · 补签：每天最多补 1 天；普通玩家看视频补，会员免广告（2026-12-23 用户：三档会员也都是每天 1 天）。先发那一天按接上的连签算的数；
   *    再把后面已签的日子因为连签接上多出来的部分（连签补差）一格一格发：格里的数翻上去、金币从格子飞进余额。日历每格写的 = 那天实际拿到的 */
  const pig2 = () => window.GongzhuPig && GongzhuPig.scene;   // 弹窗里的猪重画（gongzhu-pig2.js，?gzpp=0 回旧）
  const VIP = () => !!(window.GongzhuShopPv && GongzhuShopPv.vip && GongzhuShopPv.vip());   // 商店会员（拱猪商店上线 2026-12-13）
  /* ?gzvp=b（2026-12-13 预览，用户：会员每天有特定福利、签到 / 任务乘系数）：会员签到 ×1.5、每日任务 ×1.2，
   * 多出来的另记一笔「会员加成」（不进签到那几笔，免得补签补差 / 领双倍跟着变）；看视频领的不加。对局输赢不加 */
  const VP = QS.get('gzvp') !== '0';
  // 倍数跟会员档走（商店 gongzhu-shop-pv.js rates()：?gzvt=b 时金卡 ×1.2 / ×1.1，铂金 ×1.3 / ×1.15，黑金 ×1.5 / ×1.2）
  const vpR = () => (window.GongzhuShopPv && GongzhuShopPv.rates ? GongzhuShopPv.rates() : { sg: 1.2, tk: 1.2 });
  const VIPB = () => VP && VIP();
  const vpAdd = (n, k) => Math.round(n * (k - 1));   // 会员加成后可以是零散数（2026-12-13 用户：原始数整百，乘倍率后不必）
  const vpNote = (k, n) => { if (window.GongzhuShopPv && GongzhuShopPv.note) GongzhuShopPv.note(k, n); };
  // 签到类（签到 / 补签 / 领双倍 / 连签补差）会员多给的那份：记「会员加成」k:'sg' 带日子 d，日历格里写的 = 那天签到拿的 + 这份（2026-12-13 用户：格里数字直接变、不做前后对比）
  const vpSignAdd = (s, n, d, at) => { if (!VIPB() || !(n > 0)) return 0; const vb = vpAdd(n, vpR().sg); if (!vb) return 0; s.coins += vb; s.led.push({ t: (at || Date.now()) + 1, why: '会员加成', n: vb, d, k: 'sg' }); return vb; };   // 会员中心「签到加成」那笔等存好了再记（vpNote）
  const vpPaid = (s) => { const m = new Map(); s.led.forEach((x) => { if (x.k === 'sg') m.set(x.d, (m.get(x.d) || 0) + x.n); }); return m; };
  const vpShow = (n) => (VIPB() ? n + vpAdd(n, vpR().sg) : n);   // 今天没签 / 往后的格：会员看到的就是加成后的数
  const AD = QS.get('gzad') !== '0';   // 2026-12-12 用户说上线：设为默认，?gzad=0 回旧（不放广告入口、老补签）
  const ADS = AD;   // 签到翻倍入口（2026-12-07 用户：先不放；2026-12-12 起 ?gzad=b 预览打开）
  const ADT_N = 3;   // 「看视频领猪币」每天几次、每次多少
  /* ?gzart=b（2026-12-12 预览，用户：签到成功、救济粮卡也画张图，像暂停页那样生动，别只放一枚金币）：
   * 签到成功 = 猪笑眯眯抱着一枚大金币（金币上下蹦、星星闪）；救济粮卡 = 猪扒着空碗发愁（掉眼泪），领到以后碗里冒出一堆金币、猪笑起来 */
  const GZRD = QS.get('gzrd') !== '0';   // 2026-12-13 用户说上线：兑换成功弹窗（猪币 / 会员两款，见 redeem 里 wonCoin / wonVip）默认开，?gzrd=0 回旧的金币卡
  /* ?gzmdr=b（2026-12-14 预览，用户：收集勋章要有猪币奖励，拿到时照百变小咪弹一整页动画）：
   * 铜 +1,000 / 银 +3,000 / 金 +10,000（GongzhuMedals.REWARD，会员不加成）。每个系列发到第几档记在 s.mdp[系列]，不会重复发。
   * 弹法：一盘打完、领奖台金币放完后，这一盘新拿到的勋章一枚枚整页弹（mdRun）；点任意处下一枚。
   * 上线前就拿到的不补发（第一次进来时记进 s.mdp，2026-12-14 用户：不开放补领）；勋章小卡拿到的档照样写含义、不打勾 */
  const MDR = QS.get('gzmdr') !== '0';   // 2026-12-14 用户说上线：默认开，?gzmdr=0 关
  const ART = QS.get('gzart') !== '0';   // 2026-12-12 用户说上线：设为默认，?gzart=0 回一枚金币
  /* 2026-12-24 用户说上线：默认开，?gzwk=0 回旧（用户：路尽头写 +1,800，像是连签七天额外得 1,800，其实只是第七天当天的数）：
   *  · 签到：逢 7 那天照常领平常的数，另外开一只宝箱（和任务宝箱同一套，gongzhu-chest.js：旁边不写奖励，走到了点它打开，没到点一下看里面有什么）
   *  · 任务：去掉「打满 1 局」，最少从 3 局起；9 条变 8 条，两只宝箱跟着改成领完 5 条 / 8 条（打满 1 局本来就是顺带的，难易和原来的 6 / 9 一样）
   * 数：2026-12-24 用户定「收到五六成」（签到 / 宝箱 / 任务 / 看视频；勋章在 gongzhu-medals.js，新手任务和新手宝箱在 gongzhu-id-pv.js） */
  const WK = QS.get('gzwk') !== '0' && ECON && AD && SIGNC && !/[?&]gzmn=0/.test(location.search);
  const vipEnd = () => { try { return JSON.parse(localStorage.getItem('gz.shop.v1')).vip || 0; } catch (_) { return 0; } };   // 会员到哪一刻：宝箱只送 1 天，月历里到期以后的日子不能还写加成后的数
  const SGZ = 1000;   // 签到宝箱：只给猪币（2026-12-25 用户：签到只给金币、不给会员；任务全做完只给会员）
  const ADT_AMT = WK ? 200 : 500;   // 「看视频领猪币」每次多少
  const SIGN = WK ? [300, 300, 400, 400, 500, 500, 500] : ECON ? [300, 300, 500, 500, 800, 800, 1500] : [10, 10, 20, 20, 30, 30, 80];   // 七天签到（积分场照定稿方案）
  // 第 k 天（从 1 数）的签到奖励：原版就是 SIGN 七格一轮；?gzsign=b 头 7 天照 SIGN 爬坡，第 8 天起每天 800、逢 7 的倍数再给 1500
  const signAmt = (k) => !LADDER ? (SIGN[k - 1] || SIGN[0]) : k <= 7 ? SIGN[k - 1] : (k % 7 === 0 ? SIGN[6] : SIGN[4]);
  const TASKS = ECON ? [['firstwin', '今日首胜', 500], ['play1', '打完 1 盘', 200], ['play3', '打完 3 盘', 300]] : [['firstwin', '今日首个头名', 100], ['play1', '打完一盘', 50]];
  /* ?gztask=b（2026-12-11 预览，用户定）：今日任务一共 10 条、每天都一样，名字统一成「动作 + 数量 + 对象」，
   * 先「打」（局 / 联机；2026-12-11 用户：按局不按盘，免得专挑一局的盘刷，单机联机、没打完的盘里打完的局都算），再「拿第一」，再「吃」（猪 → 羊 → 变压器 → 全红 → 大满贯，由易到难）；进度写在名字后面括号里。
   * 键沿用原来的 firstwin / play1 / play3，今天领过的不会因为改名再领一次 */
  const TASK = ECON && QS.get('gztask') !== '0' ? 'b' : '';   // 2026-12-12 用户说上线：设为默认，?gztask=0 回原来三条
  const TASKS_B = [
    ['r1', '打满 1 局', 200, 'n'], ['r3', '打满 3 局', 300, 'n'], ['r10', '打满 10 局', 1000, 'n'], ['tm3', '组队打满 3 局', 300, 'n'], ['net1', '和好友联机', 1000, 'n'],
    // 「拿 1 次第一」2026-12-11 用户拿掉：一盘拿第一的难易跟局数走，会逼人挑一局的盘
    ['pig', '吃 1 次猪', 200, 'p'], ['sheep', '吃 1 次羊', 200, 'p'], ['dbl', '吃 1 次变压器', 200, 'p'], ['tw1', '组队赢 1 局', 100, 'p'], ['ah', '拿 1 次全红', 1000, 'p'], ['gs', '拿 1 次大满贯', 2000, 'p'],
  ];
  /* 组队两条（2026-12-26 用户：推出了组队，任务里也该有对应的）：钱数照现有的来（打满 3 局 300、成就一条 100）；赢一局 = 我们队这一局比对方多，按局不按盘，单机联机都算。
   * 八条变十条，两只宝箱还是领完 5 条 / 全部领完：只打经典的人拿半路那只，要做的和以前一样多 */
  const TMK = !!root.GongzhuTeam;   // ?gzteam=0 关了组队：这两条不出
  // 第 4 项 = 分栏（2026-12-11 用户：十条一溜太长）：n 对局（打多少）/ p 成就（打得怎样）。今日任务标题右边两颗切换键，记住上次看的那栏
  const WKN = { r10: 500, pig: 100, sheep: 100, dbl: 100, ah: 500, gs: 1000 };
  const TASKS_D = (WK ? TASKS_B.filter((x) => x[0] !== 'r1').map((x) => [x[0], x[1], WKN[x[0]] || x[2], x[3]]) : TASKS_B).filter((x) => TMK || !/^t[mw]\d/.test(x[0]));   // 今天列出来的；认旧账的名字仍用 TASKS_B
  /* 任务宝箱（2026-12-23 用户：任务画成一条路了，全做完也该有特殊奖励，和签到的大奖对上）：[编号, 猪币, 会员天数, 今天领完几条]；全做完的那只只给会员，不再给 5,000 猪币（2026-12-25 用户：过于丰厚）
   * 编号 = 存档 s.tkz.got 里的键，条数以后再变也别改编号，不然当天开过的又能再开一次
   * 山顶 = 9 条全领完；全红、大满贯靠运气，每天打 10 局的人两三个月才凑得齐一次，所以第 6 条（打满 10 局大多能到）半路再放一只小的 */
  const TKZ = [[6, WK ? 500 : 1000, 0, WK ? 5 : 6], [9, 0, 3, TASKS_D.length]];
  const tkzWhy = (m) => '任务宝箱 · ' + (m === TASKS_D.length ? '全部完成' : '完成 ' + m + ' 项');
  const TK_TABS = [['n', '对局'], ['p', '成就']];   // 2026-12-11 用户定名；打满 10 局、和好友联机 +1000（用户：10 局要比 3 局高一个台阶，联机等于帮忙推广）
  let tkTab = '';
  const DAY = 86400000;
  const dayAt = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);
  const weekOf = (d) => Math.floor((d + 3) / 7);   // 周一起算（1970-01-01 是周四）
  // ?gzsign=c：签过的日子（签到 + 补签），和从第一次签到逐天推出来的连签数：签了 +1、漏一天 −3（不低于 0）
  const signedDays = (s) => new Set(s.led.filter((x) => x.why === '签到' || x.why === '补签').map((x) => (typeof x.d === 'number' ? x.d : dayAt(x.t))));
  // 这一天签没签：全模块只用这一个判断（以前有的看 s.last、有的看流水，换了时区两边对不上，今天那格点了没反应；2026-12-22 边界排查）
  const signedOn = (s, d) => s.last === d || signedDays(s).has(d);
  // ?gzad=b：每一天实际拿到多少（签到 + 补签 + 翻倍 + 连签补差），日历格里写的就是它；哪几天看视频翻过倍
  const SIGN_WHY = /^(签到|补签|签到翻倍|连签补差)$/;
  const dOf = (x) => (typeof x.d === 'number' ? x.d : dayAt(x.t));
  function paidOn(s) { const m = new Map(); s.led.forEach((x) => { if (SIGN_WHY.test(x.why)) m.set(dOf(x), (m.get(dOf(x)) || 0) + x.n); }); return m; }
  // 补签：今天已经补了几天（从流水里数；s.mkd 是老版本记的「今天补过」）、今天还能补几天（会员的上限在商店 gongzhu-shop-pv.js 的 VT_MK）
  // t = 算哪一天的次数；m = 看视频看过了零点，仍算点下去那天的一次
  const mkUsedN = (s, t) => Math.max(s.mkd === t ? 1 : 0, s.led.filter((x) => x.why === '补签' && (x.m || dayAt(x.t)) === t).length);
  const mkLeftN = (s, t = today()) => Math.max(0, (VIP() && GongzhuShopPv.mkCap ? GongzhuShopPv.mkCap() : 1) - mkUsedN(s, t));
  const x2Days = (s) => new Set(s.led.filter((x) => x.why === '签到翻倍').map(dOf));
  function streakMap(set, upto) {
    const m = new Map(); if (!set.size) return m;
    let st = 0;
    for (let d = Math.min(...set); d <= upto; d++) { st = set.has(d) ? st + 1 : Math.max(0, st - 3); m.set(d, st); }
    return m;
  }
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
  /* 签到宝箱（?gzwk=0 关）：连签数走到 7 的倍数那天有一只。开过的记在 s.sgz（哪几天的）；改版前逢 7 当天直接拿了 1,500 的日子也算开过
   *（那时漏一天、4 天就能再拿一次，挨得太近的只算一次，免得老玩家头一只等太久）。
   * 走到第 k 天，往回数 k 天里最多给过 k / 7 只：断一天只退 3 天，不拦的话故意漏一天就能多开；补签把连签数推上去、照算该有的那几只 */
  function wkGot(s) {
    const x2 = x2Days(s), g = (s.sgz || []).slice(); let last = Infinity;
    [...paidOn(s)].filter(([d, n]) => n / (x2.has(d) ? 2 : 1) >= 1500).map((x) => x[0]).sort((a, b) => b - a).forEach((d) => { if (last - d >= 7) { g.push(d); last = d; } });
    return g;
  }
  const wkHas = (got, d, k) => k > 0 && k % 7 === 0 && !got.includes(d) && got.filter((g) => g > d - k).length < k / 7;   // d 这天连签数是 k，有没有宝箱
  // 签满了还没开的那只是哪天的（没有 = 0）：关得快、过了零点没来得及开的，两周内再进来还能开
  function wkDue(s) {
    if (!WK) return 0;
    const t = today(), set = signedDays(s), m = streakMap(set, t), got = wkGot(s);
    for (let d = t - 14; d <= t; d++) if (set.has(d) && wkHas(got, d, m.get(d))) return d;
    return 0;
  }
  /* 会员到期日用的钟（2026-12-26 用户：日期调快一年再领 30 天会员，调回来变成 395 天 → 修）。
   * 向自己的网站问一下头（HEAD，不下内容、不走缓存），回应里的 Date 就是真实时间；和手机差一小时以上才当手机不准，按差数校正，差得少、问不到（断网）照手机的。
   * 差数记在本机（gzclk，不进存档），手机日期一直不准的人下次打开不用等问到；手机时间比上次还早 = 日期改过了，不再认它。
   * 只管会员的到期日和剩余天数；签到、任务的「今天」照旧看手机 */
  const GZClock = root.GZClock = (() => {
    const K = 'gzclk', HOUR = 36e5, subs = [];
    let off = 0, sure = false, busy = null, tick0 = 0;
    const tick = () => Date.now() - performance.now();   // 日期没被改过的话一直不变
    try { const o = JSON.parse(localStorage.getItem(K)); if (o && Date.now() >= o.at) off = +o.off || 0; } catch (_) { /* */ }
    const ask = () => busy || (busy = (async () => {
      try {
        const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }), at = Date.parse(r.headers.get('date')), d = at - Date.now();
        if (!r.ok || !(at > Date.UTC(2026, 11, 1))) return;
        off = Math.abs(d) > HOUR ? d : 0; sure = true; tick0 = tick();
        try { if (off) localStorage.setItem(K, JSON.stringify({ off, at: Date.now() })); else localStorage.removeItem(K); } catch (_) { /* */ }
        subs.forEach((f) => f());
      } catch (_) { /* 断网：照手机的 */ } finally { busy = null; }
    })());
    const back = () => { if (!document.hidden && (!sure || Math.abs(tick() - tick0) > 6e4)) ask(); };   // 切出去改了日期（或睡了一觉）再回来：重新问
    document.addEventListener('visibilitychange', back); root.addEventListener('focus', back);
    return { now: () => Date.now() + off, ask, sub: (f) => { subs.push(f); } };
  })();
  /* 全解锁（2026-12-25 用户要的特供兑换码）：永久会员（黑金）、商店外观全归他（以后上架的也算）、猪币无穷。
   * 认的只有一样：账本 s.codes 里有没有 ALL 这枚码的指纹。余额存成 INF（花多少、赚多少，下次读都还是 INF；各处的 fmt 见到这么大的数写 ∞），兑换前的余额留在 s.c0；
   * 会员到期日 = EVER（gongzhu-shop-pv.js syncAll 每次打开都照这里对一遍，没有就补上、不该有就退回）。
   * 万一码流出去：换一枚新码、把 ALL 改成新指纹，用旧码解锁的下次打开都变回原来的余额和会员 */
  const ALL = 'fa38d8ceb80b9575fe1b40fb', INF = 1e15, EVER = Date.UTC(9999, 0, 1);
  const allOn = (s) => !!s && Array.isArray(s.codes) && s.codes.includes(ALL);
  const realC = (s) => (allOn(s) ? s.c0 || 0 : s.coins);   // 匿名数据里记兑换前的余额，别让 INF 把大家的平均数带歪
  root.GZAll = {
    EVER, isInf: (n) => n > INF / 2,
    on: () => { try { return allOn(JSON.parse(localStorage.getItem(KEY))); } catch (_) { return false; } },
    till: (t) => { if (t >= EVER) return '永久'; const x = new Date(t), p = (n) => String(n).padStart(2, '0'); return x.getFullYear() + '.' + p(x.getMonth() + 1) + '.' + p(x.getDate()); },   // 会员到期日怎么写
    // 换存档时把这枚码从 from 带到 to（都是账本对象），带了返回 true
    carry: (from, to) => { if (!allOn(from) || !to || allOn(to)) return false; to.codes = (Array.isArray(to.codes) ? to.codes : []).concat(ALL); to.ct = Object.assign({}, to.ct, { [ALL]: (from.ct || {})[ALL] }); return true; },
  };
  /* 每天能领的（任务、木箱、红箱、看广告、救济粮）今天领没领过。以前只记「最后一次是哪天领的」，手机换时区、日期来回拨，前一天的就忘了，
   * 同一批局能再领一遍（2026-12-26 刁钻测试）。流水里每领一次都有准确的时刻，读出来就照手机现在的时区重认一遍「今天」；
   * 红箱只给会员、不进流水，时刻另记在 s.tkr。前后两天里一次都没领过的，照存着的算 */
  function fixToday(s) {
    const t = today(), now = Date.now(), near = (x) => Math.abs(x - now) < 2 * DAY;
    const led = s.led.filter((x) => near(x.t)), hits = (ts) => (ts.length ? ts.filter((x) => dayAt(x) === t).length : -1), of = (why) => hits(led.filter((x) => x.why === why).map((x) => x.t));
    TASKS_D.forEach(([k, nm]) => { const n = of(nm); if (n >= 0) (s.tasks = s.tasks || {})[k] = n ? t : -1; });
    const ad = of('看视频'), rl = of('救济粮');
    if (ad >= 0) s.adt = { d: t, n: ad };
    if (rl >= 0) s.rl = Object.assign({}, s.rl, { d: t, n: rl });
    const got = s.tkz && s.tkz.d === t ? Object.assign({}, s.tkz.got) : {};
    TKZ.forEach(([id, c, , m]) => { const n = c ? of(tkzWhy(m)) : hits((s.tkr || []).filter(near)); if (n > 0) got[id] = 1; else if (!n) delete got[id]; });
    s.tkz = { d: t, got };
  }
  function read() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* 无痕 */ }
    // 只坏了余额那一个数、流水还在：照流水加起来（余额本来就等于流水之和）；原来整份当成新号，流水、连签全没了（2026-12-26 刁钻测试第二十五轮）
    if (s && !Number.isFinite(s.coins) && Array.isArray(s.led) && s.led.length) s.coins = Math.max(0, s.led.reduce((a, x) => a + ((x && Number.isFinite(x.n) && x.n) || 0), 0));
    if (!s || typeof s.coins !== 'number') { const n0 = ECON ? 10000 : 1000; s = { coins: n0, streak: 0, last: -1, led: [{ t: Date.now(), why: '新手礼', n: n0 }] }; }   // 新手先送 1000（示意）
    if (!Array.isArray(s.led)) s.led = [];
    // 存档里哪一块不是该有的样子（坏了一截），只丢那一块，别让整个游戏打不开（2026-12-26 刁钻测试第四轮）
    const okL = (x) => !!x && Number.isFinite(x.t) && Number.isFinite(x.n);
    if (!s.led.every(okL)) s.led = s.led.filter(okL);
    ['tasks', 'tkz', 'adt', 'rl', 'mds', 'mdp', 'ct'].forEach((k) => { if (k in s && (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k]))) delete s[k]; });
    ['codes', 'tkr', 'sgz'].forEach((k) => { if (k in s && !Array.isArray(s[k])) delete s[k]; });
    const inf = s.coins > INF / 2;
    if (allOn(s) !== inf) { if (inf) s.coins = typeof s.c0 === 'number' ? s.c0 : 10000; else { s.c0 = s.coins; s.coins = INF; } try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* 存满：下次再改 */ } }   // 码和余额对不上（换了存档 / 码作废）：改对并存下
    // 积分场上线（2026-12-07）：以前的示意账本只送过 1,000，够不着普通场——一次性补到新号的 10,000
    if (ECON && !s.e1) { const fresh = s.led.length === 1 && s.led[0].why === '新手礼'; s.e1 = 1; if (s.coins < 10000) { s.led.push({ t: Date.now(), why: '新手礼', n: 10000 - s.coins }); s.coins = 10000; } write(s); if (fresh) giftTrk(s); }
    /* 签到流水以前没记是哪一天，按时刻现算，换个时区就差一天、连签断掉（现在签的都带 d；2026-12-22 边界排查）。老的照旧现算，
     * 只在看得出「人还在签到时那个时区」时才把算出来的日子一起存下（每笔不同天、最后一笔对得上 s.last）；对不上就只在这次用、不进存档（enumerable: false），回到原来的时区照样对 */
    const sg = s.led.filter((x) => x.why === '签到'), old = sg.filter((x) => typeof x.d !== 'number');
    if (old.length) {
      const ds = old.map((x) => dayAt(x.t)), z = ds.length - 1, tail = old[z] === sg[sg.length - 1], home = tail && ds[z] === s.last && new Set(ds).size === ds.length;
      if (tail && Math.abs(s.last - ds[z]) === 1) ds[z] = s.last;
      old.forEach((x, i) => Object.defineProperty(x, 'd', { value: ds[i], enumerable: home, writable: true, configurable: true }));
    }
    fixToday(s);
    if (SIGNC) {
      const t = today(), set = signedDays(s), m = streakMap(set, set.has(t) ? t : t - 1);
      s.streak = m.get(set.has(t) ? t : t - 1) || 0;
    } else {
      if (s.last >= 0 && today() - s.last > 1) s.streak = 0;   // 断签从头来
      if (s.streak >= 7 && today() !== s.last) s.streak = 0;
    }
    return s;
  }
  // 写完读回来对一下，没写进去返回 false（手机存满时 setItem 会失败；以前照样演「签到成功」，2026-12-22 边界排查）
  const kept = () => { try { return localStorage.getItem(KEY); } catch (_) { return null; } };
  const noSave = () => '未能保存，' + (root.GZ_FULL ? root.GZ_FULL() : '手机空间不足');   // 为什么存不进：gongzhu.js 的 whyFull
  function write(s) { if (allOn(s)) s.coins = INF; const t = JSON.stringify(s); let ok = false; try { localStorage.setItem(KEY, t); ok = localStorage.getItem(KEY) === t; } catch (_) { /* 无痕 / 存满 */ } if (ok && onWrite) onWrite(); return ok; }   // 没写进去就别叫流水重画：新号每次读账都要补写一次，写不进去就会「重画 → 读 → 补写 → 重画」转个没完，点「签到」「任务」整页卡死（2026-12-26 刁钻测试第四轮）
  // 匿名运营数据（gongzhu-track.js，2026-12-10）：松露每进出一笔记一条（原因、增减、之后余额），签到 / 任务 / 兑换 / 对局都在里面
  const trk = (name, p) => { try { if (root.GongzhuTrack) root.GongzhuTrack.ev(name, p); } catch (_) { /* 记不上不要紧 */ } };
  const ledTrk = (s, why, n) => trk('led', { w: String(why).slice(0, 24), n, b: realC(s) });
  /* 新手礼只记一次（2026-12-10 用户：同一台设备的新手礼被记了两次）：存不进本机（无痕 / 存储满）时每次读账都像新号，
   * 所以这一页里记过就不再记，换页靠 gz.trk.gift 记着 */
  let giftSent = false;
  function giftTrk(s) {
    if (giftSent) return;
    giftSent = true;
    try { if (localStorage.getItem('gz.trk.gift')) return; localStorage.setItem('gz.trk.gift', '1'); } catch (_) { /* */ }
    ledTrk(s, '新手礼', s.coins);
  }
  const fmt = (n) => n > 5e14 ? '∞' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };

  /* ───── 图形件 ───── */
  // 积分：金币，中间压一只猪鼻子
  const COIN = '<svg viewBox="0 0 32 32" class="gzme-coin" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/>' +
    '<circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/>' +
    '<ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></svg>';
  // 积分场的积分叫「松露」（2026-12-07 用户定），图标仍用这枚硬币（用户：松露画得丑，硬币好看）
  // 2026-12-12 用户定：界面上改叫「猪币」（嫌松露太雅、别人不知道是什么）；代码 / 埋点里的「松露」字样照旧
  const G = window.GZIC, PEN = G.svg('pen', 'gzme-pen');   // 每个名称的图标都从 gongzhu-icons.js 取
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" class="gzme-play" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5Z"/></svg>';
  const IC = (inner) => '<svg viewBox="0 0 24 24" class="gzme-ic" aria-hidden="true">' + inner + '</svg>';
  const ICONS = {
    hand: IC(G.p.hand),
    sound: IC(G.p.sound),
    ticket: IC(G.p.code),
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    retry: IC('<path d="M18.6 9.2A7.2 7.2 0 1 0 19 14"/><path d="M19.4 4.6v4.8h-4.8"/>'),
    signal: '<svg viewBox="0 0 24 24" class="gzme-ic gzme-sig" aria-hidden="true"><path class="s3" d="M3 9.6a13 13 0 0 1 18 0"/><path class="s2" d="M6.3 13.2a8.3 8.3 0 0 1 11.4 0"/><path class="s1" d="M9.5 16.7a3.8 3.8 0 0 1 5 0"/><circle cx="12" cy="20" r="1.3" fill="currentColor" stroke="none"/></svg>',
    off: IC('<path d="M3 9.6a13 13 0 0 1 4.5-3M11 5.4a13 13 0 0 1 10 4.2M6.3 13.2a8.3 8.3 0 0 1 3.7-2M15 11.6a8.3 8.3 0 0 1 2.7 1.6M9.5 16.7a3.8 3.8 0 0 1 5 0"/><circle cx="12" cy="20" r="1.3" fill="currentColor" stroke="none"/><path d="M4.5 3.5l15 17"/>'),
    cal: IC(G.p.sign),
    lock: IC('<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
    chev: '<svg viewBox="0 0 24 24" class="gzme-chev" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  };

  /* 背景剪影（一色，五官用纸色挖出来——整层只有 1 成透明度，纸色叠在纸上 = 镂空）
   * 左上：坏猪（角、耳、眉、额头黑桃、眼、鼻、獠牙都在）；右下：羊（一朵云似的羊毛、脸、眼、额头小方块） */
  const PIG_NEW = new URLSearchParams(location.search).get('gzpig') !== '0';   // 坏猪新画法的耳朵（同 gongzhu.js GZPIG）
  const P = 'var(--gz-paper,#f3eee3)';
  const BG_PIG = '<svg viewBox="-4 -4 148 130" class="gzme-s1" aria-hidden="true">' +
    '<g fill="currentColor"><path d="M44 28C37 16 38 5 47 0c-2 10 2 18 9 22Z"/><path d="M96 28c7-12 6-23-3-28 2 10-2 18-9 22Z"/>' +
    (PIG_NEW ? '<path d="M23 56Q4 40 12 24Q30 18 42 34ZM117 56Q136 40 128 24Q110 18 98 34Z"/>' : '<path d="M22 44 28 12 52 32Z"/><path d="M118 44 112 12 88 32Z"/>') +
    '<ellipse cx="70" cy="70" rx="53" ry="47"/></g>' +
    (PIG_NEW ? '<path d="M22 44Q10 40 16 28Q29 24 34 31ZM118 44Q130 40 124 28Q111 24 106 31Z" fill="' + P + '" opacity=".55"/>'
      : '<path d="M27.5 37 30.5 20.5 43 31ZM112.5 37 109.5 20.5 97 31Z" fill="' + P + '" opacity=".55"/>') +
    '<ellipse cx="52" cy="62" rx="9.5" ry="6" fill="' + P + '"/><ellipse cx="88" cy="62" rx="9.5" ry="6" fill="' + P + '"/>' +
    '<circle cx="54.5" cy="63" r="3.8" fill="currentColor"/><circle cx="85.5" cy="63" r="3.8" fill="currentColor"/>' +
    '<path d="M38 47 61 57M102 47 79 57" stroke="' + P + '" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M70 27c5 5 10 8.5 10 13 0 3.4-3.2 5.2-6 3.8-1-.5-1.8-1.3-2.4-2.4L73 47h-6l1.4-5.6c-.6 1.1-1.4 1.9-2.4 2.4-2.8 1.4-6-.4-6-3.8 0-4.5 5-8 10-13Z" fill="' + P + '"/>' +
    '<ellipse cx="70" cy="84" rx="21" ry="14" fill="none" stroke="' + P + '" stroke-width="3"/>' +
    '<ellipse cx="62" cy="84" rx="3.8" ry="5.6" fill="' + P + '"/><ellipse cx="78" cy="84" rx="3.8" ry="5.6" fill="' + P + '"/>' +
    '<path d="M50 103q22 10 42-6" stroke="' + P + '" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="m80 103 4 8 3-11Z" fill="' + P + '"/></svg>';
  const BG_SHEEP = (() => {
    const wool = [[34, 42, 16], [52, 28, 17], [72, 28, 17], [88, 43, 16], [93, 63, 15], [78, 80, 16], [42, 80, 16], [27, 63, 15], [60, 86, 15], [60, 52, 30]];
    const tuft = [[50, 37, 9], [70, 37, 9], [60, 31, 10]];
    const circ = (a, attrs) => a.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + attrs + '/>').join('');
    return '<svg viewBox="0 0 120 106" class="gzme-s2" aria-hidden="true">' +
      '<g fill="currentColor">' + circ(wool, '') + '</g>' +
      '<g fill="none" stroke="' + P + '" stroke-width="1.6" opacity=".7">' + circ([[34, 42, 10], [72, 28, 11], [93, 63, 9], [42, 80, 10]], ' stroke-dasharray="9 7"') + '</g>' +
      '<ellipse cx="31" cy="55" rx="13" ry="7" transform="rotate(-24 31 55)" fill="' + P + '"/><ellipse cx="89" cy="55" rx="13" ry="7" transform="rotate(24 89 55)" fill="' + P + '"/>' +
      '<ellipse cx="31" cy="55" rx="10" ry="4.6" transform="rotate(-24 31 55)" fill="currentColor"/><ellipse cx="89" cy="55" rx="10" ry="4.6" transform="rotate(24 89 55)" fill="currentColor"/>' +
      '<ellipse cx="60" cy="61" rx="22" ry="27" fill="' + P + '"/><ellipse cx="60" cy="61" rx="19" ry="24" fill="currentColor"/>' +
      '<g fill="currentColor" stroke="' + P + '" stroke-width="2.4">' + circ(tuft, '') + '</g>' +
      '<path d="M60 25 66 33 60 41 54 33Z" fill="' + P + '"/>' +
      '<circle cx="52" cy="59" r="5" fill="' + P + '"/><circle cx="68" cy="59" r="5" fill="' + P + '"/><circle cx="53" cy="60" r="2.4" fill="currentColor"/><circle cx="69" cy="60" r="2.4" fill="currentColor"/>' +
      '<path d="M55 75Q60 80 65 75" stroke="' + P + '" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
  })();

  /* ───── ?gztitle=b（2026-12-07 用户：照百变小咪给「拱猪」两个字做艺术字，封面只要这两个字、不要上面的猪头；左上剪影的坏猪吓人，换一只）─────
   * 字形 = 思源宋体粗体轮廓（页面自带的 gz-serif-700 子集，OFL），按 1000 一个字，换掉其中几笔：
   *   拱：「共」底下两点 → 红桃 ♥ 和黑桃 ♠（拱猪就是躲红桃、躲黑桃 Q）
   *   猪：「者」底下的「日」→ 粉色猪鼻子（两个鼻孔当中间那横）；「犭」最下面那一撇 → 打卷的猪尾巴
   * 会动：两个字一前一后落下来；鼻子隔一会儿拱一下、尾巴摇、红桃黑桃轻轻跳；点一下标题拱一下鼻子 */
  const WM_GLYPH = {'拱':['M374 583H829L879 666Q879 666 888 657Q898 648 912 633Q926 618 941 602Q956 585 967 571Q966 563 959 559Q952 555 941 555H382Z','M336 276H839L893 366Q893 366 903 356Q913 346 928 330Q944 314 960 296Q976 279 988 263Q984 247 961 247H344Z','M480 839 629 825Q628 815 620 808Q612 800 593 796V266H480Z','M710 839 861 825Q860 814 852 806Q844 799 824 796V266H710Z','M516 219 661 142Q657 135 646 130Q635 126 618 129Q556 48 478 -5Q400 -58 316 -89L307 -78Q345 -46 384 0Q423 46 458 102Q492 158 516 219Z','M707 207Q796 181 850 144Q905 108 932 70Q958 32 961 -2Q964 -35 950 -58Q937 -80 912 -84Q888 -88 857 -67Q846 -21 820 27Q795 75 762 120Q730 166 698 200Z','M33 613H280L333 697Q333 697 343 688Q353 678 368 663Q382 648 398 632Q414 615 426 601Q423 585 400 585H41Z','M168 849 315 835Q314 824 306 816Q297 809 278 807V47Q278 9 269 -19Q260 -47 230 -64Q201 -80 139 -86Q138 -59 134 -40Q129 -20 118 -6Q108 6 91 15Q74 24 41 30V44Q41 44 55 43Q69 42 88 41Q107 40 124 39Q142 38 148 38Q160 38 164 42Q168 46 168 55Z','M18 357Q44 362 86 372Q129 382 184 396Q239 410 300 427Q361 444 423 462L426 451Q374 415 290 363Q207 311 90 248Q87 238 80 230Q73 223 64 220Z'],'猪':['M504 361H827V332H504Z','M505 188H827V159H505Z','M503 9H826V-20H503Z','M772 361H762L815 420L928 334Q923 328 912 322Q902 317 887 313V-55Q887 -59 871 -66Q855 -73 833 -78Q811 -84 791 -84H772Z','M445 361V408L570 361H557V-55Q557 -61 533 -74Q509 -88 465 -88H445Z','M359 694H655L710 769Q710 769 728 755Q745 741 769 720Q793 700 811 681Q807 665 784 665H367Z','M327 521H815L873 598Q873 598 884 590Q894 581 910 567Q927 553 944 538Q962 522 977 509Q973 493 949 493H335Z','M521 847 666 834Q665 824 658 818Q650 811 633 808V500H521Z','M832 827 965 759Q961 751 952 748Q943 744 924 747Q868 655 781 560Q694 465 578 382Q463 298 321 241L312 253Q403 305 482 374Q562 443 629 520Q696 597 748 675Q799 753 832 827Z','M41 807 52 816Q137 771 191 715Q245 659 275 595Q305 531 318 460Q330 389 333 312Q335 244 330 178Q326 111 312 55Q298 -1 270 -39Q250 -66 216 -78Q182 -90 132 -90Q132 -26 113 -5Q103 5 85 16Q67 26 39 32V46Q39 46 60 44Q80 43 106 41Q133 39 151 39Q174 39 184 54Q198 74 206 114Q214 154 217 206Q220 257 220 313Q220 411 206 497Q193 583 155 660Q117 737 41 807Z','M251 849 384 773Q380 766 372 762Q363 759 346 762Q311 717 263 666Q215 616 156 570Q97 523 29 487L20 498Q70 547 115 608Q160 670 195 734Q230 797 251 849Z','M199 561 257 390Q235 354 200 316Q165 279 121 244Q77 209 27 180L18 189Q64 241 100 302Q137 364 162 430Q187 497 199 561Z']};
  const suitD = (cx, cy, r, spade) => {
    const k = spade ? -1 : 1, y = (v) => cy + k * v;
    const d = 'M' + cx + ' ' + y(r) + 'C' + (cx - 0.3 * r) + ' ' + y(0.75 * r) + ' ' + (cx - 1.1 * r) + ' ' + y(0.25 * r) + ' ' + (cx - 1.1 * r) + ' ' + y(-0.3 * r) +
      'C' + (cx - 1.1 * r) + ' ' + y(-0.85 * r) + ' ' + (cx - 0.35 * r) + ' ' + y(-1.02 * r) + ' ' + cx + ' ' + y(-0.5 * r) +
      'C' + (cx + 0.35 * r) + ' ' + y(-1.02 * r) + ' ' + (cx + 1.1 * r) + ' ' + y(-0.85 * r) + ' ' + (cx + 1.1 * r) + ' ' + y(-0.3 * r) +
      'C' + (cx + 1.1 * r) + ' ' + y(0.25 * r) + ' ' + (cx + 0.3 * r) + ' ' + y(0.75 * r) + ' ' + cx + ' ' + y(r) + 'Z';
    return spade ? d + 'M' + cx + ' ' + (cy + 0.2 * r) + 'L' + (cx - 0.38 * r) + ' ' + (cy + 1.12 * r) + 'H' + (cx + 0.38 * r) + 'Z' : d;
  };
  function wmGlyph(ch, drop, extra) {
    const paths = WM_GLYPH[ch].map((d, i) => (drop.indexOf(i) >= 0 ? '' : '<path d="' + d + '"/>')).join('');
    return '<span class="gzwm-ch"><svg viewBox="0 0 1000 1000" overflow="visible" aria-hidden="true"><g transform="translate(0 880) scale(1 -1)" fill="currentColor">' + paths + '</g>' + extra + '</svg></span>';
  }
  const WORDMARK =
    wmGlyph('拱', [4, 5],
      '<g class="gzwm-suit" style="--d:0s"><path d="' + suitD(470, 800, 128) + '" fill="#c8463a" transform="rotate(-12 470 800)"/></g>' +
      '<g class="gzwm-suit" style="--d:.35s"><path d="' + suitD(828, 790, 120, true) + '" fill="currentColor" transform="rotate(10 828 790)"/></g>') +
    wmGlyph('猪', [0, 1, 2, 3, 4, 11],
      '<path class="gzwm-tail" d="M226 396C150 414 40 440 40 540C40 640 196 640 196 548C196 476 100 474 92 560C86 628 62 670 26 702" fill="none" stroke="currentColor" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="gzwm-snout"><rect x="468" y="486" width="440" height="462" rx="190" fill="#f2a9b5" stroke="currentColor" stroke-width="60"/>' +
      '<ellipse cx="614" cy="717" rx="42" ry="84" fill="currentColor"/><ellipse cx="762" cy="717" rx="42" ry="84" fill="currentColor"/></g>');
  // 左上新剪影：侧身的圆滚滚小猪（朝右看着屏幕中间），笑眯眯，肚子上一个镂空黑桃；尾巴打卷
  const BG_PIG2 = '<svg viewBox="0 0 150 112" class="gzme-s1 is-v2" aria-hidden="true"><g fill="currentColor">' +
    '<ellipse cx="68" cy="58" rx="46" ry="35"/><circle cx="106" cy="50" r="27"/><rect x="122" y="40" width="19" height="24" rx="8"/>' +
    '<path d="M93 31Q96 5 117 16Q113 29 106 32Z"/>' +
    '<rect x="34" y="78" width="13" height="24" rx="5.5"/><rect x="53" y="82" width="13" height="22" rx="5.5"/><rect x="80" y="80" width="13" height="24" rx="5.5"/><rect x="97" y="74" width="13" height="26" rx="5.5"/></g>' +
    '<path d="M24 50c-9 0-13-8-9-13s12-1 9 5c-2 3.5-8 2.5-7.5-1.5" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>' +
    '<path d="M98 27Q101 13 112 18Q109 25 104 28Z" fill="' + P + '" opacity=".55"/>' +
    '<path d="M103 46q5.5-6 11 0" fill="none" stroke="' + P + '" stroke-width="3.4" stroke-linecap="round"/>' +
    '<ellipse cx="129" cy="52" rx="2.2" ry="4" fill="' + P + '"/><ellipse cx="135.5" cy="52" rx="2.2" ry="4" fill="' + P + '"/>' +
    '<path d="M114 66q6 4.5 12-.5" fill="none" stroke="' + P + '" stroke-width="2.8" stroke-linecap="round"/>' +
    '<path d="' + suitD(62, 54, 9, true) + '" fill="' + P + '"/></svg>';

  /* 进入页的小猪（正脸小头）：睁眼 / 闭眼两套，脚下一块影子，睡着时头上冒 z */
  const MINI_PIG = '<g class="gzld-hop">' +
    '<ellipse cx="0" cy="13" rx="10" ry="2.4" fill="rgba(29,27,24,.12)" class="gzld-shadow"/>' +
    '<g class="gzld-head"><path d="M-9 -9 -12 -19 -3 -13Z M9 -9 12 -19 3 -13Z" fill="#e0889a"/>' +
    '<path d="M-5 -13c-3-4-2.5-8 .8-9.6-.6 3.6.8 6 3 7.6ZM5 -13c3-4 2.5-8-.8-9.6.6 3.6-.8 6-3 7.6Z" fill="#7a1e1a"/>' +
    '<ellipse cx="0" cy="0" rx="13" ry="11.5" fill="#f2a9b5"/>' +
    '<g class="gzld-open"><ellipse cx="-4.6" cy="-2.6" rx="2.6" ry="1.8" fill="#fff"/><ellipse cx="4.6" cy="-2.6" rx="2.6" ry="1.8" fill="#fff"/><circle cx="-4" cy="-2.4" r="1.2" fill="#b4392c"/><circle cx="4" cy="-2.4" r="1.2" fill="#b4392c"/>' +
    '<path d="M-8.4 -6.6-2.4 -4.4M8.4 -6.6 2.4 -4.4" stroke="#3a2420" stroke-width="1.8" stroke-linecap="round"/></g>' +
    '<g class="gzld-shut"><path d="M-7.4 -2.6q2.6 2 5.2 0M2.2 -2.6q2.6 2 5.2 0" stroke="#3a2420" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>' +
    '<ellipse cx="0" cy="4.2" rx="5.4" ry="3.6" fill="#ea8f9f"/><ellipse cx="-1.9" cy="4.2" rx="1" ry="1.5" fill="#a94a5e"/><ellipse cx="1.9" cy="4.2" rx="1" ry="1.5" fill="#a94a5e"/></g></g>' +
    '<g class="gzld-z"><path d="M10 -16h5l-5 6h5M17 -26h4l-4 5h4" fill="none" stroke="#3d5878" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>';

  /* 首屏（index.html）里已经写好的字标 / 剪影 / 进度条和这里的画法是不是同一份（渐变 id 不算）：一样就接着用，不重画，画面不闪、动画不重播 */
  const plain = (h) => h.replace(/gzh([SNH])\w+/g, 'gzh$1');
  const sameArt = (el, now, what) => {   // now：一段 html，或者已经画好的元素（svg 里头的一截单独拿出来解析会走样，只能拿元素比）
    if (!el || !el.firstElementChild) return false;
    let t = now;
    if (typeof now === 'string') { t = document.createElement('div'); t.innerHTML = now; }
    const ok = plain(el.innerHTML) === plain(t.innerHTML);
    if (!ok && location.hostname === 'localhost') console.warn('拱猪首屏的「' + what + '」和代码里的画法不一致，打开时会闪一下：把 toolbox/gongzhu/index.html 里那份换成新的');
    return ok;
  };

  function install(A) {
    const cover = A.cover;
    const esc = A.esc || ((x) => String(x));
    const S = A.settings;
    document.documentElement.classList.add('gzme-on');
    cover.classList.add('gzme');

    /* ── 背景 ── */
    const bg = cover.querySelector('.gzme-bg') || document.createElement('div');
    bg.className = 'gzme-bg';
    bg.setAttribute('aria-hidden', 'true');
    const WM = new URLSearchParams(location.search).get('gztitle') !== '0';   // 2026-12-07 用户同意上线，?gztitle=0 回旧标题和坏猪剪影
    const bgHtml = (WM ? BG_PIG2 : BG_PIG) + BG_SHEEP;
    if (!sameArt(bg, bgHtml, '背景剪影')) bg.innerHTML = bgHtml;
    if (!bg.isConnected) cover.prepend(bg);

    /* ── 封面上的猪：眼皮、鼻子分组（眨眼、拱鼻子用），落下来弹一下 ── */
    const art = cover.querySelector('.gz-cover-art');
    const NS = 'http://www.w3.org/2000/svg';
    function dressPig() {
      const svg = art.querySelector('svg');
      if (!svg || svg.dataset.me) return;
      svg.dataset.me = '1';
      const snout = svg.querySelector('ellipse[cx="70"][cy="84"]');
      if (snout) {
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'gzme-snout');
        snout.parentNode.insertBefore(g, snout);
        svg.querySelectorAll('ellipse[cy="84"]').forEach((e) => { if (e.getAttribute('cx') !== '40' && e.getAttribute('cx') !== '100') g.appendChild(e); });
      }
      const brow = svg.querySelector('path[d^="M38 47"]');
      [52, 88].forEach((cx) => {
        const lid = document.createElementNS(NS, 'ellipse');
        lid.setAttribute('cx', cx); lid.setAttribute('cy', 62); lid.setAttribute('rx', 10.5); lid.setAttribute('ry', 6.6);
        lid.setAttribute('class', 'gzme-lid');
        lid.setAttribute('style', 'fill:var(--pg-skin,#f2a9b5)');
        svg.insertBefore(lid, brow || null);
      });
      art.classList.add('gzme-drop');
    }
    new MutationObserver(dressPig).observe(art, { childList: true });
    dressPig();
    let tick = 0;
    setInterval(() => {
      if (cover.hidden || document.hidden) return;
      tick++;
      art.classList.remove('is-blink', 'is-snort'); void art.offsetWidth;
      art.classList.add(tick % 3 === 0 ? 'is-snort' : 'is-blink');
    }, 2600);
    art.addEventListener('click', () => { art.classList.remove('is-snort'); void art.offsetWidth; art.classList.add('is-snort'); });
    cover.classList.toggle('gzme-wm', WM);
    if (!WM) cover.querySelector('.gz-cover-title').textContent = '拱猪';
    if (WM) {
      const h = cover.querySelector('.gz-cover-title');
      h.setAttribute('aria-label', '拱猪');
      if (!sameArt(h, WORDMARK, '拱猪字标')) h.innerHTML = WORDMARK;
      let n = 0;
      const snort = () => { h.classList.remove('is-snort'); void h.offsetWidth; h.classList.add('is-snort'); };
      setInterval(() => { if (!cover.hidden && !document.hidden && ++n % 2) snort(); }, 2600);
      // 点一下：拱鼻子 + 「哼哼」（2026-12-08 用户）。第一次点按时声音刚解锁，晚一拍再响才不会被吞掉
      h.addEventListener('click', () => { snort(); oink(); });
    }

    // ?gzpol=b：牌桌左上放小号「拱猪」字标（2026-12-08 用户：进游戏后左上还是留「拱猪」两个字，当 logo），点了也拱一下、哼一声
    const tl = POL && WM && document.querySelector('.gz-topleft');
    if (tl) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gzme-brand';
      b.setAttribute('aria-label', '拱猪');
      b.innerHTML = WORDMARK;
      // 尾巴单独拿出来成一张叠在上面（样子不变）：它一直在摇，留在字的 svg 里头，苹果内核每一帧都要把整页重算一遍，牌桌停着不动也费电（2026-12-25 模拟器里量出来的）
      const tail = b.querySelector('.gzwm-tail'), own = tail.ownerSVGElement.cloneNode(false);
      tail.ownerSVGElement.after(own); tail.removeAttribute('class'); own.append(tail); own.setAttribute('class', 'gzwm-tail');
      tl.prepend(b);
      document.documentElement.classList.add('gzme-brand-on');
      if (QS.get('gzlogo') !== '0') document.documentElement.classList.add('gzlogo-b', ...(QS.get('gzlogo2') !== '0' ? ['gzlogo2-b'] : []));   // 2026-12-22 用户同意上线（字标、右上圆钮离角远一点，见 css）；?gzlogo=0 / ?gzlogo2=0 回旧
      if (QS.get('gztool') !== '0') document.documentElement.classList.add('gztool-b');   // 2026-12-22 用户选 b 档：右上圆钮小 10%（见 css）；?gztool=0 回旧
      b.addEventListener('click', () => { b.classList.remove('is-snort'); void b.offsetWidth; b.classList.add('is-snort'); oink(); });
    }
    function oink() { const Au = root.GongzhuAudio; if (Au) setTimeout(() => Au.sfx('snort'), 40); }

    /* ── 进入页：小猪顺着线跑 ── */
    const loader = makeLoader();

    /* ── 底下「新手教程 · 设置」 ── */
    const foot = cover.querySelector('.gz-cover-foot');
    if (foot) {
      foot.classList.add('gzme-foot');
      const tut = foot.querySelector('[data-cover="tutorial"]');
      if (tut) tut.textContent = '新手教程';
      const set = document.createElement('button');
      set.type = 'button';
      set.className = 'gz-cover-link';
      set.textContent = '设置';
      set.addEventListener('click', openSettings);
      if (tut) tut.after(set); else foot.appendChild(set);
    }

    /* ── 左上胶囊：头像嵌在胶囊里 + 积分 ── */
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'gzme-chip';
    chip.setAttribute('aria-label', '我的');
    cover.appendChild(chip);
    /* ?gzclaim=a|b|c（2026-12-08 预览）：「我的」里有能领的（今天还没签到 / 今日任务已达成没领），左上胶囊挂个记号。
     * 主页上的小黄点已经是「有一盘可以接着打」（单机 / 联机），所以：a 也用小黄点（照百变小咪）/ b 小红点 / c 红底数字（几样可领）。
     * 余额没同步上（以后接服务器钱包）照百变小咪用小云标，形状不同，不和这里撞 */
    const CLAIM = QS.get('gzclaim') === '0' ? '' : 'c';   // 2026-12-08 用户选丙，设为默认；?gzclaim=0 关，a / b 仍可看
    // 有几样能领：sign = 今天还没签到，task = 达成了没领的今日任务（主页面「签到」「任务」两处各挂各的数）
    // 主页面上动一下就要问好几遍：账本、战绩、日子都没变，就用上次算好的（流水攒了上万笔以后，重算一次手机上要几十毫秒）
    let nwK = [], nwV = null;
    function news() {
      const g = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, has = (f) => { try { return !!f(); } catch (_) { return -1; } };
      const k = [today(), g(KEY), g('gz.stats.v1'), has(A.stats), has(() => DAYP())];   // 后两样：战绩、签到页的脚本晚到，到了要重算
      if (nwV && k[1] && k.every((x, i) => x === nwK[i])) return nwV;
      let ts, rl;
      let bx = 0;
      try { ts = taskState(summary()); bx = tkzSt(read()).filter((z) => z.st === 'ready').length; rl = rlFree(read()); } catch (_) { return { sign: 0, task: 0 }; }   // 装的那一刻 taskState 用的常量还没初始化：先不挂，下一拍再画
      const s = read(), t = today();
      let n = bx;
      tasksToday().forEach(([k]) => { const [have, need] = ts[k] || [0, 1]; if (!(s.tasks && s.tasks[k] === t) && have >= need) n++; });
      nwK = k; nwV = { sign: signedOn(s, t) && !wkDue(s) ? 0 : 1, task: n + rl, day: n };   // day = 只数每日任务和木箱；task 再加上能白领的救济粮（2026-12-26 刁钻测试：「福利」写着 1，外头「任务」上没有）
      return nwV;
    }
    const claimable = () => { const n = news(); return n.sign + n.task; };
    const infCls = (t) => document.documentElement.classList.toggle('gz-inf', t === '∞');   // 余额写成 ∞ 时字号另调（gongzhu-me-pv.css）
    function paintChip() {
      if (RELIEF) { try { root.dispatchEvent(new Event('gz-coins')); } catch (_) { /* */ } }   // 余额可能变了：结算页的「下一局」重新看够不够
      const p = A.profile(), n = CLAIM ? claimable() : 0;
      infCls(fmt(read().coins));
      chip.innerHTML = '<i class="gzme-av">' + (p.avatar ? A.face(p.avatar) : '我') + '</i>' + COIN + '<b data-coins>' + fmt(read().coins) + '</b>' +
        (n ? '<i class="gzme-claim is-' + CLAIM + '" aria-hidden="true">' + (CLAIM === 'c' ? n : '') + '</i>' : '');
      if (!chip.hasAttribute('aria-description')) chip.setAttribute('aria-label', n ? '我的（有 ' + n + ' 样可领取）' : '我的');   // 有菜单时这颗胶囊只管余额和流水（gongzhu-mn-pv.js），读屏念里面的数
    }
    paintChip();
    root.addEventListener('storage', (e) => { if (e.key === KEY || e.key == null) { paintChip(); setCoins(settled()); } });   // 别的窗口里花了、赚了猪币：开着哪一页，哪一页的余额都跟上（兑换中心、新手、结算页以前停在旧数，2026-12-26 刁钻测试第十九轮）
    if (CLAIM) setTimeout(paintChip, 0);
    chip.addEventListener('click', () => open());
    // 页面开着过了零点、隔天才切回来：主页红数字和开着的「我的」按新的一天重画（2026-12-22 边界排查）
    let dayWas = today();
    const newDay = () => { if (document.hidden || today() === dayWas) return; dayWas = today(); refresh(); root.dispatchEvent(new Event('gz-day')); };   // gz-day：流水、战绩、菜单开着过夜也跟着重画（2026-12-26 刁钻测试：以前还写着昨天的「今天」）
    document.addEventListener('visibilitychange', newDay); addEventListener('pageshow', newDay); setInterval(newDay, 15000);
    // ?gzcode=<码>：朋友点链接进来，直接打开兑换中心、码已填好。
    // 码留在地址栏里，兑到了、或关掉兑换中心才抹掉：以前一打开就抹，还没兑就刷新、换到浏览器、拿回进度重开一次，填好的码就没了；
    // 也等加载页走完再开：以前盖在加载页上，进度还没拿回来就先写着 10,000，兑了也会跟着被换掉（2026-12-27 刁钻测试第三十一轮）
    function codeOff() {
      try {
        const q = new URLSearchParams(location.search); if (!q.has('gzcode')) return;
        q.delete('gzcode');
        history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
      } catch (_) { /* */ }
    }
    try {
      const gc = QS.get('gzcode'), t0 = Date.now();
      const go = () => {
        const ld = document.querySelector('.gz-cover-load');
        if (ld && ld.getClientRects().length && Math.abs(Date.now() - t0) < 20000) { setTimeout(go, 100); return; }
        if (root.GongzhuDh) { redeem(gc); return; }
        codeOff(); open(); setTimeout(() => redeem(gc), 380);
      };
      if (gc) setTimeout(go, 600);
    } catch (_) { /* */ }

    /* ───── 设置（借封面那张升起的单子）───── */
    const SIZE_OPTS = [['s', '小'], ['m', '中'], ['l', '大']];
    const PV_CARDS = [12, 25, 38, 51, 47];   // 预览摆五张：♠A ♥A ♣A ♦A 变压器
    function sizePv(k) {
      const sc = (A.HAND_SCALE && A.HAND_SCALE[k]) || 1;
      const u = (parseFloat(getComputedStyle(cover).getPropertyValue('--u')) || 50) * sc;
      const step = u * 0.5;
      return '<div class="gzme-pvh" style="--hu:' + u.toFixed(1) + 'px;width:' + (u + step * (PV_CARDS.length - 1)).toFixed(1) + 'px">' +
        PV_CARDS.map((c, i) => A.cardHtml(c).replace('<span ', '<span data-i="' + i + '" ').replace('style="', 'style="left:' + (i * step).toFixed(1) + 'px;')).join('') + '</div>';
    }
    /* ?gzpol=b 手牌大小带参照（2026-12-08 用户：照百变小咪，不然设起来看不出区别）：
     * 上排 = 左边一张「桌上」的牌（牌桌上的牌不随这项变，当尺子）+ 右边小中大三个虚线框叠着、当前这档放真牌；
     * 下排 = 一手 13 张，按这块屏幕真打时的宽度和叠法摆（同 gongzhu.js renderHand），比设置框宽的部分两边淡出 */
    const REF_HAND = [1, 6, 10, 12, 15, 20, 24, 30, 35, 39, 47, 49, 51];
    const refU = (k) => (parseFloat(getComputedStyle(cover).getPropertyValue('--u')) || 50) * ((k && A.HAND_SCALE && A.HAND_SCALE[k]) || 1);   // 这块屏幕上一张牌多宽：不带 k = 桌上的牌，带 k = 小 / 中 / 大档的手牌
    const refCard = (c, css) => A.cardHtml(c).replace('style="', 'style="' + css);
    function sizeRef(k) {
      const base = refU(), hu = refU, card = refCard;
      const u = hu(k), big = hu('l'), f = (x) => x.toFixed(1) + 'px';
      const ruler = '<div class="gzme-rul" style="width:' + f(big) + ';height:' + f(big * 1.44) + '">' +
        // 只画比当前这档大的虚线框（2026-12-08 用户：小框的虚线压在大牌上难看；选小了看得到大框在哪）
        ['l', 'm', 's'].filter((x) => hu(x) > u).map((x) => '<i style="width:' + f(hu(x)) + ';height:' + f(hu(x) * 1.44) + '"></i>').join('') +
        card(REF_HAND[3], 'position:absolute;left:0;bottom:0;width:' + f(u) + ';height:' + f(u * 1.44) + ';--q:' + f(u) + ';') + '</div>';
      const table = '<div class="gzme-tbl" style="width:' + f(base) + ';height:' + f(base * 1.44) + '">' + card(23, 'position:absolute;inset:0;width:100%;height:100%;--q:' + f(base) + ';') + '</div>';
      return '<div class="gzme-ref"><div class="gzme-ref-top" style="height:' + f(big * 1.44 + 20) + '">' +
        '<figure>' + table + '<figcaption>桌上</figcaption></figure><figure>' + ruler + '<figcaption>手牌</figcaption></figure></div>' + sizeHand(k) + '</div>';
    }
    // 一手 13 张（弹窗里的下排；「设置」整页也摆这一手，gongzhu-set-pv.js）
    function sizeHand(k) {
      const u = refU(k), big = refU('l'), f = (x) => x.toFixed(1) + 'px', card = refCard;
      const hand = REF_HAND.slice();
      if (root.GongzhuRules) root.GongzhuRules.sortHand(hand);
      const W = (A.handW && A.handW()) || Math.max(280, innerWidth - 12), suit = (c) => (c / 13) | 0;
      let gaps = 0;
      for (let i = 1; i < hand.length; i++) if (suit(hand[i]) !== suit(hand[i - 1])) gaps++;
      const gapW = u * 0.22, step = Math.min(u * 0.62, (W - u - gaps * gapW) / (hand.length - 1));
      let x = 0;
      const cards = hand.map((c, i) => {
        if (i && suit(c) !== suit(hand[i - 1])) x += gapW;
        const h = card(c, 'left:' + f(x) + ';z-index:' + (i + 1) + ';').replace('class="gz-card', 'class="gz-card gz-handlike');
        x += step;
        return h;
      }).join('');
      const hw = x - step + u;
      return '<div class="gzme-ref-hand" style="height:' + f(big * 1.44 + 4) + '"><div class="gzme-pvh" style="--hu:' + f(u) + ';width:' + f(hw) + '">' + cards + '</div></div>';
    }
    const sizeNow = () => (S.handSize && A.HAND_SCALE[S.handSize] ? S.handSize : 'm');
    function openSettings() {
      if (root.GongzhuSet) { root.GongzhuSet.set(); return; }   // 2026-12-24 用户：设置也做成从右边滑进来的整页（gongzhu-set-pv.js）；没加载它（?gzset=0）才弹窗
      const now = sizeNow();
      const Au = root.GongzhuAudio, pr = Au ? Au.prefs() : null;
      const sw = (k, label, on) => '<div class="gzme-sw"><span>' + label + '</span><button type="button" role="switch" data-snd="' + k + '" aria-checked="' + !!on + '" aria-label="' + label + '"><i></i></button></div>';
      const html = '<h2 class="gzme-sh">设置</h2>' +
        '<div class="gzc-row"><span class="gzc-k">' + ICONS.hand.replace('class="gzme-ic"', 'class="gzc-ic" role="img" aria-label="手牌大小"') + '</span><div class="gzc-v">' +
          '<div class="gz-seg gzc-seg" role="group">' + SIZE_OPTS.map(([v, t]) => '<button type="button" data-hs="' + v + '" aria-pressed="' + (v === now) + '">' + t + '</button>').join('') + '</div>' +
          (POL ? '<div class="gzme-pvbox is-ref" data-pv>' + sizeRef(now) + '</div>' : '<div class="gzme-pvbox" data-pv>' + sizePv(now) + '</div>') + '</div></div>' +
        (pr ? '<div class="gzc-row"><span class="gzc-k">' + ICONS.sound.replace('class="gzme-ic"', 'class="gzc-ic" role="img" aria-label="声音"') + '</span><div class="gzc-v gzme-sws">' +
          sw('sfx', '音效', pr.sfx) + sw('music', '背景音乐', pr.music) + '</div></div>' : '');
      // 2026-12-23 用户：设置挪进左侧菜单后，再从底下升一张单子很怪 → 悬浮弹窗，样子和牌局里那个「设置」一致
      const sec = (ic, t) => '<div class="gzl-sec gzs-sec" role="img" aria-label="' + t + '">' + ic.replace('class="gzme-ic"', '') + '</div>';
      const dlg = '<h2>设置</h2>' + sec(ICONS.hand, '手牌大小') + '<div class="gzc-rooms" role="group" aria-label="手牌大小">' + SIZE_OPTS.map(([v, t]) => '<button type="button" class="gzc-room" data-hs="' + v + '" aria-pressed="' + (v === now) + '"><b>' + t + '</b></button>').join('') + '</div>' +
        '<div class="gzme-pvbox is-ref gzs-ref" data-pv>' + sizeRef(now) + '</div>' + (pr ? sec(ICONS.sound, '声音') + '<div class="gzme-sws">' + sw('sfx', '音效', pr.sfx) + sw('music', '背景音乐', pr.music) + '</div>' : '') +
        '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>';
      const up = SPLIT && POL && A.dialog ? (f) => A.dialog(dlg, f) : (f) => A.sheet(html, f);
      up(bindSettings);
    }
    // 三档手牌大小 [data-hs]、两个开关 [data-snd]：弹窗和整页共用。[data-pv] = 跟着变的预览（值写 hand 的只摆那一手牌）
    function bindSettings(body) {
      const Au = root.GongzhuAudio;
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-hs]');
        if (b) {
          S.handSize = b.dataset.hs; A.saveSettings();
          body.querySelectorAll('[data-hs]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          const pv = body.querySelector('[data-pv]'), sel = POL ? '.gzme-pvh .gz-card' : '.gz-card', old = pv.querySelector(sel), w0 = old ? old.offsetWidth : 0;
          pv.innerHTML = pv.dataset.pv === 'hand' ? sizeHand(b.dataset.hs) : POL ? sizeRef(b.dataset.hs) : sizePv(b.dataset.hs);
          const c1 = pv.querySelector(sel), w1 = c1 ? c1.offsetWidth : 0;
          // 新尺寸从旧尺寸长过去（参照版：桌上那张不动，只动手牌和尺子里那张）
          const grow = POL ? pv.querySelectorAll('.gzme-pvh, .gzme-rul > .gz-card') : [pv.querySelector('.gzme-pvh')];
          if (w0 && w1 && !reduce()) grow.forEach((el) => el.animate && el.animate([{ transform: 'scale(' + (w0 / w1).toFixed(3) + ')' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.4,.5,1)' }));
          A.handChanged();
          return;
        }
        const s = e.target.closest('[data-snd]');
        if (s && Au) {
          const on = s.getAttribute('aria-checked') !== 'true';
          s.setAttribute('aria-checked', String(on));
          Au.set(s.dataset.snd, on);
        }
      });
    }

    /* ───── 「我的」：照猫咪档案自己画一层面板 ───── */
    let panel = null, io = null;
    /* 主页面入口收进菜单键，原来「我的」这一整页拆开（2026-12-23 用户选定上线，?gzmn=0 回旧）：
     * sign = 签到（月历）/ task = 任务（新手任务、今日任务）/ medal = 勋章；流水、战绩各有自己的整页。
     * 2026-12-23 用户：签到和任务分成两个；个人档案那页去掉——改名字头像、复制拱猪号在菜单头像那里，退出账号在「切换账号」里。
     * 卡片都照画，只按 is-v-* 藏掉不归这一页的（样式和菜单本身在 gongzhu-mn-pv.js），别的模块往里插卡片不受影响。*/
    const SPLIT = !/[?&]gzmn=0/.test(location.search), VIEW = 'gzmn.view';   // VIEW：开着哪一页（sessionStorage）——登录完刷新页面后要回到同一页
    const LED_AT = ' data-ledgo role="button" tabindex="0" aria-description="猪币流水"';   // 余额胶囊：点开流水（gongzhu-ledger.js 认 data-ledgo）。读屏念里面的数，「猪币流水」只当说明：写成 aria-label 会把数盖掉，用读屏的人哪儿都听不到余额（2026-12-26 刁钻测试第十九轮）
    const VIEWS = { sign: '签到', task: '任务', medal: '勋章' };
    function setView(v) {
      Object.keys(VIEWS).forEach((k) => panel.classList.toggle('is-v-' + k, k === v));
      panel.setAttribute('aria-label', VIEWS[v]); panel.querySelector('.gzmp-top h2').textContent = VIEWS[v];
      try { sessionStorage.setItem(VIEW, v); } catch (_) { /* */ }
    }
    const RING_TIERS = [['easy', '入门', '#c9a96e'], ['normal', '普通', '#2f4a6d'], ['hard', '高手', '#b4392c'], ['master', '大师', '#7d56a6'], ['net', '联机', '#3d6b4f']];
    // 头名率环（拱猪的「胜率」= 一盘拿第一的比例）
    function ring(frac, color) {
      const r = 30, L = 2 * Math.PI * r, f = frac == null ? 0 : Math.max(0, Math.min(1, frac));
      return '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="' + r + '" fill="none" stroke="#ebe5d8" stroke-width="9"/>' +
        (f > 0 ? '<circle cx="40" cy="40" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (f * L).toFixed(1) + ' ' + L.toFixed(1) + '" transform="rotate(-90 40 40)"/>' : '') +
        '<text x="40" y="47" text-anchor="middle" font-size="20" font-weight="700" fill="' + (frac == null ? '#cfc6b6' : '#1d1b18') + '" font-family="GZ Num,Georgia,serif">' + (frac == null ? '—' : Math.round(f * 100) + '<tspan font-size="12">%</tspan>') + '</text></svg>';
    }
    function summary() { const st = A.stats(); try { return st && st.summary ? st.summary() : null; } catch (_) { return null; } }
    function badgeArt(id) { const U = root.GongzhuStatsUI; return U && U.badgeArt ? U.badgeArt(id) : ''; }
    function heroHtml(p, s, sm) {
      const got = sm ? sm.badges.filter((b) => b.got).sort((a, b) => b.got - a.got) : [];
      const tops = got.length ? '<div class="gzmp-tops">' + got.map((b) => '<button type="button" data-b="' + b.id + '" aria-label="' + esc(b.name) + '"><span>' + badgeArt(b.id) + '</span></button>').join('') + '</div>' : '';
      const rings = '<div class="gzmp-rings">' + RING_TIERS.map(([k, name, c]) => {
        const t = sm && sm.tiers.find((x) => x.key === k);
        return '<div class="gzmp-ring">' + ring(t ? t.dist[0] / t.n : null, c) + '<b>' + name + '<small>' + (t ? t.n : 0) + '盘</small></b></div>';
      }).join('') + '</div>';
      return '<div class="gzmp-card gzmp-hero"><div class="gzmp-id"><button type="button" class="gzmp-av" data-edit aria-label="改头像">' + (p.avatar ? A.face(p.avatar) : '我') + '</button><div class="info">' +
        '<button type="button" class="gzmp-nick" data-edit aria-label="改名字"><span>' + esc(p.nick) + '</span>' + PEN + '</button>' + tops +
        '<div class="gzmp-bal" data-bal>' + COIN + '<b data-coins>' + fmt(s.coins) + '</b></div></div></div>' + rings + '</div>';
    }
    function wallHtml(sm) {
      if (!sm) return '';
      const n = sm.badges.filter((b) => b.got).length;
      return '<div class="gzmp-card"><div class="gzmp-h">勋章<small>' + n + ' / ' + sm.badges.length + '</small></div><div class="gzmp-wall">' +
        sm.badges.map((b) => '<button type="button" data-b="' + b.id + '"' + (b.got ? '' : ' class="off"') + '><span class="ic">' + badgeArt(b.id) + '</span><b>' + esc(b.name) + '</b></button>').join('') + '</div></div>';
    }
    function signHtml(s) {
      const t = today(), done = s.last === t;
      const cells = SIGN.map((n, i) => {
        const st = i < s.streak ? 'is-got' : (!done && i === s.streak ? 'is-today' : '');
        return '<button type="button" class="gzme-day ' + st + (i === 6 ? ' is-big' : '') + '"' + (st === 'is-today' ? ' data-sign' : ' tabindex="-1"') + ' aria-label="第 ' + (i + 1) + ' 天 ' + n + ' 积分">' +
          (st === 'is-got' ? '<span class="ok">' + CHECK + '</span>' : COIN) + '<span class="n">' + n + '</span></button>';
      }).join('');
      // 广告位（激励视频）：今天签过、还没翻倍 → 标题右边一个「▶ ×2」
      const ad = ADS && done && s.adDay !== t ? '<button type="button" class="gzmp-ad" data-ad aria-label="看视频翻倍">' + PLAY + '×2</button>' : '<small>连签 ' + s.streak + ' 天</small>';
      const tasks = TASKS.map(([k, name, n]) => {
        const got = s.tasks && s.tasks[k] === t;
        return '<div class="gzmp-task' + (got ? ' is-got' : '') + '"><span>' + name + '<b>' + COIN + '+' + n + '</b></span>' +
          (got ? '<em>' + CHECK + '</em>' : '<button type="button" data-go="' + k + '">去完成</button>') + '</div>';
      }).join('');
      return '<div class="gzmp-card gzmp-sign"><div class="gzmp-h">签到' + ad + '</div><div class="gzme-days">' + cells + '</div>' +
        '<div class="gzmp-h gzmp-h2">今日任务</div>' + tasks + '</div>';
    }
    function recHtml(sm) {
      if (!sm) return '';
      const fix1 = (x) => (x == null ? '—' : x.toFixed(1)), pct = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
      return '<button type="button" class="gzmp-card gzmp-rec" data-stats><div class="gzmp-h">战绩' + ICONS.chev + '</div><div class="gzmp-nums">' +
        [[sm.games, '盘'], [sm.rounds, '局'], [fix1(sm.avgRank), '平均名次'], [pct(sm.pigRate), '当猪']].map(([v, k]) => '<span><b>' + v + '</b><small>' + k + '</small></span>').join('') + '</div></button>';
    }
    function ledHtml(s) {
      if (!s.led.length) return '';
      const md = (x) => { const d = new Date(x); return (d.getMonth() + 1) + '·' + d.getDate(); };
      return '<details class="gzmp-card gzmp-led"><summary><span>流水</span>' + ICONS.chev + '</summary><ul>' +
        s.led.slice().reverse().slice(0, 30).map((x) => '<li><span class="d">' + md(x.t) + '</span><span class="w">' + esc(x.why) + '</span><b class="' + (x.n >= 0 ? 'up' : 'dn') + '">' + (x.n >= 0 ? '+' : '−') + fmt(Math.abs(x.n)) + '</b></li>').join('') + '</ul></details>';
    }
    /* ───── ?gzme=b ───── */
    const MD = () => root.GongzhuMedals;
    const dayOf = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);
    const medalOf = (x, big) => MD().svg(x.sid, x.tier, x.tier < 3 && big ? { prog: x.k } : null);
    function heroB(p, s, sm) {
      const ss = MD() ? MD().state(sm) : [];
      const tops = ss.filter((x) => x.tier).sort((a, b) => b.tier - a.tier).slice(0, 8)
        .map((x) => '<button type="button" data-ser="' + x.sid + '" aria-label="' + esc(x.tiers[x.tier - 1].name) + '">' + MD().svg(x.sid, x.tier) + '</button>').join('');
      const rings = '<div class="gzmp-rings">' + RING_TIERS.map(([k, name, c]) => {
        const t = sm && sm.tiers.find((x) => x.key === k);
        return '<div class="gzmp-ring">' + ring(t ? t.dist[0] / t.n : null, c) + '<b>' + name + '<small>' + (t ? t.n : 0) + '盘</small></b></div>';
      }).join('') + '</div>';
      const fix1 = (x) => (x == null ? '—' : x.toFixed(1)), pct = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
      const nums = sm ? '<button type="button" class="gzmp-nums2" data-stats aria-label="战绩详情">' +
        [[sm.games, '盘'], [sm.rounds, '局'], [fix1(sm.avgRank), '平均名次'], [pct(sm.pigRate), '当猪']].map(([v, k]) => '<span><b>' + v + '</b><small>' + k + '</small></span>').join('') + ICONS.chev + '</button>' : '';
      return '<div class="gzmp-card gzmp-hero"><div class="gzmp-id"><button type="button" class="gzmp-av" data-edit aria-label="改头像">' + (p.avatar ? A.face(p.avatar) : '我') + '</button><div class="info">' +
        '<button type="button" class="gzmp-nick" data-edit aria-label="改名字"><span>' + esc(p.nick) + '</span>' + PEN + '</button>' + (tops ? '<div class="gzmp-tops gzmp-tops2">' + tops + '</div>' : '') +
        '<div class="gzmp-bal" data-bal>' + COIN + '<b data-coins>' + fmt(s.coins) + '</b></div></div></div>' + (HERO_B ? heroStats(sm) : rings + nums) + '</div>';
    }
    /* ?gzhero=b（2026-12-13 用户）：分档头名率环（入门 / 普通 / 高手 / 联机）不要了，「点开战绩详情」也不要了；
     * 把战绩页第一栏（盘 · 局 · 平均名次 · 当猪环）原样搬到这一格底下 */
    function heroStats(sm) {
      // 2026-12-13 用户：前三列（盘 · 局 · 平均名次）照原来那排的样式，数字下面只写字；最后一列用当猪环，
      // 而且按局算（盘有长有短，规格不一）= 吃到猪的局数 / 有明细的局数
      const fix1 = (x) => (x == null ? '—' : x.toFixed(1));
      const c = sm && sm.counts, pr = c && c.seen ? c.eatPig / c.seen : null;
      const art = root.GongzhuStats && root.GongzhuStats.art ? root.GongzhuStats.art() : null, pig = art && art.pig ? art.pig : '';
      const R = 40, L = 2 * Math.PI * R, f = pr == null ? 0 : Math.max(0, Math.min(1, pr));
      const ringSvg = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="' + R + '" fill="none" stroke="#ebe5d8" stroke-width="10"/>' +
        (f > 0 ? '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="#b4392c" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (f * L).toFixed(1) + ' ' + L.toFixed(1) + '" transform="rotate(-90 50 50)"/>' : '') + '</svg>';
      const col = (v, k) => '<span><b>' + v + '</b><small>' + k + '</small></span>';
      // 2026-12-13 用户：平均名次 / 当猪还算不出来（没打完过一盘、没有逐局明细）就不摆灰环和横杠，只写几盘几局；四个都有意义才一起出
      // 再一轮（用户）：连一盘都没打完就整栏不出（几盘几局也不写），打完一盘起四个数一起出
      if (!sm || sm.avgRank == null || pr == null) return '';
      return '<div class="gzmp-hst">' + col(sm ? sm.games : 0, '盘') + col(sm ? sm.rounds : 0, '局') + col(fix1(sm ? sm.avgRank : null), '平均名次') +
        '<div class="pr" aria-label="当猪 ' + (pr == null ? '—' : Math.round(f * 100) + '%') + '"><span class="rg">' + ringSvg + '<i' + (pr == null ? ' class="off"' : '') + '>' + pig + '</i></span><b' + (pr == null ? ' class="off"' : '') + '>' + (pr == null ? '—' : Math.round(f * 100) + '<small>%</small>') + '</b></div></div>';
    }
    function wallB(sm) {
      const ss = MD() ? MD().state(sm) : [];
      if (!ss.length) return '';
      const n = ss.reduce((a, x) => a + x.tier, 0);
      return '<div class="gzmp-card"><div class="gzmp-h">勋章<small>' + n + ' / ' + MD().total + '</small></div><div class="gzmp-wall2">' +
        ss.map((x) => '<button type="button" data-ser="' + x.sid + '"' + (x.tier ? '' : ' class="off"') + '>' + medalOf(x) + '<b>' + esc(x.tier ? x.tiers[x.tier - 1].name : x.tiers[0].name) + '</b></button>').join('') + '</div></div>';
    }
    /* ───── ?gzmdr=b 勋章奖励 ───── */
    // 欠着没发的：每个系列从 s.mdp 那档往上到现在拿到的那档，一档一笔
    function mdOwed() {
      if (!MDR || !MD() || !MD().REWARD) return [];
      let ss; try { ss = MD().state(summary()); } catch (_) { return []; }
      const s = read(), paid = s.mdp || {}, out = [];
      ss.forEach((x) => { for (let t = (paid[x.sid] | 0) + 1; t <= x.tier; t++) out.push({ sid: x.sid, tier: t, name: x.tiers[t - 1].name, how: x.tiers[t - 1].how, n: MD().REWARD[t - 1] }); });
      return out;
    }
    // 第一次开着 ?gzmdr 进来：已经拿到的算发过（2026-12-14 用户：不开放补领，上线前拿到的不补发）
    function mdBase() {
      if (!MDR || !MD()) return;
      const s = read();
      if (s.mds && 'tmback' in s.mds) return;
      let ss; try { ss = MD().state(summary()); } catch (_) { return; }
      if (s.mds) ss = ss.filter((x) => /^tm/.test(x.sid) && !(x.sid in s.mds));   // 后来加的组队两个系列（2026-12-26）：照同一条规矩，加上以前就赢过的算发过；别的系列一个不动
      if (!ss.length) return;   // 战绩还没读到：下次再记，免得把老勋章当成新拿的
      s.mds = s.mds || {}; s.mdp = s.mdp || {}; ss.forEach((x) => { s.mds[x.sid] = x.tier; s.mdp[x.sid] = x.tier; }); write(s);
    }
    function mdPay(o) {
      const s = read(); s.mdp = s.mdp || {};
      if ((s.mdp[o.sid] | 0) >= o.tier) return 0;
      s.mdp[o.sid] = o.tier; s.mds = s.mds || {}; s.mds[o.sid] = Math.max(s.mds[o.sid] | 0, o.tier);
      s.coins += o.n; s.led.push({ t: Date.now(), why: '勋章 · ' + o.name, n: o.n }); if (!write(s)) return 0;   // 手机存满了没记上：不演到账，这枚下次再弹、再发
      ledTrk(s, '勋章', o.n); paintChip();
      return o.n;
    }
    /* 整页弹一枚（照百变小咪 badgeShow）：深色蒙版、光芒转、彩纸炸开、勋章转着落定；上面铜银金三颗小章这档亮起；
     * 名字 / 怎么拿 / 奖励胶囊；0.7 秒后奖励入账、金币从胶囊飞进顶上的余额，胶囊打勾变淡。点任意处继续（刚弹出 0.6 秒内的误触不算） */
    function mdShow(o) {
      return new Promise((resolve) => {
        const m = document.createElement('div');
        m.className = 'gzmd-up';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', (o.tier > 1 ? '勋章升级 ' : '解锁勋章 ') + o.name);
        const cols = ['#e9c66e', '#b4392c', '#3f7a52', '#2f4a6d', '#fffdf8', '#e58e46'];
        let cf = '';
        for (let i = 0; i < 28; i++) { const a2 = (i * 137.5) * Math.PI / 180, dd = 110 + ((i * 53) % 110); cf += '<i class="cf" style="background:' + cols[i % 6] + ';--x:' + Math.round(Math.cos(a2) * dd) + 'px;--y:' + Math.round(Math.sin(a2) * dd * 0.9 + 40) + 'px;--r:' + ((i * 97) % 540) + 'deg;animation-delay:' + (180 + (i % 5) * 30) + 'ms"></i>'; }
        const steps = '<div class="steps">' + [1, 2, 3].map((t) => '<span class="' + (t < o.tier ? 'had' : t === o.tier ? 'cur' : '') + '">' + MD().svg(o.sid, t <= o.tier ? t : 0) + '</span>').join('') + '</div>';
        m.innerHTML = cf + '<div class="bal">' + COIN + '<b data-coins>' + fmt(read().coins) + '</b></div>' +
          '<div class="kick">' + (o.tier > 1 ? '勋章升级' : '解锁勋章') + '</div>' + steps +
          '<div class="art"><div class="rays"></div>' + MD().svg(o.sid, o.tier) + '</div>' +
          '<h3>' + esc(o.name) + '</h3><div class="how">' + esc(o.how) + '</div>' +
          '<div class="rw' + (AMT ? ' is-c' : '') + '">' + COIN + '<span>+' + fmt(o.n) + '</span></div><div class="tap">点任意处继续</div>';
        document.body.appendChild(m);
        const art = m.querySelector('.art svg'), rw = m.querySelector('.rw'), bal = m.querySelector('.bal');
        if (!reduce()) {
          m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
          art.animate([{ transform: 'scale(.2) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(6deg)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.3,.8,.4,1)' });
          m.querySelectorAll('.steps .cur svg').forEach((n) => n.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 520, easing: 'ease-out', fill: 'backwards' }));
          m.querySelectorAll('h3, .how, .rw, .tap').forEach((n, i) => n.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 260 + i * 60, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' }));
        }
        try { if (root.GongzhuAudio && root.GongzhuAudio.sfx) root.GongzhuAudio.sfx('win'); } catch (_) { /* */ }
        let closed = false;
        const b0 = read().coins;
        setTimeout(() => {
          if (closed) return;
          const n = mdPay(o);
          if (!n) return;
          flyCoins(rw, bal, b0, b0 + n);
          setTimeout(() => { if (!rw.isConnected) return; rw.classList.add('is-spent'); rw.insertAdjacentHTML('afterbegin', '<span class="ok">' + CHECK + '</span>'); }, reduce() ? 0 : 1100);
        }, reduce() ? 0 : 700);
        const t0 = performance.now();
        const end = () => {
          if (closed || performance.now() - t0 < 600) return;
          closed = true;
          mdPay(o);   // 不等飞完就点走：照样入账
          // 金币还在飞就点走：收掉，下一枚勋章从真实的余额接着数。点得很快、金币还没起飞的，没有东西可收，领奖台上的余额也要对齐，不然一直停在旧数（2026-12-26 刁钻测试第十八轮）
          const out = () => { stopFly(m); if (!flights.size) setCoins(settled()); m.remove(); resolve(); };
          if (reduce()) out(); else m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = out;
        };
        m.addEventListener('click', (e) => { e.stopPropagation(); end(); });
        m.tabIndex = -1; m.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') end(); });
        setTimeout(() => m.focus({ preventScroll: true }), 50);
      });
    }
    let mdBusy = null;
    // 一盘打完（领奖台金币放完后，gongzhu.js 调）：只弹还没发过的（档 > s.mdp），一枚接一枚
    function mdRun(list) {
      if (!MDR || mdBusy) return mdBusy || Promise.resolve();
      if (!list && !read().mds) { mdBase(); return Promise.resolve(); }
      const q = list || mdOwed();   // 没弹过的都在这儿（上一盘没等到弹就走了的，下一盘打完一起弹）
      if (!q.length) return Promise.resolve();
      mdBusy = q.reduce((p, o) => p.then(() => mdShow(o)), Promise.resolve()).then(() => { mdBusy = null; if (panel) refresh(); });
      return mdBusy;
    }
    // 今日任务：从本机战绩数今天打了几盘、拿没拿过第一
    function taskState(sm) {
      const t = today(), g = sm ? (sm.recent60 || sm.recent).filter((x) => dayOf(x.t) === t) : [];
      const won = g.some((x) => !x.stop && x.rank === 1);
      // 逐局流水 rx（2026-12-13 起记）：联机 / 单机没打完、中途散了的盘里打完的局也算（以前只看打完的盘，联机吃猪常常不算）
      const rx = sm && sm.rx ? sm.rx.filter((x) => dayOf(x.t) === t) : [];
      // 2026-12-22 边界排查：只看流水（每局记着自己的时间）。以前还并上整盘的数，整盘按打完 / 最近一局的时刻算，隔天接着打昨天那盘，昨天的局又算进今天
      const has = (k) => [rx.some((x) => x[k] > 0) ? 1 : 0, 1], rounds = rx.length;
      return {
        firstwin: [won ? 1 : 0, 1], play1: [Math.min(1, g.length), 1], play3: [Math.min(3, g.length), 3],
        sheep: has('sh'), r10: [Math.min(10, rounds), 10], r1: [Math.min(1, rounds), 1], r3: [Math.min(3, rounds), 3], net1: has('fr'),   // 和至少一位真人打满一局（我自己没托管）就算，不用整盘打完
        pig: has('pig'), dbl: has('dbl'), ah: has('ah'), gs: has('gs'), tm3: [Math.min(3, rx.filter((x) => x.tm).length), 3], tw1: has('tw'),
      };
    }
    // 今天要显示的任务：原来三条 +（?gztask=b）新加的三条
    function tasksToday() { return TASK ? TASKS_D : TASKS; }
    // 任务前的小图标（?gztk=c 用）：首胜 = 奖杯，打完 1 盘 = 一张牌，打完 3 盘 = 三张牌
    const TK_IC = {
      firstwin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v4c0 3.4-2.2 5.6-5 5.6S7 11.4 7 8Z" fill="#c9a96e" stroke="#1d1b18" stroke-width="1.5"/><path d="M7 6H4.5c0 2.6 1.3 4 3.4 4.3M17 6h2.5c0 2.6-1.3 4-3.4 4.3" fill="none" stroke="#1d1b18" stroke-width="1.5"/><path d="M12 13.6V17M8.5 20h7" stroke="#1d1b18" stroke-width="1.6" stroke-linecap="round"/></svg>',
      play1: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4" width="10" height="15" rx="2" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.5"/><path d="M12 8.5c-1.6 1.6-2.8 2.4-2.8 3.6 0 1 1.1 1.4 2.1.7-.1.8-.4 1.3-.9 1.7h3.2c-.5-.4-.8-.9-.9-1.7 1 .7 2.1.3 2.1-.7 0-1.2-1.2-2-2.8-3.6Z" fill="#1d1b18"/></svg>',
      play3: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="9" height="13" rx="1.6" transform="rotate(-12 8.5 11.5)" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.4"/><rect x="11" y="5" width="9" height="13" rx="1.6" transform="rotate(12 15.5 11.5)" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.4"/><rect x="7.5" y="4" width="9" height="13" rx="1.6" fill="#2f4a6d" stroke="#1d1b18" stroke-width="1.4"/></svg>',
    };
    const TK_AD = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="3" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.5"/><path d="M10 9.2v5.6l4.8-2.8Z" fill="#b4392c"/></svg>';
    /* 签到 / 任务各自一整页（SPLIT）的头：布景、走路都在 gongzhu-day-pv.js，这里只给数。
     * 签到 = 今天是第 N 天 + 离「逢 7 大奖」还差几步（小猪站在已签到的那一步，签了往前走一步）；任务 = 今天领了几条（小羊走几步）+ 一共领了多少 */
    const DAYP = () => (SPLIT && SIGNC ? root.GongzhuDay : null);
    /* 任务怎么排（2026-12-25 用户选定上线，?gztks=0 回三类一路排下来的旧样子）：顶上按钮切换对局 / 成就 / 福利，一次只看一类；
     * 每类里 可领取 → 没做完 → 现在领不了（救济粮）→ 领过了。
     * 次序在打开这一页时定下（tkAt.m），刚领完的留在原位变灰，下次打开、或切走再切回来再沉下去，连着领的时候按键不乱跳 */
    const TKS = SPLIT && SIGNC && TASK && !/[?&]gztks=0/.test(location.search);
    const TK_SEQ = ['r1', 'r3', 'r10', 'tm3', 'net1', 'pig', 'sheep', 'dbl', 'tw1', 'ah', 'gs', 'rl', 'ad', 'pw', 'mail', 'home'];
    let tkAt = { d: 0, m: {}, now: {} };   // m = 排位用的那一档，now = 这会儿真正的那一档
    const tkNo = (k) => tkAt.m[k] * 20 + TK_SEQ.indexOf(k);
    function tkOrd(k, tier) {
      if (!TKS) return '';
      if (tkAt.d !== today()) tkAt = { d: today(), m: {}, now: {} };
      tkAt.now[k] = tier; if (!(k in tkAt.m)) tkAt.m[k] = tier;
      return ' data-tk="' + k + '" style="order:' + tkNo(k) + '"';
    }
    const tkCat = (g) => (TKS && g === 'k' ? 'a' : g);   // 账号三条并在「福利」里
    const hx = (r) => (VIPB() ? '<i class="gzvp-hx">会员 ×' + r + '</i>' : '');
    function signTop(s, t, done) {
      const base = Math.floor(Math.max(0, done ? s.streak - 1 : s.streak) / 7) * 7, D = DAYP(), at = s.streak - base, due = WK && !!wkDue(s);
      // 路尽头那只：能开 / 这一圈的刚开过 / 还没走到（照今天起每天签推算走到的日子）
      const box = WK ? [{ i: 7, k: 'sgz', can: due, got: !due && !wkHas(wkGot(s), t + 7 - at - (done ? 0 : 1), base + 7) }] : null;
      return D ? D.scene({ kind: 'sign', box, past: WK, at, n: 7, joy: done, head: '<p>第<b>' + (done ? s.streak : s.streak + 1) + '</b>天</p>' + hx(vpR().sg), end: '+' + fmt(vpShow(signAmt(base + 7))) }) : '';
    }
    function taskTop() {
      const D = DAYP(); if (!D || !TASK) return '';
      const s = read(), t = today(), rows = tasksToday(), got = rows.filter((x) => s.tasks && s.tasks[x[0]] === t);
      // 2026-12-25 用户：不写「已领取多少」；会员倍率和签到页一样放第二行
      return D.scene({ kind: 'task', past: WK, at: got.length, n: rows.length, joy: got.length > 0, head: '<p>今日<b>' + got.length + '</b><em>/ ' + rows.length + '</em></p>' + hx(vpR().tk),
        box: tkzSt(s).map((z) => ({ i: z.m, can: z.st === 'ready', got: z.st === 'got' })) });
    }
    // 两只任务宝箱今天各是什么样：'' 还没走到 / ready 能开 / got 开过
    function tkzSt(s) {
      if (!DAYP() || !TASK) return [];
      const t = today(), n = tasksToday().filter((x) => s.tasks && s.tasks[x[0]] === t).length, g = s.tkz && s.tkz.d === t ? s.tkz.got : {};
      return TKZ.map(([id, c, v, m]) => ({ id, m, c, v, st: g[id] ? 'got' : n >= m ? 'ready' : '' }));
    }
    /* 点宝箱（2026-12-25 用户：够条件了也不自己打开，一律点了才开）：能开 = 先演开箱（gongzhu-chest.js open），演完当场发、出弹窗；没走到 = 看里面有什么。
     * 会员没发成就整个退回去，还能再开 */
    const chOpen = (sel, what, then) => GZChest.open(panel.querySelector(sel), what, () => { if (panel && panel.isConnected) then(); });
    function tkzTap(m) {
      const z = tkzSt(read()).find((x) => x.m === m);
      if (!z || z.st === 'got') return;
      if (!z.st) { tkzPeek(z); return; }
      chOpen('[data-tkz="' + m + '"]', z.c ? 'coin' : 'card', () => tkzOpen(m));
    }
    function tkzOpen(m) {
      const s = read(), z = tkzSt(s).find((x) => x.m === m), Sp = root.GongzhuShopPv, t = today();
      if (!z || z.st !== 'ready' || (z.v && !(Sp && Sp.grant))) { refresh(); return; }
      const was0 = localStorage.getItem(KEY), was = VIP(), vb = VIPB() && z.c ? vpAdd(z.c, vpR().tk) : 0;
      if (!s.tkz || s.tkz.d !== t) s.tkz = { d: t, got: {} };
      s.tkz.got[z.id] = 1;
      if (z.v) s.tkr = (s.tkr || []).concat(Date.now()).slice(-30);
      if (z.c) { s.coins += z.c; s.led.push({ t: Date.now(), why: tkzWhy(m), n: z.c }); }
      if (vb) { s.coins += vb; s.led.push({ t: Date.now() + 1, why: '会员加成', n: vb, k: 'tk' }); }
      if (!keep(s)) { refresh(); return; }
      const v = z.v ? Sp.grant(z.v, WK ? 2 : 0) : null;
      if (z.v && !(v && v.ok)) { try { localStorage.setItem(KEY, was0); } catch (_) { /* */ } full(); refresh(); return; }
      if (vb) vpNote('tk', vb);
      ledTrk(s, tkzWhy(m), z.c); if (vb) ledTrk(s, '会员加成', vb);
      relLed();
      const card = v ? () => { const I = root.GongzhuId; if (I && I.vipCard) I.vipCard(v, was, z.v, { red: 1, title: '完成全部今日任务' }); } : null;
      const bx = panel.querySelector('[data-tkz="' + m + '"]');
      if (z.c && bx) chestCoins(bx, null, z.c + vb, taskTopSync, card); else { taskTopSync(); if (card) card(); }
    }
    // 签到宝箱
    function sgzTap() {
      const s = read(), bx = panel.querySelector('[data-sgz]'), done = signedOn(s, today());
      if (bx._op) return;
      if (wkDue(s)) { chOpen('[data-sgz]', 'coin', sgzOpen); return; }
      if (!bx.classList.contains('is-got')) tkzPeek({ c: SGZ, red: 1, n: vpShow(SGZ), t: '签到第 ' + (Math.floor(Math.max(0, done ? s.streak - 1 : s.streak) / 7) * 7 + 7) + ' 天' });
    }
    function sgzOpen() {
      const s = read(), d = wkDue(s);
      if (!d) { refresh(); return; }
      const vb = VIPB() ? vpAdd(SGZ, vpR().sg) : 0;
      s.sgz = (s.sgz || []).concat(d);
      s.coins += SGZ; s.led.push({ t: Date.now(), why: '签到宝箱', n: SGZ });
      if (vb) { s.coins += vb; s.led.push({ t: Date.now() + 1, why: '会员加成', n: vb, k: 'sg' }); }   // 不带 d：不算进日历那格的数
      if (!keep(s)) { refresh(); return; }
      if (vb) vpNote('sg', vb);
      ledTrk(s, '签到宝箱', SGZ); if (vb) ledTrk(s, '会员加成', vb);
      relLed();
      // 这一页只有箱子变了：猪币飞走以后单换箱子，小猪没走完的路照走
      chestCoins(panel.querySelector('[data-sgz]'), null, SGZ + vb, () => {
        const x = panel && panel.querySelector('[data-sgz]'), nb = document.createElement('div'), s1 = read();
        if (x) { nb.innerHTML = signTop(s1, today(), signedOn(s1, today())); GZChest.swap(x, nb.querySelector('[data-sgz]')); }
      });
    }
    // 还没走到：点一下看里面有什么
    function tkzPeek(z) {
      const el = document.createElement('div');
      el.className = 'gzmp-mask gzrd gztz-peek';
      el.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="宝箱"><div class="gzart gzrd-art">' + GZChest.big(!!(z.v || z.red)) + '</div><b class="gzme-low-t">' + (z.t || (z.v ? '完成全部今日任务' : '完成 ' + z.m + ' 项任务')) + '</b>' +
        (z.c ? '<b class="gzrd-amt gzrd-amt-c">' + COIN + '+' + fmt(z.n || vpTk(z.c)) + '</b>' : '') + (z.v ? GZChest.days(z.v) : '') +
        root.GZPop.X + '</div>';
      panel.appendChild(el);
      popIn(el.querySelector('.gzmp-rc'), 'day');
      el.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === el || e.target.closest('[data-x]')) el.remove(); });
    }
    // 领了一条：头上的数当场换，小羊往前走
    function taskTopSync() {
      rlSync();
      const old = panel && panel.querySelector('.gzdy.is-task'); if (!old) return;
      DAYP().step(old, taskTop(), reduce());
    }
    function signBtn(s, t, done) {
      if (!done) return '<button type="button" class="gzmp-btn is-pri gzsg-go" data-sign>签到<i>' + COIN + '+' + fmt(vpShow(signAmt(s.streak + 1))) + '</i></button>';
      if (AD && s.adDay !== t && !x2Days(s).has(t)) return '<button type="button" class="gzmp-btn gzsg-go" data-ad>' + PLAY + '看广告领双倍签到奖励</button>'   /* 用字 2026-12-23 用户定 */;
      return '<div class="gzsg-go is-done">' + CHECK + '今日已签到</div>';
    }
    const signFt = (h) => '<div class="gzsg-ft' + (/^<button/.test(h) ? ' is-pin' : '') + '">' + h + '</div>';   // 还能点的键一直停在屏幕底下；「今日已签到」不用
    function signB(s, sm) {
      const t = today(), done = signedOn(s, t), PG = SPLIT && SIGNC;
      // 七格显示「这一周」：连签过了 7 天，格子换成第 8–14 天，依此类推（原版 streak 不会超过 7，base 恒为 0）
      const base = Math.floor(Math.max(0, done ? s.streak - 1 : s.streak) / 7) * 7;
      const cells = SIGN.map((n0, i) => {
        const k = base + i, n = signAmt(k + 1);
        const st = k < s.streak ? 'is-got' : (!done && k === s.streak ? 'is-today' : '');
        return '<button type="button" class="gzme-day ' + st + (i === 6 ? ' is-big' : '') + '"' + (st === 'is-today' ? ' data-sign' : ' tabindex="-1"') + ' aria-label="第 ' + (i + 1) + ' 天 ' + n + '">' +
          (st === 'is-got' ? '<span class="ok">' + CHECK + '</span>' : COIN) + '<span class="n">' + n + '</span></button>';
      }).join('');
      // 近四周：28 格 = 28 天（最右今天），签过的那天涂黑（照百变小咪）
      const ck = new Set(s.led.filter((x) => x.why === '签到').map((x) => dayOf(x.t)));
      if (done) ck.add(t);
      let act = '', actCls = 'gzmp-act';
      if (SIGNC) {
        // 月历格里写奖励：签过 = 黑底 + 当天拿的数；今天没签 = 红框可点；最近 7 天漏签 = 补签；往后 = 照连签推算的数（淡）
        const set = signedDays(s), m = streakMap(set, t), freeMk = !AD && s.mkw !== weekOf(t), first = set.size ? Math.min(...set) : t;
        const paid = AD ? paidOn(s) : null, dbl = AD ? x2Days(s) : null, mkUsed = AD && !mkLeftN(s);   // 今天的补签次数用完了
        const nd = new Date(), d1 = t - (nd.getDate() - 1), nDays = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
        const lead = (new Date(nd.getFullYear(), nd.getMonth(), 1).getDay() + 6) % 7, base = done ? s.streak : s.streak + 1;
        actCls += ' is-cal is-rw' + SQ + (VIPB() ? ' is-vip' : '');
        const vpp = VIPB() ? vpPaid(s) : null;
        // 哪天能开宝箱不标在月历上（2026-12-25 用户：到了那天领就好），只在上面那条路的尽头
        act = '<b class="mo">' + (nd.getMonth() + 1) + ' 月</b>' + '一二三四五六日'.split('').map((w) => '<em>' + w + '</em>').join('');
        // 上个月末还在可补那 7 天里的，画在 1 号前面的空格里（以前月初没地方补，2026-12-22 边界排查）；漏签的日子连空格都够不着（1 号是周一……）就多画一行
        const lo = Math.max(first, t - 7), mkd = new Set(s.led.filter((x) => x.why === '补签').map(dOf));
        let pre = lead; for (let d = lo; d < d1 - lead; d++) if (!set.has(d) || mkd.has(d)) pre = lead + 7;
        for (let k = -pre; k < nDays; k++) {
          const d = d1 + k;
          if (k < 0 && d < lo) { act += '<i class="pad"></i>'; continue; }
          act += dayCell(d).replace(' ', ' data-d="' + d + '" ');
        }
        function dayCell(d) {
          const dt = '<u>' + new Date(d * DAY).getUTCDate() + '</u>';
          if (set.has(d)) { const n = (AD ? paid.get(d) || 0 : signAmt(m.get(d))) + (vpp ? vpp.get(d) || 0 : 0), x2 = AD && dbl.has(d); return '<i class="ck' + (d === t ? ' now' : '') + (n >= 1500 ? ' big' : '') + '">' + dt + '<b>' + COIN + '<span class="v">' + n + '</span></b>' + (x2 ? '<sup class="x2">×2</sup>' : '') + '</i>'; }
          // 今天没签：不写「签到」两个字，只靠红框 + 淡红底提示能点（2026-12-11 用户）
          if (d === t) { const n = vpShow(signAmt(base)); return '<button type="button" class="now tdy' + (n >= 1500 ? ' big' : '') + '" data-sign aria-label="签到 ' + n + '">' + dt + '<b>' + COIN + n + '</b></button>'; }
          if (d > t) { const n0 = signAmt(base + d - t), n = WK && dayAt(vipEnd()) < d ? n0 : vpShow(n0); return '<i class="fu' + (n >= 1500 ? ' big' : '') + '">' + dt + '<b>' + COIN + n + '</b></i>'; }
          if (d >= t - (mkUsed ? 6 : 7) && d >= first) return '<button type="button" class="mk' + (mkUsed ? ' off' : '') + '" data-mk="' + d + '">' + dt + '<s>' + (mkUsed ? '明天补' : freeMk || VIP() ? '补签' : PLAY + '补签') + '</s></button>';
          return '<i class="miss">' + dt + '</i>';
        }
      } else if (CAL === 'b') {
        // ?gzcal=b：照真实月历，一行一周（周一开头），格里写日期；签过涂黑、今天红框、没到的日子淡
        const nd = new Date(), d1 = t - (nd.getDate() - 1), nDays = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
        const lead = (new Date(nd.getFullYear(), nd.getMonth(), 1).getDay() + 6) % 7;
        actCls += ' is-cal';
        act = '<b class="mo">' + (nd.getMonth() + 1) + ' 月</b>' + '一二三四五六日'.split('').map((w) => '<em>' + w + '</em>').join('');
        for (let k = 0; k < lead; k++) act += '<i class="pad"></i>';
        for (let k = 0; k < nDays; k++) { const d = d1 + k; act += '<i class="' + (ck.has(d) ? 'ck' : '') + (d === t ? ' now' : d > t ? ' fu' : '') + '">' + (k + 1) + '</i>'; }
      } else {
        for (let i = 27; i >= 0; i--) act += '<i class="' + (ck.has(t - i) ? 'ck' : '') + (i === 0 ? ' now' : '') + '"></i>';
      }
      const ts = taskState(sm), rows = tasksToday();
      const tkRow = ([k, name, n]) => {
        const got = s.tasks && s.tasks[k] === t, [have, need] = ts[k] || [0, 1], ready = !got && have >= need, D = PG && DAYP();
        // 任务条（2026-12-08 用户：条比方块明确）：名字 + 奖励 + 进度细条，右边 去完成 / 领取 / 勾
        if (D) return '<div class="gzmp-tk' + (got ? ' is-got' : ready ? ' is-ready' : '') + '"' + tkOrd(k, got ? 3 : ready ? 0 : 1) + '><span class="nm">' + D.ic(k) + '<span class="t">' + name + '</span><b' + (VIPB() ? ' class="is-vip"' : '') + '>' + COIN + '+' + fmt(vpTk(n)) + '</b>' + (need > 1 && !got ? '<span class="pr">' + D.bar(have, need) + '</span>' : '') + '</span>' +
          (got ? '<em>已领取</em>' : ready ? '<button type="button" data-task="' + k + '">领取</button>' : '<button type="button" class="go" data-go' + (/^t[mw]\d/.test(k) ? '="team"' : '') + '>去完成</button>') + '</div>';
        return '<div class="gzmp-tk' + (got ? ' is-got' : ready ? ' is-ready' : '') + '"><span class="nm"><i class="ti">' + (TK_IC[k] || '') + '</i>' + name + (TASK && need > 1 && have > 0 && have < need ? '<small class="pg">（' + have + '/' + need + '）</small>' : '') + '<b' + (VIPB() ? ' class="is-vip"' : '') + '>' + COIN + '+' + (VIPB() ? n + vpAdd(n, vpR().tk) : n) + '</b>' +   // 每条右边不再标 ×倍率，统一标在「今日任务」标题旁（2026-12-22 用户）
          (!TASK && need > 1 ? '<small>' + Math.min(have, need) + ' / ' + need + '</small>' : '') + '</span>' +
          (got ? '<em>已领取</em>' : ready ? '<button type="button" data-task="' + k + '">领取</button>' : '<button type="button" class="go" data-go>去完成</button>') + '</div>';
      };
      let tasks = rows.map(tkRow).join('') + (AD ? adtRow(s) : ''), tabs = '';   // 看视频领松露放最底下（2026-12-12 用户）
      if (TASK) {
        const ready = (g) => rows.filter((x) => x[3] === g && !(s.tasks && s.tasks[x[0]] === t) && (ts[x[0]] || [0, 1])[0] >= (ts[x[0]] || [0, 1])[1]).length;
        // 没选过：哪栏有可领就先看哪栏，都没有看「对局」
        const rl = TKS && AD && ADP && RELIEF, rlOk = rlFree(s);
        const TABS = rl ? TK_TABS.concat([['a', '福利']]) : TK_TABS, cnt = (g) => (g === 'a' ? rlOk : ready(g));
        const left = (g) => g === 'a' || rows.some((x) => x[3] === g && !(s.tasks && s.tasks[x[0]] === t));
        const cur = tkTab || (TABS.find(([g]) => cnt(g)) || (TKS && TABS.find(([g]) => left(g))) || TABS[0])[0];   // 排好序的（TKS）：都没有可领就看还有没做完的那栏
        if (TKS) tkTab = cur;
        tabs = '<span class="gzmp-tktabs" role="tablist">' + TABS.map(([g, nm]) => { const r = cnt(g);
          return '<button type="button" role="tab" data-tktab="' + g + '" aria-selected="' + (g === cur) + '"' + (g === cur ? ' class="on"' : '') + '>' + nm + (r ? '<i>' + r + '</i>' : '') + '</button>'; }).join('') + '</span>';
        tasks = TK_TABS.map(([g]) => '<div class="gzmp-tkpane"' + (g === cur ? '' : ' hidden') + ' data-tkpane="' + g + '">' + rows.filter((x) => x[3] === g).map(tkRow).join('') + (AD && !ADP && g === 'n' ? adtRow(s) : '') + '</div>').join('') + (AD && ADP ? '<div class="gzmp-tkpane" data-tkpane="a"' + (cur === 'a' ? '' : ' hidden') + '>' + adtRow(s) + rlRow(s) + '</div>' : '');
      }
      const adBtn = AD && SIGNC && done && s.adDay !== t && !x2Days(s).has(t) ? '<button type="button" class="gzmp-ad gzmp-ad2" data-ad aria-label="看广告再领一份">' + PLAY + '×2</button>' : '';
      if (TKS) tabs = '<div class="gztk-bar">' + tabs + '</div>';
      return '<div class="gzmp-card gzmp-sign">' + (PG ? signTop(s, t, done) : '') + '<div class="gzmp-h' + (PG ? ' gzsg-h' : '') + '">签到' + (VIPB() ? '<i class="gzvp-hx">会员 ×' + vpR().sg + '</i>' : '') + '<span class="gzmp-hr"><small>' + (LADDER ? '第 ' + s.streak + ' 天' : '连签 ' + s.streak + ' 天') + '</small>' + adBtn + '</span></div>' + (SIGNC ? '' : '<div class="gzme-days">' + cells + '</div>') +
        '<div class="' + actCls + '" aria-label="' + (CAL === 'b' ? '本月签到' : '近四周签到') + '">' + act + '</div>' + (PG ? signFt(signBtn(s, t, done)) : '') +
        (SIGNC ? ''   // 2026-12-11 用户：日历底下不要说明文字
          : LADDER ? '<p class="gzmp-rule">连签越久给得越多：第 8 天起每天 800，逢 7 天再给 1500；断一天退 3 天，不清零</p>' : '') +
        '<div class="gzmp-h gzmp-h2">今日任务' + (VIPB() ? '<i class="gzvp-hx gzvp-tkx">会员 ×' + vpR().tk + '</i>' : '') + (TKS ? '' : tabs) + '</div>' + (TKS ? tabs : '') + '<div class="gzmp-tks">' + tasks + '</div>' + '</div>';
    }
    // 流水：老到新算每笔之后的余额；入场 → 各局 → 名次奖合成「一盘」
    const GAME_RE = /场入场|场第 \d+ 局|^名次奖$|^当猪$|^组队(获胜|落败|打平)$/;
    function ledItemsB(s) {
      const tot = s.led.reduce((a, x) => a + x.n, 0);
      let bal = s.coins - tot, open = null;
      const items = [], bals = [];
      s.led.slice().sort((a, b) => a.t - b.t).forEach((x) => {
        bal += x.n; bals.push(bal);
        if (/场入场/.test(x.why)) { open = { game: true, parts: [x], name: x.why.replace('入场', ''), rounds: 0, end: false, t: x.t }; items.push(open); return; }
        if (open && GAME_RE.test(x.why)) {
          open.parts.push(x); open.t = x.t;
          if (/场第/.test(x.why)) open.rounds++;
          else { open.end = x.why; open = null; }
          return;
        }
        if (GAME_RE.test(x.why)) { items.push({ game: true, parts: [x], name: x.why.replace(/第 \d+ 局/, ''), rounds: /场第/.test(x.why) ? 1 : 0, end: /场第/.test(x.why) ? false : x.why, t: x.t, loose: true }); return; }
        items.push({ game: false, parts: [x], t: x.t });
      });
      items.forEach((it) => { it.n = it.parts.reduce((a, x) => a + x.n, 0); });
      return { items: items.reverse(), bals };
    }
    function sparkB(bals) {
      const pts = bals.slice(-60);
      if (pts.length < 2) return '';
      const W = 120, Hh = 28, pad = 3, max = Math.max(...pts), min = Math.min(...pts);
      const X = (i) => pad + (i / (pts.length - 1)) * (W - pad * 2), Y = (v) => pad + (Hh - pad * 2) - ((v - min) / (max - min || 1)) * (Hh - pad * 2);
      const d = pts.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
      // 末尾的红点单独放（线是拉伸的，圆点跟着拉会变扁）
      return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' +
        '<i class="dot" style="top:' + (Y(pts[pts.length - 1]) / Hh * 100).toFixed(1) + '%;left:' + (X(pts.length - 1) / W * 100).toFixed(1) + '%"></i>';
    }
    let ledF = 'all', ledShow = 20, ledOpen = false;
    const sgn = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
    const LED_IC = {
      game: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="9" height="13" rx="1.6" transform="rotate(-10 8.5 11.5)" fill="#fffdf8" stroke="#1d1b18" stroke-width="1.6"/><rect x="11" y="5" width="9" height="13" rx="1.6" transform="rotate(8 15.5 11.5)" fill="#2f4a6d" stroke="#1d1b18" stroke-width="1.6"/></svg>',
      cal: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="M9 14.5l2 2 4-4"/></svg>',
      gift: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#1d1b18" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-5-6-2s4 2 6 2c2 0 6 1 6-2s-4-2-6 2"/></svg>',
    };
    function ledListB(s) {
      const { items } = ledItemsB(s), list = items.filter((it) => ledF === 'all' || (ledF === 'game') === it.game);
      const days = new Map();
      list.forEach((it) => { const k = dayOf(it.t); days.set(k, (days.get(k) || 0) + it.n); });
      const dt = (k) => { const t = today(); if (k === t) return '今天'; if (k === t - 1) return '昨天'; const d = new Date(k * DAY); return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; };
      let out = '', cur = null;
      list.slice(0, ledShow).forEach((it) => {
        const k = dayOf(it.t);
        if (k !== cur) { if (cur != null) out += '</ul>'; cur = k; const n = days.get(k); out += '<div class="gzmp-lday">' + dt(k) + '<b class="' + (n > 0 ? 'up' : n < 0 ? 'dn' : '') + '">' + sgn(n) + '</b></div><ul class="gzmp-led2">'; }
        const cls = it.n > 0 ? 'up' : it.n < 0 ? 'dn' : '';
        if (it.game) {
          const plan = +((it.name.match(/(\d+) 局/) || [])[1] || 0);
          const sub = it.loose ? '' : !it.end ? '打了 ' + it.rounds + ' 局 · 没打完' : plan && it.rounds < plan ? '打了 ' + it.rounds + ' 局 · 提前结束' : '打完';
          const parts = it.parts.map((x) => '<span><em>' + esc(x.why.replace(/^.*场入场.*$/, '入场').replace(/^.*场(第 \d+ 局)$/, '$1')) + '</em><b>' + sgn(x.n) + '</b></span>').join('');
          out += '<li class="g" data-lg><span class="ic">' + LED_IC.game + '</span><span class="nm">' + esc(it.name) + (sub ? '<small>' + sub + '</small>' : '') + '</span><b class="' + cls + '">' + sgn(it.n) + '</b>' + (it.parts.length > 1 ? '<div class="parts">' + parts + '</div>' : '') + '</li>';
        } else {
          const x = it.parts[0];
          out += '<li><span class="ic">' + (/签到/.test(x.why) ? LED_IC.cal : LED_IC.gift) + '</span><span class="nm">' + esc(x.why) + '</span><b class="' + cls + '">' + sgn(x.n) + '</b></li>';
        }
      });
      if (cur != null) out += '</ul>';
      if (!list.length) out = '<div class="gzmp-lempty">' + (ledF === 'game' ? '还没有对局' : ledF === 'perk' ? '还没有福利' : '还没有流水') + '</div>';
      const chip = (k, t) => '<button type="button" data-lf="' + k + '"' + (ledF === k ? ' class="on"' : '') + '>' + t + '</button>';
      return '<div class="gzmp-lf">' + chip('all', '全部') + chip('game', '对局') + chip('perk', '福利') + '</div>' + out +
        (list.length > ledShow ? '<button type="button" class="gzmp-lmore" data-lmore>更多</button>' : '');
    }
    /* 流水新版：每次 write() 之后（同一拍里写几笔只画一次）重画摘要卡和整页，不管钱是从哪儿进出的——
     * 以前只有签到 / 任务 / 兑换自己记得叫 relLed，在档案里买东西、发勋章、绑邮箱这些都不刷新 */
    const LG = LEDV ? root.GongzhuLedger.create({
      stopFly: () => stopFly(), read, COIN, fmt, esc, back: ICONS.back, chev: ICONS.chev, panel: () => panel, external: () => refresh(),
      raw: () => { try { return localStorage.getItem(KEY); } catch (_) { return null; } },
      // 不是自己飞金币的进出（绑邮箱发的、别的模块扣的）：余额数字也要跟上。金币在飞、弹窗开着、在商店里时先不动，免得抢了动画
      settle: () => {
        if (!panel || flights.size || document.querySelector('.gzmp-mask, .gzsh-shop')) return;
        const v = fmt(read().coins);
        panel.querySelectorAll('[data-coins]').forEach((n) => { if (n.textContent !== v) n.textContent = v; });
      },
    }) : null;
    let ledDue = false;
    if (LG) onWrite = () => { if (ledDue || !panel) return; ledDue = true; Promise.resolve().then(() => { ledDue = false; if (panel) LG.sync(); }); };
    function ledB(s) {
      if (LG) return SPLIT ? '' : LG.card();   // 签到、任务各自一页以后，这张卡从来不露面（流水自己有整页），不用白画一遍
      if (!s.led.length) return '';
      return '<details class="gzmp-card gzmp-ledb"' + (ledOpen ? ' open' : '') + '><summary><span>流水</span><span class="sp">' + sparkB(ledItemsB(s).bals) + '</span>' + ICONS.chev + '</summary><div data-led>' + ledListB(s) + '</div></details>';
    }
    // 点勋章：小卡——大图（带朝下一档的进度圈）、名字、怎么拿；铜银金三格；进度数
    function medalCard(sid) {
      const x = MD() && MD().state(summary()).find((y) => y.sid === sid);
      if (!x) return;
      const cur = x.tier ? x.tiers[x.tier - 1] : null, nx = x.tier < 3 ? x.tiers[x.tier] : null;
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzmp-bm';
      const lad = x.tiers.map((t, i) => '<div class="' + (t.got ? 'got' : i === x.tier ? 'now' : '') + '">' + MD().svg(x.sid, t.got ? i + 1 : 0) + '<span>' + esc(t.name) + '</span><i>' + (t.got && !MDR ? CHECK : esc(t.how)) + '</i>' + (MDR && MD().REWARD ? '<em class="gzmd-rw">' + COIN + '+' + fmt(MD().REWARD[i]) + '</em>' : '') + '</div>').join('');
      m.innerHTML = '<div class="gzmp-bcard" role="dialog" aria-label="' + esc((cur || x.tiers[0]).name) + '"><div class="big">' + medalOf(x, true) + '</div><h3>' + esc((cur || x.tiers[0]).name) + '</h3>' +
        '<div class="how">' + esc((cur || nx).how) + '</div><div class="lad">' + lad + '</div>' +
        (nx && x.goal > 1 ? '<div class="pg"><i style="width:' + Math.round(x.k * 100) + '%"></i></div><div class="pn">' + fmt(Math.min(x.prog, x.goal)) + ' / ' + fmt(x.goal) + '</div>' : '') + '</div>';
      m.addEventListener('click', (e) => { e.stopPropagation(); m.remove(); });
      panel.appendChild(m);
      const card = m.firstChild;
      card.animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
    }
    // 切栏 / 领完一条后：亮当前那栏、两栏的红数字按还剩几条可领重写
    function tkTabSync(card) {
      if (!card) return;
      card.querySelectorAll('[data-tkpane]').forEach((p) => { p.hidden = tkCat(p.dataset.tkpane) !== tkTab; });
      card.querySelectorAll('[data-tktab]').forEach((b) => {
        const on = b.dataset.tktab === tkTab, n = card.querySelectorAll('[data-tkpane="' + b.dataset.tktab + '"] .is-ready').length;   // 救济粮能白领时那条也带 is-ready（TKS）
        b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
        const i = b.querySelector('i'); if (n) { if (i) i.textContent = n; else b.insertAdjacentHTML('beforeend', '<i>' + n + '</i>'); } else if (i) i.remove();
      });
    }
    // 点了另一栏：先把那栏里领过的沉下去再给他看，左右滑进来
    function tkPick(g, card) {
      g = tkCat(g);
      if (!TKS || g === tkTab) { tkTab = g; tkTabSync(card); return; }
      const ks = [...card.querySelectorAll('[data-tktab]')].map((b) => b.dataset.tktab), back = ks.indexOf(g) < ks.indexOf(tkTab);
      card.querySelectorAll('[data-tkpane]').forEach((p) => { if (tkCat(p.dataset.tkpane) === g) p.querySelectorAll('[data-tk]').forEach((r) => { const k = r.dataset.tk; tkAt.m[k] = tkAt.now[k]; r.style.order = tkNo(k); }); });
      tkTab = g; tkTabSync(card);
      const p = card.querySelector('[data-tkpane="' + g + '"]');
      if (p && !reduce()) p.animate([{ opacity: 0, transform: 'translateX(' + (back ? -18 : 18) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,.8,.4,1)' });
    }
    // 玩家点了领取 / 签到：真存进去了才接着演；没存上就说一声、把这一页画回账上真实的样子（2026-12-22 边界排查）
    const full = () => { if (root.GZ_NOTICE) root.GZ_NOTICE({ kind: 'say', title: '未能保存', note: '手机空间不足' }); };
    function keep(s) { if (write(s)) return true; full(); refresh(); return false; }
    /* 假广告（?gzad=b，2026-12-12 用户：还没接真广告，机制先上线；点了就调皮地弹「广告位招租」，能直接关掉、照样给）。
     * 接口照微信激励视频：rewarded(slot) → Promise<看完没有>；以后接真广告只换这里。
     * 画面照暂停页那只猪的路数：猪趴在招租牌后面，牌子轻轻晃、猪探头一起一伏、旁边小星星闪；点猪它瞪你一眼 */
    function adArt() {
      if (pig2()) return pig2().ad();
      const head = (mood) => (A.pigHead ? A.pigHead(mood) : '');
      const star = (x, y, r, i) => '<path class="gzad-star" style="--i:' + i + '" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="#e9c66e"/>';
      const hoof = (x) => '<g transform="translate(' + x + ' 109)"><ellipse cx="0" cy="0" rx="11" ry="8" fill="#ee9cad"/><path d="M-11 1a11 8 0 0 0 22 0Z" fill="#c96a80"/><path d="M0 1v7" stroke="#a9546a" stroke-width="1.4" stroke-linecap="round"/></g>';
      return '<svg viewBox="0 0 220 210" aria-hidden="true">' +
        '<ellipse cx="110" cy="200" rx="78" ry="7" fill="#1d1b18" opacity=".1"/>' +
        '<g class="gzad-head"><g transform="translate(44 4) scale(.94)"><g class="gzad-calm">' + head('happy') + '</g><g class="gzad-mad">' + head('awake') + '</g></g></g>' +
        '<g class="gzad-board"><rect x="20" y="106" width="180" height="86" rx="14" fill="#fffdf8" stroke="#1d1b18" stroke-width="3"/>' +
        '<rect x="28" y="114" width="164" height="70" rx="9" fill="none" stroke="#b4392c" stroke-width="1.6" stroke-dasharray="5 4"/>' +
        '<text x="110" y="155" text-anchor="middle" font-family="GZ Serif, serif" font-weight="700" font-size="27" fill="#1d1b18" letter-spacing="2">广告位招租</text>' +
        '<text x="110" y="175" text-anchor="middle" font-family="GZ Serif, serif" font-size="12" fill="#8a6a35" letter-spacing="1">有意者请找猪老板</text>' +
        hoof(64) + hoof(156) + '</g>' +
        star(26, 40, 9, 0) + star(196, 30, 7, 1) + star(204, 74, 5, 2) + star(14, 78, 5, 3) + '</svg>';
    }
    // 弹窗进场：套上公用的样子（一幕景 + 猪高出上沿，gongzhu-pop.js）；套不上（老图）就照旧弹一下
    function popIn(card, sky, o) {
      if (!root.GZPop.dress(card, sky, o)) card.animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.3,.8,.4,1)' });
    }
    function rewarded(slot) {
      return new Promise((resolve) => {
        trk('ad', { s: slot });
        const m = document.createElement('div');
        m.className = 'gzmp-mask gzad';
        m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="广告"><span class="gzad-tag">广告</span>' +
          '<button type="button" class="gzad-art" aria-label="逗逗猪">' + adArt() + '</button>' +
          '<div class="gzmp-ra"><button type="button" class="gzmp-btn is-pri" data-adx>关闭</button></div></div>';
        document.body.appendChild(m);
        popIn(m.querySelector('.gzmp-rc'), 'day', { w: 236 });
        const art = m.querySelector('.gzad-art');
        let back = 0;
        m.addEventListener('click', (e) => {
          e.stopPropagation();
          if (e.target.closest('.gzad-art')) {
            art.classList.add('is-mad'); const Au = root.GongzhuAudio; if (Au) Au.sfx('pig');
            clearTimeout(back); back = setTimeout(() => art.classList.remove('is-mad'), 1400); return;
          }
          if (e.target.closest('[data-adx]')) { m.remove(); resolve(true); }   // 还没有真广告：关掉就算看完
        });
      });
    }
    // ?gzad=b「看视频领松露」：每天 ADT_N 次，不算进标签上的红数字（红数字只数能免费领的）
    /* 2026-12-24 用户点「上线」，已默认（?gzadp=0 回旧）。用户：「看广告领取猪币」不该混在对局里、改叫「看广告」；单独一条又嫌单调，和「账号」合成一栏）：
     * 任务页第三栏「福利」= 看广告领猪币 + 救济粮 + 账号三条（没做完时，gongzhu-id-pv.js）。都不算在 10 条任务里。
     * 救济粮就是输光时弹的那份，规则不变（余额不到 3,000，一天 3 次，第一次免费），账号三条做完以后这一栏也不会只剩一条 */
    const ADP = SPLIT && TASK && !/[?&]gzadp=0/.test(location.search), ADT_NM = ADP ? '看广告领猪币' : '看视频领猪币';
    // ?gzadt=b（2026-12-17 用户）：没看完一直写（a/3），按钮写「观看」
    const ADT2 = (() => { try { if (/[?&]gzadt=0/.test(location.search)) { localStorage.removeItem('gzadt.pv'); return false; } if (/[?&]gzadt=b/.test(location.search)) localStorage.setItem('gzadt.pv', 'b'); return localStorage.getItem('gzadt.pv') === 'b'; } catch (_) { return false; } })();
    const vpTk = (n) => (VIPB() ? n + vpAdd(n, vpR().tk) : n);
    function adtRow(s) {
      const a = s.adt && s.adt.d === today() ? s.adt.n | 0 : 0, done = a >= ADT_N, D = DAYP();
      if (D) return '<div class="gzmp-tk gzmp-adt' + (done ? ' is-got' : '') + '"' + tkOrd('ad', done ? 3 : 1) + '><span class="nm">' + D.ic('ad') + '<span class="t">' + ADT_NM + '</span><b' + (VIPB() ? ' class="is-vip"' : '') + '>' + COIN + '+' + fmt(vpTk(ADT_AMT)) + '</b>' + (done ? '' : '<span class="pr">' + D.bar(a, ADT_N) + '</span>') + '</span>' +
        (done ? '<em>已领取</em>' : '<button type="button" class="is-watch" data-adt>' + PLAY + (ADP ? '看广告' : '领取') + '</button>') + '</div>';   // 2026-12-24 用户：▶ 后面写「看广告」，不写「领取」
      return '<div class="gzmp-tk gzmp-adt' + (done ? ' is-got' : '') + '"><span class="nm"><i class="ti">' + TK_AD + '</i>' + ADT_NM + ((ADT2 || a > 0) && !done ? '<small class="pg">（' + a + '/' + ADT_N + '）</small>' : '') + '<b' + (VIPB() ? ' class="is-vip"' : '') + '>' + COIN + '+' + (VIPB() ? ADT_AMT + vpAdd(ADT_AMT, vpR().tk) : ADT_AMT) + '</b>' + '</span>' +   // 2026-12-14 用户：看视频领也乘任务倍率
        (done ? '<em>已领取</em>' : '<button type="button" class="is-watch' + (ADT2 ? ' go' : '') + '" data-adt>' + PLAY + (ADT2 ? '观看' : '领取') + '</button>') + '</div>';
    }
    function rlRow(s) {
      const D = DAYP(); if (!D || !RELIEF) return '';
      const r = reliefInfo(s), can = r.need && r.left > 0;
      return '<div class="gzmp-tk gzmp-rl' + (r.left ? TKS && can && !r.ad ? ' is-ready' : '' : ' is-got') + '"' + tkOrd('rl', !r.left ? 3 : !can ? 2 : r.ad ? 1 : 0) + '><span class="nm">' + D.ic('rl') + '<span class="t">救济粮' + (r.left ? '<small>低于 ' + fmt(RL_UNDER) + ' 可领</small>' : '') + '</span><b>' + COIN + '+' + fmt(r.amt) + '</b>' + (r.left ? '<span class="pr">' + D.bar(3 - r.left, 3) + '</span>' : '') + '</span>' +   // 2026-12-24 用户：也写进度；条件放名字后面
        (can ? '<button type="button" class="' + (r.ad ? 'is-watch' : '') + '" data-rlget>' + (r.ad ? PLAY + '看广告' : '领取') + '</button>' : '<em>' + (r.left ? '领取' : '已领取') + '</em>') + '</div>';
    }
    // 余额变了（领任务、花钱）：救济粮够不够格跟着变
    function rlSync(s) { const old = panel && panel.querySelector('.gzmp-rl'); if (!old) return null; const box = document.createElement('div'); box.innerHTML = rlRow(s || read()); const nw = box.firstElementChild; if (!nw) return null; old.replaceWith(nw); return nw; }
    function claimRl() {
      const go = () => {
        const from = read().coins, amt = claimRelief();
        if (amt < 0) { full(); return; }
        const s = read(), nw = rlSync(s);
        if (!amt || !nw) return;
        if (TKS) tkTabSync(nw.closest('.gzmp-sign'));   // 「福利」上的红数字跟着撤
        flyCoins(nw.querySelector('button, em'), balTarget(), from, s.coins);
        relLed();
      };
      if (reliefInfo(read()).ad) rewarded('relief').then((ok) => { if (ok) go(); }); else go();   // 照存档看要不要看广告，别认键上的类名：类名一改就成了三次都白领（2026-12-26 刁钻测试第二十二轮）
    }
    function claimAdt(btn) {
      rewarded('task').then((ok) => {
        if (!ok) return;
        const s = read(), t = today();
        if (!s.adt || s.adt.d !== t) s.adt = { d: t, n: 0 };
        if (s.adt.n >= ADT_N) return;
        s.adt.n++; s.coins += ADT_AMT;
        s.led.push({ t: Date.now(), why: '看视频', n: ADT_AMT });
        const vb = VIPB() ? vpAdd(ADT_AMT, vpR().tk) : 0;
        if (vb) { s.coins += vb; s.led.push({ t: Date.now() + 1, why: '会员加成', n: vb, k: 'tk' }); }
        if (!keep(s)) return;
        if (vb) vpNote('tk', vb);
        ledTrk(s, '看视频', ADT_AMT); if (vb) ledTrk(s, '会员加成', vb);
        const old = btn.closest('.gzmp-adt'); if (!old) return;
        const box = document.createElement('div'); box.innerHTML = adtRow(s);
        const nw = box.firstElementChild; old.replaceWith(nw); taskTopSync();
        flyCoins(nw.querySelector('button, em'), balTarget(), s.coins - ADT_AMT - vb, s.coins);
        relLed();
      });
    }
    function claimTask(btn) {
      const s = read(), k = btn.dataset.task, row = tasksToday().find((x) => x[0] === k);
      if (!row) return;
      s.tasks = s.tasks || {};
      const [have, need] = taskState(summary())[k] || [0, 1];
      if (s.tasks[k] === today() || have < need) { refresh(); return; }   // 页面是昨天画的、过了零点才点（或另一个标签页领过了）：今天没达成，不发，重画成今天的
      s.tasks[k] = today(); s.coins += row[2];
      s.led.push({ t: Date.now(), why: row[1], n: row[2] });
      const vb = VIPB() ? vpAdd(row[2], vpR().tk) : 0;
      if (vb) { s.coins += vb; s.led.push({ t: Date.now() + 1, why: '会员加成', n: vb, k: 'tk' }); }
      if (!keep(s)) return;
      if (vb) vpNote('tk', vb);
      ledTrk(s, row[1], row[2]); if (vb) ledTrk(s, '会员加成', vb);
      const rowEl = btn.closest('.gzmp-tk');
      rowEl.classList.remove('is-ready'); rowEl.classList.add('is-got');
      const em = document.createElement('em'); em.textContent = '已领取'; btn.replaceWith(em); taskTopSync();
      const pr = rowEl.querySelector('.pr'); if (pr) pr.remove();
      tkAt.now[k] = 3;
      flyCoins(em, balTarget(), s.coins - row[2] - vb, s.coins);
      relLed();
      if (TASK) { const pane = rowEl.closest('[data-tkpane]'); if (pane) { tkTab = pane.dataset.tkpane; tkTabSync(rowEl.closest('.gzmp-sign')); } }
    }

    function bodyHtml() {
      const p = A.profile(), s = read(), sm = summary();
      if (ME_B) return '<div class="gzmp-in">' + taskTop() + heroB(p, s, sm) + signB(s, sm) + wallB(sm) + ledB(s) + '</div>';
      return '<div class="gzmp-in">' + heroHtml(p, s, sm) + signHtml(s) + wallHtml(sm) + recHtml(sm) + ledHtml(s) + '</div>';
    }
    const edit = () => { A.editProfile(); if (panel) watchEdit(); };   // 名字和头像：菜单里点头像，或登录后引导改名（gongzhu-acct-pv.js）
    // 从商店 / 会员中心的「猪币不够了」过来（poor）：盖在那一页上面，点返回回到那一页（over.back）；「去完成」是回主页面打牌，底下那页一起收掉（over.leave）
    let over = null;
    function open(v, o) {
      over = o || (panel ? over : null);
      if (panel) panel.remove();
      if (TKS) { tkAt.d = 0; tkTab = ''; }   // 重新打开：次序和先看哪栏都重新定
      panel = document.createElement('section');
      // ?gztk=a|b|c（2026-12-08 预览）：任务和签到之间改实线，任务之间 a 浅色细实线 / b 浅底圆角条 / c 小图标打头不画线
      // 2026-12-08 用户选甲，设为默认；?gztk=0 回全虚线，b / c 仍可看
      const TK = QS.get('gztk') === '0' ? '' : ' tk-a';   // 2026-12-15 落选的 b / c 已删
      panel.className = 'gzmp' + (ME_B ? ' is-b' + (TOP_MENU ? ' is-tmenu' : '') + TK + (POL ? ' is-pol' : '') + (TKS ? ' is-tks' : '') : '');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', '我的');
      const pf = A.profile();
      const who = ME_B ? (TOP_MENU ? '<span class="gzmp-who is-menu" aria-hidden="true">主页面</span>' : '<span class="gzmp-who" aria-hidden="true"><i>' + (pf.avatar ? A.face(pf.avatar) : '我') + '</i><span>' + esc(pf.nick) + '</span></span>') : '';
      // ?gzpol=b：顶栏一进来就是「主菜单」（返回键旁边，点返回 = 回主菜单），上滑也不换
      panel.innerHTML = '<div class="gzmp-top"><button type="button" class="gzmp-x" data-close aria-label="返回主页面">' + ICONS.back + '</button><h2>' + (POL && ME_B ? '主页面' : '我的') + '</h2>' + (POL && ME_B ? '' : who) +
        '<span class="gzmp-mini"' + (SPLIT ? LED_AT : ' aria-hidden="true"') + '>' + COIN + '<b data-coins>' + fmt(read().coins) + '</b></span>' +
        '<button type="button" class="gzmp-redeem" data-redeem>' + ICONS.ticket + '兑换</button></div><div class="gzmp-body">' + bodyHtml() + '</div>';
      if (SPLIT) { let v0 = v; if (!v0 && performance.now() < 20000) try { v0 = sessionStorage.getItem(VIEW); } catch (_) { /* */ } setView(VIEWS[v0] ? v0 : 'task'); }   // 没说开哪页的（猪币不够去签到、绑完邮箱回来…）都是冲着任务来的
      if (over) panel.style.zIndex = 91;   // 商店、会员中心在 90 层，飞的猪币在 92 层
      document.body.appendChild(panel);
      if (LG) LG.mount();
      seeToday();
      panel.addEventListener('click', onClick);
      panel.querySelector('.gzmp-body').addEventListener('scroll', hidePop, { passive: true });
      watchBal();
      if (document.hidden || /[?&]still=1/.test(location.search) || reduce()) { panel.style.transition = 'none'; panel.classList.add('is-on'); }
      else requestAnimationFrame(() => requestAnimationFrame(() => panel && panel.classList.add('is-on')));
    }
    /* 矮屏（微信里的小手机）到了下旬，今天那一格在「签到」键底下、屏幕外面：看不到今天，也看不到能补签的几天，签到的猪币从屏幕外冒出来。
     * 一打开就往下滚到今天那一排刚好露全；本来就看得见的不动（2026-12-26 刁钻测试第二十五轮）
     * 只差一点的先把每格压矮一点、不滚：滚二三十像素，上面「第 7 天」正好被顶栏切掉一半（--chd，格子最矮 37） */
    function seeToday() {
      const now = panel.classList.contains('is-v-sign') && panel.querySelector('.is-cal .now'), ft = panel.querySelector('.gzsg-ft.is-pin'), body = panel.querySelector('.gzmp-body');
      if (!now) return;
      const d = now.getBoundingClientRect().bottom - (ft ? ft.getBoundingClientRect().top + 6 : body.getBoundingClientRect().bottom);
      if (d <= 0) return;
      const rows = new Set([...now.parentElement.querySelectorAll('i:not(.pad), button')].map((x) => x.offsetTop).filter((y) => y <= now.offsetTop)).size, h = Math.floor(now.offsetHeight - d / rows);
      if (h >= 37) panel.style.setProperty('--chd', h + 'px');
      else body.scrollTop += Math.ceil(d);
    }
    function close(go) {
      if (!panel) return;
      const p = panel, o = over; panel = over = null;
      if (o) { if (go === 'go') o.leave(); else o.back(); }
      held = 0; heldRun++;
      stopFly(p);   // 金币还在飞就返回：收掉，主页面的余额直接是真数，不再退回去数
      if (SPLIT) try { sessionStorage.removeItem(VIEW); } catch (_) { /* */ }
      if (LG) LG.close();
      if (io) { io.disconnect(); io = null; }
      hidePop();
      if (CLAIM) paintChip();   // 签了到 / 领了任务：出来时记号跟着撤
      p.classList.remove('is-on');
      setTimeout(() => p.remove(), 340);
    }
    /* 整页点了返回、还在往外滑的三分之一秒（is-on 已经摘了）：页上的键一律不再算数，所有整页共用这一处。
     * 2026-12-26 刁钻测试第五轮：滑走时点「领双倍」报错、主页面余额不动；点「全屏预览」进了预览却没有返回键，只能刷新 */
    document.addEventListener('click', (e) => {
      const p = e.target.closest && e.target.closest('.gzmp');
      if (p && !p.classList.contains('is-on')) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    // 电脑上按 Esc：和商店、战绩那些整页一样，等于点左上角返回。上面还盖着弹窗 / 别的页就不管（2026-12-26 排查：只有签到、任务两页没反应）
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !panel) return;
      const h = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      if (!h || h.closest('.gzmp') !== panel || panel.querySelector('.gzmp-mask, .gz-notice')) return;
      e.stopPropagation();
      if (pop) hidePop(); else panel.querySelector('.gzmp-x').click();
    }, true);
    // 往下滑看不见第一格的积分了：顶栏中间冒出积分小胶囊（照猫咪档案）
    function watchBal() {
      if (io) io.disconnect();
      const bal = panel.querySelector('[data-bal]'), mini = panel.querySelector('.gzmp-mini');
      if (!bal || !('IntersectionObserver' in root)) return;
      io = new IntersectionObserver((es) => { es.forEach((e) => { mini.classList.toggle('on', !e.isIntersecting); if (panel) panel.classList.toggle('is-scr', !e.isIntersecting); }); }, { root: panel.querySelector('.gzmp-body'), threshold: 0.2 });
      io.observe(bal);
    }
    let pop = null;
    function hidePop() { if (pop) { pop.remove(); pop = null; } }
    function showPop(btn, id) {
      hidePop();
      const sm = summary(), b = sm && sm.badges.find((x) => x.id === id);
      if (!b) return;
      pop = document.createElement('div');
      pop.className = 'gzmp-pop';
      pop.innerHTML = '<b>' + esc(b.name) + '</b>' + esc(b.how);
      document.body.appendChild(pop);
      const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
      pop.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
      pop.dataset.for = id;
    }
    function onClick(e) {
      const t = e.target;
      if (t.closest('[data-close]')) { close(); return; }
      if (LG && t.closest('[data-lgopen]')) { LG.open(); return; }
      if (t.closest('[data-edit]')) { A.editProfile(); watchEdit(); return; }
      if (ME_B) {
        const sr = t.closest('[data-ser]');
        if (sr) { medalCard(sr.dataset.ser); return; }
        const lf = t.closest('[data-lf]');
        if (lf) { ledF = lf.dataset.lf; ledShow = 20; const box = panel.querySelector('[data-led]'); if (box) box.innerHTML = ledListB(read()); return; }
        if (t.closest('[data-lmore]')) { ledShow += 20; const box = panel.querySelector('[data-led]'); if (box) box.innerHTML = ledListB(read()); return; }
        const lg = t.closest('[data-lg]');
        if (lg) { lg.classList.toggle('open'); return; }
        const tk = t.closest('[data-task]');
        if (tk) { claimTask(tk); return; }
        const tz = t.closest('[data-tkz]');
        if (tz) { tkzTap(+tz.dataset.tkz); return; }
        if (t.closest('[data-sgz]')) { sgzTap(); return; }
        const at = t.closest('[data-adt]');
        if (at) { claimAdt(at); return; }
        const rg = t.closest('[data-rlget]');
        if (rg) { claimRl(); return; }
        const tb = t.closest('[data-tktab]');
        if (tb) { tkPick(tb.dataset.tktab, tb.closest('.gzmp-sign')); return; }
        if (t.closest('.gzmp-ledb > summary')) { ledOpen = !t.closest('details').open; }
      }
      const bd = t.closest('[data-b]');
      if (bd) { if (pop && pop.dataset.for === bd.dataset.b) hidePop(); else showPop(bd, bd.dataset.b); return; }
      hidePop();
      const d = t.closest('[data-sign]');
      if (d) { sign(d.closest('.gzmp-act') ? d : calCell(today()) || d); return; }   // 月历底下那颗「签到」键 = 点今天那格
      const mk = t.closest('[data-mk]');
      if (mk) { makeUp(mk, +mk.dataset.mk); return; }
      if (t.closest('[data-ad]')) { adDouble(t.closest('[data-ad]')); return; }
      const go = t.closest('[data-go]');
      if (go) { if (go.dataset.go === 'team') root.GongzhuTeam.pick(true); close('go'); return; }   // 组队那两条：回到主页面时那叠牌滑到「组队」
      if (t.closest('[data-stats]')) { const st = A.stats(); if (st) st.open(); return; }
      if (t.closest('[data-redeem]')) { redeem(); return; }
    }
    function watchEdit() {
      const mask = document.getElementById('gzDialogMask');
      if (!mask) return;
      // 2026-12-13 用户：改名字和头像的弹窗就叠在档案页上面（以前先把档案页藏起来，底下露出主页封面，很怪）。
      // 弹窗在牌桌外壳 .gz-app 里（fixed，自成一层、压在档案页 z 80 下面）：改名时把外壳临时抬到档案页之上、外壳里除弹窗外都藏起来
      const app = mask.parentElement;
      app.classList.add('gzmp-over');
      const mo = new MutationObserver(() => { if (mask.hidden) { mo.disconnect(); app.classList.remove('gzmp-over'); } });
      mo.observe(mask, { attributes: true, attributeFilter: ['hidden'] });
    }
    /* 兑换码（2026-12-10 用户：给朋友圈发 3 个码，每个 +10,000 松露）。
     * 松露只存在本机，没有账号和服务器钱包 → 码在这里只留 SHA-256 指纹（看源码看不出码），每台设备每个码领一次（记在 gz.mepv.v1 的 codes 里）。
     * 清掉浏览器数据能再领一次：要等松露搬上服务器才防得住。到期时间按北京时间。
     * 加新码：printf 'gongzhu:<大写码>' | sha256sum，取前 24 位填进来 */
    const CODES = {
      '63f634d6ef7f6e2621fd1f28': { n: 10000, until: '2027-03-01T00:00:00+08:00' },
      '4ef48e4fc6d73f4b03b25adf': { n: 10000, until: '2027-03-01T00:00:00+08:00' },
      '79c3a5d0f2c0d4f2fc2654cb': { n: 10000, until: '2027-03-01T00:00:00+08:00' },
      // 2026-12-13 用户：7 天会员体验卡，码 VIP seven days（输入时空格会被去掉 → VIPSEVENDAYS）。谁都能领；
      // 兑换时不是会员 → 弹窗写「会员体验卡 · 7 天」，已经是会员 → 照常写「拱猪会员 · 7 天」、接在现有到期日后面
      'dcd92744b7a42f9f90a63036': { vip: 7, until: '2027-03-01T00:00:00+08:00', label: '会员体验卡' },
      // 2026-12-15 用户：公众号会员篇福利，7 天会员码 PIGCLUB7（同 VIP seven days，谁都能领、每台设备一次）
      'd6e4719fabcebca7bd4aba0c': { vip: 7, until: '2027-03-01T00:00:00+08:00', label: '会员体验卡' },
      // 2026-12-15 用户：公众号联机篇福利，1 万猪币码 PLAY4FUN（每台设备一次；3e1ae32 加过，被 b55a6f0 误盖，补回）
      'af63b540ecc6f039292e2a78': { n: 10000, until: '2027-03-01T00:00:00+08:00' },
      // 2026-12-15 用户：公众号机器人篇福利，1 万猪币码 BEATBOT（每台设备一次）
      '5582cb12abc1490c02f1fa14': { n: 10000, until: '2027-03-01T00:00:00+08:00' },
      // 2026-12-15 用户：公众号连载后四篇福利（勋章 / 道具 / 商店各 1 万猪币，收尾篇 30 天会员），每台设备一次
      'b1714e7b452ff93c14485ee0': { n: 10000, until: '2027-03-01T00:00:00+08:00' },   // MEDAL10K
      '0b0a2d4b35b11fedb1fdec78': { n: 10000, until: '2027-03-01T00:00:00+08:00' },   // THROWEGG
      '7f3f417958d89dd0b136a3f5': { n: 10000, until: '2027-03-01T00:00:00+08:00' },   // NEWLOOK
      'ae12c025bfa5c82c6843f6a1': { vip: 30, until: '2027-03-01T00:00:00+08:00', label: '会员体验卡' },   // THANKS30
      [ALL]: { all: 1, until: '2099-01-01T00:00:00+08:00' },   // 2026-12-25 用户：特供码，全解锁（见上面 ALL）。明文只有用户有，别写进代码 / 提交说明 / 文档
    };
    const narrow = (v) => { v = String(v || ''); try { return v.normalize('NFKC'); } catch (_) { return v; } };   // 中文输入法打出来的全角字母、数字换成普通的
    const normCode = (v) => narrow(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
    async function codeHash(c) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gongzhu:' + c));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    }
    /* 从一段话里认出码（2026-12-26 刁钻测试第七轮）：公众号里整句复制、贴的是兑换链接、码后面跟着「+10,000」，去掉中文以后几段英文数字粘成一串就认不出来了。
     * 先当整串就是码，不是再逐段试、相邻几段并起来试（VIP seven days）；都不是 → ''（照旧拿整串去报「兑换码无效」） */
    const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), TESTS = ['TESTVIP30', 'TESTCOIN', 'TESTALL'];
    async function codeFind(raw) {
      const ps = narrow(String(raw || '').slice(0, 2000)).replace(/[\u200b-\u200d\u2060\ufeff]/g, '').toUpperCase().match(/[A-Z0-9]+/g) || [], all = [normCode(raw)];
      ps.slice(0, 60).forEach((_, i) => { for (let n = 1; n <= 3; n++) all.push(ps.slice(i, i + n).join('')); });
      const used = read().codes || [];
      let old = '';   // 一段话里有好几个码：先给还没兑过的
      for (const c of new Set(all)) {
        if (c.length < 4 || c.length > 24) continue;
        const h = await codeHash(c);
        if ((LOCAL && TESTS.includes(c)) || (CODES[h] && !used.includes(h))) return c;
        if (CODES[h] && !old) old = c;
      }
      return old;
    }
    /* 兑一个码：弹窗（?gzdh=0）和兑换中心（gongzhu-dh-pv.js）共用。→ { err: 要告诉玩家的话 } 或 { c 码, n 猪币 } 或 { c, vip 天数, g 发会员的结果, label }
     * 2026-12-23 起每兑一个记一条 s.ct[指纹] = { t 时间, c 码, n | v }，兑换历史照它列 */
    async function codeUse(raw) {
      let c = normCode(raw);
      if (!c) return { err: '请输入兑换码' };
      let h = '';
      try { c = await codeFind(raw) || c; h = await codeHash(c); } catch (_) { return { err: '当前浏览器无法兑换，请更换浏览器' }; }
      let def = CODES[h];
      // 本机调试码（只在 localhost 认）：TESTVIP30 = 会员 30 天、TESTCOIN = 10,000 猪币，可反复领
      if (LOCAL && c === 'TESTVIP30') def = { vip: 30, until: '2099-01-01T00:00:00Z', again: 1 };
      if (LOCAL && c === 'TESTALL') def = CODES[h = ALL];   // 本机试全解锁
      if (LOCAL && c === 'TESTCOIN') def = { n: 10000, until: '2099-01-01T00:00:00Z', again: 1 };
      if (!def) { trk('code', { ok: 0 }); return { err: '兑换码无效' }; }
      const cs = def.all ? 'ALL' : c;   // 特供码的明文不上报、不进存档
      if (GZClock.now() >= Date.parse(def.until)) { trk('code', { ok: 3, c: cs }); return { err: '该兑换码已过期' }; }
      if (def.again) h += '.' + Date.now();
      const s = read(), t = Date.now();
      if (!Array.isArray(s.codes)) s.codes = [];
      if (s.codes.includes(h)) { trk('code', { ok: 2, c: cs }); return { err: '该兑换码已兑换过' }; }
      s.codes.push(h);
      if (def.all) {
        const Sp = root.GongzhuShopPv;
        if (!Sp || !Sp.syncAll || !Sp.syncAll.ready()) return { err: '暂时无法兑换，请稍后再试' };
        s.ct = Object.assign({}, s.ct, { [h]: { t, c: '特供兑换码', all: 1 } });
        s.c0 = s.coins; s.coins = INF;
        if (!write(s)) return { err: noSave() };
        Sp.syncAll(); trk('code', { ok: 1, c: cs });
        return { c: '特供兑换码', all: 1 };
      }
      s.ct = Object.assign({}, s.ct, { [h]: def.vip ? { t, c, v: def.vip } : { t, c, n: def.n } });
      if (def.vip) {   // 会员码：天数叠进商店存档 gz.shop.v1（同买会员），流水不记（不动猪币）
        const Sp = root.GongzhuShopPv, was = !!(Sp && Sp.vip && Sp.vip()), was0 = kept();
        if (!Sp || !Sp.grant) return { err: '暂时无法兑换会员，请稍后再试' };
        if (!write(s)) return { err: noSave() };   // 先记「兑换过」再发会员：以前反过来，手机快满时会员发了、码没记上，能反复兑（2026-12-26 刁钻测试）
        const g = Sp.grant(def.vip);
        if (!g || !g.ok) { try { if (was0 == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, was0); } catch (_) { /* */ } return { err: g ? noSave() : '暂时无法兑换会员，请稍后再试' }; }
        trk('code', { ok: 1, c, vip: def.vip });
        return { c, vip: def.vip, g, label: was ? '' : def.label };
      }
      s.coins += def.n;
      s.led.push({ t, why: '兑换码 ' + c, n: def.n });
      if (!write(s)) return { err: noSave() };
      trk('code', { ok: 1, c }); ledTrk(s, '兑换码 ' + c, def.n);
      return { c, n: def.n };
    }
    /* 兑换历史，新的在前：[{ t 时间（0 = 不知道）, c 码, n 猪币 | v 会员天数 }]
     * 12-23 以前没有 s.ct：猪币码从流水里认回来（时间、码都在）；会员码当时只留了指纹，只知道几天，按 s.codes 的先后插回原来的位置 */
    function codeLog() {
      const s = read(), ct = s.ct || {}, list = Array.isArray(s.codes) ? s.codes : [], known = new Set(Object.values(ct).map((r) => r.t));
      const old = s.led.filter((x) => /^兑换码 /.test(x.why) && !known.has(x.t)).map((x) => ({ t: x.t, c: x.why.slice(4), n: x.n }));
      const coin = list.filter((h) => !ct[h] && CODES[h] && CODES[h].n), zip = coin.length === old.length, out = zip ? [] : old.map((r) => [r.t, r]);
      let at = 0;
      list.forEach((h) => {
        const d = CODES[h], r = ct[h] || (zip ? old[coin.indexOf(h)] : null);
        if (r) { at = r.t; out.push([at, r]); } else if (d && d.vip) out.push([++at, { t: 0, c: d.label || '会员', v: d.vip }]);
      });
      return out.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    }
    const vipWon = (r) => {
      const Sp = root.GongzhuShopPv, days = r.vip, g = r.g, label = r.label;
      if (r.all) return '<div class="gzrd-cardart" aria-hidden="true">' + (Sp.card ? Sp.card() : '') + '</div><b class="gzme-low-t">兑换成功</b>' +
        '<div class="gzrd-all"><span><i>' + G.vip() + '</i><b>永久会员</b></span><span><i>' + G.ink('shop') + '</i><b>全部外观</b></span><span><i>' + COIN + '</i><b>无限猪币</b></span></div>' +
        root.GZPop.X + '<div class="gzmp-ra"><button type="button" class="gzmp-btn is-pri gzrd-gold" data-vc>查看会员权益</button></div>';
      const ymd = root.GZAll.till(g.until);
      return '<div class="gzrd-cardart" aria-hidden="true">' + (Sp.card ? Sp.card(g.tier || 0) : '') + '</div><b class="gzme-low-t">兑换成功</b>' +
        '<b class="gzrd-vt">' + (label || '拱猪会员') + ' · ' + days + ' 天</b><p class="gzrd-until">有效期至 <b>' + ymd + '</b></p>' +
        root.GZPop.X + '<div class="gzmp-ra"><button type="button" class="gzmp-btn is-pri gzrd-gold" data-vc>查看会员权益</button></div>';
    };
    // 兑到会员的那张弹窗，单独弹（兑换中心用）
    function gotVip(r, shut) {
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzrd gzrd-vip';
      m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="兑换成功">' + vipWon(r) + '</div>';
      host().appendChild(m);
      popIn(m.firstChild, 'sun');
      if (root.GongzhuAudio) root.GongzhuAudio.sfx('redeem');
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        const vc = e.target.closest('[data-vc]');
        if (!vc && e.target !== m && !e.target.closest('[data-x]')) return;
        m.remove(); if (shut) shut();
        if (r.all) { setCoins(read().coins); paintChip(); }   // 余额换成 ∞
        if (vc) root.GongzhuShopPv.openVc();
      });
    }
    // 弹窗挂在哪：正开着的那一页（兑换中心 / 签到 / 任务），都没开就挂在最外面
    const DH = () => (root.GongzhuNew && root.GongzhuNew.page()) || (root.GongzhuDh && root.GongzhuDh.page());   // 新手五天乐 / 兑换中心：领到猪币的弹窗开在这张整页里，金币飞进它右上角的余额
    const host = () => DH() || (panel && panel.isConnected ? panel : document.body);
    function redeem(prefill) {
      if (root.GongzhuDh) { root.GongzhuDh.open(prefill); return; }   // 兑换中心（整页）；下面这张弹窗只剩 ?gzdh=0 / ?gzmn=0 在用
      const m = document.createElement('div');
      m.className = 'gzmp-mask';
      m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="兑换"><div class="gzmp-h">' + ICONS.ticket + '兑换码</div>' +
        '<input class="gzmp-in2" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="输入兑换码" aria-label="兑换码">' +
        '<p class="gzmp-rn" hidden></p>' +
        '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-x>取消</button><button type="button" class="gzmp-btn is-pri" data-ok>兑换</button></div></div>';
      (panel || document.body).appendChild(m);
      if (!panel) m.classList.add('is-solo');   // ?gzmn：从菜单里直接兑换，底下没有「我的」
      const inp = m.querySelector('input'), card = m.querySelector('.gzmp-rc'), note = m.querySelector('.gzmp-rn'), ok = m.querySelector('[data-ok]');
      if (prefill) inp.value = normCode(prefill);
      setTimeout(() => inp.focus(), 50);
      const say = (t, good) => { note.textContent = t; note.hidden = !t; note.classList.toggle('is-ok', !!good); };
      const no = (t) => { say(t); card.classList.remove('is-shake'); void card.offsetWidth; card.classList.add('is-shake'); };
      let busy = false;
      async function submit() {
        if (busy) return;
        busy = true;
        const r = await codeUse(inp.value);
        busy = false;
        if (r.err) { no(r.err); if (!normCode(inp.value)) inp.focus(); return; }
        if (r.vip || r.all) { wonVip(r); if (r.all) { setCoins(read().coins); paintChip(); } } else won(r.n, read().coins, r.c);
      }
      /* 兑换成功（2026-12-10 用户：原来金币直线飞、落点不在余额上，没声音，成功的字有时看不到）：
       * 收起键盘 → 卡片整张换成「大金币 + +10,000 + 兑换成功」并响一串亮音；
       * 停一下（键盘收完、页面回正），卡片缩走，「我的」滚回顶上露出大余额，金币一枚枚划弧线落进余额的金币图标，每落一枚「叮」一声、数字往上滚 */
      function won(n, to, c) {
        try { inp.blur(); } catch (_) { /* */ }
        if (GZRD) { wonCoin(n, to, c); return; }
        const Au = root.GongzhuAudio;
        card.classList.remove('is-shake');
        card.classList.add('is-won');
        card.innerHTML = '<div class="gzmp-won"><span class="gzmp-won-coin gzrd-big">' + COIN + '</span><b>+' + fmt(n) + '</b><span>兑换成功</span><small>' + esc(c) + '</small></div>';
        if (Au) Au.sfx(reduce() ? 'redeem' : 'coinOpen');
        setTimeout(() => {
          const body = panel && panel.querySelector('.gzmp-body');
          if (body && body.scrollTop > 0) body.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' });
          popCoins(m, card, n, to);
        }, 1100);
      }
      /* 兑换成功弹窗（2026-12-13 用户：兑猪币 / 兑会员都要一张有样式、有图的成功弹窗）：
       * 猪币 = 插画（猪抱金币、背后一张撕开的兑换券）+「+10,000 猪币」+ 码，一出来猪币就飞进余额，右上角一个叉；
       * 会员 = 插画（斜放的拱猪俱乐部卡，跟兑完后的等级走：金卡 / 铂金卡 / 黑金卡）+ 到期日，「查看会员权益」→ 会员中心，右上角一个叉 */
      function pop(cls, html) {
        const Au = root.GongzhuAudio;
        card.classList.remove('is-shake');
        m.classList.add('gzrd', cls);
        card.className = 'gzmp-rc';
        card.setAttribute('aria-label', '兑换成功');
        card.innerHTML = html;
        popIn(card, 'sun');
        if (Au) Au.sfx(cls === 'gzrd-coin' && !reduce() ? 'coinOpen' : 'redeem');
      }
      function wonCoin(n, to, c) {
        pop('gzrd-coin', '<div class="gzart gzrd-art">' + redeemArt() + '</div><b class="gzme-low-t">兑换成功</b>' +
          (AMT ? '<b class="gzrd-amt gzrd-amt-c">' + COIN + '+' + fmt(n) + '</b>' : '<b class="gzrd-amt">+' + fmt(n) + '<small>猪币</small></b>') +
          root.GZPop.X);
        const body = panel && panel.querySelector('.gzmp-body');
        if (body && body.scrollTop > 0) body.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' });
        m.__take = popCoins(m, card, n, to);
      }
      function wonVip(r) {
        try { inp.blur(); } catch (_) { /* */ }
        pop('gzrd-vip', vipWon(r));
      }
      inp.addEventListener('input', () => { if (!note.classList.contains('is-ok')) say(''); ok.disabled = false; });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        if (m.__take) { if (e.target === m || e.target.closest('[data-x]')) m.__take(); return; }
        if (e.target.closest('[data-vc]')) { m.remove(); const Sp = root.GongzhuShopPv; if (Sp && Sp.openVc) Sp.openVc(); return; }
        if (e.target === m || e.target.closest('[data-x]')) { m.remove(); return; }
        if (e.target.closest('[data-ok]')) submit();
      });
    }
    // 兑换成功插画：笑眯眯的猪抱一枚大金币，脚边散着几枚小金币、闪星（2026-12-13 用户嫌背后的兑换券丑，去掉）
    function redeemArt() {
      if (pig2()) return pig2().redeem();
      return '<svg class="gzart-svg" viewBox="0 0 200 186" aria-hidden="true"><ellipse cx="100" cy="178" rx="70" ry="6" fill="#1d1b18" opacity=".1"/>' +
        '<g class="gzad-head">' + artHead('happy') + '</g>' +
        '<g class="gzart-hug"><g class="gzrd-big">' + coinAt(58, 90, 84) + '</g>' + artHoof(62, 124) + artHoof(138, 124) + '</g>' +
        '<g class="gzrd-c" style="--i:0">' + coinAt(8, 140, 32) + '</g><g class="gzrd-c" style="--i:1">' + coinAt(30, 152, 24) + '</g>' +
        '<g class="gzrd-c" style="--i:2">' + coinAt(160, 146, 28) + '</g><g class="gzrd-c" style="--i:3">' + coinAt(146, 158, 20) + '</g>' +
        artStar(22, 98, 7, 0) + artStar(182, 100, 8, 1) + artStar(176, 22, 5, 2) + artStar(20, 30, 5, 3) + '</svg>';
    }
    /* 别处发猪币也用兑换成功那张卡（2026-12-17 用户：登录成功照猪币的样式）：猪抱金币 + 标题 + 「+N」，右上角一个叉。
     * 弹窗一出来猪币就自己飞进余额，不用点「收下」（2026-12-25 用户：它只是告诉玩家余额多了）。钱要已经记进账本；then = 弹窗关掉、猪币也都落完以后接着做的事 */
    function gotCoins(n, title, then, art, shut) {   // shut：弹窗一关就叫；art：换一张插画（2026-12-17 用户：设密码 / 绑邮箱 / 放桌面各有自己的成功图；里面放一个 .gzrd-big 当金币雨起点）
      const to = read().coins;
      setCoins(to - n);   // 余额先显示到账前的数，金币雨落完再滚上去
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzrd gzrd-coin'; m.dataset.n = n;
      m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="' + esc(title) + '"><div class="gzart gzrd-art">' + (art || redeemArt()) + '</div><b class="gzme-low-t">' + esc(title) + '</b>' +   // 图在上、字在下（2026-12-17 用户定）；数额那行 = 猪币图标 +N，不写「猪币」（2026-12-17 用户）
        '<b class="gzrd-amt gzrd-amt-c">' + COIN + '+' + fmt(n) + '</b>' + root.GZPop.X + '</div>';
      host().appendChild(m);
      const card = m.querySelector('.gzmp-rc');
      popIn(card, 'sun');
      if (root.GongzhuAudio) root.GongzhuAudio.sfx(reduce() ? 'redeem' : 'coinOpen');
      const shutUp = popCoins(m, card, n, to, then, shut);
      m.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === m || e.target.closest('[data-x]')) shutUp(); });
    }
    /* 宝箱开出猪币（2026-12-25 用户：打开以后里面的金币显现出来、往余额跑，余额跟着加上去，不要点「收下」才结算）：
     * 钱已经记进账本；箱子一压一弹，里面看得见的那几枚弹出来飞进余额。不出弹窗。
     * bx = 刚演完开箱的那只；to = 飞到哪（不给就是「我的」那几页的余额）；left = 金币都离开箱子了，换成空箱；then = 都落进余额以后接着做的事（弹会员卡） */
    const POUR = [GZChest.KICK, 40];   // 压到底、刚往上弹的时候飞、两枚之间隔多久（所有加猪币的地方共用，见 flyGain）
    function chestCoins(bx, to, n, left, then) {
      const b = settled(), pts = reduce() ? [] : GZChest.loot(bx), T = pts.length ? POUR[0] + (pts.length - 1) * POUR[1] : 0;
      setTimeout(() => { if (root.GongzhuAudio) root.GongzhuAudio.sfx(T ? 'coinOpen' : 'redeem'); }, T ? POUR[0] : 0);
      if (T) GZChest.kick(bx);
      bx._op = 1;   // 飞完之前别处重画，不动这只（GZChest.swap）
      flyCoins(bx, to || balTarget(), b - n, b, false, pts.length ? pts : null);
      setTimeout(() => { bx._op = 0; left(); }, T ? T + 240 : 0);
      if (then) setTimeout(then, T + 1000);
    }
    /* 领到猪币的弹窗（2026-12-25 用户：凡是加猪币的地方，都用开宝箱那种飞法；弹窗一出来就直接到账，不用点「收下」）：
     * 卡片弹稳了，插画和宝箱一样一压一弹，猪币从猪抱着的那枚里一枚枚飞出来、落进余额；余额那一块不压暗。卡片留着，点右上角的叉（或空白处）才收。
     * 钱已经记进账本，b = 最后的余额。返回「关掉」：没飞完就关也行，余额照样数到位；shut = 弹窗收走时叫；then = 收走了、也都落进余额以后接着做的事 */
    function popCoins(m, card, n, b, then, shut) {
      const dh = DH(), bal = dh ? dh.querySelector('.gzsh-bal') : SPLIT ? (panel ? panel.querySelector('.gzmp-mini') : chip) : panel && panel.querySelector('[data-bal]');
      const calm = !bal || !bal.getClientRects().length || reduce(), WAIT = 420;
      let done = false, land = 0;   // land：最后一枚落稳是什么时候
      if (bal && bal.getClientRects().length) {
        const r = bal.getBoundingClientRect(), q = m.getBoundingClientRect(), h = document.createElement('i');
        h.className = 'gzps-hole'; h.style.cssText = 'left:' + (r.left - q.left - 3) + 'px;top:' + (r.top - q.top - 3) + 'px;width:' + (r.width + 6) + 'px;height:' + (r.height + 6) + 'px';
        m.prepend(h); m.classList.add('is-lit');
      }
      const pay = (fly) => {
        if (done) return; done = true;
        m.dataset.n = 0;   // 这笔开始演了：settled() 别再扣它
        relLed(); if (panel) paintChip();
        if (!fly) { setCoins(b); return; }
        flyCoins(card.querySelector('.gzrd-big') || card, bal, b - n, b);
        land = performance.now() + POUR[0] + (coinsOf(n) - 1) * POUR[1] + 1000;
        const art = card.querySelector('.gzrd-art');
        if (art) { art.style.transformOrigin = '50% 100%'; GZChest.push(art, ['none', 'scale(1.05, .91)', 'scale(.97, 1.06)', 'scale(1.01, .99)', 'none']); }
      };
      setTimeout(() => pay(!calm && m.isConnected), WAIT);
      let gone = false;
      return () => {
        if (gone) return; gone = true;
        pay(false);
        m.style.pointerEvents = 'none';
        m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
        setTimeout(() => { m.remove(); if (shut) shut(); }, 180);
        setTimeout(() => { if (!flights.size) paintChip(); if (then) then(); }, Math.max(200, land - performance.now()));
      };
    }
    // 流水跟着记一笔（折叠着也换掉里面的列表）
    function relLed() {
      if (LG) return;   // 新版流水跟着 write() 自己重画
      const old = panel && panel.querySelector(ME_B ? '.gzmp-ledb' : '.gzmp-led');
      if (!old) return;
      const was = old.open, box = document.createElement('div');
      box.innerHTML = ME_B ? ledB(read()) : ledHtml(read());
      const nw = box.firstElementChild;
      if (nw) { nw.open = was; old.replaceWith(nw); }
    }
    function balTarget() { const bal = panel.querySelector('[data-bal]'), mini = panel.querySelector('.gzmp-mini'); return mini.classList.contains('on') ? mini : bal; }
    // ?gzsign=c：签到 / 补签之后整张签到卡重画（格里的数跟着连签变），金币从那一格飞出去
    function redrawSign(d, a, b) {
      if (!panel) { refresh(); return; }   // 看广告时这一页已经关了：钱照给，主页面的余额跟上
      const old = panel.querySelector('.gzmp-sign'); if (!old) return;
      const box = document.createElement('div'); box.innerHTML = signB(read(), summary());
      const nw = box.firstElementChild, w = nw.querySelector('.gzdy'), w0 = old.querySelector('.gzdy'), a0 = w0 && DAYP().pos(w0); old.replaceWith(nw);
      if (w && w0 && !reduce()) DAYP().walk(w, a0);   // 小猪从它这会儿站的地方往前走
      const cell = calCell(d);
      if (cell) { flyCoins(cell, balTarget(), a, b); cell.classList.add('is-stamp'); }   // 先量起点再盖章：盖章是从小弹到大，盖着量会偏
      relLed();
    }
    function makeUp(cell, d) {
      const s = read(), t = today(), set = signedDays(s);
      if (set.has(d) || d >= t || d < t - 7) return;
      if (AD) {
        if (!mkLeftN(s)) { shake(cell); if (window.GZ_NOTICE) GZ_NOTICE({ kind: 'clock', title: '今日补签次数已用完', note: '明天可继续补签' }); return; }
        if (VIP()) { makeUpAd(d, t); return; }   // 会员：不看视频
        rewarded('mk').then((ok) => { if (ok) makeUpAd(d, t); });
        return;
      }
      // 有免费的先用免费；用完了就是看视频补（广告示意：点了直接算看完）
      if (s.mkw !== weekOf(t)) s.mkw = weekOf(t);
      set.add(d);
      const add = signAmt(streakMap(set, d).get(d));
      s.coins += add; s.led.push({ t: Date.now(), why: '补签', n: add, d });
      if (!keep(s)) return;
      ledTrk(s, '补签', add);
      redrawSign(d, s.coins - add, s.coins);
    }
    /* ?gzad=b 补签（2026-12-12 用户定）：看完视频 →
     *  ① 先发那一天本身：按接上以后的连签算（金币从那一格飞进余额）
     *  ② 再看后面已签的日子：连签接上了，那几天本该多拿的（翻过倍的也 ×2）一格一格补：格里的数往上翻、金币从那格飞进余额 */
    /* 2026-12-22 边界排查：两步的钱当场一起入账，定时器只管演——以前每格到点才发，补完半秒内返回主页面，差额就没了。
     * held = 已经入账、动画还没演到的那部分：余额先按没到账的显示，一格一格放出来；关页 / 重画就直接是真数 */
    let held = 0, heldRun = 0;
    const shown = () => read().coins - held;
    function makeUpAd(d, day) {   // day = 点下去那天（看视频看过了零点，还算那天的一次）
      const s = read(), t = today(), set = signedDays(s), vip = VIP();
      if (set.has(d) || !mkLeftN(s, day)) return;
      const from = s.coins, paid = paidOn(s), dbl = x2Days(s), vpp = vpPaid(s), owe = [];
      set.add(d);
      const m = streakMap(set, t), add = signAmt(m.get(d));
      let at = Date.now();   // 流水里每笔后面紧跟它自己的会员加成
      s.mkd = day;
      s.coins += add; s.led.push(Object.assign({ t: at, why: '补签', n: add, d }, day === t ? null : { m: day }));
      const vb = vpSignAdd(s, add, d, at), first = s.coins;
      for (let e = d + 1; e <= t; e++) {
        if (!set.has(e)) continue;
        const want = signAmt(m.get(e)) * (dbl.has(e) ? 2 : 1), had = paid.get(e) || 0, n = want - had, v0 = vpp.get(e) || 0;
        if (n <= 0) continue;
        at += 2; s.coins += n; s.led.push({ t: at, why: '连签补差', n, d: e });
        const v = vpSignAdd(s, n, e, at);
        owe.push({ e, n, v, a: had + v0, b: want + v0 + v });
      }
      if (!keep(s)) return;
      if (vip) vpNote('mk', 0);
      ledTrk(s, '补签', add); if (vb) { vpNote('sg', vb); ledTrk(s, '会员加成', vb); }
      owe.forEach((o) => { ledTrk(s, '连签补差', o.n); if (o.v) { vpNote('sg', o.v); ledTrk(s, '会员加成', o.v); } });
      stopFly();   // 上一天的金币还在飞：收掉，余额从真实的数接着往上数
      held = s.coins - first;
      const run = ++heldRun;
      redrawSign(d, from, first);
      owe.forEach((o) => { const c = calCell(o.e), v = c && c.querySelector('.v'); if (v) { v.textContent = o.a; c.classList.toggle('big', o.a >= 1500); } });   // 先摆回补之前的数，等下翻上去
      owe.forEach((o, i) => setTimeout(() => {
        if (!panel || run !== heldRun) return;
        const a = shown(); held -= o.n + o.v;
        const cell = calCell(o.e);
        if (cell) { flyCoins(cell, balTarget(), a, shown()); rollNum(cell, o.a, o.b); }
        else setCoins(shown());
      }, 1150 + i * 750));
      return true;
    }
    // 月历里某一天那一格（没画出来就没有）
    function calCell(d) {
      return panel ? panel.querySelector('.gzmp-act [data-d="' + d + '"]') : null;
    }
    // 格里的数往上翻：旧数往上滑走、新数从下面顶上来
    function rollNum(cell, a, b) {
      const v = cell.querySelector('.v'); if (!v) return;
      if (b >= 1500) cell.classList.add('big');
      if (reduce()) { v.textContent = b; return; }
      v.innerHTML = '<span class="gzmp-roll"><span>' + a + '</span><span>' + b + '</span></span>';
      const r = v.firstChild;
      const an = r.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }], { duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'forwards' });
      cell.classList.remove('is-stamp'); void cell.offsetWidth; cell.classList.add('is-stamp');
      an.onfinish = () => { v.textContent = b; };
    }
    // 签到成功小卡（?gzad=b）：▶ 领双倍（2026-12-12 用户定字）+ 右上角的叉；关了当天标题旁还有「▶ ×2」
    const coinAt = (x, y, w, cls) => COIN.replace('<svg viewBox="0 0 32 32" class="gzme-coin"', '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" viewBox="0 0 32 32"' + (cls ? ' class="' + cls + '"' : ''));
    const artStar = (x, y, r, i) => '<path class="gzad-star" style="--i:' + i + '" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="#e9c66e"/>';
    const artHoof = (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><ellipse rx="11" ry="8" fill="#ee9cad"/><path d="M-11 1a11 8 0 0 0 22 0Z" fill="#c96a80"/><path d="M0 1v7" stroke="#a9546a" stroke-width="1.4" stroke-linecap="round"/></g>';
    const artHead = (mood) => '<g transform="translate(37 0) scale(.9)">' + (A.pigHead ? A.pigHead(mood) : '') + '</g>';
    // ?gzvp=b 会员签到：猪抱的那枚换成黑金币（墨色币面、金边金圈、金猪鼻，左上一道高光）——2026-12-13 用户：不要「会员 ×1.5」签，用币体现黑金质感
    const vcoinAt = (x, y, w) => '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + w + '" viewBox="0 0 32 32"><defs><linearGradient id="gzvpG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e2a6"/><stop offset=".5" stop-color="#c99a3a"/><stop offset="1" stop-color="#8a6418"/></linearGradient>' +
      '<radialGradient id="gzvpI" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#3a3226"/><stop offset="1" stop-color="#110e0a"/></radialGradient></defs>' +
      '<circle cx="16" cy="16" r="14.6" fill="url(#gzvpI)" stroke="url(#gzvpG)" stroke-width="2"/><circle cx="16" cy="16" r="11" fill="none" stroke="#c99a3a" stroke-width=".7" stroke-dasharray="1.2 1.1"/>' +
      '<ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="url(#gzvpG)"/><ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#15120d"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#15120d"/>' +
      '<path d="M7.6 11.5a10 10 0 0 1 6-5.6" fill="none" stroke="#fff6dc" stroke-width="1.2" stroke-linecap="round" opacity=".55"/></svg>';
    // 签到成功：笑眯眯的猪抱着一枚大金币
    function signArt(vip) {
      if (pig2()) return pig2().sign(vip ? vcoinAt(66, 105, 68) : '');
      return '<svg class="gzart-svg" viewBox="0 0 200 186" aria-hidden="true"><ellipse cx="100" cy="178" rx="62" ry="6" fill="#1d1b18" opacity=".1"/>' +
        '<g class="gzad-head">' + artHead('happy') + '</g>' +
        '<g class="gzart-hug">' + (vip ? vcoinAt(58, 90, 84) : coinAt(58, 90, 84)) + artHoof(62, 124) + artHoof(138, 124) + '</g>' +
        artStar(22, 40, 9, 0) + artStar(176, 30, 7, 1) + artStar(184, 92, 5, 2) + artStar(14, 104, 5, 3) + '</svg>';
    }
    // 救济粮：没领 = 发愁扒着空碗、掉眼泪；领到 = 碗里一堆金币、猪笑
    /* 救济粮：没领 = 发愁、两只前蹄扒着碗的内沿（后沿，蹄尖垂进碗里，2026-12-12 用户），掉眼泪；领到 = 碗里一小堆金币、猪笑。
     * drop = 刚领到那一下：金币从上面一枚枚落进碗里（图层：猪 → 碗口 → 前蹄 → 金币 → 碗身前半，金币落进去就被碗身挡住下半截），落完猪才笑起来 */
    const PILE = [[60, 106, 26], [114, 106, 26], [87, 102, 27], [72, 111, 24], [103, 111, 24]];
    function reliefArt(full, drop, n, had) {
      if (pig2()) return pig2().relief(full, drop, n, had);
      if (!full) drop = false;
      const coins = full ? PILE.map(([x, y, w], i) => '<g' + (drop ? ' class="gzart-drop" style="--i:' + i + '"' : '') + '>' + coinAt(x, y, w) + '</g>').join('') : '';
      const sad = '<g class="gzart-sigh' + (drop ? ' gzart-was' : '') + '">' + artHead('sad') + '</g><path class="gzart-tear' + (drop ? ' gzart-was' : '') + '" d="M74 64q-4 6-4 9a4 4 0 0 0 8 0q0-3-4-9Z" fill="#7fb6e0"/>';
      const happy = '<g class="gzad-head' + (drop ? ' gzart-now' : '') + '">' + artHead('happy') + '</g>';
      return '<svg class="gzart-svg" viewBox="0 0 200 186" aria-hidden="true"><ellipse cx="100" cy="178" rx="66" ry="6" fill="#1d1b18" opacity=".1"/>' +
        (drop ? sad + happy : full ? happy : sad) +
        '<ellipse cx="100" cy="120" rx="62" ry="10" fill="#ebe5d8" stroke="#1d1b18" stroke-width="3"/>' +
        artHoof(70, 113) + artHoof(130, 113) +
        coins +
        '<path d="M38 120Q42 172 100 172Q158 172 162 120Q158 130 100 130Q42 130 38 120Z" fill="#fffdf8" stroke="#1d1b18" stroke-width="3" stroke-linejoin="round"/>' +
        (full ? '<g' + (drop ? ' class="gzart-now"' : '') + '>' + artStar(24, 48, 8, 0) + artStar(178, 38, 7, 1) + artStar(186, 96, 5, 2) + '</g>' : '') + '</svg>';
    }
    function signPop(add, vb, day) {
      if (!panel) return;
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzad-pop';
      m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="签到成功">' + (ART ? '<div class="gzart">' + signArt(!!vb) + '</div>' : '<div class="gzme-low-coin">' + COIN + '</div>') + '<b class="gzme-low-t">签到成功</b><b class="gzad-amt' + (vb ? ' is-vip' : '') + (AMT ? ' is-c">' + COIN : '">') + '+' + fmt(add + (vb || 0)) + '</b>' +
        root.GZPop.X + '<div class="gzmp-ra"><button type="button" class="gzmp-btn is-pri" data-y>' + PLAY + '领双倍</button></div></div>';
      panel.appendChild(m);
      popIn(m.querySelector('.gzmp-rc'), 'sun');
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.target === m || e.target.closest('[data-x]')) { m.remove(); return; }
        if (e.target.closest('[data-y]')) { m.remove(); if (today() !== day) { refresh(); return; } rewarded('sign').then((ok) => { if (ok) adDouble(null, day); }); }   // 开着过了零点才点：昨天的不能翻了，重画成今天
      });
    }
    function sign(cell) {
      const s = read(), t = today();
      if (signedOn(s, t)) { refresh(); return; }
      const add = signAmt(s.streak + 1);
      s.streak += 1; s.last = t; s.coins += add;
      s.led.push({ t: Date.now(), why: '签到', n: add, d: t });
      const vb = vpSignAdd(s, add, t);
      if (!keep(s)) return;
      ledTrk(s, '签到', add); if (vb) { vpNote('sg', vb); ledTrk(s, '会员加成', vb); }
      if (SIGNC && cell.closest('.gzmp-act')) { redrawSign(t, s.coins - add - vb, s.coins); if (AD) setTimeout(() => signPop(add, vb, t), 1000); return; }
      cell.classList.remove('is-today'); cell.classList.add('is-got', 'is-stamp');
      cell.removeAttribute('data-sign');
      const c = cell.querySelector('.gzme-coin');
      if (c) c.outerHTML = '<span class="ok">' + CHECK + '</span>';
      const h = panel.querySelector('.gzmp-sign > .gzmp-h');
      if (h) h.innerHTML = ADS ? '签到<button type="button" class="gzmp-ad is-new" data-ad aria-label="看视频翻倍">' + PLAY + '×2</button>' : '签到<small>' + (LADDER ? '第 ' + s.streak + ' 天' : '连签 ' + s.streak + ' 天') + '</small>';
      const now = panel.querySelector('.gzmp-act i.now'); if (now) now.classList.add('ck');
      flyCoins(cell, balTarget(), s.coins - add - vb, s.coins);
      relLed();
    }
    // 看视频翻倍（广告位示意）：直接按看完算，再进一次今天签到的数
    // day = 翻的是哪天的签到（看视频看过了零点，还算点下去那天的）；那天没签、翻过了就不发（2026-12-22 边界排查：以前过零点一点，记成了第二天的）
    function adDouble(btn, day) {
      const s = read(), t = day == null ? today() : day;
      if (s.adDay === t || x2Days(s).has(t) || !signedOn(s, t)) { refresh(); return; }
      if (AD && btn) { rewarded('sign').then((ok) => { if (ok) adDouble(null, t); }); return; }
      // ?gzad=b：再领一份 = 今天那格实际拿到的数（今天已经补过差额的话照补过的算）
      const add = AD ? (paidOn(s).get(t) || signAmt(Math.max(1, s.streak))) : signAmt(Math.max(1, s.streak));
      s.adDay = t; s.coins += add;
      s.led.push({ t: Date.now(), why: '签到翻倍', n: add, d: t });
      const vb = vpSignAdd(s, add, t);
      if (!keep(s)) return;
      ledTrk(s, '签到翻倍', add); if (vb) { vpNote('sg', vb); ledTrk(s, '会员加成', vb); }
      if (AD && SIGNC) { redrawSign(t, s.coins - add - vb, s.coins); return; }
      flyCoins(btn, balTarget(), s.coins - add, s.coins);
      btn.outerHTML = '<small>连签 ' + s.streak + ' 天</small>';
      relLed();
    }
    // 几枚金币从格子飞到积分上，数字跟着往上数
    // 正在飞的金币：弹窗一关就整批收掉（2026-12-11 用户：结算页点得快，金币还停在牌桌中间飞）
    const flights = new Set();
    /* 余额上的数只有一本账（2026-12-24 用户：连着点「领取」余额先跳到后面的数，又退回来重数）：每一批金币只报自己演到几成（cur 0–1），
     * 显示 = 最后该停的数 rollTo − 各批还没演到的部分，几批叠着飞也接得上、只朝一个方向走。原来每批各写各的「从 a 数到 b」，互相盖 */
    const rolls = new Set();
    const wides = new Set();
    let rollTo = 0, wideT = 0;
    function setCoins(v) {   // 最后该停在 v；没有金币在飞就直接写 v
      rollTo = v;
      let x = v; rolls.forEach((o) => { x -= o.d * (1 - o.cur); });
      const t = fmt(Math.round(x)); infCls(t);
      const L = [...document.querySelectorAll('[data-coins]')].filter((n) => n.textContent !== t);
      if (!L.length) return;
      L.forEach((n) => { n.textContent = t; });
      /* 数在滚的时候，胶囊只许变宽、不许忽宽忽窄（这套字体的「1」比「0」窄三成，一帧一个数，整颗胶囊连同猪币图标左右抖两三像素；2026-12-27 刁钻测试）。
       * 停下不到半秒再收回正好的宽度 */
      L.map((n) => [n, n.offsetWidth]).forEach(([n, w]) => { if (w) { n.style.minWidth = w + 'px'; wides.add(n); } });
      clearTimeout(wideT); wideT = setTimeout(() => { wides.forEach((n) => { n.style.minWidth = ''; }); wides.clear(); }, 450);
    }
    const rollAdd = (o, a, b) => { o.d = b - a; o.cur = 0; rolls.add(o); setCoins(b); };
    const rollAt = (o, k) => { if (!rolls.has(o)) return; o.cur = k; if (k >= 1) rolls.delete(o); setCoins(rollTo); };
    // 真实余额里先扣掉「弹窗刚出来、猪币还没起飞」的那笔（gotCoins）：前一批金币落完对齐余额时，别把它提前写上去
    const settled = () => [...document.querySelectorAll('.gzrd-coin')].reduce((v, m) => v - (+m.dataset.n || 0), shown());
    function stopFly(root) {
      let hit = false;
      flights.forEach((fl) => {
        if (root && !fl.src.some((e) => root.contains(e))) return;
        flights.delete(fl); rolls.delete(fl);
        fl.stop = hit = true;
        fl.els.forEach((f) => f.remove());
      });
      if (hit) setCoins(flights.size ? rollTo : settled());
    }
    function flyCoins(from, to, a, b, out, pts) {   // pts：从宝箱里飞出来，每枚各有各的起点（GZChest.loot）
      if (out) { const x = from; from = to; to = x; }   // 扣分：金币从余额飞出去
      const fl = { src: [from, to], els: [], stop: false };
      flights.add(fl);
      if (document.querySelector('.gzlg.is-on')) { stopFly(); return; }   // 结算页上金币还没起飞就点开了流水：不飞了，数字直接到位
      if (!reduce()) { flyCoinsB(fl, from, to, a, b, out, pts); return; }
      rollAdd(fl, a, b);
      const t0 = performance.now() + 420, dur = 600;
      const step = (t) => {
        if (fl.stop) return;
        const k = Math.max(0, Math.min(1, (t - t0) / dur));
        rollAt(fl, k);
        if (k < 1) requestAnimationFrame(step);
        else {
          flights.delete(fl);
          // 数完以后所有余额数字对齐真实余额（2026-12-10：领奖台 / 主页余额和账上对不上）
          if (!flights.size) setCoins(settled());
          const tg = out ? from : to; tg.classList.add('is-pop'); setTimeout(() => tg.classList.remove('is-pop'), 400);
        }
      };
      requestAnimationFrame(step);
    }
    /* 加猪币 = 一压一弹，猪币从源头那枚图标上一枚枚飞出来，越飞越快，落进余额里那枚图标的正中心（flyGain）；扣猪币（out）= 从余额飞出去（flyOut）。
     * 都是每到（扣钱是每走）一枚，余额弹一下、数字滚一截；加猪币的最后一枚落下时，落点闪一圈光 */
    const coinsOf = (n) => (Math.abs(n) >= 5000 ? 8 : 5);
    // 猪币从哪枚图标上出发：源头里看得见的那枚；源头只有字（「已领取」）就用同一行里的那枚；都没有才用整块的中心
    const coinIn = (el) => {
      const q = (x) => x && x.querySelectorAll && [...x.querySelectorAll('.gzme-coin')].find((c) => c.getBoundingClientRect().width);
      return q(el) || (el.closest && q(el.closest('.gzmp-tk, .gznw-tk'))) || el;
    };
    // 源头只有一枚图标：n 枚都从它身上出发，左右轻轻错开（图标大，比如弹窗里猪抱着的那枚，起点也跟着错开一点）
    function gainPts(el, n) {
      const c = coinIn(el), r = c.getBoundingClientRect(), d = Math.min(26, r.width, r.height);
      if (c !== el || el.classList.contains('gzme-coin')) { c.style.transformOrigin = '50% 100%'; GZChest.push(c); }
      return Array.from({ length: n }, (_, i) => { const k = [0, -1, 1, -0.5, 0.5, -0.8, 0.8, 0.2][i % 8]; return { x: r.left + r.width / 2 + k * Math.min(24, Math.max(0, r.width - d) * 0.35), y: r.top + r.height / 2, d, fan: k * 16 }; });
    }
    function flyCoinsB(fl, from, to, a, b, out, pts) {
      if (!out && !pts) pts = gainPts(from, coinsOf(b - a));
      const r0 = coinIn(from).getBoundingClientRect(), r1 = coinIn(to).getBoundingClientRect();
      const x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2, x1 = r1.left + r1.width / 2, y1 = r1.top + r1.height / 2;
      const N = pts ? pts.length : 5, SZ = 22;
      const tg = out ? from : to;
      let cur = 0, want = 0, raf = 0, landed = 0;
      rollAdd(fl, a, b);   // 前几批还没数完：接着它们的数往下数
      // 数字：每到一枚把目标推高一截，显示值追着目标走（先快后慢），不会一格一格跳
      // 按过了多久追，不按画了几帧：高刷新率的手机一秒画 120 帧，省电模式只画 30 帧，快慢要一样
      let at = 0;
      const roll = (now) => {
        if (fl.stop) return;
        cur += (want - cur) * (1 - Math.pow(0.78, at ? Math.min(100, now - at) / (1000 / 60) : 1)); at = now;
        if (Math.abs(want - cur) < 0.002) cur = want;
        rollAt(fl, cur);
        raf = cur < want ? requestAnimationFrame(roll) : 0;
        if (!raf) at = 0;
      };
      const bump = () => {
        landed++; want = landed / N;
        if (root.GongzhuAudio) root.GongzhuAudio.sfx(out ? 'coinOut' : 'coin', 0, [landed - 1, N]);
        if (!raf) raf = requestAnimationFrame(roll);
        tg.classList.remove('is-pop'); void tg.offsetWidth; tg.classList.add('is-pop');
        if (landed === N) {
          setTimeout(() => {
            if (fl.stop) return;
            flights.delete(fl); rollAt(fl, 1);
            tg.classList.remove('is-pop');
            if (!flights.size) setCoins(settled());
          }, 420);
          if (!out) {   // 最后一枚落下：落点闪一圈光
            const g = document.createElement('i'); g.className = 'gzme-glint';
            g.style.left = (x1 - 18) + 'px'; g.style.top = (y1 - 18) + 'px';
            document.body.appendChild(g); fl.els.push(g); setTimeout(() => g.remove(), 520);
          }
        }
      };
      if (out) flyOut(); else flyGain();
      function flyGain() {
        /* 2026-12-25 用户先是嫌开宝箱时前半段「软绵绵」「加速度不够」（第一版升到箱口上方几乎停住再起步；第二版出手快、可是前半程一路减速），
         * 改成现在这样以后说「这样的运动轨迹我比较喜欢」，要所有加猪币的地方都照这个来：
         * 一出来就猛加速，之后只快不慢，到余额时最快（RUN 是走完几成时间、走了几成路）；飞的时候顺着方向拉长一点，不翻面（翻到侧面只剩一条线，看着没分量）。
         * 宝箱里的（有 el、rim）：画在箱子里的那枚原地换成会飞的（一样大、一样的位置，看不出换），箱子里的那枚同时藏起来，箱子就空下去 */
        const mx = pts.reduce((v, p) => v + p.x, 0) / N, P = (v) => v.toFixed(1), VA = 0.65, VT = 0.13, VB = 0.55;   // 速度 = 1 − VA·e^(−q/VT) + VB·q：头两成时间里从三成半提到九成多，后面接着慢慢加
        const run = (q) => q - VA * VT * (1 - Math.exp(-q / VT)) + VB * q * q / 2, RUN = (q) => run(q) / run(1), SPD = (q) => (1 - VA * Math.exp(-q / VT) + VB * q) / (1 + VB);
        pts.forEach((p, i) => {
          const f = document.createElement('i'), dx = x1 - p.x, dy = y1 - p.y, D = Math.hypot(dx, dy), s0 = p.d / SZ, delay = POUR[0] + i * POUR[1];
          f.className = 'gzme-flyb'; f.innerHTML = '<span>' + COIN + '</span>';
          f.style.left = (p.x - SZ / 2) + 'px'; f.style.top = (p.y - SZ / 2) + 'px'; f.style.opacity = 0;
          document.body.appendChild(f); fl.els.push(f);
          // 弧线的拐点在源头正上方：先往上冲，再拐向余额；左边的往左偏一点、右边的往右偏一点，出来时张开、到余额收拢
          // 没有箱子的：余额越是在旁边（不在上头），弧线越平，不然会先冲出卡片（每局结算那条）；离得很近的（救济粮卡）飞得更短，不然前半段又成了慢慢挪
          const side = p.el ? 0 : 1 - Math.max(0, -dy) / D, far = 330 + Math.min(130, D * 0.2), dur = p.el ? far : Math.min(far, 180 + D * 0.7), K = [];
          const cx = (p.el ? (p.x - mx) * 2 : p.fan + dx * 0.4 * side) + (Math.random() - 0.5) * (p.el ? 10 : 6), cy = -Math.min(170, p.el ? Math.max(90, D * 0.48) : D * (0.48 - 0.28 * side) - Math.min(0, dy) * 0.4 * side);
          const at = (u) => [2 * u * (1 - u) * cx + u * u * dx, 2 * u * (1 - u) * cy + u * u * dy], L = [0];   // L：沿弧线量的路程，照路程走，速度才是上面定的那样
          for (let k = 1; k <= 40; k++) { const m = at((k - 1) / 40), n = at(k / 40); L.push(L[k - 1] + Math.hypot(n[0] - m[0], n[1] - m[1])); }
          for (let k = 0, M = Math.round(dur / 16), j = 0; k <= M; k++) {
            const q = k / M, go = RUN(q) * L[40]; while (j < 39 && L[j + 1] < go) j++;
            const u = Math.min(1, (j + (go - L[j]) / (L[j + 1] - L[j])) / 40), [x, y] = at(u), r = Math.atan2((1 - u) * cy + u * (dy - cy), (1 - u) * cx + u * (dx - cx)).toFixed(3);
            const s = s0 + (1.22 - s0) * Math.sin(Math.min(1, q * dur / 90) * Math.PI / 2) - 0.5 * u * u, v = k ? SPD(q) * Math.min(1, 1.6 - 1.6 * u) : 0;
            const low = p.el ? (p.y + y + SZ * s / 2 - p.rim) / s : 0;   // 还有多少在箱口下面，那截照旧被箱身挡着
            K.push({ transform: 'translate(' + P(x) + 'px,' + P(y) + 'px) rotate(' + r + 'rad) scale(' + (s * (1 + 0.26 * v)).toFixed(3) + ',' + (s * (1 - 0.1 * v)).toFixed(3) + ') rotate(' + -r + 'rad)', clipPath: 'inset(-4px -4px ' + P(q < 0.5 && low > 0 ? low : -4) + 'px)', opacity: k === M ? 0.2 : 1 });
          }
          if (p.el) p.el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, delay, fill: 'forwards' });
          f.animate(K, { duration: dur, delay, easing: 'linear', fill: 'forwards' }).onfinish = () => { f.remove(); if (!fl.stop) bump(); };
        });
      }
      function flyOut() {   // 从余额的图标上原地浮起一点点，沿一条很浅的弧线飞走。2026-12-25 试过换成 flyGain 那套，用户嫌「动作太快了」，要保持这样
        const ex = x1 - x0, ey = y1 - y0, L = Math.hypot(ex, ey) || 1, nx = -ey / L, ny = ex / L;   // 法向：几枚往两边错开
        const io = (u) => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        const lift = Math.min(36, 10 + L * 0.08);
        for (let i = 0; i < N; i++) {
          const f = document.createElement('i');
          f.className = 'gzme-flyb';
          f.innerHTML = '<span>' + COIN + '</span>';
          f.style.left = (x0 - SZ / 2) + 'px'; f.style.top = (y0 - SZ / 2) + 'px';
          document.body.appendChild(f); fl.els.push(f);
          const j = (i - (N - 1) / 2) * 5 + (Math.random() - 0.5) * 4;   // 几枚之间轻轻错开，不各奔东西
          const cx = ex / 2 + nx * j, cy = ey / 2 + ny * j - lift, up = 8;
          const K = [{ transform: 'translate(0px,0px) scale(.7)', opacity: 0, offset: 0 },
            { transform: 'translate(0px,' + (-up) + 'px) scale(1.05)', opacity: 1, offset: 0.16 }];
          const M = 12;
          for (let k = 1; k <= M; k++) {
            const u = io(k / M), x = 2 * u * (1 - u) * cx + u * u * ex, y = (1 - u) * (1 - u) * -up + 2 * u * (1 - u) * cy + u * u * ey;
            K.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + (1.05 - 0.35 * u * u).toFixed(3) + ')', opacity: k === M ? 0.2 : 1, offset: 0.16 + 0.84 * k / M });
          }
          const dur = 640 + Math.min(160, L * 0.25), delay = i * 65;
          const an = f.animate(K, { duration: dur, delay, easing: 'linear', fill: 'both' });
          setTimeout(() => { if (!fl.stop) bump(); }, delay + dur * 0.16);
          an.onfinish = () => f.remove();
        }
      }
    }
    function refresh() {
      held = 0; heldRun++;
      paintChip();
      if (panel && panel.isConnected) {
        const b = panel.querySelector('.gzmp-body'), y = b.scrollTop;
        b.innerHTML = bodyHtml(); b.scrollTop = y;
        if (LG) LG.mount();
        watchBal();
      }
    }

    /* ───── 进入页的小猪进度条 ─────
     * 照百变小咪的毛线：照旧读 .gz-cover-load i 的 scaleX（gongzhu.js 不用改写法）；
     * 慢（2.5 秒还在加载）：小猪跑得慢了、底下淡入信号 + 重试；断网（offline）：线松下来、小猪趴下睡着冒 z，重试键变红。
     * 本机看样子：?gzcover=b&gzload=slow|bad 停在加载页 */
    function makeLoader() {
      const old = cover.querySelector('.gz-cover-load'), bar = old && old.querySelector('i');
      if (!bar) return null;
      // 直的进度条 + 游戏里那只猪头（画法在 gongzhu-pig.js runner）
      const RUN = root.GongzhuPig && A.pigHead ? root.GongzhuPig.runner(A.pigHead) : null;
      let wrap = document.createElement('div');
      wrap.className = 'gzld';
      wrap.innerHTML = '<div class="gzld-t"><svg aria-hidden="true"><path class="r" fill="none" stroke="rgba(29,27,24,.12)" stroke-width="2" stroke-linecap="round"/>' +
        '<path class="l" fill="none" stroke="#b4392c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><g class="p"><g class="gzld-pig">' + (RUN ? RUN.html : MINI_PIG) + '</g></g></svg></div>' +
        '<div class="gzld-row"><span class="gzld-two">' + ICONS.signal + ICONS.off + '</span><button type="button" class="gzld-retry" aria-label="重试">' + ICONS.retry + '</button></div>';
      // 首屏已经画着同一条：接着用，从它走到的地方往前走；不是同一只猪（?gzpigs=0）才换成新画的
      const HOP = window.GZ_LD && window.GZ_LD.hop ? window.GZ_LD : null;   // ?gzbar=a|b：首屏那条自己会走，这里只把进度告诉它
      const first = old.querySelector('.gzld'), at = window.GZ_LD && !HOP ? window.GZ_LD.stop() : 0.12;
      if (HOP) wrap = first;
      else if (first && sameArt(first.querySelector('.gzld-pig'), wrap.querySelector('.gzld-pig'), '进度条的猪')) wrap = first;
      else { if (first) first.remove(); old.appendChild(wrap); }   // 放在原来那条细条里面：显示 / 隐藏跟着它走（data-cover-step="load"）
      old.classList.add('gzld-host');
      const svg = wrap.querySelector('svg'), rail = wrap.querySelector('.r'), line = wrap.querySelector('.l'), pig = wrap.querySelector('.p');
      const St = { p: at, pT: at, k: 0, kT: 0, kV: 0, W: 0, t: 0, on: false };
      const Y = 30;
      const f2 = (n) => Math.round(n * 10) / 10;
      // 线：微微起伏；k = 0 绷着 → 1 松掉往下垂（线头始终接在小猪脚下）
      function lineD(px, k) {
        if (RUN) return 'M4 ' + Y + 'H' + f2(px);
        let d = '';
        for (let x = 0; x <= px + 0.01; x += 3) {
          const base = Y + 1.1 * (Math.sin(x / 19) * 0.7 + Math.sin(x / 8 + 1) * 0.3);
          const u = px ? x / px : 0;
          d += (x ? 'L' : 'M') + f2(x) + ' ' + f2(base + k * 8 * Math.sin(Math.PI * u) + k * 5 * u * u);
        }
        return d;
      }
      function measure() {
        const w = wrap.querySelector('.gzld-t').clientWidth;
        if (!w) return false;
        if (w !== St.W) { St.W = w; svg.setAttribute('viewBox', '0 -6 ' + w + ' 50'); rail.setAttribute('d', lineD(w - 4, 0)); }
        return true;
      }
      function draw() {
        const W = St.W - 30, px = Math.max(0, Math.min(1, St.p)) * W + 14;
        line.setAttribute('d', lineD(px, Math.max(0, St.k)));
        pig.setAttribute('transform', 'translate(' + f2(px) + ' ' + f2(RUN ? Y + RUN.y : Y - 13 + St.k * 5) + ')');
      }
      function frame(now) {
        if (!wrap.isConnected || !measure()) { St.on = false; return; }
        const dt = Math.min(50, now - (St.t || now)) / 1000; St.t = now;
        St.p += (St.pT - St.p) * Math.min(1, dt * 5);
        const acc = (St.kT - St.k) * 60 - St.kV * 9; St.kV += acc * dt; St.k += St.kV * dt;
        draw();
        if (Math.abs(St.pT - St.p) < 0.001 && Math.abs(St.kT - St.k) < 0.002 && Math.abs(St.kV) < 0.002) { St.on = false; return; }
        requestAnimationFrame(frame);
      }
      function kick() {
        if (HOP) return;
        if (reduce()) { St.p = St.pT; St.k = St.kT; if (measure()) draw(); return; }
        if (St.on) return;
        St.on = true; St.t = 0; requestAnimationFrame(frame);
      }
      const readBar = () => { const m = /scaleX\(([\d.]+)\)/.exec(bar.style.transform || ''); St.pT = m ? +m[1] : 0.12; if (HOP) HOP.go(St.pT); else kick(); };
      readBar();
      new MutationObserver(readBar).observe(bar, { attributes: true, attributeFilter: ['style'] });
      const api = {
        slow() {
          if (wrap.classList.contains('is-bad')) return; wrap.classList.add('is-slow');
          const h = wrap.querySelector('.gzld-hop'); if (h) h.addEventListener('animationiteration', () => wrap.classList.toggle('is-idle', wrap.classList.contains('is-slow')), { once: true });   // 猪落了地再换成「跳一下歇一会儿」，不然半空里会一下子掉下来
        },
        bad() { wrap.classList.add('is-bad'); wrap.classList.remove('is-slow', 'is-idle'); St.kT = 1; kick(); },
        calm() { wrap.classList.remove('is-slow', 'is-bad', 'is-idle'); St.kT = 0; kick(); },
      };
      wrap.querySelector('.gzld-retry').addEventListener('click', () => location.reload());
      const loading = () => !old.hidden && !cover.hidden;
      setTimeout(() => { if (loading()) api.slow(); }, 5000);   // 2026-12-13：2.5 秒太早（服务器醒过来就要 2–3 秒），美国这边也常冒 WiFi 图标，像网不好
      if (navigator.onLine === false) api.bad();
      root.addEventListener('offline', () => { if (loading()) api.bad(); });
      root.addEventListener('online', () => { if (loading()) api.calm(); });
      // 本机看样子：停在加载页
      const pv = new URLSearchParams(location.search).get('gzload');
      if (pv === 'slow' || pv === 'bad' || pv === 'run') {
        const hold = () => {
          cover.querySelectorAll('[data-cover-step]').forEach((x) => { x.hidden = x.dataset.coverStep !== 'load'; });
          if (pv !== 'run') bar.style.transform = 'scaleX(0.58)';
        };
        hold();
        let n = 0;
        const iv = setInterval(() => { hold(); if (++n > 400) clearInterval(iv); }, 50);
        if (pv === 'slow') api.slow(); else if (pv === 'bad') api.bad();
        if (pv === 'run') { let v = 0.05; setInterval(() => { v = v > 1 ? 0.05 : v + 0.04; bar.style.transform = 'scaleX(' + v.toFixed(2) + ')'; }, 120); }
      }
      kick();
      return api;
    }

    // 一盘打完的领奖台（gongzhu.js showFinal，?gzend=b）用：读余额、记一笔、飞金币
    function pay(n, why, r) { const s = read(); if (RELIEF && n < 0) n = Math.max(n, -Math.max(0, s.coins)); s.coins += n; s.led.push(r ? { t: Date.now(), why, n, r } : { t: Date.now(), why, n }); if (!write(s)) return false; ledTrk(s, why, n); paintChip(); return s.coins; }
    /* 积分不够：一张小卡——大金币、余额 / 门槛的进度条，两个键：去签到（开「我的」）/ 去入门场 */
    function low(tier, toEasy, go) {
      if (RELIEF) { broke({ mode: 'start', tier, go, alt: toEasy }); return; }
      const need = (ROOMS[tier] || ROOMS.normal).min, have = read().coins;
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzme-low';
      m.innerHTML = '<div class="gzmp-rc" role="dialog" aria-label="猪币不够"><div class="gzme-low-coin">' + COIN + '</div>' +
        '<b class="gzme-low-t">' + ROOM_NAME[tier] + '场 ' + fmt(need) + '</b>' +
        '<div class="gzme-low-bar"><i style="width:' + Math.min(100, Math.round(have / need * 100)) + '%"></i></div>' +
        '<span class="gzme-low-n">' + COIN + fmt(have) + '</span>' +
        '<div class="gzmp-ra"><button type="button" class="gzmp-btn" data-sign>' + ICONS.cal + '签到</button><button type="button" class="gzmp-btn is-pri" data-easy>去入门场</button></div></div>';
      document.body.appendChild(m);
      const card = m.querySelector('.gzmp-rc');
      card.animate([{ transform: 'scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.3,.8,.4,1)' });
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.target === m) { m.remove(); return; }
        if (e.target.closest('[data-sign]')) { m.remove(); open('sign'); return; }
        if (e.target.closest('[data-easy]')) { m.remove(); if (toEasy) toEasy(); }
      });
    }
    // 余额不到 1 万时输的减半（取整到百）——按扣之前的余额算
    const half = (n) => (n < 0 && read().coins < 10000 ? -H(-n / 2) : n);
    /* ?gzrelief=b（2026-12-12 预览，用户：一盘打到一半松露不够了、开局不够时都没有提示）——照百变小咪「小鱼干不够了」：
     *  · 松露最低输到 0，不倒欠：一局 / 名次 / 中途离开要扣的比余额多，只扣到 0（floor）
     *  · 救济粮：余额不到 3,000（够不着普通场）可以领，每次 +1,000，一天 3 次：从 0 领满三次刚好够回普通场
     *    （2026-12-24 用户定，原来每次 3,000：只补最基本的开局，不能领了去商店买东西）
     *  · 三处弹同一张卡（broke）：开局点了够不着的场 / 打完一盘点「再来一盘」不够这一场（以前悄悄换到入门场）/ 一盘中途输到 0。
     *    卡上：余额（/ 这一场的门槛）+ 一张任务单「领救济粮 · 每日签到」；领够了主键变「开始」，中途的主键一直是「下一局」 */
    const floor = (n) => (RELIEF && n < 0 ? Math.max(n, -Math.max(0, read().coins)) : n);
    const RL_EACH = 1000, RL_DAY = 3, RL_UNDER = ROOMS.normal.min;
    function reliefInfo(s) {
      const rl = s.rl || {}, used = rl.d === today() ? rl.n | 0 : 0, first = !rl.f;
      return { first, amt: RL_EACH, left: Math.max(0, RL_DAY - used), ad: AD && used >= 1, need: s.coins < RL_UNDER };   // 每天第一次免费，后两次看广告
    }
    // 「福利」那栏的红数字：救济粮这会儿能不能白领（不用看广告的那次）
    const rlFree = (s) => { if (!(TKS && AD && ADP && RELIEF)) return 0; const r = reliefInfo(s); return r.need && r.left > 0 && !r.ad ? 1 : 0; };
    function claimRelief() {
      const s = read(), r = reliefInfo(s);
      if (!r.need || !r.left) return 0;
      const rl = s.rl || (s.rl = {});
      if (r.first) rl.f = 1;
      if (rl.d !== today()) { rl.d = today(); rl.n = 0; }
      rl.n = (rl.n | 0) + 1;
      s.coins += r.amt; s.led.push({ t: Date.now(), why: '救济粮', n: r.amt });
      if (!write(s)) return -1;
      ledTrk(s, '救济粮', r.amt); paintChip();
      return r.amt;
    }
    /* 第二轮（2026-12-12 用户）：
     *  · 一盘中途要够「输一局最多输的」才能打下一局（普通 500、高手 1,500、大师 2,500；入门场不拦）——入场门槛只在开局查，中途允许往下输、再赢回来；
     *    不够时结算页和卡上的「下一局」变灰，点了摇头，领够了才亮
     *  · 开局点了够不着的场：有办法补（救济粮还能领 / 今天没签到）时「开始」不变灰，下面一行写「松露不够，先领救济粮」，点了弹卡；
     *    一点办法都没有才变灰、点了摇头 */
    const MID_LINE = { easy: 0, normal: 500, hard: 1500, master: 2500 };
    const midLine = (t) => MID_LINE[t] || 0;
    const signedToday = (s) => signedOn(s, today());
    // 还能怎么补：'relief' 救济粮能领 / 'sign' 今天还没签到 / '' 没办法了
    function way() { const s = read(), r = reliefInfo(s); return r.need && r.left ? 'relief' : !signedToday(s) ? 'sign' : ''; }
    function shake(el) { if (!el) return; el.classList.remove('gzrl-shake'); void el.offsetWidth; el.classList.add('gzrl-shake'); setTimeout(() => el.classList.remove('gzrl-shake'), 420); }
    // 卡上当场领救济粮（broke）：要看广告的先看，猪币落进碗里、飞进余额，过一会儿整张重画
    function relIn(m, b, o) {
      if (AD && reliefInfo(read()).ad && !b.dataset.seen) { rewarded('relief').then((ok) => { if (ok && b.isConnected) { b.dataset.seen = '1'; b.click(); } }); return; }
      const from = read().coins, amt = claimRelief();
      if (amt < 0) { o.close(); full(); return; }
      if (!amt) { o.draw(); return; }
      o.got();   // 金币落进碗里，进度条跟着长
      const host = b.parentNode;
      b.replaceWith(Object.assign(document.createElement('em'), { textContent: '已领取' }));
      const pill = m.querySelector('.gzrl-pill');
      flyCoins(host, pill, from, from + amt);
      setTimeout(() => { if (m.isConnected) o.draw(); }, 1400);
    }
    /* 猪币不够的弹窗（2026-12-25 用户嫌「小气、窄」，重排）：宽一圈，上半截一幕景，猪扒着碗坐在坡上、耳朵高出弹窗上沿（同商店购买弹窗）；
     * 下面一条 = 现在有多少（金色按比例涨）+ 斜着接上的这一场要多少；每条办法前面放它自己的图标，只有当场能领的是红键；最底下「取消 | 主键」并排。
     * 领够了：天放晴、太阳升起来、猪抬头笑（.is-ok）。broke 和 poor 共用 */
    function rlShell(title, body, art) {
      return '<div class="gzmp-rc gzps-k is-dim" role="dialog" aria-label="' + title + '">' + root.GZPop.scene() +   // 那幕景和别的弹窗共用（gongzhu-pop.js）
        '<div class="gzart">' + (ART ? art : COIN) + '</div><div class="gzrl-bd">' + body + '</div></div>';
    }
    const rlPart = (have, need) => (need ? Math.min(100, Math.round(have / need * 100)) : 100) + '%';
    const RLC = /[?&]gzmix=0\b/.test(location.search) ? '' : COIN;   // 右边那个数也是猪币，前面放一枚（2026-12-25 用户）；和商店搭配预览一起上线，同一个回旧开关
    const rlBar = (have, need, nm, low) => '<div class="gzrl-bar"><span class="l"><i style="width:' + rlPart(have, need) + '"></i><span class="gzrl-pill' + (low ? ' is-low' : '') + '">' + COIN + '<b data-coins>' + fmt(have) + '</b></span></span>' +
      (need ? '<span class="r' + (nm.length > 5 && RLC ? ' is-long' : '') + '">' + nm + ' ' + RLC + '<b>' + fmt(need) + '</b></span>' : '') + '</div>';
    const rlIc = (k) => '<i class="ic" aria-hidden="true">' + (k === 'relief' ? root.GZIC.bowl() : root.GZIC.big(k)) + '</i>';
    const rlPop = (m) => root.GZPop.pop(m.querySelector('.gzmp-rc'));
    /* o = { mode: 'start' | 'mid', tier, go（开始 / 下一局）, alt(k)（去够得着的最高一场 k）, cancel } */
    function broke(o) {
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzme-low gzrl';
      document.body.appendChild(m);
      const need = o.mode === 'mid' ? midLine(o.tier) : (ROOMS[o.tier] || ROOMS.normal).min;
      let got = 0, okd = false, altK = 'easy', tried = o.mode === 'mid';   // 中途（2026-12-12 用户）：弹出时「下一局」就是灰的，领够了才亮
      const close = () => { stopFly(m); m.remove(); paintChip(); if (o.closed) o.closed(); };
      const inBowl = (ok) => (ok ? 5 : [0, 1, 2, 4][Math.min(3, got)]);   // 碗里几枚：领一次多一点，够了才满；画和落币共用，重画时不会忽多忽少
      // 刚领到：猪币落进碗里、进度条涨；够了就在猪笑起来的那一下放晴
      function gain() {
        const had = inBowl(okd); got++;
        const c = read().coins, ok = c >= need, art = m.querySelector('.gzart'), bar = m.querySelector('.gzrl-bar .l > i');
        if (ART && !okd) {   // 早就够了、又多领一次：碗本来就满着，猪也笑着，不用再演
          const an = () => ['.gzart-sigh', '.gzart-tear'].map((x) => { const e = art.querySelector(x); return e && e.getAnimations ? e.getAnimations()[0] : null; }), t = an().map((x) => x && x.currentTime);
          art.innerHTML = reliefArt(ok, true, inBowl(ok), had);
          an().forEach((x, i) => { if (x && t[i] != null) x.currentTime = t[i]; });   // 叹气、掉眼泪接着刚才那一刻，换画时不跳
        }
        if (bar) bar.style.width = rlPart(c, need);
        const used = RL_DAY - reliefInfo(read()).left, br = m.querySelector('.gzrl-tasks .br');
        if (br) { br.firstElementChild.style.width = rlPart(used, RL_DAY); br.nextElementSibling.textContent = used + ' / ' + RL_DAY; }
        if (ok) setTimeout(() => m.firstElementChild.classList.add('is-ok'), 500 + (inBowl(true) - had - 1) * 120);
      }
      function draw() {
        const s = read(), r = reliefInfo(s), ok = s.coins >= need;
        altK = ['master', 'hard', 'normal', 'easy'].find((k) => s.coins >= ROOMS[k].min) || 'easy';   // 不够这一场时：去够得着的最高一场
        const title = ok ? (o.mode === 'mid' ? '接着打下一局！' : '开始新的一盘！') : s.coins > 0 ? '猪币不够了' : '猪币输光了';
        const row = (name, done, act) => '<p>' + rlIc(act) + '<span>' + name + '</span>' + (done ? '<em>' + done + '</em>' : '<button type="button" data-rl="' + act + '"' + (act === 'relief' ? ' class="is-go' + (r.ad ? ' is-watch' : '') + '"' : '') + '>' + (act === 'relief' ? (r.ad ? PLAY + (ADP ? '看广告' : '领取') : '领取') : '前往') + '</button>') + '</p>';
        // 2026-12-24 救济粮一次只发 1,000，领一次常常还不够：写上每次多少、今天领到第几次；没够之前猪还是发愁的
        // 2026-12-25 用户：第几次也画成任务页那种进度条。领完了也留着，不然刚涨一格就没了
        const used = RL_DAY - r.left, rows = (r.need || got ? row('领救济粮<small>' + COIN + '<b>+' + fmt(r.amt) + '</b><span class="br"><i style="width:' + rlPart(used, RL_DAY) + '"></i></span><em class="n">' + used + ' / ' + RL_DAY + '</em></small>', !r.need ? '已领取' : !r.left ? '已领完' : '', 'relief') : '') +
          row('每日签到', signedToday(s) ? '已完成' : '', 'sign') +
          (news().day > 0 ? row('每日任务', '', 'task') : '');   // 有达成没领的任务才列
        const pri = (off, k, t) => '<button type="button" class="gzmp-btn is-pri' + (off ? ' is-off' : '') + '" data-rl="' + k + '">' + t + '</button>';
        const body = '<b class="gzme-low-t">' + title + '</b>' +
          rlBar(s.coins, need, o.mode === 'mid' ? '下一局' : ROOM_NAME[o.tier] + '场', !(ok && s.coins > 0)) +
          '<div class="gzrl-tasks">' + rows + '</div>' +
          '<div class="gzrl-acts"><button type="button" class="gzmp-btn" data-rl="x">取消</button>' + (o.mode === 'mid' ? pri(!ok && tried, 'go', '下一局')
            : ok ? pri(false, 'go', '开始')
            // 2026-12-12 用户：救济粮还能领时，主键是灰的「开始」（不先给「去入门场」，免得玩家直接去了入门场、不知道有救济粮）；领够了变红
            : r.need && r.left ? pri(true, 'go', '开始')
            : o.alt ? pri(false, 'alt', '去' + ROOM_NAME[altK] + '场') : '') + '</div>';
        const rc = m.firstElementChild;
        if (!rc) { m.innerHTML = rlShell(title, body, reliefArt(ok, false, inBowl(ok))); rlPop(m); } else {   // 画着的猪留着不重画（刚落完币就是这个样子），只换下面的字和键
          rc.setAttribute('aria-label', title); rc.lastElementChild.innerHTML = body;
          if (ok && !okd) {
            rc.querySelector('.gzme-low-t').animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
            const b = rc.querySelector('.gzrl-acts .is-pri'); if (b) b.animate([{ backgroundColor: '#c9c2b5', borderColor: '#c9c2b5', boxShadow: '0 0 0 #7a1e1a' }, {}], { duration: 320, easing: 'ease-out' });   // 主键从灰的亮成红的
          }
        }
        m.firstElementChild.classList.toggle('is-ok', ok); okd = ok;
      }
      draw();
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.target === m) { close(); if (o.cancel) o.cancel(); return; }
        const b = e.target.closest('[data-rl]');
        if (!b) return;
        const k = b.dataset.rl;
        if (k === 'x') { close(); if (o.cancel) o.cancel(); return; }
        if (k === 'go') { if (read().coins < need) { tried = true; b.classList.add('is-off'); shake(b); return; } close(); if (o.go) o.go(); return; }
        if (k === 'alt') { close(); if (o.alt) o.alt(altK); return; }
        if (k === 'sign' || k === 'task') { close(); open(k); return; }
        if (k === 'relief') relIn(m, b, { close, draw, got: gain });
      });
    }
    /* 商店 / 会员中心猪币不够（2026-12-24 用户：键上别写「还差多少」，写「余额不足」；再弹窗告诉他怎么赚，「授人以渔」）。
     * 和开局不够的 broke 同一张卡：现在有多少 / 要多少，下面写清今天还能得多少，点「前往」就到那一页；今天做完的写「已完成」。
     * 用户第二轮：看广告本来就在任务页里，并进「每日任务」不单列；不写「第一名」（拿不拿得到没法保证），只给一颗「去对局」。
     * 这里不发救济粮：它是给输光了接着打牌用的，商店不救济（2026-12-13 用户定，12-24 又提醒过）。
     * o = { why, need, back（返回那一页时）, leave（回主页面打牌时） } */
    function poor(o) {
      const s = read(), t = today(), a = s.adt && s.adt.d === t ? s.adt.n | 0 : 0;
      const tk = tasksToday().reduce((n, x) => n + (s.tasks && s.tasks[x[0]] === t ? 0 : vpTk(x[2])), 0) + tkzSt(s).reduce((n, z) => n + (z.st === 'got' ? 0 : vpTk(z.c)), 0) + (AD ? vpTk(ADT_AMT) * Math.max(0, ADT_N - a) : 0);
      const row = (name, n, act, most) => '<p>' + rlIc(act) + '<span>' + name + (n ? '<small>' + (most ? '最多' : '') + COIN + '<b>+' + fmt(n) + '</b></small>' : '') + '</span>' + (n ? '<button type="button" data-w="' + act + '">前往</button>' : '<em>已完成</em>') + '</p>';
      const m = document.createElement('div');
      m.className = 'gzmp-mask gzme-low gzrl gzrl-ways';
      m.innerHTML = rlShell('猪币不够了', '<b class="gzme-low-t">猪币不够了</b>' + rlBar(s.coins, o.need, o.why, true) +
        '<div class="gzrl-tasks">' + row('每日签到', signedToday(s) ? 0 : vpShow(signAmt(s.streak + 1)), 'sign') + row('每日任务', tk, 'task', 1) + '</div>' +
        '<div class="gzrl-acts"><button type="button" class="gzmp-btn gzrl-x">取消</button><button type="button" class="gzmp-btn is-pri" data-w="play">去对局</button></div>', reliefArt());
      document.body.appendChild(m); rlPop(m);
      m.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = (e.target.closest('[data-w]') || { dataset: {} }).dataset.w;
        if (!k && e.target !== m && !e.target.closest('.gzrl-x')) return;
        m.remove();
        if (k === 'play') o.leave(); else if (k) open(k, o);
      });
    }
    // 状态快照（打开页面时、离开页面时各拍一张）：松露、连签、今天签没签、任务达成没领 / 已领、打完几盘、教程学没学
    if (root.GongzhuTrack) root.GongzhuTrack.setSnap(() => {
      const s = read(), t = today(), sm = summary();
      let tr = 0, tc = 0;
      try {
        const ts = taskState(sm);
        tasksToday().forEach(([k]) => { const [have, need] = ts[k] || [0, 1]; if (s.tasks && s.tasks[k] === t) tc++; else if (have >= need) tr++; });
      } catch (_) { /* */ }
      const ls = (k) => { try { return localStorage.getItem(k) ? 1 : 0; } catch (_) { return 0; } };
      try { root.GongzhuTrack.own(A.profile().nick); } catch (_) { /* */ }
      return { ac: !!(root.SiteAuth && root.SiteAuth.isLoggedIn()), vp: VIP(), c: realC(s), sk: s.streak, sg: signedOn(s, t), tr, tc, g: sm ? sm.games : 0, tb: ls('gz.tut.v1'), ta: ls('gz.tutadv.v1') };
    });
    const econ = ECON ? { ROOMS, ROOM_NAME, ROUND_OPTS, roundPay, fee, prize, teamPay, teamPrize, half, floor, relief: RELIEF, poorArt: () => (ART ? reliefArt() : ''), broke, way, midLine, shake, locked: (k) => read().coins < (ROOMS[k] || ROOMS.normal).min, low, coin: COIN, lockIc: ICONS.lock } : null;
    /* 2026-12-13 会员中心「按你最近的玩法」：最近 14 天（新号按实际天数）每天的 签到所得 / 任务所得 / 打满几局 / 商店外观花了多少，
     * 全从流水 s.led 里数（不含「会员加成」那几笔），shop-pv 拿去估开通后一个月能省多少 */
    function habit(n) {
      const s = read(), now = dayAt(Date.now()), led = s.led || [];
      if (!led.length) return [];
      const first = Math.min.apply(null, led.map((x) => dayAt(x.t)));
      const span = Math.max(1, Math.min(n || 14, now - first + 1)), tkN = new Set(TASKS.concat(TASKS_B).map((x) => x[1]));
      const days = Array.from({ length: span }, () => ({ sg: 0, tk: 0, r: 0, shop: 0 }));
      // 奖励收紧（12-24）以前那几天的流水是旧数，估以后一个月要按现在的数算（只往小折，不往大）
      const sm = WK ? streakMap(signedDays(s), now) : null, tkP = WK ? new Map(TASKS_D.map((x) => [x[1], x[2]])) : null;
      const pr = (x) => !WK ? x.n : Math.min(x.n, SIGN_WHY.test(x.why) ? signAmt(sm.get(dOf(x)) || 1) - (x.why === '连签补差' ? SIGN[0] : 0) : tkN.has(x.why) ? tkP.get(x.why) || 0 : /完成 \d/.test(x.why) ? TKZ[0][1] : /^任务宝箱/.test(x.why) ? TKZ[1][1] : x.n);
      led.forEach((x) => {
        const i = now - dayAt(x.t); if (i < 0 || i >= span) return; const o = days[i];
        if (SIGN_WHY.test(x.why) || x.why === '签到宝箱') o.sg += pr(x); else if (tkN.has(x.why) || /^任务宝箱/.test(x.why)) o.tk += pr(x);
        else if (/场第 \d+ 局/.test(x.why)) o.r++; else if (/^商店 · /.test(x.why) && x.n < 0) o.shop -= x.n;
      });
      return days;
    }
    // sizeRef：牌局设置（gongzhu.js showSettings，?gztime=b）也摆这块手牌参照
    if (MDR) setTimeout(mdBase, 0);
    const api = { open, poor, edit, news, refresh, tkOrd, paintChip, loader, COIN, PLAY, coins: () => read().coins, pay, fly: flyCoins, chestCoins, setCoins, stopFly, econ, sizeRef, size: { now: sizeNow, u: refU, card: refCard, hand: sizeHand, bind: bindSettings }, habit, mkLeft: () => mkLeftN(read()), medals: mdRun, medalsOwed: () => mdOwed(), gotCoins, redeemArt, redeem, code: { use: codeUse, find: codeFind, log: codeLog, vip: gotVip, off: codeOff }, ledger: LG ? () => LG.open() : null };
    api.led = () => read().led || [];   // 会员中心「收益明细」从账上一笔笔找（gongzhu-shop-pv.js）
    root.GongzhuMePv.api = api;
    return api;
  }

  root.GongzhuMePv = { install };
})(window);
