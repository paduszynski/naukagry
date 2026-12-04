/*
 * Trzy ścieżki: a three-lane runner seen from behind. The animal runs on its own and gets faster with time;
 * the child changes the path (tap the left / right side of the screen, swipe sideways, arrows / A D),
 * jumps (swipe up, arrow up / W / space) and ducks into a slide (swipe down, arrow down / S).
 * Stones, stumps, bushes and logs (TALL) block one or two paths (never all three, and the free path is always
 * next to one that was free a moment ago); stones, stumps and logs can also be jumped over. Hurdles and puddles (LOW) are jumped over, branches and flag lines
 * (HIGH) are slid under; now and then one of those runs across all three paths.
 * Every 500 m (ZONE) the land changes: twelve lands (THEMES: meadow, forest, cherry blossoms, beach, autumn park, desert,
 * Alps, winter, ice hills, candy land, volcano islands, night forest) in a new random order every run (R.order, the first
 * land too; after all twelve the same order again), each with its own sky,
 * horizon (hz), ground, path, trees at the sides (drawTree) and a little weather (amb: petals, leaves, snow, sparkles,
 * confetti, fireflies). The beach has the sea along one side (water: the side; boats and buoys on it, palms and
 * umbrellas on the sand). The path bends left or right where the land changes, and once or twice more somewhere inside every
 * land (bendsOf: random side, length and strength, never on the bend between two lands; the bends only change the view).
 * Now and then one path has a ramp up onto a long raised thing (a hay wagon, a toy train car or a wooden bridge, after the
 * land: THEMES[].plat) with a line of coins on top (addPlat). Running up the ramp lifts the runner on top (R.fl, the floor
 * under it, follows the ramp); there it is above everything on the ground. Changing path up there drops it safely to the
 * ground; changing into that path along its side bumps like a tall obstacle (unless the jump is high enough to hop on).
 * Next to it one path always stays open (only something to jump over now and then).
 * Coins lie along the safe way; a magnet pulls coins from all paths for a few seconds, a heart gives one back.
 * Three hearts; a bump takes one and slows the run for a moment. 50 ★ per run, nothing is paid back.
 * Coins are only the game's own money (never stars): they stay in the save and buy other runners (SKINS).
 * Runners are the Zwierzątko pets drawn from behind with that game's look (NG.petArt.spec: colours, ear and tail type,
 * markings; LOOK is a copy for when Zwierzątko is missing); the turtle is this game's own.
 * Save (naukagry.sciezki): best (metres), coins (bank), skin, own { '<skin id>': true }, runs.
 * Stats: coins (add), dist (metres, add), best (metres, max).
 * World: s = metres along the path, the hero is at R.dist; lanes are -1, 0, 1. Drawing units: 60 = one lane width.
 * Debug: with window.NG_DEBUG = {} before loading, NG_DEBUG.sciezki has start, step, move, jump, slide, god, speed,
 * goto(metres), ramp(metres ahead), bends(land), curve().
 */
(function () {
  'use strict';
  if (!window.NG) return;

  var INK = '#1d2f6f', GOLD = '#e3a008', PURPLE = '#7a4fc4', RED = '#cf412d';
  var FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var PRICE = 50, TAU = Math.PI * 2;
  var CAM = 7, FAR = 78, HEARTS = 3, SWITCH = 0.11, ZONE = 500;
  var JUMP_V = 330, GRAV = 1100, SLIDE_T = 0.62;   // heights in drawing units (60 = one lane)
  var PLAT_H = 56, PW = 0.46, PWR = 0.36;   // a raised thing on one path: its height, half width and the ramp's (in lanes)

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function wrap(v, m) { return ((v % m) + m) % m; }
  var V_MAX = 129 / 3.6;   // the speed limit: 129 km/h
  function speedAt(t) { return 8 + (V_MAX - 8) * (1 - Math.exp(-t / 170)); }
  function gapTime(t) { return Math.max(0.62, 1.3 - t * 0.004); }

  function outline(g, w) { g.lineWidth = w || 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ball(g, x, y, r, fill, lw) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 2); }
  function ell(g, x, y, rx, ry, fill, lw, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 2); }
  function line(g, pts, w, col) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.lineWidth = w || 2; g.strokeStyle = col || INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  function tri(g, pts, fill, lw) { g.beginPath(); g.moveTo(pts[0], pts[1]); g.lineTo(pts[2], pts[3]); g.lineTo(pts[4], pts[5]); g.closePath(); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 2); }
  function box(g, x, y, w, h, fill, lw) { g.beginPath(); g.rect(x, y, w, h); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 2); }
  function heart(g, x, y, r, fill) {
    g.beginPath(); g.moveTo(x, y + r * 0.9);
    g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.5);
    g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    g.closePath(); g.fillStyle = fill; g.fill(); outline(g, Math.max(1.2, r * 0.2));
  }
  var shades = {};
  function shade(hex, f) {
    var k = hex + f; if (shades[k]) return shades[k];
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)); }
    return (shades[k] = 'rgb(' + c(r) + ',' + c(gg) + ',' + c(b) + ')');
  }
  // a soft rounded lobe of fur between two points on an outline (as in Zwierzątko)
  function tuft(g, ax, ay, bx, by, k) {
    var dx = bx - ax, dy = by - ay, nx = -dy * k, ny = dx * k;
    g.moveTo(ax, ay); g.bezierCurveTo(ax + nx * 1.2 + dx * 0.1, ay + ny * 1.2 + dy * 0.1, bx + nx * 1.1 + dx * 0.1, by + ny * 1.1 + dy * 0.1, bx, by);
  }

  // ---------- runners, seen from behind; feet at (0,0), about 50 wide ----------
  // sp: the Zwierzątko species; b: [body half width, body half height, legs showing under the body, head radius]
  var SKINS = [
    { id: 'fenek', name: 'Fenek', price: 0, sp: 'fenek', b: [15, 14.5, 6, 12] },
    { id: 'krolik', name: 'Królik', price: 100, sp: 'krolik', b: [17, 16.5, 1, 12.5] },
    { id: 'jezyk', name: 'Jeżyk', price: 250, sp: 'jez' },
    { id: 'wiewiorka', name: 'Wiewiórka', price: 500, sp: 'wiew', b: [15, 15, 3, 11.5] },
    { id: 'zolw', name: 'Żółw', price: 1000 },
    { id: 'lis', name: 'Lis', price: 1500, sp: 'lis', b: [16, 14.5, 8, 12.5] },
    { id: 'chomik', name: 'Chomik', price: 2000, sp: 'chomik', b: [19, 17.5, 1, 14] },
    { id: 'swinka', name: 'Świnka', price: 2500, sp: 'swinka', b: [20.5, 15, 1, 13.5] },
    { id: 'borsuk', name: 'Borsuk', price: 3000, sp: 'borsuk', b: [21, 15, 3, 12.5] },
    { id: 'kotr', name: 'Kot rudy', price: 3500, sp: 'kotr', b: [14, 14, 9, 11.5] },
    { id: 'kotp', name: 'Kotka piaskowa', price: 4000, sp: 'kotp', b: [14.5, 14, 9, 12] },
    { id: 'kotsz', name: 'Kot szary', price: 5000, sp: 'kotsz', b: [16.5, 15, 6, 12.5] }
  ];
  var SB = {}; SKINS.forEach(function (s) { SB[s.id] = s; });
  // a copy of Zwierzątko's looks (SP in zwierzak.js), used only when NG.petArt is missing
  var LOOK = {
    fenek: { col: '#f2d29b', head: '#f2d29b', leg: '#dcb274', pad: '#f3c9b4', hr: 10.5, hw: 1,
      ear: { t: 'point', w: 15.5, h: 23, bulge: 0.62, root: 4, col: '#f2d29b', inner: '#ffc4b0' },
      tail: { r: 7, shape: 'brush', col: '#f2d29b', tip: '#4a3020', tipFrom: 0.8 } },
    lis: { col: '#ea7a32', head: '#ea7a32', leg: '#ea7a32', sock: '#33263f', pad: '#8d7f9c', legW: 4, hr: 11.5, hw: 1,
      ear: { t: 'point', w: 10.5, h: 14, bulge: 0.3, col: '#ea7a32', inner: '#fff1e0', tip: '#33263f' },
      tail: { r: 9.5, shape: 'brush', col: '#ea7a32', tip: '#fff7ec', tipFrom: 0.78 } },
    wiew: { col: '#cf5a22', head: '#cf5a22', leg: '#b84a1a', pad: '#ffc9a8', legW: 5, hr: 10.5, hw: 1,
      ear: { t: 'tuft', w: 8, h: 9.5, col: '#cf5a22', inner: '#ffc9a8' }, tail: { r: 10.5, shape: 'bushy', col: '#dc6a2c' } },
    borsuk: { col: '#9da3ae', head: '#f6f6f0', leg: '#2d2d39', pad: '#8a8a98', legW: 6.5, hr: 11.5, hw: 1.05,
      ear: { t: 'round', w: 7.5, h: 6.5, col: '#2d2d39', inner: '#f6f6f0' }, tail: { r: 4.5, col: '#9da3ae' }, mark: 'badger' },
    chomik: { col: '#f0b65a', head: '#f0b65a', leg: '#ffb4a8', pad: '#e97f86', belly: '#fff7ea', bigBelly: true, legW: 5, hr: 13, hw: 1,
      ear: { t: 'round', w: 8, h: 7, col: '#f0b65a', inner: '#ffc0b8' }, chub: { r: 7.5, col: '#fff4e2' } },
    swinka: { col: '#fffaf2', head: '#fffaf2', leg: '#f2c6b8', pad: '#dc958a', legW: 5.5, hr: 13, hw: 1.15,
      ear: { t: 'flap', w: 10, h: 9.5, col: '#e8a88e', inner: '#f6c2b0' }, mark: 'guinea', p1: '#b9682f', p2: '#3a2a24' },
    krolik: { col: '#a8927e', head: '#a8927e', leg: '#a8927e', pad: '#f6bcc4', belly: '#f5eee4', hind: true, legW: 5, hr: 11, hw: 1,
      ear: { t: 'petal', w: 7.5, h: 24, col: '#a8927e', inner: '#f6bcc4' }, puff: { r: 6.5, col: '#ffffff' } },
    kotsz: { col: '#bcc0c9', head: '#bcc0c9', leg: '#bcc0c9', pad: '#f6bcc4', belly: '#e6e8ee', fluffy: true, legW: 5, hr: 11.5, hw: 1,
      ear: { t: 'point', w: 9.5, h: 11, col: '#bcc0c9', inner: '#f6bcc4' },
      tail: { r: 6.6, shape: 'plume', col: '#bcc0c9', stripe: '#6b6f7b' }, mark: 'stripe', dark: '#6b6f7b' },
    kotr: { col: '#f39a3a', head: '#f39a3a', leg: '#f39a3a', pad: '#f6bcc4', belly: '#ffc98a', legW: 4.3, hr: 10.5, hw: 1,
      ear: { t: 'point', w: 9, h: 11, col: '#f39a3a', inner: '#f6bcc4' },
      tail: { r: 3.5, shape: 'thin', col: '#f39a3a', rings: '#c25e17' }, mark: 'tabby', dark: '#c25e17' },
    kotp: { col: '#e9bf86', head: '#e9bf86', leg: '#e9bf86', pad: '#f6bcc4', belly: '#fbe9cc', legW: 4.4, hr: 10.8, hw: 1,
      ear: { t: 'point', w: 9.5, h: 11.5, col: '#e9bf86', inner: '#f6bcc4' },
      tail: { r: 4.6, shape: 'thin', col: '#e9bf86', rings: '#d39a5a' }, mark: 'tabby', dark: '#d6a062' }
  };
  function look(sp) {
    var A = NG.petArt, s = null;
    try { s = A && A.spec ? A.spec(sp) : null; } catch (e) { s = null; }
    return s && s.col && s.ear ? s : LOOK[sp] || LOOK.fenek;
  }
  // the hedgehog's colours in Zwierzątko (its own drawing there, not in SP)
  var HOG = { spine: '#8a5a33', dark: '#6b4325', ear: '#e4b98a', foot: '#5a3a22' };

  function earShape(g, e) {
    if (e.t === 'round') { g.moveTo(e.w / 2, -e.h * 0.45); g.arc(0, -e.h * 0.45, e.w / 2, 0, TAU); }
    else if (e.t === 'petal') { g.moveTo(e.w / 2, -e.h * 0.5); g.ellipse(0, -e.h * 0.5, e.w / 2, e.h / 2, 0, 0, TAU); }
    else if (e.t === 'flap') {
      var m = e.mir ? -1 : 1, w = e.w, h = e.h;
      g.moveTo(m * w * 0.4, 0); g.bezierCurveTo(m * w * 0.62, -h * 0.45, m * w * 0.38, -h, -m * w * 0.08, -h);
      g.bezierCurveTo(-m * w * 0.62, -h, -m * w * 0.8, -h * 0.42, -m * w * 0.52, -h * 0.08); g.quadraticCurveTo(-m * w * 0.3, h * 0.12, m * w * 0.4, 0); g.closePath();
    } else {
      var b = e.bulge == null ? 0.3 : e.bulge, d = e.root == null ? 3 : e.root;
      g.moveTo(-e.w / 2, d);
      g.bezierCurveTo(-e.w * (0.5 + b * 0.4), -e.h * 0.35, -e.w * b * 0.55, -e.h * 0.88, 0, -e.h);
      g.bezierCurveTo(e.w * b * 0.55, -e.h * 0.88, e.w * (0.5 + b * 0.4), -e.h * 0.35, e.w / 2, d);
      g.closePath();
    }
  }
  // an ear seen from behind: the furry back of it (and the dark tip, if any), in the places of Zwierzątko's front view
  function backEar(P) {
    var e = P.ear, r = P.hr || 11, o = {}; for (var k in e) o[k] = e[k];
    if (e.t === 'round') { o.x = r * 0.66; o.y = -r * 0.6; o.ang = 0.5; }
    else if (e.t === 'flap') { o.x = r * (P.hw || 1) * 0.65; o.y = -r * 0.7; o.ang = 1.1; o.h = e.h * 1.15; o.mir = true; }
    else if (e.t === 'petal') { o.x = r * 0.3; o.y = -r * 0.72; o.ang = 0.22; }
    else { o.x = r * 0.5; o.y = -r * 0.6; o.ang = e.w > 13 ? 0.55 : 0.32; }
    return o;
  }
  function drawEar(g, e, rot) {
    g.save(); g.translate(e.x, e.y); g.rotate(e.ang + rot);
    g.beginPath(); earShape(g, e); g.fillStyle = e.col; g.fill();
    if (e.tip) { g.save(); g.clip(); g.fillStyle = e.tip; g.fillRect(-e.w, -e.h * 1.2, e.w * 2, e.h * 0.55); g.restore(); }
    g.beginPath(); earShape(g, e); outline(g, e.lw || 2);
    if (e.t === 'tuft') {
      g.beginPath(); g.moveTo(-1.8, -e.h + 2.5); g.quadraticCurveTo(-2.6, -e.h - 2, -0.6, -e.h - 4.2); g.quadraticCurveTo(0.2, -e.h - 1.5, 1.8, -e.h - 3.2); g.quadraticCurveTo(1.6, -e.h, 1.6, -e.h + 2.5); g.closePath();
      g.fillStyle = shade(e.col, 0.82); g.fill(); outline(g, 1.4);
    }
    g.restore();
  }
  // tail thickness along its length (0 = at the body, 1 = the tip), as in Zwierzątko
  function tailR(shape, t) {
    if (shape === 'brush') return t < 0.62 ? 0.34 + 0.66 * Math.sin(t / 0.62 * Math.PI / 2) : 0.3 + 0.7 * Math.cos((t - 0.62) / 0.38 * Math.PI / 2);
    if (shape === 'plume') return t < 0.7 ? 0.45 + 0.55 * Math.sin(t / 0.7 * Math.PI / 2) : 0.62 + 0.38 * Math.cos((t - 0.7) / 0.3 * Math.PI / 2);
    if (shape === 'thin') return 1 - 0.18 * t;
    if (shape === 'bushy') return t < 0.6 ? 0.42 + 0.58 * Math.sin(t / 0.6 * Math.PI / 2) : 0.7 + 0.3 * Math.cos((t - 0.6) / 0.4 * Math.PI / 2);
    var r = 0.4 + 0.6 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2);
    return t > 0.88 ? r * (1 - (t - 0.88) * 2) : r;
  }
  // the tail seen from behind: its spine (bezier from the base), per kind of tail
  var TAILB = { brush: [[8, 3], [20, 1], [21, -17]], bushy: [[-18, -4], [-26, -40], [-8, -54]], plume: [[9, -3], [19, -22], [11, -38]], thin: [[11, -1], [21, -24], [12, -40]], stub: [[0, -3], [1, -6], [0, -9]] };
  function drawTail(g, T) {
    var C = TAILB[T.shape] || TAILB.stub, k = T.shape === 'brush' ? T.r / 8.5 : 1, n = 13, pts = [], i;
    for (i = 0; i < n; i++) {
      var t = i / (n - 1), u = 1 - t;
      pts.push({ x: (3 * u * u * t * C[0][0] + 3 * u * t * t * C[1][0] + t * t * t * C[2][0]) * k, y: (3 * u * u * t * C[0][1] + 3 * u * t * t * C[1][1] + t * t * t * C[2][1]) * k,
        r: T.r * tailR(T.shape, t), tip: T.tip && t >= (T.tipFrom || 0.8) });
    }
    function path() {
      var L = [], Rt = [], j;
      for (j = 0; j < n; j++) {
        var a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, p = pts[j];
        L.push([p.x - dy / d * p.r, p.y + dx / d * p.r]); Rt.push([p.x + dy / d * p.r, p.y - dx / d * p.r]);
      }
      var e = pts[n - 1], q = pts[n - 2], ex = e.x - q.x, ey = e.y - q.y, ed = Math.hypot(ex, ey) || 1, tk = T.shape === 'brush' ? 1.5 : 1.05;
      var poly = L.concat([[e.x + ex / ed * e.r * tk, e.y + ey / ed * e.r * tk]], Rt.reverse()), m = poly.length;
      g.moveTo((poly[0][0] + poly[1][0]) / 2, (poly[0][1] + poly[1][1]) / 2);
      for (j = 1; j <= m; j++) { var c = poly[j % m], nx = poly[(j + 1) % m]; g.quadraticCurveTo(c[0], c[1], (c[0] + nx[0]) / 2, (c[1] + nx[1]) / 2); }
      g.closePath();
    }
    g.beginPath(); path();
    g.lineWidth = 4.2; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = T.col; g.fill();
    g.save(); g.clip();
    if (T.tip) { g.beginPath(); pts.forEach(function (p) { if (p.tip) { g.moveTo(p.x + p.r * 1.3, p.y); g.arc(p.x, p.y, p.r * 1.3, 0, TAU); } }); g.fillStyle = T.tip; g.fill(); }
    if (T.stripe || T.rings) {
      g.beginPath();
      if (T.stripe) { pts.forEach(function (p, j) { if (j) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); g.lineWidth = T.r * 0.5; g.strokeStyle = T.stripe; }
      else {
        for (i = 2; i < n - 1; i += 2) { var a = pts[i - 1], b = pts[i + 1], nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1; g.moveTo(pts[i].x + nx / nl * pts[i].r * 1.2, pts[i].y + ny / nl * pts[i].r * 1.2); g.lineTo(pts[i].x - nx / nl * pts[i].r * 1.2, pts[i].y - ny / nl * pts[i].r * 1.2); }
        g.lineWidth = T.r * 0.5; g.strokeStyle = T.rings;
      }
      g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    }
    g.restore();
    if (T.shape && T.shape !== 'thin') {
      g.beginPath();
      for (i = 2; i < n - 2; i += 3) { var p = pts[i], n2 = pts[i + 1], ux = n2.x - p.x, uy = n2.y - p.y, ul = Math.hypot(ux, uy) || 1; g.moveTo(p.x - ux / ul * p.r * 0.3, p.y - uy / ul * p.r * 0.3); g.lineTo(p.x + ux / ul * p.r * 0.3, p.y + uy / ul * p.r * 0.3); }
      g.strokeStyle = 'rgba(29,47,111,.22)'; g.lineWidth = 1.2; g.lineCap = 'round'; g.stroke();
    }
  }
  function drawPuff(g, x, y, r, col) {
    g.beginPath();
    for (var i = 0; i <= 18; i++) { var a = i / 18 * TAU, q = r * (i % 2 ? 0.88 : 1.08); if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + q, y); }
    g.closePath(); g.fillStyle = col; g.fill(); outline(g, 2);
  }
  function drawRunner(g, sk, t, run) {
    var sw = run ? Math.sin(t * 15) : 0, bob = run ? Math.abs(sw) * 3 : 0;
    if (sk.id === 'zolw') { drawTurtle(g, sw, bob); return; }
    if (sk.sp === 'jez') { drawHogBack(g, sw, bob); return; }
    var P = look(sk.sp), B = sk.b || [15, 15, 5, 12], rx = B[0], ry = B[1], lg = B[2], hr = B[3];
    var by = -(lg + ry + 3), hy = by - ry * 0.78 - hr * 0.42, k = hr / (P.hr || 11), hrx = hr * (P.hw || 1) * 1.04, hry = hr * 0.97;
    var big = P.hind ? 1.4 : 1, foot = P.sock || P.leg, i;
    // legs and feet; the lifted foot shows its pad
    [-1, 1].forEach(function (s) {
      var up = Math.max(0, s * sw) * 5, fx = s * rx * 0.5, fy = -3.5 - up, top = [s * rx * 0.42, by + ry * 0.5];
      if (lg > 1) {
        var lw = (P.legW || 4.5) * 1.3;
        line(g, [top[0], top[1], fx, fy], lw + 3.6, INK); line(g, [top[0], top[1], fx, fy], lw, P.leg);
        if (P.sock) line(g, [(top[0] + fx) / 2, (top[1] + fy) / 2, fx, fy], lw, P.sock);
      }
      ell(g, fx, fy, 6.2 * big, 4.3 * big, foot, 1.8);
      if (up > 1.5) ell(g, fx, fy + 0.6, 3.4 * big, 2.2 * big, P.pad || shade(foot, 1.2), 0);
    });
    g.translate(0, -bob);
    // ears (their roots hide under the head)
    if (P.ear) {
      var eo = backEar(P), er = sw * (P.ear.t === 'petal' ? 0.09 : 0.03);
      g.save(); g.translate(0, hy); g.scale(k, k);
      [-1, 1].forEach(function (s) { g.save(); g.scale(s, 1); drawEar(g, eo, s * er); g.restore(); });
      g.restore();
    }
    function bodyPath() {
      g.moveTo(rx, by); g.ellipse(0, by, rx, ry, 0, 0, TAU);
      if (P.fluffy) for (var j = 0; j < 3; j++) { var a0 = Math.PI * (0.18 + j * 0.22), a1 = a0 + Math.PI * 0.22; tuft(g, Math.cos(a0) * rx * 0.97, by + Math.sin(a0) * ry * 0.97, Math.cos(a1) * rx * 0.97, by + Math.sin(a1) * ry * 0.97, -0.22); }
    }
    function headPath() {
      g.moveTo(hrx, hy); g.ellipse(0, hy, hrx, hry, 0, 0, TAU);
      if (P.chub) [-1, 1].forEach(function (s) { var cr = P.chub.r * k * 0.8; g.moveTo(s * hrx * 0.66 + cr, hy + hry * 0.4); g.arc(s * hrx * 0.66, hy + hry * 0.4, cr, 0, TAU); });
      if (P.fluffy) [-1, 1].forEach(function (s) { for (var j = 0; j < 2; j++) { var a = 0.15 + j * 0.5, b = a + 0.5; tuft(g, s * Math.cos(a) * hrx * 0.97, hy + Math.sin(a) * hry * 0.97, s * Math.cos(b) * hrx * 0.97, hy + Math.sin(b) * hry * 0.97, -0.24 * s); } });
    }
    // one thick ink silhouette, then the fills (the Zwierzątko look)
    g.beginPath(); bodyPath(); headPath();
    g.lineWidth = 4.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); bodyPath(); g.fillStyle = P.col; g.fill();
    g.save(); g.beginPath(); g.ellipse(0, by, rx, ry, 0, 0, TAU); g.clip();
    if (P.bigBelly && P.belly) ell(g, 0, by + ry * 0.88, rx * 0.88, ry * 0.42, P.belly, 0);
    if (P.mark === 'badger') ell(g, 0, by - ry * 0.55, rx * 0.8, ry * 0.62, shade(P.col, 0.85), 0);
    if (P.mark === 'guinea') { ell(g, -rx * 0.55, by + ry * 0.15, rx * 0.6, ry * 0.95, P.p2, 0); ell(g, rx * 0.45, by - ry * 0.7, rx * 0.5, ry * 0.5, P.p1, 0); }
    if (P.mark === 'stripe') line(g, [0, by - ry * 1.1, 0, by + ry * 0.55], ry * 0.42, P.dark);
    if (P.mark === 'tabby') {
      g.beginPath();
      [-0.66, -0.24, 0.18].forEach(function (f) { var y = by + ry * f; [-1, 1].forEach(function (s) { g.moveTo(s * rx * 0.1, y); g.quadraticCurveTo(s * rx * 0.55, y - ry * 0.06, s * rx * 0.95, y + ry * 0.3); }); });
      g.strokeStyle = P.dark; g.lineWidth = Math.max(1.6, ry * 0.17); g.lineCap = 'round'; g.stroke();
    }
    if (P.hind) { g.beginPath(); [-1, 1].forEach(function (s) { g.moveTo(s * rx * 0.1, by + ry * 0.55); g.quadraticCurveTo(s * rx * 0.5, by - ry * 0.25, s * rx * 0.92, by + ry * 0.2); }); g.strokeStyle = 'rgba(29,47,111,.4)'; g.lineWidth = 1.6; g.stroke(); }
    g.restore();
    if (P.fluffy) { g.beginPath(); for (i = 0; i < 3; i++) { var a0 = Math.PI * (0.18 + i * 0.22), a1 = a0 + Math.PI * 0.22; tuft(g, Math.cos(a0) * rx * 0.97, by + Math.sin(a0) * ry * 0.97, Math.cos(a1) * rx * 0.97, by + Math.sin(a1) * ry * 0.97, -0.22); } g.fillStyle = P.col; g.fill(); }
    g.beginPath(); headPath(); g.fillStyle = P.head || P.col; g.fill();
    g.save(); g.beginPath(); g.ellipse(0, hy, hrx, hry, 0, 0, TAU); g.clip();
    var r = hr;
    if (P.mark === 'badger') {
      g.beginPath();
      [-1, 1].forEach(function (s) { g.moveTo(s * r * 0.14, hy + r * 0.3); g.quadraticCurveTo(s * r * 0.2, hy - r * 0.5, s * r * 0.32, hy - r * 1.1); g.lineTo(s * r * 0.92, hy - r * 1.1); g.quadraticCurveTo(s * r * 0.85, hy - r * 0.1, s * r * 0.4, hy + r * 0.38); g.closePath(); });
      g.fillStyle = '#2d2d39'; g.fill();
    }
    if (P.mark === 'guinea') ball(g, r * 0.5, hy - r * 0.3, r * 0.82, P.p1, 0);
    if (P.mark === 'stripe') line(g, [0, hy - r * 1.1, 0, hy + r], r * 0.5, P.dark);
    if (P.mark === 'tabby') {
      g.beginPath();
      [-0.28, 0, 0.28].forEach(function (f) { g.moveTo(f * r, hy - r * 0.98); g.lineTo(f * r * 0.75, hy - r * 0.5); });
      [-1, 1].forEach(function (s) { g.moveTo(s * r * 1.05, hy + r * 0.02); g.lineTo(s * r * 0.72, hy + r * 0.1); g.moveTo(s * r * 1.0, hy + r * 0.32); g.lineTo(s * r * 0.74, hy + r * 0.32); });
      g.strokeStyle = P.dark; g.lineWidth = r * 0.13; g.lineCap = 'round'; g.stroke();
    }
    g.restore();
    if (P.chub) [-1, 1].forEach(function (s) { g.beginPath(); g.arc(s * hrx * 0.66, hy + hry * 0.4, P.chub.r * k * 0.8, s > 0 ? -0.6 : Math.PI - 0.9, s > 0 ? 0.9 : Math.PI + 0.6); g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineWidth = 1.3; g.stroke(); });
    // tail in front of the back
    if (P.puff) drawPuff(g, 0, by + ry * 0.45, P.puff.r * 1.1, P.puff.col);
    else if (P.tail && !P.tail.shape) ell(g, 0, by + ry * 0.62, P.tail.r * 0.95, P.tail.r * 1.15, P.tail.col, 2);
    else if (P.tail) { g.save(); g.translate(0, by + ry * 0.5); g.rotate(sw * (P.tail.shape === 'bushy' ? 0.1 : 0.25)); drawTail(g, P.tail); g.restore(); }
  }
  // the hedgehog from behind: a dome of spines, two little ears on top
  function drawHogBack(g, sw, bob) {
    [-1, 1].forEach(function (s) { ell(g, s * 9, -3.5 - Math.max(0, s * sw) * 5, 6.2, 4.2, HOG.foot, 1.8); });
    g.translate(0, -bob);
    ball(g, -15, -41, 4.8, HOG.ear, 1.8); ball(g, 15, -41, 4.8, HOG.ear, 1.8);
    var cy = -22, N = 15, i;
    g.beginPath();
    for (i = 0; i <= N * 2; i++) { var a = Math.PI * (0.9 + 1.2 * i / (N * 2)), r = i % 2 ? 18 : 26; g.lineTo(Math.cos(a) * r * 1.02, cy + Math.sin(a) * r); }
    g.lineTo(19, -6); g.quadraticCurveTo(0, 0, -19, -6); g.closePath();
    g.lineWidth = 4.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = HOG.spine; g.fill();
    g.beginPath();
    for (i = 0; i < 11; i++) { var b = Math.PI * (1.0 + 1.0 * i / 10); g.moveTo(Math.cos(b) * 7, cy + 2 + Math.sin(b) * 6); g.lineTo(Math.cos(b + 0.06) * 17, cy + Math.sin(b + 0.06) * 16); }
    g.strokeStyle = HOG.dark; g.lineWidth = 1.6; g.lineCap = 'round'; g.stroke();
  }
  // the turtle (no Zwierzątko species): the same thick-ink style
  function drawTurtle(g, sw, bob) {
    var skin = '#9bd486', shell = '#4fa565', plate = '#7cc48a', rim = '#2f7a4a';
    [-1, 1].forEach(function (s) { ell(g, s * 13, -5 - Math.max(0, s * sw) * 5, 7, 5, skin, 1.8); });
    g.translate(0, -bob);
    ell(g, -22, -16, 6, 4.5, skin, 1.8, 0.4); ell(g, 22, -16, 6, 4.5, skin, 1.8, -0.4);
    ball(g, 0, -42, 8.5, skin, 2);
    tri(g, [-3, -5, 3, -5, sw * 3, 2], skin, 1.6);
    g.beginPath(); g.ellipse(0, -21, 23, 19, 0, 0, TAU); g.lineWidth = 4.4; g.strokeStyle = INK; g.stroke(); g.fillStyle = shell; g.fill();
    g.save(); g.clip();
    g.beginPath(); g.ellipse(0, -21, 23, 19, 0, 0, TAU); g.lineWidth = 7; g.strokeStyle = rim; g.stroke();
    ell(g, 0, -27, 8, 7, plate, 1.4); ell(g, -13, -19, 6.5, 7, plate, 1.4); ell(g, 13, -19, 6.5, 7, plate, 1.4); ell(g, -6, -10, 5.5, 4.5, plate, 1.4); ell(g, 6, -10, 5.5, 4.5, plate, 1.4);
    g.restore();
    ell(g, -8, -33, 5, 2.2, 'rgba(255,255,255,.35)', 0, -0.4);
  }

  // ---------- things on the path; base at (0,0) ----------
  var OBST = {
    stone: function (g) {
      g.beginPath(); g.moveTo(-24, 0); g.quadraticCurveTo(-27, -22, -10, -29); g.quadraticCurveTo(10, -36, 21, -20); g.quadraticCurveTo(29, -8, 24, 0); g.closePath();
      g.fillStyle = '#aab2c0'; g.fill(); outline(g, 2.2);
      line(g, [-12, -20, -3, -25], 2.4, '#d3d9e3'); line(g, [6, -9, 14, -6], 2, '#8a93a3');
    },
    stump: function (g) {
      g.fillStyle = '#8a5a33'; g.fillRect(-19, -26, 38, 26); line(g, [-19, -26, -19, 0, 19, 0, 19, -26], 2.2);
      line(g, [-19, 0, -27, 3], 2.2); line(g, [19, 0, 27, 3], 2.2);
      ell(g, 0, -26, 19, 8, '#e3bd8a', 2.2); ell(g, 0, -26, 10, 4, '#e3bd8a', 1.4); ell(g, 0, -26, 3.5, 1.5, '#8a5a33', 0);
    },
    bush: function (g) {
      ball(g, -14, -12, 13, '#3f8f55', 2.2); ball(g, 14, -12, 13, '#3f8f55', 2.2); ball(g, 0, -22, 15, '#4fa565', 2.2);
      ball(g, -12, -10, 3, RED, 0); ball(g, 8, -24, 3, RED, 0); ball(g, 15, -9, 3, RED, 0); ball(g, -2, -14, 3, RED, 0);
    },
    log: function (g) {
      g.fillStyle = '#9a6a3f'; g.fillRect(-22, -22, 44, 22); line(g, [-22, -22, 22, -22], 2.2); line(g, [-22, 0, 22, 0], 2.2);
      ell(g, 22, -11, 6, 11, '#9a6a3f', 2.2); ell(g, -22, -11, 6, 11, '#e3bd8a', 2.2); ell(g, -22, -11, 2.5, 5, '#e3bd8a', 1.3);
      line(g, [-8, -15, 6, -15], 1.6, '#6f4526'); line(g, [0, -7, 12, -7], 1.6, '#6f4526');
    }
  };
  function posts(g) {
    g.fillStyle = '#8a5a33'; g.fillRect(-29, -74, 5, 74); g.fillRect(24, -74, 5, 74);
    g.lineWidth = 1.8; g.strokeStyle = INK; g.strokeRect(-29, -74, 5, 74); g.strokeRect(24, -74, 5, 74);
  }
  OBST.plotek = function (g) {
    g.fillStyle = '#fff6e2'; g.fillRect(-25, -22, 50, 6); g.fillRect(-25, -11, 50, 6);
    g.lineWidth = 1.8; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeRect(-25, -22, 50, 6); g.strokeRect(-25, -11, 50, 6);
    g.fillStyle = '#e2533f'; g.fillRect(-23, -27, 6, 27); g.fillRect(17, -27, 6, 27); g.strokeRect(-23, -27, 6, 27); g.strokeRect(17, -27, 6, 27);
  };
  OBST.kaluza = function (g) { ell(g, 0, -3, 27, 8, '#7cc4ee', 2); ell(g, -8, -5, 9, 2.5, '#c9e9fb', 0); ell(g, 10, -1, 5, 1.5, '#c9e9fb', 0); };
  OBST.galaz = function (g) {
    posts(g);
    g.beginPath(); g.moveTo(-30, -70); g.lineTo(30, -72); g.lineTo(30, -58); g.lineTo(-30, -56); g.closePath(); g.fillStyle = '#9a6a3f'; g.fill(); outline(g, 2);
    ball(g, -18, -50, 8, '#4fa565', 1.8); ball(g, -4, -47, 9, '#3f8f55', 1.8); ball(g, 10, -50, 8, '#4fa565', 1.8); ball(g, 21, -48, 6.5, '#3f8f55', 1.8);
  };
  OBST.lina = function (g) {
    posts(g);
    line(g, [-26, -68, 26, -68], 2.2);
    ['#e2533f', '#f2b51d', '#3f86d8', '#3fae5f'].forEach(function (c, i) { tri(g, [-24 + i * 12.5, -68, -13 + i * 12.5, -68, -18.5 + i * 12.5, -46], c, 1.6); });
  };
  var TALL = ['stone', 'stump', 'bush', 'log'], LOW = ['plotek', 'kaluza'], HIGH = ['galaz', 'lina'];
  var TYPE = { plotek: 'low', kaluza: 'low', galaz: 'high', lina: 'high', log: 'low', stone: 'low', stump: 'low' };
  var CLEAR = { stone: 24, log: 18, stump: 22 };   // how high the jump must be over it (14 when not listed)
  var TOPH = { stone: 30, stump: 28, bush: 38, log: 24, plotek: 28, kaluza: 3 };   // the full height: dropping from a raised thing above it is safe
  // lands: sky, horizon (hz + hill colours), two shades of the ground and of the path, the path's edge, trees at the sides,
  // a little weather (amb), the raised thing with a ramp (plat: wagon | train | bridge, c / c2 its colours); they repeat after the last
  var THEMES = [
    { name: 'Łąka', sky: ['#8fcdf7', '#e6f6ff'], hz: 'hills', hill: '#a9dc8c', grass: ['#8fd06b', '#86c862'], path: ['#e6c690', '#dfbd84'], edge: '#b8935a', trees: ['round', 'round', 'fir'], plat: { k: 'wagon' } },
    { name: 'Las', sky: ['#9ed3c4', '#eaf7ec'], hz: 'hills', hill: '#5f9f62', grass: ['#6fae6a', '#66a361'], path: ['#b99468', '#b08b5f'], edge: '#7a5a38', trees: ['fir', 'fir', 'fir', 'round'], plat: { k: 'bridge' } },
    { name: 'Japońskie wiśnie', sky: ['#9fd0f4', '#fdeef5'], hz: 'fuji', hill: '#b9c9e6', hill2: '#f3c3d8', grass: ['#b8e09a', '#afd78f'], path: ['#ecdccb', '#e4d3c0'], edge: '#b98f86', trees: ['sakura', 'sakura', 'sakura', 'lantern'], amb: 'petals', plat: { k: 'bridge', c: '#e0574a', c2: '#a8352c' } },
    { name: 'Plaża', sky: ['#6fc3f5', '#dff4ff'], hz: 'sea', hill: '#4fa8e0', grass: ['#f6e3ad', '#f0da9f'], path: ['#c99a63', '#bd8e58'], edge: '#8a5a33', trees: ['palm', 'palm', 'umbrella'], water: -1, sea: ['#59b7ea', '#4fade2'], seaTrees: ['boat', 'buoy', 'buoy'], plat: { k: 'bridge' } },
    { name: 'Jesienny park', sky: ['#f6c690', '#fff2df'], hz: 'hills', hill: '#d9a057', grass: ['#c7b660', '#bead57'], path: ['#cbbcaa', '#c1b29f'], edge: '#8c7862', trees: ['autumn', 'autumn', 'autumn', 'fir'], amb: 'leaves', plat: { k: 'wagon' } },
    { name: 'Pustynia', sky: ['#79c4ef', '#fdf0cf'], hz: 'dunes', hill: '#eab56c', hill2: '#cf8a57', grass: ['#f3d394', '#ecc985'], path: ['#d8a565', '#cf9b5b'], edge: '#a8743e', trees: ['cactus', 'cactus', 'rock'], plat: { k: 'wagon' } },
    { name: 'Alpy', sky: ['#7dbbf0', '#eaf5ff'], hz: 'peaks', hill: '#9db3d4', hill2: '#86c06a', grass: ['#8ccf6a', '#83c562'], path: ['#d8c6a4', '#cfbd9a'], edge: '#9a8462', trees: ['alpfir', 'alpfir', 'alpfir', 'chalet'], plat: { k: 'train', c: '#e2533f', c2: '#4b5d82' } },
    { name: 'Zima', sky: ['#a9c3e3', '#f0f5fc'], hz: 'hills', hill: '#e4ecf7', grass: ['#f7faff', '#e9f0f9'], path: ['#cfd9e8', '#c3cee0'], edge: '#8e9ab0', trees: ['snowfir', 'snowfir', 'snowman'], amb: 'snow', plat: { k: 'train', c: '#3fae5f', c2: '#c9463a' } },
    { name: 'Lodowe wzgórza', sky: ['#8fd3f2', '#effbff'], hz: 'ice', hill: '#c3e8f8', grass: ['#e2f5fc', '#d5eef9'], path: ['#b4daee', '#aad2e8'], edge: '#6aa3c6', trees: ['crystal', 'crystal', 'igloo'], amb: 'sparkle', plat: { k: 'train', c: '#3f86d8', c2: '#e8f4fb' } },
    { name: 'Cukierkowa kraina', sky: ['#ffc2df', '#fff3fa'], hz: 'candy', hill: '#ffb3d3', grass: ['#c4f0d6', '#b7e9cb'], path: ['#ffe2f0', '#ffd6ea'], edge: '#e48bb6', trees: ['lolly', 'lolly', 'cane'], amb: 'confetti', plat: { k: 'train', c: '#ff8fc2', c2: '#7fd8b0' } },
    { name: 'Wulkaniczne wyspy', sky: ['#78c8f2', '#fde6c6'], hz: 'volcano', hill: '#8c7488', hill2: '#5cb56a', sea: '#4fa8e0', grass: ['#71c477', '#68ba6e'], path: ['#8a8b98', '#80818e'], edge: '#555765', trees: ['palm', 'fern', 'fern'], plat: { k: 'bridge' } },
    { name: 'Nocny las', sky: ['#1b275a', '#40508f'], hz: 'forest', hill: '#2a4a63', hill2: '#1a3145', night: true, grass: ['#2f5c4a', '#2a5444'], path: ['#6c6a8e', '#656383'], edge: '#3a3858', trees: ['nightfir', 'nightfir', 'glowshroom'], amb: 'fireflies', plat: { k: 'train', c: '#3f6fb5', c2: '#2b3f66', lit: true } }
  ];
  var PLAT0 = { k: 'wagon' };
  var SHORE = 2.9;   // the beach: where the sand ends and the sea starts, in lanes from the middle
  function drawCoin(g, t) {
    var w = Math.abs(Math.cos(t * 4));
    g.save(); g.scale(0.25 + 0.75 * w, 1);
    ball(g, 0, -22, 10, '#ffd23a', 2); ball(g, 0, -22, 6, '#f2b51d', 0);
    g.restore();
  }
  function drawMagnet(g) {
    g.save(); g.translate(0, -24); g.scale(1.5, 1.5);
    g.beginPath(); g.arc(0, -1, 7, Math.PI, 0); g.lineTo(7, 7); g.lineTo(3, 7); g.lineTo(3, -1); g.arc(0, -1, 3, 0, Math.PI, true); g.lineTo(-3, 7); g.lineTo(-7, 7); g.closePath();
    g.fillStyle = '#e2533f'; g.fill(); outline(g, 1.4);
    g.fillStyle = '#dfe6f2'; g.fillRect(-7, 4, 4, 3); g.fillRect(3, 4, 4, 3);
    g.restore();
  }

  // ---------- trees and other things at the sides; base at (0,0), v in [0,1) picks a variant ----------
  function trunk(g, h, col) { g.fillStyle = col || '#8a5a33'; g.fillRect(-6, -h, 12, h); line(g, [-6, 0, -6, -h], 2); line(g, [6, 0, 6, -h], 2); }
  var AUTUMN = [['#f08a24', '#f6a74a'], ['#d9483b', '#e86a55'], ['#f2c230', '#f7d75e']];
  var TREE = {
    round: function (g) { trunk(g, 40); ball(g, -18, -52, 20, '#4fa565', 2.2); ball(g, 18, -52, 20, '#4fa565', 2.2); ball(g, 0, -72, 24, '#5fb873', 2.2); },
    autumn: function (g, v) { var c = AUTUMN[(v * 3) | 0]; trunk(g, 40); ball(g, -18, -52, 20, c[0], 2.2); ball(g, 18, -52, 20, c[0], 2.2); ball(g, 0, -72, 24, c[1], 2.2); },
    fir: function (g) { trunk(g, 40); tri(g, [-30, -30, 0, -78, 30, -30], '#3f8f55', 2.2); tri(g, [-23, -58, 0, -100, 23, -58], '#4fa565', 2.2); },
    nightfir: function (g) { trunk(g, 40, '#5a3d2a'); tri(g, [-30, -30, 0, -78, 30, -30], '#24584a', 2.2); tri(g, [-23, -58, 0, -100, 23, -58], '#2d6a58', 2.2); },
    snowfir: function (g) { trunk(g, 40); tri(g, [-30, -30, 0, -78, 30, -30], '#6fa58c', 2.2); tri(g, [-23, -58, 0, -100, 23, -58], '#7fb39a', 2.2); tri(g, [-12, -78, 0, -100, 12, -78], '#fff', 0); line(g, [-18, -34, -6, -44, 8, -36, 20, -42], 5, '#fff'); },
    snowman: function (g) { ball(g, 0, -16, 19, '#fff', 2.2); ball(g, 0, -44, 13, '#fff', 2.2); ball(g, -4, -47, 1.6, INK, 0); ball(g, 4, -47, 1.6, INK, 0); tri(g, [0, -44, 0, -40, 10, -41], '#f08a24', 1.4); },
    palm: function (g) {
      trunk(g, 40);
      [[-34, -70], [-22, -92], [22, -92], [34, -70]].forEach(function (q) { g.beginPath(); g.moveTo(0, -44); g.quadraticCurveTo(q[0] * 0.5, q[1] - 8, q[0], q[1] + 14); g.quadraticCurveTo(q[0] * 0.4, q[1] + 10, 0, -44); g.closePath(); g.fillStyle = '#3fae5f'; g.fill(); outline(g, 2); });
      ball(g, -4, -42, 4.5, '#8a5a33', 1.6); ball(g, 5, -41, 4.5, '#8a5a33', 1.6);
    },
    umbrella: function (g, v) {
      var c = [['#e2533f', '#fff'], ['#3f86d8', '#fff'], ['#f2b51d', '#e2533f']][(v * 3) | 0], i;
      line(g, [0, 0, 0, -70], 6, INK); line(g, [0, 0, 0, -70], 3, '#f6f1e4');
      function dome() {
        g.beginPath(); g.moveTo(-40, -56); g.bezierCurveTo(-38, -86, 38, -86, 40, -56);
        for (i = 0; i < 5; i++) g.quadraticCurveTo(40 - i * 16 - 8, -50, 40 - (i + 1) * 16, -56);
        g.closePath();
      }
      dome(); g.fillStyle = c[0]; g.fill();
      g.save(); dome(); g.clip(); g.fillStyle = c[1];
      for (i = -2; i <= 2; i += 2) { g.beginPath(); g.moveTo(0, -80); g.lineTo(i * 16 - 8, -48); g.lineTo(i * 16 + 8, -48); g.closePath(); g.fill(); }
      g.restore(); dome(); outline(g, 2.2);
      ball(g, 0, -80, 3, c[0], 1.4);
      ball(g, 22, -8, 8, '#fff', 1.8); g.save(); g.beginPath(); g.arc(22, -8, 8, 0, TAU); g.clip(); g.fillStyle = '#e2533f'; g.fillRect(14, -11, 16, 3); g.fillStyle = '#3f86d8'; g.fillRect(14, -6, 16, 3); g.restore(); ball(g, 22, -8, 8, 'rgba(0,0,0,0)', 1.8);
    },
    boat: function (g, v) {
      var hull = ['#e2533f', '#3f86d8', '#f2b51d'][(v * 3) | 0];
      line(g, [0, -16, 0, -64], 3, INK);
      tri(g, [3, -62, 3, -20, 30, -22], '#fff', 2); tri(g, [-3, -56, -3, -22, -22, -24], '#fdf3d0', 2);
      g.beginPath(); g.moveTo(-34, -18); g.lineTo(34, -18); g.lineTo(24, 0); g.lineTo(-24, 0); g.closePath(); g.fillStyle = hull; g.fill(); outline(g, 2.2);
      line(g, [-28, -10, 28, -10], 2, '#fff');
      line(g, [-40, 3, -26, 1, -14, 4, 0, 1, 14, 4, 26, 1, 40, 3], 2.4, '#e9f8ff');
    },
    buoy: function (g, v) {
      var c = v < 0.5 ? '#e2533f' : '#f08a24';
      ell(g, 0, -8, 13, 11, c, 2); g.save(); g.beginPath(); g.ellipse(0, -8, 13, 11, 0, 0, TAU); g.clip(); g.fillStyle = '#fff'; g.fillRect(-14, -12, 28, 6); g.restore();
      line(g, [0, -19, 0, -28], 2.5, INK); ball(g, 0, -30, 3, '#ffd23a', 1.4);
      line(g, [-20, 2, -10, 0, 0, 2, 10, 0, 20, 2], 2.2, '#e9f8ff');
    },
    sakura: function (g) {
      [[0, 0, 0, -40, -14, -58], [0, -40, 15, -60]].forEach(function (b) { line(g, b, 10, INK); });
      [[0, 0, 0, -40, -14, -58], [0, -40, 15, -60]].forEach(function (b) { line(g, b, 6.4, '#6b4325'); });
      ball(g, -20, -62, 17, '#f7b6cf', 2.2); ball(g, 20, -64, 18, '#f9c6da', 2.2); ball(g, 0, -80, 21, '#f3a3c3', 2.2); ball(g, -3, -60, 13, '#f9c6da', 2.2);
      [[-24, -66], [-12, -84], [7, -90], [19, -70], [27, -58], [3, -64], [-8, -72]].forEach(function (p) { ball(g, p[0], p[1], 2.6, '#fff', 0); });
    },
    lantern: function (g) {
      box(g, -15, -6, 30, 6, '#a9aebb'); box(g, -5, -32, 10, 26, '#b9bdc8'); box(g, -13, -38, 26, 6, '#a9aebb');
      box(g, -10, -54, 20, 16, '#b9bdc8'); box(g, -5.5, -50, 11, 9, '#ffe28a', 1.4);
      g.beginPath(); g.moveTo(-22, -52); g.quadraticCurveTo(-10, -55, -6, -64); g.lineTo(6, -64); g.quadraticCurveTo(10, -55, 22, -52); g.closePath(); g.fillStyle = '#9aa0ad'; g.fill(); outline(g, 2);
      ball(g, 0, -67, 3.5, '#9aa0ad', 1.8);
    },
    cactus: function (g, v) {
      var parts = [[-8, -30, -20, -30, -20, -50, 9], [8, -42, 19, -42, 19, -60, 9], [0, -2, 0, -70, 15]];
      if (v > 0.6) parts.shift();
      parts.forEach(function (q) { line(g, q.slice(0, -1), q[q.length - 1] + 3.6, INK); });
      parts.forEach(function (q) { line(g, q.slice(0, -1), q[q.length - 1], '#5aa85a'); });
      line(g, [-3, -8, -3, -64], 1.4, '#7cc47a'); line(g, [3, -8, 3, -64], 1.4, '#3f8f4f');
      ball(g, 0, -77, 4.2, '#f27aa6', 1.6); ball(g, 0, -77, 1.6, '#ffe066', 0);
    },
    rock: function (g) {
      g.beginPath(); g.moveTo(-26, 0); g.lineTo(-22, -24); g.lineTo(-8, -34); g.lineTo(12, -30); g.lineTo(24, -16); g.lineTo(27, 0); g.closePath(); g.fillStyle = '#c97c4b'; g.fill(); outline(g, 2.2);
      line(g, [-20, -13, 22, -9], 2, '#a9603a'); line(g, [-12, -25, 14, -21], 2, '#e09a68');
    },
    alpfir: function (g) {
      trunk(g, 28, '#7a4a2a');
      tri(g, [-26, -24, 0, -60, 26, -24], '#2f7a4f', 2.2); tri(g, [-21, -46, 0, -82, 21, -46], '#378a5a', 2.2); tri(g, [-16, -68, 0, -102, 16, -68], '#2f7a4f', 2.2); tri(g, [-10, -88, 0, -116, 10, -88], '#378a5a', 2.2);
    },
    chalet: function (g) {
      box(g, -28, -36, 56, 36, '#b8743f', 2.2); line(g, [-28, -24, 28, -24], 1.4, '#8f5530'); line(g, [-28, -12, 28, -12], 1.4, '#8f5530');
      box(g, -21, -30, 12, 11, '#cfeaff', 1.6); box(g, 9, -30, 12, 11, '#cfeaff', 1.6); box(g, -22, -19, 14, 4, '#e2533f', 1.4); box(g, 8, -19, 14, 4, '#e2533f', 1.4);
      box(g, -5, -20, 10, 20, '#7a4a2a', 1.8);
      g.beginPath(); g.moveTo(-38, -32); g.lineTo(0, -62); g.lineTo(38, -32); g.closePath(); g.fillStyle = '#7a3f2a'; g.fill(); outline(g, 2.2);
      line(g, [-30, -34, 0, -56, 30, -34], 3, '#fff');
    },
    crystal: function (g) {
      function prism(x, h, w, rot, c) {
        g.save(); g.translate(x, 0); g.rotate(rot);
        g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h); g.lineTo(0, -h - w * 1.3); g.lineTo(w, -h); g.lineTo(w, 0); g.closePath(); g.fillStyle = c; g.fill(); outline(g, 2);
        g.beginPath(); g.moveTo(0, -h - w * 1.3); g.lineTo(0, 0); g.lineTo(w, 0); g.lineTo(w, -h); g.closePath(); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
        line(g, [0, -h - w * 1.3, 0, -2], 1.3, 'rgba(29,47,111,.35)');
        g.restore();
      }
      prism(-13, 34, 8, -0.3, '#a9def5'); prism(13, 28, 7, 0.32, '#bfe8f8'); prism(0, 54, 10, 0, '#9ed6f2');
    },
    igloo: function (g) {
      g.beginPath(); g.moveTo(-32, 0); g.arc(0, 0, 32, Math.PI, TAU); g.closePath(); g.fillStyle = '#f3faff'; g.fill(); outline(g, 2.2);
      g.save(); g.clip();
      g.beginPath(); g.moveTo(-40, -11); g.lineTo(40, -11); g.moveTo(-40, -21); g.lineTo(40, -21);
      [-20, 20].forEach(function (x) { g.moveTo(x, 0); g.lineTo(x, -11); }); [-10, 10].forEach(function (x) { g.moveTo(x, -11); g.lineTo(x, -21); }); g.moveTo(0, -21); g.lineTo(0, -32);
      g.strokeStyle = '#a9cde6'; g.lineWidth = 1.6; g.stroke(); g.restore();
      g.beginPath(); g.moveTo(-11, 0); g.arc(0, 0, 11, Math.PI, TAU); g.closePath(); g.fillStyle = '#e3f0fa'; g.fill(); outline(g, 2);
      g.beginPath(); g.moveTo(-7, 0); g.arc(0, 0, 7, Math.PI, TAU); g.closePath(); g.fillStyle = '#3d5a7a'; g.fill();
    },
    lolly: function (g, v) {
      var c = [['#ff8fc2', '#fff'], ['#7fd8b0', '#fff'], ['#ffd23a', '#ff8f6b']][(v * 3) | 0];
      line(g, [0, 0, 0, -50], 7, INK); line(g, [0, 0, 0, -50], 4, '#fff');
      ball(g, 0, -68, 21, c[0], 2.2);
      g.beginPath(); for (var a = 0; a < 3 * TAU; a += 0.2) { var r = 2 + a * 0.95; g.lineTo(Math.cos(a) * r, -68 + Math.sin(a) * r); }
      g.lineWidth = 4; g.strokeStyle = c[1]; g.lineCap = 'round'; g.stroke();
    },
    cane: function (g) {
      function p() { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -58); g.arc(-12, -58, 12, 0, Math.PI, true); g.lineTo(-24, -50); }
      p(); g.lineWidth = 13; g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
      p(); g.lineWidth = 9; g.strokeStyle = '#fff'; g.stroke();
      p(); g.setLineDash([7, 7]); g.lineCap = 'butt'; g.strokeStyle = '#e2533f'; g.stroke(); g.setLineDash([]); g.lineCap = 'round';
    },
    fern: function (g, v) {
      [[-34, -28], [-24, -52], [-6, -64], [12, -62], [28, -48], [36, -26]].forEach(function (q, i) {
        g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(q[0] * 0.2 - 8, q[1] * 0.95, q[0], q[1]); g.quadraticCurveTo(q[0] * 0.75 + 6, q[1] * 0.35, 0, -3); g.closePath();
        g.fillStyle = i % 2 ? '#3fae5f' : '#5cc27a'; g.fill(); outline(g, 2);
      });
      if (v > 0.45) { for (var i = 0; i < 5; i++) { var a = i / 5 * TAU; ball(g, 12 + Math.cos(a) * 5, -36 + Math.sin(a) * 5, 4.4, '#e2533f', 1.4); } ball(g, 12, -36, 2.6, '#ffd23a', 0); }
    },
    glowshroom: function (g, v) {
      var vi = v > 0.5, cap = vi ? '#b79cf2' : '#6fd6e8', gr = g.createRadialGradient(0, -36, 4, 0, -36, 48);
      gr.addColorStop(0, vi ? 'rgba(205,175,255,.55)' : 'rgba(130,235,255,.55)'); gr.addColorStop(1, 'rgba(130,235,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, -36, 48, 0, TAU); g.fill();
      box(g, -6, -30, 12, 30, '#f3ead8');
      g.beginPath(); g.moveTo(-26, -28); g.quadraticCurveTo(-24, -58, 0, -58); g.quadraticCurveTo(24, -58, 26, -28); g.closePath(); g.fillStyle = cap; g.fill(); outline(g, 2.2);
      ball(g, -12, -40, 3.5, '#effcff', 0); ball(g, 6, -48, 4, '#effcff', 0); ball(g, 15, -36, 3, '#effcff', 0);
    }
  };
  function drawTree(g, kind, v) { (TREE[kind] || TREE.round)(g, v || 0); }

  NG.register('sciezki', {
    // the runner seen from behind, for the hub tile (hub-tiles.js); id from SKINS
    _drawRunner: function (g, id, t, run) { drawRunner(g, SB[id] || SB.fenek, t || 0, !!run); },
    meta: {
      name: 'Trzy ścieżki', price: '50 ★ za bieg', bg: '#cfeaff', music: 'play',
      pic: '<path d="M0 34 h120 v38 h-120 z" fill="#8fd06b"/><path d="M52 34 h16 l34 38 h-84 z" fill="#e2c08a" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M57 34 l-11 38 M63 34 l11 38" stroke="#fff6e2" stroke-width="2" stroke-dasharray="5 4"/>' +
        '<circle cx="100" cy="14" r="8" fill="#ffd84a"/>' +
        '<g stroke="#1d2f6f" stroke-width="1.6" stroke-linejoin="round"><circle cx="60" cy="42" r="3" fill="#ffd23a"/><circle cx="60" cy="50" r="4" fill="#ffd23a"/>' +
        '<path d="M26 60 q-2 -12 8 -13 q10 -1 10 13 z" fill="#aab2c0"/>' +
        '<path d="M56 50 l-5 -16 l10 10 z M64 50 l5 -16 l-10 10 z" fill="#f2d29b"/><circle cx="60" cy="52" r="6.5" fill="#f2d29b"/><ellipse cx="60" cy="63" rx="8.5" ry="8" fill="#f2d29b"/>' +
        '<path d="M60 70 q-7 -3 -6 -11 q3 -5 6 -6 q3 1 6 6 q1 8 -6 11 z" fill="#f2d29b"/><path d="M60 53 q-3 2 -3 5 q3 2 6 0 q0 -3 -3 -5 z" fill="#4a3020"/></g>'
    },
    medals: [
      { id: 'm500', stat: 'best', at: 500, tier: 1, text: '500 m' },
      { id: 'm1500', stat: 'best', at: 1500, tier: 2, text: '1500 m' },
      { id: 'm3000', stat: 'best', at: 3000, tier: 3, text: '3000 m' }
    ],
    quests: [
      { id: 'coins', stat: 'coins', n: [60, 120], text: 'Zbierz {n} monet na Trzech ścieżkach' },
      { id: 'dist', stat: 'dist', n: [800, 1500], text: 'Przebiegnij {n} m na Trzech ścieżkach' }
    ],
    stickers: [
      { id: 'c100', emoji: '🪙', name: '100 monet w jednym biegu' },
      { id: 'krolik', emoji: '🐰', name: 'Królik na ścieżce' },
      { id: 'jezyk', emoji: '🦔', name: 'Jeżyk na ścieżce' },
      { id: 'wiewiorka', emoji: '🐿️', name: 'Wiewiórka na ścieżce' },
      { id: 'zolw', emoji: '🐢', name: 'Żółw na ścieżce' },
      { id: 'lis', emoji: '🦊', name: 'Lis na ścieżce' },
      { id: 'chomik', emoji: '🐹', name: 'Chomik na ścieżce' },
      { id: 'swinka', emoji: '🥕', name: 'Świnka na ścieżce' },
      { id: 'borsuk', emoji: '🦡', name: 'Borsuk na ścieżce' },
      { id: 'kotr', emoji: '🐱', name: 'Kot rudy na ścieżce' },
      { id: 'kotp', emoji: '🌪️', name: 'Kotka piaskowa na ścieżce' },
      { id: 'kotsz', emoji: '🐈', name: 'Kot szary na ścieżce' }
    ],

    mount: function (el, ctx) {
      var save = ctx.load({ best: 0, coins: 0, skin: 'fenek', own: { fenek: true }, runs: 0 });
      if (!save.own || typeof save.own !== 'object') save.own = {};
      save.own.fenek = true;
      if (!SB[save.skin] || !save.own[save.skin]) save.skin = 'fenek';
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      var css = document.createElement('style');
      css.textContent = [
        '.ts-ov{z-index:15;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(29,47,111,.32);overflow:auto}',
        '.ts-card{background:#fff;border:3px solid ' + INK + ';border-radius:22px;padding:16px 16px 18px;width:100%;max-width:680px;max-height:100%;overflow:auto;text-align:center;display:flex;flex-direction:column;gap:10px;box-shadow:0 6px 0 ' + INK + '}',
        '.ts-card h2{margin:0;font-weight:400;font-size:2rem;line-height:1}',
        '.ts-card p{margin:0;font-size:1.1rem}',
        '.ts-card .mut{color:#5a6690;font-size:1rem}',
        '.ts-skins{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}',
        '@media (max-width:620px){.ts-skins{grid-template-columns:repeat(4,1fr);gap:6px}}',
        '.ts-skin{border:2.5px solid ' + INK + ';border-radius:16px;background:#f6f9ff;padding:6px 3px;display:flex;flex-direction:column;align-items:center;gap:2px;line-height:1.05;min-width:0}',
        '.ts-skin canvas{width:100%;max-width:96px;height:auto}',
        '.ts-skin b{font-weight:400;font-size:1.05rem}',
        '.ts-skin small{font-size:.88rem;color:#5a6690}',
        '.ts-skin.sel{background:#ffe9a8;box-shadow:0 3px 0 ' + INK + '}',
        '.ts-skin.lock{background:#eef1f7}.ts-skin.lock canvas{opacity:.55}',
        '.ts-skin.can small{color:' + GOLD + '}',
        '.ts-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}'
      ].join('\n');
      el.appendChild(css);

      var cv = document.createElement('canvas');
      el.appendChild(cv);
      var g = cv.getContext('2d');
      var Wd = 1, Hd = 1, DPR = 1, S = 1, LW = 400, LH = 700, HOR = 250, BASE = 600, LANE = 100, U = 1;
      var NEARZ = -CAM * 0.4;   // the nearest depth that is still drawn
      function resize() {
        var r = el.getBoundingClientRect();
        Wd = Math.max(1, r.width); Hd = Math.max(1, r.height);
        DPR = Math.min(3, window.devicePixelRatio || 1);
        cv.width = Math.round(Wd * DPR); cv.height = Math.round(Hd * DPR);
        S = clamp(Math.min(Wd / 400, Hd / 620), 0.6, 4);
        LW = Wd / S; LH = Hd / S;
        HOR = LH * 0.34; BASE = LH * 0.86; LANE = Math.min(LW * 0.27, 124); U = LANE / 60;
        if (!raf) draw();
      }
      function P(z) { return CAM / (CAM + z); }
      function sy(p) { return HOR + (BASE - HOR) * p; }
      var curve = 0;   // about -1.5..1.5: how much the path bends right now
      function sx(lane, p) { var z = CAM / p - CAM; return LW / 2 + lane * LANE * p + (z > 0 ? curve * LANE * 2.6 * (z / FAR) * (z / FAR) : 0); }
      // one or two random bends inside every land, between the bends where the lands change ([B - 90, B + 50] around every border B)
      function bendsOf(zn) {
        if (!R) return [];
        if (R.bends[zn]) return R.bends[zn];
        var b = [], lo = zn * ZONE + 70, hi = (zn + 1) * ZONE - 110, n = Math.random() < 0.45 ? 1 : 2;
        for (var i = 0; i < n; i++) {
          var a = lo + (hi - lo) * i / n, e = lo + (hi - lo) * (i + 1) / n, len = rnd(90, Math.min(190, e - a - 10));
          b.push({ s: rnd(a, e - len), len: len, amp: rnd(0.45, 1) * (Math.random() < 0.5 ? -1 : 1) });
        }
        return (R.bends[zn] = b);
      }
      function curveAt(dist) {
        var c = 0, B = Math.round(dist / ZONE) * ZONE, u;
        if (B > 0) { u = (dist - (B - 90)) / 140; if (u > 0 && u < 1) c = ((B / ZONE) % 2 ? 1 : -1) * Math.sin(Math.PI * u); }
        bendsOf(Math.floor(dist / ZONE)).forEach(function (b) { var v = (dist - b.s) / b.len; if (v > 0 && v < 1) c += b.amp * Math.pow(Math.sin(Math.PI * v), 2); });
        return c;
      }
      // every run visits the lands in its own random order (the first land too)
      function landOrder() { var a = THEMES.map(function (t, i) { return i; }); for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      function themeOf(s) { if (!R) return THEMES[0]; var n = Math.floor(Math.max(0, s) / ZONE) % THEMES.length; return THEMES[R.order ? R.order[n] : n]; }

      // ---------- state ----------
      var state = 'menu';   // menu | run | pause | over
      var R = null, clock = 0, idle = 0;
      var overlay = null, panel = null, god = false, timeScale = 1;
      var trees = [];
      function seedTrees(from) {
        trees = []; from = from || 0;
        for (var s = from + 4; s < from + FAR + 10; s += rnd(4, 8)) trees.push(makeTree(s));
      }
      function makeTree(s) {
        var side = Math.random() < 0.5 ? -1 : 1, T = themeOf(s);
        // the beach: boats and buoys on the sea, palms and umbrellas on the sand
        if (T.water && side === T.water) return { s: s, x: side * rnd(SHORE + 0.9, 5.4), kind: pick(T.seaTrees), sc: rnd(0.8, 1.2), v: Math.random() };
        return { s: s, x: side * rnd(2.5, 5.2), kind: pick(T.trees), sc: rnd(0.9, 1.4), v: Math.random() };
      }

      function newRun() {
        R = { t: 0, dist: 0, v: speedAt(0), lane: 0, lx: 0, hearts: HEARTS, inv: 0, slow: 0, coins: 0, magnet: 0, obj: [], nextS: 34, free: [-1, 0, 1], rows: 0, fx: [], shake: 0, endT: 0, down: false, ended: false, lean: 0,
          y: 0, vy: 0, fl: 0, drop: false, slide: 0, slideQ: false, hillX: 0, lastWall: true, hints: { low: 0, high: 0, ramp: 0 }, zone: 0, bends: {}, nextPlat: rnd(170, 280), order: landOrder() };
        fill();
      }
      // rows of obstacles, always leaving a path that can be reached from the last free one
      function reach(free) { var o = {}; free.forEach(function (l) { [l - 1, l, l + 1].forEach(function (x) { if (x >= -1 && x <= 1) o[x] = 1; }); }); return [-1, 0, 1].filter(function (x) { return o[x]; }); }
      function fill() {
        while (R.nextS < R.dist + FAR + 12) {
          var s = R.nextS, B = Math.round(s / ZONE) * ZONE;
          // a breather on the bend between two lands
          if (B > 0 && s > B - 12 && s < B + 16) { R.nextS = B + 16; R.free = [-1, 0, 1]; R.lastWall = true; continue; }
          var tAt = R.t + (s - R.dist) / Math.max(8, R.v), vAt = speedAt(tAt), gap = vAt * gapTime(tAt), can = reach(R.free), free, i, cl, arc = false;
          // now and then a ramp up onto a long raised thing on one path (all of it inside one land)
          if (s >= R.nextPlat) {
            var RL = clamp(vAt * 0.3, 5, 9), L = clamp(vAt * 1.4, 24, 46), Bn = (Math.floor(s / ZONE) + 1) * ZONE;
            if (s + RL + L + 6 < Bn - 14) { addPlat(s, RL, L, gap, can); continue; }
            R.nextPlat = Bn + rnd(40, 160);
          }
          var wall = !R.lastWall && Math.random() < clamp(0.16 + tAt * 0.002, 0.16, 0.34);
          if (wall) {
            // one thing across all three paths: jump over it or slide under it
            var ty = Math.random() < 0.5 ? 'low' : 'high', wk = pick(ty === 'low' ? LOW : HIGH);
            [-1, 0, 1].forEach(function (l) { R.obj.push({ k: wk, s: s, lane: l, hint: l === 0 && R.hints[ty]++ < 3 ? ty : null }); });
            free = [-1, 0, 1]; cl = pick(can); arc = ty === 'low';
          } else {
            var two = Math.random() < clamp(0.22 + tAt * 0.004, 0.22, 0.68);
            if (two) free = [pick(can)];
            else { var b = pick([-1, 0, 1]); free = [-1, 0, 1].filter(function (l) { return l !== b; }); }
            var kind = pick(TALL);
            [-1, 0, 1].forEach(function (l) { if (free.indexOf(l) < 0) R.obj.push({ k: Math.random() < 0.22 ? pick(LOW.concat(HIGH)) : two ? kind : pick(TALL), s: s, lane: l }); });
            cl = pick(free.filter(function (l) { return can.indexOf(l) >= 0; }));
          }
          R.lastWall = wall; R.rows++;
          if (R.rows % 17 === 0) R.obj.push({ k: R.rows % 34 === 0 ? 'heart' : 'magnet', s: s - gap * 0.5, lane: cl, h: 0 });
          else if (arc) {
            var half = vAt * 0.27;   // the coins fly in the same arc as the jump
            for (i = -2; i <= 2; i++) R.obj.push({ k: 'coin', s: s + i * half / 2, lane: cl, h: 44 * (1 - i * i / 4.6) });
          } else if (Math.random() < 0.8) {
            var n = 3 + ((Math.random() * 3) | 0), from = s - gap * 0.62, step = Math.min(3, (gap * 0.62 + 2) / n);
            for (i = 0; i < n; i++) R.obj.push({ k: 'coin', s: from + i * step, lane: cl, h: 0 });
          }
          R.free = free; R.nextS += gap;
        }
      }
      // the raised thing: a ramp from s to s0, flat on top from s0 to s1, on path pl; coins up the ramp and along the top.
      // Beside it one path (gl) stays open but for something to jump now and then; the other (ol) gets obstacles. When it
      // stands in the middle the two side paths can't be swapped, so both of them only get things to jump over.
      function addPlat(s, RL, L, gap, can) {
        var pl = pick(can), side = [-1, 0, 1].filter(function (l) { return l !== pl; });
        var near = side.filter(function (l) { return can.indexOf(l) >= 0; });
        var gl = pick(near.length ? near : side), ol = side.filter(function (l) { return l !== gl; })[0];
        var s0 = s + RL, s1 = s0 + L, x, i;
        R.obj.push({ k: 'plat', s: s, s0: s0, s1: s1, lane: pl, st: themeOf(s0).plat || PLAT0 });
        for (i = 1; i <= 2; i++) R.obj.push({ k: 'coin', s: s + RL * i / 3, lane: pl, h: PLAT_H * i / 3 });
        for (x = s0 + 1.5; x < s1 - 1; x += 2.6) R.obj.push({ k: 'coin', s: x, lane: pl, h: PLAT_H });
        for (x = s + gap; x < s1 - 3; x += gap) {
          if (Math.random() < 0.7) R.obj.push({ k: pl !== 0 && Math.random() < 0.75 ? pick(TALL) : pick(LOW), s: x, lane: ol });
          if (Math.random() < 0.25) R.obj.push({ k: pick(LOW), s: x + gap * 0.5, lane: gl });
          else if (Math.random() < 0.4) for (i = 0; i < 3; i++) R.obj.push({ k: 'coin', s: x + gap * 0.3 + i * 2.2, lane: gl, h: 0 });
        }
        R.free = [pl, gl]; R.lastWall = true; R.rows++;
        R.nextS = s1 + gap; R.nextPlat = s1 + rnd(250, 450);
      }
      function hAt(o, s) { return s < o.s || s > o.s1 ? 0 : s < o.s0 ? PLAT_H * (s - o.s) / (o.s0 - o.s) : PLAT_H; }
      function jump() {
        if (state !== 'run' || R.down) return;
        if (R.y <= R.fl + 0.01) { R.vy = JUMP_V; R.y = R.fl + 0.02; R.slide = 0; R.slideQ = false; ctx.sfx('jump'); }
      }
      function slide() {
        if (state !== 'run' || R.down) return;
        if (R.y > R.fl + 0.01) { R.vy = Math.min(R.vy, -520); R.slideQ = true; }   // in the air: drop fast, then slide
        else { R.slide = SLIDE_T; ctx.sfx('whoosh'); }
      }
      function fx(o) { o.t = 0; R.fx.push(o); }
      function move(d) {
        if (state !== 'run' || R.down) return;
        var l = clamp(R.lane + d, -1, 1);
        if (l !== R.lane) { R.lane = l; R.lean = d; ctx.sfx('swap'); }
      }
      function hurt(o) {
        if (o) { o.gone = true; o.hitT = 0; }
        R.hearts--; R.inv = 1.4; R.slow = 1.2; R.shake = 0.3; R.v *= 0.5; ctx.sfx('hit');
        if (R.hearts <= 0) { R.down = true; R.endT = 0; ctx.sfx('lose'); }
      }
      // the floor under the hero: a ramp or the top of a raised thing on its path (0 = the ground)
      function floorAt() {
        var f = 0;
        for (var i = 0; i < R.obj.length; i++) {
          var o = R.obj[i];
          if (o.k !== 'plat' || R.dist < o.s || R.dist > o.s1 || Math.abs(R.lx - o.lane) >= 0.5) continue;
          if (R.dist < o.s0) { f = Math.max(f, hAt(o, R.dist)); continue; }
          if (R.y >= PLAT_H - 22) { f = PLAT_H; continue; }   // on top (or a jump high enough to hop on)
          // ran into its side from the next path: bounce back, like a bump into a tall obstacle
          R.lane = R.lx > o.lane ? o.lane + 1 : R.lx < o.lane ? o.lane - 1 : o.lane > 0 ? 0 : o.lane + 1;
          R.lean = R.lane > o.lane ? 1 : -1;
          if (R.inv <= 0 && !god) hurt(null);
        }
        return f;
      }

      function update(dt) {
        clock += dt;
        if (state === 'menu') { idle += dt * 6; return; }
        if (!R || state === 'pause' || state === 'over') return;
        var i, o;
        for (i = R.fx.length - 1; i >= 0; i--) { R.fx[i].t += dt; if (R.fx[i].t >= R.fx[i].d) R.fx.splice(i, 1); }
        if (R.shake > 0) R.shake -= dt;
        if (R.down) { R.endT += dt; R.v *= Math.exp(-4 * dt); R.dist += R.v * dt; if (R.endT > 1.3) finish(); return; }
        R.t += dt;
        if (R.slow > 0) R.slow -= dt;
        if (R.inv > 0) R.inv -= dt;
        if (R.magnet > 0) R.magnet -= dt;
        var target = speedAt(R.t) * (R.slow > 0 ? 0.6 : 1);
        R.v += (target - R.v) * Math.min(1, dt * 3);
        R.dist += R.v * dt;
        R.lx += clamp(R.lane - R.lx, -dt / SWITCH, dt / SWITCH);
        R.lean *= Math.exp(-8 * dt);
        var fl = floorAt();
        R.fl = fl;
        if (R.y > fl + 0.01 || R.vy > 0) {
          R.vy -= GRAV * dt; R.y += R.vy * dt;
          if (R.y <= fl) { if (R.vy < -150) ctx.sfx('land'); R.y = fl; R.vy = 0; if (R.slideQ) { R.slideQ = false; R.slide = SLIDE_T; } }
        } else { R.y = fl; R.vy = 0; }
        if (fl > 0) R.drop = true; else if (R.y <= 0.01) R.drop = false;
        if (R.slide > 0) R.slide -= dt;
        R.hillX += curveAt(R.dist) * R.v * dt * 7;
        var zn = Math.floor(R.dist / ZONE);
        if (zn !== R.zone) { R.zone = zn; fx({ k: 'text', s: themeOf(zn * ZONE + 1).name + '!', d: 1.8 }); ctx.sfx('star'); }
        fill();
        for (i = R.obj.length - 1; i >= 0; i--) {
          o = R.obj[i]; var z = o.s - R.dist;
          if (o.k === 'plat') {
            if (o.s1 - R.dist < -4) { R.obj.splice(i, 1); continue; }
            if (!o.seen && z < R.v * 1.4) { o.seen = true; if (R.hints.ramp++ < 2) fx({ k: 'text', s: 'Rampa! Wbiegnij na górę', d: 1.3 }); }
            continue;
          }
          if (z < -4) { R.obj.splice(i, 1); continue; }
          if (o.k === 'coin' && R.magnet > 0 && z < 9 && z > -1) { o.fly = true; }
          if (o.fly) o.lane += clamp(R.lx - o.lane, -dt * 9, dt * 9);
          if (o.hint && z < R.v * 1.15) { fx({ k: 'text', s: o.hint === 'low' ? 'W górę: skok!' : 'W dół: unik!', d: 1.1 }); o.hint = null; }
          if (o.gone || z > 0.7 || z < -0.4 || Math.abs(o.lane - R.lx) > 0.45) continue;
          if (o.k === 'coin') {
            if (!o.fly && Math.abs(R.y - o.h) > 30) continue;
            o.gone = true; R.coins++; ctx.sfx('coin'); fx({ k: 'spark', lane: o.lane, h: o.fly ? R.y : o.h, d: 0.3 });
          }
          else if (o.k === 'magnet') { o.gone = true; R.magnet = 6; ctx.sfx('combo'); fx({ k: 'text', s: 'Magnes!', d: 1 }); }
          else if (o.k === 'heart') { o.gone = true; if (R.hearts < HEARTS) R.hearts++; ctx.sfx('harvest'); fx({ k: 'text', s: '+ serduszko', d: 1 }); }
          else if ((TYPE[o.k] === 'low' && R.y > (CLEAR[o.k] || 14)) || (TYPE[o.k] === 'high' && R.slide > 0)) continue;
          else if (R.drop && TYPE[o.k] !== 'high' && R.y > (TOPH[o.k] || 30)) continue;   // still dropping from a raised thing, above it
          else if (R.inv <= 0 && !god) hurt(o);
        }
        for (i = trees.length - 1; i >= 0; i--) if (trees[i].s - R.dist < -5) { trees.splice(i, 1); trees.push(makeTree(R.dist + FAR + rnd(0, 8))); }
      }

      // ---------- drawing ----------
      function text(s, x, y, size, col, align, strokeW) {
        g.font = size + 'px ' + FONT; g.textAlign = align || 'left'; g.textBaseline = 'middle';
        if (strokeW) { g.lineWidth = strokeW; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.strokeText(s, x, y); }
        g.fillStyle = col; g.fillText(s, x, y);
      }
      function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      function sprite(lane, z, fn, alpha) {
        var p = P(z);
        g.save(); g.translate(sx(lane, p), sy(p)); g.scale(p * U, p * U);
        if (alpha != null) g.globalAlpha = alpha;
        fn(); g.restore();
      }
      // the horizon of a land: hills, sea, mountains, dunes... (hxNow: how far it has scrolled sideways on the bends)
      var hxNow = 0;
      function wave(col, base, a1, f1, a2, f2, par) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, HOR + 1);
        for (var x = 0; x <= LW + 12; x += 12) { var wx = (x + hxNow * par) / U; g.lineTo(x, HOR - (base + a1 * Math.sin(wx * f1) + a2 * Math.sin(wx * f2 + 1)) * U); }
        g.lineTo(LW + 12, HOR + 1); g.closePath(); g.fill();
      }
      function every(per, par, fn) {
        var p2 = per * U, off = -hxNow * par, x0 = wrap(off, p2) - p2;
        for (var x = x0; x < LW + p2; x += p2) fn(x, Math.round((x - off) / p2));
      }
      function mountain(cx, w, h, top, col, cap) {
        g.beginPath(); g.moveTo(cx - w, HOR + 1); g.quadraticCurveTo(cx - w * 0.5, HOR - h * 0.3, cx - top, HOR - h); g.lineTo(cx + top, HOR - h); g.quadraticCurveTo(cx + w * 0.5, HOR - h * 0.3, cx + w, HOR + 1); g.closePath();
        g.fillStyle = col; g.fill();
        if (!cap) return;
        g.save(); g.clip();
        g.beginPath(); g.moveTo(cx - w, HOR - h * 1.2); g.lineTo(cx + w, HOR - h * 1.2);
        for (var i = 0; i <= 8; i++) g.lineTo(cx + w * (0.5 - i / 8), HOR - h * (i % 2 ? 0.62 : 0.72));
        g.closePath(); g.fillStyle = cap; g.fill(); g.restore();
      }
      function horizon(T) {
        var k = T.hz || 'hills';
        if (k === 'hills') wave(T.hill, 17, 9, 0.021, 6, 0.047, 1);
        else if (k === 'sea') {
          g.fillStyle = T.hill; g.fillRect(0, HOR - 13 * U, LW, 13 * U + 1);
          g.fillStyle = shade(T.hill, 1.4);
          every(46, 1, function (x, j) { g.fillRect(x + hash(j) * 20 * U, HOR - (3 + hash(j + 3) * 8) * U, (8 + hash(j + 5) * 10) * U, 1.6 * U); });
        } else if (k === 'fuji') {
          every(560, 0.35, function (x, j) { mountain(x + 200 * U * hash(j), 150 * U, 76 * U, 16 * U, T.hill, '#ffffff'); });
          wave(T.hill2, 12, 5, 0.025, 4, 0.05, 1);
        } else if (k === 'peaks') {
          every(120, 0.45, function (x, j) { var h = (44 + 34 * hash(j)) * U, w = (60 + 26 * hash(j + 9)) * U; mountain(x + 30 * U * hash(j + 4), w, h, 3 * U, j % 2 ? T.hill : shade(T.hill, 0.9), '#fbfdff'); });
          wave(T.hill2, 12, 6, 0.03, 4, 0.06, 1);
        } else if (k === 'dunes') {
          every(330, 0.3, function (x, j) {
            if (hash(j + 2) < 0.4) return;
            var w = (40 + 30 * hash(j)) * U, h = (28 + 16 * hash(j + 1)) * U;
            g.beginPath(); g.moveTo(x - w, HOR + 1); g.lineTo(x - w * 0.7, HOR - h); g.lineTo(x + w * 0.7, HOR - h); g.lineTo(x + w, HOR + 1); g.closePath(); g.fillStyle = T.hill2; g.fill();
            g.fillStyle = shade(T.hill2, 0.88); g.fillRect(x - w * 0.8, HOR - h * 0.55, w * 1.6, h * 0.12);
          });
          wave(T.hill, 12, 9, 0.011, 4, 0.029, 0.8);
        } else if (k === 'ice') {
          every(70, 0.7, function (x, j) {
            var h = (26 + 30 * hash(j)) * U, w = (10 + 8 * hash(j + 2)) * U, tx = x + w * 0.2;
            tri(g, [x - w, HOR + 1, tx, HOR - h, x + w, HOR + 1], '#e3f6ff', 0); tri(g, [tx, HOR - h, x + w, HOR + 1, tx, HOR + 1], '#c4e8f8', 0);
          });
          wave(T.hill, 15, 8, 0.02, 5, 0.05, 1);
        } else if (k === 'candy') {
          every(640, 0.25, function (x) {
            ['#ff8a8a', '#ffc46b', '#ffe97a', '#8fe0a0', '#8cc8ff', '#c4a3ff'].forEach(function (c, i) { g.beginPath(); g.arc(x, HOR, (96 - i * 5) * U, Math.PI, TAU); g.lineWidth = 5.2 * U; g.strokeStyle = c; g.stroke(); });
          });
          wave(T.hill, 14, 6, 0.02, 4, 0.05, 1);
          every(48, 1, function (x, j) { g.fillStyle = ['#ffd1e6', '#c9f2dc', '#fff1a8'][wrap(j, 3)]; g.beginPath(); g.arc(x, HOR + 1, (14 + 10 * hash(j)) * U, Math.PI, TAU); g.fill(); });
        } else if (k === 'volcano') {
          g.fillStyle = T.sea || '#4fa8e0'; g.fillRect(0, HOR - 8 * U, LW, 8 * U + 1);
          every(600, 0.35, function (x, j) {
            var cx = x + 150 * U * hash(j), h = 72 * U;
            mountain(cx, 112 * U, h, 15 * U, T.hill, null);
            g.fillStyle = '#ff9a3c'; g.beginPath(); g.ellipse(cx, HOR - h + 1, 13 * U, 3 * U, 0, 0, TAU); g.fill();
            for (var q = 0; q < 3; q++) {
              var ph = wrap(clock * 0.22 + q / 3, 1);
              g.fillStyle = 'rgba(255,255,255,' + (0.8 * (1 - ph)).toFixed(3) + ')';
              g.beginPath(); g.arc(cx + Math.sin(ph * 5 + j) * 8 * U * ph, HOR - h - (6 + ph * 55) * U, (6 + ph * 14) * U, 0, TAU); g.fill();
            }
          });
          wave(T.hill2, 9, 6, 0.03, 3, 0.07, 1);
        } else if (k === 'forest') {
          wave(T.hill, 16, 6, 0.02, 4, 0.05, 0.6);
          every(22, 1, function (x, j) { var h = (16 + 20 * hash(j)) * U, w = (7 + 4 * hash(j + 1)) * U; tri(g, [x - w, HOR + 1, x, HOR - h, x + w, HOR + 1], T.hill2, 0); });
        }
      }
      function star4(x, y, r, col) {
        g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.closePath();
        g.fillStyle = col; g.fill();
      }
      // a little weather in front of everything: falling petals, leaves, snow, confetti; twinkles; fireflies
      function drawAmbient(T, w) {
        if (!T.amb || w < 0.03 || reduced) return;
        var a = T.amb, n = a === 'fireflies' ? 18 : 26, drift = R ? R.hillX * 0.4 : 0, i, x, y;
        g.save();
        for (i = 0; i < n; i++) {
          var h1 = hash(i), h2 = hash(i + 31), h3 = hash(i + 67);
          g.globalAlpha = w;
          if (a === 'fireflies') {
            x = wrap(h1 * LW + Math.sin(clock * (0.4 + h3 * 0.5) + i) * 40 - drift * 0.5, LW); y = HOR + 10 + h2 * (LH - HOR) * 0.75 + Math.sin(clock * (0.7 + h3) + i * 2) * 18;
            g.globalAlpha = w * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(clock * (2 + h3 * 2) + i * 1.7)));
            ball(g, x, y, 7, 'rgba(255,240,120,.28)', 0); ball(g, x, y, 2.4, '#fff59a', 0);
            continue;
          }
          if (a === 'sparkle') {
            var sp = Math.sin(clock * (1.5 + h3 * 2) + i * 2.3);
            if (sp > 0.05) star4(wrap(h1 * LW - drift, LW), 20 + h2 * LH * 0.9, 1 + 5 * sp, i % 2 ? '#ffffff' : '#d6f4ff');
            continue;
          }
          var fall = a === 'snow' ? 40 + 40 * h3 : 30 + 35 * h3;
          y = wrap(h2 * (LH + 40) + clock * fall, LH + 40) - 20;
          x = wrap(h1 * LW + Math.sin(clock * (0.8 + h3) + i) * 22 - drift, LW);
          g.save(); g.translate(x, y); g.rotate(clock * (1 + h3 * 2) + i);
          if (a === 'snow') ball(g, 0, 0, 1.8 + h3 * 2.2, '#ffffff', 0);
          else if (a === 'petals') ell(g, 0, 0, 4.4, 2.6, ['#f7b6cf', '#fbd0e0', '#f29bbd'][i % 3], 0);
          else if (a === 'leaves') {
            g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, -5, 6, 0); g.quadraticCurveTo(0, 5, -6, 0); g.fillStyle = ['#f08a24', '#d9483b', '#f2c230'][i % 3]; g.fill();
            line(g, [-5, 0, 5, 0], 0.8, 'rgba(29,47,111,.35)');
          } else if (a === 'confetti') { g.fillStyle = ['#ff6b9a', '#7fd8b0', '#ffd23a', '#6ab8ff', '#b48cff'][i % 5]; g.fillRect(-3, -1.6, 6, 3.2); }
          g.restore();
        }
        g.restore();
      }
      var lands = [];
      function drawScene() {
        var dist = R ? R.dist : idle, i, x, hx = R ? R.hillX : 0;
        curve = R ? curveAt(dist) : 0; hxNow = hx;
        var cur = themeOf(dist), Bn = (Math.floor(dist / ZONE) + 1) * ZONE, nxt = themeOf(Bn + 1), mix = R ? clamp((dist - (Bn - 70)) / 70, 0, 1) : 0;
        lands = [[cur, 1 - (cur === nxt ? 0 : mix)], [nxt, cur === nxt ? 0 : mix]];
        var night = (cur.night ? 1 - mix : 0) + (nxt.night ? mix : 0);
        [[cur, 1], [nxt, mix]].forEach(function (q) {
          if (q[1] <= 0) return;
          g.globalAlpha = q[1];
          var sky = g.createLinearGradient(0, 0, 0, HOR); sky.addColorStop(0, q[0].sky[0]); sky.addColorStop(1, q[0].sky[1]);
          g.fillStyle = sky; g.fillRect(0, 0, LW, HOR + 1);
        });
        var span = LW + 80 * U, sunX = wrap(LW * 0.78 - hx * 0.5, span) - 40 * U;
        if (night < 1) { g.globalAlpha = 1 - night; ball(g, sunX, HOR * 0.38, 22 * U, '#ffd84a', 0); }
        if (night > 0) {
          for (i = 0; i < 40; i++) { g.globalAlpha = night * (0.45 + 0.55 * Math.abs(Math.sin(clock * (0.6 + hash(i + 7)) + i))); ball(g, wrap(hash(i) * LW - hx * 0.1, LW), hash(i + 40) * HOR * 0.85, (0.7 + hash(i + 80) * 1.1) * U * 0.8, '#ffffff', 0); }
          g.globalAlpha = night; ball(g, sunX, HOR * 0.34, 17 * U, '#fff4cf', 0); ball(g, sunX - 5 * U, HOR * 0.34 - 4 * U, 3.5 * U, '#efe0b0', 0); ball(g, sunX + 6 * U, HOR * 0.34 + 5 * U, 2.6 * U, '#efe0b0', 0);
        }
        g.globalAlpha = 1 - night * 0.75;
        [[0.16, 0.3, 1], [0.5, 0.55, 0.75], [0.9, 0.72, 0.6]].forEach(function (c) {
          var w = LW + 120 * U, cx = wrap(c[0] * LW + clock * 4 * c[2] - hx * 0.7, w) - 60 * U, cy = HOR * c[1], r = 15 * U * c[2];
          g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(cx - r * 1.2, cy, r, 0, TAU); g.arc(cx, cy - r * 0.5, r * 1.3, 0, TAU); g.arc(cx + r * 1.3, cy, r, 0, TAU); g.fill();
        });
        [[cur, 1], [nxt, mix]].forEach(function (q) { if (q[1] <= 0) return; g.globalAlpha = q[1]; horizon(q[0]); });
        g.globalAlpha = 1;
        g.fillStyle = themeOf(dist + FAR).grass[0]; g.fillRect(0, HOR, LW, sy(P(FAR)) - HOR + 1);
        var TF = themeOf(dist + FAR);
        if (TF.water) { var fx0 = sx(TF.water * SHORE, P(FAR)), fyb = sy(P(FAR)) + 1; g.fillStyle = TF.sea[0]; g.fillRect(TF.water < 0 ? 0 : fx0, HOR, TF.water < 0 ? fx0 : LW - fx0, fyb - HOR); }
        // the ground in bands that slide towards us (each band in the colours of its own land), the path in the middle
        var band = 6, z0 = -(dist % band) - band, n = 0, first = Math.floor(dist / band), z;
        for (z = z0 + Math.ceil((FAR - z0) / band) * band; z >= z0; z -= band) {
          var za = Math.max(z, NEARZ), zb = Math.max(z + band, NEARZ);
          if (zb <= za) continue;
          n = Math.round((z - z0) / band);
          var T = themeOf(dist + z + band / 2), pa = P(za), pb = P(zb), ya = sy(pa), yb = sy(pb), sh = (first + n) % 2;
          g.fillStyle = T.grass[sh]; g.fillRect(0, yb - 0.5, LW, ya - yb + 1);
          if (T.water) {
            // the sea along one side: from the shore line to the edge of the screen, white foam on the shore
            var ex = T.water < 0 ? -40 : LW + 40, wa = sx(T.water * SHORE, pa), wb = sx(T.water * SHORE, pb);
            g.fillStyle = T.sea[sh];
            g.beginPath(); g.moveTo(ex, ya + 0.5); g.lineTo(wa, ya + 0.5); g.lineTo(wb, yb - 0.5); g.lineTo(ex, yb - 0.5); g.closePath(); g.fill();
            if ((first + n) % 3 === 0) { var wx = sx(T.water * (SHORE + 1.2 + ((first + n) % 7) * 0.35), pa); line(g, [wx - 14 * pa * U, ya - 2, wx, ya - 5 * pa * U, wx + 14 * pa * U, ya - 2], Math.max(1, 2 * pa * U), 'rgba(255,255,255,.7)'); }
            line(g, [wa, ya, wb, yb], Math.max(2, 5 * pa * U), '#ffffff');
          }
          g.fillStyle = T.path[sh];
          g.beginPath(); g.moveTo(sx(-1.55, pa), ya + 0.5); g.lineTo(sx(1.55, pa), ya + 0.5); g.lineTo(sx(1.55, pb), yb - 0.5); g.lineTo(sx(-1.55, pb), yb - 0.5); g.closePath(); g.fill();
          line(g, [sx(-1.55, pa), ya, sx(-1.55, pb), yb], 2.5, T.edge); line(g, [sx(1.55, pa), ya, sx(1.55, pb), yb], 2.5, T.edge);
        }
        g.fillStyle = '#fff6e2';
        for (z = -(dist % 5) - 5; z < FAR; z += 5) {
          var a = Math.max(z, NEARZ), b = Math.max(z + 2, NEARZ); if (b <= a) continue;
          var p1 = P(a), p2 = P(b);
          [-0.5, 0.5].forEach(function (e) {
            g.beginPath(); g.moveTo(sx(e - 0.03, p1), sy(p1)); g.lineTo(sx(e + 0.03, p1), sy(p1)); g.lineTo(sx(e + 0.03, p2), sy(p2)); g.lineTo(sx(e - 0.03, p2), sy(p2)); g.closePath(); g.fill();
          });
        }
      }
      // ---------- the raised thing: drawn in slices along the path, so it hides and is hidden like everything else ----------
      function pp(lx, z, h) { var p = P(Math.max(z, NEARZ)); return [sx(lx, p), sy(p) - h * p * U]; }
      function lerp(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
      function poly(pts, fill) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fillStyle = fill; g.fill(); }
      function edge(a, b, w, col) { line(g, [a[0], a[1], b[0], b[1]], w, col); }
      function platItems(o, all) {
        var d = R.dist, cuts = [o.s, (o.s + o.s0) / 2, o.s0], x, c;
        for (x = o.s0 + 2.5; x < o.s1 - 1; x += 2.5) cuts.push(x);
        cuts.push(o.s1);
        for (c = 0; c < cuts.length - 1; c++) {
          var za = cuts[c] - d, zb = cuts[c + 1] - d;
          if (zb <= NEARZ + 0.05 || za >= FAR) continue;
          // slices behind the hero are below its feet: drawn before it
          all.push({ z: zb > 0 ? zb : 1e-4 + (zb + 10) * 1e-6, pl: o, a: cuts[c], b: cuts[c + 1], i: c, al: clamp((FAR - za) / 12, 0, 1) });
        }
      }
      // a face of the slice along the path (the side facing the camera) at lx, between heights h0 and h1
      function face(lx, za, zb, h0, h1, col) { poly([pp(lx, za, h0), pp(lx, zb, h0), pp(lx, zb, h1), pp(lx, za, h1)], col); }
      function drawPlat(it) {
        var o = it.pl, st = o.st || PLAT0, d = R.dist, za = it.a - d, zb = it.b - d, ramp = it.b <= o.s0 + 1e-6, k = st.k;
        var ha = hAt(o, it.a), hb = hAt(o, it.b), pa = P(Math.max(za, NEARZ)), pb = P(Math.max(zb, NEARZ));
        var lw = Math.max(0.6, 2 * pa * U), lwb = Math.max(0.6, 2 * pb * U), w = ramp ? PWR : PW, L = o.lane - w, Rt = o.lane + w;
        var BLa = pp(L, za, 0), BLb = pp(L, zb, 0), BRa = pp(Rt, za, 0), BRb = pp(Rt, zb, 0);
        var TLa = pp(L, za, ha), TLb = pp(L, zb, hb), TRa = pp(Rt, za, ha), TRb = pp(Rt, zb, hb);
        var sides = [], j;
        if (BLa[0] > BLb[0] + 0.05) sides.push(L);
        if (BRa[0] < BRb[0] - 0.05) sides.push(Rt);
        g.save(); g.globalAlpha = it.al;
        // its shadow on the ground at both sides (shows it stands up even when no side faces the camera)
        if (!ramp || it.b === o.s0) [[L - 0.13, L], [Rt, Rt + 0.13]].forEach(function (q) { poly([pp(q[0], za, 0), pp(q[1], za, 0), pp(q[1], zb, 0), pp(q[0], zb, 0)], 'rgba(29,47,111,.16)'); });
        if (ramp) {
          sides.forEach(function (x) { poly([pp(x, za, 0), pp(x, zb, 0), pp(x, zb, hb), pp(x, za, ha)], '#8a5a33'); edge(pp(x, za, 0), pp(x, zb, 0), lw, INK); });
          poly([TLa, TLb, TRb, TRa], '#c48a55');
          for (j = 1; j < 3; j++) edge(lerp(TLa, TLb, j / 3), lerp(TRa, TRb, j / 3), lw * 0.6, '#9a6a3f');
          edge(TLa, TLb, lw, INK); edge(TRa, TRb, lw, INK);
          if (it.a === o.s) edge(BLa, BRa, lw, INK);
          if (it.b === o.s0) edge(TLb, TRb, lwb, '#8a5a33');
          g.restore(); return;
        }
        var front = it.a === o.s0, back = it.b === o.s1;
        if (k === 'train') {
          var body = st.c || '#e2533f', roof = st.c2 || '#4b5d82';
          sides.forEach(function (x) {
            face(x, za, zb, 0, PLAT_H, body); face(x, za, zb, 24, 31, '#ffd23a');
            if (it.i % 2) { var z1 = za + (zb - za) * 0.2, z2 = zb - (zb - za) * 0.2; face(x, z1, z2, 35, 49, st.lit ? '#ffe28a' : '#cfeaff'); edge(pp(x, z1, 49), pp(x, z2, 49), lw * 0.5, INK); edge(pp(x, z1, 35), pp(x, z2, 35), lw * 0.5, INK); }
            if ((it.i - 2) % 6 === 0 && !front) edge(pp(x, za, 0), pp(x, za, PLAT_H), lw, INK);
            if (it.i % 2 === 0) { var c = pp(x, za + (zb - za) * 0.5, 8); ell(g, c[0], c[1], 8 * pa * U * 0.45, 8 * pa * U, '#3b3f55', lw * 0.5); }
            edge(pp(x, za, 0), pp(x, zb, 0), lw, INK); edge(pp(x, za, PLAT_H), pp(x, zb, PLAT_H), lw, INK);
          });
          poly([TLa, TLb, TRb, TRa], roof); poly([lerp(TLa, TRa, 0.38), lerp(TLb, TRb, 0.38), lerp(TLb, TRb, 0.62), lerp(TLa, TRa, 0.62)], shade(roof, 1.2));
          if (front) {
            poly([BLa, BRa, TRa, TLa], shade(body, 0.9));
            poly([pp(L, za, 24), pp(Rt, za, 24), pp(Rt, za, 31), pp(L, za, 31)], '#ffd23a');
            poly([pp(o.lane - 0.18, za, 36), pp(o.lane + 0.18, za, 36), pp(o.lane + 0.18, za, 49), pp(o.lane - 0.18, za, 49)], st.lit ? '#ffe28a' : '#cfeaff');
            g.beginPath(); g.moveTo(BLa[0], BLa[1]); g.lineTo(BRa[0], BRa[1]); g.lineTo(TRa[0], TRa[1]); g.lineTo(TLa[0], TLa[1]); g.closePath(); outline(g, lw);
          }
        } else if (k === 'bridge') {
          var deck = st.c || '#c48a55', beam = st.c2 || '#8a5a33';
          sides.forEach(function (x) {
            if (it.i % 2 === 0) {
              edge(pp(x, za, 4), pp(x, zb, PLAT_H - 12), lw * 0.8, beam); edge(pp(x, za, PLAT_H - 12), pp(x, zb, 4), lw * 0.8, beam);
              var zq = za + Math.min(0.7, (zb - za) * 0.3);
              face(x, za, zq, 0, PLAT_H - 9, beam); edge(pp(x, za, 0), pp(x, za, PLAT_H - 9), lw * 0.6, INK); edge(pp(x, zq, 0), pp(x, zq, PLAT_H - 9), lw * 0.6, INK);
            }
            face(x, za, zb, PLAT_H - 10, PLAT_H, beam);
            edge(pp(x, za, PLAT_H - 10), pp(x, zb, PLAT_H - 10), lw, INK); edge(pp(x, za, PLAT_H), pp(x, zb, PLAT_H), lw, INK);
          });
          poly([TLa, TLb, TRb, TRa], deck); edge(lerp(TLa, TLb, 0.5), lerp(TRa, TRb, 0.5), lw * 0.5, shade(deck, 0.78)); edge(TLa, TRa, lw * 0.5, shade(deck, 0.78));
          if (front) {
            [L, Rt - 0.1].forEach(function (x) { poly([pp(x, za, 0), pp(x + 0.1, za, 0), pp(x + 0.1, za, PLAT_H), pp(x, za, PLAT_H)], beam); });
            poly([pp(L, za, PLAT_H - 10), pp(Rt, za, PLAT_H - 10), TRa, TLa], beam);
            edge(pp(L, za, PLAT_H - 10), pp(Rt, za, PLAT_H - 10), lw, INK); edge(TLa, TRa, lw, INK);
          }
        } else {
          // a hay wagon
          sides.forEach(function (x) {
            face(x, za, zb, 0, PLAT_H - 8, '#b5713d'); face(x, za, zb, 0, 16, '#8f5530'); face(x, za, zb, PLAT_H - 8, PLAT_H, '#f2cf5b');
            edge(pp(x, za, 32), pp(x, zb, 32), lw * 0.6, '#8f5530');
            [o.s0 + 3, (o.s0 + o.s1) / 2, o.s1 - 3].forEach(function (ws) {
              if (ws < it.a || ws >= it.b) return;
              var c = pp(x, ws - d, 13), pw = P(Math.max(ws - d, NEARZ));
              ell(g, c[0], c[1], 13 * pw * U * 0.42, 13 * pw * U, '#6b4325', lw * 0.8); ball(g, c[0], c[1], 3 * pw * U, '#e3bd8a', 0);
            });
            edge(pp(x, za, 0), pp(x, zb, 0), lw, INK); edge(pp(x, za, PLAT_H - 8), pp(x, zb, PLAT_H - 8), lw * 0.7, INK);
          });
          poly([TLa, TLb, TRb, TRa], '#f2cf5b');
          for (j = 0; j < 3; j++) { var u = hash(it.i * 3 + j), v = hash(it.i * 7 + j); edge(lerp(lerp(TLa, TRa, u), lerp(TLb, TRb, u), v * 0.5), lerp(lerp(TLa, TRa, u + 0.06), lerp(TLb, TRb, u + 0.06), v * 0.5 + 0.4), lw * 0.45, '#d9ad3a'); }
          if (front) {
            poly([BLa, BRa, pp(Rt, za, PLAT_H - 8), pp(L, za, PLAT_H - 8)], '#a86a38'); poly([BLa, BRa, pp(Rt, za, 16), pp(L, za, 16)], '#8f5530');
            poly([pp(L, za, PLAT_H - 8), pp(Rt, za, PLAT_H - 8), TRa, TLa], '#f2cf5b');
            edge(pp(L, za, PLAT_H - 8), pp(Rt, za, PLAT_H - 8), lw * 0.7, INK); edge(TLa, TRa, lw, INK);
          }
        }
        edge(TLa, TLb, lw, INK); edge(TRa, TRb, lw, INK);
        if (back) { edge(TLb, TRb, lwb, INK); sides.forEach(function (x) { edge(pp(x, zb, 0), pp(x, zb, PLAT_H), lwb, INK); }); }
        if (front) sides.forEach(function (x) { edge(pp(x, za, 0), pp(x, za, PLAT_H), lw, INK); });
        g.restore();
      }
      function drawHero() {
        var sk = SB[save.skin], p = 1, up = R.y * U, sl = R.slide > 0 && !R.down, air = Math.max(0, R.y - R.fl), sk2 = 1 - Math.min(0.5, air / 110), gy = sy(p) - R.fl * U;
        g.fillStyle = 'rgba(29,47,111,.18)'; g.beginPath(); g.ellipse(sx(R.lx, p), gy + 2 * U, 22 * U * sk2, 7 * U * sk2, 0, 0, TAU); g.fill();
        g.save(); g.translate(sx(R.lx, p), sy(p) - up); g.scale(U * 1.15, U * 1.15);
        if (R.down) g.rotate(Math.min(1.4, R.endT * 4));
        else if (!reduced) g.rotate(R.lean * 0.22);
        if (sl) g.scale(1.25, 0.5);
        if (R.inv > 0 && !R.down && Math.floor(R.inv * 12) % 2) g.globalAlpha = 0.4;
        drawRunner(g, sk, clock, !R.down && R.y <= R.fl + 0.01 && !sl);
        g.restore();
        if (sl) { g.globalAlpha = 0.5; for (var d = 0; d < 3; d++) ball(g, sx(R.lx, p) + (d - 1) * 16 * U, sy(p) - up + 4 * U + (clock * 60 + d * 7) % 12 * U, 4 * U, '#fff', 0); g.globalAlpha = 1; }
        if (R.magnet > 0) { g.save(); g.translate(sx(R.lx, p), sy(p) - up - 86 * U); g.scale(U * 0.8, U * 0.8); g.globalAlpha = R.magnet < 1.5 && Math.floor(R.magnet * 8) % 2 ? 0.3 : 1; g.translate(0, 24); drawMagnet(g); g.restore(); }
      }
      function drawThings() {
        var all = [], i, o, z;
        for (i = 0; i < trees.length; i++) { z = trees[i].s - (R ? R.dist : idle); if (z > -3 && z < FAR) all.push({ z: z, tree: trees[i] }); }
        if (R) for (i = 0; i < R.obj.length; i++) {
          o = R.obj[i];
          if (o.k === 'plat') { platItems(o, all); continue; }
          z = o.s - R.dist; if (z > -3.5 && z < FAR && !(o.gone && o.hitT == null)) all.push({ z: z, o: o });
        }
        all.sort(function (a, b) { return b.z - a.z; });
        var heroDone = !R;
        all.forEach(function (it) {
          if (!heroDone && it.z < 0) { drawHero(); heroDone = true; }
          if (it.pl) { drawPlat(it); return; }
          var al = clamp((FAR - it.z) / 12, 0, 1);
          if (it.tree) { sprite(it.tree.x, it.z, function () { g.scale(it.tree.sc * 1.5, it.tree.sc * 1.5); drawTree(g, it.tree.kind, it.tree.v); }, al); return; }
          var ob = it.o;
          if (ob.hitT != null) { ob.hitT += 0.016; al *= clamp(1 - ob.hitT * 2.5, 0, 1); }
          sprite(ob.lane, it.z, function () {
            if (ob.k === 'coin') { g.translate(0, -ob.h); drawCoin(g, clock + ob.s); }
            else if (ob.k === 'magnet') { g.translate(0, -Math.abs(Math.sin(clock * 4)) * 6); drawMagnet(g); }
            else if (ob.k === 'heart') { heart(g, 0, -24 - Math.abs(Math.sin(clock * 4)) * 6, 13, '#e2533f'); }
            else { if (ob.k !== 'kaluza') { g.fillStyle = 'rgba(29,47,111,.16)'; g.beginPath(); g.ellipse(0, 1, 28, 7, 0, 0, TAU); g.fill(); } if (ob.hitT != null) { g.translate(0, -ob.hitT * 120); g.rotate(ob.hitT * 5); } OBST[ob.k](g); }
          }, al);
        });
        if (!heroDone) drawHero();
      }
      function drawHud() {
        var i;
        for (i = 0; i < HEARTS; i++) heart(g, 22 + i * 28, 26, 10, i < R.hearts ? '#e2533f' : '#e3e8f2');
        text(Math.floor(R.dist) + ' m', LW / 2, 24, 28, INK, 'center', 5);
        text(Math.min(129, Math.round(R.v * 3.6)) + ' km/h', LW / 2, 49, 17, PURPLE, 'center', 4);
        ball(g, LW - 118, 26, 10, '#ffd23a', 2); ball(g, LW - 118, 26, 6, '#f2b51d', 0);
        text(String(R.coins), LW - 102, 27, 24, INK, 'left', 4);
        rr(LW - 44, 9, 34, 34, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
        g.fillStyle = INK; g.fillRect(LW - 33, 18, 4.5, 16); g.fillRect(LW - 24.5, 18, 4.5, 16);
        if (save.best > 0 && R.dist > save.best && R.dist - save.best < 60) text('Nowy rekord!', LW / 2, 72, 22, RED, 'center', 5);
        R.fx.forEach(function (f) {
          var k = f.t / f.d;
          if (f.k === 'text') { g.globalAlpha = 1 - k * k; text(f.s, LW / 2, LH * 0.5 - k * 30, 30, GOLD, 'center', 6); g.globalAlpha = 1; }
          else { g.globalAlpha = 1 - k; var x = sx(f.lane, 1), y = sy(1) - ((f.h || 0) + 40) * U - k * 30 * U; for (var a = 0; a < 5; a++) ball(g, x + Math.cos(a * 1.26) * k * 22 * U, y + Math.sin(a * 1.26) * k * 22 * U, 3 * U, '#ffd23a', 0); g.globalAlpha = 1; }
        });
        if (R.t < 5 && state === 'run') {
          g.globalAlpha = clamp((5 - R.t) / 0.8, 0, 1);
          var hs = Math.min(21, LW / 18);
          text('Dotknij z lewej albo z prawej: zmiana ścieżki', LW / 2, LH * 0.56, hs * (LW < 500 ? 0.86 : 1), INK, 'center', 6);
          text('Przesuń w górę: skok · w dół: unik', LW / 2, LH * 0.56 + hs * 1.4, hs * (LW < 500 ? 0.86 : 1), PURPLE, 'center', 6);
          g.globalAlpha = 1;
        }
      }
      function draw() {
        g.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
        if (R && R.shake > 0 && !reduced) g.translate(rnd(-1, 1) * R.shake * 14, rnd(-1, 1) * R.shake * 14);
        drawScene();
        drawThings();
        if (R) lands.forEach(function (q) { drawAmbient(q[0], q[1]); });
        g.globalAlpha = 1;
        if (R) drawHud();
      }

      // ---------- screens ----------
      function closeOverlay() { if (overlay) { overlay.remove(); overlay = null; } }
      function closePanel() { if (panel) { panel.close(); panel = null; } }
      function mk(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
      function openOverlay() {
        closeOverlay(); closePanel();
        overlay = mk('div', 'ts-ov');
        var card = mk('div', 'ts-card'); overlay.appendChild(card);
        el.appendChild(overlay);
        return card;
      }
      function showMenu() {
        state = 'menu'; R = null; seedTrees();
        var card = openOverlay();
        function build() {
          card.innerHTML = '';
          card.appendChild(mk('h2', '', 'Trzy ścieżki'));
          card.appendChild(mk('p', '', 'Omijaj, przeskakuj i ślizgaj się pod przeszkodami. Zbieraj monety!'));
          var box = mk('div', 'ts-skins');
          SKINS.forEach(function (sk) {
            var own = !!save.own[sk.id], can = !own && save.coins >= sk.price;
            var b = mk('button', 'ts-skin' + (own ? '' : ' lock') + (can ? ' can' : '') + (save.skin === sk.id ? ' sel' : ''));
            b.type = 'button';
            // drawn in a 64 x 70 box, rendered 1.5x bigger so it stays sharp at the card's width
            var c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1) * 1.5;
            c.width = Math.round(64 * d); c.height = Math.round(70 * d);
            var c2 = c.getContext('2d'); c2.scale(d, d); c2.translate(32, 66); c2.scale(0.8, 0.8); drawRunner(c2, sk, 0, false);
            b.appendChild(c);
            b.appendChild(mk('b', '', sk.name));
            b.appendChild(mk('small', '', own ? (save.skin === sk.id ? 'biegnie' : 'wybierz') : sk.price + ' monet'));
            b.onclick = function () {
              if (!own) {
                if (!can) { ctx.sfx('error'); ctx.toast(sk.name + ' kosztuje ' + sk.price + ' monet. Masz ' + save.coins + '.'); return; }
                save.coins -= sk.price; save.own[sk.id] = true; ctx.sfx('buy'); ctx.sticker(sk.id);
              } else ctx.sfx('tap');
              save.skin = sk.id; ctx.save(save); build(); draw();
            };
            box.appendChild(b);
          });
          card.appendChild(box);
          card.appendChild(mk('p', 'mut', 'Monety: ' + save.coins + (save.best ? ' · rekord: ' + save.best + ' m' : '') + '. Za monety dołączają nowi biegacze.'));
          var poor = ctx.balance() < PRICE, play = mk('button', 'ng-btn', 'Biegnij za ' + PRICE + ' ★');
          play.type = 'button'; play.disabled = poor;
          play.onclick = function () { if (!ctx.spend(PRICE, 'bieg')) { build(); return; } start(); };
          card.appendChild(play);
          if (poor) {
            var pm = mk('p', 'ng-poor');
            pm.innerHTML = 'Brakuje ' + (PRICE - ctx.balance()) + ' ★. Zdobądź je w <a href="/matma/">Matmie</a>, <a href="/angielski/">Angielskim</a> albo <a href="/polski/">Polskim</a>.';
            card.appendChild(pm);
          }
        }
        build();
      }
      function start() {
        closeOverlay(); closePanel();
        seedTrees(); newRun();
        save.runs++; ctx.save(save);
        state = 'run';
      }
      function openPause() {
        if (state !== 'run' || R.down) return;
        state = 'pause';
        var card = openOverlay();
        card.appendChild(mk('h2', '', 'Przerwa'));
        card.appendChild(mk('p', '', Math.floor(R.dist) + ' m · monety: ' + R.coins));
        var go = mk('button', 'ng-btn', 'Biegnij dalej'); go.type = 'button';
        go.onclick = function () { closeOverlay(); state = 'run'; };
        card.appendChild(go);
        var row = mk('div', 'ts-row'), end = mk('button', 'ng-btn sec', 'Zakończ bieg'); end.type = 'button';
        end.onclick = function () { closeOverlay(); state = 'run'; finish(); };
        row.appendChild(end); card.appendChild(row);
      }
      function commit() {
        if (!R || R.ended) return false;
        R.ended = true;
        var m = Math.floor(R.dist), rec = m > save.best;
        if (rec) save.best = m;
        save.coins += R.coins; ctx.save(save);
        if (R.coins) ctx.stat('coins', R.coins);
        if (m) ctx.stat('dist', m);
        ctx.stat('best', m, 'max');
        if (R.coins >= 100) ctx.sticker('c100');
        return rec;
      }
      function finish() {
        var rec = commit(), m = Math.floor(R.dist);
        state = 'over';
        var lines = ['Monety: ' + R.coins + ' (razem ' + save.coins + ')'];
        var next = SKINS.filter(function (s) { return !save.own[s.id]; })[0];
        if (next) lines.push({ text: save.coins >= next.price ? next.name + ' czeka! Masz już dość monet.' : next.name + ' dołączy za ' + next.price + ' monet.', muted: true });
        if (!rec && save.best) lines.push({ text: 'Rekord: ' + save.best + ' m', muted: true });
        panel = ctx.panel({
          big: rec ? '🏆' : '🏁', title: m + ' m' + (rec ? ' · rekord!' : ''), lines: lines, medals: true, price: PRICE, button: 'Jeszcze raz', note: 'bieg',
          onPlay: function () { panel = null; start(); },
          secondary: [{ label: 'Biegacze', onClick: function () { panel = null; showMenu(); } }, { label: 'Wróć do gier', onClick: function () { panel = null; ctx.exit(); } }]
        });
      }

      // ---------- input: a tap on the left / right side, or a short swipe ----------
      var ptr = null;
      function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
      function onDown(e) {
        if (e.button > 0 || state !== 'run') return;
        e.preventDefault();
        var p = pos(e);
        if (p[0] / S > LW - 52 && p[1] / S < 52) { openPause(); return; }
        ptr = { id: e.pointerId, x: p[0], y: p[1], done: false };
      }
      function onMove(e) {
        if (!ptr || e.pointerId !== ptr.id || ptr.done) return;
        var q = pos(e), dx = q[0] - ptr.x, dy = q[1] - ptr.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
        ptr.done = true;
        if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1); else if (dy < 0) jump(); else slide();
      }
      function onUp(e) {
        if (!ptr || e.pointerId !== ptr.id) return;
        if (!ptr.done) move(ptr.x > Wd / 2 ? 1 : -1);
        ptr = null;
      }
      function onCancel() { ptr = null; }
      function onKey(e) {
        if (state !== 'run' || e.repeat) return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); move(-1); }
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); move(1); }
        else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); jump(); }
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); slide(); }
        else if (e.code === 'Escape' || e.code === 'KeyP') openPause();
      }
      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);

      var raf = 0, last = 0, alive = true;
      function frame(ts) {
        raf = requestAnimationFrame(frame);
        var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
        last = ts;
        var total = dt * timeScale;
        while (total > 1e-6) { var st = Math.min(total, 0.025); update(st); total -= st; }
        draw();
      }
      function startLoop() { if (!raf && alive) { last = 0; raf = requestAnimationFrame(frame); } }
      function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

      var ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();
      startLoop();
      showMenu();

      if (window.NG_DEBUG) window.NG_DEBUG.sciezki = {
        run: function () { return R; }, state: function () { return state; }, save: function () { return save; },
        start: start, move: move, jump: jump, slide: slide, TYPE: TYPE, god: function (on) { god = on !== false; }, speed: function (k) { timeScale = k == null ? 1 : k; },
        step: function (sec) { for (var t = 0; t < sec; t += 0.025) update(0.025); draw(); },
        // jump the run to a distance (e.g. into another land: goto(n * 500 + 100)); clears what lies ahead
        // set the order of the lands for this run (indexes into THEMES)
        order: function (a) { if (!R) start(); R.order = a; seedTrees(R.dist); },
        goto: function (d) {
          if (!R) start();
          R.dist = d; R.zone = Math.floor(d / ZONE); R.obj = []; R.free = [-1, 0, 1]; R.lastWall = true; R.nextS = d + 30; R.nextPlat = d + 200;
          R.y = 0; R.vy = 0; R.fl = 0; seedTrees(d); fill(); draw();
        },
        // put a ramp with a raised thing this many metres ahead (on any path it picks)
        ramp: function (ahead) {
          var a = ahead == null ? 25 : ahead;
          R.obj = R.obj.filter(function (o) { return o.s < R.dist + a - 3 && o.k !== 'plat'; });
          R.nextS = R.dist + a; R.nextPlat = 0; R.free = [-1, 0, 1]; fill(); draw();
          return R.obj.filter(function (o) { return o.k === 'plat'; })[0];
        },
        bends: function (zn) { return bendsOf(zn == null ? Math.floor(R.dist / ZONE) : zn); }, curve: function () { return curve; },
        themes: THEMES.map(function (t) { return t.name; }), drawRunner: drawRunner, SKINS: SKINS
      };

      return {
        busy: function () { return state === 'run' && !!R && !R.down; },   // a 'back' swipe during a run only pauses (see index.html)
        hold: openPause,
        pause: function () { openPause(); stopLoop(); draw(); },
        resume: function () { startLoop(); },
        destroy: function () {
          alive = false;
          stopLoop();
          if (R && (state === 'run' || state === 'pause')) commit();
          ro.disconnect();
          cv.removeEventListener('pointerdown', onDown);
          cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp);
          cv.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('keydown', onKey);
          closeOverlay(); closePanel();
          cv.remove(); css.remove();
        }
      };
    }
  });
})();
