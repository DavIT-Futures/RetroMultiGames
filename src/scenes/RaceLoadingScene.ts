import * as Phaser from 'phaser';
import { t } from '../language';
import { PIXEL } from '../pixels';
import { forgetOtherCars, paintCar, paintPortrait, paintShadow, portraitImage } from '../race/carArt';
import { chosenCar, rivalsFor } from '../race/championship';
import { MODELS } from '../race/garage';
import { paintGround } from '../race/ground';
import { addPanel, paintBeam, paintFlame, paintPuffs, paintRain } from '../race/hud';
import { buildCourse, TRACKS, type Track } from '../race/tracks';
import { trackToRace } from '../race/weather';
import { fitScreen } from '../screen';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';

const BAR_WIDTH = 800;
/** Tyle czasu w jednej klatce zajmuje malowanie, żeby pasek ruszał się płynnie. */
const WORK_TIME = 24;

/** Maluje trasę i auta kawałek po kawałku, a potem włącza wyścig. */
export class RaceLoadingScene extends Phaser.Scene {
  private trackId!: Track['id'];
  private isCup = false;
  private work!: Generator<number>;
  private bar!: Phaser.GameObjects.Graphics;
  private car!: Phaser.GameObjects.Image;

  constructor() {
    super('raceLoading');
  }

  init(data: { trackId?: Track['id']; isCup?: boolean }): void {
    this.trackId = data.trackId ?? TRACKS[0]!.id;
    this.isCup = data.isCup ?? false;
  }

  create(): void {
    fitScreen(this, true);
    const { width, height } = this.scale;
    const track = trackToRace(this.trackId, this.isCup);
    const name = t(track.name);
    // Długa nazwa jest mniejsza, żeby mieściła się na ekranie.
    const fontSize = Math.min(96, Math.floor(1000 / name.length / 8) * 8);
    addPanel(this);
    this.add
      .text(width / 2, height * 0.34, name, { fontFamily: TITLE_FONT, fontSize, color: COLORS.title })
      .setOrigin(0.5)
      .setShadow(6, 6, COLORS.titleShadow, 0);
    this.add
      .text(width / 2, height * 0.34 + 110, t({ en: 'Preparing the track', pl: 'Szykuję trasę' }), { fontFamily: TEXT_FONT, fontSize: 72, color: COLORS.accent })
      .setOrigin(0.5);
    this.bar = this.add.graphics({ x: width / 2 - BAR_WIDTH / 2, y: height * 0.55 });
    const model = chosenCar(this.isCup);
    paintPortrait(this, model);
    this.car = this.add.image(0, height * 0.55 - 70, portraitImage(model)).setScale(PIXEL);
    this.work = this.prepare(track);
    this.showProgress(0);
  }

  override update(): void {
    const end = performance.now() + WORK_TIME;
    while (performance.now() < end) {
      const { done, value } = this.work.next();
      if (done) {
        this.scene.start('race', { trackId: this.trackId, isCup: this.isCup });
        return;
      }
      this.showProgress(value);
    }
  }

  private *prepare(track: Track): Generator<number> {
    yield 0;
    paintShadow(this);
    paintPuffs(this);
    paintBeam(this);
    paintRain(this);
    paintFlame(this);
    const player = chosenCar(this.isCup);
    const models = [player, ...rivalsFor(track, player, this.isCup).models];
    forgetOtherCars(this, models, MODELS);
    for (const [i, model] of models.entries()) {
      paintCar(this, model);
      yield ((i + 1) / models.length) * 0.3;
    }
    for (const progress of paintGround(this, buildCourse(track))) yield 0.3 + progress * 0.7;
  }

  private showProgress(progress: number): void {
    const { bar } = this;
    const height = 14;
    bar.clear().fillStyle(COLORS.floor).fillRect(-8, -8, BAR_WIDTH + 16, COLORS.stripes.length * height + 16);
    COLORS.stripes.forEach((color, i) => bar.fillStyle(color).fillRect(0, i * height, BAR_WIDTH * progress, height));
    this.car.x = bar.x + BAR_WIDTH * progress;
  }
}
