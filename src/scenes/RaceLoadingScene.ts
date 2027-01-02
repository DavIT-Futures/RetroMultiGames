import * as Phaser from 'phaser';
import { t } from '../language';
import { CAR_DETAIL, carFrame, carImage, carPose, forgetOtherCars, paintPortrait, paintShadow, portraitImage } from '../race/carArt';
import { chosenCar, DRIVERS, rivalsFor } from '../race/championship';
import { addConditions } from '../race/conditions';
import { MODELS, type CarModel } from '../race/garage';
import { ghostOf } from '../race/ghost';
import { GROUND_IMAGE, isGroundReady } from '../race/ground';
import { addPanel, paintBeam, paintFlame, paintPuffs, paintRain, paintSnow } from '../race/hud';
import { trackToRace, type Mode } from '../race/modes';
import { collectCars, collectGround, groundSoFar, lendHand, startCars, startGround } from '../race/studio';
import { bringsSnow, buildCourse, heightAt, sampleAt, TRACKS, type Course, type Track } from '../race/tracks';
import { addLabel, addPlate, addTitle, fitText, TEXT_COLORS } from '../race/ui';
import { screenY, viewHeight } from '../race/view';
import { fitScreen } from '../screen';

const MAP = 'race-loading-map';
/** Plan trasy: tło, kratka i kreska. Kolejne pasy planu zmieniają się w gotową trasę. */
const PLAN = { paper: '#17204e', fine: 'rgba(120,170,255,0.10)', thick: 'rgba(120,170,255,0.20)', road: 'rgba(92,232,208,0.16)', edge: '#5ce8d0', step: 24 };
const BAR = { height: 26, from: 0x1c9cb0, to: 0x9cfff0 };
/**
 * Ekran trwa tyle razy dłużej niż samo malowanie, żeby było co oglądać. W milisekundach: ile co najmniej, gdy trasa jest już gotowa,
 * i ile najwyżej dokłada na telefonie, który maluje wolno.
 */
const PACE = { slower: 4, shortest: 2800, extra: 6000 };
/** Ile sekund auto na planie jedzie całe okrążenie. */
const LAP = 20;

/** Pokazuje plan trasy, który na oczach gracza zmienia się w gotową trasę, i włącza wyścig, gdy wszystko jest namalowane. */
export class RaceLoadingScene extends Phaser.Scene {
  private trackId!: Track['id'];
  private mode: Mode = 'single';
  private track!: Track;
  private course!: Course;
  /** Auta, które będzie widać na trasie. Pierwsze jest gracza. */
  private models: CarModel[] = [];
  private map!: { texture: Phaser.Textures.CanvasTexture; scale: number; left: number; top: number };
  /** Do tej kolumny planu widać już gotową trasę. */
  private drawn = 0;
  private edge!: Phaser.GameObjects.Rectangle;
  private car!: Phaser.GameObjects.Image;
  private bar!: Phaser.GameObjects.Graphics;
  private barPlace = { x: 0, y: 0, width: 0 };
  private percent!: Phaser.GameObjects.Text;
  private shown = 0;
  private started = 0;
  /** Kiedy wszystko było namalowane i ile paska było wtedy widać. */
  private painted: { at: number; shown: number } | null = null;
  /** Drobne obrazki do wyścigu i portrety, po jednym na klatkę. */
  private chores: (() => void)[] = [];
  private choreCount = 0;

  constructor() {
    super('raceLoading');
  }

  init(data: { trackId?: Track['id']; mode?: Mode }): void {
    this.trackId = data.trackId ?? TRACKS[0]!.id;
    this.mode = data.mode ?? 'single';
    this.shown = 0;
    this.drawn = 0;
    this.painted = null;
    this.started = performance.now();
  }

  create(): void {
    const isWide = fitScreen(this, true);
    const { width, height } = this.scale;
    this.track = trackToRace(this.trackId, this.mode);
    this.course = buildCourse(this.track);
    const player = chosenCar(this.mode);
    const racing = [player, ...rivalsFor(this.track, player, this.mode).models];
    const ghost = ghostOf(this.track)?.model;
    this.models = ghost && !racing.includes(ghost) ? [...racing, ghost] : racing;
    forgetOtherCars(this, this.models, MODELS);
    startGround(this, this.track);
    startCars(this, this.models);

    addPanel(this);
    // W poziomie mapa jest z lewej, a reszta z prawej.
    const spare = isWide ? 0 : height - 1920;
    const x = isWide ? width - 60 - 440 : width / 2;
    const column = isWide ? 880 : 960;
    const top = isWide ? 60 : 70 + spare * 0.2;
    fitText(addTitle(this, x, top + 60, t(this.track.name), 120), isWide ? column - 100 : 850);
    addConditions(this, x, top + 210, column, this.track);
    const box = isWide ? { x: (width - 60 - column) / 2 + 10, y: height / 2, width: width - column - 180, height: height - 120 } : { x, y: top + 710 + spare * 0.15, width: column, height: 820 };
    this.addMap(box);
    const barY = isWide ? top + 350 : top + 1190 + spare * 0.3;
    this.addBar(x - column / 2, barY, column);
    this.chores = [
      () => paintShadow(this),
      () => paintPuffs(this),
      () => paintBeam(this),
      () => paintRain(this),
      () => bringsSnow(this.track.front) && paintSnow(this),
      () => paintFlame(this),
    ];
    this.addDrivers(racing, x, barY + 90, column, isWide);
    this.choreCount = this.chores.length;
  }

  override update(_time: number, delta: number): void {
    this.chores.shift()?.();
    lendHand();
    const cars = collectCars(this, this.models);
    const soFar = groundSoFar(this.track);
    const ground = isGroundReady(this, this.track) ? 1 : soFar ? soFar.painted.length / soFar.strips : 0;
    const goal = ground * 0.8 + (0.15 * cars) / this.models.length + 0.05 * (1 - this.chores.length / this.choreCount);
    const now = performance.now() - this.started;
    if (goal >= 1) this.painted ??= { at: now, shown: this.shown };
    if (this.painted) {
      // Reszta paska idzie równo aż do końca.
      const { at, shown } = this.painted;
      const end = Math.max(PACE.shortest, at + Math.min(PACE.extra, at * (PACE.slower - 1)));
      this.shown = Math.min(1, shown + ((1 - shown) * (now - at)) / (end - at));
    } else {
      // Pasek płynie do celu, zamiast skakać.
      this.shown = Math.max(this.shown, this.shown + (goal / PACE.slower - this.shown) * Math.min(1, delta / 300));
    }
    this.revealMap();
    this.drawBar();
    this.moveCar();
    if (this.shown < 1) return;
    if (collectGround(this, this.track)) this.scene.start('race', { trackId: this.trackId, mode: this.mode });
    else startGround(this, this.track);
  }

  /** Granatowy plan z kratką i obrysem drogi. */
  private addMap(box: { x: number; y: number; width: number; height: number }): void {
    const { track, samples, length } = this.course;
    const [wide, high] = [track.width, viewHeight(track.height)];
    const FRAME = 14;
    const scale = Math.min((box.width - 2 * FRAME) / wide, (box.height - 2 * FRAME) / high);
    const [w, h] = [Math.round(wide * scale), Math.round(high * scale)];
    addPlate(this, box.x, box.y, w + 2 * FRAME, h + 2 * FRAME, 'quiet');
    if (this.textures.exists(MAP)) this.textures.remove(MAP);
    const texture = this.textures.createCanvas(MAP, w, h)!;
    const { context } = texture;
    context.fillStyle = PLAN.paper;
    context.fillRect(0, 0, w, h);
    for (const [step, color] of [[PLAN.step, PLAN.fine], [PLAN.step * 5, PLAN.thick]] as const) {
      context.fillStyle = color;
      for (let x = step; x < w; x += step) context.fillRect(x, 0, 2, h);
      for (let y = step; y < h; y += step) context.fillRect(0, y, w, 2);
    }
    const spacing = length / samples.length;
    const spotAt = (i: number, side: number) => {
      const { x, y, dx, dy } = samples[i % samples.length]!;
      return [(x - dy * side) * scale, screenY(y + dx * side, heightAt(this.course, { along: (i % samples.length) * spacing, side })) * scale] as const;
    };
    const road = 30 + (track.wider ?? 0);
    const trace = (side: number) => {
      context.beginPath();
      for (let i = 0; i <= samples.length; i++) context.lineTo(...spotAt(i, side));
    };
    context.lineJoin = context.lineCap = 'round';
    context.strokeStyle = PLAN.road;
    context.lineWidth = 2 * road * scale;
    trace(0);
    context.stroke();
    context.strokeStyle = PLAN.edge;
    context.lineWidth = 3;
    for (const side of [-road, road]) {
      trace(side);
      context.stroke();
    }
    context.setLineDash([12, 14]);
    context.lineWidth = 2;
    trace(0);
    context.stroke();
    context.setLineDash([]);
    texture.refresh();
    this.add.image(box.x, box.y, MAP);
    this.map = { texture, scale, left: box.x - w / 2, top: box.y - h / 2 };
    this.edge = this.add.rectangle(0, box.y, 5, h, Phaser.Display.Color.HexStringToColor(PLAN.edge).color, 0.9).setVisible(false);
    this.car = this.add.image(0, 0, '').setVisible(false);
  }

  /** Odsłania gotową trasę od lewej, równo z paskiem, ale nie dalej, niż sięgają namalowane pasy. */
  private revealMap(): void {
    const { texture, left } = this.map;
    const isReady = isGroundReady(this, this.track);
    const soFar = groundSoFar(this.track);
    const source = isReady ? (this.textures.get(GROUND_IMAGE).getSourceImage() as HTMLCanvasElement) : soFar?.canvas;
    if (!source) return;
    let painted = isReady ? source.width : 0;
    if (!isReady) for (const { from, to } of [...soFar!.painted].sort((a, b) => a.from - b.from)) if (from <= painted) painted = to;
    const reach = Math.floor(texture.width * Math.min(painted / source.width, this.shown));
    this.edge.setX(left + reach).setVisible(reach > 0 && reach < texture.width);
    if (reach <= this.drawn) return;
    const part = source.width / texture.width;
    texture.context.imageSmoothingQuality = 'high';
    texture.context.drawImage(source, this.drawn * part, 0, (reach - this.drawn) * part, source.height, this.drawn, 0, reach - this.drawn, texture.height);
    this.drawn = reach;
    texture.refresh();
  }

  /** Auto gracza jeździ w kółko po planie. */
  private moveCar(): void {
    const player = this.models[0]!;
    if (!this.textures.exists(carImage(player))) return;
    const { length } = this.course;
    const along = (((performance.now() - this.started) / 1000 / LAP) * length) % length;
    const { x, y, dx, dy } = sampleAt(this.course, along);
    const { scale, left, top } = this.map;
    // Na zmniejszonej trasie prawdziwe auto byłoby kropką, więc jest większe.
    if (!this.car.visible) this.car.setTexture(carImage(player)).setScale(Math.max(1.9 * scale, 0.95) / CAR_DETAIL * 1.6).setVisible(true);
    this.car.setPosition(left + x * scale, top + screenY(y, heightAt(this.course, { along, side: 0 })) * scale).setFrame(carFrame(Math.atan2(dy, dx), carPose(0, 0)));
  }

  private addBar(x: number, y: number, width: number): void {
    this.barPlace = { x, y, width: width - 130 };
    this.add.graphics().fillStyle(0x0b0920, 0.9).fillRoundedRect(x, y - BAR.height / 2, this.barPlace.width, BAR.height, BAR.height / 2).lineStyle(3, 0x5c5890).strokeRoundedRect(x, y - BAR.height / 2, this.barPlace.width, BAR.height, BAR.height / 2);
    this.bar = this.add.graphics();
    this.percent = addLabel(this, x + width, y, '0%', 56, TEXT_COLORS.accent).setOrigin(1, 0.5);
  }

  private drawBar(): void {
    const { x, y, width } = this.barPlace;
    const inner = BAR.height - 10;
    const filled = Math.max(inner, (width - 10) * this.shown);
    this.bar.clear().fillStyle(BAR.from).fillRoundedRect(x + 5, y - inner / 2, filled, inner, inner / 2);
    // Jaśniejsza góra i świecący koniec.
    this.bar.fillStyle(BAR.to, 0.45).fillRoundedRect(x + 8, y - inner / 2 + 2, Math.max(4, filled - 6), inner * 0.38, 3);
    this.bar.fillStyle(BAR.to).fillCircle(x + 5 + filled - inner / 2, y, inner / 2);
    this.percent.setText(`${Math.round(this.shown * 100)}%`);
  }

  /** Kto stanie na starcie i czym pojedzie. */
  private addDrivers(models: CarModel[], x: number, top: number, width: number, isWide: boolean): void {
    const GAP = 16;
    const columns = isWide ? 2 : 4;
    const [cell, high] = [(width - (columns - 1) * GAP) / columns, isWide ? 270 : 250];
    models.forEach((model, i) => {
      const cx = x - width / 2 + cell / 2 + (i % columns) * (cell + GAP);
      const cy = top + high / 2 + Math.floor(i / columns) * (high + GAP);
      addPlate(this, cx, cy, cell, high, i ? 'quiet' : 'chosen');
      fitText(addLabel(this, cx, cy - high / 2 + 38, i ? DRIVERS[i - 1]! : t({ en: 'You', pl: 'Ty' }), 48, i ? TEXT_COLORS.plain : TEXT_COLORS.accent), cell - 20);
      fitText(addLabel(this, cx, cy + high / 2 - 34, t(model.name), 42, TEXT_COLORS.soft), cell - 20);
      const image = this.add.image(cx, cy, '').setVisible(false);
      const show = () => {
        paintPortrait(this, model);
        image.setTexture(portraitImage(model)).setVisible(true);
      };
      if (this.textures.exists(portraitImage(model))) show();
      else this.chores.push(show);
    });
  }
}
