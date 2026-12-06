/*
 * Farma: Pory roku i sobotni Targ (Farma 5) for the Farma game (games/ogrodek.js). Loaded after farma-kuchnia.js and
 * before ogrodek.js (which adds the seasonal plants to its catalogue, BY, like the cross-bred flowers).
 * NG.farma.pory = pure logic (no DOM: the Node economy test uses it), the seasonal drawings and the cards (sheets).
 * Seasons follow the real calendar (season(date): wiosna Mar-May, lato Jun-Aug, jesień Sep-Nov, zima Dec-Feb). Every
 * scene gets the season's palette and decor (snow, falling leaves, blossoms); nothing dies and nothing grows slower.
 * Seasonal plants (PLANTS) are sold only in their season, planted ones keep growing after it; the seed rules are the
 * garden's (a bought seed pays back at most 95% of its price, a free one nothing). Winter ones grow under a glass cloche.
 * Events: Choinka on the farmyard (1 Dec - 6 Jan: hang apples, nuts, cookies, bouquets: hearts from the neighbours),
 * Pisanki before Easter (paint eggs from the hens: hearts), the giant pumpkin contest at the Targ in October.
 * Targ (every Saturday, on the farmyard): the neighbours' wishes (WISHES) earn ribbons (gold / silver / blue: stickers and
 * a medal count) for showing a product (it is only shown, nothing is taken); the Kramik sells pure decorations for stars
 * (TARG_DECO, never paid back). Events and the Targ never pay stars.
 * Save: st.farm.pory = { last: season of the last card, kg: the biggest giant pumpkin, rib: { z, s, n }, nbi,
 *   tree: { id, orn: [k], full }, pis: { id, eggs: [pattern], full }, targ: { d, done: { wish: ribbon } } }.
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};
  var INK = '#1d2f6f', FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var HOUR = 3600e3, DAY = 24 * HOUR;
  var SEASONS = ['wiosna', 'lato', 'jesien', 'zima'];
  var SN = { wiosna: { n: 'Wiosna', ic: '🌷', w: 'wiosną', next: 'lato' }, lato: { n: 'Lato', ic: '☀️', w: 'latem', next: 'jesien' },
    jesien: { n: 'Jesień', ic: '🍂', w: 'jesienią', next: 'zima' }, zima: { n: 'Zima', ic: '❄️', w: 'zimą', next: 'wiosna' } };
  // seasonal plants: like the garden's PLANTS (games/ogrodek.js draws them with its plant types), sold only in their
  // season. cloche: grows under a glass cloche. pump: a pumpkin with a weight (2 = a giant one, for the contest)
  var PLANTS = [
    { k: 'krokus', n: 'krokus', season: 'wiosna', lv: 1, price: 25, h: 12, type: 'flower', head: 'cup', tall: 0.3, pc: '#9a72d8' },
    { k: 'narcyz', n: 'narcyz', season: 'wiosna', lv: 2, price: 40, h: 30, type: 'flower', head: 'daffodil', tall: 0.75, pc: '#fbe36a', cc: '#f08a24' },
    { k: 'borowka', n: 'borówka', season: 'lato', lv: 1, price: 35, h: 30, type: 'bush', fruit: 'round', fc: '#4a5fc4', fl: '#ffffff' },
    { k: 'arbuz', n: 'arbuz', season: 'lato', lv: 2, price: 55, h: 48, type: 'pumpkin', fc: '#3f9a45', melon: 1 },
    { k: 'kapusta', n: 'kapusta', season: 'jesien', lv: 1, price: 30, h: 30, type: 'leafy', hc: '#d9f0b6' },
    { k: 'dynia_olbrzym', n: 'dynia-olbrzym', season: 'jesien', lv: 2, price: 70, h: 72, type: 'pumpkin', fc: '#f08a24', giant: 1, pump: 2 },
    { k: 'rzodkiew_zim', n: 'zimowa rzodkiewka', season: 'zima', lv: 1, price: 30, h: 8, type: 'root', shape: 'round', fc: '#a65bc8', cloche: 1 },
    { k: 'jarmuz', n: 'jarmuż', season: 'zima', lv: 1, price: 40, h: 30, type: 'leafy', kale: 1, cloche: 1 }
  ];
  var PB = {}; PLANTS.forEach(function (P) { PB[P.k] = P; });
  var FORMS = {
    krokus: ['krokusa', 'krokusy', 'krokusów'], narcyz: ['narcyza', 'narcyzy', 'narcyzów'], borowka: ['borówkę', 'borówki', 'borówek'], arbuz: ['arbuza', 'arbuzy', 'arbuzów'],
    kapusta: ['kapustę', 'kapusty', 'kapust'], dynia_olbrzym: ['dynię-olbrzyma', 'dynie-olbrzymy', 'dyń-olbrzymów'],
    rzodkiew_zim: ['zimową rzodkiewkę', 'zimowe rzodkiewki', 'zimowych rzodkiewek'], jarmuz: ['jarmuż', 'jarmuże', 'jarmużów']
  };
  // decorations: the seasonal one in the shop (only in its season) and the Kramik's at the Targ (Saturdays); all are
  // bought once with stars and never paid back. w, h: the size in garden units (games/ogrodek.js DECOS)
  var DECO = [
    { k: 'swierk', n: 'mała choinka', price: 90, lv: 1, w: 56, h: 92, season: 'zima', note: 'świeci w zimie' },
    { k: 'flaga', n: 'flaga z proporczykami', price: 60, lv: 1, w: 70, h: 96, targ: 1 },
    { k: 'wiatraczek', n: 'wiatraczek', price: 45, lv: 1, w: 40, h: 74, targ: 1 },
    { k: 'karmnik', n: 'karmnik', price: 70, lv: 1, w: 50, h: 90, targ: 1 },
    { k: 'lampion', n: 'lampion z dyni', price: 80, lv: 1, w: 44, h: 44, targ: 1 }
  ];
  var DB = {}; DECO.forEach(function (d) { DB[d.k] = d; });
  var TREE_CAP = 10, PIS_CAP = 6;
  var ORN = ['jablko', 'orzechy', 'ciastko', 'bukiet'];   // what hangs on the Christmas tree (bukiet = any bouquet)
  var RIB = { z: { n: 'złota', acc: 'złotą', c: '#e3a008', c2: '#f7d36a' }, s: { n: 'srebrna', acc: 'srebrną', c: '#9aa3b8', c2: '#dfe3ec' }, n: { n: 'niebieska', acc: 'niebieską', c: '#3f86d8', c2: '#9fc7f2' } };
  var NBN = 8;   // neighbours (ANIMALS in ogrodek.js)

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function plants() { return (NG.farma && NG.farma.plants) || {}; }
  function KC() { return NG.farma && NG.farma.kuchnia; }

  // ---------- the calendar ----------
  // debug only (NG_DEBUG.ogrodek.season / .sat / .event): a forced season, Saturday (true / false) or event ('' = none)
  var force = { season: '', sat: null, ev: null };
  function toDate(d) { return d == null ? new Date() : d instanceof Date ? d : new Date(d); }
  function season(d) { var m = toDate(d).getMonth(); return m >= 2 && m <= 4 ? 'wiosna' : m >= 5 && m <= 7 ? 'lato' : m >= 8 && m <= 10 ? 'jesien' : 'zima'; }
  function cur(now) { return force.season || season(now == null ? Date.now() : now); }
  function dstr(ms) { var d = toDate(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function isSat(now) { return force.sat != null ? !!force.sat : toDate(now).getDay() === 6; }
  function daysToSat(now) { return (6 - toDate(now).getDay() + 7) % 7; }
  // Easter Sunday (the Gregorian computus)
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
  }
  // the event now: 'choinka' (1 Dec - 6 Jan), 'pisanki' (13 days before Easter to Easter Monday), 'dynie' (October:
  // the giant pumpkin contest at the Targ), '' otherwise
  function event(now) {
    if (force.ev != null) return force.ev;
    var d = toDate(now), m = d.getMonth(), y = d.getFullYear();
    if (m === 11 || m === 0 && d.getDate() <= 6) return 'choinka';
    var e = easter(y).getTime(), t = d.getTime();
    if (t >= e - 13 * DAY && t < new Date(y, easter(y).getMonth(), easter(y).getDate() + 2).getTime()) return 'pisanki';
    if (m === 9) return 'dynie';
    return '';
  }
  function evYear(now) { var d = toDate(now); return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); }

  // ---------- pure logic ----------
  function poryInit(st) {
    var F = st.farm, P = F.pory;
    if (!isObj(P)) P = F.pory = {};
    if (typeof P.last !== 'string') P.last = '';
    if (!(P.kg >= 0)) P.kg = 0;
    if (!isObj(P.rib)) P.rib = {};
    ['z', 's', 'n'].forEach(function (r) { P.rib[r] = Math.max(0, P.rib[r] | 0); });
    if (!(P.nbi >= 0)) P.nbi = 0;
    if (!isObj(P.tree) || !Array.isArray(P.tree.orn)) P.tree = { id: '', orn: [], full: 0 };
    P.tree.orn = P.tree.orn.filter(function (k) { return typeof k === 'string'; }).slice(0, TREE_CAP);
    if (!isObj(P.pis) || !Array.isArray(P.pis.eggs)) P.pis = { id: '', eggs: [], full: 0 };
    P.pis.eggs = P.pis.eggs.filter(function (x) { return x >= 0; }).slice(0, PIS_CAP);
    if (!isObj(P.targ) || !isObj(P.targ.done)) P.targ = { d: '', done: {} };
    return P;
  }
  function pory(st) { return st.farm && isObj(st.farm.pory) ? st.farm.pory : poryInit(st); }
  function cnt(st, k) { var p = st.pantry[k]; return p ? Math.max(0, (+p.b || 0) + (+p.f || 0)) : 0; }
  // one piece out of the pantry, a free one first (it pays nothing at the board anyway)
  function take1(st, k) {
    var p = st.pantry[k]; if (!p || !(cnt(st, k) > 0)) return false;
    if ((+p.f || 0) > 0) p.f = +p.f - 1; else p.b = +p.b - 1;
    if (!((+p.f || 0) > 0) && !((+p.b || 0) > 0)) delete st.pantry[k];
    return true;
  }
  function nextNb(st) { var P = pory(st), a = P.nbi % NBN; P.nbi = (a + 1) % NBN; return a; }
  // a harvested pumpkin gets a weight; the biggest giant one is kept for the contest
  function weigh(st, P, rnd) {
    var r = (rnd || Math.random)(), kg = P.pump > 1 ? Math.round(32 + r * 62) : Math.round(5 + r * 18);
    if (P.pump > 1 && st.farm) { var S = pory(st); S.kg = Math.max(S.kg, kg); }
    return kg;
  }
  // the bouquets in the pantry (keys of the kitchen's BOUQUETS)
  function bouquets(st) { var K = KC(); return K ? K.BOUQUETS.filter(function (B) { return cnt(st, B.k) > 0; }).map(function (B) { return B.k; }) : []; }
  function ornHave(st, k) { if (k !== 'bukiet') return cnt(st, k); var n = 0; bouquets(st).forEach(function (b) { n += cnt(st, b); }); return n; }

  // the Christmas tree of this winter (a new one every December)
  function treeOf(st, now) { var P = pory(st), id = 'choinka-' + evYear(now); if (P.tree.id !== id) P.tree = { id: id, orn: [], full: 0 }; return P.tree; }
  // hang one ornament: k = 'jablko' | 'orzechy' | 'ciastko' | 'bukiet' (the most plentiful bouquet). like(a, pts): the
  // neighbour a likes the child pts more (a bouquet: 2); returns { k, who, pts, heart, full } or null. Never any stars.
  function treeHang(st, k, now, like) {
    var T = treeOf(st, now); if (T.orn.length >= TREE_CAP || ORN.indexOf(k) < 0) return null;
    var key = k;
    if (k === 'bukiet') { var bs = bouquets(st).sort(function (a, b) { return cnt(st, b) - cnt(st, a); }); key = bs[0]; if (!key) return null; }
    if (!take1(st, key)) return null;
    T.orn.push(k === 'bukiet' ? 'bk:' + key : k);
    var pts = k === 'bukiet' ? 2 : 1, who = nextNb(st), heart = like ? like(who, pts) : 0, full = 0;
    if (T.orn.length >= TREE_CAP && !T.full) { T.full = 1; full = 1; }
    return { k: key, who: who, pts: pts, heart: heart, full: full };
  }
  // Easter eggs of this spring: paint one egg from the pantry; returns { pat, who, heart, full } or null
  function pisOf(st, now) { var P = pory(st), id = 'pisanki-' + toDate(now).getFullYear(); if (P.pis.id !== id) P.pis = { id: id, eggs: [], full: 0 }; return P.pis; }
  function pisPaint(st, now, like, rnd) {
    var E = pisOf(st, now); if (E.eggs.length >= PIS_CAP || !take1(st, 'jajko')) return null;
    var pat = Math.floor((rnd || Math.random)() * 6); E.eggs.push(pat);
    var who = nextNb(st), heart = like ? like(who, 1) : 0, full = 0;
    if (E.eggs.length >= PIS_CAP && !E.full) { E.full = 1; full = 1; }
    return { pat: pat, who: who, heart: heart, full: full };
  }

  // ---------- the Targ: wishes and ribbons ----------
  // grade(st): 'z' gold, 's' silver, 'n' blue, '' = nothing to show. The product is only shown, never taken.
  function isVeg(P) { return P && !P.feed && !P.hyb && ['flower', 'spike', 'orchid'].indexOf(P.type) < 0; }
  function isFlower(P) { return P && ['flower', 'spike', 'orchid'].indexOf(P.type) >= 0; }
  function kinds(st, fn) { var B = plants(), n = 0, hyb = 0; for (var k in st.pantry) if (cnt(st, k) > 0 && fn(B[k])) { n++; if (B[k].hyb) hyb++; } return { n: n, hyb: hyb }; }
  var WISHES = [
    { k: 'dynia', n: 'Największa dynia', hint: 'dynię-olbrzyma (jesienią) albo dynię',
      grade: function (st) { var S = pory(st); if (cnt(st, 'dynia_olbrzym')) return S.kg >= 70 ? 'z' : S.kg >= 50 ? 's' : 'n'; return cnt(st, 'dynia') ? 'n' : ''; } },
    { k: 'bukiet', n: 'Najpiękniejszy bukiet', hint: 'bukiet z kuchni', need: 'kuchnia',
      grade: function (st) { var b = bouquets(st), r = ''; b.forEach(function (k) { var g = /krol|tecza|cud/.test(k) ? 'z' : /roza|lilia|czerwony|lawenda/.test(k) ? 's' : 'n'; if (!r || g === 'z' || g === 's' && r === 'n') r = g; }); return r; } },
    { k: 'ciasto', n: 'Pyszne ciasto', hint: 'tort, szarlotkę, babeczkę albo ciasteczka', need: 'kuchnia',
      grade: function (st) { var K = KC(), t = K && K.CAKES ? K.CAKES.some(function (C) { return cnt(st, C.k) > 0; }) : false; return t ? 'z' : cnt(st, 'placek') || cnt(st, 'babeczka') ? 's' : cnt(st, 'ciastko') ? 'n' : ''; } },
    { k: 'jajka', n: 'Piękne jajka', hint: 'jajka od kur', need: 'kury',
      grade: function (st) { var n = cnt(st, 'jajko'); return n >= 6 ? 'z' : n >= 3 ? 's' : n ? 'n' : ''; } },
    { k: 'owoce', n: 'Kosz owoców', hint: 'jabłka, gruszki albo orzechy z sadu', need: 'sad',
      grade: function (st) { var n = cnt(st, 'jablko') + cnt(st, 'gruszka') + cnt(st, 'orzechy'); return n >= 9 ? 'z' : n >= 5 ? 's' : n ? 'n' : ''; } },
    { k: 'warzywa', n: 'Kosz warzyw', hint: 'różne warzywa z ogródka',
      grade: function (st) { var n = kinds(st, isVeg).n; return n >= 5 ? 'z' : n >= 3 ? 's' : n ? 'n' : ''; } },
    { k: 'kwiaty', n: 'Kolorowe kwiaty', hint: 'różne kwiaty (krzyżówka = złota!)',
      grade: function (st) { var q = kinds(st, isFlower); return q.hyb || q.n >= 4 ? 'z' : q.n >= 2 ? 's' : q.n ? 'n' : ''; } },
    { k: 'mleko', n: 'Coś z mleka', hint: 'ser albo mleko', need: 'krowa',
      grade: function (st) { var n = cnt(st, 'mleko'); return cnt(st, 'ser') ? 'z' : n >= 2 ? 's' : n ? 'n' : ''; } },
    { k: 'miod', n: 'Słodki miód', hint: 'miód z ula', need: 'ul',
      grade: function (st) { var n = cnt(st, 'miod'); return n >= 3 ? 'z' : n >= 2 ? 's' : n ? 'n' : ''; } },
    { k: 'pora', n: 'Plon pory roku', hint: 'roślinę z tej pory roku',
      grade: function (st, now) { var se = cur(now), g = ''; PLANTS.forEach(function (P) { if (cnt(st, P.k)) g = P.season === se ? 'z' : g || 's'; }); return g; } }
  ];
  var WB = {}; WISHES.forEach(function (w) { WB[w.k] = w; });
  function seeded(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
  // what the farm can make: { kuchnia, kury, sad, krowa, ul } (true when that part of the farm is there)
  function can(st) {
    var F = st.farm || {};
    return { kuchnia: !!(F.kuchnia && F.kuchnia.done), kury: !!(F.hens && F.hens.length), sad: !!(F.sad && F.sad.trees && F.sad.trees.some(function (t) { return t.m; })),
      krowa: !!F.cow, ul: !!(st.up && st.up.bee > 0) };
  }
  // this Saturday's three wishes (the same all day): [{ k, who }]; in October the pumpkin contest is always there
  function wishes(st, now) {
    var day = dstr(now), R = seeded('targ' + day), ok = can(st);
    var pool = WISHES.filter(function (w) { return w.k !== 'dynia' && (!w.need || ok[w.need]); }), out = [];
    if (event(now) === 'dynie') out.push('dynia');
    while (out.length < 3 && pool.length) { var i = Math.floor(R() * pool.length); out.push(pool[i].k); pool.splice(i, 1); }
    var who = Math.floor(R() * NBN);
    return out.map(function (k, j) { return { k: k, who: (who + j * 3) % NBN }; });
  }
  function targOf(st, now) { var P = pory(st), d = dstr(now); if (P.targ.d !== d) P.targ = { d: d, done: {} }; return P.targ; }
  function grade(st, k, now) { var w = WB[k]; return w ? w.grade(st, now) : ''; }
  // show a product for a wish: the ribbon ('z' | 's' | 'n') or null. Only on a Saturday, once per wish; nothing is taken.
  function targShow(st, k, now) {
    if (!isSat(now)) return null;
    var T = targOf(st, now), list = wishes(st, now);
    if (T.done[k] || !list.some(function (w) { return w.k === k; })) return null;
    var g = grade(st, k, now); if (!g) return null;
    T.done[k] = g; pory(st).rib[g]++;
    return g;
  }
  function ribbons(st) { var r = pory(st).rib; return r.z + r.s + r.n; }

  // ---------- drawing helpers (the farm's style: ink outlines, flat fills) ----------
  function ink(g, w) { g.lineWidth = w || 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ell(g, x, y, rx, ry, rot, fill, w) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (w !== 0) ink(g, w); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function hash(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  // the palette of the outdoor scenes (sky, hills, ground, grass tufts, little dots in the grass)
  var PAL = {
    wiosna: { sky0: '#c4e6ff', sky1: '#f2faff', hill: '#bfe3a6', gr0: '#ade08a', gr1: '#8ccc6a', tuft: 'rgba(42,138,86,.32)', dots: ['#ffffff', '#f9b8d4', '#ffe27a', '#d9c4f7'] },
    lato: { sky0: '#a9daff', sky1: '#e6f5ff', hill: '#a9dc8a', gr0: '#9edb78', gr1: '#7cc65a', tuft: 'rgba(42,138,86,.35)', dots: ['#ffffff', '#ffe27a', '#ffc0d8'] },
    jesien: { sky0: '#cfdcea', sky1: '#f8efe0', hill: '#d6bf72', gr0: '#bcc46c', gr1: '#a3aa55', tuft: 'rgba(140,100,40,.35)', dots: ['#f08a24', '#e2533f', '#f7c51e', '#c9702f'] },
    zima: { sky0: '#c9daee', sky1: '#eef4fb', hill: '#f7fafe', gr0: '#f4f8fd', gr1: '#e2ebf6', tuft: 'rgba(120,150,190,.35)', dots: ['#ffffff', '#d8e6f5'] }
  };
  // crowns of the round trees (meadow, far trees, the kitchen's window view)
  var CROWN = { wiosna: ['#7fcf62', '#63b84e'], lato: ['#5cbc4b', '#4aa63f'], jesien: ['#f2a33a', '#e07a2e'], zima: ['#f6f9fe', '#dfe9f5'] };
  // a snow cap on a flat top from x0 to x1 at y (bumps up to h above it)
  function snowCap(g, x0, x1, y, h, w) {
    var n = Math.max(2, Math.round((x1 - x0) / (h * 2.2)));
    g.beginPath(); g.moveTo(x0 - h * 0.2, y + h * 0.3);
    for (var i = 0; i <= n; i++) { var x = x0 + (x1 - x0) * i / n; g.quadraticCurveTo(x - (x1 - x0) / n / 2, y - h * (0.8 + 0.4 * hash(i + x0)), x, y - h * 0.35); }
    g.lineTo(x1 + h * 0.2, y + h * 0.3); g.quadraticCurveTo((x0 + x1) / 2, y + h * 0.6, x0 - h * 0.2, y + h * 0.3); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); ink(g, w || 2);
  }
  // a snow cap along a slope from (x0, y0) to (x1, y1)
  function snowSlope(g, x0, y0, x1, y1, h, w) {
    var a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
    g.save(); g.translate(x0, y0); g.rotate(a); snowCap(g, 0, L, 0, h, w); g.restore();
  }
  function flake(g, x, y, r, a) {
    if (r < 3) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke(); return; }
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); for (var i = 0; i < 3; i++) { var an = i * Math.PI / 3; g.moveTo(Math.cos(an) * r, Math.sin(an) * r); g.lineTo(-Math.cos(an) * r, -Math.sin(an) * r); }
    g.lineCap = 'round'; g.lineWidth = 3.2; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke(); g.lineWidth = 1.8; g.strokeStyle = '#fff'; g.stroke();
    g.restore();
  }
  function leafShape(g, x, y, s, a, col) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
    g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(6, -3, 0, 7); g.quadraticCurveTo(-6, -3, 0, -7); g.closePath();
    g.fillStyle = col; g.fill(); g.lineWidth = 1.2 / s; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 6); g.lineWidth = 0.8 / s; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke();
    g.restore();
  }
  // falling things over an outdoor scene: snowflakes, leaves, petals (capped, positions from the time: no arrays);
  // with reduced motion they stay still
  var LEAF_COL = ['#f08a24', '#e2533f', '#f7c51e', '#d9702f'], PETAL_COL = ['#ffd3e4', '#ffffff', '#f9b8d4'];
  function fx(g, W, H, y0, t, se, reduced) {
    var n = se === 'zima' ? clamp(Math.round(W * H / 26000), 10, 44) : se === 'jesien' ? clamp(Math.round(W * H / 70000), 5, 16) : se === 'wiosna' ? clamp(Math.round(W * H / 80000), 4, 12) : 0;
    var tt = reduced ? 0 : t, span = H - y0 + 40;
    for (var i = 0; i < n; i++) {
      var r1 = hash(i * 3 + 1), r2 = hash(i * 3 + 2), r3 = hash(i * 3 + 3);
      var sp = se === 'zima' ? 18 + 26 * r2 : 24 + 18 * r2, y = y0 - 20 + (r1 * span + tt * sp) % span;
      var x = r3 * W + (reduced ? 0 : Math.sin(tt * (0.5 + r2 * 0.6) + i) * (se === 'zima' ? 14 : 30));
      if (se === 'zima') flake(g, x, y, 1.6 + r2 * 4.4, tt * 0.6 + i);
      else if (se === 'jesien') leafShape(g, x, y, 0.9 + r2 * 0.6, tt * (1 + r1) + i, LEAF_COL[i % 4]);
      else { g.save(); g.translate(x, y); g.rotate(tt * (0.8 + r1) + i); g.beginPath(); g.ellipse(0, 0, 4 + r2 * 2, 2.4 + r2, 0, 0, 7); g.fillStyle = PETAL_COL[i % 3]; g.fill(); g.lineWidth = 0.8; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke(); g.restore(); }
    }
  }
  // a small pumpkin (base centre 0,0, ~36 wide)
  function pumpkin(g, s, col) {
    g.save(); g.scale(s, s);
    ell(g, 0, -11, 18, 12, 0, col || '#f08a24', 2);
    g.strokeStyle = 'rgba(29,47,111,.45)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, -11, 9, 12, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(0, -11, 3, 12, 0, 0, 7); g.stroke();
    rr(g, -2, -27, 4, 6, 1.5); g.fillStyle = '#6e4527'; g.fill(); ink(g, 1.6);
    ell(g, 7, -25, 6, 3, -0.4, '#5cbc4b', 1.4);
    g.restore();
  }
  // a little ground decoration instead of the summer flowers (units like drawFlowers in farma-kury.js, ~30 wide);
  // returns false when the season keeps the flowers
  function groundBit(g, se, i) {
    if (se === 'zima') {
      g.beginPath(); g.moveTo(-18, 0); g.quadraticCurveTo(-14, -14, -2, -13); g.quadraticCurveTo(10, -18, 18, 0); g.closePath(); g.fillStyle = '#fff'; g.fill(); ink(g, 1.8);
      g.beginPath(); g.ellipse(-4, -9, 6, 2, 0, 0, 7); g.fillStyle = 'rgba(180,205,235,.6)'; g.fill();
      if (i % 3 === 0) { g.beginPath(); g.moveTo(6, -14); g.lineTo(9, -30); g.moveTo(8, -24); g.lineTo(14, -28); ink(g, 2.2); g.beginPath(); g.moveTo(6, -14); g.lineTo(9, -30); g.moveTo(8, -24); g.lineTo(14, -28); g.lineWidth = 1; g.strokeStyle = '#8a5a33'; g.stroke(); ell(g, 9, -31, 3, 1.6, 0, '#fff', 1); }
      return true;
    }
    if (se === 'jesien') {
      if (i % 3 === 0) { pumpkin(g, 0.85); return true; }
      for (var j = 0; j < 5; j++) leafShape(g, -12 + j * 6, -3 - (j % 2) * 4, 0.9, j * 1.3 + i, LEAF_COL[(i + j) % 4]);
      return true;
    }
    if (se === 'wiosna' && i % 2) {
      // tulips
      [[-8, -20, '#ec4f7a'], [2, -26, '#f7c51e'], [10, -18, '#f47fb0']].forEach(function (f) {
        g.beginPath(); g.moveTo(f[0] * 0.5, 0); g.quadraticCurveTo(f[0] * 0.7, f[1] * 0.5, f[0], f[1]); g.lineWidth = 2; g.strokeStyle = '#3f9a45'; g.stroke();
        g.beginPath(); g.moveTo(f[0] - 4, f[1]); g.quadraticCurveTo(f[0] - 5, f[1] - 8, f[0] - 2, f[1] - 9); g.lineTo(f[0], f[1] - 6); g.lineTo(f[0] + 2, f[1] - 9); g.quadraticCurveTo(f[0] + 5, f[1] - 8, f[0] + 4, f[1]); g.closePath();
        g.fillStyle = f[2]; g.fill(); ink(g, 1.2);
      });
      [-1, 1].forEach(function (s) { ell(g, s * 7, -4, 7, 3, s * -0.5, '#7fcf62', 1.2); });
      return true;
    }
    return false;
  }
  // the snowman on the meadow (base centre 0,0, ~70 wide, ~110 tall)
  function snowman(g, t) {
    ell(g, 0, 3, 34, 7, 0, 'rgba(29,47,111,.1)', 0);
    [[-26, -50, -48, -70], [24, -52, 48, -66]].forEach(function (a) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.moveTo((a[0] + a[2]) * 0.55, (a[1] + a[3]) * 0.55); g.lineTo((a[0] + a[2]) * 0.55 + (a[2] > 0 ? 4 : -4), (a[1] + a[3]) * 0.55 - 10); ink(g, 4.4); g.lineWidth = 2.2; g.strokeStyle = '#8a5a33'; g.stroke(); });
    ell(g, 0, -22, 28, 24, 0, '#ffffff', 2.4);
    ell(g, 0, -60, 21, 19, 0, '#ffffff', 2.4);
    ell(g, 0, -91, 15, 14, 0, '#ffffff', 2.4);
    g.beginPath(); g.ellipse(-8, -26, 12, 9, 0, 0, 7); g.fillStyle = 'rgba(180,205,235,.45)'; g.fill();
    [-66, -54, -26].forEach(function (y) { ell(g, 0, y, 2.6, 2.6, 0, '#3b3f58', 0); });
    // the scarf
    g.beginPath(); g.moveTo(-15, -79); g.quadraticCurveTo(0, -72, 15, -79); g.lineTo(15, -73); g.quadraticCurveTo(0, -66, -15, -73); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); ink(g, 1.8);
    g.beginPath(); g.moveTo(8, -74); g.lineTo(14, -56); g.lineTo(6, -56); g.lineTo(4, -72); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); ink(g, 1.8);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-8, -76); g.lineTo(-8, -70); g.moveTo(0, -74); g.lineTo(0, -68); g.stroke();
    // the face: coal eyes, a carrot nose, a smile of little stones
    ell(g, -5, -95, 2, 2, 0, INK, 0); ell(g, 5, -95, 2, 2, 0, INK, 0);
    g.beginPath(); g.moveTo(0, -91); g.lineTo(13, -88); g.lineTo(0, -87); g.closePath(); g.fillStyle = '#f08a24'; g.fill(); ink(g, 1.4);
    for (var i = 0; i < 5; i++) { var a = Math.PI * (0.2 + i * 0.15); ell(g, Math.cos(a) * 7, -88 + Math.sin(a) * 6, 1, 1, 0, INK, 0); }
    // a bucket hat
    g.beginPath(); g.moveTo(-11, -103); g.lineTo(-8, -120); g.lineTo(8, -120); g.lineTo(11, -103); g.closePath(); g.fillStyle = '#3f86d8'; g.fill(); ink(g, 2);
    rr(g, -14, -106, 28, 5, 2); g.fillStyle = '#2f6fb8'; g.fill(); ink(g, 1.8);
    void t;
  }
  // the cow's winter blanket (drawn by farma-krowa.js, clipped to her body)
  function blanket(g) {
    g.fillStyle = '#e2533f'; g.fillRect(-46, -104, 70, 50);
    g.fillStyle = 'rgba(150,30,20,.35)'; for (var x = -40; x < 24; x += 12) g.fillRect(x, -104, 5, 50); for (var y = -96; y < -54; y += 12) g.fillRect(-46, y, 70, 4);
    g.fillStyle = '#f7d36a'; g.fillRect(-46, -58, 70, 4); g.fillRect(-46, -104, 4, 50); g.fillRect(20, -104, 4, 50);
    g.beginPath(); g.moveTo(-46, -104); g.lineTo(-46, -54); g.lineTo(24, -54); g.lineTo(24, -104); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  }

  // ---------- the Christmas tree, the Easter basket, the market stall (base centre 0,0) ----------
  var ORN_AT = [[-40, -36], [36, -40], [-6, -52], [-28, -70], [26, -76], [-4, -94], [-20, -112], [18, -116], [0, -136], [-36, -54]];
  var LIGHTS = ['#ffd84a', '#e2533f', '#5cbc4b', '#3f86d8', '#f47fb0'];
  function ornament(g, k, i) {
    if (k === 'jablko') { ell(g, 0, 0, 6.5, 6.5, 0, '#e2402f', 1.6); g.beginPath(); g.moveTo(0, -6); g.lineTo(1, -10); ink(g, 1.6); ell(g, 3.5, -9, 3, 1.6, -0.5, '#5cbc4b', 1.2); g.beginPath(); g.arc(-2.4, -2.4, 1.6, 0, 7); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); }
    else if (k === 'orzechy') { ell(g, 0, 0, 5.4, 6.6, 0.3, '#f2c94c', 1.6); g.beginPath(); g.moveTo(-1, -5); g.quadraticCurveTo(1, 0, -1, 5); g.lineWidth = 1; g.strokeStyle = '#b8862a'; g.stroke(); g.beginPath(); g.arc(-2, -2.5, 1.3, 0, 7); g.fillStyle = '#fff8d0'; g.fill(); }
    else if (k === 'ciastko') {
      g.beginPath(); for (var j = 0; j < 10; j++) { var a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 3.6 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
      g.fillStyle = '#b8743a'; g.fill(); ink(g, 1.5);
      g.fillStyle = '#fff'; [[0, -3], [-3, 1], [3, 1], [0, 3]].forEach(function (d) { g.beginPath(); g.arc(d[0], d[1], 0.9, 0, 7); g.fill(); });
    } else {
      // a little bouquet with a bow
      var cols = ['#f47fb0', '#ffd84a', '#e2402f', '#9a72d8'];
      g.beginPath(); g.moveTo(-3, 2); g.lineTo(0, 10); g.lineTo(3, 2); g.lineWidth = 2; g.strokeStyle = '#4f9f3f'; g.stroke();
      [[-3.5, -2], [3.5, -2], [0, -5]].forEach(function (f, q) { ell(g, f[0], f[1], 3.4, 3.4, 0, cols[(i + q) % 4], 1.2); });
      ell(g, -2.5, 4, 2.4, 1.5, 0.4, '#3f86d8', 1); ell(g, 2.5, 4, 2.4, 1.5, -0.4, '#3f86d8', 1);
    }
  }
  // ~130 wide, ~190 tall. orn: the hung ornaments, full: the star on top shines
  function drawXmasTree(g, orn, full, t, reduced) {
    ell(g, 0, 2, 54, 8, 0, 'rgba(29,47,111,.12)', 0);
    rr(g, -7, -24, 14, 24, 3); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2);
    // a wooden stand
    g.beginPath(); g.moveTo(-24, 0); g.lineTo(24, 0); g.lineWidth = 7; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c98b4f'; g.stroke();
    var tiers = [[-20, 64, 62], [-58, 52, 56], [-94, 40, 50], [-126, 28, 44]];
    tiers.forEach(function (T, i) {
      var yb = T[0], hw = T[1], th = T[2];
      g.beginPath(); g.moveTo(0, yb - th);
      g.quadraticCurveTo(hw * 0.4, yb - th * 0.5, hw, yb);
      for (var j = 4; j >= 0; j--) { var x = -hw + 2 * hw * j / 5; g.quadraticCurveTo(x + hw / 5, yb + 7, x, yb); }
      g.quadraticCurveTo(-hw * 0.4, yb - th * 0.5, 0, yb - th); g.closePath();
      g.fillStyle = i % 2 ? '#2f8a4a' : '#3a9a52'; g.fill(); ink(g, 2.4);
      // snow on the branches
      g.fillStyle = '#fff';
      for (var s = 0; s < 3; s++) { var sx = -hw * 0.7 + s * hw * 0.7; g.beginPath(); g.ellipse(sx, yb - 1, hw * 0.16, 3.2, 0, 0, 7); g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke(); }
    });
    // a string of little lights
    for (var q = 0; q < 14; q++) {
      var u = q / 13, y = -30 - u * 110, hw2 = 58 * (1 - u * 0.78), x = Math.sin(q * 1.7) * hw2 * 0.8;
      var on = reduced ? 1 : 0.55 + 0.45 * Math.sin(t * 3 + q * 1.3);
      g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fillStyle = LIGHTS[q % LIGHTS.length]; g.globalAlpha = on; g.fill(); g.globalAlpha = 1; g.lineWidth = 0.8; g.strokeStyle = INK; g.stroke();
    }
    (orn || []).forEach(function (k, i) { var p = ORN_AT[i % ORN_AT.length]; g.save(); g.translate(p[0], p[1]); ornament(g, k.indexOf('bk:') === 0 ? 'bukiet' : k, i); g.restore(); });
    // the star on top: grey until the tree is full
    g.save(); g.translate(0, -186);
    if (full && !reduced) g.rotate(Math.sin(t * 1.5) * 0.08);
    g.beginPath(); for (var j2 = 0; j2 < 10; j2++) { var a = -Math.PI / 2 + j2 * Math.PI / 5, r = j2 % 2 ? 6 : 14; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
    g.fillStyle = full ? '#ffd84a' : '#e6e9f2'; g.fill(); ink(g, 2);
    g.restore();
    if (full) { var gl = g.createRadialGradient(0, -186, 2, 0, -186, 34); gl.addColorStop(0, 'rgba(255,226,122,.7)'); gl.addColorStop(1, 'rgba(255,226,122,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, -186, 34, 0, 7); g.fill(); }
  }
  var PIS_COL = [['#e2533f', '#ffd84a'], ['#3f86d8', '#ffffff'], ['#5cbc4b', '#f7d36a'], ['#f2b51d', '#e2533f'], ['#9a72d8', '#ffffff'], ['#f47fb0', '#3f86d8']];
  function pisanka(g, pat, s) {
    var C = PIS_COL[pat % PIS_COL.length];
    g.save(); g.scale(s, s);
    g.beginPath(); g.moveTo(0, -11); g.bezierCurveTo(7, -11, 9, 1, 8, 4); g.bezierCurveTo(7, 10, -7, 10, -8, 4); g.bezierCurveTo(-9, 1, -7, -11, 0, -11); g.closePath();
    g.fillStyle = C[0]; g.fill();
    g.save(); g.clip();
    g.fillStyle = C[1]; g.strokeStyle = C[1]; g.lineWidth = 1.8;
    if (pat % 3 === 0) { g.beginPath(); for (var x = -9; x <= 9; x += 3) g.lineTo(x, (x / 3) % 2 ? -1 : 2); g.stroke(); }
    else if (pat % 3 === 1) { [[-3, -5], [3, -4], [0, 1], [-4, 4], [4, 4]].forEach(function (d) { g.beginPath(); g.arc(d[0], d[1], 1.4, 0, 7); g.fill(); }); }
    else { g.fillRect(-9, -4, 18, 2.4); g.fillRect(-9, 2, 18, 2.4); }
    g.restore();
    ink(g, 1.6);
    g.restore();
  }
  // the Easter basket: ~110 wide, ~84 tall, eggs: the painted patterns
  function drawEggBasket(g, eggs, t) {
    ell(g, 0, 2, 50, 7, 0, 'rgba(29,47,111,.12)', 0);
    // catkins (bazie) behind
    [[-30, -80], [24, -84], [-4, -92]].forEach(function (b) {
      g.beginPath(); g.moveTo(b[0] * 0.3, -26); g.quadraticCurveTo(b[0] * 0.7, -50, b[0], b[1]); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#8a5a33'; g.stroke();
      for (var j = 0; j < 4; j++) { var u = 0.35 + j * 0.2, x = b[0] * 0.3 + (b[0] - b[0] * 0.3) * u, y = -26 + (b[1] + 26) * u; ell(g, x + 3, y, 3.4, 2.4, 0.5, '#e6e9f2', 1.2); }
    });
    g.beginPath(); g.arc(0, -26, 40, Math.PI * 1.05, Math.PI * 1.95); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c98b4f'; g.stroke();
    (eggs || []).forEach(function (p, i) { var x = (i - (eggs.length - 1) / 2) * 13, y = -34 - (i % 2) * 7; g.save(); g.translate(x, y); g.rotate((i % 3 - 1) * 0.2); pisanka(g, p, 1.3); g.restore(); });
    g.beginPath(); g.moveTo(-44, -26); g.lineTo(44, -26); g.lineTo(36, 0); g.lineTo(-36, 0); g.closePath(); g.fillStyle = '#e9b97a'; g.fill(); ink(g, 2.4);
    g.strokeStyle = '#b8834a'; g.lineWidth = 1.6; [-18, -9].forEach(function (y) { g.beginPath(); g.moveTo(-40 + (y + 26) * 0.3, y); g.lineTo(40 - (y + 26) * 0.3, y); g.stroke(); });
    for (var x2 = -30; x2 <= 30; x2 += 10) { g.beginPath(); g.moveTo(x2 * 1.1, -26); g.lineTo(x2, 0); g.stroke(); }
    // a green ribbon
    ell(g, 30, -28, 6, 4, 0.5, '#5cbc4b', 1.4); ell(g, 38, -26, 6, 4, -0.5, '#5cbc4b', 1.4);
    void t;
  }
  // a ribbon rosette (centre 0,0, ~ r across)
  function rosette(g, kind, r) {
    var R = RIB[kind] || RIB.n;
    [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(s * r * 0.15, r * 0.3); g.lineTo(s * r * 0.55, r * 1.5); g.lineTo(s * r * 0.3, r * 1.3); g.lineTo(s * r * 0.15, r * 1.55); g.lineTo(-s * r * 0.15, r * 0.4); g.closePath(); g.fillStyle = R.c; g.fill(); ink(g, 1.2); });
    g.beginPath(); for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, rr2 = i % 2 ? r * 0.82 : r; g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath(); g.fillStyle = R.c; g.fill(); ink(g, 1.4);
    ell(g, 0, 0, r * 0.55, r * 0.55, 0, R.c2, 1.2);
  }
  // the market stall: ~180 wide, ~176 tall. open: Saturday (wares, bunting); closed: a cloth, the sign is drawn by
  // the caller in screen pixels. rib: ribbons won so far (a few hang on the post)
  function drawStall(g, open, rib, t, reduced) {
    ell(g, 0, 2, 92, 9, 0, 'rgba(29,47,111,.12)', 0);
    [-78, 78].forEach(function (x) { rr(g, x - 5, -150, 10, 150, 3); g.fillStyle = '#a8743f'; g.fill(); ink(g, 2); });
    // the awning: red and white scallops
    var n = 7, x0 = -92, w = 184 / n, top = open ? -172 : -160, depth = open ? 26 : 12;
    g.beginPath(); g.moveTo(-96, top); g.lineTo(96, top); g.lineTo(92, top - 14); g.lineTo(-92, top - 14); g.closePath(); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 2);
    for (var i = 0; i < n; i++) {
      var xa = x0 + i * w;
      g.beginPath(); g.moveTo(xa, top); g.lineTo(xa + w, top); g.lineTo(xa + w, top + depth); g.quadraticCurveTo(xa + w / 2, top + depth + 10, xa, top + depth); g.closePath();
      g.fillStyle = i % 2 ? '#fffaf0' : '#e2533f'; g.fill(); ink(g, 1.8);
    }
    if (open) {
      // bunting between the posts
      g.beginPath(); g.moveTo(-78, -128); g.quadraticCurveTo(0, -112, 78, -128); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke();
      for (var f = 0; f < 7; f++) {
        var u = (f + 0.5) / 7, fx0 = -78 + 156 * u, fy = -128 + 16 * 4 * u * (1 - u) * 1, sw = reduced ? 0 : Math.sin(t * 2 + f) * 0.08;
        g.save(); g.translate(fx0, fy); g.rotate(sw); g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.lineTo(0, 14); g.closePath(); g.fillStyle = LIGHTS[f % LIGHTS.length]; g.fill(); ink(g, 1.2); g.restore();
      }
      // wares on the counter: a pumpkin, jars of honey, a crate of apples, flowers
      g.save(); g.translate(-50, -62); pumpkin(g, 1); g.restore();
      [[-14, '#f5b82a'], [2, '#e2533f']].forEach(function (j) { rr(g, j[0] - 7, -80, 14, 18, 4); g.fillStyle = j[1]; g.fill(); ink(g, 1.6); rr(g, j[0] - 8, -84, 16, 5, 2); g.fillStyle = '#fffaf0'; g.fill(); ink(g, 1.2); });
      rr(g, 18, -76, 34, 14, 2); g.fillStyle = '#d99a5a'; g.fill(); ink(g, 1.6);
      [[24, -80], [33, -82], [42, -80]].forEach(function (a) { ell(g, a[0], a[1], 5, 5, 0, '#e2402f', 1.2); });
      [[62, -96, '#f47fb0'], [68, -102, '#ffd84a'], [74, -94, '#9a72d8']].forEach(function (fl) { g.beginPath(); g.moveTo(68, -64); g.lineTo(fl[0], fl[1]); g.lineWidth = 1.6; g.strokeStyle = '#3f9a45'; g.stroke(); ell(g, fl[0], fl[1], 4, 4, 0, fl[2], 1.2); });
      rr(g, 60, -72, 16, 10, 3); g.fillStyle = '#3f86d8'; g.fill(); ink(g, 1.4);
    }
    // the counter
    rr(g, -88, -64, 176, 16, 4); g.fillStyle = '#d99a5a'; g.fill(); ink(g, 2.4);
    rr(g, -82, -50, 164, 50, 4); g.fillStyle = open ? '#c98b4f' : '#9fb3cc'; g.fill(); ink(g, 2.4);
    if (open) { g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 1.6; [-24, -12].forEach(function (y) { g.beginPath(); g.moveTo(-80, y); g.lineTo(80, y); g.stroke(); }); }
    else {
      // a cloth over the closed stall, tied with string
      g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineWidth = 1.6; for (var c = -70; c < 80; c += 22) { g.beginPath(); g.moveTo(c, -48); g.quadraticCurveTo(c + 4, -24, c, -2); g.stroke(); }
      rr(g, -88, -110, 176, 46, 6); g.fillStyle = '#b5c6dc'; g.fill(); ink(g, 2.2);
      g.strokeStyle = 'rgba(29,47,111,.3)'; for (c = -70; c < 80; c += 26) { g.beginPath(); g.moveTo(c, -108); g.quadraticCurveTo(c + 6, -88, c, -66); g.stroke(); }
    }
    // ribbons won so far hang on the left post
    for (var q = 0; q < Math.min(4, rib.length); q++) { g.save(); g.translate(-78, -132 + q * 26); rosette(g, rib[q], 8); g.restore(); }
  }

  // ---------- placing the event and the stall on the farmyard (games/farma-kury.js layout L) ----------
  // kinds: ['tree' | 'basket', 'stall']; returns [{ kind, x, y, s, w, h }] (x, y: base centre in px, w, h: px)
  var SIZE = { tree: [132, 200], basket: [112, 96], stall: [190, 180] };
  function yardPlaces(L, kinds) {
    var kk = L.k, cw = 112 * kk, out = [], y = L.coopY;
    var margin = y + 10 > L.H * 0.46 - 30 ? 60 : 8;
    var gaps = [[margin, L.coopX - cw]];
    if (L.portrait) gaps.push([L.coopX + cw, L.W - margin]);
    else { gaps.push([L.coopX + cw, L.troughX - 58 * kk]); gaps.push([L.sackX + 34 * kk, L.W - margin]); }
    kinds.forEach(function (kind) {
      var S = SIZE[kind], best = -1, bs = 0;
      var top = kk * (kind === 'stall' ? 0.85 : 1);   // the stall a little smaller: the coop stays the biggest thing
      gaps.forEach(function (gp, i) { var s = Math.min(top, (gp[1] - gp[0] - 6) / S[0]); if (s > bs) { bs = s; best = i; } });
      if (best < 0 || bs < kk * 0.42) return;
      var gp = gaps[best], w = S[0] * bs, cx = (gp[0] + gp[1]) / 2;
      out.push({ kind: kind, x: cx, y: y - 2 * kk, s: bs, w: w, h: S[1] * bs });
      gaps.splice(best, 1, [gp[0], cx - w / 2 - 6], [cx + w / 2 + 6, gp[1]]);
    });
    return out;
  }
  // draw one placed thing (g in screen px)
  function drawPlace(g, P, st, now, t, reduced) {
    var F = pory(st);
    g.save(); g.translate(P.x, P.y); g.scale(P.s, P.s);
    if (P.kind === 'tree') { var T = treeOf(st, now); drawXmasTree(g, T.orn, T.full, t, reduced); }
    else if (P.kind === 'basket') { var E = pisOf(st, now); drawEggBasket(g, E.eggs, t); }
    else {
      var rib = []; ['z', 's', 'n'].forEach(function (r) { for (var i = 0; i < F.rib[r] && rib.length < 4; i++) rib.push(r); });
      drawStall(g, isSat(now), rib, t, reduced);
    }
    g.restore();
    // a little label under it in screen pixels: what it is and the progress
    var txt = P.kind === 'tree' ? 'Choinka ' + treeOf(st, now).orn.length + '/' + TREE_CAP : P.kind === 'basket' ? 'Pisanki ' + pisOf(st, now).eggs.length + '/' + PIS_CAP : isSat(now) ? 'Targ!' : '';
    if (P.kind === 'stall' && !isSat(now)) {
      // the closed stall's sign, readable on a phone too
      var fs = Math.round(clamp(16 * P.s, 13, 26)), l1 = 'Targ', l2 = 'w sobotę!';
      g.save(); g.font = fs + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var bw = Math.max(g.measureText(l2).width + 14, 80 * P.s), bh = fs * 2.4, by = P.y - 87 * P.s;
      rr(g, P.x - bw / 2, by - bh / 2, bw, bh, 6); g.fillStyle = '#fff8ea'; g.fill(); ink(g, 2);
      g.fillStyle = INK; g.fillText(l1, P.x, by - fs * 0.55); g.fillText(l2, P.x, by + fs * 0.6);
      g.restore();
    }
    if (txt) {
      var fs2 = Math.round(clamp(14 * P.s, 13, 24));
      g.save(); g.font = fs2 + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(txt).width + 16, h = fs2 + 10, ly = P.y + 4 + h / 2;
      rr(g, P.x - w / 2, ly - h / 2, w, h, h / 2); g.fillStyle = P.kind === 'stall' ? '#e3a008' : '#fff'; g.fill(); ink(g, 2);
      g.fillStyle = P.kind === 'stall' ? '#2a1d00' : INK; g.fillText(txt, P.x, ly + 1); g.restore();
    }
  }
  // the tap area: the drawn thing (at least 44 px) and its label
  function hitPlace(P, x, y) { var hw = Math.max(22, P.w / 2), top = P.y - Math.max(44, P.h); return x > P.x - hw && x < P.x + hw && y > top && y < P.y + 30; }

  // ---------- decorations (garden units, base centre 0,0, up is -y); u = the garden's line width ----------
  function drawDeco(g, k, t, u) {
    var w = u || 2;
    function o() { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
    if (k === 'swierk') {
      rr(g, -5, -14, 10, 14, 2); g.fillStyle = '#8a5a33'; g.fill(); o();
      [[-12, 30, 34], [-36, 24, 30], [-58, 17, 26]].forEach(function (T, i) {
        g.beginPath(); g.moveTo(0, T[0] - T[2]); g.lineTo(T[1], T[0]); g.lineTo(-T[1], T[0]); g.closePath(); g.fillStyle = i % 2 ? '#2f8a4a' : '#3a9a52'; g.fill(); o();
        g.beginPath(); g.ellipse(-T[1] * 0.4, T[0] - 1, T[1] * 0.3, 2.4, 0, 0, 7); g.ellipse(T[1] * 0.45, T[0] - 1, T[1] * 0.25, 2.2, 0, 0, 7); g.fillStyle = '#fff'; g.fill();
      });
      [[-10, -20, '#e2533f'], [12, -24, '#ffd84a'], [-4, -44, '#3f86d8'], [6, -60, '#e2533f']].forEach(function (b, i) { g.beginPath(); g.arc(b[0], b[1], 3, 0, 7); g.fillStyle = b[2]; g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 2 + i)); g.fill(); g.globalAlpha = 1; o(); });
      g.beginPath(); for (var j = 0; j < 10; j++) { var a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 3 : 7; g.lineTo(Math.cos(a) * r, -86 + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffd84a'; g.fill(); o();
    } else if (k === 'flaga') {
      rr(g, -2, -94, 4, 94, 1.5); g.fillStyle = '#c9ccd6'; g.fill(); o();
      g.beginPath(); g.arc(0, -96, 3.4, 0, 7); g.fillStyle = '#ffd84a'; g.fill(); o();
      var wv = Math.sin(t * 2) * 3;
      g.beginPath(); g.moveTo(2, -90); g.quadraticCurveTo(18, -94 + wv, 34, -90); g.lineTo(34, -64); g.quadraticCurveTo(18, -68 + wv, 2, -64); g.closePath(); g.fillStyle = '#5cbc4b'; g.fill(); o();
      g.beginPath(); g.arc(18, -77 + wv * 0.5, 6, 0, 7); g.fillStyle = '#fff'; g.fill(); o();
      for (var p = 0; p < 4; p++) { var px = -30 + p * 8; g.beginPath(); g.moveTo(px, -56); g.lineTo(px + 7, -56); g.lineTo(px + 3.5, -46); g.closePath(); g.fillStyle = LIGHTS[p]; g.fill(); o(); }
      g.beginPath(); g.moveTo(-34, -56); g.lineTo(0, -56); o();
    } else if (k === 'wiatraczek') {
      rr(g, -2, -50, 4, 50, 1.5); g.fillStyle = '#c98b4f'; g.fill(); o();
      g.save(); g.translate(0, -52); g.rotate(t * 2.5);
      ['#e2533f', '#ffd84a', '#3f86d8', '#5cbc4b'].forEach(function (c, i) { g.save(); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -18); g.quadraticCurveTo(12, -14, 10, -2); g.closePath(); g.fillStyle = c; g.fill(); o(); g.restore(); });
      g.restore(); g.beginPath(); g.arc(0, -52, 2.6, 0, 7); g.fillStyle = '#fff'; g.fill(); o();
    } else if (k === 'karmnik') {
      rr(g, -2.5, -54, 5, 54, 1.5); g.fillStyle = '#8a5a33'; g.fill(); o();
      rr(g, -20, -58, 40, 6, 2); g.fillStyle = '#c98b4f'; g.fill(); o();
      [-16, 16].forEach(function (x) { rr(g, x - 2, -78, 4, 22, 1); g.fillStyle = '#8a5a33'; g.fill(); o(); });
      g.beginPath(); g.moveTo(-26, -76); g.lineTo(0, -90); g.lineTo(26, -76); g.closePath(); g.fillStyle = '#cf412d'; g.fill(); o();
      g.fillStyle = '#e9b97a'; [[-10, -61], [-4, -62], [4, -61], [10, -62]].forEach(function (s) { g.beginPath(); g.ellipse(s[0], s[1], 2.4, 1.4, 0, 0, 7); g.fill(); });
      // a little bird (a tit) on the edge
      g.save(); g.translate(8, -64); ell(g, 0, -5, 6, 5, 0, '#f7d23a', 1.4); ell(g, 3, -10, 3.6, 3.6, 0, '#3b3f58', 1.2); ell(g, 4, -10, 1.6, 1.4, 0, '#fff', 0); g.restore();
    } else if (k === 'lampion') {
      var gl = g.createRadialGradient(0, -18, 2, 0, -18, 30); gl.addColorStop(0, 'rgba(255,200,90,.6)'); gl.addColorStop(1, 'rgba(255,200,90,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(0, -18, 28 + Math.sin(t * 3) * 1.5, 0, 7); g.fill();
      g.beginPath(); g.ellipse(0, -16, 21, 15, 0, 0, 7); g.fillStyle = '#f08a24'; g.fill(); o();
      g.strokeStyle = 'rgba(29,47,111,.4)'; g.lineWidth = w * 0.7; g.beginPath(); g.ellipse(0, -16, 10, 15, 0, 0, 7); g.stroke();
      g.fillStyle = '#ffe27a'; [[-7, -20], [7, -20]].forEach(function (e) { g.beginPath(); g.moveTo(e[0] - 3.5, e[1] + 2); g.lineTo(e[0], e[1] - 3.5); g.lineTo(e[0] + 3.5, e[1] + 2); g.closePath(); g.fill(); });
      g.beginPath(); g.moveTo(-8, -10); g.quadraticCurveTo(0, -4, 8, -10); g.lineTo(5, -8); g.lineTo(2, -11); g.lineTo(-2, -8); g.lineTo(-5, -11); g.closePath(); g.fill();
      rr(g, -2, -36, 4, 6, 1.5); g.fillStyle = '#6e4527'; g.fill(); o();
    }
  }

  // ---------- little pictures for the cards ----------
  function svgSeason(se) {
    var s = '<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">';
    if (se === 'zima') s += '<g stroke="#1d2f6f" stroke-width="5" stroke-linecap="round"><path d="M20 5v30M7 12.5l26 15M7 27.5l26-15"/></g><g stroke="#9fd4f5" stroke-width="2.6" stroke-linecap="round"><path d="M20 5v30M7 12.5l26 15M7 27.5l26-15"/></g><circle cx="20" cy="20" r="4" fill="#fff" stroke="#1d2f6f" stroke-width="2"/>';
    else if (se === 'jesien') s += '<path d="M20 4 C30 10 34 20 26 30 L20 36 L14 30 C6 20 10 10 20 4Z" fill="#f08a24" stroke="#1d2f6f" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 10 V37 M20 18 l6 -4 M20 24 l-6 -4" stroke="#1d2f6f" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    else if (se === 'wiosna') s += '<path d="M20 36 V22" stroke="#3f9a45" stroke-width="3"/><path d="M11 10 Q10 24 20 24 Q30 24 29 10 L24.5 15 L20 8 L15.5 15Z" fill="#ec4f7a" stroke="#1d2f6f" stroke-width="2.2" stroke-linejoin="round"/><path d="M20 30 Q12 28 10 22 Q17 22 20 30Z" fill="#5cbc4b" stroke="#1d2f6f" stroke-width="1.6"/>';
    else s += '<g stroke="#f2b51d" stroke-width="3" stroke-linecap="round"><path d="M20 2v6M20 32v6M2 20h6M32 20h6M7 7l4 4M29 29l4 4M7 33l4-4M29 11l4-4"/></g><circle cx="20" cy="20" r="9" fill="#ffd84a" stroke="#1d2f6f" stroke-width="2.2"/>';
    return s + '</svg>';
  }
  function svgRibbon(kind, size) {
    var R = RIB[kind] || RIB.n, z = size || 30;
    return '<svg viewBox="0 0 30 34" width="' + z + '" height="' + Math.round(z * 34 / 30) + '" aria-hidden="true"><path d="M11 16 L7 32 L11 29 L14 33 L15 17Z M19 16 L23 32 L19 29 L16 33 L15 17Z" fill="' + R.c + '" stroke="#1d2f6f" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="15" cy="13" r="11" fill="' + R.c + '" stroke="#1d2f6f" stroke-width="1.8"/><circle cx="15" cy="13" r="6.5" fill="' + R.c2 + '" stroke="#1d2f6f" stroke-width="1.4"/></svg>';
  }

  // ---------- the cards (sheets) ----------
  // env (from games/ogrodek.js): st, sheet(title, kind), tabs(sh, list, cur, fn), add(parent, tag, cls, text), closeSheet,
  // toast, sfx, save, update, stat, sticker, later, season(), pic(k, size), nbPic(a, size), nbName(a), like(a, pts) -> heart,
  // buyDeco(k) -> bool, decoPic(k, size), decoCount(k), balance(), openShop(tab), goZone(z), panel(o)
  var ORN_N = { jablko: 'Jabłko', orzechy: 'Złoty orzech', ciastko: 'Ciasteczko', bukiet: 'Bukiet' };
  var ORN_FROM = { jablko: 'z jabłoni w sadzie', orzechy: 'z leszczyny w sadzie', ciastko: 'z piekarnika w kuchni', bukiet: 'ze stołu z wazonem w kuchni' };
  var CARD = {
    zima: ['Na farmie spadł śnieg. Nic nie marznie, wszystko rośnie jak zawsze.', 'Nowe nasiona w Sklepie: zimowa rzodkiewka i jarmuż pod szklanym kloszem.'],
    wiosna: ['Śnieg stopniał, kwitną drzewa.', 'Nowe nasiona w Sklepie: krokus i narcyz.'],
    lato: ['Lato! Słońce świeci, wszystko rośnie.', 'Nowe nasiona w Sklepie: borówka i arbuz.'],
    jesien: ['Liście spadają z drzew, rosną dynie.', 'Nowe nasiona w Sklepie: kapusta i dynia-olbrzym.', 'W październiku na Targu jest konkurs na największą dynię!']
  };
  function cards(env) {
    function sat() { return isSat(Date.now()); }
    function satText() { var d = daysToSat(Date.now()); return d === 1 ? 'Targ jest jutro, w sobotę!' : 'Targ w sobotę: za ' + d + ' dni.'; }
    function row(body, img, name, sub, cls) {
      var r = env.add(body, 'div', 'og-row' + (cls || ''));
      r.innerHTML = '<img alt="" src="' + img + '"><div class="tx"><b></b><small></small></div>';
      r.querySelector('b').textContent = name; r.querySelector('small').textContent = sub;
      return r;
    }
    function btn(r, text, cls, dis, fn) { var b = env.add(r, 'button', 'og-buy' + (cls || ''), text); b.type = 'button'; b.disabled = !!dis; b.onclick = fn; return b; }
    // the Christmas tree on the farmyard
    function openTree() {
      var sh = env.sheet('Choinka', 'tree');
      function render() {
        if (!sh.wrap.isConnected) return;
        var st = env.st, now = Date.now(), T = treeOf(st, now), body = sh.body; body.innerHTML = '';
        env.add(body, 'p', 'og-soon', T.full ? 'Choinka jest ubrana! ★' : 'Ubierz choinkę!');
        env.add(body, 'p', 'og-muted', 'Każda ozdoba to serduszko od sąsiada ♥ (bukiet: ♥♥). Na choince: ' + T.orn.length + ' z ' + TREE_CAP + '.');
        ORN.forEach(function (k) {
          var have = ornHave(st, k), img = k === 'bukiet' ? bouquets(st)[0] || 'bk_polny' : k;
          var r = row(body, env.pic(img, 112), ORN_N[k], 'W spiżarni: ' + have + ' · ' + ORN_FROM[k], have ? '' : ' lock');
          btn(r, 'Powieś', ' free', !have || T.orn.length >= TREE_CAP, function () { hang(k, render); });
        });
        env.add(body, 'p', 'og-muted', 'Choinka stoi na podwórku do 6 stycznia.');
      }
      sh.render = render; render();
    }
    function hang(k, render) {
      var r = treeHang(env.st, k, Date.now(), env.like); if (!r) return;
      env.save(); env.sfx('place');
      env.toast(env.nbName(r.who) + ' podziwia choinkę! ' + (r.pts > 1 ? '♥♥' : '♥'));
      env.stat('ornaments', 1);
      if (r.full) env.later(function () { env.sfx('star'); env.toast('Choinka ubrana! Sąsiedzi śpiewają kolędy.'); env.sticker('choinka'); }, 1900);
      env.update(); render();
    }
    // the Easter basket: painted eggs
    function openEggs() {
      var sh = env.sheet('Pisanki', 'eggs');
      function render() {
        if (!sh.wrap.isConnected) return;
        var st = env.st, E = pisOf(st, Date.now()), body = sh.body, have = cnt(st, 'jajko'); body.innerHTML = '';
        env.add(body, 'p', 'og-soon', E.full ? 'Koszyk pełen pisanek!' : 'Pomaluj pisanki na Wielkanoc!');
        env.add(body, 'p', 'og-muted', 'Każda pisanka to serduszko od sąsiada ♥. W koszyku: ' + E.eggs.length + ' z ' + PIS_CAP + '.');
        var r = row(body, env.pic('jajko', 112), 'Jajko → pisanka', 'W spiżarni: ' + have + ' · znoszą je kury', have ? '' : ' lock');
        btn(r, 'Pomaluj', ' free', !have || E.eggs.length >= PIS_CAP, function () {
          var p = pisPaint(env.st, Date.now(), env.like); if (!p) return;
          env.save(); env.sfx('place'); env.toast('Piękna pisanka! ' + env.nbName(p.who) + ' się cieszy ♥');
          if (p.full) env.later(function () { env.sfx('star'); env.toast('Koszyk pisanek gotowy! Wesołych Świąt!'); env.sticker('pisanki'); }, 1900);
          env.update(); render();
        });
      }
      sh.render = render; render();
    }
    // the Targ: wishes for ribbons, the Kramik with decorations
    function openTarg(tab) {
      var sh = env.sheet('Targ', 'targ'); tab = tab || 'wish';
      env.tabs(sh, [['wish', 'Wstążki'], ['kram', 'Kramik']], tab, function (t) { tab = t; render(); });
      function render() {
        if (!sh.wrap.isConnected) return;
        var st = env.st, now = Date.now(), body = sh.body, S = pory(st), on = sat(), bal = env.balance();
        var bal0 = sh.hd.querySelector('.bal b'); if (bal0) bal0.textContent = bal;
        body.innerHTML = '';
        if (tab === 'kram') {
          env.add(body, 'p', on ? 'og-muted' : 'og-soon', on ? 'Ozdoby z Targu są tylko w sobotę. Zostają na zawsze w ogródku.' : satText());
          DECO.filter(function (D) { return D.targ; }).forEach(function (D) {
            var have = env.decoCount(D.k), r = row(body, env.decoPic(D.k, 112), D.n, (have ? 'masz: ' + have + ' · ' : '') + 'ozdoba do ogródka');
            btn(r, D.price + ' ★', '', !on || D.price > bal || have >= 3, function () { if (!env.buyDeco(D.k)) render(); });
          });
          env.add(body, 'p', 'og-muted', 'Gwiazdki zdobędziesz w Matmie, Angielskim i Polskim.');
          return;
        }
        var rb = env.add(body, 'div', 'og-ribs');
        ['z', 's', 'n'].forEach(function (k) { var s = env.add(rb, 'span', ''); s.innerHTML = svgRibbon(k, 30) + '<b>' + S.rib[k] + '</b>'; s.title = RIB[k].n; });
        if (!on) {
          env.add(body, 'p', 'og-soon', satText());
          env.add(body, 'p', 'og-muted', 'W sobotę sąsiedzi przyjdą z życzeniami. Pokażesz im plony i dostaniesz wstążki. Niczego nie oddajesz!');
          return;
        }
        env.add(body, 'p', 'og-soon', 'Dziś jest Targ!');
        env.add(body, 'p', 'og-muted', 'Pokaż sąsiadom swoje plony, a dostaniesz wstążkę. Niczego nie oddajesz!');
        var T = targOf(st, now);
        wishes(st, now).forEach(function (w) {
          var W0 = WB[w.k], done = T.done[w.k], g = done || grade(st, w.k, now);
          var cd = env.add(body, 'div', 'og-ord' + (done ? ' ok' : ''));
          var top = env.add(cd, 'div', 'top');
          var an = env.add(top, 'div', 'an'); an.innerHTML = '<img alt="" src="' + env.nbPic(w.who, 96) + '">';
          var tx = env.add(top, 'div', 'tx');
          env.add(tx, 'b', '', env.nbName(w.who)); tx.appendChild(document.createTextNode(': ' + W0.n + (w.k === 'dynia' && event(now) === 'dynie' ? ' (konkurs!)' : '') + '.'));
          env.add(tx, 'span', 'og-muted', 'Pokaż ' + W0.hint + '.');
          var act = env.add(cd, 'div', 'act');
          var rw = env.add(act, 'span', 'rw');
          if (g) rw.innerHTML = svgRibbon(g, 26) + ' ' + (done ? 'Masz ' : 'Dostaniesz ') + RIB[g].acc + ' wstążkę';
          else rw.textContent = 'Jeszcze tego nie masz.';
          if (done) env.add(act, 'span', 'og-lockt', '✓');
          else btn(act, 'Pokaż', '', !g, function () { show(w.k, render); });
        });
      }
      sh.render = render; render();
    }
    function show(k, render) {
      var now = Date.now(), g = targShow(env.st, k, now); if (!g) return;
      env.save(); env.sfx('star');
      env.toast('Brawo! ' + RIB[g].n.charAt(0).toUpperCase() + RIB[g].n.slice(1) + ' wstążka!');
      env.stat('ribbons', 1); if (g === 'z') env.stat('gold', 1);
      env.sticker('wstazka'); if (g === 'z') env.sticker('zlota'); if (k === 'dynia' && event(now) === 'dynie') env.sticker('dynia');
      env.update(); render();
    }
    // the season badge: what this season brings
    function openSeason() {
      var se = env.season(), N = SN[se], now = Date.now(), ev = event(now);
      var sh = env.sheet(N.n, 'season'), body = sh.body;
      env.add(body, 'p', 'og-soon', N.ic + ' Teraz jest ' + N.n.toLowerCase() + '!');
      env.add(body, 'p', 'og-muted', 'Pory roku zmieniają się jak w kalendarzu. Nic nie marznie i nic nie znika. Posadzone rośliny rosną dalej, gdy pora roku minie.');
      env.add(body, 'div', 'og-sec', 'Nasiona tylko ' + N.w);
      PLANTS.filter(function (P) { return P.season === se; }).forEach(function (P) { row(body, env.pic(P.k, 112), P.n.charAt(0).toUpperCase() + P.n.slice(1), P.price + ' ★' + (P.cloche ? ' · rośnie pod kloszem' : '') + (P.giant ? ' · na konkurs dyń' : '')); });
      var go = env.add(body, 'p', ''); btn(go, 'Do sklepu', '', false, function () { env.openShop('pora'); });
      if (ev === 'choinka' || ev === 'pisanki') {
        env.add(body, 'div', 'og-sec', ev === 'choinka' ? 'Choinka na podwórku' : 'Pisanki na podwórku');
        env.add(body, 'p', 'og-muted', ev === 'choinka' ? 'Powieś na choince jabłka, orzechy, ciasteczka i bukiety. Sąsiedzi dadzą serduszka.' : 'Pomaluj jajka od kur. Sąsiedzi dadzą serduszka.');
        var g2 = env.add(body, 'p', ''); btn(g2, 'Na podwórko ›', ' free', false, function () { env.closeSheet(); env.goZone('podworko'); });
      }
      env.add(body, 'div', 'og-sec', 'Targ');
      env.add(body, 'p', 'og-muted', (sat() ? 'Dziś jest Targ na podwórku!' : satText()) + ' Za plony dostajesz wstążki: ' + ribbons(env.st) + '.');
      var g3 = env.add(body, 'p', ''); btn(g3, sat() ? 'Na Targ ›' : 'Na podwórko ›', ' free', false, function () { env.closeSheet(); env.goZone('podworko'); if (sat()) env.later(function () { openTarg(); }, 350); });
      env.add(body, 'p', 'og-muted', 'Potem: ' + SN[N.next].n.toLowerCase() + ' (' + PLANTS.filter(function (P) { return P.season === N.next; }).map(function (P) { return P.n; }).join(', ') + ').');
    }
    // the one-time card when a new season starts
    function seasonCard(se) {
      var N = SN[se], ev = event(Date.now()), lines = CARD[se].slice();
      if (ev === 'choinka') lines.push('Do 6 stycznia na podwórku stoi choinka. Ubierz ją!');
      if (ev === 'pisanki') lines.push('Przed Wielkanocą pomaluj pisanki z jajek od kur!');
      lines.push({ text: 'W soboty na podwórku jest Targ: pokaż plony i zdobądź wstążki.', muted: true });
      env.panel({ big: N.ic, title: 'Nowa pora roku: ' + N.n + '!', lines: lines, button: 'Super!', closable: false });
    }
    return { openTree: openTree, openEggs: openEggs, openTarg: openTarg, openSeason: openSeason, seasonCard: seasonCard };
  }
  var CSS = [
    '.og-sea{position:absolute;left:6px;top:6px;z-index:2;width:44px;height:44px;border:2px solid #1d2f6f;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 2px 0 rgba(29,47,111,.2)}',
    '.og-sea:active{transform:translateY(2px)}',
    '.og.sea .og-chip{left:56px}.og.sea .og-banner{left:58px}.og.sea .og-banner.shift{left:128px}',
    '.og-ribs{display:flex;gap:14px;justify-content:center;margin:4px 0 2px}.og-ribs span{display:flex;align-items:center;gap:3px;font-size:1.3rem}.og-ribs b{font-weight:400}',
    '.og-ord .tx .og-muted{display:block;margin:2px 0 0;font-size:1rem}',
    '.og-ord .rw svg{vertical-align:middle}',
    '.og-tabs.many .og-tab{flex:1 1 auto;padding:0 3px}'
  ].join('');

  NG.farma = NG.farma || {};
  NG.farma.pory = {
    cards: cards, CSS: CSS,
    SEASONS: SEASONS, SN: SN, PLANTS: PLANTS, PB: PB, FORMS: FORMS, DECO: DECO, DB: DB, TREE_CAP: TREE_CAP, PIS_CAP: PIS_CAP, ORN: ORN, RIB: RIB,
    WISHES: WISHES, WB: WB, PAL: PAL, CROWN: CROWN, force: force,
    season: season, cur: cur, dstr: dstr, isSat: isSat, daysToSat: daysToSat, easter: easter, event: event, evYear: evYear,
    poryInit: poryInit, weigh: weigh, ornHave: ornHave, treeOf: treeOf, treeHang: treeHang, pisOf: pisOf, pisPaint: pisPaint,
    wishes: wishes, grade: grade, targOf: targOf, targShow: targShow, ribbons: ribbons, can: can,
    snowCap: snowCap, snowSlope: snowSlope, fx: fx, groundBit: groundBit, pumpkin: pumpkin, snowman: snowman, blanket: blanket, leafShape: leafShape, flake: flake,
    drawXmasTree: drawXmasTree, drawEggBasket: drawEggBasket, drawStall: drawStall, pisanka: pisanka, rosette: rosette, ornament: ornament,
    yardPlaces: yardPlaces, drawPlace: drawPlace, hitPlace: hitPlace, drawDeco: drawDeco, svgSeason: svgSeason, svgRibbon: svgRibbon
  };
})();
