/*
 * Restauracje: Lodziarnia Sopelek. A module for games/restauracje.js (the contract is described there).
 * Nothing is baked here; it is all about a steady hand.
 *   Gałki: rub the scoop in a tub until the ball fills the ring, let go; flavours go from the bottom up as on the ticket.
 *   Polewa: hold a bottle and let go when the needle is in the frame (skipped when the order has no sauce).
 *   Dekoracje: paint sprinkles with a finger, put cherries, wafers, blueberries, strawberry pieces and gummies on by count.
 *   Napoje (from DRINKS[0].at shifts): some guests order a drink instead: a fruit shake, a slushie or an iced coffee.
 *     Pick the cup, then pour (hold a tank or jug until the drink reaches the dashed line; a shake: drop fruit into
 *     the blender, hold it to blend, hold it again to pour), then add ice, whipped cream, a straw, an umbrella.
 * The cone / cup and the drink cup can always be put back: "↺" steps back one step at a time.
 * Time shows as melting: slow ice cream starts to drip, which only costs "Czas" stars.
 * Coordinates of an ice cream: origin = the middle of the rim of the cone or cup, unit = the scoop radius r.
 * The cone / cup is drawn after the scoops, so its rim hides the bottom of the first scoop.
 * Coordinates of a drink: origin = the middle of the rim of the cup, unit r (CUPS).
 */
(function () {
  'use strict';
  if (!window.NG || !NG.restauracje) return;
  var H = NG.restauracje.H, INK = H.INK, MUTED = H.MUTED, GOLD = H.GOLD, GREEN = H.GREEN, REDUCED = H.REDUCED;
  var clamp = H.clamp, rnd = H.rnd, rint = H.rint, pick = H.pick, shuffle = H.shuffle, mix = H.mix;
  var rr = H.rr, ink = H.ink, circle = H.circle, txt = H.txt;

  var SCOOP_OK = 0.16, MAX_SCOOPS = 4, POUR_S = 1.7, SAUCE_C = 0.5, SAUCE_Z = 0.14, SPR_N = 22, SPR_MAX = 60;
  var FLAV = [
    { k: 'wan', n: 'wanilia', c: '#fff1c2', at: 0 }, { k: 'cze', n: 'czekolada', c: '#8f5e3c', at: 0 }, { k: 'tru', n: 'truskawka', c: '#f78fa8', at: 0 },
    { k: 'mie', n: 'mięta', c: '#9be3c3', at: 1 }, { k: 'cyt', n: 'cytryna', c: '#fbe45a', at: 2 }, { k: 'jag', n: 'jagoda', c: '#9a86e6', at: 4 },
    { k: 'kar', n: 'karmel', c: '#e6a85c', at: 6 }, { k: 'pis', n: 'pistacja', c: '#bcd67c', at: 8 }
  ];
  var SAUCE = [{ k: 'scz', n: 'polewa czekoladowa', s: 'czekolada', c: '#5a3620', at: 0 }, { k: 'str', n: 'polewa truskawkowa', s: 'truskawka', c: '#e0457b', at: 3 }, { k: 'ska', n: 'polewa karmelowa', s: 'karmel', c: '#d98a2b', at: 5 }];
  var EXTRA = [
    { k: 'wis', n: 'wisienka', at: 0 }, { k: 'pos', n: 'posypka', at: 1 }, { k: 'waf', n: 'wafelek', at: 2 }, { k: 'bor', n: 'borówki', at: 3 },
    { k: 'trk', n: 'kawałki truskawek', s: 'truskawki', at: 4 }, { k: 'zel', n: 'żelki', at: 6 }
  ];
  // drinks: a guest orders one instead of ice cream (DRINK_P of the orders once unlocked)
  var DRINKS = [{ k: 'shake', n: 'shake owocowy', at: 1 }, { k: 'slush', n: 'slushie', at: 3 }, { k: 'kawa', n: 'kawa mrożona', at: 5 }];
  FLAV.forEach(function (x) { x.t = 'f'; }); SAUCE.forEach(function (x) { x.t = 's'; }); EXTRA.forEach(function (x) { x.t = 'e'; }); DRINKS.forEach(function (x) { x.t = 'd'; });
  var ALL = FLAV.concat(SAUCE).concat(EXTRA).concat(DRINKS), BY = {}; ALL.forEach(function (x) { BY[x.k] = x; });
  var SPR_COL = ['#e2533f', '#3f86d8', '#f2b51d', '#3fae5f', '#b565c9', '#fff'];
  var GUM_COL = ['#ff4d5e', '#ffad1f', '#3fbf5f', '#ffe03a', '#b45cf0'];
  var VH = { rozek: 2.5, kubek: 1.35 };
  function open(list, shifts) { return list.filter(function (x) { return shifts >= x.at; }); }
  function isDr(x) { return !!x && x.kind === 'drink'; }
  // fruit for the shake (c: the fruit, sc: its colour in a milky shake); slushie syrups and the coffee jugs
  var FRUIT = [{ k: 'tru', n: 'truskawka', sc: '#f99ab0' }, { k: 'ban', n: 'banan', sc: '#ffe9a6' }, { k: 'bor', n: 'borówki', sc: '#ad95ea' }, { k: 'man', n: 'mango', sc: '#ffc566' }];
  var FRB = {}; FRUIT.forEach(function (x) { FRB[x.k] = x; });
  var LIQ = {
    sTr: { n: 'truskawka', c: '#ff4f6d' }, sCy: { n: 'cytryna', c: '#ffe14d' }, sNi: { n: 'jagoda', c: '#4f8df0' }, sJa: { n: 'jabłko', c: '#7ed35a' },
    kaw: { n: 'kawa', c: '#8a5632' }, mle: { n: 'mleko', c: '#f4e6cc' }
  };
  var SLUSH = ['sTr', 'sCy', 'sNi', 'sJa'], COFFEE = ['kaw', 'mle'];
  var DTOP = [{ k: 'lod', n: 'lód' }, { k: 'bit', n: 'bita śmietana', s: 'śmietana' }, { k: 'slo', n: 'słomka' }, { k: 'par', n: 'parasolka' }];
  var DTB = {}; DTOP.forEach(function (x) { DTB[x.k] = x; });
  // cups: half-widths at the rim and at the bottom, height, glass bottom; a foot, a dome lid or a handle
  var CUPS = {
    shake: { wt: 1.05, wb: 0.6, h: 2.4, base: 0.22, foot: 0.5 },
    slush: { wt: 1.0, wb: 0.72, h: 2.6, base: 0.12, lid: 1 },
    kawa: { wt: 0.84, wb: 0.78, h: 2.7, base: 0.24, handle: 1 }
  };
  var D_UP = 2.2, MAXF = 1.15, FILL_Z = 0.07, POUR_D = 3.2, BLEND_S = 1.6, DRINK_P = 0.3, MAX_ICE = 6, MAX_FRUIT = 3;
  function cupDown(k) { var c = CUPS[k]; return c.h + (c.foot || 0); }

  // =====================================================================
  // Drawing
  // =====================================================================
  // scoop circles, bottom first: [{ x, y, r }] in px for radius r. The first scoop sits down in the cone's mouth
  // (deeper in a cup); the vessel is drawn over it, so its rim covers the scoop's bottom.
  function iceGeo(scoops, r, v) {
    var out = [], sink = v === 'kubek' ? 0.3 : 0.5;
    scoops.forEach(function (s, i) {
      var ri = r * clamp(s.size == null ? 1 : s.size, 0.5, 1.4);
      out.push({ x: i ? (i % 2 ? 0.1 : -0.1) * r : 0, y: i ? out[i - 1].y - out[i - 1].r * 0.62 - ri * 0.62 : -ri * sink, r: ri });
    });
    return out;
  }
  function drawVessel(g, v, r) {
    var lw = Math.max(1.2, r * 0.07);
    if (v === 'kubek') {
      g.beginPath(); g.moveTo(-r * 1.1, 0); g.lineTo(r * 1.1, 0); g.lineTo(r * 0.82, r * 1.35); g.lineTo(-r * 0.82, r * 1.35); g.closePath();
      g.fillStyle = '#bfe3ff'; g.fill(); g.save(); g.clip();
      g.fillStyle = '#fff'; for (var i = -3; i <= 3; i += 2) g.fillRect(i * r * 0.3 - r * 0.15, 0, r * 0.3, r * 1.4);
      g.restore();
      g.beginPath(); g.moveTo(-r * 1.1, 0); g.lineTo(r * 1.1, 0); g.lineTo(r * 0.82, r * 1.35); g.lineTo(-r * 0.82, r * 1.35); g.closePath(); ink(g, lw);
      rr(g, -r * 1.2, -r * 0.12, r * 2.4, r * 0.26, r * 0.1); g.fillStyle = '#7fc3f5'; g.fill(); ink(g, lw);
    } else {
      g.beginPath(); g.moveTo(-r * 0.9, 0); g.lineTo(r * 0.9, 0); g.lineTo(0, r * 2.5); g.closePath();
      g.fillStyle = '#e9b872'; g.fill(); g.save(); g.clip();
      g.strokeStyle = '#c98f45'; g.lineWidth = Math.max(1, r * 0.05);
      for (var k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(k * r * 0.34, 0); g.lineTo(k * r * 0.34 + r * 1.4, r * 2.6); g.moveTo(k * r * 0.34, 0); g.lineTo(k * r * 0.34 - r * 1.4, r * 2.6); g.stroke(); }
      g.restore();
      g.beginPath(); g.moveTo(-r * 0.9, 0); g.lineTo(r * 0.9, 0); g.lineTo(0, r * 2.5); g.closePath(); ink(g, lw);
      rr(g, -r * 1.0, -r * 0.14, r * 2.0, r * 0.3, r * 0.12); g.fillStyle = '#f2c98a'; g.fill(); ink(g, lw);
    }
  }
  function drawScoop(g, x, y, r, col) {
    var lw = Math.max(1.2, r * 0.07);
    [0.12, 0.31, 0.5, 0.69, 0.88].forEach(function (a) { circle(g, x + Math.cos(a * Math.PI) * r * 0.88, y + Math.sin(a * Math.PI) * r * 0.74, r * 0.27); g.fillStyle = col; g.fill(); ink(g, lw); });
    circle(g, x, y, r); g.fillStyle = col; g.fill(); ink(g, lw);
    g.beginPath(); g.arc(x, y, r * 0.68, Math.PI * 1.12, Math.PI * 1.45); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = lw * 1.3; g.lineCap = 'round'; g.stroke();
  }
  function drawSauce(g, c, col, amt) {
    if (!(amt > 0.01)) return;
    var depth = c.r * (0.3 + 1.0 * clamp(amt, 0, 1)), n = 6, i, lw = Math.max(1, c.r * 0.06);
    g.save(); circle(g, c.x, c.y, c.r - lw * 0.6); g.clip();
    g.beginPath(); g.moveTo(c.x - c.r, c.y - c.r - 2); g.lineTo(c.x + c.r, c.y - c.r - 2); g.lineTo(c.x + c.r, c.y - c.r + depth * 0.7);
    for (i = 0; i < n; i++) { var x1 = c.x + c.r - (i + 1) * 2 * c.r / n, xm = c.x + c.r - (i + 0.5) * 2 * c.r / n; g.quadraticCurveTo(xm, c.y - c.r + depth * (i % 2 ? 0.75 : 1.3), x1, c.y - c.r + depth * 0.7); }
    g.closePath(); g.fillStyle = col; g.fill(); ink(g, lw);
    g.restore();
  }
  // one extra at (0,0); s = its size; v = the colour of a gummy
  function drawExtra(g, k, s, v) {
    var lw = Math.max(1, s * 0.16), i;
    if (k === 'trk') {   // a piece of strawberry, cut lengthwise
      g.beginPath(); g.moveTo(0, s * 0.95); g.bezierCurveTo(-s * 1.15, s * 0.15, -s * 0.85, -s * 0.95, 0, -s * 0.75); g.bezierCurveTo(s * 0.85, -s * 0.95, s * 1.15, s * 0.15, 0, s * 0.95); g.closePath();
      g.fillStyle = '#e2384d'; g.fill(); ink(g, lw);
      g.beginPath(); g.moveTo(0, s * 0.62); g.bezierCurveTo(-s * 0.78, 0, -s * 0.55, -s * 0.62, 0, -s * 0.48); g.bezierCurveTo(s * 0.55, -s * 0.62, s * 0.78, 0, 0, s * 0.62); g.closePath();
      g.fillStyle = '#ff9fb0'; g.fill();
      g.beginPath(); g.moveTo(0, -s * 0.35); g.lineTo(0, s * 0.4); g.strokeStyle = '#ffe1e6'; g.lineWidth = s * 0.16; g.lineCap = 'round'; g.stroke();
      g.fillStyle = '#ffe36b'; [[-0.62, -0.42], [0.62, -0.42], [-0.7, 0.12], [0.7, 0.12], [-0.34, 0.6], [0.34, 0.6]].forEach(function (p) { g.beginPath(); g.ellipse(p[0] * s, p[1] * s, s * 0.07, s * 0.11, p[0] * 0.6, 0, 7); g.fill(); });
      return;
    }
    if (k === 'zel') {   // a gummy bear
      var col = GUM_COL[(v || 0) % GUM_COL.length];
      g.beginPath();
      g.arc(-s * 0.32, -s * 0.78, s * 0.2, 0, 7); g.moveTo(s * 0.52, -s * 0.78); g.arc(s * 0.32, -s * 0.78, s * 0.2, 0, 7);
      g.moveTo(s * 0.45, -s * 0.5); g.arc(0, -s * 0.5, s * 0.45, 0, 7);
      g.moveTo(s * 0.55, s * 0.3); g.ellipse(0, s * 0.3, s * 0.55, s * 0.62, 0, 0, 7);
      [[-0.6, 0.05], [0.6, 0.05], [-0.4, 0.85], [0.4, 0.85]].forEach(function (p) { g.moveTo(p[0] * s + s * 0.22, p[1] * s); g.arc(p[0] * s, p[1] * s, s * 0.22, 0, 7); });
      g.fillStyle = col; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
      // the body again on top, so the inner outlines do not show
      g.beginPath(); g.arc(0, -s * 0.5, s * 0.45 - lw * 0.5, 0, 7); g.moveTo(s * 0.5, s * 0.3); g.ellipse(0, s * 0.3, s * 0.55 - lw * 0.5, s * 0.62 - lw * 0.5, 0, 0, 7); g.fillStyle = col; g.fill();
      g.beginPath(); g.ellipse(-s * 0.16, -s * 0.62, s * 0.1, s * 0.16, -0.5, 0, 7); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      g.beginPath(); g.ellipse(-s * 0.2, s * 0.12, s * 0.1, s * 0.22, -0.3, 0, 7); g.fill();
      return;
    }
    if (k === 'wis') {
      g.beginPath(); g.moveTo(0, -s * 0.8); g.quadraticCurveTo(s * 0.3, -s * 2, s * 1.1, -s * 2.1); g.strokeStyle = '#2a8a56'; g.lineWidth = lw * 1.2; g.lineCap = 'round'; g.stroke();
      circle(g, 0, 0, s); g.fillStyle = '#d8433b'; g.fill(); ink(g, lw);
      circle(g, -s * 0.35, -s * 0.35, s * 0.22); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
    } else if (k === 'waf') {
      rr(g, -s * 0.45, -s * 2.6, s * 0.9, s * 3.4, s * 0.2); g.fillStyle = '#e9b872'; g.fill(); ink(g, lw);
      g.strokeStyle = '#c98f45'; g.lineWidth = lw * 0.8; for (i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-s * 0.45, -s * 2.1 + i * s * 0.7); g.lineTo(s * 0.45, -s * 2.1 + i * s * 0.7); g.stroke(); }
    } else if (k === 'bor') {
      circle(g, 0, 0, s); g.fillStyle = '#4b5fc4'; g.fill(); ink(g, lw);
      circle(g, 0, -s * 0.15, s * 0.32); g.fillStyle = '#2f3f95'; g.fill();
    } else if (k === 'pos') {
      [[-0.7, -0.3, 0.4, 0], [0.5, -0.6, -0.5, 1], [0.1, 0.5, 1.1, 2], [-0.5, 0.7, -0.2, 3], [0.8, 0.4, 0.8, 4]].forEach(function (p) { sprinkle(g, p[0] * s, p[1] * s, s * 0.9, p[3], p[2]); });
    }
  }
  function sprinkle(g, x, y, r, c, a) {
    g.save(); g.translate(x, y); g.rotate(a); rr(g, -r * 0.5, -r * 0.17, r, r * 0.34, r * 0.17); g.fillStyle = SPR_COL[c % SPR_COL.length]; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(0.6, r * 0.12); g.stroke(); g.restore();
  }
  var EX_S = { wis: 0.3, waf: 0.26, bor: 0.2, trk: 0.24, zel: 0.24 };
  /*
   * spec: { vessel, scoops: [{ k, size, t0 }], sauce: { k, amt }, sprinkles: [{ x, y, c, a }], extras: [{ k, x, y, rot, c }] }
   * opt: now (for the drop animation), melt 0..1, mark (index of the scoop to point at)
   * Order: scoops (with sauce and sprinkles), then the cone / cup over the bottom of the first scoop, then the toppings.
   */
  function drawIce(g, x, y, r, spec, opt) {
    opt = opt || {};
    var G = iceGeo(spec.scoops, r, spec.vessel), top = G[G.length - 1];
    g.save(); g.translate(x, y);
    G.forEach(function (c, i) {
      var s = spec.scoops[i], dy = 0;
      if (s.t0 != null && opt.now != null && !REDUCED) { var a = (opt.now - s.t0) / 0.25; if (a < 1) dy = -(1 - a * a) * r * 2.2; }
      drawScoop(g, c.x, c.y + dy, c.r, BY[s.k].c);
      if (opt.mark === i) { g.beginPath(); g.moveTo(c.x - c.r * 1.25, c.y); g.lineTo(c.x - c.r * 1.7, c.y - c.r * 0.32); g.lineTo(c.x - c.r * 1.7, c.y + c.r * 0.32); g.closePath(); g.fillStyle = GOLD; g.fill(); ink(g, Math.max(1, r * 0.06)); }
    });
    if (top && spec.sauce && spec.sauce.k) drawSauce(g, top, BY[spec.sauce.k].c, spec.sauce.amt);
    spec.sprinkles.forEach(function (p) { sprinkle(g, p.x * r, p.y * r, r * 0.2, p.c, p.a); });
    drawVessel(g, spec.vessel, r);
    if (opt.melt > 0 && G.length) {   // drips down the cone
      g.fillStyle = BY[spec.scoops[0].k].c;
      [[-0.5, 1], [0.35, 0.7], [0.62, 0.4]].forEach(function (d) { var len = r * 0.9 * opt.melt * d[1]; if (len < 2) return; rr(g, d[0] * r - r * 0.1, r * 0.05, r * 0.2, len, r * 0.1); g.fill(); ink(g, Math.max(1, r * 0.05)); });
    }
    spec.extras.forEach(function (e) { g.save(); g.translate(e.x * r, e.y * r); if (e.rot) g.rotate(e.rot); drawExtra(g, e.k, EX_S[e.k] * r, e.c); g.restore(); });
    g.restore();
    return G;
  }
  // the ordered ice cream as a tidy picture
  // counted toppings sit in a ring around the top scoop, each kind around its own angle so they do not cover each other
  var RING = { bor: -Math.PI / 2, trk: -Math.PI * 0.8, zel: -Math.PI * 0.2 };
  function specOf(o) {
    var sp = { vessel: o.vessel, scoops: o.scoops.map(function (k) { return { k: k, size: 1 }; }), sauce: { k: o.sauce, amt: o.sauce ? SAUCE_C : 0 }, sprinkles: [], extras: [] };
    var G = iceGeo(sp.scoops, 1, o.vessel), top = G[G.length - 1], i;
    o.extras.forEach(function (e) {
      if (e.k === 'pos') for (i = 0; i < 14; i++) { var a = Math.PI + (i + 0.5) / 14 * Math.PI, d = 0.3 + 0.55 * ((i * 7) % 5) / 5; sp.sprinkles.push({ x: top.x + Math.cos(a) * d, y: top.y + Math.sin(a) * d, c: i, a: i * 1.3 }); }
      else if (e.k === 'wis') sp.extras.push({ k: 'wis', x: top.x, y: top.y - top.r * 0.98 });
      else if (e.k === 'waf') sp.extras.push({ k: 'waf', x: top.x + 0.62, y: top.y - 0.55, rot: 0.5 });
      else {
        var spread = e.k === 'bor' ? 0.75 : 0.5, rad = e.k === 'bor' ? 0.6 : 0.68;
        for (i = 0; i < e.n; i++) { var b = RING[e.k] + (i - (e.n - 1) / 2) * spread; sp.extras.push({ k: e.k, x: top.x + Math.cos(b) * rad, y: top.y + Math.sin(b) * rad + 0.2, c: i, rot: e.k === 'trk' ? (i % 2 ? 0.4 : -0.4) : 0 }); }
      }
    });
    return sp;
  }
  function specIt(o, it) { return { vessel: it.vessel || o.vessel, scoops: it.scoops, sauce: it.sauce, sprinkles: it.sprinkles, extras: it.extras }; }
  // radius and origin so that the ice cream fits the box (x, y, w, h); returns { r, x, y }
  function fitIce(spec, x, y, w, h, maxScoops) {
    var n = Math.max(spec.scoops.length, maxScoops || 0), up = 0.5 + 1 + (n - 1) * 1.24 + 1.0, down = VH[spec.vessel];
    var r = Math.min(h / (up + down), w / 2.9);
    return { r: r, x: x + w / 2, y: y + (h - (up + down) * r) / 2 + up * r };
  }
  function drawOrderIce(g, o, w, h) {
    var pad = Math.max(4, h * 0.06), sp = specOf(o), f = fitIce(sp, pad, pad, w * 0.42, h - pad * 2);
    drawIce(g, f.x, f.y, f.r, sp);
    var rows = o.extras, n = rows.length, x0 = w * 0.5, cw = w - x0 - pad, rowH = Math.min((h - pad * 2) / Math.max(2, n), h * 0.36), y0 = h / 2 - rowH * n / 2;
    rows.forEach(function (e, j) {
      var cy = y0 + rowH * (j + 0.5), ir = Math.min(rowH * 0.3, cw * 0.16);
      g.save(); g.translate(x0 + ir + 2, cy + (e.k === 'waf' ? ir * 0.9 : e.k === 'wis' ? ir * 0.3 : 0)); if (e.k === 'waf') g.rotate(0.5); drawExtra(g, e.k, e.k === 'waf' ? ir * 0.5 : e.k === 'pos' ? ir * 1.1 : ir * 0.8); g.restore();
      if (e.k !== 'pos') txt(g, '×' + e.n, x0 + ir * 2 + 6, cy + 1, Math.min(rowH * 0.62, cw * 0.36), INK, 'left');
    });
  }
  function drawOrder(g, o, w, h) { if (isDr(o)) drawOrderDrink(g, o, w, h); else drawOrderIce(g, o, w, h); }

  // ---------- drinks ----------
  // the average of '#rrggbb' colours
  function avgCol(list) {
    var s = [0, 0, 0];
    list.forEach(function (c) { for (var i = 0; i < 3; i++) s[i] += parseInt(c.slice(1 + i * 2, 3 + i * 2), 16); });
    return '#' + s.map(function (v) { var h = Math.round(v / list.length).toString(16); return h.length < 2 ? '0' + h : h; }).join('');
  }
  function shakeCol(fruits) { return fruits && fruits.length ? avgCol(fruits.map(function (k) { return FRB[k].sc; })) : '#fbf3e4'; }
  function liqCol(k, sp) { return k === 'shk' ? shakeCol(sp.fruits) : LIQ[k].c; }
  function cupPath(g, c, r, ins) {
    var bot = ins ? c.h - c.base : c.h, wb = c.wt + (c.wb - c.wt) * bot / c.h;
    ins = ins || 0;
    g.beginPath(); g.moveTo(-(c.wt - ins) * r, 0); g.lineTo((c.wt - ins) * r, 0); g.lineTo((wb - ins) * r, bot * r); g.lineTo(-(wb - ins) * r, bot * r); g.closePath();
  }
  // y (px, from the rim) of the drink's top when the cup is filled to f (1 = the full line)
  function fillY(c, r, f) { var yb = c.h - c.base, yF = c.h * 0.15; return (yb - clamp(f, 0, MAXF) * (yb - yF)) * r; }
  function drinkTotal(layers) { var t = 0; layers.forEach(function (L) { t += L.h; }); return t; }
  function drawCream(g, r, c) {
    var w = c.wt * r * 0.98, lw = Math.max(1.2, r * 0.06);
    [[-0.08, 1, 0.3], [-0.42, 0.74, 0.27], [-0.7, 0.46, 0.22]].forEach(function (t) {
      g.beginPath(); g.ellipse(0, t[0] * r, w * t[1], t[2] * r, 0, 0, 7); g.fillStyle = '#fffaf0'; g.fill(); ink(g, lw);
    });
    g.beginPath(); g.moveTo(-r * 0.2, -r * 0.84); g.quadraticCurveTo(-r * 0.05, -r * 1.25, r * 0.22, -r * 1.12); g.quadraticCurveTo(r * 0.12, -r * 0.95, r * 0.2, -r * 0.84); g.closePath();
    g.fillStyle = '#fffaf0'; g.fill(); ink(g, lw);
    g.beginPath(); g.arc(0, -r * 0.42, w * 0.5, Math.PI * 1.1, Math.PI * 1.4); g.strokeStyle = 'rgba(29,47,111,.25)'; g.lineWidth = lw; g.stroke();
  }
  function drawUmbrella(g, x, y, r) {
    var lw = Math.max(1.2, r * 0.06), tx = x - r * 0.5, ty = -r * 1.45;
    g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.strokeStyle = INK; g.lineWidth = r * 0.1 + 1.5; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#e9b872'; g.lineWidth = r * 0.1 - 0.5; g.stroke();
    g.save(); g.translate(tx, ty); g.rotate(-0.38);
    g.beginPath(); g.moveTo(-r * 0.8, r * 0.1); g.quadraticCurveTo(0, -r * 0.85, r * 0.8, r * 0.1);
    for (var i = 0; i < 4; i++) { var x1 = r * 0.8 - (i + 1) * r * 0.4; g.quadraticCurveTo(x1 + r * 0.2, -r * 0.06, x1, r * 0.1); }
    g.closePath(); g.fillStyle = '#ff8fb1'; g.fill(); ink(g, lw);
    g.beginPath(); g.moveTo(0, -r * 0.36); g.lineTo(-r * 0.4, r * 0.1); g.moveTo(0, -r * 0.36); g.lineTo(r * 0.4, r * 0.1); g.strokeStyle = '#fff'; g.lineWidth = lw * 1.4; g.stroke();
    circle(g, 0, -r * 0.4, r * 0.08); g.fillStyle = '#ffe14d'; g.fill(); ink(g, lw * 0.8);
    g.restore();
  }
  function drawStraw(g, r, c) {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(r * 0.1, (c.h - 0.5) * r); g.lineTo(r * 0.55, -r * 1.5); g.lineTo(r * 1.0, -r * 1.85);
    g.strokeStyle = INK; g.lineWidth = r * 0.24 + 2; g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = r * 0.24 - 1; g.stroke();
    g.setLineDash([r * 0.2, r * 0.2]); g.strokeStyle = '#ff5a7a'; g.lineCap = 'butt'; g.stroke(); g.setLineDash([]);
    g.restore();
  }
  /*
   * spec: { cup, layers: [{ k, h }] (bottom first, h in cups), fruits (the shake's colour), ice, cream, straw, par }
   * opt: guide: [{ f, ok }] dashed lines to fill to
   */
  function drawDrink(g, x, y, r, sp, opt) {
    opt = opt || {};
    var c = CUPS[sp.cup], lw = Math.max(1.2, r * 0.07), tot = drinkTotal(sp.layers), i;
    g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round';
    if (sp.straw) drawStraw(g, r, c);
    if (c.handle) {
      g.beginPath(); g.moveTo(c.wt * r * 0.95, r * 0.5); g.bezierCurveTo((c.wt + 0.8) * r, r * 0.4, (c.wt + 0.8) * r, r * 2.1, c.wb * r * 0.97, r * 2.05);
      g.strokeStyle = INK; g.lineWidth = r * 0.3 + 3; g.stroke(); g.strokeStyle = '#e3f3ff'; g.lineWidth = r * 0.3 - 1; g.stroke();
    }
    if (c.foot) {
      rr(g, -r * 0.13, (c.h - 0.05) * r, r * 0.26, c.foot * 0.8 * r, r * 0.05); g.fillStyle = '#e3f3ff'; g.fill(); ink(g, lw * 0.8);
      g.beginPath(); g.ellipse(0, (c.h + c.foot * 0.8) * r, r * 0.68, r * 0.14, 0, 0, 7); g.fillStyle = '#e3f3ff'; g.fill(); ink(g, lw * 0.8);
    }
    cupPath(g, c, r, 0); g.fillStyle = '#eef8ff'; g.fill();
    g.save(); cupPath(g, c, r, 0.08); g.clip();
    var f0 = 0;
    sp.layers.forEach(function (L) {
      if (!(L.h > 0.002)) return;
      var a = fillY(c, r, f0), b = fillY(c, r, f0 + L.h);
      g.fillStyle = liqCol(L.k, sp); g.fillRect(-2 * r, b, 4 * r, a - b + 1); f0 += L.h;
    });
    var ty = fillY(c, r, tot), yb = (c.h - c.base) * r;
    if (tot > 0.01) {
      if (sp.cup === 'slush') { g.fillStyle = 'rgba(255,255,255,.6)'; for (i = 0; i < 24; i++) { circle(g, ((i * 37) % 23 / 23 * 2 - 1) * r * 0.9, ty + ((i * 53) % 29) / 29 * (yb - ty), r * 0.055); g.fill(); } }
      else if (sp.cup === 'shake') { g.fillStyle = 'rgba(255,255,255,.4)'; for (i = 0; i < 9; i++) { circle(g, ((i * 41) % 19 / 19 * 2 - 1) * r * 0.6, ty + r * 0.15 + ((i * 29) % 13) / 13 * (yb - ty - r * 0.2), r * 0.045); g.fill(); } }
      g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-2 * r, ty, 4 * r, r * 0.08);
    }
    // ice cubes float at the top of the drink (or lie at the bottom of an empty cup)
    for (i = 0; i < (sp.ice || 0); i++) {
      var row = Math.floor(i / 3), n3 = Math.min(3, sp.ice - row * 3), col = i % 3;
      var cx = (col - (n3 - 1) / 2) * r * 0.5 + (row % 2 ? r * 0.12 : 0), cy = tot > 0.08 ? ty + r * (0.12 + row * 0.42) : yb - r * (0.22 + row * 0.4);
      g.save(); g.translate(cx, cy); g.rotate(i % 2 ? 0.25 : -0.2); rr(g, -r * 0.2, -r * 0.2, r * 0.4, r * 0.4, r * 0.08);
      g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); g.strokeStyle = 'rgba(29,47,111,.6)'; g.lineWidth = Math.max(1, lw * 0.6); g.stroke(); g.restore();
    }
    if (opt.guide) opt.guide.forEach(function (q) {
      var gy = fillY(c, r, q.f);
      g.setLineDash([r * 0.18, r * 0.12]); g.beginPath(); g.moveTo(-2 * r, gy); g.lineTo(2 * r, gy); g.strokeStyle = q.ok ? GREEN : GOLD; g.lineWidth = Math.max(2.5, r * 0.08); g.lineCap = 'butt'; g.stroke(); g.setLineDash([]);
    });
    g.restore();
    cupPath(g, c, r, 0); ink(g, lw);
    g.beginPath(); g.moveTo(-(c.wt - 0.25) * r, r * 0.35); g.lineTo(-(c.wb - 0.2) * r, (c.h - 0.4) * r); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = r * 0.12; g.stroke();
    if (opt.guide) opt.guide.forEach(function (q) {   // little arrows outside the glass too
      var gy = fillY(c, r, q.f), gx = -(c.wt + (c.wb - c.wt) * gy / (c.h * r)) * r - r * 0.12;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - r * 0.3, gy - r * 0.17); g.lineTo(gx - r * 0.3, gy + r * 0.17); g.closePath(); g.fillStyle = q.ok ? GREEN : GOLD; g.fill(); ink(g, Math.max(1, lw * 0.7));
    });
    rr(g, -(c.wt + 0.07) * r, -r * 0.08, (c.wt + 0.07) * 2 * r, r * 0.16, r * 0.08); g.fillStyle = '#fff'; g.fill(); ink(g, lw * 0.8);
    if (sp.cream) drawCream(g, r, c);
    if (c.lid) {
      g.beginPath(); g.ellipse(0, -r * 0.04, (c.wt + 0.03) * r, r * 0.95, 0, Math.PI, Math.PI * 2); g.closePath(); g.fillStyle = 'rgba(214,239,255,.3)'; g.fill(); ink(g, lw * 0.8);
      g.beginPath(); g.ellipse(0, -r * 0.04, c.wt * r * 0.7, r * 0.62, 0, Math.PI * 1.15, Math.PI * 1.45); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = r * 0.1; g.stroke();
    }
    if (sp.par) drawUmbrella(g, -c.wt * 0.4 * r, r * 0.25, r);
    g.restore();
  }
  function specDrinkO(o) { return { cup: o.cup, layers: o.layers, fruits: o.fruits, ice: o.ice, cream: o.cream, straw: o.straw, par: o.par }; }
  function specDrinkI(o, it) { return { cup: it.cup || o.cup, layers: it.layers, fruits: it.fruits, ice: it.ice, cream: it.cream, straw: it.straw, par: it.par }; }
  // radius and origin (the rim) so that a drink in this cup fits the box; returns { r, x, y }
  function fitDrink(cup, x, y, w, h) {
    // room for the umbrella on the left and the straw or the handle on the right
    var c = CUPS[cup], down = cupDown(cup), r = Math.min(h / (D_UP + down), w / 3.5);
    return { r: r, x: x + w / 2 + (c.handle ? 0 : r * 0.3), y: y + (h - (D_UP + down) * r) / 2 + D_UP * r };
  }
  // the drink order: the drink on the left; its name, the fruit (a shake) and the ice cubes on the right
  function drawOrderDrink(g, o, w, h) {
    var pad = Math.max(4, h * 0.06), sp = specDrinkO(o), f = fitDrink(o.cup, pad, pad, w * 0.42, h - pad * 2);
    drawDrink(g, f.x, f.y, f.r, sp);
    // the name goes last: the guest's face sits in the top right corner of a ticket
    var x0 = w * 0.47, cw = w - x0 - pad, rows = [];
    if (o.fruits.length) rows.push('fruit');
    if (o.ice) rows.push('ice');
    rows.push('name');
    var n = rows.length, rowH = Math.min((h - pad * 2) / Math.max(2, n), h * 0.36), y0 = h / 2 - rowH * n / 2;
    rows.forEach(function (row, j) {
      var cy = y0 + rowH * (j + 0.5), ir = Math.min(rowH * 0.3, cw * 0.14);
      if (row === 'name') { var nm = BY[o.cup].n; txt(g, nm, x0, cy + 1, Math.min(rowH * 0.6, cw / (nm.length * 0.46)), '#d6457a', 'left'); }
      else if (row === 'fruit') o.fruits.forEach(function (k, i) { g.save(); g.translate(x0 + ir + 2 + i * ir * 2.5, cy); drawFruit(g, k, ir * 0.95); g.restore(); });
      else { g.save(); g.translate(x0 + ir + 2, cy); drawDTop(g, 'lod', ir * 0.85); g.restore(); txt(g, '×' + o.ice, x0 + ir * 2 + 6, cy + 1, Math.min(rowH * 0.62, cw * 0.36), INK, 'left'); }
    });
  }
  // the drink in the pattern card: the picture, and under it the fruit and the ice cubes to count
  function drawDrinkCard(g, o, x, y, w, h, maxR) {
    var rows = (o.fruits.length ? 1 : 0) + (o.ice ? 1 : 0), rh = Math.min(w * 0.3, 44, h * 0.14), f = fitDrink(o.cup, x, y, w, h - rows * rh);
    f.r = Math.min(f.r, maxR || f.r);
    drawDrink(g, f.x, f.y, f.r, specDrinkO(o));
    var ry = y + h - rows * rh + rh / 2, ir = rh * 0.36;
    if (o.fruits.length) { o.fruits.forEach(function (k, i) { g.save(); g.translate(x + w / 2 + (i - (o.fruits.length - 1) / 2) * ir * 2.6, ry); drawFruit(g, k, ir); g.restore(); }); ry += rh; }
    if (o.ice) { g.save(); g.translate(x + w / 2 - ir * 1.2, ry); drawDTop(g, 'lod', ir * 0.9); g.restore(); txt(g, '×' + o.ice, x + w / 2 + ir * 0.2, ry + 1, rh * 0.62, INK, 'left'); }
  }
  // fruit for the blender, at (0,0), about s across
  function drawFruit(g, k, s) {
    var lw = Math.max(1, s * 0.14);
    if (k === 'tru') {
      g.beginPath(); g.moveTo(0, s * 0.95); g.bezierCurveTo(-s * 1.05, s * 0.2, -s * 0.85, -s * 0.7, 0, -s * 0.55); g.bezierCurveTo(s * 0.85, -s * 0.7, s * 1.05, s * 0.2, 0, s * 0.95); g.closePath();
      g.fillStyle = '#e8384f'; g.fill(); ink(g, lw);
      g.fillStyle = '#ffe36b'; [[-0.4, -0.15], [0.35, -0.2], [0, 0.15], [-0.3, 0.45], [0.3, 0.42], [0, -0.38]].forEach(function (p) { g.beginPath(); g.ellipse(p[0] * s, p[1] * s, s * 0.06, s * 0.09, 0, 0, 7); g.fill(); });
      g.beginPath(); for (var i = 0; i < 5; i++) { var a = -Math.PI / 2 + (i - 2) * 0.55; g.moveTo(0, -s * 0.58); g.lineTo(Math.cos(a) * s * 0.5, -s * 0.58 + Math.sin(a) * s * 0.28 + s * 0.12); }
      g.strokeStyle = '#3a9a4f'; g.lineWidth = s * 0.16; g.lineCap = 'round'; g.stroke();
    } else if (k === 'ban') {
      g.beginPath(); g.moveTo(-s * 0.95, -s * 0.45); g.quadraticCurveTo(-s * 0.4, s * 0.85, s * 0.95, -s * 0.2); g.quadraticCurveTo(-s * 0.2, s * 0.35, -s * 0.75, -s * 0.55); g.closePath();
      g.fillStyle = '#ffd93b'; g.fill(); ink(g, lw);
      circle(g, s * 0.95, -s * 0.2, s * 0.08); g.fillStyle = '#6b4a2a'; g.fill();
      rr(g, -s * 1.02, -s * 0.66, s * 0.22, s * 0.2, s * 0.05); g.fillStyle = '#8a6a2a'; g.fill(); ink(g, lw * 0.7);
    } else if (k === 'bor') {
      [[-0.42, 0.25], [0.42, 0.25], [0, -0.35]].forEach(function (p) { g.save(); g.translate(p[0] * s, p[1] * s); drawExtra(g, 'bor', s * 0.48); g.restore(); });
    } else if (k === 'man') {
      g.save(); g.rotate(-0.5);
      g.beginPath(); g.ellipse(0, 0, s * 0.95, s * 0.68, 0, 0, 7); g.fillStyle = '#ffb22e'; g.fill();
      g.save(); g.clip(); circle(g, s * 0.55, -s * 0.45, s * 0.75); g.fillStyle = '#f2663a'; g.fill(); g.restore();
      g.beginPath(); g.ellipse(0, 0, s * 0.95, s * 0.68, 0, 0, 7); ink(g, lw);
      g.beginPath(); g.ellipse(-s * 0.35, -s * 0.25, s * 0.22, s * 0.1, -0.3, 0, 7); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
      g.restore();
      g.beginPath(); g.ellipse(s * 0.5, -s * 0.75, s * 0.3, s * 0.12, -0.6, 0, 7); g.fillStyle = '#3fae5f'; g.fill(); ink(g, lw * 0.8);
    }
  }
  // a drink topping as an icon at (0,0), about s across
  function drawDTop(g, k, s) {
    var lw = Math.max(1, s * 0.12);
    if (k === 'lod') {
      [[-0.35, 0.2, -0.2], [0.35, 0.1, 0.25], [0, -0.4, 0.1]].forEach(function (p) {
        g.save(); g.translate(p[0] * s, p[1] * s); g.rotate(p[2]); rr(g, -s * 0.36, -s * 0.36, s * 0.72, s * 0.72, s * 0.14);
        g.fillStyle = '#e6f6ff'; g.fill(); ink(g, lw); g.beginPath(); g.moveTo(-s * 0.2, -s * 0.18); g.lineTo(s * 0.05, -s * 0.18); g.strokeStyle = '#fff'; g.lineWidth = lw * 1.4; g.stroke(); g.restore();
      });
    } else if (k === 'bit') {
      g.save(); g.translate(0, s * 0.55); drawCream(g, s * 1.1, { wt: 0.9 }); g.restore();
    } else if (k === 'slo') {
      g.save(); g.rotate(0.35); rr(g, -s * 0.13, -s, s * 0.26, s * 2, s * 0.13); g.fillStyle = '#fff'; g.fill(); ink(g, lw);
      g.fillStyle = '#ff5a7a'; for (var i = 0; i < 5; i++) g.fillRect(-s * 0.1, -s * 0.9 + i * s * 0.4, s * 0.2, s * 0.2);
      g.restore();
    } else if (k === 'par') {
      g.save(); g.translate(0, s * 0.9); drawUmbrella(g, s * 0.35, s * 0.1, s * 0.9); g.restore();
    }
  }

  // =====================================================================
  // Orders, items, scoring
  // =====================================================================
  function lodyOrder(shifts) {
    var fl = open(FLAV, shifts).map(function (x) { return x.k; }), sa = open(SAUCE, shifts), ex = open(EXTRA, shifts).map(function (x) { return x.k; });
    var n = shifts < 1 ? 1 : shifts < 3 ? rint(1, 2) : rint(2, 3);
    var scoops = shuffle(fl.slice()).slice(0, n);
    var newest = open(FLAV, shifts).sort(function (a, b) { return b.at - a.at; })[0];
    if (newest.at > 0 && shifts - newest.at < 3 && scoops.indexOf(newest.k) < 0 && Math.random() < 0.45) scoops[0] = newest.k;
    var extras = [];
    if (shifts < 1 || Math.random() < 0.5) extras.push({ k: 'wis', n: 1 });
    // the other toppings in a random order, the newest one first for a few shifts after it appears
    var others = shuffle(ex.filter(function (k) { return k !== 'wis'; })), newEx = open(EXTRA, shifts).sort(function (a, b) { return b.at - a.at; })[0];
    if (newEx.at > 0 && shifts - newEx.at < 3 && Math.random() < 0.5) others = [newEx.k].concat(others.filter(function (k) { return k !== newEx.k; }));
    others.forEach(function (k, i) { if (extras.length < 3 && Math.random() < (i ? 0.38 : 0.5)) extras.push({ k: k, n: extraN(k, shifts) }); });
    if (!extras.length) { var k1 = pick(ex); extras.push({ k: k1, n: extraN(k1, shifts) }); }
    return { vessel: shifts < 1 ? 'rozek' : pick(['rozek', 'rozek', 'kubek']), choose: shifts >= 1, scoops: scoops, sauce: shifts < 1 ? 'scz' : Math.random() < 0.75 ? pick(sa).k : null, extras: extras };
  }
  // blueberries, strawberry pieces and gummies come in handfuls: up to 8, the most grows with the shifts played
  function extraN(k, shifts) { var hi = Math.min(8, 4 + Math.floor((shifts || 0) / 2)); return k === 'bor' || k === 'trk' || k === 'zel' ? rint(3, hi) : 1; }
  // some guests want a drink (from DRINKS[0].at shifts); a new drink comes more often for two shifts
  function newOrder(shifts) {
    var dr = open(DRINKS, shifts);
    if (!dr.length) return lodyOrder(shifts);
    var newest = dr.slice().sort(function (a, b) { return b.at - a.at; })[0], fresh = shifts - newest.at < 2;
    if (Math.random() >= (fresh ? 0.4 : DRINK_P)) return lodyOrder(shifts);
    return drinkOrder(fresh && Math.random() < 0.6 ? newest : pick(dr), shifts);
  }
  function drinkOrder(d, shifts) {
    var o = { kind: 'drink', cup: d.k, layers: [], fruits: [], ice: 0, cream: false, straw: Math.random() < 0.8, par: Math.random() < 0.3 };
    var easy = shifts - d.at < 2;
    if (d.k === 'shake') { o.fruits = shuffle(FRUIT.map(function (f) { return f.k; })).slice(0, easy ? 1 : rint(1, 2)); o.layers = [{ k: 'shk', h: 1 }]; o.cream = Math.random() < 0.6; }
    else if (d.k === 'slush') { var n = easy ? rint(1, 2) : rint(1, 3); o.layers = shuffle(SLUSH.slice()).slice(0, n).map(function (k) { return { k: k, h: 1 / n }; }); }
    else { var c = pick([0.4, 0.5, 0.6]); o.layers = [{ k: 'kaw', h: c }, { k: 'mle', h: 1 - c }]; o.ice = rint(2, 3); o.cream = Math.random() < 0.4; }
    return o;
  }
  // vessel: null until the cook picks a cone or a cup (from the 2nd shift; the first one is cones only)
  function newLody(o) { return { stage: 'scoop', vessel: o && o.choose ? null : (o && o.vessel) || 'rozek', scoops: [], sauce: { k: null, amt: 0 }, sprinkles: [], extras: [], born: null }; }
  // a drink: stage cup -> fill -> top -> plate. scoops / sauce / extras stay empty so the ice cream stations can look at it safely
  function newDrink() { return { kind: 'drink', stage: 'cup', cup: null, layers: [], fruits: [], blend: 0, ice: 0, cream: false, straw: false, par: false, scoops: [], sauce: { k: null, amt: 0 }, sprinkles: [], extras: [], born: null }; }
  function newItem(o) { return isDr(o) ? newDrink(o) : newLody(o); }
  var VESSELS = [{ k: 'rozek', n: 'rożek' }, { k: 'kubek', n: 'kubeczek' }];
  function count(it, k) { return it.extras.filter(function (e) { return e.k === k; }).length; }
  function flavMatch(o, it) { var n = Math.max(o.scoops.length, it.scoops.length), ok = 0; for (var i = 0; i < n; i++) if (it.scoops[i] && it.scoops[i].k === o.scoops[i]) ok++; return n ? ok / n : 0; }
  function sizeScore(it) { if (!it.scoops.length) return 0; var s = 0; it.scoops.forEach(function (c) { s += 1 - clamp((Math.abs(c.size - 1) - SCOOP_OK) / 0.4, 0, 1); }); return s / it.scoops.length; }
  function decoDone(o, it) { return o.extras.every(function (e) { return e.k === 'pos' ? it.sprinkles.length >= SPR_N : count(it, e.k) === e.n; }); }

  function lodyScore(o, it) {
    var st = LODY.stations, match = flavMatch(o, it), size = sizeScore(it);
    var badV = (it.vessel || o.vessel) !== o.vessel;
    var scoop = it.scoops.length ? clamp(0.65 * match + 0.35 * size - (badV ? 0.4 : 0), 0, 1) : 0;
    var d = Math.abs(it.sauce.amt - SAUCE_C), sauce;
    if (!o.sauce) sauce = it.sauce.amt > 0.05 ? 0.5 : 1;
    else sauce = it.sauce.amt < 0.05 ? 0 : it.sauce.k !== o.sauce ? 0.25 : d <= SAUCE_Z ? 1 : clamp(1 - (d - SAUCE_Z) / 0.3, 0.1, 1);
    var want = {}, parts = 0, wrong = 0;
    o.extras.forEach(function (e) {
      want[e.k] = 1;
      if (e.k === 'pos') parts += clamp(it.sprinkles.length / SPR_N, 0, 1);
      else { var df = Math.abs(count(it, e.k) - e.n); parts += df === 0 ? 1 : df === 1 ? 0.6 : df === 2 ? 0.3 : 0; }
    });
    parts /= Math.max(1, o.extras.length);
    it.extras.forEach(function (e) { if (!want[e.k]) wrong++; });
    if (!want.pos && it.sprinkles.length > 4) wrong += 2;
    var deco = clamp(parts - 0.12 * wrong, 0, 1);
    return [
      { k: 'scoop', n: 'Gałki', icon: st[0].icon, v: scoop, tip: badV ? 'Wybierz rożek albo kubeczek, jak na karteczce.' : match < 1 ? 'Nakładaj smaki od dołu, w tej samej kolejności co na karteczce.' : 'Puść łyżkę, gdy gałka wypełni kółko.' },
      { k: 'sauce', n: 'Polewa', icon: st[1].icon, v: sauce, tip: !o.sauce ? 'To zamówienie było bez polewy.' : it.sauce.k && it.sauce.k !== o.sauce ? 'Wybierz polewę w tym kolorze, co na karteczce.' : 'Puść butelkę, gdy wskazówka będzie w ramce.' },
      { k: 'deco', n: 'Dekoracje', icon: st[2].icon, v: deco, tip: wrong ? 'Kładź tylko dekoracje z karteczki.' : 'Policz dekoracje: ma być tyle, ile na karteczce.' }
    ];
  }

  // ----- drink scoring -----
  var D_ICON = {
    taste: '<path d="M24 4 l-4 24" stroke="#1d2f6f" stroke-width="5" stroke-linecap="round"/><path d="M24 4 l-4 24" stroke="#ff5a7a" stroke-width="2.6" stroke-linecap="round"/><path d="M10 13 h20 l-2.5 23 h-15 z" fill="#fff"/><path d="M10.9 21 h18.2 l-.8 7.5 h-16.6 z" fill="#ff4f6d"/><path d="M11.7 28.5 h16.6 l-.8 7.5 h-15 z" fill="#ffe14d"/><path d="M10 13 h20 l-2.5 23 h-15 z" fill="none" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/>',
    pour: '<path d="M10 8 h20 l-2.5 28 h-15 z" fill="#fff" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M11.4 20 h17.2 l-1.3 14.6 h-14.6 z" fill="#ffad3b"/><path d="M6 20 h28" stroke="#2a8a56" stroke-width="2.6" stroke-dasharray="3.5 2.5"/>',
    top: '<path d="M21 18 l5 18" stroke="#1d2f6f" stroke-width="2.5" stroke-linecap="round"/><path d="M5 20 q15 -20 30 0 q-3.75 -3 -7.5 0 q-3.75 -3 -7.5 0 q-3.75 -3 -7.5 0 q-3.75 -3 -7.5 0 z" fill="#ff8fb1" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/>'
  };
  // the poured layers that count (a tiny splash is ignored)
  function realLayers(it) { return it.layers.filter(function (L) { return L.h >= 0.04; }); }
  // the dashed lines to fill to: the order's layer tops; ok when the poured layer there is right
  function guides(o, it) {
    var got = realLayers(it), cumT = 0, cumI = 0;
    return o.layers.map(function (L, i) {
      cumT += L.h; if (got[i]) cumI += got[i].h;
      return { f: cumT, ok: !!got[i] && got[i].k === L.k && Math.abs(cumI - cumT) <= FILL_Z };
    });
  }
  function fruitMatch(o, it) {
    var want = o.fruits.slice(), ok = 0;
    it.fruits.forEach(function (k) { var i = want.indexOf(k); if (i >= 0) { ok++; want.splice(i, 1); } });
    return ok / Math.max(1, o.fruits.length, it.fruits.length);
  }
  function dTopWant(o) { return { lod: o.ice, bit: o.cream ? 1 : 0, slo: o.straw ? 1 : 0, par: o.par ? 1 : 0 }; }
  function dTopHave(it) { return { lod: it.ice, bit: it.cream ? 1 : 0, slo: it.straw ? 1 : 0, par: it.par ? 1 : 0 }; }
  function dTopsDone(o, it) { var w = dTopWant(o), h = dTopHave(it); return DTOP.every(function (t) { return w[t.k] === h[t.k]; }); }
  function drinkScore(o, it) {
    var badC = !!it.cup && it.cup !== o.cup, got = realLayers(it), i;
    var taste = o.cup === 'shake' ? fruitMatch(o, it) : (function () { var n = Math.max(o.layers.length, got.length), ok = 0; for (i = 0; i < n; i++) if (got[i] && o.layers[i] && got[i].k === o.layers[i].k) ok++; return n ? ok / n : 0; })();
    if (!it.cup) taste = 0;
    taste = clamp(taste - (badC ? 0.4 : 0), 0, 1);
    var err = 0, n2 = Math.max(o.layers.length, got.length);
    for (i = 0; i < n2; i++) err += Math.abs((got[i] ? got[i].h : 0) - (o.layers[i] ? o.layers[i].h : 0));
    var pour = drinkTotal(got) < 0.05 ? 0 : 1 - clamp((err / Math.max(1, n2) - FILL_Z) / 0.3, 0, 1);
    var w = dTopWant(o), h = dTopHave(it), parts = 0, nW = 0, wrong = 0;
    DTOP.forEach(function (t) {
      if (w[t.k]) { nW++; var df = Math.abs(h[t.k] - w[t.k]); parts += df === 0 ? 1 : df === 1 && t.k === 'lod' ? 0.6 : df === 2 && t.k === 'lod' ? 0.3 : 0; }
      else if (h[t.k]) wrong++;
    });
    var top = clamp((nW ? parts / nW : 1) - 0.15 * wrong, 0, 1);
    return [
      { k: 'taste', n: 'Smak', icon: D_ICON.taste, v: taste, tip: badC ? 'Wybierz taki kubek, jak na karteczce.' : o.cup === 'shake' ? 'Wrzuć do blendera te owoce, co na karteczce.' : 'Nalewaj smaki od dołu, jak na karteczce.' },
      { k: 'pour', n: 'Nalewanie', icon: D_ICON.pour, v: pour, tip: 'Puść, gdy napój dojdzie do kreski.' },
      { k: 'dtop', n: 'Dodatki', icon: D_ICON.top, v: top, tip: wrong ? 'Dodaj tylko to, co na karteczce.' : 'Sprawdź na karteczce: lód, śmietana, słomka, parasolka.' }
    ];
  }

  // =====================================================================
  // The module
  // =====================================================================
  // the shift (set in init): the guest's texts and the "back" button depend on whether the dish is a drink
  var curS = null;
  function curDrink() { return !!curS && isDr(curS.item); }
  var BYE_L = {
    3: ['Pyszne! Dziękuję!', 'Najlepsze lody na świecie!', 'Mniam, mniam! Super!'],
    2: ['Smaczne! Dziękuję!', 'Bardzo dobre, dzięki!', 'Mniam! Dziękuję!'],
    1: ['Dziękuję! Zjem ze smakiem.', 'Dzięki! Zjem całe!', 'Dziękuję bardzo!']
  };
  var BYE_D = {
    3: ['Pyszne! Dziękuję!', 'Najlepszy napój na świecie!', 'Ale orzeźwiające! Super!'],
    2: ['Smaczne! Dziękuję!', 'Bardzo dobre, dzięki!', 'Mniam! Dziękuję!'],
    1: ['Dziękuję! Wypiję ze smakiem.', 'Dzięki! Wypiję wszystko!', 'Dziękuję bardzo!']
  };
  var TX_L = { make: 'Zrób lody w kuchni.', serve: 'Podaj lody', first: 'Najpierw zrób lody.' };
  var TX_D = { make: 'Zrób napój w kuchni.', serve: 'Podaj napój', first: 'Najpierw zrób napój.' };
  var DEMO = { shake: { layers: [{ k: 'shk', h: 1 }], fruits: ['tru'] }, slush: { layers: [{ k: 'sTr', h: 0.5 }, { k: 'sNi', h: 0.5 }] }, kawa: { layers: [{ k: 'kaw', h: 0.5 }, { k: 'mle', h: 0.5 }] } };
  var LODY = {
    id: 'lody', name: 'Lodziarnia', loc: 'Lodziarni', sign: 'Lodziarnia Sopelek', signCol: '#d6457a', req: { id: 'burger', shifts: 3 },
    wall: '#ffe9f1', wall2: '#ffd6e4', trim: '#f58aa5', counter: '#6fc7b8', counter2: '#52ae9f', floor1: '#fff6e8', floor2: '#ffe7c7', curtain: '#7ccfc0', cloth: '#bfe3ff',
    stat: 'lody', madeLabel: 'Zrobione', fastS: 75, okS: 130,
    hi: ['Dzień dobry! Poproszę:', 'Cześć! Mam ochotę na to:', 'Poproszę to, dziękuję!', 'Mniam! Chcę to:'],
    get bye() { return curDrink() ? BYE_D : BYE_L; },
    get tx() { return curDrink() ? TX_D : TX_L; },
    get backLabel() { return curDrink() ? '← Napoje' : '← Dekoracje'; },
    hereIcon: '<path d="M6 11 h12 l-6 12 z" fill="#e9b872" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="8" r="6" fill="#f78fa8" stroke="#1d2f6f" stroke-width="2"/>',
    podajIcon: '<ellipse cx="20" cy="33" rx="15" ry="4.5" fill="#fff" stroke="#1d2f6f" stroke-width="2.5"/><path d="M12 17 h16 l-8 16 z" fill="#e9b872" stroke="#1d2f6f" stroke-width="2.2" stroke-linejoin="round"/><circle cx="20" cy="12" r="8" fill="#f78fa8" stroke="#1d2f6f" stroke-width="2.2"/><circle cx="20" cy="4" r="2.4" fill="#d8433b" stroke="#1d2f6f" stroke-width="1.2"/>',
    stations: [
      { k: 'galki', n: 'Gałki', icon: '<circle cx="15" cy="16" r="10" fill="#f78fa8" stroke="#1d2f6f" stroke-width="2.5"/><path d="M22 23 l12 11" stroke="#1d2f6f" stroke-width="7" stroke-linecap="round"/><path d="M22 23 l12 11" stroke="#c9d6ea" stroke-width="3.5" stroke-linecap="round"/><path d="M9 13 q2 -4 6 -4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' },
      { k: 'polewa', n: 'Polewa', icon: '<path d="M14 14 h12 l2 20 h-16 z" fill="#5a3620" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M17 14 l2 -9 h2 l2 9 z" fill="#e2533f" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><rect x="15" y="20" width="10" height="8" rx="2" fill="#fff"/>' },
      { k: 'dekoracje', n: 'Dekoracje', icon: '<path d="M20 18 q2 -10 11 -12" fill="none" stroke="#2a8a56" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="25" r="10" fill="#d8433b" stroke="#1d2f6f" stroke-width="2.5"/><circle cx="16" cy="21" r="2.5" fill="#fff" opacity=".75"/><rect x="4" y="8" width="7" height="3" rx="1.5" fill="#3f86d8" transform="rotate(30 7 9)"/><rect x="30" y="30" width="7" height="3" rx="1.5" fill="#f2b51d" transform="rotate(-30 33 31)"/>' },
      { k: 'napoje', n: 'Napoje', icon: D_ICON.taste }
    ],
    newOrder: newOrder, newItem: newItem, drawOrder: drawOrder,
    score: function (o, it) { return isDr(o) ? drinkScore(o, it) : lodyScore(o, it); },
    where: function (it) {
      if (isDr(it)) return it.stage === 'plate' ? 'podaj' : 'napoje';
      return it.stage === 'scoop' ? 'galki' : it.stage === 'sauce' ? 'polewa' : it.stage === 'deco' ? 'dekoracje' : 'podaj';
    },
    ready: function (it) { return it.stage === 'plate'; },
    whereText: { galki: 'Lody czekają na gałki.', polewa: 'Lody czekają na polewę.', dekoracje: 'Lody czekają na dekoracje.', napoje: 'Napój czeka w Napojach.', podaj: 'Zamówienie czeka na podanie.' },
    started: function (it) { return isDr(it) ? !!it.cup : it.scoops.length > 0; },
    back: function (it) { if (isDr(it)) { it.stage = 'top'; return { k: 'napoje' }; } it.stage = 'deco'; return { k: 'dekoracje' }; },
    init: function (S) { curS = S; S.ltool = 'wis'; },
    onServe: function (o, it, ctx) { if (isDr(o)) return; ctx.sticker('lody'); if (o.scoops.length >= 3 && flavMatch(o, it) === 1) ctx.sticker('three'); },
    badge: function (it) { return it.stage === 'plate' ? 'Gotowe' : null; },
    // Farma 6: which order a piece from the farm's crate goes into (NG.farmCrate; the engine gives it the "Z farmy" leaf):
    // milk and honey into every ice cream (milk also into a shake and an iced coffee), strawberries wherever they are,
    // apples and pears into a fruit shake or a slushie
    farm: {
      mleko: function (o) { return !isDr(o) || o.cup === 'shake' || o.cup === 'kawa'; },
      truskawka: function (o) {
        if (isDr(o)) return o.fruits.indexOf('tru') >= 0 || o.layers.some(function (l) { return l.k === 'sTr'; });
        return o.scoops.indexOf('tru') >= 0 || o.sauce === 'str' || o.extras.some(function (e) { return e.k === 'trk'; });
      },
      miod: function (o) { return !isDr(o); },
      jablko: function (o) { return isDr(o) && o.cup !== 'kawa'; },
      gruszka: function (o) { return isDr(o) && o.cup !== 'kawa'; }
    },
    unlockN: ALL.length, unlockWord: 'Nowość',
    unlocked: function (shifts) { return open(ALL, shifts).length; },
    nextUnlock: function (shifts) { var a = ALL.filter(function (x) { return x.at > shifts; }).map(function (x) { return x.at; }); return a.length ? Math.min.apply(null, a) - shifts : 0; },
    newUnlocks: function (shifts) { return ALL.filter(function (t) { return t.at === shifts; }).map(function (t) { return t.n; }); },
    unlockRow: function (g, w, h, shifts) {
      var n = ALL.length;
      ALL.forEach(function (t, i) {
        var x = (i + 0.5) * w / n, y = h / 2, s = Math.min(h * 0.3, w / n * 0.4), ok = shifts >= t.at;
        g.save(); g.globalAlpha = ok ? 1 : 0.22; g.translate(x, y);
        if (t.t === 'f') { circle(g, 0, 0, s); g.fillStyle = t.c; g.fill(); ink(g, 1.5); }
        else if (t.t === 's') { g.beginPath(); g.moveTo(0, -s * 1.2); g.bezierCurveTo(s * 1.3, s * 0.3, s * 0.7, s * 1.1, 0, s * 1.1); g.bezierCurveTo(-s * 0.7, s * 1.1, -s * 1.3, s * 0.3, 0, -s * 1.2); g.fillStyle = t.c; g.fill(); ink(g, 1.5); }
        else if (t.t === 'd') { var dr = s * 0.48, dm = DEMO[t.k]; drawDrink(g, 0, -dr * 1.3, dr, { cup: t.k, layers: dm.layers, fruits: dm.fruits || [], ice: 0 }); }
        else { if (t.k === 'waf') { g.translate(0, s * 0.9); g.rotate(0.5); } drawExtra(g, t.k, t.k === 'waf' ? s * 0.5 : s * 0.8, 1); }
        g.restore();
        if (!ok) { rr(g, x - 4, y - 1, 8, 7, 2); g.fillStyle = MUTED; g.fill(); g.beginPath(); g.arc(x, y - 1, 3, Math.PI, 0); g.strokeStyle = MUTED; g.lineWidth = 1.8; g.stroke(); }
      });
    },
    board: function (g, x, y, s) { drawIce(g, x, y + s * 0.1, s * 0.5, { vessel: 'rozek', scoops: [{ k: 'tru', size: 1 }, { k: 'wan', size: 1 }], sauce: { k: null, amt: 0 }, sprinkles: [], extras: [] }); },
    card: function (g, w, h) {
      var p = H.shopCard(g, w, h, { wall: '#ffe9f1', sign: 'Lodziarnia Sopelek', signCol: '#d6457a', awning: '#7ccfc0', door: '#f58aa5' });
      drawIce(g, p.x, p.y + p.s * 0.25, p.s * 0.42, specOf({ vessel: 'rozek', scoops: ['tru', 'wan'], sauce: 'scz', extras: [{ k: 'wis', n: 1 }] }));
    },
    // in a stand on the counter, or on a table; a drink on a coaster
    drawServe: function (g, it, x, y, R, o) {
      if (isDr(o)) {
        var dp = specDrinkI(o, it), dr = R * 0.3, db = y + R * 0.22;
        g.save(); g.lineWidth = 1;
        g.beginPath(); g.ellipse(x, db + R * 0.04, R * 0.5, R * 0.17, 0, 0, 7); g.fillStyle = 'rgba(29,47,111,.15)'; g.fill();
        g.beginPath(); g.ellipse(x, db, R * 0.48, R * 0.15, 0, 0, 7); g.fillStyle = '#ffd6e4'; g.fill(); ink(g, Math.max(1.2, R * 0.045));
        drawDrink(g, x, db - cupDown(dp.cup) * dr, dr, dp);
        g.restore();
        return;
      }
      var sp = specIt(o, it), v = sp.vessel, r = R * 0.34, vh = VH[v] * r, base = y + R * 0.22;
      g.save(); g.lineWidth = 1;
      g.beginPath(); g.ellipse(x, base + R * 0.04, R * 0.62, R * 0.2, 0, 0, 7); g.fillStyle = 'rgba(29,47,111,.15)'; g.fill();
      g.beginPath(); g.ellipse(x, base, R * 0.6, R * 0.18, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, Math.max(1.2, R * 0.045));
      if (v === 'rozek') { rr(g, x - r * 0.62, base - vh * 0.5, r * 1.24, vh * 0.5, r * 0.2); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, Math.max(1.2, R * 0.04)); }
      drawIce(g, x, base - vh - (v === 'rozek' ? r * 0.12 : 0), r, sp);
      if (v === 'rozek') { rr(g, x - r * 0.62, base - vh * 0.34, r * 1.24, vh * 0.34, r * 0.2); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, Math.max(1.2, R * 0.04)); }
      g.restore();
    },
    update: function (dt, S) {
      var it = S.item, d = S.drag;
      if (it && S.view === 'polewa' && d && d.pour) {
        var was = it.sauce.amt; it.sauce.amt = Math.min(1, was + dt / POUR_S);
        if (S.T - (S.lastPour || 0) > 0.16) { S.lastPour = S.T; S.sfx('paint'); }
        if (was < 1 && it.sauce.amt >= 1) S.say('Ups, cała butelka!');
      }
      if (isDr(it) && S.view === 'napoje' && d) {
        if (d.blend) {
          it.blend = Math.min(1, it.blend + dt / BLEND_S);
          if (S.T - (S.lastPour || 0) > 0.2) { S.lastPour = S.T; S.sfx('bubble'); }
          if (it.blend >= 1) { S.drag = null; S.sfx('star'); S.say('Zmiksowane! Teraz nalej do kubka.'); }
        } else if (d.dpour) {
          var tot = drinkTotal(it.layers);
          if (tot >= MAXF) { if (!d.full) { d.full = true; S.sfx('splash'); S.say('Ups, pełny kubek!'); } return; }
          var last = it.layers[it.layers.length - 1];
          if (!last || last.k !== d.k) { last = { k: d.k, h: 0 }; it.layers.push(last); }
          last.h += Math.min(dt / POUR_D, MAXF - tot);
          if (S.T - (S.lastPour || 0) > 0.5) { S.lastPour = S.T; S.sfx('water'); }
        }
      }
    }
  };

  // ---------- shared station layout: the pattern card, the ice cream, the bins ----------
  function lay(S, bins, top) {
    var W = S.W, H2 = S.H, L = S.L = {}, n = bins.length, x0, x1, y1;
    top = top || 26;
    if (W > H2 * 1.2) {
      var cols = n > 4 ? 2 : 1, rows = Math.max(1, Math.ceil(n / cols)), b = Math.max(54, Math.min(124, (H2 - 20) / rows - 12, W * 0.28 / cols - 12)), gap = b + 12;
      var gx = W - 20 - (cols * gap - 12) / 2;
      bins.forEach(function (bn, i) { var r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols); bn.x = gx + (c - (inRow - 1) / 2) * gap; bn.y = H2 / 2 + (r - (rows - 1) / 2) * gap; bn.s = b; });
      var left = W - 20 - cols * gap - 10;
      L.pat = { x: 14, y: 14, w: Math.min(left * 0.3, 300), h: H2 - 28 };
      x0 = L.pat.x + L.pat.w + 10; x1 = left; y1 = H2 - 12;
    } else {
      var cols2 = Math.max(1, Math.min(n, W > 560 ? n : 4)), rows2 = Math.max(1, Math.ceil(n / cols2)), b2 = Math.max(50, Math.min(96, W / cols2 - 8)), binsH = rows2 * (b2 + 8) + 4;
      bins.forEach(function (bn, i) { var r = Math.floor(i / cols2), c = i % cols2, inRow = Math.min(cols2, n - r * cols2); bn.x = W / 2 + (c - (inRow - 1) / 2) * (b2 + 6); bn.y = H2 - binsH + r * (b2 + 8) + b2 / 2 + 2; bn.s = b2; });
      var ah = H2 - binsH - 8;
      L.pat = { x: 8, y: 8, w: W * 0.3, h: ah - 8 };
      x0 = L.pat.x + L.pat.w + 6; x1 = W - 6; y1 = ah;
    }
    L.bins = bins; L.x0 = x0; L.x1 = x1; L.y1 = y1; L.sayY = 6; L.top = top;
    var o = S.ticket ? S.ticket.order : { vessel: 'rozek' }, v = (S.item && S.item.vessel) || o.vessel || 'rozek';
    var f = fitIce({ vessel: v, scoops: [] }, x0, top, x1 - x0, y1 - top - 16, 3);
    L.r = f.r; L.cx = f.x; L.oy = f.y; L.vessel = v;
    // the cone / cup choice: two cards side by side in the work area
    var cw = Math.min((x1 - x0 - 18) / 2, 170), chh = Math.min(y1 - top - 30, cw * 1.6);
    L.choice = VESSELS.map(function (vs, i) { return { k: vs.k, n: vs.n, x: (x0 + x1) / 2 + (i - 0.5) * (cw + 14), y: top + (y1 - top) / 2, w: cw, h: chh }; });
    return L;
  }
  // the background and the pattern card (an ice cream or a drink)
  function drawPat(g, S) {
    var L = S.L, W = S.W, H2 = S.H, it = S.item, o = S.ticket && S.ticket.order, i;
    g.fillStyle = '#eef7fb'; g.fillRect(0, 0, W, H2);
    g.strokeStyle = 'rgba(120,170,200,.2)'; g.lineWidth = 2;
    for (i = 0; i < 9; i++) { g.beginPath(); var y0 = (i * 97) % H2; g.moveTo(0, y0); g.bezierCurveTo(W * 0.3, y0 + 40, W * 0.6, y0 - 50, W, y0 + 20); g.stroke(); }
    var P = L.pat;
    rr(g, P.x + 3, P.y + 5, P.w, P.h, 14); g.fillStyle = 'rgba(29,47,111,.14)'; g.fill();
    rr(g, P.x, P.y, P.w, P.h, 14); g.fillStyle = '#fffdf5'; g.fill(); ink(g, 3);
    txt(g, 'Wzór', P.x + P.w / 2, P.y + 17, 22, MUTED);
    if (!o) return;
    if (isDr(o)) { drawDrinkCard(g, o, P.x + 6, P.y + 30, P.w - 12, P.h - 40, L.dr); return; }
    var sp = specOf(o), f = fitIce(sp, P.x + 6, P.y + 30, P.w - 12, P.h - 40), mark = -1;
    if (it && it.stage === 'scoop') { mark = it.scoops.length; for (i = 0; i < it.scoops.length; i++) if (it.scoops[i].k !== o.scoops[i]) mark = -1; if (mark >= o.scoops.length) mark = -1; }
    f.r = Math.min(f.r, L.r);
    drawIce(g, f.x + (mark >= 0 ? f.r * 0.3 : 0), f.y, f.r, sp, { mark: mark });
  }
  // a station that has nothing to do with this dish: a note in the work area (the button below says where to go)
  function drawNote(g, S, text) {
    var L = S.L, cx = (L.x0 + L.x1) / 2, cy = (L.top + L.y1) / 2, w = Math.min(L.x1 - L.x0 - 10, 340), fs = Math.max(17, Math.min(26, w / 13));
    rr(g, cx - w / 2, cy - fs * 1.4, w, fs * 2.8, 16); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); ink(g, 2.5);
    txt(g, text, cx, cy + 1, fs, MUTED);
  }
  function drawBase(g, S) {
    var L = S.L, it = S.item, o = S.ticket && S.ticket.order;
    drawPat(g, S);
    if (isDr(o)) { drawNote(g, S, 'To zamówienie to napój.'); return []; }
    if (it && !it.vessel) {
      L.choice.forEach(function (c) {
        rr(g, c.x - c.w / 2 + 3, c.y - c.h / 2 + 5, c.w, c.h, 16); g.fillStyle = 'rgba(29,47,111,.14)'; g.fill();
        rr(g, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 16); g.fillStyle = '#fff'; g.fill(); ink(g, 3);
        var vr = Math.min(c.w * 0.3, c.h / ((VH[c.k] + 0.3) * 1.9));
        g.save(); g.translate(c.x, c.y - c.h * 0.12 - VH[c.k] * vr * 0.45); drawVessel(g, c.k, vr); g.restore();
        txt(g, c.n, c.x, c.y + c.h / 2 - 20, Math.max(16, Math.min(24, c.w * 0.16)), INK);
      });
      return [];
    }
    // the stand and the ice cream being made
    var vh = VH[L.vessel] * L.r;
    rr(g, L.cx - L.r * 1.5, L.oy + vh - 2, L.r * 3, L.r * 0.34, L.r * 0.12); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, 3);
    if (L.vessel === 'rozek') { rr(g, L.cx - L.r * 0.5, L.oy + vh * 0.62, L.r, vh * 0.4, L.r * 0.12); g.fillStyle = '#aebbd4'; g.fill(); ink(g, 2.5); }
    var G = [];
    if (it && o) {
      var melt = it.born == null || it.stage === 'plate' ? 0 : clamp((S.t - it.born - LODY.fastS * 0.6) / (LODY.fastS * 0.6), 0, 1);
      G = drawIce(g, L.cx, L.oy, L.r, specIt(o, it), { now: S.T, melt: melt });
    } else { g.save(); g.translate(L.cx, L.oy); drawVessel(g, L.vessel, L.r); g.restore(); }
    if (L.vessel === 'rozek') { rr(g, L.cx - L.r * 0.5, L.oy + vh * 0.78, L.r, vh * 0.24, L.r * 0.12); g.fillStyle = '#aebbd4'; g.fill(); ink(g, 2.5); }
    return G;
  }
  function binBox(g, bn, sel, dim) {
    var s = bn.s, x = bn.x, y = bn.y - (sel && !REDUCED ? 3 : 0);
    rr(g, x - s / 2, y - s / 2 + 4, s, s, s * 0.22); g.fillStyle = 'rgba(29,47,111,.18)'; g.fill();
    rr(g, x - s / 2, y - s / 2, s, s, s * 0.22); g.fillStyle = sel ? '#fff4d6' : '#fff'; g.fill(); ink(g, sel ? 4 : 2.5);
    if (sel) { rr(g, x - s / 2 + 4, y - s / 2 + 4, s - 8, s - 8, s * 0.18); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke(); }
    return y;
  }
  function binBadge(g, bn, label, ok, over) {
    var s = bn.s, bw = s * 0.62, bh = s * 0.3, bx = bn.x + s / 2 - bw + s * 0.08, by = bn.y - s / 2 - bh * 0.45;
    rr(g, bx, by, bw, bh, bh / 2); g.fillStyle = ok ? '#c8f0c0' : over ? '#ffd9c6' : '#fff'; g.fill(); ink(g, 2);
    txt(g, label, bx + bw / 2, by + bh / 2 + 1, bh * 0.82, ok ? GREEN : INK);
  }
  function hitBin(S, x, y) { var r = null; S.L.bins.forEach(function (bn) { if (Math.abs(x - bn.x) < bn.s / 2 + 4 && Math.abs(y - bn.y) < bn.s / 2 + 4) r = bn; }); return r; }
  function noItem(S) { return [{ id: 'goLada', label: '← Do lady', main: true, on: function () { S.go('lada'); } }]; }
  function goWhere(S) { var w = LODY.where(S.item); return [{ id: 'goWhere', label: (w === 'podaj' ? 'Podaj' : 'Idź: ' + S.stationName(w)) + ' →', main: true, on: function () { S.go(w); } }]; }
  function shade(S, g) { if (!S.item) { g.fillStyle = 'rgba(238,247,251,.55)'; g.fillRect(0, 0, S.W, S.H); } }
  // a point on the canvas in ice cream units; on: is it on a scoop (and above the rim, where it can be seen)
  function icePt(S, x, y) {
    var L = S.L, p = { x: (x - L.cx) / L.r, y: (y - L.oy) / L.r };
    p.on = p.y < 0.05 && iceGeo(S.item.scoops, 1, S.item.vessel).some(function (c) { return Math.hypot(p.x - c.x, p.y - c.y) < c.r * 1.12; });
    return p;
  }
  // the hint of an ice cream station when the dish is a drink
  function drinkHint(S) { return 'To zamówienie to napój. ' + LODY.whereText[LODY.where(S.item)]; }

  // ----- station: Gałki -----
  LODY.galki = {
    layout: function (S) { lay(S, open(FLAV, S.shifts).map(function (f) { return { k: f.k }; })); },
    draw: function (g, S) {
      var L = S.L, it = S.item, d = S.drag;
      drawBase(g, S);
      L.bins.forEach(function (bn) {
        var s = bn.s, f = BY[bn.k], y = binBox(g, bn, d && d.scoop && d.k === bn.k);
        rr(g, bn.x - s * 0.36, y - s * 0.36, s * 0.72, s * 0.5, s * 0.14); g.fillStyle = f.c; g.fill(); ink(g, 2.5);
        g.beginPath(); g.moveTo(bn.x - s * 0.24, y - s * 0.16); g.quadraticCurveTo(bn.x - s * 0.05, y - s * 0.3, bn.x + s * 0.2, y - s * 0.2); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = Math.max(2, s * 0.05); g.lineCap = 'round'; g.stroke();
        txt(g, f.n, bn.x, y + s * 0.31, Math.max(13, s * 0.2), MUTED);
      });
      // the ball on the scoop grows towards the ring
      if (d && d.scoop) {
        var sz = Math.min(d.size, 1), ok = Math.abs(sz - 1) <= SCOOP_OK, by = d.y - L.r * 1.5;
        g.setLineDash([8, 6]); circle(g, d.x, by, L.r); g.strokeStyle = ok ? GREEN : INK; g.lineWidth = ok ? 5 : 3; g.stroke(); g.setLineDash([]);
        if (sz > 0.1) drawScoop(g, d.x, by, L.r * sz, BY[d.k].c);
        g.beginPath(); g.moveTo(d.x + L.r * 0.5, by + L.r * 0.6); g.lineTo(d.x + L.r * 1.5, by + L.r * 1.7); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = L.r * 0.3; g.stroke(); g.strokeStyle = '#c9d6ea'; g.lineWidth = L.r * 0.16; g.stroke();
        if (ok) txt(g, 'Puść!', d.x, by - L.r - 14, 24, GREEN);
      }
      shade(S, g);
    },
    // put the empty cone / cup back on the shelf (only when the order lets you choose)
    putBack: function (S) {
      var it = S.item; it.vessel = null; S.sfx('pop'); S.say('Wybierz jeszcze raz: rożek czy kubeczek?'); this.layout(S);
    },
    down: function (S, x, y) {
      var it = S.item; if (!it || it.stage !== 'scoop') return;
      var L = S.L, o = S.ticket.order;
      if (!it.vessel) {
        var ch = L.choice.filter(function (c) { return Math.abs(x - c.x) < c.w / 2 && Math.abs(y - c.y) < c.h / 2; })[0];
        if (ch) { it.vessel = ch.k; S.sfx('place'); S.say(ch.k === 'rozek' ? 'Rożek!' : 'Kubeczek!'); this.layout(S); } else S.say('Najpierw wybierz: rożek czy kubeczek.');
        return;
      }
      // a tap on the empty cone / cup takes it back
      if (o.choose && !it.scoops.length && Math.abs(x - L.cx) < L.r * 1.25 && y > L.oy - L.r * 0.3 && y < L.oy + VH[L.vessel] * L.r) { this.putBack(S); return; }
      var bn = hitBin(S, x, y); if (!bn) return;
      if (it.scoops.length >= MAX_SCOOPS) { S.say('Więcej gałek się nie zmieści!'); return; }
      S.drag = { scoop: true, k: bn.k, x: x, y: y, size: 0, unit: bn.s * 2.2 };
    },
    move: function (S, x, y) {
      var d = S.drag; if (!d || !d.scoop) return;
      d.size = Math.min(1, d.size + Math.hypot(x - d.x, y - d.y) / d.unit); d.x = x; d.y = y;   // a full scoop stops growing
      if (S.T - (S.lastPaint || 0) > 0.14) { S.lastPaint = S.T; S.sfx('paint'); }
    },
    up: function (S) {
      var d = S.drag; S.drag = null; if (!d || !d.scoop) return;
      var it = S.item;
      if (d.size < 0.4) { S.sfx('tap'); S.say('Pocieraj łyżką w kuwecie, aż gałka urośnie.'); return; }
      it.scoops.push({ k: d.k, size: d.size, t0: S.T }); if (it.born == null) it.born = S.t;
      var e = d.size - 1, ok = Math.abs(e) <= SCOOP_OK;
      S.sfx(ok ? 'star' : 'place'); S.say(ok ? 'Idealna gałka!' : 'Malutka gałka.');
      if (ok) S.sparkle(S.L.cx, S.L.oy - S.L.r * (0.5 + it.scoops.length));
    },
    hint: function (S) {
      var it = S.item; if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (isDr(it)) return drinkHint(S);
      if (it.stage !== 'scoop') return LODY.whereText[LODY.where(it)];
      if (!it.vessel) return 'Najpierw wybierz: rożek czy kubeczek, jak na karteczce.';
      var o = S.ticket.order;
      if (it.scoops.length >= o.scoops.length) return 'Gałki gotowe!';
      return 'Pocieraj palcem w kuwecie z dobrym smakiem. Puść, gdy gałka wypełni kółko.';
    },
    buttons: function (S) {
      var it = S.item; if (!it) return noItem(S);
      if (it.stage !== 'scoop') return goWhere(S);
      if (!it.vessel) return [];
      var o = S.ticket.order, self = this;
      // "↺" takes off the top scoop; with no scoops left it puts the cone / cup back
      var undo = o.choose && !it.scoops.length
        ? { id: 'putBack', label: '↺ Odłóż ' + (it.vessel === 'kubek' ? 'kubeczek' : 'rożek'), on: function () { self.putBack(S); } }
        : { id: 'undo', label: '↺ Zdejmij gałkę', disabled: !it.scoops.length, on: function () { it.scoops.pop(); S.sfx('pop'); } };
      return [
        undo,
        { id: 'next', label: (o.sauce ? 'Polewa' : 'Dekoracje') + ' →', main: true, disabled: !it.scoops.length, pulse: it.scoops.length >= o.scoops.length, on: function () { it.stage = o.sauce ? 'sauce' : 'deco'; S.sfx('whoosh'); S.go(LODY.where(it)); } }
      ];
    }
  };

  // ----- station: Polewa -----
  LODY.polewa = {
    layout: function (S) { lay(S, open(SAUCE, S.shifts).map(function (f) { return { k: f.k }; }), 64); },
    draw: function (g, S) {
      var L = S.L, it = S.item, d = S.drag;
      var G = drawBase(g, S), top = G[G.length - 1];
      L.bins.forEach(function (bn) {
        var s = bn.s, f = BY[bn.k], y = binBox(g, bn, it && it.sauce.k === bn.k && it.sauce.amt > 0.01);
        g.beginPath(); g.moveTo(bn.x - s * 0.16, y - s * 0.18); g.lineTo(bn.x + s * 0.16, y - s * 0.18); g.lineTo(bn.x + s * 0.2, y + s * 0.2); g.lineTo(bn.x - s * 0.2, y + s * 0.2); g.closePath(); g.fillStyle = f.c; g.fill(); ink(g, 2.5);
        g.beginPath(); g.moveTo(bn.x - s * 0.08, y - s * 0.18); g.lineTo(bn.x - s * 0.03, y - s * 0.38); g.lineTo(bn.x + s * 0.03, y - s * 0.38); g.lineTo(bn.x + s * 0.08, y - s * 0.18); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); ink(g, 2);
        txt(g, f.s, bn.x, y + s * 0.34, Math.max(13, s * 0.19), MUTED);
      });
      // the stream from above
      if (it && d && d.pour && top && it.sauce.amt < 1) {
        var sx = L.cx + top.x, sy = L.oy + top.y - top.r;
        g.fillStyle = BY[it.sauce.k].c; g.fillRect(sx - L.r * 0.07, 56, L.r * 0.14, Math.max(0, sy - 54));
      }
      // the amount gauge
      if (it && it.stage === 'sauce') {
        var gw = Math.min(L.x1 - L.x0 - 20, L.r * 5), gx = L.cx - gw / 2, gy = 22, gh = Math.max(16, Math.min(24, S.H * 0.045)), v = it.sauce.amt, inZ = Math.abs(v - SAUCE_C) <= SAUCE_Z && v > 0;
        var col = it.sauce.k ? BY[it.sauce.k].c : '#5a3620';
        rr(g, gx, gy, gw, gh, gh / 2); g.fillStyle = '#fff'; g.fill();
        g.save(); rr(g, gx, gy, gw, gh, gh / 2); g.clip(); g.fillStyle = col; g.fillRect(gx, gy, gw * v, gh); g.restore();
        rr(g, gx, gy, gw, gh, gh / 2); ink(g, 2.5);
        rr(g, gx + gw * (SAUCE_C - SAUCE_Z), gy - 5, gw * SAUCE_Z * 2, gh + 10, 7); g.strokeStyle = inZ ? GREEN : GOLD; g.lineWidth = 4.5; g.stroke();
        var nx = gx + gw * v; g.beginPath(); g.moveTo(nx, gy - 4); g.lineTo(nx, gy + gh + 4); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
        if (inZ && d && d.pour) txt(g, 'Puść!', Math.min(nx + 34, S.W - 30), gy + gh + 16, 22, GREEN);
        L.sayY = gy + gh + 30;
      }
      shade(S, g);
    },
    down: function (S, x, y) {
      var it = S.item; if (!it || it.stage !== 'sauce') return;
      var bn = hitBin(S, x, y); if (!bn) return;
      if (it.sauce.k && it.sauce.k !== bn.k && it.sauce.amt > 0.02) { S.sfx('tap'); S.say('Na lodach jest inna polewa. Najpierw zetrzyj.'); return; }
      it.sauce.k = bn.k; S.drag = { pour: true };
    },
    up: function (S) {
      var d = S.drag, it = S.item; S.drag = null; if (!d || !d.pour || !it) return;
      var o = S.ticket.order, dd = it.sauce.amt - SAUCE_C;
      if (it.sauce.k === o.sauce && Math.abs(dd) <= SAUCE_Z) { S.sfx('star'); S.say('W sam raz!'); S.sparkle(S.L.cx, S.L.oy - S.L.r * 2); }
      else if (dd < -SAUCE_Z) S.say('Jeszcze trochę: przytrzymaj butelkę.');
    },
    hint: function (S) {
      var it = S.item; if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (isDr(it)) return drinkHint(S);
      if (it.stage === 'scoop') return 'Najpierw nałóż gałki.';
      if (it.stage !== 'sauce') return S.ticket.order.sauce ? LODY.whereText[LODY.where(it)] : 'To zamówienie jest bez polewy.';
      return it.sauce.amt < 0.05 ? 'Przytrzymaj butelkę z dobrą polewą. Puść, gdy wskazówka będzie w ramce.' : 'Gotowe? Teraz dekoracje.';
    },
    buttons: function (S) {
      var it = S.item; if (!it) return noItem(S);
      if (it.stage !== 'sauce') return goWhere(S);
      // "↺" wipes the sauce off; with no sauce it goes back to the scoops
      var undo = it.sauce.amt < 0.02
        ? { id: 'backG', label: '← Gałki', on: function () { it.sauce = { k: null, amt: 0 }; it.stage = 'scoop'; S.sfx('whoosh'); S.go('galki'); } }
        : { id: 'wipe', label: '↺ Zetrzyj', on: function () { it.sauce.amt = 0; it.sauce.k = null; S.sfx('pop'); } };
      return [
        undo,
        { id: 'next', label: 'Dekoracje →', main: true, pulse: it.sauce.amt > 0.05, on: function () { it.stage = 'deco'; S.sfx('whoosh'); S.go('dekoracje'); } }
      ];
    }
  };

  // ----- station: Dekoracje -----
  LODY.dekoracje = {
    layout: function (S) { lay(S, open(EXTRA, S.shifts).map(function (f) { return { k: f.k }; })); },
    enter: function (S) {
      var it = S.item; if (!it || it.stage !== 'deco') return;
      var o = S.ticket.order, need = o.extras.filter(function (e) { return e.k === 'pos' ? it.sprinkles.length < SPR_N : count(it, e.k) < e.n; })[0];
      if (need) S.ltool = need.k;
    },
    draw: function (g, S) {
      var L = S.L, it = S.item, o = S.ticket && S.ticket.order, want = {};
      drawBase(g, S);
      if (o && !isDr(o)) o.extras.forEach(function (e) { want[e.k] = e.n; });
      L.bins.forEach(function (bn) {
        var s = bn.s, y = binBox(g, bn, S.ltool === bn.k);
        g.save(); g.translate(bn.x, y - s * 0.06 + (bn.k === 'waf' ? s * 0.22 : bn.k === 'wis' ? s * 0.08 : 0)); if (bn.k === 'waf') g.rotate(0.5); drawExtra(g, bn.k, bn.k === 'waf' ? s * 0.11 : bn.k === 'pos' ? s * 0.26 : s * 0.17, 0); g.restore();
        if (bn.k === 'zel') { g.save(); g.translate(bn.x + s * 0.2, y + s * 0.02); drawExtra(g, 'zel', s * 0.12, 2); g.restore(); g.save(); g.translate(bn.x - s * 0.2, y + s * 0.04); drawExtra(g, 'zel', s * 0.11, 3); g.restore(); }
        txt(g, BY[bn.k].s || BY[bn.k].n, bn.x, y + s * 0.34, Math.max(13, s * 0.19), MUTED);
        if (it && it.stage === 'deco' && o) {
          if (bn.k === 'pos') { var n = it.sprinkles.length; if (want.pos) binBadge(g, bn, n >= SPR_N ? '✓' : Math.round(Math.min(n / SPR_N, 0.99) * 100) + '%', n >= SPR_N); else if (n) binBadge(g, bn, String(n), false, true); }
          else { var hv = count(it, bn.k); if (want[bn.k]) binBadge(g, bn, hv + '/' + want[bn.k], hv === want[bn.k], hv > want[bn.k]); else if (hv) binBadge(g, bn, String(hv), false, true); }
        }
      });
      var d = S.drag;
      if (d && d.k && d.moved) { g.save(); g.translate(d.x, d.y - 16 * S.u); drawExtra(g, d.k, EX_S[d.k] * L.r * 1.15, it ? count(it, d.k) : 0); g.restore(); }
      if (d && d.jar && d.fx != null) { g.save(); g.translate(d.fx, d.fy - 30 * S.u); drawExtra(g, 'pos', L.r * 0.3); g.restore(); }   // the jar follows the finger
      shade(S, g);
    },
    place: function (S, k, x, y) {
      var it = S.item, p = icePt(S, x, y);
      if (!p.on) { S.sfx('tap'); S.say('Połóż na lodach.'); return; }
      if (it.extras.length >= 24) return;
      it.extras.push({ k: k, x: p.x, y: p.y, rot: k === 'waf' ? rnd(0.25, 0.6) * (p.x < 0 ? -1 : 1) : k === 'trk' ? rnd(-0.5, 0.5) : 0, c: count(it, k) });
      S.sfx('pop'); S.pop(x, y);
      var o = S.ticket.order, e = o.extras.filter(function (q) { return q.k === k; })[0];
      if (e && count(it, k) === e.n) { S.sfx('star'); S.say('Gotowe: ' + BY[k].n + '!'); }
    },
    sprinkle: function (S, x, y) {
      var it = S.item, p = icePt(S, x, y); if (!p.on || it.sprinkles.length >= SPR_MAX) return;
      it.sprinkles.push({ x: p.x + rnd(-0.12, 0.12), y: p.y + rnd(-0.12, 0.12), c: rint(0, 5), a: rnd(0, 3.1) });
      if (S.T - (S.lastPaint || 0) > 0.1) { S.lastPaint = S.T; S.sfx('paint'); }
      if (it.sprinkles.length === SPR_N) { S.sfx('star'); S.say('Gotowe: posypka!'); }
    },
    down: function (S, x, y) {
      var it = S.item; if (!it || it.stage !== 'deco') return;
      var bn = hitBin(S, x, y);
      if (bn) {
        if (S.ltool !== bn.k) { S.ltool = bn.k; S.sfx('tap'); }
        if (bn.k === 'pos') { S.drag = { paint: true, jar: true, x: x, y: y }; return; }   // drag straight from the jar to sprinkle
        S.drag = { bin: true, k: bn.k, x: x, y: y, x0: x, y0: y, moved: false }; return;
      }
      if (S.ltool === 'pos') { S.drag = { paint: true, x: x, y: y }; this.sprinkle(S, x, y); return; }
      S.drag = { tap: true, x: x, y: y, x0: x, y0: y, moved: false };
    },
    move: function (S, x, y) {
      var d = S.drag; if (!d) return;
      if (d.paint) { d.fx = x; d.fy = y; if (Math.hypot(x - d.x, y - d.y) > S.L.r * 0.16) { d.x = x; d.y = y; this.sprinkle(S, x, y); } return; }
      d.x = x; d.y = y; if (!d.moved && Math.hypot(x - d.x0, y - d.y0) > 10) d.moved = true;
    },
    up: function (S, x, y) {
      var d = S.drag; S.drag = null; if (!d || d.paint) return;
      if (d.bin) { if (d.moved && d.k) this.place(S, d.k, x, y - 16 * S.u); return; }
      if (d.tap && !d.moved && S.ltool && S.ltool !== 'pos') this.place(S, S.ltool, x, y);
    },
    hint: function (S) {
      var it = S.item; if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (isDr(it)) return drinkHint(S);
      if (it.stage === 'scoop' || it.stage === 'sauce') return 'Najpierw gałki i polewa.';
      if (it.stage !== 'deco') return LODY.whereText[LODY.where(it)];
      if (decoDone(S.ticket.order, it)) return 'Wszystko jest! Podaj gościowi.';
      return S.ltool === 'pos' ? 'Posyp lody: przesuwaj po nich palcem.' : 'Połóż dekoracje jak na karteczce: dotknij lodów.';
    },
    buttons: function (S) {
      var it = S.item; if (!it) return noItem(S);
      if (it.stage !== 'deco') return goWhere(S);
      var o = S.ticket.order, prev = o.sauce ? 'polewa' : 'galki';
      // "↺" takes the decorations off; with none left it goes back a station
      var undo = !it.extras.length && !it.sprinkles.length
        ? { id: 'backS', label: '← ' + S.stationName(prev), on: function () { it.stage = o.sauce ? 'sauce' : 'scoop'; S.sfx('whoosh'); S.go(prev); } }
        : { id: 'clear', label: '↺ Zdejmij dekoracje', on: function () { it.extras = []; it.sprinkles = []; S.sfx('whoosh'); } };
      return [
        undo,
        { id: 'serve', label: 'Podaj →', main: true, pulse: decoDone(o, it), on: function () { it.stage = 'plate'; S.sfx('whoosh'); S.go('podaj'); } }
      ];
    }
  };

  // ----- station: Napoje -----
  function fillKeys(cup) { return cup === 'shake' ? FRUIT.map(function (f) { return f.k; }) : cup === 'slush' ? SLUSH : COFFEE; }
  function drinkLocked(S) { return !open(DRINKS, S.shifts).length; }
  function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // the layer being poured against the order: its top minus the line it should reach (null: not a layer of the order)
  function pourDiff(o, it) {
    var last = it.layers.length - 1, got = it.layers.filter(function (L, i) { return L.h >= 0.04 || i === last; }), i = got.length - 1, a = 0, b = 0;
    if (i < 0 || i >= o.layers.length || got[i].k !== o.layers[i].k) return null;
    for (var j = 0; j <= i; j++) { a += got[j].h; b += o.layers[j].h; }
    return a - b;
  }
  function pourDone(o, it) { return realLayers(it).length === o.layers.length && guides(o, it).every(function (q) { return q.ok; }); }
  // a slushie machine tank with a tap, and the coffee jug / the milk bottle
  function drawTank(g, x, y, s, k) {
    rr(g, x - s * 0.27, y - s * 0.36, s * 0.54, s * 0.42, s * 0.1); g.fillStyle = LIQ[k].c; g.fill(); ink(g, 2.5);
    g.fillStyle = 'rgba(255,255,255,.65)'; [[-0.15, -0.25], [0.1, -0.2], [-0.04, -0.08], [0.16, -0.04], [-0.17, -0.02], [0.02, -0.28]].forEach(function (p) { circle(g, x + p[0] * s, y + p[1] * s, s * 0.026); g.fill(); });
    rr(g, x - s * 0.07, y + s * 0.06, s * 0.14, s * 0.1, s * 0.03); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, 2);
  }
  function drawJug(g, x, y, s, k) {
    if (k === 'mle') {
      g.beginPath(); g.moveTo(x - s * 0.08, y - s * 0.34); g.lineTo(x + s * 0.08, y - s * 0.34); g.lineTo(x + s * 0.08, y - s * 0.24); g.quadraticCurveTo(x + s * 0.2, y - s * 0.18, x + s * 0.2, y - s * 0.06);
      g.lineTo(x + s * 0.2, y + s * 0.15); g.quadraticCurveTo(x + s * 0.2, y + s * 0.19, x + s * 0.16, y + s * 0.19); g.lineTo(x - s * 0.16, y + s * 0.19); g.quadraticCurveTo(x - s * 0.2, y + s * 0.19, x - s * 0.2, y + s * 0.15);
      g.lineTo(x - s * 0.2, y - s * 0.06); g.quadraticCurveTo(x - s * 0.2, y - s * 0.18, x - s * 0.08, y - s * 0.24); g.closePath(); g.fillStyle = '#fff'; g.fill(); ink(g, 2.5);
      rr(g, x - s * 0.2, y - s * 0.02, s * 0.4, s * 0.12, 2); g.fillStyle = '#bfe3ff'; g.fill();
      rr(g, x - s * 0.1, y - s * 0.41, s * 0.2, s * 0.08, s * 0.02); g.fillStyle = '#3f86d8'; g.fill(); ink(g, 2);
      return;
    }
    g.beginPath(); g.arc(x + s * 0.21, y - s * 0.05, s * 0.11, -Math.PI / 2, Math.PI / 2); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    function body() { g.beginPath(); g.moveTo(x - s * 0.18, y - s * 0.3); g.lineTo(x + s * 0.16, y - s * 0.3); g.lineTo(x + s * 0.23, y + s * 0.19); g.lineTo(x - s * 0.23, y + s * 0.19); g.closePath(); }
    body(); g.fillStyle = '#eef8ff'; g.fill();
    g.save(); body(); g.clip(); g.fillStyle = LIQ.kaw.c; g.fillRect(x - s * 0.3, y - s * 0.14, s * 0.6, s * 0.4); g.restore();
    body(); ink(g, 2.5);
    g.beginPath(); g.moveTo(x - s * 0.18, y - s * 0.3); g.lineTo(x - s * 0.29, y - s * 0.36); g.lineTo(x - s * 0.16, y - s * 0.22); g.fillStyle = '#eef8ff'; g.fill(); ink(g, 2);
    rr(g, x - s * 0.15, y - s * 0.36, s * 0.3, s * 0.07, s * 0.03); g.fillStyle = '#3a2a22'; g.fill(); ink(g, 2);
  }
  function drawBlender(g, S, it) {
    var b = S.L.bl, s = b.s, busy = S.drag && S.drag.blend && !REDUCED, x = b.x + (busy ? Math.sin(S.T * 60) * s * 0.015 : 0), y = b.y;
    function jar() { g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.46); g.lineTo(x + s * 0.3, y - s * 0.46); g.lineTo(x + s * 0.2, y + s * 0.2); g.lineTo(x - s * 0.2, y + s * 0.2); g.closePath(); }
    rr(g, x - s * 0.34, y + s * 0.18, s * 0.68, s * 0.32, s * 0.08); g.fillStyle = '#d6457a'; g.fill(); ink(g, 2.5);
    circle(g, x, y + s * 0.34, s * 0.07); g.fillStyle = busy ? '#ffe14d' : '#fff'; g.fill(); ink(g, 2);
    jar(); g.fillStyle = '#eef8ff'; g.fill();
    g.save(); jar(); g.clip();
    if (it.blend > 0) { var lv = s * (0.22 + 0.22 * it.blend); g.globalAlpha = Math.min(1, it.blend * 1.6); g.fillStyle = shakeCol(it.fruits); g.fillRect(x - s, y + s * 0.2 - lv, s * 2, lv); g.globalAlpha = 1; }
    if (it.blend < 1) it.fruits.forEach(function (k, i) {
      g.save(); g.globalAlpha = 1 - it.blend; g.translate(x + (i - (it.fruits.length - 1) / 2) * s * 0.17, y + s * 0.07 - (i % 2) * s * 0.12); g.rotate(busy ? S.T * 9 + i : i * 0.7); drawFruit(g, k, s * 0.1); g.restore();
    });
    g.restore();
    jar(); ink(g, 2.5);
    g.beginPath(); g.moveTo(x - s * 0.21, y - s * 0.36); g.lineTo(x - s * 0.15, y + s * 0.1); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = s * 0.04; g.lineCap = 'round'; g.stroke();
    rr(g, x - s * 0.33, y - s * 0.55, s * 0.66, s * 0.1, s * 0.04); g.fillStyle = '#d6457a'; g.fill(); ink(g, 2);
    var ly = y - s * 0.7;
    if (it.fruits.length && it.blend > 0 && it.blend < 1) {
      rr(g, x - s * 0.3, ly - s * 0.05, s * 0.6, s * 0.1, s * 0.05); g.fillStyle = '#fff'; g.fill();
      rr(g, x - s * 0.3, ly - s * 0.05, s * 0.6 * it.blend, s * 0.1, s * 0.05); g.fillStyle = GREEN; g.fill();
      rr(g, x - s * 0.3, ly - s * 0.05, s * 0.6, s * 0.1, s * 0.05); ink(g, 2);
    } else txt(g, it.blend >= 1 ? 'Nalej!' : it.fruits.length ? 'Miksuj!' : 'blender', x, ly, Math.max(15, s * 0.14), it.fruits.length ? INK : MUTED);
  }
  LODY.napoje = {
    layout: function (S) {
      var it = S.item, dr = isDr(it), bins = [];
      if (dr && it.cup && it.stage === 'fill') bins = fillKeys(it.cup).map(function (k) { return { k: k }; });
      else if (dr && it.cup && it.stage === 'top') bins = DTOP.map(function (t) { return { k: t.k }; });
      var L = lay(S, bins), aw = L.x1 - L.x0, ah = L.y1 - L.top - 12;
      var cup = dr ? it.cup || S.ticket.order.cup : 'slush', bl = dr && cup === 'shake' && it.stage === 'fill';
      var f = fitDrink(cup, L.x0 + (bl ? aw * 0.4 : 0), L.top, bl ? aw * 0.6 : aw, ah);
      L.dr = f.r; L.dx = f.x; L.dy = f.y; L.bl = null;
      if (bl) { var s = Math.min(aw * 0.38, ah * 0.5, f.r * 3.2); L.bl = { x: L.x0 + aw * 0.2, y: f.y + cupDown(cup) * f.r - s * 0.5, s: s }; }
      var list = open(DRINKS, S.shifts), n = list.length, cw = Math.min((aw - 12 * (n - 1)) / Math.max(1, n), 170), chh = Math.min(ah - 6, cw * 1.9);
      L.cards = list.map(function (d, i) { return { k: d.k, n: d.k === 'shake' ? 'shake' : d.k === 'kawa' ? 'kawa' : d.n, x: L.x0 + aw / 2 + (i - (n - 1) / 2) * (cw + 12), y: L.top + ah / 2, w: cw, h: chh }; });
    },
    draw: function (g, S) {
      var L = S.L, it = S.item, o = S.ticket && S.ticket.order, d = S.drag;
      drawPat(g, S);
      if (drinkLocked(S)) { var k = DRINKS[0].at - S.shifts; drawNote(g, S, 'Napoje już za ' + k + ' ' + H.pl(k, 'zmianę', 'zmiany', 'zmian') + '!'); return; }
      if (!it) { shade(S, g); return; }
      if (!isDr(it)) { drawNote(g, S, 'To zamówienie to lody.'); return; }
      if (!it.cup) {
        L.cards.forEach(function (c) {
          rr(g, c.x - c.w / 2 + 3, c.y - c.h / 2 + 5, c.w, c.h, 16); g.fillStyle = 'rgba(29,47,111,.14)'; g.fill();
          rr(g, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 16); g.fillStyle = '#fff'; g.fill(); ink(g, 3);
          var cc = CUPS[c.k], vr = Math.min(c.w * (cc.handle ? 0.26 : 0.32), (c.h - 56) / (cupDown(c.k) + 1));
          drawDrink(g, c.x - (cc.handle ? vr * 0.3 : 0), c.y - c.h / 2 + 14 + vr * 1.0, vr, { cup: c.k, layers: [], fruits: [], ice: 0 });
          txt(g, c.n, c.x, c.y + c.h / 2 - 20, Math.max(14, Math.min(24, c.w * 0.17)), INK);
        });
        return;
      }
      var want = dTopWant(o), have = dTopHave(it);
      L.bins.forEach(function (bn) {
        var s = bn.s, y = binBox(g, bn, d && d.dpour && d.k === bn.k), lbl;
        if (it.stage === 'fill') {
          if (it.cup === 'shake') {
            g.save(); g.translate(bn.x, y - s * 0.06); drawFruit(g, bn.k, s * 0.22); g.restore(); lbl = FRB[bn.k].n;
            var hv = it.fruits.filter(function (q) { return q === bn.k; }).length, wv = o.fruits.filter(function (q) { return q === bn.k; }).length;
            if (wv) binBadge(g, bn, hv + '/' + wv, hv === wv, hv > wv); else if (hv) binBadge(g, bn, String(hv), false, true);
          } else { if (it.cup === 'slush') drawTank(g, bn.x, y - s * 0.02, s, bn.k); else drawJug(g, bn.x, y - s * 0.02, s, bn.k); lbl = LIQ[bn.k].n; }
        } else {
          g.save(); g.translate(bn.x, y - s * 0.06); drawDTop(g, bn.k, s * 0.2); g.restore(); lbl = DTB[bn.k].s || DTB[bn.k].n;
          var w2 = want[bn.k], h2 = have[bn.k];
          if (w2) binBadge(g, bn, h2 + '/' + w2, h2 === w2, h2 > w2); else if (h2) binBadge(g, bn, String(h2), false, true);
        }
        txt(g, lbl, bn.x, y + s * 0.34, Math.max(13, s * 0.19), MUTED);
      });
      // the stand, the stream, the drink
      var c = CUPS[it.cup], sp = specDrinkI(o, it), base = L.dy + cupDown(it.cup) * L.dr, tot = drinkTotal(it.layers);
      rr(g, L.dx - L.dr * 1.5, base - 2, L.dr * 3, L.dr * 0.3, L.dr * 0.1); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, 3);
      drawDrink(g, L.dx, L.dy, L.dr, sp, { guide: it.stage === 'fill' ? guides(o, it) : null });
      if (d && d.dpour && tot < MAXF) {
        var ly = L.dy + fillY(c, L.dr, tot), col = liqCol(d.k, sp);
        g.lineCap = 'round';
        if (L.bl) {
          g.beginPath(); g.moveTo(L.bl.x + L.bl.s * 0.3, L.bl.y - L.bl.s * 0.46); g.quadraticCurveTo(L.dx - L.dr * 0.3, L.bl.y - L.bl.s * 0.95, L.dx, ly);
          g.strokeStyle = INK; g.lineWidth = L.dr * 0.2 + 3; g.stroke(); g.strokeStyle = col; g.lineWidth = L.dr * 0.2; g.stroke();
        } else {
          var top = Math.max(4, L.top - 16);
          g.fillStyle = col; g.fillRect(L.dx - L.dr * 0.08, top + L.dr * 0.3, L.dr * 0.16, ly - top - L.dr * 0.3);
          rr(g, L.dx - L.dr * 0.22, top, L.dr * 0.44, L.dr * 0.36, L.dr * 0.08); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, 2.5);
        }
        var df = pourDiff(o, it);
        if (df != null && Math.abs(df) <= FILL_Z) txt(g, 'Puść!', Math.min(L.dx + L.dr * 1.9, S.W - 34), ly, 26, GREEN);
      }
      if (L.bl) drawBlender(g, S, it);
    },
    putBack: function (S) { S.replaceItem(); S.sfx('pop'); S.say('Wybierz kubek jeszcze raz.'); this.layout(S); },
    addTop: function (S, k) {
      var it = S.item, o = S.ticket.order, L = S.L;
      if (k === 'lod') { if (it.ice >= MAX_ICE) { S.sfx('tap'); S.say('Więcej lodu się nie zmieści!'); return; } it.ice++; }
      else { var f = k === 'bit' ? 'cream' : k === 'slo' ? 'straw' : 'par'; if (it[f]) { S.sfx('tap'); S.say('Już jest!'); return; } it[f] = true; }
      S.sfx(k === 'lod' ? 'bubble' : 'pop'); S.pop(L.dx, L.dy);
      var w = dTopWant(o)[k];
      if (w && w === dTopHave(it)[k]) { S.sfx('star'); S.say('Gotowe: ' + DTB[k].n + '!'); }
    },
    down: function (S, x, y) {
      var it = S.item, L = S.L; if (!isDr(it) || it.stage === 'plate' || drinkLocked(S)) return;
      if (!it.cup) {
        var ch = L.cards.filter(function (c) { return Math.abs(x - c.x) < c.w / 2 && Math.abs(y - c.y) < c.h / 2; })[0];
        if (ch) { it.cup = ch.k; it.stage = 'fill'; S.sfx('place'); S.say(capital(BY[ch.k].n) + '!'); this.layout(S); } else S.say('Najpierw wybierz kubek, jak na karteczce.');
        return;
      }
      var bn = hitBin(S, x, y);
      if (it.stage === 'fill') {
        if (L.bl && Math.abs(x - L.bl.x) < L.bl.s * 0.42 && y > L.bl.y - L.bl.s * 0.62 && y < L.bl.y + L.bl.s * 0.5) {
          if (!it.fruits.length) { S.sfx('tap'); S.say('Najpierw wrzuć owoce do blendera.'); }
          else if (it.blend < 1) S.drag = { blend: true };
          else S.drag = { dpour: true, k: 'shk' };
          return;
        }
        if (bn) {
          if (it.cup !== 'shake') { S.drag = { dpour: true, k: bn.k }; return; }
          if (it.blend > 0) { S.sfx('tap'); S.say('Owoce są już zmiksowane.'); return; }
          if (it.fruits.length >= MAX_FRUIT) { S.sfx('tap'); S.say('Blender jest pełny!'); return; }
          it.fruits.push(bn.k); S.sfx('pop'); S.pop(L.bl.x, L.bl.y - L.bl.s * 0.3); S.say(capital(FRB[bn.k].n) + '!');
          return;
        }
        // a tap on the empty cup puts it back
        if (!it.layers.length && !it.fruits.length && Math.abs(x - L.dx) < L.dr * 1.2 && y > L.dy - L.dr * 0.3 && y < L.dy + cupDown(it.cup) * L.dr) this.putBack(S);
        return;
      }
      if (it.stage === 'top' && bn) this.addTop(S, bn.k);
    },
    up: function (S) {
      var d = S.drag, it = S.item; S.drag = null; if (!d || !isDr(it)) return;
      if (d.blend) { if (it.blend < 1) S.say('Trzymaj dłużej, aż owoce się zmiksują.'); return; }
      if (!d.dpour) return;
      var df = pourDiff(S.ticket.order, it);
      if (df == null) return;
      if (Math.abs(df) <= FILL_Z) { S.sfx('star'); S.say('W sam raz!'); S.sparkle(S.L.dx, S.L.dy); }
      else if (df < 0) S.say('Jeszcze trochę: przytrzymaj dłużej.');
      else S.say('Trochę za dużo. Możesz wylać: ↺ Wylej.');
    },
    hint: function (S) {
      var it = S.item;
      if (drinkLocked(S)) { var k = DRINKS[0].at - S.shifts; return 'Napoje otworzą się za ' + k + ' ' + H.pl(k, 'zmianę', 'zmiany', 'zmian') + '.'; }
      if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (!isDr(it)) return 'To zamówienie to lody. ' + LODY.whereText[LODY.where(it)];
      if (it.stage === 'plate') return LODY.whereText.podaj;
      if (!it.cup) return 'Wybierz kubek, jak na karteczce.';
      var o = S.ticket.order;
      if (it.stage === 'fill') {
        if (it.cup === 'shake' && it.blend < 1) return it.fruits.length < o.fruits.length || !it.fruits.length ? 'Wrzuć do blendera owoce z karteczki.' : 'Przytrzymaj blender, aż owoce się zmiksują.';
        if (pourDone(o, it)) return 'Pełne! Teraz dodatki.';
        return it.cup === 'shake' ? 'Przytrzymaj blender i nalej shake do kreski.' : 'Przytrzymaj ' + (it.cup === 'slush' ? 'kranik' : 'dzbanek') + ' ze smakiem z karteczki. Puść przy kresce.';
      }
      return dTopsDone(o, it) ? 'Wszystko jest! Podaj gościowi.' : 'Dodaj to, co na karteczce: dotknij pudełka.';
    },
    buttons: function (S) {
      var it = S.item; if (!it) return noItem(S);
      if (!isDr(it) || it.stage === 'plate') return goWhere(S);
      if (!it.cup) return [];
      var o = S.ticket.order, self = this, undo;
      if (it.stage === 'fill') {
        // "↺" pours the drink out; then takes the fruit out of the blender; then puts the cup back
        if (drinkTotal(it.layers) > 0.005) undo = { id: 'wylej', label: '↺ Wylej', on: function () { it.layers = []; S.sfx('splash'); } };
        else if (it.fruits.length) undo = { id: 'wyjmij', label: '↺ Wyjmij owoce', on: function () { it.fruits = []; it.blend = 0; S.sfx('pop'); } };
        else undo = { id: 'putBack', label: '↺ Odłóż kubek', on: function () { self.putBack(S); } };
        return [undo, { id: 'next', label: 'Dodatki →', main: true, disabled: drinkTotal(realLayers(it)) < 0.05, pulse: pourDone(o, it), on: function () { it.stage = 'top'; S.sfx('whoosh'); self.layout(S); } }];
      }
      var any = it.ice || it.cream || it.straw || it.par;
      undo = any ? { id: 'clear', label: '↺ Zdejmij', on: function () { it.ice = 0; it.cream = it.straw = it.par = false; S.sfx('whoosh'); } }
        : { id: 'backF', label: '← Nalewanie', on: function () { it.stage = 'fill'; S.sfx('whoosh'); self.layout(S); } };
      return [undo, { id: 'serve', label: 'Podaj →', main: true, pulse: dTopsDone(o, it), on: function () { it.stage = 'plate'; S.sfx('whoosh'); S.go('podaj'); } }];
    }
  };

  NG.restauracje.add(LODY);
})();
