/*
 * Restauracje: Burgerownia Bułeczka. A module for games/restauracje.js (the contract is described there).
 * A guest orders a set: a burger, a drink and (from FRIES_AT shifts) fries. Later (ING[].at) the drink may come
 * with ice cubes, the fryer gets a second basket for nuggets, some guests want only nuggets and fries (no burger)
 * and some a kids' meal: a small burger with ketchup and small fries in a colourful box with a toy.
 * Now and then (BIG_P, from BIG_AT shifts) a guest wants a giant burger: two patties and 12 layers in the middle;
 * its ticket and pattern card glow gold.
 *   Grill: put the patty on, flip it and take it off when the needle is in the frame (both sides count).
 *   Składanie: drop the layers on the bun from the bottom up, in the order of the ticket, as straight as you can.
 *     Sauces come from squeeze bottles: drag along the burger, the more of it is covered the better.
 *     A kids' meal then goes into the box with the toy from the ticket.
 *   Napoje: hold a tap to pour up to the line, tap the ice chute once for each cube; lower the fries (and the
 *     nuggets) into the oil and lift them when golden.
 * The three stations can be done in any order, so the drink can be poured while the patty sizzles.
 * Layer sizes are in units of the burger width.
 */
(function () {
  'use strict';
  if (!window.NG || !NG.restauracje) return;
  var H = NG.restauracje.H, INK = H.INK, MUTED = H.MUTED, GOLD = H.GOLD, GREEN = H.GREEN, REDUCED = H.REDUCED;
  var clamp = H.clamp, rnd = H.rnd, rint = H.rint, pick = H.pick, lerp = H.lerp, shuffle = H.shuffle, mix = H.mix;
  var rr = H.rr, ink = H.ink, circle = H.circle, flame = H.flame, txt = H.txt, starPath = H.starPath;

  var GRILL_S = 11, BUSY_S = 5, ZONE = 0.1, POUR_S = 1.9, FRY_S = 9, NUG_S = 10, FRY_C = 0.6, FRY_Z = 0.13, MAX_STACK = 14;
  var BIG_AT = 4, BIG_P = 0.1, BIG_N = 12;   // the giant burger: from shift, chance, layers between the buns (2 of them patties)
  var FRIES_AT = 3, ICE_AT = 4, NUG_AT = 5, KIDS_AT = 7, ICE_MAX = 4, KIDS_W = 0.76, CELLS = 12, SAUCE_SPAN = 0.84;
  var DONE = [{ n: 'lekko', c: 0.3, f: 1 }, { n: 'średnio', c: 0.55, f: 2 }, { n: 'mocno', c: 0.8, f: 3 }];
  // everything that unlocks with shifts: layers, sauces (squeezed, not dropped) and the side things (side: true)
  var ING = [
    { k: 'salata', n: 'sałata', at: 0 }, { k: 'ser', n: 'ser', at: 0 }, { k: 'pomidor', n: 'pomidor', at: 0 },
    { k: 'ketchup', n: 'ketchup', at: 1, sauce: true }, { k: 'ogorek', n: 'ogórek', at: 2 }, { k: 'frytki', n: 'frytki', at: FRIES_AT, side: true },
    { k: 'cebula', n: 'cebula', at: 4 }, { k: 'lod', n: 'kostki lodu', at: ICE_AT, side: true },
    { k: 'musztarda', n: 'musztarda', at: 5, sauce: true }, { k: 'nuggetsy', n: 'nuggetsy', at: NUG_AT, side: true },
    { k: 'bekon', n: 'bekon', at: 6 }, { k: 'zestaw', n: 'zestaw dziecięcy', at: KIDS_AT, side: true },
    { k: 'jajko', n: 'jajko', at: 8 }, { k: 'majonez', n: 'majonez', at: 9, sauce: true }, { k: 'bbq', n: 'sos BBQ', at: 10, sauce: true }
  ];
  var NAME = { kotlet: 'kotlet', bbq: 'BBQ' }; ING.forEach(function (i) { if (!NAME[i.k]) NAME[i.k] = i.n; });
  var SAUCE = { ketchup: '#d9412e', musztarda: '#f2c21d', majonez: '#fff4d2', bbq: '#7a3417' };
  var TH = { kotlet: 0.17, ser: 0.06, salata: 0.08, pomidor: 0.085, ogorek: 0.065, cebula: 0.065, bekon: 0.075, jajko: 0.1, ketchup: 0.05, musztarda: 0.05, majonez: 0.05, bbq: 0.05 };
  var BUN_B = 0.16, BUN_T = 0.3;
  var DRINKS = [{ k: 'pom', n: 'sok pomarańczowy', c: '#f6a21e' }, { k: 'mal', n: 'sok malinowy', c: '#e0457b' }, { k: 'cyt', n: 'lemoniada', c: '#f1dc45' }];
  var DRINKB = {}; DRINKS.forEach(function (d) { DRINKB[d.k] = d; });
  var LINES = [0.55, 0.85];   // small and large drink
  var TOYS = [{ k: 'auto', n: 'Autko' }, { k: 'pilka', n: 'Piłka' }, { k: 'mis', n: 'Miś' }, { k: 'kaczka', n: 'Kaczuszka' }];
  var TOYN = {}; TOYS.forEach(function (t) { TOYN[t.k] = t.n; });
  var FRY = [{ k: 'fries', o: 'fries', n: 'frytki', s: FRY_S }, { k: 'nuggets', o: 'nuggets', n: 'nuggetsy', s: NUG_S }];
  function has(shifts, k) { for (var i = 0; i < ING.length; i++) if (ING[i].k === k) return shifts >= ING[i].at; return false; }
  function layersFor(shifts) { return ING.filter(function (i) { return !i.side && shifts >= i.at; }); }

  var PATTY = [[0, '#ec98a2'], [0.3, '#b9714f'], [0.55, '#8a4f2c'], [0.8, '#5e3620'], [1, '#33201a']];
  function pattyCol(b) {
    b = clamp(b, 0, 1);
    for (var i = 1; i < PATTY.length; i++) if (b <= PATTY[i][0]) return mix(PATTY[i - 1][1], PATTY[i][1], (b - PATTY[i - 1][0]) / (PATTY[i][0] - PATTY[i - 1][0]));
    return PATTY[PATTY.length - 1][1];
  }
  function friesCol(c) { return c <= FRY_C ? mix('#fff3c4', '#f5b92a', c / FRY_C) : mix('#f5b92a', '#7a4a22', (c - FRY_C) / (1 - FRY_C)); }
  function nugCol(c) { return c <= FRY_C ? mix('#f7e7c6', '#e3a43c', c / FRY_C) : mix('#e3a43c', '#6e3f1c', (c - FRY_C) / (1 - FRY_C)); }
  function zoneScore(v, c, z) { var d = Math.abs(v - c); return d <= z ? 1 : clamp(1 - (d - z) / 0.3, 0.1, 1); }
  function covOf(l) { if (!l.cov) return 1; var n = 0; l.cov.forEach(function (v) { n += v ? 1 : 0; }); return n / l.cov.length; }

  // =====================================================================
  // Drawing: the burger from the side. A layer sits on y (its bottom), centred on x, burger width w.
  // =====================================================================
  function drawLayer(g, k, x, y, w, cook, cov) {
    var h = (TH[k] || 0.08) * w, lw = Math.max(1, w * 0.022), i;
    if (k === 'kotlet') {
      rr(g, x - w * 0.5, y - h, w, h, h * 0.45); g.fillStyle = pattyCol(cook == null ? 0.55 : cook); g.fill(); ink(g, lw);
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = lw; g.beginPath(); g.moveTo(x - w * 0.36, y - h * 0.62); g.lineTo(x + w * 0.2, y - h * 0.62); g.stroke();
    } else if (k === 'ser') {
      g.beginPath(); g.moveTo(x - w * 0.53, y - h); g.lineTo(x + w * 0.53, y - h); g.lineTo(x + w * 0.53, y); g.lineTo(x + w * 0.4, y + h * 1.5); g.lineTo(x + w * 0.2, y); g.lineTo(x - w * 0.53, y); g.closePath();
      g.fillStyle = '#ffd23f'; g.fill(); ink(g, lw);
    } else if (k === 'salata') {
      g.beginPath(); g.moveTo(x - w * 0.56, y - h);
      g.lineTo(x + w * 0.56, y - h);
      for (i = 0; i < 7; i++) { var x1 = x + w * 0.56 - (i + 1) * w * 0.16, xm = x + w * 0.56 - (i + 0.5) * w * 0.16; g.quadraticCurveTo(xm, y + h * 0.75, x1, y - h * 0.25); }
      g.closePath(); g.fillStyle = '#6cc04a'; g.fill(); ink(g, lw);
    } else if (k === 'pomidor') {
      [-0.26, 0.26].forEach(function (d) {
        rr(g, x + (d - 0.24) * w, y - h, w * 0.48, h, h * 0.5); g.fillStyle = '#e2533f'; g.fill(); ink(g, lw);
        rr(g, x + (d - 0.17) * w, y - h * 0.68, w * 0.34, h * 0.36, h * 0.18); g.fillStyle = '#f58d77'; g.fill();
      });
    } else if (k === 'ogorek') {
      [-0.32, 0, 0.32].forEach(function (d) {
        g.beginPath(); g.ellipse(x + d * w, y - h / 2, w * 0.15, h / 2, 0, 0, 7); g.fillStyle = '#3e9d4b'; g.fill(); ink(g, lw);
        g.beginPath(); g.ellipse(x + d * w, y - h / 2, w * 0.1, h * 0.26, 0, 0, 7); g.fillStyle = '#b6e08a'; g.fill();
      });
    } else if (k === 'cebula') {
      [-0.3, 0, 0.3].forEach(function (d) {
        g.beginPath(); g.ellipse(x + d * w, y - h / 2, w * 0.16, h / 2, 0, 0, 7); g.fillStyle = '#b565c9'; g.fill(); ink(g, lw);
        g.beginPath(); g.ellipse(x + d * w, y - h / 2, w * 0.1, h * 0.24, 0, 0, 7); g.fillStyle = '#f7e9fb'; g.fill();
      });
    } else if (k === 'bekon' || SAUCE[k]) {
      // a wavy strip; a squeezed sauce is drawn only where it was squeezed (cov: cells along the burger)
      var sau = !!SAUCE[k], th = sau ? h * 0.55 : h * 0.62, n = sau ? 7 : 5, a = h * 0.22, span = w * (sau ? SAUCE_SPAN : 1.04), N = n * 4;
      g.beginPath();
      var on = false;
      for (i = 0; i <= N; i++) {
        var px = x - span / 2 + span * i / N, py = y - h / 2 + Math.sin(i / 4 * Math.PI * 2) * a;
        var ok = !cov || cov[clamp(Math.floor(i / N * cov.length), 0, cov.length - 1)];
        if (ok && !on) { g.moveTo(px, py); g.lineTo(px + 0.01, py); } else if (ok) g.lineTo(px, py);
        on = ok;
      }
      g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = th + lw * 2; g.stroke();
      g.strokeStyle = k === 'bekon' ? '#c8432d' : SAUCE[k]; g.lineWidth = th; g.stroke();
      if (k === 'bekon') { g.strokeStyle = '#f7b5a6'; g.lineWidth = th * 0.3; g.stroke(); }
    } else if (k === 'jajko') {
      rr(g, x - w * 0.5, y - h * 0.5, w, h * 0.5, h * 0.25); g.fillStyle = '#fff'; g.fill(); ink(g, lw);
      g.beginPath(); g.arc(x + w * 0.04, y - h * 0.48, w * 0.14, Math.PI, 0); g.closePath(); g.fillStyle = '#ffc93c'; g.fill(); ink(g, lw);
    }
  }
  function bunBottom(g, x, y, w) {
    var h = BUN_B * w;
    g.beginPath(); g.moveTo(x - w * 0.5, y - h); g.lineTo(x + w * 0.5, y - h); g.lineTo(x + w * 0.5, y - h * 0.5); g.quadraticCurveTo(x + w * 0.5, y, x + w * 0.38, y); g.lineTo(x - w * 0.38, y); g.quadraticCurveTo(x - w * 0.5, y, x - w * 0.5, y - h * 0.5); g.closePath();
    g.fillStyle = '#e9a13f'; g.fill(); ink(g, Math.max(1, w * 0.022));
  }
  function bunTop(g, x, y, w) {
    var h = BUN_T * w;
    g.beginPath(); g.moveTo(x - w * 0.52, y); g.bezierCurveTo(x - w * 0.52, y - h * 1.32, x + w * 0.52, y - h * 1.32, x + w * 0.52, y); g.closePath();
    g.fillStyle = '#e9a13f'; g.fill(); ink(g, Math.max(1, w * 0.022));
    [[-0.26, 0.55, 0.3], [0, 0.78, -0.2], [0.24, 0.58, 0.5], [-0.1, 0.42, -0.5], [0.12, 0.36, 0.2]].forEach(function (p) { g.beginPath(); g.ellipse(x + p[0] * w, y - h * p[1], w * 0.035, w * 0.018, p[2], 0, 7); g.fillStyle = '#fff6d8'; g.fill(); });
  }
  function stackUnits(keys, gap) { var u = BUN_B + BUN_T + gap * (keys.length + 1); keys.forEach(function (k) { u += TH[k] || 0.08; }); return u; }
  // layers: [{ k, dx, cook, t0, cov }]; opt: gap (units), top (draw the top bun), topT0, mark (index to point at), now
  function drawStack(g, x, y, w, layers, opt) {
    opt = opt || {};
    var gap = (opt.gap || 0) * w, yy = y, now = opt.now || 0, fall = function (t0) { if (t0 == null || REDUCED) return 0; var a = (now - t0) / 0.22; return a >= 1 ? 0 : (1 - a * a) * w * 0.9; };
    bunBottom(g, x, yy, w); yy -= BUN_B * w + gap;
    layers.forEach(function (l, i) {
      var lx = x + (l.dx || 0) * w, ly = yy - fall(l.t0);
      drawLayer(g, l.k, lx, ly, w, l.cook, l.cov);
      if (opt.mark === i) { g.beginPath(); g.moveTo(x - w * 0.62, yy - TH[l.k] * w / 2); g.lineTo(x - w * 0.82, yy - TH[l.k] * w / 2 - w * 0.09); g.lineTo(x - w * 0.82, yy - TH[l.k] * w / 2 + w * 0.09); g.closePath(); g.fillStyle = GOLD; g.fill(); ink(g, Math.max(1, w * 0.02)); }
      yy -= (TH[l.k] || 0.08) * w + gap;
    });
    if (opt.top) bunTop(g, x + (opt.topDx || 0) * w, yy - fall(opt.topT0), w);
    return yy;
  }
  // a squeeze bottle standing on (x, y), s tall with the nozzle
  function drawBottle(g, k, x, y, s) {
    var bw = s * 0.46, bh = s * 0.7, lw = Math.max(1, s * 0.045);
    g.beginPath(); g.moveTo(x - bw * 0.3, y - bh + 1); g.lineTo(x - bw * 0.1, y - s * 0.94); g.lineTo(x + bw * 0.1, y - s * 0.94); g.lineTo(x + bw * 0.3, y - bh + 1); g.closePath();
    g.fillStyle = '#e6ebf4'; g.fill(); ink(g, lw);
    rr(g, x - bw / 2, y - bh, bw, bh, bw * 0.32); g.fillStyle = SAUCE[k]; g.fill(); ink(g, lw);
    rr(g, x - bw * 0.34, y - bh * 0.64, bw * 0.68, bh * 0.32, bw * 0.08); g.fillStyle = k === 'majonez' ? '#ffd95a' : '#fff'; g.fill(); ink(g, lw * 0.7);
    circle(g, x, y - bh * 0.48, bw * 0.1); g.fillStyle = k === 'majonez' ? '#fff' : SAUCE[k]; g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)'; rr(g, x - bw * 0.36, y - bh * 0.92, bw * 0.12, bh * 0.22, bw * 0.06); g.fill();
  }
  function drawCube(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    rr(g, -s / 2, -s / 2, s, s, s * 0.22); g.fillStyle = 'rgba(226,246,255,.92)'; g.fill(); ink(g, Math.max(1, s * 0.1));
    g.beginPath(); g.moveTo(-s * 0.26, s * 0.12); g.lineTo(-s * 0.26, -s * 0.24); g.lineTo(s * 0.1, -s * 0.24); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * 0.1); g.lineCap = 'round'; g.stroke();
    g.restore();
  }
  function drawCup(g, x, y, w, col, fill, line, ice) {
    var h = w * 1.35, tw = w * 0.5, bw = w * 0.36;
    function body() { g.beginPath(); g.moveTo(x - tw, y - h); g.lineTo(x + tw, y - h); g.lineTo(x + bw, y); g.lineTo(x - bw, y); g.closePath(); }
    body(); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
    if (col && fill > 0) { g.save(); body(); g.clip(); g.fillStyle = col; g.fillRect(x - tw, y - h * clamp(fill, 0, 1), tw * 2, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - tw, y - h * clamp(fill, 0, 1), tw * 2, Math.max(1.5, h * 0.04)); g.restore(); }
    if (ice > 0) {   // the cubes float in a row on top of the drink (easy to count), or lie on the bottom of an empty cup
      var wet = col && fill > 0.12, n = Math.min(ice, ICE_MAX), s = wet ? Math.min(w * 0.28, w * 0.8 / n) : w * 0.27;
      g.save(); body(); g.clip();
      for (var i = 0; i < n; i++) {
        var cx = wet ? x + (i - (n - 1) / 2) * s * 1.06 : x + (i % 2 ? 0.15 : -0.15) * w + (n % 2 && i === n - 1 ? 0.15 * w : 0);
        var cy = wet ? y - h * clamp(fill, 0, 1) + s * 0.22 : y - s * (0.62 + Math.floor(i / 2) * 1.02);
        drawCube(g, cx, cy, s, (i % 2 ? -0.18 : 0.15));
      }
      g.restore();
    }
    body(); ink(g, Math.max(1.2, w * 0.05));
    if (line != null) {
      var ly = y - h * line, lw2 = lerp(bw, tw, line);
      g.setLineDash([Math.max(2, w * 0.1), Math.max(2, w * 0.08)]); g.beginPath(); g.moveTo(x - lw2, ly); g.lineTo(x + lw2, ly); g.strokeStyle = INK; g.lineWidth = Math.max(1, w * 0.045); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(x + lw2 + w * 0.06, ly); g.lineTo(x + lw2 + w * 0.26, ly - w * 0.1); g.lineTo(x + lw2 + w * 0.26, ly + w * 0.1); g.closePath(); g.fillStyle = '#e2533f'; g.fill();
    }
  }
  function drawFriesBox(g, x, y, w, cook) {
    var col = friesCol(cook == null ? FRY_C : cook), lw = Math.max(1, w * 0.05);
    [-0.3, -0.12, 0.06, 0.24, -0.2, 0.15].forEach(function (d, i) { rr(g, x + d * w - w * 0.06, y - w * (1.25 - (i % 3) * 0.1), w * 0.13, w * 0.8, w * 0.04); g.fillStyle = col; g.fill(); ink(g, lw * 0.7); });
    g.beginPath(); g.moveTo(x - w * 0.42, y - w * 0.72); g.quadraticCurveTo(x, y - w * 0.56, x + w * 0.42, y - w * 0.72); g.lineTo(x + w * 0.32, y); g.lineTo(x - w * 0.32, y); g.closePath();
    g.fillStyle = '#e2533f'; g.fill(); ink(g, lw);
    rr(g, x - w * 0.12, y - w * 0.46, w * 0.24, w * 0.24, w * 0.05); g.fillStyle = '#ffd95a'; g.fill();
  }
  function drawNugget(g, x, y, r, col, a) {
    g.beginPath();
    for (var i = 0; i <= 16; i++) { var t = i / 16 * Math.PI * 2, q = r * (1 + 0.1 * Math.sin(t * 3 + a)); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * q * 1.18, y + Math.sin(t) * q * 0.86); }
    g.closePath(); g.fillStyle = col; g.fill(); ink(g, Math.max(1, r * 0.16));
    g.fillStyle = 'rgba(255,255,255,.35)'; circle(g, x - r * 0.35, y - r * 0.25, r * 0.14); g.fill(); circle(g, x + r * 0.3, y - r * 0.05, r * 0.1); g.fill();
  }
  function drawNugBox(g, x, y, w, cook) {
    var col = nugCol(cook == null ? FRY_C : cook), lw = Math.max(1, w * 0.05);
    rr(g, x - w * 0.42, y - w * 0.98, w * 0.84, w * 0.56, w * 0.1); g.fillStyle = '#2f6cb5'; g.fill(); ink(g, lw);
    [[-0.2, -0.52, 0.2], [0.2, -0.54, 1.6], [0.01, -0.7, 3.1]].forEach(function (p) { drawNugget(g, x + p[0] * w, y + p[1] * w, w * 0.15, col, p[2]); });
    g.beginPath(); g.moveTo(x - w * 0.46, y - w * 0.5); g.lineTo(x + w * 0.46, y - w * 0.5); g.lineTo(x + w * 0.36, y); g.lineTo(x - w * 0.36, y); g.closePath();
    g.fillStyle = '#3f86d8'; g.fill(); ink(g, lw);
    starPath(g, x, y - w * 0.25, w * 0.14); g.fillStyle = '#ffd95a'; g.fill();
  }
  // the kids' meal box standing on (x, y), w wide; open: the flaps folded out and inner(top) draws what is inside;
  // fk: the height of the front wall (a lower one shows more of the burger inside)
  function drawKidsBox(g, x, y, w, open, inner, fk) {
    var lw = Math.max(1, w * 0.025), fh = w * (fk || 0.34), top = y - fh;
    if (open) {
      g.beginPath(); g.moveTo(x - w * 0.46, top); g.lineTo(x - w * 0.42, top - w * 0.16); g.lineTo(x + w * 0.42, top - w * 0.16); g.lineTo(x + w * 0.46, top); g.closePath();
      g.fillStyle = '#5e37a6'; g.fill(); ink(g, lw);
      [-1, 1].forEach(function (s) {
        g.beginPath(); g.moveTo(x + s * w * 0.5, top); g.lineTo(x + s * w * 0.66, top - w * 0.15); g.lineTo(x + s * w * 0.46, top - w * 0.2); g.lineTo(x + s * w * 0.3, top); g.closePath();
        g.fillStyle = '#a783ea'; g.fill(); ink(g, lw);
      });
      if (inner) inner(top);
    }
    g.beginPath(); g.moveTo(x - w * 0.5, top); g.lineTo(x + w * 0.5, top); g.lineTo(x + w * 0.45, y); g.lineTo(x - w * 0.45, y); g.closePath();
    g.fillStyle = '#8a5cd6'; g.fill(); ink(g, lw);
    [[-0.34, 0.3, '#ffd95a'], [0.3, 0.62, '#6cc04a'], [-0.18, 0.76, '#f39cab'], [0.36, 0.24, '#f39cab'], [-0.38, 0.72, '#6cc04a'], [0.16, 0.2, '#ffd95a']].forEach(function (p) { circle(g, x + p[0] * w, top + p[1] * fh, w * 0.03); g.fillStyle = p[2]; g.fill(); });
    starPath(g, x, top + fh * 0.5, fh * 0.34); g.fillStyle = '#ffd95a'; g.fill(); ink(g, lw * 0.8);
    if (!open) {
      g.beginPath(); g.moveTo(x - w * 0.5, top); g.lineTo(x - w * 0.14, top - w * 0.2); g.lineTo(x + w * 0.14, top - w * 0.2); g.lineTo(x + w * 0.5, top); g.closePath();
      g.fillStyle = '#a783ea'; g.fill(); ink(g, lw);
      g.beginPath(); g.moveTo(x, top - w * 0.2); g.lineTo(x, top); g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = lw; g.stroke();
      g.beginPath(); g.arc(x, top - w * 0.2, w * 0.12, Math.PI, 0); g.strokeStyle = INK; g.lineWidth = lw * 4.2; g.lineCap = 'round'; g.stroke();
      g.strokeStyle = '#f2b51d'; g.lineWidth = lw * 2.2; g.stroke();
    }
    return top;
  }
  // a toy centred on (x, y), about s big
  function drawToy(g, k, x, y, s) {
    var lw = Math.max(1, s * 0.05);
    if (k === 'auto') {
      g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.06); g.lineTo(x - s * 0.18, y - s * 0.34); g.lineTo(x + s * 0.16, y - s * 0.34); g.lineTo(x + s * 0.3, y - s * 0.06); g.closePath();
      g.fillStyle = '#e2533f'; g.fill(); ink(g, lw);
      g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.08); g.lineTo(x - s * 0.13, y - s * 0.27); g.lineTo(x + s * 0.12, y - s * 0.27); g.lineTo(x + s * 0.2, y - s * 0.08); g.closePath();
      g.fillStyle = '#d6efff'; g.fill(); ink(g, lw * 0.8);
      rr(g, x - s * 0.48, y - s * 0.1, s * 0.96, s * 0.3, s * 0.1); g.fillStyle = '#e2533f'; g.fill(); ink(g, lw);
      circle(g, x + s * 0.4, y - s * 0.01, s * 0.04); g.fillStyle = '#ffd95a'; g.fill();
      [-0.26, 0.26].forEach(function (d) { circle(g, x + d * s, y + s * 0.2, s * 0.13); g.fillStyle = INK; g.fill(); circle(g, x + d * s, y + s * 0.2, s * 0.06); g.fillStyle = '#c9d6ea'; g.fill(); });
    } else if (k === 'pilka') {
      var r = s * 0.4;
      g.save(); circle(g, x, y, r); g.clip();
      g.fillStyle = '#fff'; g.fillRect(x - r, y - r, r * 2, r * 2);
      g.fillStyle = '#e2533f'; g.beginPath(); g.ellipse(x - r * 0.95, y, r * 0.6, r * 1.2, 0, 0, 7); g.fill();
      g.fillStyle = '#3f86d8'; g.beginPath(); g.ellipse(x + r * 0.95, y, r * 0.6, r * 1.2, 0, 0, 7); g.fill();
      g.fillStyle = '#f2c21d'; g.beginPath(); g.ellipse(x, y, r * 0.22, r * 1.2, 0, 0, 7); g.fill();
      g.restore();
      circle(g, x, y, r); ink(g, lw);
      g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.45, r * 0.18, r * 0.1, -0.6, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    } else if (k === 'mis') {
      [-1, 1].forEach(function (d) { circle(g, x + d * s * 0.27, y - s * 0.27, s * 0.13); g.fillStyle = '#b9714f'; g.fill(); ink(g, lw); circle(g, x + d * s * 0.27, y - s * 0.27, s * 0.06); g.fillStyle = '#f3c7a5'; g.fill(); });
      circle(g, x, y, s * 0.35); g.fillStyle = '#b9714f'; g.fill(); ink(g, lw);
      g.beginPath(); g.ellipse(x, y + s * 0.12, s * 0.16, s * 0.12, 0, 0, 7); g.fillStyle = '#f3d9b8'; g.fill();
      circle(g, x, y + s * 0.07, s * 0.05); g.fillStyle = INK; g.fill();
      [-1, 1].forEach(function (d) { circle(g, x + d * s * 0.12, y - s * 0.06, s * 0.042); g.fillStyle = INK; g.fill(); });
    } else if (k === 'kaczka') {
      g.beginPath(); g.ellipse(x + s * 0.06, y + s * 0.12, s * 0.4, s * 0.24, 0, 0, 7); g.fillStyle = '#ffd23f'; g.fill(); ink(g, lw);
      g.beginPath(); g.moveTo(x - s * 0.33, y - s * 0.2); g.lineTo(x - s * 0.52, y - s * 0.12); g.lineTo(x - s * 0.33, y - s * 0.06); g.closePath(); g.fillStyle = '#f39a2a'; g.fill(); ink(g, lw);
      circle(g, x - s * 0.15, y - s * 0.16, s * 0.2); g.fillStyle = '#ffd23f'; g.fill(); ink(g, lw);
      circle(g, x - s * 0.2, y - s * 0.2, s * 0.04); g.fillStyle = INK; g.fill();
      g.beginPath(); g.arc(x + s * 0.1, y + s * 0.08, s * 0.16, 0.2, 2.6); g.strokeStyle = '#e0a800'; g.lineWidth = lw; g.stroke();
    }
  }
  // patty from above (the grill)
  function drawPattyTop(g, x, y, r, v) {
    circle(g, x, y, r); g.fillStyle = pattyCol(v); g.fill(); ink(g, Math.max(2, r * 0.07));
    g.save(); circle(g, x, y, r * 0.93); g.clip();
    if (v > 0.12) { g.strokeStyle = 'rgba(40,20,10,' + clamp(v * 0.7, 0, 0.6) + ')'; g.lineWidth = r * 0.09; for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x - r, y + i * r * 0.36 - r * 0.2); g.lineTo(x + r, y + i * r * 0.36 + r * 0.2); g.stroke(); } }
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.4, r * 0.35, r * 0.16, -0.5, 0, 7); g.fill();
    g.restore();
  }
  function flamesBadge(g, x, y, fs, n) {
    var bw = fs * 6.4, bh = fs * 2.5;
    rr(g, x, y, bw, bh, bh / 2); g.fillStyle = '#fff'; g.fill(); ink(g, Math.max(1, fs * 0.22));
    for (var i = 0; i < 3; i++) flame(g, x + bh * 0.5 + i * fs * 1.9, y + bh * 0.5, fs * 0.82, i < n);
  }

  // the order as a picture: the main dish on the left (burger, kids' box or nuggets), then the drink and the sides
  function drawOrder(g, o, w, h) {
    var pad = Math.max(4, h * 0.06), base = h - pad - h * 0.04, gap = 0.035, fs = Math.min(h * 0.075, w * 0.03), right = 0.5;
    if (o.kids) {
      var kw = Math.min(w * 0.3, h * 0.85), kx = pad + kw * 0.68;
      drawKidsBox(g, kx, base, kw, true, function (top) { drawToy(g, o.toy, kx + kw * 0.12, top - kw * 0.12, kw * 0.52); });
      var sb = Math.min(w * 0.15, h * 0.42, (h - pad * 2 - h * 0.1) / stackUnits(o.layers, gap)), sx = kx + kw * 0.68 + sb * 0.56;
      drawStack(g, sx, h - fs * 2.5 - 5, sb, o.layers.map(function (k) { return { k: k, cook: DONE[o.done].c }; }), { gap: gap, top: true });
      right = (sx - fs * 3.2) / w;   // the flames under the small burger
    } else if (o.layers.length) {
      var units = stackUnits(o.layers, gap), bw = Math.min(w * 0.36, (h - pad * 2 - h * 0.1) / units);
      if (o.big) { bigGlow(g, pad + w * 0.21, base - units * bw / 2, Math.max(units * bw * 0.62, bw * 0.85)); }
      drawStack(g, pad + w * 0.21, base, bw, o.layers.map(function (k) { return { k: k, cook: DONE[o.done].c }; }), { gap: gap, top: true });
    } else drawNugBox(g, pad + w * 0.2, base, Math.min(w * 0.27, h * 0.78));
    if (o.layers.length) flamesBadge(g, w * right, h - fs * 2.5 - 2, fs, DONE[o.done].f);
    var items = ['cup'].concat(o.fries ? ['fries'] : []).concat(o.nuggets && o.layers.length ? ['nug'] : []);
    var xs = items.length === 3 ? [0.58, 0.75, 0.91] : items.length === 2 ? (o.kids ? [0.7, 0.88] : [0.62, 0.85]) : [0.64];
    var cw = Math.min(w * 0.15, h * 0.3) * (items.length === 3 ? 0.84 : 1) * (o.kids ? 0.84 : 1), cy = h * 0.74;
    items.forEach(function (k, i) {
      var x = w * xs[i];
      if (k === 'cup') drawCup(g, x, cy, cw, DRINKB[o.drink].c, LINES[o.size], null, o.ice || 0);
      else if (k === 'fries') drawFriesBox(g, x, cy, cw * 0.95);
      else drawNugBox(g, x, cy, cw * 1.05);
    });
  }

  // =====================================================================
  // Orders, items, scoring
  // =====================================================================
  function iceFor(shifts) { return has(shifts, 'lod') && Math.random() < 0.4 ? rint(1, 3) : 0; }
  function burgerOrder(shifts) {
    if (shifts >= BIG_AT && Math.random() < BIG_P) return bigOrder(shifts);
    var r = Math.random();
    if (has(shifts, 'zestaw') && r < (shifts - KIDS_AT < 2 ? 0.3 : 0.18)) return kidsOrder(shifts);
    if (has(shifts, 'nuggetsy') && r > (shifts - NUG_AT < 2 ? 0.72 : 0.8)) return nugOrder(shifts);
    var ings = layersFor(shifts).map(function (i) { return i.k; });
    var nx = shifts < 1 ? 2 : shifts < 3 ? rint(2, 3) : shifts < 6 ? rint(2, 4) : rint(3, 4);
    var newest = layersFor(shifts).sort(function (a, b) { return b.at - a.at; })[0];
    var extra = [], sauces = 0;   // at most two sauces on one burger
    shuffle(ings.slice()).forEach(function (k) { if (extra.length >= nx || (SAUCE[k] && sauces >= 2)) return; if (SAUCE[k]) sauces++; extra.push(k); });
    if (newest && newest.at > 0 && shifts - newest.at < 3 && extra.indexOf(newest.k) < 0 && Math.random() < 0.45) extra[SAUCE[newest.k] && sauces >= 2 ? extra.map(function (k) { return !!SAUCE[k]; }).indexOf(true) : 0] = newest.k;
    var layers = extra.slice();
    layers.splice(shifts < 1 || Math.random() < 0.55 ? 0 : 1, 0, 'kotlet');
    if (shifts >= 1 && Math.random() < (shifts >= 4 ? 0.45 : 0.3)) layers.splice(rint(layers.indexOf('kotlet') + 1, layers.length), 0, 'kotlet');   // a double burger
    var si = layers.indexOf('ser');
    if (shifts >= 1 && si > layers.indexOf('kotlet') && Math.random() < 0.35) { layers.splice(si, 1); layers.splice(layers.indexOf('kotlet'), 0, 'ser'); }   // cheese under the patty
    return { layers: layers, done: shifts < 1 ? 1 : rint(0, 2), drink: pick(DRINKS).k, size: shifts < 1 ? 1 : rint(0, 1), fries: shifts >= FRIES_AT && Math.random() < 0.6, nuggets: has(shifts, 'nuggetsy') && Math.random() < 0.2, ice: iceFor(shifts), kids: false, toy: null };
  }
  // the giant burger: 2 patties and 10 other layers (never the same twice in a row, at most two sauces)
  function bigOrder(shifts) {
    var ings = layersFor(shifts).map(function (i) { return i.k; }).filter(function (k) { return k !== 'kotlet'; }), mid = [], sauces = 0, tries = 0;
    while (mid.length < BIG_N - 2 && tries++ < 200) {
      var k = pick(ings);
      if (k === mid[mid.length - 1] || (SAUCE[k] && sauces >= 2) || mid.filter(function (x) { return x === k; }).length >= 2) continue;
      if (SAUCE[k]) sauces++;
      mid.push(k);
    }
    var layers = ['kotlet'].concat(mid);
    layers.splice(rint(4, layers.length - 3), 0, 'kotlet');
    return { layers: layers, big: true, done: rint(0, 2), drink: pick(DRINKS).k, size: 1, fries: shifts >= FRIES_AT, nuggets: false, ice: iceFor(shifts), kids: false, toy: null };
  }
  // a golden glow with twinkling stars behind the giant burger (ticket, pattern card)
  function bigGlow(g, x, y, r) {
    var gr = g.createRadialGradient(x, y, r * 0.15, x, y, r);
    gr.addColorStop(0, 'rgba(255,206,60,.95)'); gr.addColorStop(0.65, 'rgba(255,214,74,.5)'); gr.addColorStop(1, 'rgba(255,214,74,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    var t = REDUCED ? 0 : Date.now() / 1000;
    for (var i = 0; i < 6; i++) {
      var a = (i < 3 ? 0 : Math.PI) + (i % 3 - 1) * 0.75, tw = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7);
      starPath(g, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * 0.11 * tw); g.fillStyle = '#ffd84a'; g.fill(); ink(g, Math.max(1, r * 0.02));
    }
  }
  // a small burger with ketchup, small fries and a small drink, in a box with a toy
  function kidsOrder() { return { layers: ['kotlet', 'ketchup'], done: rint(0, 2), drink: pick(DRINKS).k, size: 0, fries: true, nuggets: false, ice: 0, kids: true, toy: pick(TOYS).k }; }
  // nuggets and fries, no burger
  function nugOrder(shifts) { return { layers: [], done: 1, drink: pick(DRINKS).k, size: rint(0, 1), fries: true, nuggets: true, ice: iceFor(shifts), kids: false, toy: null }; }

  function pattyCount(o) { return o.layers.filter(function (k) { return k === 'kotlet'; }).length; }
  function newBurger(o) {
    var p = []; for (var i = 0; i < pattyCount(o); i++) p.push({ s: [0, 0], face: 0, st: 'raw', flipT: 1 });
    var burger = o.layers.length > 0;
    return {
      patties: p, burger: burger, kids: !!o.kids, stack: [], stackDone: !burger, topT0: null, toy: null, boxDone: !o.kids,
      drink: { k: null, fill: 0, ice: 0, drop: -9 }, fries: { st: 'raw', cook: 0 }, nuggets: { st: 'raw', cook: 0 }, sideDone: false, spill: false
    };
  }
  function grillDone(it) { return it.patties.every(function (p) { return p.st === 'off'; }); }
  function stackReady(it) { return it.stackDone && it.boxDone !== false; }
  function lastSide(p) { return p.face === 1 || !!p.re; }   // re-fried patties come off after one side
  function pattyCook(p) { return (p.s[0] + p.s[1]) / 2; }
  function freePatties(it) { return it.patties.filter(function (p) { return p.st === 'off'; }).length - it.stack.filter(function (l) { return l.k === 'kotlet'; }).length; }
  function stackMatch(o, it) { var n = Math.max(o.layers.length, it.stack.length), ok = 0; for (var i = 0; i < n; i++) if (it.stack[i] && it.stack[i].k === o.layers[i]) ok++; return n ? ok / n : 0; }
  function placed(it) { return it.stack.filter(function (l) { return !SAUCE[l.k]; }); }
  function lean(it) { var p = placed(it); if (!p.length) return it.stack.length ? 0 : 1; var s = 0; p.forEach(function (l) { s += Math.abs(l.dx); }); return s / p.length; }
  // how neat the burger is: dropped layers straight, sauces squeezed along the whole burger
  function neatness(it) {
    if (!it.stack.length) return 0;
    var p = placed(it), s = p.length * (1 - clamp((lean(it) - 0.05) / 0.22, 0, 1));
    it.stack.forEach(function (l) { if (SAUCE[l.k]) s += clamp(covOf(l) / 0.7, 0, 1); });
    return s / it.stack.length;
  }
  function sauceLow(it) { return it.stack.some(function (l) { return SAUCE[l.k] && covOf(l) < 0.7; }); }
  function fryScore(f) { return f.cook > 0.02 ? zoneScore(f.cook, FRY_C, FRY_Z) : 0; }

  var ICON_NUG = '<rect x="8" y="5" width="24" height="15" rx="3" fill="#2f6cb5" stroke="#1d2f6f" stroke-width="2.2"/><ellipse cx="14" cy="19" rx="6" ry="4.6" fill="#e3a43c" stroke="#1d2f6f" stroke-width="2"/><ellipse cx="26" cy="18" rx="6" ry="4.6" fill="#e3a43c" stroke="#1d2f6f" stroke-width="2"/><path d="M6 21 h28 l-3 14 h-22 z" fill="#3f86d8" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/>';
  var ICON_FRIES = '<rect x="12" y="5" width="4" height="20" rx="1.5" fill="#f5b92a" stroke="#1d2f6f" stroke-width="1.6"/><rect x="18" y="3" width="4" height="22" rx="1.5" fill="#f5b92a" stroke="#1d2f6f" stroke-width="1.6"/><rect x="24" y="6" width="4" height="19" rx="1.5" fill="#f5b92a" stroke="#1d2f6f" stroke-width="1.6"/><path d="M8 16 q12 4 24 0 l-4 20 h-16 z" fill="#e2533f" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/>';
  var ICON_CUP = '<path d="M10 12 h20 l-2.6 24 h-14.8 z" fill="#fff" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M11.4 21 h17.2 l-1.5 13.5 h-14.2 z" fill="#f6a21e"/><path d="M22 12 l4 -9" stroke="#e2533f" stroke-width="3" stroke-linecap="round"/>';

  function burgerScore(o, it) {
    var st = BURGER.stations, d = it.drink, line = LINES[o.size];
    var pour = !d.k || d.fill < 0.05 ? 0 : d.k !== o.drink ? 0.25 : 1 - clamp((Math.abs(d.fill - line) - 0.06) / 0.3, 0, 0.8);
    var iw = o.ice || 0, ih = d.ice || 0, iceS = iw === ih ? 1 : iw && ih && Math.abs(iw - ih) === 1 ? 0.75 : 0.55;
    var ds = pour * iceS, fs = o.fries ? fryScore(it.fries) : 1, ns = o.nuggets ? fryScore(it.nuggets) : 1;
    var dTip = d.k && d.k !== o.drink ? 'Nalej napój w tym kolorze, co na karteczce.' : pour < 0.82 ? 'Nalewaj napój równo do kreski.' : iceS < 1 ? 'Wrzuć tyle kostek lodu, ile na karteczce.' : null;
    var fTip = 'Wyjmij frytki, gdy będą złote.', nTip = 'Wyjmij nuggetsy, gdy będą złote.';
    if (!o.layers.length) return [
      { k: 'nug', n: 'Nuggetsy', icon: ICON_NUG, v: ns, tip: nTip },
      { k: 'fries', n: 'Frytki', icon: ICON_FRIES, v: fs, tip: fTip },
      { k: 'drink', n: 'Napój', icon: ICON_CUP, v: ds, tip: dTip || 'Nalewaj napój równo do kreski.' }
    ];
    var c = DONE[o.done].c, gs = 0, raw = 0;
    it.patties.forEach(function (p) { if (p.s[0] + p.s[1] <= 0) raw++; gs += (zoneScore(p.s[0], c, ZONE) + zoneScore(p.s[1], c, ZONE)) / 2 * (p.s[0] + p.s[1] > 0 ? 1 : 0); });
    gs = it.patties.length ? gs / it.patties.length : 1;
    var avgCook = 0; it.patties.forEach(function (p) { avgCook += pattyCook(p); }); avgCook /= Math.max(1, it.patties.length);
    var match = stackMatch(o, it), neat = neatness(it);
    var stack = it.stack.length ? 0.72 * match + 0.28 * neat : 0, toyOk = !o.kids || it.toy === o.toy;
    if (o.kids) stack = 0.6 * stack + 0.4 * (toyOk ? 1 : it.toy ? 0.3 : 0);
    var sides = [{ v: ds, tip: dTip || 'Nalewaj napój równo do kreski.' }];
    if (o.fries) sides.push({ v: fs, tip: fTip });
    if (o.nuggets) sides.push({ v: ns, tip: nTip });
    var side = 0, worst = sides[0]; sides.forEach(function (x) { side += x.v; if (x.v < worst.v) worst = x; }); side /= sides.length;
    var sideN = o.fries && o.nuggets ? 'Napój, frytki i nuggetsy' : o.fries ? 'Napój i frytki' : o.nuggets ? 'Napój i nuggetsy' : 'Napój';
    return [
      { k: 'grill', n: 'Grill', icon: st[0].icon, v: gs, tip: raw ? 'Usmaż kotlet na grillu.' : avgCook < c ? 'Potrzymaj kotlet na grillu dłużej, z obu stron.' : 'Zdejmij kotlet z grilla trochę wcześniej.' },
      { k: 'stack', n: o.kids ? 'Burger i pudełko' : 'Składanie', icon: st[1].icon, v: stack, tip: match < 1 ? 'Układaj warstwy od dołu, w tej samej kolejności co na karteczce.' : !toyOk ? 'Włóż do pudełka zabawkę z karteczki.' : sauceLow(it) ? 'Wyciskaj sos wzdłuż całego burgera, od brzegu do brzegu.' : 'Upuszczaj składniki na sam środek bułki.' },
      { k: 'side', n: sideN, icon: st[2].icon, v: side, tip: worst.tip }
    ];
  }

  // =====================================================================
  // The module
  // =====================================================================
  var BURGER = {
    id: 'burger', name: 'Burgerownia', loc: 'Burgerowni', sign: 'Burgerownia Bułeczka', signCol: '#2f6cb5', req: { id: 'pizzeria', shifts: 3 },
    wall: '#e5f0ff', wall2: '#d3e4fb', trim: '#3f86d8', counter: '#3f86d8', counter2: '#2f6cb5', floor1: '#f4f6fa', floor2: '#dfe5ee', curtain: '#f2b51d', cloth: '#ffd95a',
    stat: 'burgers', madeLabel: 'Zrobione', fastS: 130, okS: 200,
    hi: ['Dzień dobry! Poproszę taki zestaw:', 'Cześć! Mam ochotę na taki zestaw:', 'Poproszę taki zestaw, dziękuję!', 'Mniam! Chcę taki zestaw:'],
    bye: {
      3: ['Pyszny! Dziękuję!', 'Najlepszy zestaw na świecie!', 'Mniam, mniam! Super!'],
      2: ['Smaczny! Dziękuję!', 'Bardzo dobry, dzięki!', 'Mniam! Dziękuję!'],
      1: ['Dziękuję! Zjem ze smakiem.', 'Dzięki! Zjem wszystko!', 'Dziękuję bardzo!']
    },
    tx: { make: 'Zrób zestaw w kuchni.', serve: 'Podaj zestaw', first: 'Najpierw zrób zestaw.' },
    hereIcon: '<path d="M3 12 a9 8 0 0 1 18 0 z" fill="#e9a13f" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><rect x="3" y="13" width="18" height="4" rx="2" fill="#8a4f2c" stroke="#1d2f6f" stroke-width="1.6"/><rect x="4" y="18" width="16" height="4" rx="2" fill="#e9a13f" stroke="#1d2f6f" stroke-width="1.6"/>',
    podajIcon: '<ellipse cx="20" cy="31" rx="17" ry="5" fill="#c9d6ea" stroke="#1d2f6f" stroke-width="2.5"/><path d="M8 20 a9 8 0 0 1 18 0 z" fill="#e9a13f" stroke="#1d2f6f" stroke-width="2.2" stroke-linejoin="round"/><rect x="8" y="21" width="18" height="4" rx="2" fill="#8a4f2c" stroke="#1d2f6f" stroke-width="1.8"/><rect x="9" y="26" width="16" height="4" rx="2" fill="#e9a13f" stroke="#1d2f6f" stroke-width="1.8"/><path d="M29 17 h7 l-1.4 13 h-4.2 z" fill="#f6a21e" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/>',
    stations: [
      { k: 'grill', n: 'Grill', icon: '<rect x="4" y="12" width="32" height="22" rx="5" fill="#4a5568" stroke="#1d2f6f" stroke-width="2.5"/><path d="M9 17 h22 M9 23 h22 M9 29 h22" stroke="#1d2f6f" stroke-width="1.6"/><ellipse cx="20" cy="23" rx="9" ry="7" fill="#8a4f2c" stroke="#1d2f6f" stroke-width="2"/><path d="M14 9 q-2 -3 0 -6 M20 9 q-2 -3 0 -6 M26 9 q-2 -3 0 -6" fill="none" stroke="#9aa6c0" stroke-width="2" stroke-linecap="round"/>' },
      { k: 'skladanie', n: 'Składanie', icon: '<path d="M6 17 a14 12 0 0 1 28 0 z" fill="#e9a13f" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M5 20 h30" stroke="#6cc04a" stroke-width="4" stroke-linecap="round"/><rect x="6" y="23" width="28" height="6" rx="3" fill="#8a4f2c" stroke="#1d2f6f" stroke-width="2"/><rect x="7" y="30" width="26" height="6" rx="3" fill="#e9a13f" stroke="#1d2f6f" stroke-width="2.2"/>' },
      { k: 'napoje', n: 'Napoje', icon: '<path d="M9 13 h16 l-2 23 h-12 z" fill="#fff" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M10.5 22 h13 l-1.2 12.5 h-10.6 z" fill="#f6a21e"/><path d="M19 13 l4 -10" stroke="#e2533f" stroke-width="3" stroke-linecap="round"/><rect x="28" y="20" width="3" height="15" rx="1" fill="#f5b92a" stroke="#1d2f6f" stroke-width="1.2"/><rect x="32" y="17" width="3" height="18" rx="1" fill="#f5b92a" stroke="#1d2f6f" stroke-width="1.2"/>' }
    ],
    newOrder: burgerOrder, newItem: newBurger, drawOrder: drawOrder, score: burgerScore,
    where: function (it) { return !grillDone(it) ? 'grill' : !stackReady(it) ? 'skladanie' : !it.sideDone ? 'napoje' : 'podaj'; },
    at: function (it, k) { return k === 'grill' ? !grillDone(it) : k === 'skladanie' ? !stackReady(it) : k === 'napoje' ? !it.sideDone : false; },
    ready: function (it) { return grillDone(it) && stackReady(it) && it.sideDone; },
    whereText: { grill: 'Kotlet czeka na grillu.', skladanie: 'Burger czeka na składanie.', napoje: 'Brakuje jeszcze napoju.', podaj: 'Zestaw czeka na podanie.' },
    started: function (it) { return it.patties.some(function (p) { return p.st !== 'raw'; }) || it.stack.length > 0 || it.drink.fill > 0 || it.drink.ice > 0 || it.fries.st !== 'raw' || it.nuggets.st !== 'raw'; },
    back: function (it) { it.sideDone = false; return { k: 'napoje' }; }, backLabel: '← Napoje',
    init: function (S) { S.btool = null; },
    onTicket: function (S) { S.btool = null; },
    onServe: function (o, it, ctx) { if (o.kids && it.toy === o.toy) ctx.sticker('kids'); if (!it.burger) return; ctx.sticker('burger'); if (it.stack.length >= 4 && stackMatch(o, it) === 1 && lean(it) < 0.06) ctx.sticker('tower'); },
    badge: function (it, o) {
      var c = DONE[o.done].c, g = it.patties.filter(function (p) { return p.st === 'grill'; });
      if (g.some(function (p) { return Math.abs(p.s[p.face] - c) <= ZONE; })) return 'Grill!';
      if (it.fries.st === 'oil' && Math.abs(it.fries.cook - FRY_C) <= FRY_Z) return 'Frytki!';
      if (it.nuggets.st === 'oil' && Math.abs(it.nuggets.cook - FRY_C) <= FRY_Z) return 'Nuggetsy!';
      if (g.length) return 'Grill'; if (it.fries.st === 'oil') return 'Frytki'; if (it.nuggets.st === 'oil') return 'Nuggetsy';
      return BURGER.ready(it) ? 'Gotowy' : null;
    },
    // Farma 6: which dish a piece from the farm's crate goes into (NG.farmCrate; the engine gives it the "Z farmy" leaf)
    farm: {
      salata: function (o) { return o.layers.indexOf('salata') >= 0; },
      pomidor: function (o) { return o.layers.indexOf('pomidor') >= 0 || o.layers.indexOf('ketchup') >= 0; },
      ser: function (o) { return o.layers.indexOf('ser') >= 0; },
      jajko: function (o) { return o.layers.indexOf('jajko') >= 0; },
      ogorek: function (o) { return o.layers.indexOf('ogorek') >= 0; }
    },
    unlockN: ING.length, unlockWord: 'Nowość',
    unlocked: function (shifts) { return ING.filter(function (i) { return shifts >= i.at; }).length; },
    nextUnlock: function (shifts) { var t = ING.filter(function (x) { return x.at > shifts; })[0]; return t ? t.at - shifts : 0; },
    newUnlocks: function (shifts) { return ING.filter(function (t) { return t.at === shifts; }).map(function (t) { return t.n; }); },
    unlockRow: function (g, w, h, shifts) {
      var n = ING.length;
      ING.forEach(function (t, i) {
        var x = (i + 0.5) * w / n, ok = shifts >= t.at, s = Math.min(w / n * 0.72, h * 0.8);
        g.save(); g.globalAlpha = ok ? 1 : 0.22;
        if (t.k === 'frytki') drawFriesBox(g, x, h * 0.92, Math.min(s * 0.9, h * 0.66));
        else if (t.k === 'lod') drawCube(g, x, h * 0.6, s * 0.7, 0.25);
        else if (t.k === 'nuggetsy') drawNugBox(g, x, h * 0.92, Math.min(s * 0.95, h * 0.8));
        else if (t.k === 'zestaw') drawKidsBox(g, x, h * 0.9, Math.min(s * 1.25, h * 1.4), false);
        else if (t.sauce) drawBottle(g, t.k, x, h * 0.9, Math.min(h * 0.8, s * 1.4));
        else { g.translate(x, h / 2); g.scale(1, 2.2); drawLayer(g, t.k, 0, TH[t.k] * s / 2, s); }
        g.restore();
        if (!ok) { rr(g, x - 5, h / 2 - 2, 10, 8, 2); g.fillStyle = MUTED; g.fill(); g.beginPath(); g.arc(x, h / 2 - 2, 3.5, Math.PI, 0); g.strokeStyle = MUTED; g.lineWidth = 2; g.stroke(); }
      });
    },
    board: function (g, x, y, s) { drawStack(g, x, y + s * 0.8, s * 1.8, [{ k: 'kotlet' }, { k: 'salata' }], { top: true }); },
    card: function (g, w, h) {
      var p = H.shopCard(g, w, h, { wall: '#e5f0ff', sign: 'Burgerownia Bułeczka', signCol: '#2f6cb5', awning: '#f2b51d', door: '#7d8fb0' });
      drawStack(g, p.x, p.y + p.s * 0.95, p.s * 1.9, [{ k: 'kotlet' }, { k: 'ser' }, { k: 'salata' }, { k: 'pomidor' }], { top: true });
    },
    // the set on a tray
    drawServe: function (g, it, x, y, R) {
      g.save(); g.lineWidth = 1;
      g.beginPath(); g.ellipse(x, y + R * 0.08, R * 1.2, R * 0.5, 0, 0, 7); g.fillStyle = 'rgba(29,47,111,.15)'; g.fill();
      g.beginPath(); g.ellipse(x, y, R * 1.18, R * 0.48, 0, 0, 7); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, Math.max(1.2, R * 0.045));
      g.beginPath(); g.ellipse(x, y, R * 1.02, R * 0.38, 0, 0, 7); g.strokeStyle = '#aebbd4'; g.lineWidth = Math.max(1, R * 0.03); g.stroke();
      var cooks = it.patties.map(pattyCook), ci = 0, fr = it.fries.cook > 0.02, ng = it.nuggets && it.nuggets.cook > 0.02;
      var layers = it.stack.map(function (l) { return { k: l.k, dx: l.dx * 0.6, cov: l.cov, cook: l.k === 'kotlet' ? cooks[ci++] : null }; });
      var drink = function (cx, w) { if (it.drink.k && it.drink.fill > 0.02) drawCup(g, cx, y + R * 0.14, w, DRINKB[it.drink.k].c, it.drink.fill, null, it.drink.ice || 0); };
      if (it.kids) {
        if (fr) drawFriesBox(g, x + R * 0.34, y - R * 0.02, R * 0.5, it.fries.cook);
        drink(x + R * 0.82, R * 0.42);
        drawKidsBox(g, x - R * 0.42, y + R * 0.26, R * 1.15, true, function (top) {
          drawStack(g, x - R * 0.56, top + R * 0.3, R * 0.62, layers, { top: true });
          if (it.toy) drawToy(g, it.toy, x - R * 0.12, top - R * 0.08, R * 0.42);
        });
      } else if (it.burger) {
        if (fr) drawFriesBox(g, x + R * 0.3, y - R * 0.04, R * 0.6, it.fries.cook);
        drink(x + R * 0.8, R * 0.5);
        drawStack(g, x - R * 0.4, y + R * 0.24, R * 1.12, layers, { top: true });
        if (ng) drawNugBox(g, x + R * 0.36, y + R * 0.34, R * 0.5, it.nuggets.cook);
      } else {
        if (fr) drawFriesBox(g, x + R * 0.22, y - R * 0.04, R * 0.6, it.fries.cook);
        drink(x + R * 0.8, R * 0.5);
        if (ng) drawNugBox(g, x - R * 0.42, y + R * 0.26, R * 0.8, it.nuggets.cook);
      }
      g.restore();
    },
    update: function (dt, S) {
      S.tickets.forEach(function (t) {
        var it = t.item, c = DONE[t.order.done].c, cur = t === S.ticket, busy = S.tickets.length > 1;   // with two orders the grill and the fryer need 5 s more to be done
        it.patties.forEach(function (p) {
          if (p.flipT < 1) p.flipT = Math.min(1, p.flipT + dt / 0.3);
          if (p.st !== 'grill') return;
          var was = p.s[p.face]; p.s[p.face] = Math.min(1, was + dt / (GRILL_S + (busy ? BUSY_S / c : 0)));
          if (was < c - ZONE && p.s[p.face] >= c - ZONE) { S.sfx('tick'); S.flash('grill'); if (S.view !== 'grill' || !cur) S.say(lastSide(p) ? 'Kotlet gotowy!' : 'Czas przewrócić kotlet!'); }
        });
        FRY.forEach(function (F) {
          var f = it[F.k]; if (!f || f.st !== 'oil') return;
          var wf = f.cook; f.cook = Math.min(1, wf + dt / (F.s + (busy ? BUSY_S / FRY_C : 0)));
          if (wf < FRY_C - FRY_Z && f.cook >= FRY_C - FRY_Z) { S.sfx('tick'); S.flash('napoje'); if (S.view !== 'napoje' || !cur) S.say(F.k === 'fries' ? 'Frytki są złote!' : 'Nuggetsy są złote!'); }
        });
      });
      // pouring while a tap is held
      var it2 = S.item, d = S.drag;
      if (it2 && S.view === 'napoje' && d && d.pour) {
        var was2 = it2.drink.fill; it2.drink.fill = Math.min(1, was2 + dt / POUR_S);
        if (S.T - (S.lastPour || 0) > 0.16) { S.lastPour = S.T; S.sfx('water'); }
        if (was2 < 1 && it2.drink.fill >= 1) { S.say('Ups, pełno!'); S.sfx('splash'); }
      }
    },
    hud: function (S) {
      var b = {};
      S.tickets.forEach(function (t) {
        var it = t.item, c = DONE[t.order.done].c;
        if (it.patties.some(function (p) { return p.st === 'grill' && Math.abs(p.s[p.face] - c) <= ZONE; })) b.grill = '!';
        FRY.forEach(function (F) { var f = it[F.k]; if (f && f.st === 'oil' && Math.abs(f.cook - FRY_C) <= FRY_Z) b.napoje = '!'; });
      });
      return b;
    }
  };

  function noItem(S) { return [{ id: 'goLada', label: '← Do lady', main: true, on: function () { S.go('lada'); } }]; }
  function nextBtn(S, pulse) {
    var w = BURGER.where(S.item);
    return { id: 'next' + w, label: (w === 'podaj' ? 'Podaj' : 'Idź: ' + S.stationName(w)) + ' →', main: true, pulse: !!pulse, on: function () { S.go(w); } };
  }
  function gauge(g, x, y, w, h, val, c, z, col, hot) {
    rr(g, x, y, w, h, h / 2); g.fillStyle = '#fff'; g.fill();
    g.save(); rr(g, x, y, w, h, h / 2); g.clip();
    for (var s = 0; s < 30; s++) { g.fillStyle = col(s / 30); g.fillRect(x + w * s / 30, y, w / 30 + 1, h); }
    g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + w * val, y, w * (1 - val), h);
    g.restore(); rr(g, x, y, w, h, h / 2); ink(g, 2.5);
    rr(g, x + w * (c - z), y - 5, w * z * 2, h + 10, 7); g.strokeStyle = hot ? GREEN : GOLD; g.lineWidth = 4.5; g.stroke();
    var nx = x + w * val; g.beginPath(); g.moveTo(nx, y - 3); g.lineTo(nx - 8, y - 15); g.lineTo(nx + 8, y - 15); g.closePath(); g.fillStyle = INK; g.fill();
    g.beginPath(); g.moveTo(nx, y - 4); g.lineTo(nx, y + h + 4); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
  }

  // ----- station: Grill -----
  BURGER.grill = {
    layout: function (S) {
      var W = S.W, H2 = S.H, L = S.L = {};
      var wide = W > H2 * 1.35;
      L.gw = wide ? Math.min(W * 0.5, (H2 - 96) / 0.62, 760) : Math.min(W * 0.92, (H2 - 150) / 0.9, 520);
      L.gh = L.gw * 0.62; L.pr = L.gw * 0.19; L.sr = L.pr * 0.8;
      L.cx = W / 2;
      if (wide) { L.gy = (H2 - L.gh - 60) / 2 + 8; L.tray = { x: L.cx - L.gw / 2 - L.sr - 26, y: L.gy + L.gh / 2 }; L.plate = { x: L.cx + L.gw / 2 + L.sr + 26, y: L.gy + L.gh / 2 }; }
      else { var tot = L.sr * 2 + 30 + L.gh + 60; L.gy = Math.max(L.sr * 2 + 34, (H2 - tot) / 2 + L.sr * 2 + 30); L.tray = { x: W * 0.27, y: L.gy - L.sr - 22 }; L.plate = { x: W * 0.73, y: L.gy - L.sr - 22 }; }
      var one = !S.item || S.item.patties.length < 2;   // a single patty lies in the middle
      L.slots = one ? [{ x: L.cx, y: L.gy + L.gh / 2 }] : [{ x: L.cx - L.gw * 0.24, y: L.gy + L.gh / 2 }, { x: L.cx + L.gw * 0.24, y: L.gy + L.gh / 2 }];
      L.wide = wide;
      L.sayY = wide ? 8 : Math.max(4, L.gy - L.sr * 2 - 70);
    },
    draw: function (g, S) {
      var L = S.L, W = S.W, H2 = S.H, it = S.item, o = S.ticket && S.ticket.order, T = S.T;
      H.kitchenBg(g, W, H2, S.u, H2 * 0.9);
      // the grill
      var x0 = L.cx - L.gw / 2;
      rr(g, x0 + 4, L.gy + 8, L.gw, L.gh, 22); g.fillStyle = 'rgba(29,47,111,.15)'; g.fill();
      rr(g, x0, L.gy, L.gw, L.gh, 22); g.fillStyle = '#5a6475'; g.fill(); ink(g, 4);
      rr(g, x0 + 12, L.gy + 12, L.gw - 24, L.gh - 24, 14); g.fillStyle = '#2f3542'; g.fill();
      g.save(); rr(g, x0 + 12, L.gy + 12, L.gw - 24, L.gh - 24, 14); g.clip();
      var hot = it && it.patties.some(function (p) { return p.st === 'grill'; });
      g.fillStyle = hot ? 'rgba(243,154,42,' + (REDUCED ? 0.22 : 0.18 + 0.08 * Math.sin(T * 5)) + ')' : 'rgba(243,154,42,.06)'; g.fillRect(x0, L.gy, L.gw, L.gh);
      g.strokeStyle = '#8f99ab'; g.lineWidth = 4; for (var y = L.gy + 26; y < L.gy + L.gh - 12; y += 20) { g.beginPath(); g.moveTo(x0 + 12, y); g.lineTo(x0 + L.gw - 12, y); g.stroke(); }
      g.restore();
      // tray with raw patties, plate for the done ones
      [[L.tray, '#e8eef8', 'surowe'], [L.plate, '#fff', 'gotowe']].forEach(function (p) {
        circle(g, p[0].x, p[0].y, L.sr * 1.18); g.fillStyle = p[1]; g.fill(); ink(g, 3);
        circle(g, p[0].x, p[0].y, L.sr * 0.98); g.strokeStyle = '#d4def0'; g.lineWidth = 2; g.stroke();
        if (L.wide) txt(g, p[2], p[0].x, p[0].y + L.sr * 1.18 + 13, 18, MUTED);
      });
      if (!it) { g.fillStyle = 'rgba(255,247,234,.55)'; g.fillRect(0, 0, W, H2); return; }
      if (!it.burger) { txt(g, 'bez burgera', L.cx, L.gy + L.gh / 2, Math.min(30, L.gw * 0.08), '#c9d6ea'); return; }
      var c = DONE[o.done].c, raws = 0, offs = 0;
      it.patties.forEach(function (p, i) {
        if (p.st === 'raw') { drawPattyTop(g, L.tray.x + (raws - 0.5 * (it.patties.length > 1 ? 1 : 0)) * L.sr * 0.5, L.tray.y - raws * 4, L.sr * 0.8, 0); raws++; }
        else if (p.st === 'off') { drawPattyTop(g, L.plate.x + (offs - 0.5 * (it.patties.length > 1 ? 1 : 0)) * L.sr * 0.5, L.plate.y - offs * 4, L.sr * 0.8, p.s[1]); offs++; }
        else {
          var sl = L.slots[i], k = REDUCED ? 1 : Math.abs(Math.cos(Math.PI * p.flipT)), lift = REDUCED ? 0 : Math.sin(Math.PI * p.flipT) * L.pr * 0.5;
          g.save(); g.translate(sl.x, sl.y - lift); g.scale(1, Math.max(0.08, k)); drawPattyTop(g, 0, 0, L.pr, p.flipT < 0.5 ? p.s[p.face] : p.s[1 - p.face]); g.restore();
          if (!REDUCED && Math.random() < 0.12) S.steam(sl.x + rnd(-L.pr, L.pr) * 0.6, sl.y - L.pr * 0.4);
        }
      });
      // a gauge under each slot
      var gy = L.gy + L.gh + 24, gh = Math.max(18, Math.min(26, H2 * 0.05));
      it.patties.forEach(function (p, i) {
        var sl = L.slots[i], gw = L.pr * 2.1, gx = sl.x - gw / 2, v = p.s[p.face], inZ = p.st === 'grill' && Math.abs(v - c) <= ZONE;
        g.globalAlpha = p.st === 'grill' ? 1 : 0.45;
        gauge(g, gx, gy, gw, gh, p.st === 'raw' ? 0 : v, c, ZONE, pattyCol, inZ);
        g.globalAlpha = 1;
        txt(g, p.st === 'off' ? (Math.min(p.s[0], p.s[1]) < c - ZONE ? 'blady' : 'gotowy') : p.st === 'raw' ? 'połóż kotlet' : inZ ? (lastSide(p) ? 'Zdejmij!' : 'Przewróć!') : p.re ? 'dosmażanie' : 'strona ' + (p.face + 1) + ' z 2', sl.x, gy + gh + 17, 20, inZ ? GREEN : MUTED);
      });
    },
    act: function (S, i) {
      var it = S.item, p = it.patties[i], c = DONE[S.ticket.order.done].c;
      if (!p) return;
      if (p.st === 'raw') { p.st = 'grill'; p.face = 0; p.flipT = 1; S.sfx('place'); S.say('Ssss…'); return; }
      if (p.st !== 'grill') return;
      var d = p.s[p.face] - c, good = Math.abs(d) <= ZONE;
      if (!lastSide(p)) { p.face = 1; p.flipT = 0; S.sfx('whoosh'); S.say(good ? 'Idealnie! Teraz druga strona.' : d < 0 ? 'Trochę za wcześnie. Druga strona!' : 'Mocno przypieczony. Druga strona!'); }
      else if (!p.re && p.s[1] < 0.08) { S.sfx('tap'); S.say('Najpierw usmaż drugą stronę!'); return; }
      else { p.st = 'off'; S.sfx('pop'); S.say(good ? 'Idealny kotlet!' : d < 0 ? 'Trochę blady, ale zjadliwy!' : 'Mocno przypieczony!'); }
      if (good) { S.sfx('star'); S.sparkle(S.L.slots[i].x, S.L.slots[i].y); }
    },
    down: function (S, x, y) {
      var it = S.item, L = S.L; if (!it) return;
      for (var i = 0; i < it.patties.length; i++) if (Math.hypot(x - L.slots[i].x, y - L.slots[i].y) < L.pr * 1.15) { this.act(S, i); return; }
      if (Math.hypot(x - L.tray.x, y - L.tray.y) < L.sr * 1.4) { var r = this.firstRaw(it); if (r >= 0) this.act(S, r); return; }
      if (Math.hypot(x - L.plate.x, y - L.plate.y) < L.sr * 1.4) { var pl = this.pale(S); if (pl >= 0) this.again(S, pl); }
    },
    // a patty taken off too early goes back on its paler side (only while it is still on the plate, not in the bun)
    pale: function (S) {
      var it = S.item, c = DONE[S.ticket.order.done].c; if (!it || freePatties(it) <= 0) return -1;
      for (var i = 0; i < it.patties.length; i++) { var p = it.patties[i]; if (p.st === 'off' && Math.min(p.s[0], p.s[1]) < c - ZONE) return i; }
      return -1;
    },
    again: function (S, i) {
      var p = S.item.patties[i]; p.st = 'grill'; p.face = p.s[0] < p.s[1] ? 0 : 1; p.flipT = 1; p.re = true;
      S.sfx('place'); S.say('Dosmażamy!');
    },
    firstRaw: function (it) { for (var i = 0; i < it.patties.length; i++) if (it.patties[i].st === 'raw') return i; return -1; },
    // the patty that needs attention first
    due: function (S) {
      var it = S.item, c = DONE[S.ticket.order.done].c, best = -1, bv = -9;
      it.patties.forEach(function (p, i) { if (p.st === 'grill' && p.s[p.face] - c > bv) { bv = p.s[p.face] - c; best = i; } });
      return best;
    },
    hint: function (S) {
      var it = S.item; if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (!it.burger) return 'W tym zestawie nie ma burgera. Idź do frytkownicy!';
      if (grillDone(it)) return this.pale(S) >= 0 ? 'Kotlet trochę blady. Możesz go dosmażyć.' : 'Kotlety gotowe! Teraz składanie.';
      if (this.firstRaw(it) >= 0) return 'Połóż kotlet na grillu: dotknij go.';
      return 'Dotknij kotleta, gdy wskazówka będzie w ramce: przewróć, potem zdejmij. W tym czasie możesz nalać napój.';
    },
    buttons: function (S) {
      var it = S.item, me = this; if (!it) return noItem(S);
      var pl = this.pale(S);
      if (grillDone(it)) return pl >= 0 ? [{ id: 'again', label: 'Dosmaż', on: function () { me.again(S, pl); } }, nextBtn(S, false)] : [nextBtn(S, true)];
      var r = this.firstRaw(it), b = [];
      if (r >= 0) b.push({ id: 'put', label: 'Połóż kotlet', main: this.due(S) < 0, pulse: this.due(S) < 0, on: function () { me.act(S, r); } });
      var dq = this.due(S);
      if (dq >= 0) { var p = it.patties[dq], inZ = Math.abs(p.s[p.face] - DONE[S.ticket.order.done].c) <= ZONE; b.push({ id: 'act' + (lastSide(p) ? 1 : 0), label: lastSide(p) ? 'Zdejmij!' : 'Przewróć!', main: true, pulse: inZ, on: function () { me.act(S, dq); } }); }
      return b;
    }
  };

  // ----- station: Składanie (and packing the kids' meal) -----
  function binList(S) { return [{ k: 'kotlet' }].concat(layersFor(S.shifts).map(function (i) { return { k: i.k }; })); }
  function boxStage(it) { return !!(it && it.kids && it.stackDone); }
  BURGER.skladanie = {
    layout: function (S) {
      var W = S.W, H2 = S.H, L = S.L = {}, bins = binList(S), n = bins.length, toys = TOYS.map(function (t) { return { k: t.k, toy: true }; });
      if (W > H2 * 1.2) {
        var cols = n > 8 ? 3 : 2, rows = Math.ceil(n / cols), b = Math.max(54, Math.min(116, (H2 - 20) / rows - 12, W * 0.3 / cols - 12)), gap = b + 12;
        var gx = W - 20 - (cols * gap - 12) / 2;
        var put = function (list, cl, s) {
          var rw = Math.ceil(list.length / cl), gp = s + 12;
          list.forEach(function (bn, i) { var r = Math.floor(i / cl), c = i % cl, inRow = Math.min(cl, list.length - r * cl); bn.x = gx + (c - (inRow - 1) / 2) * gp; bn.y = H2 / 2 + (r - (rw - 1) / 2) * gp; bn.s = s; });
        };
        put(bins, cols, b);
        put(toys, 2, Math.min(b * 1.25, (cols * gap - 24) / 2, (H2 - 40) / 2));
        var left = W - 20 - cols * gap - 10;
        L.pat = { x: 14, y: 14, w: Math.min(left * 0.34, 300), h: H2 - 28 };
        L.cx = L.pat.x + L.pat.w + (left - L.pat.x - L.pat.w) / 2; L.by = H2 * 0.88;
        L.bw = Math.min((H2 * 0.88 - 20) / 1.75, (left - L.pat.w) * 0.42);
      } else {
        var cols2 = Math.min(n, W > 560 ? n : n > 10 ? 6 : 5), rows2 = Math.ceil(n / cols2), b2 = Math.max(50, Math.min(96, W / cols2 - 8)), binsH = rows2 * (b2 + 8) + 4;
        bins.forEach(function (bn, i) { var r = Math.floor(i / cols2), c = i % cols2, inRow = Math.min(cols2, n - r * cols2); bn.x = W / 2 + (c - (inRow - 1) / 2) * (b2 + 6); bn.y = H2 - binsH + r * (b2 + 8) + b2 / 2 + 2; bn.s = b2; });
        var tb = Math.min(b2 * 1.3, binsH - 10, W / 4 - 10, 120);
        toys.forEach(function (bn, i) { bn.x = W / 2 + (i - 1.5) * (tb + 8); bn.y = H2 - binsH / 2 - 2; bn.s = tb; });
        var ah = H2 - binsH - 10;
        L.pat = { x: 8, y: 8, w: W * 0.33, h: ah - 8 };
        L.cx = L.pat.x + L.pat.w + (W - L.pat.x - L.pat.w) / 2; L.by = ah - 12;
        L.bw = Math.min((ah - 30) / 1.75, (W - L.pat.w) * 0.5);
      }
      L.bw0 = L.bw;
      var o = S.ticket && S.ticket.order; if (o && o.kids) L.bw *= KIDS_W;   // the kids' burger is small
      if (o && o.big) L.bw *= Math.min(1, 1.75 / (stackUnits(o.layers, 0) + 0.12));   // the giant one has to fit
      L.bins = bins; L.toys = toys; L.sayY = 6;
    },
    stackTop: function (S) { var L = S.L, y = L.by - BUN_B * L.bw; S.item.stack.forEach(function (l) { y -= TH[l.k] * L.bw; }); return y; },
    draw: function (g, S) {
      var L = S.L, W = S.W, H2 = S.H, it = S.item, o = S.ticket && S.ticket.order, T = S.T, i, d = S.drag;
      g.fillStyle = '#f4efe6'; g.fillRect(0, 0, W, H2);
      g.strokeStyle = 'rgba(160,150,170,.25)'; g.lineWidth = 2;
      for (i = 0; i < 9; i++) { g.beginPath(); var y0 = (i * 97) % H2; g.moveTo(0, y0); g.bezierCurveTo(W * 0.3, y0 + 40, W * 0.6, y0 - 50, W, y0 + 20); g.stroke(); }
      // the pattern card
      var P = L.pat;
      rr(g, P.x + 3, P.y + 5, P.w, P.h, 14); g.fillStyle = 'rgba(29,47,111,.14)'; g.fill();
      rr(g, P.x, P.y, P.w, P.h, 14); g.fillStyle = '#fffdf5'; g.fill(); ink(g, 3);
      if (o && o.big) txt(g, 'Wielki burger!', P.x + P.w / 2, P.y + 17, Math.min(22, P.w / 7), '#c27c00'); else txt(g, 'Wzór', P.x + P.w / 2, P.y + 17, 22, MUTED);
      if (o && o.layers.length) {
        var ph = o.kids ? P.h * 0.64 : P.h, gap = 0.05, units = stackUnits(o.layers, gap), pw = Math.min(P.w * 0.62 * (o.kids ? KIDS_W : 1), (ph - 50) / units);
        var next = -1; if (it && !it.stackDone) { next = it.stack.length; for (i = 0; i < it.stack.length; i++) if (it.stack[i].k !== o.layers[i]) next = -1; if (next >= o.layers.length) next = -1; }
        if (o.big) { bigGlow(g, P.x + P.w * 0.56, P.y + 28 + (ph - 28) / 2, Math.min(P.w * 0.55, units * pw * 0.62)); }
        drawStack(g, P.x + P.w * 0.56, P.y + 28 + (ph - 28 + units * pw) / 2, pw, o.layers.map(function (k) { return { k: k, cook: DONE[o.done].c }; }), { gap: gap, top: true, mark: next });
        if (o.kids) {   // and the toy for the box
          var ts = Math.min(P.w * 0.5, P.h * 0.22), ty = P.y + P.h - ts * 0.75 - 8, tx = P.x + P.w * 0.56;
          txt(g, '+', P.x + P.w * 0.56, P.y + ph - 6, 26, MUTED);
          circle(g, tx, ty, ts * 0.62); g.fillStyle = '#f1e9ff'; g.fill(); g.strokeStyle = '#a783ea'; g.lineWidth = 2.5; g.stroke();
          drawToy(g, o.toy, tx, ty, ts * 0.8);
          if (boxStage(it) && !it.boxDone) { var mx = tx - ts * 0.75; g.beginPath(); g.moveTo(mx, ty); g.lineTo(mx - 16, ty - 11); g.lineTo(mx - 16, ty + 11); g.closePath(); g.fillStyle = GOLD; g.fill(); ink(g, 2); }
        }
      } else if (o) txt(g, 'bez burgera', P.x + P.w / 2, P.y + P.h / 2, Math.min(24, P.w * 0.14), MUTED);
      // the board with the burger
      var bw = L.bw, b0 = L.bw0;
      rr(g, L.cx - b0 * 0.85, L.by - b0 * 0.02, b0 * 1.7, b0 * 0.13, b0 * 0.05); g.fillStyle = '#c99257'; g.fill(); ink(g, 3);
      var stackLayers = function () { var cooks = it.patties.filter(function (p) { return p.st === 'off'; }).map(pattyCook), ci = 0; return it.stack.map(function (l) { return { k: l.k, dx: l.dx, t0: l.t0, cov: l.cov, cook: l.k === 'kotlet' ? cooks[ci++] : null }; }); };
      if (it && !it.burger) txt(g, 'bez burgera', L.cx, L.by - b0 * 0.4, Math.min(30, b0 * 0.14), '#b8a990');
      else if (boxStage(it)) {
        var boxW = bw * 1.8, bx = Math.min(L.cx + bw * 0.25, W - 6 - boxW * 0.66);
        drawKidsBox(g, bx, L.by + b0 * 0.02, boxW, !it.boxDone, function (top) {
          drawStack(g, L.cx, L.by - b0 * 0.02, bw, stackLayers(), { top: true });
          if (it.toy) drawToy(g, it.toy, bx + boxW * 0.28, top - bw * 0.12, bw * 0.55);
        }, it.boxDone ? 0.34 : 0.2);
      } else if (it) {
        var top = drawStack(g, L.cx, L.by, bw, stackLayers(), { top: it.stackDone, topT0: it.topT0, now: T });
        if (!it.stackDone && S.btool && !d) {   // where the next layer will land
          g.setLineDash([8, 7]); g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(L.cx, top - 8); g.lineTo(L.cx, Math.max(20, top - bw * 0.7)); g.stroke(); g.setLineDash([]);
        }
      } else bunBottom(g, L.cx, L.by, bw);
      // bins (toys while packing the kids' meal)
      var free = it ? freePatties(it) : 0, toyMode = boxStage(it);
      (toyMode ? L.toys : L.bins).forEach(function (bn) {
        var s = bn.s, sel = toyMode ? it.toy === bn.k : S.btool === bn.k, x = bn.x, y = bn.y - (sel && !REDUCED ? 3 : 0);
        rr(g, x - s / 2, y - s / 2 + 4, s, s, s * 0.22); g.fillStyle = 'rgba(29,47,111,.18)'; g.fill();
        rr(g, x - s / 2, y - s / 2, s, s, s * 0.22); g.fillStyle = sel ? '#fff4d6' : '#fff'; g.fill(); ink(g, sel ? 4 : 2.5);
        if (sel) { rr(g, x - s / 2 + 4, y - s / 2 + 4, s - 8, s - 8, s * 0.18); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke(); }
        var name = toyMode ? TOYN[bn.k].toLowerCase() : NAME[bn.k];
        if (toyMode) drawToy(g, bn.k, x, y - s * 0.08, s * 0.56);
        else if (SAUCE[bn.k]) drawBottle(g, bn.k, x, y + s * 0.2, s * 0.6);
        else {   // the layers are thin from the side, so the bin shows them twice as tall
          var lw = s * 0.7, ky = bn.k === 'kotlet' ? 1.3 : 2;
          g.save(); g.translate(x, y - s * 0.08); g.scale(1, ky);
          drawLayer(g, bn.k, 0, TH[bn.k] * lw / 2, lw, bn.k === 'kotlet' && it && it.patties.length ? Math.max.apply(null, it.patties.map(pattyCook)) : null);
          g.restore();
        }
        txt(g, name, x, y + s * 0.34, Math.max(11, Math.min(s * 0.2, s * 1.9 / name.length)), MUTED);
        if (!toyMode && bn.k === 'kotlet' && it) {
          var bw2 = s * 0.42, bh = s * 0.3, bx2 = x + s / 2 - bw2 + s * 0.08, by2 = y - s / 2 - bh * 0.45;
          rr(g, bx2, by2, bw2, bh, bh / 2); g.fillStyle = free > 0 ? '#c8f0c0' : '#fff'; g.fill(); ink(g, 2);
          txt(g, String(Math.max(0, free)), bx2 + bw2 / 2, by2 + bh / 2 + 1, bh * 0.82, free > 0 ? GREEN : INK);
          if (free <= 0) { rr(g, x - s / 2, y - s / 2, s, s, s * 0.22); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill(); }
        }
        if (toyMode && it.boxDone) { rr(g, x - s / 2, y - s / 2, s, s, s * 0.22); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill(); }
      });
      // the bottle while squeezing: upside down above the finger, a thin stream down to the burger
      if (d && d.squeeze && it) {
        var ly = this.stackTop(S) + TH[d.k] * bw * 0.5, tipY = Math.min(d.y - 12, ly - bw * 0.22), bs = bw * 0.55;
        g.beginPath(); g.moveTo(d.x, tipY); g.lineTo(d.x, ly); g.strokeStyle = INK; g.lineWidth = Math.max(3, bw * 0.035) + 3; g.lineCap = 'round'; g.stroke();
        g.strokeStyle = SAUCE[d.k]; g.lineWidth = Math.max(3, bw * 0.035); g.stroke();
        g.save(); g.translate(d.x, tipY); g.rotate(Math.PI); drawBottle(g, d.k, 0, bs * 0.94, bs); g.restore();
      } else if (d && d.k && d.moved) {   // a layer (or a bottle) in the hand
        if (SAUCE[d.k]) { g.save(); g.translate(d.x, d.y - 10); g.rotate(Math.PI); drawBottle(g, d.k, 0, bw * 0.52, bw * 0.55); g.restore(); }
        else drawLayer(g, d.k, d.x, d.y - 14 * S.u, bw * 0.9);
      }
      if (!it) { g.fillStyle = 'rgba(244,239,230,.55)'; g.fillRect(0, 0, W, H2); }
    },
    hitBin: function (S, x, y, list) { var r = null; (list || S.L.bins).forEach(function (bn) { if (Math.abs(x - bn.x) < bn.s / 2 + 4 && Math.abs(y - bn.y) < bn.s / 2 + 4) r = bn; }); return r; },
    overBoard: function (S, x, y) { var L = S.L; return Math.abs(x - L.cx) < L.bw * 0.95 && y < L.by + L.bw * 0.15 && y > L.by - L.bw * 1.9; },
    drop: function (S, k, x) {
      var it = S.item, L = S.L, dx = (x - L.cx) / L.bw;
      if (k === 'kotlet' && freePatties(it) <= 0) { S.sfx('tap'); S.say(grillDone(it) ? 'Nie ma już kotletów.' : 'Kotlet jeszcze się smaży!'); return; }
      if (it.stack.length >= MAX_STACK) { S.say('Burger jest już bardzo wysoki!'); return; }
      if (Math.abs(dx) > 0.62) { S.sfx('error'); S.say('Ups, obok! Spróbuj jeszcze raz.'); return; }
      dx = clamp(dx, -0.36, 0.36);
      it.stack.push({ k: k, dx: dx, t0: S.T });
      S.sfx(Math.abs(dx) < 0.06 ? 'star' : 'place'); S.pop(L.cx + dx * L.bw, this.stackTop(S));
      if (!this.allIn(S) && Math.abs(dx) < 0.06) S.say('Prosto!');
    },
    allIn: function (S) { var o = S.ticket.order, it = S.item; if (it.stack.length === o.layers.length && stackMatch(o, it) === 1) { S.say(o.kids ? 'Wszystko jest! Mała bułka na górę!' : 'Wszystko jest! Bułka na górę!'); return true; } return false; },
    // sauce: squeezing adds to the top layer if it is the same sauce, so it can be done in a few strokes
    squeeze: function (S, k, x, y) {
      var it = S.item, top = it.stack[it.stack.length - 1], layer;
      if (top && top.k === k && top.cov) layer = top;
      else {
        if (it.stack.length >= MAX_STACK) { S.say('Burger jest już bardzo wysoki!'); S.drag = null; return; }
        layer = { k: k, dx: 0, t0: null, cov: [] }; for (var i = 0; i < CELLS; i++) layer.cov.push(0);
        it.stack.push(layer);
      }
      S.drag = { squeeze: true, k: k, layer: layer, x: x, y: y, lu: null, moved: true };
      this.mark(S, x);
    },
    mark: function (S, x) {
      var d = S.drag, L = S.L, u = (x - L.cx) / L.bw, pu = d.lu == null ? u : d.lu, a = Math.min(pu, u) - 0.03, b = Math.max(pu, u) + 0.03, added = false;
      d.lu = u;
      for (var i = 0; i < CELLS; i++) { var c0 = -SAUCE_SPAN / 2 + SAUCE_SPAN * i / CELLS, c1 = c0 + SAUCE_SPAN / CELLS; if (c1 >= a && c0 <= b && !d.layer.cov[i]) { d.layer.cov[i] = 1; added = true; } }
      if (added && S.T - (S.lastSq || 0) > 0.1) { S.lastSq = S.T; S.sfx('bubble'); }
    },
    down: function (S, x, y) {
      var it = S.item; if (!it || !it.burger) return;
      if (boxStage(it)) {
        if (it.boxDone) return;
        var tb = this.hitBin(S, x, y, S.L.toys);
        if (tb) { it.toy = tb.k; S.sfx('place'); S.pop(S.L.cx + S.L.bw * 0.75, S.L.by - S.L.bw * 0.6); S.say(TOYN[tb.k] + ' w pudełku!'); }
        return;
      }
      if (it.stackDone) return;
      var bn = this.hitBin(S, x, y);
      if (bn) { if (S.btool !== bn.k) { S.btool = bn.k; S.sfx('tap'); if (SAUCE[bn.k]) S.say('Przeciągnij nad burgerem!'); } S.drag = { bin: true, k: bn.k, x: x, y: y, x0: x, y0: y, moved: false }; return; }
      if (this.overBoard(S, x, y)) {
        if (SAUCE[S.btool]) this.squeeze(S, S.btool, x, y);
        else S.drag = { board: true, x: x, y: y, x0: x, y0: y, moved: false };
      }
    },
    move: function (S, x, y) {
      var d = S.drag; if (!d) return; d.x = x; d.y = y;
      if (d.squeeze) { this.mark(S, x); return; }
      if (!d.moved && Math.hypot(x - d.x0, y - d.y0) > 10) d.moved = true;
      if (d.bin && d.moved && SAUCE[d.k] && this.overBoard(S, x, y)) this.squeeze(S, d.k, x, y);   // dragged the bottle over the burger
    },
    up: function (S, x, y) {
      var d = S.drag; S.drag = null; if (!d) return;
      if (d.squeeze) {
        if (this.allIn(S) && covOf(d.layer) >= 0.7) return;
        if (covOf(d.layer) >= 0.7) { S.sfx('star'); S.say('Równo, od brzegu do brzegu!'); }
        else S.say('Jeszcze trochę sosu: od brzegu do brzegu!');
        return;
      }
      if (d.bin) { if (d.moved && !SAUCE[d.k] && this.overBoard(S, x, y)) this.drop(S, d.k, x); return; }
      if (d.board && !d.moved) { if (S.btool) this.drop(S, S.btool, x); else S.say('Najpierw wybierz składnik.'); }
    },
    hint: function (S) {
      var it = S.item; if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (!it.burger) return 'W tym zestawie nie ma burgera. Idź do frytkownicy!';
      if (boxStage(it)) return it.boxDone ? 'Zestaw dziecięcy zapakowany!' : !it.toy ? 'Włóż do pudełka zabawkę: taką jak na karteczce.' : 'Ta zabawka? To zamknij pudełko.';
      if (it.stackDone) return 'Burger złożony!';
      if (!S.btool) return 'Układaj od dołu jak na wzorze: wybierz składnik i dotknij nad bułką.';
      if (SAUCE[S.btool]) return 'Przeciągnij palcem nad burgerem, od brzegu do brzegu: tak wyciskasz sos.';
      return it.stack.length >= S.ticket.order.layers.length ? 'Na koniec bułka na górę.' : 'Dotknij nad bułką, tam gdzie ma spaść. Celuj w środek!';
    },
    buttons: function (S) {
      var it = S.item, L = S.L; if (!it) return noItem(S);
      if (!it.burger) return [nextBtn(S, true)];
      if (boxStage(it)) {
        if (it.boxDone) return [{ id: 'open', label: '↺ Otwórz', on: function () { it.boxDone = false; S.sfx('pop'); } }, nextBtn(S, true)];
        return [
          { id: 'fix', label: '↺ Popraw', on: function () { it.stackDone = false; S.sfx('pop'); } },
          { id: 'box', label: 'Zamknij pudełko', main: true, disabled: !it.toy, pulse: !!it.toy, on: function () { it.boxDone = true; S.sfx('close'); S.sparkle(L.cx + L.bw * 0.25, L.by - L.bw * 0.6); } }
        ];
      }
      if (it.stackDone) return [{ id: 'fix', label: '↺ Popraw', on: function () { it.stackDone = false; S.sfx('pop'); } }, nextBtn(S, true)];
      var o = S.ticket.order;
      return [
        { id: 'undo', label: '↺ Zdejmij', disabled: !it.stack.length, on: function () { it.stack.pop(); S.sfx('pop'); } },
        { id: 'bun', label: 'Bułka na górę', main: true, disabled: !it.stack.length, pulse: it.stack.length >= o.layers.length, on: function () {
          it.stackDone = true; it.topT0 = S.T; S.btool = null; S.sfx('place'); S.sparkle(L.cx, L.by - L.bw);
          if (it.kids) S.say('Teraz do pudełka, z zabawką!');
        } }
      ];
    }
  };

  // ----- station: Napoje (the drinks with the ice chute, and the fryer) -----
  BURGER.napoje = {
    layout: function (S) {
      var W = S.W, H2 = S.H, L = S.L = {};
      L.nc = has(S.shifts, 'lod') ? 4 : 3; L.two = has(S.shifts, 'nuggetsy');
      L.tall = W < H2 * 0.95;
      if (!L.tall) {   // the dispenser on the left, the fryer on the right
        L.dw = Math.min(W * 0.56, L.nc > 3 ? 640 : 520); L.dx = Math.max(8, W * 0.3 - L.dw / 2 + (W > 900 ? W * 0.08 : 0)); if (W < 520) L.dx = 6;
        L.dw = Math.min(L.dw, W * 0.58);
        L.dh = Math.min(H2 * 0.34, L.dw * 0.42 * 3 / L.nc); L.dy = Math.max(10, H2 * 0.07);
        L.cupY = H2 * 0.9; L.floor = H2 * 0.9;
        var room = W - L.dx - L.dw - 20;
        L.fw = Math.min(room, L.two ? 460 : 300, (L.floor - 90) / 1.34 / (L.two ? 0.52 : 0.78));
        L.fx = L.dx + L.dw + (W - L.dx - L.dw) / 2;
        L.cw = Math.min(L.dw / L.nc * 0.74, (L.cupY - L.dy - L.dh - 34) / 1.35);
      } else {   // a tall screen: the dispenser and the cup at the top, the fryer below
        L.dw = Math.min(W - 16, 560); L.dx = (W - L.dw) / 2; L.dy = 8;
        L.dh = Math.min(H2 * 0.17, L.dw * 0.3);
        L.cw = Math.min(L.dw / L.nc * 0.74, H2 * 0.16);
        L.cupY = L.dy + L.dh + 18 + L.cw * 1.35;
        L.floor = H2 - 28;
        var fhMax = (L.floor - L.cupY - 16 - 56) / 1.34;
        L.fw = Math.min(W - 24, fhMax / (L.two ? 0.52 : 0.78), L.two ? 460 : 300);
        L.fx = W / 2;
      }
      L.fh = L.fw * (L.two ? 0.52 : 0.78); L.fy = L.floor - L.fh;
      L.cols = []; for (var i = 0; i < L.nc; i++) L.cols.push(L.dx + L.dw * (i + 0.5) / L.nc);
      L.taps = L.cols.slice(0, 3);
      L.baskets = L.two ? [L.fx - L.fw * 0.23, L.fx + L.fw * 0.23] : [L.fx];
      L.gy = Math.max(26, L.fy - L.fh * 0.34 - (L.tall ? 40 : 56));
      L.sayY = 6;
      if (S.bcup == null || S.bcup >= L.nc) S.bcup = 1;
    },
    enter: function (S) { var it = S.item; if (it && it.drink.k) S.bcup = DRINKS.indexOf(DRINKB[it.drink.k]); else if (it) S.bcup = DRINKS.indexOf(DRINKB[S.ticket.order.drink]) === 1 ? 0 : 1; },
    draw: function (g, S) {
      var L = S.L, W = S.W, H2 = S.H, it = S.item, o = S.ticket && S.ticket.order, T = S.T, i;
      H.kitchenBg(g, W, H2, S.u, L.floor);
      // dispenser: three taps and (later) the ice chute
      rr(g, L.dx, L.dy, L.dw, L.dh, 16); g.fillStyle = '#7d8fb0'; g.fill(); ink(g, 4);
      rr(g, L.dx + 8, L.dy + 8, L.dw - 16, L.dh * 0.3, 8); g.fillStyle = '#9fb0cf'; g.fill();
      var pouring = S.drag && S.drag.pour ? S.bcup : -1, r = Math.min(L.dw / L.nc * 0.3, L.dh * 0.3), cy = L.dy + L.dh * 0.58;
      L.taps.forEach(function (tx, i) {
        circle(g, tx, cy, r); g.fillStyle = DRINKS[i].c; g.fill(); ink(g, 3);
        circle(g, tx - r * 0.3, cy - r * 0.3, r * 0.22); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
        rr(g, tx - r * 0.28, L.dy + L.dh - 3, r * 0.56, r * 0.55, 3); g.fillStyle = '#4a5568'; g.fill(); ink(g, 2.5);
        if (pouring === i && it && it.drink.fill < 1) { g.fillStyle = DRINKS[i].c; g.fillRect(tx - r * 0.13, L.dy + L.dh + r * 0.5, r * 0.26, L.cupY - (L.dy + L.dh + r * 0.5) - 4); }
      });
      var ix = L.nc > 3 ? L.cols[3] : null;
      if (ix != null) {
        rr(g, ix - r * 1.05, cy - r * 1.05, r * 2.1, r * 2.1, r * 0.35); g.fillStyle = '#d6f1ff'; g.fill(); ink(g, 3);
        drawCube(g, ix - r * 0.38, cy + r * 0.3, r * 0.62, 0.3); drawCube(g, ix + r * 0.38, cy + r * 0.34, r * 0.62, -0.25); drawCube(g, ix, cy - r * 0.3, r * 0.62, 0.1);
        rr(g, ix - r * 0.42, L.dy + L.dh - 3, r * 0.84, r * 0.6, 3); g.fillStyle = '#4a5568'; g.fill(); ink(g, 2.5);
      }
      // the cup under a tap (or under the ice chute)
      var d = it ? it.drink : null, cx = L.cols[S.bcup == null ? 1 : S.bcup] || L.cols[1];
      rr(g, L.dx, L.cupY - 2, L.dw, 10, 4); g.fillStyle = '#c9d6ea'; g.fill(); ink(g, 2.5);
      var dropA = d && !REDUCED ? (T - d.drop) / 0.32 : 9;
      drawCup(g, cx, L.cupY - 3, L.cw, d && d.k ? DRINKB[d.k].c : null, d ? d.fill : 0, o ? LINES[o.size] : null, d ? d.ice - (dropA < 1 ? 1 : 0) : 0);
      if (dropA < 1 && ix != null) drawCube(g, ix, lerp(L.dy + L.dh + r * 0.4, L.cupY - L.cw * 0.9, dropA * dropA), L.cw * 0.3, dropA * 3);
      // fryer: one basket for the fries, later a second one for the nuggets
      var fx = L.fx - L.fw / 2, fy = L.fy, fw = L.fw, fh = L.fh, two = L.two;
      var want = FRY.map(function (F) { return !!(o && o[F.o]); }), any = want[0] || (two && want[1]) || (it && (it.fries.cook > 0 || it.nuggets.cook > 0));
      rr(g, fx, fy, fw, fh, 14); g.fillStyle = '#9aa6c0'; g.fill(); ink(g, 4);
      rr(g, fx + fw * 0.06, fy + fh * 0.16, fw * 0.88, fh * 0.6, 8); g.fillStyle = '#f7c948'; g.fill(); ink(g, 3);
      if (!any) {
        rr(g, fx + fw * 0.06, fy + fh * 0.1, fw * 0.88, fh * 0.7, 8); g.fillStyle = '#b8c2d6'; g.fill(); ink(g, 3);
        txt(g, two ? 'nic nie smażymy' : 'bez frytek', L.fx, fy + fh * 0.45, Math.min(24, fw * (two ? 0.08 : 0.14)), MUTED);
      } else {
        var oil = it && (it.fries.st === 'oil' || it.nuggets.st === 'oil');
        if (oil) { g.fillStyle = 'rgba(247,201,72,.55)'; g.fillRect(fx + fw * 0.06 + 2, fy + fh * 0.3, fw * 0.88 - 4, fh * 0.46 - 2); }
        for (i = 0; i < (two ? 2 : 1); i++) this.basket(g, S, i);
        if (oil && !REDUCED) for (var b = 0; b < 5; b++) { circle(g, fx + fw * (0.16 + 0.17 * b) + Math.sin(T * 3 + b) * 4, fy + fh * (0.36 + 0.06 * Math.sin(T * 6 + b * 2)), 3 + (b % 2) * 2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill(); }
      }
      if (!it) { g.fillStyle = 'rgba(255,247,234,.55)'; g.fillRect(0, 0, W, H2); }
    },
    // one basket of the fryer with its gauge and label
    basket: function (g, S, i) {
      var L = S.L, it = S.item, o = S.ticket && S.ticket.order, F = FRY[i], f = it ? it[F.k] : { st: 'raw', cook: 0 }, want = !!(o && o[F.o]);
      var two = L.two, fw = L.fw, fh = L.fh, fy = L.fy, x = L.baskets[i], inOil = f.st === 'oil';
      var bw = fw * (two ? 0.36 : 0.6), bh = fh * 0.44, bx = x - bw / 2, by = inOil ? fy + fh * 0.24 : fy - fh * 0.34;
      var fs = two ? Math.max(14, Math.min(20, fw * 0.1)) : 20, has2 = want || f.cook > 0;
      g.save(); if (!has2) g.globalAlpha = 0.55;
      g.save(); rr(g, bx, by, bw, bh, 6); g.clip();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(bx, by, bw, bh);
      if (has2 && F.k === 'fries') { var col = friesCol(f.cook); for (var q = 0; q < 9; q++) { g.save(); g.translate(bx + bw * (0.1 + q * 0.1), by + bh * 0.5); g.rotate((q % 3 - 1) * 0.35); rr(g, -bw * 0.04, -bh * 0.42, bw * 0.08, bh * 0.84, 2); g.fillStyle = col; g.fill(); ink(g, 1.5); g.restore(); } }
      if (has2 && F.k === 'nuggets') { var nc = nugCol(f.cook); [[0.22, 0.66, 0.2], [0.5, 0.7, 1.3], [0.78, 0.64, 2.2], [0.36, 0.32, 3], [0.66, 0.3, 4]].forEach(function (p) { drawNugget(g, bx + bw * p[0], by + bh * p[1], Math.min(bw * 0.15, bh * 0.28), nc, p[2]); }); }
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 2; for (var q2 = 1; q2 < 6; q2++) { g.beginPath(); g.moveTo(bx + bw * q2 / 6, by); g.lineTo(bx + bw * q2 / 6, by + bh); g.stroke(); }
      rr(g, bx, by, bw, bh, 6); ink(g, 3);
      var side = two && i === 0 ? -1 : 1, hx = side > 0 ? bx + bw : bx;
      g.beginPath(); g.moveTo(hx, by + 6); g.lineTo(hx + side * fw * (two ? 0.1 : 0.2), by - 4); g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#e2533f'; g.lineWidth = 3.5; g.stroke();
      g.restore();
      if (!want && f.cook <= 0) { txt(g, F.k === 'fries' ? 'bez frytek' : 'bez nuggetsów', x, fy + fh + 15, fs, MUTED); return; }
      var inZ = inOil && Math.abs(f.cook - FRY_C) <= FRY_Z, gw = two ? fw * 0.44 : Math.min(fw * 1.05, S.W - 16);
      gauge(g, x - gw / 2, L.gy, gw, 20, f.cook, FRY_C, FRY_Z, F.k === 'fries' ? friesCol : nugCol, inZ);
      txt(g, inZ ? 'Wyjmij!' : f.st === 'raw' ? F.n : inOil ? 'smażą się…' : 'gotowe', x, fy + fh + 15, fs, inZ ? GREEN : MUTED);
    },
    fry: function (S, i) {
      var it = S.item, F = FRY[i], f = it[F.k];
      if (f.st === 'oil') {
        f.st = 'out'; S.sfx('whoosh');
        var inZ = Math.abs(f.cook - FRY_C) <= FRY_Z;
        S.say(inZ ? (F.k === 'fries' ? 'Złote frytki!' : 'Złote nuggetsy!') : f.cook < FRY_C ? 'Trochę blade. Możesz dosmażyć.' : 'Mocno przysmażone!');
        if (inZ) { S.sfx('star'); S.sparkle(S.L.baskets[S.L.two ? i : 0], S.L.fy); }
      } else if (f.cook < 1) { f.st = 'oil'; S.sfx('splash'); }
    },
    ice: function (S) {
      var d = S.item.drink;
      if (d.ice >= ICE_MAX) { S.sfx('tap'); S.say('Już dużo lodu!'); return; }
      d.ice++; d.drop = S.T; S.bcup = 3; S.sfx('click');
      S.say(['Jedna kostka!', 'Dwie kostki!', 'Trzy kostki!', 'Cztery kostki!'][d.ice - 1]);
    },
    down: function (S, x, y) {
      var it = S.item, L = S.L, o = S.ticket && S.ticket.order; if (!it || it.sideDone) return;
      if (x > L.dx && x < L.dx + L.dw && y > L.dy - 10 && y < L.cupY + 16) {
        var i = clamp(Math.floor((x - L.dx) / (L.dw / L.nc)), 0, L.nc - 1), d = it.drink;
        if (i === 3) { this.ice(S); return; }
        if (d.k && d.k !== DRINKS[i].k && d.fill > 0.02) { S.sfx('tap'); S.say('W kubku jest inny napój. Najpierw wylej.'); return; }
        S.bcup = i; d.k = DRINKS[i].k; S.drag = { pour: true };
        return;
      }
      if (Math.abs(x - L.fx) < L.fw * 0.7 && y > L.gy - 20 && y < L.floor + 30) {
        var k = L.two && x > L.fx ? 1 : 0, F = FRY[k];
        if (o[F.o]) this.fry(S, k);
        else { S.sfx('tap'); S.say(k ? 'Ten zestaw jest bez nuggetsów.' : 'Ten zestaw jest bez frytek.'); }
      }
    },
    up: function (S) {
      var it = S.item, d = S.drag; S.drag = null; if (!d || !d.pour || !it) return;
      var o = S.ticket.order, e = Math.abs(it.drink.fill - LINES[o.size]);
      if (it.drink.k === o.drink && e <= 0.06) { S.sfx('star'); S.say('Równo do kreski!'); S.sparkle(S.L.cols[S.bcup], S.L.cupY - S.L.cw); }
    },
    // the fryer basket that needs a hand first: one in the oil, then one to put in, then a pale one
    due: function (S) {
      var it = S.item, o = S.ticket.order, best = -1, bv = -9, i;
      for (i = 0; i < FRY.length; i++) { var f = it[FRY[i].k]; if (o[FRY[i].o] && f.st === 'oil' && f.cook > bv) { bv = f.cook; best = i; } }
      if (best >= 0) return best;
      for (i = 0; i < FRY.length; i++) if (o[FRY[i].o] && it[FRY[i].k].st === 'raw') return i;
      for (i = 0; i < FRY.length; i++) if (o[FRY[i].o] && it[FRY[i].k].cook < FRY_C - FRY_Z) return i;
      return -1;
    },
    hint: function (S) {
      var it = S.item; if (!it) return 'Najpierw przyjmij zamówienie przy ladzie.';
      if (it.sideDone) return 'Napój gotowy!';
      var o = S.ticket.order, iw = o.ice || 0, ih = it.drink.ice || 0, raw = -1;
      FRY.forEach(function (F, i) { if (raw < 0 && o[F.o] && it[F.k].st === 'raw') raw = i; });
      if (it.drink.fill < 0.05) return 'Przytrzymaj kran w kolorze z karteczki. Puść przy kresce!';
      if (raw >= 0) return raw ? 'Wrzuć nuggetsy do oleju: dotknij koszyka.' : 'Wrzuć frytki do oleju: dotknij frytkownicy.';
      if (ih < iw) return 'Dotknij lodu: tyle razy, ile kostek na karteczce.';
      if (ih > iw) return iw ? 'Za dużo lodu. Możesz wylać i nalać jeszcze raz.' : 'Ten napój ma być bez lodu. Możesz wylać i nalać jeszcze raz.';
      for (var i = 0; i < FRY.length; i++) if (o[FRY[i].o] && it[FRY[i].k].st === 'oil') return 'Wyjmij ' + FRY[i].n + ', gdy wskazówka będzie w ramce.';
      return 'Gotowe? Połóż wszystko na tacę.';
    },
    buttons: function (S) {
      var it = S.item, me = this; if (!it) return noItem(S);
      if (it.sideDone) return [{ id: 'fix', label: '↺ Popraw', on: function () { it.sideDone = false; S.sfx('pop'); } }, nextBtn(S, true)];
      var o = S.ticket.order, b = [], dq = this.due(S);
      if (it.drink.fill > 0.02 || it.drink.ice > 0) b.push({ id: 'spill', label: '↺ Wylej', on: function () { it.drink.fill = 0; it.drink.k = null; it.drink.ice = 0; S.sfx('splash'); } });
      if (dq >= 0) {
        var F = FRY[dq], f = it[F.k];
        b.push({ id: 'fry' + dq + f.st, label: (f.st === 'oil' ? 'Wyjmij ' : f.st === 'out' ? 'Dosmaż ' : 'Wrzuć ') + F.n, pulse: f.st === 'oil' && Math.abs(f.cook - FRY_C) <= FRY_Z, on: function () { me.fry(S, dq); } });
      }
      var oil = it.fries.st === 'oil' || it.nuggets.st === 'oil';
      var ok = it.drink.fill > 0.05 && FRY.every(function (F) { return !o[F.o] || it[F.k].st === 'out'; });
      b.push({ id: 'tray', label: 'Na tacę →', main: true, pulse: ok, disabled: oil, on: function () { it.sideDone = true; S.sfx('place'); S.go(BURGER.where(it)); } });
      return b;
    }
  };

  NG.restauracje.add(BURGER);
})();
