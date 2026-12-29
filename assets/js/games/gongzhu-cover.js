/* 拱猪 · 封面（2026-11-22 用户在三版预览里挑了甲，照百变小咪）：
 *  · 点「单机」从底下升起设置单（横屏是右侧抽屉），封面标题插画原地不动：有存档时顶上一张「接着打」卡（四个头像 + 累计分），
 *    机器人三位（点头像单独换档，名字头像跟着档位换）、档位三格、出牌限时、一盘到哪结束、玩法变体、开始 / 新开一盘（有存档要点两下）
 *  · 点「联机」同款单子：创建房间、房号 + 加入、只观战（上次的房间还在时「联机」= 回到房间，不走单子）
 *  · 标题插画钉在固定高度、主按钮一样高、横屏左右两栏（左插画右按钮）
 * 选项即点即存进 settings（和局内「设置」同一份）。gongzhu.js 启动时调 install，把要用的几样递过来 */
(function () {
  'use strict';

  function install(A) {
    const S = A.settings;
    const cover = A.cover;
    const inner = cover.querySelector('.gz-cover-inner');
    const esc = A.esc;
    cover.classList.add('gzc');
    // 开局单居中对称（2026-12-07 用户提、看过预览说好看，默认；?gzsheet=0 回旧版）：左边那列小图标挪到每一组正上方，夹在两道细线中间，选项全宽居中。
    // 同时机器人头像下不再挂难度小签（用户：难度已经在下面选了，多此一举），也就不再点头像单独换档——三家都跟着选的难度
    const CENTER = new URLSearchParams(location.search).get('gzsheet') !== '0';
    const HOME_B = new URLSearchParams(location.search).get('gzhome') !== '0';
    /* ?gzgo=a|b|c|d（2026-12-11 用户嫌「回到房间」卡右上黑圆箭头不好看，预览几种）：
     * a 不要底、一枚朱红细尖角 / b 朱红细圈 + 尖角 / c 标题后面一支金色长箭头，轻轻往右探 / d 卡片右边撕票口：虚线隔开一截，里面一枚尖角。不带参数照旧 */
    // 2026-12-11 用户挑 d、不要虚线：设为默认；?gzgo=0 回黑圆箭头，a / b / c 仍可看
    const GZGO = (() => { const v = new URLSearchParams(location.search).get('gzgo'); return v === '0' ? '' : 'd'; })();   // 2026-12-15 落选的 a / b / c 已删
    if (GZGO) document.documentElement.classList.add('gzgo-' + GZGO);   // 有存档：左下「继续」、「新开一盘」右缩（见 gongzhu.js HOME_B）
    if (CENTER) { document.documentElement.classList.add('gzc-center'); if (S.botTiers) { delete S.botTiers; A.saveSettings(); } }

    // 版式：插画 + 标题 + 进度条收进左（上）一块，按钮那些收进右（下）一块——竖屏上下、横屏左右
    // 2026-12-23 起页面里直接写好了这两块（index.html 首屏）：有就用现成的，别再搬——搬动会让标题落下来的动画重播一遍
    let head = inner.querySelector('.gzc-head'), side = inner.querySelector('.gzc-side');
    if (!head || !side) {
      head = document.createElement('div');
      head.className = 'gzc-head';
      side = document.createElement('div');
      side.className = 'gzc-side';
      [...inner.children].forEach((x) => {
        (x.matches('.gz-cover-art, .gz-cover-title, .gz-cover-load') ? head : side).appendChild(x);
      });
      inner.appendChild(head);
      inner.appendChild(side);
    }

    /* ───── 选项 ───── */
    // ?gzpol=b（2026-12-08 用户）：限时改成 10 秒 / 20 秒 / 不限时（同百变小咪）
    const POL = new URLSearchParams(location.search).get('gzpol') !== '0';
    // ?gztime=b（2026-12-11 用户同意）：单机不让选思考时间，一律不限时（对着机器人没人等）；联机房间的限时不动
    const TIME_B = new URLSearchParams(location.search).get('gztime') !== '0';   // 已默认上线，?gztime=0 回旧版
    const SEC_OPTS = POL ? [[10, '10 秒'], [20, '20 秒'], [0, '不限时']] : [[20, '20 秒'], [30, '30 秒'], [0, '不限时']];
    if (POL && !SEC_OPTS.some(([v]) => v === (S.turnSec | 0))) S.turnSec = 20;   // 以前选过 30 秒：归到 20 秒
    const TIER_OPTS = A.TIER_ORDER.map((k) => [k, A.TIER_LABELS[k]]);
    const END_OPTS = A.RULE_UI.find((x) => x[0] === 'end')[2];
    const VARIANT_ROWS = A.RULE_UI.filter((x) => x[0] !== 'end');
    let tierTouched = false;
    const getOpt = (k) => (k === 'tier' ? S.tier : k === 'sec' ? (S.turnSec | 0) : S.rules[k]);
    function setOpt(k, v) {
      if (k === 'tier') { S.tier = v; delete S.botTiers; tierTouched = true; pend = null; }   // 名字头像跟着档位走：三位换成新档的人
      else if (k === 'sec') S.turnSec = v;
      else S.rules = A.R.normalizeRules(Object.assign({}, S.rules, { [k]: v }));
      A.saveSettings();
    }
    const optsOf = (k) => (k === 'tier' ? TIER_OPTS : k === 'sec' ? SEC_OPTS : A.RULE_UI.find((x) => x[0] === k)[2]);
    function segHtml(k) {
      const opts = optsOf(k);
      const pressed = (v) => (k === 'tier' && botTierMixed() ? false : getOpt(k) === v);
      return '<div class="gz-seg gzc-seg' + (opts.length > 3 ? ' is-4' : '') + '" role="group">' +
        opts.map(([v, t], i) => '<button type="button" data-cvk="' + k + '" data-cvi="' + i + '" aria-pressed="' + pressed(v) + '">' + t + '</button>').join('') + '</div>';
    }
    /* 少写字（2026-12-07 用户同意上线，默认；?gzicon=0 回旧版）：左边的「机器人 / 限时 / 终点」换成线条小图标（字留给读屏） */
    const ICON_B = new URLSearchParams(location.search).get('gzicon') !== '0';
    const ROW_IC = {
      '机器人': '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.5"/><circle cx="12" cy="4" r="1.2"/><path d="M9.3 13h.01M14.7 13h.01"/><path d="M3 12.5v3M21 12.5v3"/>',
      '限时': '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3.5h4M18.2 6.8l1.3-1.3"/>',
      '终点': '<path d="M6 21V4"/><path d="M6 4.5h12v8H6"/><path d="M10 4.5v8M14 4.5v8M6 8.5h12" stroke-width="1.2"/>',
      '明牌': '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M8.6 12s1.4-2.4 3.4-2.4 3.4 2.4 3.4 2.4-1.4 2.4-3.4 2.4-3.4-2.4-3.4-2.4Z"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
      '红桃': window.GZIC.p.hearts,
    };
    // 「对家组队」预览（?gzteam=b，gongzhu-team-pv.js）；没带开关时 A.team 是 null
    const TM = A.team, team = () => !!(TM && S.team);
    const free = () => team() && !TM.paid;   // 组队关掉猪币时（?gztmc=0）：不看门槛、不写门票
    if (TM) TM.deck({ cover, sheep: A.sheep, on: team, set: (v) => { S.team = v; pend = null; A.saveSettings(); if (A.redot) A.redot(); } });   // 主页面那叠玩法牌：停在哪张就是哪种玩法
    const row = (label, html) => '<div class="gzc-row"><span class="gzc-k">' +
      (ICON_B && ROW_IC[label] ? '<svg class="gzc-ic" viewBox="0 0 24 24" role="img" aria-label="' + label + '"><title>' + label + '</title>' + ROW_IC[label] + '</svg>' : label) +
      '</span><div class="gzc-v">' + html + '</div></div>';

    /* ───── 机器人（点某个头像单独换档）─────
     * 先把这一盘要来的三位摆出来（名字、头像抽好），开局就用这三位；各自换过档就记在 settings.botTiers */
    let pend = null;
    const pendBots = () => pend || (pend = A.drawBots(S.tier) || []);
    // 单独换了档的那一位：从新档的名字 / 头像里另抽一位（不和另两位撞）
    function redrawBot(i, tier) {
      const others = pendBots().filter((_, j) => j !== i);
      const pool = (A.drawBots(tier) || []).concat(A.drawBots(tier) || []);
      const pick = pool.find((b) => others.every((o) => o.nick !== b.nick && o.avatar !== b.avatar));
      if (pick) pend[i] = pick;
    }
    const botTier = (i) => (S.botTiers && S.botTiers[i]) || S.tier;
    const botTierMixed = () => !!(S.botTiers && S.botTiers.some((t, i) => t && botTier(i) !== S.tier));
    function botsHtml() {
      return '<div class="gzc-bots' + (TM ? ' has-mate' : '') + '">' + pendBots().map((b, i) =>
        '<button type="button" class="gzc-bot" data-cv="bot" data-i="' + i + '" aria-label="' + esc(b.nick) + '：' + A.TIER_LABELS[botTier(i)] + '">' +
        '<i class="gzc-av">' + (team() ? TM.dress(A.face(b.avatar), i === 1 ? 0 : 1) : A.face(b.avatar)) + '</i>' + '<span class="gzc-tier t-' + botTier(i) + '">' + A.TIER_LABELS[botTier(i)] + '</span></button>').join('') + '</div>';
    }
    function botsForStart() {
      const b = pendBots();
      if (b.length !== 3) return null;
      const mixed = botTierMixed();
      const out = b.map((x, i) => Object.assign({ nick: x.nick, avatar: x.avatar }, mixed ? { tier: botTier(i) } : {}));
      pend = null;   // 下一盘再抽新的三位
      return out;
    }

    /* ───── ?gzecon=b 积分场：档位三格换成三个场次（入门 / 普通 / 高手），各写每局入场；余额不到门槛的上锁、写门槛，点了弹「积分不够」 ───── */
    const E = () => (A.econ ? A.econ() : null);
    const fmtN = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    function roomsHtml() {
      const ec = E(), I = { lock: ec.lockIc, coin: ec.coin };
      return '<div class="gzc-rooms" role="group" aria-label="场次">' + TIER_OPTS.map(([k, t]) => {
        const R = ec.ROOMS[k], lock = !free() && ec.locked(k);
        // 2026-12-07 用户：卡上只写场名（不标价）；门槛不够的照样能点选，只是「开始」变灰、写门槛；花多少写在「开始」上
        return '<button type="button" class="gzc-room' + (lock ? ' is-lock' : '') + '" data-room="' + k + '" aria-pressed="' + (S.tier === k) + '"><b>' + t + '</b>' +
          (lock ? '<i class="gzc-room-lk" aria-label="未到门槛">' + (I.lock || '') + '</i>' : '') + '</button>';
      }).join('') + '</div>';
    }
    // 「开始」下面那行小字：入门不写；普通 / 高手写每局金币；没到门槛 → 变灰、写门槛
    function startTag() {
      if (free()) return { off: false, html: '' };
      const ec = E(), R = ec.ROOMS[S.tier] || ec.ROOMS.normal;
      if (ec.locked(S.tier)) {
        // ?gzrelief=b（2026-12-12 用户）：「开始」照常红色，下面写这一场的门槛；点了弹救济粮卡（变灰了没人会去点，救济粮是福利）
        if (ec.relief) return { off: false, short: true, html: '<span class="gzc-tk">门槛</span>' + ec.coin + fmtN(R.min) };
        return { off: true, html: ec.lockIc + fmtN(R.min) };
      }
      const f = ec.fee(S.tier, econN());
      // ?gzpol=b（2026-12-08）：前面写「门票」，免得以为这一盘一共就花这么多（每局还有输赢）
      return { off: false, html: f ? (POL ? '<span class="gzc-tk">门票</span>' : '') + ec.coin + fmtN(f) : '' };
    }
    function paintStart(root) {
      const btn = (root || sheet || cover).querySelector('.gzc-start');
      if (!btn || !E()) return;
      const t = startTag(), sm = btn.querySelector('small');
      btn.classList.toggle('is-off', t.off);
      if (TM) btn.classList.toggle('is-team', free());
      btn.classList.toggle('is-short', !!t.short);
      btn.setAttribute('aria-disabled', String(t.off));
      if (sm && !btn.classList.contains('is-armed')) { sm.innerHTML = t.html; sm.classList.add('gzc-cost'); }
    }
    // 领了救济粮回来：够得着的场次上那把小锁跟着摘掉（2026-12-26：收门票那一下单子还在眼前，锁还挂着就怪了）
    function unlock() {
      const box = E() && sheet && sheet.querySelector('.gzc-rooms');
      if (box && box.querySelectorAll('.is-lock').length !== TIER_OPTS.filter(([k]) => !free() && E().locked(k)).length) box.outerHTML = roomsHtml();
    }
    addEventListener('gz-coins', () => { try { paintStart(); unlock(); } catch (_) { /* 封面还没摆好 */ } });   // ?gzrelief=b：领了救济粮 / 签到，「开始」跟着变
    /* 积分场的终点（2026-12-07 用户定）：局数 1 / 3 / 6 / 9（默认 6）+ 一个「±1000 提前结束」的开关；入场跟着局数变，所以改了要重画「开始」 */
    const econN = () => (E().ROUND_OPTS.includes(S.econN) ? S.econN : 6);
    function econEndHtml() {
      const n = econN();
      return '<div class="gzc-ecend"><div class="gz-seg gzc-seg" role="group" aria-label="局数">' +
        E().ROUND_OPTS.map((x) => '<button type="button" data-ecn="' + x + '" aria-pressed="' + (x === n) + '">' + x + ' 局</button>').join('') + '</div>' +
        // 2026-12-16 用户：单机不要「±1000 提前结束」（每局都当场结算，提前停既止不了损也没意义），固定打满局数；?gzexp=0 回旧
        (A.expB ? '' : '<button type="button" class="gzc-early" data-ecearly aria-pressed="' + !!S.econEarly + '"><i aria-hidden="true"></i>±1000 提前结束</button>') + '</div>';
    }
    // 明牌（2026-12-16 用户）：单独一栏，图标分割线 + 「明牌 / 不明牌」两格，同房间规则弹窗
    function expSegHtml() {
      return '<div class="gz-seg gzc-seg gzc-expseg" role="group" aria-label="明牌">' +
        [['1', '明牌'], ['0', '无明牌']].map(([v, t]) => '<button type="button" data-ecexp="' + v + '" aria-pressed="' + (!!S.expose === (v === '1')) + '">' + t + '</button>').join('') + '</div>';
    }
    // 红桃怎么算（2026-12-29 用户）：排法同明牌那一栏
    function heartSegHtml() {
      return '<div class="gz-seg gzc-seg gzc-expseg" role="group" aria-label="红桃">' +
        A.RULE_UI.find((x) => x[0] === 'hearts')[2].map(([v, t]) => '<button type="button" data-echt="' + v + '" aria-pressed="' + (S.hearts === v) + '">' + t + '</button>').join('') + '</div>';
    }
    /* ?gzsr=b（2026-12-29 用户：单机、联机挑规则要一个样子）：终点 / 明牌 / 红桃换成联机「房间规则」那种小牌（同一套 .gzrs-* 和小牌画法），明牌和红桃并一排、中间一道竖线。
     * 选项、默认值、存在哪都没变；档位那四格不动 */
    const srv = new URLSearchParams(location.search).get('gzsr'), SR = (srv === 'b' || srv === 'c') && !!A.ruleFace;
    if (SR && srv === 'c') document.documentElement.classList.add('gzsr-c');   // c：选中的档位也描朱红边
    function ruleCardsHtml() {
      const sec = (k, label, opts) => '<div class="gzrs-sec is-' + k + '"><div class="gzl-sec" aria-hidden="true"><svg viewBox="0 0 24 24">' + A.ruleIc[k] + '</svg></div>' +
        '<div class="gzrs-row is-n' + opts.length + '" role="group" aria-label="' + label + '">' +
        opts.map(([data, v, t, on]) => '<button type="button" class="gzrs-o" ' + data + ' aria-pressed="' + on + '">' + A.ruleFace(k, v, t) + '</button>').join('') + '</div></div>';
      return '<div class="gzrs-pick gzsr-pick">' +
        sec('end', '局数', E().ROUND_OPTS.map((x) => ['data-ecn="' + x + '"', 'rounds' + x, x + ' 局', x === econN()])) +
        sec('expose', '明牌', [[true, '明牌'], [false, '无明牌']].map(([v, t]) => ['data-ecexp="' + (v ? 1 : 0) + '"', v, t, !!S.expose === v])) +
        sec('hearts', '红桃', A.RULE_UI.find((x) => x[0] === 'hearts')[2].map(([v, t]) => ['data-echt="' + v + '"', v, t, S.hearts === v])) + '</div>';
    }
    function pickRule(b) {
      const d = b.dataset;
      if (d.ecn) S.econN = +d.ecn; else if (d.ecexp) S.expose = d.ecexp === '1'; else S.hearts = d.echt;
      A.saveSettings();
      b.parentElement.querySelectorAll('.gzrs-o').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (d.ecn) paintStart(b.closest('.gzc-sheet') || cover);   // 门票跟着局数变
    }
    function econEnd(b) {
      if (b.classList.contains('gzrs-o')) { pickRule(b); return; }
      if ('echt' in b.dataset) {
        S.hearts = b.dataset.echt;
        A.saveSettings();
        const sg = b.closest('.gzc-expseg');
        if (sg) sg.outerHTML = heartSegHtml();
        return;
      }
      if ('ecexp' in b.dataset) {
        S.expose = b.dataset.ecexp === '1';
        A.saveSettings();
        const sg = b.closest('.gzc-expseg');
        if (sg) sg.outerHTML = expSegHtml();
        return;
      }
      if (b.dataset.ecn) S.econN = +b.dataset.ecn; else S.econEarly = !S.econEarly;
      A.saveSettings();
      const root = b.closest('.gzc-sheet') || cover;
      const box = root.querySelector('.gzc-ecend');
      if (box) box.outerHTML = econEndHtml();
      paintStart(root);
    }
    function pickRoom(k, root) {
      setOpt('tier', k);
      root = root || sheet || cover;
      paintStart(root);
      const box = root.querySelector('.gzc-rooms');
      if (box) box.outerHTML = roomsHtml();
      const bots = root.querySelector('.gzc-bots');
      if (bots) bots.outerHTML = botsHtml();
    }

    /* ───── 存档：接着打第 N 局（四个头像 + 累计分的小条，少写字）───── */
    const saved = () => { const m = A.saved(); return m && (m.round || m.last) ? m : null; };
    const fmt = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');
    function stripHtml(m) {
      const t = m.totals || [0, 0, 0, 0];
      const me = A.me && A.me();   // 单机身份预览（?gzmenu=me-*）：我也换成矢量头像
      const faces = ['<i class="gzc-av is-me">' + (me && me.face.startsWith('svg:') ? A.face(me.face.slice(4)) : '我') + '</i>'].concat((m.bots || []).map((b) => '<i class="gzc-av">' + A.face(b.avatar) + '</i>'));
      return '<span class="gzc-strip">' + faces.map((f, i) => '<span class="gzc-pl">' + f + '<b class="' + (t[i] < 0 ? 'neg' : t[i] > 0 ? 'pos' : '') + '">' + fmt(t[i]) + '</b></span>').join('') + '</span>';
    }
    function resumeHtml(m) {
      return '<button type="button" class="gzc-resume" data-cv="resume"><span class="gzc-rtx"><b>接着打</b><small>第 ' + m.roundNo + ' 局</small></span>' +
        stripHtml(m) + '<i class="gzc-go" aria-hidden="true"></i></button>';
    }
    function doResume() {
      const m = A.saved();
      if (!m) return;
      // 积分场的盘场次、对手都在开局时定死了：单子上点过别的场次只管新开的那一盘（2026-12-22 边界排查）
      if (tierTouched && m.bots && !m.econ && !m.team) { const fresh = A.drawBots(S.tier); if (fresh) m.bots = fresh; tierTouched = false; }   // 刚改过档位：接着打的这一盘也换成这一档的三位
      A.resume(m);
    }
    // 有存档时「新开一盘」要点两下：第一下变成「确定新开？」，3 秒内再点才开（一盘拱猪很长，别一碰就没了）
    function armNew(btn) {
      if (!saved()) return true;
      if (btn.classList.contains('is-armed')) return Date.now() - btn._armAt > 400;   // 手快连点两下不算确认：字刚换成「确定新开？」还没看见（2026-12-22 边界排查）
      btn._armAt = Date.now();
      btn.classList.add('is-armed');
      const b = btn.querySelector('b'), sm = btn.querySelector('small');
      const old = [b.textContent, sm ? sm.textContent : ''];
      b.textContent = '确定新开？';
      if (sm) sm.textContent = HOME_B ? '' : '上一盘作废';
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { btn.classList.remove('is-armed'); b.textContent = old[0]; if (sm) sm.textContent = old[1]; paintStart(); }, 3000);
      return false;
    }
    function doNew(btn) {
      if (E() && !free() && E().locked(S.tier)) {
        E().low(S.tier, (k) => pickRoom(k || 'easy'), () => doNew(btn)); return;
      }   // ?gzrelief=b：救济粮领够了「开始」= 再点一次开始
      if (E() && S.botTiers) { delete S.botTiers; pend = null; }   // 积分场：三家都是这一场的档位
      const m = saved();
      // 没打完的那盘先按中途离开结算，再替玩家点一次「开始」：结完余额可能不够这一场了要重新判。隔两帧 = 等重画的单子落稳
      if (m && A.quitSolo && A.quitSolo(m, () => {
        const nb = redrawSolo(btn);
        requestAnimationFrame(() => requestAnimationFrame(() => nb.click()));
      })) return;
      if (!armNew(btn)) return;
      const go = () => { const x = !m && saved(); if (x) A.resume(x); else A.fresh(botsForStart()); };   // 动画演着时别的窗口先开了一盘：接那一盘
      if (A.feeFx) A.feeFx(btn.closest('.gzc-mask'), btn, cover.querySelector(':scope > .gzme-chip'), go); else go();   // 收门票：猪币从左上余额流进「开始」，涨满再进牌桌
    }

    // 上一盘结掉了：单子上「继续对局」那张卡撤掉，返回重画后的「开始」键
    function redrawSolo(btn) {
      const body = btn.closest('.gzc-body');
      if (!body) return btn;
      body.innerHTML = soloHtml(); paintStart(body); bindSwipe(body);
      return body.querySelector('[data-cv="new"]') || btn;
    }

    /* ───── 联机：创建 / 房号 / 加入 / 观战 同一层 ───── */
    /* ?gzleave=b（2026-12-10 用户）：记着一个房间（点过「回到主页面」）时，单子最上面一张「回到房间」帖子——
     * 左边是房间里那张名帖缩小版（房号），右边「回到房间」+ 四家头像和累计分（用户不要说明小字），整张都能点。
     * 头像和分先画记着的那份（lr.seats，见 gongzhu.js homeRoomInfo），问到新的再换有变的那几格 */
    const seatHtml = (p) => !p ? '<span class="gzlv-pl"><i class="gzlv-av is-empty"></i></span>'
      : '<span class="gzlv-pl"><i class="gzlv-av' + (p.me ? ' is-me' : '') + '">' + (p.face.startsWith('svg:') ? (p.tm && TM ? TM.dress(A.face(p.face.slice(4)), p.tm - 1) : A.face(p.face.slice(4))) : esc(p.face)) + '</i>' +
        (p.total != null ? '<b class="' + (p.total < 0 ? 'neg' : p.total > 0 ? 'pos' : '') + '">' + fmt(p.total) + '</b>' : '') + '</span>';
    const seatsHtml = () => ((A.liveRoom() || {}).seats || [null, null, null, null]).map(seatHtml);
    function backHtml() {
      const lr = A.leaveB && A.liveRoom();
      if (!lr) return '';
      const card = '<button type="button" class="gzlv-back" data-cv="backroom">' +
        '<span class="gzlv-tag"><small>房间</small><b>' + esc(lr.code) + '</b></span>' +
        '<span class="gzlv-mid"><b>回到房间</b>' + (GZGO === 'd' ? '' : '<i class="gzlv-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + 'M9.5 6l6 6-6 6' + '"/></svg></i>') +
        '<span class="gzlv-faces">' + seatsHtml().join('') + '</span></span>' +
        (GZGO === 'd' ? '<i class="gzlv-stub" aria-hidden="true"><svg viewBox="0 0 16 44"><path d="M4 5l8 17-8 17"/></svg></i>' : '') + '</button>' +
        '<div class="gzc-or gzlv-or"><span>或</span></div>';
      // ?gzswipe=b：卡片下面垫一颗「清除」，左滑露出来
      return A.swipeB ? card.replace(/^<button/, '<div class="gzlv-swipe"><button type="button" class="gzlv-clear" data-cv="clearroom" tabindex="-1"><span>清除</span></button><button')
        .replace('</button><div class="gzc-or', '</button></div><div class="gzc-or') : card;
    }
    async function fillBack(body) {
      const card = body.querySelector('.gzlv-back');
      if (!card || !A.homeRoomInfo) return;
      const was = seatsHtml();   // 卡上这会儿画着的
      const info = await A.homeRoomInfo();
      if (!info || !card.isConnected) return;
      if (info.gone && A.swipeB) { A.forgetHomeRoom(true); dropCard(card, false); return; }   // ?gzswipe=b：房间没了就不留卡
      if (info.gone) { card.classList.add('is-gone'); return; }   // 房间散了：卡片变灰、点不动（2026-12-10 用户：不要说明小字）
      if (info.players) {
        const now = info.players.map(seatHtml), box = card.querySelector('.gzlv-faces');
        now.forEach((h, i) => { if (h !== was[i]) box.children[i].outerHTML = h; });
      }
    }
    /* ───── ?gzswipe=b：「回到房间」卡左滑清除（照苹果通知）─────
     * 横着拖才算（竖着拖留给单子下拉收起 / 滚动）。松手时：甩得快、或者拖过卡宽的 55% → 整张滑走删掉；
     * 拖过「清除」一半宽 → 停在露出「清除」的位置，点「清除」删、点卡片或别处收回；不够 → 弹回。 */
    const CLEAR_W = 84, CLEAR_GAP = 8;
    function setX(wrap, x, anim) {
      const card = wrap.querySelector('.gzlv-back'), clr = wrap.querySelector('.gzlv-clear');
      card.style.transition = clr.style.transition = anim ? '' : 'none';
      card.style.transform = x ? 'translateX(' + x + 'px)' : '';
      // 「清除」跟着露出来的那截长：不到按钮宽时从右边淡进，拖得更远就一直撑满露出的空
      const open = Math.max(0, -x - CLEAR_GAP);
      clr.style.width = Math.max(CLEAR_W, open) + 'px';
      clr.style.opacity = Math.min(1, open / CLEAR_W).toFixed(3);
      wrap.classList.toggle('is-far', -x > wrap.clientWidth * 0.55);
    }
    function dropCard(card, slide) {
      const wrap = card.closest('.gzlv-swipe') || card;
      const or = wrap.nextElementSibling && wrap.nextElementSibling.classList.contains('gzlv-or') ? wrap.nextElementSibling : null;
      const go = () => {
        if (reduce()) { wrap.remove(); if (or) or.remove(); return; }
        [wrap, or].forEach((x) => { if (!x) return; x.style.height = x.offsetHeight + 'px'; x.style.overflow = 'hidden'; void x.offsetHeight; x.classList.add('gzlv-fold'); x.style.height = '0px'; });
        setTimeout(() => { wrap.remove(); if (or) or.remove(); }, 260);
      };
      if (slide && !reduce() && wrap.classList.contains('gzlv-swipe')) { wrap.classList.add('is-far'); setX(wrap, -wrap.clientWidth - 20, true); setTimeout(go, 220); }
      else go();
    }
    function clearRoom(wrap) {
      if (wrap.dataset.gone) return;
      wrap.dataset.gone = '1';
      if (wrap.dataset.kind === 'solo') {
        const card = wrap.querySelector('[data-seed]');
        if (A.forgetSolo(card && card.dataset.seed) === false) { redrawSolo(wrap); return; }   // 别的窗口已经丢掉卡上这盘、另开了一盘：换成那一盘的卡，不替他丢
        const body = wrap.closest('.gzc-body'), st = body && body.querySelector('.gzc-start b'), rooms = body && body.querySelector('.gzc-rooms');
        if (st) { st.textContent = '开始'; paintStart(body); }
        if (rooms) rooms.outerHTML = roomsHtml();   // 刚结完账，余额可能不够原来那一场了
      } else A.forgetHomeRoom();
      dropCard(wrap.querySelector('.gzlv-back'), true);
    }
    function bindSwipe(body) {
      const wrap = body.querySelector('.gzlv-swipe');
      if (!wrap) return;
      let x0 = 0, y0 = 0, base = 0, x = 0, mode = null, pid = null, track = [];
      const openX = -(CLEAR_W + CLEAR_GAP);
      const back = () => { x = 0; setX(wrap, 0, true); wrap.classList.remove('is-open'); };
      wrap.addEventListener('pointerdown', (e) => {
        if (wrap.dataset.gone || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.gzlv-clear')) return;
        pid = e.pointerId; x0 = e.clientX; y0 = e.clientY; base = x; mode = null; track = [[performance.now(), e.clientX]];
      });
      wrap.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pid) return;
        const dx = e.clientX - x0, dy = e.clientY - y0;
        if (!mode) {
          if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { mode = 'h'; try { wrap.setPointerCapture(pid); } catch (_) { /* ignore */ } }
          else if (Math.abs(dy) > 8) { mode = 'v'; pid = null; return; }
          else return;
        }
        e.preventDefault();
        let nx = base + dx;
        if (nx > 0) nx = nx / 4;   // 往右拖：一点点橡皮筋
        x = nx; setX(wrap, x, false);
        track.push([performance.now(), e.clientX]); if (track.length > 6) track.shift();
      });
      const end = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        if (mode !== 'h') return;
        wrap.dataset.dragged = '1'; setTimeout(() => { delete wrap.dataset.dragged; }, 0);   // 拖完那一下不算点
        const a = track[0], b = track[track.length - 1];
        const v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]);   // px/ms，负 = 往左
        const w = wrap.clientWidth;
        if (e.type !== 'pointercancel' && ((v < -0.8 && x < -40) || x < -w * 0.55)) { clearRoom(wrap); return; }
        x = (v > 0.4) ? 0 : (x < openX / 2 ? openX : 0);
        setX(wrap, x, true);
        wrap.classList.toggle('is-open', !!x);
      };
      wrap.addEventListener('pointerup', end);
      wrap.addEventListener('pointercancel', end);
      // 拖完松手、或者「清除」露着时点卡片：只收回，不进房间
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('.gzlv-clear')) { e.stopPropagation(); clearRoom(wrap); return; }
        if (wrap.dataset.dragged || x) { e.stopPropagation(); e.preventDefault(); if (!wrap.dataset.dragged) back(); }
      }, true);
      // 露着「清除」时点单子别处：收回
      const bd = wrap.closest('.gzc-body');
      if (bd._gzlvOut) bd.removeEventListener('pointerdown', bd._gzlvOut, true);
      bd._gzlvOut = (e) => { if (x && !wrap.contains(e.target)) back(); };
      bd.addEventListener('pointerdown', bd._gzlvOut, true);
    }
    function onlineHtml() {
      return backHtml() + '<button type="button" class="gz-cover-btn is-primary" data-cv="create"><b>创建房间</b><small>邀请朋友来</small></button>' +
        '<div class="gzc-or"><span>或</span></div>' +
        '<div class="gzc-join"><input class="gz-input gzc-code" data-cv-code inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="4 位房号" aria-label="房号">' +
        '<button type="button" class="gz-cover-btn" data-cv="join"><b>加入</b></button></div>' +
        '<p class="gzc-err" data-cv-err hidden></p>' +
        '<button type="button" class="gz-cover-link gzc-watch" data-cv="watch">只观战</button>';
    }
    function bindOnline(root) {
      const code = root.querySelector('[data-cv-code]');
      code.addEventListener('input', () => { code.value = code.value.replace(/\D/g, '').slice(0, 4); });
      code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); join(root, 'play'); } });
    }
    // 单子贴着屏幕底，多 / 少一行红字时顶边会猛地一跳：变高就从旧高度滑上来，变矮就先垫着旧高度再收下去（2026-12-27 刁钻测试第五十八轮）
    let sizeFx = null;
    function sayErr(root, msg) {
      const err = root.querySelector('[data-cv-err]'), sh = err.closest('.gzc-sheet');
      const put = () => { if (msg) err.textContent = msg; err.hidden = !msg; };
      if (!sh || err.hidden === !msg || reduce()) { put(); return; }
      const y = sh.getBoundingClientRect().top;
      if (sizeFx) sizeFx.cancel();
      put();
      const d = sh.getBoundingClientRect().top - y, pb = parseFloat(getComputedStyle(sh).paddingBottom) || 0;
      if (Math.abs(d) < 2) return;
      sizeFx = sh.animate(d > 0 ? [{ paddingBottom: pb + d + 'px' }, { paddingBottom: pb + 'px' }] : [{ transform: 'translateY(' + -d + 'px)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.3,.8,.4,1)' });
    }
    let joining = false;
    async function join(root, mode) {
      if (joining) return;
      const code = root.querySelector('[data-cv-code]');
      const c = code.value.trim();
      if (!/^\d{4}$/.test(c)) { sayErr(root, '房号是 4 位数字'); code.focus(); return; }
      joining = true;
      try { await A.joinByCode(c, mode); }
      catch (e) { const msg = e && e.error === 'tutorial' ? '先打完或跳过教程，再开联机' : A.formErr ? A.formErr(e) : A.NET.message(e); sayErr(root, msg); }
      finally { joining = false; }
    }

    /* ───── 单机设置单的内容 ───── */
    const soloRows = () => row('机器人', botsHtml() + (E() ? roomsHtml() : segHtml('tier'))) +
      (TIME_B ? '' : row('限时', segHtml('sec'))) +
      (SR && A.expB && E() ? ruleCardsHtml() : row('终点', E() ? econEndHtml() : segHtml('end')) +
      (A.expB && E() ? row('明牌', expSegHtml()) + row('红桃', heartSegHtml()) : '')) +
      (HOME_B ? '' : '<button type="button" class="gz-cover-link gzc-more" data-cv="variants">玩法变体</button>');   // ?gzhome=b：玩法变体拿掉（2026-12-07 用户）
    /* ?gzres=a|b|c（2026-12-12 用户嫌开局单左下「继续」太素，预览）：
     * a 原位置 · 小票：米白卡底 + 金色内框（同联机「回到房间」卡），两行「继续 / 第 N 局 · 共 M 局」，左边一枚朱红圆播放钮
     * b 原位置 · 头像：四家小头像叠成一排 + 「继续 · 第 N 局」
     * c 卡片：单子最上面一张「继续对局」卡（照「回到房间」卡：左红签局数、中间四家头像 + 累计分、右边尖角），
     *   下面一行不画线的小字「或新开一盘」，再往下才是新开一盘的设置；底下只剩「新开一盘」一颗 */
    // 2026-12-12 用户挑 c（标题「继续对局」、小字「或新开一盘」）并说上线：设为默认；?gzres=0 回旧版，a / b 仍可看
    const GZRES = (() => { const v = new URLSearchParams(location.search).get('gzres'); return v === '0' ? '' : 'c'; })();   // 2026-12-15 落选的 a / b 已删
    if (GZRES) document.documentElement.classList.add('gzres-' + GZRES);
    const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5Z"/></svg>';
    const ofN = (m) => (m.team ? m.team.n : m.econ && m.econ.n ? m.econ.n : 0);
    function facesOf(m) {
      const me = A.me && A.me();
      return ['<i class="gzc-av is-me">' + (me && me.face.startsWith('svg:') ? A.face(me.face.slice(4)) : '我') + '</i>']
        .concat((m.bots || []).map((b) => '<i class="gzc-av">' + A.face(b.avatar) + '</i>'));
    }
    function res2Html(m) {
      const lab = ' aria-label="接着打第 ' + m.roundNo + ' 局"';
      return '<button type="button" class="gz-cover-btn gzc-res2" data-cv="resume"' + lab + '>' + PLAY + '<b>继续</b></button>';
    }
    function resCardHtml(m) {
      const t = m.totals || [0, 0, 0, 0];
      return '<button type="button" class="gzlv-back gzres-card" data-cv="resume" data-seed="' + m.seed + '" aria-label="接着打第 ' + m.roundNo + ' 局">' +
        '<span class="gzlv-tag"><small>第</small><b>' + m.roundNo + (ofN(m) ? '<em>/' + ofN(m) + '</em>' : '') + '</b><small>局</small></span>' +
        '<span class="gzlv-mid"><b>继续对局</b><span class="gzlv-faces">' +
        facesOf(m).map((f, i) => '<span class="gzlv-pl">' + f.replace('gzc-av', 'gzlv-av') + '<b class="' + (t[i] < 0 ? 'neg' : t[i] > 0 ? 'pos' : '') + '">' + fmt(t[i]) + '</b></span>').join('') +
        '</span></span><i class="gzlv-stub" aria-hidden="true"><svg viewBox="0 0 16 44"><path d="M4 5l8 17-8 17"/></svg></i></button>' +
        '<div class="gzc-or gzlv-or gzres-or"><span>或新开一盘</span></div>';
    }
    // 2026-12-13 用户：单机「继续对局」卡也能左滑清除（同「回到房间」卡），清掉 = 这一盘存档作废
    const swipeSolo = (html) => (A.swipeB && A.forgetSolo ? html.replace(/^<button/, '<div class="gzlv-swipe" data-kind="solo"><button type="button" class="gzlv-clear" tabindex="-1"><span>清除</span></button><button')
      .replace('</button><div class="gzc-or', '</button></div><div class="gzc-or') : html);
    function soloHtml() {
      const m = saved();
      if (HOME_B && GZRES === 'c') return (m ? swipeSolo(resCardHtml(m)) : '') + soloRows() +
        '<button type="button" class="gz-cover-btn is-primary gzc-start" data-cv="new"><b>' + (m ? '新开一盘' : '开始') + '</b><small></small></button>';
      if (HOME_B) return soloRows() +
        '<div class="gzc-startrow' + (m ? ' has-res' : '') + '">' +
        (m ? res2Html(m) : '') +
        '<button type="button" class="gz-cover-btn is-primary gzc-start" data-cv="new"><b>' + (m ? '新开一盘' : '开始') + '</b><small></small></button></div>';
      return (m ? resumeHtml(m) : '') +
        soloRows() +
        '<button type="button" class="gz-cover-btn is-primary gzc-start" data-cv="new"><b>' + (m ? '新开一盘' : '开始') + '</b><small>' + (m ? '从 0 分打起' : '') + '</small></button>';
    }

    function showVariants() {
      const m = saved();
      A.openDialog('<h2>玩法变体</h2>' +
        VARIANT_ROWS.map(([k, label]) => '<div class="gz-field-label">' + label + '</div>' + segHtml(k)).join('') +
        (m ? '<p class="gz-note">从新开的一盘起生效</p>' : '') +
        '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>',
        (d) => {
          d.addEventListener('click', onSeg);
          d.querySelector('[data-close]').addEventListener('click', A.closeDialog);
        });
    }

    // 分段选项：点了就存，同组的按下态跟着换（档位换了，机器人那一排也跟着换成新档的人）
    function onSeg(e) {
      const b = e.target.closest('[data-cvk]');
      if (!b) return false;
      const k = b.dataset.cvk;
      setOpt(k, optsOf(k)[+b.dataset.cvi][0]);
      const root = b.closest('.gzc-sheet, .gz-dialog') || cover;
      root.querySelectorAll('[data-cvk="' + k + '"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (k === 'tier') { const bots = root.querySelector('.gzc-bots'); if (bots) bots.outerHTML = botsHtml(); }
      return true;
    }

    /* ───── 设置单（竖屏从底下升起；横屏是右侧抽屉）───── */
    let mask = null, sheet = null, sheetGen = 0;
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    function openSheet(kind) {
      if (!mask) {
        mask = document.createElement('div');
        mask.className = 'gzc-mask';
        mask.hidden = true;
        mask.innerHTML = '<div class="gzc-sheet" role="dialog" aria-modal="true"><i class="gzc-grab" aria-hidden="true"></i>' +
          '<button type="button" class="gzc-x" data-cv="close" aria-label="收起"></button><div class="gzc-body"></div></div>';
        cover.appendChild(mask);
        sheet = mask.firstElementChild;
        mask.addEventListener('click', (e) => { if (e.target === mask) closeSheet(); });
        sheet.addEventListener('input', () => { if (sheet.querySelector('[data-cv-err]')) sayErr(sheet, ''); });   // 一改房号，红字就收掉
        dragToClose(sheet);
      }
      sheetGen++;
      mask.classList.remove('is-out');
      sheet.dataset.kind = kind;
      sheet.setAttribute('aria-label', { solo: '单机', online: '联机' }[kind] || '选择');   // 读屏：面板要有名字
      const body = sheet.querySelector('.gzc-body');
      body.innerHTML = kind === 'solo' ? soloHtml() : kind === 'online' ? onlineHtml() : '';
      if (kind === 'online') { bindOnline(body); A.NET.warm(); fillBack(body); bindSwipe(body); }
      if (kind === 'solo') { paintStart(body); bindSwipe(body); }
      mask.hidden = false;
      unpin();
      if (!reduce()) { mask.classList.remove('is-in'); void mask.offsetWidth; mask.classList.add('is-in'); }
    }
    // 收起：一路滑出屏幕底边（横屏往右），遮罩同时淡掉。样子在 gongzhu-cover.css .is-out，OUT_MS 比那边的 0.34 秒略长
    const OUT_MS = 380;
    function closeSheet(now) {
      if (!mask || mask.hidden) return;
      if (!now && (mask.querySelector('.gzfee') || (!reduce() && mask.classList.contains('is-out')))) return;   // 正在收门票 / 正在收起
      const gen = ++sheetGen;
      if (now || reduce()) { mask.hidden = true; return; }
      pin();
      mask.classList.remove('is-in');
      mask.classList.add('is-out');
      setTimeout(() => { if (gen === sheetGen) { mask.hidden = true; mask.classList.remove('is-out'); unpin(); } }, OUT_MS);
    }
    // 收起前把此刻的样子钉住，接着往下走才不跳：升到一半 / 拖到一半的位置、遮罩深浅；
    // 手机键盘还开着时，单子垫在键盘上面，键盘一收垫高就没了、单子会猛地掉一截——把垫高的那截换成单子自己的下边距
    function pin() {
      const ms = getComputedStyle(mask), ss = getComputedStyle(sheet), h = sheet.offsetHeight;
      const kb = parseFloat(ms.paddingBottom) || 0, pb = parseFloat(ss.paddingBottom) || 0, tf = ss.transform, op = ms.opacity;
      if (tf !== 'none') sheet.style.transform = tf;
      if (op !== '1') mask.style.opacity = op;
      if (kb > 0) {
        mask.style.paddingBottom = '0px';
        sheet.style.maxHeight = 'none';
        sheet.style.height = h + kb + 'px';
        sheet.style.paddingBottom = pb + kb + 'px';
      }
      const a = document.activeElement;
      if (a && a !== sheet && sheet.contains(a)) a.blur();   // 键盘跟着一起收
    }
    function unpin() {
      mask.style.opacity = mask.style.paddingBottom = '';
      sheet.style.transform = sheet.style.maxHeight = sheet.style.height = sheet.style.paddingBottom = '';
    }
    /* 往下拖设置单：跟手，拖过 80px、或往下甩得快就收起；拖下去又推回来的、拖到一半被来电打断的，弹回原处。横屏抽屉不拖。
     * 手指拖的时候要自己拦下 touchmove（2026-12-27 刁钻测试第二十九轮）：不拦，安卓浏览器跟了二十来像素就当成是在滚网页、把手势收走（pointercancel），
     * 单子一下弹回去，怎么拖都收不掉。单子上一半地方是键，手指按在键上也能拖：先挪过 24px 才算（手抖一下的照旧算点） */
    function dragToClose(sh) {
      let id = null, x0 = 0, y0 = 0, dy = 0, on = false, slack = 0, tr = [], dragged = false;
      sh.addEventListener('pointerdown', (e) => {
        if (id != null || e.target.closest(e.pointerType === 'touch' ? 'input' : 'button, input, summary') || matchMedia('(orientation: landscape) and (max-height: 540px) and (min-width: 500px)').matches) return;
        for (let n = e.target; n && n !== sh.parentNode; n = n.parentNode) if (n.scrollTop > 0) return;   // 内容往下翻过的，先让它翻回来
        id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dy = 0; on = false; tr = [];
        slack = e.target.closest('button, summary') ? 24 : 0;
        if (!slack) try { sh.setPointerCapture(id); } catch (_) { /* ignore */ }
      });
      sh.addEventListener('touchmove', (e) => {
        const t = e.touches[0];
        if (id == null || !t) return;
        if (!on) on = t.clientY > y0 && t.clientY - y0 >= Math.abs(t.clientX - x0);
        if (on && e.cancelable) e.preventDefault();
      }, { passive: false });
      sh.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id) return;
        if (slack) { if (!on || e.clientY - y0 <= slack) return; y0 += slack; slack = 0; }
        dy = Math.max(0, e.clientY - y0);
        tr.push([performance.now(), dy]);
        sh.style.transform = 'translateY(' + dy + 'px)';
      });
      const end = (e) => {
        if (e.pointerId !== id) return;
        const now = performance.now(), a = tr.find((p) => now - p[0] < 100), v = a ? (dy - a[1]) / Math.max(1, now - a[0]) : 0;   // 松手前 0.1 秒的快慢（往下为正）
        id = null;
        dragged = dy > 4;
        if (e.type === 'pointerup' && ((dy > 80 && v > -0.2) || (dy > 24 && v > 0.5))) { closeSheet(); return; }
        sh.style.transform = '';
        if (dy && !reduce()) sh.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,.8,.4,1)' });
      };
      sh.addEventListener('pointerup', end);
      sh.addEventListener('pointercancel', end);
      // 苹果手机：甩收以后约 0.35 秒还会在抬手的位置补一下点按，那里已经是主页面的键了；拖过的就不让它补
      sh.addEventListener('touchend', (e) => { if (dragged) { dragged = false; if (e.cancelable) e.preventDefault(); } }, { passive: false });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mask && !mask.hidden && document.querySelector('#gzDialogMask[hidden]')) closeSheet();
    });


    cover.addEventListener('click', (e) => {
      if (onSeg(e)) return;
      const rm = e.target.closest('[data-room]');
      const ee = e.target.closest('[data-ecn], [data-ecearly], [data-ecexp], [data-echt]');
      if (ee && E()) { econEnd(ee); return; }
      if (rm && E()) {
        const k = rm.dataset.room;
        pickRoom(k, rm.closest('.gzc-sheet'));
        return;
      }
      const b = e.target.closest('[data-cv]');
      if (!b || !cover.contains(b)) return;
      const k = b.dataset.cv;
      const root = b.closest('.gzc-sheet') || side;
      if (k === 'close') closeSheet();
      else if (k === 'resume') doResume();
      else if (k === 'new') doNew(b);
      else if (k === 'variants') showVariants();
      else if (k === 'create') A.createRoom();
      else if (k === 'backroom') { if (!b.classList.contains('is-gone')) A.backToRoom(); }
      else if (k === 'join') join(root, 'play');
      else if (k === 'watch') join(root, 'watch');
      else if (k === 'bot' && !E() && !CENTER) {
        const i = +b.dataset.i;
        const order = A.TIER_ORDER;
        const t = order[(order.indexOf(botTier(i)) + 1) % order.length];
        S.botTiers = [0, 1, 2].map((j) => (j === i ? t : botTier(j)));
        redrawBot(i, t);
        if (S.botTiers.every((x) => x === S.tier)) delete S.botTiers;
        A.saveSettings();
        const box = b.closest('.gzc-row');
        box.querySelector('.gzc-bots').outerHTML = botsHtml();
        box.querySelectorAll('[data-cvk="tier"]').forEach((x, j) => x.setAttribute('aria-pressed', String(!botTierMixed() && TIER_OPTS[j][0] === S.tier)));
      }
    });

    return {
      show() { closeSheet(true); },
      // 别的模块借这张单子放自己的内容（封面「设置」预览 ?gzcover=b）
      sheet(html, bind) { openSheet('custom'); const body = sheet.querySelector('.gzc-body'); body.innerHTML = html; if (bind) bind(body, closeSheet); return true; },
      hide() { closeSheet(true); },
      // 不用玩家再点一次：升起单机单子，站稳了替他按「开始」
      start() { openSheet('solo'); setTimeout(() => { const b = sheet.dataset.kind === 'solo' && !mask.hidden && sheet.querySelector('[data-cv="new"]'); if (b) doNew(b); }, reduce() ? 0 : 420); },
      // 封面原有的「单机」「联机」键：换成升起设置单；上次的房间还在时「联机」照原样回房间（return false）
      click(k) {
        if (k === 'solo') { openSheet('solo'); return true; }
        if (k === 'online' && (!A.liveRoom() || A.leaveB)) { openSheet('online'); return true; }
        return false;
      },
    };
  }

  window.GongzhuCover = { install };
})();
