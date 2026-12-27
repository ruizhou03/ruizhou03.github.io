// 百变小咪「今天是哪一天」：网页（zhamao-wallet.js dayAt）和服务器（zircon-urge lib/zhamao-econ.js localDay）必须每一刻都一样，
// 夏令时换钟那天也是。不一样的那一小时里点签到，写着 600、到账 0（2026-12-27 刁钻测试第三十五轮）。
process.env.TZ = 'America/Los_Angeles';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../assets/js/games/zhamao-wallet.js'), 'utf8');
const cut = (re) => { const m = re.exec(src); assert.ok(m, '找不到 ' + re); return m[0]; };
const dayAt = new Function(cut(/const DAY_CUT = [^;]+;/) + cut(/const ymd = \(d\) => [^;]+;/) + cut(/const dayAt = \(t\) => \{[^\n]+\};/) + 'return dayAt;')();
const server = (t) => new Date(t - new Date(t).getTimezoneOffset() * 60000 - 4 * 3600e3).toISOString().slice(0, 10);

test('一整年每 10 分钟：网页的今天 = 服务器的今天', () => {
  for (let t = Date.parse('2026-10-01T00:00:00Z'); t < Date.parse('2027-12-01T00:00:00Z'); t += 600e3) assert.equal(dayAt(t), server(t), new Date(t).toString());
});
test('换钟那天凌晨', () => {
  assert.equal(dayAt(Date.parse('2027-03-14T10:55:00Z')), '2027-03-13');   // 03:55
  assert.equal(dayAt(Date.parse('2027-03-14T11:05:00Z')), '2027-03-14');   // 04:05
  assert.equal(dayAt(Date.parse('2026-11-01T11:30:00Z')), '2026-10-31');   // 03:30
  assert.equal(dayAt(Date.parse('2026-11-01T12:05:00Z')), '2026-11-01');   // 04:05
});
