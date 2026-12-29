/* 拱猪 · 牌桌互动（window.GongzhuSocial）：点别人头像扔道具、顶栏聊天键说一句，大家都看得到。
 * 画法 = 甲·贴纸卡通（2026-11-11 用户挑定）：和联机头像同一种画法（墨点眼 + 白高光 + 腮红），外圈奶油白贴纸描边。
 * 动画 = 温和档；聊天 = 说话人头像旁的气泡，停 3 秒淡出。
 * 本模块只管画和交互，不管网络：牌桌（gongzhu.js）给几个钩子——座位的头像元素、名字、怎么发出去、是不是机器人。
 * 单机：机器人挨了道具，有时回一句、偶尔扔回来（autoBots）；联机里机器人的反应由服务器发（见 backends/urge/api/gongzhu.js emote）。 */
(function () {
  'use strict';

  // 多语言：百变小咪的页面里有 ZhamaoRules.T（App 换繁体 / 英文用）；拱猪页面没有，原样用简体
  const T = (window.ZhamaoRules && window.ZhamaoRules.T) || ((k, zh, v) => (v ? zh.replace(/\{(\w+)\}/g, (m, x) => (v[x] != null ? String(v[x]) : m)) : zh));
  // 送羊（2026-12-22 用户同意上线，默认；?gzsheep=0 回旧版）。送猪那只猪还是最初的画法（照牌桌改长相试过，用户嫌丑），只去掉背上的礼物丝带和红蝴蝶结
  const GZSHEEP = new URLSearchParams(location.search).get('gzsheep') !== '0';
  const PROP_KEYS = ['flower', 'coffee', 'water', 'rooster', 'clap', 'pig'];
  const PROP_NAMES = { flower: '献花', coffee: '咖啡', water: '泼水', rooster: '叫醒', clap: '鼓掌', pig: '送猪' };
  const LINES = ['大家好呀', '这把我不当猪', '猪在谁手里？', '手下留情', '快点出吧，猪都睡着了', '好牌！', '又是我吃红桃……', '运气来了挡不住'];
  const REPLY = {
    flower: ['谢谢老板！', '受宠若惊'], coffee: ['好烫好烫！', '提神了，谢了'], water: ['别泼了！', '我湿透了……'],
    rooster: ['醒了醒了！', '吓我一跳'], clap: ['过奖过奖', '低调低调'], pig: ['这猪我不要！', '猪还给你'],
  };
  /* ?gzpop=b（2026-12-08 预览）：不让自己写字（上线后自己写要过内容审查），换成一大串现成的话；样子照百变小咪（墨边小气泡词条） */
  // 一行三句（共 13 个字）或两句（共 15 个字），刚好排满 300 宽的框；改词时照这个字数配对（词条再用 flex-grow 吃掉剩的几像素）
  const LINES_B = [   // 2026-12-08 用户：30 句太多，精简到 17 句
    '大家好呀', '来啦来啦', '再来一盘？',
    '快点出吧，猪都睡着了', '等我想一下',
    '这把说什么也不当猪', '猪在谁手里？',
    '羊归我啦', '谁有变压器？', '好牌！',
    '我要收全红！', '大家一起拦他收全红',
    '又是我吃红桃……', '运气来了挡不住',
    '厉害厉害', '手下留情', '稳住，能赢',
  ];
  const TEXT_MAX = 30;
  const COOLDOWN_MS = 2500;   // 和服务器一致：同一个人 2.5 秒内只能发一次
  /* 冷却看得懂（2026-12-22 用户选定上线，默认；?gzcd=0 回旧版）：我扔出去的动画整个播完（含落地后的余味）之前，对谁、用哪样都不能再扔——原来只锁 2.5 秒，
   * 动画有 2–5 秒，没播完就又能扔；锁着的时候点了也只是按钮轻轻一抖。现在锁到播完，点开谁的面板，道具都是灰的，颜色像钟表一样顺时针转回来，转满就能扔。
   * CD_LEN = 每样道具从扔出去到画面干净要多久（毫秒，实测），几套动画的按套数排；改了动画时长要跟着改 */
  const CD_LEN = {
    flower: [2200, 3650], water: [3000], rooster: [2400], clap: [2100], egg: [2900], hammer: [3700, 4600],
    pig: [3900, 3700, 4050], pigx: [4900, 3850, 5000], sheep: [4350, 5100, 4100], sheepx: [4500, 4250, 5050],
  };
  const CD_MIN = 2800;        // 说一句、短动画也至少歇这么久：比服务器的 2.5 秒略长，免得网络一抖被服务器退回
  const PREF_KEY = 'gz.social.v1';

  /* ───── 道具画（64×64）───── */
  const INK = '#1d1b18', CREAM = '#fffdf6';
  const circ = (cx, cy, r, c) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c + '"/>';
  const ell = (cx, cy, rx, ry, c, extra) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '"' + (extra || '') + '/>';
  const pth = (d, c) => '<path d="' + d + '" fill="' + c + '"/>';
  const stk = (d, c, w) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  const eye = (x, y, r) => circ(x, y, r, INK) + circ((x - r * 0.35).toFixed(2), (y - r * 0.38).toFixed(2), (r * 0.38).toFixed(2), '#fff');
  const blush = (x, y) => ell(x, y, 3.2, 2, '#f08f8f', ' opacity=".7"');
  function flower(cx, cy, ring, r, petal, center) {
    let s = '';
    for (let k = 0; k < 5; k++) {
      const a = (-90 + 72 * k) * Math.PI / 180;
      s += circ((cx + ring * Math.cos(a)).toFixed(2), (cy + ring * Math.sin(a)).toFixed(2), r, petal);
    }
    return s + circ(cx, cy, r * 0.82, center);
  }
  // 送猪的猪（2026-12-22 用户选定；?gzsheep=0 还是最旧的尖耳朵那只）：就是牌桌上那只坏猪（gongzhu.js pigNew）——黑桃、倒竖眉、红眼睛、獠牙、小红角、耳朵和配色都照它；
  // 五官按小图重画（线少、眼睛大），头身比例照送羊那只（用户：形象要和游戏里统一；头不能大）。改牌桌的猪时这只也要跟着改
  // 零件 class：gzp-la / gzp-lb 腿、gzp-tail 尾巴、gzp-ear、gzp-eye（眉毛和嘴也挂它，高兴时一起藏；它们不眨眼）、gzp-joy、gzp-mad
  function pigParts() {
    const P = '#f2a6b3', E = '#e0849a', D = '#d97a90', HI = '#fbc6cf', N = '#8e3348', L = '#3a2420';
    const ol = (w, c) => ' stroke="' + (c || E) + '" stroke-width="' + w + '" stroke-linejoin="round"';
    const path = (d, c, x) => '<path d="' + d + '" fill="' + c + '"' + x + '/>', mir = (h) => '<g transform="translate(90 0) scale(-1 1)">' + h + '</g>';
    const leg = (x, y, near) => '<rect x="' + x + '" y="' + y + '" width="4.9" height="8" rx="2.45" fill="' + (near ? P : D) + '"' + (near ? ol(1.3) : '') + '/>';
    const ear = pth('M40.2 22.2C38.4 18 33.4 17 31.8 18.8 30.2 21.2 31.8 26 35.8 28.2Z', '#e48a9c') + pth('M38.4 22.8C37.2 20 34 19 33 20.2 32.2 21.6 33.2 24.8 35.6 26.4Z', '#c96a80');
    const horn = pth('M39.4 22.2C37.6 19.6 37.8 16.8 40.1 15.4 39.8 17.8 40.8 19.8 42.6 20.8Z', '#a32c25');
    const iris = (x) => circ(x, 28.8, 1.35, '#b4392c') + circ(x, 28.8, 0.6, '#3a0d0d') + circ(x + 0.5, 28.3, 0.42, '#fff');
    return '<g class="gzp-tail">' + stk('M13 35c-3 .6-5.6-1-5-3.2.6-2 3.6-1.8 3.4.2-.2 1.8-3.2 2-5 .6', E, 2) + '</g>' +
      '<g class="gzp-lb">' + leg(22.4, 45.4) + leg(37.2, 45.4) + '</g><g class="gzp-la">' + leg(16.4, 45.8, 1) + leg(31.4, 45.8, 1) + '</g>' +
      path('M12 39.6C12 30.6 18.6 26 27.6 26S44.4 30.8 44.4 40 37.6 51 28.2 51 12 48.6 12 39.6Z', P, ol(1.4)) + stk('M17.6 32.4q3-3 6.8-3.6', HI, 1.9) +
      '<g class="gzp-head">' + ear + '<g class="gzp-ear">' + mir(ear) + '</g>' +
      ell(45, 29.6, 10.4, 9.4, P, ol(1.4)) + ell(42.6, 25.6, 5, 3, HI, ' opacity=".5"') + horn + mir(horn) +
      ell(38.6, 32.8, 1.9, 1.2, '#e9788d', ' opacity=".6"') + ell(52.6, 32.8, 1.9, 1.2, '#e9788d', ' opacity=".6"') +
      '<g class="gzp-eye">' + ell(41.6, 28.5, 2.7, 2, '#fff') + ell(49.6, 28.5, 2.7, 2, '#fff') + iris(42.1) + iris(49.1) + '</g>' +
      '<g class="gzp-eye" style="animation:none">' + stk('M38.9 25 43.6 27M52.3 25 47.6 27', L, 1.45) + stk('M42.6 36.3Q46.2 37.9 49.4 35.6', L, 1) + path('M47.2 36.7 48.2 38.6 49.1 35.9Z', '#fffaf3', ol(0.45, L)) + '</g>' +
      '<g class="gzp-joy">' + stk('M39.6 29Q41.6 26.4 43.6 29M47.6 29Q49.6 26.4 51.6 29', L, 1.3) + path('M42.4 35.8Q45.6 39.6 48.8 35.8Z', N, ol(0.8, L)) + '</g>' +
      '<g class="gzp-mad">' + stk('M38.6 24.6 43.9 27.4M52.6 24.6 47.3 27.4', L, 2) + '</g>' +
      pth('M45.6 20.9C46.7 22 47.7 22.7 47.7 23.7 47.7 24.5 47 24.9 46.4 24.6L46.1 24.2 46.3 25.4 44.9 25.4 45.1 24.2 44.8 24.6C44.2 24.9 43.5 24.5 43.5 23.7 43.5 22.7 44.5 22 45.6 20.9Z', '#231a20') +
      ell(45.6, 32.5, 4.4, 3, '#ea8fa2', ol(1, D)) + ell(44, 32.6, 0.78, 1.2, N) + ell(47.2, 32.6, 0.78, 1.2, N) + '</g>';
  }
  const DRAW = {
    flower: () =>
      pth('M23 31c-9-1-13-7-12-14 7 0 12 6 12 14Z', '#8cbf7f') + pth('M41 31c9-1 13-7 12-14-7 0-12 6-12 14Z', '#8cbf7f') +
      flower(21, 23, 4.6, 4.2, '#f29aa6', '#f8d35e') + flower(43, 23, 4.6, 4.2, '#f5b36b', '#f8d35e') +
      pth('M16 30h32L36 55.5a4 4 0 0 1-8 0Z', '#efd59b') + pth('M32 30h16L36 55.5a4 4 0 0 1-4 3.4Z', '#dfb96f') +
      flower(32, 15, 5, 4.8, '#e3625b', '#f8d35e') + eye(30, 14.6, 1.25) + eye(34, 14.6, 1.25) +
      pth('M32 33.5c-3-5-10-5-9-1 .8 2.6 5 2.6 9 1Zm0 0c3-5 10-5 9-1-.8 2.6-5 2.6-9 1Z', '#b4392c') + circ(32, 33.5, 2.6, '#b4392c') +
      stk('M30.5 35.5l-3 6M33.5 35.5l3 6', '#b4392c', 2.6),
    coffee: () =>
      ell(31, 52, 21, 4.6, '#e3d6c2') + stk('M44.5 30c8.5-1.5 10.5 10.5.5 13', '#5b7fae', 5) +
      pth('M16 26h30v13.5a13 12.5 0 0 1-13 12.5h-4a13 12.5 0 0 1-13-12.5Z', '#5b7fae') +
      ell(31, 26, 15, 4.2, '#86a3c9') + ell(31, 26.2, 12.2, 2.9, '#7a4a2c') +
      stk('M25 19c-3.5-3 3.5-5 0-9.5M36 19c-3.5-3 3.5-5 0-9.5', '#c8bba8', 3) +
      eye(26, 37, 2.4) + eye(36, 37, 2.4) + blush(22.5, 42) + blush(39.5, 42) + stk('M29 41.5q2 2 4 0', INK, 2.2),
    water: () =>
      pth('M24.5 21c-5-3-12-3-15 2.5-2 3.7.6 7 3.6 5.4.4 3.8 4.6 4.8 6.7 1.8 1.8 2.5 5.7 1.4 6-2.2Z', '#a9d8f2') +
      pth('M10 34c-1.6 2.6-1.6 4.2 0 4.8 1.6-.6 1.6-2.2 0-4.8ZM16.5 39c-1.8 3-1.8 4.8 0 5.6 1.8-.8 1.8-2.6 0-5.6ZM8 44c-1.3 2.1-1.3 3.4 0 4 1.3-.6 1.3-1.9 0-4Z', '#7cc0e8') +
      '<g transform="rotate(-35 36 38)">' + stk('M24 22c0-11 24-11 24 0', '#4f86b8', 3) +
      pth('M22 24h28l-3.6 25.5a3.4 3.4 0 0 1-3.4 2.9H29a3.4 3.4 0 0 1-3.4-2.9Z', '#6aa3d4') +
      '<rect x="20" y="20.5" width="32" height="6.5" rx="3.25" fill="#4f86b8"/>' +
      eye(31, 36, 2.3) + eye(41, 36, 2.3) + blush(28, 41) + blush(44, 41) + ell(36, 42.2, 1.8, 2.2, INK) + '</g>',
    rooster: () =>
      pth('M23 41c-11-3-15-14-10-22 2.5 8.5 7 12.5 12 14Z', '#3f5f8f') + pth('M22 44c-12 0-17-9-14-17 3.5 7 8 10 14 10.5Z', '#c9a96e') +
      pth('M23 47c-10 2.5-16-3-15-10 4.5 5 9 6.5 14.5 5.5Z', '#e0534a') + stk('M30 51v6h-3.5M37 51v6h3.5', '#e39a35', 3) +
      ell(34, 40.5, 15, 12, '#f7e3b5') +
      pth('M36 15.5c-1.6-5.4 4.2-6.6 5.4-2.2.6-5.2 6.8-4.4 5.6.8 3.2-2.8 7.2.4 4.2 4.4Z', '#e0534a') + circ(43, 25, 10, '#f7e3b5') +
      pth('M51 20.5l9.5 2.6-8.6 2.4Z', '#f0a93a') + pth('M51 26l7.6 3.2-7.4 1.6Z', '#f0a93a') +
      pth('M51.5 31c2.2 1.5 2.4 5-.4 5.4-2.4-.5-2.2-3.6.4-5.4Z', '#e0534a') +
      pth('M27 39.5c4.5-7 15-7 17.5 1.5-4.5 6.8-13.5 6.8-17.5-1.5Z', '#ecc98a') + eye(45.5, 23, 2.6) + blush(46, 29) +
      stk('M58 12.5l2.5-3.5M61 18.5h2.5M54.5 9l.6-4', '#c9a96e', 2.6),
    clap: () => {
      const g = '<rect x="13" y="20" width="13" height="28" rx="6.5" fill="#f6cda2"/>' +
        ell(25, 39, 3.4, 6.2, '#f6cda2', ' transform="rotate(-14 25 39)"') + stk('M17.5 22.5v6.5M21.5 22.5v6.5', '#e2a979', 2) +
        '<rect x="11.5" y="45" width="16" height="9" rx="3.5" fill="#3f5f8f"/>';
      const r = '<g transform="rotate(24 19 50)">' + g + '</g>';
      return stk('M32 13V6.5M24.5 15l-4-3.6M39.5 15l4-3.6', '#e9b949', 2.8) + stk('M9 24q-4 6-1 12M55 24q4 6 1 12', '#e9b949', 2.4) +
        r + '<g transform="translate(64 0) scale(-1 1)">' + r + '</g>';
    },
    pig: () => GZSHEEP ? pigParts().replace(/<g class="gzp-(joy|mad)">.*?<\/g>/g, '') :
      stk('M13.5 37c-5-1.6-3.6-7 0-5.4 2.4 1.1.4 4.4-2.6 3.2', '#e993a3', 2.6) +
      '<rect x="17.5" y="45" width="5.5" height="10" rx="2.75" fill="#e993a3"/><rect x="25" y="46" width="5.5" height="10" rx="2.75" fill="#e993a3"/>' +
      '<rect x="33" y="46" width="5.5" height="10" rx="2.75" fill="#e993a3"/><rect x="39.5" y="45" width="5.5" height="10" rx="2.75" fill="#e993a3"/>' +
      ell(30, 40, 17, 12, '#f4b2bd') + '<rect x="24" y="28.2" width="6" height="23.6" fill="#c9a96e"/>' +
      pth('M37 21 38.5 11 46 18.5Z', '#e0889a') + pth('M51 20 55 11 57 21Z', '#e0889a') + circ(46, 30, 11.5, '#f4b2bd') +
      ell(51.5, 34, 6.2, 4.6, '#ec97a6') + ell(49.6, 34, 1.3, 2, '#a94a5e') + ell(53.4, 34, 1.3, 2, '#a94a5e') +
      eye(42.5, 27.5, 2.3) + eye(51, 26.5, 2.3) + blush(39.5, 33.5) +
      pth('M27 28c-4.5-6-11-4.5-9 0 1.2 2.5 5.5 2.4 9 0Zm0 0c4.5-6 11-4.5 9 0-1.2 2.5-5.5 2.4-9 0Z', '#b4392c') + circ(27, 28, 2.6, '#b4392c'),
  };
  // 贴纸描边：整幅再画一遍，颜色全换成奶油白、描粗垫在底下；再往下垫一层淡淡的影子（别的游戏的道具也用它，见 zhamao-social.js）
  function sticker(body) {
    const border = body.replace(/fill="(?!none)[^"]*"/g, 'fill="' + CREAM + '"').replace(/stroke="[^"]*"/g, 'stroke="' + CREAM + '"').replace(/stroke-width="[^"]*"/g, 'stroke-width="7"');
    return '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<g transform="translate(32 33.6) scale(.86) translate(-32 -32)" opacity=".18"><g stroke="#5a4632" stroke-width="6" stroke-linejoin="round">' + border.split(CREAM).join('#5a4632') + '</g></g>' +
      '<g transform="translate(32 32) scale(.86) translate(-32 -32)"><g stroke="' + CREAM + '" stroke-width="6" stroke-linejoin="round">' + border + '</g>' + body + '</g></svg>';
  }
  const ART = {};
  PROP_KEYS.forEach((k) => { ART[k] = sticker(DRAW[k]()); });

  /* 扔出去时的样子（2026-12-08 用户同意上线，默认；?gzprop=0 回旧版；面板里的图标不变）：
   * 咖啡不带底下那层杯垫影子；水桶是正着拎的一满桶水、一滴不洒，到头顶才倒；公鸡、鼓掌飞的时候不带声音线，落到人旁边开叫 / 开拍才画上 */
  const COFFEE_SAUCER = ell(31, 52, 21, 4.6, '#e3d6c2');
  const ROOSTER_LINES = stk('M58 12.5l2.5-3.5M61 18.5h2.5M54.5 9l.6-4', '#c9a96e', 2.6);
  const CLAP_LINES = stk('M32 13V6.5M24.5 15l-4-3.6M39.5 15l4-3.6', '#e9b949', 2.8) + stk('M9 24q-4 6-1 12M55 24q4 6 1 12', '#e9b949', 2.4);
  const FLY_DRAW = {
    coffee: () => DRAW.coffee().replace(COFFEE_SAUCER, ''),
    water: () => '<g transform="translate(-4 2)">' + stk('M24 22c0-11 24-11 24 0', '#4f86b8', 3) +
      pth('M22 24h28l-3.6 25.5a3.4 3.4 0 0 1-3.4 2.9H29a3.4 3.4 0 0 1-3.4-2.9Z', '#6aa3d4') +
      '<rect x="20" y="20.5" width="32" height="6.5" rx="3.25" fill="#4f86b8"/>' + ell(36, 22.6, 13.4, 2.6, '#a9d8f2') + ell(31, 22.2, 4, 0.9, '#e4f4fc') +
      eye(31, 36, 2.3) + eye(41, 36, 2.3) + blush(28, 41) + blush(44, 41) + ell(36, 42.2, 1.8, 2.2, INK) + '</g>',
    rooster: () => DRAW.rooster().replace(ROOSTER_LINES, ''),
    clap: () => DRAW.clap().replace(CLAP_LINES, ''),
  };
  const FLY_ART = {};
  Object.keys(FLY_DRAW).forEach((k) => { FLY_ART[k] = sticker(FLY_DRAW[k]()); });

  /* ───── ?gzemo2=a|b（2026-12-10 预览）：机器人和真人用两套道具 ─────
   * 用户：对真人要友好、不带人身攻击（真人有时慢，催也要温和）；对机器人可以直接、「暴力」一点——扔鸡蛋、泼水、锤子砸、送猪更狠。
   * 倒咖啡 / 叫醒对机器人没意义，机器人面板里换掉。
   *   a = 最小改动：真人面板不变；机器人面板 咖啡→鸡蛋、叫醒→锤子，送猪换狠版
   *   b = 两边都调：真人面板 泼水→比心（真人那边一样攻击的都没有）；机器人面板 鸡蛋 / 番茄 / 泼水 / 锤子 / 鼓掌 / 狠送猪
   * 默认不变（不带参数 = 现在线上的样子） */
  const EMO2_SETS = {
    a: { human: PROP_KEYS, bot: ['flower', 'egg', 'water', 'hammer', 'clap', 'pig'] },
  };
  Object.assign(PROP_NAMES, { egg: '鸡蛋', tomato: '番茄', hammer: '锤子', heart: '比心' });
  Object.assign(REPLY, {
    egg: ['蛋黄糊我一脸', '我又不是煎饼'], tomato: ['番茄炒我？', '一脸番茄酱'],
    hammer: ['哎哟我的芯片', '砸坏了要赔的'], heart: ['比心比心', '收到啦'],
  });
  Object.assign(DRAW, {
    egg: () =>
      pth('M32 7c-10.5 0-18.5 17-18.5 29.5C13.5 48 21.5 56 32 56s18.5-8 18.5-19.5C50.5 24 42.5 7 32 7Z', '#fbf1dc') +
      ell(40, 20, 1.6, 1.2, '#dcc59c') + ell(44.5, 28, 1.2, 1, '#dcc59c') + ell(21, 46, 1.4, 1.1, '#dcc59c') + ell(42, 47, 1.1, .9, '#dcc59c') +
      ell(24, 24, 2.6, 5, '#fff', ' transform="rotate(20 24 24)"') +
      eye(26.5, 36, 2.4) + eye(37.5, 36, 2.4) + blush(23, 41.5) + blush(41, 41.5) + ell(32, 42.5, 1.7, 2.1, INK),
    tomato: () =>
      circ(32, 37, 19, '#e0534a') + ell(23.5, 29, 4.2, 2.6, '#f08a80', ' transform="rotate(-30 23.5 29)"') +
      pth('M32 21l-4.5-6 1.6 5.4-6.6-1.6 5.6 3.8-4.8 2.6 7-.6L32 26l1.7-1.4 7 .6-4.8-2.6 5.6-3.8-6.6 1.6 1.6-5.4Z', '#5f9e57') +
      stk('M32 21v-6.5', '#4c8445', 3) +
      eye(26, 38, 2.4) + eye(38, 38, 2.4) + blush(22.5, 43) + blush(41.5, 43) + stk('M29.5 43q2.5 2.4 5 0', INK, 2.2),
    hammer: () =>
      '<rect x="28.5" y="25" width="7" height="33" rx="3.5" fill="#f0b43a"/>' + stk('M29 47h6M29 51.5h6', '#d0922a', 1.8) +
      '<rect x="13" y="10" width="38" height="19" rx="6" fill="#e0534a"/>' +
      '<rect x="8.5" y="8" width="8" height="23" rx="3.5" fill="#f8d35e"/><rect x="47.5" y="8" width="8" height="23" rx="3.5" fill="#f8d35e"/>' +
      eye(27, 18.5, 2.2) + eye(37, 18.5, 2.2) + stk('M23.5 13.8l5 1.8M40.5 13.8l-5 1.8', INK, 1.8) + stk('M30 24q2-1.4 4 0', INK, 1.8),
    heart: () =>
      pth('M32 54.4s-19.2-12.24-19.2-26.64A10.56 10.56 0 0 1 32 20.8a10.56 10.56 0 0 1 19.2 6.96C51.2 42.16 32 54.4 32 54.4Z', '#f2788a') +
      ell(20.5, 28, 2.6, 4.4, '#f9b3bd', ' transform="rotate(25 20.5 28)"') +
      eye(26, 34, 2.4) + eye(38, 34, 2.4) + blush(22.5, 39.5) + blush(41.5, 39.5) + stk('M29.5 39.5q2.5 2.6 5 0', INK, 2.2),
  });
  ['egg', 'tomato', 'hammer', 'heart'].forEach((k) => { ART[k] = sticker(DRAW[k]()); });

  /* ───── 送羊（2026-12-22 用户同意上线，默认；?gzsheep=0 回旧版）─────
   * 有送猪就该有送羊，两样都是最基础的，挨着放。面板还是 6 个：真人那套去掉咖啡，机器人那套去掉鼓掌。
   * 送羊两边各三套动画随机播（SHEEP3）：真人温和（蹭蹭 / 跳过头顶 / 趴头顶当毛线帽），机器人闹腾（顶飞 / 啃一口 / 踩头而过）。
   * 联机要服务器放行 sheep 才能用，部署之前联机还是旧的 6 个（SHEEP_ONLINE） */
  const SHEEP_SET = { human: ['flower', 'water', 'rooster', 'clap', 'pig', 'sheep'], bot: ['flower', 'egg', 'water', 'hammer', 'pig', 'sheep'] };
  Object.assign(PROP_NAMES, { sheep: '送羊' });
  /* 商店里卖的 / 会员专属的互动（gongzhu-emx.js，?gzemx=0 关掉；没加载就当没有这回事）。画和动画都在那个文件里，这里只负责面板和什么时候扔 */
  const EMX = window.GongzhuEmoX || null;
  const EMX_ONLINE = true;   // 服务器 12-24 放行（zircon-urge#42）；改回 false = 联机不出「珍藏」页
  if (EMX) {
    Object.assign(PROP_NAMES, EMX.NAMES); Object.assign(REPLY, EMX.REPLY); Object.assign(CD_LEN, EMX.CD_LEN);
    EMX.KEYS.forEach((k) => { ART[k] = sticker(EMX.DRAW[k]()); if (EMX.DRAWX[k]) ART[k + 'x'] = sticker(EMX.DRAWX[k]()); });
  }
  Object.assign(REPLY, { sheep: ['羊我收下了', '谢谢你的羊'] });
  // 羊（64 格，脸朝右，和送猪那只同样的摆法）：一团奶白羊毛、深棕脸、头顶一撮卷毛、额头一颗小红方块（♦J），背上系着礼物丝带
  // 零件带上送猪那只的 class（gzp-la / gzp-lb 腿、gzp-tail 尾巴、gzp-ear、gzp-eye、gzp-joy、gzp-mad），跑、摇尾巴、眨眼都复用同一套 CSS；gzs-horn = 狠版的弯羊角
  function sheepParts() {
    const W = '#fbefe4', ED = '#d9bfae', F = '#4b3a34', LEG = '#5a4640';
    const cl = (a, f, dr) => a.map(([x, y, r]) => circ(x, y, r + (dr || 0), f)).join('');
    const wool = [[19, 38, 7.5], [24.5, 31.5, 8], [32.5, 29.5, 8.5], [39.5, 34, 7.5], [41, 41, 7], [34, 45, 7.5], [25, 44.5, 7.5], [17.5, 43, 6.5], [29.5, 38.5, 10.5]];
    const tuft = [[42.6, 22.2, 4], [47, 20.2, 4.6], [51.4, 22.2, 4]];
    const leg = (x, y) => '<rect x="' + x + '" y="' + y + '" width="5" height="9.5" rx="2.5" fill="' + LEG + '"/>';
    const horn = (x, y, m) => '<path d="M' + x + ' ' + y + 'c' + 5 * m + '-5 ' + 11 * m + '-2 ' + 10 * m + ' 3.5s' + -6 * m + ' 5.5' + ' ' + -7 * m + ' 1.5 ' + 2 * m + '-4 ' + 4 * m + '-1.5" fill="none" stroke="#d9b97a" stroke-width="3.2" stroke-linecap="round"/>';
    return '<g class="gzp-tail">' + circ(13.5, 37, 5.3, ED) + circ(13.5, 37, 4.1, W) + '</g>' +
      '<g class="gzp-la">' + leg(18, 45) + leg(33.5, 46) + '</g><g class="gzp-lb">' + leg(25.5, 46) + leg(40, 45) + '</g>' +
      cl(wool, ED, 1.5) + cl(wool, W) + stk('M20 40q3-3 6 0M32.5 44q3-3 6 0M32 35q3-3 6 0', '#ecdccc', 1.6) +
      '<g class="gzp-head">' + ell(38.6, 27.6, 5.2, 2.6, F, ' transform="rotate(-30 38.6 27.6)"') +
      '<g class="gzs-horn">' + horn(42, 24, -1) + '</g>' +
      ell(47, 31, 8.2, 10, F) + '<g class="gzp-ear">' + ell(55.6, 26.6, 5.2, 2.6, F, ' transform="rotate(28 55.6 26.6)"') + '</g>' +
      '<g class="gzs-horn">' + horn(52, 24, 1) + '</g>' +
      cl(tuft, ED, 1.2) + cl(tuft, W) + pth('M47 23.4 48.8 25.9 47 28.4 45.2 25.9Z', '#b4392c') +
      '<g class="gzp-eye">' + circ(43.8, 31, 2.6, '#fff') + circ(44.3, 31.4, 1.45, INK) + circ(50.6, 31, 2.6, '#fff') + circ(51.1, 31.4, 1.45, INK) + '</g>' +
      '<g class="gzp-joy">' + stk('M41.6 31.8q2.2-2.8 4.4 0M48.4 31.8q2.2-2.8 4.4 0', '#fff', 1.8) + '</g>' +
      '<g class="gzp-mad">' + stk('M41.2 27.2l5 1.8M53.2 27.2l-5 1.8', '#fff', 2) + '</g>' +
      ell(42.4, 36.2, 2, 1.3, '#d9786c', ' opacity=".85"') + ell(51.8, 36.2, 2, 1.3, '#d9786c', ' opacity=".85"') + stk('M45.5 37.8q1.5 1.3 3 0', '#d9b9a6', 1.6) + '</g>';
  }
  Object.assign(DRAW, {
    sheep: () => sheepParts().replace(/<g class="gzs-horn">.*?<\/g>/g, '').replace(/<g class="gzp-(joy|mad)">.*?<\/g>/g, ''),
  });
  ART.sheep = sticker(DRAW.sheep());
  // 砸在头像上的一摊（64 格）
  const SPLAT = (base, edge, mid) => '<svg viewBox="0 0 64 64" width="100%" height="100%" overflow="visible">' +
    '<path d="M13 30c-7-3-6-12 2-11-1-8 9-12 14-6 3-8 15-7 16 1 8-3 13 5 8 10 6 3 4 11-3 10 1 7-7 10-11 5-4 6-12 5-13-1-7 3-13-3-9-8-4 0-6-2-4-0Z" fill="' + edge + '"/>' +
    '<path d="M16 30c-5-2-4-9 2-8-1-6 7-9 11-4 2-6 12-5 13 1 6-2 10 4 6 8 5 2 3 8-3 8 1 5-6 8-9 4-3 5-10 4-10-1-6 2-10-3-8-6Z" fill="' + base + '"/>' + mid + '</svg>';
  const EGG_SPLAT = SPLAT('#fffbf0', '#efe4cc', circ(31, 28, 8.5, '#f5b829') + circ(28.5, 25.5, 2.6, '#fde58a'));
  const TOMATO_SPLAT = SPLAT('#e0534a', '#c23f37', ell(24, 26, 1.6, 2.4, '#f8d35e') + ell(36, 23, 1.6, 2.4, '#f8d35e') + ell(40, 33, 1.6, 2.4, '#f8d35e') + ell(28, 35, 1.6, 2.4, '#f8d35e') + ell(32, 29, 4, 3, '#f08a80'));
  const BURST = '<svg viewBox="0 0 64 64" width="100%" height="100%"><path d="M32 3l6 17 15-9-6 16 16 2-14 8 11 13-17-3 1 17-12-12-12 12 1-17-17 3 11-13L1 29l16-2-6-16 15 9Z" fill="#f8d35e" stroke="#e39a35" stroke-width="3" stroke-linejoin="round"/><path d="M32 18l3 9 8-4-4 8 8 3-8 3 4 8-8-4-3 9-3-9-8 4 4-8-8-3 8-3-4-8 8 4Z" fill="#fff6d0"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8Z" fill="#f8d35e" stroke="#e39a35" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const BUMP = '<svg viewBox="0 0 30 22" width="100%" height="100%"><path d="M2 21C2 9 8 2 15 2s13 7 13 19Z" fill="#f29aa6" stroke="#fffdf6" stroke-width="2.4"/><ellipse cx="10.5" cy="9" rx="2.6" ry="3.6" fill="#fbd0d6"/></svg>';
  /* ?gzemo3=b（2026-12-17 预览）：同一个道具有几套动画，每次随机播一套（用户：点同一个表情也有惊喜；送猪这种有特殊含义的多做几套）。
   * 几套 = EMO3_N；pigx = 对机器人的狠版送猪。没列的道具只有原来一套。
   * 联机：发起方随机一个 v（0–999），跟着 emote 发给服务器、原样转给各家，大家按 v % 套数 播同一套（服务器替机器人扔回来时自己随机 v） */
  const EMO3_N = { pig: 3, pigx: 3, hammer: 2, flower: 2, sheep: 3, sheepx: 3 };   // sheep / sheepx：送羊（对真人 / 对机器人）
  // 鸡蛋（2026-12-17 用户：孵小鸡太久、原来那摊像煎熟的蛋）：只留一套，生鸡蛋磕在头顶，蛋清裹着蛋黄往下淌
  const RAW_WHITE = '<svg viewBox="0 0 64 64" width="100%" height="100%" overflow="visible">' +
    '<path d="M6 24C6 8 22 2 32 2s26 6 26 22c0 6-2 10-4 10s-2 10-5 10-2-14-5-14-2 22-6 22-3-20-7-20-2 8-5 8-2-10-6-10-2 16-7 16-2-14-4-14-3-4-3-8Z" fill="#fffdf2" fill-opacity=".9" stroke="#e8dcbc" stroke-width="1.6" stroke-linejoin="round"/>' +
    ell(20, 12, 5, 2.4, '#fff', ' transform="rotate(-20 20 12)" opacity=".9"') + ell(44, 16, 2.4, 1.4, '#fff', ' opacity=".8"') + '</svg>';
  const RAW_YOLK = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 2.5c5.2 0 9.5 4 9.5 9.5S17.2 21.5 12 21.5 2.5 17.5 2.5 12 6.8 2.5 12 2.5Z" fill="#f5b829" stroke="#e39a35" stroke-width="1.4"/>' + ell(8.6, 8.4, 2.8, 1.8, '#fde58a', ' transform="rotate(-30 8.6 8.4)"') + '</svg>';
  const BUMP3 = '<svg viewBox="0 0 30 22" width="100%" height="100%" overflow="visible"><path d="M1 22C1 10 7.5 2 15 2s14 8 14 20Z" fill="#f29aa6"/>' +
    '<path d="M1 21.5C1 10 7.5 2 15 2s14 8 14 19.5" fill="none" stroke="#fffdf6" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="10.5" cy="9.5" rx="2.6" ry="3.4" fill="#fbd0d6"/></svg>';
  // 鸡蛋孵出来的小鸡（下半截还套着蛋壳）
  const CHICK = sticker(
    stk('M30 14q2-5 5-3M33 15q4-4 6 0', '#e9b949', 2.4) + circ(32, 31, 15, '#f8d35e') + ell(25, 25, 3, 4.5, '#fde58a', ' transform="rotate(25 25 25)"') +
    eye(26.5, 29, 2.3) + eye(37.5, 29, 2.3) + blush(22.5, 35) + blush(41.5, 35) + pth('M29.5 33.5h5l-2.5 4Z', '#f08a3a') +
    pth('M13 40l5-5 5 5 5-5 4 5 4-5 5 5 5-5 5 5V44c0 9-8.5 14-19 14S13 53 13 44Z', '#fbf1dc') +
    ell(21, 48, 1.4, 1.1, '#dcc59c') + ell(43, 50, 1.2, 1, '#dcc59c'));

  /* 新送猪（2026-12-07 用户同意上线，默认；?gzemo=0 回旧版。用户要纯图像，不冒「哼」字）：送猪重做——猪拆成会动的几块（四条腿、尾巴、眼睛），落地后小跑过去拱两下、高兴得蹦、掉头跑开；
   * 挨拱的人头像上冒出一个猪鼻子 + 两只猪耳朵。贴纸白边改用 SVG 滤镜描（腿在动，旧的「整幅再画一遍」描边跟不上）。
   * 互动面板也换成从头像冒出来的对话气泡（不写「扔给 谁」）。只管拱猪；百变小咪（host.kit）不受影响 */
  const PIG_B = (() => {
    const PK = '#f4b2bd', PD = '#e993a3', PE = '#e0889a';
    const leg = (x, y) => '<rect x="' + x + '" y="' + y + '" width="5.5" height="10" rx="2.75" fill="' + PD + '"/>';
    return '<svg class="gzp" viewBox="0 0 64 64" overflow="visible" aria-hidden="true"><defs><filter id="gzpO" x="-25%" y="-25%" width="150%" height="150%">' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="d"/><feFlood flood-color="' + CREAM + '"/><feComposite in2="d" operator="in" result="o"/>' +
      '<feOffset in="d" dy="1.8" result="sd"/><feFlood flood-color="#5a4632" flood-opacity=".22"/><feComposite in2="sd" operator="in" result="s"/>' +
      '<feMerge><feMergeNode in="s"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      '<g filter="url(#gzpO)" transform="translate(32 32) scale(.86) translate(-32 -32)">' +
      (GZSHEEP ? pigParts() : '<g class="gzp-tail">' + stk('M13.5 37c-5-1.6-3.6-7 0-5.4 2.4 1.1.4 4.4-2.6 3.2', PD, 2.6) + '</g>' +
      '<g class="gzp-la">' + leg(17.5, 45) + leg(33, 46) + '</g><g class="gzp-lb">' + leg(25, 46) + leg(39.5, 45) + '</g>' +
      ell(30, 40, 17, 12, PK) + '<rect x="24" y="28.2" width="6" height="23.6" fill="#c9a96e"/>' +
      pth('M27 28c-4.5-6-11-4.5-9 0 1.2 2.5 5.5 2.4 9 0Zm0 0c4.5-6 11-4.5 9 0-1.2 2.5-5.5 2.4-9 0Z', '#b4392c') + circ(27, 28, 2.6, '#b4392c') +
      '<g class="gzp-head">' + pth('M37 21 38.5 11 46 18.5Z', PE) + circ(46, 30, 11.5, PK) + '<g class="gzp-ear">' + pth('M51 20 55 11 57 21Z', PE) + '</g>' +
      ell(51.5, 34, 6.2, 4.6, '#ec97a6') + ell(49.6, 34, 1.3, 2, '#a94a5e') + ell(53.4, 34, 1.3, 2, '#a94a5e') +
      '<g class="gzp-eye">' + eye(42.5, 27.5, 2.3) + eye(51, 26.5, 2.3) + '</g>' +
      '<g class="gzp-joy">' + stk('M40.2 28.4q2.3-3 4.6 0M48.7 27.4q2.3-3 4.6 0', INK, 1.9) + '</g>' +
      '<g class="gzp-mad">' + stk('M39.2 22.6l6 2.4M54.4 21.2l-5.6 3.2', INK, 2.2) + '</g>' + blush(39.5, 33.5) + '</g>') + '</g></svg>';
  })();
  /* 猪的形象统一（?gzpigs=0 回旧，gongzhu-pig.js）：同一只猪去掉深粉描边、换明暗和蹄子。渐变 id 不能重复，所以每次现画一只
   * 牌桌上扔的留着贴纸白边；弹窗里的（pigDlg）不要白边 */
  const PIGS = (GZSHEEP && window.GongzhuPig) || null;
  const pigFlyer = () => PIGS ? PIG_B.replace(pigParts(), () => PIGS.body(pigParts())) : PIG_B;
  const pigDlg = (mood) => PIGS ? '<svg class="gzp" viewBox="0 0 64 64" overflow="visible" aria-hidden="true"><g transform="translate(32 32) scale(.92) translate(-32 -32)">' + PIGS.body(pigParts(), mood) + '</g></svg>' : PIG_B;
  if (PIGS) Object.defineProperty(ART, 'pig', { enumerable: true, get: () => sticker(PIGS.body(DRAW.pig())) });   // 互动面板上的图标
  // 贴在挨拱那人头像上的猪鼻子 + 猪耳朵（64 格，和头像一样大）；PIG_FACE_R = 跟牌桌坏猪同色的耳朵、鼻子，再冒两只小红角（和送羊冒羊角对应）
  const PIG_FACE_R = (() => {
    const d = 'M5 17C0 9 0-1 5-3.4 11-6 20-1 23 6 16 8 9 12 5 17Z', h = 'M20 5C14-1 14.5-9.5 21-13.5 20-7 23.5-2 29-.5Z', rim = ' stroke="' + CREAM + '" stroke-width="5" stroke-linejoin="round"';
    const half = '<path d="' + h + '" fill="' + CREAM + '"' + rim + '/><path d="' + d + '" fill="' + CREAM + '"' + rim + '/>' + pth(h, '#a32c25') + pth(d, '#e48a9c') +
      pth('M7 10.5C4.4 6 4.6 1.4 7 .6 10.4-.4 15 2 17 5 13 6.2 9.6 8 7 10.5Z', '#c96a80');
    return '<svg viewBox="0 0 64 64" overflow="visible" aria-hidden="true">' + half + '<g transform="translate(64 0) scale(-1 1)">' + half + '</g>' +
      ell(32, 41, 14, 10.6, CREAM) + ell(32, 41, 11.8, 8.4, '#ea8fa2', ' stroke="#d97a90" stroke-width="2"') + ell(28, 41, 2.1, 3.3, '#8e3348') + ell(36, 41, 2.1, 3.3, '#8e3348') + '</svg>';
  })();
  const PIG_FACE = GZSHEEP ? PIG_FACE_R : '<svg viewBox="0 0 64 64" overflow="visible" aria-hidden="true">' +
    '<g stroke="' + CREAM + '" stroke-width="3" stroke-linejoin="round">' + pth('M6 14 9 -3 22 6Z', '#f4b2bd') + pth('M58 14 55 -3 42 6Z', '#f4b2bd') +
    ell(32, 41, 12, 8.6, '#f4b2bd') + '</g>' + pth('M9.5 10.5 11 1.5 18 6.5Z', '#e993a3') + pth('M54.5 10.5 53 1.5 46 6.5Z', '#e993a3') +
    ell(28, 41, 2.3, 3.4, '#a94a5e') + ell(36, 41, 2.3, 3.4, '#a94a5e') + '</svg>';
  const PIG_FACE_BOT = PIG_FACE.replace(/cy="41"/g, 'cy="44.5"');   // 机器人的脸 12-25 往下挪了 3.5 格（gongzhu-avatars.js 的 low），猪鼻子跟着盖住嘴；耳朵长在头像框上，不动

  // 会动的羊（跑起来四条腿摆、尾巴摇、眨眼），白边和送猪一样用 SVG 滤镜描
  const SHEEP_B = '<svg class="gzp gzs" viewBox="0 0 64 64" overflow="visible" aria-hidden="true"><defs><filter id="gzsO" x="-25%" y="-25%" width="150%" height="150%">' +
    '<feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="d"/><feFlood flood-color="' + CREAM + '"/><feComposite in2="d" operator="in" result="o"/>' +
    '<feOffset in="d" dy="1.8" result="sd"/><feFlood flood-color="#5a4632" flood-opacity=".22"/><feComposite in2="sd" operator="in" result="s"/>' +
    '<feMerge><feMergeNode in="s"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
    '<g filter="url(#gzsO)" transform="translate(32 32) scale(.86) translate(-32 -32)">' + sheepParts() + '</g></svg>';
  // 挨了送羊的人：头顶冒一撮卷毛、两边长出弯弯的羊角（64 格，和头像一样大）
  const SHEEP_FACE = (() => {
    const W = '#fbefe4', ED = '#d9bfae', tuft = [[19, 5, 7.5], [32, 1, 9], [45, 5, 7.5], [25.5, 1.5, 7], [38.5, 1.5, 7]];
    const horn = '<path d="M9 13c-8-3-13 4-10 10s11 4 10-1-7-4-6-.5" fill="none" stroke-linecap="round"/>';
    const hornL = '<g stroke="' + CREAM + '" stroke-width="8">' + horn + '</g><g stroke="#d9b97a" stroke-width="4.6">' + horn + '</g>';
    return '<svg viewBox="0 0 64 64" overflow="visible" aria-hidden="true">' + hornL + '<g transform="translate(64 0) scale(-1 1)">' + hornL + '</g>' +
      tuft.map(([x, y, r]) => circ(x, y, r + 2.6, CREAM)).join('') + tuft.map(([x, y, r]) => circ(x, y, r + 1.2, ED)).join('') + tuft.map(([x, y, r]) => circ(x, y, r, W)).join('') +
      stk('M24 3q3-3 6 0M35 4q3-3 6 0', '#ecdccc', 1.6) + pth('M32 6.5 34.4 10 32 13.5 29.6 10Z', '#b4392c') + '</svg>';
  })();

  const HEART = (c) => '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 21s-8-5.1-8-11.1A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.9C20 15.9 12 21 12 21Z" fill="' + c + '"/></svg>';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  /* 文字清理：去掉控制字符 / 双向控制符 / 零宽字符，首尾空白，限 30 个字 */
  function cleanText(raw) {
    const s = String(raw == null ? '' : raw).replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
    return [...s].slice(0, TEXT_MAX).join('');
  }

  function readPrefs(key) { try { return Object.assign({ hide: false }, JSON.parse(localStorage.getItem(key || PREF_KEY) || 'null') || {}); } catch (_) { return { hide: false }; } }
  function writePrefs(p, key) { try { localStorage.setItem(key || PREF_KEY, JSON.stringify(p)); } catch (_) { /* 无痕模式：不存也能用 */ } }

  /* host 钩子（座位 l 是牌桌上的本地座位：0 我 / 1 右 / 2 上 / 3 左）：
   *   root               挂特效层的元素（牌桌 app）
   *   avatar(l)          该座位的头像元素
   *   name(l)            该座位的名字
   *   canSend()          现在能不能发（不在观战、在牌局里）
   *   send(ev)           把我发的这一条交出去（联机发服务器；单机什么也不用做）——画由本模块先画
   *   autoBots()         单机：机器人挨打后由本模块决定回一句 / 扔回来
   *   isBot(l)           这个座位是不是机器人（屏蔽按钮只给真人）
   *   mutable(l)         这个座位能不能屏蔽（联机里的真人）
   *   muted(l) / setMuted(l, on)
   *   sfx(name, delayMs) 播音效
   *   reduce()           减少动画 */
  /* host.kit（可选，别的游戏用，例如百变小咪 zhamao-social.js）：换一套道具 / 台词 / 落地效果。缺省 = 拱猪这一套。
   *   { keys, names, lines, reply, art, spin, landPoint(k, ctx), land(helpers) → { key: (el, ctx) => … }, prefKey }
   * 下面这些也可选（2026-12-29 百变小咪借拱猪的商店互动；不给 = 和以前一样）：
   *   keysFor(l, host)  这一刻面板里放哪几样（例如联机服务器还不认的先不放）
   *   borrow            直接借拱猪这边的几样（名字照 PROP_KEYS / 送羊那些），画、落点、落地都用拱猪的
   *   emx / gear(host) / all   商店互动：emx = gongzhu-emx.js 那套（GongzhuEmoX），gear 给出 { has, badge, open } 才出现；all = 合成一页时的顺序
   *   cd / cdLen        冷却画在面板里（转一圈才能再扔），cdLen = 自己那几样的动画时长 */
  function create(host) {
    const kit = host.kit || null;
    const KEYS = kit ? kit.keys : PROP_KEYS, NAMES = kit ? kit.names : PROP_NAMES, SAY = kit ? kit.lines : LINES;
    const REPLIES = kit ? kit.reply : REPLY, PIC = kit ? kit.art : ART;
    const prefs = readPrefs(kit && kit.prefKey);
    const EMO_B = !kit && new URLSearchParams(location.search).get('gzemo') !== '0';   // 2026-12-07 用户同意上线，设为默认；?gzemo=0 回旧版
    const POP_B = !kit && new URLSearchParams(location.search).get('gzpop') !== '0';   // 2026-12-08 用户同意上线（默认；?gzpop=0 回旧版）：说一句只能挑现成的话、框指着按钮
    const PROP_B = !kit && new URLSearchParams(location.search).get('gzprop') !== '0';   // 2026-12-08 用户同意上线：扔出去时的样子（见 FLY_ART）；?gzprop=0 回旧版
    // 机器人 / 真人两套道具（见 EMO2_SETS）。2026-12-10 用户选甲：单机、联机都默认甲；?gzemo2=0 回旧版
    const EMO2_Q = kit ? '0' : new URLSearchParams(location.search).get('gzemo2');
    const EMO2_ONLINE = true;   // 2026-12-10 服务器 zircon-urge#14 已部署：联机也用
    const SHEEP_ONLINE = true;   // 2026-12-22 服务器 zircon-urge#31 已部署（v329）：联机也用
    const sheepSet = () => (GZSHEEP && !kit && !EMO2_Q && (SHEEP_ONLINE || (host.autoBots && host.autoBots())) ? SHEEP_SET : null);
    const emo2 = () => (EMO2_Q === '0' ? null : sheepSet() || EMO2_SETS[EMO2_Q] || ((EMO2_ONLINE || (host.autoBots && host.autoBots())) ? EMO2_SETS.a : null));
    // 机器人那套只给真正的 AI 座位（联机里托管 / 掉线的真人还是真人那套）
    const aiSeat = (l) => (host.isAi ? host.isAi(l) : host.isBot && host.isBot(l));
    const keysFor = (l) => { if (kit && kit.keysFor) return kit.keysFor(l, host); const e = emo2(); return e ? (aiSeat(l) ? e.bot : e.human) : KEYS; };
    // 几套动画随机播一套（见 EMO3_N）；联机靠服务器原样转发 v，各家播同一套
    const EMO3 = !kit && new URLSearchParams(location.search).get('gzemo3') !== '0';   // 2026-12-17 用户同意上线，设为默认；?gzemo3=0 回旧版
    const EMO3_ONLINE = true;   // 2026-12-17 服务器 zircon-urge#22 已部署：联机也用多套
    const emo3 = () => EMO3 && (EMO3_ONLINE || !!(host.autoBots && host.autoBots()));
    const emx = kit ? kit.emx || null : EMX, isEmx = (prop) => !!emx && emx.KEYS.includes(prop);
    let emxAct = null, emxPage = 0;   // 动画等用到的时候再建；面板停在哪一页
    const picOf = (k, bot) => (bot && isEmx(k) && PIC[k + 'x']) || PIC[k];
    // 珍藏那一页要商店在（价钱、有没有、是不是会员都问 gongzhu-shop-pv.js）；联机等服务器放行
    const emxGear = () => (kit ? (emx && kit.gear && kit.gear(host)) || null : emx && window.__gzShop && window.__gzShop.emo && (EMX_ONLINE || (host.autoBots && host.autoBots())) ? window.__gzShop.emo : null);
    // 合成一套（gongzhu-emx.js 的 ONE / ALL）：一页放完，对谁都是同样这些、同样的位置
    const one = () => (kit ? (kit.all && emxGear() ? kit.all : null) : emx && emx.ONE && emxGear() ? emx.ALL : null);
    const rough = (l, prop) => (one() && !isEmx(prop) ? prop === 'pig' : aiSeat(l));   // 送猪 / 送羊用不用闹腾那版：合成一套以后对谁都一样，送猪用闹腾的、送羊用温和的
    const pagesHtml = () => '<div class="gz-sp-pages" role="tablist">' + [T('social.pgFree', '常用'), T('social.pgMine', '珍藏')].map((t, i) => '<button type="button" role="tab" data-pg="' + i + '" aria-selected="' + (i === emxPage) + '">' + t + '</button>').join('') + '</div>';
    const kindOf = (prop, to) => isEmx(prop) ? (aiSeat(to) ? prop + 'x' : prop) : (prop === 'pig' || prop === 'sheep') && EMO_B && emo2() && rough(to, prop) ? prop + 'x' : prop;
    const lastV = {};
    function rollV(prop, to) {   // 发起方掷一个 v；同一个道具尽量别连着两次同一套
      const kind = kindOf(prop, to), n = EMO3_N[kind] || 1;
      let v = (Math.random() * 1000) | 0;
      if (n > 1 && lastV[kind] != null && v % n === lastV[kind]) v = (v + 1 + ((Math.random() * (n - 1)) | 0)) % 1000;
      lastV[kind] = v % n;
      return v;
    }
    const variantOf = (ev, kind) => (emo3() && Number.isInteger(ev.v) && EMO3_N[kind] ? ev.v % EMO3_N[kind] : 0);
    const layer = document.createElement('div');
    layer.className = 'gz-social';
    layer.setAttribute('aria-hidden', 'true');
    host.root.appendChild(layer);
    let pop = null, popFor = null;
    let lastSend = -1e9;   // 冷却一律用 performance.now()：手机自动对时把时间往回拨，用 Date.now() 会一直锁到时间追上来（2026-12-26 刁钻测试第六轮）
    const CD = kit ? !!kit.cd : new URLSearchParams(location.search).get('gzcd') !== '0';   // 见 CD_LEN
    let cdFrom = -1e9, cdUntil = -1e9;   // 道具从什么时候锁到什么时候
    let gen = 0;            // clear() 作废还在排队的回应 / 延时
    const bubbles = new Map();

    const reduce = () => !!(host.reduce && host.reduce());
    function center(el) {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
    }
    function mk(cls, html) { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; layer.appendChild(d); return d; }
    const at = (x, y, w, h, extra) => 'translate(' + (x - w / 2).toFixed(1) + 'px,' + (y - h / 2).toFixed(1) + 'px)' + (extra || '');
    const done = (a, el) => { a.finished.then(() => el && el.remove(), () => el && el.remove()); return a; };
    function later(ms, fn) { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); }

    /* ───── 面板 ───── */
    function closePop() { cancelAnimationFrame(cdRaf); if (pop) { pop.remove(); pop = null; popFor = null; } }
    document.addEventListener('pointerdown', (e) => {
      if (pop && !e.target.closest('.gzcb-tb') && !pop.contains(e.target) && !(popFor && popFor.contains(e.target))) closePop();
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop) closePop(); });
    window.addEventListener('resize', closePop);

    function placePop(p, anchor, side) {
      const a = anchor.getBoundingClientRect(), W = p.offsetWidth, H = p.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      let x, y;
      if (side === 'below') { x = a.left + a.width / 2 - W / 2; y = a.bottom + 10; }
      else if (side === 'right') { x = a.right + 10; y = a.top + a.height / 2 - H / 2; }
      else if (side === 'left') { x = a.left - 10 - W; y = a.top + a.height / 2 - H / 2; }
      else { x = a.left + a.width / 2 - W / 2; y = a.top - 10 - H; }
      // 放不下就翻到另一边 / 贴边
      if (side === 'right' && x + W > vw - 8) x = a.left - 10 - W;
      if (side === 'left' && x < 8) x = a.right + 10;
      if (side === 'above' && y < 8) y = a.bottom + 10;
      if (side === 'below' && y + H > vh - 8) y = a.top - 10 - H;
      p.style.left = Math.round(Math.max(8, Math.min(vw - W - 8, x))) + 'px';
      p.style.top = Math.round(Math.max(8, Math.min(vh - H - 8, y))) + 'px';
    }
    // ?gzemo=b：面板当对话气泡摆——头像在上半屏就放头像下面、尾巴朝上指着头像；在下半屏的放到头像朝屏幕中间那侧。尾巴尖始终对准头像中心
    function placeBubble(p, av) {
      const c = center(av), W = p.offsetWidth, H = p.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, G = 13;
      let side = c.y < vh * 0.4 ? 'up' : c.x < vw / 2 ? 'lf' : 'rt', x, y;
      if (side === 'up') { x = c.x - W / 2; y = c.y + c.r + G; if (y + H > vh - 8) { side = 'dn'; y = c.y - c.r - G - H; } }
      else if (side === 'lf') { x = c.x + c.r + G; y = c.y - H / 2; if (x + W > vw - 8) { side = 'rt'; x = c.x - c.r - G - W; } }
      else { x = c.x - c.r - G - W; y = c.y - H / 2; if (x < 8) { side = 'lf'; x = c.x + c.r + G; } }
      x = Math.round(Math.max(8, Math.min(vw - W - 8, x)));
      y = Math.round(Math.max(8, Math.min(vh - H - 8, y)));
      p.style.left = x + 'px';
      p.style.top = y + 'px';
      p.classList.add('tail-' + side);
      const tx = Math.max(20, Math.min(W - 20, c.x - x)), ty = Math.max(20, Math.min(H - 20, c.y - y));
      p.style.setProperty('--tx', tx + 'px');
      p.style.setProperty('--ty', ty + 'px');
      p.style.transformOrigin = side === 'up' ? tx + 'px 0' : side === 'dn' ? tx + 'px 100%' : side === 'lf' ? '0 ' + ty + 'px' : '100% ' + ty + 'px';
    }
    function cooling() { return performance.now() - lastSend < COOLDOWN_MS; }
    /* ───── 冷却画在面板里（?gzcd=0 关）───── */
    let cdRaf = 0;
    const cdEnd = (chat) => (chat ? lastSend + CD_MIN : cdUntil);   // 说一句不等动画，只守最短间隔
    function cdStart(ev) {
      lastSend = performance.now();
      if (!CD) return;
      const kind = ev.kind === 'prop' && !reduce() ? kindOf(ev.prop, ev.to) : '', len = (kit && kit.cdLen && kit.cdLen[kind]) || CD_LEN[kind] || [kind ? 3000 : 0];
      const anim = kind ? (len[variantOf(ev, kind)] || len[0]) + 150 : 0;   // 多留 150：慢一点的手机上最后一点余味也散完
      if (ev.kind === 'prop' || lastSend >= cdUntil) cdFrom = lastSend;   // 动画没完时说了一句：道具那圈接着原来的转，不从头来
      cdUntil = Math.max(cdUntil, lastSend + Math.max(CD_MIN, anim));
    }
    const blocked = (chat) => (CD ? performance.now() < cdEnd(chat) : cooling());
    function cdPaint(p, chat) {   // 面板打开时还锁着：画上，跟着时间走，到点亮回来
      if (!CD || !blocked(chat)) return;
      const box = p.querySelector(chat ? '.gz-sp-lines' : '.gz-sp-props'), btns = [...box.querySelectorAll('button')];
      const from = chat ? lastSend : cdFrom, end = cdEnd(chat);
      p.classList.add('is-cd');
      btns.forEach((b) => b.setAttribute('aria-disabled', 'true'));
      if (!chat) btns.forEach((b) => { const ic = b.querySelector('.gz-sp-ic'), top = ic.cloneNode(true); top.className = 'gz-cd-top'; ic.appendChild(top); });
      const step = () => {
        if (pop !== p) return;
        const t = Math.max(0, Math.min(1, (performance.now() - from) / (end - from)));
        p.style.setProperty('--cd', t.toFixed(4));
        if (t < 1) { cdRaf = requestAnimationFrame(step); return; }
        p.classList.remove('is-cd');
        p.classList.add('is-cd-ok');
        btns.forEach((b) => b.removeAttribute('aria-disabled'));
      };
      step();
    }
    function nudge(el) { el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 220 }); }

    function openProps(l) {
      const av = host.avatar(l);
      if (!av) return;
      if (pop && popFor === av) { closePop(); return; }
      closePop();
      const p = document.createElement('div');
      const all = one();
      p.className = 'gz-social-pop' + (EMO_B ? ' is-b' : '') + (all ? ' is-one' : '');
      p.setAttribute('role', 'dialog');
      p.setAttribute('aria-label', T('social.throwTo', '扔给 {who}', { who: host.name(l) }));
      const mutable = host.mutable && host.mutable(l), muted = mutable && host.muted(l);
      let extra = (host.extra && host.extra(l)) || [];
      const extraHtml = () => (extra.length ? '<div class="gz-sp-foot gz-sp-extra"><span>' + (host.extraTitle ? host.extraTitle(l) : '') + '</span><span class="gz-sp-extra-btns">' + extra.map((x, i) => '<button type="button" data-extra="' + i + '">' + x.label + '</button>').join('') + '</span></div>' : '');
      const G = emxGear(), bot = aiSeat(l);
      const cell = (k) => '<button type="button" data-prop="' + k + '"' + (G && isEmx(k) && !G.has(k) ? ' data-lock' : '') + '><span class="gz-sp-ic">' + picOf(k, bot) + '</span><span class="gz-sp-lb">' + NAMES[k] + '</span>' + (G && isEmx(k) && !G.has(k) ? G.badge(k) : '') + '</button>';
      p.innerHTML = (EMO_B ? '' : '<div class="gz-sp-title"></div>') + '<div class="gz-sp-props">' +
        (all || keysFor(l)).map(cell).join('') + '</div>' + (G && !all ? pagesHtml() : '') +
        (mutable ? '<div class="gz-sp-foot"><span>' + (muted ? T('social.muted', '已屏蔽他的互动') : T('social.muteAsk', '不想看他的互动')) + '</span><button type="button" data-mute>' + (muted ? T('social.unmute', '取消屏蔽') : T('social.mute', '屏蔽他')) + '</button></div>' : '') +
        // 可选：游戏自己往弹窗底下加一排按钮（百变小咪：房主的托管 / 禁言 / 请离）；没给 extra 的游戏（拱猪）照旧
        extraHtml();
      if (!EMO_B) p.querySelector('.gz-sp-title').textContent = T('social.throwTo', '扔给 {who}', { who: host.name(l) });
      layer.appendChild(p);
      pop = p; popFor = av; p.dataset.seat = l;
      const place = () => {
        p.classList.remove('tail-up', 'tail-dn', 'tail-lf', 'tail-rt');
        if (EMO_B) placeBubble(p, av);
        else placePop(p, av, host.popSide ? host.popSide(l) : l === 2 ? 'below' : l === 3 ? 'right' : l === 1 ? 'left' : 'above');
      };
      place();
      const bind = () => p.querySelectorAll('[data-prop]').forEach((b) => b.addEventListener('click', () => {
        if ('lock' in b.dataset) { sell(b.dataset.prop); return; }   // 还没有的：弹购买窗，买完接着扔
        if (!host.canSend()) { closePop(); return; }
        if (blocked()) { nudge(b); return; }
        closePop();
        const ev = { kind: 'prop', from: 0, to: l, prop: b.dataset.prop };
        if (emo3()) ev.v = rollV(ev.prop, l);
        cdStart(ev);
        play(ev);
        host.send(ev);
      }));
      // 两页：常用 = 原来免费的六样，珍藏 = 商店里卖的 / 会员专属的；记住上次停在哪一页
      const box = p.querySelector('.gz-sp-props');
      function page(n, fresh) {
        emxPage = n;
        cancelAnimationFrame(cdRaf); p.classList.remove('is-cd', 'is-cd-ok');
        box.innerHTML = (all || (n ? emx.SETS[bot ? 'bot' : 'me'] : keysFor(l))).map(cell).join('');   // 珍藏也分对真人、对机器人两套
        p.querySelectorAll('[data-pg]').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.pg === n)));
        bind(); cdPaint(p);
        if (host.painted) host.painted(p);   // 游戏自己要改格子上的字（百变小咪：投喂 / 逗你玩…）：换页、买完重画后再改一遍
        const nb = fresh && box.querySelector('[data-prop="' + fresh + '"]'); if (nb) nb.classList.add('is-new');
      }
      // 还没有的：弹商店那张购买窗（2026-12-25 用户：参考商店里的效果），面板留在底下；买完回到面板，新的那样跳一下
      const sell = (k) => G.open(k, { bot, face: (av.querySelector('.gz-av-face svg, .zm-av-face svg') || {}).outerHTML, done: (ok) => { if (pop === p) { if (ok === 'vip') closePop(); else if (ok) page(emxPage, k); } } });
      if (G) {
        p.querySelectorAll('[data-pg]').forEach((b) => b.addEventListener('click', () => { if (+b.dataset.pg !== emxPage) page(+b.dataset.pg); }));
        page(emxPage);
      } else { bind(); cdPaint(p); }
      const mb = p.querySelector('[data-mute]');
      if (mb) mb.addEventListener('click', () => { host.setMuted(l, !muted); closePop(); });
      const bindExtra = () => p.querySelectorAll('[data-extra]').forEach((b) => b.addEventListener('click', () => { closePop(); extra[+b.dataset.extra].on(); }));
      bindExtra();
      // 面板开着时房间变了：他改了名、被托管 / 收回、换了房主——名字和房主那一排跟着换；以前一直是点开那一刻的（2026-12-27 刁钻测试第六十四轮）
      p._sync = () => {
        const who = T('social.throwTo', '扔给 {who}', { who: host.name(l) }), tl = p.querySelector('.gz-sp-title');
        p.setAttribute('aria-label', who);
        if (tl && tl.textContent !== who) tl.textContent = who;
        const was = extraHtml(), n = extra.length;
        extra = (host.extra && host.extra(l)) || [];
        const now = extraHtml();
        if (now === was) return false;
        const old = p.querySelector('.gz-sp-extra');
        if (old) old.remove();
        p.insertAdjacentHTML('beforeend', now);
        bindExtra();
        if (!n !== !extra.length) place();   // 多了 / 少了一整排才重新摆，只换图标不动
        return true;
      };
    }

    // ?gzpop=b：框摆在按钮下面，尾巴尖对着按钮中间（--tx = 尾巴离框左边多远）
    function tailTo(p, btn) {
      placePop(p, btn, 'below');
      const a = btn.getBoundingClientRect(), x = parseFloat(p.style.left) || 0;
      popTail(p, a.left + a.width / 2 - x);
    }
    function openChatB(btn) {
      const p = document.createElement('div');
      p.className = 'gz-social-pop gz-sp-chat is-pop-b';
      p.setAttribute('role', 'dialog');
      p.setAttribute('aria-label', T('ui.chat', '说一句'));
      p.innerHTML = '<div class="gz-sp-lines">' + LINES_B.map(() => '<button type="button"></button>').join('') + '</div>' +
        '<label class="gz-sp-hide"><input type="checkbox"' + (prefs.hide ? ' checked' : '') + '><span>' + T('social.hideAll', '不看别人的互动') + '</span></label>';
      p.querySelectorAll('.gz-sp-lines button').forEach((b, i) => { b.textContent = LINES_B[i]; });
      layer.appendChild(p);
      pop = p; popFor = btn;
      tailTo(p, btn);
      cdPaint(p, true);
      p.querySelectorAll('.gz-sp-lines button').forEach((b) => b.addEventListener('click', () => {
        if (!host.canSend()) { closePop(); return; }
        if (blocked(true)) { nudge(b); return; }
        closePop();
        const ev = { kind: 'chat', from: 0, text: b.textContent };
        cdStart(ev);
        play(ev);
        host.send(ev);
      }));
      p.querySelector('.gz-sp-hide input').addEventListener('change', (e) => { prefs.hide = !!e.target.checked; writePrefs(prefs, kit && kit.prefKey); });
    }

    function openChat(btn) {
      if (pop && popFor === btn) { closePop(); return; }
      closePop();
      if (POP_B) { openChatB(btn); return; }
      const p = document.createElement('div');
      p.className = 'gz-social-pop gz-sp-chat';
      p.setAttribute('role', 'dialog');
      p.setAttribute('aria-label', T('ui.chat', '说一句'));
      p.innerHTML = '<div class="gz-sp-title">' + T('social.chatTitle', '说一句（大家都看得到）') + '</div><div class="gz-sp-lines">' +
        SAY.map((t) => '<button type="button"></button>').join('') + '</div>' +
        '<form class="gz-sp-custom"><input type="text" maxlength="' + TEXT_MAX + '" placeholder="' + T('social.write', '自己写一句…') + '" enterkeyhint="send" autocomplete="off"><button type="submit">' + T('social.send', '发送') + '</button></form>' +
        '<label class="gz-sp-hide"><input type="checkbox"' + (prefs.hide ? ' checked' : '') + '><span>' + T('social.hideAll', '不看别人的互动') + '</span></label>';
      p.querySelectorAll('.gz-sp-lines button').forEach((b, i) => { b.textContent = SAY[i]; });
      layer.appendChild(p);
      pop = p; popFor = btn;
      placePop(p, btn, 'below');
      const say = (text, el) => {
        if (!host.canSend()) { closePop(); return; }
        if (blocked(true)) { nudge(el); return; }
        closePop();
        const ev = { kind: 'chat', from: 0, text };
        cdStart(ev);
        play(ev);
        host.send(ev);
      };
      p.querySelectorAll('.gz-sp-lines button').forEach((b) => b.addEventListener('click', () => say(b.textContent, b)));
      const form = p.querySelector('form'), input = form.querySelector('input');
      form.addEventListener('submit', (e) => { e.preventDefault(); const t = cleanText(input.value); if (t) say(t, input); });
      p.querySelector('.gz-sp-hide input').addEventListener('change', (e) => { prefs.hide = !!e.target.checked; writePrefs(prefs, kit && kit.prefKey); });
    }

    /* ───── 播放（我发的、别人发的、机器人回的都走这里）───── */
    function play(ev, opts) {
      if (!ev) return;
      const mine = ev.from === 0 && !(opts && opts.echo);
      if (!mine) {
        if (prefs.hide) return;
        if (host.muted && host.muted(ev.from)) return;   // 屏蔽了他：他扔的、说的都不画
      }
      const delay = Math.max(0, Math.min(7000, (opts && opts.delay) || 0));
      if (delay) { later(delay, () => play(ev, Object.assign({}, opts, { delay: 0 }))); return; }
      if (ev.kind === 'chat') { const t = cleanText(ev.text); if (t) bubble(ev.from, t); return; }
      if (ev.kind === 'prop' && PIC[ev.prop] && ev.to !== ev.from) throwProp(ev);
    }

    /* 气泡：挨着说话人头像，停 3 秒淡出；同一个人再说一句就顶掉上一句 */
    function bubble(l, text) {
      const av = host.avatar(l);
      if (!av) return;
      const old = bubbles.get(l);
      if (old) old.remove();
      const b = mk('gz-sp-bubble');
      b.textContent = text;
      bubbles.set(l, b);
      host.sfx('bubble');
      const c = center(av), vw = window.innerWidth, vh = window.innerHeight;
      // 头像在屏幕上部（对家；竖屏时几家都挤在上面一排）：气泡一律放头像下面，宽度不超过和左右邻座的间距，免得几家的气泡叠在一起
      const high = l !== 0 && c.y < vh * 0.32;
      // 左右两边的座位：按头像在屏幕哪一半定朝向（左半边的气泡放头像右边、尾巴朝左指回来；右半边反过来）——不再按座位号猜，多人桌也对
      const onLeft = c.x < vw / 2;
      if (high) {
        let gap = 200;
        for (let k = 1; k < 16; k++) {
          if (k === l) continue;
          const o = host.avatar(k);
          if (!o) { if (k > 4) break; continue; }
          const oc = center(o);
          if (Math.abs(oc.y - c.y) < c.r * 2) gap = Math.min(gap, Math.abs(oc.x - c.x));
        }
        b.style.maxWidth = Math.max(130, Math.min(190, gap - 10)) + 'px';   // 至少放得下一句短话不折行；几家同时说才会挨着
      } else if (l !== 0) {
        const room = (onLeft ? vw - (c.x + c.r + 12) : c.x - c.r - 12) - 6 - (c.r * 2 + 12);   // 留出对面那家头像，别把它盖住
        b.style.maxWidth = Math.max(96, Math.min(190, room)) + 'px';
      }
      const W = b.offsetWidth, H = b.offsetHeight;
      // 头像底下有名字的（host.label）：往下的气泡放到名字下面，别把名字盖住
      const lab = high && host.label ? host.label(l) : null, lr = lab && lab.getBoundingClientRect();
      const below = Math.max(c.y + c.r, lr && lr.height ? lr.bottom : 0);
      let x, y, cls;
      if (l === 0) { x = c.x - 18; y = c.y - c.r - 12 - H; cls = 'is-dn'; }
      else if (high) { x = c.x - W / 2; y = below + 12; cls = 'is-up'; }
      else if (onLeft) { x = c.x + c.r + 15; y = c.y - H / 2; cls = 'is-lf'; }   // 15：留出尾巴长度，尖头不顶到头像描边
      else { x = c.x - c.r - 15 - W; y = c.y - H / 2; cls = 'is-rt'; }
      const cx = Math.max(6, Math.min(vw - W - 6, x));
      y = Math.max(6, Math.min(vh - H - 6, y));
      b.classList.add(cls);
      if (cls === 'is-dn' || cls === 'is-up') {
        b.style.setProperty('--tail', Math.max(10, Math.min(W - 22, c.x - cx - 6)) + 'px');
        b.style.setProperty('--tx', Math.max(20, Math.min(W - 20, c.x - cx)) + 'px');   // 尾巴根部中心（zhamao 的画法用）
      } else b.style.setProperty('--ty', Math.max(16, Math.min(H - 16, c.y - y)) + 'px');
      // 样式里给气泡歪一点（CSS 的 rotate 属性）的：rotate 会先于 transform 生效、把整段平移也转歪（气泡往右下漂 10px 上下、贴边时出屏），挪进 transform 里平移之后再转
      const rot = getComputedStyle(b).rotate, tilt = rot && rot !== 'none' ? ' rotate(' + rot + ')' : '';
      if (tilt) b.style.rotate = 'none';
      const a = b.animate(reduce() ? [{ opacity: 0 }, { opacity: 1, offset: 0.05 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }].map((f) => Object.assign({ transform: 'translate(' + cx + 'px,' + y + 'px)' + tilt }, f)) : [
        { transform: 'translate(' + cx + 'px,' + y + 'px)' + tilt + ' scale(.6)', opacity: 0 },
        { transform: 'translate(' + cx + 'px,' + y + 'px)' + tilt + ' scale(1.04)', opacity: 1, offset: 0.05 },
        { transform: 'translate(' + cx + 'px,' + y + 'px)' + tilt + ' scale(1)', opacity: 1, offset: 0.08 },
        { transform: 'translate(' + cx + 'px,' + y + 'px)' + tilt + ' scale(1)', opacity: 1, offset: 0.9 },
        { transform: 'translate(' + cx + 'px,' + (y - 6) + 'px)' + tilt + ' scale(1)', opacity: 0 },
      ], { duration: 3400, easing: 'ease-out', fill: 'both' });
      a.finished.then(() => { b.remove(); if (bubbles.get(l) === b) bubbles.delete(l); }, () => b.remove());
    }

    /* ───── 飞行 + 落地 ───── */
    const SPIN = { flower: 25, coffee: 0, water: 0, rooster: 720, clap: 0, pig: 360, egg: 540, tomato: 360, hammer: 360, heart: 0 };
    function throwProp(ev) {
      const fromEl = host.avatar(ev.from), toEl = host.avatar(ev.to);
      if (!fromEl || !toEl) return;
      const a = center(fromEl), av = toEl, c = center(av);
      c.bot = !!av.querySelector('[data-v^="svg:bot-"]');   // 机器人的脸比动物低一点，贴脸上的东西要认
      let S = Math.round(Math.max(36, Math.min(52, c.r * 2 * 1.15)));
      const k = Math.max(0.75, Math.min(1.1, c.r / 26));     // 头像越小，溅得越近
      if (isEmx(ev.prop) && !reduce()) {
        emxAct = emxAct || emx.create({ mk, at, done, later, rnd, particles, hearts, shake, tint, glow, steam, drips, settle, burst, squash, dizzy, bump, puff, sfx: host.sfx });
        host.sfx('whoosh');
        const extra = emxAct.play(ev.prop, { a, c, av, bot: !!aiSeat(ev.to), big: host.big });
        later(640, () => afterLand(ev, extra));
        return;
      }
      const pigB = EMO_B && ev.prop === 'pig';
      const ctx = { c, S, k, av, top: roomy(c, S), brute: !!(emo2() && pigB && rough(ev.to, ev.prop)) };
      if (EMO_B && ev.prop === 'sheep') {   // 送羊，和送猪一样飞到头像旁落地再跑过去
        ctx.brute = !!rough(ev.to, ev.prop);
        ctx.S = Math.round(Math.max(46, Math.min(66, c.r * 2 * 1.45)));
        pigPath(ctx);
        (ctx.brute ? SHEEP3.x : SHEEP3.g)[variantOf(ev, ctx.brute ? 'sheepx' : 'sheep')](ctx);
        ctx.snd = ctx.brute ? 'psheepx' : 'psheep';
        const sh = mk('gz-sp-flyer is-pig is-sheep is-trot is-fast' + (ctx.brute ? ' is-ram' : ''), SHEEP_B);
        sh.style.width = sh.style.height = ctx.S + 'px';
        return pigFly(ev, sh, a, ctx);
      }
      const vi = variantOf(ev, pigB && ctx.brute ? 'pigx' : ev.prop), alt = !pigB && vi ? (VAR3[ev.prop] || [])[vi - 1] : null;
      if (pigB) { ctx.S = Math.round(Math.max(46, Math.min(66, c.r * 2 * 1.45))); pigPath(ctx); if (vi) PIG3[ctx.brute ? 'x' : 'g'][vi - 1](ctx); }
      if (ev.prop === 'hammer') S = ctx.S = Math.round(S * (alt && alt.big ? 1.55 : 1.3));
      const own = kit && !(kit.borrow || []).includes(ev.prop);   // 别的游戏自己那几样（借来的照拱猪）
      const end = pigB ? { x: ctx.sx, y: ctx.y } : alt && alt.end ? alt.end(ctx) : (own && kit.landPoint ? kit.landPoint : landPoint)(ev.prop, ctx);
      const el = mk('gz-sp-flyer', pigB ? pigFlyer() : (PROP_B && FLY_ART[ev.prop]) || PIC[ev.prop]);
      if (pigB) { el.classList.add('is-pig', 'is-trot', 'is-fast'); el.style.width = el.style.height = ctx.S + 'px'; return pigFly(ev, el, a, ctx); }
      el.style.width = el.style.height = S + 'px';
      if (reduce()) {   // 减少动画：不飞，直接在落点淡入淡出
        stay(el, at(end.x, end.y, S, S));
        host.sfx('p' + ev.prop, 0);
        afterLand(ev, 600);
        return;
      }
      const frames = [], N = 18;
      let lift = 90 + Math.hypot(end.x - a.x, end.y - a.y) * 0.18;
      // 别的游戏（竖屏、对手全在上面一排）：弧顶别飞出屏幕上沿
      if (kit) lift = Math.max(24, Math.min(lift, Math.min(a.y, end.y) - S));
      const cx = (a.x + end.x) / 2, cy = Math.min(a.y, end.y) - lift;
      for (let i = 0; i <= N; i++) {
        const t = i / N, u = 1 - t;
        const x = u * u * a.x + 2 * u * t * cx + t * t * end.x, y = u * u * a.y + 2 * u * t * cy + t * t * end.y;
        const s = 0.55 + 0.33 * Math.sin(Math.PI * t) + 0.45 * t;
        frames.push({ transform: at(x, y, S, S, ' rotate(' + (((own ? kit.spin : SPIN)[ev.prop] || 0) * t).toFixed(1) + 'deg) scale(' + s.toFixed(3) + ')') });
      }
      host.sfx('whoosh');
      const FLY = 640;
      el.animate(frames, { duration: FLY, easing: 'cubic-bezier(.35,.1,.45,1)', fill: 'forwards' }).finished.then(() => {
        if (PROP_B && (ev.prop === 'rooster' || ev.prop === 'clap')) el.innerHTML = PIC[ev.prop];   // 到了才开叫 / 开拍：声音线这时才画上
        (alt ? alt.land : LANDS[ev.prop])(el, ctx);
        afterLand(ev, alt ? alt.extra || 0 : 0);
      }, () => el.remove());
      host.sfx('p' + ev.prop, FLY);
    }
    // 减少动画：东西待在 tf 那儿，淡入、停一会儿、淡出
    function stay(el, tf) {
      done(el.animate([[0, 0], [1, 0.2], [1, 0.75], [0, 1]].map(([opacity, offset]) => ({ transform: tf, opacity, offset })), { duration: 1200, fill: 'both' }), el);
    }
    /* ───── ?gzemo=b 的送猪 ───── */
    // 从头像哪一边跑过来：左边放不下（贴屏幕边、或者紧挨着别人）就从右边来
    function pigPath(x) {
      const { c, S, k } = x, run = x.brute ? S * 0.8 + 40 * k : S * 0.55 + 26 * k;
      x.d = c.x - c.r - run - S * 0.5 < 6 ? -1 : 1;
      x.sx = c.x - x.d * (c.r + run);        // 落地点
      x.cx = c.x - x.d * (c.r + S * 0.34);   // 拱的时候猪站的地方（鼻子顶到头像边）
      x.y = c.y + c.r * 0.18;
    }
    function pigFly(ev, el, a, x) {
      const { S, d, sx, y } = x, f = d < 0 ? ' scale(-1,1)' : '';
      if (reduce()) {   // 减少动画：不飞不跑，猪 / 羊直接站在头像边上
        pigPath(x);   // 有的演法改过落地点（从天上下来之类），站着不动就照平常那个位置
        el.classList.remove('is-trot', 'is-fast');
        stay(el, at(x.cx, x.y, S, S, x.d < 0 ? ' scale(-1,1)' : ''));
        host.sfx(x.snd || (x.brute ? 'ppigx' : 'ppigb'), 0);
        afterLand(ev, 600);
        return;
      }
      const frames = [], N = 18, lift = 80 + Math.hypot(sx - a.x, y - a.y) * 0.2;
      const mx = (a.x + sx) / 2, my = Math.min(a.y, y) - lift;
      for (let i = 0; i <= N; i++) {
        const t = i / N, u = 1 - t;
        const px = u * u * a.x + 2 * u * t * mx + t * t * sx, py = u * u * a.y + 2 * u * t * my + t * t * y;
        const s = 0.6 + 0.25 * Math.sin(Math.PI * t) + 0.4 * t;
        frames.push({ transform: at(px, py, S, S, ' rotate(' + (d * (-30 + 30 * t)).toFixed(1) + 'deg) scale(' + s.toFixed(3) + ')' + f) });
      }
      host.sfx('whoosh');
      const FLY = 640;
      el.animate(frames, { duration: FLY, fill: 'forwards' }).finished.then(() => {
        (x.land || (x.brute ? pigBrute : pigLand))(el, x);
        afterLand(ev, x.extra || (x.brute ? 1900 : 1400));
      }, () => el.remove());
      host.sfx(x.snd || (x.brute ? 'ppigx' : 'ppigb'), FLY);
    }
    function puff(x, y, dir, k) {   // 落地 / 起跳扬起的小土
      for (let i = 0; i < 3; i++) {
        const s = rnd(9, 14) * k, p = mk('gz-sp-dot');
        p.style.width = p.style.height = s + 'px';
        p.style.background = '#e6dccb';
        const dx = (dir ? dir * (8 + i * 7) : (i - 1) * 12) * k;
        done(p.animate([
          { transform: at(x, y, s, s, ' scale(.4)'), opacity: 0.9 },
          { transform: at(x + dx, y - rnd(4, 10) * k, s, s, ' scale(1.2)'), opacity: 0 },
        ], { duration: 520, delay: i * 40, easing: 'ease-out', fill: 'both' }), p);
      }
    }
    function pigLand(el, x) {
      const { c, S, k, av, d, sx, cx, y } = x, D = 2900;
      // 每一帧都写成同样的「平移 旋转 缩放」，掉头时 scaleX 从 1 平滑过到 −1，看着像转身
      const P = (px, py, o) => ({ transform: at(px, py, S, S, ' rotate(' + ((o.r || 0) * d).toFixed(1) + 'deg) scale(' + ((o.sx || 1) * d * (o.turn ? -1 : 1)).toFixed(3) + ',' + (o.sy || 1) + ')'), opacity: o.op == null ? 1 : o.op, offset: o.t, easing: 'ease-in-out' });
      const back = (n) => cx - d * n * k;
      settle(el, [
        P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), ...hop(P, sx, y, 6 * k, 0.02, 0.09), ...trot(P, sx, cx, y, 3 * k, 0.09, 0.24, 3),
        P(back(8), y, { t: 0.28, r: -10 }), P(back(-5), y + 1, { t: 0.31, r: 12 }),
        P(back(9), y, { t: 0.36, r: -10 }), P(back(-5), y + 1, { t: 0.40, r: 12 }),
        P(back(4), y, { t: 0.45, sx: 1.1, sy: 0.88 }), ...hop(P, back(4), y, 18 * k, 0.465, 0.59, { r: 5 }), P(back(4), y, { t: 0.605, sx: 1.12, sy: 0.87 }),   // 乐得原地蹦两下
        ...hop(P, back(4), y, 13 * k, 0.62, 0.725, { r: 4 }), P(back(4), y, { t: 0.74, sx: 1.1, sy: 0.9 }),
        P(back(8), y, { t: 0.79, turn: 1 }), ...scamper(P, back(8), back(60), y, 9 * k, 0.8, 1, 1),
      ], { duration: D });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.08, () => el.classList.remove('is-fast'));
      later(D * 0.24, () => el.classList.remove('is-trot'));
      const nose = () => ({ x: back(-5) + d * S * 0.38, y: y - S * 0.06 });
      [0.31, 0.40].forEach((t, i) => later(D * t, () => {
        const n = nose();
        sparks(n.x + d * 4 * k, n.y, '#e9b949', k);
        av.animate([{ transform: 'none' }, { transform: 'translateX(' + 7 * d + 'px) rotate(' + 10 * d + 'deg)', offset: 0.3 }, { transform: 'translateX(' + -2 * d + 'px) rotate(' + -3 * d + 'deg)', offset: 0.7 }, { transform: 'none' }], { duration: 360, easing: 'ease-out' });
        if (i === 1) later(160, () => pigFace(c, k));
      }));
      later(D * 0.46, () => { el.classList.add('is-joy'); hearts(back(4), y - S * 0.45, 3, '#f29aa6', k); });
      later(D * 0.78, () => { el.classList.add('is-trot'); puff(back(8), y + S * 0.36, -d, k); });
    }
    function pigFace(c, k) {   // 挨拱的人：头像上冒出猪鼻子、猪耳朵，停一会儿淡掉
      const R = c.r * 2, e = mk('gz-sp-dot gz-sp-pigface', c.bot ? PIG_FACE_BOT : PIG_FACE);
      e.style.width = e.style.height = R + 'px';
      e.style.borderRadius = '0';
      done(e.animate([
        { transform: at(c.x, c.y, R, R, ' scale(.3)'), opacity: 0 },
        { transform: at(c.x, c.y, R, R, ' scale(1.15)'), opacity: 1, offset: 0.1 },
        { transform: at(c.x, c.y, R, R, ' scale(.95)'), opacity: 1, offset: 0.16 },
        { transform: at(c.x, c.y, R, R), opacity: 1, offset: 0.22 },
        { transform: at(c.x, c.y, R, R, ' scale(1.04,.96)'), opacity: 1, offset: 0.5 },
        { transform: at(c.x, c.y, R, R), opacity: 1, offset: 0.8 },
        { transform: at(c.x, c.y - 4 * k, R, R), opacity: 0 },
      ], { duration: 1900, easing: 'ease-out', fill: 'both' }), e);
    }

    // 单机：我扔给机器人 → 机器人有时回一句（约一半）、偶尔扔回来（约两成）
    function afterLand(ev, extra) {
      if (ev.from !== 0 || !host.autoBots || !host.autoBots() || !host.isBot(ev.to) || prefs.hide) return;
      const r = Math.random();
      if (r < 0.5) later(1100 + extra, () => play({ kind: 'chat', from: ev.to, text: pick(REPLIES[ev.prop]) }));
      else if (r < 0.72) later(1300 + extra, () => {
        const back = { kind: 'prop', from: ev.to, to: 0, prop: Math.random() < 0.5 && (one() || (isEmx(ev.prop) ? emx.SETS.me : keysFor(0))).includes(ev.prop) ? ev.prop : pick(keysFor(0)) };
        if (emo3()) back.v = rollV(back.prop, 0);
        play(back);
      });
    }

    // 头顶放得下吗（上家贴着上沿时改在头像右侧）
    function roomy(c, S) { return c.y - c.r - S * 0.95 > 0; }
    function landPoint(k, x) {
      const { c, S } = x;
      if (k === 'coffee' || k === 'water' || k === 'rooster' || k === 'clap' || isEmx(k)) return x.top ? { x: c.x, y: c.y - c.r - S * 0.44 } : { x: c.x + c.r + S * 0.6, y: c.y - 8 };
      if (k === 'pig') return { x: c.x, y: c.y - S * 0.6 };
      if (k === 'heart') return x.top ? { x: c.x, y: c.y - c.r - S * 0.44 } : { x: c.x + c.r + S * 0.6, y: c.y - 8 };
      if (k === 'egg' || k === 'tomato') return { x: c.x, y: c.y - c.r * 0.45 };
      if (k === 'hammer') {   // 锤柄支点 G：抡下来正好砸在脑门上（锤头离支点 0.525S，砸的时候转 −68°）；右边放不下就站左边
        const d = x.hd = c.x + c.r + S * 0.75 > innerWidth - 4 ? -1 : 1, L = S * 0.525, th = -68 * d * Math.PI / 180;
        const H = { x: c.x + d * c.r * 0.2, y: c.y - c.r * 0.82 };
        x.G = { x: H.x - L * Math.sin(th), y: H.y + L * Math.cos(th) };
        return { x: x.G.x, y: x.G.y - S * 0.35 };
      }
      return { x: c.x, y: c.y };
    }

    /* 小零件（尺寸都乘 k：头像小就收一点） */
    function particles(x, y, n, colors, o, k) {
      o = Object.assign({ dist: [30, 60], size: [5, 9], grav: 26, dur: 800, shape: 'dot', spread: [0, 360] }, o);
      for (let i = 0; i < n; i++) {
        const s = rnd(o.size[0], o.size[1]) * k, ang = rnd(o.spread[0], o.spread[1]) * Math.PI / 180, d = rnd(o.dist[0], o.dist[1]) * k;
        const p = mk('gz-sp-dot');
        p.style.width = p.style.height = s + 'px';
        p.style.background = colors[i % colors.length];
        if (o.shape === 'petal') p.style.borderRadius = '60% 0 60% 0';
        if (o.shape === 'drop') p.style.borderRadius = '50% 50% 50% 50% / 60% 60% 40% 40%';
        const ex = x + Math.cos(ang) * d, ey = y + Math.sin(ang) * d, r = rnd(-180, 180);
        done(p.animate([
          { transform: at(x, y, s, s, ' scale(.4)'), opacity: 1 },
          { transform: at(x + (ex - x) * 0.8, y + (ey - y) * 0.8, s, s, ' rotate(' + (r * 0.6).toFixed(0) + 'deg)'), opacity: 1, offset: 0.45 },
          { transform: at(ex, ey + o.grav * k, s, s, ' rotate(' + r.toFixed(0) + 'deg) scale(.8)'), opacity: 0 },
        ], { duration: o.dur * rnd(0.85, 1.15), easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }), p);
      }
    }
    function hearts(x, y, n, color, k) {
      for (let i = 0; i < n; i++) {
        const h = mk('gz-sp-dot', HEART(color)), s = rnd(14, 20) * k, dx = rnd(-26, 26) * k;
        h.style.width = h.style.height = s + 'px';
        done(h.animate([
          { transform: at(x, y, s, s, ' scale(.3)'), opacity: 0 },
          { transform: at(x + dx * 0.4, y - 18 * k, s, s, ' scale(1.1)'), opacity: 1, offset: 0.25 },
          { transform: at(x + dx, y - 62 * k, s, s, ' scale(.9)'), opacity: 0 },
        ], { duration: 1300, delay: i * 180, easing: 'ease-out', fill: 'both' }), h);
      }
    }
    // 头像本身的反应：动的是头像元素（不改它的样式，动画结束就恢复）
    function shake(av, amp, n) {
      const f = [];
      for (let i = 0; i <= n; i++) f.push({ transform: 'translateX(' + (i === n ? 0 : (i % 2 ? -amp : amp) * (1 - i / n)).toFixed(1) + 'px)' });
      av.animate(f, { duration: 70 * n, easing: 'linear' });
    }
    function jump(av) {
      const up = 'cubic-bezier(.33,.67,.67,1)', dn = 'cubic-bezier(.33,0,.67,.33)';   // 抛物线：上去越来越慢、下来越来越快
      av.animate([{ transform: 'none', easing: up }, { transform: 'translateY(-9px)', offset: 0.24, easing: dn }, { transform: 'none', offset: 0.48, easing: 'ease-out' }, { transform: 'translateY(1px) scale(1.04,.96)', offset: 0.64, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 520 });
    }
    function wobble(av) {
      av.animate([{ transform: 'none' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' });
    }
    function tint(c, color, ms) {
      const t = mk('gz-sp-dot'), R = c.r * 2;
      t.style.width = t.style.height = R + 'px';
      t.style.background = color;
      done(t.animate([{ transform: at(c.x, c.y, R, R), opacity: 0.55 }, { transform: at(c.x, c.y, R, R), opacity: 0.45, offset: 0.5 }, { transform: at(c.x, c.y, R, R), opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'both' }), t);
    }
    function glow(c, color) {
      const g = mk('gz-sp-dot'), R = c.r * 2 + 6;
      g.style.width = g.style.height = R + 'px';
      g.style.boxShadow = '0 0 0 3px ' + color;
      done(g.animate([{ transform: at(c.x, c.y, R, R), opacity: 0.9 }, { transform: at(c.x, c.y, R, R, ' scale(1.35)'), opacity: 0 }], { duration: 700, iterations: 2, easing: 'ease-out', fill: 'both' }), g);
    }
    function arcs(x, y, dir, color, times, k) {   // 打鸣声波
      for (let t = 0; t < times; t++) for (let i = 0; i < 2; i++) {
        const s = 26 * k, e = mk('gz-sp-dot', '<svg viewBox="0 0 26 26" width="100%" height="100%"><path d="M8 4q9 9 0 18" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round"/></svg>');
        e.style.width = e.style.height = s + 'px';
        done(e.animate([
          { transform: at(x, y, s, s, ' scale(' + dir + ',1) scale(.5)'), opacity: 0 },
          { transform: at(x + dir * 8 * k, y, s, s, ' scale(' + dir + ',1) scale(.9)'), opacity: 1, offset: 0.3 },
          { transform: at(x + dir * 26 * k, y, s, s, ' scale(' + dir + ',1) scale(1.3)'), opacity: 0 },
        ], { duration: 520, delay: t * 300 + i * 130, easing: 'ease-out', fill: 'both' }), e);
      }
    }
    function sparks(x, y, color, k) {
      for (let i = 0; i < 7; i++) {
        const ang = (-90 + (i - 3) * 30) * Math.PI / 180, l = 12 * k, deg = (i - 3) * 30;
        const s = mk('gz-sp-dot');
        s.style.width = '4px'; s.style.height = l + 'px'; s.style.borderRadius = '2px'; s.style.background = color;
        done(s.animate([
          { transform: at(x + Math.cos(ang) * 10 * k, y + Math.sin(ang) * 10 * k, 4, l, ' rotate(' + deg + 'deg) scaleY(.3)'), opacity: 1 },
          { transform: at(x + Math.cos(ang) * 30 * k, y + Math.sin(ang) * 30 * k, 4, l, ' rotate(' + deg + 'deg) scaleY(1)'), opacity: 0 },
        ], { duration: 380, easing: 'ease-out', fill: 'both' }), s);
      }
    }
    function steam(x, y, k) {
      for (let i = 0; i < 2; i++) {
        const e = mk('gz-sp-dot', '<svg viewBox="0 0 14 30" width="100%" height="100%"><path d="M7 28c-5-5 5-9 0-14s5-9 0-12" fill="none" stroke="#bfb19c" stroke-width="3" stroke-linecap="round"/></svg>');
        const w = 14 * k, h = 30 * k, sx = x + (i ? 9 : -9) * k;
        e.style.width = w + 'px'; e.style.height = h + 'px';
        done(e.animate([
          { transform: at(sx, y, w, h, ' scale(.6)'), opacity: 0 },
          { transform: at(sx, y - 14 * k, w, h), opacity: 0.9, offset: 0.3 },
          { transform: at(sx + 3, y - 40 * k, w, h, ' scale(1.1)'), opacity: 0 },
        ], { duration: 1500, delay: i * 260, easing: 'ease-out', fill: 'both' }), e);
      }
    }
    function drips(x, y, color, k) {
      for (let i = 0; i < 3; i++) {
        const s = 7 * k, d = mk('gz-sp-dot');
        d.style.width = s + 'px'; d.style.height = s * 1.3 + 'px'; d.style.background = color;
        d.style.borderRadius = '50% 50% 50% 50% / 60% 60% 40% 40%';
        const dx = (i - 1) * 14 * k;
        done(d.animate([
          { transform: at(x + dx, y, s, s * 1.3), opacity: 0 },
          { transform: at(x + dx, y + 4, s, s * 1.3), opacity: 1, offset: 0.2 },
          { transform: at(x + dx, y + 34 * k, s, s * 1.3, ' scaleY(1.3)'), opacity: 0 },
        ], { duration: 900, delay: 300 + i * 220, easing: 'ease-in', fill: 'both' }), d);
      }
    }
    function settle(el, frames, opt) { return done(el.animate(frames, Object.assign({ fill: 'forwards' }, opt)), el); }

    /* ───── 六种落地效果 ───── */
    const LAND = {
      flower(el, { c, S, k, av }) {
        settle(el, [{ transform: at(c.x, c.y, S, S, ' rotate(25deg)') }, { transform: at(c.x, c.y, S, S, ' scale(1.25)'), opacity: 1, offset: 0.25 }, { transform: at(c.x, c.y - 6, S, S, ' scale(.9)'), opacity: 0 }], { duration: 520 });
        particles(c.x, c.y - 6, 12, ['#f29aa6', '#f5b36b', '#e3625b', '#f8d35e'], { shape: 'petal', size: [7, 11], dist: [34, 62], grav: 34, dur: 1100 }, k);
        hearts(c.x, c.y - c.r, 2, '#e3625b', k);
        glow(c, '#f29aa6');
        void av;
      },
      coffee(el, x) {
        const { c, S, k, av, top } = x, L = landPoint('coffee', x);
        const px = top ? c.x + 6 * k : L.x - 4, py = top ? c.y - c.r - S * 0.36 : c.y - c.r - 2, R = top ? 115 : -115;
        settle(el, [{ transform: at(L.x, L.y, S, S) }, { transform: at(px, py, S, S, ' rotate(' + (-R / 11).toFixed(1) + 'deg)'), offset: 0.15 },
          { transform: at(px, py, S, S, ' rotate(' + R + 'deg)'), offset: 0.45 }, { transform: at(px, py, S, S, ' rotate(' + R + 'deg)'), opacity: 1, offset: 0.75 },
          { transform: at(px + 10, py - 14, S, S, ' rotate(' + R + 'deg)'), opacity: 0 }], { duration: 1200 });
        later(480, () => {
          particles(c.x - 4, c.y - c.r + 2, 7, ['#7a4a2c', '#8f5a37'], { shape: 'drop', spread: [60, 120], dist: [8, 20], size: [5, 8], grav: 18, dur: 520 }, k);
          const W = c.r * 1.5, H = W / 2;
          const st = mk('gz-sp-dot', '<svg viewBox="0 0 60 30" width="100%" height="100%"><path d="M6 14c0-8 12-10 18-8 6-5 18-3 22 2 8-1 12 6 8 11-2 4-8 4-11 2-1 5-6 6-8 2-3 4-9 4-11 0-5 2-11 1-12-3-4 0-6-3-6-6Z" fill="#7a4a2c"/></svg>');
          st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.borderRadius = '0';
          done(st.animate([{ transform: at(c.x, c.y - c.r * 0.6, W, H, ' scale(.3)'), opacity: 0 }, { transform: at(c.x, c.y - c.r * 0.6, W, H), opacity: 0.9, offset: 0.1 },
            { transform: at(c.x, c.y - c.r * 0.6, W, H), opacity: 0.85, offset: 0.65 }, { transform: at(c.x, c.y - c.r * 0.4, W, H), opacity: 0 }], { duration: 2200, fill: 'both' }), st);
          shake(av, 4, 5);
          steam(c.x, c.y - c.r * 0.7, k);
        });
      },
      water(el, x) {
        const { c, S, k, av, top } = x, L = landPoint('water', x);
        const px = top ? c.x - 14 * k : L.x + 2, py = top ? c.y - c.r - S * 0.44 : c.y - c.r + 2;
        const T = PROP_B ? -35 : 0, d1 = 20 + T, d2 = -125 + T;   // 预览：飞的时候桶是正的（图标本身是歪的 −35°），倒的角度照样
        settle(el, [{ transform: at(L.x, L.y, S, S) }, { transform: at(px, py, S, S, ' rotate(' + d1 + 'deg)'), offset: 0.2 }, { transform: at(px, py, S, S, ' rotate(' + d2 + 'deg)'), offset: 0.42 },
          { transform: at(px, py, S, S, ' rotate(' + d2 + 'deg)'), opacity: 1, offset: 0.7 }, { transform: at(px + (top ? -12 : 14), py - 16, S, S, ' rotate(' + d2 + 'deg)'), opacity: 0 }], { duration: 1100 });
        later(420, () => {
          const B = 34 * k, blob = mk('gz-sp-dot');
          blob.style.width = blob.style.height = B + 'px'; blob.style.background = '#a9d8f2';
          blob.style.borderRadius = '50% 50% 50% 50% / 40% 40% 60% 60%';
          blob.animate([{ transform: at(c.x - 4, c.y - c.r - 6, B, B, ' scale(.5,.8)') }, { transform: at(c.x, c.y - 4, B, B, ' scale(1.5,.7)'), opacity: 0.9 }], { duration: 170, easing: 'ease-in', fill: 'forwards' })
            .finished.then(() => {
              blob.remove();
              particles(c.x, c.y - 6, 16, ['#a9d8f2', '#7cc0e8', '#cfeaf8'], { shape: 'drop', dist: [30, 66], size: [6, 11], grav: 40, dur: 900 }, k);
              tint(c, '#6aa3d4', 1700);
              shake(av, 6, 8);
              drips(c.x, c.y + c.r - 4, '#7cc0e8', k);
            }, () => blob.remove());
        });
      },
      rooster(el, x) {
        const { c, S, k, av, top } = x, L = landPoint('rooster', x);
        const px = top ? c.x + 2 : L.x, py = top ? c.y - c.r - S * 0.36 : L.y;
        settle(el, [
          { transform: at(L.x, L.y, S, S, ' rotate(720deg)') }, { transform: at(px, py + 4, S, S, ' scale(1.1,.9)'), offset: 0.08 },
          { transform: at(px, py - 4, S, S, ' rotate(-10deg)'), offset: 0.16 }, { transform: at(px, py, S, S, ' rotate(8deg)'), offset: 0.24 },
          { transform: at(px, py - 4, S, S, ' rotate(-10deg)'), offset: 0.32 }, { transform: at(px, py, S, S, ' rotate(8deg)'), offset: 0.40 },
          { transform: at(px, py - 4, S, S, ' rotate(-10deg)'), offset: 0.48 }, { transform: at(px, py, S, S), offset: 0.62, opacity: 1 },
          { transform: at(px + 60 * k, py - 70 * k, S, S, ' rotate(20deg) scale(.7)'), opacity: 0 }], { duration: 1700, easing: 'ease-out' });
        arcs(px + S * 0.44, py - 10 * k, 1, '#c9a96e', 3, k);
        arcs(px - S * 0.44, py - 10 * k, -1, '#c9a96e', 3, k);
        jump(av);
        later(520, () => shake(av, 4, 6));
      },
      clap(el, x) {
        const { c, S, k } = x, L = landPoint('clap', x), f = [{ transform: at(L.x, L.y, S, S) }];
        for (let i = 0; i < 3; i++) {
          f.push({ transform: at(L.x, L.y, S, S, ' scale(1.15,1)'), offset: 0.1 + i * 0.22 });
          f.push({ transform: at(L.x, L.y, S, S, ' scale(.8,1.05)'), offset: 0.19 + i * 0.22 });
        }
        f.push({ transform: at(L.x, L.y, S, S), opacity: 1, offset: 0.82 }, { transform: at(L.x, L.y - 10, S, S), opacity: 0 });
        settle(el, f, { duration: 1300 });
        for (let i = 0; i < 3; i++) later(1300 * (0.19 + i * 0.22), () => sparks(L.x, L.y - S * 0.36, '#e9b949', k));
        glow(c, '#e9b949');
      },
      pig(el, x) {
        // 从头像左边蹦过去拱；左边贴着屏幕边（比如我自己的头像）就从右边来，小猪掉个头
        const { c, S, k, av } = x, L = landPoint('pig', x);
        const d = c.x - c.r - S * 1.1 < 4 ? -1 : 1, f = d < 0 ? ' scale(-1,1)' : '';
        const sx = c.x - d * (c.r + S * 0.6), y = c.y + 8 * k, X = (n) => sx + d * n * k;
        settle(el, [
          { transform: at(L.x, L.y, S, S, ' rotate(' + 360 * d + 'deg)' + f) }, { transform: at(sx, y, S, S, f + ' scale(1.1,.88)'), offset: 0.14 },
          { transform: at(X(8), y - 16 * k, S, S, ' rotate(' + -8 * d + 'deg)' + f), offset: 0.26 }, { transform: at(X(14), y, S, S, f + ' scale(1.08,.9)'), offset: 0.38 },
          { transform: at(X(20), y - 14 * k, S, S, ' rotate(' + -8 * d + 'deg)' + f), offset: 0.5 }, { transform: at(X(26), y, S, S, f), offset: 0.6 },
          { transform: at(X(36), y - 2, S, S, ' rotate(' + 10 * d + 'deg)' + f), offset: 0.66 }, { transform: at(X(26), y, S, S, f), opacity: 1, offset: 0.8 },
          { transform: at(X(18), y + 4, S, S, f + ' scale(.8)'), opacity: 0 }], { duration: 1900, easing: 'ease-out' });
        later(1200, () => { wobble(av); hearts(c.x - 10 * d, c.y - c.r, 3, '#f29aa6', k); });
      },
    };

    /* ───── ?gzemo2 的新道具（机器人那套：鸡蛋 / 番茄 / 锤子 / 狠送猪；真人那套：比心）───── */
    function burst(x, y, s) {   // 砸中那一下：黄色爆炸星
      const e = mk('gz-sp-dot', BURST);
      e.style.width = e.style.height = s + 'px'; e.style.borderRadius = '0';
      done(e.animate([{ transform: at(x, y, s, s, ' scale(.2) rotate(-20deg)'), opacity: 1 }, { transform: at(x, y, s, s, ' scale(1.1) rotate(0deg)'), opacity: 1, offset: 0.35 },
        { transform: at(x, y, s, s, ' scale(1.25) rotate(8deg)'), opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'both' }), e);
    }
    function squash(av, amt) {   // 头像被砸扁一下再弹回来
      const a = amt || 1;
      av.animate([{ transform: 'none' }, { transform: 'translateY(' + 4 * a + 'px) scale(' + (1 + 0.2 * a) + ',' + (1 - 0.3 * a) + ')', offset: 0.25 },
        { transform: 'scale(' + (1 - 0.05 * a) + ',' + (1 + 0.07 * a) + ')', offset: 0.65 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
    }
    function dizzy(c, k, ms) {   // 头顶转圈的小星星
      const n = 3, s = 13 * k, rx = c.r * 0.85, ry = c.r * 0.22, cy = c.y - c.r - 4 * k, D = ms || 1600;
      for (let i = 0; i < n; i++) {
        const e = mk('gz-sp-dot', STAR), f = [];
        e.style.width = e.style.height = s + 'px'; e.style.borderRadius = '0';
        for (let j = 0; j <= 16; j++) {
          const t = j / 16, ang = (i / n + t * 2.2) * Math.PI * 2, z = Math.sin(ang);
          f.push({ transform: at(c.x + Math.cos(ang) * rx, cy + z * ry, s, s, ' scale(' + (0.8 + 0.25 * z).toFixed(2) + ')'), opacity: t < 0.08 ? t / 0.08 : t > 0.85 ? (1 - t) / 0.15 : 1 });
        }
        done(e.animate(f, { duration: D, easing: 'linear', fill: 'both' }), e);
      }
    }
    function bump(c, k) {   // 头顶鼓个包
      if (EMO3) {   // ?gzemo3：包长在头像边上、底边埋进头像一点，顺着那一处的圆弧立起来；右上角是剩牌数角标，所以长在头顶偏左
        const ang = -20 * Math.PI / 180, w = c.r * 0.86, h = c.r * 0.62;
        const bx = c.x + Math.sin(ang) * c.r * 0.9, by = c.y - Math.cos(ang) * c.r * 0.9, e = mk('gz-sp-dot', BUMP3);
        e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.borderRadius = '0'; e.style.transformOrigin = '50% 100%';
        const T = (sc, o) => Object.assign({ transform: at(bx, by - h / 2, w, h, ' rotate(-20deg) scale(' + sc + ')') }, o);
        done(e.animate([T('.3,.1', { opacity: 1 }), T('1.18', { opacity: 1, offset: 0.1 }), T('.94,1.04', { opacity: 1, offset: 0.17 }), T('1', { opacity: 1, offset: 0.24 }),
          T('1', { opacity: 1, offset: 0.82 }), T('.5', { opacity: 0 })], { duration: 2000, easing: 'ease-out', fill: 'both' }), e);
        return;
      }
      const w = 22 * k, h = 16 * k, e = mk('gz-sp-dot', BUMP), x = c.x + c.r * 0.18, y = c.y - c.r - h * 0.28;
      e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.borderRadius = '0';
      done(e.animate([{ transform: at(x, y + h * 0.4, w, h, ' scale(.2,.1)'), opacity: 1 }, { transform: at(x, y, w, h, ' scale(1.15)'), opacity: 1, offset: 0.12 },
        { transform: at(x, y, w, h), opacity: 1, offset: 0.2 }, { transform: at(x, y, w, h), opacity: 1, offset: 0.8 }, { transform: at(x, y, w, h, ' scale(.6)'), opacity: 0 }], { duration: 1900, easing: 'ease-out', fill: 'both' }), e);
    }
    function splat(el, x, art, colors, drip) {   // 鸡蛋 / 番茄：砸在脑门上，糊一脸、往下淌
      const { c, S, k, av } = x, L = landPoint('egg', x);
      settle(el, [{ transform: at(L.x, L.y, S, S) }, { transform: at(L.x, L.y + 4, S, S, ' scale(1.45,.45)'), opacity: 0.9, offset: 0.5 }, { transform: at(L.x, L.y + 6, S, S, ' scale(1.6,.3)'), opacity: 0 }], { duration: 140 });
      const R = c.r * 2 * 1.08, e = mk('gz-sp-dot', art), y0 = c.y - c.r * 0.22;
      e.style.width = e.style.height = R + 'px'; e.style.borderRadius = '0';
      done(e.animate([{ transform: at(c.x, y0, R, R, ' scale(.4,.25)'), opacity: 1 }, { transform: at(c.x, y0, R, R, ' scale(1.12,.92)'), opacity: 1, offset: 0.05 },
        { transform: at(c.x, y0, R, R), opacity: 1, offset: 0.1 }, { transform: at(c.x, y0 + 5 * k, R, R, ' scale(1,1.06)'), opacity: 1, offset: 0.75 },
        { transform: at(c.x, y0 + 14 * k, R, R, ' scale(.96,1.12)'), opacity: 0 }], { duration: 2300, easing: 'ease-in', fill: 'both' }), e);
      particles(L.x, L.y, 12, colors, { shape: 'petal', dist: [26, 58], size: [6, 10], grav: 40, dur: 800 }, k);
      shake(av, 6, 8);
      squash(av, 0.7);
      drips(c.x, c.y + c.r - 6, drip, k);
    }
    const LAND2 = {
      egg(el, x) { splat(el, x, EGG_SPLAT, ['#fbf1dc', '#efe4cc', '#f5b829'], '#f5b829'); },
      tomato(el, x) { splat(el, x, TOMATO_SPLAT, ['#e0534a', '#c23f37', '#f08a80'], '#e0534a'); },
      hammer(el, x) {
        // 锤柄底下当支点（transform-origin），在头像一侧抡两下砸脑门
        const { c, S, k, av } = x, d = x.hd, G = x.G, f = (r) => ({ transform: at(G.x, G.y - S * 0.35, S, S, ' rotate(' + r * d + 'deg)') });
        el.style.transformOrigin = '50% 85%';
        const D = 1900, hit = -68;
        settle(el, [f(0), Object.assign(f(28), { offset: 0.14, easing: 'ease-in' }), Object.assign(f(hit), { offset: 0.22 }), Object.assign(f(hit + 14), { offset: 0.3 }),
          Object.assign(f(30), { offset: 0.44, easing: 'ease-in' }), Object.assign(f(hit), { offset: 0.52 }), Object.assign(f(hit + 12), { offset: 0.6 }),
          Object.assign(f(hit + 12), { offset: 0.78, opacity: 1 }), { transform: at(G.x + d * 16 * k, G.y - S * 0.35 - 20 * k, S, S, ' rotate(' + (hit + 30) * d + 'deg)'), opacity: 0 }], { duration: D });
        const H = { x: c.x + d * c.r * 0.2, y: c.y - c.r * 0.82 };
        [0.22, 0.52].forEach((t, i) => later(D * t, () => {
          burst(H.x, H.y, (i ? 46 : 36) * k);
          squash(av, i ? 1 : 0.7);
          if (i) { bump(c, k, d); dizzy(c, k, 1700); }
        }));
      },
      heart(el, x) {   // 真人那套：比心，头顶跳两下、冒小心心
        const { c, S, k } = x, L = landPoint('heart', x), f = [{ transform: at(L.x, L.y, S, S) }];
        [0.16, 0.42].forEach((o) => { f.push({ transform: at(L.x, L.y, S, S, ' scale(1.28)'), offset: o }); f.push({ transform: at(L.x, L.y, S, S, ' scale(.94)'), offset: o + 0.12 }); });
        f.push({ transform: at(L.x, L.y, S, S), opacity: 1, offset: 0.8 }, { transform: at(L.x, L.y - 12, S, S, ' scale(.8)'), opacity: 0 });
        settle(el, f, { duration: 1400 });
        later(220, () => hearts(L.x, L.y - S * 0.3, 4, '#f2788a', k));
        glow(c, '#f2788a');
      },
    };
    /* 狠版送猪（只对机器人）：冷着脸冲过去一头撞飞、跳到头顶踩两脚，头像冒猪鼻子、眼冒金星，猪美滋滋地跑开 */
    function pigBrute(el, x) {
      const { c, S, k, av, d, sx, cx, y } = x, D = 3300;
      el.classList.add('is-mad');
      const P = (px, py, o) => ({ transform: at(px, py, S, S, ' rotate(' + ((o.r || 0) * d).toFixed(1) + 'deg) scale(' + ((o.sx || 1) * d * (o.turn ? -1 : 1)).toFixed(3) + ',' + (o.sy || 1) + ')'), opacity: o.op == null ? 1 : o.op, offset: o.t, easing: o.e || 'ease-in-out' });
      const back = (n) => cx - d * n * k, top = c.y - c.r * 0.7 - S * 0.3;
      settle(el, [
        P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), ...hop(P, sx, y, 5 * k, 0.015, 0.075),
        P(sx - d * 8 * k, y + 2, { t: 0.15, r: 10, sx: 1.08, sy: 0.9 }), P(sx - d * 8 * k, y + 2, { t: 0.19, r: 10, sx: 1.1, sy: 0.88, e: 'ease-in' }),   // 蓄力：往后一缩
        P(cx + d * 4 * k, y, { t: 0.25, r: -10, sx: 1.12, sy: 0.9 }),   // 冲！一头撞上
        ...leap(P, cx + d * 4 * k, y, back(18), y, y - 11 * k, 0.257, 0.34, { r: -12 }), P(back(18), y, { t: 0.355, sx: 1.14, sy: 0.84 }),   // 被弹回来，一蹲
        ...leap(P, back(18), y, c.x, top, top - 20 * k, 0.38, 0.495, { r: 10 }), P(c.x, top + 2, { t: 0.507, sx: 1.18, sy: 0.82 }),   // 跳上头顶
        ...hop(P, c.x, top, 16 * k, 0.518, 0.596), P(c.x, top + 2, { t: 0.607, sx: 1.18, sy: 0.82 }),
        ...hop(P, c.x, top, 16 * k, 0.618, 0.696), P(c.x, top + 2, { t: 0.707, sx: 1.18, sy: 0.82 }),   // 踩两脚
        P(c.x, top, { t: 0.74, turn: 1, sx: 1.06, sy: 0.92 }), ...leap(P, c.x, top, back(30), y, top - 12 * k, 0.762, 0.865, { r: 10, turn: 1 }), P(back(30), y, { t: 0.877, turn: 1, sx: 1.12, sy: 0.88 }),
        ...scamper(P, back(30), back(78), y, 8 * k, 0.885, 1, 1),
      ], { duration: D });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.07, () => el.classList.remove('is-fast'));
      later(D * 0.15, () => el.classList.add('is-fast'));
      later(D * 0.25, () => {
        el.classList.remove('is-trot', 'is-fast');
        const hx = c.x - d * c.r * 0.85;
        burst(hx, y - S * 0.05, 46 * k);
        av.animate([{ transform: 'none' }, { transform: 'translateX(' + 20 * d + 'px) rotate(' + 28 * d + 'deg)', offset: 0.2 },
          { transform: 'translateX(' + -5 * d + 'px) rotate(' + -9 * d + 'deg)', offset: 0.55 }, { transform: 'translateX(' + 2 * d + 'px) rotate(' + 3 * d + 'deg)', offset: 0.8 }, { transform: 'none' }], { duration: 640, easing: 'ease-out' });
      });
      [0.5, 0.6, 0.7].forEach((t, i) => later(D * t, () => {
        squash(av, i ? 1 : 0.6);
        puff(c.x, c.y - c.r + 2, 0, k * 0.8);
        if (i === 2) { pigFace(c, k); dizzy(c, k, 1500); }
      }));
      later(D * 0.75, () => { el.classList.remove('is-mad'); el.classList.add('is-joy', 'is-trot'); });
      later(D * 0.82, () => hearts(back(30), y - S * 0.45, 2, '#f29aa6', k));
    }

    /* ───── ?gzemo3=b：多出来的几套（第一套还是上面原来的）───── */
    // 和 pigLand 一样的帧写法：平移 + 旋转 + 缩放（d = 朝向，turn = 掉头），sz = 这只猪多大
    const PF = (sz, d) => (px, py, o) => ({ transform: at(px, py, sz, sz, ' rotate(' + ((o.r || 0) * d).toFixed(1) + 'deg) scale(' + ((o.sx || 1) * d * (o.turn ? -1 : 1)).toFixed(3) + ',' + (o.sy || 1) + ')'), opacity: o.op == null ? 1 : o.op, offset: o.t, easing: o.e || 'ease-in-out' });
    const feetY = (c, S) => c.y - c.r + 3 - S * 0.3;   // 猪站在头像顶上时，猪的中心在哪
    /* 一跳 = 一条抛物线（2026-12-24 用户：羊跳过别人时轨迹诡异）：横着匀速、竖着按重力加减速，切成一小段一小段给浏览器。
     * 别再只写「起跳 / 最高点 / 落地」几个关键帧：帧与帧之间是直线，每帧还各自缓停一次，看着就是折线、在半空一顿一顿。
     * (x0,y0) 跳到 (x1,y1)，最高到 top，占 t0–t1；o.r = 抬头 / 低头最多几度，o.turn = 掉了头往回跳，o.fade = 边跳边淡出 */
    function leap(P, x0, y0, x1, y1, top, t0, t1, o) {
      const h0 = Math.sqrt(Math.max(1, y0 - top)), h1 = Math.sqrt(Math.max(1, y1 - top)), m = h0 / (h0 + h1), N = o.n || 16, out = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N, g = f < m ? f / m / 2 : 0.5 + (f - m) / (1 - m) / 2, w = Math.sin(2 * Math.PI * g), up = Math.sin(Math.PI * f), z = o.fade ? 1 - 0.2 * f : 1;
        out.push(P(x0 + (x1 - x0) * f, i === N ? y1 : top + Math.pow(h0 * (f - m) / m, 2), { t: Math.min(1, t0 + (t1 - t0) * f), turn: o.turn, r: (o.turn ? 1 : -1) * (o.r || 0) * w,
          sx: z * (1 - 0.05 * up), sy: z * (1 + 0.05 * up), op: o.fade ? 1 - f : 1, e: 'linear' }));
      }
      return out;
    }
    /* 猪羊离了地一律走 leap（2026-12-26 用户：别像氢气球那样飘）。hop = 原地跳 lift 高；trot = 从 x0 小跑到 x1，n 小步，横着一路匀速。
     * 时间照重力来：跳 h 像素高，在空中约 √(h / 140) 秒（14 px ≈ 0.32 秒，3 px ≈ 0.15 秒），别给长了 */
    const CALM = 0.65;   // 原地蹦的高度一律打六五折（2026-12-26 用户：「动的幅度有点太大了，太闹腾」）；矮了就早点落地，剩下的时间站着，别拖成慢动作
    const hop = (P, x, y, lift, t0, t1, o) => { const m = (t0 + t1) / 2, w = (t1 - t0) / 2 * Math.sqrt(CALM); return [P(x, y, { t: t0 }), ...leap(P, x, y, x, y, y - lift * CALM, m - w, m + w, Object.assign({ n: 10 }, o)), P(x, y, { t: t1 })]; };
    const trot = (P, x0, x1, y, lift, t0, t1, n, o) => Array.from({ length: n }, (_, i) => leap(P, x0 + (x1 - x0) * i / n, y, x0 + (x1 - x0) * (i + 1) / n, y, y - lift, t0 + (t1 - t0) * i / n, t0 + (t1 - t0) * (i + 1) / n,
      { r: 4, n: 6, turn: o && o.turn, fade: o && o.fade && i === n - 1 })).flat();
    // 小碎步跑开：三小步，步子低、落得快，最后一步边跑边淡出
    const scamper = (P, x0, x1, y, lift, t0, t1, turn) => trot(P, x0, x1, y, lift * 0.5, t0, t1, 3, { turn, fade: 1 });
    function hopOff(x, P, y0, lift, t0, t1) {   // 从头顶掉个头，朝外跳下来，跑开（接在帧表最后）；t0 起跳、t1 落地
      const { c, S, k, d, gy, sx } = x, xs = c.x - d * (c.r + S * 0.5);
      return [P(sx, y0, { t: t0 - 0.01, turn: 1, sx: 1.08, sy: 0.9 })].concat(leap(P, sx, y0, xs, gy, y0 - lift, t0, t1, { r: 14, turn: 1 }),
        P(xs, gy, { t: t1 + 0.015, turn: 1, sx: 1.12, sy: 0.88 }), scamper(P, xs, xs - d * 62 * k, gy, 9 * k, t1 + 0.04, 1, 1));
    }
    const PIG3 = {
      g: [
        (x) => { x.gy = x.y; x.sx = x.c.x; x.y = feetY(x.c, x.S); x.land = pigSit; x.extra = 1700; },   // 二：一屁股坐到头顶上扭屁股
        (x) => { x.land = pigTrain; x.extra = 1900; },                                                    // 三：猪妈妈带两只小猪来拱
      ],
      x: [
        (x) => { x.gy = x.y; x.sx = x.c.x; x.y = feetY(x.c, x.S); x.land = pigSlam; x.extra = 1900; },   // 二：高高跳起，屁股坐扁
        (x) => { x.land = pigRam; x.extra = 2100; },   // 三：连撞三下，最后一下撞得头像转一圈
      ],
    };
    function pigSit(el, x) {
      const { c, S, k, av, sx, y } = x, D = 3000, P = PF(S, x.d);
      settle(el, [
        P(sx, y, { t: 0, sx: 1.22, sy: 0.78 }), ...hop(P, sx, y, 5 * k, 0.02, 0.085),
        P(sx, y, { t: 0.14, r: -12 }), P(sx, y, { t: 0.2, r: 12 }), P(sx, y, { t: 0.26, r: -12 }), P(sx, y, { t: 0.32, r: 12 }), P(sx, y, { t: 0.38, r: -10 }), P(sx, y, { t: 0.44, r: 8 }),
        P(sx, y, { t: 0.49, sx: 1.1, sy: 0.88 }), ...hop(P, sx, y, 13 * k, 0.505, 0.608, { r: 4 }), P(sx, y, { t: 0.622, sx: 1.12, sy: 0.88 }),
      ].concat(hopOff(x, P, y, 14 * k, 0.675, 0.79)), { duration: D });
      el.classList.remove('is-fast', 'is-trot');
      squash(av, 0.6); puff(sx, y + S * 0.34, 0, k * 0.8);
      later(D * 0.12, () => el.classList.add('is-joy'));
      [0.14, 0.26, 0.38].forEach((t) => later(D * t, () => squash(av, 0.25)));
      later(D * 0.3, () => { pigFace(c, k); hearts(sx, y - S * 0.4, 3, '#f29aa6', k); });
      later(D * 0.61, () => squash(av, 0.5));
      later(D * 0.79, () => { el.classList.add('is-trot'); puff(c.x - x.d * (c.r + S * 0.5), x.gy + S * 0.36, -x.d, k); });
    }
    function pigTrain(el, x) {
      const { c, S, k, av, d, sx, cx, y } = x, D = 3300, P = PF(S, d);
      const back = (n) => cx - d * n * k;
      settle(el, [
        P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), P(sx, y, { t: 0.06 }), P(sx, y, { t: 0.14 }),   // 等两只小猪蹦出来
        ...trot(P, sx, cx, y, 3 * k, 0.14, 0.26, 3),
        P(back(10), y, { t: 0.31, r: -10 }), P(back(-5), y + 1, { t: 0.35, r: 12 }), P(back(4), y, { t: 0.42 }),
        P(back(4), y, { t: 0.66 }), P(back(8), y, { t: 0.72, turn: 1 }), ...trot(P, back(8), back(70), y, 4.5 * k, 0.73, 1, 5, { turn: 1, fade: 1 }),
      ], { duration: D });
      later(D * 0.06, () => el.classList.remove('is-fast'));
      later(D * 0.26, () => el.classList.remove('is-trot'));
      later(D * 0.35, () => { sparks(back(-5) + d * S * 0.4, y - S * 0.06, '#e9b949', k); av.animate([{ transform: 'none' }, { transform: 'translateX(' + 7 * d + 'px) rotate(' + 10 * d + 'deg)', offset: 0.3 }, { transform: 'none' }], { duration: 360, easing: 'ease-out' }); });
      later(D * 0.4, () => pigFace(c, k));
      later(D * 0.66, () => el.classList.add('is-trot'));
      // 两只小猪：跟在后面，到了一前一后蹦一下冒心心，再跟着妈妈跑走
      const s = Math.round(S * 0.56), py = y + (S - s) * 0.3, Q = PF(s, d);
      [0, 1].forEach((i) => {
        const p = mk('gz-sp-flyer is-pig is-trot', pigFlyer());
        p.style.width = p.style.height = s + 'px';
        const gap = (S * 0.5 + s * 0.75 * i + 6 * k), home = cx - d * gap, start = sx - d * gap, j = i * 0.04;
        settle(p, [
          Q(start, py, { t: 0, sx: 0.4, sy: 0.4, op: 0 }), Q(start, py, { t: 0.02 + j, sx: 0.4, sy: 0.4, op: 0 }), ...hop(Q, start, py, 11 * k, 0.05 + j, 0.135 + j), Q(start, py, { t: 0.147 + j, sx: 1.12, sy: 0.88 }),
          ...trot(Q, start, home, py, 3 * k, 0.16 + j, 0.28 + j, 3),
          Q(home, py, { t: 0.41 + i * 0.08 }), Q(home, py, { t: 0.435 + i * 0.08, sx: 1.12, sy: 0.86 }), ...hop(Q, home, py, 15 * k, 0.445 + i * 0.08, 0.545 + i * 0.08, { r: 6 }), Q(home, py, { t: 0.557 + i * 0.08, sx: 1.12, sy: 0.88 }), Q(home, py, { t: 0.59 + i * 0.08 }),
          Q(home, py, { t: 0.68 + j }), Q(home - d * 4 * k, py, { t: 0.73 + j, turn: 1 }), ...trot(Q, home - d * 4 * k, home - d * 66 * k, py, 4 * k, 0.74 + j, 1, 5, { turn: 1, fade: 1 }),
        ], { duration: D });
        later(D * (0.04 + j), () => puff(start, py + s * 0.36, 0, k * 0.7));
        later(D * (0.49 + i * 0.08), () => { p.classList.add('is-joy'); hearts(home, py - s * 0.5, 2, '#f29aa6', k * 0.8); });
      });
    }
    function pigSlam(el, x) {
      const { c, S, k, av, sx, y, gy } = x, D = 3100, P = PF(S, x.d), hy = c.y - c.r * 0.5 - S * 0.12, apex = Math.min(y - 8 * k, Math.max(S * 0.5, y - 38 * k)), T0 = 0.28 - (Math.sqrt(y - apex) + Math.sqrt(hy - apex)) * Math.sqrt(2 / 1300) * 1000 / D;   // T0 = 起跳：跳多高就在空中待多久，正好 0.28 砸到
      el.classList.add('is-mad'); el.classList.remove('is-fast', 'is-trot');
      settle(el, [
        P(sx, y, { t: 0, sx: 1.2, sy: 0.8 }), P(sx, y, { t: T0 * 0.35 }), P(sx, y + 1, { t: T0 * 0.85, sx: 1.16, sy: 0.8, e: 'ease-in' }), ...leap(P, sx, y, sx, hy, apex, T0, 0.28, { r: 6 }),   // 落在头顶上，一蹲，高高跳起来
        P(sx, hy, { t: 0.292, sx: 1.3, sy: 0.68 }),   // 屁股砸下来
        P(sx, hy - 3, { t: 0.33, sx: 1.08, sy: 0.92 }), P(sx, hy, { t: 0.4, r: -8 }), P(sx, hy, { t: 0.46, r: 8 }), P(sx, hy, { t: 0.52 }),
      ].concat(hopOff(x, P, hy, 17 * k, 0.616, 0.74)), { duration: D });
      squash(av, 0.4);
      later(D * 0.28, () => {
        burst(c.x, c.y - c.r * 0.6, 54 * k);
        av.animate([{ transform: 'none' }, { transform: 'translateY(' + 6 * k + 'px) scale(1.34,.56)', offset: 0.12 }, { transform: 'translateY(' + 5 * k + 'px) scale(1.3,.62)', offset: 0.55 },
          { transform: 'scale(.92,1.1)', offset: 0.8 }, { transform: 'none' }], { duration: D * 0.34, easing: 'ease-out' });
        particles(c.x, c.y - c.r * 0.4, 10, ['#e6dccb', '#f8d35e', '#fff6d0'], { dist: [28, 56], size: [5, 9], grav: 20, dur: 700 }, k);
      });
      later(D * 0.4, () => { pigFace(c, k); dizzy(c, k, 1700); });
      later(D * 0.6, () => { el.classList.remove('is-mad'); el.classList.add('is-joy'); });
      later(D * 0.74, () => { el.classList.add('is-trot'); puff(c.x - x.d * (c.r + S * 0.5), gy + S * 0.36, -x.d, k); });
    }
    function pigRam(el, x) {
      const { c, S, k, av, d, sx, cx, y } = x, D = 3500, P = PF(S, d);
      const back = (n) => cx - d * n * k, hit = cx + d * 4 * k;
      el.classList.add('is-mad');
      settle(el, [
        P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), P(sx, y, { t: 0.06 }),
        P(hit, y, { t: 0.14, r: -10, sx: 1.1, sy: 0.9, e: 'ease-in' }), ...leap(P, hit, y, back(16), y, y - 6 * k, 0.147, 0.21, { r: -8 }), P(back(16), y, { t: 0.222, sx: 1.1, sy: 0.9, e: 'ease-in' }),   // 一（每回都弹回来落了地再冲）
        P(hit, y, { t: 0.28, r: -10, sx: 1.1, sy: 0.9, e: 'ease-in' }), ...leap(P, hit, y, back(18), y, y - 6 * k, 0.287, 0.35, { r: -8 }), P(back(18), y, { t: 0.362, sx: 1.1, sy: 0.9 }),   // 二
        P(back(34), y, { t: 0.42, r: 12, sx: 1.08, sy: 0.9 }), P(back(36), y + 2, { t: 0.5, r: 14, sx: 1.12, sy: 0.86, e: 'ease-in' }),   // 退远一点蓄力
        P(hit + d * 4 * k, y, { t: 0.56, r: -14, sx: 1.16, sy: 0.86 }), ...leap(P, hit + d * 4 * k, y, back(22), y, y - 9 * k, 0.568, 0.646, { r: -14 }), P(back(22), y, { t: 0.659, sx: 1.12, sy: 0.88 }), P(back(22), y, { t: 0.7 }),   // 三！
        P(back(22), y, { t: 0.74 }), P(back(26), y, { t: 0.78, turn: 1 }), ...trot(P, back(26), back(84), y, 5 * k, 0.79, 1, 4, { turn: 1, fade: 1 }),
      ], { duration: D });
      later(D * 0.06, () => el.classList.remove('is-trot', 'is-fast'));
      const hx = c.x - d * c.r * 0.85;
      [[0.14, 30, 12], [0.28, 36, 18]].forEach(([t, b, r]) => later(D * t, () => {
        burst(hx, y - S * 0.05, b * k);
        av.animate([{ transform: 'none' }, { transform: 'translateX(' + 10 * d + 'px) rotate(' + r * d + 'deg)', offset: 0.25 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
      }));
      later(D * 0.56, () => {
        burst(hx, y - S * 0.05, 56 * k);
        av.animate([{ transform: 'none' }, { transform: 'translateX(' + 16 * d + 'px) rotate(' + 120 * d + 'deg)', offset: 0.3 }, { transform: 'translateX(' + 6 * d + 'px) rotate(' + 300 * d + 'deg)', offset: 0.7 }, { transform: 'rotate(' + 360 * d + 'deg)' }], { duration: 820, easing: 'ease-out' });
      });
      later(D * 0.68, () => { pigFace(c, k); dizzy(c, k, 1600); });
      later(D * 0.74, () => { el.classList.remove('is-mad'); el.classList.add('is-joy', 'is-trot'); hearts(back(24), y - S * 0.45, 2, '#f29aa6', k); });
    }
    // 别的道具的第二套：end = 飞到哪（不给就照原来），land = 落地以后，extra = 机器人回应往后推多久
    const VAR3 = {
      hammer: [{   // 二：一把更大的锤子，慢慢抡满、一锤到底，头像被砸扁好一会儿才弹回来
        big: true, extra: 600,
        land(el, x) {
          const { c, S, k, av } = x, d = x.hd, G = x.G, f = (r, o) => Object.assign({ transform: at(G.x, G.y - S * 0.35, S, S, ' rotate(' + r * d + 'deg)') }, o);
          el.style.transformOrigin = '50% 85%';
          const D = 2500, hit = -68;
          settle(el, [f(0), f(34, { offset: 0.14 }), f(30, { offset: 0.2 }), f(38, { offset: 0.26 }), f(32, { offset: 0.31 }), f(44, { offset: 0.38, easing: 'cubic-bezier(.7,0,1,.6)' }),
            f(hit, { offset: 0.45 }), f(hit + 6, { offset: 0.5 }), f(hit + 6, { offset: 0.8, opacity: 1 }),
            { transform: at(G.x + d * 16 * k, G.y - S * 0.35 - 20 * k, S, S, ' rotate(' + (hit + 30) * d + 'deg)'), opacity: 0 }], { duration: D });
          const H = { x: c.x + d * c.r * 0.2, y: c.y - c.r * 0.82 };
          later(D * 0.45, () => {
            burst(H.x, H.y, 62 * k);
            av.animate([{ transform: 'none' }, { transform: 'translateY(' + 8 * k + 'px) scale(1.4,.42)', offset: 0.08 }, { transform: 'translateY(' + 8 * k + 'px) scale(1.38,.45)', offset: 0.6 },
              { transform: 'translateY(-6px) scale(.9,1.16)', offset: 0.75 }, { transform: 'scale(1.04,.97)', offset: 0.88 }, { transform: 'none' }], { duration: 1300, easing: 'ease-out' });
            particles(H.x, H.y, 10, ['#f8d35e', '#fff6d0', '#e39a35'], { dist: [30, 60], size: [5, 9], grav: 18, dur: 700 }, k);
          });
          later(D * 0.45 + 800, () => { bump(c, k, d); dizzy(c, k, 1900); });
        },
      }],
      flower: [{   // 二：花在头顶上一散，花瓣慢慢飘下来，头上留一朵小花
        end: (x) => (x.top ? { x: x.c.x, y: x.c.y - x.c.r - x.S * 0.55 } : { x: x.c.x + x.c.r + x.S * 0.6, y: x.c.y - x.c.r }),
        land(el, x) {
          const { c, S, k, av } = x, L = x.top ? { x: c.x, y: c.y - c.r - S * 0.55 } : { x: c.x + c.r + S * 0.6, y: c.y - c.r };
          settle(el, [{ transform: at(L.x, L.y, S, S, ' rotate(25deg)') }, { transform: at(L.x, L.y, S, S, ' rotate(-10deg) scale(1.35)'), opacity: 1, offset: 0.4 }, { transform: at(L.x, L.y - 4, S, S, ' scale(1.6)'), opacity: 0 }], { duration: 560 });
          const cols = ['#f29aa6', '#f5b36b', '#e3625b', '#f8d35e', '#f9b3bd'];
          for (let i = 0; i < 16; i++) {
            const s = rnd(7, 11) * k, p = mk('gz-sp-dot'), x0 = c.x + rnd(-1.7, 1.7) * c.r, y0 = Math.max(4, L.y - rnd(0, 22) * k), sw = rnd(10, 18) * k * (i % 2 ? 1 : -1), y1 = c.y + c.r + rnd(4, 22) * k;
            p.style.width = p.style.height = s + 'px'; p.style.background = cols[i % cols.length]; p.style.borderRadius = '60% 0 60% 0';
            const fr = [];
            for (let j = 0; j <= 6; j++) { const t = j / 6; fr.push({ transform: at(x0 + Math.sin(t * Math.PI * 2) * sw, y0 + (y1 - y0) * t, s, s, ' rotate(' + (t * 260 * (i % 2 ? 1 : -1)).toFixed(0) + 'deg)'), opacity: t < 0.1 ? t * 10 : t > 0.8 ? (1 - t) * 5 : 1 }); }
            done(p.animate(fr, { duration: rnd(1500, 2100), delay: 200 + i * 45, easing: 'linear', fill: 'both' }), p);
          }
          const w = S * 0.56, fl = mk('gz-sp-dot', ART.flower), fx = c.x + c.r * 0.55, fy = c.y - c.r * 0.72;
          fl.style.width = fl.style.height = w + 'px'; fl.style.borderRadius = '0';
          done(fl.animate([{ transform: at(fx, fy, w, w, ' rotate(-40deg) scale(.2)'), opacity: 0 }, { transform: at(fx, fy, w, w, ' rotate(18deg) scale(1.15)'), opacity: 1, offset: 0.12 },
            { transform: at(fx, fy, w, w, ' rotate(10deg)'), opacity: 1, offset: 0.2 }, { transform: at(fx, fy, w, w, ' rotate(16deg)'), opacity: 1, offset: 0.85 }, { transform: at(fx, fy - 6, w, w, ' rotate(16deg)'), opacity: 0 }],
            { duration: 2600, delay: 350, easing: 'ease-out', fill: 'both' }), fl);
          later(350, () => { jump(av); glow(c, '#f29aa6'); });
          later(900, () => hearts(c.x, c.y - c.r, 2, '#e3625b', k));
        },
      }],
    };

    /* ───── 送羊：对真人三套温和的、对机器人三套闹腾的，每次随机一套───── */
    function sheepFace(c, k) {   // 挨了送羊的人：头顶一撮卷毛 + 两只弯羊角，停一会儿淡掉
      const R = c.r * 2, e = mk('gz-sp-dot gz-sp-pigface', SHEEP_FACE);
      e.style.width = e.style.height = R + 'px';
      e.style.borderRadius = '0';
      done(e.animate([
        { transform: at(c.x, c.y, R, R, ' scale(.3)'), opacity: 0 },
        { transform: at(c.x, c.y, R, R, ' scale(1.15)'), opacity: 1, offset: 0.1 },
        { transform: at(c.x, c.y, R, R, ' scale(.95)'), opacity: 1, offset: 0.16 },
        { transform: at(c.x, c.y, R, R), opacity: 1, offset: 0.22 },
        { transform: at(c.x, c.y, R, R, ' scale(1.04,.96)'), opacity: 1, offset: 0.5 },
        { transform: at(c.x, c.y, R, R), opacity: 1, offset: 0.8 },
        { transform: at(c.x, c.y - 4 * k, R, R), opacity: 0 },
      ], { duration: 2000, easing: 'ease-out', fill: 'both' }), e);
    }
    const tilt = (av, d, deg, ms) => av.animate([{ transform: 'none' }, { transform: 'translateX(' + 3 * d + 'px) rotate(' + deg * d + 'deg)', offset: 0.4 }, { transform: 'none' }], { duration: ms || 420, easing: 'ease-in-out' });
    function lamb(x, cls) {   // 再来一只羊（跳过去 / 踩过去那两套用）
      const s = Math.round(x.S * 0.78), p = mk('gz-sp-flyer is-pig is-sheep is-trot' + (cls || ''), SHEEP_B);
      p.style.width = p.style.height = s + 'px';
      return { p, s };
    }
    const SHEEP3 = {
      g: [
        (x) => { x.land = sheepNuzzle; x.extra = 1700; },   // 一：小跑过去，闭着眼拿脸蹭你，乐得蹦两下
        (x) => { x.land = sheepHop; x.extra = 2100; },      // 二：三只小羊一只接一只从你头顶跳过去（数羊）（2026-12-22 用户：驮 ♦J 那套不好看，删了）
        (x) => { x.gy = x.y; x.sx = x.c.x; x.y = feetY(x.c, x.S) + x.S * 0.06; x.land = sheepNap; x.extra = 2000; },   // 三：跳上头顶团成一团当毛线帽，跟你一起晃
      ],
      x: [
        (x) => { x.land = sheepRam; x.extra = 1900; },      // 一：刨两下地、低头冲过去一顶，头像被顶歪、冒金星
        (x) => { x.land = sheepChomp; x.extra = 1900; },    // 二：凑过去啃头像，啃得渣渣乱飞
        (x) => { x.sx = x.c.x - x.d * (x.c.r + x.S * 0.55 + 26 * x.k); x.land = sheepStomp; x.extra = 2300; },    // 三：三只羊排队踩着你的头冲过去
      ],
    };
    function fluff(x0, y0, n, k) {   // 蹭的时候飘起来的几小团羊毛
      for (let i = 0; i < n; i++) {
        const s = rnd(6, 10) * k, p = mk('gz-sp-dot'), dx = rnd(-14, 14) * k, sw = rnd(4, 9) * k * (i % 2 ? 1 : -1);
        p.style.width = p.style.height = s + 'px'; p.style.background = '#fbefe4'; p.style.boxShadow = '0 0 0 1.5px #d9bfae';
        done(p.animate([0, 0.3, 0.65, 1].map((t, j) => ({ transform: at(x0 + dx * t + (j % 2 ? sw : -sw) * t, y0 - 34 * k * t, s, s, ' scale(' + (0.5 + t * 0.6).toFixed(2) + ')'), opacity: j === 3 ? 0 : 1 })),
          { duration: rnd(900, 1200), delay: i * 90, easing: 'ease-out', fill: 'both' }), p);
      }
    }
    function sheepNuzzle(el, x) {   // 小跑过去，闭着眼拿脸颊蹭你三下（你也往它那边歪），羊毛飘起来；再原地乐得蹦两下，跑开
      const { c, S, k, av, d, sx, cx, y } = x, D = 3300, P = PF(S, d);
      const back = (n) => cx - d * n * k;
      const rub = (t) => [P(back(-3), y - 3 * k, { t, r: -10, sx: 1.03, sy: 0.97 }), P(back(1), y + 1, { t: t + 0.055, r: 5 })];
      settle(el, [
        P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), ...hop(P, sx, y, 6 * k, 0.015, 0.08), ...trot(P, sx, cx, y, 3 * k, 0.08, 0.22, 3),
        ...rub(0.26), ...rub(0.37), ...rub(0.48), P(back(4), y, { t: 0.575, sx: 1.1, sy: 0.88 }),
        ...hop(P, back(4), y, 14 * k, 0.585, 0.675, { r: 4 }), P(back(4), y, { t: 0.687, sx: 1.12, sy: 0.88 }),   // 乐得原地蹦两下
        ...hop(P, back(4), y, 12 * k, 0.698, 0.782, { r: 4 }), P(back(4), y, { t: 0.792, sx: 1.1, sy: 0.9 }),
        P(back(8), y, { t: 0.822, turn: 1 }), ...scamper(P, back(8), back(56), y, 8 * k, 0.83, 1, 1),
      ], { duration: D });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.08, () => el.classList.remove('is-fast'));
      later(D * 0.22, () => { el.classList.remove('is-trot'); el.classList.add('is-joy'); });
      // 头像往羊那边歪着贴过去，随着蹭一下一下晃
      later(D * 0.25, () => av.animate([{ transform: 'none' }, { transform: 'translateX(' + -3 * d + 'px) rotate(' + -9 * d + 'deg)', offset: 0.15 },
        { transform: 'translateX(' + -2 * d + 'px) rotate(' + -5 * d + 'deg)', offset: 0.3 }, { transform: 'translateX(' + -3 * d + 'px) rotate(' + -9 * d + 'deg)', offset: 0.45 },
        { transform: 'translateX(' + -2 * d + 'px) rotate(' + -5 * d + 'deg)', offset: 0.62 }, { transform: 'translateX(' + -3 * d + 'px) rotate(' + -9 * d + 'deg)', offset: 0.8 }, { transform: 'none' }], { duration: D * 0.34, easing: 'ease-in-out' }));
      [0.27, 0.38, 0.49].forEach((t, i) => later(D * t, () => { fluff(cx + d * S * 0.3, y - S * 0.3, 2, k); if (i === 1) sheepFace(c, k); }));
      later(D * 0.6, () => hearts(back(4), y - S * 0.45, 3, '#f29aa6', k));
      later(D * 0.82, () => { el.classList.add('is-trot'); puff(back(8), y + S * 0.36, -d, k); });
    }
    /* 三只羊排队起跳（跳过头顶、踩头而过共用）：第一只就是飞过来落地那只，后面的在它身后冒出来，前一只跳了才往前挪一格——
     * 同时最多两只在排，不会一路排到邻座头像上。T = 第 i 只起跳的时刻，up = 起跳点（离头像近、和落地点左右对称，最高点正好在头顶上） */
    function lineUp(Q, x, i, T, py, up) {
      const { S, k, d, sx } = x, st = sx - d * S * 0.55;
      return (i ? [Q(st, py, { t: 0, sx: 0.2, sy: 0.2, op: 0 }), Q(st, py, { t: T - 0.3, sx: 0.2, sy: 0.2, op: 0 }), ...hop(Q, st, py, 10 * k, T - 0.28, T - 0.207), Q(st, py, { t: T - 0.196, sx: 1.12, sy: 0.88 }), Q(st, py, { t: T - 0.17 }), ...trot(Q, st, sx, py, 3 * k, T - 0.165, T - 0.085, 2)]
        : [Q(sx, py, { t: 0, sx: 1.16, sy: 0.82 }), Q(sx, py, { t: 0.08 })])
        .concat(Q(sx, py + 1, { t: T - 0.05, sx: 1.12, sy: 0.88, e: 'ease-in' }), Q(up, py, { t: T, sx: 1.04, sy: 0.96, e: 'linear' }));   // 蹲一下，助跑到起跳点
    }
    function sheepHop(el, x) {   // 三只羊从落地那边排队跑来，一只接一只收腿跳过你的头顶（你的头跟着往上看），落地冒个小心心，接着跑走
      const { c, S, k, av, d, sx, y } = x, D = 3800;
      const off = d * (c.r + S * 0.72), far = c.x + off, apex = Math.max(S * 0.42, c.y - c.r - S * 0.55);   // 头像贴着屏幕上沿时别跳出屏幕
      const sheep = [{ p: el, s: S }].concat([0, 1].map(() => lamb(x)));
      sheep.forEach((o, i) => {
        const { p, s } = o, Q = PF(s, d), py = y + (S - s) * 0.3, T = 0.22 + i * 0.16, L = T + 0.14, end = far + d * 50 * k;
        const fr = lineUp(Q, x, i, T, py, c.x - off).concat(leap(Q, c.x - off, py, far, py, apex, T, L, { r: 16 }),
          Q(far + d * 2 * k, py, { t: L + 0.015, sx: 1.14, sy: 0.86 }), scamper(Q, far + d * 5 * k, end, py, 8 * k, L + 0.035, L + 0.19));
        if (L + 0.19 < 1) fr.push(Q(end, py, { t: 1, sx: 0.8, sy: 0.8, op: 0 }));
        settle(p, fr, { duration: D });
        if (i) later(D * (T - 0.29), () => puff(sx - d * S * 0.55, py + s * 0.36, 0, k * 0.7));
        later(D * T, () => { p.classList.remove('is-trot', 'is-fast'); puff(c.x - off, py + s * 0.36, -d, k * 0.6); });   // 起跳：收腿
        later(D * (T + 0.03), () => av.animate([{ transform: 'none' }, { transform: 'translateY(' + -3 * k + 'px) rotate(' + -6 * d + 'deg)', offset: 0.35 },
          { transform: 'translateY(' + -3 * k + 'px) rotate(' + 6 * d + 'deg)', offset: 0.7 }, { transform: 'none' }], { duration: D * 0.13, easing: 'ease-in-out' }));   // 头跟着它从这边看到那边
        later(D * L, () => { p.classList.add('is-trot', 'is-joy'); puff(far, py + s * 0.36, d, k * 0.6); hearts(far, py - s * 0.5, 1, '#f29aa6', k * 0.8); });
        if (i === 2) later(D * (T + 0.08), () => sheepFace(c, k));
      });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.08, () => el.classList.remove('is-fast'));
    }
    function sheepNap(el, x) {   // 跳上你的头顶，团成一团趴下当毛线帽，跟着你的头一起晃两下（冒心心），醒了伸个懒腰跳下来跑开
      const { c, S, k, av, sx, y } = x, D = 3400, P = PF(S, x.d);
      const sway = (t, r) => P(sx, y + 2, { t, r, sx: 1.12, sy: 0.8 });
      settle(el, [
        P(sx, y, { t: 0, sx: 1.2, sy: 0.8 }), ...hop(P, sx, y, 5 * k, 0.015, 0.075), P(sx, y, { t: 0.1 }),
        P(sx, y + 2, { t: 0.16, sx: 1.12, sy: 0.8 }),   // 趴下，团成一团
        sway(0.24, -10), sway(0.34, 10), sway(0.44, -10), sway(0.54, 8), sway(0.6, 0),
        P(sx, y - 3 * k, { t: 0.65, sx: 0.9, sy: 1.12, r: -6 }), P(sx, y, { t: 0.68 }),   // 伸个懒腰
      ].concat(hopOff(x, P, y, 13 * k, 0.733, 0.83)), { duration: D });
      el.classList.remove('is-fast', 'is-trot');
      squash(av, 0.4); puff(sx, y + S * 0.34, 0, k * 0.8);
      later(D * 0.16, () => { el.classList.add('is-joy'); sheepFace(c, k); });
      // 头像和羊一起左右晃
      later(D * 0.18, () => av.animate([{ transform: 'none' }, { transform: 'rotate(-7deg)', offset: 0.17 }, { transform: 'rotate(7deg)', offset: 0.42 }, { transform: 'rotate(-7deg)', offset: 0.67 }, { transform: 'rotate(5deg)', offset: 0.88 }, { transform: 'none' }], { duration: D * 0.42, easing: 'ease-in-out' }));
      [0.24, 0.44].forEach((t) => later(D * t, () => { hearts(sx, y - S * 0.4, 2, '#f29aa6', k); fluff(sx, y - S * 0.2, 2, k); }));
      later(D * 0.65, () => el.classList.remove('is-joy'));
      later(D * 0.83, () => { el.classList.add('is-trot', 'is-joy'); puff(c.x - x.d * (c.r + S * 0.5), x.gy + S * 0.36, -x.d, k); });
    }
    function sheepRam(el, x) {
      const { c, S, k, av, d, sx, cx, y } = x, D = 3300, P = PF(S, d);
      const back = (n) => cx - d * n * k, hit = cx + d * 4 * k, rx = sx - d * 14 * k;
      el.classList.add('is-mad');
      settle(el, [
        P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), P(sx, y, { t: 0.05 }),
        P(sx, y, { t: 0.09, r: 12 }), P(sx - d * 4 * k, y, { t: 0.13, r: 14 }), P(sx, y, { t: 0.17, r: 12 }), P(sx - d * 4 * k, y, { t: 0.21, r: 14 }),   // 低头、刨两下地
        P(rx, y + 2, { t: 0.27, r: 16, sx: 1.1, sy: 0.88, e: 'ease-in' }),   // 往后退一步蓄力
        P(hit, y, { t: 0.34, r: 18, sx: 1.14, sy: 0.88 }),   // 冲！拿角顶
        ...leap(P, hit, y, back(20), y, y - 10 * k, 0.347, 0.431, { r: 10 }), P(back(20), y, { t: 0.444, sx: 1.12, sy: 0.88 }),
        P(back(20), y, { t: 0.52, r: -8 }), P(back(20), y, { t: 0.57, r: 8 }), P(back(20), y, { t: 0.62 }),   // 得意地甩甩头
        P(back(24), y, { t: 0.7, turn: 1 }), ...scamper(P, back(24), back(82), y, 9 * k, 0.74, 1, 1),
      ], { duration: D });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.05, () => el.classList.remove('is-trot', 'is-fast'));
      [0.09, 0.17].forEach((t) => later(D * t, () => puff(sx - d * S * 0.3, y + S * 0.36, -d, k * 0.8)));
      later(D * 0.27, () => el.classList.add('is-trot', 'is-fast'));
      later(D * 0.34, () => {
        el.classList.remove('is-trot', 'is-fast');
        const hx = c.x - d * c.r * 0.85;
        burst(hx, y - S * 0.1, 52 * k);
        av.animate([{ transform: 'none' }, { transform: 'translate(' + 22 * d + 'px,' + -10 * k + 'px) rotate(' + 34 * d + 'deg)', offset: 0.22 },
          { transform: 'translateX(' + -5 * d + 'px) rotate(' + -10 * d + 'deg)', offset: 0.55 }, { transform: 'translateX(' + 2 * d + 'px) rotate(' + 3 * d + 'deg)', offset: 0.8 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' });
      });
      later(D * 0.42, () => { sheepFace(c, k); dizzy(c, k, 1600); });
      later(D * 0.52, () => { el.classList.remove('is-mad'); el.classList.add('is-joy'); });
      later(D * 0.7, () => { el.classList.add('is-trot'); hearts(back(24), y - S * 0.45, 2, '#f29aa6', k); });
    }
    function sheepChomp(el, x) {
      const { c, S, k, av, d, sx, cx, y } = x, D = 3300, P = PF(S, d);
      const back = (n) => cx - d * n * k, bite = cx + d * 3 * k;
      el.classList.add('is-mad');
      const fr = [P(sx, y, { t: 0, sx: 1.16, sy: 0.82 }), P(sx, y, { t: 0.05 }), ...trot(P, sx, cx, y, 3 * k, 0.05, 0.17, 3), P(cx, y - 4 * k, { t: 0.22, r: -14 })];
      const T = [0.26, 0.33, 0.4, 0.47];
      T.forEach((t) => fr.push(P(bite, y - 2 * k, { t, r: 10, sx: 1.06, sy: 0.94, e: 'ease-in' }), P(back(2), y - 3 * k, { t: t + 0.035, r: -12 })));
      fr.push(P(back(4), y, { t: 0.54 }), P(back(4), y - 1, { t: 0.58, sx: 1.04, sy: 0.96 }), P(back(4), y, { t: 0.62 }), P(back(4), y - 1, { t: 0.66, sx: 1.04, sy: 0.96 }),   // 嚼嚼
        P(back(8), y, { t: 0.72, turn: 1 }), ...scamper(P, back(8), back(64), y, 9 * k, 0.75, 1, 1));
      settle(el, fr, { duration: D });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.05, () => el.classList.remove('is-fast'));
      later(D * 0.17, () => el.classList.remove('is-trot'));
      const ex = c.x - d * c.r * 0.8;
      T.forEach((t, i) => later(D * t, () => {
        particles(ex, y - S * 0.1, 6, ['#e6dccb', '#c9a96e', '#fff6d0', '#d9bfae'], { spread: d > 0 ? [150, 330] : [-150, 30], dist: [16, 40], size: [4, 7], grav: 30, dur: 600 }, k);
        shake(av, 4, 4);
        if (i === 3) { squash(av, 0.6); sheepFace(c, k); }
      }));
      later(D * 0.54, () => { el.classList.remove('is-mad'); el.classList.add('is-joy'); });
      later(D * 0.72, () => { el.classList.add('is-trot'); puff(back(8), y + S * 0.36, -d, k); });
    }
    function sheepStomp(el, x) {   // 三只羊排队冲过来，一只接一只跳上头顶踩一脚、再从另一边跳下去跑走
      const { c, S, k, av, d, sx, y } = x, D = 3800;
      const off = d * (c.r + S * 0.55), far = c.x + off;
      const sheep = [{ p: el, s: S }].concat([0, 1].map(() => lamb(x, ' is-ram is-mad')));
      el.classList.add('is-mad');
      sheep.forEach((o, i) => {
        const { p, s } = o, Q = PF(s, d), py = y + (S - s) * 0.3, top = feetY(c, s), T = 0.18 + i * 0.17, H = T + 0.1, L = H + 0.11, end = far + d * 54 * k;
        const peak = (n) => Math.min(top - 5 * k, Math.max(s * 0.42, top - n * k));   // 头像贴着屏幕上沿时别跳出屏幕
        const fr = lineUp(Q, x, i, T, py, c.x - off).concat(leap(Q, c.x - off, py, c.x, top, peak(24), T, H - 0.01, { r: 14 }),
          Q(c.x, top + 3 * k, { t: H, sx: 1.2, sy: 0.78 }),   // 踩！
          leap(Q, c.x, top, far, py, peak(18), H + 0.015, L, { r: 14 }),
          Q(far + d * 2 * k, py, { t: L + 0.015, sx: 1.12, sy: 0.88 }), scamper(Q, far + d * 5 * k, end, py, 8 * k, L + 0.035, L + 0.18));
        if (L + 0.18 < 1) fr.push(Q(end, py, { t: 1, sx: 0.8, sy: 0.8, op: 0 }));
        settle(p, fr, { duration: D });
        if (i) later(D * (T - 0.29), () => puff(sx - d * S * 0.55, py + s * 0.36, 0, k * 0.7));
        later(D * H, () => {
          squash(av, i === 2 ? 1 : 0.7); puff(c.x, c.y - c.r + 2, 0, k * 0.8);
          if (i === 2) { sheepFace(c, k); dizzy(c, k, 1600); }
        });
        later(D * L, () => { puff(far, py + s * 0.36, d, k * 0.7); p.classList.remove('is-mad'); p.classList.add('is-joy'); });
      });
      puff(sx, y + S * 0.36, 0, k);
      later(D * 0.08, () => el.classList.remove('is-fast'));
    }

    Object.assign(LAND, LAND2);
    if (EMO3) LAND.egg = (el, x) => {   // 生鸡蛋：磕在头顶，壳崩开，蛋清糊住上半个头、几道往下淌，蛋黄顺着脸滑下去掉走
      const { c, S, k, av } = x, L = landPoint('egg', x), R = c.r * 2 * 1.12, top = c.y - c.r * 1.02;
      settle(el, [{ transform: at(L.x, L.y, S, S) }, { transform: at(L.x, L.y + 3, S, S, ' scale(1.3,.6)'), opacity: 0.9, offset: 0.5 }, { transform: at(L.x, L.y + 4, S, S, ' scale(1.4,.35)'), opacity: 0 }], { duration: 120 });
      particles(L.x, L.y - 4, 8, ['#fbf1dc', '#efe4cc', '#dcc59c'], { shape: 'petal', spread: [190, 350], dist: [24, 50], size: [7, 11], grav: 46, dur: 750 }, k);
      shake(av, 5, 6); squash(av, 0.6);
      const w = mk('gz-sp-dot', RAW_WHITE);
      w.style.width = w.style.height = R + 'px'; w.style.borderRadius = '0'; w.style.transformOrigin = '50% 0';
      const W = (sy, dy, o) => Object.assign({ transform: 'translate(' + (c.x - R / 2).toFixed(1) + 'px,' + (top + dy).toFixed(1) + 'px) scale(1,' + sy + ')' }, o);
      done(w.animate([W(0.2, 0, { opacity: 1 }), W(0.8, 0, { opacity: 1, offset: 0.08 }), W(1, 0, { opacity: 1, offset: 0.3 }), W(1.14, 2 * k, { opacity: 1, offset: 0.75 }), W(1.24, 6 * k, { opacity: 0 })],
        { duration: 2100, easing: 'ease-out', fill: 'both' }), w);
      const ys = c.r * 0.62, y = mk('gz-sp-dot', RAW_YOLK), x0 = c.x + c.r * 0.12;
      y.style.width = y.style.height = ys + 'px'; y.style.borderRadius = '0';
      done(y.animate([{ transform: at(x0, top + ys * 0.4, ys, ys, ' scale(1.25,.7)'), opacity: 1 }, { transform: at(x0, top + ys * 0.5, ys, ys), opacity: 1, offset: 0.1 },
        { transform: at(x0 - c.r * 0.08, c.y - c.r * 0.1, ys, ys, ' scale(.9,1.15)'), opacity: 1, offset: 0.45, easing: 'ease-in' },
        { transform: at(x0 - c.r * 0.12, c.y + c.r * 0.7, ys, ys, ' scale(.85,1.25)'), opacity: 1, offset: 0.72, easing: 'ease-in' },
        { transform: at(x0 - c.r * 0.14, c.y + c.r + 30 * k, ys, ys, ' scale(.9,1.2)'), opacity: 0 }], { duration: 1900, delay: 120, easing: 'ease-in-out', fill: 'both' }), y);
      drips(c.x - c.r * 0.35, c.y + c.r * 0.2, '#fffbe8', k);
      later(500, () => drips(c.x + c.r * 0.3, c.y + c.r * 0.35, '#f5d98a', k * 0.8));
    };
    // 别的游戏的落地效果用这些小零件拼（kit.land(helpers)）
    const LANDS = kit ? Object.assign({}, ...(kit.borrow || []).map((k) => ({ [k]: LAND[k] })), kit.land({ mk, at, done, later, rnd, pick, center, particles, hearts, shake, jump, wobble, tint, glow, arcs, sparks, steam, drips, settle, HEART })) : LAND;

    function clear() {
      gen++;
      cdUntil = Math.min(cdUntil, lastSend + CD_MIN);   // 桌面清了，动画也没了，不用再等它
      closePop();
      bubbles.clear();
      layer.querySelectorAll('.gz-sp-flyer, .gz-sp-dot, .gz-sp-bubble').forEach((n) => { n.getAnimations().forEach((a) => a.cancel()); n.remove(); });
    }

    return { openProps, openChat, play, clear, close: closePop, sync: () => !!(pop && pop._sync && pop._sync()), isOpen: () => !!pop, seat: () => (pop && pop.dataset.seat ? +pop.dataset.seat : -1) };
  }

  /* ?gzpop=b：框顶上长出一条尾巴，尖对着按钮中间（tx = 按钮中间离框左边多远，按框的外沿算）。
   * 用一小段 SVG 画：底边压在框的墨边上、把那一截墨边盖掉，两条腰从墨边中线顺滑地拐上去——尾巴和框是一笔连着的，不像方块转 45° 那样接缝处缺角。
   * 尾巴根要落在框的直边上（圆角那段接不上），所以按钮太靠边时把那个角收小 */
  function popTail(panel, tx) {
    let t = panel.querySelector(':scope > .gz-pop-tail');
    if (!t) { t = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); t.setAttribute('class', 'gz-pop-tail'); t.setAttribute('aria-hidden', 'true'); panel.appendChild(t); }
    panel.style.borderTopLeftRadius = panel.style.borderTopRightRadius = '';
    const cs = getComputedStyle(panel), b = parseFloat(cs.borderTopWidth) || 2, R = parseFloat(cs.borderTopLeftRadius) || 16;
    const w = panel.offsetWidth, H = 15, HB = 11, y0 = H - b / 2;
    const tip = Math.max(14, Math.min(w - 14, tx));
    // 两只脚各自往外伸多远：平常 15，靠边那侧收短，留 6 给收小的圆角
    const L = Math.min(HB + 4, tip - 6), Rt = Math.min(HB + 4, w - tip - 6);
    if (tip + Rt > w - R) panel.style.borderTopRightRadius = Math.max(6, w - tip - Rt) + 'px';
    if (tip - L < R) panel.style.borderTopLeftRadius = Math.max(6, tip - L) + 'px';
    const f = (n) => n.toFixed(1);
    const sides = 'M' + f(tip - L) + ' ' + f(y0) + 'C' + f(tip - L * 0.6) + ' ' + f(y0) + ' ' + f(tip - 3 * L / 15) + ' 6.5 ' + f(tip - 1) + ' 2.6Q' + f(tip) + ' .8 ' + f(tip + 1) + ' 2.6C' + f(tip + 3 * Rt / 15) + ' 6.5 ' + f(tip + Rt * 0.6) + ' ' + f(y0) + ' ' + f(tip + Rt) + ' ' + f(y0);
    t.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
    t.setAttribute('width', w); t.setAttribute('height', H);
    t.style.left = -b + 'px'; t.style.top = -(H - b) - b + 'px';
    t.innerHTML = '<path d="' + sides + 'L' + f(tip + Rt) + ' ' + H + 'L' + f(tip - L) + ' ' + H + 'Z" fill="' + cs.backgroundColor + '"/>' +
      '<path d="' + sides + '" fill="none" stroke="' + cs.borderTopColor + '" stroke-width="' + b + '" stroke-linejoin="round"/>';
    panel.style.transformOrigin = f(tip) + 'px 0';
  }

  // 羊头（任务页的小图）：只截头那一块，不要羊角 / 笑眼 / 皱眉
  const SHEEP_HEAD = '<svg viewBox="33 13 28 31" aria-hidden="true">' + (sheepParts().match(/<g class="gzp-head">.*$/) || [''])[0].replace(/<g class="gzs-horn">.*?<\/g>/g, '').replace(/<g class="gzp-(joy|mad)">.*?<\/g>/g, '') + '</svg>';
  window.GongzhuSocial = { SHEEP_B, SHEEP_HEAD, create, PROP_KEYS, PROP_NAMES, LINES, REPLY, ART, FLY_ART, PIG_B, pigDlg, cleanText, TEXT_MAX, sticker, popTail };
})();
