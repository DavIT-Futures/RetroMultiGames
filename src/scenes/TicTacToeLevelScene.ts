import * as Phaser from 'phaser';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { LEVELS } from '../ticTacToe/computer';
import { loadScore } from '../ticTacToe/records';
import { addButton, addScanlines, onResize } from '../ui';

const BUTTON_HEIGHT = 210;
const BUTTON_STEP = 250;

/** Wybór poziomu trudności w kółku i krzyżyku, razem z dotychczasowymi wynikami. */
export class TicTacToeLevelScene extends Phaser.Scene {
  constructor() {
    super('ticTacToeLevel');
  }

  create(): void {
    const { width, height } = this.scale;
    const top = height * 0.07;
    ['Kółko', 'i krzyżyk'].forEach((line, i) => {
      this.add
        .text(width / 2, top + i * 130, line, { fontFamily: TITLE_FONT, fontSize: 96, color: COLORS.title })
        .setOrigin(0.5, 0)
        .setShadow(6, 6, COLORS.titleShadow, 0);
    });
    this.add
      .text(width / 2, top + 290, 'Wybierz poziom', { fontFamily: TEXT_FONT, fontSize: 80, color: COLORS.accent })
      .setOrigin(0.5, 0);

    // Przyciski na środku miejsca między nagłówkiem a powrotem do menu.
    const middle = (top + 400 + height - 230) / 2;
    LEVELS.forEach(({ id, name }, i) => {
      const { wins, draws, losses } = loadScore(id);
      addButton(this, {
        x: width / 2,
        y: middle + (i - (LEVELS.length - 1) / 2) * BUTTON_STEP,
        width: 900,
        height: BUTTON_HEIGHT,
        label: name,
        details: `Wygrane ${wins}  Remisy ${draws}  Porażki ${losses}`,
        onPress: () => this.scene.start('ticTacToe', { level: id }),
      });
    });

    addButton(this, {
      x: width / 2,
      y: height - 150,
      width: 460,
      label: 'Menu',
      onPress: () => this.scene.start('title'),
    });
    addScanlines(this);
    onResize(this, () => this.scene.restart());
  }
}
