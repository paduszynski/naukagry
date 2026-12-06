/*
 * Kolorowanka: detailed pictures (hundreds of small regions, for deep zoom). Loaded before kolorowanka.js, which
 * calls NG.kolDetail(H) with its drawing helpers (H) and gets back:
 *  - mandala(seed, keys, bg): a detailed mandala (rings of segments, petals, teeth, dots; a tiled frame);
 *  - fractals[id](c): detailed versions of the 10 fractals (more levels, finer patterns), c = colour keys;
 *  - pics: the "Szczegółowe" pack (hand-made scenes built from tiled shapes: scales, bricks, mosaics).
 * Every region has a reference colour (Q), so every picture also works in "Numery". All of it is built from
 * code, so the same picture always has the same regions (saves keep colours by region index).
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};

  NG.kolDetail = function (H) {
    var f = H.f, P = H.P, el = H.el, ci = H.el, rc = H.rc, polar = H.polar, star = H.star, leaf = H.leaf, heart = H.heart;
    var Q = H.Q, A = H.A, K = H.K, W = H.W, L = H.L, flat = H.flat, eye = H.eye, rng = H.rng, poly = H.poly, mid = H.mid;
    var TAU = Math.PI * 2;

    // ---------- toolkit ----------
    function pt(p) { return f(p[0]) + ' ' + f(p[1]); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    // a closed outline through param points (u, v) of a map, every side bent along the map (a quadratic through
    // the mapped middle of each piece), so shared sides of neighbouring cells are exactly the same curve
    function mpath(map, pts, n) {
      n = n || 1;
      var s = 'M' + pt(map(pts[0][0], pts[0][1]));
      for (var i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        for (var j = 0; j < n; j++) {
          var t0 = j / n, t1 = (j + 1) / n, tm = (t0 + t1) / 2;
          var A0 = map(lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)), M = map(lerp(a[0], b[0], tm), lerp(a[1], b[1], tm)), B = map(lerp(a[0], b[0], t1), lerp(a[1], b[1], t1));
          s += 'Q' + f(2 * M[0] - (A0[0] + B[0]) / 2) + ' ' + f(2 * M[1] - (A0[1] + B[1]) / 2) + ' ' + pt(B);
        }
      }
      return s + 'Z';
    }
    // a param rectangle; long sides are cut in more pieces
    function cell(map, u0, u1, v0, v1, nu, nv) { return mpath2(map, [[u0, v0, nu || 1], [u1, v0, nv || 1], [u1, v1, nu || 1], [u0, v1, nv || 1]]); }
    // like mpath, but every point says in how many pieces its side is cut
    function mpath2(map, pts) {
      var s = 'M' + pt(map(pts[0][0], pts[0][1]));
      for (var i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length], n = a[2] || 1;
        for (var j = 0; j < n; j++) {
          var t0 = j / n, t1 = (j + 1) / n, tm = (t0 + t1) / 2;
          var A0 = map(lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)), M = map(lerp(a[0], b[0], tm), lerp(a[1], b[1], tm)), B = map(lerp(a[0], b[0], t1), lerp(a[1], b[1], t1));
          s += 'Q' + f(2 * M[0] - (A0[0] + B[0]) / 2) + ' ' + f(2 * M[1] - (A0[1] + B[1]) / 2) + ' ' + pt(B);
        }
      }
      return s + 'Z';
    }
    // maps: (u, v) in 0..1 -> picture point
    function quadMap(a, b, c, d) { // corners: a (0,0), b (1,0), c (1,1), d (0,1)
      return function (u, v) { return [lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v), lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v)]; };
    }
    function rectMap(x, y, w, h) { return function (u, v) { return [x + w * u, y + h * v]; }; }
    // between two curves: top(u) and bot(u) give points
    function bandMap(top, bot) { return function (u, v) { var a = top(u), b = bot(u); return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]; }; }
    // polar: u = angle a0..a1, v = radius rin..rout (numbers or functions of the angle)
    function polarMap(cx, cy, a0, a1, rin, rout) {
      return function (u, v) {
        var a = lerp(a0, a1, u), r0 = typeof rin === 'function' ? rin(a) : rin, r1 = typeof rout === 'function' ? rout(a) : rout;
        return polar(cx, cy, lerp(r0, r1, v), a);
      };
    }
    // a grid of cells; o.jit moves the inner corners a little (seeded), o.key(i, j) gives the colour key
    function grid(map, nu, nv, o) {
      o = o || {};
      var R = rng(o.seed || 7), V = [], i, j, out = [], jit = o.jit || 0;
      for (j = 0; j <= nv; j++) {
        V.push([]);
        for (i = 0; i <= nu; i++) {
          var u = i / nu, v = j / nv;
          if (i > 0 && i < nu) u += (R() - 0.5) * jit / nu;
          if (j > 0 && j < nv) v += (R() - 0.5) * jit / nv;
          V[j].push([u, v]);
        }
      }
      var n = o.n || 1;
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
        if (o.skip && o.skip(i, j)) continue;
        out.push(Q(o.key(i, j), mpath(map, [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]], n)));
      }
      return out;
    }
    // bricks: rows along u, every other row moved by half a brick; sides along u are cut at every half brick,
    // so the rows above and below share exactly the same curve
    function bricks(map, nu, nv, key, o) {
      o = o || {};
      var out = [];
      for (var j = 0; j < nv; j++) {
        var sh = (j + (o.odd ? 1 : 0)) % 2 ? 0.5 : 0, xs = [0];
        for (var i = 0; i <= nu; i++) { var x = (i + sh) / nu; if (x > 0 && x < 1) xs.push(x); }
        xs.push(1);
        for (i = 0; i < xs.length - 1; i++) {
          var u0 = xs[i], u1 = xs[i + 1], k = Math.max(1, Math.round((u1 - u0) * nu * 2)), v0 = j / nv, v1 = (j + 1) / nv;
          var pts = [];
          for (var q = 0; q < k; q++) pts.push([lerp(u0, u1, q / k), v0]);
          pts.push([u1, v0]);
          for (q = 0; q < k; q++) pts.push([lerp(u1, u0, q / k), v1]);
          pts.push([u0, v1]);
          out.push(Q(key(i, j, xs.length - 1), mpath(map, pts, 1)));
        }
      }
      return out;
    }
    // scales (fish, feathers, roof tiles): columns along u, each scale bulges a half cell towards +u and the
    // columns are drawn from the far end back, so every scale covers the tips of the column after it
    function scales(map, nu, nv, key, o) {
      o = o || {};
      var out = [], bulge = o.bulge == null ? 0.55 : o.bulge;
      for (var c = nu - 1; c >= 0; c--) {
        var sh = c % 2 ? 0.5 : 0, u0 = c / nu, u1 = (c + 1) / nu, h = bulge / nu;
        for (var r = -1; r < nv; r++) {
          var v0 = (r + sh) / nv, v1 = (r + 1 + sh) / nv;
          if (v1 <= 0.001 || v0 >= 0.999) continue;
          var pts = [], k, cl = function (v) { return Math.max(0, Math.min(1, v)); };
          pts.push([u0, cl(v0)]);
          for (k = 0; k <= 6; k++) { var t = k / 6, uu = Math.min(o.flat ? 1 : 1 + h, u1 + h * Math.sin(Math.PI * t)), vv = cl(lerp(v0, v1, t)); pts.push([Math.min(uu, 1), vv]); }
          pts.push([u0, cl(v1)]);
          // drop points that collapsed onto each other at the clamped edges
          var clean = [pts[0]];
          for (k = 1; k < pts.length; k++) { var pr = clean[clean.length - 1]; if (Math.abs(pts[k][0] - pr[0]) + Math.abs(pts[k][1] - pr[1]) > 1e-6) clean.push(pts[k]); }
          if (clean.length < 3) continue;
          out.push(Q(key(c, r, nu, nv), mpath(map, clean, 1)));
        }
      }
      return out;
    }
    // annulus piece between radii r1 < r0 and angles a0 < a1 (exact arcs)
    function ringSeg(cx, cy, r0, r1, a0, a1) {
      var p0 = polar(cx, cy, r0, a0), p1 = polar(cx, cy, r0, a1), lg = a1 - a0 > Math.PI ? 1 : 0;
      if (r1 <= 0.01) return 'M' + f(cx) + ' ' + f(cy) + 'L' + pt(p0) + 'A' + f(r0) + ' ' + f(r0) + ' 0 ' + lg + ' 1 ' + pt(p1) + 'Z';
      var q1 = polar(cx, cy, r1, a1), q0 = polar(cx, cy, r1, a0);
      return 'M' + pt(p0) + 'A' + f(r0) + ' ' + f(r0) + ' 0 ' + lg + ' 1 ' + pt(p1) + 'L' + pt(q1) + 'A' + f(r1) + ' ' + f(r1) + ' 0 ' + lg + ' 0 ' + pt(q0) + 'Z';
    }
    function annulus(cx, cy, r0, r1) { return el(cx, cy, r0) + el(cx, cy, r1); }
    function petal(cx, cy, r1, r2, a, w) { var p = polar(cx, cy, r1, a), q = polar(cx, cy, r2, a); return leaf(p[0], p[1], q[0], q[1], w); }
    // shapes that hide things behind them: circles {c: [x, y, r]}, ellipses {e: [x, y, rx, ry]}, polygons {p: [x, y, ...]}
    function inShape(x, y, s) {
      if (s.c) return Math.hypot(x - s.c[0], y - s.c[1]) < s.c[2];
      if (s.e) { var dx = (x - s.e[0]) / s.e[2], dy = (y - s.e[1]) / s.e[3]; return dx * dx + dy * dy < 1; }
      var p = s.p, n = p.length / 2, ins = false;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        var xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
      }
      return ins;
    }
    function hiddenAt(x, y, shapes) { for (var i = 0; i < shapes.length; i++) if (inShape(x, y, shapes[i])) return true; return false; }
    // is a param cell (almost) fully behind the shapes? (5x5 samples; a few may peek out)
    function cellHidden(map, u0, u1, v0, v1, shapes, allow) {
      var out = 0;
      for (var a = 0; a <= 4; a++) for (var b = 0; b <= 4; b++) { var q = map(lerp(u0, u1, a / 4), lerp(v0, v1, b / 4)); if (!hiddenAt(q[0], q[1], shapes)) out++; }
      return out <= (allow || 0);
    }
    // a sky (or water) of wavy bands cut into pieces; keys go from the top band down
    function skyMap(x0, y0, x1, y1, amp, seed) {
      var R = rng(seed || 3), ph = R() * 6, ph2 = R() * 6;
      return function (u, v) {
        var x = lerp(x0, x1, u) + (u > 0 && u < 1 ? Math.sin(v * 5 + ph2) * amp * 0.8 : 0);
        var y = lerp(y0, y1, v) + (v > 0 && v < 1 ? Math.sin(u * 9 + ph + v * 4) * amp : 0);
        return [x, y];
      };
    }
    function sky(x0, y0, x1, y1, nu, nv, keys, seed, amp) {
      var R = rng((seed || 5) + 11);
      return grid(skyMap(x0, y0, x1, y1, amp == null ? 6 : amp, seed), nu, nv, { n: 2, jit: 0.5, seed: seed, key: function (i, j) { var k = keys[Math.min(keys.length - 1, j)]; return typeof k === 'string' && k.length > 1 ? k.charAt(Math.floor(R() * k.length)) : k; } });
    }
    // a puffy cloud of separate puffs (each a region), flat bottom
    function puffs(x, y, w, keys, n) {
      n = n || 5;
      var out = [], R = rng(Math.round(x * 7 + y * 13));
      out.push(Q(keys[0], 'M' + f(x) + ' ' + f(y) + 'H' + f(x + w) + 'Q' + f(x + w + 6) + ' ' + f(y - 10) + ' ' + f(x + w - 4) + ' ' + f(y - 14) + 'H' + f(x + 4) + 'Q' + f(x - 6) + ' ' + f(y - 10) + ' ' + f(x) + ' ' + f(y) + 'Z'));
      for (var i = 0; i < n; i++) {
        var t = (i + 0.5) / n, r = w * (0.16 + 0.12 * Math.sin(Math.PI * t)) * (0.9 + R() * 0.2);
        out.push(Q(keys[1 + i % (keys.length - 1)], ci(f(x + w * t), f(y - 12 - r * 0.55 - Math.sin(Math.PI * t) * w * 0.08), f(r))));
      }
      return out;
    }
    // a frame of tiles around the whole picture (drawn last); w = width
    function frame(w, n, keys) {
      var out = [], s = (400 - 2 * w) / n;
      for (var i = 0; i < n; i++) {
        var x = w + i * s, k = keys[i % 2];
        out.push(Q(k, rc(f(x), 0, f(s), w)), Q(k, rc(f(x), 400 - w, f(s), w)), Q(keys[(i + 1) % 2], rc(0, f(x), w, f(s))), Q(keys[(i + 1) % 2], rc(400 - w, f(x), w, f(s))));
        var cx = x + s / 2, d = w * 0.32;
        out.push(Q(keys[2], P([cx - d, w / 2, cx, w / 2 - d, cx + d, w / 2, cx, w / 2 + d])), Q(keys[2], P([cx - d, 400 - w / 2, cx, 400 - w / 2 - d, cx + d, 400 - w / 2, cx, 400 - w / 2 + d])),
          Q(keys[2], P([w / 2 - d, cx, w / 2, cx - d, w / 2 + d, cx, w / 2, cx + d])), Q(keys[2], P([400 - w / 2 - d, cx, 400 - w / 2, cx - d, 400 - w / 2 + d, cx, 400 - w / 2, cx + d])));
      }
      [[0, 0], [400 - w, 0], [400 - w, 400 - w], [0, 400 - w]].forEach(function (c) { out.push(Q(keys[3] || keys[0], rc(c[0], c[1], w, w)), Q(keys[2], ci(c[0] + w / 2, c[1] + w / 2, f(w * 0.3)))); });
      return out;
    }
    // grass: a strip of blades (triangles) that fill it exactly
    function grass(x0, x1, yb, yt, n, keys, seed) {
      var R = rng(seed || 9), out = [], s = (x1 - x0) / n, tops = [];
      for (var i = 0; i <= n; i++) tops.push(yt + (R() - 0.5) * (yb - yt) * 0.5);
      for (i = 0; i < n; i++) {
        var xa = x0 + i * s, xb = xa + s, xm = xa + s / 2;
        out.push(Q(keys[i % keys.length], P([xa, yb, xm, tops[i], xb, yb])));
        if (i < n - 1) out.push(Q(keys[(i + 1) % keys.length], P([xm, tops[i], xb, yb, xb + s / 2, tops[i + 1], xb, yt - 2])));
      }
      return out;
    }
    // a small flower: n petals (each a region) + centre
    function bloom(cx, cy, r, n, kp, kc, rot) {
      var out = [], st = TAU / n;
      for (var i = 0; i < n; i++) out.push(Q(typeof kp === 'string' ? kp : kp[i % kp.length], petal(cx, cy, r * 0.25, r, (rot || -Math.PI / 2) + i * st, r * Math.min(0.32, 1.2 / n * 1.6))));
      out.push(Q(kc, ci(f(cx), f(cy), f(r * 0.3))));
      return out;
    }

    // =====================================================================
    // Detailed mandala: a tiled frame, fans in the corners, then rings (each strictly inside its own band, so
    // the rings can turn separately when the picture comes alive) and a flower in the middle.
    // =====================================================================
    function mandala(seed, keys, bg) {
      var R = rng(seed), pick = function (a) { return a[Math.floor(R() * a.length)]; };
      var cx = 200, cy = 200, top = -Math.PI / 2, out = [Q(bg, rc(0, 0, 400, 400))];
      var ki = Math.floor(R() * keys.length), key = function () { return keys[(ki++) % keys.length]; };
      var n = pick([8, 10, 12, 12, 16]), fw = 14, RAD = 172;
      // corner fans
      var fk = [key(), key(), key()], corners = [];
      [[fw, fw, 0], [400 - fw, fw, 1], [400 - fw, 400 - fw, 2], [fw, 400 - fw, 3]].forEach(function (c) {
        var a0 = c[2] * Math.PI / 2, rr = [0, 22, 42, 60];
        for (var b = 0; b < 3; b++) {
          var m = [2, 4, 6][b], st = Math.PI / 2 / m;
          for (var i = 0; i < m; i++) corners.push(Q(b === 2 ? (i % 2 ? fk[2] : fk[0]) : (b + i) % 2 ? fk[1] : fk[0], ringSeg(c[0], c[1], rr[b + 1], rr[b], a0 + i * st, a0 + (i + 1) * st)));
        }
        var d = polar(c[0], c[1], 76, a0 + Math.PI / 4);
        corners.push(Q(fk[2], star(f(d[0]), f(d[1]), 10, 4, 4, a0 + Math.PI / 4)));
      });
      out.push(A('twinkle', corners));
      // rings, from the outside in
      var r = RAD, layer = 0, groups = [[], []], last = '', types = ['seg', 'check', 'saw', 'petal', 'dots', 'scallop', 'tear'];
      while (r > 40) {
        var t = Math.min(r - 30, 13 + Math.round(R() * 8)), r1 = r - t, rm = (r + r1) / 2;
        var mult = 1;
        while (TAU * rm / (n * (mult + 1)) >= 21) mult++;
        var m = n * mult, st = TAU / m, off = layer % 2 ? st / 2 : 0, typ = pick(types);
        while (typ === last) typ = pick(types);
        last = typ;
        var k1 = key(), k2 = key(), k3 = R() < 0.5 ? k1 : key(), g = groups[layer % 2], room = Math.PI * rm / m, i, a;
        if (typ === 'seg') for (i = 0; i < m; i++) { a = top + off + i * st; g.push(Q(i % 2 ? k2 : k1, ringSeg(cx, cy, r, r1, a - st / 2, a + st / 2))); }
        else if (typ === 'check') for (i = 0; i < m; i++) { a = top + off + i * st; g.push(Q(i % 2 ? k2 : k1, ringSeg(cx, cy, r, rm, a - st / 2, a + st / 2)), Q(i % 2 ? k1 : k3, ringSeg(cx, cy, rm, r1, a - st / 2, a + st / 2))); }
        else if (typ === 'saw') {
          for (i = 0; i < m; i++) {
            a = top + off + i * st;
            var p0 = polar(cx, cy, r, a), p1 = polar(cx, cy, r, a + st), q0 = polar(cx, cy, r1, a + st / 2), q1 = polar(cx, cy, r1, a + st * 1.5);
            g.push(Q(k1, 'M' + pt(p0) + 'A' + f(r) + ' ' + f(r) + ' 0 0 1 ' + pt(p1) + 'L' + pt(q0) + 'Z'));
            g.push(Q(i % 2 ? k2 : k3, 'M' + pt(q0) + 'L' + pt(p1) + 'L' + pt(q1) + 'A' + f(r1) + ' ' + f(r1) + ' 0 0 0 ' + pt(q0) + 'Z'));
          }
        } else {
          g.push(Q(k1, annulus(cx, cy, r, r1), 'e'));
          for (i = 0; i < m; i++) {
            a = top + off + i * st;
            var pm = polar(cx, cy, rm, a), kk = i % 2 ? k3 : k2;
            if (typ === 'petal') {
              g.push(Q(kk, petal(cx, cy, r1 + 1.2, r - 1.2, a, Math.min(t * 0.36, room * 0.72))));
              var pq = polar(cx, cy, r - t * 0.22, a + st / 2);
              g.push(Q(k1 === k2 ? k3 : k2, ci(f(pq[0]), f(pq[1]), f(Math.max(2.4, Math.min(t * 0.13, room * 0.22))))));
            } else if (typ === 'dots') {
              g.push(Q(kk, ci(f(pm[0]), f(pm[1]), f(Math.max(2.5, Math.min(t * 0.36, room * 0.6))))));
              var pb = polar(cx, cy, rm, a + st / 2);
              g.push(Q(k2, ci(f(pb[0]), f(pb[1]), f(Math.max(2.4, Math.min(t * 0.17, room * 0.25))))));
            } else if (typ === 'scallop') {
              var h = st / 2 * 0.96, e0 = polar(cx, cy, r1 + 0.6, a - h), e1 = polar(cx, cy, r1 + 0.6, a + h), c1 = polar(cx, cy, r1 + (r - r1) * 1.25, a - h * 0.95), c2 = polar(cx, cy, r1 + (r - r1) * 1.25, a + h * 0.95);
              g.push(Q(kk, 'M' + pt(e0) + 'C' + pt(c1) + ' ' + pt(c2) + ' ' + pt(e1) + 'A' + f(r1 + 0.6) + ' ' + f(r1 + 0.6) + ' 0 0 0 ' + pt(e0) + 'Z'));
              var pd = polar(cx, cy, r1 + t * 0.42, a);
              g.push(Q(k2 !== kk ? k2 : k1, ci(f(pd[0]), f(pd[1]), f(Math.max(2.4, Math.min(t * 0.17, room * 0.3))))));
            } else { // tear: a vine of leaves along the ring, dots between
              var l0 = polar(cx, cy, rm, a - st * 0.42), l1 = polar(cx, cy, rm, a + st * 0.3);
              g.push(Q(kk, leaf(l0[0], l0[1], l1[0], l1[1], Math.min(t * 0.3, room * 0.4))));
              var pe = polar(cx, cy, rm + t * 0.28 * (i % 2 ? 1 : -1), a + st * 0.44);
              g.push(Q(k2 === kk ? k3 : k2, ci(f(pe[0]), f(pe[1]), f(Math.max(2.4, Math.min(t * 0.13, room * 0.22))))));
            }
          }
        }
        r = r1; layer++;
      }
      // centre: a flower (separate petals) on a disc
      var kc = key(), kp = key(), kq = key(), cen = [Q(kc, ci(cx, cy, f(r)))];
      if (kq === kc) kq = key();
      for (var j = 0; j < n; j++) cen.push(Q(j % 2 ? kp : kq, petal(cx, cy, r * 0.3, r - 2, top + j * TAU / n, Math.min(r * 0.22, Math.PI * r * 0.6 / n))));
      cen.push(Q(kp === bg ? key() : bg, ci(cx, cy, f(r * 0.3))), Q(key(), ci(cx, cy, f(r * 0.12))));
      out.push(A('spin', groups[0]), A('spinr', groups[1]), A('pulse', cen));
      out.push(frame(fw, 9, [keys[0], keys[1 % keys.length], bg === 'w' ? keys[2 % keys.length] : 'w', keys[3 % keys.length]]));
      return out;
    }
    // colour sets for the 12 mandalas (same order as MANDALAS) and their backgrounds
    var MSCH = [['royhk', 'c'], ['nbstv', 'w'], ['dGgly', 'c'], ['kmvpsh', 'w'], ['nproyh', 'l'], ['dGgBuy', 'c'],
      ['mkvpyg', 'w'], ['tsbngl', 'w'], ['roBuyh', 'c'], ['pvkmsy', 'w'], ['nbsvta', 'w'], ['rkoyGg', 'c']];

    // =====================================================================
    // Detailed fractals. c = colour keys, c[0] the background.
    // =====================================================================
    // Sierpiński, 5 levels: 243 small triangles and 121 holes
    function fSie(c) {
      var out = [Q(c[0], P([0, 0, 200, 0, 0, 400])), Q(c[0], P([200, 0, 400, 0, 400, 400])), A('spin', L(H.rays(54, 62, 34, 48, 10)), Q('y', ci(54, 62, 26))),
        A('twinkle', Q(c[8], star(346, 60, 22, 9)), Q(c[8], star(370, 150, 12, 5)), Q(c[8], star(30, 180, 11, 5)))];
      function sie(t, l, r, d, code, g) {
        if (!d) { var s = 0; for (var i = 0; i < code.length; i++) s += +code.charAt(i); g.push(Q(c[4 + (s + code.length) % 3], poly([t, l, r]))); return; }
        var tl = mid(t, l, 0.5), tr = mid(t, r, 0.5), lr = mid(l, r, 0.5);
        g.push(Q(c[[0, 7, 3, 2, 1, 1][d]], poly([tl, tr, lr])));
        sie(t, tl, tr, d - 1, code + '0', g); sie(tl, l, lr, d - 1, code + '1', g); sie(tr, lr, r, d - 1, code + '2', g);
      }
      var T = [200, 0], Lb = [0, 400], Rb = [400, 400], tl = mid(T, Lb, 0.5), tr = mid(T, Rb, 0.5), lr = mid(Lb, Rb, 0.5);
      out.push(Q(c[1], poly([tl, tr, lr])));
      [[T, tl, tr], [tl, Lb, lr], [tr, lr, Rb]].forEach(function (s, i) { var g = []; sie(s[0], s[1], s[2], 4, String(i), g); out.push(A('pulse', g)); });
      return out;
    }
    // Koch snowflake, 3 levels, every triangle cut into smaller ones (no piece bigger than ~28 units); four small
    // snowflakes in the corners
    function kochTris(cx, cy, R0, depth) {
      var out = [], base = [0, 1, 2].map(function (i) { return polar(cx, cy, R0, -Math.PI / 2 + i * TAU / 3); });
      out.push({ t: base, d: 0 });
      function cen(t) { return [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; }
      function go(a, b, g, d) {
        if (!d) return;
        var p1 = mid(a, b, 1 / 3), p2 = mid(a, b, 2 / 3), dx = p2[0] - p1[0], dy = p2[1] - p1[1], s = Math.sqrt(3) / 2;
        var c1 = [p1[0] + dx / 2 - dy * s, p1[1] + dy / 2 + dx * s], c2 = [p1[0] + dx / 2 + dy * s, p1[1] + dy / 2 - dx * s];
        var ap = Math.hypot(c1[0] - g[0], c1[1] - g[1]) > Math.hypot(c2[0] - g[0], c2[1] - g[1]) ? c1 : c2, t = [p1, ap, p2];
        out.push({ t: t, d: depth - d + 1 });
        var g2 = cen(t);
        go(a, p1, g, d - 1); go(p2, b, g, d - 1); go(p1, ap, g2, d - 1); go(ap, p2, g2, d - 1);
      }
      var g0 = cen(base);
      for (var i = 0; i < 3; i++) go(base[i], base[(i + 1) % 3], g0, depth);
      return out;
    }
    function split4(t, k, out) {
      if (!k) { out.push(t); return; }
      var ab = mid(t[0], t[1], 0.5), bc = mid(t[1], t[2], 0.5), ca = mid(t[2], t[0], 0.5);
      split4([t[0], ab, ca], k - 1, out); split4([ab, t[1], bc], k - 1, out); split4([ca, bc, t[2]], k - 1, out); split4([ab, bc, ca], k - 1, out);
    }
    function fKoc(c) {
      var out = [Q(c[0], rc(0, 0, 400, 400))], flake = [];
      kochTris(200, 206, 192, 3).forEach(function (o) {
        var pieces = [];
        split4(o.t, [4, 2, 1, 0][o.d], pieces);
        pieces.forEach(function (t) {
          var gx = (t[0][0] + t[1][0] + t[2][0]) / 3, gy = (t[0][1] + t[1][1] + t[2][1]) / 3, ys = [t[0][1], t[1][1], t[2][1]].sort(function (a, b) { return a - b; }), up = ys[2] - ys[1] < 0.5;
          var k = o.d === 0 && Math.hypot(gx - 200, gy - 206) < 58 ? (up ? c[5] : c[3]) : [[c[1], c[2]], [c[3], c[4]], [c[5], c[6]], [c[7], c[8]]][o.d][up ? 0 : 1];
          flake.push(Q(k, poly(t)));
        });
      });
      var small = [];
      [[34, 34], [366, 34], [366, 366], [34, 366]].forEach(function (p, i) {
        kochTris(p[0], p[1] + 3, 31, 1).forEach(function (o) {
          if (o.d) { small.push(Q(c[5], poly(o.t))); return; }
          var ps = [];
          split4(o.t, 1, ps);
          ps.forEach(function (t, j) { small.push(Q(j === 3 ? c[8] : c[7], poly(t))); });
        });
      });
      return out.concat(A('twinkle', small), A('spinr', flake));
    }
    // Pythagoras tree, 7 levels of squares (each with its roof as its own field), leaves and fruit on top
    function fPit(c) {
      var sq = [], roofs = [], leaves = [], fruit = [];
      function go(p0, p1, d) {
        var n = [p1[1] - p0[1], p0[0] - p1[0]], p2 = [p1[0] + n[0], p1[1] + n[1]], p3 = [p0[0] + n[0], p0[1] + n[1]], s = Math.hypot(n[0], n[1]);
        if (d === 6) {
          var lc = [(p0[0] + p2[0]) / 2 + n[0] * 0.2, (p0[1] + p2[1]) / 2 + n[1] * 0.2];
          leaves.push(Q(leaves.length % 3 ? c[4] : c[5], ci(f(lc[0]), f(lc[1]), f(s * 0.62))));
          return;
        }
        sq.push(Q(d < 2 ? c[1] : d < 4 ? c[2] : c[3], poly([p0, p1, p2, p3])));
        var ap = [(p2[0] + p3[0]) / 2 + n[0] / 2, (p2[1] + p3[1]) / 2 + n[1] / 2];
        if (d < 5) roofs.push(Q(d < 2 ? c[2] : d < 4 ? c[4] : c[5], poly([p3, p2, ap])));
        if (d === 4) fruit.push(Q(sq.length % 3 ? c[7] : c[8], ci(f(ap[0]), f(ap[1] + s * 0.05), f(s * 0.3))));
        go(p3, ap, d + 1); go(ap, p2, d + 1);
      }
      go([168, 384], [232, 384], 0);
      var skyw = [], sun = [154, 0];
      for (var i = 0; i < 16; i++) {
        var a0 = Math.PI * i / 16, a1 = Math.PI * (i + 1) / 16;
        skyw.push(Q(i % 2 ? c[0] : c[9], P([sun[0], sun[1], sun[0] + 600 * Math.cos(a0), sun[1] + 600 * Math.sin(a0), sun[0] + 600 * Math.cos(a1), sun[1] + 600 * Math.sin(a1)])));
      }
      return skyw.concat(A('spin', Q('o', ci(sun[0], sun[1], 40)), Q('y', ci(sun[0], sun[1], 28))),
        [Q(c[10], 'M0 372Q200 356 400 372V400H0Z')], grass(0, 400, 400, 384, 40, [c[3], c[4]], 21),
        A('sway', sq, roofs, leaves, fruit));
    }
    // Heighway dragon: 128 folds; every piece is a diamond cut along the strip into a light and a dark half
    function fSmo(c) {
      var x = 0, y = 0, dx = 1, dy = 0, seg = [], i, n = 128;
      for (i = 1; i <= n; i++) {
        seg.push([x, y, x + dx, y + dy]);
        x += dx; y += dy;
        var t = dx;
        if ((((i & -i) << 1) & i) !== 0) { dx = -dy; dy = t; } else { dx = dy; dy = -t; }
      }
      var b = [1e9, 1e9, -1e9, -1e9];
      seg.forEach(function (s) { var mx = (s[0] + s[2]) / 2, my = (s[1] + s[3]) / 2; b = [Math.min(b[0], mx - 0.5), Math.min(b[1], my - 0.5), Math.max(b[2], mx + 0.5), Math.max(b[3], my + 0.5)]; });
      var k = Math.min(360 / (b[2] - b[0]), 360 / (b[3] - b[1])), ox = 200 - (b[0] + b[2]) / 2 * k, oy = 210 - (b[1] + b[3]) / 2 * k;
      var pairs = [[c[1], c[2]], [c[3], c[4]], [c[5], c[6]], [c[7], c[8]], [c[9], c[10]], [c[3], c[2]]], body = [];
      seg.forEach(function (s, j) {
        var ax = ox + s[0] * k, ay = oy + s[1] * k, bx = ox + s[2] * k, by = oy + s[3] * k, mx = (ax + bx) / 2, my = (ay + by) / 2, px = -(by - ay) / 2, py = (bx - ax) / 2;
        var pr = pairs[Math.floor(j * pairs.length / n)];
        body.push(Q(pr[0], P([ax, ay, bx, by, mx + px, my + py])), Q(pr[1], P([ax, ay, bx, by, mx - px, my - py])));
      });
      var s0 = seg[0], hx = ox + s0[0] * k - (s0[2] - s0[0]) * k * 0.9, hy = oy + s0[1] * k - (s0[3] - s0[1]) * k * 0.9;
      var head = [Q(c[1], ci(f(hx), f(hy), f(k * 0.75)))].concat(eye(f(hx - (s0[2] - s0[0]) * k * 0.25), f(hy - k * 0.2), 3.5));
      var bg = sky(0, 0, 400, 400, 6, 6, [c[10], c[0], c[0], 'w', c[0], c[0]], 17, 10);
      return bg.concat(A('drift', H.flat(puffs(20, 60, 90, ['w', 'w', 'c'], 4)), H.flat(puffs(290, 380, 90, ['w', 'c', 'w'], 4))), A('fly', head, body));
    }
    // Sierpiński carpet, 3 levels: 64 small pinwheels, 8 middle squares with a turning circle, a big centre
    function fDyw(c) {
      var u = 400 / 27, out = [], holes2 = [], centre = [];
      function blk(x, y, i) {
        var k = [c[1], c[2], c[3], c[4]], r = i % 4;
        out.push(Q(k[r % 4], rc(f(x), f(y), f(2 * u), f(u))), Q(k[(r + 1) % 4], rc(f(x + 2 * u), f(y), f(u), f(2 * u))), Q(k[(r + 2) % 4], rc(f(x + u), f(y + 2 * u), f(2 * u), f(u))), Q(k[(r + 3) % 4], rc(f(x), f(y + u), f(u), f(2 * u))));
        out.push(Q(c[5], rc(f(x + u), f(y + u), f(u), f(u))));
      }
      var bi = 0;
      for (var Y = 0; Y < 3; Y++) for (var X = 0; X < 3; X++) {
        if (X === 1 && Y === 1) continue;
        for (var yy = 0; yy < 3; yy++) for (var xx = 0; xx < 3; xx++) {
          var x0 = (X * 9 + xx * 3) * u, y0 = (Y * 9 + yy * 3) * u;
          if (xx === 1 && yy === 1) {
            holes2.push(Q(c[6], rc(f(x0), f(y0), f(3 * u), f(3 * u))));
            for (var q = 0; q < 4; q++) holes2.push(Q(q % 2 ? c[7] : c[8], ringSeg(x0 + 1.5 * u, y0 + 1.5 * u, 1.3 * u, 0, q * Math.PI / 2, (q + 1) * Math.PI / 2)));
          } else blk(x0, y0, bi++);
        }
      }
      var C = 200, s9 = 9 * u;
      centre.push(Q(c[0], rc(f(9 * u), f(9 * u), f(s9), f(s9))));
      for (q = 0; q < 16; q++) centre.push(Q(q % 2 ? c[6] : c[1], ringSeg(C, C, 62, 44, q * TAU / 16, (q + 1) * TAU / 16)));
      for (q = 0; q < 8; q++) centre.push(Q(q % 2 ? c[7] : c[8], ringSeg(C, C, 44, 18, q * TAU / 8, (q + 1) * TAU / 8)));
      centre.push(Q(c[5], ci(C, C, 18)));
      [[9, 9], [18, 9], [18, 18], [9, 18]].forEach(function (p) { centre.push(Q(c[3], ci(f(p[0] * u + (p[0] > 9 ? -10 : 10)), f(p[1] * u + (p[1] > 9 ? -10 : 10)), 6))); });
      return out.concat(A('twinkle', holes2), centre.slice(0, 1), A('spin', centre.slice(1)));
    }
    // Apollonian gasket: circles in the gaps between circles, down to small ones; big circles get rings
    function gasket(cx, cy, R0, rmin) {
      var res = [], r1 = R0 / (1 + 2 / Math.sqrt(3)), outer = { k: -1 / R0, x: cx, y: cy, g: 0 };
      var c3 = [0, 1, 2].map(function (i) { var p = polar(cx, cy, R0 - r1, -Math.PI / 2 + i * TAU / 3); return { k: 1 / r1, x: p[0], y: p[1], g: 1 }; });
      c3.forEach(function (o) { res.push(o); });
      function gap(a, b, cc, d, g) {
        var k = 2 * (a.k + b.k + cc.k) - d.k;
        if (1 / k < rmin) return;
        var x = (2 * (a.k * a.x + b.k * b.x + cc.k * cc.x) - d.k * d.x) / k, y = (2 * (a.k * a.y + b.k * b.y + cc.k * cc.y) - d.k * d.y) / k, e = { k: k, x: x, y: y, g: g };
        res.push(e);
        gap(a, b, e, cc, g + 1); gap(a, cc, e, b, g + 1); gap(b, cc, e, a, g + 1);
      }
      gap(c3[0], c3[1], c3[2], outer, 2);
      gap(outer, c3[0], c3[1], c3[2], 2); gap(outer, c3[1], c3[2], c3[0], 2); gap(outer, c3[2], c3[0], c3[1], 2);
      return res;
    }
    function fKol(c) {
      var out = [Q(c[0], 'M0 0H200A200 200 0 0 0 0 200Z'), Q(c[0], 'M400 0V200A200 200 0 0 0 200 0Z'), Q(c[0], 'M400 400H200A200 200 0 0 0 400 200Z'), Q(c[0], 'M0 400V200A200 200 0 0 0 200 400Z')];
      var rcn = 200 * (Math.SQRT2 - 1) / (Math.SQRT2 + 1), cor = [];
      [[rcn, rcn], [400 - rcn, rcn], [400 - rcn, 400 - rcn], [rcn, 400 - rcn]].forEach(function (p) { cor.push(Q(c[5], ci(f(p[0]), f(p[1]), f(rcn - 1))), Q(c[6], ci(f(p[0]), f(p[1]), f(rcn * 0.55)))); });
      var g = [Q(c[1], ci(200, 200, 199.5))], pal = [c[2], c[3], c[4], c[5], c[6], c[7], c[8]];
      // every circle is a small target: bands of segments (more for the big ones), a dot in the middle
      gasket(200, 200, 199.5, 4.6).forEach(function (o, i) {
        var r = 1 / o.k, nb = r > 60 ? 4 : r > 28 ? 3 : r > 13 ? 2 : 1, k0 = (o.g + i) % pal.length;
        for (var b = 0; b < nb; b++) {
          var ro = r * (1 - b / nb), ri = r * (1 - (b + 1) / nb), m = b === nb - 1 ? 1 : Math.max(4, 2 * Math.round(Math.PI * (ro + ri) / 2 / 18));
          if (m === 1) { g.push(Q(pal[(k0 + b * 2) % pal.length], ci(f(o.x), f(o.y), f(ro)))); continue; }
          for (var q = 0; q < m; q++) g.push(Q(pal[(k0 + b * 2 + q % 2) % pal.length], ringSeg(o.x, o.y, ro, ri, q * TAU / m - Math.PI / 2, (q + 1) * TAU / m - Math.PI / 2)));
        }
      });
      return out.concat(A('twinkle', cor), A('spin', g));
    }
    // H-tree, 7 levels: 127 bars and 128 lamps; the four quarters are checkered
    function fHdr(c) {
      var out = [], lamps = [[], [], [], []], q;
      for (q = 0; q < 16; q++) { var x = (q % 4) * 100, y = Math.floor(q / 4) * 100; out.push(Q((q % 4 + Math.floor(q / 4)) % 2 ? c[0] : c[9], rc(x, y, 100, 100))); }
      var lv = [[[200, 200]]], T = [22, 19, 16, 13, 11, 9, 7], len = [204, 204, 102, 102, 51, 51, 25.5];
      for (var d = 0; d < 7; d++) {
        var nx = [], hor = d % 2 === 0;
        lv[d].forEach(function (p) {
          var l = len[d], t = T[d];
          out.push(Q(c[1 + d % 5], hor ? rc(f(p[0] - l / 2), f(p[1] - t / 2), l, t, t / 2) : rc(f(p[0] - t / 2), f(p[1] - l / 2), t, l, t / 2)));
          nx.push(hor ? [p[0] - l / 2, p[1]] : [p[0], p[1] - l / 2], hor ? [p[0] + l / 2, p[1]] : [p[0], p[1] + l / 2]);
        });
        lv.push(nx);
      }
      lv[7].forEach(function (p, i) { lamps[(p[0] > 200 ? 1 : 0) + (p[1] > 200 ? 2 : 0)].push(Q(c[6 + i % 3], ci(f(p[0]), f(p[1]), 7))); });
      return out.concat(lamps.map(function (g) { return A('twinkle', g); }));
    }
    // a quilt of nine whirls (8 levels each), turning left and right in turn
    function fWir(c) {
      var out = [], cen = [], S = 400 / 3, pals = [[c[1], c[2], c[3], c[4]], [c[5], c[6], c[7], c[8]], [c[2], c[9], c[4], c[10]]];
      for (var t = 0; t < 9; t++) {
        var X = (t % 3) * S, Y = Math.floor(t / 3) * S, rev = t % 2, pal = pals[t % 3];
        var sq = [[X, Y], [X + S, Y], [X + S, Y + S], [X, Y + S]];
        for (var d = 0; d < 8; d++) {
          var nx = sq.map(function (p, i) { return rev ? mid(p, sq[(i + 3) % 4], 0.22) : mid(p, sq[(i + 1) % 4], 0.22); });
          for (var i = 0; i < 4; i++) {
            if (rev) out.push(Q(pal[(i + d) % 4], poly([nx[i], sq[(i + 3) % 4], nx[(i + 3) % 4]])));
            else out.push(Q(pal[(i + d) % 4], poly([nx[i], sq[(i + 1) % 4], nx[(i + 1) % 4]])));
          }
          sq = nx;
        }
        cen.push(Q(c[0], poly(sq)));
      }
      return out.concat(A('twinkle', cen));
    }
    // a flower of flowers of flowers: six flowers on the big one's petals, four tiny ones on each of those
    function fKwf(c) {
      var out = [], R0 = 100, s = 0.38;
      for (var w = 0; w < 24; w++) { var a0 = w * TAU / 24, a1 = a0 + TAU / 24; out.push(Q(w % 2 ? c[0] : c[9], P([200, 200].concat(polar(200, 200, 320, a0), polar(200, 200, 320, a1))))); }
      function fl(cx, cy, r, rot, lv, g) {
        var n = 6, st = TAU / n;
        for (var i = 0; i < n; i++) g.push(Q(lv === 2 ? c[5] : lv ? c[3] : c[2], petal(cx, cy, r * 0.22, r, rot + i * st, r * (lv === 2 ? 0.3 : 0.28))));
        if (lv < 2) for (i = 0; i < n; i++) g.push(Q(lv ? c[4] : c[6], petal(cx, cy, r * 0.36, r * 0.82, rot + i * st, r * 0.1)));
        g.push(Q(lv === 2 ? c[6] : c[7], ci(f(cx), f(cy), f(r * 0.26))));
        if (lv < 2) g.push(Q(c[8], ci(f(cx), f(cy), f(r * 0.11))));
      }
      var lvs = [];
      for (var i = 0; i < 6; i++) {
        var a = -Math.PI / 2 + Math.PI / 6 + i * TAU / 6, l0 = polar(200, 200, R0 * 0.62, a), l1 = polar(200, 200, R0 * 1.75, a), lm = polar(200, 200, R0 * 1.2, a);
        var nx = Math.cos(a + Math.PI / 2) * 20, ny = Math.sin(a + Math.PI / 2) * 20;
        lvs.push(Q(c[10], 'M' + pt(l0) + 'Q' + f(lm[0] + nx) + ' ' + f(lm[1] + ny) + ' ' + pt(l1) + 'Z'), Q(c[11], 'M' + pt(l0) + 'Q' + f(lm[0] - nx) + ' ' + f(lm[1] - ny) + ' ' + pt(l1) + 'Z'));
      }
      out.push(A('sway', lvs));
      var big = [];
      fl(200, 200, R0, -Math.PI / 2, 0, big);
      out.push(A('pulse', big));
      for (i = 0; i < 6; i++) {
        var th = -Math.PI / 2 + i * TAU / 6, p = polar(200, 200, R0, th), g = [], r1 = R0 * s;
        fl(p[0], p[1], r1, th + Math.PI / 6, 1, g);
        [th + Math.PI / 6, th + Math.PI / 2, th - Math.PI / 6, th - Math.PI / 2].forEach(function (b) { var q = polar(p[0], p[1], r1, b); fl(q[0], q[1], r1 * s, b, 2, g); });
        out.push(A('spin', g));
      }
      return out;
    }
    // Vicsek: a cross of crosses of crosses (3 levels, 125 tiles with a dot each); X-shaped ones in the corners
    function fVic(c) {
      var u = 14, o = (400 - 27 * u) / 2, cells = [], cor = [], plus = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], ex = [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]];
      plus.forEach(function (A1) {
        plus.forEach(function (B) {
          plus.forEach(function (C) {
            var x = o + (A1[0] * 9 + B[0] * 3 + C[0]) * u, y = o + (A1[1] * 9 + B[1] * 3 + C[1]) * u, mA = A1[0] === 1 && A1[1] === 1, mB = B[0] === 1 && B[1] === 1, mC = C[0] === 1 && C[1] === 1;
            var k = mA ? (mB ? (mC ? c[1] : c[2]) : c[3]) : mB ? c[4] : mC ? c[5] : c[6];
            cells.push(Q(k, rc(f(x), f(y), u, u)), Q(mC ? c[7] : c[8], ci(f(x + u / 2), f(y + u / 2), 3.6)));
          });
        });
      });
      [[0, 0], [2, 0], [0, 2], [2, 2]].forEach(function (A1) {
        ex.forEach(function (B) { ex.forEach(function (C) { var x = o + (A1[0] * 9 + B[0] * 3 + C[0]) * u, y = o + (A1[1] * 9 + B[1] * 3 + C[1]) * u; cor.push(Q(B[0] === 1 ? c[9] : c[10], rc(f(x), f(y), u, u, 3))); }); });
      });
      return [Q(c[0], rc(0, 0, 400, 400))].concat(A('twinkle', cor), A('spin', cells));
    }
    var fractals = { fsie: fSie, fkoc: fKoc, fpit: fPit, fsmo: fSmo, fdyw: fDyw, fkol: fKol, fhdr: fHdr, fwir: fWir, fkwf: fKwf, fvic: fVic };
    // colour keys of the detailed fractals (c[0] first)
    var FKEYS = { fsie: 'sbtwryonv', fkoc: 'nwsbtvlpk', fpit: 'sBuGgdgrolG', fsmo: 'syokmvpgGtbl', fdyw: 'nrybGwkvt', fkol: 'nbsmkoytv',
      fhdr: 'lnbtgsyrpc', fwir: 'wrybGkotsvp', fkwf: 'lGkovyrmbcdg', fvic: 'cmkvsytbopg' };

    return { mandala: mandala, MSCH: MSCH, fractals: fractals, FKEYS: FKEYS, pics: PICS2() };

    // =====================================================================
    // The "Szczegółowe" pack. `drop` lists regions that end up fully behind others (from the browser test that
    // checks every region can be seen); they are left out before numbering, so recompute it after any change.
    // =====================================================================
    function PICS2() {
      // a leaf cut along its middle into two halves
      function leaf2(x1, y1, x2, y2, w, k1, k2) {
        var mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, px = -dy / l * w * 1.4, py = dx / l * w * 1.4;
        return [Q(k1, 'M' + f(x1) + ' ' + f(y1) + 'Q' + f(mx + px) + ' ' + f(my + py) + ' ' + f(x2) + ' ' + f(y2) + 'Z'),
          Q(k2, 'M' + f(x1) + ' ' + f(y1) + 'Q' + f(mx - px) + ' ' + f(my - py) + ' ' + f(x2) + ' ' + f(y2) + 'Z')];
      }
      // egg-like body: u goes down from y0 to y1, v across; wf(u) = half width
      function egg(cx, y0, y1, wf) { return function (u, v) { return [cx + (v - 0.5) * 2 * wf(u), lerp(y0, y1, u)]; }; }
      // a bent strip: c(t) is the middle line, w the half width (number or function)
      function tube(c, w) {
        return function (u, v) {
          var p = c(u), q = c(Math.min(1, u + 0.01)), r = c(Math.max(0, u - 0.01)), dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1, hw = typeof w === 'function' ? w(u) : w;
          return [p[0] - dy / l * hw * (2 * v - 1), p[1] + dx / l * hw * (2 * v - 1)];
        };
      }
      function bez(a, b, c, d) {
        return function (t) { var s = 1 - t; return [s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0], s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1]]; };
      }
      function pick(R, s) { return s.charAt(Math.floor(R() * s.length)); }
      function stars(list, k, s) { return list.map(function (p, i) { return Q(typeof k === 'string' ? k : k[i % k.length], star(p[0], p[1], s || 7, (s || 7) * 0.42)); }); }
      // a little fish: tail, body, stripe, eye (looks left when dir < 0)
      function fishy(x, y, s, kb, kt, ks, dir) {
        var d = dir || -1;
        return [Q(kt, P([x - d * s * 0.9, y, x - d * s * 1.5, y - s * 0.55, x - d * s * 1.5, y + s * 0.55])), Q(kb, el(x, y, s, s * 0.6)),
          Q(ks, ell(x - d * s * 0.15, y, s * 0.18, s * 0.56, 0)), K(ci(f(x + d * s * 0.55), f(y - s * 0.12), f(s * 0.12)))];
      }
      var ell = H.ell;

      return [
        // ===== Sowa nocą =====
        { id: 'ssow', name: 'Sowa nocą', drop: [20, 26, 49, 67, 68, 69, 109, 121, 126], build: function () {
          var out = sky(0, 0, 400, 330, 6, 5, ['n', 'nb', 'bn', 'pn', 'pv'], 41, 8);
          out.push(A('pulse', Q('l', ci(326, 66, 36)), Q('c', ci(312, 54, 8)), Q('c', ci(338, 82, 6.5)), Q('c', ci(336, 48, 4.5))));
          out.push(A('twinkle', stars([[36, 38], [96, 92], [150, 28], [58, 160], [244, 34], [384, 142], [350, 214], [26, 240], [106, 214], [262, 118], [304, 160], [196, 18]], ['y', 'l', 'w'])));
          out = out.concat(grid(bandMap(function (u) { return [-10 + 420 * u, 286 - 26 * Math.sin(Math.PI * u * 1.3 + 0.3)]; }, function (u) { return [-10 + 420 * u, 400]; }), 8, 2, { jit: 0.5, seed: 5, n: 2, key: function (i, j) { return (i + j) % 2 ? 'd' : 'G'; } }));
          // the branch with its bark, two twigs with leaves
          var br = tube(bez([-12, 330], [120, 322], [280, 306], [412, 300]), 15);
          out = out.concat(grid(br, 14, 2, { jit: 0.5, seed: 9, n: 1, key: function (i, j) { return (i + j) % 2 ? 'B' : 'u'; } }));
          var lv = [];
          [[332, 300, 318, 264], [346, 296, 372, 268], [362, 290, 350, 252], [376, 286, 398, 254], [56, 318, 36, 284], [44, 322, 14, 300]].forEach(function (l, i) { lv = lv.concat(leaf2(l[0], l[1], l[2], l[3], 9, i % 2 ? 'g' : 'G', i % 2 ? 'G' : 'd')); });
          out.push(A('sway', lv));
          // the owl
          var owl = [];
          [[142, 112, 168, 98, 124, 58], [238, 112, 212, 98, 256, 58]].forEach(function (t) {
            for (var i = 0; i < 3; i++) owl.push(Q(i % 2 ? 'u' : 'B', P([lerp(t[0], t[2], i / 3), lerp(t[1], t[3], i / 3), lerp(t[0], t[2], (i + 1) / 3), lerp(t[1], t[3], (i + 1) / 3), t[4], t[5]])));
          });
          var body = egg(190, 168, 320, function (u) { return 66 * Math.pow(Math.sin(Math.PI * (0.18 + 0.78 * u)), 0.6); });
          owl.push(Q('B', cell(body, 0, 1, 0, 1, 4, 4)));
          var belly = egg(190, 206, 314, function (u) { return 44 * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * u)), 0.7); });
          owl.push(Q('c', cell(belly, 0, 1, 0, 1, 3, 3)));
          owl = owl.concat(scales(belly, 6, 5, function (c, r) { return ['c', 'h', 'w', 'h'][(c + r) % 4]; }));
          [false, true].forEach(function (mir) {
            function X(x) { return mir ? 380 - x : x; }
            var o1 = bez([X(132), 198], [X(108), 236], [X(110), 284], [X(150), 322]), i1 = bez([X(154), 194], [X(146), 236], [X(152), 278], [X(164), 316]);
            var wing = mir ? bandMap(i1, o1) : bandMap(o1, i1);
            owl = owl.concat(scales(function (u, v) { return wing(u, v); }, 5, 2, function (c, r) { return (c + r) % 2 ? 'B' : 'u'; }));
          });
          owl.push(Q('u', ci(190, 150, 62)));
          owl = owl.concat(scales(function (u, v) { return [190 + (v - 0.5) * (64 + 48 * u), 98 + u * 30]; }, 3, 5, function (c, r) { return (c + r) % 2 ? 'B' : 'h'; }));
          [164, 216].forEach(function (cx, e) {
            for (var i = 0; i < 12; i++) owl.push(Q(i % 2 ? 'w' : 'c', ringSeg(cx, 154, 30, 17, (i - 0.5) * TAU / 12, (i + 0.5) * TAU / 12)));
            owl.push(Q('o', ci(cx, 154, 17)), Q('y', ci(cx, 154, 11)), K(ci(cx + (e ? -1.5 : 1.5), 155, 6.5)), W(ci(cx - 2, 151, 2.4)));
          });
          owl.push(Q('o', P([180, 172, 190, 172, 190, 198])), Q('y', P([190, 172, 200, 172, 190, 198])));
          owl.push(L('M152 120Q172 126 188 138M228 120Q208 126 192 138'));
          [[170, 316], [210, 316]].forEach(function (p) { [-24, 0, 24].forEach(function (d, i) { owl.push(Q('y', ell(f(p[0] + (i - 1) * 8), p[1] + 4, 6, 3.6, 90 + d))); }); });
          out.push(A('wiggle', owl));
          var ff = [];
          [[60, 200], [118, 262], [300, 250], [356, 186], [262, 214]].forEach(function (p) { ff.push(Q('l', ci(p[0], p[1], 7)), Q('y', ci(p[0], p[1], 3.5))); });
          out.push(A('twinkle', ff));
          return out;
        } },

        // ===== Kolorowa ryba =====
        { id: 'sryb', name: 'Kolorowa ryba', drop: [14, 15, 140, 152], build: function () {
          var out = sky(0, 0, 400, 344, 6, 5, ['s', 'st', 'ts', 'tb', 'b'], 23, 7);
          out.push(Q('w', P([22, 0, 58, 0, 18, 344, -14, 344])), Q('w', P([332, 0, 362, 0, 400, 300, 400, 344, 380, 344])));
          // sand with pebbles, a coral fan, sea weeds
          var sand = bandMap(function (u) { return [-10 + 420 * u, 340 + 8 * Math.sin(u * 9)]; }, function (u) { return [-10 + 420 * u, 402]; });
          out = out.concat(grid(sand, 12, 2, { jit: 0.6, seed: 31, n: 2, key: function (i, j) { return 'chul'.charAt((i * 3 + j * 2) % 4); } }));
          var coral = polarMap(330, 372, Math.PI * 1.1, Math.PI * 1.9, 8, 56);
          out.push(A('sway', grid(coral, 6, 2, { n: 2, key: function (i, j) { return (i + j) % 2 ? 'k' : 'm'; } })));
          [[30, 400, 196, 10], [246, 400, 300, 9], [374, 400, 262, 9]].forEach(function (w, wi) {
            var c = function (t) { return [w[0] + Math.sin(t * 7 + wi) * 12 * t, lerp(w[1], w[2], t)]; };
            out.push(A('sway', grid(tube(c, function (t) { return w[3] * (1 - t * 0.55); }), 7, 2, { n: 1, key: function (i, j) { return (i + j) % 2 ? 'G' : 'g'; } })));
          });
          out.push(A('bob', flat([[64, 70, 9], [44, 112, 6], [380, 60, 7], [356, 34, 5], [212, 40, 6], [236, 20, 4], [150, 330, 6], [300, 318, 5]].map(function (b) { return [Q('w', ci(b[0], b[1], b[2])), W(ci(b[0] - b[2] * 0.35, b[1] - b[2] * 0.35, b[2] * 0.3))]; }))));
          out.push(A('swim', fishy(340, 330, 16, 'y', 'o', 'b', -1)), A('swim', fishy(74, 300, 13, 'k', 'v', 'w', 1)));
          // the fish (looks left): tail and fins behind, then body, scales, head, eye
          var H0 = function (u) { return 18 + 66 * Math.sin(Math.PI * Math.pow(u, 0.85) * 0.92); };
          var body = function (u, v) { var x = 66 + 236 * u, h = H0(u); return [x, 188 + (v - 0.5) * 2 * h + (v > 0.5 ? -h * 0.08 : 0)]; };
          var fish = [];
          var tail = polarMap(296, 186, -0.62, 0.62, 4, function (a) { return 64 + 44 * Math.pow(Math.abs(a) / 0.62, 1.5); });
          fish = fish.concat(grid(tail, 8, 2, { n: 2, key: function (i, j) { return (i + j) % 2 ? 'o' : 'y'; } }));
          var dfin = function (u, v) { var b = body(0.3 + 0.46 * u, 0); return [b[0] + 14 * v * (1 - u * 0.4), b[1] + 10 - v * (10 + 48 * Math.pow(Math.sin(Math.PI * u), 0.8))]; };
          fish = fish.concat(grid(dfin, 7, 1, { n: 2, key: function (i) { return i % 2 ? 'r' : 'o'; } }));
          var vfin = function (u, v) { var b = body(0.42 + 0.3 * u, 1); return [b[0] + 12 * v, b[1] - 10 + v * (10 + 32 * Math.pow(Math.sin(Math.PI * u), 0.8))]; };
          fish = fish.concat(grid(vfin, 5, 1, { n: 2, key: function (i) { return i % 2 ? 'r' : 'o'; } }));
          fish.push(Q('y', cell(body, 0, 1, 0, 1, 6, 2)));
          var sc = function (u, v) { return body(0.22 + 0.78 * u, v); }, rb = ['y', 'o', 'r', 'k', 'v', 'b', 't', 'g'];
          fish = fish.concat(scales(sc, 9, 7, function (c, r) { return rb[(r + 1 + (c % 2)) % rb.length]; }));
          fish.push(Q('y', mpath(body, [[0, 0], [0.24, 0], [0.29, 0.25], [0.31, 0.5], [0.29, 0.75], [0.24, 1], [0, 1]], 2)));
          fish.push(Q('o', el(100, 210, 18, 13)));
          fish = fish.concat(grid(polarMap(128, 214, 0.35, 1.25, 4, 38), 5, 1, { n: 2, key: function (i) { return i % 2 ? 'r' : 'o'; } }));
          fish.push(Q('w', ci(96, 176, 15)), Q('b', ci(96, 176, 9)), K(ci(94, 176, 5)), W(ci(92, 173, 2)), L('M66 196Q76 202 86 198'));
          out.push(A('swim', fish));
          return out;
        } },

        // ===== Paw =====
        { id: 'spaw', name: 'Paw', drop: [7, 56, 93, 94, 95, 120, 121, 122, 220, 221, 225, 226, 227, 230, 231, 232, 236, 237, 242], build: function () {
          var out = sky(0, 0, 400, 360, 5, 3, ['s', 'sw', 'c'], 51, 6);
          var fan = polarMap(200, 300, Math.PI + 0.1, TAU - 0.1, 26, 192), tailG = [];
          tailG = tailG.concat(grid(fan, 18, 1, { n: 3, key: function (i) { return i % 2 ? 'G' : 'd'; } }));
          var shafts = '';
          [[164, 15, 14, 10], [122, 11, 12, 8.6], [80, 7, 10, 7.2]].forEach(function (row) {
            for (var i = 0; i < row[1]; i++) {
              var a = Math.PI + 0.24 + (Math.PI - 0.48) * i / (row[1] - 1), p = polar(200, 300, row[0], a), deg = a * 180 / Math.PI, rx = row[2], ry = row[3];
              shafts += 'M' + pt(polar(200, 300, 28, a)) + 'L' + pt(polar(200, 300, row[0] - rx, a));
              tailG.push(Q('g', ell(f(p[0]), f(p[1]), rx, ry, f(deg))), Q('t', ell(f(p[0] + Math.cos(a) * 2), f(p[1] + Math.sin(a) * 2), f(rx * 0.68), f(ry * 0.66), f(deg))),
                Q(i % 2 ? 'b' : 'n', ci(f(p[0] + Math.cos(a) * 3), f(p[1] + Math.sin(a) * 3), f(ry * 0.4))));
            }
          });
          tailG.unshift(L(shafts));
          out.push(A('pulse', tailG));
          // ground: grass and flowers
          out = out.concat([Q('G', 'M0 352Q200 338 400 352V400H0Z')], grass(0, 400, 400, 356, 30, ['G', 'g'], 13));
          [[40, 372, 'k'], [104, 386, 'y'], [300, 384, 'v'], [362, 370, 'r']].forEach(function (b) { out.push(A('sway', bloom(b[0], b[1], 13, 6, b[2], 'o'))); });
          // the peacock
          var bird = [L('M188 338V368M212 338V368M180 368H196M204 368H220')];
          var body = egg(200, 252, 344, function (u) { return 38 * Math.pow(Math.sin(Math.PI * (0.08 + 0.86 * u)), 0.7); });
          bird.push(Q('b', cell(body, 0, 1, 0, 1, 3, 3)));
          bird = bird.concat(scales(body, 5, 5, function (c, r) { return (c + r) % 2 ? 'b' : 't'; }));
          [false, true].forEach(function (m) {
            function X(x) { return m ? 400 - x : x; }
            var o1 = bez([X(170), 262], [X(158), 290], [X(162), 320], [X(186), 346]), i1 = bez([X(186), 258], [X(178), 290], [X(184), 318], [X(196), 340]);
            var wing = m ? bandMap(i1, o1) : bandMap(o1, i1);
            bird = bird.concat(scales(wing, 4, 2, function (c, r) { return (c + r) % 2 ? 'u' : 'c'; }));
          });
          var neck = tube(bez([200, 262], [192, 236], [212, 212], [206, 188]), function (t) { return 13 - t * 4; });
          bird = bird.concat(grid(neck, 5, 2, { n: 1, key: function (i, j) { return (i + j) % 2 ? 'b' : 'n'; } }));
          bird.push(L('M206 166L196 138M206 166L203 136M206 166L210 136M206 166L217 138M206 166L222 144'));
          [[196, 136], [203, 133], [210, 133], [217, 135], [223, 141]].forEach(function (p, i) { bird.push(Q(i % 2 ? 't' : 'g', ci(p[0], p[1], 4))); });
          bird.push(Q('b', ci(207, 178, 17)), Q('w', ell(213, 172, 7, 3.6, -10)), Q('w', ell(214, 186, 6, 2.8, 8)), K(ci(213, 174, 2.6)));
          bird.push(Q('y', P([222, 176, 236, 182, 222, 186])));
          out.push(A('bob', bird));
          return out;
        } },

        // ===== Balony nad polami =====
        { id: 'sbal', name: 'Balony nad polami', drop: [8, 9, 47, 48, 61, 62, 67, 110, 117, 123, 139, 165], build: function () {
          var out = sky(0, 0, 400, 290, 6, 4, ['s', 's', 'sw', 'c'], 61, 7);
          var sun = [Q('y', ci(54, 54, 28)), Q('l', ci(54, 54, 17))];
          for (var i = 0; i < 12; i++) { var a = i * TAU / 12; sun.push(Q(i % 2 ? 'o' : 'y', P([].concat(polar(54, 54, 32, a - 0.17), polar(54, 54, 50, a), polar(54, 54, 32, a + 0.17))))); }
          out.push(A('spin', sun));
          out.push(A('drift', puffs(250, 72, 86, ['w', 'c', 'w', 's'], 5)), A('drift', puffs(20, 200, 70, ['w', 's', 'w'], 4)), A('drift', puffs(318, 232, 74, ['w', 'c', 'w'], 4)));
          // fields: two patchwork hills, little houses and trees
          var hill1 = bandMap(function (u) { return [-10 + 420 * u, 284 - 30 * Math.sin(Math.PI * u * 1.1 + 0.2)]; }, function (u) { return [-10 + 420 * u, 400]; });
          out = out.concat(grid(hill1, 7, 2, { jit: 0.6, seed: 2, n: 2, key: function (i, j) { return 'gGly'.charAt((i + j * 3) % 4); } }));
          [[60, 286, 'r'], [130, 270, 'b'], [312, 274, 'k']].forEach(function (h) {
            out.push(Q('c', rc(h[0] - 12, h[1] - 14, 24, 16)), Q(h[2], P([h[0] - 15, h[1] - 13, h[0], h[1] - 27, h[0] + 15, h[1] - 13])), Q('B', rc(h[0] - 3, h[1] - 8, 6, 10)), Q('s', rc(h[0] + 5, h[1] - 10, 5, 5)));
          });
          var hill2 = bandMap(function (u) { return [-10 + 420 * u, 336 - 18 * Math.sin(Math.PI * u * 1.6 + 1.2)]; }, function (u) { return [-10 + 420 * u, 402]; });
          out = out.concat(grid(hill2, 6, 2, { jit: 0.6, seed: 4, n: 2, key: function (i, j) { return 'GgdG'.charAt((i * 2 + j) % 4); } }));
          [[30, 330], [200, 318], [368, 326], [254, 340]].forEach(function (t) {
            out.push(A('sway', Q('B', rc(t[0] - 3, t[1] - 4, 6, 16)), Q('d', ci(t[0] - 7, t[1] - 10, 9)), Q('G', ci(t[0] + 7, t[1] - 10, 9)), Q('g', ci(t[0], t[1] - 20, 10))));
          });
          // balloons: patchwork envelopes (gores and bands), a cap on top, basket
          function balloon(cx, top, s, pal, seed) {
            var R = rng(seed), g = [], wf = function (v) { return 112 * s * Math.sqrt(Math.sin(Math.PI * v * 0.85)) * (1 - 0.6 * v * v * v); };
            var env = function (u, v) { var w = wf(v), ph = -Math.PI / 2 + Math.PI * u; return [cx + w * (0.55 * Math.sin(ph) + 0.45 * (2 * u - 1)), top + 212 * s * v]; };
            var ng = s > 0.7 ? 10 : 6, nb = s > 0.7 ? 7 : 4, v0 = 0.12;
            var ys = top + 212 * s;
            g.push(L('M' + f(cx - 22 * s) + ' ' + f(ys) + 'L' + f(cx - 15 * s) + ' ' + f(ys + 32 * s) + 'M' + f(cx + 22 * s) + ' ' + f(ys) + 'L' + f(cx + 15 * s) + ' ' + f(ys + 32 * s)));
            g = g.concat(grid(rectMap(cx - 17 * s, ys + 30 * s, 34 * s, 26 * s), s > 0.7 ? 4 : 2, s > 0.7 ? 3 : 1, { key: function (i, j) { return (i + j) % 2 ? 'u' : 'B'; } }));
            g.push(Q('B', rc(f(cx - 19 * s), f(ys + 27 * s), f(38 * s), f(5 * s), 2)));
            g.push(Q(pal[0], mpath(env, [[0, v0], [0.5, 0], [1, v0]], 4)));
            for (var j = 0; j < nb; j++) for (var i = 0; i < ng; i++) {
              var vv0 = v0 + (1 - v0) * j / nb, vv1 = v0 + (1 - v0) * (j + 1) / nb;
              g.push(Q(j % 3 === 1 ? pal[(i + 1) % 2 + 1] : pal[(i + j) % pal.length], cell(env, i / ng, (i + 1) / ng, vv0, vv1, 2, 2)));
            }
            g.push(Q(pal[1], rc(f(cx - 22 * s), f(ys - 2 * s), f(44 * s), f(8 * s), 3)));
            return g;
          }
          out.push(A('bob', balloon(82, 118, 0.42, ['b', 'y', 'g', 's'], 3)), A('bob', balloon(326, 128, 0.36, ['p', 'k', 'v', 'w'], 4)));
          out.push(A('bob', balloon(200, 30, 1, ['r', 'y', 'o', 'w', 'k', 'b'], 7)));
          out.push(A('fly', L('M132 60q7-7 14 0q7-7 14 0M286 150q6-6 12 0q6-6 12 0M40 140q5-5 10 0q5-5 10 0')));
          return out;
        } },

        // ===== Zamek z cegieł =====
        { id: 'szam', name: 'Zamek z cegieł', drop: [20, 21, 22, 47, 48, 49, 50, 55, 56, 57, 58, 76, 97, 132, 153, 181, 185, 215, 218, 236, 242, 243, 249, 255, 256, 262], build: function () {
          var out = sky(0, 0, 400, 300, 6, 4, ['s', 's', 'sw', 'w'], 71, 6), R = rng(72);
          var sun = [Q('y', ci(352, 52, 24))];
          for (var i = 0; i < 10; i++) { var a = i * TAU / 10; sun.push(Q(i % 2 ? 'o' : 'y', P([].concat(polar(352, 52, 28, a - 0.2), polar(352, 52, 44, a), polar(352, 52, 28, a + 0.2))))); }
          out.push(A('spin', sun), A('drift', puffs(30, 70, 80, ['w', 'c', 'w'], 4)), A('drift', puffs(250, 106, 70, ['w', 's', 'w'], 4)));
          var hills = bandMap(function (u) { return [-10 + 420 * u, 262 - 22 * Math.sin(Math.PI * u * 2 + 0.5)]; }, function (u) { return [-10 + 420 * u, 352]; });
          out = out.concat(grid(hills, 8, 2, { jit: 0.5, seed: 8, n: 2, key: function (i, j) { return 'gGly'.charAt((i + 2 * j) % 4); } }));
          function stone() { return pick(R, 'aacchu'); }
          var castle = [];
          // roofs (cone of tiles with a cap) and flags
          function roof(cx, yb, w, h, kk) {
            var g = [], apex = yb - h, mp = function (u, v) { var uu = 0.22 + 0.78 * u; return [cx + (v - 0.5) * w * uu, apex + h * uu]; };
            g.push(L('M' + cx + ' ' + apex + 'V' + (apex - 26)), Q(kk[0], P([cx, apex - 26, cx + 22, apex - 20, cx, apex - 14])), Q(kk[1], P([cx, apex - 20, cx + 22, apex - 20, cx + 22, apex - 26])));
            g.push(Q(kk[2], P([cx, apex, cx + w * 0.11, apex + h * 0.22, cx - w * 0.11, apex + h * 0.22])));
            return g.concat(scales(mp, 4, 4, function (c, r) { return (c + r) % 2 ? kk[2] : kk[3]; }, { flat: true }));
          }
          [[99, 70, 58], [301, 70, 58]].forEach(function (t) {
            castle = castle.concat(bricks(rectMap(t[0] - t[2] / 2, 126, t[2], 204), 3, 16, stone));
          });
          castle = castle.concat(bricks(rectMap(176, 112, 48, 70), 2, 6, stone));
          castle = castle.concat(bricks(rectMap(128, 182, 144, 148), 6, 12, stone));
          for (i = 0; i < 6; i++) castle.push(Q('a', rc(130 + i * 24, 168, 16, 16, 1)));
          castle = castle.concat(roof(99, 128, 76, 74, ['r', 'y', 'b', 'n']), roof(301, 128, 76, 74, ['r', 'y', 'b', 'n']), roof(200, 114, 62, 58, ['y', 'r', 'p', 'v']));
          // windows: arch frame and two panes
          function win(x, y, w, h) {
            var top = 'M' + x + ' ' + (y + w / 2) + 'A' + w / 2 + ' ' + w / 2 + ' 0 0 1 ' + (x + w) + ' ' + (y + w / 2);
            return [Q('B', top + 'V' + (y + h) + 'H' + x + 'Z'), Q('s', rc(x + 3, y + w / 2, w / 2 - 4, h - w / 2 - 3)), Q('s', rc(x + w / 2 + 1, y + w / 2, w / 2 - 4, h - w / 2 - 3)),
              Q('l', 'M' + (x + 3) + ' ' + (y + w / 2) + 'A' + (w / 2 - 3) + ' ' + (w / 2 - 3) + ' 0 0 1 ' + (x + w - 3) + ' ' + (y + w / 2) + 'Z')];
          }
          castle = castle.concat(win(88, 160, 22, 38), win(290, 160, 22, 38), win(88, 236, 22, 38), win(290, 236, 22, 38), win(150, 212, 24, 40), win(226, 212, 24, 40), win(190, 128, 20, 34));
          // gate with planks
          var gate = 'M174 330V284A26 26 0 0 1 226 284V330Z';
          castle.push(Q('a', gate));
          var pl = 'M178 330V286A22 22 0 0 1 222 286V330Z';
          castle.push(Q('B', pl));
          for (i = 0; i < 4; i++) castle.push(Q(i % 2 ? 'u' : 'B', rc(180 + i * 10, 290 + (i === 0 || i === 3 ? 8 : 0), 10, 40 - (i === 0 || i === 3 ? 8 : 0))));
          castle.push(Q('y', ci(214, 312, 3)));
          [[140, 'r'], [248, 'b']].forEach(function (b) { castle.push(Q(b[1], P([b[0], 196, b[0] + 14, 196, b[0] + 14, 230, b[0] + 7, 222, b[0], 230])), Q('y', heart(b[0] + 7, 210, 4.5))); });
          out.push(A('breathe', castle));
          // moat with a bridge, grass with flowers
          out = out.concat(grid(rectMap(0, 330, 400, 22), 10, 1, { key: function (i) { return i % 2 ? 'b' : 't'; } }));
          for (i = 0; i < 5; i++) out.push(Q(i % 2 ? 'u' : 'B', rc(174 + i * 10.4, 330, 10.4, 22)));
          out = out.concat([Q('G', rc(0, 352, 400, 48))], grass(0, 400, 400, 360, 28, ['G', 'g'], 17));
          [[30, 378, 'k'], [96, 388, 'y'], [150, 376, 'v'], [262, 386, 'r'], [340, 376, 'o']].forEach(function (b) { out.push(A('sway', bloom(b[0], b[1], 11, 5, b[2], 'y'))); });
          return out;
        } },

        // ===== Motyl witraż =====
        { id: 'switr', name: 'Motyl witraż', drop: [66, 67, 68, 76, 82, 83, 102, 164], build: function () {
          var cx = 200, cy = 205, ex = 166, ey = 150, out = [], R = rng(81);
          function rE(a) { return 1 / Math.sqrt(Math.cos(a) * Math.cos(a) / (ex * ex) + Math.sin(a) * Math.sin(a) / (ey * ey)); }
          function rS(a) { var c = Math.cos(a), s = Math.sin(a), tx = c > 1e-9 ? (400 - cx) / c : c < -1e-9 ? -cx / c : 1e9, ty = s > 1e-9 ? (400 - cy) / s : s < -1e-9 ? -cy / s : 1e9; return Math.min(tx, ty); }
          var mp = function (a, v) { var r0 = rE(a), r1 = rS(a); return polar(cx, cy, lerp(r0, r1, v), a); };
          // angles: the four corners are cell edges, each side cut evenly
          var cs = [Math.atan2(-cy, 400 - cx), Math.atan2(400 - cy, 400 - cx), Math.atan2(400 - cy, -cx) , Math.atan2(-cy, -cx) + TAU], A0 = cs[0], ang = [];
          var seg = [cs[0], cs[1], cs[2], cs[3], cs[0] + TAU], per = [7, 9, 7, 9];
          for (var s = 0; s < 4; s++) for (var i = 0; i < per[s]; i++) ang.push(lerp(seg[s], seg[s + 1], i / per[s]));
          ang.push(A0 + TAU);
          var vs = [0, 0.36, 0.7, 1], V = [];
          for (var j = 0; j < vs.length; j++) { V.push([]); for (i = 0; i < ang.length; i++) { var a = ang[i], v = vs[j]; if (j > 0 && j < vs.length - 1) v += (R() - 0.5) * 0.14; V[j].push([a, v]); } }
          var glass = 'bstvpngk';
          for (j = 0; j < vs.length - 1; j++) for (i = 0; i < ang.length - 1; i++) out.push(Q(glass.charAt((i * 3 + j * 5) % glass.length), mpath(mp, [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]], 2)));
          out.push(Q('l', el(cx, cy, ex, ey)));
          // wings: stained-glass cells in polar grids around the body
          function wing(a0, a1, rmin, rmax, nu, nv, keys, seed) {
            var span = a1 - a0, rf = function (a) { var t = (a - a0) / span; return rmin + (rmax - rmin) * Math.pow(Math.sin(Math.PI * t), 0.55); };
            return grid(polarMap(cx, cy - 6, a0, a1, 10, rf), nu, nv, { jit: 0.55, seed: seed, n: 2, key: function (ii, jj) { return keys.charAt((ii + jj * 2) % keys.length); } });
          }
          var wg = [];
          wg = wg.concat(wing(Math.PI * 1.03, Math.PI * 1.47, 34, 152, 6, 4, 'okyrm', 3), wing(-Math.PI * 0.47, -Math.PI * 0.03, 34, 152, 6, 4, 'okyrm', 4));
          wg = wg.concat(wing(Math.PI * 0.55, Math.PI * 0.95, 30, 112, 5, 3, 'vpbs', 5), wing(Math.PI * 0.05, Math.PI * 0.45, 30, 112, 5, 3, 'vpbs', 6));
          [[118, 120, 16], [282, 120, 16], [148, 70, 9], [252, 70, 9], [146, 270, 12], [254, 270, 12]].forEach(function (e, k) { wg.push(Q('y', ci(e[0], e[1], e[2])), Q(k < 4 ? 'n' : 'p', ci(e[0], e[1], f(e[2] * 0.5)))); });
          // body: head, chest and a striped tail
          var bd = egg(cx, 164, 292, function (u) { return 10 * Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * u)), 0.5); });
          for (i = 0; i < 6; i++) wg.push(Q(i % 2 ? 'x' : 'a', cell(bd, i / 6, (i + 1) / 6, 0, 1, 1, 1)));
          wg.push(Q('a', ci(cx, 158, 13)), Q('x', ci(cx, 140, 10)), W(ci(cx - 4, 137, 2.4)), W(ci(cx + 4, 137, 2.4)));
          wg.push(L('M196 132Q186 100 168 88M204 132Q214 100 232 88'), Q('y', ci(168, 88, 5)), Q('y', ci(232, 88, 5)));
          out.push(A('fly', wg));
          out = out.concat(frame(12, 10, ['n', 'b', 'y', 'p']));
          return out;
        } },

        // ===== Kotek w łatki =====
        { id: 'skot', name: 'Kotek w łatki', drop: [1, 3, 4, 8, 9, 15, 16, 24, 25, 42, 47, 52, 56, 97, 98, 99, 149, 169, 187], build: function () {
          var out = [Q('c', rc(0, 0, 400, 400))], R = rng(91);
          var cat = [{ e: [200, 268, 82, 80] }, { c: [200, 160, 54] }, { p: [0, 300, 400, 300, 400, 400, 0, 400] }];
          var wall = function (u, v) { return [200 + (u - v) * 400, -200 + (u + v) * 400]; };
          var n = 11, cells = [], dots = [];
          for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
            var u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n, c0 = wall((u0 + u1) / 2, (v0 + v1) / 2);
            if (Math.abs(c0[0] - 200) > 236 || c0[1] < -36 || c0[1] > 336) continue;
            if (cellHidden(wall, u0, u1, v0, v1, cat.concat([{ p: [-400, -400, 800, -400, 800, -0.5, -400, -0.5] }, { p: [-400, -400, -0.5, -400, -0.5, 800, -400, 800] }, { p: [400.5, -400, 800, -400, 800, 800, 400.5, 800] }]), 1)) continue;
            cells.push(Q((i + j) % 2 ? 'k' : 'c', mpath(wall, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1)));
            var d = wall(u0, v0);
            if (d[0] > 8 && d[0] < 392 && d[1] > 8 && d[1] < 292 && !hiddenAt(d[0], d[1], cat) && !hiddenAt(d[0] + 8, d[1], cat) && !hiddenAt(d[0] - 8, d[1], cat)) dots.push(Q('y', ci(f(d[0]), f(d[1]), 6)));
          }
          out = out.concat(cells, A('twinkle', dots));
          out.push(Q('B', rc(0, 300, 400, 100)));
          out = out.concat(grid(quadMap([24, 312], [376, 312], [398, 392], [2, 392]), 10, 3, { key: function (i, jj) { return (i + jj) % 2 ? 'b' : (jj === 1 ? 'y' : 's'); } }));
          // yarn ball
          var yarn = [L('M106 356Q140 380 172 360')];
          yarn = yarn.concat(grid(polarMap(84, 350, -Math.PI / 2, Math.PI * 1.5, 0.01, 30), 5, 2, { n: 3, key: function (i, jj) { return (i + jj) % 2 ? 'v' : 'p'; } }));
          out.push(A('hop', yarn));
          // the cat: tail, body patches, legs, collar, ears, head patches, face
          var c = [];
          var tail = tube(bez([262, 336], [330, 340], [344, 290], [318, 236]), function (t) { return 13 - 5 * t; });
          c = c.concat(grid(tail, 8, 2, { n: 1, key: function (i, jj) { return (i + jj) % 2 ? 'o' : 'h'; } }));
          var body = egg(200, 206, 348, function (u) { return 38 + 50 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.05)); });
          c.push(Q('o', cell(body, 0, 1, 0, 1, 4, 4)));
          c = c.concat(grid(body, 5, 5, { jit: 0.6, seed: 93, n: 1, key: function () { return pick(R, 'oohwwuc'); } }));
          [172, 228].forEach(function (x) {
            for (var k = 0; k < 3; k++) c.push(Q(k % 2 ? 'w' : 'h', rc(x - 11, 288 + k * 18, 22, 18)));
            c.push(Q('w', el(x, 348, 15, 9)), L('M' + (x - 5) + ' 342v8M' + (x + 5) + ' 342v8'));
          });
          c.push(Q('o', P([150, 130, 156, 82, 188, 116])), Q('o', P([250, 130, 244, 82, 212, 116])), Q('k', P([158, 122, 160, 94, 180, 116])), Q('k', P([242, 122, 240, 94, 220, 116])));
          c.push(Q('o', ci(200, 160, 54)));
          c = c.concat(grid(polarMap(200, 160, -Math.PI / 2, Math.PI * 1.5, 22, 54), 8, 2, { jit: 0.5, seed: 95, n: 2, key: function () { return pick(R, 'oohwc'); } }));
          c.push(Q('w', ci(200, 160, 22)));
          var col = tube(function (t) { return [lerp(158, 242, t), 210 + 10 * Math.sin(Math.PI * t)]; }, 6);
          c = c.concat(grid(col, 8, 1, { n: 1, key: function (i) { return i % 2 ? 'r' : 'k'; } }));
          c.push(Q('y', ci(200, 228, 8)), L('M195 229H205'));
          c.push(Q('g', ell(178, 152, 12, 8, 0)), Q('g', ell(222, 152, 12, 8, 0)), K(el(178, 152, 3.4, 7)), K(el(222, 152, 3.4, 7)), W(ci(175, 149, 2.2)), W(ci(219, 149, 2.2)));
          c.push(Q('w', el(190, 182, 11, 8)), Q('w', el(210, 182, 11, 8)), Q('k', P([192, 170, 208, 170, 200, 178])));
          c.push(L('M200 178V186M178 180L144 174M178 186L146 190M222 180L256 174M222 186L254 190'));
          out.push(A('wiggle', c));
          return out.concat(frame(12, 10, ['p', 'v', 'y', 'k']));
        } },

        // ===== Słonecznik w wazonie =====
        { id: 'sslo', name: 'Słonecznik w wazonie', drop: [0], build: function () {
          var out = [Q('c', rc(0, 0, 400, 400))];
          var cover = [{ c: [200, 112, 80] }, { c: [98, 194, 44] }, { c: [304, 188, 42] }, { e: [200, 272, 66, 56] }, { p: [0, 318, 400, 318, 400, 400, 0, 400] }];
          for (var s = 0; s < 10; s++) for (var t = 0; t < 4; t++) {
            var mp = rectMap(s * 40, t * 80, 40, 80);
            if (cellHidden(mp, 0, 1, 0, 1, cover, 2)) continue;
            out.push(Q(s % 2 ? 'h' : (t % 2 ? 'c' : 'l'), cell(mp, 0, 1, 0, 1)));
          }
          // table cloth
          out = out.concat(grid(quadMap([-24, 316], [424, 316], [404, 402], [-4, 402]), 12, 3, { key: function (i, j) { return (i + j) % 2 ? 'r' : 'w'; } }));
          // stems and leaves
          var fl = [];
          fl.push(Q('G', P([196, 226, 204, 226, 204, 150, 196, 150])), Q('G', P([186, 228, 192, 228, 112, 196, 106, 200])), Q('G', P([208, 228, 214, 228, 296, 190, 290, 186])));
          fl.push(Q('d', P([180, 228, 186, 228, 66, 100, 60, 104])), Q('d', P([214, 228, 220, 228, 340, 94, 334, 90])));
          [[150, 210, 120, 170], [250, 206, 282, 168], [176, 196, 140, 150], [224, 196, 262, 152]].forEach(function (l, i) { fl = fl.concat(leaf2(l[0], l[1], l[2], l[3], 11, i % 2 ? 'g' : 'G', 'd')); });
          // tulips
          [[62, 100, 'r'], [338, 92, 'k']].forEach(function (tl) {
            var x = tl[0], y = tl[1];
            fl.push(Q(tl[2], 'M' + (x - 14) + ' ' + y + 'Q' + (x - 16) + ' ' + (y - 26) + ' ' + (x - 6) + ' ' + (y - 30) + 'L' + x + ' ' + (y - 16) + 'L' + (x + 6) + ' ' + (y - 30) + 'Q' + (x + 16) + ' ' + (y - 26) + ' ' + (x + 14) + ' ' + y + 'Q' + x + ' ' + (y + 10) + ' ' + (x - 14) + ' ' + y + 'Z'));
            fl.push(Q(tl[2] === 'r' ? 'o' : 'm', 'M' + (x - 7) + ' ' + (y + 2) + 'Q' + (x - 8) + ' ' + (y - 22) + ' ' + x + ' ' + (y - 26) + 'Q' + (x + 8) + ' ' + (y - 22) + ' ' + (x + 7) + ' ' + (y + 2) + 'Q' + x + ' ' + (y + 6) + ' ' + (x - 7) + ' ' + (y + 2) + 'Z'));
          });
          // daisies
          [[98, 194, 40], [304, 188, 38]].forEach(function (d) {
            for (var i = 0; i < 14; i++) fl.push(Q(i % 2 ? 'w' : 'v', petal(d[0], d[1], d[2] * 0.3, d[2], i * TAU / 14, d[2] * 0.12)));
            for (i = 0; i < 8; i++) fl.push(Q(i % 2 ? 'y' : 'o', ringSeg(d[0], d[1], d[2] * 0.33, d[2] * 0.17, i * TAU / 8, (i + 1) * TAU / 8)));
            fl.push(Q('o', ci(d[0], d[1], f(d[2] * 0.17))));
          });
          out.push(A('sway', fl));
          // the sunflower: two layers of petals, seeds in spiral rings
          var sf = [], C = [200, 112];
          for (var i = 0; i < 21; i++) sf.push(Q('o', petal(C[0], C[1], 34, 78, i * TAU / 21, 9)));
          for (i = 0; i < 21; i++) sf.push(Q('y', petal(C[0], C[1], 34, 68, (i + 0.5) * TAU / 21, 8.5)));
          var rings = [[9, 17, 8], [17, 25, 13], [25, 32, 21], [32, 39, 26]];
          sf.push(Q('B', ci(C[0], C[1], 9)));
          rings.forEach(function (rg, k) {
            var tw = function (a, r) { return polar(C[0], C[1], r, a + (r - 9) * 0.03); };
            for (var q = 0; q < rg[2]; q++) { var a0 = q * TAU / rg[2] + k * 0.4; sf.push(Q((q + k) % 2 ? 'B' : 'u', mpath(tw, [[a0, rg[0]], [a0 + TAU / rg[2], rg[0]], [a0 + TAU / rg[2], rg[1]], [a0, rg[1]]], 2))); }
          });
          out.push(A('spin', sf));
          // vase: rim and mosaic
          var vase = egg(200, 224, 324, function (u) { return 30 + 34 * Math.sin(Math.PI * Math.pow(u, 0.8) * 0.9); });
          out = out.concat(grid(vase, 6, 6, { jit: 0.55, seed: 97, n: 2, key: function (i, j) { return 'btsnw'.charAt((i + j * 2) % 5); } }));
          out.push(Q('n', el(200, 224, 32, 7)));
          // a bee
          out.push(A('fly', Q('w', ell(330, 248, 10, 6, -30)), Q('w', ell(344, 246, 10, 6, 30)), Q('y', el(338, 262, 15, 10)), Q('x', rc(333, 253, 5, 18)), Q('x', rc(343, 254, 4, 16)), Q('x', ci(322, 262, 7))));
          return out;
        } },

        // ===== Żółw morski =====
        { id: 'szol', name: 'Żółw morski', drop: [14, 15, 115, 118, 121, 124], build: function () {
          var out = sky(0, 0, 400, 344, 6, 5, ['s', 'st', 't', 'tb', 'b'], 101, 8);
          out.push(Q('w', P([300, 0, 340, 0, 260, 344, 214, 344])));
          var sand = bandMap(function (u) { return [-10 + 420 * u, 344 + 7 * Math.sin(u * 8 + 1)]; }, function (u) { return [-10 + 420 * u, 402]; });
          out = out.concat(grid(sand, 10, 2, { jit: 0.6, seed: 103, n: 2, key: function (i, j) { return 'chul'.charAt((i + j * 3) % 4); } }));
          // corals and an anemone
          [[50, 380, 'k'], [362, 384, 'o']].forEach(function (c0, ci0) {
            var g = [];
            [[0, -70, -24], [-22, -48, -40], [20, -52, 22], [-8, -36, -10], [12, -30, 30]].forEach(function (b, bi) {
              g = g.concat(grid(tube(bez([c0[0], c0[1]], [c0[0] + b[2] * 0.3, c0[1] + b[1] * 0.4], [c0[0] + b[0] + b[2] * 0.6, c0[1] + b[1] * 0.8], [c0[0] + b[0] + b[2], c0[1] + b[1]]), function (t) { return 7 - 3 * t; }), 2, 1, { n: 2, key: function (i) { return i % 2 ? c0[2] : (ci0 ? 'y' : 'm'); } }));
            });
            out.push(A('sway', g));
          });
          var an = [];
          for (var i = 0; i < 9; i++) { var a = Math.PI * (1.15 + 0.7 * i / 8); an.push(Q(i % 2 ? 'v' : 'p', petal(150, 372, 8, 40, a, 4.5))); }
          an.push(Q('m', el(150, 376, 22, 10)));
          out.push(A('sway', an));
          out.push(A('swim', fishy(70, 70, 15, 'y', 'o', 'n', 1)), A('swim', fishy(340, 300, 13, 'o', 'r', 'w', -1)), A('swim', fishy(110, 270, 11, 'k', 'm', 'w', 1)));
          out.push(A('bob', flat([[256, 40, 7], [270, 18, 5], [370, 120, 6], [40, 190, 6], [26, 166, 4]].map(function (b) { return [Q('w', ci(b[0], b[1], b[2])), W(ci(b[0] - b[2] * 0.35, b[1] - b[2] * 0.35, b[2] * 0.3))]; }))));
          // the turtle (swims right): flippers behind, shell (rim, plates with insets), head
          var tt = [], SX = 180, SY = 196;
          function flip(a, b, c, d, w, nu) {
            var m = tube(bez(a, b, c, d), function (t) { return w * Math.sin(Math.PI * (0.12 + 0.8 * t)); });
            return grid(m, nu, 2, { n: 1, key: function (i, j) { return (i + j) % 2 ? 'g' : 'G'; } });
          }
          tt = tt.concat(flip([238, 150], [272, 112], [300, 92], [334, 76], 22, 5), flip([238, 244], [272, 282], [300, 302], [334, 318], 22, 5));
          tt = tt.concat(flip([112, 164], [96, 150], [84, 140], [70, 132], 12, 3), flip([112, 230], [96, 244], [84, 254], [70, 262], 12, 3));
          tt.push(Q('G', P([86, 196, 64, 188, 64, 206])));
          tt.push(Q('g', el(286, 196, 26, 18)));
          tt = tt.concat(grid(egg(318, 176, 216, function (u) { return 24 * Math.sqrt(Math.sin(Math.PI * (0.05 + 0.9 * u))); }), 3, 3, { jit: 0.4, seed: 7, key: function (i, j) { return (i + j) % 2 ? 'g' : 'G'; } }));
          tt.push(Q('w', ci(326, 188, 5)), K(ci(327.5, 188, 2.8)), L('M328 204Q336 206 342 200'));
          var rim = function (a, v) { return [SX + Math.cos(a) * 104 * lerp(0.86, 1, v), SY + Math.sin(a) * 76 * lerp(0.86, 1, v)]; };
          for (i = 0; i < 26; i++) tt.push(Q(i % 2 ? 'B' : 'u', mpath(rim, [[i * TAU / 26, 0], [(i + 1) * TAU / 26, 0], [(i + 1) * TAU / 26, 1], [i * TAU / 26, 1]], 2)));
          var shell = function (a, v) { return [SX + Math.cos(a) * 104 * 0.86 * v, SY + Math.sin(a) * 76 * 0.86 * v]; }, R2 = rng(107);
          var plates = [];
          tt.push(Q('h', el(SX, SY, f(104 * 0.86), f(76 * 0.86))));
          plates.push([[0, 0], [TAU / 6, 0.36], [2 * TAU / 6, 0.36], [3 * TAU / 6, 0.36], [4 * TAU / 6, 0.36], [5 * TAU / 6, 0.36]]);
          [[6, 0.36, 0.7, 0], [10, 0.7, 1, 0.3]].forEach(function (rg) {
            for (var q = 0; q < rg[0]; q++) { var a0 = q * TAU / rg[0] + rg[3], a1 = a0 + TAU / rg[0]; plates.push([[a0, rg[1]], [a1, rg[1]], [a1, rg[2]], [a0, rg[2]]]); }
          });
          plates.forEach(function (pp, k) {
            if (k === 0) {
              var hex = [0, 1, 2, 3, 4, 5].map(function (q) { return shell(q * TAU / 6, 0.36); });
              tt.push(Q('u', poly(hex)), Q('c', poly(hex.map(function (p) { return [lerp(SX, p[0], 0.55), lerp(SY, p[1], 0.55)]; }))));
              return;
            }
            tt.push(Q(k % 2 ? 'u' : 'B', mpath(shell, pp, 2)));
            var cxp = 0, cyp = 0, pts = [];
            pp.forEach(function (q) { var p = shell(q[0], q[1]); cxp += p[0] / 4; cyp += p[1] / 4; });
            var ins = pp.map(function (q) { var p = shell(q[0], q[1]); return [lerp(cxp, p[0], 0.55), lerp(cyp, p[1], 0.55)]; });
            tt.push(Q(k % 3 ? 'c' : 'h', poly(ins)));
          });
          out.push(A('swim', tt));
          return out;
        } },

        // ===== Kolorowe miasteczko =====
        { id: 'smia', name: 'Kolorowe miasteczko', drop: [13, 15, 16, 326, 340], build: function () {
          var out = sky(0, 0, 400, 230, 6, 3, ['s', 'sw', 'w'], 111, 6);
          out.push(A('drift', puffs(30, 56, 70, ['w', 'c', 'w'], 4)), A('drift', puffs(270, 40, 80, ['w', 's', 'w'], 4)));
          out.push(A('fly', L('M150 40q7-7 14 0q7-7 14 0M210 70q5-5 10 0q5-5 10 0')));
          var tops = [124, 92, 112, 84, 118], fac = ['r', 'y', 'b', 'g', 'k'], roofK = [['B', 'u'], ['r', 'o'], ['n', 'b'], ['B', 'r'], ['p', 'v']];
          tops.forEach(function (top, h) {
            var x = 10 + h * 76, w = 76, gy = top + 34, g = [];
            g.push(Q(fac[h], P([x, 324, x, gy, x + w / 2, top, x + w, gy, x + w, 324])));
            // roof tiles on the gable
            var rm = function (u, v) { var uu = 0.25 + 0.75 * u; return [x + w / 2 + (v - 0.5) * (w + 8) * uu, top - 8 + (gy - top + 12) * uu]; };
            g.push(Q(roofK[h][0], P([x + w / 2, top - 8, x + w / 2 + (w + 8) * 0.125, top - 8 + (gy - top + 12) * 0.25, x + w / 2 - (w + 8) * 0.125, top - 8 + (gy - top + 12) * 0.25])));
            g = g.concat(scales(rm, 3, 4, function (c, r) { return (c + r) % 2 ? roofK[h][0] : roofK[h][1]; }, { flat: true }));
            // round window in the gable
            for (var q = 0; q < 4; q++) g.push(Q(q % 2 ? 's' : 'w', ringSeg(x + w / 2, gy + 12, 9, 0, q * Math.PI / 2, (q + 1) * Math.PI / 2)));
            g.push(Q('c', annulus(x + w / 2, gy + 12, 12, 9), 'e'));
            // floors: cornice bands, windows with four panes, flower boxes
            var fl = Math.floor((324 - gy - 30) / 54);
            for (var k = 0; k < fl; k++) {
              var y = gy + 32 + k * 54;
              g.push(Q('w', rc(x + 2, y - 6, w - 4, 5)));
              [x + 12, x + w - 32].forEach(function (wx, wi) {
                if (k === fl - 1 && wi === 0) return;
                g.push(Q('w', rc(wx - 3, y, 26, 34, 2)));
                for (var pz = 0; pz < 4; pz++) g.push(Q(pz % 3 ? 's' : 'b', rc(wx + (pz % 2) * 10.5, y + 3 + Math.floor(pz / 2) * 14.5, 9.5, 13.5)));
                if (k === 1) { g.push(Q('B', rc(wx - 4, y + 34, 28, 7, 2))); [0, 1, 2].forEach(function (fi) { g.push(Q(['r', 'y', 'k'][(fi + h) % 3], ci(wx + 3 + fi * 9, y + 31, 4.2))); }); }
              });
            }
            // door
            var dx = x + 10, dy = 324 - 46;
            g.push(Q('B', 'M' + dx + ' 324V' + (dy + 10) + 'A12 12 0 0 1 ' + (dx + 24) + ' ' + (dy + 10) + 'V324Z'), Q('u', rc(dx + 3, dy + 12, 8, 30)), Q('u', rc(dx + 13, dy + 12, 8, 30)), Q('y', ci(dx + 19, dy + 28, 2.2)));
            out = out.concat(g);
          });
          // street: cobbles, a lamp post
          out = out.concat(bricks(quadMap([0, 324], [400, 324], [420, 402], [-20, 402]), 14, 4, function (i, j) { return 'acuh'.charAt((i * 3 + j) % 4); }));
          out.push(Q('x', rc(386, 236, 6, 90)), Q('x', rc(380, 226, 18, 12, 2)), Q('y', P([382, 226, 396, 226, 400, 206, 378, 206])), Q('x', P([376, 206, 402, 206, 389, 196])));
          return out;
        } }
      ];
    }
  };
})();
