import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { COMMON, t, type Words } from '../language';
import { LEVELS } from '../levels';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS, TITLE_FONT } from '../race/ui';
import { loadScore, type LevelGame } from '../scores';
import { addCaption, onResize } from '../ui';

const BUTTON_WIDTH = 900;
const BUTTON_HEIGHT = 210;
const BUTTON_STEP = 250;

/** Wybór poziomu trudności w grze z komputerem, razem z dotychczasowymi wynikami. */
export class LevelScene extends Phaser.Scene {
  /** Ekran nazywa się jak gra z dopiskiem „Level”. Tytuł może mieć dwie linijki, a pod nim jest zdanie o zasadach. */
  constructor(
    private readonly gameKey: LevelGame,
    private readonly gameName: Words,
    private readonly hint?: Words,
  ) {
    super(`${gameKey}Level`);
  }

  create(): void {
    addNightSky(this);
    const { width, height } = this.scale;
    const top = height * 0.07;
    t(this.gameName).split('\n').forEach((line, i) => addTitle(this, width / 2, top + 50 + i * 130, line, 128));
    if (this.hint) addCaption(this, width / 2, top + 190, t(this.hint), 60);
    addCaption(this, width / 2, top + 330, t({ en: 'Choose a level', pl: 'Wybierz poziom' }), 72, TEXT_COLORS.accent);

    // Przyciski na środku miejsca między nagłówkiem a powrotem do menu.
    const middle = (top + 400 + height - 230) / 2;
    LEVELS.forEach(({ id, name }, i) => {
      const { wins, draws, losses } = loadScore(this.gameKey, id);
      const details = t({
        en: `Wins ${wins}  Draws ${draws}  Losses ${losses}`,
        pl: `Wygrane ${wins}  Remisy ${draws}  Porażki ${losses}`,
      });
      const button = this.add.container(width / 2, middle + (i - (LEVELS.length - 1) / 2) * BUTTON_STEP, [
        addPlate(this, 0, 0, BUTTON_WIDTH, BUTTON_HEIGHT, 'plain'),
        addLabel(this, 0, -36, t(name), 74).setFontFamily(TITLE_FONT),
        fitText(addLabel(this, 0, 48, details, 50, TEXT_COLORS.accent), BUTTON_WIDTH - 60),
      ]);
      pressable(button.setSize(BUTTON_WIDTH, BUTTON_HEIGHT), () => this.scene.start(this.gameKey, { level: id }));
    });

    addButton(this, {
      x: width / 2,
      y: height - 150,
      width: 460,
      label: t(COMMON.menu),
      onPress: () => this.scene.start('title'),
    });
    onResize(this, () => this.scene.restart());
  }
}
