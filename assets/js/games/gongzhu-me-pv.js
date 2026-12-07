/* 拱猪 · 封面和「我的」预览（?gzcover=b，2026-12-07 UI 升级第一步，照百变小咪的封面和猫咪档案；待用户挑，默认不变）
 *  · 封面：两块淡朱红剪影从左上（猪头）、右下（黑桃）探进来；猪落下来弹一下，之后隔几秒眨眼、拱一下鼻子，点它也会拱
 *  · 左上一枚胶囊：我的头像 + 积分（金币上压着猪鼻子）。放左上是给将来微信小游戏右上角的胶囊按钮让位
 *  · 点胶囊（或菜单「战绩」）= 「我的」：头像名字卡（点头像改）、积分、七天签到，下面接原来的战绩和徽章
 * 积分、签到全是假数据（积分规则还没定），只存在本机 gz.mepv.v1，不碰真存档 */
(function (root) {
  'use strict';

  const KEY = 'gz.mepv.v1';
  const SIGN = [10, 10, 20, 20, 30, 30, 80];   // 七天签到的示意数值，等积分规则线程定
  const DAY = 86400000;
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
  function read() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* 无痕 */ }
    if (!s || typeof s.coins !== 'number') s = { coins: 1000, streak: 0, last: -1 };   // 新手先送 1000（示意）
    if (s.last >= 0 && today() - s.last > 1) s.streak = 0;   // 断签从头来
    if (s.streak >= 7 && today() !== s.last) s.streak = 0;
    return s;
  }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* 无痕 */ } }
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // 积分：金币，中间压一只猪鼻子
  const COIN = '<svg viewBox="0 0 32 32" class="gzme-coin" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#e9c66e" stroke="#a9802f" stroke-width="1.6"/>' +
    '<circle cx="16" cy="16" r="10.8" fill="none" stroke="#f7e2a6" stroke-width="1.4"/><ellipse cx="16" cy="16.6" rx="7" ry="5.2" fill="#d6a443" stroke="#a9802f" stroke-width="1.2"/>' +
    '<ellipse cx="13.4" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/><ellipse cx="18.6" cy="16.6" rx="1.3" ry="2" fill="#7c5a1c"/></svg>';
  const PEN = '<svg viewBox="0 0 24 24" class="gzme-pen" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // 背景剪影（一色；眼睛、鼻孔用纸色挖出来——整层只有 1 成透明度，纸色叠在纸上等于镂空）
  const BG_PIG = '<svg viewBox="0 0 140 122" class="gzme-s1" aria-hidden="true"><g fill="currentColor">' +
    '<path d="M44 28C37 16 38 5 47 0c-2 10 2 18 9 22Z"/><path d="M96 28c7-12 6-23-3-28 2 10-2 18-9 22Z"/><path d="M22 44 28 12 52 32Z"/><path d="M118 44 112 12 88 32Z"/>' +
    '<ellipse cx="70" cy="70" rx="53" ry="47"/></g><g fill="var(--gz-paper,#f3eee3)"><ellipse cx="52" cy="62" rx="9" ry="5.5"/><ellipse cx="88" cy="62" rx="9" ry="5.5"/>' +
    '<ellipse cx="62" cy="86" rx="4.6" ry="6.6"/><ellipse cx="78" cy="86" rx="4.6" ry="6.6"/></g></svg>';
  const BG_SPADE = '<svg viewBox="0 0 100 100" class="gzme-s2" aria-hidden="true"><path fill="currentColor" d="M50 6C62 22 86 36 86 58c0 12-10 19-20 18-5-.5-9-3-11.5-7L59 94H41l4.5-25c-2.5 4-6.5 6.5-11.5 7-10 1-20-6-20-18C14 36 38 22 50 6Z"/></svg>';

  function install(A) {
    const cover = A.cover;
    const esc = A.esc || ((x) => String(x));
    const html = document.documentElement;
    html.classList.add('gzme-on');
    cover.classList.add('gzme');

    /* ── 背景 ── */
    const bg = document.createElement('div');
    bg.className = 'gzme-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = BG_PIG + BG_SPADE;
    cover.prepend(bg);

    /* ── 猪：眼皮、鼻子分组（眨眼、拱鼻子用），落下来弹一下 ── */
    const art = cover.querySelector('.gz-cover-art');
    const NS = 'http://www.w3.org/2000/svg';
    function dressPig() {
      const svg = art.querySelector('svg');
      if (!svg || svg.dataset.me) return;
      svg.dataset.me = '1';
      const snout = svg.querySelector('ellipse[cx="70"][cy="84"]');
      if (snout) {
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'gzme-snout');
        snout.parentNode.insertBefore(g, snout);
        svg.querySelectorAll('ellipse[cy="84"]').forEach((e) => { if (e.getAttribute('cx') !== '40' && e.getAttribute('cx') !== '100') g.appendChild(e); });
      }
      const brow = svg.querySelector('path[d^="M38 47"]');
      [52, 88].forEach((cx) => {
        const lid = document.createElementNS(NS, 'ellipse');
        lid.setAttribute('cx', cx); lid.setAttribute('cy', 62); lid.setAttribute('rx', 10.5); lid.setAttribute('ry', 6.6);
        lid.setAttribute('class', 'gzme-lid');
        lid.setAttribute('style', 'fill:var(--pg-skin,#f2a9b5)');
        svg.insertBefore(lid, brow || null);   // 眉毛压在眼皮上面
      });
      art.classList.add('gzme-drop');
    }
    new MutationObserver(dressPig).observe(art, { childList: true });
    dressPig();
    // 隔几秒眨一下眼，偶尔拱一下鼻子（不在前台就不动）
    let tick = 0;
    setInterval(() => {
      if (cover.hidden || document.hidden) return;
      tick++;
      art.classList.remove('is-blink', 'is-snort'); void art.offsetWidth;
      art.classList.add(tick % 3 === 0 ? 'is-snort' : 'is-blink');
    }, 2600);
    art.addEventListener('click', () => { art.classList.remove('is-snort'); void art.offsetWidth; art.classList.add('is-snort'); });

    /* ── 左上胶囊：头像 + 积分 ── */
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'gzme-chip';
    chip.setAttribute('aria-label', '我的');
    cover.appendChild(chip);
    function paintChip() {
      const p = A.profile();
      chip.innerHTML = '<i class="gzme-av">' + (p.avatar ? A.face(p.avatar) : '我') + '</i><span class="gzme-pill">' + COIN + '<b data-coins>' + fmt(read().coins) + '</b></span>';
    }
    paintChip();
    chip.addEventListener('click', () => open());

    /* ── 「我的」：借原来的战绩面板，顶上插两张卡 ── */
    let panel = null;
    function cardsHtml() {
      const p = A.profile(), s = read(), t = today();
      const done = s.last === t;
      const cells = SIGN.map((n, i) => {
        const state = i < s.streak ? 'is-got' : (!done && i === s.streak ? 'is-today' : '');
        return '<button type="button" class="gzme-day ' + state + '"' + (state === 'is-today' ? ' data-sign' : ' tabindex="-1"') + ' aria-label="第 ' + (i + 1) + ' 天 ' + n + ' 积分">' +
          '<span class="d">' + (i + 1) + '</span>' + (state === 'is-got' ? '<span class="ok">' + CHECK + '</span>' : COIN) + '<span class="n">' + n + '</span></button>';
      }).join('');
      return '<div class="card gzme-me"><button type="button" class="gzme-big" data-edit aria-label="换头像">' + (p.avatar ? A.face(p.avatar) : '我') + '</button>' +
        '<div class="gzme-id"><button type="button" class="gzme-nick" data-edit><b>' + esc(p.nick) + '</b>' + PEN + '</button>' +
        '<span class="gzme-pill is-big">' + COIN + '<b class="n" data-coins>' + fmt(s.coins) + '</b></span></div></div>' +
        '<div class="card gzme-sign"><div class="h"><span>签到</span><small class="gzme-tip">' + (done ? '明天再来' : '') + '</small></div><div class="gzme-days">' + cells + '</div></div>';
    }
    function open() {
      const st = A.stats();
      if (!st) return;
      st.open();
      const els = document.querySelectorAll('.gzs');
      panel = els[els.length - 1];
      if (!panel) return;
      panel.classList.add('gzme-panel');
      panel.setAttribute('aria-label', '我的');
      const h = panel.querySelector('.gzs-top h2');
      if (h) h.textContent = '我的';
      const box = document.createElement('div');
      box.className = 'gzme-cards';
      box.innerHTML = cardsHtml();
      const inner = panel.querySelector('.gzs-in') || panel.querySelector('.gzs-body');
      inner.prepend(box);
      box.addEventListener('click', (e) => {
        if (e.target.closest('[data-edit]')) { panel.classList.add('is-under'); A.editProfile(); watchEdit(); return; }
        const d = e.target.closest('[data-sign]');
        if (d) sign(d, box);
      });
    }
    // 改名字头像的弹窗在面板底下一层：改的时候先把面板藏起来，弹窗关了再出来
    function watchEdit() {
      const mask = document.getElementById('gzDialogMask');
      if (!mask) return;
      const mo = new MutationObserver(() => { if (mask.hidden) { mo.disconnect(); if (panel) panel.classList.remove('is-under'); } });
      mo.observe(mask, { attributes: true, attributeFilter: ['hidden'] });
    }
    function sign(cell, box) {
      const s = read();
      if (s.last === today()) return;
      const add = SIGN[s.streak] || SIGN[0];
      s.streak += 1; s.last = today(); s.coins += add;
      write(s);
      cell.classList.remove('is-today'); cell.classList.add('is-got', 'is-stamp');
      cell.removeAttribute('data-sign');
      const c = cell.querySelector('.gzme-coin');
      if (c) c.outerHTML = '<span class="ok">' + CHECK + '</span>';
      const tip = box.querySelector('.gzme-tip');
      if (tip) tip.textContent = '明天再来';
      flyCoins(cell, box.querySelector('.gzme-pill.is-big'), s.coins - add, s.coins);
    }
    // 几枚金币从格子飞到积分上，数字跟着往上数
    function flyCoins(from, to, a, b) {
      const r0 = from.getBoundingClientRect(), r1 = to.getBoundingClientRect();
      for (let i = 0; i < 5; i++) {
        const f = document.createElement('i');
        f.className = 'gzme-fly';
        f.innerHTML = COIN;
        f.style.left = (r0.left + r0.width / 2 - 11) + 'px';
        f.style.top = (r0.top + r0.height / 2 - 11) + 'px';
        f.style.setProperty('--dx', (r1.left + 14 - r0.left - r0.width / 2) + 'px');
        f.style.setProperty('--dy', (r1.top + r1.height / 2 - r0.top - r0.height / 2) + 'px');
        f.style.animationDelay = (i * 70) + 'ms';
        document.body.appendChild(f);
        setTimeout(() => f.remove(), 900 + i * 70);
      }
      const t0 = performance.now() + 420, dur = 600;
      const step = (t) => {
        const k = Math.max(0, Math.min(1, (t - t0) / dur));
        const v = Math.round(a + (b - a) * k);
        document.querySelectorAll('[data-coins]').forEach((n) => { n.textContent = fmt(v); });
        if (k < 1) requestAnimationFrame(step);
        else to.classList.add('is-pop'), setTimeout(() => to.classList.remove('is-pop'), 400);
      };
      requestAnimationFrame(step);
    }
    function refresh() {
      paintChip();
      if (panel && panel.isConnected) {
        const box = panel.querySelector('.gzme-cards');
        if (box) box.innerHTML = cardsHtml();
      }
    }
    return { open, refresh };
  }

  root.GongzhuMePv = { install };
})(window);
