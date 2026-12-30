/* 猪币流水上的每一种名目（一张总表）。
 * 名目一写进流水，就有好几处要靠它认东西：同一个账号两台手机都打过、自动合成一份时算几次；登录时这份进度算不算「没什么可留的」；流水页归在哪一栏。
 * 新加一种奖励、忘了告诉其中一处，就会多领一份、或该并的进度没并。所以都在这里登记；代码里冒出没登记的，这个测试就报出来。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '../assets/js/games');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const src = (f) => strip(fs.readFileSync(path.join(DIR, f), 'utf8'));
const files = fs.readdirSync(DIR).filter((f) => /^gongzhu.*\.js$/.test(f) && !/tutorial|teach|learn|review/.test(f));
const ACCT = src('gongzhu-acct-pv.js'), ME = src('gongzhu-me-pv.js'), LED = src('gongzhu-ledger.js');

/* 代码里写的（开头那一截） | 流水上的样子 | 两台都有时算几次：once 一辈子一次、daily 一天一次、each 每笔都算 | 登录时：auto 自动送的、free 不算有东西、keep 算有东西 | 流水页哪一栏 */
const WHY = `
新手礼|新手礼|once|auto|gift
登录礼|登录礼|once|auto|gift
放到桌面|放到桌面|once|auto|gift
设置密码|设置密码|once|free|gift
绑定邮箱|绑定邮箱|once|free|gift
新手宝箱|新手宝箱|once|free|task
新手任务 · |新手任务 · 打满 3 局|once|free|task
新手礼物 · 第 |新手礼物 · 第 1 天|once|free|gift
勋章 · |勋章 · 初来乍到|once|keep|medal
补偿 · |补偿 · 站长|once|keep|gift
补回老号|补回老号|once|keep|gift
兑换码 |兑换码 LUCKY|once|keep|gift
商店 · |商店 · 荷塘|once|keep|shop
商店 · 退回|商店 · 退回鸡蛋|once|keep|shop
签到|签到|daily|auto|sign
签到翻倍|签到翻倍|daily|free|sign
签到宝箱|签到宝箱|daily|free|sign
补签|补签|daily|free|sign
连签补差|连签补差|daily|auto|sign
任务宝箱 · |任务宝箱 · 完成 5 项|daily|free|task
看视频|看视频|each|free|task
救济粮|救济粮|each|auto|gift
会员加成|会员加成|each|auto|sign
会员续费 |会员续费 3 个月|each|keep|shop
会员 30 天|会员 30 天|each|keep|shop
入场 · |普通场入场 · 6 局|each|free|game
第 |普通场第 3 局|each|free|game
 局|组队普通场第 3 局|each|free|game
 局 · 机器人代打|普通场第 3 局 · 机器人代打|each|free|game
中途离开 · 名次|高手场中途离开 · 名次|each|free|game
名次奖|名次奖|each|keep|game
当猪|当猪|each|keep|game
组队|组队获胜|each|keep|game`.trim().split('\n').map((l) => l.split('|'));

const re = (n) => new RegExp(new RegExp('const ' + n + ' = /(.*)/;').exec(ACCT)[1]);
const ONCE = re('ONCE'), DAILY = re('DAILY'), FREE = re('FREE_WHY'), AUTO = re('AUTO_WHY');
const part = (a, b) => { const i = LED.indexOf(a), j = LED.indexOf(b, i); assert.ok(i > 0 && j > i, a); return LED.slice(i, j); };
const catOf = new Function(part('const GAME = ', 'const SAY') + part('function catOf', '\n  }\n') + '} return catOf;')();
const times = (w) => (ONCE.test(w) ? 'once' : DAILY.test(w) ? 'daily' : 'each');
const kept = (w) => (AUTO.test(w) ? (FREE.test(w) ? 'auto' : '自动送的却算有东西') : FREE.test(w) ? 'free' : 'keep');

test('每一种名目都登记过', () => {
  const known = new Set(WHY.map((x) => x[0])), miss = new Set(), seen = new Set();
  const add = (k, f) => { seen.add(k); if (!known.has(k)) miss.add(k + '（' + f + '）'); };
  for (const f of files) {
    const s = src(f);
    for (const m of s.matchAll(/\bwhy: '([^']*)'/g)) add(m[1], f);
    for (const m of s.matchAll(/\b(?:pay|payOr|deal|addVip)\((?:[^'"`;{}]|\{[^}]*\})*?'([^']*[一-鿿][^']*)'/g)) add(m[1], f);
  }
  assert.deepEqual([...miss], [], '先在上面的表里登记');
  assert.ok(seen.size > 25, '发钱的写法变了，没认出几个');
});

test('认名目的几处都照这张表来', () => {
  const off = WHY.map((x) => [x.slice(1).join('|'), [x[1], times(x[1]), kept(x[1]), catOf({ why: x[1], n: 1 })].join('|')]).filter(([a, b]) => a !== b);
  assert.deepEqual(off.map(([a, b]) => '应该是 ' + a + '，代码认成 ' + b), []);
});

test('每日任务（名目就是任务名）：一天一次、不算有东西、归在「任务」', () => {
  const names = ['TASKS', 'TASKS_B'].flatMap((n) => [...new RegExp('const ' + n + ' = \\[([\\s\\S]*?)\\];').exec(ME)[1].matchAll(/\['\w+', '([^']+)', \d+/g)].map((m) => m[1]));
  assert.ok(names.length >= 14, '任务表换了写法');
  for (const w of names) assert.deepEqual([times(w), kept(w), catOf({ why: w, n: 1 })], ['daily', 'free', 'task'], w);
});
