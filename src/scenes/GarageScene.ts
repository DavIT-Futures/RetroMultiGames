import * as Phaser from 'phaser';
import { COMMON, t } from '../language';
import { PIXEL } from '../pixels';
import { paintPortrait, PORTRAIT, portraitImage, Showroom } from '../race/carArt';
import { chooseCar, chosenCar, currentChampionship, isAvailable, lockOf, rivalsFor } from '../race/championship';
import { CAR_TYPES, CLASSES, LEVELS, type CarType } from '../race/classes';
import { isHopeless, MODELS, type CarModel } from '../race/garage';
import { addPanel, paintPodium } from '../race/hud';
import { forecastText, surfaceName, weatherName } from '../race/conditions';
import { trackToRace, type Mode } from '../race/modes';
import { startCars, startGround } from '../race/studio';
import { SURFACES, TRACKS, type Track } from '../race/tracks';
import { addButton, addLabel, addLock, addPlate, addTitle, fitText, TEXT_COLORS } from '../race/ui';
import { fitScreen } from '../screen';
import { COLORS } from '../theme';
import { onResize } from '../ui';

const CELL_WIDTH = 200;
/** Najwyższa ocena auta. */
const SCALE = 20;
const TYPES = Object.keys(CAR_TYPES) as CarType[];
/** Obrót auta na podeście w radianach na sekundę. */
const SPIN = 0.7;
/** Powiększenie auta na podeście: takie, żeby nie zasłaniało napisów nad nim. */
const CAR_SCALE = 1.72;
/** Przygotowanie i malowanie auta zajmują najwyżej taką część czasu, żeby ekran się nie zacinał. */
const PAINT_SHARE = 0.4;
/** Najwięcej milisekund przygotowań w jednej klatce. */
const PREPARE_TIME = 40;

/** Wybór auta przed wyścigiem. Zablokowane można obejrzeć, ale nie da się nimi jechać. */
export class GarageScene extends Phaser.Scene {
  private trackId!: Track['id'];
  private mode: Mode = 'single';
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

  init(data: { trackId?: Track['id']; mode?: Mode; model?: CarModel }): void {
    this.trackId = data.trackId ?? TRACKS[0]!.id;
    this.mode = data.mode ?? 'single';
    this.model = data.model ?? chosenCar(this.mode);
    this.angle = PORTRAIT.angle;
    this.isSpinning = false;
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    const { model } = this;
    const isOpen = isAvailable(model, this.mode);
    // Na poziomym ekranie z lewej stoi wybrane auto, a z prawej jest lista i przyciski.
    const [carX, listX] = isWide ? [width / 2 - 485, width / 2 + 485] : [width / 2, width / 2];
    const spare = isWide ? 0 : height - 1920;
    const top = isWide ? Math.max(24, (height - 1080) / 2) : 50 + spare * 0.15;
    addPanel(this);
    const track = trackToRace(this.trackId, this.mode);
    // Trasa i auta malują się w tle, zanim gracz wybierze auto.
    startGround(this, track);
    if (isOpen) startCars(this, [model, ...rivalsFor(track, model, this.mode).models]);
    addTitle(this, carX, top + 30, t({ en: 'Choose a car', pl: 'Wybierz auto' }), 84);
    const { forecast } = track;
    const conditions = [surfaceName(track), weatherName(track), ...(forecast ? [forecastText(forecast)] : [])].join(', ').toLowerCase();
    fitText(addLabel(this, carX, top + 106, `${t(track.name)}: ${conditions}`, 46, TEXT_COLORS.accent), 900);

    const stage = top + 400 + spare * 0.12;
    this.add.image(carX, stage + 60, paintPodium(this)).setScale(PIXEL);
    this.showroom = new Showroom(model);
    this.carY = stage - 18;
    this.car = this.add.image(carX, this.carY, '');
    if (!isOpen) this.car.setTint(0x1a1440);
    this.lastPaint = performance.now();
    // Auto, które gracz już oglądał, jest gotowe od razu.
    if (this.showroom.prepare(0)) this.startSpinning();
    else {
      paintPortrait(this, model);
      const place = Showroom.portraitPlace(this.carY, CAR_SCALE);
      this.car.setTexture(portraitImage(model)).setY(place.y).setScale(place.scale);
    }

    const info = stage + 255 + spare * 0.06;
    addTitle(this, carX, info + 30, t(model.name), 76, isOpen ? 'silver' : 'teal');
    const isBad = isOpen && isHopeless(model, track.surface);
    const advice = t({ en: `Hopeless on this track: ${SURFACES[track.surface].name.en}`, pl: `Nie poradzi sobie na tej trasie: ${SURFACES[track.surface].name.pl}` });
    fitText(addLabel(this, carX, info + 100, isBad ? advice : isOpen ? t(model.description) : this.prizeHint(), 46, isBad ? '#ff9cac' : TEXT_COLORS.plain), 900);
    this.addBars(isWide ? carX - 45 : carX, info + 150);

    const y = height - 110 - spare * 0.08;
    // Na węższym poziomym ekranie lista zaczyna się niżej, pod krzyżykiem w rogu.
    this.addCars(listX, isWide ? (width < 2130 ? 110 : 40) : info + 344, y - 80);

    addButton(this, { x: listX - 290, y, width: 370, label: this.mode === 'cup' ? t({ en: 'Back', pl: 'Wróć' }) : t(COMMON.tracks), onPress: () => this.scene.start(this.mode === 'cup' ? 'raceCup' : 'raceTracks') });
    addButton(this, {
      x: listX + 195,
      y,
      width: 560,
      label: isOpen ? t({ en: 'Drive!', pl: 'Jedź!' }) : t({ en: 'Locked', pl: 'Zablokowane' }),
      highlighted: isOpen,
      onPress: () => {
        if (!isOpen) return;
        chooseCar(model, this.mode);
        this.scene.start('race', { trackId: this.trackId, mode: this.mode });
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
    this.car.setTexture(Showroom.IMAGE).setY(this.carY).setScale(CAR_SCALE);
  }

  private show(model: CarModel): void {
    this.scene.restart({ trackId: this.trackId, mode: this.mode, model });
  }

  /** Jak zdobyć zablokowane auto. */
  private prizeHint(): string {
    const { model } = this;
    if (lockOf(model, this.mode) === 'class') {
      const { name } = CLASSES[currentChampionship().level];
      return t({ en: `Too strong: cars up to the ${name.en} class`, pl: `Za mocne: tu jadą auta do klasy ${name.pl}` });
    }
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
      addLabel(this, left, y, label, 40).setOrigin(0, 0.5);
      for (let step = 0; step < SCALE; step++) {
        const cell = left + 370 + step * 29.5;
        const isFull = step < value;
        graphics.fillStyle(isFull ? color : COLORS.floor, isFull ? 1 : 0.8).fillRoundedRect(cell, y - 14, 25, 28, 6);
        if (isFull) graphics.fillStyle(0xffffff, 0.35).fillRoundedRect(cell + 3, y - 11, 19, 8, 4);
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
      fitText(addLabel(this, columnX(type), top - LABEL / 2 - 2, t(name), 42, Phaser.Display.Color.IntegerToColor(color).rgba), CELL_WIDTH - 10);
      this.add.graphics().fillStyle(color).fillRoundedRect(columnX(type) - CELL_WIDTH / 2 + 10, top - 7, CELL_WIDTH - 20, 5, 2);
    });
    MODELS.forEach((model, i) => {
      const row = MODELS.filter(({ type }) => type === model.type).indexOf(model);
      const x = columnX(model.type);
      const y = top + (row + 0.5) * cellHeight + 4;
      const isOpen = isAvailable(model, this.mode);
      const isChosen = model.id === this.model.id;
      const [w, h] = [CELL_WIDTH - 12, cellHeight - 12];
      const levels = this.add.graphics();
      for (const level of LEVELS) levels.fillStyle(level <= model.level ? CLASSES[level].color : COLORS.boardLine, level <= model.level ? 1 : 0.4).fillRoundedRect(-w / 2 + 18 + (level - 1) * 20, h / 2 - 17, 15, 6, 3);
      const button = this.add.container(x, y, [addPlate(this, 0, 0, w, h, isChosen ? 'chosen' : isOpen ? 'plain' : 'quiet'), levels]).setSize(w, h).setInteractive();
      button.on('pointerup', () => {
        if (!isChosen) this.show(model);
      });
      const show = () => {
        paintPortrait(this, model);
        const image = this.add.image(0, 0, portraitImage(model)).setScale(Math.min(1, h / 132));
        button.add(isOpen ? image : [image.setTint(0x120e30), addLock(this, 0, 0)]);
      };
      if (this.textures.exists(portraitImage(model))) show();
      else this.time.delayedCall(40 + i * 40, show);
    });
  }
}
