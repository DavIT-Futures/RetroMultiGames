import * as Phaser from 'phaser';
import { bringsSnow } from '../race/tracks';
import { t } from '../language';
import { forgetOtherCars, paintCar, paintPortrait, paintShadow, portraitImage } from '../race/carArt';
import { chosenCar, rivalsFor } from '../race/championship';
import { MODELS } from '../race/garage';
import { ghostOf } from '../race/ghost';
import { paintGround } from '../race/ground';
import { addPanel, paintBeam, paintFlame, paintPuffs, paintRain, paintSnow } from '../race/hud';
import { buildCourse, TRACKS, type Track } from '../race/tracks';
import { trackToRace, type Mode } from '../race/modes';
import { addConditions } from '../race/conditions';
import { addLabel, addTitle, fitText } from '../race/ui';
import { fitScreen } from '../screen';
import { COLORS } from '../theme';

const BAR_WIDTH = 800;
/** Tyle czasu w jednej klatce zajmuje malowanie, żeby pasek ruszał się płynnie. */
const WORK_TIME = 24;

/** Maluje trasę i auta kawałek po kawałku, a potem włącza wyścig. */
export class RaceLoadingScene extends Phaser.Scene {
  private trackId!: Track['id'];
  private mode: Mode = 'single';
  private work!: Generator<number>;
  private bar!: Phaser.GameObjects.Graphics;
  private car!: Phaser.GameObjects.Image;

  constructor() {
    super('raceLoading');
  }

  init(data: { trackId?: Track['id']; mode?: Mode }): void {
    this.trackId = data.trackId ?? TRACKS[0]!.id;
    this.mode = data.mode ?? 'single';
  }

  create(): void {
    fitScreen(this, true);
    const { width, height } = this.scale;
    const track = trackToRace(this.trackId, this.mode);
    addPanel(this);
    const top = height * 0.24;
    fitText(addTitle(this, width / 2, top, t(track.name), 130), 1000);
    addLabel(this, width / 2, top + 116, t({ en: 'Preparing the track', pl: 'Szykuję trasę' }), 58);
    addConditions(this, width / 2, top + 230, 900, track);
    this.bar = this.add.graphics({ x: width / 2 - BAR_WIDTH / 2, y: height * 0.62 });
    const model = chosenCar(this.mode);
    paintPortrait(this, model);
    this.car = this.add.image(0, height * 0.62 - 70, portraitImage(model));
    this.work = this.prepare(track);
    this.showProgress(0);
  }

  override update(): void {
    const end = performance.now() + WORK_TIME;
    while (performance.now() < end) {
      const { done, value } = this.work.next();
      if (done) {
        this.scene.start('race', { trackId: this.trackId, mode: this.mode });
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
    if (bringsSnow(track.front)) paintSnow(this);
    paintFlame(this);
    const player = chosenCar(this.mode);
    const models = [player, ...rivalsFor(track, player, this.mode).models];
    const ghost = ghostOf(track)?.model;
    if (ghost && !models.includes(ghost)) models.push(ghost);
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
