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
import { canSnow, type Track } from '../race/tracks';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS } from '../race/ui';
import { conditionsOf, WEATHER_NAMES, type Weather } from '../race/weather';
import { fitScreen } from '../screen';
import { COLORS } from '../theme';
import { onResize } from '../ui';

const ROW_WIDTH = 996;
const GAP = 12;
/** Układ ekranu: w pionie wszystko stoi jedno pod drugim, a w poziomie wybór jest z lewej, a trasy z prawej. */
const TALL = { tabsInRow: 6, tab: 104, weather: 88, menu: ROW_WIDTH };
const WIDE = { tabsInRow: 3, tab: 96, weather: 88, menu: 660 };
/** Odcień kafelków tras w wybranych warunkach. */
const NIGHT_TINT = 0x6070b4;
const TINTS: Record<Weather, number> = { clear: 0xffffff, rain: 0xa8bcd4, storm: 0x6a7ca4, snow: 0xdce8ff };
/** Trasy stoją w dwóch kolumnach, od lewej do prawej coraz trudniejsze. */
const CARDS_IN_ROW = 2;
const CARD_HEIGHT = { tall: 250, wide: 280 };
/** Ciemne pole z opisem trasy zaczyna się za mapą. */
const DETAILS = 0.58;

/** Ostatnia zakładka: nowe trasy, które odkrywa się bez końca. */
const NEW_TAB = 'new';
const TABS = [...TERRAINS, NEW_TAB] as const;
/** Zakładka wybrana ostatnio. Po wyścigu gracz wraca do tych samych tras. */
let chosenTab: Terrain | typeof NEW_TAB = TERRAINS[0]!;
/** Tyle zamglonych tras jest najmniej za ostatnią odkrytą. */
const FOGGY = 6;
/** O tyle trzeba przesunąć palec, żeby lista się przewijała, a kafelek pod nim nie został wybrany. */
const DRAG = 16;
/** Jak daleko lista jest przewinięta. Po wyścigu gracz wraca w to samo miejsce, a otwarta zakładka zaczyna od siebie. */
let chosenScroll: number | null = null;

/** Przewijana lista tras. Ma własną kamerę, więc kafelki nie wychodzą poza swoje pole. */
interface List {
  camera: Phaser.Cameras.Scene2D.Camera;
  bar: Phaser.GameObjects.Graphics;
  /** Górny brzeg pola na ekranie i jego wysokość. */
  top: number;
  height: number;
  /** Najdalsze przewinięcie. */
  end: number;
  rowHeight: number;
  /** Ile rzędów już powstało. Kolejne powstają dopiero, gdy mają się pokazać. */
  rows: Set<number>;
  addRow: (row: number) => void;
}

/** Wybór trasy: na górze tereny i nowe trasy, a pod nimi trasy z trudnością, rekordami i autami do wygrania. */
export class TrackScene extends Phaser.Scene {
  private list!: List;
  private isDragging = false;
  /** Prędkość listy puszczonej palcem, w pikselach na sekundę. */
  private speed = 0;

  constructor() {
    super('raceTracks');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const layout = isWide ? WIDE : TALL;
    const { night, rain, snow } = loadOptions();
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
    // Dzień wyklucza noc, a burza zwykły deszcz. Resztę można łączyć. Na pustyni śnieg nie pada.
    const times = [
      { label: t({ en: 'Day', pl: 'Dzień' }), isOn: !night, onPress: () => this.change({ night: false }) },
      { label: t({ en: 'Night', pl: 'Noc' }), isOn: night, onPress: () => this.change({ night: true }) },
    ];
    const hasSnow = chosenTab === NEW_TAB || tracksIn(chosenTab).some(canSnow);
    const skies = [
      ...(['rain', 'storm'] as const).map((id) => ({ label: t(WEATHER_NAMES[id]), isOn: rain === id, onPress: () => this.change({ rain: rain === id ? null : id }) })),
      ...(hasSnow ? [{ label: t(WEATHER_NAMES.snow), isOn: snow, onPress: () => this.change({ snow: !snow }) }] : []),
    ];
    const addSwitch = ({ label, isOn, onPress }: (typeof times)[number], x: number, y: number, buttonWidth: number) =>
      addButton(this, { x, y, width: buttonWidth, height: layout.weather, fontSize: 46, label, highlighted: isOn, onPress });
    const rows = isWide ? [times, skies] : [[...times, ...skies]];
    let menuEnd = tabsEnd + 6;
    for (const row of rows) menuEnd = spread(row, menuEnd, row.length, layout.weather, addSwitch);

    const from = isWide ? 20 : Math.round(menuEnd) + 4;
    const cardsLeft = Math.round(isWide ? left + layout.menu + 30 : left);
    // W poziomie z prawej zostaje miejsce na krzyżyk.
    const cardsWidth = isWide ? width - cardsLeft - 124 : ROW_WIDTH;
    this.addMenu(isWide, left, layout.menu, height);
    this.addList(cardsLeft, from, cardsWidth, Math.round(height - (isWide ? 20 : 178) - from), isWide ? CARD_HEIGHT.wide : CARD_HEIGHT.tall);
    onResize(this, () => this.scene.restart());
  }

  /** Lista tras, którą przewija się palcem albo kółkiem myszy. */
  private addList(left: number, top: number, width: number, height: number, cardHeight: number): void {
    const ids = this.trackIds();
    const known = countNewTracks();
    const cardWidth = 2 * Math.floor(((width + GAP) / CARDS_IN_ROW - GAP) / 2);
    const rowHeight = cardHeight + GAP;
    const bar = this.add.graphics({ x: left + width + 10 });
    const camera = this.cameras.add(left, top, width, height);
    camera.ignore(this.children.list);
    const addRow = (row: number) => {
      ids.slice(row * CARDS_IN_ROW, (row + 1) * CARDS_IN_ROW).forEach((id, column) => {
        const [x, y] = [column * (cardWidth + GAP) + cardWidth / 2, row * rowHeight + cardHeight / 2];
        const card = newTrackNumber(id) <= known ? this.addCard(trackToRace(id, 'single'), x, y, cardWidth, cardHeight) : this.addHidden(id, x, y, cardWidth, cardHeight);
        this.cameras.main.ignore(card);
      });
    };
    const rows = Math.ceil(ids.length / CARDS_IN_ROW);
    this.list = { camera, bar, top, height, end: Math.max(0, rows * rowHeight - GAP - height), rowHeight, rows: new Set(), addRow };
    // Nowe trasy otwierają się na ostatniej odkrytej, z zamglonymi pod nią.
    const newest = chosenTab === NEW_TAB ? (Math.ceil(known / CARDS_IN_ROW) - 2) * rowHeight : 0;
    this.scrollTo(chosenScroll ?? newest);

    this.speed = 0;
    this.isDragging = false;
    let pressed: Phaser.GameObjects.GameObject | null = null;
    let start: number | null = null;
    const isInside = ({ x, y }: Phaser.Input.Pointer) => x >= left && x <= left + width && y >= top && y <= top + height;
    this.input.on('gameobjectdown', (_: Phaser.Input.Pointer, button: Phaser.GameObjects.GameObject) => (pressed = button));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.speed = 0;
      start = isInside(pointer) ? pointer.y : null;
    });
    let [lastY, lastTime] = [0, 0];
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (start === null || !pointer.isDown) return;
      if (!this.isDragging) {
        if (Math.abs(pointer.y - start) < DRAG) return;
        this.isDragging = true;
        // Palec przewija listę, więc puszczenie go nie wybiera już kafelka.
        pressed?.emit('pointerout');
        [lastY, lastTime] = [pointer.y, pointer.event.timeStamp];
        return;
      }
      const moved = lastY - pointer.y;
      const time = Math.max(1, pointer.event.timeStamp - lastTime) / 1000;
      this.speed = this.speed * 0.5 + (moved / time) * 0.5;
      [lastY, lastTime] = [pointer.y, pointer.event.timeStamp];
      this.scrollTo((chosenScroll ?? 0) + moved);
    });
    const release = (pointer: Phaser.Input.Pointer) => {
      // Palec, który przed puszczeniem się zatrzymał, nie rozpędza listy.
      if (!this.isDragging || pointer.event.timeStamp - lastTime > 80) this.speed = 0;
      this.isDragging = false;
      start = null;
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('wheel', (_: Phaser.Input.Pointer, __: unknown, ___: number, by: number) => this.scrollTo((chosenScroll ?? 0) + by));
  }

  override update(_: number, delta: number): void {
    if (this.isDragging || !this.speed) return;
    const seconds = Math.min(delta, 50) / 1000;
    this.scrollTo((chosenScroll ?? 0) + this.speed * seconds);
    this.speed *= Math.exp(-3.2 * seconds);
    if (Math.abs(this.speed) < 20) this.speed = 0;
  }

  private scrollTo(place: number): void {
    const { camera, bar, top, height, end, rowHeight, rows, addRow } = this.list;
    chosenScroll = Phaser.Math.Clamp(place, 0, end);
    camera.setScroll(0, chosenScroll);
    const last = Math.floor((chosenScroll + height) / rowHeight);
    for (let row = Math.floor(chosenScroll / rowHeight); row <= last; row++) {
      if (rows.has(row)) continue;
      rows.add(row);
      addRow(row);
    }
    bar.clear();
    if (!end) return;
    const size = (height * height) / (height + end);
    bar.fillStyle(0xc4c0ec, 0.18).fillRoundedRect(0, top, 8, height, 4);
    bar.fillStyle(0x5cf0d8, 0.9).fillRoundedRect(0, top + ((height - size) * chosenScroll) / end, 8, size, 4);
  }

  /** Trasy na liście. Na końcu są nowe, które dopiero czekają na odkrycie, tyle, żeby ostatni rząd był pełny. */
  private trackIds(): Track['id'][] {
    const known = countNewTracks();
    const hidden = Array.from({ length: FOGGY + (chosenTab === NEW_TAB ? known % CARDS_IN_ROW : 0) }, (_, i) => newTrackId(known + i + 1));
    if (chosenTab !== NEW_TAB) return [...tracksIn(chosenTab).map(({ id }) => id), ...hidden];
    return [...Array.from({ length: known }, (_, i) => newTrackId(i + 1)), ...hidden];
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

  /** Dolny rząd: powrót i poziom AI, który zmienia się po dotknięciu. */
  private addMenu(isWide: boolean, left: number, width: number, height: number): void {
    const { difficulty } = loadOptions();
    const y = height - (isWide ? 86 : 104);
    const items = [
      { share: 0.8, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') },
      { share: 1, label: `AI: ${t(AI_LEVELS[difficulty].name)}`, onPress: () => this.change({ difficulty: DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + 1) % DIFFICULTIES.length] }) },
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

  /** Nowa trasa, jeszcze nieznana: jej kształt i okolica ledwo prześwitują przez mgłę. Na liście terenu prowadzi do nowych tras. */
  private addHidden(id: Track['id'], x: number, y: number, width: number, height: number): Phaser.GameObjects.Container {
    const card = this.add.container(x, y, [
      addCardImage(this, id, width, height, () => newTrack(newTrackNumber(id))),
      this.add.image(0, 0, fogImage(this, width, height)),
      addTitle(this, 0, 0, '?', 130, 'silver').setAlpha(0.9),
    ]);
    if (chosenTab === NEW_TAB) return card;
    return pressable(card.setSize(width, height), () => this.openTab(NEW_TAB));
  }

  private openTab(tab: typeof chosenTab): void {
    chosenTab = tab;
    chosenScroll = null;
    this.scene.restart();
  }

  private addCard(track: Track, x: number, y: number, width: number, height: number): Phaser.GameObjects.Container {
    const { weather = 'clear' } = track;
    const { best } = loadResult(track.id, conditionsOf(track));
    const { wins } = loadResult(track.id);
    const [left, right, top, bottom] = [-width / 2, width / 2, -height / 2, height / 2];
    const strip = bottom - 38;
    const details = left + width * DETAILS;
    const { name, color } = CLASSES[track.level];
    const image = addCardImage(this, track.id, width, height, () => track).setTint(track.isNight ? NIGHT_TINT : TINTS[weather]);
    const words = fitText(addLabel(this, left + 18, strip, t(track.name), 46, TEXT_COLORS.plain).setOrigin(0, 0.5), width * (best === null ? 0.9 : 0.6));
    const card = this.add.container(x, y, [image, words]).setSize(width, height);
    const box = this.add
      .graphics()
      .fillStyle(COLORS.floor, 0.72)
      .fillRoundedRect(details, top + 10, right - details - 10, height - 84, 14);
    // Poziom trudności: im więcej pełnych kratek, tym trudniej.
    for (const level of LEVELS) box.fillStyle(level <= track.level ? color : COLORS.boardLine, level <= track.level ? 1 : 0.5).fillRoundedRect(details + 16 + (level - 1) * 34, top + 60, 27, 14, 5);
    card.add([box, addLabel(this, details + 16, top + 36, t(name), 40, Phaser.Display.Color.IntegerToColor(color).rgba).setOrigin(0, 0.5)]);
    const room = right - details - 40;
    card.add(fitText(addLabel(this, details + 16, top + 94, surfaceName(track), 34, TEXT_COLORS.plain).setOrigin(0, 0.5), room));
    if (best !== null) card.add(addLabel(this, right - 18, strip, formatTime(best), 42, TEXT_COLORS.accent).setOrigin(1, 0.5));
    // Puchar za wygraną albo zarys auta do zdobycia.
    const from = top + 114;
    const [center, middle] = [(details + right) / 2 - 5, (from + bottom - 76) / 2];
    const size = bottom - 76 - from;
    if (wins) card.add(this.add.image(center, middle, cupImage(this)).setScale(Math.min(0.46, size / 190)));
    else this.addPrize(card, track, center, middle, Math.min(0.62, size / 90));
    return pressable(card, () => this.scene.start('raceGarage', { trackId: track.id, mode: 'single' }));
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
