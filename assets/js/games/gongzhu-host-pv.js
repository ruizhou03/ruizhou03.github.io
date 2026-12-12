/* 拱猪联机 · 房主管人 / 暂停 / 本房间战绩
 * 2026-11-23 用户定：房主那一排 a + 暂停 1 + 战绩 2，不带参数就是这一套（gongzhu.js 的 GZHOST 默认值）；其余版本留着，?gzhost= 还能看。
 *   房主那一排（点别人头像弹出的互动框里）：
 *     a  框底一排三个图标（托管 / 禁言 / 请离，照百变小咪）；被禁言的人头像左上角挂一枚「划掉的对话框」
 *     b  框底只有一个「管理」图标，点开一张小单子：大头像 + 三个带短标签的大圆键（开着的实心）；被禁言的人头像变灰、外圈虚线
 *     c  三个带短标签的开关挪到框最上面（先管人、再扔道具）；被禁言的人名字后面跟一个「划掉的对话框」小图标
 *   暂停：1 顶栏工具键（和单机的暂停键同一个位置），暂停时牌桌罩一层纸色，中间一张暂停卡（房主卡上有「继续」）
 *         2 左上角局数旁一颗小圆键，暂停时不罩牌桌：桌心一个淡淡的大暂停记号、房主头像角上挂暂停标，倒计时停住
 *     暂停卡样式（用户 2026-11-23 定 a，不带参数就是 a；?gzpause=b|c 还能看另两版）：a 印信（房主大头像 + 暂停小章，不要卡框）
 *         b 书签（竖长纸签，双线框，中间两道粗竖，底下房主小头像）  c 表盘（一圈金边的圆盘，房主头像压在上沿，房主点圆盘继续）
 *   本房间战绩（大厅）：1 每个座位卡下面一排小点（最近 6 盘的名次，当猪那盘画成猪鼻子）+ 平均名次
 *                       2 大厅中间一张可展开的小表（平均名次 / 当猪次数 / 最近几盘）
 * 新后端才有的字段（game.paused、players[].muted、record）缺了就什么都不画。 */
(function () {
  'use strict';

  const IC = {
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 4.5V8M9 13v1.2M15 13v1.2M2.5 13v2.5M21.5 13v2.5"/></svg>',
    unauto: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 4.5V8M9 13v1.2M15 13v1.2M3 3l18 18"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5V16.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z"/><path d="M3 3l18 18"/></svg>',
    unmute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5V16.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z"/><path d="M8.5 11h7"/></svg>',
    kick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14"/><path d="M11 12h10M17.5 8.5 21 12l-3.5 3.5"/></svg>',
    manage: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5 1.3 0 2.5.3 3.4.9"/><circle cx="17.5" cy="16.5" r="2.2"/><path d="M17.5 12.6v1.7M17.5 18.7v1.7M21.4 16.5h-1.7M15.3 16.5h-1.7M20.3 13.7l-1.2 1.2M15.9 18.1l-1.2 1.2M20.3 19.3l-1.2-1.2M15.9 14.9l-1.2-1.2"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 7v10M14.8 7v10"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.5v11l9-5.5z"/></svg>',
    table: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9.5h17M9 9.5V19"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19.5 4.5v3.5H16"/></svg>',
  };

  function create(cfg, A) {
    const root = A.els.app;
    root.classList.add('gzh-row-' + cfg.row, 'gzh-pause-' + cfg.pause, 'gzh-rec-' + cfg.rec);
    const CARD = (/^[abc]$/.exec(new URLSearchParams(location.search).get('gzpause') || '') || ['a'])[0];   // 2026-11-23 用户定甲（印信）
    let veil = null, chip = null, mark = null;

    const st = () => { const o = A.online(); return o && o.st; };
    const gv = () => { const s = st(); return s && s.game; };
    const supports = () => { const g = gv(); return !!(g && 'paused' in g); };   // 新后端才下发 paused
    const hostP = () => { const s = st(); return s ? s.players.find((p) => p.id === s.hostId) || null : null; };

    /* ───── 房主那一排 ───── */
    function target(l) {
      const s = st(), o = A.online();
      if (!s || !o || !o.inGame || o.watching || !A.isHost() || l === 0 || !supports()) return null;
      const p = A.playerAt(A.srv(l));
      return p && !p.isAi && !p.left ? p : null;
    }
    function toggleAuto(p) {
      const g = gv(), on = !(g && g.auto[p.seat]);
      A.act('host_auto', { seat: p.seat, on }).then((r) => { if (r && !A.quiet) A.toast(on ? p.nick + '改由机器人托管，他点自己头像就能收回' : '已取消' + p.nick + '的托管'); });
    }
    function toggleMute(p) {
      const on = !p.muted;
      A.act('mute', { pid: p.id, on }).then((r) => { if (r) A.toast(on ? '已禁言' + p.nick : '已解除' + p.nick + '的禁言'); });
    }
    function askKick(p) {
      A.askConfirm('请' + p.nick + '离开？', R2 ? '他的座位空出来，别人可以坐进来，没人坐就由机器人打。他这台设备 10 分钟内只能观战' : '他这一座交给机器人打完这一局，之后别人可以坐进来。他这台设备 10 分钟内只能观战', '请他离开', () => {
        A.act('kick', { pid: p.id }).then((r) => { if (r && !A.quiet) A.toast('已请' + p.nick + '离开'); });
      });
    }
    // ?gzroom2=b（2026-12-08 用户）：一局正打着不能请人离开（那等于托管），只在两局之间 / 一盘打完时给「请离」
    const R2 = document.documentElement.classList.contains('gzr2-b');
    const midRound = () => { const g = gv(); return !!(g && (g.phase === 'expose' || g.phase === 'playing')); };
    function rowItems(p, withText) {
      const g = gv(), auto = !!(g && g.auto[p.seat]);
      const lb = (ic, t, on) => '<span class="gzh-act' + (on ? ' is-on' : '') + '" title="' + t + '">' + ic + (withText ? '<small>' + t + '</small>' : '') + '</span>';
      return [
        { label: lb(auto ? IC.unauto : IC.auto, auto ? '取消托管' : '托管', auto), on: () => toggleAuto(p) },
        { label: lb(p.muted ? IC.unmute : IC.mute, p.muted ? '解除禁言' : '禁言', p.muted), on: () => toggleMute(p) },
        ...(R2 && midRound() ? [] : [{ label: lb(IC.kick, '请离'), on: () => askKick(p) }]),
      ];
    }
    function extra(l) {
      const p = target(l);
      if (!p) return [];
      if (cfg.row === 'b') return [{ label: '<span class="gzh-act" title="管理">' + IC.manage + '</span>', on: () => manage(p) }];
      return rowItems(p, cfg.row === 'c');
    }
    // 乙：一张小单子（大头像 + 三个大圆键）
    function manage(p) {
      const g = gv(), auto = !!(g && g.auto[p.seat]);
      const key = (k, ic, t, on) => '<button type="button" class="gzh-big' + (on ? ' is-on' : '') + '" data-h="' + k + '" aria-pressed="' + !!on + '"><span>' + ic + '</span><small>' + t + '</small></button>';
      A.openDialog('<div class="gzh-sheet"><div class="gzh-sheet-av"><span class="gz-avatar"><span class="gz-av-face">' + A.faceHtml(A.avatarOf(p)) + '</span></span><b>' + A.esc(p.nick) + '</b></div>' +
        '<div class="gzh-bigs">' + key('auto', IC.auto, '托管', auto) + key('mute', IC.mute, '禁言', p.muted) + key('kick', IC.kick, '请离') + '</div></div>' +
        '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>', (d) => {
        d.querySelector('[data-close]').addEventListener('click', A.closeDialog);
        d.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', () => {
          const k = b.dataset.h;
          if (k === 'kick') { askKick(p); return; }
          b.classList.toggle('is-on'); b.setAttribute('aria-pressed', String(b.classList.contains('is-on')));
          if (k === 'auto') toggleAuto(p); else toggleMute(p);
        }));
      });
    }

    /* 头像上的标记（不写字） */
    function badge(l, el, p) {
      const muted = !!(p && !p.isAi && !p.left && p.muted);
      el.classList.toggle('gzh-muted', muted);
      const av = el.querySelector('.gz-avatar');
      if (cfg.row === 'a' && av) {
        let b = av.querySelector('.gzh-mb');
        if (!b && muted) { b = document.createElement('span'); b.className = 'gzh-mb'; b.innerHTML = IC.mute; av.appendChild(b); }
        if (b) b.hidden = !muted;
      }
      if (cfg.row === 'c') {
        const line = el.querySelector('.gz-name-line'), name = el.querySelector('.gz-name');
        let b = line && line.querySelector('.gzh-mn');
        if (!b && muted && name) { b = document.createElement('span'); b.className = 'gzh-mn'; b.innerHTML = IC.mute; name.after(b); }
        if (b) b.hidden = !muted;
      }
      // 暂停乙：房主头像角上挂暂停标
      if (cfg.pause === '2' && av) {
        const g = gv(), on = !!(g && g.paused && p && p.id === st().hostId);
        let b = av.querySelector('.gzh-pb');
        if (!b && on) { b = document.createElement('span'); b.className = 'gzh-pb'; b.innerHTML = IC.pause; av.appendChild(b); }
        if (b) b.hidden = !on;
      }
    }

    /* ───── 暂停 ───── */
    function canPause() {
      const o = A.online(), g = gv();
      return !!(o && o.inGame && !o.watching && A.isHost() && supports() && g.phase !== 'match_end');
    }
    function pauseCard(h, host) {
      const av = (cls) => h ? '<span class="gz-avatar ' + cls + '"><span class="gz-av-face">' + A.faceHtml(A.avatarOf(h)) + '</span></span>' : '';
      const go = host ? '<button type="button" class="gz-btn gz-btn-primary gzh-pc-go" data-resume>' + IC.play + '<span>继续</span></button>' : '';
      const wait = '<span class="gzh-pc-wait" aria-hidden="true"><i></i><i></i><i></i></span>';
      const bars = '<span class="gzh-pc-bars" aria-hidden="true"><i></i><i></i></span>';
      if (CARD === 'a') {
        return '<div class="gzh-pc gzh-pc-a"><span class="gzh-pc-seal">' + av('gzh-pc-av') + '<span class="gzh-pc-badge">' + bars + '</span></span>' +
          (host ? go : wait) + '</div>';
      }
      if (CARD === 'b') {
        return '<div class="gzh-pc gzh-pc-b"><div class="gzh-pc-slip"><span class="gzh-pc-hole"></span>' + bars + av('gzh-pc-av') + '</div>' + go + '</div>';
      }
      if (CARD === 'c') {
        return '<div class="gzh-pc gzh-pc-c">' + (host ? '<button type="button" class="gzh-pc-dial" data-resume aria-label="继续">' : '<span class="gzh-pc-dial">') +
          av('gzh-pc-av') + bars + (host ? '</button>' : '</span>') + (host ? '<span class="gzh-pc-hint">' + IC.play + '继续</span>' : wait) + '</div>';
      }
      return '<div class="gzh-card"><span class="gzh-glyph">' + IC.pause + '</span>' + av('gzh-host-av') +
        (host ? '<button type="button" class="gz-btn gz-btn-primary" data-resume>继续</button>' : '') + '</div>';
    }
    function togglePause() {
      const g = gv();
      if (!canPause()) return;
      A.act('pause', { on: !g.paused });
    }
    function pauseUi() {
      const g = gv(), o = A.online();
      const paused = !!(o && o.inGame && g && g.paused && g.phase !== 'match_end');
      root.classList.toggle('gzh-paused', paused);
      if (cfg.pause === '1') {
        const btn = A.$('gzPauseBtn');
        if (o) {   // 单机时这颗键归单机管（applySoloIdentity），联机里归这里
          btn.hidden = !canPause();
          btn.classList.toggle('is-on', paused);
          btn.setAttribute('aria-pressed', String(paused));
        }
        if (paused && !veil) {
          veil = document.createElement('div');
          veil.className = 'gzh-veil' + (CARD ? ' gzh-veil-' + CARD : '');
          A.$('gzTable').appendChild(veil);
        }
        if (veil) {
          veil.hidden = !paused;
          if (paused) {
            const h = hostP();
            const key = (A.isHost() ? 'h' : 'g') + (h ? h.id + h.avatar : '');
            if (veil.dataset.k !== key) {
              veil.dataset.k = key;
              veil.innerHTML = pauseCard(h, A.isHost());
              const r = veil.querySelector('[data-resume]');
              if (r) r.addEventListener('click', togglePause);
            }
          }
        }
      } else {
        if (!chip && o) {
          chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'gzh-chip';
          chip.addEventListener('click', togglePause);
          A.$('gzRoundInfo').after(chip);
        }
        if (chip) {
          chip.hidden = !canPause();
          chip.innerHTML = paused ? IC.play : IC.pause;
          chip.setAttribute('aria-label', paused ? '继续' : '暂停');
          chip.classList.toggle('is-on', paused);
        }
        if (paused && !mark) {
          mark = document.createElement('div');
          mark.className = 'gzh-mark';
          mark.innerHTML = IC.pause;
          A.$('gzCenter').appendChild(mark);
        }
        if (mark) mark.hidden = !paused;
      }
    }
    if (cfg.pause === '1') {
      A.$('gzPauseBtn').addEventListener('click', (e) => {
        if (!A.online()) return;   // 单机：gongzhu.js 自己那个监听管
        e.stopImmediatePropagation();
        togglePause();
      }, true);
    }

    /* ───── 本房间战绩（大厅） ───── */
    function dot(x) {
      if (x.pig) return '<i class="gzh-dot is-pig" title="第' + x.rank + '名 · 当猪"><svg viewBox="0 0 12 12" aria-hidden="true"><ellipse cx="6" cy="6" rx="5" ry="3.8"/><circle cx="4.2" cy="6" r="0.9"/><circle cx="7.8" cy="6" r="0.9"/></svg></i>';
      return '<i class="gzh-dot r' + x.rank + '" title="第' + x.rank + '名"></i>';
    }
    function recentOf(rec, id, n) {
      return rec.games.slice(-n).map((gm) => gm.seats.find((x) => x.id === id)).filter(Boolean);
    }
    const fmtAvg = (v) => (Math.round(v * 10) / 10).toFixed(1);
    // 本房间战绩表：坐着的人在前、按平均名次排；走了的人淡一点
    function recTable(s) {
      const rec = s.record;
      const seated = s.players.map((p) => p.id);
      const rows = rec.people.slice().sort((a, b) => (seated.includes(b.id) - seated.includes(a.id)) || a.avgRank - b.avgRank).slice(0, 8);
      return '<table><thead><tr><th></th><th>平均名次</th><th>当猪</th><th>最近</th></tr></thead><tbody>' +
        rows.map((q) => '<tr class="' + (seated.includes(q.id) ? '' : 'is-gone') + '"><td class="who"><div><span class="gz-avatar"><span class="gz-av-face">' + A.faceHtml(A.avatarOf(q)) + '</span></span><span>' + A.esc(q.nick) + '</span></div></td>' +
          '<td class="avg">' + fmtAvg(q.avgRank) + '</td><td class="pig">' + (q.pigs || '') + '</td><td class="dots">' + recentOf(rec, q.id, 5).map(dot).join('') + '</td></tr>').join('') +
        '</tbody></table>';
    }
    /* 排行榜弹窗（2026-11-23 用户：按累计分、不要「打了几盘」、要好看）：
     * 一行一个人——名次 · 头像 · 名字（下面一行小字：当过几次猪）· 累计分；第一名头像描金、我描红；走了的人淡一点。
     * 累计分 = 这个房间里每盘终局分加起来（后端 people[].total；老房间没有这个字段就拿最近几盘现算） */
    function totalOf(rec, q) {
      if (typeof q.total === 'number') return q.total;
      return rec.games.reduce((a, gm) => { const x = gm.seats.find((y) => y.id === q.id); return a + (x ? x.total : 0); }, 0);
    }
    const PIG = '<svg viewBox="0 0 12 12" aria-hidden="true"><ellipse cx="6" cy="6.4" rx="5" ry="4"/><circle cx="4.3" cy="6.6" r="0.85"/><circle cx="7.7" cy="6.6" r="0.85"/></svg>';
    // 排行榜的内容（「分数」弹窗 ?gzmenu2=b 的「房间排行」页也用它）
    function recHtml() {
      const s = st();
      if (!s) return { html: '', has: false };
      const rec = s.record;
      const has = !!(rec && rec.n);
      // ?gzdlg=b：空着的时候画一个空领奖台（猪站在第一名台子上张望），一句「还没打完一盘」
      let html = A.dlgB ? A.dlgArt('rank0') + '<p class="gz-note">还没打完一盘</p>' : '<p class="gz-note">这个房间还没打完一盘。</p>';
      if (has) {
        const o = A.online();
        const meId = o && s.players.find((p) => p.seat === o.mySeat) && s.players.find((p) => p.seat === o.mySeat).id;
        const seated = s.players.map((p) => p.id);
        const rows = rec.people.map((q) => ({ q, t: totalOf(rec, q) })).sort((a, b) => b.t - a.t).slice(0, 8);
        let rank = 0, prev = null;
        html = '<ol class="gzh-lb">' + rows.map(({ q, t }, i) => {
          if (t !== prev) { rank = i + 1; prev = t; }
          const cls = (rank === 1 ? ' is-top' : '') + (q.id === meId ? ' is-me' : '') + (seated.includes(q.id) ? '' : ' is-gone');
          return '<li class="gzh-lb-row' + cls + '"><b class="gzh-lb-no">' + rank + '</b>' +
            '<span class="gz-avatar"><span class="gz-av-face">' + A.faceHtml(A.avatarOf(q)) + '</span></span>' +
            '<span class="gzh-lb-who"><span class="gzh-lb-nm">' + A.esc(q.nick) + '</span>' +
            (q.pigs ? '<span class="gzh-lb-pig">' + PIG + '当猪 ' + q.pigs + ' 次</span>' : '') + '</span>' +
            '<span class="gzh-lb-tot' + (t > 0 ? ' pos' : t < 0 ? ' neg' : '') + '">' + (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t) + '</span></li>';
        }).join('') + '</ol>';
      }
      return { html, has };
    }
    function openRec() {
      if (!st()) return;
      const { html, has } = recHtml();
      A.openDialog('<h2>排行榜</h2>' + html +
        '<div class="gz-actions"><button type="button" class="gz-btn gz-btn-primary" data-close data-autofocus>好</button></div>',
        (d) => { d.classList.add('gzh-lb-dlg'); if (A.dlgB) d.classList.add('is-cf', has ? 'is-lb' : 'is-lb0'); d.querySelector('[data-close]').addEventListener('click', A.closeDialog); });
    }
    /* 战绩三（2026-11-23 用户定、上线）：本房间战绩不放大厅正中，大厅右上角一枚「排行榜」标签，点开是排行榜弹窗 */
    let rank = null;
    function rankTag() {
      const m = A.match();
      // ?gzsc=b：换成「分数」——等人 / 打牌都在，点开是这一盘的分数页（不再是排行榜）
      // ?gzsc=a：奖杯不要了（分数只在菜单里）
      const sc = A.scoresTool === 'b';
      const show = A.scoresTool === 'a' ? false : sc ? !!(A.online() && m && m.online) : cfg.rec === '3' && !!(A.online() && m && m.online && m.lobby);
      if (show && !rank && sc) {
        rank = document.createElement('button');
        rank.type = 'button';
        rank.className = 'gz-tool gzh-rank-ic gzh-sc-ic';
        rank.setAttribute('aria-label', '分数');
        rank.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + A.scoresIcon + '</svg>';
        rank.addEventListener('click', () => A.showScores());
        const tools = A.els.table.querySelector('.gz-tools');
        tools.insertBefore(rank, tools.querySelector('.gz-sound') || tools.firstChild);
      }
      if (show && !rank) {
        rank = document.createElement('button');
        rank.type = 'button';
        rank.className = 'gzh-rank';
        rank.textContent = '排行榜';
        if (document.documentElement.classList.contains('gzh-b')) {   // ?gzhome=b：和旁边几颗一样的圆图标（奖杯），不写字
          rank.className = 'gz-tool gzh-rank-ic';
          rank.setAttribute('aria-label', '排行榜');
          rank.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.5h8v5.2a4 4 0 0 1-8 0Z"/><path d="M8 6.5H5.2a2.6 2.6 0 0 0 2.9 3.6M16 6.5h2.8a2.6 2.6 0 0 1-2.9 3.6"/><path d="M12 13.7v3.3M8.5 19.5h7M9.8 17h4.4v2.5H9.8Z"/></svg>';
        }
        rank.addEventListener('click', openRec);
        const tools = A.els.table.querySelector('.gz-tools');
        tools.insertBefore(rank, tools.firstChild);
      }
      if (rank) rank.hidden = !show;
    }
    function lobby(s) {
      rankTag();
      const rec = s.record;
      const has = !!(rec && rec.n);
      // 甲：座位卡下面一排小点
      for (let l = 0; l < 4; l++) {
        const card = A.els.seats[l].querySelector('.gz-lobby-seat');
        if (!card) continue;
        let row = card.querySelector('.gzh-dots');
        const p = A.playerAt(A.srv(l));
        const me = has && p ? rec.people.find((x) => x.id === p.id) : null;
        if (cfg.rec !== '1' || !me) { if (row) row.remove(); continue; }
        if (!row) { row = document.createElement('span'); row.className = 'gzh-dots'; card.appendChild(row); }
        row.innerHTML = recentOf(rec, p.id, 6).map(dot).join('') + '<b class="gzh-avg" title="平均名次">' + fmtAvg(me.avgRank) + '</b>';
      }
      // 乙：大厅中间一张可展开的小表
      const box = A.$('gzLobby');
      let det = box.querySelector('.gzh-rec');
      if (cfg.rec !== '2' || !has) { if (det) det.remove(); }
      else {
        if (!det) {
          det = document.createElement('details');
          det.className = 'gzh-rec';
          box.querySelector('.gz-lobby-wait').after(det);
        }
        const html = '<summary>' + IC.table + '<span>本房间战绩</span><b>' + rec.n + ' 盘</b></summary>' + recTable(s);
        if (det.dataset.h !== html) { det.dataset.h = html; const open = det.open; det.innerHTML = html; det.open = open; }
      }
      // 盘终再来一盘的大厅侧入口：上一盘打完回到房间、有人走了空出座位时，房主一键「再来一盘」——空座补上机器人（场上最强那一档）就开。
      // 座位是满的就和「开始」一样，不另出；出的时候顶替（这时本来就点不了的）「开始」的位置
      let again = box.querySelector('[data-gzh="again"]');
      const empty = [0, 1, 2, 3].some((seat) => !s.players.some((p) => p.seat === seat));
      const show = has && empty && A.isHost() && !A.online().watching;
      const start = box.querySelector('[data-lb="start"]');
      if (show) start.hidden = true;
      if (show && !again) {
        again = document.createElement('button');
        again.type = 'button';
        again.className = 'gz-btn gz-btn-primary gzh-again';
        again.dataset.gzh = 'again';
        again.innerHTML = IC.again + '<span>再来一盘</span>';
        again.addEventListener('click', againFromLobby);
        box.querySelector('[data-lb="start"]').before(again);
      }
      if (again) again.hidden = !show;
    }
    function againFromLobby() {
      const s = st();
      if (!s || s.phase !== 'lobby' || !A.isHost()) return;
      const bots = s.players.filter((p) => p.isAi);
      let best = -1;
      for (const b of bots) best = Math.max(best, A.tierOrder.indexOf(b.aiLevel));
      const level = A.tierOrder[best < 0 ? 1 : best];
      for (let seat = 0; seat < 4; seat++) if (!s.players.some((p) => p.seat === seat)) A.lobbyOp('add_ai', { seat, level });
      A.hostStart();
    }

    function onState(s) {
      pauseUi();
      rankTag();
      if (s.phase !== 'lobby' && A.online() && A.online().inGame) for (let l = 0; l < 4; l++) badge(l, A.els.seats[l], A.playerAt(A.srv(l)));
    }
    function reset() {
      if (rank) rank.hidden = true;
      root.classList.remove('gzh-paused');
      if (veil) veil.hidden = true;
      if (chip) chip.hidden = true;
      if (mark) mark.hidden = true;
    }

    return {
      extraTitle: () => '房主',
      extra, badge, lobby, onState, reset, openRec,
      // 排行榜（战绩三）：局中在菜单里，大厅在右上角标签
      menuItems: () => { const m = A.match(); return cfg.rec === '3' && m && !m.lobby ? [['gzrrank', '排行榜']] : []; },
      menuAct: (k) => { if (k !== 'gzrrank') return false; openRec(); return true; },
      recHtml,
    };
  }

  window.GongzhuHostPv = { create };
})();
