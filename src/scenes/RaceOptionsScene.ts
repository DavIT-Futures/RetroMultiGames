import * as Phaser from 'phaser';
import { t, type Words } from '../language';
import { loadSeason, newSeason, startSeason } from '../race/championship';
import { addPanel } from '../race/hud';
import { DIFFICULTIES, loadOptions, RIVAL_PACE, saveOptions, type RaceOptions } from '../race/options';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const ROW = { width: 980, height: 160, gap: 24 };

interface Option {
  key: keyof RaceOptions;
  label: Words;
  values: Partial<Record<string, Words>>;
}

const SWITCH = { on: { en: 'On', pl: 'Tak' }, off: { en: 'Off', pl: 'Nie' } };
const OPTIONS: Option[] = [
  {
    key: 'difficulty',
    label: { en: 'Difficulty', pl: 'Trudność' },
    values: Object.fromEntries(DIFFICULTIES.map((id) => [id, RIVAL_PACE[id].name])),
  },
  { key: 'sound', label: { en: 'Sound', pl: 'Dźwięk' }, values: { loud: { en: 'Loud', pl: 'Głośny' }, quiet: { en: 'Quiet', pl: 'Cichy' }, off: { en: 'Off', pl: 'Nie' } } },
  {
    key: 'arrows',
    label: { en: 'Arrow size', pl: 'Wielkość strzałek' },
    values: { small: { en: 'Small', pl: 'Małe' }, medium: { en: 'Medium', pl: 'Średnie' }, large: { en: 'Large', pl: 'Duże' } },
  },
  { key: 'brakeArrows', label: { en: 'Red brake arrows', pl: 'Czerwone strzałki' }, values: SWITCH },
  { key: 'map', label: { en: 'Track map', pl: 'Mapa trasy' }, values: SWITCH },
  { key: 'units', label: { en: 'Speed', pl: 'Prędkość' }, values: { kmh: { en: 'km/h', pl: 'km/h' }, mph: { en: 'mph', pl: 'mph' } } },
];

/** Opcje wyścigów. Dotknięcie wiersza przełącza go na następną wartość. */
export class RaceOptionsScene extends Phaser.Scene {
  constructor() {
    super('raceOptions');
  }

  create(): void {
    const { width, height } = this.scale;
    const top = 60 + (height - 1920) * 0.2;
    addPanel(this);
    this.add
      .text(width / 2, top, t({ en: 'Options', pl: 'Opcje' }), { fontFamily: TITLE_FONT, fontSize: 80, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);

    const options = loadOptions();
    const first = top + 220 + ROW.height / 2;
    OPTIONS.forEach(({ key, label, values }, i) => {
      const names = Object.keys(values);
      this.addRow(first + i * (ROW.height + ROW.gap), t(label), t(values[options[key]] ?? values[names[0]!]!), () => {
        const next = names[(names.indexOf(options[key]) + 1) % names.length]!;
        saveOptions({ [key]: next });
        this.scene.restart();
      });
    });
    const last = first + OPTIONS.length * (ROW.height + ROW.gap);
    this.add
      .text(width / 2, last - ROW.height / 2 + 4, t({ en: 'A championship keeps the difficulty it began with', pl: 'Trwające mistrzostwa zachowują swoją trudność' }), {
        fontFamily: TEXT_FONT,
        fontSize: 48,
        color: COLORS.accent,
      })
      .setOrigin(0.5, 0);
    if (loadSeason().round) this.addRestart(last + 110);

    addButton(this, { x: width / 2, y: height - 110, width: 460, label: t({ en: 'Back', pl: 'Wróć' }), onPress: () => this.scene.start('raceMode') });
    onResize(this, () => this.scene.restart());
  }

  /** Zaczyna mistrzostwa od nowa, ale dopiero po drugim dotknięciu. */
  private addRestart(y: number): void {
    const add = (label: Words, onPress: () => void) => addButton(this, { x: this.scale.width / 2, y, width: ROW.width, label: t(label), onPress });
    const button = add({ en: 'Restart championship', pl: 'Mistrzostwa od nowa' }, () => {
      button.destroy();
      add({ en: 'Lose the points? Tap again', pl: 'Skasować punkty? Dotknij znowu' }, () => {
        startSeason(newSeason());
        this.scene.restart();
      });
    });
  }

  private addRow(y: number, label: string, value: string, onPress: () => void): void {
    const button = addButton(this, { x: this.scale.width / 2, y, width: ROW.width, height: ROW.height, label: '', onPress });
    const style = { fontFamily: TEXT_FONT, fontSize: 68 };
    button.add([
      this.add.text(-ROW.width / 2 + 44, 0, label, { ...style, color: COLORS.text }).setOrigin(0, 0.5),
      this.add.text(ROW.width / 2 - 200, 0, `< ${value} >`, { ...style, color: COLORS.accent }).setOrigin(0.5),
    ]);
  }
}
