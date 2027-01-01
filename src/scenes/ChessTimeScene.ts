import * as Phaser from 'phaser';
import { addNightSky } from '../boards';
import { loadTempo, saveTempo, tempoId, tempoName, TEMPOS, type Tempo } from '../chess/clock';
import { t } from '../language';
import { addButton, addLabel, addPlate, addTitle, pressable, TEXT_COLORS, TITLE_FONT } from '../race/ui';
import { fitScreen } from '../screen';
import { addCaption, onResize } from '../ui';

const WIDTH = 232;
const HEIGHT = 138;
const GAP = 18;

/** Napis na przycisku, który otwiera ten ekran. */
export function chessTimeLabel(): string {
  const tempo = loadTempo();
  return tempo ? `${t({ en: 'Clock', pl: 'Zegar' })}: ${tempoName(tempo)}` : t({ en: 'No clock', pl: 'Bez zegara' });
}

/** Wybór tempa gry w szachach. Po dotknięciu wraca do wyboru poziomu. */
export class ChessTimeScene extends Phaser.Scene {
  constructor() {
    super('chessTime');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    addNightSky(this);
    const { width, height } = this.scale;
    const x = width / 2;
    const top = height * (isWide ? 0.05 : 0.07);
    addTitle(this, x, top + 50, t({ en: 'Clock', pl: 'Zegar' }), 128);
    addCaption(this, x, top + (isWide ? 155 : 190), t({ en: 'Minutes per game + seconds per move', pl: 'Minuty na partię + sekundy za ruch' }), 56);

    const rowWidth = 4 * WIDTH + 3 * GAP;
    // W poziomie nazwa stoi obok rzędu, bo nad nim nie ma na nią miejsca.
    const step = isWide ? HEIGHT + 24 : 250;
    const first = isWide ? top + 265 : (top + 250 + height - 230) / 2 - 1.5 * step + 30;
    this.addChoice(x, first, rowWidth, null);
    TEMPOS.forEach(({ name, tempos }, row) => {
      const y = first + (row + 1) * step;
      if (isWide) addCaption(this, x - rowWidth / 2 - 40, y, name, 60, TEXT_COLORS.accent).setOrigin(1, 0.5);
      else addCaption(this, x, y - HEIGHT / 2 - 42, name, 60, TEXT_COLORS.accent);
      tempos.forEach((tempo, i) => this.addChoice(x + (i - 1.5) * (WIDTH + GAP), y, WIDTH, tempo));
    });

    addButton(this, { x, y: height - (isWide ? 95 : 150), width: 460, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('chessLevel') });
    onResize(this, () => this.scene.restart());
  }

  private addChoice(x: number, y: number, width: number, tempo: Tempo | null): void {
    const isChosen = tempoId(tempo) === tempoId(loadTempo());
    const words = tempo ? tempoName(tempo) : t({ en: 'No clock', pl: 'Bez zegara' });
    const label = addLabel(this, 0, 0, words, 56, isChosen ? TEXT_COLORS.dark : TEXT_COLORS.plain).setFontFamily(TITLE_FONT);
    pressable(this.add.container(x, y, [addPlate(this, 0, 0, width, HEIGHT, isChosen ? 'bright' : 'plain'), label]).setSize(width, HEIGHT), () => {
      saveTempo(tempo);
      this.scene.start('chessLevel');
    });
  }
}
