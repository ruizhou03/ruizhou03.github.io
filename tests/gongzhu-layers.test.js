/* 「屏幕上现在开着什么」只有一张总表（gongzhu-flow.js 的 LAYERS）。这里管两件事：
 *   1. 直接挂到 body 上的东西，要么在总表里，要么在下面写明「它不挡人」；
 *   2. 别的文件不许再自己写一份「这几种里有没有开着的」名单，一律问 GZFlow。
 * 以前七八个文件各写一份，每份都少几样，新加一种弹窗就有一处不知道它开着（2026-12-30 梳理：四十多个测试问题出在这里）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '../assets/js/games');
const FILES = fs.readdirSync(DIR).filter((f) => /^gongzhu.*\.js$/.test(f) && !/(net|bel|dmc|heart|-ai|ai-worker)\.js$/.test(f));
const src = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

// 一个假页面：每个元素只有 类名 / id / 在哪儿 / 看不看得见
function world(els) {
  const body = { name: 'body' }, app = { name: 'app' };
  const E = els.map((o) => ({
    o, parentNode: o.at === 'app' ? app : body,
    getClientRects: () => (o.hidden ? [] : [1]),
    matches: (sel) => sel.split(', ').some((s) => {
      if (/^body > /.test(s) && o.at) return false;
      const not = /:not\(\.([\w-]+)\)/.exec(s), base = s.replace(/:not\(.*?\)|^body > /g, '');
      if (not && o.c.split(' ').includes(not[1])) return false;
      if (base[0] === '.') return o.c.split(' ').includes(base.slice(1));
      if (base[0] === '#') return o.id === base.slice(1);
      const m = /^\[([\w-]+)="(\w+)"\]$/.exec(base);
      return !!m && (o.attr || {})[m[1]] === m[2];
    }),
  }));
  const document = { readyState: 'complete', body, getElementById: () => null, querySelector: () => null, addEventListener() {}, querySelectorAll: (sel) => E.filter((e) => e.matches(sel)) };
  const window = { document, performance, setTimeout, clearTimeout };
  vm.runInNewContext(src('gongzhu-flow.js'), { window, document, performance, setTimeout, clearTimeout, getComputedStyle: (e) => ({ visibility: e.o.under ? 'hidden' : 'visible', display: 'block' }) });
  return Object.assign(window.GZFlow, { E });
}

test('总表：整页不算弹窗，弹窗、提示、登录框都算', () => {
  const F = world([{ c: 'gzmp is-on' }]);
  assert.equal(F.dialog(), false); assert.equal(F.any(), true); assert.equal(F.over(), true); assert.equal(F.on('page'), true);
  for (const c of ['gzmp-mask gzme-low gzac-m', 'gzsh-cf', 'gzsh-rn', 'gzsh-cf gzsh-vpop is-exp', 'gzmd-up', 'gz-dialog-mask gz-sub-mask gz-notice', 'gz-dialog-mask gz-sub-mask', 'gzc-sheet', 'gzfb', 'gzs'])
    assert.equal(world([{ c }]).dialog(), true, c);
  const L = world([{ c: 'sa', id: 'sa-overlay', at: 'app' }]);
  assert.equal(L.dialog(), true); assert.equal(L.over(), true, '登录框不直接挂在 body 上，照样算盖着牌桌');
  assert.equal(world([{ c: 'gzmn', attr: { role: 'dialog' } }]).dialog(), true, '没点名的也兜得住');
});

test('总表：收起来的、压在别的页底下看不见的不算；牌桌自己的不算「盖在外面」', () => {
  assert.equal(world([{ c: 'gzmp-mask', hidden: 1 }]).any(), false);
  assert.equal(world([{ c: 'gzmp is-under', under: 1 }]).any(), false);
  const F = world([{ c: 'gz-dialog-mask', id: 'gzDialogMask', at: 'app' }, { c: 'gz-dialog-mask gz-sub-mask gz-notice', at: 'app' }]);
  assert.equal(F.over(), false); assert.equal(F.dialog(), true);
  assert.equal(F.on('note'), true); assert.equal(F.on('sub'), false, '提示不当成小确认窗'); assert.equal(F.on('card login'), false);
  const G = world([{ c: 'gzc-sheet', at: 'app' }]);
  assert.equal(G.any(), true); assert.equal(G.any(G.E[0]), false, '除了这一个');
  assert.equal(world([{ c: 'gzp gzs', at: 'app' }]).any(), false, '整页里画的羊也叫 .gzs，不是旧战绩页');
});

/* 挂在 body 上、但不挡人的：飞的猪币、一闪而过的字、量东西用的…… 新加的先想清楚：开着的时候，倒计时该不该停、回车该不该归它、
 * 自己跳出来的弹窗该不该等它？有一样是，就进总表；都不是，才写到这里 */
const HARMLESS = {
  'gongzhu-id-pv.js': ['gzid-toast'],
  'gongzhu-me-pv.js': ['gzmp-pop', 'gzme-glint', 'gzme-flyb'],
  'gongzhu-new-pv.js': ['gznw-bar'],            // 本机预览条
  'gongzhu-shop-pv.js': ['gzcb-tb', 'box'],     // 买的时候顶上的余额；量牌背颜色用的
  'gongzhu-stats-ui.js': ['gzs-pop'],
  'gongzhu-rot-pv.js': ['gzrt'],                // 「请转回竖屏」：盖住一切、自己拦点按
  'gongzhu.js': ['gz-connecting', 'ta'],        // 「正在连接」；复制文字用的
};

test('直接挂到 body 上的都登记过', () => {
  const classes = Object.values(world([]).LAYERS).join(', ').match(/\.[\w-]+/g).map((x) => x.slice(1));
  const miss = [];
  for (const f of FILES) {
    const s = src(f), L = s.split('\n');
    L.forEach((line, i) => {
      for (const m of line.matchAll(/document\.body\.(?:appendChild|append)\((\w+)/g)) {
        const v = m[1], near = L.slice(Math.max(0, i - 60), i + 1).join('\n');
        const cls = [...near.matchAll(new RegExp('\\b' + v + "\\.className = '([^']*)'", 'g'))].pop();
        const names = cls ? cls[1].trim().split(/\s+/) : [v];
        if (names.some((n) => classes.includes(n))) continue;
        if (names.some((n) => (HARMLESS[f] || []).includes(n))) continue;
        miss.push(f + ':' + (i + 1) + ' ' + (names.join('.') || v));
      }
    });
  }
  assert.deepEqual(miss, []);
});

test('别处不再自己列「有没有东西开着」的名单', () => {
  const T = world([]).LAYERS, sels = Object.entries(T).filter(([k]) => k !== 'etc').flatMap(([, v]) => v.replace(/:not\([^)]*\)|body > /g, '').split(', ')).concat('.gzac-m', '.gz-dialog-mask');
  const bad = [];
  for (const f of FILES) {
    if (f === 'gongzhu-flow.js') continue;
    src(f).split('\n').forEach((line, i) => {
      for (const m of line.matchAll(/querySelector(?:All)?\('([^']+)'\)/g)) {
        const parts = m[1].split(',').map((x) => x.trim().replace(/:not\([^)]*\)|\.open$|^body > /g, ''));
        if (parts.filter((p) => sels.includes(p)).length > 1) bad.push(f + ':' + (i + 1) + ' ' + m[1]);
      }
    });
  }
  assert.deepEqual(bad, []);
});
