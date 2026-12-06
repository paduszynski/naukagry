/*
 * Skarbonka: one shared star wallet for Matma, Angielski, Polski and Naukagry.
 * All apps live on paduszynski.github.io, so they share localStorage.
 * Canonical copy lives in the naukagry repo; the learning apps carry an identical copy.
 * Keep this file self-contained (no build step) and bump SKARBONKA_VERSION on change.
 * Since 2.6 it also keeps the day-by-day journal for parents (dziennik.v1), the "Podsumowanie" sheet
 * and the backup file (export / import of every app's localStorage).
 */
(function () {
  'use strict';
  var SKARBONKA_VERSION = '2.7';
  var KEY = 'skarbonka.v1';
  // economy v2 (2026-11-16): set bonus scales with set length, prices about half of v1
  // v2.3: per-app answer points; a clean 10-question set from a cold streak pays
  // Angielski/Polski 75 (5,5,6,6,7,7,7,7,7,8 + 10), Matma 100 (6,6,8,8,10,10,10,10,10,12 + 10)
  var RATES = {
    matma: { base: 6, step: 2, retry: 3 },
    angielski: { base: 5, step: 1, retry: 2 },
    polski: { base: 5, step: 1, retry: 2 },
    _: { base: 5, step: 1, retry: 2 }
  };
  // v2.7 (2026-12-03): everything earned by learning (answers, corrections, sets, the daily bonus) x2
  var LEARN_MUL = 2;
  var TIER_AT = [1, 3, 5, 10]; // streak length where streak tier 0/1/2/3 starts
  var RATE = 2;           // stored state is migrated once from v1 numbers (divided by 5)
  var BASE = 60, GROW = 1.1;
  var GIFT_EVERY = 5, GIFT = 20;
  var LOG_MAX = 60;
  var GAMES_URL = '/naukagry/';

  // games unlocked by level (shown in the level-up overlay)
  // all games are open from level 1 (Pawel, 2026-11-15); add { level: [names] } here to gate a new one
  var UNLOCKS = {};

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayDiff(a, b) { // whole days from a to b (YYYY-MM-DD)
    if (!a || !b) return Infinity;
    var pa = a.split('-'), pb = b.split('-');
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 864e5);
  }

  function fresh() {
    return { v: 1, rate: RATE, balance: 0, earned: 0, spent: 0, gifts: 0, days: { last: null, streak: 0 }, log: [] };
  }
  var memory = null;       // last written state: fallback when localStorage is blocked
  var memoryNewer = false; // the last write failed (storage full), so memory beats what is stored
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  // a hand-edited or half-written wallet must never block learning: fix wrong types field by field
  function repair(s) {
    ['balance', 'earned', 'spent', 'gifts'].forEach(function (k) { s[k] = Math.max(0, num(s[k], 0)); });
    if (!Array.isArray(s.log)) s.log = [];
    if (!s.days || typeof s.days !== 'object') s.days = { last: null, streak: 0 };
    if (typeof s.days.last !== 'string') s.days.last = null;
    s.days.streak = Math.max(0, num(s.days.streak, 0));
    if (s.today != null && (typeof s.today !== 'object' || typeof s.today.d !== 'string')) delete s.today;
    return s;
  }
  function read() {
    var s = null;
    if (memoryNewer && memory) s = JSON.parse(JSON.stringify(memory));
    else { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (!s && memory) s = JSON.parse(JSON.stringify(memory));
    if (!s || typeof s !== 'object' || Array.isArray(s)) s = fresh();
    if (!s.rate) { // v1 -> v2: earnings were about 5x bigger; keep the level, shrink the numbers
      ['balance', 'earned', 'spent', 'gifts'].forEach(function (k) { s[k] = Math.round((s[k] || 0) / 5); });
      s.rate = RATE;
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    }
    var f = fresh();
    for (var k in f) if (!(k in s)) s[k] = f[k];
    return repair(s);
  }
  function write(s) {
    memory = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); memoryNewer = false; } catch (e) { memoryNewer = true; }
    emit(s);
  }

  // ---------- levels ----------
  function need(n) { return Math.round(BASE * Math.pow(GROW, n - 1) / 5) * 5; }
  function levelOf(earned) {
    var lvl = 1, acc = 0;
    while (earned >= acc + need(lvl)) { acc += need(lvl); lvl++; }
    return { level: lvl, into: earned - acc, need: need(lvl), start: acc };
  }
  function tierOf(streak) { return streak >= 10 ? 3 : streak >= 5 ? 2 : streak >= 3 ? 1 : 0; }
  function rateOf(app) { return RATES[app] || RATES._; }
  function pointsForStreak(streak, app) { var r = rateOf(app); return (r.base + r.step * tierOf(streak)) * LEARN_MUL; }
  // a wrong answer drops the streak one tier down instead of to zero
  function streakAfterWrong(streak) { var k = tierOf(streak); return k <= 1 ? 0 : TIER_AT[k - 1] - 1; }

  // ---------- events ----------
  var subs = [];
  function emit(s) { subs.slice().forEach(function (fn) { try { fn(s); } catch (e) {} }); }
  function on(fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; }
  window.addEventListener('storage', function (e) { if (e.key === KEY) emit(read()); });

  // ---------- money ----------
  function log(s, app, kind, amount, note) {
    s.log.unshift({ t: Date.now(), app: app, kind: kind, amount: amount, note: note || '' });
    if (s.log.length > LOG_MAX) s.log.length = LOG_MAX;
  }
  // today's learning: stars earned in the learning apps and finished sets (Ogródek's can, daily quests)
  function bumpToday(s, k, n) {
    var t = today();
    if (!s.today || s.today.d !== t) s.today = { d: t, sets: 0, earned: 0 };
    s.today[k] = (s.today[k] || 0) + n;
  }
  function todayStats() {
    var s = read(), t = today();
    return s.today && s.today.d === t ? { sets: s.today.sets || 0, earned: s.today.earned || 0 } : { sets: 0, earned: 0 };
  }
  // earn: counts toward balance and level. Returns { gained, level, levelUp, levels, gift, unlocked }
  function earn(amount, app, note) {
    amount = Math.max(0, Math.round(amount || 0));
    var s = read();
    var before = levelOf(s.earned).level;
    s.balance += amount; s.earned += amount;
    if (app && app !== 'naukagry') bumpToday(s, 'earned', amount);
    log(s, app, 'earn', amount, note);
    jadd(app, { st: amount });
    var after = levelOf(s.earned).level, gift = 0, unlocked = [], levels = [];
    for (var l = before + 1; l <= after; l++) {
      levels.push(l);
      if (l % GIFT_EVERY === 0) { gift += GIFT; }
      if (UNLOCKS[l]) unlocked = unlocked.concat(UNLOCKS[l]);
    }
    if (gift) { s.balance += gift; s.gifts += gift; log(s, app, 'gift', gift, 'prezent za poziom'); jadd(app, { gf: gift }); }
    write(s);
    var res = { gained: amount, level: after, levelUp: after > before, levels: levels, gift: gift, unlocked: unlocked };
    if (res.levelUp) showLevelUp(res);
    return res;
  }
  function spend(amount, app, note) {
    amount = Math.max(0, Math.round(amount || 0));
    var s = read();
    if (s.balance < amount) return false;
    s.balance -= amount; s.spent += amount;
    log(s, app, 'spend', amount, note);
    write(s);
    jadd(app, { sp: amount });
    return true;
  }
  // gives stars back without counting toward the level (refunds, in-game returns)
  function refund(amount, app, note) {
    amount = Math.max(0, Math.round(amount || 0));
    var s = read();
    s.balance += amount; s.spent = Math.max(0, s.spent - amount);
    log(s, app, 'refund', amount, note);
    write(s);
    jadd(app, { rf: amount });
  }
  // adds to the balance only (not the level): level gifts, parent's bonus
  function gift(amount, app, note) {
    amount = Math.max(0, Math.round(amount || 0));
    var s = read();
    s.balance += amount; s.gifts += amount;
    log(s, app, 'gift', amount, note);
    write(s);
    jadd(app, { gf: amount });
  }
  // first finished set of the day: +5, each following day in a row +1 more, max +10
  function dailyBonus(app) {
    var s = read(), t = today();
    if (s.days.last === t) return 0;
    var gap = dayDiff(s.days.last, t);
    s.days.streak = gap === 1 ? s.days.streak + 1 : 1;
    s.days.last = t;
    write(s);
    var bonus = Math.min(5 + (s.days.streak - 1), 10) * LEARN_MUL;
    earn(bonus, app, 'pierwszy zestaw dnia (' + s.days.streak + ' dz. z rzędu)');
    return bonus;
  }

  // ---------- journal (dziennik.v1): what was done each day, for the parent's summary ----------
  // days['YYYY-MM-DD'][app][topic] = { ok, bad, fix, sets, clean, st, gf, sp, rf, sec, op }
  //   ok/bad first-try answers, fix corrections, sets/clean finished sets, st stars earned, gf gifts,
  //   sp spent, rf refunds, sec active seconds, op game opened. topic = learning module or game name.
  var JKEY = 'dziennik.v1', JDAYS = 120;
  var IDLE = 90e3, TICK = 5e3, FLUSH = 30e3; // time counts only while visible and touched in the last 90 s
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function jread() {
    var j = null;
    try { j = JSON.parse(localStorage.getItem(JKEY)); } catch (e) {}
    if (!isObj(j) || !isObj(j.days)) j = { v: 1, since: today(), days: {} };
    return j;
  }
  function jwrite(j) {
    var keys = Object.keys(j.days).sort();
    while (keys.length > JDAYS) delete j.days[keys.shift()];
    try { localStorage.setItem(JKEY, JSON.stringify(j)); } catch (e) {}
  }
  // what is open on this page right now: Skarbonka.activity('matma', 'W słupku'), ('naukagry', 'Ogródek')
  var act = { app: null, topic: '' };
  function jadd(app, add, topic) {
    if (!app) return;
    if (topic === undefined) topic = act.app === app ? act.topic : '';
    var j = jread(), t = today();
    var d = isObj(j.days[t]) ? j.days[t] : (j.days[t] = {});
    var a = isObj(d[app]) ? d[app] : (d[app] = {});
    var r = isObj(a[topic]) ? a[topic] : (a[topic] = {});
    var any = false;
    for (var f in add) if (add[f]) { r[f] = num(r[f], 0) + add[f]; any = true; }
    if (any) jwrite(j);
  }

  var lastInput = 0, lastTick = Date.now(), pend = 0, ticker = null;
  function poke() { lastInput = Date.now(); }
  function tick() {
    var now = Date.now(), dt = Math.min(Math.max(0, now - lastTick), TICK * 2);
    lastTick = now;
    if (act.app && !document.hidden && now - lastInput < IDLE) pend += dt;
    if (pend >= FLUSH) flushTime();
  }
  function flushTime() {
    var s = Math.floor(pend / 1000);
    if (s > 0 && act.app) { pend -= s * 1000; jadd(act.app, { sec: s }, act.topic); }
    if (!act.app) pend = 0;
  }
  function activity(app, topic) {
    tick(); flushTime();
    act = { app: app || null, topic: topic || '' };
    if (!ticker && app) {
      ticker = setInterval(tick, TICK);
      lastInput = lastTick = Date.now();
      ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
        window.addEventListener(ev, poke, { capture: true, passive: true });
      });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) { tick(); flushTime(); } else { lastTick = Date.now(); poke(); }
      });
      window.addEventListener('pagehide', function () { tick(); flushTime(); });
    }
  }

  // ---------- summary for parents: Skarbonka.openSummary(), Skarbonka.mountSummaryButton(el) ----------
  // fixed entity colors (dataviz default categorical slots 1-4), same in both charts
  var SUBJ = { matma: ['Matma', '#257de0'], angielski: ['Angielski', '#f47230'], polski: ['Polski', '#00b894'] };
  var GAMES_C = '#f2a600', OTHER_C = '#6a4ce2';
  var DOW = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  var DOW_S = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'so'];
  var MON = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  function subjName(app) { return SUBJ[app] ? SUBJ[app][0] : app.charAt(0).toUpperCase() + app.slice(1); }
  function subjColor(app) { return SUBJ[app] ? SUBJ[app][1] : OTHER_C; }
  function parseDay(d) { var p = d.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function fmtDay(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
  function shiftDay(d, n) { var dt = parseDay(d); dt.setDate(dt.getDate() + n); return fmtDay(dt); }
  function dayTitle(d) {
    var dt = parseDay(d), diff = dayDiff(d, today());
    var name = diff === 0 ? 'dziś' : diff === 1 ? 'wczoraj' : DOW[dt.getDay()];
    return name + ', ' + dt.getDate() + ' ' + MON[dt.getMonth()] + (dt.getFullYear() !== new Date().getFullYear() ? ' ' + dt.getFullYear() : '');
  }
  function fmtTime(sec) {
    sec = Math.round(sec || 0);
    if (sec <= 0) return '0 min';
    if (sec < 60) return '< 1 min';
    var m = Math.round(sec / 60);
    return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
  }
  function plural(n, one, few, many) {
    var t = n % 10, h = n % 100;
    return n + ' ' + (n === 1 ? one : t >= 2 && t <= 4 && (h < 12 || h > 14) ? few : many);
  }
  function addTo(t, r) { for (var f in r) if (typeof r[f] === 'number' && isFinite(r[f])) t[f] = (t[f] || 0) + r[f]; return t; }
  function sumOf(obj) { var t = {}; for (var k in obj) addTo(t, obj[k]); return t; }
  function merge(dates) {
    var j = jread(), apps = {}, active = 0;
    dates.forEach(function (d) {
      var day = j.days[d], any = false;
      if (!isObj(day)) return;
      for (var app in day) {
        if (!isObj(day[app])) continue;
        for (var tp in day[app]) {
          var r = day[app][tp];
          if (!isObj(r)) continue;
          apps[app] = apps[app] || {};
          addTo(apps[app][tp] = apps[app][tp] || {}, r);
          any = true;
        }
      }
      if (any) active++;
    });
    return { apps: apps, active: active };
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var SUM_CSS = [
    '.skb-sum{position:fixed;inset:0;z-index:9996;background:rgba(29,47,111,.55);overflow:auto;-webkit-overflow-scrolling:touch;',
    'padding:max(12px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(12px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px));',
    'font-family:inherit;-webkit-user-select:text;user-select:text;text-align:left;color-scheme:light}',
    '.skb-sum-in{background:#fff;color:#1d2f6f;border:3px solid #1d2f6f;border-radius:20px;max-width:820px;margin:0 auto;padding:14px 16px 20px;',
    'display:flex;flex-direction:column;gap:14px;font-size:18px;line-height:1.3;box-shadow:0 6px 0 rgba(29,47,111,.25)}',
    '.skb-sum button{font:inherit;color:inherit;cursor:pointer}',
    '.skb-sum button:focus-visible{outline:3px solid #7a4fc4;outline-offset:2px}',
    '.skb-sum-hd{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.skb-sum-hd h2{margin:0;font-weight:400;font-size:1.7em;line-height:1}',
    '.skb-b{border:2px solid #1d2f6f;background:#fff;border-radius:12px;padding:5px 14px;line-height:1.2}',
    '.skb-b:disabled{opacity:.35;cursor:default}',
    '.skb-x{width:40px;height:40px;padding:0;font-size:1.2em}',
    '.skb-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}',
    '.skb-seg{display:inline-flex;border:2px solid #1d2f6f;border-radius:12px;overflow:hidden}',
    '.skb-seg button{border:0;background:#fff;padding:5px 16px}',
    '.skb-seg button[aria-pressed=true]{background:#1d2f6f;color:#fff}',
    '.skb-nav{display:inline-flex;align-items:center;gap:8px}',
    '.skb-nav .skb-b{width:40px;padding:5px 0}',
    '.skb-nav span{min-width:11em;text-align:center}',
    '.skb-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:8px}',
    '.skb-kpi{border:2px solid #d4def0;border-radius:14px;padding:8px 12px;display:flex;flex-direction:column;gap:1px}',
    '.skb-kpi small{color:#5a6690;font-size:.85em}',
    '.skb-kpi b{font-weight:400;font-size:1.65em;line-height:1.1;font-variant-numeric:tabular-nums}',
    '.skb-sum h3{margin:0;font-weight:400;font-size:1.3em}',
    '.skb-sec{display:flex;flex-direction:column;gap:8px}',
    '.skb-grp{border:2px solid #d4def0;border-radius:14px;padding:8px 12px;display:flex;flex-direction:column;gap:6px}',
    '.skb-grp-hd{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}',
    '.skb-grp-hd b{font-weight:400;font-size:1.15em}',
    '.skb-grp-hd small,.skb-row small,.skb-muted{color:#5a6690;font-size:.88em}',
    '.skb-sw{width:12px;height:12px;border-radius:3px;display:inline-block;flex:none;align-self:center}',
    '.skb-row{display:flex;flex-direction:column;border-top:1px solid #e6ecf7;padding-top:5px}',
    '.skb-grp>.skb-row:first-child{border-top:0;padding-top:0}',
    '.skb-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:14px}',
    '.skb-chart{display:flex;flex-direction:column;gap:4px;min-width:0}',
    '.skb-leg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.85em;color:#1d2f6f}',
    '.skb-leg span{display:inline-flex;align-items:center;gap:5px}',
    '.skb-chart svg{display:block;width:100%;height:auto;font-family:inherit;overflow:visible}',
    '.skb-chart .hit{cursor:pointer;fill:transparent}',
    '.skb-chart .hit:hover{fill:rgba(29,47,111,.06)}',
    '.skb-bk{border-top:2px dashed #d4def0;padding-top:12px;display:flex;flex-direction:column;gap:8px}',
    '.skb-bk .skb-row-b{display:flex;gap:8px;flex-wrap:wrap}',
    '.skb-sum-btn{font:inherit;color:inherit;background:none;border:0;padding:2px 4px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
  ].join('');

  var sumState = { mode: 'day', day: null };
  function openSummary() {
    if (!document.body || document.querySelector('.skb-sum')) return;
    injectCss();
    if (!document.getElementById('skb-sum-css')) {
      var st = document.createElement('style'); st.id = 'skb-sum-css'; st.textContent = SUM_CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    tick(); flushTime();
    sumState.day = today();
    var prevFocus = document.activeElement, prevOverflow = document.documentElement.style.overflow;
    var el = document.createElement('div');
    el.className = 'skb-sum';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Podsumowanie');
    var card = document.createElement('div');
    card.className = 'skb-sum-in';
    el.appendChild(card);
    function close() {
      el.remove();
      document.documentElement.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      try { prevFocus && prevFocus.focus(); } catch (e) {}
    }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } }
    var rt = null;
    function onResize() { clearTimeout(rt); rt = setTimeout(function () { if (sumState.mode === 'week') draw(); }, 150); }
    el.addEventListener('click', function (e) { if (e.target === el) close(); });
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(el);
    function draw() { renderSummary(card, close, draw); }
    draw();
    setTimeout(function () { try { card.querySelector('.skb-x').focus(); } catch (e) {} }, 30);
  }

  function kpi(label, value, sub) {
    return '<div class="skb-kpi"><small>' + label + '</small><b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function learnDetail(r) {
    var parts = [], n = (r.ok || 0) + (r.bad || 0);
    if (n) parts.push(plural(n, 'odpowiedź', 'odpowiedzi', 'odpowiedzi') + ': ' + (r.ok || 0) + ' dobrze, ' + plural(r.bad || 0, 'błąd', 'błędy', 'błędów'));
    if (r.fix) parts.push(plural(r.fix, 'poprawka', 'poprawki', 'poprawek'));
    if (r.sets) parts.push(plural(r.sets, 'zestaw', 'zestawy', 'zestawów') + (r.clean ? ' (' + r.clean + ' bez błędu)' : ''));
    if (r.st) parts.push('+' + r.st + ' ★');
    if (r.sec) parts.push(fmtTime(r.sec));
    return parts.join(' · ') || 'tylko zajrzało';
  }
  function gameDetail(r, menu) {
    var parts = [];
    if (r.sec) parts.push(fmtTime(r.sec));
    if (r.op && !menu) parts.push('uruchomiona ' + r.op + '×');
    if (r.sp) parts.push('wydane ' + r.sp + ' ★');
    if (r.rf) parts.push('zwrot ' + r.rf + ' ★');
    if (r.st || r.gf) parts.push((menu ? 'zadania dnia i prezenty ' : 'zdobyte ') + '+' + ((r.st || 0) + (r.gf || 0)) + ' ★');
    return parts.join(' · ') || 'tylko zajrzało';
  }

  function renderSummary(card, close, redraw) {
    var mode = sumState.mode, day = sumState.day, t = today();
    var dates = [];
    if (mode === 'day') dates = [day];
    else for (var i = 6; i >= 0; i--) dates.push(shiftDay(t, -i));
    var m = merge(dates), apps = m.apps;
    // a level gift alone is not learning: drop rows that hold nothing else (the gift still counts below)
    var giftsOnly = 0;
    Object.keys(apps).forEach(function (a) {
      if (a === 'naukagry') return;
      Object.keys(apps[a]).forEach(function (tp) {
        var r = apps[a][tp];
        if (Object.keys(r).every(function (f) { return f === 'gf' || !r[f]; })) { giftsOnly += r.gf || 0; delete apps[a][tp]; }
      });
      if (!Object.keys(apps[a]).length) delete apps[a];
    });
    var learnApps = Object.keys(apps).filter(function (a) { return a !== 'naukagry'; })
      .sort(function (a, b) { return (SUBJ[a] ? Object.keys(SUBJ).indexOf(a) : 9) - (SUBJ[b] ? Object.keys(SUBJ).indexOf(b) : 9); });
    var L = { gf: giftsOnly }; learnApps.forEach(function (a) { addTo(L, sumOf(apps[a])); });
    var G = sumOf(apps.naukagry || {});
    var gameNames = Object.keys(apps.naukagry || {}).filter(function (k) { return k; });
    var first = (L.ok || 0) + (L.bad || 0);
    var j = jread();

    var h = '<div class="skb-sum-hd"><h2>Podsumowanie</h2><button type="button" class="skb-b skb-x" aria-label="Zamknij">✕</button></div>';
    h += '<div class="skb-tools"><span class="skb-seg" role="group" aria-label="Zakres">' +
      '<button type="button" data-mode="day" data-off="0" aria-pressed="' + (mode === 'day' && day === t) + '">Dziś</button>' +
      '<button type="button" data-mode="day" data-off="-1" aria-pressed="' + (mode === 'day' && day === shiftDay(t, -1)) + '">Wczoraj</button>' +
      '<button type="button" data-mode="week" aria-pressed="' + (mode === 'week') + '">7 dni</button></span>';
    if (mode === 'day') {
      h += '<span class="skb-nav"><button type="button" class="skb-b" data-step="-1" aria-label="Poprzedni dzień"' + (dayDiff(day, t) >= JDAYS - 1 ? ' disabled' : '') + '>‹</button>' +
        '<span>' + esc(dayTitle(day)) + '</span>' +
        '<button type="button" class="skb-b" data-step="1" aria-label="Następny dzień"' + (day >= t ? ' disabled' : '') + '>›</button></span>';
    } else {
      h += '<span class="skb-muted">' + esc(dayTitle(dates[0]).replace(/^[^,]+, /, '')) + ' – ' + esc(dayTitle(t).replace(/^[^,]+, /, '')) + '</span>';
    }
    h += '</div>';

    h += '<div class="skb-kpis">' +
      kpi('Gwiazdki z nauki', (L.st || 0) + ' ★', mode === 'week' ? 'aktywne dni: ' + m.active + ' z 7' : '') +
      kpi('Odpowiedzi', first, first ? Math.round((L.ok || 0) / first * 100) + '% dobrze za 1. razem' : '') +
      kpi('Zestawy', L.sets || 0, L.clean ? L.clean + ' bez błędu' : '') +
      kpi('Czas nauki', fmtTime(L.sec), '') +
      kpi('Czas w grach', fmtTime(G.sec), gameNames.length ? plural(gameNames.length, 'gra', 'gry', 'gier') : '') +
      kpi('Wydane w grach', (G.sp || 0) + ' ★', G.rf ? 'zwroty +' + G.rf + ' ★' : '') +
      '</div>';

    if (mode === 'week') {
      h += '<div class="skb-charts">' +
        '<div class="skb-chart" data-chart="stars"><h3>Gwiazdki z nauki</h3><div class="skb-leg"></div><div class="skb-plot"></div></div>' +
        '<div class="skb-chart" data-chart="time"><h3>Czas (minuty)</h3><div class="skb-leg"></div><div class="skb-plot"></div></div>' +
        '</div><p class="skb-muted" style="margin:0">Stuknij słupek, żeby zobaczyć ten dzień.</p>';
    }

    h += '<div class="skb-sec"><h3>Nauka</h3>';
    if (!learnApps.length) h += '<p class="skb-muted" style="margin:0">' + (mode === 'day' ? 'Tego dnia' : 'W tym tygodniu') + ' nie było nauki.</p>';
    learnApps.forEach(function (a) {
      var tot = sumOf(apps[a]);
      h += '<div class="skb-grp"><div class="skb-grp-hd"><span class="skb-sw" style="background:' + subjColor(a) + '"></span><b>' + esc(subjName(a)) + '</b>' +
        '<small>' + (tot.st || 0) + ' ★ · ' + fmtTime(tot.sec) + '</small></div>';
      Object.keys(apps[a]).sort(function (x, y) { return (apps[a][y].sec || 0) - (apps[a][x].sec || 0); }).forEach(function (tp) {
        h += '<div class="skb-row"><span>' + esc(tp || 'bez działu') + '</span><small>' + esc(learnDetail(apps[a][tp])) + '</small></div>';
      });
      h += '</div>';
    });
    h += '</div>';

    h += '<div class="skb-sec"><h3>Gry</h3>';
    if (!apps.naukagry) h += '<p class="skb-muted" style="margin:0">' + (mode === 'day' ? 'Tego dnia' : 'W tym tygodniu') + ' nie było gier.</p>';
    else {
      h += '<div class="skb-grp">';
      gameNames.sort(function (x, y) { return (apps.naukagry[y].sec || 0) - (apps.naukagry[x].sec || 0); }).forEach(function (g) {
        h += '<div class="skb-row"><span>' + esc(g) + '</span><small>' + esc(gameDetail(apps.naukagry[g])) + '</small></div>';
      });
      if (apps.naukagry['']) h += '<div class="skb-row"><span>Sklepik z grami</span><small>' + esc(gameDetail(apps.naukagry[''], true)) + '</small></div>';
      h += '</div>';
    }
    h += '</div>';

    if (L.gf) h += '<p class="skb-muted" style="margin:0">Prezenty za poziomy: +' + L.gf + ' ★.</p>';
    h += '<p class="skb-muted" style="margin:0">Czas liczy się tylko wtedy, gdy dziecko coś stuka lub klika; karta zostawiona bez ruchu przestaje się liczyć po 1,5 minuty. ' +
      'Historia zapisuje się w tej przeglądarce od ' + esc(dayTitle(j.since || t).replace(/^[^,]+, /, '')) + ' (ostatnie ' + JDAYS + ' dni).</p>';

    h += '<div class="skb-bk"><h3>Kopia zapasowa</h3>' +
      '<p class="skb-muted" style="margin:0">Plik z wszystkimi postępami: gwiazdki, poziom, nauka w Matmie, Angielskim i Polskim, gry i ta historia. ' +
      'Wczytanie kopii zastępuje to, co jest teraz na tym urządzeniu.</p>' +
      '<div class="skb-row-b"><button type="button" class="skb-b" data-act="export">💾 Zapisz kopię do pliku</button>' +
      '<button type="button" class="skb-b" data-act="import">📂 Wczytaj kopię z pliku</button></div>' +
      '<input type="file" accept=".json,application/json" hidden></div>';

    card.innerHTML = h;
    card.querySelector('.skb-x').onclick = close;
    [].forEach.call(card.querySelectorAll('[data-mode]'), function (b) {
      b.onclick = function () { sumState.mode = b.dataset.mode; if (sumState.mode === 'day') sumState.day = shiftDay(t, +b.dataset.off || 0); redraw(); };
    });
    [].forEach.call(card.querySelectorAll('[data-step]'), function (b) {
      b.onclick = function () { sumState.day = shiftDay(sumState.day, +b.dataset.step); redraw(); card.querySelector('[data-step="' + b.dataset.step + '"]').focus(); };
    });
    var fileIn = card.querySelector('input[type=file]');
    card.querySelector('[data-act=export]').onclick = function () { exportFile(); };
    card.querySelector('[data-act=import]').onclick = function () { fileIn.value = ''; fileIn.click(); };
    fileIn.onchange = function () { if (fileIn.files && fileIn.files[0]) importFile(fileIn.files[0]); };

    if (mode === 'week') {
      var j2 = j.days, subjects = learnApps.length ? learnApps : ['matma', 'angielski', 'polski'];
      var rows = dates.map(function (d) {
        var day2 = isObj(j2[d]) ? j2[d] : {}, st = {}, tm = {};
        subjects.forEach(function (a) { var s = sumOf(isObj(day2[a]) ? day2[a] : {}); st[a] = s.st || 0; tm[a] = (s.sec || 0) / 60; });
        tm.naukagry = (sumOf(isObj(day2.naukagry) ? day2.naukagry : {}).sec || 0) / 60;
        var dt = parseDay(d);
        return { d: d, label: DOW_S[dt.getDay()] + ' ' + dt.getDate(), today: d === t, stars: st, time: tm };
      });
      var sSeries = subjects.map(function (a) { return { key: a, name: subjName(a), c: subjColor(a) }; });
      var go = function (d) { sumState.mode = 'day'; sumState.day = d; redraw(); card.scrollIntoView(); };
      barChart(card.querySelector('[data-chart=stars]'), rows, 'stars', sSeries, function (v) { return String(Math.round(v)); }, ' ★', go);
      barChart(card.querySelector('[data-chart=time]'), rows, 'time', sSeries.concat([{ key: 'naukagry', name: 'Gry', c: GAMES_C }]),
        function (v) { return String(Math.round(v)); }, ' min', go);
    }
  }

  function niceMax(v) {
    if (v <= 0) return 10;
    var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  // stacked bars, one per day; color = subject (fixed), 2px gaps between segments, rounded top, total above
  function barChart(box, rows, field, series, fmt, unit, onPick) {
    box.querySelector('.skb-leg').innerHTML = series.map(function (s) {
      return '<span><i class="skb-sw" style="background:' + s.c + '"></i>' + esc(s.name) + '</span>';
    }).join('');
    var plot = box.querySelector('.skb-plot');
    var W = Math.max(260, Math.round(plot.clientWidth || 340)), H = 190, padL = 30, padR = 4, padT = 18, padB = 24;
    var max = 0;
    rows.forEach(function (r) { r.sum = 0; series.forEach(function (s) { r.sum += r[field][s.key] || 0; }); max = Math.max(max, r.sum); });
    var top = niceMax(max), ph = H - padT - padB, slot = (W - padL - padR) / rows.length, bw = Math.max(10, Math.min(34, slot * 0.55));
    var base = H - padB, svg = '';
    [0, 0.5, 1].forEach(function (k) {
      var y = base - ph * k;
      svg += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '" stroke="' + (k ? '#e6ecf7' : '#b9c4dc') + '" stroke-width="1"/>' +
        '<text x="' + (padL - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="#5a6690">' + fmt(top * k) + '</text>';
    });
    rows.forEach(function (r, i) {
      var x = padL + slot * i + (slot - bw) / 2, cur = base, drawn = [], tip = [];
      series.forEach(function (s) {
        var v = r[field][s.key] || 0;
        if (v > 0) tip.push(s.name + ': ' + fmt(v) + unit);
        var hgt = v / top * ph;
        if (hgt <= 0) return;
        var gap = drawn.length ? 2 : 0, dh = Math.max(1.5, hgt - gap), y = cur - hgt;
        drawn.push({ x: x, y: y, h: dh, c: s.c });
        cur = y;
      });
      drawn.forEach(function (sg, k) {
        if (k === drawn.length - 1) {
          var rr = Math.min(4, sg.h, bw / 2);
          svg += '<path fill="' + sg.c + '" d="M' + sg.x + ' ' + (sg.y + sg.h) + 'V' + (sg.y + rr) + 'Q' + sg.x + ' ' + sg.y + ' ' + (sg.x + rr) + ' ' + sg.y +
            'H' + (sg.x + bw - rr) + 'Q' + (sg.x + bw) + ' ' + sg.y + ' ' + (sg.x + bw) + ' ' + (sg.y + rr) + 'V' + (sg.y + sg.h) + 'Z"/>';
        } else svg += '<rect fill="' + sg.c + '" x="' + sg.x + '" y="' + sg.y + '" width="' + bw + '" height="' + sg.h + '"/>';
      });
      var cx = x + bw / 2;
      if (r.sum > 0) svg += '<text x="' + cx + '" y="' + (cur - 5) + '" text-anchor="middle" font-size="12" fill="#1d2f6f">' + fmt(r.sum) + '</text>';
      svg += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle" font-size="12" fill="' + (r.today ? '#1d2f6f' : '#5a6690') + '"' + (r.today ? ' font-weight="700"' : '') + '>' + esc(r.label) + '</text>';
      svg += '<rect class="hit" data-d="' + r.d + '" x="' + (padL + slot * i) + '" y="0" width="' + slot + '" height="' + H + '" rx="6"><title>' +
        esc(dayTitle(r.d) + (tip.length ? '\n' + tip.join('\n') : '\nnic')) + '</title></rect>';
    });
    plot.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' +
      esc(box.querySelector('h3').textContent + ': ' + rows.map(function (r) { return r.label + ' ' + fmt(r.sum); }).join(', ')) + '">' + svg + '</svg>';
    [].forEach.call(plot.querySelectorAll('.hit'), function (h) { h.addEventListener('click', function () { onPick(h.getAttribute('data-d')); }); });
  }

  function mountSummaryButton(container, label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'skb-sum-btn';
    b.textContent = label || '📊 Podsumowanie dla rodzica';
    b.onclick = openSummary;
    if (!document.getElementById('skb-sum-css')) {
      var st = document.createElement('style'); st.id = 'skb-sum-css'; st.textContent = SUM_CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    container.appendChild(b);
    return b;
  }

  // ---------- backup file: every app's localStorage on this origin ----------
  var BK_FORMAT = 'naukagry-kopia', BK_KEYS = /^(skarbonka|dziennik|naukagry|matma|angielski|polski)\./;
  function backupKeys() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (BK_KEYS.test(k)) out.push(k); } } catch (e) {}
    return out.sort();
  }
  function exportData() {
    tick(); flushTime();
    var data = {};
    backupKeys().forEach(function (k) { try { data[k] = localStorage.getItem(k); } catch (e) {} });
    if (memoryNewer && memory) data[KEY] = JSON.stringify(memory);
    var s = read(), L = levelOf(s.earned);
    return { format: BK_FORMAT, v: 1, created: new Date().toISOString(), level: L.level, balance: s.balance, data: data };
  }
  function exportFile() {
    var name = 'postepy-' + today() + '.json';
    var text = JSON.stringify(exportData(), null, 1);
    var blob = new Blob([text], { type: 'application/json' });
    // phones: the share sheet saves to Files / Drive; elsewhere a plain download
    try {
      var file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer:coarse)').matches) {
        navigator.share({ files: [file], title: name }).catch(function (e) { if (e && e.name !== 'AbortError') download(); });
        return;
      }
    } catch (e) {}
    download();
    function download() {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    }
  }
  // checks the file and returns { ok, error, data, info } without changing anything
  function readBackup(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { return { ok: false, error: 'To nie jest plik kopii (zły format).' }; }
    if (!isObj(o) || o.format !== BK_FORMAT || !isObj(o.data)) return { ok: false, error: 'To nie jest plik kopii z tych aplikacji.' };
    var data = {}, n = 0;
    for (var k in o.data) if (BK_KEYS.test(k) && typeof o.data[k] === 'string') { data[k] = o.data[k]; n++; }
    if (!n) return { ok: false, error: 'Plik kopii jest pusty.' };
    var w = null; try { w = JSON.parse(data[KEY] || 'null'); } catch (e) {}
    var lvl = isObj(w) ? levelOf(num(w.earned, 0)).level : null, bal = isObj(w) ? num(w.balance, 0) : null;
    var when = typeof o.created === 'string' ? new Date(o.created) : null;
    return { ok: true, data: data, created: when && !isNaN(when) ? when : null, level: lvl, balance: bal };
  }
  function restore(data) {
    var old = {};
    backupKeys().forEach(function (k) { old[k] = localStorage.getItem(k); });
    try {
      Object.keys(old).forEach(function (k) { localStorage.removeItem(k); });
      Object.keys(data).forEach(function (k) { localStorage.setItem(k, data[k]); });
    } catch (e) {
      try { backupKeys().forEach(function (k) { localStorage.removeItem(k); }); Object.keys(old).forEach(function (k) { localStorage.setItem(k, old[k]); }); } catch (e2) {}
      return false;
    }
    memory = null; memoryNewer = false; pend = 0;
    return true;
  }
  function importFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var b = readBackup(String(fr.result || ''));
      if (!b.ok) { alert(b.error); return; }
      var when = b.created ? b.created.getDate() + ' ' + MON[b.created.getMonth()] + ' ' + b.created.getFullYear() + ', ' +
        String(b.created.getHours()).padStart(2, '0') + ':' + String(b.created.getMinutes()).padStart(2, '0') : 'nieznana data';
      var cur = read();
      var msg = 'Wczytać kopię z ' + when + '?\n\n' +
        (b.level != null ? 'W kopii: poziom ' + b.level + ', ' + b.balance + ' ★.\n' : '') +
        'Teraz: poziom ' + levelOf(cur.earned).level + ', ' + cur.balance + ' ★.\n\n' +
        'Obecne postępy na tym urządzeniu zostaną zastąpione. Zamknij najpierw inne otwarte karty z Matmą, Angielskim, Polskim i grami.';
      if (!confirm(msg)) return;
      if (!restore(b.data)) { alert('Nie udało się wczytać kopii (brak miejsca w przeglądarce). Nic nie zostało zmienione.'); return; }
      act = { app: null, topic: '' };
      alert('Kopia wczytana.');
      location.reload();
    };
    fr.onerror = function () { alert('Nie udało się odczytać pliku.'); };
    fr.readAsText(file);
  }

  // ---------- session helper for learning apps ----------
  // var S = Skarbonka.session('matma');
  // S.correct()     first-try correct answer -> base + step x streak tier (RATES[app])
  // S.wrong()       wrong first try -> streak one tier down, set is no longer clean
  // S.retry()       correct answer to an item that was wrong before -> RATES[app].retry
  // S.setDone()     finished set -> +1 per 2 answers, doubled if clean, + daily bonus; resets set state
  // S.newSet()      start a set over without the bonus (e.g. settings changed)
  function session(app) {
    var rate = rateOf(app);
    var st = { streak: 0, clean: true, answered: 0 };
    if (act.app !== app) activity(app, '');
    function fire(n, label) { if (n > 0) flyUp('+' + n, label); }
    return {
      get streak() { return st.streak; },
      correct: function () {
        st.streak++; st.answered++;
        jadd(app, { ok: 1 });
        var p = pointsForStreak(st.streak, app);
        earn(p, app, 'dobra odpowiedź, seria ' + st.streak);
        fire(p, st.streak >= 3 ? 'seria ' + st.streak : '');
        if (st.streak === 5 || st.streak === 10 || (st.streak > 10 && st.streak % 10 === 0)) streakBurst(st.streak);
        render();
        return p;
      },
      wrong: function () { st.streak = streakAfterWrong(st.streak); st.clean = false; st.answered++; jadd(app, { bad: 1 }); render(); return 0; },
      retry: function () { var p = rate.retry * LEARN_MUL; jadd(app, { fix: 1 }); earn(p, app, 'poprawka'); fire(p, 'poprawka'); render(); return p; },
      setDone: function () {
        if (st.answered === 0) return 0;
        var ts = read(); bumpToday(ts, 'sets', 1); write(ts);
        jadd(app, { sets: 1, clean: st.clean ? 1 : 0 });
        var half = Math.ceil(st.answered / 2), b = (half + (st.clean ? half : 0)) * LEARN_MUL;
        earn(b, app, st.clean ? 'zestaw bez błędu' : 'zestaw ukończony');
        var d = dailyBonus(app);
        fire(b + d, st.clean ? 'zestaw bez błędu!' : 'zestaw ukończony');
        st.clean = true; st.answered = 0;
        render();
        return b + d;
      },
      newSet: function () { st.clean = true; st.answered = 0; },
      _st: st
    };
  }

  // ---------- UI: header badge, fly-up, streak burst, level-up overlay ----------
  var CSS = [
    '.skb{--skb-star:#e3a008;--skb-lvl:#7a4fc4;--skb-bg:rgba(255,255,255,.92);--skb-ink:#1d2f6f;',
    'display:inline-flex;align-items:center;gap:8px;font:inherit;line-height:1;color:var(--skb-ink);background:var(--skb-bg);',
    'border:2px solid var(--skb-ink);border-radius:999px;padding:4px 10px 4px 8px;text-decoration:none;white-space:nowrap;',
    '-webkit-tap-highlight-color:transparent;position:relative;flex:none}',
    '.skb:focus-visible{outline:3px solid var(--skb-lvl);outline-offset:2px}',
    '.skb-star{color:var(--skb-star);font-size:1.1em}',
    '.skb-bal{font-variant-numeric:tabular-nums;font-weight:700}',
    '.skb-lvl{display:inline-flex;align-items:center;gap:4px;color:var(--skb-lvl);font-weight:700;font-variant-numeric:tabular-nums}',
    '.skb-ln{background:var(--skb-lvl);color:var(--skb-ln-fg,#fff);border-radius:999px;min-width:1.45em;padding:2px .35em 1px;text-align:center;line-height:1}',
    '.skb-bar{width:34px;height:7px;border-radius:9px;background:rgba(122,79,196,.18);overflow:hidden;display:inline-block}',
    '.skb-bar>i{display:block;height:100%;background:var(--skb-lvl);width:0;transition:width .4s}',
    '.skb-fl{color:#cf412d;font-weight:700;font-variant-numeric:tabular-nums}',
    '.skb-fl[hidden]{display:none}',
    '.skb-fly{position:fixed;z-index:9998;pointer-events:none;font-weight:700;font-size:28px;color:#e3a008;',
    'text-shadow:0 2px 0 #fff,0 0 8px rgba(0,0,0,.18);left:50%;top:38%;transform:translate(-50%,0);text-align:center;',
    'animation:skbfly 1.1s ease-out forwards;font-family:inherit}',
    '.skb-fly small{display:block;font-size:15px;color:#7a4fc4}',
    '@keyframes skbfly{0%{opacity:0;transform:translate(-50%,10px) scale(.7)}15%{opacity:1;transform:translate(-50%,0) scale(1.1)}',
    '70%{opacity:1}100%{opacity:0;transform:translate(-50%,-70px) scale(1)}}',
    '.skb-burst{position:fixed;inset:0;z-index:9997;pointer-events:none;display:flex;align-items:center;justify-content:center}',
    '.skb-burst b{font-size:64px;color:#cf412d;text-shadow:0 3px 0 #fff;animation:skbburst 1.4s ease-out forwards}',
    '@keyframes skbburst{0%{transform:scale(.3);opacity:0}25%{transform:scale(1.15);opacity:1}75%{opacity:1}100%{transform:scale(1.4);opacity:0}}',
    '.skb-lu{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;',
    'background:rgba(29,47,111,.55);padding:24px;font-family:inherit}',
    '.skb-lu-card{background:#fff;color:#1d2f6f;border:3px solid #1d2f6f;border-radius:22px;padding:28px 24px;max-width:360px;width:100%;',
    'text-align:center;display:flex;flex-direction:column;gap:12px;animation:skbpop .45s cubic-bezier(.2,1.6,.4,1)}',
    '.skb-lu-card h2{margin:0;font-size:44px;line-height:1;color:#7a4fc4;font-weight:400}',
    '.skb-lu-card p{margin:0;font-size:20px;line-height:1.35}',
    '.skb-lu-card .skb-big{font-size:84px;line-height:1;color:#e3a008}',
    '.skb-lu-card button,.skb-lu-card a{font:inherit;font-size:22px;padding:10px 18px;border-radius:14px;border:2px solid #1d2f6f;cursor:pointer;text-decoration:none}',
    '.skb-lu-card button{background:#7a4fc4;color:#fff;border-color:#7a4fc4}',
    '.skb-lu-card a{background:#fff;color:#1d2f6f}',
    '@keyframes skbpop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}',
    '@media (prefers-reduced-motion:reduce){.skb-fly,.skb-burst b,.skb-lu-card{animation-duration:.01s}.skb-bar>i{transition:none}}'
  ].join('');
  function injectCss() {
    if (document.getElementById('skb-css')) return;
    var st = document.createElement('style'); st.id = 'skb-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  var badges = [];
  var currentSession = null;
  // mountBadge(container, { href, session }) -> renders the wallet pill; tapping it opens the games
  function mountBadge(container, opts) {
    opts = opts || {};
    injectCss();
    var a = document.createElement('a');
    a.className = 'skb';
    a.href = opts.href === undefined ? GAMES_URL : opts.href;
    if (!opts.href && opts.href !== undefined) a.removeAttribute('href');
    a.setAttribute('aria-label', 'Gwiazdki i poziom, otwórz gry');
    a.innerHTML = '<span class="skb-star" aria-hidden="true">★</span><span class="skb-bal">0</span>' +
      '<span class="skb-lvl"><span>poz.</span><span class="skb-ln">1</span><span class="skb-bar"><i></i></span></span>' +
      '<span class="skb-fl" hidden>🔥<span class="skb-fn">0</span></span>';
    container.appendChild(a);
    if (opts.session) currentSession = opts.session;
    badges.push(a);
    render();
    return a;
  }
  function render() {
    if (!badges.length) return;
    var s = read(), L = levelOf(s.earned);
    var streak = currentSession ? currentSession.streak : 0;
    badges.forEach(function (a) {
      a.querySelector('.skb-bal').textContent = s.balance;
      a.querySelector('.skb-ln').textContent = L.level;
      a.querySelector('.skb-bar>i').style.width = (L.into / L.need * 100).toFixed(1) + '%';
      var fl = a.querySelector('.skb-fl');
      fl.hidden = streak < 3;
      a.querySelector('.skb-fn').textContent = streak;
      a.title = s.balance + ' gwiazdek · poziom ' + L.level + ' (' + L.into + '/' + L.need + ')';
    });
  }
  on(render);
  function useSession(sess) { currentSession = sess; render(); }

  function flyUp(text, sub) {
    if (!document.body) return;
    injectCss();
    var el = document.createElement('div');
    el.className = 'skb-fly';
    el.innerHTML = '★ ' + text + (sub ? '<small>' + sub + '</small>' : '');
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1200);
  }
  function streakBurst(n) {
    if (!document.body) return;
    injectCss();
    var el = document.createElement('div');
    el.className = 'skb-burst';
    el.innerHTML = '<b>🔥 ' + n + ' z rzędu!</b>';
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1500);
  }
  var luQueue = [];
  function showLevelUp(res) {
    if (!document.body || !res.levels.length) return;
    injectCss();
    var lvl = res.levels[res.levels.length - 1];
    var el = document.createElement('div');
    el.className = 'skb-lu';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    var lines = '';
    if (res.unlocked.length) lines += '<p>Nowa gra: <b>' + res.unlocked.join(', ') + '</b></p>';
    if (res.gift) lines += '<p>Prezent: <b>+' + res.gift + ' ★</b></p>';
    lines += '<p>W sklepikach gier czekają nowe rzeczy.</p>';
    el.innerHTML = '<div class="skb-lu-card"><div class="skb-big">★</div><h2>Poziom ' + lvl + '!</h2>' + lines +
      '<button type="button">Super!</button>' + (location.pathname.indexOf(GAMES_URL) === 0 ? '' : '<a href="' + GAMES_URL + '">Do gier ★</a>') + '</div>';
    el.querySelector('button').onclick = function () { el.remove(); };
    el.addEventListener('click', function (e) { if (e.target === el) el.remove(); });
    document.body.appendChild(el);
    luQueue.push(el);
    setTimeout(function () { try { el.querySelector('button').focus(); } catch (e) {} }, 50);
  }

  window.Skarbonka = {
    version: SKARBONKA_VERSION,
    KEY: KEY,
    UNLOCKS: UNLOCKS,
    get: read,
    earn: earn,
    spend: spend,
    refund: refund,
    gift: gift,
    dailyBonus: dailyBonus,
    todayStats: todayStats,
    need: need,
    levelOf: levelOf,
    level: function () { return levelOf(read().earned); },
    pointsForStreak: pointsForStreak,
    streakAfterWrong: streakAfterWrong,
    RATES: RATES,
    session: session,
    useSession: useSession,
    mountBadge: mountBadge,
    flyUp: flyUp,
    on: on,
    // journal + parent summary + backup file
    activity: activity,
    track: function (app, add, topic) { jadd(app, add, topic); },
    openSummary: openSummary,
    mountSummaryButton: mountSummaryButton,
    journal: function () { tick(); flushTime(); return jread(); },
    exportData: exportData,
    readBackup: readBackup,
    restore: restore,
    // tests / parent tools
    _reset: function () { write(fresh()); },
    _export: function () { return btoa(unescape(encodeURIComponent(JSON.stringify(read())))); },
    _import: function (code) { var s = JSON.parse(decodeURIComponent(escape(atob(code)))); if (s && s.v === 1) write(s); }
  };
})();
