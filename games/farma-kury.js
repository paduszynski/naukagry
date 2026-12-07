/*
 * Farma: Kurnik (the farmyard scene of the Farma game, games/ogrodek.js). Loaded before ogrodek.js.
 * NG.farma.kury = pure logic (no DOM: the Node economy test uses it), the drawings and scene(env) for the farmyard.
 * Hens are bought once with stars (HEN_PRICE, never paid back); the coop holds COOP_CAP[st.farm.coop] hens.
 * Wheat from the garden gives grain into the sack (st.farm.grain); a tap on the trough pours the sack into it
 * (TROUGH_CAP). Every hen lays one egg every EGG_EVERY from one grain of the trough, into her own nest (NEST_CAP).
 * All in real time from timestamps, also while the app is closed. A hen whose nest is full or whose trough is empty
 * waits (h.w = 1) and banks nothing; once fed or collected she lays the next egg after EGG_SOON.
 * Economy: grain and eggs keep where they came from: { b: from bought wheat, f: from free wheat }. One bought wheat
 * seed (5 ★) gives 3 grains, so an egg from bought grain is worth 5/3 ★ (see FARM_ITEMS in ogrodek.js).
 * Collected eggs go to the pantry (st.pantry.jajko = { b, f }), like the crops.
 * Farm props (well, cart, tractor, flowers, butterflies) are drawn here too and reused by the meadow (farma-krowa.js).
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};
  var INK = '#1d2f6f', FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var HOUR = 3600e3;
  var HEN_PRICE = 60;
  var COOP_CAP = [2, 4, 6], COOP_PRICE = [300, 700], COOP_LV = [1, 4];
  var EGG_EVERY = 4 * HOUR, EGG_SOON = 0.5 * HOUR, NEST_CAP = 2, TROUGH_CAP = 6;
  var HEN_COLS = [
    { n: 'biała', b: '#fffaf0', w: '#ece1cb', t: '#ddd0b6', sh: '#f1e8d6' },
    { n: 'ruda', b: '#e08a45', w: '#c06a2c', t: '#a8572a', sh: '#d17a39' },
    { n: 'nakrapiana', b: '#8b93a7', w: '#6b7389', t: '#5b6278', sh: '#7d859b', dots: 1 },
    { n: 'złocista', b: '#f4c64a', w: '#dba629', t: '#c98f1c', sh: '#e8b83d' }
  ];
  var HEN_NAMES = ['Kokoszka', 'Czubatka', 'Pestka', 'Ziutka', 'Perełka', 'Gdaczka', 'Puszka', 'Klusia', 'Nutka', 'Kropka', 'Iskierka', 'Zuzia'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  // the season while a scene draws (Farma 5, games/farma-pory.js): snow on the roofs in winter; '' for the shop's pictures
  var SE = '';
  function PO() { return NG.farma && NG.farma.pory; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function n2(p) { return p ? (p.b || 0) + (p.f || 0) : 0; }
  // grain goes sack -> trough -> egg with the bought grain first, so the eggs keep their value for the board
  function take1(p) { if (p.b > 0) { p.b--; return 'b'; } if (p.f > 0) { p.f--; return 'f'; } return ''; }

  // ---------- pure logic ----------
  function farmInit(st, now) {
    var F = st.farm;
    if (!isObj(F)) F = st.farm = {};
    if (typeof F.zone !== 'string') F.zone = 'ogrod';
    if (!Array.isArray(F.hens)) F.hens = [];
    F.hens = F.hens.filter(isObj);
    F.coop = clamp(F.coop | 0, 0, COOP_CAP.length - 1);
    ['grain', 'trough'].forEach(function (k) { var p = F[k]; if (!isObj(p)) p = F[k] = { b: 0, f: 0 }; p.b = Math.max(0, p.b | 0); p.f = Math.max(0, p.f | 0); });
    if (n2(F.trough) > TROUGH_CAP) { var over = n2(F.trough) - TROUGH_CAP; while (over-- > 0) { var w = take1(F.trough); if (w) F.grain[w]++; } }
    if (!isObj(F.nb)) F.nb = {};
    if (!(F.nextHen > 0)) F.nextHen = 1;
    F.hens.forEach(function (h, i) {
      if (!(h.id > 0)) h.id = F.nextHen++;
      h.c = clamp(h.c | 0, 0, HEN_COLS.length - 1);
      if (typeof h.name !== 'string' || !h.name) h.name = HEN_NAMES[i % HEN_NAMES.length];
      h.nb = Math.max(0, h.nb | 0); h.nf = Math.max(0, h.nf | 0);
      if (!(h.t > 0) || h.t > now) h.t = now;
    });
    return F;
  }
  function coopCap(st) { return COOP_CAP[st.farm.coop | 0]; }
  // a new hen (stars are paid by the caller); returns the hen or null when the coop is full
  function henAdd(st, now) {
    var F = st.farm;
    if (F.hens.length >= coopCap(st)) return null;
    var used = {}; F.hens.forEach(function (h) { used[h.name] = 1; });
    var name = HEN_NAMES.filter(function (n) { return !used[n]; })[0] || HEN_NAMES[F.hens.length % HEN_NAMES.length];
    var h = { id: F.nextHen++, c: F.hens.length % 3, name: name, t: now - EGG_EVERY + EGG_SOON, nb: 0, nf: 0, w: 0 };
    F.hens.push(h);
    return h;
  }
  // eggs laid up to now, in time order over all hens; returns how many
  function henTick(st, now) {
    var F = st.farm, laid = 0;
    for (var guard = 0; guard < 2000; guard++) {
      var h = null;
      F.hens.forEach(function (x) { if (x.t + EGG_EVERY <= now && (!h || x.t < h.t)) h = x; });
      if (!h) break;
      if (h.nb + h.nf >= NEST_CAP || n2(F.trough) <= 0) { h.t = now; h.w = 1; continue; }   // waits, banks nothing
      var w = take1(F.trough);
      if (w === 'b') h.nb++; else h.nf++;
      h.t += EGG_EVERY; h.w = 0; laid++;
    }
    return laid;
  }
  // hens that waited lay soon after something changed for them
  function wake(F, now, h0) { F.hens.forEach(function (h) { if (h.w && (!h0 || h === h0)) { h.w = 0; h.t = Math.min(h.t, now - EGG_EVERY + EGG_SOON); } }); }
  // pours the sack into the trough; returns how many grains
  function troughFill(st, now) {
    var F = st.farm, n = 0;
    while (n2(F.trough) < TROUGH_CAP && n2(F.grain) > 0) { var w = take1(F.grain); F.trough[w]++; n++; }
    if (n && now) wake(F, now);
    return n;
  }
  // the eggs of a nest go to the pantry; returns how many
  function nestCollect(st, h, now) {
    var n = h.nb + h.nf; if (!n) return 0;
    var p = st.pantry.jajko = st.pantry.jajko || { b: 0, f: 0 };
    p.b = (p.b || 0) + h.nb; p.f = (p.f || 0) + h.nf; h.nb = 0; h.nf = 0;
    if (now) wake(st.farm, now, h);
    return n;
  }
  function eggsWaiting(st) { var n = 0; st.farm.hens.forEach(function (h) { n += h.nb + h.nf; }); return n; }

  // ---------- drawings (units: a hen is ~62 tall and ~66 long, feet at 0,0, facing right) ----------
  function ink(g, w) { g.lineWidth = w || 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ell(g, x, y, rx, ry, rot, fill, w) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (w !== 0) ink(g, w); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // The hen is drawn like the Zwierzątko pets and the cow (farma-krowa.js): one thick ink silhouette (body + neck +
  // head) under the fills, legs = an ink stroke under a colour stroke with the far leg darker, the pets' eye with a
  // highlight and a blush. When she pecks, the body tips forward and the head swings down along an arc.
  var HEN_LEG = '#f2a01d', HEN_LEG_FAR = '#d3831a', HEN_COMB = '#e2533f', HEN_BEAK = '#f5b335', HEN_HR = 10.5;
  // the body: a plump drop, round breast in front, the back rising a little towards the tail
  function henBody(g) {
    g.moveTo(6, -41); g.bezierCurveTo(16, -41, 23, -35, 22, -26); g.bezierCurveTo(21, -14, 11, -9, 0, -9);
    g.bezierCurveTo(-13, -9, -22, -14, -24, -23); g.bezierCurveTo(-26, -32, -24, -39, -18, -41); g.bezierCurveTo(-10, -43.5, -2, -41.5, 6, -41); g.closePath();
  }
  function henHead(g) { g.moveTo(HEN_HR, 0); g.arc(0, 0, HEN_HR, 0, Math.PI * 2); }
  // where the head is (in the body's frame): pk 0 = up, 1 = beak at the ground
  function henPose(pk) {
    var e = pk * pk * (3 - 2 * pk);
    return { tilt: 0.22 * e, hx: 13 + 12 * e + Math.sin(Math.PI * e) * 3, hy: -45 + 23.5 * e, rot: 1.0 * e };
  }
  // the neck from the shoulders to the head: the back line leaves the back smoothly, the throat runs into the breast
  function henNeck(g, P, hx) {
    var nx = 6, ny = -34, dx = hx - nx, dy = P.hy - ny, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, px = -uy, py = ux, r = HEN_HR * 0.78;
    var bx = hx - px * r, by = P.hy - py * r;
    g.moveTo(-4, -41.6); g.bezierCurveTo(2, -42, bx - ux * 5, by - uy * 5, bx, by);
    g.lineTo(hx + px * r, P.hy + py * r);
    g.quadraticCurveTo((nx + hx) / 2 + px * 7, (ny + P.hy) / 2 + py * 7, 20, -29);
    g.lineTo(4, -30); g.closePath();
  }
  // a pet-style leg from the body down to the foot (fx, 0), with three toes fanned forward
  function henLeg(g, x0, fx, col) {
    var TOES = [[-0.42, 5], [0.02, 6], [0.46, 5]];
    function leg() { g.beginPath(); g.moveTo(x0, -13); g.quadraticCurveTo((x0 + fx) / 2 - 0.8, -6, fx, -1); }
    function toes() { g.beginPath(); TOES.forEach(function (T) { g.moveTo(fx, -1); g.lineTo(fx + Math.cos(T[0]) * T[1], -1 + Math.sin(T[0]) * T[1]); }); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    leg(); g.lineWidth = 6.2; g.strokeStyle = INK; g.stroke();
    toes(); g.lineWidth = 5.2; g.stroke();
    leg(); g.lineWidth = 3.2; g.strokeStyle = col; g.stroke();
    toes(); g.lineWidth = 2.2; g.stroke();
  }
  // o: { c: colour index, peck 0..1, step (leg phase), blink, sit, happy }
  function drawHen(g, o) {
    o = o || {};
    var C = HEN_COLS[o.c | 0] || HEN_COLS[0], st = o.step || 0, P = henPose(clamp(o.peck || 0, 0, 1)), sit = !!o.sit;
    var sw = Math.sin(st) * 3.5, bob = sit ? 0 : -Math.abs(Math.cos(st)) * 1.2, hx = P.hx + (sit ? 0 : Math.cos(st) * 1.2);
    function HT() { g.translate(hx, P.hy); g.rotate(P.rot); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    // legs: the far one darker, both under the body
    if (!sit) { henLeg(g, -8, -8 - sw, HEN_LEG_FAR); henLeg(g, 1, 1 + sw, HEN_LEG); }
    g.save();
    // sitting (on the nest): the body sinks down to the ground; pecking: it tips forward around the hips
    g.translate(0, (sit ? 9 : 0) + bob);
    g.translate(0, -12); g.rotate(P.tilt); g.translate(0, 12);
    // a soft tail fan rising behind the rump: three round feathers, the front one in the body colour
    [[-0.12, 21, C.t], [-0.62, 21, C.w], [-1.12, 18, C.b]].forEach(function (f) {
      var L = f[1];
      g.save(); g.translate(-18, -34); g.rotate(f[0]);
      g.beginPath(); g.moveTo(-5, 3); g.bezierCurveTo(-9.5, -L * 0.45, -5.5, -L, 0, -L); g.bezierCurveTo(5.5, -L, 9.5, -L * 0.45, 5, 3); g.closePath();
      g.fillStyle = f[2]; g.fill(); ink(g, 2.2);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.8, -L * 0.5, 0, -L * 0.75); g.lineWidth = 1.3; g.strokeStyle = 'rgba(29,47,111,.3)'; g.stroke();
      g.restore();
    });
    // the comb behind the head (the head covers its base)
    g.save(); HT();
    g.beginPath(); g.arc(-5.5, -8.5, 4, 0, Math.PI * 2); g.moveTo(4.8, -12); g.arc(0, -12, 4.8, 0, Math.PI * 2); g.moveTo(9.6, -9.5); g.arc(5.6, -9.5, 4, 0, Math.PI * 2);
    g.fillStyle = HEN_COMB; g.fill(); ink(g, 2);
    g.restore();
    // one silhouette: stroke the union of body + neck + head thick, then fill the parts
    g.beginPath(); henBody(g); henNeck(g, P, hx); g.save(); HT(); henHead(g); g.restore();
    g.lineWidth = 4.2; g.strokeStyle = INK; g.stroke();
    g.beginPath(); henBody(g); g.fillStyle = C.b; g.fill();
    g.beginPath(); henNeck(g, P, hx); g.fill();
    // a soft shade under the belly and the speckles, clipped to the body
    g.save(); g.beginPath(); henBody(g); g.clip();
    g.beginPath(); g.ellipse(-1, -9, 26, 7.5, -0.08, 0, Math.PI * 2); g.fillStyle = C.sh; g.fill();
    if (C.dots) {
      g.fillStyle = 'rgba(255,255,255,.8)';
      [[-17, -34], [-9, -38], [-21, -25], [-12, -14], [3, -13], [13, -18], [16, -27], [8, -36], [-4, -33]].forEach(function (d) { g.beginPath(); g.ellipse(d[0], d[1], 1.7, 1.3, 0.4, 0, Math.PI * 2); g.fill(); });
    }
    g.restore();
    // the wing: a rounded leaf with a scalloped edge and a few feather lines; it lifts when she is happy
    g.save(); g.translate(8, -30); g.rotate(o.happy ? 0.38 : 0); g.translate(-8, 30);
    g.beginPath(); g.moveTo(9, -31); g.bezierCurveTo(3, -36.5, -12, -35.5, -18, -28);
    g.quadraticCurveTo(-20, -21.5, -15, -21); g.quadraticCurveTo(-12.5, -17, -8, -18); g.quadraticCurveTo(-4.5, -15, -0.5, -17); g.quadraticCurveTo(5, -17.5, 8.5, -21.5);
    g.bezierCurveTo(12, -25, 12, -29, 9, -31); g.closePath();
    g.fillStyle = C.w; g.fill(); ink(g, 2.2);
    g.beginPath(); g.moveTo(-12, -24.5); g.quadraticCurveTo(-4, -23, 4, -25); g.moveTo(-7, -30); g.quadraticCurveTo(0, -29.5, 6, -29);
    g.lineWidth = 1.4; g.strokeStyle = 'rgba(29,47,111,.4)'; g.stroke();
    g.restore();
    // the head
    g.save(); HT();
    g.beginPath(); henHead(g); g.fillStyle = C.b; g.fill();
    if (C.dots) { g.fillStyle = 'rgba(255,255,255,.8)'; [[-6, -2], [-3.5, 5.5]].forEach(function (d) { g.beginPath(); g.ellipse(d[0], d[1], 1.5, 1.1, 0.4, 0, Math.PI * 2); g.fill(); }); }
    // the wattle under the beak, then the beak
    g.beginPath(); g.moveTo(7.6, 3.2); g.bezierCurveTo(6.2, 8, 8, 11, 10, 10.6); g.bezierCurveTo(12, 10.2, 12, 6.2, 11, 3.2); g.closePath();
    g.fillStyle = HEN_COMB; g.fill(); ink(g, 1.8);
    g.beginPath(); g.moveTo(9, -3.6); g.quadraticCurveTo(13.5, -3.6, 17, 0.4); g.quadraticCurveTo(13.5, 3.4, 9.3, 3.4); g.quadraticCurveTo(10.6, 0, 9, -3.6); g.closePath();
    g.fillStyle = HEN_BEAK; g.fill(); ink(g, 1.8);
    g.beginPath(); g.moveTo(10.8, 0.6); g.lineTo(14.4, 0.8); g.lineWidth = 1.1; g.strokeStyle = 'rgba(29,47,111,.55)'; g.stroke();
    // blush, the pets' eye with a highlight (happy: smiling closed eyes)
    g.beginPath(); g.arc(1.5, 4, 2.6, 0, Math.PI * 2); g.fillStyle = 'rgba(255,120,140,' + (o.happy ? 0.6 : 0.38) + ')'; g.fill();
    var ex = 3.4, ey = -2.4, er = 3;
    if (o.happy && !o.blink) { g.beginPath(); g.moveTo(ex - er * 0.95, ey + er * 0.35); g.quadraticCurveTo(ex, ey - er * 1.25, ex + er * 0.95, ey + er * 0.35); ink(g, 2); }
    else if (o.blink) { g.beginPath(); g.moveTo(ex - er * 0.95, ey); g.quadraticCurveTo(ex, ey + er * 0.6, ex + er * 0.95, ey); ink(g, 2); }
    else {
      g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
      g.beginPath(); g.arc(ex + er * 0.3, ey - er * 0.35, er * 0.36, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      g.beginPath(); g.arc(ex - er * 0.32, ey + er * 0.35, er * 0.15, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.restore();
  }
  function drawEgg(g, x, y, s, gold) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.beginPath(); g.moveTo(0, -9); g.bezierCurveTo(6, -9, 7, 0, 6.5, 2.5); g.bezierCurveTo(6, 7, 3, 8, 0, 8); g.bezierCurveTo(-3, 8, -6, 7, -6.5, 2.5); g.bezierCurveTo(-7, 0, -6, -9, 0, -9); g.closePath();
    g.fillStyle = gold ? '#f7d86a' : '#fff3dc'; g.fill(); ink(g, 2);
    g.beginPath(); g.ellipse(-2.4, -3, 1.4, 2.6, 0.3, 0, 7); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
    g.restore();
  }
  // a straw nest (centre of its rim at 0,0, ~56 wide) with n eggs
  function drawNest(g, n, t, empty) {
    ell(g, 0, 2, 27, 11, 0, empty ? '#efe2bd' : '#e3bd5f', 2.5);
    g.strokeStyle = empty ? 'rgba(160,120,40,.35)' : '#b98a2c'; g.lineWidth = 1.5;
    for (var i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 7 - 4, -2 + Math.abs(i)); g.quadraticCurveTo(i * 7, 3, i * 7 + 5, 6 - Math.abs(i) * 0.6); g.stroke(); }
    for (var e = 0; e < n; e++) drawEgg(g, (e - (n - 1) / 2) * 13, -4 - (e % 2) * 1.5, 1.05, false);
    g.beginPath(); g.ellipse(0, 6, 25, 6, 0, 0, Math.PI); g.fillStyle = empty ? '#e6d3a0' : '#d7a744'; g.fill(); ink(g, 2);
    for (var j = -3; j <= 3; j++) { g.beginPath(); g.moveTo(j * 7, 7); g.lineTo(j * 7 + 4, 11); g.strokeStyle = 'rgba(120,80,20,.5)'; g.lineWidth = 1.2; g.stroke(); }
  }
  // the coop: base centre at 0,0, ~200 wide, ~190 tall
  function drawCoop(g, t) {
    // stilts
    [-78, 78].forEach(function (x) { rr(g, x - 6, -40, 12, 40, 3); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2); });
    // walls
    rr(g, -92, -150, 184, 112, 6); g.fillStyle = '#e2533f'; g.fill(); ink(g);
    g.strokeStyle = 'rgba(120,20,10,.35)'; g.lineWidth = 2;
    for (var x = -70; x < 92; x += 22) { g.beginPath(); g.moveTo(x, -146); g.lineTo(x, -42); g.stroke(); }
    // white corner trim
    [-92, 84].forEach(function (x) { rr(g, x, -150, 8, 112, 3); g.fillStyle = '#fff8ea'; g.fill(); ink(g, 2); });
    // roof
    g.beginPath(); g.moveTo(-108, -146); g.lineTo(0, -196); g.lineTo(108, -146); g.lineTo(100, -138); g.lineTo(0, -184); g.lineTo(-100, -138); g.closePath();
    g.fillStyle = '#7a4f28'; g.fill(); ink(g);
    g.beginPath(); g.moveTo(-100, -138); g.lineTo(0, -184); g.lineTo(100, -138); g.closePath(); g.fillStyle = '#9c6838'; g.fill(); ink(g, 2);
    g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 1.6;
    for (var i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-100 + i * 18, -138 - i * 8.4); g.lineTo(100 - i * 18, -138 - i * 8.4); g.stroke(); }
    // round window with a little hen face looking out
    ell(g, 0, -158, 13, 13, 0, '#bfe1f7', 2.5);
    g.beginPath(); g.arc(2, -155, 6, 0, 7); g.fillStyle = '#fff8ea'; g.fill();
    g.beginPath(); g.arc(4, -157, 1.4, 0, 7); g.fillStyle = INK; g.fill();
    g.beginPath(); g.moveTo(7, -155); g.lineTo(11, -154); g.lineTo(7, -152.5); g.closePath(); g.fillStyle = '#f2b51d'; g.fill();
    g.beginPath(); g.arc(1, -162, 2.4, 0, 7); g.fillStyle = '#e2533f'; g.fill();
    // door with an arch, open, and a ramp
    g.beginPath(); g.moveTo(-28, -42); g.lineTo(-28, -96); g.quadraticCurveTo(0, -122, 28, -96); g.lineTo(28, -42); g.closePath();
    g.fillStyle = '#4a2f1a'; g.fill(); ink(g);
    g.beginPath(); g.moveTo(-24, -40); g.lineTo(24, -40); g.lineTo(44, 0); g.lineTo(-4, 0); g.closePath(); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 2);
    g.strokeStyle = '#8a5a33'; g.lineWidth = 2; [0.3, 0.55, 0.8].forEach(function (f) { g.beginPath(); g.moveTo(-24 + 20 * f, -40 + 40 * f); g.lineTo(24 + 20 * f, -40 + 40 * f); g.stroke(); });
    // side windows
    [-60, 60].forEach(function (x) { rr(g, x - 14, -122, 28, 24, 4); g.fillStyle = '#ffe9a8'; g.fill(); ink(g, 2); g.beginPath(); g.moveTo(x, -122); g.lineTo(x, -98); g.moveTo(x - 14, -110); g.lineTo(x + 14, -110); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); });
    if (SE === 'zima' && PO()) {
      // snow on the roof and the window sills, little icicles under the eaves
      g.fillStyle = '#eaf4fc'; g.strokeStyle = INK; g.lineWidth = 1.4;
      [-101, -92, 92, 101].forEach(function (x, i) { var y = -137 - (101 - Math.abs(x)) * 0.46, l = 8 + (i % 2) * 4; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x, y + l); g.lineTo(x + 3, y); g.closePath(); g.fill(); g.stroke(); });
      PO().snowSlope(g, -110, -146, 0, -197, 9, 2.2); PO().snowSlope(g, 0, -197, 110, -146, 9, 2.2);
      [-60, 60].forEach(function (x) { PO().snowCap(g, x - 16, x + 16, -98, 4, 1.6); });
      PO().snowCap(g, -8, 8, -145, 3, 1.4);
    }
  }
  function drawTrough(g, n, cap) {
    [-38, 38].forEach(function (x) { g.beginPath(); g.moveTo(x - 4, -10); g.lineTo(x - 7, 0); g.moveTo(x + 4, -10); g.lineTo(x + 7, 0); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#8a5a33'; g.stroke(); });
    g.beginPath(); g.moveTo(-50, -34); g.lineTo(50, -34); g.lineTo(42, -8); g.lineTo(-42, -8); g.closePath(); g.fillStyle = '#b97a3e'; g.fill(); ink(g);
    if (n > 0) {
      var f = n / cap, top = -30 + 16 * (1 - f);
      g.save(); g.beginPath(); g.moveTo(-46, -31); g.lineTo(46, -31); g.lineTo(42, -11); g.lineTo(-42, -11); g.closePath(); g.clip();
      g.fillStyle = '#f2c94c'; g.fillRect(-50, top, 100, 30);
      g.fillStyle = '#d9a21f'; for (var i = 0; i < 18; i++) { g.beginPath(); g.ellipse(-40 + i * 4.7, top + 1 + (i % 3), 1.8, 1.2, 0.5, 0, 7); g.fill(); }
      g.restore();
    }
    g.beginPath(); g.moveTo(-50, -34); g.lineTo(50, -34); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-46, -20); g.lineTo(46, -20); g.stroke();
  }
  function drawSack(g) {
    g.beginPath(); g.moveTo(-22, -6); g.quadraticCurveTo(-28, -40, -12, -52); g.lineTo(12, -52); g.quadraticCurveTo(28, -40, 22, -6); g.quadraticCurveTo(0, 2, -22, -6); g.closePath();
    g.fillStyle = '#d8b47a'; g.fill(); ink(g);
    g.beginPath(); g.moveTo(-12, -52); g.quadraticCurveTo(-16, -62, -6, -60); g.lineTo(6, -60); g.quadraticCurveTo(16, -62, 12, -52); g.fillStyle = '#c99a5c'; g.fill(); ink(g, 2);
    g.beginPath(); g.moveTo(-13, -50); g.quadraticCurveTo(0, -46, 13, -50); g.lineWidth = 3; g.strokeStyle = '#8a5a33'; g.stroke();
    wheatEar(g, 0, -12, 0.9);
  }
  function wheatEar(g, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.beginPath(); g.moveTo(0, 8); g.lineTo(0, -22); g.lineWidth = 2; g.strokeStyle = '#a7791f'; g.stroke();
    for (var i = 0; i < 4; i++) { [-1, 1].forEach(function (sd) { g.beginPath(); g.ellipse(sd * 3.2, -4 - i * 5, 2.6, 4, sd * 0.5, 0, 7); g.fillStyle = '#f2c94c'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#a7791f'; g.stroke(); }); }
    g.beginPath(); g.ellipse(0, -24, 2.4, 4, 0, 0, 7); g.fillStyle = '#f2c94c'; g.fill(); g.stroke();
    g.restore();
  }
  function hayBale(g) {
    rr(g, -34, -30, 68, 30, 8); g.fillStyle = '#efcf6b'; g.fill(); ink(g);
    g.strokeStyle = '#c99a3a'; g.lineWidth = 1.6; for (var i = -26; i < 30; i += 9) { g.beginPath(); g.moveTo(i, -26); g.lineTo(i + 4, -4); g.stroke(); }
    [-14, 14].forEach(function (x) { g.beginPath(); g.moveTo(x, -30); g.lineTo(x, 0); g.lineWidth = 3; g.strokeStyle = '#a3512f'; g.stroke(); });
    if (SE === 'zima' && PO()) PO().snowCap(g, -32, 32, -30, 6, 2);
  }
  // ---------- farm props (also used by games/farma-krowa.js); base centre at 0,0, units like the hen ----------
  // a stone well with a little roof, ~80 wide, ~130 tall
  function drawWell(g) {
    rr(g, -36, -42, 72, 42, 8); g.fillStyle = '#b8bccb'; g.fill(); ink(g);
    g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = 1.6;
    [[-28, -32, 16], [-10, -32, 18], [10, -32, 16], [-20, -18, 18], [0, -18, 16], [18, -18, 14], [-30, -18, 8]].forEach(function (s) { rr(g, s[0], s[1], s[2], 11, 4); g.stroke(); });
    ell(g, 0, -42, 36, 8, 0, '#9aa0b4', 2.5);
    ell(g, 0, -42, 28, 5, 0, '#3a4466', 0);
    [-30, 30].forEach(function (x) { rr(g, x - 4, -114, 8, 74, 2); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2); });
    g.beginPath(); g.moveTo(-30, -88); g.lineTo(30, -88); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#c98b4f'; g.stroke();
    g.beginPath(); g.moveTo(30, -88); g.lineTo(40, -88); g.lineTo(40, -78); ink(g, 2.5);
    g.beginPath(); g.moveTo(0, -88); g.lineTo(0, -66); ink(g, 1.5);
    rr(g, -8, -66, 16, 13, 3); g.fillStyle = '#9aa4b8'; g.fill(); ink(g, 2);
    g.beginPath(); g.moveTo(-46, -104); g.lineTo(0, -132); g.lineTo(46, -104); g.lineTo(40, -98); g.lineTo(0, -122); g.lineTo(-40, -98); g.closePath();
    g.fillStyle = '#cf412d'; g.fill(); ink(g);
    if (SE === 'zima' && PO()) { PO().snowSlope(g, -47, -104, 0, -133, 7, 2); PO().snowSlope(g, 0, -133, 47, -104, 7, 2); }
  }
  // a hay cart, ~130 wide, ~84 tall
  function drawCart(g) {
    g.beginPath(); g.moveTo(40, -40); g.lineTo(70, -14); g.moveTo(62, -20); g.lineTo(64, 0); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#8a5a33'; g.stroke();
    g.beginPath(); g.moveTo(-54, -58); g.bezierCurveTo(-56, -90, 40, -94, 42, -58); g.closePath(); g.fillStyle = '#efcf6b'; g.fill(); ink(g);
    g.strokeStyle = '#c99a3a'; g.lineWidth = 1.6; for (var i = -44; i < 36; i += 9) { g.beginPath(); g.moveTo(i, -60); g.quadraticCurveTo(i + 3, -72, i + 6, -80 + Math.abs(i) * 0.15); g.stroke(); }
    rr(g, -56, -60, 100, 26, 4); g.fillStyle = '#c98b4f'; g.fill(); ink(g);
    g.strokeStyle = 'rgba(60,30,10,.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-52, -47); g.lineTo(40, -47); g.stroke();
    [-38, 26].forEach(function (x) { g.beginPath(); g.moveTo(x, -58); g.lineTo(x, -36); g.stroke(); });
    ell(g, -12, -24, 23, 23, 0, '#8a5a33', 3);
    ell(g, -12, -24, 16, 16, 0, '#e9b97a', 2);
    g.strokeStyle = '#8a5a33'; g.lineWidth = 3; for (var a = 0; a < 6; a++) { var an = a * Math.PI / 3; g.beginPath(); g.moveTo(-12, -24); g.lineTo(-12 + Math.cos(an) * 16, -24 + Math.sin(an) * 16); g.stroke(); }
    ell(g, -12, -24, 4, 4, 0, '#5e3b22', 2);
    if (SE === 'zima' && PO()) PO().snowCap(g, -48, 36, -84, 8, 2);
  }
  // a small red tractor facing right, ~140 wide, ~112 tall
  function drawTractor(g) {
    function wheel(x, y, r) {
      ell(g, x, y, r, r, 0, '#3b3f58', 3);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96); g.stroke(); }
      ell(g, x, y, r * 0.5, r * 0.5, 0, '#f2c94c', 2.5); ell(g, x, y, r * 0.16, r * 0.16, 0, '#8a5a33', 2);
    }
    rr(g, -10, -66, 66, 32, 7); g.fillStyle = '#e2533f'; g.fill(); ink(g);
    g.strokeStyle = 'rgba(120,20,10,.4)'; g.lineWidth = 2; [12, 22, 32].forEach(function (x) { g.beginPath(); g.moveTo(x, -60); g.lineTo(x, -40); g.stroke(); });
    ell(g, 54, -52, 5, 6, 0, '#ffe27a', 2);
    rr(g, 32, -92, 7, 28, 3); g.fillStyle = '#8e9bb8'; g.fill(); ink(g, 2);
    rr(g, -58, -104, 54, 64, 6); g.fillStyle = '#e2533f'; g.fill(); ink(g);
    rr(g, -50, -96, 38, 30, 4); g.fillStyle = '#bfe1f7'; g.fill(); ink(g, 2);
    g.beginPath(); g.moveTo(-44, -90); g.lineTo(-34, -74); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    rr(g, -64, -112, 66, 10, 4); g.fillStyle = '#fff8ea'; g.fill(); ink(g, 2.5);
    g.beginPath(); g.arc(-30, -34, 38, Math.PI * 1.05, Math.PI * 1.95); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#2a8a56'; g.stroke();
    wheel(-30, -34, 34); wheel(42, -18, 18);
    if (SE === 'zima' && PO()) { PO().snowCap(g, -62, 0, -112, 6, 2); PO().snowCap(g, -8, 54, -66, 5, 2); }
  }
  function hayBales(g) { hayBale(g); g.save(); g.translate(14, -30); g.scale(0.7, 0.7); hayBale(g); g.restore(); }
  // a clump of flowers (n: 0.. picks the colours)
  var FL_COL = ['#f47fb0', '#ffd84a', '#ffffff', '#9a72d8', '#e2533f', '#8fc3ff'];
  function drawFlowers(g, n) {
    [[-10, -16, 0], [0, -24, 1], [10, -14, 2], [-3, -10, 3]].forEach(function (f, i) {
      g.beginPath(); g.moveTo(f[0] * 0.4, 0); g.quadraticCurveTo(f[0] * 0.6, f[1] * 0.5, f[0], f[1]); g.lineWidth = 2; g.strokeStyle = '#3f9a45'; g.stroke();
      var c = FL_COL[(n + f[2] + i) % FL_COL.length];
      for (var p = 0; p < 5; p++) { var a = p * Math.PI * 0.4; g.beginPath(); g.arc(f[0] + Math.cos(a) * 3.6, f[1] + Math.sin(a) * 3.6, 3, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 1.1; g.strokeStyle = INK; g.stroke(); }
      g.beginPath(); g.arc(f[0], f[1], 2, 0, 7); g.fillStyle = '#f2b51d'; g.fill();
    });
    [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(s * 7, -4, 7, 3, s * -0.5, 0, 7); g.fillStyle = '#5cbc4b'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#2f7a34'; g.stroke(); });
  }
  // a small butterfly at x,y (s: scale, t: time for the wings)
  var BF_COL = ['#f6a5c0', '#ffd84a', '#8fc3ff', '#f08a24'];
  function drawButterfly(g, x, y, s, t, c) {
    var o = 0.35 + 0.65 * Math.abs(Math.sin(t * 9)), col = BF_COL[c % BF_COL.length];
    g.save(); g.translate(x, y); g.scale(s, s);
    [-1, 1].forEach(function (sd) {
      g.save(); g.scale(sd * o, 1);
      ell(g, 6, -4, 7, 6, -0.4, col, 1.6); ell(g, 5, 5, 5, 4, 0.4, col, 1.6);
      g.restore();
    });
    ell(g, 0, 0, 1.8, 7, 0, INK, 0);
    g.beginPath(); g.moveTo(0, -6); g.lineTo(-3, -11); g.moveTo(0, -6); g.lineTo(3, -11); ink(g, 1.2);
    g.restore();
  }
  // butterflies over a scene: 1 on a phone, up to 4 on a wide screen (still with reduced motion)
  function butterflies(g, W, sky, H, kk, t, reduced, se) {
    if (se === 'zima' || se === 'jesien') return;   // no butterflies in autumn and winter
    var n = W > 1800 ? 4 : W > 1100 ? 3 : W > 600 ? 2 : 1;
    for (var i = 0; i < n; i++) {
      var tt = reduced ? 2 + i * 3 : t, fx = (i + 0.5) / n;
      var x = W * fx + Math.sin(tt * 0.31 + i * 2.1) * W * 0.12 / n * 2, y = sky + (H - sky) * (0.18 + 0.12 * (i % 2)) + Math.sin(tt * 0.83 + i) * 26 * kk;
      drawButterfly(g, x, y, kk * 1.1, reduced ? 0.1 : tt + i, i);
    }
  }
  // the props spread along a back line (y) of a scene, skipping the busy spans [[x0, x1], ...]; seq: prop kinds
  var PROP = { well: [84, drawWell], cart: [134, drawCart], tractor: [140, drawTractor], bales: [84, hayBales] };
  function propsRow(b, seq, y, kk, x0, x1, busy) {
    var x = x0, gap = 44 * kk, out = [];
    for (var i = 0; i < seq.length; i++) {
      var P = PROP[seq[i]], w = P[0] * kk;
      for (var guard = 0; guard < 8; guard++) {
        var hit = busy.filter(function (s) { return x < s[1] && x + w > s[0]; })[0];
        if (!hit) break;
        x = hit[1] + gap * 0.5;
      }
      if (x + w > x1) continue;   // too wide for what is left: try the next (maybe smaller) one
      b.save(); b.translate(x + w / 2, y); b.scale(kk, kk); P[1](b); b.restore();
      out.push([x, x + w]);
      x += w + gap;
    }
    return out;
  }
  // flowers along the bottom edge, every ~110 units, outside the busy spans
  // se: the season (snow mounds in winter, pumpkins and leaves in autumn, tulips in spring)
  function flowerRow(b, y, kk, W, busy, seed, se) {
    var P = PO();
    for (var x = 30 * kk, i = seed || 0; x < W - 20 * kk; x += 110 * kk, i++) {
      if (busy.some(function (s) { return x > s[0] && x < s[1]; })) continue;
      b.save(); var s = 0.8 + ((i * 13) % 5) * 0.08; b.translate(x + ((i * 37) % 30) * kk, y - ((i * 7) % 3) * 4 * kk); b.scale(kk * s, kk * s);
      if (!(se && P && P.groundBit(b, se, i))) drawFlowers(b, i);
      b.restore();
    }
  }

  // a canvas picture (dataURL) of a hen / an egg / the coop, for the shop and the board
  var picCache = {};
  function pic(key, size, fn) {
    var k = key + ':' + size;
    if (picCache[k]) return picCache[k];
    var d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = Math.round(size * d); c.height = Math.round(size * d);
    var g = c.getContext('2d'); g.scale(d, d); fn(g, size);
    return (picCache[k] = c.toDataURL());
  }
  function henPic(ci, size) { return pic('hen' + ci, size, function (g, s) { g.translate(s * 0.5, s * 0.86); g.scale(s / 76, s / 76); drawHen(g, { c: ci }); }); }
  function eggPic(size) { return pic('egg', size, function (g, s) { g.translate(s / 2, s * 0.55); var k = s / 30; drawEgg(g, -5 * k, 2 * k, k * 0.8); drawEgg(g, 6 * k, 3 * k, k * 0.75); drawEgg(g, 0, -2 * k, k * 0.95); }); }
  function coopPic(size) { return pic('coop', size, function (g, s) { g.translate(s / 2, s * 0.94); g.scale(s / 230, s / 230); drawCoop(g, 0); }); }
  function grainPic(size) { return pic('grain', size, function (g, s) { g.translate(s / 2, s * 0.9); g.scale(s / 72, s / 72); drawSack(g); }); }

  // ---------- the farmyard scene ----------
  // env: { st, g, W(), H(), skyH(), reduced, sfx(n), toast(t), save(), update(), particles, labels, fly(img, x, y),
  //        openShop(tab), goZone(z), stat(k, n, mode), sticker(id), now() }
  function scene(env) {
    var L = null, pets = {}, last = 0, sparkleT = 0;
    function k() { return L ? L.k : 1; }
    function layout() {
      var W = env.W(), H = env.H(), sky = env.skyH();
      var portrait = W < H * 0.9, kk = clamp(Math.min(W / 430, (H - sky) / 400), 0.62, 2.3);
      var coopX = portrait ? W * 0.5 : Math.max(130 * kk, W * 0.3), coopY = sky + 168 * kk;
      var nestY = coopY + 44 * kk, troughX = portrait ? W * 0.32 : Math.min(W - 140 * kk, W * 0.7), troughY = portrait ? H - 26 * kk : coopY + 30 * kk;
      var sackX = troughX + (portrait ? 92 : 96) * kk, sackY = troughY;
      L = { W: W, H: H, sky: sky, k: kk, portrait: portrait, coopX: coopX, coopY: coopY, nestY: nestY, troughX: troughX, troughY: troughY, sackX: sackX, sackY: sackY,
        yard: { x0: 30 * kk, x1: W - 30 * kk, y0: nestY + 38 * kk, y1: H - 12 * kk } };
      if (L.yard.y1 - L.yard.y0 < 60 * kk) L.yard.y0 = L.yard.y1 - 60 * kk;
      L.nests = nestSpots();
      // Farma 5: the Christmas tree / Easter basket and the Targ stall on the coop's line (games/farma-pory.js)
      L.ex = env.yardExtras ? env.yardExtras(L) : [];
    }
    function nestSpots() {
      var cap = coopCap(env.st), out = [], per = Math.min(cap, L.portrait ? 3 : 6), rows = Math.ceil(cap / per), sp = 62 * L.k;
      for (var i = 0; i < cap; i++) {
        var r = Math.floor(i / per), c = i % per, inRow = Math.min(per, cap - r * per);
        out.push({ x: L.coopX + (c - (inRow - 1) / 2) * sp, y: L.nestY + r * 34 * L.k });
      }
      if (rows > 1) L.yard.y0 = Math.max(L.yard.y0, L.nestY + rows * 34 * L.k + 20 * L.k);
      return out;
    }
    // background: a sandy yard over the grass, a few hay bales and flowers (deterministic, scaled with the width)
    function bg(b, W, H, sky) {
      if (!L) layout();
      var kk = L.k;
      SE = env.season ? env.season() : '';
      b.fillStyle = { zima: '#f1f6fc', jesien: '#e6cf98', wiosna: '#ecdcac' }[SE] || '#ead7a6';
      b.beginPath(); b.moveTo(0, sky + 60 * kk);
      for (var x = 0; x <= W + 40; x += 40) b.lineTo(x, sky + 50 * kk + Math.sin(x / 90) * 10 * kk);
      b.lineTo(W, H); b.lineTo(0, H); b.closePath(); b.fill();
      b.strokeStyle = SE === 'zima' ? 'rgba(120,150,190,.3)' : 'rgba(160,120,60,.25)'; b.lineWidth = 2;
      var seed = 11; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      for (var i = 0; i < W * H / 4200; i++) { var px = rnd() * W, py = sky + 70 * kk + rnd() * (H - sky - 70 * kk); b.beginPath(); b.moveTo(px - 3, py); b.lineTo(px + 3, py); b.stroke(); }
      b.fillStyle = SE === 'zima' ? 'rgba(150,180,215,.35)' : 'rgba(160,120,60,.35)'; for (i = 0; i < W / 20; i++) { b.beginPath(); b.arc(rnd() * W, sky + 70 * kk + rnd() * (H - sky - 70 * kk), 1.6 + rnd() * 1.5, 0, 7); b.fill(); }
      // props along the back of the yard (behind the walking hens): hay bales, a well, a cart, a tractor, spread over
      // the whole width so a wide screen is not empty; flowers along the bottom edge
      var pk = kk * (L.portrait ? 0.68 : 0.9), coopW = 122 * kk;
      var busy = [[L.coopX - coopW, L.coopX + coopW]].concat(L.ex.map(function (e) { return [e.x - e.w / 2 - 10 * kk, e.x + e.w / 2 + 10 * kk]; }));
      propsRow(b, ['bales', 'well', 'cart', 'tractor', 'bales', 'cart'], sky + (L.portrait ? 112 : 104) * kk, pk, 10 * kk, W - 10 * kk, busy);
      var low = L.portrait ? [[L.troughX - 70 * kk, L.sackX + 40 * kk]] : [];
      flowerRow(b, H - 4 * kk, kk * 0.9, W, low, 0, SE);
      if (!L.portrait && W > 900) {
        // a few more clumps in the yard itself, away from the trough and the nests
        var seed2 = 5; function r2() { seed2 = (seed2 * 9301 + 49297) % 233280; return seed2 / 233280; }
        for (var f = 0; f < W / 260; f++) {
          var fx = 40 * kk + r2() * (W - 80 * kk), fy = L.yard.y0 + 30 * kk + r2() * Math.max(10, L.yard.y1 - L.yard.y0 - 60 * kk);
          if (Math.abs(fx - L.troughX) < 130 * kk && Math.abs(fy - L.troughY) < 70 * kk || Math.abs(fx - L.coopX) < 200 * kk && fy < L.nestY + 60 * kk) continue;
          b.save(); b.translate(fx, fy); b.scale(kk * 0.8, kk * 0.8); if (!(SE && PO() && PO().groundBit(b, SE, f + 2))) drawFlowers(b, f + 2); b.restore();
        }
      }
      SE = '';
    }
    function petOf(h) {
      var p = pets[h.id];
      if (!p) {
        var Y = L.yard;
        p = pets[h.id] = { x: Y.x0 + Math.random() * (Y.x1 - Y.x0), y: Y.y0 + Math.random() * (Y.y1 - Y.y0), tx: 0, ty: 0, face: Math.random() < 0.5 ? 1 : -1, mode: 'idle', tm: Math.random() * 2, peck: 0, step: 0, hop: -1, blink: 0, happy: 0 };
      }
      return p;
    }
    function step(dt) {
      var F = env.st.farm, Y = L.yard, troughN = n2(F.trough);
      F.hens.forEach(function (h, i) {
        var p = petOf(h);
        p.x = clamp(p.x, Y.x0, Y.x1); p.y = clamp(p.y, Y.y0, Y.y1);
        p.tm -= dt; p.happy = Math.max(0, p.happy - dt);
        if (p.hop >= 0) { p.hop += dt * 2.6; if (p.hop >= 1) p.hop = -1; }
        p.blink = (Math.sin(env.now() / 900 + i * 7) > 0.985) ? 1 : 0;
        if (env.reduced) { p.peck = 0; return; }
        if (p.mode === 'walk') {
          var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), sp = 46 * L.k;
          if (d < 4) { p.mode = p.eat ? 'eat' : 'peck'; p.tm = 1.5 + Math.random() * 2.5; }
          else { p.x += dx / d * sp * dt; p.y += dy / d * sp * dt; p.step += dt * 12; if (Math.abs(dx) > 2) p.face = dx > 0 ? 1 : -1; }
          p.peck += (0 - p.peck) * Math.min(1, dt * 10);
        } else if (p.mode === 'peck' || p.mode === 'eat') {
          p.peck = Math.max(0, Math.sin(env.now() / 160 + i)) * (p.mode === 'eat' ? 1 : 0.8);
          if (p.tm <= 0) { p.mode = 'idle'; p.tm = 0.6 + Math.random() * 1.5; p.eat = false; }
        } else {
          p.peck += (0 - p.peck) * Math.min(1, dt * 8);
          if (p.tm <= 0) {
            p.mode = 'walk';
            if (troughN > 0 && Math.random() < 0.35) { p.eat = true; p.tx = L.troughX + (Math.random() - 0.5) * 80 * L.k; p.ty = clamp(L.troughY + 12 * L.k, Y.y0, Y.y1); }
            else { p.eat = false; p.tx = clamp(p.x + (Math.random() - 0.5) * 220 * L.k, Y.x0, Y.x1); p.ty = clamp(p.y + (Math.random() - 0.5) * 120 * L.k, Y.y0, Y.y1); }
          }
        }
      });
    }
    function draw(t, now) {
      if (!L) layout();
      var g = env.g, st = env.st, F = st.farm, kk = L.k;
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      step(dt);
      SE = env.season ? env.season() : '';
      var objs = [];
      objs.push({ y: L.coopY, f: function () { g.save(); g.translate(L.coopX, L.coopY); g.scale(kk, kk); drawCoop(g, t); g.restore(); } });
      L.ex.forEach(function (e) { objs.push({ y: e.y, f: function () { env.drawExtra(e, t); } }); });
      // nests: one per place in the coop; a nest without a hen shows a "+"
      L.nests.forEach(function (n, i) {
        var h = F.hens[i];
        objs.push({ y: n.y, f: function () {
          g.save(); g.translate(n.x, n.y); g.scale(kk, kk);
          var eggs = h ? h.nb + h.nf : 0;
          drawNest(g, eggs, t, !h);
          if (!h) {
            g.beginPath(); g.arc(0, -4, 11, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2.2);
            g.beginPath(); g.moveTo(-5, -4); g.lineTo(5, -4); g.moveTo(0, -9); g.lineTo(0, 1); ink(g, 2.6);
          } else if (eggs) {
            var a = 0.5 + 0.5 * Math.sin(t * 3 + i);
            g.globalAlpha = a; g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(18, -16, 3, 0, 7); g.fill(); g.globalAlpha = 1;
          }
          g.restore();
        } });
      });
      // trough and sack
      objs.push({ y: L.troughY, f: function () {
        g.save(); g.translate(L.troughX, L.troughY); g.scale(kk, kk); drawTrough(g, n2(F.trough), TROUGH_CAP); g.restore();
        badge(L.troughX, L.troughY - 44 * kk, n2(F.trough) + '/' + TROUGH_CAP, n2(F.trough) ? '#2a8a56' : '#cf412d');
        g.save(); g.translate(L.sackX, L.sackY); g.scale(kk, kk); drawSack(g); g.restore();
        badge(L.sackX, L.sackY - 66 * kk, String(n2(F.grain)), '#b07800');
      } });
      F.hens.forEach(function (h) {
        var p = petOf(h);
        objs.push({ y: p.y, f: function () {
          var lift = p.hop >= 0 ? Math.sin(Math.PI * p.hop) * 18 * kk : 0, s = kk * 1.05;
          g.save(); g.translate(p.x, p.y + 4 * kk); g.scale(s, s * 0.35); g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fillStyle = 'rgba(29,47,111,.12)'; g.fill(); g.restore();
          g.save(); g.translate(p.x, p.y - lift); g.scale(s * p.face, s);
          drawHen(g, { c: h.c, peck: p.peck, step: p.step, blink: p.blink, happy: p.happy > 0 });
          g.restore();
          // hungry: a little cloud with grain
          if (!n2(F.trough) && h.nb + h.nf < NEST_CAP) {
            var bx = p.x + 18 * kk * p.face, by = p.y - 84 * kk + Math.sin(t * 2 + h.id) * 2;
            g.beginPath(); g.arc(bx, by, 13 * kk, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
            wheatEar(g, bx, by + 6 * kk, 0.55 * kk);
          }
        } });
      });
      if (env.helper) env.helper(objs);   // the child's helper walks among the hens (games/farma-pomocnik.js)
      objs.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { o.f(); });
      butterflies(g, L.W, L.sky, L.H, kk, t, env.reduced, SE);
      SE = '';
      // a hint when there are hens but no grain at all
      if (F.hens.length && !n2(F.trough) && !n2(F.grain) && !env.reduced && Math.floor(t) % 6 < 3) {
        g.save(); g.translate(L.sackX, L.sackY - 96 * kk + Math.sin(t * 4) * 3); wheatEar(g, 0, 0, kk); g.restore();
      }
    }
    function badge(x, y, text, col) {
      var g = env.g, kk = L.k;
      g.save(); g.font = Math.round(clamp(16 * kk, 14, 30)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(text).width + 16 * Math.max(1, kk * 0.8), h = 24 * Math.max(1, kk * 0.8);
      rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
      g.fillStyle = col; g.fillText(text, x, y + 1); g.restore();
    }
    function tap(x, y) {
      if (!L) layout();
      var st = env.st, F = st.farm, kk = L.k, now = Date.now();
      // hens first (they walk in front of everything)
      for (var i = F.hens.length - 1; i >= 0; i--) {
        var h = F.hens[i], p = petOf(h);
        if (Math.abs(x - p.x) < 34 * kk && y < p.y + 8 * kk && y > p.y - 64 * kk) {
          p.hop = 0; p.happy = 1.5; env.sfx('cluck');
          env.labels.push({ x: p.x, y: p.y - 80 * kk, text: h.name + (h.nb + h.nf ? ' · jajka w gnieździe!' : ''), life: 1.6 });
          for (var j = 0; j < 4; j++) env.particles.push({ x: p.x, y: p.y - 50 * kk, vx: (Math.random() - 0.5) * 80, vy: -90 - Math.random() * 60, life: 0.7, c: '#fff8ea', r: 3 });
          return true;
        }
      }
      for (var e = 0; e < L.ex.length; e++) if (env.tapExtra && env.tapExtra(L.ex[e], x, y)) return true;
      for (var n = 0; n < L.nests.length; n++) {
        var ns = L.nests[n];
        if (Math.abs(x - ns.x) < 30 * kk && Math.abs(y - ns.y) < 22 * kk) {
          var hh = F.hens[n];
          if (!hh) { env.openShop('kury'); return true; }
          var got = nestCollect(st, hh, now);
          if (!got) { env.toast(hh.name + ': jeszcze nie ma jajka.' + (n2(F.trough) ? ' Kura je i zaraz zniesie.' : ' Nasyp ziarna do korytka!')); env.sfx('tap'); return true; }
          env.sfx('harvest'); env.save();
          env.fly(eggPic(64), ns.x, ns.y - 10 * kk);
          env.toast((got === 1 ? 'Jajko' : got + ' jajka') + ' w spiżarni!');
          env.stat('eggs', got); env.sticker('egg');
          env.update();
          return true;
        }
      }
      if (Math.abs(x - L.troughX) < 56 * kk && y > L.troughY - 40 * kk && y < L.troughY + 6 * kk || Math.abs(x - L.sackX) < 30 * kk && y > L.sackY - 66 * kk && y < L.sackY + 6 * kk) {
        if (n2(F.trough) >= TROUGH_CAP) { env.toast('Korytko jest pełne.'); env.sfx('tap'); return true; }
        var moved = troughFill(st, now);
        if (!moved) { env.toast('Worek jest pusty. Posadź pszenicę w ogródku!'); env.sfx('error'); return true; }
        env.save(); env.sfx('pour');
        for (var q = 0; q < 14; q++) env.particles.push({ x: L.sackX - 20 * kk, y: L.sackY - 50 * kk, vx: -60 - Math.random() * 90, vy: -60 - Math.random() * 40, life: 0.8, c: '#f2c94c', r: 2.4 });
        env.toast('Ziarno w korytku: ' + n2(F.trough) + '. Kury będą jeść!');
        env.update();
        return true;
      }
      if (Math.abs(x - L.coopX) < 100 * kk && y > L.coopY - 196 * kk && y < L.coopY) {
        env.toast(F.hens.length ? 'Kurnik: ' + F.hens.length + ' z ' + coopCap(st) + ' kur.' : 'Pusty kurnik. Kup kurę w Sklepie!');
        if (!F.hens.length) env.openShop('kury');
        return true;
      }
      return false;
    }
    function hello() { pets = {}; last = 0; sparkleT = 0; }
    // where things are (CSS px of the canvas), for tests
    function spots() { if (!L) layout(); return { nests: L.nests, troughX: L.troughX, troughY: L.troughY, sackX: L.sackX, sackY: L.sackY, coopX: L.coopX, coopY: L.coopY, k: L.k, extras: L.ex }; }
    return { layout: layout, bg: bg, draw: draw, tap: tap, reset: hello, spots: spots };
  }

  NG.farma = NG.farma || {};
  NG.farma.kury = {
    HEN_PRICE: HEN_PRICE, COOP_CAP: COOP_CAP, COOP_PRICE: COOP_PRICE, COOP_LV: COOP_LV, EGG_EVERY: EGG_EVERY, EGG_SOON: EGG_SOON,
    NEST_CAP: NEST_CAP, TROUGH_CAP: TROUGH_CAP, HEN_COLS: HEN_COLS,
    farmInit: farmInit, coopCap: coopCap, henAdd: henAdd, henTick: henTick, troughFill: troughFill, nestCollect: nestCollect, eggsWaiting: eggsWaiting, n2: n2,
    drawHen: drawHen, drawEgg: drawEgg, wheatEar: wheatEar, henPic: henPic, eggPic: eggPic, coopPic: coopPic, grainPic: grainPic,
    hayBale: hayBale, drawWell: drawWell, drawCart: drawCart, drawTractor: drawTractor, drawFlowers: drawFlowers, drawButterfly: drawButterfly,
    butterflies: butterflies, propsRow: propsRow, flowerRow: flowerRow, pic: pic,
    scene: scene
  };
})();
