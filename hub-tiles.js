/*
 * Tile pictures for the hub (index.html), all drawn in ONE style so the games read as one family.
 *
 * Style rules (keep them when adding a game):
 *  - viewBox 0 0 120 72; the page gives the tile the section's pastel background (SECTIONS[].bg).
 *  - Every picture sits on the same ground band: y 60..72 in the section's ground colour (art() adds it).
 *  - ONE hero subject, centred (x about 60), big: it stands on y 60 and reaches up to y 6..12 (about 70% of the height).
 *    At most one small prop (heart, apple, cloud, note...) in a free corner, never a whole scene.
 *  - Outline: ink #1d2f6f, 2.5 for shapes (O), 1.5 for inner details (D), round joins and caps. No outline-less shapes
 *    except highlights, shadows and tiny inner details.
 *  - Flat fills from the app palette: red #e2533f, yellow #f2b51d, blue #3f86d8, green #3fae5f, purple #8a5cd0,
 *    orange #f08a24, pink #f7a8c8, light blue #bfe1f7, cream #fff8ea; animals use the Zwierzątko colours
 *    (fox #ea7a32, fennec #f2d29b, hedgehog spines #8a5a33 with face #f3d2a2).
 *    One white highlight is fine; no gradients.
 *  - Animals in side view facing right (like the pets in Zwierzątko); objects straight-on. Eyes: ink dot r 2.2.
 *  - A soft shadow (sh()) under whatever stands on the ground.
 */
(function () {
  'use strict';
  var INK = '#1d2f6f';
  var O = ' stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
  var D = ' stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"';
  var R = '#e2533f', Y = '#f2b51d', B = '#3f86d8', G = '#3fae5f', P = '#8a5cd0', OR = '#f08a24', PK = '#f7a8c8', LB = '#bfe1f7', W = '#fff';

  function sh(cx, rx) { return '<ellipse cx="' + cx + '" cy="60.5" rx="' + rx + '" ry="3" fill="' + INK + '" opacity=".14"/>'; }
  function eye(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="2.2" fill="' + INK + '"/><circle cx="' + (x + 0.7) + '" cy="' + (y - 0.8) + '" r=".7" fill="#fff"/>'; }
  function heart(x, y, s, c) {
    return '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M0 4 C-7 -1 -6 -7 -2.5 -7 C-1 -7 0 -6 0 -5 C0 -6 1 -7 2.5 -7 C6 -7 7 -1 0 4 Z" fill="' + c + '"' + D + '/>';
  }
  function star(x, y, r, c) {
    var s = '';
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; s += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); }
    return '<path d="' + s + 'Z" fill="' + c + '"' + D + '/>';
  }
  function block(x, y, s, c) {
    return '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" rx="2.5" fill="' + c + '"' + O + '/>' +
      '<rect x="' + (x + 2.5) + '" y="' + (y + 2.5) + '" width="' + (s * 0.32) + '" height="' + (s * 0.22) + '" rx="1" fill="#fff" opacity=".55"/>';
  }
  function bubble(x, y, r, c) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"' + O + '/>' +
      '<path d="M' + (x - r * 0.55) + ' ' + (y - r * 0.1) + ' A' + (r * 0.6) + ' ' + (r * 0.6) + ' 0 0 1 ' + (x - r * 0.05) + ' ' + (y - r * 0.6) + '" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>';
  }
  function cloud(x, y) {
    return '<path d="M' + (x - 11) + ' ' + (y + 4) + ' a5 5 0 0 1 2 -9 a7 7 0 0 1 13 -2 a5 5 0 0 1 7 6 a4 4 0 0 1 -1 5 z" fill="#fff"' + D + '/>';
  }
  function note(x, y, c) {
    return '<path d="M' + x + ' ' + y + ' v-14 l9 -3 v13" fill="none"' + D + '/><ellipse cx="' + (x - 2.5) + '" cy="' + y + '" rx="3.5" ry="2.6" fill="' + c + '"' + D + '/>' +
      '<ellipse cx="' + (x + 6.5) + '" cy="' + (y - 3) + '" rx="3.5" ry="2.6" fill="' + c + '"' + D + '/>';
  }

  // ---------- Moje zwierzątka ----------
  var zwierzak = sh(56, 30) +
    // fox (Zwierzątko colours), side view facing right; tail with a white tip
    '<path d="M40 44 C28 52 10 48 8 32 C16 38 28 36 40 36 Z" fill="#ea7a32"' + O + '/>' +
    '<path d="M8 32 C9 38 12 42 16 44 C17 40 15 36 13 34 Z" fill="#fff7ec"' + D + '/>' +
    '<path d="M44 50 v9 h6 v-8 M62 50 v9 h6 v-9" fill="#ea7a32"' + O + '/>' +
    '<path d="M44 55 v4 h6 v-4 z M62 55 v4 h6 v-4 z" fill="#33263f"' + D + '/>' +
    '<ellipse cx="56" cy="44" rx="20" ry="10.5" fill="#ea7a32"' + O + '/>' +
    '<path d="M72 26 L72 9 L81 21 Z M83 21 L90 8 L91 25 Z" fill="#ea7a32"' + O + '/>' +
    '<path d="M72 9 L73.5 15 L76 13 Z M90 8 L88 14 L90.7 15 Z" fill="#33263f"/>' +
    '<path d="M66 36 Q66 20 81 20 Q91 20 93 29 L104 34 Q102 39 94 40 Q86 46 74 44 Q67 42 66 36 Z" fill="#ea7a32"' + O + '/>' +
    '<path d="M80 40 Q90 42 103 36 Q101 40 94 41 Q86 46 79 44 Z" fill="#fff7ec"/>' +
    '<path d="M70 42 Q74 52 70 54 Q64 52 66 44 Z" fill="#fff7ec"' + D + '/>' +
    eye(86, 28) + '<circle cx="103.5" cy="34.5" r="2.4" fill="' + INK + '"/>' +
    heart(28, 16, 1.3, PK);

  var restauracje = sh(56, 26) +
    // pizza slice, point down; chef hat as the prop
    '<path d="M57 61 L33 20 Q57 8 81 20 Z" fill="' + Y + '"' + O + '/>' +
    '<path d="M33 20 Q57 8 81 20 L78 26 Q57 15 36 26 Z" fill="#d9954a"' + O + '/>' +
    '<circle cx="50" cy="33" r="5" fill="' + R + '"' + D + '/><circle cx="64" cy="32" r="4.5" fill="' + R + '"' + D + '/><circle cx="57" cy="46" r="4.5" fill="' + R + '"' + D + '/>' +
    '<path d="M44 40 q2 2 4 0 M66 41 q2 2 4 0" fill="none" stroke="' + G + '" stroke-width="2.5" stroke-linecap="round"/>' +
    '<path d="M98 26 L104 42 L110 26 Z" fill="#e0a55a"' + D + '/><path d="M100 30 l8 0 M101.5 34 l5 0" stroke="#b07a35" stroke-width="1"/>' +
    '<circle cx="104" cy="20" r="7" fill="' + PK + '"' + D + '/><circle cx="104" cy="12" r="2.2" fill="' + R + '"' + D + '/>';

  // Farma: a russet hen like the game's (NG.farma.kury.drawHen: one thick ink silhouette, tail fan, comb, wattle,
  // the pets' eye and blush), side view facing right, in the hen's own units (feet at 0,0); a fresh egg as the prop
  var HEN_BODY = 'M6 -41 C16 -41 23 -35 22 -26 C21 -14 11 -9 0 -9 C-13 -9 -22 -14 -24 -23 C-26 -32 -24 -39 -18 -41 C-10 -43.5 -2 -41.5 6 -41 Z';
  var HEN_NECK = 'M-4 -41.6 C2 -42 4.4 -45.8 7.4 -49.8 L20.6 -40.2 Q15.7 -35.4 20 -29 L4 -30 Z';
  var HEN_LEGS = 'M-8 -13 Q-8.8 -6 -8 -1 M-8 -1 l4.6 -2 M-8 -1 l6 .1 M-8 -1 l4.5 2.2 M1 -13 Q.2 -6 1 -1 M1 -1 l4.6 -2 M1 -1 l6 .1 M1 -1 l4.5 2.2';
  function henFeather(a, l, c) {
    return '<path transform="translate(-18 -34) rotate(' + a + ')" d="M-5 3 C-9.5 ' + (-l * 0.45) + ' -5.5 ' + (-l) + ' 0 ' + (-l) + ' C5.5 ' + (-l) + ' 9.5 ' + (-l * 0.45) + ' 5 3 Z" fill="' + c + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>';
  }
  var ogrodek = sh(56, 26) + sh(101, 8) +
    '<g transform="translate(56 60) scale(.86)" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="' + HEN_LEGS + '" fill="none" stroke="' + INK + '" stroke-width="5.6"/><path d="' + HEN_LEGS + '" fill="none" stroke="#f2a01d" stroke-width="2.6"/>' +
    henFeather(-7, 21, '#a8572a') + henFeather(-35.5, 21, '#c06a2c') + henFeather(-64, 18, '#e08a45') +
    '<g transform="translate(14 -45)" fill="' + R + '" stroke="' + INK + '" stroke-width="2"><circle cx="-5.5" cy="-8.5" r="4"/><circle cx="0" cy="-12" r="4.8"/><circle cx="5.6" cy="-9.5" r="4"/></g>' +
    '<g fill="none" stroke="' + INK + '" stroke-width="4.2"><path d="' + HEN_BODY + '"/><path d="' + HEN_NECK + '"/><circle cx="14" cy="-45" r="10.5"/></g>' +
    '<g fill="#e08a45"><path d="' + HEN_BODY + '"/><path d="' + HEN_NECK + '"/><circle cx="14" cy="-45" r="10.5"/></g>' +
    '<path d="M9 -31 C3 -36.5 -12 -35.5 -18 -28 Q-20 -21.5 -15 -21 Q-12.5 -17 -8 -18 Q-4.5 -15 -.5 -17 Q5 -17.5 8.5 -21.5 C12 -25 12 -29 9 -31 Z" fill="#c06a2c" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<path d="M-12 -24.5 Q-4 -23 4 -25 M-7 -30 Q0 -29.5 6 -29" fill="none" stroke="' + INK + '" stroke-width="1.4" opacity=".4"/>' +
    '<g transform="translate(14 -45)">' +
    '<path d="M7.6 3.2 C6.2 8 8 11 10 10.6 C12 10.2 12 6.2 11 3.2 Z" fill="' + R + '" stroke="' + INK + '" stroke-width="1.8"/>' +
    '<path d="M9 -3.6 Q13.5 -3.6 17 .4 Q13.5 3.4 9.3 3.4 Q10.6 0 9 -3.6 Z" fill="#f5b335" stroke="' + INK + '" stroke-width="1.8"/>' +
    '<circle cx="1.5" cy="4" r="2.6" fill="#ff788c" opacity=".45"/>' +
    '<circle cx="3.4" cy="-2.4" r="3" fill="' + INK + '"/><circle cx="4.3" cy="-3.45" r="1.1" fill="#fff"/><circle cx="2.4" cy="-1.35" r=".45" fill="#fff"/>' +
    '</g></g>' +
    '<ellipse cx="101" cy="52" rx="6" ry="8" fill="#fff8ea"' + O + '/>' +
    '<path d="M98 48 Q99 45.5 101 45" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>';

  var akwarium = sh(60, 28) +
    // round fish bowl with a fish and a water plant
    '<path d="M47 15 Q31 24 32 41 Q33 60 60 60 Q87 60 88 41 Q89 24 73 15 Z" fill="#e9f6ff"/>' +
    '<path d="M35 27 H85 Q89 34 88 41 Q87 60 60 60 Q33 60 32 41 Q31 34 35 27 Z" fill="#8cc8f0"/>' +
    '<path d="M40 59 q-3 -10 2 -18 M46 59 q3 -8 -1 -14" fill="none" stroke="' + G + '" stroke-width="2.5" stroke-linecap="round"/>' +
    '<path d="M54 42 Q63 32 74 41 Q63 50 54 42 Z M55 42 L46 36 L47 48 Z" fill="' + OR + '"' + D + '/>' + eye(69, 40) +
    '<circle cx="78" cy="30" r="2.2" fill="#fff"' + D + '/><circle cx="74" cy="22" r="1.6" fill="#fff"' + D + '/>' +
    '<path d="M47 15 Q31 24 32 41 Q33 60 60 60 Q87 60 88 41 Q89 24 73 15" fill="none"' + O + '/>' +
    '<ellipse cx="60" cy="15" rx="14" ry="3.5" fill="#e9f6ff"' + O + '/>' +
    '<path d="M38 34 Q37 42 41 49" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>';

  // ---------- Szybkie gry ----------
  var obroncy = sh(46, 24) +
    // the fennec hero (free from the start) throws a carrot at a bug
    '<path d="M32 46 C22 53 6 49 5 36 C12 41 22 40 32 40 Z" fill="#f2d29b"' + O + '/>' +
    '<path d="M5 36 C6 41 8 44 12 46 C13 42 11 38 8.5 36.8 Z" fill="#4a3020"' + D + '/>' +
    '<path d="M36 51 v8 h5 v-8 M51 51 v8 h5 v-8" fill="#dcb274"' + O + '/>' +
    '<ellipse cx="46" cy="46" rx="17" ry="9.5" fill="#f2d29b"' + O + '/>' +
    '<path d="M58 30 L48 6 L66 26 Z M66 27 L74 4 L76 29 Z" fill="#f2d29b"' + O + '/>' +
    '<path d="M57 26 L51.5 12 L62 25 Z M68 25 L73 11 L73.5 26 Z" fill="#ffc4b0"/>' +
    '<path d="M55 38 Q55 25 66 25 Q75 25 77 32 L86 36 Q84 40 77 41 Q69 46 61 43 Q55 41 55 38 Z" fill="#f2d29b"' + O + '/>' +
    '<path d="M64 41 Q74 43 85 37.5 Q83 40 77 41 Q69 46 63 43.5 Z" fill="#fff8ea"/>' +
    '<ellipse cx="48" cy="51" rx="9" ry="3.5" fill="#fff8ea"/>' +
    eye(71, 32) + '<circle cx="85.5" cy="35.8" r="2.2" fill="' + INK + '"/>' +
    '<path d="M90 44 L106 38.5 L104.5 45.5 Z" fill="' + OR + '"' + D + '/><path d="M90 44 l-5 -4 M90 44 l-6 0 M90 44 l-5 4" stroke="' + G + '" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M98 40.5 l1 3 M101.5 39.5 l1 3" stroke="' + INK + '" stroke-width="1" opacity=".5"/>' +
    '<path d="M104 18 l-3 -6 M112 18 l3 -6" fill="none"' + D + '/><circle cx="108" cy="24" r="7" fill="' + P + '"' + O + '/>' +
    '<path d="M108 17 v14" stroke="' + INK + '" stroke-width="1.5"/><circle cx="105" cy="25" r="1.4" fill="#fff"/><circle cx="111" cy="27" r="1.4" fill="#fff"/>';

  var sciezki =
    // three lanes going into the distance, the fennec runner seen from behind (as in the game)
    '<path d="M50 60 H70 L96 72 H24 Z" fill="#e2c08a"' + D + '/><path d="M57 60 L50 72 M63 60 L70 72" stroke="#fff8ea" stroke-width="2" stroke-dasharray="3 3"/>' +
    '<g transform="translate(60 61) scale(.72)">' +
      '<ellipse cx="-9" cy="-3" rx="6.5" ry="4.5" fill="#e3c58a"' + D + '/><ellipse cx="9" cy="-3" rx="6.5" ry="4.5" fill="#e3c58a"' + D + '/>' +
      '<path d="M-12 -42 L-21 -74 L-1 -50 Z M12 -42 L21 -74 L1 -50 Z" fill="#f2d29b"' + O + '/>' +
      '<path d="M-11 -48 L-18 -66 L-5 -52 Z M11 -48 L18 -66 L5 -52 Z" fill="#f4b6a2"/>' +
      '<circle cx="0" cy="-39" r="12.5" fill="#f2d29b"' + O + '/>' +
      '<ellipse cx="0" cy="-18" rx="16.5" ry="16" fill="#f2d29b"' + O + '/>' +
      '<path d="M0 -6 C-13 -12 -12 -32 0 -39 C12 -32 13 -12 0 -6 Z" fill="#f0d5a0"' + O + '/>' +
      '<path d="M0 -39 C-7 -35 -6 -30 0 -28 C6 -30 7 -35 0 -39 Z" fill="#4a3020"' + D + '/>' +
    '</g>' +
    '<circle cx="98" cy="20" r="7" fill="' + Y + '"' + O + '/><path d="M98 16 v8" stroke="#c98a00" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M18 30 l-6 5 l6 5 M102 40 l6 5 l-6 5" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>';

  var jezyk = sh(56, 26) +
    // hedgehog running right with an apple ahead; speed lines behind
    '<path d="M8 36 h10 M4 44 h12 M8 52 h8" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round" opacity=".35"/>' +
    '<ellipse cx="44" cy="58" rx="6" ry="3" fill="#d9a877"' + D + '/><ellipse cx="66" cy="58" rx="6" ry="3" fill="#d9a877"' + D + '/>' +
    '<path d="M30 56 L22 52 L28 47 L20 41 L29 38 L24 30 L33 30 L31 21 L40 25 L42 15 L49 22 L54 12 L58 21 L65 15 L66 24 L73 21 L72 30 L64 40 L70 56 Z" fill="#8a5a33"' + O + '/>' +
    '<path d="M64 56 Q60 42 70 36 Q80 31 86 38 L97 44 Q96 50 88 51 Q80 57 64 56 Z" fill="#f3d2a2"' + O + '/>' +
    '<path d="M40 30 l3 6 M50 26 l2 7 M44 42 l3 5" stroke="#5d3a1e" stroke-width="2" stroke-linecap="round"/>' +
    eye(82, 41) + '<circle cx="97" cy="44" r="2.6" fill="' + INK + '"/>' +
    '<circle cx="104" cy="22" r="7" fill="' + R + '"' + O + '/><path d="M104 15 q1 -4 4 -5" fill="none"' + D + '/><path d="M105 13 q5 -3 7 1 q-5 2 -7 -1 z" fill="' + G + '"' + D + '/>';

  var latawiec =
    // kite with a bow tail; a cloud as the prop
    '<path d="M60 52 Q52 56 58 60 Q64 64 56 70" fill="none"' + D + '/>' +
    '<path d="M54 56 l-6 -3 v6 z M54 56 l6 -3 v6 z" fill="' + B + '"' + D + '/><path d="M58 66 l-6 -3 v6 z M58 66 l6 -3 v6 z" fill="' + G + '"' + D + '/>' +
    '<path d="M60 6 L40 27 L60 27 Z M80 27 L60 52 L60 27 Z" fill="' + R + '"/><path d="M60 6 L80 27 L60 27 Z M40 27 L60 52 L60 27 Z" fill="' + Y + '"/>' +
    '<path d="M60 6 L80 27 L60 52 L40 27 Z" fill="none"' + O + '/><path d="M60 6 V52 M40 27 H80" stroke="' + INK + '" stroke-width="1.5"/>' +
    cloud(100, 18);

  var wedkarz =
    // a fish jumps for the hook above a little pond
    '<ellipse cx="60" cy="63" rx="38" ry="6" fill="' + B + '"' + O + '/>' +
    '<path d="M38 62 q5 -3 10 0 M72 63 q5 -3 10 0" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M100 0 V24" stroke="' + INK + '" stroke-width="1.5"/><circle cx="100" cy="12" r="4.5" fill="#fff"' + D + '/><path d="M95.5 12 a4.5 4.5 0 0 1 9 0 z" fill="' + R + '"' + D + '/>' +
    '<path d="M100 24 v6 q0 4 -4 4 q-3 0 -3 -3" fill="none"' + D + '/>' +
    '<path d="M34 50 Q42 24 70 26 Q84 28 92 34 Q82 46 64 48 Q46 50 34 50 Z" fill="' + OR + '"' + O + '/>' +
    '<path d="M36 50 L18 54 L24 38 Z" fill="' + OR + '"' + O + '/>' +
    '<path d="M52 30 Q58 20 70 26" fill="' + Y + '"' + D + '/><path d="M60 44 q4 6 10 3" fill="' + Y + '"' + D + '/>' +
    '<path d="M48 34 q-4 8 0 14 M56 30 q-4 9 0 17" fill="none" stroke="#c2621a" stroke-width="1.5" stroke-linecap="round"/>' +
    eye(82, 33) +
    '<circle cx="26" cy="22" r="2.2" fill="' + LB + '"' + D + '/><circle cx="20" cy="30" r="1.6" fill="' + LB + '"' + D + '/>';

  var banki =
    // five bubbles in a pyramid, colours of the game
    sh(60, 38) +
    bubble(47, 24, 13, R) + bubble(73, 24, 13, Y) +
    bubble(34, 47, 13, B) + bubble(60, 47, 13, G) + bubble(86, 47, 13, P);

  // ---------- Łamigłówki ----------
  var klocki = sh(60, 36) +
    // a green piece about to drop into the gap of a stack of blocks
    block(28, 44, 16, B) + block(44, 44, 16, B) + block(60, 44, 16, Y) + block(76, 44, 16, R) +
    block(28, 28, 16, B) + block(76, 28, 16, R) +
    '<rect x="44" y="28" width="32" height="16" rx="2.5" fill="#fff" opacity=".7" stroke="' + INK + '" stroke-width="1.5" stroke-dasharray="3 2.5"/>' +
    block(44, 4, 16, G) + block(60, 4, 16, G) +
    '<path d="M60 22 v4 M57.5 24 l2.5 2.5 l2.5 -2.5" fill="none"' + D + '/>';

  function tomato(x, y) {
    return '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + R + '"' + O + '/>' +
      '<path d="M' + x + ' ' + (y - 10.5) + ' l-5 -2 l3 3 l-2 3 l4 -3 l4 3 l-2 -3 l3 -3 z" fill="' + G + '"' + D + '/>' +
      '<path d="M' + (x - 5) + ' ' + (y - 2) + ' q1 -3 3 -4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>';
  }
  var trojki = sh(60, 36) +
    // three tomatoes in a row on a highlighted strip = a match, two sparkles
    '<rect x="16" y="22" width="88" height="32" rx="14" fill="#ffe7a3"' + O + '/>' +
    tomato(33, 39) + tomato(60, 39) + tomato(87, 39) +
    star(104, 12, 6, Y) + star(16, 12, 4.5, Y);

  var rury =
    // pipe with two bends pouring water on a flower
    '<path d="M14 16 H50 V44 H78" fill="none" stroke="' + INK + '" stroke-width="16" stroke-linejoin="round"/>' +
    '<path d="M14 16 H50 V44 H78" fill="none" stroke="' + B + '" stroke-width="11" stroke-linejoin="round"/>' +
    '<path d="M18 13 H46 M53 22 V38" stroke="#9fcaf2" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="8" y="6" width="8" height="20" rx="2" fill="' + B + '"' + O + '/><rect x="76" y="34" width="8" height="20" rx="2" fill="' + B + '"' + O + '/>' +
    sh(100, 11) +
    '<path d="M89 47 q3 4 0 6 q-3 -2 0 -6 z M93 40 q3 4 0 6 q-3 -2 0 -6 z" fill="' + LB + '"' + D + '/>' +
    '<path d="M100 60 V44" stroke="' + G + '" stroke-width="2.5"/><path d="M100 55 q-7 0 -8 -6 q7 0 8 6 z" fill="' + G + '"' + D + '/>' +
    (function () { var s = ''; for (var i = 0; i < 5; i++) { var a = i * Math.PI * 2 / 5 - Math.PI / 2; s += '<circle cx="' + (100 + Math.cos(a) * 5).toFixed(1) + '" cy="' + (38 + Math.sin(a) * 5).toFixed(1) + '" r="3.6" fill="' + R + '"' + D + '/>'; } return s; })() +
    '<circle cx="100" cy="38" r="3" fill="' + Y + '"' + D + '/>';

  var memo = sh(60, 34) +
    // one card face down (star), one face up (apple)
    '<g transform="rotate(-9 44 36)"><rect x="29" y="14" width="30" height="42" rx="6" fill="' + B + '"' + O + '/>' +
      '<rect x="33" y="18" width="22" height="34" rx="3.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" stroke-dasharray="3 2.5"/>' + star(44, 35, 8, Y) + '</g>' +
    '<g transform="rotate(8 77 34)"><rect x="62" y="12" width="30" height="42" rx="6" fill="#fff"' + O + '/>' +
      '<circle cx="77" cy="35" r="9" fill="' + R + '"' + O + '/><path d="M77 26 q1 -4 4 -5" fill="none"' + D + '/><path d="M78 24 q5 -3 7 1 q-5 2 -7 -1 z" fill="' + G + '"' + D + '/>' +
      '<path d="M72 32 q1 -3 3 -4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/></g>';

  var sudoku = sh(60, 30) + (function () {
    // 3×3 board, one empty cell to fill (highlighted)
    var s = '<rect x="36" y="9" width="48" height="48" rx="4" fill="#fff"' + O + '/>' +
      '<rect x="37.5" y="26" width="14.5" height="14" fill="' + Y + '" opacity=".55"/>' +
      '<path d="M52 9 V57 M68 9 V57 M36 25 H84 M36 41 H84" stroke="' + INK + '" stroke-width="1.5"/>';
    var g = ['123', '3.2', '231'];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      var ch = g[r][c] === '.' ? '?' : g[r][c];
      s += '<text x="' + (44 + c * 16) + '" y="' + (22.5 + r * 16) + '" text-anchor="middle" font-family="Patrick Hand,Comic Sans MS,cursive" font-size="13" fill="' + (ch === '?' ? P : INK) + '">' + ch + '</text>';
    }
    return s + '<path d="M90 50 L104 18 L109 20 L95 52 Z" fill="' + Y + '"' + D + '/><path d="M90 50 l-1 6 l6 -4" fill="#f3d2a2"' + D + '/><path d="M104 18 l1.5 -3.5 l5 2 l-1.5 3.5" fill="' + PK + '"' + D + '/>';
  })();

  var obrazki = sh(64, 26) + (function () {
    // picture logic (nonogram): the filled cells draw a heart, clue numbers on the sides
    var pic = ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'], cs = 9, ox = 44, oy = 14;
    var s = '<rect x="' + ox + '" y="' + oy + '" width="' + cs * 5 + '" height="' + cs * 5 + '" rx="2" fill="#fff"' + O + '/>';
    for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) if (pic[r][c] === 'X') s += '<rect x="' + (ox + c * cs) + '" y="' + (oy + r * cs) + '" width="' + cs + '" height="' + cs + '" fill="' + R + '"/>';
    for (var i = 1; i < 5; i++) s += '<path d="M' + (ox + i * cs) + ' ' + oy + ' v' + cs * 5 + ' M' + ox + ' ' + (oy + i * cs) + ' h' + cs * 5 + '" stroke="' + INK + '" stroke-width="1" opacity=".6"/>';
    s += '<rect x="' + ox + '" y="' + oy + '" width="' + cs * 5 + '" height="' + cs * 5 + '" rx="2" fill="none"' + O + '/>';
    var top = ['2', '4', '4', '4', '2'], left = ['1 1', '5', '5', '3', '1'], f = ' font-family="Patrick Hand,Comic Sans MS,cursive" font-size="8" fill="' + INK + '"';
    top.forEach(function (t, c) { s += '<text x="' + (ox + c * cs + cs / 2) + '" y="' + (oy - 3) + '" text-anchor="middle"' + f + '>' + t + '</text>'; });
    left.forEach(function (t, r) { s += '<text x="' + (ox - 3) + '" y="' + (oy + r * cs + 6.8) + '" text-anchor="end"' + f + '>' + t + '</text>'; });
    return s;
  })();

  // ---------- Muzyka i rysowanie ----------
  var kolorowanka = sh(60, 34) +
    // a crayon drawing a colourful wave
    '<path d="M18 52 q10 -12 20 0 t20 0 t20 0" fill="none" stroke="' + R + '" stroke-width="5" stroke-linecap="round"/>' +
    '<g transform="rotate(38 84 30)"><path d="M77 6 h14 v40 h-14 z" fill="' + B + '"' + O + '/>' +
      '<path d="M77 14 h14 M77 38 h14" stroke="' + INK + '" stroke-width="1.5"/><rect x="79.5" y="20" width="9" height="12" rx="2" fill="#fff" opacity=".85"/>' +
      '<path d="M77 46 L84 58 L91 46 Z" fill="#f3d2a2"' + O + '/><path d="M81.5 54 L84 58 L86.5 54 Z" fill="' + B + '"/></g>' +
    star(24, 18, 7, Y);

  var pianinko = sh(60, 40) +
    // keyboard with a note above
    '<rect x="18" y="24" width="84" height="35" rx="7" fill="' + R + '"' + O + '/>' +
    (function () { var s = ''; for (var i = 0; i < 7; i++) s += '<rect x="' + (25 + i * 10) + '" y="33" width="10" height="22" rx="1.5" fill="#fff"' + D + '/>'; return s; })() +
    [1, 2, 4, 5, 6].map(function (k) { return '<rect x="' + (25 + k * 10 - 3) + '" y="33" width="6" height="13" rx="1" fill="' + INK + '"/>'; }).join('') +
    '<circle cx="28" cy="28.5" r="2" fill="' + Y + '"/><circle cx="35" cy="28.5" r="2" fill="' + G + '"/>' +
    note(56, 18, P);

  var SECTIONS = [
    { id: 'dom', name: 'Moje zwierzątka', bg: '#fdebd8', ground: '#f3d0a8', icon: '<circle cx="12" cy="15" r="5"/><circle cx="6" cy="9" r="2.4"/><circle cx="10" cy="5.5" r="2.4"/><circle cx="14.5" cy="5.5" r="2.4"/><circle cx="18.5" cy="9" r="2.4"/>' },
    { id: 'ruch', name: 'Szybkie gry', bg: '#dcefff', ground: '#b5e09b', icon: '<path d="M13 2 L5 13 H11 L9 22 L19 9 H13 Z"/>' },
    { id: 'glowa', name: 'Łamigłówki', bg: '#ebe5fb', ground: '#d6cbf4', icon: '<path d="M3 6 H8.5 A3.2 3.2 0 1 1 14.5 6 H20 V10.5 A3.2 3.2 0 1 1 20 16.5 V21 H3 Z"/>' },
    { id: 'tworz', name: 'Muzyka i rysowanie', bg: '#fde6ef', ground: '#f6c8da', icon: '<path d="M9 18 V5 L19 3 V15"/><circle cx="7" cy="18" r="3"/><circle cx="17" cy="15" r="3"/>' }
  ];
  var BYSEC = {}; SECTIONS.forEach(function (s) { BYSEC[s.id] = s; });

  var PICS = {
    zwierzak: zwierzak, restauracje: restauracje, ogrodek: ogrodek, akwarium: akwarium,
    obroncy: obroncy, sciezki: sciezki, jezyk: jezyk, latawiec: latawiec, wedkarz: wedkarz, banki: banki,
    klocki: klocki, trojki: trojki, memo: memo, rury: rury, obrazki: obrazki, sudoku: sudoku,
    kolorowanka: kolorowanka, pianinko: pianinko
  };

  // ---------- live tiles: the pets drawn by the games' own art (NG.petArt, Trzy ścieżki' runner) ----------
  // The art is rendered once into a canvas and put into the tile's SVG as an <image>; until the games are loaded
  // (or when one is missing) the hand-drawn picture above is used.
  var liveCache = {};
  function canvasImg(key, x, y, w, h, fn) {
    if (!(key in liveCache)) {
      var k = 6, c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
      var g = c.getContext('2d'); g.scale(k, k);
      try { fn(g, w, h); liveCache[key] = c.toDataURL(); } catch (e) { liveCache[key] = null; }
    }
    return liveCache[key] ? '<image href="' + liveCache[key] + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"/>' : '';
  }
  // a Zwierzątko pet (adult, side view facing right) fitted into the box, feet on its bottom edge
  function petImg(sp, x, y, w, h, st) {
    var A = window.NG && NG.petArt;
    if (!A || !A.spec || !A.spec(sp)) return '';
    var pet = { sp: sp, stage: 2, wear: {}, name: '' };
    return canvasImg('pet-' + sp, x, y, w, h, function (g) {
      var Gm = A.geo(pet, 'stand'), s = Math.min(w / (Gm.x1 - Gm.x0), h / -Gm.top);
      g.translate(w / 2 - (Gm.x0 + Gm.x1) / 2 * s, h - 0.5); g.scale(s, s);
      A.draw(g, pet, st || {});
    });
  }
  function runnerImg(id, x, y, w, h) {
    var S = window.NG && NG.impl && NG.impl.sciezki;
    if (!S || !S._drawRunner) return '';
    // the runner is about 64 wide (with the tail) and 80 tall in its own units, feet at (0,0)
    return canvasImg('run-' + id, x, y, w, h, function (g) {
      var s = Math.min(w / 64, h / 82);
      g.translate(w / 2, h - 0.5); g.scale(s, s); S._drawRunner(g, id, 0, false);
    });
  }
  var LIVE = {
    zwierzak: function () {
      var p = petImg('lis', 16, 6, 88, 54, { eye: 'happy', mouth: 'smile', t: 0.5 });
      return p && sh(58, 34) + p + heart(16, 16, 1.15, PK);
    },
    obroncy: function () {
      var p = petImg('fenek', 2, 4, 82, 56, { eye: 'happy', mouth: 'open', t: 0.5, legs: 1.2 });
      return p && sh(42, 30) + p +
        '<path d="M88 42 L104 36.5 L102.5 43.5 Z" fill="' + OR + '"' + D + '/><path d="M88 42 l-5 -4 M88 42 l-6 0 M88 42 l-5 4" stroke="' + G + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M104 18 l-3 -6 M112 18 l3 -6" fill="none"' + D + '/><circle cx="108" cy="24" r="7" fill="' + P + '"' + O + '/>' +
        '<path d="M108 17 v14" stroke="' + INK + '" stroke-width="1.5"/><circle cx="105" cy="25" r="1.4" fill="#fff"/><circle cx="111" cy="27" r="1.4" fill="#fff"/>';
    },
    jezyk: function () {
      // the hedgehog of Jeżyk w biegu (Zwierzątko draws it with the same art), running right towards an apple
      var p = petImg('jez', 14, 6, 80, 54, { eye: 'open', mouth: 'smile', t: 0.5, legs: 1.2 });
      return p && sh(54, 30) + '<path d="M6 34 h10 M3 42 h12 M7 50 h8" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round" opacity=".35"/>' + p +
        '<circle cx="106" cy="22" r="7" fill="' + R + '"' + O + '/><path d="M106 15 q1 -4 4 -5" fill="none"' + D + '/><path d="M107 13 q5 -3 7 1 q-5 2 -7 -1 z" fill="' + G + '"' + D + '/>';
    },
    ogrodek: function () {
      // the Farma hen drawn by the game itself (a russet one), with the egg of the hand-drawn picture
      var K = window.NG && NG.farma && NG.farma.kury;
      if (!K || !K.drawHen) return '';
      // the hen is about 68 wide (tail -35 .. beak 32) and 64 tall (comb -62 .. toes 2) in its own units, plus the ink
      var p = canvasImg('hen', 20, 2, 74, 60, function (g, w, h) {
        var s = Math.min(w / 70, h / 68);
        g.translate(w / 2 + 1.5 * s, h - 2 * s); g.scale(s, s); K.drawHen(g, { c: 1 });
      });
      return p && sh(56, 26) + sh(101, 8) + p +
        '<ellipse cx="101" cy="52" rx="6" ry="8" fill="#fff8ea"' + O + '/>' +
        '<path d="M98 48 Q99 45.5 101 45" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>';
    },
    sciezki: function () {
      var p = runnerImg('fenek', 34, 6, 52, 58);
      return p && '<path d="M50 60 H70 L96 72 H24 Z" fill="#e2c08a"' + D + '/><path d="M57 60 L50 72 M63 60 L70 72" stroke="#fff8ea" stroke-width="2" stroke-dasharray="3 3"/>' +
        '<ellipse cx="60" cy="62" rx="15" ry="3" fill="' + INK + '" opacity=".14"/>' + p +
        '<circle cx="98" cy="20" r="7" fill="' + Y + '"' + O + '/><path d="M98 16 v8" stroke="#c98a00" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M18 30 l-6 5 l6 5 M102 40 l6 5 l-6 5" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>';
    }
  };

  window.HUB_TILES = {
    sections: SECTIONS,
    // picture for a game in a section: the ground band of the section + the hero; '' when the game has no art here
    art: function (id, sec) {
      var s = BYSEC[sec], p = PICS[id];
      if (!s || !p) return '';
      return '<rect x="0" y="60" width="120" height="12" fill="' + s.ground + '"/>' + p;
    },
    bg: function (sec) { return BYSEC[sec] ? BYSEC[sec].bg : ''; },
    // the same picture drawn with the games' own pet art; '' when that art is not available
    live: function (id, sec) {
      var s = BYSEC[sec], f = LIVE[id], p = s && f ? f() : '';
      return p ? '<rect x="0" y="60" width="120" height="12" fill="' + s.ground + '"/>' + p : '';
    }
  };
})();
