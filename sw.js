/* ruizhou03.github.io site service worker — 双层缓存模型
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 两层泾渭分明（2026-07 重构，核心设计）：
 *
 *   Layer 1「离线书架」SAVED_CACHE —— 用户亲手点「保存离线」的文章 / 游戏 / 讲义。
 *     · cache-first：命中即秒开、不等网（飞机上真能用），联网也不偷偷替换。
 *     · 永不自动淘汰。只有用户在「离线内容库」里删除、或点「更新」时才变。
 *     · 「有没有新版」由前端拿 /offline-versions.json 比对判断，不靠 SW 后台重拉。
 *
 *   Layer 0「浏览缓存」PAGE_CACHE / ASSET_CACHE —— 随手浏览留下的临时加速副本。
 *     · HTML network-first（在线永远看最新）、静态资源 stale-while-revalidate。
 *     · 有界：超过条数上限按最早插入淘汰(FIFO)；activate 时按 TTL 清过期。
 *     · 不叫「已离线」、不进内容库、随时可被回收——纯粹是弱网 / 秒回退的兜底。
 *
 *   Layer G「游戏」GAME_CACHE —— 2026-12-22 加（朋友断网打开拱猪，看到的是三周前的版本）。
 *     游戏页（/toolbox/xxx/）跟文章不一样：天天在改，联机还要新旧一致，所以永远「有网就用最新」，存着的只当断网 / 太慢时的后备：
 *       · 存进离线书架的游戏页不再 cache-first（以前点过「下载全部」的人有网也一直是那天的版本）；
 *       · 后备只留最近那一份：同一页带 ?room= / ?from= 打开也算同一页（以前分开存，断网打开原网址会翻出很久以前的）；
 *       · 后备放了两天以上，愿意多等一会儿网络（10 秒，平时 4 秒）。
 *     页面里带 id="zircon-assets" 清单的（现在是拱猪）再进一步：
 *       · 按内容指纹存文件（键是「路径?zh=指纹」，存之前核对过）：换了部署号、内容没变就直接用手机里的，只下真改过的；
 *       · 页面空闲时发 GAME_SYNC：整套下齐了才换上新的一套，断网打开的永远是「最近一次下齐的完整版本」，不会半新半旧。
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 曾经踩过的坑（务必守住）：
 *  1. 部署新版本绝不清空用户已有缓存。别再用 v1/v2 命名空间在 activate 全删。
 *  2. HTML network-first 不能裸 await：弱网「连上了、传一半挂住」会永久转圈、
 *     连缓存都不回退。必须给硬超时 + 有缓存时先给网络几秒、超时吐缓存。
 *  3. 跨域请求一律透传，不缓存（评论 / Waline 反代 / CDN 都靠这条豁免）。
 * ─────────────────────────────────────────────────────────────────────────
 *
 * 消息接口（postMessage，配 MessageChannel 单次问答）：
 *   游戏：      GAME_SYNC {url}             把这个游戏站点上现在这一版整套备好 → {ok, v 版本, b 部署号}
 *   保存书架：  SAVE_OFFLINE {url|urls, assets?, excludeAssets?, force?} → 进度 + 完成(带字节数)
 *              REMOVE_OFFLINE {urls[]}      从书架删除这些 URL（页面 + 其独占资源）
 *              IS_SAVED_BATCH {urls[]}      这些 URL 哪些在书架里
 *              GET_SAVED_INFO {url}         书架里这份的版本戳 + 缓存时间
 *              CLEAR_SAVED                  清空整个书架
 *   临时缓存：  CLEAR_AMBIENT               清空浏览缓存两层
 *   统计：      GET_CACHE_STATS             书架 / 浏览缓存各自的项数与字节数
 *   —— 以下为旧接口，迁移期保留兼容 ——
 *   PREFETCH_URLS（＝老版「下载离线 / 下载全部」按钮）现在也写进书架：那本就是
 *   用户的显式保存动作，不该被有界临时层的上限淘汰。IS_CACHED* / GET_CACHE_INFO
 *   先查书架再查浏览缓存，让老 UI 的「已离线」标记依旧准确。
 */

// 浏览缓存（临时层，有界）
const PAGE_CACHE  = 'ruizhou03-pages';
const ASSET_CACHE = 'ruizhou03-assets';
// 离线书架（显式保存，永久）
const SAVED_CACHE = 'ruizhou03-saved';
// 游戏：最近一次下齐的整套（见文件头 Layer G）
const GAME_CACHE = 'ruizhou03-games';
// Gate 6 修复旧版斗地主的“更新按钮仍命中旧 HTML”闭环。迁移成功后写入
// SAVED_CACHE 哨兵，只执行一次；不清理或改写其他离线书架内容。
const DDZ_SAVED_MIGRATION = '/__zircon_migrations__/doudizhu-20260801g8c';
// 更早的历史命名空间，activate 时一次性清理
const LEGACY_PREFIXES = ['zirconeey-'];

// 浏览缓存上限：超过就按最早插入淘汰。图片多的页面一次会塞好几张，
// ASSET 上限给宽些。TTL 只在 activate 时清一次过期项。
const MAX_PAGES  = 60;
const MAX_ASSETS = 400;
const AMBIENT_TTL_MS = 21 * 24 * 60 * 60 * 1000; // 三周没被刷新到的浏览缓存视为过期

self.addEventListener('install', (event) => {
  // 只兜底缓一份首页（进浏览缓存），网络挂掉时给个「回首页」的出口。
  event.waitUntil((async () => {
    try {
      const res = await fetch('/', { cache: 'no-cache' });
      if (res && res.ok) {
        const cache = await caches.open(PAGE_CACHE);
        await cache.put('/', res.clone());
      }
    } catch (_) { /* 装 SW 时离线就跳过 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((n) => LEGACY_PREFIXES.some((p) => n.startsWith(p)))
        .map((n) => caches.delete(n))
    );
    // 书架(SAVED_CACHE)永不在这里动。只清理浏览缓存里的过期项 + 收敛到上限。
    await pruneAmbientByTTL();
    await trimCache(PAGE_CACHE, MAX_PAGES);
    await trimCache(ASSET_CACHE, MAX_ASSETS);
    await migrateSavedDoudizhu();
    await self.clients.claim();
  })());
});

async function migrateSavedDoudizhu() {
  try {
    const cache = await caches.open(SAVED_CACHE);
    if (await cache.match(DDZ_SAVED_MIGRATION)) return;
    if (!await cache.match('/toolbox/doudizhu/')) return;
    await fetchBundle('/toolbox/doudizhu/', {
      pageCache: cache,
      assetCache: cache,
      excludeAssets: null,
      force: true,
      collect: new Set(),
      onOne: null,
    });
    await cache.put(DDZ_SAVED_MIGRATION, new Response('ok', {
      headers: { 'content-type': 'text/plain', 'x-zircon-migration': '20260801g8c' },
    }));
  } catch (_) {
    // 离线激活时保留旧副本且不写哨兵；下次联网激活再试。
  }
}

// 超过上限：cache.keys() 按插入顺序返回，删最前面（最早）的若干个。
async function trimCache(cacheName, max) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= max) return;
    const overflow = keys.length - max;
    for (let i = 0; i < overflow; i++) await cache.delete(keys[i]);
  } catch (_) {}
}

// 按响应的 date 头清理过期浏览缓存（书架不清）。
async function pruneAmbientByTTL() {
  const now = Date.now();
  for (const name of [PAGE_CACHE, ASSET_CACHE]) {
    try {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      for (const req of keys) {
        const res = await cache.match(req);
        const d = res && res.headers.get('date');
        if (!d) continue;
        const t = Date.parse(d);
        if (!isNaN(t) && now - t > AMBIENT_TTL_MS) await cache.delete(req);
      }
    } catch (_) {}
  }
}

const isHTMLRequest = (req) => {
  if (req.mode === 'navigate') return true;
  if (req.destination === 'document') return true;
  const accept = req.headers.get('accept') || '';
  return accept.includes('text/html');
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.origin !== self.location.origin) return;

  event.respondWith(handleFetch(req, url, event));
});

async function handleFetch(req, url, event) {
  // 版本清单：前端判断「有没有新版」的真相来源。已保存页被 cache-first 后
  // 无法自证过期，必须靠这个联网拿到的小文件比对——所以它走 network-only，
  // 离线时才回退到上次缓存（给个能用的近似），从不进书架、从不被 cache-first。
  if (url.pathname === '/offline-versions.json') {
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) { caches.open(ASSET_CACHE).then((c) => c.put(req, res.clone())).catch(() => {}); return res; }
    } catch (_) {}
    const cached = await caches.match(req);
    if (cached) return cached;
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const html = isHTMLRequest(req);

  // ── Layer G：游戏页有网就用最新，存着的只当后备 ──
  if (html && isGamePath(url.pathname)) return handleGame(req, url, event);

  // ── Layer 1：书架命中 → cache-first，秒开、不联网、不偷偷更新 ──
  // 导航带 query（?room=1234 等）时按无 query 的干净 URL 命中书架副本。
  const saved = await caches.open(SAVED_CACHE);
  let savedHit = await saved.match(req);
  if (!savedHit && html && url.search) savedHit = await saved.match(url.origin + url.pathname);
  if (savedHit) return savedHit;

  // ── Layer 0：浏览缓存 ──
  if (html) return handleHtmlAmbient(req, url);
  const mine = await gameAsset(req, url, event);
  if (mine) return mine;
  const res = await handleAssetAmbient(req);
  return res.status === 504 ? (await gameAssetSaved(url)) || res : res;
}

/* ───────────────────────── Layer G：游戏 ───────────────────────── */
const isGamePath = (p) => /^\/toolbox\/[^/]+\/$/.test(p);
const GAME_META = '/__zircon_game__';          // GAME_META + 页面路径 → 这一套的清单 { v, b, at, m }；GAME_META + '/b/' + 部署号 → 那次部署的清单
const metaKey = (path) => self.location.origin + GAME_META + path;
const fileKey = (path, hash) => self.location.origin + path + '?zh=' + hash;
const FRESH_WAIT = 4000, STALE_WAIT = 10000, STALE_AGE = 2 * 86400000;

function parseGameHtml(text) {
  const m = text.match(/<script type="application\/json" id="zircon-assets">([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { const j = JSON.parse(m[1]); return j && j.b && j.v && j.m && j.m.a ? j : null; } catch (_) { return null; }
}
async function readJson(cache, key) {
  try { const r = await cache.match(key); return r ? await r.json() : null; } catch (_) { return null; }
}
const putJson = (cache, key, j) => cache.put(key, new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json' } }));

// 部署号 → 清单。网页一到手就记下来；它引的文件紧跟着就来要，所以文件那边要等一下这里
const buildMaps = new Map();
let mapPending = null;
function rememberBuild(text) {
  const j = parseGameHtml(text);
  if (!j) return null;
  buildMaps.set(String(j.b), j.m);
  return j;
}
async function mapOfBuild(b) {
  if (buildMaps.has(b)) return buildMaps.get(b);
  const j = await readJson(await caches.open(GAME_CACHE), metaKey('/b/' + b));
  if (j) buildMaps.set(b, j);
  else if (mapPending) await Promise.race([mapPending, new Promise((r) => setTimeout(r, 8000))]);
  return buildMaps.get(b) || null;
}

const keepAlive = (event, p) => { try { event.waitUntil(p); } catch (_) { /* 已经答完了：能跑完最好，跑不完下次再来 */ } };
async function handleGame(req, url, event) {
  const page = url.origin + url.pathname;
  const ctrl = new AbortController();
  const hardStop = setTimeout(() => ctrl.abort(), 20000);
  let gotMap;
  mapPending = new Promise((r) => { gotMap = r; });
  const net = fetch(req, { cache: 'no-cache', signal: ctrl.signal }).then((res) => {
    if (!res || !res.ok) { gotMap(); return res; }
    const copy = res.clone();
    keepAlive(event, copy.text().then(async (text) => {
      const j = rememberBuild(text);
      gotMap();
      if (!/name="zircon-page-version"|http-equiv="refresh"/.test(text)) return;
      if (j) await putJson(await caches.open(GAME_CACHE), metaKey('/b/' + j.b), j.m);
      await keepGamePage(page, new Response(text, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', date: res.headers.get('date') || new Date().toUTCString() } }));
    }).catch(() => {}).then(gotMap));
    return res;
  }).catch((e) => { gotMap(); throw e; }).finally(() => clearTimeout(hardStop));
  net.catch(() => {});
  const back = await gameFallback(page).catch(() => null);

  if (!back) {
    try { const res = await net; if (res) return res; } catch (_) { /* 落到下面 */ }
    return offlinePage();
  }
  keepAlive(event, net.catch(() => {}));   // 先吐了后备的话，网络那份照样收完存下，下次就是新的
  const winner = await Promise.race([
    net.then((res) => (res && res.status < 500 ? res : null), () => null),
    new Promise((r) => setTimeout(() => r(null), back.old ? STALE_WAIT : FRESH_WAIT)),
  ]);
  if (winner) return winner;
  gotMap();   // 给的是后备：它引的文件别再等网络那份的清单
  return back.res;
}

// 断网 / 太慢时给哪一份：下齐过整套的优先；没有就在浏览缓存和书架里挑最近的（带不带 ? 都算同一页）
async function gameFallback(page) {
  const aged = (t) => !t || Date.now() - t > STALE_AGE;
  const game = await caches.open(GAME_CACHE);
  const full = await game.match(page);
  if (full) { const m = await readJson(game, metaKey(new URL(page).pathname)); return { res: full, old: aged(m && m.at) }; }
  let best = null;
  for (const name of [PAGE_CACHE, SAVED_CACHE]) {
    const cache = await caches.open(name);
    for (const res of await cache.matchAll(page, { ignoreSearch: true })) {
      const t = Date.parse(res.headers.get('date') || '') || 0;
      if (!best || t > best.t) best = { res, t };
    }
  }
  return best && { res: best.res, old: aged(best.t) };
}
// 浏览缓存里这一页只留最新这一份（以前每种 ?room= / ?from= 各存一份，旧的一直躺着）
async function keepGamePage(page, res) {
  const cache = await caches.open(PAGE_CACHE);
  await cache.delete(page, { ignoreSearch: true });
  await cache.put(page, res);
  await trimCache(PAGE_CACHE, MAX_PAGES);
}

const inBuild = (url) => (/^\d{9,}$/.test(url.searchParams.get('v') || '') && url.pathname.startsWith('/assets/') ? url.searchParams.get('v') : '');
const typeOf = (res) => ({ headers: { 'content-type': res.headers.get('content-type') || 'application/octet-stream' } });
async function sha1Hex(buf) {
  const d = await crypto.subtle.digest('SHA-1', buf);
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
}
/* 按内容指纹取文件：手机里有一模一样的就用它，没有就下一份、核对过指纹再存。
 * 不是游戏清单里的文件回 null，照旧走浏览缓存 */
async function gameAsset(req, url, event) {
  const b = inBuild(url);
  // 字体、图标：网址里的 ?v= 就是内容指纹，下齐过的直接用。走浏览缓存的话每次部署后都会在后台把两份大字体（300 多 KB）整个重下
  if (!b && url.searchParams.has('v') && url.pathname.startsWith('/assets/')) return gameAssetSaved(url);
  if (!b || !self.crypto || !crypto.subtle) return null;
  const map = await mapOfBuild(b);
  const hash = map && (map.a[url.pathname] || (map.o || {})[url.pathname]);
  if (!hash) return null;
  const cache = await caches.open(GAME_CACHE);
  const hit = await cache.match(fileKey(url.pathname, hash));
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && res.ok && res.type === 'basic') keepAlive(event, storeGameFile(cache, url.pathname, hash, res.clone()).catch(() => {}));
    if (res) return res;
  } catch (_) { /* 断网：退回浏览缓存，再不行 504 */ }
  return null;
}
async function storeGameFile(cache, path, hash, res) {
  const buf = await res.arrayBuffer();
  if (await sha1Hex(buf) !== hash) return false;   // 清单和文件对不上（刚推上去、清单还没跟上那一两分钟）：不存，免得以后拿错
  await cache.put(fileKey(path, hash), new Response(buf, typeOf(res)));
  return true;
}
// 自带固定网址的（字体、图标），从最近下齐的那一套里找
async function gameAssetSaved(url) {
  try {
    const cache = await caches.open(GAME_CACHE);
    for (const k of await cache.keys()) {
      if (!k.url.startsWith(self.location.origin + GAME_META + '/toolbox/')) continue;
      const j = await readJson(cache, k);
      const hash = j && j.m && (j.m.a[url.pathname + url.search] || j.m.a[url.pathname]);
      const hit = hash && await cache.match(fileKey(url.pathname, hash));
      if (hit) return hit;
    }
  } catch (_) {}
  return null;
}

const syncing = new Map();
function syncGame(path) {
  if (!syncing.has(path)) syncing.set(path, doSyncGame(path).catch(() => ({ ok: false })).finally(() => syncing.delete(path)));
  return syncing.get(path);
}
async function timedFetch(u, opt, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(u, Object.assign({ signal: c.signal }, opt)); return { r, buf: r.ok ? await r.arrayBuffer() : null }; } finally { clearTimeout(t); }
}
async function doSyncGame(path) {
  if (!isGamePath(path)) return { ok: false };
  const origin = self.location.origin, page = origin + path;
  const cache = await caches.open(GAME_CACHE);
  const cur = await readJson(cache, metaKey(path));
  const got = await timedFetch(page, { cache: 'no-cache' }, 30000);
  if (!got.buf) return { ok: false };
  const text = new TextDecoder().decode(got.buf);
  const j = rememberBuild(text);
  if (!j) return { ok: false };
  if (cur && +cur.b > +j.b) return { ok: true, v: cur.v, b: cur.b };   // 线路上某个节点还没更新：别往回退
  if (cur && cur.b === j.b && await cache.match(page)) return { ok: true, v: cur.v, b: cur.b };

  const keys = (await cache.keys()).map((k) => k.url);
  const todo = Object.entries(j.m.a);
  for (const [k, h] of Object.entries(j.m.o || {})) if (keys.some((u) => u.startsWith(origin + k.split('?')[0] + '?zh='))) todo.push([k, h]);   // 用到过的才跟着更新
  let bad = 0, down = 0;
  const one = async ([k, hash]) => {
    const [p, q] = k.split('?');
    if (await cache.match(fileKey(p, hash))) return;
    const u = origin + p + '?' + (q || (/\.(js|css)$/.test(p) ? 'v=' + j.b : 'zh=' + hash));
    // 页面刚下过的那份直接拿来用（指纹对得上才算）
    const have = await (await caches.open(ASSET_CACHE)).match(u);
    if (have && await storeGameFile(cache, p, hash, have.clone())) return;
    const f = await timedFetch(u, { cache: 'no-cache' }, 90000);
    if (!f.buf) { bad++; return; }
    down += f.buf.byteLength;
    if (!await storeGameFile(cache, p, hash, new Response(f.buf, typeOf(f.r)))) bad++;
  };
  let fail = null;
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length && !fail) { try { await one(todo.shift()); } catch (e) { fail = e; } } }));
  if (fail || bad) return { ok: false, bad };   // 没下齐：已经下好的留着，下次接着下；断网时仍用上一套

  // 全齐了才换：网页最后放。上一套的文件多留一轮（可能还有开着的旧页面要用）
  const now = new Date();
  await cache.put(page, new Response(text, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', date: now.toUTCString() } }));
  await putJson(cache, metaKey('/b/' + j.b), j.m);
  await putJson(cache, metaKey(path), { v: j.v, b: j.b, at: +now, m: j.m, prev: cur ? { b: cur.b, m: cur.m } : null });
  await sweepGames(cache);
  return { ok: true, v: j.v, b: j.b, down };
}
// 只留每个游戏现在这一套和上一套，其余清掉
async function sweepGames(cache) {
  const keep = new Set(), files = new Set(), keys = await cache.keys();
  const top = self.location.origin + GAME_META;
  for (const k of keys) {
    if (!k.url.startsWith(top + '/toolbox/')) continue;
    const j = await readJson(cache, k);
    if (!j) continue;
    for (const g of [j, j.prev]) {
      if (!g || !g.m) continue;
      keep.add(top + '/b/' + g.b);
      for (const [p, h] of Object.entries(Object.assign({}, g.m.o, g.m.a))) files.add(fileKey(p.split('?')[0], h));
    }
  }
  for (const k of keys) {
    const isFile = k.url.includes('?zh='), isBuild = k.url.startsWith(top + '/b/');
    if ((isFile && !files.has(k.url)) || (isBuild && !keep.has(k.url))) await cache.delete(k);
  }
}

// HTML：network-first，写入有界浏览缓存；离线回退缓存。
async function handleHtmlAmbient(req, url) {
  const cached = await caches.match(req);

  const ctrl = new AbortController();
  const hardStop = setTimeout(() => ctrl.abort(), 20000);
  const netFetch = fetch(req, { cache: 'no-cache', signal: ctrl.signal })
    .then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(PAGE_CACHE).then(async (cache) => {
          await cache.put(req, copy);
          await trimCache(PAGE_CACHE, MAX_PAGES);
        }).catch(() => {});
      }
      return res;
    })
    .finally(() => clearTimeout(hardStop));

  if (cached) {
    // 给网络一个短窗口抢答；超时 / 失败就吐缓存，网络留后台跑完刷新缓存。
    const timeout = new Promise((resolve) => setTimeout(() => resolve('__TIMEOUT__'), 4000));
    const winner = await Promise.race([
      netFetch.then((res) => res || '__ERR__').catch(() => '__ERR__'),
      timeout,
    ]);
    if (winner && typeof winner !== 'string') return winner;
    netFetch.catch(() => {});
    return cached;
  }

  try {
    const res = await netFetch;
    if (res) return res;
  } catch (e) { /* 落到下面的回退 */ }

  // 带 query 的 URL 网络失败时回退到无 query 的缓存副本
  if (url.search) {
    const baseCached = await caches.match(url.origin + url.pathname);
    if (baseCached) return baseCached;
  }

  return offlinePage();
}

function offlinePage() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><title>离线</title>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +   // 没有这一句，手机按电脑的宽度排、再缩小，字小得看不清（2026-12-26 刁钻测试）
    '<p style="font-family:serif;text-align:center;margin:30vh 24px 0;line-height:1.8;color:#666;">' +
    '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" ' +
    'style="display:block;margin:0 auto .7rem;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round">' +
    '<path d="M8 17H6a4 4 0 0 1-.4-8A6.5 6.5 0 0 1 18 10.5"/>' +
    '<path d="M11 10h6l3 3v8h-9Z M17 10v3h3M13.5 18.5l4-4"/></svg>' +
    '这一页还没保存离线，等有网了再来吧。<br>' +
    '或者 <a href="/" style="color:#1e3a5f;">回到首页看看</a>。</p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

// 静态资源：stale-while-revalidate，写入有界浏览缓存。
async function handleAssetAmbient(req) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(req);
  if (!cached) {
    const same = await revalidateByEtag(req, cache);
    if (same) return same;
  }
  const fetchPromise = fetch(req).then(async (res) => {
    if (res && res.ok && res.type === 'basic') {
      await cache.put(req, res.clone()).catch(() => {});
      await rememberEtag(req, res, cache);
      await trimCache(ASSET_CACHE, MAX_ASSETS);
    }
    return res;
  }).catch(() => null);
  if (cached) { fetchPromise.catch(() => {}); return cached; }
  const res = await fetchPromise;
  if (res) return res;
  return new Response('', { status: 504 });
}

/* 同一个文件只换了 ?v= 版本号（2026-12-13，国内打开拱猪每次都很慢）：
 * 页面上 /assets/ 的 ?v= 是整站部署时间，一天推几十次、每次全换号 → 缓存全落空，国内每次都重下几百 KB。
 * 现在：换了号、缓存里没有这个网址时，拿上次存下的那一份（按路径记，附 ETag）问服务器一句 If-None-Match，
 * 内容没变 GitHub 回 304（几十字节），就直接用缓存那份；变了照常整份下。
 * 2026-12-22 实测：GitHub Pages 的 ETag 是「部署时间 + 文件大小」，每次部署全站都变 → 跨部署从来命中不了，只在同一次部署里有用。
 * 拱猪已改按内容指纹（上面 Layer G）；百变小咪还走这里，接法见 docs/LESSONS-from-gongzhu.md。 */
const etagKey = (url) => url.origin + url.pathname + '?sw-etag';
function etagWorthy(url) { return url.origin === self.location.origin && url.pathname.startsWith('/assets/') && url.searchParams.has('v'); }
async function rememberEtag(req, res, cache) {
  try {
    const url = new URL(req.url);
    if (!etagWorthy(url) || !res.headers.get('etag')) return;
    await cache.put(etagKey(url), res.clone());
  } catch (_) {}
}
async function revalidateByEtag(req, cache) {
  try {
    const url = new URL(req.url);
    if (!etagWorthy(url)) return null;
    const prev = await cache.match(etagKey(url));
    const tag = prev && prev.headers.get('etag');
    if (!tag) return null;
    const ctrl = new AbortController();
    const stop = setTimeout(() => ctrl.abort(), 15000);
    let res;
    try { res = await fetch(url.href, { headers: { 'If-None-Match': tag }, cache: 'no-store', signal: ctrl.signal }); }
    finally { clearTimeout(stop); }
    if (res.status === 304) {
      const same = new Response(await prev.blob(), { status: 200, statusText: 'OK', headers: prev.headers });
      await cache.put(req, same.clone()).catch(() => {});
      await trimCache(ASSET_CACHE, MAX_ASSETS);
      return same;
    }
    if (res.ok && res.type === 'basic') {
      await cache.put(req, res.clone()).catch(() => {});
      await rememberEtag(req, res, cache);
      await trimCache(ASSET_CACHE, MAX_ASSETS);
      return res;
    }
  } catch (_) {}
  return null;   // 问不到：退回原来的整份下载
}

// 提取 HTML 里的 <img src/srcset> + 同源 CSS / JS / 字体链接
function extractAssetUrls(html, baseUrl) {
  const urls = new Set();
  // 全站界面图标由外部 SVG sprite 渲染；它不直接出现在服务端 HTML，
  // 但任何显式保存的离线页面都必须把它一并带走。
  urls.add('/assets/icons/zircon-ui.svg');
  const reImg    = /<img[^>]+src=["']([^"']+)["']/gi;
  const reSrcset = /<img[^>]+srcset=["']([^"']+)["']/gi;
  const reCss    = /<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi;
  const reScript = /<script[^>]+src=["']([^"']+)["']/gi;
  let m;
  while ((m = reImg.exec(html)))    urls.add(m[1]);
  while ((m = reCss.exec(html)))    urls.add(m[1]);
  while ((m = reScript.exec(html))) urls.add(m[1]);
  while ((m = reSrcset.exec(html))) {
    m[1].split(',').forEach((part) => {
      const u = part.trim().split(/\s+/)[0];
      if (u) urls.add(u);
    });
  }
  return [...urls].map((u) => {
    try { return new URL(u, baseUrl).toString(); } catch { return null; }
  }).filter(Boolean);
}

// 抓一个页面 + 它引用的同源资源，写进目标 cache。返回抓到的字节数。
async function fetchBundle(rawUrl, opts) {
  const { pageCache, assetCache, excludeAssets, force, onOne, collect } = opts;
  let bytes = 0;
  let absUrl;
  try { absUrl = new URL(rawUrl, self.location.origin).toString(); }
  catch { if (onOne) onOne(rawUrl, false, false); return 0; }

  try {
    if (!force) {
      const existing = await pageCache.match(absUrl);
      if (existing) { if (onOne) onOne(absUrl, true, true); return 0; }
    }
    const res = await fetch(absUrl, { cache: 'no-cache' });
    if (res && res.ok) {
      const buf = await res.clone().arrayBuffer();
      bytes += buf.byteLength;
      await pageCache.put(absUrl, res.clone()).catch(() => {});
      if (collect) collect.add(absUrl);
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        const text = await res.clone().text();
        const assetUrls = extractAssetUrls(text, absUrl);
        await Promise.all(assetUrls.map(async (au) => {
          try {
            const auUrl = new URL(au);
            if (auUrl.origin !== self.location.origin) return;
            if (excludeAssets && excludeAssets.test(auUrl.pathname)) return;
            if (!force) { const ex = await assetCache.match(au); if (ex) return; }
            const r = await fetch(au, { cache: 'no-cache' });
            if (r && r.ok) {
              const b = await r.clone().arrayBuffer();
              bytes += b.byteLength;
              await assetCache.put(au, r.clone()).catch(() => {});
              if (collect) collect.add(au);
            }
          } catch {}
        }));
      }
    }
    if (onOne) onOne(absUrl, !!(res && res.ok), false);
  } catch (e) {
    if (onOne) onOne(absUrl, false, false);
  }
  return bytes;
}

async function sumCacheBytes(cacheName) {
  let items = 0, bytes = 0;
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    items = keys.length;
    for (const req of keys) {
      const res = await cache.match(req);
      if (!res) continue;
      const len = res.headers.get('content-length');
      if (len && !isNaN(+len)) { bytes += +len; continue; }
      try { bytes += (await res.clone().arrayBuffer()).byteLength; } catch {}
    }
  } catch (_) {}
  return { items, bytes };
}

self.addEventListener('message', async (event) => {
  const data = event.data || {};
  const port = event.ports && event.ports[0];
  const reply = (msg) => {
    if (port) { try { port.postMessage(msg); } catch {} }
    else if (event.source) { try { event.source.postMessage(msg); } catch {} }
  };

  if (data.type === 'GAME_SYNC') {
    let path = '';
    try { path = new URL(data.url, self.location.origin).pathname; } catch {}
    const job = syncGame(path);
    keepAlive(event, job);
    const r = await job;
    reply(Object.assign({ type: 'GAME_SYNC_DONE' }, r));
    return;
  }

  // ─────────── 新接口：离线书架 ───────────
  if (data.type === 'SAVE_OFFLINE') {
    const urls = Array.isArray(data.urls) ? data.urls : (data.url ? [data.url] : []);
    let extraAssets = Array.isArray(data.assets) ? data.assets.slice() : [];
    // 掼蛋的 easy/normal 冷离线包使用版本化、带 SHA-256 的确定性清单。
    // hard 的 Worker/模型不在这里下载；只有页面完成模型校验后才写入 SAVED_CACHE。
    if (urls.some((rawUrl) => {
      try { return new URL(rawUrl, self.location.origin).pathname === '/toolbox/guandan/'; }
      catch { return false; }
    })) {
      try {
        const manifestUrl = '/toolbox/guandan/offline-assets.json?v=20261204ui30';
        const response = await fetch(manifestUrl, { cache: 'no-store' });
        if (response.ok) {
          const manifest = await response.clone().json();
          if (manifest && Array.isArray(manifest.core)) {
            extraAssets = extraAssets.concat(manifest.core.map((asset) => asset.url), [manifestUrl]);
          }
        }
      } catch (_) {}
    }
    const force = !!data.force;
    const silent = !!data.silent;
    let excludeAssets = null;
    if (typeof data.excludeAssets === 'string' && data.excludeAssets) {
      try { excludeAssets = new RegExp(data.excludeAssets); } catch {}
    }
    const savedCache = await caches.open(SAVED_CACHE);
    const total = urls.length;
    let done = 0, bytes = 0;
    // 记下这次实际缓存进书架的所有 URL（页面 + 资源），随 SAVE_DONE 回给客户端，
    // 客户端存进离线索引；日后删除时据此只清该项独占的资源、不误删共享外壳。
    const collect = new Set();

    // manifest 显式列出的额外资源先塞进书架
    if (extraAssets.length) {
      for (const rawUrl of extraAssets) {
        try {
          const absUrl = new URL(rawUrl, self.location.origin).toString();
          if (new URL(absUrl).origin !== self.location.origin) continue;
          if (!force) { const ex = await savedCache.match(absUrl); if (ex) { collect.add(absUrl); continue; } }
          const r = await fetch(absUrl, { cache: 'no-cache' });
          if (r && r.ok) { bytes += (await r.clone().arrayBuffer()).byteLength; await savedCache.put(absUrl, r.clone()).catch(() => {}); collect.add(absUrl); }
        } catch {}
      }
    }

    for (const rawUrl of urls) {
      bytes += await fetchBundle(rawUrl, {
        pageCache: savedCache, assetCache: savedCache, excludeAssets, force, collect,
        onOne: (u, ok, skipped) => {
          done++;
          if (!silent) reply({ type: 'SAVE_PROGRESS', done, total, url: u, ok, skipped });
        }
      });
    }
    reply({ type: 'SAVE_DONE', total, bytes, assets: [...collect] });
    return;
  }

  if (data.type === 'REMOVE_OFFLINE') {
    const urls = Array.isArray(data.urls) ? data.urls : [];
    const savedCache = await caches.open(SAVED_CACHE);
    let removed = 0;
    await Promise.all(urls.map(async (rawUrl) => {
      try {
        const absUrl = new URL(rawUrl, self.location.origin).toString();
        const ok = await savedCache.delete(absUrl);
        if (ok) removed++;
      } catch {}
    }));
    reply({ type: 'REMOVE_DONE', removed });
    return;
  }

  if (data.type === 'IS_SAVED_BATCH') {
    const urls = Array.isArray(data.urls) ? data.urls : [];
    const savedCache = await caches.open(SAVED_CACHE);
    const results = await Promise.all(urls.map(async (rawUrl) => {
      let absUrl;
      try { absUrl = new URL(rawUrl, self.location.origin).toString(); }
      catch { return { url: rawUrl, cached: false }; }
      const m = await savedCache.match(absUrl);
      return { url: rawUrl, cached: !!m };
    }));
    reply({ type: 'IS_SAVED_BATCH_RESULT', results, cached: results.filter((r) => r.cached).length, total: urls.length });
    return;
  }

  // 列出书架里所有已保存的「页面」（供前端自愈离线索引：整栏 / 分组 / 任何途径存进
  // 书架、但还没记进 localStorage 账本的项，据此补进「离线内容库」）。
  // 只挑 text/html 的条目（页面），跳过 js/css/图片等资源；元数据从缓存的 HTML 里解析。
  if (data.type === 'LIST_SAVED') {
    const savedCache = await caches.open(SAVED_CACHE);
    const keys = await savedCache.keys();
    const pages = [];
    for (const req of keys) {
      const res = await savedCache.match(req);
      if (!res) continue;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('text/html')) continue;
      let text = '';
      try { text = await res.clone().text(); } catch {}
      const grab = (re) => { const m = text.match(re); return m ? m[1] : null; };
      let title = grab(/<meta\s+name=["']zircon-title["']\s+content=["']([^"']*)["']/i);
      if (!title) title = grab(/<title>([^<]*)<\/title>/i);
      let size = 0;
      const len = res.headers.get('content-length');
      if (len && !isNaN(+len)) size = +len;
      else { try { size = (await res.clone().arrayBuffer()).byteLength; } catch {} }
      pages.push({
        url: req.url,
        title: title || req.url,
        category: grab(/<meta\s+name=["']zircon-category["']\s+content=["']([^"']*)["']/i) || '',
        version: grab(/<meta\s+name=["']zircon-page-version["']\s+content=["']([^"']*)["']/i),
        savedAt: res.headers.get('date') || null,
        size: size
      });
    }
    reply({ type: 'LIST_SAVED_RESULT', pages });
    return;
  }

  if (data.type === 'GET_SAVED_INFO') {
    const url = data.url;
    let absUrl;
    try { absUrl = new URL(url, self.location.origin).toString(); }
    catch { reply({ type: 'SAVED_INFO', url, cached: false }); return; }
    const savedCache = await caches.open(SAVED_CACHE);
    const res = await savedCache.match(absUrl);
    if (!res) { reply({ type: 'SAVED_INFO', url: absUrl, cached: false }); return; }
    let cachedVersion = null;
    try {
      const text = await res.clone().text();
      const m = text.match(/<meta\s+name=["']zircon-page-version["']\s+content=["']([^"']+)["']/i);
      if (m) cachedVersion = m[1];
    } catch {}
    reply({ type: 'SAVED_INFO', url: absUrl, cached: true, cachedVersion, cachedAt: res.headers.get('date') || null });
    return;
  }

  if (data.type === 'CLEAR_SAVED') {
    await caches.delete(SAVED_CACHE);
    reply({ type: 'CLEAR_SAVED_DONE' });
    return;
  }

  if (data.type === 'CLEAR_AMBIENT') {
    await Promise.all([caches.delete(PAGE_CACHE), caches.delete(ASSET_CACHE)]);
    reply({ type: 'CLEAR_AMBIENT_DONE' });
    return;
  }

  if (data.type === 'GET_CACHE_STATS') {
    const [savedS, pageS, assetS] = await Promise.all([
      sumCacheBytes(SAVED_CACHE), sumCacheBytes(PAGE_CACHE), sumCacheBytes(ASSET_CACHE)
    ]);
    reply({
      type: 'CACHE_STATS',
      saved: savedS,
      ambient: { items: pageS.items + assetS.items, bytes: pageS.bytes + assetS.bytes }
    });
    return;
  }

  // ─────────── 旧接口：迁移期兼容 ───────────
  // PREFETCH_URLS = 老版显式下载按钮 → 写进书架（不是有界临时层）。
  if (data.type === 'PREFETCH_URLS') {
    const urls = Array.isArray(data.urls) ? data.urls : [];
    const extraAssets = Array.isArray(data.assets) ? data.assets : [];
    const silent = !!data.silent;
    const force = !!data.force;
    let excludeAssets = null;
    if (typeof data.excludeAssets === 'string' && data.excludeAssets) {
      try { excludeAssets = new RegExp(data.excludeAssets); } catch {}
    }
    const total = urls.length;
    let done = 0;
    const savedCache = await caches.open(SAVED_CACHE);
    if (extraAssets.length) {
      await Promise.all(extraAssets.map(async (rawUrl) => {
        try {
          const absUrl = new URL(rawUrl, self.location.origin).toString();
          if (new URL(absUrl).origin !== self.location.origin) return;
          if (!force) { const ex = await savedCache.match(absUrl); if (ex) return; }
          const r = await fetch(absUrl, { cache: 'no-cache' });
          if (r && r.ok) await savedCache.put(absUrl, r.clone()).catch(() => {});
        } catch {}
      }));
    }
    for (const rawUrl of urls) {
      await fetchBundle(rawUrl, {
        pageCache: savedCache, assetCache: savedCache, excludeAssets, force,
        onOne: (u, ok, skipped) => {
          done++;
          if (!silent) reply({ type: 'PREFETCH_PROGRESS', done, total, url: u, ok, skipped });
        }
      });
    }
    reply({ type: 'PREFETCH_DONE', total });
    return;
  }

  if (data.type === 'IS_CACHED') {
    const url = data.url;
    let absUrl;
    try { absUrl = new URL(url, self.location.origin).toString(); }
    catch { reply({ type: 'IS_CACHED_RESULT', url, cached: false }); return; }
    const m = await caches.match(absUrl);
    reply({ type: 'IS_CACHED_RESULT', url: absUrl, cached: !!m });
    return;
  }

  if (data.type === 'GET_CACHE_INFO') {
    const url = data.url;
    let absUrl;
    try { absUrl = new URL(url, self.location.origin).toString(); }
    catch { reply({ type: 'CACHE_INFO', url, cached: false }); return; }
    let res = await (await caches.open(SAVED_CACHE)).match(absUrl);
    if (!res) res = await (await caches.open(PAGE_CACHE)).match(absUrl);
    if (!res) { reply({ type: 'CACHE_INFO', url: absUrl, cached: false }); return; }
    let cachedVersion = null;
    try {
      const text = await res.clone().text();
      const m = text.match(/<meta\s+name=["']zircon-page-version["']\s+content=["']([^"']+)["']/i);
      if (m) cachedVersion = m[1];
    } catch {}
    reply({ type: 'CACHE_INFO', url: absUrl, cached: true, cachedVersion, cachedAt: res.headers.get('date') || null });
    return;
  }

  if (data.type === 'IS_CACHED_BATCH') {
    const urls = Array.isArray(data.urls) ? data.urls : [];
    const pageCache = await caches.open(PAGE_CACHE);
    const savedCache = await caches.open(SAVED_CACHE);
    const results = await Promise.all(urls.map(async (rawUrl) => {
      let absUrl;
      try { absUrl = new URL(rawUrl, self.location.origin).toString(); }
      catch { return { url: rawUrl, cached: false }; }
      const m = (await savedCache.match(absUrl)) || (await pageCache.match(absUrl));
      return { url: rawUrl, cached: !!m };
    }));
    reply({ type: 'IS_CACHED_BATCH_RESULT', results, cached: results.filter((r) => r.cached).length, total: urls.length });
    return;
  }

  if (data.type === 'CLEAR_CACHE') {
    const names = await caches.keys();
    await Promise.all(
      names.filter((n) => n.startsWith('ruizhou03-') || n.startsWith('zirconeey-'))
           .map((n) => caches.delete(n))
    );
    reply({ type: 'CLEAR_CACHE_DONE' });
  }
});
