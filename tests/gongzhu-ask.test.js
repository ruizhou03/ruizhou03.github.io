/* 问服务器要有时限（gongzhu-flow.js 的 GZAsk）：连上了却一直不回，到点就当没送到，不能让键上的三个点一直跳、把后面排着的保存堵住。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const DIR = path.join(__dirname, '../assets/js/games');
const src = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const window = { AbortController, console };
vm.runInNewContext(src('gongzhu-flow.js'), { window, document: { getElementById: () => null, addEventListener() {}, querySelectorAll: () => [] }, performance, setTimeout, clearTimeout, console });
const ask = window.GZAsk, never = () => new Promise(() => {});

test('按时回来的照常给；报错的照常报；到点没回音就报错，并且真的掐掉那次请求', async () => {
  assert.equal(await ask(50, async () => 7), 7);
  await assert.rejects(ask(50, async () => { throw new Error('断网'); }), /断网/);
  await assert.rejects(ask(50, () => { throw new Error('当场出错'); }), /当场出错/);
  let sig = null;
  await assert.rejects(ask(20, (s) => { sig = s; return never(); }), /timeout/);
  assert.equal(sig.aborted, true);
  assert.equal(await ask(20, (s) => { sig = s; return 1; }), 1);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(sig.aborted, false, '已经回来了的，过后不再掐');
});

// 存档那条：先要换登录凭证，换凭证那一步没回音，以前「25 秒算失败」管不到它，后面的保存全堵着
test('存档：换登录凭证时没回音，到点也放行', async () => {
  const s = src('gongzhu-acct-pv.js'), i = s.indexOf('  async function api('), body = s.slice(i, s.indexOf('\n  }\n', i) + 4).replace(/25000/g, '30');
  const ctx = vm.createContext({ root: window, URL: 'x', user: () => ({}), did: () => 'd', Auth: () => ({ authedFetch: never }), fetch: never, AbortController, setTimeout, clearTimeout });
  vm.runInContext(body + ';this.api = api;', ctx);
  const r = await Promise.race([ctx.api('put', {}).then(() => '成了', () => '算没送到'), new Promise((ok) => setTimeout(ok, 400, '还在等'))]);
  assert.equal(r, '算没送到');
});

test('「拱猪」里每一次 fetch 都有时限', () => {
  // 不用时限的：后台补发日志（hlog）、问网站时间（me-pv）、换号前顺手存一份（自己 8 秒就不等了）、「换浏览器」的票（没人等它，两分半换一张）
  const OK = [/keepalive: true \}\);/, /method: 'HEAD'/, /setTimeout\(r, 8000\)/, /action=handoff', opts\)/];
  for (const f of fs.readdirSync(DIR).filter((x) => /^gongzhu.*\.js$/.test(x))) {
    const lines = strip(src(f)).split('\n');
    lines.forEach((l, i) => {
      if (!/\bfetch\(/.test(l) || OK.some((re) => re.test(l))) return;
      assert.match(lines.slice(Math.max(0, i - 6), i + 7).join('\n'), /\bsignal\b/, f + ' 没写时限：' + l.trim().slice(0, 100));
    });
  }
});
