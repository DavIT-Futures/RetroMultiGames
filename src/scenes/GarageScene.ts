import * as Phaser from 'phaser';
import { COMMON, t } from '../language';
import { PIXEL } from '../pixels';
import { paintPortrait, PORTRAIT, portraitImage, Showroom } from '../race/carArt';
import { chooseCar, chosenCar, CUP_TRACKS, giftLevel, isAvailable, loadSeason } from '../race/championship';
import { CAR_TYPES, CLASSES, LEVELS, type CarType } from '../race/classes';
import { isHopeless, MODELS, type CarModel } from '../race/garage';
import { addPanel, paintPodium } from '../race/hud';
import { SURFACES, TRACKS, type Track } from '../race/tracks';
import { fitScreen } from '../screen';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

const CELL_WIDTH = 200;
/** Najwyższa ocena auta. */
const SCALE = 20;
const TYPES = Object.keys(CAR_TYPES) as CarType[];
/** Obrót auta na podeście w radianach na sekundę. */
const SPIN = 0.7;
/** Przygotowanie i malowanie auta zajmują najwyżej taką część czasu, żeby ekran się nie zacinał. */
const PAINT_SHARE = 0.4;
/** Najwięcej milisekund przygotowań w jednej klatce. */
const PREPARE_TIME = 40;

/** Wybór auta przed wyścigiem. Zablokowane można obejrzeć, ale nie da się nimi jechać. */
export class GarageScene extends Phaser.Scene {
  private trackId!: Track['id'];
  /** Czy to wyścig w mistrzostwach. */
  private isCup = false;
  private model!: CarModel;
  private showroom!: Showroom;
  /** Duży obrazek auta, a do czasu jego przygotowania mały portret. */
  private car!: Phaser.GameObjects.Image;
  private carY = 0;
  private angle = 0;
  private isSpinning = false;
  private lastPaint = 0;
  private paintTime = 0;

  constructor() {
    super('raceGarage');
  }

  init(data: { trackId?: Track['id']; isCup?: boolean; model?: CarModel }): void {
    this.trackId = data.trackId ?? TRACKS[0]!.id;
    this.isCup = data.isCup ?? false;
    this.model = data.model ?? chosenCar(this.isCup);
    this.angle = PORTRAIT.angle;
    this.isSpinning = false;
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const { model } = this;
    const isOpen = isAvailable(model, this.isCup);
    // Na poziomym ekranie z lewej stoi wybrane auto, a z prawej jest lista i przyciski.
    const [carX, listX] = isWide ? [width / 2 - 485, width / 2 + 485] : [width / 2, width / 2];
    const spare = isWide ? 0 : height - 1920;
    const top = isWide ? Math.max(24, (height - 1080) / 2) : 50 + spare * 0.15;
    addPanel(this);
    this.add
      .text(carX, top, t({ en: 'Choose a car', pl: 'Wybierz auto' }), { fontFamily: TITLE_FONT, fontSize: 64, color: COLORS.title })
      .setOrigin(0.5, 0)
      .setShadow(5, 5, COLORS.titleShadow, 0);

    const stage = top + 385 + spare * 0.12;
    this.add.image(carX, stage + 60, paintPodium(this)).setScale(PIXEL);
    this.showroom = new Showroom(model);
    this.carY = stage - 50;
    this.car = this.add.image(carX, this.carY, '');
    if (!isOpen) this.car.setTint(0x1a1440);
    this.lastPaint = performance.now();
    // Auto, które gracz już oglądał, jest gotowe od razu.
    if (this.showroom.prepare(0)) this.startSpinning();
    else {
      paintPortrait(this, model);
      const place = Showroom.portraitPlace(this.carY, PIXEL * 1.5);
      this.car.setTexture(portraitImage(model)).setY(place.y).setScale(place.scale);
    }

    const info = stage + 270 + spare * 0.06;
    this.add
      .text(carX, info, t(model.name), { fontFamily: TITLE_FONT, fontSize: 56, color: isOpen ? COLORS.title : COLORS.accent })
      .setOrigin(0.5, 0)
      .setShadow(4, 4, COLORS.titleShadow, 0);
    const { surface } = TRACKS.find(({ id }) => id === this.trackId)!;
    const isBad = isOpen && isHopeless(model, surface);
    const advice = t({ en: `Hopeless on this track: ${SURFACES[surface].name.en}`, pl: `Nie poradzi sobie na tej trasie: ${SURFACES[surface].name.pl}` });
    this.add
      .text(carX, info + 70, isBad ? advice : isOpen ? t(model.description) : this.prizeHint(), {
        fontFamily: TEXT_FONT,
        fontSize: isWide ? 48 : 56,
        color: isBad ? '#ff8a9c' : COLORS.text,
      })
      .setOrigin(0.5, 0);
    this.addBars(isWide ? carX - 45 : carX, info + 150);

    const y = height - 110 - spare * 0.08;
    this.addCars(listX, isWide ? 40 : info + 344, y - 80);

    addButton(this, { x: listX - 290, y, width: 370, label: this.isCup ? t({ en: 'Back', pl: 'Wróć' }) : t(COMMON.tracks), onPress: () => this.scene.start(this.isCup ? 'raceCup' : 'raceTracks') });
    addButton(this, {
      x: listX + 195,
      y,
      width: 560,
      label: isOpen ? t({ en: 'Drive!', pl: 'Jedź!' }) : t({ en: 'Locked', pl: 'Zablokowane' }),
      highlighted: isOpen,
      onPress: () => {
        if (!isOpen) return;
        chooseCar(model, this.isCup);
        this.scene.start('race', { trackId: this.trackId, isCup: this.isCup });
      },
    });
    onResize(this, () => this.show(this.model));
  }

  override update(): void {
    // Czas prosto z zegara, bo Phaser wygładza długość klatki i przy małej płynności auto prawie by stało.
    const now = performance.now();
    const passed = now - this.lastPaint;
    if (!this.isSpinning) {
      this.lastPaint = now;
      if (this.showroom.prepare(Math.min(PREPARE_TIME, passed * PAINT_SHARE))) this.startSpinning();
      return;
    }
    if (passed < this.paintTime / PAINT_SHARE) return;
    this.angle += (SPIN * Math.min(passed, 250)) / 1000;
    this.lastPaint = now;
    this.showroom.draw(this, this.angle);
    this.paintTime = performance.now() - now;
  }

  private startSpinning(): void {
    this.isSpinning = true;
    this.lastPaint = performance.now();
    this.paintTime = 0;
    this.showroom.draw(this, this.angle);
    this.car.setTexture(Showroom.IMAGE).setY(this.carY).setScale(PIXEL * 1.5);
  }

  private show(model: CarModel): void {
    this.scene.restart({ trackId: this.trackId, isCup: this.isCup, model });
  }

  /** Jak zdobyć zablokowane auto. */
  private prizeHint(): string {
    const { model, isCup } = this;
    const level = isCup && giftLevel(model);
    if (level) return t({ en: `Yours when you reach the ${CLASSES[level].name.en} class`, pl: `Dostaniesz je w klasie ${CLASSES[level].name.pl}` });
    if (isCup && !CUP_TRACKS.some(({ id }) => id === model.prize)) return t({ en: 'Only for single races', pl: 'Tylko do Single Race' });
    if (isCup && CUP_TRACKS.findIndex(({ id }) => id === model.prize) < loadSeason().round) return t({ en: 'Not won this season', pl: 'Nie zdobyte w tym sezonie' });
    const { name } = TRACKS.find(({ id }) => id === model.prize)!;
    return t({ en: `To get it, win the ${name.en} track`, pl: `Do zdobycia: wygraj trasę ${name.pl}` });
  }

  private addBars(x: number, top: number): void {
    const { speed, acceleration, grip, terrain, mass } = this.model;
    const bars: [string, number, number][] = [
      [t({ en: 'Speed', pl: 'Prędkość' }), speed, 0xf0506a],
      [t({ en: 'Acceleration', pl: 'Przyspieszenie' }), acceleration, 0xffc23c],
      [t({ en: 'Grip', pl: 'Przyczepność' }), grip, COLORS.stripes[3]!],
      [t({ en: 'Off-road', pl: 'Teren' }), terrain, 0x9ad84c],
      [t({ en: 'Weight', pl: 'Masa' }), mass, 0xb484f8],
    ];
    const left = x - 470;
    const graphics = this.add.graphics();
    bars.forEach(([label, value, color], i) => {
      const y = top + i * 44;
      this.add.text(left, y, label, { fontFamily: TEXT_FONT, fontSize: 48, color: COLORS.text }).setOrigin(0, 0.5);
      for (let step = 0; step < SCALE; step++) {
        const cell = left + 370 + step * 29.5;
        const isFull = step < value;
        graphics.fillStyle(isFull ? color : COLORS.floor).fillRect(cell, y - 15, 24, 30);
        if (isFull) graphics.fillStyle(0xffffff, 0.45).fillRect(cell, y - 15, 24, 5).fillStyle(0x000000, 0.3).fillRect(cell, y + 8, 24, 7);
      }
    });
  }

  /** Wszystkie auta między podanymi wysokościami. Każdy typ to kolumna, a kreski na dole mówią, z której klasy jest auto. */
  private addCars(center: number, from: number, to: number): void {
    const LABEL = 56;
    const rows = Math.max(...TYPES.map((type) => MODELS.filter((model) => model.type === type).length));
    const cellHeight = Math.min(180, (to - from - LABEL) / rows);
    const top = (from + to + LABEL - rows * cellHeight) / 2;
    const columnX = (type: CarType) => center + (TYPES.indexOf(type) - 2) * CELL_WIDTH;
    TYPES.forEach((type) => {
      const { name, color } = CAR_TYPES[type];
      const style = { fontFamily: TEXT_FONT, fontSize: 48, color: Phaser.Display.Color.IntegerToColor(color).rgba };
      this.add.text(columnX(type), top - LABEL / 2, t(name), style).setOrigin(0.5);
      this.add.graphics().fillStyle(color).fillRect(columnX(type) - CELL_WIDTH / 2 + 6, top - 6, CELL_WIDTH - 12, 6);
    });
    MODELS.forEach((model, i) => {
      const row = MODELS.filter(({ type }) => type === model.type).indexOf(model);
      const x = columnX(model.type);
      const y = top + (row + 0.5) * cellHeight + 4;
      const isOpen = isAvailable(model, this.isCup);
      const isChosen = model.id === this.model.id;
      const [w, h] = [CELL_WIDTH - 12, cellHeight - 12];
      const cell = this.add
        .graphics()
        .fillStyle(isChosen ? COLORS.buttonBorder : COLORS.boardLine, isChosen ? 1 : 0.5)
        .fillRect(-w / 2, -h / 2, w, h)
        .fillStyle(isChosen ? 0x3a3478 : COLORS.button)
        .fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
      for (const level of LEVELS) cell.fillStyle(level <= model.level ? CLASSES[level].color : COLORS.boardLine, level <= model.level ? 1 : 0.4).fillRect(-w / 2 + 14 + (level - 1) * 20, h / 2 - 16, 15, 5);
      const button = this.add.container(x, y, [cell]).setSize(w, h).setInteractive();
      button.on('pointerup', () => {
        if (!isChosen) this.show(model);
      });
      const show = () => {
        paintPortrait(this, model);
        const image = this.add.image(0, 0, portraitImage(model)).setScale(Math.min(PIXEL, h / 66));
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
