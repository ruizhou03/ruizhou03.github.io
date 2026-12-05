'use strict';
/* 网络打分加速（结果和 brain.score 一样，只是算法不同）：
 * 第一层按输入的非零位累加列（输入很稀疏），第二层起跳过 ReLU 为 0 的单元；再按输入向量做一个小缓存（同一步里 guard 会反复打同一个分）。 */
const b64 = (s) => { const B = Buffer.from(s, 'base64'); return new Int8Array(B.buffer, B.byteOffset, B.length); };
function speedUp(brain) {
  if (!brain || !brain._L || brain._fast) return brain;
  const orig = brain.score;
  const S = brain._S;
  const layers = brain._L.map((l, i) => {
    const I = S[i], O = S[i + 1], q = b64(l.q);
    const wc = new Float64Array(I * O);   // 列优先：wc[k * O + j]
    for (let j = 0; j < O; j++) for (let k = 0; k < I; k++) wc[k * O + j] = q[j * I + k] * l.s[j];
    return { wc, b: Float64Array.from(l.b), I, O };
  });
  const bufs = layers.map((L) => new Float64Array(L.O)), f32 = layers.map((L) => new Float32Array(L.O));   // 每层结果按原版一样存成 float32
  const cache = new Map();
  function score(x) {
    let key = '';
    for (let k = 0; k < x.length; k++) if (x[k] !== 0) key += k + ':' + x[k] + ',';
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    let a = x, aLen = x.length;
    for (let l = 0; l < layers.length; l++) {
      const { wc, b, O } = layers[l], out = bufs[l];
      for (let j = 0; j < O; j++) out[j] = b[j];
      for (let k = 0; k < aLen; k++) { const ak = a[k]; if (ak === 0) continue; const r = k * O; for (let j = 0; j < O; j++) out[j] += wc[r + j] * ak; }
      const o32 = f32[l];
      for (let j = 0; j < O; j++) o32[j] = l < layers.length - 1 && out[j] < 0 ? 0 : out[j];
      a = o32; aLen = O;
    }
    const v = a[0];
    if (cache.size > 20000) cache.clear();   // 2026-12-05：原来 20 万条，5 个 brain 一个进程能涨到几 GB，7 个进程一起把 16GB 内存挤爆、全在换页（实测每进程只剩单跑的 1/5 速度）
    cache.set(key, v);
    return v;
  }
  brain.score = score; brain._fast = true; brain._orig = orig;
  return brain;
}
module.exports = { speedUp };
