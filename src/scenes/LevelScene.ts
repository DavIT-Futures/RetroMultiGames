import * as Phaser from 'phaser';
import { COMMON, t, type Words } from '../language';
import { LEVELS } from '../levels';
import { loadScore, type LevelGame } from '../scores';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';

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
    const { width, height } = this.scale;
    const top = height * 0.07;
    t(this.gameName).split('\n').forEach((line, i) => {
      this.add
        .text(width / 2, top + i * 130, line, { fontFamily: TITLE_FONT, fontSize: 96, color: COLORS.title })
        .setOrigin(0.5, 0)
        .setShadow(6, 6, COLORS.titleShadow, 0);
    });
    if (this.hint) {
      this.add
        .text(width / 2, top + 150, t(this.hint), { fontFamily: TEXT_FONT, fontSize: 64, color: COLORS.text })
        .setOrigin(0.5, 0);
    }
    this.add
      .text(width / 2, top + 290, t({ en: 'Choose a level', pl: 'Wybierz poziom' }), { fontFamily: TEXT_FONT, fontSize: 80, color: COLORS.accent })
      .setOrigin(0.5, 0);

    // Przyciski na środku miejsca między nagłówkiem a powrotem do menu.
    const middle = (top + 400 + height - 230) / 2;
    LEVELS.forEach(({ id, name }, i) => {
      const { wins, draws, losses } = loadScore(this.gameKey, id);
      addButton(this, {
        x: width / 2,
        y: middle + (i - (LEVELS.length - 1) / 2) * BUTTON_STEP,
        width: 900,
        height: BUTTON_HEIGHT,
        label: t(name),
        details: t({
          en: `Wins ${wins}  Draws ${draws}  Losses ${losses}`,
          pl: `Wygrane ${wins}  Remisy ${draws}  Porażki ${losses}`,
        }),
        onPress: () => this.scene.start(this.gameKey, { level: id }),
      });
    });

    addButton(this, {
      x: width / 2,
      y: height - 150,
      width: 460,
      label: t(COMMON.menu),
      onPress: () => this.scene.start('title'),
    });
    addScanlines(this);
    onResize(this, () => this.scene.restart());
  }
}
