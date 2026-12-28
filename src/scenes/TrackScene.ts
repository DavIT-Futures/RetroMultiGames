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
import { PIXEL } from '../pixels';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const ROW_WIDTH = 996;
const GAP = 12;
/** Zakładki terenów stoją w dwóch rzędach. */
const TABS_IN_ROW = 5;
const TAB_HEIGHT = 112;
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
    const { width, height } = this.scale;
    const top = 50 + (height - 1920) * 0.2;
    addPanel(this);
    this.add
      .text(width / 2, top, t(GAME_NAMES.race), { fontFamily: TITLE_FONT, fontSize: 80, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);
    const unlocked = MODELS.filter(isUnlocked).length;
    this.add
      .text(width / 2, top + 100, t({
        en: `Win tracks to get cars. You have ${unlocked} of ${MODELS.length}`,
        pl: `Wygrywaj trasy i auta. Masz ${unlocked} z ${MODELS.length} aut`,
      }), {
        fontFamily: TEXT_FONT,
        fontSize: 52,
        color: COLORS.accent,
      })
      .setOrigin(0.5, 0);

    const left = (width - ROW_WIDTH) / 2;
    const tabsTop = top + 180;
    TERRAINS.forEach((terrain, i) => {
      const row = Math.floor(i / TABS_IN_ROW);
      const inRow = Math.min(TABS_IN_ROW, TERRAINS.length - row * TABS_IN_ROW);
      const tabWidth = (ROW_WIDTH + GAP) / inRow - GAP;
      this.addTab(terrain, left + (i % TABS_IN_ROW) * (tabWidth + GAP) + tabWidth / 2, tabsTop + row * (TAB_HEIGHT + GAP) + TAB_HEIGHT / 2, tabWidth);
    });

    const from = tabsTop + 2 * (TAB_HEIGHT + GAP) + 12;
    const rowHeight = Math.min(320, (height - 190 - from) / CARD_ROWS);
    const cardWidth = (ROW_WIDTH + GAP) / CARDS_IN_ROW - GAP;
    const cardHeight = 2 * PIXEL * Math.floor((rowHeight - GAP) / (2 * PIXEL));
    tracksIn(chosenTerrain).forEach((track, i) => {
      const [row, column] = [Math.floor(i / CARDS_IN_ROW), i % CARDS_IN_ROW];
      this.addCard(track, left + column * (cardWidth + GAP) + cardWidth / 2, from + row * rowHeight + cardHeight / 2, cardWidth, cardHeight);
    });

    const y = height - 110;
    addButton(this, { x: width / 2 - 313, y, width: 370, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    // Dotknięcie przełącza poziom AI na następny.
    const { difficulty } = loadOptions();
    addButton(this, {
      x: width / 2 + 191,
      y,
      width: 614,
      label: `${t({ en: 'AI level', pl: 'Poziom AI' })}: ${t(AI_LEVELS[difficulty].name)}`,
      onPress: () => {
        saveOptions({ difficulty: DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + 1) % DIFFICULTIES.length] });
        this.scene.restart();
      },
    });
    onResize(this, () => this.scene.restart());
  }

  /** Zakładka terenu z liczbą wygranych tras. Kolorowy pas u dołu ma barwę ziemi. */
  private addTab(terrain: Terrain, x: number, y: number, width: number): void {
    const isChosen = terrain === chosenTerrain;
    const tracks = tracksIn(terrain);
    const won = tracks.filter(({ id }) => loadResult(id).wins > 0).length;
    const [r, g, b] = SCENERY[terrain.themes[0]!].ground[12]!;
    const [w, h] = [width, TAB_HEIGHT];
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

  private addCard(track: Track, x: number, y: number, width: number, height: number): void {
    const { wins, best } = loadResult(track.id);
    const [left, right, top, bottom] = [-width / 2, width / 2, -height / 2, height / 2];
    const strip = bottom - 36;
    const details = left + width * DETAILS;
    const { name, color } = CLASSES[track.level];
    const colorText = Phaser.Display.Color.IntegerToColor(color).rgba;
    const box = this.add.graphics().fillStyle(COLORS.floor, 0.72).fillRect(details, top + 4, right - details - 4, height - 72);
    // Poziom trudności: im więcej pełnych kratek, tym trudniej.
    for (const level of LEVELS) box.fillStyle(level <= track.level ? color : COLORS.boardLine).fillRect(details + 14 + (level - 1) * 36, top + 58, 28, 18);
    const card = this.add.container(x, y, [
      this.add.image(0, 0, cardImage(this, track, width, height)).setScale(PIXEL),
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
