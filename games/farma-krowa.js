/*
 * Farma: Łąka (the meadow with the cow and the bridge to the orchard) for the Farma game (games/ogrodek.js). Loaded
 * after farma-kury.js (it reuses its props) and before farma-sad.js (the orchard, which reuses the stream and bridge).
 * NG.farma.krowa = pure logic (no DOM: the Node economy test uses it), the drawings and scene(env) for the meadow.
 * Meadow: the grass grows back every HAY_EVERY; a tap rakes it into the haystack (HAY_N hay, the stack holds HAY_CAP).
 * Cow: bought once with stars (COW_PRICE, never paid back). Every MILK_EVERY she eats one hay from the stack and one
 * milk waits in her udder (PAIL_CAP); a full udder or an empty stack makes her wait (c.w = 1) and banks nothing.
 * Milking: hold on the cow, let go when the milk in the jug is inside the frame: one bottle goes to the pantry.
 * Honey: the beehive upgrade (Ul z pszczołami) fills one jar every HONEY_EVERY, up to 1 + its level; a tap collects.
 * Economy: hay, milk and honey cost no stars, so they are free (pantry .f) and never pay stars (FARM_ITEMS, ogrodek.js).
 * Bridge (Most do sadu): BRIDGE.marchewka carrots and BRIDGE.jajko eggs from the pantry, then BRIDGE.stars stars.
 * SAD_OPEN (on since Farma 3, 2.48): while it is false the bridge card is only a preview and takes nothing.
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
  // the orchard is there (Farma 3); false would turn the bridge card back into a preview that takes nothing
  var SAD_OPEN = true;
  function sadOpen() { return !!(NG.farma && NG.farma.krowa ? NG.farma.krowa.SAD_OPEN : SAD_OPEN); }   // tests may flip the exported flag
  // milking: the jug fills in FILL_MS while the finger stays on the cow; let go between FILL_LO and FILL_HI
  var FILL_MS = 1600, FILL_LO = 0.68, FILL_HI = 0.9;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function KU() { return NG.farma && NG.farma.kury; }
  function PO() { return NG.farma && NG.farma.pory; }   // the seasons (Farma 5)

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
    // pieces given over what the bridge needs go back to the pantry (nothing the child gave is lost); a bridge
    // already marked built stays built, whatever was given for it
    ['marchewka', 'jajko'].forEach(function (k) {
      var n = Math.max(0, F.most[k] | 0);
      if (n > BRIDGE[k]) { var p = st.pantry[k] = st.pantry[k] || { b: 0, f: 0 }; p.f = (p.f || 0) + n - BRIDGE[k]; n = BRIDGE[k]; }
      F.most[k] = n;
    });
    F.most.done = F.most.done ? 1 : 0;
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
  // the cow, side view facing right, feet at 0,0: ~170 wide (tail tuft -70 .. muzzle 100), ~128 tall, udder at x -14.
  // Drawn like the Zwierzątko pets (NG.petArt): one thick ink silhouette (body + neck + head + muzzle) under the fills,
  // legs = an ink stroke under a colour stroke, far legs darker, the pets' eye with a highlight, blush and a small smile.
  // o: { graze 0..1 (head down), tail (phase), chew, blink, udder 0..1, happy }
  var COW = { WHITE: '#fffdf8', FAR: '#ddd7ce', SHADE: '#f1ebe0', SPOT: '#3b3f58', FARSPOT: '#30344a', PINK: '#f6b5bd', PINK2: '#ec97a3',
    HOOF: '#5a4640', HORN: '#f6e7c1', BELL: '#f2c94c', STRAP: '#e2533f' };
  // the body: a rounded barrel (a superellipse) with a soft dip in the back and a little sag in the belly
  function cowBody(g) {
    var cx = -6, cy = -62, rx = 56, ry = 30, n = 2.6, N = 48;
    for (var i = 0; i <= N; i++) {
      var a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      var x = cx + rx * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / n), y = cy + ry * (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), 2 / n);
      var u = clamp((x - cx + rx) / (2 * rx), 0, 1);
      if (s < 0) y += 3.2 * Math.pow(Math.sin(Math.PI * (u * 0.9 + 0.05)), 2) * -s;   // the back dips a little between hips and shoulders
      else y += 2.6 * Math.sin(Math.PI * u) * s;                                     // the belly hangs a little
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }
  // where the head is: graze 0 = up, 1 = muzzle in the grass; the head swings down along an arc, the neck follows
  function cowPose(gr) {
    var e = gr * gr * (3 - 2 * gr);
    return { nx: 30 + 4 * e, ny: -72 + 4 * e, hx: 70 + 6 * e + Math.sin(Math.PI * e) * 10, hy: -98 + 68 * e, rot: 0.08 + e * 1.07, ear: e * 0.75 };   // the ears stay sideways as the head turns down
  }
  // the neck from the shoulders (nx, ny) to the head (hx, hy): its top line leaves the back smoothly (tangent at the
  // withers), the throat line runs down into the chest; wound like the body so the union fills without holes
  function cowNeck(g, P) {
    var dx = P.hx - P.nx, dy = P.hy - P.ny, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, px = -uy, py = ux, r1 = 18, r2 = 13.5;
    var tx = P.hx - px * r2, ty = P.hy - py * r2;
    g.moveTo(4, -87.5); g.bezierCurveTo(46, -90, tx - ux * 14, ty - uy * 14, tx, ty);
    g.lineTo(P.hx + px * r2, P.hy + py * r2);
    g.quadraticCurveTo((P.nx + P.hx) / 2 + px * (r1 + r2) * 0.47, (P.ny + P.hy) / 2 + py * (r1 + r2) * 0.47, P.nx + px * r1, P.ny + py * r1);
    g.closePath();
  }
  // the head in its own frame (centre 0,0, facing right): the skull and the muzzle
  function cowSkull(g) { g.moveTo(19, 0); g.ellipse(0, 0, 19, 16.5, 0.22, 0, Math.PI * 2); }
  function cowMuzzle(g, ch) { g.moveTo(30, 10 + ch * 0.4); g.ellipse(17, 10 + ch * 0.4, 13, 10.5, 0.12, 0, Math.PI * 2); }
  // a leaf-shaped ear pointing back (its own frame: base at 0,0, tip at 0,-h); only the outer edge is inked
  function cowEar(g, x, y, ang, w, h, col, inner) {
    g.save(); g.translate(x, y); g.rotate(ang);
    function leaf(k) { g.beginPath(); g.moveTo(-w / 2 * k, 2); g.bezierCurveTo(-w * 0.62 * k, -h * 0.35, -w * 0.18 * k, -h * 0.92, 0, -h * k); g.bezierCurveTo(w * 0.18 * k, -h * 0.92, w * 0.62 * k, -h * 0.35, w / 2 * k, 2); }
    leaf(1); g.fillStyle = col; g.fill(); ink(g, 2.2);
    g.save(); g.translate(0, -h * 0.2); leaf(0.6); g.fillStyle = inner; g.fill(); g.restore();
    g.restore();
  }
  // a small stubby horn growing up from x,y, its round tip curving forward
  function cowHorn(g, x, y, col) {
    g.beginPath(); g.moveTo(x - 4.4, y + 2.5); g.quadraticCurveTo(x - 4.6, y - 6, x + 1, y - 9.6); g.quadraticCurveTo(x + 3.8, y - 10.8, x + 3.4, y - 7.4); g.quadraticCurveTo(x + 2, y - 3, x + 4.4, y + 2); g.closePath();
    g.fillStyle = col; g.fill(); ink(g, 2.2);
  }
  // a pet-style leg with a hoof: an ink stroke under a colour stroke, bowed by bend (a hind leg's hock bows backwards)
  function cowLeg(g, x0, y0, x1, bend, col, lift) {
    var w = 13, y1 = -7 - (lift || 0), mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2;
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w + 4.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = w; g.strokeStyle = col; g.stroke();
    // the hoof: a little rounded block, slightly wider at the ground
    var hy = -(lift || 0), hw = w / 2 + 1;
    g.beginPath(); g.moveTo(x1 - hw, hy - 9); g.lineTo(x1 + hw, hy - 9); g.quadraticCurveTo(x1 + hw + 1.6, hy - 2, x1 + hw + 1.2, hy);
    g.lineTo(x1 - hw - 0.6, hy); g.quadraticCurveTo(x1 - hw - 1, hy - 2, x1 - hw, hy - 9); g.closePath();
    g.fillStyle = col === COW.WHITE ? COW.HOOF : '#4a3934'; g.fill(); ink(g, 2.4);
    g.beginPath(); g.moveTo(x1 - hw + 2.5, hy - 6.5); g.lineTo(x1 - hw + 2.5, hy - 3); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke();
  }
  function cowSpot(g, x, y, r, a) {
    // a soft blob: three overlapping circles
    g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2);
    var x2 = x + Math.cos(a) * r * 0.8, y2 = y + Math.sin(a) * r * 0.55, x3 = x - Math.cos(a + 0.7) * r * 0.75, y3 = y - Math.sin(a + 0.7) * r * 0.5;
    g.moveTo(x2 + r * 0.72, y2); g.arc(x2, y2, r * 0.72, 0, Math.PI * 2);
    g.moveTo(x3 + r * 0.6, y3); g.arc(x3, y3, r * 0.6, 0, Math.PI * 2);
  }
  function drawCow(g, o) {
    o = o || {};
    var gr = o.graze || 0, tl = o.tail || 0, ch = o.chew || 0, ud = o.udder == null ? 0.4 : o.udder, C = COW;
    var P = cowPose(gr);
    function HT() { g.translate(P.hx, P.hy); g.rotate(P.rot); g.scale(1.12, 1.12); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    // far legs (darker, a step behind)
    cowLeg(g, -26, -44, -27, -5, C.FAR, 1); cowLeg(g, 40, -44, 41, 1.5, C.FAR, 1);
    // the tail hangs from the rump and swings; a dark tuft at the end
    var sw = Math.sin(tl), bx = -55, by = -82, tx = -66 + sw * 7, ty = -40 + Math.abs(sw) * 1.5;
    g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(-66, -80, -70 + sw * 2, -61, tx, ty);
    g.lineWidth = 8.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = C.WHITE; g.stroke();
    g.save(); g.translate(tx, ty); g.rotate(sw * 0.25 - 0.08);
    g.beginPath(); g.moveTo(-4.5, -3); g.bezierCurveTo(-8, 4, -6, 10, -3, 13.5); g.quadraticCurveTo(-1, 11, 0, 14.5); g.quadraticCurveTo(1.6, 11, 3.6, 13.5); g.bezierCurveTo(7, 9, 7, 3, 4.5, -3); g.quadraticCurveTo(0, -6, -4.5, -3); g.closePath();
    g.fillStyle = C.SPOT; g.fill(); ink(g, 2.2);
    g.restore();
    // behind the head: the far ear and the far horn
    g.save(); HT();
    cowEar(g, -6, -9.5, -1.12 - P.ear, 10, 17, C.FARSPOT, '#d68f9a');
    cowHorn(g, 6, -15, '#e3cf9f');
    cowHorn(g, -1, -14.5, C.HORN);
    g.restore();
    // the udder, attached under the belly (the body covers its top)
    var ur = 5.5 + 4 * ud;
    g.beginPath(); g.ellipse(-14, -34, 13, ur + 2, 0, 0, Math.PI * 2); g.fillStyle = C.PINK; g.fill(); ink(g, 2.4);
    [-21, -14, -7].forEach(function (x, i) {
      var t0 = -34 + ur + 0.5 - (i === 1 ? 0 : 1);
      g.beginPath(); g.moveTo(x, t0 - 2); g.lineTo(x, t0 + 5); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = C.PINK; g.stroke();
    });
    g.beginPath(); g.ellipse(-14, -34, 11.5, ur + 0.8, 0, 0.15, Math.PI - 0.15); g.fillStyle = C.PINK; g.fill();
    // near legs
    cowLeg(g, -38, -44, -39, -6, C.WHITE, 0); cowLeg(g, 28, -44, 29, 1.5, C.WHITE, 0);
    // one silhouette: stroke the union of body + neck + head + muzzle thick, then fill the parts
    g.beginPath(); cowBody(g); cowNeck(g, P);
    g.save(); HT(); cowSkull(g); cowMuzzle(g, ch); g.restore();
    g.lineWidth = 4.6; g.strokeStyle = INK; g.stroke();
    g.beginPath(); cowBody(g); cowNeck(g, P); g.fillStyle = C.WHITE; g.fill();
    // a soft shade under the belly and black spots, clipped to the body and the neck
    g.save(); g.beginPath(); cowBody(g); cowNeck(g, P); g.clip();
    g.beginPath(); g.ellipse(-4, -26, 60, 14, 0, 0, Math.PI * 2); g.fillStyle = C.SHADE; g.fill();
    // the haunch and the shoulder, like the pets' haunch line
    g.beginPath(); g.arc(-37, -42, 16, Math.PI * 1.12, Math.PI * 1.62); g.moveTo(22, -58); g.quadraticCurveTo(33, -56, 35, -42);
    g.strokeStyle = 'rgba(29,47,111,.25)'; g.lineWidth = 1.6; g.stroke();
    g.beginPath();
    cowSpot(g, -30, -82, 14, 0.4); cowSpot(g, 6, -54, 10.5, -0.6); cowSpot(g, 34, -90, 9, 0.9); cowSpot(g, -58, -50, 9, 0.2); cowSpot(g, -6, -96, 6.5, 0);
    g.fillStyle = C.SPOT; g.fill();
    if (o.blanket && PO()) PO().blanket(g);   // a warm blanket in winter
    g.restore();
    // the collar around the neck, the bell hangs straight down from its lower side
    var dx = P.hx - P.nx, dy = P.hy - P.ny, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, px = -uy, py = ux, f = 0.58;
    var cx = P.nx + dx * f, cy = P.ny + dy * f, cr = 18 + (13.5 - 18) * f + 1.2;
    g.beginPath(); g.moveTo(cx - px * cr - ux * 2.6, cy - py * cr - uy * 2.6); g.quadraticCurveTo(cx - ux * 6, cy - uy * 6, cx + px * cr - ux * 2.6, cy + py * cr - uy * 2.6);
    g.lineTo(cx + px * cr + ux * 2.6, cy + py * cr + uy * 2.6); g.quadraticCurveTo(cx, cy, cx - px * cr + ux * 2.6, cy - py * cr + uy * 2.6); g.closePath();
    g.fillStyle = C.STRAP; g.fill(); ink(g, 2);
    var bx2 = cx + px * (cr - 1), by2 = cy + py * (cr - 1);
    g.save(); g.translate(bx2, by2); g.rotate(Math.sin(tl * 1.7) * 0.18);
    g.beginPath(); g.arc(0, 2.5, 2.6, 0, Math.PI * 2); ink(g, 2);
    g.beginPath(); g.moveTo(-5.5, 15); g.quadraticCurveTo(-6, 5, 0, 4.5); g.quadraticCurveTo(6, 5, 5.5, 15); g.quadraticCurveTo(0, 16.5, -5.5, 15); g.closePath();
    g.fillStyle = C.BELL; g.fill(); ink(g, 2.2);
    g.beginPath(); g.arc(0, 16.4, 1.8, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    g.beginPath(); g.moveTo(-2.6, 7.5); g.quadraticCurveTo(-3.3, 10, -3, 12.5); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    g.restore();
    // the head
    g.save(); HT();
    g.beginPath(); cowSkull(g); g.fillStyle = C.WHITE; g.fill();
    g.save(); g.beginPath(); cowSkull(g); g.clip();
    g.beginPath(); g.ellipse(-12, -3, 11, 14, 0.3, 0, Math.PI * 2); g.fillStyle = C.SPOT; g.fill();
    g.restore();
    // forelock: a fluffy tuft between the horns (only its outer edge is inked)
    g.beginPath(); g.moveTo(-3, -14); g.quadraticCurveTo(-2, -20, 2.5, -18.5); g.quadraticCurveTo(5.5, -21.5, 8, -17.5); g.quadraticCurveTo(11.5, -17.5, 10.5, -12.5);
    g.fillStyle = C.WHITE; g.fill(); ink(g, 2);
    // the near ear, sticking out sideways and back
    cowEar(g, -7, -5.5, -1.45 - P.ear, 11, 19, C.SPOT, C.PINK);
    // the pink muzzle with nostrils and a little smile
    g.beginPath(); cowMuzzle(g, ch); g.fillStyle = C.PINK; g.fill();
    g.beginPath(); g.ellipse(17, 10 + ch * 0.4, 13, 10.5, 0.12, Math.PI * 0.62, Math.PI * 1.5); ink(g, 2);
    g.fillStyle = C.PINK2; g.beginPath(); g.ellipse(18, 15.5 + ch * 0.4, 8, 3, 0.12, 0, Math.PI * 2); g.fill();
    g.fillStyle = INK;
    g.beginPath(); g.ellipse(24.5, 6 + ch * 0.4, 2, 3, 0.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(28.8, 7.6 + ch * 0.4, 1.1, 2, 0.35, 0, Math.PI * 2); g.fill();
    var my = 14.5 + ch;
    if (o.happy) { g.beginPath(); g.moveTo(16, my - 1); g.quadraticCurveTo(20.5, my + 4.5, 25, my - 1); ink(g, 1.8); }
    else { g.beginPath(); g.moveTo(17, my - 0.4); g.quadraticCurveTo(20.5, my + 2.4, 24, my - 0.4); ink(g, 1.7); }
    // blush, eye with a highlight
    g.beginPath(); g.arc(-1, 5.5, 3.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,120,140,' + (o.happy ? 0.6 : 0.38) + ')'; g.fill();
    var ex = 5, ey = -3.5, er = 4.3;
    if (o.happy && !o.blink) { g.beginPath(); g.moveTo(ex - er * 0.95, ey + er * 0.35); g.quadraticCurveTo(ex, ey - er * 1.25, ex + er * 0.95, ey + er * 0.35); ink(g, 2.4); }
    else if (o.blink) { g.beginPath(); g.moveTo(ex - er * 0.95, ey); g.quadraticCurveTo(ex, ey + er * 0.6, ex + er * 0.95, ey); ink(g, 2.4); }
    else {
      g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
      g.beginPath(); g.arc(ex + er * 0.3, ey - er * 0.35, er * 0.36, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      g.beginPath(); g.arc(ex - er * 0.32, ey + er * 0.35, er * 0.15, 0, Math.PI * 2); g.fill();
    }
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
  // a round tree (base centre at 0,0, ~100 tall), apples when fruit; se: the season (snowy, orange, blossoming crown)
  function drawTree(g, s, fruit, dark, se) {
    g.save(); g.scale(s, s);
    rr(g, -7, -42, 14, 42, 4); g.fillStyle = '#8a5a33'; g.fill(); ink(g, 2.2);
    var P = se && PO(), cr = P ? P.CROWN[se] : null;
    var c1 = cr ? cr[0] : dark ? '#4f9f3f' : '#5cbc4b', c2 = cr ? cr[1] : dark ? '#3f8a35' : '#4aa63f';
    if (cr && dark && se !== 'zima') { c1 = mixC(c1, '#2f6a2a', 0.18); c2 = mixC(c2, '#2f6a2a', 0.18); }
    [[-18, -58, 20], [16, -60, 21], [0, -78, 26], [-2, -54, 18]].forEach(function (b, i) { ell(g, b[0], b[1], b[2], b[2], 0, i % 2 ? c2 : c1, 2.2); });
    g.beginPath(); g.arc(-6, -80, 6, Math.PI, Math.PI * 1.6); g.lineWidth = 2; g.strokeStyle = se === 'zima' ? 'rgba(160,190,225,.8)' : 'rgba(255,255,255,.45)'; g.stroke();
    if (se === 'wiosna') [[-20, -62], [12, -70], [0, -90], [18, -52], [-8, -72], [-24, -50], [8, -58]].forEach(function (a, i) { ell(g, a[0], a[1], 3.4, 3.4, 0, i % 2 ? '#ffffff' : '#f9b8d4', 1.2); });
    else if (fruit && se !== 'zima') [[-16, -60], [12, -68], [2, -88], [18, -54], [-6, -66]].forEach(function (a) { ell(g, a[0], a[1], 4, 4, 0, '#e2402f', 1.6); });
    g.restore();
  }
  function mixC(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), o = 0;
    [16, 8, 0].forEach(function (sh) { o |= Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t) << sh; });
    return '#' + (o | 1 << 24).toString(16).slice(1);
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
  // se: the season (frozen in winter, leaves floating in autumn)
  function drawStream(b, sx, sw, y0, y1, kk, se) {
    b.beginPath();
    var y, pts = [], ice = se === 'zima', n = 0;
    for (y = y0; y <= y1 + 20; y += 20) pts.push([sx - sw / 2 + Math.sin(y / 70) * 6 * kk, y]);
    for (y = y1 + 20; y >= y0; y -= 20) pts.push([sx + sw / 2 + Math.sin(y / 70 + 1) * 6 * kk, y]);
    pts.forEach(function (p, i) { if (i) b.lineTo(p[0], p[1]); else b.moveTo(p[0], p[1]); });
    b.closePath(); b.fillStyle = ice ? '#d3ebf8' : '#8fd3f5'; b.fill();
    [-1, 1].forEach(function (s) { streamPath(b, sx, sw, y0, y1, s, kk); b.lineWidth = 2.5; b.strokeStyle = INK; b.stroke(); });
    for (y = y0 + 30; y < y1; y += 46 * kk, n++) {
      var x = sx + Math.sin(y / 33) * sw * 0.2;
      b.strokeStyle = ice ? 'rgba(120,170,210,.7)' : 'rgba(255,255,255,.7)'; b.lineWidth = ice ? 1.6 : 2;
      b.beginPath();
      if (ice) { b.moveTo(x - 10 * kk, y); b.lineTo(x - 2 * kk, y + 6 * kk); b.lineTo(x + 6 * kk, y + 2 * kk); b.lineTo(x + 12 * kk, y + 9 * kk); }
      else { b.moveTo(x - 8 * kk, y); b.quadraticCurveTo(x, y - 4 * kk, x + 8 * kk, y); }
      b.stroke();
      if (se === 'jesien' && PO() && n % 3 === 1) PO().leafShape(b, x + 6 * kk, y + 16 * kk, kk, n, n % 2 ? '#e2533f' : '#f08a24');
    }
    // a few stones on the banks
    for (y = y0 + 40; y < y1; y += 120 * kk) [-1, 1].forEach(function (s) { ell(b, sx + s * (sw / 2 + 4 * kk), y + s * 30 * kk, 6 * kk, 4 * kk, 0, '#b8bccb', 1.6); });
  }
  // a wooden rail fence along y from x0 to x1
  function railFence(b, x0, x1, y, kk, se) {
    for (var x = x0; x <= x1; x += 70 * kk) { rr(b, x - 4 * kk, y - 34 * kk, 8 * kk, 36 * kk, 2); b.fillStyle = '#a8743f'; b.fill(); ink(b, 2); }
    [-26, -12].forEach(function (d) { b.beginPath(); b.moveTo(x0 - 4 * kk, y + d * kk); b.lineTo(x1 + 4 * kk, y + d * kk); b.lineWidth = 7 * Math.min(1.4, kk); b.strokeStyle = INK; b.stroke(); b.lineWidth = 4 * Math.min(1.4, kk); b.strokeStyle = '#c98b4f'; b.stroke(); });
    if (se === 'zima' && PO()) {
      PO().snowCap(b, x0 - 4 * kk, x1 + 4 * kk, y - 29 * kk, 4 * kk, 1.6);
      for (x = x0; x <= x1; x += 70 * kk) PO().snowCap(b, x - 5 * kk, x + 5 * kk, y - 34 * kk, 3.5 * kk, 1.4);
    }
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
        gauge: { x: cowX - 112 * kk, y: cowY - 18 * kk }, pailX: cowX - 14 * kk, pailY: cowY + 16 * kk,
        grass: { x0: fx0 + 6 * kk, x1: fx1 - (portrait ? 46 : 70) * kk, y0: gy0, y1: gy1 }, by: by, blen: sw + 44 * kk };
      L.signX = sx - L.blen / 2 - (portrait ? 34 : 44) * kk; L.signY = by - 22 * kk;   // the sign stands clear of the bridge's end
      // the jug stands left of the cow, on a phone right of her (the haystack is on the left there)
      if (portrait) L.gauge.x = fx1 - 36 * kk;
      else if (L.gauge.x - 40 * kk < Math.max(30 * kk, stackX + 62 * kk)) L.gauge.x = Math.min(cowX + 126 * kk, fx1 - 30 * kk);
      L.man = manSpot();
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
      var kk = L.k, K = KU(), se = env.season ? env.season() : '', P = PO();
      // trees and bushes along the horizon, a rail fence in front of them
      var seed = 17; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      for (var x = 20 * kk; x < L.sx - L.sw; x += (110 + rnd() * 60) * kk) {
        b.save(); b.translate(x, sky - 2); drawTree(b, kk * (0.55 + rnd() * 0.25), false, true, se); b.restore();
      }
      railFence(b, 6, L.sx - L.sw / 2 - 8 * kk, sky + 8 * kk, kk * 0.8, se);
      // the meadow to rake: a slightly darker patch of grass
      var G = L.grass;
      b.fillStyle = se === 'zima' ? 'rgba(120,160,150,.13)' : 'rgba(60,150,60,.18)';
      rr(b, G.x0 - 4 * kk, G.y0 - 6 * kk, G.x1 - G.x0 + 8 * kk, G.y1 - G.y0 + 10 * kk, 30 * kk); b.fill();
      // a big tree and flowers on a wide screen, right of the cow
      if (K && !L.portrait) {
        var tx = L.cowX + 220 * kk;
        if (tx < L.signX - 70 * kk) { b.save(); b.translate(tx, L.cowY - 60 * kk); drawTree(b, kk * 1.4, false, false, se); b.restore(); }
        var tx2 = L.stackX - 120 * kk;
        if (tx2 > 60 * kk) { b.save(); b.translate(tx2, L.stackY + 10 * kk); drawTree(b, kk * 1.1, false, false, se); b.restore(); }
        for (var f = 0; f < 8; f++) {
          var fx = L.fx0 + rnd() * (L.fx1 - L.fx0), fy = sky + 30 * kk + rnd() * (L.cowY - sky - 40 * kk);
          if (Math.abs(fx - L.cowX) < 130 * kk || Math.abs(fx - L.stackX) < 90 * kk || Math.abs(fx - L.gauge.x) < 50 * kk || Math.abs(fx - (L.cowX + 220 * kk)) < 110 * kk || Math.abs(fx - tx2) < 90 * kk) continue;
          if (se === 'zima' && L.man && Math.abs(fx - L.man.x) < 70 * kk) continue;
          b.save(); b.translate(fx, fy); b.scale(kk, kk); if (!(se && P && P.groundBit(b, se, f))) K.drawFlowers(b, f); b.restore();
        }
      }
      // winter: a snowman on the meadow; autumn: pumpkins by the fence
      if (se === 'zima' && P && L.man) { b.save(); b.translate(L.man.x, L.man.y); b.scale(L.man.s, L.man.s); P.snowman(b, 0); b.restore(); }
      if (se === 'jesien' && P) for (var q = 0; q < 4; q++) { var px = L.fx0 + 50 * kk + q * 170 * kk; if (px < L.fx1 - 30 * kk && Math.abs(px - L.stackX) > 80 * kk) { b.save(); b.translate(px, sky + 30 * kk); P.pumpkin(b, kk * (0.9 + (q % 2) * 0.3)); b.restore(); } }
      // the stream, and the orchard glimpsed behind it
      drawStream(b, L.sx, L.sw, sky - 4, H, kk, se);
      var far = L.sx + L.sw / 2 + 8 * kk;
      if (W - far > 50 * kk) {
        for (var ox = far + 40 * kk, i = 0; ox < W - 20 * kk; ox += 80 * kk, i++) { b.save(); b.translate(ox, sky + (60 + (i % 2) * 120) * kk); drawTree(b, kk * 0.8, true, false, se); b.restore(); }
      }
    }
    // where the snowman stands: beside the cow if there is room, else near the haystack; never on things to tap
    function manSpot() {
      var kk = L.k;
      function ok(x) { return x > L.fx0 + 40 * kk && x < L.fx1 - 40 * kk && Math.abs(x - L.stackX) > 90 * kk && (x < L.cowX - 100 * kk || x > L.cowX + 140 * kk) && Math.abs(x - L.signX) > 80 * kk && Math.abs(x - L.gauge.x) > 60 * kk; }
      if (L.portrait) return { x: L.fx1 - 34 * kk, y: L.sky + 100 * kk, s: kk * 0.75 };
      var c = [L.cowX + 170 * kk, L.stackX - 110 * kk, (L.stackX + L.cowX) / 2, L.cowX + 250 * kk].filter(ok)[0];
      return c == null ? null : { x: c, y: L.cowY - 8 * kk, s: kk * 0.9 };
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
      var se = env.season ? env.season() : '';
      var cols = se === 'zima' ? ['#9fbf9e', '#b9d3b6', '#86a985'] : se === 'jesien' ? (ready ? ['#b8b44a', '#c9c25a', '#a39a3f'] : ['#9fae4a', '#b3bd5a', '#8a9a3f']) : ready ? ['#7fb84a', '#94c552', '#6aa843'] : ['#5fae4a', '#79c25a', '#4f9f3f'];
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
        if (bl.fl && K && se !== 'zima' && se !== 'jesien') { g.save(); g.translate(bl.x, bl.y - hh * 0.55); g.scale(kk * 0.6, kk * 0.6); K.drawFlowers(g, bl.fl); g.restore(); }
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
        drawCow(g, { graze: cow.graze, tail: cow.tail, chew: cow.chew, blink: Math.sin(t * 1.1) > 0.985 ? 1 : 0, udder: c.m / PAIL_CAP, happy: cow.happy > 0 || (milk && milk.hold), blanket: se === 'zima' });
        g.restore();
        // the pail under the udder, milk streams while milking
        var pf = milk ? clamp(fillNow(pt), 0, 1) : 0;
        if (milk && milk.hold && !env.reduced) {
          [-21, -14, -7].forEach(function (x, i) {
            if (Math.sin(pt / 60 + i * 2) < -0.2) return;
            g.beginPath(); g.moveTo(L.cowX + x * kk, L.cowY - 21 * kk); g.lineTo(L.pailX + (x + 14) * 0.4 * kk, L.pailY - 18 * kk);
            g.lineCap = 'round'; g.lineWidth = 4.6 * kk; g.strokeStyle = '#9fb7d6'; g.stroke(); g.lineWidth = 2.6 * kk; g.strokeStyle = '#fffefa'; g.stroke();
          });
        }
        g.save(); g.translate(L.pailX, L.pailY); g.scale(kk, kk); drawPail(g, pf); g.restore();
        // the jug with the frame (while milking)
        if (milk) drawGauge(g, pt);
        else if (c.m > 0) {
          var bob2 = env.reduced ? 0 : Math.sin(t * 2.4) * 3 * kk, hx = L.cowX + 76 * kk, hy = L.cowY - 160 * kk + bob2;
          bubble(g, hx, hy, 22 * kk, function (g2) { g2.scale(kk * 0.8, kk * 0.8); drawMilk(g2); });
          badge(hx + 26 * kk, hy - 18 * kk, String(c.m), '#2a8a56');
        } else if (!F.hay) {
          var hx2 = L.cowX + 76 * kk, hy2 = L.cowY - 160 * kk;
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
      if (K) K.butterflies(g, L.sx - L.sw, L.sky, L.cowY + 40 * kk, kk, t, env.reduced, se);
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
    function onBridge(x, y) { var kk = L.k; return x > L.signX - 50 * kk && x < L.sx + L.blen / 2 + 12 * kk && y > L.by - 110 * kk && y < L.by + 30 * kk; }   // the sign and the bridge, not the far bank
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
        env.labels.push({ x: L.cowX + 30 * kk, y: L.cowY - 148 * kk, text: c.name + ': ' + msg, life: 1.8 });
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

  NG.farma = NG.farma || {};
  NG.farma.krowa = {
    COW_PRICE: COW_PRICE, MILK_EVERY: MILK_EVERY, MILK_SOON: MILK_SOON, PAIL_CAP: PAIL_CAP, HAY_EVERY: HAY_EVERY, HAY_N: HAY_N, HAY_CAP: HAY_CAP,
    HONEY_EVERY: HONEY_EVERY, BRIDGE: BRIDGE, SAD_OPEN: SAD_OPEN, FILL_MS: FILL_MS, FILL_LO: FILL_LO, FILL_HI: FILL_HI,
    krowaInit: krowaInit, cowAdd: cowAdd, cowTick: cowTick, milkOne: milkOne, grassGrow: grassGrow, meadowReady: meadowReady, rake: rake,
    honeyCap: honeyCap, honeyTick: honeyTick, honeyCollect: honeyCollect,
    bridgeNeed: bridgeNeed, bridgeItemsDone: bridgeItemsDone, bridgeGive: bridgeGive, bridgeBuild: bridgeBuild, bridgeParts: bridgeParts,
    drawCow: drawCow, drawMilk: drawMilk, drawHoney: drawHoney, drawStack: drawStack,
    cowPic: cowPic, milkPic: milkPic, honeyPic: honeyPic, hayPic: hayPic, bridgePic: bridgePic,
    drawTree: drawTree, drawBridge: drawBridge, drawStream: drawStream, railFence: railFence,
    scene: scene
  };
})();
