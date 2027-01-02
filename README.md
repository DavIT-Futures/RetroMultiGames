# Retro Multi Games

Kilka prostych gier retro w jednej aplikacji. Na razie jest ich dziesięć: kółko i krzyżyk, gomoku (pięć w rzędzie), warcaby oraz szachy z komputerem na czterech poziomach trudności, klasyczny Snake, Kret, czyli ucieczka przed łasicami w losowanych tunelach, Picsblox, czyli układanie spadających klocków w pełne rzędy, które odkrywają obrazek, Ballblox, czyli rozbijanie cegieł biało-czerwoną kulą, Nova Hornet, czyli kosmiczna strzelanka z bossami i seriami broni bez końca, oraz Skid Kings, czyli wyścigi małych samochodzików na stu dziesięciu trasach i na nowych, losowanych bez końca, w dzień, w nocy, w deszczu, w burzy i w śniegu, pojedynczo albo w ośmiu mistrzostwach o puchary.

- **Strona projektu:** https://rmg.davit.com.pl/
- **Aplikacja na Androida:** [najnowszy plik APK](https://github.com/DavIT-Futures/RetroMultiGames/releases/latest/download/RetroMultiGames.apk)
- **Wydawca:** [DavIT Futures](https://davit.com.pl)

## Uruchomienie na komputerze

Potrzebny jest Node.js 24.

```sh
npm install
npm run dev
```

`npm run site` składa całą stronę projektu w folderze `pages`. `npm run android` przygotowuje projekt w folderze `android`, który potem buduje Gradle (Java 21 i Android SDK).

## Gdzie co jest

- `src/scenes/`: ekrany: tytułowy i ekrany gier.
- `scripts/title/`: gotowe obrazy ekranu startowego w `src/title/*.webp` powstają na komputerze: `scripts/title/make.sh` liczy auto na torze (`scene.ts`) i kafelki małych gier (`posters.ts`), a `scripts/title/make.sh kafelki` same kafelki. Nową grę dopisz też do listy `GAMES` w `src/scenes/TitleScene.ts` i do `GAME_NAMES` w `src/language.ts`.
- `src/title/planes.ts` i `src/title/ball.ts`: minigierka z samolotami i skacząca piłka na ekranie startowym.
- `src/title/pinballSong.ts`, `src/title/raceSong.ts` i `src/title/spaceSong.ts`: nuty muzyki na ekran startowy, do menu Skid Kings i do Nova Hornet. Instrumenty są w `src/title/tracker.ts`, a w `src/title/music.ts` to, co na którym ekranie gra.
- `src/ticTacToe/`: kółko i krzyżyk: zasady i ruchy komputera.
- `src/gomoku/`: gomoku: zasady i ruchy komputera.
- `src/checkers/`: warcaby klasyczne: zasady, ruchy komputera i rysunki bierek.
- `src/chess/`: szachy: zasady, ruchy komputera (liczone w wątku w tle), zegar, rysunki figur i zapis przerwanych partii.
- `src/levels.ts` i `src/scores.ts`: poziomy i wyniki wspólne dla gier z komputerem, a `src/marks.ts`: krzyżyki i kółka.
- `src/snake/`: zasady Snake'a.
- `src/mole/`: Kret: losowanie tuneli, zasady, rysunki postaci i tło z tunelami.
- `src/blocks/`: zasady i rysunki Picsblox, a w `src/blocks/pictures/` odkrywane obrazki. Maluje je `node scripts/pictures/render.mjs` (potrzebuje Playwrighta), a kolejność poziomów jest w `src/blocks/pictures.ts`.
- `src/bricks/`: Ballblox: zasady, rysunki, dźwięki i poziomy. Nowy poziom to rysunek ze znaków w `src/bricks/levels.ts`.
- `src/hornet/`: Nova Hornet: zasady (`rules.ts`), serie broni (`weapons.ts`), fale i bossowie (`levels.ts`), dźwięki, okrzyki i gotowe obrazki (`art/`). Obrazki liczy na komputerze `scripts/hornet/make.sh`: bryły i światło są w `solid.ts`, statki i bossowie w `sprites.ts`, a tła w `scenery.ts`.
- `src/beeper.ts`: proste dźwięki składane w kodzie, wspólne dla Ballblox i Nova Hornet.
- `src/pixels.ts` i `src/joystick.ts`: malowanie grafiki w stylu Amigi 1200 (odcienie, raster, światło) i joystick w tej jakości.
- `src/exit.ts`: krzyżyk w rogu każdego ekranu poza startowym, który wraca do wyboru gier. Nowe gry dostają go same.
- `src/sidePanel.ts`: poziomy układ małych gier, z planszą po lewej i panelem po prawej.
- `src/boards.ts`: gładkie plansze w ramach i tło ekranu dla małych gier, a `src/snake/art.ts`, `src/blocks/art.ts` i `src/mole/`: ich rysunki.
- `src/race/`: Skid Kings: trasy (`tracks.ts`), nowe trasy bez końca (`newTracks.ts`, kształty układa `trackMaker.ts`), mistrzostwa (`championship.ts`), gładkie rysowanie (`paint.ts`), malowanie tras i aut w tle (`studio.ts`, `painter.ts`), napisy i przyciski (`ui.ts`), rzeźba terenu (`relief.ts`), koleiny i guma (`wear.ts`), auta (`garage.ts`), jazda i rywale (`rules.ts`), pora dnia i pogoda (`weather.ts`), rysunki tras, aut i pulpitu oraz zapis wyników.
- `src/records.ts`: zapis rekordów w grach na punkty.
- `src/controls.ts` i `src/grid.ts`: sterowanie przesunięciem palca i kierunki na planszy.
- `src/language.ts`: języki. Każdy napis podaj w obu: `t({ en: 'Play', pl: 'Graj' })`. Domyślny jest angielski, a język zmienia przełącznik na ekranie tytułowym.
- `src/ui.ts`: wspólne przyciski i linie starego telewizora.
- `src/theme.ts` i `src/links.ts`: kolory, czcionki i adresy linków.
- `public/mascot.svg`: joystick w okularach na stronę.
- `site/`: strona projektu, a w `site/ekrany/` zrzuty ekranów gier (1080 na 2160).
- `android/`: aplikacja na Androida (Capacitor).

## Nowa wersja

1. Zmień numer w `package.json` poleceniem `npm version 1.0.1 --no-git-tag-version`.
2. Dopisz zmiany w sekcji „Co nowego" w `site/index.html`.
3. Wyślij zmiany na `main`. GitHub sam zbuduje APK, utworzy wydanie i opublikuje stronę.

## Aktualizacje na Androidzie

Aplikacja przy starcie sprawdza `aktualizacja/latest.json` na stronie projektu (a gdy domena nie działa, pod adresem davit-futures.github.io) i sama pobiera nową wersję gry. Nie trzeba wtedy instalować APK.

Wyjątkiem są zmiany w części androidowej, na przykład nowa wtyczka Capacitora. Trzeba wtedy zwiększyć `nativeVersion` w `package.json`, a aplikacja pokaże przycisk do pobrania nowego APK.

## Klucz i dane

APK podpisuje klucz z sekretu `ANDROID_KEYSTORE` w ustawieniach repo. Klucza nie wolno dodawać do repo.

Klucze w `localStorage` muszą zaczynać się od `retromultigames`.

Projekt używa [Phaser](https://phaser.io), TypeScript i [Capacitor](https://capacitorjs.com).
