/* 拱猪复盘的网络前向（WebAssembly SIMD），和 gongzhu-ai.js 的 v2Eval 同一套算法，只是快四五倍。
 * 编译：clang --target=wasm32 -O3 -msimd128 -ffast-math -fno-builtin -mbulk-memory -nostdlib -Wl,--no-entry -Wl,--strip-all -o net.wasm gongzhu-review-net.c
 * 内存（一格 4 字节）：mem() 起依次放 emb[816×H1] b0[H1] 然后每层 WT[in×on] b[on]，再往后是 F（特征编号，int32）和 Q（结果） */
typedef float v4 __attribute__((vector_size(16)));
extern unsigned char __heap_base;
static int S[8], L; static float *emb, *b0, *WT[6], *B[6], *Q, base[1024], buf[2][1024]; static int *F, on_[1024];
#define X(n) __attribute__((export_name(n)))
X("mem") int mem(void) { return ((int)&__heap_base + 63) & ~63; }
X("size") void size(int l, int n) { S[l] = n; L = l; }   /* 各层大小，按顺序报 */
X("init") int init(void) {                              /* 返回 F 的地址；F 后面 2048 格是 Q */
  float *p = (float *)mem();
  emb = p; p += S[0] * S[1]; b0 = p; p += S[1];
  for (int l = 1; l < L; l++) { WT[l] = p; p += S[l] * S[l + 1]; B[l] = p; p += S[l + 1]; }
  F = (int *)p; Q = p + 2048;
  return (int)F;
}
static void add(float *restrict y, const float *restrict x, int n) { for (int i = 0; i < n; i++) y[i] += x[i]; }
static void add4(float *restrict y, const float *restrict a, const float *restrict b, const float *restrict c, const float *restrict d, int n) { for (int i = 0; i < n; i++) y[i] += a[i] + b[i] + c[i] + d[i]; }
static void axpy(float *restrict y, const float *restrict x, float a, int n) { for (int i = 0; i < n; i++) y[i] += a * x[i]; }
static void axpy4(float *restrict y, const float *restrict w, const int *k, const float *a, int n) {   /* 四行一起加：少搬三次 y */
  const float *restrict p = w + k[0] * n, *restrict q = w + k[1] * n, *restrict r = w + k[2] * n, *restrict s = w + k[3] * n;
  const float A = a[k[0]], C = a[k[1]], D = a[k[2]], E = a[k[3]];
  for (int i = 0; i < n; i++) y[i] += A * p[i] + C * q[i] + D * r[i] + E * s[i];
}
static const int *sum(float *y, const int *f, int n, int H) {
  for (; n >= 4; n -= 4, f += 4) add4(y, emb + f[0] * H, emb + f[1] * H, emb + f[2] * H, emb + f[3] * H, H);
  while (n--) add(y, emb + *f++ * H, H);
  return f;
}
/* F = [局面特征个数, 编号…, 第 1 张牌的特征个数, 编号…, …]，结果写进 Q */
X("run") void run(int na) {
  const int H = S[1]; const int *f = F; int n = *f++;
  for (int j = 0; j < H; j++) base[j] = b0[j];
  f = sum(base, f, n, H);
  for (int i = 0; i < na; i++) {
    float *a = buf[0];
    for (int j = 0; j < H; j++) a[j] = base[j];
    n = *f++; f = sum(a, f, n, H);
    for (int l = 1; l < L; l++) {
      const int in = S[l], on = S[l + 1]; float *z = buf[l & 1];
      for (int j = 0; j < on; j++) z[j] = B[l][j];
      int m = 0, k = 0;
      for (int j = 0; j < in; j++) { on_[m] = j; m += a[j] > 0; }   /* ReLU 后不为零的那些 */
      for (; k + 4 <= m; k += 4) axpy4(z, WT[l], on_ + k, a, on);
      for (; k < m; k++) axpy(z, WT[l] + on_[k] * on, a[on_[k]], on);
      a = z;
    }
    Q[i] = a[0];
  }
}
