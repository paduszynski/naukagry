# Naukagry

Gry za gwiazdki zdobyte w [Matmie](https://paduszynski.github.io/matma/), [Angielskim](https://paduszynski.github.io/angielski/) i [Polskim](https://paduszynski.github.io/polski/): https://paduszynski.github.io/naukagry/

## Skarbonka

`skarbonka.js` to wspólny portfel. Wszystkie aplikacje są pod `paduszynski.github.io`, więc dzielą `localStorage` (klucz `skarbonka.v1`). Kanoniczna kopia jest tutaj; Matma, Angielski i Polski mają identyczną kopię `skarbonka.js` (po zmianie skopiuj plik do wszystkich trzech repo).

- Wszystko, co daje nauka, jest mnożone przez `LEARN_MUL` = 2 (od grudnia 2026); liczby poniżej już z mnożnikiem.
- Dobra odpowiedź za pierwszym razem (`RATES` × `LEARN_MUL` w `skarbonka.js`): Angielski i Polski 10 ★, seria 3–4: 12 ★, 5–9: 14 ★, 10+: 16 ★; Matma 12 / 16 / 20 / 24 ★. Błąd obniża serię o jeden stopień (np. z 10+ do 5–9), nic nie zabiera. Poprawka po błędzie: 4 ★ (Matma 6 ★). W fiszkach ocenianych samemu „Umiem!” szybciej niż 0,5 s od pojawienia się karty nie daje gwiazdek.
- Koniec zestawu: +2 ★ za każde 2 odpowiedzi, podwójnie bez błędu (10 pytań: +10, bez błędu +20). Pierwszy zestaw dnia: +10 ★, każdy kolejny dzień z rzędu +2, max +20.
- Czysty zestaw 10 pytań od zera: Angielski i Polski 150 ★, Matma 200 ★ (plus bonus dnia).
- Poziom liczy się od sumy zdobytych gwiazdek (wydawanie nie cofa poziomu). Próg z poziomu 1 na 2 to 60 ★, każdy następny ×1,1 (zaokrąglony do 5). Co 5 poziomów prezent +20 ★ (do salda, nie do poziomu).
- Ceny: runda gry 50 ★ (Trójki 40 ★ za poziom), nasiona i rybki od 25 ★.
- Ekonomia v2 (listopad 2026): stan z v1 jest jednorazowo dzielony przez 5 (`rate: 2` w `skarbonka.v1`), więc poziom zostaje.
- Bez dziennych limitów.

API dla aplikacji z nauką:

```js
const S = Skarbonka.session('matma');         // stan serii dla tej strony
Skarbonka.mountBadge(headerEl, { session: S }); // pigułka ★ saldo · poziom · 🔥seria, link do gier
S.correct();  // dobra odpowiedź za pierwszym razem
S.wrong();    // zła odpowiedź za pierwszym razem
S.retry();    // dobra odpowiedź na pytanie, które wcześniej było złe
S.setDone();  // koniec zestawu / rundy
```

## Podsumowanie dla rodzica i kopia zapasowa

`skarbonka.js` prowadzi też dziennik (`localStorage['dziennik.v1']`, ostatnie 120 dni): dzień → aplikacja → dział albo gra → liczniki (`ok`/`bad` odpowiedzi za pierwszym razem, `fix` poprawki, `sets`/`clean` zestawy, `st` zdobyte ★, `gf` prezenty, `sp`/`rf` wydane i zwrócone ★, `sec` czas, `op` uruchomienia gry). Odpowiedzi, zestawy i gwiazdki zapisują się same przez `session()`, `earn()`, `spend()` itd.

```js
Skarbonka.activity('matma', 'W słupku');      // co jest teraz otwarte (wołane w showTab; w grach przy otwarciu gry)
Skarbonka.mountSummaryButton(footerEl);       // przycisk „📊 Podsumowanie dla rodzica” w stopce
Skarbonka.openSummary();                      // okno: dziś, wczoraj (strzałki po dniach) albo 7 dni z wykresami
```

Czas liczy się tylko, gdy strona jest widoczna i dziecko w ostatnich 90 s coś stuknęło lub kliknęło, więc otwarta karta bez ruchu nie nabija minut.

W oknie podsumowania są też „Zapisz kopię do pliku” i „Wczytaj kopię z pliku”: plik JSON (`format: "naukagry-kopia"`) z surowymi wartościami wszystkich kluczy `skarbonka.*`, `dziennik.*`, `naukagry.*`, `matma.*`, `angielski.*`, `polski.*`. Wczytanie pyta o potwierdzenie, zastępuje te klucze i przeładowuje stronę; przy braku miejsca przywraca stan sprzed wczytania.

## Gry

`index.html` to sklepik (kafelki, saldo, poziom) i host gier. Każda gra to `games/<id>.js`:

```js
NG.register('<id>', {
  mount(el, ctx) {           // el: pusty kontener na cały ekran pod górnym paskiem
    ...
    return { destroy() {}, pause() {}, resume() {} };  // destroy obowiązkowe; opcjonalnie busy() i hold()
  }
});
```

Gra zręcznościowa może podać `busy()` (czy trwa runda) i `hold()` (pokaż pauzę): wtedy systemowy gest „wstecz” (przesunięcie od krawędzi ekranu) w trakcie rundy tylko ją pauzuje, a nie wyrzuca do sklepiku. Przycisk „Gry” i `ctx.exit()` wychodzą zawsze.

`ctx`:

| | |
|---|---|
| `ctx.spend(n, note)` | pobiera n ★, zwraca `false` gdy za mało |
| `ctx.refund(n, note)` | oddaje ★ do salda (nie liczy się do poziomu) |
| `ctx.balance()`, `ctx.level()` | saldo, numer poziomu |
| `ctx.load(def)`, `ctx.save(obj)` | stan gry w `localStorage['naukagry.<id>']` |
| `ctx.panel({...})` | wspólna karta startu/końca; z `price` przycisk najpierw pobiera ★ |
| `ctx.toast(text)` | krótki komunikat |
| `ctx.exit()` | powrót do sklepiku |
| `ctx.sfx(name)` | efekt dźwiękowy (lista: `NG.sound.list` w `ng-core.js`) |
| `ctx.note(midi, dur)` | jedna nuta (Pianinko) |
| `ctx.music(theme)` | muzyka w tle: `meadow`, `calm`, `water`, `sky`, `play`, `cozy`; `null` wyłącza |
| `ctx.stat(key, n, mode)` | statystyka gry: `'add'` dodaje (domyślnie), `'max'` zapamiętuje najlepszy wynik; z niej liczą się medale i zadania dnia |
| `ctx.sticker(id)` | naklejka do albumu (zadeklarowana w `stickers`) |
| `ctx.medals()` | stan medali tej gry; `ctx.panel({ medals: true })` pokazuje je na karcie (`medals: '<stat>'` tylko medale z tej statystyki) |

Gra może podać w `NG.register` także:

```js
NG.register('<id>', {
  meta: { name, price, bg, pic, music },   // kafelek i muzyka (stare gry mają kafelki w GAMES)
  medals: [{ id: 'b', stat: 'best', at: 300, tier: 1, text: '300 m' }, ...],  // tier 1/2/3 = brąz/srebro/złoto
  quests: [{ id: 'apples', stat: 'apples', n: [15, 25], text: 'Zbierz {n} jabłek w Jeżyku' }],
  stickers: [{ id: 'first-rose', emoji: '🌹', name: 'Pierwsza róża' }],
  mount(el, ctx) { ... }
});
```

`ng-core.js` trzyma medale, naklejki i zadania dnia w `localStorage['naukagry.meta']`. Zadania dnia: jedno z nauki (zestawy albo gwiazdki z dowolnego przedmiotu, bo dzieci uczą się różnych) i dwa z gier; +10 ★ za każde, +20 ★ za komplet. Dźwięk i muzykę wyłącza się przyciskami 🔊 🎵.

Nowa gra: `{ id, sec }` w `GAMES` w `index.html`, `<script src="games/<id>.js">` i ścieżka w `sw.js`; nazwę i cenę może podać sama gra w `meta`. Sklepik dzieli kafelki na grupy (`sec`: Moje zwierzątka, Szybkie gry, Łamigłówki, Muzyka i rysowanie), a obrazki kafelków są w `hub-tiles.js` w jednym stylu (zasady na górze pliku: 120×72, obrys `#1d2f6f`, jeden duży bohater na środku, wspólny pasek ziemi). Gra bez obrazka w `hub-tiles.js` dostaje swój `meta.pic` w grupie „Inne gry”.

Obrońcy łąki (`games/obroncy.js`) to gra w stylu „survivors”: zwierzątko (rysowane jak w Zwierzątku, a jeśli dziecko ma takie zwierzę, to właśnie ono) samo atakuje, dziecko tylko biega i co poziom wybiera jedną z trzech kart (broń albo pomocnik). Wyprawa trwa 5 minut i kończy się bossem krainy; 50 ★ za wyprawę, bez zwrotów. Super-bronie (ewolucje, tabela `EVO`): broń na poziomie 5 + jej pomocnik (np. Kolce + Budzik = Deszcz kolców) daje złotą kartę „SUPER!”, która jest zawsze wśród trzech kart, dopóki można ją wziąć; super-broń zajmuje miejsce swojej broni (złote kółko na pasku). Karta broni mówi, z czym się łączy, karta pomocnika, której naszej broni pomaga, a pauza pokazuje pary. Trzeci duży robak z koroną (`ELITE_AT`: 100, 200 i 240 s) daje prezent w sam raz na super-broń. „🔄 Inne karty” (albo klawisz R) losuje inne karty, `REROLLS` = 2 razy na wyprawę. Zdarzenia na łące (tabela `EVENTS`): co 35–55 s (`EVENT_EVERY`, nie w czasie bossa) 150–260 jednostek od bohatera (`EVENT_DIST`) pojawia się jedna rzecz, a strzałka przy krawędzi ekranu pokazuje, gdzie jest; po 20 s (`EVENT_LIFE`) znika. Dzwonek (dotknij): fala przegania wszystkie zwykłe robaczki na ekranie (rosa jak zwykle), duże z koroną tracą 45% zdrowia, boss nic. Zegar (dotknij): robaczki śpią 5 s, bohater biega i atakuje. Biedronka w pajęczynie (postój obok 2 s, kółko się zapełnia): leci z bohaterem do końca wyprawy i strzela kropkami (`LADY`: 6 obrażeń co 0,8 s), najwyżej 2 na wyprawę. „Zostań dłużej”: po bossie mała karta pyta „Wróć z wyprawy” albo „Zostań dłużej!” (bez gwiazdek); wygrana zapisuje się w chwili wyboru. Dodatkowy czas trwa bez końca: robaczków przybywa (`LONG_MORE` = 90 s na drugie tyle), co minutę mają więcej zdrowia (`LONG_HP` = ×1,4), mocniej gryzą (`LONG_HURT` = ×1,35, przed Grubą skórką) i są szybsze (`LONG_SPD` = ×1,1, najwyżej ×2, a odrzut i oszołomienie słabną tak samo), więc nawet najmocniejsza drużyna w końcu musi odpocząć, prawie wszystkie niebieskie albo czerwone (`LONG_RED`, `LONG_PLAIN`), co 60 s duży z koroną (`LONG_ELITE`), boss nie przychodzi; licznik pokazuje „+m:ss”. Album robaczków (przycisk „📖 Album” w menu): każdy robaczek z `EN` w każdym kolorze (1 + `TIERS`), duży z koroną każdej krainy i każdy boss; nieodkryte to ciemna sylwetka ze znakiem „?”, odkryte mają nazwę polską i angielską (pole `en` w `EN` i `BOSS`) i liczbę przegonionych. Lista buduje się z tabel, więc nowe robaczki i bossowie pojawią się w albumie same. Zapis: `long` (`{ '<id krainy>': sekundy }`, najdłuższy dodatkowy czas) i `album` (`{ '<robaczek>': [n1, n2, n3], 'elite:<robaczek>': n, 'boss:<boss>': n }`, dopisywane w `commit()`). Statystyki `long` (max, sekundy; złoty medal za 3 minuty) i `kinds` (max, odkryte w albumie; srebrny medal za 27), naklejka „Pół albumu”. Liczby do strojenia są na górze pliku: `W` (bronie), `EVO` (super-bronie), `EN` (robaczki), `ARENAS` (krainy: `mul` zdrowie, `rate` liczba, `hurt` obrażenia), `BOSS` i `BOSS_EVO` (boss ma +80% zdrowia za każdą super-broń, najwyżej za 3 — `BOSS_EVO_MAX`, więc mocna drużyna walczy z nim ok. 20–60 s), `needFor` (próg poziomu). Z `window.NG_DEBUG = {}` ustawionym przed załadowaniem gra wystawia `NG_DEBUG.obroncy` (`start`, `step`, `move`, `pick`, `god`, `speed`, `give(id, poziom)` ustawia poziom karty, także super-broni, `reroll()`, `event(rodzaj)` stawia zdarzenie obok bohatera, `winNow()` pokonuje bossa od razu, `stay(tak)` odpowiada na kartę „Zostań dłużej”, `album()` zwraca `save.album`) do symulacji bez przeglądarki z ekranem.

Trzy ścieżki (`games/sciezki.js`) to biegacz po trzech ścieżkach widziany zza pleców: dotknięcie z lewej / prawej strony zmienia ścieżkę, przesunięcie w górę to skok, w dół unik (ślizg); bieg przyspiesza z czasem (`speedAt`, `gapTime`), trzy serduszka. Co 500 m (`ZONE`) zmienia się kraina (`THEMES`, 12 krain w losowej kolejności w każdym biegu, także pierwsza; Plaża ma morze z jednej strony), a ścieżka w tym miejscu skręca; w środku każdej krainy są jeszcze 1–2 losowe zakręty. Co 250–450 m na jednej ścieżce stoi rampa na długi wóz, wagonik albo mostek z monetami na górze. Biegacze to zwierzaki ze Zwierzątka widziane od tyłu (wygląd z `NG.petArt.spec`). Monety są tylko walutą tej gry (nigdy gwiazdkami) i kupują kolejnych biegaczy (`SKINS`). `NG_DEBUG.sciezki` działa jak w Obrońcach.

Kolorowanka (`games/kolorowanka.js`): obrazki to wektorowe pola (kolejność malarza, kontury z maski SVG). Zakładki: Obrazki, Numery, Rysuj, Galeria. Obrazki są w paczkach (`PACKS`): Pod wodą, Bajkowo, Słodkości, Połącz kropki, Mandale (12 z generatora z ziarnem, `MANDALAS`) oraz stare Zwierzęta, Pojazdy i Dom i ogród; każdy obrazek 40 ★ raz na zawsze (`PRICE`), kilka jest gratis (pole `free`: Jeż, Kot, Konik morski, Rybka z kropek, mandala Słońce), nic nie oddaje gwiazdek. „Obrazek dnia” (`dz` + data) to codziennie nowa darmowa mandala. Numery: koloruj po numerach (każde pole nowych obrazków ma kolor wzorcowy, `Q(klucz, ścieżka)`), nazwy kolorów po polsku i angielsku, przełącznik „2+1 Rachunki” zamienia numery na małe działania; skończone po numerach idą do galerii same. Połącz kropki: obrazki z `dots` najpierw łączy się po kolei (1, 2, 3 albo co 2), potem koloruje. Rysuj: czyste kartki i tła, pędzel, 12 pieczątek (`STAMPS`) i lustro ×2 / ×4. 10 wypełnień (`PATS`, nowe: brokat, cień, fale). Skończony obrazek ożywa: grupy w `A(ruch, ...)` kręcą się, kołyszą, pływają (też w galerii, ze strzałkami). Galeria do 60 prac (`MAXGAL`). Zapis jak wcześniej (`own`, `work`, `gal`, `fin`, `cnt`; pieczątki w `t`) plus opcjonalne `num`, `nd`, `dots`, `dd`, `opt`, więc stare zapisy działają. Statystyki `done`, `fills`, `num`, `numf`, `dots`, `daily`, `draw` (medale i zadania dnia). Testy przeglądarkowe mają dostęp do `NG.impl.kolorowanka._test`.

Ogródek (`games/ogrodek.js`): nasiona za ★, rośliny rosną w prawdziwym czasie, ale tylko w podlane dni, a każdy zestaw nauki to pełna konewka. Ekonomia (od 2.42): kupione nasiono oddaje najwyżej `PAY_MAX` = 95% swojej ceny, czyli 30% przy zbiorze (`HARVEST_PCT`) i 65% w zamówieniu (`ORDER_PCT`), oba zaokrąglone w dół. Plony z darmowych nasion (ptaszek, Trójki, Rury) i dodatkowy plon od pszczół nie dają gwiazdek. Zamówienia sprzed 2.42 (`o.old`) płacą to, co obiecały. Spiżarnia `pantry[k] = { b, f }` (z kupionych / z darmowych nasion) to wspólny kontrakt ze Zwierzątkiem: ten format musi zostać. Logika ekonomii bez DOM jest w `NG.impl.ogrodek.core` (do testu ekonomii w Node).

Farma (od 2.43; nadal `id: 'ogrodek'` i zapis `naukagry.ogrodek`, więc nic się nie gubi): dwie sceny, Ogródek i Podwórko z kurnikiem, przełączane strzałkami po bokach (kropka na strzałce: dojrzałe plony / jajka w gnieździe). Kury są w `games/farma-kury.js` (`NG.farma.kury`, ładowany przed `ogrodek.js`): logika (`farmInit`, `henAdd`, `henTick`, `troughFill`, `nestCollect`), rysunki i scena (`scene(env)` → `layout`, `bg`, `draw`, `tap`). Kura kosztuje `HEN_PRICE` = 60 ★, kurnik mieści `COOP_CAP` = 2 / 4 / 6 kur (`COOP_PRICE` 300 i 700 ★, od poziomu `COOP_LV`). Pszenica (5 ★, 4 godz.) daje 3 ziarna do worka (`st.farm.grain`), bez zwrotu przy zbiorze. Dotknięcie worka sypie ziarno do korytka (najwyżej `TROUGH_CAP` = 6), kura co `EGG_EVERY` = 4 godz. zjada 1 ziarno i znosi jajko; w gnieździe mieszczą się 2 jajka (`NEST_CAP`), a pełne gniazdo albo puste korytko zatrzymuje kurę (bez zaległych jajek). Jajka idą do spiżarni (`pantry.jajko`, ten sam format `{ b, f }`: jajko z kupionego ziarna jest „kupione”). Ekonomia jajek: jajko jest warte 1/3 ceny pszenicy, zamówienie płaci `floor(n · 5 · 95 / 300)`, więc i tu najwyżej 95%; kury i kurnik to zakupy jednorazowe, które nigdy nie wracają. Tablica sąsiadów: prośby składają sąsiedzi rysowani jak zwierzaki ze Zwierzątka (`NG.petArt`); każda spełniona prośba to punkt przyjaźni (`st.farm.nb[sąsiad]`), a nowy poziom przyjaźni (`NB_AT`) daje 2 darmowe nasiona ulubionej rośliny sąsiada. Zapis: `st.farm = { zone, hens: [{ id, c, name, t, nb, nf, w }], coop, grain: { b, f }, trough: { b, f }, nb: {} }`, `st.v = 3`. `NG.farmPantry = { list(), take(g) }` to spiżarnia dla Zwierzątka (z jajkami). `NG_DEBUG.ogrodek` (`st()`, `zone(z)`, `yard()`, `skip(godziny)`, `give(k, n)`, `give('grain', n)`) do testów.

Wersja: znaczek w `index.html` (tytuł + `meta version`) i `CACHE` w `sw.js` podbijane przy każdej zmianie.

Restauracje: pizzeria (też Margherita i zapiekanki z cebulką, kurczakiem i sosami: keczup, majonez, musztarda), burgerownia (sosy, kostki lodu, nuggetsy, zestaw dziecięcy w pudełku z zabawką) i lodziarnia (gałki, shake, slushie, kawa mrożona). Gdy przyjdzie zwierzak dziecka, po podaniu dania `NG.petArt.feed(id, serduszka)` w `zwierzak.js` podnosi mu najedzenie w zapisie Zwierzątka. W Zwierzątku jedno łóżko mieści do 4 śpiących zwierzaków.

Serduszka w Zwierzątku (`LOVE_*` na górze `zwierzak.js`): każdy zwierzak ma `love` i od 0 do 5 serduszek (`LOVE_AT`). Punkty dają: pierwsza wizyta dnia (+1, dzień po dniu +2), zaspokojenie niskiej potrzeby (nakarmienie głodnego, kąpiel brudnego, uśpienie zmęczonego, zabawa ze znudzonym), ulubione jedzenie lub zabawa, brzuszek, głaskanie w sekretne ulubione miejsce (`spot`), wizyta w restauracji i nauka danego dnia (dziennik `dziennik.v1`: dobre odpowiedzi albo zestaw w Matmie, Angielskim lub Polskim). Każde źródło ma limit dzienny (`LOVE_SRC_CAP`), a całość `LOVE_DAY` = 5, więc 5 serduszek to kilka tygodni. Serduszka nigdy nie spadają, nie kupuje się ich gwiazdkami i nie dają gwiazdek. Nagrody: ♥1 stuknięcie w podłogę przywołuje zwierzaka, ♥2 chodzi za palcem i wita z rozbiegu, ♥3 sztuczki (w Zabawie), ♥4 raz dziennie przynosi prezent do kolekcji (`save.gifts`, widać w Rodzinie), ♥5 całus w ekran po brzuszku. Zabawki (zakładka Zabawki w sklepie Urządzania; `TOY_K`): co kilkanaście sekund wolny zwierzak podchodzi do zabawki, podnosi ją, podrzuca i goni, potrząsa nią albo nosi, a potem zostawia w nowym miejscu (zapisuje się w `save.deco`). Dotknięcie zabawki posyła po nią wybranego zwierzaka. Zabawa daje tylko odrobinę humoru, bez punktów. Domek (`WORLD` = 4): salon (kanapa, lampa, półka, dywan), pokój zwierzaków, łazienka i sypialnia, każdy na cały ekran. Stałe są tylko rzeczy salonu (kanapa, lampa, półka, dywan); umywalka, lusterko, ręcznik, prysznic, wanna i mata w łazience to od 2.40 zwykłe rzeczy (`DECO_BATH`, z `room: 2`): każde dziecko dostaje je raz (flaga `save.deco.bath`), stoją tam, gdzie stały, a w Urządź można je przesunąć do dowolnego pokoju albo schować do Pudła. Kamera jest oddalona (`Z` = 0,7 w `layout()`), więc w pokoju mieści się mniej więcej dwa razy więcej rzeczy. Zwierzaki i rzeczy mają ten sam rozmiar w jednostkach, a dymki, tabliczka z imieniem, prezent i całus są rysowane w rozmiarze sprzed oddalenia. Strzałki po bokach ściany (`goRoom`) zmieniają pokój. Wybudzone zwierzaki przechodzą wtedy przez drzwi razem z dzieckiem (`bringPets`), a śpiące zostają, i przy krawędzi ekranu widać ich znaczek (stuknięcie prowadzi do ich pokoju). Każdy pokój ma swoją tapetę i podłogę (`save.deco.rooms[i].wall/floor`, `dom` = jego własny wygląd: zielone paski, domowe paski, kafelki, liliowe paski); kupioną tapetę albo podłogę kupuje się raz, a wybiera dla pokoju na ekranie. Rzeczy można postawić w każdym pokoju, najwyżej `DECO_MAX` = 110 w całym domku (reszta czeka w Pudle); rzeczy w innym pokoju niż ten na ekranie nie są rysowane. Pozycje rzeczy to ułamki całego domku (`save.deco.v = 4`, migracja z v1–v3: przy v3 → v4 `x' = x · 3/4`, bo sypialnia doszła z prawej, a jedyna tapeta i podłoga z v3 trafia do pokoju zwierzaków). W trybie Urządź jest też „Zdjęcie”: zdjęcie pokoju na ekranie jako polaroid z konfetti (tylko do oglądania).

Sypialnia to dawna gra Pokoik (wcześniej osobny kafelek). `games/pokoik-art.js` ma już tylko jej rysunki: `NG.roomArt` (meble, ozdoby, zabawki, tapety, podłogi, miniatury, ikony narzędzi), z których korzysta Zwierzątko, więc musi się ładować przed `zwierzak.js`, oraz `NG.register('pokoik')` bez kafelka, zadań i gry, z dawnymi medalami („5/15/30 rzeczy w Sypialni”, liczone z rzeczy w sypialni) i naklejkami („Pierwsza tapeta” za tapetę w sypialni, „Zdjęcie pokoju” za Zdjęcie), żeby album zachował to, co dzieci zdobyły. Naklejki „Pokój zabaw” już nie ma: zapisana `g:pokoik:pokoj2` zostaje w `naukagry.meta`, ale album pokazuje i liczy tylko zadeklarowane naklejki. Stary link `#pokoik` otwiera Zwierzątko w sypialni. Zapis Pokoiku (`naukagry.pokoik`, klucz zostaje) jest raz przenoszony do Zwierzątka (`importPokoik`, flaga `save.deco.pk`: 1 = przeniesiony, karta „Twój Pokoik jest teraz Sypialnią w domku!” jeszcze do pokazania, 2 = gotowe): liczby posiadanych rzeczy się sumują, tapety i podłogi (te same klucze) dochodzą do kupionych, rzeczy z pierwszego pokoju stają w sypialni (x' = (3 + x) / 4; y przeliczane osobno dla ściany i podłogi, bo podłoga Pokoiku zaczyna się na 0,68 wysokości, a domku na 0,44; rzecz stojąca na innej, np. miś na łóżku albo kaktus na półce, zachowuje wysokość nad nią i jest przed nią, a lekko nad nią zostaje na nią postawiona; rzecz, która w Pokoiku wisiała w powietrzu, staje z tyłu podłogi; rzecz na ścianie, która zasłaniałaby tabliczkę z imieniem, zjeżdża pod nią), a jego tapeta i podłoga stają się tapetą i podłogą sypialni. Rzeczy z drugiego pokoju i ponad `DECO_MAX` czekają w Pudle. Nic nie przepada i nic nie wraca jako gwiazdki. 13 zabawek z Pokoiku jest w sklepie Urządzania (ok. 3,45 × dawna cena): klocki 100 ★, lalka 150, autko 100, konik na biegunach 300, namiot 380, domek dla lalek 450, pianinko 300, jednorożec 250, rakieta 250, kotek 500, piesek 500, plakat z rakietą 140, tablica 220. Autko, lalka i jednorożec są zabawkami zwierzaków (`TOY_K`), a do namiotu, konika, domku, pianinka, rakiety, klocków, kotka i pieska zwierzaki zaglądają same (`VISIT`). Stuknięcie w pianinko gra nutę, a w pluszaka (miś, kotek, piesek, jednorożec, lalka) wypuszcza serduszko, w domu i w Urządzaniu. Stuknięcie w wannę (gdziekolwiek stoi) zaczyna kąpiel, a po niej zwierzak stoi przy tej wannie: przed nią albo obok, gdy wanna stoi z przodu. Przycisk Kąpiel wybiera wannę w pokoju na ekranie, potem w łazience, potem dowolną; gdy wanna jest w Pudle, kąpiel działa jak dawniej i zwierzak kończy w łazience. Stuknięcie w kanapę posyła na nią wybranego zwierzaka. Kąpiel, Polana i mini-gry nie są oddalone. `NG_DEBUG.zwierzak` ma `love(n)`, `addLove(źródło)`, `giftNow()`, `kiss()`, `trick(k)`, `toyNow()`, `toy()`, `room(i)` (0–3), `scenery()`.
