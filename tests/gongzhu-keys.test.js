/* 「拱猪」往手机里存的每一样东西是谁的（一张总表）。
 * 换账号、退出、换手机时出过的一大类错都是同一个病：新加了一样存档，没人想过它跟着人走还是留在这台手机上。
 * 所以每个键都要在这里登记；代码里冒出没登记的，这个测试就报出来，并核对账号脚本（gongzhu-acct-pv.js）真的是照表办的。
 * 加新存档：先想清楚归哪一类，写进表里；归「留在这台」又以 gz. / gongzhu. 开头的，还要加进账号脚本的 SKIP。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '../assets/js/games');
const list = (s) => s.trim().split(/\s+/);

const KEYS = {
  // 跟着人走：备份到服务器，换手机 / 换账号时整份跟着换
  person: list(`
    gz.mepv.v1 gz.stats.v1 gz.shop.v1 gz.acct.v1 gz.acct.v1.pw gz.gid.v1 gz.nick.v1 gz.profile.v1
    gz.match.v1 gz.tmatch.v1 gz.paid.v1 gz.nb.v1 gz.nw.v1
    gz.tut.v1 gz.tutadv.v1 gz.tutdone.v1 gz.guide.v1 gz.expask.v1 gz.exposetip.v1 gz.firstask.v1
    gz.settings.v1 gz.roomcfg.v1 gz.social.v1 gz.live.v1 gongzhu.audio.v1`),
  // 留在这台设备：谁登录都一样，不备份
  device: list('gz.trk.v1 gz.trk.gift gz.roundcaps.v1 gz.firstask.pv gongzhu.devPort gongzhu.leaves.v1 gznet.inst.v1 gzq.ev gzq.hl gzclk'),
  // 联机座位：是人的，但不备份；换账号时收进清单、换回来再摆上（账号脚本的 ROOM）
  seat: list('gongzhu.online.v1 gongzhu.leftRoom.v1'),
  // 账号脚本自己记的账。hers = 说的是现在这个账号，换账号那一刻必须清掉；own = 自己写着是谁的，或者说的是这台设备
  acctHers: list('gzacct.mv gzacct.ht gzacct.granted gzacct.x'),
  acctOwn: list('gzacct.meta gzacct.mig gzacct.list gzacct.swap gzacct.out gzacct.outroom gzacct.hold gzacct.lost gzacct.came gzacct.room'),
  // 只在这个标签页（sessionStorage），关掉就没了
  tab: list(`
    gzacct.flash gzacct.back gzacct.bring gzacct.hx gzacct.loop gzacct.mvask gzacct.since gzacct.swok gzacct.want gzacct.whose
    gz-from-site gz.exme.v1 gz.gave gz.moved gznet.muted.v1 gzmn.ret gzmn.view
    gzemx.pv gzlive.pv gzpigs.pv gzpp.pv gzteam.pv gzts.pv`),
  // 预览用的，线上没有人会有
  preview: list('gzid.pv gzid.pv.lay gzid.pv.st gzteam.match.pv'),
  // 和网站 / 百变小咪共用
  shared: list(`
    gs.did.v1 gs.did.anon.v1 gs.nick.v1 gs.nick.anon.v1 site.auth.token.v1 site.auth.refresh.v1 site.auth.user.v1
    zhamao.online.v1 zm.acct.by zm.acct.due zm.acct.guest zm.acct.into`),
};
const ALL = new Map(Object.entries(KEYS).flatMap(([kind, ks]) => ks.map((k) => [k, kind])));

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const files = fs.readdirSync(DIR).filter((f) => /^gongzhu.*\.js$/.test(f)).map((f) => [f, fs.readFileSync(path.join(DIR, f), 'utf8')])
  .concat([['index.html', fs.readFileSync(path.join(__dirname, '../toolbox/gongzhu/index.html'), 'utf8')]]);
const ACCT = files.find(([f]) => f === 'gongzhu-acct-pv.js')[1];
const one = (re) => { const m = re.exec(ACCT); assert.ok(m, re + ' 换了写法'); return m; };

test('一个键只归一类', () => { assert.equal(ALL.size, Object.values(KEYS).flat().length); });

test('代码里存的每一样都登记过，表里也没有早就不用的', () => {
  const seen = new Map();
  for (const [f, s] of files) for (const m of strip(s).matchAll(/['"`]((?:gz[a-z]*|gongzhu|gs|site\.auth|zm|zhamao)\.[A-Za-z][\w.]*)['"`]/g)) if (!seen.has(m[1])) seen.set(m[1], f);
  // 直接写着键名去存取的，不管叫什么都算
  for (const [f, s] of files) for (const m of strip(s).matchAll(/Storage\.(?:get|set|remove)Item\(['"`]([^'"`]+)['"`]/g)) if (!seen.has(m[1])) seen.set(m[1], f);
  // 键名先起了个名字再用的（const KEY = '…'）：找到它是什么
  for (const [f, s0] of files) { const s = strip(s0); for (const m of s.matchAll(/Storage\.(?:get|set|remove)Item\(([A-Z][A-Z_\d]*)\b/g)) for (const x of s.matchAll(new RegExp('\\b' + m[1] + " = '([^']+)'", 'g'))) if (!seen.has(x[1])) seen.set(x[1], f); }
  assert.deepEqual([...seen].filter(([k]) => !ALL.has(k)).map(([k, f]) => k + '（' + f + '）'), [], '先在上面的表里登记：跟着人走，还是留在这台');
  assert.deepEqual([...ALL.keys()].filter((k) => !seen.has(k)), [], '表里多出来的');
});

test('账号脚本备份的正好是「跟着人走」那些', () => {
  const SKIP = new Function('return ' + one(/const SKIP = (new Set\(\[[^\]]*\]\));/)[1])();
  const synced = new Function('SKIP', 'return ' + one(/const synced = (\(k\) => .*);/)[1])(SKIP);
  for (const [k, kind] of ALL) if (kind !== 'tab') assert.equal(synced(k), kind === 'person', k + ' 登记的是 ' + kind);
});

test('换账号：说的是上一个账号的都清掉，座位收起来', () => {
  const con = (n) => { const m = new RegExp('\\b' + n + " = '([^']+)'").exec(ACCT); assert.ok(m, n); return m[1]; };
  const names = (s) => s.split(',').map((x) => x.trim()).map((x) => (x[0] === "'" ? x.slice(1, -1) : con(x))).sort();
  assert.deepEqual(names(one(/\[([^\]]*)\]\.forEach\(\(k\) => ls\.del\(k\)\);\n\s*try \{ const u = new root\.URL/)[1]), [...KEYS.acctHers].sort());
  assert.deepEqual(names(one(/ROOM = \[([^\]]*)\]/)[1]), [...KEYS.seat].sort());
});
