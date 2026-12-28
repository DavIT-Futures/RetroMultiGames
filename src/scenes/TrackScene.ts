import * as Phaser from 'phaser';
import { GAME_NAMES, t } from '../language';
import { paintPortrait, portraitImage } from '../race/carArt';
import { CLASSES, LEVELS } from '../race/classes';
import { MODELS } from '../race/garage';
import { addPanel, cardImage, cupImage } from '../race/hud';
import { AI_LEVELS, DIFFICULTIES, loadOptions, saveOptions } from '../race/options';
import { formatTime, isUnlocked, loadResult } from '../race/results';
import { SCENERY } from '../race/scenery';
import { TERRAINS, tracksIn, type Terrain } from '../race/terrains';
import type { Track } from '../race/tracks';
import { WEATHER_NAMES, WEATHERS, type Weather } from '../race/weather';
import { PIXEL } from '../pixels';
import { fitScreen } from '../screen';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const ROW_WIDTH = 996;
const GAP = 12;
/** Układ ekranu: w pionie wszystko stoi jedno pod drugim, a w poziomie wybór jest z lewej, a trasy z prawej. */
const TALL = { tabsInRow: 5, tab: 108, weathersInRow: 4, weather: 84, menu: ROW_WIDTH };
const WIDE = { tabsInRow: 3, tab: 96, weathersInRow: 2, weather: 84, menu: 660 };
/** Odcień kafelków tras w wybranych warunkach. */
const TINTS: Record<Weather, number> = { clear: 0xffffff, night: 0x6070b4, rain: 0xa8bcd4, storm: 0x6a7ca4 };
/** Trasy stoją w dwóch kolumnach, od lewej do prawej coraz trudniejsze. */
const CARDS_IN_ROW = 2;
const CARD_ROWS = 5;
/** Ciemne pole z opisem trasy zaczyna się za mapą. */
const DETAILS = 0.58;

/** Teren wybrany ostatnio. Po wyścigu gracz wraca do tych samych tras. */
let chosenTerrain = TERRAINS[0]!;

/** Wybór trasy wyścigu: na górze tereny, a pod nimi trasy z trudnością, rekordami i autami do wygrania. */
export class TrackScene extends Phaser.Scene {
  constructor() {
    super('raceTracks');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const layout = isWide ? WIDE : TALL;
    const { weather, difficulty } = loadOptions();
    const top = isWide ? 30 : 40 + (height - 1920) * 0.2;
    const left = isWide ? 40 : (width - ROW_WIDTH) / 2;
    const middle = left + layout.menu / 2;
    addPanel(this);
    this.add
      .text(middle, top, t(GAME_NAMES.race), { fontFamily: TITLE_FONT, fontSize: 72, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);
    const unlocked = MODELS.filter(isUnlocked).length;
    const advice = t({ en: 'Win tracks to get cars.', pl: 'Wygrywaj trasy i auta.' });
    const count = t({ en: `You have ${unlocked} of ${MODELS.length}`, pl: `Masz ${unlocked} z ${MODELS.length} aut` });
    this.add.text(middle, top + 88, isWide ? count : `${advice} ${count}`, { fontFamily: TEXT_FONT, fontSize: 50, color: COLORS.accent }).setOrigin(0.5, 0);

    /** Rozkłada przyciski w równych rzędach i oddaje dolny brzeg ostatniego. */
    const spread = <T>(items: readonly T[], from: number, inRow: number, rowHeight: number, add: (item: T, x: number, y: number, width: number) => void): number => {
      items.forEach((item, i) => {
        const row = Math.floor(i / inRow);
        const itemWidth = (layout.menu + GAP) / Math.min(inRow, items.length - row * inRow) - GAP;
        add(item, left + (i % inRow) * (itemWidth + GAP) + itemWidth / 2, from + row * (rowHeight + GAP) + rowHeight / 2, itemWidth);
      });
      return from + Math.ceil(items.length / inRow) * (rowHeight + GAP);
    };
    const tabsEnd = spread(TERRAINS, top + (isWide ? 150 : 158), layout.tabsInRow, layout.tab, (terrain, x, y, tabWidth) => this.addTab(terrain, x, y, tabWidth, layout.tab));
    const menuEnd = spread(WEATHERS, tabsEnd + (isWide ? 12 : 6), layout.weathersInRow, layout.weather, (id, x, y, buttonWidth) =>
      addButton(this, {
        x,
        y,
        width: buttonWidth,
        height: layout.weather,
        fontSize: 54,
        label: t(WEATHER_NAMES[id]),
        highlighted: id === weather,
        onPress: () => {
          saveOptions({ weather: id });
          this.scene.restart();
        },
      }),
    );

    const from = isWide ? 30 : menuEnd + 8;
    const cardsLeft = isWide ? left + layout.menu + 30 : left;
    const cardsWidth = isWide ? width - cardsLeft - 40 : ROW_WIDTH;
    const rowHeight = Math.min(320, (height - (isWide ? 18 : 184) - from) / CARD_ROWS);
    const cardWidth = 2 * PIXEL * Math.floor(((cardsWidth + GAP) / CARDS_IN_ROW - GAP) / (2 * PIXEL));
    const cardHeight = 2 * PIXEL * Math.floor((rowHeight - GAP) / (2 * PIXEL));
    tracksIn(chosenTerrain).forEach((track, i) => {
      const [row, column] = [Math.floor(i / CARDS_IN_ROW), i % CARDS_IN_ROW];
      this.addCard(track, weather, cardsLeft + column * (cardWidth + GAP) + cardWidth / 2, from + row * rowHeight + cardHeight / 2, cardWidth, cardHeight);
    });

    // Dotknięcie przełącza poziom AI na następny.
    const back = () => this.scene.start('raceMode');
    const nextLevel = () => {
      saveOptions({ difficulty: DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + 1) % DIFFICULTIES.length] });
      this.scene.restart();
    };
    const level = t(AI_LEVELS[difficulty].name);
    const y = height - (isWide ? 90 : 104);
    addButton(this, isWide ? { x: middle - 215, y, width: 230, height: 112, label: t({ en: 'Back', pl: 'Wróć' }), onPress: back } : { x: middle - 313, y, width: 370, label: t({ en: 'Back', pl: 'Wróć' }), onPress: back });
    addButton(this, isWide ? { x: middle + 121, y, width: 418, height: 112, label: `AI: ${level}`, onPress: nextLevel } : { x: middle + 191, y, width: 614, label: `${t({ en: 'AI level', pl: 'Poziom AI' })}: ${level}`, onPress: nextLevel });
    onResize(this, () => this.scene.restart());
  }

  /** Zakładka terenu z liczbą wygranych tras. Kolorowy pas u dołu ma barwę ziemi. */
  private addTab(terrain: Terrain, x: number, y: number, width: number, height: number): void {
    const isChosen = terrain === chosenTerrain;
    const tracks = tracksIn(terrain);
    const won = tracks.filter(({ id }) => loadResult(id).wins > 0).length;
    const [r, g, b] = SCENERY[terrain.themes[0]!].ground[12]!;
    const [w, h] = [width, height];
    const frame = this.add
      .graphics()
      .fillStyle(isChosen ? COLORS.stripes[4]! : COLORS.buttonBorder)
      .fillRect(-w / 2 + 6, -h / 2, w - 12, h)
      .fillRect(-w / 2, -h / 2 + 6, w, h - 12)
      .fillStyle(isChosen ? COLORS.buttonBorder : COLORS.button)
      .fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12)
      .fillStyle(Phaser.Display.Color.GetColor(r, g, b))
      .fillRect(-w / 2 + 6, h / 2 - 18, w - 12, 12);
    const color = isChosen ? COLORS.textOnAccent : COLORS.text;
    const tab = this.add.container(x, y, [
      frame,
      this.add.text(0, -27, t(terrain.name), { fontFamily: TEXT_FONT, fontSize: 42, color }).setOrigin(0.5),
      this.add.text(0, 11, `${won}/${tracks.length}`, { fontFamily: TEXT_FONT, fontSize: 40, color: isChosen ? color : COLORS.accent }).setOrigin(0.5),
    ]);
    tab.setSize(w, h).setInteractive();
    tab.on('pointerup', () => {
      if (isChosen) return;
      chosenTerrain = terrain;
      this.scene.restart();
    });
  }

  private addCard(track: Track, weather: Weather, x: number, y: number, width: number, height: number): void {
    const { wins, best } = loadResult(track.id, weather);
    const [left, right, top, bottom] = [-width / 2, width / 2, -height / 2, height / 2];
    const strip = bottom - 36;
    const details = left + width * DETAILS;
    const { name, color } = CLASSES[track.level];
    const colorText = Phaser.Display.Color.IntegerToColor(color).rgba;
    const box = this.add.graphics().fillStyle(COLORS.floor, 0.72).fillRect(details, top + 4, right - details - 4, height - 72);
    // Poziom trudności: im więcej pełnych kratek, tym trudniej.
    for (const level of LEVELS) box.fillStyle(level <= track.level ? color : COLORS.boardLine).fillRect(details + 14 + (level - 1) * 36, top + 58, 28, 18);
    const card = this.add.container(x, y, [
      this.add.image(0, 0, cardImage(this, track, width, height)).setScale(PIXEL).setTint(TINTS[weather]),
      box,
      this.add.text(left + 14, strip, t(track.name), { fontFamily: TEXT_FONT, fontSize: 48, color: COLORS.title }).setOrigin(0, 0.5),
      this.add.text(details + 14, top + 32, t(name), { fontFamily: TEXT_FONT, fontSize: 44, color: colorText }).setOrigin(0, 0.5),
    ]);
    if (best !== null) {
      card.add(this.add.text(right - 14, strip, formatTime(best), { fontFamily: TEXT_FONT, fontSize: 42, color: COLORS.accent }).setOrigin(1, 0.5));
    }
    // Puchar za wygraną albo zarys auta do zdobycia.
    const [center, middle] = [(details + right) / 2, (top + 84 + bottom - 70) / 2];
    if (wins) card.add(this.add.image(center, middle, cupImage(this)).setScale(PIXEL));
    else this.addPrize(card, track, center, middle);

    card.setSize(width, height).setInteractive();
    card.on('pointerdown', () => card.setScale(0.96));
    card.on('pointerout', () => card.setScale(1));
    card.on('pointerup', () => {
      // Działa tylko wtedy, gdy dotknięcie zaczęło się na tym kafelku.
      if (card.scale === 1) return;
      this.scene.start('raceGarage', { trackId: track.id });
    });
  }

  /** Zarys auta do wygrania. Portrety powstają po kolei, żeby ekran otwierał się od razu. */
  private addPrize(card: Phaser.GameObjects.Container, track: Track, x: number, y: number): void {
    const model = MODELS.find(({ prize }) => prize === track.id);
    if (!model) return;
    const show = () => {
      paintPortrait(this, model);
      const image = this.add.image(x, y, portraitImage(model)).setScale(PIXEL * 0.6).setTint(0x1a1440);
      const mark = this.add
        .text(x, y, '?', { fontFamily: TITLE_FONT, fontSize: 48, color: COLORS.accent })
        .setOrigin(0.5)
        .setShadow(4, 4, '#0b0814', 0);
      card.add([image, mark]);
    };
    if (this.textures.exists(portraitImage(model))) show();
    else this.time.delayedCall(40 + MODELS.indexOf(model) * 20, show);
  }
}
