#!/usr/bin/env node
/* 生成 _data/game_versions.json —— 给每个 toolbox 工具/游戏页算一个「内容版本号」。
 *
 * 版本号 = sha1( 源码 HTML 本身  +  它引用的每个同源 /assets/ 文件的内容 ) 前 12 位。
 * 只有游戏自己的代码真的改了，版本号才变；每次部署（site.time 变）不会误报。
 * 前端拿 /offline-versions.json 里这个号跟「用户保存时记下的号」比对，判断有没有新版。
 *
 * 为什么只处理 toolbox：游戏页的 permalink 和 <script/link> 资源引用都明写在源码里，
 * 不用跑 Jekyll、不用猜网址。文章的版本走 front-matter 的 updated|date，由 Jekyll 直接渲染，
 * 不经过这个脚本。
 *
 * 同时生成 _data/game_assets.json（2026-12-22）：页面里放了 id="zircon-assets" 的游戏（现在是拱猪），列出它要用的每个文件和内容指纹。
 *   sw.js 靠它认出「这个文件跟上一版一模一样」，直接用手机里存的，只下真改过的；也靠它把整套游戏存齐，断网能玩。
 *   为什么不用服务器给的 ETag：GitHub Pages 的 ETag 是「部署时间 + 文件大小」，每次部署全站都变，内容没改也认不出来。
 *   清单 a = 玩的时候一定要用的；o = 用到过才存（1.5MB 的高手权重、压缩版顶替掉的源文件）：页面里标了 data-used 的、type="text/gz-src" 的。
 *
 * 用法：node scripts/offline/gen-game-versions.js   （改了游戏代码、部署前跑一次；推上 main 后 gongzhu-min.yml 也会自动补跑）
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const TOOLBOX = path.join(ROOT, 'toolbox');

function sha1(buf) { return crypto.createHash('sha1').update(buf).digest('hex'); }

// 从一段 HTML 源码里抽出同源 /assets/ 资源路径（去掉 ?query）
function extractLocalAssets(html) {
  const out = new Set();
  const re = /(?:src|href)\s*=\s*["'](\/assets\/[^"'?#]+)/gi;
  let m;
  while ((m = re.exec(html))) out.add(m[1]);
  return [...out];
}

// 读 front-matter 里的 permalink
function readPermalink(html) {
  const fm = html.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!fm) return null;
  const m = fm[1].match(/^\s*permalink:\s*["']?([^"'\n]+?)["']?\s*$/m);
  return m ? m[1].trim() : null;
}

function walkHtml(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) out.push(...walkHtml(p));
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

/* 一个游戏页要用的全部文件 → 内容指纹。键是网址：页面自己带固定 ?v= 的（字体、图标）连问号一起记；
 * ?v= 是部署号的（{{ site.time }} / GZ_BUILD）只记路径。外框（_layouts/default.html）引的那几份也算上 */
const LAYOUT = fs.readFileSync(path.join(ROOT, '_layouts', 'default.html'), 'utf8');
const EXT = 'js|css|woff2|svg|png|webp|jpg|mp3';
function assetMap(html) {
  const a = {}, o = {}, used = new Set(), must = new Set();
  const add = (to, rel, q) => {
    const abs = path.join(ROOT, rel.replace(/^\//, ''));
    if (fs.existsSync(abs)) to[rel + (q || '')] = sha1(fs.readFileSync(abs)).slice(0, 12);
  };
  for (const tag of html.match(/<(?:script|link)\b[^>]*>/g) || []) {
    const m = tag.match(/(?:src|href)\s*=\s*["'](\/assets\/[^"'?#]+)/);
    if (m) (/type="text\/gz-src"/.test(tag) || /\bdata-used\b/.test(tag) ? used : must).add(m[1]);
  }
  must.forEach((x) => used.delete(x));   // 源文件清单里的、后台线程也要单独用的（gongzhu-ai.js 等）：算一定要用
  const body = html.replace(/^---\s*\n[\s\S]*?\n---/, '').replace(/<!--[\s\S]*?-->/g, '');
  const re = new RegExp('["\'(](\\/assets\\/[\\w./-]+\\.(?:' + EXT + '))(\\?v=\\w+)?', 'g');
  let m;
  while ((m = re.exec(body))) add(used.has(m[1]) ? o : a, m[1], m[2]);
  const shell = LAYOUT.replace(/\{%-?\s*unless page\.minimal_app_shell\s*-?%\}[\s\S]*?\{%-?\s*endunless\s*-?%\}/g, '');
  const re2 = new RegExp("(?:src|href)=\"\\{\\{ '(\\/assets\\/[\\w./-]+\\.(?:js|css))' \\| relative_url \\}\\}", 'g');
  while ((m = re2.exec(shell))) add(a, m[1]);
  add(a, '/assets/icons/zircon-ui.svg');   // 界面图标，由 zircon-icons.js 引
  const sort = (x) => Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]]));
  return { a: sort(a), o: sort(o) };
}

const versions = {}, assetMaps = {};
let pages = 0, missing = 0;

for (const file of walkHtml(TOOLBOX)) {
  const html = fs.readFileSync(file, 'utf8');
  const permalink = readPermalink(html);
  if (!permalink) continue;               // 没 permalink 的（partial 等）跳过
  pages++;

  const h = crypto.createHash('sha1');
  // 源码 HTML 去掉每次部署都变的 ?v=... 版本戳，保证同内容不部署不变号
  h.update(html.replace(/\?v=\{\{[^}]*\}\}/g, '').replace(/\?v=\d+/g, ''));

  const assets = extractLocalAssets(html).sort();
  for (const rel of assets) {
    const abs = path.join(ROOT, rel.replace(/^\//, ''));
    if (fs.existsSync(abs)) h.update(rel).update(fs.readFileSync(abs));
    else missing++;                       // 引用了不存在的本地资源（可能是构建期生成/笔误）
  }
  versions[permalink] = h.digest('hex').slice(0, 12);
  if (/id="zircon-assets"/.test(html)) assetMaps[permalink] = assetMap(html);
}

const outPath = path.join(ROOT, '_data', 'game_versions.json');
fs.writeFileSync(outPath, JSON.stringify(versions, null, 0) + '\n');
fs.writeFileSync(path.join(ROOT, '_data', 'game_assets.json'), JSON.stringify(assetMaps, null, 1) + '\n');
console.log(`game_versions: ${pages} 页 → ${outPath}` + (missing ? ` （${missing} 个资源引用未在本地找到，已跳过）` : ''));
