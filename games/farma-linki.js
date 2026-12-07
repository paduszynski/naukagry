/*
 * Farma 6: the farm's links to other games. Loaded after games/farma-pory.js, before games/ogrodek.js; the other
 * games call it only at run time, so a missing farm (or a farm that was never opened) just means "nothing to bring".
 *   NG.farmCrate  Restauracje: "Skrzynka z farmy". Before a shift up to CRATE_N pieces that fit the restaurant (CRATE)
 *                 go from the farm pantry into a crate (free pieces first). A dish made with one gets a "Z farmy" leaf,
 *                 the guest is extra happy and the child's own pet a bit more full; what is left at the end of the shift
 *                 goes back to the pantry exactly as it came (bought stays bought, free stays free).
 *   NG.farmWorms  Wędkarz: compost worms. While the compost heap has compost, a tin of worms fills every WORM_EVERY,
 *                 up to WORM_CAP (no banking: an empty heap or a full shelf stops the clock). One tin is free bait for
 *                 one fishing trip (a few more of the pond's rare fish).
 *   NG.farmVase   Zwierzątko: a bouquet from the farm kitchen goes into the vase in the house (a decoration).
 *   NG.farma.linki  the pure logic (no DOM; the Node economy test uses it) and small helpers for the farm's UI.
 * Economy: none of this pays stars or makes any payout bigger. Produce only leaves the pantry (a crate piece used in a
 * dish, a bouquet in the vase), and worms come from free compost. The pet's extra fullness from a farm dish is half a
 * restaurant meal at most, less than eating that piece at home would give (Zwierzątko's farm food +50%).
 * Save: st.robaki = { n, t } in the farm's save (naukagry.ogrodek); everything else lives in the other games' saves.
 */
(function () {
  'use strict';
  if (!window.NG) return;
  var SAVE_KEY = 'naukagry.ogrodek', HOUR = 3600e3, INK = '#1d2f6f';

  // ---------- the crate for the restaurants ----------
  // what fits each restaurant (pantry keys); the restaurant module decides which dish uses which (R.farm)
  var CRATE_N = 5;   // pieces in one crate: one for every guest of a shift at most
  var CRATE = {
    pizzeria: ['pomidor', 'ser', 'papryka', 'grzybek'],
    burger: ['salata', 'pomidor', 'ser', 'jajko', 'ogorek'],
    lody: ['mleko', 'truskawka', 'miod', 'jablko', 'gruszka']
  };
  var NAME = { pomidor: 'pomidor', ser: 'ser', papryka: 'papryka', grzybek: 'grzybek', salata: 'sałata', jajko: 'jajko', ogorek: 'ogórek',
    mleko: 'mleko', truskawka: 'truskawka', miod: 'miód', jablko: 'jabłko', gruszka: 'gruszka' };
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function num(v) { v = +v; return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function have(st, g) { var p = st.pantry && st.pantry[g]; return p ? num(p.b) + num(p.f) : 0; }
  // the pieces a crate for restaurant rid would hold: [{ g, b }] (b 1 = from a bought seed), the kinds in turn so the
  // crate is mixed, free pieces of each kind first (they are worth nothing at the board)
  function cratePlan(st, rid) {
    var keys = (CRATE[rid] || []).filter(function (g) { return have(st, g) > 0; }), left = {}, out = [];
    keys.forEach(function (g) { var p = st.pantry[g]; left[g] = { f: num(p.f), b: num(p.b) }; });
    while (out.length < CRATE_N) {
      var added = 0;
      keys.forEach(function (g) {
        if (out.length >= CRATE_N) return;
        var L = left[g];
        if (L.f > 0) { L.f--; out.push({ g: g, b: 0 }); added++; } else if (L.b > 0) { L.b--; out.push({ g: g, b: 1 }); added++; }
      });
      if (!added) break;
    }
    return out;
  }
  // takes the crate's pieces out of the pantry; returns them ([] when nothing fits)
  function crateTake(st, rid) {
    var out = cratePlan(st, rid);
    out.forEach(function (pc) {
      var p = st.pantry[pc.g];
      if (pc.b) p.b = num(p.b) - 1; else p.f = num(p.f) - 1;
      if (!(num(p.b) > 0) && !(num(p.f) > 0)) delete st.pantry[pc.g];
    });
    return out;
  }
  // puts unused pieces back exactly as they were taken (a crate piece never turns from free into bought)
  function crateGive(st, pieces) {
    var n = 0;
    if (!isObj(st.pantry)) st.pantry = {};
    (pieces || []).forEach(function (pc) {
      if (!pc || !NAME[pc.g]) return;
      var p = st.pantry[pc.g] = isObj(st.pantry[pc.g]) ? st.pantry[pc.g] : { b: 0, f: 0 };
      if (pc.b) p.b = num(p.b) + 1; else p.f = num(p.f) + 1;
      n++;
    });
    return n;
  }
  // a crate from a save (the restaurant's own copy): only known pieces of this restaurant, CRATE_N at most
  function crateClean(list, rid) {
    var keys = CRATE[rid] || [];
    return (Array.isArray(list) ? list : []).filter(function (pc) { return pc && keys.indexOf(pc.g) >= 0; }).slice(0, CRATE_N).map(function (pc) { return { g: pc.g, b: pc.b ? 1 : 0 }; });
  }
  // how much fuller the child's own pet gets from a farm dish: a share of the restaurant meal (Zwierzątko applies it)
  var PET_BONUS = 0.5;

  // ---------- compost worms for Wędkarz ----------
  var WORM_EVERY = 8 * HOUR, WORM_CAP = 3;
  // brings st.robaki up to now: a tin every WORM_EVERY while there is compost and room on the shelf; returns the tins
  function wormsTick(st, now) {
    var R = st.robaki = isObj(st.robaki) ? st.robaki : { n: 0, t: now };
    R.n = Math.min(WORM_CAP, num(R.n));
    if (!(typeof R.t === 'number' && isFinite(R.t)) || R.t > now) R.t = now;   // a clock that went back: start again
    if (!(st.compost > 0) || R.n >= WORM_CAP) { R.t = now; return R.n; }
    var k = Math.floor((now - R.t) / WORM_EVERY);
    if (k > 0) { R.n = Math.min(WORM_CAP, R.n + k); R.t = R.n >= WORM_CAP ? now : R.t + k * WORM_EVERY; }
    return R.n;
  }
  function wormsTake(st, now) { if (wormsTick(st, now) <= 0) return false; if (st.robaki.n >= WORM_CAP) st.robaki.t = now; st.robaki.n--; return true; }
  // time to the next tin (ms), 0 when it cannot come (no compost or a full shelf)
  function wormsNext(st, now) { wormsTick(st, now); return !(st.compost > 0) || st.robaki.n >= WORM_CAP ? 0 : Math.max(0, st.robaki.t + WORM_EVERY - now); }

  // ---------- bouquets for the vase in Zwierzątko's house ----------
  function KC() { return NG.farma && NG.farma.kuchnia; }
  function bouquets(st) {
    var K = KC(); if (!K) return [];
    return K.BOUQUETS.filter(function (B) { return have(st, B.k) > 0; }).map(function (B) { return { k: B.k, n: B.n, have: have(st, B.k) }; });
  }
  function vaseTake(st, k) {
    var K = KC(); if (!K || !K.BQ[k] || !(have(st, k) > 0)) return false;
    var p = st.pantry[k];
    if (num(p.f) > 0) p.f = num(p.f) - 1; else p.b = num(p.b) - 1;
    if (!(num(p.b) > 0) && !(num(p.f) > 0)) delete st.pantry[k];
    return true;
  }

  // ---------- the farm's save (read and write straight in localStorage: the farm game need not be open) ----------
  function farmRead() { try { var o = JSON.parse(localStorage.getItem(SAVE_KEY)); return isObj(o) && isObj(o.pantry) ? o : null; } catch (e) { return null; } }
  function farmWrite(o) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }

  // ---------- pictures ----------
  var SVG_LEAF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 C4 9 11 4 21 4 C21 14 15 20 4 20 Z" fill="#5cbc4b" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><path d="M5 19 Q11 12 17 8" fill="none" stroke="#2a7a3a" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var SVG_WORM = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M11 14 q-4 -5 0 -8 q3 -2 1 -5" fill="none" stroke="#1d2f6f" stroke-width="4.6" stroke-linecap="round"/><path d="M11 14 q-4 -5 0 -8 q3 -2 1 -5" fill="none" stroke="#f08aa6" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M18 14 q4 -4 1 -7" fill="none" stroke="#1d2f6f" stroke-width="4.6" stroke-linecap="round"/><path d="M18 14 q4 -4 1 -7" fill="none" stroke="#e9779a" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M5 14 h20 l-2 13 h-16 z" fill="#8e9bb8" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><path d="M6 19 h18" stroke="#5cbc4b" stroke-width="3.4"/><ellipse cx="15" cy="14" rx="10" ry="2.6" fill="#5e3b22" stroke="#1d2f6f" stroke-width="1.6"/></svg>';
  var SVG_CRATE = '<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="10" cy="11" r="5" fill="#e2402f" stroke="#1d2f6f" stroke-width="1.8"/><circle cx="19" cy="10" r="4.5" fill="#f6c21b" stroke="#1d2f6f" stroke-width="1.8"/><path d="M4 14 h22 v12 h-22 z" fill="#d9a35f" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><path d="M4 20 h22 M11 14 v12 M19 14 v12" stroke="#a86b32" stroke-width="1.6"/></svg>';
  // a farm thing as a dataURL picture (the farm's own drawings); '' when its file is not there
  function itemPic(g, size) {
    var F = NG.farma || {};
    try {
      if (g === 'jajko' && F.kury) return F.kury.eggPic(size);
      if (g === 'mleko' && F.krowa) return F.krowa.milkPic(size);
      if (g === 'miod' && F.krowa) return F.krowa.honeyPic(size);
      if (F.sad && (F.sad.FRUITS[g] || g === 'grzybek')) return F.sad.fruitPic(g, size);
      if (F.kuchnia && F.kuchnia.RB[g]) return F.kuchnia.productPic(g, size);
      if (F.pen && (F.pen.produce || F.pen.thumb)) return (F.pen.produce || F.pen.thumb)(g, size);
    } catch (e) {}
    return '';
  }
  // a vase with a bouquet's flowers (no paper cone), feet at 0,0, about 50 wide and 62 tall, lw = the line width
  var CUD = ['kwiatek_n', 'tulipan_z', 'roza_b'];
  function bloomAt(g, k, x, y, r) {
    var pen = NG.farma && NG.farma.pen, P = NG.farma && NG.farma.plants && NG.farma.plants[k];
    g.save(); g.translate(x, y);
    if (pen && pen.bloom && P) { g.scale(r / 12, r / 12); pen.begin(g, r / 12 * 1.4, 0.3); pen.bloom(P); }
    else {
      g.lineWidth = 1.6; g.strokeStyle = INK;
      for (var i = 0; i < 5; i++) { var a = i * Math.PI * 2 / 5; g.beginPath(); g.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.45, r * 0.3, a, 0, Math.PI * 2); g.fillStyle = '#f47fb0'; g.fill(); g.stroke(); }
      g.beginPath(); g.arc(0, 0, r * 0.32, 0, Math.PI * 2); g.fillStyle = '#f7d23a'; g.fill(); g.stroke();
    }
    g.restore();
  }
  function drawVase(g, bk, lw, t) {
    var K = KC(), B = K && K.BQ[bk], fl = B && B.f ? B.f : CUD, sway = t ? Math.sin(t * 1.3) * 0.6 : 0;
    lw = lw || 2;
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    // stems and two leaves out of the neck
    var heads = [[-13, -47, fl[0]], [13, -46, fl[1]], [0, -56, fl[2]]];
    heads.forEach(function (q) {
      g.beginPath(); g.moveTo(q[0] * 0.15, -26); g.quadraticCurveTo(q[0] * 0.5, -36, q[0] + sway, q[1] + 6);
      g.lineWidth = lw + 2.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.4; g.strokeStyle = '#4f9f3f'; g.stroke();
    });
    [[-1, -0.9], [1, 0.9]].forEach(function (s) {
      g.save(); g.translate(s[0] * 4, -30); g.rotate(s[1] - (s[0] < 0 ? Math.PI : 0));
      g.beginPath(); g.ellipse(7, 0, 8, 3.2, 0, 0, Math.PI * 2); g.fillStyle = s[0] < 0 ? '#5cbc4b' : '#3f9a3f'; g.fill(); g.lineWidth = lw * 0.7; g.strokeStyle = INK; g.stroke();
      g.restore();
    });
    heads.forEach(function (q) { bloomAt(g, q[2], q[0] + sway, q[1], 9); });
    // the vase: a round belly, a neck, a rim, a white wavy stripe and a shine
    g.beginPath(); g.moveTo(-8, -27); g.quadraticCurveTo(-8, -20, -15, -14); g.quadraticCurveTo(-21, -6, -12, 0); g.lineTo(12, 0); g.quadraticCurveTo(21, -6, 15, -14); g.quadraticCurveTo(8, -20, 8, -27); g.closePath();
    g.fillStyle = '#8fc4f0'; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
    g.save(); g.clip();
    g.beginPath(); g.moveTo(-20, -11); for (var x = -20; x < 20; x += 6) g.quadraticCurveTo(x + 3, -15, x + 6, -11); g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.stroke();
    g.beginPath(); g.ellipse(-9, -7, 2.4, 5, 0.3, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
    g.restore();
    g.beginPath(); g.ellipse(0, -27, 9.5, 2.6, 0, 0, Math.PI * 2); g.fillStyle = '#5f9fd8'; g.fill(); g.lineWidth = lw * 0.9; g.strokeStyle = INK; g.stroke();
    g.restore();
  }

  // ---------- public APIs for the other games ----------
  NG.farmCrate = {
    N: CRATE_N, PET_BONUS: PET_BONUS, LEAF: SVG_LEAF, ICON: SVG_CRATE,
    keys: function (rid) { return (CRATE[rid] || []).slice(); },
    name: function (g) { return NAME[g] || g; },
    pic: itemPic,
    // what a crate would hold now: [{ g, n }] (no pieces are taken)
    peek: function (rid) {
      var o = farmRead(), out = [], by = {};
      if (!o) return out;
      cratePlan(o, rid).forEach(function (pc) { if (!by[pc.g]) { by[pc.g] = { g: pc.g, n: 0 }; out.push(by[pc.g]); } by[pc.g].n++; });
      return out;
    },
    // packs the crate: the pieces leave the pantry; [{ g, b }] or [] (nothing fits, or the save cannot be written)
    take: function (rid) { var o = farmRead(); if (!o) return []; var out = crateTake(o, rid); return out.length && farmWrite(o) ? out : []; },
    // unused pieces go back to the pantry; true when written
    give: function (pieces) { if (!pieces || !pieces.length) return true; var o = farmRead(); if (!o) return false; crateGive(o, pieces); return farmWrite(o); },
    clean: crateClean
  };
  NG.farmWorms = {
    CAP: WORM_CAP, ICON: SVG_WORM,
    // tins of worms waiting at the compost heap (0 without a farm)
    count: function () { var o = farmRead(); if (!o) return 0; var n = wormsTick(o, Date.now()); farmWrite(o); return n; },
    // one tin for a fishing trip; true when there was one
    take: function () { var o = farmRead(); if (!o || !wormsTake(o, Date.now())) return false; return farmWrite(o); },
    // is there a farm at all (to say where worms come from)
    farm: function () { return !!farmRead(); }
  };
  NG.farmVase = {
    // [{ k, n, have }] bouquets in the pantry
    list: function () { var o = farmRead(); return o ? bouquets(o) : []; },
    name: function (k) { var K = KC(), B = K && K.BQ[k]; return B ? B.n : 'bukiet'; },
    take: function (k) { var o = farmRead(); if (!o || !vaseTake(o, k)) return false; return farmWrite(o); },
    draw: drawVase,
    pic: function (k, size) { var K = KC(); return K && K.BQ[k] ? itemPic(k, size) : ''; }
  };

  // ---------- helpers for the farm's own UI (ogrodek.js) and the Node test ----------
  function inCrate(g) { for (var r in CRATE) if (CRATE[r].indexOf(g) >= 0) return true; return false; }
  // a short tag for a pantry card: where else this thing can go
  function pantryTag(g) {
    var K = KC();
    if (K && K.BQ[g]) return 'do wazonu';
    return inCrate(g) ? 'do restauracji' : '';
  }
  // the lines of "Z farmy do innych gier" in the pantry: [{ svg, text }]
  function links(st, now) {
    var out = [], n = 0, i;
    for (i in st.pantry) if (inCrate(i)) n += have(st, i);
    out.push({ svg: SVG_CRATE, text: n ? 'Restauracje: ' + n + ' do skrzynki z farmy (pomidory, ser, sałata, mleko…)' : 'Restauracje: zbierz pomidory, ser, sałatę albo mleko na skrzynkę z farmy.' });
    var w = wormsTick(st, now);
    out.push({ svg: SVG_WORM, text: 'Wędkarz: robaki z kompostu ' + w + ' z ' + WORM_CAP + (st.compost > 0 ? '' : ' (robaki mieszkają w kompoście)') });
    var bq = bouquets(st).reduce(function (a, b) { return a + b.have; }, 0);
    if (KC()) out.push({ svg: '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 16 v-7 M15 15 l-5 -6 M15 15 l5 -6" stroke="#4f9f3f" stroke-width="2.4" stroke-linecap="round"/><circle cx="10" cy="8" r="3.6" fill="#f47fb0" stroke="#1d2f6f" stroke-width="1.5"/><circle cx="20" cy="8" r="3.6" fill="#f7d23a" stroke="#1d2f6f" stroke-width="1.5"/><circle cx="15" cy="6" r="3.6" fill="#e2402f" stroke="#1d2f6f" stroke-width="1.5"/><path d="M11 16 h8 q5 4 0 11 h-8 q-5 -7 0 -11 z" fill="#8fc4f0" stroke="#1d2f6f" stroke-width="1.8" stroke-linejoin="round"/></svg>',
      text: bq ? 'Zwierzątka: ' + bq + ' ' + (bq === 1 ? 'bukiet' : bq < 5 ? 'bukiety' : 'bukietów') + ' do wazonu w domku' : 'Zwierzątka: zwiąż bukiet, a postawisz go w wazonie w domku.' });
    return out;
  }

  NG.farma = NG.farma || {};
  NG.farma.linki = {
    CRATE: CRATE, CRATE_N: CRATE_N, PET_BONUS: PET_BONUS, WORM_EVERY: WORM_EVERY, WORM_CAP: WORM_CAP, NAME: NAME,
    cratePlan: cratePlan, crateTake: crateTake, crateGive: crateGive, crateClean: crateClean,
    wormsTick: wormsTick, wormsTake: wormsTake, wormsNext: wormsNext, bouquets: bouquets, vaseTake: vaseTake,
    pantryTag: pantryTag, links: links, itemPic: itemPic, drawVase: drawVase, SVG_LEAF: SVG_LEAF, SVG_WORM: SVG_WORM, SVG_CRATE: SVG_CRATE
  };
})();
