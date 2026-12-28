/* 拱猪 · 声音（window.GongzhuAudio）
 * 两条轨道，各自开关、记在本机：
 *   音效：全部 Web Audio 现场合成（发牌、落牌、收牌、放牌、翻分、明牌、猪哼、羊叫、变压器、烟花、对撞……），没有素材文件；
 *   音乐：一支固定的原创小曲（十六小节、主题反复出现、首尾相接无缝循环），三遍一轮琵琶 / 笛子 / 古筝轮流奏主旋律，
 *         默认开（第一次点按页面后响起），声音按钮里可以关。
 * 特效响的时候音乐自动压低。浏览器要先有一次点按才能出声：第一次点按时才建 AudioContext（iPhone 的坑见文末 unlock）。
 * 每个音效都是 SFX[name](audio, t, dest)：音频上下文、开始时刻（秒）、接到哪——正式播放接音效总线，
 * 自测时可以接进 OfflineAudioContext 渲染出来量响度。 */
(function () {
  'use strict';
  const KEY = 'gongzhu.audio.v1';
  const hasDom = typeof document !== 'undefined';
  const prefs = (() => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { /* 无痕模式 */ }
    return { sfx: !s || s.sfx !== false, music: !s || s.music !== false };
  })();
  function savePrefs() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (_) { /* 不存也能用 */ } }

  const MUSIC_LEVEL = 0.18;
  let ctx = null;
  let bus = null;
  /* 接电话、切出去、别的 App 抢了声音以后，iPhone 上会碰到（2026-12-27 刁钻测试第五十二轮，照百变小咪）：
   *   状态变成 interrupted（不是 suspended）：凡是没在响的一律 resume；整个被关掉（closed）的重建一个；
   *   状态还写着 running，声音的钟却不走了（iOS 17 起的老毛病，WebKit 263627 / 276687）：停一下再开，还不走就重建。
   * 切到后台先自己停下，回来再开，多半就碰不到上面这一种。dormant：从浏览器缓存里复活的页面，等人点一下才出声（侧滑返回滑到一半时别响） */
  let dormant = false;
  const away = () => dormant || (hasDom && document.hidden);
  const wake = () => (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !away() ? ctx.resume() : Promise.reject());
  function drop() {
    if (music) { clearInterval(music.timer); music = null; }
    const old = ctx;
    ctx = null; bus = null; echo = null; clk = null;
    try { if (old && old.state !== 'closed') old.close().catch(() => {}); } catch (_) { /* */ }
  }
  let clk = null, kicked = 0;   // 上次看到声音的钟走到哪、什么时候看的；kicked：停一下再开以后还没见它走过
  function ticking() {
    if (!ctx || ctx.state !== 'running' || away()) { clk = null; return; }
    const now = performance.now(), t = ctx.currentTime;
    if (!clk || t !== clk.t) { if (clk) kicked = 0; clk = { t, at: now }; return; }
    if (now - clk.at < 700) return;
    clk = null;
    if (kicked++) { kicked = 0; drop(); return; }   // 下一次点按时重建（没点过的声音 iPhone 不让出）
    const a = ctx;
    setTimeout(ticking, 200); setTimeout(ticking, 1000);   // 叫了以后看它走没走
    try { a.suspend().then(() => a.resume()).catch(() => {}); } catch (_) { /* */ }
  }
  function ensure() {
    if (ctx && ctx.state === 'closed') drop();
    if (ctx) { wake().catch(() => {}); return ctx; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return null; }
    // 总线后面压一个限幅器：几朵烟花叠在一起也不会爆音
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    const make = (v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(comp); return g; };
    bus = { sfx: make(0.75), music: make(MUSIC_LEVEL), comp };
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* ───── 积木 ───── */
  const noiseCache = new WeakMap();
  function noise(a) {
    let b = noiseCache.get(a);
    if (b) return b;
    const n = Math.floor(a.sampleRate * 1.5);
    b = a.createBuffer(1, n, a.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(a, b);
    return b;
  }
  // 一段滤波噪声：纸牌「啪」、风声、烟、爆炸都由它拼出来。to = 滤波频率滑到哪
  function nz(a, dest, t, o) {
    const src = a.createBufferSource();
    src.buffer = noise(a);
    const f = a.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 2000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    f.Q.value = o.q == null ? 1 : o.q;
    const g = a.createGain();
    g.gain.value = 0.0001;   // 增益默认是 1：起点落在两个采样之间时会先漏出一个满音量的采样，「啪」一下
    const atk = o.attack || 0.002;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.8); src.stop(t + o.dur + 0.05);
  }
  // 一个音：可以滑音（to）、可以颤音（vib = [速度 Hz, 深度 Hz]）
  function tone(a, dest, t, o) {
    const osc = a.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || o.dur));
    if (o.vib) {
      const lfo = a.createOscillator(), depth = a.createGain();
      lfo.frequency.value = o.vib[0]; depth.gain.value = o.vib[1];
      lfo.connect(depth); depth.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + o.dur + 0.05);
    }
    const g = a.createGain();
    const atk = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain, t + atk);
    if (o.hold) g.gain.setValueAtTime(o.gain, t + atk + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    let out = g;
    if (o.lp) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.lpq || 0.7; g.connect(f); out = f; }
    osc.connect(g); out.connect(dest);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }
  // 拨弦（音乐和几处音效共用）：三角波 + 一点倍频泛音，过一个慢慢合上的低通——像琵琶 / 柳琴那样「叮」一下
  function pluck(a, dest, t, freq, gain, len) {
    const L = len || 1.6;
    const osc = a.createOscillator(); osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, t);
    const over = a.createOscillator(); over.type = 'sine'; over.frequency.setValueAtTime(freq * 2.005, t);
    const og = a.createGain(); og.gain.value = 0.3;
    const f = a.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(9000, freq * 7), t); f.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.3), t + L * 0.7);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + L);
    osc.connect(f); over.connect(og); og.connect(f); f.connect(g); g.connect(dest);
    osc.start(t); over.start(t); osc.stop(t + L + 0.05); over.stop(t + L + 0.05);
  }
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // 几种现成的声响（gongzhu-emx.js 那几样互动用）：吸溜一口、出 / 入水、弹簧、元宝碰一下
  function slurp(a, d, t, dur, f0, f1) {
    nz(a, d, t, { dur, gain: 0.13, freq: f0, to: f1, q: 5, attack: 0.03 });
    for (let i = 0; i < 4; i++) tone(a, d, t + dur * (0.3 + i * 0.18), { freq: f0 * 0.5 + Math.random() * 120, to: f0 * 0.8 + Math.random() * 160, dur: 0.045, gain: 0.04 });
  }
  function plop(a, d, t, gain) {
    nz(a, d, t, { dur: 0.24, gain, type: 'lowpass', freq: 2600, to: 600, q: 0.8 });
    tone(a, d, t + 0.02, { freq: 380, to: 820, dur: 0.08, gain: gain * 0.5, glide: 0.06 });
  }
  function knock(a, d, t, gain, f) {   // 木头「嗒」一声（滑板轮子）
    tone(a, d, t, { freq: f || 420, to: (f || 420) * 0.55, dur: 0.07, gain, type: 'triangle', glide: 0.05 }); nz(a, d, t, { dur: 0.04, gain: gain * 0.8, freq: 2200, q: 1 });
  }
  function boing(a, d, t, gain) {   // 皮筋弹回来，越弹越小
    [0, 0.13, 0.25, 0.36].forEach((dt, i) => tone(a, d, t + dt, { freq: 170 + i * 14, to: 340 - i * 26, dur: 0.13, gain: gain / (1 + i * 0.7), type: 'triangle', glide: 0.07, lp: 1500 }));
  }
  function clink(a, d, t, gain, i) {
    [[2093, 0.22], [3140, 0.16], [4710, 0.09]].forEach(([f, du], j) => tone(a, d, t, { freq: f * (1 + (i % 3) * 0.06), dur: du, gain: gain / (1 + j) }));
  }

  /* 猪币的声音（2026-12-28 用户从三版里选的「小铃铛」）：加猪币一枚比一枚高、最后一枚收在一个亮和弦上；扣猪币往下走，轻一点、闷一点。
   * 音高都取自背景音乐那套五声音阶，不随机（以前每枚随机 2350–2850Hz，又尖又不成调）。m = 音高（midi），g = 轻重，len = 多长，lp = 闷到多少赫兹 */
  const CUP5 = [76, 79, 81, 84, 91], CUP8 = [74, 76, 79, 81, 84, 86, 88, 91], CDOWN = [84, 81, 79, 76, 72], CPAY = [91, 88, 86, 84, 81, 79, 76, 74];
  function bell(a, d, t, m, g, len, lp) {
    const v = 0.07 * g * (0.93 + Math.random() * 0.14), f = midi(m);
    [[1, 1, 1], [2, 0.2, 0.55], [4.02, 0.06, 0.25]].forEach(([k, w, l]) => tone(a, d, t, { freq: f * k, dur: len * l, gain: v * w, attack: 0.004, lp }));
    nz(a, d, t, { dur: 0.012, gain: 0.05 * g, freq: 3200, q: 0.8, attack: 0.001 });
  }

  /* ───── 音效 ───── */
  const SFX = {
    // 发牌：一串洗牌的沙沙声
    deal(a, t, d) {
      for (let i = 0; i < 16; i++) nz(a, d, t + i * 0.042 + Math.random() * 0.012, { dur: 0.03, gain: 0.12 + Math.random() * 0.06, freq: 3000 + Math.random() * 1600, q: 1.1 });
    },
    // 落牌：纸面一「啪」+ 桌面低低一「嗒」，每次略有不同
    play(a, t, d) {
      nz(a, d, t, { dur: 0.05 + Math.random() * 0.02, gain: 0.42, freq: 2100 + Math.random() * 900, q: 0.8 });
      tone(a, d, t, { freq: 160, to: 92, dur: 0.08, gain: 0.32 });
    },
    // 点选一张牌：很轻的一「嗒」
    pick(a, t, d) { nz(a, d, t, { dur: 0.025, gain: 0.12, freq: 3800, q: 1.4 }); },
    // 不能出：闷闷一声
    nope(a, t, d) { tone(a, d, t, { freq: 230, to: 170, dur: 0.13, gain: 0.12, type: 'triangle' }); },
    // 轮到我：两个轻音
    turn(a, t, d) {
      pluck(a, d, t, midi(76), 0.12, 0.6);
      pluck(a, d, t + 0.1, midi(79), 0.11, 0.8);
    },
    // 倒计时最后几秒：木鱼「笃」
    tick(a, t, d) { tone(a, d, t, { freq: 1150, to: 900, dur: 0.06, gain: 0.1, type: 'triangle' }); },
    // 明牌：一枚印章按下去
    stamp(a, t, d) {
      tone(a, d, t, { freq: 120, to: 60, dur: 0.16, gain: 0.4 });
      nz(a, d, t, { dur: 0.07, gain: 0.25, type: 'lowpass', freq: 900, q: 0.6 });
      nz(a, d, t + 0.01, { dur: 0.05, gain: 0.08, freq: 3200, q: 1.2 });
    },
    // 收牌：四张牌一拢（纸面擦过）→ 呼地钻进头像
    sweep(a, t, d, ms) {
      const T = (ms || 900) / 1000;
      nz(a, d, t, { dur: 0.09, gain: 0.12, freq: 2600, q: 0.9 });
      nz(a, d, t + T * 0.36, { dur: T * 0.5, gain: 0.2, freq: 700, to: 2600, q: 1.6, attack: T * 0.3 });
    },
    // 头像「咽」一下：卡通的「咕」
    gulp(a, t, d) {
      tone(a, d, t, { freq: 420, to: 150, dur: 0.14, gain: 0.16, type: 'sine', glide: 0.1 });
      tone(a, d, t + 0.02, { freq: 840, to: 300, dur: 0.08, gain: 0.04, type: 'triangle' });
    },
    // 分牌插进吃牌区：轻轻一「嗒」
    tuck(a, t, d) {
      nz(a, d, t, { dur: 0.04, gain: 0.2, freq: 2600, q: 1 });
      tone(a, d, t, { freq: 240, to: 150, dur: 0.06, gain: 0.14 });
    },
    // 翻分：涨分往上一串、扣分往下一串
    up(a, t, d) { [72, 76, 79].forEach((m, i) => pluck(a, d, t + i * 0.07, midi(m), 0.09, 0.7)); },
    down(a, t, d) { [67, 64, 60].forEach((m, i) => pluck(a, d, t + i * 0.08, midi(m), 0.09, 0.7)); },
    // 猪：两声卡通「哼哼」——粗糙的锯齿波过共鸣峰，音高一抖一抖；外加鼻子喷气
    pig(a, t, d) {
      [0, 0.26].forEach((dt, i) => {
        const at = t + dt;
        const osc = a.createOscillator(); osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(i ? 150 : 132, at); osc.frequency.linearRampToValueAtTime(i ? 118 : 104, at + 0.2);
        const lfo = a.createOscillator(), dep = a.createGain();
        lfo.frequency.value = 34; dep.gain.value = 26; lfo.connect(dep); dep.connect(osc.frequency);
        const f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 620; f1.Q.value = 2.6;
        const f2 = a.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1350; f2.Q.value = 4;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.9, at + 0.02);
        g.gain.setValueAtTime(0.9, at + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
        const mix = a.createGain(); mix.gain.value = 0.55;
        osc.connect(f1); osc.connect(f2); f1.connect(g); f2.connect(g); g.connect(mix); mix.connect(d);
        osc.start(at); lfo.start(at); osc.stop(at + 0.26); lfo.stop(at + 0.26);
        nz(a, d, at, { dur: 0.12, gain: 0.08, freq: 900, q: 2 });
      });
      // 猪刨地两下
      [0.62, 0.78].forEach((dt) => nz(a, d, t + dt, { dur: 0.06, gain: 0.12, type: 'lowpass', freq: 600, q: 0.7 }));
    },
    // 羊：一声「咩——」（锯齿波 + 两个共鸣峰 + 一抖一抖的音量），然后蹦两下
    sheep(a, t, d) {
      const osc = a.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360, t); osc.frequency.linearRampToValueAtTime(390, t + 0.12); osc.frequency.linearRampToValueAtTime(330, t + 0.7);
      const trem = a.createOscillator(), tg = a.createGain();
      trem.frequency.value = 9; tg.gain.value = 0.45;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.05);
      g.gain.setValueAtTime(0.5, t + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      const am = a.createGain(); am.gain.value = 0.6;
      trem.connect(tg); tg.connect(am.gain);
      const f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 900; f1.Q.value = 3.5;
      const f2 = a.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2300; f2.Q.value = 6;
      const f2g = a.createGain(); f2g.gain.value = 0.6;
      osc.connect(f1); osc.connect(f2); f2.connect(f2g); f1.connect(am); f2g.connect(am); am.connect(g); g.connect(d);
      osc.start(t); trem.start(t); osc.stop(t + 0.8); trem.stop(t + 0.8);
      [0.72, 0.98].forEach((dt, i) => tone(a, d, t + dt, { freq: 330 + i * 60, to: 620 + i * 80, dur: 0.12, gain: 0.08, type: 'triangle', glide: 0.08 }));
    },
    // 变压器：金币「叮——叮」，带金属泛音
    doubler(a, t, d) {
      [[1568, 0], [2093, 0.13]].forEach(([f, dt]) => {
        [1, 2.76, 5.4].forEach((k, i) => tone(a, d, t + dt, { freq: f * k, dur: 0.9 - i * 0.25, gain: [0.12, 0.04, 0.02][i], type: i ? 'sine' : 'triangle' }));
      });
      for (let i = 0; i < 6; i++) tone(a, d, t + 0.25 + i * 0.05, { freq: 2600 + Math.random() * 1800, dur: 0.15, gain: 0.025 });
    },
    // 变压器 · 中性：同样两下「叮、叮」，两下一样高，不往上也不往下（见 gongzhu.js GZDSND）
    doublerFlat(a, t, d) {
      [0, 0.13].forEach((dt, j) => {
        [1, 2.76].forEach((k, i) => tone(a, d, t + dt, { freq: 1397 * k, dur: 0.6 - i * 0.25, gain: [0.145, 0.035][i] * (j ? 0.85 : 1), type: i ? 'sine' : 'triangle' }));
      });
    },
    // 变压器 · 坏事：「叮——咚」往下掉，第二下更沉、尾音再往下坠，底下垫一声低低的「嗡」
    doublerBad(a, t, d) {
      [[1319, 1319, 0, 0.5], [880, 784, 0.15, 0.95]].forEach(([f, to, dt, dur]) => {
        [1, 2.76].forEach((k, i) => tone(a, d, t + dt, { freq: f * k, to: to * k, dur: dur * (i ? 0.45 : 1), gain: i ? 0.022 : 0.15, type: i ? 'sine' : 'triangle', lp: 3600 }));
      });
      tone(a, d, t + 0.15, { freq: 262, to: 131, dur: 0.6, gain: 0.15, glide: 0.5, type: 'triangle' });
    },
    // 一枚猪币落进余额：[第几枚（从 0 数）, 一共几枚]
    coin(a, t, d, at) {
      const [i, n] = at || [4, 5], S = n > 5 ? CUP8 : CUP5;
      if (i < n - 1) { bell(a, d, t, S[Math.min(i, S.length - 2)], 0.62 + 0.25 * i / n, 0.3); return; }
      const m = S[S.length - 1];
      bell(a, d, t, m, 1, 0.95); bell(a, d, t + 0.012, m - 3, 0.42, 0.86); bell(a, d, t + 0.024, m - 7, 0.42, 0.86);
    },
    // 一枚猪币从余额飞走（输分、当猪）：[第几枚, 一共几枚]
    coinOut(a, t, d, at) {
      const [i, n] = at || [0, 5], last = i === n - 1;
      bell(a, d, t, CDOWN[Math.round(i * 4 / Math.max(1, n - 1))], last ? 0.8 : 0.66, last ? 0.48 : 0.24, 1700);
      if (last) tone(a, d, t, { freq: midi(60), dur: 0.2, gain: 0.07, type: 'triangle' });
    },
    // 付钱：猪币落进键里，k = 落了几成
    coinPay(a, t, d, k) { bell(a, d, t, CPAY[Math.min(7, Math.floor((k || 0) * 8))], 0.6, 0.22, 2600); },
    // 付完，键上打勾
    coinPaid(a, t, d) { bell(a, d, t, 79, 0.75, 0.39); bell(a, d, t + 0.085, 84, 0.95, 0.95); bell(a, d, t + 0.095, 76, 0.35, 0.76); },
    // 弹窗 / 宝箱打开、猪币马上要飞出来：轻轻两声引子，亮的留给猪币落下时（不发猪币的奖励照旧用 redeem）
    coinOpen(a, t, d) { bell(a, d, t, 72, 0.7, 0.66); bell(a, d, t + 0.09, 79, 0.7, 0.66); },
    // 兑换成功：一串往上的亮音 + 一把碎金
    redeem(a, t, d) {
      [72, 76, 79, 84].forEach((m, i) => pluck(a, d, t + i * 0.075, midi(m), 0.1, 1.1));
      for (let i = 0; i < 7; i++) tone(a, d, t + 0.3 + i * 0.045, { freq: 2600 + Math.random() * 1800, dur: 0.14, gain: 0.022 });
    },
    // 全红：大红心「怦、怦」
    heartbeat(a, t, d) {
      [0, 0.2].forEach((dt, i) => {
        tone(a, d, t + dt, { freq: 78, to: 52, dur: 0.22, gain: i ? 0.45 : 0.55 });
        nz(a, d, t + dt, { dur: 0.06, gain: 0.1, type: 'lowpass', freq: 300, q: 0.7 });
      });
    },
    // 大满贯：金冠落下——一记低鼓 + 五声音阶往上一串、再一个和弦
    slam(a, t, d) {
      tone(a, d, t, { freq: 98, to: 55, dur: 0.5, gain: 0.5 });
      nz(a, d, t, { dur: 0.3, gain: 0.2, type: 'lowpass', freq: 700, q: 0.6 });
      [60, 62, 64, 67, 69, 72, 76, 79].forEach((m, i) => pluck(a, d, t + 0.12 + i * 0.06, midi(m), 0.11, 0.9));
      [72, 76, 79, 84].forEach((m) => pluck(a, d, t + 0.7, midi(m), 0.09, 2.2));
    },
    // 烟花：「嘭」一下，再细碎地噼啪；size 0..1 跟粒子数走
    pop(a, t, d, size) {
      const k = Math.max(0.3, Math.min(1, size == null ? 0.6 : size));
      nz(a, d, t, { dur: 0.09, gain: 0.32 * k, type: 'highpass', freq: 900, q: 0.7 });
      tone(a, d, t, { freq: 520, to: 140, dur: 0.12, gain: 0.18 * k, glide: 0.1 });
      const n = Math.round(4 + 8 * k);
      for (let i = 0; i < n; i++) {
        nz(a, d, t + 0.08 + Math.random() * (0.25 + 0.35 * k), { dur: 0.015 + Math.random() * 0.02, gain: 0.05 + Math.random() * 0.07 * k, freq: 2500 + Math.random() * 4000, q: 2 });
      }
    },
    // 对撞前蓄力冲锋：风声越来越尖
    charge(a, t, d, ms) {
      const T = (ms || 300) / 1000;
      nz(a, d, t, { dur: T + 0.05, gain: 0.32, freq: 400, to: 3200, q: 2.2, attack: T * 0.8 });
      tone(a, d, t, { freq: 180, to: 520, dur: T + 0.04, gain: 0.05, type: 'triangle', attack: T * 0.7 });
    },
    // 撞上：一声闷雷般的「轰」+ 冲击的噪声 + 烟团嘶嘶
    boom(a, t, d, big) {
      const k = big ? 1.25 : 1;
      tone(a, d, t, { freq: 130, to: 34, dur: 1.0 * k, gain: 0.55, glide: 0.6 });
      tone(a, d, t, { freq: 70, to: 30, dur: 1.2 * k, gain: 0.35, type: 'triangle' });
      nz(a, d, t, { dur: 0.7 * k, gain: 0.4, type: 'lowpass', freq: 2200, to: 200, q: 0.5 });
      nz(a, d, t + 0.02, { dur: 0.08, gain: 0.3, type: 'highpass', freq: 2500, q: 0.7 });
      nz(a, d, t + 0.15, { dur: 1.1 * k, gain: 0.06, freq: 1800, to: 900, q: 0.6, attack: 0.25 });   // 烟
    },
    // 爆炸中央冒出巨大的花色：一记锣「咚——」（不和谐泛音，长尾）
    gong(a, t, d, suit) {
      const base = [92, 0, 123, 110][suit] || 98;
      [1, 2.32, 3.85, 5.17].forEach((k, i) => tone(a, d, t, { freq: base * k, to: base * k * 0.985, dur: 1.8 - i * 0.3, gain: [0.32, 0.12, 0.07, 0.04][i], attack: 0.006 }));
      nz(a, d, t, { dur: 0.05, gain: 0.12, type: 'lowpass', freq: 1200, q: 0.7 });
    },
    // 三张一起：大花色炸碎——玻璃般的碎响
    shatter(a, t, d) {
      for (let i = 0; i < 14; i++) tone(a, d, t + Math.random() * 0.25, { freq: 2200 + Math.random() * 3500, dur: 0.08 + Math.random() * 0.15, gain: 0.03 + Math.random() * 0.03, type: 'triangle' });
      nz(a, d, t, { dur: 0.3, gain: 0.12, type: 'highpass', freq: 3500, q: 0.7 });
    },
    // 一局结束：我赢了分 / 扣了分 / 持平
    win(a, t, d) { [67, 72, 76, 79, 84].forEach((m, i) => pluck(a, d, t + i * 0.09, midi(m), 0.1, 1.2)); },
    lose(a, t, d) {
      tone(a, d, t, { freq: midi(67), to: midi(64), dur: 0.35, gain: 0.1, type: 'triangle', glide: 0.3 });
      tone(a, d, t + 0.32, { freq: midi(62), to: midi(55), dur: 0.6, gain: 0.1, type: 'triangle', glide: 0.5 });
    },
    even(a, t, d) { pluck(a, d, t, midi(72), 0.09, 0.8); pluck(a, d, t + 0.12, midi(72), 0.07, 0.8); },
    // 一盘结束（盘终收尾丙版）：先一记低锣收住整盘，再按名次——赢：五声音阶一路往上、落一个亮和弦；输：慢慢往下走、落在低处；平：两声轻的
    finale(a, t, d, how) {
      tone(a, d, t, { freq: 98, to: 92, dur: 1.6, gain: 0.3, attack: 0.006 });
      tone(a, d, t, { freq: 227, to: 223, dur: 1.1, gain: 0.08, attack: 0.006 });
      nz(a, d, t, { dur: 0.06, gain: 0.1, type: 'lowpass', freq: 1200, q: 0.7 });
      const s = t + 0.35;
      if (how === 'win') {
        [60, 62, 64, 67, 69, 72, 74, 76].forEach((m, i) => pluck(a, d, s + i * 0.075, midi(m), 0.1, 1));
        [72, 76, 79, 84].forEach((m) => pluck(a, d, s + 0.68, midi(m), 0.085, 2.4));
      } else if (how === 'lose') {
        [69, 67, 64, 62, 60].forEach((m, i) => pluck(a, d, s + i * 0.16, midi(m), 0.09, 1.2));
        tone(a, d, s + 0.85, { freq: midi(55), to: midi(53), dur: 0.9, gain: 0.09, type: 'triangle', glide: 0.6 });
      } else {
        [67, 72].forEach((m, i) => pluck(a, d, s + i * 0.16, midi(m), 0.08, 1.2));
      }
    },

    /* 牌桌互动（gongzhu-social.js）：道具落地那一刻起算，时间点和动画对齐 */
    // 扔出去：一阵风
    whoosh(a, t, d) { nz(a, d, t, { dur: 0.42, gain: 0.07, freq: 500, to: 2200, q: 1.2, attack: 0.12 }); },
    // 气泡冒出来：轻轻「啵」
    bubble(a, t, d) { tone(a, d, t, { freq: 520, to: 1040, dur: 0.09, gain: 0.07, glide: 0.06 }); },
    // 献花：一串叮叮的亮音
    pflower(a, t, d) { [84, 88, 91, 96].forEach((m, i) => pluck(a, d, t + i * 0.07, midi(m), 0.06, 0.9)); },
    // 咖啡：倒下来的咕嘟声 + 几个小气泡
    pcoffee(a, t, d) {
      nz(a, d, t + 0.42, { dur: 0.55, gain: 0.12, type: 'lowpass', freq: 900, to: 380, q: 2.5, attack: 0.05 });
      for (let i = 0; i < 4; i++) tone(a, d, t + 0.5 + i * 0.09 + Math.random() * 0.04, { freq: 300 + Math.random() * 250, to: 600 + Math.random() * 300, dur: 0.06, gain: 0.05 });
    },
    // 泼水：哗一下 + 水珠
    pwater(a, t, d) {
      nz(a, d, t + 0.55, { dur: 0.55, gain: 0.32, type: 'lowpass', freq: 3200, to: 500, q: 0.6 });
      nz(a, d, t + 0.57, { dur: 0.25, gain: 0.1, type: 'highpass', freq: 3000, q: 0.8 });
      for (let i = 0; i < 5; i++) tone(a, d, t + 0.75 + i * 0.12 + Math.random() * 0.05, { freq: 900 + Math.random() * 700, to: 1600 + Math.random() * 600, dur: 0.05, gain: 0.04 });
    },
    // 公鸡打鸣：喔—喔—喔——（锯齿过低通，三段滑音带颤）
    prooster(a, t, d) {
      const seg = [[0.08, 520, 820, 0.14], [0.26, 820, 860, 0.3], [0.6, 860, 470, 0.32]];
      seg.forEach(([dt, f0, f1, dur]) => tone(a, d, t + dt, { freq: f0, to: f1, dur, gain: 0.06, type: 'sawtooth', lp: 1800, vib: [7, 14], attack: 0.02 }));
    },
    // 鼓掌：三下「啪」（对上动画里的三次合掌）
    pclap(a, t, d) {
      [0.247, 0.533, 0.819].forEach((dt) => {
        nz(a, d, t + dt, { dur: 0.07, gain: 0.32, freq: 1400, q: 0.7 });
        nz(a, d, t + dt + 0.008, { dur: 0.05, gain: 0.12, freq: 2600, q: 1 });
      });
    },
    // ?gzemo=b 的送猪：落地哼一声、拱两下各一声短的、高兴了尖叫一声
    ppigb(a, t, d) {
      [[0.04, 170, 120, 0.14], [0.86, 190, 130, 0.09], [1.12, 190, 130, 0.09]].forEach(([dt, f0, f1, dur]) => {
        tone(a, d, t + dt, { freq: f0, to: f1, dur, gain: 0.12, type: 'sawtooth', lp: 650, lpq: 4 });
        tone(a, d, t + dt + dur + 0.02, { freq: f0 - 10, to: f1 - 10, dur: dur * 0.85, gain: 0.1, type: 'sawtooth', lp: 600, lpq: 4 });
      });
      tone(a, d, t + 1.38, { freq: 420, to: 620, dur: 0.16, gain: 0.07, type: 'sawtooth', lp: 1500, lpq: 3, vib: [9, 20] });
    },
    /* ?gzemo2（2026-12-10 预览）：机器人那套道具 + 真人那套的比心 */
    // 鸡蛋：「咔」一声磕破 + 「啪叽」糊上
    pegg(a, t, d) {
      nz(a, d, t, { dur: 0.05, gain: 0.25, type: 'highpass', freq: 2500, q: 0.8 });
      nz(a, d, t + 0.02, { dur: 0.3, gain: 0.2, type: 'lowpass', freq: 1400, to: 300, q: 3, attack: 0.01 });
    },
    // 番茄：更闷更湿的「噗叽」
    ptomato(a, t, d) {
      nz(a, d, t, { dur: 0.32, gain: 0.3, type: 'lowpass', freq: 900, to: 200, q: 4, attack: 0.005 });
      tone(a, d, t, { freq: 160, to: 60, dur: 0.14, gain: 0.12 });
    },
    // 玩具锤：两下「咚」+ 叽叽的玩具哨，第二下后头上冒星星的叮铃
    phammer(a, t, d) {
      [0.418, 0.988].forEach((dt, i) => {
        tone(a, d, t + dt, { freq: 240, to: 70, dur: 0.16, gain: 0.22, glide: 0.12 });
        nz(a, d, t + dt, { dur: 0.06, gain: 0.18, freq: 1800, q: 1 });
        tone(a, d, t + dt + 0.01, { freq: 1500, to: 1900, dur: 0.09, gain: 0.05, type: 'square', lp: 3000 });
        if (i) [88, 91, 95].forEach((m, j) => pluck(a, d, t + dt + 0.18 + j * 0.09, midi(m), 0.04, 0.7));
      });
    },
    // 比心：轻轻两下「啵」
    pheart(a, t, d) { [0.22, 0.59].forEach((dt, i) => tone(a, d, t + dt, { freq: 620 + i * 160, to: 1100 + i * 200, dur: 0.1, gain: 0.07, glide: 0.07 })); },
    // 狠版送猪：落地哼、冲撞「咚」、踩两脚、得意地尖叫
    ppigx(a, t, d) {
      tone(a, d, t + 0.03, { freq: 150, to: 105, dur: 0.16, gain: 0.13, type: 'sawtooth', lp: 600, lpq: 4 });
      tone(a, d, t + 0.5, { freq: 130, to: 90, dur: 0.22, gain: 0.12, type: 'sawtooth', lp: 500, lpq: 5, vib: [25, 10] });
      tone(a, d, t + 0.825, { freq: 200, to: 55, dur: 0.22, gain: 0.26, glide: 0.18 });
      nz(a, d, t + 0.825, { dur: 0.12, gain: 0.2, type: 'lowpass', freq: 1200, q: 0.8 });
      [1.65, 1.98, 2.31].forEach((dt) => { tone(a, d, t + dt, { freq: 150, to: 60, dur: 0.12, gain: 0.18, glide: 0.1 }); nz(a, d, t + dt, { dur: 0.05, gain: 0.1, freq: 900, q: 1 }); });
      tone(a, d, t + 2.5, { freq: 420, to: 640, dur: 0.18, gain: 0.07, type: 'sawtooth', lp: 1500, lpq: 3, vib: [9, 20] });
    },
    /* 送羊（2026-12-22） */
    // 送羊（对真人）：落地一声软软的「咩」，高兴时再叫一声短的
    psheep(a, t, d) {
      [[0.04, 520, 470, 0.36], [1.7, 600, 540, 0.22]].forEach(([dt, f0, f1, dur]) => tone(a, d, t + dt, { freq: f0, to: f1, dur, gain: 0.07, type: 'sawtooth', lp: 1700, lpq: 3, vib: [11, 26], attack: 0.03 }));
    },
    // 送羊（对机器人）：粗嗓子「咩——」+ 撞上那一下「咚」
    psheepx(a, t, d) {
      tone(a, d, t + 0.04, { freq: 330, to: 290, dur: 0.42, gain: 0.08, type: 'sawtooth', lp: 1200, lpq: 4, vib: [10, 30], attack: 0.03 });
      tone(a, d, t + 1.12, { freq: 200, to: 55, dur: 0.22, gain: 0.24, glide: 0.18 });
      nz(a, d, t + 1.12, { dur: 0.12, gain: 0.18, type: 'lowpass', freq: 1200, q: 0.8 });
    },
    /* 商店里卖的互动（gongzhu-emx.js）：时刻照那边每套动画的时间轴，改了动画要跟着改 */
    // 奶茶：三口「吸溜」+ 高兴的两声
    ptea(a, t, d) {
      [0.49, 1.08, 1.68].forEach((dt, i) => slurp(a, d, t + dt, 0.26, 700 + i * 120, 1500 + i * 200));
      [84, 88].forEach((m, i) => pluck(a, d, t + 2.6 + i * 0.1, midi(m), 0.05, 0.8));
    },
    // 捏脸：橡皮一样「吱——吱——」拉两下，松手「啵」
    ppinch(a, t, d) {
      [[0.34, 0.26], [0.82, 0.28]].forEach(([dt, du], i) => tone(a, d, t + dt, { freq: 260 + i * 40, to: 520 + i * 120, dur: du, gain: 0.07, type: 'triangle', glide: du, vib: [22, 14], lp: 1800 }));
      [1.2, 1.42, 1.64].forEach((dt) => tone(a, d, t + dt, { freq: 600, to: 700, dur: 0.1, gain: 0.035, type: 'triangle', lp: 1800 }));
      tone(a, d, t + 1.93, { freq: 320, to: 980, dur: 0.12, gain: 0.16, glide: 0.08 }); boing(a, d, t + 1.98, 0.1);
      [84, 88, 91].forEach((m, i) => pluck(a, d, t + 2.1 + i * 0.09, midi(m), 0.045, 0.8));
    },
    // 使劲捏：越拉越紧、哆嗦，「啪」地弹回来转圈
    ppinchx(a, t, d) {
      tone(a, d, t + 0.2, { freq: 240, to: 460, dur: 0.26, gain: 0.08, type: 'triangle', glide: 0.26, vib: [22, 16], lp: 1800 });
      tone(a, d, t + 0.62, { freq: 300, to: 760, dur: 0.5, gain: 0.09, type: 'triangle', glide: 0.44, vib: [24, 22], lp: 2200 });
      tone(a, d, t + 1.14, { freq: 760, to: 1180, dur: 0.8, gain: 0.07, type: 'triangle', glide: 0.76, vib: [30, 60], lp: 2600 });
      nz(a, d, t + 1.95, { dur: 0.09, gain: 0.34, freq: 1500, q: 0.7 }); tone(a, d, t + 1.95, { freq: 220, to: 70, dur: 0.18, gain: 0.2, glide: 0.14 });
      boing(a, d, t + 2.0, 0.15); [0, 0.17, 0.36].forEach((dt, i) => nz(a, d, t + 2.05 + dt, { dur: 0.16, gain: 0.07 - i * 0.015, freq: 900, to: 1700, q: 1.6, attack: 0.05 }));
      [96, 93, 96, 91].forEach((m, i) => pluck(a, d, t + 2.72 + i * 0.13, midi(m), 0.035, 0.5));
    },
    // 飞碟：嗡嗡悬着、光柱「咻」地打开，兜一圈风，放下来，飞走
    pufo(a, t, d) {
      tone(a, d, t, { freq: 330, to: 350, dur: 3.3, gain: 0.03, vib: [7, 26], attack: 0.1, hold: 2.7 });
      tone(a, d, t + 0.24, { freq: 420, to: 900, dur: 0.5, gain: 0.045, glide: 0.46, vib: [14, 40] });
      [0.88, 1.09].forEach((dt, i) => { tone(a, d, t + dt, { freq: 120, to: 62, dur: 0.12, gain: 0.2 + i * 0.05, glide: 0.09 }); tone(a, d, t + dt + 0.1, { freq: 96, to: 54, dur: 0.1, gain: 0.13, glide: 0.08 }); });
      plop(a, d, t + 1.33, 0.16); tone(a, d, t + 1.33, { freq: 420, to: 1040, dur: 0.12, gain: 0.08, glide: 0.09 });
      tone(a, d, t + 1.74, { freq: 700, to: 1700, dur: 0.42, gain: 0.05, glide: 0.4, vib: [12, 50] }); plop(a, d, t + 2.2, 0.14);
      [84, 88, 91, 96].forEach((m, i) => pluck(a, d, t + 2.34 + i * 0.08, midi(m), 0.055, 1)); [91, 96].forEach((m, i) => pluck(a, d, t + 2.98 + i * 0.09, midi(m), 0.045, 0.8));
      tone(a, d, t + 2.62, { freq: 190, to: 90, dur: 0.12, gain: 0.1 });
      tone(a, d, t + 3.42, { freq: 480, to: 2300, dur: 0.46, gain: 0.05, glide: 0.42 }); nz(a, d, t + 3.42, { dur: 0.42, gain: 0.05, freq: 800, to: 3200, q: 1, attack: 0.08 });
    },
    // 飞碟抓机器人：吸进去、咣当乱响、「噗」地吐出来，落地哼哼两声（长了猪鼻子）
    pufox(a, t, d) {
      tone(a, d, t, { freq: 210, to: 200, dur: 2.9, gain: 0.05, vib: [9, 24], attack: 0.1, hold: 2.3, type: 'triangle', lp: 900 });
      tone(a, d, t + 0.3, { freq: 260, to: 1700, dur: 0.72, gain: 0.07, glide: 0.68, vib: [18, 60] }); nz(a, d, t + 0.4, { dur: 0.6, gain: 0.1, freq: 500, to: 2600, q: 1.4, attack: 0.2 });
      tone(a, d, t + 1.04, { freq: 420, to: 140, dur: 0.14, gain: 0.18, glide: 0.12 });
      for (let i = 0; i < 9; i++) { nz(a, d, t + 1.36 + i * 0.1, { dur: 0.05, gain: 0.13, freq: 700 + (i * 370) % 900, q: 3 }); tone(a, d, t + 1.36 + i * 0.1, { freq: 300 + (i * 170) % 420, to: 180, dur: 0.07, gain: 0.06, type: 'square', lp: 1400 }); }
      plop(a, d, t + 2.46, 0.16); tone(a, d, t + 2.72, { freq: 200, to: 60, dur: 0.18, gain: 0.24, glide: 0.14 }); nz(a, d, t + 2.72, { dur: 0.08, gain: 0.16, freq: 900, q: 0.8 });
      [2.98, 3.16].forEach((dt) => tone(a, d, t + dt, { freq: 190, to: 130, dur: 0.12, gain: 0.12, type: 'sawtooth', lp: 650, lpq: 4 }));
      tone(a, d, t + 3.1, { freq: 460, to: 2100, dur: 0.46, gain: 0.035, glide: 0.42 });
      nz(a, d, t + 3.9, { dur: 0.2, gain: 0.12, type: 'lowpass', freq: 1500, to: 400, q: 0.8 });
    },
    // 烟花：三朵，最后一朵哼一声
    pfire(a, t, d) {
      [0, 0.48, 0.9, 1.65].forEach((dt, i) => {
        tone(a, d, t + dt, { freq: 150, to: 50, dur: 0.24, gain: i === 3 ? 0.24 : 0.18, glide: 0.2 });
        nz(a, d, t + dt, { dur: 0.3, gain: 0.14, type: 'lowpass', freq: 1600, to: 300, q: 0.6 });
        for (let j = 0; j < 7; j++) nz(a, d, t + dt + 0.2 + j * 0.055 + Math.random() * 0.03, { dur: 0.025, gain: 0.05, type: 'highpass', freq: 3600, q: 0.8 });
      });
      [2.05, 2.24].forEach((dt) => tone(a, d, t + dt, { freq: 190, to: 130, dur: 0.12, gain: 0.11, type: 'sawtooth', lp: 650, lpq: 4 }));
    },
    // 锦鲤：两次出水，跃过龙门「叮」一声变金，金粉落下
    pkoi(a, t, d) {
      [[0, 0.12], [0.37, 0.09], [1, 0.12], [1.3, 0.12], [2.14, 0.14]].forEach(([dt, g]) => plop(a, d, t + dt, g));
      tone(a, d, t + 1.32, { freq: 420, to: 1100, dur: 0.34, gain: 0.05, glide: 0.32 });
      [79, 84, 88, 91].forEach((m, i) => pluck(a, d, t + 1.68 + i * 0.05, midi(m), 0.06, 1.3));
      [96, 93, 98, 91, 95].forEach((m, i) => pluck(a, d, t + 2.3 + i * 0.12, midi(m), 0.03, 0.7));
    },
    // 机器人塞进礼花筒：引线滋滋、「嘭」、天上炸开、哨音掉下来「咚」，咳两口黑烟
    pfirex(a, t, d) {
      knock(a, d, t, 0.14, 240); tone(a, d, t + 0.26, { freq: 260, to: 110, dur: 0.14, gain: 0.16, glide: 0.1 });
      nz(a, d, t + 0.61, { dur: 1.06, gain: 0.05, type: 'highpass', freq: 3800, q: 0.7, attack: 0.05 }); for (let i = 0; i < 10; i++) nz(a, d, t + 0.64 + i * 0.1 + Math.random() * 0.04, { dur: 0.03, gain: 0.05, type: 'highpass', freq: 4600, q: 0.8 });
      tone(a, d, t + 1.74, { freq: 150, to: 42, dur: 0.34, gain: 0.28, glide: 0.26 }); nz(a, d, t + 1.74, { dur: 0.3, gain: 0.2, type: 'lowpass', freq: 1500, to: 260, q: 0.6 }); tone(a, d, t + 1.76, { freq: 500, to: 1900, dur: 0.24, gain: 0.05, glide: 0.22 });
      tone(a, d, t + 2.0, { freq: 170, to: 55, dur: 0.24, gain: 0.18, glide: 0.2 }); nz(a, d, t + 2.0, { dur: 0.3, gain: 0.14, type: 'lowpass', freq: 1800, to: 300, q: 0.6 });
      for (let i = 0; i < 9; i++) nz(a, d, t + 2.2 + i * 0.06 + Math.random() * 0.03, { dur: 0.025, gain: 0.05, type: 'highpass', freq: 3600, q: 0.8 });
      [88, 91, 95].forEach((m, i) => pluck(a, d, t + 2.34 + i * 0.09, midi(m), 0.04, 0.9));
      tone(a, d, t + 3.2, { freq: 1500, to: 420, dur: 0.4, gain: 0.035, glide: 0.38 }); tone(a, d, t + 3.6, { freq: 190, to: 60, dur: 0.18, gain: 0.22, glide: 0.14 }); knock(a, d, t + 3.6, 0.1, 260);
      [3.78, 3.94].forEach((dt) => nz(a, d, t + dt, { dur: 0.1, gain: 0.08, freq: 700, q: 1.4, attack: 0.02 }));
    },
    // 滑板：上板、墨镜滑下来「叮」、轮子骨碌碌、翻板「嗒——嗒」落地，底下一小段贝斯
    pskate(a, t, d) {
      knock(a, d, t, 0.1, 380); knock(a, d, t + 0.5, 0.15, 340);
      tone(a, d, t + 0.72, { freq: 1300, to: 620, dur: 0.4, gain: 0.03, glide: 0.38 }); pluck(a, d, t + 1.14, midi(91), 0.06, 0.9);
      nz(a, d, t + 1.2, { dur: 0.82, gain: 0.07, type: 'lowpass', freq: 420, to: 700, q: 2, attack: 0.15 });
      [[1.22, 43], [1.46, 43], [1.58, 46], [1.82, 48], [2.72, 43], [2.96, 46], [3.08, 48], [3.3, 50]].forEach(([dt, m]) => tone(a, d, t + dt, { freq: midi(m), dur: 0.15, gain: 0.13, type: 'triangle', lp: 900, hold: 0.06 }));
      knock(a, d, t + 2.03, 0.2, 460); nz(a, d, t + 2.08, { dur: 0.5, gain: 0.07, freq: 700, to: 2200, q: 1.3, attack: 0.18 }); [2.2, 2.34, 2.48].forEach((dt) => nz(a, d, t + dt, { dur: 0.06, gain: 0.05, freq: 1500, q: 1.6, attack: 0.02 }));
      knock(a, d, t + 2.65, 0.22, 330); knock(a, d, t + 2.71, 0.12, 400); nz(a, d, t + 2.72, { dur: 0.5, gain: 0.06, type: 'lowpass', freq: 650, to: 380, q: 2, attack: 0.04 });
      [91, 96].forEach((m, i) => pluck(a, d, t + 3.32 + i * 0.07, midi(m), 0.05, 1));
    },
    // 翻车：脚底一滑「咻」，整个拍在地上，滑板掉下来再「梆」一下
    pskatex(a, t, d) {
      knock(a, d, t, 0.1, 380); knock(a, d, t + 0.5, 0.15, 340);
      tone(a, d, t + 0.74, { freq: 1300, to: 620, dur: 0.4, gain: 0.03, glide: 0.38 }); pluck(a, d, t + 1.16, midi(91), 0.05, 0.8);
      nz(a, d, t + 1.24, { dur: 0.55, gain: 0.07, type: 'lowpass', freq: 420, to: 760, q: 2, attack: 0.12 });
      tone(a, d, t + 1.8, { freq: 420, to: 1650, dur: 0.44, gain: 0.07, glide: 0.4 }); knock(a, d, t + 1.8, 0.16, 460);
      tone(a, d, t + 2.3, { freq: 170, to: 50, dur: 0.26, gain: 0.28, glide: 0.2 }); nz(a, d, t + 2.3, { dur: 0.12, gain: 0.24, freq: 900, q: 0.7 });
      tone(a, d, t + 2.5, { freq: 1200, to: 640, dur: 0.38, gain: 0.03, glide: 0.36, vib: [9, 40] }); knock(a, d, t + 2.9, 0.26, 620); knock(a, d, t + 3.02, 0.08, 500);
      [84, 88, 91, 88].forEach((m, i) => pluck(a, d, t + 3.12 + i * 0.12, midi(m), 0.035, 0.6));
    },
    // 拔电源：拽两下、「啪」拔出来，嗡——地停机；插回去滋啦一声，开机音
    pplugx(a, t, d) {
      knock(a, d, t, 0.1, 460); nz(a, d, t + 0.14, { dur: 0.04, gain: 0.12, freq: 2600, q: 1.4 });
      [1.0, 1.28, 1.5].forEach((dt, i) => tone(a, d, t + dt, { freq: 210 + i * 30, to: 300 + i * 40, dur: 0.12, gain: 0.05, type: 'sawtooth', lp: 800, attack: 0.02 }));
      plop(a, d, t + 1.59, 0.16); nz(a, d, t + 1.59, { dur: 0.09, gain: 0.16, type: 'highpass', freq: 3000, q: 0.8 }); tone(a, d, t + 1.64, { freq: 760, to: 52, dur: 0.75, gain: 0.1, type: 'sawtooth', lp: 1200, glide: 0.7 });
      [2.08, 2.28, 2.47].forEach((dt) => nz(a, d, t + dt, { dur: 0.14, gain: 0.05, freq: 700, to: 1300, q: 1.5, attack: 0.05 }));
      nz(a, d, t + 2.9, { dur: 0.05, gain: 0.16, freq: 2400, q: 1.2 }); knock(a, d, t + 2.9, 0.12, 480); tone(a, d, t + 2.94, { freq: 300, to: 1200, dur: 0.24, gain: 0.03, type: 'sawtooth', lp: 2400, glide: 0.22 });
      tone(a, d, t + 3.2, { freq: 118, dur: 0.42, gain: 0.13, type: 'sawtooth', lp: 1500, vib: [38, 46], hold: 0.32 }); for (let i = 0; i < 6; i++) nz(a, d, t + 3.2 + i * 0.065, { dur: 0.045, gain: 0.12, type: 'highpass', freq: 2800, q: 0.8 });
      [72, 79, 84, 88].forEach((m, i) => pluck(a, d, t + 3.68 + i * 0.09, midi(m), 0.06, 1));
    },
    // 封面「拱猪」字标点一下：鼻子拱的同时「哼哼」两声短的（音高每次随机一点，连点不腻），加一口鼻子喷气
    snort(a, t, d) {
      const k = 0.9 + Math.random() * 0.25;
      [[0, 190, 130, 0.11], [0.15, 205, 140, 0.09]].forEach(([dt, f0, f1, dur]) => {
        tone(a, d, t + dt, { freq: f0 * k, to: f1 * k, dur, gain: 0.14, type: 'sawtooth', lp: 700, lpq: 5, vib: [30, 14] });
      });
      nz(a, d, t + 0.02, { dur: 0.08, gain: 0.05, freq: 1100, q: 2.2 });
    },
    // 送猪：哼哼两声（落地一声、拱头像一声）
    ppig(a, t, d) {
      [0.12, 1.22].forEach((dt) => {
        tone(a, d, t + dt, { freq: 170, to: 120, dur: 0.14, gain: 0.12, type: 'sawtooth', lp: 650, lpq: 4 });
        tone(a, d, t + dt + 0.16, { freq: 160, to: 110, dur: 0.12, gain: 0.1, type: 'sawtooth', lp: 600, lpq: 4 });
      });
    },
  };

  /* 播一个音效：delay 毫秒后（用音频时钟排，比 setTimeout 准，跟动画对得上）。arg 透传给音效（时长、大小、花色） */
  function sfx(name, delay, arg) {
    if (!prefs.sfx || !SFX[name]) return;
    if (!ctx || away()) return;   // 切到后台时别把停下的声音又叫醒
    ticking();
    if (!ctx || ctx.state !== 'running') { ensure(); return; }   // 还没解锁：这一声就算了，不攒着
    try { SFX[name](ctx, ctx.currentTime + 0.01 + (delay || 0) / 1000, bus.sfx, arg); } catch (_) { /* 声音坏了也不影响打牌 */ }
  }

  /* 清场（暂停 / 重开 / 进教程）时掐掉已经排在音频时钟上、还没响的音效：换一条新的音效总线，旧的那条连同排在上面的声音一起淡出断开。
   * 不然特效的烟花「嘭」、对撞的「轰」会在暂停页后面接着响 */
  function hush() {
    if (!bus || !ctx) return;
    const old = bus.sfx;
    bus.sfx = ctx.createGain();
    bus.sfx.gain.value = old.gain.value;
    bus.sfx.connect(bus.comp);
    try { old.gain.cancelScheduledValues(ctx.currentTime); old.gain.setTargetAtTime(0, ctx.currentTime, 0.015); } catch (_) { /* */ }
    setTimeout(() => { try { old.disconnect(); } catch (_) { /* */ } }, 250);
  }

  // 大特效时把音乐压低一阵
  function duck(ms) {
    if (!bus || !ctx) return;
    const g = bus.music.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(MUSIC_LEVEL * 0.35, t, 0.06);
    g.setTargetAtTime(MUSIC_LEVEL, t + ms / 1000, 0.4);
  }

  /* ───── 背景音乐：一支有记性的小曲 ─────
   * 固定旋律（原创），C 宫五声，126 拍：十六小节 A A' B A''，开头两小节的「主题」出现三次，听两遍就记得住。
   * B 段（9–12）从低处起、切分着往上走，和 A 段的平均八分音符拉开。
   * 第十六小节停在 G 上、直接接回第一小节的 G，循环处没有空拍。
   * 编配（用户从多版试听里挑定「丁3 丙」）：三遍一轮，每遍换人吹主旋律，第二、三遍连一遍里面也分段交接——
   *   第一遍 琵琶 / 琵琶 / 琵琶，第二遍 琵琶 / 笛子 / 古筝，第三遍 古筝 / 琵琶 / 笛子（A 段 / B 段 / 最后四小节）。
   *   笛子不吹主旋律的段落就在上方拉长音衬托；乐句末尾用主题头三个音应一句；每段开头前古筝往上一刮。
   *   底下：低音「咚—嗒」、弱拍短和弦、小鼓一三拍、小镲 + 拍手二四拍、每四小节末一记鼓花（木鱼像节拍器，用户要求去掉）。 */
  const BPM = 126, E8 = 60 / BPM / 2;
  // 每小节 8 个八分音符：音名 = 起音，'-' = 延续，'.' = 休止
  const TUNE = [
    'G4 G4 A4 G4 E4 - D4 -',   // 1  主题
    'E4 G4 A4 C5 A4 - G4 -',   // 2
    'C5 C5 D5 C5 A4 G4 E4 G4', // 3
    'A4 - G4 E4 D4 - - -',     // 4  半终止
    'G4 G4 A4 G4 E4 - D4 -',   // 5  主题
    'E4 G4 A4 C5 A4 - G4 -',   // 6
    'C5 C5 D5 E5 D5 C5 A4 G4', // 7
    'A4 - C5 - C5 - - -',      // 8  落主音
    'A4 - C5 - D5 - . C5',     // 9  B 段：从低处起、长短错开的切分
    'D5 - - E5 G5 - E5 -',     // 10
    'D5 C5 A4 C5 D5 - . .',    // 11
    'G4 - A4 - C5 - D5 -',     // 12 一级一级往上，把人送回主题
    'G4 G4 A4 G4 E4 - D4 -',   // 13 主题
    'E4 G4 A4 C5 A4 - G4 -',   // 14
    'C5 C5 D5 E5 D5 C5 A4 G4', // 15
    'A4 - C5 - D5 - G4 -',     // 16 停在 G 上，接回第 1 小节的 G
  ].map((bar) => bar.split(' '));
  /* 三遍一轮：lead = [A 段, B 段, 最后四小节] 谁奏主旋律（pipa 琵琶 / dizi 笛子 / zheng 古筝）；
   * counter = 哪几段笛子拉长音衬托（笛子自己主奏时不拉，免得两支笛子打架）；answer = 乐句末尾谁应答；
   * pipaDouble = 笛子主奏时琵琶轻轻弹着旋律垫节奏 */
  const PASSES = [
    { lead: ['pipa', 'pipa', 'pipa'], counter: ['A', 'B', 'A2'], answer: 'dizi' },
    { lead: ['pipa', 'dizi', 'zheng'], counter: ['A', 'A2'], answer: 'dizi' },
    { lead: ['zheng', 'pipa', 'dizi'], counter: ['A', 'B'], answer: 'pipa', pipaDouble: true },
  ];
  // 笛子长音衬托：每小节两个半小节长音，取和弦里的音、放在旋律上方
  const COUNTER = { C: [76, 79], Am: [76, 72], F: [81, 77], G: [79, 74] };
  // 每小节的和弦：[低音根音, 五音, 中音区和弦]
  const CH = { C: [36, 43, [60, 64, 67]], Am: [33, 40, [57, 60, 64]], F: [29, 36, [57, 60, 65]], G: [31, 38, [55, 59, 62]] };
  const CHORDS = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'C', 'Am', 'G', 'F', 'G', 'C', 'Am', 'F', 'G'];
  // 应答：乐句末尾的长音里，用主题头三个音高八度应一句（「问—答」，越听越熟）
  const ECHO = {
    3: '. . . . G5 A5 G5 -',
    7: '. . . . G5 - A5 G5',
  };
  const HOOK_BARS = [0, 4, 12];   // 主题小节：第二遍起头一个音上点一声铃
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const toMidi = (n) => 12 * (+n.slice(1) + 1) + NOTE[n[0]];
  const PENTA = [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
  // 和声：在五声音阶里往下数两级（大致低三度）
  const below = (m) => { const k = PENTA.indexOf(m); return k >= 2 ? PENTA[k - 2] : m - 5; };
  let echo = null;
  function makeEcho(a, dest) {
    const e = a.createDelay(1.0);
    e.delayTime.value = E8 * 3;
    const fb = a.createGain(); fb.gain.value = 0.22;
    const wet = a.createGain(); wet.gain.value = 0.28;
    e.connect(fb); fb.connect(e); e.connect(wet); wet.connect(dest);
    return e;
  }
  // 琵琶味拨弦：比 pluck 亮一点（锯齿 + 三角），起音更脆
  function pipa(a, dest, t, freq, gain, len) {
    const L = len || 0.5;
    const o1 = a.createOscillator(); o1.type = 'sawtooth'; o1.frequency.setValueAtTime(freq, t);
    const o2 = a.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(freq, t);
    const g1 = a.createGain(); g1.gain.value = 0.35;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(Math.min(9000, freq * 9), t); f.frequency.exponentialRampToValueAtTime(Math.max(500, freq * 1.6), t + L * 0.6);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + L);
    o1.connect(g1); g1.connect(f); o2.connect(f); f.connect(g); g.connect(dest);
    o1.start(t); o2.start(t); o1.stop(t + L + 0.05); o2.stop(t + L + 0.05);
  }
  /* 笛子：音一直吹到下一个音，相连的音之间带一点滑音（from = 上一个音的频率），颤音晚一点才起、慢慢变深；
   * 正弦 + 一点三角 + 一路的气声 */
  function dizi(a, dest, t, freq, from, len, gain) {
    const end = t + len;
    const o1 = a.createOscillator(), o2 = a.createOscillator();
    o1.type = 'sine'; o2.type = 'triangle';
    for (const o of [o1, o2]) {
      o.frequency.setValueAtTime(from || freq, t);
      if (from && Math.abs(from - freq) > 0.5) o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    }
    const lfo = a.createOscillator(), dep = a.createGain();
    lfo.frequency.value = 5.4;
    dep.gain.setValueAtTime(0, t); dep.gain.linearRampToValueAtTime(freq * 0.009, t + Math.min(len, 0.4));
    lfo.connect(dep); dep.connect(o1.frequency); dep.connect(o2.frequency);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.05);
    g.gain.linearRampToValueAtTime(gain * 1.06, t + Math.max(0.06, len * 0.5));
    g.gain.setValueAtTime(gain * 1.06, Math.max(t + 0.07, end - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.07);
    const m2 = a.createGain(); m2.gain.value = 0.12;
    o1.connect(g); o2.connect(m2); m2.connect(g); g.connect(dest);
    nz(a, dest, t, { dur: len + 0.05, gain: gain * 0.07, freq: freq * 2, q: 2, attack: 0.04 });
    for (const o of [o1, o2, lfo]) { o.start(t); o.stop(end + 0.1); }
  }
  // 古筝：拨弦起音带一点「按音」往上滑，余音长（比琵琶圆、比琵琶长）
  function zheng(a, dest, t, freq, gain, len) {
    const L = Math.max(0.9, len || 1.2);
    const o1 = a.createOscillator(); o1.type = 'triangle';
    const o2 = a.createOscillator(); o2.type = 'sawtooth';
    for (const o of [o1, o2]) { o.frequency.setValueAtTime(freq * 0.985, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.035); }
    const m2 = a.createGain(); m2.gain.value = 0.18;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(Math.min(8000, freq * 6), t); f.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), t + L * 0.8);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(gain * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + L);
    o1.connect(f); o2.connect(m2); m2.connect(f); f.connect(g); g.connect(dest);
    for (const o of [o1, o2]) { o.start(t); o.stop(t + L + 0.05); }
  }
  // 把乐谱排到 horizon（音频时刻）为止；st = { step, next }，step 一直往上数，取模就是循环（循环处不停顿）
  function scheduleMusic(a, mel, wet, st, horizon) {
    st.prev = st.prev || {};
    while (st.next < horizon) {
      const s = st.step, barAll = s >> 3, k = s & 7, bar = barAll % 16, pass = (barAll / 16) | 0;
      const t = st.next;
      const ch = CH[CHORDS[bar]];
      // 低音「咚—嗒」：一拍根音、三拍五音
      if (k === 0) tone(a, mel, t, { freq: midi(ch[0] + 12), dur: E8 * 1.8, gain: 0.34, type: 'triangle', lp: 900 });
      if (k === 4) tone(a, mel, t, { freq: midi(ch[1] + 12), dur: E8 * 1.8, gain: 0.28, type: 'triangle', lp: 900 });
      // 弱拍垫一个短和弦
      if (k === 2 || k === 6) ch[2].forEach((m) => pluck(a, mel, t, midi(m), 0.07, 0.28));
      // 锣鼓点：小鼓一、三拍，小镲 + 拍手二、四拍；每四小节末尾来一记鼓花
      if (k === 0 || k === 4) { tone(a, mel, t, { freq: 190, to: 95, dur: 0.16, gain: k ? 0.18 : 0.24 }); nz(a, mel, t, { dur: 0.05, gain: 0.05, type: 'lowpass', freq: 1200, q: 0.7 }); }
      if (k === 2 || k === 6) {
        nz(a, mel, t, { dur: 0.12, gain: 0.05, freq: 6000, q: 1.2 });
        nz(a, mel, t, { dur: 0.08, gain: 0.09, freq: 1700, q: 1.4 });
        nz(a, mel, t + 0.012, { dur: 0.06, gain: 0.06, freq: 2300, q: 1.6 });
      }
      if (bar % 4 === 3 && k >= 5) tone(a, mel, t, { freq: 230 - (k - 5) * 25, to: 110, dur: 0.12, gain: 0.16 });
      // 这一遍、这一段的编配
      const arr = PASSES[pass % PASSES.length];
      const sec = bar < 8 ? 0 : bar < 12 ? 1 : 2;
      const lead = arr.lead[sec];
      const flute = (f, len, gain, voice) => {   // 笛子长音：和上一个音首尾相接就滑过去
        const p = st.prev[voice];
        const from = p && Math.abs(p.end - t) < 0.02 ? p.f : 0;
        const dest = a.createGain(); dest.connect(mel); dest.connect(wet);
        dizi(a, dest, t, f, from, len, gain);
        st.prev[voice] = { f, end: t + len };
      };
      // 主旋律
      const note = TUNE[bar][k];
      if (note !== '-' && note !== '.') {
        let len = 1;
        while (k + len < 8 && TUNE[bar][k + len] === '-') len++;
        const m = toMidi(note), f = midi(m), dur = E8 * len;
        const dest = a.createGain(); dest.connect(mel); dest.connect(wet);
        if (lead === 'pipa') {
          // 长音用轮指：一串十六分音符的快速重拨，越来越轻
          if (len >= 3) for (let r = 0; r < len * 2; r++) pipa(a, dest, t + r * E8 / 2, f, 0.3 * Math.pow(0.86, r), E8 * 0.7);
          else pipa(a, dest, t, f, k % 4 === 0 ? 0.34 : 0.28, dur + 0.25);
        } else if (lead === 'zheng') {
          // 长音用摇指：比琵琶的轮指轻、更连（音量比琵琶略收，三遍听着一样响）
          if (len >= 3) for (let r = 0; r < len * 2; r++) zheng(a, dest, t + r * E8 / 2, f, 0.19 * Math.pow(0.9, r), E8 * 1.2);
          else zheng(a, dest, t, f, k % 4 === 0 ? 0.24 : 0.2, dur + 0.6);
        } else {
          flute(f, dur, 0.13, 'lead');
          if (arr.pipaDouble) pipa(a, dest, t, f, 0.12, Math.min(dur, E8 * 2) + 0.2);
        }
        // 第二遍：低三度和声（笛子主奏时不加，免得乱）；第二遍起主题小节头一个音上点一声铃
        if (pass % 2 === 1 && lead !== 'dizi') pluck(a, dest, t, midi(below(m)), 0.1, dur + 0.3);
        if (pass > 0 && k === 0 && HOOK_BARS.includes(bar)) tone(a, mel, t, { freq: f * 2, dur: 0.9, gain: 0.045, type: 'sine' });
      }
      // 古筝刮奏：每段开头前的最后半拍，一串五声音阶快速往上一刮
      if (k === 7 && (bar === 7 || bar === 15)) {
        [62, 64, 67, 69, 72, 74, 76, 79].forEach((m, i) => pluck(a, mel, t + i * E8 / 9, midi(m), 0.07 + i * 0.006, 0.9));
      }
      // 笛子长音衬托（半小节一个音）
      if (arr.counter.includes(['A', 'B', 'A2'][sec]) && (k === 0 || k === 4)) flute(midi(COUNTER[CHORDS[bar]][k ? 1 : 0]), E8 * 4, 0.06, 'counter');
      // 乐句末尾的应答（主题头三个音）
      const echoBar = ECHO[bar];
      if (echoBar) {
        const toks = echoBar.split(' ');
        const ev = toks[k];
        if (ev && ev !== '.' && ev !== '-') {
          let len = 1;
          while (k + len < 8 && toks[k + len] === '-') len++;
          if (arr.answer === 'pipa') {
            const d2 = a.createGain(); d2.connect(mel); d2.connect(wet);
            pipa(a, d2, t, midi(toMidi(ev)), 0.22, E8 * len + 0.25);
          } else flute(midi(toMidi(ev)), E8 * len + 0.05, 0.14, 'answer');
        }
      }
      st.next += E8;
      st.step++;
    }
  }
  function musicTick() {
    if (!music || !ctx) return;
    ticking();
    if (!music || !ctx) return;
    if (hasDom && document.hidden) { music.next = ctx.currentTime + 0.2; return; }
    if (music.next < ctx.currentTime) music.next = ctx.currentTime + 0.05;
    if (!echo) echo = makeEcho(ctx, bus.music);
    scheduleMusic(ctx, bus.music, echo, music, ctx.currentTime + 0.4);
  }
  // 自测 / 试听：离线渲染 sec 秒音乐（音量同正式播放）
  function renderMusic(sec) {
    const a = new OfflineAudioContext(1, Math.ceil(44100 * sec), 44100);
    const mel = a.createGain(); mel.gain.value = MUSIC_LEVEL; mel.connect(a.destination);
    scheduleMusic(a, mel, makeEcho(a, mel), { step: 0, next: 0.05 }, sec - 2);
    return a.startRendering();
  }
  let music = null;   // 正在放：{ step, next, timer, prev }
  let warm = false, soon = 0;
  function startMusic() {
    if (music || !prefs.music || !ensure()) return;
    if (ctx.state !== 'running') return;   // 还没解锁：等下一次点按（unlock 会再来叫）
    // 头一回要排好第一小节、做好噪声，慢手机上占小半秒：别挤在第一次点按那一下，等面板滑出来再起（2026-12-27 刁钻测试第三十一轮）
    if (!warm) { if (!soon) soon = setTimeout(() => { soon = 0; warm = true; startMusic(); }, 450); return; }
    music = { step: 0, next: ctx.currentTime + 0.15, timer: setInterval(musicTick, 120) };
    bus.music.gain.cancelScheduledValues(ctx.currentTime);
    bus.music.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.music.gain.exponentialRampToValueAtTime(MUSIC_LEVEL, ctx.currentTime + 1.5);
    musicTick();
  }
  function stopMusic() {
    if (!music) return;
    clearInterval(music.timer);
    music = null;
    // 换一条新的音乐总线，旧的那条连同已经排好的音、还没散的回声一起淡出断开（和 hush 一个办法）：
    // 以前是把同一条总线压到没声、0.9 秒后再抬回来，抬的那一下剩下的尾音又冒出来，像关了又响了一声（2026-12-27 刁钻测试第四十四轮）
    if (!bus) return;
    const old = bus.music, g = old.gain;
    bus.music = ctx.createGain(); bus.music.gain.value = MUSIC_LEVEL; bus.music.connect(bus.comp);
    echo = null;
    try { g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(0.0001, ctx.currentTime, 0.15); } catch (_) { /* */ }
    setTimeout(() => { try { old.disconnect(); } catch (_) { /* */ } }, 900);
  }

  /* ───── 开关 ───── */
  function set(key, on) {
    prefs[key] = !!on;
    savePrefs();
    const a = ensure();
    const after = (fn) => { if (!a) return; if (a.state === 'running') fn(); else wake().then(fn, () => {}); };
    if (key === 'music') { if (on) after(startMusic); else stopMusic(); }
    if (key === 'sfx' && on) after(() => sfx('turn'));
  }

  // 别的窗口里关了（开了）声音：这个窗口跟着，不然音乐还在响，再动一下开关又把那边关掉的写回去（2026-12-26 刁钻测试第十四轮）。
  // 开了音乐的不当场响，等这个窗口下一次点按：两个窗口别一起放
  if (hasDom) window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try { const s = JSON.parse(e.newValue); prefs.sfx = s.sfx !== false; prefs.music = s.music !== false; } catch (_) { return; }
    if (!prefs.music) stopMusic();
  });

  /* 浏览器要先有一次点按才能出声。坑（iPhone / iPad 上的所有浏览器，包括微信、谷歌 App 里的）：
   *   ① 手指按下（pointerdown / touchstart）不算数，要等抬起（touchend）或 click 才准出声；
   *   ② 光 resume() 不一定醒，要在这一下里放一个空白的极短声音；
   *   ③ 声明成「环境音」（ambient）：和手机游戏的通行做法一样，跟着侧面静音开关走、不打断别的 App 正在放的音乐，
   *      灵动岛 / 锁屏上也不会冒出「正在播放」的喇叭。（以前声明成「播放」类，静音开关打开也出声，但灵动岛上总挂着喇叭）
   * 所以每次点按都试一次，直到音频真的跑起来（切到后台回来被系统挂起了，下一次点按也会再叫醒）。 */
  if (hasDom) {
    const unlock = () => {
      dormant = false;
      if (!prefs.sfx && !prefs.music) return;
      try { if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient'; } catch (_) { /* 老系统没有 */ }
      ticking(); setTimeout(ticking, 800);   // 音乐关着时没人看钟：每次点按看一眼，过一会儿再看一眼
      if (ctx && ctx.state === 'running') { if (prefs.music && !music) startMusic(); return; }
      const a = ensure();
      if (!a) return;
      try {
        const src = a.createBufferSource();
        src.buffer = a.createBuffer(1, 1, a.sampleRate);
        src.connect(a.destination);
        src.start(0);
      } catch (_) { /* ignore */ }
      const go = () => { if (a.state === 'running' && prefs.music) startMusic(); };
      if (a.state === 'running') go();
      else wake().then(go, () => {});
    };
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, unlock, { capture: true, passive: true }));
    const rest = () => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else wake().catch(() => {}); });
    window.addEventListener('pagehide', rest);
    window.addEventListener('pageshow', (e) => { if (e.persisted) { dormant = true; rest(); } });
  }

  window.GongzhuAudio = { sfx, duck, hush, set, prefs: () => Object.assign({}, prefs), SFX, renderMusic };
})();
