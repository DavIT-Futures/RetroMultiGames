import * as Phaser from 'phaser';
import { t } from '../language';
import { CHAMPIONSHIPS, cupFor, isChampionshipOpen, isUnderway, loadOldTitles, loadSeason, METAL_NAMES, openChampionship, type Championship } from '../race/championship';
import { CLASSES, LEVELS } from '../race/classes';
import { addCardImage, addPanel, cupImage } from '../race/hud';
import { MODE_NAMES } from '../race/modes';
import { TRACKS } from '../race/tracks';
import { addButton, addLabel, addLock, addTitle, fitText, pressable, TEXT_COLORS } from '../race/ui';
import { fitScreen } from '../screen';
import { COLORS } from '../theme';
import { onResize } from '../ui';

const GAP = 18;
/** Ciemne pole z pucharem zaczyna się za mapą. */
const DETAILS = 0.56;

/** Wszystkie mistrzostwa razem z pucharami, od najłatwiejszych. To także półka z trofeami. */
export class CupListScene extends Phaser.Scene {
  constructor() {
    super('raceCups');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const top = isWide ? 20 : 40 + (height - 1920) * 0.2;
    addPanel(this);
    addTitle(this, width / 2, top + 54, t(MODE_NAMES.cup), isWide ? 88 : 104);
    fitText(addLabel(this, width / 2, top + 140, this.summary(), 46, TEXT_COLORS.accent), width - 80);

    const inRow = isWide ? 4 : 2;
    const rows = CHAMPIONSHIPS.length / inRow;
    const from = top + 186;
    const to = height - 178;
    const cardWidth = 2 * Math.floor(Math.min(500, (width - 60 - (inRow - 1) * GAP) / inRow) / 2);
    const cardHeight = 2 * Math.floor(Math.min(420, (to - from - (rows - 1) * GAP) / rows) / 2);
    const first = (from + to) / 2 - ((rows - 1) / 2) * (cardHeight + GAP);
    CHAMPIONSHIPS.forEach((championship, i) => {
      const x = width / 2 + ((i % inRow) - (inRow - 1) / 2) * (cardWidth + GAP);
      this.addCard(championship, x, first + Math.floor(i / inRow) * (cardHeight + GAP), cardWidth, cardHeight);
    });
    addButton(this, { x: width / 2, y: height - (isWide ? 84 : 104), width: 460, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    onResize(this, () => this.scene.restart());
  }

  private summary(): string {
    const cups = CHAMPIONSHIPS.filter(cupFor).length;
    const old = loadOldTitles();
    const before = old ? t({ en: `. Earlier titles: ${old}`, pl: `. Dawne tytuły: ${old}` }) : '';
    if (cups) return `${t({ en: `Cups: ${cups} of ${CHAMPIONSHIPS.length}`, pl: `Puchary: ${cups} z ${CHAMPIONSHIPS.length}` })}${before}`;
    return `${t({ en: 'Finish in the top three to win a cup', pl: 'Puchar jest za pierwsze trzy miejsca' })}${before}`;
  }

  private addCard(championship: Championship, x: number, y: number, width: number, height: number): void {
    const isOpen = isChampionshipOpen(championship);
    const cup = cupFor(championship);
    const { tracks, level, name } = championship;
    const [left, top, bottom] = [-width / 2, -height / 2, height / 2];
    const details = left + width * DETAILS;
    const track = TRACKS.find(({ id }) => id === tracks.at(-1))!;
    const image = addCardImage(this, track.id, width, height, () => track);
    const words = fitText(addLabel(this, left + 18, bottom - 38, t(name), 46, isOpen ? TEXT_COLORS.plain : TEXT_COLORS.soft).setOrigin(0, 0.5), width - 36);
    const card = this.add.container(x, y, [image, words]).setSize(width, height);
    if (!isOpen) {
      image.setTint(0x37325c);
      const before = CHAMPIONSHIPS[CHAMPIONSHIPS.indexOf(championship) - 1]!;
      const hint = t({ en: `First: ${before.name.en}`, pl: `Najpierw: ${before.name.pl}` });
      card.add([addLock(this, 0, -52), fitText(addLabel(this, 0, 34, hint, 38, TEXT_COLORS.soft), width - 40)]);
      return;
    }

    const room = width / 2 - details - 10;
    const center = details + room / 2;
    const box = this.add
      .graphics()
      .fillStyle(COLORS.floor, 0.74)
      .fillRoundedRect(details, top + 10, room, height - 84, 14);
    const step = (room - 24) / LEVELS.length;
    for (const other of LEVELS) box.fillStyle(other <= level ? CLASSES[level].color : COLORS.boardLine, other <= level ? 1 : 0.5).fillRoundedRect(details + 14 + (other - 1) * step, top + 26, step - 6, 13, 5);
    const shelf = height - 84 - 96;
    // Bez pucharu widać tylko jego ciemny zarys.
    const trophy = this.add.image(center, top + 48 + shelf / 2, cupImage(this, cup ?? 'silver')).setScale(Math.min(0.95, shelf / 190));
    if (!cup) trophy.setTint(0x4a4488);
    const state = isUnderway(championship)
      ? t({ en: `Race ${loadSeason(championship).round + 1} of ${tracks.length}`, pl: `Wyścig ${loadSeason(championship).round + 1} z ${tracks.length}` })
      : cup
        ? t(METAL_NAMES[cup])
        : t({ en: `${tracks.length} races`, pl: `${tracks.length} wyścigów` });
    card.add([box, trophy, fitText(addLabel(this, center, bottom - 100, state, 38, TEXT_COLORS.accent), room - 16)]);
    pressable(card, () => {
      openChampionship(championship);
      this.scene.start('raceCup');
    });
  }
}
