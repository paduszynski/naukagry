/*
 * Kolorowanka: a coloring book. Every picture is line art made of vector regions (SVG paths, painter's order:
 * later shapes cover earlier ones). The visible outlines come from one SVG mask per picture (each region
 * drawn black with a white stroke, in order), so outlines hidden behind later shapes never show and brush
 * strokes stay under the lines. Tap a region to fill it (22 colors, 10 fills: patterns, rainbow, glitter,
 * shading, waves), draw with the brush (mirror: off / 2 / 4 copies), put stamps; eraser, undo.
 * Zoom: pinch / two fingers, wheel or trackpad, +/- buttons; drag pans. During a gesture the picture layer is only
 * moved and scaled by the compositor (cheap); when it stops (or runs out of the drawn margin) the SVG gets a new
 * viewBox, so lines are always re-drawn sharp at the new scale. A minimap shows where you are; the magnifier
 * button flies to a region that is still empty (in Numery: one with the chosen number).
 * Detailed pictures (`det`, games/kolorowanka-pics.js): hundreds of small regions and thinner lines, zoom up to
 * 16x. Mandalas and fractals have a detailed variant (id + '-s', its own work slot, free when the simple one is
 * owned); the "Szczegółowe" pack has new ones.
 *
 * Content: picture packs (PACKS), each picture 40 ★ once (a few are free), procedural mandalas (seeded, so a
 * gallery entry rebuilds them from the id), fractals (FRACTALS, built from rules) and "Obrazek dnia", a new free
 * mandala every day (every 3rd day a fractal in new colours).
 * Modes: free coloring; "Numery" (color by number: every region of the new packs has a reference colour,
 * `Q(key, path)`; optional tiny sums instead of numbers); "Połącz kropki" (pictures with `dots`: connect the
 * numbers, then color); "Rysuj" (blank pages for drawing and stamps). "Gotowe" puts the picture into the
 * gallery (region colors as one char each + compact brush strokes and stamps, no images stored); a finished
 * picture comes alive (items wrapped in `A(anim, ...)` move: spin, bob, sway, drift...).
 * Save (naukagry.kolorowanka): own, work {id: {c, s, t}}, gal [{p, c, s, t, d, n}], fin, cnt (as before) +
 * num {id: colors} (color-by-number progress), nd {id: times done}, dots {id: 1}, dd (day of the last
 * finished "Obrazek dnia"), opt {math}. Every new field is optional, so old saves load unchanged.
 */
(function () {
  'use strict';

  var INK = '#1d2f6f', GOLD = '#e3a008', LVL = '#7a4fc4', MUTED = '#5a6690';
  var FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var PRICE = 40, FIN = 0.75, MAXGAL = 60, MAXPTS = 4000, GALPTS = 1200, ZMAX = 8, ZDET = 16;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var testEd = null;   // the mounted game's insides, for browser tests (_test.ed())

  // ---------- colors and patterns ----------
  var PAL = ['#e2533f', '#f47b2a', '#f9c623', '#fff08a', '#a8d94a', '#3fae5f', '#1f7a4a', '#36c2b4', '#8fd3f4', '#3f86d8', '#2c3f9e',
    '#8a5cd0', '#c9a7ef', '#f7a8c8', '#e8459a', '#ffd3b0', '#c98a52', '#8a5a33', '#a0a8b8', '#3a3a48', '#ffffff', '#f2e6c9'];
  var NP = PAL.length;
  var PATS = ['zwykły', 'kropki', 'paski', 'kratka', 'serca', 'gwiazdki', 'tęcza', 'brokat', 'cień', 'fale'];
  var RB = 6, GL = 7, SH = 8, NPAT = PATS.length; // rainbow ignores the color; glitter, shading
  var RAINBOW = ['#e2533f', '#f47b2a', '#f9c623', '#3fae5f', '#36c2b4', '#3f86d8', '#8a5cd0'];
  // color names for "Numery" (Polish + English, a light link to Angielski)
  var CNAME = [['czerwony', 'red'], ['pomarańczowy', 'orange'], ['żółty', 'yellow'], ['jasnożółty', 'light yellow'], ['jasnozielony', 'light green'],
    ['zielony', 'green'], ['ciemnozielony', 'dark green'], ['turkusowy', 'turquoise'], ['błękitny', 'light blue'], ['niebieski', 'blue'], ['granatowy', 'navy blue'],
    ['fioletowy', 'purple'], ['liliowy', 'lilac'], ['różowy', 'pink'], ['malinowy', 'magenta'], ['brzoskwiniowy', 'peach'], ['jasnobrązowy', 'light brown'],
    ['brązowy', 'brown'], ['szary', 'grey'], ['czarny', 'black'], ['biały', 'white'], ['kremowy', 'cream']];
  // reference colour keys (Q items) -> PAL index
  var KEYS = 'roylgGdtsbnpvkmhuBaxwc';

  function hexMix(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    var g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    var bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }

  // ---------- geometry helpers (picture space 0..400) ----------
  function f(n) { return Math.round(n * 10) / 10; }
  function P(a) { var s = 'M' + f(a[0]) + ' ' + f(a[1]); for (var i = 2; i < a.length; i += 2) s += 'L' + f(a[i]) + ' ' + f(a[i + 1]); return s + 'Z'; }
  function el(cx, cy, rx, ry) {
    if (ry == null) ry = rx;
    return 'M' + f(cx - rx) + ' ' + f(cy) + 'A' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(cx + rx) + ' ' + f(cy) + 'A' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(cx - rx) + ' ' + f(cy) + 'Z';
  }
  var ci = el;
  function rc(x, y, w, h, r) {
    r = Math.min(r || 0, w / 2, h / 2);
    if (!r) return P([x, y, x + w, y, x + w, y + h, x, y + h]);
    var a = 'A' + r + ' ' + r + ' 0 0 1 ';
    return 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + a + (x + w) + ' ' + (y + r) + 'V' + (y + h - r) + a + (x + w - r) + ' ' + (y + h) +
      'H' + (x + r) + a + x + ' ' + (y + h - r) + 'V' + (y + r) + a + (x + r) + ' ' + y + 'Z';
  }
  function polar(cx, cy, r, a) { return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function star(cx, cy, ro, ri, n, rot) {
    n = n || 5; rot = rot == null ? -Math.PI / 2 : rot;
    var pts = [];
    for (var i = 0; i < n * 2; i++) { var p = polar(cx, cy, i % 2 ? ri : ro, rot + i * Math.PI / n); pts.push(p[0], p[1]); }
    return P(pts);
  }
  // rounded petals, each kept inside its own wedge (no self-crossing)
  function flower(cx, cy, ri, ro, n, rot) {
    rot = rot == null ? -Math.PI / 2 : rot;
    var st = Math.PI * 2 / n, s = '';
    for (var i = 0; i < n; i++) {
      var a0 = rot + i * st - st / 2, a1 = a0 + st;
      var p0 = polar(cx, cy, ri, a0), c1 = polar(cx, cy, ro * 1.33, a0 + st * 0.02), c2 = polar(cx, cy, ro * 1.33, a1 - st * 0.02), p1 = polar(cx, cy, ri, a1);
      if (!i) s = 'M' + f(p0[0]) + ' ' + f(p0[1]);
      s += 'C' + f(c1[0]) + ' ' + f(c1[1]) + ' ' + f(c2[0]) + ' ' + f(c2[1]) + ' ' + f(p1[0]) + ' ' + f(p1[1]);
    }
    return s + 'Z';
  }
  // bumps between points listed clockwise on screen bulge outwards
  function bumps(pts, k, close) {
    var s = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], r = Math.hypot(b[0] - a[0], b[1] - a[1]) * k;
      s += 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + f(b[0]) + ' ' + f(b[1]);
    }
    return s + (close || 'Z');
  }
  function cloud(x, y, w) {
    return bumps([[x, y], [x + w * 0.1, y - w * 0.24], [x + w * 0.36, y - w * 0.4], [x + w * 0.66, y - w * 0.36], [x + w * 0.9, y - w * 0.2], [x + w, y]], 0.6);
  }
  function blob(cx, cy, r, n, rot) {
    var pts = [];
    for (var i = 0; i <= n; i++) pts.push(polar(cx, cy, r, (rot || 0) + i * Math.PI * 2 / n));
    return bumps(pts, 0.62);
  }
  function spikes(cx, cy, rx, ry, n, k, a0, a1) {
    var pts = [];
    for (var i = 0; i <= n * 2; i++) {
      var t = a0 + (a1 - a0) * i / (n * 2), rf = i % 2 ? 1 + k : 1;
      pts.push(cx + rx * rf * Math.cos(t), cy + ry * rf * Math.sin(t));
    }
    return P(pts);
  }
  function heart(cx, cy, s) {
    return 'M' + f(cx) + ' ' + f(cy + s * 0.9) + 'C' + f(cx - s * 1.5) + ' ' + f(cy) + ' ' + f(cx - s * 0.9) + ' ' + f(cy - s * 1.1) + ' ' + f(cx) + ' ' + f(cy - s * 0.4) +
      'C' + f(cx + s * 0.9) + ' ' + f(cy - s * 1.1) + ' ' + f(cx + s * 1.5) + ' ' + f(cy) + ' ' + f(cx) + ' ' + f(cy + s * 0.9) + 'Z';
  }
  function leaf(x1, y1, x2, y2, w) {
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, px = -dy / l * w * 1.4, py = dx / l * w * 1.4;
    return 'M' + f(x1) + ' ' + f(y1) + 'Q' + f(mx + px) + ' ' + f(my + py) + ' ' + f(x2) + ' ' + f(y2) + 'Q' + f(mx - px) + ' ' + f(my - py) + ' ' + f(x1) + ' ' + f(y1) + 'Z';
  }
  function arcBand(cx, cy, ro, ri) {
    return 'M' + (cx - ro) + ' ' + cy + 'A' + ro + ' ' + ro + ' 0 0 1 ' + (cx + ro) + ' ' + cy + 'L' + (cx + ri) + ' ' + cy + 'A' + ri + ' ' + ri + ' 0 0 0 ' + (cx - ri) + ' ' + cy + 'Z';
  }
  function bow(cx, cy, s) { return P([cx, cy, cx - s, cy - s * 0.7, cx - s, cy + s * 0.7]) + P([cx, cy, cx + s, cy - s * 0.7, cx + s, cy + s * 0.7]); }
  function icing(x, y, w, h, n) {
    var s = 'M' + x + ' ' + (y + h) + 'V' + (y + 8) + 'Q' + x + ' ' + y + ' ' + (x + 8) + ' ' + y + 'H' + (x + w - 8) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + 8) + 'V' + (y + h);
    var sw = w / n;
    for (var i = n; i > 0; i--) s += 'Q' + f(x + i * sw - sw / 2) + ' ' + f(y + h * 2.3) + ' ' + f(x + (i - 1) * sw) + ' ' + (y + h);
    return s + 'Z';
  }
  function flame(cx, cy, s) {
    return 'M' + cx + ' ' + f(cy - s * 1.7) + 'Q' + f(cx + s * 1.2) + ' ' + f(cy - s * 0.2) + ' ' + f(cx + s * 0.9) + ' ' + f(cy + s * 0.4) + 'Q' + f(cx + s * 0.6) + ' ' + f(cy + s) + ' ' + cx + ' ' + f(cy + s) +
      'Q' + f(cx - s * 0.6) + ' ' + f(cy + s) + ' ' + f(cx - s * 0.9) + ' ' + f(cy + s * 0.4) + 'Q' + f(cx - s * 1.2) + ' ' + f(cy - s * 0.2) + ' ' + cx + ' ' + f(cy - s * 1.7) + 'Z';
  }
  function rays(cx, cy, r1, r2, n) {
    var s = '';
    for (var i = 0; i < n; i++) { var a = i * Math.PI * 2 / n + 0.2, p = polar(cx, cy, r1, a), q = polar(cx, cy, r2, a); s += 'M' + f(p[0]) + ' ' + f(p[1]) + 'L' + f(q[0]) + ' ' + f(q[1]); }
    return s;
  }
  function crenel(x0, x1, yTop, yBot, mw) {
    var pts = [x0, yBot, x0, yTop - 16], x = x0, up = true;
    while (x < x1 - 0.5) { var nx = Math.min(x1, x + mw); pts.push(nx, up ? yTop - 16 : yTop); if (nx < x1) pts.push(nx, up ? yTop : yTop - 16); x = nx; up = !up; }
    pts.push(x1, yBot);
    return P(pts);
  }

  // item kinds: r = region (tap to color), l = ink line, k = ink fill, w = fixed white (shine)
  function R(d, e) { return e ? ['r', d, 'e'] : ['r', d]; }
  function L(d) { return ['l', d]; }
  function K(d) { return ['k', d]; }
  function W(d) { return ['w', d]; }
  function eye(x, y, r) { return [K(ci(x, y, r)), W(ci(x - r * 0.35, y - r * 0.38, r * 0.36))]; }
  function flat(a) { var o = []; a.forEach(function (x) { if (Array.isArray(x[0])) o.push.apply(o, x); else o.push(x); }); return o; }
  // region with a reference colour (KEYS), used by "Numery"
  function Q(k, d, e) { var it = R(d, e); it.c = k; return it; }
  // items that move together when the finished picture comes alive (anim: spin, spinr, bob, hop, sway, drift,
  // swim, pulse, wiggle, fly, twinkle); only tags, so the region order and the saves never change
  function A(anim) { var tag = { n: anim }, o = flat([].slice.call(arguments, 1)); o.forEach(function (x) { x.a = tag; }); return o; }
  // rotated ellipse (deg)
  function ell(cx, cy, rx, ry, deg) {
    var t = deg * Math.PI / 180, dx = rx * Math.cos(t), dy = rx * Math.sin(t);
    return 'M' + f(cx - dx) + ' ' + f(cy - dy) + 'A' + rx + ' ' + ry + ' ' + deg + ' 1 0 ' + f(cx + dx) + ' ' + f(cy + dy) + 'A' + rx + ' ' + ry + ' ' + deg + ' 1 0 ' + f(cx - dx) + ' ' + f(cy - dy) + 'Z';
  }

  // ---------- pictures ----------
  var PICS = [
    { id: 'jez', name: 'Jeżyk na łące', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(335, 65, 40, 56, 10)), R(ci(335, 65, 31))),
        A('drift', R(cloud(30, 140, 130)), R(cloud(196, 108, 100))),
        R('M0 228Q95 172 195 214Q295 178 400 218V400H0Z'),
        R(rc(322, 254, 20, 34, 6)), R('M296 262Q330 210 366 262Z'), R(ci(318, 249, 5)), R(ci(341, 239, 5.5)),
        R('M0 290Q120 266 230 284Q320 298 400 280V400H0Z'),
        A('bob', R(spikes(185, 332, 92, 72, 13, 0.2, Math.PI, Math.PI * 2)),
        R(el(150, 340, 18, 9)), R(el(214, 340, 18, 9)),
        R(ci(256, 274, 11)),
        R('M238 296Q268 258 304 284Q326 300 348 316Q330 340 292 344Q252 348 240 330Z'),
        eye(292, 302, 6), K(ci(347, 315, 7)), L('M322 332Q330 336 338 330'),
        R(ci(172, 270, 20)), L('M172 250Q173 242 178 237'), R(leaf(176, 246, 198, 236, 6))),
        A('sway', L('M55 338V378'), R(leaf(55, 362, 80, 350, 7)), R(flower(55, 318, 9, 24, 5)), R(ci(55, 318, 9))),
        A('sway', L('M370 345V384'), R(flower(370, 332, 7, 19, 5)), R(ci(370, 332, 7))),
        L('M100 384V398'), R(flower(100, 374, 6, 15, 6)), R(ci(100, 374, 6)),
        L('M18 398l5-14l5 14M246 398l5-12l5 12M300 396l4-12l4 12M326 400l5-14l5 14')
      ];
    } },
    { id: 'kot', name: 'Kotek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(rc(0, 300, 400, 100)), R(el(200, 352, 175, 34)),
        R(rc(250, 40, 120, 112, 8)), R(rc(262, 52, 45, 40, 3)), R(rc(313, 52, 45, 40, 3)), R(rc(262, 98, 45, 42, 3)), R(rc(313, 98, 45, 42, 3)),
        R(rc(36, 56, 112, 84, 6)), R(rc(48, 68, 88, 60, 3)), R(heart(92, 100, 15)),
        A('wiggle', R('M246 330Q318 336 314 270Q311 246 326 242Q342 242 338 262Q344 344 252 350Z')),
        A('wiggle', R(P([146, 178, 150, 104, 196, 140])), R(P([254, 178, 250, 104, 204, 140])),
        R(P([158, 160, 158, 124, 184, 142])), R(P([242, 160, 242, 124, 216, 142])),
        R('M136 342Q124 250 200 232Q276 250 264 342Z'), R(el(200, 302, 34, 36)),
        R(rc(158, 236, 84, 14, 7)), R(ci(200, 256, 8)),
        R(ci(200, 186, 56)),
        R(el(178, 180, 13, 15)), R(el(222, 180, 13, 15)), K(el(178, 183, 5, 10)), K(el(222, 183, 5, 10)), W(ci(175, 176, 3)), W(ci(219, 176, 3)),
        R(P([191, 204, 209, 204, 200, 214])),
        L('M200 214Q193 225 184 219M200 214Q207 225 216 219'),
        L('M168 208L130 202M168 214L132 220M232 208L270 202M232 214L268 220')),
        R(el(176, 340, 21, 12)), R(el(224, 340, 21, 12)), L('M170 335v8M181 335v8M219 335v8M230 335v8'),
        A('hop', L('M118 346Q150 372 158 350'), R(ci(88, 330, 34))),
        L('M62 312Q92 330 104 362M74 302Q104 322 118 350M60 342Q80 346 90 364')
      ];
    } },
    { id: 'akw', name: 'Akwarium', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(rc(0, 334, 400, 66)), R(rc(30, 44, 340, 280, 14)),
        R('M33 274Q120 258 200 270Q290 282 367 264V310Q367 321 356 321H44Q33 321 33 310Z'),
        A('sway', R('M70 272Q54 220 74 182Q90 150 78 118Q102 150 94 186Q80 226 92 272Z')),
        A('sway', R('M318 270Q306 230 322 196Q336 168 326 140Q348 168 340 200Q330 234 340 270Z')),
        R('M236 278Q246 240 276 242Q308 246 312 280Z'),
        R(star(128, 292, 22, 10, 5)),
        R('M328 302Q346 270 364 302Z'), L('M346 302L338 286M346 302V280M346 302L354 286'),
        A('swim', R('M150 122Q166 94 190 125Z'), R(P([112, 150, 82, 122, 82, 178])), R(el(162, 150, 52, 32)),
        R('M156 120Q170 150 156 180Q168 183 180 180Q192 150 178 120Q166 117 156 120Z'),
        eye(194, 142, 6), L('M210 158Q203 163 196 160')),
        A('swim', R(P([316, 108, 342, 92, 342, 124])), R(el(290, 108, 30, 19)), eye(276, 103, 4)),
        A('swim', R(P([270, 208, 290, 196, 290, 220])), R(el(250, 208, 22, 14)), eye(240, 205, 3)),
        A('bob', R(ci(214, 98, 8)), R(ci(224, 76, 6)), R(ci(212, 59, 5))),
        R(rc(22, 32, 356, 16, 6))
      ];
    } },
    { id: 'lat', name: 'Latawiec', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(334, 66, 38, 52, 10)), R(ci(334, 66, 29))),
        A('drift', R(cloud(216, 178, 110)), R(cloud(0, 236, 80))),
        L('M232 70q8-8 16 0q8-8 16 0M268 104q6-6 12 0q6-6 12 0'),
        R(rc(48, 238, 14, 50, 3)), R(blob(55, 220, 30, 8)),
        R('M0 300Q100 236 220 300V400H0Z'),
        R('M140 330Q280 250 400 296V400H140Z'),
        L('M130 206Q240 236 342 206'),
        L('M292 262V282M308 262V282'), R(el(289, 284, 8, 4)), R(el(311, 284, 8, 4)),
        R(P([284, 214, 316, 214, 332, 264, 268, 264])), L('M316 222L342 206M284 222L268 240'),
        R(ci(279, 190, 7)), R(ci(321, 190, 7)), R(ci(300, 196, 18)),
        R('M281 196Q280 172 300 172Q321 172 319 196Q314 182 300 182Q286 182 281 196Z'),
        K(ci(294, 199, 2)), K(ci(306, 199, 2)), L('M295 206Q300 210 305 206'),
        A('wiggle', L('M130 206Q112 236 134 262Q156 288 138 318'),
        R(P([130, 36, 184, 104, 130, 104])), R(P([184, 104, 130, 206, 130, 104])), R(P([130, 206, 76, 104, 130, 104])), R(P([76, 104, 130, 36, 130, 104])),
        R(bow(122, 235, 11)), R(bow(146, 289, 11)), R(bow(138, 318, 11))),
        A('sway', L('M200 344V362'), R(flower(200, 334, 6, 16, 5)), R(ci(200, 334, 6))),
        A('sway', L('M370 334V354'), R(flower(370, 322, 6, 15, 5)), R(ci(370, 322, 6)))
      ];
    } },
    { id: 'ogr', name: 'Ogródek', build: function () {
      var it = [R(rc(0, 0, 400, 400)), A('spin', L(rays(62, 62, 38, 52, 10)), R(ci(62, 62, 29))), A('drift', R(cloud(238, 104, 120))),
        R(rc(0, 232, 400, 14)), R(rc(0, 292, 400, 14))];
      for (var i = 0; i < 5; i++) { var x = 12 + i * 80; it.push(R('M' + x + ' 336V204L' + (x + 17) + ' 186L' + (x + 34) + ' 204V336Z')); }
      return it.concat([
        A('sway', R(rc(118, 170, 9, 170, 4)), R(leaf(126, 262, 168, 238, 12)), R(flower(122, 160, 20, 46, 12)), R(ci(122, 160, 20))),
        A('sway', R(rc(287, 230, 7, 100, 3)), R(leaf(291, 300, 260, 262, 10)), R('M266 236V204L278 218L290 200L302 218L314 204V236Q290 262 266 236Z')),
        R('M0 322Q200 300 400 322V400H0Z'),
        R('M206 314Q230 272 254 314L245 314Q230 288 215 314Z'), R(rc(200, 310, 60, 52, 8)), R(P([258, 326, 300, 296, 307, 303, 260, 342])),
        A('swim', R('M310 388Q308 372 322 372L372 374Q388 376 388 388Z'), R(ci(348, 362, 22)),
        L('M348 362m-4 0a4 4 0 1 1 8 0a8 8 0 1 1 -16 0a13 13 0 1 1 26 0'), L('M374 376L380 356M382 378L392 360'), K(ci(380, 355, 2.5)), K(ci(392, 359, 2.5))),
        R(rc(98, 338, 8, 14, 2)), R(el(102, 370, 32, 22)), L('M102 350Q90 370 102 392M102 350Q114 370 102 392M84 356Q76 370 84 386M120 356Q128 370 120 386'),
        A('fly', R(el(189, 114, 11, 8)), R(el(211, 114, 11, 8)), L('M200 106V126M200 108L194 99M200 108L206 99'))
      ]);
    } },
    { id: 'dom', name: 'Domek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(60, 58, 36, 50, 10)), R(ci(60, 58, 27))), A('drift', R(cloud(150, 96, 90))),
        A('bob', R(ci(280, 72, 10)), R(ci(298, 50, 13))),
        A('wiggle', R(rc(334, 236, 16, 84, 3)), R(blob(342, 204, 40, 9)), R(ci(326, 196, 7)), R(ci(358, 212, 7)), R(ci(338, 228, 7))),
        R('M0 316Q200 294 400 316V400H0Z'),
        R(rc(250, 92, 30, 70, 2)), R(rc(80, 184, 220, 150)), R(P([58, 190, 190, 82, 322, 190])),
        R(ci(190, 148, 16)), L('M190 132V164M174 148H206'),
        R('M166 334V272Q190 244 214 272V334Z'), K(ci(205, 302, 3.5)),
        R(rc(88, 216, 14, 52, 2)), R(rc(150, 216, 14, 52, 2)), R(rc(102, 216, 48, 52, 2)), L('M126 216V268M102 242H150'),
        R(rc(216, 216, 14, 52, 2)), R(rc(278, 216, 14, 52, 2)), R(rc(230, 216, 48, 52, 2)), L('M254 216V268M230 242H278'),
        R('M170 334H210L244 400H136Z'),
        A('sway', L('M98 360V380'), R(flower(98, 352, 5, 13, 5)), R(ci(98, 352, 5))),
        A('sway', L('M284 362V384'), R(flower(284, 354, 5, 13, 5)), R(ci(284, 354, 5)))
      ];
    } },
    { id: 'jed', name: 'Jednorożec', build: function () {
      // a leg: slimmer at the knee, a little wider hoof; dx leans the lower leg, so the outer legs stand apart
      function leg(x, y, h, dx) {
        var k = y + h * 0.55, hy = y + h - 13, b = y + h;
        return 'M' + x + ' ' + y + 'H' + (x + 18) + 'Q' + f(x + 18) + ' ' + f(k - 12) + ' ' + f(x + 16.5 + dx / 2) + ' ' + f(k) + 'L' + f(x + 17 + dx) + ' ' + hy +
          'L' + f(x + 18.5 + dx) + ' ' + (b - 4) + 'Q' + f(x + 18.5 + dx) + ' ' + b + ' ' + f(x + 9 + dx) + ' ' + b + 'Q' + f(x - 0.5 + dx) + ' ' + b + ' ' + f(x - 0.5 + dx) + ' ' + (b - 4) +
          'L' + f(x + 1 + dx) + ' ' + hy + 'L' + f(x + 1.5 + dx / 2) + ' ' + f(k) + 'Q' + x + ' ' + f(k - 12) + ' ' + x + ' ' + y + 'Z';
      }
      function hoof(x, y, h, dx) { return 'M' + f(x + 1 + dx) + ' ' + (y + h - 13) + 'H' + f(x + 17 + dx); }
      return [
        R(rc(0, 0, 400, 400)),
        R(arcBand(200, 330, 190, 168)), R(arcBand(200, 330, 168, 146)), R(arcBand(200, 330, 146, 124)), R(arcBand(200, 330, 124, 102)),
        A('twinkle', R(star(60, 70, 14, 6)), R(star(336, 52, 12, 5)), R(star(374, 136, 9, 4))),
        A('drift', R(cloud(-8, 322, 100)), R(cloud(308, 322, 100))),
        R('M0 316Q200 296 400 316V400H0Z'),
        A('hop', R(leg(136, 286, 72, -6)), R(leg(166, 292, 68, -1)), R(leg(206, 292, 68, 1)), R(leg(236, 286, 72, 6)),
        L(hoof(136, 286, 72, -6) + hoof(166, 292, 68, -1) + hoof(206, 292, 68, 1) + hoof(236, 286, 72, 6)),
        R('M120 262Q80 252 78 292Q76 322 56 334Q100 342 112 306Q118 286 130 280Z'),
        R('M226 256Q238 212 260 178L300 196Q282 230 266 282Z'),
        R(el(192, 268, 76, 44)),
        R(P([296, 152, 318, 98, 314, 158])), R(P([274, 154, 280, 126, 294, 150])),
        R('M258 166Q286 142 318 158Q346 172 342 194Q338 214 310 212Q284 210 266 200Q252 186 258 166Z'),
        L('M301 140L313 135M304 126L315 121M308 112L316 108'),
        R('M262 160Q236 154 232 188Q218 200 222 226Q208 242 220 266Q236 244 244 218Q256 202 268 184Z'),
        L('M298 176Q306 184 314 176M300 179l-3 4M306 182v5M312 179l3 4'),
        R(el(318, 194, 7, 5)), K(ci(334, 190, 2.5)), L('M322 203Q328 206 334 201')),
        A('sway', L('M60 370V392'), R(flower(60, 362, 6, 16, 5)), R(ci(60, 362, 6))),
        A('sway', L('M336 372V394'), R(flower(336, 364, 6, 16, 5)), R(ci(336, 364, 6)))
      ];
    } },
    { id: 'rak', name: 'Rakieta', build: function () {
      return [
        R(rc(0, 0, 400, 400)),
        A('twinkle', R(star(40, 186, 10, 4)), R(star(118, 40, 8, 3.5)), R(star(262, 36, 9, 4)), R(star(372, 210, 10, 4)), R(star(58, 330, 9, 4))),
        R(ci(70, 82, 30)), R(ci(60, 74, 7)), R(ci(82, 96, 5)),
        R(ci(316, 324, 56)), R(el(316, 324, 96, 22) + el(316, 324, 70, 12), 'e'),
        A('fly', R('M286 118Q306 82 326 118Z'), R(el(306, 120, 40, 12)), R(ci(286, 121, 4)), R(ci(306, 125, 4)), R(ci(326, 121, 4))),
        A('bob', R('M150 236L112 296V322L150 300Z'), R('M210 236L248 296V322L210 300Z'),
        R('M162 312Q168 356 180 382Q192 356 198 312Z'), R('M170 312Q174 340 180 354Q186 340 190 312Z'),
        R(rc(158, 298, 44, 16, 3)),
        R('M150 304V170Q150 112 180 70Q210 112 210 170V304Z'),
        R('M152 150Q156 106 180 70Q204 106 208 150Q180 158 152 150Z'),
        R(rc(150, 252, 60, 14)),
        R(ci(180, 196, 20)), R(ci(180, 196, 13)), W(ci(175, 191, 3.5)))
      ];
    } },
    { id: 'zam', name: 'Zamek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('drift', R(cloud(16, 92, 100)), R(cloud(286, 60, 96))),
        R(rc(160, 110, 80, 110)), R(P([150, 112, 200, 40, 250, 112])), L('M200 40V16'), A('wiggle', R(P([200, 16, 226, 23, 200, 30]))),
        R('M190 162V148Q200 134 210 148V162Z'),
        R(rc(40, 170, 70, 170)), R(P([30, 172, 75, 96, 120, 172])), L('M75 96V72'), A('wiggle', R(P([75, 72, 99, 79, 75, 86]))),
        R(rc(290, 170, 70, 170)), R(P([280, 172, 325, 96, 370, 172])), L('M325 96V72'), A('wiggle', R(P([325, 72, 349, 79, 325, 86]))),
        R('M64 238V222Q75 208 86 222V238Z'), R('M314 238V222Q325 208 336 222V238Z'),
        R(crenel(110, 290, 206, 340, 20)),
        R('M172 340V284Q200 252 228 284V340Z'), L('M186 274V340M200 268V340M214 274V340M172 300H228M172 320H228'),
        R('M128 262V248Q138 236 148 248V262Z'), R('M252 262V248Q262 236 272 248V262Z'),
        R('M0 330Q200 306 400 330V400H0Z'),
        R('M178 326H222L262 400H138Z'),
        R(blob(30, 352, 26, 7)), R(blob(372, 354, 26, 7))
      ];
    } },
    { id: 'mot', name: 'Motyl', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('twinkle', R(heart(60, 62, 16)), R(heart(342, 70, 13)), R(heart(354, 236, 10))),
        R('M0 352Q200 328 400 352V400H0Z'),
        A('sway', L('M70 336V394M330 340V394'), R(flower(70, 324, 10, 28, 6)), R(ci(70, 324, 10)), R(flower(330, 328, 9, 25, 5)), R(ci(330, 328, 9))),
        A('fly', R('M196 212Q128 220 108 270Q106 318 158 310Q190 292 198 232Z'), R('M204 212Q272 220 292 270Q294 318 242 310Q210 292 202 232Z'),
        R('M196 190Q120 72 66 118Q34 168 88 208Q140 226 196 206Z'), R('M204 190Q280 72 334 118Q366 168 312 208Q260 226 204 206Z'),
        R(ci(118, 150, 22)), R(ci(282, 150, 22)), R(ci(160, 190, 10)), R(ci(240, 190, 10)),
        R(ci(148, 274, 14)), R(ci(252, 274, 14)),
        R(el(200, 214, 11, 64)),
        L('M195 132Q184 102 170 96M205 132Q216 102 230 96'), K(ci(170, 96, 4.5)), K(ci(230, 96, 4.5)),
        R(ci(200, 144, 15)), K(ci(195, 142, 2)), K(ci(205, 142, 2)), L('M195 149Q200 153 205 149'))
      ];
    } },
    { id: 'sta', name: 'Statek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(70, 70, 38, 52, 10)), R(ci(70, 70, 29))), A('drift', R(cloud(170, 96, 110)), R(cloud(300, 150, 80))),
        L('M250 50q8-8 16 0q8-8 16 0M118 150q6-6 12 0q6-6 12 0'),
        R('M300 254Q345 226 392 254Z'), R('M342 242Q346 214 338 190L345 188Q354 212 350 242Z'),
        R(leaf(342, 190, 308, 200, 8)), R(leaf(342, 190, 376, 198, 8)), R(leaf(342, 190, 336, 160, 7)),
        R('M0 252Q25 242 50 252T100 252T150 252T200 252T250 252T300 252T350 252T400 252V400H0Z'),
        A('wiggle', R(rc(198, 86, 8, 196, 3)), R(P([196, 98, 196, 262, 104, 262])), R(P([210, 116, 210, 262, 290, 262])), R(P([206, 86, 240, 96, 206, 106])),
        R('M86 278H324L292 334H118Z'), R('M95 290H315L307 304H103Z'), R(ci(150, 318, 7)), R(ci(205, 318, 7)), R(ci(260, 318, 7))),
        R('M0 322Q25 306 50 322T100 322T150 322T200 322T250 322T300 322T350 322T400 322V400H0Z'),
        A('swim', R(P([96, 360, 112, 349, 112, 371])), R(el(80, 360, 17, 10)), K(ci(71, 357, 2.2))),
        L('M220 372q10-8 20 0q10-8 20 0M318 356q10-8 20 0M150 390q10-8 20 0')
      ];
    } },
    { id: 'tor', name: 'Tort urodzinowy', build: function () {
      var it = [R(rc(0, 0, 400, 400)), L('M0 20Q200 60 400 20')];
      [0.1, 0.3, 0.5, 0.7, 0.9].forEach(function (t) { var x = 400 * t, y = 20 + 80 * t * (1 - t); it.push(R(P([x - 17, y, x + 17, y, x, y + 32]))); });
      return it.concat([
        A('bob', L('M50 144Q62 190 46 232M352 132Q340 176 356 220'), R(el(50, 108, 28, 34)), K(P([44, 141, 56, 141, 50, 148])), R(el(352, 98, 26, 32)), K(P([346, 129, 358, 129, 352, 136]))),
        R(rc(0, 330, 400, 70)), R(el(200, 334, 160, 20)),
        R(rc(80, 244, 240, 92, 10)), R(icing(80, 242, 240, 18, 6)),
        R(ci(118, 302, 8)), R(ci(172, 308, 8)), R(ci(228, 308, 8)), R(ci(282, 302, 8)),
        R(rc(120, 170, 160, 78, 10)), R(icing(120, 168, 160, 16, 4)), R(heart(162, 218, 10)), R(heart(238, 218, 10)),
        L('M157 116v-8M200 108v-8M243 116v-8'),
        R(rc(150, 116, 14, 54, 3)), R(rc(193, 108, 14, 62, 3)), R(rc(236, 116, 14, 54, 3)),
        A('pulse', R(flame(157, 98, 8))), A('pulse', R(flame(200, 90, 8))), A('pulse', R(flame(243, 98, 8)))
      ]);
    } },
    { id: 'sow', name: 'Sowa w nocy', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(ci(322, 80, 38)), A('twinkle', R(star(60, 60, 11, 5)), R(star(104, 36, 8, 3.5)), R(star(64, 196, 9, 4)), R(star(362, 196, 9, 4))),
        R('M0 296Q200 280 400 306V330Q200 306 0 322Z'),
        R(leaf(60, 304, 28, 272, 10)), R(leaf(334, 312, 364, 284, 10)), R(leaf(380, 318, 398, 346, 8)),
        A('wiggle', R(P([134, 152, 122, 98, 172, 124])), R(P([266, 152, 278, 98, 228, 124])),
        R('M200 112Q288 112 284 228Q280 312 200 312Q120 312 116 228Q112 112 200 112Z'),
        R(el(200, 254, 50, 50)),
        L('M184 234q6 6 12 0M204 234q6 6 12 0M174 254q6 6 12 0M194 254q6 6 12 0M214 254q6 6 12 0M184 274q6 6 12 0M204 274q6 6 12 0'),
        R('M124 186Q92 246 132 300Q148 262 142 200Z'), R('M276 186Q308 246 268 300Q252 262 258 200Z'),
        R(ci(166, 178, 30)), R(ci(234, 178, 30)), R(ci(166, 180, 16)), R(ci(234, 180, 16)),
        K(ci(166, 181, 8)), K(ci(234, 181, 8)), W(ci(162, 177, 3)), W(ci(230, 177, 3)),
        R(P([190, 198, 210, 198, 200, 218])),
        R('M174 302q-6 12 0 14q4-6 6 0q4-6 6 0q6-2 0-14Z'), R('M214 302q-6 12 0 14q4-6 6 0q4-6 6 0q6-2 0-14Z'))
      ];
    } },
    { id: 'din', name: 'Dinozaur', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(60, 60, 36, 50, 10)), R(ci(60, 60, 27))),
        R(P([280, 290, 346, 136, 378, 136, 400, 187, 400, 290])), R('M346 136H378L374 162Q367 153 361 168Q354 155 349 161Z'), A('bob', R(blob(362, 102, 20, 7))),
        R('M0 280Q200 264 400 284V400H0Z'),
        A('bob', R('M112 282Q50 290 16 336Q76 328 118 308Z'),
        R(rc(118, 300, 22, 64, 9)), R(rc(150, 306, 22, 60, 9)), R(rc(200, 306, 22, 60, 9)), R(rc(232, 300, 22, 64, 9)),
        R('M232 266Q244 190 264 148L298 158Q280 206 266 296Z'),
        R(P([118, 246, 130, 220, 142, 240])), R(P([148, 236, 160, 208, 172, 232])), R(P([184, 232, 196, 204, 208, 232])),
        R(el(184, 282, 88, 52)), R(ci(152, 272, 9)), R(ci(190, 258, 7)), R(ci(214, 292, 10)),
        R('M260 150Q262 122 296 122Q330 122 332 144Q332 164 300 166Q264 168 260 150Z'),
        eye(302, 138, 5), K(ci(326, 136, 2)), L('M310 154Q318 156 326 150')),
        R(leaf(370, 360, 338, 300, 12)), R(leaf(372, 362, 398, 296, 11))
      ];
    } },
    { id: 'pie', name: 'Piesek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(340, 60, 36, 50, 10)), R(ci(340, 60, 27))), A('drift', R(cloud(150, 104, 110))),
        R('M0 282Q200 258 400 284V400H0Z'),
        R(rc(30, 200, 120, 110)), R(P([14, 208, 90, 134, 166, 208])), R('M60 310V262Q90 230 120 262V310Z'), R(rc(66, 214, 48, 18, 5)),
        A('wiggle', R('M306 300Q352 292 356 248Q358 232 346 234Q336 236 338 252Q336 278 300 282Z')),
        A('bob', R(el(272, 300, 54, 48)), R(el(272, 314, 28, 30)),
        R(el(240, 346, 24, 13)), R(el(304, 346, 24, 13)), L('M232 340v8M246 340v8M296 340v8M310 340v8'),
        R(ci(270, 214, 46)),
        R('M236 182Q198 184 202 242Q212 256 226 240Q226 210 246 192Z'), R('M304 182Q342 184 338 242Q328 256 314 240Q314 210 294 192Z'),
        R('M262 244Q262 270 270 270Q278 270 278 244Z'),
        R(el(270, 240, 24, 16)), K(el(270, 232, 8, 5.5)), L('M270 237V246M256 246Q263 252 270 246Q277 252 284 246'),
        eye(254, 210, 6), eye(286, 210, 6),
        R(rc(238, 262, 64, 12, 6)), R(ci(270, 282, 8))),
        R('M110 346H186L178 374H118Z'), R(el(148, 346, 38, 8)),
        A('sway', L('M370 360V392'), R(flower(370, 350, 6, 16, 5)), R(ci(370, 350, 6))),
        A('sway', L('M30 362V392'), R(flower(30, 352, 6, 16, 5)), R(ci(30, 352, 6)))
      ];
    } },
    { id: 'zol', name: 'Żółw', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(64, 62, 36, 50, 10)), R(ci(64, 62, 27))), A('drift', R(cloud(220, 110, 120))),
        R('M0 276Q200 252 400 278V400H0Z'),
        A('swim', R(P([112, 270, 74, 292, 114, 290])),
        R(rc(126, 268, 34, 52, 13)), R(rc(256, 268, 34, 52, 13)),
        R('M290 268Q318 250 330 232L356 244Q340 272 304 286Z'),
        R(ci(354, 222, 30)), eye(362, 214, 5), L('M352 236Q364 244 376 234'), R(ci(372, 232, 5)),
        R('M106 280Q114 168 210 164Q306 168 314 280Z'),
        R(P([186, 196, 234, 196, 256, 232, 234, 266, 186, 266, 164, 232])),
        R(el(132, 248, 18, 16)), R(el(288, 248, 18, 16)), R(el(166, 192, 18, 13)), R(el(254, 192, 18, 13)),
        R(rc(96, 270, 228, 20, 10))),
        R('M40 330Q60 300 80 330Z'), R(rc(54, 330, 12, 22, 4)), R(ci(50, 318, 4)), R(ci(66, 314, 4)),
        A('sway', L('M300 380V350'), R(leaf(300, 366, 324, 352, 6)), R(flower(300, 340, 6, 16, 6)), R(ci(300, 340, 6))),
        A('sway', L('M180 384V360'), R(flower(180, 352, 5, 13, 5)), R(ci(180, 352, 5))),
        L('M20 398l5-14l5 14M236 398l5-12l5 12M372 396l4-12l4 12')
      ];
    } },
    { id: 'bie', name: 'Biedronka', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(338, 60, 36, 50, 10)), R(ci(338, 60, 27))),
        A('sway', L('M60 400V250'), R(flower(60, 226, 12, 32, 6)), R(ci(60, 226, 12))),
        A('sway', L('M352 400V280'), R(flower(352, 260, 10, 28, 5)), R(ci(352, 260, 10))),
        R(leaf(10, 390, 390, 300, 52)), L('M10 390Q200 330 390 300M120 356L150 322M200 342L220 300M270 326L300 290M150 360L196 372M226 340L276 352'),
        A('wiggle', L('M186 100Q174 66 150 58M214 100Q226 66 250 58'), K(ci(150, 58, 6)), K(ci(250, 58, 6)),
        R(ci(200, 132, 40)), R(ci(184, 120, 10)), R(ci(216, 120, 10)), K(ci(185, 122, 4.5)), K(ci(215, 122, 4.5)), L('M188 146Q200 154 212 146'),
        R('M198 140A86 86 0 0 0 198 312Z'), R('M202 140A86 86 0 0 1 202 312Z'),
        R(ci(160, 186, 16)), R(ci(144, 240, 14)), R(ci(172, 280, 13)), R(ci(240, 186, 16)), R(ci(256, 240, 14)), R(ci(228, 280, 13)),
        R(ci(176, 232, 10)), R(ci(224, 232, 10))),
        A('bob', R(el(40, 120, 10, 14)), R(el(370, 170, 9, 12)), R(el(120, 60, 8, 11)))
      ];
    } },
    { id: 'wie', name: 'Wieloryb', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(342, 58, 34, 48, 10)), R(ci(342, 58, 26))), A('drift', R(cloud(220, 120, 90)), R(cloud(10, 70, 80))),
        R('M0 240Q25 230 50 240T100 240T150 240T200 240T250 240T300 240T350 240T400 240V400H0Z'),
        A('bob', L('M140 160Q138 124 124 104M140 160Q142 120 160 96M140 160Q146 126 170 116'),
        R(el(120, 98, 10, 13)), R(el(160, 86, 10, 13)), R(el(178, 112, 9, 12))),
        A('swim', R('M290 256Q326 246 342 214Q328 192 334 176Q356 182 362 202Q378 186 398 192Q390 214 366 222Q346 262 304 280Z'),
        R('M60 246Q60 160 180 160Q290 160 312 240Q296 300 180 300Q60 300 60 246Z'),
        R('M66 262Q180 306 306 254Q290 298 180 300Q80 300 66 262Z'), L('M110 286L116 272M150 296L152 282M190 300L190 284M230 296L228 282M266 288L262 274'),
        R('M170 262Q200 284 224 314Q190 314 162 280Z'),
        eye(112, 220, 7), L('M70 248Q90 262 112 256')),
        R('M0 300Q25 288 50 300T100 300T150 300T200 300T250 300T300 300T350 300T400 300V400H0Z'),
        A('swim', R(P([332, 352, 348, 342, 348, 362])), R(el(314, 352, 20, 12)), K(ci(305, 349, 2.4))),
        A('swim', R(P([96, 368, 112, 358, 112, 378])), R(el(80, 368, 18, 11)), K(ci(71, 365, 2.2))),
        A('bob', R(ci(250, 340, 7)), R(ci(262, 322, 5))), R(star(180, 362, 18, 8))
      ];
    } },
    { id: 'lew', name: 'Lew', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(64, 60, 36, 50, 10)), R(ci(64, 60, 27))),
        R(rc(322, 150, 14, 140, 4)), R(cloud(270, 156, 120)),
        R('M0 286Q200 262 400 288V400H0Z'),
        A('wiggle', L('M262 330Q320 330 318 280'), R(blob(320, 270, 13, 6))),
        R(el(200, 312, 74, 54)), R(el(200, 326, 34, 36)),
        R(el(160, 360, 26, 14)), R(el(240, 360, 26, 14)), L('M152 354v10M166 354v10M232 354v10M246 354v10'),
        A('wiggle', R(flower(200, 180, 62, 84, 14)),
        R(ci(152, 130, 18)), R(ci(248, 130, 18)), R(ci(152, 130, 9)), R(ci(248, 130, 9)),
        R(ci(200, 182, 62)),
        R(el(186, 212, 18, 14)), R(el(214, 212, 18, 14)), R(P([188, 194, 212, 194, 200, 208])),
        L('M200 208V218M200 226Q208 232 214 226'),
        eye(176, 172, 7), eye(224, 172, 7)),
        L('M40 396l5-14l5 14M110 400l5-14l5 14M300 398l5-12l5 12M360 400l5-14l5 14')
      ];
    } },
    { id: 'aut', name: 'Samochód', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(340, 60, 36, 50, 10)), R(ci(340, 60, 27))), A('drift', R(cloud(40, 110, 110))),
        R('M0 240Q100 190 210 236Q300 200 400 230V300H0Z'),
        R(rc(26, 184, 12, 66, 3)), R(blob(32, 168, 26, 8)),
        R(rc(0, 296, 400, 104)), R(rc(30, 340, 60, 10, 4)), R(rc(170, 340, 60, 10, 4)), R(rc(310, 340, 60, 10, 4)),
        A('bob', R('M110 232L146 172H262L300 232Z'),
        R('M124 230L152 184H200V230Z'), R('M210 230V184H256L284 230Z'),
        R(rc(56, 226, 290, 74, 22)),
        L('M205 232V292M224 248h14'),
        R(el(340, 248, 9, 12)), R(rc(48, 252, 16, 16, 4)),
        R(rc(40, 282, 46, 14, 6)), R(rc(316, 282, 46, 14, 6)),
        R(ci(122, 300, 30)), R(ci(122, 300, 13)), R(ci(282, 300, 30)), R(ci(282, 300, 13)))
      ];
    } },
    { id: 'poc', name: 'Pociąg', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('drift', R(cloud(20, 100, 110)), R(cloud(150, 60, 80))),
        A('bob', R(ci(318, 136, 14)), R(ci(338, 104, 20)), R(ci(368, 68, 26))),
        R('M0 260Q200 236 400 262V400H0Z'),
        R(rc(0, 300, 400, 12)), L('M10 312V326M50 312V326M90 312V326M130 312V326M170 312V326M210 312V326M250 312V326M290 312V326M330 312V326M370 312V326'),
        R(rc(0, 324, 400, 76)),
        A('bob', R(rc(14, 206, 80, 70, 6)), R(rc(26, 218, 24, 22, 3)), R(rc(58, 218, 24, 22, 3)),
        R(rc(106, 206, 80, 70, 6)), R('M110 206Q130 176 146 196Q160 172 182 206Z'),
        R(rc(92, 254, 16, 8, 2)), R(rc(184, 254, 16, 8, 2)),
        R(P([304, 202, 336, 202, 330, 150, 310, 150])), R(rc(302, 140, 36, 14, 4)),
        R(rc(250, 202, 110, 74, 10)),
        R(P([360, 252, 386, 286, 360, 286])),
        R(rc(198, 168, 70, 108, 6)), R(rc(190, 156, 86, 16, 6)), R(rc(212, 184, 42, 36, 4)),
        R(ci(370, 228, 10)),
        R(ci(36, 286, 15)), R(ci(74, 286, 15)), R(ci(128, 286, 15)), R(ci(166, 286, 15)),
        R(ci(222, 280, 21)), R(ci(222, 280, 8)), R(ci(282, 286, 15)), R(ci(330, 286, 15)))
      ];
    } },
    { id: 'sml', name: 'Samolot', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(60, 60, 36, 50, 10)), R(ci(60, 60, 27))), A('drift', R(cloud(250, 90, 120)), R(cloud(20, 270, 110))),
        L('M150 60q8-8 16 0q8-8 16 0M184 90q6-6 12 0q6-6 12 0'),
        R('M0 344Q100 300 200 340Q300 310 400 336V400H0Z'),
        R(rc(300, 330, 40, 30, 3)), R(P([292, 332, 320, 308, 348, 332])), R(rc(314, 340, 12, 20, 2)),
        A('fly', R(P([200, 186, 250, 116, 278, 116, 252, 186])),
        R(P([92, 186, 70, 128, 96, 128, 128, 186])),
        R('M60 200Q60 176 90 176H290Q348 176 360 204Q348 228 290 228H90Q60 228 60 200Z'),
        R('M314 182Q340 184 352 200H316Z'),
        R(rc(66, 210, 290, 10, 5)),
        R(ci(130, 196, 8)), R(ci(166, 196, 8)), R(ci(202, 196, 8)), R(ci(238, 196, 8)), R(ci(274, 196, 8)),
        R(P([60, 204, 30, 220, 96, 222])),
        R(P([186, 214, 236, 214, 214, 282, 176, 282])),
        R(el(228, 252, 18, 10)))
      ];
    } },
    { id: 'bln', name: 'Balon', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(346, 54, 32, 44, 10)), R(ci(346, 54, 24))), A('drift', R(cloud(10, 120, 100)), R(cloud(280, 210, 110))),
        L('M60 220q8-8 16 0q8-8 16 0M310 120q6-6 12 0q6-6 12 0'),
        R('M0 330Q100 290 210 328Q310 300 400 324V400H0Z'),
        R('M0 360Q140 340 260 366Q340 356 400 364V400H0Z'),
        R(rc(76, 304, 10, 30, 3)), R(blob(81, 290, 22, 7)),
        A('bob', R('M330 120C366 120 364 162 340 178H320C296 162 294 120 330 120Z'), L('M321 178L324 192M339 178L336 192'), R(rc(320, 190, 20, 12, 2))),
        A('bob', L('M164 266L178 318M236 266L222 318M200 270V318'),
        R('M200 44C342 44 334 198 240 262H160C66 198 58 44 200 44Z'),
        R('M200 44C142 100 146 200 176 262H224C254 200 258 100 200 44Z'),
        R('M200 44C176 110 178 200 190 262H210C222 200 224 110 200 44Z'),
        R('M86 160Q200 186 314 160L308 182Q200 206 92 182Z'),
        R(P([158, 260, 242, 260, 234, 282, 166, 282])),
        R(rc(172, 316, 56, 40, 6)), L('M172 330H228M190 316V356M210 316V356'))
      ];
    } },
    { id: 'grz', name: 'Grzybki', build: function () {
      return [
        R(rc(0, 0, 400, 400)),
        R(rc(20, 80, 30, 200, 4)), R(blob(35, 70, 52, 9)), R(rc(340, 60, 30, 220, 4)), R(blob(355, 58, 50, 9)),
        R('M0 270Q200 246 400 272V400H0Z'),
        A('wiggle', R('M152 236Q144 320 128 352H252Q236 320 228 236Z'),
        R('M150 268Q190 296 230 268L234 288Q190 314 146 288Z'),
        R('M70 244Q70 120 190 120Q310 120 310 244Q190 266 70 244Z'),
        R(ci(130, 190, 16)), R(ci(190, 158, 20)), R(ci(250, 192, 16)), R(ci(186, 222, 13)), R(ci(104, 232, 9)), R(ci(280, 234, 9))),
        R('M298 320Q300 370 290 380H340Q332 370 336 320Z'),
        R('M262 324Q262 270 318 270Q374 270 374 324Q318 336 262 324Z'),
        R('M54 330Q52 370 48 380H80Q74 370 74 330Z'), R('M34 334Q36 300 64 300Q92 300 94 334Q64 342 34 334Z'), R(ci(52, 318, 6)), R(ci(74, 316, 6)),
        A('sway', L('M208 350V318'), R(leaf(208, 334, 230, 320, 6)), R(flower(208, 310, 5, 13, 5)), R(ci(208, 310, 5))),
        R(leaf(100, 386, 140, 372, 9)), R(leaf(360, 392, 330, 372, 9)),
        L('M174 396l5-14l5 14M246 398l5-12l5 12M10 398l4-12l4 12')
      ];
    } },
    { id: 'jab', name: 'Jabłoń', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(346, 54, 32, 44, 10)), R(ci(346, 54, 24))), A('drift', R(cloud(20, 70, 90))),
        R('M0 286Q200 264 400 290V400H0Z'),
        R('M178 330Q186 280 182 230L160 200L172 194L190 216L198 180L212 184L210 226L236 200L244 210L216 244Q214 290 226 330Z'),
        A('wiggle', R(blob(200, 148, 104, 11, 0.2)),
        R(ci(140, 120, 14)), R(ci(200, 92, 14)), R(ci(258, 124, 14)), R(ci(168, 176, 14)), R(ci(236, 180, 14)), R(ci(110, 182, 13)), R(ci(292, 178, 13))),
        R(ci(120, 330, 13)), R(ci(144, 336, 13)), R(ci(300, 326, 13)),
        R(rc(258, 334, 76, 42, 8)), R(rc(252, 326, 88, 14, 7)), L('M262 352H330M280 340V376M296 340V376M312 340V376'),
        A('sway', L('M50 360V392'), R(flower(50, 350, 6, 16, 5)), R(ci(50, 350, 6))),
        A('sway', L('M370 370V396'), R(flower(370, 362, 5, 13, 6)), R(ci(370, 362, 5)))
      ];
    } },
    { id: 'lod', name: 'Lody', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('twinkle', R(heart(54, 60, 16)), R(heart(348, 62, 14)), R(star(52, 220, 14, 6)), R(star(360, 330, 12, 5)), R(star(70, 320, 14, 6)), R(heart(90, 170, 12))),
        R(rc(0, 380, 400, 20)),
        A('wiggle', R(P([140, 230, 260, 230, 200, 372])), L('M154 260H246M166 292H234M178 324H222M170 230L200 372M230 230L200 372'),
        R(P([230, 104, 262, 62, 272, 68, 240, 110])),
        R(ci(200, 102, 40)),
        R('M144 172Q144 132 200 132Q256 132 256 172Q256 196 200 196Q144 196 144 172Z'),
        R('M134 222Q130 178 200 174Q270 178 266 222Q256 246 240 230Q228 250 214 232Q200 252 186 232Q172 250 160 230Q146 244 134 222Z'),
        L('M196 56Q194 44 204 34'), R(ci(198, 70, 13)), W(ci(194, 66, 3))),
        A('bob', R(rc(288, 168, 66, 120, 30)), R('M288 220Q320 236 354 220V258Q354 288 324 288H318Q288 288 288 258Z'), R(rc(312, 286, 18, 50, 7)),
        R(ci(312, 196, 6)), R(ci(334, 186, 6)))
      ];
    } },
    { id: 'owo', name: 'Owoce', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(rc(0, 300, 400, 100)), L('M0 330H400M0 364H400'),
        R(rc(36, 46, 110, 90, 6)), R(rc(48, 58, 86, 66, 3)), R(ci(91, 91, 18)),
        R(rc(270, 40, 90, 110, 45)), R(rc(282, 52, 66, 86, 33)),
        R('M70 166Q130 220 200 194Q236 178 246 138L258 134L254 150Q252 222 172 236Q104 244 70 166Z'),
        R(ci(200, 166, 12)), R(ci(222, 166, 12)), R(ci(244, 166, 12)), R(ci(210, 186, 12)), R(ci(232, 186, 12)), R(ci(254, 186, 12)), R(ci(222, 206, 12)), R(ci(244, 206, 12)), R(ci(232, 226, 12)),
        L('M224 154Q226 142 236 136'),
        R(ci(284, 204, 40)), R(leaf(284, 166, 304, 152, 6)),
        R('M150 242Q114 242 116 214Q118 196 136 188Q138 166 150 164Q162 166 164 188Q182 196 184 214Q186 242 150 242Z'), L('M150 164Q148 154 154 146'),
        R('M64 248H336Q326 332 200 332Q74 332 64 248Z'), R(rc(56, 240, 288, 16, 8)), R(P([172, 330, 228, 330, 240, 350, 160, 350])),
        A('hop', R('M300 364Q270 336 290 324Q304 316 314 328Q324 316 338 324Q358 336 328 364Z'), R(P([300, 324, 314, 316, 328, 324, 314, 332])),
        K(ci(304, 340, 2)), K(ci(322, 338, 2)), K(ci(314, 350, 2)))
      ];
    } },
    { id: 'bal', name: 'Bałwanek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(ci(330, 68, 32)), R(ci(318, 58, 30)),
        A('twinkle', R(star(50, 50, 14, 6, 6)), R(star(150, 34, 10, 4, 6)), R(star(250, 110, 12, 5, 6)), R(star(40, 200, 10, 4, 6)), R(star(370, 190, 12, 5, 6))),
        R(P([20, 300, 70, 160, 120, 300])),
        R(P([300, 294, 344, 170, 388, 294])),
        R('M0 300Q200 270 400 300V400H0Z'),
        A('wiggle', L('M136 228L84 196M84 196L72 184M84 196L70 200M264 228L316 196M316 196L328 184M316 196L330 200'),
        R(ci(200, 322, 62)), R(ci(200, 226, 46)), R(ci(200, 146, 36)),
        R(ci(200, 210, 6)), R(ci(200, 236, 6)), R(ci(200, 300, 7)), R(ci(200, 330, 7)),
        R('M160 170Q200 186 240 170L242 184Q200 200 158 184Z'), R(P([214, 182, 234, 182, 240, 222, 222, 222])),
        R(rc(166, 108, 68, 10, 4)), R(rc(176, 66, 48, 44, 4)), R(rc(176, 92, 48, 10)),
        eye(188, 140, 4), eye(212, 140, 4), R(P([200, 142, 200, 154, 238, 150])), L('M190 160Q200 166 210 160'))
      ];
    } },
    { id: 'cho', name: 'Choinka', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(rc(0, 316, 400, 84)), L('M0 350H400'),
        R(rc(30, 50, 100, 120, 6)), R(rc(42, 62, 36, 46, 3)), R(rc(82, 62, 36, 46, 3)), R(rc(42, 112, 36, 46, 3)), R(rc(82, 112, 36, 46, 3)),
        R(rc(184, 286, 32, 36, 3)),
        R(P([200, 136, 302, 300, 98, 300])), R(P([200, 92, 280, 220, 120, 220])), R(P([200, 52, 254, 148, 146, 148])),
        A('pulse', R(star(200, 46, 22, 9))),
        A('twinkle', R(ci(170, 136, 9)), R(ci(226, 128, 9)), R(ci(150, 206, 10)), R(ci(206, 190, 10)), R(ci(250, 206, 10)),
        R(ci(140, 280, 11)), R(ci(196, 260, 11)), R(ci(256, 282, 11)), R(ci(230, 248, 9))),
        R(rc(100, 300, 64, 52, 4)), R(rc(126, 300, 12, 52)), R(bow(132, 298, 12)),
        R(rc(236, 316, 76, 40, 4)), R(rc(266, 316, 14, 40)), R(bow(273, 314, 12)),
        R(rc(320, 330, 44, 30, 4)), R(rc(336, 330, 12, 30))
      ];
    } },
    { id: 'dyn', name: 'Dynia', build: function () {
      return [
        R(rc(0, 0, 400, 400)), R(ci(332, 70, 34)), A('drift', R(cloud(40, 100, 110))),
        R(leaf(60, 180, 84, 160, 8)), R(leaf(320, 190, 344, 214, 8)), R(leaf(250, 60, 270, 44, 7)),
        R(rc(0, 236, 400, 12)), R(rc(0, 270, 400, 12)),
        R('M10 300V220L22 206L34 220V300Z'), R('M46 300V220L58 206L70 220V300Z'), R('M330 300V220L342 206L354 220V300Z'), R('M366 300V220L378 206L390 220V300Z'),
        R('M0 296Q200 276 400 298V400H0Z'),
        A('wiggle', R(rc(190, 136, 22, 50, 6)), L('M212 152Q234 134 228 118Q222 106 212 116'), R(leaf(196, 162, 150, 146, 12)),
        R(el(144, 270, 64, 84)), R(el(256, 270, 64, 84)), R(el(200, 272, 56, 90)),
        R(P([164, 238, 186, 238, 175, 218])), R(P([214, 238, 236, 238, 225, 218])), R(P([192, 262, 208, 262, 200, 250])),
        R('M160 290Q200 330 240 290Q232 312 216 306L210 318L196 310L186 318L176 306Q166 310 160 290Z')),
        R(el(340, 362, 30, 30)), R(el(340, 362, 14, 30)), R(rc(336, 324, 8, 12, 3))
      ];
    } },
    { id: 'pin', name: 'Pingwinek', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(336, 62, 34, 48, 10)), R(ci(336, 62, 26))),
        A('twinkle', R(star(50, 50, 14, 6, 6)), R(star(140, 90, 12, 5, 6)), R(star(250, 40, 13, 5.5, 6))),
        R(P([0, 250, 40, 150, 80, 170, 120, 120, 170, 250])), R(P([40, 150, 60, 196, 80, 170])),
        R('M0 240Q25 230 50 240T100 240T150 240T200 240T250 240T300 240T350 240T400 240V400H0Z'),
        R('M0 300Q80 270 200 284Q320 268 400 296V400H0Z'),
        A('wiggle', R(el(170, 352, 28, 12)), R(el(230, 352, 28, 12)),
        R('M130 240Q96 270 104 310Q120 300 138 270Z'), R('M270 240Q304 270 296 310Q280 300 262 270Z'),
        R(el(200, 250, 78, 108)), R(el(200, 270, 56, 82)),
        R('M152 196Q150 150 186 150Q200 160 214 150Q250 150 248 196Q248 222 200 226Q152 222 152 196Z'),
        eye(182, 186, 7), eye(218, 186, 7), R(el(166, 206, 9, 6)), R(el(234, 206, 9, 6)),
        R(P([186, 202, 214, 202, 200, 222])),
        R('M130 230Q200 252 270 230L272 248Q200 272 128 248Z'), R(P([236, 248, 258, 246, 266, 294, 244, 296]))),
        A('swim', R(P([346, 330, 362, 318, 362, 342])), R(el(326, 330, 22, 12)), K(ci(316, 327, 2.4))),
        R(el(60, 340, 34, 14)), R(el(60, 330, 22, 10))
      ];
    } },
    { id: 'slo', name: 'Słoń', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(342, 58, 34, 48, 10)), R(ci(342, 58, 26))), A('drift', R(cloud(20, 90, 110))),
        R('M0 280Q200 256 400 282V400H0Z'),
        R(el(354, 300, 40, 30)), R(el(40, 310, 36, 26)),
        A('bob', R(el(200, 300, 92, 64)),
        R(rc(120, 310, 40, 64, 12)), R(rc(240, 310, 40, 64, 12)), R(rc(156, 324, 36, 56, 12)), R(rc(208, 324, 36, 56, 12)),
        L('M128 366v8M140 366v8M152 366v8M248 366v8M260 366v8M272 366v8M164 372v8M176 372v8M216 372v8M228 372v8'),
        R(el(120, 170, 64, 76)), R(el(280, 170, 64, 76)), R(el(124, 172, 40, 52)), R(el(276, 172, 40, 52)),
        R(el(200, 176, 64, 72)),
        R('M184 226Q182 286 164 304Q154 314 164 324Q186 322 200 298Q216 262 216 226Z'), L('M189 248H211M187 266H207M182 284H200'),
        R('M170 236Q156 254 160 270Q168 262 176 248Z'), R('M230 236Q244 254 240 270Q232 262 224 248Z'),
        eye(178, 170, 7), eye(222, 170, 7), R(el(160, 200, 10, 7)), R(el(240, 200, 10, 7))),
        A('bob', R(ci(130, 318, 8)), R(ci(116, 296, 6)), R(ci(140, 284, 5))),
        L('M40 396l5-14l5 14M110 400l5-14l5 14M300 398l5-12l5 12M360 400l5-14l5 14')
      ];
    } },
    { id: 'zab', name: 'Żabka w stawie', build: function () {
      function pad(cx, cy, rx, ry) {
        return 'M' + cx + ' ' + cy + 'L' + f(cx + rx * 0.5) + ' ' + f(cy - ry * 0.87) + 'A' + rx + ' ' + ry + ' 0 1 0 ' + f(cx + rx * 0.87) + ' ' + f(cy - ry * 0.5) + 'Z';
      }
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(64, 60, 34, 48, 10)), R(ci(64, 60, 26))), A('drift', R(cloud(220, 90, 120))),
        R('M0 190Q200 166 400 190V240H0Z'),
        A('sway', R(rc(330, 120, 8, 120, 3)), R(rc(326, 94, 16, 50, 8)), R(rc(358, 140, 8, 100, 3)), R(rc(354, 116, 16, 48, 8)),
        R(leaf(334, 230, 300, 150, 9)), R(leaf(362, 232, 392, 160, 8))),
        R(rc(0, 230, 400, 170)), L('M30 270q10-6 20 0M300 260q10-6 20 0M60 380q10-6 20 0M250 376q10-6 20 0'),
        R(pad(80, 300, 60, 28)), R(pad(320, 330, 54, 26)),
        R(flower(320, 318, 10, 26, 6)), R(ci(320, 318, 10)),
        R(pad(196, 304, 110, 44)),
        A('hop', R(el(150, 296, 34, 14)), R(el(248, 296, 34, 14)),
        R(el(200, 260, 70, 50)), R(el(200, 288, 40, 22)),
        R(ci(166, 214, 22)), R(ci(234, 214, 22)), R(ci(166, 214, 12)), R(ci(234, 214, 12)), K(ci(166, 216, 6)), K(ci(234, 216, 6)), W(ci(163, 212, 2.2)), W(ci(231, 212, 2.2)),
        L('M164 244Q200 266 236 244'), R(el(168, 306, 18, 11)), R(el(232, 306, 18, 11))),
        A('fly', R(el(110, 124, 18, 9)), R(el(130, 124, 18, 9)), R(rc(116, 120, 8, 30, 4)), K(ci(120, 118, 4)))
      ];
    } },
    { id: 'psz', name: 'Pszczółka', build: function () {
      var cx = 214, cy = 236, rx = 86, ry = 60;
      function hy(x) { return ry * Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / rx, 2))); }
      function band(a, b) {
        return 'M' + a + ' ' + f(cy - hy(a)) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + b + ' ' + f(cy - hy(b)) + 'L' + b + ' ' + f(cy + hy(b)) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + a + ' ' + f(cy + hy(a)) + 'Z';
      }
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(60, 58, 34, 48, 10)), R(ci(60, 58, 26))),
        L('M300 0V36'), R(rc(286, 36, 28, 8, 3)), R(el(300, 66, 34, 24)), R(el(300, 98, 44, 24)), R(el(300, 128, 36, 20)), R('M290 128V114Q300 104 310 114V128Z'),
        R('M0 320Q200 296 400 322V400H0Z'),
        A('sway', L('M60 400V330'), R(flower(60, 316, 10, 28, 6)), R(ci(60, 316, 10))),
        A('sway', L('M340 400V350'), R(flower(340, 340, 8, 22, 5)), R(ci(340, 340, 8))),
        A('sway', L('M200 400V362'), R(flower(200, 352, 6, 16, 5)), R(ci(200, 352, 6))),
        A('fly', R(el(196, 160, 40, 56)), R(el(250, 160, 40, 56)),
        R(P([296, 228, 324, 236, 296, 246])),
        R(el(cx, cy, rx, ry)), R(band(186, 214)), R(band(240, 266)),
        L('M120 186Q110 150 90 140M136 182Q140 146 124 128'), K(ci(90, 140, 5)), K(ci(124, 128, 5)),
        R(ci(130, 224, 42)), eye(116, 216, 6), eye(146, 216, 6), R(el(108, 236, 8, 5)), R(el(154, 236, 8, 5)), L('M120 242Q131 252 142 242'))
      ];
    } },
    { id: 'kwi', name: 'Kwiatki na oknie', build: function () {
      return [
        R(rc(0, 0, 400, 400)),
        R(rc(40, 30, 320, 260, 6)), R(rc(54, 44, 140, 232, 3)), R(rc(206, 44, 140, 232, 3)),
        A('drift', R(cloud(70, 120, 100)), R(cloud(230, 90, 90))), L(rays(300, 200, 28, 40, 10)), R(ci(300, 200, 20)),
        R('M0 20Q40 140 20 300H0Z'), R('M400 20Q360 140 380 300H400Z'), R(rc(0, 10, 400, 20, 6)),
        A('sway', L('M120 270V180M200 270V140M280 270V190'),
        R(leaf(120, 230, 92, 206, 8)), R(leaf(200, 220, 232, 196, 8)), R(leaf(280, 240, 306, 216, 8)), R(leaf(200, 250, 170, 230, 7)),
        R(flower(120, 166, 13, 34, 8)), R(ci(120, 166, 13)),
        R('M176 140V104L188 118L200 98L212 118L224 104V140Q200 166 176 140Z'),
        R(flower(280, 176, 11, 30, 5)), R(ci(280, 176, 11))),
        R(rc(10, 290, 380, 22, 6)),
        R(P([90, 252, 310, 252, 290, 334, 110, 334])), R(rc(80, 244, 240, 24, 6)), R(heart(200, 298, 13)),
        R(rc(0, 312, 400, 88))
      ];
    } },
    { id: 'osm', name: 'Ośmiorniczka', build: function () {
      return [
        R(rc(0, 0, 400, 400)),
        A('bob', R(ci(40, 60, 9)), R(ci(56, 36, 6)), R(ci(350, 120, 9)), R(ci(362, 96, 6)), R(ci(338, 80, 5))),
        R('M0 330Q100 312 200 330Q300 348 400 324V400H0Z'),
        A('wiggle', R('M40 340Q24 280 44 230Q60 190 46 150Q72 190 62 234Q50 280 60 340Z'), R('M352 336Q340 290 356 250Q370 216 360 184Q384 220 374 256Q362 292 372 336Z')),
        R(star(96, 362, 22, 10)), R('M300 380Q300 344 330 344Q360 344 360 380Z'), L('M330 380V350M330 380L314 352M330 380L346 352'),
        A('bob', R('M156 216Q120 272 80 280Q62 284 66 300Q100 306 172 236Z'),
        R('M244 216Q280 272 320 280Q338 284 334 300Q300 306 228 236Z'),
        R('M168 230Q148 296 120 320Q108 334 124 342Q160 324 188 240Z'),
        R('M232 230Q252 296 280 320Q292 334 276 342Q240 324 212 240Z'),
        R('M190 236Q184 300 172 330Q166 346 182 348Q200 320 206 240Z'),
        R('M210 236Q216 300 228 330Q234 346 218 348Q200 320 194 240Z'),
        R('M200 70Q280 70 280 160Q280 236 200 240Q120 236 120 160Q120 70 200 70Z'),
        R(ci(166, 110, 14)), R(ci(236, 104, 10)), R(ci(250, 140, 8)),
        eye(178, 166, 9), eye(222, 166, 9), R(el(156, 190, 10, 6)), R(el(244, 190, 10, 6)), L('M184 196Q200 210 216 196')),
        A('swim', R(P([260, 50, 276, 40, 276, 60])), R(el(244, 50, 18, 11)), K(ci(236, 47, 2.2)))
      ];
    } },
    { id: 'kur', name: 'Kurka i kurczaczki', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(342, 58, 34, 48, 10)), R(ci(342, 58, 26))), A('drift', R(cloud(20, 80, 100))),
        R(rc(0, 200, 400, 12)), R(rc(0, 236, 400, 12)),
        R('M16 280V190L30 176L44 190V280Z'), R('M86 280V190L100 176L114 190V280Z'), R('M286 280V190L300 176L314 190V280Z'), R('M356 280V190L370 176L384 190V280Z'),
        R('M0 270Q200 248 400 272V400H0Z'),
        L('M170 320V352M154 352H186M220 320V352M204 352H236'),
        A('wiggle', R('M104 220Q70 180 86 150Q110 170 116 196Q112 160 136 146Q144 176 136 206Z'),
        R('M116 230Q110 170 170 180Q220 186 236 150Q276 186 270 250Q260 324 190 324Q120 324 116 230Z'),
        R('M150 246Q178 220 214 240Q206 292 160 290Q142 272 150 246Z'),
        R(ci(250, 140, 34)),
        R(bumps([[228, 112], [240, 98], [256, 96], [270, 108]], 0.6)),
        R(P([282, 136, 306, 146, 282, 154])), R(el(278, 168, 7, 11)),
        eye(258, 134, 5)),
        R(el(332, 330, 52, 18)), R(el(316, 314, 12, 16)), R(el(340, 312, 12, 16)),
        A('hop', R(el(60, 340, 20, 18)), R(ci(60, 312, 13)), R(P([48, 304, 32, 312, 48, 320])), K(ci(56, 308, 2.4)), L('M54 358v10M66 358v10')),
        A('hop', R(el(300, 380, 18, 15)), R(ci(270, 362, 12)), R(P([260, 354, 244, 362, 260, 370])), K(ci(266, 358, 2.2)))
      ];
    } },
    { id: 'tra', name: 'Traktor', build: function () {
      return [
        R(rc(0, 0, 400, 400)), A('spin', L(rays(64, 60, 34, 48, 10)), R(ci(64, 60, 26))), A('drift', R(cloud(270, 56, 100))),
        R(rc(266, 120, 110, 110)), R(P([256, 124, 321, 74, 386, 124])), R(rc(300, 166, 42, 64)), L('M300 166L342 230M342 166L300 230'),
        R('M0 228Q200 206 400 230V300H0Z'),
        R(rc(0, 296, 400, 104)), L('M0 330Q200 316 400 330M0 366Q200 352 400 366'),
        A('bob', R(rc(184, 92, 12, 70, 4)), R(rc(178, 84, 24, 12, 4)), R(ci(206, 64, 10)), R(ci(226, 44, 14)),
        R(rc(156, 170, 140, 80, 10)), L('M176 186H276M176 202H276'),
        R(rc(56, 110, 110, 150, 8)), R(rc(48, 100, 126, 18, 8)), R(rc(74, 130, 72, 64, 4)),
        R(rc(286, 210, 22, 26, 4)),
        R(ci(110, 280, 60)), R(ci(110, 280, 26)), R(ci(110, 280, 9)),
        R(ci(254, 290, 36)), R(ci(254, 290, 15)))
      ];
    } }
  ];

  // ---------- new packs (2.41): every region has a reference colour (Q), so they also work in "Numery" ----------
  function claw(cx, cy, r, a) { // a round pincer with its opening towards angle a (radians)
    var c = polar(cx, cy, r * 0.12, a), p0 = polar(cx, cy, r, a - 0.42), p1 = polar(cx, cy, r, a + 0.42);
    return 'M' + f(c[0]) + ' ' + f(c[1]) + 'L' + f(p1[0]) + ' ' + f(p1[1]) + 'A' + r + ' ' + r + ' 0 1 1 ' + f(p0[0]) + ' ' + f(p0[1]) + 'Z';
  }
  function waves(y, h) { var s = 'M0 ' + y; for (var x = 0; x < 400; x += 50) s += 'Q' + (x + 25) + ' ' + (y - h) + ' ' + (x + 50) + ' ' + y; return s + 'V400H0Z'; }
  function band(y0, y1, x0a, x1a, x0b, x1b) { return P([x0a, y0, x1a, y0, x1b, y1, x0b, y1]); }
  function weed(x, y, h, w) { return 'M' + (x - w) + ' ' + y + 'Q' + (x - w * 2.4) + ' ' + f(y - h * 0.4) + ' ' + (x - w * 0.4) + ' ' + f(y - h * 0.62) + 'Q' + (x + w * 1.4) + ' ' + f(y - h * 0.82) + ' ' + x + ' ' + (y - h) + 'Q' + (x + w * 2.8) + ' ' + f(y - h * 0.8) + ' ' + (x + w * 0.9) + ' ' + f(y - h * 0.58) + 'Q' + (x - w * 0.6) + ' ' + f(y - h * 0.38) + ' ' + (x + w) + ' ' + y + 'Z'; }
  function gem(cx, cy, s) { return P([cx - s, cy - s * 0.3, cx - s * 0.5, cy - s * 0.9, cx + s * 0.5, cy - s * 0.9, cx + s, cy - s * 0.3, cx, cy + s]); }
  function wrapEnds(cx, cy, w, h) { return P([cx - w + 2, cy, cx - w - 16, cy - h, cx - w - 16, cy + h]) + P([cx + w - 2, cy, cx + w + 16, cy - h, cx + w + 16, cy + h]); }
  function sprinkle(cx, cy, deg) { return ell(cx, cy, 7, 2.6, deg); }
  function swirlRings(cx, cy, r, keys) { return keys.map(function (k, i) { return Q(k, ci(cx, cy, f(r * (1 - i / keys.length)))); }); }
  function bubble(x, y, r) { return [Q('w', ci(x, y, r)), W(ci(x - r * 0.35, y - r * 0.35, r * 0.28))]; }

  var NEWPICS = [
    // ===== Pod wodą =====
    { id: 'kon', name: 'Konik morski', pack: 'morze', free: true, build: function () {
      return [
        Q('s', rc(0, 0, 400, 400)),
        A('bob', bubble(64, 74, 11), bubble(86, 46, 7), Q('w', ci(70, 22, 4.5))),
        A('bob', bubble(336, 124, 9), Q('w', ci(352, 98, 6))),
        A('sway', Q('G', weed(48, 400, 230, 16))), A('sway', Q('d', weed(354, 400, 190, 14))),
        Q('l', 'M0 352Q100 330 200 348Q300 366 400 342V400H0Z'),
        Q('k', 'M248 386Q248 354 278 354Q308 354 308 386Z'), L('M278 386V358M278 386L262 360M278 386L294 360'),
        A('wiggle', Q('o', star(112, 374, 22, 10))),
        A('bob',
          Q('o', P([198, 104, 198, 76, 214, 94])), Q('o', P([214, 92, 224, 68, 234, 94])),
          Q('v', 'M196 182Q154 176 152 216Q166 228 194 224Z'), L('M194 192L164 198M194 206L160 210M194 218L166 222'),
          Q('y', 'M214 268Q230 320 202 344Q176 362 156 342Q142 318 166 306Q188 300 192 322Q182 314 172 320Q164 334 182 340Q204 334 198 276Z'),
          Q('y', 'M206 92Q244 84 250 112L286 114Q296 120 286 128L250 132Q248 148 238 158Q268 186 262 228Q256 268 220 284Q200 292 198 262Q190 230 192 200Q194 170 200 156Q186 140 186 118Q188 96 206 92Z'),
          Q('l', 'M240 164Q264 192 258 228Q252 262 224 278Q236 240 238 200Z'),
          L('M246 182Q252 184 252 190M251 204Q257 206 257 212M250 226Q256 230 254 236M240 248Q246 252 244 258'),
          eye(224, 110, 6), Q('k', el(218, 130, 7, 5)), L('M262 121H284')
        )
      ];
    } },
    { id: 'kra', name: 'Krab na plaży', pack: 'morze', build: function () {
      var cr = 322;
      return [
        Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(64, 62, 36, 50, 10)), Q('y', ci(64, 62, 27))), A('drift', Q('w', cloud(160, 96, 104))),
        Q('b', waves(198, 12)), Q('t', 'M0 232Q100 222 200 232T400 232V280H0Z'),
        Q('l', 'M0 252Q200 228 400 256V400H0Z'),
        Q('u', rc(cr - 4, 150, 8, 196, 3)),
        Q('w', 'M250 170A72 72 0 0 1 394 170Z'),
        Q('r', 'M322 170L250 170A72 72 0 0 1 271.1 119.1Z'), Q('r', 'M322 170L322 98A72 72 0 0 1 372.9 119.1Z'), Q('y', ci(cr, 96, 7)),
        L('M262 326Q292 290 322 326'), Q('b', P([262, 330, 322, 330, 314, 384, 270, 384])), Q('y', rc(256, 322, 72, 12, 6)), Q('y', star(292, 358, 12, 5)),
        Q('u', rc(350, 286, 7, 56, 3)), Q('r', 'M340 338H366V364Q353 380 340 364Z'),
        Q('k', 'M24 384Q24 356 50 356Q76 356 76 384Z'), L('M50 384V360M50 384L36 362M50 384L64 362'),
        A('wiggle',
          L('M116 312L86 324L80 344M114 298L80 302L70 318M224 312L254 324L260 344M226 298L260 302L270 318'),
          Q('r', 'M126 292Q100 282 94 252L108 248Q114 272 134 280Z'), Q('r', 'M214 292Q240 282 246 252L232 248Q226 272 206 280Z'),
          Q('r', claw(94, 228, 25, -1.95)), Q('r', claw(246, 228, 25, -1.19)),
          L('M150 268V242M190 268V242'), Q('w', ci(150, 234, 11)), Q('w', ci(190, 234, 11)), K(ci(152, 236, 5)), K(ci(192, 236, 5)),
          Q('r', el(170, 300, 66, 40)), Q('k', el(130, 306, 10, 6)), Q('k', el(210, 306, 10, 6)),
          L('M152 312Q170 326 188 312')
        )
      ];
    } },
    { id: 'med', name: 'Meduzy', pack: 'morze', build: function () {
      function bell(cx, cy, w, h) {
        var x0 = cx - w, x1 = cx + w, s = 'M' + x0 + ' ' + cy + 'Q' + x0 + ' ' + (cy - h) + ' ' + cx + ' ' + (cy - h) + 'Q' + x1 + ' ' + (cy - h) + ' ' + x1 + ' ' + cy, n = 4, st = 2 * w / n;
        for (var i = n; i > 0; i--) s += 'Q' + f(x0 + i * st - st / 2) + ' ' + f(cy + h * 0.24) + ' ' + f(x0 + (i - 1) * st) + ' ' + cy;
        return s + 'Z';
      }
      function tent(x, y, len, sw) {
        var k = len / 4;
        return 'M' + (x - 5) + ' ' + y + 'Q' + (x - 5 - sw) + ' ' + (y + k) + ' ' + (x - 5) + ' ' + (y + 2 * k) + 'Q' + (x - 5 + sw) + ' ' + (y + 3 * k) + ' ' + (x - 1) + ' ' + (y + len) +
          'L' + (x + 3) + ' ' + (y + len) + 'Q' + (x + 5 + sw) + ' ' + (y + 3 * k) + ' ' + (x + 5) + ' ' + (y + 2 * k) + 'Q' + (x + 5 - sw) + ' ' + (y + k) + ' ' + (x + 5) + ' ' + y + 'Z';
      }
      return [
        Q('b', rc(0, 0, 400, 400)),
        Q('s', P([40, 0, 100, 0, 30, 300, 0, 300, 0, 120])), Q('s', P([180, 0, 230, 0, 170, 260, 130, 260])), Q('s', P([320, 0, 370, 0, 330, 220, 290, 220])),
        Q('l', 'M0 348Q100 326 200 344Q300 362 400 336V400H0Z'),
        A('sway', Q('m', 'M60 348Q52 300 30 280Q46 276 62 300Q60 266 74 250Q86 262 76 300Q92 282 104 286Q86 304 82 348Z')),
        A('sway', Q('o', 'M330 340Q324 300 344 270Q356 290 348 340Z'), Q('o', 'M352 340Q356 306 380 290Q384 312 366 340Z')),
        Q('y', 'M212 382Q212 358 230 358Q248 358 248 382Z'), L('M230 382V362M230 382L220 364M230 382L240 364'),
        A('bob', Q('w', ci(260, 60, 8)), Q('w', ci(276, 40, 5))),
        A('bob',
          Q('v', tent(108, 150, 118, 12)), Q('k', tent(134, 152, 140, 10)), Q('v', tent(160, 152, 128, 12)), Q('k', tent(186, 150, 110, 10)),
          Q('k', bell(148, 152, 62, 74)), Q('w', el(126, 112, 12, 8)), Q('w', el(170, 102, 9, 6)),
          eye(132, 136, 5.5), eye(166, 136, 5.5), L('M142 150Q149 156 156 150'), Q('m', el(120, 148, 7, 4)), Q('m', el(178, 148, 7, 4))
        ),
        A('bob',
          Q('t', tent(268, 240, 92, 9)), Q('g', tent(292, 242, 104, 9)), Q('t', tent(316, 240, 88, 9)),
          Q('g', bell(292, 242, 46, 56)), Q('w', el(276, 210, 9, 6)),
          eye(280, 228, 4.5), eye(304, 228, 4.5), L('M287 240Q292 244 297 240')
        ),
        A('swim', Q('y', P([96, 262, 112, 250, 112, 274])), Q('o', el(80, 262, 18, 11)), K(ci(72, 259, 2.2)))
      ];
    } },
    { id: 'del', name: 'Delfin', pack: 'morze', build: function () {
      return [
        Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(66, 64, 36, 50, 10)), Q('y', ci(66, 64, 27))), A('drift', Q('w', cloud(240, 66, 110)), Q('w', cloud(20, 176, 80))),
        Q('b', waves(262, 14)),
        A('hop',
          Q('a', 'M190 140Q190 108 170 96Q204 98 220 134Z'),
          Q('a', 'M104 252Q76 236 58 248Q76 258 82 276Q94 264 112 260Z'),
          Q('a', 'M322 164Q314 176 296 178Q262 182 228 190Q168 206 118 256L104 252Q130 196 178 162Q226 128 276 130Q302 132 308 148Q312 158 322 164Z'),
          Q('w', 'M300 178Q262 184 228 192Q172 208 124 250Q168 218 230 204Q272 196 300 178Z'),
          Q('a', 'M214 196Q204 222 220 236Q230 214 232 194Z'),
          eye(282, 150, 4.5), L('M300 172Q308 170 314 164'),
          Q('y', ci(336, 104, 22)), Q('r', 'M336 82A22 22 0 0 1 358 104H336Z'), Q('b', 'M336 126A22 22 0 0 1 314 104H336Z')
        ),
        Q('t', waves(300, 14)),
        A('bob', Q('w', ci(80, 282, 7)), Q('w', ci(64, 264, 5)), Q('w', ci(98, 262, 5))),
        Q('b', waves(346, 12)),
        A('swim', Q('y', P([330, 372, 346, 360, 346, 384])), Q('o', el(312, 372, 20, 12)), K(ci(302, 369, 2.4)))
      ];
    } },
    { id: 'lmo', name: 'Latarnia morska', pack: 'morze', build: function () {
      function xs(y) { var t = (y - 140) / 190; return [178 - 18 * t, 222 + 18 * t]; }
      function stripe(y0, y1) { var a = xs(y0), b = xs(y1); return band(y0, y1, a[0], a[1], b[0], b[1]); }
      return [
        Q('v', rc(0, 0, 400, 400)), A('twinkle', Q('y', star(60, 50, 10, 4)), Q('y', star(340, 40, 9, 4)), Q('y', star(370, 230, 7, 3))),
        Q('l', ci(80, 120, 26)),
        A('pulse', Q('l', P([222, 100, 400, 50, 400, 150])), Q('l', P([178, 100, 0, 60, 0, 150]))),
        Q('b', waves(300, 12)),
        Q('a', blob(126, 330, 46, 7)), Q('a', blob(282, 336, 40, 7)),
        Q('w', stripe(140, 188)), Q('r', stripe(188, 236)), Q('w', stripe(236, 284)), Q('r', stripe(284, 330)),
        Q('B', 'M188 330V304Q200 290 212 304V330Z'), Q('y', 'M193 172V160Q200 150 207 160V172Z'), Q('y', 'M193 266V254Q200 244 207 254V266Z'),
        Q('a', rc(168, 128, 64, 14, 4)), Q('y', rc(180, 92, 40, 38, 3)), L('M194 92V130M206 92V130'),
        Q('r', P([172, 96, 200, 62, 228, 96])), Q('y', ci(200, 60, 6)),
        Q('t', waves(350, 12)),
        A('wiggle', Q('r', 'M300 362H372L362 380H310Z'), L('M334 362V318'), Q('w', P([336, 320, 336, 358, 362, 358]))),
        A('fly', L('M262 74q8-8 16 0q8-8 16 0M300 104q6-6 12 0q6-6 12 0'))
      ];
    } },
    { id: 'raf', name: 'Rafa koralowa', pack: 'morze', build: function () {
      var cx = 214, cy = 176, rx = 52, ry = 32;
      function hy(x) { return ry * Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / rx, 2))); }
      function stripe(a, b) {
        return 'M' + a + ' ' + f(cy - hy(a)) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + b + ' ' + f(cy - hy(b)) + 'L' + b + ' ' + f(cy + hy(b)) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + a + ' ' + f(cy + hy(a)) + 'Z';
      }
      return [
        Q('t', rc(0, 0, 400, 400)),
        A('bob', bubble(330, 60, 10), bubble(350, 34, 6)),
        Q('l', 'M0 320Q100 300 200 318Q300 336 400 310V400H0Z'),
        A('sway', Q('m', 'M60 330Q58 290 40 262Q34 240 46 236Q58 250 60 280Q64 240 58 214Q66 200 76 212Q78 250 72 290Q82 262 98 250Q108 256 100 270Q84 292 80 330Z')),
        Q('o', 'M290 330Q290 280 330 280Q370 280 370 330Z'), L('M302 320Q318 300 330 316Q342 300 358 320M312 300Q330 290 348 300'),
        A('sway', flat([0, 1, 2, 3, 4, 5, 6].map(function (i) { var a = Math.PI + i * Math.PI / 6, p = polar(176, 330, 64, a); return Q('v', 'M176 330L' + f(p[0] - 7) + ' ' + f(p[1] + 4) + 'Q' + f(p[0]) + ' ' + f(p[1] - 14) + ' ' + f(p[0] + 7) + ' ' + f(p[1] + 4) + 'Z'); }))),
        Q('p', 'M128 340Q130 300 176 300Q222 300 224 340Z'),
        A('wiggle', Q('y', star(250, 360, 18, 8))),
        A('swim',
          Q('o', P([166, 176, 140, 152, 140, 200])), Q('o', 'M200 146Q214 126 236 140Q226 146 222 152Z'), Q('o', 'M206 206Q214 222 232 216Q224 208 222 202Z'),
          Q('o', el(cx, cy, rx, ry)), Q('w', stripe(184, 198)), Q('w', stripe(222, 236)),
          eye(250, 168, 6), L('M262 186Q256 190 250 188')
        ),
        A('swim', Q('y', P([62, 110, 44, 96, 44, 124])), Q('b', el(84, 110, 26, 16)), Q('y', el(84, 110, 6, 15)), eye(98, 106, 3.5)),
        A('swim', Q('k', P([352, 216, 368, 204, 368, 228])), Q('p', el(334, 216, 20, 12)), K(ci(324, 213, 2.4)))
      ];
    } },

    // ===== Bajkowo =====
    { id: 'smo', name: 'Smok', pack: 'bajki', build: function () {
      return [
        Q('s', rc(0, 0, 400, 400)), A('drift', Q('w', cloud(14, 100, 100)), Q('w', cloud(250, 60, 90))),
        Q('G', 'M0 250Q80 196 170 236Q260 196 400 240V400H0Z'),
        Q('a', rc(6, 160, 40, 80)), Q('a', crenel(2, 50, 162, 166, 12)), Q('n', 'M18 240V218Q26 208 34 218V240Z'), Q('r', P([26, 146, 26, 122, 46, 129])), L('M26 146V122'),
        Q('g', 'M0 312Q200 290 400 316V400H0Z'),
        A('wiggle',
          Q('g', 'M128 312Q70 330 52 296Q44 274 62 258L72 266Q60 282 70 296Q86 316 132 300Z'), Q('o', P([62, 258, 48, 236, 80, 244])),
          Q('p', 'M150 214Q96 140 56 162Q84 172 80 194Q100 190 104 214Q122 208 140 236Z'),
          Q('o', P([112, 236, 118, 210, 136, 226])), Q('o', P([126, 214, 140, 190, 152, 210])), Q('o', P([146, 200, 166, 180, 172, 202])),
          Q('g', el(180, 278, 72, 66)), Q('y', el(198, 290, 42, 50)), L('M164 268Q198 276 232 268M160 292Q198 300 236 292M166 316Q198 322 230 316'),
          Q('g', el(146, 346, 30, 15)), Q('g', el(222, 348, 30, 15)), L('M132 344v8M144 346v8M208 346v8M220 348v8'),
          Q('g', 'M236 246Q262 256 258 284Q246 282 236 266Z'),
          Q('c', P([246, 140, 236, 104, 262, 132])), Q('c', P([272, 130, 276, 96, 292, 130])),
          Q('g', 'M222 238Q208 186 234 152Q254 124 290 126Q332 130 336 164Q338 194 300 198Q272 200 264 226Z'),
          Q('w', el(276, 152, 12, 13)), K(ci(279, 155, 6)), W(ci(276, 151, 2.2)),
          K(ci(318, 160, 2.6)), K(ci(328, 164, 2.6)), L('M296 182Q312 190 326 180'), Q('k', el(262, 176, 9, 6))
        ),
        A('pulse', Q('o', 'M336 176Q360 150 384 166Q370 172 388 186Q366 190 376 204Q354 196 338 186Z'), Q('y', 'M342 180Q358 170 370 178Q362 184 370 192Q356 192 344 186Z'))
      ];
    } },
    { id: 'pnk', name: 'Piernikowy domek', pack: 'bajki', build: function () {
      function lolly(x, y, r, k1, k2, h) { return [Q('w', rc(x - 3, y, 6, h, 2)), Q(k1, ci(x, y, r)), Q(k2, ci(x, y, r * 0.62)), Q(k1, ci(x, y, r * 0.28))]; }
      return [
        Q('v', rc(0, 0, 400, 400)), A('twinkle', Q('w', star(46, 50, 9, 3.6, 6)), Q('w', star(130, 30, 7, 3, 6)), Q('w', star(360, 70, 9, 3.6, 6))),
        Q('w', 'M0 314Q200 290 400 316V400H0Z'),
        Q('B', rc(272, 82, 30, 70, 3)), Q('w', rc(266, 74, 42, 14, 7)),
        A('bob', Q('w', ci(296, 52, 9)), Q('w', ci(312, 30, 12))),
        Q('u', rc(98, 196, 204, 134)),
        Q('B', P([76, 206, 200, 98, 324, 206])), Q('w', 'M70 210L200 92L330 210L318 222Q296 206 286 216Q270 196 256 208Q240 186 226 200Q210 180 200 192Q190 180 174 200Q160 186 144 208Q130 196 114 216Q104 206 82 222Z'),
        Q('r', ci(200, 150, 10)), Q('y', ci(170, 176, 8)), Q('g', ci(230, 176, 8)),
        Q('k', 'M172 330V280Q200 248 228 280V330Z'), Q('y', ci(216, 304, 4.5)),
        Q('y', rc(112, 238, 46, 42, 4)), L('M135 238V280M112 259H158'), Q('y', rc(242, 238, 46, 42, 4)), L('M265 238V280M242 259H288'),
        Q('w', rc(108, 230, 54, 10, 5)), Q('w', rc(238, 230, 54, 10, 5)),
        Q('r', 'M100 330Q100 314 114 314Q128 314 128 330Z'), Q('g', 'M136 330Q136 314 150 314Q164 314 164 330Z'), Q('r', 'M236 330Q236 314 250 314Q264 314 264 330Z'), Q('b', 'M272 330Q272 314 286 314Q300 314 300 330Z'),
        Q('k', el(200, 346, 18, 8)), Q('y', el(196, 370, 20, 9)), Q('b', el(204, 392, 22, 9)),
        A('sway', lolly(44, 270, 22, 'r', 'w', 100)), A('sway', lolly(356, 262, 26, 'p', 'k', 110))
      ];
    } },
    { id: 'ufo', name: 'UFO', pack: 'bajki', build: function () {
      return [
        Q('n', rc(0, 0, 400, 400)),
        A('twinkle', Q('y', star(40, 50, 10, 4)), Q('y', star(130, 26, 7, 3)), Q('y', star(370, 140, 9, 4)), Q('y', star(30, 220, 8, 3.5)), Q('y', star(260, 30, 6, 2.6))),
        Q('o', ci(330, 64, 30)), Q('k', el(330, 64, 54, 10) + el(330, 64, 36, 5), 'e'), Q('l', ci(318, 54, 6)),
        Q('l', ci(60, 130, 18)), Q('a', ci(54, 124, 4)), Q('a', ci(66, 138, 3)),
        Q('v', 'M0 330Q100 300 200 320Q300 340 400 306V400H0Z'), Q('p', el(90, 360, 24, 9)), Q('p', el(300, 366, 30, 10)), Q('p', el(200, 384, 16, 6)),
        A('bob',
          Q('l', P([168, 214, 232, 214, 300, 350, 100, 350])),
          Q('s', 'M146 186Q146 118 200 118Q254 118 254 186Z'),
          L('M186 140Q180 120 170 116M214 140Q220 120 230 116'), Q('r', ci(170, 116, 5)), Q('r', ci(230, 116, 5)),
          Q('g', 'M172 186Q166 136 200 134Q234 136 228 186Z'), eye(188, 158, 6), eye(212, 158, 6), L('M192 172Q200 178 208 172'),
          Q('a', el(200, 194, 104, 26)), Q('y', ci(132, 194, 7)), Q('r', ci(166, 202, 7)), Q('g', ci(200, 206, 7)), Q('b', ci(234, 202, 7)), Q('y', ci(268, 194, 7)),
          Q('p', 'M146 214Q200 236 254 214L246 224Q200 242 154 224Z'),
          A('twinkle', Q('w', star(200, 290, 12, 5)), Q('w', star(160, 320, 8, 3.4)), Q('w', star(240, 316, 8, 3.4)))
        )
      ];
    } },
    { id: 'skr', name: 'Skarb pirata', pack: 'bajki', build: function () {
      return [
        Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(340, 60, 34, 48, 10)), Q('y', ci(340, 60, 26))), A('drift', Q('w', cloud(80, 80, 100))),
        Q('b', waves(240, 12)), Q('t', waves(290, 10)),
        Q('l', 'M30 330Q60 262 200 262Q340 262 380 330Q300 360 200 360Q100 360 30 330Z'),
        A('sway',
          Q('u', 'M90 300Q80 230 104 150L116 152Q96 230 106 300Z'),
          Q('G', leaf(110, 150, 40, 140, 16)), Q('G', leaf(110, 150, 176, 132, 16)), Q('G', leaf(110, 150, 70, 196, 14)), Q('G', leaf(110, 150, 158, 196, 14)), Q('d', leaf(110, 150, 112, 96, 12)),
          Q('B', ci(104, 160, 8)), Q('B', ci(120, 164, 8))
        ),
        Q('B', P([190, 236, 300, 236, 296, 196, 194, 196])), Q('y', rc(232, 196, 26, 40)),
        A('twinkle', Q('y', ci(214, 236, 12)), Q('y', ci(240, 232, 12)), Q('y', ci(266, 238, 12)), Q('r', gem(226, 222, 9)), Q('G', gem(254, 220, 9))),
        Q('B', rc(186, 238, 128, 70, 4)), Q('y', rc(186, 238, 128, 12)), Q('y', rc(232, 238, 26, 70)), Q('a', rc(237, 258, 16, 20, 3)), K(ci(245, 266, 3)),
        A('twinkle', Q('y', ci(170, 312, 10)), Q('y', ci(330, 310, 10)), Q('y', ci(150, 330, 9)), Q('b', gem(350, 330, 9)), Q('r', gem(316, 334, 7))),
        A('wiggle', Q('r', P([40, 360, 60, 340, 70, 380]))),
        Q('B', el(60, 236, 30, 7)), L('M60 236V196'), Q('w', P([62, 198, 62, 230, 86, 230]))
      ];
    } },
    { id: 'kar', name: 'Kareta z dyni', pack: 'bajki', build: function () {
      function wheel(cx, cy, r) { return [Q('y', ci(cx, cy, r)), Q('p', ci(cx, cy, r * 0.74)), L('M' + (cx - r * 0.74) + ' ' + cy + 'H' + (cx + r * 0.74) + 'M' + cx + ' ' + (cy - r * 0.74) + 'V' + (cy + r * 0.74)), Q('y', ci(cx, cy, r * 0.22))]; }
      return [
        Q('p', rc(0, 0, 400, 400)), Q('l', ci(330, 70, 32)), Q('p', ci(316, 60, 30)),
        A('twinkle', Q('y', star(50, 50, 10, 4)), Q('y', star(150, 30, 7, 3)), Q('y', star(240, 90, 8, 3.4)), Q('y', star(380, 180, 7, 3))),
        Q('G', 'M0 322Q200 300 400 324V400H0Z'),
        A('bob',
          Q('G', 'M196 108Q190 90 204 80Q216 74 224 82Q210 88 208 108Z'), Q('G', leaf(206, 100, 244, 84, 8)),
          Q('o', el(130, 214, 70, 92)), Q('o', el(270, 214, 70, 92)), Q('o', el(200, 214, 76, 104)),
          Q('y', 'M166 120L176 96L188 112L200 90L212 112L224 96L234 120Z'),
          Q('s', 'M168 236V188Q200 150 232 188V236Z'), L('M200 160V236M168 210H232'),
          Q('k', 'M168 188Q178 220 168 236Z'), Q('k', 'M232 188Q222 220 232 236Z'),
          L('M128 152Q112 214 128 280M272 152Q288 214 272 280'),
          Q('y', rc(100, 300, 200, 10, 5)),
          wheel(130, 318, 34), wheel(276, 318, 34)
        ),
        A('sway', Q('k', flower(40, 320, 6, 16, 5)), Q('y', ci(40, 320, 6))),
        A('sway', Q('w', flower(366, 330, 6, 16, 5)), Q('y', ci(366, 330, 6)))
      ];
    } },
    { id: 'skz', name: 'Domek skrzata', pack: 'bajki', build: function () {
      return [
        Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(64, 60, 34, 48, 10)), Q('y', ci(64, 60, 26))), A('drift', Q('w', cloud(250, 74, 110))),
        Q('G', 'M0 290Q200 266 400 292V400H0Z'),
        Q('c', 'M146 320Q136 250 150 200H250Q264 250 254 320Z'),
        Q('B', 'M178 320V280Q200 256 222 280V320Z'), Q('y', ci(214, 298, 4)),
        Q('y', ci(200, 226, 16)), L('M200 210V242M184 226H216'),
        A('bob', Q('a', ci(296, 88, 9)), Q('a', ci(312, 66, 12))),
        Q('B', rc(280, 98, 18, 40, 2)),
        Q('r', 'M80 214Q80 104 200 104Q320 104 320 214Q200 236 80 214Z'),
        Q('w', ci(140, 160, 16)), Q('w', ci(200, 132, 18)), Q('w', ci(262, 162, 16)), Q('w', ci(198, 192, 12)), Q('w', ci(108, 202, 8)), Q('w', ci(294, 204, 8)),
        Q('a', el(200, 336, 20, 8)), Q('a', el(214, 358, 22, 9)), Q('a', el(196, 384, 24, 10)),
        Q('u', rc(36, 300, 8, 60, 2)), Q('u', rc(70, 300, 8, 60, 2)), Q('u', rc(30, 314, 54, 8, 3)), Q('u', rc(30, 338, 54, 8, 3)),
        A('sway', L('M330 380V340'), Q('G', leaf(330, 364, 352, 350, 6)), Q('k', flower(330, 332, 7, 18, 5)), Q('y', ci(330, 332, 7))),
        A('sway', L('M366 384V352'), Q('b', flower(366, 344, 6, 15, 5)), Q('y', ci(366, 344, 6))),
        A('fly', Q('o', el(120, 76, 12, 9)), Q('o', el(140, 76, 12, 9)), L('M130 66V88'))
      ];
    } },

    // ===== Słodkości =====
    { id: 'bab', name: 'Babeczka', pack: 'slodkie', build: function () {
      return [
        Q('k', rc(0, 0, 400, 400)),
        A('twinkle', Q('w', heart(56, 62, 14)), Q('w', heart(346, 70, 12)), Q('y', star(60, 230, 12, 5)), Q('y', star(352, 240, 12, 5)), Q('w', heart(330, 330, 10))),
        Q('v', rc(0, 340, 400, 60)), Q('w', el(200, 346, 120, 14)),
        Q('b', P([120, 236, 280, 236, 256, 344, 144, 344])), L('M152 236L164 344M184 236L188 344M216 236L212 344M248 236L236 344'),
        A('wiggle',
          Q('u', 'M116 240Q110 210 140 206H260Q290 210 284 240Z'),
          Q('w', 'M104 228Q100 190 150 190H250Q300 190 296 228Q200 250 104 228Z'),
          Q('w', 'M124 192Q120 150 170 152H230Q280 150 276 192Q200 208 124 192Z'),
          Q('w', 'M150 156Q148 118 200 112Q252 118 250 156Q200 168 150 156Z'),
          L('M200 112Q196 98 208 88'),
          Q('r', ci(204, 96, 16)), W(ci(198, 90, 4)), L('M206 82Q212 64 228 58'),
          Q('y', sprinkle(140, 214, 30)), Q('b', sprinkle(176, 222, -20)), Q('g', sprinkle(226, 222, 40)), Q('p', sprinkle(260, 212, -30)),
          Q('o', sprinkle(160, 176, -40)), Q('y', sprinkle(206, 182, 10)), Q('b', sprinkle(244, 174, 50)), Q('g', sprinkle(190, 138, 30)), Q('p', sprinkle(222, 140, -20))
        )
      ];
    } },
    { id: 'don', name: 'Donut i kakao', pack: 'slodkie', build: function () {
      var g = 'M84 222Q80 160 150 156Q218 154 222 214Q224 240 212 246Q206 264 196 250Q184 270 170 256Q156 276 142 258Q128 270 118 254Q96 260 92 246Q84 240 84 222Z';
      return [
        Q('c', rc(0, 0, 400, 400)), Q('s', rc(0, 0, 400, 40)), Q('s', rc(0, 80, 400, 40)), Q('s', rc(0, 160, 400, 40)),
        Q('u', rc(0, 300, 400, 100)), L('M0 340H400'),
        Q('w', el(152, 300, 108, 18)),
        Q('u', el(152, 236, 82, 64) + el(152, 228, 18, 12), 'e'),
        Q('k', g + el(152, 226, 26, 18), 'e'),
        Q('y', sprinkle(112, 196, 30)), Q('b', sprinkle(146, 178, -20)), Q('w', sprinkle(186, 190, 40)), Q('g', sprinkle(118, 232, -40)), Q('o', sprinkle(190, 230, 20)), Q('p', sprinkle(160, 248, -10)),
        Q('w', el(306, 312, 70, 12)),
        Q('b', 'M262 196H350V292Q350 310 332 310H280Q262 310 262 292Z'), Q('b', 'M350 214Q384 214 384 244Q384 274 350 274V260Q370 260 370 244Q370 228 350 228Z'),
        Q('B', el(306, 198, 44, 9)),
        A('bob', Q('w', rc(276, 180, 22, 20, 6)), Q('w', rc(304, 176, 22, 20, 6)), Q('k', rc(290, 166, 20, 18, 6))),
        A('bob', L('M290 150Q280 130 292 110M318 150Q328 130 316 108')),
        Q('w', heart(306, 254, 14))
      ];
    } },
    { id: 'liz', name: 'Lizaki', pack: 'slodkie', build: function () {
      return [
        Q('v', rc(0, 0, 400, 400)),
        A('twinkle', Q('y', star(44, 40, 10, 4)), Q('y', star(360, 34, 10, 4)), Q('w', star(370, 230, 8, 3.4)), Q('w', star(30, 200, 8, 3.4))),
        Q('w', 'M0 330Q200 310 400 332V400H0Z'),
        A('sway', Q('w', rc(196, 150, 8, 190, 3)), swirlRings(200, 120, 74, ['r', 'w', 'r', 'w', 'r', 'w']), Q('b', bow(200, 196, 18))),
        A('sway', Q('w', rc(86, 200, 7, 140, 3)), swirlRings(90, 178, 46, ['g', 'y', 'g', 'y']), Q('k', bow(90, 228, 13))),
        A('sway', Q('w', rc(306, 204, 7, 136, 3)), swirlRings(310, 182, 46, ['p', 'k', 'p', 'k']), Q('y', bow(310, 232, 13))),
        A('wiggle', Q('o', wrapEnds(120, 364, 22, 12)), Q('o', el(120, 364, 24, 16)), L('M112 354Q120 364 112 374M128 354Q136 364 128 374')),
        A('wiggle', Q('t', wrapEnds(284, 366, 22, 12)), Q('t', el(284, 366, 24, 16)), L('M276 356Q284 366 276 376M292 356Q300 366 292 376'))
      ];
    } },
    { id: 'nal', name: 'Placuszki', pack: 'slodkie', build: function () {
      return [
        Q('l', rc(0, 0, 400, 400)),
        Q('b', rc(0, 290, 400, 110)), Q('s', rc(0, 312, 400, 16)), Q('s', rc(0, 350, 400, 16)),
        Q('w', el(170, 296, 140, 30)), Q('w', el(170, 290, 110, 18)),
        Q('u', el(170, 278, 100, 22)), Q('u', el(170, 256, 100, 22)), Q('u', el(170, 234, 100, 22)), Q('u', el(170, 212, 100, 22)),
        Q('B', 'M82 208Q80 186 170 184Q260 186 258 208Q252 222 244 214Q240 246 230 216Q214 226 200 214Q190 240 180 216Q150 224 130 216Q120 236 112 216Q92 222 82 208Z'),
        Q('l', rc(150, 178, 40, 22, 6)),
        A('hop', Q('r', 'M210 178Q196 160 210 152Q218 148 226 156Q234 148 242 152Q256 160 242 178Q234 188 226 190Q218 188 210 178Z'), Q('G', P([214, 154, 226, 144, 238, 154, 226, 160]))),
        Q('n', ci(100, 300, 9)), Q('n', ci(118, 306, 9)), Q('n', ci(250, 302, 9)),
        Q('w', 'M314 180H372L366 300Q366 310 356 310H330Q320 310 320 300Z'), Q('w', 'M318 218H368L364 298Q364 304 356 304H330Q322 304 322 298Z'),
        A('wiggle', Q('w', ci(64, 84, 32)), Q('y', ci(64, 84, 26)), L('M64 84V66M64 84L78 92'), K(ci(64, 84, 3.5)))
      ];
    } },

    // ===== Połącz kropki: connect the numbers first, then color =====
    { id: 'kry', name: 'Rybka', pack: 'kropki', free: true,
      dots: [312, 196, 296, 168, 268, 148, 232, 138, 196, 140, 168, 152, 146, 168, 110, 136, 94, 146, 116, 198, 94, 252, 110, 262, 146, 230, 170, 248, 200, 262, 236, 262, 270, 252, 298, 228],
      build: function () {
        return [
          Q('s', rc(0, 0, 400, 400)), A('bob', bubble(336, 120, 10), bubble(350, 92, 6)),
          Q('l', 'M0 330Q100 312 200 328Q300 344 400 320V400H0Z'),
          A('sway', Q('G', weed(50, 400, 150, 13))), A('sway', Q('d', weed(350, 400, 120, 11))),
          A('swim',
            Q('o', 'M196 142Q214 106 252 118Q240 130 238 144Z'),
            Q('o', 'M146 168Q120 140 104 138Q92 140 96 150L116 198L96 248Q94 260 110 260Q128 254 146 230Z'),
            Q('y', 'M312 196Q300 150 240 138Q176 134 146 168Q132 198 146 230Q176 266 240 262Q296 252 312 196Z'),
            Q('o', 'M244 144Q226 200 244 258Q200 200 244 144Z'), Q('o', 'M200 140Q184 200 200 262Q164 200 200 140Z'),
            Q('o', 'M226 214Q238 238 260 232Q250 220 248 210Z'),
            eye(276, 184, 7), L('M300 214Q292 220 284 216')
          ),
          Q('k', 'M150 352Q150 330 172 330Q194 330 194 352Z'), L('M172 352V334M172 352L160 336M172 352L184 336')
        ];
      } },
    { id: 'kzl', name: 'Żaglówka', pack: 'kropki',
      dots: [84, 262, 120, 316, 200, 316, 280, 316, 324, 262, 252, 262, 208, 262, 208, 242, 252, 242, 296, 242, 252, 158, 208, 74, 198, 74, 198, 168, 198, 262, 140, 262],
      build: function () {
        return [
          Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(66, 62, 34, 48, 10)), Q('y', ci(66, 62, 26))), A('drift', Q('w', cloud(250, 70, 100))),
          A('fly', L('M120 120q8-8 16 0q8-8 16 0')),
          A('wiggle',
            Q('B', rc(198, 74, 10, 190, 2)), Q('w', P([208, 242, 296, 242, 208, 74])), Q('r', P([196, 100, 196, 242, 120, 242])), Q('y', P([208, 74, 236, 82, 208, 90])),
            Q('r', P([84, 262, 324, 262, 280, 316, 120, 316])), Q('w', rc(100, 276, 208, 10)),
            Q('y', ci(150, 298, 6)), Q('y', ci(200, 298, 6)), Q('y', ci(250, 298, 6))
          ),
          Q('b', waves(310, 12)), Q('t', waves(350, 12)),
          A('swim', Q('o', P([96, 376, 112, 364, 112, 388])), Q('y', el(80, 376, 18, 11)), K(ci(71, 373, 2.2)))
        ];
      } },
    { id: 'kko', name: 'Rudy kotek', pack: 'kropki',
      dots: [140, 92, 166, 128, 200, 122, 234, 128, 260, 92, 266, 150, 256, 190, 268, 216, 292, 270, 290, 330, 250, 340, 200, 340, 150, 340, 110, 330, 108, 270, 132, 216, 144, 190, 134, 150],
      build: function () {
        return [
          Q('c', rc(0, 0, 400, 400)), Q('b', rc(0, 330, 400, 70)), Q('w', el(200, 350, 170, 22)),
          Q('t', rc(300, 40, 76, 90, 6)), Q('s', rc(310, 50, 56, 70, 3)), L('M338 50V120M310 85H366'),
          A('wiggle', Q('o', 'M280 320Q340 330 336 270Q334 248 348 246Q362 248 358 268Q364 346 284 338Z')),
          A('wiggle',
            Q('o', P([140, 92, 176, 132, 134, 150])), Q('o', P([260, 92, 224, 132, 266, 150])), Q('k', P([146, 106, 164, 132, 140, 142])), Q('k', P([254, 106, 236, 132, 260, 142])),
            Q('o', 'M132 216Q104 250 110 330Q150 342 200 342Q250 342 290 330Q296 250 268 216Z'), Q('w', el(200, 290, 42, 46)),
            Q('o', 'M200 122Q264 122 266 160Q266 200 200 206Q134 200 134 160Q136 122 200 122Z'),
            Q('o', el(166, 336, 22, 12)), Q('o', el(234, 336, 22, 12)), L('M160 332v8M172 332v8M228 332v8M240 332v8'),
            Q('g', el(178, 160, 11, 13)), Q('g', el(222, 160, 11, 13)), K(el(178, 162, 4, 9)), K(el(222, 162, 4, 9)), W(ci(175, 156, 2.6)), W(ci(219, 156, 2.6)),
            Q('k', P([192, 178, 208, 178, 200, 186])), L('M200 186Q194 196 186 192M200 186Q206 196 214 192'),
            L('M170 184L134 180M170 190L136 196M230 184L266 180M230 190L264 196'),
            Q('r', rc(156, 206, 88, 12, 6)), Q('y', ci(200, 222, 8))
          )
        ];
      } },
    { id: 'kdi', name: 'Dinozaur', pack: 'kropki',
      dots: [30, 300, 90, 260, 150, 220, 200, 214, 240, 196, 262, 150, 270, 100, 290, 74, 330, 70, 356, 88, 350, 108, 312, 110, 300, 140, 298, 200, 300, 250, 294, 300, 294, 340, 264, 340, 258, 300, 220, 306, 196, 306, 190, 340, 160, 340, 156, 300, 110, 296],
      build: function () {
        return [
          Q('s', rc(0, 0, 400, 400)), A('drift', Q('w', cloud(20, 70, 100)), Q('w', cloud(300, 180, 80))),
          Q('G', P([300, 330, 352, 236, 420, 330])),
          Q('g', 'M0 320Q200 300 400 324V400H0Z'),
          A('hop',
            Q('G', 'M262 300Q260 330 264 340H294Q296 320 292 300Z'), Q('G', 'M156 300Q154 330 160 340H190Q194 320 196 300Z'),
            Q('g', 'M30 300Q90 266 150 220Q200 200 240 196Q262 150 270 100Q276 72 310 70Q350 70 356 88Q358 106 312 110Q302 140 300 200Q304 270 292 300Q250 312 196 306Q140 306 110 296Q70 300 30 300Z'),
            Q('l', 'M296 220Q280 280 226 296Q270 300 292 286Q302 256 298 214Z'),
            Q('G', 'M222 340V296H260V340Z'), Q('G', 'M118 336V292H154V336Z'),
            L('M226 340v-8M240 340v-8M254 340v-8M122 336v-8M136 336v-8M148 336v-8'),
            Q('G', ci(150, 252, 12)), Q('G', ci(196, 236, 10)), Q('G', ci(110, 276, 8)),
            eye(316, 86, 5), L('M332 102Q340 104 348 98'), K(ci(350, 84, 2))
          ),
          A('sway', L('M60 384V350'), Q('y', flower(60, 342, 6, 15, 5)), Q('o', ci(60, 342, 6)))
        ];
      } },
    { id: 'kpt', name: 'Ptaszek', pack: 'kropki',
      dots: [100, 220, 120, 176, 150, 150, 192, 140, 222, 112, 260, 108, 290, 126, 320, 134, 296, 150, 292, 186, 300, 230, 280, 268, 230, 288, 180, 290, 140, 300, 70, 330, 90, 290, 60, 270],
      build: function () {
        return [
          Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(340, 60, 32, 44, 10)), Q('y', ci(340, 60, 24))),
          Q('B', 'M0 330Q100 312 220 318Q330 326 400 312V330Q300 344 200 338Q100 334 0 348Z'),
          A('sway', Q('G', leaf(40, 336, 20, 296, 10)), Q('G', leaf(300, 324, 330, 290, 10)), Q('d', leaf(360, 322, 390, 340, 8))),
          A('hop',
            L('M200 290V322M180 322H210M236 286V318M226 318H250'),
            Q('b', 'M150 260Q110 290 70 330Q86 300 90 290Q70 282 60 270Q100 260 120 240Z'),
            Q('b', 'M100 220Q110 150 192 140Q216 106 262 108Q300 116 296 150Q290 190 300 230Q290 270 230 288Q160 296 120 270Q96 250 100 220Z'),
            Q('o', 'M210 200Q260 220 290 196Q300 240 270 266Q240 284 210 280Q184 240 210 200Z'),
            Q('s', 'M142 194Q194 170 230 212Q200 250 132 248Q118 224 142 194Z'), L('M150 230Q180 222 206 228M154 210Q180 206 204 214'),
            Q('y', P([290, 126, 322, 134, 294, 150])), eye(262, 132, 6)
          )
        ];
      } },
    { id: 'kmo', name: 'Motylek', pack: 'kropki',
      dots: [200, 120, 230, 90, 280, 66, 330, 74, 344, 120, 316, 172, 270, 196, 316, 220, 334, 268, 310, 318, 262, 316, 222, 278, 200, 300, 178, 278, 138, 316, 90, 318, 66, 268, 84, 220, 130, 196, 84, 172, 56, 120, 70, 74, 120, 66, 170, 90],
      build: function () {
        return [
          Q('g', rc(0, 0, 400, 400)), Q('s', rc(0, 0, 400, 300)),
          A('drift', Q('w', cloud(14, 50, 70)), Q('w', cloud(320, 40, 70))),
          A('sway', L('M40 400V330'), Q('k', flower(40, 320, 9, 24, 5)), Q('y', ci(40, 320, 9))),
          A('sway', L('M364 400V340'), Q('r', flower(364, 330, 8, 20, 6)), Q('y', ci(364, 330, 8))),
          A('fly',
            Q('p', 'M200 200Q140 184 120 196Q72 210 72 260Q74 316 132 314Q180 304 200 240Z'), Q('p', 'M200 200Q260 184 280 196Q328 210 328 260Q326 316 268 314Q220 304 200 240Z'),
            Q('o', 'M200 190Q170 100 110 70Q62 66 58 120Q60 170 120 196Q160 200 200 196Z'), Q('o', 'M200 190Q230 100 290 70Q338 66 342 120Q340 170 280 196Q240 200 200 196Z'),
            Q('y', ci(118, 128, 22)), Q('y', ci(282, 128, 22)), Q('k', ci(122, 262, 18)), Q('k', ci(278, 262, 18)),
            Q('w', ci(160, 160, 9)), Q('w', ci(240, 160, 9)),
            Q('B', el(200, 220, 12, 64)), L('M194 160Q184 122 170 112M206 160Q216 122 230 112'), K(ci(170, 112, 4.5)), K(ci(230, 112, 4.5)),
            Q('B', ci(200, 150, 16)), eye(194, 148, 3), eye(206, 148, 3), L('M194 158Q200 162 206 158')
          )
        ];
      } }
  ];
  NEWPICS.forEach(function (p) { PICS.push(p); });

  // ---------- mandalas: rings of petals, dots and stars, built from a seed (the id rebuilds the same one) ----------
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // colour schemes (KEYS) and backgrounds that go with them
  var SCHEMES = ['royk', 'sbtv', 'gGyk', 'kvsm', 'yorp', 'dGgo', 'mpvk', 'tsby', 'oyGr', 'pkmy', 'bsyt', 'rkop'];
  function mandalaItems(seed, sch) {
    var R = rng(seed), pick = function (a) { return a[Math.floor(R() * a.length)]; };
    var keys = SCHEMES[sch != null ? sch : Math.floor(R() * SCHEMES.length)].split('');
    var bg = pick('wclv'.split('').filter(function (k) { return keys.indexOf(k) < 0; }));
    var ki = Math.floor(R() * keys.length), key = function () { return keys[(ki++) % keys.length]; };
    var n = pick([6, 8, 8, 10, 12]), cx = 200, cy = 200, top = -Math.PI / 2, out = [Q(bg, rc(0, 0, 400, 400))];
    // corners
    var ck = key(), ck2 = key(), ct = Math.floor(R() * 3);
    [[0, 0], [400, 0], [400, 400], [0, 400]].forEach(function (c) {
      var x = c[0] ? 362 : 38, y = c[1] ? 362 : 38;
      if (ct === 0) out.push(Q(ck, ci(c[0], c[1], 76)), Q(ck2, ci(c[0], c[1], 46)));
      else if (ct === 1) out.push(Q(ck, flower(x, y, 9, 24, 6)), Q(ck2, ci(x, y, 9)));
      else out.push(Q(ck, heart(x, y + 2, 17)));
    });
    var r = 188, layer = 0;
    while (r > 58) {
      var t = Math.round(26 + R() * 16), base = Math.floor(R() * 4), deco = Math.floor(R() * 4), k1 = key(), k2 = key(), k3 = R() < 0.5 ? k2 : key();
      if (base === 0 && deco === 3) deco = Math.floor(R() * 3);
      var m = (base === 1 || base === 2) && R() < 0.4 ? n * 2 : n, st = Math.PI * 2 / m, off = (layer % 2) * st / 2, g = [];
      if (base === 1) g.push(Q(k1, flower(cx, cy, r - t * 0.55, r, m, top + off)));
      else if (base === 2) g.push(Q(k1, star(cx, cy, r, r - t * 0.62, m, top + off)));
      else if (base === 3) g.push(Q(k1, ci(cx, cy, r)), Q(k2, el(cx, cy, r - 6) + el(cx, cy, r - t + 8), 'e'));
      else g.push(Q(k1, ci(cx, cy, r)));
      var rm = r - t * 0.5, room = Math.PI * rm / m;
      for (var i = 0; i < m && deco !== 3; i++) {
        var a = top + off + i * st, k = i % 2 ? k3 : k2, p = polar(cx, cy, rm, a);
        if (base === 3 && deco !== 0) break;
        if (deco === 0) g.push(Q(k, ci(p[0], p[1], f(Math.min(t * 0.26, room * 0.55)))));
        else if (deco === 1) { var p0 = polar(cx, cy, r - t * 0.92, a), p1 = polar(cx, cy, r - t * 0.12, a); g.push(Q(k, leaf(p0[0], p0[1], p1[0], p1[1], Math.min(t * 0.2, room * 0.38)))); }
        else g.push(Q(k, star(p[0], p[1], f(Math.min(t * 0.36, room * 0.7)), f(Math.min(t * 0.36, room * 0.7) * 0.45), 5, a)));
      }
      out.push(A(layer % 2 ? 'spinr' : 'spin', g));
      r -= t; layer++;
    }
    var kc = key();
    out.push(A('spin', Q(kc, flower(cx, cy, r * 0.5, r, n, top)), Q(key(), ci(cx, cy, f(r * 0.46))), Q(kc === bg ? key() : bg, ci(cx, cy, f(r * 0.18)))));
    return out;
  }
  var MANDALAS = [['m1', 'Słońce', 0], ['m2', 'Morze', 1], ['m3', 'Ogród', 2], ['m4', 'Cukierki', 3], ['m5', 'Zachód', 4], ['m6', 'Las', 5],
    ['m7', 'Kwiaty', 6], ['m8', 'Woda', 7], ['m9', 'Jesień', 8], ['m10', 'Bajka', 9], ['m11', 'Lód', 10], ['m12', 'Owoce', 11]];
  MANDALAS.forEach(function (m, i) {
    PICS.push({ id: m[0], name: m[1], pack: 'mandale', md: true, free: i === 0, build: function () { return mandalaItems(4099 + i * 7919, m[2]); } });
  });

  // ---------- fractals: the same shape again and again, smaller each time. Only a few levels, so the smallest
  // field is still about 30 units across (a fingertip on a phone). Every builder takes colour keys c (KEYS),
  // c[0] first; "Obrazek dnia" on fractal days shifts the other keys, so the same shape gets new colours. ----------
  function poly(a) { var o = []; a.forEach(function (p) { o.push(p[0], p[1]); }); return P(o); }
  function mid(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function pad(p, u, v, i, j) { return [p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j]; }
  function sector(cx, cy, r, a0, a1) { var p = polar(cx, cy, r, a0), q = polar(cx, cy, r, a1); return 'M' + cx + ' ' + cy + 'L' + f(p[0]) + ' ' + f(p[1]) + 'A' + r + ' ' + r + ' 0 0 1 ' + f(q[0]) + ' ' + f(q[1]) + 'Z'; }
  // Sierpiński: every triangle has a hole in the middle and three smaller triangles around it (3 levels)
  function fSie(c) {
    var out = [Q(c[0], P([0, 0, 200, 0, 0, 400])), Q(c[0], P([200, 0, 400, 0, 400, 400])), A('spin', L(rays(54, 62, 38, 52, 10)), Q('y', ci(54, 62, 28)))];
    function sie(t, l, r, d, pos, g) {
      if (!d) { g.push(Q(c[4 + pos], poly([t, l, r]))); return; }
      var tl = mid(t, l, 0.5), tr = mid(t, r, 0.5), lr = mid(l, r, 0.5);
      g.push(Q(c[4 - d], poly([tl, tr, lr])));
      sie(t, tl, tr, d - 1, 0, g); sie(tl, l, lr, d - 1, 1, g); sie(tr, lr, r, d - 1, 2, g);
    }
    var T = [200, 0], Lb = [0, 400], Rb = [400, 400], tl = mid(T, Lb, 0.5), tr = mid(T, Rb, 0.5), lr = mid(Lb, Rb, 0.5);
    out.push(Q(c[1], poly([tl, tr, lr])));
    [[T, tl, tr], [tl, Lb, lr], [tr, lr, Rb]].forEach(function (s) { var g = []; sie(s[0], s[1], s[2], 2, 0, g); out.push(A('pulse', g)); });
    return out;
  }
  // Sierpiński carpet: a square of 9, the middle one is a hole; the 8 around it are carpets again (as pinwheels)
  function fDyw(c) {
    var u = 400 / 9, out = [], holes = [];
    for (var by = 0; by < 3; by++) for (var bx = 0; bx < 3; bx++) {
      if (bx === 1 && by === 1) continue;
      var x = bx * 3 * u, y = by * 3 * u;
      out.push(Q(c[1], rc(x, y, 2 * u, u)), Q(c[2], rc(x + 2 * u, y, u, 2 * u)), Q(c[3], rc(x + u, y + 2 * u, 2 * u, u)), Q(c[4], rc(x, y + u, u, 2 * u)));
      holes.push(Q(c[5], rc(x + u, y + u, u, u)));
    }
    var h = Math.PI / 2;
    return out.concat(A('twinkle', holes), [Q(c[0], rc(3 * u, 3 * u, 3 * u, 3 * u))],
      A('spin', [0, 1, 2, 3].map(function (i) { return Q(i % 2 ? c[6] : c[5], sector(200, 200, 54, i * h, i * h + h)); })));
  }
  // Koch snowflake, 2 levels, cut along its own triangle grid: no field is smaller than a diamond of two triangles
  function fKoc(c) {
    var R = 198, a = R * Math.sqrt(3) / 9, O = [200, 200], fl = [], hex = [];
    function at(r, deg) { return polar(200, 200, r, deg * Math.PI / 180); }
    for (var k = 0; k < 6; k++) {
      var phi = -90 + 60 * k, lb = at(3 * a, phi - 30), rb = at(3 * a, phi + 30), tp = at(R, phi);
      var u = mid(lb, rb, 1 / 3), v = mid(lb, tp, 1 / 3);
      u = [u[0] - lb[0], u[1] - lb[1]]; v = [v[0] - lb[0], v[1] - lb[1]];
      var p01 = pad(lb, u, v, 0, 1), p11 = pad(lb, u, v, 1, 1), p02 = pad(lb, u, v, 0, 2), p21 = pad(lb, u, v, 2, 1), p12 = pad(lb, u, v, 1, 2);
      var X = [p01[0] + p02[0] - p11[0], p01[1] + p02[1] - p11[1]], Y = [p21[0] + p12[0] - p11[0], p21[1] + p12[1] - p11[1]];
      var w1 = mid(O, lb, 1 / 3), w2 = mid(O, rb, 1 / 3), w3 = mid(O, rb, 2 / 3), w4 = mid(O, lb, 2 / 3);
      hex.push(w1);
      fl.push(Q(c[2], poly([w1, w2, w3, w4])), Q(c[3], poly([w4, w3, rb, lb])),
        Q(c[4], poly([lb, pad(lb, u, v, 3, 0), p21, p11, p01])), Q(c[5], poly([p11, p12, pad(lb, u, v, 0, 3), p02])),
        Q(c[6], poly([p01, p11, p02, X])), Q(c[6], poly([p11, p21, Y, p12])));
    }
    return [Q(c[0], rc(0, 0, 400, 400)), A('twinkle', [[34, 34], [366, 34], [366, 366], [34, 366]].map(function (p) { return Q(c[6], ci(p[0], p[1], 20)); })),
      A('spinr', Q(c[1], poly(hex)), fl)];
  }
  // Pythagoras tree: on every square a roof, on both sides of the roof a smaller square (3 levels), apples on top
  function fPit(c) {
    var houses = [], leaves = [], fruit = [];
    function go(p0, p1, d) {
      var n = [p1[1] - p0[1], p0[0] - p1[0]], p2 = [p1[0] + n[0], p1[1] + n[1]], p3 = [p0[0] + n[0], p0[1] + n[1]], s = Math.hypot(n[0], n[1]);
      if (d === 3) {
        leaves.push(Q(c[4], poly([p0, p1, p2, p3])));
        fruit.push(Q(c[5], ci(f((p2[0] + p3[0]) / 2 + n[0] * 0.51), f((p2[1] + p3[1]) / 2 + n[1] * 0.51), f(s * 0.55))));
        return;
      }
      var ap = [(p2[0] + p3[0]) / 2 + n[0] / 2, (p2[1] + p3[1]) / 2 + n[1] / 2];
      houses.push(Q(c[1 + d], poly([p0, p1, p2, ap, p3])));
      go(p3, ap, d + 1); go(ap, p2, d + 1);
    }
    go([155, 382], [245, 382], 0);
    return [Q(c[0], rc(0, 0, 400, 400)), A('spin', L(rays(58, 56, 36, 50, 10)), Q('y', ci(58, 56, 27))), A('drift', Q('w', cloud(270, 82, 100))),
      Q(c[6], 'M0 366Q200 340 400 366V400H0Z'), A('sway', houses, leaves, fruit)];
  }
  // Heighway dragon: fold a strip of paper in half 5 times and open it; every piece of the strip is a field
  function fSmo(c) {
    var x = 0, y = 0, dx = 1, dy = 0, cs = [], i, n = 32;
    for (i = 1; i <= n; i++) {
      cs.push([x + dx / 2, y + dy / 2]);
      x += dx; y += dy;
      var t = dx;
      if ((((i & -i) << 1) & i) !== 0) { dx = -dy; dy = t; } else { dx = dy; dy = -t; }
    }
    var b = [1e9, 1e9, -1e9, -1e9], h = 0.5;
    cs.forEach(function (p) { b = [Math.min(b[0], p[0] - h), Math.min(b[1], p[1] - h), Math.max(b[2], p[0] + h), Math.max(b[3], p[1] + h)]; });
    var k = Math.min(380 / (b[2] - b[0]), 380 / (b[3] - b[1])), ox = 200 - (b[0] + b[2]) / 2 * k, oy = 200 - (b[1] + b[3]) / 2 * k, s = k / 2;
    var body = cs.map(function (p, j) { var x = ox + p[0] * k, y = oy + p[1] * k; return Q(c[1 + Math.floor(j * 5 / n)], P([x - s, y, x, y - s, x + s, y, x, y + s])); });
    // a head where the strip starts, looking away from the body
    var h0 = [ox + cs[0][0] * k, oy + cs[0][1] * k], dir = [cs[0][0] - cs[1][0], cs[0][1] - cs[1][1]], hx = h0[0] + dir[0] * k * 1.1, hy = h0[1] + dir[1] * k * 1.1;
    var head = [Q(c[1], ci(f(hx), f(hy), f(s * 1.25)))].concat(eye(f(hx + dir[0] * s * 0.5 - dir[1] * s * 0.45), f(hy + dir[1] * s * 0.5 + dir[0] * s * 0.45), 5));
    return [Q(c[0], rc(0, 0, 400, 400)), A('drift', Q('w', cloud(16, 120, 96)), Q('w', cloud(290, 330, 96))), A('fly', head, body)];
  }
  // H-tree: at both ends of every bar a bar across it, half as long every second level (4 levels), lamps at the 16 ends
  function fHdr(c) {
    var out = [Q(c[0], rc(0, 0, 200, 200)), Q(c[5], rc(200, 0, 200, 200)), Q(c[5], rc(0, 200, 200, 200)), Q(c[0], rc(200, 200, 200, 200))], lamps = [[], [], [], []];
    var lv = [[[200, 200]]], T = [38, 36, 34, 32], len = [216, 216, 108, 108];
    for (var d = 0; d < 4; d++) {
      var nx = [], hor = d % 2 === 0;
      lv[d].forEach(function (p) {
        var l = len[d], t = T[d];
        out.push(Q(c[1 + d], hor ? rc(f(p[0] - l / 2), f(p[1] - t / 2), l, t, t / 2) : rc(f(p[0] - t / 2), f(p[1] - l / 2), t, l, t / 2)));
        nx.push(hor ? [p[0] - l / 2, p[1]] : [p[0], p[1] - l / 2], hor ? [p[0] + l / 2, p[1]] : [p[0], p[1] + l / 2]);
      });
      lv.push(nx);
    }
    lv[4].forEach(function (p, i) { lamps[(p[0] > 200 ? 1 : 0) + (p[1] > 200 ? 2 : 0)].push(Q(c[6 + i % 2], ci(f(p[0]), f(p[1]), 17))); });
    return out.concat(lamps.map(function (g) { return A('twinkle', g); }));
  }
  // circles in circles: every circle holds two half-size circles, turned a quarter each level (3 levels)
  function fKol(c) {
    var g = [];
    function arc(r, sw, x, y) { return 'A' + f(r) + ' ' + f(r) + ' 0 0 ' + sw + ' ' + f(x) + ' ' + f(y); }
    function go(cx, cy, r, side, d) {
      if (d === 3) { g.push(Q(c[7], ci(cx, cy, r))); return; }
      var h = r / 2;
      if (side) {
        g.push(Q(c[1 + d * 2], 'M' + f(cx - r) + ' ' + cy + arc(r, 1, cx + r, cy) + arc(h, 0, cx, cy) + arc(h, 0, cx - r, cy) + 'Z'),
          Q(c[2 + d * 2], 'M' + f(cx - r) + ' ' + cy + arc(r, 0, cx + r, cy) + arc(h, 1, cx, cy) + arc(h, 1, cx - r, cy) + 'Z'));
        go(cx - h, cy, h, 0, d + 1); go(cx + h, cy, h, 0, d + 1);
      } else {
        g.push(Q(c[1 + d * 2], 'M' + cx + ' ' + f(cy - r) + arc(r, 0, cx, cy + r) + arc(h, 1, cx, cy) + arc(h, 1, cx, cy - r) + 'Z'),
          Q(c[2 + d * 2], 'M' + cx + ' ' + f(cy - r) + arc(r, 1, cx, cy + r) + arc(h, 0, cx, cy) + arc(h, 0, cx, cy - r) + 'Z'));
        go(cx, cy - h, h, 1, d + 1); go(cx, cy + h, h, 1, d + 1);
      }
    }
    go(200, 200, 200, 1, 0);
    return [Q(c[0], 'M0 0H200A200 200 0 0 0 0 200Z'), Q(c[0], 'M400 0V200A200 200 0 0 0 200 0Z'), Q(c[0], 'M400 400H200A200 200 0 0 0 400 200Z'), Q(c[0], 'M0 400V200A200 200 0 0 0 200 400Z'),
      A('spin', g)];
  }
  // a whirl: every square holds a smaller square, turned a little (5 levels); the corners make four spiral arms
  function fWir(c) {
    var sq = [[0, 0], [400, 0], [400, 400], [0, 400]], out = [];
    for (var d = 0; d < 5; d++) {
      var nx = sq.map(function (p, i) { return mid(p, sq[(i + 1) % 4], 0.2); });
      for (var i = 0; i < 4; i++) out.push(Q(c[1 + i], poly([nx[i], sq[(i + 1) % 4], nx[(i + 1) % 4]])));
      sq = nx;
    }
    var t = Math.PI * 2 / 3;
    return out.concat([Q(c[0], poly(sq))], A('spin', [0, 1, 2].map(function (i) { return Q(c[5 + i], sector(200, 200, 56, i * t - Math.PI / 2, i * t + t - Math.PI / 2)); })));
  }
  // a flower of flowers: six small flowers sit on the tips of the big one
  function fKwf(c) {
    var out = [Q(c[0], rc(0, 0, 400, 400))], big = [];
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 3, l0 = polar(200, 200, 112, a + Math.PI / 6), l1 = polar(200, 200, 194, a + Math.PI / 6);
      out.push(Q(c[1], leaf(l0[0], l0[1], l1[0], l1[1], 24)));
      var p0 = polar(200, 200, 30, a), p1 = polar(200, 200, 120, a);
      big.push(Q(c[2], leaf(p0[0], p0[1], p1[0], p1[1], 31)));
    }
    out.push(A('pulse', big, Q(c[3], ci(200, 200, 42))));
    for (i = 0; i < 6; i++) {
      var q = polar(200, 200, 142, -Math.PI / 2 + i * Math.PI / 3);
      out.push(A('spin', Q(c[4], flower(f(q[0]), f(q[1]), 16, 55, 5)), Q(c[5], ci(f(q[0]), f(q[1]), 16))));
    }
    return out;
  }
  // Vicsek: a cross of five squares, every square a cross again (2 levels)
  function fVic(c) {
    var u = 42, cells = [], plus = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
    plus.forEach(function (B) {
      plus.forEach(function (C) {
        var mid1 = B[0] === 1 && B[1] === 1, mid2 = C[0] === 1 && C[1] === 1;
        cells.push(Q(c[mid1 ? (mid2 ? 1 : 2) : (mid2 ? 3 : 4)], rc(11 + (B[0] * 3 + C[0]) * u, 11 + (B[1] * 3 + C[1]) * u, u, u)));
      });
    });
    return [Q(c[0], rc(0, 0, 400, 400)), A('twinkle', [[34, 34], [366, 34], [366, 366], [34, 366]].map(function (p) { return Q(c[5], ci(p[0], p[1], 30)); })), A('spin', cells)];
  }
  // id, name, builder, colour keys (c[0], c[1], ...)
  var FRACTALS = [['fsie', 'Trójkąt Sierpińskiego', fSie, 'sbtwryo'], ['fkoc', 'Płatek Kocha', fKoc, 'nwsbtvl'], ['fpit', 'Drzewo Pitagorasa', fPit, 'sBuGgrd'],
    ['fsmo', 'Smok', fSmo, 'sGgyor'], ['fdyw', 'Dywan Sierpińskiego', fDyw, 'nrybGwk'], ['fkol', 'Koła w kołach', fKol, 'nbsmkoyt'],
    ['fhdr', 'H-drzewo', fHdr, 'lnbtgsyr'], ['fwir', 'Wir kwadratów', fWir, 'wrybGkyt'], ['fkwf', 'Kwiat fraktalny', fKwf, 'lGkovy'], ['fvic', 'Krzyż Vicseka', fVic, 'cmkvsy']];
  // shift > 0 turns the keys after c[0] round (never back to the original order)
  function fractalItems(i, shift) {
    var fr = FRACTALS[i], k = fr[3].split(''), c = [k[0]], m = k.length - 1, sh = shift ? 1 + (shift - 1) % (m - 1) : 0;
    for (var j = 1; j <= m; j++) c.push(k[1 + (j - 1 + sh) % m]);
    return fr[2](c);
  }
  FRACTALS.forEach(function (fr, i) {
    PICS.push({ id: fr[0], name: fr[1], pack: 'fraktale', fr: true, free: i === 0, build: function () { return fractalItems(i, 0); } });
  });

  // ---------- detailed pictures (games/kolorowanka-pics.js) ----------
  // Variants (id + '-s') are not in PICS: they belong to their simple picture (`base`, bought with it) and have
  // their own work slot, so old saves of the simple pictures never change.
  var DET = NG.kolDetail ? NG.kolDetail({ f: f, P: P, el: el, rc: rc, polar: polar, star: star, flower: flower, bumps: bumps, cloud: cloud, blob: blob, heart: heart,
    leaf: leaf, rays: rays, R: R, L: L, K: K, W: W, eye: eye, flat: flat, Q: Q, A: A, ell: ell, rng: rng, hashStr: hashStr, poly: poly, mid: mid, sector: sector,
    waves: waves, weed: weed, gem: gem, bubble: bubble, bow: bow }) : null;
  var VARS = [];
  if (DET) {
    MANDALAS.forEach(function (m, i) {
      var sc = DET.MSCH[i];
      VARS.push({ id: m[0] + '-s', name: m[1], base: m[0], md: true, det: true, build: function () { return DET.mandala(7001 + i * 6271, sc[0].split(''), sc[1]); } });
    });
    FRACTALS.forEach(function (fr) {
      VARS.push({ id: fr[0] + '-s', name: fr[1], base: fr[0], fr: true, det: true, build: function () { return DET.fractals[fr[0]](DET.FKEYS[fr[0]].split('')); } });
    });
    DET.pics.forEach(function (p) { p.pack = 'szczeg'; p.det = true; PICS.push(p); });
  }

  // ---------- "Rysuj": pages for drawing (free, never finished by colouring alone) ----------
  var DRAW = [
    { id: 'rk1', name: 'Czysta kartka', build: function () { return [Q('w', rc(0, 0, 400, 400))]; } },
    { id: 'rk2', name: 'Lustro', mirror: 1, build: function () { return [Q('w', rc(0, 0, 400, 400))]; } },
    { id: 'rk3', name: 'Kalejdoskop', mirror: 2, build: function () { return [Q('w', rc(0, 0, 400, 400))]; } },
    { id: 'rk4', name: 'Łąka', build: function () { return [Q('s', rc(0, 0, 400, 400)), A('spin', L(rays(340, 60, 34, 48, 10)), Q('y', ci(340, 60, 26))), Q('g', 'M0 290Q200 262 400 292V400H0Z')]; } },
    { id: 'rk5', name: 'Nocne niebo', build: function () { return [Q('n', rc(0, 0, 400, 400)), Q('l', ci(320, 76, 34)), Q('n', ci(304, 64, 32)), Q('d', 'M0 330Q100 290 200 320Q300 280 400 316V400H0Z')]; } },
    { id: 'rk6', name: 'Morze', build: function () { return [Q('s', rc(0, 0, 400, 400)), Q('b', waves(150, 12)), Q('l', 'M0 340Q200 316 400 342V400H0Z')]; } }
  ];

  // ---------- stamps: shapes around (0, 0), about 20 units big; 'r' takes the chosen fill, 'y' gold, 'k' ink, 'l' ink line ----------
  var STAMPS = [
    { n: 'gwiazdka', d: [['r', star(0, 0, 20, 8.5)]] },
    { n: 'serce', d: [['r', heart(0, 3, 15)]] },
    { n: 'kwiatek', d: [['r', flower(0, 0, 7, 17, 5)], ['y', ci(0, 0, 7)]] },
    { n: 'motylek', d: [['r', ell(-9, -7, 10, 8, -35)], ['r', ell(9, -7, 10, 8, 35)], ['r', ell(-7, 8, 7, 6, 35)], ['r', ell(7, 8, 7, 6, -35)], ['k', el(0, 0, 2.6, 12)], ['l', 'M-1 -11Q-4 -17 -8 -19M1 -11Q4 -17 8 -19']] },
    { n: 'łapka', d: [['r', el(0, 7, 10, 9)], ['r', ci(-12, -5, 4.6)], ['r', ci(-4.5, -13, 4.6)], ['r', ci(4.5, -13, 4.6)], ['r', ci(12, -5, 4.6)]] },
    { n: 'rybka', d: [['r', P([10, 0, 20, -9, 20, 9])], ['r', el(-2, 0, 15, 10)], ['k', ci(-9, -2, 2)]] },
    { n: 'księżyc', d: [['r', 'M4 -18A18 18 0 1 0 4 18A14 14 0 1 1 4 -18Z']] },
    { n: 'chmurka', d: [['r', cloud(-20, 9, 40)]] },
    { n: 'listek', d: [['r', leaf(-15, 15, 15, -15, 7)], ['l', 'M-15 15L9 -9']] },
    { n: 'iskierka', d: [['r', star(0, 0, 20, 5, 4)]] },
    { n: 'nutka', d: [['r', ell(-5, 11, 7, 5, -20)], ['k', rc(0, -16, 3.4, 27, 1)], ['k', 'M3.4 -16Q14 -12 12 -2Q10 -9 3.4 -9Z']] },
    { n: 'kropka', d: [['r', ci(0, 0, 13)]] }
  ];

  // ---------- packs ----------
  var PACKS = [
    { id: 'szczeg', name: 'Szczegółowe', fresh: true },
    { id: 'morze', name: 'Pod wodą', fresh: true },
    { id: 'bajki', name: 'Bajkowo', fresh: true },
    { id: 'slodkie', name: 'Słodkości', fresh: true },
    { id: 'kropki', name: 'Połącz kropki', fresh: true },
    { id: 'mandale', name: 'Mandale', fresh: true },
    { id: 'fraktale', name: 'Fraktale', fresh: true },
    { id: 'zwierzeta', name: 'Zwierzęta', ids: 'jez kot mot sow din pie zol bie wie lew pin slo zab psz osm kur jed akw' },
    { id: 'pojazdy', name: 'Pojazdy', ids: 'aut poc sml bln sta rak tra lat' },
    { id: 'dom', name: 'Dom i ogród', ids: 'dom ogr kwi zam grz jab owo lod tor bal cho dyn' }
  ];

  var PB = {};
  PICS.forEach(function (p, i) { p.idx = i; PB[p.id] = p; });
  VARS.forEach(function (v) { PB[v.id] = v; PB[v.base].vari = v; });
  DRAW.forEach(function (p) { p.draw = true; p.free = true; PB[p.id] = p; });
  PB.jez.free = PB.kot.free = true;   // the two free pictures from the start
  PACKS.forEach(function (pk) { if (pk.ids) pk.ids.split(' ').forEach(function (id) { PB[id].pack = pk.id; }); });
  function packPics(id) { return PICS.filter(function (p) { return p.pack === id; }); }
  // "Obrazek dnia": a mandala from the date (id dzYYYYMMDD), free on its day; gallery copies rebuild from the id.
  // Every 3rd day it is a fractal in new colours instead (id dfYYYYMMDD), so the older dz days never change.
  function dayNum(y, m, d) { return Math.round(Date.UTC(+y, m - 1, +d) / 864e5); }
  function dayId(day) { var d = day.split('-'); return (dayNum(d[0], d[1], d[2]) % 3 ? 'dz' : 'df') + day.replace(/-/g, ''); }
  function picById(id) {
    if (PB[id]) return PB[id];
    if (/^dz\d{8}$/.test(id)) return (PB[id] = { id: id, name: 'Obrazek dnia', daily: true, md: true, build: function () { return mandalaItems(hashStr(id)); } });
    if (/^df\d{8}$/.test(id)) {
      // fractal days take the fractals in turn, in new colours each round
      var k = Math.floor(dayNum(id.slice(2, 6), id.slice(6, 8), id.slice(8)) / 3), n = FRACTALS.length;
      return (PB[id] = { id: id, name: 'Obrazek dnia', daily: true, fr: true, build: function () { return fractalItems(k % n, 1 + Math.floor(k / n)); } });
    }
    return null;
  }
  function items(p) {
    if (!p._it) {
      var it = flat(p.build()), n = 0, ref = [], k = 0, dr = {};
      // detailed pictures list the regions that end up fully behind others (found by the tests): they are left out
      if (p.drop) { p.drop.forEach(function (i) { dr[i] = 1; }); it = it.filter(function (x) { return x[0] !== 'r' || !dr[k++]; }); }
      p._it = it;
      it.forEach(function (x) { if (x[0] === 'r') { x.ri = n++; ref.push(x.c ? KEYS.indexOf(x.c) : -1); } });
      p.n = n;
      p.ref = ref.every(function (v) { return v >= 0; }) ? ref : null;
    }
    return p._it;
  }
  function nRegions(p) { items(p); return p.n; }
  function hasRef(p) { items(p); return !!p.ref; }

  // ---------- codes: one char per region; '.' = empty ----------
  // patterns 0-5 and the rainbow keep their old codes; the newer fills (glitter, shading, waves) follow them
  function codeChar(pat, col) {
    var c = pat < RB ? pat * NP + col : pat === RB ? RB * NP : RB * NP + 1 + (pat - RB - 1) * NP + col;
    return String.fromCharCode(0x100 + c);
  }
  function decode(ch) {
    if (!ch || ch === '.') return null;
    var c = ch.charCodeAt(0) - 0x100;
    if (c < 0) return null;
    if (c < RB * NP) return { pat: Math.floor(c / NP), col: c % NP };
    if (c === RB * NP) return { pat: RB, col: 0 };
    c -= RB * NP + 1;
    var pt = RB + 1 + Math.floor(c / NP);
    return pt < NPAT ? { pat: pt, col: c % NP } : null;
  }
  function blank(p) { return new Array(nRegions(p) + 1).join('.'); }
  function fixColors(p, s) {
    var n = nRegions(p), out = '';
    s = typeof s === 'string' ? s : '';
    for (var i = 0; i < n; i++) { var ch = s.charAt(i); out += decode(ch) ? ch : '.'; }
    return out;
  }
  function colored(s) { var n = 0; for (var i = 0; i < s.length; i++) if (s.charAt(i) !== '.') n++; return n; }

  // strokes: { c: code char, w: width, pts: [x, y, ...] } <-> string: code char, width char, then 2 chars per point (half units)
  function encStroke(s) {
    var o = s.c + String.fromCharCode(0x100 + Math.round(s.w * 2));
    for (var i = 0; i < s.pts.length; i++) o += String.fromCharCode(0x100 + Math.max(0, Math.min(800, Math.round(s.pts[i] * 2))));
    return o;
  }
  function decStroke(str) {
    if (typeof str !== 'string' || str.length < 4 || !decode(str.charAt(0))) return null;
    var pts = [];
    for (var i = 2; i + 1 < str.length; i += 2) pts.push((str.charCodeAt(i) - 0x100) / 2, (str.charCodeAt(i + 1) - 0x100) / 2);
    return { c: str.charAt(0), w: Math.max(1, (str.charCodeAt(1) - 0x100) / 2), pts: pts };
  }
  function strokeD(pts) {
    if (!pts.length) return '';
    var s = 'M' + f(pts[0]) + ' ' + f(pts[1]);
    if (pts.length === 2) return s + 'L' + f(pts[0]) + ' ' + f(pts[1]);
    for (var i = 2; i < pts.length; i += 2) s += 'L' + f(pts[i]) + ' ' + f(pts[i + 1]);
    return s;
  }
  function countPts(strokes) { var n = 0; strokes.forEach(function (s) { n += s.pts.length / 2; }); return n; }
  // stamps only join the signature when there are some, so old finished pictures keep their signature
  function sigOf(colors, strokes, stamps) {
    var s = colors + '|' + strokes.join('|') + (stamps && stamps.length ? '#' + stamps.join('') : ''), h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + s.length.toString(36);
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function plural(n, forms) { if (n === 1) return forms[0]; var d = n % 10, h = n % 100; return d >= 2 && d <= 4 && (h < 12 || h > 14) ? forms[1] : forms[2]; }

  // ---------- shared defs (patterns, gradients, masks) for the current mount ----------
  var DEFS = null, made = {};
  function defsAdd(id, tag, attrs, inner) {
    if (made[id] || !DEFS) return;
    made[id] = 1;
    var e = document.createElementNS(SVGNS, tag);
    e.setAttribute('id', id);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    e.innerHTML = inner;
    DEFS.appendChild(e);
  }
  function patInner(pat, color) {
    var c = color === '#ffffff' ? '#d6dcea' : color, bg = color === '#ffffff' ? '#ffffff' : hexMix(color, '#ffffff', 0.62);
    var b = '<rect width="20" height="20" fill="' + bg + '"/>';
    if (pat === 1) return b + '<circle cx="5" cy="5" r="3.2" fill="' + c + '"/><circle cx="15" cy="15" r="3.2" fill="' + c + '"/>';
    if (pat === 2) return b + '<path d="M-5 5L5 -5M-5 25L25 -5M15 25L25 15" stroke="' + c + '" stroke-width="5"/>';
    if (pat === 3) return b + '<rect width="10" height="10" fill="' + c + '"/><rect x="10" y="10" width="10" height="10" fill="' + c + '"/>';
    if (pat === 4) return b + '<path d="' + heart(10, 10, 5) + '" fill="' + c + '"/>';
    if (pat === GL) {
      var w = color === '#ffffff' || color === '#fff08a' || color === '#f2e6c9', sp = w ? GOLD : '#ffffff';
      return '<rect width="20" height="20" fill="' + color + '"/><path d="M5 1.5L6 4.9 9.5 6 6 7.1 5 10.5 4 7.1 0.5 6 4 4.9Z" fill="' + sp + '"/>' +
        '<path d="M15 11.5L15.6 13.4 17.5 14 15.6 14.6 15 16.5 14.4 14.6 12.5 14 14.4 13.4Z" fill="' + sp + '"/>' +
        '<circle cx="15.5" cy="4" r="1.1" fill="' + sp + '" opacity=".85"/><circle cx="5" cy="16" r="1.3" fill="' + sp + '" opacity=".85"/><circle cx="10.5" cy="11" r=".7" fill="' + sp + '"/>';
    }
    if (pat === 9) return b + '<path d="M0 6Q5 1 10 6T20 6M0 16Q5 11 10 16T20 16" fill="none" stroke="' + c + '" stroke-width="2.8"/>';
    return b + '<path d="' + star(10, 10, 6, 2.6, 5) + '" fill="' + c + '"/>';
  }
  function fillOf(ch, forStroke) {
    var d = decode(ch);
    if (!d) return '#ffffff';
    if (d.pat === 0) return PAL[d.col];
    if (d.pat === RB) return forStroke ? 'url(#kol-rbu)' : 'url(#kol-rb)';
    if (d.pat === SH) {
      // shading: light top-left, darker edge (a little 3D); brush strokes get a shimmer along the line
      var c0 = PAL[d.col], lt = hexMix(c0, '#ffffff', 0.6), dk = hexMix(c0, INK, 0.28), gid = 'kol-sh' + (forStroke ? 'u' : '') + '-' + d.col;
      if (forStroke) defsAdd(gid, 'linearGradient', { gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 30, y2: 30, spreadMethod: 'reflect' }, '<stop offset="0" stop-color="' + lt + '"/><stop offset="1" stop-color="' + c0 + '"/>');
      else defsAdd(gid, 'radialGradient', { cx: '.36', cy: '.3', r: '.85' }, '<stop offset="0" stop-color="' + lt + '"/><stop offset=".55" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + dk + '"/>');
      return 'url(#' + gid + ')';
    }
    var id = 'kol-p' + d.pat + '-' + d.col;
    defsAdd(id, 'pattern', { patternUnits: 'userSpaceOnUse', width: 20, height: 20 }, patInner(d.pat, PAL[d.col]));
    return 'url(#' + id + ')';
  }
  function ensureBase() {
    var stops = '';
    RAINBOW.forEach(function (c, i) { stops += '<stop offset="' + (i / 7).toFixed(3) + '" stop-color="' + c + '"/><stop offset="' + ((i + 1) / 7).toFixed(3) + '" stop-color="' + c + '"/>'; });
    defsAdd('kol-rb', 'linearGradient', { x1: 0, y1: 0, x2: 1, y2: 1 }, stops);
    defsAdd('kol-rbu', 'linearGradient', { gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 160, y2: 160, spreadMethod: 'repeat' }, stops);
  }
  // outline width (picture units): detailed pictures have thinner lines
  function lineW(p) { return p.lw || (p.det ? 1.35 : 3); }
  function ensureMask(p, id) { defsAdd(id || 'kol-m-' + p.id, 'mask', { maskUnits: 'userSpaceOnUse', x: -6, y: -6, width: 412, height: 412 }, maskInner(items(p), lineW(p))); }
  function maskInner(list, lw) {
    lw = lw || 3;
    var rw = 'calc(var(--zs,1)*' + lw + 'px)', lwl = 'calc(var(--zs,1)*' + f(lw * 0.87) + 'px)';
    return '<g stroke-linejoin="round" stroke-linecap="round" style="stroke-width:' + rw + '">' + list.map(function (it) {
      var d = it[1];
      if (it[0] === 'r') return '<path d="' + d + '" fill="#000" stroke="#fff"' + (it[2] ? ' fill-rule="evenodd"' : '') + '/>';
      if (it[0] === 'l') return '<path d="' + d + '" fill="none" stroke="#fff" style="stroke-width:' + lwl + '"/>';
      if (it[0] === 'k') return '<path d="' + d + '" fill="#fff"/>';
      return '<path d="' + d + '" fill="#000"/>';
    }).join('') + '</g>';
  }
  function regionHTML(it, ch) { return '<path data-r="' + it.ri + '" d="' + it[1] + '" fill="' + fillOf(ch) + '"' + (it[2] ? ' fill-rule="evenodd"' : '') + '/>'; }
  function fillsHTML(p, colors) {
    return items(p).map(function (it) {
      if (it[0] === 'r') return regionHTML(it, colors.charAt(it.ri));
      if (it[0] === 'w') return '<path d="' + it[1] + '" fill="#fff" pointer-events="none"/>';
      return '';
    }).join('');
  }
  function strokeHTML(s) { return '<path d="' + strokeD(s.pts) + '" stroke="' + fillOf(s.c, true) + '" stroke-width="' + s.w + '"/>'; }
  function stampHTML(t) {
    var sc = t.s / 20, sw = f(2.4 / sc), fill = fillOf(t.c);
    return '<g transform="translate(' + f(t.x) + ' ' + f(t.y) + ') rotate(' + t.r + ') scale(' + f(sc * t.fx) + ' ' + f(sc) + ')" stroke-linejoin="round" stroke-linecap="round">' +
      STAMPS[t.k].d.map(function (q) {
        if (q[0] === 'r' || q[0] === 'y') return '<path d="' + q[1] + '" fill="' + (q[0] === 'y' ? GOLD : fill) + '" stroke="' + INK + '" stroke-width="' + sw + '"/>';
        if (q[0] === 'k') return '<path d="' + q[1] + '" fill="' + INK + '"/>';
        return '<path d="' + q[1] + '" fill="none" stroke="' + INK + '" stroke-width="' + sw + '"/>';
      }).join('') + '</g>';
  }
  // stamps <-> 7 chars: code, kind, x, y (half units), size, rotation (deg), mirrored
  function encStamp(t) { return t.c + String.fromCharCode(0x100 + t.k, 0x100 + Math.round(t.x * 2), 0x100 + Math.round(t.y * 2), 0x100 + Math.round(t.s), 0x100 + ((Math.round(t.r) % 360) + 360) % 360, 0x100 + (t.fx < 0 ? 1 : 0)); }
  function decStamp(str) {
    if (typeof str !== 'string' || str.length < 7 || !decode(str.charAt(0))) return null;
    var v = [];
    for (var i = 1; i < 7; i++) v.push(str.charCodeAt(i) - 0x100);
    if (!(v[0] >= 0 && v[0] < STAMPS.length)) return null;
    return { c: str.charAt(0), k: v[0], x: Math.max(0, Math.min(400, v[1] / 2)), y: Math.max(0, Math.min(400, v[2] / 2)), s: Math.max(6, Math.min(60, v[3])), r: v[4] % 360, fx: v[5] ? -1 : 1 };
  }
  function decList(a, fn) { return (Array.isArray(a) ? a : []).map(fn).filter(Boolean); }
  // over: extra markup on top (number labels, mirror guides)
  // clip: the editor shows more than the picture (margins, zoom), so the picture is cut at its edge
  function svgHTML(p, colors, strokes, extra, maskId, stamps, over, clip) {
    maskId = maskId || 'kol-m-' + p.id;
    ensureMask(p, maskId);
    return '<svg xmlns="' + SVGNS + '" viewBox="0 0 400 400" ' + (extra || '') + '>' + (clip ? '<g clip-path="url(#kol-clip)">' : '') + '<g class="kf">' + fillsHTML(p, colors) + '</g>' +
      '<g class="kb" fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">' + strokes.map(strokeHTML).join('') + '</g>' +
      '<rect x="-6" y="-6" width="412" height="412" fill="' + INK + '" mask="url(#' + maskId + ')" pointer-events="none"/>' +
      '<g class="kt" pointer-events="none">' + (stamps || []).map(stampHTML).join('') + '</g>' + (clip ? '</g>' : '') + (over || '') + '</svg>';
  }

  // ---------- region map: a small canvas with one colour per region (painter's order) ----------
  // It finds the visible part of every region: where its number goes in "Numery" (the point farthest from
  // its edges), which regions can't be tapped at all, and which part a brush stroke was drawn on.
  // Detailed pictures use a finer map (640) and ids up to 4095 (low byte, high nibble + a check nibble, check byte),
  // so a blended edge pixel almost never passes for a region.
  var RS = 200, RSD = 640;
  function encId(i) { return [i & 255, (i * 67 + 13) & 255, (i * 151 + 91) & 255]; }
  function encId2(i) { return [i & 255, ((i >> 8) << 4) | ((i * 7 + 3) & 15), (i * 151 + 91) & 255]; }
  function raster(p) {
    if (p._ras !== undefined) return p._ras;
    p._ras = null;
    var its = items(p), det = !!p.det, S = det ? RSD : RS, enc = det ? encId2 : encId;
    if ((!det && p.n > 250) || p.n > 4000 || !window.Path2D) return null;
    var cv = document.createElement('canvas'); cv.width = cv.height = S;
    var g = cv.getContext('2d');
    if (!g) return null;
    function col(i) { var e = enc(i); return 'rgb(' + e[0] + ',' + e[1] + ',' + e[2] + ')'; }
    g.fillStyle = col(0); g.fillRect(0, 0, S, S);
    g.scale(S / 400, S / 400);
    try {
      its.forEach(function (it) {
        var path = new Path2D(it[1]);
        if (it[0] === 'r') { g.fillStyle = col(it.ri + 1); g.fill(path, it[2] ? 'evenodd' : 'nonzero'); }
        else if (it[0] === 'l') { g.strokeStyle = col(0); g.lineWidth = det ? lineW(p) * 0.87 : 2.6; g.lineCap = 'round'; g.stroke(path); }
        else { g.fillStyle = col(0); g.fill(path); }
      });
    } catch (e) { return null; }
    var px = g.getImageData(0, 0, S, S).data, N = S * S, id = new Int16Array(N), k, x, y;
    for (k = 0; k < N; k++) {
      var r0 = px[k * 4], g0 = px[k * 4 + 1], b0 = px[k * 4 + 2], v0, e;
      if (det) { v0 = ((g0 >> 4) << 8) | r0; e = encId2(v0); id[k] = g0 === e[1] && b0 === e[2] ? v0 - 1 : -2; }
      else { e = encId(r0); id[k] = g0 === e[1] && b0 === e[2] ? r0 - 1 : -2; }   // -1 ink, -2 a blended edge pixel
    }
    // distance to the nearest other region (two-pass chamfer)
    var d = new Float32Array(N), D2 = Math.SQRT2;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      k = y * S + x; var v = id[k];
      d[k] = v < 0 || !x || !y || x === S - 1 || y === S - 1 || id[k - 1] !== v || id[k + 1] !== v || id[k - S] !== v || id[k + S] !== v ? 0 : 1e9;
    }
    for (y = 1; y < S - 1; y++) for (x = 1; x < S - 1; x++) { k = y * S + x; if (d[k]) d[k] = Math.min(d[k], d[k - 1] + 1, d[k - S] + 1, d[k - S - 1] + D2, d[k - S + 1] + D2); }
    for (y = S - 2; y > 0; y--) for (x = S - 2; x > 0; x--) { k = y * S + x; if (d[k]) d[k] = Math.min(d[k], d[k + 1] + 1, d[k + S] + 1, d[k + S + 1] + D2, d[k + S - 1] + D2); }
    var lab = [];
    for (k = 0; k < p.n; k++) lab.push({ x: 200, y: 200, d: -1, n: 0 });
    for (k = 0; k < N; k++) {
      var r = id[k];
      if (r < 0 || r >= p.n) continue;
      var L0 = lab[r]; L0.n++;
      if (d[k] > L0.d) { L0.d = d[k]; L0.x = (k % S + 0.5) * 400 / S; L0.y = (Math.floor(k / S) + 0.5) * 400 / S; }
    }
    lab.forEach(function (L1) { L1.d = Math.max(0, L1.d) * 400 / S; });
    // regions nobody can see or tap (fully behind others, or only a sliver under the lines)
    var hid = lab.map(function (L1) { return det ? L1.n < 4 || L1.d < 0.75 : L1.n < 6; });
    return (p._ras = { id: id, lab: lab, S: S, hid: hid });
  }
  function regionAtPt(ras, x, y) {
    var S = ras.S, px = Math.floor(x * S / 400), py = Math.floor(y * S / 400);
    for (var rr = 0; rr <= 3; rr++) for (var dy = -rr; dy <= rr; dy++) for (var dx = -rr; dx <= rr; dx++) {
      var X = px + dx, Y = py + dy;
      if (X < 0 || Y < 0 || X >= S || Y >= S) continue;
      var v = ras.id[Y * S + X];
      if (v >= 0) return v;
    }
    return -1;
  }

  // ---------- a finished picture comes alive: every A() group is its own layer (an SVG of its own, stacked), so
  // the browser moves whole layers instead of re-drawing hundreds of paths every frame ----------
  function aliveHTML(p, colors, strokes, stamps) {
    var segs = [], cur = null, ras = strokes.length || (stamps && stamps.length) ? raster(p) : null, segOf = [], lw = lineW(p);
    items(p).forEach(function (it) {
      var a = it.a || null;
      if (!cur || cur.a !== a) { cur = { a: a, its: [], s: [], t: [] }; segs.push(cur); }
      cur.its.push(it);
      if (it[0] === 'r') segOf[it.ri] = segs.length - 1;
    });
    function segAt(x, y) { var r = ras ? regionAtPt(ras, x, y) : -1; return r >= 0 ? segOf[r] : segs.length - 1; }
    strokes.forEach(function (s) { segs[segAt(s.pts[0], s.pts[1])].s.push(s); });
    (stamps || []).forEach(function (t) { segs[segAt(t.x, t.y)].t.push(t); });
    var moving = false, html = segs.map(function (sg, i) {
      var mid = 'kol-am-' + p.id + '-' + i;
      defsAdd(mid, 'mask', { maskUnits: 'userSpaceOnUse', x: -6, y: -6, width: 412, height: 412 }, maskInner(sg.its, lw));
      if (sg.a) moving = true;
      return '<svg xmlns="' + SVGNS + '" viewBox="0 0 400 400"' + (sg.a ? ' data-a="' + sg.a.n + '"' : '') + '><g class="af">' + sg.its.map(function (it) {
        if (it[0] === 'r') return regionHTML(it, colors.charAt(it.ri));
        return it[0] === 'w' ? '<path d="' + it[1] + '" fill="#fff"/>' : '';
      }).join('') + '</g><g fill="none" stroke-linecap="round" stroke-linejoin="round">' + sg.s.map(strokeHTML).join('') + '</g>' +
        '<rect x="-6" y="-6" width="412" height="412" fill="' + INK + '" mask="url(#' + mid + ')"/>' + sg.t.map(stampHTML).join('') + '</svg>';
    }).join('');
    if (!moving) html = '<div class="kol-al" data-a="breathe">' + html + '</div>';
    var R2 = rng(hashStr(p.id)), sp = '';
    for (var i = 0; i < 8; i++) sp += '<path class="ka-spk" style="animation-delay:' + (i * 0.41).toFixed(2) + 's" d="' + star(24 + R2() * 352, 24 + R2() * 352, 10, 2.8, 4) + '" fill="#fff" stroke="' + GOLD + '" stroke-width="1.6"/>';
    return '<div class="kol-alive" aria-hidden="true">' + html + '<svg xmlns="' + SVGNS + '" viewBox="0 0 400 400" pointer-events="none">' + sp + '</svg></div>';
  }
  // origins come from the real size of each moving part (sway and hop turn around the bottom)
  function startAlive(box) {
    [].forEach.call(box.querySelectorAll('[data-a]'), function (g, i) {
      var n = g.getAttribute('data-a'), b = { x: 0, y: 0, width: 400, height: 400 };
      if (n !== 'breathe') { try { b = (g.querySelector('.af') || g).getBBox(); } catch (e) {} }
      var oy = n === 'sway' || n === 'hop' ? b.y + b.height : b.y + b.height / 2;
      g.style.transformOrigin = f((b.x + b.width / 2) / 4) + '% ' + f(oy / 4) + '%';
      g.style.animationDelay = (-(i * 0.7) % 3).toFixed(2) + 's';
      g.classList.add('ka-' + n);
    });
  }

  // ---------- "Numery": numbers or tiny sums for every region ----------
  function numLabel(p, i, n, math) {
    if (!math) return String(n);
    var R2 = rng(hashStr(p.id) + i * 977);
    if (n >= 2 && (R2() < 0.6 || n >= 9)) { var a = 1 + Math.floor(R2() * (n - 1)); return a + '+' + (n - a); }
    var b = 1 + Math.floor(R2() * Math.min(5, 10 - n));
    return (n + b) + '−' + b;
  }

  // ---------- icons ----------
  function ic(d, extra) { return '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + d + (extra || '') + '</svg>'; }
  var ICON = {
    back: ic('<path d="M20 6L10 16l10 10"/>'),
    undo: ic('<path d="M11 6L5 12l6 6"/><path d="M5 12h13a8 8 0 0 1 0 16h-5"/>'),
    trash: ic('<path d="M6 9h20M13 9V5h6v4M8 9l2 18h12l2-18"/><path d="M14 14v8M18 14v8" stroke-width="2.4"/>'),
    fill: ic('<path d="M6 15l9-9 10 10-9 9z" fill="#fff"/><path d="M6 15h19"/><path d="M27 21c0 0 3 4 3 6a3 3 0 0 1-6 0c0-2 3-6 3-6z" fill="#3f86d8" stroke-width="2"/>'),
    brush: ic('<path d="M27 4L14 18" stroke-width="4"/><path d="M13 17c-4-1-8 2-8 6 0 3-2 4-3 5 6 1 13-1 13-6 0-2-1-4-2-5z" fill="#e8459a" stroke-width="2.4"/>'),
    erase: ic('<path d="M4 22l12-12 10 10-6 6H10z" fill="#fff"/><path d="M4 22l6-6 10 10h-10z" fill="#f7a8c8"/><path d="M12 28h16"/>'),
    stamp: ic('<path d="M11 4h10v7l-2 3v5h-6v-5l-2-3z" fill="#fff"/><rect x="5" y="19" width="22" height="6" rx="2" fill="#f9c623"/><path d="M7 29h18"/>', '<path d="M16 5.5l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#e8459a" stroke="none"/>'),
    plus: ic('<circle cx="13" cy="13" r="9" fill="#fff"/><path d="M20 20l8 8M9 13h8M13 9v8"/>'),
    minus: ic('<circle cx="13" cy="13" r="9" fill="#fff"/><path d="M20 20l8 8M9 13h8"/>'),
    fit: ic('<path d="M5 12V5h7M20 5h7v7M27 20v7h-7M12 27H5v-7"/>'),
    mag: ic('<circle cx="13" cy="13" r="8.5" fill="#fff"/><path d="M19.5 19.5l8 8"/>', '<circle cx="13" cy="13" r="3" fill="#e8459a" stroke="none"/>'),
    find: ic('<circle cx="13" cy="13" r="9" fill="#fff"/><path d="M20 20l8 8"/>', '<path d="M13 7.5l1.6 3.6 3.9.4-2.9 2.6.8 3.8-3.4-2-3.4 2 .8-3.8-2.9-2.6 3.9-.4z" fill="#e3a008" stroke="none"/>'),
    check: ic('<path d="M6 17l6 6L26 8"/>'),
    lock: ic('<rect x="7" y="14" width="18" height="14" rx="3" fill="#fff"/><path d="M11 14v-4a5 5 0 0 1 10 0v4"/>'),
    next: ic('<path d="M12 6l10 10-10 10"/>'),
    mir: [
      ic('<path d="M15 9c-5-5-11-3-10 2s5 6 10 4zM15 17c-4-2-9 0-8 4s5 4 8 1z" fill="#fff" stroke-width="2.4"/><path d="M19 9c5-5 11-3 10 2s-5 6-10 4zM19 17c4-2 9 0 8 4s-5 4-8 1z" fill="#fff" stroke-width="2.4" opacity=".35"/>'),
      ic('<path d="M16 3v26" stroke-dasharray="3 3" stroke-width="2"/><path d="M14 9c-5-5-11-3-10 2s5 6 10 4zM14 17c-4-2-9 0-8 4s5 4 8 1z" fill="#c9a7ef" stroke-width="2.2"/><path d="M18 9c5-5 11-3 10 2s-5 6-10 4zM18 17c4-2 9 0 8 4s-5 4-8 1z" fill="#c9a7ef" stroke-width="2.2"/>'),
      ic('<path d="M16 3v26M3 16h26" stroke-dasharray="3 3" stroke-width="2"/><circle cx="9" cy="9" r="4" fill="#f7a8c8" stroke-width="2.2"/><circle cx="23" cy="9" r="4" fill="#f7a8c8" stroke-width="2.2"/><circle cx="9" cy="23" r="4" fill="#f7a8c8" stroke-width="2.2"/><circle cx="23" cy="23" r="4" fill="#f7a8c8" stroke-width="2.2"/>')
    ]
  };
  var MIRNAME = ['Lustro', 'Lustro ×2', 'Lustro ×4'];

  var CSS = [
    '.kol{position:absolute;inset:0;display:flex;flex-direction:column;font-family:' + FONT + ';color:' + INK + ';background:#fdf6ec;overflow:hidden}',
    '.kol button{font-family:inherit;color:' + INK + ';-webkit-tap-highlight-color:transparent}',
    '.kol svg{display:block}',
    '.kol-defs{position:absolute;width:0;height:0;overflow:hidden;pointer-events:none}',
    /* menu */
    '.kol-menu{flex:1;min-height:0;overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding:12px max(12px,env(safe-area-inset-left,0px)) calc(24px + env(safe-area-inset-bottom,0px))}',
    '.kol-in{max-width:1500px;margin:0 auto}',
    '.kol-tabs{display:flex;gap:6px;margin-bottom:12px}',
    '.kol-tab{flex:1;min-width:0;min-height:48px;border:3px solid ' + INK + ';border-radius:16px;background:#fff;font-size:1.25rem;padding:0 4px;box-shadow:0 3px 0 rgba(29,47,111,.2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.kol-tab.on{background:#ffe9a8}',
    '@media (max-width:420px){.kol-tab{font-size:1.08rem;border-width:2.5px}}',
    '.kol-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}',
    '.kol-card{position:relative;background:#fff;border:3px solid ' + INK + ';border-radius:18px;padding:0;overflow:hidden;display:flex;flex-direction:column;text-align:left;box-shadow:0 4px 0 rgba(29,47,111,.2)}',
    '.kol-card:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(29,47,111,.2)}',
    '.kol-card>svg{width:100%;height:auto;aspect-ratio:1;border-bottom:3px solid ' + INK + '}',
    '.kol-card.lock>svg{filter:grayscale(1);opacity:.55}',
    '.kol-card .nm{padding:5px 9px 7px;font-size:1.15rem;line-height:1.1;display:flex;justify-content:space-between;gap:6px;align-items:baseline}',
    '.kol-card .nm small{color:' + MUTED + ';font-size:.95rem;white-space:nowrap}',
    '.kol-card .nm b{font-weight:400;color:' + GOLD + ';white-space:nowrap}',
    '.kol-mirb{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:46%;opacity:.7;pointer-events:none}.kol-mirb svg{width:100%;height:auto;display:block}',
    '.kol-badge{position:absolute;top:8px;right:8px;background:#fff;border:2.5px solid ' + INK + ';border-radius:999px;padding:1px 10px 1px 6px;font-size:1.1rem;display:flex;align-items:center;gap:2px}',
    '.kol-badge svg{width:22px;height:22px}',
    '.kol-badge.ok{background:#2a8a56;color:#fff;border-color:#2a8a56;padding:2px}',
    '.kol-badge.ok svg{stroke:#fff}',
    '.kol-badge.free{background:#2a8a56;color:#fff;border-color:#2a8a56;padding:1px 9px}',
    '.kol-empty{text-align:center;color:' + MUTED + ';font-size:1.25rem;padding:30px 10px}',
    '.kol-note{color:' + MUTED + ';font-size:1.05rem;margin:14px 2px 0;text-align:center}',
    '.kol-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none}',
    '.kol-chips::-webkit-scrollbar{display:none}',
    '.kol-chip{flex:none;min-height:40px;border:2.5px solid ' + INK + ';border-radius:999px;background:#fff;font-size:1.08rem;padding:0 13px;white-space:nowrap}',
    '.kol-chip.on{background:#ffe9a8;box-shadow:inset 0 0 0 2px ' + GOLD + '}',
    '.kol-sh{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:18px 2px 8px;font-weight:400;font-size:1.5rem;line-height:1.1}',
    '.kol-sh small{color:' + MUTED + ';font-size:1.05rem}',
    '.kol-sh em{font-style:normal;background:#e8459a;color:#fff;border-radius:999px;padding:0 10px;font-size:1rem}',
    '.kol-day{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:3px solid ' + INK + ';border-radius:18px;padding:8px;box-shadow:0 4px 0 rgba(29,47,111,.2);margin:2px 0 6px}',
    '.kol-day:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(29,47,111,.2)}',
    '.kol-day>svg{width:92px;height:92px;flex:none;border:2.5px solid ' + INK + ';border-radius:12px}',
    '.kol-dt{flex:1;min-width:0}',
    '.kol-day b{display:block;font-weight:400;font-size:1.45rem;line-height:1.1}',
    '.kol-day span{display:block;color:' + MUTED + ';font-size:1.05rem;line-height:1.2;margin-top:3px}',
    '.kol-day span.ok{color:#2a8a56}',
    '.kol-day i{margin-left:auto;flex:none;width:36px;height:36px;border-radius:50%;background:' + GOLD + ';border:2.5px solid ' + INK + ';display:flex;align-items:center;justify-content:center;font-style:normal}',
    '.kol-day i svg{width:20px;height:20px}',
    '.kol-mt{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 8px;font-size:1.1rem;color:' + MUTED + '}',
    /* editor */
    '.kol-ed{flex:1;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr)}',
    '.kol-top{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#fff;border-bottom:3px solid ' + INK + '}',
    '.kol-ib{width:44px;height:44px;flex:none;border:2.5px solid ' + INK + ';border-radius:14px;background:#fff;padding:5px;display:flex;align-items:center;justify-content:center}',
    '.kol-ib svg{width:28px;height:28px}',
    '.kol-ib[disabled]{opacity:.35}',
    '.kol-ib[hidden]{display:none}',
    '.kol-tt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}',
    '.kol-tt b{font-weight:400;font-size:1.15rem;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.kol-bar{height:10px;border:2px solid ' + LVL + ';border-radius:8px;background:rgba(122,79,196,.13);overflow:hidden}',
    '.kol-bar i{display:block;height:100%;width:0;background:' + LVL + ';transition:width .3s}',
    '.kol-done{height:44px;flex:none;border:3px solid ' + INK + ';border-radius:14px;background:' + GOLD + ';color:#2a1d00 !important;font-size:1.2rem;padding:0 10px 0 6px;display:flex;align-items:center;gap:3px;box-shadow:0 3px 0 ' + INK + '}',
    '.kol-done svg{width:24px;height:24px}',
    '.kol-done:active{transform:translateY(2px);box-shadow:0 1px 0 ' + INK + '}',
    '.kol-done.pulse{animation:kolpulse 1s ease-in-out infinite}',
    '.kol-done[hidden]{display:none}',
    '@keyframes kolpulse{50%{transform:scale(1.1)}}',
    '.kol-area{position:relative;min-height:0;overflow:hidden;touch-action:none;background:#efe6d6}',
    '.kol-area>svg{position:absolute;inset:0;width:100%;height:100%}',
    '.kol-cam{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;will-change:transform}',
    '.kol-cam>svg{position:absolute;display:block}',
    '.kol-mini{position:absolute;left:8px;top:8px;border:2.5px solid ' + INK + ';border-radius:10px;background:#fff;box-shadow:0 2px 0 rgba(29,47,111,.3);cursor:pointer;touch-action:none}',
    '.kol-mini[hidden]{display:none}',
    '.kol-find{background:#fff6d6}',
    '.kol-ping{transform-box:fill-box;transform-origin:center;animation:kolping 1.4s ease-out forwards}',
    '@keyframes kolping{0%{transform:scale(2.2);opacity:0}25%{transform:scale(1);opacity:1}60%{opacity:1}100%{transform:scale(1.25);opacity:0}}',
    '.kol-tt b{display:flex;gap:6px;align-items:baseline}.kol-tt b span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}',
    '.kol-cnt{color:' + MUTED + ';font-size:.95rem;white-space:nowrap}',
    '.kol-cname small{color:' + MUTED + ';font-size:1rem}',
    '.kol-det{position:absolute;top:8px;left:8px;background:#fff;border:2.5px solid ' + INK + ';border-radius:999px;padding:1px 8px 1px 3px;font-size:1.02rem;display:flex;align-items:center;gap:1px}',
    '.kol-det svg{width:20px;height:20px}',
    '.kol-var{display:flex;gap:4px;padding:0 6px 7px}',
    '.kol-var i{flex:1;min-width:0;font-style:normal;text-align:center;border:2px solid ' + INK + ';border-radius:999px;font-size:.88rem;line-height:1.1;padding:3px 2px;background:#fff;display:flex;align-items:center;justify-content:center;gap:1px;white-space:nowrap;overflow:hidden}',
    '.kol-var i:first-child{flex:none;padding:3px 9px}',
    '.kol-var i.on{background:#ffe9a8;box-shadow:inset 0 0 0 2px ' + GOLD + '}',
    '.kol-var svg{width:16px;height:16px;flex:none}',
    '.kol-zoom{position:absolute;right:8px;bottom:6px;display:flex;gap:6px}',
    '.kol-zoom .kol-ib,.kol-mir{box-shadow:0 2px 0 rgba(29,47,111,.3)}',
    '.kol-mir{position:absolute;left:8px;bottom:6px;height:44px;border:2.5px solid ' + INK + ';border-radius:14px;background:#fff;display:flex;align-items:center;gap:3px;padding:0 9px 0 5px;font-size:1.05rem}',
    '.kol-mir svg{width:28px;height:28px}',
    '.kol-mir.on{background:#ffe9a8}',
    '.kol-mir[hidden]{display:none}',
    '.kol-ctrl{background:#fff;border-top:3px solid ' + INK + ';padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:6px}',
    '.kol-tools{display:flex;gap:5px;align-items:center}',
    '.kol-tool{flex:1;min-width:0;height:46px;border:2.5px solid ' + INK + ';border-radius:14px;background:#fff;font-size:1.05rem;display:flex;align-items:center;justify-content:center;gap:3px;padding:0 3px}',
    '.kol-tool svg{width:26px;height:26px;flex:none}',
    '.kol-tool.on{background:#ffe9a8;box-shadow:inset 0 0 0 2px ' + GOLD + '}',
    '.kol-sizes{display:flex;gap:2px;flex:none}',
    '@media (max-width:520px){.kol-tool{flex-direction:column;gap:0;font-size:.88rem;line-height:1}.kol-tool svg{width:22px;height:22px}.kol-size{width:28px}.kol-done{font-size:1.1rem;padding:0 8px 0 4px}.kol-top{gap:5px;padding:6px}}',
    '.kol-size{width:34px;height:46px;border:0;background:none;display:flex;align-items:center;justify-content:center;padding:0;border-radius:10px}',
    '.kol-size i{display:block;border-radius:50%;background:' + INK + '}',
    '@media (max-width:520px){.kol-size{width:26px}}',
    '@media (max-width:430px){.kol-tools{gap:4px}.kol-tool{font-size:.76rem;padding:0 1px}}',
    '.kol-size.on{background:#ffe9a8}',
    '.kol-pats{display:grid;grid-template-columns:repeat(10,1fr);gap:4px}',
    '.kol-pat{height:40px;min-width:0;border:2.5px solid ' + INK + ';border-radius:11px;padding:0;overflow:hidden;background:#fff}',
    '.kol-pat svg{width:100%;height:100%}',
    '.kol-pat.on{box-shadow:0 0 0 3px ' + GOLD + ';border-color:' + INK + '}',
    '.kol-stamps{display:grid;grid-template-columns:repeat(12,1fr);gap:3px}',
    '.kol-stamps[hidden]{display:none}',
    '.kol-st{height:40px;min-width:0;border:2.5px solid ' + INK + ';border-radius:11px;background:#fff;padding:2px}',
    '.kol-st svg{width:100%;height:100%}',
    '.kol-st.on{background:#ffe9a8;box-shadow:0 0 0 3px ' + GOLD + '}',
    '.kol-pal{display:grid;grid-template-columns:repeat(auto-fill,minmax(35px,1fr));gap:5px}',
    '.kol-sw{height:38px;border:2.5px solid ' + INK + ';border-radius:50%;padding:0;position:relative}',
    '.kol-sw.on{box-shadow:0 0 0 3px #fff,0 0 0 6px ' + INK + '}',
    '.kol-sw.on::after{content:"";position:absolute;inset:11px;border-radius:50%;background:#fff;border:2px solid ' + INK + '}',
    /* Numery */
    '.kol-nums{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:7px}',
    '.kol-num{position:relative;height:50px;border:2.5px solid ' + INK + ';border-radius:16px;padding:0;display:flex;align-items:center;justify-content:center}',
    '.kol-num span{background:#fff;border:2px solid ' + INK + ';border-radius:999px;min-width:30px;padding:0 5px;font-size:1.3rem;line-height:1.25}',
    '.kol-num.on{box-shadow:0 0 0 3px #fff,0 0 0 6px ' + INK + '}',
    '.kol-num.done{opacity:.45}',
    '.kol-num.done span{background:#2a8a56;color:#fff;border-color:#2a8a56}',
    '.kol-cname{text-align:center;font-size:1.2rem;min-height:1.5em;line-height:1.3}',
    '.kol-cname i{font-style:normal;color:' + MUTED + '}',
    '.kol-wrong{animation:kolwrong .5s ease-out}',
    '@keyframes kolwrong{0%,100%{opacity:1}25%{opacity:.2}55%{opacity:.85}}',
    /* dots */
    '.kol-dn{transform-box:fill-box;transform-origin:center;animation:kolring 1s ease-in-out infinite}',
    '@keyframes kolring{50%{transform:scale(1.5)}}',
    '.kol-hint{text-align:center;font-size:1.25rem;padding:4px 0}',
    '.kol-reveal{animation:kolrev 1.1s ease-out both}',
    '@keyframes kolrev{from{opacity:0}to{opacity:1}}',
    '@media (min-width:720px) and (min-aspect-ratio:5/4){.kol-ed{grid-template-columns:minmax(0,1fr) 380px;grid-template-rows:auto minmax(0,1fr)}.kol-top{grid-column:1/3}.kol-ctrl{border-top:0;border-left:3px solid ' + INK + ';overflow-y:auto}.kol-tool{flex-direction:column;gap:0;font-size:.78rem;line-height:1;padding:0 1px}.kol-size{width:26px}.kol-tool svg{width:22px;height:22px}.kol-stamps{grid-template-columns:repeat(6,1fr)}.kol-pats{grid-template-columns:repeat(5,1fr)}}',
    /* gallery viewer, finished picture, confetti */
    '.kol-view{position:absolute;inset:0;z-index:15;background:rgba(29,47,111,.4);display:flex;align-items:center;justify-content:center;padding:12px}',
    '.kol-vcard{background:#fff;border:3px solid ' + INK + ';border-radius:22px;padding:12px;width:100%;max-width:min(560px,calc((100vh - 230px) + 120px));display:flex;flex-direction:column;gap:8px;align-items:stretch;max-height:100%;overflow-y:auto}',
    '.kol-vnav{display:flex;align-items:center;gap:6px}',
    '.kol-vnav>.kol-alive{flex:1;min-width:0;width:100%;aspect-ratio:1;border:3px solid ' + INK + ';border-radius:12px;background:#fff;position:relative;overflow:hidden}',
    '.kol-alive>svg,.kol-al,.kol-al>svg{position:absolute;inset:0;width:100%;height:100%}',
    '.kol-vnav .kol-ib{width:38px;height:56px;padding:3px}',
    '.kol-vnav .kol-ib[disabled]{visibility:hidden}',
    '.kol-vcard h3{margin:0;font-weight:400;font-size:1.5rem;text-align:center;line-height:1.1}',
    '.kol-vcard p{margin:0;text-align:center;font-size:1.15rem}',
    '.kol-vcard p.muted{color:' + MUTED + ';font-size:1rem}',
    '.kol-vrow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
    '.kol-vrow .ng-btn{font-size:1.2rem;padding:6px 14px}',
    '.kol-conf{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:16}',
    '.kol-conf i{position:absolute;top:-20px;width:10px;height:14px;border-radius:3px;animation:kolfall 1.7s ease-in forwards}',
    '@keyframes kolfall{to{transform:translate(var(--dx),110vh) rotate(720deg)}}',
    '.kol-flash{animation:kolflash .3s ease-out}',
    '@keyframes kolflash{from{opacity:.35}to{opacity:1}}',
    /* coming alive */
    '.ka-spin{animation:kaspin 18s linear infinite}',
    '.ka-spinr{animation:kaspin 24s linear infinite reverse}',
    '.ka-bob{animation:kabob 2.2s ease-in-out infinite}',
    '.ka-hop{animation:kahop 1.7s ease-in-out infinite}',
    '.ka-sway{animation:kasway 2.8s ease-in-out infinite}',
    '.ka-drift{animation:kadrift 7s ease-in-out infinite}',
    '.ka-swim{animation:kaswim 4s ease-in-out infinite}',
    '.ka-pulse{animation:kapulse 1.6s ease-in-out infinite}',
    '.ka-wiggle{animation:kawig 1.4s ease-in-out infinite}',
    '.ka-fly{animation:kafly 3.4s ease-in-out infinite}',
    '.ka-twinkle{animation:katw 1.8s ease-in-out infinite}',
    '.ka-breathe{animation:kabr 3s ease-in-out infinite}',
    '.ka-spk{transform-box:fill-box;transform-origin:center;opacity:0;animation:kaspk 2.4s ease-in-out infinite}',
    '@keyframes kaspin{to{transform:rotate(360deg)}}',
    '@keyframes kabob{50%{transform:translateY(-8px)}}',
    '@keyframes kahop{0%,60%,100%{transform:translateY(0) scale(1)}25%{transform:translateY(-18px)}45%{transform:translateY(0)}52%{transform:scale(1.05,.95)}}',
    '@keyframes kasway{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}',
    '@keyframes kadrift{50%{transform:translateX(20px)}}',
    '@keyframes kaswim{0%,100%{transform:translateX(-12px) rotate(-2deg)}50%{transform:translateX(12px) rotate(2deg)}}',
    '@keyframes kapulse{50%{transform:scale(1.12)}}',
    '@keyframes kawig{0%,100%{transform:rotate(-3.5deg)}50%{transform:rotate(3.5deg)}}',
    '@keyframes kafly{0%,100%{transform:translate(0,0)}25%{transform:translate(10px,-9px)}50%{transform:translate(0,-16px)}75%{transform:translate(-10px,-7px)}}',
    '@keyframes katw{50%{opacity:.3}}',
    '@keyframes kabr{50%{transform:scale(1.03)}}',
    '@keyframes kaspk{0%,100%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(1) rotate(45deg)}}',
    '@media (prefers-reduced-motion:reduce){.kol-done.pulse,.kol-flash,.kol-dn,.kol-wrong,.kol-ping,[class*="ka-"]{animation:none}}'
  ].join('\n');

  NG.register('kolorowanka', {
    meta: {
      name: 'Kolorowanka', price: 'obrazek dnia gratis', bg: '#fdeef4', music: 'calm',
      pic: '<rect x="10" y="8" width="66" height="58" rx="6" fill="#fff" stroke="#1d2f6f" stroke-width="2.5"/>' +
        '<path d="M43 46v14" stroke="#1d2f6f" stroke-width="2"/><path d="M43 54q8-8 14-4q-6 8-14 4z" fill="#3fae5f" stroke="#1d2f6f" stroke-width="1.6"/>' +
        '<g stroke="#1d2f6f" stroke-width="1.8"><ellipse cx="43" cy="22" rx="6" ry="9" fill="#f7a8c8"/><ellipse cx="55" cy="31" rx="9" ry="6" fill="#f7a8c8"/><ellipse cx="31" cy="31" rx="9" ry="6" fill="#fff"/><ellipse cx="50" cy="42" rx="6" ry="8" transform="rotate(-35 50 42)" fill="#e8459a"/><ellipse cx="36" cy="42" rx="6" ry="8" transform="rotate(35 36 42)" fill="#fff"/></g>' +
        '<circle cx="43" cy="33" r="6" fill="#f9c623" stroke="#1d2f6f" stroke-width="2"/>' +
        '<g transform="rotate(-22 92 42)" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"><path d="M87 30l3 -9h4l3 9z" fill="#2c5fb0"/><rect x="87" y="30" width="10" height="32" rx="1.5" fill="#3f86d8"/><path d="M87 36h10M87 56h10" stroke-width="1.6"/></g><g transform="rotate(18 108 42)" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"><path d="M103 30l3 -9h4l3 9z" fill="#b33a28"/><rect x="103" y="30" width="10" height="32" rx="1.5" fill="#e2533f"/><path d="M103 36h10M103 56h10" stroke-width="1.6"/></g>' +
        '<path d="M84 66q8-5 16 0t16 0" fill="none" stroke="#e8459a" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M18 16l2 5l5 1l-4 3l1 5l-4-3l-4 3l1-5l-4-3l5-1z" fill="#e3a008"/>'
    },
    medals: [
      { id: 'b', stat: 'done', at: 1, tier: 1, text: 'Pierwszy obrazek' },
      { id: 's', stat: 'done', at: 8, tier: 2, text: '8 obrazków' },
      { id: 'g', stat: 'done', at: 20, tier: 3, text: '20 obrazków' },
      { id: 'g50', stat: 'done', at: 50, tier: 3, text: '50 obrazków' },
      { id: 'n1', stat: 'num', at: 1, tier: 1, text: 'Pierwszy po numerach' },
      { id: 'n10', stat: 'num', at: 10, tier: 2, text: '10 po numerach' },
      { id: 'k6', stat: 'dots', at: 6, tier: 2, text: '6 obrazków z kropek' },
      { id: 'd3', stat: 'daily', at: 3, tier: 1, text: '3 obrazki dnia' },
      { id: 'd14', stat: 'daily', at: 14, tier: 3, text: '14 obrazków dnia' },
      { id: 'r5', stat: 'draw', at: 5, tier: 1, text: '5 rysunków' },
      { id: 'fr', stat: 'frac', at: FRACTALS.length, tier: 3, text: 'Wszystkie fraktale' },
      { id: 'z1', stat: 'det', at: 1, tier: 1, text: 'Pierwszy szczegółowy obrazek' },
      { id: 'z5', stat: 'det', at: 5, tier: 2, text: '5 szczegółowych obrazków' },
      { id: 'z15', stat: 'det', at: 15, tier: 3, text: '15 szczegółowych obrazków' }
    ],
    quests: [
      { id: 'pic', stat: 'done', n: [1, 2], text: 'Pokoloruj {n} {obrazek} w Kolorowance', forms: ['obrazek', 'obrazki', 'obrazków'] },
      { id: 'fills', stat: 'fills', n: [20, 30], text: 'Pomaluj {n} {pól} w Kolorowance', forms: ['pole', 'pola', 'pól'] },
      { id: 'day', stat: 'daily', n: 1, text: 'Pokoloruj obrazek dnia w Kolorowance' },
      { id: 'numf', stat: 'numf', n: [25, 40], text: 'Pomaluj {n} {pól} po numerach w Kolorowance', forms: ['pole', 'pola', 'pól'] }
    ],
    stickers: [
      { id: 'first', emoji: '🖍️', name: 'Pierwszy obrazek w galerii' },
      { id: 'rainbow', emoji: '🌈', name: 'Tęczowe pole' },
      { id: 'brush', emoji: '🖌️', name: 'Pędzel w ruch' },
      { id: 'buy', emoji: '🖼️', name: 'Nowy obrazek' },
      { id: 'all', emoji: '👑', name: 'Wszystkie obrazki' },
      { id: 'day', emoji: '🌞', name: 'Obrazek dnia' },
      { id: 'num', emoji: '🔢', name: 'Po numerach' },
      { id: 'math', emoji: '➕', name: 'Kolorowe rachunki' },
      { id: 'dots', emoji: '✏️', name: 'Połączone kropki' },
      { id: 'stamp', emoji: '💮', name: 'Pieczątka' },
      { id: 'mirror', emoji: '🦋', name: 'Lustrzany rysunek' },
      { id: 'glitter', emoji: '✨', name: 'Brokat' },
      { id: 'draw', emoji: '🎨', name: 'Mój rysunek' },
      { id: 'pack', emoji: '📦', name: 'Cała paczka' },
      { id: 'zoom', emoji: '🔍', name: 'Wielki zoom' },
      { id: 'det', emoji: '🧩', name: 'Szczegółowy obrazek' }
    ],
    _test: { PICS: PICS, DRAW: DRAW, PACKS: PACKS, items: items, nRegions: nRegions, encStroke: encStroke, decStroke: decStroke, encStamp: encStamp, decStamp: decStamp, codeChar: codeChar, decode: decode, picById: picById, mandalaItems: mandalaItems, FRACTALS: FRACTALS, fractalItems: fractalItems, dayId: dayId, raster: raster, VARS: VARS, PB: PB, ed: function () { return testEd; } },

    mount: function (el, ctx) {
      var state = ctx.load({ own: [], work: {}, gal: [], fin: {} });
      if (!Array.isArray(state.own)) state.own = [];
      if (!Array.isArray(state.gal)) state.gal = [];
      ['work', 'fin', 'num', 'nd', 'dots', 'opt'].forEach(function (k) { if (!state[k] || typeof state[k] !== 'object' || Array.isArray(state[k])) state[k] = {}; });
      if (typeof state.dd !== 'string') state.dd = '';
      state.gal = state.gal.filter(function (g) { return g && typeof g === 'object' && typeof g.p === 'string'; });
      // cnt[pic] = colours of the last finish that counted as a new picture ('done' stat, quest).
      // Finishing again counts only after "Od nowa" or when most fields changed since then.
      if (!state.cnt || typeof state.cnt !== 'object') {
        state.cnt = {};
        state.gal.forEach(function (g) { if (state.fin[g.p] && typeof g.c === 'string') state.cnt[g.p] = g.c; });
      }
      var TODAY = today(), DAYID = dayId(TODAY), dayPic = picById(DAYID);
      // the work on an older "Obrazek dnia" is dropped (its gallery copies stay)
      ['work', 'num'].forEach(function (k) { Object.keys(state[k]).forEach(function (id) { if (/^d[zf]\d{8}$/.test(id) && id !== DAYID) delete state[k][id]; }); });
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      var root = document.createElement('div');
      root.className = 'kol';
      var css = document.createElement('style');
      css.textContent = CSS;
      root.appendChild(css);
      var defsSvg = document.createElementNS(SVGNS, 'svg');
      defsSvg.setAttribute('class', 'kol-defs');
      defsSvg.setAttribute('aria-hidden', 'true');
      var defs = document.createElementNS(SVGNS, 'defs');
      defsSvg.appendChild(defs);
      root.appendChild(defsSvg);
      el.appendChild(root);
      DEFS = defs; made = {};
      ensureBase();
      defsAdd('kol-clip', 'clipPath', {}, '<rect x="-2" y="-2" width="404" height="404"/>');
      defsAdd('kol-hl', 'pattern', { patternUnits: 'userSpaceOnUse', width: 10, height: 10 }, '<rect width="10" height="10" fill="#fff"/><path d="M-2 2L2 -2M0 10L10 0M8 12L12 8" stroke="#bfc6da" stroke-width="2.6"/>');

      var view = null;            // current screen node
      var panel = null, overlay = null, saveT = 0, confT = 0, alive = true, ro = null, revealT = 0;
      var ed = null;              // editor state
      var tool = 'fill', pat = 0, col = 0, size = 1, stampK = 0;
      var SIZES = [5, 11, 22], STSIZE = [13, 22, 34];

      function owned(p) { if (p.base) p = PB[p.base]; return !!(p.free || p.daily || state.own.indexOf(p.id) >= 0); }
      // a picture is done when it or its detailed variant is
      function doneAny(p) { return finished(p) || !!(p.vari && finished(p.vari)); }
      function numDoneAny(p) { return !!(state.nd[p.id] || (p.vari && state.nd[p.vari.id])); }
      // the variant shown on a card (Łatwy / Szczegółowy), remembered per picture
      function varOn(p) { return !!(p.vari && state.opt.sv && state.opt.sv[p.id]); }
      function shown(p) { return varOn(p) ? p.vari : p; }
      function detDone(p) {
        if (!p.det) return;
        ctx.stat('det', 1);
        ctx.sticker('det');
      }
      function workOf(p) {
        var w = state.work[p.id] || {};
        return { c: fixColors(p, w.c), s: decList(w.s, decStroke), t: decList(w.t, decStamp) };
      }
      // color-by-number progress: only right colours count; regions nobody can see or tap are filled at once
      function numOf(p) {
        var s = fixColors(p, state.num[p.id]), ras = p.det ? p._ras : raster(p), out = '';   // detailed: the map is made when the editor opens (menus stay fast)
        for (var i = 0; i < p.n; i++) {
          var want = codeChar(0, p.ref[i]);
          out += s.charAt(i) === want || (ras && ras.hid[i]) ? want : '.';
        }
        return out;
      }
      function persist() {
        clearTimeout(saveT); saveT = 0;
        if (ed && ed.mode === 'num') state.num[ed.p.id] = ed.colors;
        else if (ed) {
          var w = { c: ed.colors, s: ed.strokes.map(encStroke) };
          if (ed.stamps.length) w.t = ed.stamps.map(encStamp);
          state.work[ed.p.id] = w;
        }
        ctx.save(state);
      }
      function saveSoon() { clearTimeout(saveT); saveT = setTimeout(persist, 400); }
      function closePanel() { if (panel) { panel.close(); panel = null; } }
      function showPanel(o) { closePanel(); panel = ctx.panel(o); return panel; }
      function closeOverlay() { if (overlay) { overlay.remove(); overlay = null; } }
      function setView(node) {
        closeOverlay();
        clearTimeout(revealT);
        [].forEach.call(root.querySelectorAll('.kol-conf'), function (c) { c.remove(); });
        if (ro) { ro.disconnect(); ro = null; }
        if (view) view.remove();
        view = node; root.appendChild(node);
      }
      function finished(p) { return !!state.fin[p.id]; }
      function markDaily(p) {
        if (!p.daily || p.id !== DAYID || state.dd === TODAY) return;
        state.dd = TODAY;
        ctx.stat('daily', 1);
        ctx.sticker('day');
      }
      function checkPack(p) {
        if (p.base) p = PB[p.base];
        if (!p.pack) return;
        var list = packPics(p.pack);
        if (list.length && list.every(doneAny)) ctx.sticker('pack');
      }
      // medal for colouring every fractal (free colouring or Numery)
      function fracStat(p) {
        if (p.base) p = PB[p.base];
        if (p.pack !== 'fraktale') return;
        ctx.stat('frac', packPics('fraktale').filter(function (q) { return doneAny(q) || numDoneAny(q); }).length, 'max');
      }
      function btnEl(cls, html, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; if (fn) b.onclick = fn; return b; }
      function div(cls, parent) { var d = document.createElement('div'); d.className = cls; if (parent) parent.appendChild(d); return d; }

      // =====================================================================
      // Menu: Obrazki (packs), Numery, Rysuj, Galeria
      // =====================================================================
      var tab = 'pics', menuScroll = {};
      function showMenu(which, keepScroll) {
        if (ed) { persist(); ed = null; }
        if (view && view.classList.contains('kol-menu')) menuScroll[tab] = view.scrollTop;
        tab = which || tab;
        var m = document.createElement('div');
        m.className = 'kol-menu';
        var inner = div('kol-in', m);
        var tabs = div('kol-tabs', inner);
        [['pics', 'Obrazki'], ['num', 'Numery'], ['draw', 'Rysuj'], ['gal', 'Galeria · ' + state.gal.length]].forEach(function (t) {
          var b = btnEl('kol-tab' + (tab === t[0] ? ' on' : ''), '', function () { if (tab !== t[0]) { ctx.sfx('click'); showMenu(t[0]); } });
          b.textContent = t[1];
          b.setAttribute('data-tab', t[0]);
          tabs.appendChild(b);
        });
        if (tab === 'pics') menuPics(inner);
        else if (tab === 'num') menuNum(inner);
        else if (tab === 'draw') menuDraw(inner);
        else menuGal(inner);
        setView(m);
        if (keepScroll && menuScroll[tab]) m.scrollTop = menuScroll[tab];
      }
      function dayBanner(inner, mode) {
        var p = dayPic, w = mode === 'num' ? { c: numOf(p), s: [], t: [] } : workOf(p), done = state.dd === TODAY;
        var b = btnEl('kol-day', svgHTML(p, w.c, w.s, 'aria-hidden="true"', null, w.t) + '<div class="kol-dt"><b>Obrazek dnia</b><span' + (done ? ' class="ok">✓ Dziś już gotowy. Jutro nowy!' : (p.fr ? '>Dziś fraktal, za darmo.' : '>Nowa mandala co dzień, za darmo.')) + '</span></div><i>' + ICON.next + '</i>',
          function () { ctx.sfx('open'); if (mode === 'num') openEditor(p, { mode: 'num' }); else openEditor(p); });
        b.setAttribute('data-pic', p.id);
        inner.appendChild(b);
      }
      function sectionHead(inner, pk, list, doneFn) {
        var h = document.createElement('h3'); h.className = 'kol-sh'; h.id = 'kol-pk-' + pk.id;
        var got = list.filter(doneFn).length;
        h.innerHTML = '<span></span><small>' + got + '/' + list.length + (got === list.length ? ' ✓' : '') + '</small>' + (pk.fresh && !list.some(function (p) { return !p.free && owned(p); }) ? '<em>Nowe!</em>' : '');
        h.firstChild.textContent = pk.name;
        inner.appendChild(h);
        return div('kol-grid', inner);
      }
      // a card; pictures with a detailed variant get a "Łatwy / Szczegółowy" switch (the card shows the chosen one)
      function picCard(base, mode) {
        var p = shown(base), own = owned(base), w, done;
        if (mode === 'num') { w = { c: own ? numOf(p) : blank(p), s: [], t: [] }; done = !!state.nd[p.id]; }
        else { w = own ? workOf(p) : { c: blank(p), s: [], t: [] }; done = finished(p); }
        var dotsFirst = mode !== 'num' && p.dots && !state.dots[p.id];
        var thumb = dotsFirst ? dotsSVG(p, 0, 'aria-hidden="true"') : svgHTML(p, w.c, w.s, 'aria-hidden="true"', null, w.t);
        var n = nRegions(p), cnt = colored(w.c);
        var tog = base.vari ? '<span class="kol-var"><i data-var="0"' + (p === base ? ' class="on"' : '') + '>Łatwy</i><i data-var="1"' + (p !== base ? ' class="on"' : '') + '>' + ICON.mag + 'Szczegółowy</i></span>' : '';
        var b = btnEl('kol-card' + (own ? '' : ' lock'), thumb +
          (p.mirror && !cnt && !(w.t && w.t.length) && !(w.s && w.s.length) ? '<span class="kol-mirb">' + ICON.mir[p.mirror] + '</span>' : '') +
          (p.det ? '<span class="kol-det" title="Szczegółowy: ' + n + ' pól">' + ICON.mag + n + '</span>' : '') +
          (own ? (done ? '<span class="kol-badge ok">' + ICON.check + '</span>' : base.free && !p.draw && !cnt ? '<span class="kol-badge free">gratis</span>' : '') : '<span class="kol-badge">' + ICON.lock + PRICE + ' ★</span>') +
          '<span class="nm"><span></span>' + (own ? '<small>' + (dotsFirst ? (p.dots.length / 2) + ' kropek' : p.draw ? '' : cnt + '/' + n) + '</small>' : '<b>' + PRICE + ' ★</b>') + '</span>' + tog,
          function (e) {
            var vb = e && e.target && e.target.closest ? e.target.closest('[data-var]') : null;
            if (vb) {
              var on = vb.getAttribute('data-var') === '1';
              if (on !== varOn(base)) {
                if (!state.opt.sv || typeof state.opt.sv !== 'object') state.opt.sv = {};
                if (on) state.opt.sv[base.id] = 1; else delete state.opt.sv[base.id];
                persist(); ctx.sfx('swap');
                b.replaceWith(picCard(base, mode));
              }
              return;
            }
            if (own) { ctx.sfx('open'); openPic(p, mode); } else askBuy(base, mode, p);
          });
        b.setAttribute('data-pic', p.id);
        if (base.vari) b.setAttribute('data-base', base.id);
        b.querySelector('.nm span').textContent = p.name;
        return b;
      }
      function openPic(p, mode) {
        if (mode === 'num') openEditor(p, { mode: 'num' });
        else if (p.dots && !state.dots[p.id]) openDots(p);
        else openEditor(p);
      }
      function chipsRow(inner, list) {
        var row = div('kol-chips', inner);
        list.forEach(function (pk) {
          var c = btnEl('kol-chip', '', function () {
            ctx.sfx('tap');
            var h = root.querySelector('#kol-pk-' + pk.id), m = root.querySelector('.kol-menu');
            if (h && m) m.scrollTo({ top: h.offsetTop - 8, behavior: reduce ? 'auto' : 'smooth' });
          });
          c.textContent = pk.name;
          row.appendChild(c);
        });
      }
      function menuPics(inner) {
        dayBanner(inner, 'free');
        chipsRow(inner, PACKS);
        PACKS.forEach(function (pk) {
          var list = packPics(pk.id), grid = sectionHead(inner, pk, list, doneAny);
          list.forEach(function (p) { grid.appendChild(picCard(p, 'free')); });
        });
        var note = document.createElement('p'); note.className = 'kol-note';
        note.textContent = 'Kupiony obrazek jest twój na zawsze. Możesz go kolorować ile chcesz.';
        inner.appendChild(note);
      }
      function menuNum(inner) {
        var mt = div('kol-mt', inner);
        [[false, '1 2 3 Liczby'], [true, '2+1 Rachunki']].forEach(function (o) {
          var c = btnEl('kol-chip' + (!!state.opt.math === o[0] ? ' on' : ''), '', function () { state.opt.math = o[0]; ctx.sfx('click'); persist(); showMenu('num', true); });
          c.textContent = o[1]; c.setAttribute('data-math', o[0] ? '1' : '0');
          mt.appendChild(c);
        });
        var tip = document.createElement('span'); tip.textContent = 'Każde pole ma numer. Wybierz kolor z tym numerem.';
        mt.appendChild(tip);
        dayBanner(inner, 'num');
        PACKS.forEach(function (pk) {
          var list = packPics(pk.id).filter(hasRef);
          if (!list.length) return;
          var grid = sectionHead(inner, pk, list, numDoneAny);
          list.forEach(function (p) { grid.appendChild(picCard(p, 'num')); });
        });
      }
      function menuDraw(inner) {
        var grid = div('kol-grid', inner);
        DRAW.forEach(function (p) { grid.appendChild(picCard(p, 'free')); });
        var note = document.createElement('p'); note.className = 'kol-note';
        note.textContent = 'Rysuj pędzlem, stawiaj pieczątki, włącz lustro. „Gotowe” zapisuje rysunek w galerii.';
        inner.appendChild(note);
      }
      function menuGal(inner) {
        var grid = div('kol-grid', inner);
        if (!state.gal.length) {
          var e = document.createElement('p'); e.className = 'kol-empty';
          e.textContent = 'Galeria jest pusta. Pokoloruj obrazek i naciśnij „Gotowe”.';
          inner.insertBefore(e, grid);
        }
        galList().forEach(function (g, i) {
          var p = picById(g.p);
          var b = btnEl('kol-card', svgHTML(p, fixColors(p, g.c), decList(g.s, decStroke), 'aria-hidden="true"', null, decList(g.t, decStamp)) + '<span class="nm"><span></span><small>' + (g.d || '').slice(5).split('-').reverse().join('.') + '</small></span>',
            function () { ctx.sfx('open'); openGal(i); });
          b.querySelector('.nm span').textContent = p.name;
          grid.appendChild(b);
        });
      }
      function galList() { return state.gal.filter(function (g) { return picById(g.p); }).reverse(); }

      // p: the picture to buy; target: the variant to open afterwards (the detailed one comes with the simple one)
      function askBuy(p, mode, target) {
        ctx.sfx('tap');
        target = target || p;
        var first = target.det ? 'Szczegółowy obrazek: ' + nRegions(target) + ' pól. Powiększaj palcami i maluj małe pola.' : p.dots ? 'Połącz kropki i pokoloruj ten obrazek.' : p.fr ? 'Fraktal: ten sam kształt powtarza się, coraz mniejszy.' : 'Kup ten obrazek do kolorowania.';
        showPanel({
          title: p.name,
          lines: [first, { text: 'Będzie twój na zawsze' + (p.vari ? ', łatwy i szczegółowy' : '') + (hasRef(p) ? ', też w Numerach.' : '.'), muted: true }],
          price: PRICE, button: 'Kup', note: 'obrazek ' + p.name,
          onPlay: function () {
            panel = null;
            if (state.own.indexOf(p.id) < 0) state.own.push(p.id);
            persist();
            ctx.sfx('buy');
            ctx.sticker('buy');
            var cnt = PICS.filter(owned).length;
            ctx.stat('owned', cnt, 'max');
            if (cnt === PICS.length) ctx.sticker('all');
            openPic(target, mode);
          },
          secondary: [{ label: 'Nie teraz', onClick: function () { panel = null; } }]
        });
      }

      // ---------- a big picture that comes alive (gallery and "Gotowe") ----------
      function aliveCard(o) {
        // o: { p, c, s, t, title, lines, buttons: [{label, cls, fn}], nav: {prev, next} }
        closeOverlay();
        var ov = div('kol-view'), card = div('kol-vcard', ov);
        card.innerHTML = '<h3></h3><div class="kol-vnav"><button type="button" class="kol-ib" data-v="prev" aria-label="Poprzedni">' + ICON.back + '</button>' +
          aliveHTML(o.p, o.c, o.s, o.t) + '<button type="button" class="kol-ib" data-v="next" aria-label="Następny">' + ICON.next + '</button></div>';
        card.querySelector('h3').textContent = o.title;
        var pv = card.querySelector('[data-v="prev"]'), nx = card.querySelector('[data-v="next"]');
        pv.disabled = !(o.nav && o.nav.prev); nx.disabled = !(o.nav && o.nav.next);
        if (o.nav) { pv.onclick = function () { ctx.sfx('swap'); o.nav.prev(); }; nx.onclick = function () { ctx.sfx('swap'); o.nav.next(); }; }
        (o.lines || []).forEach(function (l) { var pp = document.createElement('p'); pp.textContent = typeof l === 'object' ? l.text : l; if (l.muted) pp.className = 'muted'; card.appendChild(pp); });
        var row = div('kol-vrow', card);
        o.buttons.forEach(function (bt) { var b = btnEl('ng-btn' + (bt.cls ? ' ' + bt.cls : ''), '', bt.fn); b.textContent = bt.label; row.appendChild(b); bt.el = b; });
        ov.addEventListener('pointerdown', function (e) { if (e.target === ov) { ctx.sfx('close'); closeOverlay(); } });
        root.appendChild(ov);
        overlay = ov;
        startAlive(card.querySelector('.kol-alive'));
        return ov;
      }
      function openGal(i) {
        var list = galList(), g = list[i];
        if (!g) { showMenu('gal', true); return; }
        var p = picById(g.p), del;
        var o = {
          p: p, c: fixColors(p, g.c), s: decList(g.s, decStroke), t: decList(g.t, decStamp), title: p.name,
          lines: [{ text: (g.d || '').split('-').reverse().join('.') + (g.n ? ' · po numerach' : ''), muted: true }],
          nav: { prev: i > 0 ? function () { openGal(i - 1); } : null, next: i < list.length - 1 ? function () { openGal(i + 1); } : null },
          buttons: [
            { label: 'Maluj dalej', fn: function () { continueFromGal(p, g); } },
            { label: 'Usuń', cls: 'sec', fn: function () {
              if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Na pewno usunąć?'; ctx.sfx('tap'); return; }
              var k = state.gal.indexOf(g);
              if (k >= 0) state.gal.splice(k, 1);
              persist(); ctx.sfx('close');
              showMenu('gal', true);
            } },
            { label: 'Zamknij', cls: 'sec', fn: function () { ctx.sfx('close'); closeOverlay(); } }
          ]
        };
        aliveCard(o);
        del = o.buttons[1].el;
      }
      function continueFromGal(p, g) {
        var prev = workOf(p), gc = fixColors(p, g.c), gs = (Array.isArray(g.s) ? g.s : []).slice(), gt = (Array.isArray(g.t) ? g.t : []).slice();
        function take() {
          state.work[p.id] = { c: gc, s: gs, t: gt };
          ctx.sfx('open');
          openEditor(p, { undo: { t: 'all', colors: prev.c, strokes: prev.s, stamps: prev.t } });
        }
        closeOverlay();
        var blankNow = !colored(prev.c) && !prev.s.length && !prev.t.length;
        if (blankNow || (prev.c === gc && prev.s.map(encStroke).join('|') === gs.join('|') && prev.t.map(encStamp).join('') === gt.join(''))) { take(); return; }
        // the working copy has other colours: don't overwrite it without asking
        ctx.sfx('tap');
        showPanel({
          title: 'Zamienić malowanie?', lines: ['Ten obrazek ma teraz inne kolory niż w galerii.', { text: 'Zamienić je na wersję z galerii, czy malować dalej swoje?', muted: true }],
          button: 'Wersja z galerii',
          onPlay: function () { panel = null; take(); },
          secondary: [
            { label: 'Moje malowanie', onClick: function () { panel = null; ctx.sfx('open'); openEditor(p); } },
            { label: 'Nie', onClick: function () { panel = null; } }
          ]
        });
      }

      // =====================================================================
      // Połącz kropki: tap the numbers in order, then the picture appears
      // =====================================================================
      function dotsSVG(p, done, extra) {
        var d = p.dots, n = d.length / 2, cx = 0, cy = 0, i, s = '', step = state.opt.math ? 2 : 1;
        for (i = 0; i < n; i++) { cx += d[2 * i] / n; cy += d[2 * i + 1] / n; }
        if (done > 1) { s += '<path d="M' + d[0] + ' ' + d[1]; for (i = 1; i < Math.min(done, n); i++) s += 'L' + d[2 * i] + ' ' + d[2 * i + 1]; s += (done >= n ? 'Z' : '') + '" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>'; }
        for (i = 0; i < n; i++) {
          var x = d[2 * i], y = d[2 * i + 1], dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1, lx = x + dx / l * 15, ly = y + dy / l * 15;
          if (i === done && done < n) s += '<circle class="kol-dn" cx="' + x + '" cy="' + y + '" r="10" fill="#ffe9a8" stroke="' + GOLD + '" stroke-width="2.5"/>';
          s += '<circle cx="' + x + '" cy="' + y + '" r="' + (i < done ? 4.5 : 5.5) + '" fill="' + (i < done ? INK : '#fff') + '" stroke="' + INK + '" stroke-width="2.4"/>' +
            '<text x="' + f(lx) + '" y="' + f(ly) + '" font-size="15" text-anchor="middle" dominant-baseline="central" fill="' + (i === done ? '#b0306e' : MUTED) + '" stroke="#fff" stroke-width="3.5" paint-order="stroke" font-family=\'' + FONT.replace(/"/g, '') + '\'>' + ((i + 1) * step) + '</text>';
        }
        return '<svg xmlns="' + SVGNS + '" viewBox="0 0 400 400" ' + (extra || '') + '><rect width="400" height="400" fill="#fff"/>' + s + '</svg>';
      }
      function openDots(p) {
        closePanel();
        var n = p.dots.length / 2, done = 0, finishedDots = false;
        var box = div('kol-ed');
        box.innerHTML = '<div class="kol-top"><button type="button" class="kol-ib" data-a="back" aria-label="Wróć do obrazków">' + ICON.back + '</button>' +
          '<div class="kol-tt"><b></b><span class="kol-bar"><i></i></span></div></div>' +
          '<div class="kol-area" style="touch-action:none"></div>' +
          '<div class="kol-ctrl"><div class="kol-hint"></div><div class="kol-mt" style="justify-content:center;margin:0"></div></div>';
        box.querySelector('.kol-tt b').textContent = 'Połącz kropki';
        setView(box);
        var area = box.querySelector('.kol-area'), hint = box.querySelector('.kol-hint'), bar = box.querySelector('.kol-bar i'), mt = box.querySelector('.kol-mt');
        [[false, '1, 2, 3…'], [true, '2, 4, 6…']].forEach(function (o) {
          var c = btnEl('kol-chip' + (!!state.opt.math === o[0] ? ' on' : ''), '', function () {
            state.opt.math = o[0]; ctx.sfx('click'); persist();
            [].forEach.call(mt.children, function (x) { x.classList.toggle('on', x === c); });
            draw();
          });
          c.textContent = o[1]; mt.appendChild(c);
        });
        function draw() {
          if (finishedDots) return;
          area.innerHTML = dotsSVG(p, done, 'preserveAspectRatio="xMidYMid meet"');
          bar.style.width = (done / n * 100).toFixed(1) + '%';
          hint.textContent = 'Dotknij kropkę ' + ((done + 1) * (state.opt.math ? 2 : 1)) + '.';
        }
        function toPt(e) {
          var svg = area.querySelector('svg'), m = svg && svg.getScreenCTM();
          if (!m) return null;
          var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
          return pt.matrixTransform(m.inverse());
        }
        function near(pt, i) { return pt && Math.hypot(pt.x - p.dots[2 * i], pt.y - p.dots[2 * i + 1]) < 26; }
        var down = false;
        function tryHit(e, isDown) {
          if (finishedDots) return;
          var pt = toPt(e);
          if (near(pt, done)) {
            done++;
            ctx.note([60, 62, 64, 67, 69, 72, 74, 76, 79, 81][done % 10] + (done >= 10 ? 0 : 0), 0.35, 0.3);
            if (done >= n) complete(); else draw();
          } else if (isDown) {
            for (var i = done + 1; i < n; i++) if (near(pt, i)) { ctx.sfx('tap'); hint.textContent = 'Najpierw kropka ' + ((done + 1) * (state.opt.math ? 2 : 1)) + '!'; break; }
          }
        }
        area.addEventListener('pointerdown', function (e) { e.preventDefault(); down = true; try { area.setPointerCapture(e.pointerId); } catch (er) {} tryHit(e, true); });
        area.addEventListener('pointermove', function (e) { if (down) tryHit(e, false); });
        area.addEventListener('pointerup', function () { down = false; });
        area.addEventListener('pointercancel', function () { down = false; });
        function complete() {
          finishedDots = true;
          area.innerHTML = dotsSVG(p, n, 'preserveAspectRatio="xMidYMid meet"');
          bar.style.width = '100%';
          state.dots[p.id] = 1;
          persist();
          ctx.sfx('win');
          ctx.stat('dots', 1);
          ctx.sticker('dots');
          hint.textContent = 'Brawo! To ' + p.name.toLowerCase() + '. Teraz pokoloruj!';
          revealT = setTimeout(function () {
            if (!alive || view !== box) return;
            var w = workOf(p);
            area.insertAdjacentHTML('beforeend', svgHTML(p, w.c, w.s, 'class="kol-reveal" style="position:absolute;inset:0;width:100%;height:100%" preserveAspectRatio="xMidYMid meet"', null, w.t));
            revealT = setTimeout(function () { if (alive && view === box) openEditor(p); }, 1600);
          }, 700);
        }
        box.querySelector('[data-a="back"]').onclick = function () { ctx.sfx('close'); showMenu('pics', true); };
        draw();
      }

      // =====================================================================
      // Editor (free colouring, Rysuj pages, and Numery)
      // =====================================================================
      function openEditor(p, o) {
        o = o || {};
        closePanel();
        var num = o.mode === 'num' && hasRef(p), w = workOf(p);
        if (p.det || num) raster(p);
        ed = { p: p, mode: num ? 'num' : 'free', colors: num ? numOf(p) : w.c, strokes: num ? [] : w.s, stamps: num ? [] : w.t, undo: [], regionEls: [], n: nRegions(p), cheered: false, mirror: p.mirror || 0 };
        if (o.undo) ed.undo.push(o.undo);
        // detailed pictures: regions hidden behind others don't count (and Numery fills them at once)
        ed.ras = p.det || num ? raster(p) : null;
        ed.hid = p.det && ed.ras ? ed.ras.hid : null;
        ed.need = ed.n;
        if (ed.hid) ed.hid.forEach(function (h) { if (h) ed.need--; });
        if (num) numSetup();
        if (!num && p.draw) tool = tool === 'fill' ? 'brush' : tool;
        var box = div('kol-ed');
        var over = (num ? numLabelsHTML() : '<g class="kol-guide" pointer-events="none" fill="none" stroke="' + LVL + '" stroke-width="1.6" stroke-dasharray="6 6" opacity=".55"><path d="M200 -10V410"/><path d="M-10 200H410"/></g>') + '<g class="kol-pings" pointer-events="none"></g>';
        box.innerHTML =
          '<div class="kol-top">' +
            '<button type="button" class="kol-ib" data-a="back" aria-label="Wróć do obrazków">' + ICON.back + '</button>' +
            '<div class="kol-tt"><b><span></span><small class="kol-cnt"></small></b><span class="kol-bar"><i></i></span></div>' +
            '<button type="button" class="kol-ib" data-a="clear" aria-label="Od nowa">' + ICON.trash + '</button>' +
            '<button type="button" class="kol-ib" data-a="undo" aria-label="Cofnij"' + (num ? ' hidden' : '') + '>' + ICON.undo + '</button>' +
            '<button type="button" class="kol-done" data-a="done"' + (num ? ' hidden' : '') + '>' + ICON.check + 'Gotowe</button>' +
          '</div>' +
          '<div class="kol-area"><div class="kol-cam">' + svgHTML(p, ed.colors, ed.strokes, 'class="kol-pic" preserveAspectRatio="none"', 'kol-me-' + p.id, ed.stamps, over, true) + '</div>' +
            '<canvas class="kol-mini" hidden aria-label="Mapa obrazka"></canvas>' +
            (num ? '' : '<button type="button" class="kol-mir" data-a="mir"></button>') +
            '<div class="kol-zoom">' + (p.draw ? '' : '<button type="button" class="kol-ib kol-find" data-a="find" aria-label="Znajdź puste pole">' + ICON.find + '</button>') +
            '<button type="button" class="kol-ib" data-a="zin" aria-label="Powiększ">' + ICON.plus + '</button>' +
            '<button type="button" class="kol-ib" data-a="zout" aria-label="Pomniejsz">' + ICON.minus + '</button>' +
            '<button type="button" class="kol-ib" data-a="zfit" aria-label="Cały obrazek">' + ICON.fit + '</button></div>' +
          '</div>' +
          '<div class="kol-ctrl">' + (num ? '<div class="kol-cname"></div><div class="kol-nums"></div>' :
            '<div class="kol-tools">' +
              '<button type="button" class="kol-tool" data-tool="fill">' + ICON.fill + 'Wypełnij</button>' +
              '<button type="button" class="kol-tool" data-tool="brush">' + ICON.brush + 'Pędzel</button>' +
              '<button type="button" class="kol-tool" data-tool="stamp">' + ICON.stamp + 'Pieczątki</button>' +
              '<button type="button" class="kol-tool" data-tool="erase">' + ICON.erase + 'Gumka</button>' +
              '<span class="kol-sizes">' + SIZES.map(function (s, i) { return '<button type="button" class="kol-size" data-size="' + i + '" aria-label="Grubość ' + (i + 1) + '"><i style="width:' + (6 + i * 7) + 'px;height:' + (6 + i * 7) + 'px"></i></button>'; }).join('') + '</span>' +
            '</div>' +
            '<div class="kol-stamps" hidden></div>' +
            '<div class="kol-pats"></div>' +
            '<div class="kol-pal"></div>') +
          '</div>';
        box.querySelector('.kol-tt b span').textContent = p.name + (num ? ' · numery' : '');
        setView(box);
        ed.box = box;
        ed.area = box.querySelector('.kol-area');
        ed.cam = box.querySelector('.kol-cam');
        ed.svg = ed.cam.querySelector('svg');
        ed.brushG = ed.svg.querySelector('.kb');
        ed.stampG = ed.svg.querySelector('.kt');
        ed.pings = ed.svg.querySelector('.kol-pings');
        [].forEach.call(ed.svg.querySelectorAll('[data-r]'), function (e) { ed.regionEls[+e.getAttribute('data-r')] = e; });
        ed.strokeEls = [].slice.call(ed.brushG.children);
        ed.bar = box.querySelector('.kol-bar i');
        ed.cnt = box.querySelector('.kol-cnt');
        ed.doneBtn = box.querySelector('.kol-done');
        ed.undoBtn = box.querySelector('[data-a="undo"]');
        ed.mask = defs.querySelector('#kol-me-' + p.id);
        ed.mini = box.querySelector('.kol-mini');
        ed.view = { z: 1, cx: 200, cy: 200, k: 1, W: 0, H: 0, sx: 0, sy: 0 };
        ed.rv = { z: 1, cx: 200, cy: 200, t: 0 };
        ed.zmax = p.det ? ZDET : ZMAX;
        ed.seen = [];

        if (num) numCtrl();
        else {
          var pal = box.querySelector('.kol-pal');
          PAL.forEach(function (c, i) {
            var b = btnEl('kol-sw', '', function () { col = i; if (pat === RB) pat = 0; ctx.sfx('pop'); syncCtrl(); });
            b.style.background = c; b.setAttribute('aria-label', 'Kolor ' + (i + 1)); b.dataset.col = i;
            pal.appendChild(b);
          });
          var pats = box.querySelector('.kol-pats');
          PATS.forEach(function (name, i) {
            var b = btnEl('kol-pat', '', function () { pat = i; ctx.sfx('pop'); if (tool === 'erase') tool = 'fill'; syncCtrl(); });
            b.setAttribute('aria-label', 'Wzór: ' + name); b.dataset.pat = i;
            pats.appendChild(b);
          });
          var sts = box.querySelector('.kol-stamps');
          STAMPS.forEach(function (s, i) {
            var b = btnEl('kol-st', '', function () { stampK = i; tool = 'stamp'; ctx.sfx('pop'); syncCtrl(); });
            b.setAttribute('aria-label', 'Pieczątka: ' + s.n); b.dataset.st = i;
            sts.appendChild(b);
          });
          [].forEach.call(box.querySelectorAll('[data-tool]'), function (b) {
            b.onclick = function () { tool = b.dataset.tool; ctx.sfx('click'); syncCtrl(); };
          });
          [].forEach.call(box.querySelectorAll('[data-size]'), function (b) {
            b.onclick = function () { size = +b.dataset.size; if (tool === 'fill' || tool === 'erase') tool = 'brush'; ctx.sfx('click'); syncCtrl(); };
          });
          box.querySelector('[data-a="mir"]').onclick = function () { ed.mirror = (ed.mirror + 1) % 3; ctx.sfx('swap'); if (tool === 'fill' || tool === 'erase') tool = 'brush'; syncCtrl(); };
          box.querySelector('[data-a="undo"]').onclick = undo;
          ed.doneBtn.onclick = finish;
        }
        box.querySelector('[data-a="back"]').onclick = function () { ctx.sfx('close'); showMenu(ed && ed.mode === 'num' ? 'num' : p.draw ? 'draw' : 'pics', true); };
        box.querySelector('[data-a="clear"]').onclick = askClear;
        box.querySelector('[data-a="zin"]').onclick = function () { zoomBy(2); ctx.sfx('tap'); };
        box.querySelector('[data-a="zout"]').onclick = function () { zoomBy(0.5); ctx.sfx('tap'); };
        box.querySelector('[data-a="zfit"]').onclick = function () { flyTo(1, 200, 200); ctx.sfx('tap'); };
        var fb = box.querySelector('[data-a="find"]');
        if (fb) fb.onclick = function () { findLeft(); };

        var a = ed.area;
        a.addEventListener('pointerdown', onDown);
        a.addEventListener('pointermove', onMove);
        a.addEventListener('pointerup', onUp);
        a.addEventListener('pointercancel', onCancel);
        a.addEventListener('wheel', onWheel, { passive: false });
        a.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        ed.mini.addEventListener('pointerdown', onMini);
        ro = new ResizeObserver(function () { measure(); });
        ro.observe(a);
        measure();
        syncCtrl();
        syncProgress();
        if (num && colored(ed.colors) === ed.n) askAgain();
      }

      function curCode() { return codeChar(pat, col); }
      function curTool() { return ed.mode === 'num' ? 'fill' : tool; }
      function syncCtrl() {
        if (!ed || ed.mode === 'num') return;
        var box = ed.box, t = tool;
        [].forEach.call(box.querySelectorAll('[data-tool]'), function (b) { b.classList.toggle('on', b.dataset.tool === t); });
        [].forEach.call(box.querySelectorAll('[data-size]'), function (b) { b.classList.toggle('on', +b.dataset.size === size && (t === 'brush' || t === 'stamp')); });
        [].forEach.call(box.querySelectorAll('[data-col]'), function (b) { b.classList.toggle('on', +b.dataset.col === col && pat !== RB); });
        [].forEach.call(box.querySelectorAll('[data-pat]'), function (b) {
          var i = +b.dataset.pat;
          b.classList.toggle('on', i === pat);
          b.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="' + fillOf(codeChar(i, col)) + '"/></svg>';
        });
        var sts = box.querySelector('.kol-stamps');
        sts.hidden = t !== 'stamp';
        if (t === 'stamp') [].forEach.call(sts.children, function (b, i) {
          b.classList.toggle('on', i === stampK);
          b.innerHTML = '<svg viewBox="-24 -24 48 48" aria-hidden="true">' + stampHTML({ c: curCode(), k: i, x: 0, y: 0, s: 20, r: 0, fx: 1 }) + '</svg>';
        });
        var mb = box.querySelector('[data-a="mir"]');
        mb.hidden = !(t === 'brush' || t === 'stamp');
        mb.classList.toggle('on', ed.mirror > 0);
        mb.innerHTML = ICON.mir[ed.mirror] + '<span>' + MIRNAME[ed.mirror] + '</span>';
        var gd = ed.svg.querySelector('.kol-guide');
        if (gd) {
          gd.style.display = ed.mirror && (t === 'brush' || t === 'stamp') ? '' : 'none';
          gd.lastChild.style.display = ed.mirror === 2 ? '' : 'none';
        }
      }
      // coloured regions that count (detailed pictures leave out the ones nobody can see)
      function visColored() {
        if (!ed.hid) return colored(ed.colors);
        var n = 0;
        for (var i = 0; i < ed.n; i++) if (!ed.hid[i] && ed.colors.charAt(i) !== '.') n++;
        return n;
      }
      function syncProgress() {
        var n = visColored();
        ed.bar.style.width = (n / ed.need * 100).toFixed(1) + '%';
        ed.cnt.textContent = ed.p.draw ? '' : n + '/' + ed.need;
        if (ed.mode === 'num') return;
        ed.undoBtn.disabled = !ed.undo.length;
        if (ed.p.draw) {
          var any = ed.strokes.length + ed.stamps.length;
          ed.bar.style.width = Math.min(100, any * 10) + '%';
          ed.doneBtn.classList.toggle('pulse', false);
          return;
        }
        var full = n === ed.need;
        ed.doneBtn.classList.toggle('pulse', full && state.fin[ed.p.id] !== curSig());
        if (full && !ed.cheered) { ed.cheered = true; ctx.sfx('star'); ctx.toast('Wszystko pokolorowane! Naciśnij „Gotowe”.'); }
        if (!full) ed.cheered = false;
      }
      function curSig() { return sigOf(ed.colors, ed.strokes.map(encStroke), ed.stamps.map(encStamp)); }

      // ---------- view (zoom / pan) ----------
      // ed.view is what the child sees now; ed.rv is what the SVG was last drawn for. The SVG is drawn with a
      // margin around the area; while a gesture runs only the layer (.kol-cam) is moved and scaled, and the SVG
      // is drawn again (sharp) when the gesture stops, the margin runs out, or the scale drifts too far.
      function measure() {
        if (!ed) return;
        var r = ed.area.getBoundingClientRect();
        var v = ed.view;
        v.W = r.width; v.H = r.height;
        var reserve = Math.max(0, Math.min(54, r.height - r.width * 0.97)), hu = r.height - reserve;
        v.k = Math.max(0.1, Math.min(r.width, hu) / 400 * 0.97);
        v.sx = r.width / 2; v.sy = hu / 2;
        ed.mx = Math.round(v.W * 0.5); ed.my = Math.round(v.H * 0.5);
        var st = ed.svg.style;
        st.left = -ed.mx + 'px'; st.top = -ed.my + 'px'; st.width = (v.W + 2 * ed.mx) + 'px'; st.height = (v.H + 2 * ed.my) + 'px';
        var ms = Math.round(Math.max(76, Math.min(130, Math.min(v.W, v.H) * 0.26)));
        if (ed.miniS !== ms) { ed.miniS = ms; ed.mini.style.width = ed.mini.style.height = ms + 'px'; ed.miniBase = null; }
        render();
      }
      function clampView() {
        var v = ed.view;
        v.z = Math.max(1, Math.min(ed.zmax, v.z));
        var u = v.k * v.z, lo = Math.min(v.sx / u, 200), hi = Math.max(400 - (v.W - v.sx) / u, 200);
        v.cx = Math.max(lo, Math.min(hi, v.cx));
        lo = Math.min(v.sy / u, 200); hi = Math.max(400 - (v.H - v.sy) / u, 200);
        v.cy = Math.max(lo, Math.min(hi, v.cy));
      }
      function render() {
        if (!ed || !ed.view.W) return;
        clampView();
        var v = ed.view, r = ed.rv, u = v.k * v.z;
        r.z = v.z; r.cx = v.cx; r.cy = v.cy; r.t = Date.now(); ed.nRender = (ed.nRender || 0) + 1;
        ed.svg.setAttribute('viewBox', (v.cx - (v.sx + ed.mx) / u).toFixed(3) + ' ' + (v.cy - (v.sy + ed.my) / u).toFixed(3) + ' ' + ((v.W + 2 * ed.mx) / u).toFixed(3) + ' ' + ((v.H + 2 * ed.my) / u).toFixed(3));
        ed.cam.style.transform = '';
        if (ed.mask) ed.mask.style.setProperty('--zs', (1 / Math.pow(v.z, 0.6)).toFixed(3));
        if (ed.mode === 'num') { numLOD(); hlScale(); }
        if (v.z >= 7.9 && !ed.zoomSt) { ed.zoomSt = true; ctx.sticker('zoom'); }
        miniShow();
      }
      // the layer follows the view at once; a fresh drawing only when needed
      function applyView() {
        if (!ed || !ed.view.W) return;
        clampView();
        if (!ed.gest) { render(); return; }
        var v = ed.view, r = ed.rv, sc = v.z / r.z, u = v.k * v.z;
        var tx = v.sx * (1 - sc) + (r.cx - v.cx) * u, ty = v.sy * (1 - sc) + (r.cy - v.cy) * u;
        ed.cam.style.transform = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + sc.toFixed(4) + ')';
        miniShow();
        // the drawn part (with its margin) in area pixels now, and the part of the picture that must be on screen
        var x0 = -ed.mx * sc + tx, x1 = (v.W + ed.mx) * sc + tx, y0 = -ed.my * sc + ty, y1 = (v.H + ed.my) * sc + ty;
        var px0 = Math.max(0, v.sx - v.cx * u), px1 = Math.min(v.W, v.sx + (400 - v.cx) * u), py0 = Math.max(0, v.sy - v.cy * u), py1 = Math.min(v.H, v.sy + (400 - v.cy) * u);
        var lost = x0 > px0 + 1 || x1 < px1 - 1 || y0 > py0 + 1 || y1 < py1 - 1, blur = ed.gest !== 'fly' && (sc > 1.8 || sc < 0.6);
        if ((lost || blur) && Date.now() - r.t > 140) render();
      }
      function gestEnd() { if (ed && ed.gest) { ed.gest = false; render(); } }
      function toPic(cx, cy) {
        var v = ed.view, r = ed.area.getBoundingClientRect(), u = v.k * v.z;
        return { x: v.cx + (cx - r.left - v.sx) / u, y: v.cy + (cy - r.top - v.sy) / u };
      }
      function zoomAt(z, clientX, clientY) {
        var v = ed.view, r = ed.area.getBoundingClientRect(), p = toPic(clientX, clientY);
        v.z = Math.max(1, Math.min(ed.zmax, z));
        v.cx = p.x - (clientX - r.left - v.sx) / (v.k * v.z);
        v.cy = p.y - (clientY - r.top - v.sy) / (v.k * v.z);
        applyView();
      }
      // a smooth flight to zoom z centred on (cx, cy)
      var flyRaf = 0;
      function flyTo(z, cx, cy, ms, done) {
        if (!ed) return;
        cancelAnimationFrame(flyRaf);
        var v = ed.view, z0 = v.z, x0 = v.cx, y0 = v.cy, t0 = 0, dur = reduce ? 1 : ms || 320, myEd = ed;
        z = Math.max(1, Math.min(ed.zmax, z));
        ed.gest = 'fly';
        function step(now) {
          if (ed !== myEd) return;
          if (!t0) t0 = now;
          var t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          var zz = z0 * Math.pow(z / z0, e);
          // the centre moves with the zoom change, so the flight looks straight on screen
          var k = Math.abs(z - z0) < 1e-6 ? e : (1 / z0 - 1 / zz) / (1 / z0 - 1 / z);
          v.z = zz; v.cx = x0 + (cx - x0) * k; v.cy = y0 + (cy - y0) * k;
          if (t < 1) { applyView(); flyRaf = requestAnimationFrame(step); }
          else { ed.gest = false; render(); if (done) done(); }
        }
        flyRaf = requestAnimationFrame(step);
      }
      function zoomBy(m) { var v = ed.view; flyTo(v.z * m, v.cx, v.cy, 260); }
      var wheelT = 0;
      function onWheel(e) {
        e.preventDefault();
        if (!ed) return;
        cancelAnimationFrame(flyRaf);
        // trackpad pinch (ctrl) and smooth wheels send small steps; a mouse wheel sends big ones
        var dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, m = Math.exp(-Math.max(-120, Math.min(120, dy)) * (e.ctrlKey ? 0.01 : 0.0025));
        ed.gest = 'wheel';
        zoomAt(ed.view.z * m, e.clientX, e.clientY);
        clearTimeout(wheelT);
        wheelT = setTimeout(gestEnd, 160);
      }

      // ---------- minimap: the whole picture small, with a frame where the view is; tap it to go there ----------
      function solidOf(ch) {
        var d = decode(ch);
        if (!d) return '#ffffff';
        return d.pat === RB ? '#f9c623' : d.pat === 0 ? PAL[d.col] : hexMix(PAL[d.col], '#ffffff', 0.2);
      }
      function miniPaths(p) {
        if (!p._p2d) { try { p._p2d = items(p).map(function (it) { return new Path2D(it[1]); }); } catch (e) { p._p2d = []; } }
        return p._p2d;
      }
      function miniShow() {
        var m = ed.mini, on = ed.view.z > 1.15;
        if (m.hidden === on) m.hidden = !on;
        if (!on) return;
        var S = ed.miniS, dpr = Math.min(2, window.devicePixelRatio || 1), N = Math.round(S * dpr);
        if (m.width !== N) { m.width = m.height = N; }
        if (!ed.miniBase) {
          var cv = document.createElement('canvas'); cv.width = cv.height = N;
          var g = cv.getContext('2d'), its = items(ed.p), ps = miniPaths(ed.p), sc = N / 400, num = ed.mode === 'num';
          if (!g || !ps.length) return;
          g.scale(sc, sc);
          g.lineJoin = 'round';
          its.forEach(function (it, i) {
            var path = ps[i];
            if (it[0] === 'r') {
              var ch = ed.colors.charAt(it.ri);
              g.fillStyle = ch === '.' && num && ed.numOf[it.ri] === ed.sel ? '#ffcf3d' : solidOf(ch);
              g.fill(path, it[2] ? 'evenodd' : 'nonzero');
              g.strokeStyle = INK; g.lineWidth = 0.55 / sc; g.stroke(path);
            } else if (it[0] === 'l') { g.strokeStyle = INK; g.lineWidth = 0.5 / sc; g.stroke(path); }
            else { g.fillStyle = it[0] === 'k' ? INK : '#fff'; g.fill(path); }
          });
          ed.miniBase = cv;
        }
        var c = m.getContext('2d'), v = ed.view, u = v.k * v.z, k = N / 400;
        c.clearRect(0, 0, N, N);
        c.drawImage(ed.miniBase, 0, 0);
        var x0 = (v.cx - v.sx / u) * k, y0 = (v.cy - v.sy / u) * k, w = v.W / u * k, h = v.H / u * k;
        c.fillStyle = 'rgba(29,47,111,.28)';
        c.beginPath(); c.rect(0, 0, N, N); c.rect(x0, y0, w, h); c.fill('evenodd');
        c.strokeStyle = GOLD; c.lineWidth = 2 * dpr; c.strokeRect(x0, y0, w, h);
      }
      var miniT = 0;
      function miniDirty() { clearTimeout(miniT); miniT = setTimeout(function () { if (ed) { ed.miniBase = null; if (!ed.mini.hidden) miniShow(); } }, 250); }
      function onMini(e) {
        e.preventDefault(); e.stopPropagation();
        var r = ed.mini.getBoundingClientRect();
        ctx.sfx('tap');
        flyTo(ed.view.z, (e.clientX - r.left) / r.width * 400, (e.clientY - r.top) / r.height * 400, 300);
      }

      // ---------- "find what's left": fly to an empty region (in Numery one with the chosen number) ----------
      function findLeft() {
        var ras = ed.ras || (ed.ras = raster(ed.p));
        if (!ras) return;
        var c = [], i, num = ed.mode === 'num', v = ed.view;
        for (i = 0; i < ed.n; i++) if (ed.colors.charAt(i) === '.' && !ras.hid[i] && (!num || ed.numOf[i] === ed.sel)) c.push(i);
        if (!c.length && num) for (i = 0; i < ed.n; i++) if (ed.colors.charAt(i) === '.' && !ras.hid[i]) c.push(i);
        if (!c.length) { ctx.sfx('tap'); ctx.toast('Wszystko pokolorowane!'); return; }
        ctx.sfx('whoosh');
        var fresh = c.filter(function (j) { return ed.seen.indexOf(j) < 0; });
        if (!fresh.length) { ed.seen = []; fresh = c; }
        fresh.sort(function (a, b) { var A1 = ras.lab[a], B = ras.lab[b]; return Math.hypot(A1.x - v.cx, A1.y - v.cy) - Math.hypot(B.x - v.cx, B.y - v.cy); });
        var j = fresh[0], L0 = ras.lab[j];
        ed.seen.push(j);
        if (ed.seen.length > 12) ed.seen.shift();
        var zt = Math.max(v.z, Math.min(ed.zmax, 24 / (v.k * Math.max(0.7, L0.d))));
        if (num && ed.numOf[j] !== ed.sel) { ed.sel = ed.numOf[j]; numSync(); }
        flyTo(zt, L0.x, L0.y, 480, function () { ping(j); });
      }
      function ping(i) {
        if (!ed || !ed.ras) return;
        var L0 = ed.ras.lab[i], u = ed.view.k * ed.view.z, c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('cx', f(L0.x)); c.setAttribute('cy', f(L0.y)); c.setAttribute('r', f(Math.max(L0.d, 9 / u) + 6 / u));
        c.setAttribute('fill', 'none'); c.setAttribute('stroke', GOLD); c.setAttribute('stroke-width', f(4 / u));
        c.setAttribute('class', 'kol-ping');
        ed.pings.appendChild(c);
        setTimeout(function () { c.remove(); }, 1500);
        var e = ed.regionEls[i];
        if (e && !reduce) { e.classList.remove('kol-flash'); void e.getBoundingClientRect(); e.classList.add('kol-flash'); }
      }

      // ---------- pointer gestures ----------
      var ptrs = {}, gst = null;
      function nPtr() { return Object.keys(ptrs).length; }
      function pinchInfo() {
        var k = Object.keys(ptrs), a = ptrs[k[0]], b = ptrs[k[1]];
        return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      }
      function onDown(e) {
        if (e.target.closest('.kol-zoom') || e.target.closest('.kol-mir') || e.target.closest('.kol-mini') || (e.button && e.button !== 1 && e.button !== 2)) return;
        e.preventDefault();
        cancelAnimationFrame(flyRaf);
        if (ed.gest === 'fly') ed.gest = false;
        try { ed.area.setPointerCapture(e.pointerId); } catch (er) {}
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var n = nPtr(), t = curTool();
        if (n === 1) {
          // middle / right mouse button: always pan
          gst = { mode: e.button ? 'pan' : 'one', sx: e.clientX, sy: e.clientY, moved: false, panned: false, c0x: ed.view.cx, c0y: ed.view.cy, strokes: null, erased: [] };
          if (gst.mode === 'pan') return;
          if (t === 'brush') startStroke(e);
          else if (t === 'erase') eraseAt(e.clientX, e.clientY, true);
        } else if (n === 2 && gst) {
          if (gst.strokes) cancelStroke();
          if (gst.erased && gst.erased.length) commitErase();
          var pi = pinchInfo(), p = toPic(pi.x, pi.y);
          gst = { mode: 'pinch', z0: ed.view.z, d0: pi.d, px: p.x, py: p.y };
          ed.gest = 'pinch';
        }
      }
      function onMove(e) {
        if (!ptrs[e.pointerId] || !gst) return;
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (gst.mode === 'pinch') {
          if (nPtr() < 2) return;
          var pi = pinchInfo(), v = ed.view, r = ed.area.getBoundingClientRect();
          v.z = Math.max(1, Math.min(ed.zmax, gst.z0 * pi.d / gst.d0));
          v.cx = gst.px - (pi.x - r.left - v.sx) / (v.k * v.z);
          v.cy = gst.py - (pi.y - r.top - v.sy) / (v.k * v.z);
          applyView();
          return;
        }
        if (gst.mode !== 'one' && gst.mode !== 'pan') return;
        var dx = e.clientX - gst.sx, dy = e.clientY - gst.sy, t = curTool();
        if (!gst.moved && dx * dx + dy * dy > 100) gst.moved = true;
        if (gst.mode === 'one' && t === 'brush') { if (gst.strokes) addPoint(e.clientX, e.clientY); }
        else if (gst.mode === 'one' && t === 'erase') eraseAt(e.clientX, e.clientY, false);
        else if (gst.moved && ed.view.z > 1.01) {
          gst.panned = true;
          ed.gest = 'pan';
          ed.view.cx = gst.c0x - dx / (ed.view.k * ed.view.z);
          ed.view.cy = gst.c0y - dy / (ed.view.k * ed.view.z);
          applyView();
        }
      }
      function onUp(e) {
        if (!ptrs[e.pointerId]) return;
        delete ptrs[e.pointerId];
        if (!gst) return;
        if (gst.mode === 'pinch') { gst = nPtr() ? { mode: 'wait' } : null; if (!gst) gestEnd(); return; }
        if (gst.mode === 'wait') { if (!nPtr()) { gst = null; gestEnd(); } return; }
        if (gst.mode === 'pan') { gst = null; gestEnd(); return; }
        // a tap colours; a drag (more than a small wobble) never does
        var t = curTool(), dx = e.clientX - gst.sx, dy = e.clientY - gst.sy, tap = !gst.panned && dx * dx + dy * dy < 196;
        if (t === 'brush') { if (gst.strokes) endStroke(); }
        else if (t === 'erase') { if (gst.erased.length) commitErase(); else if (tap) tapRegion(gst.sx, gst.sy, true); }
        else if (t === 'stamp') { if (tap) placeStamp(gst.sx, gst.sy); }
        else if (tap) { if (ed.mode === 'num') tapNum(gst.sx, gst.sy); else tapRegion(gst.sx, gst.sy, false); }
        gst = null;
        gestEnd();
      }
      function onCancel(e) {
        delete ptrs[e.pointerId];
        if (gst && gst.mode === 'one') { if (gst.strokes) endStroke(); if (gst.erased.length) commitErase(); }
        if (!nPtr()) { gst = null; gestEnd(); }
      }

      // ---------- fill / erase regions ----------
      // hit test: a grid of region boxes, then the topmost region whose shape holds the point
      function buildHit() {
        var G = 16, cells = [], bb = [];
        for (var c = 0; c < G * G; c++) cells.push([]);
        for (var i = 0; i < ed.n; i++) {
          var b;
          try { b = ed.regionEls[i].getBBox(); } catch (e) { b = { x: 0, y: 0, width: 400, height: 400 }; }
          bb.push([b.x, b.y, b.x + b.width, b.y + b.height]);
          var gx0 = Math.max(0, Math.floor(b.x / 25)), gx1 = Math.min(G - 1, Math.floor((b.x + b.width) / 25)), gy0 = Math.max(0, Math.floor(b.y / 25)), gy1 = Math.min(G - 1, Math.floor((b.y + b.height) / 25));
          for (var gy = gy0; gy <= gy1; gy++) for (var gx = gx0; gx <= gx1; gx++) cells[gy * G + gx].push(i);
        }
        ed.hit = { G: G, cells: cells, bb: bb };
      }
      function inFill(e, x, y) {
        try { return e.isPointInFill(new DOMPoint(x, y)); } catch (er) {
          try { var q = ed.svg.createSVGPoint(); q.x = x; q.y = y; return e.isPointInFill(q); } catch (er2) { return null; }
        }
      }
      function regionAt(x, y) {
        var q = toPic(x, y);
        if (q.x < 0 || q.y < 0 || q.x >= 400 || q.y >= 400) return -1;
        if (!ed.hit) buildHit();
        var H2 = ed.hit, list = H2.cells[Math.floor(q.y / 25) * H2.G + Math.floor(q.x / 25)];
        for (var j = list.length - 1; j >= 0; j--) {
          var i = list[j], b = H2.bb[i];
          if (q.x < b[0] || q.x > b[2] || q.y < b[1] || q.y > b[3]) continue;
          var hit = inFill(ed.regionEls[i], q.x, q.y);
          if (hit === null) return regionAtDom(x, y);
          if (hit) return i;
        }
        return -1;
      }
      function regionAtDom(x, y) {
        var t = document.elementFromPoint(x, y);
        if (!t || !ed.svg.contains(t)) return -1;
        var r = t.getAttribute && t.getAttribute('data-r');
        return r == null ? -1 : +r;
      }
      function setRegion(i, ch) {
        ed.colors = ed.colors.slice(0, i) + ch + ed.colors.slice(i + 1);
        var e = ed.regionEls[i];
        e.setAttribute('fill', fillOf(ch));
        if (!reduce) { e.classList.remove('kol-flash'); void e.getBoundingClientRect(); e.classList.add('kol-flash'); }
        miniDirty();
      }
      function tapRegion(x, y, erase) {
        var i = regionAt(x, y);
        if (i < 0) return;
        var prev = ed.colors.charAt(i), next = erase ? '.' : curCode();
        if (prev === next) { ctx.sfx('tap'); return; }
        pushUndo({ t: 'f', i: i, prev: prev, next: next });
        setRegion(i, next);
        ctx.sfx(erase ? 'pop' : 'paint');
        if (!erase) {
          ctx.stat('fills', 1);
          if (pat === RB) ctx.sticker('rainbow');
          if (pat === GL) ctx.sticker('glitter');
        }
        changed();
      }
      function pushUndo(u) { ed.undo.push(u); if (ed.undo.length > 80) ed.undo.shift(); }
      function changed() { syncProgress(); saveSoon(); }

      // ---------- mirror: 1 = left/right, 2 = four corners ----------
      function mirrorPts(x, y) {
        var o = [[x, y]];
        if (ed.mirror >= 1) o.push([400 - x, y]);
        if (ed.mirror === 2) o.push([x, 400 - y], [400 - x, 400 - y]);
        return o;
      }

      // ---------- brush ----------
      function startStroke(e) {
        if (countPts(ed.strokes) >= MAXPTS) { ctx.sfx('error'); ctx.toast('Za dużo kresek. Użyj gumki albo cofnij.'); return; }
        var p = toPic(e.clientX, e.clientY), w = Math.max(1.5, SIZES[size] / Math.sqrt(ed.view.z)), c = curCode();
        gst.strokes = mirrorPts(cl(p.x), cl(p.y)).map(function (q) {
          var s = { c: c, w: Math.round(w * 2) / 2, pts: [cl(q[0]), cl(q[1])] };
          var pe = document.createElementNS(SVGNS, 'path');
          pe.setAttribute('stroke', fillOf(s.c, true));
          pe.setAttribute('stroke-width', s.w);
          pe.setAttribute('d', strokeD(s.pts));
          ed.brushG.appendChild(pe);
          return { s: s, el: pe };
        });
        ctx.sfx('paint');
      }
      function cl(v) { return Math.round(Math.max(0, Math.min(400, v)) * 2) / 2; }
      function addPoint(x, y) {
        var p = toPic(x, y), first = gst.strokes[0].s.pts, lx = first[first.length - 2], ly = first[first.length - 1];
        var nx = cl(p.x), ny = cl(p.y);
        if (Math.hypot(nx - lx, ny - ly) < 2 / ed.view.z + 0.5) return;
        if (first.length / 2 > 600) return;
        mirrorPts(nx, ny).forEach(function (q, k) {
          var st = gst.strokes[k];
          st.s.pts.push(cl(q[0]), cl(q[1]));
          st.el.setAttribute('d', strokeD(st.s.pts));
        });
      }
      function endStroke() {
        var list = gst.strokes; gst.strokes = null;
        list.forEach(function (st) { ed.strokes.push(st.s); ed.strokeEls.push(st.el); });
        pushUndo({ t: 's', list: list.map(function (st) { return st.s; }) });
        ctx.sticker('brush');
        if (list.length > 1) ctx.sticker('mirror');
        changed();
      }
      function cancelStroke() { gst.strokes.forEach(function (st) { st.el.remove(); }); gst.strokes = null; }

      // ---------- stamps ----------
      function placeStamp(x, y) {
        if (ed.stamps.length >= 300) { ctx.sfx('error'); ctx.toast('Za dużo pieczątek. Użyj gumki albo cofnij.'); return; }
        var p = toPic(x, y), s = Math.max(6, Math.round(STSIZE[size] / Math.sqrt(ed.view.z))), c = curCode();
        var list = mirrorPts(cl(p.x), cl(p.y)).map(function (q, k) {
          // mirrored copies are flipped like in a mirror
          return { c: c, k: stampK, x: cl(q[0]), y: cl(q[1]), s: s, r: k >= 2 ? 180 : 0, fx: k === 1 || k === 2 ? -1 : 1 };
        });
        list.forEach(function (t) { ed.stamps.push(t); });
        rebuildStamps();
        pushUndo({ t: 't', list: list });
        ctx.sfx('place');
        ctx.sticker('stamp');
        if (list.length > 1) ctx.sticker('mirror');
        changed();
      }
      function rebuildStamps() { ed.stampG.innerHTML = ed.stamps.map(stampHTML).join(''); }

      function eraseAt(x, y, first) {
        var p = toPic(x, y), rr = 12 / ed.view.z, hit = false, i;
        for (i = ed.strokes.length - 1; i >= 0; i--) {
          var s = ed.strokes[i], lim = rr + s.w / 2, pts = s.pts;
          for (var j = 0; j < pts.length; j += 2) {
            if (Math.abs(pts[j] - p.x) <= lim && Math.abs(pts[j + 1] - p.y) <= lim && Math.hypot(pts[j] - p.x, pts[j + 1] - p.y) <= lim) {
              gst.erased.push({ s: s, i: i });
              ed.strokeEls[i].remove();
              ed.strokes.splice(i, 1); ed.strokeEls.splice(i, 1);
              hit = true;
              break;
            }
          }
        }
        var gone = false;
        for (i = ed.stamps.length - 1; i >= 0; i--) {
          var t = ed.stamps[i];
          if (Math.hypot(t.x - p.x, t.y - p.y) <= t.s * 0.9 + rr) { gst.erased.push({ t: t, i: i }); ed.stamps.splice(i, 1); gone = hit = true; }
        }
        if (gone) rebuildStamps();
        if (hit) { ctx.sfx(first ? 'pop' : 'tick'); syncProgress(); }
      }
      function commitErase() {
        pushUndo({ t: 'e', list: gst.erased.slice() });
        gst.erased = [];
        changed();
      }
      function rebuildStrokes() {
        ed.brushG.innerHTML = ed.strokes.map(strokeHTML).join('');
        ed.strokeEls = [].slice.call(ed.brushG.children);
      }

      // ---------- undo / clear ----------
      function undo() {
        if (!ed || !ed.undo.length) return;
        var u = ed.undo.pop();
        if (u.t === 'f') setRegion(u.i, u.prev);
        else if (u.t === 's') {
          u.list.forEach(function (s) {
            var i = ed.strokes.lastIndexOf(s);
            if (i >= 0) { ed.strokes.splice(i, 1); ed.strokeEls[i].remove(); ed.strokeEls.splice(i, 1); }
          });
        } else if (u.t === 't') {
          u.list.forEach(function (t) { var i = ed.stamps.lastIndexOf(t); if (i >= 0) ed.stamps.splice(i, 1); });
          rebuildStamps();
        } else if (u.t === 'e') {
          u.list.slice().reverse().forEach(function (x) {
            if (x.s) ed.strokes.splice(Math.min(x.i, ed.strokes.length), 0, x.s);
            else ed.stamps.splice(Math.min(x.i, ed.stamps.length), 0, x.t);
          });
          rebuildStrokes(); rebuildStamps();
        } else if (u.t === 'all') {
          if (u.cnt) { if (u.cnt.v) state.cnt[ed.p.id] = u.cnt.v; else delete state.cnt[ed.p.id]; }
          ed.colors = u.colors; ed.strokes = u.strokes.slice(); ed.stamps = (u.stamps || []).slice();
          for (var r = 0; r < ed.n; r++) ed.regionEls[r].setAttribute('fill', fillOf(ed.colors.charAt(r)));
          rebuildStrokes(); rebuildStamps(); miniDirty();
        }
        ctx.sfx('swap');
        changed();
      }
      function askClear() {
        ctx.sfx('tap');
        if (ed.mode === 'num') {
          showPanel({
            title: 'Od nowa?', lines: ['Zacząć ten obrazek po numerach od nowa?'],
            button: 'Od nowa', onPlay: function () { panel = null; numReset(); },
            secondary: [{ label: 'Nie', onClick: function () { panel = null; } }]
          });
          return;
        }
        if (!colored(ed.colors) && !ed.strokes.length && !ed.stamps.length) { ctx.toast(ed.p.draw ? 'Kartka jest jeszcze czysta.' : 'Obrazek jest jeszcze czysty.'); return; }
        showPanel({
          title: 'Od nowa?', lines: [ed.p.draw ? 'Wziąć czystą kartkę?' : 'Wyczyścić cały obrazek?', { text: 'Możesz to cofnąć strzałką.', muted: true }],
          button: 'Wyczyść',
          onPlay: function () { panel = null; clearAll(); },
          secondary: [{ label: 'Nie', onClick: function () { panel = null; } }]
        });
      }
      function clearAll() {
        var pid = ed.p.id;
        pushUndo({ t: 'all', colors: ed.colors, strokes: ed.strokes.slice(), stamps: ed.stamps.slice(), cnt: { v: state.cnt[pid] } });
        delete state.cnt[pid];   // a fresh start: the next finish is a new picture
        ed.colors = blank(ed.p); ed.strokes = []; ed.stamps = [];
        for (var r = 0; r < ed.n; r++) ed.regionEls[r].setAttribute('fill', '#ffffff');
        rebuildStrokes(); rebuildStamps(); miniDirty();
        ctx.sfx('whoosh');
        changed();
      }

      // ---------- Numery ----------
      function numSetup() {
        var p = ed.p, ras = raster(p);
        ed.order = [];
        p.ref.forEach(function (c) { if (ed.order.indexOf(c) < 0) ed.order.push(c); });
        ed.numOf = p.ref.map(function (c) { return ed.order.indexOf(c) + 1; });
        ed.lab = ras ? ras.lab : null;
        ed.pf = [];
        ed.sel = 0;
        nextSel();
      }
      function leftOf(nn) { var k = 0; for (var i = 0; i < ed.n; i++) if (ed.numOf[i] === nn && ed.colors.charAt(i) === '.') k++; return k; }
      function nextSel() {
        for (var k = 0; k < ed.order.length; k++) { var nn = (ed.sel + k) % ed.order.length + 1; if (leftOf(nn)) { ed.sel = nn; return; } }
        ed.sel = ed.sel || 1;
      }
      function numLabelsHTML() {
        if (!ed.lab) return '';
        var math = !!state.opt.math, s = '<g class="kol-lab" pointer-events="none" font-family=\'' + FONT.replace(/"/g, '') + '\' text-anchor="middle" dominant-baseline="central" fill="' + INK + '" stroke="#fff" paint-order="stroke">';
        for (var i = 0; i < ed.n; i++) s += '<text data-n="' + i + '" x="' + f(ed.lab[i].x) + '" y="' + f(ed.lab[i].y) + '" display="none">' + numLabel(ed.p, i, ed.numOf[i], math) + '</text>';
        return s + '</g>';
      }
      // a number shows only when its region is big enough on screen at this zoom (and is in the drawn part)
      function numLOD() {
        if (!ed.lab) return;
        if (!ed.labEls) { ed.labEls = []; ed.labSt = []; [].forEach.call(ed.svg.querySelectorAll('[data-n]'), function (t) { ed.labEls[+t.getAttribute('data-n')] = t; }); }
        var v = ed.view, u = v.k * v.z, x0 = v.cx - (v.sx + ed.mx) / u, y0 = v.cy - (v.sy + ed.my) / u, x1 = x0 + (v.W + 2 * ed.mx) / u, y1 = y0 + (v.H + 2 * ed.my) / u;
        for (var i = 0; i < ed.n; i++) {
          var t = ed.labEls[i], L0 = ed.lab[i];
          if (!t) continue;
          var len = t.textContent.length, rp = L0.d * u, fs, st = '';
          if (ed.p.det) fs = Math.min(26, rp * 1.5, rp * 1.8 / (0.55 * len));
          else fs = Math.min(30, u * (len > 1 ? Math.max(8, Math.min(17, L0.d * 0.85)) : Math.max(9, Math.min(24, L0.d * 1.5))));
          if (ed.colors.charAt(i) === '.' && fs >= 8 && L0.x > x0 && L0.x < x1 && L0.y > y0 && L0.y < y1) st = f(fs / u * 10) / 10;
          if (ed.labSt[i] === st) continue;
          ed.labSt[i] = st;
          if (st === '') t.setAttribute('display', 'none');
          else { t.removeAttribute('display'); t.setAttribute('font-size', st); t.setAttribute('stroke-width', f(st * 0.16 * 100) / 100); }
        }
      }
      // the stripes on the regions of the chosen number keep about the same size on screen
      function hlScale() {
        var hl = defs.querySelector('#kol-hl');
        if (hl) hl.setAttribute('patternTransform', 'scale(' + (0.95 / (ed.view.k * ed.view.z)).toFixed(4) + ')');
      }
      function paintNum(i) {
        var e = ed.regionEls[i], ch = ed.colors.charAt(i), fl = ch !== '.' ? fillOf(ch) : ed.numOf[i] === ed.sel ? 'url(#kol-hl)' : '#ffffff';
        if (ed.pf[i] !== fl) { ed.pf[i] = fl; e.setAttribute('fill', fl); }
      }
      function numCtrl() {
        var box = ed.box.querySelector('.kol-nums');
        box.innerHTML = '';
        ed.order.forEach(function (c, k) {
          var b = btnEl('kol-num', '<span>' + (k + 1) + '</span>', function () { ed.sel = k + 1; ctx.sfx('pop'); numSync(); });
          b.style.background = PAL[c]; b.dataset.num = k + 1;
          b.setAttribute('aria-label', 'Kolor ' + (k + 1) + ': ' + CNAME[c][0]);
          box.appendChild(b);
        });
        numSync();
      }
      function numSync() {
        for (var i = 0; i < ed.n; i++) paintNum(i);
        [].forEach.call(ed.box.querySelectorAll('[data-num]'), function (b) {
          var nn = +b.dataset.num;
          b.classList.toggle('on', nn === ed.sel);
          b.classList.toggle('done', !leftOf(nn));
        });
        var c = ed.order[ed.sel - 1], cn = ed.box.querySelector('.kol-cname'), lf = leftOf(ed.sel);
        cn.innerHTML = '<b></b> <i></i> <small></small>';
        cn.firstChild.textContent = ed.sel + ' = ' + CNAME[c][0];
        cn.children[1].textContent = '· ' + CNAME[c][1];
        cn.lastChild.textContent = lf ? '· zostało ' + lf : '';
        if (ed.selM !== ed.sel) { ed.selM = ed.sel; miniDirty(); }
      }
      function tapNum(x, y) {
        var i = regionAt(x, y);
        if (i < 0) return;
        if (ed.colors.charAt(i) !== '.') { ctx.sfx('tap'); return; }
        if (ed.numOf[i] !== ed.sel) {
          ctx.sfx('error');
          var e = ed.regionEls[i];
          if (!reduce) { e.classList.remove('kol-wrong'); void e.getBoundingClientRect(); e.classList.add('kol-wrong'); }
          ed.wrong = (ed.wrong || 0) + 1;
          if (ed.wrong % 4 === 1) ctx.toast('To pole ma inny numer. Szukaj pól w paski!');
          return;
        }
        setRegion(i, codeChar(0, ed.p.ref[i]));
        var t = ed.labEls && ed.labEls[i];
        if (t) { t.setAttribute('display', 'none'); ed.labSt[i] = ''; }
        ctx.sfx('paint');
        ctx.stat('numf', 1);
        if (!leftOf(ed.sel)) { ctx.sfx('star'); nextSel(); }
        numSync();
        syncProgress();
        saveSoon();
        if (colored(ed.colors) === ed.n) finishNum();
      }
      function numReset() {
        var p = ed.p;
        delete state.num[p.id];
        persist();
        openEditor(p, { mode: 'num' });
      }
      function askAgain() {
        showPanel({
          title: ed.p.name, lines: ['Ten obrazek po numerach jest gotowy.', { text: 'Pokolorować go jeszcze raz?', muted: true }],
          button: 'Jeszcze raz', onPlay: function () { panel = null; numReset(); },
          secondary: [{ label: 'Nie', onClick: function () { panel = null; showMenu('num', true); } }]
        });
      }
      function finishNum() {
        var p = ed.p, colors = ed.colors;
        persist();
        state.nd[p.id] = (state.nd[p.id] || 0) + 1;
        state.gal.push({ p: p.id, c: colors, s: [], d: today(), n: 1 });
        var dropped = false;
        while (state.gal.length > MAXGAL) { state.gal.shift(); dropped = true; }
        persist();
        ctx.sfx('win');
        confetti(p.det);
        ctx.stat('num', 1);
        ctx.stat('done', 1);
        ctx.sticker('num');
        if (state.opt.math) ctx.sticker('math');
        markDaily(p);
        fracStat(p);
        detDone(p);
        persist();
        var lines = [p.det ? 'Wielki obrazek: ' + ed.need + ' pól! Ożył i jest w galerii.' : 'Obrazek ożył i jest w galerii.'];
        if (dropped) lines.push({ text: 'Najstarszy obrazek zrobił miejsce (galeria mieści ' + MAXGAL + ').', muted: true });
        aliveCard({ p: p, c: colors, s: [], t: [], title: 'Brawo!', lines: lines, buttons: [
          { label: 'Inne obrazki', fn: function () { ctx.sfx('close'); showMenu('num', true); } },
          { label: 'Galeria', cls: 'sec', fn: function () { showMenu('gal'); } },
          { label: 'Zamknij', cls: 'sec', fn: function () { ctx.sfx('close'); closeOverlay(); } }
        ] });
      }

      // ---------- finish ----------
      function galStrokes() {
        // gallery copy: thin out long brush work so the save stays small
        var strokes = ed.strokes.map(encStroke), all = countPts(ed.strokes), step = all > GALPTS ? Math.ceil(all / GALPTS) : 1;
        return step === 1 ? strokes : ed.strokes.map(function (s) {
          var pts = [];
          for (var j = 0; j < s.pts.length; j += 2) if ((j / 2) % step === 0 || j === s.pts.length - 2) pts.push(s.pts[j], s.pts[j + 1]);
          return encStroke({ c: s.c, w: s.w, pts: pts });
        });
      }
      function finish() {
        if (ed.p.draw) { finishDraw(); return; }
        var n = visColored(), need = Math.ceil(ed.need * FIN);
        if (n < need) {
          var left = need - n;
          ctx.sfx('tap');
          ctx.toast('Pokoloruj jeszcze ' + left + ' ' + plural(left, ['pole', 'pola', 'pól']) + '.');
          return;
        }
        var sig = curSig();
        if (state.fin[ed.p.id] === sig) { ctx.sfx('tap'); ctx.toast('Ten obrazek już jest w galerii.'); return; }
        state.fin[ed.p.id] = sig;
        var pid = ed.p.id, base = state.cnt[pid], diff = 0;
        if (typeof base === 'string') for (var k = 0; k < ed.n; k++) if (base.charAt(k) !== ed.colors.charAt(k)) diff++;
        var isNew = typeof base !== 'string' || diff * 2 > ed.n;
        var entry = { p: pid, c: ed.colors, s: galStrokes(), d: today() }, dropped = false, lines, lastI = -1;
        if (ed.stamps.length) entry.t = ed.stamps.map(encStamp);
        if (!isNew) for (var gi = state.gal.length - 1; gi >= 0; gi--) if (state.gal[gi].p === pid && !state.gal[gi].n) { lastI = gi; break; }
        if (lastI >= 0) state.gal.splice(lastI, 1);   // re-finish: replace that picture's latest gallery copy
        state.gal.push(entry);
        while (state.gal.length > MAXGAL) { state.gal.shift(); dropped = true; }
        if (isNew) state.cnt[pid] = ed.colors;
        persist();
        ctx.sfx('win');
        if (isNew) {
          confetti(ed.p.det);
          var first = state.gal.length === 1 && !ctx.getStat('done');
          ctx.stat('done', 1);
          ctx.sticker('first');
          markDaily(ed.p);
          checkPack(ed.p);
          fracStat(ed.p);
          detDone(ed.p);
          persist();
          lines = [ed.p.det ? 'Wielki obrazek: ' + ed.need + ' pól! Ożył i jest w galerii.' : 'Obrazek ożył i jest w galerii.'];
          if (dropped) lines.push({ text: 'Najstarszy obrazek zrobił miejsce (galeria mieści ' + MAXGAL + ').', muted: true });
          else if (first) lines.push({ text: 'Kolorować go można dalej, ile chcesz.', muted: true });
        } else {
          lines = [lastI >= 0 ? 'Obrazek w galerii jest poprawiony.' : 'Obrazek jest w galerii.',
            { text: 'Jako nowy obrazek liczy się, gdy zaczniesz od nowa (kosz).', muted: true }];
          if (dropped) lines.push({ text: 'Najstarszy obrazek zrobił miejsce (galeria mieści ' + MAXGAL + ').', muted: true });
        }
        syncProgress();
        showDone(entry, lines, [
          { label: 'Maluj dalej', fn: function () { ctx.sfx('close'); closeOverlay(); } },
          { label: 'Galeria', cls: 'sec', fn: function () { showMenu('gal'); } },
          { label: 'Inne obrazki', cls: 'sec', fn: function () { showMenu(ed && ed.p.draw ? 'draw' : 'pics', true); } }
        ]);
      }
      function finishDraw() {
        var any = ed.strokes.length + ed.stamps.length;
        if (any < 2) { ctx.sfx('tap'); ctx.toast('Najpierw coś narysuj albo postaw pieczątki.'); return; }
        var sig = curSig();
        if (state.fin[ed.p.id] === sig) { ctx.sfx('tap'); ctx.toast('Ten rysunek już jest w galerii.'); return; }
        state.fin[ed.p.id] = sig;
        var entry = { p: ed.p.id, c: ed.colors, s: galStrokes(), d: today() }, dropped = false;
        if (ed.stamps.length) entry.t = ed.stamps.map(encStamp);
        state.gal.push(entry);
        while (state.gal.length > MAXGAL) { state.gal.shift(); dropped = true; }
        persist();
        ctx.sfx('win');
        confetti();
        ctx.stat('draw', 1);
        ctx.sticker('draw');
        var lines = ['Rysunek jest w galerii.'];
        if (dropped) lines.push({ text: 'Najstarszy obrazek zrobił miejsce (galeria mieści ' + MAXGAL + ').', muted: true });
        showDone(entry, lines, [
          { label: 'Nowa kartka', fn: function () { closeOverlay(); clearAll(); } },
          { label: 'Rysuj dalej', cls: 'sec', fn: function () { ctx.sfx('close'); closeOverlay(); } },
          { label: 'Galeria', cls: 'sec', fn: function () { showMenu('gal'); } }
        ]);
      }
      function showDone(entry, lines, buttons) {
        var p = ed.p;
        aliveCard({ p: p, c: entry.c, s: ed.strokes.slice(), t: ed.stamps.slice(), title: 'Brawo!', lines: lines, buttons: buttons });
      }
      // big: a detailed picture gets more confetti, falling for longer, and a fanfare
      function confetti(big) {
        if (big) setTimeout(function () { if (alive) ctx.sfx('star'); }, 500);
        if (reduce) return;
        var c = div('kol-conf'), n = big ? 130 : 46, spread = big ? 1.6 : 0.5;
        for (var i = 0; i < n; i++) {
          var p = document.createElement('i');
          p.style.left = (Math.random() * 100) + '%';
          p.style.background = PAL[(Math.random() * 15) | 0];
          p.style.setProperty('--dx', ((Math.random() - 0.5) * 160) + 'px');
          p.style.animationDelay = (Math.random() * spread) + 's';
          if (big && i % 3 === 0) { p.style.borderRadius = '50%'; p.style.width = p.style.height = '11px'; }
          c.appendChild(p);
        }
        root.appendChild(c);
        clearTimeout(confT);
        confT = setTimeout(function () { c.remove(); }, big ? 3600 : 2400);
      }

      // ---------- start ----------
      showMenu('pics');
      showPanel({
        title: 'Kolorowanka', medals: true,
        lines: ['Wybierz obrazek. Dotknij pole, żeby je pomalować.', { text: 'Obrazek dnia jest za darmo, inne po ' + PRICE + ' ★ (kupiony zostaje na zawsze). Nowe: szczegółowe obrazki z dużym zoomem!', muted: true }],
        button: 'Zaczynamy', onPlay: function () { panel = null; }
      });
      testEd = { ed: function () { return ed; }, state: state, flyTo: flyTo, findLeft: findLeft, regionAt: regionAt, toPic: toPic, render: render, openEditor: openEditor, showMenu: showMenu, picById: picById,
        svg: function (id, colors) { var p = picById(id); if (colors === 'ref') { colors = ''; items(p); for (var i = 0; i < p.n; i++) colors += p.ref ? codeChar(0, p.ref[i]) : '.'; } return svgHTML(p, colors || blank(p), [], 'aria-hidden="true"', null, []); } };

      return {
        destroy: function () {
          if (!alive) return;
          alive = false;
          if (ed) persist(); else if (saveT) persist();
          clearTimeout(saveT); clearTimeout(confT); clearTimeout(revealT); clearTimeout(wheelT); clearTimeout(miniT);
          cancelAnimationFrame(flyRaf);
          if (ro) ro.disconnect();
          testEd = null;
          closePanel(); closeOverlay();
          root.remove();
          if (DEFS === defs) { DEFS = null; made = {}; }
          ed = null;
        },
        pause: function () { if (ed) persist(); },
        resume: function () {}
      };
    }
  });
})();
