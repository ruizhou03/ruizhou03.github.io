/* 手牌的层次：永远右边压左边（2026-12-22 用户：无论如何都不能违背图层的逻辑）。
 * 叠放次序只由 gongzhu.js renderHand 按位置写的行内 z-index 决定；样式表里谁也不许给手牌里的牌另写 z-index
 * （教程提示的那张曾写过 z-index: 30 !important，整张盖住了右边那张）。
 * 跑：node --test tests/gongzhu-hand-layer.test.js */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'assets', 'css');

test('样式表里没有给手牌里的牌写 z-index', () => {
  const bad = [];
  for (const f of fs.readdirSync(DIR).filter((x) => /^gongzhu.*\.css$/.test(x))) {
    const css = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      // 牌本身（.gz-hand 里、以 .gz-card 结尾，可带状态类 / :hover），牌里面的零件和伪元素不算
      const onCard = m[1].split(',').some((s) => /\.gz-hand\b/.test(s) && /\.gz-card(\.[\w-]+|:(?!:)[\w-]+(\([^)]*\))?)*\s*$/.test(s) && !/::/.test(s));
      if (onCard && /(^|;|\s)z-index\s*:/.test(m[2])) bad.push(f + '：' + m[1].trim());
    }
  }
  assert.deepStrictEqual(bad, []);
});

/* 发牌：发给我的从左到右一张张来，在飞的那张永远在最右边，才不会盖住它右边的牌（2026-12-22 用户：教程里先发方块、最后才补草花，草花 9 还盖住了方块 Q）。
 * 不能指望这手牌存进来就是排好的——教程的牌是手写的，联机的是服务器给的，所以要在发牌那里自己排 */
test('发牌时按手牌从左到右的顺序发给我，不看这手牌存的是什么顺序', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  const deal = js.slice(js.indexOf('async function dealIntro()'), js.indexOf('const DEAL_TAP_SKIP'));
  assert.match(deal, /const mine = R\.sortHand\(r\.hands\[0\]\.slice\(\)\);/);
  assert.match(deal, /order\.push\(\[s, s \? r\.hands\[s\]\[k\] : mine\[k\]\]\)/);
  assert.doesNotMatch(deal, /order\.push\(\[s, r\.hands\[s\]\[k\]\]\)/);
});

/* 抬起来只有一个意思：已经选中。教程里提示的那张留在原地发金光（2026-12-22 用户：它半抬着，以为选好了，一直点「出牌」没反应） */
test('教程里提示的牌不抬起来；没点它之前「出牌」不亮、点不动', () => {
  const css = fs.readFileSync(path.join(DIR, 'gongzhu.css'), 'utf8');
  const frames = css.slice(css.indexOf('@keyframes gz-breathe {'), css.indexOf('.gz-btn.is-suggest'));
  const lifts = [...frames.matchAll(/translateY\(calc\(var\(--u\) \* (-?[\d.]+)\)\)/g)].map((m) => Math.abs(+m[1]));
  assert.ok(lifts.length && Math.max(...lifts) <= 0.06, '只能在原地轻轻晃：' + lifts);
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  assert.match(js, /els\.play\.disabled = !\(myTurn && selected >= 0 && legal\.includes\(selected\)\);/);
  assert.doesNotMatch(js, /selected = suggestCard/);
});

test('讲解时点到自己的牌：讲完正好轮到我，这一下就把它选上，不用再点一次', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  const at = js.indexOf("e.target.closest('#gzHand .gz-card'), c = el ?"), body = js.slice(at, at + 700);
  assert.ok(at > 0);
  assert.match(body, /coachAdvance\(\);[\s\S]*if \(c < 0 \|\| coachNext \|\| busy \|\| !match\.round\) return;[\s\S]*onCardTap\(c, now\)/);
});

test('教程点亮吃牌区要等牌落稳、分数数完，从原大小慢慢鼓起来', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  const at = js.indexOf('function focusCaps('), body = js.slice(at, js.indexOf('function parkFocusPop('));
  assert.ok(at > 0);
  assert.match(body, /\.is-rolling, \.incoming/);
  assert.match(body, /row\.animate\(\[\{ transform: 'scale\(1\)'/);
});

/* 花色写哪儿（2026-12-22 用户）：单张、并排不叠的牌在右上，和打到桌上的牌一样；叠着的只露左边一条，写在左边点数下面，和手牌一样（手牌只剩一张也一样） */
test('教程、规则里单张和并排的牌花色在右上，只有叠着的才用手牌版式', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  assert.match(js, /function cardHtml\(c, cls, stacked\) \{[\s\S]{0,120}classList\.toggle\('gz-handlike', !!stacked\)/);
  assert.doesNotMatch(js, /classList\.add\('gz-handlike'/);
  assert.match(js, /\.gz-rank-card'\)\.forEach\(\(el\) => el\.classList\.toggle\('gz-handlike', step < u\)\)/);
  const css = fs.readFileSync(path.join(DIR, 'gongzhu.css'), 'utf8');
  assert.match(css, /\.gz-hand \.gz-card \.q-tr, \.gz-card\.gz-handlike \.q-tr \{ display: none; \}/);
});

/* 新的一局刚露面时，上一局（或页面刚打开时）的「出牌 / 明牌」会先亮一下再淡掉（2026-12-22 用户） */
test('换了一局、换了一桌：上一副「出牌 / 明牌」当场收起，不走淡出', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  assert.match(js, /function renderHand\(\) \{\s*const r = match\.round;\s*bandFor\(r\);/);
  const at = js.indexOf('function bandFor('), body = js.slice(at, js.indexOf('function renderHand()'));
  assert.match(body, /if \(key === bandOf\) return;[\s\S]*transition = 'none';[\s\S]*noExpose\.hidden = true;[\s\S]*offsetWidth;[\s\S]*transition = '';/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'toolbox', 'gongzhu', 'index.html'), 'utf8');
  assert.match(html, /class="[^"]*\bis-away\b[^"]*" id="gzPlayBtn"/);
});

/* 教程「上一步」只回看讲解、不退牌局（2026-12-22）：翻看时不能出牌；走回来要把桌上的牌、轮到谁都还原 */
test('教程「上一步」：翻看时锁住出牌，走回来接着原来停的那一步', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  const back = js.slice(js.indexOf('function coachBack()'), js.indexOf('function showPast()'));
  assert.match(back, /Object\.assign\(live, tableNow\(\), \{ busy \}\);[\s\S]*busy = true;/);
  const forth = js.slice(js.indexOf('function coachForth()'), js.indexOf('function syncBack()'));
  assert.match(forth, /setTable\(l\);\s*busy = l\.busy;/);
  assert.doesNotMatch(back + forth, /playCard|commit\(/);
  // 牌正在走时点了要记着，等下一次停下来再退：那时轮到谁还没定，当场退会把「不能出牌」记错
  assert.match(back, /if \(!live\) \{ backSoon = past\.length > 0; return; \}/);
  assert.match(js, /if \(backSoon && !again\) \{ backSoon = false; Promise\.resolve\(\)\.then\(coachBack\); \}/);
});

/* 12 月初以前的老存档没有机器人名字、没有场次：一局都没打完的，「继续对局」卡上只有自己一个头像、一个 0（2026-12-22 用户以为是学完教程凭空开的一盘） */
test('空的老存档不再摆出「继续对局」卡', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'games', 'gongzhu.js'), 'utf8');
  const load = js.slice(js.indexOf('  function loadSaved() {'), js.indexOf('  function loadSaved() {') + 1400);
  assert.match(load, /if \(!m\.bots\) \{[\s\S]*if \(!m\.econ && !m\.last && !\(m\.roundNo > 1\)\)[\s\S]*return null; \}\s*m\.bots = drawBots\(\);/);
});
