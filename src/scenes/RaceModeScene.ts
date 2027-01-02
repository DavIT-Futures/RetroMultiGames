import * as Phaser from 'phaser';
import { COMMON, GAME_NAMES, t } from '../language';
import { paintPortrait, portraitImage } from '../race/carArt';
import { CHAMPIONSHIPS, chosenCar, cupFor, isChampionshipOpen, isUnderway, METALS } from '../race/championship';
import { MODELS } from '../race/garage';
import { addPanel, cupImage } from '../race/hud';
import { countNewTracks, MODE_NAMES, type Mode } from '../race/modes';
import { isUnlocked } from '../race/results';
import { TRACKS } from '../race/tracks';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS } from '../race/ui';
import { fitScreen } from '../screen';
import { onResize } from '../ui';

/** Wybór trybu: pojedynczy wyścig albo mistrzostwa. */
export class RaceModeScene extends Phaser.Scene {
  constructor() {
    super('raceMode');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    addPanel(this);
    const top = isWide ? 110 : 150 + (height - 1920) * 0.2;
    addTitle(this, width / 2, top, t(GAME_NAMES.race).replace('\n', ' '), 150);

    const from = top + 110;
    const to = height - 200;
    const gap = 28;
    // W pionie kafelki stoją jeden pod drugim, a w poziomie obok siebie.
    const [cardWidth, cardHeight] = isWide ? [Math.min(820, (width - 120 - gap) / 2), Math.min(640, to - from)] : [960, Math.min(620, (to - from - gap) / 2)];
    const modes: Mode[] = ['single', 'cup'];
    modes.forEach((mode, i) => {
      const x = isWide ? width / 2 + (i - 0.5) * (cardWidth + gap) : width / 2;
      const y = isWide ? (from + to) / 2 : (from + to) / 2 + (i - 0.5) * (cardHeight + gap);
      this.addCard(mode, x, y, cardWidth, cardHeight, isWide);
    });

    addButton(this, { x: width / 2 - 250, y: height - 104, width: 480, label: t(COMMON.otherGames), onPress: () => this.scene.start('title') });
    addButton(this, { x: width / 2 + 250, y: height - 104, width: 480, label: t({ en: 'Options', pl: 'Opcje' }), onPress: () => this.scene.start('raceOptions') });
    onResize(this, () => this.scene.restart());
  }

  private addCard(mode: Mode, x: number, y: number, width: number, height: number, isWide: boolean): void {
    const [about, state] = this.describe(mode);
    const picture = this.picture(mode);
    // W pionie obrazek jest z lewej, a w poziomie nad napisami.
    const [imageX, imageY] = isWide ? [0, -height * 0.2] : [-width * 0.3, 0];
    const [textX, middle] = isWide ? [0, height * 0.17] : [width * 0.18, -height * 0.02];
    const room = isWide ? width - 48 : width * 0.58;
    const step = isWide ? height * 0.13 : height * 0.24;
    const image = this.add.image(imageX, imageY, picture);
    image.setScale(Math.min((isWide ? width * 0.72 : width * 0.32) / image.width, (height * (isWide ? 0.44 : 0.72)) / image.height));
    const card = this.add.container(x, y, [
      addPlate(this, 0, 0, width, height, 'plain'),
      image,
      fitText(addTitle(this, textX, middle - step, t(MODE_NAMES[mode]), 84, 'teal'), room),
      fitText(addLabel(this, textX, middle + step * 0.12, about, 48), room),
      fitText(addLabel(this, textX, middle + step * 1.05, state, 46, TEXT_COLORS.accent), room),
    ]);
    card.setSize(width, height);
    pressable(card, () => (this.scene.start(mode === 'cup' ? 'raceCups' : 'raceTracks')));
  }

  private picture(mode: Mode): string {
    if (mode === 'cup') return cupImage(this);
    const model = chosenCar(mode);
    paintPortrait(this, model);
    return portraitImage(model);
  }

  /** Na czym polega tryb i co gracz już w nim ma. */
  private describe(mode: Mode): [string, string] {
    if (mode === 'single') {
      const [tracks, cars] = [TRACKS.length + countNewTracks(), MODELS.filter(isUnlocked).length];
      return [
        t({ en: 'New tracks to discover, without end', pl: 'Nowe trasy do odkrywania, bez końca' }),
        t({ en: `Tracks: ${tracks}. Cars: ${cars} of ${MODELS.length}`, pl: `Trasy: ${tracks}. Auta: ${cars} z ${MODELS.length}` }),
      ];
    }
    const about = t({ en: `${CHAMPIONSHIPS.length} championships, from highways to alleys`, pl: `${CHAMPIONSHIPS.length} mistrzostw, od autostrad po uliczki` });
    const cups = CHAMPIONSHIPS.map(cupFor);
    const [gold, silver, bronze] = METALS.map((metal) => cups.filter((cup) => cup === metal).length);
    if (gold || silver || bronze) return [about, t({ en: `Cups: ${gold} gold, ${silver} silver, ${bronze} bronze`, pl: `Puchary: złote ${gold}, srebrne ${silver}, brązowe ${bronze}` })];
    const next = CHAMPIONSHIPS.find(isUnderway) ?? CHAMPIONSHIPS.filter(isChampionshipOpen).at(-1)!;
    return [about, t({ en: `Now: ${next.name.en}`, pl: `Teraz: ${next.name.pl}` })];
  }
}
