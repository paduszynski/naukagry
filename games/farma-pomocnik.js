/*
 * Farma: Pomocnik (the child's own Zwierzątko pet helps on the farm) for the Farma game (games/ogrodek.js).
 * Loaded after farma-pory.js and before ogrodek.js. NG.farma.pomocnik = pure logic (no DOM: the Node economy test uses
 * it), Burek's drawing (the farm dog, drawn in Zwierzątko's style because Zwierzątko has no dog) and helper(env, o),
 * the helper that walks in the scene on screen, does its job, takes a treat and has its card (Pomocnik).
 * The child picks one of their pets (NG.petArt.pets(), drawn by NG.petArt exactly as at home, with its stage and
 * clothes); without pets Pies Burek helps. Every species has one small job (SKILLS, SP_SKILL), a few times a day
 * (cap), only in its scene and only while the child watches it; nothing a helper does is worth a star:
 *   jeż: snails off the beds (+1 compost) · wiewiórka: hazelnuts from the tree into its basket · chomik: a free grain
 *   for the hens · borsuk: a mushroom under a tree · kot: chases a mouse from the sack (it drops a free grain) ·
 *   lis: guards the coop (a hen lays up to an hour sooner) · królik, świnka morska: try the lettuce and show what is
 *   ripe · fenek: hears a bird (it brings a free seed) · Burek: herds the hens to the nests (an egg due soon comes now).
 * Water from learning: the helper drinks from the farm's water. Without a learning set (or a watered farm) today it
 * naps by its empty bowl and does nothing. The hens are not changed (their eggs would need a new offline rule).
 * Poczęstunek: a treat from the pantry (free pieces first) goes through NG.petArt.feed (fullness in Zwierzątko's save,
 * within its caps), TREAT_DAY a day; it is not a love source (feed(id, q, { src: 'farm' }) leaves no restaurant mark).
 * Save: st.farm.pom = { id, d, n: { skill: uses today }, tr, seen } (id: a pet's id, 'burek' or '' = automatic).
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};
  var INK = '#1d2f6f', FONT = '"Patrick Hand","Comic Sans MS",cursive', TAU = Math.PI * 2;
  var HOUR = 3600e3;
  var TREAT_DAY = 2, FULL = 95, GAP = 22, FIRST = 6;   // treats a day; a full pet (no treat); seconds between jobs; the first job after entering a scene
  var LIS_SKIP = HOUR, BUREK_WIN = 2 * HOUR;
  // how tall a grown helper stands next to a hen (1 = a hen); a baby is smaller by its own drawing
  var TALL = { jez: 0.62, chomik: 0.5, swinka: 0.56, krolik: 0.82, wiew: 0.8, fenek: 0.86, borsuk: 0.64, kotsz: 0.86, kotr: 0.86, kotp: 0.86, lis: 0.95, pies: 1.05 };
  // one job per species: where it works, how many times a day, what the card and the bubble say
  var SKILLS = {
    slimaki: { zone: 'ogrod', cap: 3, n: 'Zbiera ślimaki', info: 'Zbiera ślimaki z grządek: +1 kompost.', act: 1.4 },
    orzechy: { zone: 'sad', cap: 2, n: 'Zbiera orzechy', info: 'Zrywa orzechy z leszczyny do koszyka.', act: 2.6 },
    ziarno: { zone: 'podworko', cap: 3, n: 'Przynosi ziarno', info: 'Przynosi kurom ziarenko do worka.', act: 1.3 },
    grzybki: { zone: 'sad', cap: 2, n: 'Szuka grzybków', info: 'Wykopuje grzybki pod drzewkami.', act: 1.8 },
    myszka: { zone: 'podworko', cap: 2, n: 'Łapie myszkę', info: 'Przegania myszkę od worka. Myszka gubi ziarenko!', act: 1.6 },
    kurnik: { zone: 'podworko', cap: 3, n: 'Pilnuje kurek', info: 'Pilnuje kurek: jajko jest do godziny szybciej.', act: 1.6 },
    salata: { zone: 'ogrod', cap: 3, n: 'Próbuje sałaty', info: 'Próbuje sałaty i pokazuje, co już dojrzało.', act: 1.6 },
    ptaszki: { zone: 'ogrod', cap: 2, n: 'Nasłuchuje ptaszków', info: 'Słyszy ptaszka, a ptaszek przynosi nasionko.', act: 1.8 },
    zagania: { zone: 'podworko', cap: 2, n: 'Zagania kury', info: 'Zagania kury do gniazd: jajko, które ma być niedługo, jest od razu.', act: 2 }
  };
  var SP_SKILL = { jez: 'slimaki', wiew: 'orzechy', chomik: 'ziarno', borsuk: 'grzybki', kotsz: 'myszka', kotr: 'myszka', kotp: 'myszka', lis: 'kurnik', krolik: 'salata', swinka: 'salata', fenek: 'ptaszki', pies: 'zagania' };
  var ZN = { ogrod: 'w ogródku', podworko: 'w kurniku', laka: 'na łące', sad: 'w sadzie', kuchnia: 'w kuchni' };
  var ZTO = { ogrod: 'do ogródka', podworko: 'do kurnika', laka: 'na łąkę', sad: 'do sadu', kuchnia: 'do kuchni' };
  var ZORDER = ['kuchnia', 'ogrod', 'podworko', 'laka', 'sad'];
  var STICKERS = [{ id: 'pomocnik', emoji: '🐾', name: 'Pomocnik na farmie' }, { id: 'poczestunek', emoji: '🍪', name: 'Poczęstunek dla pomocnika' }];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function KU() { return NG.farma && NG.farma.kury; }
  function KS() { return NG.farma && NG.farma.sad; }
  function dstr(ms) { var d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // ---------- pure logic ----------
  function pomInit(st) {
    var F = st.farm; if (!isObj(F)) return null;
    var P = F.pom;
    if (!isObj(P)) P = F.pom = {};
    if (typeof P.id !== 'string') P.id = P.id != null && P.id !== '' ? String(P.id) : '';
    if (typeof P.d !== 'string') P.d = '';
    if (!isObj(P.n)) P.n = {};
    for (var k in P.n) if (!SKILLS[k] || !(P.n[k] > 0)) delete P.n[k]; else P.n[k] = Math.floor(P.n[k]);
    P.tr = Math.max(0, P.tr | 0);
    P.seen = P.seen ? 1 : 0;
    return P;
  }
  // the counters belong to one day
  function dayOf(st, d) { var P = st.farm.pom; if (P.d !== d) { P.d = d; P.n = {}; P.tr = 0; } return P; }
  function used(st, sk, d) { return dayOf(st, d).n[sk] || 0; }
  function left(st, sk, d) { return SKILLS[sk] ? Math.max(0, SKILLS[sk].cap - used(st, sk, d)) : 0; }
  function treatsLeft(st, d) { return Math.max(0, TREAT_DAY - dayOf(st, d).tr); }
  function skillOf(sp) { return SP_SKILL[sp] || 'zagania'; }
  function n2(p) { return p ? (p.b || 0) + (p.f || 0) : 0; }
  function shade(st) { var S = KS(); return S ? st.farm.sad.trees.filter(function (tr) { return tr.m || S.treeProgress(tr, st.wet, Date.now()) >= 0.5; }) : []; }
  // the hen an egg can come sooner for: room in the nest, grain in the trough; the one due soonest (and how soon)
  function henFor(st, now, win) {
    var K = KU(), F = st.farm, best = null, bd = 1e18;
    if (!K || !F.hens.length || n2(F.trough) <= 0) return null;
    F.hens.forEach(function (h, i) {
      if (h.nb + h.nf >= K.NEST_CAP) return;
      var due = h.w ? K.EGG_EVERY : Math.max(0, h.t + K.EGG_EVERY - now);
      if (due <= win && due < bd) { bd = due; best = { hen: h.id, i: i, due: due }; }
    });
    return best;
  }
  // what the job would be done on now (null: nothing to do); o: { ripe: [bed], beds, maxGuests, rnd }
  function target(st, sk, now, o) {
    o = o || {};
    var rnd = o.rnd || Math.random, F = st.farm, S = KS(), K = KU();
    if (sk === 'slimaki') { var sn = (st.guests || []).filter(function (gs) { return gs.k === 'snail'; })[0]; return sn ? { id: sn.id } : null; }
    if (sk === 'salata') { var r = o.ripe || []; return r.length ? { bed: r[Math.floor(rnd() * r.length)] } : null; }
    if (sk === 'ptaszki') {
      if (!(o.beds > 0) || (st.guests || []).length >= (o.maxGuests || 4) || st.guests.some(function (gs) { return gs.k === 'bird'; })) return null;
      return { c: Math.floor(rnd() * o.beds), f: Math.round(rnd() * 100) / 100 };
    }
    if (sk === 'ziarno' || sk === 'myszka') return K && F.grain ? {} : null;
    if (sk === 'kurnik') return henFor(st, now, 1e18);
    if (sk === 'zagania') return henFor(st, now, BUREK_WIN);
    if (sk === 'orzechy') {
      if (!S) return null;
      var tr = F.sad.trees.filter(function (x) { return x.k === 'leszczyna' && x.m && x.n > 0 && x.b < S.BASKET_CAP; })[0];
      return tr ? { tree: tr.id, s: tr.s } : null;
    }
    if (sk === 'grzybki') {
      if (!S || F.sad.mush.length >= S.MUSH_CAP) return null;
      var sh = shade(st); if (!sh.length) return null;
      var t2 = sh[Math.floor(rnd() * sh.length)];
      return { s: t2.s, x: Math.round(rnd() * 100) / 100 };
    }
    return null;
  }
  function pickMush(rnd) { var M = KS().MUSH, tot = 0, i; M.forEach(function (m) { tot += m.w; }); var r = rnd() * tot; for (i = 0; i < M.length; i++) { r -= M[i].w; if (r <= 0) return M[i].k; } return M[0].k; }
  // does the job (the target is checked again: things may have changed on the way); returns what happened or null.
  // Nothing here pays stars or makes a bought (star-valued) piece: compost, free grain (.f), free fruit, mushrooms,
  // a guest bird, sooner eggs from the grain already in the trough.
  function apply(st, sk, tg, d, now, o) {
    o = o || {};
    if (!SKILLS[sk] || !left(st, sk, d) || !tg) return null;
    var rnd = o.rnd || Math.random, F = st.farm, S = KS(), K = KU(), res = null;
    if (sk === 'slimaki') {
      var gs = (st.guests || []).filter(function (x) { return x.id === tg.id && x.k === 'snail'; })[0];
      if (gs) { st.guests = st.guests.filter(function (x) { return x !== gs; }); st.compost = (st.compost || 0) + 1; res = { compost: 1 }; }
    } else if (sk === 'salata') {
      if (tg.bed != null && (o.ripe || []).indexOf(tg.bed) >= 0) res = { bed: tg.bed };
    } else if (sk === 'ptaszki') {
      if (o.beds > 0 && st.guests.length < (o.maxGuests || 4) && !st.guests.some(function (x) { return x.k === 'bird'; })) {
        var b = { id: st.nextId++, k: 'bird', c: clamp(tg.c | 0, 0, o.beds - 1), f: tg.f };
        st.guests.push(b); res = { bird: b.id };
      }
    } else if (sk === 'ziarno' || sk === 'myszka') {
      if (K && F.grain) { F.grain.f = (F.grain.f || 0) + 1; res = { grain: 1 }; }
    } else if (sk === 'kurnik' || sk === 'zagania') {
      var hf = henFor(st, now, sk === 'zagania' ? BUREK_WIN : 1e18), h = null;
      if (hf) F.hens.forEach(function (x) { if (x.id === hf.hen) h = x; });
      if (h) {
        var skip = sk === 'zagania' ? hf.due : Math.min(hf.due, LIS_SKIP);
        if (h.w) { h.w = 0; h.t = now - K.EGG_EVERY + (hf.due - skip); }
        else h.t = Math.max(h.t - skip, now - K.EGG_EVERY);
        var before = h.nb + h.nf;
        K.henTick(st, now);
        res = { hen: h.id, i: hf.i, egg: h.nb + h.nf > before ? 1 : 0 };
      }
    } else if (sk === 'orzechy') {
      var tr = S && F.sad.trees.filter(function (x) { return x.id === tg.tree && x.m && x.n > 0; })[0];
      if (tr) {
        var nb = Math.min(tr.n, S.BASKET_CAP - tr.b);
        if (nb > 0) { tr.b += nb; tr.n -= nb; if (!tr.n) tr.ft = now; res = { nuts: nb, tree: tr.id }; }
      }
    } else if (sk === 'grzybki') {
      if (S && F.sad.mush.length < S.MUSH_CAP && shade(st).some(function (x) { return x.s === tg.s; })) {
        var m = { id: F.sad.nextId++, s: tg.s, x: clamp(+tg.x || 0, 0, 1), sp: pickMush(rnd) };
        F.sad.mush.push(m); res = { mush: m.id, sp: m.sp };
      }
    }
    if (res) { var P = dayOf(st, d); P.n[sk] = (P.n[sk] || 0) + 1; }
    return res;
  }
  // a treat from the pantry: one piece, free ones first (like Zwierzątko); true when there was one
  function treatTake(st, k, d) {
    var p = st.pantry[k];
    if (!treatsLeft(st, d) || !p || !(n2(p) > 0)) return false;
    if (p.f > 0) p.f--; else p.b--;
    if (!(n2(p) > 0)) delete st.pantry[k];
    dayOf(st, d).tr++;
    return true;
  }

  // ---------- drawing helpers (pet units, Zwierzątko's look) ----------
  var shades = {};
  function shadeC(hex, f) {
    var key = hex + f; if (shades[key]) return shades[key];
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)); }
    return (shades[key] = 'rgb(' + c(r) + ',' + c(gg) + ',' + c(b) + ')');
  }
  function outline(g, w) { g.lineWidth = w || 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function petLeg(g, x0, y0, x1, y1, w, col) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    function limb() { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 - w * 0.4, (y0 + y1) / 2, x1, y1); }
    function paw() { g.beginPath(); g.ellipse(x1 + w * 0.42, y1 + w * 0.02, w * 0.86, w * 0.52, 0, 0, TAU); }
    limb(); g.lineWidth = w + 3.6; g.strokeStyle = INK; g.stroke();
    paw(); g.lineWidth = 3.6; g.stroke();
    limb(); g.lineWidth = w; g.strokeStyle = col; g.stroke();
    paw(); g.fillStyle = col; g.fill();
  }
  function petEye(g, x, y, r, mode, blink) {
    var lw = Math.max(1.3, r * 0.68);
    g.beginPath();
    if (mode === 'happy') { g.moveTo(x - r * 0.95, y + r * 0.35); g.quadraticCurveTo(x, y - r * 1.25, x + r * 0.95, y + r * 0.35); outline(g, lw); return; }
    if (mode === 'closed' || blink) { g.moveTo(x - r * 0.95, y); g.quadraticCurveTo(x, y + r * 0.7, x + r * 0.95, y); outline(g, lw); return; }
    g.arc(x, y, r, 0, TAU); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(x + r * 0.3, y - r * 0.35, r * 0.36, 0, TAU); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(x - r * 0.32, y + r * 0.35, r * 0.15, 0, TAU); g.fill();
  }
  function petMouth(g, x, y, mouth) {
    g.beginPath();
    if (mouth === 'open') {
      g.ellipse(x, y + 0.6, 2.8, 2.6, 0, 0, TAU); g.fillStyle = '#b8352a'; g.fill(); outline(g, 1.3);
      g.beginPath(); g.ellipse(x + 0.3, y + 2, 1.6, 1.1, 0, 0, TAU); g.fillStyle = '#ff8ca0'; g.fill();
    } else if (mouth === 'chew') { g.moveTo(x - 2.2, y); g.lineTo(x + 2.2, y); outline(g, 1.4); }
    else { g.moveTo(x - 2.6, y - 0.4); g.quadraticCurveTo(x, y + 1.8, x + 2.6, y - 0.4); outline(g, 1.4); }
  }

  // ---------- Burek, the farm dog ----------
  // side view facing right, feet at (0,0), ~62 units tall; one thick ink silhouette (body + neck + head + muzzle) under
  // the fills, legs = ink stroke under a colour stroke with a round paw (far legs darker), the pets' eye, blush, smile,
  // a floppy ear, a curled wagging tail and a red collar. st: { t, legs, eye, mouth, wag, headRot, pose: 'sleep' }
  var DOG = { col: '#cf9152', dark: '#8f5a2c', low: '#fff4e2', ear: '#7a4626', collar: '#e2533f' };
  var DOG_GEO = { x0: -46, x1: 46, top: -64, hx: 19, hy: -46, hr: 12.8, mouth: { x: 34, y: -38 } };
  function drawDog(g, st) {
    var t = st.t || 0, sleep = st.pose === 'sleep', sw = sleep ? 0 : Math.sin(st.legs || 0) * 3.4, lw = 6.4, far = shadeC(DOG.col, 0.8), fo = 5;
    var cx = -6, cy = sleep ? -13 : -28, rx = 25, ry = sleep ? 12 : 13.5;
    var hx = sleep ? 20 : 19, hy = sleep ? -17 : -46, hr = 12.8, hrot = (st.headRot || 0) + (sleep ? 0.15 : 0);
    var nx = cx + rx * 0.62, ny = cy - ry * 0.45, blink = !sleep && (t % 3.6) > 3.45;
    if (!sleep) { petLeg(g, cx - 15 + fo, cy + 6, cx - 15 + fo + sw, -3.2, lw, far); petLeg(g, cx + 14 + fo, cy + 6, cx + 14 + fo - sw, -3.2, lw, far); }
    // the tail: up and curled, wagging from its base (behind the body)
    var wag = Math.sin(t * (st.wag ? 15 : 2.4)) * (st.wag ? 0.45 : 0.12);
    g.save(); g.translate(cx - rx + 3, cy - 5); g.rotate(wag - (sleep ? 1.1 : 0));
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-13, -2, -12, -18); g.quadraticCurveTo(-11, -25, -4, -27);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6.8; g.strokeStyle = DOG.col; g.stroke();
    g.beginPath(); g.moveTo(-11.5, -21); g.quadraticCurveTo(-10, -26, -4, -27); g.strokeStyle = DOG.low; g.stroke();
    g.restore();
    if (!sleep) { petLeg(g, cx - 15, cy + 6, cx - 15 - sw, -2.6, lw, DOG.col); petLeg(g, cx + 14, cy + 6, cx + 14 + sw, -2.6, lw, DOG.col); }
    else { g.beginPath(); g.ellipse(cx + rx * 0.75, -3, 8, 3.4, 0, 0, TAU); g.fillStyle = DOG.col; g.fill(); outline(g, 1.8); }
    // one silhouette
    var ndx = hx - nx, ndy = hy - ny, nlen = Math.hypot(ndx, ndy), na = Math.atan2(ndy, ndx);
    function neckP() { g.moveTo(nx + ndx / 2 + Math.cos(na) * (nlen / 2 + 3), ny + ndy / 2 + Math.sin(na) * (nlen / 2 + 3)); g.ellipse(nx + ndx / 2, ny + ndy / 2, nlen / 2 + 3, hr * 0.66, na, 0, TAU); }
    function headP() { g.moveTo(hr, 0); g.arc(0, 0, hr, 0, TAU); g.moveTo(hr * 0.5 + 10.5, 4); g.ellipse(hr * 0.5 + 2.5, 4, 8.5, 6.6, 0, 0, TAU); }
    function HT() { g.translate(hx, hy); g.rotate(hrot); }
    g.beginPath(); g.moveTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); neckP();
    g.save(); HT(); headP(); g.restore();
    g.lineWidth = 4.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); neckP(); g.fillStyle = DOG.col; g.fill();
    // the cream chest and belly, a darker saddle on the back
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); neckP(); g.clip();
    g.beginPath(); g.ellipse(cx + rx * 0.1, cy + ry * 0.95, rx * 0.85, ry * 0.5, 0, 0, TAU); g.fillStyle = DOG.low; g.fill();
    g.beginPath(); g.ellipse(nx + 3, ny + ry * 0.8, rx * 0.3, ry * 0.95, -0.35, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(cx - rx * 0.2, cy - ry * 0.95, rx * 0.62, ry * 0.5, 0.1, 0, TAU); g.fillStyle = DOG.dark; g.fill();
    g.restore();
    // the collar with a little gold tag
    if (!sleep) {
      g.save(); g.translate(nx + ndx * 0.42, ny + ndy * 0.42); g.rotate(na + Math.PI / 2);
      g.beginPath(); g.ellipse(0, 0, hr * 0.72, 2.6, 0, 0, TAU); g.fillStyle = DOG.collar; g.fill(); outline(g, 1.6);
      g.beginPath(); g.arc(hr * 0.15, 4.2, 2.4, 0, TAU); g.fillStyle = '#ffd84a'; g.fill(); outline(g, 1.2);
      g.restore();
    }
    // the head: muzzle, ear, face
    g.save(); HT();
    g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fillStyle = DOG.col; g.fill();
    g.beginPath(); g.ellipse(hr * 0.5 + 2.5, 4, 8.5, 6.6, 0, 0, TAU); g.fillStyle = DOG.low; g.fill();
    g.beginPath(); g.ellipse(2, -4, 5, 4, 0.3, 0, TAU); g.fillStyle = DOG.low; g.fill();   // a light brow patch
    g.beginPath(); g.arc(0.5, 5.5, 2.6, 0, TAU); g.fillStyle = 'rgba(255,120,140,' + (st.eye === 'happy' ? 0.6 : 0.38) + ')'; g.fill();
    petEye(g, 4.2, -3.4, 2.8, sleep ? 'closed' : st.eye, blink);
    g.beginPath(); g.ellipse(hr * 0.5 + 10, 1.4, 2.8, 2.2, 0, 0, TAU); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(hr * 0.5 + 9.2, 0.6, 0.8, 0, TAU); g.fillStyle = '#fff'; g.fill();
    petMouth(g, hr * 0.5 + 6, 7.4, st.mouth);
    // the floppy ear hangs over the side of the head
    g.save(); g.translate(-3.5, -9); g.rotate(0.28 + (sleep ? 0.2 : Math.sin(t * 3) * 0.04));
    g.beginPath(); g.moveTo(-4, 0); g.bezierCurveTo(-8, 5, -8.5, 15, -4.5, 19); g.bezierCurveTo(-1, 22, 4, 19, 4.5, 13); g.bezierCurveTo(5, 7, 4, 2, 2.5, -1); g.closePath();
    g.fillStyle = DOG.ear; g.fill(); outline(g, 2);
    g.restore();
    g.restore();
  }

  // ---------- small pictures for the card ----------
  var picCache = {};
  function canvasOf(size, fn) {
    var d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas');
    c.width = Math.round(size * d); c.height = Math.round(size * d);
    var g = c.getContext('2d'); g.scale(d, d); fn(g, size);
    return c;
  }
  // a helper standing, feet on the bottom edge (face: only the head and shoulders, for the round chip)
  function helperPic(h, size, face) {
    var key = (h.dog ? 'dog' : 'p' + h.id + h.sp + h.stage + JSON.stringify(h.wear || {})) + ':' + size + (face ? 'f' : '');
    if (picCache[key]) return picCache[key];
    var url = canvasOf(size, function (g) {
      var A = NG.petArt, G = h.dog ? DOG_GEO : A.geo(h.pet, 'stand');
      if (face) {
        // the head (and a bit of the shoulders) fills the round chip
        var s0 = size / (G.hr * 3.3);
        g.translate(size * 0.5 - G.hx * s0, size * 0.56 - G.hy * s0); g.scale(s0, s0);
      } else {
        var s = Math.min(size * 0.94 / (G.x1 - G.x0), size * 0.9 / -G.top);
        g.translate(size / 2 - (G.x0 + G.x1) / 2 * s, size - 1); g.scale(s, s);
      }
      if (h.dog) drawDog(g, { eye: 'open', mouth: 'smile' });
      else A.draw(g, h.pet, { eye: 'open', mouth: 'smile', wear: h.pet.wear });
    }).toDataURL();
    return (picCache[key] = url);
  }
  // little job icons (snail, mouse, bird, sparkle) drawn here; the rest come from the farm's pictures
  function drawSnailI(g) {
    g.beginPath(); g.moveTo(-14, 6); g.quadraticCurveTo(-16, -2, -10, -2); g.lineTo(12, -2); g.quadraticCurveTo(16, 6, 10, 7); g.closePath(); g.fillStyle = '#c9e39a'; g.fill(); outline(g, 2);
    g.beginPath(); g.arc(1, -6, 9, 0, TAU); g.fillStyle = '#e8a35a'; g.fill(); outline(g, 2);
    g.beginPath(); g.arc(1, -6, 4.5, 0, TAU); outline(g, 1.6);
    g.beginPath(); g.moveTo(-11, -2); g.lineTo(-14, -11); g.moveTo(-8, -2); g.lineTo(-9, -11); outline(g, 1.6);
  }
  function drawMouse(g, run) {
    var leg = run ? Math.sin(run) * 2.2 : 0;
    g.beginPath(); g.moveTo(-9, -3); g.quadraticCurveTo(-18, -2, -22, -9); outline(g, 1.6);
    [[-4, leg], [4, -leg]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], -2); g.lineTo(l[0] + l[1], 0); outline(g, 1.8); });
    g.beginPath(); g.ellipse(0, -6, 10, 6.5, 0, 0, TAU); g.fillStyle = '#b8bcc8'; g.fill(); outline(g, 2);
    g.beginPath(); g.moveTo(7, -10); g.quadraticCurveTo(14, -8, 15, -5); g.quadraticCurveTo(12, -2, 6, -2); g.fillStyle = '#b8bcc8'; g.fill(); outline(g, 1.8);
    g.beginPath(); g.arc(4, -12, 4, 0, TAU); g.fillStyle = '#f6bcc4'; g.fill(); outline(g, 1.6);
    g.beginPath(); g.arc(10, -7.5, 1.3, 0, TAU); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(15.2, -5.2, 1.4, 0, TAU); g.fillStyle = '#e58a95'; g.fill();
  }
  function drawBirdI(g) {
    g.beginPath(); g.ellipse(0, -8, 10, 8, 0, 0, TAU); g.fillStyle = '#8fc3ff'; g.fill(); outline(g, 2);
    g.beginPath(); g.moveTo(8, -12); g.lineTo(15, -10); g.lineTo(8, -8); g.fillStyle = '#f5b335'; g.fill(); outline(g, 1.4);
    g.beginPath(); g.ellipse(-2, -7, 6, 4, -0.4, 0, TAU); g.fillStyle = '#5f9fe0'; g.fill(); outline(g, 1.6);
    g.beginPath(); g.arc(4.5, -11, 1.4, 0, TAU); g.fillStyle = INK; g.fill();
  }
  function star4(g, x, y, r) {
    g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
    g.fillStyle = '#ffd84a'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke();
  }
  function heartP(g, x, y, r) {
    g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.2, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); g.closePath();
  }
  function iconPic(sk, size, env) {
    var K = KU(), S = KS();
    if (sk === 'orzechy' && S) return S.fruitPic('orzechy', size);
    if ((sk === 'ziarno') && K) return K.grainPic(size);
    if (sk === 'grzybki' && S) return S.mushPic('kurka', size);
    if ((sk === 'kurnik' || sk === 'zagania') && K) return K.eggPic(size);
    if (sk === 'salata' && env && env.pic) return env.pic('salata', size) || '';
    var key = 'i' + sk + size;
    if (picCache[key]) return picCache[key];
    return (picCache[key] = canvasOf(size, function (g, s) {
      g.translate(s / 2, s * 0.72); g.scale(s / 40, s / 40);
      if (sk === 'slimaki') drawSnailI(g); else if (sk === 'myszka') drawMouse(g, 0); else if (sk === 'ptaszki') drawBirdI(g); else star4(g, 0, -8, 12);
    }).toDataURL());
  }
  function bowlPic(size, full) {
    var key = 'bowl' + size + (full ? 1 : 0);
    return picCache[key] || (picCache[key] = canvasOf(size, function (g, s) { g.translate(s / 2, s * 0.78); g.scale(s / 44, s / 44); drawBowl(g, full); }).toDataURL());
  }
  function drawBowl(g, full) {
    g.beginPath(); g.moveTo(-15, -9); g.lineTo(15, -9); g.lineTo(11, 0); g.lineTo(-11, 0); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); outline(g, 2);
    g.beginPath(); g.ellipse(0, -9, 15, 3.6, 0, 0, TAU); g.fillStyle = full ? '#8fc3ff' : '#9a3a2c'; g.fill(); outline(g, 1.8);
    if (full) { g.beginPath(); g.ellipse(-4, -9.6, 4, 1.1, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); }
  }

  var CSS = [
    '.og-pom{position:absolute;left:6px;top:56px;z-index:2;width:48px;height:48px;border:2px solid #1d2f6f;border-radius:50%;background:#fff8ea;padding:0;overflow:hidden;box-shadow:0 2px 0 rgba(29,47,111,.2);cursor:pointer}',
    '.og-pom img{width:100%;height:100%;display:block}',
    '.og-pom:active{transform:translateY(2px)}',
    '.og-pom .zz{position:absolute;right:2px;top:0;font-size:.95rem;color:#3f86d8;line-height:1}',
    '.og-pomc{display:flex;gap:12px;align-items:center;background:#fff;border:2px solid #d4def0;border-radius:16px;padding:8px 10px;margin:6px 0}',
    '.og-pomc>img{width:96px;height:96px;flex:none}',
    '.og-pomc .tx{flex:1;min-width:0;line-height:1.15}',
    '.og-pomc .tx b{font-weight:400;font-size:1.45rem;display:block}',
    '.og-pomc .sk{display:flex;align-items:center;gap:6px;font-size:1.1rem;margin-top:2px}',
    '.og-pomc .sk img{width:32px;height:32px;flex:none}',
    '.og-pomc .dz{display:flex;gap:4px;align-items:center;margin-top:4px;color:#5a6690;font-size:1rem}',
    '.og-pomc .dz i{width:14px;height:14px;border-radius:50%;border:2px solid #1d2f6f;background:#fff;display:inline-block}',
    '.og-pomc .dz i.on{background:#8fd06b}',
    '.og-pomw{display:flex;align-items:center;gap:6px;color:#5a6690;font-size:1.05rem;margin:4px 4px}',
    '.og-pomw img{width:34px;height:34px;flex:none}',
    '.og-row.on{border-color:#7a4fc4;background:#f6f0ff}',
    '@media (min-width:900px){.og-sh-b>.og-pomc{grid-column:1/-1}}'
  ].join('');

  // ---------- the helper on screen ----------
  // env: the farm's toolbox (games/ogrodek.js); o: { wrap, zone(), scene(), cells(), ripe(), water(), guestPos(gs),
  //   maxGuests, beds(), core (PET_FOOD), panelOpen() }
  function helper(env, o) {
    var st = env.st, g = env.g, P = pomInit(st), A = NG.petArt, reduced = env.reduced;
    var lastT = 0, pets = [], cur = null, me = null, z0 = '', hooked = false, last = 0, bub = null, fx = [], job = null, nextJob = 0, intro = 0, sleepNow = false, Wl = 0, Hl = 0, held = false;
    var style = document.createElement('style'); style.textContent = CSS; o.wrap.appendChild(style);
    var chip = document.createElement('button'); chip.type = 'button'; chip.className = 'og-pom'; o.wrap.appendChild(chip);
    chip.onclick = function () { openCard(); };

    function today() { return dstr(Date.now()); }
    function readPets() { try { pets = A && A.pets ? A.pets() : []; } catch (e) { pets = []; } }
    function burek() { return { dog: true, id: 'burek', sp: 'pies', name: 'Burek', fem: false, skill: 'zagania' }; }
    function asHelper(p) { return { dog: false, id: String(p.id), sp: p.sp, stage: p.stage, wear: p.wear, name: p.name, pet: p, fem: A.fem ? A.fem(p) : /a$/i.test(p.name), skill: skillOf(p.sp) }; }
    // the chosen helper: the saved one, else the first pet, else Burek
    function choose() {
      var h = null;
      if (P.id === 'burek') h = burek();
      else if (A && A.draw) {
        var p = pets.filter(function (x) { return String(x.id) === P.id; })[0] || (P.id ? null : pets[0]);
        if (!p && pets.length) p = pets[0];
        if (p) h = asHelper(p);
      }
      if (!h) h = burek();
      var changed = !cur || cur.id !== h.id || cur.sp !== h.sp || cur.stage !== h.stage || JSON.stringify(cur.wear) !== JSON.stringify(h.wear) || cur.name !== h.name;
      cur = h;
      if (changed) { chip.innerHTML = '<img alt="" src="' + helperPic(cur, 96, true) + '">'; chip.setAttribute('aria-label', 'Pomocnik: ' + cur.name); }
    }
    function refresh() { readPets(); choose(); }
    refresh();
    function verb(m, f) { return cur.fem ? f : m; }
    function sk() { return SKILLS[cur.skill]; }

    // ---------- where the helper walks in each scene ----------
    function sceneK() { var W = env.W(), H = env.H(), sky = env.skyH(); return clamp(Math.min(W / 430, (H - sky) / 400), 0.62, 2.3); }
    function band() {
      var z = o.zone(), W = env.W(), H = env.H(), k = sceneK(), sc = o.scene(), sp = sc && sc.spots ? sc.spots() : null, b = { z: z, k: k, lanes: null };
      var side = 66 + 20 * k;   // clear of the arrows at the sides
      if (z === 'ogrod') {
        // lanes in front of each row of beds (the grass between the rows); a lane is left at its ends
        var rows = {}, out = [];
        o.cells().forEach(function (c) { var r = rows[c.row] = rows[c.row] || { x0: 1e9, x1: -1e9, bot: 0, top: 1e9 }; r.x0 = Math.min(r.x0, c.bx); r.x1 = Math.max(r.x1, c.bx + c.bw); r.bot = Math.max(r.bot, c.by + c.bh); r.top = Math.min(r.top, c.by); });
        var keys = Object.keys(rows).map(Number).sort(function (a, b2) { return a - b2; });
        keys.forEach(function (r, i) {
          var R = rows[r], nxt = rows[keys[i + 1]], room = (nxt ? nxt.top : H) - R.bot, y = R.bot + Math.min(34 * k, room * 0.4);
          if (room > 8 * k && y < H - 3) out.push({ y: y, x0: Math.max(R.x0 + 14 * k, side), x1: Math.min(R.x1 - 14 * k, W - side), e0: Math.max(12, R.x0 - 6), e1: Math.min(W - 12, R.x1 + 6) });
        });
        b.lanes = out.length ? out : [{ y: H - 8 * k, x0: 40 * k, x1: W - 40 * k, e0: 20, e1: W - 20 }];
        b.rect = { x0: b.lanes[0].x0, x1: b.lanes[0].x1, y0: b.lanes[0].y, y1: b.lanes[b.lanes.length - 1].y };
      } else if (z === 'podworko' && sp) {
        var ny = 0; (sp.nests || []).forEach(function (n) { ny = Math.max(ny, n.y); });
        var y1 = H - 14 * k, y0 = Math.min(ny + 46 * k, y1 - 30 * k);
        b.rect = { x0: 34 * k, x1: W - 34 * k, y0: y0, y1: y1 };
      } else if (z === 'laka' && sp) {
        // on the grass to rake, in front of the cows (a herd's lowest cow can stand low on a short screen)
        var G = sp.grass, low = 0; (sp.cows || []).forEach(function (c) { low = Math.max(low, c.y + 24 * k); });
        b.rect = { x0: G.x0 + 24 * k, x1: G.x1 - 10 * k, y0: Math.min(Math.max(G.y0 + 30 * k, low), G.y1 - 10 * k), y1: G.y1 - 4 * k };
      } else if (z === 'sad' && sp) {
        var my = 1e9; sp.spots.forEach(function (s) { my = Math.min(my, s.y); });
        b.ts = sp.ts; b.rect = { x0: sp.bridgeX + 64 * k, x1: W - 30 * k, y0: Math.min(my + 12 * sp.ts, H - 30 * k), y1: H - 8 * k };
      } else if (z === 'kuchnia' && sp && sp.rug) {
        var R2 = sp.rug; b.k = clamp(sp.ts * 1.35, 0.5, 2.3);
        b.rect = { x0: R2.x - R2.rx * 0.8, x1: R2.x + R2.rx * 0.8, y0: R2.y - R2.ry * 0.1, y1: R2.y + R2.ry * 0.55 };
      } else b.rect = { x0: 40 * k, x1: W - 40 * k, y0: H - 30 * k, y1: H - 8 * k };
      if (!b.lanes) { b.rect.x0 = Math.max(b.rect.x0, side); b.rect.x1 = Math.min(b.rect.x1, W - side); }
      if (b.rect.x1 < b.rect.x0) { var mx = (b.rect.x0 + b.rect.x1) / 2; b.rect.x0 = b.rect.x1 = mx; }
      return b;
    }
    var B = null;
    function laneOf(y) { var best = 0, d = 1e9; B.lanes.forEach(function (L, i) { var dd = Math.abs(L.y - y); if (dd < d) { d = dd; best = i; } }); return best; }
    // a grown pet is as tall as TALL[sp] of a hen (~62 units, drawn at k * 1.05): cartoon farm proportions
    var sizeC = {};
    function size() {
      var key = cur.dog ? 'pies' : cur.sp;
      if (sizeC[key] == null) { var top = cur.dog ? -DOG_GEO.top : -A.geo({ sp: cur.sp, stage: 2, wear: {} }, 'stand').top; sizeC[key] = (TALL[key] || 0.8) * 62 * 1.05 / Math.max(20, top); }
      return sizeC[key];
    }
    function scale() { return (B ? B.k : 1) * size(); }
    function geo() { return cur.dog ? DOG_GEO : A.geo(cur.pet, me && me.mode === 'sleep' ? 'sleep' : 'stand'); }
    // a path to (x, y): in the garden the helper changes lanes at a lane's end, never across the beds
    function pathTo(x, y) {
      if (!B.lanes) { var R = B.rect; return [[clamp(x, R.x0, R.x1), clamp(y, R.y0, R.y1)]]; }
      var a = laneOf(me.y), b = laneOf(y), L = B.lanes[b];
      if (a === b) return [[clamp(x, L.x0, L.x1), L.y]];
      var La = B.lanes[a], left = (me.x - La.e0) + (x - L.e0) < (La.e1 - me.x) + (L.e1 - x), ex = left ? Math.max(La.e0, L.e0) : Math.min(La.e1, L.e1);
      return [[ex, La.y], [ex, L.y], [clamp(x, L.x0, L.x1), L.y]];
    }
    function place(fromSide) {
      B = band();
      var R = B.rect, k = B.k, L = B.lanes ? B.lanes[Math.min(B.lanes.length - 1, 1)] : null, W = env.W();
      var x0 = L ? L.x0 : R.x0, x1 = L ? L.x1 : R.x1, y = L ? L.y : R.y0 + (R.y1 - R.y0) * 0.6;
      me = { x: x0 + (x1 - x0) * 0.35, y: y, face: 1, legs: 0, mode: 'idle', tm: 1, hop: -1, happy: 0, path: null, lift: 0, eat: null, spd: 1 };
      if (fromSide) {
        // walks in from the side the child came from
        me.x = fromSide < 0 ? Math.max(6, (L ? L.e0 : R.x0) - 30 * k) : Math.min(W - 6, (L ? L.e1 : R.x1) + 30 * k);
        me.face = fromSide < 0 ? 1 : -1;
        me.path = [[x0 + (x1 - x0) * (fromSide < 0 ? 0.22 : 0.78), y]]; me.mode = 'walk';
      }
      job = null; nextJob = performance.now() / 1000 + FIRST;
    }
    function wander() {
      var R = B.rect, k = B.k;
      if (B.lanes) {
        var li = Math.random() < 0.75 ? laneOf(me.y) : Math.floor(Math.random() * B.lanes.length), L = B.lanes[li];
        return pathTo(clamp(me.x + (Math.random() - 0.5) * 2 * Math.min(260 * k, (L.x1 - L.x0) / 2), L.x0, L.x1), L.y);
      }
      return [[clamp(me.x + (Math.random() - 0.5) * 2 * Math.min(260 * k, (R.x1 - R.x0) / 2 + 1), R.x0, R.x1), R.y0 + Math.random() * (R.y1 - R.y0)]];
    }
    function say(text, dur) { bub = { text: text, t0: performance.now(), dur: (dur || 2.6) * 1000 }; }

    // ---------- jobs ----------
    function jobOpts() { return { ripe: o.ripe(), beds: o.beds(), maxGuests: o.maxGuests }; }
    function startJob() {
      var s = cur.skill, S = SKILLS[s], d = today(), now = Date.now();
      if (!S || o.zone() !== S.zone || !left(st, s, d)) return false;
      var tg = target(st, s, now, jobOpts()); if (!tg) return false;
      var at = jobSpot(s, tg); if (!at) return false;
      job = { sk: s, tg: tg, at: at, t0: 0 };
      me.path = pathTo(at.x, at.y); me.mode = 'walk'; me.spd = s === 'zagania' ? 1.9 : 1.35;
      if (s === 'zagania') {
        // a herding sweep behind the hens on the way, around the nest (short on a wide screen too)
        var R = B.rect, sw = Math.min((R.x1 - R.x0) * 0.3, 260 * B.k), d0 = me.x < at.x ? -1 : 1;
        me.path = [[clamp(at.x + d0 * sw, R.x0, R.x1), R.y1], [clamp(at.x - d0 * sw, R.x0, R.x1), R.y0 + (R.y1 - R.y0) * 0.4]].concat(me.path);
      }
      return true;
    }
    // where the helper stands for a job (and what it looks at)
    function jobSpot(s, tg) {
      var sc = o.scene(), sp = sc && sc.spots ? sc.spots() : null, k = B.k, R = B.rect, x, y;
      if (s === 'slimaki') {
        var gs = st.guests.filter(function (q) { return q.id === tg.id; })[0], p = gs && o.guestPos(gs); if (!p) return null;
        var side = me.x < p.x ? -1 : 1; return { x: p.x + side * 30 * k, y: p.y, lx: p.x, ly: p.y };
      }
      if (s === 'salata' || s === 'ptaszki') {
        var c = o.cells()[s === 'salata' ? tg.bed : tg.c]; if (!c) return null;
        var L = B.lanes[laneOf(c.by + c.bh)];
        x = s === 'salata' ? c.baseX + 34 * k : clamp(me.x, L.x0, L.x1);
        return { x: x, y: L.y, lx: c.baseX, ly: c.baseY, c: c };
      }
      if (!sp) return null;
      if (s === 'ziarno' || s === 'myszka') return { x: clamp(sp.sackX + 40 * k, R.x0, R.x1), y: clamp(sp.sackY + 6 * k, R.y0, R.y1), lx: sp.sackX, ly: sp.sackY };
      if (s === 'kurnik' || s === 'zagania') { var n = sp.nests[tg.i] || sp.nests[0]; return n ? { x: clamp(n.x + (n.x > env.W() / 2 ? -1 : 1) * 56 * k, R.x0, R.x1), y: Math.min(R.y1, R.y0 + 18 * k), lx: n.x, ly: n.y } : null; }
      if (s === 'orzechy' || s === 'grzybki') {
        var spot = sp.spots[tg.s]; if (!spot) return null;
        var ts = sp.ts;
        if (s === 'orzechy') return { x: spot.x - 4 * ts, y: spot.y + 3 * ts, lx: spot.x, ly: spot.y, top: spot.top, basket: spot.basket };
        var mx = spot.x - (34 + 40 * tg.x) * ts, my = spot.y - (1 + 5 * tg.x) * ts;
        return { x: mx + 54 * k, y: spot.y + 4 * ts, lx: mx, ly: my };
      }
      return null;
    }
    function finishJob() {
      var s = job.sk, d = today(), now = Date.now(), res = apply(st, s, job.tg, d, now, jobOpts()), at = job.at, k = B.k;
      job = null; nextJob = performance.now() / 1000 + GAP * (0.8 + Math.random() * 0.4);
      me.mode = 'idle'; me.tm = 1.4; me.lift = 0;
      if (!res) return;
      env.save(); env.update();
      env.stat('helps', 1); env.sticker('pomocnik');
      me.happy = 1.6; me.hop = 0;
      var t = '';
      if (s === 'slimaki') { t = 'Ślimak na łąkę! +1 kompost'; burst(at.lx, at.ly - 6 * k, ['#8a5a33', '#5cbc4b'], 10); env.sfx('pop'); }
      else if (s === 'salata') { t = 'Mniam! To już gotowe!'; fx.push({ k: 'point', x: at.lx, y: at.c ? Math.max(at.c.y + 34 * k, 44 * k) : at.ly - 60 * k, t0: performance.now(), dur: 7000, c: at.c }); env.sfx('star'); }
      else if (s === 'ptaszki') { t = 'Słyszę ptaszka! Leci z nasionkiem.'; env.sfx('pop'); }
      else if (s === 'ziarno') { t = verb('Przyniosłem', 'Przyniosłam') + ' ziarenko! +1'; burst(at.lx, at.ly - 30 * k, ['#f2c94c', '#e3a008'], 10); env.sfx('pop'); }
      else if (s === 'myszka') { t = 'Myszka uciekła! Zgubiła ziarenko: +1'; burst(at.lx, at.ly - 10 * k, ['#f2c94c'], 8); env.sfx('pop'); }
      else if (s === 'kurnik') { t = res.egg ? 'Pilnuję kurek! Jest jajko!' : 'Pilnuję kurek! Jajko będzie szybciej.'; sparkles(at.lx, at.ly - 14 * k); env.sfx(res.egg ? 'harvest' : 'tap'); }
      else if (s === 'zagania') { t = 'Hau! Kurki do gniazd! Jest jajko!'; sparkles(at.lx, at.ly - 14 * k); bark(); }
      else if (s === 'orzechy') { t = 'Orzeszki w koszyku! +' + res.nuts; if (at.basket) for (var i = 0; i < res.nuts; i++) fx.push({ k: 'nut', x0: at.lx + (i - 1) * 14 * k, y0: at.top + 50 * (B.ts || k), x1: at.basket.x, y1: at.basket.y - 10 * k, t0: performance.now() + i * 160, dur: 650 }); env.sfx('harvest'); }
      else if (s === 'grzybki') { t = verb('Znalazłem', 'Znalazłam') + ' grzybka!'; burst(at.lx, at.ly, ['#6e4527', '#8a5a33'], 10); env.sfx('pop'); }
      say(t, 3);
    }
    function burst(x, y, cols, n) { for (var j = 0; j < n; j++) env.particles.push({ x: x, y: y, vx: (Math.random() - 0.5) * 150, vy: -80 - Math.random() * 90, life: 0.7, c: cols[j % cols.length], r: 2.6 }); }
    function sparkles(x, y) { for (var j = 0; j < 6; j++) env.particles.push({ x: x, y: y, vx: (Math.random() - 0.5) * 160, vy: -110 - Math.random() * 80, life: 0.9, k: 'star', r: 5 }); }
    function bark() {
      var T = NG.sound && NG.sound.tone, on = !NG.sound || !NG.sound.pref || NG.sound.pref().sfx;
      if (T && on) { try { T({ f: 420, to: 260, dur: 0.12, type: 'square', vol: 0.07 }); T({ f: 460, to: 280, dur: 0.14, type: 'square', vol: 0.07, at: 0.2 }); } catch (e) {} }
      else env.sfx('pop');
    }

    // ---------- every frame ----------
    function step(dt, t) {
      var z = o.zone(), W = env.W(), H = env.H();
      if (z !== z0 || !B) { var a = ZORDER.indexOf(z0), b = ZORDER.indexOf(z); place(z0 ? (b > a ? -1 : 1) : 0); z0 = z; Wl = W; Hl = H; bub = null; fx = []; }
      else if (W !== Wl || H !== Hl) { B = band(); Wl = W; Hl = H; job = null; me.path = null; me.mode = 'idle'; var R = B.rect; me.x = clamp(me.x, R.x0, R.x1); me.y = B.lanes ? B.lanes[laneOf(me.y)].y : clamp(me.y, R.y0, R.y1); }
      var awake = o.water();
      if (!awake && !me.eat) { if (me.mode !== 'sleep') { me.mode = 'sleep'; me.path = null; job = null; me.lift = 0; } return; }
      if (me.mode === 'sleep') { me.mode = 'idle'; me.tm = 1; me.hop = 0; me.happy = 1; say(verb('Napiłem', 'Napiłam') + ' się. Do pracy!', 2.4); }
      me.happy = Math.max(0, me.happy - dt);
      if (me.hop >= 0) { me.hop += dt * 2.4; if (me.hop >= 1) me.hop = -1; }
      if (me.eat) { if (performance.now() - me.eat.t0 > 1800) me.eat = null; return; }
      if (held) return;   // tests: stands still (debug.hold)
      var sec = performance.now() / 1000;
      if (me.mode === 'walk' && me.path && me.path.length) {
        var p = me.path[0], dx = p[0] - me.x, dy = p[1] - me.y, d = Math.hypot(dx, dy), sp = 52 * B.k * (me.spd || 1) * (cur.dog ? 1.2 : 1);
        if (reduced || d <= sp * dt) { me.x = p[0]; me.y = p[1]; me.path.shift(); }
        else { me.x += dx / d * sp * dt; me.y += dy / d * sp * dt; }
        if (Math.abs(dx) > 1) me.face = dx > 0 ? 1 : -1;
        me.legs += dt * 9 * (me.spd || 1);
        if (!me.path.length) {
          me.path = null; me.spd = 1;
          if (job) { me.mode = 'work'; job.t0 = sec; if (job.at.lx != null && Math.abs(job.at.lx - me.x) > 2) me.face = job.at.lx > me.x ? 1 : -1; if (job.sk === 'myszka') fx.push({ k: 'mouse', x: job.at.lx, y: job.at.ly + 2 * B.k, dir: me.face, t0: performance.now(), dur: 1500 }); }
          else { me.mode = 'idle'; me.tm = 1.5 + Math.random() * 3; }
        }
        return;
      }
      if (me.mode === 'work') {
        var u = sec - job.t0, S = SKILLS[job.sk];
        if (job.sk === 'orzechy') { var climb = job.at.y - (job.at.top + (job.at.y - job.at.top) * 0.55); me.lift = climb * clamp(Math.min(u / 0.8, (S.act - u) / 0.8), 0, 1); }
        if (job.sk === 'myszka' && u < 1.1) { me.x = clamp(me.x + me.face * 70 * B.k * dt, B.rect.x0, B.rect.x1); me.legs += dt * 16; }
        if (job.sk === 'grzybki' || job.sk === 'slimaki') me.legs += dt * 22;
        if (!job.said && u > 0.2) { job.said = 1; if (job.sk === 'ptaszki') say('Ciii… słyszę coś!', 1.6); }
        if (u >= S.act || reduced) finishJob();
        return;
      }
      me.tm -= dt;
      if (me.tm <= 0) {
        if (sec >= nextJob && cur.skill && startJob()) return;
        if (sec >= nextJob) nextJob = sec + 8;
        me.path = wander(); me.mode = 'walk';
      }
    }
    function drawBody(t) {
      if (!me || !cur) return;
      var s = scale(), G = geo(), sleep = me.mode === 'sleep', walking = me.mode === 'walk' || (me.mode === 'work' && (job && (job.sk === 'myszka' || job.sk === 'grzybki' || job.sk === 'slimaki')));
      var hops = !cur.dog && A.hops && A.hops(cur.pet), lift = me.lift + (me.hop >= 0 ? Math.sin(Math.PI * me.hop) * 14 * B.k : 0) + (hops && walking && !reduced ? Math.abs(Math.sin(me.legs * 0.55)) * 7 * s : 0);
      var w = (G.x1 - G.x0) * s;
      g.save(); g.translate(me.x, me.y + 2); g.scale(1, 0.3); g.beginPath(); g.arc(0, 0, w * 0.4, 0, TAU); g.fillStyle = 'rgba(29,47,111,.13)'; g.fill(); g.restore();
      if (sleep) {
        // the empty water bowl beside the napping helper
        g.save(); g.translate(me.x + me.face * (G.x1 * s + 16 * B.k), me.y); g.scale(B.k * 1.1, B.k * 1.1); drawBowl(g, false); g.restore();
      }
      var work = me.mode === 'work' && job ? job.sk : '', eat = me.eat, u = work ? performance.now() / 1000 - job.t0 : 0;
      var o2 = { t: reduced ? 0.3 : t, legs: hops ? 0 : (walking && !reduced ? me.legs : 0), eye: sleep ? 'closed' : me.happy > 0 || eat ? 'happy' : 'open', mouth: eat ? 'chew' : me.happy > 0 ? 'open' : 'smile', wear: cur.dog ? null : cur.pet.wear, wag: me.happy > 0 || cur.dog && work ? 1 : 0 };
      if (sleep) o2.pose = 'sleep';
      if (work === 'salata' || work === 'grzybki' || work === 'slimaki') { o2.headRot = 0.3 + Math.sin(u * 14) * 0.06; if (work === 'salata') o2.mouth = 'chew'; }
      if (work === 'ptaszki') { o2.earRot = Math.sin(u * 9) * 0.2; o2.headRot = -0.12; }
      if (work === 'kurnik') { o2.eye = 'happy'; o2.headRot = -0.1; }
      g.save(); g.translate(me.x, me.y - lift); g.scale(s * me.face, s);
      if (cur.dog) drawDog(g, o2); else A.draw(g, cur.pet, o2);
      g.restore();
      if (eat) {
        // the treat at the mouth, getting smaller
        var eu = clamp((performance.now() - eat.t0) / 1500, 0, 1), m = G.mouth || { x: G.x1 - 6, y: G.top * 0.6 };
        if (eu < 0.85 && eat.img && eat.img.complete) { var es = (1 - eu) * 30 * B.k; g.drawImage(eat.img, me.x + me.face * m.x * s - es / 2 + me.face * 6 * B.k, me.y - lift + m.y * s - es * 0.6, es, es); }
      }
    }
    function drawBubble() {
      if (!bub || !me) return;
      var u = (performance.now() - bub.t0) / bub.dur; if (u >= 1) { bub = null; return; }
      var k = B.k, s = scale(), G = geo(), fs = Math.round(clamp(15 * k, 15, 30)), x = me.x, top = me.y - me.lift + G.top * s - 12 * k;
      g.save(); g.globalAlpha = Math.min(1, (1 - u) * 5, u * 12); g.font = fs + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var tw = g.measureText(bub.text).width, bw = tw + fs * 1.1, bh = fs * 1.75, W = env.W(), bx = clamp(x, bw / 2 + 4, W - bw / 2 - 4), by = Math.max(bh / 2 + 4, top - bh / 2);
      var r = bh / 2;
      g.beginPath(); g.moveTo(bx - bw / 2 + r, by - bh / 2); g.arcTo(bx + bw / 2, by - bh / 2, bx + bw / 2, by + bh / 2, r); g.arcTo(bx + bw / 2, by + bh / 2, bx - bw / 2, by + bh / 2, r);
      var tx = clamp(x, bx - bw / 2 + r, bx + bw / 2 - r);
      g.lineTo(tx + 7, by + bh / 2); g.lineTo(tx, by + bh / 2 + 9); g.lineTo(tx - 7, by + bh / 2);
      g.arcTo(bx - bw / 2, by + bh / 2, bx - bw / 2, by - bh / 2, r); g.arcTo(bx - bw / 2, by - bh / 2, bx + bw / 2, by - bh / 2, r); g.closePath();
      g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      g.fillStyle = INK; g.fillText(bub.text, bx, by + 1);
      g.restore();
    }
    function drawFx(t) {
      var now = performance.now(), k = B ? B.k : 1;
      fx = fx.filter(function (f) {
        var u = (now - f.t0) / f.dur; if (u >= 1) return false;
        if (u < 0) return true;
        if (f.k === 'point') {
          // a bouncing star over the ripe plant and a few sparkles around it
          var bob = reduced ? 0 : Math.abs(Math.sin(t * 4)) * 10 * k, sz = 17 * k;
          g.save(); g.globalAlpha = Math.min(1, (1 - u) * 4);
          g.beginPath(); g.moveTo(f.x - sz * 0.6, f.y - sz * 2 - bob); g.lineTo(f.x + sz * 0.6, f.y - sz * 2 - bob); g.lineTo(f.x, f.y - sz * 1.1 - bob); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
          star4(g, f.x, f.y - sz * 2.9 - bob, sz * 0.7);
          if (!reduced) for (var q = 0; q < 3; q++) { var a = t * 1.6 + q * 2.1; star4(g, f.x + Math.cos(a) * 34 * k, f.y + Math.sin(a * 1.3) * 22 * k, 4 + 2 * Math.sin(t * 5 + q)); }
          g.restore();
        } else if (f.k === 'mouse') {
          var mx = f.x + f.dir * u * 190 * k, my = f.y + Math.sin(u * 30) * 1.5;
          g.save(); g.translate(mx, my); g.scale(f.dir * k * 0.95, k * 0.95); drawMouse(g, reduced ? 0 : u * 60); g.restore();
        } else if (f.k === 'nut') {
          var e = u * u, x = f.x0 + (f.x1 - f.x0) * u, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 26 * k, S = KS();
          if (S) { g.save(); g.translate(x, y); g.rotate(u * 4); g.scale(B.ts || k, B.ts || k); S.drawFruit(g, 'orzechy', 8); g.restore(); }
        } else if (f.k === 'heart') {
          var hx = f.x + Math.sin(u * 6 + f.ph) * 8 * k, hy = f.y - u * 70 * k;
          g.save(); g.globalAlpha = Math.min(1, (1 - u) * 2.5); heartP(g, hx, hy, 7 * k); g.fillStyle = '#e8559a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); g.restore();
        }
        return true;
      });
    }
    function drawZz(t) {
      if (!me || me.mode !== 'sleep' || reduced) return;
      var s = scale(), G = geo(), u = (t * 0.4) % 1, k = B.k;
      g.save(); g.globalAlpha = 1 - u; g.fillStyle = INK; g.font = Math.round(Math.max(14, (14 + 10 * u) * k)) + 'px ' + FONT;
      g.fillText('z', me.x + me.face * ((G.x1 * 0.5) * s + 14 * u * k), me.y + G.top * s - 6 * k - 26 * u * k); g.restore();
    }
    // a scene's depth-sorted drawing takes the helper in (kury, sad and the garden call this)
    function objs(list) { if (!me || !B || o.zone() !== z0) return; hooked = true; list.push({ y: me.y, f: function () { drawBody(lastT); } }); }
    objs.sp = function () { return cur ? cur.sp : ''; };
    function draw(t, now) {
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; lastT = t;
      step(dt, t);
      if (!hooked) drawBody(t);
      hooked = false;
      drawZz(t); drawFx(t); drawBubble();
      var sl = me && me.mode === 'sleep';
      if (sl !== sleepNow) { sleepNow = sl; chip.classList.toggle('sl', sl); var zz = chip.querySelector('.zz'); if (sl && !zz) { zz = document.createElement('span'); zz.className = 'zz'; zz.textContent = 'z'; chip.appendChild(zz); } else if (!sl && zz) zz.remove(); }
      if (!P.seen && !intro && now > 1500) intro = now;
      if (intro && !P.seen && now - intro > 1500 && !(o.panelOpen && o.panelOpen()) && !document.querySelector('.og-sheetw.on')) showIntro();
    }
    function showIntro() {
      P.seen = 1; env.save();
      env.panel({ title: 'Nowość: Pomocnik!', lines: [
        (cur.dog ? 'Pies Burek pomaga na farmie.' : cur.name + ' ' + verb('pomaga', 'pomaga') + ' Ci na farmie!'),
        'Każde zwierzątko umie coś innego: jeż zbiera ślimaki, wiewiórka orzechy, kot łapie myszki…',
        'Pomocnik pije wodę z nauki. Ukończ zestaw, a będzie pomagać.',
        { text: 'Dotknij kółka z pomocnikiem (u góry po lewej), by go zmienić albo poczęstować.', muted: true }], button: 'Super!', closable: false });
    }
    function hit(x, y) {
      if (!me || !B) return false;
      var s = scale(), G = geo(), x0 = me.x + Math.min(G.x0 * s * me.face, G.x1 * s * me.face), x1 = me.x + Math.max(G.x0 * s * me.face, G.x1 * s * me.face);
      var top = me.y - me.lift + G.top * s, cx = (x0 + x1) / 2, hw = Math.max(22, (x1 - x0) / 2), hh = Math.max(44, me.y + 6 - top);
      return Math.abs(x - cx) <= hw && y <= me.y + 6 && y >= me.y + 6 - hh;
    }
    function tap(x, y) {
      if (!hit(x, y)) return false;
      var S = sk(), d = today(), z = o.zone();
      if (me.mode === 'sleep') { say('Pić mi się chce… Ukończ zestaw w nauce!', 3); env.sfx('tap'); return true; }
      me.hop = 0; me.happy = 1.4;
      if (cur.dog) bark(); else env.sfx('pop');
      var line;
      if (!left(st, cur.skill, d)) line = 'Dziś już dużo ' + verb('pomogłem', 'pomogłam') + '!';
      else if (z !== S.zone) line = S.n + ' ' + ZN[S.zone] + '. Chodźmy ' + ZTO[S.zone] + '!';
      else line = ['Pomagam na farmie!', S.n + '!', 'Lubię tu być!'][Math.floor(Math.random() * 3)];
      say(line, 2.6);
      if (Math.random() < 0.5) heartsAt(3);
      return true;
    }
    function heartsAt(n) { if (!me) return; var s = scale(), G = geo(); for (var i = 0; i < n; i++) fx.push({ k: 'heart', x: me.x + (Math.random() - 0.5) * 30 * B.k, y: me.y + G.top * s * 0.7, ph: Math.random() * 6, t0: performance.now() + i * 180, dur: 1300 }); }

    // ---------- the card: the helper, its job, a treat, choosing another helper ----------
    function foods() {
      var spec = cur.dog || !A.spec ? null : A.spec(cur.sp), fav = spec && spec.fav || [], list = [];
      ((o.core && o.core.PET_FOOD) || []).forEach(function (c) { var n = n2(st.pantry[c.g]); if (n > 0) list.push({ g: c.g, k: c.k, n: c.n, have: n, fav: fav.indexOf(c.k) >= 0 }); });
      return list.sort(function (a, b) { return (b.fav - a.fav) || (b.have - a.have); }).slice(0, 8);
    }
    function petNeeds(id) {
      try { var z = JSON.parse(localStorage.getItem('naukagry.zwierzak')); var p = z && Array.isArray(z.pets) ? z.pets.filter(function (q) { return q && String(q.id) === String(id); })[0] : null; return p || null; } catch (e) { return null; }
    }
    function giveTreat(f, render) {
      var d = today();
      if (cur.dog || !treatsLeft(st, d) || !(n2(st.pantry[f.g]) > 0)) return;
      var p0 = petNeeds(cur.id);
      if (!p0) { env.toast('Nie ma takiego zwierzątka w domku.'); return; }
      if (p0.needs && +p0.needs.food >= FULL) { say(verb('Jestem najedzony', 'Jestem najedzona') + '! Dziękuję!', 2.4); env.toast(cur.name + ' jest ' + verb('najedzony', 'najedzona') + '.'); env.sfx('tap'); return; }
      // src 'farm': not a restaurant visit (no resto mark, so no love point at home)
      var ok = false;
      try { ok = A.feed(cur.id, f.fav ? 3 : 2, { src: 'farm' }); } catch (e) { ok = false; }
      if (!ok) { env.toast('Nie udało się. Spróbuj jeszcze raz.'); return; }
      treatTake(st, f.g, d);
      env.save(); env.update();
      env.closeSheet();
      var img = new Image(); img.src = env.pic(f.g, 64);
      if (me) { me.eat = { k: f.g, t0: performance.now(), img: img }; me.mode = me.mode === 'sleep' ? 'idle' : me.mode; me.path = null; job = null; me.happy = 2.2; }
      heartsAt(5);
      say(f.fav ? 'Mniam! Moje ulubione!' : 'Mniam! Dziękuję!', 2.6);
      env.sfx('harvest'); env.stat('treats', 1); env.sticker('poczestunek');
      void render;
    }
    function openCard() {
      refresh();
      var sh = env.sheet('Pomocnik', 'pom'), S0 = sk();
      function render() {
        if (!sh.wrap.isConnected) return;
        var body = sh.body, d = today(), S = sk(), awake = o.water();
        sh.hd.querySelector('.bal b').textContent = env.balance();
        body.innerHTML = '';
        var c = env.add(body, 'div', 'og-pomc');
        c.innerHTML = '<img alt=""><div class="tx"><b></b><div class="sk"><img alt=""><span></span></div><div class="dz"></div></div>';
        c.querySelector('img').src = helperPic(cur, 192);
        c.querySelector('b').textContent = cur.dog ? 'Pies Burek' : cur.name;
        c.querySelector('.sk img').src = iconPic(cur.skill, 64, env);
        c.querySelector('.sk span').textContent = S.info;
        var dz = c.querySelector('.dz'), u = used(st, cur.skill, d);
        for (var i = 0; i < S.cap; i++) env.add(dz, 'i', i < u ? 'on' : '');
        env.add(dz, 'span', '', 'Dziś: ' + u + ' z ' + S.cap + ' · ' + ZN[S.zone]);
        var wl = env.add(body, 'div', 'og-pomw');
        wl.innerHTML = '<img alt=""><span></span>';
        wl.querySelector('img').src = bowlPic(68, awake);
        wl.querySelector('span').textContent = awake ? 'Miska pełna: pomocnik ma wodę z nauki i pomaga.' : 'Miska pusta: pomocnik śpi. Ukończ zestaw w nauce, a dostanie wody.';
        // a treat from the pantry (only for the child's own pets: it goes to Zwierzątko)
        if (!cur.dog) {
          var tl = treatsLeft(st, d);
          env.add(body, 'div', 'og-sec', 'Poczęstunek · dziś ' + (TREAT_DAY - tl) + ' z ' + TREAT_DAY);
          var list = foods();
          if (!list.length) env.add(body, 'p', 'og-muted', 'W spiżarni nie ma nic do jedzenia. Zbierz plony, jajka albo owoce.');
          list.forEach(function (f) {
            var r = env.add(body, 'div', 'og-row' + (f.fav ? ' gift' : ''));
            r.innerHTML = '<img alt=""><div class="tx"><b></b><small></small></div>';
            r.querySelector('img').src = env.pic(f.g, 112);
            r.querySelector('b').textContent = f.n + (f.fav ? ' ♥' : '');
            r.querySelector('small').textContent = 'W spiżarni: ' + f.have + (f.fav ? ' · ulubione!' : '');
            var b = env.add(r, 'button', 'og-buy free', 'Daj'); b.type = 'button';
            b.disabled = !tl;
            b.onclick = function () { giveTreat(f, render); };
          });
          env.add(body, 'p', 'og-muted', 'Poczęstunek syci zwierzątko też w domku (Zwierzątka). Bez gwiazdek.');
        }
        env.add(body, 'div', 'og-sec', 'Wybierz pomocnika');
        var all = pets.map(asHelper).concat([burek()]);
        if (!pets.length) env.add(body, 'p', 'og-muted', 'Gdy będziesz mieć zwierzątko w Zwierzątkach, ono też przyjdzie pomagać!');
        all.forEach(function (h) {
          var on = h.id === cur.id, r = env.add(body, 'div', 'og-row' + (on ? ' on' : ''));
          r.innerHTML = '<img alt=""><div class="tx"><b></b><small></small></div>';
          r.querySelector('img').src = helperPic(h, 112);
          r.querySelector('b').textContent = h.dog ? 'Pies Burek' : h.name;
          r.querySelector('small').textContent = SKILLS[h.skill].n + ' ' + ZN[SKILLS[h.skill].zone];
          if (on) { env.add(r, 'span', 'og-lockt', '✓ Pomaga'); return; }
          var b = env.add(r, 'button', 'og-buy free', 'Wybierz'); b.type = 'button';
          b.onclick = function () { pick(h.id); render(); };
        });
      }
      void S0;
      render();
      return sh;
    }
    function pick(id) {
      P.id = String(id); env.save(); choose();
      if (B) { me.mode = 'idle'; me.tm = 0.6; me.hop = 0; me.happy = 1.5; job = null; me.path = null; me.eat = null; nextJob = performance.now() / 1000 + FIRST; }
      say(cur.dog ? 'Hau! Pomagam!' : 'Hura! Pomagam na farmie!', 2.4);
      env.sfx('pop');
    }
    return {
      draw: draw, tap: tap, hit: hit, objs: objs, refresh: function () { refresh(); },
      // tests: the state, a job now, the card, picking, a treat
      debug: {
        state: function () { return { id: cur.id, sp: cur.sp, skill: cur.skill, dog: cur.dog, name: cur.name, zone: z0, mode: me && me.mode, x: me && me.x, y: me && me.y, s: me && B ? scale() : 0, k: B && B.k, job: job && job.sk, left: left(st, cur.skill, today()), treats: treatsLeft(st, today()), pom: JSON.parse(JSON.stringify(st.farm.pom)), bubble: bub && bub.text, rect: B && B.rect, lanes: B && B.lanes }; },
        run: function () { nextJob = 0; if (me && me.mode !== 'sleep') { me.tm = 0; if (me.mode === 'walk' && !job) { me.path = null; me.mode = 'idle'; } } return true; },
        gap: function (s) { GAP = s; FIRST = Math.min(FIRST, s); },
        hold: function (v) { held = !!v; },
        card: function () { openCard(); }, pick: function (id) { pick(id); },
        treat: function (g2) { var f = foods().filter(function (x) { return x.g === g2; })[0]; if (f) giveTreat(f); return !!f; },
        hit: function () { if (!me) return null; var s = scale(), G = geo(); return { x: me.x, y: me.y + (G.top * s) / 2 }; }
      }
    };
  }

  NG.farma = NG.farma || {};
  NG.farma.pomocnik = {
    SKILLS: SKILLS, SP_SKILL: SP_SKILL, TREAT_DAY: TREAT_DAY, LIS_SKIP: LIS_SKIP, BUREK_WIN: BUREK_WIN, STICKERS: STICKERS,
    pomInit: pomInit, dayOf: dayOf, used: used, left: left, treatsLeft: treatsLeft, skillOf: skillOf, target: target, apply: apply, treatTake: treatTake,
    drawDog: drawDog, DOG_GEO: DOG_GEO, helper: helper
  };
})();
