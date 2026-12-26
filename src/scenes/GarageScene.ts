import * as Phaser from 'phaser';
import { COMMON, t } from '../language';
import { PIXEL } from '../pixels';
import { paintPortrait, portraitImage, Showroom } from '../race/carArt';
import { MODELS, type CarModel } from '../race/garage';
import { addPanel, paintPodium } from '../race/hud';
import { isUnlocked, loadCar, saveCar } from '../race/results';
import { TRACKS, type Track } from '../race/tracks';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const COLUMNS = 5;
const CELL_WIDTH = 200;
/** Obrót auta na podeście: radiany na sekundę i czas jednej klatki. */
const SPIN = 0.7;
const SPIN_STEP = 70;

/** Wybór auta przed wyścigiem. Zablokowane można obejrzeć, ale nie da się nimi jechać. */
export class GarageScene extends Phaser.Scene {
  private trackId!: Track['id'];
  /** Czy to wyścig w mistrzostwach. */
  private isCup = false;
  private model!: CarModel;
  private showroom!: Showroom;
  private angle = 0.6;
  private sinceSpin = 0;

  constructor() {
    super('raceGarage');
  }

  init(data: { trackId?: Track['id']; isCup?: boolean; model?: CarModel; angle?: number }): void {
    this.trackId = data.trackId ?? TRACKS[0]!.id;
    this.isCup = data.isCup ?? false;
    this.model = data.model ?? loadCar();
    this.angle = data.angle ?? 0.6;
    this.sinceSpin = 0;
  }

  create(): void {
    const { width, height } = this.scale;
    const { model } = this;
    const isOpen = isUnlocked(model);
    const spare = height - 1920;
    const top = 50 + spare * 0.15;
    addPanel(this);
    this.add
      .text(width / 2, top, t({ en: 'Choose a car', pl: 'Wybierz auto' }), { fontFamily: TITLE_FONT, fontSize: 64, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);

    const stage = top + 385 + spare * 0.12;
    this.add.image(width / 2, stage + 60, paintPodium(this)).setScale(PIXEL);
    this.showroom = new Showroom(model);
    this.showroom.draw(this, this.angle);
    const car = this.add.image(width / 2, stage - 50, Showroom.IMAGE).setScale(PIXEL * 1.5);
    if (!isOpen) car.setTint(0x1a1440);

    const info = stage + 270 + spare * 0.06;
    this.add
      .text(width / 2, info, t(model.name), { fontFamily: TITLE_FONT, fontSize: 56, color: isOpen ? COLORS.title : COLORS.accent })
      .setOrigin(0.5, 0)
      .setShadow(4, 4, COLORS.titleShadow, 0);
    const prize = TRACKS.find(({ id }) => id === model.prize);
    const prizeHint = prize
      ? t({ en: `To get it, win the ${prize.name.en} track`, pl: `Do zdobycia: wygraj trasę ${prize.name.pl}` })
      : '';
    this.add
      .text(width / 2, info + 70, isOpen ? t(model.description) : prizeHint, {
        fontFamily: TEXT_FONT,
        fontSize: 56,
        color: COLORS.text,
      })
      .setOrigin(0.5, 0);
    this.addBars(info + 172);

    const y = height - 110 - spare * 0.08;
    this.addCars(info + 340, y - 90);

    addButton(this, { x: width / 2 - 290, y, width: 370, label: this.isCup ? t({ en: 'Back', pl: 'Wróć' }) : t(COMMON.tracks), onPress: () => this.scene.start(this.isCup ? 'raceCup' : 'raceTracks') });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: isOpen ? t({ en: 'Drive!', pl: 'Jedź!' }) : t({ en: 'Locked', pl: 'Zablokowane' }),
      highlighted: isOpen,
      onPress: () => {
        if (!isOpen) return;
        saveCar(model);
        this.scene.start('race', { trackId: this.trackId, isCup: this.isCup });
      },
    });
    onResize(this, () => this.show(this.model));
  }

  override update(_time: number, delta: number): void {
    this.sinceSpin += delta;
    if (this.sinceSpin < SPIN_STEP) return;
    this.angle += (SPIN * Math.min(this.sinceSpin, 200)) / 1000;
    this.sinceSpin = 0;
    this.showroom.draw(this, this.angle);
  }

  private show(model: CarModel): void {
    this.scene.restart({ trackId: this.trackId, isCup: this.isCup, model, angle: this.angle });
  }

  private addBars(top: number): void {
    const { speed, acceleration, grip } = this.model;
    const bars: [string, number, number][] = [
      [t({ en: 'Speed', pl: 'Prędkość' }), speed, 0xf0506a],
      [t({ en: 'Acceleration', pl: 'Przyspieszenie' }), acceleration, 0xffc23c],
      [t({ en: 'Grip', pl: 'Przyczepność' }), grip, COLORS.stripes[3]!],
    ];
    const left = this.scale.width / 2 - 480;
    const graphics = this.add.graphics();
    bars.forEach(([label, value, color], i) => {
      const y = top + i * 62;
      this.add.text(left, y, label, { fontFamily: TEXT_FONT, fontSize: 56, color: COLORS.text }).setOrigin(0, 0.5);
      for (let step = 0; step < 10; step++) {
        const x = left + 370 + step * 59;
        const isFull = step < value;
        graphics.fillStyle(isFull ? color : COLORS.floor).fillRect(x, y - 18, 51, 36);
        if (isFull) graphics.fillStyle(0xffffff, 0.45).fillRect(x, y - 18, 51, 6).fillStyle(0x000000, 0.3).fillRect(x, y + 10, 51, 8);
      }
    });
  }

  /** Wszystkie auta w miejscu między podanymi wysokościami. */
  private addCars(from: number, to: number): void {
    const rows = Math.ceil(MODELS.length / COLUMNS);
    const cellHeight = Math.min(180, (to - from) / rows);
    const top = (from + to - rows * cellHeight) / 2;
    MODELS.forEach((model, i) => {
      const row = Math.floor(i / COLUMNS);
      const inRow = Math.min(COLUMNS, MODELS.length - row * COLUMNS);
      const x = this.scale.width / 2 + ((i % COLUMNS) - (inRow - 1) / 2) * CELL_WIDTH;
      const y = top + (row + 0.5) * cellHeight;
      const isOpen = isUnlocked(model);
      const isChosen = model.id === this.model.id;
      const [w, h] = [CELL_WIDTH - 12, cellHeight - 12];
      const cell = this.add
        .graphics()
        .fillStyle(isChosen ? COLORS.buttonBorder : COLORS.boardLine, isChosen ? 1 : 0.5)
        .fillRect(-w / 2, -h / 2, w, h)
        .fillStyle(isChosen ? 0x3a3478 : COLORS.button)
        .fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
      const button = this.add.container(x, y, [cell]).setSize(w, h).setInteractive();
      button.on('pointerup', () => {
        if (!isChosen) this.show(model);
      });
      const show = () => {
        paintPortrait(this, model);
        const image = this.add.image(0, 0, portraitImage(model)).setScale(PIXEL);
        button.add(isOpen ? image : [image.setTint(0x120e30), this.lock()]);
      };
      if (this.textures.exists(portraitImage(model))) show();
      else this.time.delayedCall(40 + i * 40, show);
    });
  }

  private lock(): Phaser.GameObjects.Graphics {
    return this.add
      .graphics()
      .fillStyle(COLORS.boardLine)
      .fillRect(-18, -26, 8, 28)
      .fillRect(10, -26, 8, 28)
      .fillRect(-14, -34, 28, 8)
      .fillStyle(COLORS.buttonBorder)
      .fillRect(-26, -4, 52, 40)
      .fillStyle(COLORS.background)
      .fillRect(-4, 8, 8, 16);
  }
}
