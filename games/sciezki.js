/*
 * Trzy ścieżki: a three-lane runner seen from behind. The animal runs on its own and gets faster with time;
 * the child only changes the path: tap the left / right side of the screen, swipe, or arrows / A D.
 * Stones, stumps, bushes and logs block one or two paths (never all three, and the free path is always
 * next to one that was free a moment ago). Coins lie along the safe way; a magnet pulls coins from all paths
 * for a few seconds, a heart gives one back.
 * Three hearts; a bump takes one and slows the run for a moment. 50 ★ per run, nothing is paid back.
 * Coins are only the game's own money (never stars): they stay in the save and buy other runners (SKINS).
 * Save (naukagry.sciezki): best (metres), coins (bank), skin, own { '<skin id>': true }, runs.
 * Stats: coins (add), dist (metres, add), best (metres, max).
 * World: s = metres along the path, the hero is at R.dist; lanes are -1, 0, 1. Drawing units: 60 = one lane width.
 */
(function () {
  'use strict';
  if (!window.NG) return;

  var INK = '#1d2f6f', GOLD = '#e3a008', PURPLE = '#7a4fc4', RED = '#cf412d';
  var FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var PRICE = 50, TAU = Math.PI * 2;
  var CAM = 7, FAR = 78, HEARTS = 3, SWITCH = 0.11;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function speedAt(t) { return 8 + 14 * (1 - Math.exp(-t / 90)); }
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
  function heart(g, x, y, r, fill) {
    g.beginPath(); g.moveTo(x, y + r * 0.9);
    g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.5);
    g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    g.closePath(); g.fillStyle = fill; g.fill(); outline(g, Math.max(1.2, r * 0.2));
  }

  // ---------- runners, seen from behind; feet at (0,0), about 50 wide ----------
  var SKINS = [
    { id: 'fenek', name: 'Fenek', price: 0, body: '#f3dcae', foot: '#e3c58a' },
    { id: 'krolik', name: 'Królik', price: 100, body: '#f1ece4', foot: '#e6ddd0' },
    { id: 'jezyk', name: 'Jeżyk', price: 250, body: '#8a5a33', foot: '#d9a877' },
    { id: 'wiewiorka', name: 'Wiewiórka', price: 500, body: '#e58a3a', foot: '#c4611c' },
    { id: 'zolw', name: 'Żółw', price: 1000, body: '#3f8f55', foot: '#7fbf6a' }
  ];
  var SB = {}; SKINS.forEach(function (s) { SB[s.id] = s; });
  function drawRunner(g, sk, t, run) {
    var sw = run ? Math.sin(t * 15) : 0, bob = run ? Math.abs(sw) * 3 : 0, k = sk.id;
    ell(g, -9, -3 - Math.max(0, sw) * 5, 6.5, 4.5, sk.foot, 1.8); ell(g, 9, -3 - Math.max(0, -sw) * 5, 6.5, 4.5, sk.foot, 1.8);
    g.translate(0, -bob);
    if (k === 'zolw') {
      ell(g, -21, -16, 6, 4.5, sk.foot, 1.8, 0.4); ell(g, 21, -16, 6, 4.5, sk.foot, 1.8, -0.4);
      ball(g, 0, -42, 8.5, '#9bd486', 2);
      ell(g, 0, -21, 22, 19, sk.body, 2.2);
      line(g, [-9, -36, -7, -25, -14, -12], 1.6, '#2c6e3f'); line(g, [9, -36, 7, -25, 14, -12], 1.6, '#2c6e3f'); line(g, [-7, -25, 7, -25], 1.6, '#2c6e3f'); line(g, [-21, -22, -7, -25], 1.6, '#2c6e3f'); line(g, [21, -22, 7, -25], 1.6, '#2c6e3f');
      line(g, [0, -3, sw * 3, 2], 3, sk.foot);
      return;
    }
    if (k === 'jezyk') {
      ball(g, -11, -37, 4.5, '#f3d2a2', 1.8); ball(g, 11, -37, 4.5, '#f3d2a2', 1.8);
      g.beginPath();
      for (var i = 0; i < 22; i++) { var a = i / 22 * TAU, r = i % 2 ? 17 : 24; g.lineTo(Math.cos(a) * r, -21 + Math.sin(a) * r); }
      g.closePath(); g.fillStyle = sk.body; g.fill(); outline(g, 2);
      line(g, [-6, -27, -8, -33], 1.6, '#5d3a1e'); line(g, [5, -25, 7, -31], 1.6, '#5d3a1e'); line(g, [-1, -15, -2, -21], 1.6, '#5d3a1e');
      return;
    }
    if (k === 'fenek') {
      tri(g, [-12, -42, -21, -74, -1, -50], sk.body, 2); tri(g, [12, -42, 21, -74, 1, -50], sk.body, 2);
      tri(g, [-11, -48, -18, -66, -5, -52], '#f4b6a2', 0); tri(g, [11, -48, 18, -66, 5, -52], '#f4b6a2', 0);
    } else if (k === 'krolik') {
      ell(g, -6, -60, 4.5, 14, sk.body, 2, -0.12 + sw * 0.05); ell(g, 6, -60, 4.5, 14, sk.body, 2, 0.12 + sw * 0.05);
    } else {
      tri(g, [-11, -45, -9, -56, -3, -48], sk.body, 2); tri(g, [11, -45, 9, -56, 3, -48], sk.body, 2);
    }
    ball(g, 0, -39, 12.5, sk.body, 2);
    ell(g, 0, -18, 16.5, 16, sk.body, 2);
    g.save(); g.translate(0, -8); g.rotate(sw * 0.28);
    if (k === 'fenek') {
      g.beginPath(); g.moveTo(0, 2); g.bezierCurveTo(-13, -4, -12, -24, 0, -31); g.bezierCurveTo(12, -24, 13, -4, 0, 2); g.closePath(); g.fillStyle = '#f0d5a0'; g.fill(); outline(g, 2);
      g.beginPath(); g.moveTo(0, -31); g.bezierCurveTo(-7, -27, -6, -22, 0, -20); g.bezierCurveTo(6, -22, 7, -27, 0, -31); g.closePath(); g.fillStyle = '#6b4a2e'; g.fill(); outline(g, 1.5);
    } else if (k === 'krolik') ball(g, 0, -3, 7, '#fff', 2);
    else {
      g.beginPath(); g.moveTo(0, 3); g.bezierCurveTo(-16, -6, -15, -38, -2, -46); g.bezierCurveTo(12, -50, 16, -36, 7, -34); g.bezierCurveTo(13, -20, 12, -4, 0, 3); g.closePath(); g.fillStyle = '#d9772b'; g.fill(); outline(g, 2);
    }
    g.restore();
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
  var OBST_KEYS = Object.keys(OBST);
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
  function drawTree(g, kind) {
    g.fillStyle = '#8a5a33'; g.fillRect(-6, -40, 12, 40); line(g, [-6, 0, -6, -40], 2); line(g, [6, 0, 6, -40], 2);
    if (kind) { tri(g, [-30, -30, 0, -78, 30, -30], '#3f8f55', 2.2); tri(g, [-23, -58, 0, -100, 23, -58], '#4fa565', 2.2); }
    else { ball(g, -18, -52, 20, '#4fa565', 2.2); ball(g, 18, -52, 20, '#4fa565', 2.2); ball(g, 0, -72, 24, '#5fb873', 2.2); }
  }

  NG.register('sciezki', {
    meta: {
      name: 'Trzy ścieżki', price: '50 ★ za bieg', bg: '#cfeaff', music: 'play',
      pic: '<path d="M0 34 h120 v38 h-120 z" fill="#8fd06b"/><path d="M52 34 h16 l34 38 h-84 z" fill="#e2c08a" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M57 34 l-11 38 M63 34 l11 38" stroke="#fff6e2" stroke-width="2" stroke-dasharray="5 4"/>' +
        '<circle cx="100" cy="14" r="8" fill="#ffd84a"/>' +
        '<g stroke="#1d2f6f" stroke-width="1.6" stroke-linejoin="round"><circle cx="60" cy="42" r="3" fill="#ffd23a"/><circle cx="60" cy="50" r="4" fill="#ffd23a"/>' +
        '<path d="M26 60 q-2 -12 8 -13 q10 -1 10 13 z" fill="#aab2c0"/>' +
        '<path d="M56 50 l-5 -16 l10 10 z M64 50 l5 -16 l-10 10 z" fill="#f3dcae"/><circle cx="60" cy="52" r="6.5" fill="#f3dcae"/><ellipse cx="60" cy="63" rx="8.5" ry="8" fill="#f3dcae"/>' +
        '<path d="M60 70 q-7 -3 -6 -11 q3 -5 6 -6 q3 1 6 6 q1 8 -6 11 z" fill="#f0d5a0"/><path d="M60 53 q-3 2 -3 5 q3 2 6 0 q0 -3 -3 -5 z" fill="#6b4a2e"/></g>'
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
      { id: 'zolw', emoji: '🐢', name: 'Żółw na ścieżce' }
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
        '.ts-card{background:#fff;border:3px solid ' + INK + ';border-radius:22px;padding:16px 16px 18px;width:100%;max-width:600px;max-height:100%;overflow:auto;text-align:center;display:flex;flex-direction:column;gap:10px;box-shadow:0 6px 0 ' + INK + '}',
        '.ts-card h2{margin:0;font-weight:400;font-size:2rem;line-height:1}',
        '.ts-card p{margin:0;font-size:1.1rem}',
        '.ts-card .mut{color:#5a6690;font-size:1rem}',
        '.ts-skins{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}',
        '@media (max-width:520px){.ts-skins{grid-template-columns:repeat(3,1fr)}}',
        '.ts-skin{border:2.5px solid ' + INK + ';border-radius:16px;background:#f6f9ff;padding:6px 4px;display:flex;flex-direction:column;align-items:center;gap:2px;line-height:1.05;min-width:0}',
        '.ts-skin canvas{width:64px;height:70px}',
        '.ts-skin b{font-weight:400;font-size:1.15rem}',
        '.ts-skin small{font-size:.9rem;color:#5a6690}',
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
      function sx(lane, p) { return LW / 2 + lane * LANE * p; }

      // ---------- state ----------
      var state = 'menu';   // menu | run | pause | over
      var R = null, clock = 0, idle = 0;
      var overlay = null, panel = null, god = false, timeScale = 1;
      var trees = [];
      function seedTrees() {
        trees = [];
        for (var s = 4; s < FAR + 10; s += rnd(4, 8)) trees.push(makeTree(s));
      }
      function makeTree(s) { var side = Math.random() < 0.5 ? -1 : 1; return { s: s, x: side * rnd(2.5, 5.2), kind: Math.random() < 0.4 ? 1 : 0, sc: rnd(0.9, 1.4) }; }

      function newRun() {
        R = { t: 0, dist: 0, v: speedAt(0), lane: 0, lx: 0, hearts: HEARTS, inv: 0, slow: 0, coins: 0, magnet: 0, obj: [], nextS: 34, free: [-1, 0, 1], rows: 0, fx: [], shake: 0, endT: 0, down: false, ended: false, lean: 0 };
        fill();
      }
      // rows of obstacles, always leaving a path that can be reached from the last free one
      function reach(free) { var o = {}; free.forEach(function (l) { [l - 1, l, l + 1].forEach(function (x) { if (x >= -1 && x <= 1) o[x] = 1; }); }); return [-1, 0, 1].filter(function (x) { return o[x]; }); }
      function fill() {
        while (R.nextS < R.dist + FAR + 12) {
          var tAt = R.t + (R.nextS - R.dist) / Math.max(8, R.v), gap = speedAt(tAt) * gapTime(tAt), s = R.nextS, can = reach(R.free), free, i;
          var two = Math.random() < clamp(0.22 + tAt * 0.004, 0.22, 0.68);
          if (two) free = [pick(can)];
          else { var b = pick([-1, 0, 1]); free = [-1, 0, 1].filter(function (l) { return l !== b; }); }
          var kind = pick(OBST_KEYS);
          [-1, 0, 1].forEach(function (l) { if (free.indexOf(l) < 0) R.obj.push({ k: two ? kind : pick(OBST_KEYS), s: s, lane: l }); });
          var good = free.filter(function (l) { return can.indexOf(l) >= 0; }), cl = pick(good);
          R.rows++;
          if (R.rows % 17 === 0) R.obj.push({ k: R.rows % 34 === 0 ? 'heart' : 'magnet', s: s - gap * 0.5, lane: cl });
          else if (Math.random() < 0.8) {
            var n = 3 + ((Math.random() * 3) | 0), from = s - gap * 0.62, step = Math.min(3, (gap * 0.62 + 2) / n);
            for (i = 0; i < n; i++) R.obj.push({ k: 'coin', s: from + i * step, lane: cl });
          }
          R.free = free; R.nextS += gap;
        }
      }
      function fx(o) { o.t = 0; R.fx.push(o); }
      function move(d) {
        if (state !== 'run' || R.down) return;
        var l = clamp(R.lane + d, -1, 1);
        if (l !== R.lane) { R.lane = l; R.lean = d; ctx.sfx('swap'); }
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
        fill();
        for (i = R.obj.length - 1; i >= 0; i--) {
          o = R.obj[i]; var z = o.s - R.dist;
          if (z < -4) { R.obj.splice(i, 1); continue; }
          if (o.k === 'coin' && R.magnet > 0 && z < 9 && z > -1) { o.fly = true; }
          if (o.fly) o.lane += clamp(R.lx - o.lane, -dt * 9, dt * 9);
          if (o.gone || z > 0.7 || z < -0.4 || Math.abs(o.lane - R.lx) > 0.45) continue;
          if (o.k === 'coin') { o.gone = true; R.coins++; ctx.sfx('coin'); fx({ k: 'spark', lane: o.lane, d: 0.3 }); }
          else if (o.k === 'magnet') { o.gone = true; R.magnet = 6; ctx.sfx('combo'); fx({ k: 'text', s: 'Magnes!', d: 1 }); }
          else if (o.k === 'heart') { o.gone = true; if (R.hearts < HEARTS) R.hearts++; ctx.sfx('harvest'); fx({ k: 'text', s: '+ serduszko', d: 1 }); }
          else if (R.inv <= 0 && !god) {
            o.gone = true; o.hitT = 0;
            R.hearts--; R.inv = 1.4; R.slow = 1.2; R.shake = 0.3; R.v *= 0.5; ctx.sfx('hit');
            if (R.hearts <= 0) { R.down = true; R.endT = 0; ctx.sfx('lose'); }
          }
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
      function drawScene() {
        var dist = R ? R.dist : idle, i;
        var sky = g.createLinearGradient(0, 0, 0, HOR); sky.addColorStop(0, '#8fcdf7'); sky.addColorStop(1, '#e6f6ff');
        g.fillStyle = sky; g.fillRect(0, 0, LW, HOR + 1);
        ball(g, LW * 0.78, HOR * 0.38, 22 * U, '#ffd84a', 0);
        [[0.16, 0.3, 1], [0.5, 0.55, 0.75], [0.9, 0.72, 0.6]].forEach(function (c) {
          var cx = ((c[0] * LW + clock * 4 * c[2]) % (LW + 120 * U)) - 60 * U, cy = HOR * c[1], r = 15 * U * c[2];
          g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(cx - r * 1.2, cy, r, 0, TAU); g.arc(cx, cy - r * 0.5, r * 1.3, 0, TAU); g.arc(cx + r * 1.3, cy, r, 0, TAU); g.fill();
        });
        g.fillStyle = '#a9dc8c';
        g.beginPath(); g.moveTo(0, HOR + 1);
        for (i = 0; i <= 8; i++) g.quadraticCurveTo(LW * (i - 0.5) / 8, HOR - 26 * U - (i % 3) * 9 * U, LW * i / 8, HOR - 8 * U);
        g.lineTo(LW, HOR + 1); g.closePath(); g.fill();
        // grass in bands that slide towards us, the path in the middle
        var band = 6, z0 = -(dist % band) - band, n = 0, first = Math.floor(dist / band);
        for (var z = z0; z < FAR; z += band, n++) {
          var za = Math.max(z, -CAM * 0.4), zb = Math.max(z + band, -CAM * 0.4);
          if (zb <= za) continue;
          var pa = P(za), pb = P(zb), ya = sy(pa), yb = sy(pb), even = (first + n) % 2 === 0;
          g.fillStyle = even ? '#8fd06b' : '#86c862'; g.fillRect(0, yb - 0.5, LW, ya - yb + 1);
          g.fillStyle = even ? '#e6c690' : '#dfbd84';
          g.beginPath(); g.moveTo(sx(-1.55, pa), ya + 0.5); g.lineTo(sx(1.55, pa), ya + 0.5); g.lineTo(sx(1.55, pb), yb - 0.5); g.lineTo(sx(-1.55, pb), yb - 0.5); g.closePath(); g.fill();
        }
        g.fillStyle = '#8fd06b'; g.fillRect(0, HOR, LW, sy(P(FAR)) - HOR + 1);
        // edges and the two dashed lines between the paths
        var pn = P(-CAM * 0.4), pf = P(FAR);
        [-1.55, 1.55].forEach(function (e) { line(g, [sx(e, pn), sy(pn), sx(e, pf), sy(pf)], 2.5, '#b8935a'); });
        g.fillStyle = '#fff6e2';
        for (z = -(dist % 5) - 5; z < FAR; z += 5) {
          var a = Math.max(z, -CAM * 0.4), b = Math.max(z + 2, -CAM * 0.4); if (b <= a) continue;
          var p1 = P(a), p2 = P(b);
          [-0.5, 0.5].forEach(function (e) {
            g.beginPath(); g.moveTo(sx(e - 0.03, p1), sy(p1)); g.lineTo(sx(e + 0.03, p1), sy(p1)); g.lineTo(sx(e + 0.03, p2), sy(p2)); g.lineTo(sx(e - 0.03, p2), sy(p2)); g.closePath(); g.fill();
          });
        }
      }
      function drawHero() {
        var sk = SB[save.skin], p = 1;
        g.fillStyle = 'rgba(29,47,111,.18)'; g.beginPath(); g.ellipse(sx(R.lx, p), sy(p) + 2 * U, 22 * U, 7 * U, 0, 0, TAU); g.fill();
        g.save(); g.translate(sx(R.lx, p), sy(p)); g.scale(U * 1.15, U * 1.15);
        if (R.down) g.rotate(Math.min(1.4, R.endT * 4));
        else if (!reduced) g.rotate(R.lean * 0.22);
        if (R.inv > 0 && !R.down && Math.floor(R.inv * 12) % 2) g.globalAlpha = 0.4;
        drawRunner(g, sk, clock, !R.down);
        g.restore();
        if (R.magnet > 0) { g.save(); g.translate(sx(R.lx, p), sy(p) - 86 * U); g.scale(U * 0.8, U * 0.8); g.globalAlpha = R.magnet < 1.5 && Math.floor(R.magnet * 8) % 2 ? 0.3 : 1; g.translate(0, 24); drawMagnet(g); g.restore(); }
      }
      function drawThings() {
        var all = [], i, o, z;
        for (i = 0; i < trees.length; i++) { z = trees[i].s - (R ? R.dist : idle); if (z > -3 && z < FAR) all.push({ z: z, tree: trees[i] }); }
        if (R) for (i = 0; i < R.obj.length; i++) { o = R.obj[i]; z = o.s - R.dist; if (z > -3.5 && z < FAR && !(o.gone && o.hitT == null)) all.push({ z: z, o: o }); }
        all.sort(function (a, b) { return b.z - a.z; });
        var heroDone = !R;
        all.forEach(function (it) {
          if (!heroDone && it.z < 0) { drawHero(); heroDone = true; }
          var al = clamp((FAR - it.z) / 12, 0, 1);
          if (it.tree) { sprite(it.tree.x, it.z, function () { g.scale(it.tree.sc * 1.5, it.tree.sc * 1.5); drawTree(g, it.tree.kind); }, al); return; }
          var ob = it.o;
          if (ob.hitT != null) { ob.hitT += 0.016; al *= clamp(1 - ob.hitT * 2.5, 0, 1); }
          sprite(ob.lane, it.z, function () {
            if (ob.k === 'coin') { drawCoin(g, clock + ob.s); }
            else if (ob.k === 'magnet') { g.translate(0, -Math.abs(Math.sin(clock * 4)) * 6); drawMagnet(g); }
            else if (ob.k === 'heart') { heart(g, 0, -24 - Math.abs(Math.sin(clock * 4)) * 6, 13, '#e2533f'); }
            else { g.fillStyle = 'rgba(29,47,111,.16)'; g.beginPath(); g.ellipse(0, 1, 28, 7, 0, 0, TAU); g.fill(); if (ob.hitT != null) { g.translate(0, -ob.hitT * 120); g.rotate(ob.hitT * 5); } OBST[ob.k](g); }
          }, al);
        });
        if (!heroDone) drawHero();
      }
      function drawHud() {
        var i;
        for (i = 0; i < HEARTS; i++) heart(g, 22 + i * 28, 26, 10, i < R.hearts ? '#e2533f' : '#e3e8f2');
        text(Math.floor(R.dist) + ' m', LW / 2, 26, 28, INK, 'center', 5);
        ball(g, LW - 118, 26, 10, '#ffd23a', 2); ball(g, LW - 118, 26, 6, '#f2b51d', 0);
        text(String(R.coins), LW - 102, 27, 24, INK, 'left', 4);
        rr(LW - 44, 9, 34, 34, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
        g.fillStyle = INK; g.fillRect(LW - 33, 18, 4.5, 16); g.fillRect(LW - 24.5, 18, 4.5, 16);
        if (save.best > 0 && R.dist > save.best && R.dist - save.best < 60) text('Nowy rekord!', LW / 2, 56, 22, PURPLE, 'center', 5);
        R.fx.forEach(function (f) {
          var k = f.t / f.d;
          if (f.k === 'text') { g.globalAlpha = 1 - k * k; text(f.s, LW / 2, LH * 0.5 - k * 30, 30, GOLD, 'center', 6); g.globalAlpha = 1; }
          else { g.globalAlpha = 1 - k; var x = sx(f.lane, 1), y = sy(1) - 40 * U - k * 30 * U; for (var a = 0; a < 5; a++) ball(g, x + Math.cos(a * 1.26) * k * 22 * U, y + Math.sin(a * 1.26) * k * 22 * U, 3 * U, '#ffd23a', 0); g.globalAlpha = 1; }
        });
        if (R.t < 5 && state === 'run') {
          g.globalAlpha = clamp((5 - R.t) / 0.8, 0, 1);
          text('◀ dotknij z lewej', LW * 0.26, LH * 0.6, Math.min(22, LW / 17), INK, 'center', 6);
          text('z prawej ▶', LW * 0.76, LH * 0.6, Math.min(22, LW / 17), INK, 'center', 6);
          g.globalAlpha = 1;
        }
      }
      function draw() {
        g.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
        if (R && R.shake > 0 && !reduced) g.translate(rnd(-1, 1) * R.shake * 14, rnd(-1, 1) * R.shake * 14);
        drawScene();
        drawThings();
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
          card.appendChild(mk('p', '', 'Omijaj przeszkody i zbieraj monety. Bieg coraz szybszy!'));
          var box = mk('div', 'ts-skins');
          SKINS.forEach(function (sk) {
            var own = !!save.own[sk.id], can = !own && save.coins >= sk.price;
            var b = mk('button', 'ts-skin' + (own ? '' : ' lock') + (can ? ' can' : '') + (save.skin === sk.id ? ' sel' : ''));
            b.type = 'button';
            var c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1);
            c.width = 64 * d; c.height = 70 * d;
            var c2 = c.getContext('2d'); c2.scale(d, d); c2.translate(32, 66); c2.scale(0.82, 0.82); drawRunner(c2, sk, 0, false);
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
          var poor = ctx.balance() < PRICE, play = mk('button', 'ng-btn', 'Biegnij za ' + PRICE + ' ★');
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
        ptr = { id: e.pointerId, x: p[0], done: false };
      }
      function onMove(e) {
        if (!ptr || e.pointerId !== ptr.id || ptr.done) return;
        var dx = pos(e)[0] - ptr.x;
        if (Math.abs(dx) > 18) { ptr.done = true; move(dx > 0 ? 1 : -1); }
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
        start: start, move: move, god: function (on) { god = on !== false; }, speed: function (k) { timeScale = k == null ? 1 : k; },
        step: function (sec) { for (var t = 0; t < sec; t += 0.025) update(0.025); draw(); }
      };

      return {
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
