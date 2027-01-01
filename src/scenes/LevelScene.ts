import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { COMMON, t, type Words } from '../language';
import { LEVELS } from '../levels';
import { addButton, addLabel, addPlate, addTitle, fitText, pressable, TEXT_COLORS, TITLE_FONT } from '../race/ui';
import { loadScore, type LevelGame } from '../scores';
import { fitScreen } from '../screen';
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
    /** Dodatkowe ustawienie gry: przycisk obok powrotu do menu, który otwiera podany ekran. */
    private readonly option?: { label: () => string; scene: string },
  ) {
    super(`${gameKey}Level`);
  }

  create(): void {
    const isWide = fitScreen(this, true);
    addNightSky(this);
    const { width, height } = this.scale;
    const top = height * (isWide ? 0.05 : 0.07);
    // W poziomie nazwa mieści się w jednym wierszu, a przyciski stoją po dwa.
    const lines = isWide ? [t(this.gameName).replace('\n', ' ')] : t(this.gameName).split('\n');
    lines.forEach((line, i) => addTitle(this, width / 2, top + 50 + i * 130, line, 128));
    if (this.hint) addCaption(this, width / 2, top + 190, t(this.hint), 60);
    addCaption(this, width / 2, top + (isWide ? (this.hint ? 275 : 220) : 330), t({ en: 'Choose a level', pl: 'Wybierz poziom' }), 72, TEXT_COLORS.accent);

    // Przyciski na środku miejsca między nagłówkiem a powrotem do menu.
    const middle = (top + (isWide ? 370 : 400) + height - 230) / 2;
    LEVELS.forEach(({ id, name }, i) => {
      const { wins, draws, losses } = loadScore(this.gameKey, id);
      const details = t({
        en: `Wins ${wins}  Draws ${draws}  Losses ${losses}`,
        pl: `Wygrane ${wins}  Remisy ${draws}  Porażki ${losses}`,
      });
      const [x, y] = isWide
        ? [width / 2 + ((i % 2) - 0.5) * (BUTTON_WIDTH + 40), middle + (Math.floor(i / 2) - 0.5) * BUTTON_STEP]
        : [width / 2, middle + (i - (LEVELS.length - 1) / 2) * BUTTON_STEP];
      const button = this.add.container(x, y, [
        addPlate(this, 0, 0, BUTTON_WIDTH, BUTTON_HEIGHT, 'plain'),
        addLabel(this, 0, -36, t(name), 74).setFontFamily(TITLE_FONT),
        fitText(addLabel(this, 0, 48, details, 50, TEXT_COLORS.accent), BUTTON_WIDTH - 60),
      ]);
      pressable(button.setSize(BUTTON_WIDTH, BUTTON_HEIGHT), () => this.scene.start(this.gameKey, { level: id }));
    });

    const { option } = this;
    const y = height - (isWide ? 95 : 150);
    if (option) addButton(this, { x: width / 2 + 195, y, width: 560, label: option.label(), onPress: () => this.scene.start(option.scene) });
    addButton(this, {
      x: option ? width / 2 - 290 : width / 2,
      y,
      width: option ? 370 : 460,
      label: t(COMMON.menu),
      onPress: () => this.scene.start('title'),
    });
    onResize(this, () => this.scene.restart());
  }
}
