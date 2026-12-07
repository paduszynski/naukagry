/*
 * Farma: Sad (the orchard behind the bridge) for the Farma game (games/ogrodek.js). Loaded after farma-krowa.js (it
 * reuses its stream, bridge and far trees) and before ogrodek.js, which lends it the garden's plant pen (NG.farma.pen)
 * for the seed and the sprout of a young tree.
 * NG.farma.sad = pure logic (no DOM: the Node economy test uses it), the drawings and scene(env) for the orchard.
 * Trees (TREES) are bought once with stars and never paid back. A tree grows GROW_H hours in real time, but only on
 * watered days, like the garden (st.wet; the planting day counts, a learning can adds tr.ex). A grown tree (tr.m)
 * ripens FRUIT_N pieces every FRUIT_EVERY; ripe fruit waits on the tree (nothing banked, nothing rots). Shaking the
 * tree drops it into the tree's basket (BASKET_CAP), the rest onto the grass (GRASS_CAP); a tap takes it to the pantry.
 * Mushrooms (MUSH) come up under the trees by themselves: one try every MUSH_EVERY, at most MUSH_CAP at a time.
 * Places: SPOTS_START at first, one more for every grown tree, up to SPOTS_MAX.
 * Economy: fruit, nuts and mushrooms cost no stars, so they are free (pantry .f) and pay only hearts at the board.
 * Save: st.farm.sad = { trees: [{ id, k, s, t, ex, m, n, ft, b, g }], mush: [{ id, s, x, sp }], mt, book, nextId }.
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};
  var INK = '#1d2f6f', FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var HOUR = 3600e3;
  var TREES = [
    { k: 'jablon', n: 'jabłoń', price: 120, fruit: 'jablko' },
    { k: 'grusza', n: 'grusza', price: 140, fruit: 'gruszka' },
    { k: 'leszczyna', n: 'leszczyna', price: 160, fruit: 'orzechy' }
  ];
  var TB = {}; TREES.forEach(function (T) { TB[T.k] = T; });
  // what goes to the pantry (the keys Zwierzątko knows: jablko, gruszka, orzechy, grzybek)
  var FRUITS = { jablko: { n: 'jabłko', pl: 'jabłka' }, gruszka: { n: 'gruszka', pl: 'gruszki' }, orzechy: { n: 'orzechy', pl: 'orzechy' } };
  // mushrooms: all of them go to the pantry as 'grzybek'; the kind is for the Zielnik (only good, edible ones)
  var MUSH = [
    { k: 'kurka', n: 'kurka', w: 4 }, { k: 'maslak', n: 'maślak', w: 3 },
    { k: 'podgrzybek', n: 'podgrzybek', w: 2 }, { k: 'prawdziwek', n: 'prawdziwek', w: 1 }
  ];
  var MB = {}; MUSH.forEach(function (m) { MB[m.k] = m; });
  var GROW_H = 72, FRUIT_EVERY = 24 * HOUR, FRUIT_N = 3, BASKET_CAP = 6, GRASS_CAP = 6;
  var SPOTS_START = 3, SPOTS_MAX = 6;
  var MUSH_EVERY = 6 * HOUR, MUSH_P = 0.5, MUSH_CAP = 3, MUSH_FROM = 0.5;   // mushrooms under trees grown at least half

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function KU() { return NG.farma && NG.farma.kury; }
  function KR() { return NG.farma && NG.farma.krowa; }
  function PO() { return NG.farma && NG.farma.pory; }   // the seasons (Farma 5)

  // ---------- dates (local days, like the garden's watering) ----------
  function dstr(ms) { var d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var dayCache = {};
  function dayRange(s) {
    var r = dayCache[s];
    if (!r) { var p = s.split('-'); r = dayCache[s] = [new Date(+p[0], p[1] - 1, +p[2]).getTime(), new Date(+p[0], p[1] - 1, +p[2] + 1).getTime()]; }
    return r;
  }

  // ---------- pure logic ----------
  function addPantry(st, k, n) { if (n <= 0) return; var p = st.pantry[k] = st.pantry[k] || { b: 0, f: 0 }; p.f = (p.f || 0) + n; }
  function sadInit(st, now) {
    var F = st.farm, S = F.sad;
    if (!isObj(S)) S = F.sad = {};
    if (!(S.nextId > 0)) S.nextId = 1;
    if (!Array.isArray(S.trees)) S.trees = [];
    S.trees = S.trees.filter(function (tr) { return isObj(tr) && TB[tr.k]; });
    var used = {}, ids = {};
    S.trees.forEach(function (tr) {
      if (!(tr.id > 0) || ids[tr.id]) tr.id = S.nextId++;
      ids[tr.id] = 1; if (tr.id >= S.nextId) S.nextId = tr.id + 1;
      tr.s = clamp(tr.s | 0, 0, SPOTS_MAX - 1);
      if (used[tr.s]) { for (var i = 0; i < SPOTS_MAX; i++) if (!used[i]) { tr.s = i; break; } }   // never two on one spot, never lost
      used[tr.s] = 1;
      if (!(tr.t > 0) || tr.t > now) tr.t = now;
      tr.ex = Math.max(0, +tr.ex || 0);
      tr.m = tr.m > 0 ? Math.min(tr.m, now) : 0;
      tr.n = clamp(tr.n | 0, 0, FRUIT_N);
      // pieces over the caps go to the pantry: nothing the child grew is lost
      var fk = TB[tr.k].fruit;
      tr.b = Math.max(0, tr.b | 0); if (tr.b > BASKET_CAP) { addPantry(st, fk, tr.b - BASKET_CAP); tr.b = BASKET_CAP; }
      tr.g = Math.max(0, tr.g | 0); if (tr.g > GRASS_CAP) { addPantry(st, fk, tr.g - GRASS_CAP); tr.g = GRASS_CAP; }
      if (!(tr.ft > 0) || tr.ft > now) tr.ft = now;
    });
    if (!Array.isArray(S.mush)) S.mush = [];
    S.mush = S.mush.filter(function (m) { return isObj(m) && MB[m.sp] && used[m.s | 0]; }).slice(0, MUSH_CAP);
    S.mush.forEach(function (m) { m.s = m.s | 0; m.x = clamp(+m.x || 0, 0, 1); if (!(m.id > 0)) m.id = S.nextId++; });
    if (!(S.mt > 0) || S.mt > now) S.mt = now;
    if (!isObj(S.book)) S.book = {};
    return S;
  }
  // 0..1: real time on watered days (and the planting day) + the cans' boosts, over GROW_H; a grown tree stays grown
  function treeProgress(tr, wet, now) {
    if (tr.m) return 1;
    var plantDay = dstr(tr.t), ms = 0, seen = {}, days = (wet || []).concat([plantDay]);
    for (var i = 0; i < days.length; i++) {
      var d = days[i]; if (seen[d] || d < plantDay) continue; seen[d] = 1;
      var r = dayRange(d), s = Math.max(r[0], tr.t), e = Math.min(r[1], now);
      if (e > s) ms += e - s;
    }
    return (ms + (tr.ex || 0)) / (GROW_H * HOUR);
  }
  function wateredToday(tr, wet, now) { var td = dstr(now); return dstr(tr.t) === td || (wet || []).indexOf(td) >= 0; }
  function thirsty(tr, wet, now) { return !tr.m && treeProgress(tr, wet, now) < 1 && !wateredToday(tr, wet, now); }
  function grownCount(st) { return st.farm.sad.trees.filter(function (tr) { return tr.m; }).length; }
  function spotsOpen(st) {
    var S = st.farm.sad, top = 0;
    S.trees.forEach(function (tr) { top = Math.max(top, tr.s + 1); });
    return Math.max(top, Math.min(SPOTS_MAX, SPOTS_START + grownCount(st)));
  }
  function treeAt(st, s) { var t = null; st.farm.sad.trees.forEach(function (tr) { if (tr.s === s) t = tr; }); return t; }
  function freeSpot(st) { for (var s = 0; s < spotsOpen(st); s++) if (!treeAt(st, s)) return s; return -1; }
  // a new tree on spot s (stars are paid by the caller); null when the spot is taken or closed
  function treeAdd(st, k, s, now) {
    var S = st.farm.sad;
    if (!TB[k] || s < 0 || s >= spotsOpen(st) || treeAt(st, s)) return null;
    var tr = { id: S.nextId++, k: k, s: s, t: now, ex: 0, m: 0, n: 0, ft: now, b: 0, g: 0 };
    S.trees.push(tr);
    return tr;
  }
  // young trees that still grow (the can waters them)
  function growing(st, now, wet) { return st.farm.sad.trees.filter(function (tr) { return !tr.m && treeProgress(tr, wet, now) < 1; }); }
  function pickMush(rnd) { var tot = 0, i; MUSH.forEach(function (m) { tot += m.w; }); var r = rnd() * tot; for (i = 0; i < MUSH.length; i++) { r -= MUSH[i].w; if (r <= 0) return MUSH[i].k; } return MUSH[0].k; }
  // growth, fruit and mushrooms up to now; returns how many things changed
  function sadTick(st, now, wet, rnd) {
    var S = st.farm.sad, n = 0;
    rnd = rnd || Math.random;
    S.trees.forEach(function (tr) {
      if (tr.ft > now) tr.ft = now;
      if (!tr.m) {
        // just grown: the first fruit comes right away
        if (treeProgress(tr, wet, now) >= 1) { tr.m = now; tr.n = FRUIT_N; tr.ft = now; n++; }
        return;
      }
      if (tr.n > 0) { tr.ft = now; return; }   // ripe fruit waits on the tree: nothing banked
      if (now - tr.ft >= FRUIT_EVERY) { tr.n = FRUIT_N; tr.ft += FRUIT_EVERY; n++; }
    });
    var shade = S.trees.filter(function (tr) { return tr.m || treeProgress(tr, wet, now) >= MUSH_FROM; });
    if (S.mt > now) S.mt = now;
    if (!shade.length) { S.mt = now; return n; }
    for (var guard = 0; guard < 40 && now - S.mt >= MUSH_EVERY; guard++) {
      S.mt += MUSH_EVERY;
      if (S.mush.length >= MUSH_CAP) { S.mt = now; break; }   // a full orchard banks nothing
      if (rnd() < MUSH_P) {
        var tr = shade[Math.floor(rnd() * shade.length)];
        S.mush.push({ id: S.nextId++, s: tr.s, x: Math.round(rnd() * 100) / 100, sp: pickMush(rnd) });
        n++;
      }
    }
    return n;
  }
  function nextFruitIn(tr, now) { return Math.max(0, tr.ft + FRUIT_EVERY - now); }
  // shakes the ripe fruit down: into the basket first, then onto the grass; the rest stays on the tree
  function shake(st, tr, now) {
    if (!tr.m || !tr.n) return null;
    var toB = Math.min(tr.n, BASKET_CAP - tr.b), toG = Math.min(tr.n - toB, GRASS_CAP - tr.g);
    tr.b += toB; tr.g += toG; tr.n -= toB + toG;
    if (!tr.n) tr.ft = now;
    return { b: toB, g: toG, left: tr.n };
  }
  // the basket ('b') or the fruit on the grass ('g') into the pantry (always free); returns how many
  function take(st, tr, where) {
    var n = tr[where] | 0; if (!n) return 0;
    var fk = TB[tr.k].fruit, S = st.farm.sad;
    tr[where] = 0; addPantry(st, fk, n);
    S.book[fk] = (S.book[fk] || 0) + n;
    return n;
  }
  function mushPick(st, id) {
    var S = st.farm.sad, m = null;
    S.mush = S.mush.filter(function (x) { if (x.id === id) { m = x; return false; } return true; });
    if (!m) return null;
    addPantry(st, 'grzybek', 1);
    S.book[m.sp] = (S.book[m.sp] || 0) + 1;
    return m;
  }
  // something waiting in the orchard (the dot on the arrow)
  function waiting(st) { var S = st.farm.sad; return S.mush.length > 0 || S.trees.some(function (tr) { return tr.n || tr.b || tr.g; }); }

  // ---------- drawings (units: a grown apple tree is ~190 tall, base centre at 0,0, up is -y) ----------
  function ink(g, w) { g.lineWidth = w || 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ell(g, x, y, rx, ry, rot, fill, w) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (w !== 0) ink(g, w); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function mix(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), o = '#';
    [16, 8, 0].forEach(function (s) { o += ('0' + Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t).toString(16)).slice(-2); });
    return o;
  }
  // fruit, centre at 0,0, about 2r across; green: unripe
  function drawFruit(g, k, r, green) {
    var s = r / 10;
    g.save(); g.scale(s, s);
    if (k === 'jablko') {
      g.beginPath(); g.moveTo(0, -7); g.bezierCurveTo(6, -12, 12, -6, 11, 1); g.bezierCurveTo(10, 9, 4, 11, 0, 9); g.bezierCurveTo(-4, 11, -10, 9, -11, 1); g.bezierCurveTo(-12, -6, -6, -12, 0, -7); g.closePath();
      g.fillStyle = green ? '#a7d65a' : '#e2402f'; g.fill(); ink(g, 2);
      ell(g, -5, -3, 2.2, 3.4, 0.4, 'rgba(255,255,255,.6)', 0);
      g.beginPath(); g.moveTo(0, -7); g.lineTo(1, -12); ink(g, 2);
      if (!green) { g.beginPath(); g.moveTo(1, -11); g.quadraticCurveTo(7, -15, 9, -10); g.quadraticCurveTo(5, -8, 1, -11); g.fillStyle = '#5cbc4b'; g.fill(); ink(g, 1.4); }
    } else if (k === 'gruszka') {
      g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(5, -12, 5, -4, 8, 1); g.bezierCurveTo(12, 8, 6, 12, 0, 12); g.bezierCurveTo(-6, 12, -12, 8, -8, 1); g.bezierCurveTo(-5, -4, -5, -12, 0, -12); g.closePath();
      g.fillStyle = green ? '#a7d65a' : '#e3d34a'; g.fill(); ink(g, 2);
      if (!green) { g.beginPath(); g.ellipse(4, 6, 3, 2.4, 0.3, 0, 7); g.fillStyle = 'rgba(230,120,60,.45)'; g.fill(); }
      ell(g, -3.5, 2, 1.8, 3.4, 0.2, 'rgba(255,255,255,.6)', 0);
      g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(1, -15, 3, -16); ink(g, 2);
    } else if (k === 'orzechy') {
      // a hazelnut in its frilly green husk
      ell(g, 0, 2, 8, 8.5, 0, green ? '#c9b47a' : '#a86b32', 2);
      ell(g, -2.5, 0, 1.8, 3, 0.3, 'rgba(255,255,255,.45)', 0);
      g.beginPath(); g.moveTo(-9, -3);
      for (var i = 0; i <= 6; i++) g.lineTo(-9 + i * 3, i % 2 ? -11 : -5);
      g.lineTo(9, -3); g.quadraticCurveTo(0, 1, -9, -3); g.closePath(); g.fillStyle = '#8fcf62'; g.fill(); ink(g, 1.6);
    }
    g.restore();
  }
  // a mushroom, base centre at 0,0, ~26 tall at s = 1
  function drawMush(g, sp, s) {
    g.save(); g.scale(s, s);
    if (sp === 'kurka') {
      g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-4, -8, -11, -14); g.quadraticCurveTo(-6, -19, 0, -16); g.quadraticCurveTo(6, -19, 11, -14); g.quadraticCurveTo(4, -8, 3, 0); g.closePath();
      g.fillStyle = '#f5b82a'; g.fill(); ink(g, 1.8);
      g.beginPath(); g.moveTo(-8, -14); g.quadraticCurveTo(0, -11, 8, -14); g.lineWidth = 1.2; g.strokeStyle = 'rgba(160,90,10,.6)'; g.stroke();
    } else {
      var C = { maslak: ['#a0612c', '#f2df9a', 13, 9], podgrzybek: ['#6e4527', '#f2d27a', 12, 9], prawdziwek: ['#b8743a', '#fff4dc', 15, 11] }[sp] || ['#a0612c', '#f2df9a', 13, 9];
      var sw = sp === 'prawdziwek' ? 7 : 4.5;
      g.beginPath(); g.moveTo(-sw * 0.8, 0); g.quadraticCurveTo(-sw * 1.25, -C[3] * 0.6, -sw * 0.7, -C[3]); g.lineTo(sw * 0.7, -C[3]); g.quadraticCurveTo(sw * 1.25, -C[3] * 0.6, sw * 0.8, 0); g.closePath();
      g.fillStyle = C[1]; g.fill(); ink(g, 1.8);
      if (sp === 'maslak') { g.beginPath(); g.moveTo(-sw, -C[3] * 0.55); g.lineTo(sw, -C[3] * 0.55); g.lineWidth = 1.6; g.strokeStyle = 'rgba(120,80,20,.6)'; g.stroke(); }
      g.beginPath(); g.moveTo(-C[2], -C[3] + 1); g.quadraticCurveTo(-C[2], -C[3] - C[2] * 0.95, 0, -C[3] - C[2] * 0.95); g.quadraticCurveTo(C[2], -C[3] - C[2] * 0.95, C[2], -C[3] + 1); g.quadraticCurveTo(0, -C[3] + 3, -C[2], -C[3] + 1); g.closePath();
      g.fillStyle = C[0]; g.fill(); ink(g, 1.8);
      ell(g, -C[2] * 0.4, -C[3] - C[2] * 0.55, C[2] * 0.22, C[2] * 0.14, -0.4, 'rgba(255,255,255,.45)', 0);
    }
    g.restore();
  }
  // a wicker basket, base centre at 0,0, ~60 wide; n pieces of fruit k on top
  function drawBasket(g, n, k) {
    g.beginPath(); g.arc(0, -26, 22, Math.PI * 1.08, Math.PI * 1.92); g.lineWidth = 6; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#c98b4f'; g.stroke();
    var pos = [[-14, -27], [0, -29], [14, -27], [-7, -35], [7, -35], [0, -41]];
    for (var i = 0; i < Math.min(n, pos.length); i++) { g.save(); g.translate(pos[i][0], pos[i][1]); drawFruit(g, k, 7.5); g.restore(); }
    g.beginPath(); g.moveTo(-30, -26); g.lineTo(30, -26); g.lineTo(24, 0); g.lineTo(-24, 0); g.closePath(); g.fillStyle = '#e9b97a'; g.fill(); ink(g, 2.4);
    g.strokeStyle = '#b8834a'; g.lineWidth = 1.8;
    [-18, -9].forEach(function (y) { g.beginPath(); g.moveTo(-29 + (y + 26) * 0.23, y); g.lineTo(29 - (y + 26) * 0.23, y); g.stroke(); });
    for (var x = -20; x <= 20; x += 8) { g.beginPath(); g.moveTo(x * 1.12, -25); g.lineTo(x * 0.92, -1); g.stroke(); }
  }
  // tree kinds: crown blobs [x, y, r], fruit spots, trunk
  var KIND = {
    jablon: { c1: '#5cbc4b', c2: '#4aa63f', blos: '#ffc9dc', top: 190, half: 78,
      blobs: [[-46, -108, 30], [46, -110, 30], [-22, -138, 32], [24, -140, 32], [0, -160, 30], [0, -112, 34]],
      fruit: [[-40, -100], [34, -122], [-6, -152], [46, -94], [-20, -126], [14, -102]] },
    grusza: { c1: '#6dbf57', c2: '#559e45', blos: '#ffffff', top: 214, half: 62,
      blobs: [[-34, -112, 26], [34, -114, 26], [-20, -146, 28], [22, -148, 28], [0, -176, 28], [0, -120, 30], [0, -198, 17]],
      fruit: [[-28, -104], [30, -128], [-6, -166], [34, -100], [-24, -140], [10, -112]] },
    leszczyna: { c1: '#7cc95a', c2: '#5fae4a', blos: '#f2d64a', top: 162, half: 86, shrub: 1,
      blobs: [[-58, -84, 26], [58, -86, 26], [-32, -112, 30], [32, -116, 30], [0, -132, 30], [-14, -88, 26], [18, -90, 26]],
      fruit: [[-46, -86], [40, -100], [-4, -126], [52, -78], [-30, -112], [16, -86]] }
  };
  function trunk(g, K, s) {
    if (K.shrub) {
      [[-6, -40, -88], [-2, -16, -110], [2, 14, -112], [6, 40, -92], [0, 0, -120]].forEach(function (b) {
        g.beginPath(); g.moveTo(b[0], 0); g.quadraticCurveTo(b[0] + b[1] * 0.2, b[2] * 0.5, b[1], b[2]); g.lineWidth = 7; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#9a6a3e'; g.stroke();
      });
      return;
    }
    var h = K.top > 200 ? 84 : 72;
    g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-6, -h * 0.5, -7, -h); g.lineTo(7, -h); g.quadraticCurveTo(6, -h * 0.5, 10, 0); g.closePath();
    g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2.4);
    g.beginPath(); g.moveTo(-2, -h * 0.35); g.quadraticCurveTo(0, -h * 0.55, -3, -h * 0.75); g.lineWidth = 1.6; g.strokeStyle = 'rgba(60,30,10,.45)'; g.stroke();
    [[-30, -h - 30], [32, -h - 34], [0, -h - 44]].forEach(function (b) {
      g.beginPath(); g.moveTo(0, -h + 4); g.quadraticCurveTo(b[0] * 0.3, b[1] + 10, b[0], b[1]); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4.4; g.strokeStyle = '#8a5a33'; g.stroke();
    });
    void s;
  }
  // autumn colours of the crowns
  var AUT = { jablon: ['#f2a33a', '#e07a2e'], grusza: ['#f4cf4f', '#e3a93a'], leszczyna: ['#e9b44a', '#c98a3a'] };
  // winter: a bare crown, branches with a little snow
  function bareCrown(g, K) {
    var h = K.shrub ? 60 : K.top > 200 ? 84 : 72;
    K.blobs.forEach(function (b, i) {
      var sx = K.shrub ? b[0] * 0.45 : b[0] * 0.25, sy = K.shrub ? -50 : -h - 10;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + b[0]) / 2 + (i % 2 ? 8 : -8), (sy + b[1]) / 2, b[0], b[1]);
      g.lineWidth = 6.5; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = '#8a5a33'; g.stroke();
      [-0.7, 0.6].forEach(function (a, j) {
        var an = Math.atan2(b[1] - sy, b[0] - sx) + a, l = b[2] * (0.7 + 0.2 * j), ex = b[0] + Math.cos(an) * l, ey = b[1] + Math.sin(an) * l;
        g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(ex, ey); g.lineWidth = 4.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#9a6a3e'; g.stroke();
      });
    });
    // snow on the branches
    K.blobs.forEach(function (b, i) { if (i % 2 === 0 || i === K.blobs.length - 1) { g.beginPath(); g.ellipse(b[0], b[1] - 3, 9, 4, (i % 3 - 1) * 0.3, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 1.6); } });
  }
  function crown(g, K, o) {
    if (o.se === 'zima') { bareCrown(g, K); return; }
    var dry = o.dry || 0, c1 = dry ? mix(K.c1, '#b5a957', dry * 0.45) : K.c1, c2 = dry ? mix(K.c2, '#9c8f45', dry * 0.45) : K.c2;
    if (o.se === 'jesien' && AUT[o.k]) { c1 = mix(c1, AUT[o.k][0], 0.8); c2 = mix(c2, AUT[o.k][1], 0.8); }
    else if (o.se === 'wiosna') { c1 = mix(c1, '#a8e08a', 0.3); c2 = mix(c2, '#8fd06b', 0.3); }
    // the outline of all the blobs first, then the fills over it: one cloud, not a pile of circles
    K.blobs.forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2] + 1.4, 0, 7); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); });
    K.blobs.forEach(function (b, i) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fillStyle = i % 2 ? c2 : c1; g.fill(); });
    g.strokeStyle = 'rgba(29,47,111,.28)'; g.lineWidth = 1.6;
    K.blobs.forEach(function (b, i) { if (i % 2) { g.beginPath(); g.arc(b[0], b[1], b[2] * 0.82, Math.PI * 0.15, Math.PI * 0.75); g.stroke(); } });
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2.2;
    K.blobs.forEach(function (b, i) { if (!(i % 2)) { g.beginPath(); g.arc(b[0] - b[2] * 0.15, b[1] - b[2] * 0.1, b[2] * 0.6, Math.PI * 1.1, Math.PI * 1.5); g.stroke(); } });
  }
  function blossoms(g, K, k, f) {
    var n = Math.round(4 + 8 * f);
    for (var i = 0; i < n; i++) {
      var b = K.blobs[i % K.blobs.length], a = i * 2.4, x = b[0] + Math.cos(a) * b[2] * 0.55, y = b[1] + Math.sin(a) * b[2] * 0.5;
      if (k === 'leszczyna') {
        // catkins: little yellow tassels
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y + 5, x, y + 10); g.lineWidth = 4.2; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 2.4; g.strokeStyle = K.blos; g.stroke();
      } else {
        for (var p = 0; p < 5; p++) { var pa = p * Math.PI * 0.4; g.beginPath(); g.arc(x + Math.cos(pa) * 3, y + Math.sin(pa) * 3, 2.6, 0, 7); g.fillStyle = K.blos; g.fill(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); }
        g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fillStyle = '#f2b51d'; g.fill();
      }
    }
  }
  // o: { p: growth 0..1, n: ripe fruit, ripe: 0..1 to the next fruit, t, wob: -1..1 (shaking), dry: 0..1 (thirsty) }
  function drawTree(g, k, o) {
    var K = KIND[k] || KIND.jablon, p = o.p, pen = NG.farma && NG.farma.pen, T = TB[k] || TREES[0];
    g.save();
    if (p < 0.6) {
      // a mound of soil with a little sign, then the seed, the sprout and the sapling on a stake
      ell(g, 0, 1, 30, 8, 0, '#8a5a33', 2);
      ell(g, -8, -1, 10, 3, 0, '#a06a3c', 0);
      if (p < 0.32 && pen) {
        g.save(); g.scale(p < 0.12 ? 1.8 : 2.1, p < 0.12 ? 1.8 : 2.1); pen.begin(g, 2, o.t);
        if (p < 0.12) pen.seed(p / 0.12); else pen.sprout((p - 0.12) / 0.2);
        g.restore();
      } else if (p >= 0.32) {
        var f = (p - 0.32) / 0.28, h = 46 + 44 * f, sw = Math.sin(o.wob * 3) * 6;
        rr(g, 14, -h - 14, 5, h + 14, 2); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 1.8);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-2, -h * 0.5, sw, -h); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4.4; g.strokeStyle = '#8a5a33'; g.stroke();
        g.beginPath(); g.moveTo(1, -h * 0.55); g.lineTo(16, -h * 0.6); ink(g, 1.6);
        var lc = o.dry ? mix(K.c1, '#b5a957', o.dry * 0.45) : K.c1, lc2 = o.dry ? mix(K.c2, '#9c8f45', o.dry * 0.45) : K.c2;
        [[-12, -h + 4, 12], [12, -h + 2, 12], [sw, -h - 10, 14], [-6, -h * 0.7, 9 * f], [8, -h * 0.78, 9 * f]].forEach(function (b, i) { if (b[2] > 2) ell(g, b[0], b[1], b[2], b[2] * 0.8, 0, i % 2 ? lc2 : lc, 2); });
      }
      // a little sign with the fruit, so the child knows what grows here
      g.beginPath(); g.moveTo(-34, 2); g.lineTo(-34, -22); g.lineWidth = 3; g.strokeStyle = '#8a5a33'; g.stroke();
      rr(g, -47, -46, 26, 24, 5); g.fillStyle = '#fff8ea'; g.fill(); ink(g, 1.8);
      g.save(); g.translate(-34, -33); drawFruit(g, T.fruit, 8); g.restore();
      g.restore();
      return;
    }
    var s = p >= 1 ? 1 : 0.5 + 0.5 * (p - 0.6) / 0.4;
    ell(g, 0, 2, K.half * 0.8 * s, 9 * s, 0, 'rgba(29,47,111,.13)', 0);
    if (s < 0.75) { rr(g, 18 * s, -86 * s, 5, 86 * s, 2); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 1.8); }
    g.rotate((o.wob || 0) * 0.09);
    g.scale(s, s);
    trunk(g, K, s);
    g.save(); g.translate(0, -K.top * 0.55); g.rotate((o.wob || 0) * 0.06); g.translate(0, K.top * 0.55);
    o.k = k; crown(g, K, o);
    if (p < 1 && p >= 0.8 && o.se !== 'zima') blossoms(g, K, k, (p - 0.8) / 0.2);
    else if (p >= 1 && o.se === 'wiosna') blossoms(g, K, k, 0.6);
    if (p >= 1) {
      var n = o.n | 0;
      for (var i = 0; i < n && i < K.fruit.length; i++) {
        var q = K.fruit[i], sway = (o.wob || 0) * 4 * (i % 2 ? 1 : -1);
        g.save(); g.translate(q[0] + sway, q[1]);
        if (k === 'leszczyna') { g.save(); g.translate(-6, 2); drawFruit(g, 'orzechy', 8); g.restore(); g.save(); g.translate(6, 0); drawFruit(g, 'orzechy', 8.5); g.restore(); }
        else drawFruit(g, T.fruit, 11);
        g.restore();
      }
      // the next fruit growing: small and green
      if (!n && o.ripe > 0.35) {
        var rs = 4 + 5 * (o.ripe - 0.35) / 0.65;
        for (var j = 0; j < FRUIT_N; j++) { var q2 = K.fruit[j]; g.save(); g.translate(q2[0], q2[1]); drawFruit(g, T.fruit, rs, true); g.restore(); }
      }
    }
    g.restore();
    g.restore();
  }

  // pictures (dataURL) for the shop, the pantry, the board and the Zielnik
  function pic(key, size, fn) { var K = KU(); return K && K.pic ? K.pic(key, size, fn) : ''; }
  function fruitPic(k, size) {
    if (k === 'grzybek') return mushPic('prawdziwek', size);
    return pic('fruit-' + k, size, function (g, s) {
      g.translate(s / 2, s / 2 + s * 0.04);
      if (k === 'orzechy') { g.scale(s / 46, s / 46); [[-8, 5, 9], [8, 6, 9], [0, -6, 10]].forEach(function (q) { g.save(); g.translate(q[0], q[1]); drawFruit(g, k, q[2]); g.restore(); }); }
      else { g.scale(s / 30, s / 30); drawFruit(g, k, 11); }
    });
  }
  function mushPic(sp, size, sil) {
    var url = pic('mush-' + sp, size, function (g, s) { g.translate(s / 2, s * 0.8); g.scale(s / 38, s / 38); drawMush(g, sp, 1.15); });
    return sil ? silhouette(url, size, 'mushS-' + sp) : url;
  }
  function treePic(k, size) { return pic('tree-' + k, size, function (g, s) { g.translate(s / 2, s * 0.95); g.scale(s / 230, s / 230); drawTree(g, k, { p: 1, n: FRUIT_N, t: 0 }); }); }
  function basketPic(size) { return pic('basket', size, function (g, s) { g.translate(s / 2, s * 0.8); g.scale(s / 72, s / 72); drawBasket(g, 4, 'jablko'); }); }
  // a grey shape of a picture (for the Zielnik's "???")
  var silCache = {};
  function silhouette(url, size, key) {
    if (silCache[key + size]) return silCache[key + size];
    var K = KU(); if (!K || !K.pic) return '';
    return (silCache[key + size] = K.pic('sil-' + key, size, function (g, s) {
      var c = document.createElement('canvas'); c.width = s * 2; c.height = s * 2;
      var h = c.getContext('2d'); h.scale(2, 2);
      if (key.indexOf('mushS-') === 0) { h.translate(s / 2, s * 0.8); h.scale(s / 38, s / 38); drawMush(h, key.slice(6), 1.15); }
      else { h.translate(s / 2, s / 2 + s * 0.04); var fk = key.slice(6); if (fk === 'orzechy') { h.scale(s / 46, s / 46); [[-8, 5, 9], [8, 6, 9], [0, -6, 10]].forEach(function (q) { h.save(); h.translate(q[0], q[1]); drawFruit(h, fk, q[2]); h.restore(); }); } else { h.scale(s / 30, s / 30); drawFruit(h, fk, 11); } }
      h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = '#c3cce0'; h.fillRect(0, 0, c.width, c.height);
      g.drawImage(c, 0, 0, s, s);
    }));
  }
  function fruitSil(k, size) { return k === 'grzybek' ? mushPic('prawdziwek', size, true) : silhouette('', size, 'fruiS-' + k); }

  // ---------- small props of the orchard (base centre at 0,0) ----------
  function drawLadder(g) {
    [-14, 14].forEach(function (x) { g.beginPath(); g.moveTo(x - 10, 0); g.lineTo(x + 10, -120); g.lineWidth = 7; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#c98b4f'; g.stroke(); });
    for (var i = 1; i < 6; i++) { var y = -i * 20, dx = i * 20 / 120 * 20 - 10; g.beginPath(); g.moveTo(-14 + dx, y); g.lineTo(14 + dx, y); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#d99a5a'; g.stroke(); }
  }
  function drawCrates(g) {
    function crate(x, y, k) {
      g.save(); g.translate(x, y);
      [[-16, -30], [0, -33], [16, -30], [-8, -37], [8, -37]].forEach(function (q) { g.save(); g.translate(q[0], q[1]); drawFruit(g, k, 8); g.restore(); });
      rr(g, -30, -30, 60, 30, 3); g.fillStyle = '#d99a5a'; g.fill(); ink(g, 2.2);
      g.strokeStyle = 'rgba(60,30,10,.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-28, -15); g.lineTo(28, -15); g.stroke();
      g.restore();
    }
    crate(-34, 0, 'jablko'); crate(32, 0, 'gruszka'); crate(0, -34, 'jablko');
  }
  function drawBench(g) {
    [-30, 26].forEach(function (x) { rr(g, x, -16, 5, 16, 1.5); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 1.8); });
    rr(g, -38, -22, 76, 7, 2); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 2);
    [-34, 30].forEach(function (x) { rr(g, x, -46, 5, 24, 1.5); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 1.8); });
    rr(g, -38, -46, 76, 7, 2); g.fillStyle = '#d99a5a'; g.fill(); ink(g, 2);
    rr(g, -38, -36, 76, 6, 2); g.fillStyle = '#d99a5a'; g.fill(); ink(g, 2);
  }
  function drawBarrow(g) {
    g.beginPath(); g.moveTo(-30, -26); g.lineTo(-54, -16); g.lineWidth = 6; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#8a5a33'; g.stroke();
    [[-16, -32], [0, -36], [14, -32], [-6, -40]].forEach(function (q) { g.save(); g.translate(q[0], q[1]); drawFruit(g, 'jablko', 8); g.restore(); });
    g.beginPath(); g.moveTo(-34, -30); g.lineTo(26, -30); g.lineTo(18, -10); g.lineTo(-26, -10); g.closePath(); g.fillStyle = '#3f86d8'; g.fill(); ink(g, 2.2);
    g.beginPath(); g.moveTo(-18, -10); g.lineTo(-20, 0); ink(g, 3);
    ell(g, 22, -9, 9, 9, 0, '#5a6690', 2.2); ell(g, 22, -9, 3, 3, 0, '#fff', 1.2);
  }
  function drawSignpost(g, text) {
    rr(g, -4, -78, 8, 78, 2); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2);
    g.beginPath(); g.moveTo(-34, -78); g.lineTo(30, -78); g.lineTo(40, -64); g.lineTo(30, -50); g.lineTo(-34, -50); g.closePath(); g.fillStyle = '#e9b97a'; g.fill(); ink(g, 2.2);
    g.fillStyle = INK; g.font = '20px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, -63);
  }

  // ---------- the orchard scene ----------
  // env: like the meadow's (farma-krowa.js) plus openTrees(spot), petIcon(fruitKey) -> { c: canvas, name } | null,
  //      drawCan(x, y, tilt), hours(ms)
  function scene(env) {
    var L = null, last = 0, anim = {}, falls = [], hold = null, watering = null, pops = {}, hog = null;
    function k() { return L ? L.k : 1; }
    function layout() {
      var W = env.W(), H = env.H(), sky = env.skyH();
      var portrait = W < H * 0.9, kk = clamp(Math.min(W / 430, (H - sky) / 400), 0.62, 2.3);
      var sw = (portrait ? 40 : 74) * kk, sx = portrait ? sw / 2 + 4 : 118 * kk;
      var x0 = sx + sw / 2 + (portrait ? 12 : 56) * kk, x1 = W - (portrait ? 8 : 40) * kk, y0 = sky + 16 * kk, y1 = H - (portrait ? 10 : 18) * kk;
      // rows x columns of the SPOTS_MAX places: the arrangement with the biggest trees; more rows when it is about
      // as good (a wide screen then has trees from the fence down, not one row at the bottom)
      var best = null;
      [1, 2, 3].forEach(function (rows) {
        var cols = Math.ceil(SPOTS_MAX / rows), cw = (x1 - x0) / cols, rh = (y1 - y0) / rows;
        var ts = Math.min(cw / 215, rh * 0.86 / 214, kk * 1.25);
        if (!best || ts > best.ts * 0.9) best = { rows: rows, cols: cols, cw: cw, rh: rh, ts: ts };
      });
      L = { W: W, H: H, sky: sky, k: kk, portrait: portrait, sx: sx, sw: sw, x0: x0, x1: x1, ts: best.ts, rows: best.rows, cols: best.cols,
        by: clamp(sky + (H - sky) * 0.74, sky + 120 * kk, H - 40 * kk), spots: [] };
      for (var i = 0; i < SPOTS_MAX; i++) {
        var r = Math.floor(i / best.cols), c = i % best.cols;
        var x = x0 + (c + 0.5) * best.cw + (best.rows > 1 && !portrait ? (r % 2 ? 0.12 : -0.12) * best.cw : 0);
        var y = y0 + (r + 1) * best.rh - best.rh * 0.1;
        L.spots.push({ i: i, x: x, y: y });
      }
      hog = null;
    }
    function sp(i) { return L.spots[i] || L.spots[0]; }
    function basketAt(s) { var t = L.ts; return { x: Math.min(s.x + 92 * t, L.W - 36 * t - 6), y: s.y + 6 * t }; }   // on screen at the right edge
    // fruit on the grass: in front of the trunk, towards the basket; mushrooms: behind it, on the shady left
    var GRASS = [[10, 24], [34, 18], [-8, 32], [54, 28], [26, 36], [-24, 26]];
    function grassAt(s, i) { var t = L.ts, q = GRASS[i % GRASS.length]; return { x: s.x + q[0] * t, y: s.y + q[1] * t }; }
    function mushAt(m) { var s = sp(m.s), t = L.ts; return { x: Math.max(L.x0 + 8 * t, s.x - (34 + 40 * m.x) * t), y: s.y - (1 + 5 * m.x) * t }; }
    function treeH(tr, p) { var K = KIND[tr.k]; return p < 0.6 ? 70 + 60 * p : K.top * (p >= 1 ? 1 : 0.5 + 0.5 * (p - 0.6) / 0.4); }
    function treeW(tr, p) { var K = KIND[tr.k]; return p < 0.6 ? 70 : K.half * 2 * (p >= 1 ? 1 : 0.5 + 0.5 * (p - 0.6) / 0.4); }

    function bg(b, W, H, sky) {
      if (!L) layout();
      var kk = L.k, K = KU(), KW = KR(), seed = 29;
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      // far trees with fruit behind a rail fence, along the whole width
      var se = env.season ? env.season() : '';
      if (KW) for (var x = L.sx + L.sw; x < W; x += (110 + rnd() * 60) * kk) { b.save(); b.translate(x, sky - 2); KW.drawTree(b, kk * (0.55 + rnd() * 0.25), true, true, se); b.restore(); }
      if (KW) KW.railFence(b, L.sx + L.sw / 2 + 8 * kk, W - 6, sky + 8 * kk, kk * 0.8, se);
      // mown paths between the rows of trees
      b.fillStyle = 'rgba(255,255,255,.16)';
      for (var r = 0; r < L.rows; r++) { var py = L.spots[r * L.cols].y + 10 * L.ts; rr(b, L.x0 - 10 * kk, py - 4 * L.ts, L.x1 - L.x0 + 20 * kk, 40 * L.ts, 20 * L.ts); b.fill(); }
      if (KW) KW.drawStream(b, L.sx, L.sw, sky - 4, H, kk, se);
      // props in the gaps between the trees on a wide screen: a ladder, crates of fruit, a bench, a wheelbarrow
      var props = [drawLadder, drawCrates, drawBench, drawBarrow], pi = 0, pk = kk * 0.85;
      if (!L.portrait) {
        for (var i = 0; i < L.spots.length && pi < props.length; i++) {
          var s = L.spots[i], nx = L.spots[i + 1] && L.spots[i + 1].y === s.y ? L.spots[i + 1].x : L.x1 + 40 * kk;
          var gx0 = s.x + 130 * L.ts, gx1 = nx - 110 * L.ts;
          if (gx1 - gx0 < 110 * pk) continue;
          b.save(); b.translate((gx0 + gx1) / 2, s.y - (i < L.cols ? 40 : 8) * L.ts); b.scale(pk, pk); props[pi++](b); b.restore();
        }
      }
      // a signpost by the bridge, flowers along the bottom
      if (!L.portrait) { b.save(); b.translate(L.sx + L.sw / 2 + 34 * kk, L.by - 50 * kk); b.scale(kk * 0.8, kk * 0.8); drawSignpost(b, 'Sad'); b.restore(); }
      if (K) {
        var busy = [[0, L.sx + L.sw]];
        L.spots.forEach(function (s) { if (s.y > H - 90 * L.ts) busy.push([s.x - 120 * L.ts, s.x + 140 * L.ts]); });
        K.flowerRow(b, H - 4 * kk, kk * 0.9, W, busy, 3, se);
      }
    }
    function badge(x, y, text, col) {
      var g = env.g, kk = L.k;
      g.save(); g.font = Math.round(clamp(15 * kk, 14, 28)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(text).width + 14 * Math.max(1, kk * 0.8), h = 22 * Math.max(1, kk * 0.8);
      rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
      g.fillStyle = col; g.fillText(text, x, y + 1); g.restore();
    }
    function heart(g, x, y, r) {
      g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.2, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); g.closePath();
      g.fillStyle = '#e2533f'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
    }
    function drop(g, x, y, s) {
      g.beginPath(); g.arc(x, y, 11 * s, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.moveTo(x, y - 7 * s); g.quadraticCurveTo(x + 6 * s, y + 1 * s, x, y + 5 * s); g.quadraticCurveTo(x - 6 * s, y + 1 * s, x, y - 7 * s); g.fillStyle = '#3f86d8'; g.fill();
    }
    function sparkle(g, x, y, r, a) {
      g.save(); g.globalAlpha = a; g.fillStyle = '#ffd84a'; g.strokeStyle = INK; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); g.stroke();
      g.restore();
    }
    function wobOf(tr, pt) {
      var a = anim[tr.id];
      if (hold && hold.tr === tr) return hold.wob;
      if (!a) return 0;
      var u = (pt - a.t0) / a.dur; if (u >= 1) { delete anim[tr.id]; return 0; }
      return Math.sin(u * Math.PI * 6) * (1 - u) * a.amp;
    }
    // pieces still in the air do not show in the basket / on the grass yet
    function inAir(tr, where) { var n = 0; falls.forEach(function (f) { if (f.tr === tr && f.to === where) n++; }); return n; }
    function draw(t, now) {
      if (!L) layout();
      var g = env.g, st = env.st, S = st.farm.sad, kk = L.k, ts = L.ts, wall = Date.now(), pt = env.now(), wet = st.wet;
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      var open = spotsOpen(st), objs = [], se = env.season ? env.season() : '';
      L.spots.forEach(function (s, i) {
        var tr = treeAt(st, i);
        if (!tr) {
          objs.push({ y: s.y, f: function () {
            var locked = i >= open;
            g.save(); g.translate(s.x, s.y); g.scale(ts, ts);
            g.setLineDash([9, 8]); g.beginPath(); g.ellipse(0, -2, 62, 16, 0, 0, 7); g.fillStyle = locked ? 'rgba(255,255,255,.18)' : 'rgba(138,90,51,.35)'; g.fill();
            g.lineWidth = 2.5; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke(); g.setLineDash([]);
            if (locked) {
              g.beginPath(); g.arc(0, -14, 7, Math.PI, 0); ink(g, 2.6);
              rr(g, -10, -14, 20, 16, 3); g.fillStyle = '#e3a008'; g.fill(); ink(g, 2.2);
            } else {
              var pulse = env.reduced ? 1 : 1 + Math.sin(t * 2.2 + i) * 0.06;
              g.save(); g.translate(0, -8); g.scale(pulse, pulse);
              g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2.6);
              g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.moveTo(0, -8); g.lineTo(0, 8); ink(g, 3.2);
              g.restore();
            }
            g.restore();
            g.save(); g.font = Math.round(clamp(15 * kk, 14, 28)) + 'px ' + FONT; g.textAlign = 'center'; g.fillStyle = 'rgba(29,47,111,.75)';
            g.fillText(locked ? 'wkrótce' : 'Posadź drzewko', s.x, s.y + 32 * ts); g.restore();
          } });
          return;
        }
        var p = Math.min(1, treeProgress(tr, wet, wall)), th = thirsty(tr, wet, wall), wob = wobOf(tr, pt), pop = pops[tr.id] ? clamp(1 - (pt - pops[tr.id]) / 500, 0, 1) : 0;
        var dry = anim['d' + tr.id] = (anim['d' + tr.id] || 0) + ((th ? 1 : 0) - (anim['d' + tr.id] || 0)) * 0.06;
        objs.push({ y: s.y, f: function () {
          var sway = env.reduced ? 0 : Math.sin(t * 1.1 + i * 1.7) * 0.12, sc = ts * (1 + Math.sin(pop * Math.PI) * 0.12);
          g.save(); g.translate(s.x, s.y); g.scale(sc, sc);
          drawTree(g, tr.k, { p: p, n: tr.n, ripe: tr.m ? 1 - nextFruitIn(tr, wall) / FRUIT_EVERY : 0, t: env.reduced ? 0.3 : t + i, wob: wob + sway * (p >= 0.6 ? 0.25 : 0), dry: dry, se: se });
          g.restore();
          var top = s.y - treeH(tr, p) * ts;
          if (p >= 1 && tr.n && !env.reduced) for (var q = 0; q < 2; q++) { var aa = t * 0.8 + q * 3 + i; sparkle(g, s.x + Math.cos(aa) * 60 * ts, top + 50 * ts + Math.sin(aa * 1.3) * 30 * ts, (4 + 2 * Math.sin(t * 4 + q)) * Math.max(1, ts * 0.7), 0.5 + 0.5 * Math.sin(t * 3 + q * 2)); }
          if (th) drop(g, s.x + treeW(tr, p) * 0.5 * ts + 6 * ts, top + 14 * ts + (env.reduced ? 0 : Math.sin(t * 2.5 + i) * 3), clamp(ts, 0.8, 1.4));
          if (p < 1) {
            // a growth bar under young trees
            var pw = 70 * ts, px = s.x - pw / 2, py = s.y + 14 * ts, ph = Math.max(6, 7 * ts);
            rr(g, px, py, pw, ph, ph / 2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
            if (p > 0.02) { rr(g, px, py, Math.max(ph, pw * p), ph, ph / 2); g.fillStyle = th ? '#c9b25a' : '#5cbc4b'; g.fill(); }
            rr(g, px, py, pw, ph, ph / 2); ink(g, 1.5);
          }
          // the basket (once the tree has grown) and the fruit on the grass
          var fk = TB[tr.k].fruit;
          if (tr.m) {
            var bp = basketAt(s), bn = Math.max(0, tr.b - inAir(tr, 'b'));
            g.save(); g.translate(bp.x, bp.y); g.scale(ts, ts); drawBasket(g, bn, fk); g.restore();
            badge(bp.x, bp.y + 16 * ts, bn + '/' + BASKET_CAP, bn ? '#2a8a56' : '#5a6690');
            var fav = env.petIcon && env.petIcon(fk);
            if (fav) {
              // a pet who loves this fruit, in a little bubble with a heart
              var hx = Math.min(bp.x + 24 * ts, L.W - clamp(17 * ts, 15, 30) - 4), hy = bp.y - 64 * ts + (env.reduced ? 0 : Math.sin(t * 2 + i) * 2), hr = clamp(17 * ts, 15, 30);
              g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
              g.drawImage(fav.c, hx - hr * 0.85, hy - hr * 0.9, hr * 1.7, hr * 1.7);
              heart(g, hx + hr * 0.8, hy - hr * 0.7, hr * 0.38);
            }
          }
          var gn = Math.max(0, tr.g - inAir(tr, 'g'));
          for (var gi = 0; gi < gn; gi++) { var gp = grassAt(s, gi); g.save(); g.translate(gp.x, gp.y); if (fk === 'orzechy') { g.scale(ts, ts); drawFruit(g, fk, 8); } else { g.scale(ts, ts); drawFruit(g, fk, 10); } g.restore(); }
        } });
      });
      S.mush.forEach(function (m) {
        var mp = mushAt(m), pop2 = pops['m' + m.id] ? clamp(1 - (pt - pops['m' + m.id]) / 600, 0, 1) : 0;
        objs.push({ y: sp(m.s).y + 1, f: function () { var s2 = ts * (1.25 + Math.sin(pop2 * Math.PI) * 0.4); g.save(); g.translate(mp.x, mp.y); g.scale(s2, s2); drawMush(g, m.sp, 1); g.restore(); } });
      });
      if (env.helper) env.helper(objs);   // the child's helper walks among the trees (games/farma-pomocnik.js)
      objs.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { o.f(); });
      // falling fruit
      falls = falls.filter(function (f) {
        var u = (pt - f.t0) / 650; if (u < 0) { g.save(); g.translate(f.x0, f.y0); g.scale(ts, ts); drawFruit(g, f.k, 11); g.restore(); return true; }
        if (u >= 1) { if (!f.done) { f.done = 1; } return false; }
        var e = u * u, x = f.x0 + (f.x1 - f.x0) * u, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 20 * ts;
        g.save(); g.translate(x, y); g.rotate(u * 3); g.scale(ts, ts); drawFruit(g, f.k, f.k === 'orzechy' ? 8 : 11); g.restore();
        return true;
      });
      // the bridge back to the meadow
      var KW = KR();
      if (KW) { g.save(); g.translate(L.sx, L.by); g.scale(kk, kk); KW.drawBridge(g, (L.sw + 44 * kk) / kk, 9); g.restore(); }
      // watering: the can over every young tree in turn
      if (watering) {
        var wu = (pt - watering.t0) / 600, wi = Math.floor(wu);
        if (wi >= watering.ids.length) watering = null;
        else {
          var wtr = null; st.farm.sad.trees.forEach(function (x) { if (x.id === watering.ids[wi]) wtr = x; });
          if (wtr) {
            var ws = sp(wtr.s), wx = ws.x - 40 * ts + (wu - wi) * 30 * ts, wy = ws.y - treeH(wtr, treeProgress(wtr, wet, wall)) * ts - 20 * ts;
            if (env.drawCan) env.drawCan(wx, wy, 0.45);
            if (Math.random() < 0.9) env.particles.push({ x: wx + 40, y: wy - 12, vx: 30 + Math.random() * 30, vy: 20, life: 0.6, c: '#3f86d8', r: 2.2 });
          }
        }
      }
      if (!(env.helper && env.helper.sp() === 'jez')) drawHog(g, t, dt);   // a hedgehog helper takes its place
      var K = KU();
      if (K) K.butterflies(g, L.W, L.sky, L.H * 0.8, kk, t, env.reduced, se);
      // bees around blossoming trees
      if (!env.reduced && se !== 'zima') S.trees.forEach(function (tr) {
        var p = treeProgress(tr, wet, wall); if (p < 0.8 || p >= 1) return;
        var s = sp(tr.s), bx = s.x + Math.sin(t * 1.7 + tr.id) * 50 * ts, by = s.y - 150 * ts + Math.cos(t * 2.3 + tr.id) * 24 * ts;
        ell(g, bx - 2, by - 4, 3, 2, -0.4, 'rgba(255,255,255,.9)', 1); ell(g, bx + 2, by - 4, 3, 2, 0.4, 'rgba(255,255,255,.9)', 1);
        ell(g, bx, by, 5, 3.5, 0, '#ffd84a', 1.4);
      });
    }
    // a hedgehog (Zwierzątko's own drawing) strolls along the bottom of the orchard
    var hogC = null;
    function drawHog(g, t, dt) {
      var A = NG.petArt;
      if (!A || !A.draw || !A.spec || !A.spec('jez')) return;
      if (!hogC) {
        try {
          var pet = { sp: 'jez', stage: 2, wear: {}, name: 'Jeż' }, Gm = A.geo(pet, 'stand'), size = 120, s = Math.min(size * 0.94 / (Gm.x1 - Gm.x0), size * 0.9 / -Gm.top);
          hogC = document.createElement('canvas'); hogC.width = hogC.height = size * 2;
          var h = hogC.getContext('2d'); h.scale(2, 2); h.translate(size / 2 - (Gm.x0 + Gm.x1) / 2 * s, size - 1); h.scale(s, s);
          A.draw(h, pet, { eye: 'open', mouth: 'smile' });
        } catch (e) { hogC = false; }
      }
      if (!hogC) return;
      var kk = L.k, sz = 54 * kk, y = L.H - 6 * kk;
      if (!hog) hog = { x: L.x0 + (L.x1 - L.x0) * 0.4, dir: 1, stop: 0 };
      if (!env.reduced) {
        if (hog.stop > 0) hog.stop -= dt;
        else { hog.x += hog.dir * 22 * kk * dt; if (Math.random() < 0.003) hog.stop = 1.5 + Math.random() * 2; }
        if (hog.x > L.x1 - sz / 2) hog.dir = -1; else if (hog.x < L.x0 + sz / 2) hog.dir = 1;
      }
      var bob = env.reduced || hog.stop > 0 ? 0 : Math.abs(Math.sin(t * 8)) * 2 * kk;
      g.save(); g.translate(hog.x, y - bob); g.scale(hog.dir, 1); g.drawImage(hogC, -sz / 2, -sz, sz, sz); g.restore();
    }
    // ---------- input ----------
    function hitTree(x, y) {
      var st = env.st, wall = Date.now(), ts = L.ts, found = null;
      st.farm.sad.trees.forEach(function (tr) {
        var s = sp(tr.s), p = Math.min(1, treeProgress(tr, st.wet, wall)), hw = Math.max(34, treeW(tr, p) * 0.5 * ts), hh = Math.max(60, treeH(tr, p) * ts);
        if (Math.abs(x - s.x) < hw && y < s.y + 12 * ts && y > s.y - hh) { if (!found || s.y > sp(found.s).y) found = tr; }
      });
      return found;
    }
    function hitBasket(x, y) {
      var st = env.st, ts = L.ts, f = null;
      st.farm.sad.trees.forEach(function (tr) { if (!tr.m) return; var b = basketAt(sp(tr.s)); if (Math.abs(x - b.x) < Math.max(26, 34 * ts) && y > b.y - Math.max(40, 48 * ts) && y < b.y + Math.max(20, 28 * ts)) f = tr; });
      return f;
    }
    function hitGrass(x, y) {
      var st = env.st, ts = L.ts, f = null;
      st.farm.sad.trees.forEach(function (tr) { if (!tr.g) return; for (var i = 0; i < tr.g; i++) { var q = grassAt(sp(tr.s), i); if (Math.hypot(x - q.x, y - q.y) < Math.max(24, 18 * ts)) f = tr; } });
      return f;
    }
    function hitMush(x, y) {
      var st = env.st, ts = L.ts, f = null;
      st.farm.sad.mush.forEach(function (m) { var q = mushAt(m); if (Math.hypot(x - q.x, y - (q.y - 16 * ts)) < Math.max(22, 20 * ts)) f = m; });
      return f;
    }
    function down(x, y) {
      if (!L) layout();
      if (hitBasket(x, y) || hitGrass(x, y) || hitMush(x, y)) return false;
      var tr = hitTree(x, y); if (!tr) return false;
      hold = { tr: tr, x0: x, y0: y, lx: x, dir: 0, flips: 0, path: 0, shook: false, wob: 0 };
      return true;
    }
    function move(x, y) {
      if (!hold) return;
      var dx = x - hold.lx;
      if (Math.abs(dx) > 3) {
        var d = dx > 0 ? 1 : -1;
        if (hold.dir && d !== hold.dir) hold.flips++;
        hold.dir = d; hold.path += Math.abs(dx); hold.lx = x;
      }
      hold.wob = clamp((x - hold.x0) / (70 * L.ts), -1, 1);
      if (!hold.shook && (hold.flips >= 2 || hold.path > 150 * Math.max(0.7, L.ts * 0.6))) { hold.shook = true; shakeTree(hold.tr, true); }
    }
    function up(x, y, cancel) {
      var h = hold; hold = null;
      if (!h || cancel) return;
      if (!h.shook) tapTree(h.tr);
      else anim[h.tr.id] = { t0: env.now(), dur: 700, amp: 0.6 };
    }
    function shakeTree(tr, dragged) {
      var st = env.st, now = Date.now(), s = sp(tr.s), ts = L.ts, fk = TB[tr.k].fruit;
      anim[tr.id] = { t0: env.now(), dur: 900, amp: 1 };
      env.sfx('shake');
      for (var j = 0; j < 8; j++) env.particles.push({ x: s.x + (Math.random() - 0.5) * 120 * ts, y: s.y - (90 + Math.random() * 70) * ts, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 40, life: 1, c: j % 2 ? KIND[tr.k].c1 : KIND[tr.k].c2, r: 3.4 });
      var K = KIND[tr.k], have = tr.n, res = shake(st, tr, now);
      if (!res) return false;
      if (!res.b && !res.g) { env.toast('Koszyk i trawa są pełne. Najpierw zabierz owoce!'); return true; }
      // the fruit falls from where it hung (the first ones), the rest stays up
      var bp = basketAt(s), k0 = 0, base = env.now();
      for (var i = 0; i < res.b + res.g; i++) {
        var q = K.fruit[have - 1 - i] || K.fruit[0], toB = i < res.b, gp = toB ? null : grassAt(s, tr.g - res.g + (i - res.b));
        falls.push({ tr: tr, k: fk, to: toB ? 'b' : 'g', x0: s.x + q[0] * ts, y0: s.y + q[1] * ts, x1: toB ? bp.x + (k0++ % 3 - 1) * 12 * ts : gp.x, y1: toB ? bp.y - 30 * ts : gp.y, t0: base + 120 + i * 140 });
      }
      env.save();
      env.toast(res.g ? 'Koszyk pełny: ' + res.g + ' ' + plPieces(fk, res.g) + ' na trawie. Dotknij ich!' : 'Owoce w koszyku! Dotknij koszyka i zabierz je.');
      env.stat('shake', 1);
      env.update();
      void dragged;
      return true;
    }
    function plPieces(fk, n) { return fk === 'orzechy' ? 'orzechy' : fk === 'jablko' ? (n === 1 ? 'jabłko' : n < 5 ? 'jabłka' : 'jabłek') : (n === 1 ? 'gruszka' : n < 5 ? 'gruszki' : 'gruszek'); }
    function tapTree(tr) {
      var st = env.st, now = Date.now(), T = TB[tr.k], s = sp(tr.s), p = treeProgress(tr, st.wet, now);
      if (tr.m && tr.n) { shakeTree(tr); return; }
      anim[tr.id] = { t0: env.now(), dur: 600, amp: 0.4 };
      env.sfx('tap');
      var name = T.n.charAt(0).toUpperCase() + T.n.slice(1), msg;
      if (!tr.m) msg = thirsty(tr, st.wet, now) ? name + ' chce pić! Podlej konewką.' : name + ' rośnie: ' + Math.floor(Math.min(0.99, p) * 100) + '%. Owoce za ' + env.hours(Math.max(60000, (1 - p) * GROW_H * HOUR)) + '.';
      else msg = 'Nowe ' + FRUITS[T.fruit].pl + ' za ' + env.hours(Math.max(60000, nextFruitIn(tr, now))) + '.';
      env.labels.push({ x: s.x, y: s.y - treeH(tr, Math.min(1, p)) * L.ts - 16 * L.k, text: msg, life: 2.2 });
    }
    function collect(tr, where) {
      var st = env.st, fk = TB[tr.k].fruit, first = !(st.farm.sad.book[fk] > 0), q = where === 'b' ? basketAt(sp(tr.s)) : grassAt(sp(tr.s), 0);
      var n = take(st, tr, where); if (!n) return;
      env.sfx('harvest'); env.save();
      env.fly(fruitPic(fk, 64), q.x, q.y - 30 * L.ts);
      for (var j = 0; j < 8; j++) env.particles.push({ x: q.x, y: q.y - 30 * L.ts, vx: (Math.random() - 0.5) * 160, vy: -100 - Math.random() * 90, life: 0.8, k: 'star', r: 5 });
      var fav = env.petIcon && env.petIcon(fk);
      env.toast((first ? 'Nowość w zielniku: ' + FRUITS[fk].n + '! ' : '') + 'Do spiżarni: ' + n + ' × ' + FRUITS[fk].n + '.' + (fav ? ' ' + fav.name + ' to uwielbia ♥' : ''));
      env.stat('fruit', n); env.sticker('fruit');
      env.update();
    }
    function tap(x, y) {
      if (!L) layout();
      var st = env.st, kk = L.k, ts = L.ts;
      if (x < L.sx + L.sw / 2 + 30 * kk && Math.abs(y - L.by) < 60 * kk) { env.goZone('laka'); return true; }
      var m = hitMush(x, y);
      if (m) {
        var first = !(st.farm.sad.book[m.sp] > 0), q = mushAt(m), got = mushPick(st, m.id);
        if (!got) return true;
        env.sfx('pop'); env.save();
        env.fly(mushPic(m.sp, 64), q.x, q.y - 14 * ts);
        env.toast((first ? 'Nowość w zielniku: ' : 'Grzybek: ') + MB[m.sp].n + '! Do spiżarni.');
        env.stat('mush', 1); env.sticker('mush');
        env.update();
        return true;
      }
      var b = hitBasket(x, y);
      if (b) { if (b.b) collect(b, 'b'); else { env.toast('Koszyk jest pusty. Potrząśnij drzewem, gdy będą owoce.'); env.sfx('tap'); } return true; }
      var gt = hitGrass(x, y);
      if (gt) { collect(gt, 'g'); return true; }
      var tr = hitTree(x, y);
      if (tr) { tapTree(tr); return true; }
      for (var i = 0; i < L.spots.length; i++) {
        var s = L.spots[i];
        if (treeAt(st, i) || Math.abs(x - s.x) > Math.max(50, 70 * ts) || y < s.y - Math.max(50, 60 * ts) || y > s.y + Math.max(30, 40 * ts)) continue;
        if (i >= spotsOpen(st)) { env.toast('To miejsce otworzy się, gdy urośnie drzewko.'); env.sfx('tap'); return true; }
        env.openTrees(i); return true;
      }
      return false;
    }
    function water(list) { if (!L) layout(); watering = { t0: env.now(), ids: list.map(function (tr) { return tr.id; }) }; }
    function planted(tr) { pops[tr.id] = env.now(); if (!L) return; var s = sp(tr.s); for (var j = 0; j < 10; j++) env.particles.push({ x: s.x, y: s.y, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, life: 0.6, c: '#6e4527', r: 2.5 }); }
    function reset() { last = 0; falls = []; hold = null; watering = null; anim = {}; }
    function spots() {
      if (!L) layout();
      var st = env.st;
      return { k: L.k, ts: L.ts, rows: L.rows, cols: L.cols, bridgeX: L.sx, bridgeY: L.by, open: spotsOpen(st),
        spots: L.spots.map(function (s) { var tr = treeAt(st, s.i), b = basketAt(s); return { i: s.i, x: s.x, y: s.y, tree: tr ? tr.id : 0, basket: b, grass: grassAt(s, 0), top: tr ? s.y - treeH(tr, Math.min(1, treeProgress(tr, st.wet, Date.now()))) * L.ts : s.y }; }),
        mush: st.farm.sad.mush.map(function (m) { var q = mushAt(m); return { id: m.id, x: q.x, y: q.y - 16 * L.ts }; }) };
    }
    void k;
    return { layout: layout, bg: bg, draw: draw, tap: tap, down: down, move: move, up: up, reset: reset, spots: spots, water: water, planted: planted, noFence: true };
  }

  NG.farma = NG.farma || {};
  NG.farma.sad = {
    TREES: TREES, TB: TB, FRUITS: FRUITS, MUSH: MUSH, MB: MB, GROW_H: GROW_H, FRUIT_EVERY: FRUIT_EVERY, FRUIT_N: FRUIT_N,
    BASKET_CAP: BASKET_CAP, GRASS_CAP: GRASS_CAP, SPOTS_START: SPOTS_START, SPOTS_MAX: SPOTS_MAX, MUSH_EVERY: MUSH_EVERY, MUSH_CAP: MUSH_CAP,
    dstr: dstr, sadInit: sadInit, treeProgress: treeProgress, thirsty: thirsty, wateredToday: wateredToday, spotsOpen: spotsOpen, treeAt: treeAt, freeSpot: freeSpot,
    treeAdd: treeAdd, growing: growing, sadTick: sadTick, nextFruitIn: nextFruitIn, shake: shake, take: take, mushPick: mushPick, waiting: waiting, grownCount: grownCount,
    drawFruit: drawFruit, drawMush: drawMush, drawTree: drawTree, drawBasket: drawBasket,
    fruitPic: fruitPic, mushPic: mushPic, treePic: treePic, basketPic: basketPic, fruitSil: fruitSil,
    scene: scene
  };
})();
