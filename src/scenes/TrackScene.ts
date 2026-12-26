import * as Phaser from 'phaser';
import { GAME_NAMES, t } from '../language';
import { paintPortrait, portraitImage } from '../race/carArt';
import { CLASSES, LEVELS } from '../race/classes';
import { MODELS } from '../race/garage';
import { addPanel, cardImage, cupImage } from '../race/hud';
import { formatTime, isUnlocked, loadResult } from '../race/results';
import { TRACKS, type Track } from '../race/tracks';
import { PIXEL } from '../pixels';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const ROW_WIDTH = 996;
const GAP = 12;
/** Pasek z nazwą klasy nad jej trasami. */
const LABEL = 62;

/** Wybór trasy wyścigu, z rekordami i autami do wygrania. */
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
        en: `Win a track to get a car. You have ${unlocked} of ${MODELS.length}`,
        pl: `Wygraj trasę, a dostaniesz auto. Masz ${unlocked} z ${MODELS.length}`,
      }), {
        fontFamily: TEXT_FONT,
        fontSize: 52,
        color: COLORS.accent,
      })
      .setOrigin(0.5, 0);

    // Każda klasa to rząd tras, a nad nim jej nazwa.
    const from = top + 164;
    const rowHeight = Math.min(400, (height - 200 - from) / LEVELS.length);
    const cardHeight = 2 * PIXEL * Math.floor((rowHeight - LABEL - GAP) / (2 * PIXEL));
    const start = (from + height - 200 - rowHeight * LEVELS.length) / 2;
    const left = (width - ROW_WIDTH) / 2;
    LEVELS.forEach((level, row) => {
      const { name, color } = CLASSES[level];
      const y = start + row * rowHeight;
      this.add.graphics().fillStyle(color).fillRect(left, y + 14, 16, 36);
      this.add
        .text(left + 34, y + LABEL / 2, t(name), { fontFamily: TEXT_FONT, fontSize: 56, color: Phaser.Display.Color.IntegerToColor(color).rgba })
        .setOrigin(0, 0.5);
      const tracks = TRACKS.filter((track) => track.level === level);
      const cardWidth = 2 * PIXEL * Math.floor(((ROW_WIDTH + GAP) / tracks.length - GAP) / (2 * PIXEL));
      tracks.forEach((track, i) => this.addCard(track, left + cardWidth / 2 + i * (cardWidth + GAP), y + LABEL + cardHeight / 2, cardWidth, cardHeight));
    });

    addButton(this, { x: width / 2, y: height - 110, width: 460, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    onResize(this, () => this.scene.restart());
  }

  private addCard(track: Track, x: number, y: number, width: number, height: number): void {
    const { wins, best } = loadResult(track.id);
    const [left, bottom] = [-width / 2, height / 2];
    const card = this.add.container(x, y, [
      this.add.image(0, 0, cardImage(this, track, width, height)).setScale(PIXEL),
      this.add.text(left + 16, bottom - 38, t(track.name), { fontFamily: TEXT_FONT, fontSize: 48, color: COLORS.title }).setOrigin(0, 0.5),
    ]);
    if (best !== null) {
      card.add(
        this.add
          .text(-left - 16, bottom - 38, formatTime(best), { fontFamily: TEXT_FONT, fontSize: 48, color: COLORS.accent })
          .setOrigin(1, 0.5),
      );
    }
    const middle = -height / 2 + (height - 68) / 2;
    if (wins) card.add(this.add.image(-left - 74, middle, cupImage(this)).setScale(PIXEL * 1.5));
    else this.addPrize(card, track, -left - 74, middle);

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
      const image = this.add.image(x, y, portraitImage(model)).setScale(PIXEL * 0.75).setTint(0x1a1440);
      const mark = this.add
        .text(x, y, '?', { fontFamily: TITLE_FONT, fontSize: 48, color: COLORS.accent })
        .setOrigin(0.5)
        .setShadow(4, 4, '#0b0814', 0);
      card.add([image, mark]);
    };
    if (this.textures.exists(portraitImage(model))) show();
    else this.time.delayedCall(40 + TRACKS.indexOf(track) * 40, show);
  }
}
