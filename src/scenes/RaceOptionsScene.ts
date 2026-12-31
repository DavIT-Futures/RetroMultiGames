import * as Phaser from 'phaser';
import { t, type Words } from '../language';
import { CHAMPIONSHIPS, isUnderway, restartSeasons } from '../race/championship';
import { addPanel } from '../race/hud';
import { AI_LEVELS, DIFFICULTIES, loadOptions, saveOptions, type RaceOptions } from '../race/options';
import { canLockScreen, fitScreen, lockScreen } from '../screen';
import { addButton, addLabel, addTitle, TEXT_COLORS } from '../race/ui';
import { onResize } from '../ui';

const ROW = { width: 900, height: 136, gap: 20 };

interface Option {
  key: Exclude<keyof RaceOptions, 'music' | 'night' | 'rain' | 'snow'>;
  label: Words;
  values: Partial<Record<string, Words>>;
}

const SWITCH = { on: { en: 'On', pl: 'Tak' }, off: { en: 'Off', pl: 'Nie' } };
const OPTIONS: Option[] = [
  {
    key: 'difficulty',
    label: { en: 'AI level', pl: 'Poziom AI' },
    values: Object.fromEntries(DIFFICULTIES.map((id) => [id, AI_LEVELS[id].name])),
  },
  { key: 'sound', label: { en: 'Sound', pl: 'Dźwięk' }, values: { loud: { en: 'Loud', pl: 'Głośny' }, quiet: { en: 'Quiet', pl: 'Cichy' }, off: { en: 'Off', pl: 'Nie' } } },
  {
    key: 'arrows',
    label: { en: 'Arrow size', pl: 'Wielkość strzałek' },
    values: { small: { en: 'Small', pl: 'Małe' }, medium: { en: 'Medium', pl: 'Średnie' }, large: { en: 'Large', pl: 'Duże' } },
  },
  { key: 'brakeArrows', label: { en: 'Red brake arrows', pl: 'Czerwone strzałki' }, values: SWITCH },
  { key: 'map', label: { en: 'Track map', pl: 'Mapa trasy' }, values: SWITCH },
  { key: 'ghost', label: { en: 'Ghost of best run', pl: 'Ghost, rekord trasy' }, values: SWITCH },
  { key: 'units', label: { en: 'Speed', pl: 'Prędkość' }, values: { kmh: { en: 'km/h', pl: 'km/h' }, mph: { en: 'mph', pl: 'mph' } } },
  {
    key: 'screen',
    label: { en: 'Screen', pl: 'Ekran' },
    values: { auto: { en: 'Auto', pl: 'Auto' }, wide: { en: 'Landscape', pl: 'Poziomo' }, tall: { en: 'Portrait', pl: 'Pionowo' } },
  },
];

/** Opcje wyścigów. Dotknięcie wiersza przełącza go na następną wartość. */
export class RaceOptionsScene extends Phaser.Scene {
  constructor() {
    super('raceOptions');
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const top = isWide ? 40 : 60 + (height - 1920) * 0.2;
    addPanel(this);
    addTitle(this, width / 2, top + 56, t({ en: 'Options', pl: 'Opcje' }), 110);

    const options = loadOptions();
    const rows = OPTIONS.filter(({ key }) => key !== 'screen' || canLockScreen());
    const columns = isWide ? 2 : 1;
    const inColumn = Math.ceil(rows.length / columns);
    const first = top + (isWide ? 130 : 200) + ROW.height / 2;
    rows.forEach(({ key, label, values }, i) => {
      const names = Object.keys(values);
      const x = width / 2 + (Math.floor(i / inColumn) - (columns - 1) / 2) * (ROW.width + ROW.gap);
      this.addRow(x, first + (i % inColumn) * (ROW.height + ROW.gap), t(label), t(values[options[key]] ?? values[names[0]!]!), () => {
        const next = names[(names.indexOf(options[key]) + 1) % names.length]!;
        saveOptions({ [key]: next });
        if (key === 'screen') lockScreen(loadOptions().screen);
        this.scene.restart();
      });
    });
    const last = first + inColumn * (ROW.height + ROW.gap);
    addLabel(this, width / 2, last - ROW.height / 2 + 30, t({ en: 'A championship keeps the AI level it began with', pl: 'Trwające mistrzostwa zachowują swój poziom AI' }), 42, TEXT_COLORS.accent);
    // W poziomie oba przyciski stoją obok siebie, bo pod wierszami mieści się tylko jeden rząd.
    const canRestart = CHAMPIONSHIPS.some(isUnderway);
    if (canRestart) this.addRestart(isWide ? width / 2 - 240 : width / 2, isWide ? height - 110 : last + 76);
    const back = isWide && canRestart ? width / 2 + 470 : width / 2;

    addButton(this, { x: back, y: height - 110, width: 460, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    onResize(this, () => this.scene.restart());
  }

  /** Zaczyna trwające mistrzostwa od nowa, ale dopiero po drugim dotknięciu. */
  private addRestart(x: number, y: number): void {
    const add = (label: Words, onPress: () => void) => addButton(this, { x, y, width: ROW.width, label: t(label), onPress });
    const button = add({ en: 'Restart championship', pl: 'Mistrzostwa od nowa' }, () => {
      button.destroy();
      add({ en: 'Lose the points? Tap again', pl: 'Skasować punkty? Dotknij znowu' }, () => {
        restartSeasons();
        this.scene.restart();
      });
    });
  }

  private addRow(x: number, y: number, label: string, value: string, onPress: () => void): void {
    const button = addButton(this, { x, y, width: ROW.width, height: ROW.height, label: '', onPress });
    button.add([
      addLabel(this, -ROW.width / 2 + 44, 0, label, 56).setOrigin(0, 0.5),
      addLabel(this, ROW.width / 2 - 200, 0, `‹ ${value} ›`, 56, TEXT_COLORS.accent),
    ]);
  }
}
