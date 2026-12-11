/* Pianinko: nutki spadają w kolorowych torach do klawiszy na dole. Stuknij klawisz, gdy nutka dotknie kreski,
 * a zagra prawdziwa nuta melodii. Pudło nie psuje piosenki: nuta, której nikt nie trafił, gra cicho sama.
 * 40 ★ za piosenkę, tempo Wolno / Normalnie / Szybko i 4 poziomy (LEVELS): Łatwo (4 klawisze), Średnio (5–6),
 * Trudno (każda nuta piosenki ma swój podpisany klawisz) i Dzwonki (16 sztabek G A H C D E F G A H C D E F G A
 * jak na dziecięcych dzwonkach, z dźwiękiem dzwonków). Nuty mają nazwy literowe: C D E F G A H, cis dis fis gis ais.
 * Przy wielu klawiszach (i w „Graj sam”) telefon trzymany pionowo pokazuje grę obróconą (ctx.landscape).
 * Wynik: celność %, 1–3 gwiazdki (osobno na każdym poziomie), najdłuższa seria. „Graj sam”: darmowa klawiatura do zabawy.
 * Piosenki: polskie i światowe melodie ludowe / z domeny publicznej, zapisane ręcznie (nazwa nuty + długość w ćwierćnutach).
 * Menu dzieli je na grupy: Piosenki, Kolędy i zima, Klasyka (pole grp w SONG_DEFS).
 */
(function () {
  'use strict';

  var FONT = '"Patrick Hand", "Comic Sans MS", cursive';
  var INK = '#1d2f6f', GOLD = '#e3a008', PURPLE = '#7a4fc4', MUTED = '#5a6690', GREEN = '#2a8a56';
  var PRICE = 40;
  var PALETTE = ['#ef6a5b', '#f39a3c', '#f2c230', '#5cbf6a', '#4f9be0', '#9a6ad8'];
  var LANE_COLORS = { 4: [0, 2, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  var LANE_KEYS = { 4: 'dfjk', 5: 'sdfjk', 6: 'sdfjkl' };
  // Polish letter names, as on the Dzwonki bars: H (not B), sharps cis dis fis gis ais
  var NAMES = ['C', 'cis', 'D', 'dis', 'E', 'F', 'fis', 'G', 'gis', 'A', 'ais', 'H'];
  var LETTER = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11, b: 11 };
  function isSharp(m) { var pc = m % 12; return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10; }
  // note colours like the bars of children's glockenspiels (C red … H pink); sharps are dark
  var WHITE_COL = { 0: '#ef6a5b', 2: '#f39a3c', 4: '#f2c230', 5: '#5cbf6a', 7: '#4f9be0', 9: '#7a6ad8', 11: '#d46ab8' };
  var SHARP_COL = '#3a4677';
  function noteCol(m) { return WHITE_COL[m % 12] || SHARP_COL; }
  // the Dzwonki: 16 bars G3 … A5 (every song fits in this range)
  var DZ_LO = 55, DZ_HI = 81;
  var LEVELS = [
    { id: 0, name: 'Łatwo', sub: '4 klawisze' },
    { id: 1, name: 'Średnio', sub: '5–6 klawiszy' },
    { id: 2, name: 'Trudno', sub: 'każda nuta' },
    { id: 3, name: 'Dzwonki', sub: '16 sztabek' }
  ];
  // more lanes than this and a phone held upright turns the game sideways
  var LAND_LANES = 7;
  var SPEEDS = [
    { id: 0, name: 'Wolno', tempo: 0.72, fall: 2.6 },
    { id: 1, name: 'Normalnie', tempo: 1, fall: 2.1 },
    { id: 2, name: 'Szybko', tempo: 1.25, fall: 1.7 }
  ];
  // hit windows in seconds
  var W_SUPER = 0.10, W_GOOD = 0.18, W_OK = 0.26;
  // long notes (HOLD_BEATS beats or more) are held: the tail is 3/4 of the note, so the same note can come again after it;
  // letting go up to HOLD_GRACE s before the tail's end still counts as held
  var HOLD_BEATS = 1.9, HOLD_PART = 0.75, HOLD_GRACE = 0.15;

  // 'G4 E4*2 r*1': note name + octave, optional *beats (default 1); r = rest
  function parse(str) {
    var out = [], beat = 0, BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    str.trim().split(/\s+/).forEach(function (tok) {
      var m = /^([A-Gr])(#|b)?(\d)?(?:\*([\d.]+))?$/.exec(tok);
      if (!m) throw new Error('pianinko: bad note ' + tok);
      var len = m[4] ? parseFloat(m[4]) : 1;
      if (m[1] !== 'r') {
        var midi = 12 * (parseInt(m[3], 10) + 1) + BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
        out.push({ midi: midi, beat: beat, len: len });
      }
      beat += len;
    });
    return { notes: out, beats: beat };
  }
  function rep(s, n) { var a = []; for (var i = 0; i < n; i++) a.push(s); return a.join(' '); }

  var KOTEK_A = 'G4 E4 E4*2 F4 D4 D4*2 C4 E4 G4*2';
  var KOTEK_B = 'G4 E4 E4*2 F4 D4 D4*2 C4 E4 C4*2';
  var OWCA = 'E4 D4 C4 D4 E4 E4 E4*2 D4 D4 D4*2 E4 G4 G4*2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4*4';
  var JANIE = 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4*2 E4 F4 G4*2 G4*.5 A4*.5 G4*.5 F4*.5 E4 C4 G4*.5 A4*.5 G4*.5 F4*.5 E4 C4 C4 G3 C4*2 C4 G3 C4*2';
  var DONALD = 'G4 G4 G4 D4 E4 E4 D4*2 B4 B4 A4 A4 G4*3 D4 G4 G4 G4 D4 E4 E4 D4*2 B4 B4 A4 A4 G4*4';
  var ODA_A = 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4*1.5 D4*.5 D4*2';
  var ODA_A2 = 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4*1.5 C4*.5 C4*2';
  var ODA_B = 'D4 D4 E4 C4 D4 E4*.5 F4*.5 E4 C4 D4 E4*.5 F4*.5 E4 D4 C4 D4 G3*2';
  var JINGLE_A = 'E4 E4 E4*2 E4 E4 E4*2 E4 G4 C4*1.5 D4*.5 E4*4 F4 F4 F4*1.5 F4*.5 F4 E4 E4 E4*.5 E4*.5';
  // more songs: melodies checked against the scores on pl.wikipedia / pl.wikibooks (Śpiewnik), transposed to C (or A minor)
  var WSROD_A = 'C4 D4*.5 B3*.5 C4 G3 E4*.5 E4*.5 F4*.5 D4*.5 E4 r';
  var WSROD_B = 'C4*.5 E4*.5 C4*.5 E4*.5 F4*.75 D4*.25 B3*.5 G3*.5 C4*.5 E4*.5 C4*.5 E4*.5 F4*.75 D4*.25 B3*.5 G3*.5 C4*.5 C4*.5 D4*.5 D4*.5 C4 r';
  var LULAJ_A = 'E4 E4 E4 F4 F4*1.5 E4*.5 D4 D4 D4 F4 E4 r C4 C4 C4 D4 D4*1.5 C4*.5 B3 A3 B3 D4 C4 r';
  var LULAJ_B = 'G4 G4 G4 A4 A4*1.5 G4*.5 F4 F4 A4 A4 G4 r E4 E4 E4 F4 F4*1.5 E4*.5 D4 G4*1.5 F4*.5 F4 E4 r';
  var BETLEJEM_A = 'C4 C4*.5 G3*.5 C4*.5 D4*.5 E4 E4*.5 D4*.5 E4*.5 F4*.5 G4*.5 A4*.5 G4 F4 E4 D4 r';
  var BETLEJEM_B = 'G4 G4*.5 F4*.5 E4*.5 D4*.5 C4 C4*.5 G3*.5 C4*.5 E4*.5 G4 G4*.5 F4*.5 E4*.5 D4*.5 C4 C4*.5 G3*.5 C4*.5 E4*.5 ' +
    'F4*.5 A4*.5 G4*.5 F4*.5 E4*.5 F4*.5 F4*.5 A4*.5 G4*.5 F4*.5 E4*.5 F4*.5 G4*.5 G4*.5 A4 G4 F4 E4 D4 C4*2 r';
  var PRZYB_A = 'C4*.5 B3*.5 C4*.5 D4*.5 E4*.5 D4*.5 E4*.5 F4*.5 G4 A4 G4*2';
  var PRZYB_B = 'C5 G4*.5 G4*.5 A4*.5 G4*.5 F4*.5 E4*.5 F4 F4*.5 F4*.5 G4*.5 F4*.5 E4*.5 D4*.5 E4 F4 G4*2 E4 D4 C4*2';
  var CHRYSTUS_A = 'G4 E4 C5*1.5 A4*.5 A4*2 G4 r E4 E4 F4*1.5 D4*.5 D4*2 C4 r';
  var CHRYSTUS_B = 'D4 D4 F4 D4 E4 E4 G4 E4 D4 D4 F4 D4 E4 E4 G4 E4 G4*1.5 G4*.5 G4*2 A4*1.5 A4*.5 A4*2 B4*1.5 B4*.5 B4*2 A4 G4 A4 F4 E4*2 D4*2 C4*3';
  var MALUSI_A = 'C5*.5 B4*.5 A4 G#4*.5 A4*.5 B4 E4*2';
  var MALUSI_B = 'D4*.5 E4*.5 F4 F4 E4*.5 F4*.5 G4 G4 A4*.5 G4*.5 F4 E4 D4 C4*2';
  var BOG_A = 'C4*.5 C5*.5 C5 B4*.5 A4*.5 A4*.5 A4*.5 A4 G4*.5 F4*.5 E4*.5 G4*.5 C5*.5 G4*.5 F4*.5 E4*.5 E4 D4 r';
  var BOG_B = 'F4*1.5 D4*.5 E4*.5 F4*.5 G4*.5 G4*.5 E4 G4';
  var ZLOB_A = 'G3*.5 G3*.5 C4*.5 D4*.5 E4 D4*.5 C4*.5 D4*.5 E4*.5 F4 E4*.5 F4*.5 G4 F4 E4*.5 D4*.5 C4*2';
  var ZLOB_B = 'G4*1.5 E4*.5 F4*.5 G4*.5 A4*.5 G4*.5 F4*.5 E4*.5 F4 F4*1.5 D4*.5 E4*.5 F4*.5 G4*.5 F4*.5 E4*.5 D4*.5 E4 E4*.5 F4*.5 G4 F4 E4*.5 D4*.5 C4*2';
  var CICHA = 'G4*.75 A4*.25 G4*.5 E4*1.5 G4*.75 A4*.25 G4*.5 E4*1.5 D5 D5*.5 B4*1.5 C5 C5*.5 G4*1.5 ' +
    'A4 A4*.5 C5*.75 B4*.25 A4*.5 G4*.75 A4*.25 G4*.5 E4*1.5 A4 A4*.5 C5*.75 B4*.25 A4*.5 G4*.75 A4*.25 G4*.5 E4*1.5 ' +
    'D5 D5*.5 F5*.75 D5*.25 B4*.5 C5*1.5 E5*1.5 C5*.75 G4*.25 E4*.5 G4*.75 F4*.25 D4*.5 C4*3';
  var CHOINKA_C = 'G3*.5 C4*.75 C4*.25 C4 D4 E4*.75 E4*.25 E4*1.5 E4*.5 D4*.5 E4*.5 F4 B3 D4 C4 r*.5';
  var CHOINKA_V = 'G4*.5 G4*.5 E4*.5 A4*1.5 G4*.5 G4*.5 F4*.5 F4*1.5 F4*.5 F4*.5 D4*.5 G4*1.5 F4*.5 F4*.5 E4*.5 E4 r*.5';
  var KOTKI = 'E4*.5 D4*.5 E4*.5 D4*.5 C4*.5 D4*.5 C4 B3*.5 C4*.5 D4*.5 E4*.5 D4*.5 D4*.5 C4 ' +
    'E4*.5 E4*.5 F4*.5 F4*.5 D4*.5 D4*.5 C4*.5 C4*.5 B3*.5 C4*.5 D4*.5 E4*.5 D4*.5 D4*.5 C4 r';
  var LOW_A = 'C4*.5 D4*.5 E4*.5 F4*.5 G4 E4*.5 r*.5 G4 E4*.5 r*.5 E4*.5 E4*.5 D4*.5 D4*.5 C4 r';
  var LOW_B = 'E4*.5 E4*.5 D4*.5 D4*.5 E4*.5 E4*.5 F4 E4*.5 E4*.5 D4*.5 D4*.5 E4*.5 E4*.5 F4 E4*.5 E4*.5 D4*.5 D4*.5 C4 r';
  var URODZINY = 'G3*.75 G3*.25 A3 G3 C4 B3*2 G3*.75 G3*.25 A3 G3 D4 C4*2 G3*.75 G3*.25 G4 E4 C4 B3 A3 F4*.75 F4*.25 E4 C4 D4 C4*2 r';
  var LONDYN = 'G4*.75 A4*.25 G4*.5 F4*.5 E4*.5 F4*.5 G4 D4*.5 E4*.5 F4 E4*.5 F4*.5 G4 ' +
    'G4*.75 A4*.25 G4*.5 F4*.5 E4*.5 F4*.5 G4 D4 G4 E4*.5 C4*1.5';
  var LODKA = 'C4*1.5 C4*1.5 C4 D4*.5 E4*1.5 E4 D4*.5 E4 F4*.5 G4*3 ' +
    'C5*.5 C5*.5 C5*.5 G4*.5 G4*.5 G4*.5 E4*.5 E4*.5 E4*.5 C4*.5 C4*.5 C4*.5 G4 F4*.5 E4 D4*.5 C4*3';
  var AUGUST_A = 'G4*1.5 A4*.5 G4*.5 F4*.5 E4 C4 C4 D4 G3 G3';
  var AUGUST_B = 'D4 G3 G3 E4 C4 C4 D4 G3 G3 E4 C4 C4';
  var ELIZA_A = 'E5*.5 D#5*.5 E5*.5 D#5*.5 E5*.5 B4*.5 D5*.5 C5*.5 A4 r*.5 C4*.5 E4*.5 A4*.5 B4 r*.5 E4*.5 G#4*.5 B4*.5 C5 r*.5 E4*.5 ' +
    'E5*.5 D#5*.5 E5*.5 D#5*.5 E5*.5 B4*.5 D5*.5 C5*.5 A4 r*.5 C4*.5 E4*.5 A4*.5 B4 r*.5 E4*.5 C5*.5 B4*.5 A4*2';
  var BRAHMS = 'E4*.5 E4*.5 G4*1.5 E4*.5 E4 G4 r E4*.5 G4*.5 C5 B4*1.5 A4*.5 A4 G4 D4*.5 E4*.5 F4 D4 D4*.5 E4*.5 F4 r D4*.5 F4*.5 ' +
    'B4*.5 A4*.5 G4 B4 C5 r C4*.5 C4*.5 C5*2 A4*.5 F4*.5 G4*2 E4*.5 C4*.5 F4 G4 A4 G4*2 C4*.5 C4*.5 ' +
    'C5*2 A4*.5 F4*.5 G4*2 E4*.5 C4*.5 F4 E4 D4 C4*2';
  var GAMA = 'C4 D4 E4 F4 G4 A4 B4 C5*2 C5 B4 A4 G4 F4 E4 D4 C4*2';
  // Schubert's "Die Forelle" (the tune a well-known washing machine plays), same notes as in the Dzwonki app
  var PSTRAG = 'G4*.5 C5*.5 C5*.5 E5*.5 E5*.5 C5 G4*.5 G4*.5 G4*.75 G4*.25 D5*.25 C5*.25 B4*.25 A4*.25 G4 G4*.5 C5*.5 C5*.5 E5*.5 E5*.5 C5 ' +
    'G4*.5 C5*.5 B4*.5 A4*.25 B4*.25 C5*.5 F#4*.5 G4 G4*.5 G4*.5 B4*.5 B4*.5 C5*.5 A4*.25 B4*.25 C5 G4*.5 C5*.5 B4*.5 B4*.5 B4*.25 F5*.25 D5*.25 B4*.25 ' +
    'C5*1.5 C5*.5 A4*.5 A4*.5 A4*.5 C5*.5 C5 G4*.5 G4*.5 G4*.75 G4*.25 D5*.5 B4*.5 C5*1.5 C5*.5 B4*.25 A4*.25 A4*.5 A4*.25 C5*.25 B4*.25 D5*.25 C5 ' +
    'G4*.5 G4*.5 G4*.75 G4*.25 D5*.5 B4*.5 C5*2';

  // grp: p = piosenki, k = kolędy i zima, c = klasyka
  var GROUPS = [{ id: 'p', name: 'Piosenki' }, { id: 'k', name: 'Kolędy i zima' }, { id: 'c', name: 'Klasyka' }];
  var SONG_DEFS = [
    { id: 'kotek', name: 'Wlazł kotek na płotek', grp: 'p', lvl: 1, bpm: 100, col: '#f39a3c',
      src: rep(KOTEK_A + ' ' + KOTEK_B, 3) },
    { id: 'owieczka', name: 'Mała owieczka', grp: 'p', lvl: 1, bpm: 104, col: '#5cbf6a', src: rep(OWCA, 3) },
    { id: 'gwiazdka', name: 'Błyszcz, gwiazdko', grp: 'p', lvl: 1, bpm: 96, col: '#4f9be0',
      src: rep('C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4 D4 C4*2 G4 G4 F4 F4 E4 E4 D4*2 G4 G4 F4 F4 E4 E4 D4*2 C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4 D4 C4*2', 2) },
    { id: 'kotki', name: 'Aaa, kotki dwa', grp: 'p', lvl: 1, bpm: 84, col: '#d46ab8', src: rep(KOTKI, 3) },
    { id: 'gama', name: 'Gama w górę i w dół', grp: 'p', lvl: 1, bpm: 100, col: '#7a6ad8', src: rep(GAMA + ' r', 3) },
    { id: 'janie', name: 'Panie Janie', grp: 'p', lvl: 2, bpm: 100, col: '#ef6a5b', src: rep(JANIE, 3) },
    { id: 'donald', name: 'Stary Donald farmę miał', grp: 'p', lvl: 2, bpm: 112, col: '#9a6ad8', src: rep(DONALD, 3) },
    { id: 'low', name: 'Pojedziemy na łów', grp: 'p', lvl: 2, bpm: 112, col: '#5cbf6a', src: rep(LOW_A + ' ' + LOW_B, 3) },
    { id: 'augustyn', name: 'Ach, mój drogi Augustynie', grp: 'p', lvl: 2, bpm: 132, col: '#f2c230',
      src: rep([AUGUST_A, 'E4 C4 C4', AUGUST_A, 'C4*3', AUGUST_B, AUGUST_A, 'C4*3 r'].join(' '), 2) },
    { id: 'urodziny', name: 'Happy Birthday', grp: 'p', lvl: 2, bpm: 96, col: '#ef6a5b', src: rep(URODZINY, 3) },
    { id: 'lodka', name: 'Płyń, łódeczko (Row Your Boat)', grp: 'p', lvl: 2, bpm: 104, col: '#2a9ab0', src: rep(LODKA, 3) },
    { id: 'londyn', name: 'Most w Londynie (London Bridge)', grp: 'p', lvl: 2, bpm: 100, col: '#f39a3c', src: rep(LONDYN, 4) },
    { id: 'dzwonki', name: 'Dzwoneczki (Jingle Bells)', grp: 'k', lvl: 3, bpm: 120, col: '#2a9ab0',
      src: rep(JINGLE_A + ' E4 D4 D4 E4 D4*2 G4*2 ' + JINGLE_A + ' G4 G4 F4 D4 C4*4', 2) },
    { id: 'lulajze', name: 'Lulajże, Jezuniu', grp: 'k', lvl: 1, bpm: 92, col: '#4f9be0', src: [LULAJ_A, LULAJ_B, LULAJ_B].join(' ') },
    { id: 'wsrod', name: 'Wśród nocnej ciszy', grp: 'k', lvl: 2, bpm: 92, col: '#9a6ad8', src: rep([WSROD_A, WSROD_A, WSROD_B, WSROD_B].join(' '), 2) },
    { id: 'przybiezeli', name: 'Przybieżeli do Betlejem', grp: 'k', lvl: 2, bpm: 104, col: '#f2c230',
      src: rep([PRZYB_A, PRZYB_A, PRZYB_B, PRZYB_B].join(' ') + ' r', 2) },
    { id: 'chrystus', name: 'Gdy się Chrystus rodzi', grp: 'k', lvl: 2, bpm: 104, col: '#ef6a5b', src: [CHRYSTUS_A, CHRYSTUS_A, CHRYSTUS_B].join(' ') },
    { id: 'zlob', name: 'W żłobie leży', grp: 'k', lvl: 2, bpm: 96, col: '#5cbf6a', src: [ZLOB_A, ZLOB_A, ZLOB_B, ZLOB_B].join(' ') },
    { id: 'choinka', name: 'O choinko', grp: 'k', lvl: 2, bpm: 96, col: '#2a8a56', src: rep([CHOINKA_C, CHOINKA_V, CHOINKA_C].join(' '), 2) },
    { id: 'cicha', name: 'Cicha noc', grp: 'k', lvl: 2, bpm: 80, col: '#7a6ad8', src: rep(CICHA + ' r', 2) },
    { id: 'malusienki', name: 'Jezus malusieńki', grp: 'k', lvl: 3, bpm: 88, col: '#d46ab8', src: rep([MALUSI_A, MALUSI_A, MALUSI_B, MALUSI_B].join(' '), 2) },
    { id: 'betlejem', name: 'Dzisiaj w Betlejem', grp: 'k', lvl: 3, bpm: 108, col: '#f39a3c', src: rep([BETLEJEM_A, BETLEJEM_A, BETLEJEM_B].join(' '), 2) },
    { id: 'bogsierodzi', name: 'Bóg się rodzi', grp: 'k', lvl: 3, bpm: 96, col: '#e3a008',
      src: rep([BOG_A, BOG_A, BOG_B, BOG_B, BOG_B, 'F4*1.5 D4*.5 E4*.5 F4*.5 G4*.5 B3*.5 D4 C4 r'].join(' '), 2) },
    { id: 'brahms', name: 'Kołysanka Brahmsa', grp: 'c', lvl: 2, bpm: 88, col: '#4f9be0', src: BRAHMS },
    { id: 'oda', name: 'Oda do radości', grp: 'c', lvl: 3, bpm: 108, col: '#f2c230',
      src: [ODA_A, ODA_A2, ODA_B, ODA_A2, ODA_B, ODA_A2].join(' ') },
    { id: 'eliza', name: 'Dla Elizy (Beethoven)', grp: 'c', lvl: 3, bpm: 108, col: '#9a6ad8', src: rep(ELIZA_A + ' r', 3) },
    { id: 'pstrag', name: 'Pstrąg (Schubert)', grp: 'c', lvl: 3, bpm: 76, col: '#2a9ab0', src: rep(PSTRAG + ' r', 2) }
  ];
  var SONGS = SONG_DEFS.map(function (d) {
    var p = parse(d.src), pitches = [];
    p.notes.forEach(function (n) { if (pitches.indexOf(n.midi) < 0) pitches.push(n.midi); });
    pitches.sort(function (a, b) { return a - b; });
    return { id: d.id, name: d.name, grp: d.grp, lvl: d.lvl, bpm: d.bpm, col: d.col, notes: p.notes, beats: p.beats, pitches: pitches };
  });

  // lanes: higher note -> same or further-right lane, so the melody's shape stays visible.
  // Levels 0–1 group the song's notes into 4 / 5–6 lanes; levels 2–3 give every note its own lane (laneKeys).
  function lvlOf(v) { return v === true ? 1 : v === false || v == null ? 0 : clamp(v | 0, 0, LEVELS.length - 1); }
  function laneKeys(song, lvl) {
    lvl = lvlOf(lvl);
    if (lvl < 2) return null;
    if (lvl === 2) return song.pitches.slice();
    var keys = [], m;
    for (m = DZ_LO; m <= DZ_HI; m++) if (!isSharp(m) || song.pitches.indexOf(m) >= 0) keys.push(m);
    song.pitches.forEach(function (p) { if (keys.indexOf(p) < 0) keys.push(p); });
    return keys.sort(function (a, b) { return a - b; });
  }
  function laneCount(song, lvl) {
    lvl = lvlOf(lvl);
    var ks = laneKeys(song, lvl);
    if (ks) return ks.length;
    var n = song.pitches.length;
    if (lvl === 0) return Math.min(4, n);
    return n < 5 ? n : Math.min(6, n);
  }
  function laneOf(song, midi, L, keys) {
    if (keys) return keys.indexOf(midi);
    var n = song.pitches.length, r = song.pitches.indexOf(midi);
    if (n <= L) return n === 1 ? 0 : Math.round(r * (L - 1) / (n - 1));
    return Math.floor(r * L / n);
  }
  function starsFor(acc) { return acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1; }
  function plural(n, one, few, many) {
    if (n === 1) return one;
    var d = n % 10, t = n % 100;
    return (d >= 2 && d <= 4 && (t < 12 || t > 14)) ? few : many;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function lighten(hex, t) {
    var v = parseInt(hex.slice(1), 16);
    var r = (v >> 16) & 255, gg = (v >> 8) & 255, b = v & 255;
    return 'rgb(' + Math.round(r + (255 - r) * t) + ',' + Math.round(gg + (255 - gg) * t) + ',' + Math.round(b + (255 - b) * t) + ')';
  }
  function darken(hex, t) {
    var v = parseInt(hex.slice(1), 16);
    return 'rgb(' + Math.round(((v >> 16) & 255) * (1 - t)) + ',' + Math.round(((v >> 8) & 255) * (1 - t)) + ',' + Math.round((v & 255) * (1 - t)) + ')';
  }
  function starsText(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }

  var PIC = (function () {
    var s = '';
    // falling lanes
    var cols = ['#ef6a5b', '#f39a3c', '#f2c230', '#5cbf6a', '#4f9be0', '#9a6ad8'];
    for (var i = 0; i < 6; i++) s += '<rect x="' + (6 + i * 18) + '" y="0" width="18" height="50" fill="' + cols[i] + '" opacity=".13"/>';
    s += '<path d="M4 44 H116" stroke="#1d2f6f" stroke-width="2" stroke-dasharray="4 3"/>';
    // keys
    for (i = 0; i < 6; i++) s += '<rect x="' + (7.5 + i * 18) + '" y="50" width="15" height="19" rx="4" fill="' + cols[i] + '" stroke="#1d2f6f" stroke-width="2"/>';
    // notes
    [[0, 36], [2, 22], [3, 8], [5, 28]].forEach(function (p) {
      var x = 15 + p[0] * 18;
      s += '<circle cx="' + x + '" cy="' + p[1] + '" r="6.5" fill="' + cols[p[0]] + '" stroke="#1d2f6f" stroke-width="2"/>';
    });
    s += '<path d="M84 18 v-12 l9 -3 v12" fill="none" stroke="#1d2f6f" stroke-width="2"/><ellipse cx="81.5" cy="18" rx="3.2" ry="2.4" fill="#1d2f6f"/><ellipse cx="90.5" cy="15" rx="3.2" ry="2.4" fill="#1d2f6f"/>';
    return s;
  })();

  var CSS = [
    '.pk-menu{overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;background:linear-gradient(#fde7f1,#eef3ff 60%);z-index:2}',
    '.pk-in{max-width:620px;margin:0 auto;padding:14px 14px 30px;display:flex;flex-direction:column;gap:12px}',
    '.pk-card{background:#fff;border:3px solid #1d2f6f;border-radius:20px;padding:12px 14px;box-shadow:0 4px 0 rgba(29,47,111,.18)}',
    '.pk-head{text-align:center;display:flex;flex-direction:column;gap:6px}',
    '.pk-head h2{margin:0;font-weight:400;font-size:2.2rem;line-height:1}',
    '.pk-head p{margin:0;font-size:1.15rem}',
    '.pk-md{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}',
    '.pk-md span{font-size:.95rem;border:2px solid #d4def0;border-radius:999px;padding:1px 9px;color:#5a6690;opacity:.75}',
    '.pk-md span.got{border-color:#1d2f6f;color:#1d2f6f;opacity:1;background:#fff8e1}',
    '.pk-opt{display:flex;flex-direction:column;gap:8px}',
    '.pk-lbl{font-size:1.05rem;color:#5a6690;margin-bottom:-4px}',
    '.pk-seg{display:flex;gap:6px}',
    '.pk-seg button{flex:1;min-height:46px;border:3px solid #1d2f6f;border-radius:14px;background:#fff;font-size:1.15rem;padding:4px 6px;line-height:1.05}',
    '.pk-seg button.on{background:#7a4fc4;color:#fff}',
    '.pk-seg button small{display:block;font-size:.85rem;opacity:.85}',
    '.pk-seg.lv button{padding:4px 2px}',
    '.pk-tip{margin:0;font-size:.98rem;color:#5a6690;text-align:center}',
    '.pk-grp{margin:6px 4px -4px;font-weight:400;font-size:1.6rem;line-height:1;color:#1d2f6f}',
    '.pk-grp small{font-size:1.1rem;color:#5a6690}',
    '.pk-songs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
    '.pk-song{position:relative;text-align:left;background:#fff;border:3px solid #1d2f6f;border-radius:18px;padding:10px 12px 10px 20px;min-height:84px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;box-shadow:0 4px 0 rgba(29,47,111,.18);overflow:hidden}',
    '.pk-song:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(29,47,111,.18)}',
    '.pk-song i{position:absolute;left:0;top:0;bottom:0;width:10px;border-right:2px solid #1d2f6f}',
    '.pk-song b{font-weight:400;font-size:1.2rem;line-height:1.05}',
    '.pk-song span{display:flex;justify-content:space-between;align-items:baseline;font-size:1rem;color:#5a6690}',
    '.pk-song em{font-style:normal;color:#e3a008;font-size:1.25rem;letter-spacing:1px}',
    '.pk-btns{display:flex;flex-direction:column;gap:10px;align-items:stretch}',
    '.pk-free{background:#fff;font-size:1.4rem}',
    '.pk-bar{position:absolute;left:0;right:0;top:0;bottom:auto !important;height:56px;display:flex;align-items:center;gap:8px;padding:8px 10px;z-index:3;pointer-events:none}',
    '.pk-bar button{pointer-events:auto;min-height:44px;min-width:44px;border:3px solid #1d2f6f;border-radius:14px;background:#fff;font-size:1.15rem;padding:2px 12px;box-shadow:0 3px 0 rgba(29,47,111,.25)}',
    '.pk-bar .sp{flex:1;text-align:center;font-size:1.3rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ng-panel .ng-btn{white-space:nowrap}',
    '@media (max-width:400px){.ng-panel .ng-btn:not(.sec){font-size:1.32rem;padding-left:12px;padding-right:12px}}'
  ].join('\n');

  var impl = {
    ownMusic: true,
    meta: { name: 'Pianinko', price: PRICE + ' ★ za piosenkę', bg: '#fde7f1', pic: PIC },
    medals: [
      { id: 'b', stat: 'songs', at: 3, tier: 1, text: '3 zagrane piosenki' },
      { id: 's', stat: 'stars3', at: 3, tier: 2, text: '3 piosenki na ★★★' },
      { id: 'g', stat: 'stars3', at: SONGS.length, tier: 3, text: 'Wszystkie piosenki na ★★★' }
    ],
    quests: [
      { id: 'songs', stat: 'songs', n: [1, 2], text: 'Zagraj {n} {p} na Pianinku', forms: ['piosenkę', 'piosenki', 'piosenek'] },
      { id: 'combo', stat: 'combo', mode: 'max', n: [10, 15], text: 'Zrób serię {n} nutek na Pianinku' }
    ],
    stickers: [
      { id: 'first-song', emoji: '🎹', name: 'Pierwsza piosenka' },
      { id: 'first-3star', emoji: '🌟', name: 'Pierwsze ★★★' },
      { id: 'no-miss', emoji: '🎯', name: 'Bez pudła' },
      { id: 'all-songs', emoji: '🎼', name: 'Każda piosenka zagrana' },
      { id: 'every-note', emoji: '🎵', name: '★★★ na poziomie Trudno' },
      { id: 'dzwonki', emoji: '🔔', name: '★★★ na Dzwonkach' }
    ],
    _test: { songs: SONGS, parse: parse, laneOf: laneOf, laneCount: laneCount, laneKeys: laneKeys, levels: LEVELS, names: NAMES, live: null },
    mount: mount
  };
  NG.register('pianinko', impl);

  function mount(el, ctx) {
    // best: the best result of each song on any level (medals); lv: { song: { level: { s, a } } } (cards, per level)
    var save = ctx.load({ best: {}, played: {}, hard: false, speed: 1, plays: 0 });
    if (!save.best || typeof save.best !== 'object') save.best = {};
    if (!save.played || typeof save.played !== 'object') save.played = {};
    if (!save.lv || typeof save.lv !== 'object') {
      // results from before 2.67 were played with 4 or 5–6 keys: they count for Łatwo and Średnio (lv[id].old)
      save.lv = {};
      Object.keys(save.best).forEach(function (id) { if (save.best[id]) save.lv[id] = { old: save.best[id] }; });
    }
    if (save.lvl == null) save.lvl = save.hard ? 1 : 0;   // before 2.67: hard = 5–6 keys
    save.lvl = lvlOf(save.lvl);
    function bestOn(id, lvl) {
      var o = save.lv[id];
      return (o && (o[lvl] || (lvl < 2 && o.old))) || null;
    }
    function persist() { ctx.save(save); }
    ctx.music(null);

    var reduced = false;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

    var css = document.createElement('style');
    css.textContent = CSS;
    el.appendChild(css);
    var canvas = document.createElement('canvas');
    el.appendChild(canvas);
    var g = canvas.getContext('2d');
    var menu = document.createElement('div');
    menu.className = 'pk-menu';
    el.appendChild(menu);
    var bar = null;

    var W = 1, H = 1, dpr = 1;
    var mode = 'menu';            // menu | play | result | free
    var alive = true, paused = false, raf = 0, panel = null, endTimer = 0;
    var tNow = 0, lastTs = 0;     // animation clock (seconds)
    var fx = [], parts = [];

    // ---------- song state ----------
    var S = null;  // { song, L, colors, speed, spb, fall, lead, notes, startPerf, endT, combo, maxCombo, score, strays, hits, misses, count, hold }
    var pressed = [];

    function songTime(now) { return (now - S.startPerf) / 1000 - S.lead; }

    // ---------- landscape ----------
    // many keys need a wide screen: on a phone held upright the hub turns the whole game view (ctx.landscape)
    var turned = false;
    function needsTurn(L) { return L > LAND_LANES; }
    function turn(on) {
      if (!ctx.landscape || turned === !!on) return;
      turned = !!on;
      ctx.landscape(turned);
      resize();
    }

    // ---------- layout ----------
    var Lp = null;
    function layoutPlay() {
      if (!S) return;
      var short = H < 460;
      var pad = 6, hud = short ? 42 : 52;
      var laneW = (W - 2 * pad) / S.L;
      var keyH = clamp(Math.round(H * 0.17), short ? 58 : 74, 140);
      var r = clamp(Math.round(laneW * 0.36), 16, 32);
      var keyTop = H - keyH - 8;
      var lineY = keyTop - r - 10;
      Lp = { pad: pad, hud: hud, laneW: laneW, keyH: keyH, keyTop: keyTop, lineY: lineY, r: r, top: hud + 6 };
    }
    var Lf = null;
    function layoutFree() {
      var nWhite = W >= 640 ? 16 : 8;
      var pad = 8, kw = (W - 2 * pad) / nWhite;
      var top = Math.max(150, Math.round(H * 0.4));
      Lf = { nWhite: nWhite, pad: pad, kw: kw, top: top, bottom: H - 10, bw: kw * 0.62, bh: (H - 10 - top) * 0.6 };
    }
    function resize() {
      // layout size, not getBoundingClientRect: in the turned view the bounding box is the rotated one
      W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight);
      dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      layoutPlay(); layoutFree();
      draw();
    }
    var ro = new ResizeObserver(resize);
    ro.observe(el);

    // ---------- menu ----------
    function closePanel() { if (panel) { try { panel.close(); } catch (e) {} panel = null; } }
    function showMenu() {
      closePanel();
      clearTimeout(endTimer);
      removeBar();
      mode = 'menu'; S = null; impl._test.live = null;
      turn(false);
      menu.hidden = false;
      menu.innerHTML = '';
      var inn = document.createElement('div'); inn.className = 'pk-in';
      menu.appendChild(inn);

      var head = document.createElement('div'); head.className = 'pk-card pk-head';
      head.innerHTML = '<h2>Pianinko</h2><p>Stuknij klawisz, kiedy nutka dotknie kreski.</p><p class="pk-tip">Nuty nazywają się jak na dzwonkach: C D E F G A H.</p>';
      var md = document.createElement('div'); md.className = 'pk-md';
      ctx.medals().forEach(function (m) {
        var sp = document.createElement('span'); if (m.got) sp.className = 'got';
        sp.textContent = NG.meta.TIER[m.tier].e + ' ' + m.text;
        md.appendChild(sp);
      });
      head.appendChild(md);
      inn.appendChild(head);

      var opt = document.createElement('div'); opt.className = 'pk-card pk-opt';
      opt.appendChild(label('Poziom'));
      var lvSeg = seg(LEVELS.map(function (lv) {
        return { html: lv.name + '<small>' + lv.sub + '</small>', on: save.lvl === lv.id,
          pick: function () { save.lvl = lv.id; save.hard = lv.id > 0; refreshCards(); } };
      }));
      lvSeg.className += ' lv';
      opt.appendChild(lvSeg);
      opt.appendChild(label('Tempo'));
      opt.appendChild(seg(SPEEDS.map(function (sp) {
        return { html: sp.name, on: save.speed === sp.id, pick: function () { save.speed = sp.id; } };
      })));
      inn.appendChild(opt);

      GROUPS.forEach(function (gr) {
        var songs = SONGS.filter(function (x) { return x.grp === gr.id; });
        if (!songs.length) return;
        var h = document.createElement('h3'); h.className = 'pk-grp';
        h.textContent = gr.name;
        var cnt = document.createElement('small'); cnt.textContent = ' · ' + songs.length;
        h.appendChild(cnt);
        inn.appendChild(h);
        inn.appendChild(songList(songs));
      });

      var btns = document.createElement('div'); btns.className = 'pk-btns';
      var fb = document.createElement('button'); fb.type = 'button'; fb.className = 'ng-btn pk-free'; fb.textContent = '🎹 Graj sam · za darmo';
      fb.onclick = function () { ctx.sfx('open'); startFree(); };
      var back = document.createElement('button'); back.type = 'button'; back.className = 'ng-btn sec'; back.textContent = 'Wróć do gier';
      back.onclick = function () { ctx.exit(); };
      btns.appendChild(fb); btns.appendChild(back);
      inn.appendChild(btns);
      draw();
    }
    function songList(songs) {
      var list = document.createElement('div'); list.className = 'pk-songs';
      songs.forEach(function (song) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'pk-song';
        b.dataset.song = song.id;
        var best = bestOn(song.id, save.lvl);
        b.innerHTML = '<i></i><b></b><span><em></em><small></small></span>';
        b.querySelector('i').style.background = song.col;
        b.querySelector('b').textContent = song.name;
        b.querySelector('em').textContent = starsText(best ? best.s : 0);
        b.querySelector('small').textContent = '♪♪♪'.slice(0, song.lvl);
        b.onclick = function () { ctx.sfx('tap'); askSong(song); };
        list.appendChild(b);
      });
      return list;
    }
    // the stars on the song cards are the ones won on the chosen level
    function refreshCards() {
      [].forEach.call(menu.querySelectorAll('.pk-song'), function (b) {
        var best = bestOn(b.dataset.song, save.lvl);
        b.querySelector('em').textContent = starsText(best ? best.s : 0);
      });
    }
    function label(t) { var d = document.createElement('div'); d.className = 'pk-lbl'; d.textContent = t; return d; }
    function seg(items) {
      var box = document.createElement('div'); box.className = 'pk-seg';
      items.forEach(function (it) {
        var b = document.createElement('button'); b.type = 'button'; b.innerHTML = it.html;
        if (it.on) b.className = 'on';
        b.setAttribute('aria-pressed', it.on ? 'true' : 'false');
        b.onclick = function () {
          it.pick(); persist(); ctx.sfx('click');
          [].forEach.call(box.children, function (c) { c.className = ''; c.setAttribute('aria-pressed', 'false'); });
          b.className = 'on'; b.setAttribute('aria-pressed', 'true');
        };
        box.appendChild(b);
      });
      return box;
    }
    function askSong(song) {
      closePanel();
      var lv = LEVELS[save.lvl], L = laneCount(song, save.lvl), sp = SPEEDS[save.speed] || SPEEDS[1];
      var best = bestOn(song.id, save.lvl);
      var lines = [
        lv.name + ' · ' + L + ' ' + plural(L, 'klawisz', 'klawisze', 'klawiszy') + ' · ' + sp.name,
        { text: best ? 'Najlepiej: ' + starsText(best.s) + ' · ' + Math.round(best.a * 100) + '%' : 'Jeszcze nie grana na tym poziomie', muted: true }
      ];
      if (needsTurn(L) && ctx.portrait && ctx.portrait()) lines.push({ text: 'Gra obróci się bokiem: obróć telefon 🔄', muted: true });
      panel = ctx.panel({
        title: song.name,
        lines: lines,
        price: PRICE, note: song.name,
        button: 'Graj',
        onPlay: function () { panel = null; startSong(song); },
        secondary: [{ label: 'Inna piosenka', onClick: function () { panel = null; } }]
      });
    }

    // ---------- song ----------
    function startSong(song) {
      closePanel();
      menu.hidden = true;
      var sp = SPEEDS[save.speed] || SPEEDS[1];
      var lvl = save.lvl, keys = laneKeys(song, lvl);
      var L = laneCount(song, lvl);
      var spb = 60 / (song.bpm * sp.tempo);
      // hd: how long a long note is held (0 = a plain tap); hs: 0 not yet, 1 holding, 2 held to the end, 3 let go too early
      var notes = song.notes.map(function (n) {
        return { midi: n.midi, t: n.beat * spb, dur: clamp(n.len * spb * 0.95, 0.25, 1.4), len: n.len * spb, lane: laneOf(song, n.midi, L, keys),
          hd: n.len >= HOLD_BEATS ? n.len * spb * HOLD_PART : 0, hs: 0, hEnd: 0, relT: 0, snd: null,
          judged: false, hit: 0, hitAt: 0, played: false, missAt: 0 };
      });
      var holdN = notes.filter(function (n) { return n.hd > 0; }).length;
      var last = notes[notes.length - 1];
      var colors = keys ? keys.map(noteCol) : (LANE_COLORS[L] || LANE_COLORS[6]).slice(0, L).map(function (i) { return PALETTE[i]; });
      turn(needsTurn(L));
      S = { song: song, L: L, lvl: lvl, keys: keys, bell: lvl === 3, colors: colors, speed: sp, spb: spb, fall: sp.fall,
        lead: Math.max(sp.fall, 3 * spb) + 0.5, notes: notes, startPerf: performance.now(), endT: last.t + last.len + 1.0,
        combo: 0, maxCombo: 0, score: 0, strays: 0, hits: 0, misses: 0, count: 4, hold: 0, holdT: 0, ended: false,
        holdN: holdN, holding: [], holdOk: 0, holdBroken: 0 };
      pressed = []; for (var i = 0; i < L; i++) pressed.push(-9);
      downs = {};
      fx = []; parts = [];
      mode = 'play';
      layoutPlay();
      impl._test.live = { song: song.id, L: L, lvl: lvl, keys: keys, turned: turned, notes: notes, time: function () { return S ? songTime(performance.now()) : null; }, tap: tapLane, state: function () { return S; },
        layout: function () { return Lp; } };
    }

    function judge(note, err) {
      var a = Math.abs(err), pts, txt, col;
      if (a <= W_SUPER) { pts = 1; txt = 'Super!'; col = GOLD; }
      else if (a <= W_GOOD) { pts = 0.8; txt = 'Dobrze!'; col = GREEN; }
      else { pts = 0.55; txt = err < 0 ? 'Za szybko' : 'Za późno'; col = PURPLE; }
      note.judged = true; note.hit = pts; note.hitAt = tNow;
      S.score += pts; S.hits++;
      S.combo++; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      if (note.hd) {
        // a long note rings while it is held (and is cut short if let go)
        note.hs = 1; S.holding.push(note);
        note.snd = playNote(note.midi, note.hd + 0.35, 0.45);
      } else playNote(note.midi, note.dur, 0.45);
      note.played = true;
      fx.push({ lane: note.lane, text: txt, col: col, t0: tNow });
      if (pts === 1 && !reduced && Lp) burst(laneX(note.lane), Lp.lineY, S.colors[note.lane]);
      if (S.combo > 0 && S.combo % 25 === 0) { fx.push({ lane: -1, text: 'Seria ' + S.combo + '!', col: GOLD, t0: tNow }); }
    }
    // on the Dzwonki level the notes ring like glockenspiel bars, which sound two octaves above the written note
    function playNote(midi, dur, vol) {
      if (S && S.bell) return ctx.note(midi + 24, dur, vol * 0.8, 'bell');
      return ctx.note(midi, dur, vol);
    }
    // ---------- holding long notes ----------
    // downs: what is pressed now, 'p<pointerId>' or 'k<key>' -> lane
    var downs = {};
    function laneDown(lane) { for (var k in downs) if (downs[k] === lane) return true; return false; }
    function endHold(n, ok, t) {
      n.hs = ok ? 2 : 3; n.hEnd = tNow; n.relT = t;
      S.holding.splice(S.holding.indexOf(n), 1);
      if (ok) {
        S.score += 1; S.holdOk++;
        S.combo++; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
        fx.push({ lane: n.lane, text: 'Brawo!', col: GOLD, t0: tNow });
        if (!reduced && Lp) burst(laneX(n.lane), Lp.lineY, S.colors[n.lane]);
      } else {
        // part of the point for the part that was held
        S.score += 0.8 * clamp((t - n.t) / n.hd, 0, 1); S.holdBroken++;
        S.combo = 0;
        if (n.snd) n.snd.stop(0.12);
        fx.push({ lane: n.lane, text: 'Trzymaj dłużej!', col: MUTED, t0: tNow });
      }
    }
    function stepHolds(t) {
      for (var i = S.holding.length - 1; i >= 0; i--) {
        var n = S.holding[i], end = n.t + n.hd;
        if (t >= end) endHold(n, true, t);
        else if (!laneDown(n.lane)) endHold(n, end - t <= HOLD_GRACE, t);
      }
    }
    // a typed note letter (c d e f g a h, b = h): the lane of that note whose next note is closest to the line
    function laneForLetter(pc) {
      var t = songTime(performance.now()), best = -1, bestD = Infinity, first = -1;
      for (var i = 0; i < S.L; i++) {
        if (S.keys[i] % 12 !== pc) continue;
        if (first < 0) first = i;
        for (var j = 0; j < S.notes.length; j++) {
          var n = S.notes[j];
          if (n.judged || n.lane !== i) continue;
          var d = Math.abs(n.t - t);
          if (d < bestD) { bestD = d; best = i; }
          break;
        }
      }
      return best >= 0 && bestD <= W_OK ? best : first;
    }
    function tapLane(lane) {
      if (mode !== 'play' || !S || lane < 0 || lane >= S.L) return;
      pressed[lane] = tNow;
      if (S.hold) return;
      var t = songTime(performance.now());
      var best = null;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.t - t > W_OK) break;
        if (n.judged || n.lane !== lane) continue;
        if (Math.abs(n.t - t) <= W_OK) { best = n; break; }
      }
      if (best) judge(best, t - best.t);
      else {
        S.strays++;
        S.combo = 0;
        ctx.sfx('tap');
      }
    }
    function stepSong() {
      var now = performance.now();
      if (S.hold) {
        // after a pause: keep the clock frozen for a moment with a 3-2-1 countdown
        S.startPerf = now - (S.holdT + S.lead) * 1000;
        if (now >= S.hold) S.hold = 0;
        return;
      }
      var t = songTime(now);
      // count-in ticks: 3, 2, 1 beats before the first note
      var c = Math.ceil(-t / S.spb);
      if (t < 0 && c <= 3 && c < S.count) { S.count = c; ctx.sfx('tick'); }
      if (t >= 0 && S.count > 0) S.count = 0;
      for (var i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        if (n.t > t) break;
        // the melody keeps going: a note nobody tapped (yet) plays softly by itself
        if (!n.played) { n.played = true; if (!n.judged) playNote(n.midi, n.dur, 0.14); }
        if (!n.judged && t - n.t > W_OK) {
          n.judged = true; n.missAt = tNow; S.misses++; S.combo = 0;
          fx.push({ lane: n.lane, text: 'Ups', col: MUTED, t0: tNow });
        }
      }
      stepHolds(t);
      if (!S.ended && t >= S.endT) { S.ended = true; finish(); }
    }
    function finish() {
      // a long note counts twice: hitting it and holding it to the end
      var s = S, N = s.notes.length + s.holdN;
      var acc = clamp((s.score - 0.25 * s.strays) / N, 0, 1);
      var stars = starsFor(acc);
      var res = { s: stars, a: Math.round(acc * 1000) / 1000 };
      function better(p) { return !p || stars > p.s || (stars === p.s && acc > p.a + 0.0001); }
      var prev = bestOn(s.song.id, s.lvl);
      var record = better(prev);
      var lv = save.lv[s.song.id] = save.lv[s.song.id] || {};
      if (record) lv[s.lvl] = res;
      if (better(save.best[s.song.id])) save.best[s.song.id] = res;
      save.played[s.song.id] = (save.played[s.song.id] || 0) + 1;
      save.plays = (save.plays || 0) + 1;
      persist();
      var n3 = SONGS.filter(function (x) { return save.best[x.id] && save.best[x.id].s === 3; }).length;
      ctx.stat('songs', 1);
      ctx.stat('notes', s.hits);
      ctx.stat('combo', s.maxCombo, 'max');
      ctx.stat('stars3', n3, 'max');
      ctx.sticker('first-song');
      if (stars === 3) ctx.sticker('first-3star');
      if (s.misses === 0) ctx.sticker('no-miss');
      if (stars === 3 && s.lvl === 2) ctx.sticker('every-note');
      if (stars === 3 && s.lvl === 3) ctx.sticker('dzwonki');
      if (SONGS.every(function (x) { return save.played[x.id]; })) ctx.sticker('all-songs');
      ctx.sfx(stars === 3 ? 'win' : 'star');
      mode = 'result';
      impl._test.live = { song: s.song.id, lvl: s.lvl, turned: turned, result: { acc: acc, stars: stars, combo: s.maxCombo, hits: s.hits, misses: s.misses, strays: s.strays,
        holdN: s.holdN, holdOk: s.holdOk, holdBroken: s.holdBroken } };
      endTimer = setTimeout(function () {
        endTimer = 0;
        if (!alive) return;
        panel = ctx.panel({
          title: stars === 3 ? 'Wspaniale!' : stars === 2 ? 'Brawo!' : 'Dobrze!',
          big: starsText(stars),
          lines: [
            s.song.name + ' · ' + LEVELS[s.lvl].name,
            'Celność: ' + Math.round(acc * 100) + '%',
            'Najdłuższa seria: ' + s.maxCombo + ' ' + plural(s.maxCombo, 'nutka', 'nutki', 'nutek'),
            { text: record && prev ? 'Nowy rekord!' : stars < 3 ? 'Na ★★★ trzeba 90%. Spróbuj wolniej!' : 'Pięknie zagrane!', muted: true }
          ],
          price: PRICE, note: s.song.name,
          button: 'Jeszcze raz',
          onPlay: function () { panel = null; startSong(s.song); },
          secondary: [
            { label: 'Inna piosenka', onClick: function () { panel = null; showMenu(); } },
            { label: 'Wróć do gier', onClick: function () { ctx.exit(); } }
          ]
        });
      }, 500);
    }
    function burst(x, y, col) {
      for (var i = 0; i < 7; i++) {
        var a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 90;
        parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t0: tNow, col: Math.random() < 0.5 ? GOLD : col });
      }
      if (parts.length > 120) parts.splice(0, parts.length - 120);
    }
    function laneX(i) { return Lp.pad + Lp.laneW * (i + 0.5); }

    // ---------- free play ----------
    // a wide screen shows the 16 Dzwonki bars G3 … A5 (as white keys, sharps between them), a narrow one C4 … C5;
    // ▲▼ move it an octave (freeOct -1 … 1). 🔔 switches the sound between piano and glockenspiel (save.bell).
    var freeOct = 0, voices = {}, bubbles = [], freeDown = {};
    function removeBar() { if (bar) { bar.remove(); bar = null; } }
    function startFree() {
      closePanel();
      menu.hidden = true;
      mode = 'free'; S = null; impl._test.live = { free: true, turned: false };
      turn(true);
      impl._test.live.turned = turned;
      layoutFree();
      bar = document.createElement('div'); bar.className = 'pk-bar';
      bar.innerHTML = '<button type="button" data-a="back">← Piosenki</button><span class="sp">Graj sam</span>' +
        '<button type="button" data-a="bell"></button><button type="button" data-a="down" aria-label="Niżej">▼</button><button type="button" data-a="up" aria-label="Wyżej">▲</button>';
      bar.addEventListener('click', onBar);
      el.appendChild(bar);
      bellBtn();
      bubbles = []; freeDown = {}; fx = [];
    }
    function bellBtn() {
      var b = bar && bar.querySelector('[data-a="bell"]'); if (!b) return;
      b.textContent = save.bell ? '🔔' : '🎹';
      b.setAttribute('aria-label', save.bell ? 'Dźwięk: dzwonki' : 'Dźwięk: pianinko');
    }
    function onBar(e) {
      var b = e.target.closest('button'); if (!b) return;
      var a = b.dataset.a;
      if (a === 'back') { ctx.sfx('close'); showMenu(); return; }
      if (a === 'bell') {
        save.bell = !save.bell; persist(); bellBtn(); ctx.sfx('click');
        fx.push({ lane: -2, text: save.bell ? 'Dzwonki' : 'Pianinko', col: PURPLE, t0: tNow });
        return;
      }
      var no = clamp(freeOct + (a === 'up' ? 1 : -1), -1, 1);
      if (no === freeOct) { ctx.sfx('error'); return; }
      freeOct = no; ctx.sfx('click');
      fx.push({ lane: -2, text: no > 0 ? 'Wyżej' : no < 0 ? 'Niżej' : 'Środek', col: PURPLE, t0: tNow });
    }
    function freeStart() { return (Lf.nWhite >= 16 ? DZ_LO : 60) + 12 * freeOct; }
    function whiteList() {
      var out = [], m = freeStart();
      while (out.length < Lf.nWhite) { if (!isSharp(m)) out.push(m); m++; }
      return out;
    }
    function freeKeys() {
      // list of { midi, x, y, w, h, black }
      var keys = [], whites = whiteList(), i;
      for (i = 0; i < whites.length; i++) keys.push({ midi: whites[i], x: Lf.pad + i * Lf.kw, y: Lf.top, w: Lf.kw, h: Lf.bottom - Lf.top, black: false });
      for (i = 0; i < whites.length - 1; i++) {
        if (!isSharp(whites[i] + 1)) continue;
        keys.push({ midi: whites[i] + 1, x: Lf.pad + (i + 1) * Lf.kw - Lf.bw / 2, y: Lf.top, w: Lf.bw, h: Lf.bh, black: true });
      }
      return keys;
    }
    function freeKeyAt(x, y) {
      if (!Lf || y < Lf.top) return null;
      var keys = freeKeys(), i;
      for (i = keys.length - 1; i >= 0; i--) { var k = keys[i]; if (k.black && x >= k.x && x <= k.x + k.w && y <= k.y + k.h) return k; }
      for (i = 0; i < keys.length; i++) { k = keys[i]; if (!k.black && x >= k.x && x < k.x + k.w) return k; }
      return null;
    }
    function playFree(k) {
      if (save.bell) ctx.note(k.midi + 24, 0.9, 0.34, 'bell');
      else ctx.note(k.midi, 0.9, 0.42);
      voices[k.midi] = tNow;
      if (bubbles.length > 40) bubbles.shift();
      var pc = k.midi % 12;
      bubbles.push({ x: k.x + k.w / 2, y: Lf.top - 10, t0: tNow, midi: k.midi, col: WHITE_COL[pc] || SHARP_COL, drift: (Math.random() - 0.5) * 30 });
    }

    // ---------- input ----------
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      // the turned view is rotated 90° clockwise: screen down is the canvas's x, screen left its y
      if (ctx.rotated && ctx.rotated()) return { x: e.clientY - r.top, y: r.right - e.clientX };
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function onDown(e) {
      var p = pos(e);
      if (mode === 'play' && S && Lp) {
        if (p.y < Lp.top) return;
        e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
        var lane = clamp(Math.floor((p.x - Lp.pad) / Lp.laneW), 0, S.L - 1);
        downs['p' + e.pointerId] = lane;
        tapLane(lane);
      } else if (mode === 'free') {
        var k = freeKeyAt(p.x, p.y);
        if (!k) return;
        e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
        freeDown[e.pointerId] = k.midi;
        playFree(k);
      }
    }
    function onMove(e) {
      if (mode !== 'free' || !(e.pointerId in freeDown)) return;
      var p = pos(e), k = freeKeyAt(p.x, p.y);
      if (k && k.midi !== freeDown[e.pointerId]) { freeDown[e.pointerId] = k.midi; playFree(k); }
    }
    function onUp(e) { delete freeDown[e.pointerId]; delete downs['p' + e.pointerId]; }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    // keyboard: grouped levels use the home row (dfjk …), levels with a key per note take the note's letter
    // (c d e f g a h, b = h); digits 1 … 0 are the first ten lanes / white keys
    var DIGITS = '1234567890';
    function onKey(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      var k = (e.key || '').toLowerCase(), idx = -1;
      if (mode === 'play' && S) {
        if (S.keys && k in LETTER) idx = laneForLetter(LETTER[k]);
        else if (!S.keys && LANE_KEYS[S.L]) idx = LANE_KEYS[S.L].indexOf(k);
        if (idx < 0 && DIGITS.indexOf(k) >= 0 && k !== '') idx = DIGITS.indexOf(k);
        if (idx >= 0 && idx < S.L) { e.preventDefault(); downs['k' + k] = idx; tapLane(idx); }
      } else if (mode === 'free' && Lf) {
        var keys = freeKeys(), key = null;
        if (k in LETTER) {
          // the note in the middle octave (C4 … H4, moved by ▲▼), or the nearest one on the keyboard
          var want = 60 + 12 * freeOct + LETTER[k];
          keys.forEach(function (q) { if (!q.black && q.midi % 12 === want % 12 && (!key || Math.abs(q.midi - want) < Math.abs(key.midi - want))) key = q; });
        } else if (DIGITS.indexOf(k) >= 0 && k !== '') key = keys.filter(function (q) { return !q.black; })[DIGITS.indexOf(k)] || null;
        if (key) { e.preventDefault(); playFree(key); }
      }
    }
    function onKeyUp(e) { delete downs['k' + (e.key || '').toLowerCase()]; }
    function onBlur() { downs = {}; }
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // ---------- drawing ----------
    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if ((mode === 'play' || mode === 'result') && S && Lp) drawPlay();
      else if (mode === 'free' && Lf) drawFree();
      else { g.fillStyle = '#fde7f1'; g.fillRect(0, 0, W, H); }
    }
    function drawPlay() {
      var now = performance.now();
      var t = mode === 'play' ? songTime(now) : S.endT;
      var bgr = g.createLinearGradient(0, 0, 0, H);
      bgr.addColorStop(0, '#fdf1f7'); bgr.addColorStop(1, '#eef3ff');
      g.fillStyle = bgr; g.fillRect(0, 0, W, H);
      var L = S.L, lw = Lp.laneW, i, x;
      // lanes
      for (i = 0; i < L; i++) {
        x = Lp.pad + i * lw;
        var glow = clamp(1 - (tNow - pressed[i]) / 0.25, 0, 1);
        g.globalAlpha = 0.13 + glow * 0.22;
        g.fillStyle = S.colors[i];
        g.fillRect(x + 2, Lp.top, lw - 4, Lp.keyTop - Lp.top);
        g.globalAlpha = 1;
      }
      // hit line + target rings
      g.strokeStyle = INK; g.lineWidth = 3; g.setLineDash([10, 7]);
      g.beginPath(); g.moveTo(4, Lp.lineY); g.lineTo(W - 4, Lp.lineY); g.stroke();
      g.setLineDash([]);
      for (i = 0; i < L; i++) {
        g.beginPath(); g.arc(laneX(i), Lp.lineY, Lp.r + 3, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
        g.lineWidth = 3; g.strokeStyle = S.colors[i]; g.stroke();
      }
      // notes
      var span = Lp.lineY - Lp.top, r = Lp.r;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (i = 0; i < S.notes.length; i++) {
        var n = S.notes[i];
        var y = Lp.lineY - (n.t - t) / S.fall * span;
        if (y < Lp.top - r - 200) break;
        x = laneX(n.lane);
        if (n.hit) {
          if (n.hs === 1) {
            // held: the head waits on the line and the tail slides into it
            var rem = Math.max(0, (n.t + n.hd - t) / S.fall * span);
            g.beginPath(); g.arc(x, Lp.lineY, r + 7 + Math.sin(tNow * 12) * 2, 0, Math.PI * 2);
            g.fillStyle = 'rgba(227,160,8,.35)'; g.fill();
            drawNote(x, Lp.lineY, r, S.colors[n.lane], n.midi, rem);
            if (tNow - n.hitAt < 0.35) continue;   // the "Super!" word goes first
            g.font = clamp(Math.round(lw * 0.24), 15, 22) + 'px ' + FONT;
            g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText('Trzymaj!', x, Lp.lineY - r - 16);
            g.fillStyle = INK; g.fillText('Trzymaj!', x, Lp.lineY - r - 16);
            continue;
          }
          if (n.hs === 3) {
            // let go too early: the rest of the tail falls on, grey
            var yTop = Lp.lineY - (n.t + n.hd - t) / S.fall * span, hh = (n.t + n.hd - n.relT) / S.fall * span;
            if (yTop < H) {
              g.globalAlpha = 0.45;
              rr(g, x - r * 0.32, yTop, r * 0.64, hh, r * 0.32);
              g.fillStyle = '#d5dbe8'; g.fill(); g.lineWidth = 2; g.strokeStyle = MUTED; g.stroke();
              g.globalAlpha = 1;
            }
          }
          var k = (tNow - (n.hs >= 2 ? n.hEnd : n.hitAt)) / 0.25;
          if (k >= 1) continue;
          g.globalAlpha = 1 - k;
          drawNote(x, Lp.lineY, r * (1 + k * 0.6), S.colors[n.lane], n.midi, 0);
          g.globalAlpha = 1;
          continue;
        }
        if (y > H + r) continue;
        var tail = n.hd / S.fall * span;
        if (n.judged) { g.globalAlpha = 0.3; drawNote(x, y, r * 0.85, '#b9c2d8', n.midi, tail); g.globalAlpha = 1; }
        else if (y > Lp.top - r - tail) drawNote(x, y, r, S.colors[n.lane], n.midi, tail);
      }
      // keys
      for (i = 0; i < L; i++) {
        x = Lp.pad + i * lw;
        var down = tNow - pressed[i] < 0.12 || laneDown(i), off = down ? 3 : 0;
        rr(g, x + 4, Lp.keyTop + 4, lw - 8, Lp.keyH - 4, 16);
        g.fillStyle = 'rgba(29,47,111,.25)'; g.fill();
        rr(g, x + 4, Lp.keyTop + off, lw - 8, Lp.keyH - 4, 16);
        g.fillStyle = down ? darken(S.colors[i], 0.12) : S.colors[i]; g.fill();
        g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
        if (S.keys) {
          // a key per note: its name on the key, and two rivets like a glockenspiel bar on the Dzwonki level
          var km = S.keys[i], dark = isSharp(km), cx = x + lw / 2;
          if (S.bell) {
            g.fillStyle = dark ? 'rgba(255,255,255,.4)' : 'rgba(29,47,111,.35)';
            [Lp.keyTop + off + 9, Lp.keyTop + Lp.keyH - 13 + off].forEach(function (ry) { g.beginPath(); g.arc(cx, ry, clamp(lw * 0.06, 2, 4), 0, Math.PI * 2); g.fill(); });
          }
          g.font = Math.round(clamp(lw * (dark ? 0.3 : 0.42), 13, 30)) + 'px ' + FONT;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = dark ? '#fff' : INK;
          g.fillText(NAMES[km % 12], cx, Lp.keyTop + off + Lp.keyH / 2);
        } else {
          rr(g, x + 12, Lp.keyTop + off + 8, lw - 24, Math.min(16, Lp.keyH * 0.18), 8);
          g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
        }
      }
      // particles
      for (i = parts.length - 1; i >= 0; i--) {
        var p = parts[i], a = tNow - p.t0;
        if (a > 0.6) { parts.splice(i, 1); continue; }
        g.globalAlpha = 1 - a / 0.6;
        g.fillStyle = p.col;
        star(p.x + p.vx * a, p.y + p.vy * a + 160 * a * a, 5);
        g.globalAlpha = 1;
      }
      // feedback words
      for (i = fx.length - 1; i >= 0; i--) {
        var f = fx[i], age = tNow - f.t0, life = f.lane === -1 ? 1.2 : 0.6;
        if (age > life) { fx.splice(i, 1); continue; }
        g.globalAlpha = 1 - age / life;
        var fxX = f.lane >= 0 ? laneX(f.lane) : W / 2, fxY = f.lane >= 0 ? Lp.lineY - r - 18 - age * 40 : H * 0.36 - age * 30;
        g.font = (f.lane === -1 ? 40 : clamp(Math.round(lw * 0.26), 16, 24)) + 'px ' + FONT;
        g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(f.text, fxX, fxY);
        g.fillStyle = f.col; g.fillText(f.text, fxX, fxY);
        g.globalAlpha = 1;
      }
      // HUD
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, Lp.hud);
      g.fillStyle = INK; g.fillRect(0, Lp.hud - 3, W, 3);
      var prog = clamp(t / (S.endT - 1), 0, 1);
      g.fillStyle = 'rgba(122,79,196,.18)'; g.fillRect(0, Lp.hud - 9, W, 6);
      g.fillStyle = PURPLE; g.fillRect(0, Lp.hud - 9, W * prog, 6);
      g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = '21px ' + FONT; g.fillStyle = INK;
      var comboTxt = 'Seria: ' + S.combo;
      g.font = '22px ' + FONT;
      var cw = g.measureText(comboTxt).width;
      g.font = '21px ' + FONT;
      var nm = S.song.name, maxW = W - cw - 36;
      while (nm.length > 4 && g.measureText(nm).width > maxW) nm = nm.slice(0, -2) + '…';
      g.fillText(nm, 12, (Lp.hud - 8) / 2 + 1);
      g.textAlign = 'right'; g.font = '22px ' + FONT;
      g.fillStyle = S.combo >= 10 ? GOLD : INK;
      g.fillText(comboTxt, W - 12, (Lp.hud - 8) / 2 + 1);
      // countdown
      var cd = 0;
      if (S.hold) cd = Math.ceil((S.hold - now) / 500);
      else if (mode === 'play' && t < 0 && S.count > 0 && S.count <= 3) cd = S.count;
      if (cd > 0) {
        var cy = (Lp.top + Lp.lineY) / 2 - 20;
        g.beginPath(); g.arc(W / 2, cy, 46, 0, Math.PI * 2);
        g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
        g.textAlign = 'center'; g.fillStyle = PURPLE; g.font = '58px ' + FONT;
        g.fillText(String(cd), W / 2, cy + 3);
      } else if (mode === 'play' && t < 0) {
        g.textAlign = 'center'; g.font = '26px ' + FONT;
        g.lineWidth = 5; g.strokeStyle = '#fff'; g.strokeText('Patrz na kreskę!', W / 2, Lp.top + 50);
        g.fillStyle = INK; g.fillText('Patrz na kreskę!', W / 2, Lp.top + 50);
        if (S.holdN) {
          g.font = '21px ' + FONT;
          g.strokeText('Długą nutkę trzymaj palcem!', W / 2, Lp.top + 82);
          g.fillStyle = PURPLE; g.fillText('Długą nutkę trzymaj palcem!', W / 2, Lp.top + 82);
        }
      }
    }
    function drawNote(x, y, r, col, midi, tail) {
      if (tail > 0) {
        rr(g, x - r * 0.32, y - tail, r * 0.64, tail, r * 0.32);
        g.fillStyle = lighten(col.charAt(0) === '#' ? col : '#b9c2d8', 0.45); g.fill();
        g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      }
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = col; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(x - r * 0.35, y - r * 0.38, r * 0.22, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
      var nm = NAMES[midi % 12];
      g.font = Math.round(r * (nm.length > 1 ? 0.78 : 1.05)) + 'px ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = col === SHARP_COL ? '#fff' : INK;
      g.fillText(nm, x, y + 1);
    }
    function star(x, y, r) {
      g.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
        g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      }
      g.closePath(); g.fill();
    }
    function drawFree() {
      var bgr = g.createLinearGradient(0, 0, 0, H);
      bgr.addColorStop(0, '#fde7f1'); bgr.addColorStop(1, '#eef3ff');
      g.fillStyle = bgr; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (!bubbles.length) {
        g.font = '24px ' + FONT; g.fillStyle = MUTED;
        g.fillText('Zagraj, co chcesz!', W / 2, (56 + Lf.top) / 2);
      }
      // rising note bubbles
      for (var i = bubbles.length - 1; i >= 0; i--) {
        var b = bubbles[i], a = tNow - b.t0, life = 1.8;
        if (a > life) { bubbles.splice(i, 1); continue; }
        var y = b.y - (reduced ? 20 * a : a * (Lf.top - 70) / life);
        var x = b.x + (reduced ? 0 : Math.sin(a * 4) * 8 + b.drift * a);
        g.globalAlpha = 1 - a / life;
        drawNote(x, y, 20, b.col, b.midi, 0);
        g.globalAlpha = 1;
      }
      // keyboard
      var keys = freeKeys();
      g.fillStyle = INK;
      rr(g, Lf.pad - 4, Lf.top - 8, W - 2 * Lf.pad + 8, Lf.bottom - Lf.top + 14, 14); g.fill();
      keys.forEach(function (k) {
        if (k.black) return;
        var down = tNow - (voices[k.midi] || -9) < 0.15;
        var col = WHITE_COL[k.midi % 12];
        rr(g, k.x + 2, k.y, k.w - 4, k.h - (down ? 0 : 4), 10);
        g.fillStyle = down ? lighten(col, 0.55) : '#fff'; g.fill();
        // colour band + name
        var bandH = Math.min(46, k.h * 0.22);
        rr(g, k.x + 6, k.y + k.h - bandH - 10, k.w - 12, bandH, 9);
        g.fillStyle = col; g.fill();
        g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.fillStyle = INK; g.font = Math.round(clamp(k.w * 0.45, 15, 28)) + 'px ' + FONT;
        g.fillText(NAMES[k.midi % 12], k.x + k.w / 2, k.y + k.h - bandH / 2 - 9);
      });
      keys.forEach(function (k) {
        if (!k.black) return;
        var down = tNow - (voices[k.midi] || -9) < 0.15;
        rr(g, k.x, k.y - 2, k.w, k.h, 8);
        g.fillStyle = down ? '#4a5aa0' : INK; g.fill();
        rr(g, k.x + k.w * 0.2, k.y + 4, k.w * 0.6, k.h * 0.25, 5);
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fill();
        if (k.w >= 22) {
          g.fillStyle = 'rgba(255,255,255,.85)'; g.font = Math.round(clamp(k.w * 0.36, 11, 18)) + 'px ' + FONT;
          g.fillText(NAMES[k.midi % 12], k.x + k.w / 2, k.y + k.h - 14);
        }
      });
      // octave hint
      for (i = fx.length - 1; i >= 0; i--) {
        var f = fx[i], age = tNow - f.t0;
        if (age > 0.9) { fx.splice(i, 1); continue; }
        g.globalAlpha = 1 - age / 0.9;
        g.font = '34px ' + FONT; g.lineWidth = 5; g.strokeStyle = '#fff';
        g.strokeText(f.text, W / 2, Lf.top - 40); g.fillStyle = f.col; g.fillText(f.text, W / 2, Lf.top - 40);
        g.globalAlpha = 1;
      }
    }

    // ---------- loop ----------
    function loop(ts) {
      if (!alive || paused) return;
      raf = requestAnimationFrame(loop);
      var t = ts / 1000;
      var dt = lastTs ? Math.min(0.05, t - lastTs) : 0;
      lastTs = t;
      tNow += dt;
      if (mode === 'play' && S) stepSong();
      if (mode !== 'menu') draw();
    }

    resize();
    showMenu();
    raf = requestAnimationFrame(loop);

    return {
      destroy: function () {
        alive = false;
        cancelAnimationFrame(raf);
        clearTimeout(endTimer);
        ro.disconnect();
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
        closePanel();
        removeBar();
        canvas.remove(); menu.remove(); css.remove();
        impl._test.live = null;
        S = null;
      },
      pause: function () {
        if (paused) return;
        paused = true;
        cancelAnimationFrame(raf); raf = 0;
        if (mode === 'play' && S && !S.ended) {
          var now = performance.now();
          // a long note being held when the game goes to the background counts as held
          S.holding.slice().forEach(function (n) { endHold(n, true, songTime(now)); });
          downs = {};
          S.holdT = S.hold ? S.holdT : songTime(now);
          S.hold = Infinity;
        }
      },
      resume: function () {
        if (!alive || !paused) return;
        paused = false; lastTs = 0;
        if (mode === 'play' && S && S.hold) S.hold = performance.now() + 1500;
        raf = requestAnimationFrame(loop);
      }
    };
  }
})();
