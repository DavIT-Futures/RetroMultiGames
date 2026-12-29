import * as Phaser from 'phaser';
import { t } from '../language';
import { paintPortrait, portraitImage } from '../race/carArt';
import { CLASSES, LEVELS } from '../race/classes';
import { MODELS } from '../race/garage';
import { addCardImage, addPanel, cupImage, fogImage } from '../race/hud';
import { surfaceName } from '../race/conditions';
import { countNewTracks, MODE_NAMES, trackToRace } from '../race/modes';
import { newTrack, newTrackId, newTrackNumber } from '../race/newTracks';
import { AI_LEVELS, DIFFICULTIES, loadOptions, saveOptions } from '../race/options';
import { countWonNewTracks, formatTime, isUnlocked, loadResult } from '../race/results';
import { SCENERY } from '../race/scenery';
import { TERRAINS, tracksIn, type Terrain } from '../race/terrains';
import type { Track } from '../race/tracks';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS } from '../race/ui';
import { WEATHER_NAMES, WEATHERS, type Weather } from '../race/weather';
import { fitScreen } from '../screen';
import { COLORS } from '../theme';
import { onResize } from '../ui';

const ROW_WIDTH = 996;
const GAP = 12;
/** Układ ekranu: w pionie wszystko stoi jedno pod drugim, a w poziomie wybór jest z lewej, a trasy z prawej. */
const TALL = { tabsInRow: 6, tab: 104, weathersInRow: 4, weather: 88, menu: ROW_WIDTH };
const WIDE = { tabsInRow: 3, tab: 96, weathersInRow: 2, weather: 88, menu: 660 };
/** Odcień kafelków tras w wybranych warunkach. */
const TINTS: Record<Weather, number> = { clear: 0xffffff, night: 0x6070b4, rain: 0xa8bcd4, storm: 0x6a7ca4 };
/** Trasy stoją w dwóch kolumnach, od lewej do prawej coraz trudniejsze. */
const CARDS_IN_ROW = 2;
const CARD_ROWS = 5;
/** Ciemne pole z opisem trasy zaczyna się za mapą. */
const DETAILS = 0.58;

/** Wysokość rzędu zamglonych kafelków pod trasami terenu. */
const STRIP = 100;
const PAGE = CARDS_IN_ROW * CARD_ROWS;

/** Ostatnia zakładka: nowe trasy, które odkrywa się bez końca. */
const NEW_TAB = 'new';
const TABS = [...TERRAINS, NEW_TAB] as const;
/** Zakładka wybrana ostatnio. Po wyścigu gracz wraca do tych samych tras. */
let chosenTab: Terrain | typeof NEW_TAB = TERRAINS[0]!;
/** Tyle zamglonych tras widać najmniej za ostatnią odkrytą. */
const FOGGY = 3;
/** Strona nowych tras, a bez wyboru ostatnia. */
let chosenPage: number | null = null;

/** Wybór trasy: na górze tereny i nowe trasy, a pod nimi trasy z trudnością, rekordami i autami do wygrania. */
export class TrackScene extends Phaser.Scene {
  constructor() {
    super('raceTracks');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const layout = isWide ? WIDE : TALL;
    const { weather } = loadOptions();
    const top = isWide ? 30 : 40 + (height - 1920) * 0.2;
    const left = isWide ? 40 : (width - ROW_WIDTH) / 2;
    const middle = left + layout.menu / 2;
    addPanel(this);
    addTitle(this, middle, top + 42, t(MODE_NAMES.single), 88);
    fitText(addLabel(this, middle, top + 122, this.advice(), 46, TEXT_COLORS.accent), layout.menu);

    /** Rozkłada przyciski w równych rzędach i oddaje dolny brzeg ostatniego. */
    const spread = <T>(items: readonly T[], from: number, inRow: number, rowHeight: number, add: (item: T, x: number, y: number, width: number) => void): number => {
      items.forEach((item, i) => {
        const row = Math.floor(i / inRow);
        const itemWidth = (layout.menu + GAP) / Math.min(inRow, items.length - row * inRow) - GAP;
        add(item, left + (i % inRow) * (itemWidth + GAP) + itemWidth / 2, from + row * (rowHeight + GAP) + rowHeight / 2, itemWidth);
      });
      return from + Math.ceil(items.length / inRow) * (rowHeight + GAP);
    };
    const tabsEnd = spread(TABS, top + (isWide ? 158 : 166), layout.tabsInRow, layout.tab, (tab, x, y, tabWidth) => this.addTab(tab, x, y, tabWidth, layout.tab));
    const menuEnd = spread(WEATHERS, tabsEnd + 6, layout.weathersInRow, layout.weather, (id, x, y, buttonWidth) =>
          addButton(this, {
            x,
            y,
            width: buttonWidth,
            height: layout.weather,
            fontSize: 46,
            label: t(WEATHER_NAMES[id]),
            highlighted: id === weather,
            onPress: () => this.change({ weather: id }),
          }),
        );

    const from = isWide ? 30 : menuEnd + 8;
    const cardsLeft = isWide ? left + layout.menu + 30 : left;
    const cardsWidth = isWide ? width - cardsLeft - 40 : ROW_WIDTH;
    // Pod każdym terenem widać we mgle, że to jeszcze nie wszystkie trasy.
    const hasStrip = chosenTab !== NEW_TAB;
    const rowHeight = Math.min(340, (height - (isWide ? 18 : 184) - from - (hasStrip ? STRIP : 0)) / CARD_ROWS);
    const cardWidth = 2 * Math.floor(((cardsWidth + GAP) / CARDS_IN_ROW - GAP) / 2);
    const cardHeight = 2 * Math.floor((rowHeight - GAP) / 2);
    this.trackIds().forEach((id, i) => {
      const [row, column] = [Math.floor(i / CARDS_IN_ROW), i % CARDS_IN_ROW];
      const [x, y] = [cardsLeft + column * (cardWidth + GAP) + cardWidth / 2, from + row * rowHeight + cardHeight / 2];
      if (newTrackNumber(id) <= countNewTracks()) this.addCard(trackToRace(id, 'single'), x, y, cardWidth, cardHeight);
      else this.addHidden(id, x, y, cardWidth, cardHeight);
    });
    if (hasStrip) this.addFoggyStrip(cardsLeft, from + CARD_ROWS * rowHeight, cardsWidth, STRIP - GAP);
    this.addMenu(isWide, left, layout.menu, height);
    onResize(this, () => this.scene.restart());
  }

  /** Trasy na ekranie, także nowe, które dopiero czekają na odkrycie. */
  private trackIds(): Track['id'][] {
    if (chosenTab !== NEW_TAB) return tracksIn(chosenTab).map(({ id }) => id);
    const from = this.page() * PAGE;
    return Array.from({ length: PAGE }, (_, i) => newTrackId(from + i + 1));
  }

  private pages(): number {
    return chosenTab === NEW_TAB ? Math.ceil((countNewTracks() + FOGGY) / PAGE) : 1;
  }

  private page(): number {
    return Math.min(chosenPage ?? Infinity, this.pages() - 1);
  }

  private advice(): string {
    if (chosenTab === NEW_TAB) return t({ en: 'Each win discovers a new track. No end!', pl: 'Każda wygrana odkrywa nową trasę. Bez końca!' });
    const cars = MODELS.filter(isUnlocked).length;
    return t({ en: `Win tracks to get cars. You have ${cars} of ${MODELS.length}`, pl: `Wygrywaj trasy i auta. Masz ${cars} z ${MODELS.length}` });
  }

  private change(changes: Parameters<typeof saveOptions>[0]): void {
    saveOptions(changes);
    this.scene.restart();
  }

  /** Dolny rząd: powrót, poziom AI, który zmienia się po dotknięciu, i strony nowych tras. */
  private addMenu(isWide: boolean, left: number, width: number, height: number): void {
    const { difficulty } = loadOptions();
    const y = height - (isWide ? 86 : 104);
    const turn = (by: number) => () => {
      chosenPage = (this.page() + by + this.pages()) % this.pages();
      this.scene.restart();
    };
    const items = [
      { share: 0.8, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') },
      { share: 1, label: `AI: ${t(AI_LEVELS[difficulty].name)}`, onPress: () => this.change({ difficulty: DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + 1) % DIFFICULTIES.length] }) },
      ...(this.pages() > 1
        ? [
            { share: 0.35, label: '‹', onPress: turn(-1) },
            { share: 0.35, label: '›', onPress: turn(1) },
          ]
        : []),
    ];
    const whole = items.reduce((sum, { share }) => sum + share, 0);
    let x = left;
    for (const { share, label, onPress } of items) {
      const itemWidth = ((width - GAP * (items.length - 1)) * share) / whole;
      addButton(this, { x: x + itemWidth / 2, y, width: itemWidth, height: 112, fontSize: isWide ? 48 : 54, label, onPress });
      x += itemWidth + GAP;
    }
  }

  /** Zakładka terenu z liczbą wygranych tras. Kolorowy pas u dołu ma barwę ziemi. */
  private addTab(choice: (typeof TABS)[number], x: number, y: number, width: number, height: number): void {
    const isNew = choice === NEW_TAB;
    const isChosen = choice === chosenTab;
    const [r, g, b] = isNew ? [92, 240, 216] : SCENERY[choice.themes[0]!].ground[12]!;
    const tracks = isNew ? [] : tracksIn(choice);
    const state = isNew ? `${countWonNewTracks()}/∞` : `${tracks.filter(({ id }) => loadResult(id).wins > 0).length}/${tracks.length}`;
    const tab = this.add.container(x, y, [
      addPlate(this, 0, 0, width, height, isChosen ? 'bright' : 'plain'),
      this.add
        .graphics()
        .fillStyle(Phaser.Display.Color.GetColor(r, g, b))
        .fillRoundedRect(-width / 2 + 22, height / 2 - 19, width - 44, 8, 4),
      fitText(addLabel(this, 0, -22, isNew ? t({ en: 'New', pl: 'Nowe' }) : t(choice.name), 42, isChosen ? TEXT_COLORS.dark : TEXT_COLORS.plain), width - 22),
      fitText(addLabel(this, 0, 14, state, 34, isChosen ? TEXT_COLORS.dark : TEXT_COLORS.accent), width - 22),
    ]);
    tab.setSize(width, height);
    pressable(tab, () => {
      if (!isChosen) this.openTab(choice);
    });
  }

  /** Nowa trasa, jeszcze nieznana: jej kształt i okolica ledwo prześwitują przez mgłę. */
  private addHidden(id: Track['id'], x: number, y: number, width: number, height: number): void {
    this.add.container(x, y, [
      addCardImage(this, id, width, height, () => newTrack(newTrackNumber(id))),
      this.add.image(0, 0, fogImage(this, width, height)),
      addTitle(this, 0, 0, '?', Math.min(120, height * 0.6), 'silver').setAlpha(0.9),
    ]);
  }

  /** Rząd zamglonych kafelków. Prowadzi do nowych tras. */
  private addFoggyStrip(left: number, top: number, width: number, height: number): void {
    const COUNT = 4;
    const cardWidth = Math.floor((width + GAP) / COUNT - GAP);
    for (let i = 0; i < COUNT; i++) {
      const card = this.add.container(left + i * (cardWidth + GAP) + cardWidth / 2, top + height / 2, [
        this.add.image(0, 0, fogImage(this, cardWidth, height)),
        addTitle(this, 0, 0, '?', 62, 'silver').setAlpha(0.9),
      ]);
      card.setSize(cardWidth, height);
      pressable(card, () => this.openTab(NEW_TAB));
    }
  }

  private openTab(tab: typeof chosenTab): void {
    chosenTab = tab;
    chosenPage = null;
    this.scene.restart();
  }

  private addCard(track: Track, x: number, y: number, width: number, height: number): void {
    const { weather = 'clear' } = track;
    const { best } = loadResult(track.id, weather);
    const { wins } = loadResult(track.id);
    const [left, right, top, bottom] = [-width / 2, width / 2, -height / 2, height / 2];
    const strip = bottom - 38;
    const details = left + width * DETAILS;
    const { name, color } = CLASSES[track.level];
    const image = addCardImage(this, track.id, width, height, () => track).setTint(TINTS[weather]);
    const words = fitText(addLabel(this, left + 18, strip, t(track.name), 46, TEXT_COLORS.plain).setOrigin(0, 0.5), width * (best === null && height > 200 ? 0.9 : 0.6));
    const card = this.add.container(x, y, [image, words]).setSize(width, height);
    const box = this.add
      .graphics()
      .fillStyle(COLORS.floor, 0.72)
      .fillRoundedRect(details, top + 10, right - details - 10, height - 84, 14);
    // Poziom trudności: im więcej pełnych kratek, tym trudniej.
    for (const level of LEVELS) box.fillStyle(level <= track.level ? color : COLORS.boardLine, level <= track.level ? 1 : 0.5).fillRoundedRect(details + 16 + (level - 1) * 34, top + 60, 27, 14, 5);
    card.add([box, addLabel(this, details + 16, top + 36, t(name), 40, Phaser.Display.Color.IntegerToColor(color).rgba).setOrigin(0, 0.5)]);
    // Na niskich kafelkach nawierzchnia mieści się tylko na dole, tam gdzie później stoi rekord.
    const isTall = height > 200;
    const about = isTall ? surfaceName(track) : '';
    const room = right - details - 40;
    if (about) card.add(fitText(addLabel(this, details + 16, top + 94, about, 34, TEXT_COLORS.plain).setOrigin(0, 0.5), room));
    const note = best !== null ? formatTime(best) : isTall ? '' : surfaceName(track);
    if (note) card.add(addLabel(this, right - 18, strip, note, 42, best === null ? TEXT_COLORS.soft : TEXT_COLORS.accent).setOrigin(1, 0.5));
    // Puchar za wygraną albo zarys auta do zdobycia.
    // Na niskim kafelku puchar stoi obok kratek trudności, a nie pod nimi.
    const from = top + (isTall ? 114 : 14);
    const [center, middle] = [isTall ? (details + right) / 2 - 5 : right - 60, (from + bottom - 76) / 2];
    const size = bottom - 76 - from;
    if (wins) card.add(this.add.image(center, middle, cupImage(this)).setScale(Math.min(0.46, size / 190)));
    else this.addPrize(card, track, center, middle, Math.min(0.62, size / 90));
    pressable(card, () => this.scene.start('raceGarage', { trackId: track.id, mode: 'single' }));
  }

  /** Zarys auta do wygrania. Portrety powstają po kolei, żeby ekran otwierał się od razu. */
  private addPrize(card: Phaser.GameObjects.Container, track: Track, x: number, y: number, scale: number): void {
    const model = MODELS.find(({ prize }) => prize === track.id);
    if (!model) return;
    const show = () => {
      paintPortrait(this, model);
      card.add([this.add.image(x, y, portraitImage(model)).setScale(scale).setTint(0x1a1440), addTitle(this, x, y, '?', 56, 'teal')]);
    };
    if (this.textures.exists(portraitImage(model))) show();
    else this.time.delayedCall(40 + MODELS.indexOf(model) * 20, show);
  }
}
