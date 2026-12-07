/*
 * Farma: Kuchnia (the farmhouse kitchen, left of the garden) and the flowers' cross-breeding, for the Farma game
 * (games/ogrodek.js). Loaded after farma-sad.js and before ogrodek.js, which adds the cross-bred flowers (HYBRIDS)
 * to its plants and lends this file its plant pen (NG.farma.pen) for the flowers of a bouquet.
 * NG.farma.kuchnia = pure logic (no DOM: the Node economy test uses it), the drawings and scene(env) for the kitchen.
 * The kitchen opens with a build pack like the bridge: PACK.jajko eggs and PACK.mleko milk from the pantry,
 * PACK.ziarno grain from the sack, then PACK.stars stars, once (never paid back).
 * Stations (MACH): the mill (grain -> flour), the oven (cookies, cupcakes, apple pie), the cheese shelf (milk -> cheese
 * that matures 12 h) and the table with the vase (3 flowers -> a bouquet). A recipe (RECIPES) takes its ingredients
 * at once and needs real time (h hours); every station has a few places (cap, more bought with stars, never paid
 * back). A finished product waits in its place until it is taken (nothing burns, nothing rots), then goes to the
 * pantry as { b, f } like everything else.
 * Economy ("value doesn't multiply"): a product made only from pieces that came from bought seeds is "bought" (b) and
 * worth what its ingredients were still worth (ogrodek.js worth()); one free ingredient (milk, honey, fruit, a free
 * seed, a cross-bred flower) makes it free (f), worth 0 ★: the neighbours then give only hearts.
 * Cross-breeding: two different flowers in neighbouring beds, both in bloom, roll HYB_P once a day; a hit puts a seed
 * of the pair's colour variant (HYBRIDS) into the pouch. Variants are free seeds (worth 0 ★) and count as their base
 * flower in bouquets.
 * Save: st.farm.kuchnia = { most: { jajko, mleko, ziarno }, done, slots: { mlyn: [{ id, k, t, d, b }], ... },
 *   up: { piec, ser }, book: { product: n }, nextId }; st.farm.hyb = { r: { pairKey: day }, got: { k: n } }.
 */
(function () {
  'use strict';
  var NG = window.NG = window.NG || {};
  var INK = '#1d2f6f', FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var HOUR = 3600e3;
  var PACK = { jajko: 3, mleko: 2, ziarno: 6, stars: 150 };
  var PACK_KEYS = ['jajko', 'mleko', 'ziarno'];
  // stations: cap[level] = places; price[level] = the stars for the next level (bought once, never paid back)
  var MACH = [
    { k: 'mlyn', n: 'Młynek', cap: [1], verb: 'Zmiel' },
    { k: 'piec', n: 'Piekarnik', cap: [1, 2], price: [200], verb: 'Upiecz', more: 'Druga blacha w piekarniku' },
    { k: 'wazon', n: 'Stół z wazonem', cap: [1], verb: 'Zwiąż' },
    { k: 'ser', n: 'Półka na sery', cap: [2, 4], price: [150], verb: 'Zrób', more: 'Większa półka na sery' }
  ];
  var MB = {}; MACH.forEach(function (M) { MB[M.k] = M; });

  // ---------- flowers and cross-breeding ----------
  var FLOWERS = ['slonecznik', 'kwiatek', 'tulipan', 'lawenda', 'mak', 'roza', 'lilia', 'storczyk', 'teczowy'];
  var HYB_P = 0.15;
  // a colour variant: the shape of base, the colours here; pa = the two parents (any order)
  var HYBRIDS = [
    { k: 'tulipan_z', n: 'żółty tulipan', base: 'tulipan', pa: ['tulipan', 'slonecznik'], pc: '#f7c51e' },
    { k: 'tulipan_f', n: 'fioletowy tulipan', base: 'tulipan', pa: ['tulipan', 'lawenda'], pc: '#9a72d8' },
    { k: 'mak_p', n: 'pomarańczowy mak', base: 'mak', pa: ['mak', 'slonecznik'], pc: '#f08a24' },
    { k: 'mak_b', n: 'biały mak', base: 'mak', pa: ['mak', 'lilia'], pc: '#fbf4ee' },
    { k: 'kwiatek_c', n: 'czerwony kwiatek', base: 'kwiatek', pa: ['kwiatek', 'mak'], pc: '#e2402f' },
    { k: 'kwiatek_n', n: 'niebieski kwiatek', base: 'kwiatek', pa: ['kwiatek', 'teczowy'], pc: '#5b8fe0' },
    { k: 'roza_z', n: 'żółta róża', base: 'roza', pa: ['roza', 'slonecznik'], pc: '#f7c51e' },
    { k: 'roza_b', n: 'biała róża', base: 'roza', pa: ['roza', 'lilia'], pc: '#fff6f0' },
    { k: 'lilia_r', n: 'różowa lilia', base: 'lilia', pa: ['lilia', 'kwiatek'], pc: '#f7a8c8' },
    { k: 'lawenda_r', n: 'różowa lawenda', base: 'lawenda', pa: ['lawenda', 'roza'], pc: '#ee8cc0' }
  ];
  var HB = {}, HPAIR = {};
  function pairKey(a, b) { return a < b ? a + '+' + b : b + '+' + a; }
  HYBRIDS.forEach(function (Hy) { HB[Hy.k] = Hy; HPAIR[pairKey(Hy.pa[0], Hy.pa[1])] = Hy; });
  function baseOf(k) { return HB[k] ? HB[k].base : k; }
  function isFlower(k) { return FLOWERS.indexOf(baseOf(k)) >= 0; }
  // the hybrid two flowers in bloom side by side would give (or null)
  function hybOf(ka, kb) { var a = baseOf(ka), b = baseOf(kb); return a !== b && isFlower(a) && isFlower(b) ? HPAIR[pairKey(a, b)] || null : null; }

  // ---------- bouquets and recipes ----------
  // f: the base flowers (a cross-bred variant counts as its base); any: 3 cross-bred flowers of any kind
  var BOUQUETS = [
    { k: 'bk_slonce', n: 'słoneczny bukiet', f: ['slonecznik', 'slonecznik', 'slonecznik'], wrap: '#fff3c4', rib: '#f08a24' },
    { k: 'bk_polny', n: 'polny bukiet', f: ['kwiatek', 'mak', 'slonecznik'], wrap: '#e8f5d8', rib: '#e2402f' },
    { k: 'bk_wiosna', n: 'wiosenny bukiet', f: ['tulipan', 'tulipan', 'kwiatek'], wrap: '#fde3ef', rib: '#5cbc4b' },
    { k: 'bk_lawenda', n: 'lawendowy bukiet', f: ['lawenda', 'lawenda', 'kwiatek'], wrap: '#efe6fb', rib: '#9a72d8' },
    { k: 'bk_czerwony', n: 'czerwony bukiet', f: ['mak', 'mak', 'tulipan'], wrap: '#fff8ea', rib: '#e2402f' },
    { k: 'bk_roza', n: 'różany bukiet', f: ['roza', 'roza', 'lawenda'], wrap: '#fde3ef', rib: '#e0315b' },
    { k: 'bk_lilia', n: 'bukiet z lilii', f: ['lilia', 'lilia', 'tulipan'], wrap: '#e6f2fb', rib: '#f08a24' },
    { k: 'bk_krol', n: 'królewski bukiet', f: ['storczyk', 'roza', 'lilia'], wrap: '#fff3c4', rib: '#7a4fc4' },
    { k: 'bk_tecza', n: 'tęczowy bukiet', f: ['teczowy', 'tulipan', 'lawenda'], wrap: '#ffffff', rib: '#3f86d8' },
    { k: 'bk_cud', n: 'bukiet-niespodzianka', any: 3, wrap: '#e8f5d8', rib: '#e3a008' }
  ];
  var BQ = {}; BOUQUETS.forEach(function (B) { BQ[B.k] = B; });
  // in: [ingredient, n]; an ingredient is a key or a list of keys (any of them, "lub"). 'ziarno' = grain from the sack.
  var RECIPES = [
    { k: 'maka', m: 'mlyn', n: 'mąka', in: [['ziarno', 3]], h: 0.5 },
    { k: 'ciastko', m: 'piec', n: 'ciasteczka', in: [['maka', 1], ['jajko', 1], [['miod', 'mleko'], 1]], h: 1 },
    { k: 'babeczka', m: 'piec', n: 'babeczka', in: [['maka', 1], ['jajko', 1], ['mleko', 1], [['jablko', 'gruszka', 'truskawka'], 1]], h: 2 },
    { k: 'placek', m: 'piec', n: 'placek z jabłkami', in: [['maka', 2], ['jajko', 2], ['jablko', 3]], h: 3 },
    { k: 'ser', m: 'ser', n: 'ser', in: [['mleko', 2]], h: 12 }
  ];
  // cakes with different fruit (oven, 3 h): flour + egg + milk + 3 of one fruit; the keys are Zwierzątko's too
  var CAKES = [
    { k: 'tort_truskawki', n: 'tort truskawkowy', f: 'truskawka', acc: ['tort truskawkowy', 'torty truskawkowe', 'tortów truskawkowych'], cream: '#fde3ef', top: '#f7b6cf' },
    { k: 'tort_jablka', n: 'tort jabłkowy', f: 'jablko', acc: ['tort jabłkowy', 'torty jabłkowe', 'tortów jabłkowych'], cream: '#fff6e0', top: '#fbe7b0' },
    { k: 'tort_gruszki', n: 'tort gruszkowy', f: 'gruszka', acc: ['tort gruszkowy', 'torty gruszkowe', 'tortów gruszkowych'], cream: '#f6f9dc', top: '#e6efb0' },
    { k: 'tort_orzechy', n: 'tort orzechowy', f: 'orzechy', acc: ['tort orzechowy', 'torty orzechowe', 'tortów orzechowych'], cream: '#f1dcc0', top: '#c98b4f', sponge: '#b97a45' },
    { k: 'tort_winogrona', n: 'tort winogronowy', f: 'winogrono', acc: ['tort winogronowy', 'torty winogronowe', 'tortów winogronowych'], cream: '#efe3fb', top: '#d8c3f2' }
  ];
  var CB = {};
  CAKES.forEach(function (C) { CB[C.k] = C; RECIPES.push({ k: C.k, m: 'piec', n: C.n, in: [['maka', 1], ['jajko', 1], ['mleko', 1], [C.f, 3]], h: 3, fruit: C.f }); });
  RECIPES.forEach(function (R) { if (R.k === 'placek') R.fruit = 'jablko'; });
  BOUQUETS.forEach(function (B) {
    var ins = [];
    if (B.any) ins.push([HYBRIDS.map(function (Hy) { return Hy.k; }), B.any]);
    else B.f.forEach(function (fk) { var last = ins[ins.length - 1]; if (last && last[0] === fk) last[1]++; else ins.push([fk, 1]); });
    RECIPES.push({ k: B.k, m: 'wazon', n: B.n, in: ins, h: 1 / 6, bq: 1 });
  });
  var RB = {}; RECIPES.forEach(function (R) { RB[R.k] = R; });
  var PRODUCTS = RECIPES.filter(function (R) { return !R.bq; }).map(function (R) { return R.k; });
  // the keys one ingredient may be taken from: a flower also from its cross-bred variants
  function alts(ing) {
    var k = ing[0];
    if (Array.isArray(k)) return k.slice();
    if (FLOWERS.indexOf(k) >= 0) return [k].concat(HYBRIDS.filter(function (Hy) { return Hy.base === k; }).map(function (Hy) { return Hy.k; }));
    return [k];
  }
  // Polish forms for the neighbours' requests ("chce …"): [accusative singular, plural 2-4, plural 5+]
  var FORMS = { maka: ['torebkę mąki', 'torebki mąki', 'torebek mąki'], ciastko: ['ciasteczka', 'paczki ciasteczek', 'paczek ciasteczek'], babeczka: ['babeczkę', 'babeczki', 'babeczek'],
    placek: ['placek z jabłkami', 'placki z jabłkami', 'placków z jabłkami'], ser: ['ser', 'sery', 'serów'] };
  CAKES.forEach(function (C) { FORMS[C.k] = C.acc; });
  BOUQUETS.forEach(function (B) { FORMS[B.k] = [B.n, 'bukiety', 'bukietów']; });

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function KU() { return NG.farma && NG.farma.kury; }
  function KR() { return NG.farma && NG.farma.krowa; }
  function KS() { return NG.farma && NG.farma.sad; }
  function PO() { return NG.farma && NG.farma.pory; }   // the seasons (Farma 5)

  // ---------- pure logic ----------
  function kuchniaInit(st, now) {
    var F = st.farm, K = F.kuchnia;
    if (!isObj(K)) K = F.kuchnia = {};
    if (!isObj(K.most)) K.most = {};
    if (!(K.nextId > 0)) K.nextId = 1;
    // pieces given over what the pack needs go back (grain to the sack), nothing is lost; a built kitchen stays built
    PACK_KEYS.forEach(function (k) {
      var n = Math.max(0, K.most[k] | 0);
      if (n > PACK[k]) {
        if (k === 'ziarno') { if (isObj(F.grain)) F.grain.f = (F.grain.f | 0) + n - PACK[k]; }
        else { var p = st.pantry[k] = st.pantry[k] || { b: 0, f: 0 }; p.f = (p.f || 0) + n - PACK[k]; }
        n = PACK[k];
      }
      K.most[k] = n;
    });
    K.done = K.done ? 1 : 0;
    if (!isObj(K.up)) K.up = {};
    MACH.forEach(function (M) { K.up[M.k] = clamp(K.up[M.k] | 0, 0, M.cap.length - 1); });
    if (!isObj(K.slots)) K.slots = {};
    var ids = {};
    MACH.forEach(function (M) {
      var a = Array.isArray(K.slots[M.k]) ? K.slots[M.k] : [];
      K.slots[M.k] = a.filter(function (it) { return isObj(it) && RB[it.k] && RB[it.k].m === M.k; });
      K.slots[M.k].forEach(function (it) {
        if (!(it.id > 0) || ids[it.id]) it.id = K.nextId++;
        ids[it.id] = 1; if (it.id >= K.nextId) K.nextId = it.id + 1;
        var dur = RB[it.k].h * HOUR;
        if (!(it.t > 0) || it.t > now) it.t = now;
        if (!(it.d > 0) || it.d > it.t + dur) it.d = it.t + dur;   // a clock that went back does not make it longer
        it.b = it.b ? 1 : 0;
      });
    });
    if (!isObj(K.book)) K.book = {};
    if (!isObj(F.hyb)) F.hyb = {};
    if (!isObj(F.hyb.r)) F.hyb.r = {};
    if (!isObj(F.hyb.got)) F.hyb.got = {};
    return K;
  }
  function packNeed(st, k) { return Math.max(0, PACK[k] - (st.farm.kuchnia.most[k] | 0)); }
  function packItemsDone(st) { return PACK_KEYS.every(function (k) { return !packNeed(st, k); }); }
  // what there is of k: the grain sack for 'ziarno', else the pantry
  function src(st, k) { return k === 'ziarno' ? st.farm.grain : st.pantry[k]; }
  function count(st, k) { var p = src(st, k); return p ? Math.max(0, (p.b | 0) + (p.f | 0)) : 0; }
  function countB(st, k) { var p = src(st, k); return p ? Math.max(0, p.b | 0) : 0; }
  // takes n pieces of k, w = 'b' or 'f' only, or '' = free ones first; returns how many it took
  function takeN(st, k, n, w) {
    var p = src(st, k), got = 0;
    if (!p) return 0;
    while (got < n) {
      if (w !== 'b' && (p.f | 0) > 0) p.f--;
      else if (w !== 'f' && (p.b | 0) > 0) p.b--;
      else break;
      got++;
    }
    if (k !== 'ziarno' && !((p.b | 0) > 0) && !((p.f | 0) > 0)) delete st.pantry[k];
    return got;
  }
  // gives the pack what is still missing of k (free pieces first); returns how many
  function packGive(st, k) {
    var need = packNeed(st, k); if (!need) return 0;
    var n = takeN(st, k, need, '');
    st.farm.kuchnia.most[k] = (st.farm.kuchnia.most[k] | 0) + n;
    return n;
  }
  // the stars are paid by the caller first
  function packBuild(st) { var K = st.farm.kuchnia; if (K.done || !packItemsDone(st)) return false; K.done = 1; return true; }
  function capOf(st, m) { var M = MB[m]; return M.cap[clamp(st.farm.kuchnia.up[m] | 0, 0, M.cap.length - 1)]; }
  function have(st, R, i) { var n = 0; alts(R.in[i]).forEach(function (k) { n += count(st, k); }); return n; }
  function canCook(st, k) {
    var R = RB[k]; if (!R) return 'bad';
    if (st.farm.kuchnia.slots[R.m].length >= capOf(st, R.m)) return 'full';
    for (var i = 0; i < R.in.length; i++) if (have(st, R, i) < R.in[i][1]) return 'need';
    return '';
  }
  // starts recipe k (worth(key) = what one bought piece is still worth, from ogrodek.js): takes the ingredients and
  // puts the product in a free place. Only bought pieces of valuable kinds when that can make a bought product,
  // else free pieces first (bought ones stay for the neighbours). Returns { item } or { err: 'full' | 'need' | 'bad' }.
  function cook(st, k, now, worth) {
    var R = RB[k], err = canCook(st, k);
    if (err) return { err: err };
    var val = function (x) { return worth ? worth(x) > 0 : false; };
    var bought = !!(worth && worth(k) > 0) && R.in.every(function (ing) {
      var n = 0; alts(ing).forEach(function (x) { if (val(x)) n += countB(st, x); }); return n >= ing[1];
    });
    R.in.forEach(function (ing) {
      var left = ing[1], ks = alts(ing);
      if (bought) { ks.forEach(function (x) { if (left > 0 && val(x)) left -= takeN(st, x, left, 'b'); }); return; }
      // free first, from the kind there is most of
      ks.sort(function (a, b) { return count(st, b) - count(st, a); });
      ks.forEach(function (x) { if (left > 0) left -= takeN(st, x, left, 'f'); });
      ks.forEach(function (x) { if (left > 0) left -= takeN(st, x, left, 'b'); });
    });
    var K = st.farm.kuchnia, it = { id: K.nextId++, k: k, t: now, d: now + R.h * HOUR, b: bought ? 1 : 0 };
    K.slots[R.m].push(it);
    return { item: it };
  }
  function isReady(it, now) { return now >= it.d; }
  function readyCount(st, now, m) {
    var n = 0, S = st.farm.kuchnia.slots;
    MACH.forEach(function (M) { if (!m || m === M.k) S[M.k].forEach(function (it) { if (isReady(it, now)) n++; }); });
    return n;
  }
  // the finished products of station m go to the pantry; returns their keys
  function collect(st, m, now) {
    var K = st.farm.kuchnia, out = [];
    K.slots[m] = K.slots[m].filter(function (it) {
      if (!isReady(it, now)) return true;
      var p = st.pantry[it.k] = st.pantry[it.k] || { b: 0, f: 0 };
      if (it.b) p.b = (p.b || 0) + 1; else p.f = (p.f || 0) + 1;
      K.book[it.k] = (K.book[it.k] || 0) + 1;
      out.push(it.k);
      return false;
    });
    return out;
  }
  // clocks after a time skip (tests) and after the clock went back
  function kitchenClamp(st, now) {
    MACH.forEach(function (M) { st.farm.kuchnia.slots[M.k].forEach(function (it) { if (it.t > now) { var dur = it.d - it.t; it.t = now; it.d = now + dur; } }); });
  }
  function bkKinds(st) { var B = st.farm.kuchnia.book; return BOUQUETS.filter(function (b) { return B[b.k] > 0; }).length; }
  // cross-breeding: pairs = [[i, j]] of neighbouring beds whose plants are both ready (the caller knows the layout);
  // each pair of different flowers that has a variant rolls HYB_P once a day; returns the variants won
  function hybRoll(st, pairs, day, rnd) {
    var S = st.farm.hyb, keep = {}, won = [];
    rnd = rnd || Math.random;
    pairs.forEach(function (pr) {
      var a = st.plots[pr[0]], b = st.plots[pr[1]];
      if (!a || !b) return;
      var Hy = hybOf(a.k, b.k); if (!Hy) return;
      var key = pr[0] + '-' + pr[1] + ':' + a.t + ':' + b.t;
      keep[key] = 1;
      if (S.r[key] === day) return;
      S.r[key] = day;
      if (rnd() < HYB_P) {
        st.pouch[Hy.k] = (st.pouch[Hy.k] || 0) + 1;
        S.got[Hy.k] = (S.got[Hy.k] || 0) + 1;
        won.push(Hy);
      }
    });
    for (var k in S.r) if (!keep[k]) delete S.r[k];
    return won;
  }
  // a neighbour's request for something from the kitchen: a product (flour, cookies, cupcakes, cheese, a pie or a cake
  // of a fruit the child has) or a bouquet whose flowers the child has grown or that the child has made
  function requestFor(st, rnd) {
    var K = st.farm.kuchnia, book = st.book || {}, S = st.farm.sad, T = KS();
    function hasFruit(f) {
      return !!(st.pantry[f] || book[f] > 0 || S && S.book && S.book[f] > 0 || S && Array.isArray(S.trees) && T && S.trees.some(function (t) { return T.TB[t.k] && T.TB[t.k].fruit === f; }));
    }
    var prods = PRODUCTS.filter(function (k) { return !RB[k].fruit || hasFruit(RB[k].fruit); });
    var bqs = BOUQUETS.filter(function (B) { return K.book[B.k] > 0 || (B.f && B.f.every(function (fk) { return book[fk] > 0; })); });
    var items = {};
    if (bqs.length && rnd() < 0.45) items[bqs[Math.floor(rnd() * bqs.length)].k] = 1;
    else { var p = prods[Math.floor(rnd() * prods.length)]; items[p] = p === 'ser' || RB[p].fruit || rnd() < 0.6 ? 1 : 2; }
    return items;
  }

  // ---------- drawings ----------
  function ink(g, w) { g.lineWidth = w || 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ell(g, x, y, rx, ry, rot, fill, w) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (w !== 0) ink(g, w); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function mix(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), o = '#';
    [16, 8, 0].forEach(function (s) { o += ('0' + Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t).toString(16)).slice(-2); });
    return o;
  }
  function plantOf(k) { var P = NG.farma && NG.farma.plants; return P ? P[k] : null; }
  // one flower head (the garden's own drawing) at 0,0, r ~ its radius
  function bloom(g, k, r) {
    var pen = NG.farma && NG.farma.pen, P = plantOf(k);
    if (!pen || !pen.bloom || !P) { ell(g, 0, 0, r, r, 0, '#f47fb0', 2); ell(g, 0, 0, r * 0.4, r * 0.4, 0, '#f7d23a', 1.5); return; }
    g.save(); g.scale(r / 12, r / 12); pen.begin(g, r / 12 * 1.4, 0.3); pen.bloom(P); g.restore();
  }
  // products: centre at 0,0, about 44 across. o.ripe 0..1 for cheese (pale -> golden)
  function drawProduct(g, k, o) {
    o = o || {};
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (k === 'maka') {
      // a paper bag of flour with a wheat ear on it, a little flour on top
      g.beginPath(); g.moveTo(-15, -12); g.lineTo(15, -12); g.lineTo(17, 20); g.quadraticCurveTo(0, 23, -17, 20); g.closePath(); g.fillStyle = '#f6e7c8'; g.fill(); ink(g, 2.2);
      g.beginPath(); g.moveTo(-15, -12); g.lineTo(-11, -20); g.lineTo(-4, -14); g.lineTo(2, -21); g.lineTo(8, -14); g.lineTo(13, -20); g.lineTo(15, -12); g.closePath(); g.fillStyle = '#fffdf6'; g.fill(); ink(g, 2);
      rr(g, -11, -4, 22, 18, 4); g.fillStyle = '#9fd4f5'; g.fill(); ink(g, 1.4);
      g.beginPath(); g.moveTo(0, 12); g.lineTo(0, -1); ink(g, 1.4);
      [[-3, 1], [3, 1], [-3, 5], [3, 5], [0, -2]].forEach(function (q) { ell(g, q[0], q[1], 2, 3, q[0] * 0.15, '#e3b23c', 1); });
      ell(g, -4, -22, 3, 2, 0, '#fff', 0); ell(g, 3, -24, 2.4, 1.6, 0, '#fff', 0);
    } else if (k === 'ciastko') {
      // two round cookies with chocolate chips, one leaning on the other
      [[7, 4, 0.3], [-5, 0, -0.15]].forEach(function (c) {
        g.save(); g.translate(c[0], c[1]); g.rotate(c[2]);
        ell(g, 0, 0, 14, 13, 0, '#e0a85a', 2.2);
        ell(g, 0, 0, 10.5, 9.5, 0, null, 0); g.strokeStyle = 'rgba(160,90,30,.35)'; g.lineWidth = 1.4; g.stroke();
        [[-5, -4], [4, -5], [-2, 4], [6, 3], [0, -1]].forEach(function (q) { ell(g, q[0], q[1], 1.8, 1.5, 0, '#5e3b22', 0); });
        g.restore();
      });
    } else if (k === 'babeczka') {
      // a cupcake: pleated paper cup, a cream swirl and a strawberry
      g.beginPath(); g.moveTo(-14, -2); g.lineTo(14, -2); g.lineTo(10, 18); g.lineTo(-10, 18); g.closePath(); g.fillStyle = '#f47fb0'; g.fill(); ink(g, 2.2);
      g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = 1.3; for (var i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 5.5, -1); g.lineTo(i * 4, 17); g.stroke(); }
      g.beginPath(); g.moveTo(-16, -2); g.quadraticCurveTo(-18, -12, -8, -13); g.quadraticCurveTo(-8, -21, 0, -21); g.quadraticCurveTo(8, -21, 8, -13); g.quadraticCurveTo(18, -12, 16, -2); g.quadraticCurveTo(0, 2, -16, -2); g.closePath();
      g.fillStyle = '#fff6e8'; g.fill(); ink(g, 2.2);
      g.beginPath(); g.moveTo(-10, -7); g.quadraticCurveTo(0, -3, 10, -8); g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineWidth = 1.4; g.stroke();
      g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(-7, -26, -5, -21); g.quadraticCurveTo(0, -18, 5, -21); g.quadraticCurveTo(7, -26, 0, -30); g.fillStyle = '#e8344a'; g.fill(); ink(g, 1.8);
      g.beginPath(); g.moveTo(-3, -30); g.lineTo(0, -33); g.lineTo(3, -30); g.strokeStyle = '#3f9a3f'; g.lineWidth = 2; g.stroke();
      [-2, 2].forEach(function (x) { ell(g, x, -24, 0.7, 0.9, 0, '#ffe58a', 0); });
    } else if (k === 'placek') {
      // an apple pie with a lattice top and a slice cut out
      ell(g, 0, 6, 21, 8, 0, '#c9ccd6', 2);
      g.beginPath(); g.moveTo(-19, 2); g.quadraticCurveTo(-19, -12, 0, -12); g.quadraticCurveTo(19, -12, 19, 2); g.quadraticCurveTo(0, 9, -19, 2); g.closePath(); g.fillStyle = '#e9b25e'; g.fill(); ink(g, 2.2);
      g.save(); g.clip();
      g.strokeStyle = '#c98b3a'; g.lineWidth = 3; for (var j = -3; j <= 3; j++) { g.beginPath(); g.moveTo(j * 7 - 6, -14); g.lineTo(j * 7 + 6, 8); g.stroke(); g.beginPath(); g.moveTo(j * 7 + 6, -14); g.lineTo(j * 7 - 6, 8); g.stroke(); }
      g.restore();
      g.beginPath(); g.moveTo(-19, 2); g.quadraticCurveTo(0, 9, 19, 2); g.lineTo(19, 6); g.quadraticCurveTo(0, 13, -19, 6); g.closePath(); g.fillStyle = '#d9993f'; g.fill(); ink(g, 1.8);
      g.beginPath(); g.moveTo(2, -1); g.lineTo(13, -9); g.quadraticCurveTo(18, -4, 17, 2); g.closePath(); g.fillStyle = '#f5e08a'; g.fill(); ink(g, 1.6);
      ell(g, 11, -3, 2, 1.4, 0.4, '#a7d65a', 0);
    } else if (k === 'ser') {
      // a wheel of cheese with a wedge cut out; o.ripe turns it from pale to golden
      var c = mix('#fbf1cf', '#f2c240', clamp(o.ripe == null ? 1 : o.ripe, 0, 1)), cs = mix(c, '#c98b20', 0.35);
      g.beginPath(); g.moveTo(-19, -4); g.lineTo(-19, 8); g.quadraticCurveTo(0, 17, 19, 8); g.lineTo(19, -4); g.closePath(); g.fillStyle = cs; g.fill(); ink(g, 2.2);
      g.beginPath(); g.ellipse(0, -4, 19, 8, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); ink(g, 2.2);
      if (o.ripe == null || o.ripe >= 1) {
        g.beginPath(); g.moveTo(0, -4); g.lineTo(17, -7.5); g.lineTo(17, 5); g.lineTo(0, 8); g.closePath(); g.fillStyle = cs; g.fill(); ink(g, 1.8);
        g.beginPath(); g.moveTo(0, -4); g.lineTo(17, -7.5); g.quadraticCurveTo(14, -11, 6, -12); g.closePath(); g.fillStyle = '#fff6d8'; g.fill(); ink(g, 1.6);
        [[6, 2, 1.8], [11, -1, 1.3], [13, 3, 1]].forEach(function (q) { ell(g, q[0], q[1], q[2], q[2] * 1.2, 0, 'rgba(150,100,10,.45)', 0); });
      }
      [[-11, 6, 1.6], [-5, 9, 1.2], [-13, -2, 1.1]].forEach(function (q) { ell(g, q[0], q[1], q[2], q[2] * 1.3, 0, 'rgba(150,100,10,.35)', 0); });
    } else if (CB[k]) drawCake(g, CB[k]);
    else if (BQ[k]) drawBouquet(g, k);
    g.restore();
  }
  // a layered cake on a plate: two sponge layers with cream between, frosting dripping over the edge, its fruit on top
  function drawCake(g, C) {
    var sp = C.sponge || '#f3d28a';
    ell(g, 0, 17, 25, 6, 0, '#fffaf0', 2);
    g.beginPath(); g.moveTo(-19, -6); g.lineTo(-19, 13); g.quadraticCurveTo(0, 19, 19, 13); g.lineTo(19, -6); g.closePath(); g.fillStyle = sp; g.fill(); ink(g, 2.2);
    g.beginPath(); g.moveTo(-19, 2); g.quadraticCurveTo(0, 8, 19, 2); g.lineTo(19, 6.5); g.quadraticCurveTo(0, 12.5, -19, 6.5); g.closePath(); g.fillStyle = C.cream; g.fill(); ink(g, 1.3);
    // the frosting on top, dripping
    g.beginPath(); g.moveTo(-19, -6);
    [[-15, 1], [-10, -2], [-5, 3], [0, -1], [5, 2], [10, -2], [15, 1]].forEach(function (d) { g.quadraticCurveTo(d[0] - 2.5, d[1] + 3, d[0], d[1]); });
    g.quadraticCurveTo(18, 0, 19, -6); g.closePath(); g.fillStyle = C.top; g.fill(); ink(g, 1.6);
    ell(g, 0, -6, 19, 6, 0, C.top, 2);
    ell(g, -9, -7, 4, 1.6, -0.2, 'rgba(255,255,255,.6)', 0);
    // the fruit on top
    var KF = KS(), pos = [[-9, -9], [9, -9], [0, -13]];
    pos.forEach(function (q) {
      g.save(); g.translate(q[0], q[1]);
      if (C.f === 'truskawka') {
        g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(-6, 0, -4, -3); g.quadraticCurveTo(0, -5, 4, -3); g.quadraticCurveTo(6, 0, 0, 5); g.fillStyle = '#e8344a'; g.fill(); ink(g, 1.4);
        g.beginPath(); g.moveTo(-3, -3.6); g.lineTo(0, -6); g.lineTo(3, -3.6); g.lineWidth = 2; g.strokeStyle = '#3f9a3f'; g.stroke();
        g.fillStyle = '#ffe58a'; [[-1.5, -0.5], [1.5, -0.5], [0, 2]].forEach(function (s) { g.beginPath(); g.arc(s[0], s[1], 0.6, 0, 7); g.fill(); });
      } else if (C.f === 'winogrono') {
        [[-2.5, -2], [2.5, -2], [0, 1], [-2.5, 3.5], [2.5, 3.5], [0, 6]].forEach(function (s) { ell(g, s[0], s[1] - 2, 2.6, 2.6, 0, '#8657c9', 1.1); });
        g.beginPath(); g.moveTo(0, -5); g.lineTo(1, -8); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke();
      } else if (KF) KF.drawFruit(g, C.f, C.f === 'orzechy' ? 4.6 : 5.6);
      g.restore();
    });
  }
  // a bouquet: three flowers on stems in a paper cone with a ribbon, centre ~0,0, ~50 tall
  function drawBouquet(g, k, list) {
    var B = BQ[k] || BOUQUETS[0], fl = list || (B.f ? B.f : ['kwiatek_n', 'tulipan_z', 'roza_b']);
    [[-11, -14, -0.35], [11, -14, 0.35], [0, -20, 0]].forEach(function (q) {
      g.beginPath(); g.moveTo(0, 12); g.quadraticCurveTo(q[0] * 0.4, -2, q[0], q[1]); g.lineWidth = 4.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#4f9f3f'; g.stroke();
    });
    g.save(); g.translate(-9, -2); g.rotate(-0.7); ell(g, 5, 0, 6, 2.6, 0, '#5cbc4b', 1.4); g.restore();
    g.save(); g.translate(9, -1); g.rotate(0.7 + Math.PI); ell(g, 5, 0, 6, 2.6, 0, '#3f9a3f', 1.4); g.restore();
    [[-11, -15, fl[0]], [11, -15, fl[1]], [0, -22, fl[2]]].forEach(function (q) { g.save(); g.translate(q[0], q[1]); bloom(g, q[2], 8.5); g.restore(); });
    g.beginPath(); g.moveTo(-15, -4); g.lineTo(15, -4); g.lineTo(3, 24); g.lineTo(-3, 24); g.closePath(); g.fillStyle = B.wrap; g.fill(); ink(g, 2);
    g.beginPath(); g.moveTo(-15, -4); g.quadraticCurveTo(-8, 0, 0, -3); g.quadraticCurveTo(8, 0, 15, -4); g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineWidth = 1.3; g.stroke();
    // the bow
    g.beginPath(); g.moveTo(0, 8); g.quadraticCurveTo(-9, 2, -8, 10); g.quadraticCurveTo(-6, 14, 0, 8); g.moveTo(0, 8); g.quadraticCurveTo(9, 2, 8, 10); g.quadraticCurveTo(6, 14, 0, 8);
    g.fillStyle = B.rib; g.fill(); ink(g, 1.4);
    g.beginPath(); g.moveTo(-1, 8); g.lineTo(-4, 17); g.moveTo(1, 8); g.lineTo(4, 17); g.lineWidth = 3.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = B.rib; g.stroke();
    ell(g, 0, 8, 2, 2, 0, B.rib, 1.2);
  }
  // pictures (dataURL) for the sheets, the pantry, the board and the Zielnik
  function pic(key, size, fn) { var K = KU(); return K && K.pic ? K.pic(key, size, fn) : ''; }
  function productPic(k, size, sil) {
    var key = 'kp-' + k + (sil ? '-s' : '');
    return pic(key, size, function (g, s) {
      // a bouquet reaches ~36 units above its centre (the top flower's petals) and ~25 below: frame it lower and smaller
      var draw = function (h) { h.translate(s / 2, s * (BQ[k] ? 0.58 : 0.52)); h.scale(s / (BQ[k] ? 64 : 50), s / (BQ[k] ? 64 : 50)); drawProduct(h, k); };
      if (!sil) { draw(g); return; }
      var c = document.createElement('canvas'); c.width = s * 2; c.height = s * 2;
      var h = c.getContext('2d'); h.scale(2, 2); draw(h);
      h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = '#c3cce0'; h.fillRect(0, 0, c.width, c.height);
      g.drawImage(c, 0, 0, s, s);
    });
  }
  // a flower for the bouquet cards: its head on a short stem with two leaves
  function flowerPic(k, size) {
    return pic('kf-' + k, size, function (g, s) {
      g.translate(s / 2, s * 0.5); g.scale(s / 44, s / 44); g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 21); g.quadraticCurveTo(-2, 8, 0, -2); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#4f9f3f'; g.stroke();
      g.save(); g.translate(-1, 12); g.rotate(-0.8); ell(g, 6, 0, 7, 3, 0, '#5cbc4b', 1.4); g.restore();
      g.save(); g.translate(1, 8); g.rotate(0.8 + Math.PI); ell(g, 6, 0, 7, 3, 0, '#3f9a3f', 1.4); g.restore();
      g.save(); g.translate(0, -6); bloom(g, k, 13); g.restore();
    });
  }
  // grain (for the recipe and the pack cards): a little pile of wheat grains
  function grainPic(size) {
    return pic('k-grain', size, function (g, s) {
      g.translate(s / 2, s * 0.6); g.scale(s / 46, s / 46);
      ell(g, 0, 8, 18, 6, 0, '#c99a3a', 2);
      [[-8, 2], [0, 0], [8, 2], [-4, -5], [4, -5], [0, -10]].forEach(function (q, i) { ell(g, q[0], q[1], 3.6, 5.4, (i % 2 ? 0.4 : -0.4), '#f2c94c', 1.6); });
    });
  }
  function machPic(m, size) {
    return pic('km-' + m, size, function (g, s) {
      g.translate(s / 2, s * 0.94);
      var sc = s / ({ mlyn: 200, piec: 220, wazon: 200, ser: 220 }[m] || 220);
      g.scale(sc, sc); drawStation(g, m, null, { t: 0.4, idle: true });
    });
  }
  function kitchenPic(size) { return pic('k-kitchen', size, function (g, s) { g.translate(s / 2, s * 0.92); g.scale(s / 230, s / 230); drawStation(g, 'piec', null, { t: 0, idle: true, noPipe: true }); }); }

  // ---------- the stations (base centre at 0,0, ~200 units wide, up is -y) ----------
  // o: { t (s), items: [{ k, p 0..1, ready }], cap, spin (mill sails angle), idle }
  function drawStation(g, m, st, o) {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (m === 'mlyn') drawMill(g, o); else if (m === 'piec') drawOven(g, o); else if (m === 'wazon') drawTable(g, o); else drawShelf(g, o);
    g.restore();
    void st;
  }
  function items(o) { return o.items || []; }
  // a little windmill: the sails turn while it grinds, the flour comes out of the door into a bowl
  function drawMill(g, o) {
    var its = items(o), busy = its.length && !its[0].ready, done = its.length && its[0].ready;
    ell(g, 0, 0, 74, 9, 0, 'rgba(29,47,111,.12)', 0);
    rr(g, -54, -16, 108, 16, 5); g.fillStyle = '#a7a9b8'; g.fill(); ink(g, 2.4);
    g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineWidth = 1.4; [-26, 4, 30].forEach(function (x) { g.beginPath(); g.moveTo(x, -15); g.lineTo(x - 4, -1); g.stroke(); });
    g.beginPath(); g.moveTo(-42, -16); g.lineTo(-28, -128); g.lineTo(28, -128); g.lineTo(42, -16); g.closePath(); g.fillStyle = '#f6ead2'; g.fill(); ink(g, 2.6);
    g.strokeStyle = 'rgba(160,110,60,.35)'; g.lineWidth = 1.6; [-44, -72, -100].forEach(function (y) { var w = 42 - (-16 - y) * 14 / 112; g.beginPath(); g.moveTo(-w + 2, y); g.lineTo(w - 2, y); g.stroke(); });
    // the door, a round window
    g.beginPath(); g.moveTo(-13, -16); g.lineTo(-13, -44); g.quadraticCurveTo(0, -58, 13, -44); g.lineTo(13, -16); g.closePath(); g.fillStyle = '#9a6a3e'; g.fill(); ink(g, 2.2);
    ell(g, 7, -30, 1.8, 1.8, 0, '#e3a008', 1.2);
    ell(g, 0, -92, 10, 10, 0, '#bfe3ff', 2.2); g.beginPath(); g.moveTo(-10, -92); g.lineTo(10, -92); g.moveTo(0, -102); g.lineTo(0, -82); ink(g, 1.6);
    // the cap
    g.beginPath(); g.moveTo(-34, -126); g.quadraticCurveTo(-32, -160, 0, -164); g.quadraticCurveTo(32, -160, 34, -126); g.closePath(); g.fillStyle = '#d9583f'; g.fill(); ink(g, 2.6);
    g.beginPath(); g.moveTo(-26, -138); g.quadraticCurveTo(0, -146, 26, -138); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.stroke();
    // the bowl in front of the door, with flour when there is some
    var fx = 30, fy = -2;
    if (busy || done) { g.beginPath(); g.moveTo(fx - 13, fy - 10); g.quadraticCurveTo(fx, fy - (done ? 24 : 12 + 8 * its[0].p), fx + 13, fy - 10); g.closePath(); g.fillStyle = '#fffdf6'; g.fill(); ink(g, 1.8); }
    g.beginPath(); g.moveTo(fx - 16, fy - 11); g.quadraticCurveTo(fx, fy + 6, fx + 16, fy - 11); g.closePath(); g.fillStyle = '#7fb6e8'; g.fill(); ink(g, 2.2);
    if (done) { g.save(); g.translate(-42, -34); g.scale(1.25, 1.25); drawProduct(g, 'maka'); g.restore(); }
    // the sails on their hub
    var a = o.spin || 0.35;
    g.save(); g.translate(0, -128);
    for (var i = 0; i < 4; i++) {
      g.save(); g.rotate(a + i * Math.PI / 2);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -82); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#8a5a33'; g.stroke();
      rr(g, 2, -80, 20, 62, 2); g.fillStyle = '#fffaf0'; g.fill(); ink(g, 2);
      g.strokeStyle = 'rgba(138,90,51,.55)'; g.lineWidth = 1.3;
      for (var y = -70; y < -18; y += 12) { g.beginPath(); g.moveTo(2, y); g.lineTo(22, y); g.stroke(); }
      g.beginPath(); g.moveTo(12, -80); g.lineTo(12, -18); g.stroke();
      g.restore();
    }
    ell(g, 0, 0, 7, 7, 0, '#c98b4f', 2.2);
    g.restore();
  }
  // the tiled stove with an oven: the window glows while it bakes; the ready bake cools on the top
  function drawOven(g, o) {
    var its = items(o), t = o.t || 0, busy = its.some(function (x) { return !x.ready; }), done = its.filter(function (x) { return x.ready; });
    ell(g, 0, 0, 104, 10, 0, 'rgba(29,47,111,.12)', 0);
    if (!o.noPipe) {
      rr(g, 46, -250, 22, 112, 3); g.fillStyle = '#6b7089'; g.fill(); ink(g, 2.2);
      ell(g, 57, -252, 17, 7, 0, '#8b90a7', 2);   // where the pipe goes into the wall
      [-226, -180].forEach(function (y) { rr(g, 43, y, 28, 7, 2); g.fillStyle = '#8b90a7'; g.fill(); ink(g, 1.6); });
    }
    [-80, 72].forEach(function (x) { rr(g, x, -10, 10, 10, 2); g.fillStyle = '#4a4f66'; g.fill(); ink(g, 1.8); });
    rr(g, -92, -134, 184, 126, 10); g.fillStyle = '#fbf5ea'; g.fill(); ink(g, 2.6);
    // white tiles with small blue flowers (a Polish tiled stove)
    g.save(); rr(g, -92, -134, 184, 126, 10); g.clip();
    g.strokeStyle = 'rgba(63,134,216,.28)'; g.lineWidth = 1.4;
    for (var x = -92; x <= 92; x += 23) { g.beginPath(); g.moveTo(x, -134); g.lineTo(x, -8); g.stroke(); }
    for (var y = -134; y <= -8; y += 21) { g.beginPath(); g.moveTo(-92, y); g.lineTo(92, y); g.stroke(); }
    g.fillStyle = 'rgba(63,134,216,.45)';
    for (x = -80.5; x < 92; x += 23) for (y = -123.5; y < -8; y += 21) { for (var p = 0; p < 4; p++) { var pa = p * Math.PI / 2 + 0.785; g.beginPath(); g.arc(x + Math.cos(pa) * 2.6, y + Math.sin(pa) * 2.6, 1.6, 0, 7); g.fill(); } }
    g.restore();
    // the iron top with two rings, a pot on the left one
    rr(g, -98, -146, 196, 14, 4); g.fillStyle = '#4a4f66'; g.fill(); ink(g, 2.4);
    [-50, 48].forEach(function (x) { ell(g, x, -146, 22, 4, 0, '#2f3346', 1.6); });
    rr(g, -76, -184, 52, 38, 8); g.fillStyle = '#e2533f'; g.fill(); ink(g, 2.4);
    g.beginPath(); g.moveTo(-80, -184); g.quadraticCurveTo(-50, -196, -20, -184); g.closePath(); g.fillStyle = '#cf412d'; g.fill(); ink(g, 2.2);
    ell(g, -50, -193, 5, 3, 0, '#4a4f66', 1.8);
    [-80, -20].forEach(function (x) { g.beginPath(); g.moveTo(x + (x < -50 ? 4 : -4), -176); g.lineTo(x + (x < -50 ? -4 : 4), -176); ink(g, 4); });
    ell(g, -64, -172, 4, 7, 0, 'rgba(255,255,255,.35)', 0);
    if (busy && !o.idle) {
      // steam from the pot
      for (var s = 0; s < 3; s++) { var u = ((t * 0.5 + s / 3) % 1); g.globalAlpha = (1 - u) * 0.8; ell(g, -50 + Math.sin(u * 6 + s) * 6, -200 - u * 46, 6 + u * 6, 5 + u * 5, 0, '#fff', 1.2); }
      g.globalAlpha = 1;
    }
    // the oven door with a window
    rr(g, -60, -110, 120, 84, 10); g.fillStyle = '#3b3f58'; g.fill(); ink(g, 2.4);
    rr(g, -48, -100, 96, 54, 8);
    if (busy) {
      var gl = g.createRadialGradient(0, -73, 4, 0, -73, 60), pu = 0.85 + 0.15 * Math.sin(t * 3);
      gl.addColorStop(0, 'rgba(255,214,120,' + pu + ')'); gl.addColorStop(1, 'rgba(230,110,40,' + pu + ')'); g.fillStyle = gl;
    } else g.fillStyle = '#2a2d40';
    g.fill(); ink(g, 2.2);
    if (busy) {
      var inOven = its.filter(function (x) { return !x.ready; });
      inOven.forEach(function (x, i) { g.save(); g.translate((i - (inOven.length - 1) / 2) * 40, -70); g.scale(0.72, 0.72); drawProduct(g, x.k); g.restore(); });
    }
    g.beginPath(); g.moveTo(-40, -92); g.lineTo(-24, -92); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.stroke();
    rr(g, -40, -40, 80, 7, 3.5); g.fillStyle = '#e3a008'; g.fill(); ink(g, 1.8);
    // ready bakes cool on a plate on the right ring
    if (done.length) {
      ell(g, 48, -150, 30, 6, 0, '#fff', 1.8);
      done.slice(0, 2).forEach(function (x, i) { g.save(); g.translate(48 + (i - (Math.min(2, done.length) - 1) / 2) * 28, -170); g.scale(0.85, 0.85); drawProduct(g, x.k); g.restore(); });
      if (!o.idle) for (var w = 0; w < 2; w++) { var v = ((t * 0.6 + w / 2) % 1); g.globalAlpha = (1 - v) * 0.7; g.beginPath(); g.moveTo(40 + w * 16, -186 - v * 30); g.quadraticCurveTo(46 + w * 16, -194 - v * 30, 40 + w * 16, -202 - v * 30); g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; }
    }
  }
  // a round table with a tablecloth and a vase; the bouquet in the making stands in the vase
  function drawTable(g, o) {
    var its = items(o), it = its[0];
    ell(g, 0, 0, 92, 9, 0, 'rgba(29,47,111,.12)', 0);
    [-46, 46].forEach(function (x) { rr(g, x - 5, -46, 10, 46, 3); g.fillStyle = '#9a6a3e'; g.fill(); ink(g, 2); });
    g.beginPath(); g.moveTo(-86, -84); g.lineTo(-90, -40);
    for (var i = 0; i <= 8; i++) { var x = -90 + i * 22.5; g.quadraticCurveTo(x - 11.25, -32, x, -40); }
    g.lineTo(86, -84); g.closePath(); g.fillStyle = '#f9d6e2'; g.fill(); ink(g, 2.4);
    g.fillStyle = '#fff'; for (var d = 0; d < 14; d++) { g.beginPath(); g.arc(-78 + (d % 7) * 26 + (d > 6 ? 13 : 0), d > 6 ? -52 : -68, 2.4, 0, 7); g.fill(); }
    ell(g, 0, -84, 88, 12, 0, '#fbe3ec', 2.4);
    // the vase
    var vx = it && it.ready ? -24 : 0;
    g.save(); g.translate(vx, -88);
    var fl = it ? (BQ[it.k] && BQ[it.k].f ? BQ[it.k].f : ['kwiatek_n', 'tulipan_z', 'roza_b']) : ['kwiatek'];
    if (!(it && it.ready)) {
      var stems = it ? [[-14, -64], [14, -62], [0, -72]] : [[2, -62]];
      stems.forEach(function (q, j) {
        g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(q[0] * 0.3, -48, q[0], q[1]); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#4f9f3f'; g.stroke();
        var grow = it ? clamp(0.7 + it.p * 1.2 - j * 0.1, 0.7, 1) : 1;
        g.save(); g.translate(q[0], q[1]); g.scale(grow, grow); bloom(g, fl[j % fl.length], 13); g.restore();
      });
    } else {
      g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(-2, -48, 2, -58); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#4f9f3f'; g.stroke();
      g.save(); g.translate(2, -60); g.scale(0.7, 0.7); bloom(g, 'kwiatek', 10); g.restore();
    }
    g.beginPath(); g.moveTo(-10, -30); g.quadraticCurveTo(-20, -14, -12, 0); g.lineTo(12, 0); g.quadraticCurveTo(20, -14, 10, -30); g.closePath(); g.fillStyle = '#7fb6e8'; g.fill(); ink(g, 2.2);
    ell(g, 0, -30, 10, 3, 0, '#5f96cc', 1.8);
    g.beginPath(); g.moveTo(-8, -20); g.quadraticCurveTo(-11, -12, -7, -5); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.4; g.stroke();
    g.restore();
    // the finished bouquet lies on the table
    if (it && it.ready) { g.save(); g.translate(36, -112); g.rotate(0.45); g.scale(1.7, 1.7); drawBouquet(g, it.k); g.restore(); }
  }
  // the cheese shelf: places on the boards, each cheese ripens from pale to golden; jars on the top board
  function drawShelf(g, o) {
    var its = items(o), cap = o.cap || 2;
    ell(g, 0, 0, 96, 9, 0, 'rgba(29,47,111,.12)', 0);
    [-84, 74].forEach(function (x) { rr(g, x, -210, 10, 210, 3); g.fillStyle = '#a86b3c'; g.fill(); ink(g, 2.2); });
    var boards = [-14, -82, -150, -206];
    boards.forEach(function (y) { rr(g, -90, y - 10, 180, 11, 3); g.fillStyle = '#c98b4f'; g.fill(); ink(g, 2.2); });
    // places: 2 per board, bottom up; places not bought yet are just an empty board
    var spots = [[-40, -24], [40, -24], [-40, -92], [40, -92]];
    for (var i = 0; i < 4; i++) {
      var q = spots[i], it = i < cap ? its[i] : null;
      g.save(); g.translate(q[0], q[1]);
      if (i < cap) { ell(g, 0, 0, 30, 5, 0, '#e6cfa6', 1.6); }
      if (it) { g.save(); g.translate(0, -12); g.scale(1.25, 1.25); drawProduct(g, 'ser', { ripe: it.ready ? 1 : it.p }); g.restore(); }
      else if (i < cap && !o.idle) { g.beginPath(); g.arc(0, -10, 9, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); g.setLineDash([4, 4]); ink(g, 1.6); g.setLineDash([]); }
      g.restore();
    }
    // decoration on the top boards: jars of honey and milk, a cheese cloth
    var KW = KR();
    g.save(); g.translate(-44, -176); g.scale(0.9, 0.9); if (KW) KW.drawHoney(g); g.restore();
    g.save(); g.translate(-8, -183); g.scale(0.62, 0.62); if (KW) KW.drawMilk(g); g.restore();
    g.save(); g.translate(40, -180); rr(g, -18, -10, 36, 20, 4); g.fillStyle = '#fff'; g.fill(); ink(g, 1.8); g.strokeStyle = 'rgba(226,83,63,.6)'; g.lineWidth = 2; [-10, 0, 10].forEach(function (x) { g.beginPath(); g.moveTo(x, -10); g.lineTo(x, 10); g.stroke(); }); g.restore();
  }
  // the station's drawn box (units) for tapping: [x0, y0, x1, y1]
  var BOX = { mlyn: [-62, -212, 62, 4], piec: [-100, -200, 100, 4], wazon: [-92, -172, 92, 4], ser: [-92, -216, 92, 4] };
  var TALL = { mlyn: 212, piec: 262, wazon: 172, ser: 236 };

  // ---------- the kitchen scene ----------
  // env: like the orchard's plus sheet(title, kind), closeSheet(), add(parent, tag, cls, text), spend(n, note), balance(),
  //      pic(k, size), name(k), worth(k), later(fn, ms), layout(), plural(n, a, b, c)
  function scene(env) {
    var L = null, last = 0, spin = 0, pops = {}, sheetM = '';
    var ORDER = ['mlyn', 'piec', 'wazon', 'ser'];
    function layout() {
      var W = env.W(), H = env.H();
      var portrait = W < H * 0.9, kk = clamp(Math.min(W / 430, H / 400), 0.62, 2.3);
      var side = portrait ? 34 : 60 * Math.max(1, kk * 0.8), top = (portrait ? 64 : 76) * Math.max(1, kk * 0.75), bot = 14 * kk;
      var best = null;
      [1, 2].forEach(function (rows) {
        var cols = 4 / rows, cw = (W - 2 * side) / cols, rh = (H - top - bot) / rows;
        var ts = Math.min(cw / 215, rh * (rows > 1 ? 0.95 : 0.62) / 240, kk * 1.15);
        if (!best || ts > best.ts * 1.12) best = { rows: rows, cols: cols, cw: cw, rh: rh, ts: ts };
      });
      var ts = best.ts, at = {}, m8 = Math.max(1, kk * 0.8), under = 21 * ts + 34 * m8;   // room for the badge under a station
      // the back row stands at the wall's foot, the front row lower on the floor
      var floorY = best.rows > 1 ? top + best.rh - 16 * ts : H - under - 40 * ts;
      var order = best.rows > 1 ? ['piec', 'ser', 'mlyn', 'wazon'] : ORDER;
      order.forEach(function (m, i) {
        var r = Math.floor(i / best.cols), c = i % best.cols;
        at[m] = { x: side + (c + 0.5) * best.cw, y: best.rows > 1 && !r ? floorY + 8 * ts : H - under };
      });
      L = { W: W, H: H, k: kk, ts: ts, portrait: portrait, rows: best.rows, cols: best.cols, cw: best.cw, side: side, top: top, floorY: floorY, at: at };
      // the cat sleeps on the rug, between the stations
      if (best.rows > 1) {
        L.rug = { x: W / 2, y: (floorY + at.mlyn.y - TALL.mlyn * ts) / 2 + 40 * ts, rx: Math.min(W * 0.32, 170 * ts), ry: 22 * ts };
        L.cat = { x: L.rug.x - L.rug.rx * 0.3, y: L.rug.y + 8 * ts };
      } else {
        var g0 = at.piec.x + 100 * ts, g1 = at.wazon.x - 92 * ts;
        L.rug = { x: (g0 + g1) / 2, y: at.piec.y + 2 * ts, rx: clamp((g1 - g0) / 2 + 50 * ts, 80 * ts, 170 * ts), ry: 17 * ts };
        L.cat = { x: L.rug.x, y: L.rug.y + 6 * ts };
      }
      L.clock = { x: portrait ? W - 52 * kk : W - side - 50 * kk, y: (portrait ? 34 : 44) * kk + 18, r: 22 * Math.max(1, kk * 0.75) };
    }
    function station(m) { return L.at[m]; }
    function boxOf(m) { var s = station(m), b = BOX[m], ts = L.ts; return { x0: s.x + b[0] * ts, y0: s.y + b[1] * ts, x1: s.x + b[2] * ts, y1: s.y + b[3] * ts }; }

    function bg(b, W, H) {
      if (!L) layout();
      var kk = L.k, ts = L.ts, fy = L.floorY, seed = 41, se = env.season ? env.season() : '';
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      // the wall: warm cream with soft stripes and tiny flowers
      b.fillStyle = '#fbeacb'; b.fillRect(0, 0, W, fy);
      var sw = 38 * kk;
      b.fillStyle = '#f6dfb8'; for (var x = 0; x < W; x += sw * 2) b.fillRect(x, 0, sw, fy);
      b.fillStyle = 'rgba(226,83,63,.22)';
      for (x = sw; x < W; x += sw * 2) for (var y = 30 * kk; y < fy - 40 * kk; y += 46 * kk) { for (var p = 0; p < 4; p++) { var pa = p * Math.PI / 2; b.beginPath(); b.arc(x + Math.cos(pa) * 3.2 * kk, y + Math.sin(pa) * 3.2 * kk, 2.2 * kk, 0, 7); b.fill(); } }
      // a wooden beam along the ceiling
      b.fillStyle = '#a86b3c'; b.fillRect(0, 0, W, 14 * kk); b.strokeStyle = INK; b.lineWidth = 2; b.beginPath(); b.moveTo(0, 14 * kk); b.lineTo(W, 14 * kk); b.stroke();
      // wooden panels on the lower wall and a skirting board
      var py = fy - 58 * ts;
      b.fillStyle = '#e8bf86'; b.fillRect(0, py, W, fy - py);
      b.strokeStyle = 'rgba(29,47,111,.35)'; b.lineWidth = 1.6;
      for (x = 8; x < W; x += 84 * ts) { rr(b, x, py + 9 * ts, 70 * ts, fy - py - 22 * ts, 5 * ts); b.stroke(); }
      b.beginPath(); b.moveTo(0, py); b.lineTo(W, py); b.strokeStyle = INK; b.lineWidth = 2.2; b.stroke();
      b.fillStyle = '#9a6a3e'; b.fillRect(0, fy - 9 * ts, W, 9 * ts); b.beginPath(); b.moveTo(0, fy - 9 * ts); b.lineTo(W, fy - 9 * ts); b.stroke();
      // the floor: planks
      b.fillStyle = '#d89c5f'; b.fillRect(0, fy, W, H - fy);
      b.beginPath(); b.moveTo(0, fy); b.lineTo(W, fy); b.strokeStyle = INK; b.lineWidth = 2.4; b.stroke();
      var ph = 24 * ts, row = 0;
      for (y = fy + ph; y < H + ph; y += ph, row++) {
        b.fillStyle = row % 2 ? 'rgba(160,100,40,.12)' : 'rgba(255,255,255,.06)'; b.fillRect(0, y - ph, W, ph);
        b.strokeStyle = 'rgba(120,70,30,.35)'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke();
        for (x = (row % 2 ? 60 : 0) * ts + rnd() * 40 * ts; x < W; x += (140 + rnd() * 80) * ts) { b.beginPath(); b.moveTo(x, y - ph); b.lineTo(x, y); b.stroke(); }
      }
      // the upper wall: windows with a view of the farm in a row (left of the clock), the lamp in the widest gap
      // between them, a shelf with jars or hanging herbs in the others
      var wTop = 48 * kk, highest = H, i;
      ORDER.forEach(function (m) { var s = L.at[m]; highest = Math.min(highest, s.y - TALL[m] * ts); });
      var wH = Math.min(150 * kk, highest - wTop - 18 * kk), wW = wH * 0.86, outer = wW + 40 * kk, wins = [];
      var span1 = L.clock.x - L.clock.r - 12 * kk, pipeX = L.at.piec.x + 57 * ts, pipeTop = L.at.piec.y - 262 * ts;
      if (wH > 50) {
        var n = Math.max(1, Math.round(span1 / (wW * 3.3)));
        for (i = 0; i < n; i++) {
          var cx = span1 * (i + 0.5) / n;
          if (pipeTop < wTop + wH + 12 * kk && Math.abs(cx - pipeX) < outer / 2 + 18 * ts) cx = pipeX + (cx < pipeX ? -1 : 1) * (outer / 2 + 20 * ts);
          wins.push(cx);
        }
        wins.forEach(function (cx, j) { drawWindow(b, cx, wTop, wW, wH, kk, j, se); });
      }
      var gaps = [], edges = [0];
      wins.forEach(function (cx) { edges.push(cx - outer / 2, cx + outer / 2); });
      edges.push(span1);
      for (i = 0; i + 1 < edges.length; i += 2) if (edges[i + 1] - edges[i] > 50 * kk) gaps.push({ x: (edges[i] + edges[i + 1]) / 2, w: edges[i + 1] - edges[i] });
      var lampG = gaps.slice().sort(function (a2, b2) { return b2.w - a2.w; })[0];
      var lx = lampG ? lampG.x : W * 0.5, lr = Math.max(W, H) * 0.35;
      gaps.forEach(function (gp, j) {
        if (gp === lampG || gp.w < 100 * kk || pipeTop < wTop + wH && Math.abs(gp.x - pipeX) < 70 * kk) return;
        if (j % 2) drawHerbs(b, gp.x, 14 * kk, kk); else drawShelfDeco(b, gp.x, wTop + wH * 0.42, kk);
      });
      // between the stations on a wide screen: a rail of pots and spoons, a picture of the cow, a plate shelf
      if (L.rows === 1) {
        var wallLow = fy - 58 * ts, wallHigh = wins.length ? wTop + wH + 16 * kk : 40 * kk;
        for (i = 0; i + 1 < ORDER.length; i++) {
          var A = boxOf(ORDER[i]), B = boxOf(ORDER[i + 1]), gw = B.x0 - A.x1, gh = wallLow - wallHigh, s2 = Math.min(ts, gw / 130, gh / 130);
          if (s2 * 100 < 60) continue;
          b.save(); b.translate((A.x1 + B.x0) / 2, wallHigh + gh * 0.5); b.scale(s2, s2);
          [drawPans, drawPicture, drawPlates][i](b);
          b.restore();
        }
      }
      // a lamp from the ceiling, its warm light
      // in winter the lamp glows warmer (it is dark and frosty outside)
      var gl = b.createRadialGradient(lx, 60 * kk, 10, lx, 60 * kk, lr); gl.addColorStop(0, se === 'zima' ? 'rgba(255,214,130,.55)' : 'rgba(255,236,170,.35)'); gl.addColorStop(1, 'rgba(255,236,170,0)');
      b.fillStyle = gl; b.fillRect(0, 0, W, H);
      b.beginPath(); b.moveTo(lx, 14 * kk); b.lineTo(lx, 34 * kk); b.strokeStyle = INK; b.lineWidth = 2; b.stroke();
      b.beginPath(); b.moveTo(lx - 22 * kk, 52 * kk); b.quadraticCurveTo(lx, 26 * kk, lx + 22 * kk, 52 * kk); b.closePath(); b.fillStyle = '#5cbc4b'; b.fill(); ink(b, 2);
      ell(b, lx, 54 * kk, 6 * kk, 4 * kk, 0, '#ffe27a', 1.6);
      // a rug on the floor
      var R = L.rug;
      ell(b, R.x, R.y, R.rx, R.ry, 0, '#e2533f', 2.4);
      ell(b, R.x, R.y, R.rx * 0.82, R.ry * 0.7, 0, '#f2c25a', 0);
      ell(b, R.x, R.y, R.rx * 0.6, R.ry * 0.42, 0, '#e2533f', 0);
      b.fillStyle = '#fff'; for (i = 0; i < 10; i++) { var a = i * Math.PI / 5; b.beginPath(); b.arc(R.x + Math.cos(a) * R.rx * 0.71, R.y + Math.sin(a) * R.ry * 0.56, 2.2 * ts, 0, 7); b.fill(); }
      // a door to the garden (where the arrow to Ogródek is): on a wide screen only
      if (!L.portrait && W > 900) {
        var dx = W - L.side * 0.2 - 70 * ts, dw = 64 * ts, dh = Math.min(170 * ts, fy - wTop);
        if (dx - dw > L.at.ser.x + 110 * ts) {
          rr(b, dx - dw / 2, fy - dh, dw, dh, 6 * ts); b.fillStyle = '#9a6a3e'; b.fill(); ink(b, 2.4);
          rr(b, dx - dw / 2 + 8 * ts, fy - dh + 10 * ts, dw - 16 * ts, dh * 0.38, 4 * ts); b.fillStyle = '#bfe3ff'; b.fill(); ink(b, 1.8);
          ell(b, dx + dw / 2 - 12 * ts, fy - dh * 0.45, 3.4 * ts, 3.4 * ts, 0, '#e3a008', 1.6);
        }
      }
    }
    function drawWindow(b, cx, y, w, h, kk, i, se) {
      var x = cx - w / 2, P = PO(), pal = P && se ? P.PAL[se] : null, snow = se === 'zima';
      // the view: sky, a hill, a little tree or flowers (in the season's colours)
      b.save(); rr(b, x, y, w, h, 8 * kk); b.clip();
      var sky = b.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, pal ? pal.sky0 : '#9fd3ff'); sky.addColorStop(1, pal ? pal.sky1 : '#e4f4ff');
      b.fillStyle = sky; b.fillRect(x, y, w, h);
      b.fillStyle = '#fff'; ell(b, x + w * 0.3, y + h * 0.22, w * 0.12, h * 0.05, 0, '#fff', 0); ell(b, x + w * 0.42, y + h * 0.19, w * 0.1, h * 0.06, 0, '#fff', 0);
      b.fillStyle = pal ? pal.hill : '#9edb78'; b.beginPath(); b.moveTo(x, y + h * 0.7); b.quadraticCurveTo(x + w * 0.5, y + h * 0.5, x + w, y + h * 0.66); b.lineTo(x + w, y + h); b.lineTo(x, y + h); b.closePath(); b.fill();
      if (snow) { b.lineWidth = 1.4; b.strokeStyle = 'rgba(29,47,111,.3)'; b.stroke(); }
      b.fillStyle = pal ? pal.gr1 : '#7fc65c'; b.beginPath(); b.moveTo(x, y + h * 0.84); b.quadraticCurveTo(x + w * 0.6, y + h * 0.7, x + w, y + h * 0.8); b.lineTo(x + w, y + h); b.lineTo(x, y + h); b.closePath(); b.fill();
      var KW = KR();
      if (i % 2 === 0) { b.save(); b.translate(x + w * 0.72, y + h * 0.72); if (KW) KW.drawTree(b, w / 260, i % 4 === 0, false, se); b.restore(); }
      else if (snow && P) { b.save(); b.translate(x + w * 0.3, y + h * 0.84); b.scale(w / 300, w / 300); P.snowman(b, 0); b.restore(); }
      else { b.save(); b.translate(x + w * 0.3, y + h * 0.78); b.scale(w / 320, w / 320); var K = KU(); if (K && !(se && P && P.groundBit(b, se, i))) K.drawFlowers(b, i); b.restore(); }
      if (snow && P) {
        // snowflakes outside and frost in the corners of the glass
        for (var f = 0; f < 7; f++) P.flake(b, x + w * ((f * 37) % 100) / 100, y + h * ((f * 53) % 70) / 100, f % 3 ? 2 : 4, f);
        b.fillStyle = 'rgba(255,255,255,.75)';
        [[x, y + h], [x + w, y + h], [x, y], [x + w, y]].forEach(function (c, j) {
          for (var q = 0; q < 6; q++) { var a = q * 0.3 + (j % 2 ? Math.PI * 0.5 : 0), r = w * (0.1 + (q % 3) * 0.05); b.beginPath(); b.ellipse(c[0] + (j % 2 ? -1 : 1) * Math.cos(a) * r * 0.6, c[1] + (j < 2 ? -1 : 1) * Math.sin(a) * r * 0.5, r * 0.5, r * 0.22, a, 0, 7); b.fill(); }
        });
      }
      b.restore();
      // the frame and the cross bars
      rr(b, x, y, w, h, 8 * kk); b.lineWidth = 7 * kk; b.strokeStyle = '#fffaf0'; b.stroke(); ink(b, 2.2);
      b.beginPath(); b.moveTo(cx, y); b.lineTo(cx, y + h); b.moveTo(x, y + h * 0.45); b.lineTo(x + w, y + h * 0.45); b.lineWidth = 5 * kk; b.strokeStyle = '#fffaf0'; b.stroke(); b.lineWidth = 1.4; b.strokeStyle = INK; b.stroke();
      // the sill with a pot of flowers, curtains with a check pattern
      rr(b, x - 10 * kk, y + h - 2, w + 20 * kk, 10 * kk, 3 * kk); b.fillStyle = '#e9c08a'; b.fill(); ink(b, 2);
      var pk = kk * 0.7; b.save(); b.translate(x + w * 0.2, y + h - 2); b.scale(pk, pk);
      b.beginPath(); b.moveTo(-12, 0); b.lineTo(-9, -18); b.lineTo(9, -18); b.lineTo(12, 0); b.closePath(); b.fillStyle = '#d9583f'; b.fill(); ink(b, 2);
      [[-6, -30, '#f47fb0'], [6, -32, '#ffd84a'], [0, -38, '#9a72d8']].forEach(function (f) { b.beginPath(); b.moveTo(0, -18); b.lineTo(f[0], f[1]); b.lineWidth = 2; b.strokeStyle = '#4f9f3f'; b.stroke(); ell(b, f[0], f[1], 5, 5, 0, f[2], 1.6); ell(b, f[0], f[1], 1.8, 1.8, 0, '#f7d23a', 0); });
      b.restore();
      if (se === 'zima') {
        // a warm little lamp on the sill
        var lx2 = x + w * 0.78, ly2 = y + h - 2, ls = kk * 0.7;
        var gw = b.createRadialGradient(lx2, ly2 - 22 * ls, 2, lx2, ly2 - 22 * ls, 46 * ls); gw.addColorStop(0, 'rgba(255,210,120,.75)'); gw.addColorStop(1, 'rgba(255,210,120,0)');
        b.fillStyle = gw; b.beginPath(); b.arc(lx2, ly2 - 22 * ls, 46 * ls, 0, 7); b.fill();
        b.save(); b.translate(lx2, ly2); b.scale(ls, ls);
        rr(b, -9, -10, 18, 10, 3); b.fillStyle = '#e2533f'; b.fill(); ink(b, 1.8);
        rr(b, -6, -30, 12, 20, 4); b.fillStyle = '#fff4c8'; b.fill(); ink(b, 1.8);
        b.beginPath(); b.moveTo(0, -24); b.quadraticCurveTo(4, -18, 0, -14); b.quadraticCurveTo(-4, -18, 0, -24); b.fillStyle = '#f2b51d'; b.fill();
        rr(b, -8, -34, 16, 5, 2); b.fillStyle = '#e2533f'; b.fill(); ink(b, 1.6);
        b.restore();
      }
      [-1, 1].forEach(function (sd) {
        var x0 = sd < 0 ? x - 16 * kk : x + w + 16 * kk, x1 = sd < 0 ? x + w * 0.16 : x + w * 0.84;
        b.beginPath(); b.moveTo(x0, y - 8 * kk); b.lineTo(x1, y - 8 * kk); b.quadraticCurveTo(x1 - sd * w * 0.04, y + h * 0.45, x0 + sd * w * 0.02, y + h * 0.62); b.lineTo(x0, y + h * 0.62); b.closePath();
        b.fillStyle = '#fff'; b.fill();
        b.save(); b.clip(); b.fillStyle = 'rgba(226,83,63,.5)'; var st = 9 * kk; for (var cx2 = Math.min(x0, x1) - st; cx2 < Math.max(x0, x1) + st; cx2 += st * 2) b.fillRect(cx2, y - 8 * kk, st, h); for (var cy2 = y - 8 * kk; cy2 < y + h; cy2 += st * 2) b.fillRect(Math.min(x0, x1) - st, cy2, Math.abs(x1 - x0) + 2 * st, st * 0.5); b.restore();
        ink(b, 2);
        b.beginPath(); b.moveTo(x0, y + h * 0.4); b.quadraticCurveTo((x0 + x1) / 2, y + h * 0.44, x0 + sd * w * 0.06, y + h * 0.36); b.lineWidth = 3 * kk; b.strokeStyle = '#e2533f'; b.stroke();
      });
      rr(b, x - 22 * kk, y - 13 * kk, w + 44 * kk, 6 * kk, 3 * kk); b.fillStyle = '#a86b3c'; b.fill(); ink(b, 1.8);
    }
    // wall things between the stations (centre at 0,0, ~110 units)
    function drawPans(b) {
      rr(b, -54, -48, 108, 8, 3); b.fillStyle = '#8b90a7'; b.fill(); ink(b, 2);
      [-40, 40].forEach(function (x) { ell(b, x, -44, 4, 4, 0, '#c9ccd6', 1.6); });
      // a frying pan, a ladle, a wooden spoon, a small pot
      b.beginPath(); b.moveTo(-34, -40); b.lineTo(-34, -22); ink(b, 4); ell(b, -34, 0, 20, 20, 0, '#3b3f58', 2.4); ell(b, -34, 0, 14, 14, 0, '#4a4f66', 0);
      b.beginPath(); b.moveTo(-4, -40); b.lineTo(-4, 14); b.lineWidth = 6; b.strokeStyle = INK; b.stroke(); b.lineWidth = 3; b.strokeStyle = '#c9ccd6'; b.stroke(); ell(b, -4, 20, 9, 7, 0, '#c9ccd6', 2);
      b.beginPath(); b.moveTo(16, -40); b.lineTo(16, 10); b.lineWidth = 7; b.strokeStyle = INK; b.stroke(); b.lineWidth = 4; b.strokeStyle = '#d99a5a'; b.stroke(); ell(b, 16, 18, 6, 10, 0, '#d99a5a', 2);
      b.beginPath(); b.moveTo(38, -40); b.lineTo(38, -28); ink(b, 2); rr(b, 26, -28, 24, 22, 5); b.fillStyle = '#e2533f'; b.fill(); ink(b, 2);
    }
    function drawPicture(b) {
      rr(b, -50, -40, 100, 80, 6); b.fillStyle = '#c98b4f'; b.fill(); ink(b, 2.4);
      rr(b, -40, -30, 80, 60, 3); b.fillStyle = '#bfe3ff'; b.fill(); ink(b, 1.6);
      b.save(); rr(b, -40, -30, 80, 60, 3); b.clip();
      b.fillStyle = '#9edb78'; b.fillRect(-40, 8, 80, 30);
      var KW = KR(); if (KW) { b.save(); b.translate(-2, 26); b.scale(0.3, 0.3); KW.drawCow(b, { udder: 0.5 }); b.restore(); }
      b.restore();
      b.beginPath(); b.moveTo(-14, -40); b.lineTo(0, -54); b.lineTo(14, -40); ink(b, 1.6); ell(b, 0, -54, 2.4, 2.4, 0, '#e3a008', 1.2);
    }
    function drawPlates(b) {
      rr(b, -52, 18, 104, 9, 3); b.fillStyle = '#c98b4f'; b.fill(); ink(b, 2);
      [[-30, '#3f86d8'], [0, '#e2533f'], [30, '#5cbc4b']].forEach(function (q) { ell(b, q[0], -2, 16, 20, 0, '#fffaf0', 2.2); ell(b, q[0], -2, 10, 13, 0, null, 0); b.strokeStyle = q[1]; b.lineWidth = 2.4; b.stroke(); ell(b, q[0], -2, 3, 3, 0, q[1], 0); });
      b.beginPath(); b.moveTo(-52, 12); b.lineTo(52, 12); b.lineWidth = 2; b.strokeStyle = INK; b.stroke();
    }
    function drawShelfDeco(b, x, y, kk) {
      var s = kk * 0.85;
      b.save(); b.translate(x, y); b.scale(s, s);
      rr(b, -46, 0, 92, 8, 3); b.fillStyle = '#c98b4f'; b.fill(); ink(b, 2);
      [[-36, 8], [36, 8]].forEach(function (q) { b.beginPath(); b.moveTo(q[0], q[1]); b.lineTo(q[0] + (q[0] < 0 ? 8 : -8), 20); ink(b, 2.4); });
      // a jar of flour, a jar of honey, a plate
      rr(b, -38, -26, 22, 26, 5); b.fillStyle = '#fffdf6'; b.fill(); ink(b, 1.8); rr(b, -40, -32, 26, 7, 3); b.fillStyle = '#3f86d8'; b.fill(); ink(b, 1.6);
      var KW = KR(); b.save(); b.translate(-2, -14); b.scale(0.7, 0.7); if (KW) KW.drawHoney(b); b.restore();
      ell(b, 26, -16, 15, 16, 0, '#fff', 1.8); ell(b, 26, -16, 9, 10, 0, null, 0); b.strokeStyle = 'rgba(63,134,216,.6)'; b.lineWidth = 2; b.stroke();
      b.restore();
    }
    function drawHerbs(b, x, y, kk) {
      var s = kk * 0.9;
      b.save(); b.translate(x, y); b.scale(s, s);
      b.beginPath(); b.moveTo(-34, 0); b.lineTo(34, 0); ink(b, 2);
      [[-22, '#5cbc4b', 44], [0, '#9a72d8', 52], [22, '#3f9a3f', 40]].forEach(function (h) {
        b.beginPath(); b.moveTo(h[0], 0); b.lineTo(h[0], 12); ink(b, 1.6);
        for (var i = -2; i <= 2; i++) { b.beginPath(); b.moveTo(h[0], 12); b.quadraticCurveTo(h[0] + i * 5, 12 + h[2] * 0.5, h[0] + i * 7, 12 + h[2]); b.lineWidth = 3.4; b.strokeStyle = INK; b.stroke(); b.lineWidth = 1.8; b.strokeStyle = h[1]; b.stroke(); }
        rr(b, h[0] - 4, 10, 8, 6, 2); b.fillStyle = '#e2533f'; b.fill(); ink(b, 1.2);
      });
      b.restore();
    }
    function clockDraw(g) {
      var C = L.clock, d = new Date(), hA = ((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, mA = d.getMinutes() / 60 * Math.PI * 2;
      ell(g, C.x, C.y, C.r, C.r, 0, '#fffaf0', 2.4);
      ell(g, C.x, C.y, C.r * 0.82, C.r * 0.82, 0, null, 0); g.strokeStyle = 'rgba(29,47,111,.18)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = INK; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; g.beginPath(); g.arc(C.x + Math.sin(a) * C.r * 0.78, C.y - Math.cos(a) * C.r * 0.78, i % 3 ? 1 : 1.8, 0, 7); g.fill(); }
      g.beginPath(); g.moveTo(C.x, C.y); g.lineTo(C.x + Math.sin(hA) * C.r * 0.48, C.y - Math.cos(hA) * C.r * 0.48); ink(g, 3);
      g.beginPath(); g.moveTo(C.x, C.y); g.lineTo(C.x + Math.sin(mA) * C.r * 0.7, C.y - Math.cos(mA) * C.r * 0.7); ink(g, 2);
      ell(g, C.x, C.y, 2.4, 2.4, 0, '#e2533f', 0);
    }
    // the sleeping cat (Zwierzątko's own drawing) on the rug
    var catC = null;
    function drawCat(g, t) {
      var A = NG.petArt;
      if (catC === null) {
        catC = false;
        try {
          if (A && A.draw && A.spec && A.spec('kotr')) {
            var pet = { sp: 'kotr', stage: 2, wear: {}, name: 'Kot' }, Gm = A.geo(pet, 'sleep'), size = 120, s = Math.min(size * 0.94 / (Gm.x1 - Gm.x0), size * 0.9 / -Gm.top);
            catC = document.createElement('canvas'); catC.width = catC.height = size * 2;
            var h = catC.getContext('2d'); h.scale(2, 2); h.translate(size / 2 - (Gm.x0 + Gm.x1) / 2 * s, size - 1); h.scale(s, s);
            A.draw(h, pet, { eye: 'closed', mouth: 'smile', pose: 'sleep' });
          }
        } catch (e) { catC = false; }
      }
      if (!catC) return;
      var C = L.cat, sz = 92 * L.ts, br = env.reduced ? 1 : 1 + Math.sin(t * 1.6) * 0.02;
      g.save(); g.translate(C.x, C.y); g.scale(1, br); g.drawImage(catC, -sz / 2, -sz, sz, sz); g.restore();
      if (!env.reduced) { var u = (t * 0.35) % 1; g.save(); g.globalAlpha = 1 - u; g.fillStyle = INK; g.font = Math.round(Math.max(14, (16 + 10 * u) * L.ts)) + 'px ' + FONT; g.fillText('z', C.x + (22 + 14 * u) * L.ts, C.y - (40 + 30 * u) * L.ts); g.restore(); }
    }
    function catHit(x, y) { if (!catC) return false; var C = L.cat, sz = 92 * L.ts; return Math.abs(x - C.x) < Math.max(26, sz * 0.45) && y < C.y + 8 * L.ts && y > C.y - Math.max(44, sz * 0.5); }
    function badge(g, x, y, text, col, fill) {
      var kk = L.k;
      g.save(); g.font = Math.round(clamp(15 * kk, 14, 28)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      var w = g.measureText(text).width + 16 * Math.max(1, kk * 0.8), h = 24 * Math.max(1, kk * 0.8);
      rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = fill || '#fff'; g.fill(); ink(g, 2);
      g.fillStyle = col; g.fillText(text, x, y + 1); g.restore();
    }
    function sparkle(g, x, y, r, a) {
      g.save(); g.globalAlpha = a; g.fillStyle = '#ffd84a'; g.strokeStyle = INK; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); g.stroke();
      g.restore();
    }
    function slotView(m, wall) {
      return env.st.farm.kuchnia.slots[m].map(function (it) { var R = RB[it.k]; return { k: it.k, p: clamp((wall - it.t) / (R.h * HOUR), 0, 1), ready: isReady(it, wall), it: it }; });
    }
    function draw(t, now) {
      if (!L) layout();
      var g = env.g, st = env.st, ts = L.ts, kk = L.k, wall = Date.now(), pt = env.now();
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      var millBusy = st.farm.kuchnia.slots.mlyn.some(function (it) { return !isReady(it, wall); });
      if (!env.reduced) spin += dt * (millBusy ? 2.2 : 0.15);
      clockDraw(g);
      drawCat(g, t);
      var list = ORDER.slice().sort(function (a, b) { return L.at[a].y - L.at[b].y; });
      list.forEach(function (m) {
        var s = L.at[m], v = slotView(m, wall), pop = pops[m] ? clamp(1 - (pt - pops[m]) / 500, 0, 1) : 0, sc = ts * (1 + Math.sin(pop * Math.PI) * 0.08);
        g.save(); g.translate(s.x, s.y); g.scale(sc, sc);
        drawStation(g, m, st, { t: env.reduced ? 0.3 : t, items: v, cap: capOf(st, m), spin: spin });
        g.restore();
        var ready = v.filter(function (x) { return x.ready; }).length, busy = v.filter(function (x) { return !x.ready; });
        var by = s.y + 14 * ts + 8;
        if (ready) {
          var top = s.y - TALL[m] * ts;
          if (!env.reduced) for (var q = 0; q < 3; q++) { var a = t * 0.9 + q * 2.1; sparkle(g, s.x + Math.cos(a) * 70 * ts, top + 70 * ts + Math.sin(a * 1.3) * 40 * ts, (4 + 2 * Math.sin(t * 4 + q)) * Math.max(1, ts * 0.7), 0.5 + 0.5 * Math.sin(t * 3 + q * 2)); }
          badge(g, s.x, by, '✓ ' + ready, '#fff', '#2a8a56');
        } else if (busy.length) {
          var soon = busy.reduce(function (a2, x) { return Math.min(a2, x.it.d - wall); }, 1e15), p = busy.reduce(function (a2, x) { return Math.max(a2, x.p); }, 0);
          var pw = 84 * ts, px = s.x - pw / 2, ph = Math.max(6, 7 * ts), py = by + 14 * Math.max(1, kk * 0.8);
          badge(g, s.x, by, '⏱ ' + shortTime(soon), INK);
          rr(g, px, py, pw, ph, ph / 2); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
          rr(g, px, py, Math.max(ph, pw * p), ph, ph / 2); g.fillStyle = '#5cbc4b'; g.fill();
          rr(g, px, py, pw, ph, ph / 2); ink(g, 1.5);
        } else {
          // an empty station invites: a pulsing "+" bubble
          var pul = env.reduced ? 1 : 1 + Math.sin(t * 2.4 + s.x * 0.01) * 0.06, br = 15 * Math.max(1, kk * 0.8) * pul;
          g.beginPath(); g.arc(s.x, by, br, 0, 7); g.fillStyle = '#fff'; g.fill(); ink(g, 2.4);
          g.beginPath(); g.moveTo(s.x - br * 0.5, by); g.lineTo(s.x + br * 0.5, by); g.moveTo(s.x, by - br * 0.5); g.lineTo(s.x, by + br * 0.5); ink(g, 3);
        }
      });
    }
    function shortTime(ms) {
      var m = Math.max(1, Math.ceil(ms / 60000));
      if (m < 60) return m + ' min';
      var h = Math.floor(m / 60), r = m % 60;
      return h + ' godz.' + (h < 3 && r >= 10 ? ' ' + r + ' min' : '');
    }
    // ---------- input ----------
    function hit(x, y) {
      for (var i = 0; i < ORDER.length; i++) {
        var m = ORDER[i], bx = boxOf(m), s = L.at[m], by = s.y + 14 * L.ts + 8, br = Math.max(22, 18 * Math.max(1, L.k * 0.8));
        var pad = Math.max(0, (44 - (bx.x1 - bx.x0)) / 2);
        if (x >= bx.x0 - pad && x <= bx.x1 + pad && y >= bx.y0 && y <= bx.y1) return m;
        if (Math.abs(x - s.x) < Math.max(br, 50 * L.ts) && Math.abs(y - by) < br) return m;   // the badge / "+" under it
      }
      return '';
    }
    function tap(x, y) {
      if (!L) layout();
      var m = hit(x, y);
      if (m) { tapStation(m); return true; }
      if (catHit(x, y)) {
        env.sfx('pop');
        env.labels.push({ x: L.cat.x, y: L.cat.y - 70 * L.ts, text: 'Mrr… kotek śpi', life: 1.6 });
        for (var j = 0; j < 4; j++) env.particles.push({ x: L.cat.x, y: L.cat.y - 40 * L.ts, vx: (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 40, life: 0.8, c: '#e2533f', r: 3 });
        return true;
      }
      return false;
    }
    function tapStation(m) {
      var st = env.st, now = Date.now(), s = L.at[m];
      pops[m] = env.now();
      if (readyCount(st, now, m)) {
        var got = collect(st, m, now);
        env.save(); env.sfx('harvest');
        got.forEach(function (k, i) { env.later(function () { env.fly(productPic(k, 64), s.x, s.y - TALL[m] * L.ts * 0.5); }, i * 160); });
        for (var j = 0; j < 10; j++) env.particles.push({ x: s.x, y: s.y - TALL[m] * L.ts * 0.5, vx: (Math.random() - 0.5) * 200, vy: -110 - Math.random() * 100, life: 0.9, k: 'star', r: 5 });
        afterCollect(got);
        env.update();
        return;
      }
      env.sfx('tap');
      openStation(m);
    }
    function afterCollect(got) {
      var st = env.st, names = {}, first = '';
      got.forEach(function (k) { names[k] = (names[k] || 0) + 1; if (st.farm.kuchnia.book[k] === 1 && !first) first = k; });
      var parts = Object.keys(names).map(function (k) { return (names[k] > 1 ? names[k] + ' × ' : '') + RB[k].n; });
      env.toast(first && got.length === 1 ? 'Nowość: ' + RB[first].n + '! Jest w spiżarni.' : (first ? 'Nowość: ' + RB[first].n + '! ' : '') + 'Do spiżarni: ' + parts.join(', ') + '.');
      var bq = got.filter(function (k) { return BQ[k]; }).length;
      env.stat('cooked', got.length - bq);
      if (bq) { env.stat('bouquets', bq); env.stat('bkinds', bkKinds(st), 'max'); env.sticker('bukiet'); }
      if (got.some(function (k) { return k === 'ciastko' || k === 'babeczka' || k === 'placek' || CB[k]; })) env.sticker('ciastko');
    }

    // ---------- the station's card: what is inside, the recipes as pictures ----------
    function openStation(m) {
      var M = MB[m], sh = env.sheet(M.n, 'kuchnia');
      sheetM = m;
      function render() {
        if (!sh.wrap.isConnected) return;
        var st = env.st, body = sh.body, now = Date.now(), cap = capOf(st, m);
        var bal = sh.hd.querySelector('.bal b'); if (bal) bal.textContent = env.balance();
        body.innerHTML = '';
        // the places
        var row = env.add(body, 'div', 'og-slots');
        for (var i = 0; i < cap; i++) {
          var it = st.farm.kuchnia.slots[m][i], box = env.add(row, 'div', 'og-slot' + (it ? isReady(it, now) ? ' done' : ' busy' : ''));
          if (!it) { env.add(box, 'span', 'pl', '+'); env.add(box, 'span', '', 'wolne'); continue; }
          box.innerHTML = '<img alt="" src="' + productPic(it.k, 96) + '">';
          if (isReady(it, now)) {
            var bt = env.add(box, 'button', 'og-buy free', 'Weź ✓'); bt.type = 'button';
            bt.onclick = function () { env.closeSheet(); tapStation(m); };
          } else {
            var pb = env.add(box, 'div', 'pb'); var bar = env.add(pb, 'i'); bar.style.width = Math.round(clamp((now - it.t) / (it.d - it.t), 0, 1) * 100) + '%';
            env.add(box, 'span', '', '⏱ ' + shortTime(it.d - now));
          }
        }
        var full = st.farm.kuchnia.slots[m].length >= cap;
        if (full) env.add(body, 'p', 'og-muted', st.farm.kuchnia.slots[m].some(function (x) { return isReady(x, now); }) ? 'Zabierz gotowe, a zrobisz następne.' : 'Wszystkie miejsca zajęte. Poczekaj chwilę.');
        // the recipes
        RECIPES.filter(function (R) { return R.m === m; }).forEach(function (R) { body.appendChild(card(R, full)); });
        // a bigger station: bought once
        var lv = st.farm.kuchnia.up[m] | 0;
        if (M.price && lv < M.price.length) {
          var r = env.add(body, 'div', 'og-row og-up');
          r.innerHTML = '<img alt="" src="' + machPic(m, 112) + '"><div class="tx"><b></b><small></small></div>';
          r.querySelector('b').textContent = M.more;
          r.querySelector('small').textContent = 'Miejsca: ' + M.cap[lv] + ' → ' + M.cap[lv + 1] + '. Zostaje na zawsze.';
          var b = env.add(r, 'button', 'og-buy', M.price[lv] + ' ★'); b.type = 'button'; b.disabled = env.balance() < M.price[lv];
          b.onclick = function () {
            if ((st.farm.kuchnia.up[m] | 0) !== lv) return;
            if (!env.spend(M.price[lv], M.more)) { env.toast('Za mało gwiazdek.'); env.sfx('error'); render(); return; }
            st.farm.kuchnia.up[m] = lv + 1; env.save(); env.sfx('buy'); env.stat('upgrades', 1);
            env.toast(M.more + '! Miejsca: ' + capOf(st, m) + '.'); render();
          };
        }
        if (m === 'wazon') env.add(body, 'p', 'og-muted', 'Kwiaty z krzyżówek pasują zamiast zwykłych. Sąsiedzi bardzo lubią bukiety: ♥♥.');
      }
      function card(R, full) {
        var st = env.st, ok = !canCook(st, R.k);
        var cd = document.createElement('div'); cd.className = 'og-row og-rcp' + (ok ? ' ok' : '');
        var ins = env.add(cd, 'div', 'ins');
        R.in.forEach(function (ing, i) {
          if (i) env.add(ins, 'span', 'op', '+');
          var n = ing[1], h = have(st, R, i), it = env.add(ins, 'span', 'it' + (h >= n ? ' ok' : ' no'));
          var ks = Array.isArray(ing[0]) ? ing[0] : [ing[0]];
          var shown = R.k === 'bk_cud' ? [] : ks.slice(0, 3);
          var pics = env.add(it, 'span', 'pics');
          if (R.k === 'bk_cud') pics.innerHTML = '<img alt="" src="' + hybPic(64) + '">';
          if (shown.length > 1) pics.classList.add('alt');
          shown.forEach(function (k, j) { if (j) env.add(pics, 'span', 'or', '/'); var im = document.createElement('img'); im.alt = ''; im.src = k === 'ziarno' ? grainPic(64) : isFlower(k) ? flowerPic(k, 64) : env.pic(k, 64); pics.appendChild(im); });
          env.add(it, 'span', 'n', Math.min(h, n) + '/' + n + (h >= n ? ' ✓' : ''));
        });
        var res = env.add(cd, 'div', 'res');
        env.add(res, 'span', 'op eq', '→');
        var out = env.add(res, 'span', 'out'); out.innerHTML = '<img alt="" src="' + productPic(R.k, 112) + '">';
        if (BQ[R.k] && !(st.farm.kuchnia.book[R.k] > 0)) out.classList.add('new');
        var act = env.add(cd, 'div', 'act');
        env.add(act, 'span', 'tm', '⏱ ' + recipeTime(R.h));
        var b = env.add(act, 'button', 'og-buy free', MB[R.m].verb); b.type = 'button'; b.disabled = !ok;
        b.title = R.n; b.setAttribute('aria-label', MB[R.m].verb + ': ' + R.n);
        b.onclick = function () { start(R, render); };
        void full;
        return cd;
      }
      sh.render = render;
      render();
    }
    function recipeTime(h) { return h < 1 ? Math.round(h * 60) + ' min' : h + ' godz.'; }
    function start(R, render) {
      var st = env.st, res = cook(st, R.k, Date.now(), env.worth);
      if (res.err) { env.toast(res.err === 'full' ? 'Nie ma wolnego miejsca.' : 'Brakuje składników.'); env.sfx('error'); render(); return; }
      env.save(); pops[R.m] = env.now();
      env.sfx(R.m === 'mlyn' ? 'grind' : R.m === 'piec' ? 'sizzle' : R.m === 'ser' ? 'pour' : 'place');
      var s = L && L.at[R.m];
      if (s) for (var j = 0; j < 8; j++) env.particles.push({ x: s.x, y: s.y - TALL[R.m] * L.ts * 0.5, vx: (Math.random() - 0.5) * 120, vy: -70 - Math.random() * 60, life: 0.7, c: R.m === 'mlyn' ? '#fffdf6' : R.m === 'wazon' ? '#f47fb0' : '#ffd84a', r: 3 });
      env.toast(R.n.charAt(0).toUpperCase() + R.n.slice(1) + ': gotowe za ' + recipeTime(R.h).replace(/\.$/, '') + '.');
      env.update();
      render();
    }
    // a "?" flower for the surprise bouquet's ingredient
    function hybPic(size) {
      return pic('k-hyb', size, function (g, s) {
        g.translate(s / 2, s / 2); g.scale(s / 40, s / 40);
        for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; ell(g, Math.cos(a) * 9, Math.sin(a) * 9, 6.5, 6.5, 0, ['#f7c51e', '#9a72d8', '#f08a24', '#5b8fe0', '#f7a8c8', '#e2402f'][i], 1.6); }
        ell(g, 0, 0, 7, 7, 0, '#fff', 1.6);
        g.fillStyle = INK; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 0.5);
      });
    }

    // ---------- the kitchen pack (like the bridge) ----------
    function openPack() {
      var sh = env.sheet('Kuchnia', 'pack');
      function render() {
        if (!sh.wrap.isConnected) return;
        var st = env.st, K = st.farm.kuchnia, body = sh.body, bal = env.balance();
        var bb = sh.hd.querySelector('.bal b'); if (bb) bb.textContent = bal;
        body.innerHTML = '';
        if (K.done) {
          env.add(body, 'p', 'og-muted', 'Kuchnia jest gotowa! Młynek, piekarnik, półka na sery i wazon czekają.');
          var go = env.add(body, 'button', 'og-buy', '‹ Do kuchni'); go.type = 'button'; go.onclick = function () { env.closeSheet(); env.goZone('kuchnia'); };
          return;
        }
        var hero = env.add(body, 'div', 'og-kpack');
        hero.innerHTML = '<img alt="" src="' + kitchenPic(160) + '">';
        env.add(hero, 'p', '', 'Otwórz kuchnię: zmielisz mąkę, upieczesz ciasteczka, zrobisz ser i bukiety. Potrzeba:');
        [['jajko', 'Jajka', 'znoszą je kury'], ['mleko', 'Mleko', 'daje je krowa'], ['ziarno', 'Ziarno', 'z pszenicy, w worku']].forEach(function (x) {
          var k = x[0], d = K.most[k] | 0, need = PACK[k], h = count(st, k), r = env.add(body, 'div', 'og-row' + (d >= need ? ' og-up top' : ''));
          r.innerHTML = '<img alt="" src="' + (k === 'ziarno' ? grainPic(112) : env.pic(k, 112)) + '"><div class="tx"><b></b><small></small></div>';
          r.querySelector('b').textContent = x[1] + ': ' + d + '/' + need;
          r.querySelector('small').textContent = d >= need ? 'Gotowe!' : (k === 'ziarno' ? 'W worku: ' : 'W spiżarni: ') + h + ' · ' + x[2];
          if (d >= need) { env.add(r, 'span', 'og-lockt', '✓'); return; }
          var b = env.add(r, 'button', 'og-buy free', 'Daj'); b.type = 'button'; b.disabled = !h;
          b.onclick = function () { var n = packGive(st, k); if (!n) return; env.save(); env.sfx('place'); env.toast('Do kuchni: ' + n + ' × ' + x[1].toLowerCase() + '!'); env.update(); render(); };
        });
        var ready = packItemsDone(st), r3 = env.add(body, 'div', 'og-row' + (ready ? '' : ' lock'));
        r3.innerHTML = '<img alt="" src="' + machPic('mlyn', 112) + '"><div class="tx"><b>Młynek, piekarnik i wazon</b><small></small></div>';
        r3.querySelector('small').textContent = ready ? 'Wszystko gotowe. Otwieramy!' : 'Najpierw jajka, mleko i ziarno.';
        var bb2 = env.add(r3, 'button', 'og-buy', 'Otwórz ' + PACK.stars + ' ★'); bb2.type = 'button'; bb2.disabled = !ready || bal < PACK.stars;
        bb2.onclick = function () {
          if (!packItemsDone(st) || K.done) return;
          if (!env.spend(PACK.stars, 'kuchnia')) { env.toast('Za mało gwiazdek.'); env.sfx('error'); render(); return; }
          packBuild(st); env.save();
          env.sfx('star'); env.stat('upgrades', 1); env.sticker('kuchnia');
          env.closeSheet(); env.layout(); env.update();
          env.toast('Kuchnia gotowa!');
          env.later(function () { env.goZone('kuchnia'); env.toast('Witaj w kuchni! Dotknij młynka i zmiel mąkę.'); }, 1600);
        };
        env.add(body, 'p', 'og-muted', 'Kuchnia zostaje na zawsze. Gwiazdki zdobędziesz w Matmie, Angielskim i Polskim.');
      }
      sh.render = render;
      render();
    }
    // one short hint for the banner
    function tip() {
      var st = env.st, now = Date.now(), S = st.farm.kuchnia.slots;
      if (readyCount(st, now)) return 'Gotowe! Dotknij i zabierz do spiżarni.';
      if (!S.mlyn.length && !count(st, 'maka') && count(st, 'ziarno') >= 3) return 'Dotknij młynka i zmiel mąkę!';
      if (!S.mlyn.length && !count(st, 'maka')) return 'Na mąkę potrzeba ziarna z pszenicy.';
      if (!S.piec.length && !canCook(st, 'ciastko')) return 'Dotknij piekarnika i upiecz ciasteczka!';
      return '';
    }
    function reset() { last = 0; pops = {}; }
    function spots() {
      if (!L) layout();
      var out = { k: L.k, ts: L.ts, rows: L.rows, floorY: L.floorY, rug: L.rug, clock: L.clock, st: {} };
      ORDER.forEach(function (m) { var b = boxOf(m), s = L.at[m]; out.st[m] = { x: s.x, y: s.y, top: s.y - TALL[m] * L.ts, box: b, badgeY: s.y + 14 * L.ts + 8 }; });
      return out;
    }
    void sheetM;
    return { layout: layout, bg: bg, draw: draw, tap: tap, reset: reset, spots: spots, tip: tip, openPack: openPack, openStation: openStation, noFence: true, indoor: true };
  }

  // the station sheets' recipe cards (added to the game's own styles)
  var CSS = [
    '.og-row.og-rcp{flex-wrap:wrap;gap:4px 6px;padding:8px 10px;border-radius:16px;align-items:center}',
    '.og-row.og-rcp.ok{border-color:#8fd06b;background:#f3fbec}',
    '.og-rcp .ins{display:flex;align-items:center;gap:2px 4px;flex-wrap:wrap;flex:0 1 auto;min-width:0}',
    '.og-rcp .res{display:flex;align-items:center;gap:2px;flex:none}',
    '.og-row.og-rcp .it .alt img{width:38px;height:38px}',
    '.og-rcp .it{display:flex;flex-direction:column;align-items:center;font-size:1.05rem;line-height:1.05;min-width:44px}',
    '.og-rcp .it .pics{display:flex;align-items:center}',
    '.og-row.og-rcp .it img{width:46px;height:46px}',
    '.og-rcp .it.ok{color:#2a8a56}.og-rcp .it.no{color:#cf412d}',
    '.og-rcp .or{color:#5a6690;font-size:1.1rem;margin:0 -2px}',
    '.og-rcp .op{font-size:1.5rem;color:#5a6690;line-height:1}',
    '.og-rcp .op.eq{color:#7a4fc4;font-size:1.8rem;margin:0 2px}',
    '.og-row.og-rcp .out img{width:76px;height:76px}',
    '.og-rcp .out.new img{filter:drop-shadow(0 0 4px #ffd84a)}',
    '.og-rcp .act{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1 0 100%}',
    '.og-rcp .tm{font-size:1.05rem;color:#5a6690;white-space:nowrap}',
    '.og-slots{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 6px}',
    '.og-slot{width:108px;min-height:124px;border:2px dashed #b8c3dc;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:4px;font-size:1rem;color:#5a6690;background:#fff}',
    '.og-slot .pl{font-size:2rem;line-height:1;color:#b8c3dc}',
    '.og-slot.busy{border-style:solid;border-color:#d4def0}',
    '.og-slot.done{border-style:solid;border-color:#8fd06b;background:#f3fbec;color:#2a8a56}',
    '.og-slot img{width:60px;height:60px}',
    '.og-slot .og-buy{min-width:0;min-height:44px;font-size:1.1rem;padding:0 10px}',
    '.og-slot .pb{width:84px;height:10px;border:2px solid #2a8a56;border-radius:8px;overflow:hidden;background:#eaf7e2}',
    '.og-slot .pb i{display:block;height:100%;background:#5cbc4b}',
    '.og-kpack{display:flex;align-items:center;gap:10px;margin:2px 4px 4px}',
    '.og-kpack img{width:96px;height:96px;flex:none}',
    '.og-kpack p{margin:0;font-size:1.1rem;color:#1d2f6f;line-height:1.2}'
  ].join('');

  NG.farma = NG.farma || {};
  NG.farma.kuchnia = {
    PACK: PACK, MACH: MACH, MB: MB, RECIPES: RECIPES, RB: RB, PRODUCTS: PRODUCTS, BOUQUETS: BOUQUETS, BQ: BQ, FLOWERS: FLOWERS, CAKES: CAKES, CB: CB,
    HYBRIDS: HYBRIDS, HB: HB, HYB_P: HYB_P, FORMS: FORMS, CSS: CSS,
    kuchniaInit: kuchniaInit, packNeed: packNeed, packItemsDone: packItemsDone, packGive: packGive, packBuild: packBuild,
    capOf: capOf, canCook: canCook, cook: cook, collect: collect, readyCount: readyCount, isReady: isReady, kitchenClamp: kitchenClamp,
    count: count, alts: alts, hybOf: hybOf, hybRoll: hybRoll, requestFor: requestFor, bkKinds: bkKinds, baseOf: baseOf, isFlower: isFlower,
    drawProduct: drawProduct, drawBouquet: drawBouquet, productPic: productPic, grainPic: grainPic, machPic: machPic, kitchenPic: kitchenPic,
    scene: scene
  };
})();
