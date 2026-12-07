/*
 * Zwierzątko: up to four pets in a little house (hedgehog, red fox, fennec, squirrel, badger, hamster,
 * guinea pig). Each pet has its own four needs (brzuszek, humor, czystość, sen) that drop slowly in real
 * time, from timestamps, also while the app is closed. Nothing bad ever happens: at worst a pet looks a bit
 * sad and says it missed you.
 * Pets level up from care: care actions give growth points (capped per day) and every pet has its own level.
 * At level 10 a Maluch and at level 20 a Młode can grow: a big "Urośnij!" button appears and the child taps it.
 * Pets grow from care (Maluch -> Młode -> Dorosłe): care actions give growth points, capped per day, so
 * growing takes days and never goes back. Pets that are not at home live on "Leśna Polana" (a happy
 * meadow; they don't grow there) and can come back to a free home slot any time for free.
 * Home upgrades (Rodzina -> Ulepszenia domku: basket, bed, bubble bath, toy box), each can be switched off.
 * Feed (food 10-25 ★ for 30-60, a free apple basket every day, produce from the Ogródek pantry for free and +50%), bath (3 steps: sponge off the mud, shower off the foam, towel dry), sleep, stroke (zones; a good
 * petting session makes the pet roll over and show its belly), tickle (quick taps), dress up with the
 * items the child owns in Jeżyk w biegu (read-only), and seven mini-games for 30 ★ that fill "humor".
 * Now and then (every 25-60 s, when nothing else happens) two awake pets at home play on their own: toss a ball,
 * chase each other or hop together. Purely cosmetic (no needs, points or saves); any tap or action ends it.
 * Urządzanie (the "Urządź" button in the room's corner): buy furniture, decorations and pet things (legowisko,
 * drapak, domek, miseczki, poduszka, toys, the kids' toys from the old Pokoik) plus wallpapers and floors (per room)
 * with stars, drag them around the house, flip, bring forward / send back, put away into the box (Pudło), take a photo.
 * Most art comes from games/pokoik-art.js (NG.roomArt); purchases are Zwierzątko's own (save.deco). The old window,
 * heart picture, plant and rug are the built-in starting set and stay on their old spots until moved. Standing things
 * are sorted with the pets by depth; in the house only toys, plushies and the toy piano answer a tap, everything is
 * touchable in the decorating mode. Pets use things a little: they sleep in a pet bed, cats scratch the post, others
 * visit toys, the tent, the rocking horse... Toys (TOY_K) are picked up, tossed, chased and left somewhere new.
 * The house (WORLD = 4): Salon | the pets' room | Łazienka | Sypialnia. The Sypialnia is the old Pokoik game: its save
 * (naukagry.pokoik) is imported once into save.deco (importPokoik, save.deco.pk). Nothing in the house is fixed:
 * the bathroom's tub, sink, mat, mirror, towel and shower (DECO_BATH, save.deco.bath, 2.40) and the salon's sofa,
 * floor lamp, picture, shelf and rug (DECO_SALON, save.deco.salon, 2.44) are movable things; the bath follows the
 * tub and a tap on a sofa sends the pet onto it, wherever they stand.
 * All together (2.44): a group dinner (the Jedzenie sheet's "Wszyscy" switch), a group bath (the Kąpiel button asks
 * when two or more pets are awake; it takes everyone awake, clean ones too) and group games (Pociąg zwierzaków,
 * Chowany w domku, Zdjęcie rodzinne); every pet gets the same care as alone (the same love and growth caps), food
 * costs the same per pet, only the shared steps are done once.
 * Love (serduszka, 0-5 per pet, LOVE_*): from attentive daily care and learning; each heart unlocks something new.
 * Farma 6 (2.58): a vase with a bouquet from the farm pantry (deco 'wazon', save.deco.vase, NG.farmVase), and a
 * restaurant dish with the farm's produce fills a little more (NG.petArt.feed(id, stars, farm)).
 * Logical coordinates: 1 unit = S css px, a portrait phone is ~400 units wide.
 */
(function () {
  'use strict';
  if (!window.NG) return;

  var INK = '#1d2f6f', GOLD = '#e3a008', PURPLE = '#7a4fc4', MUTED = '#5a6690';
  var FONT = '"Patrick Hand", "Comic Sans MS", cursive';
  var GAME_PRICE = 30, BASKET = 3, MIN_NEED = 5, ROUNDS = 5;
  var ADOPT_PRICE = 50, SLOT_PRICE = [0, 100, 150, 200], MAX_PETS = 30;
  // all together (the awake pets at home, at most GRP_MAX): a group dinner, a group bath and a group game.
  // FULL: a need this high is full (that pet is left out). Dinner: the pets walk to their bowls (at most MEAL_GATHER s),
  // the food lands MEAL_STAGGER s apart, then they say thanks one after another (MEAL_THANKS s each).
  // Group bath: less mud, foam and drops per pet than alone (GRP_MUD = base + dirt * k), one shower and one towel for
  // everyone, then they shake one after another. A group game costs GROUP_PRICE + GROUP_PRICE_ADD for each further pet
  // and gives every pet GRP_FUN[0] + GRP_FUN[1] * result of "humor" (a single game: 25 + 45 * result).
  var FULL = 95, GRP_MAX = 4, MEAL_GATHER = 3.5, MEAL_STAGGER = 0.25, MEAL_THANKS = 1.1;
  var GRP_MUD = [2, 3], GRP_FOAM = 4, GRP_WET = 3, GRP_SHAKE_GAP = 0.25;
  var GROUP_PRICE = 30, GROUP_PRICE_ADD = 10, GRP_FUN = [20, 40], POCIAG_TIME = 40, POCIAG_LEAD = 10;
  // Chowany w domku: CHOWANY_TIME s of seeking (the counting between rounds is not counted), a giggle as a hint every
  // CHOWANY_HINT s (easy, hard); Zdjęcie rodzinne: ZDJECIE_TIME s, a pet looks at the camera for PHOTO_READY s after a tap
  var CHOWANY_TIME = 40, CHOWANY_HINT = [3.5, 6], ZDJECIE_TIME = 40, PHOTO_READY = [[5, 7], [2.6, 4]];
  var NEEDS = ['food', 'fun', 'clean', 'sleep'];
  var RATES = { food: 2, fun: 2.5, clean: 1.5, sleep: 2 };   // points lost per hour (100 = full)
  var SLEEP_GAIN_H = 60, SLEEP_GAIN_S = 4;                  // asleep: per hour while away, per second on screen
  var PET_FUN_CAP = 70;                                    // petting alone fills "humor" up to here
  // growth: points per care action, a cap per kind of care per day, and a cap per pet per day
  var GP = { feed: 1, bath: 2, sleep: 1, pet: 1, game: 2 };
  var GP_SRC_CAP = { feed: 2, bath: 2, sleep: 1, pet: 1, game: 2 };
  var GP_DAY = 6, GROW_AT = [0, 15, 50];                   // Młode after ~3 days of care, Dorosłe after ~9
  // levels: growth points needed for each level (1..20); after 20 every level needs 4 more (about 2/3 of a day of care)
  var LVL_GP = [0, 0, 1, 2, 4, 5, 7, 9, 11, 13, 15, 18, 21, 25, 28, 32, 35, 39, 42, 46, 50];
  var GROW_LVL = [10, 20];                                 // the level at which a Maluch / a Młode may grow
  // love (serduszka, 0..5 per pet): from attentive care, capped per kind and per day, never drops.
  // LOVE_AT: love points for each heart; with LOVE_DAY a day the last heart takes about four weeks of visits.
  var LOVE_AT = [0, 5, 15, 30, 50, 80], LOVE_DAY = 5;
  var WORLD = 4;                                         // the house in screens: salon, the pets' room, bathroom, bedroom (one room on the screen)
  var LOVE_SRC_CAP = { hello: 2, need: 2, fav: 1, spot: 1, belly: 1, learn: 1, resto: 1 };
  var LOVE_SAY = ['Dopiero się poznajemy.', 'Lubię Cię!', 'Bardzo Cię lubię!', 'Jesteśmy przyjaciółmi!', 'Jesteśmy najlepszymi przyjaciółmi!', 'Kocham Cię najbardziej na świecie!'];
  var SPOTS = ['head', 'cheek', 'back', 'tail'];             // the secret favourite place for petting (zoneAt)
  var SPOT_NAME = { head: 'po główce', cheek: 'po policzku', back: 'po grzbiecie', tail: 'po ogonku' };
  var TRICKS = [
    { k: 'hop', n: 'Skok', icon: 'hop', dur: 0.7, say: 'Hop!', sfx: 'jump' },
    { k: 'spin', n: 'Obrót', icon: 'spin', dur: 0.75, say: 'Wiii!', sfx: 'rotate' },
    { k: 'wave', n: 'Łapka', icon: 'wave', dur: 1.1, say: 'Proszę, łapka!', sfx: 'pop' },
    { k: 'roll', n: 'Turlanie', icon: 'roll', dur: 0.9, say: 'Ta-dam!', sfx: 'whoosh' }
  ];
  var TRICK_BY = {}; TRICKS.forEach(function (t) { TRICK_BY[t.k] = t; });
  // presents a pet with 4 hearts brings now and then (a collection, never stars)
  var GIFTS = [
    { k: 'zoladz', n: 'żołądź' }, { k: 'szyszka', n: 'szyszka' }, { k: 'lisc', n: 'listek' }, { k: 'piorko', n: 'piórko' },
    { k: 'kamyk', n: 'kamyk z serduszkiem' }, { k: 'kwiatek', n: 'kwiatek' }, { k: 'muszelka', n: 'muszelka' }, { k: 'grzybek', n: 'grzybek' }
  ];
  var GIFT_BY = {}; GIFTS.forEach(function (x) { GIFT_BY[x.k] = x; });
  function heartsOf(love) { var h = 0; while (h < 5 && love >= LOVE_AT[h + 1]) h++; return h; }
  function loveFrac(love) { var h = heartsOf(love); return h >= 5 ? 1 : clamp((love - LOVE_AT[h]) / (LOVE_AT[h + 1] - LOVE_AT[h]), 0, 1); }

  var STAGES = [
    { n: 'Maluch', kb: 0.58, kh: 0.8, kl: 0.55, ke: 1.45 },
    { n: 'Młode', kb: 0.78, kh: 0.9, kl: 0.8, ke: 1.2 },
    { n: 'Dorosłe', kb: 1, kh: 1, kl: 1, ke: 1 }
  ];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function dstr(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return dstr(new Date()); }
  function dayAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return dstr(d); }
  function pl(n, one, few, many) {
    if (n === 1) return one;
    var d = n % 10, h = n % 100;
    return (d >= 2 && d <= 4 && (h < 12 || h > 14)) ? few : many;
  }
  // Polish past tense needs a gender; pet names ending in -a are taken as feminine (Ruda, Kita, Pepa)
  function fem(name) { return /a$/i.test(String(name || '').trim()); }
  function vb(name, m, f) { return fem(name) ? f : m; }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function outline(g, w) { g.lineWidth = w || 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function star(g, x, y, r, col) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r2 = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
    }
    g.closePath(); g.fillStyle = col; g.fill(); outline(g, Math.max(1, r * 0.25));
  }
  function heart(g, x, y, r, col) {
    g.beginPath(); g.moveTo(x, y + r * 0.9);
    g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.5);
    g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    g.closePath(); g.fillStyle = col || '#ff7eb6'; g.fill(); outline(g, Math.max(1, r * 0.22));
  }
  var shades = {};
  function shade(hex, f) {
    var k = hex + f; if (shades[k]) return shades[k];
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)); }
    return (shades[k] = 'rgb(' + c(r) + ',' + c(gg) + ',' + c(b) + ')');
  }

  // ---------- food and little things (centre 0,0, size r) ----------
  function drawApple(g, x, y, r, col) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = col || '#e2533f'; g.fill(); outline(g, Math.max(1, r * 0.22));
    g.beginPath(); g.arc(x - r * 0.35, y - r * 0.3, r * 0.28, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
    g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.9, y - r * 1.7, x + r * 1.2, y - r * 1.05);
    g.quadraticCurveTo(x + r * 0.5, y - r * 0.9, x, y - r); g.fillStyle = '#3fae5f'; g.fill(); outline(g, Math.max(0.8, r * 0.12));
  }
  var THING = {
    jablko: function (g, r) { drawApple(g, 0, 0, r); },
    gruszka: function (g, r) {
      g.beginPath(); g.moveTo(0, -r * 1.15);
      g.bezierCurveTo(r * 0.55, -r * 1.15, r * 0.35, -r * 0.35, r * 0.9, r * 0.25);
      g.bezierCurveTo(r * 1.2, r * 1.0, -r * 1.2, r * 1.0, -r * 0.9, r * 0.25);
      g.bezierCurveTo(-r * 0.35, -r * 0.35, -r * 0.55, -r * 1.15, 0, -r * 1.15);
      g.fillStyle = '#b5d84a'; g.fill(); outline(g, Math.max(1, r * 0.2));
      g.beginPath(); g.arc(-r * 0.3, r * 0.2, r * 0.22, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      g.beginPath(); g.moveTo(0, -r * 1.1); g.lineTo(r * 0.15, -r * 1.5); outline(g, Math.max(1, r * 0.18));
    },
    jagody: function (g, r) {
      [[-0.45, 0.25], [0.45, 0.25], [0, -0.38]].forEach(function (p) {
        g.beginPath(); g.arc(p[0] * r, p[1] * r, r * 0.52, 0, Math.PI * 2); g.fillStyle = '#4a64c8'; g.fill(); outline(g, Math.max(1, r * 0.16));
        g.beginPath(); g.arc(p[0] * r - r * 0.16, p[1] * r - r * 0.16, r * 0.13, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
      });
      g.beginPath(); g.ellipse(r * 0.5, -r * 0.85, r * 0.45, r * 0.2, -0.5, 0, Math.PI * 2); g.fillStyle = '#3fae5f'; g.fill(); outline(g, Math.max(0.8, r * 0.12));
    },
    // an edible borowik (boletus): a thick cream stem, a round brown cap (no red toadstool: kids know that one is poisonous)
    grzybek: function (g, r) {
      var k = r / 13, lw = Math.max(1, 1.8 * k);
      g.beginPath(); g.moveTo(-5 * k, -3 * k); g.quadraticCurveTo(-9 * k, 6 * k, -7 * k, 11 * k); g.quadraticCurveTo(0, 14 * k, 7 * k, 11 * k);
      g.quadraticCurveTo(9 * k, 6 * k, 5 * k, -3 * k); g.closePath(); g.fillStyle = '#f6e6c4'; g.fill(); outline(g, lw);
      g.beginPath(); g.moveTo(-3 * k, 3 * k); g.quadraticCurveTo(-4.5 * k, 7 * k, -3.5 * k, 10 * k); g.strokeStyle = 'rgba(180,140,90,.5)'; g.lineWidth = 1.4 * k; g.stroke();
      g.beginPath(); g.moveTo(-14 * k, -1 * k); g.bezierCurveTo(-15 * k, -15 * k, 15 * k, -15 * k, 14 * k, -1 * k);
      g.quadraticCurveTo(0, 2.5 * k, -14 * k, -1 * k); g.closePath(); g.fillStyle = '#9a5a2c'; g.fill(); outline(g, lw);
      g.beginPath(); g.moveTo(-12 * k, -1 * k); g.quadraticCurveTo(0, 1.8 * k, 12 * k, -1 * k); g.strokeStyle = '#e8cf7a'; g.lineWidth = 1.6 * k; g.stroke();
      g.beginPath(); g.ellipse(-5 * k, -9 * k, 3.6 * k, 1.8 * k, -0.4, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
    },
    ciastko: function (g, r) {
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = '#d99a52'; g.fill(); outline(g, Math.max(1, r * 0.18));
      g.beginPath(); g.arc(0, 0, r * 0.8, 0, Math.PI * 2); g.strokeStyle = 'rgba(160,100,40,.45)'; g.lineWidth = r * 0.08; g.stroke();
      g.fillStyle = '#5a3a22';
      [[-0.4, -0.3], [0.35, -0.4], [0.1, 0.15], [-0.35, 0.4], [0.5, 0.35]].forEach(function (p) { g.beginPath(); g.arc(p[0] * r, p[1] * r, r * 0.13, 0, Math.PI * 2); g.fill(); });
    },
    babeczka: function (g, r) {
      g.beginPath(); g.moveTo(-r * 0.85, -r * 0.05); g.lineTo(r * 0.85, -r * 0.05); g.lineTo(r * 0.6, r); g.lineTo(-r * 0.6, r); g.closePath();
      g.fillStyle = '#7fc4f0'; g.fill(); outline(g, Math.max(1, r * 0.15));
      g.beginPath(); for (var i = -2; i <= 2; i++) { g.moveTo(i * r * 0.3, 0); g.lineTo(i * r * 0.22, r * 0.95); }
      g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = Math.max(0.8, r * 0.08); g.stroke();
      g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(-r * 1.05, -r * 0.6, -r * 0.4, -r * 0.65); g.quadraticCurveTo(-r * 0.3, -r * 1.2, r * 0.2, -r * 1.0);
      g.quadraticCurveTo(r * 0.9, -r * 0.95, r * 0.75, -r * 0.45); g.quadraticCurveTo(r * 1.1, -r * 0.2, r, 0); g.closePath();
      g.fillStyle = '#ffb3d1'; g.fill(); outline(g, Math.max(1, r * 0.15));
      g.beginPath(); g.arc(r * 0.05, -r * 1.12, r * 0.24, 0, Math.PI * 2); g.fillStyle = '#e2533f'; g.fill(); outline(g, Math.max(0.8, r * 0.1));
      g.fillStyle = '#fff'; [[-0.5, -0.3], [0.3, -0.55], [0.55, -0.2]].forEach(function (p) { g.fillRect(p[0] * r, p[1] * r, r * 0.14, r * 0.07); });
    },
    koszyk: function (g, r) {
      drawApple(g, -r * 0.42, -r * 0.45, r * 0.38); drawApple(g, r * 0.4, -r * 0.5, r * 0.38); drawApple(g, 0, -r * 0.62, r * 0.38);
      g.beginPath(); g.moveTo(-r, -r * 0.3); g.lineTo(r, -r * 0.3); g.lineTo(r * 0.75, r * 0.7); g.lineTo(-r * 0.75, r * 0.7); g.closePath();
      g.fillStyle = '#c98f5a'; g.fill(); outline(g, Math.max(1, r * 0.12));
      g.beginPath(); for (var y = 0; y < 3; y++) { g.moveTo(-r * 0.92 + y * 0.08 * r, -r * 0.02 + y * r * 0.27); g.lineTo(r * 0.92 - y * 0.08 * r, -r * 0.02 + y * r * 0.27); }
      g.strokeStyle = '#8a5a33'; g.lineWidth = Math.max(0.8, r * 0.07); g.stroke();
      g.beginPath(); g.ellipse(0, -r * 0.3, r * 0.75, r * 0.8, 0, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = INK; g.lineWidth = Math.max(1, r * 0.1); g.stroke();
    },
    biedronka: function (g, r) {
      g.beginPath(); g.arc(r * 0.75, 0, r * 0.4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
      g.beginPath(); g.ellipse(0, 0, r, r * 0.8, 0, 0, Math.PI * 2); g.fillStyle = '#e2533f'; g.fill(); outline(g, Math.max(1, r * 0.15));
      g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); outline(g, Math.max(1, r * 0.1));
      g.fillStyle = INK; [[-0.45, -0.35], [0.3, -0.4], [-0.3, 0.38], [0.4, 0.35]].forEach(function (p) { g.beginPath(); g.arc(p[0] * r, p[1] * r, r * 0.16, 0, Math.PI * 2); g.fill(); });
      g.beginPath(); g.arc(r * 0.95, -r * 0.12, r * 0.08, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    },
    zoladz: function (g, r) {
      g.beginPath(); g.ellipse(0, r * 0.2, r * 0.62, r * 0.8, 0, 0, Math.PI * 2); g.fillStyle = '#c98f3a'; g.fill(); outline(g, Math.max(1, r * 0.15));
      g.beginPath(); g.ellipse(0, -r * 0.4, r * 0.75, r * 0.38, 0, 0, Math.PI * 2); g.fillStyle = '#8a5a33'; g.fill(); outline(g, Math.max(1, r * 0.15));
      g.beginPath(); g.moveTo(0, -r * 0.75); g.lineTo(r * 0.1, -r * 1.05); outline(g, Math.max(1, r * 0.15));
    },
    slimak: function (g, r) {
      g.beginPath(); g.moveTo(-r * 1.1, r * 0.6); g.quadraticCurveTo(r * 0.2, r * 0.75, r * 1.0, r * 0.5); g.quadraticCurveTo(r * 1.2, -r * 0.1, r * 0.8, -r * 0.3);
      g.lineTo(r * 0.5, r * 0.3); g.lineTo(-r * 1.1, r * 0.3); g.closePath(); g.fillStyle = '#f0cf9f'; g.fill(); outline(g, Math.max(1, r * 0.12));
      g.beginPath(); g.moveTo(r * 0.8, -r * 0.25); g.lineTo(r * 0.75, -r * 0.75); g.moveTo(r * 1.0, -r * 0.2); g.lineTo(r * 1.15, -r * 0.65); outline(g, Math.max(1, r * 0.1));
      g.beginPath(); g.arc(-r * 0.15, -r * 0.05, r * 0.62, 0, Math.PI * 2); g.fillStyle = '#e9a15a'; g.fill(); outline(g, Math.max(1, r * 0.13));
      g.beginPath(); for (var a = 0; a < 9; a += 0.3) { var rr2 = r * 0.06 * a; g.lineTo(-r * 0.15 + Math.cos(a) * rr2, -r * 0.05 + Math.sin(a) * rr2); }
      g.strokeStyle = '#a8653a'; g.lineWidth = Math.max(1, r * 0.09); g.stroke();
    },
    szyszka: function (g, r) {
      g.beginPath(); g.ellipse(0, 0, r * 0.6, r, 0, 0, Math.PI * 2); g.fillStyle = '#9b6a3f'; g.fill(); outline(g, Math.max(1, r * 0.13));
      g.save(); g.clip();
      g.beginPath(); for (var i = -3; i <= 3; i++) { g.moveTo(-r, i * r * 0.32 - r * 0.4); g.lineTo(r, i * r * 0.32 + r * 0.2); g.moveTo(r, i * r * 0.32 - r * 0.4); g.lineTo(-r, i * r * 0.32 + r * 0.2); }
      g.strokeStyle = '#6b4325'; g.lineWidth = Math.max(1, r * 0.09); g.stroke(); g.restore();
    },
    piorko: function (g, r) {
      g.save(); g.rotate(-0.6);
      g.beginPath(); g.moveTo(0, -r * 1.2); g.quadraticCurveTo(r * 0.75, -r * 0.4, r * 0.15, r * 0.9); g.lineTo(-r * 0.15, r * 0.9); g.quadraticCurveTo(-r * 0.75, -r * 0.4, 0, -r * 1.2); g.closePath();
      g.fillStyle = '#9fd4f5'; g.fill(); outline(g, Math.max(1, r * 0.13));
      g.beginPath(); for (var i = -2; i <= 1; i++) { g.moveTo(0, i * r * 0.32); g.lineTo(-r * 0.38, i * r * 0.32 - r * 0.25); g.moveTo(0, i * r * 0.32); g.lineTo(r * 0.38, i * r * 0.32 - r * 0.25); }
      g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = Math.max(0.8, r * 0.07); g.stroke();
      g.beginPath(); g.moveTo(0, -r * 1.05); g.lineTo(0, r * 1.35); outline(g, Math.max(1, r * 0.11));
      g.restore();
    },
    kamyk: function (g, r) {
      g.beginPath(); g.moveTo(-r, r * 0.3); g.quadraticCurveTo(-r * 1.05, -r * 0.6, -r * 0.2, -r * 0.72); g.quadraticCurveTo(r * 0.85, -r * 0.85, r, r * 0.1);
      g.quadraticCurveTo(r, r * 0.75, 0, r * 0.75); g.quadraticCurveTo(-r * 0.95, r * 0.75, -r, r * 0.3); g.closePath();
      g.fillStyle = '#b9c2d6'; g.fill(); outline(g, Math.max(1, r * 0.15));
      g.beginPath(); g.ellipse(-r * 0.35, -r * 0.38, r * 0.28, r * 0.12, -0.3, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
      heart(g, r * 0.22, r * 0.12, r * 0.3, '#ff9ec7');
    },
    kwiatek: function (g, r) {
      g.beginPath(); g.moveTo(0, -r * 0.2); g.quadraticCurveTo(r * 0.25, r * 0.6, -r * 0.05, r * 1.25); g.strokeStyle = '#3fae5f'; g.lineWidth = Math.max(1.2, r * 0.16); g.stroke();
      g.beginPath(); g.ellipse(r * 0.3, r * 0.7, r * 0.32, r * 0.14, -0.5, 0, Math.PI * 2); g.fillStyle = '#5cbc4b'; g.fill(); outline(g, Math.max(0.8, r * 0.09));
      for (var i = 0; i < 5; i++) { var a = i * Math.PI * 2 / 5 - Math.PI / 2; g.beginPath(); g.arc(Math.cos(a) * r * 0.45, -r * 0.35 + Math.sin(a) * r * 0.45, r * 0.36, 0, Math.PI * 2); g.fillStyle = '#ff9ec7'; g.fill(); outline(g, Math.max(0.8, r * 0.1)); }
      g.beginPath(); g.arc(0, -r * 0.35, r * 0.3, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, Math.max(0.8, r * 0.1));
    },
    muszelka: function (g, r) {
      g.beginPath(); g.moveTo(0, r * 0.85); g.lineTo(-r, -r * 0.1); g.quadraticCurveTo(-r * 0.8, -r * 1.05, 0, -r * 1.05); g.quadraticCurveTo(r * 0.8, -r * 1.05, r, -r * 0.1); g.closePath();
      g.fillStyle = '#ffd6c2'; g.fill(); outline(g, Math.max(1, r * 0.14));
      g.beginPath(); for (var i = -2; i <= 2; i++) { g.moveTo(0, r * 0.8); g.lineTo(i * r * 0.38, -r * 0.95 + Math.abs(i) * r * 0.22); }
      g.strokeStyle = '#e39a7a'; g.lineWidth = Math.max(0.8, r * 0.09); g.stroke();
      rr(g, -r * 0.3, r * 0.65, r * 0.6, r * 0.35, r * 0.12); g.fillStyle = '#f4b49a'; g.fill(); outline(g, Math.max(0.8, r * 0.1));
    },
    lisc: function (g, r) {
      g.save(); g.rotate(-0.5);
      g.beginPath(); g.moveTo(0, -r * 1.15); g.quadraticCurveTo(r * 0.95, -r * 0.3, 0, r * 0.9); g.quadraticCurveTo(-r * 0.95, -r * 0.3, 0, -r * 1.15); g.closePath();
      g.fillStyle = '#e9813c'; g.fill(); outline(g, Math.max(1, r * 0.13));
      g.beginPath(); g.moveTo(0, -r * 0.95); g.lineTo(0, r * 1.3);
      for (var i = 0; i < 3; i++) { var y = -r * 0.5 + i * r * 0.4; g.moveTo(0, y + r * 0.2); g.lineTo(-r * 0.38, y - r * 0.05); g.moveTo(0, y + r * 0.2); g.lineTo(r * 0.38, y - r * 0.05); }
      g.strokeStyle = '#a8522a'; g.lineWidth = Math.max(0.8, r * 0.08); g.stroke();
      g.restore();
    }
  };
  function spotsOf(sp) { return SP[sp] && SP[sp].tail ? SPOTS : SPOTS.slice(0, 3); }

  // ---------- wearables (copied from Jeżyk w biegu so the look matches) ----------
  var WEAR = {
    czapka: function (g) {
      g.beginPath(); g.moveTo(-11, 2); g.quadraticCurveTo(-12, -15, 0, -16); g.quadraticCurveTo(12, -15, 11, 2); g.closePath();
      g.fillStyle = '#e2533f'; g.fill(); outline(g);
      g.beginPath(); g.moveTo(-5, -1); g.lineTo(-4, -12); g.moveTo(1, -1); g.lineTo(1, -14); g.moveTo(6, -1); g.lineTo(5, -12);
      g.strokeStyle = '#b8352a'; g.lineWidth = 1.5; g.stroke();
      rr(g, -13, -2, 26, 7, 3.5); g.fillStyle = '#fff'; g.fill(); outline(g);
      g.beginPath(); g.arc(0, -17, 4.5, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); outline(g);
    },
    korona: function (g) {
      g.beginPath(); g.moveTo(-11, 3); g.lineTo(-12, -9); g.lineTo(-6, -3); g.lineTo(0, -13); g.lineTo(6, -3); g.lineTo(12, -9); g.lineTo(11, 3); g.closePath();
      g.fillStyle = '#f5c330'; g.fill(); outline(g);
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
      [[-12, -9, '#3f86d8'], [0, -13, '#e2533f'], [12, -9, '#3fae5f']].forEach(function (p) {
        g.beginPath(); g.arc(p[0], p[1], 2.4, 0, Math.PI * 2); g.fillStyle = p[2]; g.fill(); outline(g, 1.2);
      });
    },
    kokardka: function (g) {
      g.fillStyle = '#ff7eb6';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-12, -12, -13, -2); g.quadraticCurveTo(-12, 8, 0, 0); g.closePath(); g.fill(); outline(g);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -12, 13, -2); g.quadraticCurveTo(12, 8, 0, 0); g.closePath(); g.fill(); outline(g);
      g.beginPath(); g.arc(0, 0, 3.6, 0, Math.PI * 2); g.fillStyle = '#e8559a'; g.fill(); outline(g, 1.6);
      g.beginPath(); g.arc(-7, -3, 1.4, 0, Math.PI * 2); g.arc(7, -3, 1.4, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    },
    okulary: function (g) {
      g.beginPath(); g.moveTo(-4, -1); g.lineTo(-11, -3); outline(g, 1.8);
      g.beginPath(); g.ellipse(8.5, 0.5, 2.6, 4.2, 0, 0, Math.PI * 2); g.fillStyle = '#26305a'; g.fill(); outline(g, 1.5);
      g.beginPath(); g.moveTo(4, -1); g.lineTo(6.5, -0.5); outline(g, 1.6);
      g.beginPath(); g.arc(0, 0, 5.2, 0, Math.PI * 2); g.fillStyle = '#26305a'; g.fill(); outline(g, 1.8);
      g.beginPath(); g.moveTo(-2.5, -2); g.lineTo(0.5, -3.5); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.stroke();
    },
    szalikTail: function (g, t) {
      var w1 = Math.sin(t * 3) * 1.5, w2 = Math.sin(t * 3 + 1.5) * 2;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-5, 3 + w1, -8, 5 + w2, -11, 7 + w2);
      g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 8.5; g.stroke();
      g.strokeStyle = '#3f86d8'; g.lineWidth = 5; g.stroke();
      g.setLineDash([3, 4]); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.setLineDash([]);
    },
    szalik: function (g) {
      rr(g, -4.5, -11, 9, 22, 4.5); g.fillStyle = '#3f86d8'; g.fill();
      g.save(); g.clip();
      g.fillStyle = '#fff'; for (var y = -9; y < 12; y += 7) g.fillRect(-6, y, 12, 3);
      g.restore();
      rr(g, -4.5, -11, 9, 22, 4.5); outline(g);
    }
  };
  // ---------- more food (centre 0,0, size r) ----------
  THING.marchewka = function (g, r) {
    g.save(); g.rotate(0.6);
    g.beginPath(); g.moveTo(-r * 0.38, -r * 0.7); g.quadraticCurveTo(0, -r * 0.85, r * 0.38, -r * 0.7); g.lineTo(r * 0.05, r * 1.1); g.quadraticCurveTo(0, r * 1.18, -r * 0.05, r * 1.1); g.closePath();
    g.fillStyle = '#f08a2c'; g.fill(); outline(g, Math.max(1, r * 0.15));
    g.beginPath(); g.moveTo(-r * 0.22, -r * 0.2); g.lineTo(-r * 0.02, -r * 0.25); g.moveTo(r * 0.18, r * 0.25); g.lineTo(-r * 0.02, r * 0.2); g.moveTo(-r * 0.12, r * 0.6); g.lineTo(r * 0.05, r * 0.58);
    g.strokeStyle = '#b8571a'; g.lineWidth = Math.max(1, r * 0.08); g.stroke();
    g.fillStyle = '#3fae5f';
    [[-0.35, -1.3, -0.4], [0, -1.45, 0], [0.35, -1.3, 0.4]].forEach(function (l) {
      g.save(); g.translate(l[0] * r * 0.5, -r * 0.75); g.rotate(l[2]); g.beginPath(); g.ellipse(0, -r * 0.35, r * 0.14, r * 0.38, 0, 0, Math.PI * 2); g.fill(); outline(g, Math.max(0.8, r * 0.1)); g.restore();
    });
    g.restore();
  };
  THING.salata = function (g, r) {
    [[-0.45, 0.1, -0.5, '#7fcf5a'], [0.45, 0.1, 0.5, '#7fcf5a'], [0, -0.1, 0, '#a5e07a']].forEach(function (l) {
      g.save(); g.translate(l[0] * r, l[1] * r); g.rotate(l[2]);
      g.beginPath(); g.moveTo(0, r * 0.8);
      g.bezierCurveTo(-r * 0.9, r * 0.4, -r * 0.8, -r * 0.9, 0, -r * 0.95);
      g.bezierCurveTo(r * 0.8, -r * 0.9, r * 0.9, r * 0.4, 0, r * 0.8); g.closePath();
      g.fillStyle = l[3]; g.fill(); outline(g, Math.max(1, r * 0.12));
      g.beginPath(); g.moveTo(0, r * 0.75); g.lineTo(0, -r * 0.6); g.moveTo(0, 0); g.lineTo(-r * 0.3, -r * 0.3); g.moveTo(0, r * 0.25); g.lineTo(r * 0.3, -r * 0.05);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(0.8, r * 0.07); g.stroke();
      g.restore();
    });
  };
  THING.ziarenka = function (g, r) {
    g.beginPath(); g.ellipse(0, r * 0.45, r * 1.05, r * 0.42, 0, 0, Math.PI * 2); g.fillStyle = '#c98f5a'; g.fill(); outline(g, Math.max(1, r * 0.12));
    g.beginPath(); g.ellipse(0, r * 0.3, r * 0.85, r * 0.28, 0, 0, Math.PI * 2); g.fillStyle = '#8a5a33'; g.fill();
    var S = [[-0.5, 0.05], [-0.2, -0.15], [0.15, -0.05], [0.45, 0.1], [-0.05, 0.2], [0.3, -0.3], [-0.35, -0.35], [0, -0.45]];
    S.forEach(function (p, i) {
      g.save(); g.translate(p[0] * r, p[1] * r); g.rotate(i * 0.9);
      g.beginPath(); g.ellipse(0, 0, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
      g.fillStyle = i % 3 ? '#f5e2b0' : '#3a2a24'; g.fill(); g.lineWidth = Math.max(0.6, r * 0.05); g.strokeStyle = INK; g.stroke();
      g.restore();
    });
  };
  THING.orzechy = function (g, r) {
    [[-0.42, 0.2], [0.42, 0.25], [0, -0.3]].forEach(function (p) {
      g.save(); g.translate(p[0] * r, p[1] * r);
      g.beginPath(); g.moveTo(0, -r * 0.62); g.bezierCurveTo(r * 0.55, -r * 0.5, r * 0.58, r * 0.5, 0, r * 0.52); g.bezierCurveTo(-r * 0.58, r * 0.5, -r * 0.55, -r * 0.5, 0, -r * 0.62);
      g.fillStyle = '#b97a3e'; g.fill(); outline(g, Math.max(1, r * 0.11));
      g.beginPath(); g.ellipse(0, r * 0.28, r * 0.36, r * 0.2, 0, 0, Math.PI * 2); g.fillStyle = '#e0b07a'; g.fill();
      g.beginPath(); g.arc(-r * 0.15, -r * 0.2, r * 0.1, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      g.restore();
    });
  };
  THING.winogrona = function (g, r) {
    var B = [[-0.4, -0.35], [0, -0.4], [0.4, -0.35], [-0.2, 0.05], [0.2, 0.05], [0, 0.45]];
    g.beginPath(); g.moveTo(0, -r * 0.7); g.quadraticCurveTo(r * 0.1, -r * 1.1, r * 0.35, -r * 1.15); outline(g, Math.max(1, r * 0.12));
    g.beginPath(); g.ellipse(-r * 0.3, -r * 0.95, r * 0.35, r * 0.17, -0.4, 0, Math.PI * 2); g.fillStyle = '#3fae5f'; g.fill(); outline(g, Math.max(0.8, r * 0.1));
    B.forEach(function (p) {
      g.beginPath(); g.arc(p[0] * r, p[1] * r, r * 0.3, 0, Math.PI * 2); g.fillStyle = '#9b5ac8'; g.fill(); outline(g, Math.max(0.8, r * 0.1));
      g.beginPath(); g.arc(p[0] * r - r * 0.09, p[1] * r - r * 0.09, r * 0.08, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    });
  };
  THING.jajko = function (g, r) {
    g.beginPath(); g.moveTo(0, -r * 1.05);
    g.bezierCurveTo(r * 0.75, -r * 1.0, r * 0.85, r * 0.85, 0, r * 0.85);
    g.bezierCurveTo(-r * 0.85, r * 0.85, -r * 0.75, -r * 1.0, 0, -r * 1.05);
    g.fillStyle = '#fff6e6'; g.fill(); outline(g, Math.max(1, r * 0.14));
    g.beginPath(); g.ellipse(-r * 0.25, -r * 0.35, r * 0.13, r * 0.25, -0.3, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = 'rgba(201,143,90,.45)'; [[0.3, 0.2, 0.1], [-0.1, 0.45, 0.08], [0.15, -0.4, 0.07]].forEach(function (p) { g.beginPath(); g.arc(p[0] * r, p[1] * r, p[2] * r, 0, Math.PI * 2); g.fill(); });
  };
  THING.miod = function (g, r) {
    rr(g, -r * 0.75, -r * 0.55, r * 1.5, r * 1.5, r * 0.35); g.fillStyle = '#f5b82a'; g.fill(); outline(g, Math.max(1, r * 0.13));
    g.beginPath(); g.arc(-r * 0.35, -r * 0.1, r * 0.14, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.65)'; g.fill();
    rr(g, -r * 0.85, -r * 0.95, r * 1.7, r * 0.45, r * 0.15); g.fillStyle = '#e2533f'; g.fill(); outline(g, Math.max(1, r * 0.12));
    g.fillStyle = '#fff'; for (var i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * r * 0.34, -r * 0.72, r * 0.07, 0, Math.PI * 2); g.fill(); }
    rr(g, -r * 0.45, -r * 0.2, r * 0.9, r * 0.6, r * 0.12); g.fillStyle = '#fff4d6'; g.fill(); g.lineWidth = Math.max(0.8, r * 0.07); g.strokeStyle = INK; g.stroke();
    g.font = Math.round(r * 0.5) + 'px ' + FONT; g.fillStyle = '#b5651d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MIÓD', 0, r * 0.1);
  };
  THING.mleko = function (g, r) {
    g.beginPath(); g.ellipse(0, -r * 0.1, r * 1.05, r * 0.32, 0, 0, Math.PI * 2); g.fillStyle = '#fffdf6'; g.fill();
    g.beginPath(); g.moveTo(-r * 1.05, -r * 0.1); g.quadraticCurveTo(-r * 0.95, r * 0.75, 0, r * 0.75); g.quadraticCurveTo(r * 0.95, r * 0.75, r * 1.05, -r * 0.1);
    g.ellipse(0, -r * 0.1, r * 1.05, r * 0.32, 0, 0, Math.PI, false); g.closePath();
    g.fillStyle = '#7fb6ea'; g.fill(); outline(g, Math.max(1, r * 0.13));
    g.beginPath(); g.ellipse(0, -r * 0.1, r * 1.05, r * 0.32, 0, 0, Math.PI * 2); outline(g, Math.max(1, r * 0.13));
    g.beginPath(); g.ellipse(-r * 0.25, -r * 0.14, r * 0.3, r * 0.08, 0, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.moveTo(-r * 0.55, r * 0.3); g.quadraticCurveTo(0, r * 0.45, r * 0.55, r * 0.3); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * 0.1); g.stroke();
    heart(g, 0, r * 0.33, r * 0.16, '#ff7eb6');
  };

  // ---------- produce from Ogródek (the child grows it there; fed for free) ----------
  function lw(r, k) { return Math.max(0.8, r * (k || 0.13)); }
  function gloss(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); }
  function sepals(g, x, y, r, n, col) {
    g.beginPath();
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.75; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a - 0.4) * r * 0.6, y + Math.sin(a - 0.4) * r * 0.25 - r * 0.1, x + Math.cos(a) * r, y + Math.abs(Math.sin(a)) * r * 0.15 - r * 0.08); }
    g.strokeStyle = INK; g.lineWidth = lw(r, 0.42); g.lineCap = 'round'; g.stroke(); g.strokeStyle = col || '#3fae5f'; g.lineWidth = lw(r, 0.22); g.stroke();
  }
  THING.rzezucha = function (g, r) {
    for (var i = -3; i <= 3; i++) {
      var x = i * r * 0.22, h = r * (0.9 + (i % 2 ? 0.25 : 0));
      g.beginPath(); g.moveTo(x, r * 0.3); g.lineTo(x + i * r * 0.04, r * 0.3 - h); g.strokeStyle = '#c9e9a8'; g.lineWidth = lw(r, 0.08); g.stroke();
      g.save(); g.translate(x + i * r * 0.04, r * 0.3 - h);
      [-1, 1].forEach(function (sd) { g.beginPath(); g.ellipse(sd * r * 0.13, 0, r * 0.15, r * 0.09, sd * 0.4, 0, Math.PI * 2); g.fillStyle = '#6cc04a'; g.fill(); g.lineWidth = lw(r, 0.05); g.strokeStyle = INK; g.stroke(); });
      g.restore();
    }
    rr(g, -r * 0.9, r * 0.25, r * 1.8, r * 0.65, r * 0.2); g.fillStyle = '#fff'; g.fill(); outline(g, lw(r));
    g.beginPath(); g.moveTo(-r * 0.6, r * 0.55); g.lineTo(r * 0.6, r * 0.55); g.strokeStyle = '#f4c542'; g.lineWidth = lw(r, 0.1); g.stroke();
  };
  THING.szczypiorek = function (g, r) {
    [[-0.35, -0.25], [-0.12, -0.1], [0.12, 0.08], [0.35, 0.22]].forEach(function (b, i) {
      g.beginPath(); g.moveTo(b[0] * r, r * 0.6); g.quadraticCurveTo(b[0] * r * 1.4, -r * 0.2, b[0] * r * 2 + b[1] * r, -r * (1.1 - (i % 2) * 0.15));
      g.strokeStyle = INK; g.lineWidth = lw(r, 0.24); g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#4fb64a'; g.lineWidth = lw(r, 0.14); g.stroke();
    });
    g.beginPath(); g.ellipse(0, r * 0.62, r * 0.42, r * 0.16, 0, 0, Math.PI * 2); g.fillStyle = '#c58ae0'; g.fill(); outline(g, lw(r, 0.1));
  };
  THING.rzodkiewka = function (g, r) {
    [[-0.3, -0.5], [0.05, 0], [0.4, 0.45]].forEach(function (l) { g.save(); g.translate(0, -r * 0.55); g.rotate(l[1]); g.beginPath(); g.ellipse(0, -r * 0.45, r * 0.2, r * 0.45, 0, 0, Math.PI * 2); g.fillStyle = '#4fb64a'; g.fill(); outline(g, lw(r, 0.08)); g.restore(); });
    g.beginPath(); g.moveTo(0, -r * 0.6); g.bezierCurveTo(r * 0.85, -r * 0.6, r * 0.85, r * 0.45, 0, r * 0.75); g.bezierCurveTo(-r * 0.85, r * 0.45, -r * 0.85, -r * 0.6, 0, -r * 0.6);
    g.fillStyle = '#e2405a'; g.fill(); outline(g, lw(r));
    g.beginPath(); g.moveTo(0, r * 0.72); g.lineTo(r * 0.05, r * 1.05); outline(g, lw(r, 0.08));
    g.beginPath(); g.ellipse(0, r * 0.45, r * 0.3, r * 0.2, 0, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    gloss(g, -r * 0.3, -r * 0.2, r * 0.12, r * 0.2, 0.3);
  };
  THING.pomidor = function (g, r) {
    g.beginPath(); g.ellipse(0, r * 0.1, r * 0.95, r * 0.82, 0, 0, Math.PI * 2); g.fillStyle = '#e2402f'; g.fill(); outline(g, lw(r));
    gloss(g, -r * 0.4, -r * 0.15, r * 0.15, r * 0.25, 0.4);
    sepals(g, 0, -r * 0.62, r * 0.55, 5);
  };
  THING.truskawka = function (g, r) {
    g.beginPath(); g.moveTo(0, r * 1.0); g.bezierCurveTo(-r * 0.9, r * 0.2, -r * 1.0, -r * 0.65, 0, -r * 0.6); g.bezierCurveTo(r * 1.0, -r * 0.65, r * 0.9, r * 0.2, 0, r * 1.0);
    g.fillStyle = '#e8344a'; g.fill(); outline(g, lw(r));
    g.fillStyle = '#ffe27a'; [[-0.4, -0.2], [0, -0.25], [0.4, -0.2], [-0.25, 0.15], [0.2, 0.15], [0, 0.5], [-0.5, 0.05], [0.5, 0.05]].forEach(function (q) { g.beginPath(); g.ellipse(q[0] * r, q[1] * r, r * 0.05, r * 0.08, 0, 0, Math.PI * 2); g.fill(); });
    sepals(g, 0, -r * 0.62, r * 0.55, 5);
  };
  THING.kukurydza = function (g, r) {
    g.save(); g.rotate(0.5);
    g.beginPath(); g.ellipse(0, 0, r * 0.45, r * 1.05, 0, 0, Math.PI * 2); g.fillStyle = '#f6cf3a'; g.fill(); outline(g, lw(r));
    g.save(); g.beginPath(); g.ellipse(0, 0, r * 0.45, r * 1.05, 0, 0, Math.PI * 2); g.clip();
    g.strokeStyle = '#d9a514'; g.lineWidth = lw(r, 0.06);
    for (var y = -r; y < r; y += r * 0.24) { g.beginPath(); g.moveTo(-r * 0.5, y); g.lineTo(r * 0.5, y); g.stroke(); }
    [-0.15, 0.15].forEach(function (x) { g.beginPath(); g.moveTo(x * r, -r * 1.1); g.lineTo(x * r, r * 1.1); g.stroke(); });
    g.restore();
    [-1, 1].forEach(function (sd) { g.beginPath(); g.moveTo(0, r * 1.1); g.quadraticCurveTo(sd * r * 0.8, r * 0.4, sd * r * 0.35, -r * 0.35); g.quadraticCurveTo(sd * r * 0.25, r * 0.5, 0, r * 1.1); g.fillStyle = '#7fcf5a'; g.fill(); outline(g, lw(r, 0.1)); });
    g.restore();
  };
  THING.groszek = function (g, r) {
    g.save(); g.rotate(-0.35);
    g.beginPath(); g.moveTo(-r * 1.1, 0); g.quadraticCurveTo(0, -r * 0.85, r * 1.1, 0); g.quadraticCurveTo(0, r * 0.75, -r * 1.1, 0); g.fillStyle = '#74c94e'; g.fill(); outline(g, lw(r));
    [-0.55, -0.05, 0.45].forEach(function (x) { g.beginPath(); g.arc(x * r, -r * 0.02, r * 0.25, 0, Math.PI * 2); g.fillStyle = '#a5e07a'; g.fill(); outline(g, lw(r, 0.07)); gloss(g, x * r - r * 0.08, -r * 0.1, r * 0.06, r * 0.06); });
    g.beginPath(); g.moveTo(r * 1.05, 0); g.quadraticCurveTo(r * 1.3, -r * 0.1, r * 1.35, -r * 0.35); outline(g, lw(r, 0.1));
    g.restore();
  };
  THING.dynia = function (g, r) {
    [[-0.5, 0.5, '#e57a1c'], [0.5, 0.5, '#e57a1c'], [0, 0.55, '#f08a24']].forEach(function (q) { g.beginPath(); g.ellipse(q[0] * r, r * 0.15, q[1] * r, r * 0.75, 0, 0, Math.PI * 2); g.fillStyle = q[2]; g.fill(); outline(g, lw(r)); });
    gloss(g, -r * 0.15, -r * 0.1, r * 0.08, r * 0.22);
    rr(g, -r * 0.12, -r * 0.85, r * 0.24, r * 0.32, r * 0.08); g.fillStyle = '#7a5a2e'; g.fill(); outline(g, lw(r, 0.1));
    g.beginPath(); g.ellipse(r * 0.38, -r * 0.72, r * 0.3, r * 0.14, -0.4, 0, Math.PI * 2); g.fillStyle = '#3fae5f'; g.fill(); outline(g, lw(r, 0.08));
  };
  THING.papryka = function (g, r) {
    g.beginPath(); g.moveTo(-r * 0.75, -r * 0.45); g.bezierCurveTo(-r * 1.0, r * 0.4, -r * 0.6, r * 0.95, -r * 0.2, r * 0.85); g.quadraticCurveTo(0, r * 0.7, r * 0.2, r * 0.85);
    g.bezierCurveTo(r * 0.6, r * 0.95, r * 1.0, r * 0.4, r * 0.75, -r * 0.45); g.quadraticCurveTo(0, -r * 0.75, -r * 0.75, -r * 0.45); g.closePath();
    g.fillStyle = '#f6c21b'; g.fill(); outline(g, lw(r));
    g.beginPath(); g.moveTo(0, -r * 0.55); g.quadraticCurveTo(-r * 0.05, r * 0.2, 0, r * 0.7); g.strokeStyle = 'rgba(180,120,0,.5)'; g.lineWidth = lw(r, 0.07); g.stroke();
    gloss(g, -r * 0.45, -r * 0.05, r * 0.1, r * 0.25, 0.1);
    g.beginPath(); g.moveTo(0, -r * 0.6); g.quadraticCurveTo(r * 0.05, -r * 0.95, r * 0.35, -r * 1.05); g.strokeStyle = INK; g.lineWidth = lw(r, 0.3); g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#3fae5f'; g.lineWidth = lw(r, 0.16); g.stroke();
  };
  THING.ogorek = function (g, r) {
    g.save(); g.rotate(-0.5);
    rr(g, -r * 1.1, -r * 0.42, r * 2.2, r * 0.84, r * 0.42); g.fillStyle = '#3f9a45'; g.fill(); outline(g, lw(r));
    g.fillStyle = '#a8dc8a'; [[-0.6, -0.12], [-0.2, 0.15], [0.2, -0.12], [0.6, 0.15], [-0.85, 0.1], [0.85, -0.05]].forEach(function (q) { g.beginPath(); g.arc(q[0] * r, q[1] * r, r * 0.07, 0, Math.PI * 2); g.fill(); });
    g.beginPath(); g.ellipse(-r * 0.2, -r * 0.24, r * 0.5, r * 0.06, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
    g.restore();
  };
  THING.baklazan = function (g, r) {
    g.save(); g.rotate(0.45);
    g.beginPath(); g.moveTo(0, -r * 0.55); g.bezierCurveTo(r * 0.5, -r * 0.55, r * 0.45, -r * 0.1, r * 0.6, r * 0.35); g.bezierCurveTo(r * 0.75, r * 1.05, -r * 0.75, r * 1.05, -r * 0.6, r * 0.35); g.bezierCurveTo(-r * 0.45, -r * 0.1, -r * 0.5, -r * 0.55, 0, -r * 0.55);
    g.fillStyle = '#6a3d9a'; g.fill(); outline(g, lw(r));
    gloss(g, -r * 0.25, r * 0.25, r * 0.1, r * 0.28, 0.2);
    sepals(g, 0, -r * 0.5, r * 0.5, 4, '#5aa84a');
    g.beginPath(); g.moveTo(0, -r * 0.55); g.lineTo(0, -r * 0.95); g.strokeStyle = INK; g.lineWidth = lw(r, 0.26); g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#5aa84a'; g.lineWidth = lw(r, 0.13); g.stroke();
    g.restore();
  };

  // ---------- from the Farma kitchen (fed for free, never sold here): cheese, apple pie, fruit cakes ----------
  // A wedge cut from a round, tip to the left, in r units: the cut face A-C (h tall) in front, the top A-B-C
  // with the round back B..C on the right. front(band) paints the cut face (clipped): band(t0, t1, col) fills
  // a strip t0..t1 below the top edge; deco() paints on the top (clipped).
  function wedge(g, r, top, h, side, front, lid, deco) {
    var A = [-r, top * r], B = [0.55 * r, (top - 0.55) * r], C = [0.8 * r, (top + 0.15) * r], Q = [1.08 * r, (top - 0.3) * r], H = h * r;
    function backPath() { g.beginPath(); g.moveTo(B[0], B[1]); g.quadraticCurveTo(Q[0], Q[1], C[0], C[1]); g.lineTo(C[0], C[1] + H); g.quadraticCurveTo(Q[0], Q[1] + H, B[0], B[1] + H); g.closePath(); }
    function frontPath() { g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(C[0], C[1]); g.lineTo(C[0], C[1] + H); g.lineTo(A[0], A[1] + H); g.closePath(); }
    function topPath() { g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.quadraticCurveTo(Q[0], Q[1], C[0], C[1]); g.closePath(); }
    backPath(); g.fillStyle = side; g.fill(); outline(g, lw(r, 0.1));
    frontPath(); g.save(); g.clip();
    front(function (t0, t1, col) {
      g.beginPath(); g.moveTo(A[0], A[1] + t0 * r); g.lineTo(C[0], C[1] + t0 * r); g.lineTo(C[0], C[1] + t1 * r); g.lineTo(A[0], A[1] + t1 * r); g.closePath(); g.fillStyle = col; g.fill();
    }, A, C);
    g.restore(); frontPath(); outline(g, lw(r, 0.1));
    topPath(); g.fillStyle = lid; g.fill();
    if (deco) { g.save(); g.clip(); deco(A, B, C, Q); g.restore(); topPath(); }
    outline(g, lw(r, 0.1));
    return { A: A, B: B, C: C, Q: Q };
  }
  function plate(g, r, y) {
    g.beginPath(); g.ellipse(0, y, r * 1.3, r * 0.34, 0, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); outline(g, lw(r, 0.1));
    g.beginPath(); g.ellipse(0, y - r * 0.03, r * 0.98, r * 0.22, 0, 0, Math.PI * 2); g.strokeStyle = '#a9c8ee'; g.lineWidth = lw(r, 0.07); g.stroke();
  }
  // a point on the line A-C at f (0..1), dy below it
  function onAC(A, C, f, dy) { return [A[0] + (C[0] - A[0]) * f, A[1] + (C[1] - A[1]) * f + dy]; }
  // a wedge of yellow cheese with holes, the darker rind on the round back
  THING.ser = function (g, r) {
    r *= 1.1;
    wedge(g, r, -0.22, 0.85, '#eaa526', function (band, A, C) {
      band(0, 0.85, '#f8cc3c');
      [[0.15, 0.3, 0.14], [0.42, 0.58, 0.1], [0.62, 0.25, 0.16], [0.85, 0.6, 0.09], [0.3, 0.68, 0.08]].forEach(function (q) {
        var p = onAC(A, C, q[0], q[1] * r);
        g.beginPath(); g.ellipse(p[0], p[1], q[2] * r * 1.15, q[2] * r, 0, 0, Math.PI * 2); g.fillStyle = '#dc9f1c'; g.fill();
        g.beginPath(); g.ellipse(p[0] + q[2] * r * 0.25, p[1] + q[2] * r * 0.25, q[2] * r * 0.8, q[2] * r * 0.65, 0, 0, Math.PI * 2); g.fillStyle = '#c4870f'; g.fill();
      });
    }, '#ffdf6e', function (A, B) {
      [[-0.3, -0.36, 0.12], [0.2, -0.55, 0.09], [0.45, -0.25, 0.1]].forEach(function (q) {
        g.beginPath(); g.ellipse(q[0] * r, q[1] * r, q[2] * r * 1.3, q[2] * r * 0.7, 0, 0, Math.PI * 2); g.fillStyle = '#e5ad25'; g.fill();
      });
      g.beginPath(); g.moveTo(A[0] + r * 0.3, A[1] - r * 0.08); g.lineTo(B[0] - r * 0.2, B[1] + r * 0.16); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = lw(r, 0.08); g.stroke();
    });
  };
  // a slice of apple pie with a lattice top on a plate
  THING.placek = function (g, r) {
    plate(g, r, r * 0.55);
    var W = wedge(g, r, -0.02, 0.46, '#d48e3a', function (band, A, C) {
      band(0, 0.1, '#e9b25e'); band(0.1, 0.35, '#f5d66e'); band(0.35, 0.46, '#d48e3a');
      [[0.12, 0.2], [0.33, 0.25], [0.55, 0.19], [0.76, 0.24]].forEach(function (q) {
        var p = onAC(A, C, q[0], q[1] * r);
        rr(g, p[0] - r * 0.08, p[1] - r * 0.06, r * 0.16, r * 0.12, r * 0.04); g.fillStyle = '#fff3b8'; g.fill(); g.lineWidth = lw(r, 0.04); g.strokeStyle = 'rgba(160,110,20,.6)'; g.stroke();
      });
    }, '#f2c75a', function () {
      for (var i = -3; i <= 3; i++) {
        [-1, 1].forEach(function (sd) {
          g.beginPath(); g.moveTo(i * r * 0.5 - sd * r * 0.5, -r * 0.9); g.lineTo(i * r * 0.5 + sd * r * 0.5, r * 0.3);
          g.strokeStyle = INK; g.lineWidth = lw(r, 0.24); g.stroke(); g.strokeStyle = '#e9b25e'; g.lineWidth = lw(r, 0.16); g.stroke();
        });
      }
    });
    // the crimped crust along the round back
    g.beginPath(); g.moveTo(W.B[0], W.B[1]); g.quadraticCurveTo(W.Q[0], W.Q[1], W.C[0], W.C[1]);
    g.strokeStyle = INK; g.lineWidth = lw(r, 0.32); g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#e7a84f'; g.lineWidth = lw(r, 0.2); g.stroke();
    for (var t = 0.15; t < 1; t += 0.22) {
      var x = (1 - t) * (1 - t) * W.B[0] + 2 * t * (1 - t) * W.Q[0] + t * t * W.C[0], y = (1 - t) * (1 - t) * W.B[1] + 2 * t * (1 - t) * W.Q[1] + t * t * W.C[1];
      g.beginPath(); g.arc(x, y, r * 0.04, 0, Math.PI * 2); g.fillStyle = '#b8762c'; g.fill();
    }
  };
  // fruit cakes: a three-layer slice on a plate with cream, a fruit filling and the fruit on top
  var CAKES = {
    tort_truskawki: { fruit: 'truskawka', sponge: '#fbe3b0', cream: '#ffc6da', fill: '#e8344a' },
    tort_jablka: { fruit: 'jablko', sponge: '#ecc47e', cream: '#fff4dc', fill: '#f3d36b' },
    tort_gruszki: { fruit: 'gruszka', sponge: '#fbe3b0', cream: '#e9f5c6', fill: '#bcd84f' },
    tort_orzechy: { fruit: 'orzechy', sponge: '#a8703f', cream: '#f3dfc0', fill: '#6e4322' },
    tort_winogrona: { fruit: 'winogrona', sponge: '#fbe3b0', cream: '#e6d2f7', fill: '#9b5ac8' }
  };
  Object.keys(CAKES).forEach(function (k) {
    var T = CAKES[k];
    THING[k] = function (g, r) {
      plate(g, r, r * 0.75);
      var W = wedge(g, r, 0.02, 0.7, T.cream, function (band) {
        band(0, 0.7, T.sponge); band(0, 0.1, T.cream); band(0.27, 0.36, T.fill); band(0.36, 0.4, T.cream); band(0.53, 0.6, T.fill);
      }, T.cream, function (A, B, C) {
        g.beginPath(); g.ellipse(A[0] + r * 0.75, A[1] - r * 0.12, r * 0.5, r * 0.08, -0.32, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      });
      // a piped cream edge along the round back, a dollop of cream and the fruit on it
      g.beginPath(); g.moveTo(W.B[0], W.B[1]); g.quadraticCurveTo(W.Q[0], W.Q[1], W.C[0], W.C[1]);
      g.strokeStyle = INK; g.lineWidth = lw(r, 0.3); g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#fffaf0'; g.lineWidth = lw(r, 0.18); g.stroke();
      g.beginPath(); g.ellipse(r * 0.18, -r * 0.2, r * 0.32, r * 0.15, 0, 0, Math.PI * 2); g.fillStyle = '#fffaf0'; g.fill(); outline(g, lw(r, 0.08));
      g.beginPath(); g.ellipse(r * 0.18, -r * 0.3, r * 0.2, r * 0.11, 0, 0, Math.PI * 2); g.fill(); outline(g, lw(r, 0.08));
      g.save(); g.translate(r * 0.18, -r * 0.52); THING[T.fruit](g, r * (T.fruit === 'orzechy' || T.fruit === 'winogrona' ? 0.38 : 0.32)); g.restore();
    };
  });
  THING.pilka = function (g, r) {
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = '#f5d84a'; g.fill(); outline(g, Math.max(1, r * 0.16));
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.clip();
    g.beginPath(); g.arc(-r * 1.25, 0, r * 0.95, -0.9, 0.9); g.moveTo(r * 1.25 - r * 0.95 * Math.cos(0.9), -r * 0.95 * Math.sin(0.9)); g.arc(r * 1.25, 0, r * 0.95, Math.PI - 0.9, Math.PI + 0.9, false);
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * 0.16); g.stroke(); g.restore();
    g.beginPath(); g.arc(-r * 0.35, -r * 0.35, r * 0.18, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
  };

  // =====================================================================
  // Species. All pets are drawn side view facing right, feet at y=0, by one parametric drawer
  // (body ellipse + neck + head + snout + ears + tail + legs with paws + markings); the hedgehog keeps its own
  // drawing from Jeżyk w biegu. Lying belly-up, every pet shows a front-view face (frontFace). Sizes are adult units; STAGES scale body/head/legs/eyes for the young.
  // =====================================================================
  var SP = {
    jez: { n: 'Jeż', names: ['Kolec', 'Igiełka', 'Jeżynka', 'Kolczak'], fav: ['jablko', 'gruszka', 'tort_jablka'], game: 'catch', hog: true },
    lis: {
      n: 'Lis rudy', names: ['Ruda', 'Rudek', 'Liska', 'Kita'], fav: ['jagody', 'jajko', 'tort_truskawki'], game: 'aport',
      col: '#ea7a32', head: '#ea7a32', leg: '#ea7a32', sock: '#33263f', pad: '#8d7f9c', chest: '#fff7ec', bl: 50, bh: 23, legH: 12, legW: 4, bx: -2,
      nk: [0.62, -0.5], hdx: 6, hdy: -9, hr: 11.5, hw: 1, snout: { t: 'point', l: 12, y: 2.5 }, nose: INK, nr: 2.4,
      ear: { t: 'point', x: -3.5, y: -8, w: 10.5, h: 14, ang: -0.14, bulge: 0.3, farX: 6, farA: 0.34, col: '#ea7a32', inner: '#fff1e0', tip: '#33263f' },
      tail: { c: [[-11, 0], [-25, 4], [-36, -9]], r: 9.5, shape: 'brush', n: 15, flat: 38, col: '#ea7a32', tip: '#fff7ec', tipFrom: 0.78 },
      eye: { x: 0.32, y: -0.18, r: 2.5 }, low: '#fff7ec'
    },
    fenek: {
      n: 'Fenek', names: ['Fenio', 'Uszatek', 'Sara', 'Piasek'], fav: ['winogrona', 'gruszka', 'tort_winogrona'], game: 'bubbles',
      col: '#f2d29b', head: '#f2d29b', leg: '#dcb274', pad: '#f3c9b4', belly: '#fff8ea', bl: 40, bh: 21, legH: 11, legW: 3.8, bx: -2,
      nk: [0.62, -0.5], hdx: 5, hdy: -8, hr: 10.5, hw: 1, snout: { t: 'point', l: 9, y: 2.5 }, nose: INK, nr: 2.2,
      ear: { t: 'point', x: -4, y: -6, w: 15.5, h: 23, ang: -0.34, bulge: 0.62, root: 4, farX: 7.5, farA: 0.62, col: '#f2d29b', inner: '#ffc4b0' },
      tail: { c: [[-9, 1], [-19, 4], [-27, -6]], r: 7, shape: 'brush', n: 13, flat: 29, col: '#f2d29b', tip: '#4a3020', tipFrom: 0.8 },
      eye: { x: 0.3, y: -0.15, r: 2.9 }, low: '#fffaf0'
    },
    wiew: {
      n: 'Wiewiórka', names: ['Kita', 'Orzeszek', 'Basia', 'Ruda'], fav: ['orzechy', 'szyszka', 'tort_orzechy'], game: 'dig',
      col: '#cf5a22', head: '#cf5a22', leg: '#b84a1a', pad: '#ffc9a8', belly: '#fff1d6', bl: 34, bh: 21, legH: 7, legW: 5, bx: 2,
      nk: [0.6, -0.5], hdx: 5, hdy: -7, hr: 10.5, hw: 1, snout: { t: 'round', l: 5.5, h: 6, y: 2.5 }, nose: '#5a2a12', nr: 1.8,
      ear: { t: 'tuft', x: -2.5, y: -8, w: 8, h: 9.5, ang: -0.1, farX: 5, farA: 0.3, col: '#cf5a22', inner: '#ffc9a8' },
      tail: { c: [[-13, -4], [-23, -30], [-7, -39]], r: 10.5, shape: 'bushy', col: '#dc6a2c', n: 16, up: 52 },
      eye: { x: 0.32, y: -0.15, r: 2.9 }, low: '#fff1d6', whisk: true
    },
    borsuk: {
      n: 'Borsuk', names: ['Borys', 'Pasiak', 'Bodzio', 'Bunia'], fav: ['miod', 'grzybek', 'placek'], game: 'hide',
      col: '#9da3ae', head: '#f6f6f0', leg: '#2d2d39', pad: '#8a8a98', belly: '#3a3b48', bl: 54, bh: 25, legH: 7, legW: 6.5, bx: -2,
      nk: [0.62, -0.35], hdx: 7, hdy: -5, hr: 11.5, hw: 1.05, snout: { t: 'point', l: 12, y: 3 }, nose: INK, nr: 2.6,
      ear: { t: 'round', x: -6, y: -8, w: 7.5, h: 6.5, ang: 0, farX: 5, farA: 0.1, col: '#2d2d39', inner: '#f6f6f0' },
      tail: { c: [[-4, 1], [-8, 2], [-11, 0]], r: 4.5, col: '#9da3ae', n: 6 },
      eye: { x: 0.3, y: -0.12, r: 2.4 }, ring: true, mark: 'badger'
    },
    chomik: {
      n: 'Chomik', names: ['Pucek', 'Pyzia', 'Ziarenko', 'Bąbel'], fav: ['ziarenka', 'orzechy', 'tort_orzechy'], game: 'wheel',
      col: '#f0b65a', head: '#f0b65a', leg: '#ffb4a8', pad: '#e97f86', belly: '#fff7ea', bigBelly: true, bl: 36, bh: 30, legH: 3, legW: 5, bx: -2,
      nk: [0.55, -0.3], neck: false, hdx: 3, hdy: -4, hr: 13, hw: 1, snout: { t: 'round', l: 5, h: 6.5, y: 2.5 }, nose: '#e57a8a', nr: 1.8,
      ear: { t: 'round', x: -4.5, y: -10, w: 8, h: 7, ang: -0.1, farX: 6, farA: 0.15, col: '#f0b65a', inner: '#ffc0b8' },
      chub: { x: 3, y: 6, r: 7.5, col: '#fff4e2' },
      eye: { x: 0.36, y: -0.18, r: 2.8 }, low: '#fff7ea', whisk: true
    },
    swinka: {
      n: 'Świnka morska', names: ['Pepa', 'Łatka', 'Kiki', 'Fasolka'], fav: ['marchewka', 'salata', 'tort_truskawki'], game: 'dance',
      col: '#fffaf2', head: '#fffaf2', leg: '#f2c6b8', pad: '#dc958a', belly: null, bl: 48, bh: 26, legH: 3, legW: 5.5, bx: -3,
      nk: [0.62, -0.2], neck: false, hdx: 5, hdy: -2, hr: 13, hw: 1.15, snout: { t: 'round', l: 6.5, h: 8, y: 3 }, nose: '#e58a95', nr: 1.8,
      ear: { t: 'flap', x: -4.5, y: -10, w: 10, h: 9.5, ang: -2, mir: true, lw: 1.6, farX: -4, farA: 0.3, col: '#e8a88e', inner: '#f6c2b0', front: true },
      eye: { x: 0.36, y: -0.2, r: 2.6 }, mark: 'guinea', p1: '#b9682f', p2: '#3a2a24', whisk: true
    }
  };
  // rabbit: long upright ears (a baby's flop back a bit), white puff tail, big hind feet, hops
  SP.krolik = {
    n: 'Królik', names: ['Kicek', 'Puszek', 'Śnieżka', 'Tuptuś'], fav: ['marchewka', 'salata', 'tort_gruszki'], game: 'dance', hops: true, twitch: true,
    col: '#a8927e', head: '#a8927e', leg: '#a8927e', pad: '#f6bcc4', belly: '#f5eee4', bl: 36, bh: 27, legH: 4, legW: 5, bx: 0, hind: true,
    nk: [0.55, -0.45], neck: false, hdx: 3, hdy: -9, hr: 11, hw: 1, snout: { t: 'round', l: 5, h: 5.5, y: 3 }, nose: '#e58a95', nr: 1.7,
    ear: { t: 'petal', x: -3.5, y: -7, w: 7.5, h: 24, ang: -0.2, farX: 4.5, farA: 0.32, col: '#a8927e', inner: '#f6bcc4', flop: -0.75 },
    puff: { r: 6.5, col: '#ffffff' },
    eye: { x: 0.28, y: -0.15, r: 2.9 }, low: '#f1e7da', whisk: true
  };
  // long-haired pale grey cat with one dark stripe from the head along the back to the tail tip
  SP.kotsz = {
    n: 'Kot szary', names: ['Szaruś', 'Popiel', 'Mruczek', 'Pręgus'], fav: ['mleko', 'ciastko', 'ser'], game: 'bubbles', cat: true, fluffy: true,
    col: '#bcc0c9', head: '#bcc0c9', leg: '#bcc0c9', pad: '#f6bcc4', belly: '#e6e8ee', bl: 44, bh: 24, legH: 9, legW: 5, bx: 0,
    nk: [0.62, -0.45], hdx: 5, hdy: -8, hr: 11.5, hw: 1, snout: { t: 'round', l: 4, h: 5, y: 3.2 }, nose: '#e58a95', nr: 1.7,
    ear: { t: 'point', x: -3, y: -7, w: 9.5, h: 11, ang: -0.12, farX: 6.5, farA: 0.3, col: '#bcc0c9', inner: '#f6bcc4' },
    tail: { c: [[-9, -5], [-22, -6], [-27, -25]], r: 6.6, shape: 'plume', flat: 34, col: '#bcc0c9', n: 14, stripe: '#6b6f7b' },
    eye: { x: 0.32, y: -0.14, r: 2.8 }, iris: '#e3b23c', low: '#eceef2', whisk: true, mark: 'stripe', dark: '#6b6f7b'
  };
  // sleek flame-ginger tabby: slim, a long thin tail curling up, green eyes
  SP.kotr = {
    n: 'Kot rudy', names: ['Płomyk', 'Iskra', 'Miodek', 'Rudzia'], fav: ['mleko', 'jajko', 'ser'], game: 'hide', cat: true,
    col: '#f39a3a', head: '#f39a3a', leg: '#f39a3a', pad: '#f6bcc4', belly: '#ffc98a', bl: 42, bh: 18, legH: 12, legW: 4.3, bx: 0,
    nk: [0.64, -0.45], hdx: 5, hdy: -9, hr: 10.5, hw: 1, snout: { t: 'round', l: 3.8, h: 4.6, y: 3 }, nose: '#e58a95', nr: 1.6,
    ear: { t: 'point', x: -3, y: -6.5, w: 9, h: 11, ang: -0.12, farX: 6.5, farA: 0.3, col: '#f39a3a', inner: '#f6bcc4' },
    tail: { c: [[-9, -2], [-21, -3], [-22, -27]], r: 3.5, shape: 'thin', flat: 34, col: '#f39a3a', n: 14, rings: '#c25e17' },
    eye: { x: 0.32, y: -0.14, r: 2.8 }, iris: '#5cbc4b', low: '#ffd29e', whisk: true, mark: 'tabby', dark: '#c25e17'
  };
  // a brave forest she-cat after Piaskowa Burza (Sandstorm) from "Wojownicy": pale sandy ginger with faint darker
  // stripes, cream chest, green eyes, lean and long-legged, a medium tail with soft rings
  SP.kotp = {
    n: 'Kotka piaskowa', names: ['Piaskowa Burza', 'Piaskunia', 'Burzyczka', 'Wydma'], fav: ['jajko', 'jagody', 'ser'], game: 'catch', cat: true,
    col: '#e9bf86', head: '#e9bf86', leg: '#e9bf86', pad: '#f6bcc4', belly: '#fbe9cc', bl: 43, bh: 19, legH: 12.5, legW: 4.4, bx: 0,
    nk: [0.64, -0.45], hdx: 5, hdy: -9.5, hr: 10.8, hw: 1, snout: { t: 'round', l: 3.9, h: 4.6, y: 3 }, nose: '#e58a95', nr: 1.6,
    ear: { t: 'point', x: -3, y: -6.5, w: 9.5, h: 11.5, ang: -0.14, farX: 6.5, farA: 0.3, col: '#e9bf86', inner: '#f6bcc4' },
    tail: { c: [[-9, -2], [-21, -5], [-26, -24]], r: 4.6, shape: 'thin', flat: 34, col: '#e9bf86', n: 14, rings: '#d39a5a' },
    eye: { x: 0.32, y: -0.14, r: 2.8 }, iris: '#4fb35a', low: '#fbe9cc', whisk: true, mark: 'tabby', dark: '#d6a062'
  };
  var SP_ORDER = ['jez', 'lis', 'fenek', 'wiew', 'borsuk', 'chomik', 'swinka', 'krolik', 'kotsz', 'kotr', 'kotp'];
  var SP_STICKER = { jez: '🦔', lis: '🦊', fenek: '🏜️', wiew: '🐿️', borsuk: '🦡', chomik: '🐹', swinka: '🥕', krolik: '🐰', kotsz: '🐈', kotr: '🐱', kotp: '🌪️' };

  // big animals (a fox with its tail) are drawn a bit smaller at home and on the meadow, so three fit in the room
  var sizeKs = {};
  function sizeK(sp) {
    if (sizeKs[sp] == null) { var G = geo(sp, 2), H = geo('jez', 2); sizeKs[sp] = clamp(Math.pow((H.x1 - H.x0) * -H.top / ((G.x1 - G.x0) * -G.top), 0.75), 0.65, 1.12); }
    return sizeKs[sp];
  }
  function stageOf(gp) { return gp >= GROW_AT[2] ? 2 : gp >= GROW_AT[1] ? 1 : 0; }
  function lvlGp(L) { return L <= 20 ? LVL_GP[Math.max(1, L)] : LVL_GP[20] + (L - 20) * 4; }
  function levelOf(gp) { var L = 1; while (gp >= lvlGp(L + 1)) L++; return L; }
  // ready to grow: the child sees the "Urośnij!" button
  function canGrow(p) { return p.stage < 2 && levelOf(p.gp) >= GROW_LVL[p.stage]; }

  // geometry of a pet (units, feet at y=0, facing right) for drawing, hit tests and anchors
  function geo(sp, stage, pose) {
    var K = STAGES[stage | 0], P = SP[sp] || SP.jez, o;
    if (P.hog) {
      var kb = K.kb, kh = K.kh;
      o = { kb: kb, kh: kh, cx: -2 * kb, cy: -17 * kb, rx: 25 * kb, ry: 20 * kb, hx: 3 * kb + 15 * kh, hy: -14 * kb - 2 * kh, hr: 12 * kh,
        x0: -30 * kb, x1: 3 * kb + 30 * kh, top: Math.min(-45 * kb, -14 * kb - 14 * kh), back: { x: -4 * kb, y: -44 * kb },
        mouth: { x: 3 * kb + 25 * kh, y: -14 * kb + 6 * kh } };
      if (pose === 'belly') {
        // drawHogBelly: feet up, the front face (with its crown of spines) beside the tummy
        o.hx = 19 * kb + 5 * kh; o.hy = -11.5 * kh; o.rot = FRONT_ROT; o.hr = 11 * kh;
        o.top = Math.min(-43 * kb, o.hy - 17 * kh) - 1; o.x1 = o.hx + 18 * kh;
        o.mouth = { x: o.hx - 7 * kh * Math.sin(FRONT_ROT), y: o.hy + 7 * kh * Math.cos(FRONT_ROT) };
      }
      return o;
    }
    var kb2 = K.kb, kh2 = K.kh, rx = P.bl / 2 * kb2, ry = P.bh / 2 * kb2, legH = P.legH * K.kl;
    if (pose === 'sleep') legH = Math.min(legH, 1.5);
    var cx = P.bx * kb2, cy = -(legH + ry);
    var nx = cx + rx * P.nk[0], ny = cy + ry * P.nk[1];
    var hx = nx + P.hdx * kh2, hy = ny + P.hdy * kh2;
    if (pose === 'sleep') { hy += P.hr * kh2 * 0.3; hx += 1; }
    var s = P.snout, tipX = s.t === 'point' ? P.hr * P.hw * 0.8 + s.l : P.hr * 0.55 + s.l;
    var mx = s.t === 'point' ? tipX - s.l * 0.45 : P.hr * 0.55 + s.l * 0.5, my = s.t === 'point' ? s.y + 3.6 : s.y + s.h * 0.75;
    o = { kb: kb2, kh: kh2, cx: cx, cy: cy, rx: rx, ry: ry, nx: nx, ny: ny, hx: hx, hy: hy, hr: P.hr * kh2, legH: legH,
      tipX: tipX, mx: mx, my: my, rot: 0,
      x0: cx - rx - 3,
      x1: hx + tipX * kh2 + 2,
      top: Math.min(hy - (P.hr + P.ear.h * 0.8 - P.ear.y * 0.15) * kh2, hy + kh2 * (P.ear.y - P.ear.h * Math.cos(P.ear.ang + earFlop(P, stage))) - 2.5),
      back: { x: cx - rx * 0.05, y: cy - ry * 0.98 },
      mouth: { x: hx + mx * kh2, y: hy + my * kh2 } };
    if (pose === 'belly') {
      // lying on its back: drawBellyUp draws exactly this geometry
      var bry = ry * 0.92, rot = BELLY_ROT, ll = Math.max(6 * kb2 + 3, legH * 0.8 + 3);
      o.cx = 0; o.ry = bry; o.cy = -bry * 0.98; o.hx = rx * 0.92; o.hy = o.cy - bry * 0.35; o.rot = rot; o.ll = ll;
      var ex = P.ear.x, ey = P.ear.y - P.ear.h;
      o.top = Math.min(o.cy - bry - ll - 3, o.hy + kh2 * (Math.sin(rot) * ex + Math.cos(rot) * ey) - 3, o.hy - P.hr * kh2 - 2);
      o.x1 = o.hx + kh2 * (tipX * Math.cos(rot) + 2) + 2;
      o.x0 = -rx - 3;
      var fr = FRONT_ROT, fc = Math.cos(fr), fs = Math.sin(fr), fe = frontEar(P, stage), er = fe.t === 'round' ? fe.h * 0.95 : fe.t === 'tuft' ? fe.h + 4 : fe.h;
      o.rot = fr; o.hx = rx * 0.9 + P.hr * kh2 * 0.45; o.hy = -P.hr * 1.0 * kh2;
      o.top = Math.min(o.cy - bry - ll - (P.legH < 6 ? 3 : P.legW * Math.max(0.75, kb2) * 0.8 + 2.2), o.hy - P.hr * P.hw * 1.1 * kh2 - 2); o.x1 = o.hx + kh2 * P.hr * 1.05 + 3;   // raised legs end in a round paw
      [-1, 1].forEach(function (sd) {   // both ear tips (mirrored, plus the lean), turned with the head
        var a = sd * fe.ang + (fe.lean || 0), ex2 = sd * fe.x + er * Math.sin(a), ey2 = fe.y - er * Math.cos(a);
        o.top = Math.min(o.top, o.hy + kh2 * (ex2 * fs + ey2 * fc) - 3); o.x1 = Math.max(o.x1, o.hx + kh2 * (ex2 * fc - ey2 * fs) + 3);
      });
      o.mouth = { x: o.hx - kh2 * P.hr * 0.64 * fs, y: o.hy + kh2 * P.hr * 0.64 * fc };   // frontFace: my + 0.24 r
    }
    if (P.puff) {
      o.puff = pose === 'belly' ? { x: o.cx - rx * 0.92, y: o.cy + o.ry * 0.25 } : { x: cx - rx * 0.98, y: cy - ry * 0.12 };
      o.x0 = Math.min(o.x0, o.puff.x - P.puff.r * kb2 * 1.15 - 3);
    }
    if (P.tail) {
      // the tail's real extent (a bushy squirrel tail curls far up and back)
      o.tailBase = pose === 'belly' ? { x: o.cx - rx * 0.9, y: o.cy + o.ry * 0.35 } : P.tail.low ? { x: cx - rx * 0.8, y: cy + ry * 0.35 } : { x: cx - rx * 0.9, y: cy - ry * 0.1 };
      tailPts(P, o, {}, o.tailBase, pose === 'belly').forEach(function (q) { o.x0 = Math.min(o.x0, q.x - q.r * 1.3 - 2.5); o.top = Math.min(o.top, q.y - q.r * 1.3 - 2.5); });
    }
    return o;
  }
  var BELLY_ROT = -0.55;
  function earFlop(P, stage) { return P.ear.flop ? P.ear.flop * [1, 0.35, 0][stage | 0] : 0; }

  // ---------- hedgehog (the Jeżyk w biegu drawing, split into body + face so the young get a big face) ----------
  var APPLE_SPOTS = [262, 236, 290, 212, 316, 249, 276, 224, 303, 196, 256, 284];
  var DIRT = [[-12, -24, 3.4], [6, -9, 2.6], [-6, -5, 2.4], [2, -34, 3], [-20, -20, 2.2], [-17, -13, 2.8]];
  function hogBody(g, st) {
    var wear = st.wear || {}, t = st.t || 0, lp = Math.sin(st.legs || 0) * 4;
    g.fillStyle = '#5a3a22';
    if (st.pose !== 'sleep') {
      g.beginPath(); g.ellipse(-8 + lp, -2, 6, 4, 0, 0, Math.PI * 2); g.fill(); outline(g, 1.6);
      g.beginPath(); g.ellipse(10 - lp, -2, 6, 4, 0, 0, Math.PI * 2); g.fill(); outline(g, 1.6);
    }
    if (wear.neck === 'szalik') { g.save(); g.translate(2, -10); WEAR.szalikTail(g, t); g.restore(); }
    var cx = -2, cy = -17, N = 13, a0 = 160 * Math.PI / 180, a1 = 332 * Math.PI / 180;
    g.beginPath();
    for (var i = 0; i <= N * 2; i++) {
      var a = a0 + (a1 - a0) * i / (N * 2), r = i % 2 ? 28 : 19;
      if (i === 0) g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.lineTo(18, -5); g.quadraticCurveTo(8, 1, -4, 0); g.quadraticCurveTo(-18, -1, -21, -9); g.closePath();
    g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2.2);
    g.beginPath();
    for (var j = 0; j < 9; j++) {
      var b = a0 + 0.2 + (a1 - a0 - 0.5) * j / 8;
      g.moveTo(cx + Math.cos(b) * 10, cy + Math.sin(b) * 10); g.lineTo(cx + Math.cos(b + 0.08) * 19, cy + Math.sin(b + 0.08) * 19);
    }
    g.strokeStyle = '#6b4325'; g.lineWidth = 1.6; g.stroke();
    g.beginPath(); g.ellipse(2, -6, 13, 5, 0, 0, Math.PI); g.fillStyle = '#c8945e'; g.fill();
    for (var k = 0; k < Math.min(st.apples || 0, APPLE_SPOTS.length); k++) {
      var aa = APPLE_SPOTS[k] * Math.PI / 180, ar = k % 2 ? 22 : 25;
      drawApple(g, cx + Math.cos(aa) * ar, cy + Math.sin(aa) * ar + 1, 4.6, k === 0 && st.gold ? '#f5c330' : null);
    }
    var nd = Math.round((st.dirt || 0) * DIRT.length);
    for (var m = 0; m < nd; m++) {
      var dp = DIRT[m];
      g.beginPath(); g.ellipse(dp[0], dp[1], dp[2] * 1.3, dp[2], 0.4, 0, Math.PI * 2);
      g.fillStyle = 'rgba(110,84,52,.75)'; g.fill();
    }
  }
  function hogFacePath(g) {
    g.moveTo(3, -22); g.quadraticCurveTo(14, -27, 22, -18); g.quadraticCurveTo(28, -15, 32, -12);
    g.quadraticCurveTo(28, -7, 20, -6); g.quadraticCurveTo(10, -2, 3, -6); g.quadraticCurveTo(-1, -14, 3, -22); g.closePath();
  }
  function hogFace(g, st, eK) {
    var wear = st.wear || {}, eye = st.eye || 'open', t = st.t || 0;
    g.beginPath(); g.arc(8, -24, 4, 0, Math.PI * 2); g.fillStyle = '#e4b98a'; g.fill(); outline(g, 1.6);
    g.beginPath(); hogFacePath(g); g.fillStyle = '#f0cf9f'; g.fill(); outline(g, 2);
    g.beginPath(); g.arc(31.5, -12.5, 3, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    var blush = eye === 'happy' || eye === 'purr';
    g.beginPath(); g.arc(18, -10, blush ? 3.4 : 2.8, 0, Math.PI * 2); g.fillStyle = 'rgba(255,120,140,' + (blush ? 0.65 : 0.45) + ')'; g.fill();
    if (wear.neck === 'szalik') { g.save(); g.translate(4, -12); g.rotate(-0.25); WEAR.szalik(g); g.restore(); }
    g.save(); g.translate(16.5, -16.5); g.scale(eK, eK);
    drawEye(g, 0, 0, 2.6, eye, isBlink(st), false);
    g.restore();
    drawMouth(g, 26.3, -8.6, st.mouth, 1);
    if (wear.eyes === 'okulary' && eye !== 'closed' && st.pose !== 'belly') { var ge = 1 + 0.3 * (eK - 1); g.save(); g.translate(16.5, -16.5); g.scale(ge, ge); WEAR.okulary(g); g.restore(); }
    if (st.carry) { g.save(); g.translate(31, -6); THING.pilka(g, 4.2); g.restore(); }
  }
  function hogBlanket(g) {
    function sh() { g.beginPath(); g.moveTo(-26, -2); g.quadraticCurveTo(-30, -30, -6, -40); g.quadraticCurveTo(10, -42, 12, -26); g.quadraticCurveTo(14, -10, 10, 0); g.closePath(); }
    sh(); g.fillStyle = '#9fd0f5'; g.fill(); outline(g, 2);
    g.save(); g.clip();
    g.fillStyle = '#ffd6ec'; for (var qx = -30; qx < 16; qx += 12) for (var qy = -44; qy < 2; qy += 12) if (((qx + qy) / 12 | 0) % 2 === 0) g.fillRect(qx, qy, 12, 12);
    g.restore();
    sh(); outline(g, 2);
  }
  function hogHat(g, wear) {
    if (wear.head === 'kokardka') { g.translate(4, -31); g.rotate(-0.15); }
    else { g.translate(10, -30); g.rotate(0.32); }
    WEAR[wear.head](g);
  }
  function drawHog(g, st) {
    var K = STAGES[st.stage | 0], wear = st.wear || {};
    function F() { g.translate(3 * K.kb, -14 * K.kb); g.scale(K.kh, K.kh); g.translate(-3, 14); }
    if (st.pose === 'ball') { g.save(); g.scale(K.kb, K.kb); drawBall(g, st.t * 6); g.restore(); return; }
    if (st.pose === 'belly') { drawHogBelly(g, st, K); return; }
    g.save(); g.scale(K.kb, K.kb); hogBody(g, st); g.restore();
    g.save(); F(); hogFace(g, st, K.ke / K.kh); g.restore();
    if (st.pose === 'sleep') { g.save(); g.scale(K.kb, K.kb); hogBlanket(g); g.restore(); }
    if (wear.head && st.pose !== 'sleep') { g.save(); F(); hogHat(g, wear); g.restore(); }
    if (st.basket != null) drawBackBasket(g, -4 * K.kb, -40 * K.kb, 0, K.kb);
  }
  // lying on its back: spines on the floor, the soft belly up, little feet in the air
  function drawHogBelly(g, st, K) {
    var t = st.t || 0, w = Math.sin(t * 10) * 2.5;
    g.save(); g.scale(K.kb, K.kb);
    var cx = 0, cy = -18, N = 12;
    // feet up
    g.fillStyle = '#5a3a22';
    [[-12, -1], [-4, 1], [5, -1], [13, 1]].forEach(function (f, i) {
      g.beginPath(); g.ellipse(f[0] + (i % 2 ? w : -w) * 0.6, -36 + f[1] * 2, 3.6, 5, (i - 1.5) * 0.25, 0, Math.PI * 2); g.fill(); outline(g, 1.6);
    });
    g.beginPath();
    for (var i = 0; i <= N * 2; i++) {
      var a = 0.05 * Math.PI + 0.9 * Math.PI * i / (N * 2), r = i % 2 ? 22 : 16;
      g.lineTo(cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r);
    }
    g.closePath(); g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2.2);
    g.beginPath(); g.ellipse(cx, cy - 2, 22, 13, 0, 0, Math.PI * 2); g.fillStyle = '#f0cf9f'; g.fill(); outline(g, 2.2);
    g.beginPath(); g.ellipse(cx - 2, cy - 5, 14, 7, 0, 0, Math.PI * 2); g.fillStyle = '#ffe2bd'; g.fill();
    g.restore();
    g.save(); g.translate(19 * K.kb + 5 * K.kh, -11.5 * K.kh); g.rotate(FRONT_ROT); g.scale(K.kh, K.kh);
    // a crown of spines around the top of the face, so the head belongs to the spiny body
    g.beginPath();
    for (var j = 0; j <= 14; j++) { var b = Math.PI * (0.9 + 1.2 * j / 14), br = j % 2 ? 16.5 : 10.5; g.lineTo(Math.cos(b) * br, Math.sin(b) * br); }
    g.closePath(); g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2);
    frontEars(g, frontEar(HOG_FRONT, 0));
    g.beginPath(); headShapeFront(g, HOG_FRONT); g.fillStyle = HOG_FRONT.head; g.fill(); outline(g, 2.2);
    frontFace(g, HOG_FRONT, { t: t, eye: 'happy', mouth: 'open', seed: st.seed }, K.ke / K.kh);
    g.restore();
  }
  // curled up into a spiky ball (tap reaction)
  function drawBall(g, t) {
    var cx = 0, cy = -20, n = 22;
    g.beginPath();
    for (var i = 0; i <= n * 2; i++) {
      var a = i / (n * 2) * Math.PI * 2 + t * 0.5, r = i % 2 ? 27 : 20;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath(); g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2.2);
    g.beginPath(); g.arc(cx + 6, cy + 4, 9, 0, Math.PI * 2); g.fillStyle = '#f0cf9f'; g.fill(); outline(g, 1.8);
    g.beginPath(); g.arc(cx + 12, cy + 6, 2.4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(cx + 5, cy + 1.5, 1.8, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
  }

  // ---------- shared face parts ----------
  function isBlink(st) { var p = (st.t || 0) + (st.seed || 0) * 1.7; return (p % 3.6) > 3.45; }
  function drawEye(g, x, y, r, mode, blink, ring, iris) {
    var lw = Math.max(1.3, r * 0.68);
    if (mode === 'open' || mode === 'sad' || !mode) {
      if (blink) { g.beginPath(); g.moveTo(x - r * 0.95, y); g.quadraticCurveTo(x, y + r * 0.6, x + r * 0.95, y); outline(g, lw); }
      else {
        if (ring) { g.beginPath(); g.arc(x, y, r * 1.45, 0, Math.PI * 2); g.fillStyle = '#fbfbf6'; g.fill(); }
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
        if (iris) {   // cat eyes: coloured iris, tall pupil
          g.beginPath(); g.arc(x, y, r * 0.78, 0, Math.PI * 2); g.fillStyle = iris; g.fill();
          g.beginPath(); g.ellipse(x + r * 0.05, y, r * 0.32, r * 0.62, 0, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
        }
        g.beginPath(); g.arc(x + r * 0.3, y - r * 0.35, r * 0.36, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.arc(x - r * 0.32, y + r * 0.35, r * 0.15, 0, Math.PI * 2); g.fill();
      }
      if (mode === 'sad') { g.beginPath(); g.moveTo(x - r * 1.15, y - r * 1.45); g.lineTo(x + r * 1.15, y - r * 2.3); outline(g, lw * 0.85); }
    } else if (mode === 'happy') {
      g.beginPath(); g.moveTo(x - r * 0.95, y + r * 0.35); g.quadraticCurveTo(x, y - r * 1.25, x + r * 0.95, y + r * 0.35); outline(g, lw);
    } else if (mode === 'tired') {
      // half-closed: the lower half of the eye under a heavy, slightly drooping lid
      if (blink) { g.beginPath(); g.moveTo(x - r * 0.95, y); g.quadraticCurveTo(x, y + r * 0.6, x + r * 0.95, y); outline(g, lw); }
      else {
        g.beginPath(); g.moveTo(x - r, y - r * 0.05); g.arc(x, y - r * 0.05, r, Math.PI, 0, true); g.closePath(); g.fillStyle = iris || INK; g.fill();
        if (iris) { g.beginPath(); g.ellipse(x + r * 0.05, y + r * 0.25, r * 0.3, r * 0.5, 0, 0, Math.PI); g.fillStyle = INK; g.fill(); }
        g.beginPath(); g.arc(x - r * 0.3, y + r * 0.4, r * 0.15, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.moveTo(x - r * 1.15, y - r * 0.2); g.quadraticCurveTo(x, y - r * 0.45, x + r * 1.15, y + r * 0.05); outline(g, lw);
      }
    } else if (mode === 'purr') {
      g.beginPath(); g.moveTo(x - r * 0.95, y - r * 0.1); g.quadraticCurveTo(x, y - r * 0.75, x + r * 0.95, y - r * 0.1); outline(g, lw);
    } else {
      g.beginPath(); g.moveTo(x - r * 0.95, y); g.quadraticCurveTo(x, y + r * 0.8, x + r * 0.95, y); outline(g, lw);
    }
  }
  function drawMouth(g, x, y, mouth, s) {
    s = s || 1;
    if (mouth === 'open' || mouth === 'giggle') {
      g.beginPath(); g.ellipse(x, y + 0.4 * s, 2.4 * s, (mouth === 'giggle' ? 2.6 : 2.1) * s, 0, 0, Math.PI * 2); g.fillStyle = '#b8352a'; g.fill(); outline(g, 1.3);
      g.beginPath(); g.ellipse(x, y + 1.4 * s, 1.3 * s, 0.8 * s, 0, 0, Math.PI * 2); g.fillStyle = '#ff8ca0'; g.fill();
    } else if (mouth === 'frown') {
      g.beginPath(); g.moveTo(x - 2.3 * s, y + 1 * s); g.quadraticCurveTo(x, y - 1 * s, x + 2.3 * s, y + 1 * s); outline(g, 1.4);
    } else if (mouth === 'chew') {
      g.beginPath(); g.moveTo(x - 2.2 * s, y); g.lineTo(x + 2.2 * s, y); outline(g, 1.4);
    } else {
      g.beginPath(); g.moveTo(x - 2.4 * s, y - 0.4 * s); g.quadraticCurveTo(x, y + 1.6 * s, x + 2.4 * s, y - 0.4 * s); outline(g, 1.4);
    }
  }
  function drawBackBasket(g, x, y, rot, k) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(k || 1, k || 1);
    g.beginPath(); g.moveTo(-11, -6); g.lineTo(11, -6); g.lineTo(8, 5); g.lineTo(-8, 5); g.closePath();
    g.fillStyle = '#c98f5a'; g.fill(); outline(g, 1.8);
    g.beginPath(); g.moveTo(-10, -2); g.lineTo(10, -2); g.moveTo(-9, 1.5); g.lineTo(9, 1.5); g.strokeStyle = '#8a5a33'; g.lineWidth = 1.2; g.stroke();
    g.restore();
  }

  // ---------- the parametric drawer ----------
  function earShape(g, e) {
    if (e.t === 'round') { g.moveTo(e.w / 2, -e.h * 0.45); g.arc(0, -e.h * 0.45, e.w / 2, 0, Math.PI * 2); }
    else if (e.t === 'petal') { g.moveTo(e.w / 2, -e.h * 0.5); g.ellipse(0, -e.h * 0.5, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); }
    else if (e.t === 'flap') {
      // a guinea pig's soft ear: a rounded flap whose tip droops to one side
      var m = e.mir ? -1 : 1, w = e.w, h = e.h;
      g.moveTo(m * w * 0.4, 0); g.bezierCurveTo(m * w * 0.62, -h * 0.45, m * w * 0.38, -h, -m * w * 0.08, -h);
      g.bezierCurveTo(-m * w * 0.62, -h, -m * w * 0.8, -h * 0.42, -m * w * 0.52, -h * 0.08); g.quadraticCurveTo(-m * w * 0.3, h * 0.12, m * w * 0.4, 0); g.closePath();
    }
    else {
      // a leaf: rounded sides, a soft tip, and a base that sinks into the head so no flat edge shows
      var b = e.bulge == null ? 0.3 : e.bulge, d = e.root == null ? 3 : e.root;
      g.moveTo(-e.w / 2, d);
      g.bezierCurveTo(-e.w * (0.5 + b * 0.4), -e.h * 0.35, -e.w * b * 0.55, -e.h * 0.88, 0, -e.h);
      g.bezierCurveTo(e.w * b * 0.55, -e.h * 0.88, e.w * (0.5 + b * 0.4), -e.h * 0.35, e.w / 2, d);
      g.closePath();
    }
  }
  // the far ear sits a little further forward and leans forward; the near one leans back (a soft V)
  function drawEar(g, e, far, rot) {
    var fx = e.farX == null ? e.w * 0.5 : e.farX, fa = e.farA == null ? 0.3 : e.farA;
    g.save(); g.translate(e.x + (far ? fx : 0), e.y + (far ? 0.8 : 0)); g.rotate(e.ang + rot + (far ? fa : 0));
    if (far) g.scale(0.94, 0.94);
    g.beginPath(); earShape(g, e); g.fillStyle = far ? shade(e.col, 0.86) : e.col; g.fill();
    g.save(); g.clip();
    if (e.tip) { g.fillStyle = far ? shade(e.tip, 0.9) : e.tip; g.fillRect(-e.w, -e.h * 1.2, e.w * 2, e.h * 0.55); }
    if (!e.noIn && (!far || e.t === 'point')) {
      g.save(); g.translate(0, e.t === 'round' ? -e.h * 0.4 : e.t === 'point' ? -e.h * 0.16 : -e.h * 0.25); g.scale(e.t === 'point' ? 0.56 : 0.55, e.t === 'point' ? (e.tip ? 0.56 : 0.66) : 0.62);
      g.beginPath(); earShape(g, e); g.fillStyle = far ? shade(e.inner, 0.93) : e.inner; g.fill(); g.restore();
    }
    g.restore();
    g.beginPath(); earShape(g, e); outline(g, e.lw || 2);
    if (e.t === 'flap' && !far) { var fm = e.mir ? -1 : 1; g.beginPath(); g.moveTo(fm * e.w * 0.3, -e.h * 0.1); g.quadraticCurveTo(-fm * e.w * 0.05, -e.h * 0.45, -fm * e.w * 0.42, -e.h * 0.3); g.strokeStyle = 'rgba(29,47,111,.4)'; g.lineWidth = 1.2; g.stroke(); }
    if (e.t === 'tuft') {
      g.beginPath(); g.moveTo(-1.8, -e.h + 2.5); g.quadraticCurveTo(-2.6, -e.h - 2, -0.6, -e.h - 4.2); g.quadraticCurveTo(0.2, -e.h - 1.5, 1.8, -e.h - 3.2); g.quadraticCurveTo(1.6, -e.h, 1.6, -e.h + 2.5); g.closePath();
      g.fillStyle = shade(e.col, 0.82); g.fill(); outline(g, 1.4);
    }
    g.restore();
  }
  // tail thickness along its length (0 = at the body, 1 = the tip), per kind of tail
  function tailR(shape, t) {
    if (shape === 'brush') return t < 0.62 ? 0.34 + 0.66 * Math.sin(t / 0.62 * Math.PI / 2) : 0.3 + 0.7 * Math.cos((t - 0.62) / 0.38 * Math.PI / 2);
    if (shape === 'plume') return t < 0.7 ? 0.45 + 0.55 * Math.sin(t / 0.7 * Math.PI / 2) : 0.62 + 0.38 * Math.cos((t - 0.7) / 0.3 * Math.PI / 2);
    if (shape === 'thin') return 1 - 0.18 * t;
    if (shape === 'bushy') return t < 0.6 ? 0.42 + 0.58 * Math.sin(t / 0.6 * Math.PI / 2) : 0.7 + 0.3 * Math.cos((t - 0.6) / 0.4 * Math.PI / 2);
    var r = 0.4 + 0.6 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2);
    return t > 0.88 ? r * (1 - (t - 0.88) * 2) : r;
  }
  function tailPts(P, G, st, base, flat) {
    var T = P.tail, n = T.n || 11, k = Math.pow(G.kb, 0.8), out = [];
    var wag = st.wag || 0, a = Math.sin((st.t || 0) * (2 + 12 * wag) + (st.seed || 0)) * (0.06 + 0.16 * wag), ca = Math.cos(a), sa = Math.sin(a);
    var C = T.c;
    if (flat) {
      // lying on its back: the tail lies flat on the floor, stretched out behind
      var len = T.up ? 36 : Math.max(Math.abs(C[1][0]), Math.abs(C[2][0]), T.flat || 0);
      C = [[-len * 0.35, 1.5], [-len * 0.7, 2.5], [-len, 0.5]];
    }
    function rp(p) { var x = p[0] * k, y = p[1] * k; return [x * ca - y * sa, x * sa + y * ca]; }
    var c1 = rp(C[0]), c2 = rp(C[1]), c3 = rp(C[2]);
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1), u = 1 - t;
      var x = 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * c3[0];
      var y = 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * c3[1];
      out.push({ x: base.x + x, y: base.y + y, r: T.r * k * tailR(T.shape, t), tip: T.tip && t >= T.tipFrom });
    }
    return out;
  }
  // one smooth outline around the tail's spine (instead of a chain of circles)
  function tailPath(g, P, pts) {
    var n = pts.length, L = [], R = [], i;
    for (i = 0; i < n; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, p = pts[i];
      L.push([p.x - dy / d * p.r, p.y + dx / d * p.r]); R.push([p.x + dy / d * p.r, p.y - dx / d * p.r]);
    }
    var e = pts[n - 1], q = pts[n - 2], ex = e.x - q.x, ey = e.y - q.y, ed = Math.hypot(ex, ey) || 1, tk = P.tail.shape === 'brush' ? 1.5 : 1.05;
    var poly = L.concat([[e.x + ex / ed * e.r * tk, e.y + ey / ed * e.r * tk]], R.reverse()), m = poly.length;
    g.moveTo((poly[0][0] + poly[1][0]) / 2, (poly[0][1] + poly[1][1]) / 2);
    for (i = 1; i <= m; i++) { var c = poly[i % m], nx = poly[(i + 1) % m]; g.quadraticCurveTo(c[0], c[1], (c[0] + nx[0]) / 2, (c[1] + nx[1]) / 2); }
    g.closePath();
  }
  function drawTail(g, P, pts) {
    var T = P.tail;
    g.beginPath(); tailPath(g, P, pts);
    g.lineWidth = 4.2; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.fillStyle = T.col; g.fill();
    g.save(); g.clip();
    if (T.tip) { g.beginPath(); pts.forEach(function (p) { if (p.tip) { g.moveTo(p.x + p.r * 1.3, p.y); g.arc(p.x, p.y, p.r * 1.3, 0, Math.PI * 2); } }); g.fillStyle = T.tip; g.fill(); }
    if (T.stripe || T.rings) {
      g.beginPath();
      if (T.stripe) { pts.forEach(function (p, j) { if (j) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); g.lineWidth = T.r * 0.5 * Math.max(0.6, pts[Math.floor(pts.length / 2)].r / T.r); g.strokeStyle = T.stripe; }
      else {
        for (var q = 2; q < pts.length - 1; q += 2) { var a = pts[q - 1], b = pts[q + 1], nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1; g.moveTo(pts[q].x + nx / nl * pts[q].r * 1.2, pts[q].y + ny / nl * pts[q].r * 1.2); g.lineTo(pts[q].x - nx / nl * pts[q].r * 1.2, pts[q].y - ny / nl * pts[q].r * 1.2); }
        g.lineWidth = T.r * 0.5; g.strokeStyle = T.rings;
      }
      g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    }
    g.restore();
    if (T.shape !== 'thin') {
      // a few fur strokes that follow the tail
      g.beginPath();
      for (var i = 2; i < pts.length - 2; i += 3) { var p = pts[i], n2 = pts[i + 1], ux = n2.x - p.x, uy = n2.y - p.y, ul = Math.hypot(ux, uy) || 1; g.moveTo(p.x - ux / ul * p.r * 0.3, p.y - uy / ul * p.r * 0.3); g.lineTo(p.x + ux / ul * p.r * 0.3, p.y + uy / ul * p.r * 0.3); }
      g.strokeStyle = 'rgba(29,47,111,.22)'; g.lineWidth = 1.2; g.lineCap = 'round'; g.stroke();
    }
  }
  // a limb with a paw: o.paw 1 = a foot on the floor pointing forward, 2 = a round paw in the air;
  // o.bend bows the limb backwards (a hind leg), o.sock paints the lower half and the paw
  function leg(g, x0, y0, x1, y1, w, col, o) {
    o = o || {};
    var mx = (x0 + x1) / 2 - (o.bend || 0), my = (y0 + y1) / 2, pw = o.paw || 0;
    function limb(half) {
      g.beginPath();
      if (!half) { g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); }
      else { g.moveTo(0.25 * x0 + 0.5 * mx + 0.25 * x1, 0.25 * y0 + 0.5 * my + 0.25 * y1); g.quadraticCurveTo((mx + x1) / 2, (my + y1) / 2, x1, y1); }
    }
    function paw() {
      g.beginPath();
      if (pw === 1) g.ellipse(x1 + w * 0.42, y1 + w * 0.02, w * 0.86, w * 0.52, 0, 0, Math.PI * 2);
      else g.ellipse(x1, y1, w * 0.7, w * 0.78, Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, 0, Math.PI * 2);
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    limb(); g.lineWidth = w + 3.6; g.strokeStyle = INK; g.stroke();
    if (pw) { paw(); g.lineWidth = 3.6; g.strokeStyle = INK; g.stroke(); }
    limb(); g.lineWidth = w; g.strokeStyle = col; g.stroke();
    if (o.sock) { limb(1); g.strokeStyle = o.sock; g.stroke(); }
    if (pw) { paw(); g.fillStyle = o.sock || col; g.fill(); }
    if (pw === 2 && o.pad) { g.beginPath(); g.arc(x1, y1, w * 0.36, 0, Math.PI * 2); g.fillStyle = o.pad; g.fill(); }
  }
  // a soft rounded lobe of fur between two points on an outline (k: how far it bulges, along the normal)
  function tuft(g, ax, ay, bx, by, k) {
    var dx = bx - ax, dy = by - ay, nx = -dy * k, ny = dx * k;
    g.moveTo(ax, ay); g.bezierCurveTo(ax + nx * 1.2 + dx * 0.1, ay + ny * 1.2 + dy * 0.1, bx + nx * 1.1 + dx * 0.1, by + ny * 1.1 + dy * 0.1, bx, by);
  }
  // ---------- belly-up: the pet rolls its head to look at you, so the face is drawn from the front ----------
  var FRONT_ROT = 0.3;   // the head is lifted towards you, tilted a little away from the paws
  var HOG_FRONT = { hr: 11, hw: 1, head: '#f0cf9f', low: '#f8e2bf', nose: INK, nr: 2.6, snout: { t: 'point' }, eye: { r: 2.6 },
    ear: { t: 'round', x: 0, y: -8, w: 7.5, h: 6.5, ang: 0, col: '#e4b98a', inner: '#f6dcb8' } };
  function frontEar(P, stage) {
    var e = P.ear, r = P.hr, o = {}; for (var k in e) o[k] = e[k];
    if (e.t === 'round') { o.x = r * 0.66; o.y = -r * 0.6; o.ang = 0.5; }
    else if (e.t === 'flap') { o.x = r * P.hw * 0.65; o.y = -r * 0.7; o.ang = 1.1; o.h = e.h * 1.15; o.mir = true; }
    else if (e.t === 'petal') { o.x = r * 0.3; o.y = -r * 0.72; o.ang = 0.22 + Math.abs(earFlop(P, stage)) * 0.6; o.lean = -FRONT_ROT * 0.8; }   // long ears hang with gravity, not with the tilted head
    else { o.x = r * 0.5; o.y = -r * 0.6; o.ang = e.w > 13 ? 0.55 : 0.32; }
    return o;
  }
  function frontEars(g, fe) { [-1, 1].forEach(function (s) { g.save(); g.scale(s, 1); drawEar(g, fe, false, s * (fe.lean || 0)); g.restore(); }); }
  function headShapeFront(g, P) {
    var rx = P.hr * P.hw * 1.06, ry = P.hr * 0.96;
    g.moveTo(rx, 0); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    if (P.chub) [-1, 1].forEach(function (s) { g.moveTo(s * rx * 0.58 + P.chub.r * 0.85, ry * 0.42); g.arc(s * rx * 0.58, ry * 0.42, P.chub.r * 0.85, 0, Math.PI * 2); });
    // long-haired: soft fluffy cheeks, part of the outline
    if (P.fluffy) [-1, 1].forEach(function (s) { for (var i = 0; i < 2; i++) { var a = 0.15 + i * 0.5, b = a + 0.5; tuft(g, s * Math.cos(a) * rx * 0.97, Math.sin(a) * ry * 0.97, s * Math.cos(b) * rx * 0.97, Math.sin(b) * ry * 0.97, -0.24 * s); } });
  }
  function frontFace(g, P, st, eyeK) {
    var r = P.hr, rx = r * P.hw * 1.06, ry = r * 0.96, eye = st.eye || 'open', pt = P.snout.t === 'point', my = r * 0.4;
    eyeK = Math.min(eyeK, 1.3);   // two big baby eyes side by side would collide
    g.save(); g.beginPath(); headShapeFront(g, P); g.clip();
    if (P.low) { g.beginPath(); g.ellipse(0, r * 0.66, rx * 0.98, r * 0.56, 0, 0, Math.PI * 2); g.fillStyle = P.low; g.fill(); }
    if (P.mark === 'badger') {
      g.beginPath();
      [-1, 1].forEach(function (s) { g.moveTo(s * r * 0.14, r * 0.3); g.quadraticCurveTo(s * r * 0.2, -r * 0.5, s * r * 0.32, -r * 1.1); g.lineTo(s * r * 0.92, -r * 1.1); g.quadraticCurveTo(s * r * 0.85, -r * 0.1, s * r * 0.4, r * 0.38); g.closePath(); });
      g.fillStyle = '#2d2d39'; g.fill();
    }
    if (P.mark === 'guinea') { g.beginPath(); g.arc(-r * 0.55, -r * 0.3, r * 0.82, 0, Math.PI * 2); g.fillStyle = P.p1; g.fill(); }
    if (P.mark === 'stripe') { g.beginPath(); g.ellipse(0, -r * 0.88, r * 0.5, r * 0.34, 0, 0, Math.PI * 2); g.fillStyle = P.dark; g.fill(); }
    if (P.mark === 'tabby') {
      g.beginPath();
      [-0.24, 0, 0.24].forEach(function (f) { g.moveTo(f * r, -r * 0.96); g.lineTo(f * r * 0.7, -r * 0.6); });
      [-1, 1].forEach(function (s) { g.moveTo(s * r * 1.05, r * 0.02); g.lineTo(s * r * 0.7, r * 0.1); g.moveTo(s * r * 1.0, r * 0.3); g.lineTo(s * r * 0.72, r * 0.3); });
      g.strokeStyle = P.dark; g.lineWidth = r * 0.13; g.lineCap = 'round'; g.stroke();
    }
    g.restore();
    if (P.chub) [-1, 1].forEach(function (s) { g.beginPath(); g.arc(s * rx * 0.58, ry * 0.42, P.chub.r * 0.85, 0, Math.PI * 2); g.fillStyle = P.chub.col; g.fill(); });
    // blush, eyes, then a small muzzle low on the face: nose on top, mouth under it, whiskers to the sides (kept apart so a baby's face stays clear)
    var blush = eye === 'happy' || eye === 'purr';
    [-1, 1].forEach(function (s) {
      g.beginPath(); g.arc(s * r * 0.7, r * 0.3, r * 0.17, 0, Math.PI * 2); g.fillStyle = 'rgba(255,120,140,' + (blush ? 0.6 : 0.38) + ')'; g.fill();
      drawEye(g, s * r * 0.42, -r * 0.12, P.eye.r * eyeK, eye, isBlink(st), P.ring, P.iris);
    });
    g.beginPath(); g.ellipse(0, my + r * 0.08, r * (pt ? 0.42 : 0.38), r * (pt ? 0.34 : 0.3), 0, 0, Math.PI * 2); g.fillStyle = P.low || shade(P.head, 1.12); g.fill();
    var ny = my - r * 0.12, nr = P.nr * 0.85;
    if (pt) { g.beginPath(); g.ellipse(0, ny, nr * 1.25, nr * 0.95, 0, 0, Math.PI * 2); g.fillStyle = P.nose; g.fill(); }
    else { g.beginPath(); g.moveTo(-nr, ny - nr * 0.6); g.lineTo(nr, ny - nr * 0.6); g.lineTo(0, ny + nr * 0.8); g.closePath(); g.fillStyle = P.nose; g.fill(); outline(g, 1); }
    drawMouth(g, 0, my + r * 0.24, st.mouth, r / 14);
    if (P.whisk) {
      g.beginPath();
      [-1, 1].forEach(function (s) { var wx = s * r * 0.42, wy = my + r * 0.12; g.moveTo(wx, wy); g.lineTo(wx + s * r * 0.55, wy - r * 0.08); g.moveTo(wx, wy + r * 0.1); g.lineTo(wx + s * r * 0.55, wy + r * 0.2); });
      g.strokeStyle = 'rgba(29,47,111,.45)'; g.lineWidth = 0.9; g.stroke();
    }
  }
  function headShape(g, P) {
    var r = P.hr, s = P.snout;
    g.moveTo(r * P.hw, 0); g.ellipse(0, 0, r * P.hw, r, 0, 0, Math.PI * 2);
    if (s.t === 'point') {
      g.moveTo(r * 0.1, -r * 0.55); g.quadraticCurveTo(r * 0.85, -r * 0.5 + s.y * 0.3, r * P.hw * 0.8 + s.l, s.y);
      g.quadraticCurveTo(r * 0.8 + s.l * 0.4, r * 0.55 + s.y * 0.4, r * 0.05, r * 0.7); g.closePath();
    } else { g.moveTo(r * 0.55 + s.l, s.y); g.ellipse(r * 0.55, s.y, s.l, s.h, 0, 0, Math.PI * 2); }
    if (P.chub) { g.moveTo(P.chub.x + P.chub.r, P.chub.y); g.arc(P.chub.x, P.chub.y, P.chub.r, 0, Math.PI * 2); }
  }
  function drawPuff(g, P, G) {
    var c = G.puff, r = P.puff.r * Math.max(0.75, G.kb);
    g.beginPath();
    for (var i = 0; i <= 18; i++) { var a = i / 18 * Math.PI * 2, rr2 = r * (i % 2 ? 0.88 : 1.08); if (i) g.lineTo(c.x + Math.cos(a) * rr2, c.y + Math.sin(a) * rr2); else g.moveTo(c.x + rr2, c.y); }
    g.closePath(); g.fillStyle = P.puff.col; g.fill(); outline(g, 2);
  }
  function headFeatures(g, P, G, st, eyeK) {
    var r = P.hr, s = P.snout, eye = st.eye || 'open';
    // markings (clipped to the head)
    g.save(); g.beginPath(); headShape(g, P); g.clip();
    if (P.low) { g.beginPath(); g.ellipse(r * 0.75, r * 0.8, r * 1.15, r * 0.52, -0.12, 0, Math.PI * 2); g.fillStyle = P.low; g.fill(); }
    if (P.mark === 'badger') {
      g.beginPath(); g.moveTo(-r * 1.2, -r * 0.62); g.quadraticCurveTo(-r * 0.2, -r * 0.75, r * 0.5, -r * 0.42); g.lineTo(G.tipX - 3, s.y - 1.2);
      g.lineTo(G.tipX - 4, s.y + 1.6); g.quadraticCurveTo(r * 0.4, r * 0.35, -r * 1.2, r * 0.25); g.closePath();
      g.fillStyle = '#2d2d39'; g.fill();
    }
    if (P.mark === 'guinea') { g.beginPath(); g.arc(-r * 0.15, -r * 0.45, r * 0.85, 0, Math.PI * 2); g.fillStyle = P.p1; g.fill(); }
    if (P.mark === 'stripe') { g.beginPath(); g.ellipse(-r * 0.55, -r * 0.92, r * 0.8, r * 0.3, 0.25, 0, Math.PI * 2); g.fillStyle = P.dark; g.fill(); }
    if (P.mark === 'tabby') {
      // the forehead "M" and a cheek stripe
      g.beginPath(); g.moveTo(-r * 0.05, -r * 0.98); g.lineTo(r * 0.12, -r * 0.62); g.moveTo(r * 0.3, -r * 0.95); g.lineTo(r * 0.36, -r * 0.62); g.moveTo(-r * 0.4, -r * 0.9); g.lineTo(-r * 0.16, -r * 0.58);
      g.moveTo(-r * 0.75, r * 0.05); g.quadraticCurveTo(-r * 0.4, -r * 0.05, -r * 0.15, r * 0.12);
      g.strokeStyle = P.dark; g.lineWidth = r * 0.13; g.lineCap = 'round'; g.stroke();
    }
    g.restore();
    if (P.fluffy) {
      // long-haired: a fluffy ruff along the back of the cheeks
      g.beginPath(); for (var fi = 0; fi < 2; fi++) { var fa = 1.95 + fi * 0.55; tuft(g, Math.cos(fa) * r * 0.95, Math.sin(fa) * r * 0.95, Math.cos(fa + 0.55) * r * 0.95, Math.sin(fa + 0.55) * r * 0.95, -0.26); }
      g.fillStyle = P.head; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    }
    if (P.chub) {
      g.beginPath(); g.arc(P.chub.x, P.chub.y, P.chub.r, 0, Math.PI * 2); g.fillStyle = P.chub.col; g.fill();
      g.beginPath(); g.arc(P.chub.x, P.chub.y, P.chub.r, Math.PI * 1.05, Math.PI * 1.75); g.strokeStyle = 'rgba(29,47,111,.45)'; g.lineWidth = 1.3; g.stroke();
    }
    if (P.ear.front) drawEar(g, P.ear, false, st.earRot || 0);
    // whiskers
    if (P.whisk) {
      var wx = r * 0.55 + s.l * 0.7, wy = s.y + 0.5;
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 7, wy - 2); g.moveTo(wx, wy + 1); g.lineTo(wx + 7, wy + 2.5); g.moveTo(wx - 1, wy + 1.5); g.lineTo(wx + 5, wy + 5);
      g.strokeStyle = 'rgba(29,47,111,.45)'; g.lineWidth = 0.9; g.stroke();
    }
    // cheek
    var blush = eye === 'happy' || eye === 'purr';
    g.beginPath(); g.arc(r * (P.chub ? 0.3 : 0.12), r * (P.chub ? 0.42 : 0.4), r * 0.2, 0, Math.PI * 2); g.fillStyle = 'rgba(255,120,140,' + (blush ? 0.6 : 0.38) + ')'; g.fill();
    // nose
    if (s.t === 'point') { g.beginPath(); g.ellipse(G.tipX - 0.6, s.y - 0.3, P.nr * 1.1, P.nr * 0.9, 0, 0, Math.PI * 2); g.fillStyle = P.nose; g.fill(); }
    else {
      var nx = r * 0.55 + s.l * 0.85, ny = s.y - s.h * 0.3 + (P.twitch ? Math.sin((st.t || 0) * 17) * (Math.sin((st.t || 0) * 1.3) > 0.2 ? 0.45 : 0) : 0);
      g.beginPath(); g.moveTo(nx - P.nr, ny - P.nr * 0.6); g.lineTo(nx + P.nr * 0.9, ny - P.nr * 0.6); g.lineTo(nx, ny + P.nr * 0.8); g.closePath();
      g.fillStyle = P.nose; g.fill(); outline(g, 1);
    }
    drawMouth(g, G.mx, G.my, st.mouth, P.hr / 12);
    // eye
    drawEye(g, P.eye.x * r, P.eye.y * r, P.eye.r * eyeK, eye, isBlink(st), P.ring, P.iris);
    if (st.carry) { g.save(); g.translate(G.mx + 1, G.my + 2.5); THING.pilka(g, 4.6); g.restore(); }
  }
  function headWear(g, P, st, eyeK) {
    var w = st.wear || {}, r = P.hr, sc = r / 12;
    if (w.eyes === 'okulary' && st.eye !== 'closed') {
      g.save(); g.translate(P.eye.x * r, P.eye.y * r); var es = P.eye.r / 2.6 * (0.72 + 0.25 * (eyeK - 1)); g.scale(es, es); WEAR.okulary(g); g.restore();
    }
    if (w.head) {
      g.save();
      if (w.head === 'kokardka') { g.translate(P.ear.t === 'flap' ? r * 0.3 : -r * 0.3, -r * 0.9); g.rotate(-0.2); g.scale(sc * 0.7, sc * 0.7); }   // not on top of a guinea pig's ear
      else { g.translate(r * 0.1, -r * 0.82); g.rotate(0.18); g.scale(sc * 0.78, sc * 0.78); }
      WEAR[w.head](g); g.restore();
    }
  }
  function drawCritter(g, sp, st) {
    var P = SP[sp];
    if (!P || P.hog) { drawHog(g, st); return; }
    var G = geo(sp, st.stage | 0, st.pose), K = STAGES[st.stage | 0], eyeK = K.ke / K.kh;
    if (st.pose === 'belly') { drawBellyUp(g, P, G, st, eyeK); return; }
    var sleep = st.pose === 'sleep', t = st.t || 0, ph = st.legs || 0, sw = Math.sin(ph) * 3 * G.kb;
    var hrot = (sleep ? 0.12 : 0) + (st.headRot || 0);
    function HT() { g.translate(G.hx, G.hy); g.rotate(hrot); g.scale(G.kh, G.kh); }
    var legTop = G.cy + G.ry * 0.25, lw = P.legW * Math.max(0.75, G.kb), lx0 = G.cx - G.rx * 0.55, lx1 = G.cx + G.rx * 0.5;
    var fy = -lw / 2 + 0.5, farCol = shade(P.leg, 0.78), farSock = P.sock ? shade(P.sock, 0.78) : null, bend = G.legH > 6 ? lw * 0.75 : 0;
    // far legs + tail (behind)
    var fo = lw * 1.25;
    if (!sleep) {
      leg(g, lx0 + fo, legTop, lx0 + fo + sw, fy - 1, lw, farCol, { paw: P.hind ? 0 : 1, bend: bend, sock: farSock }); leg(g, lx1 + fo, legTop, lx1 + fo - sw, fy - 1, lw, farCol, { paw: 1, sock: farSock });
      if (P.hind) { g.beginPath(); g.ellipse(lx0 + fo + 2 * G.kb + sw, -3.4 * G.kb, 7.5 * G.kb, 2.8 * G.kb, 0, 0, Math.PI * 2); g.fillStyle = farCol; g.fill(); outline(g, 1.8); }
    }
    var tp = null;
    if (P.tail) { tp = tailPts(P, G, st, G.tailBase, false); drawTail(g, P, tp); }
    if (P.puff) drawPuff(g, P, G);
    // ears (behind the head)
    var ef = earFlop(P, st.stage);
    g.save(); HT();
    drawEar(g, P.ear, true, ef);
    if (!P.ear.front) drawEar(g, P.ear, false, ef + (st.earRot || 0));
    g.restore();
    if (st.wear && st.wear.neck === 'szalik') { g.save(); var sa = scarfAt(P, G); g.translate(sa.x, sa.y); g.rotate(sa.a); g.scale(G.kh * 0.72, G.kh * 0.72); g.translate(-2, 2); WEAR.szalikTail(g, t); g.restore(); }
    // near legs
    if (!sleep) {
      leg(g, lx0, legTop, lx0 - sw, fy, lw, P.leg, { paw: P.hind ? 0 : 1, bend: bend, sock: P.sock });
      if (P.hind) { g.beginPath(); g.ellipse(lx0 + 2 * G.kb - sw, -2.6 * G.kb, 8 * G.kb, 3 * G.kb, 0, 0, Math.PI * 2); g.fillStyle = P.leg; g.fill(); outline(g, 1.8); }
      leg(g, lx1, legTop, lx1 + sw, fy, lw, P.leg, { paw: 1, sock: P.sock });
      if (st.wave != null) { var wa = -1.2 + Math.sin(st.wave) * 0.5; leg(g, G.nx, G.ny + G.ry * 0.3, G.nx + Math.cos(wa) * 14 * G.kb, G.ny + G.ry * 0.3 + Math.sin(wa) * 14 * G.kb, lw, P.leg, { paw: 2, sock: P.sock, pad: P.pad }); }
    } else {
      g.beginPath(); g.ellipse(lx1 + 4 * G.kb, -2, 5 * G.kb, 2.6 * G.kb, 0, 0, Math.PI * 2); g.fillStyle = P.leg; g.fill(); outline(g, 1.6);
    }
    // one silhouette: stroke the union of body + neck + head, then fill the parts
    var neck = P.neck !== false;
    var ndx = G.hx - G.nx, ndy = G.hy - G.ny, nlen = Math.hypot(ndx, ndy), na = Math.atan2(ndy, ndx);
    function neckPath() { g.moveTo(G.nx + ndx / 2 + Math.cos(na) * (nlen / 2 + 3), G.ny + ndy / 2 + Math.sin(na) * (nlen / 2 + 3)); g.ellipse(G.nx + ndx / 2, G.ny + ndy / 2, nlen / 2 + 3, P.hr * G.kh * 0.62, na, 0, Math.PI * 2); }
    g.beginPath();
    g.moveTo(G.cx + G.rx, G.cy); g.ellipse(G.cx, G.cy, G.rx, G.ry, 0, 0, Math.PI * 2);
    if (neck) neckPath();
    g.save(); HT(); headShape(g, P); g.restore();
    // long-haired: soft fur hanging under the tummy, one outline with the body (the legs come out from under it)
    function fluffPath() { for (var fu = 0; fu < 3; fu++) { var a0 = Math.PI * (0.28 + fu * 0.15), a2 = a0 + Math.PI * 0.15; tuft(g, G.cx + Math.cos(a0) * G.rx * 0.97, G.cy + Math.sin(a0) * G.ry * 0.97, G.cx + Math.cos(a2) * G.rx * 0.97, G.cy + Math.sin(a2) * G.ry * 0.97, -0.25); } }
    if (P.fluffy && !sleep) fluffPath();
    g.lineWidth = 4.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.ellipse(G.cx, G.cy, G.rx, G.ry, 0, 0, Math.PI * 2); g.fillStyle = P.col; g.fill();
    if (neck) { g.beginPath(); neckPath(); g.fill(); }
    // body markings
    g.save(); g.beginPath(); g.ellipse(G.cx, G.cy, G.rx, G.ry, 0, 0, Math.PI * 2); if (neck) neckPath(); g.clip();
    if (P.belly) { g.beginPath(); g.ellipse(G.cx + G.rx * 0.08, G.cy + G.ry * (P.bigBelly ? 0.75 : 0.95), G.rx * (P.bigBelly ? 0.95 : 0.85), G.ry * (P.bigBelly ? 0.7 : 0.55), 0, 0, Math.PI * 2); g.fillStyle = P.belly; g.fill(); }
    if (P.chest) { g.beginPath(); g.ellipse(G.nx + 2 * G.kb, G.ny + G.ry * 0.75, G.rx * 0.32, G.ry * 0.95, -0.35, 0, Math.PI * 2); g.fillStyle = P.chest; g.fill(); }
    if (P.mark === 'guinea') {
      g.beginPath(); g.ellipse(G.cx + G.rx * 0.12, G.cy - G.ry * 0.55, G.rx * 0.42, G.ry * 0.6, 0, 0, Math.PI * 2); g.fillStyle = P.p1; g.fill();
      g.beginPath(); g.ellipse(G.cx - G.rx * 0.78, G.cy - G.ry * 0.1, G.rx * 0.45, G.ry * 0.95, 0, 0, Math.PI * 2); g.fillStyle = P.p2; g.fill();
    }
    if (P.mark === 'badger') { g.beginPath(); g.ellipse(G.cx - G.rx * 0.1, G.cy - G.ry * 1.05, G.rx * 0.9, G.ry * 0.45, 0, 0, Math.PI * 2); g.fillStyle = shade(P.col, 0.85); g.fill(); }
    if (P.mark === 'stripe') {
      // one dark stripe along the back and up the neck
      g.beginPath(); g.moveTo(G.cx - G.rx * 1.05, G.cy - G.ry * 0.62); g.quadraticCurveTo(G.cx, G.cy - G.ry * 1.25, G.cx + G.rx * 0.7, G.cy - G.ry * 0.85);
      if (neck) g.lineTo(G.hx - G.hr * 0.55, G.hy - G.hr * 0.45);
      g.strokeStyle = P.dark; g.lineWidth = G.ry * 0.42; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    }
    if (P.mark === 'tabby') {
      g.beginPath();
      [-0.62, -0.3, 0.02, 0.34].forEach(function (f) { var x = G.cx + G.rx * f; g.moveTo(x - G.rx * 0.08, G.cy - G.ry * 1.05); g.quadraticCurveTo(x + G.rx * 0.07, G.cy - G.ry * 0.5, x - G.rx * 0.02, G.cy + G.ry * 0.05); });
      g.strokeStyle = P.dark; g.lineWidth = Math.max(1.6, G.ry * 0.17); g.lineCap = 'round'; g.stroke();
    }
    if (P.haunch) { g.beginPath(); g.arc(lx0 + G.rx * 0.06, G.cy + G.ry * 0.3, G.ry * 0.62, Math.PI * 1.12, Math.PI * 1.82); g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineWidth = 1.5; g.lineCap = 'round'; g.stroke(); }
    if (P.hind) { g.beginPath(); g.arc(G.cx - G.rx * 0.42, G.cy + G.ry * 0.28, G.ry * 0.62, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = 'rgba(29,47,111,.45)'; g.lineWidth = 1.6; g.stroke(); }
    var nd = Math.round((st.dirt || 0) * 6);
    for (var m = 0; m < nd; m++) {
      var dp = [[-0.4, -0.3, 3.2], [0.2, -0.55, 2.6], [-0.1, 0.2, 2.4], [0.45, -0.1, 2.2], [-0.7, 0.05, 2.8], [0.05, -0.2, 3]][m];
      g.beginPath(); g.ellipse(G.cx + dp[0] * G.rx, G.cy + dp[1] * G.ry, dp[2] * 1.3 * G.kb, dp[2] * G.kb, 0.4, 0, Math.PI * 2); g.fillStyle = 'rgba(110,84,52,.7)'; g.fill();
    }
    g.restore();
    if (P.fluffy && !sleep) { g.beginPath(); fluffPath(); g.fillStyle = P.belly || P.col; g.fill(); }
    if (sleep) drawBlanket(g, G);
    // head
    g.save(); HT();
    g.beginPath(); headShape(g, P); g.fillStyle = P.head; g.fill();
    headFeatures(g, P, G, st, eyeK);
    g.restore();
    if (st.wear && st.wear.neck === 'szalik') { g.save(); var sb = scarfAt(P, G); g.translate(sb.x, sb.y); g.rotate(sb.a); g.scale(G.kh * 0.72, G.kh * 0.72); WEAR.szalik(g); g.restore(); }
    if (!sleep) { g.save(); HT(); headWear(g, P, st, eyeK); g.restore(); }
    if (st.basket != null) drawBackBasket(g, G.back.x, G.back.y - 3 * G.kb, 0, Math.max(0.7, G.kb));
  }
  function scarfAt(P, G) {
    if (P.neck === false) return { x: G.hx - G.hr * 0.75, y: G.hy + G.hr * 0.55, a: -0.35 };
    var a = Math.atan2(G.hy - G.ny, G.hx - G.nx);
    return { x: G.nx + (G.hx - G.nx) * 0.55, y: G.ny + (G.hy - G.ny) * 0.55, a: a };
  }
  function drawBlanket(g, G) {
    var cx = G.cx, cy = G.cy, rx = G.rx, ry = G.ry;
    function sh() { g.beginPath(); g.moveTo(cx - rx * 1.15, 0); g.quadraticCurveTo(cx - rx * 1.3, cy - ry * 1.55, cx - rx * 0.05, cy - ry * 1.3); g.quadraticCurveTo(cx + rx * 0.7, cy - ry * 1.15, cx + rx * 0.62, 0); g.closePath(); }
    sh(); g.fillStyle = '#9fd0f5'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#ffd6ec';
    var q = Math.max(8, rx * 0.4);
    for (var qx = cx - rx * 1.4; qx < cx + rx; qx += q) for (var qy = cy - ry * 1.6; qy < 2; qy += q) if ((Math.round((qx - cx) / q) + Math.round(qy / q)) % 2 === 0) g.fillRect(qx, qy, q, q);
    g.restore();
    sh(); outline(g, 2);
  }
  // lying on its back, belly up, paws in the air
  function drawBellyUp(g, P, G, st, eyeK) {
    var t = st.t || 0, rx = G.rx, ry = G.ry, cy = G.cy, cx = G.cx, w = Math.sin(t * 9) * 3 * G.kb;
    var hx = G.hx, hy = G.hy, rot = G.rot;
    function HT() { g.translate(hx, hy); g.rotate(rot); g.scale(G.kh, G.kh); }
    if (P.tail) { var tp = tailPts(P, G, st, G.tailBase, true); drawTail(g, P, tp); }
    var lw = P.legW * Math.max(0.75, G.kb), ll = G.ll;
    [[-0.5, -1, 0.82], [0.4, 1, 0.82], [-0.3, -1, 1], [0.55, 1, 1]].forEach(function (L, i) {
      var x0 = cx + rx * L[0], y0 = cy - ry * 0.4, dx = L[1] * ll * 0.45 + (i % 2 ? w : -w), col = L[2] < 1 ? shade(P.leg, 0.8) : P.leg;
      if (P.legH < 6) {
        // hamster, guinea pig: tiny round paws waving just above the tummy (long sticks would look like ears)
        var top = cy - ry * Math.sqrt(Math.max(0, 1 - L[0] * L[0])), pr = lw * (P.hind ? 0.85 : 0.62);
        var px = x0 + dx * 0.3, py = top - pr * 0.95;
        g.beginPath(); g.ellipse(px, py, pr, pr * 1.2, L[1] * 0.35, 0, Math.PI * 2); g.fillStyle = col; g.fill(); outline(g, 1.8);
        if (P.pad) { g.beginPath(); g.ellipse(px, py - pr * 0.2, pr * 0.5, pr * 0.58, L[1] * 0.35, 0, Math.PI * 2); g.fillStyle = L[2] < 1 ? shade(P.pad, 0.85) : P.pad; g.fill(); }   // a pad, so it reads as a paw
      } else leg(g, x0, y0, x0 + dx, cy - ry - ll, lw, col, { paw: 2, sock: P.sock ? (L[2] < 1 ? shade(P.sock, 0.8) : P.sock) : null, pad: P.pad });
    });
    var fe = frontEar(P, st.stage);
    g.save(); HT(); frontEars(g, fe); g.restore();
    if (P.puff) drawPuff(g, P, G);
    g.beginPath(); g.moveTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.save(); HT(); headShapeFront(g, P); g.restore();
    g.lineWidth = 4.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = P.col; g.fill();
    g.save(); g.clip();
    var bc = P.belly || P.chest || P.low || shade(P.col, 1.25);
    g.beginPath(); g.ellipse(cx, cy - ry * 0.7, rx * 0.85, ry * 0.75, 0, 0, Math.PI * 2); g.fillStyle = bc; g.fill();
    if (P.mark === 'guinea') { g.beginPath(); g.ellipse(cx - rx * 0.75, cy + ry * 0.2, rx * 0.4, ry * 0.8, 0, 0, Math.PI * 2); g.fillStyle = P.p2; g.fill(); }
    g.beginPath(); g.ellipse(cx - rx * 0.1, cy - ry * 0.85, rx * 0.4, ry * 0.25, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
    g.restore();
    g.save(); HT();
    g.beginPath(); headShapeFront(g, P); g.fillStyle = P.head; g.fill();
    frontFace(g, P, { t: t, eye: st.eye || 'happy', mouth: st.mouth || 'giggle', seed: st.seed }, eyeK);
    g.restore();
  }

  // ---------- food, wardrobe, mini-games ----------
  var FOODS = [
    { k: 'jablko',    n: 'Jabłko',     price: 10, food: 30 },
    { k: 'marchewka', n: 'Marchewka',  price: 10, food: 30 },
    { k: 'salata',    n: 'Sałata',     price: 12, food: 32 },
    { k: 'mleko',     n: 'Miseczka mleka', price: 12, food: 34 },
    { k: 'ziarenka',  n: 'Ziarenka',   price: 12, food: 32 },
    { k: 'szyszka',   n: 'Szyszka',    price: 12, food: 32 },
    { k: 'gruszka',   n: 'Gruszka',    price: 12, food: 35 },
    { k: 'orzechy',   n: 'Orzechy',    price: 15, food: 40 },
    { k: 'jagody',    n: 'Jagody',     price: 15, food: 40 },
    { k: 'winogrona', n: 'Winogrona',  price: 15, food: 40 },
    { k: 'jajko',     n: 'Jajko',      price: 18, food: 45 },
    { k: 'grzybek',   n: 'Grzybek',    price: 18, food: 45 },
    { k: 'miod',      n: 'Miód',       price: 20, food: 50, fun: 5 },
    { k: 'ciastko',   n: 'Ciasteczko', price: 20, food: 50, fun: 5 },
    { k: 'babeczka',  n: 'Babeczka',   price: 25, food: 60, fun: 10 }
  ];
  var FOOD_BY = {}; FOODS.forEach(function (f) { FOOD_BY[f.k] = f; });
  // produce from the Ogródek pantry: g = plant key there, k = drawing (and favourite) key here; costs no stars
  var GARDEN = [
    { g: 'rzezucha', k: 'rzezucha', n: 'Rzeżucha', food: 30 },
    { g: 'szczypiorek', k: 'szczypiorek', n: 'Szczypiorek', food: 30 },
    { g: 'rzodkiewka', k: 'rzodkiewka', n: 'Rzodkiewka', food: 32 },
    { g: 'slonecznik', k: 'ziarenka', n: 'Pestki słonecznika', food: 32 },
    { g: 'marchewka', k: 'marchewka', n: 'Marchewka', food: 30 },
    { g: 'salata', k: 'salata', n: 'Sałata', food: 32 },
    { g: 'pomidor', k: 'pomidor', n: 'Pomidor', food: 36 },
    { g: 'truskawka', k: 'truskawka', n: 'Truskawka', food: 36, fun: 5 },
    { g: 'kukurydza', k: 'kukurydza', n: 'Kukurydza', food: 38 },
    { g: 'groszek', k: 'groszek', n: 'Groszek', food: 36 },
    { g: 'winogrono', k: 'winogrona', n: 'Winogrona', food: 40 },
    { g: 'dynia', k: 'dynia', n: 'Dynia', food: 50, fun: 5 },
    { g: 'papryka', k: 'papryka', n: 'Papryka', food: 36 },
    { g: 'ogorek', k: 'ogorek', n: 'Ogórek', food: 36 },
    { g: 'baklazan', k: 'baklazan', n: 'Bakłażan', food: 38 }
  ];
  // from the Farma kitchen: only in the farm pantry (NG.farmPantry), free, never in the shop (so not in FOODS).
  // Zwierzątko's own name, base food (+50% like every farm food) and thank-you lines win over the farm's list.
  var CAKE_SAY = ['Tort! Hurra!', 'Najlepszy tort na świecie!', 'Ale kawałek tortu! Mniam!'];
  var KITCHEN = {
    ser: { n: 'Ser', food: 32, say: ['Mniam, serek!', 'Jaki dziurawy ser!', 'Pyszny serek!'] },
    placek: { n: 'Placek z jabłkami', food: 55, fun: 10, say: ['Placek z jabłkami! Mniam!', 'Jak u babci!', 'Pachnie jabłkami!'] },
    tort_truskawki: { n: 'Tort truskawkowy', food: 70, fun: 10, say: CAKE_SAY },
    tort_jablka: { n: 'Tort jabłkowy', food: 70, fun: 10, say: CAKE_SAY },
    tort_gruszki: { n: 'Tort gruszkowy', food: 70, fun: 10, say: CAKE_SAY },
    tort_orzechy: { n: 'Tort orzechowy', food: 70, fun: 10, say: CAKE_SAY },
    tort_winogrona: { n: 'Tort winogronowy', food: 70, fun: 10, say: CAKE_SAY }
  };
  function kitchenFood(c) {
    var k = KITCHEN[c.k] ? c.k : KITCHEN[c.g] ? c.g : '', K = KITCHEN[k];
    return K ? { g: c.g, k: k, n: K.n, food: K.food, fun: K.fun, say: K.say, have: c.have } : c;
  }
  function foodName(k) { return (FOOD_BY[k] || KITCHEN[k] || { n: k }).n; }
  var GARDEN_BONUS = 1.5;   // home-grown food fills the tummy 50% more than its base value
  function gardenFood(c) { return Math.round(c.food * GARDEN_BONUS); }
  var GARDEN_KEY = 'naukagry.ogrodek';
  function gardenRead() { try { var o = JSON.parse(localStorage.getItem(GARDEN_KEY)); return o && typeof o === 'object' && o.pantry && typeof o.pantry === 'object' ? o : null; } catch (e) { return null; } }
  function pantryCount(o, gk) { var p = o && o.pantry[gk]; return p ? Math.max(0, (+p.f || 0) + (+p.b || 0)) : 0; }
  // Farma (ogrodek.js) offers NG.farmPantry { list(), take(g) } with eggs; without it the GARDEN table above is used
  function farmCrops() {
    var F = window.NG && NG.farmPantry;
    if (F && F.list) { try { return F.list().map(kitchenFood).filter(function (c) { return THING[c.k]; }); } catch (e) { /* fall back */ } }
    var o = gardenRead();
    return GARDEN.filter(function (c) { return pantryCount(o, c.g) > 0; }).map(function (c) { return { g: c.g, k: c.k, n: c.n, food: c.food, fun: c.fun, have: pantryCount(o, c.g) }; });
  }
  function farmTake(gk) { var F = window.NG && NG.farmPantry; return F && F.take ? F.take(gk) : pantryTake(gk); }
  // takes one piece out of the garden pantry (grown from free seeds first: those pay less in garden orders)
  function pantryTake(gk) {
    var o = gardenRead(), p = o && o.pantry[gk];
    if (!p || pantryCount(o, gk) <= 0) return false;
    if ((+p.f || 0) > 0) p.f = +p.f - 1; else p.b = +p.b - 1;
    if (!((+p.f || 0) > 0) && !((+p.b || 0) > 0)) delete o.pantry[gk];
    try { localStorage.setItem(GARDEN_KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  var FAV_FUN = 8;
  // home upgrades (Rodzina -> Ulepszenia domku): v = value per level (0 = not bought), price/lv = cost and player
  // level needed for the next level. Every bought upgrade can be switched off (save.off) and then acts as level 0.
  var UPS = [
    { k: 'basket', n: 'Większy koszyk', v: [3, 4, 5], price: [250, 600], lv: [1, 5],
      say: function (v) { return v + ' ' + pl(v, 'darmowe jabłko', 'darmowe jabłka', 'darmowych jabłek') + ' dziennie'; } },
    { k: 'bed', n: 'Wygodne posłanie', v: [1, 1.5, 2], price: [300, 700], lv: [2, 6],
      say: function (v) { return v > 1 ? 'Sen wraca ' + (v === 2 ? '2 razy' : '1,5 raza') + ' szybciej' : 'Zwykłe spanie'; } },
    { k: 'tub', n: 'Wanna z bąbelkami', v: [0, 10, 20], price: [250, 550], lv: [1, 5],
      say: function (v) { return v ? 'Kąpiel daje też +' + v + ' humoru' : 'Zwykła kąpiel'; } },
    { k: 'toys', n: 'Pudło z zabawkami', v: [1, 0.85, 0.7], price: [400, 900], lv: [3, 8],
      say: function (v) { return v < 1 ? 'Potrzeby spadają o ' + Math.round((1 - v) * 100) + '% wolniej' : 'Zwykłe tempo'; } }
  ];
  var UPB = {}; UPS.forEach(function (U) { UPB[U.k] = U; });
  function drawUpPic(g, k) {   // centre (0,0), about 40 units across
    function o(w) { outline(g, w || 2.2); }
    if (k === 'basket') {
      [[-9, -6], [0, -9], [9, -6], [-4, -1], [5, -1]].forEach(function (a) { drawApple(g, a[0], a[1], 6); });
      g.beginPath(); g.moveTo(-17, -2); g.lineTo(17, -2); g.lineTo(13, 16); g.lineTo(-13, 16); g.closePath(); g.fillStyle = '#d99a52'; g.fill(); o();
      g.strokeStyle = '#a8692e'; g.lineWidth = 1.6; [4, 10].forEach(function (y) { g.beginPath(); g.moveTo(-15 + (y / 8), y); g.lineTo(15 - (y / 8), y); g.stroke(); });
      g.beginPath(); g.arc(0, -2, 17, Math.PI * 1.05, Math.PI * 1.95); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    } else if (k === 'bed') {
      g.beginPath(); g.ellipse(0, 6, 20, 10, 0, 0, Math.PI * 2); g.fillStyle = '#7fb6ea'; g.fill(); o();
      g.beginPath(); g.ellipse(0, 3, 14, 6, 0, 0, Math.PI * 2); g.fillStyle = '#d9ecff'; g.fill(); o(1.6);
      rr(g, -12, -8, 13, 8, 4); g.fillStyle = '#fff'; g.fill(); o(1.6);
      g.fillStyle = PURPLE; g.font = '13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('z', 8, -10); g.fillText('z', 14, -17);
    } else if (k === 'tub') {
      [[-8, -12, 5], [2, -16, 4], [10, -11, 3.5], [-2, -9, 3]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, Math.PI * 2); g.fillStyle = '#e8f6ff'; g.fill(); o(1.4); });
      g.beginPath(); g.moveTo(-19, -4); g.lineTo(19, -4); g.quadraticCurveTo(19, 12, 6, 12); g.lineTo(-6, 12); g.quadraticCurveTo(-19, 12, -19, -4); g.closePath(); g.fillStyle = '#ff9ec7'; g.fill(); o();
      g.beginPath(); g.moveTo(-12, 12); g.lineTo(-14, 17); g.moveTo(12, 12); g.lineTo(14, 17); o(2.4);
      heart(g, 0, 4, 4, '#fff');
    } else if (k === 'toys') {
      rr(g, -17, -2, 34, 18, 3); g.fillStyle = '#f5c330'; g.fill(); o();
      g.beginPath(); g.moveTo(-17, 4); g.lineTo(17, 4); g.strokeStyle = '#c98a10'; g.lineWidth = 2; g.stroke();
      g.save(); g.translate(-7, -7); THING.pilka(g, 7); g.restore();
      rr(g, 3, -14, 10, 10, 2); g.fillStyle = '#5cbc4b'; g.fill(); o(1.8); rr(g, 8, -8, 9, 9, 2); g.fillStyle = '#3f86d8'; g.fill(); o(1.8);
    }
  }                                 // a favourite snack also cheers the pet up
  // same ids/slots as Jeżyk w biegu (the child buys them there)
  var ITEMS = [
    { id: 'czapka',   name: 'Czapka',   slot: 'head' },
    { id: 'szalik',   name: 'Szalik',   slot: 'neck' },
    { id: 'kokardka', name: 'Kokardka', slot: 'head' },
    { id: 'korona',   name: 'Korona',   slot: 'head' },
    { id: 'okulary',  name: 'Okulary',  slot: 'eyes' }
  ];
  var MINI = [
    { k: 'catch',   n: 'Łap jabłka',          sub: 'Jabłka spadają z drzewa. Łap je!' },
    { k: 'hide',    n: 'Chowany',             sub: 'Zwierzątko chowa się w liściach. Patrz uważnie!' },
    { k: 'aport',   n: 'Aport',               sub: 'Rzuć piłkę palcem. Złap ją, gdy wraca!' },
    { k: 'dig',     n: 'Szukanie smakołyków', sub: 'Smakołyki są zakopane. Kop tam, gdzie ciepło!' },
    { k: 'bubbles', n: 'Bańki',               sub: 'Dmuchaj bańki, a zwierzątko je łapie.' },
    { k: 'dance',   n: 'Powtórz taniec',      sub: 'Zapamiętaj ruchy i powtórz je.' },
    { k: 'wheel',   n: 'Kołowrotek',          sub: 'Stukaj w rytm, żeby biec szybko!' }
  ];
  var MINI_BY = {}; MINI.forEach(function (m) { MINI_BY[m.k] = m; });
  var GROUP_MINI = [
    { k: 'pociag', n: 'Pociąg zwierzaków', sub: 'Prowadź pociąg palcem i zbieraj nutki!' },
    { k: 'chowany', n: 'Chowany w domku', sub: 'Chowają się w pokojach. Szukaj ogonków!' },
    { k: 'zdjecie', n: 'Zdjęcie rodzinne', sub: 'Niech wszyscy patrzą, a potem pstryk!' }
  ];
  function groupPrice(n) { return GROUP_PRICE + GROUP_PRICE_ADD * Math.max(0, n - 1); }
  var SURPRISES = [
    { k: 'biedronka', n: 'biedronka' }, { k: 'zoladz', n: 'żołądź' }, { k: 'slimak', n: 'ślimak' },
    { k: 'szyszka', n: 'szyszka' }, { k: 'grzybek', n: 'grzybek' }, { k: 'jablko', n: 'jabłko' }
  ];
  var LEAF_COLS = ['#e9813c', '#f5c330', '#cf412d', '#d9622b', '#f0a43a'];

  // ---------- DOM icons ----------
  var ICON = {
    photo: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="9" width="26" height="18" rx="4" fill="#9fd3f2" stroke="#1d2f6f" stroke-width="2.3"/><path d="M10 9 l2.5 -4 h7 l2.5 4" fill="#9fd3f2" stroke="#1d2f6f" stroke-width="2.3" stroke-linejoin="round"/><circle cx="16" cy="18" r="5.2" fill="#fff" stroke="#1d2f6f" stroke-width="2.3"/><circle cx="25" cy="13" r="1.5" fill="#e3a008"/></svg>',
    deco: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="8" width="20" height="11" rx="4" fill="#f7a8c4" stroke="#1d2f6f" stroke-width="2.2"/><rect x="2.5" y="13" width="7" height="12" rx="3" fill="#f47fb0" stroke="#1d2f6f" stroke-width="2.2"/><rect x="22.5" y="13" width="7" height="12" rx="3" fill="#f47fb0" stroke="#1d2f6f" stroke-width="2.2"/><rect x="9" y="17" width="14" height="8" rx="2" fill="#fbc7da" stroke="#1d2f6f" stroke-width="2.2"/><path d="M6 25 v3 M26 25 v3" stroke="#1d2f6f" stroke-width="2.4" stroke-linecap="round"/></svg>',
    shop: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 11 h22 l-2.5 17 h-17 z" fill="#ffd0e0" stroke="#1d2f6f" stroke-width="2.3" stroke-linejoin="round"/><path d="M11 11 q0 -8 5 -8 q5 0 5 8" fill="none" stroke="#1d2f6f" stroke-width="2.3"/><path d="M16 15 l1.6 3.4 h3.6 l-2.8 2.4 l1 3.6 l-3.4 -2 l-3.4 2 l1 -3.6 l-2.8 -2.4 h3.6 z" fill="#e3a008" stroke="#1d2f6f" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    box: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 13 h24 v15 h-24 z" fill="#e0b07a" stroke="#1d2f6f" stroke-width="2.3" stroke-linejoin="round"/><path d="M4 13 l-2 -6 h11 l3 6 M28 13 l2 -6 h-11 l-3 6" fill="#ecc89a" stroke="#1d2f6f" stroke-width="2.3" stroke-linejoin="round"/><path d="M12 19 h8" stroke="#1d2f6f" stroke-width="2.3" stroke-linecap="round"/></svg>',
    food: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="18" r="10" fill="#e2533f" stroke="#1d2f6f" stroke-width="2.4"/><circle cx="12.5" cy="15" r="2.6" fill="#fff" opacity=".7"/><path d="M16 8 q6 -6 9 -1 q-5 0 -9 1 z" fill="#3fae5f" stroke="#1d2f6f" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    fun: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11" fill="#fff" stroke="#1d2f6f" stroke-width="2.4"/><path d="M16 5 a11 11 0 0 1 10.4 7.4 L16 16 z" fill="#e2533f"/><path d="M26.4 19.6 a11 11 0 0 1 -10.4 7.4 L16 16 z" fill="#3f86d8"/><path d="M8 24 a11 11 0 0 1 -2.8 -11 L16 16 z" fill="#f5c330"/><circle cx="16" cy="16" r="11" fill="none" stroke="#1d2f6f" stroke-width="2.4"/></svg>',
    clean: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="13" cy="18" r="8" fill="#d9f0ff" stroke="#1d2f6f" stroke-width="2.2"/><circle cx="23" cy="11" r="5" fill="#d9f0ff" stroke="#1d2f6f" stroke-width="2"/><circle cx="24" cy="24" r="3.5" fill="#d9f0ff" stroke="#1d2f6f" stroke-width="1.8"/><path d="M9 15 a4.5 4.5 0 0 1 4 -3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    sleep: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M20 5 a11 11 0 1 0 8 17 a9 9 0 0 1 -8 -17 z" fill="#f5c330" stroke="#1d2f6f" stroke-width="2.3" stroke-linejoin="round"/><path d="M8 7 l1.2 2.6 l2.8 .4 l-2 2 l.5 2.8 l-2.5 -1.3 l-2.5 1.3 l.5 -2.8 l-2 -2 l2.8 -.4 z" fill="#fff4c4" stroke="#1d2f6f" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    bath: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="11" cy="9" r="3.5" fill="#d9f0ff" stroke="#1d2f6f" stroke-width="1.6"/><circle cx="18" cy="6" r="2.5" fill="#d9f0ff" stroke="#1d2f6f" stroke-width="1.4"/><path d="M3 15 h26 q0 10 -9 11 h-8 q-9 -1 -9 -11 z" fill="#9fd4f5" stroke="#1d2f6f" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 26 l-1 3 M23 26 l1 3" stroke="#1d2f6f" stroke-width="2.4" stroke-linecap="round"/><path d="M6 18 h20" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    hat: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 22 q-1 -15 10 -15 q11 0 10 15 z" fill="#e2533f" stroke="#1d2f6f" stroke-width="2.3" stroke-linejoin="round"/><rect x="4" y="20" width="24" height="6" rx="3" fill="#fff" stroke="#1d2f6f" stroke-width="2.3"/><circle cx="16" cy="6" r="3.5" fill="#fff" stroke="#1d2f6f" stroke-width="2"/></svg>',
    fam: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 15 L16 5 L28 15" fill="none" stroke="#1d2f6f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 13 v14 h18 v-14" fill="#fbe6c8" stroke="#1d2f6f" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 25 c-6 -4 -7 -7 -4.5 -9 c1.7 -1.3 3.5 -.4 4.5 1 c1 -1.4 2.8 -2.3 4.5 -1 c2.5 2 1.5 5 -4.5 9 z" fill="#ff7eb6" stroke="#1d2f6f" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    hop: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4 l7 8 h-4.5 v8 h-5 v-8 h-4.5 z" fill="#5cbc4b" stroke="#1d2f6f" stroke-width="2.2" stroke-linejoin="round"/><path d="M6 27 h20" stroke="#1d2f6f" stroke-width="2.6" stroke-linecap="round"/></svg>',
    spin: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M25 16 a9 9 0 1 1 -3 -6.7" fill="none" stroke="#3f86d8" stroke-width="4" stroke-linecap="round"/><path d="M25 16 a9 9 0 1 1 -3 -6.7" fill="none" stroke="#1d2f6f" stroke-width="1.2" stroke-linecap="round" opacity=".5"/><path d="M18 5 l6 4 l-6 4 z" fill="#3f86d8" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/></svg>',
    wave: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 27 v-11 q0 -3 2.5 -3 q2.5 0 2.5 3 v-8 q0 -3 2.5 -3 q2.5 0 2.5 3 v12 q3 -4 5 -2 q1 1 -1 4 l-5 8 z" fill="#ffd0a8" stroke="#1d2f6f" stroke-width="2.2" stroke-linejoin="round"/><path d="M6 10 q-2 -3 0 -6 M4 14 q-3 -2 -2 -5" fill="none" stroke="#f5c330" stroke-width="2.4" stroke-linecap="round"/></svg>',
    roll: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="10" fill="#ff9ec7" stroke="#1d2f6f" stroke-width="2.4"/><path d="M16 6 a10 10 0 0 1 0 20" fill="#ff7eb6" stroke="#1d2f6f" stroke-width="2"/><circle cx="12" cy="13" r="1.8" fill="#1d2f6f"/><circle cx="20" cy="19" r="1.8" fill="#1d2f6f"/></svg>'
  };
  var HEART_PATH = '<path d="M12 21 C5 16 1.5 12.5 1.5 7.5 C1.5 4.5 3.8 2 6.8 2 C9 2 10.8 3.2 12 5 C13.2 3.2 15 2 17.2 2 C20.2 2 22.5 4.5 22.5 7.5 C22.5 12.5 19 16 12 21 Z"/>';
  var LV_HTML = '<span class="zw-lv" aria-hidden="true"><span class="lh"><svg class="o" viewBox="0 0 24 22">' + HEART_PATH + '</svg><span class="f"><svg viewBox="0 0 24 22">' + HEART_PATH + '</svg></span></span><b>0</b></span>';
  var LOW_NEED = 30;                                // below this a pet shows the need (tired, hungry, dirty, bored)
  var NEED_NAME = { food: 'Brzuszek', fun: 'Humor', clean: 'Czystość', sleep: 'Sen' };
  var NEED_SAY = {
    food: ['Burczy mi w brzuszku.', 'Chętnie coś zjem.', 'Brzuszek pełny!'],
    fun: ['Nudzi mi się trochę.', 'Pobawimy się?', 'Ale fajnie!'],
    clean: ['Chcę się wykąpać!', 'Przydałaby się kąpiel.', 'Pachnę ładnie!'],
    sleep: ['Oczka mi się kleją...', 'Trochę ziewam.', 'Mam dużo siły!']
  };
  function needSay(k, v) { return NEED_SAY[k][v < 35 ? 0 : v < 70 ? 1 : 2]; }
  function needCol(v) { return v >= 60 ? '#5cbc4b' : v >= 30 ? '#f2b51d' : '#f39a4a'; }

  var CSS = [
    '.zw{display:flex;flex-direction:column;font-family:' + FONT + ';color:#1d2f6f;background:#fbe6c8}',
    '.zw-top{flex:none;display:flex;gap:5px;padding:5px 6px 0;background:#fff}',
    '.zw-chip{flex:1 1 0;min-width:0;max-width:150px;min-height:50px;border:2px solid #1d2f6f;border-radius:14px;background:#fff;color:inherit;font:inherit;display:flex;align-items:center;gap:3px;padding:2px 5px 2px 2px;position:relative}',
    '.zw-chip canvas{width:42px!important;height:37px!important;flex:none}',
    '.zw-chip .tx{flex:1;min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:2px;line-height:1}',
    '.zw-chip .nm{font-size:1.1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left}',
    '.zw-chip .st{font-size:.82rem;color:#7a4fc4;text-align:left;white-space:nowrap;overflow:hidden}',
    '.zw-gb{display:block;height:7px;border:1.5px solid #1d2f6f;border-radius:5px;background:#f1ecfb;overflow:hidden}',
    '.zw-gb i{display:block;height:100%;background:#9b74dc;transition:width .6s ease}',
    '@media (max-width:400px){.zw-top{gap:4px;padding:4px 4px 0}.zw-chip{gap:2px;padding:2px 4px 2px 1px}.zw-chip canvas{width:38px!important;height:34px!important}.zw-chip .nm{font-size:1.05rem}.zw-chip .st{font-size:.76rem}.zw-top .zw-fam{width:50px;font-size:.78rem}}',
    '.zw-chip.ready{border-color:#e3a008}',
    '.zw-chip.ready::before{content:"\\2605";position:absolute;top:-4px;right:-5px;width:20px;height:20px;border-radius:50%;background:#ffe27a;border:2px solid #1d2f6f;font-size:.8rem;line-height:16px;text-align:center;color:#c47a00;z-index:1}',
    '.zw-grow{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:4;min-height:62px;min-width:210px;padding:6px 26px;border:3px solid #1d2f6f;border-radius:32px;background:linear-gradient(#ffe98f,#f5b82a);color:#2a1d00;font:inherit;font-size:1.7rem;box-shadow:0 4px 0 #1d2f6f;white-space:nowrap;animation:zwglow 1.3s ease-in-out infinite}',
    '.zw-grow:active{box-shadow:0 1px 0 #1d2f6f;margin-bottom:-3px}',
    '@keyframes zwglow{50%{transform:translateX(-50%) scale(1.07)}}',
    '.zw-chip.on{background:#fff4d6;border-color:#e3a008;box-shadow:0 0 0 2px #e3a008 inset}',
    '.zw-chip.zz::after{content:"z";position:absolute;top:-2px;left:34px;font-size:1rem;color:#7a4fc4}',
    '.zw-fam{flex:none;width:58px;min-height:50px;border:2px solid #1d2f6f;border-radius:14px;background:#fff;color:inherit;font:inherit;font-size:.86rem;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;padding:2px}',
    '.zw-fam svg{width:26px;height:26px}',
    '.zw-top{border-bottom:3px solid #1d2f6f;padding-bottom:6px!important}',
    '.zw-chip{flex-direction:column;align-items:stretch!important;max-width:280px!important;padding:3px 6px 5px 3px!important;gap:3px!important}',
    '.zw-chip .hd{display:flex;align-items:center;gap:3px;min-width:0}',
    '.zw-chip .nb{display:flex;flex-direction:column;gap:2px;padding-left:3px}',
    '.zw-chip .nr{display:flex;align-items:center;gap:4px;min-width:0}',
    '.zw-chip .nr svg{width:15px;height:15px;flex:none}',
    '.zw-chip .nr .zw-bar{height:9px;border-width:1.5px}',
    '.zw-chip .nr.low svg{animation:zwbob 1.4s ease-in-out infinite}',
    '.zw-chip .nr.low .zw-bar{border-color:#cf412d}',
    '.zw-chip.need{border-color:#f08a24;background:#fff3e8}',
    '.zw-chip.need.on{background:#fff4d6;border-color:#e3a008}',
    '.zw-chip .wb{position:absolute;top:-7px;right:-6px;width:26px;height:26px;border-radius:50%;background:#fff;border:2px solid #cf412d;display:none;align-items:center;justify-content:center;z-index:1}',
    '.zw-chip.need .wb{display:flex;animation:zwbob 1.2s ease-in-out infinite}',
    '.zw-chip .wb svg{width:18px;height:18px}',
    '.zw-chip.zz::after{left:auto;right:6px;top:2px}',
    '.zw-chip.need.ready::before{right:22px}',
    '@media (max-width:480px){.zw-top.many .zw-chip canvas{display:none!important}.zw-top.many .zw-chip .hd{padding-left:4px}.zw-chip canvas{width:28px!important;height:25px!important}.zw-chip .hd{gap:1px}.zw-chip .nm{font-size:.98rem!important}.zw-chip .st{font-size:.72rem}.zw-chip .nr svg{width:13px;height:13px}.zw-chip .nr{gap:2px}}',
    '@media (min-width:700px){.zw-chip .nr svg{width:18px;height:18px}.zw-chip .nr .zw-bar{height:11px}.zw-chip canvas{width:52px!important;height:45px!important}}',
    '.zw-need{flex:1;min-width:0;min-height:44px;border:2px solid #1d2f6f;border-radius:14px;background:#fff;display:flex;align-items:center;gap:4px;padding:3px 6px;color:inherit;font:inherit}',
    '.zw-need svg{width:28px;height:28px;flex:none}',
    '.zw-need.low svg{animation:zwbob 1.4s ease-in-out infinite}',
    '.zw-bar{flex:1;min-width:0;height:13px;border:2px solid #1d2f6f;border-radius:8px;overflow:hidden;background:#eef1f8}',
    '.zw-bar i{display:block;height:100%;border-radius:0 5px 5px 0;transition:width .6s ease}',
    '@keyframes zwbob{50%{transform:translateY(-3px) rotate(-8deg)}}',
    '.zw-cv{flex:1;position:relative;min-height:0}',
    '.zw-cv canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}',
    '.zw-bb{flex:none;display:flex;gap:6px;align-items:center;padding:7px 8px calc(7px + env(safe-area-inset-bottom,0px));background:#fff;border-top:3px solid #1d2f6f;min-height:76px}',
    '.zw-act{flex:1;min-width:0;min-height:60px;border:3px solid #1d2f6f;border-radius:16px;background:#fff;color:inherit;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:1.02rem;line-height:1;box-shadow:0 3px 0 #1d2f6f;padding:3px 2px}',
    '.zw-act svg{width:30px;height:30px;flex:none}',
    '.zw-act:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.zw-act[disabled]{opacity:.45;box-shadow:none}',
    '.zw-act.zw-hint{background:#fff4d6}',
    '.zw-act.lit{background:#ffe27a}',
    '.zw-msg{flex:1;min-width:0;font-size:1.25rem;line-height:1.1;padding:0 4px}',
    '.zw-big{min-height:56px;min-width:120px;border:3px solid #1d2f6f;border-radius:16px;background:#e3a008;color:#2a1d00;font:inherit;font-size:1.35rem;box-shadow:0 3px 0 #1d2f6f;padding:4px 14px}',
    '.zw-big.sec{background:#fff;color:#1d2f6f}',
    '.zw-big:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.zw-big[disabled]{background:#e6e9f2;color:#5a6690;box-shadow:none}',
    '.zw-sheetw{position:absolute;inset:0;z-index:10;background:rgba(29,47,111,.35);opacity:0;transition:opacity .2s}',
    '.zw-sheetw.on{opacity:1}',
    '.zw-sheet{position:absolute;left:0;right:0;bottom:0;max-height:92%;display:flex;flex-direction:column;background:#fffaf2;border-top:3px solid #1d2f6f;border-radius:22px 22px 0 0;transform:translateY(100%);transition:transform .25s ease;padding-bottom:env(safe-area-inset-bottom,0px)}',
    '.zw-sheetw.on .zw-sheet{transform:none}',
    '.zw-sh-h{display:flex;align-items:center;gap:8px;padding:10px 12px 4px 16px}',
    '.zw-sh-h h3{margin:0;font-weight:400;font-size:1.8rem;flex:1;line-height:1}',
    '.zw-sh-h .bal{font-size:1.2rem}.zw-sh-h .bal span{color:#e3a008}',
    '.zw-x{width:44px;height:44px;border:2px solid #1d2f6f;border-radius:12px;background:#fff;font-size:1.5rem;line-height:1;color:inherit}',
    '.zw-sh-b{overflow-y:auto;touch-action:pan-y;padding:2px 12px 16px;-webkit-overflow-scrolling:touch}',
    '.zw-note{color:#5a6690;font-size:1.08rem;margin:4px 4px}',
    '.zw-note.warn{color:#cf412d}.zw-note.ok{color:#2a8a56}',
    '.zw-h4{font-size:1.3rem;margin:12px 4px 2px;color:#7a4fc4}',
    '.zw-row{display:flex;align-items:center;gap:10px;background:#fff;border:2px solid #e6d6bd;border-radius:14px;padding:6px 8px;margin:6px 0}',
    '.zw-row img{width:56px;height:56px;flex:none;object-fit:contain}',
    '.zw-row .tx{flex:1;min-width:0;line-height:1.1}',
    '.zw-row .tx b{font-weight:400;font-size:1.3rem;display:block}',
    '.zw-row .tx small{color:#5a6690;font-size:1rem;display:block}',
    '.zw-row .tx small.fav{color:#e8559a}',
    '.zw-row.cur{border-color:#e3a008;background:#fff7e0}',
    '.zw-row.lock{opacity:.6}',
    '.zw-sw{display:flex;width:fit-content;align-items:center;gap:6px;margin-top:5px;min-height:34px;border:2px solid #1d2f6f;border-radius:999px;background:#e6e9f2;color:#5a6690;font:inherit;font-size:1rem;padding:0 12px 0 4px}',
    '.zw-sw::before{content:"";width:22px;height:22px;border-radius:50%;background:#fff;border:2px solid #1d2f6f}',
    '.zw-sw.on{background:#8fd06b;color:#1d2f6f;flex-direction:row-reverse;padding:0 4px 0 12px}',
    '.zw-up.off img{filter:grayscale(1);opacity:.6}',
    '.zw-top-ok{font-size:1.6rem;color:#3fae5f;padding:0 10px}',
    '.zw-buy{min-width:84px;min-height:46px;border:3px solid #1d2f6f;border-radius:14px;background:#e3a008;color:#2a1d00;font:inherit;font-size:1.2rem;box-shadow:0 3px 0 #1d2f6f;padding:2px 8px}',
    '.zw-buy.pick{background:#fff;color:#1d2f6f}',
    '.zw-buy[disabled]{background:#e6e9f2;color:#5a6690;box-shadow:none}',
    '.zw-buy:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.zw-seg{display:flex;gap:6px;margin:4px 0 2px}',
    '.zw-seg button{flex:1;min-height:44px;border:2px solid #1d2f6f;border-radius:12px;background:#fff;font:inherit;font-size:1.2rem;color:inherit}',
    '.zw-seg button.on{background:#7a4fc4;color:#fff}',
    '.zw-prev{display:block;margin:2px auto 4px;border:2px solid #1d2f6f;border-radius:16px;max-width:100%}',
    '.zw-name{font:inherit;font-size:1.7rem;text-align:center;border:3px solid #1d2f6f;border-radius:14px;padding:6px 10px;width:100%;color:#1d2f6f;background:#fffaf2}',
    '.zw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px;margin:6px 0}',
    '.zw-sp{min-height:110px;border:3px solid #1d2f6f;border-radius:16px;background:#fff;color:inherit;font:inherit;font-size:1.15rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px;line-height:1.05;box-shadow:0 3px 0 #1d2f6f}',
    '.zw-sp img{width:88px;height:66px;object-fit:contain}',
    '.zw-sp:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.zw-wide{width:100%;margin-top:8px}',
    '.zw-card canvas{display:block;margin:0 auto}',
    '.zw-nav{position:absolute;z-index:3;width:50px;height:50px;border:3px solid #1d2f6f;border-radius:50%;background:#fff;color:#1d2f6f;font:inherit;padding:0;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #1d2f6f;cursor:pointer}',
    '.zw-nav.l{left:8px}.zw-nav.r{right:8px}.zw-nav[hidden]{display:none}',
    '.zw-nav b{font-size:2.2rem;line-height:1;margin-top:-6px;font-weight:400}',
    '.zw-nav span{position:absolute;top:100%;margin-top:6px;font-size:.82rem;background:#fff;border:2px solid #1d2f6f;border-radius:9px;padding:1px 6px;white-space:nowrap;pointer-events:none}',
    '.zw-nav.l span{left:-2px}.zw-nav.r span{right:-2px}',
    '.zw-nav:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.zw-deco{position:absolute;right:8px;top:8px;z-index:3;width:62px;min-height:58px;border:3px solid #1d2f6f;border-radius:16px;background:#fff;color:inherit;font:inherit;font-size:.92rem;line-height:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 2px;box-shadow:0 3px 0 #1d2f6f}',
    '.zw-deco svg{width:32px;height:30px}',
    '.zw-deco:active{transform:translateY(2px);box-shadow:0 1px 0 #1d2f6f}',
    '.zw-tip{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:2;width:max-content;max-width:calc(100% - 20px);background:rgba(255,255,255,.94);border:2px solid #1d2f6f;border-radius:14px;padding:3px 12px;font-size:1.08rem;line-height:1.15;text-align:center;pointer-events:none;box-shadow:0 3px 0 rgba(29,47,111,.2)}',
    '.zw-tools{position:absolute;z-index:4;display:flex;gap:6px;background:#fff;border:3px solid #1d2f6f;border-radius:16px;padding:5px;box-shadow:0 4px 0 rgba(29,47,111,.25);animation:zwpop .18s ease-out}',
    '.zw-tools button{width:58px;min-height:50px;border:2px solid #1d2f6f;border-radius:12px;background:#f5fbff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font:inherit;font-size:.85rem;line-height:1;padding:3px 2px;color:#1d2f6f}',
    '.zw-tools button:active{background:#dceeff}',
    '.zw-tools svg{width:26px;height:22px}',
    '@keyframes zwpop{from{transform:scale(.6);opacity:0}}',
    '.zw-act{position:relative}',
    '.zw-badge{position:absolute;top:-9px;right:-4px;min-width:24px;height:24px;border-radius:12px;background:#e3a008;color:#2a1d00;border:2px solid #1d2f6f;font-size:.95rem;line-height:20px;padding:0 4px}',
    '.zw-badge.bump{animation:zwbump .4s ease}',
    '@keyframes zwbump{40%{transform:scale(1.5)}}',
    '.zw-tabs{position:sticky;top:0;z-index:1;background:#fffaf2;padding:2px 0 4px;margin-top:0}',
    '.zw-tabs button{min-width:0;font-size:1.1rem;padding:0 2px}',
    '.zw-row img.wide{width:84px;height:56px;border:2px solid #1d2f6f;border-radius:8px}',
    '.zw-lockt{color:#7a4fc4;font-size:1.05rem;white-space:nowrap}',
    '.zw-cell{position:relative;background:#fff;border:2px solid #e6d6bd;border-radius:14px;padding:6px 4px 4px;display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit;font-size:1.05rem;line-height:1.05;min-height:110px;color:#1d2f6f}',
    '.zw-cell:active{background:#fff0f5}',
    '.zw-cell img{width:64px;height:64px}',
    '.zw-cell i{position:absolute;top:4px;right:6px;font-style:normal;color:#7a4fc4;font-size:1rem}',
    '.zw-sh-b.zw-two{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));column-gap:10px;align-content:start}',
    '.zw-two>.zw-tabs,.zw-two>.zw-note{grid-column:1/-1}',
    '.zw-lv{display:inline-flex;align-items:center;gap:2px;margin-left:6px;color:#d4407f;vertical-align:-1px}',
    '.zw-lv .lh{position:relative;width:14px;height:13px;flex:none}',
    '.zw-lv svg{position:absolute;left:0;bottom:0;width:14px;height:13px;overflow:visible}',
    '.zw-lv path{stroke:#1d2f6f;stroke-width:2.6;stroke-linejoin:round}',
    '.zw-lv .o path{fill:#fff}',
    '.zw-lv .f{position:absolute;left:0;right:0;bottom:0;height:0;overflow:hidden}',
    '.zw-lv .f path{fill:#ff7eb6}',
    '.zw-gifts{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}',
    '.zw-gifts span{display:flex;flex-direction:column;align-items:center;min-width:62px;background:#fff;border:2px solid #e6d6bd;border-radius:12px;padding:3px 5px;font-size:1rem;line-height:1}',
    '.zw-gifts span.no{opacity:.45}',
    '.zw-gifts img{width:44px;height:44px}',
    // the photo of a room (Zdjęcie, from the old Pokoik): a polaroid with confetti over the stage
    '.zw-photo{position:absolute;inset:0;z-index:12;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(29,47,111,.5);overflow:hidden}',
    '.zw-flash{position:absolute;inset:0;background:#fff;animation:zwflash .6s ease-out forwards;pointer-events:none}',
    '@keyframes zwflash{from{opacity:1}to{opacity:0}}',
    '.zw-pol{background:#fff;border:3px solid #1d2f6f;border-radius:10px;padding:10px 10px 6px;box-shadow:0 8px 0 rgba(29,47,111,.3);transform:rotate(-3deg);animation:zwpol .6s cubic-bezier(.2,1.4,.4,1);max-width:86%;text-align:center}',
    '.zw-pol img{display:block;width:min(520px,72vw);max-height:56vh;object-fit:contain;border:2px solid #1d2f6f;border-radius:4px}',
    '.zw-pol p{margin:6px 0 0;font-size:1.5rem}',
    '@keyframes zwpol{from{transform:rotate(-14deg) scale(.4);opacity:0}}',
    '.zw-conf{position:absolute;top:-20px;width:10px;height:16px;border-radius:3px;animation:zwfall 2.4s linear forwards;pointer-events:none}',
    '@keyframes zwfall{to{transform:translateY(110vh) rotate(720deg)}}',
    '@media (prefers-reduced-motion: reduce){.zw-grow{animation:none}.zw-tools,.zw-badge.bump{animation:none}.zw-chip .nr.low svg,.zw-chip.need .wb{animation:none}.zw-sheet,.zw-sheetw{transition:none}}'
  ].join('');

  var PIC = '<rect x="0" y="60" width="120" height="12" fill="#8fd06b"/>' +
    '<path d="M4 34 L30 12 L56 34 Z" fill="#e2533f" stroke="#1d2f6f" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<rect x="10" y="33" width="40" height="28" fill="#fbe6c8" stroke="#1d2f6f" stroke-width="2.5"/>' +
    '<path d="M23 61 v-12 a7 7 0 0 1 14 0 v12" fill="#b07f52" stroke="#1d2f6f" stroke-width="2"/>' +
    '<circle cx="30" cy="25" r="4" fill="#9fd6ff" stroke="#1d2f6f" stroke-width="1.8"/>' +
    // fox
    '<path d="M58 52 q-12 4 -14 -4 q8 -2 14 0 z" fill="#ea7a32" stroke="#1d2f6f" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M46 48 q-3 -1 -2 0 q1 3 4 3" fill="#fff7ec"/>' +
    '<ellipse cx="66" cy="52" rx="10" ry="6" fill="#ea7a32" stroke="#1d2f6f" stroke-width="2"/>' +
    '<path d="M60 57 v4 M72 57 v4" stroke="#33263f" stroke-width="3.5" stroke-linecap="round"/>' +
    '<path d="M70 41 l2 -7 l4 6 M76 40 l3 -6 l2 7" fill="#ea7a32" stroke="#1d2f6f" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M69 44 q6 -6 12 0 l7 3 q-3 4 -8 3 q-6 3 -11 -1 z" fill="#ea7a32" stroke="#1d2f6f" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="78" cy="44" r="1.6" fill="#1d2f6f"/><circle cx="88" cy="47" r="1.5" fill="#1d2f6f"/>' +
    // hamster
    '<ellipse cx="102" cy="53" rx="11" ry="9" fill="#f0b65a" stroke="#1d2f6f" stroke-width="2"/>' +
    '<ellipse cx="103" cy="57" rx="9" ry="5" fill="#fff7ea"/>' +
    '<circle cx="97" cy="43" r="3" fill="#f0b65a" stroke="#1d2f6f" stroke-width="1.6"/>' +
    '<circle cx="105" cy="49" r="1.8" fill="#1d2f6f"/><circle cx="109" cy="54" r="3" fill="#ff8ca0" opacity=".5"/>' +
    '<path d="M110 51 l2 1 l-2 1 z" fill="#e57a8a"/>' +
    '<path d="M84 22 c-3 -5 -11 -1 -6 4 l6 5 l6 -5 c5 -5 -3 -9 -6 -4 z" fill="#ff7eb6" stroke="#1d2f6f" stroke-width="1.8"/>' +
    '<path d="M104 14 c-2 -3 -7 -1 -4 3 l4 3 l4 -3 c3 -4 -2 -6 -4 -3 z" fill="#ff7eb6" stroke="#1d2f6f" stroke-width="1.5"/>';

  // ---------- thumbnails for the sheets ----------
  var thumbs = {};
  function thumb(key, w, h, fn) {
    if (thumbs[key]) return thumbs[key];
    var d = Math.min(3, window.devicePixelRatio || 1), c = document.createElement('canvas');
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    var g = c.getContext('2d'); g.scale(d, d); fn(g);
    return (thumbs[key] = c.toDataURL());
  }
  function thingThumb(k) { return thumb('t' + k, 56, 56, function (g) { g.translate(28, 30); THING[k](g, 17); }); }
  function wearThumb(it) {
    return thumb('w' + it.id, 52, 52, function (cg) {
      cg.save(); cg.translate(it.slot === 'neck' ? 30 : 26, it.slot === 'head' ? 34 : 24); cg.scale(1.5, 1.5);
      if (it.slot === 'neck') { cg.save(); cg.translate(0, -6); WEAR.szalikTail(cg, 0); cg.restore(); }
      WEAR[it.id](cg); cg.restore();
    });
  }
  // the top of a worn hat (pet units), so thumbnails don't cut it off
  function wearTop(sp, stage, G, wear, pose) {
    if (!wear || !wear.head || pose === 'sleep' || pose === 'belly' || pose === 'ball') return G.top;
    var H = { czapka: 22, korona: 16, kokardka: 12 }[wear.head] || 16, P = SP[sp] || SP.jez, K = STAGES[stage | 0];
    if (P.hog) return Math.min(G.top, -14 * K.kb + (-30 - H + 14) * K.kh - 2);
    var r = P.hr, sc = r / 12;
    return Math.min(G.top, G.hy + G.kh * (-r * (wear.head === 'kokardka' ? 0.9 : 0.82) - H * sc * (wear.head === 'kokardka' ? 0.7 : 0.78)) - 2);
  }
  // a pet fitted into a w x h box (feet on the bottom, centred)
  function fitPet(cg, sp, stage, w, h, st, pad) {
    var G = geo(sp, stage, st && st.pose), bw = G.x1 - G.x0, bh = -wearTop(sp, stage, G, st && st.wear, st && st.pose), p = pad == null ? 3 : pad;
    var s = Math.min((w - p * 2) / bw, (h - p * 2) / bh);
    cg.save(); cg.translate(w / 2 - (G.x0 + G.x1) / 2 * s, h - p); cg.scale(s, s);
    var o = { t: 0.5, stage: stage, eye: 'happy', mouth: 'smile' }; if (st) for (var k in st) o[k] = st[k];
    drawCritter(cg, sp, o); cg.restore();
  }
  function petThumb(sp, stage, w, h, wear) {
    var wk = wear ? (wear.head || '') + (wear.neck || '') + (wear.eyes || '') : '';
    return thumb('p' + sp + stage + w + 'x' + h + wk, w, h, function (cg) { fitPet(cg, sp, stage, w, h, { wear: wear || {} }); });
  }

  // ---------- home decorating (Urządzanie) ----------
  // Most furniture, wallpapers and floors come from Pokoik's art (NG.roomArt); Zwierzątko has its own prices and
  // purchases (save.deco). Below: the pet things drawn here, and the four built-ins every house starts with
  // (the old fixed window, heart picture, plant and rug). Built-ins are sized from the layout exactly as before
  // and sit on their old spots until the child moves them (x/y null = automatic spot).
  // L: 0 flat on the floor, 1 on the wall, 2 standing (sorted with the pets by depth); at: where it may stand.
  var DECO_MAX = 110, DECO_LW = 2.2;                        // things standing in the whole house (four rooms)
  var VASE_BQ = '';                                         // Farma 6: the bouquet in the vase (save.deco.vase.bq)
  var DECO_REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function decoWin(g, ww, night) {
    var wh = ww * 1.05, wx = -ww / 2, wy = -(wh + 8);
    function shape() { g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.closePath(); }
    shape();
    var sk = g.createLinearGradient(0, wy, 0, wy + wh);
    if (night) { sk.addColorStop(0, '#24316e'); sk.addColorStop(1, '#4b5ea8'); } else { sk.addColorStop(0, '#8fcdf8'); sk.addColorStop(1, '#e8f7ff'); }
    g.fillStyle = sk; g.fill();
    g.save(); shape(); g.clip();
    if (night) {
      g.beginPath(); g.arc(wx + ww * 0.66, wy + ww * 0.36, ww * 0.15, 0, Math.PI * 2); g.fillStyle = '#fff4c4'; g.fill();
      g.beginPath(); g.arc(wx + ww * 0.72, wy + ww * 0.32, ww * 0.13, 0, Math.PI * 2); g.fillStyle = '#24316e'; g.fill();
      g.fillStyle = '#fff';
      [[0.2, 0.3], [0.35, 0.6], [0.8, 0.7], [0.5, 0.2], [0.25, 0.85]].forEach(function (s) { g.beginPath(); g.arc(wx + ww * s[0], wy + wh * s[1], 1.5, 0, Math.PI * 2); g.fill(); });
    } else {
      g.beginPath(); g.arc(wx + ww * 0.7, wy + ww * 0.34, ww * 0.13, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.beginPath(); g.arc(wx + ww * 0.28, wy + wh * 0.6, ww * 0.1, 0, Math.PI * 2); g.arc(wx + ww * 0.4, wy + wh * 0.56, ww * 0.12, 0, Math.PI * 2); g.arc(wx + ww * 0.52, wy + wh * 0.61, ww * 0.09, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(wx + ww * 0.5, wy + wh * 1.02, ww * 0.7, wh * 0.2, 0, 0, Math.PI * 2); g.fillStyle = '#93d273'; g.fill();
    }
    g.restore();
    shape(); outline(g, 3);
    g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh * 0.55); g.lineTo(wx + ww, wy + wh * 0.55); outline(g, 2.5);
    rr(g, wx - 8, wy + wh - 2, ww + 16, 10, 4); g.fillStyle = '#c98f5a'; g.fill(); outline(g, 2);
  }
  function decoBed(g, lw, front) {
    if (!front) {
      g.beginPath(); g.ellipse(0, -24, 62, 20, 0, 0, Math.PI * 2); g.fillStyle = '#8fb8ef'; g.fill(); outline(g, lw);
      g.beginPath(); g.ellipse(0, -23, 49, 12, 0, 0, Math.PI * 2); g.fillStyle = '#fde2ea'; g.fill(); outline(g, lw * 0.8);
      [[-22, -25], [4, -21], [26, -26]].forEach(function (h) { g.beginPath(); g.arc(h[0], h[1], 2.2, 0, Math.PI * 2); g.fillStyle = '#ff9ec7'; g.fill(); });
    }
    g.beginPath(); g.moveTo(-63, -25); g.quadraticCurveTo(-64, -1, -32, 0); g.lineTo(32, 0); g.quadraticCurveTo(64, -1, 63, -25); g.quadraticCurveTo(0, -6, -63, -25); g.closePath();
    g.fillStyle = '#6fa8dc'; g.fill(); outline(g, lw);
    g.save(); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(-48, -12); g.quadraticCurveTo(0, -2, 48, -12); g.lineWidth = lw * 0.7; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(); g.restore();
  }
  var DECO_OWN = [
    { k: 'legowisko', n: 'legowisko', cat: 'meble', p: 200, lv: 1, w: 130, h: 46, L: 2, at: 'floor', pet: true, draw: function (g, lw) { decoBed(g, lw, false); } },
    { k: 'poduszka', n: 'poduszka', cat: 'meble', p: 100, lv: 1, w: 74, h: 30, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      rr(g, -35, -29, 70, 27, 12); g.fillStyle = '#f7a8c4'; g.fill(); outline(g, lw);
      g.beginPath(); g.moveTo(-26, -15); g.quadraticCurveTo(0, -11, 26, -15); g.lineWidth = lw * 0.6; g.strokeStyle = 'rgba(29,47,111,.3)'; g.stroke();
      [-35, 35].forEach(function (x) { g.beginPath(); g.arc(x, -27, 3.2, 0, Math.PI * 2); g.arc(x, -4, 3.2, 0, Math.PI * 2); g.fillStyle = '#ffd36e'; g.fill(); });
      star(g, 0, -17, 5, '#fff');
      g.beginPath(); g.ellipse(-18, -23, 7, 2.5, -0.2, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
    } },
    { k: 'drapak', n: 'drapak dla kotka', cat: 'meble', p: 250, lv: 1, w: 58, h: 124, L: 2, at: 'floor', pet: true, draw: function (g, lw, t) {
      rr(g, -29, -11, 58, 11, 4); g.fillStyle = '#c98f5a'; g.fill(); outline(g, lw);
      g.beginPath(); g.rect(-8, -106, 16, 96); g.fillStyle = '#ecd29c'; g.fill(); outline(g, lw);
      g.save(); g.beginPath(); g.rect(-8, -106, 16, 96); g.clip(); g.beginPath();
      for (var y = -108; y < -6; y += 6) { g.moveTo(-9, y); g.lineTo(9, y + 5); }
      g.lineWidth = lw * 0.6; g.strokeStyle = 'rgba(150,100,50,.55)'; g.stroke(); g.restore();
      var sw = DECO_REDUCED ? 0 : Math.sin(t * 2.2) * 3;
      g.beginPath(); g.moveTo(19, -108); g.lineTo(19 + sw, -76); g.lineWidth = lw * 0.6; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(19 + sw, -71, 6, 0, Math.PI * 2); g.fillStyle = '#f47fb0'; g.fill(); outline(g, lw * 0.8);
      rr(g, -27, -118, 54, 13, 5); g.fillStyle = '#9fd3f2'; g.fill(); outline(g, lw);
    } },
    { k: 'budka', n: 'domek dla zwierzątka', cat: 'meble', p: 450, lv: 3, w: 128, h: 114, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      rr(g, -52, -80, 104, 80, 5); g.fillStyle = '#ffd98a'; g.fill(); outline(g, lw);
      g.beginPath(); for (var x = -40; x < 52; x += 14) { g.moveTo(x, -78); g.lineTo(x, -2); } g.lineWidth = lw * 0.5; g.strokeStyle = 'rgba(180,120,40,.35)'; g.stroke();
      g.beginPath(); g.moveTo(-23, 0); g.lineTo(-23, -34); g.arc(0, -34, 23, Math.PI, 0); g.lineTo(23, 0); g.closePath(); g.fillStyle = '#6b4b3a'; g.fill(); outline(g, lw);
      g.beginPath(); g.ellipse(0, -5, 18, 5, 0, 0, Math.PI * 2); g.fillStyle = '#fde2ea'; g.fill();
      g.beginPath(); g.moveTo(-63, -74); g.lineTo(0, -113); g.lineTo(63, -74); g.lineTo(55, -68); g.lineTo(0, -102); g.lineTo(-55, -68); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); outline(g, lw);
      heart(g, 0, -80, 7, '#ff7eb6');
    } },
    { k: 'miski', n: 'miseczki', cat: 'ozdoby', p: 80, lv: 1, w: 78, h: 22, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      [[-20, '#e2533f', '#c9874a'], [20, '#3f86d8', '#9fd4f5']].forEach(function (b, i) {
        var x = b[0];
        g.beginPath(); g.moveTo(x - 18, -16); g.lineTo(x + 18, -16); g.lineTo(x + 13, 0); g.lineTo(x - 13, 0); g.closePath(); g.fillStyle = b[1]; g.fill(); outline(g, lw);
        g.beginPath(); g.ellipse(x, -16, 18, 4.5, 0, 0, Math.PI * 2); g.fillStyle = b[2]; g.fill(); outline(g, lw * 0.8);
        if (!i) { g.fillStyle = '#9a6338'; [[-8, -17], [-2, -15.5], [5, -17.5], [9, -15.6]].forEach(function (d) { g.beginPath(); g.arc(x + d[0], d[1], 1.6, 0, Math.PI * 2); g.fill(); }); }
        else { g.beginPath(); g.ellipse(x - 6, -17, 5, 1.3, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); }
      });
    } },
    // Farma 6: a vase with a bouquet from the child's farm (NG.farmVase in games/farma-linki.js). It is not bought: a
    // bouquet from the farm pantry brings it (farm: true), and another bouquet can replace the one in it (save.deco.vase)
    { k: 'wazon', n: 'wazon z bukietem', cat: 'ozdoby', p: 0, lv: 1, w: 50, h: 62, L: 2, at: 'floor', farm: true, draw: function (g, lw, t) {
      if (NG.farmVase) { NG.farmVase.draw(g, VASE_BQ, lw, DECO_REDUCED ? 0 : t); return; }
      [[-10, -44, '#f47fb0'], [10, -44, '#f7d23a'], [0, -52, '#e2402f']].forEach(function (f) {
        g.beginPath(); g.moveTo(0, -26); g.lineTo(f[0], f[1]); g.lineWidth = lw * 1.2; g.strokeStyle = '#4f9f3f'; g.stroke();
        g.beginPath(); g.arc(f[0], f[1], 6, 0, Math.PI * 2); g.fillStyle = f[2]; g.fill(); outline(g, lw * 0.8);
      });
      g.beginPath(); g.moveTo(-8, -27); g.quadraticCurveTo(-20, -10, -12, 0); g.lineTo(12, 0); g.quadraticCurveTo(20, -10, 8, -27); g.closePath(); g.fillStyle = '#8fc4f0'; g.fill(); outline(g, lw);
    } },
    { k: 'mysz', n: 'myszka do zabawy', cat: 'zabawki', p: 60, lv: 1, w: 40, h: 20, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      g.beginPath(); g.moveTo(-12, -4); g.quadraticCurveTo(-22, -2, -19, -12); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.ellipse(0, -8, 13, 8, 0, 0, Math.PI * 2); g.fillStyle = '#c3cce0'; g.fill(); outline(g, lw);
      g.beginPath(); g.arc(6, -15, 4.5, 0, Math.PI * 2); g.fillStyle = '#f7a8c4'; g.fill(); outline(g, lw * 0.8);
      g.beginPath(); g.arc(13, -8, 2, 0, Math.PI * 2); g.fillStyle = '#f47fb0'; g.fill();
      g.beginPath(); g.arc(7, -10, 1.4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    } },
    { k: 'kosc', n: 'kostka do gryzienia', cat: 'zabawki', p: 60, lv: 1, w: 46, h: 16, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      [[-15, -12], [-15, -3], [15, -12], [15, -3]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], 4.5, 0, Math.PI * 2); g.fillStyle = '#fff6e0'; g.fill(); outline(g, lw); });
      g.fillStyle = '#fff6e0'; g.fillRect(-15, -12, 30, 9);
      g.beginPath(); g.moveTo(-12, -11.5); g.lineTo(12, -11.5); g.moveTo(-12, -3.5); g.lineTo(12, -3.5); outline(g, lw);
    } },
    // more toys: pets pick them up and play with them (TOY_K), so they end up all over the house
    { k: 'klebek', n: 'kłębek włóczki', cat: 'zabawki', p: 50, lv: 1, w: 36, h: 28, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      g.beginPath(); g.moveTo(10, -4); g.quadraticCurveTo(18, 0, 17, -6); g.lineWidth = lw * 0.8; g.strokeStyle = '#e8559a'; g.stroke();
      g.beginPath(); g.arc(0, -13, 13, 0, Math.PI * 2); g.fillStyle = '#ff9ec7'; g.fill(); outline(g, lw);
      g.save(); g.beginPath(); g.arc(0, -13, 12, 0, Math.PI * 2); g.clip(); g.beginPath();
      for (var i = -2; i <= 2; i++) { g.moveTo(-14, -13 + i * 5 - 6); g.quadraticCurveTo(0, -13 + i * 5 + 4, 14, -13 + i * 5 - 6); }
      g.moveTo(-6, -27); g.quadraticCurveTo(4, -13, -4, 1);
      g.lineWidth = lw * 0.6; g.strokeStyle = '#e8559a'; g.stroke(); g.restore();
    } },
    { k: 'dzwonek', n: 'piłeczka z dzwoneczkiem', cat: 'zabawki', p: 50, lv: 1, w: 28, h: 26, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      g.beginPath(); g.arc(0, -12, 12, 0, Math.PI * 2); g.fillStyle = '#8fd06b'; g.fill(); outline(g, lw);
      g.beginPath(); g.arc(0, -11, 4.2, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, lw * 0.6);
      g.beginPath(); for (var a = 0; a < 6; a++) { var x = Math.cos(a * 1.05) * 8, y = -12 + Math.sin(a * 1.05) * 8; g.moveTo(x + 2.2, y); g.arc(x, y, 2.2, 0, Math.PI * 2); }
      g.fillStyle = '#3f8a3a'; g.fill();
      g.beginPath(); g.ellipse(-5, -18, 3.5, 1.6, -0.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
    } },
    { k: 'kaczuszka', n: 'piszcząca kaczuszka', cat: 'zabawki', p: 60, lv: 1, w: 40, h: 32, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      g.beginPath(); g.moveTo(-17, -12); g.quadraticCurveTo(-21, -1, -6, 0); g.lineTo(11, 0); g.quadraticCurveTo(19, -2, 16, -12); g.quadraticCurveTo(0, -6, -17, -12); g.closePath();
      g.fillStyle = '#f5c330'; g.fill(); outline(g, lw);
      g.beginPath(); g.arc(6, -20, 8, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, lw);
      g.beginPath(); g.moveTo(13, -21); g.quadraticCurveTo(21, -21, 20, -17); g.quadraticCurveTo(16, -15, 12.5, -17); g.closePath(); g.fillStyle = '#f08a24'; g.fill(); outline(g, lw * 0.8);
      g.beginPath(); g.arc(7, -22, 1.6, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
      g.beginPath(); g.moveTo(-9, -9); g.quadraticCurveTo(-3, -4, 3, -9); g.lineWidth = lw * 0.6; g.strokeStyle = '#c98a10'; g.stroke();
    } },
    { k: 'sznurek', n: 'sznurek do szarpania', cat: 'zabawki', p: 70, lv: 2, w: 52, h: 16, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      rr(g, -18, -11, 36, 8, 4); g.fillStyle = '#fff'; g.fill(); outline(g, lw);
      g.save(); rr(g, -18, -11, 36, 8, 4); g.clip(); g.beginPath();
      for (var x = -22; x < 22; x += 6) { g.moveTo(x, -2); g.lineTo(x + 6, -12); }
      g.lineWidth = 2.6; g.strokeStyle = '#3f86d8'; g.stroke(); g.restore();
      [-21, 21].forEach(function (x) { g.beginPath(); g.arc(x, -7, 6, 0, Math.PI * 2); g.fillStyle = '#e2533f'; g.fill(); outline(g, lw); });
    } },
    { k: 'marchewka', n: 'pluszowa marchewka', cat: 'zabawki', p: 80, lv: 2, w: 50, h: 22, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      [[-0.5, '#3fae5f'], [0, '#5cbc4b'], [0.5, '#3fae5f']].forEach(function (l) { g.save(); g.translate(-15, -10); g.rotate(-Math.PI / 2 + l[0]); g.beginPath(); g.ellipse(0, -9, 3.5, 8, 0, 0, Math.PI * 2); g.fillStyle = l[1]; g.fill(); outline(g, lw * 0.7); g.restore(); });
      g.beginPath(); g.moveTo(-15, -19); g.quadraticCurveTo(10, -16, 23, -9); g.quadraticCurveTo(10, -2, -15, -1); g.quadraticCurveTo(-20, -10, -15, -19); g.closePath();
      g.fillStyle = '#f08a24'; g.fill(); outline(g, lw);
      g.beginPath(); [[-4, -16, -2, -12], [5, -14, 7, -10.5], [-6, -6, -4, -3]].forEach(function (s2) { g.moveTo(s2[0], s2[1]); g.lineTo(s2[2], s2[3]); });
      g.lineWidth = lw * 0.6; g.strokeStyle = '#b8601a'; g.stroke();
      g.beginPath(); g.arc(-8, -11, 1.4, 0, Math.PI * 2); g.arc(-2, -11, 1.4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
      g.beginPath(); g.arc(-5, -8.5, 2.2, 0.2, Math.PI - 0.2); g.lineWidth = lw * 0.5; g.strokeStyle = INK; g.stroke();
    } },
    { k: 'frisbee', n: 'latające frisbee', cat: 'zabawki', p: 90, lv: 3, w: 46, h: 14, L: 2, at: 'floor', pet: true, draw: function (g, lw) {
      g.beginPath(); g.ellipse(0, -6, 22, 6.5, 0, 0, Math.PI * 2); g.fillStyle = '#7a4fc4'; g.fill(); outline(g, lw);
      g.beginPath(); g.ellipse(0, -7.5, 14, 3.6, 0, 0, Math.PI * 2); g.fillStyle = '#9b74dc'; g.fill(); outline(g, lw * 0.6);
      star(g, 0, -7.5, 3, '#ffe066');
    } },
    // the built-ins (old fixed decorations): sizes and spots from the layout, drawn in room units
    { k: 'okienko', n: 'okienko', cat: 'ozdoby', p: 200, lv: 1, L: 1, at: 'wall', lay: true, lamp: 'win',
      size: function (L) { var ww = Math.min(124, L.LW * 0.28); return { w: ww + 16, h: ww * 1.05 + 8, ww: ww }; },
      auto: function (L, d) { return { x: L.LW * 0.07 + d.ww / 2, y: Math.max(56, L.FY * 0.26) + d.h }; },
      draw: function (g, d, t, night) { decoWin(g, d.ww, night); } },
    { k: 'serce', n: 'obrazek z serduszkiem', cat: 'ozdoby', p: 80, lv: 1, L: 1, at: 'wall', lay: true,
      size: function (L) { var fw = Math.min(70, L.LW * 0.16); return { w: fw, h: fw * 1.15 }; },
      auto: function (L, d) { return { x: L.LW - d.w - L.LW * 0.08 + d.w / 2, y: Math.max(60, L.FY * 0.3) + d.h }; },
      draw: function (g, d) {
        var fw = d.w, fx = -fw / 2, fy = -d.h;
        rr(g, fx, fy, fw, fw * 1.15, 6); g.fillStyle = '#fffaf0'; g.fill(); outline(g, 3);
        rr(g, fx + 6, fy + 6, fw - 12, fw * 1.15 - 12, 3); g.strokeStyle = '#e3a008'; g.lineWidth = 2; g.stroke();
        heart(g, fx + fw / 2, fy + fw * 0.6, fw * 0.2, '#ff9ec7');
      } },
    { k: 'roslinka', n: 'roślinka w doniczce', cat: 'ozdoby', p: 100, lv: 1, L: 2, at: 'floor', lay: true,
      size: function () { return { w: 70, h: 66 }; },
      auto: function (L) { return { x: L.LW - L.LW * 0.08, y: L.FY + 28 }; },
      draw: function (g) {
        g.save(); g.translate(0, -14);
        [[-0.5, '#3fae5f'], [0, '#58b25c'], [0.5, '#3fae5f'], [-0.9, '#58b25c'], [0.9, '#58b25c']].forEach(function (l) {
          g.save(); g.rotate(l[0]); g.beginPath(); g.ellipse(0, -30, 8, 22, 0, 0, Math.PI * 2); g.fillStyle = l[1]; g.fill(); outline(g, 1.8); g.restore();
        });
        g.beginPath(); g.moveTo(-16, -10); g.lineTo(16, -10); g.lineTo(12, 14); g.lineTo(-12, 14); g.closePath(); g.fillStyle = '#e2714f'; g.fill(); outline(g, 2);
        g.restore();
      } },
    { k: 'dywanik', n: 'różowy dywanik', cat: 'ozdoby', p: 150, lv: 1, L: 0, at: 'rug', lay: true,
      size: function (L) { var rw = Math.min(L.LW * 0.42, 260), rh = Math.min(40, (L.LH - L.FY) * 0.22); return { w: rw * 2, h: rh * 2 }; },
      auto: function (L, d) { return { x: L.LW / 2, y: L.FY + (L.LH - L.FY) * (0.3 + 0.48 * 0.5) + d.h / 2 }; },
      draw: function (g, d) {
        var rw = d.w / 2, rh = d.h / 2;
        g.beginPath(); g.ellipse(0, -rh, rw, rh, 0, 0, Math.PI * 2); g.fillStyle = '#f7b7c8'; g.fill(); outline(g, 2.5);
        g.beginPath(); g.ellipse(0, -rh, rw * 0.78, rh * 0.7, 0, 0, Math.PI * 2);
        g.setLineDash([8, 7]); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      } },
    // the bathroom's things (fixed scenery before 2.40): room 2, on their old spots until the child moves them.
    // L.IS is the item scale (1 in shop pictures). A tap on a tub at home starts the bath.
    { k: 'wanna', n: 'wanna z kaczuszką', cat: 'meble', p: 500, lv: 1, L: 2, at: 'floor', lay: true, room: 2,
      size: function (L) { var k = L.IS || 1, th = 58 * k; return { w: Math.min(L.LW * 0.62, 175 * k), h: th + 22 * k, th: th, k: k }; },
      auto: function (L) { return { x: L.LW * 0.64, y: decoBathBase(L) }; },
      draw: function (g, d) {
        var k = d.k, tw = d.w, th = d.th, tx = -tw / 2, ty = 0;
        [[tx + tw * 0.18, -1], [tx + tw * 0.82, 1]].forEach(function (f) { g.beginPath(); g.moveTo(f[0], ty - 8); g.lineTo(f[0] + f[1] * 5, ty); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); });
        [[0.2, 0.26, 12], [0.36, 0.2, 15], [0.55, 0.24, 13], [0.7, 0.18, 11]].forEach(function (q) { g.beginPath(); g.arc(tx + tw * q[0], ty - th + 2 - q[1] * th * 0.3, q[2] * k * 0.9, 0, Math.PI * 2); g.fillStyle = '#f4fbff'; g.fill(); outline(g, 1.6); });
        g.beginPath(); g.moveTo(tx, ty - th); g.lineTo(tx + tw, ty - th); g.quadraticCurveTo(tx + tw, ty - 6, tx + tw * 0.78, ty - 6); g.lineTo(tx + tw * 0.22, ty - 6); g.quadraticCurveTo(tx, ty - 6, tx, ty - th); g.closePath();
        g.fillStyle = '#ff9ec7'; g.fill(); outline(g, 2.6);
        rr(g, tx - 4, ty - th - 6, tw + 8, 10, 5); g.fillStyle = '#fff'; g.fill(); outline(g, 2.2);
        heart(g, 0, ty - th * 0.45, 7 * k, '#fff');
        var dx = tx + tw * 0.15, dy = ty - th - 6, dk = k * 0.8;
        g.beginPath(); g.ellipse(dx, dy - 6 * dk, 10 * dk, 6 * dk, 0, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, 1.6);
        g.beginPath(); g.arc(dx + 6 * dk, dy - 14 * dk, 5.5 * dk, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, 1.6);
        g.beginPath(); g.moveTo(dx + 11 * dk, dy - 14 * dk); g.lineTo(dx + 16 * dk, dy - 13 * dk); g.lineTo(dx + 11 * dk, dy - 11 * dk); g.closePath(); g.fillStyle = '#f08a24'; g.fill();
      } },
    { k: 'umywalka', n: 'umywalka', cat: 'meble', p: 300, lv: 1, L: 2, at: 'floor', lay: true, room: 2,
      size: function (L) { var k = L.IS || 1; return { w: 62 * k, h: 74 * k, k: k }; },
      auto: function (L) { return { x: L.LW * 0.22, y: decoBathBase(L) }; },
      draw: function (g, d) {
        var k = d.k;
        rr(g, -8 * k, -50 * k, 16 * k, 50 * k, 4); g.fillStyle = '#fff'; g.fill(); outline(g, 2.2);
        g.beginPath(); g.moveTo(-30 * k, -62 * k); g.lineTo(30 * k, -62 * k); g.quadraticCurveTo(28 * k, -44 * k, 0, -44 * k); g.quadraticCurveTo(-28 * k, -44 * k, -30 * k, -62 * k); g.closePath();
        g.fillStyle = '#fff'; g.fill(); outline(g, 2.4);
        g.beginPath(); g.moveTo(10 * k, -62 * k); g.lineTo(10 * k, -72 * k); g.lineTo(0, -72 * k); g.lineWidth = 3.5; g.strokeStyle = '#9aa6c4'; g.stroke();
      } },
    { k: 'mata', n: 'mata łazienkowa', cat: 'ozdoby', p: 120, lv: 1, L: 0, at: 'rug', lay: true, room: 2,
      size: function (L) { return { w: Math.min(L.LW * 0.4, 110), h: 24 }; },
      auto: function (L, d) { return { x: L.LW * 0.64, y: decoFloorY(L, 0.3) + d.h / 2 }; },
      draw: function (g, d) {
        var w = d.w;
        rr(g, -w / 2, -24, w, 24, 10); g.fillStyle = '#9fd4b0'; g.fill(); outline(g, 2.2);
        g.setLineDash([5, 5]); rr(g, -w / 2 + 5, -19, w - 10, 14, 6); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
      } },
    { k: 'lusterko', n: 'owalne lusterko', cat: 'ozdoby', p: 150, lv: 1, L: 1, at: 'wall', lay: true, room: 2,
      size: function (L) { var mw = Math.min(L.LW * 0.17, 62); return { w: mw + 4, h: mw * 1.3 + 4, mw: mw }; },
      auto: function (L, d) { return { x: L.LW * 0.22, y: L.FY * 0.5 + d.mw * 0.1 + 2 }; },
      draw: function (g, d) {
        var mw = d.mw, cy = -d.h / 2;
        g.beginPath(); g.ellipse(0, cy, mw / 2, mw * 0.65, 0, 0, Math.PI * 2); g.fillStyle = '#d9f0ff'; g.fill(); outline(g, 3);
        g.beginPath(); g.moveTo(-mw * 0.2, cy - mw * 0.35); g.lineTo(-mw * 0.05, cy - mw * 0.2); g.moveTo(-mw * 0.25, cy - mw * 0.15); g.lineTo(-mw * 0.05, cy + mw * 0.05);
        g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
      } },
    { k: 'reczniki', n: 'ręcznik na wieszaku', cat: 'ozdoby', p: 100, lv: 1, L: 1, at: 'wall', lay: true, room: 2,
      size: function () { return { w: 52, h: 50 }; },
      auto: function (L) { return { x: L.LW * 0.43 - 6, y: L.FY * 0.5 + 13 }; },
      draw: function (g) {
        g.beginPath(); g.moveTo(-24, -43); g.lineTo(24, -43); g.lineWidth = 4; g.strokeStyle = '#9aa6c4'; g.stroke(); outline(g, 1.2);
        rr(g, -18, -46, 36, 46, 5); g.fillStyle = '#ff9ec7'; g.fill(); outline(g, 2.2);
        g.fillStyle = '#fff'; g.fillRect(-16, -13, 32, 5);
      } },
    { k: 'prysznic', n: 'prysznic', cat: 'ozdoby', p: 150, lv: 1, L: 1, at: 'wall', lay: true, room: 2,
      size: function (L) { return { w: 44, h: Math.max(60, Math.min(L.FY * 0.5 + 88, L.FY - 24)) }; },
      auto: function (L) { var k = L.IS || 1; return { x: L.LW * 0.64 + Math.min(L.LW * 0.62, 175 * k) * 0.36 - 14, y: L.FY - 12 }; },
      draw: function (g, d) {
        var t = -d.h;
        g.save(); g.translate(14, 0);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, t + 24); g.quadraticCurveTo(0, t + 6, -18, t + 6); g.lineWidth = 5; g.strokeStyle = '#9aa6c4'; g.stroke();
        g.beginPath(); g.moveTo(-14, t); g.lineTo(-30, t + 14); g.lineTo(-20, t + 22); g.closePath(); g.fillStyle = '#c3cce0'; g.fill(); outline(g, 2);
        g.restore();
      } },
    // the salon's things (fixed scenery before 2.44): room 0, on their old spots until the child moves them.
    // A tap on a sofa at home sends the chosen pet onto it.
    { k: 'kanapa', n: 'niebieska kanapa', cat: 'meble', p: 500, lv: 1, L: 2, at: 'floor', lay: true, room: 0,
      size: function (L) { var k = L.IS || 1; return { w: Math.min(L.LW * 0.8, 220 * k), h: 74 * k, k: k }; },
      auto: function (L) { return { x: L.LW * 0.55, y: decoBathBase(L) }; },
      draw: function (g, d) {
        var k = d.k, w = d.w, h = d.h, x = -w / 2, y = 0;
        [x + w * 0.12, x + w * 0.88].forEach(function (lx) { rr(g, lx - 4, y - 8, 8, 9, 2); g.fillStyle = '#6b4b3a'; g.fill(); outline(g, 1.6); });
        rr(g, x + w * 0.08, y - h, w * 0.84, h * 0.6, 12 * k); g.fillStyle = '#5a9be0'; g.fill(); outline(g, 2.5);
        rr(g, x + w * 0.06, y - h * 0.5, w * 0.88, h * 0.42, 9 * k); g.fillStyle = '#7fb6ea'; g.fill(); outline(g, 2.5);
        g.beginPath(); g.moveTo(0, y - h * 0.48); g.lineTo(0, y - h * 0.1); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
        [x, x + w * 0.86].forEach(function (ax) { rr(g, ax, y - h * 0.72, w * 0.14, h * 0.66, 10 * k); g.fillStyle = '#4a86cc'; g.fill(); outline(g, 2.5); });
        rr(g, x + w * 0.18, y - h * 0.8, w * 0.17, h * 0.32, 8 * k); g.fillStyle = '#ff9ec7'; g.fill(); outline(g, 2);
        rr(g, x + w * 0.64, y - h * 0.78, w * 0.16, h * 0.3, 8 * k); g.fillStyle = '#ffd36e'; g.fill(); outline(g, 2);
        heart(g, x + w * 0.265, y - h * 0.64, 4 * k, '#fff');
      } },
    { k: 'lampastojaca', n: 'lampa stojąca', cat: 'ozdoby', p: 200, lv: 1, L: 2, at: 'floor', lay: true, room: 0,
      size: function (L) { var k = L.IS || 1; return { w: 46 * k, h: 140 * k, k: k }; },
      auto: function (L) { return { x: Math.max(L.LW * 0.11, 24 * (L.IS || 1)), y: decoBathBase(L) }; },
      draw: function (g, d) {
        var k = d.k;
        g.beginPath(); g.ellipse(0, -3, 14 * k, 4 * k, 0, 0, Math.PI * 2); g.fillStyle = '#6b4b3a'; g.fill(); outline(g, 2);
        g.beginPath(); g.moveTo(0, -4); g.lineTo(0, -120 * k); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.moveTo(-22 * k, -112 * k); g.lineTo(22 * k, -112 * k); g.lineTo(13 * k, -140 * k); g.lineTo(-13 * k, -140 * k); g.closePath();
        g.fillStyle = '#ffe27a'; g.fill(); outline(g, 2.2);
      } },
    { k: 'obrazgory', n: 'obrazek z górami', cat: 'ozdoby', p: 100, lv: 1, L: 1, at: 'wall', lay: true, room: 0,
      size: function (L) { var fw = Math.min(L.LW * 0.26, 96); return { w: fw, h: fw * 0.7 }; },
      auto: function (L, d) {
        var k = L.IS || 1, fy = Math.max(30, L.FY - 74 * k - d.h - 26);
        return { x: L.LW * 0.55, y: Math.min(fy, L.FY - d.h - 40) + d.h };
      },
      draw: function (g, d) {
        var fw = d.w, fh = d.h, fx = -fw / 2, fy = -fh;
        rr(g, fx, fy, fw, fh, 5); g.fillStyle = '#9fd4f5'; g.fill(); outline(g, 3);
        g.save(); rr(g, fx + 5, fy + 5, fw - 10, fh - 10, 3); g.clip();
        g.fillStyle = '#7fcf5a'; g.beginPath(); g.moveTo(fx, fy + fh); g.lineTo(fx + fw * 0.35, fy + fh * 0.4); g.lineTo(fx + fw * 0.6, fy + fh * 0.75); g.lineTo(fx + fw * 0.8, fy + fh * 0.5); g.lineTo(fx + fw, fy + fh); g.closePath(); g.fill();
        g.beginPath(); g.arc(fx + fw * 0.75, fy + fh * 0.3, fw * 0.09, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
        g.restore();
        rr(g, fx + 5, fy + 5, fw - 10, fh - 10, 3); g.strokeStyle = '#e3a008'; g.lineWidth = 2; g.stroke();
      } },
    { k: 'polkaksiazki', n: 'półka z książkami', cat: 'ozdoby', p: 150, lv: 1, L: 1, at: 'wall', lay: true, room: 0,
      size: function (L) { return { w: Math.min(L.LW * 0.22, 90), h: 44 }; },
      auto: function (L) { return { x: L.LW * 0.74, y: L.FY * 0.6 + 8 }; },
      draw: function (g, d) {
        var sw = d.w, y = -8;
        rr(g, -sw / 2, y, sw, 8, 3); g.fillStyle = '#b07f52'; g.fill(); outline(g, 2);
        ['#e2533f', '#3f86d8', '#f5c330', '#5cbc4b', '#9b74dc'].forEach(function (c, i) {
          var bw = sw * 0.11, bh = 26 + (i % 3) * 5, bx = -sw / 2 + 6 + i * (bw + 3);
          rr(g, bx, y - bh, bw, bh, 2); g.fillStyle = c; g.fill(); outline(g, 1.6);
        });
        g.beginPath(); g.moveTo(sw * 0.28, y); g.lineTo(sw * 0.24, y - 14); g.lineTo(sw * 0.44, y - 14); g.lineTo(sw * 0.4, y); g.closePath(); g.fillStyle = '#e2714f'; g.fill(); outline(g, 1.6);
        [[-0.5, 0], [0, -4], [0.5, 0]].forEach(function (l) { g.save(); g.translate(sw * 0.34, y - 14); g.rotate(l[0]); g.beginPath(); g.ellipse(0, -10 + l[1], 4, 10, 0, 0, Math.PI * 2); g.fillStyle = '#58b25c'; g.fill(); outline(g, 1.4); g.restore(); });
      } },
    { k: 'dywansalon', n: 'okrągły żółty dywan', cat: 'ozdoby', p: 150, lv: 1, L: 0, at: 'rug', lay: true, room: 0,
      size: function (L) { var rx = Math.min(L.LW * 0.42, 170), ry = Math.min((L.LH - L.FY) * 0.17, 50); return { w: rx * 2, h: ry * 2 }; },
      auto: function (L, d) { return { x: L.LW * 0.5, y: decoFloorY(L, 0.5) + d.h / 2 }; },
      draw: function (g, d) {
        var rx = d.w / 2, ry = d.h / 2;
        g.beginPath(); g.ellipse(0, -ry, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, 2.5);
        g.beginPath(); g.ellipse(0, -ry, rx * 0.72, ry * 0.62, 0, 0, Math.PI * 2); g.strokeStyle = '#e2533f'; g.lineWidth = 3; g.setLineDash([9, 7]); g.stroke(); g.setLineDash([]);
      } }
  ];
  // the back of the bathroom floor (where the tub and the sink stood) and a spot on the house floor (0 back .. 1 front)
  function decoBathBase(L) { return L.FY + Math.min((L.LH - L.FY) * 0.24, 56); }
  function decoFloorY(L, k) { var band = L.LH - L.FY, t = Math.min(band * 0.3, 70), b = Math.min(band * 0.22, 80); return L.FY + t + (band - t - b) * k; }
  var DECO_BUILTIN = ['okienko', 'serce', 'roslinka', 'dywanik'];
  var DECO_BATH = ['umywalka', 'lusterko', 'reczniki', 'prysznic', 'wanna', 'mata'];   // given once (save.deco.bath)
  var DECO_SALON = ['dywansalon', 'obrazgory', 'polkaksiazki', 'lampastojaca', 'kanapa'];   // given once (save.deco.salon)
  // Pokoik items sold here: [price, level, tab] (Zwierzątko's own economy)
  var DECO_PK = {
    komoda: [300, 1, 'meble'], stolik: [150, 1, 'meble'], polka: [150, 1, 'meble'], krzeslo: [150, 2, 'meble'], pufa: [200, 2, 'meble'],
    regal: [400, 2, 'meble'], lozko: [500, 3, 'meble'], szafa: [450, 3, 'meble'], skrzynia: [250, 3, 'meble'], fotel: [400, 4, 'meble'],
    biurko: [350, 5, 'meble'], pietrowe: [600, 9, 'meble'],
    kwiatek: [60, 1, 'ozdoby'], kaktus: [80, 1, 'ozdoby'], pilka: [60, 1, 'zabawki'], plakat: [80, 1, 'ozdoby'], lampka: [100, 1, 'ozdoby'],
    zegar: [120, 1, 'ozdoby'], dywan: [150, 1, 'ozdoby'], okno: [200, 2, 'ozdoby'], obrazek: [100, 2, 'ozdoby'], plakatkot: [100, 2, 'ozdoby'],
    mis: [120, 2, 'zabawki'], lampki: [180, 2, 'ozdoby'], choragiewki: [120, 3, 'ozdoby'], lustro: [150, 3, 'ozdoby'], lampa: [200, 3, 'ozdoby'],
    teczowy: [200, 4, 'ozdoby'], kula: [200, 4, 'ozdoby'], wiszaca: [180, 4, 'ozdoby'], roslina: [200, 5, 'ozdoby'], globus: [140, 6, 'ozdoby'],
    ksiezyc: [160, 7, 'ozdoby'], tecza: [150, 8, 'ozdoby'],
    // the kids' toys from the old Pokoik (about 3.45 x its prices, the same levels)
    klocki: [100, 1, 'zabawki'], lalka: [150, 2, 'zabawki'], autko: [100, 2, 'zabawki'], konik: [300, 4, 'zabawki'], namiot: [380, 5, 'zabawki'],
    domek: [450, 6, 'zabawki'], pianinko: [300, 7, 'zabawki'], jednorozec: [250, 8, 'zabawki'], rakieta: [250, 9, 'zabawki'],
    kotek: [500, 10, 'zabawki'], piesek: [500, 12, 'zabawki'], plakatrak: [140, 5, 'ozdoby'], tablica: [220, 6, 'ozdoby']
  };
  var DECO_LAMPS = { lampastojaca: 1, lampka: 1, lampa: 1, wiszaca: 1, ksiezyc: 1, lampki: 1, okno: 'win', okienko: 'win' };
  var DECO_WALLS = { kremowa: [150, 1], paski: [200, 1], kropki: [200, 1], kwiatki: [250, 3], gwiazdki: [250, 4], chmurki: [300, 6], serduszka: [300, 8], kosmos: [400, 10], tecza: [400, 12] };
  var DECO_FLOORS = { deski: [150, 1, 'brązowe deski'], jasne: [200, 1], kafelki: [200, 2], wykladzina: [250, 3], parkiet: [250, 5], trawka: [300, 7], chmurkip: [400, 10] };
  // the house's own wall and floor (the look from before decorating)
  function decoDomWall(g, LW, FY) {
    g.fillStyle = '#fbe6c8'; g.fillRect(0, 0, LW + 2, FY);
    g.fillStyle = '#f6d9b3'; for (var x = 8; x < LW; x += 40) g.fillRect(x, 0, 18, FY);
    g.fillStyle = '#ffffff55';
    for (var hx = 17; hx < LW; hx += 40) for (var hy = 30; hy < FY - 20; hy += 60) { g.beginPath(); g.arc(hx, hy + ((hx / 40) % 2) * 30, 2.4, 0, Math.PI * 2); g.fill(); }
  }
  function decoDomFloor(g, LW, LH, FY) {
    g.fillStyle = '#e0b07a'; g.fillRect(0, FY, LW + 2, LH - FY + 2);
    g.beginPath();
    for (var py = FY + 30, row2 = 0; py < LH; py += 34, row2++) {
      g.moveTo(0, py); g.lineTo(LW, py);
      for (var px = (row2 % 2) * 60 + 40; px < LW; px += 120) { g.moveTo(px, py - 34); g.lineTo(px, py); }
    }
    g.strokeStyle = 'rgba(138,90,51,.35)'; g.lineWidth = 1.5; g.stroke();
  }
  // every room's own wallpaper and floor (the 'dom' ones): 0 salon, 1 the pets' room, 2 bathroom, 3 bedroom.
  // Drawn in room units from x 0 to W, the wall down to FY, the floor from FY to LH.
  var DOM_WALL_N = ['zielone paski', 'domowe paski', 'kafelki', 'liliowe paski'];
  var DOM_FLOOR_N = ['ciemne deski', 'domowe deski', 'kratka', 'miękki dywan'];
  function decoRoomWall(g, i, W, FY) {
    var x, y, r;
    if (i === 0) { g.fillStyle = '#e4f2dc'; g.fillRect(0, 0, W + 2, FY); g.fillStyle = '#d4eacb'; for (x = 12; x < W; x += 46) g.fillRect(x, 0, 10, FY); }
    else if (i === 2) {
      var tile = 30, wy = FY * 0.5;
      g.fillStyle = '#eaf7ff'; g.fillRect(0, 0, W + 2, FY);
      g.fillStyle = '#bfe3f7'; g.fillRect(0, wy, W + 2, FY - wy);
      g.beginPath();
      for (y = wy; y < FY; y += tile) { g.moveTo(0, y); g.lineTo(W + 2, y); }
      for (x = 0; x < W + 2; x += tile) { g.moveTo(x, wy); g.lineTo(x, FY); }
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.stroke();
      g.beginPath(); g.moveTo(0, wy); g.lineTo(W + 2, wy); outline(g, 2);
    } else if (i === 3) {
      // the bedroom: soft lilac stripes with little twinkling stars
      g.fillStyle = '#f1eafc'; g.fillRect(0, 0, W + 2, FY);
      g.fillStyle = '#e5dbf8'; for (x = 10; x < W; x += 44) g.fillRect(x, 0, 16, FY);
      g.beginPath();
      for (x = 40, r = 0; x < W; x += 44, r++) for (y = 34 + (r % 2) * 32; y < FY - 16; y += 64) {
        g.moveTo(x, y - 5); g.quadraticCurveTo(x, y, x + 5, y); g.quadraticCurveTo(x, y, x, y + 5); g.quadraticCurveTo(x, y, x - 5, y); g.quadraticCurveTo(x, y, x, y - 5);
      }
      g.fillStyle = '#ffffff'; g.fill();
    } else decoDomWall(g, W, FY);
  }
  function decoRoomFloor(g, i, W, LH, FY) {
    var x, y, r;
    if (i === 0) {
      g.fillStyle = '#c4874f'; g.fillRect(0, FY, W + 2, LH - FY + 2);
      g.beginPath();
      for (y = FY + 26, r = 0; y < LH; y += 26, r++) { g.moveTo(0, y); g.lineTo(W, y); for (x = (r % 2) * 45 + 20; x < W; x += 90) { g.moveTo(x, y - 26); g.lineTo(x, y); } }
      g.strokeStyle = 'rgba(110,60,25,.3)'; g.lineWidth = 1.5; g.stroke();
    } else if (i === 2) {
      var ft = 34;
      for (y = FY, r = 0; y < LH + ft; y += ft, r++) for (x = 0; x * ft < W + ft; x++) { g.fillStyle = (r + x) % 2 ? '#d6ecf8' : '#ffffff'; g.fillRect(x * ft, y, ft, ft); }
    } else if (i === 3) {
      // a soft carpet
      g.fillStyle = '#b9c7ef'; g.fillRect(0, FY, W + 2, LH - FY + 2);
      g.beginPath();
      for (y = FY + 14, r = 0; y < LH; y += 22, r++) for (x = (r % 2) * 16 + 8; x < W; x += 32) { g.moveTo(x + 2.2, y); g.arc(x, y, 2.2, 0, Math.PI * 2); }
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
    } else decoDomFloor(g, W, LH, FY);
  }
  // the catalogue (built on first use, so Pokoik's art is there): { k, n, cat, p, lv, w, h, L, at, own|lay, small }
  var decoCat = null;
  function decoCatalog() {
    if (decoCat) return decoCat;
    var RA = NG.roomArt, list = [], by = {}, walls = [{ k: 'dom', n: 'domowe paski', p: 0, lv: 1 }], floors = [{ k: 'dom', n: 'domowe deski', p: 0, lv: 1 }];
    DECO_OWN.forEach(function (I) { var o = {}; for (var k in I) o[k] = I[k]; o.own = true; list.push(o); });
    if (RA) {
      RA.items.forEach(function (I) {
        var d = DECO_PK[I.k]; if (!d) return;
        list.push({ k: I.k, n: I.n, cat: d[2], p: d[0], lv: d[1], w: I.w, h: I.h, L: I.L, at: I.at });
      });
      RA.walls.forEach(function (B) { var d = DECO_WALLS[B.k]; if (d) walls.push({ k: B.k, n: B.n, p: d[0], lv: d[1], pk: true }); });
      RA.floors.forEach(function (B) { var d = DECO_FLOORS[B.k]; if (d) floors.push({ k: B.k, n: d[2] || B.n, p: d[0], lv: d[1], pk: true }); });
    }
    var tabOrder = { meble: 0, ozdoby: 1, zabawki: 2 };
    list.sort(function (a, b) { return (tabOrder[a.cat] - tabOrder[b.cat]) || (a.lv - b.lv) || (a.p - b.p); });
    list.forEach(function (I) { I.small = I.L === 2 && !I.lay && I.at === 'floor' && I.h <= 60; by[I.k] = I; });
    var wb = {}, fb = {};
    walls.forEach(function (B) { wb[B.k] = B; }); floors.forEach(function (B) { fb[B.k] = B; });
    return (decoCat = { list: list, by: by, walls: walls, floors: floors, wb: wb, fb: fb, ok: !!RA });
  }
  function decoThumb(I, lock) {
    if (!I.own) return NG.roomArt ? NG.roomArt.itemThumb(I.k, 120, lock) : '';
    return thumb('d' + I.k + (I.k === 'wazon' ? VASE_BQ : '') + (lock ? 'l' : ''), 120, 120, function (cg) {
      var L = { LW: 400, LH: 560, FY: 280, IS: 1 }, d = I.lay ? I.size(L) : { w: I.w, h: I.h }, s = 120 * 0.84 / Math.max(d.w, d.h);
      cg.translate(60, 60 + d.h * s / 2); cg.scale(s, s);
      if (I.lay) I.draw(cg, d, 0.6, false); else I.draw(cg, 1.8 / s, 0.6, {});
      if (lock) { cg.setTransform(1, 0, 0, 1, 0, 0); cg.globalCompositeOperation = 'source-in'; cg.fillStyle = '#c3cce0'; cg.fillRect(0, 0, 400, 400); }
    });
  }
  // a wallpaper or floor in the shop; the house's own ones ('dom') look different in every room
  function decoSurfThumb(kind, B, room) {
    if (B.pk && NG.roomArt) return NG.roomArt.surfThumb(kind, B.k, 168, 112);
    return thumb('ds' + kind + B.k + room, 168, 112, function (cg) {
      if (kind === 'w') decoRoomWall(cg, room, 168, 112);
      else { decoRoomWall(cg, room, 168, 30); decoRoomFloor(cg, room, 168, 112, 30); cg.fillStyle = '#c98f5a'; cg.fillRect(0, 24, 170, 8); }
    });
  }

  // needs over real time (also used by NG.petArt.feed while the game is closed): bedV / toysV are the
  // values of the "bed" and "toys" home upgrades
  function settleNeeds(p, now, bedV, toysV) {
    var dt = (now - p.t) / 3600000;
    if (dt < 0 || !p.home) { p.t = now; return; }      // on the meadow nothing drops
    if (dt < 1e-6) return;
    NEEDS.forEach(function (k) {
      var v = p.needs[k];
      if (p.asleep) v += k === 'sleep' ? SLEEP_GAIN_H * bedV * dt : -RATES[k] * 0.5 * toysV * dt;
      else v -= RATES[k] * toysV * dt;
      p.needs[k] = clamp(v, MIN_NEED, 100);
    });
    p.t = now;
  }
  function upVOf(save, k) {
    var up = save && save.up && typeof save.up === 'object' ? save.up : {}, off = save && save.off && typeof save.off === 'object' ? save.off : {};
    return UPB[k].v[off[k] ? 0 : clamp(up[k] | 0, 0, UPB[k].v.length - 1)];
  }
  var RESTO_FOOD = [0, 30, 40, 50];                          // a restaurant meal by its stars: about one paid feeding
  var RESTO_FARM = 0.5;                                      // Farma 6: a dish with the farm's produce fills this much more

  // ---------- the pets for other games (Obrońcy łąki, Trzy ścieżki, the restaurants) ----------
  NG.petArt = {
    // the saved pets: [{ id, sp, stage, name, home, wear }], wear limited to what the child owns in Jeżyk w biegu
    pets: function () {
      var z, j;
      try { z = JSON.parse(localStorage.getItem('naukagry.zwierzak')); } catch (e) { z = null; }
      try { j = JSON.parse(localStorage.getItem('naukagry.jezyk')); } catch (e) { j = null; }
      var own = j && j.owned && typeof j.owned === 'object' ? j.owned : {};
      if (!z || !Array.isArray(z.pets)) return [];
      return z.pets.filter(function (p) { return p && typeof p === 'object' && SP[p.sp]; }).map(function (p) {
        var w = {}, pw = p.wear && typeof p.wear === 'object' ? p.wear : {};
        ITEMS.forEach(function (it) { if (pw[it.slot] === it.id && own[it.id]) w[it.slot] = it.id; });
        return { id: p.id, sp: p.sp, stage: clamp(p.stage | 0, 0, 2), name: String(p.name || SP[p.sp].n), home: !!p.home, wear: w };
      });
    },
    // drawn side view facing right, feet at (0,0), in pet units; st: { t, legs, eye, mouth, wear, pose: 'stand'|'sleep' }
    draw: function (g, pet, st) { var o = { t: 0, stage: pet.stage, eye: 'open', mouth: 'smile', wear: pet.wear }; for (var k in st) o[k] = st[k]; drawCritter(g, pet.sp, o); },
    geo: function (pet, pose) { return geo(pet.sp, pet.stage, pose); },
    size: function (pet) { return sizeK(pet.sp); },
    hops: function (pet) { return !!SP[pet.sp].hops; },
    fem: function (pet) { return fem(pet.name); },
    // the species' look (colours, ears, tail, markings; see SP) for games that draw the pets from another side
    spec: function (sp) { return SP[sp] || null; },
    species: function () { return SP_ORDER.slice(); },
    // a meal in a restaurant (quality 1..3 = the dish's stars): fills the pet's "brzuszek" like one paid feeding.
    // The needs are first brought up to now (as the game does), so nothing is lost or counted twice. No growth points.
    // farm === true (Farma 6): the dish had something from the child's farm in it (the restaurant's crate): RESTO_FARM
    // more of the meal, still capped at 100 and with no love points (the restaurant's love comes once, as before).
    // farm = { src: 'farm' }: a treat from the Farma helper (games/farma-pomocnik.js), not a restaurant visit (no resto mark).
    feed: function (petId, quality, farm) {
      var treat = !!(farm && typeof farm === 'object' && farm.src === 'farm'), crate = farm === true;
      var z;
      try { z = JSON.parse(localStorage.getItem('naukagry.zwierzak')); } catch (e) { z = null; }
      if (!z || !Array.isArray(z.pets)) return false;
      var p = null;
      z.pets.forEach(function (q) { if (!p && q && typeof q === 'object' && String(q.id) === String(petId)) p = q; });
      if (!p) return false;
      var now = Date.now(), q = clamp(Math.round(+quality) || 1, 1, 3);
      if (!p.needs || typeof p.needs !== 'object') p.needs = {};
      NEEDS.forEach(function (k) { var v = +p.needs[k]; p.needs[k] = isFinite(v) ? clamp(v, MIN_NEED, 100) : 80; });
      if (!isFinite(+p.t) || +p.t <= 0) p.t = now;
      p.home = p.home !== false;
      settleNeeds(p, now, upVOf(z, 'bed'), upVOf(z, 'toys'));
      p.needs.food = clamp(p.needs.food + RESTO_FOOD[q] + (crate ? Math.round(RESTO_FOOD[q] * RESTO_FARM) : 0), MIN_NEED, 100);
      if (!treat) {
        p.resto = now;                                       // the pet tells about it next time in the house
        if (crate) p.restoFarm = 1;
      }
      try { localStorage.setItem('naukagry.zwierzak', JSON.stringify(z)); } catch (e) { return false; }
      return true;
    }
  };

  NG.register('zwierzak', {
    meta: { name: 'Zwierzątka', price: 'jedzenie od 10 ★', bg: '#fdeedd', pic: PIC, music: 'cozy' },
    ownMusic: true,
    medals: [
      { id: 'feeds10', stat: 'feeds', at: 10, tier: 1, text: '10 posiłków' },
      { id: 'days7', stat: 'days', at: 7, tier: 2, text: '7 dni opieki' },
      { id: 'days20', stat: 'days', at: 20, tier: 3, text: '20 dni opieki' },
      { id: 'adult', stat: 'adults', at: 1, tier: 3, text: 'Dorosłe zwierzątko' },
      { id: 'hearts5', stat: 'hearts', at: 5, tier: 3, text: '5 serduszek' }
    ],
    quests: [
      { id: 'feed', stat: 'feeds', n: [2, 3], text: 'Nakarm zwierzątko {n} razy' },
      { id: 'play', stat: 'plays', n: [1, 2], text: 'Pobaw się ze zwierzątkiem {n} {raz}', forms: ['raz', 'razy', 'razy'] },
      { id: 'belly', stat: 'bellies', n: [1], text: 'Pogłaszcz brzuszek zwierzątka' }
    ],
    stickers: [
      { id: 'feed', emoji: '🍎', name: 'Pierwszy posiłek' },
      { id: 'bath', emoji: '🛁', name: 'Pierwsza kąpiel' },
      { id: 'sleep', emoji: '🌙', name: 'Pierwsza drzemka' },
      { id: 'tickle', emoji: '😆', name: 'Łaskotki' },
      { id: 'dress', emoji: '🎀', name: 'Strojniś' },
      { id: 'belly', emoji: '💗', name: 'Brzuszek do góry' },
      { id: 'grown', emoji: '🌳', name: 'Dorosłe zwierzątko' },
      { id: 'full', emoji: '🏡', name: 'Pełny domek' },
      { id: 'decor', emoji: '🛋️', name: 'Urządzony domek' },
      { id: 'heart1', emoji: '💞', name: 'Pierwsze serduszko' },
      { id: 'trick', emoji: '🎪', name: 'Sztuczka' },
      { id: 'gift', emoji: '🎁', name: 'Prezent od zwierzątka' },
      { id: 'heart5', emoji: '💖', name: 'Pięć serduszek' },
      { id: 'gmeal', emoji: '🍽️', name: 'Obiad dla wszystkich' },
      { id: 'gbath', emoji: '🫧', name: 'Kąpiel dla wszystkich' },
      { id: 'pociag', emoji: '🚂', name: 'Pociąg zwierzaków' },
      { id: 'chowany', emoji: '🙈', name: 'Chowany w domku' },
      { id: 'zdjecie', emoji: '📸', name: 'Zdjęcie rodzinne' },
      { id: 'wazon', emoji: '💐', name: 'Bukiet z farmy' }
    ].concat(SP_ORDER.map(function (k) { return { id: 'sp-' + k, emoji: SP_STICKER[k], name: SP[k].n }; })),

    _drawPet: drawCritter, _geo: geo, _species: SP_ORDER,

    mount: function (el, ctx) {
      var NOW = Date.now();
      var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      // ---------- save (v2: several pets) + migration of the single-hedgehog save ----------
      var raw = ctx.load({}) || {};
      var save = {
        v: 2, pets: [], slots: 1, sel: 0, nextId: 1, basketDay: '', basketLeft: BASKET, careDay: '',
        diff: 0, best: {}, seenHelp: false, seenV2: true, seenLvl: false, lastSeen: 0, wearInit: false,
        seenLove: false, gifts: {}, learnDay: ''
      };
      if (Array.isArray(raw.pets)) { for (var rk in raw) save[rk] = raw[rk]; }
      else if (raw.needs && typeof raw.needs === 'object') {
        // v1: one hedgehog. It becomes pet #1 and keeps its name, needs, outfit; growth from its care days.
        var days = +ctx.getStat('days') || 0;
        var gp0 = days >= 7 ? GROW_AT[2] : days >= 3 ? GROW_AT[1] : Math.min(GROW_AT[1] - 1, days * 4);
        save.pets.push({ id: 1, sp: 'jez', name: raw.name, needs: raw.needs, t: raw.t, asleep: !!raw.asleep, wear: raw.wear, home: true, gp: gp0, stage: stageOf(gp0), gDay: '', gSrc: {}, gToday: 0 });
        save.nextId = 2; save.sel = 1;
        ['basketDay', 'basketLeft', 'careDay', 'diff', 'seenHelp', 'lastSeen', 'wearInit'].forEach(function (k) { if (raw[k] != null) save[k] = raw[k]; });
        if (raw.best && typeof raw.best === 'object') save.best = raw.best;
        save.seenV2 = false; save.wearInit = true;
      }
      if (typeof save.best !== 'object' || !save.best) save.best = {};
      if (!save.up || typeof save.up !== 'object' || Array.isArray(save.up)) save.up = {};
      if (!save.off || typeof save.off !== 'object' || Array.isArray(save.off)) save.off = {};
      (function () { var gf = {}, o = save.gifts; if (o && typeof o === 'object' && !Array.isArray(o)) for (var k in o) { var n = Math.floor(+o[k]); if (GIFT_BY[k] && n > 0) gf[k] = n; } save.gifts = gf; })();
      if (typeof save.learnDay !== 'string') save.learnDay = '';
      save.feedAll = !!save.feedAll;   // the Jedzenie sheet: the chosen pet or everyone (2.44)
      save.slots = clamp(Math.round(+save.slots || 1), 1, SLOT_PRICE.length);
      save.diff = save.diff ? 1 : 0;
      save.pets = save.pets.filter(function (p) { return p && typeof p === 'object'; });
      var maxId = 0;
      save.pets.forEach(function (p) {
        if (!SP[p.sp]) p.sp = 'jez';
        if (!isFinite(+p.id) || +p.id <= 0) p.id = ++maxId + 1000;
        maxId = Math.max(maxId, +p.id);
        if (typeof p.name !== 'string' || !p.name.trim()) p.name = SP[p.sp].names[0];
        if (!p.needs || typeof p.needs !== 'object') p.needs = {};
        NEEDS.forEach(function (k) { var v = +p.needs[k]; p.needs[k] = isFinite(v) ? clamp(v, MIN_NEED, 100) : 80; });
        if (!isFinite(+p.t) || +p.t <= 0) p.t = NOW;
        if (!p.wear || typeof p.wear !== 'object') p.wear = { head: null, neck: null, eyes: null };
        p.stage = clamp(p.stage | 0, 0, 2);   // never auto-grow from points (the child taps "Urośnij!") and never shrink
        p.gp = Math.max(0, +p.gp || 0, p.stage ? lvlGp(GROW_LVL[p.stage - 1]) : 0);
        if (!p.gSrc || typeof p.gSrc !== 'object') p.gSrc = {};
        p.home = p.home !== false; p.asleep = !!p.asleep;
        // love: a pet from before the hearts gets some for its care so far (at most just under 3 hearts)
        if (!(typeof p.love === 'number' && isFinite(p.love) && p.love >= 0)) p.love = Math.min(LOVE_AT[3] - 1, Math.round(p.gp * 0.5));
        if (!p.lSrc || typeof p.lSrc !== 'object') p.lSrc = {};
        if (spotsOf(p.sp).indexOf(p.spot) < 0) p.spot = pick(spotsOf(p.sp));
      });
      save.nextId = Math.max(+save.nextId || 1, maxId + 1);
      // never more pets at home than slots (a broken save): the rest go to the meadow
      (function () { var n = 0; save.pets.forEach(function (p) { if (p.home) { n++; if (n > save.slots) p.home = false; } }); })();
      if (save.pets.length && !save.pets.some(function (p) { return p.home; })) save.pets[0].home = true;

      // ---------- decorating (save.deco): owned things, wallpapers, floors and what stands where ----------
      // v4: items: [{ id, k, x, y, f, dz }], x/y fractions of the whole house (null = a built-in on its old automatic
      // spot), f flipped, dz a depth nudge (fraction of the house height) from "Do przodu" / "Do tyłu".
      // rooms: [{ wall, floor }] for the salon, the pets' room, bathroom and bedroom ('dom' = the room's own look).
      // pk: the old Pokoik save is imported (1: its welcome card still to show, 2: done).
      var DC = decoCatalog();
      function blankRooms() { var a = []; for (var i = 0; i < WORLD; i++) a.push({ wall: 'dom', floor: 'dom' }); return a; }
      (function () {
        var d = save.deco;
        if (!d || typeof d !== 'object' || Array.isArray(d)) {
          // a house before decorating: the old window, heart picture, plant and rug, all on their old spots
          d = save.deco = { v: 4, owned: {}, walls: ['dom'], floors: ['dom'], rooms: blankRooms(), items: [], nextId: 1, pk: 0, bath: 1, salon: 1 };
          DECO_BUILTIN.concat(DECO_BATH, DECO_SALON).forEach(function (k) { d.owned[k] = 1; d.items.push({ id: d.nextId++, k: k, x: null, y: null, f: false, dz: 0 }); });
          return;
        }
        function known(k) { return typeof k === 'string' && (!!DC.by[k] || (!DC.ok && /^[a-z]{2,16}$/.test(k))); }   // without Pokoik's art nothing of it is dropped
        function num(v) { return typeof v === 'number' && isFinite(v); }
        var own = {}, k;
        if (d.owned && typeof d.owned === 'object' && !Array.isArray(d.owned)) for (k in d.owned) { var n = Math.floor(+d.owned[k]); if (known(k) && n > 0) own[k] = Math.min(n, 99); }
        function surfs(a, B) {
          var out = ['dom'];
          if (Array.isArray(a)) a.forEach(function (x) { if (typeof x === 'string' && (B[x] || (!DC.ok && /^[a-z]{2,16}$/.test(x))) && out.indexOf(x) < 0) out.push(x); });
          return out;
        }
        var walls = surfs(d.walls, DC.wb), floors = surfs(d.floors, DC.fb);
        var used = {}, ids = {}, maxId = 0;
        var items = (Array.isArray(d.items) ? d.items : []).filter(function (it) {
          if (!it || typeof it !== 'object' || !known(it.k)) return false;
          used[it.k] = (used[it.k] || 0) + 1;
          return used[it.k] <= (own[it.k] || 0);
        }).slice(0, DECO_MAX).map(function (it) {
          var I = DC.by[it.k], auto = it.x == null && it.y == null && I && I.lay, id = Math.floor(+it.id);
          if (!(id > 0) || ids[id]) id = 0; else { ids[id] = 1; maxId = Math.max(maxId, id); }
          return { id: id, k: it.k, x: auto ? null : num(it.x) ? clamp(it.x, 0, 1) : 0.5, y: auto ? null : num(it.y) ? clamp(it.y, 0, 1) : 0.8, f: !!it.f, dz: num(it.dz) ? clamp(it.dz, -0.5, 0.5) : 0 };
        });
        var next = Math.max(Math.floor(+d.nextId) || 1, maxId + 1);
        items.forEach(function (it) { if (!it.id) it.id = next++; });
        // v3: the house is salon | room | bathroom, a third each (v1 had only the room, v2 had the room twice as wide)
        if (!(d.v >= 2)) items.forEach(function (it) { if (it.x != null) it.x = (1 + it.x) / 3; });
        else if (d.v === 2) items.forEach(function (it) { var x = it.x; if (x != null) it.x = x < 0.25 ? x * 4 / 3 : x > 0.75 ? 2 / 3 + (x - 0.75) * 4 / 3 : 1 / 3 + (4 * x - 1) / 6; });
        // v4: the bedroom joins on the right, so the house is 4/3 as wide and the old rooms keep their places
        if (!(d.v >= 4)) items.forEach(function (it) { if (it.x != null) it.x = it.x * 3 / 4; });
        // a wallpaper and floor for every room; before v4 there was one pair and it was in the pets' room
        var rooms = blankRooms();
        if (d.v >= 4 && Array.isArray(d.rooms)) d.rooms.slice(0, WORLD).forEach(function (r, i) {
          if (!r || typeof r !== 'object') return;
          if (walls.indexOf(r.wall) >= 0) rooms[i].wall = r.wall;
          if (floors.indexOf(r.floor) >= 0) rooms[i].floor = r.floor;
        });
        else { if (walls.indexOf(d.wall) >= 0) rooms[1].wall = d.wall; if (floors.indexOf(d.floor) >= 0) rooms[1].floor = d.floor; }
        // 2.40: the bathroom's tub, sink, mat, mirror, towel and shower became things like the others: every child
        // gets them once, standing on their old spots (auto), and can move them or put them in the box
        if (d.bath !== 1) DECO_BATH.forEach(function (k) { own[k] = Math.min(99, (own[k] || 0) + 1); items.push({ id: next++, k: k, x: null, y: null, f: false, dz: 0 }); });
        // 2.44: the same for the salon's sofa, floor lamp, picture, shelf and rug (over DECO_MAX they wait in the box)
        if (d.salon !== 1) DECO_SALON.forEach(function (k) { own[k] = Math.min(99, (own[k] || 0) + 1); if (items.length < DECO_MAX) items.push({ id: next++, k: k, x: null, y: null, f: false, dz: 0 }); });
        save.deco = { v: 4, owned: own, walls: walls, floors: floors, rooms: rooms, items: items, nextId: next, pk: d.pk === 1 || d.pk === 2 ? d.pk : 0, bath: 1, salon: 1, vase: d.vase };
      })();
      importPokoik();
      // Farma 6: one vase at most, and the bouquet in it (a save without one: the field bouquet)
      (function () {
        var dc = save.deco, v = dc.vase, seen = 0;
        if (dc.owned.wazon > 1) dc.owned.wazon = 1;
        dc.items = dc.items.filter(function (it) { return it.k !== 'wazon' || !seen++; });
        if (dc.owned.wazon) dc.vase = { bq: v && typeof v === 'object' && typeof v.bq === 'string' && /^bk_[a-z]{2,16}$/.test(v.bq) ? v.bq : 'bk_polny' };
        else delete dc.vase;
        VASE_BQ = dc.vase ? dc.vase.bq : '';
      })();

      // ---------- the old Pokoik game becomes the bedroom (once) ----------
      // Everything the child had in Pokoik is theirs here too (the owned counts add up, wallpapers and floors have the
      // same keys). Things standing in its first room stand in the bedroom on about the same spots; those from its
      // second room and anything over DECO_MAX wait in the box. The first room's wallpaper and floor go to the bedroom.
      // Never any stars, and the old key stays. Pokoik's floor starts at 0.68 of its height, the house's at 0.44, so
      // y is converted by band (wall or floor); a thing standing on another one (a teddy on the bed, a flower on a
      // shelf) keeps its height above that one's base and is drawn in front of it, like it was in Pokoik.
      function importPokoik() {
        var dc = save.deco; if (dc.pk || !DC.ok) return;
        var st = null;
        try { st = JSON.parse(localStorage.getItem('naukagry.pokoik')); } catch (e) { st = null; }
        if (!st || typeof st !== 'object' || Array.isArray(st)) { dc.pk = 2; return; }   // never played Pokoik
        var RA = NG.roomArt, own = st.owned && typeof st.owned === 'object' && !Array.isArray(st.owned) ? st.owned : {}, k, got = 0;
        function owned(k) { var n = Math.floor(+own[k]); return n > 0 ? n : 0; }
        for (k in own) if (RA.byKey[k] && DC.by[k] && owned(k)) { dc.owned[k] = Math.min(99, (dc.owned[k] || 0) + owned(k)); got++; }
        [['walls', DC.wb], ['floors', DC.fb]].forEach(function (o) {
          if (Array.isArray(st[o[0]])) st[o[0]].forEach(function (x) { if (typeof x === 'string' && x !== 'dom' && o[1][x]) { got++; if (dc[o[0]].indexOf(x) < 0) dc[o[0]].push(x); } });
        });
        if (!got) { dc.pk = 2; return; }   // nothing in it (a broken save): no news card
        var r1 = st.rooms && typeof st.rooms === 'object' && st.rooms.r1 && typeof st.rooms.r1 === 'object' ? st.rooms.r1 : {};
        if (dc.walls.indexOf(r1.wall) >= 0) dc.rooms[3].wall = r1.wall;
        if (dc.floors.indexOf(r1.floor) >= 0) dc.rooms[3].floor = r1.floor;
        // the first room as Pokoik showed it: known things, never more than owned, drawn in this order within a layer
        var used = {}, list = (Array.isArray(r1.items) ? r1.items : []).filter(function (it) {
          if (!it || typeof it !== 'object' || !RA.byKey[it.k] || !DC.by[it.k] || !isFinite(+it.x) || !isFinite(+it.y)) return false;
          used[it.k] = (used[it.k] || 0) + 1;
          return used[it.k] <= owned(it.k);
        }).map(function (it) { return { k: it.k, x: clamp(+it.x, 0, 1), y: clamp(+it.y, 0, 1), f: !!it.f, I: RA.byKey[it.k] }; });
        // Pokoik's screen and one room of the house in item units (a portrait phone); the floors start at PF and HF
        var PW = 320, PH = 560, ZW = 400, ZH = 600, PF = 0.68, HF = 0.44;
        // The name plate hangs at the top of the wall in the middle of the room: its bottom is at about 0.1 of the
        // height on every screen, and it is up to ~80 units wide to each side of the middle for a long name. A wall
        // thing that would cover it moves down until its top is below the plate even on the shortest room (a wide
        // screen: about 528 units high, RU); what stands on a shelf moves with the shelf, lights over a window too.
        var RU = 528;
        function wallY(it) {
          var I = it.I, y = it.y / PF * HF, lo = 0.11 + I.h / RU;
          if (I.at === 'wall' && Math.abs(it.x - 0.5) * ZW < I.w / 2 + 80 && y < lo) y = Math.min(lo, HF - 14 / ZH);
          return y;
        }
        // the wall and the rugs first, so a shelf is placed before what stands on it
        function conv(it, i) {
          var I = it.I, b = null;
          // what it stands on: a standing thing drawn before it (so it was in front of it) or a shelf on the wall,
          // under it and so close below that its feet are within that thing's height (or a little above its top:
          // it is put down onto it); the nearest one wins
          if (I.L === 2) list.forEach(function (o, j) {
            var J = o.I;
            if (o === it || !(J.L === 2 && j < i || J.L === 1 && J.at === 'wall' && it.y < PF)) return;
            if (Math.abs(it.x - o.x) * PW < J.w / 2 && o.y > it.y && o.y - (J.h + 28) / PH <= it.y && (!b || o.y < b.y)) b = o;
          });
          var hw = Math.min(0.12, I.w / 2 / ZW / WORLD), x, y, dz = 0;
          it.b = b;
          if (b) {
            x = b.nx + (it.x - b.x) * PW / ZW / WORLD;
            y = b.ny - Math.min(b.y - it.y, b.I.h / PH) * PH / ZH;
            if (b.I.L === 2) dz = Math.max(0, b.ny + b.dz - y) + 0.002;
          } else if (I.L === 1) y = clamp(wallY(it), (I.h + 6) / ZH, HF - 14 / ZH);   // within the wall (as ipos keeps it)
          else if (I.L === 0) y = HF + Math.max(0, it.y - PF) / (1 - PF) * (1 - HF);
          // standing on the floor; one that stood on nothing above the floor in Pokoik stands at the back of the floor
          else y = Math.max(HF + 0.012, HF + Math.max(0, it.y - PF) / (1 - PF) * (1 - HF));
          if (!b) x = (WORLD - 1 + it.x) / WORLD;
          it.nx = clamp(x, (WORLD - 1) / WORLD + hw, 1 - hw); it.ny = clamp(y, 0, 1); it.dz = clamp(dz, -0.5, 0.5);
        }
        list.forEach(function (it, i) { if (it.I.L !== 2) conv(it, i); });
        list.forEach(function (it, i) { if (it.I.L === 2) conv(it, i); });
        list.forEach(function (it) {
          // the rest waits in the box, and so does a thing whose base went there (it would hang in the air)
          if (dc.items.length >= DECO_MAX || it.b && !it.b.put) return;
          dc.items.push({ id: dc.nextId++, k: it.k, x: it.nx, y: it.ny, f: it.f, dz: it.dz });
          it.put = true;
        });
        dc.pk = 1;
      }

      // ---------- Jeżyk w biegu wardrobe (read-only) ----------
      function jezyk() {
        try { var j = JSON.parse(localStorage.getItem('naukagry.jezyk')) || {}; return { owned: (j.owned && typeof j.owned === 'object') ? j.owned : {}, wear: (j.wear && typeof j.wear === 'object') ? j.wear : {} }; }
        catch (e) { return { owned: {}, wear: {} }; }
      }
      function validWear(p) {
        var own = jezyk().owned, w = {};
        if (!p) return w;
        ITEMS.forEach(function (it) { if (p.wear[it.slot] === it.id && own[it.id]) w[it.slot] = it.id; });
        return w;
      }
      var wearCache = {};
      function wearOf(p) { return wearCache[p.id] || (wearCache[p.id] = validWear(p)); }

      // ---------- pets ----------
      function byId(id) { for (var i = 0; i < save.pets.length; i++) if (save.pets[i].id === id) return save.pets[i]; return null; }
      function homePets() { return save.pets.filter(function (p) { return p.home; }); }
      function meadowPets() { return save.pets.filter(function (p) { return !p.home; }); }
      function sel() { var p = byId(save.sel); if (p && p.home) return p; var h = homePets()[0] || null; if (h) save.sel = h.id; return h; }
      function freeSlots() { return save.slots - homePets().length; }

      var rt = {};                // runtime state per pet id (position, animation)
      function R(p) {
        var r = rt[p.id];
        if (!r) {
          r = rt[p.id] = { x: 0, y: 0, tx: 0, ty: 0, face: Math.random() < 0.5 ? 1 : -1, walking: false, legs: 0, hop: -1, wig: 0, happy: 0, spin: 0, ball: 0,
            belly: 0, roll: 0, rollIn: false, pm: 0, rub: 0, rubbed: false, purr: 0, wagT: 0, earT: rnd(2, 6), earK: 0, wanderT: rnd(1, 3), seed: Math.random() * 10, zT: rnd(0, 1), wakeT: -1, placed: false };
        }
        return r;
      }

      // ---------- DOM ----------
      var root = document.createElement('div'); root.className = 'zw';
      var style = document.createElement('style'); style.textContent = CSS; root.appendChild(style);
      var top = document.createElement('div'); top.className = 'zw-top'; root.appendChild(top);
      var cvWrap = document.createElement('div'); cvWrap.className = 'zw-cv'; root.appendChild(cvWrap);
      var cv = document.createElement('canvas'); cvWrap.appendChild(cv);
      var growBtn = document.createElement('button'); growBtn.type = 'button'; growBtn.className = 'zw-grow'; growBtn.hidden = true;
      growBtn.innerHTML = 'Urośnij! <span aria-hidden="true">✨</span>'; cvWrap.appendChild(growBtn);
      growBtn.onclick = function () { if (!growBtn.hidden) growUp(sel()); };
      // decorating: the "Urządź" button in the room's corner, a tip line and the toolbar for a chosen thing
      var decoBtn = document.createElement('button'); decoBtn.type = 'button'; decoBtn.className = 'zw-deco'; decoBtn.hidden = true;
      decoBtn.innerHTML = ICON.deco + '<span>Urządź</span>'; cvWrap.appendChild(decoBtn);
      decoBtn.onclick = function () { enterDeco(); };
      // arrows at the sides of the wall: to the next room (salon | the pets' room | bathroom | bedroom)
      function navBtn(side) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-nav ' + (side < 0 ? 'l' : 'r'); b.hidden = true;
        b.innerHTML = '<b aria-hidden="true">' + (side < 0 ? '‹' : '›') + '</b><span></span>';
        b.onclick = function () { if (kiss || food || drag) return; var t = clamp(room + side, 0, WORLD - 1); if (t === room) return; goRoom(t); ctx.sfx('whoosh'); };
        cvWrap.appendChild(b); return b;
      }
      var navL = navBtn(-1), navR = navBtn(1);
      var navK = '';
      function syncNav() {
        var on = ((mode === 'home' || mode === 'deco') && !kiss && !food && !sheet) || (mode === 'chowany' && GS && !GS.done && GS.ph !== 'count'), l = on && room > 0 ? room - 1 : null, r = on && room < WORLD - 1 ? room + 1 : null;
        var k = l + '|' + r + '|' + Math.round(FY * S);
        if (k === navK) return; navK = k;
        [[navL, l], [navR, r]].forEach(function (o) {
          o[0].hidden = o[1] == null;
          if (o[1] != null) { var nm = ROOM_N[o[1]]; o[0].querySelector('span').textContent = nm; o[0].setAttribute('aria-label', 'Idź: ' + nm); }
          o[0].style.top = Math.max(70, FY * S * 0.52 - 26) + 'px';
        });
      }
      var decoTip = document.createElement('div'); decoTip.className = 'zw-tip'; decoTip.hidden = true;
      decoTip.textContent = 'Przesuwaj rzeczy palcem albo dotknij jednej.'; cvWrap.appendChild(decoTip);
      var tools = document.createElement('div'); tools.className = 'zw-tools'; tools.hidden = true; cvWrap.appendChild(tools);
      [['flip', 'Obróć'], ['front', 'Do przodu'], ['back', 'Do tyłu'], ['stow', 'Schowaj']].forEach(function (d) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-a', d[0]);
        b.innerHTML = ((NG.roomArt && NG.roomArt.icons && NG.roomArt.icons[d[0]]) || '') + '<span>' + d[1] + '</span>';
        tools.appendChild(b);
      });
      tools.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && mode === 'deco') decoTool(b.getAttribute('data-a')); });
      var bar = document.createElement('div'); bar.className = 'zw-bb'; root.appendChild(bar);
      el.appendChild(root);
      var g = cv.getContext('2d');

      var W = 1, H = 1, DPR = 1, S = 1, LW = 400, LH = 600, FY = 330, HS = 2.4;
      // the house is four rooms side by side (salon | the pets' room | bathroom | bedroom), each as wide as the screen, seen from
      // further away (Z < 1 zooms out; S includes it). LW is the whole house in home/deco and the screen elsewhere; VW is
      // the screen, room the one on it, camX its left edge in the house (camT where the camera glides to).
      var VW = 400, Z = 1, room = 1, camX = 0, camT = null, camInit = false, worldW0 = 0, markers = [];
      if (NG.zwRoom === 'sypialnia') room = 3;   // an old link to Pokoik (index.html) opens the bedroom
      NG.zwRoom = null;
      var mode = 'home';           // home | bath | polana | catch | hide | aport | dig | bubbles | dance | wheel
      var raf = 0, running = true, last = 0, T = 0, timers = [], hudT = 0, saveT = 0, hintT = rnd(16, 24), duoT = rnd(10, 16);
      var parts = [], speech = null, food = null, bath = null, dark = 0, duo = null, curMusic = null, play = null, playT = rnd(8, 25);
      var GS = null, sheet = null, overlay = null, panel = null, growQ = [];
      var trickBar = false, gift = null, giftT = rnd(25, 50), kiss = null, kissAt = -999;   // love: trick buttons, a present on the floor, a kiss
      var taps = [], drag = null, plate = { x: 0, y: 0, w: 0, h: 0 };
      var IS = 1, bgC = null, bgK = 1, bgDirty = true, decoSel = null, boxBadge = null;   // decorating: item scale, cached wall+floor (bgK: its scale), selected item

      function later(fn, ms) { var id = setTimeout(function () { var i = timers.indexOf(id); if (i >= 0) timers.splice(i, 1); fn(); }, ms); timers.push(id); return id; }
      function persist() { save.lastSeen = Date.now(); ctx.save(save); }
      function isMini(m) { return !!MG[m || mode]; }

      // ---------- needs over real time ----------
      function settleP(p, now) { settleNeeds(p, now, upV('bed'), upV('toys')); }
      function settle(now) { save.pets.forEach(function (p) { settleP(p, now); }); }
      function addNeed(p, k, n, cap) {
        if (!p) return;
        settleP(p, Date.now());
        var v = clamp(p.needs[k] + n, MIN_NEED, 100);
        if (cap != null) v = Math.max(p.needs[k], Math.min(v, cap));
        p.needs[k] = v;
      }
      function isTired(p) { return !p.asleep && p.needs.sleep < LOW_NEED; }
      function minNeed(p) { return Math.min(p.needs.food, p.needs.fun, p.needs.clean, p.needs.sleep); }
      function lowest(p) { var k = 'food'; NEEDS.forEach(function (n) { if (p.needs[n] < p.needs[k]) k = n; }); return k; }
      function cared() { var d = today(); if (save.careDay !== d) { save.careDay = d; ctx.stat('days', 1); } }
      function upLv(k) { return clamp(save.up[k] | 0, 0, UPB[k].v.length - 1); }
      function upV(k) { return UPB[k].v[save.off[k] ? 0 : upLv(k)]; }
      function basket() {
        if (save.basketDay !== today()) { save.basketDay = today(); save.basketLeft = upV('basket'); }
        return Math.min(save.basketLeft, upV('basket'));
      }

      // ---------- growth ----------
      function growLeft(p) { return p.gDay === today() ? Math.max(0, GP_DAY - (p.gToday || 0)) : GP_DAY; }
      function grow(p, src) {
        if (!p || !p.home) return 0;
        var d = today();
        if (p.gDay !== d) { p.gDay = d; p.gSrc = {}; p.gToday = 0; }
        var have = p.gSrc[src] || 0, amt = Math.min(GP[src] || 1, GP_SRC_CAP[src] - have, GP_DAY - p.gToday);
        if (amt <= 0) return 0;
        var L0 = levelOf(p.gp), ready0 = canGrow(p);
        p.gSrc[src] = have + amt; p.gToday += amt; p.gp += amt;
        var r = R(p), L1 = levelOf(p.gp);
        burst('grow', r.x, r.y - 30 * petScale(p), 3);
        if (L1 > L0) levelUp(p, L1, !ready0 && canGrow(p));
        renderChips(); syncGrow();
        return amt;
      }
      function levelUp(p, L, ready) {
        var r = R(p), s = petScale(p);
        ctx.toast(p.name + ' ma poziom ' + L + '!');
        later(function () { ctx.sfx('star'); }, 120);
        popText('poz. ' + L + '!', r.x, r.y - 52 * s, PURPLE);
        burst('spark', r.x, r.y - 40 * s, 4);
        if (ready && mode === 'home') later(function () { if (p.home && canGrow(p) && !p.asleep) say(p, 'Hura! Mogę urosnąć!', 2.4); }, 900);
      }
      // the stage changes only when the child taps "Urośnij!"
      function growUp(p) {
        if (!p || !p.home || !canGrow(p) || overlay || panel || mode !== 'home') return;
        p.stage++; persist();
        growBtn.hidden = true;
        statsPets();
        growQ.push(p.id); showGrowCard();
        syncGrow();
      }
      function syncGrow() {
        var p = sel(), show = !!(mode === 'home' && p && !p.asleep && canGrow(p) && !food && !overlay && !panel && !(rt[p.id] && rt[p.id].belly > 0));
        if (growBtn.hidden === show) growBtn.hidden = !show;
      }
      function growFrac(p) {
        var L = levelOf(p.gp), a = lvlGp(L), b = lvlGp(L + 1);
        return clamp((p.gp - a) / (b - a), 0, 1);
      }

      // ---------- love (serduszka) ----------
      function hearts(p) { return heartsOf(p.love || 0); }
      function loveLeft(p) { return p.lDay === today() ? Math.max(0, LOVE_DAY - (p.lToday || 0)) : LOVE_DAY; }
      function addLove(p, src, n) {
        if (!p || !p.home) return 0;
        var d = today();
        if (p.lDay !== d) { p.lDay = d; p.lSrc = {}; p.lToday = 0; }
        var have = p.lSrc[src] || 0, amt = Math.min(n || 1, (LOVE_SRC_CAP[src] || 1) - have, LOVE_DAY - p.lToday);
        if (amt <= 0) return 0;
        var H0 = hearts(p);
        p.lSrc[src] = have + amt; p.lToday += amt; p.love = (p.love || 0) + amt;
        later(function () { if (mode === 'home' && p.home && rt[p.id]) { var r = R(p), s = petScale(p); popText('+♥', r.x - r.face * 18 * s, r.y - 48 * s, '#e8559a', 1.4); } }, 420);
        var H1 = hearts(p);
        if (H1 > H0) { growQ.push({ love: p.id, h: H1 }); ctx.stat('hearts', H1, 'max'); }
        fillChip(p); persist();
        return amt;
      }
      // the first visit of a day; a visit the day after the last one gives one more
      function helloLove(p) {
        var d = today();
        if (!p || !p.home || p.lHello === d) return;
        var streak = p.lHello === dayAgo(1);
        p.lHello = d; addLove(p, 'hello', streak ? 2 : 1);
      }
      // good answers or a finished set in Matma, Angielski or Polski today (the shared diary): the pets are proud, once a day
      function learnedToday() {
        var j; try { j = JSON.parse(localStorage.getItem('dziennik.v1')); } catch (e) { j = null; }
        var d = j && j.days && j.days[today()];
        if (!d || typeof d !== 'object') return false;
        return Object.keys(d).some(function (a) {
          var A = d[a]; if (a === 'naukagry' || !A || typeof A !== 'object') return false;
          return Object.keys(A).some(function (t) { var r = A[t]; return !!r && ((+r.ok || 0) > 0 || (+r.sets || 0) > 0); });
        });
      }
      function learnLove(delay) {
        if (save.learnDay === today() || !homePets().length || !learnedToday()) return;
        save.learnDay = today();
        homePets().forEach(function (p) { addLove(p, 'learn', 1); });
        persist();
        later(function () {
          var p = sel();
          if (mode !== 'home' || !p || p.asleep || food || overlay || kiss) return;
          var r = R(p); r.hop = 0; r.happy = 1.8; burst('heart', r.x, r.y - 40 * petScale(p), 5);
          say(p, 'Brawo za naukę! Jestem z Ciebie ' + vb(p.name, 'dumny', 'dumna') + '!', 2.8);
        }, delay || 0);
      }
      function loveSay(p) {
        var h = hearts(p), head = 'Serduszka: ' + h + ' z 5. ' + LOVE_SAY[h];
        var tips = [p.spotKnown ? 'Najbardziej lubię głaskanie ' + SPOT_NAME[p.spot] + '!' : 'Poszukaj, gdzie najbardziej lubię głaskanie!',
          'Odwiedzaj mnie codziennie!', vb(p.name, 'Gdy jestem głodny, nakarm mnie!', 'Gdy jestem głodna, nakarm mnie!'),
          'Daj mi moje ulubione jedzenie!', 'Ucz się w Matmie, Angielskim i Polskim!', 'Pogłaszcz mi brzuszek!'];
        say(p, h >= 5 ? head : loveLeft(p) <= 0 ? head + ' Jutro znowu urosną!' : head + ' ' + pick(tips), 3.6);
      }
      // stroking the secret favourite place: more hearts, and the pet tells where it is the first time
      function spotStroke(p, r, x, y) {
        r.spotN = (r.spotN || 0) + 1;
        burst('heart', x, y - 14, 1);
        if (r.spotN % 6) return;
        if (!p.spotKnown) {
          p.spotKnown = true; r.happy = 1.6; r.wagT = 1.5; ctx.sfx('combo');
          say(p, 'Ooo! Tu najbardziej lubię!', 2.2); burst('heart', x, y - 10, 5);
        }
        addLove(p, 'spot', 1); persist();
      }
      // walking to a spot (the child called it, a greeting, a present); cb runs on arrival
      function callTo(p, x, y, cb, k) {
        var r = R(p), mg = edge(p);
        r.call = { x: clamp(x, mg, LW - mg), y: clamp(y, floorY(0), floorY(1)), cb: cb || null, k: k || 2.2 };
        r.visit = null;
      }
      function following(p) { return !!(drag && drag.kind === 'call' && drag.id === p.id); }
      function arrive(p, r) {
        var c = r.call; r.call = null; r.tx = r.x; r.ty = r.y; r.wanderT = rnd(4, 7);
        if (c.cb) { c.cb(); return; }
        r.hop = 0; r.happy = Math.max(r.happy, 1.2); burst('heart', r.x, r.y - 40 * petScale(p), 2);
      }
      function stopCalls() { toyStop(); homePets().forEach(function (p) { var r = rt[p.id]; if (r) { r.call = null; r.carry = null; r.trick = null; } }); }
      // a tap on the floor: with 1 heart the pet runs there, with 2 it follows the finger
      function floorTap(e, q) {
        var p = sel(); if (!p || p.asleep || q.y < FY - 6) return false;
        var r = R(p); if (r.carry || r.trick || r.belly > 0 || r.roll > 0 || inPlay(p)) return false;
        if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
        var h = hearts(p);
        if (h >= 1 && toyPlay && toyPlay.id === p.id) toyStop();
        if (h < 1) {
          if (Math.abs(q.x - r.x) > 8) r.face = q.x > r.x ? 1 : -1;
          if (!speech && Math.random() < 0.4) say(p, pick(['Hm?', 'Co tam jest?']), 1.1);
          return false;
        }
        callTo(p, q.x, q.y);
        if (!speech && Math.random() < 0.45) say(p, pick(['Już idę!', 'Biegnę!', 'Lecę!']), 1.1);
        ctx.sfx('tap');
        if (h >= 2) { capture(e); drag = { kind: 'call', id: p.id }; return true; }
        return false;
      }
      // pets with 2 hearts run to the front to say hello when the house opens
      function greetRun() {
        var list = homePets().filter(function (p) { return !p.asleep && hearts(p) >= 2; }), n = list.length;
        list.forEach(function (p, i) {
          callTo(p, camX + VW / 2 + (i - (n - 1) / 2) * Math.min(95, VW / (n + 1)), floorY(0.9), function () {
            var r = R(p), h = hearts(p); r.hop = 0; r.happy = 2; r.wagT = 2;
            if (h >= 4 && !reduce && !SP[p.sp].hog) r.spin = 0.001;
            burst('heart', r.x, r.y - 44 * petScale(p), h >= 4 ? 7 : 4); ctx.sfx('jump');
          }, 2.6);
        });
      }
      function doTrick(k) {
        var p = sel(); if (!p || p.asleep || mode !== 'home' || food || hearts(p) < 3) return;
        var r = R(p); if (r.trick || r.carry || r.belly > 0 || r.roll > 0) return;
        stopPlay(); if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
        if (toyPlay && toyPlay.id === p.id) toyStop();
        r.call = null; r.visit = null; r.walking = false; r.tx = r.x; r.ty = r.y; r.hop = -1; r.spin = 0; r.ball = 0;
        var t = TRICK_BY[k]; r.trick = { k: k, t: 0, dur: reduce ? Math.min(t.dur, 0.6) : t.dur };
        ctx.sfx(t.sfx); say(p, t.say, 1.2);
      }
      // a pet with 4 hearts sometimes sniffs by the wall, finds something and brings it to the front (once a day each)
      function giftTick(dt) {
        if (gift) { gift.t += dt; return; }
        giftT -= dt; if (giftT > 0) return;
        giftT = rnd(20, 40);
        if (!playQuiet() || kiss || trickBar) return;
        var d = today(), list = homePets().filter(function (p) { var r = rt[p.id]; return !p.asleep && hearts(p) >= 4 && r && onScreen(r.x) && p.giftDay !== d && r && !busy(p, r) && !inPlay(p) && !(duo && (duo.a === p.id || duo.b === p.id)); });
        if (!list.length) return;
        var p = pick(list), k = pick(GIFTS).k, mg = edge(p);
        callTo(p, clamp(R(p).x + rnd(-VW, VW) * 0.3, camX + mg, camX + VW - mg), floorY(0.02), function () {
          var r = R(p); r.wig = 0.8; r.carry = k; ctx.sfx('pop');
          popText('!', r.x, r.y - 52 * petScale(p), GOLD, 1);
          later(function () {
            if (mode !== 'home' || !p.home || p.asleep || !rt[p.id] || R(p).carry !== k) return;
            callTo(p, camX + VW / 2 + rnd(-50, 50), floorY(0.88), function () {
              var r2 = R(p), m = mouthAt(p); r2.carry = null; p.giftDay = today(); persist();
              gift = { id: p.id, k: k, x: clamp(m.x + r2.face * 10, camX + 30, camX + VW - 30), y: r2.y + 4, t: 0 };
              r2.happy = 1.6; r2.wagT = 2; ctx.sfx('land');
              say(p, 'Mam coś dla Ciebie!', 2.4);
            }, 1.6);
          }, 700);
        }, 1.3);
      }
      function takeGift() {
        var G0 = gift; gift = null; if (!G0) return;
        save.gifts[G0.k] = (save.gifts[G0.k] || 0) + 1; ctx.stat('gifts', 1); ctx.sticker('gift'); persist();
        var p = byId(G0.id);
        ctx.sfx('star'); burst('spark', G0.x, G0.y - 14, 6);
        ctx.toast((p ? p.name + ' daje Ci prezent: ' : 'Prezent: ') + GIFT_BY[G0.k].n + '!');
        if (p && p.home && !p.asleep) { var r = R(p); r.hop = 0; r.happy = 2; burst('heart', r.x, r.y - 40 * petScale(p), 5); say(p, pick(['To dla Ciebie!', 'Podoba Ci się?', vb(p.name, 'Sam to znalazłem!', 'Sama to znalazłam!')]), 2); }
      }
      // 5 hearts: the pet comes up close and kisses the screen
      var KISS_DUR = 2.7;
      function startKiss(p) {
        if (!p || !p.home || p.asleep || kiss || mode !== 'home' || overlay || sheet || food) return;
        stopPlay(); toyStop(); speech = null; kiss = { id: p.id, t: 0 }; kissAt = T;
        ctx.sfx('whoosh'); later(function () { if (kiss) ctx.sfx('bubble'); }, 750);
        ctx.stat('kisses', 1);
      }
      function statsPets() {
        var adults = save.pets.filter(function (p) { return p.stage >= 2; }).length;
        if (adults) { ctx.stat('adults', adults, 'max'); ctx.sticker('grown'); }
        ctx.stat('pets', save.pets.length, 'max');
        var nh = homePets().length; ctx.stat('home', nh, 'max');
        if (nh >= 3) ctx.sticker('full');
      }

      // ---------- layout ----------
      function floorY(k) {
        var band = LH - FY;
        if (!house()) return FY + band * (0.3 + 0.48 * k);
        var t = Math.min(band * 0.3, 70), b = Math.min(band * 0.22, 80);   // the far house floor reaches close to the wall
        return FY + t + (band - t - b) * k;
      }

      function crowd() { var n = homePets().length; return n <= 1 ? 1 : n === 2 ? 0.86 : n === 3 ? 0.76 : 0.68; }
      function petScale0(p, y) {
        var k = clamp((y - floorY(0)) / Math.max(1, floorY(1) - floorY(0)), 0, 1);
        return HS * crowd() * (0.9 + 0.12 * k) * sizeK(p.sp);
      }
      // a pet snuggled into a shared bed is a bit smaller (it shrinks as it gets there) so up to four fit
      function petScale(p) {
        var r = R(p), s = petScale0(p, r.y);
        if (p.asleep && p.home) {
          var sp = nests()[p.id];
          if (sp && sp.k < 1) s *= 1 - (1 - sp.k) * clamp(1 - (Math.hypot(r.x - sp.x, r.y - sp.y) - 4) / 40, 0, 1);
        }
        return s;
      }
      // how far from the walls a pet must stay so its tail or nose never leaves the screen
      function edge(p) { var G = geo(p.sp, p.stage); return Math.min(VW / 2 - 4, Math.max(VW * 0.14, Math.max(-G.x0, G.x1) * petScale0(p, R(p).y) + 4)); }
      // ---------- the house and the camera ----------
      function house() { return mode === 'home' || mode === 'deco' || mode === 'chowany'; }   // Chowany is played in the house
      function camMax() { return Math.max(0, LW - VW); }
      function camGo(x, now) { camT = clamp(x, 0, camMax()); if (now) { camX = camT; camT = null; } }
      function roomOf(x) { return clamp(Math.floor(x / VW), 0, WORLD - 1); }
      // to the room a pet is in (a pet chosen in another room)
      function camFocus(x) { if (house() && roomOf(x) !== room) goRoom(roomOf(x)); }
      // another room on the screen; at home the awake pets come along through the doorway
      function goRoom(i, now) {
        if (i === room && !now) return;
        var from = room; room = i; camGo(VW * i, now);
        if (mode === 'home') bringPets(from);
      }
      function bringPets(from) {
        var x0 = VW * room, n = 0;
        homePets().forEach(function (p) {
          var r = rt[p.id]; if (!r || p.asleep || roomOf(r.x) === room || eatOf(p) || r.belly > 0) return;
          if (toyPlay && toyPlay.id === p.id) toyStop();
          if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
          if (inPlay(p)) stopPlay();
          var left = from < room, mg = edge(p);
          r.x = left ? x0 - mg * 0.5 - n * 30 : x0 + VW + mg * 0.5 + n * 30; r.tx = r.x; r.visit = null; r.trick = null; r.roll = 0;
          callTo(p, x0 + VW * (left ? rnd(0.2, 0.45) : rnd(0.55, 0.8)), floorY(rnd(0.2, 0.9)), null, 2.6);
          n++;
        });
      }
      // a random x in the room the pet is in
      function roomX(p, mg) { var a = VW * roomOf(R(p).x); return rnd(a + mg, Math.max(a + mg, a + VW - mg)); }
      var ROOM_N = ['Salon', 'Pokój', 'Łazienka', 'Sypialnia'];
      function viewX(a, b) { return camX + VW * rnd(a, b); }   // a spot on the screen (fractions of its width)
      function onScreen(x, m) { return x > camX - (m || 0) && x < camX + VW + (m || 0); }
      function placePet(p, i, n) {
        var r = R(p);
        r.x = camX + VW * (n <= 1 ? 0.5 : 0.25 + 0.5 * i / (n - 1)); r.y = floorY(n <= 1 ? 0.45 : [0.55, 0.25, 0.8][i % 3]);
        r.tx = r.x; r.ty = r.y; r.placed = true;
      }
      function layout() {
        var rc = cvWrap.getBoundingClientRect();
        W = Math.max(1, rc.width); H = Math.max(1, rc.height);
        DPR = Math.min(3, window.devicePixelRatio || 1);
        cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
        var S0 = clamp(Math.min(W / 400, H / 560), 0.6, 2.6), VW0 = W / S0, LH0 = H / S0;
        HS = clamp(Math.min(VW0 * 0.46 / 64, LH0 * 0.27 / 50), 1.2, 3.4);   // pets keep their size; the house is seen from further away
        Z = house() ? 0.7 : 1;                                                // about twice the room's area on the screen
        S = S0 * Z; VW = W / S; LW = house() ? VW * WORLD : VW; LH = H / S;
        FY = Math.round(LH * (house() ? 0.44 : 0.5));
        IS = clamp(HS * 0.5, 0.7, 1.8);   // furniture grows with the pets
        bgDirty = true;
        var hp = homePets();
        if (!house()) { if (GS && MG[mode] && MG[mode].layout) MG[mode].layout(); if (!raf) draw(); return; }   // pets keep their places in the house while away
        if (worldW0 && worldW0 !== LW) {                // the screen changed size: everything in the house keeps its place
          var kw = LW / worldW0;
          hp.forEach(function (p) { var r = R(p); r.x *= kw; r.tx *= kw; if (r.call) r.call.x *= kw; });
          camX *= kw; if (camT != null) camT *= kw; if (gift) gift.x *= kw;
        }
        worldW0 = LW;
        if (!camInit) camInit = true;
        if (camT == null) camX = VW * room; else camT = VW * room;
        hp.forEach(function (p, i) {
          var r = R(p);
          if (!r.placed) placePet(p, i, hp.length);
          var mg = edge(p); r.x = clamp(r.x, mg, LW - mg); r.tx = clamp(r.tx, mg, LW - mg);
          r.y = clamp(r.y, floorY(0), floorY(1)); r.ty = clamp(r.ty, floorY(0), floorY(1));
        });
        // sleepers are already in their places (in a bed or on the floor) and don't slide there after a resize
        nestC = null;
        hp.forEach(function (p) { if (p.asleep) { var r = R(p), sp = sleepSpot(p); r.x = r.tx = sp.x; r.y = r.ty = sp.y; if (sp.face) r.face = sp.face; } });
        if (GS && MG[mode] && MG[mode].layout) MG[mode].layout();
        if (decoSel) placeTools();
        if (!raf) draw();
      }

      // ---------- speech + particles ----------
      function say(p, text, dur) { if (!p) return; speech = { text: text, t: dur || 2.4, id: p.id }; }
      function burst(kind, x, y, n, o) {
        if (reduce) n = Math.ceil(n / 2);
        for (var i = 0; i < n; i++) {
          var q = { kind: kind, x: x + rnd(-10, 10), y: y + rnd(-6, 6), vx: rnd(-40, 40), vy: rnd(-90, -40), t: 0, life: rnd(0.9, 1.4), r: rnd(5, 9), rot: rnd(0, 6), col: LEAF_COLS[i % LEAF_COLS.length] };
          if (o) for (var k in o) q[k] = typeof o[k] === 'function' ? o[k](i) : o[k];
          parts.push(q);
        }
      }
      function popText(text, x, y, col, life) { parts.push({ kind: 'text', text: text, x: x, y: y, vx: 0, vy: life ? -24 : -50, t: 0, life: life || 0.9, col: col || '#cf412d' }); }
      function purr() {
        if (!NG.sound.pref().sfx) return;
        try { NG.sound.tone({ f: 70, to: 58, dur: 0.32, type: 'sawtooth', vol: 0.05, attack: 0.04 }); NG.sound.tone({ f: 140, to: 120, dur: 0.3, type: 'sine', vol: 0.08, attack: 0.04 }); } catch (e) {}
      }

      // ---------- top: pet chips ----------
      var chipEls = {};
      function renderChips() {
        top.innerHTML = ''; chipEls = {};
        top.classList.toggle('many', homePets().length >= 3);
        var cur = sel();
        homePets().forEach(function (p) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-chip' + (cur && p.id === cur.id ? ' on' : '') + (p.asleep ? ' zz' : '') + (canGrow(p) ? ' ready' : '');
          b.setAttribute('aria-label', p.name);
          b.innerHTML = '<span class="hd"><canvas width="92" height="80"></canvas><span class="tx"><span class="nm"></span><span class="st"></span><span class="zw-gb"><i></i></span></span></span>' +
            '<span class="nb">' + NEEDS.map(function (k) { return '<span class="nr" data-k="' + k + '">' + ICON[k] + '<span class="zw-bar"><i></i></span></span>'; }).join('') + '</span>' +
            '<span class="wb" aria-hidden="true"></span>';
          b.querySelector('.nm').textContent = p.name;
          if (p.name.length >= 7) b.querySelector('.nm').style.fontSize = p.name.length >= 8 ? '.86rem' : '.96rem';   // long names shrink a little instead of being cut
          b.querySelector('.st').innerHTML = 'poz. ' + levelOf(p.gp) + LV_HTML;
          b.querySelector('.zw-gb i').style.width = Math.round(growFrac(p) * 100) + '%';
          var c = b.querySelector('canvas'), cg = c.getContext('2d'); cg.scale(2, 2);
          fitPet(cg, p.sp, p.stage, 46, 40, { wear: wearOf(p), eye: p.asleep ? 'closed' : 'open', pose: p.asleep ? 'sleep' : 'stand' }, 2);
          b.onclick = function (e) {
            // a tap on a bar of the chosen pet: it says how that need is
            var nr = e.target.closest && e.target.closest('.nr');
            if (e.target.closest && e.target.closest('.zw-lv') && save.sel === p.id && mode === 'home' && !food && !p.asleep) { ctx.sfx('tap'); loveSay(p); return; }
            if (nr && save.sel === p.id && mode === 'home' && !food) {
              var k = nr.getAttribute('data-k'); ctx.sfx('tap');
              say(p, NEED_NAME[k] + ': ' + (p.asleep && k !== 'sleep' ? 'Chrr...' : needSay(k, p.needs[k])), 2.6); return;
            }
            tapChip(p);
          };
          top.appendChild(b); chipEls[p.id] = b;
          fillChip(p);
        });
        var f = document.createElement('button'); f.type = 'button'; f.className = 'zw-fam';
        f.innerHTML = ICON.fam + '<span>Rodzina</span>'; f.onclick = function () { if (mode === 'home' && !food) openFamily(); };
        top.appendChild(f);
      }
      function fillChip(q) {
        var c = chipEls[q.id]; if (!c) return;
        var low = null;
        NEEDS.forEach(function (k) {
          var v = q.needs[k], nr = c.querySelector('.nr[data-k="' + k + '"]'), i = nr.querySelector('i');
          i.style.width = Math.round(v) + '%'; i.style.background = needCol(v);
          var isLow = v < LOW_NEED && !(q.asleep && k === 'sleep');
          nr.classList.toggle('low', isLow);
          if (isLow && (!low || v < q.needs[low])) low = k;
        });
        // the badge shows the most urgent need, so it is easy to see who needs help
        c.classList.toggle('need', !!low && !q.asleep);
        var wb = c.querySelector('.wb');
        if (low && !q.asleep) { if (wb.getAttribute('data-k') !== low) { wb.innerHTML = ICON[low]; wb.setAttribute('data-k', low); } } else { wb.innerHTML = ''; wb.removeAttribute('data-k'); }
        c.querySelector('.zw-gb i').style.width = Math.round(growFrac(q) * 100) + '%';
        var lv = c.querySelector('.zw-lv');
        if (lv) { var h = hearts(q); lv.querySelector('b').textContent = h; lv.querySelector('.f').style.height = Math.round(loveFrac(q.love || 0) * 100) + '%'; c.setAttribute('aria-label', q.name + ', ' + h + ' z 5 serduszek'); }
        c.classList.toggle('zz', !!q.asleep); c.classList.toggle('ready', canGrow(q));
      }
      function tapChip(p) {
        if (mode !== 'home' || food || bellyBusy()) return;
        stopPlay(); ctx.sfx('tap');
        if (save.sel !== p.id) { select(p); return; }
        var r = R(p);
        if (p.asleep) { say(p, 'Chrr...', 1.2); return; }
        r.hop = 0;
        r.chipN = (r.chipN || 0) + 1;
        if (r.chipN % 2 === 0 && !canGrow(p)) { loveSay(p); return; }
        var L = levelOf(p.gp);
        say(p, canGrow(p) ? 'Mogę urosnąć! Dotknij: Urośnij!' : growLeft(p) ? 'Mam poziom ' + L + '. ' + (p.stage < 2 ? 'Na poziomie ' + GROW_LVL[p.stage] + ' urosnę!' : 'Opiekuj się mną!') : 'Poziom ' + L + '. Na dziś mam dość punktów, jutro więcej!', 2.6);
      }
      function select(p) {
        if (!p || !p.home) return;
        stopPlay();
        save.sel = p.id; persist();
        var r = R(p); if (!p.asleep) { r.hop = 0; r.happy = Math.max(r.happy, 0.8); }
        camFocus(r.x);
        say(p, p.asleep ? 'Chrr...' : pick(['To ja, ' + p.name + '!', 'Hej!', 'Jestem!']), 1.4);
        renderChips(); buildBar(); updateHud(); syncMusic();
      }

      // ---------- bottom bar ----------
      function actBtn(icon, label, fn, hint) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-act' + (hint ? ' zw-hint' : '');
        b.innerHTML = ICON[icon] + '<span>' + label + '</span>'; b.onclick = fn; bar.appendChild(b); return b;
      }
      var barMsg = null, actBtns = [];
      function buildBar() {
        bar.innerHTML = ''; barMsg = null; actBtns = [];
        var p = sel();
        if (mode === 'home' && p && !p.asleep) {
          if (trickBar && hearts(p) >= 3) {
            TRICKS.forEach(function (t) { actBtns.push(actBtn(t.icon, t.n, function () { doTrick(t.k); })); });
            var dn = document.createElement('button'); dn.type = 'button'; dn.className = 'zw-big sec'; dn.textContent = 'Gotowe'; dn.style.minWidth = '78px';
            dn.onclick = function () { trickBar = false; buildBar(); updateHud(); }; bar.appendChild(dn);
            syncBusy();
            return;
          }
          trickBar = false;
          actBtns.push(actBtn('food', 'Jedzenie', openFood, p.needs.food < 35));
          actBtns.push(actBtn('bath', 'Kąpiel', bathEntry, p.needs.clean < 35));
          actBtns.push(actBtn('sleep', 'Spanie', startSleep, p.needs.sleep < 35));
          actBtns.push(actBtn('fun', 'Zabawa', openPlay, p.needs.fun < 35));
          actBtns.push(actBtn('hat', 'Szafa', openDress));
          syncBusy();
          return;
        }
        if (mode === 'dance' && GS) { MG.dance.bar(); return; }
        boxBadge = null;
        if (mode === 'deco') {
          actBtn('shop', 'Sklep', function () { openDecoShop(); });
          var bx = actBtn('box', 'Pudło', openDecoBox);
          boxBadge = document.createElement('span'); boxBadge.className = 'zw-badge'; bx.appendChild(boxBadge);
          actBtn('photo', 'Zdjęcie', takePhoto);
          var done = document.createElement('button'); done.type = 'button'; done.className = 'zw-big'; done.textContent = 'Gotowe'; done.onclick = leaveDeco;
          bar.appendChild(done);
          updateDecoBar();
          return;
        }
        barMsg = document.createElement('div'); barMsg.className = 'zw-msg'; bar.appendChild(barMsg);
        var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-big';
        if (mode === 'home') { b.textContent = 'Obudź'; b.onclick = function () { wake(sel(), false); }; }
        else if (mode === 'bath') { b.textContent = 'Gotowe'; b.className += ' sec'; b.onclick = function () { endBath(false); }; }
        else if (mode === 'polana') { b.textContent = 'Do domku'; b.onclick = leavePolana; }
        else { b.textContent = 'Koniec'; b.className += ' sec'; b.onclick = function () { if (GS && MG[mode]) MG[mode].finish(); }; }
        bar.appendChild(b);
        updateBarMsg();
      }
      function syncBusy() { actBtns.forEach(function (b) { b.disabled = !!food; }); }
      function updateBarMsg() {
        if (!barMsg) return;
        var s = '', p = sel();
        if (mode === 'home' && p) s = 'Cii... ' + p.name + ' śpi.';
        else if (mode === 'bath' && bath && bath.pets.length > 1) {
          var bn = bath.pets.length, soaped = bath.pets.filter(function (pp) { return pp.mud.every(function (q) { return q.a <= 0; }); }).length;
          s = bath.step >= 3 ? 'Otrzepują się! Brrr!' : bath.step === 0 ? '1. Namydl gąbką każdego · ' + soaped + ' z ' + bn : ['', '2. Spłucz pianę wszystkim', '3. Wytrzyj wszystkich'][bath.step] + ' · ' + Math.round(stepFrac() * 100) + '%';
        }
        else if (mode === 'bath' && bath) s = bath.step >= 3 ? 'Otrzepuje się! Brrr!' : ['1. Namydl gąbką i zetrzyj błoto', '2. Spłucz pianę prysznicem', '3. Wytrzyj ręcznikiem'][bath.step] + ' · ' + Math.round(stepFrac() * 100) + '%';
        else if (mode === 'polana') s = meadowPets().length ? 'Leśna Polana. Dotknij zwierzątka.' : 'Leśna Polana';
        else if (GS && MG[mode] && MG[mode].msg) s = MG[mode].msg();
        barMsg.textContent = s;
      }
      function updateHud() {
        var p = sel();
        if (!p) return;
        if (mode === 'home' && !p.asleep && !trickBar) {
          var hints = [p.needs.food < 35, p.needs.clean < 35, p.needs.sleep < 35, p.needs.fun < 35];
          actBtns.forEach(function (b, i) { if (i < 4) b.classList.toggle('zw-hint', hints[i]); });
          // two or more pets need it: a number on the button (they can be cared for all together)
          [['food', 0], ['clean', 1], ['fun', 3]].forEach(function (o) {
            var b = actBtns[o[1]]; if (!b) return;
            var n = needCount(o[0]), bd = b.querySelector('.zw-badge');
            if (n < 2) { if (bd) bd.remove(); return; }
            if (!bd) { bd = document.createElement('span'); bd.className = 'zw-badge'; b.appendChild(bd); }
            if (bd.textContent !== String(n)) bd.textContent = n;
          });
        }
        homePets().forEach(fillChip);
        syncGrow();
      }
      function syncMusic() {
        var p = sel(), want = isMini() ? 'play' : (mode === 'home' && p && p.asleep) ? 'calm' : 'cozy';
        if (mode === 'polana') want = 'cozy';
        if (want !== curMusic) { curMusic = want; ctx.music(want); }
      }
      function setMode(m) {
        stopPlay(); if (m === 'home') playT = Math.max(playT, rnd(8, 12));
        mode = m; drag = null; trickBar = false; stopCalls(); kiss = null;
        var showTop = m === 'home' || m === 'bath' || m === 'deco';
        top.style.display = showTop && save.pets.length ? '' : 'none';
        decoBtn.hidden = m !== 'home' || !DC.ok; decoTip.hidden = m !== 'deco';
        if (m !== 'deco') decoDeselect();
        buildBar(); updateHud(); syncMusic();
        layout();
      }

      // ---------- sheets ----------
      function closeSheet() {
        if (!sheet) return;
        var s = sheet; sheet = null; s.wrap.classList.remove('on');
        s.wrap.style.pointerEvents = 'none';   // sliding away: a second tap must not buy again
        ctx.sfx('close');
        later(function () { s.wrap.remove(); }, reduce ? 0 : 260);
      }
      function openSheet(title, render, locked) {
        stopPlay();
        if (sheet) { sheet.wrap.remove(); sheet = null; }
        var wrap = document.createElement('div'); wrap.className = 'zw-sheetw';
        var sh = document.createElement('div'); sh.className = 'zw-sheet'; wrap.appendChild(sh);
        sh.innerHTML = '<div class="zw-sh-h"><h3></h3><span class="bal"><span>★</span> <b style="font-weight:400"></b></span>' + (locked ? '' : '<button type="button" class="zw-x" aria-label="Zamknij">×</button>') + '</div><div class="zw-sh-b"></div>';
        sh.querySelector('h3').textContent = title;
        var body = sh.querySelector('.zw-sh-b');
        if (!locked) {
          sh.querySelector('.zw-x').onclick = closeSheet;
          wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap) closeSheet(); });
        }
        root.appendChild(wrap); void wrap.offsetWidth; wrap.classList.add('on');
        ctx.sfx('open');
        var S2 = { wrap: wrap, body: body, msg: null, step: null, data: {} };
        S2.render = function () {
          if (!wrap.isConnected) return;
          sh.querySelector('.bal b').textContent = ctx.balance();
          var sc = body.scrollTop;
          body.innerHTML = '';
          if (S2.msg) { note(body, S2.msg.text, S2.msg.cls); S2.msg = null; }
          render(body, S2);
          body.scrollTop = S2.keepScroll ? sc : 0; S2.keepScroll = false;
          if (S2.drawn) S2.cool = Date.now() + 350;   // a double tap must not hit the button that appears in the same place
          S2.drawn = true;
        };
        S2.title = function (t) { sh.querySelector('h3').textContent = t; };
        sheet = S2; S2.render();
        return S2;
      }
      function live(S2) { return sheet === S2 && S2.wrap.isConnected && Date.now() >= (S2.cool || 0); }
      function note(body, text, cls) { var p = document.createElement('p'); p.className = 'zw-note' + (cls ? ' ' + cls : ''); p.textContent = text; body.appendChild(p); return p; }
      function h4(body, text) { var p = document.createElement('div'); p.className = 'zw-h4'; p.textContent = text; body.appendChild(p); return p; }
      function row(body, img, title, sub, button, cls, subCls) {
        var r = document.createElement('div'); r.className = 'zw-row' + (cls ? ' ' + cls : '');
        r.innerHTML = '<img alt=""><div class="tx"><b></b><small></small></div>';
        r.querySelector('img').src = img; r.querySelector('b').textContent = title;
        var sm = r.querySelector('small');
        if (sub) { sm.textContent = sub; if (subCls) sm.className = subCls; } else sm.remove();
        if (button) { (Array.isArray(button) ? button : [button]).forEach(function (b) { r.appendChild(b); }); }
        body.appendChild(r); return r;
      }
      function btn(label, fn, cls, disabled) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-buy' + (cls ? ' ' + cls : '');
        b.textContent = label; b.disabled = !!disabled; b.onclick = fn; return b;
      }
      function bigBtn(body, label, fn, cls, disabled) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-big zw-wide' + (cls ? ' ' + cls : '');
        b.textContent = label; b.disabled = !!disabled; b.onclick = fn; body.appendChild(b); return b;
      }
      function poor(S2) { S2.msg = { text: 'Za mało gwiazdek. Zbieraj je w nauce!', cls: 'warn' }; S2.render(); }

      // ---------- rename ----------
      function openRename(p) {
        if (overlay || !p) return;
        stopPlay();
        var o = document.createElement('div'); o.className = 'ng-panel';
        o.innerHTML = '<div class="ng-card"><h2>Imię zwierzątka</h2><input class="zw-name" maxlength="14" autocomplete="off" aria-label="Imię"><div class="ng-row"><button type="button" class="ng-btn">Zapisz</button><button type="button" class="ng-btn sec">Anuluj</button></div></div>';
        var inp = o.querySelector('input'); inp.value = p.name;
        function done(ok) {
          if (!overlay) return;
          if (ok) {
            var v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 14);
            p.name = v || SP[p.sp].names[0]; persist(); ctx.sfx('pop');
            R(p).happy = 1.2; say(p, 'Hura! Jestem ' + p.name + '!', 2.2);
            renderChips(); updateBarMsg();
          }
          o.remove(); overlay = null;
        }
        o.querySelector('.ng-btn').onclick = function () { done(true); };
        o.querySelector('.ng-btn.sec').onclick = function () { done(false); };
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
        root.appendChild(o); overlay = o;
        try { inp.focus(); inp.select(); } catch (e) {}
      }

      // ---------- stage-up card ----------
      function showGrowCard() {
        var q0 = growQ.shift();
        if (q0 && typeof q0 === 'object') { showLoveCard(byId(q0.love), q0.h); return; }
        var p = byId(q0);
        if (!p) return;
        stopPlay();
        var o = document.createElement('div'); o.className = 'ng-panel';
        o.innerHTML = '<div class="ng-card zw-card"><h2></h2><canvas></canvas><p></p><p class="muted"></p><button type="button" class="ng-btn">Hura!</button></div>';
        o.querySelector('h2').textContent = p.name + ' ' + vb(p.name, 'urósł', 'urosła') + '!';
        var c = o.querySelector('canvas'), d = Math.min(3, window.devicePixelRatio || 1);
        c.width = 220 * d; c.height = 130 * d; c.style.width = '220px'; c.style.height = '130px';
        var cg = c.getContext('2d'); cg.scale(d, d);
        cg.fillStyle = '#fff4d6'; rr(cg, 0, 0, 220, 130, 18); cg.fill();
        for (var i = 0; i < 9; i++) star(cg, 14 + (i * 53) % 200, 14 + (i * 37) % 60, 5, i % 2 ? '#ffe066' : '#ffb3d1');
        fitPet(cg, p.sp, p.stage, 220, 128, { wear: wearOf(p), eye: 'happy', mouth: 'open' }, 10);
        o.querySelectorAll('p')[0].textContent = p.stage >= 2 ? 'Teraz ' + p.name + ' jest ' + vb(p.name, 'dorosły', 'dorosła') + '!' : 'Teraz to już nie maluch, tylko Młode!';
        o.querySelectorAll('p')[1].textContent = p.stage >= 2 ? 'Dziękuję za opiekę! Poziomy dalej rosną.' : 'Na poziomie 20 urośnie jeszcze raz!';
        o.querySelector('.ng-btn').onclick = function () {
          if (!overlay) return;
          o.remove(); overlay = null; ctx.sfx('star');
          var r = R(p); r.hop = 0; r.happy = 2; burst('heart', r.x, r.y - 40 * petScale(p), 6);
        };
        root.appendChild(o); overlay = o;
        ctx.sfx('win'); if (p.stage >= 2) ctx.sticker('grown');
        renderChips();
      }

      // ---------- a new heart ----------
      function showLoveCard(p, h) {
        if (!p) return;
        stopPlay();
        var o = document.createElement('div'); o.className = 'ng-panel';
        o.innerHTML = '<div class="ng-card zw-card"><h2></h2><canvas></canvas><p></p><p class="muted"></p><button type="button" class="ng-btn">Hura!</button></div>';
        o.querySelector('h2').textContent = [p.name + ' Cię lubi!', p.name + ' ' + vb(p.name, 'polubił', 'polubiła') + ' Cię!', p.name + ' bardzo Cię lubi!',
          'Jesteście przyjaciółmi!', 'Najlepsi przyjaciele!', p.name + ' bardzo Cię kocha!'][h];
        var c = o.querySelector('canvas'), d = Math.min(3, window.devicePixelRatio || 1);
        c.width = 220 * d; c.height = 156 * d; c.style.width = '220px'; c.style.height = '156px';
        var cg = c.getContext('2d'); cg.scale(d, d);
        cg.fillStyle = '#ffe8f1'; rr(cg, 0, 0, 220, 156, 18); cg.fill();
        for (var i = 0; i < 6; i++) heart(cg, 16 + (i * 41) % 190, 16 + (i * 29) % 50, 4, '#ffb3d1');
        fitPet(cg, p.sp, p.stage, 220, 118, { wear: wearOf(p), eye: 'happy', mouth: 'open' }, 10);
        for (var j = 0; j < 5; j++) heart(cg, 110 + (j - 2) * 30, 136, 9.5, j < h ? '#ff7eb6' : '#fff');
        o.querySelectorAll('p')[0].textContent = p.name + ': „' + LOVE_SAY[h] + '”';
        o.querySelectorAll('p')[1].textContent = [
          '',
          'Nowość: stuknij w podłogę, a ' + p.name + ' przybiegnie!',
          'Nowość: przesuwaj palcem po podłodze, a ' + p.name + ' pójdzie za nim. Będzie też witać Cię z radością!',
          'Nowość: sztuczki! Znajdziesz je w Zabawie.',
          'Nowość: czasem przyniesie Ci prezent. Dotknij go!',
          'Nowość: całusy! Pogłaszcz brzuszek, a dostaniesz buziaka.'][h];
        o.querySelector('.ng-btn').onclick = function () {
          if (!overlay) return;
          o.remove(); overlay = null; ctx.sfx('star');
          var r = R(p); r.hop = 0; r.happy = 2; r.wagT = 2; burst('heart', r.x, r.y - 40 * petScale(p), 8);
          if (h >= 5) later(function () { startKiss(p); }, 700);
        };
        root.appendChild(o); overlay = o;
        ctx.sfx('win'); ctx.sticker('heart1'); if (h >= 5) ctx.sticker('heart5');
        renderChips();
      }

      function bellyBusy() { return false; }

      // ---------- feeding ----------
      function isFav(p, k) { return SP[p.sp].fav.indexOf(k) >= 0; }
      function awakeHome() { return homePets().filter(function (q) { return !q.asleep; }); }
      // the pets that can eat now (awake, at home, not full), the hungriest first
      function mealGroup() { return awakeHome().filter(function (q) { return q.needs.food < FULL; }).sort(function (a, b) { return a.needs.food - b.needs.food; }).slice(0, GRP_MAX); }
      function needCount(k) { return awakeHome().filter(function (q) { return q.needs[k] < 35; }).length; }
      // a little picture of up to four pets side by side (the group rows in the sheets)
      // k: a group game's own picture behind the pets (pociag: smoke and rails, chowany: a sofa with a tail, zdjecie: a camera)
      function groupThumb(ps, k) {
        var key = 'grp' + (k || '') + ps.map(function (q) { return q.sp + q.stage; }).join('');
        return thumb(key, 56, 56, function (cg) {
          var two = ps.length <= 2;
          if (k) { cg.fillStyle = { pociag: '#e3f5d6', chowany: '#fff0d8', zdjecie: '#f1e6ff' }[k]; rr(cg, 1, 1, 54, 54, 12); cg.fill(); }
          if (k === 'pociag') {
            cg.fillStyle = 'rgba(255,255,255,.95)'; [[44, 9, 5], [50, 5, 4], [38, 6, 3.5]].forEach(function (c) { cg.beginPath(); cg.arc(c[0], c[1], c[2], 0, Math.PI * 2); cg.fill(); });
            cg.beginPath(); cg.moveTo(3, 52); cg.lineTo(53, 52); outline(cg, 2);
            for (var t = 6; t < 54; t += 8) { cg.beginPath(); cg.moveTo(t, 49); cg.lineTo(t, 55); outline(cg, 1.5); }
          }
          ps.forEach(function (q, i) {
            cg.save(); cg.translate(two ? i * 28 : (i % 2) * 28, two ? 10 : (i >= 2 ? 29 : 2));
            fitPet(cg, q.sp, q.stage, 28, two ? 38 : 26, { eye: 'happy', mouth: 'smile' }, 1); cg.restore();
          });
          if (k === 'chowany') {
            // a little sofa in front with a tail sticking out
            cg.beginPath(); cg.moveTo(44, 46); cg.quadraticCurveTo(54, 40, 50, 33); outline(cg, 5); cg.beginPath(); cg.moveTo(44, 46); cg.quadraticCurveTo(54, 40, 50, 33); cg.lineWidth = 3; cg.strokeStyle = '#e0823d'; cg.stroke();
            rr(cg, 8, 34, 38, 18, 6); cg.fillStyle = '#6fa8dc'; cg.fill(); outline(cg, 2);
            rr(cg, 4, 38, 9, 14, 4); cg.fill(); outline(cg, 2); rr(cg, 41, 38, 9, 14, 4); cg.fillStyle = '#6fa8dc'; cg.fill(); outline(cg, 2);
          }
          if (k === 'zdjecie') {
            cg.save(); cg.translate(40, 41);
            rr(cg, -14, -9, 28, 19, 4); cg.fillStyle = '#4c5a8f'; cg.fill(); outline(cg, 2);
            rr(cg, -6, -13, 12, 5, 2); cg.fill(); outline(cg, 1.6);
            cg.beginPath(); cg.arc(0, 1, 6.5, 0, Math.PI * 2); cg.fillStyle = '#bfe3fa'; cg.fill(); outline(cg, 2);
            cg.beginPath(); cg.arc(-2, -1, 2, 0, Math.PI * 2); cg.fillStyle = '#fff'; cg.fill();
            cg.beginPath(); cg.arc(10, -5, 2, 0, Math.PI * 2); cg.fillStyle = '#ffd84a'; cg.fill();
            cg.restore();
          }
        });
      }
      function openFood() {
        var p0 = sel();
        if (mode !== 'home' || food || !p0 || p0.asleep) return;
        openSheet('Jedzenie', function (body, S2) {
          settle(Date.now());
          var p = sel(); if (!p) return;
          // two or more awake pets: feed the chosen one or everyone (the choice is remembered)
          if (awakeHome().length >= 2) {
            var seg = document.createElement('div'); seg.className = 'zw-seg';
            [p.name, 'Wszyscy (' + mealGroup().length + ')'].forEach(function (lab, i) {
              var b = document.createElement('button'); b.type = 'button'; b.textContent = lab; b.className = !!save.feedAll === (i === 1) ? 'on' : '';
              b.onclick = function () { if (!live(S2)) return; save.feedAll = i === 1; persist(); ctx.sfx('tap'); S2.render(); };
              seg.appendChild(b);
            });
            body.appendChild(seg);
            if (save.feedAll) { foodAll(body, S2); return; }
          }
          var full = p.needs.food >= FULL;
          note(body, full ? p.name + ' ma pełny brzuszek. Może później!' : p.name + ': brzuszek ' + Math.round(p.needs.food) + ' na 100. Co dasz do jedzenia?', full ? 'ok' : '');
          var left = basket();
          row(body, thingThumb('koszyk'), 'Koszyk jabłek', left ? 'Za darmo · ' + left + ' ' + pl(left, 'jabłko', 'jabłka', 'jabłek') + ' na dziś (dla wszystkich)' : 'Pusty. Jutro znowu pełny!',
            btn(left ? 'Daj' : 'jutro', function () {
              if (!live(S2) || food || mode !== 'home' || basket() <= 0) return;
              if (p.needs.food >= FULL) { S2.msg = { text: 'Brzuszek pełny! Może później.', cls: 'ok' }; S2.render(); return; }
              save.basketLeft = basket() - 1; persist(); closeSheet(); feed(p, FOODS[0], true);
            }, 'pick', !left || full));
          var crops = farmCrops();
          if (crops.length) {
            h4(body, 'Z Twojej farmy (za darmo)');
            crops.sort(function (a, b) { return (isFav(p, b.k) ? 1 : 0) - (isFav(p, a.k) ? 1 : 0); }).forEach(function (c) {
              var fav = isFav(p, c.k), n = c.have;
              row(body, thingThumb(c.k), (fav ? '♥ ' : '') + c.n, 'Masz ' + n + ' · +' + gardenFood(c) + ' do brzuszka' + (fav ? ' i humor' : c.fun ? ' · + humor' : '') + ' · z farmy +50%',
                btn('Daj', function () {
                  if (!live(S2) || food || mode !== 'home') return;
                  if (p.needs.food >= FULL) { S2.msg = { text: 'Brzuszek pełny! Może później.', cls: 'ok' }; S2.render(); return; }
                  if (!farmTake(c.g)) { S2.render(); return; }
                  closeSheet(); feed(p, gardenMeal(c), true);
                }, 'pick', full), fav ? 'cur' : '', fav ? 'fav' : '');
            });
            h4(body, 'Ze sklepiku');
          } else note(body, 'Warzywa, owoce, jajka i smakołyki z kuchni Farmy (ze Spiżarni) też można tu dawać za darmo.');
          var bal = ctx.balance();
          var list = FOODS.slice().sort(function (a, b) { return (isFav(p, b.k) ? 1 : 0) - (isFav(p, a.k) ? 1 : 0); });
          list.forEach(function (f) {
            var fav = isFav(p, f.k);
            row(body, thingThumb(f.k), (fav ? '♥ ' : '') + f.n, fav ? 'Ulubione! +' + f.food + ' do brzuszka i humor' : '+' + f.food + ' do brzuszka' + (f.fun ? ' · + humor' : ''),
              btn(f.price + ' ★', function () {
                if (!live(S2) || food || mode !== 'home') return;
                if (p.needs.food >= FULL) { S2.msg = { text: 'Brzuszek pełny! Może później.', cls: 'ok' }; S2.render(); return; }
                if (!ctx.spend(f.price, f.n)) { poor(S2); return; }
                ctx.sfx('coin'); closeSheet(); feed(p, f, false);
              }, '', full || bal < f.price), fav ? 'cur' : '', fav ? 'fav' : '');
          });
          if (bal < 10) note(body, 'Gwiazdki zdobędziesz w Matmie, Angielskim i Polskim.');
        });
      }
      function gardenMeal(c) { return { k: c.k, n: c.n, food: gardenFood(c), fun: c.fun, say: c.say, garden: true }; }
      // "Każdy swoje ulubione": for every pet its favourite from the farm pantry first (free, while there are pieces
      // left for it), else the cheapest one from the shop. crops: farmCrops(). [{ p, f, g (pantry key) | price }]
      function favPlan(ps, crops) {
        var left = {};
        return ps.map(function (q) {
          var gc = null;
          crops.forEach(function (c) {
            if (!isFav(q, c.k)) return;
            if (left[c.g] == null) left[c.g] = c.have;
            if (left[c.g] > 0 && (!gc || gardenFood(c) > gardenFood(gc))) gc = c;
          });
          if (gc) { left[gc.g]--; return { p: q, f: gardenMeal(gc), g: gc.g }; }
          var sf = null;
          FOODS.forEach(function (f) { if (isFav(q, f.k) && (!sf || f.price < sf.price)) sf = f; });
          return { p: q, f: sf || FOODS[0], price: (sf || FOODS[0]).price };
        });
      }
      function names(ps) { return ps.map(function (q) { return q.name; }).join(', '); }
      // the "Wszyscy" side of the Jedzenie sheet: one meal for every hungry pet, the price is per pet
      function foodAll(body, S2) {
        var ps = mealGroup(), n = ps.length, skip = homePets().filter(function (q) { return ps.indexOf(q) < 0; });
        note(body, n ? 'Głodni: ' + ps.map(function (q) { return q.name + ' ' + Math.round(q.needs.food); }).join(', ') + '.' : 'Wszyscy mają pełne brzuszki. Może później!', n ? '' : 'ok');
        if (n && skip.length) note(body, skip.map(function (q) { return q.name + (q.asleep ? ' śpi' : ' ma pełny brzuszek'); }).join('. ') + '.');
        if (!n) return;
        function go(list, price, note2) {
          if (!live(S2) || food || mode !== 'home') return false;
          if (price && !ctx.spend(price, note2)) { poor(S2); return false; }
          if (price) ctx.sfx('coin');
          closeSheet(); startMeal(list);
          return true;
        }
        // 1. everyone gets its own favourite
        var crops = farmCrops(), plan = favPlan(ps, crops), cost = 0;
        plan.forEach(function (o) { cost += o.price || 0; });
        row(body, thingThumb(plan[0].f.k), '♥ Każdy swoje ulubione', plan.map(function (o) { return o.p.name + ': ' + o.f.n.toLowerCase() + (o.g ? ' z farmy' : ''); }).join(' · '),
          btn(cost ? cost + ' ★' : 'Daj', function () {
            if (!live(S2) || food || mode !== 'home') return;
            var ps2 = mealGroup(), plan2 = favPlan(ps2, farmCrops()), c2 = 0;
            plan2.forEach(function (o) { c2 += o.price || 0; });
            if (c2 !== cost || ps2.length !== n) { S2.render(); return; }   // something changed meanwhile: show the new price
            if (cost && !ctx.spend(cost, 'Obiad dla wszystkich')) { poor(S2); return; }
            if (cost) ctx.sfx('coin');
            // a pantry piece gone meanwhile (Farma in another tab): that pet gets its shop favourite without paying
            var list2 = plan2.map(function (o) {
              if (o.g && !farmTake(o.g)) { var sf = FOODS.filter(function (f) { return isFav(o.p, f.k); })[0] || FOODS[0]; return { p: o.p, f: sf, free: true }; }
              return { p: o.p, f: o.f, free: !o.price };
            });
            closeSheet(); startMeal(list2);
          }, cost ? '' : 'pick', cost > ctx.balance()), 'cur', 'fav');
        // 2. the apple basket: one apple each while they last (the hungriest first)
        var left = basket(), k = Math.min(left, n);
        row(body, thingThumb('koszyk'), 'Koszyk jabłek', !left ? 'Pusty. Jutro znowu pełny!' : 'Za darmo · ' + (k >= n ? 'po jabłku dla każdego' : 'starczy dla ' + k + ': ' + names(ps.slice(0, k))),
          btn(left ? 'Daj' : 'jutro', function () {
            var k2 = Math.min(basket(), mealGroup().length); if (k2 <= 0) return;
            if (!live(S2) || food || mode !== 'home') return;
            save.basketLeft = basket() - k2; persist();
            go(mealGroup().slice(0, k2).map(function (q) { return { p: q, f: FOODS[0], free: true }; }), 0);
          }, 'pick', !left));
        // 3. the farm pantry (crops, eggs, later milk and honey): one piece each while they last, free
        if (crops.length) {
          h4(body, 'Z Twojej farmy (za darmo)');
          crops.forEach(function (c) {
            var have = c.have, m = Math.min(have, n), fans = ps.filter(function (q) { return isFav(q, c.k); });
            row(body, thingThumb(c.k), (fans.length ? '♥ ' : '') + c.n, 'Masz ' + have + ' · ' + (m >= n ? 'dla każdego' : 'starczy dla ' + m) + ' · +' + gardenFood(c) + ' do brzuszka' + (fans.length ? ' · ♥ ' + names(fans) : ''),
              btn('Daj', function () {
                if (!live(S2) || food || mode !== 'home') return;
                var list = [];
                mealGroup().forEach(function (q) { if (farmTake(c.g)) list.push({ p: q, f: gardenMeal(c), free: true }); });
                if (!list.length) { S2.render(); return; }
                closeSheet(); startMeal(list);
              }, 'pick'), fans.length ? 'cur' : '', fans.length ? 'fav' : '');
          });
        }
        // 4. the shop: the same food for everyone, the price times the pets
        h4(body, 'Ze sklepiku · dla ' + n);
        var bal = ctx.balance();
        FOODS.map(function (f) { return { f: f, fans: ps.filter(function (q) { return isFav(q, f.k); }) }; })
          .sort(function (a, b) { return b.fans.length - a.fans.length; }).forEach(function (o) {
            var f = o.f, price = f.price * n;
            row(body, thingThumb(f.k), (o.fans.length ? '♥ ' : '') + f.n, 'Po ' + f.price + ' ★ · +' + f.food + ' do brzuszka' + (o.fans.length ? ' · ♥ ' + names(o.fans) : ''),
              btn(price + ' ★', function () {
                var ps2 = mealGroup(); if (ps2.length !== n) { S2.render(); return; }
                go(ps2.map(function (q) { return { p: q, f: f, free: false }; }), f.price * ps2.length, f.n + ' dla wszystkich');
              }, '', bal < price), o.fans.length ? 'cur' : '', o.fans.length ? 'fav' : '');
          });
        if (bal < 10 * n) note(body, 'Gwiazdki zdobędziesz w Matmie, Angielskim i Polskim.');
      }
      // ---------- meals: food = { group, t, list: [{ id, f, free, x, y, drop, bites, bt, wait, delay, gx, gy, face, done }] }
      // One pet eats where it stands (as always); a group first walks to a row of bowls in the room on the screen.
      function eatOf(p) {
        if (!food || !p) return null;
        for (var i = 0; i < food.list.length; i++) { var F = food.list[i]; if (F.id === p.id && !F.done) return F; }
        return null;
      }
      function feed(p, f, free) { startMeal([{ p: p, f: f, free: free }]); }
      // the food in front of the pet's mouth (turned round when that is off the screen)
      function placeFood(p, F, keep) {
        var r = R(p), s = petScale(p), G = geo(p.sp, p.stage);
        var fx = r.x + r.face * (G.x1 + 10) * s;
        if (!keep && (fx > Math.min(LW, camX + VW) - 24 || fx < Math.max(0, camX) + 24)) { r.face = -r.face; fx = r.x + r.face * (G.x1 + 10) * s; }
        F.x = fx; F.y = r.y - 4 * s;
      }
      // the bowls for a group in the room on the screen: one row, or two when they don't fit; everyone faces its bowl
      function mealSpots(ps) {
        var a = VW * room, n = ps.length, wsum = 0;
        ps.forEach(function (q) { var G = geo(q.sp, q.stage); wsum += (G.x1 - G.x0 + 34) * petScale0(q, floorY(0.55)); });
        var rows = wsum > VW * 0.9 && n > 2 ? [[], []] : [[]];
        ps.forEach(function (q, i) { rows[rows.length > 1 ? i % 2 : 0].push(q); });
        var out = {};
        rows.forEach(function (rw, ri) {
          var y = rows.length > 1 ? floorY(ri ? 0.78 : 0.22) : floorY(0.55), face = rows.length > 1 && ri ? -1 : 1, m = rw.length;
          rw.forEach(function (q, j) {
            var G = geo(q.sp, q.stage), s = petScale0(q, y), off = (G.x1 + 10) * s / 2, mg = edge(q);
            var x = a + VW * (j + 0.5) / m - face * off;
            out[q.id] = { x: clamp(x, a + mg, a + VW - mg), y: y, face: face };
          });
        });
        return out;
      }
      function startMeal(list) {
        list = list.filter(function (o) { return o.p && o.p.home && !o.p.asleep; });
        if (!list.length) return;
        stopPlay();
        var group = list.length > 1, spots = group ? mealSpots(list.map(function (o) { return o.p; })) : null, a = VW * room;
        speech = null;
        food = { group: group, t: 0, list: [] };
        list.forEach(function (o, i) {
          var p = o.p, r = R(p);
          r.walking = false; r.tx = r.x; r.ty = r.y; r.call = null; r.trick = null; r.visit = null; r.belly = 0;
          if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
          if (toyPlay && toyPlay.id === p.id) toyStop();
          var F = { id: p.id, f: o.f, free: o.free, drop: 0, bites: 0, bt: 0.55, wait: group, delay: group ? i * MEAL_STAGGER : 0 };
          if (group) {
            var sp = spots[p.id]; F.gx = sp.x; F.gy = sp.y; F.face = sp.face;
            // a pet in another room comes in through the doorway
            if (roomOf(r.x) !== room) { var left = r.x < a, mg = edge(p); r.x = left ? a - mg * 0.5 : a + VW + mg * 0.5; r.y = clamp(r.y, floorY(0), floorY(1)); }
          } else placeFood(p, F);
          food.list.push(F);
        });
        if (!group) camFocus(R(list[0].p).x);
        syncBusy();
      }
      // a meal eaten: the same care as always (needs, growth, hearts within their daily caps); returns its thanks
      function mealDone(p, F) {
        var fav = isFav(p, F.f.k), r = R(p), s = petScale(p), hungry = p.needs.food < 35;
        addNeed(p, 'food', F.f.food); if (F.f.fun) addNeed(p, 'fun', F.f.fun); if (fav) addNeed(p, 'fun', FAV_FUN);
        ctx.stat('feeds', 1); cared(); ctx.sticker('feed'); grow(p, 'feed');
        if (hungry) addLove(p, 'need', 2); if (fav) addLove(p, 'fav', 1);
        r.happy = fav ? 2.2 : 1.6; r.hop = 0; if (fav) r.wagT = 2;
        burst('heart', r.x + r.face * 10 * s, r.y - 40 * s, fav || F.f.say ? 9 : 4);
        return { fav: fav, line: fav ? pick(['Moje ulubione!', 'Mniam! Uwielbiam to!'].concat(F.f.say || [])) : F.f.say ? pick(F.f.say) : F.f.garden ? pick(['Prosto z farmy! Mniam!', 'Ale świeże!', 'Pyszne z farmy!']) : pick(['Mniam!', 'Pyszne!', 'Dziękuję!', 'Mniam, mniam!']) };
      }
      // leaving in the middle of a meal: whatever was given is eaten at once (nothing paid is lost)
      function flushMeal() {
        if (!food) return;
        var F0 = food; food = null;
        F0.list.forEach(function (F) { var p = byId(F.id); if (!F.done && p && p.home) { F.done = true; mealDone(p, F); } });
        persist();
      }
      function updateFood(dt) {
        var M = food, thanks = [];
        M.t += dt;
        M.list.forEach(function (F) {
          if (F.done) return;
          var p = byId(F.id);
          if (!p || !p.home) { F.done = true; return; }
          var r = R(p);
          if (F.wait) {
            // walking to its bowl (too slow: it is simply there)
            var ok = moveTo(p, r, F.gx, F.gy, dt, 2.4);
            if (!ok && M.t > MEAL_GATHER) { r.x = F.gx; r.y = F.gy; ok = true; }
            if (ok) { r.walking = false; r.tx = r.x; r.ty = r.y; r.face = F.face; F.wait = false; placeFood(p, F, true); }
            return;
          }
          if (F.delay > 0) { F.delay -= dt; return; }
          if (F.drop < 1) { F.drop = Math.min(1, F.drop + dt / 0.35); if (F.drop >= 1) ctx.sfx('land'); return; }
          F.bt -= dt;
          if (F.bt <= 0 && F.bites < 3) {
            F.bites++; F.bt = 0.5; ctx.sfx('pop');
            burst('crumb', F.x, F.y - 6 * HS, 5, { vy: function () { return rnd(-80, -30); }, col: '#d99a52', life: 0.6, r: 2.5 });
            if (F.bites === 3) F.bt = 0.35;
          } else if (F.bt <= 0 && F.bites >= 3) {
            F.done = true;
            var res = mealDone(p, F);
            if (M.group) thanks.push({ p: p, fav: res.fav, line: res.line });
            else say(p, res.line, 1.9);
          }
        });
        if (thanks.length) M.thanks = (M.thanks || []).concat(thanks);
        if (M.list.every(function (F) { return F.done; })) {
          food = null;
          if (M.group) {
            // thank-yous one after another, the favourites first
            var q = (M.thanks || []).sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); });
            hintT = Math.max(hintT, q.length * MEAL_THANKS + 3);
            q.forEach(function (o, i) { later(function () { if (mode === 'home' && o.p.home && !o.p.asleep) say(o.p, o.line, MEAL_THANKS); }, i * MEAL_THANKS * 1000); });
            ctx.sticker('gmeal');
          }
          persist(); updateHud(); syncBusy();
        }
      }

      // ---------- bath ----------
      // three steps, all done by the child: 0 soap (scrub the mud off with the sponge), 1 rinse (drag the shower over
      // the foam), 2 dry (rub the drops off with the towel); then 3: the pet shakes itself and the bath ends.
      // Mud, foam and drops live in pet units (feet at 0,0, facing right) so they stick to the pet.
      var BATH_STEPS = ['sponge', 'shower', 'towel'];
      // where everything in the bathroom is (screen units): the tub and every pet in it, { list: [{ pp, p, G, s, x, feet,
      // wl }] }, plus the first pet's p, G, s, x, feet, wl. One pet sits in the middle (as always); a group sits in a row
      // in a wider tub, all a bit smaller (the same factor for everyone, so a hamster stays smaller than a fox).
      function bathGeo() {
        var n = bath.pets.length, bot = floorY(0.6) + 14 * HS, cx = LW / 2, w, k = 1, slot = 0;
        var list = bath.pets.map(function (pp) {
          var p = byId(pp.id), G = geo(p.sp, p.stage), pw = G.x1 - G.x0;
          return { pp: pp, p: p, G: G, pw: pw, s: Math.min(petScale(p) * 1.55, LW * 0.66 / pw) };
        });
        var sum = 0, big = 0;
        list.forEach(function (o) { sum += o.pw * o.s; big = Math.max(big, o.pw * o.s); });
        if (n === 1) w = Math.min(LW * 0.96, Math.max(list[0].pw * list[0].s * 1.45, Math.min(LW * 0.66, 110 * HS)));
        else {
          // as wide as the pets need (a little overlap), at most the screen
          w = Math.min(LW * (n >= 3 ? 0.98 : 0.92), sum * 0.92 + 40); slot = (w - 16) / n;
          list.forEach(function (o) { k = Math.min(k, slot * 1.25 / (o.pw * o.s)); });
        }
        var sinkMax = 0;
        list.forEach(function (o, i) {
          o.s *= k;
          // the water reaches the tummy but never the face
          o.sink = Math.max(4, Math.min(-o.G.cy * 0.7, -(o.G.hy + o.G.hr * 0.75))) * o.s; sinkMax = Math.max(sinkMax, o.sink);
          o.mx = n === 1 ? cx : cx - w / 2 + 8 + slot * (i + 0.5);
        });
        var h = Math.max(n === 1 ? w * 0.34 : Math.min(w * 0.26, big * k * 0.5), sinkMax + 22), top = bot - h, ry = n === 1 ? w * 0.085 : Math.min(w * 0.085, big * k * 0.13);
        list.forEach(function (o) { o.feet = top + o.sink; o.wl = -o.sink / o.s; o.x = o.mx - (o.G.x0 + o.G.x1) / 2 * o.s; });
        var f = list[0];
        return { list: list, p: f.p, G: f.G, s: f.s, x: f.x, feet: f.feet, wl: f.wl, cx: cx, top: top, bot: bot, w: w, ry: ry };
      }
      function bathSpots(G, wl, n, r0, r1) {
        var out = [], tries = 0;
        while (out.length < n && tries++ < 200) {
          var head = out.length % 3 === 2, x, y;
          if (head) { x = G.hx + G.hr * rnd(-0.55, 0.15); y = G.hy + G.hr * rnd(-0.75, -0.3); }
          else { x = G.cx + G.rx * rnd(-0.75, 0.6); y = G.cy + G.ry * rnd(-0.85, 0.3); }
          if (y > wl - 3) continue;
          if (out.some(function (q) { return Math.hypot(q.x - x, q.y - y) < r1 * 1.6; })) continue;
          out.push({ x: x, y: y, r: rnd(r0, r1), a: 1 });
        }
        return out;
      }
      // the tubs standing in the house (things in save.deco); a tap on one starts the bath there
      function tubs() { return decoItems().filter(function (it) { return it.k === 'wanna'; }); }
      function tubAt(px, py) { return itemAt(px, py, 'wanna'); }
      // the topmost thing of kind k under a tap at home (in the room on the screen)
      function itemAt(px, py, k) {
        var best = null;
        decoItems().forEach(function (it) {
          if (it.k !== k) return;
          var ip = ipos(it), b = ibox(it, ip), d = ikey(it, ip);
          if (px > b.l && px < b.r && py > b.t && py < b.b && (!best || d > best.k)) best = { it: it, k: d };
        });
        return best && best.it;
      }
      // the "Kąpiel" button: a tub in the room on the screen, else one in the bathroom, else any (none: in the box)
      function bathTub() {
        var all = tubs(), f = function (rm) { return all.filter(function (it) { return roomOf(ipos(it).x) === rm; })[0]; };
        return f(room) || f(2) || all[0] || null;
      }
      // a group bath takes every awake pet at home (at most GRP_MAX), the clean ones too (more bubbles, more fun; their
      // cleanliness just stays full), the dirtiest first; sleepers stay in bed
      function bathGroup() { return awakeHome().sort(function (a, b) { return a.needs.clean - b.needs.clean; }).slice(0, GRP_MAX); }
      // the "Kąpiel" button and a tap on a tub: with two or more pets awake, ask "only this one or everyone?"
      function bathEntry(tub) {
        var p = sel();
        if (mode !== 'home' || food || !p || p.asleep) return;
        tub = tub && tub.k === 'wanna' ? tub : null;
        var grp = bathGroup();
        if (grp.length < 2) { startBath(tub); return; }
        openSheet('Kąpiel', function (body, S2) {
          var q = sel(), ps = bathGroup(); if (!q) return;
          row(body, petThumb(q.sp, q.stage, 56, 56, wearOf(q)), 'Tylko ' + q.name, 'Szybka kąpiel', btn('Do wanny', function () { if (!live(S2)) return; closeSheet(); startBath(tub); }, 'pick'));
          if (ps.length >= 2) {
            var fresh = ps.filter(function (o) { return o.needs.clean >= FULL; });
            row(body, groupThumb(ps), 'Wszyscy do wanny! (' + ps.length + ')', names(ps) + ' · dłuższa kąpiel' + (fresh.length ? ' · ' + (fresh.length === ps.length ? 'wszyscy czyści, ale bąbelki są super!' : names(fresh) + ': czyści, ale też chcą bąbelków!') : ''),
              btn('Do wanny', function () { if (!live(S2) || bathGroup().length < 2) return; closeSheet(); startBath(tub, true); }, 'pick'), 'cur');
          }
          var skip = homePets().filter(function (o) { return ps.indexOf(o) < 0; });
          if (skip.length) note(body, skip.map(function (o) { return o.name + (o.asleep ? ' śpi' : ' czeka'); }).join('. ') + '.');
        });
      }
      function startBath(tub, all) {
        var p = sel();
        if (mode !== 'home' || food || !p || p.asleep) return;
        tub = tub && tub.k === 'wanna' ? tub : bathTub();   // (a button click passes its event)
        var ps = all ? bathGroup() : [p];
        if (ps.length < 2) ps = [p];
        stopPlay(); duo = null; if (toyPlay) toyStop();
        ps.forEach(function (q) { var r = R(q); r.call = null; r.visit = null; r.tx = r.x; r.ty = r.y; r.face = 1; r.walking = false; r.belly = 0; r.roll = 0; });
        bath = { id: ps[0].id, pets: ps.map(function (q) { return { id: q.id, mud: [], foam: [], wet: [], n0: 1, dirty: clamp((100 - q.needs.clean) / 100, 0, 1), fresh: ps.length > 1 && q.needs.clean >= FULL }; }),
          tub: tub ? tub.id : 0, step: 0, sx: 0, sy: 0, sndT: 0, wT: 0, shakeT: 0, idle: 0, duck: { hop: 0, t: 0 } };
        mode = 'bath'; layout();
        var b = bathGeo(), solo = ps.length === 1;
        b.list.forEach(function (o) {
          o.pp.mud = bathSpots(o.G, o.wl, solo ? 3 + Math.round(o.pp.dirty * 4) : GRP_MUD[0] + Math.round(o.pp.dirty * GRP_MUD[1]), 2.6, 3.8);
          o.pp.n0 = o.pp.mud.length;
        });
        var rest = bathRest(); bath.sx = rest.x; bath.sy = rest.y;
        setMode('bath');
        ctx.sfx('splash');
        say(ps[0], solo ? 'Namydl mnie gąbką!' : 'Namydl nas gąbką! Każdego!', 2);
        // a clean pet in a group bath is here for the bubbles (its soap spots are drawn as rings, not mud)
        var fr = bath.pets.filter(function (pp) { return pp.fresh; })[0];
        if (fr) later(function () { var fp = byId(fr.id); if (bath && bath.step === 0 && fp && !fr.soaped) say(fp, pick([vb(fp.name, 'Jestem czysty, ale chcę bąbelki!', 'Jestem czysta, ale chcę bąbelki!'), 'Ja też! Bąbelki!']), 1.8); }, 2100);
      }
      // the tool waits on the floor beside the tub (or on the rim when there is no room)
      function bathRest() {
        var b = bathGeo(), x = b.cx + b.w / 2 + 16 * HS;
        if (x < LW - 14 * HS) return { x: x, y: b.bot - 4 * HS };
        return { x: Math.min(LW - 13 * HS, b.cx + b.w * 0.42), y: b.top - 10 * HS };
      }
      function bathTool() { return BATH_STEPS[Math.min(bath.step, 2)]; }
      // how far one pet's bath got, 0..1 (also what an early "Gotowe" pays); bathProg: the whole tub
      function bathProgOf(pp) {
        var st = bath.step;
        if (st >= 3) return 1;
        var list = st === 0 ? pp.mud : st === 1 ? pp.foam : pp.wet, left = 0;
        list.forEach(function (q) { left += q.a; });
        var f = clamp(1 - left / Math.max(1, pp.n0), 0, 1);
        return [0, 0.4, 0.75][st] + [0.4, 0.35, 0.25][st] * f;
      }
      function bathProg() { var t = 0; bath.pets.forEach(function (pp) { t += bathProgOf(pp); }); return t / bath.pets.length; }
      function stepFrac() { return clamp((bathProg() - [0, 0.4, 0.75, 1][Math.min(bath.step, 3)]) / [0.4, 0.35, 0.25, 1][Math.min(bath.step, 3)], 0, 1); }
      function clean(list) { return list.every(function (q) { return q.a <= 0; }); }
      // one pet shakes the water off (in a group: one after another)
      function bathShake(o) {
        R(o.p).wig = 1.1; ctx.sfx('whoosh');
        var n = bath.pets.length > 1 ? 9 : 16;
        for (var i = 0; i < (reduce ? 6 : n); i++) parts.push({ kind: 'drop', x: o.x + o.G.cx * o.s, y: o.feet + o.G.cy * o.s, vx: rnd(-260, 260), vy: rnd(-220, 40), t: 0, life: rnd(0.4, 0.7), r: 3 });
      }
      function nextBathStep() {
        var b = bathGeo(), p = b.p, solo = b.list.length === 1;
        bath.step++; bath.idle = 0;
        ctx.sfx('clear');
        b.list.forEach(function (o) { burst('spark', o.x + o.G.cx * o.s, o.feet + o.G.top * o.s, solo ? 5 : 3); });
        if (bath.step === 1) {
          // there is always enough foam to rinse
          b.list.forEach(function (o) {
            var pp = o.pp, min = solo ? 6 : GRP_FOAM;
            if (pp.foam.length < min) bathSpots(o.G, o.wl, min - pp.foam.length, 3, 5).forEach(function (q) { pp.foam.push(q); });
            pp.foam.forEach(function (q) { q.a = 1; });
            pp.n0 = pp.foam.length;
          });
          say(p, solo ? 'Teraz spłucz pianę!' : 'Teraz spłucz pianę! Wszystkim!', 1.8);
        } else if (bath.step === 2) {
          b.list.forEach(function (o) { o.pp.wet = bathSpots(o.G, o.wl, solo ? 7 : GRP_WET, 2.2, 3); o.pp.n0 = o.pp.wet.length; });
          say(p, solo ? 'Brr! Wytrzyj mnie!' : 'Brr! Wytrzyj nas!', 1.8);
        } else {
          bath.shakeT = 1.1 + GRP_SHAKE_GAP * (b.list.length - 1);
          b.list.forEach(function (o, i) { o.pp.shake = i * GRP_SHAKE_GAP; });
          bathShake(b.list[0]); b.list[0].pp.shake = -1;
          drag = null;
        }
        updateBarMsg();
      }
      // a pet in a group with all its mud off: its own little moment
      function bathSoaped(o, b) {
        var r = R(o.p);
        r.wig = Math.max(r.wig, 0.7); ctx.sfx('combo');
        burst('spark', o.x + o.G.hx * o.s, o.feet + o.G.top * o.s, 4);
        say(o.p, o.pp.fresh ? pick(['Bąbelki! Hi hi!', 'Plum! Ale fajnie!', 'Jeszcze więcej piany!']) : pick(['Łaskocze! Hi hi!', 'Ale piana!', vb(o.p.name, 'Jestem cały w pianie!', 'Jestem cała w pianie!')]), 1.3);
        if (o.pp.fresh) { ctx.sfx('splash'); for (var i = 0; i < (reduce ? 3 : 7); i++) parts.push({ kind: 'bubble', x: o.x + o.G.cx * o.s + rnd(-20, 20), y: o.feet + o.G.top * o.s * 0.5, vx: rnd(-30, 30), vy: rnd(-90, -45), t: 0, life: rnd(1, 1.7), r: rnd(4, 9) }); }
        var nx = b.list.filter(function (x) { return !x.pp.soaped; })[0];
        if (nx) later(function () { if (bath && bath.step === 0 && !nx.pp.soaped && byId(nx.pp.id)) say(nx.p, pick(['Teraz ja!', 'A ja?', 'Mnie też!']), 1.2); }, 1400);
      }
      // the tool at (px, py) moved by d: works on whatever the current step needs, on every pet it touches
      function bathRub(px, py, d) {
        var b = bathGeo(), reach = 9 * HS, tool = bathTool(), solo = b.list.length === 1, act = false;
        b.list.forEach(function (o) {
          var pp = o.pp, r = R(o.p), lx = (px - o.x) / o.s, ly = (py - o.feet) / o.s;
          var onPet = lx > o.G.x0 - 4 && lx < o.G.x1 + 4 && ly > o.G.top - 4 && ly < o.wl;
          if (tool === 'sponge') {
            var hit = false;
            pp.mud.forEach(function (q) {
              if (q.a <= 0 || Math.hypot(o.x + q.x * o.s - px, o.feet + q.y * o.s - py) > reach + q.r * o.s) return;
              q.a -= d / (36 * HS); hit = true;
              if (q.a <= 0) { q.a = 0; pp.foam.push({ x: q.x, y: q.y, r: q.r * 1.3, a: 1 }); ctx.sfx('pop'); }
            });
            if (onPet && pp.foam.length < 36 && Math.random() < d / 30) pp.foam.push({ x: lx + rnd(-3, 3), y: Math.min(o.wl - 2, ly + rnd(-3, 3)), r: rnd(2.6, 4.6), a: 1 });
            if (onPet || hit) { r.wig = Math.max(r.wig, 0.25); act = true; }
            if (!solo && !pp.soaped && clean(pp.mud)) { pp.soaped = true; bathSoaped(o, b); }
          } else if (tool === 'towel') {
            var got = false;
            pp.wet.forEach(function (q) {
              if (q.a <= 0 || Math.hypot(o.x + q.x * o.s - px, o.feet + q.y * o.s - py) > reach + 4 * o.s) return;
              q.a -= d / (26 * HS); got = true; if (q.a < 0) q.a = 0;
            });
            if (got || onPet) { r.wig = Math.max(r.wig, 0.2); act = true; }
          }
        });
        if (tool === 'sponge') {
          if (act) {
            if (Math.random() < 0.3) parts.push({ kind: 'bubble', x: px, y: py, vx: rnd(-20, 20), vy: rnd(-70, -35), t: 0, life: rnd(0.9, 1.6), r: rnd(4, 9) });
            if (T - bath.sndT > 0.14) { bath.sndT = T; ctx.sfx('bubble'); }
          }
          if (bath.pets.every(function (pp) { return clean(pp.mud); })) nextBathStep();
        } else if (tool === 'towel') {
          if (act && T - bath.sndT > 0.2) { bath.sndT = T; ctx.sfx('paint'); }
          if (bath.pets.every(function (pp) { return clean(pp.wet); })) nextBathStep();
        }
      }
      function updateBath(dt) {
        var b = bathGeo(), du = bath.duck;
        du.t += dt; if (du.hop > 0) du.hop = Math.max(0, du.hop - dt);
        if (upV('tub') && Math.random() < dt * 2.5) parts.push({ kind: 'bubble', x: b.cx + rnd(-0.4, 0.4) * b.w, y: b.top, vx: rnd(-8, 8), vy: rnd(-50, -25), t: 0, life: rnd(1, 1.8), r: rnd(3, 7) });
        if (bath.step >= 3) {
          b.list.forEach(function (o) { if (o.pp.shake > 0) { o.pp.shake -= dt; if (o.pp.shake <= 0) { o.pp.shake = -1; bathShake(o); } } });
          bath.shakeT -= dt;
          if (bath.shakeT <= 0) endBath(true);
          return;
        }
        var held = drag && drag.kind === 'tool';
        if (bathTool() === 'shower' && held) {
          // spray: drops fall to the water, foam under the stream melts away (on every pet under it)
          var sw = 7 * HS, sy0 = bath.sy + 8 * HS / 2;
          for (var i = 0; i < (reduce ? 1 : 3); i++) { var vy = rnd(320, 420); parts.push({ kind: 'drop', x: bath.sx + rnd(-sw, sw), y: sy0, vx: 0, vy: vy, t: 0, life: Math.max(0.05, (b.top - sy0) / vy), r: 3 }); }
          b.list.forEach(function (o) {
            var any = false;
            o.pp.foam.forEach(function (q) {
              if (q.a <= 0) return;
              var fx = o.x + q.x * o.s, fy = o.feet + q.y * o.s;
              if (Math.abs(fx - bath.sx) < sw + q.r * o.s && fy > sy0 - 6) {
                q.a -= dt * 1.6; any = true;
                if (q.a <= 0) { q.a = 0; parts.push({ kind: 'bubble', x: fx, y: fy, vx: 0, vy: -40, t: 0, life: 0.5, r: q.r * o.s * 0.6 }); }
              }
            });
            if (any) R(o.p).wig = Math.max(R(o.p).wig, 0.15);
          });
          if (T - bath.wT > 0.55) { bath.wT = T; ctx.sfx('water'); }
          if (bath.pets.every(function (pp) { return clean(pp.foam); })) nextBathStep();
        }
        if (!held) {
          var rest = bathRest();
          bath.sx += (rest.x - bath.sx) * Math.min(1, dt * 4);
          bath.sy += (rest.y - bath.sy) * Math.min(1, dt * 4);
          bath.idle += dt;
        } else bath.idle = 0;
      }
      // the rubber duck: tap it and it squeaks
      function duckPos() { var b = bathGeo(); return { x: b.cx - b.w * 0.33, y: b.top + b.ry * 0.25 - (bath.duck.hop > 0 ? Math.sin(bath.duck.hop / 0.5 * Math.PI) * 14 : Math.sin(bath.duck.t * 2) * 1.5) }; }
      function bathDown(q) {
        var dp = duckPos();
        if (Math.hypot(q.x - dp.x, q.y - dp.y) < 9 * HS) {
          bath.duck.hop = 0.5; ctx.sfx('jump'); ctx.sfx('bubble');
          if (!speech) say(byId(bath.id), pick(['Kwa kwa!', 'Kaczuszka!', 'Hi hi!']), 1.2);
          return false;
        }
        if (bath.step >= 3) return false;
        drag = { kind: 'tool', x: q.x, y: q.y }; bath.sx = q.x; bath.sy = q.y;
        return true;
      }
      function bathMove(q) {
        var d = Math.hypot(q.x - drag.x, q.y - drag.y);
        drag.x = q.x; drag.y = q.y; bath.sx = q.x; bath.sy = q.y;
        if (bath.step < 3) bathRub(q.x, q.y, d);
        updateBarMsg();
      }
      function endBath(full) {
        if (mode !== 'bath' || !bath) return;
        var res = bath.pets.map(function (pp) { return { p: byId(pp.id), pr: full ? 1 : bathProgOf(pp) }; }).filter(function (o) { return o.p; });
        var n = res.length, best = 0;
        res.forEach(function (o) { best = Math.max(best, o.pr); });
        var tub = itemById(bath.tub);
        bath = null; parts = parts.filter(function (q) { return q.kind !== 'drop'; });
        setMode('home');
        // the pet comes out next to its tub, wherever it stands (in front of it, or beside it when the tub is at the
        // front of the floor); with the tub in the box: in the bathroom, where the tub used to be. A group stands in a
        // row around that spot.
        var p = res[0].p, r = R(p), mg = edge(p), ip = tub && DC.by[tub.k] ? ipos(tub) : null, rm = ip ? roomOf(ip.x) : 2, a = VW * rm, face = -1;
        var x, y;
        if (!ip) { x = a + VW * 0.64 - Math.min(VW * 0.62, 175 * IS) * 0.15; y = floorY(0.55); }
        else if (ip.y + 36 * HS <= floorY(1)) { x = ip.x - ip.d.w * 0.15; y = Math.max(floorY(0.55), ip.y + 36 * HS); }
        else {
          var off = ip.d.w / 2 + 26 * HS, sd = ip.x - off >= a + mg ? -1 : 1;
          x = ip.x + sd * off; y = clamp(ip.y, floorY(0), floorY(1)); face = -sd;
        }
        if (n > 1) x = clamp(x, a + VW * 0.3, a + VW * 0.7);
        res.forEach(function (o, i) {
          var q = o.p, rq = R(q), mq = edge(q), gap = n > 1 ? Math.min(VW * 0.8 / n, 70 * HS * crowd()) : 0;
          rq.face = face;
          rq.x = rq.tx = clamp(x + (i - (n - 1) / 2) * gap, a + mq, a + VW - mq);
          rq.y = rq.ty = clamp(y + (n > 1 && i % 2 ? 10 * HS : 0), floorY(0), floorY(1));
          if (full) { rq.happy = 1.8; rq.hop = 0; burst('spark', rq.x, rq.y - 40 * HS, n > 1 ? 4 : 6); }
        });
        // stats, growth and love only now, so a level-up pops over each pet where it stands
        res.forEach(function (o) {
          var q = o.p, dirty = q.needs.clean < 35;
          addNeed(q, 'clean', (100 - q.needs.clean) * o.pr);
          if (full) { ctx.stat('baths', 1); grow(q, 'bath'); if (upV('tub')) addNeed(q, 'fun', upV('tub')); if (dirty) addLove(q, 'need', 2); }
        });
        if (full) { ctx.sticker('bath'); ctx.sfx('clear'); if (n > 1) ctx.sticker('gbath'); }
        if (best >= 0.3) cared();
        goRoom(rm, true);
        if (full) say(p, n > 1 ? 'Pachniemy jak kwiatki!' : 'Pachnę jak kwiatek!', 2.2);
        else if (best > 0.1) say(p, 'Trochę czyściej!', 1.8);
        persist();
      }

      // ---------- sleep ----------
      // One pet bed (legowisko) holds up to 4 sleepers snuggled together; with more beds they share them out; when every
      // bed is full (or there is none) the rest sleep on the floor.
      // nest[petId] = { bed: item id, slot: 0..BED_SLOTS-1 } keeps a pet in its place while it sleeps; a slot is
      // free again as soon as its pet is awake, gone to the meadow or the bed is put away.
      // NEST[n]: where n pets sharing a bed lie (bed units from the bed's foot, the pet's feet), f facing (0 = keep),
      // w the pet's width as a part of the bed's width (0 = its normal size), z drawing order (back to front).
      var BED_SLOTS = 4, nest = {}, nestC = null, nestK = '';
      var NEST = [null,
        [{ x: 0, y: -14, f: 0, w: 0, z: 0 }],
        [{ x: -18, y: -18, f: 1, w: 0.62, z: 0 }, { x: 18, y: -15, f: -1, w: 0.62, z: 1 }],
        [{ x: -20, y: -24, f: 1, w: 0.54, z: 0 }, { x: 20, y: -23, f: -1, w: 0.54, z: 1 }, { x: 2, y: -12, f: 1, w: 0.56, z: 2 }],
        [{ x: -19, y: -31, f: 1, w: 0.5, z: 0 }, { x: 19, y: -30, f: -1, w: 0.5, z: 1 }, { x: -29, y: -12, f: -1, w: 0.5, z: 2 }, { x: 29, y: -11, f: 1, w: 0.5, z: 3 }]
      ];
      // where every sleeping pet at home lies: { petId: { x, y, bed, k (scale), face, z } }, worked out once a frame
      function nests() {
        var key = T + ',' + LW + ',' + LH + ',' + camX;
        if (nestC && nestK === key) return nestC;
        var beds = bedSpots(), B = {}, keep = {}, loose = [], out = {};
        beds.forEach(function (b) { B[b.it.id] = { b: b, used: [] }; });
        var zs = homePets().filter(function (q) { return q.asleep; });
        zs.forEach(function (q) { var n = nest[q.id]; if (n && B[n.bed] && n.slot < BED_SLOTS && !B[n.bed].used[n.slot]) { B[n.bed].used[n.slot] = q; keep[q.id] = n; } });
        function cnt(bb) { return bb.used.filter(Boolean).length; }
        zs.forEach(function (q) {
          if (keep[q.id]) return;
          // a new sleeper goes to the emptiest bed (the leftmost of equals), into its first free slot
          var best = null;
          beds.forEach(function (b) { var bb = B[b.it.id]; if (cnt(bb) < BED_SLOTS && (!best || cnt(bb) < cnt(best))) best = bb; });
          if (!best) { loose.push(q); return; }
          for (var sl = 0; sl < BED_SLOTS; sl++) if (!best.used[sl]) { best.used[sl] = q; keep[q.id] = { bed: best.b.it.id, slot: sl }; return; }
        });
        nest = keep;
        beds.forEach(function (b) {
          var ps = B[b.it.id].used.filter(Boolean), n = ps.length;
          ps.forEach(function (q, i) {
            var L = NEST[n][i], y = b.p.y + L.y * IS, x, k = 1;
            if (n === 1) { var mg = edge(q); x = clamp(b.p.x, mg, LW - mg); }
            else {
              x = b.p.x + L.x * IS;
              var G = geo(q.sp, q.stage, 'sleep');
              k = Math.min(1, L.w * b.p.d.w / ((G.x1 - G.x0) * petScale0(q, y)));
            }
            out[q.id] = { x: x, y: y, bed: b.it.id, k: k, face: L.f, z: L.z };
          });
        });
        var m = loose.length;
        var lc = clamp(camX + VW / 2, VW * 0.5, LW - VW * 0.5);
        loose.forEach(function (q, i) { out[q.id] = { x: lc + VW * (i - (m - 1) / 2) * (m > 3 ? 0.21 : 0.27), y: floorY(0.42), k: 1, face: 0, z: 0 }; });
        nestK = key; nestC = out;
        return out;
      }
      function sleepSpot(p) { var r = R(p); return nests()[p.id] || { x: r.x, y: r.y, k: 1, face: 0, z: 0 }; }
      function startSleep() {
        var p = sel();
        if (mode !== 'home' || food || !p || p.asleep) return;
        settle(Date.now());
        var friends = homePets().filter(function (q) { return q !== p && !q.asleep && q.needs.sleep < 60 && !(rt[q.id] && rt[q.id].belly > 0); });
        stopPlay();
        if (toyPlay) toyStop();
        [p].concat(friends).forEach(function (q) { var r = R(q); if (q.needs.sleep < 35) addLove(q, 'need', 2); r.call = null; r.carry = null; r.trick = null; q.asleep = true; r.wakeT = -1; r.walking = false; r.belly = 0; r.roll = 0; grow(q, 'sleep'); });
        duo = null; nestC = null;
        ctx.sfx('close'); ctx.sticker('sleep'); cared(); persist();
        setMode('home'); renderChips();
        camFocus(R(p).x);
        say(p, 'Dobranoc!', 1.6);
        if (friends.length) later(function () { if (friends[0].asleep && !speech) say(friends[0], 'Ja też!', 1.4); }, 1700);
      }
      function wake(p, rested) {
        if (!p || !p.asleep) return;
        settleP(p, Date.now());
        p.asleep = false; nestC = null; persist();
        var r = R(p); r.call = null; r.carry = null; r.hop = 0; r.happy = rested ? 1.6 : 0; r.wakeT = -1;
        ctx.sfx('open');
        if (mode === 'home' && p === sel()) { buildBar(); updateHud(); syncMusic(); }
        renderChips();
        say(p, rested ? 'Dzień dobry! Mam dużo siły!' : 'Ziew... Dzień dobry!', 2.2);
      }

      // ---------- dress up ----------
      function openDress() {
        var p0 = sel();
        if (mode !== 'home' || food || !p0 || p0.asleep) return;
        openSheet('Szafa', function (body, S2) {
          var p = sel(); if (!p) return;
          var own = jezyk().owned, wear = validWear(p), any = ITEMS.some(function (it) { return own[it.id]; });
          var c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1);
          c.width = 220 * d; c.height = 120 * d; c.style.width = '220px'; c.style.height = '120px'; c.className = 'zw-prev';
          var cg = c.getContext('2d'); cg.scale(d, d);
          cg.fillStyle = '#fbe6c8'; cg.fillRect(0, 0, 220, 120); cg.fillStyle = '#e0b07a'; cg.fillRect(0, 96, 220, 24);
          cg.save(); cg.translate(0, -16); fitPet(cg, p.sp, p.stage, 220, 128, { wear: wear, eye: 'happy', mouth: 'smile' }, 8); cg.restore();
          body.appendChild(c);
          if (!any) note(body, 'Czapki, szaliki i okulary kupisz w grze Jeżyk w biegu (w Szafie). Potem ' + p.name + ' może je tu założyć!');
          ITEMS.forEach(function (it) {
            var has = !!own[it.id], worn = wear[it.slot] === it.id;
            var b = has ? btn(worn ? 'Zdejmij' : 'Załóż', function () {
              if (!live(S2)) return;
              p.wear[it.slot] = worn ? null : it.id; delete wearCache[p.id]; persist();
              ctx.sfx(worn ? 'close' : 'pop');
              if (!worn) { ctx.sticker('dress'); R(p).happy = 1.2; say(p, 'Ale ładnie!', 1.6); }
              renderChips(); S2.keepScroll = true; S2.render();
            }, 'pick') : btn('brak', null, 'pick', true);
            row(body, wearThumb(it), it.name, has ? (worn ? 'założone' : '') : 'kup w Jeżyku w biegu', b, worn ? 'cur' : has ? '' : 'lock');
          });
          if (!any) bigBtn(body, 'Idź do Jeżyka w biegu', function () { location.hash = 'jezyk'; }, 'sec');
        });
      }

      // ---------- family: home slots, the meadow, adoption ----------
      function newPet(sp, name) {
        var p = { id: save.nextId++, sp: sp, name: name, needs: { food: 80, fun: 80, clean: 80, sleep: 80 }, t: Date.now(), asleep: false,
          wear: { head: null, neck: null, eyes: null }, home: true, gp: 0, stage: 0, gDay: '', gSrc: {}, gToday: 0, born: today(),
          love: 0, lSrc: {}, spot: pick(spotsOf(sp)) };
        if (!save.wearInit) {
          var jz = jezyk();
          ITEMS.forEach(function (it) { if (jz.wear[it.slot] === it.id && jz.owned[it.id]) p.wear[it.slot] = it.id; });
          save.wearInit = true;
        }
        return p;
      }
      function defaultName(sp) {
        var used = {}; save.pets.forEach(function (p) { used[p.name.toLowerCase()] = 1; });
        var list = SP[sp].names;
        for (var i = 0; i < list.length; i++) if (!used[list[i].toLowerCase()]) return list[i];
        for (var n = 2; n < 99; n++) if (!used[(list[0] + ' ' + n).toLowerCase()]) return list[0] + ' ' + n;
        return list[0];
      }
      // the floor spot farthest from the other pets (a new pet must not land on top of another)
      function freeSpot(p) {
        var x0 = house() ? camX : 0, w0 = house() ? VW : LW, best = [x0 + w0 / 2, floorY(0.5)], bd = -1;
        for (var i = 0; i < 12; i++) {
          var mg = edge(p), cx = x0 + mg + (w0 - 2 * mg) * ((i % 4) / 3), cy = floorY([0.15, 0.5, 0.85][(i / 4) | 0]), md = 1e9;
          homePets().forEach(function (q) { if (q !== p && rt[q.id]) md = Math.min(md, Math.hypot(rt[q.id].x - cx, (rt[q.id].y - cy) * 2)); });
          if (md > bd) { bd = md; best = [cx, cy]; }
        }
        return best;
      }
      function toMeadow(p) {
        if (toyPlay && toyPlay.id === p.id) toyStop();
        stopPlay(); p.home = false; p.asleep = false;
        delete rt[p.id];
        if (speech && speech.id === p.id) speech = null;
        if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
      }
      function toHome(p) {
        stopPlay(); p.home = true; p.asleep = false; p.t = Date.now();
        NEEDS.forEach(function (k) { p.needs[k] = Math.max(p.needs[k], 70); });   // rested and happy after the meadow
        delete rt[p.id];
        var r = R(p), fs = freeSpot(p); r.x = fs[0]; r.y = fs[1]; r.tx = r.x; r.ty = r.y; r.placed = true; r.hop = 0; r.happy = 1.6; r.wanderT = rnd(3, 5);
        helloLove(p);
      }
      function familyChanged() {
        sel(); statsPets(); persist();
        renderChips(); if (mode === 'home') { buildBar(); updateHud(); syncMusic(); }
        layout();
      }
      function openFamily() {
        openSheet('Rodzina', function (body, S2) {
          if (S2.step === 'swap') { swapStep(body, S2, byId(S2.data.id)); return; }
          var hp = homePets(), mp = meadowPets(), bal = ctx.balance();
          note(body, 'W domku: ' + hp.length + ' z ' + save.slots + ' ' + pl(save.slots, 'miejsca', 'miejsc', 'miejsc') + '. Każde ma swoje potrzeby i rośnie od opieki.');
          hp.forEach(function (p) {
            row(body, petThumb(p.sp, p.stage, 64, 56, wearOf(p)), p.name, SP[p.sp].n + ' · ' + STAGES[p.stage].n + ' · poz. ' + levelOf(p.gp) + ' · ' + hearts(p) + ' ♥',
              btn('Na polanę', function () {
                if (!live(S2) || homePets().length < 2) return;
                toMeadow(p); ctx.sfx('whoosh'); ctx.toast(p.name + ' bawi się teraz na Leśnej Polanie.');
                familyChanged(); S2.render();
              }, 'pick', hp.length < 2), p.id === save.sel ? 'cur' : '');
          });
          for (var s = hp.length; s < save.slots; s++) row(body, slotThumb(true), 'Wolne miejsce', mp.length ? 'Adoptuj albo zaproś kogoś z polany.' : 'Adoptuj nowe zwierzątko.', null);
          if (save.slots < SLOT_PRICE.length) {
            var price = SLOT_PRICE[save.slots];
            row(body, slotThumb(false), 'Miejsce nr ' + (save.slots + 1) + ' w domku', 'Wtedy w domku zmieszczą się ' + (save.slots + 1) + ' zwierzątka naraz.',
              btn(price + ' ★', function () {
                if (!live(S2) || save.slots >= SLOT_PRICE.length || SLOT_PRICE[save.slots] !== price) return;
                if (!ctx.spend(price, 'miejsce w domku')) { poor(S2); return; }
                save.slots++; ctx.sfx('buy'); persist();
                S2.msg = { text: 'Hura! W domku jest nowe miejsce.', cls: 'ok' }; S2.render();
              }, '', bal < price), bal < price ? 'lock' : '');
          }
          if (mp.length) {
            h4(body, 'Na Leśnej Polanie');
            mp.forEach(function (p) {
              var free = freeSlots() > 0;
              row(body, petThumb(p.sp, p.stage, 64, 56, wearOf(p)), p.name, SP[p.sp].n + ' · poz. ' + levelOf(p.gp) + ' · ' + hearts(p) + ' ♥ · za darmo',
                btn(free ? 'Do domku' : 'Zamień', function () {
                  if (!live(S2) || p.home) return;
                  if (freeSlots() > 0) { toHome(p); ctx.sfx('jump'); familyChanged(); closeSheet(); later(function () { select(p); say(p, 'Hura, jestem w domku!', 2); }, 50); }
                  else { S2.step = 'swap'; S2.data.id = p.id; S2.render(); }
                }, 'pick'));
            });
          }
          h4(body, 'Prezenty od zwierzątek');
          var gw = document.createElement('div'); gw.className = 'zw-gifts';
          GIFTS.forEach(function (x) {
            var n = save.gifts[x.k] || 0, sp2 = document.createElement('span'); sp2.className = n ? '' : 'no';
            sp2.innerHTML = '<img alt=""><small></small>'; sp2.querySelector('img').src = thingThumb(x.k);
            sp2.querySelector('small').textContent = n ? x.n + (n > 1 ? ' ×' + n : '') : '?';
            gw.appendChild(sp2);
          });
          body.appendChild(gw);
          if (!Object.keys(save.gifts).length) note(body, 'Zwierzątko z 4 serduszkami czasem przynosi prezent. Dotknij go, a trafi tutaj!');
          var full = save.pets.length >= MAX_PETS;
          bigBtn(body, 'Adoptuj zwierzątko · ' + ADOPT_PRICE + ' ★', function () { if (!live(S2) || full) return; openAdopt(); }, '', full || bal < ADOPT_PRICE);
          if (full) note(body, 'Masz już ' + MAX_PETS + ' zwierzątek. Wszystkie bawią się w domku albo na polanie.');
          else if (bal < ADOPT_PRICE) note(body, 'Na adopcję potrzeba ' + ADOPT_PRICE + ' ★. Zbieraj je w nauce!');
          bigBtn(body, 'Ulepszenia domku', function () { if (!live(S2)) return; openUps(); }, 'sec');
          bigBtn(body, 'Idź na Leśną Polanę', function () { if (!live(S2)) return; closeSheet(); enterPolana(); }, 'sec');
        });
      }
      function upThumb(k) { return thumb('up' + k, 56, 56, function (cg) { cg.translate(28, 28); cg.scale(1.2, 1.2); drawUpPic(cg, k); }); }
      function openUps() {
        openSheet('Ulepszenia domku', function (body, S2) {
          var bal = ctx.balance(), lvl = ctx.level();
          note(body, 'Ulepszenia zostają na zawsze i działają dla wszystkich zwierzątek. Każde można wyłączyć.');
          UPS.forEach(function (U) {
            var L = upLv(U.k), top = L >= U.v.length - 1, need = top ? 0 : U.lv[L], locked = !top && need > lvl, off = !!save.off[U.k];
            var sub = [L ? U.say(U.v[L]) : '', top ? 'Najwyższy poziom!' : (L ? 'Dalej: ' : '') + U.say(U.v[L + 1])].filter(Boolean).join(' · ');
            var buttons = [];
            if (top) { var ok = document.createElement('span'); ok.className = 'zw-top-ok'; ok.textContent = '✓'; buttons.push(ok); }
            else buttons.push(btn(locked ? 'poz. ' + need : U.price[L] + ' ★', function () {
              if (!live(S2) || upLv(U.k) !== L || U.lv[L] > ctx.level()) return;
              if (!ctx.spend(U.price[L], U.n)) { poor(S2); return; }
              settle(Date.now()); save.up[U.k] = L + 1; delete save.off[U.k];
              if (U.k === 'basket' && save.basketDay === today()) save.basketLeft = (save.basketLeft | 0) + 1;
              ctx.sfx('buy'); persist();
              S2.msg = { text: U.n + ': poziom ' + (L + 1) + '!', cls: 'ok' }; S2.render();
            }, '', locked || bal < U.price[L]));
            var dots = ''; for (var i = 1; i < U.v.length; i++) dots += i <= L ? '●' : '○';
            var r = row(body, upThumb(U.k), U.n + ' ' + dots, sub, buttons, 'zw-up' + (off ? ' off' : '') + (locked ? ' lock' : ''));
            if (L) {
              var sw = document.createElement('button'); sw.type = 'button'; sw.className = 'zw-sw' + (off ? '' : ' on');
              sw.textContent = off ? 'Wyłączone' : 'Włączone'; sw.setAttribute('aria-pressed', off ? 'false' : 'true');
              sw.onclick = function () {
                if (!live(S2)) return;
                settle(Date.now());   // needs so far count with the old setting
                if (save.off[U.k]) delete save.off[U.k]; else save.off[U.k] = true;
                ctx.sfx(save.off[U.k] ? 'close' : 'open'); persist(); updateHud(); S2.render();
              };
              r.querySelector('.tx').appendChild(sw);
            }
          });
          bigBtn(body, 'Wróć', function () { if (!live(S2)) return; openFamily(); }, 'sec');
        });
      }
      function slotThumb(free) {
        return thumb('slot' + free, 56, 56, function (cg) {
          cg.beginPath(); cg.moveTo(8, 26); cg.lineTo(28, 9); cg.lineTo(48, 26); cg.lineWidth = 3; cg.strokeStyle = INK; cg.lineCap = 'round'; cg.lineJoin = 'round'; cg.stroke();
          rr(cg, 13, 24, 30, 24, 3); cg.fillStyle = free ? '#fbe6c8' : '#e6e9f2'; cg.fill(); outline(cg, 2.5);
          if (free) heart(cg, 28, 36, 6, '#ff7eb6');
          else { rr(cg, 21, 32, 14, 11, 2); cg.fillStyle = GOLD; cg.fill(); outline(cg, 2); cg.beginPath(); cg.arc(28, 32, 4.5, Math.PI, 0); outline(cg, 2); }
        });
      }
      // a meadow pet comes home and one home pet goes to the meadow instead
      function swapStep(body, S2, p) {
        if (!p || p.home) { S2.step = null; S2.render(); return; }
        S2.title('Zamiana');
        var c = document.createElement('img'); c.className = 'zw-prev'; c.src = petThumb(p.sp, p.stage, 160, 100, wearOf(p)); c.style.width = '160px'; c.style.height = '100px'; c.style.background = '#e8f7d8'; body.appendChild(c);
        note(body, p.name + ' chce wrócić do domku. Kto pójdzie się bawić na Leśną Polanę?');
        homePets().forEach(function (q) {
          row(body, petThumb(q.sp, q.stage, 64, 56, wearOf(q)), q.name, SP[q.sp].n + ' · poz. ' + levelOf(q.gp),
            btn('Na polanę', function () {
              if (!live(S2) || p.home || !q.home) return;
              toMeadow(q); toHome(p); ctx.sfx('jump'); closeSheet(); if (mode === 'polana') setMode('home'); familyChanged();
              later(function () { select(p); say(p, 'Hura, jestem w domku!', 2); }, 50);
            }, 'pick'));
        });
        bigBtn(body, 'Wróć', function () { if (!live(S2)) return; S2.step = null; S2.title('Rodzina'); S2.render(); }, 'sec');
      }
      function adoptCard(sp) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'zw-sp';
        b.innerHTML = '<img alt=""><span></span>';
        b.querySelector('img').src = petThumb(sp, 0, 88, 66);
        b.querySelector('span').textContent = SP[sp].n;
        return b;
      }
      function openAdopt() {
        var first = save.pets.length === 0;
        openSheet(first ? 'Wybierz zwierzątko' : 'Adopcja', function (body, S2) {
          var price = save.pets.length ? ADOPT_PRICE : 0, bal = ctx.balance();
          if (S2.step === 'name') {
            var sp = S2.data.sp;
            var img = document.createElement('img'); img.className = 'zw-prev'; img.src = petThumb(sp, 0, 180, 110); img.style.width = '180px'; img.style.height = '110px'; img.style.background = '#fbe6c8'; body.appendChild(img);
            note(body, SP[sp].n + '. Ulubione jedzenie: ' + SP[sp].fav.map(function (k) { return foodName(k).toLowerCase(); }).join(', ').replace(/, ([^,]*)$/, ' i $1') + '. Ulubiona zabawa: ' + MINI_BY[SP[sp].game].n + '.');
            note(body, 'Jak będzie mieć na imię?');
            var inp = document.createElement('input'); inp.className = 'zw-name'; inp.maxLength = 14; inp.autocomplete = 'off'; inp.setAttribute('aria-label', 'Imię');
            inp.value = S2.data.name || defaultName(sp); body.appendChild(inp);
            inp.oninput = function () { S2.data.name = inp.value; };
            var full = freeSlots() <= 0;
            bigBtn(body, price ? 'Adoptuj za ' + price + ' ★' : 'Adoptuj (za darmo)', function () {
              if (!live(S2) || S2.busy) return;
              S2.data.name = inp.value.replace(/\s+/g, ' ').trim().slice(0, 14) || defaultName(sp);
              if (price && ctx.balance() < price) { poor(S2); return; }
              if (freeSlots() <= 0) { S2.step = 'where'; S2.render(); return; }
              adopt(S2, sp, S2.data.name, null);
            }, '', price > bal);
            if (full) note(body, 'Domek jest pełny. Za chwilę wybierzesz, kto zamieszka na Leśnej Polanie.');
            bigBtn(body, 'Wróć', function () { if (!live(S2)) return; S2.step = null; S2.render(); }, 'sec');
            return;
          }
          if (S2.step === 'where') {
            var sp2 = S2.data.sp;
            note(body, 'Domek jest pełny. Kto zamieszka na Leśnej Polanie? Stamtąd można wrócić do domku za darmo.');
            row(body, petThumb(sp2, 0, 64, 56), S2.data.name + ' (nowe)', 'zamieszka na polanie', btn('Na polanę', function () { adopt(S2, sp2, S2.data.name, 'new'); }, 'pick'));
            homePets().forEach(function (q) {
              row(body, petThumb(q.sp, q.stage, 64, 56, wearOf(q)), q.name, 'pójdzie na polanę, a ' + S2.data.name + ' do domku', btn('Na polanę', function () { adopt(S2, sp2, S2.data.name, q.id); }, 'pick'));
            });
            bigBtn(body, 'Wróć', function () { if (!live(S2)) return; S2.step = 'name'; S2.render(); }, 'sec');
            return;
          }
          note(body, first ? 'Kto zamieszka w Twoim domku? Pierwsze zwierzątko jest za darmo. Na początku to maluch. Opieka daje poziomy, a na poziomie 10 i 20 zwierzątko urośnie!' : 'Nowe zwierzątko: ' + ADOPT_PRICE + ' ★. Na początku to maluch.');
          if (!first && bal < price) note(body, 'Za mało gwiazdek. Zbieraj je w nauce!', 'warn');
          var grid = document.createElement('div'); grid.className = 'zw-grid'; body.appendChild(grid);
          SP_ORDER.forEach(function (sp) {
            var b = adoptCard(sp);
            b.onclick = function () { if (!live(S2)) return; ctx.sfx('tap'); S2.step = 'name'; S2.data = { sp: sp, name: defaultName(sp) }; S2.render(); };
            grid.appendChild(b);
          });
          if (!first) bigBtn(body, 'Wróć', function () { if (!live(S2)) return; openFamily(); }, 'sec');
        }, first);
      }
      function adopt(S2, sp, name, send) {
        if (!live(S2) || S2.busy) return;
        if (save.pets.length >= MAX_PETS) { S2.msg = { text: 'Masz już ' + MAX_PETS + ' zwierzątek.', cls: 'warn' }; S2.step = null; S2.render(); return; }
        var first = save.pets.length === 0, price = first ? 0 : ADOPT_PRICE;
        if (send == null && freeSlots() <= 0) { S2.step = 'where'; S2.render(); return; }
        if (price && !ctx.spend(price, 'adopcja: ' + SP[sp].n)) { poor(S2); return; }
        S2.busy = true;
        var p = newPet(sp, name);
        if (send === 'new') p.home = false;
        else if (send != null) { var q = byId(send); if (q && q.home) toMeadow(q); }
        save.pets.push(p);
        if (p.home) { var r = R(p), fs = freeSpot(p); r.x = fs[0]; r.y = fs[1]; r.tx = r.x; r.ty = r.y; r.placed = true; r.hop = 0; r.happy = 2; r.wanderT = rnd(3, 5); save.sel = p.id; }
        ctx.sfx(price ? 'buy' : 'star'); ctx.sticker('sp-' + sp);
        closeSheet();
        if (first) setMode('home');
        familyChanged();
        if (p.home) { say(p, 'Cześć! Jestem ' + p.name + '!', 2.4); burst('heart', R(p).x, R(p).y - 40 * petScale(p), 6); }
        else ctx.toast(p.name + ' ' + vb(p.name, 'zamieszkał', 'zamieszkała') + ' na Leśnej Polanie.');
        if (first && !save.seenHelp) { save.seenLvl = true; later(showHelp, 400); }
      }

      // ---------- the meadow ----------
      var mrt = {};                // meadow positions
      function MR(p) {
        var r = mrt[p.id];
        if (!r) {
          var mp = meadowPets(), i = Math.max(0, mp.indexOf(p)), n = mp.length;
          r = mrt[p.id] = { x: VW * (n <= 1 ? 0.55 : 0.16 + 0.68 * i / (n - 1)), y: 0, k: [0.2, 0.8, 0.45, 1, 0.05, 0.65, 0.3][i % 7], tx: 0, tk: 0, face: Math.random() < 0.5 ? 1 : -1, legs: 0, walking: false, hop: -1, wT: rnd(0.5, 3), seed: Math.random() * 10 };
        }
        return r;
      }
      function meadowY(k) { return LH * 0.6 + k * (LH * 0.32); }
      function enterPolana() {
        if (mode !== 'home') return;
        flushMeal(); duo = null; speech = null;
        setMode('polana');
        ctx.sfx('whoosh');
      }
      function leavePolana() { if (mode !== 'polana') return; closeSheet(); setMode('home'); ctx.sfx('open'); }
      function openMeadowPet(p) {
        openSheet(p.name, function (body, S2) {
          if (S2.step === 'swap') { swapStep(body, S2, p); return; }
          var img = document.createElement('img'); img.className = 'zw-prev'; img.src = petThumb(p.sp, p.stage, 160, 100, wearOf(p)); img.style.width = '160px'; img.style.height = '100px'; img.style.background = '#e8f7d8'; body.appendChild(img);
          note(body, p.name + ' (' + SP[p.sp].n.toLowerCase() + ', ' + STAGES[p.stage].n.toLowerCase() + ', poziom ' + levelOf(p.gp) + ', serduszka: ' + hearts(p) + ' z 5) bawi się na Leśnej Polanie. Poziomy i serduszka zdobywa tylko w domku, od opieki.');
          bigBtn(body, freeSlots() > 0 ? 'Zabierz do domku (za darmo)' : 'Zamień z kimś z domku', function () {
            if (!live(S2) || p.home) return;
            if (freeSlots() > 0) { toHome(p); ctx.sfx('jump'); closeSheet(); setMode('home'); familyChanged(); later(function () { select(p); say(p, 'Hura, jestem w domku!', 2); }, 50); }
            else { S2.step = 'swap'; S2.render(); }
          });
          bigBtn(body, 'Niech się bawi', function () { if (live(S2)) closeSheet(); }, 'sec');
        });
      }
      function updatePolana(dt) {
        meadowPets().forEach(function (p) {
          var r = MR(p);
          if (r.hop >= 0) { r.hop += dt / 0.5; if (r.hop >= 1) r.hop = -1; }
          r.wT -= dt;
          if (r.wT <= 0) {
            r.wT = rnd(2, 5);
            if (Math.random() < 0.3) { r.hop = 0; }
            else {
              // somewhere free: the farthest of a few random spots from the other meadow pets
              var bd = -1;
              for (var c = 0; c < 5; c++) {
                var cx = rnd(LW * 0.12, LW * 0.88), ck = rnd(0, 1), md = 1e9;
                meadowPets().forEach(function (q) { if (q !== p) { var rq = MR(q); md = Math.min(md, Math.hypot(rq.x - cx, (meadowY(rq.k) - meadowY(ck)) * 2.2)); } });
                if (md > bd) { bd = md; r.tx = cx; r.tk = ck; }
              }
            }
          }
          var dx = r.tx - r.x, dk = r.tk - r.k;
          if (r.tx && (Math.abs(dx) > 2 || Math.abs(dk) > 0.01)) {
            r.walking = true; if (Math.abs(dx) > 2) r.face = dx > 0 ? 1 : -1;
            var sp = 40 * dt * HS / 2;
            r.x += Math.sign(dx) * Math.min(Math.abs(dx), sp); r.k += Math.sign(dk) * Math.min(Math.abs(dk), sp / (LH * 0.3)); r.legs += dt * 9;
          } else r.walking = false;
          r.y = meadowY(r.k);
        });
      }
      function meadowScale(p) { var r = MR(p), n = meadowPets().length; return HS * 0.62 * (n > 9 ? Math.max(0.62, Math.sqrt(9 / n)) : 1) * (0.85 + 0.25 * r.k) * sizeK(p.sp); }   // a crowded meadow draws everyone smaller

      // ---------- play sheet + mini-game frame ----------
      function openPlay() {
        var p0 = sel();
        if (mode !== 'home' || food || !p0 || p0.asleep) return;
        openSheet('Zabawa', function (body, S2) {
          var p = sel(); if (!p) return;
          note(body, p.name + ' uwielbia zabawy! Po grze ma super humor. Jedna gra: ' + GAME_PRICE + ' ★. ♥ to ulubiona zabawa.');
          var seg = document.createElement('div'); seg.className = 'zw-seg';
          ['Łatwo', 'Trudniej'].forEach(function (lab, i) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = lab; b.className = save.diff === i ? 'on' : '';
            b.onclick = function () { if (!live(S2)) return; save.diff = i; persist(); ctx.sfx('tap'); S2.keepScroll = true; S2.render(); };
            seg.appendChild(b);
          });
          body.appendChild(seg);
          // all the awake pets together (two or more): a group game, cheaper per pet than one game each
          var ps = awakeHome().slice(0, GRP_MAX);
          if (ps.length >= 2) {
            h4(body, 'Razem ze wszystkimi');
            GROUP_MINI.forEach(function (gm) {
              var price = groupPrice(ps.length), best = save.best[gm.k] || 0;
              row(body, groupThumb(ps, gm.k), gm.n, gm.sub + ' ' + names(ps) + '.' + (best ? ' Rekord: ' + best + '.' : ''),
                btn(price + ' ★', function () {
                  if (!live(S2) || mode !== 'home') return;
                  var ps2 = awakeHome().slice(0, GRP_MAX); if (ps2.length < 2 || groupPrice(ps2.length) !== price) { S2.render(); return; }
                  if (!ctx.spend(price, gm.n)) { poor(S2); return; }
                  ctx.sfx('coin'); closeSheet(); startGroupMini(gm.k, ps2.map(function (q) { return q.id; }));
                }, '', ctx.balance() < price), 'cur');
            });
            h4(body, 'Tylko ' + p.name);
          }
          var hh = hearts(p);
          row(body, trickThumb(p), 'Sztuczki', hh >= 3 ? 'Za darmo! Skok, obrót, łapka i turlanie.' : 'Odblokujesz przy 3 ♥ (teraz: ' + hh + ' ♥).',
            btn(hh >= 3 ? 'Pokaż' : '3 ♥', function () {
              if (!live(S2) || mode !== 'home' || hearts(sel()) < 3) return;
              closeSheet(); trickBar = true; buildBar(); updateHud();
              var q = sel(); if (q) say(q, 'Patrz, co umiem!', 1.6);
            }, 'pick', hh < 3), hh >= 3 ? 'cur' : 'lock');
          var bal = ctx.balance(), favK = SP[p.sp].game;
          MINI.slice().sort(function (a, b) { return (b.k === favK) - (a.k === favK); }).forEach(function (gm) {
            var best = save.best[gm.k] || 0, fav = gm.k === favK;
            row(body, gameThumb(gm.k, p), (fav ? '♥ ' : '') + gm.n, (fav ? 'Ulubiona zabawa! ' : '') + gm.sub + (best ? ' Rekord: ' + best + '.' : ''),
              btn(GAME_PRICE + ' ★', function () {
                if (!live(S2) || mode !== 'home') return;
                if (!ctx.spend(GAME_PRICE, gm.n)) { poor(S2); return; }
                ctx.sfx('coin'); closeSheet(); startMini(gm.k);
              }, '', bal < GAME_PRICE), fav ? 'cur' : '', fav ? 'fav' : '');
          });
        });
      }
      function trickThumb(p) {
        return thumb('tr' + p.sp + p.stage, 56, 56, function (cg) {
          cg.fillStyle = '#ffe8f1'; rr(cg, 1, 1, 54, 54, 12); cg.fill();
          star(cg, 12, 12, 5, '#ffe066'); star(cg, 45, 10, 4, '#ffe066'); heart(cg, 47, 26, 3.5, '#ff7eb6');
          cg.save(); cg.translate(4, 14); fitPet(cg, p.sp, p.stage, 44, 40, { eye: 'happy', mouth: 'open', wave: 1.2 }, 1); cg.restore();
        });
      }
      function gameThumb(k, p) {
        return thumb('g' + k + p.sp + p.stage, 56, 56, function (cg) {
          var bg = { catch: '#e2f4ff', hide: '#fff0d8', aport: '#e3f5d6', dig: '#f3e2c8', bubbles: '#e6f0ff', dance: '#f1e6ff', wheel: '#fff4d6' }[k];
          cg.fillStyle = bg; rr(cg, 1, 1, 54, 54, 12); cg.fill();
          if (k === 'catch') { drawApple(cg, 16, 13, 6); drawApple(cg, 40, 20, 6, '#f5c330'); }
          if (k === 'hide') { cg.save(); cg.translate(36, 50); leafPile(cg, 17, seedLeaves(17, 6)); cg.restore(); }
          if (k === 'aport') { cg.save(); cg.translate(42, 14); THING.pilka(cg, 7); cg.restore(); }
          if (k === 'dig') { cg.beginPath(); cg.ellipse(40, 46, 13, 6, 0, 0, Math.PI * 2); cg.fillStyle = '#8a5a33'; cg.fill(); outline(cg, 1.5); cg.save(); cg.translate(40, 38); THING.orzechy(cg, 6); cg.restore(); }
          if (k === 'bubbles') { [[14, 14, 7], [38, 10, 5], [44, 24, 6]].forEach(function (b) { cg.beginPath(); cg.arc(b[0], b[1], b[2], 0, Math.PI * 2); cg.fillStyle = 'rgba(200,230,255,.7)'; cg.fill(); cg.lineWidth = 1.4; cg.strokeStyle = '#3f86d8'; cg.stroke(); }); }
          if (k === 'dance') { cg.font = '16px ' + FONT; cg.fillStyle = PURPLE; cg.fillText('♪', 8, 18); cg.fillText('♫', 40, 14); }
          if (k === 'wheel') { cg.beginPath(); cg.arc(28, 28, 22, 0, Math.PI * 2); cg.lineWidth = 3; cg.strokeStyle = '#c98f5a'; cg.stroke(); }
          var box = k === 'hide' ? [2, 10, 34, 32] : k === 'dig' ? [2, 14, 34, 40] : [6, 14, 44, 40];
          cg.save(); cg.translate(box[0], box[1]); fitPet(cg, p.sp, p.stage, box[2], box[3], { eye: 'happy', mouth: 'open' }, 1); cg.restore();
        });
      }
      function closePanel() { if (panel) { panel.close(); panel = null; } }
      function startMini(k) {
        closePanel(); closeSheet(); flushMeal(); speech = null; parts = []; GS = null; duo = null;
        mode = k; layout(); MG[k].start();
        setMode(k);
      }
      function endMini(k, title, lines, frac, score) {
        var p = sel(), fav = p && SP[p.sp].game === k;
        var gain = 25 + 45 * clamp(frac, 0, 1); if (fav) gain *= 1.3; gain = Math.round(gain);
        var bored = !!p && p.needs.fun < 35;
        var fresh = score > (save.best[k] || 0);
        save.best[k] = Math.max(save.best[k] || 0, score);
        addNeed(p, 'fun', gain);
        ctx.stat('plays', 1); cared();
        var gp = grow(p, 'game');
        var lv = (bored ? addLove(p, 'need', 2) : 0) + (fav ? addLove(p, 'fav', 1) : 0);
        persist();
        ctx.sfx('win');
        lines.push('Humor: +' + gain + (fav ? ' (ulubiona zabawa ♥)' : ''));
        if (gp) lines.push({ text: p.name + ': poziom ' + levelOf(p.gp) + (canGrow(p) ? '. Może urosnąć!' : ''), muted: true });
        if (lv) lines.push({ text: p.name + ' ' + vb(p.name, 'polubił', 'polubiła') + ' Cię jeszcze bardziej: +♥', muted: true });
        if (fresh && score > 0) lines.push({ text: 'Nowy rekord!', muted: true });
        panel = ctx.panel({
          title: title, lines: lines, price: GAME_PRICE, note: MINI_BY[k].n, button: 'Jeszcze raz',
          onPlay: function () { panel = null; ctx.sfx('coin'); startMini(k); },
          secondary: [{ label: 'Do domku', onClick: function () { panel = null; goHome(); } }]
        });
      }
      // a game for all the awake pets (grpIds, paid already); its "Jeszcze raz" costs the same for the same pets
      var grpIds = [];
      function startGroupMini(k, ids) { grpIds = ids.slice(); startMini(k); }
      // before(show): something to show first (the photo), then show() puts up the card; the effects count right away
      function endGroupMini(k, title, lines, frac, score, before) {
        var ps = GS.ids.map(byId).filter(function (q) { return q && q.home; });
        var gain = Math.round(GRP_FUN[0] + GRP_FUN[1] * clamp(frac, 0, 1)), fresh = score > (save.best[k] || 0), liked = [];
        save.best[k] = Math.max(save.best[k] || 0, score);
        ps.forEach(function (q) {
          var bored = q.needs.fun < 35;
          addNeed(q, 'fun', gain); grow(q, 'game');
          if (bored && addLove(q, 'need', 2)) liked.push(q.name);
        });
        ctx.stat('plays', 1); cared(); ctx.sticker(k);
        persist();
        ctx.sfx('win');
        lines.push('Humor: +' + gain + ' dla każdego');
        if (liked.length) lines.push({ text: liked.join(', ') + ': +♥', muted: true });
        if (fresh && score > 0) lines.push({ text: 'Nowy rekord!', muted: true });
        var gm = GROUP_MINI.filter(function (x) { return x.k === k; })[0];
        function show() {
          if (!GS || mode !== k) return;
          panel = ctx.panel({
            title: title, lines: lines, price: groupPrice(ps.length), note: gm.n, button: 'Jeszcze raz',
            onPlay: function () { panel = null; ctx.sfx('coin'); startGroupMini(k, ps.map(function (q) { return q.id; })); },
            secondary: [{ label: 'Do domku', onClick: function () { panel = null; goHome(); } }]
          });
        }
        if (before) before(show); else show();
      }
      function goHome() {
        var ids = GS && GS.ids;
        GS = null; parts = [];
        setMode('home');
        var p = sel(); if (!p) return;
        (ids ? ids.map(byId).filter(function (q) { return q && q.home && !q.asleep; }) : [p]).forEach(function (q) {
          var r = R(q); r.happy = 1.6; r.hop = 0; burst('heart', r.x, r.y - 40 * petScale(q), 4);
        });
        camFocus(R(p).x);
        say(p, ids ? 'Ale było fajnie razem!' : 'Ale było fajnie!', 2);
      }
      // fit a pet to a width (mini-games): the same size for every species and stage
      function fitScale(p, w, h) { var G = geo(p.sp, p.stage); return Math.min(w / (G.x1 - G.x0), h ? h / -G.top : 99); }
      function drawPetAt(p, x, y, s, face, st, rot) {
        g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(s * face, s);
        var o = { t: T, stage: p.stage, wear: wearOf(p), seed: R(p).seed }; for (var k in st) o[k] = st[k];
        drawCritter(g, p.sp, o); g.restore();
      }
      function shadow(x, y, w) { g.beginPath(); g.ellipse(x, y + 1, w, w * 0.16, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(60,40,20,.13)'; g.fill(); }

      // ---------- petting ----------
      function petAt(px, py) {
        var list = homePets().slice().sort(function (a, b) { return R(b).y - R(a).y; });
        // pets snuggled in a bed overlap: first a tighter test (head or body) from the front one back
        var zz = nests();
        for (var j = 0; j < list.length; j++) {
          var q = list[j], sq = zz[q.id];
          if (!q.asleep || !sq || !sq.bed) continue;
          var rq = R(q), ks = petScale(q), Gq = geo(q.sp, q.stage, 'sleep');
          var qx = (px - rq.x) / (ks * rq.face), qy = (py - rq.y) / ks;
          if (Math.hypot(qx - Gq.hx, qy - Gq.hy) < Gq.hr * 1.3 || Math.pow((qx - Gq.cx) / (Gq.rx + 3), 2) + Math.pow((qy - Gq.cy) / (Gq.ry + 3), 2) < 1) return q;
        }
        for (var i = 0; i < list.length; i++) {
          var p = list[i], r = R(p), s = petScale(p), G = geo(p.sp, p.stage, poseOf(p));
          var lx = (px - r.x) / (s * r.face), ly = (py - petY(p)) / s;
          if (lx > G.x0 - 6 && lx < G.x1 + 6 && ly > G.top - 6 && ly < 4) return p;
        }
        return null;
      }
      function zoneAt(p, px, py) {
        var r = R(p), s = petScale(p), G = geo(p.sp, p.stage);
        if (r.belly > 0) return 'belly';
        var lx = (px - r.x) / (s * r.face), ly = (py - petY(p)) / s;
        if (Math.hypot(lx - G.hx, ly - G.hy) < G.hr * 1.35) return (ly > G.hy + G.hr * 0.15 && lx > G.hx - G.hr * 0.2) ? 'cheek' : 'head';
        if (SP[p.sp].tail && lx < G.cx - G.rx * 0.6) return 'tail';
        return 'back';
      }
      function petTap(p) {
        var r = R(p), s = petScale(p), now = T;
        taps = taps.filter(function (t) { return now - t < 2; }); taps.push(now);
        if (taps.length >= 5) {
          taps = [];
          r.wig = 1.6; r.happy = 1.8; ctx.sfx('combo'); ctx.sticker('tickle');
          say(p, 'Ha ha ha! Łaskocze!', 1.8);
          burst('note', r.x, r.y - 45 * s, 5, { col: PURPLE });
        } else {
          var x = Math.random();
          if (x < 0.3) { r.hop = 0; ctx.sfx('jump'); }
          else if (x < 0.55) { r.wig = 0.6; ctx.sfx('pop'); say(p, pick(['Hi hi!', 'Hej!', 'To ja!']), 1.2); }
          else if (x < 0.75 && !r.ball && !r.spin) { if (SP[p.sp].hog) r.ball = 0.9; else r.spin = 0.001; ctx.sfx('rotate'); }
          else { r.happy = 1; ctx.sfx('bubble'); }
          burst('heart', r.x + r.face * 6 * s, r.y - 42 * s, 2);
        }
        addNeed(p, 'fun', 1.5, PET_FUN_CAP);
      }
      function stroke(p, d, x, y) {
        var r = R(p), s = petScale(p);
        if (r.roll > 0) return;
        if (r.belly > 0) { bellyRub(p, d, x, y); return; }
        r.strokeT = 0.4;
        r.acc = (r.acc || 0) + d; r.facc = (r.facc || 0) + d;
        r.pm += d / 1000;
        if (r.facc > 70) { r.facc = 0; addNeed(p, 'fun', 0.5, PET_FUN_CAP); }
        if (r.acc > 45) {
          r.acc = 0;
          var z = zoneAt(p, x, y);
          if (SP[p.sp].cat && z !== 'cheek') { r.purr = 0.9; if (T - (r.purrS || 0) > 0.45) { r.purrS = T; purr(); } if (Math.random() < 0.14 && !speech) say(p, pick(['Mrrr...', 'Mrrau!', 'Mrr, mrr...']), 1.1); if (z === 'tail') r.wagT = 1; }
          else if (z === 'head') { r.purr = 0.9; if (T - (r.purrS || 0) > 0.55) { r.purrS = T; purr(); } if (Math.random() < 0.08 && !speech) say(p, 'Mrrr...', 1.1); }
          else if (z === 'cheek') { r.happy = Math.max(r.happy, 0.9); if (Math.random() < 0.15) { ctx.sfx('bubble'); if (!speech) say(p, 'Hi hi!', 1); } }
          else if (z === 'tail') { r.wagT = 1.3; if (Math.random() < 0.2) ctx.sfx('swap'); if (Math.random() < 0.1 && !speech) say(p, 'Mój ogonek!', 1.2); }
          else { r.wig = Math.max(r.wig, 0.35); r.happy = Math.max(r.happy, 0.5); if (Math.random() < 0.15) ctx.sfx('pop'); }
          burst('heart', x, y - 10, 1);
          if (z === p.spot) spotStroke(p, r, x, y);
        }
        if (r.pm >= 1 && !p.asleep) startBelly(p);
      }
      function startBelly(p) {
        var r = R(p);
        if (toyPlay && toyPlay.id === p.id) toyStop();
        r.call = null; r.trick = null;
        r.pm = 0; r.belly = 6; r.rollIn = true; r.roll = reduce ? 0 : 0.4; r.rub = 0; r.rubbed = false; r.walking = false; r.hop = -1; r.ball = 0; r.spin = 0;
        if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
        stopPlay();
        ctx.sfx('whoosh');
        grow(p, 'pet'); cared(); persist();
        later(function () { if (p.home && R(p).belly > 0) say(p, 'Pogłaszcz mi brzuszek!', 2.2); }, reduce ? 0 : 420);
      }
      function bellyRub(p, d, x, y) {
        var r = R(p);
        r.rub += d; r.belly = Math.min(9, r.belly + d / 500); r.wig = Math.max(r.wig, 0.3);
        r.racc = (r.racc || 0) + d;
        if (r.racc > 28) {
          r.racc = 0; burst('heart', x, y - 8, 2, { r: function () { return rnd(6, 10); } });
          if (T - (r.gigT || 0) > 0.16) { r.gigT = T; ctx.sfx(Math.random() < 0.5 ? 'bubble' : 'pop'); }
          addNeed(p, 'fun', 0.8, PET_FUN_CAP + 15);
        }
        if (!r.rubbed && r.rub > 80) {
          r.rubbed = true;
          ctx.stat('bellies', 1); ctx.sticker('belly'); ctx.sfx('combo'); addLove(p, 'belly', 1);
          say(p, SP[p.sp].hog ? 'Hi hi! Brzuszek jest mięciutki!' : 'Hi hi hi! Łaskocze!', 2);
          burst('note', R(p).x, R(p).y - 40 * petScale(p), 4, { col: PURPLE });
          persist();
        }
      }
      function poseOf(p) {
        var r = R(p);
        if (p.asleep) return 'sleep';
        if (r.belly > 0 && !(r.roll > 0 && r.roll > 0.2 && r.rollIn)) return 'belly';
        if (r.roll > 0 && !r.rollIn && r.roll > 0.2) return 'belly';
        if (r.ball > 0 && SP[p.sp].hog) return 'ball';
        return 'stand';
      }
      function petY(p) { var r = R(p); return r.y - (r.hop >= 0 ? Math.sin(Math.PI * r.hop) * 16 : 0); }

      // =====================================================================
      // Mini-games. Each: start, layout, update, draw, down/move/up, finish, msg, frac (0..1 for "humor").
      // The selected pet plays; its size is fitted so every species/stage plays the same.
      // =====================================================================
      function text(s, x, y, size, col, align) {
        g.font = size + 'px ' + FONT; g.textAlign = align || 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = size * 0.26; g.strokeStyle = '#fff'; g.strokeText(s, x, y);
        g.fillStyle = col || INK; g.fillText(s, x, y);
      }
      function pill(x, y, w, h, s, col) { rr(g, x, y, w, h, h / 2); g.fillStyle = '#fff'; g.fill(); outline(g, 2.5); text(s, x + w / 2, y + h / 2 + 1, Math.round(h * 0.6), col || INK); }
      function skyGrad(a, b, y1) { var sk = g.createLinearGradient(0, 0, 0, y1); sk.addColorStop(0, a); sk.addColorStop(1, b); g.fillStyle = sk; g.fillRect(0, 0, LW + 2, LH + 2); }
      function hedge(y, col) {
        g.beginPath(); g.moveTo(0, y);
        for (var x = 0; x <= LW + 30; x += 30) g.arc(x, y, 22, Math.PI, 0);
        g.lineTo(LW + 30, y + 30); g.lineTo(0, y + 30); g.closePath(); g.fillStyle = col || '#58b25c'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
      }
      var MG = {};

      // ----- Łap jabłka -----
      MG.catch = {
        start: function () {
          var hard = save.diff === 1;
          GS = { hard: hard, total: hard ? 26 : 20, spawned: 0, caught: 0, pts: 0, gold: false, items: [], spawnT: 0.8, x: LW / 2, tx: LW / 2, face: 1, legs: 0, gy: LH - 46, endT: -1, done: false };
        },
        layout: function () { GS.gy = LH - 46; },
        msg: function () { return 'Złapane: ' + GS.caught + ' · zostało ' + (GS.total - GS.spawned + GS.items.length); },
        frac: function () { return GS.caught / GS.total; },
        hs: function () { return fitScale(sel(), LW * 0.3, LH * 0.2); },
        update: function (dt) {
          var c = GS; if (c.done) return;
          var p = sel(), hs = this.hs(), G = geo(p.sp, p.stage), half = (G.x1 - G.x0) / 2 * hs;
          var dx = c.tx - c.x, mv = Math.max(-700 * dt, Math.min(700 * dt, dx));
          c.x = clamp(c.x + mv, half, LW - half);
          if (Math.abs(mv) > 0.5) { c.face = mv > 0 ? 1 : -1; c.legs += dt * 14; }
          c.spawnT -= dt;
          if (c.spawnT <= 0 && c.spawned < c.total) {
            c.spawned++;
            var sp = (c.hard ? 210 : 140) * rnd(0.85, 1.15) * Math.max(1, LH / 640);
            c.items.push({ x: rnd(28, LW - 28), y: -20, vy: sp, gold: Math.random() < 0.12, rot: rnd(-0.4, 0.4), sway: c.hard ? rnd(0, 6) : 0 });
            c.spawnT = (c.hard ? 0.72 : 1.0) * rnd(0.8, 1.2);
            updateBarMsg();
          }
          var bx = c.x + c.face * G.back.x * hs, by = c.gy + G.back.y * hs, rad = LW * (c.hard ? 0.076 : 0.1);
          for (var i = c.items.length - 1; i >= 0; i--) {
            var it = c.items[i];
            if (it.land) { it.land += dt; if (it.land > 0.7) { c.items.splice(i, 1); updateBarMsg(); } continue; }
            it.y += it.vy * dt; if (it.sway) it.x = clamp(it.x + Math.sin(T * 2 + it.sway) * 30 * dt, 20, LW - 20);
            if (it.y >= by - 14 && it.y <= by + 18 && Math.abs(it.x - bx) < rad + 12) {
              c.items.splice(i, 1); c.caught++; c.pts += it.gold ? 3 : 1; if (it.gold) c.gold = true;
              ctx.sfx(it.gold ? 'star' : 'pop');
              popText(it.gold ? '+3' : '+1', it.x, it.y - 16, it.gold ? GOLD : '#cf412d');
              updateBarMsg();
            } else if (it.y >= c.gy - 9) { it.y = c.gy - 9; it.land = 0.001; ctx.sfx('land'); }
          }
          if (c.spawned >= c.total && !c.items.length && c.endT < 0) c.endT = 0.7;
          if (c.endT > 0) { c.endT -= dt; if (c.endT <= 0) this.finish(); }
        },
        draw: function () {
          var c = GS, p = sel();
          skyGrad('#8fcdf8', '#e8f7ff', c.gy);
          g.beginPath(); g.arc(LW - 50, 60, 26, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
          for (var i = 0; i < Math.ceil(LW / 90) + 1; i++) {
            var tx = i * 90 + 20;
            g.beginPath(); g.arc(tx, -10, 52, 0, Math.PI * 2); g.fillStyle = i % 2 ? '#58b25c' : '#4aa451'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
            drawApple(g, tx - 18, 22, 6); drawApple(g, tx + 20, 12, 6);
          }
          g.beginPath(); g.moveTo(0, c.gy - 30); g.quadraticCurveTo(LW * 0.3, c.gy - 70, LW * 0.6, c.gy - 34); g.quadraticCurveTo(LW * 0.85, c.gy - 10, LW + 2, c.gy - 40); g.lineTo(LW + 2, LH + 2); g.lineTo(0, LH + 2); g.closePath();
          g.fillStyle = '#b9e4a3'; g.fill();
          g.fillStyle = '#79c457'; g.fillRect(0, c.gy, LW + 2, LH - c.gy + 2);
          g.beginPath(); g.moveTo(0, c.gy); g.lineTo(LW + 2, c.gy); outline(g, 2);
          c.items.forEach(function (it) { g.save(); if (it.land) g.globalAlpha = Math.max(0, 1 - it.land / 0.7); g.translate(it.x, it.y); g.rotate(it.rot); drawApple(g, 0, 0, 11, it.gold ? '#f5c330' : null); g.restore(); });
          var hs = this.hs(), G = geo(p.sp, p.stage), hog = SP[p.sp].hog;
          shadow(c.x, c.gy, (G.x1 - G.x0) * hs * 0.4);
          drawPetAt(p, c.x, c.gy, hs, c.face, { legs: c.legs, eye: 'open', mouth: 'smile', apples: hog ? c.caught : 0, gold: c.gold, basket: hog ? null : 1 });
          if (!hog && c.caught) {
            var bx = c.x + c.face * G.back.x * hs, by = c.gy + (G.back.y - 3 * Math.max(0.7, G.kb)) * hs - 6 * hs * Math.max(0.7, G.kb);
            for (var k = 0; k < Math.min(5, c.caught); k++) drawApple(g, bx + [0, -6, 6, -3, 3][k] * hs * 0.9, by - [0, 1, 1, 6, 6][k] * hs * 0.9, 4.2 * hs * 0.9, k === 0 && c.gold ? '#f5c330' : null);
          }
          rr(g, 10, 12, 92, 40, 18); g.fillStyle = '#fff'; g.fill(); outline(g, 2.5);
          drawApple(g, 34, 33, 11); text(String(c.caught), 54, 32, 28, '#cf412d', 'left');
        },
        down: function (q) { GS.tx = q.x; drag = { kind: 'move' }; return true; },
        move: function (q) { GS.tx = q.x; },
        key: function (e) { if (e.key === 'ArrowLeft') { GS.tx = GS.x - 60; e.preventDefault(); } if (e.key === 'ArrowRight') { GS.tx = GS.x + 60; e.preventDefault(); } },
        finish: function () {
          var c = GS; if (!c || c.done) return; c.done = true;
          var seen = Math.max(1, c.spawned - c.items.length); c.items = [];
          endMini('catch', c.caught >= c.total * 0.8 ? 'Super łapanie!' : 'Koniec zabawy', [
            'Złapane jabłka: ' + c.caught + ' z ' + c.total + (seen < c.total ? ' (koniec wcześniej)' : ''), 'Punkty: ' + c.pts
          ], c.caught / c.total, c.pts);
        }
      };

      // ----- Chowany -----
      function seedLeaves(r, n) {
        var out = [];
        for (var i = 0; i < n; i++) {
          var dx = rnd(-0.95, 0.95) * r, tp = 0.9 * r * Math.sqrt(Math.max(0, 1 - (dx / r) * (dx / r)));
          out.push({ dx: dx, dy: -rnd(0.05, 1) * tp, rot: rnd(0, 6.28), col: LEAF_COLS[(Math.random() * LEAF_COLS.length) | 0], s: rnd(0.8, 1.2) });
        }
        out.sort(function (a, b) { return a.dy - b.dy; });
        return out;
      }
      function leafPile(cg, r, leaves) {
        cg.beginPath(); cg.ellipse(0, 0, r, r * 0.92, 0, Math.PI, 0); cg.closePath();
        cg.fillStyle = '#c96a2a'; cg.fill(); outline(cg, 2);
        leaves.forEach(function (l) {
          cg.save(); cg.translate(l.dx, l.dy); cg.rotate(l.rot);
          cg.beginPath(); cg.ellipse(0, 0, r * 0.22 * l.s, r * 0.11 * l.s, 0, 0, Math.PI * 2);
          cg.fillStyle = l.col; cg.fill(); cg.lineWidth = 1.2; cg.strokeStyle = 'rgba(29,47,111,.6)'; cg.stroke();
          cg.beginPath(); cg.moveTo(-r * 0.2 * l.s, 0); cg.lineTo(r * 0.2 * l.s, 0); cg.strokeStyle = 'rgba(29,47,111,.35)'; cg.lineWidth = 1; cg.stroke();
          cg.restore();
        });
      }
      MG.hide = {
        start: function () {
          var hard = save.diff === 1;
          GS = { hard: hard, n: hard ? 4 : 3, round: 0, found: 0, first: 0, tries: 0, piles: [], phase: 'show', t: 0, swaps: [], sw: null, msg: '', done: false };
          this.layout(); this.round();
        },
        layout: function () {
          var h = GS, y1 = LH * 0.5, y2 = LH * 0.8;
          h.r = clamp(Math.min(LW * 0.2, (y2 - y1) * 0.5, 100), 36, 100);
          h.top = y1 - h.r * 1.5;
          h.slots = (h.n === 3 ? [[0.27, y1], [0.73, y1], [0.5, y2]] : [[0.27, y1], [0.73, y1], [0.27, y2], [0.73, y2]]).map(function (q) { return { x: LW * q[0], y: q[1] }; });
          h.piles.forEach(function (p) { if (!h.sw || (p !== h.sw.a && p !== h.sw.b)) { p.x = h.slots[p.slot].x; p.y = h.slots[p.slot].y; } });
        },
        round: function () {
          var h = GS, items = SURPRISES.slice().sort(function () { return Math.random() - 0.5; });
          h.piles = [];
          var at = (Math.random() * h.n) | 0;
          for (var i = 0; i < h.n; i++) h.piles.push({ slot: i, x: h.slots[i].x, y: h.slots[i].y, hog: i === at, item: items[i], open: 0, leaves: seedLeaves(h.r, 16) });
          h.tries = 0; h.phase = 'show'; h.t = 0; h.msg = sel().name + ' chowa się tutaj!';
          var nsw = (h.hard ? 5 : 3) + Math.floor(h.round / 2);
          h.swaps = []; for (var s = 0; s < nsw; s++) { var a = (Math.random() * h.n) | 0, b = (a + 1 + ((Math.random() * (h.n - 1)) | 0)) % h.n; h.swaps.push([a, b]); }
          h.dur = (h.hard ? 0.5 : 0.75) * Math.pow(0.95, h.round);
          updateBarMsg();
        },
        msg: function () { return 'Runda ' + Math.min(ROUNDS, GS.round + 1) + ' z ' + ROUNDS + ' · znalezione: ' + GS.found; },
        frac: function () { return GS.first / ROUNDS * Math.min(1, GS.round / ROUNDS + (GS.done ? 1 : 0)); },
        update: function (dt) {
          var h = GS; if (h.done) return;
          h.t += dt;
          if (h.phase === 'show' && h.t > 1.5) { h.phase = 'cover'; h.t = 0; ctx.sfx('whoosh'); }
          else if (h.phase === 'cover' && h.t > 0.6) { h.phase = 'shuffle'; h.t = 0; h.msg = 'Patrz uważnie!'; }
          else if (h.phase === 'shuffle') {
            if (!h.sw) {
              if (!h.swaps.length) { h.phase = 'pick'; h.msg = 'Gdzie jest ' + sel().name + '?'; return; }
              var s = h.swaps.shift();
              h.sw = { a: h.piles.filter(function (p) { return p.slot === s[0]; })[0], b: h.piles.filter(function (p) { return p.slot === s[1]; })[0], sa: s[0], sb: s[1], k: 0 };
              ctx.sfx('swap');
            }
            var w = h.sw; w.k = Math.min(1, w.k + dt / h.dur);
            var e = w.k < 0.5 ? 2 * w.k * w.k : 1 - Math.pow(-2 * w.k + 2, 2) / 2;
            var A = h.slots[w.sa], B = h.slots[w.sb], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
            var nx = -dy / len, ny = dx / len; if (ny > 0) { nx = -nx; ny = -ny; }
            var arc = Math.sin(Math.PI * w.k) * h.r * (reduce ? 0.4 : 0.7);
            w.a.x = A.x + dx * e + nx * arc; w.a.y = A.y + dy * e + ny * arc;
            w.b.x = B.x - dx * e - nx * arc * 0.6; w.b.y = B.y - dy * e - ny * arc * 0.6;
            if (w.k >= 1) { w.a.slot = w.sb; w.b.slot = w.sa; w.a.x = B.x; w.a.y = B.y; w.b.x = A.x; w.b.y = A.y; h.sw = null; }
          } else if (h.phase === 'found' && h.t > 1.6) {
            h.round++;
            if (h.round >= ROUNDS) this.finish(); else this.round();
          }
          h.piles.forEach(function (p) { if (p.open > 0 && p.open < 1) p.open = Math.min(1, p.open + dt / 0.4); });
        },
        down: function (q) {
          var h = GS; if (h.phase !== 'pick') return false;
          for (var i = 0; i < h.piles.length; i++) {
            var p = h.piles[i];
            if (p.open) continue;
            if (Math.abs(q.x - p.x) < h.r * 1.05 && q.y > p.y - h.r * 1.15 && q.y < p.y + h.r * 0.3) {
              p.open = 0.001;
              burst('leaf', p.x, p.y - h.r * 0.4, 10, { vx: function () { return rnd(-140, 140); }, vy: function () { return rnd(-220, -100); }, life: 1.1, r: h.r * 0.18 });
              ctx.sfx('whoosh');
              if (p.hog) {
                h.found++; if (h.tries === 0) h.first++;
                h.phase = 'found'; h.t = 0; h.msg = 'Brawo! Tu jest ' + sel().name + '!';
                later(function () { ctx.sfx('star'); }, 150);
                burst('spark', p.x, p.y - h.r, 6);
              } else {
                h.tries++; h.msg = 'Tu jest ' + p.item.n + '! Szukaj dalej.';
                later(function () { ctx.sfx('pop'); }, 150);
              }
              updateBarMsg();
              return true;
            }
          }
          return false;
        },
        draw: function () {
          var h = GS, tp = h.top, p0 = sel();
          skyGrad('#f6c98a', '#fff0d8', tp);
          for (var i = 0; i < Math.ceil(LW / 110) + 1; i++) {
            var tx = i * 110 + 40, ty = tp;
            rr(g, tx - 6, ty - 70, 12, 72, 3); g.fillStyle = '#8a6142'; g.fill(); outline(g, 1.5);
            g.beginPath(); g.arc(tx, ty - 90, 42, 0, Math.PI * 2); g.moveTo(tx - 2, ty - 68); g.arc(tx - 28, ty - 68, 26, 0, Math.PI * 2); g.moveTo(tx + 54, ty - 68); g.arc(tx + 28, ty - 68, 26, 0, Math.PI * 2);
            g.lineWidth = 3; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke();
            g.fillStyle = i % 2 ? '#e9813c' : '#f0a43a'; g.fill();
          }
          g.fillStyle = '#d8b36a'; g.fillRect(0, tp, LW + 2, LH - tp + 2);
          g.beginPath(); g.moveTo(0, tp); g.lineTo(LW + 2, tp); outline(g, 2);
          for (var q = 0; q < 26; q++) {
            var lx = ((Math.sin(q * 12.9898) * 43758.5453) % 1 + 1) % 1 * LW, ly = tp + 12 + ((Math.sin(q * 78.233) * 12345.678) % 1 + 1) % 1 * (LH - tp - 20);
            g.save(); g.translate(lx, ly); g.rotate(q); g.beginPath(); g.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2); g.fillStyle = LEAF_COLS[q % 5]; g.globalAlpha = 0.7; g.fill(); g.restore();
          }
          var G = geo(p0.sp, p0.stage), hs = fitScale(p0, h.r * 1.8, h.r * 1.15), cxo = -(G.x0 + G.x1) / 2 * hs, ph = -G.top * hs;
          h.piles.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (p) {
            g.beginPath(); g.ellipse(p.x, p.y + 2, h.r * 1.05, h.r * 0.16, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(120,80,30,.25)'; g.fill();
            if (p.hog && (h.phase === 'show' || h.phase === 'cover' || h.phase === 'found' || (h.phase === 'pick' && p.open))) {
              var rise = h.phase === 'show' ? Math.min(1, h.t / 0.4) : h.phase === 'cover' ? 1 - Math.min(1, h.t / 0.5) : Math.min(1, p.open * 1.4);
              g.save(); g.beginPath(); g.rect(p.x - h.r * 2, 0, h.r * 4, p.y - 2); g.clip();
              drawPetAt(p0, p.x + cxo, p.y + (1 - rise) * (ph + 4) - rise * h.r * 0.42, hs, 1, { eye: h.phase === 'found' ? 'happy' : 'open', mouth: h.phase === 'found' ? 'open' : 'smile' });
              g.restore();
            }
            if (p.open > 0) {
              if (!p.hog) { g.save(); g.translate(p.x, p.y - h.r * 0.3 - p.open * 6); THING[p.item.k](g, h.r * 0.34); g.restore(); }
              g.save(); g.translate(p.x, p.y);
              for (var j = 0; j < 7; j++) { g.save(); g.translate((j - 3) * h.r * 0.3, 4 + (j % 2) * 4); g.rotate(j); g.beginPath(); g.ellipse(0, 0, h.r * 0.18, h.r * 0.08, 0, 0, Math.PI * 2); g.fillStyle = LEAF_COLS[j % 5]; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(29,47,111,.5)'; g.stroke(); g.restore(); }
              g.restore();
            } else { g.save(); g.translate(p.x, p.y); leafPile(g, h.r, p.leaves); g.restore(); }
          });
          if (h.msg) {
            var my = Math.max(36, tp - 170) + (h.phase === 'pick' && !reduce ? Math.sin(T * 4) * 3 : 0);
            g.font = '28px ' + FONT; var mw = Math.min(LW - 16, g.measureText(h.msg).width + 36);
            rr(g, LW / 2 - mw / 2, my - 24, mw, 48, 22); g.fillStyle = h.phase === 'found' ? '#fff4d6' : '#fff'; g.fill(); outline(g, 2.5);
            g.fillStyle = h.phase === 'pick' ? PURPLE : INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(h.msg, LW / 2, my + 1);
          }
        },
        finish: function () {
          var h = GS; if (!h || h.done) return; h.done = true;
          var frac = h.first / ROUNDS * Math.min(1, h.round / ROUNDS);
          endMini('hide', h.first >= 4 ? 'Świetne oczy!' : 'Koniec zabawy', [
            'Znalezione od razu: ' + h.first + ' z ' + ROUNDS,
            h.found > h.first ? 'Za drugim razem: ' + (h.found - h.first) : (h.round < ROUNDS ? 'Zagrane rundy: ' + h.round : 'Za każdym razem bez pomyłki!')
          ], frac, h.first);
        }
      };

      // ----- Aport: swipe up to throw, the pet brings the ball back and tosses it; tap to catch -----
      MG.aport = {
        start: function () {
          var hard = save.diff === 1;
          GS = { hard: hard, throws: hard ? 8 : 6, n: 0, pts: 0, catches: 0, fars: 0, phase: 'aim', t: 0, ball: { x: 0, y: 0, h: 0 }, px: 0, py: 0, face: -1, legs: 0, sw: null, done: false, msg: 'Przesuń palcem w górę!', mt: 0 };
          this.layout(); GS.px = GS.rest.x; GS.py = GS.rest.y;
        },
        layout: function () {
          var a = GS; a.top = LH * 0.3; a.hand = { x: LW / 2, y: LH - 56 }; a.rest = { x: LW / 2 + Math.min(110, LW * 0.24), y: LH - 92 };
          a.maxD = a.hand.y - a.top - 24;
          if (a.phase === 'aim') { a.ball.x = a.hand.x; a.ball.y = a.hand.y; a.ball.h = 0; }
        },
        depth: function (y) { var a = GS; return 0.5 + 0.5 * clamp((y - a.top) / (a.hand.y - a.top), 0, 1); },
        msg: function () { return 'Rzut ' + Math.min(GS.n + 1, GS.throws) + ' z ' + GS.throws + ' · punkty: ' + GS.pts; },
        frac: function () { return GS.pts / (GS.throws * 4); },
        say: function (s) { GS.msg = s; GS.mt = 1.6; },
        update: function (dt) {
          var a = GS, b = a.ball; if (a.done) return;
          a.t += dt; if (a.mt > 0) a.mt -= dt;
          var p = sel(), sp = 300 * this.depth(a.py);
          function goTo(x, y) {
            var dx = x - a.px, dy = y - a.py, d = Math.hypot(dx, dy);
            if (d < 4) return true;
            var st = Math.min(d, sp * dt); a.px += dx / d * st; a.py += dy / d * st; if (Math.abs(dx) > 2) a.face = dx > 0 ? 1 : -1; a.legs += dt * 16; return false;
          }
          if (a.phase === 'aim') { b.x = a.hand.x; b.y = a.hand.y; b.h = 0; goTo(a.rest.x, a.rest.y); }
          else if (a.phase === 'fly' || a.phase === 'down') {
            if (a.phase === 'fly') {
              var k = Math.min(1, a.t / a.dur);
              b.x = a.sx + (a.tx - a.sx) * k; b.y = a.sy + (a.ty - a.sy) * k; b.h = 4 * a.H * k * (1 - k) + (1 - k) * 26;
              if (k >= 1) { a.phase = 'down'; a.t = 0; ctx.sfx('land'); }
            } else b.h = Math.abs(Math.sin(a.t * 9)) * 14 * Math.max(0, 1 - a.t * 1.6);
            var G = geo(p.sp, p.stage), s = this.depth(a.py) * fitScale(p, LW * 0.24);
            // run to the side of the ball it is coming from (a side that follows "face" would flip back and forth forever)
            if (goTo(b.x - a.side * (G.mx * G.kh + G.hx) * s * 0.9, b.y) && a.phase === 'down') {
              a.phase = 'carry'; a.t = 0; a.face = a.side; ctx.sfx('pop');
              var far = a.d > a.maxD * 0.62;
              a.pts += far ? 2 : 1; if (far) a.fars++;
              popText(far ? 'Daleko! +2' : '+1', a.px, a.py - 70 * s, far ? GOLD : '#2a8a56');
              updateBarMsg();
            }
          } else if (a.phase === 'carry') {
            if (goTo(a.hand.x + 70, a.hand.y - 46)) {
              a.phase = 'toss'; a.t = 0; ctx.sfx('jump'); a.face = -1;
              var G2 = geo(p.sp, p.stage), s2 = this.depth(a.py) * fitScale(p, LW * 0.24);
              a.sx = a.px + a.face * (G2.hx + G2.mx * G2.kh) * s2; a.sy = a.py; a.sh = -(G2.hy + G2.my * G2.kh) * s2;
              a.tdur = a.hard ? 0.95 : 1.1;
              this.say('Łap piłkę!');
            }
          } else if (a.phase === 'toss') {
            var k2 = a.t / a.tdur;
            b.x = a.sx + (a.hand.x - a.sx) * Math.min(1, k2); b.y = a.sy + (a.hand.y - a.sy) * Math.min(1, k2);
            b.h = Math.max(0, a.sh * (1 - k2) + 4 * 70 * k2 * (1 - k2)); if (k2 > 1) b.h = 0;
            if (k2 > 1.15) { a.phase = 'next'; a.t = 0; ctx.sfx('land'); this.say('Prawie! Następnym razem.'); }
          } else if (a.phase === 'next') {
            goTo(a.rest.x, a.rest.y);
            if (a.t > 0.8) { a.n++; updateBarMsg(); if (a.n >= a.throws) this.finish(); else { a.phase = 'aim'; a.t = 0; this.say('Przesuń palcem w górę!'); } }
          }
        },
        win: function () { var a = GS, k = a.t / a.tdur; return a.phase === 'toss' && k >= (a.hard ? 0.8 : 0.66) && k <= 1.12; },
        down: function (q) {
          var a = GS;
          if (a.phase === 'aim') { a.sw = { x: q.x, y: q.y, lx: q.x, ly: q.y, t: T }; drag = { kind: 'swipe' }; return true; }
          if (a.phase === 'toss') {
            if (this.win()) {
              a.phase = 'next'; a.t = 0; a.pts += 2; a.catches++; ctx.sfx('star');
              popText('Złapane! +2', a.hand.x, a.hand.y - 50, GOLD); burst('spark', a.hand.x, a.hand.y - 20, 5); this.say('Super złapane!');
              updateBarMsg();
            } else if (a.t / a.tdur < 0.66) this.say('Jeszcze nie... teraz czekaj!');
            return true;
          }
          return false;
        },
        move: function (q) { if (GS.sw) { GS.sw.lx = q.x; GS.sw.ly = q.y; } },
        up: function () {
          var a = GS, s = a.sw; a.sw = null;
          if (!s || a.phase !== 'aim') return;
          var dx = s.lx - s.x, dy = s.ly - s.y, d;
          if (dy < -25) d = clamp(-dy * 2.1, 90, a.maxD);
          else if (Math.abs(dx) < 20 && Math.abs(dy) < 20) { d = a.maxD * 0.45; dx = 0; }
          else { this.say('Przesuń palcem w górę!'); return; }
          a.d = d; a.sx = a.hand.x; a.sy = a.hand.y; a.tx = clamp(a.hand.x + dx * 1.4, 30, LW - 30); a.ty = a.hand.y - d;
          a.H = 70 + d * 0.35; a.dur = 0.65 + d / 900; a.phase = 'fly'; a.t = 0; a.side = a.px <= a.tx ? 1 : -1;
          ctx.sfx('whoosh');
        },
        draw: function () {
          var a = GS, b = a.ball, p = sel();
          skyGrad('#9fd6ff', '#e8f7ff', a.top);
          g.beginPath(); g.arc(LW * 0.82, a.top * 0.35, 22, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
          hedge(a.top - 12, '#5fb35f');
          g.fillStyle = '#9ad672'; g.fillRect(0, a.top, LW + 2, LH - a.top + 2);
          for (var i = 0; i < 7; i++) { var y0 = a.top + (a.hand.y - a.top) * Math.pow(i / 7, 1.3); g.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,80,0,.05)'; g.fillRect(0, y0, LW + 2, (a.hand.y - a.top) / 7); }
          g.beginPath(); g.moveTo(0, a.top); g.lineTo(LW + 2, a.top); outline(g, 2);
          // "far" line
          var fy = a.hand.y - a.maxD * 0.62;
          g.setLineDash([10, 9]); g.beginPath(); g.moveTo(16, fy); g.lineTo(LW - 16, fy); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
          text('daleko', LW - 40, fy - 14, 18, '#2a8a56');
          // ball shadow + pet + ball (sorted by depth)
          var G = geo(p.sp, p.stage), ps = this.depth(a.py) * fitScale(p, LW * 0.24), bs = this.depth(b.y);
          g.beginPath(); g.ellipse(b.x, b.y, 9 * bs, 3 * bs, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(40,60,20,.25)'; g.fill();
          var carry = a.phase === 'carry';
          function drawBall() { if (carry) return; g.save(); g.translate(b.x, b.y - b.h - 9 * bs); THING.pilka(g, 9 * bs); g.restore(); }
          function drawP() { shadow(a.px, a.py, (G.x1 - G.x0) * ps * 0.4); drawPetAt(p, a.px, a.py, ps, a.face, { legs: a.phase === 'aim' && Math.abs(a.px - a.rest.x) < 5 ? 0 : a.legs, eye: carry || a.phase === 'toss' ? 'happy' : 'open', mouth: carry ? 'smile' : 'smile', carry: carry, wag: carry ? 1 : 0.3 }); }
          if (b.y < a.py) { drawBall(); drawP(); } else { drawP(); drawBall(); }
          // the catching hand + ring
          var hx = a.hand.x, hy = a.hand.y;
          if (a.phase === 'toss') {
            var ok = this.win();
            g.beginPath(); g.arc(hx, hy - 6, 30, 0, Math.PI * 2); g.lineWidth = 5; g.strokeStyle = ok ? '#5cbc4b' : 'rgba(255,255,255,.8)'; g.stroke(); outline(g, 1.5);
          }
          g.save(); g.translate(hx, hy + 6);
          g.beginPath(); g.ellipse(0, 0, 22, 15, 0, 0, Math.PI * 2); g.fillStyle = '#ffd0a8'; g.fill(); outline(g, 2.5);
          g.beginPath(); g.moveTo(-14, -6); g.lineTo(-14, -14); g.moveTo(-5, -10); g.lineTo(-5, -18); g.moveTo(4, -10); g.lineTo(4, -18); g.moveTo(13, -6); g.lineTo(13, -14); outline(g, 2);
          g.restore();
          if (a.phase === 'aim' && !reduce) { var ay = hy - 40 - (T * 40 % 30); g.globalAlpha = 0.7; g.beginPath(); g.moveTo(hx, ay + 26); g.lineTo(hx, ay); g.moveTo(hx - 9, ay + 9); g.lineTo(hx, ay); g.lineTo(hx + 9, ay + 9); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; }
          pill(10, 10, 112, 38, 'Punkty: ' + a.pts);
          if (a.mt > 0) { g.font = '26px ' + FONT; var w = Math.min(LW - 20, g.measureText(a.msg).width + 30); rr(g, LW / 2 - w / 2, a.top - 64, w, 44, 20); g.fillStyle = '#fff'; g.fill(); outline(g, 2.5); text(a.msg, LW / 2, a.top - 41, 26, PURPLE); }
        },
        finish: function () {
          var a = GS; if (!a || a.done) return; a.done = true;
          endMini('aport', a.pts >= a.throws * 3 ? 'Mistrz aportu!' : 'Koniec zabawy', [
            'Przyniesione piłki: ' + Math.min(a.n, a.throws) + ' · daleko: ' + a.fars, 'Złapane: ' + a.catches + ' · punkty: ' + a.pts
          ], a.pts / (a.throws * 4), a.pts);
        }
      };

      // ----- Szukanie smakołyków: tap a mound, the pet sniffs and digs; hot / warm / cold hints -----
      MG.dig = {
        start: function () {
          var hard = save.diff === 1, cols = hard ? 5 : 4, rows = hard ? 4 : 3, n = cols * rows, cells = [];
          for (var i = 0; i < n; i++) cells.push({ c: i % cols, r: (i / cols) | 0, dug: false, treat: false, found: false, hint: 0 });
          var idx = cells.map(function (c, i) { return i; }).sort(function () { return Math.random() - 0.5; });
          var treats = hard ? 4 : 3;
          for (var t = 0; t < treats; t++) cells[idx[t]].treat = true;
          GS = { hard: hard, cols: cols, rows: rows, cells: cells, treats: treats, found: 0, digs: hard ? 11 : 8, used: 0, pet: { x: LW / 2, y: LH * 0.95, face: 1, legs: 0, state: 'idle', t: 0, cell: null, hop: -1 }, endT: -1, msg: 'Dotknij kopczyka!', done: false };
          this.layout(); GS.pet.x = LW / 2; GS.pet.y = GS.y1 + 8;
        },
        layout: function () {
          var d = GS; d.x0 = LW * 0.06; d.x1 = LW * 0.94; d.y0 = LH * 0.34; d.y1 = LH * 0.9;
          d.cw = (d.x1 - d.x0) / d.cols; d.ch = (d.y1 - d.y0) / d.rows;
        },
        pos: function (cell) { var d = GS; return { x: d.x0 + d.cw * (cell.c + 0.5), y: d.y0 + d.ch * (cell.r + 0.62) }; },
        ps: function () { return fitScale(sel(), GS.cw * 0.95, GS.ch * 0.95); },
        msg: function () { return 'Smakołyki: ' + GS.found + '/' + GS.treats + ' · kopnięcia: ' + (GS.digs - GS.used); },
        frac: function () { return GS.found / GS.treats; },
        update: function (dt) {
          var d = GS, pt = d.pet; if (d.done) return;
          pt.t += dt;
          if (pt.hop >= 0) { pt.hop += dt / 0.45; if (pt.hop >= 1) pt.hop = -1; }
          if (pt.state === 'walk') {
            var to = this.pos(pt.cell), G = geo(sel().sp, sel().stage), s = this.ps();
            var tx = to.x - (G.x1 - 4) * s, ty = to.y + 2;
            if (tx < 20) tx = Math.max(to.x - (G.x1 - 4) * s * 0.5, -G.x0 * s * 0.7);
            var dx = tx - pt.x, dy = ty - pt.y, dd = Math.hypot(dx, dy), sp = 320 * (LW / 400);
            if (dd < 4) { pt.x = tx; pt.y = ty; pt.face = 1; pt.state = 'sniff'; pt.t = 0; ctx.sfx('tick'); }
            else { var st = Math.min(dd, sp * dt); pt.x += dx / dd * st; pt.y += dy / dd * st; if (Math.abs(dx) > 2) pt.face = dx > 0 ? 1 : -1; pt.legs += dt * 15; }
          } else if (pt.state === 'sniff') {
            if (pt.t > 0.25 && pt.t - dt <= 0.25) ctx.sfx('tick');
            if (pt.t > 0.6) { pt.state = 'dig'; pt.t = 0; ctx.sfx('plant'); }
          } else if (pt.state === 'dig') {
            var cp = this.pos(pt.cell);
            if (Math.random() < 0.5) parts.push({ kind: 'crumb', x: cp.x + rnd(-8, 8), y: cp.y - 4, vx: rnd(-90, 90), vy: rnd(-170, -90), t: 0, life: 0.6, r: rnd(2.5, 4.5), col: '#7a4a28' });
            if (pt.t > 0.55) this.reveal(pt.cell);
          } else if (pt.state === 'react' && pt.t > 0.9) pt.state = 'idle';
          if (d.endT > 0) { d.endT -= dt; if (d.endT <= 0) this.finish(); }
        },
        reveal: function (cell) {
          var d = GS, pt = d.pet, p = sel(), cp = this.pos(cell);
          cell.dug = true; d.used++; pt.state = 'react'; pt.t = 0;
          if (cell.treat) {
            cell.found = true; d.found++; ctx.sfx('harvest'); pt.hop = 0;
            popText('Mniam!', cp.x, cp.y - 40, '#2a8a56'); burst('spark', cp.x, cp.y - 20, 5);
            d.msg = d.found >= d.treats ? 'Wszystko znalezione!' : 'Smakołyk! Szukaj dalej.';
          } else {
            var best = 9;
            d.cells.forEach(function (c) { if (c.treat && !c.found) best = Math.min(best, Math.max(Math.abs(c.c - cell.c), Math.abs(c.r - cell.r))); });
            cell.hint = best <= 1 ? 3 : best === 2 ? 2 : 1;
            if (cell.hint === 3) { d.msg = 'Gorąco! Smakołyk jest tuż obok!'; pt.hop = 0; ctx.sfx('jump'); }
            else if (cell.hint === 2) { d.msg = 'Ciepło... gdzieś niedaleko.'; ctx.sfx('pop'); }
            else { d.msg = 'Zimno. Tu daleko.'; ctx.sfx('tap'); }
          }
          updateBarMsg();
          if (d.found >= d.treats) d.endT = 1.3;
          else if (d.used >= d.digs) {
            d.cells.forEach(function (c) { if (c.treat && !c.found) c.show = true; });
            d.msg = 'Kopnięcia się skończyły. Tu były smakołyki!'; d.endT = 2;
          }
        },
        down: function (q) {
          var d = GS; if (d.pet.state !== 'idle' || d.endT > 0) return true;
          for (var i = 0; i < d.cells.length; i++) {
            var c = d.cells[i], cp = this.pos(c);
            if (Math.abs(q.x - cp.x) < d.cw * 0.48 && Math.abs(q.y - (cp.y - d.ch * 0.12)) < d.ch * 0.5) {
              if (c.dug) { ctx.sfx('tap'); d.msg = c.found ? 'Ten smakołyk już jest.' : 'Tu już było kopane.'; return true; }
              d.pet.cell = c; d.pet.state = 'walk'; d.pet.t = 0; ctx.sfx('tap');
              return true;
            }
          }
          return true;
        },
        draw: function () {
          var d = GS, p = sel(), fk = SP[p.sp].fav[0];
          skyGrad('#a8dcff', '#eaf8ff', d.y0 - 30);
          hedge(d.y0 - 40, '#62b960');
          // fence
          g.fillStyle = '#fff4e2';
          for (var x = 10; x < LW; x += 34) { rr(g, x, d.y0 - 80, 18, 50, 4); g.fill(); outline(g, 1.8); }
          g.fillStyle = '#9ad672'; g.fillRect(0, d.y0 - 34, LW + 2, LH);
          rr(g, d.x0 - 8, d.y0 - 6, d.x1 - d.x0 + 16, d.y1 - d.y0 + 14, 22); g.fillStyle = '#b07f52'; g.fill(); outline(g, 2.5);
          var self = this, ps = this.ps(), G = geo(p.sp, p.stage), pt = d.pet;
          var list = d.cells.slice();
          list.forEach(function (c) {
            var cp = self.pos(c), w = d.cw * 0.4, h = d.ch * 0.2;
            if (!c.dug) {
              g.beginPath(); g.ellipse(cp.x, cp.y, w, h, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2);
              g.beginPath(); g.moveTo(cp.x - 4, cp.y - h * 0.95); g.lineTo(cp.x - 7, cp.y - h * 1.5); g.moveTo(cp.x, cp.y - h); g.lineTo(cp.x + 1, cp.y - h * 1.7); g.moveTo(cp.x + 4, cp.y - h * 0.95); g.lineTo(cp.x + 8, cp.y - h * 1.45);
              g.lineWidth = 2.4; g.strokeStyle = '#3fae5f'; g.stroke();
              if (c.show) { g.save(); g.globalAlpha = 0.85; g.translate(cp.x, cp.y - h * 1.6); THING[fk](g, Math.min(w, h * 2) * 0.45); g.restore(); }
            } else {
              g.beginPath(); g.ellipse(cp.x, cp.y - h * 0.2, w * 0.85, h * 0.6, 0, 0, Math.PI * 2); g.fillStyle = '#4a2c18'; g.fill(); outline(g, 2);
              g.beginPath(); g.ellipse(cp.x + w * 0.8, cp.y + 1, w * 0.32, h * 0.4, 0, Math.PI, 0); g.fillStyle = '#8a5a33'; g.fill(); outline(g, 1.5);
              if (c.found) { g.save(); g.translate(cp.x, cp.y - h * 0.9); THING[fk](g, Math.min(w, h * 2) * 0.5); g.restore(); }
              else if (c.hint) {
                var lab = ['', 'zimno', 'ciepło', 'gorąco'][c.hint], col = ['', '#3f86d8', '#e9813c', '#cf412d'][c.hint];
                text(lab, cp.x, cp.y + h * 0.75, Math.max(14, Math.min(20, d.cw * 0.2)), col);
              }
            }
          });
          // the pet
          var sniff = pt.state === 'sniff' ? Math.sin(pt.t * 30) * 0.08 : 0, dig = pt.state === 'dig';
          var lift = pt.hop >= 0 ? Math.sin(Math.PI * pt.hop) * 14 : 0;
          var eye = pt.state === 'react' && pt.cell && pt.cell.found ? 'happy' : pt.state === 'sniff' ? 'purr' : 'open';
          var shiver = pt.state === 'react' && pt.cell && pt.cell.hint === 1 ? Math.sin(pt.t * 50) * 0.04 : 0;
          shadow(pt.x, pt.y, (G.x1 - G.x0) * ps * 0.4);
          drawPetAt(p, pt.x, pt.y - lift, ps, pt.face, { legs: pt.state === 'walk' || dig ? pt.legs + (dig ? pt.t * 30 : 0) : 0, eye: eye, mouth: eye === 'happy' ? 'open' : 'smile', headRot: sniff + (dig ? 0.2 : 0), wag: pt.state === 'react' && pt.cell && pt.cell.hint >= 2 ? 1 : 0.2 }, shiver);
          pill(10, 10, 150, 38, 'Kopnięcia: ' + (d.digs - d.used));
          g.save(); g.translate(LW - 64, 29); THING[fk](g, 12); g.restore(); text(d.found + '/' + d.treats, LW - 30, 30, 26, '#2a8a56');
          g.font = '25px ' + FONT; var mw = Math.min(LW - 20, g.measureText(d.msg).width + 30);
          rr(g, LW / 2 - mw / 2, Math.max(56, d.y0 - 128), mw, 42, 20); g.fillStyle = '#fff'; g.fill(); outline(g, 2.5);
          text(d.msg, LW / 2, Math.max(56, d.y0 - 128) + 22, 25, PURPLE);
        },
        finish: function () {
          var d = GS; if (!d || d.done) return; d.done = true;
          var left = Math.max(0, d.digs - d.used);
          endMini('dig', d.found >= d.treats ? 'Super nosek!' : 'Koniec szukania', [
            'Znalezione smakołyki: ' + d.found + ' z ' + d.treats, d.found >= d.treats ? 'Zostało kopnięć: ' + left : 'Następnym razem kop tam, gdzie gorąco!'
          ], d.found / d.treats, d.found * 10 + (d.found >= d.treats ? left : 0));
        }
      };

      // ----- Bańki: tap to blow a bubble, the pet jumps to pop it; 30 seconds -----
      MG.bubbles = {
        start: function () {
          var hard = save.diff === 1;
          GS = { hard: hard, time: 30, left: 30, bubbles: [], pts: 0, pops: 0, cool: 0, x: LW / 2, face: 1, legs: 0, jump: -1, gy: LH - 50, endT: -1, done: false, goal: hard ? 24 : 18 };
        },
        layout: function () { GS.gy = LH - 50; },
        ps: function () { return fitScale(sel(), LW * 0.26, LH * 0.18); },
        msg: function () { return 'Pęknięte: ' + GS.pops + ' · zostało ' + Math.max(0, Math.ceil(GS.left)) + ' s'; },
        frac: function () { return Math.min(1, GS.pts / GS.goal); },
        jumpH: function () { return Math.min(LH * 0.32, 190); },
        update: function (dt) {
          var b = GS; if (b.done) return;
          if (b.endT < 0) { b.left -= dt; if (b.left <= 0) { b.left = 0; b.endT = 1; ctx.sfx('clear'); } }
          else { b.endT -= dt; if (b.endT <= 0) { this.finish(); return; } }
          b.cool -= dt;
          var p = sel(), G = geo(p.sp, p.stage), s = this.ps(), half = (G.x1 - G.x0) / 2 * s, jh = this.jumpH();
          b.bubbles.forEach(function (q) { q.t += dt; q.y += q.vy * dt; q.x = clamp(q.x + Math.sin(q.t * 2 + q.ph) * 24 * dt, 14, LW - 14); });
          b.bubbles = b.bubbles.filter(function (q) { return q.y > -40 && !q.pop; });
          // pick the most reachable bubble
          var head = { x: b.x + b.face * G.hx * s, top: -G.top * s };
          var reachTop = b.gy - head.top - jh, target = null, bestD = 1e9;
          b.bubbles.forEach(function (q) { if (q.y > reachTop - q.r && q.y < b.gy) { var dd = Math.abs(q.x - b.x) + (b.gy - q.y) * 0.2; if (dd < bestD) { bestD = dd; target = q; } } });
          if (b.jump >= 0) { b.jump += dt / 0.62; if (b.jump >= 1) { b.jump = -1; ctx.sfx('land'); } }
          if (target && b.endT < 0) {
            var dx = target.x - (b.x + b.face * G.hx * s * 0.6), spd = (b.hard ? 210 : 250) * LW / 400 * (b.jump >= 0 ? 0.6 : 1);
            if (Math.abs(dx) > 6) { b.x = clamp(b.x + Math.sign(dx) * Math.min(Math.abs(dx), spd * dt), half, LW - half); b.face = dx > 0 ? 1 : -1; b.legs += dt * 15; }
            var need = b.gy - head.top - target.y;
            if (b.jump < 0 && Math.abs(dx) < 34 && need > 10) { b.jump = 0; ctx.sfx('jump'); }
          }
          var lift = b.jump >= 0 ? Math.sin(Math.PI * b.jump) * jh : 0;
          var hx = b.x + b.face * G.hx * s, hy = b.gy - lift + G.hy * s, hr = G.hr * s * 1.3;
          b.bubbles.forEach(function (q) {
            if (Math.hypot(q.x - hx, q.y - hy) < q.r + hr || (Math.abs(q.x - b.x) < half && q.y > b.gy - lift + G.top * s && q.y < b.gy - lift)) {
              q.pop = true; b.pops++; b.pts += q.gold ? 3 : 1;
              ctx.sfx(q.gold ? 'star' : 'pop'); popText(q.gold ? '+3' : '+1', q.x, q.y - 10, q.gold ? GOLD : '#3f86d8');
              burst('spark', q.x, q.y, q.gold ? 5 : 3, { r: function () { return rnd(3, 6); } });
              updateBarMsg();
            }
          });
          if (Math.random() < dt) updateBarMsg();
        },
        down: function (q) {
          var b = GS; if (b.endT >= 0) return true;
          if (q.y > b.gy - 8 || b.cool > 0 || b.bubbles.length >= (b.hard ? 6 : 7)) return true;
          b.cool = 0.22;
          b.bubbles.push({ x: q.x, y: q.y, r: rnd(16, 24), vy: b.hard ? -rnd(48, 66) : -rnd(24, 38), t: 0, ph: rnd(0, 6), gold: Math.random() < 0.1, pop: false });
          ctx.sfx('bubble');
          return true;
        },
        draw: function () {
          var b = GS, p = sel();
          skyGrad('#b8e2ff', '#f1fbff', b.gy);
          g.fillStyle = 'rgba(255,255,255,.9)';
          [[0.18, 0.16], [0.7, 0.1], [0.5, 0.28]].forEach(function (c) { var x = LW * c[0], y = LH * c[1]; g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.arc(x + 18, y - 6, 20, 0, Math.PI * 2); g.arc(x + 38, y, 15, 0, Math.PI * 2); g.fill(); });
          g.fillStyle = '#86cf62'; g.fillRect(0, b.gy, LW + 2, LH - b.gy + 2);
          g.beginPath(); g.moveTo(0, b.gy); g.lineTo(LW + 2, b.gy); outline(g, 2);
          for (var f = 0; f < 9; f++) { var fx = (f * 97 + 23) % LW; g.beginPath(); g.arc(fx, b.gy + 16 + (f % 3) * 8, 4, 0, Math.PI * 2); g.fillStyle = ['#ff7eb6', '#f5c330', '#fff'][f % 3]; g.fill(); }
          var G = geo(p.sp, p.stage), s = this.ps(), lift = b.jump >= 0 ? Math.sin(Math.PI * b.jump) * this.jumpH() : 0;
          shadow(b.x, b.gy, (G.x1 - G.x0) * s * 0.4 * (1 - lift / 400));
          drawPetAt(p, b.x, b.gy - lift, s, b.face, { legs: b.jump >= 0 ? 0 : b.legs, eye: b.jump >= 0 ? 'happy' : 'open', mouth: b.jump >= 0 ? 'open' : 'smile', wag: 0.6 });
          b.bubbles.forEach(function (q) {
            g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
            g.fillStyle = q.gold ? 'rgba(255,224,102,.45)' : 'rgba(210,235,255,.45)'; g.fill();
            g.lineWidth = 2; g.strokeStyle = q.gold ? '#e3a008' : 'rgba(63,134,216,.75)'; g.stroke();
            g.beginPath(); g.arc(q.x, q.y, q.r * 0.8, -2.6, -1.6); g.strokeStyle = 'rgba(255,126,182,.6)'; g.lineWidth = 2; g.stroke();
            g.beginPath(); g.arc(q.x - q.r * 0.35, q.y - q.r * 0.35, q.r * 0.2, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
          });
          // time bar
          rr(g, 12, 12, LW - 24, 18, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
          var k = clamp(b.left / b.time, 0, 1); if (k > 0) { rr(g, 15, 15, (LW - 30) * k, 12, 6); g.fillStyle = k > 0.3 ? '#5cbc4b' : '#f2b51d'; g.fill(); }
          pill(12, 38, 110, 36, 'Bańki: ' + b.pts, '#3f86d8');
          if (b.pops === 0 && b.left > 26) text('Dotknij nieba, żeby puścić bańkę!', LW / 2, LH * 0.42, 24, PURPLE);
        },
        finish: function () {
          var b = GS; if (!b || b.done) return; b.done = true;
          endMini('bubbles', b.pts >= b.goal ? 'Bańkowy mistrz!' : 'Koniec zabawy', ['Pęknięte bańki: ' + b.pops, 'Punkty: ' + b.pts + ' (złota bańka: +3)'], Math.min(1, b.pts / b.goal), b.pts);
        }
      };

      // ----- Powtórz taniec: Simon says with pet moves -----
      var MOVES = [
        { k: 'hop', n: 'Skok', icon: 'hop', note: 60, col: '#5cbc4b' },
        { k: 'spin', n: 'Obrót', icon: 'spin', note: 64, col: '#3f86d8' },
        { k: 'wave', n: 'Machanie', icon: 'wave', note: 67, col: '#f5c330' },
        { k: 'roll', n: 'Turlanie', icon: 'roll', note: 72, col: '#ff7eb6' }
      ];
      MG.dance = {
        start: function () {
          var hard = save.diff === 1, len = hard ? 3 : 2;
          GS = { hard: hard, start: len, maxLen: hard ? 8 : 6, seq: [], i: 0, phase: 'intro', t: 0, step: -1, move: null, lives: 3, best: 0, done: false, msg: 'Patrz uważnie!', btns: [], sd: hard ? 0.7 : 0.9 };
          for (var i = 0; i < len; i++) GS.seq.push((Math.random() * 4) | 0);
        },
        bar: function () {
          GS.btns = MOVES.map(function (m, i) { var b = actBtn(m.icon, m.n, function () { MG.dance.tap(i); }); return b; });
          this.sync();
        },
        sync: function () { var on = GS.phase === 'input'; GS.btns.forEach(function (b, i) { b.disabled = !on; b.classList.toggle('lit', !!(GS.move && GS.move.i === i && GS.move.t < 0.45)); }); },
        msg: function () { return ''; },
        frac: function () { return clamp((GS.best - GS.start + 1) / (GS.maxLen - GS.start + 1), 0, 1); },
        perform: function (i) { GS.move = { i: i, t: 0 }; ctx.note(MOVES[i].note, 0.4); this.sync(); },
        tap: function (i) {
          var d = GS; if (!d || d.phase !== 'input' || d.done) return;
          this.perform(i);
          if (d.seq[d.i] === i) {
            d.i++;
            if (d.i >= d.seq.length) { d.best = d.seq.length; d.phase = 'ok'; d.t = 0; d.msg = 'Brawo!'; later(function () { ctx.sfx('star'); }, 300); this.sync(); }
          } else {
            d.lives--; d.phase = d.lives > 0 ? 'oops' : 'end'; d.t = 0;
            d.msg = d.lives > 0 ? 'Ups! Pokażę jeszcze raz.' : 'Dobry taniec!';
            later(function () { ctx.sfx('tap'); }, 200); this.sync();
          }
        },
        update: function (dt) {
          var d = GS; if (d.done) return;
          d.t += dt;
          if (d.move) { d.move.t += dt / 0.6; if (d.move.t >= 1) { d.move = null; this.sync(); } else if (d.move.t > 0.45) this.sync(); }
          if (d.phase === 'intro' && d.t > 1.1) { d.phase = 'demo'; d.t = 0; d.step = -1; }
          else if (d.phase === 'demo') {
            var st = Math.floor(d.t / d.sd);
            if (st !== d.step) {
              d.step = st;
              if (st < d.seq.length) this.perform(d.seq[st]);
              else { d.phase = 'input'; d.i = 0; d.t = 0; d.msg = 'Teraz Ty!'; this.sync(); }
            }
          } else if (d.phase === 'ok' && d.t > 1.1) {
            if (d.seq.length >= d.maxLen) { this.finish(); return; }
            d.seq.push((Math.random() * 4) | 0); d.phase = 'demo'; d.t = 0; d.step = -1; d.msg = 'Patrz uważnie!';
          } else if (d.phase === 'oops' && d.t > 1.4) { d.phase = 'demo'; d.t = 0; d.step = -1; d.msg = 'Patrz uważnie!'; }
          else if (d.phase === 'end' && d.t > 1.1) this.finish();
        },
        down: function () { return true; },
        draw: function () {
          var d = GS, p = sel();
          skyGrad('#3d2f78', '#7a5fc4', LH * 0.62);
          // curtains
          g.fillStyle = '#c63c5a';
          [0, 1].forEach(function (s) { g.beginPath(); var x = s ? LW : 0, w = LW * 0.14 * (s ? -1 : 1); g.moveTo(x, 0); g.lineTo(x + w * 1.4, 0); g.quadraticCurveTo(x + w, LH * 0.35, x + w * 1.1, LH * 0.62); g.lineTo(x, LH * 0.62); g.closePath(); g.fill(); outline(g, 2.5); });
          var fy = LH * 0.62;
          g.fillStyle = '#c98f5a'; g.fillRect(0, fy, LW + 2, LH - fy + 2);
          g.beginPath(); g.moveTo(0, fy); g.lineTo(LW + 2, fy); outline(g, 2.5);
          var py = fy + (LH - fy) * 0.55;
          g.save(); g.globalAlpha = 0.22; g.beginPath(); g.moveTo(LW / 2 - 30, 0); g.lineTo(LW / 2 + 30, 0); g.lineTo(LW / 2 + 120, py + 10); g.lineTo(LW / 2 - 120, py + 10); g.closePath(); g.fillStyle = '#fff4c4'; g.fill(); g.restore();
          g.beginPath(); g.ellipse(LW / 2, py + 2, 120, 22, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,244,196,.35)'; g.fill();
          // the pet does the move
          var G = geo(p.sp, p.stage), s = fitScale(p, LW * 0.42, LH * 0.3), m = d.move, k = m ? m.t : 0, mv = m ? MOVES[m.i].k : null;
          var lift = 0, sx = 1, rot = 0, st = { eye: 'open', mouth: 'smile', wag: 0.4 };
          if (mv === 'hop') { lift = Math.sin(Math.PI * k) * 60; st.eye = 'happy'; }
          if (mv === 'spin') { sx = Math.cos(k * Math.PI * 2); st.eye = 'happy'; }
          if (mv === 'wave') { st.wave = k * Math.PI * 5; st.mouth = 'open'; }
          if (mv === 'roll') { rot = (reduce ? 0.4 * Math.sin(k * Math.PI) : k * Math.PI * 2); lift = Math.sin(Math.PI * k) * 20; st.eye = 'happy'; }
          if (d.phase === 'ok') { st.eye = 'happy'; st.mouth = 'open'; st.wag = 1; }
          shadow(LW / 2, py, (G.x1 - G.x0) * s * 0.4);
          var cy = (G.cy || -20) * s;
          g.save(); g.translate(LW / 2 - (G.x0 + G.x1) / 2 * s * sx, py - lift); g.translate(0, cy); g.rotate(rot); g.translate(0, -cy);
          g.scale(s * (Math.abs(sx) < 0.08 ? 0.08 * Math.sign(sx || 1) : sx), s);
          var o = { t: T, stage: p.stage, wear: wearOf(p), seed: R(p).seed }; for (var kk in st) o[kk] = st[kk];
          drawCritter(g, p.sp, o); g.restore();
          if (m && m.t < 0.6) { var mc = MOVES[m.i]; text(mc.n + '!', LW / 2, py - (-G.top) * s - lift - 30, 30, mc.col); }
          // progress dots + hearts
          var n = d.seq.length, dw = Math.min(34, (LW - 40) / n), x0 = LW / 2 - dw * (n - 1) / 2;
          for (var i = 0; i < n; i++) {
            var done = d.phase === 'input' ? i < d.i : d.phase === 'ok';
            g.beginPath(); g.arc(x0 + i * dw, 70, 10, 0, Math.PI * 2); g.fillStyle = done ? '#ffe066' : 'rgba(255,255,255,.35)'; g.fill(); outline(g, 2);
          }
          for (var h = 0; h < 3; h++) heart(g, LW - 26 - h * 26, 30, 9, h < d.lives ? '#ff7eb6' : 'rgba(255,255,255,.35)');
          pill(10, 12, 116, 36, 'Runda ' + (n - d.start + 1));
          g.font = '30px ' + FONT; var mw = Math.min(LW - 20, g.measureText(d.msg).width + 34);
          rr(g, LW / 2 - mw / 2, 98, mw, 46, 20); g.fillStyle = '#fff'; g.fill(); outline(g, 2.5);
          text(d.msg, LW / 2, 122, 30, d.phase === 'input' ? '#2a8a56' : PURPLE);
        },
        finish: function () {
          var d = GS; if (!d || d.done) return; d.done = true;
          endMini('dance', d.best >= d.maxLen ? 'Mistrz tańca!' : 'Pięknie zatańczone!', ['Najdłuższy taniec: ' + d.best + ' ' + pl(d.best, 'ruch', 'ruchy', 'ruchów'), 'Szanse: ' + d.lives + ' z 3'],
            clamp((d.best - d.start + 1) / (d.maxLen - d.start + 1), 0, 1), d.best);
        }
      };

      // ----- Kołowrotek: tap in rhythm to run fast; 20 seconds, three flags -----
      MG.wheel = {
        start: function () {
          var hard = save.diff === 1;
          GS = { hard: hard, beat: hard ? 0.42 : 0.55, tol: hard ? 0.1 : 0.13, time: 20, clock: 0, first: 1.2, v: 0, m: 0, rot: 0, legs: 0, lastTap: -9, lastBeat: -1, goals: hard ? [30, 55, 75] : [25, 45, 60], flags: 0, hits: 0, fb: null, endT: -1, done: false };
        },
        msg: function () { return 'Stukaj w rytm! ' + Math.round(GS.m) + ' m'; },
        frac: function () { return Math.min(1, GS.m / GS.goals[2]); },
        update: function (dt) {
          var w = GS; if (w.done) return;
          if (w.endT >= 0) { w.endT -= dt; w.v *= Math.exp(-dt * 3); if (w.endT <= 0) { this.finish(); return; } }
          else {
            w.clock += dt;
            var bi = Math.floor((w.clock - w.first) / w.beat);
            if (w.clock >= w.first && bi !== w.lastBeat) { w.lastBeat = bi; ctx.sfx('tick'); }
            if (w.clock >= w.time + w.first) { w.endT = 1.2; ctx.sfx('clear'); }
          }
          w.v *= Math.exp(-dt * 1.2); w.m += w.v * dt; w.rot += w.v * dt * 0.8; w.legs += (2 + w.v * 3.5) * dt * 3;
          while (w.flags < 3 && w.m >= w.goals[w.flags]) { w.flags++; ctx.sfx('star'); popText('Flaga ' + w.flags + '!', LW / 2, LH * 0.25, GOLD); }
          if (w.fb) { w.fb.t -= dt; if (w.fb.t <= 0) w.fb = null; }
          if (Math.random() < dt * 3) updateBarMsg();
        },
        down: function () {
          var w = GS; if (w.endT >= 0 || w.clock < w.first - w.tol) return true;
          if (w.clock - w.lastTap < 0.16) return true;
          w.lastTap = w.clock;
          var e = ((w.clock - w.first) % w.beat + w.beat) % w.beat, err = Math.min(e, w.beat - e);
          if (err <= w.tol) { w.v = Math.min(7, w.v + 2.2); w.hits++; w.fb = { s: 'Rytm!', c: '#2a8a56', t: 0.5 }; ctx.sfx('jump'); }
          else { w.v = Math.min(7, w.v + 0.45); w.fb = { s: 'stuk', c: MUTED, t: 0.4 }; ctx.sfx('tap'); }
          return true;
        },
        draw: function () {
          var w = GS, p = sel();
          g.fillStyle = '#fbe6c8'; g.fillRect(0, 0, LW + 2, LH + 2);
          g.fillStyle = '#f6d9b3'; for (var x = 8; x < LW; x += 40) g.fillRect(x, 0, 18, LH * 0.7);
          g.fillStyle = '#e0b07a'; g.fillRect(0, LH * 0.7, LW + 2, LH * 0.3 + 2);
          g.beginPath(); g.moveTo(0, LH * 0.7); g.lineTo(LW + 2, LH * 0.7); outline(g, 2);
          // track with flags
          var tx0 = 24, tx1 = LW - 24, ty = 66, k = clamp(w.m / w.goals[2], 0, 1);
          rr(g, tx0, ty - 9, tx1 - tx0, 18, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
          if (k > 0) { rr(g, tx0 + 3, ty - 6, Math.max(12, (tx1 - tx0 - 6) * k), 12, 6); g.fillStyle = '#9b74dc'; g.fill(); }
          w.goals.forEach(function (gm, i) {
            var fx = tx0 + (tx1 - tx0) * gm / w.goals[2] - (i === 2 ? 6 : 0);
            g.beginPath(); g.moveTo(fx, ty + 9); g.lineTo(fx, ty - 30); outline(g, 2.5);
            g.beginPath(); g.moveTo(fx, ty - 30); g.lineTo(fx + 18, ty - 24); g.lineTo(fx, ty - 18); g.closePath(); g.fillStyle = i < w.flags ? GOLD : '#fff'; g.fill(); outline(g, 2);
          });
          pill(12, 92, 130, 38, Math.round(w.m) + ' m', PURPLE);
          var left = Math.max(0, w.time + w.first - Math.max(w.clock, w.first));
          pill(LW - 102, 92, 90, 38, Math.ceil(left) + ' s');
          // wheel
          var R0 = Math.min(LW * 0.34, LH * 0.25), cx = LW / 2, cy = LH * 0.7 - R0 - 6;
          g.beginPath(); g.moveTo(cx - R0 * 0.6, cy + R0 * 1.0 + 6); g.lineTo(cx, cy); g.lineTo(cx + R0 * 0.6, cy + R0 * 1.0 + 6); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#9aa6b8'; g.stroke();
          g.beginPath(); g.arc(cx, cy, R0, 0, Math.PI * 2); g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#7fc4f0'; g.stroke();
          g.save(); g.translate(cx, cy); g.rotate(-w.rot);
          g.beginPath(); for (var i = 0; i < 16; i++) { var a = i / 16 * Math.PI * 2; g.moveTo(Math.cos(a) * R0 * 0.93, Math.sin(a) * R0 * 0.93); g.lineTo(Math.cos(a) * R0 * 1.0, Math.sin(a) * R0 * 1.0); }
          g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
          g.beginPath(); for (var j = 0; j < 6; j++) { var b = j / 6 * Math.PI * 2; g.moveTo(0, 0); g.lineTo(Math.cos(b) * R0 * 0.9, Math.sin(b) * R0 * 0.9); }
          g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = 2; g.stroke();
          g.restore();
          g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.fillStyle = '#9aa6b8'; g.fill(); outline(g, 2);
          var G = geo(p.sp, p.stage), s = fitScale(p, R0 * 1.15, R0 * 0.85), bob = Math.abs(Math.sin(w.legs)) * Math.min(4, w.v);
          drawPetAt(p, cx - (G.x0 + G.x1) / 2 * s, cy + R0 * 0.88 - bob, s, 1, { legs: w.legs, eye: w.v > 3 ? 'happy' : 'open', mouth: w.v > 3 ? 'open' : 'smile', wag: Math.min(1, w.v / 4) });
          // the beat: a ring that shrinks onto the target exactly on the beat
          var bx = LW / 2, by = LH * 0.7 + (LH * 0.3) * 0.5, rT = 26;
          var ph = w.clock < w.first ? (w.first - w.clock) / w.beat : 1 - (((w.clock - w.first) % w.beat) / w.beat);
          if (ph > 1) ph = 1;
          g.beginPath(); g.arc(bx, by, rT, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); outline(g, 3);
          heart(g, bx, by + 2, 10, '#ff7eb6');
          if (w.endT < 0) { g.beginPath(); g.arc(bx, by, rT + ph * 46, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = ph < 0.25 ? '#5cbc4b' : 'rgba(122,79,196,.7)'; g.stroke(); }
          if (w.fb) text(w.fb.s, bx + 70, by, 24, w.fb.c);
          if (w.clock < w.first + 2 && w.endT < 0) text('Stukaj, gdy kółko dotknie serduszka!', LW / 2, by - 50, 21, PURPLE);
        },
        finish: function () {
          var w = GS; if (!w || w.done) return; w.done = true;
          endMini('wheel', w.flags >= 3 ? 'Wielki biegacz!' : 'Koniec biegu', ['Przebiegnięte: ' + Math.round(w.m) + ' m · flagi: ' + w.flags + ' z 3', 'Stuknięcia w rytm: ' + w.hits], Math.min(1, w.m / w.goals[2]), Math.round(w.m));
        }
      };

      // ----- Pociąg zwierzaków (all the awake pets together): the leader walks to the finger, the others follow its
      // path in a line; notes and flowers give 1, a pet's favourite treat 3 (and that pet cheers). Every POCIAG_LEAD s
      // the leader goes to the back, so everyone leads for a while. No losing.
      MG.pociag = {
        start: function () {
          var hard = save.diff === 1, ids = grpIds.filter(function (id) { var q = byId(id); return q && q.home; });
          GS = { ids: ids, order: ids.slice(), hard: hard, time: POCIAG_TIME, left: POCIAG_TIME, items: [], pts: 0, got: 0, favs: 0, spawnT: 0.5, leadT: POCIAG_LEAD,
            trail: [], st: {}, bub: null, endT: -1, done: false, goal: hard ? 26 : 18, tx: 0, ty: 0 };
          this.layout();
          var c = GS, x0 = LW * 0.62, y0 = (c.y0 + c.y1) / 2, gap = this.gap();
          for (var d = 0; d <= gap * ids.length + 40; d += 3) c.trail.push({ x: x0 - d, y: y0 });
          c.tx = x0; c.ty = y0;
          ids.forEach(function (id, i) { c.st[id] = { x: x0 - i * gap, y: y0, face: 1, legs: 0, hop: 0 }; });
        },
        // the pets keep their sizes against each other (as in the house), the biggest at most about a quarter of the screen
        layout: function () {
          var c = GS; if (!c) return;
          c.y0 = Math.max(LH * 0.28, 110); c.y1 = LH - 26;
          var mw = 1, mh = 1;
          c.ids.forEach(function (id) { var p = byId(id), G = geo(p.sp, p.stage), k = sizeK(p.sp); mw = Math.max(mw, (G.x1 - G.x0) * k); mh = Math.max(mh, -G.top * k); });
          var f = Math.min(HS * 0.62, LW * 0.24 / mw, LH * 0.15 / mh);
          c.sc = {}; c.ids.forEach(function (id) { c.sc[id] = f * sizeK(byId(id).sp); });
        },
        ps: function (p) { return GS.sc[p.id]; },
        gap: function () { var w = 0, c = GS; c.ids.forEach(function (id) { var p = byId(id), G = geo(p.sp, p.stage); w = Math.max(w, (G.x1 - G.x0) * MG.pociag.ps(p)); }); return w * 0.8; },
        msg: function () { return 'Zebrane: ' + GS.pts + ' · zostało ' + Math.max(0, Math.ceil(GS.left)) + ' s'; },
        frac: function () { return Math.min(1, GS.pts / GS.goal); },
        // the spot `dist` units back along the leader's path
        along: function (dist) {
          var tr = GS.trail, acc = 0;
          for (var i = 1; i < tr.length; i++) {
            var sl = Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y);
            if (acc + sl >= dist) { var k = (dist - acc) / Math.max(0.001, sl); return { x: tr[i - 1].x + (tr[i].x - tr[i - 1].x) * k, y: tr[i - 1].y + (tr[i].y - tr[i - 1].y) * k }; }
            acc += sl;
          }
          return tr[tr.length - 1];
        },
        update: function (dt) {
          var c = GS, self = this; if (c.done) return;
          if (c.endT < 0) { c.left -= dt; if (c.left <= 0) { c.left = 0; c.endT = 1; ctx.sfx('clear'); } }
          else { c.endT -= dt; if (c.endT <= 0) { this.finish(); return; } }
          // the leader walks to the finger and leaves its path behind
          var head = c.trail[0], dx = c.tx - head.x, dy = c.ty - head.y, d = Math.hypot(dx, dy), v = Math.min(260, LW * 0.5) * (c.hard ? 1.1 : 1);
          if (d > 3 && c.endT < 0) {
            var st = Math.min(d, v * dt), nx = head.x + dx / d * st, ny = head.y + dy / d * st;
            if (Math.hypot(nx - c.trail[1].x, ny - c.trail[1].y) >= 3) c.trail.unshift({ x: nx, y: ny }); else { head.x = nx; head.y = ny; }
            if (c.trail.length > 500) c.trail.length = 500;
          }
          // everyone eases to its place in the line
          var gap = this.gap();
          c.order.forEach(function (id, i) {
            var s = c.st[id], to = self.along(i * gap), ox = s.x, oy = s.y, k = Math.min(1, dt * 10);
            s.x += (to.x - s.x) * k; s.y += (to.y - s.y) * k;
            var mv = Math.hypot(s.x - ox, s.y - oy);
            if (mv > 0.2) { s.legs += dt * 12; if (Math.abs(s.x - ox) > 0.15) s.face = s.x > ox ? 1 : -1; }
            if (s.hop > 0) s.hop = Math.max(0, s.hop - dt);
          });
          // a new leader now and then
          c.leadT -= dt;
          if (c.leadT <= 0 && c.order.length > 1 && c.endT < 0) {
            c.leadT = POCIAG_LEAD; c.order.push(c.order.shift());
            var L = byId(c.order[0]); c.st[L.id].hop = 0.5; c.bub = { id: L.id, text: pick(['Teraz ja prowadzę!', 'Za mną!', 'Ciuch, ciuch!']), t: 1.6 }; ctx.sfx('swap');
          }
          if (c.bub) { c.bub.t -= dt; if (c.bub.t <= 0) c.bub = null; }
          // notes, flowers and treats
          c.spawnT -= dt;
          if (c.spawnT <= 0 && c.endT < 0 && c.items.length < 5) {
            c.spawnT = (c.hard ? 0.9 : 1.2) * rnd(0.8, 1.2);
            var it = null;
            for (var tries = 0; tries < 12 && !it; tries++) {
              var x = rnd(30, LW - 30), y = rnd(c.y0 + 20, c.y1 - 16);
              if (Math.hypot(x - c.trail[0].x, y - c.trail[0].y) > 90) it = { x: x, y: y };
            }
            if (it) {
              var r = Math.random();
              it.t = 0; it.life = c.hard ? 4.5 : 7; it.vx = c.hard ? rnd(-18, 18) : 0; it.vy = c.hard ? rnd(-10, 10) : 0;
              if (r < 0.18) { var o = byId(pick(c.ids)); it.kind = 'fav'; it.id = o.id; it.k = pick(SP[o.sp].fav); }
              else it.kind = r < 0.6 ? 'note' : 'flower';
              c.items.push(it);
            }
          }
          for (var i = c.items.length - 1; i >= 0; i--) {
            var q = c.items[i];
            q.t += dt; q.x = clamp(q.x + q.vx * dt, 20, LW - 20); q.y = clamp(q.y + q.vy * dt, c.y0 + 10, c.y1 - 10);
            if (q.t > q.life) { c.items.splice(i, 1); continue; }
            var hitBy = null;
            c.order.forEach(function (id) {
              var p = byId(id), s = c.st[id], G = geo(p.sp, p.stage), sc = self.ps(p);
              if (!hitBy && Math.hypot(s.x - q.x, s.y + G.top * sc * 0.4 - q.y) < (G.x1 - G.x0) * sc * 0.45 + 12) hitBy = p;
            });
            if (!hitBy) continue;
            c.items.splice(i, 1); c.got++;
            if (q.kind === 'fav') {
              var own = byId(q.id); c.pts += 3; c.favs++;
              ctx.sfx('star'); popText('+3', q.x, q.y - 14, GOLD);
              if (own && c.st[own.id]) { c.st[own.id].hop = 0.6; c.bub = { id: own.id, text: pick(['Moje ulubione!', 'Mniam! To dla mnie!', 'Hura!']), t: 1.5 }; burst('heart', c.st[own.id].x, c.st[own.id].y - 50, 4); }
            } else { c.pts += 1; ctx.sfx('pop'); popText('+1', q.x, q.y - 14, q.kind === 'note' ? PURPLE : '#e8559a'); }
            updateBarMsg();
          }
          if (Math.random() < dt) updateBarMsg();
        },
        draw: function () {
          var c = GS, self = this;
          skyGrad('#a9dcff', '#eef9ff', c.y0 - 30);
          g.beginPath(); g.arc(LW - 46, 54, 24, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
          g.fillStyle = 'rgba(255,255,255,.9)';
          [[0.15, 0.1], [0.55, 0.16]].forEach(function (k) { var x = LW * k[0], y = c.y0 * k[1] + 30; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.arc(x + 16, y - 6, 18, 0, Math.PI * 2); g.arc(x + 34, y, 13, 0, Math.PI * 2); g.fill(); });
          g.beginPath(); g.moveTo(0, c.y0 - 30); g.quadraticCurveTo(LW * 0.3, c.y0 - 60, LW * 0.6, c.y0 - 34); g.quadraticCurveTo(LW * 0.85, c.y0 - 14, LW + 2, c.y0 - 40); g.lineTo(LW + 2, LH + 2); g.lineTo(0, LH + 2); g.closePath();
          g.fillStyle = '#b9e4a3'; g.fill();
          g.fillStyle = '#8fd16c'; g.fillRect(0, c.y0 - 10, LW + 2, LH - c.y0 + 12);
          g.beginPath(); g.moveTo(0, c.y0 - 10); g.lineTo(LW + 2, c.y0 - 10); outline(g, 2);
          for (var f = 0; f < 12; f++) { var fx = (f * 83 + 31) % LW, fy = c.y0 + ((f * 57) % Math.max(1, c.y1 - c.y0)); g.beginPath(); g.arc(fx, fy, 2.5, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill(); }
          // the path the train walked (dots)
          g.fillStyle = 'rgba(120,80,40,.18)';
          for (var t = 0; t < c.trail.length; t += 6) { g.beginPath(); g.arc(c.trail[t].x, c.trail[t].y + 2, 3, 0, Math.PI * 2); g.fill(); }
          c.items.forEach(function (q) {
            var a = q.life - q.t < 1 ? Math.max(0, q.life - q.t) : 1, bob = reduce ? 0 : Math.sin(q.t * 4) * 3;
            g.save(); g.globalAlpha = a; g.translate(q.x, q.y + bob);
            if (q.kind === 'note') { g.font = '30px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText('♪', 0, 0); g.fillStyle = PURPLE; g.fillText('♪', 0, 0); }
            else if (q.kind === 'flower') {
              for (var k = 0; k < 5; k++) { var an = k / 5 * Math.PI * 2; g.beginPath(); g.arc(Math.cos(an) * 7, Math.sin(an) * 7, 5.5, 0, Math.PI * 2); g.fillStyle = '#ff9ec7'; g.fill(); outline(g, 1.4); }
              g.beginPath(); g.arc(0, 0, 4.5, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill(); outline(g, 1.4);
            } else {
              g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.fillStyle = 'rgba(255,240,200,.85)'; g.fill(); g.lineWidth = 2; g.strokeStyle = GOLD; g.stroke();
              if (THING[q.k]) THING[q.k](g, 11);
              heart(g, 13, -13, 5, '#ff7eb6');
            }
            g.restore();
          });
          // the pets, back to front; a little arrow over the leader
          c.order.slice().sort(function (a, b) { return c.st[a].y - c.st[b].y; }).forEach(function (id) {
            var p = byId(id), s = c.st[id], sc = self.ps(p), G = geo(p.sp, p.stage), lift = s.hop > 0 ? Math.sin(s.hop / 0.6 * Math.PI) * 14 : 0;
            shadow(s.x, s.y, (G.x1 - G.x0) * sc * 0.4);
            drawPetAt(p, s.x, s.y - lift, sc, s.face, { legs: s.legs, eye: s.hop > 0 ? 'happy' : 'open', mouth: s.hop > 0 ? 'open' : 'smile', wag: 0.6 });
            if (id === c.order[0] && c.order.length > 1) {
              var ay = s.y - lift + G.top * sc - 10;
              g.beginPath(); g.moveTo(s.x - 7, ay - 9); g.lineTo(s.x + 7, ay - 9); g.lineTo(s.x, ay); g.closePath(); g.fillStyle = GOLD; g.fill(); outline(g, 2);
            }
          });
          if (c.bub) {
            var bp = byId(c.bub.id), bs = c.st[c.bub.id];
            if (bp && bs) {
              var bG = geo(bp.sp, bp.stage), bsc = self.ps(bp);
              g.font = '20px ' + FONT; var bw = g.measureText(c.bub.text).width + 24;
              pill(clamp(bs.x - bw / 2, 6, LW - bw - 6), Math.max(80, bs.y + bG.top * bsc - 52), bw, 32, c.bub.text, PURPLE);
            }
          }
          // time bar and score
          rr(g, 12, 12, LW - 24, 18, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
          var tk = clamp(c.left / c.time, 0, 1); if (tk > 0) { rr(g, 15, 15, (LW - 30) * tk, 12, 6); g.fillStyle = tk > 0.3 ? '#5cbc4b' : '#f2b51d'; g.fill(); }
          pill(12, 38, 130, 36, '♪ ' + c.pts, PURPLE);
          if (c.got === 0 && c.left > c.time - 5) text('Prowadź pociąg palcem!', LW / 2, c.y0 - 50, 24, PURPLE);
        },
        down: function (q) { var c = GS; c.tx = clamp(q.x, 20, LW - 20); c.ty = clamp(q.y, c.y0 + 6, c.y1); drag = { kind: 'move' }; return true; },
        move: function (q) { var c = GS; c.tx = clamp(q.x, 20, LW - 20); c.ty = clamp(q.y, c.y0 + 6, c.y1); },
        key: function (e) {
          var c = GS, m = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
          if (!m) return;
          c.tx = clamp(c.trail[0].x + m[0], 20, LW - 20); c.ty = clamp(c.trail[0].y + m[1], c.y0 + 6, c.y1); e.preventDefault();
        },
        finish: function () {
          var c = GS; if (!c || c.done) return; c.done = true; c.items = [];
          endGroupMini('pociag', c.pts >= c.goal ? 'Super pociąg!' : 'Koniec zabawy', ['Zebrane: ' + c.got + (c.favs ? ' (ulubione smakołyki: ' + c.favs + ')' : ''), 'Punkty: ' + c.pts], Math.min(1, c.pts / c.goal), c.pts);
        }
      };

      // ----- Chowany w domku (all the awake pets together): the pets hide behind real things in the four rooms, where
      // the child put them (a cardboard box or a laundry basket only for the game where a room has too few), and only a
      // tail or a bottom sticks out. The child walks through the rooms with the arrows and taps; each found pet jumps out
      // with its own words. When everyone is found they hide again. CHOWANY_TIME s of seeking, no losing.
      // HIDE_K: things big and solid enough to hide behind; HIDE_PROP: the game's own hiding places (house units).
      var HIDE_K = { kanapa: 1, wanna: 1, umywalka: 1, lozko: 1, pietrowe: 1, komoda: 1, pufa: 1, regal: 1, skrzynia: 1, fotel: 1, szafa: 1, namiot: 1, domek: 1, konik: 1, budka: 1, roslina: 1, drapak: 1, pianinko: 1, legowisko: 1 };
      var HIDE_PROP = { karton: { w: 74, h: 58, n: 'karton' }, kosz: { w: 66, h: 62, n: 'kosz z praniem' } };
      MG.chowany = {
        ownParts: true,
        start: function () {
          var ids = grpIds.filter(function (id) { var q = byId(id); return q && q.home && !q.asleep; });
          GS = { ids: ids, hard: save.diff === 1, time: CHOWANY_TIME, left: CHOWANY_TIME, ph: 'count', phT: 2.6, round: 0, found: 0, endT: -1, done: false,
            spots: [], st: {}, bub: null, hintT: 0, edge: null, shake: {}, last: {}, goal: ids.length * (save.diff === 1 ? 3 : 2) };
          var c = GS;
          ids.forEach(function (id) { c.st[id] = { spot: null, side: 1, found: true, hop: 0, gig: 0, fx: 0, fy: 0, face: 1 }; });
          this.findSpots();
          this.hideAll();
        },
        layout: function () {},
        // the hiding places: real things (by id, so they follow a resize) plus props in rooms that have too few
        findSpots: function () {
          var c = GS, per = [0, 0, 0, 0];
          decoItems().forEach(function (it) {
            if (!HIDE_K[it.k] || DI(it.k).L !== 2 || toyHeld[it.id]) return;
            var ip = ipos(it); if (ip.d.h < 30 * IS || ip.d.w < 40 * IS) return;
            c.spots.push({ id: 'i' + it.id, it: it.id }); per[roomOf(ip.x)]++;
          });
          var need = c.ids.length + 2, keys = ['kosz', 'karton'], ki = 0;
          for (var r = 0; r < WORLD; r++) if (!per[r]) { c.spots.push(this.prop(r, keys[ki++ % 2])); per[r]++; }
          while (c.spots.length < need) {
            var lo = 0; for (var j = 1; j < WORLD; j++) if (per[j] < per[lo]) lo = j;
            c.spots.push(this.prop(lo, keys[ki++ % 2])); per[lo]++;
          }
        },
        // a prop where the room is emptiest (fractions of the room, so it follows a resize)
        prop: function (r, k) {
          var best = 0.5, bd = -1e9, c = GS;
          for (var i = 0; i < 7; i++) {
            var fx = 0.18 + 0.64 * i / 6, x = VW * (r + fx), md = 1e9;
            decoItems().forEach(function (it) { if (DI(it.k).L !== 2) return; var ip = ipos(it); if (roomOf(ip.x) === r) md = Math.min(md, Math.abs(ip.x - x) - ip.d.w / 2); });
            c.spots.forEach(function (sp) { if (sp.prop && sp.room === r) md = Math.min(md, Math.abs(sp.fx - fx) * VW - 60 * IS); });
            if (md > bd) { bd = md; best = fx; }
          }
          return { id: 'p' + c.spots.length, prop: k, room: r, fx: best, fk: 0.4 + 0.2 * Math.random() };
        },
        // where a spot is now: { x, y (its base), w, h, room }
        pos: function (sp) {
          if (sp.prop) { var P = HIDE_PROP[sp.prop]; return { x: VW * (sp.room + sp.fx), y: floorY(sp.fk), w: P.w * IS, h: P.h * IS, room: sp.room }; }
          var it = itemById(sp.it); if (!it || !DC.by[it.k]) return null;
          var ip = ipos(it); return { x: ip.x, y: ip.y, w: ip.d.w, h: ip.d.h, room: roomOf(ip.x) };
        },
        spot: function (id) { var l = GS.spots; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; },
        // a hidden pet: behind the thing, facing into it, its back end (tail) sticking out on one side
        hidePose: function (p, s0) {
          var c = GS, sp = this.spot(s0.spot), o = sp && this.pos(sp); if (!o) return null;
          var G = geo(p.sp, p.stage), pw = G.x1 - G.x0, ph = -G.top, vis = c.hard ? 0.3 : 0.42, side = s0.side;
          var s = Math.min(petScale0(p, o.y), o.h * 0.85 / ph, o.w * 0.9 / (pw * (1 - vis)));
          var x = o.x + side * (o.w / 2 + vis * pw * s + G.x0 * s);
          return { x: x, y: o.y - 3 * IS, s: s, face: -side, o: o, rx: o.x + side * (o.w / 2 + vis * pw * s * 0.5), ry: o.y - ph * s * 0.35, rw: vis * pw * s };
        },
        hideAll: function () {
          var c = GS, self = this, used = {}, rooms = {};
          c.round++; c.ph = 'count'; c.phT = c.round === 1 ? 2.6 : 2.2; c.hintT = 0; c.edge = null; c.bub = null;
          ctx.sfx('whoosh');
          var cand = c.spots.filter(function (sp) { return self.pos(sp); }).map(function (sp) { return { sp: sp, k: (c.last[sp.id] ? 1 : 0) + Math.random() }; })
            .sort(function (a, b) { return a.k - b.k; }).map(function (o) { return o.sp; });
          c.last = {};
          c.ids.forEach(function (id, i) {
            var p = byId(id), st = c.st[id], pick0 = null;
            // easy: the first one hides in the room on the screen, so a find comes quickly
            if (i === 0 && !c.hard) pick0 = cand.filter(function (sp) { return !used[sp.id] && self.pos(sp).room === room; })[0];
            if (!pick0) pick0 = cand.filter(function (sp) { return !used[sp.id] && !rooms[self.pos(sp).room]; })[0] || cand.filter(function (sp) { return !used[sp.id]; })[0];
            if (!pick0) { st.found = true; return; }
            used[pick0.id] = 1; c.last[pick0.id] = 1; rooms[self.pos(pick0).room] = 1;
            st.spot = pick0.id; st.found = false; st.hop = 0; st.gig = 0; st.out = false;
            // the side where the tail stays inside the room (random when both do)
            var o = self.pos(pick0), a = VW * o.room, sides = [-1, 1].filter(function (sd) { st.side = sd; var hp = self.hidePose(p, st); return hp && hp.rx - hp.rw > a + 6 && hp.rx + hp.rw < a + VW - 6; });
            st.side = sides.length ? pick(sides) : (o.x < a + VW / 2 ? 1 : -1);
          });
        },
        // the hidden pets in room r
        hiddenIn: function (r) { var c = GS, self = this; return c.ids.filter(function (id) { var st = c.st[id], hp = !st.found && self.hidePose(byId(id), st); return hp && hp.o.room === r; }); },
        msg: function () { var c = GS; return c.ph === 'count' ? 'Chowamy się... Nie podglądaj!' : 'Znalezione: ' + c.found + ' · zostało ' + Math.max(0, Math.ceil(c.left)) + ' s'; },
        frac: function () { return Math.min(1, GS.found / GS.goal); },
        update: function (dt) {
          var c = GS, self = this; if (c.done) return;
          c.ids.forEach(function (id) { var st = c.st[id]; if (st.hop > 0) st.hop = Math.max(0, st.hop - dt); if (st.gig > 0) st.gig = Math.max(0, st.gig - dt); });
          for (var k in c.shake) { c.shake[k] -= dt; if (c.shake[k] <= 0) delete c.shake[k]; }
          if (c.bub) { c.bub.t -= dt; if (c.bub.t <= 0) c.bub = null; }
          if (c.edge) { c.edge.t -= dt; if (c.edge.t <= 0) c.edge = null; }
          if (c.endT >= 0) { c.endT -= dt; if (c.endT <= 0) this.finish(); return; }
          if (c.ph === 'count') {
            var was = Math.ceil(c.phT - 0.5); c.phT -= dt;
            if (Math.ceil(c.phT - 0.5) !== was && c.phT > 0.5) ctx.sfx('tick');
            if (c.phT <= 0) { c.ph = 'seek'; ctx.sfx('pop'); updateBarMsg(); }
            return;
          }
          if (c.ph === 'cheer') {
            c.phT -= dt;
            if (c.phT <= 0) { if (c.left > 5) this.hideAll(); else { c.left = 0; c.endT = 0.3; } updateBarMsg(); }
            return;
          }
          c.left -= dt;
          if (c.left <= 0) { c.left = 0; c.endT = 1.6; ctx.sfx('clear'); this.callOut(); updateBarMsg(); return; }
          // hints: a giggle from a pet in this room, else a "hi hi" from the side where someone hides
          c.hintT += dt;
          if (c.hintT > CHOWANY_HINT[c.hard ? 1 : 0] && camT == null) {
            c.hintT = 0;
            var here = this.hiddenIn(room);
            if (here.length) {
              var id = pick(here), st = c.st[id], hp = this.hidePose(byId(id), st);
              st.gig = 1.1; ctx.sfx('bubble'); popText(pick(['hi hi!', 'chi chi!', 'szur, szur']), hp.rx, hp.ry - 30 * IS, PURPLE, 1.3);
            } else {
              var best = null;
              c.ids.forEach(function (id2) { var st2 = c.st[id2], hp2 = !st2.found && self.hidePose(byId(id2), st2); if (hp2 && (best == null || Math.abs(hp2.o.room - room) < Math.abs(best - room))) best = hp2.o.room; });
              if (best != null) { c.edge = { side: best < room ? -1 : 1, t: 2.4 }; ctx.sfx('bubble'); }
            }
          }
          if (Math.random() < dt) updateBarMsg();
        },
        // time is up: the ones still hidden come out by themselves
        callOut: function () {
          var c = GS, self = this, any = null;
          c.ids.forEach(function (id) { var st = c.st[id], p = byId(id); if (st.found) return; var hp = self.hidePose(p, st); st.found = true; st.out = true; if (hp) self.placeFound(p, st, hp); st.hop = 0.6; if (hp && hp.o.room === room) any = id; });
          if (any) c.bub = { id: any, text: pick(['Tu byłem!', 'A kuku! Tu!']), t: 1.4 };
        },
        placeFound: function (p, st, hp) {
          var o = hp.o, a = VW * o.room, G = geo(p.sp, p.stage), s0 = petScale0(p, o.y), w = (G.x1 - G.x0) * s0;
          st.fy = clamp(o.y + 6 * IS, floorY(0), floorY(1));
          st.fx = clamp(o.x + st.side * (o.w / 2 + w * 0.3), a + w * 0.6, a + VW - w * 0.6);
          st.face = st.fx < a + VW / 2 ? 1 : -1;
        },
        foundOne: function (id) {
          var c = GS, p = byId(id), st = c.st[id], hp = this.hidePose(p, st); if (!hp) return;
          st.found = true; st.hop = 0.6; c.found++; c.hintT = 0;
          this.placeFound(p, st, hp);
          ctx.sfx('jump'); ctx.sfx('star');
          burst('spark', st.fx, st.fy - 40 * HS * crowd(), 5); burst('heart', st.fx, st.fy - 50 * HS * crowd(), 3);
          c.bub = { id: id, text: pick(['A kuku!', 'Znalezione!', vb(p.name, 'Ale się schowałem!', 'Ale się schowałam!'), 'Hi hi! Tu jestem!', 'Brawo! Szukaj dalej!']), t: 1.6 };
          updateBarMsg();
          if (c.ids.every(function (x) { return c.st[x].found; })) {
            c.ph = 'cheer'; c.phT = 1.8;
            later(function () { if (GS === c && c.ph === 'cheer') { ctx.sfx('combo'); c.ids.forEach(function (x) { c.st[x].hop = 0.6; }); c.bub = { id: pick(c.ids.filter(function (x) { return roomOf(c.st[x].fx) === room; }).concat([id]).slice(0, 1)), text: 'Jeszcze raz! Chowamy się!', t: 1.2 }; } }, 650);
          }
        },
        down: function (q) {
          var c = GS, self = this; if (c.ph !== 'seek' || c.endT >= 0) return false;
          // a hidden pet: its tail, or the thing it hides behind
          var hit = null;
          c.ids.forEach(function (id) {
            var st = c.st[id]; if (hit || st.found) return;
            var hp = self.hidePose(byId(id), st); if (!hp || hp.o.room !== room) return;
            var o = hp.o, inThing = q.x > o.x - o.w / 2 - 6 && q.x < o.x + o.w / 2 + 6 && q.y > o.y - o.h - 6 && q.y < o.y + 10;
            var inTail = Math.abs(q.x - hp.rx) < hp.rw + 14 && q.y > o.y - o.h - 6 && q.y < o.y + 10;
            if (inThing || inTail) hit = id;
          });
          if (hit) { this.foundOne(hit); return false; }
          // a found pet waves; an empty hiding place wobbles
          var fp = null;
          c.ids.forEach(function (id) { var st = c.st[id], p = byId(id); if (fp || !st.found) return; var G = geo(p.sp, p.stage), s0 = petScale0(p, st.fy); if (Math.abs(q.x - st.fx) < (G.x1 - G.x0) * s0 * 0.55 && q.y > st.fy + G.top * s0 - 6 && q.y < st.fy + 8) fp = id; });
          if (fp) { c.st[fp].hop = 0.5; ctx.sfx('pop'); c.bub = { id: fp, text: pick(['Hej!', 'Szukaj innych!', 'Hi hi!']), t: 1.1 }; return false; }
          var empty = null;
          c.spots.forEach(function (sp) { var o = self.pos(sp); if (!empty && o && o.room === room && q.x > o.x - o.w / 2 && q.x < o.x + o.w / 2 && q.y > o.y - o.h && q.y < o.y + 8) empty = sp; });
          if (empty) { c.shake[empty.id] = 0.4; ctx.sfx('tap'); var o2 = self.pos(empty); popText(pick(['Pusto!', 'Nikogo!', 'Tu nie ma!']), o2.x, o2.y - o2.h - 8, MUTED, 1); }
          return false;
        },
        key: function (e) {
          var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!d || GS.ph === 'count' || GS.done) return;
          var t = clamp(room + d, 0, WORLD - 1); if (t !== room) { goRoom(t); ctx.sfx('whoosh'); } e.preventDefault();
        },
        // a game-only hiding place (base centre at o.x, o.y; house units)
        drawProp: function (k, o, lift) {
          g.save(); g.translate(o.x, o.y - (lift || 0)); g.scale(IS, IS);
          var P = HIDE_PROP[k], w = P.w, h = P.h;
          g.beginPath(); g.ellipse(0, 1, w * 0.45, 5, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(60,40,20,.13)'; g.fill();
          if (k === 'karton') {
            g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(-w / 2 - 12, -h - 14); g.lineTo(-6, -h - 12); g.lineTo(0, -h); g.closePath(); g.fillStyle = '#e7bf86'; g.fill(); outline(g, 2.2);
            g.beginPath(); g.moveTo(w / 2, -h); g.lineTo(w / 2 + 10, -h - 16); g.lineTo(8, -h - 12); g.lineTo(0, -h); g.closePath(); g.fillStyle = '#e7bf86'; g.fill(); outline(g, 2.2);
            g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h); g.lineTo(w / 2, -h); g.lineTo(w / 2, 0); g.closePath(); g.fillStyle = '#d9a86a'; g.fill(); outline(g, 2.5);
            g.beginPath(); g.moveTo(-w * 0.3, -h * 0.55); g.lineTo(w * 0.3, -h * 0.55); g.lineWidth = 4; g.strokeStyle = 'rgba(29,47,111,.18)'; g.stroke();
            g.beginPath(); g.moveTo(w * 0.12, -h * 0.35); g.lineTo(w * 0.32, -h * 0.35); g.moveTo(w * 0.12, -h * 0.25); g.lineTo(w * 0.26, -h * 0.25); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
          } else {
            // the clothes on top first, the basket in front
            [['#f7a8c4', -14], ['#8fc6f0', 4], ['#ffe066', 16]].forEach(function (cl) { g.beginPath(); g.ellipse(cl[1], -h + 2, 14, 9, cl[1] * 0.02, 0, Math.PI * 2); g.fillStyle = cl[0]; g.fill(); outline(g, 2); });
            g.beginPath(); g.moveTo(-w / 2, -h + 6); g.lineTo(-w / 2 + 6, 0); g.lineTo(w / 2 - 6, 0); g.lineTo(w / 2, -h + 6); g.closePath(); g.fillStyle = '#c98f5a'; g.fill(); outline(g, 2.5);
            g.save(); g.clip(); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.25)';
            for (var yy = -h + 14; yy < 0; yy += 9) { g.beginPath(); g.moveTo(-w / 2, yy); g.lineTo(w / 2, yy); g.stroke(); }
            g.restore();
            rr(g, -w / 2 - 3, -h + 2, w + 6, 8, 4); g.fillStyle = '#b07f52'; g.fill(); outline(g, 2);
          }
          g.restore();
        },
        // a speech bubble as big as before the zoom (world x, y = the top of the pet's head)
        bubAt: function (x, y, s) {
          g.save(); g.scale(1 / Z, 1 / Z);
          g.font = '20px ' + FONT; var bw = g.measureText(s).width + 26, c0 = camX * Z;
          pill(clamp(x * Z - bw / 2, c0 + 6, c0 + VW * Z - bw - 6), Math.max(70, y * Z - 44), bw, 34, s, PURPLE);
          g.restore();
        },
        draw: function () {
          var c = GS, self = this;
          g.save(); g.translate(-camX, 0);
          drawRoom(true);
          // things, props, hidden pets (just behind their thing), found pets and sleepers, by depth
          var ents = [], keyOf = {};
          standing().forEach(function (e) { ents.push({ k: e.k, it: e.it, ip: e.ip }); keyOf['i' + e.it.id] = e.k; });
          c.spots.forEach(function (sp) { if (sp.prop) { var o = self.pos(sp); keyOf[sp.id] = o.y; ents.push({ k: o.y, prop: sp, o: o }); } });
          c.ids.forEach(function (id) {
            var p = byId(id), st = c.st[id]; if (!p) return;
            if (st.found) { if (c.ph !== 'count' && st.spot) ents.push({ k: st.fy, p: p, st: st }); return; }
            if (c.ph === 'count') return;
            var hp = self.hidePose(p, st); if (!hp) return;
            ents.push({ k: (keyOf[st.spot] != null ? keyOf[st.spot] : hp.o.y) - 0.01, p: p, st: st, hp: hp });
          });
          var zz = nests();
          homePets().forEach(function (p) { if (p.asleep && c.ids.indexOf(p.id) < 0) { var sp = zz[p.id]; ents.push({ k: sp && sp.bed && keyOf['i' + sp.bed] != null ? keyOf['i' + sp.bed] + 0.01 : R(p).y, z: p }); } });
          ents.sort(function (a, b) { return a.k - b.k; });
          ents.forEach(function (e) {
            if (e.it) { var sh = c.shake['i' + e.it.id]; drawItemAt(e.it, e.ip, sh ? Math.abs(Math.sin(sh * 24)) * 4 : 0, false); return; }
            if (e.prop) { var sh2 = c.shake[e.prop.id]; if (onScreen(e.o.x, e.o.w)) self.drawProp(e.prop.prop, e.o, sh2 ? Math.abs(Math.sin(sh2 * 24)) * 4 : 0); return; }
            if (e.z) { if (onScreen(R(e.z).x, 60)) drawPetHome(e.z); return; }
            var p = e.p, st = e.st;
            if (e.hp) {
              if (!onScreen(e.hp.x, 120)) return;
              var gig = st.gig > 0 ? Math.sin(st.gig * 26) * 0.06 : 0;
              drawPetAt(p, e.hp.x, e.hp.y, e.hp.s, e.hp.face, { eye: 'happy', mouth: 'smile', wag: 1, legs: 0 }, gig);
            } else {
              if (!onScreen(st.fx, 120)) return;
              var s0 = petScale0(p, st.fy), G = geo(p.sp, p.stage), lift = st.hop > 0 ? Math.sin(st.hop / 0.6 * Math.PI) * 30 : 0;
              shadow(st.fx, st.fy, (G.x1 - G.x0) * s0 * 0.42);
              drawPetAt(p, st.fx, st.fy - lift, s0, st.face, { eye: 'happy', mouth: st.hop > 0 ? 'open' : 'smile', wag: 1 });
            }
          });
          drawParts();
          if (c.bub) {
            var bp = byId(c.bub.id), bs = c.st[c.bub.id];
            if (bp && bs && bs.found && onScreen(bs.fx, 0)) { var bG = geo(bp.sp, bp.stage); this.bubAt(bs.fx, bs.fy + bG.top * petScale0(bp, bs.fy), c.bub.text); }
          }
          g.restore();
          // the screen's own layer, as big as before the zoom
          g.save(); g.scale(1 / Z, 1 / Z);
          var SW = VW * Z, SH = LH * Z;
          rr(g, 12, 12, SW - 24, 18, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
          var tk = clamp(c.left / c.time, 0, 1); if (tk > 0) { rr(g, 15, 15, (SW - 30) * tk, 12, 6); g.fillStyle = tk > 0.3 ? '#5cbc4b' : '#f2b51d'; g.fill(); }
          // who is found: a face in a circle each (grey "?" until found this round)
          var fr = 21, fx0 = 12 + fr;
          c.ids.forEach(function (id, i) {
            var p = byId(id), st = c.st[id], x = fx0 + i * (fr * 2 + 8), y = 38 + fr + 4;
            g.save(); g.beginPath(); g.arc(x, y, fr, 0, Math.PI * 2); g.fillStyle = st.found ? '#fff4c4' : '#e6e9f2'; g.fill(); outline(g, 2.5);
            g.beginPath(); g.arc(x, y, fr - 2, 0, Math.PI * 2); g.clip();
            var G = geo(p.sp, p.stage), k2 = (fr * 1.8) / Math.max(G.x1 - G.x0, -G.top);
            g.globalAlpha = st.found ? 1 : 0.35;
            g.translate(x - (G.x0 + G.x1) / 2 * k2, y - (G.top / 2) * k2 + 2); g.scale(k2, k2);
            drawCritter(g, p.sp, { t: T, stage: p.stage, wear: wearOf(p), eye: st.found ? 'happy' : 'closed', mouth: 'smile', seed: R(p).seed });
            g.restore();
            if (!st.found) text('?', x, y + 1, 26, INK);
            else {
              var tx = x + fr * 0.72, ty = y + fr * 0.72;
              g.beginPath(); g.arc(tx, ty, 8, 0, Math.PI * 2); g.fillStyle = '#5cbc4b'; g.fill(); outline(g, 2);
              g.beginPath(); g.moveTo(tx - 4, ty); g.lineTo(tx - 1, ty + 3); g.lineTo(tx + 4, ty - 3); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
            }
          });
          pill(SW - 124, 38, 112, 38, '★ ' + c.found, PURPLE);
          // a giggle from the side where someone hides (next to the arrow)
          if (c.edge && c.ph === 'seek') {
            var ex = c.edge.side < 0 ? 64 : SW - 64, ey = Math.max(120, FY * Z * 0.52 + 44), bb = reduce ? 0 : Math.sin(T * 8) * 4;
            g.font = '22px ' + FONT; var ew = g.measureText('Hi hi!').width + 26;
            pill(clamp(ex - ew / 2, 8, SW - ew - 8), ey + bb, ew, 36, 'Hi hi!', '#e8559a');
          }
          if (c.ph === 'seek' && c.found === 0 && c.round === 1 && c.left > c.time - 6) text('Szukaj ogonków! Dotknij, gdzie ktoś się chowa.', SW / 2, Math.min(SH - 40, FY * Z + 30), Math.min(22, SW / 20), PURPLE);
          if (c.ph === 'cheer') text('Wszyscy znalezieni!', SW / 2, SH * 0.42, 34, '#e8559a');
          // eyes closed while they hide: count down
          if (c.ph === 'count') {
            g.fillStyle = 'rgba(29,47,111,.92)'; g.fillRect(0, 0, SW + 2, SH + 2);
            var n = Math.max(1, Math.ceil(c.phT - 0.5));
            var dt0 = function (s2, y, size, col) { g.font = size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.2; g.strokeStyle = INK; g.strokeText(s2, SW / 2, y); g.fillStyle = col; g.fillText(s2, SW / 2, y); };
            dt0(c.round === 1 ? 'Chowamy się!' : 'Jeszcze raz!', SH * 0.28, 36, '#ffe066');
            dt0('Zamknij oczy...', SH * 0.28 + 46, 27, '#fff');
            dt0(c.phT > 0.5 ? String(n) : 'Szukam!', SH * 0.5, c.phT > 0.5 ? 96 : 58, '#fff');
            // two paws over the eyes
            [-1, 1].forEach(function (sd) {
              var px = SW / 2 + sd * 46, py = SH * 0.7;
              for (var t2 = -1; t2 <= 1; t2++) { g.beginPath(); g.arc(px + t2 * 14, py - 22, 8, 0, Math.PI * 2); g.fillStyle = '#e8b98a'; g.fill(); outline(g, 2); }
              g.beginPath(); g.ellipse(px, py, 30, 24, 0, 0, Math.PI * 2); g.fillStyle = '#e8b98a'; g.fill(); outline(g, 2.5);
              g.beginPath(); g.ellipse(px, py + 2, 12, 9, 0, 0, Math.PI * 2); g.fillStyle = '#f7a8c4'; g.fill();
            });
          }
          g.restore();
        },
        finish: function () {
          var c = GS; if (!c || c.done) return; c.done = true;
          ctx.stat('chowany', c.found);
          endGroupMini('chowany', c.found >= c.goal ? 'Super szukanie!' : 'Koniec zabawy', ['Znalezione: ' + c.found + (c.round > 1 ? ' · rundy: ' + c.round : '')], Math.min(1, c.found / c.goal), c.found);
        }
      };

      // ----- Zdjęcie rodzinne (all the awake pets together): the pets pose in a row for a photo, but each keeps getting
      // distracted in its own way (a butterfly, a yawn, a walk away, turning round). A tap brings a pet back to look at
      // the camera (its own little moment: a hop and its words); the big button takes the picture: every pet looking
      // gives a point, everyone looking 2 more. Each photo has a new pose and backdrop; the best one comes out as a
      // polaroid at the end. ZDJECIE_TIME s, no losing.
      var PHOTO_POSE = [{ k: 'smile', n: 'Uśmiech!' }, { k: 'hop', n: 'Skok!' }, { k: 'wave', n: 'Łapka!' }, { k: 'silly', n: 'Śmieszna mina!' }];
      var PHOTO_BG = ['ogrod', 'tecza', 'noc', 'plaza'];
      var DISTRACT = ['fly', 'yawn', 'walk', 'turn'];
      var photoBest = null, photoThumbs = [];
      MG.zdjecie = {
        start: function () {
          var ids = grpIds.filter(function (id) { var q = byId(id); return q && q.home && !q.asleep; }), hard = save.diff === 1;
          GS = { ids: ids, hard: hard, time: ZDJECIE_TIME, left: ZDJECIE_TIME, endT: -1, done: false, pts: 0, shots: [], st: {}, snap: -1, flash: 0, bub: null, idx: 0, goal: (ids.length + 2) * (hard ? 4 : 3) };
          photoBest = null; photoThumbs = [];
          var c = GS, d0 = Math.floor(Math.random() * 4);
          ids.forEach(function (id, i) { c.st[id] = { i: i, off: 0, ready: false, rT: 0, d: DISTRACT[(i + d0) % 4], last: '', hop: 0, legs: 0, fa: Math.random() * 6, pose: 0 }; });
          ids.forEach(function (id) { c.st[id].last = c.st[id].d; });
          this.layout();
        },
        layout: function () {
          var c = GS; if (!c) return;
          // the frame: as wide as the screen, at most a little taller than wide (a phone gets a photo, not a poster)
          var top = 84, bh = Math.max(110, Math.min(150, LH * 0.2)), w = LW - 24, room0 = Math.max(200, LH - top - bh), h = Math.min(room0, w * 1.15);
          c.vf = { x: 12, y: top + (room0 - h) * 0.35, w: w, h: h };
          c.sh = { x: LW / 2, y: Math.min(LH - 44, c.vf.y + c.vf.h + Math.max(50, (LH - c.vf.y - c.vf.h) / 2 - 6)), r: 36 };
          c.fy = c.vf.y + c.vf.h * 0.86;
          // three or four pets in a narrow frame stand in two rows, like a real family photo (the back row higher)
          var n = c.ids.length, mw = 1, mh = 1, two = n >= 3 && c.vf.w < c.vf.h * 1.25, back = two ? Math.floor(n / 2) : 0, per = Math.max(back, n - back);
          c.ids.forEach(function (id) { var p = byId(id), G = geo(p.sp, p.stage), k = sizeK(p.sp); mw = Math.max(mw, (G.x1 - G.x0) * k); mh = Math.max(mh, -G.top * k); });
          var f = Math.min(HS * 1.1, c.vf.w * (two ? 0.66 : 0.8) / per / mw, c.vf.h * (two ? 0.27 : 0.42) / mh), lift = two ? mh * f * 0.78 : 0;
          c.sc = {}; c.pos = {}; c.slot = c.vf.w / per;
          c.ids.forEach(function (id, i) {
            var inBack = i < back, row = inBack ? back : n - back, j = inBack ? i : i - back, k = inBack ? 0.9 : 1;
            c.sc[id] = f * k * sizeK(byId(id).sp);
            // the back row a little closer to the middle, so its heads peek out between the front ones
            c.pos[id] = { x: c.vf.x + c.vf.w * (0.5 + ((j + 0.5) / row - 0.5) * (inBack ? 0.62 : 1)), y: c.fy - (inBack ? lift : 0) };
          });
          c.gy = c.fy - lift - 26;   // the top of the ground in the backdrop
        },
        home: function (id) { return GS.pos[id].x; },
        feet: function (id) { return GS.pos[id].y; },
        // everyone faces the middle of the photo; a pet that turned round faces away
        faceOf: function (id) { var c = GS, st = c.st[id], f = this.home(id) <= c.vf.x + c.vf.w / 2 + 1 ? 1 : -1; return st.d === 'turn' && !st.ready ? -f : f; },
        msg: function () { var c = GS; return (c.shots.length + 1) + '. ' + PHOTO_POSE[c.idx % 4].n + ' · patrzy ' + this.readyN() + ' z ' + c.ids.length; },
        readyN: function () { var c = GS; return c.ids.filter(function (id) { return c.st[id].ready; }).length; },
        frac: function () { return Math.min(1, GS.pts / GS.goal); },
        distract: function (id) {
          var c = GS, st = c.st[id], opts = DISTRACT.filter(function (d) { return d !== st.last; });
          st.ready = false; st.d = pick(opts); st.last = st.d; st.fa = Math.random() * 6;
          if (st.d === 'yawn') popText('Ziew...', this.home(id), this.feet(id) - 60 * c.sc[id], MUTED, 1.2);
          updateBarMsg();
        },
        tapPet: function (id) {
          var c = GS, p = byId(id), st = c.st[id], R0 = PHOTO_READY[c.hard ? 1 : 0];
          if (st.ready) { st.hop = 0.4; ctx.sfx('pop'); return; }
          st.ready = true; st.rT = rnd(R0[0], R0[1]); st.hop = 0.5; st.pose = 0;
          ctx.sfx('jump'); burst('heart', this.home(id), this.feet(id) - 50 * c.sc[id], 3);
          var lines = { fly: ['Pa, motylku!', 'Już patrzę!'], yawn: ['Już nie śpię!', 'Patrzę, patrzę!'], walk: ['Już wracam!', 'Jestem!'], turn: ['O, aparat!', 'Tu jestem!'] }[st.d] || ['Patrzę!'];
          c.bub = { id: id, text: pick(lines.concat([vb(p.name, 'Jestem gotowy!', 'Jestem gotowa!')])), t: 1.3 };
          updateBarMsg();
          if (this.readyN() === c.ids.length) ctx.sfx('star');
        },
        shoot: function () {
          var c = GS; if (!c || c.done || c.snap >= 0 || c.endT >= 0) return;
          c.snap = 0; ctx.sfx('click');
          c.ids.forEach(function (id) { if (c.st[id].ready) c.st[id].pose = 0.001; });
        },
        update: function (dt) {
          var c = GS, self = this; if (c.done) return;
          if (c.endT >= 0) { c.endT -= dt; if (c.endT <= 0) { this.finish(); return; } }
          else if (c.snap < 0) { c.left -= dt; if (c.left <= 0) { c.left = 0; c.endT = 1; ctx.sfx('clear'); updateBarMsg(); } }
          if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
          if (c.bub) { c.bub.t -= dt; if (c.bub.t <= 0) c.bub = null; }
          if (c.snap >= 0) {
            var was = c.snap; c.snap += dt;
            if (was < 0.28 && c.snap >= 0.28) c.cap = true;   // the picture is taken in the next draw (at the top of the hop)
            if (c.snap >= 1.1) {
              // a new photo: a new pose and backdrop, and everyone relaxes a bit
              c.snap = -1; c.idx++;
              c.ids.forEach(function (id) { var st = c.st[id]; st.pose = 0; if (st.ready) st.rT = Math.min(st.rT, rnd(0.2, 1.4)); });
              updateBarMsg();
            }
          }
          c.ids.forEach(function (id) {
            var st = c.st[id];
            if (st.hop > 0) st.hop = Math.max(0, st.hop - dt);
            if (st.pose > 0) st.pose += dt;
            if (st.ready && c.snap < 0 && c.endT < 0) { st.rT -= dt; if (st.rT <= 0) self.distract(id); }
            // a walker wanders off to the side (a tap brings it back)
            var want = !st.ready && st.d === 'walk' ? (self.faceOf(id) > 0 ? -1 : 1) * Math.min(c.slot * 0.3, 60) : 0;
            var mv = (want - st.off) * Math.min(1, dt * (st.ready ? 8 : 1.6));
            if (Math.abs(mv) > 0.05) st.legs += dt * 12;
            st.off += mv; st.fa += dt;
          });
        },
        draw: function () {
          var c = GS, self = this, v = c.vf, bg = PHOTO_BG[c.idx % 4], ps = PHOTO_POSE[c.idx % 4].k;
          // the studio around the camera's frame
          g.fillStyle = '#f3ecff'; g.fillRect(0, 0, LW + 2, LH + 2);
          g.fillStyle = '#ebe0fb'; for (var dx = 0; dx < LW; dx += 36) g.fillRect(dx, 0, 18, LH + 2);
          g.save(); rr(g, v.x, v.y, v.w, v.h, 14); g.clip();
          this.backdrop(bg, v);
          // the pets in a row, each with its own distraction
          c.ids.forEach(function (id) {
            var p = byId(id), st = c.st[id], sc = c.sc[id], G = geo(p.sp, p.stage), x = self.home(id) + st.off, face = self.faceOf(id), fy = self.feet(id);
            var lift = st.hop > 0 ? Math.sin(st.hop / 0.5 * Math.PI) * 16 : 0, o = { legs: Math.abs(st.off) > 1 && !st.ready ? st.legs : 0, eye: 'open', mouth: 'smile', wag: st.ready ? 1 : 0.3 };
            if (st.ready) {
              o.eye = 'happy'; o.mouth = 'open';
              var pk = st.pose > 0 ? clamp(st.pose / 0.6, 0, 1) : 0;
              if (ps === 'hop' && pk > 0) lift = Math.max(lift, Math.sin(pk * Math.PI) * 40);
              if (ps === 'wave') o.wave = T * 9 + st.i;
              if (ps === 'silly') { o.mouth = 'giggle'; o.headRot = -0.18; o.eye = 'closed'; }
            } else if (st.d === 'yawn') { o.eye = 'closed'; o.mouth = (st.fa % 3) < 1.4 ? 'open' : 'chew'; o.headRot = 0.15; }
            else if (st.d === 'fly') o.headRot = -0.25 + Math.sin(st.fa * 2) * 0.1;
            // its place on the floor: green when this pet looks at the camera
            var hx = self.home(id);
            g.beginPath(); g.ellipse(hx, fy + 4, (G.x1 - G.x0) * sc * 0.5, 9, 0, 0, Math.PI * 2);
            g.fillStyle = st.ready ? 'rgba(92,188,75,.35)' : 'rgba(60,40,20,.12)'; g.fill();
            if (st.ready) { g.lineWidth = 2.5; g.strokeStyle = '#2f9a4a'; g.stroke(); }
            shadow(x, fy, (G.x1 - G.x0) * sc * 0.4);
            var px = x - (G.x0 + G.x1) / 2 * sc * face;
            drawPetAt(p, px, fy - lift, sc, face, o);
            var hy = fy - lift + G.top * sc, headX = px + face * G.hx * sc;
            if (!st.ready && st.d === 'fly') {
              var bx = headX + Math.cos(st.fa * 1.7) * 22 + face * 16, by = hy - 16 + Math.sin(st.fa * 3.1) * 10, fl = reduce ? 0.7 : Math.abs(Math.sin(st.fa * 14)) * 0.8 + 0.2;
              g.save(); g.translate(bx, by); g.fillStyle = ['#ffb3d1', '#ffe066', '#b9d8ff', '#c6f0b0'][st.i % 4];
              g.beginPath(); g.ellipse(-4, 0, 5 * fl, 7, -0.4, 0, Math.PI * 2); g.ellipse(4, 0, 5 * fl, 7, 0.4, 0, Math.PI * 2); g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); g.restore();
            }
            if (!st.ready && st.d === 'yawn') text('z', headX + face * 10, hy - 6 - (st.fa * 10 % 16), 20, MUTED);
            if (!st.ready && st.d === 'turn') text('?', x, hy - 12, 26, MUTED);
            if (!st.ready && st.d === 'walk' && Math.abs(st.off) > 20) text('...', x, hy - 12, 24, MUTED);
            if (st.ready) {
              g.beginPath(); g.arc(x, hy - 14, 9, 0, Math.PI * 2); g.fillStyle = '#5cbc4b'; g.fill(); outline(g, 2);
              g.beginPath(); g.moveTo(x - 4.5, hy - 14); g.lineTo(x - 1, hy - 10.5); g.lineTo(x + 5, hy - 17); g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.stroke();
            }
          });
          drawParts();
          // the photo is taken from the frame as it is now (before the flash and the bubbles)
          if (c.cap) { c.cap = false; this.capture(); }
          if (c.bub) {
            var bp = byId(c.bub.id), bs = c.st[c.bub.id];
            if (bp && bs) {
              var bG = geo(bp.sp, bp.stage); g.font = '20px ' + FONT;
              var bw = g.measureText(c.bub.text).width + 26, bx2 = this.home(c.bub.id) + bs.off;
              pill(clamp(bx2 - bw / 2, v.x + 6, v.x + v.w - bw - 6), Math.max(v.y + 58, this.feet(c.bub.id) + bG.top * c.sc[c.bub.id] - 70), bw, 34, c.bub.text, PURPLE);
            }
          }
          if (c.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + (c.flash / 0.5).toFixed(3) + ')'; g.fillRect(v.x, v.y, v.w, v.h); }
          g.restore();
          // the frame: corners of a viewfinder and the pose to make
          rr(g, v.x, v.y, v.w, v.h, 14); outline(g, 3);
          var cl = Math.min(34, v.w * 0.08);
          [[v.x + 12, v.y + 12, 1, 1], [v.x + v.w - 12, v.y + 12, -1, 1], [v.x + 12, v.y + v.h - 12, 1, -1], [v.x + v.w - 12, v.y + v.h - 12, -1, -1]].forEach(function (k) {
            g.beginPath(); g.moveTo(k[0], k[1] + k[3] * cl); g.lineTo(k[0], k[1]); g.lineTo(k[0] + k[2] * cl, k[1]); g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#fff'; g.stroke();
          });
          g.font = '24px ' + FONT; var pt = (c.shots.length + 1) + '. ' + PHOTO_POSE[c.idx % 4].n, pw = g.measureText(pt).width + 34;
          pill(LW / 2 - pw / 2, v.y + 12, pw, 40, pt, '#e8559a');
          // time, points and the photos so far
          rr(g, 12, 12, LW - 24, 18, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
          var tk = clamp(c.left / c.time, 0, 1); if (tk > 0) { rr(g, 15, 15, (LW - 30) * tk, 12, 6); g.fillStyle = tk > 0.3 ? '#5cbc4b' : '#f2b51d'; g.fill(); }
          pill(12, 38, 104, 38, '★ ' + c.pts, GOLD);
          var nth = Math.max(0, Math.min(4, Math.floor((LW - 140) / 52)));
          photoThumbs.slice(-nth).forEach(function (im, i, arr) {
            var tw = 40, th = 30, x = LW - 14 - (arr.length - i) * (tw + 12) + 6, y = 40;
            g.save(); g.translate(x + tw / 2, y + th / 2); g.rotate((i % 2 ? 1 : -1) * 0.08);
            rr(g, -tw / 2 - 3, -th / 2 - 3, tw + 6, th + 10, 3); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
            if (im.img.complete && im.img.naturalWidth) g.drawImage(im.img, -tw / 2, -th / 2, tw, th); else { g.fillStyle = '#e6e9f2'; g.fillRect(-tw / 2, -th / 2, tw, th); }
            if (im.all) star(g, tw / 2 - 1, -th / 2 + 1, 6, '#ffe066');
            g.restore();
          });
          // the shutter: gold and bouncing when everyone looks
          var sh = c.sh, all = this.readyN() === c.ids.length, pr = all && c.snap < 0 && !reduce ? 1 + 0.07 * Math.sin(T * 9) : 1;
          if (all && c.snap < 0) { g.beginPath(); g.arc(sh.x, sh.y, (sh.r + 12) * pr, 0, Math.PI * 2); g.fillStyle = 'rgba(255,216,74,.6)'; g.fill(); }
          g.beginPath(); g.arc(sh.x, sh.y, sh.r * pr, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); outline(g, 3.5);
          g.beginPath(); g.arc(sh.x, sh.y, (sh.r - 7) * pr * (c.snap >= 0 && c.snap < 0.3 ? 0.85 : 1), 0, Math.PI * 2); g.fillStyle = all ? '#e8559a' : '#f29bbd'; g.fill(); outline(g, 2.5);
          g.save(); g.translate(sh.x, sh.y); g.scale(pr, pr);
          rr(g, -13, -8, 26, 18, 4); g.fillStyle = '#fff'; g.fill(); outline(g, 2); rr(g, -5, -12, 10, 5, 2); g.fill(); outline(g, 1.5);
          g.beginPath(); g.arc(0, 1, 5.5, 0, Math.PI * 2); g.fillStyle = '#bfe3fa'; g.fill(); outline(g, 2);
          g.restore();
          var tipX = Math.min(LW - 10, sh.x + sh.r + 16), tipW = LW - tipX - 8;
          if (all && c.snap < 0 && c.endT < 0) text('Teraz! Pstryk!', sh.x + sh.r + 14, sh.y, Math.min(24, Math.max(15, tipW / 7)), '#e8559a', 'left');
          else if (c.shots.length === 0 && c.snap < 0 && c.endT < 0) text('Dotknij każdego!', sh.x + sh.r + 14, sh.y, Math.min(22, Math.max(14, tipW / 8)), PURPLE, 'left');
        },
        // the backdrop of this photo (inside the frame)
        backdrop: function (bg, v) {
          var gy = GS.gy;
          if (bg === 'ogrod') {
            var gr = g.createLinearGradient(0, v.y, 0, gy); gr.addColorStop(0, '#a9dcff'); gr.addColorStop(1, '#eef9ff'); g.fillStyle = gr; g.fillRect(v.x, v.y, v.w, v.h);
            g.beginPath(); g.arc(v.x + v.w - 60, v.y + 90, 22, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
            g.fillStyle = '#8fd16c'; g.fillRect(v.x, gy, v.w, v.h); g.beginPath(); g.moveTo(v.x, gy); g.lineTo(v.x + v.w, gy); outline(g, 2);
            for (var i = 0; i < 9; i++) { var fx = v.x + v.w * (i + 0.5) / 9, fh = gy + 8 + (i % 3) * 7; g.beginPath(); g.arc(fx, fh, 4, 0, Math.PI * 2); g.fillStyle = ['#ff7eb6', '#fff', '#f5c330'][i % 3]; g.fill(); }
          } else if (bg === 'tecza') {
            g.fillStyle = '#fff3f8'; g.fillRect(v.x, v.y, v.w, v.h);
            var cx = v.x + v.w / 2, cy = gy + 14, R0 = Math.min(v.w * 0.46, (gy - v.y) * 0.85);
            ['#ff8a80', '#ffc46b', '#fff08a', '#9be59b', '#8fc6f0', '#c3a6f0'].forEach(function (col, j) { g.beginPath(); g.arc(cx, cy, R0 - j * 12, Math.PI, 0); g.lineWidth = 12; g.strokeStyle = col; g.stroke(); });
            g.fillStyle = '#ffd6e6'; g.fillRect(v.x, gy, v.w, v.h); g.beginPath(); g.moveTo(v.x, gy); g.lineTo(v.x + v.w, gy); outline(g, 2);
          } else if (bg === 'noc') {
            g.fillStyle = '#2c3a7a'; g.fillRect(v.x, v.y, v.w, v.h);
            for (var k = 0; k < 16; k++) star(g, v.x + ((k * 97 + 31) % 1000) / 1000 * v.w, v.y + 66 + ((k * 61) % 100) / 100 * Math.max(10, gy - v.y - 110), 3 + (k % 3), '#ffe066');
            g.beginPath(); g.arc(v.x + 60, v.y + 90, 22, 0, Math.PI * 2); g.fillStyle = '#fff4c4'; g.fill(); outline(g, 2);
            g.fillStyle = '#5b6bb8'; g.fillRect(v.x, gy, v.w, v.h); g.beginPath(); g.moveTo(v.x, gy); g.lineTo(v.x + v.w, gy); outline(g, 2);
          } else {
            g.fillStyle = '#bfe8ff'; g.fillRect(v.x, v.y, v.w, v.h);
            g.fillStyle = '#5fb8e8'; g.fillRect(v.x, gy - 40, v.w, 40);
            g.fillStyle = 'rgba(255,255,255,.7)'; for (var w2 = 0; w2 < 8; w2++) { g.beginPath(); g.ellipse(v.x + v.w * (w2 + 0.5) / 8, gy - 28 + (w2 % 2) * 12, 14, 3, 0, 0, Math.PI * 2); g.fill(); }
            g.fillStyle = '#f6dc9e'; g.fillRect(v.x, gy, v.w, v.h); g.beginPath(); g.moveTo(v.x, gy); g.lineTo(v.x + v.w, gy); outline(g, 2);
            g.beginPath(); g.arc(v.x + v.w - 50, v.y + 84, 20, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
          }
        },
        // the photo: the frame's pixels as a small jpeg; points for everyone looking
        capture: function () {
          var c = GS, v = c.vf, n = this.readyN(), all = n === c.ids.length, url = '';
          try {
            var k = S * DPR, sw = v.w * k, sh = v.h * k, f = Math.min(1, 900 / sw), oc = document.createElement('canvas');
            oc.width = Math.max(1, Math.round(sw * f)); oc.height = Math.max(1, Math.round(sh * f));
            oc.getContext('2d').drawImage(cv, v.x * k, v.y * k, sw, sh, 0, 0, oc.width, oc.height);
            url = oc.toDataURL('image/jpeg', 0.85);
          } catch (e) {}
          var gain = n + (all ? 2 : 0);
          c.pts += gain; c.shots.push({ n: n, all: all, pose: PHOTO_POSE[c.idx % 4].k }); c.flash = 0.5;
          ctx.sfx(all ? 'star' : 'pop');
          popText('+' + gain, c.sh.x, c.sh.y - c.sh.r - 10, all ? GOLD : PURPLE);
          if (all) { c.bub = { id: pick(c.ids), text: pick(['Idealne zdjęcie!', 'Wszyscy pięknie!', 'Ale ładnie wyszliśmy!']), t: 1.5 }; burst('spark', c.sh.x, c.sh.y - 40, 6); }
          if (url) {
            var img = new Image(); img.src = url; photoThumbs.push({ img: img, all: all }); if (photoThumbs.length > 4) photoThumbs.shift();
            if (!photoBest || n >= photoBest.n) photoBest = { url: url, n: n, all: all };
          }
          updateBarMsg();
        },
        down: function (q) {
          var c = GS, sh = c.sh, self = this;
          if (c.endT >= 0) return false;
          if (Math.hypot(q.x - sh.x, q.y - sh.y) < sh.r + 14) { this.shoot(); return false; }
          var hit = null, hd = 1e9;
          c.ids.forEach(function (id) {
            var p = byId(id), st = c.st[id], sc = c.sc[id], G = geo(p.sp, p.stage), x = self.home(id) + st.off;
            var w = (G.x1 - G.x0) * sc, d = Math.abs(q.x - x) + Math.abs(q.y - (self.feet(id) + G.top * sc * 0.5)) * 0.5, fy = self.feet(id);
            if (Math.abs(q.x - x) < w * 0.6 + 10 && q.y > fy + G.top * sc - 30 && q.y < fy + 16 && d < hd) { hd = d; hit = id; }
          });
          if (hit && c.snap < 0) this.tapPet(hit);
          return false;
        },
        key: function (e) { if (e.key === ' ' || e.key === 'Enter') { this.shoot(); e.preventDefault(); } },
        finish: function () {
          var c = GS; if (!c || c.done) return; c.done = true;
          var perfect = c.shots.filter(function (s) { return s.all; }).length, best = photoBest, ps = c.ids.map(byId).filter(Boolean);
          ctx.stat('zdjecia', c.shots.length);
          endGroupMini('zdjecie', perfect >= 2 ? 'Piękne zdjęcia!' : 'Koniec sesji', ['Zdjęcia: ' + c.shots.length + (perfect ? ' · wszyscy patrzą: ' + perfect : ''), 'Punkty: ' + c.pts],
            Math.min(1, c.pts / c.goal), c.pts, best ? function (show) { polaroid(best.url, names(ps) + (best.all ? ' · ★★★' : ''), show); } : null);
        }
      };

      // ---------- decorating (Urządzanie) ----------
      // Positions are fractions of the room (LW x LH), sizes follow IS, so a room looks the same on a phone and a
      // wide screen. Hit-testing of things happens only in this mode; at home every tap goes to the pets.
      function DI(k) { return DC.by[k] || null; }
      function decoL() { return { LW: VW, LH: LH, FY: FY, IS: IS }; }   // one room (a built-in's auto spot is in its room, I.room, the pets' room by default)
      function decoItems() { return save.deco.items.filter(function (it) { return !!DC.by[it.k]; }); }
      function idims(I) { return I.lay ? I.size(decoL()) : { w: I.w * IS, h: I.h * IS }; }
      function yRange(I, d) {
        var lo, hi;
        if (I.at === 'wall') { lo = d.h + 6; hi = FY - 12; }
        else if (I.at === 'ceil') { lo = d.h + 4; hi = FY * 0.55; }
        else if (I.at === 'rug') { lo = FY + d.h * 0.8; hi = LH - 2; }
        else if (I.small) { lo = d.h + 4; hi = LH - 2; }     // small things may stand on furniture or a shelf
        else { lo = FY + 6; hi = LH - 2; }
        return [Math.min(lo, hi), hi];
      }
      function ipos(it) {
        var I = DI(it.k), d = idims(I);
        if (it.x == null) { var a = I.auto(decoL(), d); return { x: VW * (I.room == null ? 1 : I.room) + a.x, y: a.y, d: d }; }
        var yr = yRange(I, d), hw = d.w / 2;
        return { x: clamp(it.x * LW, Math.min(hw, LW / 2), Math.max(LW - hw, LW / 2)), y: clamp(it.y * LH, yr[0], yr[1]), d: d };
      }
      function setIPos(it, x, y) { it.x = x / LW; it.y = y / LH; var p = ipos(it); it.x = p.x / LW; it.y = p.y / LH; }
      function ikey(it, p) { return (p || ipos(it)).y + (it.dz || 0) * LH; }
      function ibox(it, p) {
        p = p || ipos(it);
        var hw = p.d.w / 2 + 6, t = p.y - p.d.h - 6;
        if (p.y - t < 40) t = p.y - 40;
        return { l: p.x - hw, r: p.x + hw, t: t, b: p.y + 8 };
      }
      function isDragged(it) { return !!(drag && drag.kind === 'item' && drag.moving && drag.it === it); }
      // standing things (L2) with their depth key, without the one being dragged
      function standing() {
        var out = [];
        decoItems().forEach(function (it) { if (DI(it.k).L === 2 && !isDragged(it) && !toyHeld[it.id]) { var ip = ipos(it); out.push({ k: ikey(it, ip), it: it, ip: ip }); } });
        return out;
      }
      function drawItemAt(it, p, lift, night, noShadow) {
        var I = DI(it.k), d = p.d, y = p.y - (lift || 0);
        if (house() && (p.x + d.w / 2 < camX - 8 || p.x - d.w / 2 > camX + VW + 8)) return;   // in another room
        if (I.L === 2 && !I.lay && !noShadow && p.y > FY + 2) {
          g.beginPath(); g.ellipse(p.x, p.y + 1, d.w * 0.42, Math.min(d.w * 0.07, 6 * IS), 0, 0, Math.PI * 2);
          g.fillStyle = lift ? 'rgba(60,40,20,.22)' : 'rgba(60,40,20,.13)'; g.fill();
        }
        g.save(); g.translate(p.x, y); if (it.f) g.scale(-1, 1);
        if (I.lay) I.draw(g, d, T, night);
        else {
          g.scale(IS, IS);
          if (I.own) I.draw(g, DECO_LW / IS, T, it);
          else NG.roomArt.drawItem(g, it.k, T, { up: y / IS, id: it.id, f: !!it.f }, DECO_LW / IS);
        }
        g.restore();
      }
      function drawBedFront(it, p) {
        g.save(); g.translate(p.x, p.y); if (it.f) g.scale(-1, 1); g.scale(IS, IS); decoBed(g, DECO_LW / IS, true); g.restore();
      }
      function drawSelBox(it) {
        var b = ibox(it);
        g.save(); g.setLineDash([7, 6]); g.lineDashOffset = reduce ? 0 : -T * 20; g.lineWidth = 2.5; g.strokeStyle = '#e8789f';
        rr(g, b.l, b.t, b.r - b.l, b.b - b.t, 10); g.stroke();
        g.restore();
      }
      function bedSpots() {
        var beds = [];
        save.deco.items.forEach(function (it) { if (it.k === 'legowisko') beds.push({ it: it, p: ipos(it) }); });
        return beds.sort(function (a, b) { return a.p.x - b.p.x; });
      }
      // now and then a pet goes to one of its things: a cat scratches the post, others try the cushion, bowls, toys
      var VISIT = {
        drapak: ['Drap, drap!', 'Mrrr, drap drap!'], poduszka: ['Mięciutko!', 'Ale wygodnie!'], legowisko: ['Moje łóżeczko!', 'Tu będę spać!'],
        budka: ['Mój domek!', 'Puk, puk!'], miski: ['Mniam!', 'Coś do picia?'], mysz: ['Myszka! Hop!', 'Złapię cię!'], kosc: ['Moja kostka!', 'Gryz, gryz!'],
        pilka: ['Piłka! Hop!', 'Pobawię się!'], mis: ['Cześć, misiu!', 'Przytulas!'],
        klebek: ['Kłębuszek!', 'Turlu, turlu!'], dzwonek: ['Dzyń, dzyń!', 'Słyszysz?'], kaczuszka: ['Kwa, kwa!', 'Pi, pi!'],
        sznurek: ['Szarp, szarp!', 'Mój sznurek!'], marchewka: ['Marchewka!', 'Mięciutka!'], frisbee: ['Łap!', 'Lecimy!'],
        // the kids' toys from the old Pokoik
        klocki: ['A, B, C!', 'Zbuduję wieżę!'], lalka: ['Cześć, laleczko!', 'Pobawimy się?'], autko: ['Brum, brum!', 'Wrrr!'],
        konik: ['Patataj!', 'Hop, koniku!'], namiot: ['Mój namiocik!', 'Tu się schowam!'], domek: ['Puk, puk!', 'Jaki mały domek!'],
        pianinko: ['Plim, plim!', 'Gram!'], jednorozec: ['Jednorożec!', 'Przytulas!'], rakieta: ['Lecimy w kosmos!', '3, 2, 1, start!'],
        kotek: ['Cześć, kotku!', 'Śpisz?'], piesek: ['Hau, hau!', 'Cześć, piesku!'],
        kanapa: ['Ale miękka kanapa!', 'Tu jest wygodnie!', 'Kanapka... znaczy kanapa!'], wanna: ['Plum, plum?', 'Tu się kąpię!', 'Wanna!'],
        // Farma 6: the vase with a bouquet from the child's farm
        wazon: ['Ale pachnie!', 'Kwiatki z farmy!', 'Wąch, wąch... Mmm!', 'Jakie ładne kwiatki!']
      };
      // big things a pet stands beside (the others: in front of them, so it looks like sitting in the tent)
      var VISIT_SIDE = { drapak: 1, budka: 1, miski: 1, pianinko: 1, domek: 1, rakieta: 1, konik: 1, kotek: 1, piesek: 1, wazon: 1 };
      function visitSpot(p) {
        if (mode !== 'home') return null;
        var cat = /^kot/.test(p.sp), rm = roomOf(R(p).x), near = function (x) { return roomOf(x) === rm; };
        var list = save.deco.items.filter(function (it) { return VISIT[it.k] && DC.by[it.k] && !toyHeld[it.id] && (it.k !== 'drapak' || cat) && near(ipos(it).x); });
        if (!list.length) return null;
        var it = pick(list), ip = ipos(it), mg = edge(p), x, beside = !!VISIT_SIDE[it.k];
        if (beside) {
          var side = Math.random() < 0.5 ? -1 : 1, off = ip.d.w / 2 + 30 * HS * crowd() * 0.6;
          x = ip.x + side * off;
          if (x < mg || x > LW - mg) x = ip.x - side * off;
        } else x = it.k === 'kanapa' ? ip.x + ip.d.w * rnd(-0.3, 0.3) : ip.x;
        x = clamp(x, mg, LW - mg);
        if (Math.abs(x - ip.x) > ip.d.w / 2 + 60 * HS) return null;   // squeezed against a wall: not worth the walk
        return { id: it.id, k: it.k, x: x, y: clamp(ip.y + 6, floorY(0), floorY(1)), ix: ip.x };
      }
      function visitReact(p, r, v) {
        if (mode !== 'home' || p.asleep || Math.abs(r.x - v.x) > 8 || Math.abs(r.y - v.y) > 8) return;
        var it = null; save.deco.items.forEach(function (o) { if (o.id === v.id) it = o; });
        if (!it) return;
        if (Math.abs(v.ix - r.x) > 4) r.face = v.ix > r.x ? 1 : -1;
        if (v.k === 'drapak') { r.wig = 0.7; ctx.sfx('tap'); }
        else if (v.k === 'poduszka' || v.k === 'legowisko' || v.k === 'mis' || v.k === 'kanapa' || v.k === 'namiot' || v.k === 'domek') r.happy = Math.max(r.happy, 1.4);
        else if (v.k === 'pianinko') { r.hop = 0; if (onScreen(r.x)) pianoNote(v.ix, r.y - 40 * petScale(p)); }
        else if (PLUSH[v.k]) { r.happy = Math.max(r.happy, 1.4); if (onScreen(r.x)) burst('heart', v.ix, r.y - 40 * petScale(p), 2); }
        else if (v.k === 'wanna') { r.wig = 0.5; ctx.sfx('bubble'); }
        else if (v.k === 'wazon') { r.happy = Math.max(r.happy, 1.8); if (onScreen(r.x)) burst('heart', v.ix, r.y - 40 * petScale(p), 2); }   // a happy sniff, no love points
        else r.hop = 0;
        if (!speech && Math.random() < 0.7) popText(pick(VISIT[v.k]), r.x, r.y - 44 * petScale(p), PURPLE, 1.6);
        r.wanderT = rnd(2, 4);
      }

      // ---------- toys: a pet picks one up, tosses it and chases it, shakes it or trots around with it, then leaves it
      // somewhere new (the toy's spot in save.deco moves). A tap on a toy sends the chosen pet running for it.
      // toyPlay = { id: pet, it: item id, ph: go|hold|fly|chase, n: rounds left, fly: { x0, y0, x1, y1, t, dur, h, k } }
      var TOY_K = { mysz: 1, kosc: 1, pilka: 1, mis: 1, klebek: 1, dzwonek: 1, kaczuszka: 1, sznurek: 1, marchewka: 1, frisbee: 1, autko: 1, lalka: 1, jednorozec: 1 };
      // a tap in the house: the toy piano plays a note, a plushie sends up a heart (like in the old Pokoik)
      var PLUSH = { mis: 1, kotek: 1, piesek: 1, jednorozec: 1, lalka: 1 }, PIANO_NOTES = [60, 62, 64, 67, 69, 72];
      function pianoNote(x, y) { ctx.note(pick(PIANO_NOTES), 0.5); burst('note', x, y, 1, { col: PURPLE }); }
      function thingTap(it) {
        var ip = ipos(it), y = ip.y - ip.d.h;
        if (it.k === 'pianinko') pianoNote(ip.x, y);
        else if (PLUSH[it.k]) { burst('heart', ip.x, y, 2); ctx.sfx(it.k === 'piesek' ? 'jump' : 'pop'); }
      }
      // the topmost toy piano or plushie under a tap (things are only touchable like this, the rest is for pets)
      function tapThingAt(px, py) {
        var best = null;
        decoItems().forEach(function (it) {
          if (it.k !== 'pianinko' && !PLUSH[it.k] || toyHeld[it.id]) return;
          var ip = ipos(it), b = ibox(it, ip), k = ikey(it, ip);
          if (px > b.l && px < b.r && py > b.t && py < b.b && (!best || k > best.k)) best = { it: it, k: k };
        });
        return best && best.it;
      }
      var toyPlay = null, toyT = rnd(8, 16), toyHeld = {};
      function itemById(id) { var f = null; save.deco.items.forEach(function (o) { if (o.id === id) f = o; }); return f; }
      function toyItems() { return decoItems().filter(function (it) { return TOY_K[it.k] && !toyHeld[it.id]; }); }
      function toyK(p, it) { var I = DI(it.k), m = mouthAt(p); return clamp(m.r * 4.4 / ((I.w || 40) * IS), 0.3, 1); }
      function toyAt(px, py) {
        var best = null;
        toyItems().forEach(function (it) { var ip = ipos(it), b = ibox(it, ip); if (px > b.l && px < b.r && py > b.t && py < b.b && (!best || ip.y > best.y)) best = { it: it, y: ip.y }; });
        return best && best.it;
      }
      function startToy(p, it, kid) {
        if (!p || !it || toyPlay || p.asleep || !p.home || mode !== 'home' || toyHeld[it.id]) return false;
        var r = R(p); if (r.belly > 0 || r.roll > 0 || r.trick || r.carry || inPlay(p) || eatOf(p)) return false;
        if (duo && (duo.a === p.id || duo.b === p.id)) duo = null;
        var ip = ipos(it), side = r.x < ip.x ? -1 : 1;
        toyPlay = { id: p.id, it: it.id, ph: 'go', n: kid ? 3 : 2 + (Math.random() < 0.5 ? 1 : 0), fly: null };
        callTo(p, ip.x + side * 18 * petScale(p), ip.y - 2, function () { toyPick(p); }, kid ? 2.4 : 1.6);
        return true;
      }
      function toyPick(p) {
        var P = toyPlay, it = P && itemById(P.it);
        if (!P || P.id !== p.id || !it || !p.home || p.asleep || mode !== 'home') { toyStop(); return; }
        var r = R(p), ip = ipos(it); if (Math.abs(ip.x - r.x) > 2) r.face = ip.x > r.x ? 1 : -1;
        toyHeld[it.id] = 1; r.toy = it; P.ph = 'hold'; ctx.sfx('pop'); r.wig = 0.5;
        if (!speech && VISIT[it.k] && Math.random() < 0.6) popText(pick(VISIT[it.k]), r.x, r.y - 50 * petScale(p), PURPLE, 1.4);
        later(function () { toyNext(p); }, 650);
      }
      function toyNext(p) {
        var P = toyPlay; if (!P || P.id !== p.id || P.ph !== 'hold' || mode !== 'home' || !p.home || p.asleep) return;
        var r = R(p), it = itemById(P.it); if (!it || !r.toy) { toyStop(); return; }
        if (P.n-- <= 0) { toyDrop(p); return; }
        var x = Math.random();
        if (x < 0.5) {             // toss it ahead and run after it
          var x0 = camX, m = mouthAt(p), dir = r.x < x0 + VW * 0.3 ? 1 : r.x > x0 + VW * 0.7 ? -1 : r.face, mg = 30;
          var tx = clamp(r.x + dir * rnd(90, 170), x0 + mg, x0 + VW - mg), ty = clamp(r.y + rnd(-40, 40), floorY(0.05), floorY(1));
          P.ph = 'fly'; P.fly = { x0: m.x, y0: m.y, x1: tx, y1: ty, g0: r.y, t: 0, dur: 0.8, h: rnd(50, 90), k: toyK(p, it) };
          r.toy = null; r.face = dir; r.hop = 0; ctx.sfx('whoosh');
        } else if (x < 0.75) {     // shake it
          r.wig = 1.2; r.happy = 1.2; ctx.sfx(it.k === 'kaczuszka' ? 'bubble' : 'tap');
          later(function () { toyNext(p); }, 1200);
        } else {                   // trot around with it
          var mg2 = edge(p);
          callTo(p, rnd(camX + mg2, camX + VW - mg2), floorY(rnd(0.1, 0.95)), function () { R(p).happy = 1; toyNext(p); }, 1.7);
        }
      }
      function toyDrop(p) {
        var P = toyPlay, r = R(p), it = itemById(P.it);
        if (it) { var m = mouthAt(p); setIPos(it, clamp(m.x + r.face * 8, 20, LW - 20), r.y + 3); it.f = r.face < 0; }
        r.toy = null; delete toyHeld[P.it]; toyPlay = null;
        r.happy = 1.4; r.wagT = 1.2; r.wanderT = rnd(3, 6); ctx.sfx('land');
        addNeed(p, 'fun', 3, PET_FUN_CAP); ctx.stat('toys', 1);
        persist();
      }
      // something else happens (a bath, sleep, food, the meadow...): the toy is left where it is now
      function toyStop() {
        var P = toyPlay; if (!P) return; toyPlay = null;
        var p = byId(P.id), it = itemById(P.it), r = p && rt[p.id];
        if (it && toyHeld[it.id]) {
          if (P.fly) setIPos(it, P.fly.x1, P.fly.y1);
          else if (r && p.home) setIPos(it, clamp(r.x + r.face * 20, 20, LW - 20), r.y + 3);
        }
        if (it) delete toyHeld[it.id];
        if (r) { r.toy = null; if (r.call && r.call.cb) r.call = null; }
        persist();
      }
      function toyTick(dt) {
        var P = toyPlay;
        if (P) {
          var p = byId(P.id);
          if (!p || !p.home || p.asleep) { toyStop(); return; }
          if (P.ph === 'fly') {
            var F = P.fly; F.t += dt / F.dur;
            if (F.t >= 1) {
              var it = itemById(P.it); if (it) setIPos(it, F.x1, F.y1);
              delete toyHeld[P.it]; P.fly = null; P.ph = 'chase'; ctx.sfx('land');
              var r = R(p), side = r.x < F.x1 ? -1 : 1, cat = !!SP[p.sp].cat;
              callTo(p, F.x1 + side * 18 * petScale(p), F.y1 - 2, function () { if (cat || Math.random() < 0.4) R(p).hop = 0; toyPick(p); }, 2.3);
            }
          }
          return;
        }
        toyT -= dt; if (toyT > 0) return;
        toyT = rnd(12, 24);
        if (!playQuiet() || trickBar) return;
        var toys = toyItems().filter(function (it) { return onScreen(ipos(it).x, -30); }); if (!toys.length) return;
        var pets = homePets().filter(function (q) { var r = rt[q.id]; return !q.asleep && r && onScreen(r.x, VW * 0.3) && !busy(q, r) && !inPlay(q) && !(duo && (duo.a === q.id || duo.b === q.id)); });
        if (!pets.length) return;
        var p2 = pick(pets), cat2 = !!SP[p2.sp].cat;
        var pref = toys.filter(function (it) { return cat2 ? (it.k === 'mysz' || it.k === 'klebek' || it.k === 'dzwonek' || it.k === 'sznurek') : it.k !== 'mysz'; });
        startToy(p2, pick(pref.length && Math.random() < 0.75 ? pref : toys), false);
      }
      function drawToyAt(it, x, y, k, rot) {
        var I = DI(it.k); if (!I) return;
        g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(IS * k, IS * k); if (it.f) g.scale(-1, 1);
        g.translate(0, (I.h || 20) / 2);   // the toy's middle at (x, y)
        if (I.own) I.draw(g, DECO_LW / (IS * k), T, it);
        else NG.roomArt.drawItem(g, it.k, T, { up: y / (IS * k), id: it.id, f: !!it.f }, DECO_LW / (IS * k));
        g.restore();
      }
      function drawToyFly() {
        var P = toyPlay; if (!P || !P.fly || mode !== 'home') return;
        var F = P.fly, it = itemById(P.it); if (!it) return;
        var k = clamp(F.t, 0, 1), x = F.x0 + (F.x1 - F.x0) * k, gy = F.g0 + (F.y1 - F.g0) * k;
        var y = F.y0 + (F.y1 - F.y0) * k - 4 * F.h * k * (1 - k), I = DI(it.k), ks = F.k + (1 - F.k) * k;
        g.beginPath(); g.ellipse(x, gy + 1, (I.w || 30) * IS * ks * 0.35, 3, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(60,40,20,.13)'; g.fill();
        drawToyAt(it, x, y - (I.h || 20) * IS * ks * 0.5 * k, ks, reduce ? 0 : k * Math.PI * 2 * (F.x1 > F.x0 ? 1 : -1));
      }

      function placed(k) { var n = 0; save.deco.items.forEach(function (it) { if (it.k === k) n++; }); return n; }
      function inBox(k) { return Math.max(0, (save.deco.owned[k] || 0) - placed(k)); }
      function boxTotal() { var n = 0; DC.list.forEach(function (I) { n += inBox(I.k); }); return n; }
      function updateDecoBar() { if (!boxBadge) return; var n = boxTotal(); boxBadge.hidden = !n; boxBadge.textContent = n; }
      function defaultSpot(I, d) {
        var band = LH - FY, x = viewX(0.22, 0.78), y;
        if (I.at === 'wall') y = clamp(FY * rnd(0.45, 0.7), d.h + 14, FY - 14);
        else if (I.at === 'ceil') y = d.h + rnd(18, 44) * IS;
        else if (I.at === 'rug') y = FY + band * rnd(0.55, 0.75);
        else y = FY + band * rnd(0.3, 0.8);
        return { x: x, y: y };
      }
      function decoAdd(k) {
        var dc = save.deco, I = DI(k), it = { id: dc.nextId++, k: k, x: 0.5, y: 0.5, f: false, dz: 0 }, sp = defaultSpot(I, idims(I));
        setIPos(it, sp.x, sp.y);
        dc.items.push(it);
        return it;
      }
      function decoHello(it, text) {
        var p = ipos(it);
        popText(text, p.x, p.y - p.d.h - 12, PURPLE, 1.6);
        if (!reduce) burst('spark', p.x, p.y - p.d.h / 2, 4);
      }
      // a thing dropped onto a bigger one (a teddy on the bed, a flower on the chest) is drawn in front of it
      function settleOnTop(it) {
        if (DI(it.k).L !== 2) return;
        it.dz = 0;
        var p = ipos(it), best = null;
        save.deco.items.forEach(function (o) {
          if (o === it || !DC.by[o.k] || DI(o.k).L !== 2) return;
          var op = ipos(o);
          if (Math.abs(p.x - op.x) < op.d.w / 2 && p.y < op.y && p.y > op.y - op.d.h) { var k = ikey(o, op); if (best == null || k > best) best = k; }
        });
        if (best != null && best >= p.y) it.dz = clamp((best + 0.5 - p.y) / LH, -0.5, 0.5);
      }
      function overlapping(it) {
        var b = ibox(it), out = [];
        save.deco.items.forEach(function (o) {
          if (o === it || !DC.by[o.k] || DI(o.k).L !== DI(it.k).L) return;
          var c = ibox(o); if (c.l < b.r && c.r > b.l && c.t < b.b && c.b > b.t) out.push(o);
        });
        return out;
      }
      function decoSelect(it) {
        decoSel = it; decoTip.hidden = true; tools.hidden = false; placeTools();
        tools.style.animation = 'none'; void tools.offsetWidth; tools.style.animation = '';
      }
      function decoDeselect() { decoSel = null; tools.hidden = true; }
      function placeTools() {
        if (!decoSel) return;
        var b = ibox(decoSel), tw = tools.offsetWidth || 260, th = tools.offsetHeight || 64;
        var top = b.t * S - th - 8;
        if (top < 6) top = Math.min(b.b * S + 8, H - th - 6);
        if (top < 6) top = 6;
        tools.style.left = clamp(((b.l + b.r) / 2 - camX) * S - tw / 2, 6, Math.max(6, W - tw - 6)) + 'px';
        tools.style.top = top + 'px';
      }
      function decoTool(a) {
        var it = decoSel, items = save.deco.items, i = items.indexOf(it);
        if (!it || i < 0) { decoDeselect(); return; }
        if (a === 'stow') {
          items.splice(i, 1); decoDeselect(); persist(); ctx.sfx('pop'); updateDecoBar();
          if (boxBadge && !reduce) { boxBadge.classList.remove('bump'); void boxBadge.offsetWidth; boxBadge.classList.add('bump'); }
          return;
        }
        if (a === 'flip') { it.f = !it.f; ctx.sfx('swap'); }
        else if (DI(it.k).L === 2) {
          // standing things: change the depth only against the things it touches
          var p = ipos(it), mine = ikey(it, p), ks = overlapping(it).map(function (o) { return ikey(o); });
          // (its own spot is enough when that already does it, so pets still pass it the natural way)
          if (a === 'front') { var mx = Math.max.apply(null, ks.concat([-1e9])); if (mx >= mine) it.dz = p.y > mx ? 0 : clamp((mx + 0.5 - p.y) / LH, -0.5, 0.5); }
          else { var mn = Math.min.apply(null, ks.concat([1e9])); if (mn <= mine) it.dz = p.y < mn ? 0 : clamp((mn - 0.5 - p.y) / LH, -0.5, 0.5); }
          ctx.sfx('tap');
        } else {
          items.splice(i, 1);
          if (a === 'front') items.push(it); else items.unshift(it);
          ctx.sfx('tap');
        }
        persist(); placeTools();
      }
      function decoDown(e, q) {
        var list = [];
        decoItems().forEach(function (it, i) { var ip = ipos(it), L = DI(it.k).L; list.push({ it: it, ip: ip, o: L === 2 ? 1e7 + ikey(it, ip) : L * 1e6 + i }); });
        list.sort(function (a, b) { return a.o - b.o; });
        for (var i = list.length - 1; i >= 0; i--) {
          var b = ibox(list[i].it, list[i].ip);
          if (q.x >= b.l && q.x <= b.r && q.y >= b.t && q.y <= b.b) {
            capture(e);
            drag = { kind: 'item', it: list[i].it, ox: q.x - list[i].ip.x, oy: q.y - list[i].ip.y, sx: q.x, sy: q.y, moving: false };
            return;
          }
        }
        if (decoSel) decoDeselect();
      }
      function decoMove(q) {
        var dd = drag;
        if (!dd.moving && Math.hypot(q.x - dd.sx, q.y - dd.sy) * S > 8) {
          dd.moving = true; decoDeselect(); decoTip.hidden = true; ctx.sfx('tap');
          var a = save.deco.items, i = a.indexOf(dd.it);
          if (i >= 0) { a.splice(i, 1); a.push(dd.it); }     // on top of its layer
        }
        if (dd.moving) { dd.it.dz = 0; setIPos(dd.it, clamp(q.x - dd.ox, camX, camX + VW), q.y - dd.oy); }
      }
      function decoUp() {
        var dd = drag; drag = null;
        if (!dd || save.deco.items.indexOf(dd.it) < 0) return;
        if (dd.moving) { settleOnTop(dd.it); persist(); ctx.sfx('place'); return; }
        if (decoSel === dd.it) { decoDeselect(); return; }
        decoSelect(dd.it);
        if (dd.it.k === 'pianinko' || PLUSH[dd.it.k]) thingTap(dd.it); else ctx.sfx('tap');
      }
      function enterDeco() {
        if (mode !== 'home' || food || overlay || panel || sheet || bellyBusy() || !DC.ok) return;
        stopPlay(); duo = null;
        homePets().forEach(function (p) { var r = R(p); r.walking = false; r.tx = r.x; r.ty = r.y; r.visit = null; });
        ctx.sfx('open');
        setMode('deco');
        if (!save.deco.items.length && !boxTotal()) later(function () { if (mode === 'deco' && !sheet) openDecoShop(); }, 300);
      }
      function leaveDeco() {
        if (mode !== 'deco') return;
        if (sheet) closeSheet();
        drag = null; persist(); pkStat();
        setMode('home'); bringPets(room);
        var p = sel();
        if (p && !p.asleep) { R(p).hop = 0; R(p).happy = 1.2; say(p, pick(['Ale ładnie!', 'Pięknie tu!', 'Jak przytulnie!']), 1.8); }
      }
      // wallpapers and floors are bought once and chosen for the room on the screen
      function setSurf(kind, k) { var rs = save.deco.rooms[room]; if (kind === 'w') rs.wall = k; else rs.floor = k; bgDirty = true; persist(); }
      function buySurf(kind, B, S2) {
        var list = kind === 'w' ? save.deco.walls : save.deco.floors;
        if (list.indexOf(B.k) >= 0 || B.lv > ctx.level()) return;
        if (!ctx.spend(B.p, (kind === 'w' ? 'tapeta: ' : 'podłoga: ') + B.n)) { poor(S2); return; }
        list.push(B.k); setSurf(kind, B.k);
        ctx.sfx('buy'); later(function () { ctx.sfx('paint'); }, 160); ctx.sticker('decor');
        if (kind === 'w' && room === 3) NG.meta.sticker('pokoik', 'tapeta', ctx.toast);   // the old Pokoik sticker, now in the bedroom
        ctx.toast(kind === 'w' ? 'Nowa tapeta: ' + B.n + '!' : 'Nowa podłoga: ' + B.n + '!');
        S2.keepScroll = true; S2.render();
      }
      function buyDeco(I, S2) {
        if (I.lv > ctx.level()) return;
        if (!ctx.spend(I.p, I.n)) { poor(S2); return; }
        var dc = save.deco;
        dc.owned[I.k] = Math.min(99, (dc.owned[I.k] || 0) + 1);
        ctx.sfx('buy'); ctx.sticker('decor');
        var it = dc.items.length < DECO_MAX ? decoAdd(I.k) : null;
        persist(); closeSheet(); updateDecoBar();
        if (it) { decoSelect(it); decoHello(it, I.n); later(function () { ctx.sfx('place'); }, 140); }
        else ctx.toast('W domku jest pełno. ' + I.n + ' czeka w pudle.');
      }
      // the old Pokoik medals (5, 15, 30 things) count the things standing in the bedroom
      function pkStat() {
        var n = 0;
        save.deco.items.forEach(function (it) { if (it.x != null && it.x * WORLD >= WORLD - 1) n++; });
        if (n && NG.impl.pokoik) NG.meta.stat('pokoik', 'owned', n, 'max', ctx.toast);
      }
      // ---------- Zdjęcie (from the old Pokoik): the room on the screen as a polaroid, only to admire ----------
      var photo = null;
      function takePhoto() {
        if (photo || mode !== 'deco' || sheet || drag) return;
        decoDeselect(); draw();
        var url = '';
        try { url = cv.toDataURL('image/jpeg', 0.85); } catch (e) {}
        polaroid(url, ROOM_N[room] + ' · ' + pick(['Ale pięknie!', 'Super pokój!', 'Jak przytulnie!', 'Cudownie!']));
        if (NG.impl.pokoik) NG.meta.sticker('pokoik', 'zdjecie', ctx.toast);
      }
      // a picture as a polaroid with confetti over the game (Zdjęcie in Urządź, the family photo); done() after "Super!"
      function polaroid(url, caption, done) {
        var ov = document.createElement('div'); ov.className = 'zw-photo';
        var pol = document.createElement('div'); pol.className = 'zw-pol';
        pol.innerHTML = (url ? '<img alt="">' : '') + '<p></p>';
        if (url) pol.querySelector('img').src = url;
        pol.querySelector('p').textContent = caption;
        var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ng-btn'; ok.textContent = 'Super!';
        ov.appendChild(pol); ov.appendChild(ok);
        if (!reduce) {
          var cols = ['#f47fb0', '#ffd36e', '#6fb7ff', '#6fd3a0', '#b892e0', '#e2533f'];
          for (var i = 0; i < 28; i++) {
            var c = document.createElement('span'); c.className = 'zw-conf';
            c.style.left = (Math.random() * 100) + '%'; c.style.background = cols[i % cols.length];
            c.style.animationDelay = (Math.random() * 0.8) + 's'; c.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
            ov.appendChild(c);
          }
        }
        var flash = document.createElement('div'); flash.className = 'zw-flash'; if (reduce) flash.style.animationDuration = '0.2s';
        ov.appendChild(flash);
        root.appendChild(ov); photo = ov;
        ctx.sfx('click'); later(function () { ctx.sfx('win'); }, 260);
        function shut() { if (!photo) return; photo.remove(); photo = null; ctx.sfx('close'); if (done) done(); }
        ok.onclick = shut;
        ov.addEventListener('pointerdown', function (e) { if (e.target === ov) shut(); });
      }
      function lockTag(lv) { var s2 = document.createElement('span'); s2.className = 'zw-lockt'; s2.textContent = 'od poziomu ' + lv; return s2; }
      function openDecoShop(tab) {
        decoDeselect();
        openSheet('Sklep do domku', function (body, S2) {
          var t = S2.data.tab || tab || 'meble', lvl = ctx.level(), bal = ctx.balance(), dc = save.deco;
          S2.data.tab = t; body.classList.add('zw-two');
          var seg = document.createElement('div'); seg.className = 'zw-seg zw-tabs';
          [['meble', 'Meble'], ['ozdoby', 'Ozdoby'], ['zabawki', 'Zabawki'], ['w', 'Tapety'], ['f', 'Podłogi']].forEach(function (d) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = d[1]; if (d[0] === t) b.className = 'on';
            b.onclick = function () { if (S2.data.tab === d[0] || sheet !== S2) return; S2.data.tab = d[0]; ctx.sfx('tap'); S2.render(); };
            seg.appendChild(b);
          });
          body.appendChild(seg);
          if (t === 'w' || t === 'f') {
            var list = t === 'w' ? DC.walls : DC.floors, own = t === 'w' ? dc.walls : dc.floors, cur = t === 'w' ? dc.rooms[room].wall : dc.rooms[room].floor;
            note(body, (t === 'w' ? 'Tapeta do pokoju: ' : 'Podłoga do pokoju: ') + ROOM_N[room] + '. Kupujesz raz i wybierasz w każdym pokoju.');
            list.forEach(function (B) {
              var have = own.indexOf(B.k) >= 0, locked = !have && B.lv > lvl, b;
              if (B.k === cur) b = btn('Teraz', null, 'pick', true);
              else if (have) b = btn('Wybierz', function () { if (!live(S2)) return; setSurf(t, B.k); ctx.sfx('paint'); S2.keepScroll = true; S2.render(); }, 'pick');
              else if (locked) b = lockTag(B.lv);
              else b = btn(B.p + ' ★', function () { if (live(S2)) buySurf(t, B, S2); }, '', B.p > bal);
              var nm = B.k === 'dom' ? (t === 'w' ? DOM_WALL_N : DOM_FLOOR_N)[room] : B.n;
              var r = row(body, decoSurfThumb(t, B, room), nm, have && B.k !== cur ? 'masz' : '', b, B.k === cur ? 'cur' : locked ? 'lock' : '');
              r.querySelector('img').className = 'wide';
            });
          } else {
            note(body, t === 'meble' ? 'Kupiona rzecz staje w domku. Przesuń ją palcem.' : t === 'zabawki' ? 'Zwierzątka same bawią się zabawkami. Dotknij zabawki w domku, a zwierzątko po nią przybiegnie!' : 'Ozdoby i lampki do domku.');
            DC.list.forEach(function (I) {
              if (I.cat !== t) return;
              if (I.farm) { vaseRow(body, S2, I); return; }
              var have = dc.owned[I.k] || 0, locked = I.lv > lvl;
              var b = locked ? lockTag(I.lv) : btn(I.p + ' ★', function () { if (live(S2)) buyDeco(I, S2); }, '', I.p > bal);
              row(body, decoThumb(I, locked), I.n, have ? 'masz: ' + have : I.pet ? 'dla zwierzątek' : '', b, locked ? 'lock' : '', !have && I.pet ? 'fav' : '');
            });
          }
          if (bal < 60) note(body, 'Za mało gwiazdek? Zbieraj je w nauce!', 'warn');
        });
      }
      // ---------- Farma 6: the vase with a bouquet from the child's farm (NG.farmVase in games/farma-linki.js) ----------
      // Not bought: the first bouquet from the farm pantry brings the vase, a later one replaces the bouquet in it (the old
      // one is not given back). No stars either way; the pets come to sniff it (VISIT), with no love points.
      function vaseRow(body, S2, I) {
        var F = NG.farmVase; if (!F) return;
        var dc = save.deco, have = dc.owned.wazon || 0, list = F.list();
        if (!have && !list.length && !(NG.farma && NG.farma.kuchnia)) return;   // an app without the farm kitchen: no vase row
        var b = have ? btn('Zmień bukiet', function () { if (live(S2)) { S2.data.vase = !S2.data.vase; ctx.sfx('tap'); S2.keepScroll = true; S2.render(); } }, 'pick', !list.length)
          : btn('Z farmy', function () { if (live(S2)) { S2.data.vase = !S2.data.vase; ctx.sfx('tap'); S2.keepScroll = true; S2.render(); } }, 'pick', !list.length);
        var sub = have ? 'z Twojej farmy: ' + F.name(VASE_BQ) : list.length ? 'z Twojej farmy: wybierz bukiet' : 'zwiąż bukiet w kuchni na Farmie';
        row(body, decoThumb(I, false), I.n, sub, b, '', 'fav');
        if (!S2.data.vase || !list.length) return;
        list.forEach(function (B) {
          var r = row(body, F.pic(B.k, 120) || decoThumb(I, false), B.n, 'w spiżarni: ' + B.have, btn('Do wazonu', function () { if (live(S2)) putBouquet(B.k, S2); }), 'zw-sub');
          r.style.marginLeft = '22px';
        });
      }
      function putBouquet(k, S2) {
        var dc = save.deco, first = !dc.owned.wazon;
        if (!NG.farmVase || !NG.farmVase.take(k)) { ctx.toast('Tego bukietu już nie ma w spiżarni.'); S2.render(); return; }
        dc.vase = { bq: k }; VASE_BQ = k;
        ctx.sticker('wazon');
        if (first) {
          dc.owned.wazon = 1;
          var it = dc.items.length < DECO_MAX ? decoAdd('wazon') : null;
          persist(); closeSheet(); updateDecoBar(); ctx.sfx('buy');
          if (it) { decoSelect(it); decoHello(it, 'Bukiet z Twojej farmy!'); later(function () { ctx.sfx('place'); }, 140); }
          else ctx.toast('W domku jest pełno. Wazon czeka w pudle.');
          return;
        }
        persist(); closeSheet(); ctx.sfx('pop');
        var placedIt = null; dc.items.forEach(function (o) { if (o.k === 'wazon') placedIt = o; });
        if (placedIt && mode === 'deco') { decoSelect(placedIt); decoHello(placedIt, 'Nowy bukiet!'); }
        ctx.toast(placedIt ? 'Nowy bukiet w wazonie: ' + NG.farmVase.name(k) + '!' : 'Nowy bukiet w wazonie. Wazon czeka w pudle.');
      }
      function openDecoBox() {
        decoDeselect();
        openSheet('Pudło', function (body, S2) {
          var grid = document.createElement('div'), any = false; grid.className = 'zw-grid';
          DC.list.forEach(function (I) {
            var n = inBox(I.k); if (!n) return; any = true;
            var c = document.createElement('button'); c.type = 'button'; c.className = 'zw-cell';
            c.innerHTML = '<img alt=""><span></span>' + (n > 1 ? '<i>×' + n + '</i>' : '');
            c.querySelector('img').src = decoThumb(I, false); c.querySelector('span').textContent = I.n;
            c.onclick = function () { if (live(S2)) takeOut(I); };
            grid.appendChild(c);
          });
          if (any) { note(body, 'Dotknij rzeczy, żeby postawić ją w domku.'); body.appendChild(grid); }
          else note(body, 'Pudło jest puste. Tu czekają rzeczy, które schowasz.');
        });
      }
      function takeOut(I) {
        if (!inBox(I.k)) return;
        if (save.deco.items.length >= DECO_MAX) { ctx.toast('W domku nie ma już miejsca.'); ctx.sfx('error'); return; }
        var it = decoAdd(I.k);
        persist(); closeSheet(); updateDecoBar();
        ctx.sfx('pop'); later(function () { ctx.sfx('place'); }, 120);
        decoSelect(it); decoHello(it, I.n);
      }

      // ---------- input ----------
      function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / S + (house() ? camX : 0), y: (e.clientY - r.top) / S }; }

      function capture(e) { try { cv.setPointerCapture(e.pointerId); } catch (er) {} }
      function onDown(e) {
        if (e.button > 0 || overlay) return;
        var q = pos(e);
        if (mode === 'deco') { decoDown(e, q); e.preventDefault(); return; }
        if (mode === 'home') {
          if (kiss) { e.preventDefault(); return; }
          stopPlay(); playT = Math.max(playT, 10);
          if (food) return;
          for (var mi = 0; mi < markers.length; mi++) {
            var mk = markers[mi];
            if (Math.hypot(q.x - camX - mk.x, q.y - mk.y) < mk.r) { var mp0 = byId(mk.id); if (mp0) { goRoom(roomOf(R(mp0).x)); if (mp0.id !== save.sel) select(mp0); ctx.sfx('whoosh'); } e.preventDefault(); return; }
          }
          if (gift && Math.hypot(q.x - gift.x, q.y - (gift.y - 12 / Z)) < 36 / Z) { takeGift(); e.preventDefault(); return; }
          var th = !petAt(q.x, q.y) && tapThingAt(q.x, q.y);
          if (th) { thingTap(th); if (!TOY_K[th.k]) { e.preventDefault(); return; } }   // a plush toy also calls the pet to play
          var tq = !petAt(q.x, q.y) && toyAt(q.x, q.y), ts = sel();
          if (tq && ts && !ts.asleep) {
            if (toyPlay && toyPlay.id === ts.id) toyStop();
            if (startToy(ts, tq, true)) { ctx.sfx('tap'); if (!speech) say(ts, pick(['Już biegnę!', 'Zabawka!', 'Hura!']), 1.2); e.preventDefault(); return; }
          }
          var p0 = sel();
          if (p0 && q.x > plate.x && q.x < plate.x + plate.w && q.y > plate.y - 14 && q.y < plate.y + plate.h + 6) { ctx.sfx('tap'); openRename(p0); return; }
          var p = petAt(q.x, q.y);
          if (p && R(p).call && !R(p).call.cb) R(p).call = null;
          var sp1 = sel(), tb = !p && sp1 && !sp1.asleep && tubAt(q.x, q.y);
          if (tb) { ctx.sfx('tap'); bathEntry(tb); e.preventDefault(); return; }
          var sf = !p && sp1 && !sp1.asleep && hearts(sp1) >= 1 && !R(sp1).carry && !R(sp1).trick && itemAt(q.x, q.y, 'kanapa');
          if (sf) {
            // a tap on a sofa: the chosen pet climbs onto it (in front of its seat, wherever the sofa stands)
            var sip = ipos(sf);
            if (toyPlay && toyPlay.id === sp1.id) toyStop();
            callTo(sp1, sip.x + rnd(-30, 30), Math.max(floorY(0.04), sip.y + 6), function () { var r9 = R(sp1); r9.happy = 1.6; r9.hop = 0; say(sp1, pick(VISIT.kanapa), 1.6); }, 2.2);
            ctx.sfx('tap'); e.preventDefault(); return;
          }
          if (!p) floorTap(e, q);
          else {
            capture(e);
            if (p.id !== save.sel) { select(p); drag = { kind: 'stroke', id: p.id, x: q.x, y: q.y }; }
            else if (p.asleep) { R(p).wig = 0.3; ctx.sfx('tap'); say(p, 'Chrr...', 1); }
            else { drag = { kind: 'stroke', id: p.id, x: q.x, y: q.y }; if (R(p).belly > 0) bellyRub(p, 20, q.x, q.y); else if (!(R(p).roll > 0)) petTap(p); }
          }
        } else if (mode === 'bath' && bath) {
          if (bathDown(q)) capture(e);
        } else if (mode === 'polana') {
          var list = meadowPets().slice().sort(function (a, b) { return MR(b).y - MR(a).y; });
          for (var i = 0; i < list.length; i++) {
            var mp = list[i], r = MR(mp), s = meadowScale(mp), G = geo(mp.sp, mp.stage);
            var lx = (q.x - r.x) / (s * r.face), ly = (q.y - r.y) / s;
            if (lx > G.x0 - 8 && lx < G.x1 + 8 && ly > G.top - 8 && ly < 6) { ctx.sfx('tap'); r.hop = 0; openMeadowPet(mp); break; }
          }
        } else if (GS && MG[mode] && !GS.done) {
          if (MG[mode].down(q)) capture(e);
        }
        e.preventDefault();
      }
      function onMove(e) {
        if (!drag) return;
        var q = pos(e);
        if (drag.kind === 'item') { decoMove(q); return; }
        if (drag.kind === 'call') { var cp = byId(drag.id); if (cp && cp.home && !cp.asleep && mode === 'home' && rt[cp.id] && !R(cp).carry && !R(cp).trick) callTo(cp, q.x, q.y); return; }
        if (drag.kind === 'stroke') {
          var p = byId(drag.id), d = Math.hypot(q.x - drag.x, q.y - drag.y);
          drag.x = q.x; drag.y = q.y;
          if (p && p.home && !p.asleep && mode === 'home' && petAt(q.x, q.y) === p) stroke(p, d, q.x, q.y);
        } else if (drag.kind === 'tool' && bath) bathMove(q); else if (GS && MG[mode] && MG[mode].move) MG[mode].move(q);
      }
      function onUp() { if (drag && drag.kind === 'item') { decoUp(); return; } if (GS && MG[mode] && MG[mode].up) MG[mode].up(); drag = null; }
      function onKey(e) { if (GS && MG[mode] && MG[mode].key) MG[mode].key(e); }
      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onUp);
      window.addEventListener('keydown', onKey);

      // ---------- update ----------
      function petTimers(p, dt) {
        var r = R(p);
        if (r.hop >= 0) { r.hop += dt / 0.45; if (r.hop >= 1) r.hop = -1; }
        if (r.wig > 0) r.wig = Math.max(0, r.wig - dt);
        if (r.ball > 0) r.ball = Math.max(0, r.ball - dt);
        if (r.happy > 0) r.happy = Math.max(0, r.happy - dt);
        if (r.purr > 0) r.purr = Math.max(0, r.purr - dt);
        if (r.wagT > 0) r.wagT = Math.max(0, r.wagT - dt);
        if (r.spin > 0) { r.spin += dt / 0.6; if (r.spin >= 1) r.spin = 0; }
        if (r.strokeT > 0) r.strokeT -= dt; else if (r.pm > 0) r.pm = Math.max(0, r.pm - dt * 0.15);
        r.earT -= dt;
        if (r.earT <= 0) { r.earT = rnd(3, 8); r.earP = 0.0001; }
        if (r.earP > 0) { r.earP += dt / 0.3; if (r.earP >= 1) r.earP = 0; }
        r.earK = r.earP > 0 ? Math.sin(r.earP * Math.PI) * 0.35 : 0;
        if (r.roll > 0) r.roll = Math.max(0, r.roll - dt);
        if (r.trick) {
          r.trick.t += dt / r.trick.dur;
          if (r.trick.t >= 1) {
            r.trick = null; r.happy = 1.4; r.wagT = 1.2; burst('spark', r.x, r.y - 44 * petScale(p), 3);
            addNeed(p, 'fun', 2, PET_FUN_CAP); ctx.stat('tricks', 1); ctx.sticker('trick');
          }
        }
        if (r.yawn > 0) r.yawn = Math.max(0, r.yawn - dt);
        // a pet that needs something shows it now and then: yawns, a rumbling tummy, a sigh (dirt shows by itself)
        if (mode === 'home' && !p.asleep && !food) {
          r.moodT = (r.moodT == null ? rnd(2, 6) : r.moodT) - dt;
          if (r.moodT <= 0) {
            r.moodT = rnd(6, 11);
            var s0 = petScale(p), want = NEEDS.filter(function (k) { return p.needs[k] < LOW_NEED; });
            if (want.length && !(r.happy > 0) && !(r.belly > 0)) {
              var k = pick(want), hx = r.x + r.face * 14 * s0, hy = r.y - 34 * s0;
              if (k === 'sleep') { r.yawn = 1.4; popText(pick(['Ziew...', 'Aaaa... ziew!', 'Ziew!']), hx, hy, PURPLE, 1.8); }
              else if (k === 'food') { r.wig = Math.max(r.wig, 0.45); popText(pick(['Burrr!', 'Burczy mi...', 'Burr burr!']), r.x, r.y - 18 * s0, '#d9622b', 1.8); }
              else if (k === 'fun') { popText(pick(['Eh... nudno.', 'Nudzę się...', 'Ehh...']), hx, hy, MUTED, 1.8); }
              else { popText(pick(['Fuj, śmierdzę!', 'Pfu...', 'Fe!']), hx, hy, '#5e8a2e', 1.8); }
            }
          }
        }
        if (r.belly > 0) {
          r.belly -= dt;
          if (r.belly <= 0) {
            r.belly = 0; r.rollIn = false; r.roll = reduce ? 0 : 0.4; r.happy = 1.5; say(p, r.rubbed ? 'Ale było miło!' : 'Hop, wstaję!', 1.6);
            if (r.rubbed && hearts(p) >= 5 && T - kissAt > 180) later(function () { startKiss(p); }, 900);
          }
        }
      }
      function wander(p, r, dt) {
        r.wanderT -= dt;
        if (r.wanderT <= 0) {
          r.wanderT = rnd(3, 7);
          r.visit = Math.random() < 0.25 ? visitSpot(p) : null;
          if (r.visit) { r.tx = r.visit.x; r.ty = r.visit.y; r.wanderT = rnd(6, 9); return moveTo(p, r, r.tx, r.ty, dt, 1); }
          var best = null, bd = -1;
          for (var i = 0; i < 6; i++) {
            var mg = edge(p), cx = wanderX(p, mg), cy = floorY(rnd(0, 1)), md = 1e9;
            homePets().forEach(function (q) { if (q !== p) { var rq = R(q); md = Math.min(md, Math.hypot(rq.x - cx, (rq.y - cy) * 2)); } });
            if (md > bd) { bd = md; best = [cx, cy]; }
          }
          r.tx = best[0]; r.ty = best[1];
        }
        if (moveTo(p, r, r.tx, r.ty, dt, 1) && r.visit) { visitReact(p, r, r.visit); r.visit = null; }
      }
      function wanderX(p, mg) { return roomX(p, mg); }   // pets stay in their room (they come along when the child goes elsewhere)
      function moveTo(p, r, tx, ty, dt, k) {
        var dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy * 1.6);
        if (d > 2) {
          r.walking = true; if (Math.abs(dx) > 1.5) r.face = dx > 0 ? 1 : -1;
          var sp = 34 * dt * HS / 2 * (k || 1) * (p.stage === 0 ? 0.8 : 1) * (isTired(p) ? 0.6 : 1), st = Math.min(1, sp / d);
          r.x += dx * st; r.y += dy * st; r.legs += dt * (p.stage === 0 ? 11 : 9);
          return false;
        }
        r.walking = false; return true;
      }
      function busy(p, r) { return !!eatOf(p) || r.belly > 0 || r.roll > 0 || (drag && drag.id === p.id) || r.hop >= 0 || r.ball > 0 || r.spin > 0 || !!r.call || !!r.carry || !!r.trick || !!r.toy || !!(toyPlay && toyPlay.id === p.id); }
      function updateDuo(dt) {
        if (play) return;
        if (!duo) {
          duoT -= dt;
          if (duoT > 0) return;
          duoT = rnd(14, 22);
          var free = homePets().filter(function (p) { return !p.asleep && !busy(p, R(p)) && onScreen(R(p).x, VW * 0.3); });
          if (free.length < 2) return;
          free.sort(function () { return Math.random() - 0.5; });
          var A = free[0], B = free[1], ra = R(A), rb = R(B), mx = clamp((ra.x + rb.x) / 2, camX + VW * 0.25, camX + VW * 0.75), my = (ra.y + rb.y) / 2, gap = 24 * HS * crowd();
          duo = { a: A.id, b: B.id, phase: 'go', t: 0, ax: mx - gap, bx: mx + gap, y: my };
          return;
        }
        var a = byId(duo.a), b = byId(duo.b);
        if (!a || !b || !a.home || !b.home || a.asleep || b.asleep) { duo = null; return; }
        var ra2 = R(a), rb2 = R(b);
        duo.t += dt;
        if (duo.phase === 'go') {
          var okA = busy(a, ra2) || moveTo(a, ra2, duo.ax, duo.y, dt, 1.4), okB = busy(b, rb2) || moveTo(b, rb2, duo.bx, duo.y, dt, 1.4);
          if ((okA && okB) || duo.t > 5) {
            duo.phase = 'play'; duo.t = 0; ra2.face = 1; rb2.face = -1; ra2.walking = rb2.walking = false;
            if (!speech) say(a, pick(['Bawimy się?', 'Gonimy się!', 'Hop, hop!', 'Cześć, ' + b.name + '!']), 1.6);
          }
        } else {
          var beat = Math.floor(duo.t / 0.45);
          if (beat !== duo.beat) {
            duo.beat = beat;
            var who = beat % 2 ? rb2 : ra2; if (who.hop < 0) { who.hop = 0; }
            if (beat % 2 === 0) burst(beat % 4 ? 'heart' : 'note', (ra2.x + rb2.x) / 2, Math.min(ra2.y, rb2.y) - 45 * HS * crowd(), 1, { col: PURPLE });
          }
          if (duo.t > 2.7) {
            addNeed(a, 'fun', 3, PET_FUN_CAP); addNeed(b, 'fun', 3, PET_FUN_CAP);
            ra2.happy = rb2.happy = 1; ra2.wanderT = rnd(1, 3); rb2.wanderT = rnd(1, 3);
            duo = null;
          }
        }
      }
      // ---------- pets playing together on their own (cosmetic: no needs, points or saves) ----------
      // play = { k: ball|chase|hug|calm, a, b, c (a third pet watching), ph (phase), t (in phase), T (total), ... }
      function inPlay(p) { return !!play && (play.a === p.id || play.b === p.id || play.c === p.id); }
      function playable(p) { var r = p && p.home && !p.asleep && rt[p.id]; return !!r && !(r.belly > 0 || r.roll > 0 || r.ball > 0 || r.spin > 0 || (drag && drag.id === p.id) || r.call || r.carry || r.trick || r.toy || (toyPlay && toyPlay.id === p.id)); }
      function playQuiet() { return mode === 'home' && running && !overlay && !panel && !sheet && !food && !bath && !drag && !GS && !duo && !growQ.length && !kiss && !gift; }
      function stopPlay() {
        if (!play) return;
        [play.a, play.b, play.c].forEach(function (id) { var r = id && rt[id]; if (r) { r.walking = false; r.tx = r.x; r.ty = r.y; r.wanderT = rnd(1.5, 3); } });
        play = null; playT = rnd(25, 60); duoT = Math.max(duoT, rnd(8, 14));
      }
      function faceUp(a, b) { var ra = R(a), rb = R(b); ra.face = rb.x >= ra.x ? 1 : -1; rb.face = -ra.face; }
      function gapTo(p, x) { var r = R(p); if (Math.abs(x - r.x) > 8) r.face = x > r.x ? 1 : -1; }
      // two spots at one depth, facing each other with `gap` units between the noses, inside the walls
      function pairSpots(A, B, gap) {
        var L = R(A).x <= R(B).x ? A : B, Rt = L === A ? B : A, rl = R(L), rq = R(Rt);
        var D = gap + geo(L.sp, L.stage).x1 * petScale(L) + geo(Rt.sp, Rt.stage).x1 * petScale(Rt), lo = Math.max(edge(L), camX + edge(L)), hi = Math.min(LW, camX + VW) - edge(Rt);
        D = Math.min(D, hi - lo);
        var x = clamp((rl.x + rq.x) / 2 - D / 2, lo, hi - D), o = { y: clearY([x, x + D], clamp((rl.y + rq.y) / 2, floorY(0.1), floorY(0.9)), [A.id, B.id]) };
        o[L.id] = x; o[Rt.id] = x + D;
        return o;
      }
      // a floor depth where no other pet stands at these x (keeps y0 when it is free)
      function clearY(xs, y0, skip) {
        var best = y0, bd = -1;
        [y0, floorY(0.1), floorY(0.4), floorY(0.7), floorY(0.95)].forEach(function (y, i) {
          var md = 1e9;
          homePets().forEach(function (o) { if (skip.indexOf(o.id) < 0) xs.forEach(function (x) { md = Math.min(md, Math.hypot(R(o).x - x, (R(o).y - y) * 1.5)); }); });
          if (i === 0 && md > 110) md = 1e10;
          if (md > bd) { bd = md; best = y; }
        });
        return best;
      }
      // the ball in a pet's mouth (the same spot and size as drawCritter's st.carry)
      function mouthAt(p) {
        var r = R(p), s = petScale(p), G = geo(p.sp, p.stage), hog = SP[p.sp].hog;
        var lx = hog ? 3 * G.kb + 28 * G.kh : G.hx + (G.mx + 1) * G.kh, ly = hog ? -14 * G.kb + 8 * G.kh : G.hy + (G.my + 2.5) * G.kh;
        return { x: r.x + r.face * lx * s, y: petY(p) + ly * s, r: (hog ? 4.2 : 4.6) * G.kh * s, rot: 0, a: 1 };
      }
      function startPlay(k) {
        if (play || !playQuiet()) return false;
        var free = homePets().filter(function (p) { return playable(p) && !busy(p, R(p)) && onScreen(R(p).x, VW * 0.3); });
        if (free.length < 2) return false;
        free.sort(function () { return Math.random() - 0.5; });
        var A = free[0], B = free[1], ra = R(A), rb = R(B);
        k = reduce ? 'calm' : (k === 'ball' || k === 'chase' || k === 'hug') ? k : pick(['ball', 'chase', 'hug']);
        play = { k: k, a: A.id, b: B.id, c: free[2] ? free[2].id : 0, ph: 'go', t: 0, T: 0, n: 3 + Math.floor(Math.random() * 3), hold: 0, fly: null, beat: -1 };
        if (k === 'ball' || k === 'hug') play.at = pairSpots(A, B, k === 'ball' ? clamp(VW * 0.3, 80, 190) : 2);
        else if (k === 'chase') {
          // round the rug: the runner does a lap, the chaser trots right behind its tail (no walls, no passing)
          var run = pick([A, B]), chs = run === A ? B : A;
          var E = play.E = { x: camX + VW / 2, y: floorY(0.5), rx: Math.max(10, Math.min(VW / 2 - Math.max(edge(A), edge(B)) - 4, VW * 0.32, 170)), ry: (floorY(1) - floorY(0)) * 0.45 };
          var ang = function (r) { return Math.atan2((r.y - E.y) / E.ry, (r.x - E.x) / E.rx); }, d = ang(R(run)) - ang(R(chs));
          play.run = run.id; play.chs = chs.id; play.dir = Math.sin(d) >= 0 ? 1 : -1; play.th = ang(R(run)); play.go = 0; play.ph = 'lap';
          play.lag = (-geo(run.sp, run.stage).x0 * petScale(run) + geo(chs.sp, chs.stage).x1 * petScale(chs) + 10) / ((E.rx + E.ry) / 2);
          if (!speech) say(run, pick(['Goń mnie!', 'Gonisz mnie!']), 1.6);
        } else { faceUp(A, B); ra.walking = rb.walking = false; play.ph = 'calm'; if (!speech) say(A, pick(['Cześć, ' + B.name + '!', 'Lubię Cię!']), 1.8); }
        return true;
      }
      function headsY(a, b) { return Math.min(petY(a) + geo(a.sp, a.stage).top * petScale(a), petY(b) + geo(b.sp, b.stage).top * petScale(b)) - 6; }
      function endPlay(a, b, who, line) {
        var P = play, ra = R(a), rb = R(b);
        P.ph = 'end'; P.t = 0; faceUp(a, b); ra.walking = rb.walking = false;
        ra.happy = rb.happy = 1.6;
        var c = P.c && byId(P.c); if (c) R(c).happy = 1;
        var hx = (ra.x + rb.x) / 2, hy = headsY(a, b);
        burst('heart', hx, hy, 3); if (P.k === 'ball') burst('spark', hx, hy, 2);
        if (line) say(who, line, 1.6);
        if (P.k !== 'calm') ctx.sfx('swap');
      }
      function updatePlay(dt) {
        if (!play) {
          if (playQuiet() || (duo && mode === 'home')) playT -= dt;   // the pets' own hop-together does not stop the clock
          if (playT > 0 || !playQuiet()) return;
          playT = rnd(4, 8);   // nobody free to play: look again soon
          startPlay();
          return;
        }
        var P = play, a = byId(P.a), b = byId(P.b), c = P.c ? byId(P.c) : null;
        if (!playQuiet() || !playable(a) || !playable(b)) { stopPlay(); return; }
        if (c && !playable(c)) { P.c = 0; c = null; }
        var ra = R(a), rb = R(b), hop = function (r) { if (r.hop < 0) r.hop = 0; };
        P.t += dt; P.T += dt;
        if (P.ph === 'end') { if (P.t > 1.4) stopPlay(); return; }
        if (P.T > 12) { endPlay(a, b); return; }   // safety net
        var mid = (ra.x + rb.x) / 2;
        if (P.k === 'calm') {
          var bt = Math.floor(P.t / 0.8);
          if (bt !== P.beat) { P.beat = bt; ra.happy = rb.happy = 1; burst('heart', mid, headsY(a, b), 2); }
          if (P.t > 3) endPlay(a, b);
        } else if (P.ph === 'go') {
          // walk to the spots, then turn to face each other
          var okA = moveTo(a, ra, P.at[a.id], P.at.y, dt, 1.4), okB = moveTo(b, rb, P.at[b.id], P.at.y, dt, 1.4);
          if (okA) gapTo(a, rb.x); if (okB) gapTo(b, ra.x);
          if ((okA && okB) || P.t > 4) {
            if (P.k === 'chase') { var w = byId(P.who); endPlay(a, b, w, vb(w.name, 'Złapałem Cię!', 'Złapałam Cię!')); return; }
            ra.walking = rb.walking = false; faceUp(a, b); P.ph = P.k === 'ball' ? 'hold' : 'hop'; P.t = 0; P.fy = (ra.y + rb.y) / 2;
            if (P.k === 'ball') { var h = Math.random() < 0.5 ? a : b; P.hold = h.id; R(h).happy = 0.8; if (!speech) say(h, 'Łap!', 1.2); }
          }
        } else if (P.ph === 'hold') {
          if (P.t > (P.thrown ? 0.4 : 0.6)) {
            var from = byId(P.hold), to = from === a ? b : a;
            if (!P.n) { endPlay(a, b, from, pick(['Jeszcze raz!', 'Ale zabawa!'])); return; }
            var d = Math.abs(R(to).x - R(from).x);
            P.fly = { f: from.id, to: to.id, t: 0, dur: 0.6 + d / 500, H: 26 + d * 0.22, bo: Math.random() < 0.35 };
            if (P.thrown && !speech && Math.random() < 0.3) say(from, 'Łap!', 0.9);
            P.hold = 0; P.n--; P.ph = 'fly'; P.t = 0; P.thrown = true;
          }
        } else if (P.ph === 'fly') {
          P.fly.t += dt;
          if (P.fly.t >= P.fly.dur) {
            var q = byId(P.fly.to), rq = R(q);
            P.hold = q.id; P.fly = null; P.ph = 'hold'; P.t = 0;
            hop(rq); rq.happy = Math.max(rq.happy, 0.9);
            if (P.n && !speech && Math.random() < 0.35) say(q, pick(['Mam!', 'Złapane!']), 1);
          }
        } else if (P.ph === 'hop') {
          // hug: hop together a few times, hearts between them
          var beat = Math.floor(P.t / 0.6);
          if (beat !== P.beat && beat < 4) {
            P.beat = beat; hop(ra); hop(rb); ra.happy = rb.happy = 0.7;
            burst('heart', mid, headsY(a, b), 1, { r: function () { return rnd(6, 10); } });
            if (beat === 0 && !speech) say(a, pick(['Hop, hop!', 'Przytulas!', 'Skaczemy!']), 1.4);
          }
          if (P.t > 2.5) endPlay(a, b, b, pick(['Lubię Cię!', 'Jeszcze raz!']));
        } else if (P.ph === 'lap') {
          // the runner follows a point going round the ellipse (the point waits if the runner lags), the chaser a point behind it
          var run = byId(P.run), chs = byId(P.chs), rr = R(run), rc = R(chs), E = P.E;
          var ex = function (th) { return E.x + Math.cos(th) * E.rx; }, ey = function (th) { return E.y + Math.sin(th) * E.ry; };
          if (Math.hypot(ex(P.th) - rr.x, ey(P.th) - rr.y) < 14) { var st = Math.PI * 2 / 4.2 * dt; P.th += P.dir * st; P.go += st; }
          moveTo(run, rr, ex(P.th), ey(P.th), dt, 3); moveTo(chs, rc, ex(P.th - P.dir * P.lag), ey(P.th - P.dir * P.lag), dt, 3.3);
          if (P.go > Math.PI && !P.mid) { P.mid = 1; if (!speech && Math.random() < 0.6) say(chs, 'Zaraz Cię złapię!', 1.4); }
          if (P.go >= Math.PI * 2) { P.ph = 'go'; P.t = 0; P.at = pairSpots(a, b, 4); P.who = chs.id; }   // caught: come together nose to nose
        }
        if (c) {   // the third pet watches the fun
          var rcw = R(c), fb = playBall();
          rcw.walking = false; gapTo(c, fb ? fb.x : (ra.x + rb.x) / 2);
        }
      }
      // where the ball is now: in a mouth or flying in an arc (with a bounce on the floor now and then)
      function playBall() {
        var P = play; if (!P || P.k !== 'ball' || (!P.hold && !P.fly)) return null;
        if (!P.fly) { var m = mouthAt(byId(P.hold)); if (P.ph === 'end') m.a = clamp((1.4 - P.t) / 0.4, 0, 1); return m; }
        var F = P.fly, A = mouthAt(byId(F.f)), B = mouthAt(byId(F.to)), k = clamp(F.t / F.dur, 0, 1), r = A.r + (B.r - A.r) * k, y;
        if (F.bo) { var fy = P.fy - r, k1 = k < 0.5 ? k * 2 : k * 2 - 1; y = k < 0.5 ? A.y + (fy - A.y) * k1 * k1 - 20 * k1 * (1 - k1) : fy + (B.y - fy) * (2 * k1 - k1 * k1) - 30 * k1 * (1 - k1); }
        else y = A.y + (B.y - A.y) * k - 4 * F.H * k * (1 - k);
        return { x: A.x + (B.x - A.x) * k, y: y, r: r, rot: P.T * 9 * (B.x > A.x ? 1 : -1), a: 1 };
      }
      function drawPlay(front) {
        var b = playBall(); if (!b) return;
        g.save(); g.globalAlpha = b.a;
        if (!front) { if (play.fly) { var w = b.r * clamp(1.2 - (play.fy - b.y) / 160, 0.5, 1.2); g.beginPath(); g.ellipse(b.x, play.fy + 1, w, w * 0.3, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(60,40,20,.15)'; g.fill(); } }
        else { g.translate(b.x, b.y); g.rotate(b.rot); THING.pilka(g, b.r); }
        g.restore();
      }
      function sleepTick(p, r, dt) {
        p.needs.sleep = Math.min(100, p.needs.sleep + SLEEP_GAIN_S * upV('bed') * dt);
        var sp = sleepSpot(p); if (moveTo(p, r, sp.x, sp.y, dt, 2.5) && sp.face) r.face = sp.face; r.walking = false;
        r.zT -= dt;
        if (r.zT <= 0) { r.zT = 1.1 + Math.random() * 0.3; var s = petScale(p); parts.push({ kind: 'z', x: r.x + 14 * s, y: r.y - 28 * s, vx: 14, vy: -26, t: 0, life: 2.4, r: 14 + Math.random() * 8 }); }
        if (p.needs.sleep >= 100 && r.wakeT < 0) r.wakeT = 1.6;
        if (r.wakeT > 0) { r.wakeT -= dt; if (r.wakeT <= 0) wake(p, true); }
      }
      // while decorating the pets stay where they are (sleepers keep sleeping)
      function updateDeco(dt) {
        homePets().forEach(function (p) { var r = R(p); if (p.asleep) sleepTick(p, r, dt); else r.walking = false; });
      }
      function updateHome(dt) {
        homePets().forEach(function (p) {
          var r = R(p);
          if (p.asleep) sleepTick(p, r, dt);
          else if (r.call && !(r.belly > 0) && !(r.roll > 0) && !r.trick && !(drag && drag.kind === 'stroke' && drag.id === p.id) && !eatOf(p)) {
            if (moveTo(p, r, r.call.x, r.call.y, dt, r.call.k) && !following(p)) arrive(p, r);
          }
          else if (busy(p, r) || (duo && (duo.a === p.id || duo.b === p.id)) || inPlay(p)) { if (!(drag && drag.id === p.id)) r.walking = false; }
          else wander(p, r, dt);
        });
        if (food) updateFood(dt);   // after the pets: a group walks to its bowls
        updateDuo(dt);
        updatePlay(dt);
        giftTick(dt);
        toyTick(dt);
        var cur = sel();
        hintT -= dt;
        if (hintT <= 0 && cur) {
          hintT = rnd(18, 28);
          if (!speech && !food && !cur.asleep) {
            var lk = lowest(cur), v = cur.needs[lk];
            if (v < 45) say(cur, needSay(lk, v), 2.6);
            else if (Math.random() < 0.5) say(cur, pick(['Lubię Cię!', 'Ale tu przytulnie.', 'Pobawimy się?', 'Tra la la!', 'Pogłaszcz mnie!']), 2);
          }
        }
        if (growQ.length && !overlay && !panel && !sheet && !food) showGrowCard();
      }
      function update(dt) {
        T += dt;
        settle(Date.now());
        var cur = sel(), hp = homePets();
        var allZ = hp.length && hp.every(function (p) { return p.asleep; });
        var want = mode === 'home' && cur && cur.asleep ? (allZ ? 1 : 0.55) : 0;
        dark += (want - dark) * Math.min(1, dt * (reduce ? 20 : 2.5));
        if (speech) { speech.t -= dt; if (speech.t <= 0) speech = null; }
        if (kiss) { kiss.t += dt; if (kiss.t >= KISS_DUR || mode !== 'home') { var kp = byId(kiss.id); kiss = null; if (kp && kp.home && rt[kp.id]) { R(kp).happy = 1.6; say(kp, 'Kocham Cię!', 1.8); } } }
        if (camT != null) { camX += (camT - camX) * Math.min(1, dt * (reduce ? 30 : 6)); if (Math.abs(camT - camX) < 0.5) { camX = camT; camT = null; } }
        syncNav();
        if (mode === 'home' || mode === 'bath' || mode === 'deco') hp.forEach(function (p) { petTimers(p, dt); });
        if (mode === 'home') updateHome(dt);
        else if (mode === 'deco') updateDeco(dt);
        else if (mode === 'bath' && bath) updateBath(dt);
        else if (mode === 'polana') updatePolana(dt);
        else if (GS && MG[mode]) MG[mode].update(dt);
        for (var i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.kind === 'crumb' || p.kind === 'leaf') p.vy += (p.kind === 'leaf' ? 260 : 400) * dt;
          if (p.kind === 'leaf') { p.vx *= 0.98; p.rot += dt * 5; }
          if (p.t >= p.life) parts.splice(i, 1);
        }
        hudT -= dt; if (hudT <= 0) { hudT = 0.5; updateHud(); }
        saveT -= dt; if (saveT <= 0) { saveT = 8; persist(); }
      }

      // ---------- draw ----------
      function isNight() { var h = new Date().getHours(); return h >= 20 || h < 7; }
      function buildBg() {
        if (!bgC) bgC = document.createElement('canvas');
        // the whole house in one canvas; a very wide or sharp screen gets it a little less sharp (memory)
        var bw0 = Math.round(LW * S * DPR) + 4;
        bgK = Math.min(1, 16384 / bw0, Math.sqrt(24e6 / (bw0 * cv.height)));
        var bw = Math.round(bw0 * bgK), bh = Math.round(cv.height * bgK);
        if (bgC.width !== bw || bgC.height !== bh) { bgC.width = bw; bgC.height = bh; }
        var b = bgC.getContext('2d'), dc = save.deco, RA = NG.roomArt, u = IS * 0.8;
        b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, bgC.width, bgC.height);
        b.setTransform(DPR * S * bgK, 0, 0, DPR * S * bgK, 0, 0);
        // every room with its wallpaper and floor (the room's own look, or one the child bought)
        for (var i = 0; i < WORLD; i++) {
          var rs = dc.rooms[i];
          b.save(); b.translate(VW * i, 0); b.beginPath(); b.rect(0, 0, VW + (i === WORLD - 1 ? 2 : 0.5), LH + 2); b.clip();
          b.save();
          if (rs.wall !== 'dom' && RA && DC.wb[rs.wall]) RA.drawWall(b, rs.wall, VW + 2, FY, u); else decoRoomWall(b, i, VW, FY);
          b.restore(); b.save();
          if (rs.floor !== 'dom' && RA && DC.fb[rs.floor]) RA.drawFloor(b, rs.floor, FY, VW + 2, LH + 2, u); else decoRoomFloor(b, i, VW, LH, FY);
          b.restore(); b.restore();
        }
        b.fillStyle = '#c98f5a'; b.fillRect(0, FY - 12, LW + 2, 14);
        b.beginPath(); b.moveTo(0, FY - 12); b.lineTo(LW, FY - 12); b.moveTo(0, FY + 2); b.lineTo(LW, FY + 2); outline(b, 2);
        for (i = 1; i < WORLD; i++) drawDoorway(b, VW * i);
        bgDirty = false;
      }
      // between the rooms: a wide doorway (the wall ends in a post, the floor runs on with a threshold)
      function drawDoorway(b, x) {
        b.save();
        b.fillStyle = 'rgba(29,47,111,.12)'; b.fillRect(x - 3, FY + 2, 6, LH - FY);
        b.beginPath(); b.moveTo(x, FY + 2); b.lineTo(x, LH + 2); b.lineWidth = 1.5; b.strokeStyle = 'rgba(29,47,111,.35)'; b.stroke();
        rr(b, x - 9, -4, 18, FY + 6, 4); b.fillStyle = '#d8a874'; b.fill(); outline(b, 2.2);
        b.beginPath(); b.moveTo(x - 4, 0); b.lineTo(x - 4, FY); b.lineWidth = 1.5; b.strokeStyle = 'rgba(255,255,255,.35)'; b.stroke();
        b.restore();
      }
      function drawRoom(noPlate) {
        var night = isNight() || dark > 0.5, cur = sel();
        if (bgDirty || !bgC) buildBg();
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
        if (bgK === 1) g.drawImage(bgC, -Math.round(camX * S * DPR), 0);
        else g.drawImage(bgC, camX * S * DPR * bgK, 0, cv.width * bgK, cv.height * bgK, 0, 0, cv.width, cv.height);
        g.restore();
        // rugs, then things on the wall (in their own order); standing things are drawn with the pets
        [0, 1].forEach(function (L) { decoItems().forEach(function (it) { if (DI(it.k).L === L && !isDragged(it)) drawItemAt(it, ipos(it), 0, night); }); });
        // name plate (the selected pet)
        if (noPlate) { plate = { x: -99, y: -99, w: 0, h: 0 }; return; }   // Chowany: its own signs at the top
        var nm = cur ? cur.name : 'Domek';
        g.save(); g.scale(1 / Z, 1 / Z);   // the sign is as big as before the zoom
        g.font = '24px ' + FONT;
        var mx = (camX + VW / 2) * Z, tw = Math.max(70, g.measureText(nm).width + 30), ph = 34, pxp = mx - tw / 2, pyp = Math.max(22, FY * Z * 0.09);
        g.beginPath(); g.moveTo(mx, pyp - 16); g.lineTo(pxp + 12, pyp); g.moveTo(mx, pyp - 16); g.lineTo(pxp + tw - 12, pyp); outline(g, 1.6);
        g.beginPath(); g.arc(mx, pyp - 16, 3, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
        rr(g, pxp, pyp, tw, ph, 10); g.fillStyle = '#b07f52'; g.fill(); outline(g, 2.5);
        rr(g, pxp + 4, pyp + 4, tw - 8, ph - 8, 7); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = '#fff8ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm, mx, pyp + ph / 2 + 1);
        g.restore();
        plate = cur ? { x: pxp / Z, y: pyp / Z, w: tw / Z, h: ph / Z } : { x: -99, y: -99, w: 0, h: 0 };
      }
      function petState(p, pose) {
        var r = R(p), low = minNeed(p) < 25, EF = eatOf(p), chewing = !!EF && !EF.wait && !(EF.delay > 0) && EF.drop >= 1 && EF.bites < 3;
        var tired = isTired(p), yawn = r.yawn > 0;
        var eye = p.asleep ? 'closed' : r.purr > 0 ? 'purr' : (r.happy > 0 || r.wig > 0) ? 'happy' : yawn ? 'closed' : tired ? 'tired' : low ? 'sad' : 'open';
        var mouth = chewing ? (Math.sin(T * 16) > 0 ? 'open' : 'chew') : p.asleep ? 'chew' : yawn ? 'open' : r.wig > 0.2 ? 'giggle' : r.happy > 0.8 ? 'open' : low ? 'frown' : 'smile';
        if (pose === 'belly') { eye = 'happy'; mouth = r.wig > 0 ? 'giggle' : 'open'; }
        var dirt = mode === 'bath' ? 0 : p.needs.clean < 55 ? clamp((55 - p.needs.clean) / 45, 0, 1) : 0;
        var droop = tired && pose === 'stand' && !(r.happy > 0) ? 0.16 + (yawn ? -0.25 * Math.sin(Math.min(1, r.yawn / 1.4) * Math.PI) : 0) : 0;
        return { t: T, stage: p.stage, pose: pose, legs: r.walking ? r.legs : 0, wear: wearOf(p), eye: eye, mouth: mouth, dirt: dirt, seed: r.seed, earRot: (r.earK || 0) + (tired ? 0.25 : 0), headRot: droop, wag: (r.happy > 0 || r.wagT > 0) ? 1 : 0 };
      }
      function drawPetHome(p, xo, yo, so, faceO) {
        var r = R(p), pose = poseOf(p), s = so || petScale(p), G = geo(p.sp, p.stage, pose);
        var x = xo != null ? xo : r.x, y = yo != null ? yo : petY(p), face = faceO || r.face;
        var br = 1 + Math.sin(T * (p.asleep ? 1.4 : 2.2) + r.seed) * (p.asleep ? 0.03 : 0.015);
        var wg = r.wig > 0 ? Math.sin(T * 30) * 0.1 * Math.min(1, r.wig) : 0;
        var wob = r.walking && p.stage === 0 && !reduce ? Math.sin(r.legs) * 0.07 : 0;
        var sx = r.spin > 0 ? Math.cos(r.spin * Math.PI * 2) : 1; if (Math.abs(sx) < 0.06) sx = 0.06 * (sx < 0 ? -1 : 1);
        var ra = r.roll > 0 ? Math.sin((1 - r.roll / 0.4) * Math.PI) * 0.9 * (r.rollIn ? -1 : 1) : 0;
        shadow(x, yo != null ? yo : r.y, (G.x1 - G.x0) * s * 0.42);
        var hopY = SP[p.sp].hops && r.walking && pose === 'stand' && !reduce ? Math.abs(Math.sin(r.legs * 0.55)) * 7 * s : 0;   // a rabbit hops along
        var st = petState(p, pose), tr = r.trick && pose === 'stand' ? r.trick : null, tk = tr ? clamp(tr.t, 0, 1) : 0, tLift = 0, tRot = 0;
        if (tr) {
          st.eye = 'happy'; st.wag = 1;
          if (tr.k === 'hop') { tLift = Math.sin(Math.PI * tk) * 44; st.mouth = 'open'; }
          else if (tr.k === 'spin') { sx *= Math.cos(tk * Math.PI * 2); if (Math.abs(sx) < 0.06) sx = 0.06 * (sx < 0 ? -1 : 1); }
          else if (tr.k === 'wave') { st.wave = tk * Math.PI * 5; st.mouth = 'open'; if (SP[p.sp].hog) wg += Math.sin(tk * Math.PI * 6) * 0.12; }
          else if (tr.k === 'roll') { tRot = (reduce ? 0.4 * Math.sin(tk * Math.PI) : tk * Math.PI * 2) * face; tLift = Math.sin(Math.PI * tk) * 16; }
        }
        g.save(); g.translate(x, y - hopY - tLift);
        if (tRot) { var cyR = (G.cy || -20) * s; g.translate(0, cyR); g.rotate(tRot); g.translate(0, -cyR); }
        g.rotate(wg + wob + ra * face); g.scale(s * face * sx, s * br);
        drawCritter(g, p.sp, st); g.restore();
        if (r.toy && DI(r.toy.k)) { var mt = mouthAt(p); drawToyAt(r.toy, mt.x + face * mt.r * 0.6, mt.y + mt.r * 0.5, toyK(p, r.toy), r.wig > 0 ? Math.sin(T * 30) * 0.3 : 0); }
        if (r.carry && THING[r.carry]) { var m = mouthAt(p); g.save(); g.translate(m.x + face * m.r * 0.4, m.y + m.r * 0.6); THING[r.carry](g, m.r * 1.5); g.restore(); }
        if (mode === 'home' && p.needs.clean < LOW_NEED) drawStink(x, y, s, G, r.seed, (LOW_NEED - p.needs.clean) / LOW_NEED);
        if (mode === 'home' && pose === 'stand' && !p.asleep && canGrow(p)) {
          var hw = (G.x1 - G.x0) * s * 0.55, cy2 = y + G.top * s * 0.55;
          for (var i = 0; i < 4; i++) {
            var a = (reduce ? 0 : T * 1.4) + i * Math.PI / 2;
            star(g, x + Math.cos(a) * hw, cy2 + Math.sin(a) * hw * 0.55, 4.5 + (reduce ? 0 : Math.sin(T * 5 + i) * 1.5), i % 2 ? '#ffe066' : '#fff4c4');
          }
        }
      }
      // a dirty pet smells: wavy green lines rise from its back and a little fly circles above
      function drawStink(x, y, s, G, seed, k) {
        var w = (G.x1 - G.x0) * s, top = y + G.top * s, n = k > 0.5 ? 3 : 2;
        g.save(); g.lineCap = 'round';
        for (var i = 0; i < n; i++) {
          var ph = reduce ? 0.5 : ((T * 0.45 + i / n + seed) % 1), bx = x + (i - (n - 1) / 2) * w * 0.28, by = top + 6 - ph * 34;
          g.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
          g.beginPath();
          for (var j = 0; j <= 12; j++) { var yy = by - j * 1.6, xx = bx + Math.sin(j * 0.9 + T * 3 + i) * 3.2; if (j) g.lineTo(xx, yy); else g.moveTo(xx, yy); }
          g.lineWidth = 3.4; g.strokeStyle = '#7cae3c'; g.stroke();
        }
        g.globalAlpha = 1;
        var a = reduce ? 0.6 : T * 2.6 + seed * 3, fx = x + Math.cos(a) * w * 0.32, fy = top - 12 + Math.sin(a * 1.7) * 6;
        g.beginPath(); g.ellipse(fx - 2, fy - 3, 3, 2, -0.5 + Math.sin(T * 40) * 0.4, 0, Math.PI * 2); g.ellipse(fx + 2, fy - 3, 3, 2, 0.5 - Math.sin(T * 40) * 0.4, 0, Math.PI * 2); g.fillStyle = 'rgba(220,240,255,.85)'; g.fill();
        g.beginPath(); g.arc(fx, fy, 2.4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
        g.restore();
      }
      function drawSpeech() {
        if (!speech) return;
        var p = byId(speech.id); if (!p || !p.home) return;
        var r = R(p), s = petScale(p), G = geo(p.sp, p.stage, poseOf(p)), py = petY(p), hx = r.x;
        if (house() && !onScreen(r.x, 10)) return;   // a pet in another room talks to itself
        if (mode === 'bath' && bath) bathGeo().list.forEach(function (o) { if (o.p === p) { s = o.s; py = o.feet; hx = o.x; G = o.G; } });
        var a = Math.min(1, speech.t * 4);
        g.save(); g.globalAlpha = a; g.scale(1 / Z, 1 / Z);   // bubbles as big as before the zoom
        g.font = '22px ' + FONT;
        var words = speech.text.split(' '), lines = [], cur = '';
        words.forEach(function (w) { var tt = cur ? cur + ' ' + w : w; if (g.measureText(tt).width > Math.min(230, VW * Z - 60) && cur) { lines.push(cur); cur = w; } else cur = tt; });
        if (cur) lines.push(cur);
        var bw = 0; lines.forEach(function (l) { bw = Math.max(bw, g.measureText(l).width); });
        bw += 24; var bh = lines.length * 24 + 14;
        var ax = (hx + r.face * (G.hx || 10) * s) * Z, ay = (py + G.top * s - 4) * Z;
        var c0 = (house() ? camX : 0) * Z, bx = clamp(ax - bw / 2, c0 + 8, c0 + VW * Z - bw - 8), by = Math.max(8, ay - bh - 12);
        rr(g, bx, by, bw, bh, 14); g.fillStyle = '#fff'; g.fill(); outline(g, 2.5);
        var tx = clamp(ax, bx + 18, bx + bw - 18);
        g.beginPath(); g.moveTo(tx - 8, by + bh - 1); g.lineTo(tx, by + bh + 11); g.lineTo(tx + 8, by + bh - 1); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.moveTo(tx - 8, by + bh); g.lineTo(tx, by + bh + 11); g.lineTo(tx + 8, by + bh); outline(g, 2.5);
        g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
        lines.forEach(function (l, i) { g.fillText(l, bx + bw / 2, by + 19 + i * 24); });
        g.restore();
      }
      function drawParts(filter) {
        parts.forEach(function (p) {
          if (filter && !filter(p)) return;
          var k = p.t / p.life, a = k > 0.7 ? (1 - k) / 0.3 : 1;
          g.save(); g.globalAlpha = Math.max(0, a);
          if (p.kind === 'heart') heart(g, p.x, p.y, p.r, '#ff7eb6');
          else if (p.kind === 'note') text('♪', p.x, p.y, 26, p.col);
          else if (p.kind === 'spark') star(g, p.x, p.y, p.r, '#ffe066');
          else if (p.kind === 'grow') { g.translate(p.x, p.y); g.rotate(p.rot * 0.2 - 0.3); g.beginPath(); g.ellipse(0, 0, p.r * 0.55, p.r, 0.5, 0, Math.PI * 2); g.fillStyle = '#7fcf5a'; g.fill(); outline(g, 1.4); g.beginPath(); g.moveTo(-p.r * 0.3, p.r * 0.5); g.lineTo(p.r * 0.3, -p.r * 0.5); g.strokeStyle = '#3fae5f'; g.lineWidth = 1.2; g.stroke(); }
          else if (p.kind === 'crumb') { g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fillStyle = p.col; g.fill(); }
          else if (p.kind === 'bubble') {
            g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fillStyle = 'rgba(220,240,255,.55)'; g.fill();
            g.lineWidth = 1.5; g.strokeStyle = 'rgba(63,134,216,.7)'; g.stroke();
            g.beginPath(); g.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.25, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
          } else if (p.kind === 'drop') { g.beginPath(); g.ellipse(p.x, p.y, 2.2, 5, 0, 0, Math.PI * 2); g.fillStyle = '#5aa8ea'; g.fill(); }
          else if (p.kind === 'z') {
            g.font = Math.round(p.r * (1 + k * 0.6)) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = INK; g.strokeText('Z', p.x + Math.sin(p.t * 3) * 6, p.y);
            g.fillStyle = '#fff4c4'; g.fillText('Z', p.x + Math.sin(p.t * 3) * 6, p.y);
          }
          else if (p.kind === 'leaf') { g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, Math.PI * 2); g.fillStyle = p.col; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(29,47,111,.6)'; g.stroke(); }
          else if (p.kind === 'text') text(p.text, p.x, p.y, 24 / Z, p.col);
          g.restore();
        });
      }
      // ---------- bathroom ----------
      function drawBathroom() {
        var t = Math.max(18, 11 * HS), x, y, i;
        g.fillStyle = '#d6eef8'; g.fillRect(0, 0, LW + 2, FY);
        g.beginPath();
        for (x = t; x < LW + t; x += t) { g.moveTo(x, 0); g.lineTo(x, FY); }
        for (y = FY - 12 - t; y > 0; y -= t) { g.moveTo(0, y); g.lineTo(LW + 2, y); }
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.stroke();
        // floor: big checked tiles
        var ft = t * 1.6;
        g.fillStyle = '#f6f1e7'; g.fillRect(0, FY, LW + 2, LH - FY + 2);
        for (y = FY, i = 0; y < LH + ft; y += ft, i++) for (x = (i % 2) * ft - ft; x < LW + ft; x += ft * 2) { g.fillStyle = '#e1ecf3'; g.fillRect(x, y, ft, ft); }
        g.fillStyle = '#7fc3e6'; g.fillRect(0, FY - 12, LW + 2, 14);
        g.beginPath(); g.moveTo(0, FY - 12); g.lineTo(LW, FY - 12); g.moveTo(0, FY + 2); g.lineTo(LW, FY + 2); outline(g, 2);
        // shelf with bottles (left) and a towel on a hook (right)
        var sx = LW * 0.15, sy = FY * 0.42, u = IS;
        [['#f47fb0', -16, 22, 9], ['#5aa8ea', 0, 30, 9], ['#ffd84a', 15, 12, 8]].forEach(function (bt) {
          var bw = bt[3] * u * 1.4, bh = bt[2] * u * 1.4, bx = sx + bt[1] * u * 1.4 - bw / 2;
          rr(g, bx, sy - bh, bw, bh, Math.min(bw, bh) * 0.3); g.fillStyle = bt[0]; g.fill(); outline(g, 2);
          if (bt[2] > 14) { rr(g, bx + bw * 0.25, sy - bh - 5 * u, bw * 0.5, 5 * u, 2); g.fillStyle = '#fff'; g.fill(); outline(g, 1.6); }
        });
        rr(g, sx - 32 * u, sy, 64 * u, 6 * u, 3); g.fillStyle = '#b07f52'; g.fill(); outline(g, 2);
        var hx = LW * 0.86, hy = FY * 0.3;
        g.beginPath(); g.arc(hx, hy, 4 * u, 0, Math.PI * 2); g.fillStyle = '#c7d3e8'; g.fill(); outline(g, 2);
        g.save(); g.translate(hx, hy + 4 * u); g.scale(u * 1.2, u * 1.2);
        rr(g, -14, 0, 28, 44, 5); g.fillStyle = '#f7a8c4'; g.fill(); outline(g, 2);
        g.fillStyle = '#fff'; g.fillRect(-13, 32, 26, 3); g.fillRect(-13, 37, 26, 2);
        g.restore();
        plate = { x: -99, y: -99, w: 0, h: 0 };
      }
      // the three tools (centre 0,0, about 36 x 26 at k = 1)
      function drawToolIcon(kind, x, y, k, rot) {
        g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(k, k);
        if (kind === 'sponge') {
          g.rotate(-0.2);
          rr(g, -18, -12, 36, 24, 7); g.fillStyle = '#ffd84a'; g.fill(); outline(g, 2.5);
          rr(g, -18, 4, 36, 8, 4); g.fillStyle = '#5cbc4b'; g.fill(); outline(g, 2);
          g.fillStyle = '#e3a008'; [[-9, -5, 2.5], [2, -6, 2], [10, -2, 2.6], [-2, 0, 1.6]].forEach(function (h) { g.beginPath(); g.arc(h[0], h[1], h[2], 0, Math.PI * 2); g.fill(); });
        } else if (kind === 'shower') {
          g.beginPath(); g.moveTo(6, -4); g.lineTo(20, -20); g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#c7d3e8'; g.stroke();
          g.beginPath(); g.moveTo(-15, 2); g.quadraticCurveTo(0, -18, 15, 2); g.closePath(); g.fillStyle = '#c7d3e8'; g.fill(); outline(g, 2.5);
          g.fillStyle = INK; for (var h = -2; h <= 2; h++) { g.beginPath(); g.arc(h * 5, -1, 1.3, 0, Math.PI * 2); g.fill(); }
        } else {
          rr(g, -18, -13, 36, 26, 5); g.fillStyle = '#f7a8c4'; g.fill(); outline(g, 2.5);
          g.beginPath(); g.moveTo(-17, -5); g.lineTo(17, -5); g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = '#fff'; g.fillRect(-17, 3, 34, 3); g.fillRect(-17, 8, 34, 2);
        }
        g.restore();
      }
      function drawRubberDuck(x, y, k) {
        g.save(); g.translate(x, y); g.scale(k, k);
        g.beginPath(); g.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill(); outline(g, 2);
        g.beginPath(); g.arc(6, -9, 6, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill(); outline(g, 2);
        g.beginPath(); g.moveTo(11, -10); g.lineTo(17, -8); g.lineTo(11, -6); g.closePath(); g.fillStyle = '#f08a24'; g.fill(); outline(g, 1.5);
        g.beginPath(); g.arc(7.5, -10.5, 1.4, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
        g.beginPath(); g.moveTo(-6, -2); g.quadraticCurveTo(-1, 2, 3, -2); g.strokeStyle = 'rgba(29,47,111,.5)'; g.lineWidth = 1.4; g.stroke();
        g.restore();
      }
      function drawBathScene(hp) {
        var b = bathGeo(), cx = b.cx, top = b.top, bot = b.bot, w = b.w, ry = b.ry, solo = b.list.length === 1;
        var inTub = function (q) { return b.list.some(function (o) { return o.p === q; }); };
        hp.filter(function (q) { return !inTub(q) && (solo || !q.asleep); }).forEach(function (q, i) { var left = i === 0; drawPetHome(q, LW * (left ? 0.1 : 0.9), floorY(0.05), HS * 0.5, left ? 1 : -1); });
        // bath mat
        g.save(); g.beginPath(); g.ellipse(cx, bot + 4 * HS, w * 0.42, 6 * HS, 0, 0, Math.PI * 2); g.fillStyle = '#9fd4b0'; g.fill(); outline(g, 2.5);
        g.setLineDash([6, 6]); g.beginPath(); g.ellipse(cx, bot + 4 * HS, w * 0.42 - 6, 6 * HS - 5, 0, 0, Math.PI * 2); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.restore();
        // back of the tub: the rim and the water
        g.beginPath(); g.ellipse(cx, top, w / 2, ry, 0, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); outline(g, 3);
        var iw = w / 2 - 7, ir = Math.max(4, ry - 5);
        g.beginPath(); g.ellipse(cx, top + 1, iw, ir, 0, 0, Math.PI * 2); g.fillStyle = '#7cc4f0'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(29,47,111,.4)'; g.stroke();
        // the tap on the right end
        var fx = cx + w / 2 - 10 * HS / 2, fy = top - ry * 0.4;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - 16 * HS / 2); g.quadraticCurveTo(fx, fy - 24 * HS / 2, fx - 9 * HS / 2, fy - 22 * HS / 2);
        g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#c7d3e8'; g.stroke();
        // the pets with mud, foam and drops on them (right to left, so every head is in front of the next one's tail)
        for (var pi = b.list.length - 1; pi >= 0; pi--) drawBathPet(b.list[pi]);
        // the near half of the water covers the tummy, with bubbly foam on top
        g.beginPath(); g.ellipse(cx, top + 1, iw, ir, 0, 0, Math.PI); g.closePath(); g.fillStyle = 'rgba(124,196,240,.85)'; g.fill();
        var mudN = 0, mud0 = 0; bath.pets.forEach(function (pp) { mudN += pp.mud.filter(function (q) { return q.a > 0; }).length; mud0 += Math.max(1, pp.n0); });
        var foamy = bath.step === 0 ? 0.5 + 0.5 * (1 - mudN / mud0) : bath.step === 1 ? 0.5 + 0.5 * (1 - stepFrac()) : 0.3;
        var nb = Math.round((upV('tub') ? 14 : 9) * foamy);
        for (var i = 0; i < nb; i++) {
          var a = (i + 0.5) / nb * Math.PI, rad = (2.6 + (i % 3) * 0.9) * HS * 0.6;
          var bx = cx + Math.cos(a) * iw * 0.9, by = top + 1 + Math.sin(a) * ir * 0.75;
          g.beginPath(); g.arc(bx, by, rad, Math.PI, 0); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(63,134,216,.5)'; g.stroke();
        }
        var dp = duckPos(); drawRubberDuck(dp.x, dp.y, HS * 0.42);
        // front of the tub
        g.beginPath(); g.moveTo(cx - w / 2, top); g.quadraticCurveTo(cx - w / 2, bot, cx - w * 0.3, bot); g.lineTo(cx + w * 0.3, bot); g.quadraticCurveTo(cx + w / 2, bot, cx + w / 2, top);
        g.ellipse(cx, top, w / 2, ry, 0, 0, Math.PI, false); g.closePath();
        g.fillStyle = '#ffffff'; g.fill(); outline(g, 3);
        g.beginPath(); g.moveTo(cx - w * 0.36, top + ry + 4 * HS); g.quadraticCurveTo(cx, top + ry + 8 * HS, cx + w * 0.36, top + ry + 4 * HS); g.strokeStyle = '#9fd4f5'; g.lineWidth = 3 * HS / 2; g.lineCap = 'round'; g.stroke();
        [-0.3, 0.3].forEach(function (f) { g.beginPath(); g.ellipse(cx + w * f, bot + 3 * HS, 5 * HS, 3 * HS, 0, 0, Math.PI * 2); g.fillStyle = '#f5c330'; g.fill(); outline(g, 2); });
        // a hint for an idle child: a ring around the next spot to clean
        if (bath.step < 3 && bath.idle > 2.5) {
          var tg = null, to = null;
          b.list.forEach(function (o) {
            if (tg) return;
            var list = bath.step === 0 ? o.pp.mud : bath.step === 1 ? o.pp.foam : o.pp.wet;
            for (var j = 0; j < list.length; j++) if (list[j].a > 0) { tg = list[j]; to = o; break; }
          });
          if (tg) {
            var rr2 = (tg.r * to.s + 8) * (1 + 0.15 * Math.sin(T * 6));
            g.save(); g.setLineDash([5, 5]); g.beginPath(); g.arc(to.x + tg.x * to.s, to.feet + tg.y * to.s, rr2, 0, Math.PI * 2); g.strokeStyle = '#e8559a'; g.lineWidth = 3; g.stroke(); g.restore();
          }
        }
        // the tool (the shower hangs on its hose from the tap)
        if (bath.step < 3) {
          var tool = bathTool(), tk = HS * 0.55, bob = !drag && !reduce ? Math.sin(T * 4) * 3 : 0;
          if (tool === 'shower') {
            var ex = bath.sx + 20 * tk, ey = bath.sy - 20 * tk + bob;
            g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo((fx + ex) / 2 + 10, Math.max(fy, ey) + 50, ex, ey);
            g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#9aa8c2'; g.stroke();
          }
          drawToolIcon(tool, bath.sx, bath.sy + bob, tk);
        }
        drawBathSteps();
      }
      // one pet in the tub with its mud, foam and drops
      function drawBathPet(o) {
        var s = o.s, pp = o.pp;
        drawPetHome(o.p, o.x, o.feet, s, 1);
        var px = function (q) { return o.x + q.x * s; }, py = function (q) { return o.feet + q.y * s; };
        if (pp.fresh) pp.mud.forEach(function (q) {
          // a clean pet: soft rings where the sponge should go (no mud on a clean pet)
          if (q.a <= 0) return;
          var rr3 = q.r * 1.8 * s * (0.6 + 0.4 * q.a) * (1 + (reduce ? 0 : 0.08 * Math.sin(T * 5 + q.x)));
          g.save(); g.globalAlpha = Math.min(1, q.a * 1.5); g.setLineDash([4, 4]);
          g.beginPath(); g.arc(px(q), py(q), rr3, 0, Math.PI * 2); g.fillStyle = 'rgba(220,240,255,.8)'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = '#3f86d8'; g.stroke();
          g.setLineDash([]); g.beginPath(); g.arc(px(q) - rr3 * 0.3, py(q) - rr3 * 0.3, rr3 * 0.25, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
          g.restore();
        });
        else pp.mud.forEach(function (q) { if (q.a <= 0) return; g.beginPath(); g.ellipse(px(q), py(q), q.r * 1.3 * s * (0.5 + 0.5 * q.a), q.r * s * (0.5 + 0.5 * q.a), 0.4, 0, Math.PI * 2); g.globalAlpha = Math.min(1, q.a * 1.5); g.fillStyle = '#7a5a2e'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#4a3418'; g.stroke();
          g.beginPath(); g.arc(px(q) + q.r * s * 0.9, py(q) - q.r * s * 0.7, q.r * s * 0.25, 0, Math.PI * 2); g.arc(px(q) - q.r * s * 1.1, py(q) + q.r * s * 0.5, q.r * s * 0.18, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; });
        pp.foam.forEach(function (q) {
          if (q.a <= 0) return;
          g.beginPath(); g.arc(px(q), py(q), q.r * s * 0.6 * (0.4 + 0.6 * q.a), 0, Math.PI * 2);
          g.fillStyle = 'rgba(255,255,255,.95)'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(63,134,216,.55)'; g.stroke();
        });
        pp.wet.forEach(function (q) {
          if (q.a <= 0) return;
          var x = px(q), y = py(q), k = q.r * s * 0.5 * (0.5 + 0.5 * q.a);
          g.beginPath(); g.moveTo(x, y - k * 1.8); g.quadraticCurveTo(x + k, y - k * 0.3, x + k, y + k * 0.2); g.arc(x, y + k * 0.2, k, 0, Math.PI); g.quadraticCurveTo(x - k, y - k * 0.3, x, y - k * 1.8);
          g.fillStyle = '#7cc4f0'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#3f86d8'; g.stroke();
        });
      }
      // 1 sponge, 2 shower, 3 towel: done ones get a tick
      function drawBathSteps() {
        var bs = 42, gap = 14, x0 = LW / 2 - (bs * 3 + gap * 2) / 2, y0 = Math.max(16, FY * 0.08);
        BATH_STEPS.forEach(function (k, i) {
          var x = x0 + i * (bs + gap), done = bath.step > i, cur = bath.step === i;
          g.save(); g.globalAlpha = done || cur ? 1 : 0.6;
          rr(g, x, y0, bs, bs, 10); g.fillStyle = done ? '#bfe8a8' : cur ? '#fff4c4' : '#fff'; g.fill(); outline(g, cur ? 3.5 : 2);
          drawToolIcon(k, x + bs / 2, y0 + bs / 2 + 2, 0.8);
          if (done) { g.beginPath(); g.moveTo(x + bs - 15, y0 + bs - 9); g.lineTo(x + bs - 10, y0 + bs - 4); g.lineTo(x + bs - 1, y0 + bs - 16); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#2f9a4a'; g.stroke(); }
          g.restore();
          if (i < 2) text('›', x + bs + gap / 2, y0 + bs / 2, 22, INK);
        });
      }
      function drawHome() {
        var hp = homePets(), cam = house() ? camX : 0;
        g.save(); g.translate(-cam, 0);
        if (mode === 'bath' && bath) {
          drawBathroom();
          drawBathScene(hp);
        } else {
          drawRoom();
          // pets and standing things by depth (a pet asleep in a bed: bed, pet, then the bed's front rim)
          var ents = standing(), byItem = {}, fronts = {};
          ents.forEach(function (e) { byItem[e.it.id] = e; });
          hp.forEach(function (p) {
            var r = R(p), e = { k: r.y, p: p };
            if (p.asleep) {
              // pets snuggled in one bed: back ones first, then the front ones, then the bed's rim once
              var sp = sleepSpot(p), be = sp.bed && byItem[sp.bed];
              if (be && Math.abs(r.x - sp.x) < 6 && Math.abs(r.y - sp.y) < 6) {
                e.k = be.k + 0.01 + sp.z * 0.001;
                if (!fronts[sp.bed]) { fronts[sp.bed] = 1; ents.push({ k: be.k + 0.02, front: be.it, ip: be.ip }); }
              }
            }
            ents.push(e);
          });
          ents.sort(function (a, b) { return a.k - b.k; });
          drawPlay(false);
          ents.forEach(function (e) {
            if (e.front) { drawBedFront(e.front, e.ip); return; }
            if (e.it) { drawItemAt(e.it, e.ip, 0, false); return; }
            var p = e.p;
            var f = eatOf(p);
            if (f && !f.wait && !(f.delay > 0)) {
              var fy = f.y - (1 - f.drop) * 140, rad = 13 * HS / 2.2 * (1 - f.bites * 0.25);
              if (food.group) {   // a bowl under every pet's dinner
                var bs = petScale(p);
                g.beginPath(); g.ellipse(f.x, R(p).y - 1, 15 * bs, 5 * bs, 0, 0, Math.PI * 2); g.fillStyle = '#ff9ec7'; g.fill(); outline(g, 2);
                g.beginPath(); g.ellipse(f.x, R(p).y - 3, 11 * bs, 3 * bs, 0, 0, Math.PI * 2); g.fillStyle = '#ffd0e0'; g.fill();
              }
              g.save(); g.translate(f.x, fy); if (f.bites < 3) THING[f.f.k](g, rad); g.restore();
            }
            drawPetHome(p);
          });
          drawPlay(true);
          drawToyFly();
          drawGift();
          if (drag && drag.kind === 'item' && drag.moving) drawItemAt(drag.it, ipos(drag.it), 8, false);
          if (mode === 'deco' && decoSel) drawSelBox(decoSel);
          if (!hp.length) text('Tu zamieszka Twoje zwierzątko!', camX + VW / 2, floorY(0.4), 26 / Z, PURPLE);
          else if (room === 3 && mode === 'home' && camT == null && !save.deco.items.some(function (it) { return it.x != null && it.x * WORLD >= WORLD - 1; })) {
            text('Pusta Sypialnia. Dotknij: Urządź!', camX + VW / 2, FY * 0.55, 24 / Z, PURPLE);   // the bedroom starts empty
          }
        }
        drawParts(function (p) { return p.kind !== 'z'; });
        if (dark > 0.01) {
          g.fillStyle = 'rgba(16,24,64,' + (0.6 * dark).toFixed(3) + ')'; g.fillRect(cam - 2, 0, VW + 4, LH + 2);
          // windows show the night sky and lamps keep shining
          g.save();
          decoItems().forEach(function (it) { var lp = DECO_LAMPS[it.k]; if (lp) { g.globalAlpha = dark * (lp === 'win' ? 1 : 0.9); drawItemAt(it, ipos(it), 0, true, true); } });
          g.restore();
        }
        drawParts(function (p) { return p.kind === 'z'; });
        drawSpeech();
        g.restore();
        if (house()) drawMarkers();
        drawKiss();
      }
      // pets in another part of the house: a little round sign at the screen's edge (a tap glides there)
      function drawMarkers() {
        markers = [];
        if (mode !== 'home') return;
        var rad = 20, list = [];
        homePets().forEach(function (p) {
          var r = R(p), sx = r.x - camX, side = sx < -24 ? -1 : sx > VW + 24 ? 1 : 0;
          if (side) list.push({ p: p, side: side, y: clamp(r.y - 26 * petScale(p), FY + 26, LH - 30) });
        });
        // signs on one side never cover each other
        [-1, 1].forEach(function (sd) {
          var col = list.filter(function (m) { return m.side === sd; }).sort(function (a, b) { return a.y - b.y; });
          for (var i = 1; i < col.length; i++) col[i].y = Math.max(col[i].y, col[i - 1].y + rad * 2 + 6);
          var over = col.length ? col[col.length - 1].y - (LH - 30) : 0;
          if (over > 0) col.forEach(function (m) { m.y -= over; });
        });
        list.forEach(function (m) {
          var p = m.p, r = R(p), side = m.side, x = side < 0 ? 34 : VW - 34, y = m.y;
          markers.push({ id: p.id, x: x, y: y, r: rad + 6 });
          g.save();
          g.beginPath(); g.moveTo(x + side * (rad + 9), y); g.lineTo(x + side * (rad - 2), y - 8); g.lineTo(x + side * (rad - 2), y + 8); g.closePath(); g.fillStyle = INK; g.fill();
          g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = p.id === save.sel ? '#fff4d6' : '#fff'; g.fill(); outline(g, 2.5);
          g.beginPath(); g.arc(x, y, rad - 2, 0, Math.PI * 2); g.clip();
          var G = geo(p.sp, p.stage, p.asleep ? 'sleep' : 'stand'), k = (rad * 1.7) / Math.max(G.x1 - G.x0, -G.top), fc = -side;
          g.translate(x - (G.x0 + G.x1) / 2 * k * fc, y - (G.top / 2) * k + 2); g.scale(k * fc, k);
          drawCritter(g, p.sp, { t: T, stage: p.stage, wear: wearOf(p), eye: p.asleep ? 'closed' : 'open', mouth: 'smile', pose: p.asleep ? 'sleep' : 'stand', seed: r.seed });
          g.restore();
        });
      }
      function drawGift() {
        if (!gift || mode !== 'home') return;
        g.save(); g.translate(gift.x, gift.y); g.scale(1 / Z, 1 / Z);   // as big as before the zoom
        var b = reduce ? 0 : Math.abs(Math.sin(gift.t * 3)) * 5, rad = 12, y = 0 - rad - 2 - b;
        g.beginPath(); g.ellipse(0, 0 + 1, 13, 4, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(60,40,20,.15)'; g.fill();
        g.save(); g.translate(0, y); THING[gift.k](g, rad); g.restore();
        for (var i = 0; i < 3; i++) { var a = (reduce ? 0 : T * 2) + i * 2.1; star(g, 0 + Math.cos(a) * 22, y + Math.sin(a) * 13, 3.5, '#ffe066'); }
        g.restore();
      }
      // the pet comes up to the screen (its head grows to the middle), a big pink nose print and "Cmok!", then back
      function drawKiss() {
        if (!kiss) return;
        g.save(); g.scale(1 / Z, 1 / Z); drawKiss0(); g.restore();   // drawn as big as before the zoom
      }
      function drawKiss0() {
        var p = byId(kiss.id); if (!p || !p.home) return;
        var t = kiss.t, z = t < 0.6 ? t / 0.6 : t > KISS_DUR - 0.6 ? Math.max(0, (KISS_DUR - t) / 0.6) : 1, e = z * z * (3 - 2 * z);
        var r = R(p), s0 = petScale(p) * Z, G = geo(p.sp, p.stage), face = r.face, LW = VW * Z, LH0 = LH * Z;
        var hx = (r.x - camX) * Z + face * G.hx * s0, hy = petY(p) * Z + G.hy * s0;
        var s1 = Math.min(LW * 0.24, LH0 * 0.18) / (G.hr || 12) * (SP[p.sp].hog ? 0.8 : 1), s = s0 + (s1 - s0) * e;
        var cx = hx + (LW / 2 - hx) * e, cy = hy + (LH0 * 0.47 - hy) * e;
        g.save(); g.fillStyle = 'rgba(255,214,231,' + (0.8 * e).toFixed(3) + ')'; g.fillRect(0, 0, LW + 2, LH0 + 2); g.restore();
        if (e > 0.02) {
          g.save(); g.translate(cx, cy); g.scale(s * face, s); g.translate(-G.hx, -G.hy);
          drawCritter(g, p.sp, { t: T, stage: p.stage, wear: wearOf(p), eye: 'happy', mouth: t > 0.7 && t < 1.7 ? 'open' : 'smile', seed: r.seed, wag: 1 });
          g.restore();
        }
        if (t > 0.75 && t < KISS_DUR - 0.3) {
          var k2 = clamp((t - 0.75) / 0.25, 0, 1) * clamp((KISS_DUR - 0.3 - t) / 0.4, 0, 1);
          g.save(); g.globalAlpha = 0.75 * k2;
          heart(g, LW / 2 + face * LW * 0.2, LH0 * 0.47 + 16, 26 + 6 * k2, '#ff7eb6');
          g.globalAlpha = k2; text('Cmok!', LW / 2, Math.max(40, LH0 * 0.47 - LW * 0.36), 46, '#e8559a');
          g.restore();
          for (var i = 0; i < 6; i++) { var hk = (t - 0.75) * 0.7 + i / 6, ha = i * 2.4; g.save(); g.globalAlpha = k2 * (1 - (hk % 1)); heart(g, LW / 2 + Math.cos(ha) * LW * 0.36, LH0 * 0.47 + 60 - (hk % 1) * LH0 * 0.4, 8 + (i % 3) * 3, '#ff7eb6'); g.restore(); }
        }
      }
      function drawPolana() {
        skyGrad('#9fd6ff', '#eaf8ff', LH * 0.55);
        g.beginPath(); g.arc(LW * 0.8, LH * 0.12, 28, 0, Math.PI * 2); g.fillStyle = '#ffd84a'; g.fill();
        g.fillStyle = 'rgba(255,255,255,.95)';
        [[0.15, 0.1], [0.5, 0.18]].forEach(function (c) { var x = LW * c[0] + Math.sin(T * 0.1 + c[0] * 9) * 10, y = LH * c[1]; g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.arc(x + 17, y - 6, 19, 0, Math.PI * 2); g.arc(x + 36, y, 14, 0, Math.PI * 2); g.fill(); });
        // forest
        for (var i = 0; i < Math.ceil(LW / 46) + 1; i++) {
          var tx = i * 46 + (i % 2) * 12, ty = LH * 0.5 - (i % 3) * 10;
          g.beginPath(); g.moveTo(tx, ty - 70); g.lineTo(tx + 24, ty); g.lineTo(tx - 24, ty); g.closePath(); g.fillStyle = i % 2 ? '#3f8f4f' : '#4aa451'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
        }
        g.beginPath(); g.moveTo(0, LH * 0.52); g.quadraticCurveTo(LW * 0.3, LH * 0.46, LW * 0.6, LH * 0.53); g.quadraticCurveTo(LW * 0.85, LH * 0.58, LW + 2, LH * 0.5); g.lineTo(LW + 2, LH + 2); g.lineTo(0, LH + 2); g.closePath();
        g.fillStyle = '#9ad672'; g.fill(); outline(g, 2);
        for (var f = 0; f < 22; f++) {
          var fx = ((Math.sin(f * 12.9898) * 43758.5453) % 1 + 1) % 1 * LW, fy = LH * 0.58 + ((Math.sin(f * 78.233) * 12345.678) % 1 + 1) % 1 * LH * 0.4;
          g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + 8); g.strokeStyle = '#3fae5f'; g.lineWidth = 1.5; g.stroke();
          g.beginPath(); g.arc(fx, fy, 3.5, 0, Math.PI * 2); g.fillStyle = ['#ff7eb6', '#fff', '#f5c330', '#b48cf0'][f % 4]; g.fill();
        }
        // sign
        var sx = LW * 0.06, sy = LH * 0.52;
        rr(g, sx + 26, sy - 6, 7, 40, 2); g.fillStyle = '#8a6142'; g.fill(); outline(g, 1.8);
        rr(g, sx, sy - 34, 120, 32, 8); g.fillStyle = '#c98f5a'; g.fill(); outline(g, 2.5);
        g.font = '20px ' + FONT; g.fillStyle = '#fff8ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Leśna Polana', sx + 60, sy - 17);
        // butterflies
        for (var bI = 0; bI < 3; bI++) {
          var bx = LW * (0.3 + 0.25 * bI) + Math.sin(T * 0.7 + bI * 2) * 40, by = LH * (0.4 + 0.08 * bI) + Math.sin(T * 1.3 + bI) * 16, fl = Math.abs(Math.sin(T * 9 + bI)) * 0.8 + 0.2;
          g.save(); g.translate(bx, by); g.fillStyle = ['#ffb3d1', '#ffe066', '#b9d8ff'][bI];
          g.beginPath(); g.ellipse(-4, 0, 5 * fl, 7, -0.4, 0, Math.PI * 2); g.ellipse(4, 0, 5 * fl, 7, 0.4, 0, Math.PI * 2); g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke();
          g.restore();
        }
        var mp = meadowPets();
        mp.slice().sort(function (a, b) { return MR(a).y - MR(b).y; }).forEach(function (p) {
          var r = MR(p), s = meadowScale(p), G = geo(p.sp, p.stage), lift = r.hop >= 0 ? Math.sin(Math.PI * r.hop) * 18 : 0;
          if (SP[p.sp].hops && r.walking && !reduce) lift += Math.abs(Math.sin(r.legs * 0.55)) * 7 * s;
          shadow(r.x, r.y, (G.x1 - G.x0) * s * 0.4);
          g.save(); g.translate(r.x, r.y - lift); g.scale(s * r.face, s);
          drawCritter(g, p.sp, { t: T, stage: p.stage, legs: r.walking ? r.legs : 0, wear: wearOf(p), eye: r.hop >= 0 ? 'happy' : 'open', mouth: r.hop >= 0 ? 'open' : 'smile', seed: r.seed, wag: 0.5 });
          g.restore();
          g.font = '17px ' + FONT; var tw = g.measureText(p.name).width + 14;
          rr(g, r.x - tw / 2, r.y + 6, tw, 22, 10); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
          g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.name, r.x, r.y + 17.5);
        });
        if (!mp.length) {
          g.font = '24px ' + FONT; var msg = 'Na polanie nikogo nie ma.', msg2 = 'Tu przychodzą zwierzątka z domku.';
          rr(g, LW / 2 - 170, LH * 0.66, 340, 70, 18); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill(); outline(g, 2.5);
          text(msg, LW / 2, LH * 0.66 + 22, 24, INK); text(msg2, LW / 2, LH * 0.66 + 50, 20, MUTED);
        }
        drawParts();
      }
      function draw() {
        g.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
        if (GS && MG[mode]) { MG[mode].draw(); if (!MG[mode].ownParts) drawParts(); }
        else if (mode === 'polana') drawPolana();
        else drawHome();
      }
      function frame(ts) {
        raf = 0;
        if (!running) return;
        var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
        last = ts;
        update(dt); draw();
        raf = requestAnimationFrame(frame);
      }
      function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

      // ---------- help / news ----------
      function showHelp() {
        var p = sel(); if (!p || panel) return;
        save.seenHelp = true; save.seenLove = true; persist();
        panel = ctx.panel({
          title: 'Zwierzątka', closable: false, button: 'Do domku',
          lines: ['To jest ' + p.name + ', Twój maluch!', 'Karm, kąp, usypiaj i baw się. Za opiekę są poziomy. Na poziomie 10 i 20 dotknij „Urośnij!”.', 'Głaszcz je palcem. Po dobrym głaskaniu wystawi brzuszek!',
            'Gdy odwiedzasz je codziennie i dbasz o nie, rosną serduszka ♥. Każde serduszko to nowa niespodzianka!',
            { text: 'Nic złego się nie stanie. Dotknij tabliczki z imieniem, żeby je zmienić. W Rodzinie adoptujesz więcej zwierzątek.', muted: true }],
          onPlay: function () { panel = null; var q = sel(); if (q) { R(q).hop = 0; say(q, 'Cześć! Jestem ' + q.name + '!', 2.4); } }
        });
      }
      function showNews() {
        var p = sel(); if (!p || panel) return;
        save.seenV2 = true; save.seenHelp = true; save.seenLvl = true; save.seenLove = true; persist();
        panel = ctx.panel({
          title: 'Nowości w domku!', closable: false, button: 'Super!',
          lines: [p.name + ' ma poziom ' + levelOf(p.gp) + '. Za opiekę są poziomy, a na poziomie 10 i 20 dotknij „Urośnij!”.','W Rodzinie adoptujesz lisa, fenka, wiewiórkę, borsuka, chomika, świnkę morską, królika albo kotka. W domku zmieszczą się trzy naraz!',
            'Głaszcz zwierzątko palcem, a wystawi brzuszek. Jest też 5 nowych zabaw.'],
          onPlay: function () { panel = null; var q = sel(); if (q) { R(q).hop = 0; R(q).happy = 1.5; say(q, 'Hura! Będę mieć przyjaciół!', 2.4); } }
        });
      }

      function showLevels() {
        var p = sel(); if (!p || panel) return;
        save.seenLvl = true; persist();
        panel = ctx.panel({
          title: 'Nowość: poziomy!', closable: false, button: 'Super!',
          lines: ['Każde zwierzątko ma teraz swój poziom. ' + p.name + ' ma poziom ' + levelOf(p.gp) + '.', 'Karmienie, kąpiel, spanie, głaskanie i zabawy dają punkty.',
            'Na poziomie 10 i 20 pojawi się przycisk „Urośnij!”. Dotknij go, a zwierzątko urośnie!'],
          onPlay: function () { panel = null; var q = sel(); if (q) { R(q).hop = 0; R(q).happy = 1.5; say(q, canGrow(q) ? 'Hura! Mogę urosnąć!' : 'Zbieramy poziomy!', 2.4); } syncGrow(); }
        });
      }

      // once, after the old Pokoik save was imported (save.deco.pk 1 -> 2)
      function showPokoik() {
        if (panel || save.deco.pk !== 1) return;
        save.deco.pk = 2; persist();
        panel = ctx.panel({
          title: 'Nowość: Sypialnia!', closable: false, button: 'Idź do Sypialni',
          lines: ['Twój Pokoik jest teraz Sypialnią w domku!', 'Wszystkie rzeczy z Pokoiku są Twoje także tutaj. To, co się nie zmieściło, czeka w Pudle (przycisk Urządź).',
            { text: 'Zwierzątka też tam zajrzą: pobawią się lalką, autkiem i jednorożcem, posiedzą w namiocie i zagrają na pianinku.', muted: true }],
          secondary: [{ label: 'Później', onClick: function () { panel = null; } }],
          onPlay: function () {
            panel = null; if (mode !== 'home') return;
            goRoom(3); ctx.sfx('whoosh');
            later(function () { var q = sel(); if (q && !q.asleep && mode === 'home') { R(q).hop = 0; R(q).happy = 1.5; say(q, 'Ale tu ładnie!', 2); } }, 1400);
          }
        });
      }

      function showLove() {
        var p = sel(); if (!p || panel) return;
        save.seenLove = true; persist();
        panel = ctx.panel({
          title: 'Nowość: serduszka!', closable: false, button: 'Super!',
          lines: ['Każde zwierzątko ma teraz serduszka miłości, aż do 5. ' + p.name + ' ma już ' + hearts(p) + ' ♥.',
            'Serduszka rosną, gdy odwiedzasz zwierzątko codziennie, karmisz je, gdy jest głodne, głaszczesz w ulubione miejsce i gdy uczysz się w Matmie, Angielskim i Polskim.',
            'Każde nowe serduszko to niespodzianka: przybieganie na zawołanie, sztuczki, prezenty i całusy!',
            { text: 'Serduszka nigdy nie znikają. Dotknij ♥ przy imieniu, a zwierzątko podpowie, co lubi.', muted: true }],
          onPlay: function () { panel = null; var q = sel(); if (q) { R(q).hop = 0; R(q).happy = 1.5; burst('heart', R(q).x, R(q).y - 40 * petScale(q), 5); say(q, LOVE_SAY[Math.max(1, hearts(q))], 2.2); } }
        });
      }

      // test hook (read-only use)
      cv._zw = function () {
        return {
          gift: gift ? { k: gift.k, x: gift.x, y: gift.y, id: gift.id } : null, kiss: !!kiss, trickBar: trickBar, gifts: JSON.parse(JSON.stringify(save.gifts)), learnDay: save.learnDay,
          mode: mode, S: S, LW: LW, VW: VW, Z: Z, room: room, camX: camX, LH: LH, HS: HS, FY: FY, sel: save.sel, slots: save.slots, basketLeft: save.basketLeft, food: !!food, speech: speech ? speech.text : null, dark: dark, plate: plate, duo: !!duo, growQ: growQ.length, overlay: !!overlay, growBtn: !growBtn.hidden,
          pets: save.pets.map(function (p) {
            var r = p.home ? R(p) : MR(p), pose = p.home ? poseOf(p) : 'stand', G = geo(p.sp, p.stage, pose);
            return { love: p.love, hearts: heartsOf(p.love || 0), spot: p.spot, spotKnown: !!p.spotKnown, call: !!(p.home && R(p).call), carry: p.home ? R(p).carry || null : null, trick: p.home && R(p).trick ? R(p).trick.k : null,
              id: p.id, sp: p.sp, name: p.name, stage: p.stage, gp: p.gp, lvl: levelOf(p.gp), ready: canGrow(p), gToday: p.gToday || 0, home: p.home, asleep: p.asleep, needs: p.needs, wear: wearOf(p),
              x: r.x, y: p.home ? petY(p) : r.y, s: p.home ? petScale(p) : meadowScale(p), face: r.face, belly: r.belly || 0, pm: r.pm || 0, pose: pose,
              box: { x0: G.x0, x1: G.x1, top: G.top, hx: G.hx, hy: G.hy, hr: G.hr, cx: G.cx, cy: G.cy, rx: G.rx } };
          }),
          deco: JSON.parse(JSON.stringify(save.deco)), IS: IS, decoSel: decoSel ? decoSel.id : 0, tools: !tools.hidden,
          items: decoItems().map(function (it) { var p = ipos(it); return { id: it.id, k: it.k, x: p.x, y: p.y, w: p.d.w, h: p.d.h, key: ikey(it, p), L: DI(it.k).L }; }),
          gs: GS ? JSON.parse(JSON.stringify(GS, function (k, v) { return k === 'btns' ? undefined : v; })) : null,
          bath: bath ? (function () {
            var b = bathGeo(), out = { step: bath.step, prog: bathProg(), mud: [], foam: [], wet: [], duck: duckPos(), pets: [], tool: { x: bath.sx, y: bath.sy }, w: b.w, cx: b.cx, top: b.top };
            b.list.forEach(function (o) {
              var sp = function (q) { return { x: o.x + q.x * o.s, y: o.feet + q.y * o.s, a: q.a }; };
              ['mud', 'foam', 'wet'].forEach(function (k) { out[k] = out[k].concat(o.pp[k].map(sp)); });
              out.pets.push({ id: o.p.id, x: o.x, feet: o.feet, s: o.s, prog: bathProgOf(o.pp), soaped: !!o.pp.soaped });
            });
            return out; })() : null
        };
      };

      // debug hook (tests only): NG_DEBUG.zwierzak.play('ball' | 'chase' | 'hug') starts a scene now if two pets are free
      if (window.NG_DEBUG) window.NG_DEBUG.zwierzak = {
        play: function (k) { return startPlay(k); }, stop: stopPlay,
        scene: function () { return play ? JSON.parse(JSON.stringify(play)) : null; }, ball: function () { return playBall(); }, state: cv._zw,
        love: function (n, id) { var p = id ? byId(id) : sel(); if (!p) return; p.love = n; renderChips(); persist(); },
        addLove: function (src, n) { return addLove(sel(), src, n); }, giftNow: function () { giftT = 0; }, toyNow: function () { toyT = 0; }, toy: function () { return toyPlay ? { id: toyPlay.id, it: toyPlay.it, ph: toyPlay.ph } : null; }, kiss: function () { startKiss(sel()); }, trick: function (k) { doTrick(k); }, room: function (i) { goRoom(i, true); },
        // all together: bathAll() starts a group bath, bathStep() finishes the current step, groupGame(k) starts a
        // group game for the awake pets without paying, meal() is the dinner's state
        bathAll: function () { startBath(null, true); }, bathEntry: function () { bathEntry(); },
        // Farma 6: the vase on the screen (canvas px), and the chosen pet sent to sniff it
        vase: function () {
          var it = null; save.deco.items.forEach(function (o) { if (o.k === 'wazon') it = o; }); if (!it) return null;
          var p = ipos(it); return { id: it.id, x: (p.x - camX) * S, y: p.y * S, w: p.d.w * S, h: p.d.h * S, room: roomOf(p.x), bq: VASE_BQ, sel: decoSel === it, f: !!it.f };
        },
        sniff: function () {
          var p = sel(), it = null; save.deco.items.forEach(function (o) { if (o.k === 'wazon') it = o; });
          if (!p || !it || mode !== 'home') return false;
          var r = R(p), ip = ipos(it), x = clamp(ip.x + ip.d.w / 2 + 30 * HS, edge(p), LW - edge(p));
          r.visit = { id: it.id, k: 'wazon', x: x, y: clamp(ip.y + 6, floorY(0), floorY(1)), ix: ip.x }; r.tx = r.visit.x; r.ty = r.visit.y; r.wanderT = 9;
          return true;
        },
        bathStep: function () {
          if (!bath || bath.step >= 3) return;
          var k = ['mud', 'foam', 'wet'][bath.step];
          bath.pets.forEach(function (pp) { pp[k].forEach(function (q) { q.a = 0; }); pp.soaped = true; });
          nextBathStep();
        },
        groupGame: function (k) { startGroupMini(k || 'pociag', awakeHome().slice(0, GRP_MAX).map(function (q) { return q.id; })); },
        meal: function () { return food ? JSON.parse(JSON.stringify(food)) : null; },
        // the group games: gameEnd() presses "Koniec"; Chowany: hide() lists where everyone is (world and screen
        // coordinates), find(id) finds one (the next hidden one without an id), skipCount() ends the counting;
        // Zdjęcie: ready(ids) makes them look at the camera (all without ids), snap() presses the shutter, photo() the best one
        gameEnd: function () { if (GS && MG[mode] && !GS.done) MG[mode].finish(); },
        hide: function () {
          if (mode !== 'chowany' || !GS) return null;
          var c = GS;
          return { ph: c.ph, round: c.round, found: c.found, left: c.left, room: room, cam: camX, Z: Z, S: S, spots: c.spots.map(function (sp) { var o = MG.chowany.pos(sp); return { id: sp.id, prop: sp.prop || null, it: sp.it || null, room: o && o.room }; }),
            pets: c.ids.map(function (id) { var st = c.st[id], hp = !st.found && MG.chowany.hidePose(byId(id), st); return { id: id, found: st.found, spot: st.spot, room: hp ? hp.o.room : roomOf(st.fx), x: hp ? hp.rx : st.fx, y: hp ? hp.ry : st.fy, sx: ((hp ? hp.rx : st.fx) - camX) * S, sy: (hp ? hp.ry : st.fy) * S }; }) };
        },
        find: function (id) {
          if (mode !== 'chowany' || !GS || GS.ph !== 'seek') return false;
          var c = GS, t = id || c.ids.filter(function (x) { return !c.st[x].found; })[0]; if (!t || c.st[t].found) return false;
          MG.chowany.foundOne(t); return true;
        },
        skipCount: function () { if (mode === 'chowany' && GS && GS.ph === 'count') GS.phT = 0.001; },
        ready: function (ids) { if (mode !== 'zdjecie' || !GS) return; (ids || GS.ids).forEach(function (id) { if (GS.st[id] && !GS.st[id].ready) MG.zdjecie.tapPet(id); }); },
        snap: function () { if (mode === 'zdjecie') MG.zdjecie.shoot(); },
        photo: function () { return photoBest ? { n: photoBest.n, all: photoBest.all, len: photoBest.url.length } : null; }
      };

      // ---------- boot ----------
      settle(NOW);
      var away = save.lastSeen ? NOW - save.lastSeen : 0;
      homePets().forEach(function (p) { if (p.asleep && p.needs.sleep >= 100) p.asleep = false; });
      save.pets.forEach(function (p) { ctx.sticker('sp-' + p.sp); });
      if (save.pets.length) statsPets();   // a migrated grown-up gets its medal and sticker right away
      pkStat();
      var ro = new ResizeObserver(function () { layout(); });
      ro.observe(cvWrap);
      renderChips();
      setMode('home');
      start();
      var first = sel();
      if (!save.pets.length) openAdopt();
      else if (!save.seenV2) showNews();
      else if (!save.seenHelp) showHelp();
      else if (!save.seenLvl) showLevels();
      else if (!save.seenLove) showLove();
      else if (save.deco.pk === 1) showPokoik();
      else if (first && first.asleep) say(first, 'Chrr...', 1.5);
      else if (first && away > 6 * 3600000) {
        homePets().forEach(function (p) { var r = R(p); r.hop = 0; r.happy = 1.5; });
        say(first, 'Hej! Brakowało mi Ciebie!', 2.8);
        burst('heart', R(first).x, R(first).y - 40 * petScale(first), 5);
        if (minNeed(first) < 45) { var lk0 = lowest(first); later(function () { if (mode === 'home' && !speech && !food && !first.asleep) say(first, needSay(lk0, first.needs[lk0]), 2.6); }, 3200); }
      } else if (first) say(first, pick(['Cześć!', 'Hej, to Ty!', 'Hura, jesteś!']), 1.8);
      // a pet that ate in a restaurant (NG.petArt.feed) tells about it once it is home and awake
      (function () {
        var fed = homePets().filter(function (p) { return p.resto && !p.asleep; });
        if (!fed.length || !save.seenLvl) return;
        var p = fed.indexOf(first) >= 0 ? first : fed[0], farm = !!p.restoFarm;
        fed.forEach(function (q) { delete q.resto; delete q.restoFarm; addLove(q, 'resto', 1); });
        later(function () {
          if (mode !== 'home' || food || !p.home || p.asleep) return;
          var r = R(p); r.hop = 0; r.happy = 1.6;
          say(p, vb(p.name, 'Byłem', 'Byłam') + (farm ? ' w restauracji! Jedzenie z Twojej farmy!' : ' w restauracji! Mniam!'), 2.6);
        }, 2400);
      })();
      // love: pets with 2 hearts run up to say hello; the first visit of the day and learning today give hearts
      if (!panel && save.seenLove) greetRun();
      homePets().forEach(helloLove);
      learnLove(3600);
      persist();

      return {
        pause: function () { stopPlay(); running = false; if (raf) cancelAnimationFrame(raf); raf = 0; persist(); },
        resume: function () { if (running) return; running = true; settle(Date.now()); homePets().forEach(helloLove); learnLove(800); updateHud(); start(); },
        destroy: function () {
          stopPlay(); running = false; if (raf) cancelAnimationFrame(raf); raf = 0;
          if (GS && !GS.done && MG[mode]) { try { var fq = clamp(MG[mode].frac(), 0, 1); (GS.ids ? GS.ids.map(byId) : [sel()]).forEach(function (q) { if (q) addNeed(q, 'fun', 25 * fq); }); } catch (e) {} }
          flushMeal();
          if (gift) { save.gifts[gift.k] = (save.gifts[gift.k] || 0) + 1; gift = null; }   // a present left on the floor is kept
          persist();
          timers.forEach(clearTimeout); timers = [];
          ro.disconnect();
          cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointercancel', onUp);
          window.removeEventListener('keydown', onKey);
          if (panel) { try { panel.close(); } catch (e) {} panel = null; }
          root.remove();
        }
      };
    }
  });
})();
