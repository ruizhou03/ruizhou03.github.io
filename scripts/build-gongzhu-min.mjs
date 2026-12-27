#!/usr/bin/env node
/* 拱猪线上用的合并压缩版（2026-12-13，国内首开太慢：源码里大量中文注释，近 400KB 压缩传输）。
 *
 * 照 toolbox/gongzhu/index.html 里 <script type="text/gz-src"> 那份清单的顺序，每个文件单独用 terser 压缩
 * （只去注释、空白、改局部变量名；不跨文件合并作用域，各文件顶层的东西照旧），再首尾相接写成
 *   assets/js/games/min/gongzhu.min.js
 * 并把清单记进 _data/gongzhu_min.json（页面据此判断压缩版是不是照现在这份清单做的，不是就退回源文件）。
 *
 * **改了清单里任何一个文件都要重跑**：node scripts/build-gongzhu-min.mjs
 * terser 版本钉死（和掼蛋的 guandan.min.js 一样，见 .github/workflows/pages-build-check.yml），同样输入永远同样输出，
 * CI 会重跑一遍核对，没重跑就报红。
 * 推上 main 后 .github/workflows/gongzhu-min.yml 会自动重跑并提交，本机忘了跑也会被补上。
 * 本机预览不受影响：只有线上（?gzfast=0 除外）或 ?gzmin=1 才用压缩版。 */
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TERSER = 'terser@5.43.1';
const html = readFileSync(path.join(ROOT, 'toolbox/gongzhu/index.html'), 'utf8');
const list = [...html.matchAll(/<script type="text\/gz-src" src="([^"?]+)/g)].map((m) => m[1]);
if (!list.length) throw new Error('index.html 里没找到 text/gz-src 清单');

const tmp = mkdtempSync(path.join(tmpdir(), 'gzmin-'));
const parts = [];
/* 几个文件同时压（2026-12-27 刁钻测试第三十二轮）：一个个压要二十多秒，加上取代码要四十来秒，和 Pages 发布差不多快，
 * 五次里有一次压缩版没赶上、单独下载的那些新文件先上了线，新旧混着用一分来钟，签到、商店可能打不开。快一半就几乎总能赶在前面。
 * 先单独跑一次，让 npx 把 terser 装好，免得几个一起抢着装 */
execFileSync('npx', ['--yes', TERSER, '--version'], { stdio: 'ignore' });
const run = promisify(execFile), todo = [...list.keys()];
await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
  for (let i = todo.shift(); i !== undefined; i = todo.shift()) {
    const out = path.join(tmp, i + '-' + path.basename(list[i]));
    await run('npx', ['--yes', TERSER, path.join(ROOT, list[i]), '--compress', '--mangle', '--comments', 'false', '-o', out]);
    parts[i] = '/* ' + list[i] + ' */\n' + readFileSync(out, 'utf8').trim();
  }
}));
rmSync(tmp, { recursive: true, force: true });

const body = '/* 拱猪合并压缩版：scripts/build-gongzhu-min.mjs 照 toolbox/gongzhu/index.html 的清单生成（推上 main 后 GitHub Actions 自动重做），别手改 */\n' + parts.join('\n;\n') + '\n';
mkdirSync(path.join(ROOT, 'assets/js/games/min'), { recursive: true });
writeFileSync(path.join(ROOT, 'assets/js/games/min/gongzhu.min.js'), body);
writeFileSync(path.join(ROOT, '_data/gongzhu_min.json'), JSON.stringify({ list: list.join(',') }) + '\n');
console.log('✓ ' + list.length + ' 个文件 → assets/js/games/min/gongzhu.min.js（' + Math.round(body.length / 1024) + ' KB）');
