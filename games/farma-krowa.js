/*
 * Farma: Łąka (the meadow with the cow) and Sad (the orchard behind the bridge; the trees come in Farma 3) for the
 * Farma game (games/ogrodek.js). Loaded after farma-kury.js (it reuses its props) and before ogrodek.js.
 * NG.farma.krowa = pure logic (no DOM: the Node economy test uses it), the drawings, scene(env) for the meadow and
 * orchard(env) for the orchard.
 * Meadow: the grass grows back every HAY_EVERY; a tap rakes it into the haystack (HAY_N hay, the stack holds HAY_CAP).
 * Cow: bought once with stars (COW_PRICE, never paid back). Every MILK_EVERY she eats one hay from the stack and one
 * milk waits in her udder (PAIL_CAP); a full udder or an empty stack makes her wait (c.w = 1) and banks nothing.
 * Milking: hold on the cow, let go when the milk in the jug is inside the frame: one bottle goes to the pantry.
 * Honey: the beehive upgrade (Ul z pszczołami) fills one jar every HONEY_EVERY, up to 1 + its level; a tap collects.
 * Economy: hay, milk and honey cost no stars, so they are free (pantry .f) and never pay stars (FARM_ITEMS, ogrodek.js).
 * Bridge (Most do sadu): BRIDGE.marchewka carrots and BRIDGE.jajko eggs from the pantry, then BRIDGE.stars stars.
 * While SAD_OPEN is false (until Farma 3 brings the orchard) the bridge card is only a preview and takes nothing.
 * Save: st.farm.cow = { name, t, m, w } | null, hay, meadow: { t }, honey: { n, t }, most: { marchewka, jajko, done }.
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};
  var INK = '#1d2f6f', FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var HOUR = 3600e3;
  var COW_PRICE = 150, COW_NAME = 'Mućka';
  var MILK_EVERY = 8 * HOUR, MILK_SOON = 0.5 * HOUR, PAIL_CAP = 2;
  var HAY_EVERY = 8 * HOUR, HAY_N = 2, HAY_CAP = 6;
  var HONEY_EVERY = 12 * HOUR;
  var BRIDGE = { marchewka: 5, jajko: 3, stars: 120 };
  // the orchard is not there yet: until Farma 3 switches this on, the bridge card is only a preview and takes nothing
  var SAD_OPEN = false;
  function sadOpen() { return !!(NG.farma && NG.farma.krowa ? NG.farma.krowa.SAD_OPEN : SAD_OPEN); }   // tests may flip the exported flag
  // milking: the jug fills in FILL_MS while the finger stays on the cow; let go between FILL_LO and FILL_HI
  var FILL_MS = 1600, FILL_LO = 0.68, FILL_HI = 0.9;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function KU() { return NG.farma && NG.farma.kury; }

  // ---------- pure logic ----------
  function krowaInit(st, now) {
    var F = st.farm;
    if (F.cow != null && !isObj(F.cow)) F.cow = null;
    if (F.cow) {
      var c = F.cow;
      if (typeof c.name !== 'string' || !c.name) c.name = COW_NAME;
      c.m = clamp(c.m | 0, 0, PAIL_CAP); c.w = c.w ? 1 : 0;
      if (!(c.t > 0) || c.t > now) c.t = now;
    } else F.cow = null;
    F.hay = Math.max(0, F.hay | 0);
    if (!isObj(F.meadow)) F.meadow = { t: now - HAY_EVERY };   // the first hay is ready right away
    if (!(F.meadow.t > 0)) F.meadow.t = now - HAY_EVERY; else if (F.meadow.t > now) F.meadow.t = now;
    if (!isObj(F.honey)) F.honey = { n: 0, t: now - HONEY_EVERY + HOUR };   // a hive already bought gives a jar soon
    F.honey.n = Math.max(0, F.honey.n | 0);
    if (!(F.honey.t > 0) || F.honey.t > now) F.honey.t = now;
    if (!isObj(F.most)) F.most = {};
    F.most.marchewka = clamp(F.most.marchewka | 0, 0, BRIDGE.marchewka); F.most.jajko = clamp(F.most.jajko | 0, 0, BRIDGE.jajko); F.most.done = F.most.done ? 1 : 0;
    return F;
  }
  // a new cow (stars are paid by the caller); null when there is one already
  function cowAdd(st, now) {
    var F = st.farm;
    if (F.cow) return null;
    F.cow = { name: COW_NAME, t: now - MILK_EVERY + MILK_SOON, m: 0, w: 0 };
    return F.cow;
  }
  function wake(F, now) { var c = F.cow; if (c && c.w) { c.w = 0; c.t = Math.min(c.t, now - MILK_EVERY + MILK_SOON); } }
  // milk made up to now; returns how much
  function cowTick(st, now) {
    var F = st.farm, c = F.cow, n = 0;
    if (!c) return 0;
    for (var guard = 0; guard < 500 && c.t + MILK_EVERY <= now; guard++) {
      if (c.m >= PAIL_CAP || F.hay <= 0) { c.t = now; c.w = 1; break; }   // waits, banks nothing
      F.hay--; c.m++; c.t += MILK_EVERY; c.w = 0; n++;
    }
    return n;
  }
  // one bottle out of the cow into the pantry (always free); returns 1 or 0
  function milkOne(st, now) {
    var c = st.farm.cow;
    if (!c || c.m <= 0) return 0;
    c.m--;
    var p = st.pantry.mleko = st.pantry.mleko || { b: 0, f: 0 };
    p.f = (p.f || 0) + 1;
    if (now) wake(st.farm, now);
    return 1;
  }
  function grassGrow(st, now) { return clamp((now - st.farm.meadow.t) / HAY_EVERY, 0, 1); }
  function meadowReady(st, now) { return now - st.farm.meadow.t >= HAY_EVERY; }
  // rakes the meadow: -1 = not grown yet, 0 = the haystack is full (the grass waits), else the hay put on the stack
  function rake(st, now) {
    var F = st.farm;
    if (!meadowReady(st, now)) return -1;
    var n = Math.min(HAY_N, HAY_CAP - F.hay);
    if (n <= 0) return 0;
    F.hay += n; F.meadow.t = now;
    wake(F, now);
    return n;
  }
  // honey: lv = the beehive's level (0 = none or switched off: nothing is banked)
  function honeyCap(lv) { return lv > 0 ? 1 + lv : 0; }
  function honeyTick(st, now, lv) {
    var H = st.farm.honey, cap = honeyCap(lv), n = 0;
    if (!cap) { H.t = now; return 0; }
    if (H.t > now) H.t = now;
    while (H.n < cap && now - H.t >= HONEY_EVERY) { H.n++; H.t += HONEY_EVERY; n++; }
    if (H.n >= cap) H.t = now;
    return n;
  }
  function honeyCollect(st, now) {
    var H = st.farm.honey, n = H.n;
    if (!n) return 0;
    var p = st.pantry.miod = st.pantry.miod || { b: 0, f: 0 };
    p.f = (p.f || 0) + n; H.n = 0;
    if (now && now - H.t > HONEY_EVERY) H.t = now;
    return n;
  }
  // the bridge: what is still missing, and giving pieces from the pantry (free ones first)
  function bridgeNeed(st, k) { return Math.max(0, BRIDGE[k] - (st.farm.most[k] | 0)); }
  function bridgeItemsDone(st) { return !bridgeNeed(st, 'marchewka') && !bridgeNeed(st, 'jajko'); }
  function bridgeGive(st, k) {
    var need = bridgeNeed(st, k), p = st.pantry[k];
    if (!need || !p) return 0;
    var n = 0;
    while (n < need && ((p.f || 0) + (p.b || 0)) > 0) { if (p.f > 0) p.f--; else p.b--; n++; }
    if (!(p.f > 0) && !(p.b > 0)) delete st.pantry[k];
    st.farm.most[k] = (st.farm.most[k] | 0) + n;
    return n;
  }
  // the stars are paid by the caller first
  function bridgeBuild(st) { if (st.farm.most.done || !bridgeItemsDone(st)) return false; st.farm.most.done = 1; return true; }
  function bridgeParts(st) { var M = st.farm.most; return M.done ? 9 : Math.min(8, (M.marchewka | 0) + (M.jajko | 0)); }

  // ---------- drawings ----------
  function ink(g, w) { g.lineWidth = w || 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ell(g, x, y, rx, ry, rot, fill, w) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (w !== 0) ink(g, w); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // the cow, side view facing right, feet at 0,0: ~180 wide (tail -76 .. muzzle 102), ~124 tall
  // o: { graze 0..1 (head down), tail (phase), chew, blink, udder 0..1, happy }
  function drawCow(g, o) {
    o = o || {};
    var gr = o.graze || 0, tl = o.tail || 0, ch = o.chew || 0, ud = o.udder == null ? 0.4 : o.udder;
    var WHITE = '#fffdf8', SPOT = '#3b3f58', PINK = '#f4b3b8', HOOF = '#4a3b35';
    var rot = gr * 0.55, dyo = gr * 34, c0 = Math.cos(rot), s0 = Math.sin(rot);
    function H(x, y) { var dx = x - 52, dy = y + 86; return [52 + dx * c0 - dy * s0, -86 + dx * s0 + dy * c0 + dyo]; }
    function leg(x, col) {
      rr(g, x - 6.5, -54, 13, 50, 5); g.fillStyle = col; g.fill(); ink(g, 2.5);
      rr(g, x - 7, -10, 14, 10, 3); g.fillStyle = HOOF; g.fill(); ink(g, 2);
    }
    // far legs, tail
    leg(-28, '#e4dfd6'); leg(50, '#e4dfd6');
    var tx = -72 + Math.sin(tl) * 7, ty = -44;
    g.beginPath(); g.moveTo(-58, -86); g.quadraticCurveTo(-74, -72, tx, ty); g.lineWidth = 6.5; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3; g.strokeStyle = WHITE; g.stroke();
    ell(g, tx, ty + 5, 5, 8.5, Math.sin(tl) * 0.3, SPOT, 2);
    // neck (the head lowers while grazing)
    var a = H(58, -106), b = H(66, -72);
    g.beginPath(); g.moveTo(26, -94); g.lineTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(42, -48); g.closePath(); g.fillStyle = WHITE; g.fill(); ink(g);
    // near legs, body with spots, udder
    leg(-44, WHITE); leg(34, WHITE);
    function body() { g.beginPath(); g.moveTo(-62, -78); g.quadraticCurveTo(-64, -98, -40, -97); g.lineTo(34, -97); g.quadraticCurveTo(56, -97, 56, -76); g.lineTo(56, -54); g.quadraticCurveTo(54, -38, 36, -38); g.lineTo(-42, -38); g.quadraticCurveTo(-64, -38, -64, -58); g.closePath(); }
    body(); g.fillStyle = WHITE; g.fill();
    g.save(); body(); g.clip();
    g.fillStyle = SPOT;
    [[-32, -84, 17, 11, 0.2], [8, -60, 14, 10, -0.3], [40, -88, 11, 8, 0.4], [-54, -50, 10, 9, 0], [-6, -94, 9, 5, 0]].forEach(function (s) { g.beginPath(); g.ellipse(s[0], s[1], s[2], s[3], s[4], 0, 7); g.fill(); });
    g.restore();
    body(); ink(g);
    var ur = 6 + 4 * ud;
    ell(g, -14, -36, 13, ur * 0.8, 0, PINK, 2.2);
    [-21, -14, -7].forEach(function (x) { g.beginPath(); g.moveTo(x, -36 + ur * 0.6); g.lineTo(x, -36 + ur * 0.6 + 5); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = PINK; g.stroke(); });
    // a bell on the neck
    var bx = (42 + b[0]) / 2, by = (-48 + b[1]) / 2 + 4;
    g.beginPath(); g.moveTo(bx - 7, by - 8); g.quadraticCurveTo(bx, by - 4, bx + 8, by - 9); ink(g, 2);
    g.beginPath(); g.moveTo(bx - 6, by + 5); g.quadraticCurveTo(bx - 6, by - 6, bx, by - 6); g.quadraticCurveTo(bx + 6, by - 6, bx + 6, by + 5); g.closePath(); g.fillStyle = '#f2c94c'; g.fill(); ink(g, 2);
    // head
    g.save(); g.translate(0, dyo); g.translate(52, -86); g.rotate(rot); g.translate(-52, 86);
    ell(g, 58, -108, 11, 5.5, -0.5, WHITE, 2.2); ell(g, 59, -108, 6, 2.6, -0.5, PINK, 0);
    g.beginPath(); g.moveTo(66, -112); g.quadraticCurveTo(62, -122, 68, -126); g.quadraticCurveTo(70, -118, 72, -113); g.closePath(); g.fillStyle = '#f6e7c1'; g.fill(); ink(g, 2);
    function head() { g.beginPath(); g.ellipse(76, -96, 17, 20, -0.55, 0, 7); }
    head(); g.fillStyle = WHITE; g.fill();
    g.save(); head(); g.clip(); g.fillStyle = SPOT; g.beginPath(); g.ellipse(68, -108, 9, 8, 0.3, 0, 7); g.fill(); g.restore();
    head(); ink(g);
    ell(g, 90, -79 + ch, 13, 10, -0.45, PINK, 2.5);
    g.fillStyle = INK; [[94, -82], [88, -76]].forEach(function (n) { g.beginPath(); g.ellipse(n[0], n[1] + ch, 1.8, 2.6, -0.4, 0, 7); g.fill(); });
    if (o.blink) { g.beginPath(); g.moveTo(77, -99); g.quadraticCurveTo(80, -97, 83, -99); ink(g, 1.8); }
    else { g.beginPath(); g.arc(80, -99, 3, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(81, -100, 1, 0, 7); g.fillStyle = '#fff'; g.fill(); }
    if (o.happy) { g.fillStyle = 'rgba(240,110,130,.5)'; g.beginPath(); g.arc(76, -88, 3.2, 0, 7); g.fill(); }
    g.restore();
  }
  // a haystack holding n of cap, base centre at 0,0, ~120 wide
  function drawStack(g, n, cap) {
    var f = cap ? clamp(n / cap, 0, 1) : 0, h = 16 + 84 * f;
    g.beginPath(); g.moveTo(0, -h - 20); g.lineTo(0, -h + 10); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#8a5a33'; g.stroke();
    g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-60, -h * 0.75, -26, -h, 0, -h); g.bezierCurveTo(26, -h, 60, -h * 0.75, 58, 0); g.quadraticCurveTo(0, 8, -58, 0); g.closePath();
    g.fillStyle = n ? '#efcf6b' : '#e6d3a0'; g.fill(); ink(g);
    g.strokeStyle = n ? '#c99a3a' : 'rgba(160,120,40,.4)'; g.lineWidth = 1.6;
    for (var i = -4; i <= 4; i++) { var x = i * 11; g.beginPath(); g.moveTo(x * 0.9, -4); g.quadraticCurveTo(x * 1.05, -h * 0.5, x * 0.55, -h * (0.95 - Math.abs(i) * 0.08)); g.stroke(); }
    if (n) { g.beginPath(); g.moveTo(-46, -h * 0.35); g.quadraticCurveTo(0, -h * 0.28, 46, -h * 0.35); g.lineWidth = 3; g.strokeStyle = '#a3512f'; g.stroke(); }
  }
  // a little milk pail, base centre at 0,0; f: 0..1 milk inside
  function drawPail(g, f) {
    g.beginPath(); g.arc(0, -20, 13, Math.PI * 1.05, Math.PI * 1.95); ink(g, 2);
    g.beginPath(); g.moveTo(-14, -20); g.lineTo(14, -20); g.lineTo(11, 0); g.lineTo(-11, 0); g.closePath(); g.fillStyle = '#c9ccd6'; g.fill(); ink(g, 2.2);
    if (f > 0) { g.save(); g.beginPath(); g.moveTo(-13, -19); g.lineTo(13, -19); g.lineTo(11, -1); g.lineTo(-11, -1); g.closePath(); g.clip(); g.fillStyle = '#fffefa'; g.fillRect(-15, -2 - 17 * f, 30, 20); g.restore(); }
    ell(g, 0, -20, 14, 3.5, 0, f > 0.95 ? '#fffefa' : '#9aa0b4', 2);
    g.beginPath(); g.moveTo(-12, -8); g.lineTo(12, -8); g.lineWidth = 1.6; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
  }
  // a bottle of milk, centre at 0,0, ~24 x 46
  function drawMilk(g) {
    g.beginPath(); g.moveTo(-6, -22); g.lineTo(6, -22); g.lineTo(6, -14); g.quadraticCurveTo(12, -10, 12, -2); g.lineTo(12, 18); g.quadraticCurveTo(12, 23, 7, 23); g.lineTo(-7, 23); g.quadraticCurveTo(-12, 23, -12, 18); g.lineTo(-12, -2); g.quadraticCurveTo(-12, -10, -6, -14); g.closePath();
    g.fillStyle = '#fffefa'; g.fill(); ink(g, 2.2);
    rr(g, -7.5, -27, 15, 7, 2.5); g.fillStyle = '#3f86d8'; g.fill(); ink(g, 2);
    rr(g, -12, 2, 24, 11, 2); g.fillStyle = '#9fd4f5'; g.fill(); ink(g, 1.6);
    g.fillStyle = INK; g.beginPath(); g.ellipse(-3, 7.5, 3, 2.2, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(4, 6.5, 2, 1.6, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(-6.5, -2, 1.6, 5, 0, 0, 7); g.fillStyle = 'rgba(200,225,255,.9)'; g.fill();
  }
  // a jar of honey, centre at 0,0, ~30 x 36
  function drawHoney(g) {
    rr(g, -13, -10, 26, 28, 7); g.fillStyle = '#f5b82a'; g.fill(); ink(g, 2.2);
    g.beginPath(); g.ellipse(-6, -2, 2, 5, 0.2, 0, 7); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
    g.beginPath(); g.moveTo(-16, -11); g.quadraticCurveTo(-14, -19, 0, -19); g.quadraticCurveTo(14, -19, 16, -11); g.quadraticCurveTo(0, -7, -16, -11); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); ink(g, 2);
    g.fillStyle = '#fff'; [-8, 0, 8].forEach(function (x) { g.beginPath(); g.arc(x, -13.5, 1.5, 0, 7); g.fill(); });
    rr(g, -8, 1, 16, 10, 2.5); g.fillStyle = '#fff4d6'; g.fill(); ink(g, 1.4);
    g.beginPath(); g.ellipse(0, 6, 3.2, 2.4, 0, 0, 7); g.fillStyle = '#f5c330'; g.fill(); ink(g, 1.2);
  }
  // a rake lying at an angle (head at 0,0)
  function drawRake(g) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-70, -58); g.lineWidth = 7; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c98b4f'; g.stroke();
    rr(g, -20, -5, 40, 8, 3); g.fillStyle = '#8e9bb8'; g.fill(); ink(g, 2);
    for (var i = -16; i <= 16; i += 8) { g.beginPath(); g.moveTo(i, 3); g.lineTo(i, 12); ink(g, 2.4); }
  }
  // a round tree (base centre at 0,0, ~100 tall), apples when fruit
  function drawTree(g, s, fruit, dark) {
    g.save(); g.scale(s, s);
    rr(g, -7, -42, 14, 42, 4); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2.2);
    var c1 = dark ? '#4f9f3f' : '#5cbc4b', c2 = dark ? '#3f8a35' : '#4aa63f';
    [[-18, -58, 20], [16, -60, 21], [0, -78, 26], [-2, -54, 18]].forEach(function (b, i) { ell(g, b[0], b[1], b[2], b[2], 0, i % 2 ? c2 : c1, 2.2); });
    g.beginPath(); g.arc(-6, -80, 6, Math.PI, Math.PI * 1.6); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.45)'; g.stroke();
    if (fruit) [[-16, -60], [12, -68], [2, -88], [18, -54], [-6, -66]].forEach(function (a) { ell(g, a[0], a[1], 4, 4, 0, '#e2402f', 1.6); });
    g.restore();
  }
  // a young tree with a stake (base 0,0, ~70 tall)
  function drawSapling(g, s) {
    g.save(); g.scale(s, s);
    ell(g, 0, 1, 16, 4.5, 0, '#8a5a33', 0);
    rr(g, 10, -50, 4, 50, 2); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 1.6);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-2, -24, 0, -40); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#8a5a33'; g.stroke();
    [[-8, -46, 10], [8, -47, 10], [0, -56, 12]].forEach(function (b, i) { ell(g, b[0], b[1], b[2], b[2], 0, i % 2 ? '#7cc95a' : '#8fd06b', 1.8); });
    g.beginPath(); g.moveTo(0, -28); g.lineTo(12, -30); ink(g, 1.6);
    g.restore();
  }
  // a wooden sign on a post, base centre at 0,0; text lines on the board
  function drawSign(g, lines, w, kk) {
    var h = 18 + lines.length * 20;
    rr(g, -4, -h - 26, 8, h + 26, 2); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2);
    rr(g, -w / 2, -h - 30, w, h, 6); g.fillStyle = '#e9b97a'; g.fill(); ink(g);
    g.fillStyle = INK; g.font = '19px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(function (t, i) { g.fillText(t, 0, -h - 30 + 19 + i * 20); });
    void kk;
  }
  // the bridge over the stream: deck from -len/2 to len/2 at y 0; parts 0..9 (9 = built, with rails)
  function drawBridge(g, len, parts) {
    var x0 = -len / 2, built = parts >= 9, pl = 14, n = Math.floor(len / pl), show = built ? n : Math.round(n * parts / 9 * 0.85);
    // posts on both banks
    [x0 + 6, -x0 - 6].forEach(function (x) { rr(g, x - 5, -30, 10, 44, 3); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2); });
    if (built) {
      g.beginPath(); g.moveTo(x0 + 6, -26); g.quadraticCurveTo(0, -40, -x0 - 6, -26); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c98b4f'; g.stroke();
      for (var p = 1; p < 4; p++) { var px = x0 + 6 + (len - 12) * p / 4, py = -26 - Math.sin(Math.PI * p / 4) * 10; g.beginPath(); g.moveTo(px, py); g.lineTo(px, -4); ink(g, 4); g.beginPath(); g.moveTo(px, py); g.lineTo(px, -4); g.lineWidth = 2; g.strokeStyle = '#c98b4f'; g.stroke(); }
    }
    // beams under the deck
    g.beginPath(); g.moveTo(x0, 4); g.lineTo(-x0, 4); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#6e4527'; g.stroke();
    for (var i = 0; i < show; i++) {
      var x = x0 + i * pl, tilt = built ? 0 : (i % 3 - 1) * 0.04;
      g.save(); g.translate(x + pl / 2, 0); g.rotate(tilt); rr(g, -pl / 2 + 0.5, -6, pl - 1, 12, 2); g.fillStyle = i % 2 ? '#d99a5a' : '#c98b4f'; g.fill(); ink(g, 1.8); g.restore();
    }
  }
  // the stream (a vertical band at sx, sw wide) with its banks, from y0 to y1
  function streamPath(b, sx, sw, y0, y1, side, kk) {
    b.beginPath();
    var y;
    for (y = y0; y <= y1 + 20; y += 20) b.lineTo(sx + side * sw / 2 + Math.sin(y / 70 + side) * 6 * kk, y);
  }
  function drawStream(b, sx, sw, y0, y1, kk) {
    b.beginPath();
    var y, pts = [];
    for (y = y0; y <= y1 + 20; y += 20) pts.push([sx - sw / 2 + Math.sin(y / 70) * 6 * kk, y]);
    for (y = y1 + 20; y >= y0; y -= 20) pts.push([sx + sw / 2 + Math.sin(y / 70 + 1) * 6 * kk, y]);
    pts.forEach(function (p, i) { if (i) b.lineTo(p[0], p[1]); else b.moveTo(p[0], p[1]); });
    b.closePath(); b.fillStyle = '#8fd3f5'; b.fill();
    [-1, 1].forEach(function (s) { streamPath(b, sx, sw, y0, y1, s, kk); b.lineWidth = 2.5; b.strokeStyle = INK; b.stroke(); });
    b.strokeStyle = 'rgba(255,255,255,.7)'; b.lineWidth = 2;
    for (y = y0 + 30; y < y1; y += 46 * kk) { var x = sx + Math.sin(y / 33) * sw * 0.2; b.beginPath(); b.moveTo(x - 8 * kk, y); b.quadraticCurveTo(x, y - 4 * kk, x + 8 * kk, y); b.stroke(); }
    // a few stones on the banks
    for (y = y0 + 40; y < y1; y += 120 * kk) [-1, 1].forEach(function (s) { ell(b, sx + s * (sw / 2 + 4 * kk), y + s * 30 * kk, 6 * kk, 4 * kk, 0, '#b8bccb', 1.6); });
  }
  // a wooden rail fence along y from x0 to x1
  function railFence(b, x0, x1, y, kk) {
    for (var x = x0; x <= x1; x += 70 * kk) { rr(b, x - 4 * kk, y - 34 * kk, 8 * kk, 36 * kk, 2); b.fillStyle = '#a8743f'; b.fill(); ink(b, 2); }
    [-26, -12].forEach(function (d) { b.beginPath(); b.moveTo(x0 - 4 * kk, y + d * kk); b.lineTo(x1 + 4 * kk, y + d * kk); b.lineWidth = 7 * Math.min(1.4, kk); b.strokeStyle = INK; b.stroke(); b.lineWidth = 4 * Math.min(1.4, kk); b.strokeStyle = '#c98b4f'; b.stroke(); });
  }

  // pictures (dataURL) for the shop, the pantry and the board
  function pic(key, size, fn) { var K = KU(); return K && K.pic ? K.pic(key, size, fn) : ''; }
  function cowPic(size) { return pic('cow', size, function (g, s) { g.translate(s * 0.44, s * 0.84); g.scale(s / 200, s / 200); drawCow(g, { udder: 0.8 }); }); }
  function milkPic(size) { return pic('milk', size, function (g, s) { g.translate(s / 2, s * 0.52); g.scale(s / 58, s / 58); drawMilk(g); }); }
  function honeyPic(size) { return pic('honey', size, function (g, s) { g.translate(s / 2, s * 0.54); g.scale(s / 44, s / 44); drawHoney(g); }); }
  function hayPic(size) { return pic('hay', size, function (g, s) { g.translate(s / 2, s * 0.86); g.scale(s / 140, s / 140); drawStack(g, 5, 6); }); }
  function bridgePic(size) { return pic('bridge', size, function (g, s) { g.translate(s / 2, s * 0.62); g.scale(s / 150, s / 150); g.fillStyle = '#8fd3f5'; g.fillRect(-40, -20, 80, 60); drawBridge(g, 120, 9); }); }

  // ---------- the meadow scene ----------
  // env: like the farmyard's (farma-kury.js) plus goZone(z), openBridge(), hours(ms)
  function scene(env) {
    var L = null, last = 0, blades = null, milk = null, raking = null, flies = [], squirtT = 0;
    var cow = { graze: 0, want: 0, tm: 2, tail: 0, tailV: 1, happy: 0, chew: 0, hop: -1 };
    function layout() {
      var W = env.W(), H = env.H(), sky = env.skyH();
      var portrait = W < H * 0.9, kk = clamp(Math.min(W / 430, (H - sky) / 400), 0.62, 2.3);
      var sw = (portrait ? 54 : 74) * kk, sx = portrait ? W - sw / 2 - 4 : W - 118 * kk;
      var fx0 = 14 * kk, fx1 = sx - sw / 2 - 12 * kk, fw = fx1 - fx0;
      var cowX = fx0 + fw * (portrait ? 0.47 : 0.55), cowY = sky + (portrait ? 290 : 232) * kk;
      if (cowY > H - 150 * kk) cowY = H - 150 * kk;
      var stackX = portrait ? fx0 + 60 * kk : fx0 + fw * 0.2, stackY = sky + 150 * kk;
      var gy0 = cowY + 44 * kk, gy1 = H - 10 * kk;
      var by = clamp(sky + (H - sky) * 0.74, gy0 + 30 * kk, H - 40 * kk);
      L = { W: W, H: H, sky: sky, k: kk, portrait: portrait, sx: sx, sw: sw, fx0: fx0, fx1: fx1, cowX: cowX, cowY: cowY, stackX: stackX, stackY: stackY,
        gauge: { x: cowX - 112 * kk, y: cowY - 18 * kk }, pailX: cowX - 14 * kk, pailY: cowY + 10 * kk,
        grass: { x0: fx0 + 6 * kk, x1: fx1 - (portrait ? 46 : 70) * kk, y0: gy0, y1: gy1 }, by: by, blen: sw + 44 * kk };
      L.signX = sx - L.blen / 2 - (portrait ? 34 : 44) * kk; L.signY = by - 22 * kk;   // the sign stands clear of the bridge's end
      // the jug stands left of the cow, on a phone right of her (the haystack is on the left there)
      if (portrait) L.gauge.x = fx1 - 36 * kk;
      else if (L.gauge.x - 40 * kk < Math.max(30 * kk, stackX + 62 * kk)) L.gauge.x = Math.min(cowX + 126 * kk, fx1 - 30 * kk);
      blades = null;
    }
    // grass clumps of the rakeable meadow (deterministic)
    function makeBlades() {
      var G = L.grass, kk = L.k, sp = 24 * kk, out = [], seed = 3;
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      var cols = Math.max(4, Math.floor((G.x1 - G.x0) / sp)), rows = Math.max(2, Math.floor((G.y1 - G.y0) / (sp * 0.8)));
      while (cols * rows > 320) { cols = Math.ceil(cols * 0.85); rows = Math.ceil(rows * 0.92); }
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        out.push({ x: G.x0 + (c + 0.2 + rnd() * 0.6) * (G.x1 - G.x0) / cols, y: G.y0 + 10 * kk + (r + rnd() * 0.8) * (G.y1 - G.y0 - 10 * kk) / rows, h: 0.75 + rnd() * 0.5, c: Math.floor(rnd() * 3), fl: rnd() < 0.08 ? 1 + Math.floor(rnd() * 5) : 0 });
      }
      return out.sort(function (a, b) { return a.y - b.y; });
    }
    function bg(b, W, H, sky) {
      if (!L) layout();
      var kk = L.k, K = KU();
      // trees and bushes along the horizon, a rail fence in front of them
      var seed = 17; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      for (var x = 20 * kk; x < L.sx - L.sw; x += (110 + rnd() * 60) * kk) {
        b.save(); b.translate(x, sky - 2); drawTree(b, kk * (0.55 + rnd() * 0.25), false, true); b.restore();
      }
      railFence(b, 6, L.sx - L.sw / 2 - 8 * kk, sky + 8 * kk, kk * 0.8);
      // the meadow to rake: a slightly darker patch of grass
      var G = L.grass;
      b.fillStyle = 'rgba(60,150,60,.18)';
      rr(b, G.x0 - 4 * kk, G.y0 - 6 * kk, G.x1 - G.x0 + 8 * kk, G.y1 - G.y0 + 10 * kk, 30 * kk); b.fill();
      // a big tree and flowers on a wide screen, right of the cow
      if (K && !L.portrait) {
        var tx = L.cowX + 220 * kk;
        if (tx < L.signX - 70 * kk) { b.save(); b.translate(tx, L.cowY - 60 * kk); drawTree(b, kk * 1.4, false); b.restore(); }
        var tx2 = L.stackX - 120 * kk;
        if (tx2 > 60 * kk) { b.save(); b.translate(tx2, L.stackY + 10 * kk); drawTree(b, kk * 1.1, false); b.restore(); }
        for (var f = 0; f < 8; f++) {
          var fx = L.fx0 + rnd() * (L.fx1 - L.fx0), fy = sky + 30 * kk + rnd() * (L.cowY - sky - 40 * kk);
          if (Math.abs(fx - L.cowX) < 130 * kk || Math.abs(fx - L.stackX) < 90 * kk || Math.abs(fx - L.gauge.x) < 50 * kk || Math.abs(fx - (L.cowX + 220 * kk)) < 110 * kk || Math.abs(fx - tx2) < 90 * kk) continue;
          b.save(); b.translate(fx, fy); b.scale(kk, kk); K.drawFlowers(b, f); b.restore();
        }
      }
      // the stream, and the orchard glimpsed behind it
      drawStream(b, L.sx, L.sw, sky - 4, H, kk);
      var far = L.sx + L.sw / 2 + 8 * kk;
      if (W - far > 50 * kk) {
        for (var ox = far + 40 * kk, i = 0; ox < W - 20 * kk; ox += 80 * kk, i++) { b.save(); b.translate(ox, sky + (60 + (i % 2) * 120) * kk); drawTree(b, kk * 0.8, true); b.restore(); }
      }
    }
    function bubble(g, x, y, r, fn) {
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
      g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.9); g.lineTo(x - r * 0.5, y + r * 1.35); g.lineTo(x + r * 0.05, y + r * 0.95); g.fillStyle = '#fff'; g.fill();
      g.save(); g.translate(x, y); fn(g); g.restore();
    }
    function badge(x, y, text, col) {
      var g = env.g, kk = L.k;
      g.save(); g.font = Math.round(clamp(16 * kk, 14, 30)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(text).width + 16 * Math.max(1, kk * 0.8), h = 24 * Math.max(1, kk * 0.8);
      rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
      g.fillStyle = col; g.fillText(text, x, y + 1); g.restore();
    }
    function fillNow(pt) { if (!milk) return 0; return milk.hold ? milk.base + (pt - milk.start) / FILL_MS : milk.base; }
    function step(dt, t, pt) {
      var F = env.st.farm;
      cow.happy = Math.max(0, cow.happy - dt);
      if (cow.hop >= 0) { cow.hop += dt * 2.2; if (cow.hop >= 1) cow.hop = -1; }
      if (env.reduced) { cow.graze = 0; cow.tail = 0.5; return; }
      cow.tail += dt * cow.tailV; cow.tm -= dt;
      if (cow.tm <= 0) { cow.want = milk || !F.cow || Math.random() < 0.45 ? 0 : 1; cow.tm = 2 + Math.random() * 3; cow.tailV = Math.random() < 0.3 ? 6 : 1.4; }
      if (milk && milk.hold) cow.want = 0;
      cow.graze += (cow.want - cow.graze) * Math.min(1, dt * 3);
      cow.chew = cow.graze > 0.6 || Math.sin(t * 0.7) > 0.3 ? Math.sin(t * 9) * 1.2 : 0;
      // overfilling spills a little and the jug goes back to half
      if (milk && milk.hold && fillNow(pt) > 1) { milk.base = 0.5; milk.start = pt; milk.msg = 'Ups! Za dużo, wylało się trochę.'; milk.msgT = pt; env.sfx('pop'); }
      if (milk && milk.hold && pt - squirtT > 330) { squirtT = pt; env.sfx('squirt'); }
    }
    function draw(t, now) {
      if (!L) layout();
      if (!blades) blades = makeBlades();
      var g = env.g, st = env.st, F = st.farm, kk = L.k, wall = Date.now(), pt = env.now();
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      step(dt, t, pt);
      var K = KU();
      // the meadow grass: grows from short to tall in HAY_EVERY; raked grass behind the rake is short
      var grow = grassGrow(st, wall), ready = grow >= 1, rx = raking ? L.grass.x0 + (L.grass.x1 - L.grass.x0) * clamp((pt - raking.t0) / raking.dur, 0, 1) : -1;
      if (raking && pt - raking.t0 > raking.dur) raking = null;
      var cols = ready ? ['#7fb84a', '#94c552', '#6aa843'] : ['#5fae4a', '#79c25a', '#4f9f3f'];
      g.lineCap = 'round';
      for (var ci = 0; ci < 3; ci++) {
        g.beginPath();
        blades.forEach(function (bl) {
          if (bl.c !== ci) return;
          var hh = (rx >= 0 && bl.x < rx ? 5 : 5 + 24 * (rx >= 0 ? 1 : grow)) * kk * bl.h, sw = env.reduced ? 0 : Math.sin(t * 1.4 + bl.x * 0.02) * 3 * kk * (hh / (29 * kk));
          g.moveTo(bl.x - 4 * kk, bl.y); g.quadraticCurveTo(bl.x - 5 * kk, bl.y - hh * 0.5, bl.x - 7 * kk + sw, bl.y - hh * 0.9);
          g.moveTo(bl.x, bl.y); g.quadraticCurveTo(bl.x, bl.y - hh * 0.6, bl.x + sw, bl.y - hh);
          g.moveTo(bl.x + 4 * kk, bl.y); g.quadraticCurveTo(bl.x + 5 * kk, bl.y - hh * 0.5, bl.x + 7 * kk + sw, bl.y - hh * 0.85);
        });
        g.lineWidth = 2.6 * Math.max(1, kk * 0.8); g.strokeStyle = cols[ci]; g.stroke();
      }
      if (grow > 0.6) blades.forEach(function (bl) {
        if (rx >= 0 && bl.x < rx) return;
        var hh = (5 + 24 * grow) * kk * bl.h;
        if (bl.fl && K) { g.save(); g.translate(bl.x, bl.y - hh * 0.55); g.scale(kk * 0.6, kk * 0.6); K.drawFlowers(g, bl.fl); g.restore(); }
        else if (ready && bl.c === 1) { g.beginPath(); g.ellipse(bl.x, bl.y - hh - 2 * kk, 2 * kk, 4 * kk, 0, 0, 7); g.fillStyle = '#e8c45a'; g.fill(); }
      });
      // the rake: leaning on the meadow when the grass is ready, sweeping while raking
      if (raking) {
        var ry = L.grass.y0 + (L.grass.y1 - L.grass.y0) * (0.45 + 0.25 * Math.sin((pt - raking.t0) / 90));
        g.save(); g.translate(rx, ry); g.scale(kk, kk); drawRake(g); g.restore();
      } else if (ready) {
        var bob = env.reduced ? 0 : Math.sin(t * 3) * 4 * kk;
        g.save(); g.translate(L.grass.x0 + (L.grass.x1 - L.grass.x0) * 0.42 + 40 * kk, L.grass.y0 + 40 * kk + bob); g.scale(kk, kk); drawRake(g); g.restore();
        if (!env.reduced) for (var s = 0; s < 4; s++) sparkle(g, L.grass.x0 + (L.grass.x1 - L.grass.x0) * ((s + 0.5) / 4 + Math.sin(t * 0.7 + s) * 0.05), L.grass.y0 + (L.grass.y1 - L.grass.y0) * (0.3 + 0.2 * Math.sin(t + s * 2)), (4 + 2 * Math.sin(t * 4 + s)) * kk, 0.5 + 0.5 * Math.sin(t * 3 + s * 2));
      }
      // the haystack
      g.save(); g.translate(L.stackX, L.stackY); g.scale(kk, kk); drawStack(g, F.hay, HAY_CAP); g.restore();
      badge(L.stackX, L.stackY - (16 + 84 * Math.min(1, F.hay / HAY_CAP) + 34) * kk, F.hay + '/' + HAY_CAP, F.hay ? '#b07800' : '#cf412d');
      // the cow (or an empty spot with a "+" and a sign)
      if (F.cow) {
        var c = F.cow, lift = cow.hop >= 0 ? Math.sin(Math.PI * cow.hop) * 10 * kk : 0;
        g.save(); g.translate(L.cowX + 10 * kk, L.cowY + 3 * kk); g.scale(kk * 1.05, kk * 0.3); g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fillStyle = 'rgba(29,47,111,.12)'; g.fill(); g.restore();
        g.save(); g.translate(L.cowX, L.cowY - lift); g.scale(kk, kk);
        drawCow(g, { graze: cow.graze, tail: cow.tail, chew: cow.chew, blink: Math.sin(t * 1.1) > 0.985 ? 1 : 0, udder: c.m / PAIL_CAP, happy: cow.happy > 0 || (milk && milk.hold) });
        g.restore();
        // the pail under the udder, milk streams while milking
        var pf = milk ? clamp(fillNow(pt), 0, 1) : 0;
        if (milk && milk.hold && !env.reduced) {
          [-21, -14, -7].forEach(function (x, i) {
            if (Math.sin(pt / 60 + i * 2) < -0.2) return;
            g.beginPath(); g.moveTo(L.cowX + x * kk, L.cowY - 22 * kk); g.lineTo(L.pailX + (x + 14) * 0.4 * kk, L.pailY - 18 * kk);
            g.lineCap = 'round'; g.lineWidth = 4.6 * kk; g.strokeStyle = '#9fb7d6'; g.stroke(); g.lineWidth = 2.6 * kk; g.strokeStyle = '#fffefa'; g.stroke();
          });
        }
        g.save(); g.translate(L.pailX, L.pailY); g.scale(kk, kk); drawPail(g, pf); g.restore();
        // the jug with the frame (while milking)
        if (milk) drawGauge(g, pt);
        else if (c.m > 0) {
          var bob2 = env.reduced ? 0 : Math.sin(t * 2.4) * 3 * kk, hx = L.cowX + 70 * kk, hy = L.cowY - 150 * kk + bob2;
          bubble(g, hx, hy, 22 * kk, function (g2) { g2.scale(kk * 0.8, kk * 0.8); drawMilk(g2); });
          badge(hx + 26 * kk, hy - 18 * kk, String(c.m), '#2a8a56');
        } else if (!F.hay) {
          var hx2 = L.cowX + 70 * kk, hy2 = L.cowY - 150 * kk;
          bubble(g, hx2, hy2, 20 * kk, function (g2) { g2.translate(0, 9 * kk); g2.scale(kk * 0.3, kk * 0.3); drawStack(g2, 4, 6); });
        }
      } else {
        g.save(); g.translate(L.cowX, L.cowY); g.scale(kk, kk);
        g.setLineDash([8, 7]); g.beginPath(); g.ellipse(10, -4, 90, 18, 0, 0, 7); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke(); g.setLineDash([]);
        g.beginPath(); g.arc(10, -6, 14, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2.4);
        g.beginPath(); g.moveTo(3, -6); g.lineTo(17, -6); g.moveTo(10, -13); g.lineTo(10, 1); ink(g, 3);
        g.restore();
        g.save(); g.font = Math.round(clamp(17 * kk, 15, 32)) + 'px ' + FONT; g.textAlign = 'center'; g.fillStyle = 'rgba(29,47,111,.8)'; g.fillText('Tu zamieszka krowa', L.cowX + 10 * kk, L.cowY + 26 * kk); g.restore();
      }
      // the bridge with its sign
      g.save(); g.translate(L.sx, L.by); g.scale(1, 1); drawBridgeAt(g, kk); g.restore();
      // hay flying from the rake to the stack
      flies = flies.filter(function (f) {
        var u = (pt - f.t0) / 700; if (u < 0) return true; if (u >= 1) return false;
        var e = u * u * (3 - 2 * u), x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 70 * kk;
        g.save(); g.translate(x, y); g.scale(kk * 0.35, kk * 0.35); drawStack(g, 4, 6); g.restore();
        return true;
      });
      if (K) K.butterflies(g, L.sx - L.sw, L.sky, L.cowY + 40 * kk, kk, t, env.reduced);
    }
    function drawBridgeAt(g, kk) {
      var st = env.st, parts = bridgeParts(st), done = st.farm.most.done && sadOpen();
      g.save(); g.scale(kk, kk); drawBridge(g, L.blen / kk, parts); g.restore();
      g.save(); g.translate(L.signX - L.sx, L.signY - L.by + 22 * kk + 6 * kk); g.scale(kk * 0.9, kk * 0.9);
      drawSign(g, done ? ['Sad ›'] : ['Most', 'do sadu'], done ? 66 : 84, kk);
      g.restore();
      if (!done) {
        // a little padlock hanging on the corner of the sign
        var px = L.signX - L.sx + 38 * kk * 0.9, py = L.signY - L.by + 28 * kk - (26 + 58) * kk * 0.9;
        g.save(); g.translate(px, py); g.scale(kk * 0.9, kk * 0.9);
        g.beginPath(); g.arc(0, -6, 6, Math.PI, 0); ink(g, 2.4);
        rr(g, -9, -6, 18, 14, 3); g.fillStyle = '#e3a008'; g.fill(); ink(g, 2);
        g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fillStyle = INK; g.fill();
        g.restore();
      }
    }
    function drawGauge(g, pt) {
      var kk = L.k, f = fillNow(pt), x = L.gauge.x, y = L.gauge.y, inZ = f >= FILL_LO && f <= FILL_HI;
      g.save(); g.translate(x, y); g.scale(x > L.cowX ? -kk : kk, kk);   // right of the cow: the handle on the far side
      // a glass jug ~44 x 110 with a handle
      g.beginPath(); g.moveTo(-22, -84); g.quadraticCurveTo(-40, -80, -38, -60); g.quadraticCurveTo(-36, -44, -22, -40); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#e8f4ff'; g.stroke();
      function jug() { g.beginPath(); g.moveTo(-22, -104); g.lineTo(18, -104); g.lineTo(26, -112); g.lineTo(24, -96); g.lineTo(22, -8); g.quadraticCurveTo(22, 0, 14, 0); g.lineTo(-14, 0); g.quadraticCurveTo(-22, 0, -22, -8); g.closePath(); }
      jug(); g.fillStyle = '#bfe1f7'; g.fill();
      g.save(); jug(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-16, -98, 6, 90);
      if (f > 0) {
        var top = -100 * clamp(f, 0, 1);
        g.beginPath(); g.moveTo(-30, 4); g.lineTo(-30, top); for (var i = -30; i <= 30; i += 6) g.lineTo(i, top + Math.sin(pt / 120 + i) * 1.6); g.lineTo(30, 4); g.closePath();
        g.fillStyle = '#fffefa'; g.fill();
        g.beginPath(); for (i = -30; i <= 30; i += 6) g.lineTo(i, top + Math.sin(pt / 120 + i) * 1.6); g.lineWidth = 2; g.strokeStyle = '#8fb0d8'; g.stroke();
      }
      g.restore();
      jug(); ink(g, 2.6);
      g.strokeStyle = 'rgba(29,47,111,.4)'; g.lineWidth = 1.6; [0.25, 0.5].forEach(function (q) { g.beginPath(); g.moveTo(10, -100 * q); g.lineTo(20, -100 * q); g.stroke(); });
      // the frame: let go when the milk is inside it
      rr(g, -30, -100 * FILL_HI - 3, 60, 100 * (FILL_HI - FILL_LO) + 6, 7); g.lineWidth = 4.5; g.strokeStyle = inZ ? '#2a8a56' : '#e3a008'; g.stroke();
      g.restore();
      var msg = milk.msg && pt - milk.msgT < 1600 ? milk.msg : '';
      if (msg) {
        g.save(); g.font = Math.round(clamp(16 * kk, 15, 28)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        var mw = g.measureText(msg).width + 20, mx = clamp(x, mw / 2 + 6, L.W - mw / 2 - 6), my = y + 22 * kk, mh = Math.round(clamp(16 * kk, 15, 28)) + 12;
        rr(g, mx - mw / 2, my - mh / 2, mw, mh, mh / 2); g.fillStyle = '#fff'; g.fill(); ink(g, 2);
        g.fillStyle = INK; g.fillText(msg, mx, my + 1); g.restore();
      }
    }
    function sparkle(g, x, y, r, a) {
      g.save(); g.globalAlpha = a; g.fillStyle = '#ffd84a'; g.strokeStyle = INK; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); g.stroke();
      g.restore();
    }
    function onCow(x, y) { var kk = L.k; return x > L.cowX - 66 * kk && x < L.cowX + 104 * kk && y > L.cowY - 128 * kk && y < L.cowY + 22 * kk; }
    function onBridge(x, y) { var kk = L.k; return x > L.signX - 50 * kk && y > L.by - 110 * kk && y < L.by + 30 * kk; }
    // pointer down: milking starts on a cow with milk
    function down(x, y) {
      if (!L) layout();
      var c = env.st.farm.cow;
      if (!c || c.m <= 0 || !onCow(x, y) || onBridge(x, y)) return false;
      var pt = env.now();
      if (!milk) milk = { base: 0 };
      milk.base = clamp(fillNow(pt), 0, 1); milk.hold = true; milk.start = pt; milk.msg = ''; squirtT = 0;
      cow.want = 0; cow.happy = 1;
      return true;
    }
    function up(x, y, cancel) {
      if (!milk || !milk.hold) return;
      var pt = env.now(), f = fillNow(pt);
      milk.hold = false; milk.base = clamp(f, 0, 1); milk.msgT = pt;
      if (cancel) { milk.msg = ''; return; }
      if (f > 1) { milk.base = 0.5; milk.msg = 'Ups! Za dużo, wylało się trochę.'; env.sfx('pop'); return; }
      if (f < FILL_LO) { milk.msg = 'Jeszcze trochę: przytrzymaj dłużej.'; env.sfx('tap'); return; }
      if (f > FILL_HI) { milk.base = 0.5; milk.msg = 'Trochę za dużo. Spróbuj jeszcze raz!'; env.sfx('tap'); return; }
      // in the frame: a bottle of milk
      var st = env.st;
      if (!milkOne(st, Date.now())) { milk = null; return; }
      milk = null;
      cow.happy = 2; cow.hop = 0;
      env.sfx('moo'); env.save();
      env.fly(milkPic(64), L.gauge.x, L.gauge.y - 60 * L.k);
      for (var j = 0; j < 10; j++) env.particles.push({ x: L.gauge.x, y: L.gauge.y - 90 * L.k, vx: (Math.random() - 0.5) * 160, vy: -100 - Math.random() * 90, life: 0.8, k: 'star', r: 5 });
      env.toast('W sam raz! Butelka mleka w spiżarni.' + (st.farm.cow.m ? ' Jeszcze jedna czeka!' : ''));
      env.stat('milk', 1); env.sticker('milk');
      env.update();
    }
    function tap(x, y) {
      if (!L) layout();
      var st = env.st, F = st.farm, kk = L.k, now = Date.now();
      if (onBridge(x, y)) { if (F.most.done && sadOpen()) env.goZone('sad'); else env.openBridge(); return true; }
      if (onCow(x, y)) {
        if (!F.cow) { env.openShop('kury'); return true; }
        var c = F.cow;
        cow.hop = 0; cow.happy = 1.5; cow.want = 0; env.sfx('moo');
        var msg = c.m ? 'Przytrzymaj mnie!' : !F.hay ? 'Jestem głodna: daj siana!' : 'Mleko za ' + env.hours(Math.max(60000, c.t + MILK_EVERY - now));
        env.labels.push({ x: L.cowX + 30 * kk, y: L.cowY - 140 * kk, text: c.name + ': ' + msg, life: 1.8 });
        return true;
      }
      if (Math.abs(x - L.stackX) < 60 * kk && y > L.stackY - 110 * kk && y < L.stackY + 10 * kk) {
        env.toast('Stóg siana: ' + F.hay + ' z ' + HAY_CAP + '.' + (F.cow ? ' Krowa je siano i daje mleko.' : ' Siano zje krowa.'));
        env.sfx('tap'); return true;
      }
      var G = L.grass;
      if (x > G.x0 - 10 * kk && x < G.x1 + 10 * kk && y > G.y0 - 30 * kk && y < G.y1 + 10 * kk) {
        var n = rake(st, now);
        if (n < 0) { env.toast('Trawa rośnie. Siano będzie za ' + env.hours(Math.max(60000, F.meadow.t + HAY_EVERY - now)) + '.'); env.sfx('tap'); return true; }
        if (!n) { env.toast('Stóg jest pełny. Krowa zje siano i zrobi się miejsce.'); env.sfx('error'); return true; }
        raking = { t0: env.now(), dur: 1000 };
        env.sfx('rake'); env.save();
        for (var i = 0; i < n * 2; i++) flies.push({ x0: G.x0 + (G.x1 - G.x0) * (0.2 + 0.3 * i), y0: (G.y0 + G.y1) / 2, x1: L.stackX, y1: L.stackY - 40 * kk, t0: env.now() + 250 + i * 220 });
        env.toast('Siano na stogu: +' + n + '!' + (F.cow ? '' : ' Krowa by się ucieszyła.'));
        env.stat('hay', n);
        env.update();
        return true;
      }
      return false;
    }
    function reset() { last = 0; milk = null; raking = null; flies = []; }
    function spots() { if (!L) layout(); return { cowX: L.cowX, cowY: L.cowY, k: L.k, stackX: L.stackX, stackY: L.stackY, grass: L.grass, bridgeX: L.sx, bridgeY: L.by, signX: L.signX, signY: L.signY, gauge: L.gauge, milking: !!(milk && milk.hold) }; }
    return { layout: layout, bg: bg, draw: draw, tap: tap, down: down, up: up, reset: reset, spots: spots, noFence: true };
  }

  // ---------- the orchard (Farma 3 brings the trees; for now young saplings and a sign) ----------
  function orchard(env) {
    var L = null;
    function layout() {
      var W = env.W(), H = env.H(), sky = env.skyH();
      var portrait = W < H * 0.9, kk = clamp(Math.min(W / 430, (H - sky) / 400), 0.62, 2.3);
      var sw = (portrait ? 40 : 74) * kk, sx = portrait ? sw / 2 + 4 : 118 * kk;
      L = { W: W, H: H, sky: sky, k: kk, portrait: portrait, sx: sx, sw: sw, by: clamp(sky + (H - sky) * 0.74, sky + 120 * kk, H - 40 * kk),
        signX: sx + sw / 2 + (W - sx - sw / 2) * 0.5, signY: sky + (H - sky) * 0.42 };
    }
    function bg(b, W, H, sky) {
      if (!L) layout();
      var kk = L.k, K = KU(), seed = 29;
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      for (var x = L.sx + L.sw; x < W; x += (110 + rnd() * 60) * kk) { b.save(); b.translate(x, sky - 2); drawTree(b, kk * (0.55 + rnd() * 0.25), true, true); b.restore(); }
      railFence(b, L.sx + L.sw / 2 + 8 * kk, W - 6, sky + 8 * kk, kk * 0.8);
      drawStream(b, L.sx, L.sw, sky - 4, H, kk);
      // rows of young trees
      var x0 = L.sx + L.sw / 2 + 50 * kk, x1 = W - 40 * kk, rows = L.portrait ? 3 : 2, cols = Math.max(2, Math.floor((x1 - x0) / (130 * kk)));
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var tx = x0 + (c + 0.5) * (x1 - x0) / cols + (r % 2) * 30 * kk, ty = L.signY + 70 * kk + r * (L.portrait ? 110 : 140) * kk;
        if (ty > H - 20 * kk || Math.abs(tx - L.signX) < 120 * kk && Math.abs(ty - L.signY - 60 * kk) < 110 * kk) continue;
        b.save(); b.translate(tx, ty); drawSapling(b, kk * 1.1); b.restore();
      }
      if (K) K.flowerRow(b, H - 4 * kk, kk * 0.9, W, [[0, L.sx + L.sw]], 3);
    }
    function draw(t) {
      if (!L) layout();
      var g = env.g, kk = L.k;
      g.save(); g.translate(L.sx, L.by); g.scale(kk, kk); drawBridge(g, (L.sw + 44 * kk) / kk, 9); g.restore();
      g.save(); g.translate(L.signX, L.signY + 60 * kk); g.scale(kk * 1.2, kk * 1.2); drawSign(g, ['Sad', 'wkrótce!'], 110, kk); g.restore();
      var K = KU();
      if (K) K.butterflies(g, L.W, L.sky, L.H * 0.8, kk, t, env.reduced);
    }
    function tap(x, y) {
      if (!L) layout();
      var kk = L.k;
      if (x < L.sx + L.sw / 2 + 30 * kk && Math.abs(y - L.by) < 60 * kk) { env.goZone('laka'); return true; }
      env.toast('Drzewka jeszcze rosną. Sad z owocami już wkrótce!'); env.sfx('tap');
      return true;
    }
    return { layout: layout, bg: bg, draw: draw, tap: tap, reset: function () {}, spots: function () { if (!L) layout(); return { signX: L.signX, signY: L.signY, k: L.k }; }, noFence: true };
  }

  NG.farma = NG.farma || {};
  NG.farma.krowa = {
    COW_PRICE: COW_PRICE, MILK_EVERY: MILK_EVERY, MILK_SOON: MILK_SOON, PAIL_CAP: PAIL_CAP, HAY_EVERY: HAY_EVERY, HAY_N: HAY_N, HAY_CAP: HAY_CAP,
    HONEY_EVERY: HONEY_EVERY, BRIDGE: BRIDGE, SAD_OPEN: SAD_OPEN, FILL_MS: FILL_MS, FILL_LO: FILL_LO, FILL_HI: FILL_HI,
    krowaInit: krowaInit, cowAdd: cowAdd, cowTick: cowTick, milkOne: milkOne, grassGrow: grassGrow, meadowReady: meadowReady, rake: rake,
    honeyCap: honeyCap, honeyTick: honeyTick, honeyCollect: honeyCollect,
    bridgeNeed: bridgeNeed, bridgeItemsDone: bridgeItemsDone, bridgeGive: bridgeGive, bridgeBuild: bridgeBuild, bridgeParts: bridgeParts,
    drawCow: drawCow, drawMilk: drawMilk, drawHoney: drawHoney, drawStack: drawStack,
    cowPic: cowPic, milkPic: milkPic, honeyPic: honeyPic, hayPic: hayPic, bridgePic: bridgePic,
    scene: scene, orchard: orchard
  };
})();
