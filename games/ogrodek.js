/*
 * Farma (game id 'ogrodek', save 'naukagry.ogrodek', kept from the Ogródek days so nothing is lost): scenes in a row,
 * Kuchnia (games/farma-kuchnia.js: the farmhouse kitchen left of the garden, opened with a build pack), Ogródek (the
 * garden below; two different flowers in bloom side by side sometimes give a cross-bred seed), Kurnik (games/farma-kury.js: hens lay eggs from the grain of wheat), Łąka (games/
 * farma-krowa.js: hay from the meadow, the cow, the bridge) and Sad (games/farma-sad.js: fruit trees and mushrooms
 * behind the bridge), switched with the arrows at
 * the sides (st.farm.zone, ZONES); a scene opens when the one before it is in use. Orders come from the neighbours at the board (Tablica sąsiadów): the
 * Zwierzątko animals drawn by NG.petArt; every filled request gives the neighbour a point of liking and every new
 * heart (NB_AT) brings a present (free seeds). NG.farmPantry lets Zwierzątko feed the pets from the pantry.
 * Ogródek: a long-running garden. Seeds cost stars (ctx.spend), plants grow in real time (20 min to 3 days),
 * computed from saved timestamps so they grow while the app is closed. A plant only grows on days it was
 * watered (planting day counts). Every finished learning set today (Skarbonka.todayStats().sets) fills one
 * watering can; each can marks today as watered and gives every growing plant +3 h (pl.extra).
 * Guests (snails, weeds -> compost; butterflies -> collection; birds -> free seed) show up every few hours,
 * computed from timestamps. Decorations are bought with stars and dragged around. Harvest -> zielnik,
 * pantry and a small refund; animals at the gate order produce from the pantry for stars.
 * Free seeds from other games arrive through localStorage['naukagry.ogrodek.inbox'] = [{kind, n, from}].
 * Upgrades (Sklep -> Ulepszenia, UPS, st.up): rain barrel (extra water, one can per 6 h up to its size, used when
 * the learning cans are empty), bigger can, compost, up to 3 extra beds, beehive (chance of a double crop), stall.
 * Farma 5 (games/farma-pory.js): seasons from the calendar (every scene's palette and decor, falling snow / leaves /
 * petals), seasonal plants (SEASONAL, in BY, sold only in their season), the season badge and card, the Christmas
 * tree / Easter eggs on the farmyard and the Saturday Targ (ribbons, decorations); none of them pays stars.
 * Farma 6 (games/farma-linki.js): the farm in other games: a crate for the restaurants, compost worms for Wędkarz
 * (st.robaki, shown on the compost chip), bouquets for Zwierzątko's vase; the pantry tab shows where things can go.
 */
(function () {
  'use strict';

  var INK = '#1d2f6f', STAR = '#e3a008', LVL = '#7a4fc4', MUTED = '#5a6690';
  var FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var HOUR = 3600e3;
  var INBOX = 'naukagry.ogrodek.inbox';
  var MAX_PLOTS = 12, MAX_PLOTS_UP = 15;   // 12 from levels, 3 more bought as upgrades
    var MAX_GUESTS = 4, GUEST_EVERY = 2 * HOUR;
  var ORDER_EVERY = 3 * HOUR, ORDER_AFTER = HOUR;
  var MAX_DECO = 12, MAX_SAME = 3;
  // economy (2.42, "uczciwe zamówienia"): a bought seed never pays back more than PAY_MAX (95%) of its price.
  // The harvest gives HARVEST_PCT and an order ORDER_PCT of the seed price, both rounded down (30 + 65 = 95).
  // Produce from free seeds (birds, Trójki, Rury) and the bees' extra crop cost no stars, so it pays no stars
  // either. Orders made before 2.42 (o.old) keep the reward they promised: 80% / 30%, rounded.
  var PAY_MAX = 95, HARVEST_PCT = 30, ORDER_PCT = PAY_MAX - HARVEST_PCT;
  var OLD_PAY = 0.8, OLD_PAY_FREE = 0.3;
  var ORDER_TARGET = [70, 100];   // stars an order is worth (from bought seeds), capped by the number of beds
  // Farma (2.43): pantry things that are not plants. num / den = the stars one piece from bought inputs cost (an egg
  // is one grain, a bought wheat seed gives WHEAT_GRAIN grains), pct = the share of it an order pays (nothing is
  // paid back on the way, so the whole PAY_MAX). From free inputs: no stars.
  var WHEAT_GRAIN = 3;
  // Milk (hay from the meadow) and honey (bees) cost no stars at all: num 0, so they pay only hearts at the board.
  // Fruit, nuts (trees bought once, never paid back) and mushrooms (free) from the orchard are worth 0 ★ too.
  var FARM_ITEMS = { jajko: { n: 'jajko', num: 5, den: WHEAT_GRAIN, pct: PAY_MAX }, mleko: { n: 'mleko', num: 0, den: 1, pct: PAY_MAX }, miod: { n: 'miód', num: 0, den: 1, pct: PAY_MAX },
    jablko: { n: 'jabłko', num: 0, den: 1, pct: PAY_MAX }, gruszka: { n: 'gruszka', num: 0, den: 1, pct: PAY_MAX }, orzechy: { n: 'orzechy', num: 0, den: 1, pct: PAY_MAX }, grzybek: { n: 'grzybek', num: 0, den: 1, pct: PAY_MAX } };
  // neighbours who love what the orchard gives (indices of ANIMALS): they come to ask for it
  var FRUIT_FANS = { jablko: [0], gruszka: [0, 6], orzechy: [2, 4], grzybek: [5] };
  var NB_AT = [0, 2, 5, 9, 14, 20];   // a neighbour's liking points (one per filled request) for 0..5 hearts

  // ---------- upgrades (Sklep -> Ulepszenia): bought once per level with stars, kept forever ----------
  // v: the value at each level (index 0 = not bought yet), price[i]: the cost of level i+1, lv[i]: player level needed
  var RAIN = 6 * HOUR;   // the rain barrel collects one can of water every 6 hours, up to its size
  var UPS = [
    { k: 'tank', n: 'Beczka na deszczówkę', v: [0, 2, 3, 4, 6], price: [400, 750, 1250, 2000], lv: [1, 3, 6, 10],
      say: function (v) { return v ? 'Mieści ' + v + ' ' + plural(v, 'konewkę', 'konewki', 'konewek') + ' wody z deszczu' : 'Zbiera deszcz: konewka co 6 godzin'; },
      more: 'Woda z beczki podlewa, gdy konewka z nauki jest pusta.' },
    { k: 'can', n: 'Duża konewka', v: [3, 4, 5, 6], price: [500, 1000, 1600], lv: [2, 5, 9],
      say: function (v) { return 'Podlewanie: +' + v + ' godz. wzrostu'; } },
    { k: 'comp', n: 'Kompostownik', v: [2, 3, 4], price: [300, 700], lv: [1, 4],
      say: function (v) { return 'Kompost: +' + v + ' godz. wzrostu'; } },
    { k: 'plot', n: 'Nowa grządka', v: [0, 1, 2, 3], price: [750, 1250, 2000], lv: [2, 6, 12],
      say: function (v) { return v ? 'Dodatkowe grządki: ' + v : 'Jeszcze jedna grządka do sadzenia'; } },
    { k: 'bee', n: 'Ul z pszczołami', v: [0, 20, 35, 50], price: [600, 1100, 1750], lv: [3, 7, 12],
      say: function (v) { return v ? 'Szansa na podwójny plon: ' + v + '% · ul mieści ' + (1 + UB.bee.v.indexOf(v)) + ' słoiki miodu' : 'Pszczoły czasem dają podwójny plon'; },
      more: 'Pszczoły robią też miód: słoik co 12 godzin.' },
    { k: 'stall', n: 'Stragan przy bramie', v: [3, 4, 5], price: [500, 1100], lv: [4, 8],
      say: function (v) { return 'Zamówienia naraz: ' + v; } }
  ];
  var UB = {}; UPS.forEach(function (U) { UB[U.k] = U; });

  // upgrade pictures (centre bottom at 0,0, about 80 units tall); fill: 0..1 water in the barrel
  function drawUp(g, k, fill) {
    function o(w) { g.lineWidth = w || 3; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
    function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    if (k === 'tank') {
      var bar = function () { g.beginPath(); g.moveTo(-26, -70); g.quadraticCurveTo(-34, -36, -26, -2); g.lineTo(26, -2); g.quadraticCurveTo(34, -36, 26, -70); g.closePath(); };
      bar(); g.fillStyle = '#b97a3e'; g.fill();
      if (fill > 0) { g.save(); bar(); g.clip(); g.fillStyle = '#6fb7ff'; g.fillRect(-40, -2 - 66 * fill, 80, 66 * fill); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-40, -2 - 66 * fill, 80, 3); g.restore(); }
      g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = 2; [-13, 0, 13].forEach(function (x) { g.beginPath(); g.moveTo(x * 1.05, -69); g.quadraticCurveTo(x * 1.3, -36, x * 1.05, -3); g.stroke(); });
      bar(); o();
      [-60, -14].forEach(function (y) { g.beginPath(); g.moveTo(-29, y); g.quadraticCurveTo(0, y + 4, 29, y); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#8e9bb8'; g.stroke(); });
      g.beginPath(); g.ellipse(0, -70, 26, 6, 0, 0, Math.PI * 2); g.fillStyle = fill >= 0.98 ? '#6fb7ff' : '#7a4f28'; g.fill(); o(2.5);
      // a drip from the gutter
      g.beginPath(); g.moveTo(6, -92); g.quadraticCurveTo(12, -82, 6, -78); g.quadraticCurveTo(0, -82, 6, -92); g.fillStyle = '#6fb7ff'; g.fill(); o(2);
    } else if (k === 'can') {
      g.beginPath(); g.moveTo(14, -40); g.lineTo(44, -66); o(9); g.beginPath(); g.moveTo(14, -40); g.lineTo(44, -66); g.lineWidth = 5; g.strokeStyle = '#3f86d8'; g.stroke();
      g.beginPath(); g.ellipse(46, -68, 7, 4, -0.7, 0, Math.PI * 2); g.fillStyle = '#9fd4f5'; g.fill(); o(2.5);
      rr(-30, -58, 50, 56, 10); g.fillStyle = '#3f86d8'; g.fill(); o();
      g.beginPath(); g.arc(-6, -58, 18, Math.PI, 0); o(6); g.beginPath(); g.arc(-6, -58, 18, Math.PI, 0); g.lineWidth = 3; g.strokeStyle = '#3f86d8'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.5)'; rr(-24, -50, 8, 36, 4); g.fill();
      g.fillStyle = '#fff'; g.font = '22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', -4, -28);
    } else if (k === 'comp') {
      rr(-34, -54, 68, 52, 6); g.fillStyle = '#8a5a33'; g.fill(); o();
      g.strokeStyle = '#5e3b22'; g.lineWidth = 2.5; [-38, -22].forEach(function (y) { g.beginPath(); g.moveTo(-32, y); g.lineTo(32, y); g.stroke(); });
      [[-20, -60, '#5cbc4b'], [0, -66, '#8fd06b'], [18, -60, '#5cbc4b']].forEach(function (l) { g.beginPath(); g.ellipse(l[0], l[1], 10, 6, l[0] * 0.03, 0, Math.PI * 2); g.fillStyle = l[2]; g.fill(); o(2); });
      g.beginPath(); g.arc(-4, -58, 6, 0, Math.PI * 2); g.fillStyle = '#e2533f'; g.fill(); o(2);
    } else if (k === 'plot') {
      g.beginPath(); g.ellipse(0, -14, 40, 13, 0, 0, Math.PI * 2); g.fillStyle = '#8a5a33'; g.fill(); o();
      g.strokeStyle = '#6e4527'; g.lineWidth = 2; [-20, 0, 20].forEach(function (x) { g.beginPath(); g.moveTo(x - 8, -14); g.lineTo(x + 8, -14); g.stroke(); });
      g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(-2, -40, 0, -48); o(4); g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(-2, -40, 0, -48); g.lineWidth = 2; g.strokeStyle = '#5cbc4b'; g.stroke();
      [[-1, -0.5], [1, 0.5]].forEach(function (l) { g.beginPath(); g.ellipse(l[0] * 10, -46, 10, 5, l[1], 0, Math.PI * 2); g.fillStyle = '#8fd06b'; g.fill(); o(2); });
      g.beginPath(); g.arc(30, -56, 12, 0, Math.PI * 2); g.fillStyle = '#e3a008'; g.fill(); o(2.5);
      g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', 30, -55);
    } else if (k === 'bee') {
      g.beginPath(); g.moveTo(-28, -2); g.lineTo(28, -2); g.lineTo(26, -20); g.quadraticCurveTo(30, -36, 18, -50); g.quadraticCurveTo(8, -66, 0, -66); g.quadraticCurveTo(-8, -66, -18, -50); g.quadraticCurveTo(-30, -36, -26, -20); g.closePath();
      g.fillStyle = '#f5c330'; g.fill(); o();
      g.strokeStyle = '#c98a10'; g.lineWidth = 3; [-18, -34, -50].forEach(function (y) { g.beginPath(); g.moveTo(-26, y); g.lineTo(26, y); g.stroke(); });
      g.beginPath(); g.ellipse(0, -14, 7, 8, 0, 0, Math.PI * 2); g.fillStyle = '#5e3b22'; g.fill(); o(2);
      [[30, -62], [-34, -48]].forEach(function (b) {
        g.beginPath(); g.ellipse(b[0], b[1] - 7, 6, 4, 0.4, 0, Math.PI * 2); g.ellipse(b[0] + 5, b[1] - 6, 5, 3.5, -0.3, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); o(1.5);
        g.beginPath(); g.ellipse(b[0], b[1], 8, 6, 0, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); o(2);
        g.beginPath(); g.moveTo(b[0] - 2, b[1] - 5.5); g.lineTo(b[0] - 2, b[1] + 5.5); g.moveTo(b[0] + 3, b[1] - 5); g.lineTo(b[0] + 3, b[1] + 5); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      });
    } else if (k === 'stall') {
      [-30, 30].forEach(function (x) { rr(x - 3, -66, 6, 64, 2); g.fillStyle = '#c98b4f'; g.fill(); o(2); });
      for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-38 + i * 15.2, -62); g.lineTo(-38 + (i + 1) * 15.2, -62); g.lineTo(-38 + (i + 1) * 15.2, -50); g.quadraticCurveTo(-38 + (i + 0.5) * 15.2, -44, -38 + i * 15.2, -50); g.closePath(); g.fillStyle = i % 2 ? '#fff' : '#e2533f'; g.fill(); o(2); }
      g.beginPath(); g.moveTo(-40, -62); g.lineTo(0, -80); g.lineTo(40, -62); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); o(2.5);
      rr(-36, -30, 72, 28, 4); g.fillStyle = '#e9b97a'; g.fill(); o();
      [[-20, '#e2402f'], [-4, '#f08a24'], [12, '#74c94e'], [26, '#8657c9']].forEach(function (f) { g.beginPath(); g.arc(f[0], -34, 6.5, 0, Math.PI * 2); g.fillStyle = f[1]; g.fill(); o(2); });
    }
  }
  var upCache = {};
  function upUrl(k, size) {
    var key = k + size;
    if (upCache[key]) return upCache[key];
    var d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas'); c.width = Math.round(size * d); c.height = Math.round(size * d);
    var g = c.getContext('2d'); g.scale(d, d); g.translate(size / 2, size * 0.92); g.scale(size / 100, size / 100); drawUp(g, k, 0.7);
    return (upCache[key] = c.toDataURL());
  }
  function plural(n, one, few, many) {
    if (n === 1) return one;
    var d = n % 10, dd = n % 100;
    return d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
  }

  // ---------- catalogue ----------
  // h: hours of watered growth needed. type: drawing archetype.
  var PLANTS = [
    { k: 'rzezucha', n: 'rzeżucha', lv: 1, price: 15, h: 1 / 3, type: 'cress', fast: 1 },
    { k: 'szczypiorek', n: 'szczypiorek', lv: 1, price: 20, h: 1, type: 'chives', pc: '#c58ae0', fast: 1 },
    { k: 'rzodkiewka', n: 'rzodkiewka', lv: 1, price: 25, h: 2, type: 'root', shape: 'round', fc: '#e2405a', fast: 1 },
    { k: 'pszenica', n: 'pszenica', lv: 1, price: 5, h: 4, type: 'wheat', feed: WHEAT_GRAIN },   // grain for the hens, not an order
    { k: 'slonecznik', n: 'słonecznik', lv: 1, price: 5, pet: 1, h: 24, type: 'flower', head: 'sun', tall: 1, pc: '#f7c51e', cc: '#8a5428' },
    { k: 'marchewka', n: 'marchewka', lv: 2, price: 5, pet: 1, h: 24, type: 'root', shape: 'long', fc: '#f08a24' },
    { k: 'kwiatek', n: 'kwiatek', lv: 3, price: 35, h: 30, type: 'flower', head: 'round', tall: 0.55, pc: '#f47fb0', cc: '#f7d23a' },
    { k: 'salata', n: 'sałata', lv: 4, price: 5, pet: 1, h: 30, type: 'leafy' },
    { k: 'pomidor', n: 'pomidor', lv: 5, price: 45, h: 48, type: 'bush', fruit: 'round', fc: '#e2402f', fl: '#f7d23a' },
    { k: 'truskawka', n: 'truskawka', lv: 6, price: 45, h: 40, type: 'low', fc: '#e8344a' },
    { k: 'tulipan', n: 'tulipan', lv: 7, price: 40, h: 36, type: 'flower', head: 'cup', tall: 0.7, pc: '#ec4f7a' },
    { k: 'kukurydza', n: 'kukurydza', lv: 8, price: 50, h: 54, type: 'corn' },
    { k: 'groszek', n: 'groszek', lv: 9, price: 45, h: 42, type: 'bush', fruit: 'pod', fc: '#74c94e', fl: '#ffffff' },
    { k: 'winogrono', n: 'winogrono', lv: 10, price: 5, pet: 1, h: 60, type: 'vine', fruit: 'grapes', fc: '#8657c9', fl: '#c8e07a' },
    { k: 'dynia', n: 'dynia', lv: 11, price: 60, h: 60, type: 'pumpkin', fc: '#f08a24' },
    { k: 'papryka', n: 'papryka', lv: 12, price: 55, h: 48, type: 'bush', fruit: 'pepper', fc: '#f6c21b', fl: '#ffffff' },
    { k: 'lawenda', n: 'lawenda', lv: 13, price: 55, h: 42, type: 'spike', pc: '#9a72d8' },
    { k: 'ogorek', n: 'ogórek', lv: 14, price: 50, h: 44, type: 'vine', fruit: 'cucumber', fc: '#3f9a45', fl: '#f7d23a' },
    { k: 'mak', n: 'mak', lv: 15, price: 60, h: 48, type: 'flower', head: 'poppy', tall: 0.8, pc: '#e23a2f', cc: '#2a2333' },
    { k: 'baklazan', n: 'bakłażan', lv: 16, price: 60, h: 54, type: 'bush', fruit: 'eggplant', fc: '#6a3d9a', fl: '#c9a6f0' },
    { k: 'roza', n: 'róża', lv: 17, price: 70, h: 60, type: 'flower', head: 'rose', tall: 0.85, pc: '#e0315b', rare: 1 },
    { k: 'lilia', n: 'lilia', lv: 18, price: 70, h: 66, type: 'flower', head: 'lily', tall: 0.9, pc: '#fde3ef', cc: '#f08a24', rare: 1 },
    { k: 'storczyk', n: 'storczyk', lv: 19, price: 75, h: 72, type: 'orchid', pc: '#d77be0', rare: 1 },
    { k: 'teczowy', n: 'tęczowy kwiat', lv: 20, price: 75, h: 72, type: 'flower', head: 'rainbow', tall: 0.9, rare: 1 }
  ];
  var BY = {};
  PLANTS.forEach(function (p) { BY[p.k] = p; });
  FARM_ITEMS.jajko.num = BY.pszenica.price;
  // Farma 4 (games/farma-kuchnia.js, loaded before this file): the cross-bred flowers are plants too (BY, not PLANTS:
  // never in the shop): the base flower's shape and growth with their own colours, always from free seeds (price 0)
  var KC0 = NG.farma && NG.farma.kuchnia, HYBRIDS = [];
  if (KC0) KC0.HYBRIDS.forEach(function (Hy) {
    var B = BY[Hy.base]; if (!B) return;
    var P = {}; for (var x in B) P[x] = B[x];
    P.k = Hy.k; P.n = Hy.n; P.price = 0; P.hyb = 1; P.base = Hy.base; P.pa = Hy.pa; P.rare = 0; P.pet = 0; P.pc = Hy.pc || B.pc;
    HYBRIDS.push(P); BY[P.k] = P;
  });
  // Farma 5 (games/farma-pory.js, loaded before this file): the seasonal plants are plants too (BY, SEASONAL), sold
  // only in their season, with the same seed rules; pumpkins get a weight at the harvest (for the Targ's contest)
  var PO = NG.farma && NG.farma.pory, SEASONAL = [];
  if (PO) PO.PLANTS.forEach(function (S0) { var P = {}; for (var x in S0) P[x] = S0[x]; SEASONAL.push(P); BY[P.k] = P; });
  BY.dynia.pump = 1;
  // Farma 6 (games/farma-linki.js, loaded before this file): links to Restauracje, Wędkarz and Zwierzątka
  var LK = NG.farma && NG.farma.linki;
  var FROM = { trojki: 'z Grządkowych trójek', 'Grządkowe trójki': 'z Grządkowych trójek', rury: 'z Rur do ogródka', 'Rury do ogródka': 'z Rur do ogródka' };

  // ---------- dates ----------
  function dstr(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return dstr(new Date()); }
  var dayCache = {};
  function dayRange(s) {
    var r = dayCache[s];
    if (!r) { var p = s.split('-'); r = dayCache[s] = [new Date(+p[0], p[1] - 1, +p[2]).getTime(), new Date(+p[0], p[1] - 1, +p[2] + 1).getTime()]; }
    return r;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hexMix(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    var g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    var bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }

  // ---------- plant drawing (units: plant max height ~100, base at 0,0, up is -y) ----------
  var G, U, D, LEAF, LEAF2, STEMC, TT;
  function path(fn, fill, noStroke) {
    G.beginPath(); fn();
    if (fill) { G.fillStyle = fill; G.fill(); }
    if (!noStroke) { G.lineWidth = U; G.strokeStyle = INK; G.stroke(); }
  }
  function circ(x, y, r, fill, ns) { path(function () { G.arc(x, y, r, 0, Math.PI * 2); }, fill, ns); }
  function ell(x, y, rx, ry, rot, fill, ns) { path(function () { G.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }, fill, ns); }
  function shine(x, y, r) { G.beginPath(); G.arc(x, y, r, 0, Math.PI * 2); G.fillStyle = 'rgba(255,255,255,.55)'; G.fill(); }
  function leaf(x, y, ang, len, wid, fill) {
    G.save(); G.translate(x, y); G.rotate(ang);
    path(function () { G.moveTo(0, 0); G.quadraticCurveTo(len * 0.45, -wid, len, 0); G.quadraticCurveTo(len * 0.45, wid, 0, 0); }, fill);
    G.beginPath(); G.moveTo(len * 0.12, 0); G.lineTo(len * 0.78, 0);
    G.strokeStyle = 'rgba(255,255,255,.45)'; G.lineWidth = U * 0.8; G.stroke();
    G.restore();
  }
  function softLeaf(x, y, ang, len, wid, fill) {
    G.save(); G.translate(x, y); G.rotate(ang);
    G.beginPath(); G.moveTo(0, 0); G.quadraticCurveTo(len * 0.45, -wid, len, 0); G.quadraticCurveTo(len * 0.45, wid, 0, 0);
    G.fillStyle = fill; G.fill(); G.lineWidth = U * 0.7; G.strokeStyle = '#2f7a34'; G.stroke();
    G.restore();
  }
  function bead(x, y, r, fill, edge) { G.beginPath(); G.arc(x, y, r, 0, Math.PI * 2); G.fillStyle = fill; G.fill(); G.lineWidth = U * 0.7; G.strokeStyle = edge; G.stroke(); }
  function stem(x0, y0, cx, cy, x1, y1, w, col) {
    G.lineCap = 'round';
    G.beginPath(); G.moveTo(x0, y0); G.quadraticCurveTo(cx, cy, x1, y1);
    G.strokeStyle = INK; G.lineWidth = w + U * 2; G.stroke();
    G.strokeStyle = col || STEMC; G.lineWidth = w; G.stroke();
  }
  function qpt(x0, y0, cx, cy, x1, y1, t) { var a = 1 - t; return [a * a * x0 + 2 * a * t * cx + t * t * x1, a * a * y0 + 2 * a * t * cy + t * t * y1]; }
  function dl(ang) { return ang + D * 0.6 * (Math.cos(ang) >= 0 ? 1 : -1); }
  function star5(x, y, r, fill) {
    path(function () {
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; G.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      G.closePath();
    }, fill);
  }
  function smallFlower(x, y, r, fill) {
    for (var i = 0; i < 5; i++) { var a = i * Math.PI * 2 / 5; circ(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, fill); }
    circ(x, y, r * 0.4, '#f7d23a');
  }
  function face(x, y, s) {
    G.fillStyle = INK;
    G.beginPath(); G.arc(x - 3 * s, y - 1 * s, 1.3 * s, 0, 7); G.arc(x + 3 * s, y - 1 * s, 1.3 * s, 0, 7); G.fill();
    G.beginPath(); G.lineWidth = U; G.strokeStyle = INK;
    if (D > 0.3) G.arc(x, y + 4.5 * s, 2.6 * s, -Math.PI * 0.85, -Math.PI * 0.15);
    else G.arc(x, y + 1.2 * s, 2.6 * s, Math.PI * 0.15, Math.PI * 0.85);
    G.stroke();
    G.fillStyle = 'rgba(240,110,130,.45)';
    G.beginPath(); G.arc(x - 5 * s, y + 2 * s, 1.5 * s, 0, 7); G.arc(x + 5 * s, y + 2 * s, 1.5 * s, 0, 7); G.fill();
  }

  function seedStage(f) {
    ell(0, 0, 11, 4.5, 0, '#6e4527', true);
    G.save(); G.translate(0, -1.5 - f * 1.5); G.rotate(-0.3 + Math.sin(TT * 2) * 0.05 * f);
    ell(0, 0, 4.5, 3, 0, '#d9b07a');
    if (f > 0.6) { G.beginPath(); G.moveTo(-1, -2.5); G.lineTo(0.5, -0.5); G.lineTo(-0.5, 1); G.strokeStyle = INK; G.lineWidth = U * 0.8; G.stroke(); }
    G.restore();
  }
  function sprout(f) {
    var h = 8 + 16 * f, tx = D * h * 0.4, ty = -h * (1 - 0.2 * D);
    stem(0, 0, 0, -h * 0.5, tx, ty, 2.4);
    var L = 7 + 6 * f;
    leaf(tx, ty, dl(-Math.PI * 0.86), L, 4.5, LEAF);
    leaf(tx, ty, dl(-Math.PI * 0.14), L, 4.5, LEAF2);
  }

  function fruitAt(kind, x, y, s, col) {
    G.save(); G.translate(x, y); G.scale(s, s);
    if (kind === 'round') {
      circ(0, 7, 7, col); shine(-2.5, 4.5, 1.8);
      star5(0, 0.8, 3.2, '#3f9a3f');
    } else if (kind === 'pod') {
      ell(0, 9, 3.6, 9.5, 0.15, col);
      G.fillStyle = 'rgba(29,47,111,.18)'; [3, 8, 13].forEach(function (yy) { G.beginPath(); G.arc(0.2 + yy * 0.12, yy + 1, 1.8, 0, 7); G.fill(); });
    } else if (kind === 'pepper') {
      path(function () { G.moveTo(-6, 2); G.quadraticCurveTo(-8.5, 14, -2.5, 16); G.quadraticCurveTo(0, 13.5, 2.5, 16); G.quadraticCurveTo(8.5, 14, 6, 2); G.quadraticCurveTo(0, -1, -6, 2); }, col);
      shine(-3, 6, 1.6);
      path(function () { G.moveTo(-3, 2); G.lineTo(3, 2); G.lineTo(0, -3); G.closePath(); }, '#3f9a3f');
    } else if (kind === 'eggplant') {
      ell(0, 12, 6, 11, 0.12, col); shine(-2.5, 8, 1.6);
      star5(0, 2, 4, '#3f9a3f');
    } else if (kind === 'berry') {
      path(function () { G.moveTo(0, 13); G.quadraticCurveTo(-8, 6, -5.5, 1.5); G.quadraticCurveTo(0, -1, 5.5, 1.5); G.quadraticCurveTo(8, 6, 0, 13); }, col);
      G.fillStyle = '#ffe58a'; [[-2.5, 4], [2.5, 4], [0, 7], [-3, 8.5], [3, 8.5], [0, 10.5]].forEach(function (p) { G.beginPath(); G.arc(p[0], p[1], 0.8, 0, 7); G.fill(); });
      star5(0, 1, 3.4, '#3f9a3f');
    } else if (kind === 'cucumber') {
      ell(0, 11, 3.8, 11, 0.1, col);
      G.fillStyle = 'rgba(255,255,255,.5)'; [[-1, 5], [1.2, 9], [-1, 13], [1, 17]].forEach(function (p) { G.beginPath(); G.arc(p[0], p[1], 0.8, 0, 7); G.fill(); });
    } else if (kind === 'grapes') {
      var rows = [4, 3, 3, 2, 1], yy = 3;
      rows.forEach(function (n, ri) { for (var i = 0; i < n; i++) { var xx = (i - (n - 1) / 2) * 5.6; circ(xx, yy, 3.3, col); shine(xx - 1, yy - 1.2, 0.9); } yy += 4.6; void ri; });
      path(function () { G.moveTo(0, 0); G.lineTo(0, -3); }, null);
    }
    G.restore();
  }
  // green unripe fruit for the bud stage
  function unripe(kind, x, y, s) { fruitAt(kind, x, y, s * 0.55, kind === 'eggplant' ? '#9bd27a' : '#8fd06b'); }

  var TYPES = {
    root: function (P, p, sz, bud, ready) {
      var r = ready ? 1 : bud >= 0 ? 0.15 + bud * 0.55 : 0;
      var top = 0;
      if (r > 0) {
        if (P.shape === 'round') {
          var rr = 4 + 10 * r;
          ell(0, -rr * 0.55, rr, rr * 0.88, 0, P.fc); shine(-rr * 0.35, -rr * 0.85, rr * 0.18);
          path(function () { G.moveTo(-rr * 0.3, rr * 0.25); G.quadraticCurveTo(0, rr * 0.5, rr * 0.3, rr * 0.25); }, '#fff', true);
          top = -rr * 1.3;
        } else {
          var w = 3.5 + 5 * r, hh = 3 + 9 * r;
          path(function () { G.moveTo(-w, 1); G.lineTo(-w * 0.95, -hh + w * 0.6); G.quadraticCurveTo(0, -hh - w * 0.5, w * 0.95, -hh + w * 0.6); G.lineTo(w, 1); G.closePath(); }, P.fc);
          G.strokeStyle = 'rgba(29,47,111,.35)'; G.lineWidth = U * 0.8;
          for (var i = 1; i < 3; i++) { G.beginPath(); G.moveTo(-w * 0.7, -hh * i / 3); G.lineTo(-w * 0.15, -hh * i / 3 + 1); G.stroke(); }
          top = -hh;
        }
      }
      var n = 5, L = 18 + 26 * sz;
      for (var j = 0; j < n; j++) {
        var a = -Math.PI / 2 + (j - (n - 1) / 2) * 0.36, len = L * (j % 2 ? 0.82 : 1), col = j % 2 ? LEAF2 : LEAF;
        var sway = Math.sin(TT * 1.6 + j) * 0.04;
        if (P.shape === 'long') {
          var aa = dl(a) + sway, ex = Math.cos(aa) * len, ey = top + Math.sin(aa) * len;
          stem(0, top, ex * 0.5, top + (ey - top) * 0.5, ex, ey, 1.6, col);
          for (var t = 0.4; t < 1; t += 0.28) { var px = ex * t, py = top + (ey - top) * t; softLeaf(px, py, aa - 0.8, 6 * sz + 3, 2.8, col); softLeaf(px, py, aa + 0.8, 6 * sz + 3, 2.8, col); }
          softLeaf(ex, ey, aa, 6 * sz + 3, 3, col);
        } else leaf(0, top, dl(a) + sway, len, 6 + 3 * sz, col);
      }
    },
    flower: function (P, p, sz, bud, ready) {
      var Ht = (34 + 54 * (P.tall || 0.7)) * sz;
      var tx = D * Ht * 0.3, ty = -Ht * (1 - 0.2 * D), cx = D * Ht * 0.05, cy = -Ht * 0.55;
      stem(0, 0, cx, cy, tx, ty, 3);
      var big = P.head === 'sun' ? 1.35 : 1;
      var p1 = qpt(0, 0, cx, cy, tx, ty, 0.3), p2 = qpt(0, 0, cx, cy, tx, ty, 0.52);
      leaf(p1[0], p1[1], dl(-0.45) + Math.sin(TT * 1.5) * 0.05, (12 + 10 * sz) * big, 6 * big, LEAF);
      leaf(p2[0], p2[1], dl(-Math.PI + 0.5) + Math.sin(TT * 1.5 + 1) * 0.05, (11 + 9 * sz) * big, 5.5 * big, LEAF2);
      G.save(); G.translate(tx, ty); G.rotate(D * 0.9 + Math.sin(TT * 1.2) * 0.04);
      if (ready) flowerHead(P);
      else if (bud >= 0) {
        var s = 3.5 + 5 * bud;
        path(function () { G.moveTo(0, 2); G.quadraticCurveTo(-s, -s * 0.6, 0, -s * 1.8); G.quadraticCurveTo(s, -s * 0.6, 0, 2); }, bud > 0.45 ? hexMix('#7cc95a', P.pc || '#f47fb0', (bud - 0.45) * 1.6) : '#7cc95a');
        leaf(0, 1, -Math.PI * 0.75, s * 0.9, 2, LEAF2); leaf(0, 1, -Math.PI * 0.25, s * 0.9, 2, LEAF2);
      }
      G.restore();
    },
    spike: function (P, p, sz, bud, ready) {
      for (var b = 0; b < 4; b++) leaf(0, 0, dl(-Math.PI / 2 + (b - 1.5) * 0.55), 12 + 8 * sz, 2.6, b % 2 ? LEAF2 : '#7fae8a');
      for (var i = 0; i < 5; i++) {
        var a = (i - 2) * 0.16 + Math.sin(TT * 1.4 + i) * 0.03, Ht = (40 + 26 * sz) * (i % 2 ? 0.86 : 1);
        var tx = Math.sin(a) * Ht + D * Ht * 0.3, ty = -Math.cos(a) * Ht * (1 - 0.2 * D);
        stem(0, 0, tx * 0.3, ty * 0.5, tx, ty, 1.6, '#6f9a6a');
        if (bud >= 0 || ready) {
          var col = ready ? P.pc : hexMix('#a3b89b', P.pc, bud * 0.7), n = ready ? 7 : 3 + Math.floor(bud * 4);
          for (var j = 0; j < n; j++) {
            var t = 1 - j * 0.07, px = tx * 0.3 * 2 * (1 - t) * t + tx * t * t, py = ty * 0.5 * 2 * (1 - t) * t + ty * t * t;
            bead(px + (j % 2 ? 1.8 : -1.8), py, ready ? 2.5 : 1.8, col, ready ? '#5b3f9a' : '#6f8a68');
          }
        }
      }
    },
    leafy: function (P, p, sz, bud, ready) {
      var n = 7, L = 16 + 16 * sz;
      for (var i = 0; i < n; i++) {
        var a = -Math.PI + (i + 0.5) * Math.PI / n, col = P.kale ? (i % 2 ? '#4f7a63' : '#6f9a7a') : i % 2 ? '#5fb34a' : '#7cc95a';
        leaf(0, -1, dl(a) + Math.sin(TT * 1.3 + i) * 0.03, L * (Math.abs(i - 3) === 3 ? 0.8 : 1), 9 + 5 * sz, D ? hexMix(col, '#b5a957', D * 0.45) : col);
      }
      if (P.kale) {
        // kale: no head, frilly upright leaves with a purple tint
        if (bud >= 0 || ready) { var r0 = ready ? 1 : 0.45 + bud * 0.5; for (var j = 0; j < 5; j++) leaf(0, -2, dl(-Math.PI / 2 + (j - 2) * 0.42) + Math.sin(TT * 1.2 + j) * 0.03, (22 + 8 * (j % 2)) * r0, 7.5, j % 2 ? '#7a5aa8' : '#5f8f6c'); }
        return;
      }
      if (bud >= 0 || ready) {
        var r = (ready ? 1 : 0.4 + bud * 0.5) * (P.hc ? 1.25 : 1), hc = P.hc || '#c3ea8e';
        ell(0, -10 * r - 3, 12 * r + 2, 10 * r + 2, 0, D ? hexMix(hc, '#d8cf8a', D * 0.45) : hc);
        G.strokeStyle = 'rgba(63,154,63,.7)'; G.lineWidth = U;
        G.beginPath(); G.arc(-3 * r, -10 * r - 3, 6 * r, -2.4, -0.6); G.stroke();
        G.beginPath(); G.arc(3 * r, -8 * r - 2, 5 * r, -2.2, -0.4); G.stroke();
        if (ready) { leaf(-2, -2, dl(-Math.PI * 0.8), 18, 9, '#93d66a'); leaf(2, -2, dl(-Math.PI * 0.2), 18, 9, '#93d66a'); }
      }
    },
    bush: function (P, p, sz, bud, ready) {
      var Ht = 60 * sz, tx = D * Ht * 0.25, ty = -Ht * (1 - 0.15 * D), cx = 3, cy = -Ht * 0.5;
      stem(0, 0, cx, cy, tx, ty, 3);
      var spots = [[0.28, 1], [0.45, -1], [0.62, 1], [0.8, -1], [0.95, 1]];
      var fruits = [];
      spots.forEach(function (s, i) {
        var pt = qpt(0, 0, cx, cy, tx, ty, s[0]), side = s[1], sw = Math.sin(TT * 1.4 + i) * 0.05;
        var bx = pt[0] + side * (8 + 6 * sz), by = pt[1] - 3;
        stem(pt[0], pt[1], pt[0] + side * 4, pt[1] - 4, bx, by, 1.8);
        leaf(bx, by, dl(side > 0 ? -0.35 : -Math.PI + 0.35) + sw, 10 + 7 * sz, 5, i % 2 ? LEAF2 : LEAF);
        if (i < 4) fruits.push([pt[0] + side * (5 + 4 * sz), pt[1] + 1]);
      });
      leaf(tx, ty, dl(-Math.PI / 2) + Math.sin(TT * 1.4) * 0.05, 9 + 4 * sz, 4.5, LEAF);
      var cnt = { round: 4, pod: 4, pepper: 3, eggplant: 2 }[P.fruit] || 3;
      var order = P.fruit === 'eggplant' ? [0, 2] : P.fruit === 'pepper' ? [0, 1, 2] : [0, 1, 2, 3];
      order.slice(0, cnt).forEach(function (fi) {
        var f = fruits[fi]; if (!f) return;
        if (ready) fruitAt(P.fruit, f[0], f[1], P.fruit === 'eggplant' ? 1.05 : 0.95, P.fc);
        else if (bud >= 0) { if (bud < 0.5) smallFlower(f[0], f[1] + 2, 2 + bud * 3, P.fl); else unripe(P.fruit, f[0], f[1], 0.6 + bud * 0.5); }
      });
    },
    low: function (P, p, sz, bud, ready) {
      var stalks = [-2.3, -1.6, -1.15, -0.5];
      stalks.forEach(function (a0, i) {
        var a = dl(a0 + (a0 < -1.57 ? 0 : 0)) + Math.sin(TT * 1.5 + i) * 0.04, L = 14 + 14 * sz;
        var ex = Math.cos(a) * L, ey = Math.sin(a) * L;
        stem(0, 0, ex * 0.4, ey * 0.7, ex, ey, 1.6);
        [-0.7, 0, 0.7].forEach(function (o, j) { ell(ex + Math.cos(a + o) * 4.5, ey + Math.sin(a + o) * 4.5, 5 + 2 * sz, 3.5 + 1.5 * sz, a + o, j === 1 ? LEAF : LEAF2); });
      });
      var spots = [[-15, -6], [13, -5], [2, -14]];
      spots.forEach(function (s) {
        if (ready) fruitAt('berry', s[0], s[1], 1, P.fc);
        else if (bud >= 0) { if (bud < 0.5) smallFlower(s[0], s[1] + 3, 3 + bud * 2, '#ffffff'); else unripe('berry', s[0], s[1] + 2, 1); }
      });
    },
    vine: function (P, p, sz, bud, ready) {
      var poleH = 74;
      path(function () { G.rect(-2, -poleH, 4, poleH + 2); }, '#c98b4f');
      var Ht = poleH * (0.25 + 0.75 * sz);
      G.lineCap = 'round';
      G.beginPath(); G.moveTo(0, 0);
      for (var y = 0; y <= Ht; y += 3) G.lineTo(Math.sin(y * 0.18) * 5 + D * y * 0.1, -y);
      G.strokeStyle = INK; G.lineWidth = 2.6 + U * 2; G.stroke(); G.strokeStyle = STEMC; G.lineWidth = 2.6; G.stroke();
      var n = Math.floor(2 + 5 * sz);
      for (var i = 0; i < n; i++) {
        var yy = Ht * (i + 0.6) / (n + 0.2), side = i % 2 ? -1 : 1, xx = Math.sin(yy * 0.18) * 5;
        var a = dl(side > 0 ? -0.25 : -Math.PI + 0.25) + Math.sin(TT * 1.3 + i) * 0.05;
        leaf(xx, -yy, a, 12 + 5 * sz, 7, i % 2 ? LEAF2 : LEAF);
      }
      var spots = P.fruit === 'grapes' ? [[11, 0.5], [-11, 0.78]] : [[10, 0.35], [-10, 0.6], [9, 0.85]];
      spots.forEach(function (s) {
        var yy = -Ht * s[1], xx = s[0];
        if (ready) fruitAt(P.fruit, xx, yy, 1, P.fc);
        else if (bud >= 0) { if (bud < 0.5) smallFlower(xx, yy + 2, 2.5 + bud * 2, P.fl); else unripe(P.fruit, xx, yy, 1); }
      });
    },
    corn: function (P, p, sz, bud, ready) {
      var Ht = 92 * sz, tx = D * Ht * 0.2, ty = -Ht * (1 - 0.12 * D);
      stem(0, 0, 0, -Ht * 0.5, tx, ty, 4.4, '#79b84d');
      [0.18, 0.34, 0.5, 0.66, 0.8].forEach(function (t, i) {
        var pt = qpt(0, 0, 0, -Ht * 0.5, tx, ty, t), side = i % 2 ? -1 : 1, L = (26 - i * 2) * (0.6 + 0.4 * sz);
        G.save(); G.translate(pt[0], pt[1]);
        var a = dl(side > 0 ? -0.55 : -Math.PI + 0.55) + Math.sin(TT * 1.3 + i) * 0.05;
        G.rotate(a);
        path(function () { G.moveTo(0, -1.5); G.quadraticCurveTo(L * 0.5, -6, L, 4 + D * 4); G.quadraticCurveTo(L * 0.5, -1, 0, 2); G.closePath(); }, i % 2 ? LEAF2 : LEAF);
        G.restore();
      });
      if (bud >= 0 || ready) {
        G.strokeStyle = '#c9a23a'; G.lineWidth = 1.4; G.lineCap = 'round';
        for (var j = -2; j <= 2; j++) { G.beginPath(); G.moveTo(tx, ty); G.quadraticCurveTo(tx + j * 3, ty - 6, tx + j * 4.5, ty - 4 + Math.abs(j) * 2); G.stroke(); }
        var cobs = ready ? [[0.45, 1], [0.6, -1]] : bud > 0.5 ? [[0.45, 1]] : [];
        cobs.forEach(function (c) {
          var pt = qpt(0, 0, 0, -Ht * 0.5, tx, ty, c[0]), s = ready ? 1 : 0.6;
          G.save(); G.translate(pt[0] + c[1] * 4, pt[1]); G.rotate(c[1] * 0.45); G.scale(s, s);
          ell(0, -9, 4.5, 10, 0, ready ? '#f7d23a' : '#cfe68a');
          if (ready) { G.fillStyle = 'rgba(200,140,20,.45)'; for (var yy = -16; yy < -2; yy += 3) for (var xx = -2.4; xx <= 2.4; xx += 2.4) { G.beginPath(); G.arc(xx, yy, 0.8, 0, 7); G.fill(); } }
          leaf(0, 1, -Math.PI / 2 - 0.35, 14, 3.5, '#8fcf62'); leaf(0, 1, -Math.PI / 2 + 0.35, 14, 3.5, '#6fb84f');
          G.restore();
        });
      }
    },
    pumpkin: function (P, p, sz, bud, ready) {
      G.lineCap = 'round';
      G.beginPath(); G.moveTo(-26 * sz, -2); G.quadraticCurveTo(0, -8, 26 * sz, -2);
      G.strokeStyle = INK; G.lineWidth = 2.4 + U * 2; G.stroke(); G.strokeStyle = STEMC; G.lineWidth = 2.4; G.stroke();
      var lv = [[-20, -12, -0.5], [18, -14, 0.4], [-2, -22, 0]];
      lv.forEach(function (l, i) {
        var s = 0.55 + 0.45 * sz, x = l[0] * s, y = l[1] * s * (1 - D * 0.3);
        stem(l[0] * s * 0.5, -2, l[0] * s * 0.6, y * 0.5, x, y + 6, 1.6);
        G.save(); G.translate(x, y); G.rotate(l[2] + D * (l[0] < 0 ? -0.4 : 0.4) + Math.sin(TT * 1.3 + i) * 0.04);
        var c = i === 2 ? LEAF : LEAF2;
        circ(-5 * s, 0, 7 * s, c); circ(5 * s, 0, 7 * s, c); circ(0, -4 * s, 7.5 * s, c);
        G.restore();
      });
      if (ready) {
        // a giant pumpkin is drawn bigger (scaled around its base), a watermelon striped
        var x0 = 4, y0 = -11, gs = P.giant ? 1.6 : 1, U0 = U;
        G.save(); G.translate(x0, 2); G.scale(gs, gs); G.translate(-x0, -2); U = U0 / gs;
        ell(x0, y0, 19, 13, 0, P.fc);
        if (P.melon) {
          G.save(); G.beginPath(); G.ellipse(x0, y0, 19, 13, 0, 0, 7); G.clip();
          G.strokeStyle = '#1f6b2e'; G.lineWidth = 3; for (var mx = -15; mx <= 15; mx += 6) { G.beginPath(); G.moveTo(x0 + mx, y0 - 14); G.quadraticCurveTo(x0 + mx * 1.35, y0, x0 + mx, y0 + 14); G.stroke(); }
          G.restore(); path(function () { G.ellipse(x0, y0, 19, 13, 0, 0, 7); }, null);
          shine(x0 - 11, y0 - 5, 2.2);
        } else {
          G.strokeStyle = 'rgba(29,47,111,.45)'; G.lineWidth = U;
          G.beginPath(); G.ellipse(x0, y0, 10, 13, 0, 0, 7); G.stroke();
          G.beginPath(); G.ellipse(x0, y0, 3.5, 13, 0, 0, 7); G.stroke();
          shine(x0 - 11, y0 - 5, 2.2);
          path(function () { G.moveTo(x0 - 1.5, y0 - 12); G.lineTo(x0 + 0.5, y0 - 18); G.lineTo(x0 + 3.5, y0 - 17); G.lineTo(x0 + 2, y0 - 12); G.closePath(); }, '#8a5a33');
        }
        U = U0; G.restore();
      } else if (bud >= 0) {
        if (bud < 0.5) {
          G.save(); G.translate(10, -10); G.rotate(-0.4);
          path(function () { G.moveTo(-3, 0); G.lineTo(-6, -10); G.quadraticCurveTo(0, -13, 6, -10); G.lineTo(3, 0); G.closePath(); }, '#f7c51e');
          G.restore();
        } else ell(8, -6, 5 + bud * 6, 4 + bud * 4, 0, '#8fd06b');
      }
    },
    cress: function (P, p, sz, bud, ready) {
      // a dense tuft of pale stems, each with two little round leaves
      var rows = [[-1, 0.86, LEAF2], [1, 1, LEAF]];
      rows.forEach(function (rw, ri) {
        var n = ri ? 7 : 6;
        for (var i = 0; i < n; i++) {
          var x = ((i - (n - 1) / 2) * 6.2 + rw[0] * 1.6) * (0.65 + 0.35 * sz);
          var h = (12 + 22 * sz) * rw[1] * (0.85 + 0.3 * (((i * 37 + ri * 11) % 7) / 7));
          var sw = Math.sin(TT * 1.6 + i + ri) * 0.8, tx = x * 1.2 + D * h * 0.4 + sw, ty = -h * (1 - 0.25 * D);
          stem(x, 0, x, -h * 0.5, tx, ty, 1.3, '#dcefc4');
          var lr = ready ? 4.4 : 2.6 + 1.6 * Math.max(0, bud);
          ell(tx - lr * 0.85, ty - 0.5, lr, lr * 0.72, -0.4 - D * 0.5, rw[2]);
          ell(tx + lr * 0.85, ty - 0.5, lr, lr * 0.72, 0.4 + D * 0.5, rw[2]);
        }
      });
    },
    wheat: function (P, p, sz, bud, ready) {
      // a clump of stalks with ears that turn from green to gold
      for (var i = 0; i < 7; i++) {
        var a = (i - 3) * 0.1 + Math.sin(TT * 1.3 + i * 0.7) * 0.03, Ht = (38 + 50 * sz) * (1 - Math.abs(i - 3) * 0.06);
        var tx = Math.sin(a) * Ht + D * Ht * 0.3, ty = -Math.cos(a) * Ht * (1 - 0.22 * D), bx = (i - 3) * 2.2;
        var col = ready ? '#d9b443' : bud >= 0 ? hexMix('#7cc95a', '#d9b443', bud * 0.6) : (i % 2 ? LEAF2 : LEAF);
        stem(bx, 0, bx + tx * 0.25, ty * 0.5, tx, ty, 1.8, col);
        if (i % 2 === 0) leaf(bx + tx * 0.2, ty * 0.35, dl(i < 3 ? -Math.PI + 0.55 : -0.55), 13 + 6 * sz, 2.6, ready ? '#c9b24d' : (i % 4 ? LEAF2 : LEAF));
        if (bud >= 0 || ready) {
          var er = ready ? 1 : 0.55 + bud * 0.45, ec = ready ? '#f2c94c' : hexMix('#a8d77a', '#f2c94c', bud * 0.7);
          G.save(); G.translate(tx, ty); G.rotate(a + D * 0.5);
          for (var j = 0; j < 4; j++) { ell(-2.3 * er, -2 - j * 3.8 * er, 2.3 * er, 3.3 * er, -0.35, ec); ell(2.3 * er, -2 - j * 3.8 * er, 2.3 * er, 3.3 * er, 0.35, ec); }
          ell(0, -17 * er, 2.2 * er, 3.4 * er, 0, ec);
          if (ready) { G.strokeStyle = '#b8913a'; G.lineWidth = U * 0.7; for (var w = -1; w <= 1; w++) { G.beginPath(); G.moveTo(w * 2, -18); G.lineTo(w * 5, -27); G.stroke(); } }
          G.restore();
        }
      }
    },
    chives: function (P, p, sz, bud, ready) {
      // thin hollow blades; purple pom-pom flowers when ready
      var n = 7, tips = [];
      for (var i = 0; i < n; i++) {
        var a = (i - 3) * 0.12 + Math.sin(TT * 1.4 + i) * 0.025, Ht = (34 + 46 * sz) * (1 - Math.abs(i - 3) * 0.08);
        var tx = Math.sin(a) * Ht + D * Ht * 0.35, ty = -Math.cos(a) * Ht * (1 - 0.25 * D), bx = (i - 3) * 1.6;
        stem(bx, 0, bx + tx * 0.3, ty * 0.5, tx, ty, 2.6, i % 2 ? LEAF2 : LEAF);
        tips.push([tx, ty]);
      }
      if (bud >= 0 || ready) {
        [1, 3, 5].forEach(function (ti, j) {
          var tp = tips[ti];
          if (ready) {
            for (var k = 0; k < 9; k++) { var aa = k * Math.PI * 2 / 9; bead(tp[0] + Math.cos(aa) * 3.6, tp[1] - 4 + Math.sin(aa) * 3.6, 2.4, P.pc, '#7a4f9a'); }
            bead(tp[0], tp[1] - 4, 2.6, '#d9a8ee', '#7a4f9a');
          } else if (bud * 3 > j) path(function () { G.moveTo(tp[0], tp[1] + 1); G.quadraticCurveTo(tp[0] - 3.5, tp[1] - 3, tp[0], tp[1] - 8); G.quadraticCurveTo(tp[0] + 3.5, tp[1] - 3, tp[0], tp[1] + 1); }, hexMix('#9bd27a', P.pc, bud * 0.6));
        });
      }
    },
    orchid: function (P, p, sz, bud, ready) {
      ell(-9, -4, 14, 5.5, -0.35 - D * 0.2, LEAF); ell(9, -5, 14, 5.5, 0.35 + D * 0.2, LEAF2);
      var Ht = 70 * sz, ex = 20 * sz + D * 8, ey = -Ht * (1 - 0.18 * D);
      G.lineCap = 'round';
      G.beginPath(); G.moveTo(0, -4); G.quadraticCurveTo(-6, -Ht * 0.9, ex, ey);
      G.strokeStyle = INK; G.lineWidth = 1.8 + U * 2; G.stroke(); G.strokeStyle = '#6f9a4f'; G.lineWidth = 1.8; G.stroke();
      if (bud >= 0 || ready) {
        [0.62, 0.8, 0.97].forEach(function (t, i) {
          var pt = qpt(0, -4, -6, -Ht * 0.9, ex, ey, t);
          if (ready) {
            G.save(); G.translate(pt[0], pt[1] + 6); G.rotate(Math.sin(TT * 1.2 + i) * 0.06 + D * 0.5);
            for (var j = 0; j < 5; j++) { var a = -Math.PI / 2 + j * Math.PI * 2 / 5; ell(Math.cos(a) * 5, Math.sin(a) * 5, 5, 3.4, a, P.pc); }
            ell(0, 2.5, 3, 3.6, 0, '#a43aa8'); circ(0, 0, 1.6, '#f7d23a');
            G.restore();
          } else if (bud * 3 > i) circ(pt[0], pt[1] + 3, 2 + bud * 2, hexMix('#9bd27a', P.pc, bud * 0.8));
        });
      }
    }
  };
  var RAINBOW = ['#e2402f', '#f08a24', '#f7d23a', '#5fbf4a', '#3f86d8', '#5b4fc4', '#b45fd0'];
  function flowerHead(P) {
    var i, a;
    if (P.head === 'sun') {
      for (i = 0; i < 14; i++) { a = i * Math.PI * 2 / 14; ell(Math.cos(a) * 13, Math.sin(a) * 13, 4.5, 8, a + Math.PI / 2, i % 2 ? P.pc : '#fbd64a'); }
      circ(0, 0, 10, P.cc);
      G.fillStyle = 'rgba(255,220,150,.35)';
      for (i = 0; i < 12; i++) { a = i * 2.4; var r = 2 + (i % 4) * 2; G.beginPath(); G.arc(Math.cos(a) * r, Math.sin(a) * r, 0.9, 0, 7); G.fill(); }
      face(0, 0, 1.1);
    } else if (P.head === 'round') {
      for (i = 0; i < 5; i++) { a = -Math.PI / 2 + i * Math.PI * 2 / 5; circ(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 5.6, P.pc); }
      circ(0, 0, 4.2, P.cc); shine(-1.4, -1.4, 1.2);
    } else if (P.head === 'cup') {
      ell(-4.5, -7, 5.2, 9, -0.3, hexMix(P.pc, '#000000', 0.08));
      ell(4.5, -7, 5.2, 9, 0.3, hexMix(P.pc, '#000000', 0.08));
      ell(0, -8, 4.6, 10, 0, P.pc); shine(-1.5, -12, 1.3);
    } else if (P.head === 'poppy') {
      [[-6, -4], [6, -4], [-5, 5], [5, 5]].forEach(function (q) { circ(q[0], q[1], 8, P.pc); });
      circ(0, 0, 4.2, P.cc);
      G.fillStyle = '#2a2333'; for (i = 0; i < 8; i++) { a = i * Math.PI / 4; G.beginPath(); G.arc(Math.cos(a) * 6, Math.sin(a) * 6, 0.9, 0, 7); G.fill(); }
    } else if (P.head === 'rose') {
      leaf(0, 3, Math.PI * 0.15, 8, 3, LEAF2); leaf(0, 3, Math.PI * 0.85, 8, 3, LEAF2);
      circ(0, -4, 11, P.pc);
      G.strokeStyle = 'rgba(120,10,40,.55)'; G.lineWidth = U;
      G.beginPath(); G.arc(0, -4, 7.5, 0.3, 2.9); G.stroke();
      G.beginPath(); G.arc(0, -5, 4.5, 2.6, 6.2); G.stroke();
      G.beginPath(); G.arc(0.5, -4.5, 2, 0, 3.6); G.stroke();
      shine(-5, -9, 1.5);
    } else if (P.head === 'lily') {
      for (i = 0; i < 6; i++) {
        G.save(); G.rotate(i * Math.PI / 3);
        path(function () { G.moveTo(0, 0); G.quadraticCurveTo(6, -8, 0, -17); G.quadraticCurveTo(-6, -8, 0, 0); }, P.pc);
        G.beginPath(); G.moveTo(0, -2); G.lineTo(0, -12); G.strokeStyle = 'rgba(230,90,140,.6)'; G.lineWidth = U; G.stroke();
        G.restore();
      }
      G.strokeStyle = '#6f9a4f'; G.lineWidth = U;
      for (i = 0; i < 5; i++) { a = -Math.PI / 2 + (i - 2) * 0.45; G.beginPath(); G.moveTo(0, 0); G.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); G.stroke(); circ(Math.cos(a) * 8, Math.sin(a) * 8, 1.4, P.cc, true); }
    } else if (P.head === 'rainbow') {
      for (i = 0; i < 7; i++) { a = -Math.PI / 2 + i * Math.PI * 2 / 7; ell(Math.cos(a) * 10, Math.sin(a) * 10, 5.5, 8.5, a + Math.PI / 2, RAINBOW[i]); }
      circ(0, 0, 7.5, '#fff3a8');
      face(0, 0, 0.9);
    } else if (P.head === 'daffodil') {
      // a daffodil: six pale petals and an orange trumpet
      for (i = 0; i < 6; i++) { a = i * Math.PI / 3; ell(Math.cos(a) * 8, Math.sin(a) * 8, 6.5, 4.2, a, P.pc); }
      circ(0, 0, 5.4, P.cc); circ(0, 0, 2.8, hexMix(P.cc, '#000000', 0.18)); shine(-1.8, -1.8, 1.1);
    }
  }

  // ctx g translated to the plant base. p: progress 0..1, k: px per unit, d: droop 0..1, t: seconds
  function drawPlant(g, P, p, k, d, t, sway) {
    G = g; D = d || 0; TT = t || 0;
    U = clamp(k * 1.7, 1.1, 2.4) / k;
    LEAF = hexMix('#5cbc4b', '#b5a957', D * 0.45);
    LEAF2 = hexMix('#3f9a3f', '#9c8f45', D * 0.45);
    STEMC = hexMix('#4f9f3f', '#9c8f45', D * 0.4);
    g.save(); g.scale(k, k); g.rotate(sway || 0); g.lineJoin = 'round';
    if (p < 0.15) seedStage(p / 0.15);
    else if (p < 0.4) sprout((p - 0.15) / 0.25);
    else {
      var sz = 0.5 + 0.5 * clamp((p - 0.4) / 0.6, 0, 1);
      var bud = p >= 0.7 ? clamp((p - 0.7) / 0.3, 0, 1) : -1;
      TYPES[P.type](P, p, sz, bud, p >= 1);
    }
    g.restore();
  }
  // the drawn size of a plant at progress p, in plant units above / around its base: [height, half width]
  // (for tapping: only the plant itself and its bed react, not the empty air above it)
  function plantExtent(P, p) {
    if (p < 0.15) return [12, 14];
    if (p < 0.4) return [12 + 16 * (p - 0.15) / 0.25, 18];
    var sz = 0.5 + 0.5 * clamp((p - 0.4) / 0.6, 0, 1);
    var h = { flower: (34 + 54 * (P.tall || 0.7)) * sz + 22, bush: 60 * sz + 14, corn: 92 * sz + 12, vine: 80, wheat: 38 + 50 * sz + 26, chives: 34 + 46 * sz + 10,
      spike: 40 + 26 * sz + 10, orchid: 70 * sz + 14, root: 18 + 26 * sz + 14, leafy: 16 + 16 * sz + 14, low: 28 * sz + 12, pumpkin: (26 + 6 * sz) * (P.giant && p >= 1 ? 1.6 : 1), cress: 12 + 22 * sz + 6 }[P.type] || 60;
    return [h, P.type === 'pumpkin' ? (P.giant && p >= 1 ? 44 : 30) : 22 + 22 * sz];
  }
  function stageOf(p) { return p >= 1 ? 4 : p >= 0.7 ? 3 : p >= 0.4 ? 2 : p >= 0.15 ? 1 : 0; }
  function stageName(P, s) {
    return ['nasionko', 'kiełek', 'listki', 'pąk', P.type === 'wheat' ? 'kłosy' : (P.type === 'cress' || P.type === 'chives') ? 'gotowe' : (P.type === 'flower' || P.type === 'spike' || P.type === 'orchid') ? 'kwiat' : (P.type === 'root' || P.type === 'leafy' || P.type === 'corn') ? 'warzywo' : 'owoc'][s];
  }

  // thumbnails (ready plant on a soil mound), cached as data URLs and canvases
  var thumbCache = {};
  function thumbCanvas(P, size, sil) {
    var key = P.k + ':' + size + ':' + (sil ? 1 : 0);
    if (thumbCache[key]) return thumbCache[key];
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    var g = c.getContext('2d'); g.scale(dpr, dpr);
    g.save(); g.translate(size / 2, size * 0.86);
    g.beginPath(); g.ellipse(0, 0, size * 0.36, size * 0.1, 0, 0, 7); g.fillStyle = '#8a5a33'; g.fill();
    var k = size * 0.78 / 100;
    if (P.type === 'pumpkin' || P.type === 'leafy' || P.type === 'low' || P.type === 'cress') k = size * (P.giant ? 0.78 : 1.1) / 100;
    drawPlant(g, P, 1, k, 0, 0.3, 0);
    g.restore();
    if (sil) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#c3cce0'; g.fillRect(0, 0, size, size); }
    thumbCache[key] = c;
    return c;
  }
  var urlCache = {};
  function thumbUrl(P, size, sil) {
    var key = P.k + ':' + size + ':' + (sil ? 1 : 0);
    if (!urlCache[key]) urlCache[key] = thumbCanvas(P, size, sil).toDataURL();
    return urlCache[key];
  }
  // Farma 6: a ripe plant's produce alone (a tomato, not the bush), centred, for the restaurant's crate (dataURL);
  // plants without a fruit or a head (roots, corn, flowers...) keep the plant thumbnail
  var PRODUCE = { round: [6, 1.4, 0], pepper: [6.5, 1.2, 0], cucumber: [11, 1.05, 0.75], berry: [6.5, 1.35, 0], eggplant: [12, 0.95, 0.5], pod: [9.5, 1.05, 0.6], grapes: [11, 0.9, 0] };
  function produceUrl(P, size) {
    var key = 'pr:' + P.k + ':' + size, kind = P.type === 'low' ? 'berry' : P.fruit, F = PRODUCE[kind];
    if (urlCache[key]) return urlCache[key];
    if (!F && (P.type !== 'leafy' || P.kale)) return thumbUrl(P, size, false);
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    var g = c.getContext('2d'), k = size / (F ? 26 : 32);
    g.scale(dpr, dpr); g.translate(size / 2, size / 2); g.scale(k, k); g.lineJoin = 'round';
    G = g; D = 0; TT = 0; U = clamp(k * 1.7, 1.1, 2.4) / k;
    if (F) { g.rotate(F[2]); fruitAt(kind, 0, -F[0] * F[1], F[1], P.fc); }
    else {
      // a head of lettuce: outer leaves fanned behind a pale round head
      for (var i = 0; i < 5; i++) leaf(0, 6, -Math.PI + (i + 0.5) * Math.PI / 5, 14, 8, i % 2 ? '#5fb34a' : '#7cc95a');
      ell(0, 0, 11, 9, 0, P.hc || '#c3ea8e');
      g.strokeStyle = 'rgba(63,154,63,.7)'; g.lineWidth = U;
      g.beginPath(); g.arc(-3, -1, 6, -2.4, -0.6); g.stroke();
      g.beginPath(); g.arc(3, 1, 5, -2.2, -0.4); g.stroke();
      leaf(-1, 8, -Math.PI * 0.85, 13, 7, '#93d66a'); leaf(1, 8, -Math.PI * 0.15, 13, 7, '#93d66a');
    }
    return (urlCache[key] = c.toDataURL());
  }

  var CSS = [
    '.og{display:flex;flex-direction:column;font-family:var(--hand);color:#1d2f6f;background:#8fd06b}',
    '.og-cv{flex:1;position:relative;min-height:0}',
    '.og-cv canvas{position:absolute;inset:0}',
    '.og-bar{flex:none;display:flex;gap:6px;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));background:#fff;border-top:3px solid #1d2f6f}',
    '.og-btn{flex:1;min-width:0;min-height:60px;border:3px solid #1d2f6f;border-radius:16px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;font-size:1.05rem;line-height:1;box-shadow:0 3px 0 #1d2f6f;position:relative;padding:4px 2px}',
    '.og-btn .lb{white-space:nowrap}',
    '.og-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.og-btn svg{width:34px;height:30px;display:block}',
    '.og-btn.full{background:#dff0ff;animation:ogglow 1.6s ease-in-out infinite}',
    '.og-btn.ready{background:#eaf7e2;animation:ogglowg 1.6s ease-in-out infinite}',
    '.og-btn.done{color:#5a6690}',
    '.og-btn .bdg{position:absolute;top:-8px;right:-6px;background:#cf412d;color:#fff;border:2px solid #1d2f6f;border-radius:999px;min-width:24px;height:24px;font-size:.95rem;line-height:20px;padding:0 5px}',
    '.og-btn .bdg.blue{background:#3f86d8}.og-btn .bdg.green{background:#2a8a56}.og-btn .bdg.grey{background:#8a93b0}',
    '.og-btn.bump{animation:ogbump .5s ease}',
    '@keyframes ogglow{50%{box-shadow:0 3px 0 #1d2f6f,0 0 0 5px rgba(63,134,216,.35)}}',
    '@keyframes ogglowg{50%{box-shadow:0 3px 0 #1d2f6f,0 0 0 5px rgba(42,138,86,.35)}}',
    '@keyframes ogbump{40%{transform:scale(1.15)}}',
    '@media (prefers-reduced-motion:reduce){.og-btn.full,.og-btn.ready,.og-btn.bump{animation:none}}',
    '.og-banner{position:absolute;left:12px;right:84px;top:8px;margin:0 auto;width:fit-content;background:#fff;border:2px solid #1d2f6f;border-radius:14px;padding:4px 12px;font-size:1.05rem;text-align:center;box-shadow:0 3px 0 rgba(29,47,111,.2);z-index:2}',
    '.og-banner.shift{left:84px}',
    '.og-chip{position:absolute;left:8px;top:6px;z-index:2;display:flex;align-items:center;gap:3px;background:#fff;border:2px solid #1d2f6f;border-radius:999px;padding:2px 10px 2px 4px;font-size:1.2rem;min-height:36px;color:#1d2f6f;box-shadow:0 2px 0 rgba(29,47,111,.2)}',
    '.og-chip svg{width:28px;height:28px;display:block}',
    '.og-info{position:absolute;left:10px;right:10px;bottom:10px;background:#fff;border:3px solid #1d2f6f;border-radius:18px;padding:10px 12px;display:flex;gap:12px;align-items:center;box-shadow:0 4px 0 rgba(29,47,111,.25);z-index:3;animation:ogup .2s ease}',
    '.og-info img{width:64px;height:64px;flex:none}',
    '.og-info b{font-weight:400;font-size:1.4rem;display:block;line-height:1.05}',
    '.og-info .st{color:#5a6690;font-size:1.05rem}',
    '.og-info .pb{height:12px;border:2px solid #2a8a56;border-radius:9px;margin:4px 0;overflow:hidden;background:#eaf7e2}',
    '.og-info .pb i{display:block;height:100%;background:#5cbc4b}',
    '.og-info .th{color:#3f86d8}',
    '.og-cbtn{display:flex;align-items:center;gap:4px;margin-top:6px;min-height:44px;border:2px solid #1d2f6f;border-radius:12px;background:#f6e7cf;font-size:1.1rem;padding:2px 10px 2px 4px;color:#1d2f6f;box-shadow:0 2px 0 #1d2f6f}',
    '.og-cbtn svg{width:28px;height:28px}',
    '@keyframes ogup{from{transform:translateY(20px);opacity:0}}',
    '.og-sheetw{position:absolute;inset:0;z-index:10;background:rgba(29,47,111,.35);opacity:0;transition:opacity .2s}',
    '.og-sheetw.on{opacity:1}',
    '.og-sheet{position:absolute;left:0;right:0;bottom:0;max-height:86%;display:flex;flex-direction:column;background:#fffdf5;border-top:3px solid #1d2f6f;border-radius:22px 22px 0 0;transform:translateY(100%);transition:transform .25s ease;padding-bottom:env(safe-area-inset-bottom,0px)}',
    '.og-sheetw.on .og-sheet{transform:none}',
    '.og-sh-h{display:flex;align-items:center;gap:8px;padding:10px 12px 6px 16px}',
    '.og-sh-h h3{margin:0;font-weight:400;font-size:1.8rem;flex:1;line-height:1}',
    '.og-sh-h .bal{font-size:1.2rem}.og-sh-h .bal span{color:#e3a008}',
    '.og-x{width:44px;height:44px;border:2px solid #1d2f6f;border-radius:12px;background:#fff;font-size:1.5rem;line-height:1}',
    '.og-tabs{display:flex;gap:6px;padding:0 12px 6px}',
    '.og-tab{flex:1;min-width:0;min-height:44px;border:2px solid #1d2f6f;border-radius:12px;background:#fff;font-size:1.2rem;color:#1d2f6f;padding:0 4px}',
    '.og-tab.on{background:#7a4fc4;color:#fff}',
    '.og-tabs.many{gap:4px;padding:0 8px 6px}.og-tabs.many .og-tab{font-size:.95rem;padding:0 1px;letter-spacing:-.2px}',
    '@media (min-width:600px){.og-tabs.many .og-tab{font-size:1.2rem}}',
    '.og-sh-b{overflow-y:auto;touch-action:pan-y;padding:4px 12px 16px;-webkit-overflow-scrolling:touch}',
    '.og-sec{font-size:1.25rem;color:#7a4fc4;margin:10px 4px 4px}',
    '.og-muted{color:#5a6690;font-size:1.05rem;margin:6px 4px;line-height:1.2}',
    '.og-row{display:flex;align-items:center;gap:10px;background:#fff;border:2px solid #d4def0;border-radius:14px;padding:6px 8px;margin:6px 0}',
    '.og-row.og-hl{border-color:#3f86d8;animation:ogglow 1s ease 3}',
    '.og-row img{width:56px;height:56px;flex:none}',
    '.og-row .tx{flex:1;min-width:0;line-height:1.1}',
    '.og-row .tx b{font-weight:400;font-size:1.3rem;display:block}',
    '.og-row .tx small{color:#5a6690;font-size:1rem}',
    '.og-up .dots{display:flex;gap:4px;margin:3px 0 2px}.og-up .dots i{width:14px;height:14px;border-radius:50%;border:2px solid #1d2f6f;background:#fff}.og-up .dots i.on{background:#e3a008}',
    '.og-up.top{background:#f3fbe9;border-color:#8fd06b}',
    '.og-sw{display:flex;width:fit-content;align-items:center;gap:6px;margin-top:5px;min-height:34px;border:2px solid #1d2f6f;border-radius:999px;background:#e6e9f2;color:#5a6690;font-size:1rem;padding:0 12px 0 4px}',
    '.og-sw::before{content:"";width:22px;height:22px;border-radius:50%;background:#fff;border:2px solid #1d2f6f}',
    '.og-sw.on{background:#8fd06b;color:#1d2f6f;flex-direction:row-reverse;padding:0 4px 0 12px}',
    '.og-up.off img{filter:grayscale(1);opacity:.6}',
    '.og-row.lock{opacity:.6}.og-row.lock img{filter:grayscale(1)}',
    '.og-row.gift{border-color:#8fd06b;background:#f3fbec}',
    '.og-row.fast{border-color:#9fc3ea}',
    '.og-buy{min-width:84px;min-height:46px;border:3px solid #1d2f6f;border-radius:14px;background:#e3a008;color:#2a1d00;font-size:1.25rem;box-shadow:0 3px 0 #1d2f6f}',
    '.og-buy.free{background:#8fd06b;color:#1d2f6f}',
    '.og-buy[disabled]{background:#e6e9f2;color:#5a6690;box-shadow:none}',
    '.og-buy:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.og-soon{font-size:1.6rem;color:#2a8a56;text-align:center;margin:2px 0 6px}',
    '.og-lockt{color:#7a4fc4;font-size:1.05rem;white-space:nowrap}',
    '.og-poor{color:#cf412d;font-size:1.05rem;margin:6px 4px}',
    '.og-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px}',
    '.og-card{background:#fff;border:2px solid #d4def0;border-radius:14px;padding:6px 4px 8px;text-align:center;line-height:1.05;position:relative}',
    '.og-card img{width:76px;height:76px;display:block;margin:0 auto}',
    '.og-card b{font-weight:400;font-size:1.1rem;display:block}',
    '.og-card small{color:#5a6690;font-size:.95rem}',
    '.og-card .cnt{position:absolute;top:4px;right:6px;color:#2a8a56;font-size:1.1rem}',
    '.og-card .og-tag{display:block;margin:3px auto 0;width:max-content;max-width:100%;font-style:normal;font-size:.85rem;line-height:1.1;color:#2a7a3a;background:#eaf7e2;border:1.5px solid #8fd06b;border-radius:999px;padding:0 7px}',
    '.og-link{display:flex;align-items:center;gap:8px}.og-link svg{width:30px;height:30px;flex:none}',
    '.og-card.have{border-color:#8fd06b}',
    '.og-card.rare.have{border-color:#e3a008;background:#fffbe8}',
    '.og-ord{background:#fff;border:2px solid #d4def0;border-radius:16px;padding:8px 10px;margin:8px 0}',
    '.og-ord.ok{border-color:#8fd06b;background:#f3fbec}',
    '.og-ord .top{display:flex;gap:10px;align-items:center}',
    '.og-ord .an{flex:none;width:64px;height:64px;background:#eef7e6;border:2px solid #d4def0;border-radius:14px;overflow:hidden}',
    '.og-ord .an img{width:100%;height:100%;display:block}',
    '.og-ord .hearts{display:block;font-size:1.15rem;letter-spacing:1px;color:#c8cfe0}.og-ord .hearts i{font-style:normal}.og-ord .hearts i.on{color:#e2533f}',
    '.og-nav{position:absolute;top:46%;z-index:3;width:46px;height:46px;border:3px solid #1d2f6f;border-radius:50%;background:#fff;color:#1d2f6f;font:inherit;padding:0;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #1d2f6f;cursor:pointer}',
    '.og-nav.l{left:6px}.og-nav.r{right:6px}.og-nav[hidden]{display:none}',
    '.og-nav b{font-size:2.2rem;line-height:1;margin-top:-6px;font-weight:400}',
    '.og-nav span{position:absolute;top:100%;margin-top:6px;font-size:.95rem;background:#fff;border:2px solid #1d2f6f;border-radius:9px;padding:1px 6px;white-space:nowrap;pointer-events:none}',
    '.og-nav.l span{left:-2px}.og-nav.r span{right:-2px}',
    '.og-nav .dot{position:absolute;top:-5px;right:-5px;width:16px;height:16px;border-radius:50%;background:#2a8a56;border:2px solid #1d2f6f}.og-nav .dot[hidden]{display:none}',
    '.og-nav:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '@media (min-width:900px){.og-sh-b{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));column-gap:12px;align-content:start}.og-sh-b>*:not(.og-row):not(.og-ord){grid-column:1/-1}.og-sheet{max-height:78%}}',
    '.og-ord .tx{flex:1;min-width:0;line-height:1.15;font-size:1.25rem}',
    '.og-ord .tx b{font-weight:400;color:#7a4fc4}',
    '.og-ord .its{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}',
    '.og-ord .it{display:flex;align-items:center;gap:2px;font-size:1.15rem;border:2px solid #d4def0;border-radius:12px;padding:0 8px 0 2px;background:#fff}',
    '.og-ord .it img{width:40px;height:40px}',
    '.og-ord .it.ok{border-color:#8fd06b;color:#2a8a56}',
    '.og-ord .act{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}',
    '.og-ord .rw{color:#b07800;font-size:1.15rem;margin-right:auto}',
    '.og-no{min-height:44px;border:2px solid #1d2f6f;border-radius:12px;background:#fff;font-size:1.05rem;padding:0 10px;color:#5a6690}'
  ].join('');

  function svgCan(full) {
    return '<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M8 12 h18 v16 a3 3 0 0 1 -3 3 h-12 a3 3 0 0 1 -3 -3 z" fill="' + (full ? '#9fc3ea' : '#e6e9f2') + '" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/>' +
      (full ? '<path d="M9 19 h16 v8 a3 3 0 0 1 -3 3 h-10 a3 3 0 0 1 -3 -3 z" fill="#3f86d8"/>' : '') +
      '<path d="M26 16 l9 -7 l2 2 l-9 9" fill="#9fc3ea" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M11 12 q6 -9 12 0" fill="none" stroke="#1d2f6f" stroke-width="2.5"/>' +
      (full ? '<path d="M37 14 v4 M34 16 v5" stroke="#3f86d8" stroke-width="2" stroke-linecap="round"/>' : '') + '</svg>';
  }
  var SVG_SEED = '<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M8 6 h24 l-2 24 h-20 z" fill="#f6dfb0" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 26 v-8 M20 20 q-5 -1 -6 -6 q5 0 6 6 M20 18 q5 -1 6 -6 q-5 0 -6 6" fill="#5cbc4b" stroke="#2a8a56" stroke-width="2"/></svg>';
  var SVG_BOOK = '<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M5 6 q8 -3 15 2 q7 -5 15 -2 v22 q-8 -3 -15 2 q-7 -5 -15 -2 z" fill="#fff" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 8 v22" stroke="#1d2f6f" stroke-width="2"/><circle cx="12" cy="15" r="3.5" fill="#f47fb0"/><path d="M12 19 v5" stroke="#2a8a56" stroke-width="2"/><path d="M26 22 q3 -8 6 -8 q-1 6 -6 8" fill="#5cbc4b"/></svg>';
  var SVG_BASKET = '<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M11 15 q9 -14 18 0" fill="none" stroke="#1d2f6f" stroke-width="2.5"/><circle cx="15" cy="13" r="4.5" fill="#e2402f" stroke="#1d2f6f" stroke-width="2"/><circle cx="24" cy="12" r="4.5" fill="#f08a24" stroke="#1d2f6f" stroke-width="2"/><path d="M5 15 h30 l-4 15 h-22 z" fill="#e9b97a" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 20 h24 M10 25 h20" stroke="#b8834a" stroke-width="2"/></svg>';
  var SVG_BOARD = '<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M10 31 v-8 M30 31 v-8" stroke="#1d2f6f" stroke-width="2.5" stroke-linecap="round"/><rect x="4" y="3" width="32" height="21" rx="3" fill="#c98b4f" stroke="#1d2f6f" stroke-width="2.5"/><rect x="8" y="7" width="11" height="13" rx="1" fill="#fff8ea" stroke="#1d2f6f" stroke-width="1.5"/><rect x="22" y="7" width="10" height="9" rx="1" fill="#bfe1f7" stroke="#1d2f6f" stroke-width="1.5"/><circle cx="13.5" cy="8" r="1.7" fill="#e2533f"/><circle cx="27" cy="8" r="1.7" fill="#e2533f"/><path d="M10.5 13 h6 M10.5 16.5 h4" stroke="#1d2f6f" stroke-width="1.2"/></svg>';
  var SVG_COMPOST = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M7 11 q3 -7 6 -2 q3 -7 6 -1 q3 -5 5 2" fill="#5cbc4b" stroke="#1d2f6f" stroke-width="2"/><path d="M4 12 h22 l-2 14 h-18 z" fill="#8a5a33" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/><path d="M7 17 h16 M8 21 h14" stroke="#5e3b22" stroke-width="1.6"/></svg>';

  function hoursText(ms) {
    var m = Math.ceil(ms / 60000);
    if (m < 60) return 'ok. ' + Math.max(1, m) + ' min';
    var h = Math.round(ms / HOUR);
    if (h < 24) return 'ok. ' + h + ' godz.';
    var d = Math.floor(h / 24), r = h % 24;
    return 'ok. ' + d + (d === 1 ? ' dzień' : ' dni') + (r ? ' i ' + r + ' godz.' : '');
  }
  function growText(P) {
    var h = P.h;
    if (h < 1) return 'rośnie ' + Math.round(h * 60) + ' minut';
    if (h < 24) return 'rośnie ' + h + (h === 1 ? ' godzinę' : h < 5 ? ' godziny' : ' godzin');
    var d = h / 24;
    return 'rośnie ' + (d <= 1 ? '1 dzień' : (Math.round(d * 2) / 2).toString().replace('.', ',') + ' dnia');
  }

  // ---------- decorations (units ~px at scale 1, base centre 0,0, up is -y) ----------
  var DECOS = [
    { k: 'sciezka', n: 'kamienna ścieżka', price: 25, lv: 1, w: 100, h: 16 },
    { k: 'grzybek', n: 'grzybek', price: 30, lv: 1, w: 38, h: 36 },
    { k: 'krasnal', n: 'krasnal', price: 60, lv: 1, w: 34, h: 64 },
    { k: 'plotek', n: 'kolorowy płotek', price: 40, lv: 2, w: 86, h: 36 },
    { k: 'lawka', n: 'ławka', price: 50, lv: 2, w: 72, h: 42 },
    { k: 'latarenka', n: 'latarenka', price: 45, lv: 3, w: 30, h: 66 },
    { k: 'budka', n: 'budka dla ptaków', price: 70, lv: 3, w: 40, h: 96, note: 'częściej przylatują ptaszki' },
    { k: 'taczka', n: 'taczka z kwiatami', price: 80, lv: 4, w: 88, h: 46 },
    { k: 'oczko', n: 'oczko wodne', price: 120, lv: 5, w: 106, h: 32 },
    { k: 'strach', n: 'strach na wróble', price: 90, lv: 6, w: 60, h: 96 },
    { k: 'ul', n: 'ul z pszczołami', price: 100, lv: 7, w: 48, h: 54 },
    { k: 'fontanna', n: 'fontanna', price: 150, lv: 8, w: 66, h: 70 }
  ];
  var DB = {};
  DECOS.forEach(function (d) { DB[d.k] = d; });
  // Farma 5: the seasonal decoration (shop, in its season) and the Targ's (Saturdays): in DB, not in the Ozdoby list
  if (PO) PO.DECO.forEach(function (d) { var D = {}; for (var x in d) D[x] = d[x]; DB[D.k] = D; });
  function dline(x0, y0, x1, y1, col, w) { G.beginPath(); G.moveTo(x0, y0); G.lineTo(x1, y1); G.strokeStyle = col || INK; G.lineWidth = w || U; G.lineCap = 'round'; G.stroke(); }
  function dots(list, col) { G.fillStyle = col; list.forEach(function (d) { G.beginPath(); G.arc(d[0], d[1], d[2], 0, 7); G.fill(); }); }
  var DECO_DRAW = {
    sciezka: function () {
      [[-40, -2, 10, 6], [-19, 1, 11, 6.5], [2, -3, 10, 6], [23, 0, 11, 6.5], [43, -3, 8, 5]].forEach(function (s, i) {
        ell(s[0], s[1] - 4, s[2], s[3], i % 2 ? 0.15 : -0.1, i % 2 ? '#c9ccd6' : '#dcdee6');
        G.beginPath(); G.ellipse(s[0] - s[2] * 0.3, s[1] - 4 - s[3] * 0.35, s[2] * 0.35, s[3] * 0.25, 0, 0, 7); G.fillStyle = 'rgba(255,255,255,.65)'; G.fill();
      });
    },
    grzybek: function () {
      path(function () { G.moveTo(-6, 0); G.quadraticCurveTo(-7, -10, -5, -16); G.lineTo(5, -16); G.quadraticCurveTo(7, -10, 6, 0); G.closePath(); }, '#fff6e0');
      path(function () { G.moveTo(-18, -14); G.quadraticCurveTo(-17, -35, 0, -35); G.quadraticCurveTo(17, -35, 18, -14); G.quadraticCurveTo(0, -10, -18, -14); G.closePath(); }, '#e2402f');
      dots([[-9, -22, 2.8], [3, -29, 2.4], [10, -19, 2.2], [-1, -18, 1.8], [-12, -16, 1.4]], '#fff');
    },
    krasnal: function () {
      ell(-6, -2, 6, 3, 0, '#6e4527'); ell(6, -2, 6, 3, 0, '#6e4527');
      path(function () { G.moveTo(-11, -3); G.lineTo(-8, -26); G.lineTo(8, -26); G.lineTo(11, -3); G.closePath(); }, '#3f86d8');
      path(function () { G.rect(-10.2, -10, 20.4, 3.5); }, '#6e4527');
      circ(0, -31, 8, '#f6d2b0');
      path(function () { G.moveTo(-8, -31); G.quadraticCurveTo(-8, -16, 0, -13); G.quadraticCurveTo(8, -16, 8, -31); G.quadraticCurveTo(0, -26, -8, -31); G.closePath(); }, '#ffffff');
      circ(0, -29.5, 2.6, '#f29a9a');
      dots([[-3, -33, 1.2], [3, -33, 1.2]], INK);
      path(function () { G.moveTo(-10, -36); G.quadraticCurveTo(-4, -50, 5, -63); G.quadraticCurveTo(6, -48, 10, -36); G.quadraticCurveTo(0, -39, -10, -36); G.closePath(); }, '#e2402f');
    },
    plotek: function () {
      path(function () { G.rect(-43, -25, 86, 4); G.rect(-43, -12, 86, 4); }, '#fff');
      for (var i = 0; i < 6; i++) {
        var x = -36 + i * 14.4;
        path(function () { G.moveTo(x - 5, 0); G.lineTo(x - 5, -28); G.lineTo(x, -34); G.lineTo(x + 5, -28); G.lineTo(x + 5, 0); G.closePath(); }, RAINBOW[i]);
      }
    },
    lawka: function () {
      path(function () { G.rect(-30, -14, 4, 14); G.rect(26, -14, 4, 14); G.rect(-28, -40, 4, 24); G.rect(24, -40, 4, 24); }, '#8a5a33');
      path(function () { G.rect(-35, -18, 70, 6); }, '#c98b4f');
      path(function () { G.rect(-33, -39, 66, 6); G.rect(-33, -30, 66, 6); }, '#d99a5a');
    },
    latarenka: function (t) {
      path(function () { G.rect(-1.5, -42, 3, 42); }, '#5a6690');
      var gl = G.createRadialGradient(0, -50, 2, 0, -50, 22);
      gl.addColorStop(0, 'rgba(255,226,122,.8)'); gl.addColorStop(1, 'rgba(255,226,122,0)');
      G.fillStyle = gl; G.beginPath(); G.arc(0, -50, 21 + Math.sin(t * 3) * 1.5, 0, 7); G.fill();
      path(function () { G.rect(-7, -58, 14, 16); }, '#ffe27a');
      path(function () { G.moveTo(-10, -58); G.lineTo(0, -66); G.lineTo(10, -58); G.closePath(); }, '#2a8a56');
      path(function () { G.rect(-8, -43, 16, 3); }, '#2a8a56');
    },
    budka: function () {
      path(function () { G.rect(-2.5, -56, 5, 56); }, '#8a5a33');
      path(function () { G.rect(-14, -82, 28, 28); }, '#f3c98a');
      path(function () { G.moveTo(-19, -80); G.lineTo(0, -96); G.lineTo(19, -80); G.closePath(); }, '#cf412d');
      circ(0, -70, 5, '#4a2f1d');
      path(function () { G.rect(-5, -61, 10, 2.5); }, '#8a5a33');
    },
    taczka: function () {
      [[-18, -36, '#f47fb0'], [-4, -40, '#ffd84a'], [10, -35, '#8fc3ff']].forEach(function (f) { stem(f[0], -24, f[0] + 1, -30, f[0], f[1], 1.6, '#4f9f3f'); smallFlower(f[0], f[1], 5, f[2]); });
      dline(-28, -24, -44, -16, INK, 4.5); dline(-28, -24, -44, -16, '#8a5a33', 2.5);
      path(function () { G.moveTo(-32, -26); G.lineTo(24, -26); G.lineTo(15, -9); G.lineTo(-23, -9); G.closePath(); }, '#5fb34a');
      dline(-15, -9, -17, 0, INK, 3);
      circ(21, -8, 8, '#5a6690'); circ(21, -8, 2.5, '#fff');
    },
    oczko: function (t) {
      for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; ell(Math.cos(a) * 46, -14 + Math.sin(a) * 14, 7, 4.5, a, i % 2 ? '#c9ccd6' : '#b8bcc8'); }
      ell(0, -14, 42, 11.5, 0, '#7ec8f0');
      G.strokeStyle = 'rgba(255,255,255,.75)'; G.lineWidth = U;
      G.beginPath(); G.ellipse(-14, -15, 8 + Math.sin(t * 2) * 2, 2.4, 0, 0, 7); G.stroke();
      ell(14, -12, 9, 4, 0.2, '#5cbc4b');
      smallFlower(16, -14, 4, '#f7a8c8');
    },
    strach: function (t) {
      G.save(); G.rotate(Math.sin(t * 1.2) * 0.025);
      path(function () { G.rect(-2.5, -78, 5, 78); }, '#8a5a33');
      path(function () { G.rect(-29, -62, 58, 5); }, '#8a5a33');
      [-1, 1].forEach(function (sd) { for (var j = -1; j <= 1; j++) dline(sd * 29, -60, sd * 35, -60 + j * 4, '#e8b93a', 2); });
      path(function () { G.rect(-28, -65, 12, 10); G.rect(16, -65, 12, 10); }, '#e2533f');
      path(function () { G.moveTo(-18, -66); G.lineTo(18, -66); G.lineTo(14, -32); G.lineTo(-14, -32); G.closePath(); }, '#e2533f');
      path(function () { G.rect(-9, -52, 8, 8); }, '#3f86d8');
      dline(-18, -46, 18, -46, 'rgba(255,255,255,.5)', 1.5); dline(4, -66, 4, -32, 'rgba(255,255,255,.5)', 1.5);
      circ(0, -74, 10, '#f3d58a');
      dots([[-3.5, -76, 1.4], [3.5, -76, 1.4]], INK);
      G.beginPath(); G.arc(0, -73, 4, 0.2 * Math.PI, 0.8 * Math.PI); G.strokeStyle = INK; G.lineWidth = U; G.stroke();
      ell(0, -83, 18, 4, 0, '#8a5a33');
      path(function () { G.rect(-9, -97, 18, 14); }, '#8a5a33');
      path(function () { G.rect(-9, -88, 18, 3.5); }, '#e2402f');
      G.restore();
    },
    ul: function (t) {
      path(function () { G.rect(-22, -6, 44, 6); }, '#8a5a33');
      path(function () { G.moveTo(-20, -6); G.quadraticCurveTo(-25, -52, 0, -52); G.quadraticCurveTo(25, -52, 20, -6); G.closePath(); }, '#f2c25a');
      G.strokeStyle = 'rgba(138,90,51,.65)'; G.lineWidth = U;
      [[-15, 20.5], [-25, 19.5], [-35, 16.5], [-44, 11]].forEach(function (b) { G.beginPath(); G.moveTo(-b[1], b[0]); G.quadraticCurveTo(0, b[0] + 4, b[1], b[0]); G.stroke(); });
      ell(0, -11, 6, 4.5, 0, '#4a2f1d');
      for (var i = 0; i < 2; i++) {
        var bx = Math.sin(t * 1.7 + i * 3) * 26, by = -40 + Math.cos(t * 2.3 + i) * 12;
        ell(bx - 1.5, by - 3.5, 2.6, 1.8, -0.4, 'rgba(255,255,255,.9)'); ell(bx + 1.5, by - 3.5, 2.6, 1.8, 0.4, 'rgba(255,255,255,.9)');
        ell(bx, by, 4, 2.8, 0, '#ffd84a');
        dline(bx - 0.5, by - 2.5, bx - 0.5, by + 2.5, INK, 1.4);
      }
    },
    fontanna: function (t) {
      path(function () { G.moveTo(-31, -16); G.lineTo(31, -16); G.lineTo(26, 0); G.lineTo(-26, 0); G.closePath(); }, '#dcdee6');
      ell(0, -16, 31, 6, 0, '#7ec8f0');
      path(function () { G.rect(-4, -46, 8, 30); }, '#c9ccd6');
      ell(0, -46, 17, 4.5, 0, '#dcdee6');
      G.lineCap = 'round';
      [-1, 1].forEach(function (sd) {
        G.beginPath(); G.moveTo(0, -52); G.quadraticCurveTo(sd * 14, -68, sd * 24, -19);
        G.strokeStyle = 'rgba(63,134,216,.55)'; G.lineWidth = 3.2; G.stroke();
        for (var k = 0; k < 3; k++) {
          var u = ((t * 0.9 + k / 3 + (sd > 0 ? 0.15 : 0)) % 1), a = 1 - u;
          var px = a * a * 0 + 2 * a * u * sd * 14 + u * u * sd * 24, py = a * a * -52 + 2 * a * u * -68 + u * u * -19;
          G.beginPath(); G.arc(px, py, 1.8, 0, 7); G.fillStyle = '#3f86d8'; G.fill();
        }
      });
      dline(0, -47, 0, -56, 'rgba(63,134,216,.7)', 3);
    }
  };
  if (PO) PO.DECO.forEach(function (d) { DECO_DRAW[d.k] = function (t) { PO.drawDeco(G, d.k, t, U); }; });
  function drawDeco(g, DC, s, t) {
    G = g; U = 2 / s; D = 0; TT = t;
    g.save(); g.scale(s, s); g.lineJoin = 'round';
    DECO_DRAW[DC.k](t);
    g.restore();
  }

  // ---------- butterflies and other garden guests ----------
  var BFLY = [
    { k: 'cytrynek', n: 'cytrynek', c: '#f7e04a', c2: '#f0a81e', w: 3 },
    { k: 'bielinek', n: 'bielinek', c: '#ffffff', c2: '#3a3a4a', w: 3 },
    { k: 'modraszek', n: 'modraszek', c: '#8fc3ff', c2: '#3f6fd8', w: 3 },
    { k: 'pawik', n: 'rusałka pawik', c: '#d0533a', c2: '#3f6fd8', eye: 1, w: 2 },
    { k: 'paz', n: 'paź królowej', c: '#f7d36a', c2: '#1d2f6f', stripes: 1, w: 1 },
    { k: 'admiral', n: 'admirał', c: '#2a2333', c2: '#e2402f', band: 1, w: 1 }
  ];
  var BFB = {};
  BFLY.forEach(function (b) { BFB[b.k] = b; });
  function drawBfly(g, B, x, y, s, t, flip, open) {
    G = g; U = 1.4 / s;
    var flap = open ? 1 : 0.3 + 0.7 * Math.abs(Math.sin(t * 8));
    g.save(); g.translate(x, y); g.scale(s * (flip ? -1 : 1), s); g.rotate(0.12); g.lineJoin = 'round';
    g.save(); g.scale(flap, 1);
    [-1, 1].forEach(function (sd) {
      g.save(); g.scale(sd, 1);
      ell(7.5, -4, 8, 6.4, -0.5, B.c);
      // forewing stripes / band: clipped to the wing, its outline stroked again over their ends, and painted before the hindwing so they stay off it
      if (B.stripes || B.band) {
        G.save(); G.beginPath(); G.ellipse(7.5, -4, 8, 6.4, -0.5, 0, 7); G.clip();
        if (B.stripes) { dline(3, -10, 6, 2, B.c2, 1.6); dline(8, -11, 11, 0, B.c2, 1.6); } else dline(4, -1, 13, -9, B.c2, 2.6);
        G.restore(); ell(7.5, -4, 8, 6.4, -0.5, null);
      }
      ell(6, 5.5, 5.4, 4.4, 0.5, B.c);
      if (B.eye) { circ(9, -5, 3, B.c2); circ(9, -5, 1.2, '#f7d23a', true); }
      else if (B.stripes) circ(7, 8, 1.4, '#3f86d8', true);
      else if (B.band) dots([[11.2, -7, 1]], '#fff');
      else dots([[11.2, -6.6, 1.7]], B.c2); // tip spot kept inside the wing outline
      g.restore();
    });
    g.restore();
    ell(0, 0.5, 1.8, 7, 0, INK, true);
    dline(0, -6, 3, -11, INK, U); dline(0, -6, -3, -11, INK, U);
    g.restore();
  }
  function drawSnail(g, x, y, s, t, flip) {
    G = g; U = 1.8 / s;
    var e = Math.sin(t * 2) * 0.8;
    g.save(); g.translate(x, y); g.scale(s * (flip ? -1 : 1), s); g.lineJoin = 'round';
    path(function () { G.moveTo(-14, 0); G.quadraticCurveTo(-4, -3, 8, -2); G.quadraticCurveTo(12, -4, 13, -10); G.quadraticCurveTo(16, -12, 17, -7); G.quadraticCurveTo(18, 0, 10, 0); G.closePath(); }, '#c9d68a');
    dline(13.5, -9, 12 + e, -17, INK, U); dline(15.5, -9, 18 + e, -16, INK, U);
    dots([[12 + e, -17, 1.6], [18 + e, -16, 1.6]], INK);
    circ(-2, -10, 9.5, '#e9a65a');
    G.beginPath();
    for (var a = 0; a < Math.PI * 4; a += 0.2) { var r = 7.5 * (1 - a / (Math.PI * 4.6)); G.lineTo(-2 + Math.cos(a) * r, -10 + Math.sin(a) * r); }
    G.strokeStyle = INK; G.lineWidth = U; G.stroke();
    g.restore();
  }
  function drawWeed(g, x, y, s, t) {
    G = g; U = 1.8 / s;
    g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = 'round';
    stem(0, 0, 3, -12, 2, -24, 1.6, '#6a9a3a');
    for (var i = 0; i < 5; i++) leaf(0, 0, -Math.PI / 2 + (i - 2) * 0.6 + Math.sin(t * 1.5 + i) * 0.05, 13 + (i % 2) * 4, 4, i % 2 ? '#4e7a2e' : '#6a9a3a');
    for (var j = 0; j < 8; j++) { var a = j * Math.PI / 4; ell(2 + Math.cos(a) * 3.2, -25 + Math.sin(a) * 3.2, 2.4, 1.3, a, '#ffd84a', true); }
    circ(2, -25, 2.6, '#f2b51d');
    g.restore();
  }
  function drawBird(g, x, y, s, t, flip) {
    G = g; U = 1.8 / s;
    var ph = (t * 0.9) % 3, hop = ph < 0.3 ? Math.sin(ph / 0.3 * Math.PI) * 4 : 0, peck = ph > 1.6 && ph < 2 ? 0.35 : 0;
    g.save(); g.translate(x, y - hop * s); g.scale(s * (flip ? -1 : 1), s); g.lineJoin = 'round';
    // outlined legs with little forward-pointing feet; the feet stay on y = 0 and the body sits 3 units higher so the legs show
    G.beginPath(); [[-2.5, -3.6], [2.4, 2.8]].forEach(function (l) { G.moveTo(l[0], -8); G.lineTo(l[1], -0.3); G.moveTo(l[1] - 0.8, 0.2); G.lineTo(l[1], -0.3); G.lineTo(l[1] + 2.2, 0.2); });
    G.lineCap = 'round'; G.lineJoin = 'round'; G.strokeStyle = INK; G.lineWidth = 1.3 + U; G.stroke(); G.strokeStyle = '#e9a04a'; G.lineWidth = 1.3; G.stroke();
    g.translate(0, -3);
    path(function () { G.moveTo(-8, -8); G.lineTo(-18, -13); G.lineTo(-16, -6); G.closePath(); }, '#8a5a33');
    ell(0, -9, 10, 7.5, 0, '#8a5a33');
    ell(4, -8, 6, 5.5, 0, '#f08a24', true);
    ell(-2, -10, 6, 3.8, -0.3, '#6e4527');
    G.save(); G.translate(6, -14); G.rotate(peck);
    circ(1, -3, 6, '#8a5a33');
    ell(3, -1, 3.5, 3, 0, '#f08a24', true);
    dots([[2.5, -4.5, 1.2]], INK);
    path(function () { G.moveTo(6.5, -3.5); G.lineTo(11, -2.5); G.lineTo(6.5, -1.5); G.closePath(); }, '#f2b51d');
    G.restore();
    g.restore();
  }

  // the neighbours at the board (Tablica sąsiadów): the Zwierzątko animals (sp, drawn by NG.petArt), emoji when it is
  // missing. The index (o.a, st.farm.nb) is kept from the old order customers. fav: the seeds of their present.
  // Polish forms for "chce …" are in FORMS: [accusative singular, plural 2-4, plural 5+]
  var ANIMALS = [
    { e: '🦔', n: 'Pani Jeżowa', sp: 'jez', fav: 'truskawka' }, { e: '🐰', n: 'Pan Królik', sp: 'krolik', fav: 'marchewka' },
    { e: '🐿️', n: 'Pani Wiewiórka', sp: 'wiew', fav: 'kukurydza' }, { e: '🐹', n: 'Pani Świnka', sp: 'swinka', fav: 'salata' },
    { e: '🐹', n: 'Pan Chomik', sp: 'chomik', fav: 'slonecznik' }, { e: '🦡', n: 'Pan Borsuk', sp: 'borsuk', fav: 'dynia' },
    { e: '🦊', n: 'Pan Fenek', sp: 'fenek', fav: 'winogrono' }, { e: '🦊', n: 'Pani Lisica', sp: 'lis', fav: 'pomidor' }
  ];
  var nbCache = {};
  // the neighbour standing, feet on the bottom edge, fitted into a size x size canvas
  function nbCanvas(a, size) {
    var key = a + ':' + size;
    if (nbCache[key]) return nbCache[key];
    var N = ANIMALS[a] || ANIMALS[0], A = window.NG && NG.petArt, d = Math.min(3, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = Math.round(size * d); c.height = Math.round(size * d);
    var g = c.getContext('2d'); g.scale(d, d);
    try {
      if (!A || !A.draw || !A.spec || !A.spec(N.sp)) throw 0;
      var pet = { sp: N.sp, stage: 2, wear: {}, name: N.n }, Gm = A.geo(pet, 'stand'), s = Math.min(size * 0.94 / (Gm.x1 - Gm.x0), size * 0.9 / -Gm.top);
      g.translate(size / 2 - (Gm.x0 + Gm.x1) / 2 * s, size - 1); g.scale(s, s);
      A.draw(g, pet, { eye: 'open', mouth: 'smile' });
    } catch (e) { g.setTransform(d, 0, 0, d, 0, 0); g.font = Math.round(size * 0.7) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(N.e, size / 2, size / 2); }
    return (nbCache[key] = c);
  }
  // one of the child's own pets (NG.petArt.pets()), standing, for the hearts on favourite fruit
  function petCanvas(pet, size) {
    var key = 'p' + pet.id + ':' + pet.sp + ':' + pet.stage + ':' + size;
    if (nbCache[key]) return nbCache[key];
    var A = window.NG && NG.petArt, d = Math.min(3, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = Math.round(size * d); c.height = Math.round(size * d);
    var g = c.getContext('2d'); g.scale(d, d);
    try {
      var Gm = A.geo(pet, 'stand'), s = Math.min(size * 0.94 / (Gm.x1 - Gm.x0), size * 0.9 / -Gm.top);
      g.translate(size / 2 - (Gm.x0 + Gm.x1) / 2 * s, size - 1); g.scale(s, s);
      A.draw(g, pet, { eye: 'open', mouth: 'smile' });
    } catch (e) { g.setTransform(d, 0, 0, d, 0, 0); g.font = Math.round(size * 0.7) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♥', size / 2, size / 2); }
    return (nbCache[key] = c);
  }
  function nbUrl(a, size) { var key = 'u' + a + ':' + size; return nbCache[key] || (nbCache[key] = nbCanvas(a, size).toDataURL()); }
  var FORMS = {
    rzezucha: ['rzeżuchę', 'rzeżuchy', 'rzeżuch'], szczypiorek: ['szczypiorek', 'szczypiorki', 'szczypiorków'], rzodkiewka: ['rzodkiewkę', 'rzodkiewki', 'rzodkiewek'],
    slonecznik: ['słonecznik', 'słoneczniki', 'słoneczników'], marchewka: ['marchewkę', 'marchewki', 'marchewek'], kwiatek: ['kwiatek', 'kwiatki', 'kwiatków'],
    salata: ['sałatę', 'sałaty', 'sałat'], pomidor: ['pomidora', 'pomidory', 'pomidorów'], truskawka: ['truskawkę', 'truskawki', 'truskawek'], tulipan: ['tulipana', 'tulipany', 'tulipanów'],
    kukurydza: ['kukurydzę', 'kukurydze', 'kukurydz'], groszek: ['groszek', 'groszki', 'groszków'], winogrono: ['winogrono', 'winogrona', 'winogron'], dynia: ['dynię', 'dynie', 'dyń'],
    jajko: ['jajko', 'jajka', 'jajek'], mleko: ['butelkę mleka', 'butelki mleka', 'butelek mleka'], miod: ['słoik miodu', 'słoiki miodu', 'słoików miodu'], papryka: ['paprykę', 'papryki', 'papryk'], lawenda: ['lawendę', 'lawendy', 'lawend'], ogorek: ['ogórka', 'ogórki', 'ogórków'], mak: ['mak', 'maki', 'maków'], baklazan: ['bakłażana', 'bakłażany', 'bakłażanów'],
    jablko: ['jabłko', 'jabłka', 'jabłek'], gruszka: ['gruszkę', 'gruszki', 'gruszek'], orzechy: ['garść orzechów', 'garście orzechów', 'garści orzechów'], grzybek: ['grzybek', 'grzybki', 'grzybków']
  };
  if (KC0) for (var fk0 in KC0.FORMS) FORMS[fk0] = KC0.FORMS[fk0];
  if (PO) for (var fk1 in PO.FORMS) FORMS[fk1] = PO.FORMS[fk1];

  // thumbnails for decorations and butterflies
  var miscCache = {};
  function decoUrl(DC, size, sil) {
    var key = 'd:' + DC.k + ':' + size + ':' + (sil ? 1 : 0);
    if (miscCache[key]) return miscCache[key];
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    var g = c.getContext('2d'); g.scale(dpr, dpr);
    var s = size * 0.82 / Math.max(DC.w, DC.h);
    g.translate(size / 2, size / 2 + DC.h * s / 2);
    drawDeco(g, DC, s, 0.4);
    if (sil) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#c3cce0'; g.fillRect(0, 0, c.width, c.height); }
    return (miscCache[key] = c.toDataURL());
  }
  function bflyCanvas(B, size, sil) {
    var key = 'b:' + B.k + ':' + size + ':' + (sil ? 1 : 0);
    if (miscCache[key]) return miscCache[key];
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    var g = c.getContext('2d'); g.scale(dpr, dpr);
    drawBfly(g, B, size / 2, size / 2 + size * 0.04, size / 34, 0, false, true);
    if (sil) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#c3cce0'; g.fillRect(0, 0, c.width, c.height); }
    return (miscCache[key] = c);
  }
  function bflyUrl(B, size, sil) {
    var key = 'bu:' + B.k + ':' + size + ':' + (sil ? 1 : 0);
    return miscCache[key] || (miscCache[key] = bflyCanvas(B, size, sil).toDataURL());
  }

  function wpick(list, wf) {
    var tot = 0; list.forEach(function (x) { tot += wf(x); });
    var r = Math.random() * tot;
    for (var i = 0; i < list.length; i++) { r -= wf(list[i]); if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }


  // ---------- economy core (no DOM; NG.impl.ogrodek.core, used by the game and by the Node economy test) ----------
  // st: the save. pantry[k] = { b: grown from bought seeds, f: grown from free ones } (Zwierzątko reads it too).
  function pct(v, p) { return Math.floor(v * p / 100 + 1e-9); }
  function harvestBack(paid) { return pct(paid || 0, HARVEST_PCT); }
  function pantryCount(st, k) { var p = st.pantry[k]; return p ? (p.b || 0) + (p.f || 0) : 0; }
  // stars for n pieces of k from bought (b) or free (f) seeds; o.old: an order from before 2.42
  // what one piece from bought seeds is still worth at the board, in stars (not rounded): a plant pays ORDER_PCT of
  // its seed (HARVEST_PCT came back at the harvest), a farm item its share, grain like an egg, a kitchen product the sum
  // of its ingredients (the least of the alternatives). Something from free things only (cross-bred flowers, milk,
  // honey, fruit) is worth 0, and so is every product that needs one of them.
  var worthCache = {};
  function worth(k) {
    if (k in worthCache) return worthCache[k];
    var v = 0, X = FARM_ITEMS[k], P = BY[k], R = KC0 && KC0.RB[k];
    worthCache[k] = 0;   // no loops
    if (X) v = X.num * X.pct / (X.den * 100);
    else if (k === 'ziarno') v = BY.pszenica.price * PAY_MAX / (WHEAT_GRAIN * 100);
    else if (R) {
      for (var i = 0; i < R.in.length && v >= 0; i++) {
        var best = -1; KC0.alts(R.in[i]).forEach(function (a) { var w = worth(a); if (w > 0 && (best < 0 || w < best)) best = w; });
        v = best > 0 ? v + best * R.in[i][1] : -1;
      }
      if (v < 0) v = 0;
    } else if (P && !P.hyb) v = P.price * ORDER_PCT / 100;
    return (worthCache[k] = v);
  }
  function piecePay(k, n, bought, o) {
    if (KC0 && KC0.RB[k]) return n > 0 && bought && !(o && o.old) ? Math.floor(n * worth(k) + 1e-9) : 0;
    var X = FARM_ITEMS[k];
    if (X) return n > 0 && bought && !(o && o.old) ? Math.floor(n * X.num * X.pct / (X.den * 100) + 1e-9) : 0;
    var P = BY[k]; if (!P || n <= 0 || P.hyb) return 0;
    if (o && o.old) return n * Math.max(1, Math.round(P.price * (bought ? OLD_PAY : OLD_PAY_FREE)));
    return bought ? pct(n * P.price, ORDER_PCT) : 0;
  }
  // the most an order can pay (everything from bought seeds)
  function orderWorth(o) { var v = 0; for (var k in o.items) v += piecePay(k, o.items[k], true, o); return v; }
  function orderCanFill(st, o) { for (var k in o.items) if (pantryCount(st, k) < o.items[k]) return false; return true; }
  // what filling the order pays now: pieces from bought seeds are given first
  function orderPay(st, o) {
    var v = 0;
    for (var k in o.items) { var n = o.items[k], p = st.pantry[k] || {}, b = Math.min(p.b || 0, n); v += piecePay(k, b, true, o) + piecePay(k, n - b, false, o); }
    return v;
  }
  // takes the pieces out of the pantry and the order off the gate; returns the stars to pay (0 when it can't be filled)
  function orderFill(st, o) {
    if (!orderCanFill(st, o)) return -1;
    var pay = orderPay(st, o);
    for (var k in o.items) {
      var n = o.items[k], p = st.pantry[k], b = Math.min(p.b || 0, n);
      p.b = (p.b || 0) - b; p.f = (p.f || 0) - (n - b);
      if (p.b <= 0 && p.f <= 0) delete st.pantry[k];
    }
    st.orders = st.orders.filter(function (x) { return x !== o; });
    return pay;
  }
  // an order is worth about ORDER_TARGET stars (more cheap things or fewer dear ones), never more pieces than
  // there are beds, so one round of planting can fill it. Pet treats (P.pet, 5 ★ seeds) are not ordered.
  // season: the seasonal plants of this season may be asked for too
  function orderMake(st, lvl, beds, rnd, animals, season) {
    rnd = rnd || Math.random;
    var pool = PLANTS.concat(SEASONAL.filter(function (P) { return P.season === season; })).filter(function (P) { return P.lv <= lvl && !P.rare && !P.pet && !P.feed && P.h <= 48 && FORMS[P.k]; });
    if (!pool.length) pool = [BY.rzezucha];
    // often ask for something the child already has or is growing, so orders feel doable
    var near = pool.filter(function (P) { return pantryCount(st, P.k) > 0 || st.plots.some(function (pl) { return pl && pl.k === P.k; }); });
    function pick(excl) {
      var src = (near.length && rnd() < 0.55 ? near : pool).filter(function (P) { return P.k !== excl; });
      if (!src.length) src = pool.filter(function (P) { return P.k !== excl; });
      return src.length ? src[Math.floor(rnd() * src.length)] : null;
    }
    var used = st.orders.map(function (o) { return o.a; }), free = [];
    for (var a = 0; a < animals; a++) if (used.indexOf(a) < 0) free.push(a);
    var who = free.length ? free[Math.floor(rnd() * free.length)] : Math.floor(rnd() * animals);
    beds = Math.max(1, beds);
    var target = ORDER_TARGET[0] + rnd() * (ORDER_TARGET[1] - ORDER_TARGET[0]);
    var items = {}, A = pick(), B = pool.length > 1 && beds > 1 && rnd() < 0.4 ? pick(A.k) : null;
    var list = B ? [A, B] : [A], share = B ? [0.4 + rnd() * 0.2] : [1];
    if (B) share.push(1 - share[0]);
    var left = beds;
    list.forEach(function (P, i) {
      var n = Math.round(target * share[i] / Math.max(1, piecePay(P.k, 1, true)));
      n = Math.max(1, Math.min(n, left - (list.length - 1 - i)));
      items[P.k] = n; left -= n;
    });
    // with hens in the coop, some neighbours want eggs (instead of the second thing, sometimes only eggs)
    var hens = st.farm && Array.isArray(st.farm.hens) ? st.farm.hens.length : 0;
    if (hens && rnd() < 0.4) {
      var ks = Object.keys(items);
      if (ks.length > 1) delete items[ks[1]];
      else if (rnd() < 0.4) delete items[ks[0]];
      items.jajko = Math.max(2, Math.min(2 + Math.floor(rnd() * 5), hens * 3));
    }
    // with a cow or a beehive, some neighbours ask only for milk or honey: that pays hearts, no stars
    var cow = st.farm && st.farm.cow, bee = st.up && st.up.bee > 0 && !(st.off && st.off.bee);
    // with grown trees in the orchard, some ask only for fruit or nuts; once mushrooms were found, for mushrooms
    var KS = NG.farma && NG.farma.sad, S = st.farm && st.farm.sad, ripe = [], mush = false;
    if (KS && S && Array.isArray(S.trees)) {
      S.trees.forEach(function (tr) { var T = KS.TB[tr.k]; if (tr.m && T && ripe.indexOf(T.fruit) < 0) ripe.push(T.fruit); });
      mush = KS.MUSH.some(function (m) { return S.book && S.book[m.k] > 0; });
    }
    // with the kitchen open, some ask for something from it: flour, cookies, cheese, a bouquet (bouquets: two hearts)
    var kit = KC0 && st.farm && st.farm.kuchnia && st.farm.kuchnia.done;
    var fk = '';
    if (cow && rnd() < 0.25) items = { mleko: rnd() < 0.4 ? 2 : 1 };
    else if (kit && rnd() < 0.24) items = KC0.requestFor(st, rnd);
    else if (bee && rnd() < 0.15) items = { miod: 1 };
    else if (ripe.length && rnd() < 0.22) { fk = ripe[Math.floor(rnd() * ripe.length)]; items = {}; items[fk] = 2 + Math.floor(rnd() * 3); }
    else if (mush && rnd() < 0.08) { fk = 'grzybek'; items = { grzybek: rnd() < 0.3 ? 2 : 1 }; }
    if (fk) {
      // a neighbour who loves it comes, if not already at the board
      var fans = (FRUIT_FANS[fk] || []).filter(function (a) { return a < animals && used.indexOf(a) < 0; });
      if (fans.length) who = fans[Math.floor(rnd() * fans.length)];
    }
    return { id: st.nextId++, a: who, items: items };
  }
  // neighbours' liking: +1 point for a filled request; returns the new number of hearts when one more was reached
  function nbHearts(st, a) { var v = (st.farm.nb[a] || 0), h = 0; for (var i = 1; i < NB_AT.length; i++) if (v >= NB_AT[i]) h = i; return h; }
  function nbAdd(st, a, pts) { var before = nbHearts(st, a); st.farm.nb[a] = (st.farm.nb[a] || 0) + (pts || 1); var after = nbHearts(st, a); return after > before ? after : 0; }
  // a bouquet makes a neighbour twice as happy
  function orderPts(o) { return KC0 && Object.keys(o.items).some(function (k) { return KC0.BQ[k]; }) ? 2 : 1; }
  function plantAt(st, i, P, paid, now) { st.plots[i] = { k: P.k, t: now, paid: paid }; }
  // harvest bed i: zielnik, pantry (b or f), the bees' extra piece (always f); returns { P, back, bee, first }
  function harvestAt(st, i, beePct, rnd) {
    var pl = st.plots[i], P = BY[pl.k];
    st.plots[i] = null;
    var first = !st.book[P.k];
    st.book[P.k] = (st.book[P.k] || 0) + 1;
    if (P.feed) {
      // wheat: grain into the sack, all of its value goes on to the eggs (no stars back at the harvest)
      var gr = st.farm.grain, beeW = beePct > 0 && (rnd || Math.random)() * 100 < beePct;
      if (pl.paid > 0) gr.b += P.feed; else gr.f += P.feed;
      if (beeW) { gr.f += P.feed; st.book[P.k]++; }
      return { P: P, back: 0, bee: beeW, first: first, grain: P.feed * (beeW ? 2 : 1) };
    }
    var pt = st.pantry[P.k] = st.pantry[P.k] || { b: 0, f: 0 };
    if (pl.paid > 0) pt.b = (pt.b || 0) + 1; else pt.f = (pt.f || 0) + 1;
    var bee = beePct > 0 && (rnd || Math.random)() * 100 < beePct;
    if (bee) { pt.f = (pt.f || 0) + 1; st.book[P.k]++; }
    var kg = PO && P.pump ? PO.weigh(st, P, rnd) : 0;   // a pumpkin's weight (the biggest giant one counts at the Targ)
    return { P: P, back: harvestBack(pl.paid), bee: bee, first: first, kg: kg };
  }

  // ---------- NG.farmPantry: what Zwierzątko may feed from the pantry (food: its base value, Zwierzątko adds +50%) ----------
  // g: the pantry key here, k: Zwierzątko's drawing (and favourite) key. Pieces from free seeds are taken first.
  var PET_FOOD = [
    { g: 'jajko', k: 'jajko', n: 'Jajko', food: 30 }, { g: 'mleko', k: 'mleko', n: 'Mleko', food: 34 }, { g: 'miod', k: 'miod', n: 'Miód', food: 50, fun: 5 },
    { g: 'jablko', k: 'jablko', n: 'Jabłko', food: 30 }, { g: 'gruszka', k: 'gruszka', n: 'Gruszka', food: 35 },
    { g: 'orzechy', k: 'orzechy', n: 'Orzechy', food: 40 }, { g: 'grzybek', k: 'grzybek', n: 'Grzybek', food: 45 },
    { g: 'rzezucha', k: 'rzezucha', n: 'Rzeżucha', food: 30 }, { g: 'szczypiorek', k: 'szczypiorek', n: 'Szczypiorek', food: 30 },
    { g: 'rzodkiewka', k: 'rzodkiewka', n: 'Rzodkiewka', food: 32 }, { g: 'slonecznik', k: 'ziarenka', n: 'Pestki słonecznika', food: 32 },
    { g: 'marchewka', k: 'marchewka', n: 'Marchewka', food: 30 }, { g: 'salata', k: 'salata', n: 'Sałata', food: 32 },
    { g: 'pomidor', k: 'pomidor', n: 'Pomidor', food: 36 }, { g: 'truskawka', k: 'truskawka', n: 'Truskawka', food: 36, fun: 5 },
    { g: 'kukurydza', k: 'kukurydza', n: 'Kukurydza', food: 38 }, { g: 'groszek', k: 'groszek', n: 'Groszek', food: 36 },
    { g: 'winogrono', k: 'winogrona', n: 'Winogrona', food: 40 }, { g: 'dynia', k: 'dynia', n: 'Dynia', food: 50, fun: 5 },
    { g: 'papryka', k: 'papryka', n: 'Papryka', food: 36 }, { g: 'ogorek', k: 'ogorek', n: 'Ogórek', food: 36 },
    { g: 'baklazan', k: 'baklazan', n: 'Bakłażan', food: 38 },
    // from the kitchen (Farma 4): the keys Zwierzątko already has in FOODS
    { g: 'ciastko', k: 'ciastko', n: 'Ciasteczko', food: 50, fun: 5 }, { g: 'babeczka', k: 'babeczka', n: 'Babeczka', food: 60, fun: 10 },
    { g: 'ser', k: 'ser', n: 'Ser', food: 32 }, { g: 'placek', k: 'placek', n: 'Szarlotka', food: 55, fun: 10 },
    // cakes (the same keys as Zwierzątko's foods; it shows only the ones it can draw)
    { g: 'tort_truskawki', k: 'tort_truskawki', n: 'Tort truskawkowy', food: 70, fun: 10 }, { g: 'tort_jablka', k: 'tort_jablka', n: 'Tort jabłkowy', food: 70, fun: 10 },
    { g: 'tort_gruszki', k: 'tort_gruszki', n: 'Tort gruszkowy', food: 70, fun: 10 }, { g: 'tort_orzechy', k: 'tort_orzechy', n: 'Tort orzechowy', food: 70, fun: 10 },
    { g: 'tort_winogrona', k: 'tort_winogrona', n: 'Tort winogronowy', food: 70, fun: 10 }
  ];
  var SAVE_KEY = 'naukagry.ogrodek';

  // the garden's plant pen for the orchard (games/farma-sad.js draws a young tree's seed and sprout with it);
  // the caller scales g to plant units first, k = px per unit (for the line width)
  NG.farma = NG.farma || {};
  NG.farma.pen = {
    begin: function (g, k, t) { G = g; D = 0; TT = t || 0; U = clamp(k * 1.7, 1.1, 2.4) / k; LEAF = '#5cbc4b'; LEAF2 = '#3f9a3f'; STEMC = '#4f9f3f'; g.lineJoin = 'round'; },
    seed: function (f) { seedStage(f); }, sprout: function (f) { sprout(f); }, leaf: leaf, flower: smallFlower,
    // a flower's head as it blooms in the garden (for the kitchen's bouquets), centre at 0,0, ~12 across
    bloom: function (P) { bloomHead(P); },
    // Farma 6 (games/farma-linki.js): a ripe plant's picture (dataURL) for the other games
    thumb: function (k, size) { return BY[k] ? thumbUrl(BY[k], size, false) : ''; },
    produce: function (k, size) { return BY[k] ? produceUrl(BY[k], size) : ''; }
  };
  NG.farma.plants = BY;
  // the head alone of any flower kind: the round heads, a lavender spike, an orchid blossom
  function bloomHead(P) {
    if (P.type === 'spike') {
      G.save(); G.translate(0, 8);
      stem(0, 6, 0, -4, 0, -16, 1.4, '#6f9a6a');
      for (var j = 0; j < 7; j++) bead((j % 2 ? 2 : -2), -2 - j * 3.2, 2.6, P.pc, '#5b3f9a');
      G.restore();
    } else if (P.type === 'orchid') {
      for (var i = 0; i < 5; i++) { var a = -Math.PI / 2 + i * Math.PI * 2 / 5; ell(Math.cos(a) * 5, Math.sin(a) * 5, 5, 3.4, a, P.pc); }
      ell(0, 2.5, 3, 3.6, 0, '#a43aa8'); circ(0, 0, 1.6, '#f7d23a');
    } else if (P.head === 'sun') { G.save(); G.scale(0.62, 0.62); flowerHead(P); G.restore(); }
    else flowerHead(P);
  }
  function farmRead() { try { var o = JSON.parse(localStorage.getItem(SAVE_KEY)); return o && typeof o === 'object' && o.pantry && typeof o.pantry === 'object' ? o : null; } catch (e) { return null; } }
  NG.farmPantry = {
    // [{ g, k, n, food, fun, have }] for everything in the pantry that pets eat
    list: function () {
      var o = farmRead(); if (!o) return [];
      return PET_FOOD.map(function (c) { var p = o.pantry[c.g], n = p ? Math.max(0, (+p.f || 0) + (+p.b || 0)) : 0; return { g: c.g, k: c.k, n: c.n, food: c.food, fun: c.fun, have: n }; })
        .filter(function (c) { return c.have > 0; });
    },
    // takes one piece (free ones first: they pay nothing at the board); true when there was one
    take: function (g) {
      var o = farmRead(), p = o && o.pantry[g];
      if (!p || !((+p.f || 0) + (+p.b || 0) > 0)) return false;
      if ((+p.f || 0) > 0) p.f = +p.f - 1; else p.b = +p.b - 1;
      if (!((+p.f || 0) > 0) && !((+p.b || 0) > 0)) delete o.pantry[g];
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
    }
  };

  NG.register('ogrodek', {
    meta: { name: 'Farma', price: 'nasiona od 5 ★', bg: '#dff3d2', music: 'meadow' },
    // the economy without DOM, for the Node economy test
    core: { PLANTS: PLANTS, BY: BY, PAY_MAX: PAY_MAX, HARVEST_PCT: HARVEST_PCT, ORDER_PCT: ORDER_PCT, harvestBack: harvestBack, piecePay: piecePay,
      orderWorth: orderWorth, orderPay: orderPay, orderCanFill: orderCanFill, orderFill: orderFill, orderMake: orderMake, plantAt: plantAt, harvestAt: harvestAt, pantryCount: pantryCount,
      FARM_ITEMS: FARM_ITEMS, NB_AT: NB_AT, nbAdd: nbAdd, nbHearts: nbHearts, PET_FOOD: PET_FOOD, worth: worth, HYBRIDS: HYBRIDS, orderPts: orderPts, SEASONAL: SEASONAL, DB: DB },
    medals: [
      { id: 'h10', stat: 'harvest', at: 10, tier: 1, text: '10 plonów' },
      { id: 'h50', stat: 'harvest', at: 50, tier: 2, text: '50 plonów' },
      { id: 'h150', stat: 'harvest', at: 150, tier: 3, text: '150 plonów' },
      { id: 'e20', stat: 'eggs', at: 20, tier: 1, text: '20 jajek' },
      { id: 'e150', stat: 'eggs', at: 150, tier: 2, text: '150 jajek' },
      { id: 'nb5', stat: 'nbheart', at: 5, tier: 3, text: '5 serduszek sąsiada' },
      { id: 'm20', stat: 'milk', at: 20, tier: 1, text: '20 butelek mleka' },
      { id: 'f30', stat: 'fruit', at: 30, tier: 1, text: '30 owoców z sadu' },
      { id: 'g20', stat: 'mush', at: 20, tier: 2, text: '20 grzybków' }
    ].concat(KC0 ? [{ id: 'c20', stat: 'cooked', at: 20, tier: 1, text: '20 przysmaków z kuchni' }, { id: 'bk10', stat: 'bkinds', at: 10, tier: 3, text: 'Wszystkie bukiety' }] : [])
      .concat(PO ? [{ id: 'rb10', stat: 'ribbons', at: 10, tier: 2, text: '10 wstążek z Targu' }, { id: 'rg5', stat: 'gold', at: 5, tier: 3, text: '5 złotych wstążek' }] : []),
    quests: [
      { id: 'harvest', stat: 'harvest', n: [2, 3], text: 'Zbierz {n} {plony} na Farmie', forms: ['plon', 'plony', 'plonów'] },
      { id: 'water', stat: 'water', n: [1], text: 'Podlej rośliny na Farmie' },
      { id: 'eggs', stat: 'eggs', n: [2, 4], text: 'Zbierz {n} {jajka} na Farmie', forms: ['jajko', 'jajka', 'jajek'] }
    ],
    stickers: [
      { id: 'fast', emoji: '🌱', name: 'Pierwsza szybka roślinka' },
      { id: 'motyl', emoji: '🦋', name: 'Pierwszy złapany motyl' },
      { id: 'motyle', emoji: '🌈', name: 'Wszystkie motyle' },
      { id: 'order', emoji: '🧺', name: 'Pierwsze zamówienie' },
      { id: 'deco', emoji: '🍄', name: 'Pierwsza ozdoba' },
      { id: 'hen', emoji: '🐔', name: 'Pierwsza kura' },
      { id: 'egg', emoji: '🥚', name: 'Pierwsze jajko' },
      { id: 'heart', emoji: '💛', name: 'Serduszko od sąsiada' },
      { id: 'friend', emoji: '🏡', name: 'Najlepszy sąsiad' },
      { id: 'cow', emoji: '🐄', name: 'Pierwsza krowa' },
      { id: 'stado', emoji: '🐮', name: 'Stado czterech krów' },
      { id: 'milk', emoji: '🥛', name: 'Pierwsze mleko' },
      { id: 'honey', emoji: '🍯', name: 'Pierwszy miód' }
    ].concat(NG.farma && NG.farma.krowa && NG.farma.krowa.SAD_OPEN ? [{ id: 'bridge', emoji: '🌉', name: 'Most do sadu' }] : [])
      .concat(NG.farma && NG.farma.sad ? [{ id: 'tree', emoji: '🌳', name: 'Pierwsze drzewko' }, { id: 'fruit', emoji: '🍎', name: 'Pierwsze owoce z sadu' }, { id: 'mush', emoji: '🍄', name: 'Pierwszy grzybek' }] : [])
      .concat(KC0 ? [{ id: 'kuchnia', emoji: '🍳', name: 'Kuchnia na farmie' }, { id: 'ciastko', emoji: '🍪', name: 'Pierwsze wypieki' }, { id: 'bukiet', emoji: '💐', name: 'Pierwszy bukiet' }, { id: 'krzyzowka', emoji: '🌷', name: 'Pierwsza krzyżówka' }] : [])
      .concat(PO ? [{ id: 'pora', emoji: '🍂', name: 'Nowa pora roku' }, { id: 'choinka', emoji: '🎄', name: 'Ubrana choinka' }, { id: 'pisanki', emoji: '🥚', name: 'Koszyk pisanek' },
        { id: 'wstazka', emoji: '🎀', name: 'Pierwsza wstążka z Targu' }, { id: 'zlota', emoji: '🥇', name: 'Złota wstążka' }, { id: 'dynia', emoji: '🎃', name: 'Konkurs dyń' }] : [])
      .concat(NG.farma && NG.farma.pomocnik ? NG.farma.pomocnik.STICKERS : []),
    mount: function (el, ctx) {
      var S = window.Skarbonka;
      var st = ctx.load({ v: 1, plots: [], pouch: {}, book: {}, wet: [], wateredDay: '', seenHelp: false });
      var lvl = ctx.level();
      var K = NG.farma && NG.farma.kury;   // the Kurnik (games/farma-kury.js)
      var KR = K && NG.farma.krowa;        // the meadow, the cow and the bridge (games/farma-krowa.js)
      var KS = KR && NG.farma.sad;         // the orchard: trees, fruit and mushrooms (games/farma-sad.js)
      var KC = KS && KC0;                  // the kitchen and the bouquets (games/farma-kuchnia.js)
      var KP = KC && PO;                   // the seasons, the events and the Targ (games/farma-pory.js)
      var PM = K && NG.farma.pomocnik;     // the child's pet helps on the farm (games/farma-pomocnik.js)
      migrate();
      function upLv(k) { return clamp(st.up[k] | 0, 0, UB[k].v.length - 1); }
      function upV(k) { return UB[k].v[st.off[k] ? 0 : upLv(k)]; }   // a bought upgrade can be switched off (st.off)
      function baseCount() { return Math.min(MAX_PLOTS, 4 + Math.floor(lvl / 5)); }
      function plotCount() { return Math.min(MAX_PLOTS_UP, baseCount() + upV('plot')); }
      function nextPlotLevel() { var n = baseCount(); return n >= MAX_PLOTS ? 0 : (n - 3) * 5; }
      function maxOrders() { return upV('stall'); }
      function canBoost() { return upV('can') * HOUR; }
      function compostBoost() { return upV('comp') * HOUR; }

      function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
      function migrate() {
        if (!Array.isArray(st.plots)) st.plots = [];
        if (!Array.isArray(st.wet)) st.wet = [];
        if (!isObj(st.pouch)) st.pouch = {};
        if (!isObj(st.book)) st.book = {};
        var td = today();
        if (!(st.v >= 2)) {
          // v1 -> v2: one watering per day becomes one can per finished learning set
          st.cans = { d: st.wateredDay === td ? td : '', used: st.wateredDay === td ? 1 : 0 };
          // earlier harvests count toward the new medals (set directly: no quest progress, no toasts)
          var total = 0; for (var k in st.book) total += +st.book[k] || 0;
          if (total && NG.meta && NG.meta._read) {
            try { var m = NG.meta._read(); m.stats.ogrodek = m.stats.ogrodek || {}; m.stats.ogrodek.harvest = Math.max(m.stats.ogrodek.harvest || 0, total); NG.meta._write(m); } catch (e) {}
          }
          st.newsV2 = !!st.seenHelp;
          st.v = 2;
        }
        if (!isObj(st.cans)) st.cans = { d: '', used: 0 };
        if (!(st.compost >= 0)) st.compost = 0;
        if (!isObj(st.pantry)) st.pantry = {};
        if (!isObj(st.bfly)) st.bfly = {};
        if (!Array.isArray(st.guests)) st.guests = [];
        if (!Array.isArray(st.orders)) st.orders = [];
        if (!Array.isArray(st.deco)) st.deco = [];
        st.deco = st.deco.filter(function (d) { return d && DB[d.k]; });
        st.guests = st.guests.filter(function (gs) { return gs && /^(snail|weed|butterfly|bird)$/.test(gs.k); });
        st.orders = st.orders.filter(function (o) { return o && isObj(o.items) && Object.keys(o.items).every(function (k) { return FARM_ITEMS[k] || BY[k] && !BY[k].pet || KC0 && KC0.RB[k]; }); });   // pet treats are no longer ordered
        // 2.42: orders already at the gate keep the reward they showed (old rates)
        if (!(st.eco >= 1)) { st.orders.forEach(function (o) { o.old = 1; }); st.eco = 1; }
        if (typeof st.guestT !== 'number') st.guestT = 0;
        if (typeof st.orderT !== 'number') st.orderT = 0;
        if (!(st.nextId > 0)) st.nextId = 1;
        if (!isObj(st.up)) st.up = {};
        if (!isObj(st.off)) st.off = {};
        if (!isObj(st.tank)) st.tank = { n: 0, t: 0 };
        if (!(st.tank.n >= 0)) st.tank.n = 0;
        // 2.43 Farma: st.farm (scene, hens, grain, neighbours' liking); everything above stays as it was
        if (K) K.farmInit(st, Date.now());
        else if (!isObj(st.farm)) st.farm = { zone: 'ogrod', hens: [], coop: 0, grain: { b: 0, f: 0 }, trough: { b: 0, f: 0 }, nb: {} };
        if (!isObj(st.farm.nb)) st.farm.nb = {};
        if (!(st.v >= 3)) { st.v = 3; if (st.seenHelp) st.newsFarm = true; }
        // 2.46 Farma 2: the meadow, the cow, honey and the bridge (st.farm.cow, hay, meadow, honey, most)
        if (KR) KR.krowaInit(st, Date.now());
        if (!(st.v >= 4)) { st.v = 4; if (st.seenHelp && !st.newsFarm) st.newsF2 = true; }
        // 2.48 Farma 3: the orchard (st.farm.sad: trees, mushrooms, the orchard's Zielnik); the bridge opens it
        if (KS) {
          KS.sadInit(st, Date.now());
          if (!(st.v >= 5)) { st.v = 5; if (st.seenHelp && !st.newsFarm && !st.newsF2) st.newsF3 = true; }
        }
        // 2.53 Farma 4: the kitchen (st.farm.kuchnia, opened with a pack), cross-breeding (st.farm.hyb)
        if (KC) {
          KC.kuchniaInit(st, Date.now());
          if (!(st.v >= 6)) { st.v = 6; if (st.seenHelp && !st.newsFarm) st.newsF4 = true; }   // after an earlier news card, on the next visit
        }
        // 2.56 Farma 5: seasons, events and the Targ (st.farm.pory); the season card says what is new
        if (KP) { PO.poryInit(st); if (!(st.v >= 7)) st.v = 7; }
        // 2.59 Pomocnik: st.farm.pom (the chosen helper, today's jobs and treats); only adds fields
        if (PM) PM.pomInit(st);
      }
      // the child's pets (Zwierzątko) whose favourite food k is: a heart on that fruit
      var petsCache = null;
      function myPets() { if (!petsCache) { try { petsCache = NG.petArt && NG.petArt.pets ? NG.petArt.pets() : []; } catch (e) { petsCache = []; } } return petsCache; }
      function favPets(k) { var A = NG.petArt; return myPets().filter(function (p) { var sp = A && A.spec && A.spec(p.sp); return sp && sp.fav && sp.fav.indexOf(k) >= 0; }); }
      // a cross-bred flower is a surprise until it was first harvested
      function known(P) { return !P.hyb || st.book[P.k] > 0; }
      function pname(P) { return known(P) ? P.n : 'niespodzianka'; }
      function favNote(k) { var f = favPets(k); return f.length ? '♥ ' + f.map(function (p) { return p.name; }).join(', ') + ' to uwielbia' : ''; }

      // ---------- DOM ----------
      var root = document.createElement('div'); root.className = 'og';
      var style = document.createElement('style'); style.textContent = CSS + (KC0 ? KC0.CSS : '') + (KP ? PO.CSS : ''); root.appendChild(style);
      var cvWrap = document.createElement('div'); cvWrap.className = 'og-cv'; root.appendChild(cvWrap);
      var cv = document.createElement('canvas'); cvWrap.appendChild(cv);
      var banner = document.createElement('div'); banner.className = 'og-banner'; banner.hidden = true; cvWrap.appendChild(banner);
      var chip = document.createElement('button'); chip.type = 'button'; chip.className = 'og-chip'; chip.hidden = true; chip.setAttribute('aria-label', 'Kompost'); cvWrap.appendChild(chip);
      // Farma 5: the season badge (top left); a tap shows what this season brings
      var season = KP ? PO.cur() : '', extrasKey = '', seaBtn = null, cards = null;
      if (KP) {
        seaBtn = document.createElement('button'); seaBtn.type = 'button'; seaBtn.className = 'og-sea'; cvWrap.appendChild(seaBtn); root.classList.add('sea');
        seaBtn.onclick = function () { cards.openSeason(); };
      }
      function syncSea() { if (seaBtn) { seaBtn.innerHTML = PO.svgSeason(season); seaBtn.setAttribute('aria-label', 'Pora roku: ' + PO.SN[season].n); } }
      var bar = document.createElement('div'); bar.className = 'og-bar'; root.appendChild(bar);
      function mkBtn(svg, label) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'og-btn';
        b.innerHTML = svg + '<span class="lb">' + label + '</span>';
        bar.appendChild(b); return b;
      }
      var bShop = mkBtn(SVG_SEED, 'Sklep'), bCan = mkBtn(svgCan(false), 'Konewka'), bOrders = mkBtn(SVG_BOARD, 'Tablica'), bBook = mkBtn(SVG_BOOK, 'Zielnik');
      // arrows at the sides: Ogródek <-> Kurnik <-> Łąka <-> Sad. A scene opens when the one before it is in use:
      // the meadow with the first hen, the orchard when the bridge is built (only once KR.SAD_OPEN is on).
      // The kitchen is left of the garden (the farmhouse); its arrow shows once there is a cow (the pack needs milk).
      var ZONES = KC ? ['kuchnia', 'ogrod', 'podworko', 'laka', 'sad'] : KR ? ['ogrod', 'podworko', 'laka', 'sad'] : K ? ['ogrod', 'podworko'] : ['ogrod'];
      var ZNAME = { kuchnia: 'Kuchnia', ogrod: 'Ogródek', podworko: 'Kurnik', laka: 'Łąka', sad: 'Sad' };
      function zoneOpen(z) {
        if (ZONES.indexOf(z) < 0) return false;
        if (z === 'laka') return st.farm.hens.length > 0 || !!st.farm.cow;
        if (z === 'sad') return !!(KR.SAD_OPEN && st.farm.most && st.farm.most.done);
        if (z === 'kuchnia') return !!st.farm.kuchnia.done;
        return true;
      }
      function zoneShown(z) { return z !== 'kuchnia' || zoneOpen(z) || !!st.farm.cow; }
      function near(side) { var z = ZONES[ZONES.indexOf(zone) + side]; return z && zoneShown(z) ? z : undefined; }
      var zone = zoneOpen(st.farm.zone) ? st.farm.zone : 'ogrod', zoneT = 0;
      var SVG_LOCK = '<svg viewBox="0 0 16 18" width="14" height="16" aria-hidden="true" style="vertical-align:-2px;margin-left:3px"><path d="M4 8 V5.5 a4 4 0 0 1 8 0 V8" fill="none" stroke="#1d2f6f" stroke-width="2"/><rect x="2" y="8" width="12" height="9" rx="2" fill="#e3a008" stroke="#1d2f6f" stroke-width="1.8"/></svg>';
      function navBtn(side) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'og-nav ' + (side < 0 ? 'l' : 'r');
        b.innerHTML = '<b aria-hidden="true">' + (side < 0 ? '‹' : '›') + '</b><span></span><i class="dot" hidden></i>';
        b.onclick = function () { var z = near(side); if (!z) return; if (zoneOpen(z)) goZone(z); else lockedZone(z); };
        cvWrap.appendChild(b); return b;
      }
      var navL = navBtn(-1), navR = navBtn(1);
      // something waiting in a scene: ripe plants or honey, eggs in the nests, hay to rake or milk in the cow
      function zoneAlert(z) {
        var now = Date.now();
        if (z === 'ogrod') { for (var i = 0; i < plotCount(); i++) if (st.plots[i] && progress(st.plots[i], now) >= 1) return true; return !!(KR && st.farm.honey.n); }
        if (z === 'podworko') return !!(K && K.eggsWaiting(st));
        if (z === 'laka') return !!(KR && (KR.milkWaiting(st) || KR.meadowReady(st, now) && st.farm.hay < KR.hayCap(st)));
        if (z === 'sad') return !!(KS && KS.waiting(st));
        if (z === 'kuchnia') return !!(KC && KC.readyCount(st, now) > 0);
        return false;
      }
      function syncNav() {
        [[navL, near(-1)], [navR, near(1)]].forEach(function (p) {
          var b = p[0], z = p[1], open = z && zoneOpen(z);
          b.hidden = !z; if (!z) return;
          var key = z + (open ? '' : '-');
          if (b.dataset.z !== key) { b.dataset.z = key; b.querySelector('span').innerHTML = ZNAME[z] + (open ? '' : SVG_LOCK); }
          b.classList.toggle('lock', !open);
          b.querySelector('.dot').hidden = !open || !zoneAlert(z);
        });
      }
      function lockedZone(z) {
        ctx.sfx('tap');
        if (z === 'laka') { toast('Łąka otworzy się, gdy kupisz pierwszą kurę.'); openShop(firstEmpty(), 'kury'); }
        else if (z === 'sad') openBridge();
        else if (z === 'kuchnia') scenes.kuchnia.openPack();
      }
      function goZone(z, quiet) {
        if (!zoneOpen(z) || z === zone) return;
        zone = z; st.farm.zone = z; save();
        closeInfo(); closeSheet(); drag = null; down = null;
        var s0 = scenes[z]; if (s0 && s0.reset) s0.reset();
        zoneT = performance.now();
        layout(); syncNav(); updateBar();
        if (!quiet) ctx.sfx('whoosh');
      }
      function scene() { return zone === 'ogrod' ? null : scenes[zone] || null; }
      el.appendChild(root);
      var g = cv.getContext('2d');
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      var W = 0, H = 0, dpr = 1, cells = [], skyH = 60, bgCache = null, yard = null, scenes = {};
      var raf = 0, running = true, timers = [], lastDraw = 0, t0 = performance.now();
      var particles = [], flyers = [], labels = [], watering = null, info = null, infoTimer = 0, sheet = null, modal = null, droop = [], pops = {}, decoPop = {};
      var down = null, drag = null;

      function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
      function save() {
        // keep only watered days still relevant to planted plots
        var min = today();
        st.plots.forEach(function (pl) { if (pl) { var d = dstr(new Date(pl.t)); if (d < min) min = d; } });
        if (KS) st.farm.sad.trees.forEach(function (tr) { if (!tr.m) { var d = dstr(new Date(tr.t)); if (d < min) min = d; } });   // young trees grow on those days too
        st.wet = st.wet.filter(function (d) { return d >= min; });
        ctx.save(st);
      }
      function toast(text) {
        ctx.toast(text);
        var ts = el.querySelectorAll('.ng-toast'), t = ts[ts.length - 1];
        // #stage > * gives every stage child inset:0; pin the toast to the top centre instead
        if (t) { t.style.cssText += ';inset:auto;top:14px;left:50%;right:auto;bottom:auto;white-space:normal;width:max-content;max-width:calc(100% - 24px);text-align:center'; }
      }
      function bump(b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }

      // ---------- growth ----------
      // real time on watered days (planting day counts as watered) + boosts in pl.extra (cans, compost).
      // Fast plants (h <= 2) keep the planting day's water through the next day too, so one planted
      // late in the evening does not stall at midnight.
      function nextDay(d) { return dstr(new Date(dayRange(d)[1])); }
      function freeDays(pl) {
        var plantDay = dstr(new Date(pl.t)), P = BY[pl.k];
        return P && P.fast ? [plantDay, nextDay(plantDay)] : [plantDay];
      }
      function progress(pl, now) {
        var P = BY[pl.k]; if (!P) return 0;
        var plantDay = dstr(new Date(pl.t)), ms = 0, seen = {};
        var days = st.wet.concat(freeDays(pl));
        for (var i = 0; i < days.length; i++) {
          var d = days[i]; if (seen[d] || d < plantDay) continue; seen[d] = 1;
          var r = dayRange(d), s = Math.max(r[0], pl.t), e = Math.min(r[1], now);
          if (e > s) ms += e - s;
        }
        ms += pl.extra || 0;
        return ms / (P.h * HOUR);
      }
      function wateredToday(pl) { var td = today(); return st.wet.indexOf(td) >= 0 || freeDays(pl).indexOf(td) >= 0; }
      function thirsty(pl, now) { return pl && progress(pl, now) < 1 && !wateredToday(pl); }

      // ---------- watering cans: one per finished learning set today ----------
      function setsToday() {
        var n = 0;
        try { n = (S.todayStats && S.todayStats().sets) || 0; } catch (e) {}
        if (!n) { try { var s = S.get(); if (s && s.days && s.days.last === today()) n = 1; } catch (e) {} } // older wallet copies
        return n;
      }
      function cansUsed() { return st.cans.d === today() ? st.cans.used || 0 : 0; }
      function cansLeft() { return Math.max(0, setsToday() - cansUsed()); }
      function wetToday() { return st.wet.indexOf(today()) >= 0; }
      // rain barrel: one can every RAIN while not full (a full barrel doesn't bank rain)
      function tankCap() { return upV('tank'); }
      function tankFill(now) {
        var cap = tankCap(), T = st.tank, before = T.n;
        if (!cap) return false;
        if (T.n > cap) T.n = cap;
        if (!T.t || T.t > now) T.t = now;
        while (T.n < cap && now - T.t >= RAIN) { T.n++; T.t += RAIN; }
        if (T.n >= cap) T.t = now;
        return T.n !== before;
      }
      function waterLeft() { return cansLeft() + (tankCap() ? st.tank.n : 0); }

      // ---------- pantry and orders ----------
      function pantryN(k) { return pantryCount(st, k); }
      function itemUrl(k, size) {
        if (KC0 && KC0.RB[k]) return KC0.productPic(k, size);
        if (!FARM_ITEMS[k]) return BY[k] ? thumbUrl(BY[k], size, false) : '';
        if (k === 'jajko') return K ? K.eggPic(size) : '';
        if (KS && (KS.FRUITS[k] || k === 'grzybek')) return KS.fruitPic(k, size);
        return !KR ? '' : k === 'mleko' ? KR.milkPic(size) : KR.honeyPic(size);
      }
      // the cow's milk and the beehive's honey, from timestamps (also while the app was closed)
      function hiveLv() { return upV('bee') ? upLv('bee') : 0; }
      function farmTick(now) { return (KR ? KR.cowTick(st, now) + KR.honeyTick(st, now, hiveLv()) : 0) + (KS ? KS.sadTick(st, now, st.wet) : 0); }
      function orderValue(o) { return orderWorth(o); }
      function payFor(o) { return orderPay(st, o); }
      function canFill(o) { return orderCanFill(st, o); }
      function itemsText(o) {
        var parts = Object.keys(o.items).map(function (k) {
          var n = o.items[k], f = FORMS[k] || [BY[k].n, BY[k].n, BY[k].n], few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
          return n === 1 ? f[0] : n + ' ' + (few ? f[1] : f[2] || f[1]);
        });
        return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' i ' + parts[parts.length - 1] : parts[0];
      }
      function makeOrder() { return orderMake(st, lvl, plotCount(), Math.random, ANIMALS.length, season); }
      function spawnOrders(now) {
        var changed = false, guard = 0;
        if (!st.orderT) st.orderT = now; // the first order comes right away
        while (st.orders.length < maxOrders() && now >= st.orderT && guard++ < 10) { st.orders.push(makeOrder()); st.orderT += ORDER_EVERY; changed = true; }
        if (st.orders.length >= maxOrders() && st.orderT < now) st.orderT = now; // a full gate doesn't bank orders
        return changed;
      }
      function fillOrder(o) {
        var A = ANIMALS[o.a] || ANIMALS[0], pay = orderFill(st, o);
        if (pay < 0) return;
        st.orderT = Math.max(st.orderT, Date.now() + ORDER_AFTER);
        if (pay > 0) ctx.refund(pay, 'zamówienie: ' + A.n);
        // the neighbour likes the child a bit more; a new heart brings free seeds of the neighbour's favourite
        var pts = orderPts(o), heart = nbAdd(st, o.a, pts), gift = heart && BY[A.fav] ? A.fav : '';
        if (gift) st.pouch[gift] = (st.pouch[gift] || 0) + 2;
        save();
        ctx.sfx('coin');
        toast(A.n + ' dziękuje!' + (pay > 0 ? ' +' + pay + ' ★' : '') + (pts > 1 ? ' ♥♥' : ' ♥'));
        if (heart) later(function () { ctx.sfx('star'); toast('♥ ' + heart + ' od: ' + A.n + '! Prezent: 2 × ' + BY[gift].n + ' (nasiona).'); bump(bShop); }, 1900);
        ctx.stat('orders', 1);
        if (heart) { ctx.stat('nbheart', heart, 'max'); ctx.sticker('heart'); if (heart >= 5) ctx.sticker('friend'); }
        ctx.sticker('order');
        updateBar();
      }
      function declineOrder(o) {
        st.orders = st.orders.filter(function (x) { return x !== o; });
        st.orderT = Math.max(st.orderT, Date.now() + ORDER_AFTER);
        save(); ctx.sfx('close'); updateBar();
      }

      // ---------- guests: snails, weeds, butterflies, birds ----------
      function hasDeco(k) { return st.deco.some(function (d) { return d.k === k; }); }
      function newGuest(kind) {
        if (!kind) {
          var w = { snail: 3, weed: 3, butterfly: 2.5, bird: hasDeco('budka') ? 3.5 : 1.5 };
          kind = wpick(Object.keys(w), function (k) { return w[k]; });
        }
        var n = plotCount(), c = Math.floor(Math.random() * n);
        // spread guests over the beds
        for (var tries = 0; tries < 6 && st.guests.some(function (x) { return x.c === c; }); tries++) c = Math.floor(Math.random() * n);
        var gs = { id: st.nextId++, k: kind, c: c, f: Math.random() };
        if (kind === 'butterfly') gs.sp = wpick(BFLY, function (b) { return b.w; }).k;
        return gs;
      }
      function spawnGuests(now) {
        if (!st.guestT) { st.guests.push(newGuest('snail')); st.guestT = now + GUEST_EVERY; return true; }
        var changed = false, guard = 0;
        while (now >= st.guestT && guard++ < 20) {
          if (st.guests.length >= MAX_GUESTS) { st.guestT = now + GUEST_EVERY * (0.75 + Math.random() * 0.5); break; }
          st.guests.push(newGuest()); changed = true;
          st.guestT += GUEST_EVERY * (0.75 + Math.random() * 0.5);
        }
        return changed;
      }
      function guestPos(gs, t) {
        var n = plotCount(), c = cells[gs.c < n ? gs.c : gs.c % n];
        if (!c) return null;
        var s = clamp(c.k * 0.8, 0.85, 1.45), f = gs.f, x, y, mv = reduced ? 0 : 1;
        if (gs.k === 'snail') { x = c.bx + c.bw * (0.2 + 0.6 * f) + Math.sin(t * 0.2 + f * 9) * c.bw * 0.1 * mv; y = c.by + c.bh + 2; }
        else if (gs.k === 'weed') { x = c.bx + c.bw * (f < 0.5 ? 0.15 : 0.85); y = c.by + c.bh * 0.66; }
        else if (gs.k === 'butterfly') { x = c.baseX + Math.sin(t * 0.55 + f * 6) * c.bw * 0.3 * mv; y = c.by - c.h * 0.22 + Math.cos(t * 0.8 + f * 5) * c.h * 0.08 * mv; }
        else { x = c.bx + c.bw * (0.22 + 0.56 * f); y = c.by + c.bh + 1; }
        return { x: x, y: y, s: s, cy: gs.k === 'butterfly' ? y : y - 10 * s };
      }
      function guestAt(x, y) {
        var t = (performance.now() - t0) / 1000;
        for (var i = st.guests.length - 1; i >= 0; i--) {
          var p = guestPos(st.guests[i], t);
          if (p && Math.hypot(x - p.x, y - p.cy) < 30 * Math.max(1, p.s * 0.9)) return st.guests[i];
        }
        return null;
      }
      function drawGuests(t) {
        st.guests.forEach(function (gs) {
          var p = guestPos(gs, t); if (!p) return;
          var tt = reduced ? 0.3 : t + gs.f * 10;
          if (gs.k === 'snail') drawSnail(g, p.x, p.y, p.s, tt, Math.cos(t * 0.2 + gs.f * 9) < 0);
          else if (gs.k === 'weed') drawWeed(g, p.x, p.y, p.s, tt);
          else if (gs.k === 'butterfly') drawBfly(g, BFB[gs.sp] || BFLY[0], p.x, p.y, p.s * 1.15, tt, Math.cos(t * 0.55 + gs.f * 6) < 0, reduced);
          else drawBird(g, p.x, p.y, p.s, tt, gs.f > 0.5);
        });
      }
      function tapGuest(gs) {
        var t = (performance.now() - t0) / 1000, p = guestPos(gs, t);
        st.guests = st.guests.filter(function (x) { return x !== gs; });
        var msg = '';
        if (gs.k === 'snail' || gs.k === 'weed') {
          st.compost++;
          msg = (gs.k === 'snail' ? 'Ślimak idzie na łąkę.' : 'Chwast wyrwany!') + ' +1 kompost';
          ctx.sfx('pop');
          if (p) for (var j = 0; j < 8; j++) particles.push({ x: p.x, y: p.cy, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 80, life: 0.6, c: j % 2 ? '#8a5a33' : '#5cbc4b', r: 2.6 });
          bump(chip);
        } else if (gs.k === 'butterfly') {
          var B = BFB[gs.sp] || BFLY[0], first = !(st.bfly[B.k] > 0);
          st.bfly[B.k] = (st.bfly[B.k] || 0) + 1;
          msg = (first ? 'Nowy motyl: ' : 'Złapany motyl: ') + B.n + '!';
          ctx.sfx('pop');
          if (p) {
            var br = bBook.getBoundingClientRect(), cr = cvWrap.getBoundingClientRect();
            flyers.push({ img: bflyCanvas(B, 64, false), x0: p.x, y0: p.y, x1: br.left + br.width / 2 - cr.left, y1: Math.min(H - 10, br.top - cr.top), s: 56, start: performance.now(), btn: bBook });
          }
        } else {
          var seed = Math.random() < 0.6 ? 'rzezucha' : 'szczypiorek';
          st.pouch[seed] = (st.pouch[seed] || 0) + 1;
          msg = 'Ptaszek przyniósł nasionko: ' + BY[seed].n + '!';
          ctx.sfx('pop');
          bump(bShop);
        }
        save();
        toast(msg);
        ctx.stat('guests', 1);
        if (gs.k === 'butterfly') {
          ctx.stat('butterflies', 1);
          ctx.sticker('motyl');
          if (BFLY.every(function (b) { return st.bfly[b.k] > 0; })) ctx.sticker('motyle');
        }
        updateBar();
      }

      // ---------- decorations ----------
      function decoScale() { return clamp(Math.min(W, (H - skyH) * 0.75) / 380, 0.75, 1.5); }
      function decoPos(d) { return { x: d.x * W, y: skyH + 12 + d.y * Math.max(10, H - skyH - 16) }; }
      function decoHit(d, x, y) { var DC = DB[d.k], p = decoPos(d), s = decoScale(); return Math.abs(x - p.x) < DC.w * s / 2 + 8 && y < p.y + 10 && y > p.y - DC.h * s - 8; }
      function decoAt(x, y) {
        var sorted = st.deco.slice().sort(function (a, b) { return b.y - a.y; }); // front first
        for (var i = 0; i < sorted.length; i++) if (decoHit(sorted[i], x, y)) return sorted[i];
        return null;
      }
      function decoCount(k) { return st.deco.filter(function (d) { return d.k === k; }).length; }
      function buyDeco(DC) {
        if (st.deco.length >= MAX_DECO) { toast('W ogródku jest już dużo ozdób.'); return false; }
        if (!ctx.spend(DC.price, 'ozdoba: ' + DC.n)) { toast('Za mało gwiazdek'); return false; }
        var d = { id: st.nextId++, k: DC.k, x: 0.25 + Math.random() * 0.5, y: 0.9 + Math.random() * 0.08 };
        st.deco.push(d); save();
        decoPop[d.id] = performance.now();
        ctx.sfx('buy');
        closeSheet();
        if (zone !== 'ogrod') goZone('ogrod', true);   // decorations stand in the garden (also from the Targ)
        toast('Przesuń ozdobę palcem, gdzie chcesz!');
        ctx.stat('deco', 1);
        ctx.sticker('deco');
        return true;
      }

      // ---------- layout ----------
      function layout() {
        var r = cvWrap.getBoundingClientRect();
        W = Math.max(1, r.width); H = Math.max(1, r.height);
        dpr = Math.min(3, window.devicePixelRatio || 1);
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        skyH = clamp(H * 0.12, 54, 100);
        var n = plotCount(), total = n < MAX_PLOTS_UP ? n + 1 : n;
        // the grid with the biggest plants: wide screens get more columns, so the beds fill the whole width
        var side = K ? (W < 560 ? 30 : 64) : 8, gy = skyH + 8, gw = W - 2 * side, gh = H - gy - 6;
        var cols = 2, rows = 1, cw = 0, ch = 0, best = -1;
        for (var cc = 1; cc <= total; cc++) {
          var rw = Math.ceil(total / cc), ch0 = gh / rw, cw0 = Math.min(gw / cc, ch0 * 1.6), kk = Math.min(ch0 * 0.7, cw0 * 1.05);
          if (kk > best * 1.04) { best = kk; cols = cc; rows = rw; cw = cw0; ch = ch0; }
        }
        var ox = (W - cw * cols) / 2;
        cells = [];
        for (var i = 0; i < total; i++) {
          var c = i % cols, rr = Math.floor(i / cols);
          var x = ox + c * cw, y = gy + rr * ch;
          var bx = x + 6, bw = cw - 12, sy = y + ch * 0.64, bh = Math.min(ch * 0.3, bw * 0.55);
          cells.push({ x: x, y: y, w: cw, h: ch, bx: bx, by: sy, bw: bw, bh: bh, baseX: x + cw / 2, baseY: sy + bh * 0.4,
            k: Math.min(ch * 0.7, cw * 1.05, 260) / 100, locked: i >= n, col: c, row: rr });
        }
        for (var z in scenes) scenes[z].layout();
        buildBg();
        drawFrame(performance.now());
      }
      function buildBg() {
        bgCache = document.createElement('canvas'); bgCache.width = cv.width; bgCache.height = cv.height;
        var b = bgCache.getContext('2d'); b.scale(dpr, dpr);
        var sc0 = scene();
        if (sc0 && sc0.indoor) { sc0.bg(b, W, H, skyH); return; }   // the kitchen draws its own walls and floor
        var PL = KP ? PO.PAL[season] : null, snow = season === 'zima';   // the season's palette (Farma 5)
        var sky = b.createLinearGradient(0, 0, 0, skyH);
        sky.addColorStop(0, PL ? PL.sky0 : '#bfe3ff'); sky.addColorStop(1, PL ? PL.sky1 : '#e9f6ff');
        b.fillStyle = sky; b.fillRect(0, 0, W, skyH + 2);
        // far hills
        b.fillStyle = PL ? PL.hill : '#b5e09a';
        b.beginPath(); b.moveTo(0, skyH);
        for (var x = 0; x <= W + 20; x += 20) b.lineTo(x, skyH - 10 - Math.sin(x / 70) * 8 - Math.sin(x / 23) * 3);
        b.lineTo(W, skyH); b.closePath(); b.fill();
        if (snow) { b.lineWidth = 1.5; b.strokeStyle = 'rgba(29,47,111,.3)'; b.stroke(); }
        var gr = b.createLinearGradient(0, skyH, 0, H);
        gr.addColorStop(0, PL ? PL.gr0 : '#9edb78'); gr.addColorStop(1, PL ? PL.gr1 : '#7fc65c');
        b.fillStyle = gr; b.fillRect(0, skyH, W, H - skyH);
        // grass tufts (deterministic)
        b.strokeStyle = PL ? PL.tuft : 'rgba(42,138,86,.35)'; b.lineWidth = 1.5; b.lineCap = 'round';
        var seed = 7; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
        for (var i = 0; i < W * H / 1400; i++) {
          var tx = rnd() * W, ty = skyH + 10 + rnd() * (H - skyH - 10);
          b.beginPath(); b.moveTo(tx - 3, ty); b.lineTo(tx - 4, ty - 5); b.moveTo(tx, ty); b.lineTo(tx, ty - 7); b.moveTo(tx + 3, ty); b.lineTo(tx + 4, ty - 5); b.stroke();
        }
        var dots = PL ? PL.dots : ['#fff', '#ffe27a', '#ffc0d8'];
        for (i = 0; i < W / 30; i++) { var fx = rnd() * W, fy = skyH + 14 + rnd() * (H - skyH - 20); b.fillStyle = dots[i % dots.length]; b.beginPath(); b.arc(fx, fy, 2.2, 0, 7); b.fill(); }
        // fence (the meadow and the orchard have their own)
        var sc = scene(), fy0 = skyH - 22;
        if (!(sc && sc.noFence)) {
          b.fillStyle = '#fff'; b.strokeStyle = INK; b.lineWidth = 2;
          b.beginPath(); b.rect(-2, fy0 + 6, W + 4, 5); b.rect(-2, fy0 + 15, W + 4, 5); b.fill(); b.stroke();
          if (snow) PO.snowCap(b, -2, W + 2, fy0 + 6, 3, 1.4);
          for (x = 6; x < W; x += 22) {
            b.fillStyle = '#fff'; b.strokeStyle = INK; b.lineWidth = 2;
            b.beginPath(); b.moveTo(x, skyH + 2); b.lineTo(x, fy0 + 2); b.lineTo(x + 5, fy0 - 3); b.lineTo(x + 10, fy0 + 2); b.lineTo(x + 10, skyH + 2); b.closePath(); b.fill(); b.stroke();
            if (snow) { b.beginPath(); b.moveTo(x - 1, fy0 + 2); b.lineTo(x + 5, fy0 - 5); b.lineTo(x + 11, fy0 + 2); b.quadraticCurveTo(x + 5, fy0 + 4, x - 1, fy0 + 2); b.fillStyle = '#fff'; b.fill(); b.lineWidth = 1.2; b.strokeStyle = 'rgba(29,47,111,.6)'; b.stroke(); }
          }
        }
        if (sc) sc.bg(b, W, H, skyH);
        else if (KP) gardenDecor(b);
      }
      // the garden's side margins on a wide screen: the season's little things (flowers, pumpkins, snow mounds)
      function gardenDecor(b) {
        var x0 = 1e9, x1 = 0, K0 = NG.farma && NG.farma.kury;
        cells.forEach(function (c) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x + c.w); });
        [[0, x0], [x1, W]].forEach(function (m, side) {
          var mw = m[1] - m[0]; if (mw < 70) return;
          var s = clamp(mw / 110, 0.8, 1.6), n = 0;
          for (var y = skyH + 70 * s; y < H - 10; y += 90 * s, n++) {
            var x = m[0] + mw * (0.3 + 0.4 * (((n + side) * 37) % 10) / 10);
            if (x < 64 || x > W - 64) x = clamp(x, 64, W - 64);
            if (x < m[0] + 10 || x > m[1] - 10) continue;
            b.save(); b.translate(x, y); b.scale(s, s);
            if (!PO.groundBit(b, season, n + side * 3) && K0) K0.drawFlowers(b, n + side);
            b.restore();
          }
        });
      }

      // ---------- drawing ----------
      function rrect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      function drawBed(c, wet) {
        rrect(c.bx, c.by, c.bw, c.bh, 12); g.fillStyle = '#c98b4f'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
        rrect(c.bx + 6, c.by + 5, c.bw - 12, c.bh - 11, 9); g.fillStyle = wet ? '#5e3b22' : '#8a5a33'; g.fill();
        if (season === 'zima') { rrect(c.bx + 3, c.by - 3, c.bw - 6, 8, 4); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(29,47,111,.7)'; g.stroke(); }
        g.strokeStyle = wet ? 'rgba(0,0,0,.18)' : 'rgba(0,0,0,.14)'; g.lineWidth = 2;
        for (var i = 1; i <= 2; i++) {
          var yy = c.by + 5 + (c.bh - 11) * i / 3;
          g.beginPath(); g.moveTo(c.bx + 14, yy); g.quadraticCurveTo(c.baseX, yy + 3, c.bx + c.bw - 14, yy); g.stroke();
        }
        if (wet) { g.fillStyle = 'rgba(160,210,255,.6)'; [[0.25, 0.35], [0.7, 0.6], [0.45, 0.75]].forEach(function (q) { g.beginPath(); g.ellipse(c.bx + c.bw * q[0], c.by + c.bh * q[1], 4, 1.6, 0, 0, 7); g.fill(); }); }
      }
      function drawCloud(x, y, s) {
        g.fillStyle = '#fff'; g.strokeStyle = 'rgba(29,47,111,.25)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, 10 * s, Math.PI * 0.5, Math.PI * 1.5); g.arc(x + 12 * s, y - 8 * s, 12 * s, Math.PI, 0); g.arc(x + 26 * s, y - 2 * s, 9 * s, Math.PI * 1.3, Math.PI * 0.5); g.closePath(); g.fill(); g.stroke();
      }
      function drawSun(t) {
        var x = W - 38, y = skyH * 0.4, r = 14;
        g.save(); g.translate(x, y); g.rotate(t * 0.15);
        g.strokeStyle = '#f2b51d'; g.lineWidth = 3; g.lineCap = 'round';
        for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5; g.beginPath(); g.moveTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5)); g.lineTo(Math.cos(a) * (r + 11), Math.sin(a) * (r + 11)); g.stroke(); }
        g.restore();
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#ffd84a'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.fillStyle = INK; g.beginPath(); g.arc(x - 4.5, y - 2, 1.5, 0, 7); g.arc(x + 4.5, y - 2, 1.5, 0, 7); g.fill();
        g.beginPath(); g.arc(x, y + 1, 5, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
        if (season === 'zima') {
          // a knitted winter hat with a pompom
          g.beginPath(); g.moveTo(x - 13, y - 6); g.quadraticCurveTo(x - 12, y - 24, x + 1, y - 25); g.quadraticCurveTo(x + 13, y - 23, x + 13, y - 6); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
          rrect(x - 15, y - 9, 30, 6, 3); g.fillStyle = '#fff'; g.fill(); g.stroke();
          g.beginPath(); g.arc(x + 2, y - 27, 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke();
        }
      }
      // a glass cloche over a winter plant (P.cloche)
      function drawCloche(c, P, p) {
        var ex = plantExtent(P, p), hw = clamp(ex[1] * c.k * 1.1 + 8, 26, c.bw * 0.46), h = clamp(ex[0] * c.k + 14, 34, c.h * 0.62), x = c.baseX, y = c.baseY + 2;
        g.save(); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x - hw, y); g.lineTo(x - hw, y - h * 0.5); g.quadraticCurveTo(x - hw, y - h, x, y - h); g.quadraticCurveTo(x + hw, y - h, x + hw, y - h * 0.5); g.lineTo(x + hw, y); g.closePath();
        g.fillStyle = 'rgba(214,236,252,.3)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.75)'; g.stroke();
        g.beginPath(); g.moveTo(x - hw * 0.66, y - h * 0.18); g.quadraticCurveTo(x - hw * 0.7, y - h * 0.78, x - hw * 0.18, y - h * 0.86); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
        g.beginPath(); g.ellipse(x, y, hw, 4, 0, 0, 7); g.lineWidth = 1.6; g.strokeStyle = 'rgba(29,47,111,.5)'; g.stroke();
        if (season === 'zima') { g.beginPath(); g.ellipse(x, y - h + 3, hw * 0.42, 4, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(29,47,111,.6)'; g.stroke(); }
        g.beginPath(); g.arc(x, y - h - 4, 5, 0, 7); g.fillStyle = 'rgba(220,240,255,.95)'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.restore();
      }
      // the garden gate: animals with orders wait here
      var GATE_X = KP ? 58 : 14, GATE_W = 46;   // right of the season badge
      function gateHit(x, y) { return x < GATE_X + GATE_W + 44 && y > skyH - 52 && y < skyH + 8; }
      // the rain barrel (left of the sun) and the beehive (right of the gate) stand in the garden once bought
      function barrelAt() { var k = clamp(skyH / 100, 0.5, 0.85); return { x: W - 88 * Math.max(0.8, k), y: skyH + 4, k: k }; }
      // the beehive stands left of the barrel (since 2.46: it gives honey, so it is away from the gate)
      function hiveAt() { var k = clamp(skyH / 100, 0.5, 0.8), b = barrelAt(); return { x: b.x - 70 * Math.max(0.8, b.k) - 4, y: skyH + 3, k: k }; }
      function drawUpsInGarden(t) {
        if (tankCap()) { var b = barrelAt(); g.save(); g.translate(b.x, b.y); g.scale(b.k, b.k); drawUp(g, 'tank', st.tank.n / tankCap()); g.restore(); }
        if (upV('bee')) {
          var h = hiveAt(); g.save(); g.translate(h.x, h.y); g.scale(h.k, h.k);
          drawUp(g, 'bee', 0); g.restore();
          // honey jars waiting at the hive
          var hn = KR ? st.farm.honey.n : 0;
          if (hn) {
            var bob = reduced ? 0 : Math.sin(t * 2.6) * 2, jx = h.x - 30 * h.k, jy = h.y - 74 * h.k + bob;
            g.save(); g.translate(jx, jy); g.scale(0.85, 0.85); KR.drawHoney(g); g.restore();
            g.beginPath(); g.arc(jx + 13, jy - 15, 9, 0, 7); g.fillStyle = '#2a8a56'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
            g.fillStyle = '#fff'; g.font = '14px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(hn), jx + 13, jy - 14);
            if (!reduced) sparkle(jx + 14 + Math.cos(t * 2) * 8, jy + Math.sin(t * 2.4) * 8, 4, 0.5 + 0.5 * Math.sin(t * 3));
          }
        }
      }
      function hiveHit(x, y) { if (!upV('bee')) return false; var h = hiveAt(); return x > h.x - 50 * h.k && x < h.x + 40 * h.k + 8 && y < h.y + 6 && y > h.y - 100 * h.k; }
      function tapHive() {
        var now = Date.now(); farmTick(now);
        var n = KR ? KR.honeyCollect(st, now) : 0, h = hiveAt();
        if (!n) {
          var lv = hiveLv();
          toast(!KR ? 'Pszczoły pracują w ogródku.' : !lv ? 'Ul jest wyłączony.' : 'Pszczoły robią miód. Słoik za ' + hoursText(Math.max(60000, st.farm.honey.t + KR.HONEY_EVERY - now)) + '.');
          ctx.sfx('tap'); return;
        }
        save(); ctx.sfx('harvest');
        var br = bBook.getBoundingClientRect(), cr = cvWrap.getBoundingClientRect();
        flyers.push({ url: KR.honeyPic(64), x0: h.x, y0: h.y - 60 * h.k, x1: br.left + br.width / 2 - cr.left, y1: Math.min(H - 10, br.top - cr.top), s: 52, start: performance.now(), btn: bBook });
        toast((n === 1 ? 'Słoik miodu' : n + ' słoiki miodu') + ' w spiżarni!');
        ctx.stat('honey', n); ctx.sticker('honey');
        updateBar();
      }
      function barrelHit(x, y) { if (!tankCap()) return false; var b = barrelAt(); return Math.abs(x - b.x) < 34 * b.k + 8 && y < b.y + 6 && y > b.y - 96 * b.k; }
      function drawGate(t) {
        var x0 = GATE_X, w = GATE_W, top = skyH - 24, y1 = skyH + 2;
        g.save(); g.lineWidth = 2; g.strokeStyle = INK; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, top + 4); g.quadraticCurveTo(x0 + w / 2, top - 12, x0 + w, top + 4); g.lineTo(x0 + w, y1); g.closePath();
        g.fillStyle = '#e9b97a'; g.fill(); g.stroke();
        g.strokeStyle = 'rgba(29,47,111,.45)'; g.lineWidth = 1.5;
        for (var i = 1; i < 4; i++) { var xx = x0 + w * i / 4; g.beginPath(); g.moveTo(xx, y1); g.lineTo(xx, top + 2 - (i === 2 ? 6 : 3)); g.stroke(); }
        g.beginPath(); g.moveTo(x0, top + 14); g.lineTo(x0 + w, top + 14); g.stroke();
        g.fillStyle = '#c98b4f'; g.strokeStyle = INK; g.lineWidth = 2;
        [x0 - 5, x0 + w - 1].forEach(function (px) { rrect(px, top - 2, 6, y1 - top + 2, 2); g.fill(); g.stroke(); });
        if (st.orders.length) {
          var A = ANIMALS[st.orders[0].a] || ANIMALS[0], bob = reduced ? 0 : Math.sin(t * 2.4) * 2;
          var nz = 44; void A;
          g.drawImage(nbCanvas(st.orders[0].a, 64), x0 + w + 20 - nz / 2, y1 + 4 + bob - nz, nz, nz);
          g.textAlign = 'center';
          var bxp = x0 + w + 32, byp = top - 6;
          g.beginPath(); g.arc(bxp, byp, 10, 0, 7); g.fillStyle = st.orders.some(canFill) ? '#2a8a56' : '#cf412d'; g.fill(); g.strokeStyle = INK; g.stroke();
          g.fillStyle = '#fff'; g.font = '15px ' + FONT; g.textBaseline = 'middle'; g.fillText(String(st.orders.length), bxp, byp + 1);
        }
        g.restore();
      }
      function drawDrop(x, y, s) {
        g.beginPath(); g.arc(x, y, 11 * s, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.moveTo(x, y - 7 * s); g.quadraticCurveTo(x + 6 * s, y + 1 * s, x, y + 5 * s); g.quadraticCurveTo(x - 6 * s, y + 1 * s, x, y - 7 * s); g.fillStyle = '#3f86d8'; g.fill();
      }
      function sparkle(x, y, r, a) {
        g.save(); g.globalAlpha = a; g.fillStyle = '#ffd84a'; g.strokeStyle = INK; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); g.stroke();
        g.restore();
      }
      function drawCan(x, y, tilt) {
        g.save(); g.translate(x, y); g.rotate(tilt); g.lineWidth = 2.5; g.strokeStyle = INK; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(14, -6); g.lineTo(34, -20); g.lineTo(37, -16); g.lineTo(18, 2); g.closePath(); g.fillStyle = '#9fc3ea'; g.fill(); g.stroke();
        g.beginPath(); g.ellipse(36, -18, 4, 6, -0.9, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-16, -14); g.lineTo(16, -14); g.lineTo(16, 14); g.quadraticCurveTo(16, 18, 12, 18); g.lineTo(-12, 18); g.quadraticCurveTo(-16, 18, -16, 14); g.closePath(); g.fillStyle = '#6fa8e8'; g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-10, -14); g.quadraticCurveTo(0, -30, 10, -14); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-11, -9, 4, 20);
        g.restore();
      }
      function drawLabel(l) {
        g.save(); g.globalAlpha = Math.min(1, l.life * 2);
        g.font = '18px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        var w = g.measureText(l.text).width + 18, x = clamp(l.x, w / 2 + 4, W - w / 2 - 4);
        rrect(x - w / 2, l.y - 14, w, 28, 12); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.fillStyle = INK; g.fillText(l.text, x, l.y + 1);
        g.restore();
      }

      function drawFrame(now) {
        if (!W) return;
        var t = (now - t0) / 1000, wall = Date.now(), td = today();
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        if (bgCache) g.drawImage(bgCache, 0, 0, W, H);
        var sc = scene();
        if (!(sc && sc.indoor)) {
          drawSun(t);
          var cx1 = ((t * 6) % (W + 120)) - 60, cx2 = ((t * 4 + W * 0.55) % (W + 120)) - 60;
          drawCloud(cx1, skyH * 0.35, 0.8); drawCloud(cx2, skyH * 0.62, 0.6);
        }
        if (sc) sc.draw(t, now);
        else drawGarden(t, now, wall, td);
        if (helper) helper.draw(t, now);
        // the season: snowflakes, leaves or petals falling outside
        if (KP && !(sc && sc.indoor)) PO.fx(g, W, H, 0, t, season, reduced);
        // particles
        var dt = Math.min(0.05, (now - (drawFrame.last || now)) / 1000); drawFrame.last = now;
        particles = particles.filter(function (q) {
          q.life -= dt; if (q.life <= 0) return false;
          q.vy += 260 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
          if (q.k === 'star') sparkle(q.x, q.y, q.r, Math.min(1, q.life * 2));
          else { g.beginPath(); g.fillStyle = q.c; g.globalAlpha = Math.min(1, q.life * 3); g.arc(q.x, q.y, q.r, 0, 7); g.fill(); g.globalAlpha = 1; }
          return true;
        });
        labels = labels.filter(function (l) { l.life -= dt; if (l.life <= 0) return false; drawLabel(l); return true; });
        flyers = flyers.filter(function (f) {
          var u = (now - f.start) / 800; if (u >= 1) { bump(f.btn || bBook); return false; }
          var e = u * u * (3 - 2 * u), x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * 80;
          var s = f.s * (1 - u * 0.5);
          if (f.url) { if (!f.img) { f.img = new Image(); f.img.src = f.url; } if (f.img.complete) g.drawImage(f.img, x - s / 2, y - s / 2, s, s); }
          else g.drawImage(f.img, x - s / 2, y - s / 2, s, s);
          return true;
        });
        // a soft flash when the scene changes
        if (zoneT) { var za = 1 - (now - zoneT) / 300; if (za > 0) { g.fillStyle = 'rgba(255,255,255,' + (za * 0.8).toFixed(3) + ')'; g.fillRect(0, 0, W, H); } else zoneT = 0; }
      }
      function drawGarden(t, now, wall, td) {
        drawGate(t);
        drawUpsInGarden(t);
        var wetT = st.wet.indexOf(td) >= 0, objs = [];
        // pass 1: beds; plants and decorations are drawn afterwards, sorted by depth
        cells.forEach(function (c, i) {
          if (c.locked) {
            g.save(); g.setLineDash([7, 6]); rrect(c.bx, c.by, c.bw, c.bh, 12); g.fillStyle = 'rgba(255,255,255,.25)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke(); g.restore();
            var lx = c.baseX, ly = c.by + c.bh * 0.42;
            g.lineWidth = 2.5; g.strokeStyle = INK; g.fillStyle = '#e3a008';
            g.beginPath(); g.arc(lx, ly - 7, 6, Math.PI, 0); g.stroke();
            rrect(lx - 9, ly - 7, 18, 14, 3); g.fill(); g.stroke();
            g.fillStyle = 'rgba(29,47,111,.75)'; g.font = Math.round(clamp(c.bw / 8, 14, 18)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'top';
            g.fillText(nextPlotLevel() ? 'od poziomu ' + nextPlotLevel() : 'Ulepszenia', lx, ly + 10);
            return;
          }
          var pl = st.plots[i];
          drawBed(c, pl && (wetT || wateredToday(pl)));
          if (!pl) {
            var pulse = reduced ? 1 : 0.5 + 0.5 * Math.sin(t * 2.2 + i);
            var r = Math.min(c.bh * 0.28, 18);
            g.save(); g.globalAlpha = 0.8 + 0.2 * pulse;
            g.beginPath(); g.arc(c.baseX, c.by + c.bh * 0.48, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
            g.beginPath(); g.moveTo(c.baseX - r * 0.5, c.by + c.bh * 0.48); g.lineTo(c.baseX + r * 0.5, c.by + c.bh * 0.48); g.moveTo(c.baseX, c.by + c.bh * 0.48 - r * 0.5); g.lineTo(c.baseX, c.by + c.bh * 0.48 + r * 0.5); g.lineWidth = 3; g.stroke();
            g.restore();
            return;
          }
          var P = BY[pl.k]; if (!P) return;
          var p = Math.min(1, progress(pl, wall)), th = p < 1 && !wateredToday(pl);
          // seed sign for young plants
          if (p < 0.4) {
            var sx = c.bx + 16, sy2 = c.by + 6, ss = clamp(c.bw * 0.22, 22, 34);
            g.beginPath(); g.moveTo(sx, sy2 + 4); g.lineTo(sx, sy2 - ss * 0.5); g.strokeStyle = '#8a5a33'; g.lineWidth = 3; g.stroke();
            rrect(sx - ss / 2, sy2 - ss * 1.35, ss, ss, 5); g.fillStyle = '#fff8ea'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
            g.drawImage(thumbCanvas(P, 48, false), sx - ss / 2 + 2, sy2 - ss * 1.35 + 2, ss - 4, ss - 4);
          }
          if (p < 1) {
            var pw = c.bw * 0.5, px = c.baseX - pw / 2, py = c.by + c.bh - 11;
            rrect(px, py, pw, 7, 3.5); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
            if (p > 0.02) { rrect(px, py, Math.max(7, pw * p), 7, 3.5); g.fillStyle = th ? '#c9b25a' : '#5cbc4b'; g.fill(); }
            rrect(px, py, pw, 7, 3.5); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
          }
          objs.push({ y: c.baseY, f: function () {
            droop[i] = (droop[i] || 0) + ((th ? 1 : 0) - (droop[i] || 0)) * 0.06;
            if (Math.abs(droop[i] - (th ? 1 : 0)) < 0.01) droop[i] = th ? 1 : 0;
            var sway = reduced ? 0 : Math.sin(t * 1.3 + i * 1.7) * 0.035 * (1 - droop[i] * 0.7);
            var pop = pops[i] ? clamp(1 - (now - pops[i]) / 500, 0, 1) : 0;
            var bounce = p >= 1 ? 1 + (reduced ? 0 : Math.sin(t * 3 + i) * 0.025) : 1 + Math.sin(pop * Math.PI) * 0.15;
            g.save(); g.translate(c.baseX, c.baseY); g.scale(bounce, bounce);
            drawPlant(g, P, p, c.k, droop[i], reduced ? 0.3 : t + i, sway);
            g.restore();
            if (P.cloche) drawCloche(c, P, p);
            if (th) drawDrop(c.x + c.w - 22, c.y + 22 + (reduced ? 0 : Math.sin(t * 2.5 + i) * 3), clamp(c.w / 150, 0.8, 1.1));
            if (p >= 1) for (var s = 0; s < 3; s++) {
              var aa = t * 0.8 + s * 2.1 + i, rr2 = c.k * 42;
              sparkle(c.baseX + Math.cos(aa) * rr2, c.baseY - c.k * 45 + Math.sin(aa * 1.3) * c.k * 30, 4 + 2 * Math.sin(t * 4 + s), 0.5 + 0.5 * Math.sin(t * 3 + s * 2));
            }
          } });
        });
        var ds = decoScale();
        st.deco.forEach(function (d) {
          var pp = decoPos(d);
          objs.push({ y: pp.y, f: function () {
            var lifted = drag && drag.d === d && drag.moving, pop = decoPop[d.id] ? clamp(1 - (now - decoPop[d.id]) / 600, 0, 1) : 0;
            var sc = ds * (lifted ? 1.12 : 1 + Math.sin(pop * Math.PI) * 0.25);
            g.save(); g.translate(pp.x, pp.y);
            g.beginPath(); g.ellipse(0, 0, DB[d.k].w * sc * 0.42, 5 * sc, 0, 0, 7); g.fillStyle = 'rgba(29,47,111,' + (lifted ? 0.25 : 0.12) + ')'; g.fill();
            if (lifted) g.translate(0, -6);
            drawDeco(g, DB[d.k], sc, reduced ? 0.4 : t);
            g.restore();
          } });
        });
        if (env.helper) env.helper(objs);   // the helper walks between the rows of beds
        objs.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { o.f(); });
        drawPollen(t, now, wall);
        drawGuests(t);
        // watering can animation
        if (watering) {
          var wt = (now - watering.start) / watering.per, idx = Math.floor(wt);
          if (idx >= watering.list.length) { var wb = watering.boost / HOUR, wtank = watering.tank; watering = null; toast((wtank ? 'Woda z beczki! ' : 'Podlane! ') + 'Rośliny urosły o ' + wb + ' ' + plural(wb, 'godzinę', 'godziny', 'godzin') + '.'); }
          else {
            var cc = cells[watering.list[idx]], f = wt - idx;
            if (cc) {
              var x = cc.baseX - 30 + f * 20, y = cc.by - cc.h * 0.15;
              drawCan(x, y, 0.45);
              if (Math.random() < 0.9) particles.push({ x: x + 40, y: y - 12, vx: 30 + Math.random() * 30, vy: 20, life: 0.6, c: '#3f86d8', r: 2.2 });
            }
          }
        }
      }

      // a bee flies between two different flowers in bloom side by side: they may cross-breed
      var pairCache = { t: -1e9, list: [] };
      function drawPollen(t, now, wall) {
        if (!KC0) return;
        if (now - pairCache.t > 1000) pairCache = { t: now, list: bloomPairs(wall) };
        pairCache.list.forEach(function (pr, q) {
          var a = cells[pr[0]], b = cells[pr[1]]; if (!a || !b) return;
          var u = reduced ? 0.5 : (Math.sin(t * 0.8 + q * 1.7) + 1) / 2, k = Math.min(a.k, b.k);
          var x = a.baseX + (b.baseX - a.baseX) * u, y = a.baseY + (b.baseY - a.baseY) * u - k * 78 - (reduced ? 0 : Math.abs(Math.sin(u * Math.PI * 3)) * 14 * k);
          var s = clamp(k * 1.3, 1.1, 2.2), fl = b.baseX < a.baseX ? -1 : 1;
          if (!reduced) for (var d = 1; d <= 3; d++) { var u2 = clamp(u - d * 0.05 * fl * (Math.cos(t * 0.8 + q * 1.7) >= 0 ? 1 : -1), 0, 1); g.beginPath(); g.arc(a.baseX + (b.baseX - a.baseX) * u2, a.baseY + (b.baseY - a.baseY) * u2 - k * 78, 1.6 * s, 0, 7); g.fillStyle = 'rgba(242,181,29,' + (0.7 - d * 0.18) + ')'; g.fill(); }
          g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 1.2; g.strokeStyle = INK;
          g.beginPath(); g.ellipse(-2.5, -5, 3.4, 2.4, -0.4, 0, 7); g.ellipse(2.5, -5, 3.4, 2.4, 0.4, 0, 7); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill(); g.stroke();
          g.beginPath(); g.ellipse(0, 0, 6, 4.2, 0, 0, 7); g.fillStyle = '#ffd84a'; g.fill(); g.stroke();
          g.beginPath(); g.moveTo(-1, -4); g.lineTo(-1, 4); g.moveTo(2.2, -3.6); g.lineTo(2.2, 3.6); g.lineWidth = 1.6; g.stroke();
          g.restore();
        });
      }
      function frame(now) {
        raf = 0;
        if (!running) return;
        raf = requestAnimationFrame(frame);
        if (now - lastDraw < 30) return; // ~30 fps is plenty for a calm garden
        lastDraw = now;
        drawFrame(now);
      }
      function start() { if (!raf && running) raf = requestAnimationFrame(frame); }

      // ---------- UI state ----------
      function updateBar() {
        var n = waterLeft(), wet = wetToday();
        bCan.className = 'og-btn' + (n ? ' full' : wet ? ' done' : '');
        bCan.innerHTML = svgCan(n > 0) + '<span class="lb">' + (n ? 'Podlej' : wet ? 'Podlane ✓' : 'Konewka') + '</span>' + (n ? '<span class="bdg blue">' + n + '</span>' : '');
        var pouchN = 0; for (var k in st.pouch) pouchN += st.pouch[k] || 0;
        bShop.innerHTML = SVG_SEED + '<span class="lb">Sklep</span>' + (pouchN ? '<span class="bdg green">' + pouchN + '</span>' : '');
        var ready = st.orders.filter(canFill).length;
        bOrders.className = 'og-btn' + (ready ? ' ready' : '');
        bOrders.innerHTML = SVG_BOARD + '<span class="lb">Tablica</span>' + (st.orders.length ? '<span class="bdg ' + (ready ? 'green' : 'grey') + '">' + st.orders.length + '</span>' : '');
        // Farma 6: the compost heap breeds worms for Wędkarz (games/farma-linki.js)
        var worms = LK ? LK.wormsTick(st, Date.now()) : 0;
        chip.hidden = !(st.compost > 0) && !worms;
        chip.innerHTML = SVG_COMPOST + '<span>' + st.compost + '</span>' + (worms ? LK.SVG_WORM + '<span>' + worms + '</span>' : '');
        banner.classList.toggle('shift', !chip.hidden);
        var now = Date.now(), anyThirsty = false;
        for (var i = 0; i < plotCount(); i++) if (thirsty(st.plots[i], now)) anyThirsty = true;
        if (zone === 'podworko' && K) {
          // the farmyard: one short hint at a time
          var F = st.farm, eggs = K.eggsWaiting(st), tip = '';
          if (!F.hens.length) tip = 'Kup kurę w Sklepie!';
          else if (eggs) tip = 'Jajka w gniazdach! Dotknij gniazda.';
          else if (!K.n2(F.trough) && K.n2(F.grain)) tip = 'Kury są głodne. Dotknij korytka!';
          else if (!K.n2(F.trough)) tip = 'Kury są głodne. Posadź pszenicę w ogródku.';
          banner.hidden = !tip; banner.textContent = tip;
        } else if (zone === 'laka' && KR) {
          var F2 = st.farm, tip2 = '';
          if (KR.milkWaiting(st)) tip2 = 'Przytrzymaj krowę. Puść, gdy mleko jest w ramce!';
          else if (KR.meadowReady(st, now) && F2.hay < KR.hayCap(st)) tip2 = 'Trawa urosła! Dotknij łąki i zgrab siano.';
          else if (!F2.cow) tip2 = 'Kup krowę w Sklepie!';
          else if (!F2.hay) tip2 = (KR.herdSize(st) > 1 ? 'Krowy są głodne.' : 'Krowa jest głodna.') + ' Siano będzie, gdy trawa urośnie.';
          banner.hidden = !tip2; banner.textContent = tip2;
        } else if (zone === 'sad' && KS) {
          var S3 = st.farm.sad, tip3 = '', wtip = false;
          if (!S3.trees.length) tip3 = 'Dotknij plusa i posadź drzewko!';
          else if (S3.trees.some(function (tr) { return tr.n; })) tip3 = 'Owoce dojrzały! Potrząśnij drzewem.';
          else if (S3.trees.some(function (tr) { return tr.b || tr.g; })) tip3 = 'Dotknij koszyka i zabierz owoce.';
          else if (S3.mush.length) tip3 = 'Pod drzewem rosną grzybki! Dotknij grzybka.';
          else if (S3.trees.some(function (tr) { return KS.thirsty(tr, st.wet, now); })) { wtip = !!n; tip3 = n ? 'Drzewka chcą pić. Podlej je konewką!' : 'Drzewka chcą pić. Ukończ zestaw nauki, a konewka się napełni.'; }
          banner.hidden = !tip3; banner.textContent = tip3; banner.dataset.water = wtip ? '1' : '';
        } else if (zone === 'kuchnia' && KC) {
          var tip4 = scenes.kuchnia.tip();
          banner.hidden = !tip4; banner.textContent = tip4;
        } else if (anyThirsty && !wet) {
          banner.hidden = false;
          banner.textContent = n ? 'Rośliny chcą pić. Podlej je konewką!' : 'Rośliny chcą pić. Ukończ zestaw nauki, a konewka się napełni.';
        } else banner.hidden = true;
        syncNav();
      }
      // ---------- cross-breeding: neighbouring beds (as laid out on this screen) with two different flowers in bloom ----------
      function bloomPairs(now, all) {
        var out = [];
        if (!KC0) return out;
        cells.forEach(function (c, i) {
          if (c.locked) return;
          cells.forEach(function (d, j) {
            if (j <= i || d.locked || !(c.row === d.row && Math.abs(c.col - d.col) === 1 || c.col === d.col && Math.abs(c.row - d.row) === 1)) return;
            var a = st.plots[i], b = st.plots[j];
            if (!a || !b || !KC0.hybOf(a.k, b.k)) return;
            if (all || progress(a, now) >= 1 && progress(b, now) >= 1) out.push([i, j]);
          });
        });
        return out;
      }
      function hybTick(now) {
        if (!KC0 || !st.farm.hyb) return false;
        var before = JSON.stringify(st.farm.hyb.r), won = KC0.hybRoll(st, bloomPairs(now), today(), Math.random);
        won.forEach(function (Hy, i) {
          later(function () { ctx.sfx('star'); toast('Pszczoły zapyliły kwiaty! Nowe nasionko-niespodzianka w Sklepie.'); bump(bShop); }, 600 + i * 2300);
          ctx.stat('hybrid', 1); ctx.sticker('krzyzowka');
        });
        if (won.length) updateBar();
        return won.length > 0 || JSON.stringify(st.farm.hyb.r) !== before;
      }
      function tick() {
        var l = ctx.level();
        if (l !== lvl) { lvl = l; layout(); }
        var now = Date.now(), a = spawnGuests(now), b = spawnOrders(now), c = tankFill(now), e = K ? K.henTick(st, now) : 0, f = farmTick(now), h = hybTick(now);
        if (KC) KC.kitchenClamp(st, now);
        if (a || b || c || e || f || h) save();
        if (KP) {
          // a new season (or a new day with the Targ / an event): redraw; a new season shows its card once
          var se = PO.cur(now), ek = PO.event(now) + '|' + PO.isSat(now);
          if (se !== season || ek !== extrasKey) { season = se; extrasKey = ek; syncSea(); layout(); if (sheet && sheet.render) sheet.render(); }
          if (st.farm.pory.last !== season && !ctx.el.querySelector('.ng-panel') && !sheet && cards) showSeasonCard();
        }
        if (b && sheet && sheet.kind === 'orders' && sheet.render) sheet.render();
        updateBar();
      }

      function closeInfo() { if (info) { info.remove(); info = null; } clearTimeout(infoTimer); }
      function showInfo(i) {
        closeInfo();
        var pl = st.plots[i]; if (!pl) return;
        var P = BY[pl.k], now = Date.now(), p = Math.min(1, progress(pl, now)), th = thirsty(pl, now);
        info = document.createElement('div'); info.className = 'og-info';
        var left = (1 - p) * P.h * HOUR;
        info.innerHTML = '<img alt="" src="' + thumbUrl(P, 96, !known(P)) + '"><div style="flex:1;min-width:0"><b>' + (known(P) ? P.n : 'Niespodzianka ?') + '</b>' +
          '<span class="st">Teraz: ' + stageName(P, stageOf(p)) + '</span><div class="pb"><i style="width:' + Math.round(p * 100) + '%"></i></div>' +
          (th ? '<span class="th">Chce pić! Podlej konewką, wtedy urośnie.</span>' : '<span class="st">Gotowe za ' + hoursText(left) + '</span>') +
          (st.compost > 0 && p < 1 ? '<button type="button" class="og-cbtn">' + SVG_COMPOST + 'Daj kompost: +' + (compostBoost() / HOUR) + ' godz. (masz ' + st.compost + ')</button>' : '') + '</div>';
        info.onclick = closeInfo;
        var cb = info.querySelector('.og-cbtn');
        if (cb) cb.onclick = function (e) { e.stopPropagation(); useCompost(i); };
        cvWrap.appendChild(info);
        infoTimer = later(closeInfo, cb ? 8000 : 5000);
      }
      function useCompost(i) {
        var pl = st.plots[i]; if (!pl || !(st.compost > 0)) return;
        st.compost--;
        pl.extra = (pl.extra || 0) + compostBoost();
        save();
        ctx.sfx('plant');
        pops[i] = performance.now();
        var c = cells[i];
        if (c) for (var j = 0; j < 10; j++) particles.push({ x: c.baseX, y: c.baseY, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, life: 0.6, c: j % 2 ? '#5e3b22' : '#8a5a33', r: 2.5 });
        updateBar();
        if (progress(pl, Date.now()) >= 1) { closeInfo(); toast('Kompost pomógł! Można zbierać: ' + BY[pl.k].n + '.'); }
        else showInfo(i);
      }

      // ---------- sheets ----------
      function closeSheet() {
        if (!sheet) return;
        var s = sheet; sheet = null; s.wrap.classList.remove('on');
        later(function () { s.wrap.remove(); }, 260);
      }
      function openSheet(title, showBal, kind) {
        closeSheet(); closeInfo();
        var wrap = document.createElement('div'); wrap.className = 'og-sheetw';
        var sh = document.createElement('div'); sh.className = 'og-sheet'; wrap.appendChild(sh);
        var hd = document.createElement('div'); hd.className = 'og-sh-h';
        hd.innerHTML = '<h3></h3>' + (showBal ? '<span class="bal"><span>★</span> <b style="font-weight:400"></b></span>' : '') + '<button type="button" class="og-x" aria-label="Zamknij">×</button>';
        hd.querySelector('h3').textContent = title;
        sh.appendChild(hd);
        var body = document.createElement('div'); body.className = 'og-sh-b'; sh.appendChild(body);
        wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap) closeSheet(); });
        hd.querySelector('.og-x').onclick = closeSheet;
        root.appendChild(wrap);
        void wrap.offsetWidth; wrap.classList.add('on');
        sheet = { wrap: wrap, body: body, hd: hd, kind: kind || '' };
        ctx.sfx('open');
        return sheet;
      }
      function mkTabs(sh, list, cur, onPick) {
        var row = document.createElement('div'); row.className = 'og-tabs' + (list.length >= 5 ? ' many' : '');
        list.forEach(function (t) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'og-tab' + (t[0] === cur ? ' on' : ''); b.textContent = t[1];
          b.onclick = function () { Array.prototype.forEach.call(row.children, function (x) { x.classList.toggle('on', x === b); }); ctx.sfx('tap'); onPick(t[0]); sh.body.scrollTop = 0; };
          row.appendChild(b);
        });
        sh.body.parentNode.insertBefore(row, sh.body);
      }
      function addEl(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; }
      function firstEmpty() { for (var i = 0; i < plotCount(); i++) if (!st.plots[i]) return i; return -1; }

      // target: the garden bed for seeds; spot: the orchard place for a tree (Drzewka tab)
      function openShop(target, tab, spot) {
        var sh = openSheet('Sklep', true, 'shop'), trees = KS && zoneOpen('sad');
        tab = tab === 'sad' && !trees ? 'kury' : tab === 'pora' && !KP ? 'seeds' : tab || (target < 0 ? 'deco' : 'seeds');
        mkTabs(sh, [['seeds', 'Nasiona']].concat(KP ? [['pora', PO.SN[season].n]] : []).concat(K ? [['kury', KR ? 'Zwierzęta' : 'Kury']] : []).concat(trees ? [['sad', 'Drzewka']] : []).concat([['deco', 'Ozdoby'], ['up', 'Ulepszenia']]), tab, function (t) { tab = t; render(); });
        function render() {
          if (!sh.wrap.isConnected) return;
          var bal = ctx.balance(), body = sh.body;
          sh.hd.querySelector('.bal b').textContent = bal;
          body.innerHTML = '';
          if (tab === 'deco') { renderDeco(body, bal); return; }
          if (tab === 'up') { renderUps(body, bal); return; }
          if (tab === 'kury' && K) { renderKury(body, bal); return; }
          if (tab === 'sad' && trees) { renderSad(body, bal); return; }
          if (tab === 'pora' && KP) { renderPora(body, bal); return; }
          if (target < 0) addEl(body, 'p', 'og-poor', 'Wszystkie grządki są zajęte. Zbierz plony albo poczekaj.');
          var cheapest = PLANTS.filter(function (P) { return P.lv <= lvl; }).reduce(function (m, P) { return Math.min(m, P.price); }, 1e9);
          if (bal < cheapest && !Object.keys(st.pouch).length) {
            var poor = addEl(body, 'p', 'og-poor');
            poor.innerHTML = 'Brakuje gwiazdek. Zdobądź je w <a href="/matma/">Matmie</a>, <a href="/angielski/">Angielskim</a> albo <a href="/polski/">Polskim</a>.';
          }
          var pouchKinds = PLANTS.concat(HYBRIDS, SEASONAL).filter(function (P) { return st.pouch[P.k] > 0; });
          if (pouchKinds.length) {
            addEl(body, 'div', 'og-sec', 'Twoje nasiona (za darmo)');
            pouchKinds.forEach(function (P) { body.appendChild(row(P, true, bal)); });
          }
          addEl(body, 'div', 'og-sec', 'Sklep z nasionami');
          PLANTS.forEach(function (P) { body.appendChild(row(P, false, bal)); });
        }
        function row(P, free, bal) {
          var locked = !free && P.lv > lvl;
          var r = document.createElement('div'); r.className = 'og-row' + (locked ? ' lock' : '') + (free ? ' gift' : P.fast ? ' fast' : '');
          r.innerHTML = '<img alt="" src="' + thumbUrl(P, 112, locked || !known(P)) + '"><div class="tx"><b></b><small></small></div>';
          r.querySelector('b').textContent = (known(P) ? P.n : 'Nasionko-niespodzianka ?') + (free ? ' ×' + st.pouch[P.k] : '') + (P.rare ? ' ✦' : '') + (P.fast && !free ? ' ⚡' : '') + (P.pet ? ' ♥' : '');
          r.querySelector('small').textContent = growText(P) + (P.hyb ? ' · krzyżówka kwiatów' : '') + (P.pet ? ' · przysmak zwierzątek' : '') + (P.feed ? ' · ' + P.feed + ' ziarna dla kur' : '') +
            (P.cloche ? ' · pod kloszem' : '') + (P.giant ? ' · na konkurs dyń' : '') + (st.book[P.k] ? ' · zebrane ' + st.book[P.k] + '×' : '');
          if (locked) {
            addEl(r, 'span', 'og-lockt', 'od poziomu ' + P.lv);
          } else {
            var b = addEl(r, 'button', 'og-buy' + (free ? ' free' : ''), free ? 'Posadź' : P.price + ' ★'); b.type = 'button';
            if ((!free && P.price > bal) || target < 0) b.disabled = true;
            b.onclick = function () {
              if (target < 0 || st.plots[target]) return;
              if (free) {
                if (!(st.pouch[P.k] > 0)) return;
                st.pouch[P.k]--; if (!st.pouch[P.k]) delete st.pouch[P.k];
                plant(target, P, 0);
              } else {
                if (!ctx.spend(P.price, 'nasiona: ' + P.n)) { render(); toast('Za mało gwiazdek'); return; }
                plant(target, P, P.price);
              }
              closeSheet();
            };
          }
          return r;
        }
        // the Kury tab: hens, a bigger coop, where the grain comes from
        function renderKury(body, bal) {
          var F = st.farm, cap = K.coopCap(st), full = F.hens.length >= cap;
          addEl(body, 'p', 'og-muted', 'Kury: ' + F.hens.length + ' z ' + cap + ' · w worku ' + K.n2(F.grain) + ' ' + plural(K.n2(F.grain), 'ziarno', 'ziarna', 'ziaren') + '. Kura je ziarno i znosi jajko co 4 godziny.');
          var r = addEl(body, 'div', 'og-row');
          r.innerHTML = '<img alt="" src="' + K.henPic(F.hens.length % 3, 112) + '"><div class="tx"><b>Kura</b><small></small></div>';
          r.querySelector('small').textContent = full ? 'Kurnik jest pełny.' : 'Znosi jajka. Zostaje na zawsze.';
          var b = addEl(r, 'button', 'og-buy', K.HEN_PRICE + ' ★'); b.type = 'button';
          b.disabled = full || bal < K.HEN_PRICE;
          b.onclick = function () { buyHen(render); };
          var L = F.coop | 0, top = L >= K.COOP_PRICE.length;
          var r2 = addEl(body, 'div', 'og-row og-up' + (top ? ' top' : ''));
          r2.innerHTML = '<img alt="" src="' + K.coopPic(112) + '"><div class="tx"><b>Większy kurnik</b><span class="dots"></span><small></small></div>';
          var dots = r2.querySelector('.dots'); for (var i = 1; i < K.COOP_CAP.length; i++) addEl(dots, 'i', i <= L ? 'on' : '');
          r2.querySelector('small').textContent = top ? 'Miejsce na ' + cap + ' kur. Największy!' : 'Miejsce na ' + K.COOP_CAP[L + 1] + ' kury';
          if (!top) {
            if (K.COOP_LV[L] > lvl) addEl(r2, 'span', 'og-lockt', 'od poziomu ' + K.COOP_LV[L]);
            else { var b2 = addEl(r2, 'button', 'og-buy', K.COOP_PRICE[L] + ' ★'); b2.type = 'button'; b2.disabled = bal < K.COOP_PRICE[L]; b2.onclick = function () { buyCoop(render); }; }
          } else addEl(r2, 'span', 'og-lockt', '✓');
          var r3 = addEl(body, 'div', 'og-row');
          r3.innerHTML = '<img alt="" src="' + thumbUrl(BY.pszenica, 112, false) + '"><div class="tx"><b>Pszenica</b><small>Rośnie 4 godziny w ogródku. Daje 3 ziarna.</small></div>';
          var b3 = addEl(r3, 'button', 'og-buy', BY.pszenica.price + ' ★'); b3.type = 'button';
          b3.disabled = target < 0 || bal < BY.pszenica.price;
          b3.onclick = function () {
            if (target < 0 || st.plots[target]) return;
            if (!ctx.spend(BY.pszenica.price, 'nasiona: pszenica')) { render(); toast('Za mało gwiazdek'); return; }
            closeSheet(); plant(target, BY.pszenica, BY.pszenica.price);
          };
          if (target < 0) addEl(body, 'p', 'og-muted', 'Grządki są zajęte. Zbierz plony, a posadzisz pszenicę.');
          if (!KR) return;
          // the meadow: a herd of cows of different breeds (games/farma-krowa.js), they eat hay and give milk
          addEl(body, 'div', 'og-sec', 'Łąka');
          KR.shopHerd(body, { st: st, add: addEl, bal: bal, open: zoneOpen('laka'), buy: function (k) { buyCow(k, render); } });
          var r5 = addEl(body, 'div', 'og-row');
          r5.innerHTML = '<img alt="" src="' + KR.hayPic(112) + '"><div class="tx"><b>Siano</b><small></small></div>';
          r5.querySelector('small').textContent = 'Za darmo z łąki co 8 godzin. Na stogu: ' + st.farm.hay + ' z ' + KR.hayCap(st) + '.';
        }
        // the Drzewka tab: fruit trees for the orchard, bought once each, and where the mushrooms come from
        function renderSad(body, bal) {
          var open = KS.spotsOpen(st), used = st.farm.sad.trees.length, s0 = spot != null && spot >= 0 && spot < open && !KS.treeAt(st, spot) ? spot : KS.freeSpot(st);
          addEl(body, 'p', 'og-muted', 'Drzewko zostaje na zawsze. Rośnie 3 dni (podlewaj je konewką), potem co dzień daje owoce. W sadzie: ' + used + ' z ' + open + ' miejsc.');
          if (myPets().length) addEl(body, 'p', 'og-soon', 'Wyhoduj ulubione jedzenie swojego zwierzątka!');
          KS.TREES.forEach(function (T) {
            var F = KS.FRUITS[T.fruit], fav = favPets(T.fruit), have = st.farm.sad.trees.filter(function (tr) { return tr.k === T.k; }).length;
            var r = addEl(body, 'div', 'og-row' + (fav.length ? ' gift' : ''));
            r.innerHTML = '<img alt="" src="' + KS.treePic(T.k, 112) + '"><div class="tx"><b></b><small></small></div>';
            r.querySelector('b').textContent = T.n.charAt(0).toUpperCase() + T.n.slice(1) + (have ? ' ×' + have : '');
            r.querySelector('small').textContent = 'Owoce: ' + F.pl + ', ' + KS.FRUIT_N + ' co dzień' + (fav.length ? ' · ' + favNote(T.fruit) : '');
            if (fav.length) { var pi = document.createElement('img'); pi.alt = ''; pi.src = petCanvas(fav[0], 64).toDataURL(); pi.style.cssText = 'width:40px;height:40px'; r.insertBefore(pi, r.lastChild.nextSibling); }
            var b = addEl(r, 'button', 'og-buy', T.price + ' ★'); b.type = 'button';
            b.disabled = s0 < 0 || bal < T.price;
            b.onclick = function () { buyTree(T, s0, render); };
          });
          if (s0 < 0) addEl(body, 'p', 'og-poor', open < KS.SPOTS_MAX ? 'Brak wolnego miejsca. Nowe miejsce otworzy się, gdy urośnie drzewko.' : 'Sad jest pełny drzewek!');
          addEl(body, 'div', 'og-sec', 'Grzybki');
          var r2 = addEl(body, 'div', 'og-row');
          r2.innerHTML = '<img alt="" src="' + KS.mushPic('kurka', 112) + '"><div class="tx"><b>Grzybki</b><small></small></div>';
          r2.querySelector('small').textContent = 'Rosną same pod drzewkami. Za darmo! Dotknij grzybka.' + (favPets('grzybek').length ? ' · ' + favNote('grzybek') : '');
          addEl(body, 'p', 'og-muted', 'Owoce i grzybki są za darmo: zjedzą je Twoje zwierzątka, a sąsiedzi dadzą za nie serduszka.');
        }
        function renderUps(body, bal) {
          addEl(body, 'p', 'og-muted', 'Ulepszenia zostają na zawsze. Każde ma kilka poziomów.');
          UPS.forEach(function (U) {
            var L = upLv(U.k), top = L >= U.v.length - 1, need = top ? 0 : U.lv[L], locked = !top && need > lvl;
            var r = addEl(body, 'div', 'og-row og-up' + (locked ? ' lock' : '') + (top ? ' top' : ''));
            r.innerHTML = '<img alt="" src="' + upUrl(U.k, 112) + '"><div class="tx"><b></b><span class="dots"></span><small></small></div>';
            r.querySelector('b').textContent = U.n;
            var dots = r.querySelector('.dots');
            for (var i = 1; i < U.v.length; i++) addEl(dots, 'i', i <= L ? 'on' : '');
            var now = L ? U.say(U.v[L]) : '', next = top ? 'Najwyższy poziom!' : (L ? 'Dalej: ' : '') + U.say(U.v[L + 1]);
            r.querySelector('small').textContent = [now, next, !L && U.more ? U.more : ''].filter(Boolean).join(' · ');
            if (L) {
              var off = !!st.off[U.k], sw = addEl(r.querySelector('.tx'), 'button', 'og-sw' + (off ? '' : ' on'), off ? 'Wyłączone' : 'Włączone'); sw.type = 'button';
              sw.setAttribute('aria-pressed', off ? 'false' : 'true');
              sw.onclick = function () { toggleUp(U, render); };
              if (off) r.classList.add('off');
            }
            if (top) { addEl(r, 'span', 'og-lockt', '✓'); return; }
            if (locked) { addEl(r, 'span', 'og-lockt', 'od poziomu ' + need); return; }
            var price = U.price[L], b = addEl(r, 'button', 'og-buy', price + ' ★'); b.type = 'button';
            if (price > bal) b.disabled = true;
            b.onclick = function () { buyUp(U, L, render); };
          });
          addEl(body, 'p', 'og-muted', 'Gwiazdki zdobędziesz w Matmie, Angielskim i Polskim.');
        }
        function renderDeco(body, bal) {
          addEl(body, 'p', 'og-muted', 'Kup ozdobę i przesuń ją palcem po ogródku. Ozdoby: ' + st.deco.length + ' z ' + MAX_DECO + '.');
          DECOS.forEach(function (DC) { decoRow(body, DC, bal); });
          if (KP) addEl(body, 'p', 'og-muted', 'Więcej ozdób jest w soboty na Targu (na podwórku).');
        }
        function decoRow(body, DC, bal) {
          var locked = DC.lv > lvl, have = decoCount(DC.k);
          var r = addEl(body, 'div', 'og-row' + (locked ? ' lock' : ''));
          r.innerHTML = '<img alt="" src="' + decoUrl(DC, 112, locked) + '"><div class="tx"><b></b><small></small></div>';
          r.querySelector('b').textContent = DC.n;
          r.querySelector('small').textContent = [DC.note || '', have ? 'masz: ' + have : ''].filter(Boolean).join(' · ');
          if (locked) { addEl(r, 'span', 'og-lockt', 'od poziomu ' + DC.lv); return; }
          var b = addEl(r, 'button', 'og-buy', DC.price + ' ★'); b.type = 'button';
          if (DC.price > bal || st.deco.length >= MAX_DECO || have >= MAX_SAME) b.disabled = true;
          b.onclick = function () { if (!buyDeco(DC)) render(); };
        }
        // the season's tab: seeds sold only now (planted ones keep growing later), the season's decoration
        function renderPora(body, bal) {
          var N = PO.SN[season], nx = PO.SN[N.next];
          addEl(body, 'p', 'og-soon', N.ic + ' Tylko ' + N.w + '!');
          addEl(body, 'p', 'og-muted', 'Te nasiona są w Sklepie tylko ' + N.w + '. Posadzone rosną dalej, także gdy pora roku minie.' + (season === 'zima' ? ' Zimowe rośliny rosną pod szklanym kloszem.' : ''));
          if (target < 0) addEl(body, 'p', 'og-poor', 'Wszystkie grządki są zajęte. Zbierz plony albo poczekaj.');
          SEASONAL.filter(function (P) { return P.season === season; }).forEach(function (P) { body.appendChild(row(P, false, bal)); });
          var dk = PO.DECO.filter(function (d) { return d.season === season; });
          if (dk.length) { addEl(body, 'div', 'og-sec', 'Ozdoba ' + N.w); dk.forEach(function (d) { decoRow(body, DB[d.k], bal); }); }
          addEl(body, 'p', 'og-muted', 'Potem ' + nx.w + ': ' + SEASONAL.filter(function (P) { return P.season === N.next; }).map(function (P) { return P.n; }).join(', ') + '.');
        }
        render();
        // from the meadow's "+ krowa" sign: scroll to the first breed not on the meadow yet
        if (tab === 'kury' && spot === 'laka') {
          var cr = sh.body.querySelector('.og-row[data-breed]:not(.top)') || sh.body.querySelector('.og-row[data-breed]');
          if (cr) { cr.scrollIntoView({ block: 'center' }); cr.classList.add('og-hl'); }
        }
      }
      function buyHen(render) {
        if (st.farm.hens.length >= K.coopCap(st)) { toast('Kurnik jest pełny.'); return; }
        if (!ctx.spend(K.HEN_PRICE, 'kura')) { toast('Za mało gwiazdek.'); ctx.sfx('error'); render(); return; }
        var h = K.henAdd(st, Date.now());
        save(); farmSfx('cluck'); ctx.sfx('buy');
        ctx.stat('hens', st.farm.hens.length, 'max'); ctx.sticker('hen');
        closeSheet();
        if (zone !== 'podworko') goZone('podworko', true); else layout();
        toast('Nowa kura: ' + h.name + '! Nasyp jej ziarna do korytka.');
        if (KR && st.farm.hens.length === 1 && !st.farm.cow) later(function () { toast('Otworzyła się łąka: strzałka › w kurniku!'); syncNav(); }, 2300);
        updateBar();
      }
      function buyTree(T, s, render) {
        if (!KS || !zoneOpen('sad')) return;
        if (s < 0 || s >= KS.spotsOpen(st) || KS.treeAt(st, s)) s = KS.freeSpot(st);
        if (s < 0) { toast('W sadzie nie ma wolnego miejsca.'); ctx.sfx('error'); return; }
        if (!ctx.spend(T.price, 'drzewko: ' + T.n)) { toast('Za mało gwiazdek.'); ctx.sfx('error'); render(); return; }
        var tr = KS.treeAdd(st, T.k, s, Date.now());
        save(); ctx.sfx('plant'); ctx.sfx('buy');
        ctx.stat('trees', st.farm.sad.trees.length, 'max'); ctx.sticker('tree');
        closeSheet();
        if (zone !== 'sad') goZone('sad', true); else layout();
        if (tr) scenes.sad.planted(tr);
        toast('Posadzone: ' + T.n + '! Podlewaj ją konewką, a za 3 dni da owoce.');
        updateBar();
      }
      function buyCow(k, render) {
        var price = KR.cowPrice(st);
        if (!price || KR.hasBreed(st, k) || !zoneOpen('laka')) return;
        if (!ctx.spend(price, 'krowa')) { toast('Za mało gwiazdek.'); ctx.sfx('error'); render(); return; }
        var c = KR.cowAdd(st, Date.now(), k);
        save(); farmSfx('moo'); ctx.sfx('buy');
        ctx.stat('cows', KR.herdSize(st), 'max'); ctx.sticker('cow'); if (KR.herdSize(st) >= KR.HERD_MAX) ctx.sticker('stado');
        closeSheet();
        if (zone !== 'laka') goZone('laka', true); else layout();
        toast('Nowa krowa: ' + c.name + '!' + (st.farm.hay ? ' Na stogu jest siano.' : ' Zgrab dla niej siano z łąki.'));
        updateBar();
      }
      // the bridge to the orchard: carrots and eggs from the pantry, then the stars
      function openBridge() {
        var sh = openSheet('Most do sadu', true, 'bridge');
        function render() {
          if (!sh.wrap.isConnected) return;
          var bal = ctx.balance(), body = sh.body, M = st.farm.most, B = KR.BRIDGE;
          sh.hd.querySelector('.bal b').textContent = bal;
          body.innerHTML = '';
          if (!KR.SAD_OPEN) { bridgePreview(body, M, B); return; }
          if (M.done) {
            addEl(body, 'p', 'og-muted', 'Most jest gotowy! Za strumykiem jest sad: posadź tam drzewka owocowe.');
            var go = addEl(body, 'button', 'og-buy', 'Do sadu ›'); go.type = 'button'; go.onclick = function () { closeSheet(); goZone('sad'); };
            return;
          }
          addEl(body, 'p', 'og-muted', 'Zbuduj most nad strumykiem, a otworzy się sad. Potrzeba:');
          [['marchewka', thumbUrl(BY.marchewka, 112, false), 'Marchewki', 'rosną w ogródku'], ['jajko', K.eggPic(112), 'Jajka', 'znoszą je kury']].forEach(function (it) {
            var k = it[0], d = M[k] | 0, need = B[k], have = pantryN(k), r = addEl(body, 'div', 'og-row' + (d >= need ? ' og-up top' : ''));
            r.innerHTML = '<img alt="" src="' + it[1] + '"><div class="tx"><b></b><small></small></div>';
            r.querySelector('b').textContent = it[2] + ': ' + d + '/' + need;
            r.querySelector('small').textContent = d >= need ? 'Gotowe!' : 'W spiżarni: ' + have + ' · ' + it[3];
            if (d >= need) { addEl(r, 'span', 'og-lockt', '✓'); return; }
            var b = addEl(r, 'button', 'og-buy free', 'Daj'); b.type = 'button'; b.disabled = !have;
            b.onclick = function () {
              var n = KR.bridgeGive(st, k); if (!n) return;
              save(); ctx.sfx('place'); toast('Do mostu: ' + n + ' × ' + it[2].toLowerCase() + '!'); updateBar(); render();
            };
          });
          var ready = KR.bridgeItemsDone(st), r3 = addEl(body, 'div', 'og-row' + (ready ? '' : ' lock'));
          r3.innerHTML = '<img alt="" src="' + KR.bridgePic(112) + '"><div class="tx"><b>Deski i gwoździe</b><small></small></div>';
          r3.querySelector('small').textContent = ready ? 'Wszystko gotowe. Budujemy!' : 'Najpierw marchewki i jajka.';
          var bb = addEl(r3, 'button', 'og-buy', 'Zbuduj ' + B.stars + ' ★'); bb.type = 'button'; bb.disabled = !ready || bal < B.stars;
          bb.onclick = function () {
            if (!KR.bridgeItemsDone(st) || st.farm.most.done) return;
            if (!ctx.spend(B.stars, 'most do sadu')) { toast('Za mało gwiazdek.'); ctx.sfx('error'); render(); return; }
            KR.bridgeBuild(st); save();
            ctx.sfx('star'); ctx.stat('upgrades', 1); ctx.sticker('bridge');
            closeSheet(); layout(); updateBar();
            toast('Most gotowy! Strzałka › prowadzi do sadu.');
            if (KS) later(function () { goZone('sad'); toast('Witaj w sadzie! Dotknij plusa i posadź drzewko.'); }, 1600);
          };
          addEl(body, 'p', 'og-muted', 'Most zostaje na zawsze. Gwiazdki zdobędziesz w Matmie, Angielskim i Polskim.');
        }
        sh.render = render;
        render();
      }
      // the orchard is not ready yet: show what the bridge will need, take nothing
      function bridgePreview(body, M, B) {
        addEl(body, 'p', 'og-soon', 'Sad – już wkrótce!');
        addEl(body, 'p', 'og-muted', 'Za strumykiem rosną młode drzewka. Gdy sad będzie gotowy, zbudujesz most. Będzie potrzeba:');
        [['marchewka', thumbUrl(BY.marchewka, 112, false), 'Marchewki', 'rosną w ogródku'], ['jajko', K.eggPic(112), 'Jajka', 'znoszą je kury'], ['stars', KR.bridgePic(112), 'Gwiazdki', 'na deski i gwoździe']].forEach(function (it) {
          var r = addEl(body, 'div', 'og-row lock');
          r.innerHTML = '<img alt="" src="' + it[1] + '"><div class="tx"><b></b><small></small></div>';
          r.querySelector('b').textContent = it[2] + ': ' + B[it[0]] + (it[0] === 'stars' ? ' ★' : '');
          r.querySelector('small').textContent = it[3];
          addEl(r, 'span', 'og-lockt', 'wkrótce');
        });
        addEl(body, 'p', 'og-muted', 'Zbieraj marchewki i jajka: przydadzą się!');
      }
      function buyCoop(render) {
        var L = st.farm.coop | 0;
        if (L >= K.COOP_PRICE.length || K.COOP_LV[L] > lvl) return;
        if (!ctx.spend(K.COOP_PRICE[L], 'większy kurnik')) { toast('Za mało gwiazdek.'); ctx.sfx('error'); render(); return; }
        st.farm.coop = L + 1; save(); ctx.sfx('buy'); ctx.stat('upgrades', 1);
        layout(); render();
        toast('Większy kurnik! Miejsce na ' + K.coopCap(st) + ' kury.');
      }
      function toggleUp(U, render) {
        var turnOff = !st.off[U.k];
        // switching off the extra beds would hide plants growing there: harvest them first
        if (turnOff && U.k === 'plot') {
          var base = baseCount();
          for (var i = base; i < plotCount(); i++) if (st.plots[i]) { toast('Na dodatkowej grządce coś rośnie. Najpierw zbierz plony.'); ctx.sfx('error'); return; }
        }
        if (turnOff) st.off[U.k] = true; else delete st.off[U.k];
        if (U.k === 'tank' && !turnOff) { st.tank.t = Date.now(); st.tank.n = Math.min(st.tank.n, tankCap()); }   // no rain banked while it was off
        save(); ctx.sfx(turnOff ? 'close' : 'open');
        if (U.k === 'plot') layout();
        if (U.k === 'stall' && !turnOff) spawnOrders(Date.now());
        toast(U.n + (turnOff ? ': wyłączone.' : ': włączone!'));
        updateBar(); render();
      }
      function buyUp(U, L, render) {
        if (upLv(U.k) !== L || L >= U.v.length - 1 || U.lv[L] > lvl) return;
        if (!ctx.spend(U.price[L], U.n)) { toast('Za mało gwiazdek.'); ctx.sfx('error'); render(); return; }
        if (U.k === 'tank' && st.off.tank) st.tank.t = Date.now();   // no rain banked while it was off
        st.up[U.k] = L + 1; delete st.off[U.k];
        if (U.k === 'bee' && KR && L === 0) st.farm.honey.t = Date.now() - KR.HONEY_EVERY + HOUR;   // the first jar of honey in an hour
        if (U.k === 'tank') { if (L === 0) st.tank = { n: tankCap(), t: Date.now() }; else { st.tank.n = Math.min(tankCap(), st.tank.n + 1); tankFill(Date.now()); } }
        save(); ctx.sfx('buy'); ctx.stat('upgrades', 1);
        if (U.k === 'plot') layout();
        if (U.k === 'stall') spawnOrders(Date.now());
        toast({ tank: L ? 'Większa beczka! Mieści ' + tankCap() + ' ' + plural(tankCap(), 'konewkę', 'konewki', 'konewek') + '.' : 'Beczka stoi w ogródku i jest pełna wody!',
          can: 'Duża konewka: +' + upV('can') + ' godz. przy każdym podlaniu!', comp: 'Lepszy kompost: +' + upV('comp') + ' godz.!',
          plot: 'Nowa grządka! Posadź coś.', bee: L || !KR ? 'Pszczoły zamieszkały w ogródku!' : 'Pszczoły zamieszkały w ogródku! Zrobią też miód.', stall: 'Większy stragan: więcej zamówień!' }[U.k]);
        updateBar(); render();
      }
      function plant(i, P, paid) {
        if (zone !== 'ogrod') goZone('ogrod', true);
        plantAt(st, i, P, paid, Date.now());
        pops[i] = performance.now();
        var c = cells[i];
        if (c) for (var j = 0; j < 10; j++) particles.push({ x: c.baseX, y: c.baseY, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, life: 0.6, c: '#6e4527', r: 2.5 });
        save();
        ctx.sfx('plant');
        toast('Posadzone: ' + pname(P) + '!' + (P.fast ? ' Będzie gotowe za ' + hoursText(P.h * HOUR) + '.' : '') + (P.hyb && !known(P) ? ' Jaki będzie miał kolor?' : ''));
        updateBar();
      }

      function openBook(tab) {
        var sh = openSheet('Zielnik', false, 'book');
        tab = tab || (zone === 'sad' && KS ? 'sad' : zone === 'kuchnia' && KC ? 'kuchnia' : 'plants');
        mkTabs(sh, [['plants', 'Rośliny'], ['pantry', 'Spiżarnia'], ['bfly', 'Motyle']].concat(KS ? [['sad', 'Sad']] : []).concat(KC ? [['kuchnia', 'Kuchnia']] : []), tab, function (t) { tab = t; render(); });
        function card(grid, img, name, sub, n, cls, k) {
          var cd = addEl(grid, 'div', 'og-card' + (cls || ''));
          if (k) cd.dataset.k = k;
          cd.innerHTML = '<img alt="" src="' + img + '"><b></b><small></small>' + (n ? '<span class="cnt">×' + n + '</span>' : '');
          cd.querySelector('b').textContent = name; cd.querySelector('small').textContent = sub;
        }
        function render() {
          var body = sh.body; body.innerHTML = '';
          var grid;
          if (tab === 'plants') {
            var have = PLANTS.filter(function (P) { return st.book[P.k] > 0; }).length;
            addEl(body, 'div', 'og-sec', 'Zebrane rośliny: ' + have + ' z ' + PLANTS.length);
            grid = addEl(body, 'div', 'og-grid');
            PLANTS.forEach(function (P) {
              var n = st.book[P.k] || 0;
              card(grid, thumbUrl(P, 112, !n), n ? P.n : '???', n ? (P.rare ? 'rzadki okaz' : stageName(P, 4)) : P.lv > lvl ? 'poziom ' + P.lv : 'jeszcze nie', n, (n ? ' have' : '') + (P.rare ? ' rare' : ''));
            });
            if (HYBRIDS.length) {
              // cross-bred flowers: grey "?" shapes until the child grows one
              var hv = HYBRIDS.filter(function (P) { return st.book[P.k] > 0; }).length;
              addEl(body, 'div', 'og-sec', 'Krzyżówki kwiatów: ' + hv + ' z ' + HYBRIDS.length);
              grid = addEl(body, 'div', 'og-grid');
              HYBRIDS.forEach(function (P) {
                var n = st.book[P.k] || 0;
                card(grid, thumbUrl(P, 112, !n), n ? P.n : '???', n ? BY[P.pa[0]].n + ' + ' + BY[P.pa[1]].n : st.pouch[P.k] > 0 ? 'nasionko czeka!' : 'krzyżówka', n, n ? ' have rare' : '');
              });
              addEl(body, 'p', 'og-muted', 'Posadź dwa różne kwiaty obok siebie i nie zrywaj ich od razu. Gdy oba kwitną, pszczoły czasem dadzą nasionko-niespodziankę.');
            }
            if (SEASONAL.length) {
              // the seasons' plants: grey "?" shapes until grown (each is sold only in its season)
              var sv = SEASONAL.filter(function (P) { return st.book[P.k] > 0; }).length;
              addEl(body, 'div', 'og-sec', 'Rośliny pór roku: ' + sv + ' z ' + SEASONAL.length);
              grid = addEl(body, 'div', 'og-grid');
              SEASONAL.forEach(function (P) { var n = st.book[P.k] || 0; card(grid, thumbUrl(P, 112, !n), n ? P.n : '???', n ? PO.SN[P.season].n : 'tylko ' + PO.SN[P.season].w, n, n ? ' have' : ''); });
            }
          } else if (tab === 'pantry') {
            var kinds = PLANTS.concat(SEASONAL).filter(function (P) { return pantryN(P.k) > 0; }), tot = 0, eggN = pantryN('jajko'), milkN = pantryN('mleko'), honeyN = pantryN('miod');
            kinds.forEach(function (P) { tot += pantryN(P.k); });
            tot += eggN + milkN + honeyN;
            var orch = KS ? Object.keys(KS.FRUITS).concat(['grzybek']).filter(function (k) { return pantryN(k) > 0; }) : [];
            orch.forEach(function (k) { tot += pantryN(k); });
            var hyb = HYBRIDS.filter(function (P) { return pantryN(P.k) > 0; }), kit = KC0 ? KC0.RECIPES.filter(function (R) { return pantryN(R.k) > 0; }) : [];
            hyb.forEach(function (P) { tot += pantryN(P.k); }); kit.forEach(function (R) { tot += pantryN(R.k); });
            addEl(body, 'div', 'og-sec', 'W spiżarni: ' + tot);
            if (!tot) addEl(body, 'p', 'og-muted', 'Pusto. Zebrane plony, jajka, mleko i miód trafiają tutaj.');
            grid = addEl(body, 'div', 'og-grid');
            if (eggN && K) card(grid, K.eggPic(112), 'jajka', 'z kurnika', eggN, ' have', 'jajko');
            if (milkN && KR) card(grid, KR.milkPic(112), 'mleko', 'od krowy', milkN, ' have', 'mleko');
            if (honeyN && KR) card(grid, KR.honeyPic(112), 'miód', 'od pszczół', honeyN, ' have', 'miod');
            kit.forEach(function (R) { card(grid, KC0.productPic(R.k, 112), R.n, R.bq ? 'bukiet' : 'z kuchni', pantryN(R.k), ' have', R.k); });
            orch.forEach(function (k) { card(grid, KS.fruitPic(k, 112), k === 'grzybek' ? 'grzybki' : KS.FRUITS[k].pl, favPets(k).length ? '♥ ' + favPets(k)[0].name : 'z sadu', pantryN(k), ' have', k); });
            kinds.forEach(function (P) { card(grid, thumbUrl(P, 112, false), P.n, '', pantryN(P.k), ' have', P.k); });
            hyb.forEach(function (P) { card(grid, thumbUrl(P, 112, false), P.n, 'krzyżówka', pantryN(P.k), ' have'); });
            if (K && K.n2(st.farm.grain)) addEl(body, 'p', 'og-muted', 'W worku ' + K.n2(st.farm.grain) + ' ' + plural(K.n2(st.farm.grain), 'ziarno', 'ziarna', 'ziaren') + ' dla kur.');
            if (KR && st.farm.hay) addEl(body, 'p', 'og-muted', 'Stóg siana dla krowy: ' + st.farm.hay + ' z ' + KR.hayCap(st) + '.');
            addEl(body, 'p', 'og-muted', 'Plony i jajka ze spiżarni oddajesz sąsiadom przy tablicy albo dajesz swoim zwierzątkom.');
            if (LK) {
              // Farma 6: where else the pantry goes (the cards above say it too)
              [].forEach.call(grid.querySelectorAll('.og-card'), function (cd) { var t = LK.pantryTag(cd.dataset.k); if (t) addEl(cd, 'i', 'og-tag', t); });
              addEl(body, 'div', 'og-sec', 'Z farmy do innych gier');
              LK.links(st, Date.now()).forEach(function (l) { var p = addEl(body, 'p', 'og-muted og-link', ''); p.innerHTML = l.svg; addEl(p, 'span', '', l.text); });
            }
          } else if (tab === 'kuchnia' && KC) {
            // the kitchen's collection: what the child has made, and the bouquets ("???" until made)
            var KB = st.farm.kuchnia.book, prods = KC.RECIPES.filter(function (R) { return !R.bq; });
            addEl(body, 'div', 'og-sec', 'Przysmaki z kuchni: ' + prods.filter(function (R) { return KB[R.k] > 0; }).length + ' z ' + prods.length);
            grid = addEl(body, 'div', 'og-grid');
            prods.forEach(function (R) { var n = KB[R.k] || 0; card(grid, KC.productPic(R.k, 112, !n), n ? R.n : '???', n ? (PET_FOOD.some(function (c) { return c.g === R.k; }) ? 'lubią zwierzątka' : 'z kuchni') : 'jeszcze nie', n, n ? ' have' : ''); });
            addEl(body, 'div', 'og-sec', 'Bukiety: ' + KC.bkKinds(st) + ' z ' + KC.BOUQUETS.length);
            grid = addEl(body, 'div', 'og-grid');
            KC.BOUQUETS.forEach(function (B) { var n = KB[B.k] || 0; card(grid, KC.productPic(B.k, 112, !n), n ? B.n : '???', n ? 'bukiet' : 'jeszcze nie', n, n ? ' have' + (B.any ? ' rare' : '') : ''); });
            addEl(body, 'p', 'og-muted', zoneOpen('kuchnia') ? 'Bukiet wiąże się z 3 kwiatów przy stole z wazonem. Sąsiedzi bardzo lubią bukiety.' : 'Otwórz kuchnię (strzałka ‹ w ogródku), a upieczesz ciasteczka i zwiążesz bukiety.');
          } else if (tab === 'sad' && KS) {
            // the orchard's collection: fruit and the kinds of mushrooms, "???" until found
            var SB = st.farm.sad.book, list = Object.keys(KS.FRUITS).map(function (k) { return { k: k, n: KS.FRUITS[k].n, url: KS.fruitPic(k, 112), sil: KS.fruitSil(k, 112), sub: 'owoc z sadu', fav: k }; })
              .concat(KS.MUSH.map(function (m) { return { k: m.k, n: m.n, url: KS.mushPic(m.k, 112), sil: KS.mushPic(m.k, 112, true), sub: m.k === 'prawdziwek' ? 'rzadki grzybek' : 'grzybek', fav: 'grzybek', rare: m.k === 'prawdziwek' }; }));
            var gotS = list.filter(function (it) { return SB[it.k] > 0; }).length;
            addEl(body, 'div', 'og-sec', 'Owoce i grzybki: ' + gotS + ' z ' + list.length);
            grid = addEl(body, 'div', 'og-grid');
            list.forEach(function (it) {
              var n = SB[it.k] || 0, fv = favPets(it.fav);
              card(grid, n ? it.url : it.sil, n ? it.n : '???', n ? (fv.length ? '♥ ' + fv[0].name : it.sub) : 'jeszcze nie', n, (n ? ' have' : '') + (it.rare ? ' rare' : ''));
            });
            addEl(body, 'p', 'og-muted', zoneOpen('sad') ? 'Owoce dają drzewka w sadzie. Grzybki rosną same pod drzewkami.' : 'Zbuduj most na łące, a otworzy się sad z drzewkami owocowymi.');
            if (myPets().length) addEl(body, 'p', 'og-muted', '♥ = ulubione jedzenie Twojego zwierzątka.');
          } else {
            var got = BFLY.filter(function (B) { return st.bfly[B.k] > 0; }).length;
            addEl(body, 'div', 'og-sec', 'Złapane motyle: ' + got + ' z ' + BFLY.length);
            grid = addEl(body, 'div', 'og-grid');
            BFLY.forEach(function (B) { var n = st.bfly[B.k] || 0; card(grid, bflyUrl(B, 112, !n), n ? B.n : '???', n ? 'motyl' : 'jeszcze nie', n, n ? ' have' : ''); });
            addEl(body, 'p', 'og-muted', 'Motyle czasem przylatują do ogródka. Dotknij motyla, żeby go złapać.');
          }
        }
        render();
      }

      function openOrders() {
        var sh = openSheet('Tablica sąsiadów', false, 'orders');
        function render() {
          if (!sh.wrap.isConnected) return;
          var body = sh.body, now = Date.now(); body.innerHTML = '';
          if (!st.orders.length) addEl(body, 'p', 'og-muted', 'Na razie nikt nic nie chce.');
          st.orders.forEach(function (o) {
            var A = ANIMALS[o.a] || ANIMALS[0], ok = canFill(o);
            var cd = addEl(body, 'div', 'og-ord' + (ok ? ' ok' : ''));
            var top = addEl(cd, 'div', 'top');
            var an = addEl(top, 'div', 'an'); an.innerHTML = '<img alt="" src="' + nbUrl(o.a, 96) + '">';
            var tx = addEl(top, 'div', 'tx');
            addEl(tx, 'b', '', A.n); tx.appendChild(document.createTextNode(' chce ' + itemsText(o) + '.'));
            var hs = addEl(tx, 'span', 'hearts'), hn = nbHearts(st, o.a);
            for (var hi = 1; hi < NB_AT.length; hi++) addEl(hs, 'i', hi <= hn ? 'on' : '', hi <= hn ? '♥' : '♡');
            var its = addEl(cd, 'div', 'its');
            Object.keys(o.items).forEach(function (k) {
              var n = o.items[k], h = pantryN(k), it = addEl(its, 'span', 'it' + (h >= n ? ' ok' : ''));
              it.innerHTML = '<img alt="" src="' + itemUrl(k, 80) + '">';
              it.appendChild(document.createTextNode(Math.min(h, n) + '/' + n + (h >= n ? ' ✓' : '')));
            });
            var act = addEl(cd, 'div', 'act');
            var pay = ok ? payFor(o) : 0;
            var worth = orderValue(o), hh = orderPts(o) > 1 ? '♥♥' : '♥';
            addEl(act, 'span', 'rw', ok ? (pay > 0 ? '+' + pay + ' ★ + ' + hh : '+ ' + hh) : worth > 0 ? 'nagroda: ' + worth + ' ★ + ' + hh : 'nagroda: ' + hh);
            var no = addEl(act, 'button', 'og-no', 'Nie teraz'); no.type = 'button';
            no.onclick = function () { declineOrder(o); render(); };
            var b = addEl(act, 'button', 'og-buy', ok && pay > 0 ? 'Oddaj +' + pay + ' ★' : 'Oddaj'); b.type = 'button';
            b.disabled = !ok;
            b.onclick = function () { fillOrder(o); render(); };
          });
          if (st.orders.length < maxOrders()) addEl(body, 'p', 'og-muted', ('Następna prośba za ' + hoursText(Math.max(60000, st.orderT - now)) + '.').replace('..', '.'));
          addEl(body, 'p', 'og-muted', 'Za każdą prośbę sąsiad lubi Cię bardziej ♥ i czasem daje prezent. Gwiazdki są tylko za plony z kupionych nasion.' + (KR && (st.farm.cow || hiveLv()) ? ' Mleko i miód są za darmo, więc sąsiedzi dają za nie serduszka.' : '') + (KS && st.farm.sad.trees.length ? ' Za owoce i grzybki z sadu też są serduszka.' : '') + (KC && zoneOpen('kuchnia') ? ' Za bukiet są dwa serduszka ♥♥.' : ''));
        }
        sh.render = render;
        render();
      }

      // ---------- modal (empty can) ----------
      function closeModal() { if (modal) { modal.remove(); modal = null; } }
      function emptyCanModal() {
        closeModal(); closeInfo();
        modal = document.createElement('div'); modal.className = 'ng-panel';
        modal.innerHTML = '<div class="ng-card"><div style="display:flex;justify-content:center">' + svgCan(false).replace('<svg', '<svg style="width:90px;height:76px"') + '</div>' +
          '<h2>Konewka jest pusta</h2><p>Ukończ zestaw w nauce, a konewka się napełni.</p>' +
          '<p class="muted">Każdy zestaw to jedna pełna konewka.' + (wetToday() ? ' Dziś już podlane, rośliny rosną.' : '') + '</p>' +
          '<p class="muted">' + (tankCap() ? 'Beczka na deszczówkę jest pusta. Następna konewka deszczu za ' + hoursText(Math.max(60000, st.tank.t + RAIN - Date.now())) + '.' : 'Beczka na deszczówkę (Sklep, Ulepszenia) zbiera wodę z deszczu.') + '</p>' +
          '<button type="button" class="ng-btn">Dobrze</button></div>';
        modal.querySelector('button.ng-btn').onclick = closeModal;
        modal.addEventListener('pointerdown', function (e) { if (e.target === modal) closeModal(); });
        root.appendChild(modal);
      }
      function useCan() {
        if (watering) return;
        // in the orchard the can waters the young trees there (and the garden too); elsewhere it goes to the garden
        var trees = KS && zoneOpen('sad') ? KS.growing(st, Date.now(), st.wet) : [], inSad = zone === 'sad' && KS && trees.length > 0;
        if (zone !== 'ogrod' && !inSad) goZone('ogrod', true);
        tankFill(Date.now());
        if (!waterLeft()) { emptyCanModal(); return; }
        var now = Date.now(), list = [], growing = 0;
        for (var i = 0; i < plotCount(); i++) if (st.plots[i]) { list.push(i); if (progress(st.plots[i], now) < 1) growing++; }
        if (!list.length && !trees.length) { toast('Najpierw posadź nasionko.'); return; }
        if (!growing && !trees.length) { toast('Wszystko już urosło. Zbierz plony!'); return; }
        var td = today(), fromTank = !cansLeft();
        if (fromTank) { if (st.tank.n >= tankCap()) st.tank.t = now; st.tank.n--; }
        else { if (st.cans.d !== td) st.cans = { d: td, used: 0 }; st.cans.used++; }
        st.wateredDay = td;
        if (st.wet.indexOf(td) < 0) st.wet.push(td);
        var boost = canBoost();
        list.forEach(function (j) { var pl = st.plots[j]; if (progress(pl, now) < 1) pl.extra = (pl.extra || 0) + boost; });
        trees.forEach(function (tr) { tr.ex = (tr.ex || 0) + boost; });
        save();
        ctx.sfx('water');
        if (inSad) {
          scenes.sad.water(trees);
          var bh = boost / HOUR;
          later(function () { toast((fromTank ? 'Woda z beczki! ' : 'Podlane! ') + 'Drzewka urosły o ' + bh + ' ' + plural(bh, 'godzinę', 'godziny', 'godzin') + '.'); }, Math.min(2400, 600 * trees.length));
        } else watering = { start: performance.now(), per: Math.min(550, 3500 / Math.max(1, list.length)), list: list, boost: boost, tank: fromTank };
        updateBar();
        ctx.stat('water', 1);
      }

      // ---------- harvest ----------
      function harvest(i) {
        var c = cells[i], hv = harvestAt(st, i, upV('bee'), Math.random), P = hv.P, first = hv.first, bee = hv.bee, back = hv.back;
        if (back > 0) ctx.refund(back, 'zbiór: ' + P.n);
        save();
        ctx.sfx('harvest');
        for (var j = 0; j < 12; j++) particles.push({ x: c.baseX, y: c.baseY - c.k * 40, vx: (Math.random() - 0.5) * 220, vy: -120 - Math.random() * 120, life: 0.9, k: 'star', r: 5 });
        var br = bBook.getBoundingClientRect(), cr = cvWrap.getBoundingClientRect();
        flyers.push({ img: thumbCanvas(P, 96, false), x0: c.baseX, y0: c.baseY - c.k * 40, x1: br.left + br.width / 2 - cr.left, y1: Math.min(H - 10, br.top - cr.top), s: Math.max(60, c.k * 90), start: performance.now(), btn: bBook });
        var wanted = st.orders.some(function (o) { return o.items[P.k]; });
        if (hv.grain) { toast('Ziarno do worka: +' + hv.grain + '!' + (bee ? ' Pszczoły pomogły!' : '') + (st.farm.hens.length ? ' Kury czekają w kurniku.' : ' Kup kurę w Sklepie.')); ctx.stat('harvest', 1); updateBar(); return; }
        toast((first ? 'Nowość w zielniku: ' : 'Zebrane: ') + P.n + '!' + (hv.kg ? ' Waży ' + hv.kg + ' kg!' : '') + (bee ? ' Pszczoły pomogły: podwójny plon!' : '') + (back ? ' +' + back + ' ★' : '') + (wanted ? ' Ktoś na to czeka przy bramie.' : ''));
        ctx.stat('harvest', 1);
        if (P.fast) ctx.sticker('fast');
        updateBar();
      }

      // ---------- input ----------
      function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      function onDown(e) {
        var p = pos(e);
        down = { x: p.x, y: p.y, id: e.pointerId }; drag = null;
        // a scene may take a hold (milking the cow): it gets the release instead of a tap
        var sc = scene();
        if (sc && sc.down && !(helper && helper.hit(p.x, p.y)) && sc.down(p.x, p.y)) down.hold = sc;   // the helper in front of a tree gets its tap
        else if (zone === 'ogrod' && !guestAt(p.x, p.y)) {
          var d = decoAt(p.x, p.y);
          if (d) { var dp = decoPos(d); drag = { d: d, ox: p.x - dp.x, oy: p.y - dp.y, moving: false }; }
        }
        try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      }
      function onMove(e) {
        if (down && down.hold && down.id === e.pointerId && down.hold.move) { var hp = pos(e); down.hold.move(hp.x, hp.y); return; }
        if (!drag || !down || down.id !== e.pointerId) return;
        var p = pos(e);
        if (!drag.moving && Math.hypot(p.x - down.x, p.y - down.y) > 8) { drag.moving = true; closeInfo(); }
        if (drag.moving) {
          var band = Math.max(10, H - skyH - 16);
          drag.d.x = clamp((p.x - drag.ox) / W, 0.03, 0.97);
          drag.d.y = clamp((p.y - drag.oy - skyH - 12) / band, 0, 1);
        }
      }
      function onUp(e) {
        if (!down || down.id !== e.pointerId) return;
        var p = pos(e), moved = Math.hypot(p.x - down.x, p.y - down.y), hold = down.hold;
        down = null;
        if (hold) { hold.up(p.x, p.y, false); return; }
        var dr = drag; drag = null;
        if (dr && dr.moving) { save(); ctx.sfx('place'); return; }
        if (moved > 14) return;
        if (info) closeInfo();
        var sc = scene();
        if (!(sc && sc.indoor) && Math.hypot(p.x - (W - 38), p.y - skyH * 0.4) < 30) { tapSun(); return; }
        if (helper && !(zone === 'ogrod' && guestAt(p.x, p.y)) && !(sc && sc.hitCow && sc.hitCow(p.x, p.y)) && helper.tap(p.x, p.y)) return;
        if (sc) { sc.tap(p.x, p.y); return; }
        var gs = guestAt(p.x, p.y);
        if (gs) { tapGuest(gs); return; }
        if (gateHit(p.x, p.y)) { openOrders(); return; }
        if (hiveHit(p.x, p.y)) { tapHive(); return; }
        if (barrelHit(p.x, p.y)) {
          tankFill(Date.now()); var cap = tankCap(), n = st.tank.n;
          toast('Beczka: ' + n + ' z ' + cap + ' ' + plural(cap, 'konewki', 'konewek', 'konewek') + ' wody.' + (n < cap ? ' Następna za ' + hoursText(Math.max(60000, st.tank.t + RAIN - Date.now())) + '.' : ' Pełna!'));
          ctx.sfx('water'); return;
        }
        for (var i = 0; i < cells.length; i++) if (bedHit(i, p.x, p.y)) { tapPlot(i); return; }
        if (dr) { var dp = decoPos(dr.d); labels.push({ x: dp.x, y: dp.y - DB[dr.d.k].h * decoScale() - 18, text: DB[dr.d.k].n, life: 1.8 }); }
      }
      function onCancel() { if (down && down.hold) down.hold.up(0, 0, true); down = null; if (drag && drag.moving) save(); drag = null; }
      // parent-only: 20 taps in a row on the sun = every plant grows one more day
      var sunTaps = 0, sunLast = 0;
      function tapSun() {
        var t = performance.now();
        sunTaps = t - sunLast < 1500 ? sunTaps + 1 : 1; sunLast = t;
        if (sunTaps < 20) return;
        sunTaps = 0;
        var any = false;
        st.plots.forEach(function (pl) { if (pl) { pl.extra = (pl.extra || 0) + 24 * HOUR; any = true; } });
        if (KS) st.farm.sad.trees.forEach(function (tr) { if (!tr.m) { tr.ex = (tr.ex || 0) + 24 * HOUR; any = true; } });
        if (!any) return;
        farmTick(Date.now());
        save(); updateBar();
        toast('☀ Minął jeden dzień!');
      }
      // a bed reacts to taps on its soil, on the plant as drawn now (plus a small margin) and on its little signs;
      // the empty air above a plant and the grass between beds do nothing. At least 44 px tall for small fingers.
      function bedHit(i, x, y) {
        var c = cells[i], m = 10;
        if (!c) return false;
        if (x >= c.bx - m && x <= c.bx + c.bw + m && y >= c.by - m && y <= c.by + c.bh + m) return true;
        var pl = !c.locked && st.plots[i], P = pl && BY[pl.k];
        if (!P) return false;
        var p = Math.min(1, progress(pl, Date.now())), ex = plantExtent(P, p), top = Math.min(c.baseY - ex[0] * c.k - m, c.baseY - 44), hw = Math.max(22, ex[1] * c.k + m);
        if (Math.abs(x - c.baseX) <= hw && y >= top && y <= c.baseY + m) return true;
        // the seed sign (young plants) and the water drop (thirsty ones)
        if (p < 0.4) { var ss = clamp(c.bw * 0.22, 22, 34); if (x >= c.bx + 16 - ss / 2 - m && x <= c.bx + 16 + ss / 2 + m && y >= c.by + 6 - ss * 1.35 - m && y <= c.by) return true; }
        if (thirsty(pl, Date.now()) && Math.hypot(x - (c.x + c.w - 22), y - (c.y + 22)) < 24) return true;
        return false;
      }
      function tapPlot(i) {
        var c = cells[i];
        if (c.locked) { if (nextPlotLevel()) toast('Nowa grządka na poziomie ' + nextPlotLevel() + '. Albo kup ją w Sklepie, w Ulepszeniach.'); openShop(-1, 'up'); return; }
        var pl = st.plots[i];
        if (!pl) { openShop(i, 'seeds'); return; }
        var p = progress(pl, Date.now());
        if (p >= 1) harvest(i); else showInfo(i);
      }
      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onCancel);
      bShop.onclick = function () { openShop(firstEmpty(), zone === 'sad' && KS ? 'sad' : zone === 'podworko' || zone === 'laka' ? 'kury' : undefined); };
      bCan.onclick = useCan;
      banner.onclick = function () { if (zone === 'ogrod' || zone === 'sad' && banner.dataset.water) useCan(); };
      bOrders.onclick = openOrders;
      bBook.onclick = function () { openBook(); };
      chip.onclick = function () {
        toast('Kompost: ' + st.compost + '. Dotknij rośliny i daj jej kompost.' + (LK ? ' Kompostownik: robaki dla Wędkarza ' + LK.wormsTick(st, Date.now()) + ' z ' + LK.WORM_CAP + '.' : ''));
      };

      // ---------- inbox from other games ----------
      function takeInbox() {
        var arr = null;
        try { arr = JSON.parse(localStorage.getItem(INBOX) || 'null'); localStorage.removeItem(INBOX); } catch (e) { return; }
        if (!Array.isArray(arr) || !arr.length) return;
        var groups = {}, order = [];
        arr.forEach(function (it) {
          if (!it || !BY[it.kind]) return;
          var n = Math.max(1, Math.min(99, Math.floor(+it.n) || 1));
          st.pouch[it.kind] = (st.pouch[it.kind] || 0) + n;
          var f = FROM[it.from] || '';
          if (!groups[f]) { groups[f] = {}; order.push(f); }
          groups[f][it.kind] = (groups[f][it.kind] || 0) + n;
        });
        if (!order.length) return;
        save();
        order.forEach(function (f, gi) {
          var parts = Object.keys(groups[f]).map(function (k) { return BY[k].n + ' ×' + groups[f][k]; });
          later(function () { toast('Nowe nasiona' + (f ? ' ' + f : '') + ': ' + parts.join(', ')); }, 400 + gi * 2300);
        });
        updateBar();
        later(function () { bump(bShop); }, 500);
      }

      // ---------- the Kurnik scene (games/farma-kury.js) ----------
      function farmSfx(name) {
        var T = NG.sound && NG.sound.tone, N = NG.sound && NG.sound.noise, on = !NG.sound || !NG.sound.pref || NG.sound.pref().sfx;
        if (name === 'cluck' && T && on) { try { T({ f: 520, to: 380, dur: 0.07, type: 'square', vol: 0.08 }); T({ f: 620, to: 420, dur: 0.09, type: 'square', vol: 0.08, at: 0.11 }); T({ f: 760, to: 480, dur: 0.12, type: 'triangle', vol: 0.12, at: 0.22 }); } catch (er) {} return; }
        if (name === 'pour' && N && on) { try { N({ dur: 0.5, vol: 0.2, f: 2600, to: 1400, filter: 'bandpass', q: 1.2 }); } catch (er) {} return; }
        if (name === 'moo' && T && on) { try { T({ f: 150, to: 118, dur: 0.75, type: 'sawtooth', vol: 0.05, attack: 0.08 }); T({ f: 300, to: 236, dur: 0.75, type: 'triangle', vol: 0.09, attack: 0.08 }); } catch (er) {} return; }
        if (name === 'squirt' && N && on) { try { N({ dur: 0.12, vol: 0.12, f: 3200, to: 1800, filter: 'bandpass', q: 2 }); } catch (er) {} return; }
        if (name === 'shake' && N && on) { try { [0, 0.12, 0.24, 0.36].forEach(function (a) { N({ dur: 0.14, vol: 0.14, f: 3400, to: 2200, filter: 'bandpass', q: 0.8, at: a }); }); } catch (er) {} return; }
        if (name === 'grind' && N && on) { try { [0, 0.2, 0.4].forEach(function (a) { N({ dur: 0.16, vol: 0.12, f: 900, to: 500, filter: 'bandpass', q: 1.5, at: a }); }); } catch (er) {} return; }
        if (name === 'sizzle' && N && on) { try { N({ dur: 0.6, vol: 0.1, f: 5200, to: 3800, filter: 'highpass', q: 0.7 }); } catch (er) {} return; }
        if (name === 'ding' && T && on) { try { T({ f: 1568, dur: 0.5, type: 'sine', vol: 0.12 }); T({ f: 2093, dur: 0.7, type: 'sine', vol: 0.08, at: 0.12 }); } catch (er) {} return; }
        if (name === 'rake' && N && on) { try { [0, 0.25, 0.5, 0.75].forEach(function (a) { N({ dur: 0.18, vol: 0.16, f: 1800, to: 900, filter: 'bandpass', q: 1, at: a }); }); } catch (er) {} return; }
        ctx.sfx(name);
      }
      // the other scenes get the same small toolbox
      var env = {
        st: st, g: g, W: function () { return W; }, H: function () { return H; }, skyH: function () { return skyH; }, reduced: reduced,
        sfx: farmSfx, toast: toast, save: save, update: updateBar, particles: { push: function (q) { particles.push(q); } }, labels: { push: function (l) { labels.push(l); } },
        now: function () { return performance.now(); }, hours: hoursText,
        fly: function (url, x, y) { var br = bBook.getBoundingClientRect(), cr = cvWrap.getBoundingClientRect(); flyers.push({ url: url, x0: x, y0: y, x1: br.left + br.width / 2 - cr.left, y1: Math.min(H - 10, br.top - cr.top), s: 56, start: performance.now(), btn: bBook }); },
        openShop: function (tab, spot) { openShop(firstEmpty(), tab, spot); }, stat: function (k, n, m) { ctx.stat(k, n, m); }, sticker: function (id) { ctx.sticker(id); },
        goZone: function (z) { goZone(z); }, openBridge: function () { openBridge(); },
        openTrees: function (spot) { openShop(firstEmpty(), 'sad', spot); }, drawCan: drawCan,
        petIcon: function (k) { var f = favPets(k)[0]; return f ? { c: petCanvas(f, 64), name: f.name } : null; },
        // for the kitchen's cards (games/farma-kuchnia.js)
        sheet: function (title, kind) { return openSheet(title, true, kind); }, closeSheet: closeSheet, add: addEl,
        spend: function (n, note) { return ctx.spend(n, note); }, balance: function () { return ctx.balance(); },
        pic: itemUrl, worth: worth, later: later, layout: function () { layout(); syncNav(); }, plural: plural,
        name: function (k) { return KC0 && KC0.RB[k] ? KC0.RB[k].n : BY[k] ? BY[k].n : FARM_ITEMS[k] ? FARM_ITEMS[k].n : k; },
        // Farma 5: the season, the farmyard's Christmas tree / Easter basket and the Targ stall, the cards
        season: function () { return season; },
        yardExtras: function (L) { return KP ? PO.yardPlaces(L, yardKinds()) : []; },
        drawExtra: function (e, t) { PO.drawPlace(g, e, st, Date.now(), t, reduced); },
        tapExtra: function (e, x, y) { if (!KP || !PO.hitPlace(e, x, y)) return false; tapPlace(e); return true; },
        tabs: function (sh, list, cur, fn) { mkTabs(sh, list, cur, fn); },
        nbPic: nbUrl, nbName: function (a) { return (ANIMALS[a] || ANIMALS[0]).n; }, like: likeNb,
        buyDeco: function (k) { return DB[k] ? buyDeco(DB[k]) : false; }, decoPic: function (k, s) { return decoUrl(DB[k], s); }, decoCount: decoCount,
        panel: function (o) { return ctx.panel(o); }
      };
      // what stands on the farmyard now: the event's thing and the stall (closed on weekdays)
      function yardKinds() { var ev = PO.event(Date.now()); return (ev === 'choinka' ? ['tree'] : ev === 'pisanki' ? ['basket'] : []).concat(['stall']); }
      function tapPlace(e) {
        ctx.sfx('tap');
        if (e.kind === 'tree') cards.openTree();
        else if (e.kind === 'basket') cards.openEggs();
        else cards.openTarg();
      }
      // a neighbour likes the child more (the Christmas tree, Easter eggs): a new heart brings seeds, like at the board
      function likeNb(a, pts) {
        var A = ANIMALS[a] || ANIMALS[0], heart = nbAdd(st, a, pts), gift = heart && BY[A.fav] ? A.fav : '';
        if (gift) st.pouch[gift] = (st.pouch[gift] || 0) + 2;
        if (heart) {
          later(function () { ctx.sfx('star'); toast('♥ ' + heart + ' od: ' + A.n + '! Prezent: 2 × ' + BY[gift].n + ' (nasiona).'); bump(bShop); }, 1900);
          ctx.stat('nbheart', heart, 'max'); ctx.sticker('heart'); if (heart >= 5) ctx.sticker('friend');
        }
        return heart;
      }
      function showSeasonCard() { st.farm.pory.last = season; save(); cards.seasonCard(season); ctx.sticker('pora'); }
      if (KP) { cards = PO.cards(env); syncSea(); extrasKey = PO.event(Date.now()) + '|' + PO.isSat(Date.now()); }
      if (K) scenes.podworko = yard = K.scene(env);
      if (KR) scenes.laka = KR.scene(env);
      if (KS) scenes.sad = KS.scene(env);
      if (KC) scenes.kuchnia = KC.scene(env);
      // the helper: the child's pet (or Pies Burek) walks in the scene on screen and does its little job
      var helper = PM ? PM.helper(env, { wrap: cvWrap, zone: function () { return zone; }, scene: scene, cells: function () { return cells; }, beds: plotCount, maxGuests: MAX_GUESTS,
        ripe: function () { var out = [], now = Date.now(); for (var i = 0; i < plotCount(); i++) if (st.plots[i] && progress(st.plots[i], now) >= 1) out.push(i); return out; },
        water: function () { return wetToday() || setsToday() > 0; }, guestPos: function (gs) { return guestPos(gs, (performance.now() - t0) / 1000); },
        core: NG.impl.ogrodek.core, panelOpen: function () { return !!ctx.el.querySelector('.ng-panel'); } }) : null;
      env.helper = helper ? helper.objs : null;

      // ---------- boot ----------
      var ro = new ResizeObserver(function () { layout(); });
      ro.observe(cvWrap);
      var offS = S.on(function () { if (running) tick(); });
      var iv = setInterval(function () { if (running) tick(); }, 20000);
      spawnGuests(Date.now()); spawnOrders(Date.now()); tankFill(Date.now()); if (K) K.henTick(st, Date.now()); farmTick(Date.now()); save();
      layout();
      takeInbox();
      updateBar();
      start();
      if (!st.seenHelp) {
        st.seenHelp = true; st.newsV2 = false; st.newsUp = true; st.newsFarm = false; if (KP) st.farm.pory.last = season; save();
        ctx.panel({ title: 'Farma', lines: ['Dotknij grządki i posadź nasionko.', 'Każdy zestaw w nauce to pełna konewka. Podlewaj, a rośliny urosną.', 'Strzałka › prowadzi do kurnika. Kury jedzą ziarno z pszenicy i znoszą jajka.', 'Sąsiedzi przy tablicy proszą o plony.', { text: 'Rzeżucha rośnie tylko 20 minut!', muted: true }], button: 'Na farmę!', closable: false });
      } else if (st.newsFarm) {
        st.newsFarm = false; st.newsV2 = false; st.newsUp = true; save();
        ctx.panel({ title: 'Nowość: Farma!', lines: ['Obok ogródka jest kurnik: strzałka › po prawej.', 'Kury jedzą ziarno z pszenicy i znoszą jajka. Jajka lubią Twoje zwierzątka!'].concat(KR ? ['Za kurnikiem jest łąka z sianem i krowa, która daje mleko.'] : []).concat(KS ? ['Za łąką zbudujesz most do sadu z owocami i grzybkami.'] : []).concat(['Sąsiedzi przy tablicy dają serduszka i prezenty.', { text: 'Twój ogródek zostaje taki, jaki był.', muted: true }]), button: 'Super!', closable: false });
      } else if (st.newsF2 && KR) {
        st.newsF2 = false; save();
        ctx.panel({ title: 'Nowość: Łąka i krowa!', lines: ['Za kurnikiem jest łąka: strzałka ›. Co 8 godzin zgrabisz tam siano.', 'Krowa je siano i daje mleko. Przytrzymaj ją i puść, gdy mleko jest w ramce.', 'Ul z pszczołami robi teraz też miód.', KS ? 'Za strumykiem jest sad: zbuduj most!' : 'Za strumykiem będzie sad: już wkrótce!'], button: 'Super!', closable: false });
      } else if (st.newsF3 && KS) {
        st.newsF3 = false; save();
        ctx.panel({ title: 'Nowość: Sad!', lines: ['Most na łące można już zbudować: 5 marchewek, 3 jajka i 120 ★.', 'Za mostem jest sad: posadź jabłoń, gruszę albo leszczynę.', 'Potrząśnij drzewem, a owoce spadną do koszyka.', 'Pod drzewkami rosną grzybki.', { text: 'Wyhoduj ulubione jedzenie swojego zwierzątka!', muted: true }], button: 'Super!', closable: false });
      } else if (st.newsF4 && KC) {
        st.newsF4 = false; save();
        ctx.panel({ title: 'Nowość: Kuchnia!', lines: [st.farm.cow ? 'Strzałka ‹ w ogródku prowadzi do kuchni. Otwórz ją jajkami, mlekiem i ziarnem.' : 'Gdy kupisz krowę, w ogródku pojawi się strzałka ‹ do kuchni.', 'Młynek miele mąkę, piekarnik piecze ciasteczka i babeczki, z mleka zrobisz ser.', 'Z 3 kwiatów zwiążesz bukiet. Sąsiedzi bardzo lubią bukiety!', { text: 'Dwa różne kwiaty obok siebie czasem dają nasionko-niespodziankę.', muted: true }], button: 'Super!', closable: false });
      } else if (st.newsV2) {
        st.newsV2 = false; save();
        ctx.panel({ title: 'Nowości w ogródku!', lines: ['Każdy zestaw w nauce to pełna konewka.', 'Szybkie roślinki: rzeżucha, szczypiorek, rzodkiewka.', 'Goście, ozdoby i zamówienia od zwierzątek.'], button: 'Do ogródka', closable: false });
      } else if (!st.newsUp) {
        st.newsUp = true; save();
        ctx.panel({ title: 'Nowość: Ulepszenia!', lines: ['W Sklepie jest nowa zakładka Ulepszenia.', 'Beczka na deszczówkę, duża konewka, ul z pszczołami, nowe grządki i więcej.', { text: 'Ulepszenia zostają na zawsze.', muted: true }], button: 'Super!', closable: false });
      } else if (KP && st.farm.pory.last !== season) showSeasonCard();   // Farma 5: once per new season

      // debug hook (tests only): NG_DEBUG.ogrodek.skip(hours) moves the farm's clocks, zone('podworko'), st()
      if (window.NG_DEBUG) window.NG_DEBUG.ogrodek = {
        st: function () { return st; }, zone: function (z) { goZone(z, true); },
        yard: function () { if (!yard) return null; var r = cv.getBoundingClientRect(), s = yard.spots(); s.left = r.left; s.top = r.top; return s; },
        // where things are in the scene on screen (CSS px of the canvas + its page offset)
        spots: function () { var sc = scene(); if (!sc || !sc.spots) return null; var r = cv.getBoundingClientRect(), s = sc.spots(); s.left = r.left; s.top = r.top; s.zone = zone; return s; },
        skip: function (h) {
          var ms = h * HOUR;
          st.plots.forEach(function (pl) { if (pl) pl.extra = (pl.extra || 0) + ms; });
          st.farm.hens.forEach(function (x) { x.t -= ms; });
          if (KR) KR.herd(st).forEach(function (c) { c.t -= ms; });
          if (st.farm.meadow) st.farm.meadow.t -= ms;
          if (st.farm.honey) st.farm.honey.t -= ms;
          if (KS) { st.farm.sad.trees.forEach(function (tr) { if (!tr.m) tr.ex = (tr.ex || 0) + ms; tr.ft -= ms; }); st.farm.sad.mt -= ms; }
          if (KC) KC.MACH.forEach(function (M) { st.farm.kuchnia.slots[M.k].forEach(function (it) { it.t -= ms; it.d -= ms; }); });
          st.orderT -= ms; st.guestT -= ms; st.tank.t -= ms;
          tick(); save(); layout();
        },
        give: function (k, n, w) { if (k === 'grain') st.farm.grain.b += n; else if (k === 'hay') st.farm.hay += n; else { var p = st.pantry[k] = st.pantry[k] || { b: 0, f: 0 }; if (w === 'f' || !w && (FARM_ITEMS[k] && !FARM_ITEMS[k].num || BY[k] && BY[k].hyb || KC0 && KC0.RB[k])) p.f += n; else p.b += n; } save(); updateBar(); },
        kitchen: function () { if (scenes.kuchnia) scenes.kuchnia.openPack(); }, station: function (m) { if (scenes.kuchnia) scenes.kuchnia.openStation(m); },
        pairs: function (all) { return bloomPairs(Date.now(), all); },
        hyb: function (r) { var won = KC0 ? KC0.hybRoll(st, bloomPairs(Date.now()), today(), function () { return r == null ? 0 : r; }) : []; save(); updateBar(); return won.map(function (x) { return x.k; }); },
        bridge: function () { openBridge(); },
        cells: function () { var r = cv.getBoundingClientRect(); return { left: r.left, top: r.top, sky: skyH, W: W, H: H, cells: cells.map(function (c) { return { x: c.x, y: c.y, w: c.w, h: c.h, bx: c.bx, by: c.by, bw: c.bw, bh: c.bh, baseX: c.baseX, baseY: c.baseY, k: c.k, locked: c.locked }; }) }; },
        redraw: function () { farmTick(Date.now()); layout(); updateBar(); },
        hive: function () { var r = cv.getBoundingClientRect(), h = hiveAt(); return { x: h.x, y: h.y - 30 * h.k, left: r.left, top: r.top }; },
        // Farma 5: force a season ('' = the calendar), a Saturday (true / false / null), an event ('choinka', 'pisanki', 'dynie', '' none, null calendar)
        season: function (s) { if (KP) { PO.force.season = s || ''; tick(); } return season; },
        sat: function (v) { if (KP) { PO.force.sat = v == null ? null : !!v; tick(); } },
        event: function (v) { if (KP) { PO.force.ev = v === undefined ? null : v; tick(); } },
        targ: function (tab) { if (cards) cards.openTarg(tab); }, tree: function () { if (cards) cards.openTree(); }, eggs: function () { if (cards) cards.openEggs(); },
        seasonSheet: function () { if (cards) cards.openSeason(); }, shop: function (tab) { openShop(firstEmpty(), tab); },
        helper: function () { return helper ? helper.debug : null; }
      };

      return {
        pause: function () { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (down && down.hold) down.hold.up(0, 0, true); down = null; },
        resume: function () { if (running) return; running = true; petsCache = null; lastDraw = 0; drawFrame.last = 0; if (helper) helper.refresh(); takeInbox(); tick(); start(); },
        destroy: function () {
          running = false; if (raf) cancelAnimationFrame(raf); raf = 0;
          timers.forEach(clearTimeout); clearTimeout(infoTimer); clearInterval(iv);
          ro.disconnect(); offS();
          cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointercancel', onCancel);
          closeModal();
          root.remove();
        }
      };
    }
  });
})();
