import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { loadTempo, saveTempo, tempoId, tempoName, TEMPOS, type Tempo } from '../chess/clock';
import { loadGame } from '../chess/saved';
import { COMMON, t } from '../language';
import { levelName, type Level } from '../levels';
import { addLabel, addPlate, addTitle, pressable, TEXT_COLORS, TITLE_FONT } from '../race/ui';
import { fitScreen } from '../screen';
import { addCaption, addFooter, onResize } from '../ui';

const WIDTH = 232;
const HEIGHT = 138;
const GAP = 18;

/** Drugi krok przed partią szachów: po poziomie wybór zegara, a potem przycisk, który zaczyna grę. */
export class ChessTimeScene extends Phaser.Scene {
  private level!: Level;

  constructor() {
    super('chessTime');
  }

  init({ level }: { level: Level }): void {
    this.level = level;
  }

  create(): void {
    const isWide = fitScreen(this, true);
    addNightSky(this);
    const { width, height } = this.scale;
    const x = width / 2;
    const top = height * (isWide ? 0.05 : 0.07);
    addTitle(this, x, top + 50, t({ en: 'Clock', pl: 'Zegar' }), 128);
    const level = `${t(COMMON.level)}: ${levelName(this.level)}`;
    const hint = t({ en: 'Minutes per game + seconds per move', pl: 'Minuty na partię + sekundy za ruch' });
    if (isWide) addCaption(this, x, top + 155, `${level}.  ${hint}`, 56);
    else {
      addCaption(this, x, top + 190, level, 72, TEXT_COLORS.accent);
      addCaption(this, x, top + 285, hint, 56);
    }

    const rowWidth = 4 * WIDTH + 3 * GAP;
    // W poziomie nazwa stoi obok rzędu, bo nad nim nie ma na nią miejsca.
    const step = isWide ? HEIGHT + 24 : 250;
    const first = isWide ? top + 265 : (top + 330 + height - 230) / 2 - 1.5 * step + 30;
    this.addChoice(x, first, rowWidth, null);
    TEMPOS.forEach(({ name, tempos }, row) => {
      const y = first + (row + 1) * step;
      if (isWide) addCaption(this, x - rowWidth / 2 - 40, y, name, 60, TEXT_COLORS.accent).setOrigin(1, 0.5);
      else addCaption(this, x, y - HEIGHT / 2 - 42, name, 60, TEXT_COLORS.accent);
      tempos.forEach((tempo, i) => this.addChoice(x + (i - 1.5) * (WIDTH + GAP), y, WIDTH, tempo));
    });

    const back = { label: t(COMMON.levels), onPress: () => this.scene.start('chessLevel') };
    const isStarted = loadGame(this.level, loadTempo()) !== null;
    const label = isStarted ? t({ en: 'Resume game', pl: 'Dokończ partię' }) : t({ en: 'Play!', pl: 'Graj!' });
    addFooter(this, null, height - (isWide ? 95 : 150), back, { label, highlighted: true, onPress: () => this.scene.start('chess', { level: this.level }) });
    onResize(this, () => this.scene.restart({ level: this.level }));
  }

  private addChoice(x: number, y: number, width: number, tempo: Tempo | null): void {
    const isChosen = tempoId(tempo) === tempoId(loadTempo());
    const words = tempo ? tempoName(tempo) : t({ en: 'No clock', pl: 'Bez zegara' });
    const label = addLabel(this, 0, 0, words, 56, isChosen ? TEXT_COLORS.dark : TEXT_COLORS.plain).setFontFamily(TITLE_FONT);
    pressable(this.add.container(x, y, [addPlate(this, 0, 0, width, HEIGHT, isChosen ? 'bright' : 'plain'), label]).setSize(width, HEIGHT), () => {
      saveTempo(tempo);
      this.scene.restart({ level: this.level });
    });
  }
}
