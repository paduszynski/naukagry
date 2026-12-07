/*
 * Obrońcy łąki: a "survivors"-style arena game. A little animal guards the picnic; bugs come from every side.
 * The hero attacks on its own, the child only runs (drag anywhere = floating joystick, or WASD / arrows).
 * Chased-away bugs leave dewdrops (experience); every level stops the game and offers 3 cards:
 * a new weapon, a stronger weapon or a helper (speed, health, magnet...). Weapons and helpers go up to level 5,
 * at most 4 weapons in one run. "Inne karty" (or key R) draws 3 other cards, REROLLS times per run.
 * Super-weapons (EVO): a weapon at level 5 + its paired helper = a gold "SUPER!" card (always offered while it can be
 *   taken); it replaces the weapon in its slot (gold ring on the HUD). Weapon cards say which helper they pair with,
 *   helper cards which of our weapons they help; the pause screen lists the pairs. The boss gets BOSS_EVO more health
 *   for every super-weapon the hero carries (up to BOSS_EVO_MAX), so a strong build still has a fight
 *   (about 20-60 s in simulated runs).
 * A run lasts 5 minutes: three big bugs with a crown on the way (ELITE_AT; they leave a present = a free card),
 * then the boss of the land (mole / boar / toad / giant caterpillar / scorpion / owl / bug snowman). Beating the boss wins
 *   the land and opens the next one (Łąka, Las, Nad stawem, Ogródek, Pustynia, Nocny las, Zima).
 * Ogródek (2.64): garden beds, crates and fences stand on the ground (OBST, made per square of the ground, never at the
 *   start, open paths between them); the hero and walking bugs go round them, flying bugs and all shots fly over.
 *   Boss Wielka Gąsienica: a head with body segments that follow its path (hitting any part hurts it); it rears up and
 *   lunges (a red lane) or spits sticky silk (slows the hero, SILK).
 * Pustynia (2.64): antlions dig sand funnels (FUNNEL) that slow the hero and pull it to the middle (never more than
 *   DRIFT of its own speed, so walking out always works; chasing the antlion away fills the funnel). Boss Skorpion:
 *   a tail strike at a red ring (it follows the hero, then stops: SCORP) and a dig under the sand.
 * Nocny las (2.65): it is dark but for a circle of light round the hero (LIGHT; bugs out of it show glowing eyes, the
 *   weapons aim only into the light); wild fireflies make the light bigger for a while, the hero's own firefly too.
 *   Boss Sowa (OWL): perches in the dark past the light, swoops along a red lane, hoots (the light shrinks).
 * Zima (2.65): ice: the hero speeds up and glides instead of stopping at once (ICE). Boss Bałwan z robaczków
 *   (SNOWMAN): throws snowballs at red rings and loses a ball every third of its health.
 * Heroes (hedgehog, fennec, rabbit, turtle, squirrel, fox, badger, hamster, cat) differ in health, speed, the first
 *   weapon and a trait (TRAITS, one short line with an icon on the hero card, a badge next to "Poziom" in a run):
 *   Kolczasty (hurt: a ring of SPIKES), Zwinny (DODGE of the hits), Szczęściarz (LUCK: more berries, magnets, presents),
 *   Skorupa (SHELL: a hit at low health -> hides in the shell, once per 30 s), Zbieraczka (dew from afar, `mag`),
 *   Zryw (DASH after the level cards), Kopacz (a HOLE behind the badger: a bug falls in, hurt and dazed),
 *   Policzki (CHEEK: every 12 drops a burst of +20% dew), 9 żyć (LIVES: once per run back up with half the health).
 *   All but the first two open by playing (`need` in HEROES), not for stars; the four new ones (`pet`) also open at once
 *   when the child has such a pet in Zwierzątko, and stay open (save.open).
 * Budzik (cdMul) also speeds up the acorns (Żołędzie and Żołędziowa karuzela spin faster and hit again sooner).
 * Heroes look like the Zwierzątko pets (NG.petArt, see heroLook); if the child has a pet of that species, the hero
 *   is that pet (its name, stage and clothes; the cat: any of kotr / kotsz / kotp). The turtle has no Zwierzątko
 *   species and is drawn here in the same style.
 * Stronger bugs are the same bugs in another colour (TIERS): blue = tougher, red = the toughest; they come later in a run.
 * Meadow events (EVENTS): every EVENT_EVERY seconds (not during the boss) one thing appears EVENT_DIST from the hero
 *   (an arrow at the screen edge points to it) and goes away after EVENT_LIFE seconds: a bell (touch it: a ring wave
 *   chases away every ordinary bug on the screen, elites lose a big part of their health), a clock (touch it: the bugs
 *   sleep for `freeze` seconds) and a ladybug in a web (stand next to it for `hold` seconds: it flies with the hero for
 *   the rest of the run and shoots dots, see LADY; at most `max` per run).
 * "Zostań dłużej": after the boss a small card asks "Wróć z wyprawy" or "Zostań dłużej!" (free). The win is saved at
 *   that moment either way. Extra time is endless: more bugs (LONG_MORE), tougher (LONG_HP), nearly all blue or red
 *   (LONG_RED, LONG_PLAIN), a crowned bug every LONG_ELITE seconds, no boss; the HUD shows "+m:ss".
 * Album robaczków (menu button): every bug kind in EN x colour (1 + TIERS), every land's crowned bug and every boss,
 *   built from EN / TIERS / ARENAS / BOSS (Polish name n / name, English name en), so new bugs show up on their own.
 * 50 ★ per run, nothing is paid back: stars come from learning.
 * Nasionka (seeds, SEED): the game's own money, never turned into stars and never bought with stars. A seed drops
 *   now and then from a bug (it flies in like dew), a crowned bug leaves `elite`, the boss gives `boss`, and the end of
 *   every run (a loss too) adds `min` per full minute (at most `minMax`). The HUD shows them under the bug count.
 * Ogród talentów (menu button, TALENTS): permanent upgrades for seeds, a few levels each at rising prices (health,
 *   damage, speed, a start magnet, more "Inne karty", a start card at level 2, more berries). They are small on purpose
 *   (all maxed, kite bot in 2.57: Las 65 -> 74%, Nad stawem 74 -> 92%). "Zwróć nasionka" gives every seed back.
 * Numbers on the cards (made from W, EVO, HELP, HEROES and the trait tables, so they never go stale): a level-up card
 *   shows what changes ("Obrażenia 8 -> 12"), a new weapon its main numbers, a helper its whole effect now -> next,
 *   a super-weapon its key numbers (EVO_SHOW); hero cards show health, speed, the first weapon and the trait's number;
 *   the pause screen lists every weapon's numbers, the totals, the trait in this run and the talents.
 * Korony (difficulty crowns, CROWNS): winning a land opens crown 1 there, winning crown n opens crown n + 1 (up to 3).
 *   Small crown toggles under each land button in the menu (tap = on, tap again = off; gold = won); 0 = a normal run.
 *   Each crown: more bugs (rate), tougher (hp, the boss bossHp), harder hits (hurt), more blue / red ones (t2, t3)
 *   (the lands are not equally hard, so CROWN_LAND scales these per land and crown),
 *   an extra crowned bug (elite), from crown 2 a new boss attack (the mole sends a second mound that bursts into
 *   clods, the boar charges twice, the toad splashes wider and brings more flies, the owl's hoot throws feathers, the
 *   snowman throws three snowballs and falls apart into bugs), at crown 3 a faster boss (bossSpd,
 *   bossWait) and the land's twist (TWISTS: nettles sting on Łąka, webs slow you in Las, puddles hatch mosquitoes
 *   Nad stawem, sprinklers in Ogródek, a sandstorm on Pustynia, the light fades in Nocny las, gusts in Zima).
 *   The ground gets darker and redder (tint), the HUD shows a crown badge. Rewards are never stars:
 *   a sticker per land and crown, medals for crowns in total, and a crown win adds `seeds` x the run's seeds (once).
 * Save (naukagry.obroncy): hero, arena (last chosen), won { '<arena id>': true }, best { '<arena id>': seconds }, runs,
 *   open { '<hero id>': true } (heroes opened by a Zwierzątko pet),
 *   long { '<arena id>': best extra seconds }, album { '<kind>': [n per colour], 'elite:<kind>': n, 'boss:<kind>': n }
 *   (bugs chased away; added in commit() from the run's own counts R.alb), seeds (the bank), tal { '<talent>': level },
 *   crowns { '<arena id>': best crown won }, ksel { '<arena id>': crown chosen }, crec { '<arena id><crown>': [longest
 *   run before the win (s), fastest win (s)] }.
 * Stats: bugs (chased away, add), best (longest run in seconds, max), mins (same in minutes, for the quest),
 *   wins (add), arenas (lands won, max), lvl (best level in a run, max), evos (super-weapons taken, add),
 *   long (extra time in seconds, max), kinds (album entries discovered, max), seeds (earned, add),
 *   talents (talent levels bought, max), crowns (best crowns of all lands together, max).
 * Test hooks (window.NG_DEBUG = {} before loading): NG_DEBUG.obroncy start, step, move, pick, god, speed,
 *   give(id, lvl) (set a card's level, a super-weapon id evolves its weapon), reroll(), event(kind) (an event next to
 *   the hero), winNow() (beat the boss now), stay(yes) (answer the "Zostań dłużej" card), album() (save.album),
 *   heroes(), heroOpen(id), menu() (show the menu again), trait(fire) ({ hero, trait, n = times it worked, gauge };
 *   fire = make it work now), seeds() ({ run, end, bank, tal }), garden(), buy(id), refund(), tal(id, lvl) (set a talent),
 *   addSeeds(n), pause(), cards(ids) (show these cards on the open card screen), start(hero, arena, crown),
 *   crowns() ({ best, sel, rec }), crownPick(arena, n) (the menu toggle, locks included), setCrowns(arena, n),
 *   hazard() (a crown-3 twist next to the hero, the sandstorm at once), bossLog() (how often each new boss attack
 *   happened), crownLand(id, m) (set CROWN_LAND while tuning), obstAt(x, y, r) (a garden thing there?), obst() (the
 *   garden things around the hero), obstSalt(n) (another garden), funnels(), dig(dx, dy) (an antlion digs a funnel
 *   next to the hero), storm() (the sandstorm now or null), arenaTune(i, o) / bossTune(k, o) (tuning only),
 *   light() ({ r, boost, scare, dim, aim, dark }), flies(), fly() (a wild firefly next to the hero), ice() ({ vx, vy,
 *   on }: the hero's sliding speed), snow() (Bałwan's snowballs in the air).
 * World units: 1 unit = S css px; S is picked so that every screen shows about the same area of the meadow.
 */
(function () {
  'use strict';
  if (!window.NG) return;

  var INK = '#1d2f6f', GOLD = '#e3a008', PURPLE = '#7a4fc4', RED = '#cf412d';
  var FONT = '"Patrick Hand","Comic Sans MS",cursive';
  var PRICE = 50, RUN_T = 300, TAU = Math.PI * 2;
  var MAX_LV = 5, MAX_WEAPONS = 4, MAX_ENEMIES = 110, BORN = 0.45;
  var REROLLS = 2;                    // "Inne karty" per run
  var ELITE_AT = [100, 200, 240];     // seconds when a big bug with a crown (and a present) comes
  var BOSS_EVO = 0.8, BOSS_EVO_MAX = 3;   // the boss has +80% health for every super-weapon the hero carries (at most 3)
  // meadow events: one every EVENT_EVERY s (random in the range), EVENT_DIST units from the hero, gone after EVENT_LIFE s.
  // w: how often; col: banner and arrow colour; touch: how close the hero must come; hold: seconds to stand next to it
  var EVENT_EVERY = [35, 55], EVENT_LIFE = 20, EVENT_DIST = [150, 260];
  var EVENTS = {
    dzwonek: { w: 1, col: GOLD, touch: 30, elite: 0.45, hello: 'Dzwonek!', used: 'Dzyń! Robaczki uciekają!', draw: drawBell },     // elite: share of a crowned bug's health
    zegar: { w: 1, col: '#3f86d8', touch: 30, freeze: 5, hello: 'Zegar!', used: 'Robaczki śpią!', draw: drawClock },                // freeze: seconds
    biedronka: { w: 1, col: '#e2533f', touch: 50, hold: 2, max: 2, hello: 'Uratuj biedronkę!', used: 'Biedronka pomaga!', draw: drawWebbed }   // max: ladybugs per run
  };
  var LADY = { cd: 0.8, dmg: 6, range: 220, spd: 300 };   // a freed ladybug shoots one dot every cd s at the nearest bug
  // "Zostań dłużej" (extra time after the boss): LONG_MORE s = as many bugs again (up to MAX_ENEMIES),
  // LONG_HP / LONG_HURT = bug health / how much they hurt, x(1 + k) every minute, compounding (hurt counts before
  // Gruba skórka), so even a full build goes down in the end; LONG_SPD = bug speed the same way, at most LONG_SPD_MAX
  // times, and knock-backs and daze get weaker by as much (running away or a wall of knock-backs does not last forever);
  // a crowned bug every LONG_ELITE s;
  // red bugs from LONG_RED[0] to LONG_RED[1] of all (over 4 minutes), LONG_PLAIN stay plain, the rest are blue
  var LONG_MORE = 90, LONG_HP = 0.4, LONG_HURT = 0.35, LONG_SPD = 0.1, LONG_SPD_MAX = 2, LONG_ELITE = 60, LONG_RED = [0.4, 0.8], LONG_PLAIN = 0.05;
  // Korony (difficulty crowns), index = crown - 1. rate / hp / hurt: x how many bugs come, their health, how much they
  // hurt; t2 / t3: extra share of blue / red bugs (growing over the run); elite: extra seconds with a crowned bug;
  // bossHp: x the boss's health; boss: the boss's new attack from this crown (1 = yes); bossSpd: x its speed and
  // bossWait: x its pauses; twist: the land's twist (TWISTS); seeds: a crown win adds this share of the run's seeds;
  // tint: how far the ground turns to CROWN_TINT
  var CROWNS = [
    { rate: 1.25, hp: 1.4, hurt: 1.15, t2: 0.08, t3: 0.03, elite: [], bossHp: 1.4, boss: 0, bossSpd: 1, bossWait: 1, twist: false, seeds: 0.5, tint: 0.1 },
    { rate: 1.5, hp: 1.8, hurt: 1.3, t2: 0.14, t3: 0.07, elite: [160], bossHp: 1.8, boss: 1, bossSpd: 1, bossWait: 1, twist: false, seeds: 1, tint: 0.2 },
    { rate: 1.75, hp: 2.2, hurt: 1.45, t2: 0.2, t3: 0.12, elite: [160], bossHp: 2.2, boss: 1, bossSpd: 1.25, bossWait: 0.75, twist: true, seeds: 1.5, tint: 0.3 }
  ];
  var CROWN0 = { rate: 1, hp: 1, hurt: 1, t2: 0, t3: 0, elite: [], bossHp: 1, boss: 0, bossSpd: 1, bossWait: 1, twist: false, seeds: 0, tint: 0 };
  // the lands are not equally hard (kite bot without talents: Łąka ~98%, Las ~65%, Nad stawem ~74% won), so a crown
  // pushes each land by its own share: rate, hp and hurt above 1 and t2 / t3 are multiplied by CROWN_LAND (keep each
  // crown's numbers at least those of the crown before, so the menu line never goes down; balance is in the README).
  // Ogródek and Pustynia are hard already without a crown, so there a crown is mostly the stronger boss, its new
  // attack, the extra crowned bug and the twist
  var CROWN_LAND = { laka: [3.4, 1.8, 1.28], las: [0.4, 0.38, 0.35], staw: [0.35, 0.35, 0.3], ogrod: [0.05, 0.12, 0.15], pustynia: [0.05, 0.05, 0.1], noc: [0.1, 0.06, 0.12], zima: [0.25, 0.15, 0.2] };
  // the numbers of crown c (1..3) in a land, or CROWN0
  function crownK(c, a) {
    if (!c) return CROWN0;
    var K = CROWNS[c - 1], m = CROWN_LAND[a.id] == null ? 1 : CROWN_LAND[a.id], o = {};
    if (Array.isArray(m)) m = m[c - 1];
    Object.keys(K).forEach(function (k) { o[k] = K[k]; });
    ['rate', 'hp', 'hurt'].forEach(function (k) { o[k] = 1 + (K[k] - 1) * m; });
    o.t2 = K.t2 * m; o.t3 = K.t3 * m;
    return o;
  }
  var CROWN_TINT = '#7a3424';
  // crown 3: one twist per land lies on the ground. A new one every `every` s from `from` s (at most `max` at once),
  // `dist` units from the hero, ahead of it; it stays `life` s (the first `warm` s it only fades in and does nothing).
  // rad: its size; sting: health lost per `tick` s inside; slow: x the hero's speed inside; hatch: a mosquito flies
  // out every `hatch` s; warn: the banner when the first one comes
  var TWISTS = {
    laka: { k: 'nettle', n: 'Pokrzywy', say: 'parzą', warn: 'Pokrzywy parzą!', rad: 30, sting: 4, tick: 0.5, every: 5, from: 15, max: 6, life: 24, warm: 1, dist: [110, 240] },
    las: { k: 'web', n: 'Pajęczyny', say: 'kleją łapki', warn: 'Pajęczyny kleją łapki!', rad: 34, slow: 0.5, every: 4, from: 15, max: 7, life: 24, warm: 1, dist: [110, 240] },
    staw: { k: 'puddle', n: 'Kałuże', say: 'wylatują z nich komary', warn: 'Z kałuż lecą komary!', rad: 38, slow: 0.7, hatch: 6, every: 6, from: 15, max: 5, life: 26, warm: 1, dist: [110, 240] },
    ogrod: { k: 'sprinkler', n: 'Zraszacze', say: 'moczą łapki', warn: 'Zraszacze moczą łapki!', rad: 40, slow: 0.6, every: 5, from: 15, max: 6, life: 24, warm: 1, dist: [110, 240] },
    // the sandstorm is not lying on the ground: a storm every `every` s from `from` s lasts `dur` s (fading in and out
    // for `fade` s); the hero sees only `view` units around (the rest is sand) and the wind pushes `push` units/s
    pustynia: { k: 'storm', storm: true, n: 'Burza piaskowa', say: 'zasłania i pcha', warn: 'Burza piaskowa!', every: 26, from: 18, dur: 9, fade: 1.5, view: 150, push: 30, col: ['#fff3d6', '#b8894a'], haze: [232, 196, 130] },
    // Nocny las: the light fades by itself: from `from` s it shrinks to `min` x over `fade` s after the last firefly
    noc: { k: 'dim', dim: true, n: 'Światło', say: 'samo gaśnie', warn: 'Światło gaśnie! Łap świetliki!', from: 15, fade: 22, min: 0.55 },
    // Zima: wind gusts (the storm without the haze): a warning (`warn2` s of thin snow lines first), then the wind
    // pushes `push` units/s for `dur` s
    zima: { k: 'gust', storm: true, n: 'Zamieć', say: 'wiatr pcha', warn: 'Zamieć! Wiatr pcha!', every: 16, from: 15, dur: 4.5, fade: 1.2, view: 0, push: 46, col: ['#8fb6e0', '#ffffff'] }
  };
  // Ogródek: garden beds, crates and fences stand on the ground (ARENAS obst). The ground is cut into OBST.cell squares;
  // a square holds one thing (chance p) at least `edge` units from its sides, so the lines between the squares stay
  // open paths 2 x edge wide (nothing can close the hero in), and nothing stands within `clear` units of the start.
  // The hero and the walking bugs go round them (a bug that runs into one slides towards its nearer end); flying bugs,
  // every shot and the bugs' spit fly over them. Same garden all run long (per-run salt, deterministic per square).
  var OBST = { cell: 250, edge: 40, p: 0.82, clear: 190 };
  var HERO_R = 11;           // the hero's footprint against the garden things
  // Pustynia: an antlion (mrówkolew) near the hero digs a sand funnel where it stands (dig s: it grows, harmless),
  // then sits in it for `life` s. Inside the hero is slowed (slow) and pulled to the middle (pull units/s, stronger
  // in the middle), at most `max` funnels at once, a new dig every cd s, only near[0]..near[1] units from the hero.
  // Chasing the antlion away fills its funnel. Pull and wind together are never more than DRIFT of the hero's own
  // (slowed) speed, so walking out always works.
  var FUNNEL = { rad: 58, pull: 42, slow: 0.72, life: 9, dig: 0.9, cd: 6, near: [70, 200], max: 4 };
  var DRIFT = 0.7;
  var SILK = { slow: 0.6, dur: 1.6 };   // Wielka Gąsienica's silk: the hero runs slower for dur s
  // Skorpion: the tail strike (a red ring that follows the hero until `lock` s before the sting, then stays),
  // reach: how far from the scorpion, rad: the ring; aim2: the faster 2nd and 3rd strike (korony)
  var SCORP = { reach: 125, rad: 44, aim: 1, aim2: 0.6, lock: 0.35 };
  // Nocny las (ARENAS dark): night, the hero sees only `r` units of light around itself (the rest is dark, the bugs show
  // only their glowing eyes); weapons aim only at bugs within the light + `aim` (you cannot aim at what you cannot see;
  // orbits, puddles and the like still hit by touch). The hero's own firefly (Świetlik, Burza świetlików) lights
  // `fly` / `burza` more. Wild fireflies drift in the dark (one every `every` s while fewer than `max`, `dist` units
  // away, gone after `life` s); touching one makes the light `boost` x bigger for `boostT` s (adds up to `boostMax`).
  // Sowa's hoot scares the light down to `scare` x for `scareT` s. `glow`: the light around a glowing beetle.
  var LIGHT = { r: 135, aim: 30, fly: 0.2, burza: 0.35, every: 3.5, max: 5, dist: [110, 260], life: 24, touch: 26, boost: 1.55, boostT: 10, boostMax: 18, scare: 0.6, scareT: 2.5, glow: 40 };
  // Zima (ARENAS ice): the hero slides on the ice; its speed turns to where the child steers by `grip` per s (higher =
  // quicker) and glides to a stop by `slide` per s when nobody steers. Steering against the slide grips `turn` x
  // harder, so turning round never feels stuck (a 6-year-old must still dodge in time)
  var ICE = { grip: 3.6, slide: 2.2, turn: 1.6 };
  // Sowa: perches in the dark `perch` units beyond the edge of the light (always on the screen), swoops along a red
  // lane (`aim` s, the lane stays put for the last `lock` s) at `swoop` units/s for `len` units (so it lands dizzy
  // not far past the hero), hoots (`hoot` s puffing up first); `near`: the hero this close makes it swoop at once.
  var OWL = { perch: 45, aim: 1.05, lock: 0.35, swoop: 360, len: 340, hoot: 0.7, near: 95, fly: 170 };
  // Bałwan z robaczków: throws snowballs at a red ring (`fly` s in the air, `rad` the ring, at most `reach` units);
  // korony: three at once, and at 2/3 and 1/3 of its health a ball of it breaks into `split` bugs; further than `roll`
  // units from the hero it rolls rollK x faster (it must always reach the hero)
  var SNOWMAN = { throwT: 0.75, fly: 1.05, rad: 40, reach: 260, split: 6, roll: 170, rollK: 2.6 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function fmtT(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function needFor(L) { return Math.round(3 + L * 3 + L * L * 0.15); }
  // a stable pseudo-random number for a ground cell (decor never moves when the camera does)
  function cellRnd(ix, iy, k) {
    var h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(k + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ---------- drawing helpers ----------
  function outline(g, w) { g.lineWidth = w || 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function ball(g, x, y, r, fill, lw) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 2); }
  function ell(g, x, y, rx, ry, fill, lw, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 2); }
  function line(g, pts, w, col) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.lineWidth = w || 2; g.strokeStyle = col || INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  function eye(g, x, y, r) { ball(g, x, y, r, '#fff', 1.2); ball(g, x + r * 0.3, y, r * 0.5, INK, 0); }
  function feet(g, ph, mv, x1, x2, col) {
    var o = mv ? Math.sin(ph) * 3.5 : 0;
    ell(g, x1 + o, -2, 4.5, 3, col, 1.6); ell(g, x2 - o, -2, 4.5, 3, col, 1.6);
  }
  function heart(g, x, y, r, fill) {
    g.beginPath(); g.moveTo(x, y + r * 0.9);
    g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.5);
    g.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    g.closePath(); g.fillStyle = fill; g.fill(); outline(g, Math.max(1.2, r * 0.2));
  }
  function star(g, x, y, r, fill, lw) {
    g.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = fill; g.fill(); if (lw !== 0) outline(g, lw || 1.6);
  }

  function rrPath(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // ---------- heroes: side view facing right, feet at (0,0) ----------
  function drawHog(g, ph, mv) {
    feet(g, ph, mv, -7, 8, '#d9a877');
    g.beginPath(); g.moveTo(-17, -3);
    [[-22, -10], [-16, -11], [-20, -19], [-13, -17], [-14, -26], [-7, -21], [-5, -30], [0, -23], [5, -29], [7, -21], [13, -24], [12, -15]].forEach(function (p) { g.lineTo(p[0], p[1]); });
    g.lineTo(13, -3); g.closePath(); g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2);
    g.beginPath(); g.moveTo(3, -3); g.quadraticCurveTo(1, -18, 12, -16); g.quadraticCurveTo(20, -13, 25, -7); g.quadraticCurveTo(18, -2, 3, -3); g.closePath();
    g.fillStyle = '#f3d2a2'; g.fill(); outline(g, 2);
    ball(g, 25, -7.5, 2.4, INK, 0); ball(g, 14, -10.5, 1.9, INK, 0);
    ell(g, 6, -15, 3, 4, '#d9a877', 1.5, -0.4);
  }
  function drawRabbit(g, ph, mv) {
    ball(g, -13, -9, 5, '#fff', 1.6);
    feet(g, ph, mv, -6, 8, '#e6ddd0');
    ell(g, 0, -11, 13, 10.5, '#f1ece4', 2);
    ell(g, 5, -36, 3.6, 11, '#f1ece4', 2, -0.25); ell(g, 5.4, -35, 1.6, 7, '#f4b6c2', 0, -0.25);
    ell(g, 12, -36, 3.6, 11, '#f1ece4', 2, 0.12); ell(g, 12, -35, 1.6, 7, '#f4b6c2', 0, 0.12);
    ball(g, 10, -21, 9, '#f1ece4', 2);
    ball(g, 13, -23, 1.9, INK, 0); ball(g, 18.6, -19.5, 1.7, '#e77f96', 0);
    line(g, [16, -17, 21, -17.5], 1, INK); line(g, [16, -16, 21, -14.5], 1, INK);
  }
  // ---------- the turtle: Zwierzątko has no turtle, so it is drawn here in Zwierzątko's style ----------
  // (pet units like NG.petArt: side view facing right, feet at (0,0); one thick ink silhouette under the fills,
  // legs = ink stroke under a colour stroke with a round paw, far legs darker, the pets' eye, blush and smile)
  var TURTLE_GEO = { x0: -34, x1: 41, top: -41 };
  var shades = {};
  function shade(hex, f) {
    var k = hex + f; if (shades[k]) return shades[k];
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)); }
    return (shades[k] = 'rgb(' + c(r) + ',' + c(gg) + ',' + c(b) + ')');
  }
  // hex a mixed k of the way to hex b (the crowned ground), cached
  function mixCol(a, b, k) {
    var key = a + b + k; if (shades[key]) return shades[key];
    var p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
    function c(sh) { var u = (p >> sh) & 255, v = (q >> sh) & 255; return Math.round(u + (v - u) * k); }
    return (shades[key] = 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')');
  }
  function petLeg(g, x0, y0, x1, y1, w, col) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    function limb() { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); }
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
    if (mode === 'sad') { g.beginPath(); g.moveTo(x - r * 1.15, y - r * 1.45); g.lineTo(x + r * 1.15, y - r * 2.3); outline(g, lw * 0.85); }
  }
  function petMouth(g, x, y, mouth) {
    g.beginPath();
    if (mouth === 'open') {
      g.ellipse(x, y + 0.4, 2.4, 2.1, 0, 0, TAU); g.fillStyle = '#b8352a'; g.fill(); outline(g, 1.3);
      g.beginPath(); g.ellipse(x, y + 1.4, 1.3, 0.8, 0, 0, TAU); g.fillStyle = '#ff8ca0'; g.fill();
    } else if (mouth === 'frown') { g.moveTo(x - 2.3, y + 1); g.quadraticCurveTo(x, y - 1, x + 2.3, y + 1); outline(g, 1.4); }
    else { g.moveTo(x - 2.4, y - 0.4); g.quadraticCurveTo(x, y + 1.6, x + 2.4, y - 0.4); outline(g, 1.4); }
  }
  // st.shell: hidden in the shell (the Skorupa trait): no legs, tail or head, the shell sits on the ground
  function drawTurtle(g, st) {
    var SKIN = '#a6d585', LOW = '#dcefc6', SHELL = '#4f9d5c', PLATE = '#74bf74', RIM = '#ecd68f';
    var t = st.t || 0, sw = Math.sin(st.legs || 0) * 3, lw = 7.5, far = shade(SKIN, 0.78), fo = 4, hid = !!st.shell;
    var blink = (t % 3.6) > 3.45;
    if (!hid) {
      // far legs and the little tail, behind
      petLeg(g, -15 + fo, -14, -15 + fo + sw, -4.5, lw, far); petLeg(g, 9 + fo, -14, 9 + fo - sw, -4.5, lw, far);
      // the shell stands on its legs, 4 units up
      g.save(); g.translate(0, -4);
      g.beginPath(); g.moveTo(-22, -14); g.quadraticCurveTo(-31, -13, -34, -8); g.quadraticCurveTo(-28, -7.5, -21, -9); g.closePath();
      g.fillStyle = SKIN; g.fill(); outline(g, 1.8);
      g.restore();
      // near legs
      petLeg(g, -15, -14, -15 - sw, -3.5, lw, SKIN); petLeg(g, 9, -14, 9 + sw, -3.5, lw, SKIN);
    }
    g.save(); g.translate(0, hid ? 6.5 : -4);
    // one silhouette: shell dome + rim + neck + head, stroked thick under the fills
    function dome() { g.moveTo(-26, -12); g.bezierCurveTo(-26, -40, 22, -40, 22, -12); g.closePath(); }
    function rim() { g.moveTo(-28, -13); g.lineTo(24, -13); g.quadraticCurveTo(26, -8, 22, -6.5); g.lineTo(-25, -6.5); g.quadraticCurveTo(-30, -8, -28, -13); g.closePath(); }
    function neck() { g.moveTo(14, -10); g.quadraticCurveTo(20, -8, 24, -14); g.lineTo(28, -21); g.lineTo(20, -24); g.quadraticCurveTo(15, -20, 12, -17); g.closePath(); }
    function head() { g.moveTo(39, -22); g.ellipse(29, -23, 10.5, 9.2, -0.1, 0, TAU); }
    g.beginPath(); dome(); rim(); if (!hid) { neck(); head(); }
    g.lineWidth = 4.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    if (!hid) {
      g.beginPath(); neck(); g.fillStyle = SKIN; g.fill();
      g.beginPath(); head(); g.fill();
      // the head's lighter chin, clipped to the head
      g.save(); g.beginPath(); head(); g.clip();
      g.beginPath(); g.ellipse(31, -15, 10, 5.2, -0.12, 0, TAU); g.fillStyle = LOW; g.fill(); g.restore();
    }
    // shell: plates, then the rim
    g.beginPath(); dome(); g.fillStyle = SHELL; g.fill();
    g.save(); g.beginPath(); dome(); g.clip();
    g.fillStyle = PLATE;
    g.beginPath(); g.moveTo(-9, -14); g.lineTo(-11, -24); g.lineTo(-2, -30); g.lineTo(7, -24); g.lineTo(5, -14); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-23, -14); g.lineTo(-14, -14); g.lineTo(-16, -24); g.lineTo(-22, -26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(19, -14); g.lineTo(10, -14); g.lineTo(11, -24); g.lineTo(17, -26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-14, -31); g.lineTo(-6, -33.5); g.lineTo(2, -33.5); g.lineTo(9, -31); g.lineTo(3, -29); g.lineTo(-7, -29); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-17, -25); g.quadraticCurveTo(-13, -34, -3, -35); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.lineCap = 'round'; g.stroke();
    g.restore();
    g.beginPath(); rim(); g.fillStyle = RIM; g.fill();
    g.beginPath(); for (var i = 0; i < 6; i++) { var rx = -19 + i * 8.4; g.moveTo(rx, -12.5); g.lineTo(rx - 0.6, -7); }
    g.strokeStyle = shade(RIM, 0.8); g.lineWidth = 1.4; g.stroke();
    g.beginPath(); g.moveTo(-28, -13); g.lineTo(24, -13); outline(g, 2);
    if (hid) { g.restore(); return; }
    // face: blush, eye, nostril, smile
    g.beginPath(); g.arc(28, -17.5, 2.8, 0, TAU); g.fillStyle = 'rgba(255,120,140,.45)'; g.fill();
    petEye(g, 31.5, -25, 2.9, st.eye, blink);
    g.beginPath(); g.arc(38.4, -24.5, 0.9, 0, TAU); g.fillStyle = INK; g.fill();
    petMouth(g, 35.6, -18.6, st.mouth);
    g.restore();
  }
  function drawSquirrel(g, ph, mv) {
    g.beginPath(); g.moveTo(-8, -3); g.bezierCurveTo(-30, -4, -28, -36, -10, -34); g.bezierCurveTo(-2, -33, -3, -24, -9, -25); g.bezierCurveTo(-15, -22, -8, -10, -4, -8); g.closePath();
    g.fillStyle = '#d9772b'; g.fill(); outline(g, 2);
    feet(g, ph, mv, -4, 8, '#c4611c');
    ell(g, 2, -11, 10, 11, '#e58a3a', 2); ell(g, 6, -9, 5, 7, '#fbe6c6', 0);
    g.beginPath(); g.moveTo(4, -29); g.lineTo(6, -37); g.lineTo(10, -30); g.closePath(); g.fillStyle = '#e58a3a'; g.fill(); outline(g, 1.8);
    ball(g, 9, -23, 8, '#e58a3a', 2);
    ball(g, 12, -25, 1.9, INK, 0); ball(g, 17, -21.5, 1.7, INK, 0);
  }

  function drawFennec(g, ph, mv) {
    g.beginPath(); g.moveTo(-8, -6); g.bezierCurveTo(-22, -2, -31, -13, -26, -25); g.bezierCurveTo(-20, -20, -14, -17, -8, -14); g.closePath();
    g.fillStyle = '#f0d5a0'; g.fill(); outline(g, 2);
    g.beginPath(); g.moveTo(-26, -25); g.bezierCurveTo(-29, -21, -28, -17, -25, -15); g.bezierCurveTo(-23, -18, -22, -20, -21, -21.5); g.closePath(); g.fillStyle = '#6b4a2e'; g.fill(); outline(g, 1.6);
    feet(g, ph, mv, -6, 8, '#e3c58a');
    ell(g, 0, -10, 12, 9.5, '#f3dcae', 2); ell(g, 3, -7, 6, 5, '#fff6e2', 0);
    g.beginPath(); g.moveTo(3, -24); g.lineTo(-4, -47); g.lineTo(12, -29); g.closePath(); g.fillStyle = '#f3dcae'; g.fill(); outline(g, 2);
    g.beginPath(); g.moveTo(4, -28); g.lineTo(-1, -41); g.lineTo(9, -30); g.closePath(); g.fillStyle = '#f4b6a2'; g.fill();
    g.beginPath(); g.moveTo(10, -27); g.lineTo(17, -49); g.lineTo(21, -25); g.closePath(); g.fillStyle = '#f3dcae'; g.fill(); outline(g, 2);
    g.beginPath(); g.moveTo(13, -29); g.lineTo(17, -43); g.lineTo(19, -28); g.closePath(); g.fillStyle = '#f4b6a2'; g.fill();
    ball(g, 11, -20, 8.5, '#f3dcae', 2);
    g.beginPath(); g.moveTo(13, -20); g.quadraticCurveTo(20, -20, 24, -15.5); g.quadraticCurveTo(18, -12.5, 12, -14); g.closePath(); g.fillStyle = '#fff6e2'; g.fill(); outline(g, 1.6);
    ball(g, 24, -15.8, 1.9, INK, 0); ball(g, 14.5, -22.5, 2, INK, 0);
  }

  // ---------- bugs: centre at (0,0), facing right; t = own clock for wiggles ----------
  function drawAnt(g, t, e) {
    var w = Math.sin(t * 16) * 2.5;
    var c = (e && e.c) || ['#8a3f2c', '#a04c36'];
    line(g, [-6, 2, -6 - w, 9], 1.5); line(g, [0, 2, w, 9], 1.5); line(g, [6, 2, 6 - w, 9], 1.5);
    ball(g, -7, 0, 5.5, c[0], 1.6); ball(g, 0, 1, 4, c[1], 1.6); ball(g, 7, -1, 5, c[0], 1.6);
    line(g, [9, -5, 13, -11], 1.3); line(g, [7, -6, 8, -12], 1.3);
    eye(g, 9, -2, 2);
  }
  function wings(g, t, x, y, len, sp) {
    var f = Math.sin(t * (sp || 40)) * 0.5;
    g.globalAlpha *= 0.75;
    ell(g, x - 2, y - len * 0.6, len * 0.42, len, '#fff', 1.2, -0.5 + f); ell(g, x + 3, y - len * 0.6, len * 0.42, len, '#fff', 1.2, 0.3 - f);
    g.globalAlpha /= 0.75;
  }
  function drawFly(g, t, e) {
    wings(g, t, -1, -3, 7);
    ball(g, 0, 0, 6.5, e && e.c ? e.c[0] : '#55607a', 1.8);
    ball(g, 4.5, -2, 3, e && e.c ? '#ffd23a' : '#e2533f', 1.2); ball(g, 5.5, -2.5, 1, '#fff', 0);
  }
  function drawMosq(g, t, e) {
    wings(g, t, -1, -2, 6, 55);
    line(g, [-2, 2, -4, 8], 1); line(g, [1, 2, 1, 8], 1); line(g, [3, 2, 6, 7], 1);
    ell(g, -1, 0, 7, 3, e && e.c ? e.c[0] : '#6d7896', 1.4, -0.15);
    ball(g, 5, -1, 2.6, '#4a556f', 1.2); line(g, [7, 0, 13, 3], 1.4);
  }
  function drawBeetle(g, t, e) {
    var w = Math.sin(t * 10) * 2;
    line(g, [-7, 6, -8 - w, 12], 1.8); line(g, [0, 7, w, 13], 1.8); line(g, [7, 6, 8 - w, 12], 1.8);
    ball(g, 11, 2, 5, '#263b4f', 1.8);
    line(g, [13, -2, 18, -6], 1.5); line(g, [14, 0, 19, -1], 1.5);
    var dk = 'rgba(29,47,111,.4)';
    ell(g, -1, 0, 12, 10, e && e.c ? e.c[0] : '#3d8a6a', 2);
    line(g, [-13, 0, 10, 0], 1.4, dk);
    ball(g, -5, -4, 1.6, dk, 0); ball(g, 3, 4, 1.6, dk, 0);
    eye(g, 12.5, 1, 1.8);
  }
  function drawBee(g, t, e) {
    wings(g, t, -1, -4, 8);
    g.beginPath(); g.moveTo(-9, -1); g.lineTo(-14, 1); g.lineTo(-9, 3); g.closePath(); g.fillStyle = INK; g.fill();
    ell(g, 0, 0, 10, 8, e && e.c ? e.c[1] : '#f2c21d', 2);
    g.save(); g.beginPath(); g.ellipse(0, 0, 10, 8, 0, 0, TAU); g.clip();
    g.fillStyle = '#3a2c1a'; g.fillRect(-6, -9, 3.4, 18); g.fillRect(0, -9, 3.4, 18); g.restore();
    eye(g, 6.5, -1.5, 2.2); line(g, [4, -5.5, 9, -4], 1.5);
  }
  function drawSnail(g, t, e) {
    var s = Math.sin(t * 3) * 1.2;
    g.beginPath(); g.moveTo(-15, 9); g.quadraticCurveTo(-12, 3, 0, 4); g.lineTo(10 + s, 2); g.quadraticCurveTo(18 + s, 3, 17 + s, 9); g.closePath();
    g.fillStyle = '#ead0a4'; g.fill(); outline(g, 1.8);
    line(g, [13 + s, 3, 15 + s, -5], 1.6); line(g, [16 + s, 4, 20 + s, -3], 1.6);
    ball(g, 15 + s, -6, 1.8, INK, 0); ball(g, 20 + s, -4, 1.8, INK, 0);
    ball(g, -2, -3, 10.5, e && e.c ? e.c[0] : '#c9824a', 2);
    g.beginPath(); g.arc(-2, -3, 6, 0.6, TAU * 0.85); g.arc(-1, -3, 2.8, TAU * 0.85, 0.3, true); g.lineWidth = 1.6; g.strokeStyle = 'rgba(29,47,111,.45)'; g.stroke();
  }
  function drawSpider(g, t, e) {
    var w = Math.sin(t * 9) * 2;
    for (var i = 0; i < 4; i++) {
      var a = -1.5 + i, k = i % 2 ? w : -w;
      line(g, [a * 3, 0, a * 7 + 4, -9 + k, a * 9 + 8, 6 + k], 1.5);
      line(g, [a * 3, 0, a * 7 - 4, -9 - k, a * 9 - 8, 6 - k], 1.5);
    }
    ball(g, 0, 0, 9, e && e.c ? e.c[0] : '#5a4a8a', 2);
    eye(g, 2, -2, 2.2); eye(g, 6.5, -1, 1.8);
  }
  // Ogródek: a little green aphid
  function drawAphid(g, t, e) {
    var w = Math.sin(t * 18) * 2, c = e && e.c ? e.c : ['#8fcf5a', '#b0e07a'];
    line(g, [-4, 3, -6 - w, 8], 1.3); line(g, [0, 4, w, 9], 1.3); line(g, [4, 3, 6 - w, 8], 1.3);
    ell(g, -1, 0, 7.5, 5.8, c[0], 1.6);
    ell(g, -3, -2.5, 2.6, 1.4, 'rgba(255,255,255,.55)', 0, -0.3);
    ball(g, 6.5, -0.5, 3.4, c[1], 1.4);
    line(g, [7.5, -3.5, 11, -9], 1.1); line(g, [5.5, -3.5, 6.5, -9.5], 1.1);
    eye(g, 8, -1, 1.5);
  }
  // a small caterpillar: four round segments with a wave, the head on the right
  function drawCaterp(g, t, e) {
    var c = e && e.c ? e.c : ['#8cc63f', '#a8d860'], i, x, y;
    for (i = 0; i < 4; i++) {
      x = -16 + i * 7; y = Math.sin(t * 6 - i * 0.9) * 2;
      ell(g, x, 5, 2, 1.5, INK, 0);
      ball(g, x, y, 5.6, i % 2 ? c[1] : c[0], 1.5);
      ball(g, x - 1, y - 2.6, 1.3, '#f2c21d', 0);
    }
    y = Math.sin(t * 6 + 0.9) * 1.6;
    line(g, [12, -6 + y, 10, -12 + y], 1.3); line(g, [15, -5 + y, 17, -11 + y], 1.3);
    ball(g, 12.5, -1 + y, 6.6, c[0], 1.6);
    eye(g, 14.5, -2.5 + y, 1.9); ball(g, 15.5, 2 + y, 1.4, '#f08aa0', 0);
  }
  // a cockchafer (flies): brown wing cases, a black head with fan antennae, white triangles on its side
  function drawChafer(g, t, e) {
    wings(g, t, -3, -4, 8, 32);
    ell(g, -2, 0, 10.5, 7.5, e && e.c ? e.c[0] : '#b5703a', 1.8);
    line(g, [-12.5, 0, 6, 0], 1.2, 'rgba(29,47,111,.4)');
    for (var i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-9 + i * 5, 7.2); g.lineTo(-7 + i * 5, 4.4); g.lineTo(-5 + i * 5, 7.2); g.closePath(); g.fillStyle = '#fff'; g.fill(); }
    ball(g, 9, -1, 5, '#3a2c1a', 1.6);
    line(g, [12, -4, 14, -8], 1.2);
    for (var k = 0; k < 3; k++) line(g, [14, -8, 13 + k * 2.4, -12.5], 1.6, '#8a5a33');
    eye(g, 11, -1.5, 1.6);
  }
  // Pustynia: an antlion larva: a fat body and two big sickle jaws (snapping while it sits in its funnel)
  function drawAntlion(g, t, e) {
    var w = Math.sin(t * 12) * 2, jaw = e && (e.st === 'pit' || e.st === 'dig') ? 0.15 + Math.abs(Math.sin(t * 6)) * 0.35 : 0.15;
    var c = e && e.c ? e.c : ['#a5845e', '#86684a'];
    line(g, [-7, 4, -10 - w, 10], 1.5); line(g, [-1, 5, -1 + w, 11], 1.5); line(g, [4, 4, 7 - w, 10], 1.5);
    ell(g, -4, 0, 11.5, 8.5, c[0], 1.8);
    line(g, [-12, -3, -15, -6], 1.2); line(g, [-8, -7, -10, -10], 1.2); line(g, [-3, -8, -3, -11], 1.2);
    ball(g, -7, 2, 1.5, c[1], 0); ball(g, -1, -3, 1.5, c[1], 0); ball(g, -9, -3, 1.2, c[1], 0);
    ball(g, 8, -1, 5.5, c[1], 1.6);
    [-1, 1].forEach(function (s) {
      g.save(); g.translate(12, -1 + s * 1.5); g.rotate(s * jaw);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(7, s * -0.5, 9.5, s * 4); g.lineTo(7.4, s * 3.6); g.quadraticCurveTo(5, s * 1.4, 0, s * 1.8); g.closePath();
      g.fillStyle = '#5a3f28'; g.fill(); outline(g, 1.2); g.restore();
    });
    eye(g, 9.5, -3.2, 1.6);
  }
  // a scarab beetle: shiny blue-green with a little rake on its head
  function drawScarab(g, t, e) {
    var w = Math.sin(t * (e && e.st === 'dash' ? 30 : 10)) * 2, c = e && e.c ? e.c[0] : '#2f8a8f';
    line(g, [-7, 6, -9 - w, 12], 1.8); line(g, [0, 7, w, 13], 1.8); line(g, [7, 6, 9 - w, 12], 1.8);
    ell(g, -2, 0, 12, 10, c, 2);
    line(g, [-14, 0, 9, 0], 1.4, 'rgba(29,47,111,.4)');
    ell(g, -6, -4.5, 5, 2.2, 'rgba(255,255,255,.45)', 0, -0.35); ell(g, -6, 4, 4, 1.6, 'rgba(255,240,170,.4)', 0, 0.3);
    ball(g, 10, 1, 6, shade(c, 0.72), 1.8);
    line(g, [15, -2, 19, -5], 1.5); line(g, [16, 1, 20, 0], 1.5); line(g, [15, 4, 19, 5], 1.5);
    eye(g, 12, -1, 1.8);
  }
  // a locust (flies in swarms): a long yellow-green body and a big jumping leg
  function drawLocust(g, t, e) {
    var c = e && e.c ? e.c : ['#b8c24a', '#d3d968'];
    wings(g, t, -3, -4, 8, 46);
    line(g, [-1, 2, -9, -5, -15, 5], 3.6); line(g, [-1, 2, -9, -5, -15, 5], 1.8, '#8a9a2c');
    ell(g, -2, 0, 11, 4.6, c[0], 1.6, -0.05);
    line(g, [-10, -1, -4, -1], 1, 'rgba(29,47,111,.35)');
    ball(g, 9, -1.5, 4.2, c[1], 1.5);
    line(g, [10.5, -5, 16, -10], 1.1); line(g, [9, -5, 12, -11], 1.1);
    eye(g, 10.5, -2.5, 1.5);
  }
  // Nocny las: a moth: big soft wings with eye spots, a fluffy body and feathery antennae
  function drawMoth(g, t, e) {
    var c = e && e.c ? e.c : ['#b59c76', '#e2d0aa'], f = Math.sin(t * 13) * 0.42;
    function wing(x, rot) {
      g.save(); g.translate(x, -2); g.rotate(rot);
      ell(g, 0, -8, 6.8, 10.5, c[1], 1.5); ball(g, 0, -10, 2.8, c[0], 0); ball(g, 0, -10, 1.2, '#fff3c4', 0);
      g.restore();
    }
    wing(-3, -0.55 + f); wing(2, 0.35 - f);
    ell(g, -2, 1.5, 9, 5, c[0], 1.6);
    line(g, [-8, 0, -6, 3], 1, 'rgba(29,47,111,.35)'); line(g, [-4, -1, -2, 3.5], 1, 'rgba(29,47,111,.35)');
    ball(g, 7.5, 0, 4.2, shade(c[0], 1.15), 1.4);
    line(g, [9, -3.5, 13, -10], 1.2); line(g, [7, -3.8, 8, -10.5], 1.2);
    line(g, [10, -5, 12.5, -6], 1, INK); line(g, [11, -7, 13.5, -7.5], 1, INK); line(g, [7.4, -6, 9.4, -6.6], 1, INK); line(g, [7.7, -8.4, 9.7, -8.8], 1, INK);
    eye(g, 9, -0.5, 1.6);
  }
  // a cricket: dark, a long body, a big folded jumping leg and long feelers (it hops at the hero, ai 'dash')
  function drawCricket(g, t, e) {
    var c = e && e.c ? e.c : ['#5b4632', '#7a6045'], w = Math.sin(t * 12) * 1.5;
    line(g, [-4, 3, -8 - w, 9], 1.4); line(g, [2, 4, 3 + w, 10], 1.4);
    ell(g, -3, 0, 11, 6, c[0], 1.7, -0.08);
    ell(g, -5, -3, 8, 2.6, shade(c[0], 1.35), 0, -0.1);
    line(g, [0, 1, -9, -8, -15, 6], 4.2); line(g, [0, 1, -9, -8, -15, 6], 2.2, c[1]);
    ball(g, 9, -1, 4.6, c[1], 1.5);
    line(g, [11, -4, 20, -14, 26, -11], 1.1); line(g, [10, -4.5, 15, -15, 21, -17], 1.1);
    eye(g, 10.5, -2, 1.6);
  }
  // a glowing beetle: a dark beetle whose back end shines (it is seen in the dark and lights a little round it)
  function drawGlowbug(g, t, e) {
    var c = e && e.c ? e.c : ['#3f466a', '#5a628c'], w = Math.sin(t * 10) * 2, p = 0.65 + 0.35 * Math.sin(t * 3);
    g.globalAlpha *= 0.4 * p; ball(g, -9, 1, 15, '#eaff8a', 0); g.globalAlpha /= 0.4 * p;
    line(g, [-5, 5, -7 - w, 11], 1.6); line(g, [1, 6, 1 + w, 12], 1.6); line(g, [6, 5, 8 - w, 11], 1.6);
    ell(g, -9, 1.5, 7, 6, '#d9ff6a', 1.6);
    ball(g, -10, 0, 2.6, '#fbffd6', 0);
    ell(g, 1, 0, 9, 8, c[0], 1.8);
    line(g, [-7, 0, 9, 0], 1.2, 'rgba(255,255,255,.25)');
    ell(g, -1, -4, 4, 1.6, 'rgba(255,255,255,.35)', 0, -0.3);
    ball(g, 10.5, 0.5, 4.6, c[1], 1.5);
    line(g, [12, -3, 16, -8], 1.2); line(g, [13, -1.5, 18, -3], 1.2);
    eye(g, 12, -0.5, 1.6);
  }
  // Zima: a snow flea (a springtail): tiny, dark blue, hopping on the snow
  function drawFlea(g, t, e) {
    var c = e && e.c ? e.c : ['#3c4a7a', '#5a6aa0'], hop = Math.abs(Math.sin(t * 7)) * 5;
    g.translate(0, -hop);
    line(g, [-3, 3, -6, 7 + hop * 0.4], 1.3); line(g, [2, 3, 3, 7 + hop * 0.4], 1.3);
    ell(g, -1, 0, 6.5, 4.6, c[0], 1.5);
    ell(g, -2.5, -2, 2.4, 1.1, 'rgba(255,255,255,.5)', 0, -0.3);
    ball(g, 5.5, -0.5, 3.2, c[1], 1.3);
    line(g, [6.5, -3, 9, -8], 1.1); line(g, [5, -3, 5.5, -8.5], 1.1);
    eye(g, 6.8, -1, 1.3);
  }
  // an ice beetle: pale blue and shiny with frosty spots; it skates (ai 'skate': slides past the hero)
  function drawIceBeetle(g, t, e) {
    var c = e && e.c ? e.c : ['#8fc8ee', '#bfe3fa'], w = Math.sin(t * 6) * 1.5;
    line(g, [-7, 6, -10 - w, 11], 1.7); line(g, [0, 7, w, 12], 1.7); line(g, [7, 6, 10 - w, 11], 1.7);
    ell(g, -1, 0, 12, 9.5, c[0], 2);
    line(g, [-13, 0, 10, 0], 1.3, 'rgba(29,47,111,.35)');
    star(g, -6, -4, 2.6, '#fff', 0); star(g, 3, 4, 2.2, '#fff', 0); star(g, 4, -5, 1.8, '#fff', 0);
    ell(g, -5, -5.5, 4.5, 1.8, 'rgba(255,255,255,.6)', 0, -0.3);
    ball(g, 11, 1, 5.4, shade(c[0], 0.75), 1.7);
    line(g, [14, -2.5, 18, -6], 1.4); line(g, [15, 0, 19.5, -0.5], 1.4);
    eye(g, 12.5, -0.5, 1.7);
  }
  // a winter gnat (zimówka): a thin grey fly with long dangling legs
  function drawGnat(g, t, e) {
    var c = e && e.c ? e.c : ['#8a93a8', '#b4bccc'];
    wings(g, t, -1, -3, 7, 48);
    line(g, [-3, 2, -7, 10], 1); line(g, [0, 2, -1, 11], 1); line(g, [3, 2, 5, 10], 1);
    ell(g, -2, 0, 8, 3.2, c[0], 1.4, -0.1);
    line(g, [-6, -1, -6, 2], 1, 'rgba(29,47,111,.35)'); line(g, [-3, -1.5, -3, 2.5], 1, 'rgba(29,47,111,.35)');
    ball(g, 6, -1, 2.8, c[1], 1.2);
    line(g, [7, -3, 10, -7], 1); line(g, [6, -3.5, 7, -7.5], 1);
    ball(g, 7, -1.5, 1, INK, 0);
  }
  function crown(g, y) {
    g.beginPath(); g.moveTo(-7, y); g.lineTo(-8, y - 8); g.lineTo(-3.5, y - 4); g.lineTo(0, y - 10); g.lineTo(3.5, y - 4); g.lineTo(8, y - 8); g.lineTo(7, y); g.closePath();
    g.fillStyle = '#ffd23a'; g.fill(); outline(g, 1.4);
  }
  // bosses
  function drawMole(g, t, e) {
    var w = Math.sin(t * 8) * 2;
    ell(g, -10, 22, 9, 5, '#f0a9a0', 2); ell(g, 14, 22 + w * 0.5, 9, 5, '#f0a9a0', 2);
    ell(g, 0, 0, 30, 26, '#6b5546', 2.4); ell(g, 4, 8, 17, 13, '#8a7260', 0);
    ell(g, 22, 16, 8, 4.5, '#f0a9a0', 2, 0.5);
    line(g, [26, 20, 31, 22], 1.6); line(g, [24, 21, 28, 25], 1.6);
    ball(g, 29, -2, 6, '#f08aa0', 2);
    line(g, [24, 2, 36, 8], 1.2); line(g, [24, 0, 37, 2], 1.2);
    ball(g, 14, -10, 5.5, '#fff', 1.6); ball(g, 23, -11, 4.5, '#fff', 1.6);
    ball(g, 15, -10, 2, INK, 0); ball(g, 24, -11, 1.8, INK, 0);
    line(g, [18.5, -10.5, 19.5, -10.6], 1.6);
    if (e && e.st === 'rest') star(g, 6, -34 + w, 5, '#ffd23a');
  }
  function drawMound(g, t) {
    var w = Math.sin(t * 20) * 1.5;
    g.beginPath(); g.moveTo(-26, 10); g.quadraticCurveTo(-20, -14 + w, 0, -15 - w); g.quadraticCurveTo(20, -14 + w, 26, 10); g.closePath();
    g.fillStyle = '#8a5a33'; g.fill(); outline(g, 2.2);
    ball(g, -9, -2, 3, '#6f4526', 0); ball(g, 8, 1, 4, '#6f4526', 0); ball(g, 0, -9, 2.5, '#a8744a', 0);
  }
  function drawBoar(g, t, e) {
    var w = Math.sin(t * (e && e.st === 'charge' ? 30 : 9)) * 3;
    ell(g, -18 + w, 22, 5, 6, '#5d432f', 2); ell(g, -6 - w, 22, 5, 6, '#5d432f', 2); ell(g, 10 + w, 22, 5, 6, '#5d432f', 2); ell(g, 20 - w, 22, 5, 6, '#5d432f', 2);
    line(g, [-33, -4, -40, -10, -37, -15], 2.2, '#5d432f');
    ell(g, 0, 0, 34, 23, '#8a6648', 2.4);
    for (var i = 0; i < 6; i++) line(g, [-22 + i * 7, -19 - (i % 2) * 2, -25 + i * 7, -28], 2.4, '#5d432f');
    ell(g, 26, 6, 16, 14, '#9a7656', 2.2);
    g.beginPath(); g.moveTo(16, -5); g.lineTo(14, -16); g.lineTo(24, -8); g.closePath(); g.fillStyle = '#5d432f'; g.fill(); outline(g, 1.8);
    ell(g, 40, 9, 7, 6, '#e0a394', 2); ball(g, 39, 8, 1.2, INK, 0); ball(g, 43, 8, 1.2, INK, 0);
    g.beginPath(); g.moveTo(31, 14); g.quadraticCurveTo(34, 20, 37, 10); g.quadraticCurveTo(34, 14, 33, 12); g.closePath(); g.fillStyle = '#fff'; g.fill(); outline(g, 1.4);
    if (e && e.st === 'rest') { star(g, 20, -22 + w, 5, '#ffd23a'); star(g, 34, -18 - w, 4, '#ffd23a'); line(g, [25, 0, 30, 3], 1.8); line(g, [25, 3, 30, 0], 1.8); }
    else { ball(g, 28, 1, 3, '#fff', 1.4); ball(g, 29, 1.4, 1.4, INK, 0); line(g, [23, -4, 32, -1], 2); }
  }
  function drawToad(g, t, e) {
    var b = Math.sin(t * 3) * 1.5;
    ell(g, -27, 17, 11, 7, '#5a8a3c', 2, -0.3); ell(g, 27, 17, 11, 7, '#5a8a3c', 2, 0.3);
    ell(g, 0, 2, 34, 23 + b, '#6fa04a', 2.4); ell(g, 0, 10, 22, 12, '#cfe3a0', 0);
    ball(g, -14, -19, 9, '#6fa04a', 2.2); ball(g, 14, -19, 9, '#6fa04a', 2.2);
    ball(g, -13, -20, 5, '#fff', 1.4); ball(g, 15, -20, 5, '#fff', 1.4); ball(g, -12, -19.5, 2.2, INK, 0); ball(g, 16, -19.5, 2.2, INK, 0);
    g.beginPath(); g.moveTo(-20, -1); g.quadraticCurveTo(0, 9, 20, -1); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
    ball(g, -24, -4, 2.4, '#5a8a3c', 0); ball(g, 25, 2, 2, '#5a8a3c', 0); ball(g, -6, -9, 1.8, '#5a8a3c', 0);
  }
  // Wielka Gąsienica: the head (the boss itself); the body segments follow its path (drawCatSeg)
  var CAT_C = ['#9bd04a', '#86bf38', '#c9e889', '#f2c21d', '#4f7d2a'];
  function drawCatHead(g, t, e) {
    var st = e && e.st, spit = st === 'spitaim', open = spit || st === 'lunge' || st === 'rear', w = Math.sin(t * 8) * 1.5;
    ell(g, -8, 21, 5.5, 3.6, CAT_C[4], 1.6); ell(g, 9, 21 + w * 0.4, 5.5, 3.6, CAT_C[4], 1.6);
    line(g, [-4, -20, -11, -36], 2.4); line(g, [7, -21, 12, -37], 2.4);
    ball(g, -11, -37, 4.2, CAT_C[3], 1.7); ball(g, 12, -38, 4.2, CAT_C[3], 1.7);
    ball(g, 0, 0, 24, CAT_C[0], 2.6);
    g.save(); g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.clip();
    ell(g, 6, 12, 18, 11, CAT_C[2], 0); ell(g, -12, -12, 8, 5, 'rgba(255,255,255,.3)', 0, -0.5); g.restore();
    ball(g, 5, -7, 7.4, '#fff', 1.8); ball(g, 17, -5, 6.2, '#fff', 1.8);
    ball(g, 7, -6.5, 3.4, INK, 0); ball(g, 18.6, -4.4, 3, INK, 0); ball(g, 8, -8, 1.1, '#fff', 0); ball(g, 19.4, -5.8, 1, '#fff', 0);
    if (st === 'rest') { line(g, [1, -16, 9, -14], 2); line(g, [13, -13, 21, -12], 2); }   // a satisfied frown after the lunge
    ball(g, 2, 7, 4, 'rgba(255,120,140,.5)', 0);
    if (open) { ell(g, 15, 9, spit ? 6 : 5, spit ? 5 : 4, '#b8352a', 1.6); ell(g, 15, 10.5, 3, 1.6, '#ff8ca0', 0); }
    else { g.beginPath(); g.moveTo(10, 8); g.quadraticCurveTo(15, 12, 20, 7); outline(g, 1.8); }
    if (spit) { ball(g, 4, 10, 6, CAT_C[0], 1.6); ball(g, 24, 6, 5, CAT_C[0], 1.6); }   // puffed cheeks
  }
  // one body segment; e.rr its radius, e.i its place (from the head); e.head.bristle: the hairs stand up (korony)
  function drawCatSeg(g, t, e) {
    var r = e.rr || 20, i = e.i || 0, b = Math.sin(t * 6 - i * 0.8) * 1.5, br = e.head && e.head.bristle > 0;
    ell(g, -r * 0.4, r * 0.86, 4.6, 3, CAT_C[4], 1.5); ell(g, r * 0.4, r * 0.86 - b * 0.3, 4.6, 3, CAT_C[4], 1.5);
    if (br) for (var k = 0; k < 7; k++) { var a = -Math.PI * 0.95 + k * Math.PI * 0.32; line(g, [Math.cos(a) * r * 0.8, b + Math.sin(a) * r * 0.8, Math.cos(a) * (r + 9), b + Math.sin(a) * (r + 9)], 2, '#e8f5c0'); }
    ball(g, 0, b, r, i % 2 ? CAT_C[1] : CAT_C[0], 2.3);
    g.save(); g.beginPath(); g.arc(0, b, r, 0, TAU); g.clip(); ell(g, 0, b + r * 0.55, r * 0.85, r * 0.45, CAT_C[2], 0); g.restore();
    ball(g, -r * 0.32, b - r * 0.42, r * 0.2, CAT_C[3], 1.2); ball(g, r * 0.36, b - r * 0.3, r * 0.15, CAT_C[3], 1.2);
    if (e.last) { g.beginPath(); g.moveTo(-r * 0.3, b - r * 0.9); g.lineTo(0, b - r * 1.5); g.lineTo(r * 0.3, b - r * 0.9); g.closePath(); g.fillStyle = CAT_C[3]; g.fill(); outline(g, 1.4); }
  }
  // Skorpion: facing right; the tail curls up over its back (raised high while it aims, the sting glows red)
  function drawScorpion(g, t, e) {
    var st = e && e.st, w = Math.sin(t * (st === 'walk' ? 11 : 4)) * 2.5, aim = st === 'aim', rest = st === 'rest', up = aim ? 1 : rest ? -0.35 : 0;
    var BODY = '#e09a48', DARK = '#b8702e', LIGHT = '#f6c983', i, o, lx;
    function limb(pts, wd, col) { line(g, pts, wd + 3.4, INK); line(g, pts, wd, col); }
    for (i = 0; i < 4; i++) { lx = -21 + i * 9; o = i % 2 ? w : -w; limb([lx + 4, 2, lx - 2 - o, 11, lx + 1 - o, 18], 2.4, DARK); }   // far legs
    // the tail: segments from the back up and forward, bigger near the body, then the sting
    var P = [[-31, -3], [-43, -13 - 4 * up], [-48, -29 - 9 * up], [-41, -44 - 13 * up], [-27, -52 - 15 * up], [-13, -50 - 14 * up]];
    for (i = 0; i < P.length - 1; i++) {
      var q = P[i + 1], rr = 9.6 - i * 0.9;
      ell(g, q[0], q[1], rr, rr * 0.86, i % 2 ? DARK : BODY, 2);
      ell(g, q[0] - rr * 0.25, q[1] - rr * 0.35, rr * 0.4, rr * 0.22, 'rgba(255,255,255,.35)', 0, -0.4);
    }
    var sx = P[5][0] + 6, sy = P[5][1] + 6;
    if (aim) { g.globalAlpha = 0.35 + 0.3 * Math.abs(Math.sin(t * 14)); ball(g, sx, sy, 12, RED, 0); g.globalAlpha = 1; }
    g.beginPath(); g.moveTo(sx - 6, sy - 5); g.quadraticCurveTo(sx + 10, sy - 6, sx + 9, sy + 11); g.quadraticCurveTo(sx + 4, sy + 3, sx - 5, sy + 4); g.closePath();
    g.fillStyle = aim ? RED : '#6b3a1e'; g.fill(); outline(g, 1.8);
    // the body: plates and a light belly edge
    ell(g, -8, 3, 28, 15, BODY, 2.4);
    g.save(); g.beginPath(); g.ellipse(-8, 3, 28, 15, 0, 0, TAU); g.clip(); ell(g, -8, 15, 26, 7, LIGHT, 0); g.restore();
    for (i = 0; i < 4; i++) line(g, [-27 + i * 9, -9, -29 + i * 9, 13], 1.4, 'rgba(29,47,111,.3)');
    ell(g, -12, -5, 12, 3.6, 'rgba(255,255,255,.32)', 0, -0.1);
    for (i = 0; i < 4; i++) { lx = -18 + i * 9; o = i % 2 ? w : -w; limb([lx, 8, lx - 5 + o, 16, lx - 2 + o, 24], 2.8, BODY); }   // near legs
    // the arms and the big claws (the fingers open and close)
    var snap = st === 'up' ? 0.55 : 0.12 + Math.abs(Math.sin(t * 3)) * 0.3;
    [[-7, -0.25, DARK], [9, 0.15, BODY]].forEach(function (c) {
      limb([12, 2 + c[0] * 0.3, 24, c[0] - 3, 33, c[0]], 4.4, c[2]);
      g.save(); g.translate(38, c[0]); g.rotate(c[1]);
      [-1, 1].forEach(function (k) {
        g.save(); g.rotate(k * snap);
        g.beginPath(); g.moveTo(2, k * 1); g.quadraticCurveTo(10, k * -8, 19, k * -1.5); g.quadraticCurveTo(10, k * -2.5, 4, k * 4); g.closePath();
        g.fillStyle = c[2]; g.fill(); outline(g, 1.6); g.restore();
      });
      ell(g, 0, 0, 9.5, 7.2, c[2], 2); ell(g, -2, -2.5, 4, 2, 'rgba(255,255,255,.35)', 0, -0.3);
      g.restore();
    });
    // the head with two cute eyes and rosy cheeks
    ell(g, 17, 2, 10.5, 9.5, BODY, 2.2);
    ball(g, 16, -4.5, 3.6, '#fff', 1.4); ball(g, 23, -3.5, 3.1, '#fff', 1.4); ball(g, 17, -4.3, 1.7, INK, 0); ball(g, 23.7, -3.3, 1.5, INK, 0);
    ball(g, 19, 5, 2.2, 'rgba(255,120,140,.5)', 0);
    if (rest) { star(g, 4, -30 + w, 5, '#ffd23a'); star(g, 16, -24 - w, 4, '#ffd23a'); }
  }
  // the scorpion under the sand: a moving heap of sand with the tip of its tail sticking out
  function drawSandBump(g, t) {
    var w = Math.sin(t * 20) * 1.5;
    g.beginPath(); g.moveTo(-28, 10); g.quadraticCurveTo(-21, -13 + w, 0, -14 - w); g.quadraticCurveTo(21, -13 + w, 28, 10); g.closePath();
    g.fillStyle = '#e8c27e'; g.fill(); outline(g, 2.2);
    ball(g, -10, -1, 2.6, '#c99e5c', 0); ball(g, 9, 2, 3.2, '#c99e5c', 0); ball(g, 2, -8, 2.2, '#f6dca6', 0);
    g.beginPath(); g.moveTo(-4, -12); g.quadraticCurveTo(2, -26, 10, -22); g.quadraticCurveTo(5, -20, 3, -12); g.closePath(); g.fillStyle = '#5e331a'; g.fill(); outline(g, 1.5);
  }

  // Sowa: front view (it looks the same both ways); st: perch (wings folded), fly / swoop (wings out), hootaim
  // (puffed up, beak open), rest (dizzy). In the dark its eyes glow (drawn again over the dark, owlEyes)
  var OWL_C = ['#8a6a4a', '#c9a57a', '#5e452e', '#ecd8b2'];
  function drawOwl(g, t, e) {
    var st = e && e.st, fly = st === 'swoop' || st === 'fly' || st === 'aim', puff = st === 'hootaim' ? 1.12 : 1, f = Math.sin(t * (fly ? 13 : 2.5)), i;
    if (fly) {
      [-1, 1].forEach(function (s) {
        g.save(); g.scale(s, 1); g.translate(18, -4); g.rotate(-0.25 + f * 0.35);
        g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(26, -22, 44, -6); g.quadraticCurveTo(36, -2, 40, 4); g.quadraticCurveTo(28, 2, 30, 9); g.quadraticCurveTo(14, 8, 0, 10); g.closePath();
        g.fillStyle = OWL_C[0]; g.fill(); outline(g, 2);
        line(g, [14, -3, 30, -6], 1.4, OWL_C[2]); line(g, [12, 3, 26, 2], 1.4, OWL_C[2]);
        g.restore();
      });
    }
    ell(g, -8, 30, 4, 3, '#f0a030', 1.4); ell(g, 8, 30, 4, 3, '#f0a030', 1.4);
    g.save(); g.scale(puff, puff);
    ell(g, 0, 4, 25, 28, OWL_C[0], 2.4);
    if (!fly) { ell(g, -20, 8, 8, 17, OWL_C[2], 2, 0.15); ell(g, 20, 8, 8, 17, OWL_C[2], 2, -0.15); }
    ell(g, 0, 13, 15, 16, OWL_C[1], 0);
    for (i = 0; i < 6; i++) { var vx = -8 + (i % 3) * 8, vy = 6 + Math.floor(i / 3) * 9; line(g, [vx - 2.5, vy, vx, vy + 2.5, vx + 2.5, vy], 1.3, OWL_C[2]); }
    // ear tufts and the face discs
    g.beginPath(); g.moveTo(-20, -18); g.lineTo(-24, -34); g.lineTo(-10, -24); g.closePath(); g.fillStyle = OWL_C[2]; g.fill(); outline(g, 1.8);
    g.beginPath(); g.moveTo(20, -18); g.lineTo(24, -34); g.lineTo(10, -24); g.closePath(); g.fillStyle = OWL_C[2]; g.fill(); outline(g, 1.8);
    ball(g, -10, -12, 12, OWL_C[3], 1.8); ball(g, 10, -12, 12, OWL_C[3], 1.8);
    if (st === 'rest') { line(g, [-15, -12, -5, -12], 2.4); line(g, [5, -12, 15, -12], 2.4); star(g, -14, -34 + f * 2, 5, '#ffd23a'); star(g, 12, -38 - f * 2, 4, '#ffd23a'); }
    else {
      var big = st === 'hootaim' || st === 'aim' ? 8.6 : 7.6;
      ball(g, -10, -12, big, '#ffd23a', 1.6); ball(g, 10, -12, big, '#ffd23a', 1.6);
      ball(g, -9, -12, 4, INK, 0); ball(g, 11, -12, 4, INK, 0); ball(g, -7.6, -13.6, 1.4, '#fff', 0); ball(g, 12.4, -13.6, 1.4, '#fff', 0);
      if (st === 'aim') { line(g, [-18, -24, -4, -20], 2.6); line(g, [18, -24, 4, -20], 2.6); }   // a frown: it is coming
    }
    if (st === 'hootaim') { g.beginPath(); g.moveTo(-4, -4); g.lineTo(0, -10); g.lineTo(4, -4); g.lineTo(0, 4); g.closePath(); g.fillStyle = '#f0a030'; g.fill(); outline(g, 1.5); ell(g, 0, -2, 2, 3, '#b8352a', 0); }
    else { g.beginPath(); g.moveTo(-4, -5); g.lineTo(4, -5); g.lineTo(0, 3); g.closePath(); g.fillStyle = '#f0a030'; g.fill(); outline(g, 1.5); }
    g.restore();
  }
  // Bałwan z robaczków: a snowman of e.parts (3, 2 or 1) snowballs with bug legs and feelers sticking out, a carrot
  // nose, a red scarf; st 'throw': the right twig arm is up with a snowball in it
  function drawSnowman(g, t, e) {
    var n = e && e.parts ? e.parts : 3, st = e && e.st, w = Math.sin(t * 7) * 1.5, i;
    var balls = n === 3 ? [[0, 6, 24], [0, -27, 17.5], [0, -52, 13.5]] : n === 2 ? [[0, 6, 24], [0, -27, 16]] : [[0, 8, 20]];
    var top = balls[balls.length - 1], mid = balls[balls.length > 1 ? 1 : 0];
    for (i = 0; i < balls.length; i++) {   // bug legs out of every ball
      var b = balls[i], lr = b[2];
      [-1, 1].forEach(function (s) { line(g, [s * lr * 0.8, b[1] + lr * 0.25, s * (lr + 6), b[1] + lr * 0.25 + 3 + (s > 0 ? w : -w), s * (lr + 8), b[1] + lr * 0.25 + 9], 1.8); });
    }
    if (st === 'throw') { line(g, [mid[2] * 0.8, mid[1] - 2, mid[2] + 14, mid[1] - 22, mid[2] + 17, mid[1] - 32], 2.6, '#7a4a26'); ball(g, mid[2] + 17, mid[1] - 38, 7.5, '#fff', 1.8); }
    else line(g, [mid[2] * 0.85, mid[1], mid[2] + 15, mid[1] - 8 + w, mid[2] + 21, mid[1] - 14 + w], 2.6, '#7a4a26');
    line(g, [-mid[2] * 0.85, mid[1], -mid[2] - 15, mid[1] - 8 - w, -mid[2] - 21, mid[1] - 4 - w], 2.6, '#7a4a26');
    for (i = 0; i < balls.length; i++) {
      var q = balls[i];
      ball(g, q[0], q[1], q[2], '#fbfdff', 2.3);
      g.save(); g.beginPath(); g.arc(q[0], q[1], q[2], 0, TAU); g.clip(); ell(g, q[0] + q[2] * 0.3, q[1] + q[2] * 0.5, q[2] * 0.9, q[2] * 0.5, '#dbe9f6', 0); g.restore();
      if (q !== top) {   // a little bug peeking out of the snow
        ball(g, q[0] - q[2] * 0.35, q[1] + q[2] * 0.1, 4, '#8a3f2c', 1.3); eye(g, q[0] - q[2] * 0.3, q[1] + q[2] * 0.05, 1.3);
        ball(g, q[0] + q[2] * 0.45, q[1] - q[2] * 0.35, 3.4, '#3d8a6a', 1.2); ball(g, q[0] + q[2] * 0.5, q[1] - q[2] * 0.38, 1, INK, 0);
      }
    }
    // the scarf between the head and the ball under it
    if (balls.length > 1) { var sy = top[1] + top[2] * 0.82; rrPath(g, -top[2] * 0.95, sy - 4, top[2] * 1.9, 8, 4); g.fillStyle = '#e2533f'; g.fill(); outline(g, 1.6); rrPath(g, top[2] * 0.3, sy, 7, 15, 3); g.fillStyle = '#c93f2e'; g.fill(); outline(g, 1.6); }
    // the face: feelers, coal eyes, a carrot nose, a smile of coal
    var hx = top[0], hy = top[1], r = top[2];
    line(g, [hx - r * 0.35, hy - r * 0.85, hx - r * 0.6, hy - r * 1.6], 1.6); line(g, [hx + r * 0.35, hy - r * 0.85, hx + r * 0.6, hy - r * 1.6], 1.6);
    ball(g, hx - r * 0.6, hy - r * 1.6, 2.4, '#3a2c1a', 1.1); ball(g, hx + r * 0.6, hy - r * 1.6, 2.4, '#3a2c1a', 1.1);
    if (st === 'rest') { line(g, [hx - r * 0.5, hy - r * 0.25, hx - r * 0.15, hy - r * 0.25], 2); line(g, [hx + r * 0.2, hy - r * 0.25, hx + r * 0.55, hy - r * 0.25], 2); }
    else { ball(g, hx - r * 0.32, hy - r * 0.25, 2.4, '#2a2a3a', 0); ball(g, hx + r * 0.38, hy - r * 0.25, 2.4, '#2a2a3a', 0); }
    g.beginPath(); g.moveTo(hx + 1, hy - r * 0.02 - 2.2); g.lineTo(hx + r * 0.95, hy + 1); g.lineTo(hx + 1, hy + 2.2); g.closePath(); g.fillStyle = '#f08a24'; g.fill(); outline(g, 1.3);
    for (i = 0; i < 5; i++) ball(g, hx - r * 0.42 + i * r * 0.21, hy + r * 0.45 + Math.sin(i / 4 * Math.PI) * r * 0.12, 1.2, '#2a2a3a', 0);
  }
  // ---------- weapons, pickups, icons ----------
  // col: a golden spike for the super-weapon
  function drawSpike(g, col) { g.beginPath(); g.moveTo(8, 0); g.lineTo(-6, -2.6); g.lineTo(-4, 0); g.lineTo(-6, 2.6); g.closePath(); g.fillStyle = col || '#8a5a33'; g.fill(); outline(g, 1.2); }
  function drawCarrot(g) {
    line(g, [-8, 0, -13, -4], 2, '#3fae5f'); line(g, [-8, 0, -14, 0], 2, '#3fae5f'); line(g, [-8, 0, -13, 4], 2, '#3fae5f');
    g.beginPath(); g.moveTo(11, 0); g.quadraticCurveTo(-2, -7, -8, -4.5); g.quadraticCurveTo(-10, 0, -8, 4.5); g.quadraticCurveTo(-2, 7, 11, 0); g.closePath();
    g.fillStyle = '#f08a24'; g.fill(); outline(g, 1.5);
  }
  function drawAcorn(g, gold) {
    ell(g, 0, 2, 5.5, 6.5, gold ? '#f5c542' : '#c98d4a', 1.5);
    g.beginPath(); g.arc(0, -1, 6.2, Math.PI, 0); g.closePath(); g.fillStyle = gold ? '#a8742a' : '#7a4a26'; g.fill(); outline(g, 1.5);
    line(g, [0, -7, 1, -10], 1.6);
  }
  function drawCone(g, col) {
    ell(g, 0, 0, 6, 8, col || '#8a5a33', 1.5);
    line(g, [-5, -3, 0, 0, 5, -3], 1.2, '#5d3a1e'); line(g, [-5, 1, 0, 4, 5, 1], 1.2, '#5d3a1e'); line(g, [-3, -7, 0, -4.5, 3, -7], 1.2, '#5d3a1e');
  }
  function drawFirefly(g, t) {
    g.globalAlpha *= 0.35; ball(g, -3, 1, 8 + Math.sin(t * 6) * 1.5, '#fff27a', 0); g.globalAlpha /= 0.35;
    wings(g, t, 1, -2, 5, 50);
    ball(g, -3, 1, 3.6, '#ffe44d', 1.2); ell(g, 2, 0, 4, 3, '#3a3a52', 1.2);
  }
  function drawDrop(g, col, r) {
    g.beginPath(); g.moveTo(0, -r * 1.5); g.quadraticCurveTo(r * 1.2, 0, 0, r); g.quadraticCurveTo(-r * 1.2, 0, 0, -r * 1.5); g.closePath();
    g.fillStyle = col; g.fill(); outline(g, 1.2);
    ball(g, -r * 0.3, r * 0.1, r * 0.25, 'rgba(255,255,255,.8)', 0);
  }
  function drawBerry(g) {
    g.beginPath(); g.moveTo(0, 9); g.quadraticCurveTo(-10, 0, -6, -5); g.quadraticCurveTo(0, -8, 6, -5); g.quadraticCurveTo(10, 0, 0, 9); g.closePath();
    g.fillStyle = '#e2533f'; g.fill(); outline(g, 1.6);
    ball(g, -2, -1, 0.9, '#ffe9a8', 0); ball(g, 2.5, 1, 0.9, '#ffe9a8', 0); ball(g, 0, 4, 0.9, '#ffe9a8', 0);
    g.beginPath(); g.moveTo(-5, -5); g.lineTo(0, -9); g.lineTo(5, -5); g.lineTo(0, -3.5); g.closePath(); g.fillStyle = '#3fae5f'; g.fill(); outline(g, 1.2);
  }
  function drawMagnet(g) {
    g.beginPath(); g.arc(0, -1, 7, Math.PI, 0); g.lineTo(7, 7); g.lineTo(3, 7); g.lineTo(3, -1); g.arc(0, -1, 3, 0, Math.PI, true); g.lineTo(-3, 7); g.lineTo(-7, 7); g.closePath();
    g.fillStyle = '#e2533f'; g.fill(); outline(g, 1.5);
    g.fillStyle = '#dfe6f2'; g.fillRect(-7, 4, 4, 3); g.fillRect(3, 4, 4, 3); g.lineWidth = 1.2; g.strokeStyle = INK; g.strokeRect(-7, 4, 4, 3); g.strokeRect(3, 4, 4, 3);
  }
  function drawGift(g) {
    g.fillStyle = '#7a4fc4'; g.fillRect(-9, -5, 18, 14); g.lineWidth = 1.8; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeRect(-9, -5, 18, 14);
    g.fillStyle = '#ffd23a'; g.fillRect(-2, -5, 4, 14); g.fillRect(-10.5, -8, 21, 4.5); g.strokeRect(-10.5, -8, 21, 4.5);
    ball(g, -4, -11, 3.5, '#ffd23a', 1.4); ball(g, 4, -11, 3.5, '#ffd23a', 1.4);
  }
  function drawWhirl(g, t, r, fill, edge) {
    for (var i = 0; i < 4; i++) {
      var rx = r * (0.3 + i * 0.23), y = -i * r * 0.42, ox = Math.sin(t * 9 + i * 1.3) * r * 0.14;
      g.globalAlpha *= 0.75; ell(g, ox, y, rx, rx * 0.36, fill || '#f0dba8', 0); g.globalAlpha /= 0.75;
      g.beginPath(); g.ellipse(ox, y, rx, rx * 0.36, 0, t * 9 + i, t * 9 + i + 4.2); g.lineWidth = edge ? Math.max(1.8, r * 0.05) : 1.8; g.strokeStyle = edge || '#b8935a'; g.lineCap = 'round'; g.stroke();
    }
  }
  // berry: the berries' colour (gold on the hedge of the super-weapon)
  function drawBush(g, berry) {
    line(g, [-9, -2, -14, -6], 1.6); line(g, [9, -2, 14, -6], 1.6); line(g, [-3, -9, -5, -15], 1.6); line(g, [5, -9, 8, -14], 1.6); line(g, [-11, 4, -15, 7], 1.6); line(g, [11, 4, 15, 7], 1.6);
    ball(g, -6, 1, 7, '#3f8f55', 1.6); ball(g, 6, 1, 7, '#3f8f55', 1.6); ball(g, 0, -5, 7.5, '#4fa565', 1.6);
    ball(g, -5, 2, 2.6, berry || '#4a2c6e', berry ? 1 : 0); ball(g, 4, -1, 2.6, berry || '#4a2c6e', berry ? 1 : 0); ball(g, 0, -7, 2.4, berry || '#6b3f96', berry ? 1 : 0);
  }
  function drawTail(g) {
    g.beginPath(); g.moveTo(-11, 7); g.bezierCurveTo(-6, -4, 2, -12, 11, -9); g.bezierCurveTo(13, -2, 6, 6, -11, 7); g.closePath(); g.fillStyle = '#f0d5a0'; g.fill(); outline(g, 1.6);
    g.beginPath(); g.moveTo(11, -9); g.bezierCurveTo(6, -10, 4, -7, 4, -4); g.bezierCurveTo(8, -3, 11, -5, 11.5, -6); g.closePath(); g.fillStyle = '#6b4a2e'; g.fill(); outline(g, 1.2);
  }
  // ---------- meadow events: standing on the ground at (0,0) ----------
  function drawBell(g, t) {
    var sw = Math.sin(t * 5) * 0.22;
    // little sound arcs on both sides
    g.lineCap = 'round'; g.lineWidth = 2; g.strokeStyle = INK;
    for (var i = 0; i < 2; i++) {
      var k = (t * 1.4 + i * 0.5) % 1, rr = 18 + k * 8;
      g.globalAlpha *= 1 - k;
      g.beginPath(); g.arc(0, -10, rr, -0.5, 0.5); g.stroke(); g.beginPath(); g.arc(0, -10, rr, Math.PI - 0.5, Math.PI + 0.5); g.stroke();
      g.globalAlpha /= 1 - k;
    }
    g.save(); g.translate(0, -22); g.rotate(sw); g.translate(0, 22);
    g.beginPath(); g.arc(0, -23, 3.4, 0, TAU); outline(g, 2.2);
    ball(g, Math.sin(t * 5 + 1) * 2.5, 2, 3.4, '#a8742a', 1.6);
    g.beginPath(); g.moveTo(-13, -1); g.quadraticCurveTo(-11, -7, -9, -12); g.bezierCurveTo(-9, -24, 9, -24, 9, -12); g.quadraticCurveTo(11, -7, 13, -1); g.closePath();
    g.fillStyle = '#f5c542'; g.fill(); outline(g, 2);
    ell(g, 0, -1, 14, 3.6, GOLD, 2);
    line(g, [-5, -17, -6.5, -6], 2.4, 'rgba(255,255,255,.7)');
    g.restore();
  }
  function drawClock(g, t) {
    line(g, [-7, -3, -10, 1], 2.2); line(g, [7, -3, 10, 1], 2.2);
    ball(g, -8, -23, 4.2, '#3f86d8', 1.6); ball(g, 8, -23, 4.2, '#3f86d8', 1.6);
    ball(g, 0, -13, 12, '#3f86d8', 2); ball(g, 0, -13, 9, '#fff', 1.4);
    for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2; line(g, [Math.cos(a) * 6.5, -13 + Math.sin(a) * 6.5, Math.cos(a) * 8, -13 + Math.sin(a) * 8], 1.3); }
    line(g, [0, -13, Math.cos(t * 3) * 6, -13 + Math.sin(t * 3) * 6], 1.6); line(g, [0, -13, 0, -18], 1.9);
    ball(g, 0, -13, 1.3, INK, 0);
    // a sleepy "z" floating up
    var k = (t * 0.6) % 1;
    g.globalAlpha *= 1 - k; g.font = '12px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3f86d8';
    g.fillText('z', 13 + k * 6, -30 - k * 12); g.globalAlpha /= 1 - k;
  }
  // a ladybug seen from above, facing right, centre at (0,0); fly: flapping wings
  function drawLadybug(g, t, fly) {
    if (fly) wings(g, t, -1, -3, 6, 45);
    line(g, [-4, 5, -6, 9], 1.3); line(g, [0, 6, 0, 10], 1.3); line(g, [4, 5, 6, 9], 1.3);
    line(g, [-4, -5, -6, -9], 1.3); line(g, [0, -6, 0, -10], 1.3); line(g, [4, -5, 6, -9], 1.3);
    ball(g, 7.5, 0, 4, '#2a2f45', 1.4); ball(g, 9, -1.6, 1, '#fff', 0); ball(g, 9, 1.6, 1, '#fff', 0);
    ell(g, -1, 0, 8.5, 7.2, '#e2533f', 1.8);
    line(g, [-9.5, 0, 7, 0], 1.3);
    ball(g, -5, -3.6, 1.7, INK, 0); ball(g, 1.5, -3.8, 1.7, INK, 0); ball(g, -5, 3.6, 1.7, INK, 0); ball(g, 1.5, 3.8, 1.7, INK, 0);
  }
  // the ladybug stuck in a spider web (mini: only the ladybug, for the arrow badge)
  function drawWebbed(g, t, mini) {
    if (mini) { g.scale(1.3, 1.3); drawLadybug(g, t, false); return; }
    g.save(); g.translate(0, -16);
    var R2 = 26, i, j, a;
    function web() {
      g.beginPath();
      for (i = 0; i < 8; i++) { a = i * TAU / 8 + 0.2; g.moveTo(0, 0); g.lineTo(Math.cos(a) * R2, Math.sin(a) * R2); }
      for (j = 1; j <= 3; j++) for (i = 0; i <= 8; i++) { a = i * TAU / 8 + 0.2; var r = R2 * j / 3.2; if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    }
    web(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(29,47,111,.35)'; g.lineJoin = 'round'; g.stroke();
    web(); g.lineWidth = 1.3; g.strokeStyle = '#fff'; g.stroke();
    g.rotate(-0.4 + Math.sin(t * 9) * 0.18); g.scale(1.25, 1.25); drawLadybug(g, t, false);
    g.restore();
  }
  // a seed (nasionko): a plump brown seed with a little green sprout, centre at (0,0), about 22 units tall
  function drawSeed(g) {
    g.beginPath(); g.moveTo(-1, -6); g.quadraticCurveTo(-4, -11, -9, -11); g.quadraticCurveTo(-8, -6, -1, -6); g.closePath();
    g.fillStyle = '#5fb04a'; g.fill(); outline(g, 1.3);
    g.beginPath(); g.moveTo(1, -6); g.quadraticCurveTo(4, -13, 10, -12); g.quadraticCurveTo(8, -6, 1, -6); g.closePath();
    g.fillStyle = '#74c35a'; g.fill(); outline(g, 1.3);
    g.beginPath(); g.moveTo(0, -7); g.bezierCurveTo(7, -6, 8, 4, 0, 10); g.bezierCurveTo(-8, 4, -7, -6, 0, -7); g.closePath();
    g.fillStyle = '#c98a4a'; g.fill(); outline(g, 1.8);
    g.beginPath(); g.moveTo(-2.5, -3); g.quadraticCurveTo(-4, 2, -1.5, 6); g.lineWidth = 2; g.strokeStyle = 'rgba(255,240,210,.85)'; g.lineCap = 'round'; g.stroke();
  }
  // ---------- korony: the crown badge and the crown-3 twists (lying on the ground, centre at (0,0), size r) ----------
  // a crown 22 wide, its band from y = 0 up to y = -5, the points up to -15; fill: gold (won) or white / grey
  function crownBadge(g, fill, lw) {
    g.beginPath(); g.moveTo(-11, 0); g.lineTo(-12, -13); g.lineTo(-5.5, -6.5); g.lineTo(0, -15); g.lineTo(5.5, -6.5); g.lineTo(12, -13); g.lineTo(11, 0); g.closePath();
    g.fillStyle = fill; g.fill(); outline(g, lw || 1.8);
    g.beginPath(); g.moveTo(-11, -4.5); g.lineTo(11, -4.5); outline(g, 1.2);
    ball(g, -12, -13.5, 1.9, fill, 1.1); ball(g, 0, -15.5, 2.1, fill, 1.1); ball(g, 12, -13.5, 1.9, fill, 1.1);
  }
  // nettles: a dark patch with jagged leaves and little white hairs
  function drawNettle(g, r, t) {
    g.globalAlpha *= 0.55; ell(g, 0, 0, r, r * 0.55, '#3d7a35', 0); g.globalAlpha /= 0.55;
    for (var i = 0; i < 5; i++) {
      var a = i * TAU / 5 + 0.4, x = Math.cos(a) * r * 0.5, y = Math.sin(a) * r * 0.28, sw = Math.sin(t * 2 + i) * 0.12;
      g.save(); g.translate(x, y); g.rotate(sw);
      line(g, [0, 0, 0, -10], 1.6, '#2f6a2c');
      g.beginPath(); g.moveTo(0, -6); g.lineTo(-6, -9); g.lineTo(-4, -11); g.lineTo(-7, -14); g.lineTo(-3, -15); g.lineTo(0, -20); g.lineTo(3, -15); g.lineTo(7, -14); g.lineTo(4, -11); g.lineTo(6, -9); g.closePath();
      g.fillStyle = '#4f9a3c'; g.fill(); outline(g, 1.3);
      line(g, [-4, -12, -6, -13], 1, '#fff'); line(g, [4, -12, 6, -13], 1, '#fff'); line(g, [0, -16, 0, -18.5], 1, '#fff');
      g.restore();
    }
  }
  // a spider web lying flat on the ground
  function drawGroundWeb(g, r) {
    var i, j, a;
    g.save(); g.scale(1, 0.6);
    g.globalAlpha *= 0.35; ball(g, 0, 0, r, '#e8ecf6', 0); g.globalAlpha /= 0.35;
    function web() {
      g.beginPath();
      for (i = 0; i < 8; i++) { a = i * TAU / 8 + 0.2; g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      for (j = 1; j <= 3; j++) for (i = 0; i <= 8; i++) { a = i * TAU / 8 + 0.2; var rr = r * j / 3.2; if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    }
    web(); g.lineWidth = 3; g.strokeStyle = 'rgba(29,47,111,.3)'; g.lineJoin = 'round'; g.stroke();
    web(); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke();
    g.restore();
  }
  // a muddy puddle with ripples
  function drawPuddle(g, r, t) {
    ell(g, 0, 0, r, r * 0.6, '#8a6a48', 0); ell(g, 0, -1, r * 0.86, r * 0.48, '#6fb7dc', 0);
    g.lineWidth = 1.6; g.strokeStyle = '#d9f0fb';
    for (var i = 0; i < 2; i++) { var k = (t * 0.6 + i / 2) % 1; g.globalAlpha *= 1 - k; g.beginPath(); g.ellipse(-r * 0.15, -1, r * 0.2 + k * r * 0.55, (r * 0.2 + k * r * 0.55) * 0.5, 0, 0, TAU); g.stroke(); g.globalAlpha /= 1 - k; }
  }
  // a garden sprinkler: a wet patch and a spinning spray of drops around a little sprinkler head
  function drawSprinkler(g, r, t) {
    g.globalAlpha *= 0.5; ell(g, 0, 0, r, r * 0.62, '#5aa7d6', 0); g.globalAlpha /= 0.5;
    g.globalAlpha *= 0.55; ell(g, 0, 0, r * 0.7, r * 0.43, '#8fd0f2', 0); g.globalAlpha /= 0.55;
    var i, a, k;
    for (i = 0; i < 3; i++) {
      a = t * 2.6 + i * TAU / 3;
      for (k = 1; k <= 4; k++) {
        var rr = r * 0.22 * k, x = Math.cos(a - k * 0.12) * rr, y = Math.sin(a - k * 0.12) * rr * 0.62 - 9 - Math.sin(k / 4 * Math.PI) * 9;
        ball(g, x, y, 2.6 - k * 0.3, '#bfe8ff', 0.9);
      }
    }
    ell(g, 0, 1, 6, 3, '#6c7a8c', 1.4);
    g.fillStyle = '#9aa6b8'; g.fillRect(-2.6, -9, 5.2, 9); g.lineWidth = 1.4; g.strokeStyle = INK; g.strokeRect(-2.6, -9, 5.2, 9);
    ell(g, 0, -10, 4.6, 2.4, '#e2533f', 1.4);
  }
  // the sandstorm's icon: sand lines blowing, a little swirl
  function drawStormIcon(g) {
    line(g, [-12, -6, 4, -6], 2.6, '#c99e5c'); line(g, [-9, 0, 10, 0], 2.6, '#d9b571'); line(g, [-12, 6, 2, 6], 2.6, '#c99e5c');
    g.beginPath(); g.arc(8, -3, 5, -Math.PI * 0.9, Math.PI * 0.6); g.lineWidth = 2.4; g.strokeStyle = '#a8742a'; g.lineCap = 'round'; g.stroke();
    ball(g, -4, 10, 1.6, '#c99e5c', 0); ball(g, 8, 9, 1.4, '#c99e5c', 0);
  }
  // Nocny las (crown 3): the light going out: a dark disc with a small fading ring of light and a firefly
  function drawDimIcon(g, t) {
    ball(g, 0, 0, 13, '#24305c', 1.6);
    g.globalAlpha *= 0.5; ball(g, 0, 0, 9, '#fff27a', 0); g.globalAlpha /= 0.5;
    g.setLineDash([3, 3]); g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.lineWidth = 1.6; g.strokeStyle = '#fff27a'; g.stroke(); g.setLineDash([]);
    g.save(); g.translate(1, 1); g.scale(0.8, 0.8); drawFirefly(g, t || 0); g.restore();
  }
  // Zima (crown 3): a gust: white wind lines and a snowflake
  function drawGustIcon(g) {
    line(g, [-13, -6, 3, -6], 2.8, '#9fc3e6'); line(g, [-10, 0, 9, 0], 2.8, '#7aa8d8'); line(g, [-13, 6, 1, 6], 2.8, '#9fc3e6');
    g.beginPath(); g.arc(7, -3, 5, -Math.PI * 0.9, Math.PI * 0.6); g.lineWidth = 2.4; g.strokeStyle = '#5a8cc4'; g.lineCap = 'round'; g.stroke();
    for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; line(g, [9 + Math.cos(a) * 4, 9 + Math.sin(a) * 4, 9 - Math.cos(a) * 4, 9 - Math.sin(a) * 4], 1.6, '#5a8cc4'); }
  }
  // a snowball (Bałwan's throw and the album)
  function drawSnowball(g, r) {
    ball(g, 0, 0, r, '#fbfdff', 1.8);
    ell(g, r * 0.25, r * 0.35, r * 0.6, r * 0.35, '#dbe9f6', 0); ball(g, -r * 0.35, -r * 0.35, r * 0.22, '#fff', 0);
  }
  // an antlion's funnel in the sand, centre at (0,0): rings darker towards the middle, sand sliding in (k: 0..1 grown)
  function drawFunnelPic(g, r, t, k) {
    var rx = r * k, ry = rx * 0.62, i;
    ell(g, 0, 0, rx * 1.12, ry * 1.12, '#f7e3b4', 0);
    var C = ['#e9c88a', '#dcb171', '#c9985a', '#ad7b42'];
    for (i = 0; i < 4; i++) { var q = 1 - i * 0.22; ell(g, 0, i * 0.8, rx * q, ry * q, C[i], 0); }
    // sand sliding in: short arcs turning towards the middle
    g.lineCap = 'round'; g.lineWidth = 1.8; g.strokeStyle = 'rgba(122,82,40,.55)';
    for (i = 0; i < 6; i++) {
      var m = ((t * 0.45 + i / 6) % 1), rr = 1 - m * 0.75, a0 = i * TAU / 6 + t * 0.9 + m * 1.6;
      g.globalAlpha *= 0.3 + 0.7 * (1 - m);
      g.beginPath(); g.ellipse(0, 0, rx * rr * 0.92, ry * rr * 0.92, 0, a0, a0 + 0.7); g.stroke();
      g.globalAlpha /= 0.3 + 0.7 * (1 - m);
    }
    ell(g, 0, 2, rx * 0.2, ry * 0.2, '#6b4422', 0);
    g.setLineDash([6, 5]); g.beginPath(); g.ellipse(0, 0, rx * 1.02, ry * 1.02, 0, 0, TAU); g.lineWidth = 2.2; g.strokeStyle = 'rgba(181,86,45,.75)'; g.stroke(); g.setLineDash([]);
  }
  // ---------- Ogródek: the things that stand in the way (footprint b.x, b.y, b.w, b.h on the ground; drawn 3/4 view) ----------
  var WOOD = '#c98d5a', WOOD_D = '#a8703f', WOOD_L = '#ddaa74';
  function plant(g, kind, x, y) {
    if (kind === 0) {   // a cabbage
      ell(g, x, y - 3, 7.5, 6, '#8fcf5a', 1.4); ell(g, x - 3, y - 4, 3.6, 4.4, '#a8dd72', 1.1, -0.4); ell(g, x + 3, y - 4, 3.6, 4.4, '#a8dd72', 1.1, 0.4); ball(g, x, y - 5, 3, '#cdeca0', 1.1);
    } else if (kind === 1) {   // a carrot: green feathers and the orange top
      ell(g, x, y, 3.4, 2, '#f08a24', 1.2);
      line(g, [x, y - 1, x - 4, y - 11], 2.2, '#4f9a3c'); line(g, [x, y - 1, x, y - 13], 2.2, '#5fb04a'); line(g, [x, y - 1, x + 4, y - 11], 2.2, '#4f9a3c');
    } else {   // a strawberry plant
      ell(g, x - 3, y - 4, 4, 2.6, '#5fb04a', 1.1, -0.5); ell(g, x + 3, y - 4, 4, 2.6, '#5fb04a', 1.1, 0.5);
      g.beginPath(); g.moveTo(x + 2, y + 2); g.quadraticCurveTo(x - 3, y - 2, x + 1, y - 4); g.quadraticCurveTo(x + 6, y - 3, x + 2, y + 2); g.closePath(); g.fillStyle = '#e2533f'; g.fill(); outline(g, 1.1);
    }
  }
  function drawBed(g, b) {
    var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2, W = b.w, D = b.h, H = 12, i;
    g.fillStyle = 'rgba(29,47,111,.16)'; rrPath(g, x0 + 3, y0 + 4, W, D, 6); g.fill();
    rrPath(g, x0, y0 + D - H - 4, W, H + 4, 4); g.fillStyle = WOOD_D; g.fill(); outline(g, 2);
    g.beginPath(); for (i = 1; i < W / 26; i++) { g.moveTo(x0 + i * 26, y0 + D - H + 1); g.lineTo(x0 + i * 26, y0 + D - 2); } g.lineWidth = 1.3; g.strokeStyle = 'rgba(29,47,111,.35)'; g.stroke();
    rrPath(g, x0, y0 - H, W, D, 6); g.fillStyle = WOOD; g.fill(); outline(g, 2);
    rrPath(g, x0 + 6, y0 - H + 6, W - 12, D - 12, 3); g.fillStyle = '#7a5232'; g.fill(); outline(g, 1.4);
    g.fillStyle = '#62401f'; for (i = 0; i < 6; i++) { g.beginPath(); g.arc(x0 + 10 + cellRnd(b.ix, b.iy, 60 + i) * (W - 20), y0 - H + 9 + cellRnd(b.ix, b.iy, 70 + i) * (D - 18), 1.6, 0, TAU); g.fill(); }
    var cs = 24, nx = Math.max(1, Math.floor((W - 12) / cs)), ny = Math.max(1, Math.floor((D - 12) / cs)), sx = (W - 12) / nx, sy = (D - 12) / ny, j;
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) plant(g, b.pk, x0 + 6 + sx * (i + 0.5), y0 - H + 6 + sy * (j + 0.5) + 4);
  }
  function drawCrate(g, b) {
    var n = b.n || 1, cw = b.w / n, y0 = b.y - b.h / 2, D = b.h, H = 26, i, k;
    g.fillStyle = 'rgba(29,47,111,.16)'; rrPath(g, b.x - b.w / 2 + 3, y0 + 4, b.w, D, 4); g.fill();
    for (i = 0; i < n; i++) {
      var x0 = b.x - b.w / 2 + i * cw;
      rrPath(g, x0, y0 + D - H - 2, cw, H + 2, 3); g.fillStyle = WOOD; g.fill(); outline(g, 2);
      line(g, [x0 + 3, y0 + D - H + 7, x0 + cw - 3, y0 + D - H + 7], 1.4, 'rgba(29,47,111,.35)'); line(g, [x0 + 3, y0 + D - H + 15, x0 + cw - 3, y0 + D - H + 15], 1.4, 'rgba(29,47,111,.35)');
      rrPath(g, x0, y0 - H, cw, D, 3); g.fillStyle = WOOD_L; g.fill(); outline(g, 2);
      rrPath(g, x0 + 4, y0 - H + 4, cw - 8, D - 8, 2); g.fillStyle = WOOD_D; g.fill(); outline(g, 1.2);
      // full of tomatoes (or apples)
      var col = (b.pk + i) % 2 ? '#e2533f' : '#f08a24';
      for (k = 0; k < 5; k++) {
        var tx = x0 + 9 + (k % 3) * ((cw - 18) / 2), ty = y0 - H + 10 + Math.floor(k / 3) * 9 + (k % 3 === 1 ? -2 : 0);
        ball(g, tx, ty, 5.4, col, 1.3); ball(g, tx - 1.6, ty - 1.8, 1.4, 'rgba(255,255,255,.7)', 0); line(g, [tx, ty - 5, tx + 1.5, ty - 7.5], 1.3, '#3f8f45');
      }
    }
  }
  function picket(g, x, y, w, hgt) {
    g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - hgt + w * 0.6); g.lineTo(x, y - hgt); g.lineTo(x + w / 2, y - hgt + w * 0.6); g.lineTo(x + w / 2, y); g.closePath();
    g.fillStyle = '#f6f1e4'; g.fill(); outline(g, 1.7);
  }
  function drawFence(g, b) {
    var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2, x, y;
    g.fillStyle = 'rgba(29,47,111,.16)'; rrPath(g, x0 + 2, y0 + 3, b.w, b.h, 5); g.fill();
    var i, n;
    // pickets in a row on two rails
    y = b.y + 3; n = Math.max(2, Math.round((b.w - 14) / 15) + 1);
    [12, 23].forEach(function (hh) { rrPath(g, x0 + 3, y - hh - 2.5, b.w - 6, 5, 2); g.fillStyle = '#e4dccb'; g.fill(); outline(g, 1.5); });
    for (i = 0; i < n; i++) picket(g, x0 + 7 + i * (b.w - 14) / (n - 1), y, 10, 32);
  }
  // a trimmed hedge going into the screen: round leafy bumps, the far ones first, a few flowers
  function drawHedge(g, b) {
    var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2, n = Math.max(3, Math.round((b.h - 10) / 15)), i, y, k;
    g.fillStyle = 'rgba(29,47,111,.16)'; rrPath(g, x0 + 3, y0 + 4, b.w, b.h, 10); g.fill();
    rrPath(g, x0 + 1, y0 - 16, b.w - 2, b.h + 12, 12); g.fillStyle = '#3f8f55'; g.fill(); outline(g, 2);
    for (i = 0; i < n; i++) {
      y = y0 + 6 + i * (b.h - 12) / (n - 1);
      for (k = -1; k <= 1; k += 2) ball(g, b.x + k * 5.5, y - 14 - (i % 2) * 2, 9.5, (i + (k > 0 ? 1 : 0)) % 2 ? '#4fa565' : '#5cb46f', 1.6);
      if (cellRnd(b.ix + i, b.iy, 80) < 0.35) { ball(g, b.x + (cellRnd(b.ix, b.iy + i, 81) - 0.5) * 12, y - 17, 2.4, b.pk % 2 ? '#fff' : '#f7b6cf', 1); }
    }
    rrPath(g, x0 + 1, y0 + b.h - 10, b.w - 2, 8, 4); g.fillStyle = '#2f7444'; g.fill(); outline(g, 1.6);
  }
  var OBST_DRAW = { bed: drawBed, box: drawCrate, fence: drawFence, hedge: drawHedge };
  var TWIST_DRAW = { nettle: drawNettle, web: drawGroundWeb, puddle: drawPuddle, sprinkler: drawSprinkler };
  var ICON = {
    korona: function (g) { g.translate(0, 7); g.scale(1.15, 1.15); crownBadge(g, '#ffd23a'); },
    tw_nettle: function (g, t) { g.translate(0, 7); g.scale(0.8, 0.8); drawNettle(g, 20, t || 0); },
    tw_web: function (g) { drawGroundWeb(g, 14); },
    tw_puddle: function (g, t) { g.translate(0, 2); drawPuddle(g, 14, t || 0); },
    tw_sprinkler: function (g, t) { g.translate(0, 6); drawSprinkler(g, 16, t || 0); },
    tw_storm: function (g) { drawStormIcon(g); },
    tw_dim: function (g, t) { drawDimIcon(g, t); },
    tw_gust: function (g) { drawGustIcon(g); },
    boss_kret: function (g) { g.translate(-3, -1); g.scale(0.36, 0.36); drawMole(g, 0, null); },
    boss_dzik: function (g) { g.translate(-3, -1); g.scale(0.33, 0.33); drawBoar(g, 0, null); },
    boss_ropucha: function (g) { g.translate(0, 1); g.scale(0.36, 0.36); drawToad(g, 0, null); },
    boss_gasienica: function (g) { g.translate(-1, 3); g.scale(0.4, 0.4); drawCatHead(g, 0, null); },
    boss_skorpion: function (g) { g.translate(2, 4); g.scale(0.3, 0.3); drawScorpion(g, 0, null); },
    boss_sowa: function (g) { g.translate(0, 2); g.scale(0.36, 0.36); drawOwl(g, 0, null); },
    boss_balwan: function (g) { g.translate(0, 9); g.scale(0.27, 0.27); drawSnowman(g, 0, null); },
    wir: function (g, t) { g.translate(0, 8); drawWhirl(g, t || 0, 11); },
    kaluza: function (g) { ell(g, 0, 4, 12, 6, '#8fcdf0', 1.6); g.translate(0, -4); drawDrop(g, '#58b6ee', 4.5); },
    ogon: function (g) { drawTail(g); line(g, [-2, -12, 4, -14], 1.5, '#b8935a'); line(g, [8, 2, 13, 5], 1.5, '#b8935a'); },
    jezyny: function (g) { g.translate(0, 3); g.scale(0.85, 0.85); drawBush(g); },
    kolce: function (g) { g.rotate(-0.7); g.scale(1.5, 1.5); drawSpike(g); },
    marchew: function (g) { g.rotate(-0.7); drawCarrot(g); },
    zoledzie: function (g) { g.scale(1.45, 1.45); drawAcorn(g); },
    tup: function (g) {
      g.lineWidth = 2; g.strokeStyle = '#b07f52'; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.stroke();
      g.strokeStyle = '#d3a878'; g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.stroke(); ball(g, 0, 0, 3, '#8a5a33', 1.2);
    },
    swietlik: function (g, t) { g.scale(1.5, 1.5); drawFirefly(g, t || 0); },
    szyszka: function (g) { g.scale(1.3, 1.3); drawCone(g); },
    lapki: function (g) { ell(g, 0, 4, 6.5, 5.5, '#c98d5a', 1.5); ball(g, -7, -3, 2.8, '#c98d5a', 1.3); ball(g, 0, -6.5, 2.8, '#c98d5a', 1.3); ball(g, 7, -3, 2.8, '#c98d5a', 1.3); },
    serce: function (g) { heart(g, 0, 0, 8.5, '#e2533f'); },
    magnes: function (g) { g.scale(1.3, 1.3); drawMagnet(g); },
    sila: function (g) { star(g, 0, 0, 11, '#f08a24', 1.8); },
    budzik: function (g) {
      ball(g, -7, -8, 3.5, '#e2533f', 1.4); ball(g, 7, -8, 3.5, '#e2533f', 1.4);
      ball(g, 0, 1, 9.5, '#fff', 1.8); line(g, [0, 1, 0, -5], 1.6); line(g, [0, 1, 4, 3], 1.6);
    },
    skorka: function (g) {
      g.beginPath(); g.moveTo(0, -11); g.lineTo(9, -7); g.quadraticCurveTo(9, 6, 0, 11); g.quadraticCurveTo(-9, 6, -9, -7); g.closePath();
      g.fillStyle = '#3f86d8'; g.fill(); outline(g, 1.8); line(g, [0, -7, 0, 7], 1.4, '#cfe3fb');
    },
    jagodki: function (g) { ball(g, -4, 3, 6, '#4a63c8', 1.6); ball(g, 5, 1, 5.5, '#5a76dd', 1.6); line(g, [-3, -3, 2, -10, 5, -4], 1.5, '#2a8a56'); },
    jagoda: function (g) { g.scale(1.2, 1.2); drawBerry(g); },
    // super-weapons: the same cartoon things with gold
    deszcz: function (g) {
      for (var i = 0; i < 6; i++) { g.save(); g.rotate(-Math.PI / 2 + i * TAU / 6); g.translate(6.5, 0); g.scale(0.85, 0.85); drawSpike(g, '#f5c542'); g.restore(); }
      ball(g, 0, 0, 3.6, GOLD, 1.3);
    },
    huragan: function (g) {
      g.beginPath(); for (var k = 0; k <= 34; k++) { var a = k * 0.32, r = 1 + k * 0.3; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.lineWidth = 2.2; g.strokeStyle = GOLD; g.lineCap = 'round'; g.stroke();
      for (var i = 0; i < 3; i++) { g.save(); g.rotate(i * TAU / 3 + 0.4); g.translate(9.5, 0); g.rotate(Math.PI / 2); g.scale(0.6, 0.6); drawCarrot(g); g.restore(); }
    },
    karuzela: function (g) {
      g.beginPath(); g.arc(0, 0, 9.5, 0, TAU); g.lineWidth = 2; g.strokeStyle = GOLD; g.stroke();
      for (var i = 0; i < 4; i++) { g.save(); g.translate(Math.cos(i * TAU / 4 + 0.6) * 9.5, Math.sin(i * TAU / 4 + 0.6) * 9.5); g.scale(0.72, 0.72); drawAcorn(g, true); g.restore(); }
      ball(g, 0, 0, 3, GOLD, 1.2);
    },
    trzesienie: function (g) {
      g.lineCap = 'round'; g.lineWidth = 2.2; g.strokeStyle = GOLD;
      g.beginPath(); g.arc(0, 4, 9, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(0, 4, 14, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      ell(g, 0, 6, 13, 6, '#b07f52', 1.6);
      line(g, [-9, 6, -5, 3.5, -1, 8, 3, 4, 8, 7], 1.6);
    },
    burza: function (g, t) {
      line(g, [-1, -13, 4, -3, -1, -1, 4, 11], 4.5, '#fff7a8'); line(g, [-1, -13, 4, -3, -1, -1, 4, 11], 2, GOLD);
      g.save(); g.translate(-7, -5); drawFirefly(g, t || 0); g.restore();
      g.save(); g.translate(8, 6); drawFirefly(g, (t || 0) + 1); g.restore();
    },
    grad: function (g) {
      [[-7, -1], [7, -3], [0, 8]].forEach(function (p) {
        line(g, [p[0] - 1.5, p[1] - 12, p[0] - 1.5, p[1] - 8], 1.4, GOLD); line(g, [p[0] + 2, p[1] - 11, p[0] + 2, p[1] - 8.5], 1.4, GOLD);
        g.save(); g.translate(p[0], p[1]); g.scale(0.72, 0.72); drawCone(g, '#b47838'); g.restore();
      });
    },
    traba: function (g, t) { g.translate(0, 12); drawWhirl(g, t || 0, 14, '#f6d77a', GOLD); },
    wiatrak: function (g) {
      for (var i = 0; i < 3; i++) { g.save(); g.rotate(i * TAU / 3 - 0.3); ell(g, 7.5, 0, 7, 3.8, '#f0d5a0', 1.4); ell(g, 13, 0, 2.6, 3, '#6b4a2e', 1.2); g.restore(); }
      ball(g, 0, 0, 3.6, GOLD, 1.4);
    },
    staw: function (g) {
      ell(g, 0, 5, 14, 8, '#8fcdf0', 1.6); ell(g, -5, 6, 5, 2.8, '#5fae55', 1.2);
      heart(g, 5, -6, 5.5, '#e2533f'); star(g, -8, -6, 3.4, GOLD, 1);
    },
    zywoplot: function (g) {
      g.beginPath(); g.arc(0, 1, 9, 0, TAU); g.lineWidth = 2; g.strokeStyle = GOLD; g.stroke();
      [[0, -8], [9, 1], [0, 10], [-9, 1]].forEach(function (p) { g.save(); g.translate(p[0], p[1] + 2); g.scale(0.45, 0.45); drawBush(g, '#f5c542'); g.restore(); });
    },
    // seeds and the talent garden
    nasionko: function (g) { g.translate(0, 1); g.scale(1.15, 1.15); drawSeed(g); },
    reroll: function (g) {
      g.save(); g.rotate(-0.25); g.fillStyle = '#fff'; g.fillRect(-7, -9, 12, 17); g.lineWidth = 1.6; g.strokeStyle = INK; g.strokeRect(-7, -9, 12, 17); g.restore();
      g.save(); g.rotate(0.2); g.fillStyle = '#ffe9a8'; g.fillRect(-3, -8, 12, 17); g.lineWidth = 1.6; g.strokeStyle = INK; g.strokeRect(-3, -8, 12, 17); g.restore();
      g.beginPath(); g.arc(0, 1, 12.5, -2.6, -0.5); g.lineWidth = 2.4; g.strokeStyle = '#3f86d8'; g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.moveTo(10.5, -9); g.lineTo(11.6, -3.6); g.lineTo(6.2, -4.4); g.closePath(); g.fillStyle = '#3f86d8'; g.fill();
    },
    karta: function (g) {
      g.save(); g.rotate(0.12); rrPath(g, -8, -11, 16, 22, 3); g.fillStyle = '#fff'; g.fill(); outline(g, 1.8);
      star(g, 0, -4, 4.2, '#ffd23a', 1.1);
      g.font = '11px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PURPLE; g.fillText('2', 0, 6); g.restore();
    },
    // the little number icons (STATN)
    st_dmg: function (g) {
      g.beginPath(); for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, r = i % 2 ? 5 : 11; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fillStyle = '#f08a24'; g.fill(); outline(g, 1.6); ball(g, 0, 0, 2.6, '#ffe44d', 0);
    },
    st_n: function (g) { ball(g, -7, 4, 4.2, '#7a4fc4', 1.4); ball(g, 0, -4, 4.2, '#7a4fc4', 1.4); ball(g, 7, 4, 4.2, '#7a4fc4', 1.4); },
    st_pierce: function (g) {
      ell(g, 1, 0, 4.5, 7, '#e6ddd0', 1.4);
      line(g, [-12, 0, 10, 0], 2.2); g.beginPath(); g.moveTo(13, 0); g.lineTo(7, -4); g.lineTo(7, 4); g.closePath(); g.fillStyle = INK; g.fill();
    },
    st_cd: function (g) { ball(g, 0, 1, 10, '#fff', 1.8); line(g, [0, 1, 0, -5], 1.8); line(g, [0, 1, 4.5, 3], 1.8); ball(g, 0, -10.5, 2.2, '#3f86d8', 1.2); },
    st_rad: function (g) { ball(g, 0, 0, 11, '#e4effc', 1.6); ball(g, 0, 0, 6.5, '#fff', 1.4); ball(g, 0, 0, 2.4, RED, 0); },
    st_spin: function (g) {
      g.beginPath(); g.arc(0, 0, 9, 0.3, 5.2); g.lineWidth = 2.4; g.strokeStyle = '#8a5a33'; g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.moveTo(10, 4); g.lineTo(5, -1); g.lineTo(12, -3); g.closePath(); g.fillStyle = '#8a5a33'; g.fill();
    },
    st_big: function (g) { ell(g, -5, 3, 5, 5, '#f0d5a0', 1.4); ell(g, 5, -1, 8, 8, '#f08a24', 1.6); },
    st_regen: function (g) { heart(g, -1, 1, 8, '#e2533f'); line(g, [8, -8, 8, 0], 2.4, '#3fae5f'); line(g, [4, -4, 12, -4], 2.4, '#3fae5f'); },
    st_pick: function (g) { g.translate(4, 0); g.scale(1.05, 1.05); drawMagnet(g); g.save(); g.translate(-12, 2); drawDrop(g, '#58b6ee', 3); g.restore(); },
    // hero traits (TRAITS): 'tr_' + the trait id
    tr_kolczasty: function (g) {
      for (var i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); g.translate(7.5, 0); g.scale(0.75, 0.75); drawSpike(g); g.restore(); }
      ball(g, 0, 0, 5, '#d9a877', 1.4);
    },
    tr_zwinny: function (g) {
      line(g, [-12, -5, -3, -5], 2, '#9aa6c4'); line(g, [-13, 1, -4, 1], 2, '#9aa6c4'); line(g, [-11, 7, -3, 7], 2, '#9aa6c4');
      g.beginPath(); g.moveTo(-1, 9); g.quadraticCurveTo(10, 8, 12, -9); g.quadraticCurveTo(3, -4, -1, 9); g.closePath(); g.fillStyle = '#f3dcae'; g.fill(); outline(g, 1.6);
      g.beginPath(); g.moveTo(9, -4); g.quadraticCurveTo(7, -1, 3, 3); outline(g, 1);
    },
    tr_szczesciarz: function (g) {
      line(g, [0, 2, 3, 12], 2, '#2f7d3a');
      for (var i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2 + Math.PI / 4); ell(g, 0, -5.5, 4.6, 5.8, '#5fb04a', 1.4); g.restore(); }
      ball(g, 0, 0, 1.6, '#ffd23a', 0);
    },
    tr_skorupa: function (g) {
      g.beginPath(); g.moveTo(-12, 6); g.bezierCurveTo(-12, -14, 12, -14, 12, 6); g.closePath(); g.fillStyle = '#4f9d5c'; g.fill(); outline(g, 1.8);
      ell(g, 0, -1.5, 4.5, 3.6, '#74bf74', 0); ell(g, -7, 2, 2.6, 2.8, '#74bf74', 0); ell(g, 7, 2, 2.6, 2.8, '#74bf74', 0);
      g.beginPath(); g.moveTo(-14, 6); g.lineTo(14, 6); g.lineTo(13, 9.5); g.lineTo(-13, 9.5); g.closePath(); g.fillStyle = '#ecd68f'; g.fill(); outline(g, 1.6);
    },
    tr_zbieraczka: function (g) {
      g.save(); g.translate(-4, 2); drawDrop(g, '#58b6ee', 6); g.restore();
      g.save(); g.translate(8, -5); drawDrop(g, '#63d08a', 3.8); g.restore();
      g.beginPath(); g.arc(-4, 2, 12, -2.4, -1.2); g.lineWidth = 1.8; g.strokeStyle = '#9aa6c4'; g.lineCap = 'round'; g.stroke();
    },
    tr_zryw: function (g) {
      line(g, [-13, -6, -5, -6], 2, '#9aa6c4'); line(g, [-14, 0, -6, 0], 2, '#9aa6c4'); line(g, [-13, 6, -5, 6], 2, '#9aa6c4');
      g.beginPath(); g.moveTo(-3, -9); g.lineTo(13, 0); g.lineTo(-3, 9); g.lineTo(1, 0); g.closePath(); g.fillStyle = '#ea7a32'; g.fill(); outline(g, 1.6);
    },
    tr_kopacz: function (g) {
      ell(g, 0, 4, 12, 6, '#6f4526', 1.6); ell(g, 0, 5, 8, 3.6, '#3a2412', 0);
      ball(g, -11, -1, 3.4, '#8a5a33', 1.2); ball(g, 10, -2, 2.8, '#8a5a33', 1.2);
      star(g, -3, -8, 3.6, '#ffd23a', 1); star(g, 5, -9, 3, '#ffd23a', 1);
    },
    tr_policzki: function (g) {
      ball(g, 0, 1, 11, '#f0b65a', 1.8); ell(g, 2, 4, 6.5, 5.5, '#fff4e2', 0);
      g.save(); g.translate(2, 5); drawDrop(g, '#58b6ee', 3.4); g.restore();
      ball(g, -4, -3, 1.6, INK, 0);
    },
    tr_zycia: function (g) {
      heart(g, 0, 1, 10, '#e2533f');
      g.font = '13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('9', 0, 0);
    }
  };

  // ---------- the cards: weapons (w: true) and helpers ----------
  var UPS = {
    kolce: { n: 'Kolce', w: true, say: ['Kolec leci w najbliższego robaczka', 'Dwa kolce naraz', 'Mocniejsze, przebijają robaczka', 'Trzy kolce naraz', 'Lecą częściej i przebijają dwóch'] },
    marchew: { n: 'Marchewka', w: true, say: ['Marchewka leci w robaczki i wraca jak bumerang', 'Mocniejsza marchewka', 'Dwie marchewki', 'Większe i mocniejsze', 'Trzy marchewki'] },
    zoledzie: { n: 'Żołędzie', w: true, say: ['Trzy żołędzie krążą wokół ciebie', 'Cztery żołędzie', 'Mocniejsze żołędzie', 'Krążą dalej i szybciej', 'Sześć żołędzi'] },
    tup: { n: 'Tupnięcie', w: true, say: ['Tupnięcie odpycha robaczki dookoła', 'Większy krąg', 'Mocniejsze tupnięcie', 'Tupiesz częściej', 'Ogromny krąg'] },
    swietlik: { n: 'Świetlik', w: true, say: ['Świetlik razi robaczka iskrą', 'Razi dwa naraz', 'Mocniejsza iskra', 'Razi częściej', 'Razi cztery naraz'] },
    szyszka: { n: 'Szyszki', w: true, say: ['Szyszka spada i robi bum', 'Większe bum', 'Dwie szyszki', 'Mocniejsze bum', 'Trzy szyszki'] },
    wir: { n: 'Wir piasku', w: true, say: ['Wir piasku sam goni robaczki', 'Większy wir', 'Dwa wiry', 'Mocniejsze i kręcą się dłużej', 'Trzy wiry'] },
    ogon: { n: 'Ogon', w: true, say: ['Machasz ogonem w najbliższe robaczki', 'Mocniejsze machnięcie', 'Dłuższy ogon', 'Machasz częściej', 'Machasz w obie strony'] },
    kaluza: { n: 'Kałuża', w: true, say: ['W kałuży robaczki mokną i zwalniają', 'Większa kałuża', 'Dwie kałuże', 'Mocniej moczy', 'Trzy kałuże'] },
    jezyny: { n: 'Jeżyny', w: true, say: ['Zostawiasz za sobą kolczaste jeżyny', 'Mocniej kłują', 'Sadzisz je częściej', 'Wytrzymują dłużej', 'Jeszcze więcej i mocniej'] },
    lapki: { n: 'Szybkie łapki', say: 'Biegasz szybciej' },
    serce: { n: 'Serduszko', say: 'Więcej zdrowia i od razu trochę leczy' },
    magnes: { n: 'Magnes', say: 'Krople rosy lecą do ciebie z daleka' },
    sila: { n: 'Siła', say: 'Wszystko uderza mocniej' },
    budzik: { n: 'Budzik', say: 'Wszystko działa częściej' },
    skorka: { n: 'Gruba skórka', say: 'Robaczki mniej bolą' },
    jagodki: { n: 'Jagódki', say: 'Zdrowie powoli samo wraca' }
  };
  // super-weapons (ewolucje): a weapon at level 5 + its helper (need) = a gold "SUPER!" card. It is always among the
  // options while it can be taken, and it takes the weapon's place (no new weapon slot).
  // id: the new card (and its ICON); n, say: name and card text; the rest are its numbers (see supers())
  var EVO = {
    kolce: { id: 'deszcz', need: 'budzik', n: 'Deszcz kolców', say: 'Złote kolce tryskają na wszystkie strony',
      aim: 3, cd: 0.42, dmg: 15, pierce: 2, spray: 0.14, turn: 0.32 },
    marchew: { id: 'huragan', need: 'lapki', n: 'Marchewkowy huragan', say: 'Osiem wielkich marchewek kręci się wirem',
      count: 8, dmg: 24, sc: 1.8, curl: 2.4, cd: 1.15 },
    zoledzie: { id: 'karuzela', need: 'magnes', n: 'Żołędziowa karuzela', say: 'Dwa kręgi złotych żołędzi, rosa leci z daleka',
      inner: 5, outer: 8, r1: 50, r2: 100, breath: 18, spd: 4, dmg: 18, pick: 60 },
    tup: { id: 'trzesienie', need: 'skorka', n: 'Trzęsienie ziemi', say: 'Trzy wielkie fale, robaczki stają oszołomione',
      rad: 175, dmg: 30, cd: 1.7, daze: 0.9 },
    swietlik: { id: 'burza', need: 'sila', n: 'Burza świetlików', say: 'Trzy świetliki, iskra skacze z robaczka na robaczka',
      flies: 3, chain: 5, jump: 100, dmg: 40, cd: 0.5 },
    szyszka: { id: 'grad', need: 'serce', n: 'Szyszkowy grad', say: 'Z nieba sypie się grad szyszek',
      count: 8, rad: 62, dmg: 34, cd: 1.3 },
    wir: { id: 'traba', need: 'budzik', n: 'Trąba piaskowa', say: 'Wielka trąba wciąga robaczki',
      rad: 64, pull: 150, suck: 110, dmg: 26, tick: 0.25, spd: 150, leash: 190 },
    ogon: { id: 'wiatrak', need: 'sila', n: 'Ogonowy wiatrak', say: 'Ogon kręci się dookoła jak wiatrak',
      blades: 3, rad: 108, spin: 4.2, dmg: 28, hit: 0.45 },
    kaluza: { id: 'staw', need: 'jagodki', n: 'Leczniczy staw', say: 'Duży staw moczy robaczki, a ciebie leczy',
      rad: 92, dmg: 15, dur: 6, cd: 4, heal: 4, extra: 3 },
    jezyny: { id: 'zywoplot', need: 'skorka', n: 'Żywopłot', say: 'Krąg kolczastych krzaków wokół ciebie',
      count: 10, ring: 84, dmg: 40, hits: 10, dur: 6, cd: 2.8 }
  };
  // the super-weapons are cards too (w: weapon, evo: the weapon they grow from); options() never draws them at random
  Object.keys(EVO).forEach(function (w) { var E = EVO[w]; UPS[E.id] = { n: E.n, w: true, evo: w, say: [E.say] }; });
  // weapon numbers per level (index = level - 1)
  var W = {
    kolce: { n: [1, 2, 2, 3, 3], dmg: [9, 8, 12, 12, 14], pierce: [0, 0, 1, 1, 2], cd: [0.55, 0.55, 0.55, 0.5, 0.42] },
    marchew: { n: [1, 1, 2, 2, 3], dmg: [8, 10, 13, 18, 21], sc: [1.1, 1.1, 1.1, 1.45, 1.45], cd: [1.1, 1.1, 1.1, 1.1, 1.1] },
    zoledzie: { n: [3, 4, 4, 4, 6], dmg: [8, 8, 12, 13, 17], rad: [48, 48, 50, 66, 78], spd: [4, 4, 4, 4.8, 4.8] },
    tup: { rad: [75, 92, 95, 100, 135], dmg: [12, 14, 19, 22, 32], cd: [1.4, 1.4, 1.3, 1.1, 1] },
    swietlik: { n: [1, 2, 2, 2, 4], dmg: [18, 18, 28, 30, 34], cd: [0.9, 0.8, 0.75, 0.6, 0.55] },
    wir: { n: [1, 1, 2, 2, 3], rad: [32, 38, 40, 40, 42], dmg: [6, 6, 6, 8, 8], dur: [2.8, 2.8, 2.8, 3.4, 3.4], cd: [3, 3, 3, 3, 3] },
    ogon: { dmg: [14, 20, 24, 26, 32], rad: [68, 70, 88, 90, 96], cd: [1.2, 1.2, 1.2, 0.85, 0.85], both: [0, 0, 0, 0, 1] },
    kaluza: { n: [1, 1, 2, 2, 3], rad: [42, 56, 56, 56, 60], dmg: [4, 4, 4, 7, 8], cd: [3, 3, 3, 3, 3] },
    jezyny: { dmg: [20, 26, 28, 30, 34], cd: [0.75, 0.75, 0.55, 0.5, 0.45], hits: [4, 4, 5, 7, 8] },
    szyszka: { n: [1, 1, 2, 2, 3], rad: [48, 64, 64, 64, 68], dmg: [16, 17, 17, 27, 30], cd: [2, 2, 2, 2, 2] }
  };

  // ---------- hero traits: one per hero (n, say: the name and the line under the hero cards; its icon is ICON.tr_<id>) ----------
  // num(h): the trait's number for the hero card; cnt: what trN counts (the pause screen: "Uniki: 4")
  var TRAITS = {
    kolczasty: { n: 'Kolczasty', say: 'Gdy coś go ugryzie, kolce lecą dookoła.', num: function () { return SPIKES.n + ' kolców po ' + SPIKES.dmg; }, cnt: 'Kolce poleciały' },
    zwinny: { n: 'Zwinny', say: 'Czasem robi unik i nic nie boli.', num: function () { return 'Unik ' + pct(DODGE); }, cnt: 'Uniki' },
    szczesciarz: { n: 'Szczęściarz', say: 'Częściej znajduje jagody, magnesy i prezenty.', num: function () { return 'Jagody ×' + num(LUCK.k); }, cnt: 'Znaleziska' },
    skorupa: { n: 'Skorupa', say: 'Gdy zdrowia jest mało, chowa się w skorupie (raz na 30 s).', num: function () { return 'Raz na ' + SHELL.cd + ' s'; }, cnt: 'Skorupa' },
    zbieraczka: { n: 'Zbieraczka', say: 'Rosa leci do niej z daleka.', num: function (h) { return 'Rosa ×' + num(h.mag || 1) + ' dalej'; }, cnt: 'Rosa z daleka' },
    zryw: { n: 'Zryw', say: 'Po każdym poziomie chwilę biega bardzo szybko i zgarnia rosę.', num: function () { return 'Bieg +' + pct(DASH.k) + ' na ' + num(DASH.dur) + ' s'; }, cnt: 'Zrywy' },
    kopacz: { n: 'Kopacz', say: 'Co chwilę kopie dołek. Robaczek wpada i kręci mu się w głowie.', num: function () { return 'Dołek co ' + HOLE.every + ' s'; }, cnt: 'Dołki' },
    policzki: { n: 'Policzki', say: 'Zbiera rosę do policzków. Pełne policzki dają więcej rosy.', num: function () { return '+' + pct(CHEEK.bonus) + ' co ' + CHEEK.n + ' kropli'; }, cnt: 'Pełne policzki' },
    zycia: { n: '9 żyć', say: 'Raz na wyprawę wstaje z połową zdrowia.', num: function () { return 'Raz na wyprawę'; }, cnt: 'Wstawanie' }
  };
  // their numbers
  var SPIKES = { n: 8, dmg: 8, pierce: 0, life: 0.7 };      // Kolczasty: a ring of n spikes every time the hedgehog is hurt
  var DODGE = 0.15;                                       // Zwinny: the share of hits the fennec dodges
  var LUCK = { k: 1.5, gift: 0.0012 };                     // Szczęściarz: berries and magnets k times as often + a present per kill
  var SHELL = { low: 0.35, dur: 2, cd: 30 };              // Skorupa: a hit that leaves less than `low` of the health -> no damage, hides for dur s (cannot walk), once per cd s
  var DASH = { k: 0.65, dur: 2.5, pick: 1.6 };            // Zryw: +k speed for dur s after the level cards, dew pulled from pick x as far
  var HOLE = { every: 8, dmg: 30, daze: 2, cap: 3, life: 14, rad: 15, boss: 3 };   // Kopacz: a hole every `every` s (x Budzik), caught bugs (at most cap) take dmg and sit dazed; the boss takes boss x dmg and fills it
  var CHEEK = { n: 12, bonus: 0.2 };                      // Policzki: every n drops of dew give `bonus` of their dew again (a little burst)
  var LIVES = { hp: 0.5, inv: 2 };                        // 9 żyć: once per run, back up with hp of the health and inv s of safety
  // the helpers' effect per level (recalc() and the numbers on the cards both read this)
  var HELP = { sila: 0.15, budzik: 0.08, lapki: 0.08, serce: 20, magnes: 26, skorka: 1.5, jagodki: 0.5 };
  var PICK = 85, BERRY_HP = 30, DROP_BERRY = 0.012, DROP_MAGNET = 0.01;   // dew pickup radius; a berry card heals; drop chances per kill

  // ---------- nasionka (seeds): the game's own money, never stars and never bought with stars ----------
  // drop: the chance per ordinary bug (a seed on the meadow), elite: seeds from a crowned bug, boss: from the boss,
  // min: seeds per full minute of the run at its end (also when the hero has to rest), minMax: at most that many per run,
  // maxed: seeds for a level when every card is at its top already (instead of the old healing berry card)
  var SEED = { drop: 0.003, elite: 3, boss: 10, min: 1, minMax: 8, maxed: 2 };
  // Ogród talentów: permanent upgrades bought with seeds (save.tal = { '<id>': level }); cost[i] = the price of level i + 1.
  // say: what it does; per: the effect of one level; ic: its picture (ICON); fx(L): what L levels give (a short number)
  var TALENTS = [
    { id: 'zdrowie', n: 'Zdrowie', say: 'Więcej zdrowia', ic: 'serce', per: 0.02, cost: [20, 40, 70, 110, 160], fx: function (L, t) { return '+' + pct(L * t.per); } },
    { id: 'sila', n: 'Siła', say: 'Mocniej uderzasz', ic: 'sila', per: 0.02, cost: [20, 40, 70, 110, 160], fx: function (L, t) { return '+' + pct(L * t.per); } },
    { id: 'bieg', n: 'Szybkie nogi', say: 'Szybciej biegasz', ic: 'lapki', per: 0.02, cost: [30, 60, 100], fx: function (L, t) { return '+' + pct(L * t.per); } },
    { id: 'magnes', n: 'Magnes na start', say: 'Na początku rosa leci sama', ic: 'magnes', per: 10, cost: [25, 60], fx: function (L, t) { return L * t.per + ' s'; } },
    { id: 'karty', n: 'Inne karty', say: 'Więcej razy „Inne karty”', ic: 'reroll', per: 1, cost: [50, 120], fx: function (L, t) { return '+' + L * t.per; } },
    { id: 'start', n: 'Startowa karta', say: 'Start od poziomu 2 z kartą', ic: 'karta', per: 1, cost: [150], fx: function () { return 'poziom 2'; } },
    { id: 'szczescie', n: 'Szczęście', say: 'Więcej jagód', ic: 'jagoda', per: 0.1, cost: [30, 60, 100], fx: function (L, t) { return '+' + pct(L * t.per); } }
  ];
  var TB = {}, TAL_MAX = 0;
  TALENTS.forEach(function (t) { TB[t.id] = t; TAL_MAX += t.cost.length; });
  var MAGNET_PULL = 600;   // the start magnet pulls dew from this far (more than a wide screen)

  // ---------- the numbers on the cards (made from the tables above, so they never go stale) ----------
  // a number the Polish way: 0.55 -> "0,55"; pct(0.15) -> "15%"
  function num(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function pct(v) { return Math.round(v * 100) + '%'; }
  // the weapon numbers (keys of W): label, icon (ICON.st_*), unit
  var STATN = {
    dmg: { n: 'Obrażenia', ic: 'st_dmg' }, n: { n: 'Ilość', ic: 'st_n' }, pierce: { n: 'Przebija', ic: 'st_pierce' },
    cd: { n: 'Co', ic: 'st_cd', u: ' s' }, rad: { n: 'Zasięg', ic: 'st_rad' }, spd: { n: 'Obroty', ic: 'st_spin' },
    sc: { n: 'Wielkość', ic: 'st_big', x: true }, dur: { n: 'Czas', ic: 'st_cd', u: ' s' }, hits: { n: 'Ukłucia', ic: 'st_pierce' },
    both: { n: 'W obie strony', ic: 'st_n', yes: true }, heal: { n: 'Leczy', ic: 'st_regen', u: '/s' }, pick: { n: 'Rosa', ic: 'st_pick', plus: true }
  };
  var STAT_AS = { wir: { rad: 'Wielkość' }, kaluza: { rad: 'Wielkość' }, szyszka: { rad: 'Wybuch' }, zoledzie: { rad: 'Krąg' } };
  // the key numbers of a super-weapon card: [STATN key, EVO field or function of the EVO entry]
  var EVO_SHOW = {
    kolce: [['dmg', 'dmg'], ['pierce', 'pierce'], ['cd', 'cd']],
    marchew: [['dmg', 'dmg'], ['n', 'count'], ['cd', 'cd']],
    zoledzie: [['dmg', 'dmg'], ['n', function (E) { return E.inner + E.outer; }], ['pick', 'pick']],
    tup: [['dmg', 'dmg'], ['rad', 'rad'], ['cd', 'cd']],
    swietlik: [['dmg', 'dmg'], ['n', 'flies'], ['cd', 'cd']],
    szyszka: [['dmg', 'dmg'], ['n', 'count'], ['cd', 'cd']],
    wir: [['dmg', 'dmg'], ['rad', 'rad'], ['cd', 'tick']],
    ogon: [['dmg', 'dmg'], ['n', 'blades'], ['rad', 'rad']],
    kaluza: [['dmg', 'dmg'], ['heal', 'heal'], ['cd', 'cd']],
    jezyny: [['dmg', 'dmg'], ['n', 'count'], ['cd', 'cd']]
  };

  // sp: the Zwierzątko species drawn by NG.petArt (draw/ps/px: the old drawing, only when NG.petArt is missing);
  // sps: every species that can be this hero (the cat: whichever cat the child has); art: drawn here in pet units
  // (the turtle); fem: the name is feminine (Polish past tense / "sama"); tr: the trait (TRAITS);
  // need: the play stat that opens it; pet: the hero also opens when the child has such a pet in Zwierzątko
  // (the accusative for the lock text: "albo miej lisa w Zwierzątkach")
  var HEROES = [
    { id: 'jezyk', name: 'Jeżyk', hp: 100, spd: 118, w: 'kolce', tr: 'kolczasty', info: 'Strzela kolcami', sp: 'jez', draw: drawHog },
    { id: 'fenek', name: 'Fenek', hp: 100, spd: 134, w: 'wir', tr: 'zwinny', info: 'Puszcza piaskowe wiry', sp: 'fenek', draw: drawFennec, ps: 1.08, px: 41 },
    { id: 'krolik', name: 'Królik', hp: 95, spd: 142, w: 'marchew', tr: 'szczesciarz', info: 'Szybki, rzuca marchewką', sp: 'krolik', pet: 'królika', draw: drawRabbit, ps: 1.15, need: { stat: 'best', at: 120, text: 'Wytrzymaj 2 minuty' } },
    { id: 'zolw', name: 'Żółw', hp: 170, spd: 110, w: 'tup', tr: 'skorupa', info: 'Twardy, tupie aż ziemia drży', art: drawTurtle, geo: TURTLE_GEO, need: { stat: 'bugs', at: 400, text: 'Przegoń 400 robaczków' } },
    { id: 'wiewiorka', name: 'Wiewiórka', hp: 130, spd: 128, w: 'zoledzie', tr: 'zbieraczka', mag: 1.5, info: 'Kręci żołędziami', sp: 'wiew', pet: 'wiewiórkę', fem: true, draw: drawSquirrel, need: { stat: 'arenas', at: 1, text: 'Obroń Łąkę' } },
    { id: 'lis', name: 'Lis', hp: 145, spd: 138, w: 'ogon', tr: 'zryw', info: 'Szybki, macha ogonem', sp: 'lis', pet: 'lisa', need: { stat: 'arenas', at: 2, text: 'Obroń 2 krainy' } },
    { id: 'borsuk', name: 'Borsuk', hp: 130, spd: 114, w: 'jezyny', tr: 'kopacz', info: 'Silny, sadzi jeżyny', sp: 'borsuk', pet: 'borsuka', need: { stat: 'bugs', at: 1500, text: 'Przegoń 1500 robaczków' } },
    { id: 'chomik', name: 'Chomik', hp: 135, spd: 124, w: 'szyszka', tr: 'policzki', info: 'Rzuca szyszkami', sp: 'chomik', pet: 'chomika', need: { stat: 'lvl', at: 20, text: 'Poziom 20 w wyprawie' } },
    { id: 'kot', name: 'Kot', hp: 80, spd: 116, w: 'swietlik', tr: 'zycia', info: 'Ma świetlika', sp: 'kotr', sps: ['kotr', 'kotsz', 'kotp'], pet: 'kota', need: { stat: 'arenas', at: 3, text: 'Obroń Nad stawem' } }
  ];
  // pet units -> world units: the hedgehog keeps its old footprint; other species are scaled by sqrt of Zwierzątko's
  // own size factor (a fennec with its ears and tail is drawn smaller there), so all heroes stay about as big as before
  var HERO_K = 0.75, TURTLE_K = 0.7;
  function petArt() { var A = NG.petArt; return A && A.draw && A.geo && A.size ? A : null; }
  // the child's own pet of the hero's species (any of h.sps), the one at home and the most grown-up first; or null
  function ownPet(h, mine) {
    var sps = h.sps || [h.sp];
    return (mine || []).filter(function (p) { return p && sps.indexOf(p.sp) >= 0; }).sort(function (a, b) { return (b.home - a.home) || (b.stage - a.stage); })[0] || null;
  }
  // how a hero looks: { k, x0, x1, top (pet units), hop, name, fem, paint(g, st) }, or null = the old drawing.
  // mine: NG.petArt.pets(); if the child has a pet of that species in Zwierzątko, the hero is that pet
  // (its name, stage and clothes), the one at home and the most grown-up first
  function heroLook(h, mine) {
    if (h.art) return { k: TURTLE_K, x0: h.geo.x0, x1: h.geo.x1, top: h.geo.top, hop: false, name: h.name, fem: !!h.fem, paint: h.art };
    var A = petArt();
    if (!A || !h.sp || !A.spec || !A.spec(h.sp)) return null;
    var own = ownPet(h, mine);
    if (own && !A.spec(own.sp)) own = null;
    var sp = own ? own.sp : h.sp;
    var pet = own ? { sp: sp, stage: own.stage, wear: own.wear || {}, name: own.name } : { sp: sp, stage: 2, wear: {}, name: h.name };
    var G, G2, k;
    try { G = A.geo(pet, 'stand'); G2 = A.geo({ sp: sp, stage: 2 }, 'stand'); k = HERO_K * Math.sqrt(A.size(pet)); } catch (e) { return null; }
    // a young pet is drawn about as wide as a grown one (a bit bigger head, same place in the game)
    k *= clamp((G2.x1 - G2.x0) / (G.x1 - G.x0), 1, 1.45);
    return {
      k: k, x0: G.x0, x1: G.x1, top: G.top - (pet.wear.head ? 12 : 0), hop: !!(A.hops && A.hops(pet)), name: own ? pet.name : h.name,
      fem: own ? (A.fem ? A.fem(pet) : /a$/i.test(pet.name)) : !!h.fem,
      paint: function (g, st) { A.draw(g, pet, st); }
    };
  }
  // st: { t, legs, moving, eye, mouth, wag }; feet at (0,0), facing right, in world units
  function paintHero(g, h, look, st) {
    if (!look) { (h.draw || drawHog)(g, st.legs || 0, !!st.moving); return; }   // the new heroes have no old drawing
    g.save(); g.scale(look.k, look.k); look.paint(g, st); g.restore();
  }
  var HB = {}; HEROES.forEach(function (h) { HB[h.id] = h; });

  // kb: how much a knock-back moves it; air: flies (drawn with a shadow, bobbing)
  // n, en: Polish and English name (the album)
  var EN = {
    ant: { hp: 6, spd: 42, dmg: 6, xp: 1, r: 9, kb: 1, draw: drawAnt, n: 'Mrówka', en: 'ant' },
    fly: { hp: 4, spd: 72, dmg: 5, xp: 1, r: 8, kb: 1, wob: 1, air: true, draw: drawFly, n: 'Mucha', en: 'fly' },
    mosq: { hp: 3, spd: 90, dmg: 4, xp: 1, r: 6, kb: 1, wob: 1.5, air: true, draw: drawMosq, n: 'Komar', en: 'mosquito' },
    beetle: { hp: 24, spd: 30, dmg: 10, xp: 3, r: 12, kb: 0.4, draw: drawBeetle, n: 'Żuk', en: 'beetle' },
    bee: { hp: 10, spd: 58, dmg: 8, xp: 2, r: 9, kb: 0.8, ai: 'dash', air: true, draw: drawBee, n: 'Pszczoła', en: 'bee' },
    snail: { hp: 56, spd: 17, dmg: 12, xp: 5, r: 13, kb: 0.25, draw: drawSnail, n: 'Ślimak', en: 'snail' },
    spider: { hp: 16, spd: 40, dmg: 7, xp: 3, r: 10, kb: 0.7, ai: 'shoot', draw: drawSpider, n: 'Pająk', en: 'spider' },
    // Ogródek
    aphid: { hp: 4, spd: 64, dmg: 4, xp: 1, r: 7, kb: 1.1, draw: drawAphid, n: 'Mszyca', en: 'aphid' },
    caterp: { hp: 30, spd: 26, dmg: 9, xp: 3, r: 12, kb: 0.45, draw: drawCaterp, n: 'Gąsienica', en: 'caterpillar' },
    chafer: { hp: 22, spd: 46, dmg: 8, xp: 3, r: 11, kb: 0.6, wob: 0.5, air: true, draw: drawChafer, n: 'Chrabąszcz', en: 'cockchafer' },
    // Pustynia (ai 'pit': digs a sand funnel, see FUNNEL)
    antlion: { hp: 20, spd: 34, dmg: 9, xp: 3, r: 11, kb: 0.6, ai: 'pit', draw: drawAntlion, n: 'Mrówkolew', en: 'antlion' },
    scarab: { hp: 34, spd: 34, dmg: 10, xp: 4, r: 12, kb: 0.35, ai: 'dash', draw: drawScarab, n: 'Skarabeusz', en: 'scarab beetle' },
    locust: { hp: 5, spd: 82, dmg: 5, xp: 1, r: 8, kb: 1, wob: 0.8, air: true, draw: drawLocust, n: 'Szarańcza', en: 'locust' },
    // Nocny las (glow: seen in the dark and lights a little round it, LIGHT.glow)
    moth: { hp: 5, spd: 70, dmg: 5, xp: 1, r: 9, kb: 1, wob: 1.2, air: true, draw: drawMoth, n: 'Ćma', en: 'moth' },
    cricket: { hp: 16, spd: 40, dmg: 8, xp: 2, r: 10, kb: 0.7, ai: 'dash', draw: drawCricket, n: 'Świerszcz', en: 'cricket' },
    glow: { hp: 30, spd: 30, dmg: 10, xp: 4, r: 12, kb: 0.4, glow: true, draw: drawGlowbug, n: 'Świecący żuk', en: 'glowing beetle' },
    // Zima (ai 'skate': slides on the ice, ICE)
    flea: { hp: 4, spd: 70, dmg: 4, xp: 1, r: 7, kb: 1.1, draw: drawFlea, n: 'Pchła śnieżna', en: 'snow flea' },
    icebug: { hp: 28, spd: 44, dmg: 10, xp: 3, r: 12, kb: 0.5, ai: 'skate', draw: drawIceBeetle, n: 'Lodowy żuk', en: 'ice beetle' },
    gnat: { hp: 6, spd: 62, dmg: 5, xp: 1, r: 8, kb: 1, wob: 1, air: true, draw: drawGnat, n: 'Zimówka', en: 'winter gnat' }
  };
  // stronger bugs: the same bug in another colour, a bit bigger
  var TIERS = {
    2: { c: ['#3f86d8', '#6aa5e8'], hp: 2.2, dmg: 1.25, xp: 2, sc: 1.15 },
    3: { c: ['#cf412d', '#ee7b68'], hp: 4.5, dmg: 1.5, xp: 5, sc: 1.3 }
  };
  var BOSS = {
    kret: { name: 'Wielki Kret', en: 'mole', hp: 1300, r: 30, dmg: 20, spd: 46, draw: drawMole },
    dzik: { name: 'Dzik', en: 'boar', hp: 1300, r: 34, dmg: 22, spd: 50, draw: drawBoar },
    ropucha: { name: 'Wielka Ropucha', en: 'toad', hp: 1300, r: 34, dmg: 20, spd: 0, draw: drawToad },
    // segs: body segments (radius segR, each a bit smaller), gap: units between them along the head's path
    // sc: drawn bigger than its pictures (they are drawn at sc 1)
    gasienica: { name: 'Wielka Gąsienica', en: 'giant caterpillar', hp: 1600, r: 28, sc: 1.18, dmg: 20, spd: 52, draw: drawCatHead, segs: 9, segR: 23, gap: 27 },
    skorpion: { name: 'Skorpion', en: 'scorpion', hp: 1700, r: 38, sc: 1.3, dmg: 22, spd: 54, draw: drawScorpion },
    sowa: { name: 'Sowa', en: 'owl', hp: 1500, r: 32, sc: 1.2, dmg: 22, spd: 60, draw: drawOwl },
    balwan: { name: 'Bałwan z robaczków', en: 'bug snowman', hp: 1700, r: 34, sc: 1.15, dmg: 22, spd: 44, draw: drawSnowman }
  };
  // spawn: [kind, from second, weight]; mul: bug health, rate: how many come, hurt: how much they hurt; saved: the win title
  // (its own words, as the land names differ in gender)
  var ARENAS = [
    { id: 'laka', name: 'Łąka', saved: 'Łąka obroniona!', mul: 1, rate: 1, hurt: 0.85, music: 'meadow', ground: '#93d273', patch: '#86c865', decor: ['tuft', 'daisy', 'clover', 'tulip', 'tuft'],
      spawn: [['ant', 0, 3], ['fly', 20, 2], ['beetle', 70, 1.1], ['bee', 125, 1.2], ['snail', 190, 0.6]], swarm: 'fly', elite: 'beetle', eliteName: 'Wielki Żuk', boss: 'kret', warn: 'mrówki, muchy, żuki i pszczoły' },
    { id: 'las', name: 'Las', saved: 'Las obroniony!', mul: 1.35, rate: 1.1, hurt: 1.1, music: 'play', ground: '#6fae6a', patch: '#63a05f', decor: ['fern', 'shroom', 'leaf', 'tuft', 'fern'],
      spawn: [['ant', 0, 2.5], ['mosq', 10, 2], ['spider', 45, 1.1], ['beetle', 80, 1.2], ['bee', 140, 1.2], ['snail', 180, 0.7]], swarm: 'mosq', elite: 'spider', eliteName: 'Wielki Pająk', boss: 'dzik', warn: 'komary i pająki plujące pajęczyną' },
    { id: 'staw', name: 'Nad stawem', saved: 'Staw obroniony!', mul: 1.5, rate: 1.15, hurt: 1.15, music: 'water', ground: '#a8d68c', patch: '#9ccb80', decor: ['reed', 'pebble', 'lily', 'tuft', 'reed'],
      spawn: [['mosq', 0, 2.5], ['fly', 0, 2], ['ant', 0, 1.5], ['snail', 40, 0.7], ['spider', 70, 1], ['bee', 110, 1.4], ['beetle', 160, 1.2]], swarm: 'bee', elite: 'snail', eliteName: 'Wielki Ślimak', boss: 'ropucha', warn: 'chmary komarów i ślimaki' },
    // obst: garden beds, crates and fences on the ground (OBST)
    { id: 'ogrod', name: 'Ogródek', saved: 'Ogródek obroniony!', mul: 1.95, rate: 1.34, hurt: 1.32, music: 'cozy', ground: '#a3d57c', patch: '#96cb6f', decor: ['tuft', 'sprout', 'daisy', 'clover', 'sprout'], obst: true,
      spawn: [['ant', 0, 2.2], ['aphid', 0, 2.2], ['caterp', 30, 1.2], ['snail', 60, 0.7], ['chafer', 90, 1.2], ['beetle', 140, 1], ['bee', 180, 1]], swarm: 'aphid', elite: 'chafer', eliteName: 'Wielki Chrabąszcz', boss: 'gasienica', warn: 'mszyce, gąsienice i chrabąszcze; grządki i płotki zagradzają drogę' },
    { id: 'pustynia', name: 'Pustynia', saved: 'Pustynia obroniona!', mul: 1.75, rate: 1.2, hurt: 1.15, music: 'sky', ground: '#f2d69e', patch: '#e9c98a', decor: ['ripple', 'cactus', 'stone', 'shrub', 'ripple'],
      spawn: [['ant', 0, 2.2], ['locust', 0, 1.6], ['antlion', 25, 1.1], ['scarab', 60, 1.1], ['spider', 100, 0.8], ['fly', 140, 1]], swarm: 'locust', elite: 'scarab', eliteName: 'Wielki Skarabeusz', boss: 'skorpion', warn: 'szarańczę i mrówkolwy: ich lejki wciągają w piasek' },
    // dark: night, only a circle of light round the hero (LIGHT); ice: the hero slides (ICE)
    { id: 'noc', name: 'Nocny las', saved: 'Nocny las obroniony!', mul: 1.75, rate: 1.15, hurt: 1.25, music: 'calm', ground: '#557f68', patch: '#4b745e', decor: ['nshroom', 'fern', 'moss', 'leaf', 'fern'], dark: true,
      spawn: [['ant', 0, 2], ['moth', 0, 2.2], ['cricket', 30, 1.1], ['glow', 60, 1], ['spider', 100, 0.8], ['mosq', 140, 1]], swarm: 'moth', elite: 'glow', eliteName: 'Wielki Świecący Żuk', boss: 'sowa', warn: 'ciemność: widać tylko oczy robaczków; łap świetliki, będzie jaśniej' },
    { id: 'zima', name: 'Zima', saved: 'Zima obroniona!', mul: 1.8, rate: 1.2, hurt: 1.15, music: 'water', ground: '#e4f0fa', patch: '#d0e4f5', decor: ['drift', 'twig', 'sparkle', 'drift', 'pebble'], ice: true, tint: '#4a5f9a',
      spawn: [['flea', 0, 2.4], ['gnat', 0, 1.6], ['icebug', 30, 1.1], ['beetle', 90, 0.9], ['spider', 130, 0.8], ['ant', 160, 1]], swarm: 'flea', elite: 'icebug', eliteName: 'Wielki Lodowy Żuk', boss: 'balwan', warn: 'lód: ślisko, hamuj wcześniej; pchły śnieżne i lodowe żuki' }
  ];

  // a sticker for every land and crown: 'k' + arena id + crown, e.g. 'klas2'
  function crownStickers() {
    var out = [];
    ARENAS.forEach(function (a) { CROWNS.forEach(function (C, i) { out.push({ id: 'k' + a.id + (i + 1), emoji: '👑', name: a.name + ': korona ' + (i + 1) }); }); });
    return out;
  }

  NG.register('obroncy', {
    meta: {
      name: 'Obrońcy łąki', price: '50 ★ za wyprawę', bg: '#cfeeb4', music: 'meadow',
      pic: '<rect x="0" y="58" width="120" height="14" fill="#8fd06b"/>' +
        '<g transform="translate(50 63) scale(1.45)" stroke="#1d2f6f" stroke-width="1.5" stroke-linejoin="round"><ellipse cx="-7" cy="-2" rx="4.5" ry="3" fill="#d9a877"/><ellipse cx="8" cy="-2" rx="4.5" ry="3" fill="#d9a877"/>' +
        '<path d="M-17 -3 L-22 -10 L-16 -11 L-20 -19 L-13 -17 L-14 -26 L-7 -21 L-5 -30 L0 -23 L5 -29 L7 -21 L13 -24 L12 -15 L13 -3 Z" fill="#8a5a33"/>' +
        '<path d="M3 -3 Q1 -18 12 -16 Q20 -13 25 -7 Q18 -2 3 -3 Z" fill="#f3d2a2"/><circle cx="25" cy="-7.5" r="2.2" fill="#1d2f6f" stroke="none"/><circle cx="14" cy="-10.5" r="1.8" fill="#1d2f6f" stroke="none"/></g>' +
        '<g fill="#8a5a33" stroke="#1d2f6f" stroke-width="1.2" stroke-linejoin="round"><path d="M88 34 l-11 3 l2.5 -3.5 l-1 -4 z"/><path d="M22 30 l9 6 l-1 -4.2 l3 -3 z"/></g>' +
        '<g stroke="#1d2f6f" stroke-width="1.5"><ellipse cx="97" cy="12" rx="3.2" ry="5.5" fill="#fff" transform="rotate(-20 97 12)"/><ellipse cx="103" cy="12" rx="3.2" ry="5.5" fill="#fff" transform="rotate(15 103 12)"/><ellipse cx="100" cy="22" rx="9" ry="7" fill="#f2c21d"/><path d="M97 16 v12 M102 16 v12" stroke-width="2.6"/>' +
        '<circle cx="10" cy="22" r="5" fill="#8a3f2c"/><circle cx="16.5" cy="23" r="3.6" fill="#a04c36"/><circle cx="23" cy="21" r="4.6" fill="#8a3f2c"/>' +
        '<circle cx="100" cy="50" r="5.5" fill="#55607a"/><circle cx="96" cy="48" r="2.4" fill="#e2533f"/></g>' +
        '<path d="M12 42 q6 8 0 12 q-6 -4 0 -12 z" fill="#58b6ee" stroke="#1d2f6f" stroke-width="1.5"/>'
    },
    medals: [
      { id: 'b300', stat: 'bugs', at: 300, tier: 1, text: '300 robaczków' },
      { id: 'b2500', stat: 'bugs', at: 2500, tier: 2, text: '2500 robaczków' },
      { id: 'e10', stat: 'evos', at: 10, tier: 2, text: '10 super-broni' },
      { id: 'all', stat: 'arenas', at: 3, tier: 2, text: 'Trzy krainy' },   // 'Wszystkie trzy krainy' before 2.64 (5 lands)
      { id: 'all5', stat: 'arenas', at: 5, tier: 2, text: 'Pięć krain' },   // 'Wszystkie krainy' in 2.64 (then 5 lands)
      { id: 'all7', stat: 'arenas', at: ARENAS.length, tier: 3, text: 'Wszystkie krainy' },
      { id: 'k27', stat: 'kinds', at: 27, tier: 2, text: '27 robaczków w albumie' },   // every album entry of v2.39
      { id: 'long3', stat: 'long', at: 180, tier: 3, text: '3 minuty dłużej' },
      { id: 'n300', stat: 'seeds', at: 300, tier: 1, text: '300 nasionek' },
      { id: 'ogrod', stat: 'talents', at: TAL_MAX, tier: 3, text: 'Cały ogród talentów' },
      { id: 'kr1', stat: 'crowns', at: 1, tier: 1, text: 'Pierwsza korona' },
      { id: 'kr5', stat: 'crowns', at: 5, tier: 2, text: '5 koron' },
      { id: 'kr9', stat: 'crowns', at: 9, tier: 2, text: '9 koron' },   // 'Wszystkie korony' before 2.64 (then 3 lands x 3)
      { id: 'kr15', stat: 'crowns', at: 15, tier: 2, text: '15 koron' },   // 'Wszystkie korony' in 2.64 (then 5 lands x 3)
      { id: 'kr21', stat: 'crowns', at: ARENAS.length * CROWNS.length, tier: 3, text: 'Wszystkie korony' }
    ],
    quests: [
      { id: 'bugs', stat: 'bugs', n: [100, 200], text: 'Przegoń {n} robaczków w Obrońcach łąki' },
      { id: 'mins', stat: 'mins', mode: 'max', n: [2, 3], text: 'Wytrzymaj {n} minuty w Obrońcach łąki' }
    ],
    stickers: [
      { id: 'kret', emoji: '🕳️', name: 'Wielki Kret przegoniony' },
      { id: 'dzik', emoji: '🐗', name: 'Dzik przegoniony' },
      { id: 'ropucha', emoji: '🐸', name: 'Ropucha przegoniona' },
      { id: 'gasienica', emoji: '🐛', name: 'Wielka Gąsienica przegoniona' },
      { id: 'skorpion', emoji: '🦂', name: 'Skorpion przegoniony' },
      { id: 'sowa', emoji: '🦉', name: 'Sowa przegoniona' },
      { id: 'balwan', emoji: '⛄', name: 'Bałwan z robaczków przegoniony' },
      { id: 'krolik', emoji: '🐰', name: 'Królik w drużynie' },
      { id: 'zolw', emoji: '🐢', name: 'Żółw w drużynie' },
      { id: 'wiewiorka', emoji: '🐿️', name: 'Wiewiórka w drużynie' },
      { id: 'lis', emoji: '🦊', name: 'Lis w drużynie' },
      { id: 'borsuk', emoji: '🦡', name: 'Borsuk w drużynie' },
      { id: 'chomik', emoji: '🐹', name: 'Chomik w drużynie' },
      { id: 'kot', emoji: '🐱', name: 'Kot w drużynie' },
      { id: 'lvl15', emoji: '💧', name: 'Poziom 15 w jednej wyprawie' },
      { id: 'super', emoji: '✨', name: 'Pierwsza super-broń' },
      { id: 'album', emoji: '📖', name: 'Pół albumu' },
      { id: 'talent', emoji: '🌱', name: 'Pierwszy talent z ogrodu' }
    ].concat(crownStickers()),

    mount: function (el, ctx) {
      var save = ctx.load({ hero: 'jezyk', arena: 0, won: {}, best: {}, runs: 0 });
      if (!save.won || typeof save.won !== 'object') save.won = {};
      if (!save.best || typeof save.best !== 'object') save.best = {};
      if (!save.long || typeof save.long !== 'object') save.long = {};
      if (!save.album || typeof save.album !== 'object') save.album = {};
      if (!save.open || typeof save.open !== 'object') save.open = {};   // heroes opened by a Zwierzątko pet (they stay open)
      if (!HB[save.hero]) save.hero = 'jezyk';
      // nasionka (2.57): the bank and the talent levels; an old save has neither
      save.seeds = Math.max(0, Math.floor(+save.seeds || 0));
      var tal0 = save.tal && typeof save.tal === 'object' ? save.tal : {};
      save.tal = {};
      TALENTS.forEach(function (t) { var L = clamp(Math.floor(+tal0[t.id] || 0), 0, t.cost.length); if (L) save.tal[t.id] = L; });
      save.arena = clamp(save.arena | 0, 0, ARENAS.length - 1);
      // korony (2.61): the best crown won and the chosen crown per land, the records per land and crown; an old save
      // has none (0 = no crown). A crown is only kept for a land that was won.
      var cr0 = save.crowns && typeof save.crowns === 'object' ? save.crowns : {}, ks0 = save.ksel && typeof save.ksel === 'object' ? save.ksel : {};
      var rec0 = save.crec && typeof save.crec === 'object' ? save.crec : {};
      save.crowns = {}; save.ksel = {}; save.crec = {};
      ARENAS.forEach(function (a) {
        if (!save.won[a.id]) return;
        var c = clamp(Math.floor(+cr0[a.id] || 0), 0, CROWNS.length), s = clamp(Math.floor(+ks0[a.id] || 0), 0, Math.min(CROWNS.length, c + 1));
        if (c) save.crowns[a.id] = c;
        if (s) save.ksel[a.id] = s;
        for (var i = 1; i <= CROWNS.length; i++) {
          var r = rec0[a.id + i];
          if (Array.isArray(r)) save.crec[a.id + i] = [Math.max(0, Math.floor(+r[0] || 0)), Math.max(0, Math.floor(+r[1] || 0))];
        }
      });
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      var css = document.createElement('style');
      css.textContent = [
        '.ob-ov{z-index:15;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(29,47,111,.32);overflow:auto}',
        '.ob-card{background:#fff;border:3px solid ' + INK + ';border-radius:22px;padding:16px 16px 18px;width:100%;max-width:620px;max-height:100%;overflow:auto;text-align:center;display:flex;flex-direction:column;gap:10px;box-shadow:0 6px 0 ' + INK + '}',
        '.ob-card h2{margin:0;font-weight:400;font-size:2rem;line-height:1}',
        '.ob-card p{margin:0;font-size:1.1rem}',
        '.ob-card .mut{color:#5a6690;font-size:1rem}',
        // the heroes: 3 x 3 on a phone, 5 + 4 (centred) in between, one row of 9 on a wide screen (the menu card grows)
        '.ob-heroes{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}',
        '.ob-hero{flex:0 0 calc((100% - 32px) / 5)}',
        '@media (max-width:560px){.ob-hero{flex-basis:calc((100% - 16px) / 3)}.ob-hero canvas{max-width:84px}}',
        '.ob-card.ob-menu{max-width:760px}',
        '@media (min-width:1180px){.ob-card.ob-menu{max-width:1240px}.ob-hero{flex-basis:calc((100% - 64px) / 9)}}',
        '@media (min-width:1800px){.ob-card.ob-menu{max-width:1720px}.ob-menu .ob-hero canvas{max-width:150px}.ob-menu .ob-hero b{font-size:1.5rem}.ob-menu .ob-hero small,.ob-menu .ob-hero .tr{font-size:1.05rem}.ob-menu .ob-hero .tr canvas{width:22px;height:22px}}',
        '.ob-hero{border:2.5px solid ' + INK + ';border-radius:16px;background:#f6f9ff;padding:6px 4px;display:flex;flex-direction:column;align-items:center;gap:2px;line-height:1.05;min-width:0}',
        '.ob-hero canvas{width:100%;max-width:100px;height:auto}',
        '.ob-hero b{font-weight:400;font-size:1.2rem}',
        '.ob-hero small{font-size:.86rem;color:#5a6690}',
        '.ob-hero .tr{display:flex;align-items:center;justify-content:center;gap:2px;font-size:.9rem;color:#8a6a10}',
        '.ob-hero .tr canvas{width:18px;height:18px;flex:none}',
        '.ob-hero.lock .tr canvas{filter:grayscale(1);opacity:.5}',
        '.ob-trait{display:flex;align-items:center;justify-content:center;gap:6px;font-size:1.05rem!important;color:#5a4a10}',
        '.ob-trait canvas{width:30px;height:30px;flex:none}',
        '.ob-hero.sel{background:#ffe9a8;box-shadow:0 3px 0 ' + INK + '}',
        '.ob-hero.lock{background:#eef1f7}.ob-hero.lock canvas{filter:grayscale(1);opacity:.45}',
        '.ob-ars{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}',
        '.ob-ar{border:2.5px solid ' + INK + ';border-radius:14px;background:#f6f9ff;padding:4px 12px;font-size:1.1rem;line-height:1.1}',
        '.ob-ar small{display:block;font-size:.82rem;color:#5a6690}',
        '.ob-ar.sel{background:#ffe9a8;box-shadow:0 3px 0 ' + INK + '}.ob-ar.lock{background:#eef1f7;color:#5a6690}',
        // korony: a land button with its small crown toggles under it
        '.ob-arw{display:flex;flex-direction:column;align-items:stretch;gap:5px}',
        '.ob-crs{display:flex;gap:6px;justify-content:center}',
        '.ob-cr{width:48px;height:36px;padding:0;border:2px solid ' + INK + ';border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 0 ' + INK + '}',
        '.ob-cr canvas{width:40px;height:24px}',
        '.ob-cr.on{background:#ffe9a8;box-shadow:0 2px 0 ' + INK + ',0 0 0 3px ' + GOLD + '}',
        '.ob-cr.lock{border-color:#9aa6c4;background:#eef1f7;box-shadow:none}.ob-cr.lock canvas{opacity:.55}',
        '.ob-kline{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px 6px;font-size:1rem;color:#7a3424}',
        '.ob-kline > canvas{width:37px;height:22px}',
        '.ob-kline .ob-chip{background:#fbe9e3}',
        '@media (min-width:1800px){.ob-cr{width:64px;height:40px;border-radius:12px}.ob-cr canvas{width:53px;height:32px}.ob-kline{font-size:1.2rem}.ob-ar{font-size:1.4rem;padding:6px 18px}.ob-ar small{font-size:1rem}}',
        '.ob-opts{display:flex;flex-direction:column;gap:8px}',
        '.ob-opt{display:grid;grid-template-columns:56px 1fr;gap:10px;align-items:center;text-align:left;border:2.5px solid ' + INK + ';border-radius:16px;background:#f6f9ff;padding:8px 12px;box-shadow:0 3px 0 ' + INK + ';line-height:1.1}',
        '.ob-opt:active{transform:translateY(2px);box-shadow:0 1px 0 ' + INK + '}',
        '.ob-opt canvas{width:56px;height:56px}',
        '.ob-opt b{font-weight:400;font-size:1.35rem}',
        '.ob-opt i{font-style:normal;font-size:.85rem;border-radius:8px;padding:0 6px;margin-left:6px;background:' + PURPLE + ';color:#fff;vertical-align:middle}',
        '.ob-opt i.new{background:' + RED + '}',
        '.ob-opt i.gold{background:' + GOLD + ';color:' + INK + ';margin:0 6px 0 0}',
        '.ob-opt.evo{background:#fff1b8;border-color:#9a6a00;box-shadow:0 3px 0 #9a6a00,0 0 0 3px #ffd23a}',
        '.ob-opt small{display:flex;flex-wrap:wrap;align-items:center;gap:2px;margin-top:2px;font-size:.9rem;color:#8a6a10}',
        '.ob-opt small canvas{width:20px;height:20px}',
        '.ob-opt span.say{display:block;font-size:1.02rem;color:#5a6690}',
        '.ob-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}',
        '.ob-pairs{display:flex;flex-direction:column;align-items:center;gap:4px}',
        '.ob-pairs span{display:flex;align-items:center;gap:3px;font-size:1rem;border:2px solid #c9d3e3;border-radius:10px;padding:1px 8px 1px 3px}',
        '.ob-pairs span.ready{border-color:' + GOLD + ';background:#fff1b8}',
        '.ob-pairs b{font-weight:400;margin-left:2px}',
        '.ob-pairs canvas{width:26px;height:26px}.ob-pairs canvas.dim{filter:grayscale(1);opacity:.4}',
        '.ob-card.ob-small{max-width:400px}.ob-card.ob-wide{max-width:780px}',
        '.ob-sec{font-size:1.25rem!important;text-align:left;margin-top:4px!important}',
        '.ob-alb{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
        '@media (min-width:640px){.ob-alb{grid-template-columns:repeat(6,1fr)}}',
        '.ob-ab{border:2.5px solid ' + INK + ';border-radius:14px;background:#f6f9ff;padding:4px 2px 6px;display:flex;flex-direction:column;align-items:center;line-height:1.05;min-width:0}',
        '.ob-ab canvas{width:72px;height:56px}',
        '.ob-ab b{font-weight:400;font-size:1.08rem}',
        '.ob-ab small{font-size:.82rem;color:#5a6690}',
        '.ob-ab i{font-style:normal;font-size:.92rem;color:' + PURPLE + '}',
        '.ob-ab.t2{background:#e4effc}.ob-ab.t3{background:#fde6e1}.ob-ab.elite{background:#fff1b8}.ob-ab.boss{background:#eee6fb}',
        '.ob-ab.unk{background:#eef1f7;border-style:dashed;border-color:#9aa6c4}.ob-ab.unk b{color:#5a6690;font-size:1.3rem}',
        // the numbers: small chips with an icon ("Obrażenia 8 -> 12"), the new value in green
        '.ob-chips{display:flex;flex-wrap:wrap;gap:3px 5px;margin-top:3px}',
        '.ob-chip{display:inline-flex;align-items:center;gap:2px;font-size:.92rem;line-height:1.3;color:#33406e;background:#eaf0fb;border-radius:9px;padding:0 7px 0 2px;white-space:nowrap}',
        '.ob-chip canvas{width:17px;height:17px;flex:none}',
        '.ob-chip strong{font-weight:400;color:#1f7a35}',
        '.ob-opt.evo .ob-chip{background:#fff8d6}',
        // hero cards: health, speed and the first weapon; the trait's number
        '.ob-hero .hst{display:flex;justify-content:center;align-items:center;gap:1px 5px;flex-wrap:wrap;font-size:.84rem;color:#33406e}',
        '.ob-hero .hst span{display:inline-flex;align-items:center;gap:1px}',
        '.ob-hero .hst canvas{width:16px;height:16px;flex:none}',
        '.ob-hero .trn{font-size:.8rem;color:#8a6a10}',
        '.ob-hero.lock .hst canvas{filter:grayscale(1);opacity:.5}',
        '@media (min-width:1800px){.ob-menu .ob-hero .hst,.ob-menu .ob-hero .trn{font-size:1rem}.ob-menu .ob-hero .hst canvas{width:20px;height:20px}}',
        // the pause screen's numbers
        '.ob-stats{display:flex;flex-direction:column;gap:6px;text-align:left}',
        '.ob-st{display:grid;grid-template-columns:30px 1fr;gap:6px;align-items:center;border:2px solid #c9d3e3;border-radius:12px;padding:3px 8px 4px 4px}',
        '.ob-st canvas.big{width:30px;height:30px}',
        '.ob-st b{font-weight:400;font-size:1.08rem}',
        '.ob-st small{color:#5a6690;font-size:.9rem;margin-left:4px}',
        '.ob-st.gold{border-color:' + GOLD + ';background:#fffaf0}',
        '.ob-st .ob-chips{margin-top:1px}',
        '.ob-st .sub2{color:#5a6690;font-size:.9rem;line-height:1.1}',
        '@media (max-width:560px){.ob-hero .hst span.w{display:none}}',
        '@media (min-width:900px){.ob-stats{display:grid;grid-template-columns:1fr 1fr}.ob-stats .wide{grid-column:1 / -1}}',
        '.ob-card.ob-pause{max-width:780px}',
        '@media (min-width:1500px){.ob-card.ob-pause{max-width:1100px}.ob-stats{grid-template-columns:1fr 1fr 1fr}}',
        '@media (min-width:1800px){.ob-card.ob-pause{max-width:1500px}.ob-pause h2{font-size:2.5rem}.ob-pause .ob-chip{font-size:1.12rem}.ob-pause .ob-chip canvas{width:22px;height:22px}' +
          '.ob-st{grid-template-columns:40px 1fr}.ob-st canvas.big{width:40px;height:40px}.ob-st b{font-size:1.35rem}.ob-st small,.ob-st .sub2{font-size:1.05rem}.ob-pause .ob-sec{font-size:1.5rem!important}}',
        // the seeds and the talent garden
        '.ob-seedline{display:flex;align-items:center;justify-content:center;gap:6px;font-size:1.25rem!important}',
        '.ob-seedline canvas{width:30px;height:30px}',
        '.ob-gbtn{display:inline-flex;align-items:center;gap:4px}',
        '.ob-gbtn canvas{width:24px;height:24px}',
        '.ob-gbtn i{font-style:normal;font-size:.85rem;background:' + RED + ';color:#fff;border-radius:8px;padding:0 6px;margin-left:2px}',
        '@media (min-width:1800px){.ob-menu .ob-chip{font-size:1.1rem}.ob-menu .ob-chip canvas{width:22px;height:22px}.ob-menu .ob-gbtn canvas{width:30px;height:30px}}',
        '.ob-tal{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}',
        '@media (min-width:640px){.ob-tal{grid-template-columns:repeat(4,1fr)}}',
        '.ob-card.ob-garden{max-width:820px}',
        '@media (min-width:1180px){.ob-card.ob-garden{max-width:1240px}.ob-tal{grid-template-columns:repeat(7,1fr)}}',
        '.ob-tc{border:2.5px solid ' + INK + ';border-radius:16px;background:#f3faee;padding:6px 6px 8px;display:flex;flex-direction:column;align-items:center;gap:3px;line-height:1.1;min-width:0}',
        '.ob-tc.max{background:#fff1b8}',
        '.ob-tc canvas.pic{width:100%;max-width:96px;height:auto}',
        '.ob-tc b{font-weight:400;font-size:1.15rem}',
        '.ob-tc .fx{font-size:.9rem;color:#33406e}.ob-tc .fx strong{font-weight:400;color:#1f7a35}',
        '.ob-tc .per{font-size:.8rem;color:#5a6690}',
        '.ob-pips{display:flex;gap:3px}.ob-pips i{width:11px;height:11px;border-radius:50%;border:2px solid ' + INK + ';background:#fff}.ob-pips i.on{background:#5fb04a}',
        '.ob-tc button{display:inline-flex;align-items:center;gap:3px;font-size:1.05rem;padding:3px 10px;border-radius:12px;border:2.5px solid ' + INK + ';background:#ffd23a;color:#2a1d00;box-shadow:0 3px 0 ' + INK + ';margin-top:2px}',
        '.ob-tc button canvas{width:20px;height:20px}',
        '.ob-tc button[disabled]{background:#e6e9f2;color:#5a6690;box-shadow:none}',
        '.ob-tc button.poor{background:#fff;color:#5a6690}',
        '.ob-garden > .ng-btn{align-self:center;min-width:220px}',
        // a wide screen: bigger pots and letters (after the rules above, so they win)
        '@media (min-width:1800px){.ob-card.ob-garden{max-width:1720px;padding:22px 26px 26px}.ob-garden h2{font-size:2.6rem}.ob-garden p{font-size:1.35rem}.ob-garden .mut{font-size:1.15rem}' +
          '.ob-tc{padding:10px 8px 12px;gap:5px}.ob-tc canvas.pic{max-width:160px}.ob-tc b{font-size:1.55rem}.ob-tc .fx{font-size:1.25rem}.ob-tc .per{font-size:1.05rem}' +
          '.ob-pips i{width:15px;height:15px}.ob-tc button{font-size:1.35rem;padding:5px 14px}.ob-tc button canvas{width:26px;height:26px}.ob-seedline{font-size:1.6rem!important}.ob-seedline canvas{width:40px!important;height:40px!important}}'
      ].join('\n');
      el.appendChild(css);

      var cv = document.createElement('canvas');
      el.appendChild(cv);
      var g = cv.getContext('2d');
      var Wd = 1, Hd = 1, DPR = 1, S = 1, LW = 420, LH = 700;
      function resize() {
        var r = el.getBoundingClientRect();
        Wd = Math.max(1, r.width); Hd = Math.max(1, r.height);
        DPR = Math.min(3, window.devicePixelRatio || 1);
        cv.width = Math.round(Wd * DPR); cv.height = Math.round(Hd * DPR);
        S = clamp(Math.sqrt(Wd * Hd / (420 * 700)), 0.6, 4);
        LW = Wd / S; LH = Hd / S;
        if (!raf) draw();
      }

      // ---------- state ----------
      var state = 'menu';      // menu | run | choose | pause | down | win | stay ("Zostań dłużej" card) | over
      var R = null;            // current run
      var clock = 0, idleX = 0;
      var overlay = null, panel = null, opts = null;
      var god = false, timeScale = 1, dbgMove = null;   // test hooks only
      var keys = {}, joy = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
      var sfxAt = {};
      function sfx(name, gap) {
        var now = performance.now();
        if (gap && sfxAt[name] && now - sfxAt[name] < gap) return;
        sfxAt[name] = now; ctx.sfx(name);
      }

      // open: no need, or its play stat is reached, or (h.pet) the child has such a pet in Zwierzątko (then it stays open)
      function heroOpen(h) { return !h.need || ctx.getStat(h.need.stat) >= h.need.at || !!save.open[h.id] || petOpen(h); }
      function petOpen(h) { return !!h.pet && !!ownPet(h, mine); }
      // the heroes drawn as the child's own Zwierzątko pets (re-read every time the menu opens)
      var looks = {}, mine = [];
      function readLooks() {
        var A = petArt(); mine = [];
        if (A && A.pets) { try { mine = A.pets() || []; } catch (e) { mine = []; } }
        HEROES.forEach(function (h) { looks[h.id] = heroLook(h, mine); });
      }
      // a pet of the child's joins the team: remembered in save.open, its sticker, a toast once
      function petsJoin() {
        var met = HEROES.filter(function (h) { return h.pet && !save.open[h.id] && petOpen(h); });
        if (!met.length) return;
        met.forEach(function (h) { save.open[h.id] = true; ctx.sticker(h.id); });
        ctx.save(save);
        ctx.toast(met.map(heroName).join(', ') + ' ze Zwierzątek ' + (met.length > 1 ? 'dołączają' : 'dołącza') + ' do drużyny!');
      }
      readLooks();
      function heroName(h) { var L = looks[h.id]; return L ? L.name : h.name; }
      function heroFem(h) { var L = looks[h.id]; return L ? L.fem : !!h.fem; }
      function arenaOpen(i) { return i === 0 || !!save.won[ARENAS[i - 1].id]; }
      function wonCount() { return ARENAS.filter(function (a) { return save.won[a.id]; }).length; }
      // korony: crown c of land i can be chosen once the land is won and crown c - 1 was won there
      function crownBest(i) { return save.crowns[ARENAS[i].id] || 0; }
      function crownOpen(i, c) { return c >= 1 && c <= CROWNS.length && !!save.won[ARENAS[i].id] && c <= crownBest(i) + 1; }
      function crownSel(i) { var c = save.ksel[ARENAS[i].id] || 0; return crownOpen(i, c) ? c : 0; }
      function crownTotal() { var n = 0; ARENAS.forEach(function (a) { n += save.crowns[a.id] || 0; }); return n; }
      // the menu toggle: tap a crown to choose it, tap it again for a normal run; false when it is locked
      function pickCrown(i, c) {
        if (c && !crownOpen(i, c)) return false;
        var id = ARENAS[i].id;
        if (!c || crownSel(i) === c) delete save.ksel[id]; else save.ksel[id] = c;
        save.arena = i; ctx.save(save);
        return true;
      }

      function newRun(hero, arena, crown) {
        var K = crownK(crown, arena);
        R = {
          // korony: crown (0 = none), K its numbers, eliteAt the crowned bugs' seconds, haz / hazT / hazSlow the crown-3
          // twist on the ground, blog how often each new boss attack came (tests), kPaid / kBonus the crown's seeds
          crown: crown || 0, K: K, eliteAt: ELITE_AT.concat(K.elite).sort(function (a, b) { return a - b; }),
          haz: [], hazT: TWISTS[arena.id] && K.twist ? TWISTS[arena.id].from : Infinity, hazSlow: 1, hazSaid: false, stingT: 0, mounds: [],
          blog: { mound2: 0, double: 0, splash: 0, haz: 0, sting: 0, slowed: 0, hatched: 0, hairs: 0, triple: 0, pits: 0, inPit: 0, storm: 0, silk: 0, flies: 0, hoot: 0, swoop: 0, feathers: 0, snowballs: 0, snowHit: 0, split: 0 }, kPaid: false, kBonus: 0, kNew: false,
          // Ogródek: obs = the garden things per square (made when first needed), obsSalt = this run's garden;
          // Pustynia: funnels, storm (crown 3); driftX / driftY = the pull and wind on the hero, funSlow, silk (s left)
          obs: {}, obsSalt: (Math.random() * 1e6) | 0, funnels: [], storm: null, driftX: 0, driftY: 0, funSlow: 1, silk: 0,
          // Nocny las: lightR = the light's radius now, boostT = s of a caught firefly left, scare = s of Sowa's hoot left,
          // dimT = s since the last firefly (crown 3), flies = the wild fireflies, flyT = s to the next one;
          // Zima: vx / vy = the hero's sliding speed, snow = Bałwan's snowballs in the air
          lightR: LIGHT.r, boostT: 0, scare: 0, dimT: 0, dimK: 1, flies: [], flyT: 1.5, vx: 0, vy: 0, snow: [],
          hero: hero, look: looks[hero.id], arena: arena, t: 0, x: 0, y: 0, hp: hero.hp, maxHp: hero.hp, face: 1, ax: 1, ay: 0, walk: 0, moving: false, inv: 0, ouch: 0,
          lvl: 1, xp: 0, need: needFor(1), kills: 0, ups: {}, order: [], cd: {}, orbA: 0,
          en: [], shots: [], eshots: [], gems: [], drops: [], fx: [], lobs: [], zones: [], seen: {},
          spawnAcc: 0, swarmT: 40, eliteIdx: 0, boss: null, bossCame: false, pending: [], shake: 0, nextId: 1,
          banner: null, endT: 0, won: false, ended: false, rerolls: REROLLS, evos: 0,
          ev: null, evT: rnd(EVENT_EVERY[0], EVENT_EVERY[1]), evLast: null, ladies: [], ladyN: 0, freeze: 0, wave: null,
          long: false, longT0: 0, eliteT: 0, firstWin: false,
          alb: {}, kc: 0, ec: 0, wonC: false, fresh: [],   // album counts not saved yet; kills / evos already saved; win saved
          spray: 0, sprayA: 0, millA: 0, traba: null, inPond: false,
          // the hero's trait: trN = how many times it worked; shell / dash = seconds left, shellCd = the shell's wait,
          // holeT = seconds to the next hole, cheekN / cheekXp = drops and dew in the cheeks, lifeUsed = 9 żyć spent
          tr: hero.tr, trN: 0, trC: 0, shell: 0, shellCd: 0, dash: 0, dashQ: false, holeT: HOLE.every, cheekN: 0, cheekXp: 0, lifeUsed: false, dodgeNext: false, why: null,
          dmgMul: 1, cdMul: 1, spd: hero.spd, pick: PICK, pick0: PICK, armor: 0, regen: 0,
          // talents (copied from the save, so buying in the menu never changes a run), seeds picked up (sc: already saved),
          // magT: the start magnet pulls dew until this second
          tal: JSON.parse(JSON.stringify(save.tal)), seeds: 0, sc: 0, seedsEnd: 0, magT: 0
        };
        R.rerolls += talLv('karty') * TB.karty.per;
        R.magT = talLv('magnes') * TB.magnes.per;
        addUp(hero.w);
        R.hp = R.maxHp;
        if (talLv('start')) { R.lvl = 2; R.need = needFor(2); R.pending.push('lvl'); }   // Startowa karta: a card before the first step
      }
      function talLv(id) { return (R && R.tal[id]) || 0; }
      function upLv(id) { return R.ups[id] || 0; }
      function addUp(id) {
        if (id === 'jagoda') { R.hp = Math.min(R.maxHp, R.hp + BERRY_HP); return; }
        if (UPS[id].evo) { evolve(id); return; }
        if (!R.ups[id]) { R.ups[id] = 0; R.order.push(id); R.cd[id] = 0.3; }
        R.ups[id]++;
        if (id === 'serce') R.hp += HELP.serce;
        recalc();
        R.hp = Math.min(R.hp, R.maxHp);
      }
      // the helpers (HELP per level) and the talents (TALENTS per level, on top)
      function recalc() {
        R.dmgMul = (1 + HELP.sila * upLv('sila')) * (1 + TB.sila.per * talLv('sila'));
        R.cdMul = 1 - HELP.budzik * upLv('budzik');
        R.spd = R.hero.spd * (1 + HELP.lapki * upLv('lapki')) * (1 + TB.bieg.per * talLv('bieg'));
        R.maxHp = Math.round((R.hero.hp + HELP.serce * upLv('serce')) * (1 + TB.zdrowie.per * talLv('zdrowie')));
        R.pick0 = PICK + HELP.magnes * upLv('magnes');   // without the hero's own bonus (Zbieraczka counts the dew past it)
        R.pick = R.pick0 * (R.hero.mag || 1);
        R.armor = HELP.skorka * upLv('skorka');
        R.regen = HELP.jagodki * upLv('jagodki');
        if (upLv('karuzela')) { R.pick += EVO.zoledzie.pick; R.pick0 += EVO.zoledzie.pick; }
      }
      // the super-weapon takes the weapon's place in R.order (and on the HUD)
      function evolve(id) {
        var from = UPS[id].evo, k = R.order.indexOf(from);
        if (k < 0) R.order.push(id); else R.order[k] = id;
        delete R.ups[from]; delete R.cd[from];
        R.ups[id] = 1; R.cd[id] = 0.3; R.evos++;
        recalc();
        banner(UPS[id].n + '!', 2.4, GOLD);
        fx({ k: 'ring', x: R.x, y: R.y, d: 0.7, r: 130, col: GOLD });
      }
      // super-weapons that can be taken now: the weapon at level 5 and its helper
      function evoReady() {
        return Object.keys(EVO).filter(function (w) { return upLv(w) >= MAX_LV && upLv(EVO[w].need) >= 1 && !upLv(EVO[w].id); }).map(function (w) { return EVO[w].id; });
      }
      function weaponCount() { return R.order.filter(function (id) { return UPS[id].w; }).length; }
      function wv(id, key) { return W[id][key][upLv(id) - 1]; }

      // ---------- Ogródek: the things on the ground (OBST) ----------
      // the thing in square (ix, iy), as a list (empty or one), made once per run from cellRnd and the run's salt
      function obstCell(ix, iy) {
        var key = ix + ',' + iy, c = R.obs[key];
        if (c) return c;
        c = R.obs[key] = [];
        var sx = ix + R.obsSalt, sy = iy - R.obsSalt * 3;
        function q(k) { return cellRnd(sx, sy, 40 + k); }
        if (q(0) > OBST.p) return c;
        var C = OBST.cell, m = OBST.edge, room = C - 2 * m, r = q(1), k, w, h, n = 1;
        if (r < 0.46) { k = 'bed'; if (q(2) < 0.3) { w = 54 + q(3) * 8; h = 104 + q(4) * 60; } else { w = 104 + q(3) * 62; h = 48 + q(4) * 14; } }
        else if (r < 0.72) { k = 'box'; n = q(2) < 0.5 ? 1 : 2; w = 40 * n; h = 36; }
        else if (q(2) < 0.4) { k = 'hedge'; w = 26; h = 100 + q(3) * 66; }   // into the screen: a hedge (a fence reads badly that way)
        else { k = 'fence'; w = 104 + q(3) * 66; h = 14; }
        w = Math.min(w, room); h = Math.min(h, room);
        var x = ix * C + m + w / 2 + q(5) * (room - w), y = iy * C + m + h / 2 + q(6) * (room - h);
        var b = { k: k, x: x, y: y, w: w, h: h, n: n, pk: (q(7) * 3) | 0, ix: sx, iy: sy };
        if (rectDist(b, 0, 0) < OBST.clear) return c;   // the start stays clear
        c.push(b);
        return c;
      }
      function rectDist(b, x, y) { var dx = Math.max(Math.abs(x - b.x) - b.w / 2, 0), dy = Math.max(Math.abs(y - b.y) - b.h / 2, 0); return Math.hypot(dx, dy); }
      // the things near (x, y) within r: the own square (things keep `edge` from its sides), all 9 for a big r
      function obstNear(x, y, r) {
        var C = OBST.cell, ix = Math.floor(x / C), iy = Math.floor(y / C), out = [], i, j;
        if (r < OBST.edge - 2) return obstCell(ix, iy);
        for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) out = out.concat(obstCell(ix + i, iy + j));
        return out;
      }
      // push a footprint (o.x, o.y + oy, radius r) out of the garden things; returns the push normal { x, y, b } or null
      function pushOut(o, r, oy) {
        if (!R.arena.obst) return null;
        oy = oy || 0;
        var list = obstNear(o.x, o.y + oy, r), hit = null, i;
        for (i = 0; i < list.length; i++) {
          var b = list[i], hx = b.w / 2, hy = b.h / 2, dx = o.x - b.x, dy = o.y + oy - b.y;
          var qx = dx - clamp(dx, -hx, hx), qy = dy - clamp(dy, -hy, hy), q2 = qx * qx + qy * qy;
          if (q2 >= r * r) continue;
          if (q2 > 1e-6) { var q = Math.sqrt(q2); o.x += qx / q * (r - q); o.y += qy / q * (r - q); hit = { x: qx / q, y: qy / q, b: b }; }
          else if (hx - Math.abs(dx) < hy - Math.abs(dy)) { var sx = dx >= 0 ? 1 : -1; o.x = b.x + sx * (hx + r); hit = { x: sx, y: 0, b: b }; }
          else { var sy = dy >= 0 ? 1 : -1; o.y = b.y + sy * (hy + r) - oy; hit = { x: 0, y: sy, b: b }; }
        }
        return hit;
      }
      // true when a circle at (x, y) touches a garden thing (the bots' look-ahead)
      function obstAt(x, y, r) {
        if (!R || !R.arena.obst) return false;
        var list = obstNear(x, y, r);
        for (var i = 0; i < list.length; i++) if (rectDist(list[i], x, y) < r) return true;
        return false;
      }
      // the things on the screen (drawing)
      function obstSeen(cx, cy, w, h) {
        var C = OBST.cell, out = [], ix, iy;
        for (iy = Math.floor((cy - 40) / C); iy <= Math.floor((cy + h + 60) / C); iy++)
          for (ix = Math.floor((cx - 20) / C); ix <= Math.floor((cx + w + 20) / C); ix++) out = out.concat(obstCell(ix, iy));
        return out;
      }
      // a walking bug against the garden things: pushed out at its feet; if it ran straight into one, it walks round
      // it for a moment towards the nearer end (det = the way along the side)
      function bugObst(e, vx, vy) {
        var n = pushOut(e, e.r, e.r * 0.6);
        if (!n) return false;
        var tx = -n.y, ty = n.x, v = Math.hypot(vx, vy) || 1, along = (vx * tx + vy * ty) / v;
        if (!e.det || e.det.b !== n.b) {
          var s = Math.abs(along) > 0.35 ? (along > 0 ? 1 : -1) : ((e.x - n.b.x) * tx + (e.y - n.b.y) * ty >= 0 ? 1 : -1);
          e.det = { b: n.b, tx: tx * s, ty: ty * s, t: 0.6 };
        } else e.det.t = 0.6;
        return true;
      }

      // ---------- spawning ----------
      function viewHalf() { return [Math.min(LW / 2 + 36, 360), Math.min(LH / 2 + 36, 360)]; }
      function spawnPos() {
        var v = viewHalf(), s = (Math.random() * 4) | 0, u = Math.random() * 2 - 1;
        return s === 0 ? [R.x + u * v[0], R.y - v[1]] : s === 1 ? [R.x + u * v[0], R.y + v[1]] : s === 2 ? [R.x - v[0], R.y + u * v[1]] : [R.x + v[0], R.y + u * v[1]];
      }
      function extra() { return R.long ? R.t - R.longT0 : 0; }   // seconds of "Zostań dłużej"
      function longF(k) { return Math.pow(1 + k, extra() / 60); }   // extra-time growth (1 outside it)
      function longSpd() { return Math.min(LONG_SPD_MAX, longF(LONG_SPD)); }
      function hpMul() { return (1 + Math.min(R.t, RUN_T) / RUN_T * 0.9) * R.arena.mul * R.K.hp * longF(LONG_HP); }
      // blue from the second minute, red in the second half; more of them in the later lands
      function rollTier() {
        var f = Math.min(R.t, RUN_T) / RUN_T, ai = ARENAS.indexOf(R.arena), q = Math.random();
        var p3 = f > 0.5 ? (f - 0.5) * 0.2 + ai * 0.03 : 0, p2 = f > 0.2 ? (f - 0.2) * 0.375 + ai * 0.06 : 0;
        p2 += R.K.t2 * Math.min(1, f * 2.5); p3 += R.K.t3 * clamp((f - 0.2) * 1.25, 0, 1);   // korony: more of them, sooner
        if (R.long) { p3 = LONG_RED[0] + (LONG_RED[1] - LONG_RED[0]) * Math.min(1, extra() / 240); p2 = 1 - LONG_PLAIN - p3; }
        var tier = q < p3 ? 3 : q < p3 + p2 ? 2 : 1;
        if (tier > 1 && !R.seen[tier]) { R.seen[tier] = true; banner(tier === 2 ? 'Niebieskie są silniejsze!' : 'Czerwone są najsilniejsze!', 2.2); }
        return tier;
      }
      function makeEnemy(kind, x, y, tier) {
        var d = EN[kind];
        var e = { id: R.nextId++, kind: kind, d: d, x: x, y: y, r: d.r, hp: d.hp * hpMul(), spd: d.spd * rnd(0.9, 1.1), dmg: d.dmg, xp: d.xp, kb: d.kb,
          kx: 0, ky: 0, flash: 0, born: 0, face: 1, t: rnd(0, 10), ai: d.ai || null, st: 'go', stT: 0, cd: rnd(1, 2.5), orb: 0, sc: 1, tier: tier > 1 ? tier : 1 };
        if (tier > 1) { var T = TIERS[tier]; e.c = T.c; e.hp *= T.hp; e.dmg *= T.dmg; e.xp *= T.xp; e.sc = T.sc; e.r *= T.sc; e.spd *= 1.08; }
        e.maxHp = e.hp;
        if (!d.air) pushOut(e, e.r, e.r * 0.6);   // Ogródek: never inside a garden thing
        R.en.push(e);
        return e;
      }
      function pickKind() {
        var list = R.arena.spawn.filter(function (s) { return R.t >= s[1]; }), sum = 0;
        list.forEach(function (s) { sum += s[2]; });
        var x = Math.random() * sum;
        for (var i = 0; i < list.length; i++) { x -= list[i][2]; if (x <= 0) return list[i][0]; }
        return list[0][0];
      }
      function spawnStep(dt) {
        var rate = (1.3 + Math.min(R.t, RUN_T) / RUN_T * 5.2) * R.arena.rate * R.K.rate * (R.long ? 1 + extra() / LONG_MORE : R.bossCame ? 0.45 : 1);
        R.spawnAcc += rate * dt;
        while (R.spawnAcc >= 1) {
          R.spawnAcc -= 1;
          if (R.en.length >= MAX_ENEMIES) continue;
          var p = spawnPos(); makeEnemy(pickKind(), p[0], p[1], rollTier());
        }
        // a ring of fast ones from every side
        if (R.t >= R.swarmT && (!R.bossCame || R.long)) {
          R.swarmT += 50;
          var n = Math.min(22, 10 + Math.floor(R.t / 30)), v = viewHalf(), rad = Math.min(Math.max(v[0], v[1]), 330), a0 = Math.random() * TAU;
          for (var i = 0; i < n && R.en.length < MAX_ENEMIES + 20; i++) makeEnemy(R.arena.swarm, R.x + Math.cos(a0 + i / n * TAU) * rad, R.y + Math.sin(a0 + i / n * TAU) * rad, R.long ? 2 : 1);
          banner('Uwaga, chmara!', 1.6);
        }
        // big bugs with a crown: at ELITE_AT (and the crown's extra ones), in the extra time every LONG_ELITE seconds;
        // the 4th one before the boss (a crown's) is as strong as the 3rd
        if (R.long ? R.t >= R.eliteT : R.eliteIdx < R.eliteAt.length && R.t >= R.eliteAt[R.eliteIdx]) {
          var p2 = spawnPos(), e = makeEnemy(R.arena.elite, p2[0], p2[1]);
          e.elite = true; e.sc = 1.9; e.r *= 1.9; e.hp = e.maxHp = 170 * R.arena.mul * R.K.hp * (1 + (R.long ? R.eliteIdx : Math.min(R.eliteIdx, 2)) * 0.8) * longF(LONG_HP); e.dmg *= 1.4; e.spd *= 1.15; e.xp = 25; e.kb = 0.15;
          R.eliteIdx++;
          if (R.long) R.eliteT += LONG_ELITE;
          banner('Idzie ' + R.arena.eliteName + '!', 2);
          sfx('open');
        }
        if (!R.bossCame && R.t >= RUN_T) {
          R.bossCame = true;
          var b = BOSS[R.arena.boss], p3 = spawnPos();
          var supersHeld = R.order.filter(function (id) { return UPS[id].evo; }).length;
          var be = { id: R.nextId++, kind: R.arena.boss, d: b, boss: true, x: p3[0], y: p3[1], r: b.r, hp: b.hp * R.arena.mul * R.K.bossHp * (1 + BOSS_EVO * Math.min(BOSS_EVO_MAX, supersHeld)), spd: b.spd * R.K.bossSpd, dmg: b.dmg, xp: 0, kb: 0,
            kx: 0, ky: 0, flash: 0, born: 0, face: 1, t: 0, st: 'walk', stT: 4, cd: 0, orb: 0, sc: b.sc || 1, dx: 1, dy: 0, h: 0 };
          be.maxHp = be.hp;
          pushOut(be, be.r, be.r * 0.6);
          R.en.push(be); R.boss = be;
          if (b.segs) catBody(be, b);
          banner(b.name + '!', 2.6);
          sfx('lose');
        }
      }
      function banner(text, dur, col) { R.banner = { text: text, t: 0, d: dur, col: col || RED }; }

      // ---------- fighting ----------
      function fx(o) { o.t = 0; R.fx.push(o); if (R.fx.length > 160) R.fx.shift(); }
      // Wielka Gąsienica: a hit on a body segment hurts the head (the boss); all its parts together take one hit of the
      // same size per step, as one big bug would (a tornado or a stomp over the whole body counts once)
      function part(e) { return e.seg ? e.head : e; }
      function hurt(e, dmg, ux, uy, kb) {
        if (e.seg) { if (e.head.dead) return; e.flash = 0.12; e = e.head; kb = 0; }
        if (e.invuln || e.born < BORN || e.dead) return;
        if (e.segs) { if (e.hitAt !== R.t) { e.hitAt = R.t; e.hitSet = {}; } if (e.hitSet[dmg]) return; e.hitSet[dmg] = 1; }
        e.hp -= dmg * R.dmgMul; e.flash = 0.12;
        if (kb && e.kb) { var kk = kb * e.kb / longSpd(); e.kx += ux * kk; e.ky += uy * kk; }
        if (e.hp <= 0) kill(e);
      }
      function kill(e) {
        if (e.dead) return;
        e.dead = true; R.kills++; albumAdd(e);
        fx({ k: 'puff', x: e.x, y: e.y, d: 0.35, r: e.r });
        sfx('pop', 70);
        if (e.boss) {
          if (e.segs) e.segs.forEach(function (sg) { sg.dead = true; fx({ k: 'puff', x: sg.x, y: sg.y, d: 0.45, r: sg.r }); });
          R.funnels = []; R.storm = null; R.snow = [];
          R.boss = null; R.mounds = []; R.won = true; R.winT = R.t; R.firstWin = !save.won[R.arena.id]; state = 'win'; R.endT = 0; sfx('win');
          R.seeds += SEED.boss; seedBurst(e.x, e.y, SEED.boss);   // the boss's seeds count at once (the run stops here)
          return;
        }
        dropGem(e.x, e.y, e.xp);
        if (e.elite) {
          R.drops.push({ k: 'gift', x: e.x, y: e.y, t: 0 });
          for (var si = 0; si < SEED.elite; si++) { var sa = si * TAU / SEED.elite + Math.random(); R.drops.push({ k: 'seed', x: e.x + Math.cos(sa) * 22, y: e.y + Math.sin(sa) * 16, t: rnd(0, 2) }); }
        } else {
          // Szczęściarz: berries and magnets LUCK.k times as often (the extra ones count for the trait), and presents;
          // the Szczęście talent: berries more often for everybody (not counted for the trait)
          var lk = R.tr === 'szczesciarz' ? LUCK.k : 1, q = Math.random(), qb0 = DROP_BERRY * (1 + TB.szczescie.per * talLv('szczescie')), qb = qb0 * lk, qm = qb + DROP_MAGNET * lk;
          if (q < qb) { if (q < qb0) R.drops.push({ k: 'berry', x: e.x, y: e.y, t: 0 }); else luckyDrop('berry', e.x, e.y); }
          else if (q < qm) { if (q < qb + DROP_MAGNET) R.drops.push({ k: 'magnet', x: e.x, y: e.y, t: 0 }); else luckyDrop('magnet', e.x, e.y); }
          else if (lk > 1 && Math.random() < LUCK.gift) luckyDrop('gift', e.x, e.y);
          if (Math.random() < SEED.drop) R.drops.push({ k: 'seed', x: e.x, y: e.y, t: 0 });
        }
      }
      // seeds that fly to the hero only to show them (already counted)
      function seedBurst(x, y, n) {
        for (var i = 0; i < n; i++) { var a = i * TAU / n; R.drops.push({ k: 'seed', deco: true, x: x + Math.cos(a) * 26, y: y + Math.sin(a) * 20, t: 0, pull: true, sp: -200 - i * 25 }); }
        fx({ k: 'text', x: x, y: y - 50, d: 1.6, s: '+' + n + ' ' + seedWord(n), col: '#8a5a1e' });
      }
      // the run's own album counts (saved in commit)
      function albumAdd(e) {
        var key = e.boss ? 'boss:' + e.kind : e.elite ? 'elite:' + e.kind : e.kind;
        if (e.boss || e.elite) { R.alb[key] = (R.alb[key] || 0) + 1; return; }
        var a = R.alb[key] || (R.alb[key] = []);
        a[e.tier - 1] = (a[e.tier - 1] || 0) + 1;
      }
      function dropGem(x, y, v) {
        if (R.gems.length > 500) { R.gems[(Math.random() * R.gems.length) | 0].v += v; return; }
        var gm = { x: x + rnd(-4, 4), y: y + rnd(-4, 4), v: v, pull: false, t: rnd(0, 6) };
        pushOut(gm, 10);   // Ogródek: a flying bug chased away over a garden bed leaves its dew next to it
        R.gems.push(gm);
      }
      // being hurt (and the traits Skorupa, Zwinny, 9 żyć) shoves the bugs within rad away, so nobody gets stuck in a crowd
      function shove(rad, k) {
        for (var i = 0; i < R.en.length; i++) {
          var e = R.en[i], dx = e.x - R.x, dy = e.y - R.y, q = Math.hypot(dx, dy) || 1;
          if (q < rad && !e.boss) { e.kx += dx / q * k; e.ky += dy / q * k; }
        }
      }
      function damageHero(d) {
        if (R.inv > 0 || R.shell > 0 || god || state !== 'run') return;
        var T = R.tr;
        if (T === 'zwinny' && (R.dodgeNext || Math.random() < DODGE)) {   // a dodge: nothing hurts, a short safe moment
          R.dodgeNext = false; R.inv = 0.5; R.trN++;
          fx({ k: 'text', x: R.x, y: R.y - 44, d: 0.8, s: 'Unik!', col: PURPLE }); fx({ k: 'dodge', x: R.x, y: R.y, d: 0.35, face: R.face });
          sfx('whoosh', 150);
          return;
        }
        d = Math.max(2, d * R.arena.hurt * R.K.hurt * longF(LONG_HURT) - R.armor);
        if (T === 'skorupa' && R.shellCd <= 0 && R.hp - d < R.maxHp * SHELL.low) { shellUp(); return; }
        R.hp -= d; R.inv = 0.9; R.ouch = 0.45; R.shake = 0.25;
        sfx('hit');
        shove(60, 260);
        fx({ k: 'ring', x: R.x, y: R.y, d: 0.3, r: 55, col: '#fff' });
        if (T === 'kolczasty' && R.hp > 0) spikeRing();
        if (R.hp <= 0 && T === 'zycia' && !R.lifeUsed) { getUp(); return; }
        if (R.hp <= 0) { R.hp = 0; state = 'down'; R.endT = 0; sfx('lose'); }
      }
      // ---------- the traits that act ----------
      function spikeRing() {   // Kolczasty
        var a0 = Math.random() * TAU;
        for (var i = 0; i < SPIKES.n; i++) {
          var a = a0 + i * TAU / SPIKES.n;
          R.shots.push({ k: 'spike', x: R.x, y: R.y - 12, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 5, dmg: SPIKES.dmg, pierce: SPIKES.pierce, life: SPIKES.life, hit: {} });
        }
        R.trN++; sfx('tick', 60);
      }
      function shellUp() {   // Skorupa: no damage, hides for a moment (cannot walk), bugs pushed off
        R.shell = SHELL.dur; R.shellCd = SHELL.cd; R.inv = Math.max(R.inv, SHELL.dur); R.trN++;
        shove(70, 300); fx({ k: 'ring', x: R.x, y: R.y, d: 0.45, r: 70, col: '#74bf74' });
        fx({ k: 'text', x: R.x, y: R.y - 50, d: 1.2, s: 'Skorupa!', col: '#2f7d3a' });
        R.shake = 0.15; sfx('land');
      }
      function getUp() {   // 9 żyć: back up with half the health, once per run
        R.lifeUsed = true; R.hp = R.maxHp * LIVES.hp; R.inv = LIVES.inv; R.ouch = 0; R.trN++;
        shove(140, 420); R.eshots.forEach(function (q) { q.life = 0; });   // gone next step (it can run inside the shots loop)
        fx({ k: 'ring', x: R.x, y: R.y, d: 0.7, r: 140, col: GOLD });
        banner('9 żyć! ' + heroName(R.hero) + ' ' + (heroFem(R.hero) ? 'wstała!' : 'wstał!'), 2.2, GOLD);
        sfx('star');
      }
      function dashUp() {   // Zryw
        R.dash = DASH.dur; R.trN++;
        fx({ k: 'text', x: R.x, y: R.y - 50, d: 1, s: 'Zryw!', col: '#ea7a32' }); sfx('whoosh');
      }
      function digHole() {   // Kopacz: a hole right behind the hero
        R.holeT = HOLE.every * R.cdMul; R.trN++;
        R.zones.push({ k: 'hole', x: R.x - R.ax * 26, y: R.y - R.ay * 26 + 3, rad: HOLE.rad, dmg: HOLE.dmg, n: 0, t: 0, d: HOLE.life, tick: 0 });
        sfx('land', 200);
      }
      function cheekBurst() {   // Policzki: the full cheeks give a little burst of extra dew that flies back in
        var b = Math.max(2, Math.round(R.cheekXp * CHEEK.bonus)), k = Math.min(6, b), a0 = Math.random() * TAU;
        R.cheekN = 0; R.cheekXp = 0; R.trN++;
        for (var i = 0; i < k; i++) {
          var a = a0 + i * TAU / k, v = Math.floor(b / k) + (i < b % k ? 1 : 0);
          R.gems.push({ x: R.x + Math.cos(a) * 16, y: R.y - 8 + Math.sin(a) * 16, v: v, pull: true, sp: -260, t: 0, bonus: true });
        }
        fx({ k: 'text', x: R.x, y: R.y - 50, d: 1, s: 'Pełne policzki!', col: '#d98a1c' }); sfx('combo', 200);
      }
      // a lucky drop for Szczęściarz (also the test hook)
      function luckyDrop(k, x, y) { R.drops.push({ k: k, x: x, y: y, t: 0 }); R.trN++; }
      // the traits with a timer, every step of the run
      function traits(dt) {
        if (R.shellCd > 0) R.shellCd -= dt;
        if (R.shell > 0) R.shell -= dt;
        if (R.dash > 0) {
          R.dash -= dt;
          if (R.moving && !reduced && Math.random() < dt * 14) fx({ k: 'puff', x: R.x - R.ax * 14, y: R.y - 2, d: 0.3, r: 6 });
        }
        if (R.tr === 'kopacz') { R.holeT -= dt; if (R.holeT <= 0) digHole(); }
      }
      // Nocny las: the weapons aim only at bugs in the light (+ LIGHT.aim); touch weapons still hit everything
      function lit(e) { if (!R.arena.dark) return true; var dx = e.x - R.x, dy = e.y - R.y, m = R.lightR + LIGHT.aim; return dx * dx + dy * dy < m * m; }
      function nearest(maxD) {
        var best = null, bd = maxD * maxD;
        for (var i = 0; i < R.en.length; i++) {
          var e = R.en[i]; if (e.born < BORN || e.invuln || !lit(e)) continue;
          var dx = e.x - R.x, dy = e.y - R.y, d2 = dx * dx + dy * dy;
          if (d2 < bd) { bd = d2; best = e; }
        }
        return best;
      }
      function inRange(maxD) {
        var m2 = maxD * maxD;
        return R.en.filter(function (e) { var dx = e.x - R.x, dy = e.y - R.y; return e.born >= BORN && !e.invuln && dx * dx + dy * dy < m2 && lit(e); });
      }
      function blast(x, y, rad, dmg, kb) {
        for (var i = R.en.length - 1; i >= 0; i--) {
          var e = R.en[i], dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
          if (d < rad + e.r) hurt(e, dmg, dx / (d || 1), dy / (d || 1), kb);
        }
      }

      function weapons(dt) {
        var id, L, i, n, t, a;
        for (id in R.cd) R.cd[id] -= dt;
        if (upLv('kolce') && R.cd.kolce <= 0) {
          t = nearest(330);
          if (t) {
            n = wv('kolce', 'n'); a = Math.atan2(t.y - R.y, t.x - R.x);
            for (i = 0; i < n; i++) {
              var aa = a + (i - (n - 1) / 2) * 0.2;
              R.shots.push({ k: 'spike', x: R.x, y: R.y - 12, vx: Math.cos(aa) * 320, vy: Math.sin(aa) * 320, r: 5, dmg: wv('kolce', 'dmg'), pierce: wv('kolce', 'pierce'), life: 1.1, hit: {} });
            }
            R.cd.kolce = wv('kolce', 'cd') * R.cdMul;
            sfx('tick', 90);
          } else R.cd.kolce = 0.15;
        }
        if (upLv('marchew') && R.cd.marchew <= 0) {
          n = wv('marchew', 'n'); t = nearest(260); a = t ? Math.atan2(t.y - R.y, t.x - R.x) : Math.atan2(R.ay, R.ax);
          for (i = 0; i < n; i++) {
            var ca = a + i * TAU / n;
            R.shots.push({ k: 'carrot', x: R.x, y: R.y - 12, vx: Math.cos(ca) * 460, vy: Math.sin(ca) * 460, r: 10 * wv('marchew', 'sc'), sc: wv('marchew', 'sc'), dmg: wv('marchew', 'dmg'), pierce: 999, life: 3, age: 0, hit: {}, rot: 0 });
          }
          R.cd.marchew = wv('marchew', 'cd') * R.cdMul;
          sfx('whoosh', 200);
        }
        if (upLv('zoledzie')) {   // Budzik (cdMul) spins the acorns faster and lets them hit a bug again sooner
          R.orbA += wv('zoledzie', 'spd') / R.cdMul * dt;
          n = wv('zoledzie', 'n');
          var rad = wv('zoledzie', 'rad'), od = wv('zoledzie', 'dmg');
          for (i = 0; i < n; i++) {
            var ox = R.x + Math.cos(R.orbA + i * TAU / n) * rad, oy = R.y - 10 + Math.sin(R.orbA + i * TAU / n) * rad;
            for (var j = R.en.length - 1; j >= 0; j--) {
              var e = R.en[j]; if (part(e).orb > 0) continue;
              var dx = e.x - ox, dy = e.y - oy;
              if (dx * dx + dy * dy < (e.r + 8) * (e.r + 8)) { var d = Math.hypot(e.x - R.x, e.y - R.y) || 1; part(e).orb = 0.3 * R.cdMul; hurt(e, od, (e.x - R.x) / d, (e.y - R.y) / d, 110); }
            }
          }
        }
        if (upLv('tup') && R.cd.tup <= 0) {
          var tr = wv('tup', 'rad');
          blast(R.x, R.y, tr, wv('tup', 'dmg'), 230);
          fx({ k: 'ring', x: R.x, y: R.y, d: 0.4, r: tr, col: '#b07f52' });
          R.cd.tup = wv('tup', 'cd') * R.cdMul;
          sfx('land', 100);
        }
        if (upLv('swietlik') && R.cd.swietlik <= 0) {
          var list = inRange(240);
          if (list.length) {
            n = Math.min(list.length, wv('swietlik', 'n'));
            var fp = fireflyPos();
            for (i = 0; i < n; i++) {
              var k = (Math.random() * list.length) | 0, te = list.splice(k, 1)[0];
              fx({ k: 'bolt', x: fp[0], y: fp[1], x2: te.x, y2: te.y, d: 0.18 });
              hurt(te, wv('swietlik', 'dmg'), 0, 0, 0);
            }
            R.cd.swietlik = wv('swietlik', 'cd') * R.cdMul;
            sfx('click', 80);
          } else R.cd.swietlik = 0.2;
        }
        if (upLv('szyszka') && R.cd.szyszka <= 0) {
          var targets = inRange(250);
          if (targets.length) {
            n = wv('szyszka', 'n');
            for (i = 0; i < n; i++) {
              var tg = targets[(Math.random() * targets.length) | 0];
              R.lobs.push({ sx: R.x, sy: R.y - 14, tx: tg.x + rnd(-10, 10), ty: tg.y + rnd(-10, 10), t: -i * 0.12, d: 0.6, rad: wv('szyszka', 'rad'), dmg: wv('szyszka', 'dmg') });
            }
            R.cd.szyszka = wv('szyszka', 'cd') * R.cdMul;
          } else R.cd.szyszka = 0.25;
        }
      }
      function swipe(a, rad, dmg) {
        for (var i = 0; i < R.en.length; i++) {
          var e = R.en[i], dx = e.x - R.x, dy = e.y - R.y, d = Math.hypot(dx, dy) || 1;
          if (d > rad + e.r) continue;
          var da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) < 1.25) hurt(e, dmg, dx / d, dy / d, 170);
        }
      }
      function weapons2() {
        var i, n, t, a;
        if (upLv('wir') && R.cd.wir <= 0) {
          n = wv('wir', 'n'); a = Math.random() * TAU;
          for (i = 0; i < n; i++) R.zones.push({ k: 'wir', x: R.x + Math.cos(a + i * TAU / n) * 20, y: R.y + Math.sin(a + i * TAU / n) * 20, dx: Math.cos(a + i * TAU / n), dy: Math.sin(a + i * TAU / n), rad: wv('wir', 'rad'), dmg: wv('wir', 'dmg'), t: 0, d: wv('wir', 'dur'), tick: 0 });
          R.cd.wir = wv('wir', 'cd') * R.cdMul;
          sfx('whoosh', 200);
        }
        if (upLv('ogon') && R.cd.ogon <= 0) {
          var orad = wv('ogon', 'rad');
          t = nearest(orad + 40); a = t ? Math.atan2(t.y - R.y, t.x - R.x) : Math.atan2(R.ay, R.ax);
          for (i = 0; i <= wv('ogon', 'both'); i++) { swipe(a + i * Math.PI, orad, wv('ogon', 'dmg')); fx({ k: 'arc', x: R.x, y: R.y - 8, a: a + i * Math.PI, r: orad, d: 0.22 }); }
          R.cd.ogon = wv('ogon', 'cd') * R.cdMul;
          if (t) sfx('swap', 150);
        }
        if (upLv('kaluza') && R.cd.kaluza <= 0) {
          var list = inRange(230);
          if (list.length) {
            n = wv('kaluza', 'n');
            for (i = 0; i < n; i++) { t = list[(Math.random() * list.length) | 0]; R.zones.push({ k: 'kal', x: t.x, y: t.y, rad: wv('kaluza', 'rad'), dmg: wv('kaluza', 'dmg'), t: 0, d: 3.6, tick: 0 }); }
            R.cd.kaluza = wv('kaluza', 'cd') * R.cdMul;
            sfx('splash', 300);
          } else R.cd.kaluza = 0.25;
        }
        if (upLv('jezyny') && R.cd.jezyny <= 0) {
          R.zones.push({ k: 'jez', x: R.x - R.ax * 10, y: R.y - R.ay * 10, rad: 18, dmg: wv('jezyny', 'dmg'), hits: wv('jezyny', 'hits'), t: 0, d: 7, tick: 0 });
          R.cd.jezyny = wv('jezyny', 'cd') * R.cdMul;
        }
      }
      // ---------- super-weapons (EVO) ----------
      function goldSpike(a, life, E) {
        R.shots.push({ k: 'spike', gold: true, x: R.x, y: R.y - 12, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, r: 5.5, dmg: E.dmg, pierce: E.pierce, life: life, hit: {} });
      }
      // the acorns of the carousel: an inner ring one way, an outer (breathing) ring the other way
      function carouselPos() {
        var E = EVO.zoledzie, out = [], i, r2 = E.r2 + Math.sin(R.t * 1.6) * E.breath;
        for (i = 0; i < E.inner; i++) out.push([R.x + Math.cos(R.orbA + i * TAU / E.inner) * E.r1, R.y - 10 + Math.sin(R.orbA + i * TAU / E.inner) * E.r1]);
        for (i = 0; i < E.outer; i++) out.push([R.x + Math.cos(-R.orbA * 0.7 + i * TAU / E.outer) * r2, R.y - 10 + Math.sin(-R.orbA * 0.7 + i * TAU / E.outer) * r2]);
        return out;
      }
      function stormPos(i) { var E = EVO.swietlik, a = R.t * 2 + i * TAU / E.flies; return [R.x + Math.cos(a) * 40, R.y - 22 + Math.sin(a) * 22]; }
      function nearestTo(x, y, maxD, skip) {
        var best = null, bd = maxD * maxD;
        for (var i = 0; i < R.en.length; i++) {
          var e = R.en[i]; if (e.born < BORN || e.invuln || e.dead || (skip && skip[e.id]) || !lit(e)) continue;
          var dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
          if (d2 < bd) { bd = d2; best = e; }
        }
        return best;
      }
      function supers(dt) {
        var E, i, j, e, t, a, dx, dy, d, list;
        if (upLv('deszcz')) {   // aimed volley + a sprinkler of golden spikes
          E = EVO.kolce;
          if (R.cd.deszcz <= 0) {
            t = nearest(330);
            if (t) {
              a = Math.atan2(t.y - R.y, t.x - R.x);
              for (i = 0; i < E.aim; i++) goldSpike(a + (i - (E.aim - 1) / 2) * 0.2, 1.1, E);
              R.cd.deszcz = E.cd * R.cdMul; sfx('tick', 90);
            } else R.cd.deszcz = 0.15;
          }
          R.spray += dt;
          while (R.spray >= E.spray * R.cdMul) { R.spray -= E.spray * R.cdMul; R.sprayA += E.turn; goldSpike(R.sprayA, 0.65, E); goldSpike(R.sprayA + Math.PI, 0.65, E); }
        }
        if (upLv('huragan') && R.cd.huragan <= 0) {   // big boomerang carrots that curl like a whirlwind
          E = EVO.marchew; t = nearest(280); a = t ? Math.atan2(t.y - R.y, t.x - R.x) - 0.5 : Math.atan2(R.ay, R.ax);
          for (i = 0; i < E.count; i++) {
            var ca = a + i * TAU / E.count;
            R.shots.push({ k: 'carrot', gold: true, x: R.x, y: R.y - 12, vx: Math.cos(ca) * 470, vy: Math.sin(ca) * 470, r: 10 * E.sc, sc: E.sc, dmg: E.dmg, pierce: 999, life: 3, age: 0, hit: {}, rot: 0, curl: E.curl });
          }
          R.cd.huragan = E.cd * R.cdMul;
          sfx('whoosh', 200);
        }
        if (upLv('karuzela')) {   // two rings of golden acorns
          E = EVO.zoledzie; R.orbA += E.spd / R.cdMul * dt;
          var ps = carouselPos();
          for (i = 0; i < ps.length; i++) {
            for (j = R.en.length - 1; j >= 0; j--) {
              e = R.en[j]; if (part(e).orb > 0) continue;
              dx = e.x - ps[i][0]; dy = e.y - ps[i][1];
              if (dx * dx + dy * dy < (e.r + 9) * (e.r + 9)) { d = Math.hypot(e.x - R.x, e.y - R.y) || 1; part(e).orb = 0.25 * R.cdMul; hurt(e, E.dmg, (e.x - R.x) / d, (e.y - R.y) / d, 140); }
            }
          }
        }
        if (upLv('trzesienie') && R.cd.trzesienie <= 0) {   // three waves (see zones)
          E = EVO.tup;
          R.zones.push({ k: 'quake', x: R.x, y: R.y, rad: E.rad, dmg: E.dmg, t: 0, d: 1, tick: 0, wave: 0, a0: Math.random() * TAU });
          R.cd.trzesienie = E.cd * R.cdMul;
        }
        if (upLv('burza') && R.cd.burza <= 0) {   // chain sparks: each firefly hits one bug, the spark jumps on to the next ones
          E = EVO.swietlik; list = inRange(210);
          if (list.length) {
            var seen = {};   // every bug is hit once per storm
            for (i = 0; i < E.flies && list.length; i++) {
              var p = stormPos(i), cur = list.splice((Math.random() * list.length) | 0, 1)[0];
              if (seen[cur.id]) continue;
              for (j = 0; j < E.chain && cur; j++) {
                fx({ k: 'bolt', x: p[0], y: p[1], x2: cur.x, y2: cur.y, d: 0.22, gold: true });
                hurt(cur, E.dmg, 0, 0, 0); seen[cur.id] = 1; p = [cur.x, cur.y];
                cur = nearestTo(cur.x, cur.y, E.jump, seen);
              }
            }
            R.cd.burza = E.cd * R.cdMul;
            sfx('click', 80);
          } else R.cd.burza = 0.2;
        }
        if (upLv('grad') && R.cd.grad <= 0) {   // cones fall straight from the sky
          E = EVO.szyszka; list = inRange(280);
          if (list.length) {
            for (i = 0; i < E.count; i++) {   // one cone per bug, the rest fall around the hero
              t = list.length ? list.splice((Math.random() * list.length) | 0, 1)[0] : null;
              a = Math.random() * TAU; d = rnd(50, 220);
              var gx = t ? t.x + rnd(-12, 12) : R.x + Math.cos(a) * d, gy = t ? t.y + rnd(-12, 12) : R.y + Math.sin(a) * d * 0.8;
              R.lobs.push({ fall: true, sx: gx, sy: gy - 260, tx: gx, ty: gy, t: -i * 0.09, d: 0.5, rad: E.rad, dmg: E.dmg });
            }
            R.cd.grad = E.cd * R.cdMul;
          } else R.cd.grad = 0.25;
        }
        if (upLv('traba')) {   // one big tornado: chases bugs near the hero and pulls them in
          E = EVO.wir;
          var T = R.traba || (R.traba = { x: R.x + 60, y: R.y, tick: 0 });
          t = null; var bd = 1e12;
          for (j = 0; j < R.en.length; j++) {
            e = R.en[j]; if (e.born < BORN || e.invuln) continue;
            dx = e.x - R.x; dy = e.y - R.y; if (dx * dx + dy * dy > 260 * 260) continue;
            dx = e.x - T.x; dy = e.y - T.y; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; t = e; }
          }
          var tx = t ? t.x : R.x + Math.cos(R.t * 1.3) * 90, ty = t ? t.y : R.y + Math.sin(R.t * 1.3) * 90;
          dx = tx - T.x; dy = ty - T.y; d = Math.hypot(dx, dy) || 1;
          var mv = Math.min(d, E.spd * dt); T.x += dx / d * mv; T.y += dy / d * mv;
          dx = T.x - R.x; dy = T.y - R.y; d = Math.hypot(dx, dy) || 1;
          if (d > E.leash) { T.x = R.x + dx / d * E.leash; T.y = R.y + dy / d * E.leash; }
          T.tick -= dt;
          var tick = T.tick <= 0; if (tick) T.tick = E.tick;
          for (j = 0; j < R.en.length; j++) {
            e = R.en[j]; if (e.born < BORN || e.dead) continue;
            dx = T.x - e.x; dy = T.y - e.y; d = Math.hypot(dx, dy) || 1;
            if (d < E.pull && !e.boss && d > 8) { e.x += dx / d * E.suck * dt; e.y += dy / d * E.suck * dt; }
            if (tick && d < E.rad + e.r) hurt(e, E.dmg, 0, 0, 0);
          }
        }
        if (upLv('wiatrak')) {   // three tail blades spin around the hero
          E = EVO.ogon; R.millA += E.spin / R.cdMul * dt;
          var sec = TAU / E.blades;
          for (j = 0; j < R.en.length; j++) {
            e = R.en[j]; if (part(e).mill > 0 || e.born < BORN) continue;
            dx = e.x - R.x; dy = e.y - (R.y - 8); d = Math.hypot(dx, dy) || 1;
            if (d > E.rad + e.r) continue;
            var da = ((Math.atan2(dy, dx) - R.millA) % sec + sec) % sec;
            if (Math.min(da, sec - da) < 0.28 + e.r / d) { part(e).mill = E.hit; hurt(e, E.dmg, dx / d, dy / d, 190); }
          }
        }
        if (upLv('staw') && R.cd.staw <= 0) {   // a big healing pond where you stand + puddles under bugs
          E = EVO.kaluza;
          R.zones.push({ k: 'staw', x: R.x, y: R.y, rad: E.rad, dmg: E.dmg, t: 0, d: E.dur, tick: 0 });
          list = inRange(230);
          for (i = 0; i < E.extra && list.length; i++) { t = list[(Math.random() * list.length) | 0]; R.zones.push({ k: 'kal', x: t.x, y: t.y, rad: 56, dmg: E.dmg, t: 0, d: 3.6, tick: 0 }); }
          R.cd.staw = E.cd * R.cdMul;
          sfx('splash', 300);
        }
        if (upLv('zywoplot') && R.cd.zywoplot <= 0) {   // a ring of bramble bushes around the hero
          E = EVO.jezyny; a = Math.random() * TAU;
          for (i = 0; i < E.count; i++) R.zones.push({ k: 'jez', gold: true, x: R.x + Math.cos(a + i * TAU / E.count) * E.ring, y: R.y + Math.sin(a + i * TAU / E.count) * E.ring * 0.85, rad: 15, dmg: E.dmg, hits: E.hits, t: 0, d: E.dur, tick: 0 });
          R.cd.zywoplot = E.cd * R.cdMul;
          sfx('land', 200);
        }
      }

      // things lying or spinning on the meadow: whirls, puddles, bramble bushes
      function zones(dt) {
        var i, j, z, e, dx, dy;
        R.inPond = false;
        for (i = R.zones.length - 1; i >= 0; i--) {
          z = R.zones[i]; z.t += dt; z.tick -= dt;
          if (z.t >= z.d) { R.zones.splice(i, 1); continue; }
          if (z.k === 'quake') {   // three waves, each wider; bugs stand dazed
            while (z.wave < 3 && z.t >= z.wave * 0.22) {
              var wr = z.rad * (0.5 + 0.25 * z.wave);
              blast(z.x, z.y, wr, z.dmg, 260);
              for (j = 0; j < R.en.length; j++) { e = R.en[j]; if (!e.boss && Math.hypot(e.x - z.x, e.y - z.y) < wr + e.r) e.daze = EVO.tup.daze / longSpd(); }   // they wake faster in the extra time
              fx({ k: 'ring', x: z.x, y: z.y, d: 0.45, r: wr, col: z.wave === 1 ? GOLD : '#b07f52' });
              R.shake = Math.max(R.shake, 0.12); sfx('land', 80);
              z.wave++;
            }
            continue;
          }
          if (z.k === 'hole') {   // Kopacz: a bug that walks in falls in (dazed, stuck), the boss gets hurt and fills it
            for (j = 0; j < R.en.length && z.n < HOLE.cap; j++) {
              e = R.en[j]; if (e.dead || e.born < BORN || e.invuln || e.pit > 0 || e.h) continue;
              dx = e.x - z.x; dy = e.y - z.y;
              if (dx * dx + dy * dy > (z.rad + e.r * 0.5) * (z.rad + e.r * 0.5)) continue;
              if (e.boss) { z.n = HOLE.cap; hurt(e, z.dmg * HOLE.boss, 0, 0, 0); }
              else {
                z.n++; e.x = z.x; e.y = z.y; e.kx = e.ky = 0;
                e.pit = e.daze = HOLE.daze * (e.elite ? 0.5 : 1) / longSpd();
                hurt(e, z.dmg, 0, 0, 0);
              }
              R.trC++; fx({ k: 'puff', x: z.x, y: z.y - 4, d: 0.3, r: 12 }); sfx('hit', 120);
              if (z.n >= HOLE.cap) z.d = Math.min(z.d, z.t + HOLE.daze + 0.4);   // full: it closes once the last one climbs out
            }
            continue;
          }
          if (z.k === 'staw') {
            dx = R.x - z.x; dy = (R.y - z.y) / 0.7;
            if (dx * dx + dy * dy < z.rad * z.rad && !R.inPond) { R.inPond = true; R.hp = Math.min(R.maxHp, R.hp + EVO.kaluza.heal * dt); }
          }
          if (z.k === 'wir') {
            var best = null, bd = 240 * 240;
            for (j = 0; j < R.en.length; j++) { e = R.en[j]; if (e.born < BORN || e.invuln) continue; dx = e.x - z.x; dy = e.y - z.y; var q = dx * dx + dy * dy; if (q < bd) { bd = q; best = e; } }
            if (best) { var bl = Math.sqrt(bd) || 1; z.dx += ((best.x - z.x) / bl - z.dx) * Math.min(1, dt * 5); z.dy += ((best.y - z.y) / bl - z.dy) * Math.min(1, dt * 5); }
            z.x += z.dx * 100 * dt; z.y += z.dy * 100 * dt;
          }
          if (z.k === 'jez') {
            for (j = 0; j < R.en.length && z.hits > 0; j++) {
              e = R.en[j]; if (part(e).th > 0 || e.dead) continue;
              dx = e.x - z.x; dy = e.y - z.y;
              if (dx * dx + dy * dy < (e.r + z.rad) * (e.r + z.rad)) { var dl = Math.hypot(dx, dy) || 1; part(e).th = 0.5; z.hits--; hurt(e, z.dmg, dx / dl, dy / dl, 90); fx({ k: 'puff', x: z.x, y: z.y - 6, d: 0.2, r: 7 }); }
            }
            if (z.hits <= 0) R.zones.splice(i, 1);
          } else if (z.tick <= 0) {
            z.tick = z.k === 'wir' ? 0.3 : 0.5;
            for (j = 0; j < R.en.length; j++) {
              e = R.en[j]; dx = e.x - z.x; dy = e.y - z.y;
              if (dx * dx + dy * dy < (e.r + z.rad) * (e.r + z.rad)) { if ((z.k === 'kal' || z.k === 'staw') && !e.boss) e.slow = 0.6; hurt(e, z.dmg, 0, 0, 0); }
            }
          }
        }
      }
      function fireflyPos() { return [R.x + Math.cos(R.t * 1.7) * 24, R.y - 34 + Math.sin(R.t * 2.3) * 8]; }

      function ring(e, n, spd, dmg, kind) {
        var a0 = Math.random() * TAU;
        for (var i = 0; i < n; i++) R.eshots.push({ k: kind, x: e.x, y: e.y, vx: Math.cos(a0 + i / n * TAU) * spd, vy: Math.sin(a0 + i / n * TAU) * spd, r: 6, dmg: dmg, life: 3.2 });
      }
      // bosses: returns the velocity for this step. Korony: K.boss = the new attack (a second mound, a double charge,
      // a wider splash with more flies), K.bossWait = shorter pauses (crown 3; its speed is in e.spd)
      function bossAI(e, dt, ux, uy, d) {
        e.stT -= dt;
        var vx = 0, vy = 0, K = R.K, W = K.bossWait;
        if (e.kind === 'kret') {
          if (e.st === 'walk') { vx = ux * e.spd; vy = uy * e.spd; if (e.stT <= 0) { e.st = 'dig'; e.stT = 0.6; } }
          else if (e.st === 'dig') { if (e.stT <= 0) { e.st = 'under'; e.stT = 2.2; e.invuln = true; if (K.boss) decoyMound(e); } }
          else if (e.st === 'under') {
            if (d > 26) { vx = ux * 150; vy = uy * 150; }
            if (e.stT <= 0) { e.st = 'up'; e.stT = 0.7; e.invuln = false; ring(e, 10, 110, 12, 'clod'); fx({ k: 'ring', x: e.x, y: e.y, d: 0.4, r: 50, col: '#8a5a33' }); sfx('hit', 100); }
          } else if (e.stT <= 0) { e.st = 'walk'; e.stT = 5 * W; }
        } else if (e.kind === 'dzik') {
          if (e.st === 'walk') { vx = ux * e.spd; vy = uy * e.spd; if (e.stT <= 0) { e.st = 'aim'; e.stT = 0.95; } }
          else if (e.st === 'aim') { e.dx = ux; e.dy = uy; if (e.stT <= 0) { e.st = 'charge'; e.stT = 1.05; sfx('whoosh'); if (e.again) R.blog.double++; } }
          else if (e.st === 'charge') {
            vx = e.dx * 330; vy = e.dy * 330;
            if (e.stT <= 0) {
              if (K.boss && !e.again) { e.again = true; e.st = 'aim'; e.stT = 0.6; }   // korony: turns round and charges again
              else { e.again = false; e.st = 'rest'; e.stT = K.boss ? 1.6 : 1.3; }
            }
          }
          else if (e.stT <= 0) { e.st = 'walk'; e.stT = 3.2 * W; }
        } else if (e.kind === 'gasienica') {
          // crawls to the hero winding left and right; every other time it rears up (a red lane shows where) and lunges,
          // the other times it puffs its cheeks and spits a fan of sticky silk (slows the hero). Korony: after the
          // lunge every other segment shoots its hairs out to both sides
          if (e.st === 'walk') {
            var wa = Math.sin(e.t * 2.1) * 0.6, wc = Math.cos(wa), ws = Math.sin(wa);
            vx = (ux * wc - uy * ws) * e.spd; vy = (ux * ws + uy * wc) * e.spd;
            if (e.stT <= 0) { e.n = (e.n || 0) + 1; if (e.n % 2) { e.st = 'rear'; e.stT = 0.85; } else { e.st = 'spitaim'; e.stT = 0.7; } }
          } else if (e.st === 'rear') {
            e.dx = ux; e.dy = uy; e.h = 12 * Math.min(1, (0.85 - e.stT) * 4);
            if (e.stT <= 0) { e.st = 'lunge'; e.stT = 0.75; e.h = 0; sfx('whoosh'); }
          } else if (e.st === 'lunge') {
            vx = e.dx * 290; vy = e.dy * 290;
            if (e.stT <= 0) { if (K.boss) catHairs(e); e.st = 'rest'; e.stT = 1.1; }
          } else if (e.st === 'spitaim') {
            if (e.stT <= 0) { silkFan(e, ux, uy); e.st = 'rest'; e.stT = 0.6; }
          } else if (e.stT <= 0) { e.st = 'walk'; e.stT = 3.4 * W; }
          if (e.bristle > 0) e.bristle -= dt;
        } else if (e.kind === 'skorpion') {
          // walks up; close by it aims its tail: a red ring follows the hero, stops (lock) and the sting comes down there.
          // Every third time it digs into the sand instead and comes up under the hero (a ring of sand, the claws snap).
          // Korony: two more quick strikes after the first
          if (e.st === 'walk') {
            vx = ux * e.spd; vy = uy * e.spd;
            if (e.stT <= 0 || (d < SCORP.reach && e.stT < 2.4 * W)) {
              e.n = (e.n || 0) + 1;
              if (e.n % 3 === 0) { e.st = 'dig'; e.stT = 0.6; }
              else { e.st = 'aim'; e.stT = e.aimD = SCORP.aim; e.more = K.boss ? 2 : 0; scorpAim(e); }
            }
          } else if (e.st === 'aim') {
            if (e.stT > SCORP.lock) scorpAim(e);
            if (e.stT <= 0) {
              scorpSting(e);
              if (e.more > 0) { e.more--; e.st = 'aim'; e.stT = e.aimD = SCORP.aim2; scorpAim(e); if (e.more === 1) R.blog.triple++; }
              else { e.st = 'rest'; e.stT = 1.1; }
            }
          } else if (e.st === 'dig') { if (e.stT <= 0) { e.st = 'under'; e.stT = 2.2; e.invuln = true; } }
          else if (e.st === 'under') {
            if (d > 26) { vx = ux * 150; vy = uy * 150; }
            if (e.stT <= 0) {
              e.st = 'up'; e.stT = 0.7; e.invuln = false; ring(e, 10, 115, 12, 'sand');
              if (d < 70) damageHero(e.dmg);
              fx({ k: 'ring', x: e.x, y: e.y, d: 0.4, r: 60, col: '#c99e5c' }); fx({ k: 'puff', x: e.x, y: e.y, d: 0.4, r: 24 }); R.shake = 0.2; sfx('hit', 100);
            }
          } else if (e.stT <= 0) { e.st = 'walk'; e.stT = 3.4 * W; }
        } else if (e.kind === 'sowa') {
          // flies off to a perch in the dark past the edge of the light (only its eyes glow there: find it!), then swoops
          // at the hero along a red lane (it follows the hero, then stays put for OWL.lock s) and rests where it lands;
          // every third time it hoots instead: the light shrinks for a moment. Korony: the hoot also throws feathers
          if (e.st === 'walk') owlPerch(e);
          if (e.st === 'fly') {
            var px = e.px - e.x, py = e.py - e.y, pd = Math.hypot(px, py);
            if (pd > 6) { vx = px / pd * OWL.fly; vy = py / pd * OWL.fly; }
            e.h += (22 - e.h) * Math.min(1, dt * 4);
            if (pd < 10 || e.stT <= 0) { e.st = 'perch'; e.stT = 2.2 * W; }
          } else if (e.st === 'perch') {
            e.h += (0 - e.h) * Math.min(1, dt * 5);
            if (e.stT <= 0 || d < OWL.near) {
              e.n = (e.n || 0) + 1;
              if (e.n % 3 === 0) { e.st = 'hootaim'; e.stT = OWL.hoot; }
              else { e.st = 'aim'; e.stT = e.aimD = OWL.aim; e.dx = ux; e.dy = uy; }
            }
          } else if (e.st === 'aim') {
            if (e.stT > OWL.lock) { e.dx = ux; e.dy = uy; }
            e.h += (14 - e.h) * Math.min(1, dt * 5);
            if (e.stT <= 0) { e.st = 'swoop'; e.stT = OWL.len / OWL.swoop; R.blog.swoop++; sfx('whoosh'); }
          } else if (e.st === 'swoop') {
            vx = e.dx * OWL.swoop; vy = e.dy * OWL.swoop; e.h += (6 - e.h) * Math.min(1, dt * 6);
            if (e.stT <= 0) { e.st = 'rest'; e.stT = 1.3; }
          } else if (e.st === 'hootaim') {
            if (e.stT <= 0) { owlHoot(e); e.st = 'rest'; e.stT = 0.9; }
          } else {
            e.h += (0 - e.h) * Math.min(1, dt * 6);
            if (e.stT <= 0) owlPerch(e);
          }
        } else if (e.kind === 'balwan') {
          // waddles up and throws a snowball at a red ring where the hero is going (it lands after SNOWMAN.fly s);
          // korony: three at once, and a ball of it breaks into bugs at 2/3 and 1/3 of its health
          var parts = e.hp > e.maxHp * 2 / 3 ? 3 : e.hp > e.maxHp / 3 ? 2 : 1;
          if (parts < (e.parts || 3)) snowBreak(e, parts);
          if (e.st === 'walk') {
            var roll = d > SNOWMAN.roll ? SNOWMAN.rollK : 1;   // far away it rolls on its bottom ball, much faster
            vx = ux * e.spd * roll; vy = uy * e.spd * roll;
            if (e.stT <= 0 && d < SNOWMAN.reach + 80) { e.st = 'throw'; e.stT = SNOWMAN.throwT; }
          } else if (e.st === 'throw') {
            if (e.stT <= 0) { snowThrow(e); e.st = 'rest'; e.stT = 0.6; }
          } else if (e.stT <= 0) { e.st = 'walk'; e.stT = 2 * W; }
        } else {
          if (e.st === 'walk') {   // the toad sits and waits
            if (e.stT <= 0) { e.st = 'jump'; e.stT = e.jd = 0.95; e.jx = e.x; e.jy = e.y; e.tx = R.x; e.ty = R.y; e.invuln = true; e.splash = K.boss ? 92 : 64; sfx('jump'); }
          } else if (e.st === 'jump') {
            var k = 1 - e.stT / e.jd;
            e.x = e.jx + (e.tx - e.jx) * k; e.y = e.jy + (e.ty - e.jy) * k; e.h = Math.sin(k * Math.PI) * 120;
            if (e.stT <= 0) {
              e.st = 'walk'; e.stT = 2.4 * W; e.h = 0; e.invuln = false; e.x = e.tx; e.y = e.ty;
              if (Math.hypot(R.x - e.x, R.y - e.y) < e.splash) damageHero(e.dmg);
              ring(e, K.boss ? 12 : 8, 100, 10, 'drop'); fx({ k: 'ring', x: e.x, y: e.y, d: 0.45, r: e.splash, col: '#58b6ee' }); R.shake = 0.3; sfx('splash');
              if (K.boss) { ring(e, 8, 62, 10, 'drop'); R.blog.splash++; }   // korony: a second, slower ring
              for (var i = 0; i < (K.boss ? 6 : 3) && R.en.length < MAX_ENEMIES + 20; i++) makeEnemy('fly', e.x + rnd(-50, 50), e.y + rnd(-50, 50), K.boss && i % 2 ? 2 : 1);
            }
          }
        }
        return [vx, vy];
      }
      // ---------- Sowa ----------
      // a perch in the dark: OWL.perch units past the edge of the light, roughly on the owl's side of the hero
      function owlPerch(e) {
        var a = Math.atan2(e.y - R.y, e.x - R.x) + rnd(-1.1, 1.1), r = R.lightR + OWL.perch;
        e.px = R.x + clamp(Math.cos(a) * r, -(LW / 2 - 45), LW / 2 - 45); e.py = R.y + clamp(Math.sin(a) * r * 0.8, -(LH / 2 - 90), LH / 2 - 60);
        e.st = 'fly'; e.stT = 3.5;
      }
      // the hoot: rings of sound, "Hu! Hu!", the light shrinks (LIGHT.scare) for a moment; korony: a ring of feathers
      function owlHoot(e) {
        R.scare = LIGHT.scareT; R.blog.hoot++;
        fx({ k: 'hoot', x: e.x, y: e.y - 20, d: 1.1 });
        sfx('jump', 200);
        if (R.K.boss) { ring(e, 10, 115, 12, 'feather'); R.blog.feathers++; }
      }
      // ---------- Bałwan z robaczków ----------
      // a snowball (korony: three) towards where the hero will be in a moment; the ring shows where it lands
      function snowThrow(e) {
        var tx = R.x + R.vx * 0.35, ty = R.y + R.vy * 0.35, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
        if (d > SNOWMAN.reach) { tx = e.x + dx / d * SNOWMAN.reach; ty = e.y + dy / d * SNOWMAN.reach; }
        var list = [[tx, ty]];
        if (R.K.boss) { var nx = -dy / d * 85, ny = dx / d * 85; list.push([tx + nx, ty + ny], [tx - nx, ty - ny]); }
        var hy = e.y - (e.parts === 1 ? 30 : 60) * e.sc;
        list.forEach(function (p) { R.snow.push({ sx: e.x + e.face * 20, sy: hy, tx: p[0], ty: p[1], t: 0, d: SNOWMAN.fly, dmg: e.dmg * 1.1 }); });
        R.blog.snowballs += list.length;
        sfx('whoosh', 100);
      }
      function snowStep(dt) {
        for (var i = R.snow.length - 1; i >= 0; i--) {
          var s = R.snow[i]; s.t += dt;
          if (s.t < s.d) continue;
          R.snow.splice(i, 1);
          if (Math.hypot(R.x - s.tx, R.y - s.ty) < SNOWMAN.rad + 6) { R.blog.snowHit++; damageHero(s.dmg); }
          fx({ k: 'ring', x: s.tx, y: s.ty, d: 0.35, r: SNOWMAN.rad, col: '#fff' }); fx({ k: 'puff', x: s.tx, y: s.ty, d: 0.4, r: 18 });
          sfx('hit', 120);
        }
      }
      // a ball of the snowman breaks off (it gets smaller); korony: it falls apart into bugs
      function snowBreak(e, parts) {
        e.parts = parts; e.r = e.d.r * (0.55 + 0.15 * parts);
        fx({ k: 'puff', x: e.x, y: e.y - 40, d: 0.5, r: 30 }); fx({ k: 'ring', x: e.x, y: e.y, d: 0.45, r: 70, col: '#fff' });
        R.shake = Math.max(R.shake, 0.2); sfx('pop');
        if (!R.K.boss) return;
        R.blog.split++;
        for (var i = 0; i < SNOWMAN.split && R.en.length < MAX_ENEMIES + 20; i++) {
          var a = i * TAU / SNOWMAN.split, b = makeEnemy(i % 2 ? 'icebug' : 'flea', e.x + Math.cos(a) * 30, e.y + Math.sin(a) * 22, rollTier());
          b.kx = Math.cos(a) * 160; b.ky = Math.sin(a) * 120;
        }
        banner('Bałwan się sypie!', 1.6);
      }
      // ---------- Wielka Gąsienica's body ----------
      // the segments are boss parts in R.en (seg: true, head: the boss); the head keeps its path (trail, a point every
      // 4 units) and segment i stands (i + 1) x gap behind it on that path, so the body winds where the head went
      function catBody(H, B) {
        var d = Math.hypot(R.x - H.x, R.y - H.y) || 1, ux = (H.x - R.x) / d, uy = (H.y - R.y) / d, i;
        H.trail = []; H.segs = [];
        for (i = 0; i <= (B.segs + 1) * B.gap / 4; i++) H.trail.push([H.x + ux * i * 4, H.y + uy * i * 4]);
        for (i = 0; i < B.segs; i++) {
          var rr = B.segR - i * 0.7, sg = { id: R.nextId++, kind: H.kind, seg: true, boss: true, head: H, i: i, last: i === B.segs - 1, d: { r: rr, draw: drawCatSeg }, r: rr, rr: rr,
            x: H.x, y: H.y, hp: 1, maxHp: 1, xp: 0, kb: 0, kx: 0, ky: 0, flash: 0, born: BORN, face: 1, t: i * 0.4, st: 'go', stT: 0, cd: 0, orb: 0, sc: 1 };
          H.segs.push(sg); R.en.push(sg);
        }
        catTrail(H, 0);
      }
      function catTrail(H, dt) {
        var T = H.trail, p = T[0], dx = H.x - p[0], dy = H.y - p[1], d = Math.hypot(dx, dy), B = BOSS[H.kind];
        if (d > 200) { T.length = 0; T.push([H.x, H.y]); d = 0; }   // a jump (tests): start the path again
        while (d >= 4) { p = [p[0] + dx / d * 4, p[1] + dy / d * 4]; T.unshift(p); dx = H.x - p[0]; dy = H.y - p[1]; d = Math.hypot(dx, dy); }
        var need = Math.round((H.segs.length + 1) * B.gap / 4) + 2;
        if (T.length > need) T.length = need;
        for (var i = 0; i < H.segs.length; i++) {
          var sg = H.segs[i], k = Math.min(T.length - 1, Math.round((i + 1) * B.gap / 4)), q = T[k], q2 = T[Math.max(0, k - 2)];
          sg.x = q[0]; sg.y = q[1]; if (Math.abs(q2[0] - q[0]) > 0.3) sg.face = q2[0] > q[0] ? 1 : -1;
          sg.t += dt; if (sg.flash > 0) sg.flash -= dt;
          if (dt && Math.hypot(R.x - sg.x, R.y - 8 - sg.y) < sg.r + 9) damageHero(H.dmg * 0.8);
        }
      }
      // korony: every other segment shoots a hair out to each side
      function catHairs(H) {
        H.segs.forEach(function (sg, i) {
          if (i % 2) return;
          var pr = i ? H.segs[i - 1] : H, px = pr.x - sg.x, py = pr.y - sg.y, pl = Math.hypot(px, py) || 1, nx = -py / pl, ny = px / pl;
          [1, -1].forEach(function (k) { R.eshots.push({ k: 'hair', x: sg.x, y: sg.y, vx: nx * k * 125, vy: ny * k * 125, r: 5, dmg: 10, life: 2.4 }); });
        });
        H.bristle = 0.6; R.blog.hairs++; sfx('swap');
      }
      // five sticky silk balls in a fan towards the hero
      function silkFan(H, ux, uy) {
        var a = Math.atan2(uy, ux);
        for (var i = -2; i <= 2; i++) R.eshots.push({ k: 'silk', x: H.x + ux * 22, y: H.y + uy * 22, vx: Math.cos(a + i * 0.28) * 150, vy: Math.sin(a + i * 0.28) * 150, r: 7, dmg: 8, life: 3 });
        sfx('bubble');
      }
      // ---------- Skorpion's tail ----------
      // the ring goes where the hero is, but never further than SCORP.reach from the scorpion
      function scorpAim(e) {
        var dx = R.x - e.x, dy = R.y - e.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, SCORP.reach / d);
        e.tx = e.x + dx * k; e.ty = e.y + dy * k;
      }
      function scorpSting(e) {
        if (Math.hypot(R.x - e.tx, R.y - e.ty) < SCORP.rad + 6) damageHero(e.dmg * 1.2);
        fx({ k: 'sting', x: e.x - e.face * 10, y: e.y - 50, x2: e.tx, y2: e.ty, d: 0.25 });
        fx({ k: 'ring', x: e.tx, y: e.ty, d: 0.35, r: SCORP.rad, col: '#b5562d' }); fx({ k: 'puff', x: e.tx, y: e.ty, d: 0.35, r: 14 });
        R.shake = Math.max(R.shake, 0.15); sfx('hit', 80);
      }
      // korony (the mole): a second mound comes from the other side of the hero and bursts into a ring of clods
      // when the mole comes up
      function decoyMound(e) {
        var dx = R.x - e.x, dy = R.y - e.y, d = Math.hypot(dx, dy) || 1;
        R.mounds.push({ x: R.x + dx / d * 220, y: R.y + dy / d * 220, t: 0, d: 2.2 });
        R.blog.mound2++;
      }
      function mounds(dt) {
        for (var i = R.mounds.length - 1; i >= 0; i--) {
          var m = R.mounds[i], dx = R.x - m.x, dy = R.y - m.y, d = Math.hypot(dx, dy) || 1;
          m.t += dt;
          if (d > 26) { m.x += dx / d * 130 * dt; m.y += dy / d * 130 * dt; }
          if (m.t >= m.d) { R.mounds.splice(i, 1); ring(m, 10, 110, 12, 'clod'); fx({ k: 'ring', x: m.x, y: m.y, d: 0.4, r: 50, col: '#8a5a33' }); fx({ k: 'puff', x: m.x, y: m.y, d: 0.4, r: 22 }); }
        }
      }

      function enemies(dt) {
        var i, j, e, v = viewHalf(), far = 280, dec;
        for (i = R.en.length - 1; i >= 0; i--) {
          e = R.en[i];
          if (e.dead) { R.en.splice(i, 1); continue; }
          if (e.seg) continue;   // Wielka Gąsienica's body: moved with the head (catTrail)
          var frozen = R.freeze > 0 && !e.boss;   // the clock: bugs sleep (only knock-backs still move them)
          if (!frozen) e.t += dt;
          if (e.flash > 0) e.flash -= dt;
          if (e.orb > 0) e.orb -= dt;
          if (e.th > 0) e.th -= dt;
          if (e.mill > 0) e.mill -= dt;
          if (e.pit > 0) { e.pit -= dt; e.kx = e.ky = 0; }   // in a hole (Kopacz): nothing moves it
          if (e.born < BORN) { e.born += dt; continue; }
          if (frozen) { e.x += e.kx * dt; e.y += e.ky * dt; dec = Math.exp(-7 * dt); e.kx *= dec; e.ky *= dec; continue; }
          var dx = R.x - e.x, dy = R.y - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, vx = 0, vy = 0;
          if (e.boss) { var bv = bossAI(e, dt, ux, uy, d); vx = bv[0]; vy = bv[1]; }
          else if (e.ai === 'dash') {
            e.stT -= dt;
            if (e.st === 'go') { vx = ux * e.spd; vy = uy * e.spd; e.cd -= dt; if (d < 150 && e.cd <= 0) { e.st = 'aim'; e.stT = 0.55; } }
            else if (e.st === 'aim') { e.dx = ux; e.dy = uy; if (e.stT <= 0) { e.st = 'dash'; e.stT = 0.6; } }
            else { vx = e.dx * 235; vy = e.dy * 235; if (e.stT <= 0) { e.st = 'go'; e.cd = 2.2; } }
          } else if (e.ai === 'shoot') {
            if (d > 165) { vx = ux * e.spd; vy = uy * e.spd; }
            else { vx = -uy * e.spd * 0.5; vy = ux * e.spd * 0.5; }
            e.cd -= dt;
            if (e.cd <= 0 && d < 270) { e.cd = 3.2; R.eshots.push({ k: 'web', x: e.x, y: e.y, vx: ux * 95, vy: uy * 95, r: 6, dmg: 8, life: 3.4 }); }
          } else if (e.ai === 'skate') {   // the ice beetle: its speed turns to the hero slowly, so it slides past and back
            var sk = 1 - Math.exp(-1.5 * dt);
            e.vx = (e.vx || 0) + (ux * e.spd * 1.5 - (e.vx || 0)) * sk; e.vy = (e.vy || 0) + (uy * e.spd * 1.5 - (e.vy || 0)) * sk;
            vx = e.vx; vy = e.vy;
          } else if (e.ai === 'pit') {   // the antlion: walks up, digs a funnel near the hero and sits in it (FUNNEL)
            e.stT -= dt;
            if (e.st === 'go') {
              vx = ux * e.spd; vy = uy * e.spd; e.cd -= dt;
              if (e.cd <= 0 && d > FUNNEL.near[0] && d < FUNNEL.near[1] && funnelRoom(e)) digFunnel(e);
            } else { e.kx = e.ky = 0; if (e.stT <= 0) { e.st = 'go'; e.cd = FUNNEL.cd; e.kb = e.d.kb; } }
          } else {
            vx = ux * e.spd; vy = uy * e.spd;
            if (e.d.wob) { var wb = Math.sin(e.t * 5) * 0.7 * e.d.wob; vx += -uy * e.spd * wb; vy += ux * e.spd * wb; }
          }
          if (R.long && !e.boss) { var ls = longSpd(); vx *= ls; vy *= ls; }
          if (e.slow > 0) { e.slow -= dt; vx *= 0.45; vy *= 0.45; }
          if (e.daze > 0) { e.daze -= dt; vx = 0; vy = 0; }
          // Ogródek: walking round a garden thing it ran into
          if (e.det) { e.det.t -= dt; if (e.det.t <= 0) e.det = null; else if (vx || vy) { var sp0 = Math.hypot(vx, vy); vx += e.det.tx * sp0; vy += e.det.ty * sp0; } }
          var ox0 = e.x, oy0 = e.y;
          e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
          dec = Math.exp(-7 * dt); e.kx *= dec; e.ky *= dec;
          if (R.arena.obst && !e.d.air && !e.h && e.st !== 'under') {
            if (e.ghost > 0) e.ghost -= dt;
            else {
              var hitO = bugObst(e, vx, vy);
              if (e.boss) {   // a boss stuck behind a garden thing for a while climbs over it (it must always reach the hero)
                e.stuck = hitO && Math.hypot(e.x - ox0, e.y - oy0) < Math.hypot(vx, vy) * dt * 0.3 ? (e.stuck || 0) + dt : 0;
                if (e.stuck > 1.2) { e.stuck = 0; e.ghost = 2; }
              }
            }
          }
          if (e.segs) catTrail(e, dt);
          if (Math.abs(dx) > 3) e.face = (e.st === 'charge' || e.st === 'dash' || e.st === 'lunge' || e.st === 'swoop' ? e.dx : e.st === 'aim' && e.tx != null ? e.tx - e.x : dx) >= 0 ? 1 : -1;
          // lost far behind: come back from the edge of the screen
          if (!e.boss && (Math.abs(dx) > v[0] + far || Math.abs(dy) > v[1] + far)) {
            var p = spawnPos(); e.x = p[0]; e.y = p[1]; e.born = 0; e.det = null;
            if (!e.d.air) pushOut(e, e.r, e.r * 0.6);
            if (e.ai === 'pit' && e.st !== 'go') { e.st = 'go'; e.cd = FUNNEL.cd; e.kb = e.d.kb; }   // its funnel stays behind and fills in
          }
          if (d < e.r + 9 && !e.invuln && e.st !== 'under') damageHero(e.dmg * (e.st === 'charge' || e.st === 'lunge' || e.st === 'swoop' ? 1.3 : 1));
        }
        // bugs do not stand on one another
        var en = R.en, len = en.length;
        for (i = 0; i < len; i++) {
          e = en[i]; if (e.boss || e.born < BORN) continue;
          for (j = i + 1; j < len; j++) {
            var f = en[j]; if (f.boss || f.born < BORN) continue;
            var sx = f.x - e.x, sy = f.y - e.y, rr = (e.r + f.r) * 0.85;
            if (sx > rr || sx < -rr || sy > rr || sy < -rr) continue;
            var d2 = sx * sx + sy * sy;
            if (d2 < rr * rr && d2 > 0.01) { var dd = Math.sqrt(d2), push = (rr - dd) / dd * 0.25; e.x -= sx * push; e.y -= sy * push; f.x += sx * push; f.y += sy * push; }
          }
        }
      }

      function shots(dt) {
        var i, j, s, e;
        for (i = R.shots.length - 1; i >= 0; i--) {
          s = R.shots[i]; s.life -= dt;
          if (s.k === 'carrot') {
            s.age += dt; s.rot += dt * 14;
            if (s.age < 0.65) {
              var slow = Math.exp(-2 * dt); s.vx *= slow; s.vy *= slow;
              if (s.curl) { var cc = Math.cos(s.curl * dt), cs = Math.sin(s.curl * dt), ovx = s.vx; s.vx = ovx * cc - s.vy * cs; s.vy = ovx * cs + s.vy * cc; }
            }
            else {
              if (!s.back) { s.back = true; s.hit = {}; }
              var bx = R.x - s.x, by = R.y - 12 - s.y, bd = Math.hypot(bx, by) || 1, sp = Math.min(460, 140 + (s.age - 0.65) * 620);
              s.vx = bx / bd * sp; s.vy = by / bd * sp;
              if (bd < 16) { R.shots.splice(i, 1); continue; }
            }
          }
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.life <= 0) { R.shots.splice(i, 1); continue; }
          for (j = R.en.length - 1; j >= 0; j--) {
            e = R.en[j];
            if (s.hit[part(e).id] || e.dead) continue;
            var dx = e.x - s.x, dy = e.y - s.y, rr = e.r + s.r;
            if (dx * dx + dy * dy < rr * rr) {
              s.hit[part(e).id] = 1;
              var sv = Math.hypot(s.vx, s.vy) || 1;
              hurt(e, s.dmg, s.vx / sv, s.vy / sv, 70);
              if (--s.pierce < 0) { R.shots.splice(i, 1); break; }
            }
          }
        }
        for (i = R.lobs.length - 1; i >= 0; i--) {
          s = R.lobs[i]; s.t += dt;
          if (s.t >= s.d) { blast(s.tx, s.ty, s.rad, s.dmg, 150); fx({ k: 'boom', x: s.tx, y: s.ty, d: 0.3, r: s.rad }); sfx('hit', 120); R.lobs.splice(i, 1); }
        }
        for (i = R.eshots.length - 1; i >= 0 && !(R.freeze > 0); i--) {   // the clock stops the bugs' shots too
          s = R.eshots[i]; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
          var hx = R.x - s.x, hy = R.y - 10 - s.y;
          if (hx * hx + hy * hy < (s.r + 9) * (s.r + 9) && R.inv <= 0) {
            if (s.k === 'silk' && !god) { R.silk = SILK.dur; R.blog.silk++; }   // sticky: the hero runs slower for a moment
            damageHero(s.dmg); R.eshots.splice(i, 1); continue;
          }
          if (s.life <= 0) R.eshots.splice(i, 1);
        }
      }

      function pickups(dt) {
        var pk = R.pick * (R.dash > 0 ? DASH.pick : 1), i;   // Zryw: dashing collects from further
        if (R.t < R.magT) pk = Math.max(pk, MAGNET_PULL);   // the start magnet (talent)
        var p2 = pk * pk;
        for (i = R.gems.length - 1; i >= 0; i--) {
          var gm = R.gems[i], dx = R.x - gm.x, dy = R.y - 8 - gm.y, d2 = dx * dx + dy * dy;
          if (!gm.pull && d2 < p2) { gm.pull = true; gm.sp = 60; if (R.tr === 'zbieraczka' && d2 > R.pick0 * R.pick0) R.trN++; }
          if (gm.pull) {
            var d = Math.sqrt(d2) || 1; gm.sp = Math.min(520, gm.sp + 900 * dt);
            gm.x += dx / d * gm.sp * dt; gm.y += dy / d * gm.sp * dt;
            if (d < 14 && gm.sp > 0) {
              R.gems.splice(i, 1); gainXp(gm.v);
              if (R.tr === 'policzki' && !gm.bonus) { R.cheekN++; R.cheekXp += gm.v; if (R.cheekN >= CHEEK.n) cheekBurst(); }
            }
          }
        }
        for (i = R.drops.length - 1; i >= 0; i--) {
          var dr = R.drops[i]; dr.t += dt;
          if (!dr.ok) { dr.ok = true; if (dr.k !== 'seed') pushOut(dr, 22); }   // Ogródek: never left on a garden bed
          if (dr.k === 'seed') {   // seeds fly in like dew (the pickup radius, a magnet)
            var sx = R.x - dr.x, sy = R.y - 8 - dr.y, sd = Math.hypot(sx, sy) || 1;
            if (!dr.pull && sd < pk) { dr.pull = true; dr.sp = 60; }
            if (dr.pull) { dr.sp = Math.min(520, dr.sp + 900 * dt); dr.x += sx / sd * dr.sp * dt; dr.y += sy / sd * dr.sp * dt; }
            if (sd < 16 && dr.pull && dr.sp > 0) {
              R.drops.splice(i, 1);
              if (!dr.deco) { R.seeds++; fx({ k: 'text', x: R.x, y: R.y - 44, d: 0.8, s: '+1', col: '#8a5a1e' }); sfx('coin'); }
            }
            continue;
          }
          if (Math.hypot(R.x - dr.x, R.y - 8 - dr.y) < 24) {
            R.drops.splice(i, 1);
            if (dr.k === 'berry') { R.hp = Math.min(R.maxHp, R.hp + 25); fx({ k: 'text', x: R.x, y: R.y - 40, d: 0.9, s: '+zdrowie', col: RED }); sfx('harvest'); }
            else if (dr.k === 'magnet') {
              R.gems.forEach(function (q) { if (!q.pull) { q.pull = true; q.sp = 200; } });
              R.drops.forEach(function (q) { if (q.k === 'seed' && !q.pull) { q.pull = true; q.sp = 200; } });
              sfx('combo');
            }
            else { R.pending.push('gift'); sfx('open'); }
          }
        }
      }
      // ---------- Pustynia: the antlions' funnels (FUNNEL) ----------
      // room for one more funnel: not too many, and not over another one
      function funnelRoom(e) {
        if (R.funnels.length >= FUNNEL.max) return false;
        for (var i = 0; i < R.funnels.length; i++) { var f = R.funnels[i]; if (Math.hypot(f.x - e.x, f.y - e.y) < (f.rad + FUNNEL.rad * e.sc) * 1.1) return false; }
        return true;
      }
      // the antlion stops, the funnel grows around it for FUNNEL.dig s (harmless), then it sits in the middle
      function digFunnel(e) {
        e.st = 'dig'; e.stT = FUNNEL.dig + FUNNEL.life; e.kb = 0;
        R.funnels.push({ x: e.x, y: e.y + e.r * 0.4, rad: FUNNEL.rad * e.sc, t: 0, warm: FUNNEL.dig, end: -1, own: e });
        R.blog.pits++;
        sfx('land', 200);
      }
      // every step: the funnels grow and go (an antlion chased away = its funnel fills in); inside one the hero is slowed
      // and pulled towards the middle (not while the clock has the bugs asleep). Sets funSlow and the drift for the
      // next step's running (the storm adds its wind in hazards)
      function funnels(dt) {
        R.driftX = R.driftY = 0; R.funSlow = 1;
        for (var i = R.funnels.length - 1; i >= 0; i--) {
          var f = R.funnels[i], e = f.own;
          f.t += dt;
          if (e.st === 'dig' && f.t >= f.warm) e.st = 'pit';
          if (f.end < 0 && (e.dead || (e.st !== 'dig' && e.st !== 'pit'))) f.end = f.t;
          if (f.end >= 0 && f.t - f.end > 0.5) { R.funnels.splice(i, 1); continue; }
          if (f.end >= 0 || f.t < f.warm || R.freeze > 0) continue;
          var dx = f.x - R.x, dy = f.y - R.y, q = Math.hypot(dx / f.rad, dy / (f.rad * 0.62));
          if (q >= 1) continue;
          var d = Math.hypot(dx, dy), p = FUNNEL.pull * (0.45 + 0.55 * (1 - q));
          if (d > 3) { R.driftX += dx / d * p; R.driftY += dy / d * p; }
          R.funSlow = FUNNEL.slow; R.blog.inPit += dt;
        }
      }
      // ---------- Nocny las: the light and the wild fireflies (LIGHT) ----------
      // the light grows with the hero's own firefly and a caught one, shrinks while Sowa's hoot scares it and (crown 3)
      // fades by itself after the last firefly; it follows its target smoothly
      function lightStep(dt) {
        if (!R.arena.dark) return;
        if (R.boostT > 0) R.boostT -= dt;
        if (R.scare > 0) R.scare -= dt;
        var T = TWISTS[R.arena.id], k = 1;
        if (R.K.twist && T && T.dim && R.t >= T.from) {
          if (!R.hazSaid) { R.hazSaid = true; banner(T.warn, 2.4, CROWN_TINT); R.blog.haz++; }
          R.dimT += dt; k = Math.max(T.min, 1 - R.dimT / T.fade * (1 - T.min));
        }
        R.dimK = k;
        var own = upLv('burza') ? LIGHT.burza : upLv('swietlik') ? LIGHT.fly : 0;
        var tgt = LIGHT.r * (1 + own) * k * (R.boostT > 0 ? LIGHT.boost : 1) * (R.scare > 0 ? LIGHT.scare : 1);
        R.lightR += (tgt - R.lightR) * (1 - Math.exp(-(R.scare > 0 && tgt < R.lightR ? 10 : 3) * dt));
        // wild fireflies: a new one now and then, they wander slowly and come a little towards the hero when close
        R.flyT -= dt;
        if (R.flyT <= 0) { R.flyT = LIGHT.every; if (R.flies.length < LIGHT.max) spawnFly(); }
        for (var i = R.flies.length - 1; i >= 0; i--) {
          var f = R.flies[i], dx = R.x - f.x, dy = R.y - 14 - f.y, d = Math.hypot(dx, dy) || 1;
          f.t += dt; f.a += Math.sin(f.t * 1.3 + f.ph) * dt * 1.6;
          f.x += Math.cos(f.a) * 16 * dt; f.y += Math.sin(f.a) * 12 * dt;
          if (d < 70) { f.x += dx / d * 30 * dt; f.y += dy / d * 30 * dt; }
          if (d < LIGHT.touch) { R.flies.splice(i, 1); catchFly(f); continue; }
          if (f.t > LIGHT.life || d > 700) R.flies.splice(i, 1);
        }
      }
      // a wild firefly somewhere in the dark around the hero (near: right next to it, the test hook)
      function spawnFly(near) {
        var a = rnd(0, TAU), d = near ? 60 : rnd(LIGHT.dist[0], LIGHT.dist[1]);
        var f = { x: R.x + Math.cos(a) * d, y: R.y - 14 + Math.sin(a) * d * 0.8, t: 0, a: rnd(0, TAU), ph: rnd(0, 6) };
        R.flies.push(f);
        return f;
      }
      function catchFly(f) {
        R.boostT = Math.min(LIGHT.boostMax, Math.max(0, R.boostT) + LIGHT.boostT); R.dimT = 0; R.blog.flies++;
        fx({ k: 'ring', x: R.x, y: R.y - 12, d: 0.5, r: 90, col: '#fff27a' });
        if (R.blog.flies === 1) banner('Świetlik świeci! Jaśniej!', 1.8, GOLD);
        sfx('star', 120);
      }
      // ---------- korony: the crown-3 twist of the land (TWISTS) ----------
      // a new one ahead of the hero (near: right next to it and already awake, the test hook)
      function spawnHazard(near) {
        var T = TWISTS[R.arena.id]; if (!T) return false;
        if (T.storm) { startStorm(T); return true; }
        if (T.dim) { R.dimT = T.fade; if (!R.hazSaid) { R.hazSaid = true; banner(T.warn, 2.4, CROWN_TINT); } R.blog.haz++; return true; }   // the light is faded at once
        var a = near ? rnd(0, TAU) : Math.atan2(R.ay, R.ax) + rnd(-1.1, 1.1), d = near ? 50 : rnd(T.dist[0], T.dist[1]);
        var h = { x: R.x + Math.cos(a) * d, y: R.y + Math.sin(a) * d * 0.8, t: near ? T.warm : 0, hatchT: T.hatch ? rnd(1, T.hatch) : 0 };
        pushOut(h, T.rad * 0.7);   // Ogródek: not on a garden bed
        R.haz.push(h);
        if (!R.hazSaid) { R.hazSaid = true; banner(T.warn, 2.2, CROWN_TINT); }
        R.blog.haz++;
        return true;
      }
      // Pustynia (crown 3): a sandstorm; its wind blows one way the whole storm
      function startStorm(T) {
        R.storm = { t: 0, a: rnd(0, TAU) }; R.hazT = R.t + T.every;
        if (!R.hazSaid) { R.hazSaid = true; banner(T.warn, 2.2, CROWN_TINT); }
        R.blog.haz++; sfx('whoosh');
        return R.storm;
      }
      function stormK() { var T = TWISTS[R.arena.id], S = R.storm; return S && T && T.storm ? clamp(Math.min(S.t, T.dur - S.t) / T.fade, 0, 1) : 0; }
      function stormStep(T, dt) {
        var S = R.storm || (R.t >= R.hazT ? startStorm(T) : null);
        if (!S) return;
        S.t += dt;
        if (S.t >= T.dur) { R.storm = null; return; }
        var k = stormK();
        R.driftX += Math.cos(S.a) * T.push * k; R.driftY += Math.sin(S.a) * T.push * k;
        R.blog.storm += dt;
      }
      // every step of the run: new ones come, old ones go; inside one the hero is slowed (hazSlow, used by the next
      // step's running) or stung; puddles hatch mosquitoes (not while the clock has the bugs asleep)
      function hazards(dt) {
        var T = TWISTS[R.arena.id], inside = false, i, h, dx, dy;
        R.hazSlow = 1;
        if (!T || !R.K.twist) return;
        if (T.storm) { stormStep(T, dt); return; }
        if (T.dim) return;   // Nocny las: in lightStep
        if (R.t >= R.hazT) { R.hazT = R.t + T.every; if (R.haz.length < T.max) spawnHazard(); }
        if (R.stingT > 0) R.stingT -= dt;
        for (i = R.haz.length - 1; i >= 0; i--) {
          h = R.haz[i]; h.t += dt;
          if (h.t >= T.life) { R.haz.splice(i, 1); continue; }
          if (h.t < T.warm || h.t > T.life - 0.6) continue;   // fading in or out: harmless
          dx = (R.x - h.x) / T.rad; dy = (R.y - h.y) / (T.rad * 0.62);
          if (dx * dx + dy * dy < 1) inside = true;
          if (T.hatch && !(R.freeze > 0) && (h.hatchT -= dt) <= 0) {
            h.hatchT = T.hatch;
            if (R.en.length < MAX_ENEMIES) { makeEnemy('mosq', h.x, h.y - 6, rollTier()); R.blog.hatched++; }
          }
        }
        if (!inside) return;
        if (T.slow) { R.hazSlow = T.slow; R.blog.slowed += dt; }
        if (T.sting && R.stingT <= 0) { R.stingT = T.tick; stingHero(T.sting); }
      }
      // nettles: a small sting that skips the hit rules (no safe moment after it, no shove)
      function stingHero(d) {
        if (god || state !== 'run' || R.shell > 0) return;
        R.hp -= d; R.ouch = 0.3; R.blog.sting++;
        fx({ k: 'text', x: R.x, y: R.y - 44, d: 0.6, s: 'Au!', col: '#2f7d3a' }); sfx('hit', 250);
        if (R.hp > 0) return;
        if (R.tr === 'zycia' && !R.lifeUsed) { getUp(); return; }
        R.hp = 0; state = 'down'; R.endT = 0; sfx('lose');
      }
      // ---------- meadow events ----------
      // kind: a key of EVENTS, or null = a random one (not the last one, no ladybug after LADY max); near: next to the hero
      function spawnEvent(kind, near) {
        var keys = Object.keys(EVENTS).filter(function (k) { return !(EVENTS[k].max && R.ladyN >= EVENTS[k].max); });
        if (kind && keys.indexOf(kind) < 0) return false;
        if (!kind) {
          var list = keys.length > 1 ? keys.filter(function (k) { return k !== R.evLast; }) : keys, sum = 0, x, i;
          if (!list.length) return false;
          list.forEach(function (k) { sum += EVENTS[k].w; });
          x = Math.random() * sum;
          for (i = 0; i < list.length - 1; i++) { x -= EVENTS[list[i]].w; if (x <= 0) break; }
          kind = list[i];
        }
        var a = Math.random() * TAU, d = near ? 70 : rnd(EVENT_DIST[0], EVENT_DIST[1]), E = EVENTS[kind];
        R.ev = { k: kind, x: R.x + Math.cos(a) * d, y: R.y + Math.sin(a) * d * 0.8, t: 0, prog: 0 };
        pushOut(R.ev, 34);
        R.evLast = kind; R.evT = R.t + rnd(EVENT_EVERY[0], EVENT_EVERY[1]);
        banner(E.hello, 2, E.col); sfx('pop');
        return true;
      }
      function useEvent(ev) {
        var E = EVENTS[ev.k];
        R.ev = null;
        banner(E.used, 2, E.col);
        fx({ k: 'ring', x: ev.x, y: ev.y, d: 0.5, r: 60, col: E.col });
        if (ev.k === 'dzwonek') { R.wave = { x: R.x, y: R.y, t: 0, d: 0.8, max: Math.hypot(LW / 2, LH / 2) + 30, hit: {} }; R.shake = 0.2; sfx('clear'); }
        else if (ev.k === 'zegar') { R.freeze = E.freeze; sfx('combo'); }
        else { R.ladyN++; R.ladies.push({ cd: 0.5 }); sfx('star'); }
      }
      function events(dt) {
        if (R.freeze > 0) R.freeze = Math.max(0, R.freeze - dt);
        if (R.wave) bellWave(dt);
        var ev = R.ev;
        if (!ev) { if (R.t >= R.evT && (!R.bossCame || R.long)) spawnEvent(); return; }
        var E = EVENTS[ev.k], d = Math.hypot(R.x - ev.x, R.y - 10 - ev.y);
        ev.t += dt;
        if (E.hold) {   // stand next to it: the ring fills (and slowly empties when the hero runs off)
          ev.prog = d < E.touch ? Math.min(1, ev.prog + dt / E.hold) : Math.max(0, ev.prog - dt / E.hold / 2);
          if (ev.prog >= 1) { useEvent(ev); return; }
        } else if (d < E.touch) { useEvent(ev); return; }
        if (ev.t >= EVENT_LIFE && ev.prog <= 0) { R.ev = null; fx({ k: 'puff', x: ev.x, y: ev.y - 12, d: 0.4, r: 16 }); }
      }
      // the bell's ring: every ordinary bug on the screen it passes runs away (= chased away, dew as usual);
      // a crowned bug loses EVENTS.dzwonek.elite of its health, the boss nothing
      function bellWave(dt) {
        var w = R.wave, k, rad, i, e, dx, dy, hx = LW / 2 + 10, hy = LH / 2 + 10;
        w.t += dt; k = Math.min(1, w.t / w.d); rad = w.max * (1 - (1 - k) * (1 - k));
        for (i = R.en.length - 1; i >= 0; i--) {
          e = R.en[i]; if (e.dead || e.boss || w.hit[e.id]) continue;
          dx = e.x - w.x; dy = e.y - w.y;
          if (Math.abs(dx) > hx || Math.abs(dy) > hy || dx * dx + dy * dy > rad * rad) continue;
          w.hit[e.id] = 1;
          if (e.elite) { e.hp -= e.maxHp * EVENTS.dzwonek.elite; e.flash = 0.2; if (e.hp <= 0) kill(e); }
          else kill(e);
        }
        if (w.t >= w.d) R.wave = null;
      }
      function ladyPos(i) { var a = R.t * 2.2 + i * TAU / Math.max(2, R.ladies.length); return [R.x + Math.cos(a) * 46, R.y - 26 + Math.sin(a) * 20, -Math.sin(a)]; }
      function ladies(dt) {
        for (var i = 0; i < R.ladies.length; i++) {
          var L = R.ladies[i]; L.cd -= dt; if (L.cd > 0) continue;
          var p = ladyPos(i), t = nearestTo(p[0], p[1], LADY.range);
          if (!t) { L.cd = 0.2; continue; }
          var a = Math.atan2(t.y - p[1], t.x - p[0]);
          R.shots.push({ k: 'dot', x: p[0], y: p[1], vx: Math.cos(a) * LADY.spd, vy: Math.sin(a) * LADY.spd, r: 4, dmg: LADY.dmg, pierce: 0, life: 1, hit: {} });
          L.cd = LADY.cd;
        }
      }
      function gainXp(v) {
        R.xp += v; sfx('bubble', 60);
        while (R.xp >= R.need) { R.xp -= R.need; R.lvl++; R.need = needFor(R.lvl); R.pending.push('lvl'); }
      }

      // ---------- the loop ----------
      function update(dt) {
        clock += dt;
        if (state === 'menu' || !R) { idleX += dt * 14; return; }
        var i;
        for (i = R.fx.length - 1; i >= 0; i--) { R.fx[i].t += dt; if (R.fx[i].t >= R.fx[i].d) R.fx.splice(i, 1); }
        if (R.shake > 0) R.shake -= dt;
        if (R.banner) { R.banner.t += dt; if (R.banner.t > R.banner.d) R.banner = null; }
        if (state === 'down' || state === 'win') {
          R.endT += dt;
          if (state === 'win' && R.en.length) { var e = R.en.pop(); fx({ k: 'puff', x: e.x, y: e.y, d: 0.35, r: e.r }); if (!e.boss && !e.dead) { R.kills++; albumAdd(e); } R.eshots = []; }
          if (state === 'win') pickups(dt);
          if (R.endT > (state === 'win' ? 2.2 : 1.4)) { if (state === 'win') openStay(); else finish(); }
          return;
        }
        if (state !== 'run') return;
        R.t += dt;
        // running
        var mx = 0, my = 0;
        if (dbgMove) { mx = dbgMove[0]; my = dbgMove[1]; }
        else if (joy.on) {
          var jx = joy.x - joy.ox, jy = joy.y - joy.oy, jl = Math.hypot(jx, jy);
          if (jl > 6) { var m = Math.min(1, jl / 36); mx = jx / jl * m; my = jy / jl * m; }
        } else {
          mx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
          my = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
          var kl = Math.hypot(mx, my); if (kl > 1) { mx /= kl; my /= kl; }
        }
        R.moving = !!(mx || my) && !(R.shell > 0);   // in the shell (Skorupa) the hero cannot walk
        // korony: webs, puddles and sprinklers slow the hero; Pustynia: funnels; Ogródek: Wielka Gąsienica's silk
        var slow = R.hazSlow * R.funSlow * (R.silk > 0 ? SILK.slow : 1);
        var sp = R.spd * (R.dash > 0 ? 1 + DASH.k : 1) * slow;
        if (R.arena.ice) {   // Zima: the speed turns to where the child steers (ICE), and glides on when nobody steers
          var tx = R.moving ? mx * sp : 0, ty = R.moving ? my * sp : 0;
          var gr = R.moving ? ICE.grip * (R.vx * tx + R.vy * ty < 0 ? ICE.turn : 1) : ICE.slide, gk = 1 - Math.exp(-gr * dt);
          R.vx += (tx - R.vx) * gk; R.vy += (ty - R.vy) * gk;
          R.x += R.vx * dt; R.y += R.vy * dt;
        } else if (R.moving) { R.vx = mx * sp; R.vy = my * sp; R.x += R.vx * dt; R.y += R.vy * dt; }
        else R.vx = R.vy = 0;
        if (R.moving) {
          R.walk += dt * (R.dash > 0 ? 20 : 14);
          var ml = Math.hypot(mx, my); R.ax = mx / ml; R.ay = my / ml;
          if (Math.abs(mx) > 0.15) R.face = mx > 0 ? 1 : -1;
        }
        // the funnels' pull and the storm's wind, never more than DRIFT of the hero's own speed (walking out always works)
        var dl = Math.hypot(R.driftX, R.driftY);
        if (dl > 0) { var dk = Math.min(1, R.spd * slow * DRIFT / dl); R.x += R.driftX * dk * dt; R.y += R.driftY * dk * dt; }
        pushOut(R, HERO_R);   // Ogródek: the garden things stop the hero
        if (R.silk > 0) R.silk -= dt;
        if (R.inv > 0) R.inv -= dt;
        if (R.ouch > 0) R.ouch -= dt;
        if (R.regen) R.hp = Math.min(R.maxHp, R.hp + R.regen * dt);
        spawnStep(dt);
        traits(dt);
        weapons(dt);
        weapons2();
        supers(dt);
        ladies(dt);
        zones(dt);
        enemies(dt);
        mounds(dt);
        shots(dt);
        pickups(dt);
        funnels(dt);
        snowStep(dt);
        lightStep(dt);
        if (state === 'run') hazards(dt);
        if (state === 'run') events(dt);
        if (state === 'run' && R.pending.length) openChoice();
      }

      // ---------- drawing ----------
      function text(s, x, y, size, col, align, strokeW) {
        g.font = size + 'px ' + FONT; g.textAlign = align || 'left'; g.textBaseline = 'middle';
        if (strokeW) { g.lineWidth = strokeW; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.strokeText(s, x, y); }
        g.fillStyle = col; g.fillText(s, x, y);
      }
      function rr(x, y, w, h, r) {
        g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
      }
      var DECOR = {
        tuft: function () { line(g, [-4, 0, -6, -7], 1.6, '#4f9a3c'); line(g, [0, 0, 0, -9], 1.6, '#4f9a3c'); line(g, [4, 0, 6, -7], 1.6, '#4f9a3c'); },
        daisy: function () { for (var i = 0; i < 6; i++) ball(g, Math.cos(i * TAU / 6) * 4, -6 + Math.sin(i * TAU / 6) * 4, 2.6, '#fff', 0); ball(g, 0, -6, 2.4, '#f2b51d', 0); },
        tulip: function () { line(g, [0, 0, 0, -9], 1.6, '#3f8f45'); ell(g, 0, -12, 3.5, 4.5, '#e2533f', 0); },
        clover: function () { ball(g, -3, -3, 3, '#5fb04a', 0); ball(g, 3, -3, 3, '#5fb04a', 0); ball(g, 0, -7, 3, '#5fb04a', 0); },
        fern: function () { for (var i = -2; i <= 2; i++) line(g, [0, 0, i * 5, -10 + Math.abs(i) * 2], 2, '#3f7f3c'); },
        shroom: function () { g.fillStyle = '#f6ead2'; g.fillRect(-2, -6, 4, 6); g.beginPath(); g.arc(0, -6, 6.5, Math.PI, 0); g.closePath(); g.fillStyle = '#cf412d'; g.fill(); ball(g, -2, -9, 1.2, '#fff', 0); ball(g, 3, -8, 1, '#fff', 0); },
        leaf: function () { ell(g, 0, -2, 6, 3, '#c98a3a', 0, 0.5); line(g, [-5, -4, 5, 0], 1, '#9a6424'); },
        pebble: function () { ell(g, 0, -2, 6, 4, '#b9bfc9', 0); ell(g, -1, -3, 3, 1.5, '#d6dbe3', 0); },
        reed: function () { line(g, [-3, 0, -4, -16], 1.8, '#5d9440'); line(g, [3, 0, 5, -13], 1.8, '#5d9440'); ell(g, -4, -17, 2, 4.5, '#7a4a26', 0); },
        lily: function () { ell(g, 0, 0, 17, 10, '#8fcdf0', 0); ell(g, 2, 1, 8, 5, '#5fae55', 0); ball(g, 5, -1, 2.2, '#f7b6cf', 0); },
        sprout: function () { line(g, [0, 0, 0, -7], 1.6, '#3f8f45'); ell(g, -3.5, -8, 3.6, 2, '#6cc04f', 0, -0.5); ell(g, 3.5, -8, 3.6, 2, '#6cc04f', 0, 0.5); },
        ripple: function () { g.lineCap = 'round'; g.lineWidth = 1.8; g.strokeStyle = '#dcb877'; g.beginPath(); g.arc(0, 6, 14, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.beginPath(); g.arc(6, 12, 12, Math.PI * 1.25, Math.PI * 1.75); g.stroke(); },
        cactus: function () {
          g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -17); g.moveTo(0, -8); g.lineTo(-5, -8); g.lineTo(-5, -12); g.moveTo(0, -10); g.lineTo(5, -10); g.lineTo(5, -15);
          g.lineWidth = 6.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#5fae55'; g.stroke();
          ball(g, 0, -18, 1.6, '#f7b6cf', 0);
        },
        stone: function () { ell(g, 0, -2, 6.5, 4, '#c9a27a', 0); ell(g, -1.5, -3.5, 3, 1.4, '#e2c39c', 0); },
        nshroom: function () {   // Nocny las: little glowing mushrooms
          g.globalAlpha = 0.35; ball(g, 0, -7, 11, '#9fe8ff', 0); g.globalAlpha = 1;
          g.fillStyle = '#e9f2f6'; g.fillRect(-1.6, -6, 3.2, 6); g.beginPath(); g.arc(0, -6, 5.5, Math.PI, 0); g.closePath(); g.fillStyle = '#7fd6f0'; g.fill();
          g.fillStyle = '#e9f2f6'; g.fillRect(5, -3.5, 2.2, 3.5); g.beginPath(); g.arc(6.1, -3.5, 3.4, Math.PI, 0); g.closePath(); g.fillStyle = '#9fe8ff'; g.fill();
        },
        moss: function () { ball(g, -4, -2, 4, '#3f6b52', 0); ball(g, 2, -3, 5, '#467a5c', 0); ball(g, 7, -1, 3, '#3f6b52', 0); },
        drift: function () { ell(g, 0, -2, 16, 6, '#f7fbff', 0); ell(g, 3, 0, 12, 3.2, '#c6dcf0', 0); },   // Zima: a little snow drift
        twig: function () { line(g, [-8, 0, 7, -3], 1.8, '#8a6a4a'); line(g, [0, -1.5, 3, -7], 1.4, '#8a6a4a'); ball(g, 3, -7.5, 1.6, '#fff', 0); },
        sparkle: function () { star(g, 0, -3, 3.4, '#fff', 0); g.globalAlpha = 0.6; star(g, 9, 2, 2.2, '#bfe3fa', 0); g.globalAlpha = 1; },
        shrub: function () { line(g, [-5, 0, -8, -6], 1.5, '#b59a52'); line(g, [0, 0, 0, -8], 1.5, '#a68a44'); line(g, [5, 0, 8, -6], 1.5, '#b59a52'); line(g, [-2, -4, -5, -9], 1.2, '#b59a52'); }
      };
      function drawGround(cx, cy) {
        var A = R ? R.arena : ARENAS[save.arena], tk = R ? R.K.tint : crownSel(save.arena) ? CROWNS[crownSel(save.arena) - 1].tint : 0;
        var TC = A.tint || CROWN_TINT;   // Zima: the snow turns a colder blue instead of red
        g.fillStyle = tk ? mixCol(A.ground, TC, tk) : A.ground; g.fillRect(0, 0, LW + 1, LH + 1);   // korony: darker, redder
        var C = 96, x0 = Math.floor(cx / C) - 1, x1 = Math.floor((cx + LW) / C) + 1, y0 = Math.floor(cy / C) - 1, y1 = Math.floor((cy + LH) / C) + 1, ix, iy, k;
        g.fillStyle = tk ? mixCol(A.patch, TC, tk) : A.patch;
        for (iy = y0; iy <= y1; iy++) for (ix = x0; ix <= x1; ix++) {
          if (cellRnd(ix, iy, 0) < 0.45) { g.beginPath(); g.ellipse(ix * C + cellRnd(ix, iy, 1) * C - cx, iy * C + cellRnd(ix, iy, 2) * C - cy, 30 + cellRnd(ix, iy, 3) * 26, 16 + cellRnd(ix, iy, 4) * 12, 0, 0, TAU); g.fill(); }
        }
        for (iy = y0; iy <= y1; iy++) for (ix = x0; ix <= x1; ix++) {
          var n = cellRnd(ix, iy, 5) < 0.3 ? 0 : cellRnd(ix, iy, 5) < 0.8 ? 1 : 2;
          for (k = 0; k < n; k++) {
            g.save(); g.translate(ix * C + cellRnd(ix, iy, 6 + k * 3) * C - cx, iy * C + cellRnd(ix, iy, 7 + k * 3) * C - cy);
            DECOR[A.decor[(cellRnd(ix, iy, 8 + k * 3) * A.decor.length) | 0]](); g.restore();
          }
        }
      }
      function shadow(x, y, rx) { g.fillStyle = 'rgba(29,47,111,.16)'; g.beginPath(); g.ellipse(x, y, rx, rx * 0.4, 0, 0, TAU); g.fill(); }
      function drawEnemy(e) {
        var born = clamp(e.born / BORN, 0, 1), sc = e.sc * (0.3 + 0.7 * born), air = e.d.air ? 10 + Math.sin(e.t * 6) * 2.5 : 0;
        if (e.kind === 'ropucha' && e.st === 'jump') {
          var sr = e.splash || 64;
          g.strokeStyle = RED; g.lineWidth = 2.5; g.setLineDash([7, 6]); g.beginPath(); g.arc(e.tx, e.ty, sr, 0, TAU); g.stroke(); g.setLineDash([]);
          g.fillStyle = 'rgba(207,65,45,.14)'; g.beginPath(); g.arc(e.tx, e.ty, sr * (1 - e.stT / e.jd), 0, TAU); g.fill();
        }
        if (e.kind === 'dzik' && e.st === 'aim') {
          g.save(); g.translate(e.x, e.y); g.rotate(Math.atan2(e.dy, e.dx)); g.fillStyle = 'rgba(207,65,45,.22)'; g.fillRect(0, -24, 350, 48); g.restore();
        }
        if (e.kind === 'gasienica' && e.st === 'rear' && !e.seg) {   // where the lunge goes, with an arrow at its end
          g.save(); g.translate(e.x, e.y); g.rotate(Math.atan2(e.dy, e.dx));
          g.beginPath(); g.moveTo(0, -24); g.lineTo(214, -24); g.lineTo(214, -32); g.lineTo(242, 0); g.lineTo(214, 32); g.lineTo(214, 24); g.lineTo(0, 24); g.closePath();
          g.fillStyle = 'rgba(207,65,45,.24)'; g.fill(); g.setLineDash([8, 6]); g.lineWidth = 2.5; g.strokeStyle = 'rgba(207,65,45,.8)'; g.stroke(); g.setLineDash([]); g.restore();
        }
        if (e.kind === 'skorpion' && e.st === 'aim') {   // the sting's ring: dashed while it follows the hero, solid once it stays
          var lk = e.stT <= SCORP.lock, ak = 1 - e.stT / (e.aimD || SCORP.aim);
          g.fillStyle = 'rgba(207,65,45,' + (lk ? 0.3 : 0.12) + ')'; g.beginPath(); g.ellipse(e.tx, e.ty, SCORP.rad, SCORP.rad * 0.7, 0, 0, TAU); g.fill();
          g.fillStyle = 'rgba(207,65,45,.2)'; g.beginPath(); g.ellipse(e.tx, e.ty, SCORP.rad * clamp(ak, 0, 1), SCORP.rad * 0.7 * clamp(ak, 0, 1), 0, 0, TAU); g.fill();
          g.strokeStyle = RED; g.lineWidth = lk ? 4 : 2.5; if (!lk) g.setLineDash([7, 6]);
          g.beginPath(); g.ellipse(e.tx, e.ty, SCORP.rad, SCORP.rad * 0.7, 0, 0, TAU); g.stroke(); g.setLineDash([]);
          if (lk) text('!', e.tx, e.ty - 2, 26, RED, 'center', 5);
        }
        var pit = e.pit > 0 || (e.ai === 'pit' && (e.st === 'pit' || e.st === 'dig'));   // in a hole (Kopacz) or its funnel: sunk in, only the top shows
        var lion = pit && e.ai === 'pit';   // the antlion in its funnel: only a little sunk, jaws up
        if (pit) { air = -e.r * (lion ? 0.15 : 0.45) / e.sc; g.save(); g.beginPath(); g.rect(e.x - 80, e.y - 160, 160, 162 + (lion ? 3 : 0)); g.clip(); }
        else if (born < 1) { g.fillStyle = 'rgba(138,90,51,.5)'; g.beginPath(); g.ellipse(e.x, e.y + e.r * 0.6, e.r * 1.2, e.r * 0.45, 0, 0, TAU); g.fill(); }
        else shadow(e.x, e.y + e.r * 0.9 * (e.boss ? 0.8 : 1), e.r * (e.h ? Math.max(0.4, 1 - e.h / 200) : 1));
        var hop = e.kind === 'cricket' && e.st === 'dash' ? Math.sin(clamp(1 - e.stT / 0.6, 0, 1) * Math.PI) * 16 : 0;   // the cricket's leap
        g.save(); g.translate(e.x, e.y - air * e.sc - (e.h || 0) - hop);
        if (e.st === 'aim' && !reduced) g.translate(Math.sin(e.t * 50) * 1.5, 0);
        if (e.st === 'dig' && e.boss) sc *= 0.5 + 0.5 * clamp(e.stT / 0.6, 0, 1);
        if (e.flash > 0) sc *= 1.12;
        g.scale(sc * (e.kind === 'ropucha' ? 1 : e.face), sc);
        if (e.st === 'under') (e.kind === 'skorpion' ? drawSandBump : drawMound)(g, e.t); else e.d.draw(g, e.t, e);
        if (e.elite) crown(g, -e.d.r - 4);
        if (e.flash > 0) { g.globalAlpha = 0.5; ball(g, 0, 0, e.d.r * 1.15, '#fff', 0); g.globalAlpha = 1; }
        var frozen = R.freeze > 0 && !e.boss;
        if (frozen) { g.globalAlpha = 0.42; ball(g, 0, 0, e.d.r * 1.25, '#bfe6ff', 0); g.globalAlpha = 1; }
        g.restore();
        if (pit) { g.restore(); if (!lion) ell(g, e.x, e.y + 1.5, e.r * 1.05, e.r * 0.3, 'rgba(46,28,14,.55)', 0); }
        if (frozen && born >= 1) {   // asleep: a little "z" floats up
          var zk = reduced ? 0.3 : (clock * 0.7 + e.id * 0.37) % 1;
          g.globalAlpha = 1 - zk * 0.7; text('z', e.x + e.r * 0.7 + zk * 4, e.y - e.r - 6 - zk * 12 - air, 17, '#2a6fc0', 'center', 4); g.globalAlpha = 1;
        }
        if (e.daze > 0 && !reduced) for (var di = 0; di < 3; di++) { var da = e.t * 6 + di * TAU / 3; star(g, e.x + Math.cos(da) * e.r * 0.8, e.y - e.r - 6 + Math.sin(da) * 3, 3.2, '#ffd23a', 1); }
        if (e.elite && e.hp < e.maxHp) { g.fillStyle = '#fff'; g.fillRect(e.x - 18, e.y + e.r + 6, 36, 5); g.fillStyle = RED; g.fillRect(e.x - 18, e.y + e.r + 6, 36 * clamp(e.hp / e.maxHp, 0, 1), 5); g.lineWidth = 1.2; g.strokeStyle = INK; g.strokeRect(e.x - 18, e.y + e.r + 6, 36, 5); }
      }
      function drawHero() {
        var L = R.look;
        shadow(R.x, R.y + 1, L ? clamp((L.x1 - L.x0) * L.k * 0.34, 13, 19) : 15);
        g.save(); g.translate(R.x, R.y);
        if (state === 'down') { g.rotate(Math.min(1.5, R.endT * 3) * R.face); g.translate(0, -4); }
        if (R.inv > 0 && state === 'run' && !(R.shell > 0) && Math.floor(R.inv * 12) % 2) g.globalAlpha = 0.45;
        if (R.dash > 0 && R.moving && !reduced) {   // Zryw: speed lines behind
          for (var di = 0; di < 3; di++) { var dl = 10 + ((clock * 60 + di * 7) % 14); line(g, [-R.face * (18 + dl), -10 - di * 7, -R.face * 18, -10 - di * 7], 2.4, 'rgba(255,255,255,.85)'); }
        }
        g.scale(R.face, 1);
        // a rabbit hops along (as in Zwierzątko), the others bob a little
        var bob = !R.moving || reduced ? 0 : L && L.hop ? -Math.abs(Math.sin(R.walk * 0.55)) * 7 * L.k : -Math.abs(Math.sin(R.walk)) * 2;
        g.translate(0, bob);
        var down = state === 'down', win = state === 'win', ouch = R.ouch > 0 && state === 'run';
        paintHero(g, R.hero, L, {
          t: R.t, legs: R.moving ? R.walk : 0, moving: R.moving, wag: R.moving || win ? 0.6 : 0.2, shell: R.shell > 0 && state === 'run',
          eye: down ? 'closed' : win ? 'happy' : ouch ? 'sad' : 'open', mouth: down || ouch ? 'frown' : win ? 'open' : 'smile'
        });
        g.restore();
        if (R.shell > 0 && state === 'run') {   // Skorupa: a soft bubble while hidden
          var sk = clamp(R.shell / SHELL.dur, 0, 1);
          g.globalAlpha = 0.25 + 0.2 * sk; g.lineWidth = 3; g.strokeStyle = '#74bf74'; g.beginPath(); g.arc(R.x, R.y - 12, 30 + Math.sin(clock * 8) * 1.5, 0, TAU); g.stroke(); g.globalAlpha = 1;
        }
        if (R.silk > 0 && state === 'run') {   // Wielka Gąsienica's silk on the paws: white threads
          g.globalAlpha = clamp(R.silk / 0.4, 0, 1) * 0.9; g.lineWidth = 2; g.strokeStyle = '#fff'; g.lineCap = 'round';
          for (var si = 0; si < 3; si++) { g.beginPath(); g.ellipse(R.x, R.y - 4 - si * 6, 14 - si * 2, 4, 0.2 * (si - 1) + Math.sin(clock * 3 + si) * 0.15, 0, TAU); g.stroke(); }
          g.globalAlpha = 1;
        }
        if (R.hp < R.maxHp && state === 'run') {
          g.fillStyle = '#fff'; g.fillRect(R.x - 16, R.y + 8, 32, 5); g.fillStyle = '#3fae5f'; g.fillRect(R.x - 16, R.y + 8, 32 * R.hp / R.maxHp, 5);
          g.lineWidth = 1.2; g.strokeStyle = INK; g.strokeRect(R.x - 16, R.y + 8, 32, 5);
        }
      }
      // the healing pond: water, a gold rim, a lily pad; little green crosses rise while the hero stands in it
      function drawPond(s, za) {
        var ry = s.rad * 0.7;
        g.globalAlpha = 0.8 * za; ell(g, s.x, s.y, s.rad, ry, '#8fcdf0', 0);
        g.globalAlpha = za; g.lineWidth = 3; g.strokeStyle = GOLD; g.beginPath(); g.ellipse(s.x, s.y, s.rad, ry, 0, 0, TAU); g.stroke();
        g.lineWidth = 2; g.strokeStyle = '#58b6ee'; g.beginPath(); g.ellipse(s.x, s.y, s.rad * (0.4 + 0.25 * Math.sin(clock * 2.5 + s.x) ** 2), ry * 0.4, 0, 0, TAU); g.stroke();
        ell(g, s.x - s.rad * 0.55, s.y + ry * 0.3, 11, 6, '#5fae55', 1.4); ball(g, s.x - s.rad * 0.5, s.y + ry * 0.2, 2.4, '#f7b6cf', 0);
        if (R.inPond) {
          for (var i = 0; i < 3; i++) {
            var k = (clock * 0.8 + i / 3) % 1, px = R.x + Math.sin(i * 2.1 + s.x) * 16, py = R.y - 10 - k * 34;
            g.globalAlpha = za * (1 - k); line(g, [px - 3.5, py, px + 3.5, py], 2.6, '#3fae5f'); line(g, [px, py - 3.5, px, py + 3.5], 2.6, '#3fae5f');
          }
        }
        g.globalAlpha = 1;
      }
      // a hole dug by the badger (Kopacz): a dark pit with a heap of earth behind it
      function drawHole(s, za) {
        var k = Math.min(1, s.t * 4);   // it opens quickly
        g.globalAlpha = za;
        ell(g, s.x + 4, s.y - s.rad * 0.55, s.rad * 0.9 * k, s.rad * 0.45 * k, '#8a5a33', 1.6);
        ball(g, s.x - s.rad * 0.6, s.y - s.rad * 0.6, 3.5 * k, '#a8744a', 0);
        ell(g, s.x, s.y, s.rad * 1.2 * k, s.rad * 0.58 * k, '#6f4526', 2);
        ell(g, s.x, s.y + 1, s.rad * 0.85 * k, s.rad * 0.36 * k, '#2e1c0e', 0);
        g.globalAlpha = 1;
      }
      // cracks in the ground after an earthquake
      function drawCracks(s) {
        var k = s.t / s.d;
        g.globalAlpha = 1 - k;
        for (var i = 0; i < 7; i++) {
          var a = s.a0 + i * TAU / 7, c = Math.cos(a), sn = Math.sin(a), r1 = 18, r2 = s.rad * 0.35 * Math.min(1, k * 4), r3 = s.rad * 0.6 * Math.min(1, k * 3);
          line(g, [s.x + c * r1, s.y + sn * r1 * 0.7, s.x + c * r2 - sn * 7, s.y + (sn * r2 + c * 7) * 0.7, s.x + c * r3 + sn * 5, s.y + (sn * r3 - c * 5) * 0.7], 2.5, '#6f4526');
        }
        g.globalAlpha = 1;
      }
      function drawWorld() {
        var i, s, vx = LW / 2 + 60, vy = LH / 2 + 80;
        function seen(o) { return Math.abs(o.x - R.x) < vx && Math.abs(o.y - R.y) < vy; }
        // korony: the twist lying on the ground (it grows in while harmless), the mole's second mound
        var TW = TWISTS[R.arena.id];
        for (i = 0; i < R.haz.length; i++) {
          s = R.haz[i]; if (!seen(s)) continue;
          var hw = clamp(s.t / TW.warm, 0, 1), ho = clamp((TW.life - s.t) / 0.6, 0, 1);
          g.save(); g.translate(s.x, s.y); g.globalAlpha = (0.35 + 0.65 * hw) * ho; g.scale(0.6 + 0.4 * hw, 0.6 + 0.4 * hw);
          TWIST_DRAW[TW.k](g, TW.rad, clock + i);
          g.restore();
        }
        for (i = 0; i < R.mounds.length; i++) { s = R.mounds[i]; g.save(); g.translate(s.x, s.y); drawMound(g, clock * 1.1 + i); g.restore(); }
        // Pustynia: the antlions' funnels (grow while it digs, fill in when it is gone)
        for (i = 0; i < R.funnels.length; i++) {
          s = R.funnels[i]; if (!seen(s)) continue;
          var fk = clamp(s.t / s.warm, 0.2, 1) * (s.end >= 0 ? clamp(1 - (s.t - s.end) / 0.5, 0, 1) : 1);
          g.save(); g.translate(s.x, s.y); drawFunnelPic(g, s.rad, reduced ? 0 : clock + i * 0.7, fk); g.restore();
        }
        // dew, presents
        for (i = 0; i < R.gems.length; i++) {
          s = R.gems[i]; if (!seen(s)) continue;
          g.save(); g.translate(s.x, s.y + Math.sin(clock * 4 + s.t) * 1.5);
          drawDrop(g, s.v >= 15 ? '#ffd23a' : s.v >= 3 ? '#63d08a' : '#58b6ee', s.v >= 15 ? 6 : s.v >= 3 ? 5 : 4); g.restore();
        }
        for (i = 0; i < R.drops.length; i++) {
          s = R.drops[i]; if (!seen(s)) continue;
          shadow(s.x, s.y + 8, 9);
          g.save(); g.translate(s.x, s.y - Math.abs(Math.sin(s.t * 4)) * 4);
          if (s.k === 'berry') drawBerry(g); else if (s.k === 'magnet') drawMagnet(g); else if (s.k === 'seed') { g.scale(0.85, 0.85); drawSeed(g); } else drawGift(g);
          g.restore();
        }
        // rings on the ground
        for (i = 0; i < R.fx.length; i++) {
          s = R.fx[i]; var k = s.t / s.d;
          if (s.k === 'ring') { g.globalAlpha = 1 - k; g.lineWidth = 5; g.strokeStyle = s.col; g.beginPath(); g.arc(s.x, s.y, s.r * (0.3 + 0.7 * k), 0, TAU); g.stroke(); g.globalAlpha = 1; }
          else if (s.k === 'boom') { g.globalAlpha = (1 - k) * 0.7; ball(g, s.x, s.y, s.r * (0.5 + 0.5 * k), '#ffd9a0', 0); g.globalAlpha = 1 - k; g.lineWidth = 3; g.strokeStyle = '#f08a24'; g.beginPath(); g.arc(s.x, s.y, s.r * (0.5 + 0.5 * k), 0, TAU); g.stroke(); g.globalAlpha = 1; }
        }
        for (i = 0; i < R.zones.length; i++) {
          s = R.zones[i]; if (s.k === 'wir' || !seen(s)) continue;
          var za = clamp(Math.min(s.t * 5, (s.d - s.t) * 2), 0, 1);
          if (s.k === 'kal') { g.globalAlpha = 0.75 * za; ell(g, s.x, s.y, s.rad, s.rad * 0.62, '#8fcdf0', 0); g.globalAlpha = za; g.lineWidth = 2; g.strokeStyle = '#58b6ee'; g.beginPath(); g.ellipse(s.x, s.y, s.rad * (0.45 + 0.3 * Math.sin(clock * 3 + s.x) ** 2), s.rad * 0.3, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
          else if (s.k === 'staw') drawPond(s, za);
          else if (s.k === 'hole') drawHole(s, za);
          else if (s.k === 'quake') drawCracks(s);
          else { g.save(); g.translate(s.x, s.y); g.globalAlpha = za; g.scale(za * (s.gold ? 1.15 : 1), za * (s.gold ? 1.15 : 1)); drawBush(g, s.gold ? '#f5c542' : null); g.restore(); }
        }
        // the bell's ring wave
        if (R.wave) {
          var wk = R.wave.t / R.wave.d, wr = R.wave.max * (1 - (1 - wk) * (1 - wk));
          g.globalAlpha = 1 - wk * 0.8; g.lineWidth = 9; g.strokeStyle = GOLD; g.beginPath(); g.arc(R.wave.x, R.wave.y, wr, 0, TAU); g.stroke();
          g.lineWidth = 4; g.strokeStyle = '#fff6c8'; g.beginPath(); g.arc(R.wave.x, R.wave.y, wr * 0.9, 0, TAU); g.stroke(); g.globalAlpha = 1;
        }
        if (R.ev) drawEvent(R.ev);
        // szyszki: where they will land
        drawSnow(true);   // Zima: where Bałwan's snowballs land
        for (i = 0; i < R.lobs.length; i++) { s = R.lobs[i]; if (s.t > 0) { g.globalAlpha = 0.25; ball(g, s.tx, s.ty, 8 + s.rad * 0.25 * s.t / s.d, '#8a5a33', 0); g.globalAlpha = 1; } }
        // everybody and the garden things, the lower on the screen the later (a bug by its feet; a flying bug over a
        // garden thing comes after it)
        var items = [{ y: R.y, hero: true }], obs = R.arena.obst ? obstSeen(R.x - vx, R.y - vy, vx * 2, vy * 2) : [], it, oi;
        for (i = 0; i < obs.length; i++) items.push({ y: obs[i].y + obs[i].h / 2, b: obs[i] });
        for (i = 0; i < R.en.length; i++) {
          s = R.en[i]; if (s.dead || (!seen(s) && !s.boss)) continue;
          var ky = s.y + s.r * 0.6;
          if (s.d.air) for (oi = 0; oi < obs.length; oi++) { var ob = obs[oi]; if (Math.abs(s.x - ob.x) < ob.w / 2 + s.r && s.y > ob.y - ob.h / 2 - 40 && s.y < ob.y + ob.h / 2 + 4) ky = Math.max(ky, ob.y + ob.h / 2 + 0.5); }
          items.push({ y: ky, e: s });
        }
        items.sort(function (a, b) { return a.y - b.y; });
        for (i = 0; i < items.length; i++) { it = items[i]; if (it.hero) drawHero(); else if (it.b) OBST_DRAW[it.b.k](g, it.b); else drawEnemy(it.e); }
        for (i = 0; i < R.ladies.length && state !== 'down'; i++) {
          var lp = ladyPos(i); g.save(); g.translate(lp[0], lp[1]); g.scale(lp[2] >= 0 ? 1.1 : -1.1, 1.1); drawLadybug(g, clock * 1.3 + i, true); g.restore();
        }
        if (R.wave) { g.save(); g.translate(R.x, R.y - 52); g.globalAlpha = 1 - R.wave.t / R.wave.d; drawBell(g, clock * 3); g.restore(); }
        // weapons
        if (upLv('zoledzie') && state !== 'down') {
          var n = wv('zoledzie', 'n'), rad = wv('zoledzie', 'rad');
          for (i = 0; i < n; i++) { g.save(); g.translate(R.x + Math.cos(R.orbA + i * TAU / n) * rad, R.y - 10 + Math.sin(R.orbA + i * TAU / n) * rad); g.rotate(R.orbA * 2); drawAcorn(g); g.restore(); }
        }
        for (i = 0; i < R.zones.length; i++) {
          s = R.zones[i]; if (s.k !== 'wir') continue;
          g.save(); g.translate(s.x, s.y + 4); g.globalAlpha = clamp(Math.min(s.t * 5, (s.d - s.t) * 3), 0, 1); drawWhirl(g, clock, s.rad); g.restore();
        }
        if (upLv('swietlik')) { var fp = fireflyPos(); g.save(); g.translate(fp[0], fp[1]); drawFirefly(g, clock); g.restore(); }
        drawSupers();
        for (i = 0; i < R.shots.length; i++) {
          s = R.shots[i]; g.save(); g.translate(s.x, s.y);
          if (s.k === 'spike') { g.rotate(Math.atan2(s.vy, s.vx)); if (s.gold) g.scale(1.2, 1.2); drawSpike(g, s.gold ? '#f5c542' : null); }
          else if (s.k === 'dot') { ball(g, 0, 0, 3.6, '#e2533f', 1.3); ball(g, -0.8, -0.8, 1, '#fff', 0); }
          else {
            if (s.gold) { g.globalAlpha = 0.45; ball(g, 0, 0, s.r * 1.1, '#fff6c8', 0); g.globalAlpha = 1; }
            g.rotate(s.rot); g.scale(s.sc, s.sc); drawCarrot(g);
          }
          g.restore();
        }
        for (i = 0; i < R.lobs.length; i++) {
          s = R.lobs[i]; if (s.t <= 0) continue;
          var q = s.t / s.d; g.save(); g.translate(s.sx + (s.tx - s.sx) * q, s.sy + (s.ty - s.sy) * q - (s.fall ? 0 : Math.sin(q * Math.PI) * 70));
          if (s.fall) { g.scale(1.35, 1.35); drawCone(g, '#b47838'); } else { g.rotate(q * 9); drawCone(g); }
          g.restore();
        }
        if (!R.arena.dark) drawEshots();   // Nocny las: over the dark (drawLit)
        drawSnow(false);
        for (i = 0; i < R.fx.length; i++) {
          s = R.fx[i]; var kk = s.t / s.d;
          if (s.k === 'puff') {
            g.globalAlpha = 1 - kk;
            for (var a = 0; a < 5; a++) ball(g, s.x + Math.cos(a * 1.26 + s.x) * s.r * (0.4 + kk * 1.3), s.y + Math.sin(a * 1.26 + s.x) * s.r * (0.4 + kk * 1.3), s.r * 0.4 * (1 - kk * 0.5), '#fff', 0);
            g.globalAlpha = 1;
          } else if (s.k === 'bolt') {
            g.globalAlpha = 1 - kk; var mxx = (s.x + s.x2) / 2 + (s.y2 - s.y) * 0.15, myy = (s.y + s.y2) / 2 - (s.x2 - s.x) * 0.15;
            line(g, [s.x, s.y, mxx, myy, s.x2, s.y2], s.gold ? 7 : 5, '#fff7a8'); line(g, [s.x, s.y, mxx, myy, s.x2, s.y2], s.gold ? 3 : 2, s.gold ? GOLD : '#f2b51d'); star(g, s.x2, s.y2, s.gold ? 9 : 7, '#fff27a', 0); g.globalAlpha = 1;
          } else if (s.k === 'arc') {
            g.globalAlpha = 1 - kk; g.lineCap = 'round';
            g.beginPath(); g.arc(s.x, s.y, s.r * (0.55 + 0.45 * kk), s.a - 1.25 + kk * 0.5, s.a + 1.25); g.lineWidth = 12 * (1 - kk * 0.5); g.strokeStyle = '#fff6e2'; g.stroke();
            g.lineWidth = 3; g.strokeStyle = '#e3c58a'; g.stroke(); g.globalAlpha = 1;
          } else if (s.k === 'dodge') {   // Zwinny: a white swish where the hero was
            g.globalAlpha = 1 - kk; g.lineCap = 'round';
            for (var dj = 0; dj < 3; dj++) line(g, [s.x - s.face * (6 + kk * 20), s.y - 8 - dj * 9, s.x - s.face * (22 + kk * 26), s.y - 8 - dj * 9], 3, '#fff');
            g.globalAlpha = 1;
          } else if (s.k === 'text') { g.globalAlpha = 1 - kk * kk; text(s.s, s.x, s.y - kk * 22, 18, s.col, 'center', 4); g.globalAlpha = 1; }
          else if (s.k === 'sting') {   // Skorpion's tail lashes down to its ring
            g.globalAlpha = 1 - kk; var smx = (s.x + s.x2) / 2, smy = Math.min(s.y, s.y2) - 40;
            g.beginPath(); g.moveTo(s.x, s.y); g.quadraticCurveTo(smx, smy, s.x2, s.y2); g.lineWidth = 9; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke();
            g.lineWidth = 5; g.strokeStyle = '#a8642a'; g.stroke(); g.globalAlpha = 1;
          }
        }
      }
      // the bugs' shots (spit, clods, silk, feathers...)
      function drawEshots() {
        var i, s;
        for (i = 0; i < R.eshots.length; i++) {
          s = R.eshots[i];
          if (s.k === 'web') { ball(g, s.x, s.y, 6, '#f4f6fb', 1.5); line(g, [s.x - 4, s.y, s.x + 4, s.y], 1, '#aab4c8'); line(g, [s.x, s.y - 4, s.x, s.y + 4], 1, '#aab4c8'); }
          else if (s.k === 'clod') ball(g, s.x, s.y, 6, '#8a5a33', 1.5);
          else if (s.k === 'sand') { ball(g, s.x, s.y, 6, '#e3b96e', 1.5); ball(g, s.x - 1.5, s.y - 1.5, 1.6, '#f8e4b8', 0); }
          else if (s.k === 'silk') {   // a sticky white ball with threads
            g.globalAlpha = 0.5; ball(g, s.x, s.y, 10, '#fff', 0); g.globalAlpha = 1;
            ball(g, s.x, s.y, 6.5, '#fbfbf4', 1.5); line(g, [s.x - 5, s.y - 2, s.x + 5, s.y + 2], 1, '#c7cbd8'); line(g, [s.x - 3, s.y + 4, s.x + 3, s.y - 4], 1, '#c7cbd8');
          } else if (s.k === 'hair') {   // a stiff caterpillar hair flying sideways
            g.save(); g.translate(s.x, s.y); g.rotate(Math.atan2(s.vy, s.vx));
            g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -3); g.lineTo(-4, 0); g.lineTo(-6, 3); g.closePath(); g.fillStyle = '#e8f5c0'; g.fill(); outline(g, 1.3); g.restore();
          }
          else if (s.k === 'feather') {   // Sowa's feather (korony)
            g.save(); g.translate(s.x, s.y); g.rotate(Math.atan2(s.vy, s.vx));
            g.beginPath(); g.moveTo(10, 0); g.quadraticCurveTo(0, -6, -9, -1); g.lineTo(-9, 1); g.quadraticCurveTo(0, 6, 10, 0); g.closePath(); g.fillStyle = '#f1e2c4'; g.fill(); outline(g, 1.3);
            line(g, [-11, 0, 9, 0], 1.2, OWL_C[2]); g.restore();
          }
          else { g.save(); g.translate(s.x, s.y); drawDrop(g, '#58b6ee', 5); g.restore(); }
        }
      }
      // Zima: Bałwan's snowballs: the ring where each lands (dashed, then solid with "!" just before), the ball in the air
      function drawSnow(rings) {
        for (var i = 0; rings && i < R.snow.length; i++) {
          var s = R.snow[i], q = s.t / s.d, lk = s.d - s.t < 0.35, rad = SNOWMAN.rad;
          g.fillStyle = 'rgba(207,65,45,' + (lk ? 0.3 : 0.12) + ')'; g.beginPath(); g.ellipse(s.tx, s.ty, rad, rad * 0.7, 0, 0, TAU); g.fill();
          g.fillStyle = 'rgba(207,65,45,.2)'; g.beginPath(); g.ellipse(s.tx, s.ty, rad * q, rad * 0.7 * q, 0, 0, TAU); g.fill();
          g.strokeStyle = RED; g.lineWidth = lk ? 4 : 2.5; if (!lk) g.setLineDash([7, 6]);
          g.beginPath(); g.ellipse(s.tx, s.ty, rad, rad * 0.7, 0, 0, TAU); g.stroke(); g.setLineDash([]);
          if (lk) text('!', s.tx, s.ty - 2, 26, RED, 'center', 5);
        }
        for (i = 0; !rings && i < R.snow.length; i++) {
          s = R.snow[i]; q = s.t / s.d;
          var x = s.sx + (s.tx - s.sx) * q, y = s.sy + (s.ty - s.sy) * q - Math.sin(q * Math.PI) * 90;
          shadow(s.tx + (x - s.tx) * 0.2, s.ty, 6 + 6 * q);
          g.save(); g.translate(x, y); g.rotate(q * 6); drawSnowball(g, 8); g.restore();
        }
      }
      // a meadow event on the ground: bobbing, blinking in its last seconds; the ladybug's web has a progress ring
      function drawEvent(ev) {
        var E = EVENTS[ev.k], left = EVENT_LIFE - ev.t;
        if (left < 4 && ev.prog <= 0 && Math.floor(left * 4) % 2) g.globalAlpha = 0.45;
        shadow(ev.x, ev.y + 2, 14);
        g.save(); g.translate(ev.x, ev.y - (reduced ? 0 : Math.abs(Math.sin(clock * 3)) * 3)); g.scale(1.25, 1.25); E.draw(g, clock); g.restore();
        if (E.hold) {
          var cy = ev.y - 20;
          g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(ev.x, cy, 42, 0, TAU); g.stroke();
          if (ev.prog > 0) { g.strokeStyle = '#3fae5f'; g.lineCap = 'round'; g.beginPath(); g.arc(ev.x, cy, 42, -Math.PI / 2, -Math.PI / 2 + ev.prog * TAU); g.stroke(); }
          else text('Stań obok!', ev.x, ev.y + 18, 15, E.col, 'center', 4);
        }
        g.globalAlpha = 1;
      }
      // the super-weapons that are drawn around the hero
      function drawSupers() {
        var i, E;
        if (upLv('karuzela') && state !== 'down') {
          var ps = carouselPos();
          for (i = 0; i < ps.length; i++) { g.save(); g.translate(ps[i][0], ps[i][1]); g.rotate(R.orbA * 2); g.scale(1.2, 1.2); drawAcorn(g, true); g.restore(); }
        }
        if (upLv('traba') && R.traba) {
          E = EVO.wir;
          g.globalAlpha = 0.18; ell(g, R.traba.x, R.traba.y, E.pull * 0.75, E.pull * 0.3, '#b8935a', 0); g.globalAlpha = 1;
          g.save(); g.translate(R.traba.x, R.traba.y + 8); drawWhirl(g, clock, E.rad * 1.15, '#f6d77a', '#b8860b'); g.restore();
        }
        if (upLv('wiatrak') && state !== 'down') {
          E = EVO.ogon;
          g.save(); g.translate(R.x, R.y - 8);
          g.globalAlpha = 0.25; g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, E.rad, 0, TAU); g.stroke(); g.globalAlpha = 1;
          for (i = 0; i < E.blades; i++) {
            g.save(); g.rotate(R.millA + i * TAU / E.blades);
            g.globalAlpha = 0.35; g.beginPath(); g.arc(0, 0, E.rad * 0.8, -0.7, 0); g.lineWidth = 12; g.strokeStyle = '#fff6e2'; g.lineCap = 'round'; g.stroke(); g.globalAlpha = 1;
            ell(g, E.rad * 0.9, 0, 12, 10, '#6b4a2e', 1.8);
            ell(g, E.rad * 0.5, 0, E.rad * 0.4, 11, '#f0d5a0', 1.8);
            g.restore();
          }
          ball(g, 0, 0, 5, GOLD, 1.6);
          g.restore();
        }
        if (upLv('burza') && state !== 'down') {
          for (i = 0; i < EVO.swietlik.flies; i++) {
            var p = stormPos(i); g.save(); g.translate(p[0], p[1]); g.scale(1.25, 1.25);
            g.globalAlpha = 0.4; ball(g, -3, 1, 11, GOLD, 0); g.globalAlpha = 1; drawFirefly(g, clock + i); g.restore();
          }
        }
      }
      function drawIcon(c, id, size, t) {
        c.save(); c.translate(size / 2, size / 2); c.scale(size / 30, size / 30); ICON[id](c, t); c.restore();
      }
      // an arrow at the screen edge towards something off the screen (dx, dy from the hero);
      // ev: a meadow event = a bouncing arrow with a little picture of it
      function edgeArrow(dx, dy, col, ev) {
        if (Math.abs(dx) <= LW / 2 - 10 && Math.abs(dy) <= LH / 2 - 10) return;
        var a = Math.atan2(dy, dx), m = ev ? 30 : 26, k = Math.min((LW / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (LH / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
        if (ev && !reduced) k -= Math.abs(Math.sin(clock * 6)) * 6;
        var x = LW / 2 + Math.cos(a) * k, y = LH / 2 + Math.sin(a) * k;
        if (ev) {
          var bx = x - Math.cos(a) * 24, by = y - Math.sin(a) * 24;
          ball(g, bx, by, 15, '#fff', 2);
          g.save(); g.translate(bx, by + (ev.k === 'biedronka' ? 0 : 9)); g.scale(0.62, 0.62); EVENTS[ev.k].draw(g, clock, true); g.restore();
        }
        g.save(); g.translate(x, y); g.rotate(a);
        g.beginPath(); g.moveTo(12, 0); g.lineTo(-8, -9); g.lineTo(-8, 9); g.closePath(); g.fillStyle = col; g.fill(); outline(g, 2); g.restore();
      }
      // korony: the crown badge next to the time, its number on it
      function crownHud(x, y, n) {
        g.save(); g.translate(x, y); g.scale(1.3, 1.3); crownBadge(g, '#ffd23a', 1.6); g.restore();
        text(String(n), x, y - 12, 16, INK, 'center', 3.5);
      }
      // how ready the trait is, 0..1 (a ring around its badge), or null = always on
      function traitGauge() {
        var T = R.tr;
        if (T === 'skorupa') return R.shell > 0 ? 1 : R.shellCd > 0 ? 1 - R.shellCd / SHELL.cd : 1;
        if (T === 'zycia') return R.lifeUsed ? 0 : 1;
        if (T === 'policzki') return R.cheekN / CHEEK.n;
        if (T === 'kopacz') return clamp(1 - R.holeT / (HOLE.every * R.cdMul), 0, 1);
        if (T === 'zryw') return R.dash > 0 ? R.dash / DASH.dur : null;
        return null;
      }
      // the trait's badge next to "Poziom": its icon, a ring that fills up, dim once spent (9 żyć)
      function traitBadge(x, y) {
        if (!R.tr) return;
        var q = traitGauge(), live = R.shell > 0 || R.dash > 0;
        ball(g, x, y, 12.5, live ? '#fff1b8' : 'rgba(255,255,255,.9)', 1.4);
        if (q != null && q > 0) { g.beginPath(); g.arc(x, y, 12.5, -Math.PI / 2, -Math.PI / 2 + q * TAU); g.lineWidth = 3.4; g.strokeStyle = q >= 1 ? GOLD : '#3fae5f'; g.lineCap = 'round'; g.stroke(); }
        if (q === 0) g.globalAlpha = 0.35;
        g.save(); g.translate(x - 10, y - 10); drawIcon(g, 'tr_' + R.tr, 20, clock); g.restore();
        g.globalAlpha = 1;
      }
      function drawHud() {
        var i;
        // experience across the top
        g.fillStyle = '#fff'; g.fillRect(0, 0, LW, 11); g.fillStyle = '#58b6ee'; g.fillRect(0, 0, LW * clamp(R.xp / R.need, 0, 1), 11);
        g.fillStyle = INK; g.fillRect(0, 11, LW, 2);
        // health
        heart(g, 20, 34, 9, '#e2533f');
        rr(34, 27, 118, 14, 7); g.fillStyle = '#fff'; g.fill();
        if (R.hp > 0) { g.save(); rr(34, 27, 118, 14, 7); g.clip(); g.fillStyle = R.hp / R.maxHp < 0.3 ? RED : '#3fae5f'; g.fillRect(34, 27, 118 * R.hp / R.maxHp, 14); g.restore(); }
        rr(34, 27, 118, 14, 7); outline(g, 2);
        text('Poziom ' + R.lvl, 12, 56, 19, PURPLE, 'left', 4);
        traitBadge(g.measureText('Poziom ' + R.lvl).width + 30, 55);
        // what we carry
        for (i = 0; i < R.order.length; i++) {
          var x = 14 + (i % 8) * 25, y = 78 + Math.floor(i / 8) * 26, evo = UPS[R.order[i]].evo;
          if (evo) { ball(g, x + 10, y + 10, 12.5, GOLD, 1.2); ball(g, x + 10, y + 10, 9.8, '#fff3c4', 0); }   // a gold ring
          else ball(g, x + 10, y + 10, 11.5, 'rgba(255,255,255,.85)', 1.2);
          g.save(); g.translate(x, y); drawIcon(g, R.order[i], 20, clock); g.restore();
          if (evo) star(g, x + 19, y + 18, 5, '#ffd23a', 1.2);
          else text(String(R.ups[R.order[i]]), x + 19, y + 19, 12, INK, 'center', 3);
        }
        // time, bugs, pause
        var left = RUN_T - R.t, ts = R.long ? '+' + fmtT(extra()) : left > 0 ? fmtT(Math.ceil(left)) : 'BOSS';
        text(ts, LW / 2, 36, 28, R.long ? PURPLE : left > 0 && left < 10 ? RED : INK, 'center', 5);   // R.long: the extra time
        if (R.crown) crownHud(Math.min(LW / 2 + g.measureText(ts).width / 2 + 26, LW - 134), 47, R.crown);   // clear of the text's white edge and of the bug count
        if (R.freeze > 0) {   // the clock: how long the bugs still sleep
          g.save(); g.translate(LW / 2 - 14, 72); g.scale(0.62, 0.62); drawClock(g, clock); g.restore();
          text(Math.ceil(R.freeze) + ' s', LW / 2 + 2, 64, 17, '#3f86d8', 'left', 4);
        }
        g.save(); g.translate(LW - 100, 35); g.scale(0.8, 0.8); drawAnt(g, 0); g.restore();
        text(String(R.kills), LW - 86, 36, 22, INK, 'left', 4);
        g.save(); g.translate(LW - 100, 64); g.scale(0.78, 0.78); drawSeed(g); g.restore();   // seeds picked up in this run
        text(String(R.seeds), LW - 86, 66, 20, '#8a5a1e', 'left', 4);
        if (R.t < R.magT && state === 'run') {   // the start magnet (talent): seconds left
          var my = R.freeze > 0 ? 96 : 70;
          g.save(); g.translate(LW / 2 - 12, my); g.scale(0.85, 0.85); drawMagnet(g); g.restore();
          text(Math.ceil(R.magT - R.t) + ' s', LW / 2 + 2, my - 1, 17, RED, 'left', 4);
        }
        if (R.arena.dark && R.boostT > 0 && state === 'run') {   // Nocny las: a caught firefly, seconds of more light left
          var fy = 70 + (R.freeze > 0 ? 26 : 0) + (R.t < R.magT ? 26 : 0);
          g.save(); g.translate(LW / 2 - 12, fy); drawFirefly(g, clock); g.restore();
          text(Math.ceil(R.boostT) + ' s', LW / 2 + 2, fy - 1, 17, '#b88a00', 'left', 4);
        }
        rr(LW - 44, 20, 34, 34, 9); g.fillStyle = '#fff'; g.fill(); outline(g, 2);
        g.fillStyle = INK; g.fillRect(LW - 33, 29, 4.5, 16); g.fillRect(LW - 24.5, 29, 4.5, 16);
        // boss
        if (R.boss) {
          var bw = Math.min(300, LW - 60), bx = LW / 2 - bw / 2, by = LW < 620 ? 84 + Math.ceil(R.order.length / 8) * 26 : 60;   // narrow screens: under the row of icons
          rr(bx, by, bw, 14, 7); g.fillStyle = '#fff'; g.fill();
          g.save(); rr(bx, by, bw, 14, 7); g.clip(); g.fillStyle = PURPLE; g.fillRect(bx, by, bw * clamp(R.boss.hp / R.boss.maxHp, 0, 1), 14); g.restore();
          rr(bx, by, bw, 14, 7); outline(g, 2);
          text(R.boss.d.name, LW / 2, by + 26, 18, PURPLE, 'center', 4);
          edgeArrow(R.boss.x - R.x, R.boss.y - R.y, PURPLE);   // an arrow when the boss is off the screen
        }
        if (R.ev && state === 'run') edgeArrow(R.ev.x - R.x, R.ev.y - 12 - R.y, EVENTS[R.ev.k].col, R.ev);
        if (R.banner) {
          var bk = R.banner.t / R.banner.d;
          g.globalAlpha = clamp(Math.min(bk * 8, (1 - bk) * 4), 0, 1);
          var bs = Math.min(40, LW / 9); g.font = bs + 'px ' + FONT;
          var bw2 = g.measureText(R.banner.text).width; if (bw2 > LW - 24) bs *= (LW - 24) / bw2;   // long names fit on a phone
          text(R.banner.text, LW / 2, LH * 0.24, bs, R.banner.col, 'center', 8);
          g.globalAlpha = 1;
        }
        if (R.t < 6 && state === 'run') {
          g.globalAlpha = clamp((6 - R.t) / 0.8, 0, 1);
          text('Przeciągnij palcem, żeby biegać', LW / 2, LH * 0.7, Math.min(24, LW / 16), INK, 'center', 6);
          text(heroName(R.hero) + ' atakuje ' + (heroFem(R.hero) ? 'sama' : 'sam') + '!', LW / 2, LH * 0.7 + 28, Math.min(20, LW / 19), PURPLE, 'center', 5);
          if (R.arena.dark || R.arena.ice) text(R.arena.dark ? 'Łap świetliki, będzie jaśniej!' : 'Ślisko! Hamuj wcześniej.', LW / 2, LH * 0.7 + 54, Math.min(20, LW / 19), R.arena.dark ? '#b88a00' : '#2a6fc0', 'center', 5);
          g.globalAlpha = 1;
        }
        if (state === 'win') text('Brawo! ' + R.arena.saved, LW / 2, LH * 0.3, Math.min(38, LW / 10), GOLD, 'center', 8);
        if (joy.on && state === 'run') {
          var ox = joy.ox / S, oy = joy.oy / S, jx = (joy.x - joy.ox) / S, jy = (joy.y - joy.oy) / S, jl = Math.hypot(jx, jy), lim = 36 / S;
          if (jl > lim) { jx *= lim / jl; jy *= lim / jl; }
          g.globalAlpha = 0.35; ball(g, ox, oy, lim + 12 / S, '#fff', 2); g.globalAlpha = 0.6; ball(g, ox + jx, oy + jy, 16 / S, '#fff', 2); g.globalAlpha = 1;
        }
      }
      // Pustynia (crown 3): the sandstorm hides everything but a circle around the hero; sand streaks blow with the wind
      // ---------- Nocny las: the dark ----------
      // an own canvas: filled dark, the lights cut out of it (soft round holes), then laid over the world. Lights: the
      // hero's (R.lightR, it shines a bit past the aiming range), each wild firefly, each glowing beetle
      var dk = null, dg = null;
      function drawDark(cx, cy) {
        if (!dk || dk.width !== cv.width || dk.height !== cv.height) { dk = dk || document.createElement('canvas'); dk.width = cv.width; dk.height = cv.height; dg = dk.getContext('2d'); }
        dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over';
        dg.clearRect(0, 0, dk.width, dk.height);
        dg.fillStyle = 'rgba(14,18,48,.9)'; dg.fillRect(0, 0, dk.width, dk.height);
        dg.setTransform(DPR * S, 0, 0, DPR * S, 0, 0); dg.globalCompositeOperation = 'destination-out';
        function hole(x, y, r, a) {
          var gr = dg.createRadialGradient(x, y, r * 0.55, x, y, r);
          gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          dg.fillStyle = gr; dg.beginPath(); dg.arc(x, y, r, 0, TAU); dg.fill();
          dg.fillStyle = 'rgba(0,0,0,' + a + ')'; dg.beginPath(); dg.arc(x, y, r * 0.56, 0, TAU); dg.fill();
        }
        hole(R.x - cx, R.y - 12 - cy, R.lightR * 1.2, 1);
        var i, f, e;
        for (i = 0; i < R.flies.length; i++) { f = R.flies[i]; hole(f.x - cx, f.y - cy, 40, 0.75); }
        for (i = 0; i < R.en.length; i++) { e = R.en[i]; if (e.d.glow && !e.dead) hole(e.x - cx, e.y - cy, LIGHT.glow * e.sc, 0.7); }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dk, 0, 0); g.restore();
        // a warm glow at the edge of the light
        var hx = R.x - cx, hy = R.y - 12 - cy, wr = g.createRadialGradient(hx, hy, R.lightR * 0.5, hx, hy, R.lightR * 1.2);
        wr.addColorStop(0, 'rgba(255,236,150,0)'); wr.addColorStop(0.7, 'rgba(255,236,150,.10)'); wr.addColorStop(1, 'rgba(255,236,150,0)');
        g.fillStyle = wr; g.beginPath(); g.arc(hx, hy, R.lightR * 1.2, 0, TAU); g.fill();
      }
      // over the dark (world units): the wild fireflies, the bugs' glowing eyes (only where it is dark), glowing beetles
      // whole, Sowa's eyes and its lane, every shot of the bugs, the hoot, the meadow event
      function drawLit() {
        var i, f, e;
        for (i = 0; i < R.flies.length; i++) {
          f = R.flies[i]; var fa = clamp((LIGHT.life - f.t) / 2, 0, 1);
          if (fa < 1 && Math.floor(f.t * 8) % 2) continue;   // blinking before it flies away
          g.save(); g.translate(f.x, f.y + Math.sin(clock * 2.5 + f.ph) * 3); g.scale(1.35, 1.35); drawFirefly(g, clock * 1.3 + f.ph); g.restore();
        }
        for (i = 0; i < R.gems.length; i++) {   // dew twinkles in the dark
          f = R.gems[i]; var gd = Math.hypot(f.x - R.x, f.y - R.y), ga = clamp((gd - R.lightR * 0.8) / (R.lightR * 0.4), 0, 1);
          if (ga <= 0 || Math.abs(f.x - R.x) > LW / 2 + 20 || Math.abs(f.y - R.y) > LH / 2 + 20) continue;
          g.globalAlpha = ga * (0.45 + 0.35 * Math.sin(clock * 5 + f.t * 3)); star(g, f.x, f.y, f.v >= 3 ? 4 : 3, f.v >= 15 ? '#ffd23a' : '#bfe8ff', 0); g.globalAlpha = 1;
        }
        for (i = 0; i < R.en.length; i++) {
          e = R.en[i]; if (e.dead || e.born < BORN || e.seg) continue;
          var d = Math.hypot(e.x - R.x, e.y - R.y), a = clamp((d - R.lightR * 0.75) / (R.lightR * 0.4), 0, 1);
          if (a <= 0) continue;
          if (e.d.glow) { drawEnemy(e); continue; }
          if (e.boss) { owlEyes(e, a); continue; }
          if ((clock * 0.6 + e.id * 0.37) % 3.4 < 0.12) continue;   // a blink
          var air = e.d.air ? 10 + Math.sin(e.t * 6) * 2.5 : 0, er = Math.max(1.6, e.r * 0.2), ex = e.x + e.face * e.r * 0.45, ey = e.y - e.r * 0.25 - air * e.sc;
          g.globalAlpha = a * 0.35; ball(g, ex, ey, er * 3.2, '#fff27a', 0);
          g.globalAlpha = a; ball(g, ex - er * 1.2, ey, er, e.tier === 3 ? '#ff9a7a' : '#fff27a', 0); ball(g, ex + er * 1.2, ey, er, e.tier === 3 ? '#ff9a7a' : '#fff27a', 0);
          g.globalAlpha = 1;
        }
        if (R.boss && R.boss.kind === 'sowa') owlLane(R.boss);
        drawEshots();
        for (i = 0; i < R.fx.length; i++) {
          f = R.fx[i]; if (f.k !== 'hoot') continue;
          var k = f.t / f.d;
          g.globalAlpha = 1 - k; g.lineWidth = 4; g.strokeStyle = '#fff6c8';
          for (var j = 0; j < 3; j++) { var rr2 = 30 + ((k * 3 + j / 3) % 1) * 150; g.beginPath(); g.arc(f.x, f.y, rr2, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(f.x, f.y, rr2, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); }
          text('Hu! Hu!', f.x, f.y - 50 - k * 20, 26, '#fff6c8', 'center', 0);
          g.globalAlpha = 1;
        }
        if (R.ev) drawEvent(R.ev);
      }
      // Sowa in the dark: two big yellow eyes where its face is (a = how dark it is there)
      function owlEyes(e, a) {
        var sc = e.sc, y = e.y - (e.h || 0) - 12 * sc, rest = e.st === 'rest';
        g.globalAlpha = a * 0.4; ball(g, e.x - 10 * sc, y, 16 * sc, '#fff27a', 0); ball(g, e.x + 10 * sc, y, 16 * sc, '#fff27a', 0);
        g.globalAlpha = a;
        if (rest) { line(g, [e.x - 15 * sc, y, e.x - 5 * sc, y], 3, '#ffd23a'); line(g, [e.x + 5 * sc, y, e.x + 15 * sc, y], 3, '#ffd23a'); }
        else { ball(g, e.x - 10 * sc, y, 8 * sc, '#ffd23a', 1.6); ball(g, e.x + 10 * sc, y, 8 * sc, '#ffd23a', 1.6); ball(g, e.x - 9 * sc, y, 4 * sc, INK, 0); ball(g, e.x + 11 * sc, y, 4 * sc, INK, 0); }
        g.globalAlpha = 1;
      }
      // Sowa's swoop lane: from the owl through the hero (follows the hero, solid and still for the last OWL.lock s)
      function owlLane(e) {
        if (e.st !== 'aim') return;
        var lk = e.stT <= OWL.lock;
        g.save(); g.translate(e.x, e.y); g.rotate(Math.atan2(e.dy, e.dx));
        var L = OWL.len, wd = 30;
        g.beginPath(); g.moveTo(0, -wd); g.lineTo(L - 30, -wd); g.lineTo(L - 30, -wd - 9); g.lineTo(L, 0); g.lineTo(L - 30, wd + 9); g.lineTo(L - 30, wd); g.lineTo(0, wd); g.closePath();
        g.fillStyle = 'rgba(207,65,45,' + (lk ? 0.34 : 0.2) + ')'; g.fill();
        if (!lk) g.setLineDash([9, 7]); g.lineWidth = lk ? 4 : 2.5; g.strokeStyle = 'rgba(240,90,70,.95)'; g.stroke(); g.setLineDash([]);
        g.restore();
        if (lk) text('!', e.x, e.y - (e.h || 0) - 58 * e.sc, 30, RED, 'center', 5);
      }
      // Zima (crown 3): the gust is the same without the haze (view 0), white streaks over a light veil of snow
      function drawStorm(hx, hy) {
        var k = stormK(), T = TWISTS[R.arena.id], i, C = T.col;
        if (k <= 0) return;
        if (T.view) {
          var hz = T.haze, r0 = T.view * 0.7, r1 = T.view * 1.35 + (1 - k) * 500, gr = g.createRadialGradient(hx, hy, r0, hx, hy, r1);
          gr.addColorStop(0, 'rgba(' + hz + ',0)'); gr.addColorStop(1, 'rgba(' + hz + ',' + (0.94 * k).toFixed(3) + ')');
          g.fillStyle = gr; g.fillRect(0, 0, LW + 1, LH + 1);
        } else { g.globalAlpha = 0.18 * k; g.fillStyle = '#fff'; g.fillRect(0, 0, LW + 1, LH + 1); g.globalAlpha = 1; }
        var c = Math.cos(R.storm.a), sn = Math.sin(R.storm.a), W2 = LW + 160, H2 = LH + 160, t = reduced ? 0 : clock;
        g.lineCap = 'round';
        for (i = 0; i < 46; i++) {
          var px = ((cellRnd(i, 1, 90) * W2 + c * t * 260) % W2 + W2) % W2 - 80, py = ((cellRnd(i, 2, 91) * H2 + sn * t * 260) % H2 + H2) % H2 - 80;
          var len = 14 + cellRnd(i, 3, 92) * 22;
          g.globalAlpha = k * (0.35 + 0.4 * cellRnd(i, 4, 93)); g.lineWidth = 1.6 + cellRnd(i, 5, 94) * 1.6; g.strokeStyle = i % 3 ? C[0] : C[1];
          g.beginPath(); g.moveTo(px, py); g.lineTo(px - c * len, py - sn * len); g.stroke();
        }
        g.globalAlpha = 1;
      }
      function draw() {
        g.setTransform(DPR * S, 0, 0, DPR * S, 0, 0);
        if (!R) { drawGround(idleX, 0); return; }
        var sh = R.shake > 0 && !reduced ? R.shake * 16 : 0;
        var cx = R.x - LW / 2 + (sh ? rnd(-sh, sh) : 0), cy = R.y - LH / 2 + (sh ? rnd(-sh, sh) : 0);
        drawGround(cx, cy);
        g.save(); g.translate(-cx, -cy); drawWorld(); g.restore();
        if (R.arena.dark) {   // Nocny las: the dark over everything but the lights, then what must be seen in it
          drawDark(cx, cy);
          g.save(); g.translate(-cx, -cy); drawLit(); g.restore();
        }
        if (R.storm) drawStorm(R.x - cx, R.y - cy - 12);
        drawHud();
      }

      // ---------- screens ----------
      function closeOverlay() { if (overlay) { overlay.remove(); overlay = null; } opts = null; }
      function closePanel() { if (panel) { panel.close(); panel = null; } }
      function mk(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
      // a hero standing in a w x h box (the picker): fitted to the box from its pet geometry
      function heroIcon(c, h, w, hh) {
        var L = looks[h.id];
        if (!L) { c.translate(h.px || 36, 56); c.scale(h.ps || 1.35, h.ps || 1.35); (h.draw || drawHog)(c, 0, false); return; }
        var s = Math.min((w - 6) / (L.x1 - L.x0), (hh - 8) / -L.top);
        c.translate(w / 2 - (L.x0 + L.x1) / 2 * s, hh - 4); c.scale(s, s);
        L.paint(c, { t: 0, legs: 0, eye: 'open', mouth: 'smile', wag: 0.2 });
      }
      // zoom: drawn in a size[0] x size[1] box, shown (and rendered) that many times bigger
      function iconCanvas(size, paint, zoom) {
        var c = document.createElement('canvas'), d = Math.min(3, window.devicePixelRatio || 1) * (zoom || 1);
        c.width = Math.round(size[0] * d); c.height = Math.round(size[1] * d);
        var c2 = c.getContext('2d'); c2.scale(d, d); paint(c2);
        return c;
      }
      function openOverlay() {
        closeOverlay(); closePanel();
        overlay = mk('div', 'ob-ov');
        var card = mk('div', 'ob-card'); overlay.appendChild(card);
        el.appendChild(overlay);
        return card;
      }

      function showMenu() {
        state = 'menu'; R = null; ctx.music(ARENAS[save.arena].music); readLooks(); petsJoin();
        var card = openOverlay();
        card.classList.add('ob-menu');
        function build() {
          card.innerHTML = '';
          card.appendChild(mk('h2', '', 'Obrońcy łąki'));
          card.appendChild(mk('p', '', 'Robaczki idą na piknik! Wybierz obrońcę i przegoń je.'));
          var hs = mk('div', 'ob-heroes');
          HEROES.forEach(function (h) {
            var open = heroOpen(h), b = mk('button', 'ob-hero' + (open ? '' : ' lock') + (save.hero === h.id ? ' sel' : ''));
            b.type = 'button';
            b.appendChild(iconCanvas([76, 62], function (c) { heroIcon(c, h, 76, 62); }, 100 / 76));
            b.appendChild(mk('b', '', open ? heroName(h) : h.name));
            b.appendChild(mk('small', '', open ? h.info : '🔒 ' + h.need.text));
            // health, speed and the first weapon
            var hst = mk('div', 'hst');
            [['serce', String(h.hp)], ['lapki', String(h.spd)], [h.w, '']].forEach(function (q) {
              var sp = mk('span', q[1] ? '' : 'w'); sp.appendChild(iconCanvas([16, 16], function (c) { drawIcon(c, q[0], 16, 0); }));
              if (q[1]) sp.appendChild(document.createTextNode(q[1]));
              hst.appendChild(sp);
            });
            hst.title = 'Zdrowie ' + h.hp + ', szybkość ' + h.spd + ', broń: ' + UPS[h.w].n;
            b.appendChild(hst);
            var tl = mk('span', 'tr');   // the trait: one short line with its icon, and its number
            tl.appendChild(iconCanvas([18, 18], function (c) { drawIcon(c, 'tr_' + h.tr, 18, 0); }));
            tl.appendChild(document.createTextNode(TRAITS[h.tr].n));
            b.appendChild(tl);
            b.appendChild(mk('span', 'trn', TRAITS[h.tr].num(h)));
            b.onclick = function () {
              if (!open) {
                ctx.sfx('error');
                ctx.toast(h.name + ': ' + h.need.text.toLowerCase() + (h.pet ? ' albo przygarnij ' + h.pet + ' w Zwierzątkach' : '') + ', a dołączy do drużyny.');
                return;
              }
              save.hero = h.id; ctx.save(save); ctx.sfx('tap'); build();
            };
            hs.appendChild(b);
          });
          card.appendChild(hs);
          // the locked heroes that a Zwierzątko pet would open at once
          var byPet = HEROES.filter(function (h) { return h.pet && !heroOpen(h); }).map(function (h) { return h.name; });
          if (byPet.length) card.appendChild(mk('p', 'mut', '🐾 ' + byPet.join(', ').replace(/, ([^,]*)$/, ' i $1') + (byPet.length > 1 ? ' dołączą' : ' dołączy') + ' od razu, jeśli masz takie zwierzątko w Zwierzątkach.'));
          var sel = HB[save.hero], T = TRAITS[sel.tr], tp = mk('p', 'ob-trait');   // what the chosen hero's trait does
          tp.appendChild(iconCanvas([30, 30], function (c) { drawIcon(c, 'tr_' + sel.tr, 30, 0); }));
          var tt = mk('span'); tt.appendChild(mk('b', '', T.n + ': ')); tt.lastChild.style.fontWeight = '400'; tt.lastChild.style.color = '#8a6a10';
          tt.appendChild(document.createTextNode(T.say + ' (' + T.num(sel) + ')')); tp.appendChild(tt);
          card.appendChild(tp);
          // the chosen hero in numbers
          card.appendChild(chips([chip('serce', 'Zdrowie', String(sel.hp)), chip('lapki', 'Szybkość', String(sel.spd)), chip(sel.w, 'Broń:', UPS[sel.w].n)]));
          card.lastChild.style.justifyContent = 'center';
          var ars = mk('div', 'ob-ars');
          ARENAS.forEach(function (a, i) {
            var open = arenaOpen(i), kc = crownSel(i), kb = crownBest(i), wrap = mk('div', 'ob-arw'), rec = kc ? save.crec[a.id + kc] : null;
            var b = mk('button', 'ob-ar' + (open ? '' : ' lock') + (save.arena === i ? ' sel' : ''), (open ? '' : '🔒 ') + a.name + (save.won[a.id] ? ' ✔' : ''));
            b.type = 'button';
            // the small line: with a crown its record (the fastest win, else the longest run), else the land's
            b.appendChild(mk('small', '', !open ? 'najpierw ' + ARENAS[i - 1].name : kc ? 'korona ' + kc + ': ' + (rec && rec[1] ? 'wygrana ' + fmtT(rec[1]) : rec && rec[0] ? 'najdłużej ' + fmtT(rec[0]) : 'spróbuj!')
              : save.long[a.id] ? 'dłużej +' + fmtT(save.long[a.id]) : save.best[a.id] ? 'najdłużej ' + fmtT(save.best[a.id]) : 'boss: ' + BOSS[a.boss].name));
            b.onclick = function () {
              if (!open) { ctx.sfx('error'); ctx.toast('Najpierw obroń krainę ' + ARENAS[i - 1].name + '.'); return; }
              save.arena = i; ctx.save(save); ctx.sfx('tap'); ctx.music(a.music); build(); draw();
            };
            wrap.appendChild(b);
            if (save.won[a.id]) {   // korony: won = a gold crown, open = white, locked = grey
              var crs = mk('div', 'ob-crs');
              CROWNS.forEach(function (K, ci) {
                var c = ci + 1, ok = crownOpen(i, c), cb = mk('button', 'ob-cr' + (ok ? '' : ' lock') + (kc === c ? ' on' : ''));
                cb.type = 'button';
                cb.title = 'Korona ' + c + (c <= kb ? ': wygrana' : ok ? '' : ': zamknięta');
                cb.setAttribute('aria-pressed', kc === c ? 'true' : 'false');
                cb.appendChild(crownIcon(c, c <= kb ? 'won' : ok ? 'open' : 'lock'));
                cb.onclick = function () {
                  if (!ok) { ctx.sfx('error'); ctx.toast('Najpierw wygraj koronę ' + (c - 1) + ': ' + a.name + '.'); return; }
                  pickCrown(i, c); ctx.sfx(crownSel(i) ? 'open' : 'tap'); ctx.music(a.music); build(); draw();
                };
                crs.appendChild(cb);
              });
              wrap.appendChild(crs);
            }
            ars.appendChild(wrap);
          });
          card.appendChild(ars);
          var kc0 = crownSel(save.arena);
          if (kc0) card.appendChild(crownLine(kc0, ARENAS[save.arena]));
          card.appendChild(mk('p', 'mut', 'Wytrzymaj 5 minut i przegoń bossa. Uwaga na: ' + ARENAS[save.arena].warn + '.'));
          var poor = ctx.balance() < PRICE, play = mk('button', 'ng-btn', (kc0 ? 'Graj z koroną ' + kc0 : 'Graj') + ' za ' + PRICE + ' ★');
          play.type = 'button'; play.disabled = poor;
          play.onclick = function () { if (!ctx.spend(PRICE, 'wyprawa: ' + ARENAS[save.arena].name)) { build(); return; } start(); };
          card.appendChild(play);
          if (poor) {
            var pm = mk('p', 'ng-poor');
            pm.innerHTML = 'Brakuje ' + (PRICE - ctx.balance()) + ' ★. Zdobądź je w <a href="/matma/">Matmie</a>, <a href="/angielski/">Angielskim</a> albo <a href="/polski/">Polskim</a>.';
            card.appendChild(pm);
          }
          var al = albumList(), row = mk('div', 'ob-row'), ab = mk('button', 'ng-btn sec', '📖 Album (' + al.got + '/' + al.list.length + ')');
          ab.type = 'button'; ab.onclick = function () { ctx.sfx('open'); showAlbum(); };
          // the talent garden, with the seeds we have
          var gb = mk('button', 'ng-btn sec ob-gbtn'); gb.type = 'button';
          gb.appendChild(seedIcon(24)); gb.appendChild(document.createTextNode(save.seeds + ' · Ogród talentów'));
          if (talentNext()) gb.appendChild(mk('i', '', 'kup!'));   // something can be bought
          gb.onclick = function () { ctx.sfx('open'); showGarden(); };
          row.appendChild(gb); row.appendChild(ab); card.appendChild(row);
        }
        build();
      }

      // ---------- korony in the menu ----------
      // a toggle's picture: the crown (gold = won, white = open, grey = locked) and its number
      // (h tall, 5/3 h wide: the crown on the left, the number on the right)
      function crownIcon(n, how, h) {
        h = h || 24;
        var w = Math.round(h * 5 / 3), k = h / 26;
        return iconCanvas([w, h], function (c) {
          c.save(); c.translate(h * 0.56, h - 2.5 * k); c.scale(k, k);
          crownBadge(c, how === 'won' ? '#ffd23a' : how === 'open' ? '#fff' : '#d5dbe7', 1.8); c.restore();
          c.font = Math.round(h * 0.78) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = how === 'lock' ? '#8a94b0' : INK; c.fillText(String(n), h * 1.36, h / 2 + 1);
        });
      }
      // the same at its own size in css px (the end panel's lines)
      function crownPx(n, how) { var c = crownIcon(n, how, 26); c.style.width = '43px'; c.style.height = '26px'; return c; }
      // what the chosen crown does (chips from CROWNS and TWISTS) and its reward
      function crownLine(n, a) {
        var K = crownK(n, a), TW = TWISTS[a.id], box = mk('div', 'ob-kline'), list = [];
        box.appendChild(crownIcon(n, 'won', 22));
        list.push(chip('st_n', 'Robaczki', '+' + pct(K.rate - 1)), chip('serce', 'Zdrowie', '+' + pct(K.hp - 1)), chip('st_dmg', 'Gryzą', '+' + pct(K.hurt - 1)));
        if (K.elite.length) list.push(chip('korona', 'Duży z koroną', '+' + K.elite.length));
        if (K.boss) list.push(chip('boss_' + a.boss, 'Boss:', K.bossSpd > 1 ? 'nowy atak, szybszy' : 'nowy atak'));
        if (K.twist && TW) list.push(chip('tw_' + TW.k, TW.n, TW.say));
        list.push(chip('nasionko', 'Wygrana: nasionka', '+' + pct(K.seeds)));
        list.forEach(function (c) { box.appendChild(c); });
        return box;
      }

      // ---------- the bug album ----------
      // every entry, built from the tables: each EN kind in every colour (1 + TIERS), each land's crowned bug, each boss.
      // n: how many were chased away (save.album)
      function albumList() {
        var list = [], tiers = [1].concat(Object.keys(TIERS).map(Number)), elites = {}, got = 0;
        function num(v) { return +v || 0; }
        Object.keys(EN).forEach(function (kind) {
          var a = Array.isArray(save.album[kind]) ? save.album[kind] : [];
          tiers.forEach(function (t) { list.push({ kind: kind, tier: t, d: EN[kind], pl: EN[kind].n, en: EN[kind].en, n: num(a[t - 1]) }); });
        });
        ARENAS.forEach(function (ar) {
          if (elites[ar.elite]) return; elites[ar.elite] = 1;
          list.push({ kind: ar.elite, elite: true, d: EN[ar.elite], pl: ar.eliteName, en: 'big ' + EN[ar.elite].en, n: num(save.album['elite:' + ar.elite]) });
        });
        Object.keys(BOSS).forEach(function (k) { list.push({ kind: k, boss: true, d: BOSS[k], pl: BOSS[k].name, en: BOSS[k].en, n: num(save.album['boss:' + k]) }); });
        list.forEach(function (x) { if (x.n > 0) got++; });
        return { list: list, got: got };
      }
      // add the run's counts to save.album (the caller saves)
      function albumMerge() {
        Object.keys(R.alb).forEach(function (k) {
          var v = R.alb[k], i;
          if (Array.isArray(v)) {
            var s = Array.isArray(save.album[k]) ? save.album[k] : [];
            for (i = 0; i < v.length; i++) s[i] = (+s[i] || 0) + (v[i] || 0);
            for (i = 0; i < s.length; i++) s[i] = +s[i] || 0;
            save.album[k] = s;
          } else save.album[k] = (+save.album[k] || 0) + v;
        });
        R.alb = {};
      }
      // fit a drawing into a w x h box: measure what it paints on a scratch canvas first (so new bugs need no numbers)
      var fits = {};
      function fitBox(key, paint, w, h) {
        if (fits[key]) return fits[key];
        var N = 240, c = document.createElement('canvas'); c.width = c.height = N;
        var c2 = c.getContext('2d'); c2.translate(N / 2, N / 2); paint(c2);
        var px = c2.getImageData(0, 0, N, N).data, x0 = N, y0 = N, x1 = -1, y1 = -1, x, y;
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) if (px[(y * N + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) { x0 = y0 = N / 2 - 20; x1 = y1 = N / 2 + 20; }
        var sc = Math.min((w - 6) / (x1 - x0 + 1), (h - 6) / (y1 - y0 + 1), 2.4);
        return (fits[key] = { sc: sc, cx: (x0 + x1) / 2 - N / 2, cy: (y0 + y1) / 2 - N / 2 });
      }
      function albumPaint(x) {
        var T = TIERS[x.tier], fake = { c: T ? T.c : null, st: 'go', t: 0 };
        return function (c) {
          if (x.boss && x.d.segs) {   // Wielka Gąsienica: three segments of its body behind the head
            for (var i = 2; i >= 0; i--) { c.save(); c.translate(-34 - i * 24, 6); drawCatSeg(c, 0.4 + i, { rr: 19 - i * 1.5, i: i, last: i === 2 }); c.restore(); }
            x.d.draw(c, 0.4, fake); return;
          }
          if (x.boss) { x.d.draw(c, 0.4, fake); return; }
          x.d.draw(c, 0.4, fake);
          if (x.elite) crown(c, -x.d.r - 4);
        };
      }
      function showAlbum() {
        state = 'menu';
        var card = openOverlay(), al = albumList(), sec = null;
        card.classList.add('ob-wide');
        card.appendChild(mk('h2', '', 'Album robaczków'));
        card.appendChild(mk('p', '', 'Odkryte: ' + al.got + ' / ' + al.list.length));
        card.appendChild(mk('p', 'mut', 'Przegoń robaczka, a trafi do albumu. Liczba mówi, ile ich już przegoniono.'));
        al.list.forEach(function (x) {
          var group = x.boss ? 'Bossy' : x.elite ? 'Duże z koroną' : 'Robaczki';
          if (!sec || sec.group !== group) { card.appendChild(mk('p', 'ob-sec', group)); sec = mk('div', 'ob-alb'); sec.group = group; card.appendChild(sec); }
          var known = x.n > 0, cell = mk('div', 'ob-ab ' + (x.boss ? 'boss' : x.elite ? 'elite' : 't' + x.tier) + (known ? '' : ' unk'));
          var paint = albumPaint(x), key = (x.boss ? 'boss:' : x.elite ? 'elite:' : '') + x.kind, f = fitBox(key, paint, 72, 56);
          cell.appendChild(iconCanvas([72, 56], function (c) {
            c.save(); c.translate(36, 28); c.scale(f.sc, f.sc); c.translate(-f.cx, -f.cy); paint(c); c.restore();
            if (!known) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#4a557a'; c.fillRect(0, 0, 72, 56); c.globalCompositeOperation = 'source-over'; }
          }));
          cell.appendChild(mk('b', '', known ? x.pl : '?'));
          if (known) { cell.appendChild(mk('small', '', x.en)); cell.appendChild(mk('i', '', '× ' + x.n)); }
          sec.appendChild(cell);
        });
        var back = mk('button', 'ng-btn', 'Wróć'); back.type = 'button';
        back.onclick = function () { ctx.sfx('close'); showMenu(); };
        card.appendChild(back);
      }

      // ---------- the numbers (chips with an icon) ----------
      // one chip: icon, label, the value (and with b: "a -> b", b in green)
      function chip(ic, label, a, b) {
        var c = mk('span', 'ob-chip');
        c.appendChild(iconCanvas([17, 17], function (c2) { drawIcon(c2, ic, 17, 0); }));
        c.appendChild(document.createTextNode((label ? label + ' ' : '') + a + (b != null ? ' → ' : '')));
        if (b != null) c.appendChild(mk('strong', '', b));
        return c;
      }
      function chips(list) { var d = mk('div', 'ob-chips'); list.forEach(function (c) { d.appendChild(c); }); return d; }
      function fmtStat(k, v) {
        var F = STATN[k];
        return F.yes ? (v ? 'tak' : 'nie') : F.x ? '×' + num(v) : F.plus ? '+' + num(v) : num(v) + (F.u || '');
      }
      function statLabel(id, k) { return (STAT_AS[id] && STAT_AS[id][k]) || STATN[k].n; }
      var STAT_ORDER = ['dmg', 'n', 'pierce', 'hits', 'cd', 'rad', 'sc', 'spd', 'dur', 'both'];
      // a weapon's numbers at level L (all of them), or what changes from level L to L + 1 (from: true)
      function weaponChips(id, L, from) {
        var T = W[id], out = [];
        STAT_ORDER.forEach(function (k) {
          if (!T[k]) return;
          if (from) { var a = T[k][L - 1], b = T[k][L]; if (a !== b) out.push(chip(STATN[k].ic, statLabel(id, k), fmtStat(k, a), fmtStat(k, b))); }
          else out.push(chip(STATN[k].ic, statLabel(id, k), fmtStat(k, T[k][L - 1])));
        });
        return out;
      }
      // a new weapon: its main numbers at level 1
      function weaponMain(id) {
        var T = W[id], out = [];
        ['dmg', 'n', 'cd', 'rad'].forEach(function (k) { if (T[k] && out.length < 3) out.push(chip(STATN[k].ic, statLabel(id, k), fmtStat(k, T[k][0]))); });
        return out;
      }
      function evoChips(w) {
        var E = EVO[w];
        return EVO_SHOW[w].map(function (p) { var v = typeof p[1] === 'function' ? p[1](E) : E[p[1]]; return chip(STATN[p[0]].ic, statLabel(w, p[0]), fmtStat(p[0], v)); });
      }
      // a helper: its whole effect at L levels [icon, label, value]
      function helperFx(id, L) {
        var mag = R ? R.hero.mag || 1 : 1, kar = R && upLv('karuzela') ? EVO.zoledzie.pick : 0;
        switch (id) {
          case 'sila': return ['st_dmg', 'Wszystko', '+' + pct(HELP.sila * L)];
          case 'budzik': return ['st_cd', 'Przerwy', '−' + pct(HELP.budzik * L)];
          case 'lapki': return ['lapki', 'Bieg', '+' + pct(HELP.lapki * L)];
          case 'serce': return ['serce', 'Zdrowie', '+' + HELP.serce * L];
          case 'magnes': return ['st_pick', 'Zasięg rosy', String(Math.round((PICK + HELP.magnes * L) * mag + kar))];
          case 'skorka': return ['skorka', 'Ugryzienie', '−' + num(HELP.skorka * L)];
          case 'jagodki': return ['st_regen', 'Leczenie', num(HELP.jagodki * L) + '/s'];
        }
        return null;
      }
      // the chips under a card: L = the level we have now
      function cardChips(id, L) {
        if (id === 'jagoda') return chips([chip('serce', 'Zdrowie', '+' + BERRY_HP)]);
        var U = UPS[id];
        if (U.evo) return chips(evoChips(U.evo));
        if (U.w) return chips(L ? weaponChips(id, L, true) : weaponMain(id));
        var a = helperFx(id, L), b = helperFx(id, L + 1);
        if (!b) return chips([]);
        return chips([L || id === 'magnes' ? chip(b[0], b[1], a[2], b[2]) : chip(b[0], b[1], b[2])]);
      }

      // ---------- seeds ----------
      function seedIcon(size) {
        var c = iconCanvas([size, size], function (c2) { drawIcon(c2, 'nasionko', size, 0); });
        c.style.width = c.style.height = size + 'px';
        return c;
      }
      // 1 nasionko, 2 nasionka, 5 nasionek
      function seedWord(n) { var d = n % 10, h = n % 100; return n === 1 ? 'nasionko' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'nasionka' : 'nasionek'; }
      function talentPrice(t) { var L = save.tal[t.id] || 0; return L < t.cost.length ? t.cost[L] : 0; }
      // something in the garden can be bought now
      function talentNext() { return TALENTS.some(function (t) { var p = talentPrice(t); return p && p <= save.seeds; }); }
      function talentLevels() { var n = 0; TALENTS.forEach(function (t) { n += save.tal[t.id] || 0; }); return n; }
      function talentSpent() { var n = 0; TALENTS.forEach(function (t) { for (var i = 0; i < (save.tal[t.id] || 0); i++) n += t.cost[i]; }); return n; }
      function buyTalent(id) {
        var t = TB[id], p = t && talentPrice(t);
        if (!p) return false;
        if (save.seeds < p) { ctx.sfx('error'); ctx.toast('Brakuje ' + (p - save.seeds) + ' ' + seedWord(p - save.seeds) + '. Zbieraj je w wyprawach!'); return false; }
        save.seeds -= p; save.tal[id] = (save.tal[id] || 0) + 1;
        ctx.save(save); ctx.sfx('buy');
        ctx.sticker('talent');
        ctx.stat('talents', talentLevels(), 'max');
        return true;
      }
      // "Zwróć nasionka": every talent back to seeds (never stars), so the child can try another set
      function refundTalents() {
        var n = talentSpent();
        if (!n) return 0;
        save.seeds += n; save.tal = {}; ctx.save(save); ctx.sfx('close');
        return n;
      }
      // the picture of a talent: a flower pot; the plant grows with the level and its flower is the talent's icon
      function potPaint(c, t, L, w, h) {
        var k = L / t.cost.length, cx = w / 2, base = h - 20, top = base - 12 - 20 * k, i;
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx, base); c.quadraticCurveTo(cx - 4, (base + top) / 2, cx, top + 6); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#4f9a3c'; c.stroke();
        for (i = 0; i < 1 + Math.round(k * 2); i++) {
          c.save(); c.translate(cx, base - 6 - i * 8); c.scale(i % 2 ? -1 : 1, 1); ell(c, 7, -2, 7, 3.6, '#74c35a', 1.4, -0.45); c.restore();
        }
        // the pot
        c.beginPath(); c.moveTo(cx - 17, base - 2); c.lineTo(cx + 17, base - 2); c.lineTo(cx + 13, h - 3); c.lineTo(cx - 13, h - 3); c.closePath(); c.fillStyle = '#d9774a'; c.fill(); outline(c, 2);
        rrPath(c, cx - 20, base - 6, 40, 7, 3); c.fillStyle = '#e8946a'; c.fill(); outline(c, 2);
        // the flower = the talent's icon (pale before the first level)
        var s = 1 + 0.3 * k;
        c.save(); c.translate(cx, top - 6); c.scale(s, s);
        if (!L) c.globalAlpha = 0.45;
        ICON[t.ic](c, 0);
        c.restore();
      }
      function showGarden() {
        state = 'menu';
        var card = openOverlay(), sure = false;
        card.classList.add('ob-garden');
        function build() {
          card.innerHTML = '';
          card.appendChild(mk('h2', '', 'Ogród talentów'));
          var sl = mk('p', 'ob-seedline'); sl.appendChild(seedIcon(30)); sl.appendChild(document.createTextNode('Masz ' + save.seeds + ' ' + seedWord(save.seeds)));
          card.appendChild(sl);
          card.appendChild(mk('p', 'mut', 'Nasionka dają robaczki, duże z koroną, boss i każda minuta wyprawy. Talent pomaga w każdej wyprawie.'));
          var grid = mk('div', 'ob-tal');
          TALENTS.forEach(function (t) {
            var L = save.tal[t.id] || 0, max = L >= t.cost.length, p = talentPrice(t), tc = mk('div', 'ob-tc' + (max ? ' max' : ''));
            var pic = iconCanvas([96, 84], function (c) { potPaint(c, t, L, 96, 84); }); pic.className = 'pic'; tc.appendChild(pic);
            tc.appendChild(mk('b', '', t.n));
            var pips = mk('div', 'ob-pips');
            for (var i = 0; i < t.cost.length; i++) pips.appendChild(mk('i', i < L ? 'on' : ''));
            tc.appendChild(pips);
            // the exact effect: now -> after the next level
            tc.appendChild(mk('div', 'per', t.say));
            var fx = mk('div', 'fx');
            if (!L) { fx.appendChild(document.createTextNode('Kup: ')); fx.appendChild(mk('strong', '', t.fx(1, t))); }
            else if (max) fx.appendChild(document.createTextNode('Masz: ' + t.fx(L, t)));
            else { fx.appendChild(document.createTextNode('Masz: ' + t.fx(L, t) + ' → ')); fx.appendChild(mk('strong', '', t.fx(L + 1, t))); }
            tc.appendChild(fx);
            if (t.cost.length > 1) tc.appendChild(mk('div', 'per', 'Każdy poziom: ' + t.fx(1, t)));
            var b = mk('button', p > save.seeds ? 'poor' : ''); b.type = 'button';
            if (max) { b.textContent = 'Gotowe ✔'; b.disabled = true; }
            else { b.appendChild(document.createTextNode('Kup ')); b.appendChild(iconCanvas([20, 20], function (c) { drawIcon(c, 'nasionko', 20, 0); })); b.appendChild(document.createTextNode(String(p))); }
            b.onclick = function () { if (buyTalent(t.id)) { sure = false; build(); } };
            tc.appendChild(b);
            grid.appendChild(tc);
          });
          card.appendChild(grid);
          var back = mk('button', 'ng-btn', 'Wróć'); back.type = 'button';
          back.onclick = function () { ctx.sfx('close'); showMenu(); };
          card.appendChild(back);
          var spent = talentSpent();
          if (spent) {
            var row = mk('div', 'ob-row'), rb = mk('button', 'ng-btn sec', sure ? 'Na pewno? Oddaj talenty za ' + spent + ' ' + seedWord(spent) : 'Zwróć nasionka'); rb.type = 'button';
            rb.onclick = function () {
              if (!sure) { sure = true; ctx.sfx('tap'); build(); return; }
              var n = refundTalents(); sure = false; ctx.toast('Wróciło ' + n + ' ' + seedWord(n) + '. Wybierz talenty jeszcze raz!'); build();
            };
            row.appendChild(rb); card.appendChild(row);
            card.appendChild(mk('p', 'mut', 'Talenty można oddać: wrócą wszystkie nasionka.'));
          }
        }
        build();
      }

      // kc: the crown (the test hook), else the one chosen in the menu
      function start(kc) {
        closeOverlay(); closePanel();
        newRun(HB[save.hero], ARENAS[save.arena], kc == null ? crownSel(save.arena) : clamp(kc | 0, 0, CROWNS.length));
        save.runs++; ctx.save(save);
        ctx.music(R.arena.music);
        joy.on = false; keys = {};
        state = 'run';
      }

      // the cards that can be drawn at random (not the super-weapons); w: a weapon or helper we have comes more often
      function drawPool() {
        var pool = [];
        Object.keys(UPS).forEach(function (id) {
          var L = upLv(id);
          if (UPS[id].evo || L >= MAX_LV || (UPS[id].w && !L && weaponCount() >= MAX_WEAPONS)) return;
          if (EVO[id] && upLv(EVO[id].id)) return;   // it has grown into its super-weapon already
          pool.push({ id: id, w: L ? 1.7 : 1 });
        });
        return pool;
      }
      // 3 cards: every super-weapon that can be taken comes first; avoid: the cards shown before "Inne karty"
      function options(avoid) {
        var out = evoReady().slice(0, 3), pool = drawPool(), first = pool;
        if (avoid) { first = pool.filter(function (p) { return avoid.indexOf(p.id) < 0; }); pool = pool.filter(function (p) { return avoid.indexOf(p.id) >= 0; }); }
        else pool = [];
        while (out.length < 3 && (first.length || pool.length)) {
          var from = first.length ? first : pool, sum = 0, i;
          from.forEach(function (p) { sum += p.w; });
          var x = Math.random() * sum;
          for (i = 0; i < from.length - 1; i++) { x -= from[i].w; if (x <= 0) break; }
          out.push(from.splice(i, 1)[0].id);
        }
        if (!out.length) out.push('jagoda');
        return out;
      }
      function canReroll() {
        if (state !== 'choose' || !opts || opts[0] === 'jagoda' || R.rerolls <= 0) return false;
        var free = opts.filter(function (id) { return !UPS[id].evo; }).length;   // the super-weapons stay
        return free > 0 && drawPool().length > free;   // something else to draw
      }
      function reroll() {
        if (!canReroll()) return false;
        R.rerolls--; opts = options(opts); ctx.sfx('swap');
        fillChoice();
        return true;
      }
      // a small line on a card: "łączy się z: <icon> Budzik"
      function hint(label, ids, sep) {
        var h = mk('small', 'ob-hint', label);
        ids.forEach(function (id, i) {
          if (i) h.appendChild(document.createTextNode(sep || ','));
          h.appendChild(iconCanvas([20, 20], function (c) { drawIcon(c, id, 20, 0); }));
          h.appendChild(document.createTextNode(UPS[id].n));
        });
        return h;
      }
      var choiceBox = null, rerollBtn = null;
      function openChoice() {
        var why = R.why = R.pending.shift();
        // every card is at its top: a level gives SEED.maxed seeds at once, no card to pick (a gift keeps the berry card)
        if (why === 'lvl' && !evoReady().length && !drawPool().length) {
          R.seeds += SEED.maxed;
          seedBurst(R.x, R.y - 26, SEED.maxed); sfx('coin');   // a bit higher: Lis's "Zryw!" shows at R.y - 50
          if (R.tr === 'zryw' && R.pending.indexOf('lvl') < 0) dashUp();   // Zryw: after the last level, as after a card
          return;   // state stays 'run'; the next frame opens what is still pending
        }
        state = 'choose'; joy.on = false; keys = {};
        ctx.sfx(why === 'gift' ? 'win' : 'star');
        var card = openOverlay();
        opts = options();
        card.appendChild(mk('h2', '', why === 'gift' ? 'Prezent!' : 'Poziom ' + (R.lvl - R.pending.filter(function (p) { return p === 'lvl'; }).length) + '!'));
        card.appendChild(mk('p', 'mut', 'Wybierz jedno:'));
        choiceBox = mk('div', 'ob-opts');
        card.appendChild(choiceBox);
        rerollBtn = mk('button', 'ng-btn sec'); rerollBtn.type = 'button';
        rerollBtn.onclick = reroll;
        var row = mk('div', 'ob-row'); row.appendChild(rerollBtn); card.appendChild(row);
        fillChoice();
      }
      function fillChoice() {
        choiceBox.innerHTML = '';
        opts.forEach(function (id, i) {
          var L = id === 'jagoda' ? 0 : upLv(id), U = UPS[id], E = U && U.evo ? EVO[U.evo] : null, b = mk('button', 'ob-opt' + (E ? ' evo' : ''));
          b.type = 'button';
          b.appendChild(iconCanvas([56, 56], function (c) { drawIcon(c, id, 56, 0); }));
          var tx = mk('div'), nm = mk('b', '', id === 'jagoda' ? 'Jagoda' : U.n);
          if (E) nm.insertBefore(mk('i', 'gold', 'SUPER!'), nm.firstChild);
          else if (id !== 'jagoda') nm.appendChild(mk('i', L ? '' : 'new', L ? 'poziom ' + (L + 1) : 'nowe'));
          tx.appendChild(nm);
          tx.appendChild(mk('span', 'say', id === 'jagoda' ? 'Przywraca trochę zdrowia' : U.w ? U.say[E ? 0 : L] : U.say));
          tx.appendChild(cardChips(id, L));   // the numbers: what changes from this level to the next
          // hints, so the pairs can be found: weapon -> its helper, helper -> the weapons we have that it grows
          if (E) tx.appendChild(hint('', [U.evo, E.need], ' +'));
          else if (U && U.w && EVO[id]) tx.appendChild(hint('łączy się z:', [EVO[id].need]));
          else if (U && !U.w) {
            var mine = R.order.filter(function (w) { return EVO[w] && EVO[w].need === id; });
            if (mine.length) tx.appendChild(hint('pomaga:', mine));
          }
          b.appendChild(tx);
          b.onclick = function () { choose(i); };
          choiceBox.appendChild(b);
        });
        rerollBtn.textContent = '🔄 Inne karty (' + R.rerolls + ')';
        rerollBtn.style.display = canReroll() ? '' : 'none';
      }
      function choose(i) {
        if (state !== 'choose' || !opts || !opts[i]) return;
        addUp(opts[i]); ctx.sfx('buy');
        closeOverlay();
        if (R.why === 'lvl' && R.tr === 'zryw') R.dashQ = true;   // Zryw: after the last card of the level(s)
        if (R.pending.length) openChoice();
        else { state = 'run'; R.inv = Math.max(R.inv, 0.5); if (R.dashQ) { R.dashQ = false; dashUp(); } }
      }

      // the pause screen's numbers: every weapon now, the helpers together, the trait in this run, the talents
      function pauseStats() {
        var box = mk('div', 'ob-stats');
        var sub2 = '';
        function row(ic, title, sub, list, cls) {
          var r = mk('div', 'ob-st' + (cls ? ' ' + cls : '')), cv2 = iconCanvas([30, 30], function (c) { drawIcon(c, ic, 30, 0); });
          cv2.className = 'big'; r.appendChild(cv2);
          var d = mk('div'), h = mk('b', '', title); if (sub) h.appendChild(mk('small', '', sub));
          d.appendChild(h); if (cls === 'wide' && sub2) d.appendChild(mk('div', 'sub2', sub2));
          d.appendChild(chips(list)); r.appendChild(d); box.appendChild(r);
          return r;
        }
        R.order.forEach(function (id) {
          var U = UPS[id];
          if (U.evo) row(id, U.n, 'super!', evoChips(U.evo), 'gold');
          else if (U.w) row(id, U.n, 'poziom ' + upLv(id), weaponChips(id, upLv(id)));
        });
        // everything together (helpers, talents and the hero)
        var all = [chip('serce', 'Zdrowie', Math.ceil(R.hp) + ' / ' + R.maxHp), chip('lapki', 'Bieg', String(Math.round(R.spd))),
          chip('st_dmg', 'Obrażenia', '×' + num(R.dmgMul)), chip('st_cd', 'Częstość', '×' + num(1 / R.cdMul)), chip('st_pick', 'Zasięg rosy', String(Math.round(R.pick)))];
        if (R.armor) all.push(chip('skorka', 'Ugryzienie', '−' + num(R.armor)));
        if (R.regen) all.push(chip('st_regen', 'Leczenie', num(R.regen) + '/s'));
        var helpers = R.order.filter(function (id) { return !UPS[id].w; }).map(function (id) { return UPS[id].n + ' ' + R.ups[id]; });
        var sub2 = helpers.join(', ');
        row('sila', 'Razem', '', all, 'wide');
        var T = TRAITS[R.tr], tl = [chip('tr_' + R.tr, T.cnt + ':', R.tr === 'zycia' ? (R.lifeUsed ? '1 / 1' : '0 / 1') : String(R.trN))];
        if (R.tr === 'kopacz') tl.push(chip('st_n', 'Wpadło:', String(R.trC)));
        row('tr_' + R.tr, T.n, T.num(R.hero), tl);
        var tal = TALENTS.filter(function (t) { return talLv(t.id); });
        if (tal.length) row('nasionko', 'Talenty', 'z ogrodu', tal.map(function (t) { return chip(t.ic, t.n, t.fx(talLv(t.id), t)); }));
        return box;
      }
      function openPause() {
        if (state !== 'run') return;
        state = 'pause'; joy.on = false; keys = {};
        var card = openOverlay();
        card.classList.add('ob-pause');
        card.appendChild(mk('h2', '', 'Przerwa'));
        var go = mk('button', 'ng-btn', 'Graj dalej'); go.type = 'button';   // first, so a long list never hides it
        go.onclick = function () { closeOverlay(); state = 'run'; };
        card.appendChild(go);
        card.appendChild(mk('p', 'ob-sec', 'Statystyki'));
        card.appendChild(pauseStats());
        // the super-weapon pairs of the weapons we have: weapon (level/5) + helper = super-weapon
        var pairs = R.order.filter(function (id) { return EVO[id]; });
        if (pairs.length) {
          card.appendChild(mk('p', 'mut', 'Super-bronie: broń na poziomie 5 + pomocnik'));
          var pb = mk('div', 'ob-pairs');
          pairs.forEach(function (w) {
            var E = EVO[w], row = mk('span', upLv(w) >= MAX_LV && upLv(E.need) ? 'ready' : '');
            function ic(id, dim) { var c = iconCanvas([26, 26], function (c2) { drawIcon(c2, id, 26, 0); }); if (dim) c.className = 'dim'; row.appendChild(c); }
            ic(w); row.appendChild(document.createTextNode(upLv(w) + '/' + MAX_LV + ' +'));
            ic(E.need, !upLv(E.need)); row.appendChild(document.createTextNode('='));
            ic(E.id, !(upLv(w) >= MAX_LV && upLv(E.need))); row.appendChild(mk('b', '', E.n));
            pb.appendChild(row);
          });
          card.appendChild(pb);
        }
        var row = mk('div', 'ob-row'), end = mk('button', 'ng-btn sec', 'Zakończ wyprawę'); end.type = 'button';
        end.onclick = function () { closeOverlay(); state = 'down'; R.endT = 9; };
        row.appendChild(end); card.appendChild(row);
      }

      // save what the run has done so far; it can run twice: at the "Zostań dłużej" card (the win) and at the very end
      // (final). Kills, super-weapons and album counts are saved as the part not saved before.
      function commit(final) {
        if (!R || R.ended) return [];
        if (final) R.ended = true;
        var sec = Math.floor(Math.min(R.t, 3600)), a = R.arena, before = HEROES.filter(heroOpen).map(function (h) { return h.id; });
        var ex = Math.floor(Math.min(extra(), 3600));
        if (!save.best[a.id] || sec > save.best[a.id]) save.best[a.id] = sec;
        if (R.won) save.won[a.id] = true;
        if (ex > (save.long[a.id] || 0)) save.long[a.id] = ex;
        // seeds: the ones picked up and not saved yet, and at the very end one per full minute
        var ds = R.seeds - R.sc; R.sc = R.seeds;
        if (final) { R.seedsEnd = Math.min(SEED.minMax, Math.floor(R.t / 60)) * SEED.min; ds += R.seedsEnd; }
        // korony: the records of this land and crown; a crown win (once per run) opens the next crown and adds
        // K.seeds x the run's seeds (picked up + the minutes so far)
        var kWin = false;
        if (R.crown) {
          var rk = a.id + R.crown, rc = save.crec[rk] || [0, 0], pre = R.won ? Math.floor(R.winT) : sec;
          rc[0] = Math.max(rc[0], pre);
          if (R.won) rc[1] = rc[1] ? Math.min(rc[1], pre) : pre;
          save.crec[rk] = rc;
          if (R.won && !R.kPaid) {
            R.kPaid = kWin = true;
            if (R.crown > (save.crowns[a.id] || 0)) { save.crowns[a.id] = R.crown; R.kNew = true; }
            R.kBonus = Math.round(R.K.seeds * (R.seeds + Math.min(SEED.minMax, Math.floor(R.winT / 60)) * SEED.min));
            ds += R.kBonus;
          }
        }
        if (ds > 0) save.seeds += ds;
        albumMerge();
        ctx.save(save);
        if (ds > 0) ctx.stat('seeds', ds);
        var dk = R.kills - R.kc; R.kc = R.kills;
        if (dk > 0) ctx.stat('bugs', dk);
        ctx.stat('best', sec, 'max');
        ctx.stat('mins', Math.floor(sec / 60), 'max');
        ctx.stat('lvl', R.lvl, 'max');
        if (R.lvl >= 15) ctx.sticker('lvl15');
        var de = R.evos - R.ec; R.ec = R.evos;
        if (de > 0) { ctx.stat('evos', de); ctx.sticker('super'); }
        if (R.won && !R.wonC) { R.wonC = true; ctx.stat('wins', 1); ctx.stat('arenas', wonCount(), 'max'); ctx.sticker(a.boss); }
        if (kWin) { ctx.sticker('k' + a.id + R.crown); ctx.stat('crowns', crownTotal(), 'max'); }
        if (ex > 0) ctx.stat('long', ex, 'max');
        var al = albumList();
        if (al.got) { ctx.stat('kinds', al.got, 'max'); if (al.got * 2 >= al.list.length) ctx.sticker('album'); }
        var fresh = HEROES.filter(function (h) { return heroOpen(h) && before.indexOf(h.id) < 0; });
        fresh.forEach(function (h) { ctx.sticker(h.id); });
        R.fresh = R.fresh.concat(fresh);
        return fresh;
      }
      // after the boss: "Wróć z wyprawy" or "Zostań dłużej!" (free); the win is saved either way
      function openStay() {
        state = 'stay'; joy.on = false; keys = {};
        var card = openOverlay(), rec = save.long[R.arena.id];
        card.classList.add('ob-small');
        card.appendChild(mk('h2', '', 'Wygrana!'));
        card.appendChild(mk('p', '', R.crown ? 'Korona ' + R.crown + ' zdobyta! Co teraz?' : 'Boss przegoniony. Co teraz?'));
        var stay = mk('button', 'ng-btn', 'Zostań dłużej!'); stay.type = 'button';
        stay.onclick = function () { stayLonger(true); };
        card.appendChild(stay);
        card.appendChild(mk('p', 'mut', 'Za darmo. Robaczków będzie coraz więcej. Ile wytrzymasz?' + (rec ? ' Rekord: +' + fmtT(rec) : '')));
        var row = mk('div', 'ob-row'), back = mk('button', 'ng-btn sec', 'Wróć z wyprawy'); back.type = 'button';
        back.onclick = function () { stayLonger(false); };
        row.appendChild(back); card.appendChild(row);
      }
      function stayLonger(yes) {
        if (state !== 'stay') return false;
        closeOverlay();
        if (!yes) { finish(); return true; }
        var news = [], idx = ARENAS.indexOf(R.arena);
        if (R.firstWin && ARENAS[idx + 1]) news.push('Nowa kraina: ' + ARENAS[idx + 1].name + '!');
        commit().forEach(function (h) { news.push('Nowy obrońca: ' + h.name + '!'); });
        if (news.length) ctx.toast(news.join(' '));
        R.long = true; R.longT0 = R.t; R.eliteT = R.t + LONG_ELITE; R.swarmT = R.t + 25;
        R.evT = Math.max(R.evT, R.t + 15); R.inv = 1;
        state = 'run';
        banner('Robaczków będzie więcej!', 2.2, PURPLE);
        ctx.sfx('open');
        return true;
      }
      function finish() {
        var won = R.won, a = R.arena, idx = ARENAS.indexOf(a), prevLong = save.long[a.id] || 0, ex = Math.floor(extra());
        commit(true);
        state = 'over';
        var lines = [];
        if (R.long) {
          lines.push('Dłużej o +' + fmtT(ex) + ' · poziom ' + R.lvl);
          lines.push(ex > prevLong ? 'Nowy rekord!' : 'Rekord tutaj: +' + fmtT(save.long[a.id] || 0));
        } else lines.push('Czas: ' + fmtT(R.t) + ' · poziom ' + R.lvl);
        lines.push('Przegonione robaczki: ' + R.kills);
        var got = R.seeds + R.seedsEnd;
        if (won && R.crown) lines.unshift({ text: 'Korona ' + R.crown + ' zdobyta!' + (R.kNew && R.crown < CROWNS.length ? ' Otwarta korona ' + (R.crown + 1) + '.' : ''), icon: function () { return crownPx(R.crown, 'won'); } });
        else if (R.crown) lines.unshift({ text: 'Korona ' + R.crown + ': ' + a.name, icon: function () { return crownPx(R.crown, 'open'); } });
        lines.push({ text: 'Nasionka: +' + got + (R.kBonus ? ' i +' + R.kBonus + ' za koronę' : '') + ' (masz ' + save.seeds + ')', icon: function () { return seedIcon(26); } });
        if (talentNext()) lines.push({ text: 'W Ogrodzie talentów możesz coś kupić!', muted: true });
        if (R.firstWin && ARENAS[idx + 1]) lines.push('Nowa kraina: ' + ARENAS[idx + 1].name + '!');
        if (R.firstWin) lines.push({ text: 'Otwarta korona 1: ' + a.name + '. Spróbuj trudniej!', icon: function () { return crownPx(1, 'open'); } });
        R.fresh.forEach(function (h) { lines.push('Nowy obrońca: ' + h.name + '!'); });
        if (!won) lines.push({ text: R.t >= RUN_T ? 'Boss był już blisko ucieczki. Jeszcze raz!' : 'Do bossa zabrakło ' + fmtT(RUN_T - R.t) + '.', muted: true });
        closeOverlay();
        panel = ctx.panel({
          big: won ? (R.crown ? '👑' : '🏆') : '💤', title: R.long ? 'Wielka wyprawa!' : won ? a.saved : heroName(R.hero) + ' musi odpocząć',
          lines: lines, medals: true, price: PRICE, button: 'Jeszcze raz', note: 'wyprawa: ' + a.name,
          onPlay: function () { panel = null; start(); },   // the same land and crown again
          secondary: [{ label: 'Zmień obrońcę', onClick: function () { panel = null; showMenu(); } }, { label: 'Wróć do gier', onClick: function () { panel = null; ctx.exit(); } }]
        });
      }

      // ---------- input ----------
      function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
      function onDown(e) {
        if (e.button > 0 || state !== 'run') return;
        e.preventDefault();
        var p = pos(e);
        if (p[0] / S > LW - 52 && p[1] / S < 62) { openPause(); return; }
        joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = p[0]; joy.oy = joy.y = p[1];
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      }
      function onMove(e) { if (joy.on && e.pointerId === joy.id) { var p = pos(e); joy.x = p[0]; joy.y = p[1]; } }
      function onUp(e) { if (e.pointerId === joy.id) joy.on = false; }
      function onKey(e) {
        if (state === 'choose' && /^(Digit|Numpad)[1-3]$/.test(e.code)) { choose(+e.code.slice(-1) - 1); return; }
        if (state === 'choose' && e.code === 'KeyR') { reroll(); return; }
        if (state !== 'run') return;
        if (e.code === 'Escape' || e.code === 'KeyP') { openPause(); return; }
        if (/^(Arrow|Key[WASD]$)/.test(e.code)) { keys[e.code] = true; e.preventDefault(); }
      }
      function onKeyUp(e) { keys[e.code] = false; }
      function onBlur() { keys = {}; }
      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onUp);
      window.addEventListener('keydown', onKey);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);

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

      if (window.NG_DEBUG) window.NG_DEBUG.obroncy = {
        run: function () { return R; }, state: function () { return state; }, save: function () { return save; },
        start: function (hero, arena, crown) { if (hero) save.hero = hero; if (arena != null) save.arena = arena; start(crown); },
        speed: function (k) { timeScale = k == null ? 1 : k; }, god: function (on) { god = on !== false; },
        move: function (x, y) { dbgMove = x == null ? null : [x, y]; }, opts: function () { return opts; }, pick: choose,
        step: function (sec) { for (var t = 0; t < sec; t += 0.025) update(0.025); draw(); },
        // set a card's level directly (a super-weapon takes its weapon's place); lvl 0 takes it away
        give: function (id, lvl) {
          if (!R || !UPS[id]) return false;
          lvl = lvl == null ? 1 : lvl | 0;
          if (lvl <= 0) { delete R.ups[id]; R.order = R.order.filter(function (x) { return x !== id; }); }
          else if (UPS[id].evo) { if (!R.ups[id]) evolve(id); }
          else { if (!R.ups[id]) { R.order.push(id); R.cd[id] = 0.3; } R.ups[id] = Math.min(MAX_LV, lvl); }
          recalc(); R.hp = Math.min(R.hp, R.maxHp);
          return true;
        },
        reroll: reroll, evo: function () { return EVO; },
        // a meadow event next to the hero (false when it cannot come, e.g. a third ladybug)
        event: function (kind) { return !!R && state === 'run' && !!EVENTS[kind] && spawnEvent(kind, true); },
        // beat the boss now (it comes first if it is not here yet); false in the extra time
        winNow: function () {
          if (!R || state !== 'run' || R.long) return false;
          if (!R.boss) { R.t = Math.max(R.t, RUN_T); spawnStep(0); }
          R.boss.born = BORN; kill(R.boss);
          return true;
        },
        stay: function (yes) { return stayLonger(yes !== false); },
        heroes: function () { return HEROES.map(function (h) { return h.id; }); },
        heroOpen: function (id) { return !!HB[id] && heroOpen(HB[id]); },
        menu: function () { closeOverlay(); closePanel(); showMenu(); },
        // the hero's trait in this run: { hero, trait, n (times it worked), gauge }; fire: make it work now
        // (Zwinny: the next hit is dodged; Szczęściarz: a lucky present next to the hero; Zbieraczka: nothing to fire)
        trait: function (fire) {
          if (!R) return null;
          var T = R.tr;
          if (fire && state === 'run') {
            if (T === 'kolczasty') spikeRing();
            else if (T === 'zwinny') R.dodgeNext = true;
            else if (T === 'szczesciarz') luckyDrop('gift', R.x + 40, R.y);
            else if (T === 'skorupa') { R.shellCd = 0; shellUp(); }
            else if (T === 'zryw') dashUp();
            else if (T === 'kopacz') digHole();
            else if (T === 'policzki') { R.cheekXp = Math.max(R.cheekXp, 12); cheekBurst(); }
            else if (T === 'zycia' && !R.lifeUsed) getUp();
          }
          return { hero: R.hero.id, trait: T, n: R.trN, caught: R.trC, gauge: traitGauge(), shell: R.shell, dash: R.dash, lifeUsed: R.lifeUsed, cheek: R.cheekN };
        },
        album: function () { return save.album; }, albumList: function () { return albumList(); },
        // seeds: { run: picked up in this run, end: the minute seeds it would get now, bank: save.seeds }
        seeds: function () { return { run: R ? R.seeds : 0, end: R ? Math.min(SEED.minMax, Math.floor(R.t / 60)) * SEED.min : 0, bank: save.seeds, tal: save.tal }; },
        garden: function () { closeOverlay(); closePanel(); showGarden(); }, buy: buyTalent, refund: refundTalents,
        // set a talent's level in the save (the next run uses it); give seeds
        tal: function (id, lvl) { if (!TB[id]) return false; lvl = clamp(lvl | 0, 0, TB[id].cost.length); if (lvl) save.tal[id] = lvl; else delete save.tal[id]; ctx.save(save); return true; },
        addSeeds: function (n) { save.seeds = Math.max(0, save.seeds + (n | 0)); ctx.save(save); return save.seeds; },
        pause: openPause, talents: function () { return TALENTS; },
        // show these cards on the open card screen (screenshots of the numbers)
        cards: function (ids) { if (state !== 'choose' || !ids || !ids.length) return false; opts = ids.slice(0, 3); fillChoice(); return true; },
        // korony: the saved crowns; the menu toggle (false when locked); set the best crown won of a land (it is won too)
        crowns: function () { return { best: save.crowns, sel: save.ksel, rec: save.crec, total: crownTotal(), seeds: save.seeds }; },
        crownPick: function (i, c) { var ok = pickCrown(i, c); if (state === 'menu' && overlay) showMenu(); return ok && crownSel(i) === c; },
        setCrowns: function (i, c) { var a = ARENAS[i]; save.won[a.id] = true; if (c) save.crowns[a.id] = clamp(c, 0, CROWNS.length); else delete save.crowns[a.id]; ctx.save(save); if (state === 'menu') showMenu(); return true; },
        crownLand: function (id, m) { if (m != null) CROWN_LAND[id] = m; return CROWN_LAND; },   // tuning only
        arenaTune: function (i, o) { if (o) Object.keys(o).forEach(function (k) { ARENAS[i][k] = o[k]; }); return ARENAS[i]; },   // tuning only
        bossTune: function (k, o) { if (o) Object.keys(o).forEach(function (q) { BOSS[k][q] = o[q]; }); return BOSS[k]; },   // tuning only
        hazard: function () { return !!R && state === 'run' && spawnHazard(true); },
        bossLog: function () { return R ? R.blog : null; },
        // Ogródek: is there a garden thing at (x, y) within r (the bots look ahead with it); the things around the hero;
        // a new garden for this run (salt)
        obstAt: function (x, y, r) { return obstAt(x, y, r || HERO_R); },
        obst: function () { return R && R.arena.obst ? obstSeen(R.x - 400, R.y - 400, 800, 800) : []; },
        obstSalt: function (n) { if (!R) return false; R.obsSalt = n | 0; R.obs = {}; return true; },
        // Pustynia: the funnels now; an antlion next to the hero digs one at once (tests and pictures)
        funnels: function () { return R ? R.funnels.map(function (f) { return { x: Math.round(f.x), y: Math.round(f.y), rad: f.rad, t: f.t, on: f.end < 0 && f.t >= f.warm }; }) : []; },
        dig: function (dx, dy) {
          if (!R || state !== 'run') return false;
          var e = makeEnemy('antlion', R.x + (dx == null ? 90 : dx), R.y + (dy == null ? 0 : dy), 1); e.born = BORN; digFunnel(e);
          return true;
        },
        storm: function () { return R ? R.storm : null; },
        // Nocny las: the light now ({ r, boost, scare, dim, aim }), the wild fireflies, a firefly next to the hero
        light: function () { return R ? { r: R.lightR, boost: R.boostT, scare: R.scare, dim: R.dimK, aim: R.arena.dark ? R.lightR + LIGHT.aim : Infinity, dark: !!R.arena.dark } : null; },
        flies: function () { return R ? R.flies.map(function (f) { return { x: Math.round(f.x), y: Math.round(f.y), t: f.t }; }) : []; },
        fly: function () { return !!R && state === 'run' && R.arena.dark && !!spawnFly(true); },
        // Zima: the hero's sliding speed; Bałwan's snowballs in the air
        ice: function () { return R ? { vx: R.vx, vy: R.vy, on: !!R.arena.ice } : null; },
        snow: function () { return R ? R.snow.map(function (b) { return { tx: Math.round(b.tx), ty: Math.round(b.ty), t: b.t, d: b.d }; }) : []; }
      };

      return {
        busy: function () { return state === 'run' || state === 'choose'; },   // a 'back' swipe during a run only pauses (see index.html)
        hold: openPause,
        pause: function () { openPause(); stopLoop(); draw(); },
        resume: function () { startLoop(); },
        destroy: function () {
          alive = false;
          stopLoop();
          if (R && (state === 'run' || state === 'pause' || state === 'choose' || state === 'down' || state === 'win' || state === 'stay')) commit(true);
          ro.disconnect();
          cv.removeEventListener('pointerdown', onDown);
          cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp);
          cv.removeEventListener('pointercancel', onUp);
          window.removeEventListener('keydown', onKey);
          window.removeEventListener('keyup', onKeyUp);
          window.removeEventListener('blur', onBlur);
          closeOverlay(); closePanel();
          cv.remove(); css.remove();
        }
      };
    }
  });
})();
