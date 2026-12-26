import * as Phaser from 'phaser';
import {
  CAR_IMAGE,
  carFrame,
  drawCars,
  drawGround,
  groundHeight,
  groundImage,
  screenY,
  SHADOW_IMAGE,
  VIEW,
} from '../race/art';
import { formatTime, loadResult, saveFinish } from '../race/results';
import {
  drive,
  goesBackwards,
  LAPS,
  newRace,
  playerLap,
  playerPosition,
  type Car,
  type Controls,
  type Race,
} from '../race/rules';
import { heightAt, TRACKS, type Track } from '../race/tracks';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, addScanlines, onResize } from '../ui';

/** Jeden piksel trasy na ekranie. */
const PIXEL = 4;
const FRAME = 12;
const VIEW_TOP = 215;
const PADS_HEIGHT = 330;
/** Dłuższa klatka, na przykład po przycięciu, nie może przerzucić aut przez pół trasy. */
const MAX_FRAME = 50;
const COUNTDOWN = 3;
const SKIDS = 'race-skids';

type Phase = 'ready' | 'countdown' | 'racing' | 'paused' | 'finished';

interface Round {
  race: Race;
  phase: Phase;
  /** Ile sekund zostało do startu. */
  countdown: number;
  position: number;
  newRecord: boolean;
}

/** Wyścig z trzema rywalami: gaz jest stały, gracz skręca, hamuje i jeździ bokiem. */
export class RaceScene extends Phaser.Scene {
  private round!: Round;
  private world!: Phaser.GameObjects.Container;
  private skids!: Phaser.Textures.DynamicTexture;
  private cars: Phaser.GameObjects.Image[] = [];
  private shadows: Phaser.GameObjects.Image[] = [];
  /** Ostatnie ślady tylnych kół każdego auta albo null, gdy opony nie piszczą. */
  private lastSkids: ({ x: number; y: number }[] | null)[] = [];
  private pads: Phaser.GameObjects.Graphics[] = [];
  /** Które strzałki są narysowane jako wciśnięte. */
  private pressed: boolean[] = [];
  private dots!: Phaser.GameObjects.Graphics;
  private positionText!: Phaser.GameObjects.Text;
  private lapText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private bigText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private keys?: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('race');
  }

  /** Z nazwą trasy zaczyna nowy wyścig, a z resztą danych rysuje od nowa ten, który trwa. */
  init(data: Partial<Round> & { trackId?: Track['id'] }): void {
    this.lastSkids = [];
    if (data.race) {
      this.round = data as Round;
      return;
    }
    const track = TRACKS.find(({ id }) => id === data.trackId) ?? TRACKS[0]!;
    this.round = { race: newRace(track), phase: 'ready', countdown: COUNTDOWN, position: 0, newRecord: false };
    if (this.textures.exists(SKIDS)) this.textures.remove(SKIDS);
  }

  create(): void {
    drawGround(this, this.round.race.course);
    drawCars(this);
    // Skręcanie i hamowanie dwoma palcami naraz.
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(3 - this.input.manager.pointersTotal);

    this.addWorld();
    this.addFrame();
    this.addHeader();
    this.addMap();
    this.addSpeech();
    if (this.round.phase === 'finished') this.addResult();
    else this.addPads();
    this.addFooter();
    addScanlines(this);
    this.drawGame();

    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, touched: Phaser.GameObjects.GameObject[]) => {
      if (!touched.length) this.startDriving();
    });
    this.keys = this.input.keyboard?.createCursorKeys();
    this.input.keyboard?.on('keydown', ({ key, repeat }: KeyboardEvent) => {
      if (!repeat && key === ' ') this.pressMainButton();
      else if (!repeat && key.startsWith('Arrow')) this.startDriving();
    });

    onResize(this, () => this.pauseOrRedraw());
    const pause = () => this.pauseOrRedraw();
    this.game.events.on(Phaser.Core.Events.HIDDEN, pause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.HIDDEN, pause));
  }

  override update(_time: number, delta: number): void {
    const { round } = this;
    const { race } = round;
    const seconds = Math.min(delta, MAX_FRAME) / 1000;
    if (round.phase === 'countdown') {
      round.countdown -= seconds;
      if (round.countdown <= 0) round.phase = 'racing';
    } else if (round.phase === 'racing') {
      drive(race, this.readControls(), seconds);
      if (race.finished) {
        round.position = playerPosition(race);
        round.newRecord = saveFinish(race.course.track.id, race.time, round.position === 1);
        this.show('finished');
        return;
      }
    } else if (round.phase === 'finished') {
      // Auta jadą dalej w tle wyników.
      drive(race, { steer: 0, brake: false }, seconds);
    } else {
      return;
    }
    this.drawGame();
  }

  /** Lewa i prawa połowa ekranu skręca, obie naraz hamują. Przyciski na dole do tego nie należą. */
  private readControls(): Controls {
    const bottom = this.footerY() - 80;
    const pressed = this.input.manager.pointers.filter(({ isDown, y }) => isDown && y < bottom);
    const middle = this.scale.width / 2;
    const left = pressed.some(({ x }) => x < middle) || !!this.keys?.left.isDown;
    const right = pressed.some(({ x }) => x >= middle) || !!this.keys?.right.isDown;
    this.drawPads(left, right);
    return { steer: Number(right) - Number(left), brake: (left && right) || !!this.keys?.down.isDown };
  }

  /** Zmienia etap gry i rysuje ekran od nowa. */
  private show(phase: Phase): void {
    this.round.phase = phase;
    this.scene.restart(this.round);
  }

  private pauseOrRedraw(): void {
    const { phase } = this.round;
    this.show(phase === 'racing' || phase === 'countdown' ? 'paused' : phase);
  }

  private startDriving(): void {
    const { phase, countdown } = this.round;
    if (phase === 'ready' || phase === 'paused') this.show(countdown > 0 ? 'countdown' : 'racing');
  }

  private pressMainButton(): void {
    const { phase, race } = this.round;
    if (phase === 'finished') this.scene.restart({ trackId: race.course.track.id });
    else if (phase === 'racing' || phase === 'countdown') this.show('paused');
    else this.startDriving();
  }

  /** Dodatkowe miejsce na ekranach wyższych niż 1920. */
  private spare(): number {
    return this.scale.height - 1920;
  }

  private viewPlace(): { left: number; top: number; width: number; height: number } {
    const width = Math.min(this.scale.width - 80, 1800);
    const top = VIEW_TOP + this.spare() * 0.2;
    return { left: (this.scale.width - width) / 2, top, width, height: this.padsTop() - 40 - top };
  }

  private padsTop(): number {
    return this.footerY() - 105 - PADS_HEIGHT;
  }

  private footerY(): number {
    return this.scale.height - 110 - this.spare() * 0.15;
  }

  private addWorld(): void {
    const { race } = this.round;
    const { track } = race.course;
    const height = groundHeight(track.height);
    // Ślady opon są na osobnym obrazku, który przetrwa pauzę i obrót telefonu.
    this.skids = this.textures.exists(SKIDS)
      ? (this.textures.get(SKIDS) as Phaser.Textures.DynamicTexture)
      : this.textures.addDynamicTexture(SKIDS, track.width, height)!;
    this.skids.setFilter(Phaser.Textures.FilterMode.NEAREST);

    this.shadows = race.cars.map(() => this.add.image(0, 0, SHADOW_IMAGE, 0).setAlpha(0.35));
    this.cars = race.cars.map((_, i) => this.add.image(0, 0, `${CAR_IMAGE}${i}`, 0));
    this.world = this.add
      .container(0, 0, [
        this.add.image(0, 0, groundImage(track.theme)).setOrigin(0),
        this.add.image(0, 0, SKIDS).setOrigin(0).setAlpha(0.6),
        ...this.shadows,
        ...this.cars,
      ])
      .setScale(PIXEL);
  }

  /** Tło wokół trasy zasłania wszystko, co wystaje poza okno wyścigu. */
  private addFrame(): void {
    const { width, height } = this.scale;
    const view = this.viewPlace();
    const right = view.left + view.width;
    const bottom = view.top + view.height;
    this.add
      .graphics()
      .fillStyle(COLORS.background)
      .fillRect(0, 0, width, view.top)
      .fillRect(0, bottom, width, height - bottom)
      .fillRect(0, view.top, view.left, view.height)
      .fillRect(right, view.top, width - right, view.height)
      .fillStyle(COLORS.boardLine)
      .fillRect(view.left - FRAME, view.top - FRAME, view.width + 2 * FRAME, FRAME)
      .fillRect(view.left - FRAME, bottom, view.width + 2 * FRAME, FRAME)
      .fillRect(view.left - FRAME, view.top, FRAME, view.height)
      .fillRect(right, view.top, FRAME, view.height);
  }

  private addHeader(): void {
    const x = this.scale.width / 2;
    const y = 50 + this.spare() * 0.12;
    const addNumber = (offset: number, label: string, color: string) => {
      this.add.text(x + offset, y, label, { fontFamily: TEXT_FONT, fontSize: 56, color }).setOrigin(0.5, 0);
      return this.add
        .text(x + offset, y + 62, '', { fontFamily: TITLE_FONT, fontSize: 48, color })
        .setOrigin(0.5, 0);
    };
    this.positionText = addNumber(-360, 'Miejsce', COLORS.accent);
    this.lapText = addNumber(-30, 'Okrążenie', COLORS.text);
    this.timeText = addNumber(330, 'Czas', COLORS.text);
  }

  /** Mała mapa w rogu, bo na ekranie mieści się tylko kawałek trasy. */
  private addMap(): void {
    const { track, samples } = this.round.race.course;
    const view = this.viewPlace();
    const scale = this.mapScale();
    const width = track.width * scale;
    const x = view.left + view.width - width - 16;
    const y = view.top + 16;
    this.add
      .graphics({ x, y })
      .fillStyle(COLORS.background, 0.7)
      .fillRect(0, 0, width, track.height * scale)
      .lineStyle(12, COLORS.stripes[4]!)
      .strokePoints(
        samples.map((sample) => new Phaser.Math.Vector2(sample.x * scale, sample.y * scale)),
        true,
      );
    this.dots = this.add.graphics({ x, y });
  }

  private mapScale(): number {
    const { width, height } = this.round.race.course.track;
    return 230 / Math.max(width, height);
  }

  /** Napisy na trasie: odliczanie w środku i podpowiedź na dole. */
  private addSpeech(): void {
    const { left, top, width, height } = this.viewPlace();
    this.bigText = this.add
      .text(left + width / 2, top + height * 0.33, '', { fontFamily: TITLE_FONT, fontSize: 160, color: COLORS.title })
      .setOrigin(0.5)
      .setShadow(10, 10, COLORS.titleShadow, 0);
    this.hintText = this.add
      .text(left + width / 2, top + height - 30, '', {
        fontFamily: TEXT_FONT,
        fontSize: 68,
        color: COLORS.text,
        backgroundColor: '#17143acc',
        padding: { x: 28, y: 12 },
        align: 'center',
      })
      .setOrigin(0.5, 1);
  }

  private hint(): string {
    const { phase, race } = this.round;
    switch (phase) {
      case 'ready':
        return `${race.course.track.name}: ${LAPS} okrążenia, 3 rywali.\nDotknij, żeby zacząć`;
      case 'countdown':
        return 'Trzymaj strzałkę, żeby skręcać.\nObie naraz to hamulec';
      case 'paused':
        return 'Pauza. Dotknij, by jechać dalej';
      case 'racing':
        return goesBackwards(race) ? 'Zły kierunek! Zawróć' : '';
      case 'finished':
        return '';
    }
  }

  private bigWord(): string {
    const { phase, countdown, race } = this.round;
    if (phase === 'countdown') return `${Math.ceil(countdown)}`;
    return phase === 'racing' && race.time < 0.8 ? 'START' : '';
  }

  private addPads(): void {
    this.pads = [-1, 1].map((side) =>
      this.add.graphics({ x: this.scale.width / 2 + side * 255, y: this.padsTop() }),
    );
    this.pressed = [];
    this.drawPads(false, false);
  }

  /** Ta sama ramka co w przyciskach i pikselowa strzałka. Wciśnięta zamienia kolory. */
  private drawPads(...pressed: boolean[]): void {
    const width = 490;
    this.pads.forEach((pad, index) => {
      if (this.pressed[index] === pressed[index]) return;
      const side = index ? 1 : -1;
      pad
        .clear()
        .fillStyle(COLORS.buttonBorder)
        .fillRect(-width / 2 + 8, 0, width - 16, PADS_HEIGHT)
        .fillRect(-width / 2, 8, width, PADS_HEIGHT - 16)
        .fillStyle(pressed[index] ? COLORS.buttonBorder : COLORS.button)
        .fillRect(-width / 2 + 8, 8, width - 16, PADS_HEIGHT - 16)
        .fillStyle(pressed[index] ? COLORS.background : COLORS.buttonBorder);
      for (let i = 0; i < 6; i++) {
        const half = (i + 1) * 16;
        pad.fillRect(side * (80 - i * 16) - 8, PADS_HEIGHT / 2 - half, 16, 2 * half);
      }
      pad.fillRect(side > 0 ? -88 : -8, PADS_HEIGHT / 2 - 32, 96, 64);
    });
    this.pressed = pressed;
  }

  private addResult(): void {
    this.pads = [];
    const { race, position, newRecord } = this.round;
    const x = this.scale.width / 2;
    const y = this.padsTop();
    this.add
      .text(x, y + 60, position === 1 ? 'Wygrana!' : `${position}. miejsce`, {
        fontFamily: TITLE_FONT,
        fontSize: 80,
        color: position === 1 ? COLORS.accent : COLORS.title,
      })
      .setOrigin(0.5)
      .setShadow(5, 5, COLORS.titleShadow, 0);
    const best = loadResult(race.course.track.id).best ?? race.time;
    this.add
      .text(x, y + 210, `Czas ${formatTime(race.time)}\n${newRecord ? 'Nowy rekord trasy!' : `Rekord ${formatTime(best)}`}`, {
        fontFamily: TEXT_FONT,
        fontSize: 76,
        color: COLORS.text,
        align: 'center',
      })
      .setOrigin(0.5);
  }

  private drawGame(): void {
    const { race, phase, position } = this.round;
    const { course, cars } = race;
    this.positionText.setText(`${phase === 'finished' ? position : playerPosition(race)}/${cars.length}`);
    this.lapText.setText(`${playerLap(race)}/${LAPS}`);
    this.timeText.setText(formatTime(race.time));
    this.bigText.setText(this.bigWord());
    const hint = this.hint();
    this.hintText.setText(hint).setVisible(hint !== '');

    cars.forEach((car, i) => {
      const ground = heightAt(course, car.place);
      const frame = carFrame(car.angle, car.flying ? 0 : car.slope);
      this.shadows[i]!.setPosition(car.x, screenY(car.y, ground)).setFrame(frame);
      this.cars[i]!.setPosition(car.x, screenY(car.y, car.z)).setFrame(frame);
      this.drawSkids(car, i, ground);
    });
    this.skids.render();
    // Bliższe auta zasłaniają dalsze.
    cars
      .map((car, i) => ({ y: car.y, image: this.cars[i]! }))
      .sort((a, b) => a.y - b.y)
      .forEach(({ image }) => this.world.bringToTop(image));

    this.dots.clear();
    const scale = this.mapScale();
    for (let i = cars.length - 1; i >= 0; i--) {
      const size = i ? 16 : 24;
      this.dots
        .fillStyle(COLORS.floor)
        .fillRect(cars[i]!.x * scale - size / 2 - 4, cars[i]!.y * scale - size / 2 - 4, size + 8, size + 8)
        .fillStyle(COLORS.cars[i]!)
        .fillRect(cars[i]!.x * scale - size / 2, cars[i]!.y * scale - size / 2, size, size);
    }
    this.moveView();
  }

  /** Dwa ciemne pasy za tylnymi kołami. Zostają na torze do końca wyścigu. */
  private drawSkids(car: Car, index: number, ground: number): void {
    if (!car.skidding) {
      this.lastSkids[index] = null;
      return;
    }
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    const wheels = [-5, 5].map((side) => ({
      x: car.x - cos * 6 - sin * side,
      y: screenY(car.y - sin * 6 + cos * side, ground),
    }));
    const last = this.lastSkids[index];
    wheels.forEach((wheel, i) => {
      const from = last?.[i] ?? wheel;
      const steps = Math.max(1, Math.ceil(Math.hypot(wheel.x - from.x, wheel.y - from.y)));
      for (let step = 1; step <= steps; step++) {
        const x = Math.round(from.x + ((wheel.x - from.x) * step) / steps);
        const y = Math.round(from.y + ((wheel.y - from.y) * step) / steps);
        this.skids.fill(COLORS.floor, 1, x - 1, y, 2, 1);
      }
    });
    this.lastSkids[index] = wheels;
  }

  /** Widok jedzie za graczem i pokazuje więcej drogi przed nim, ale nie wychodzi poza trasę. */
  private moveView(): void {
    const { cars, course } = this.round.race;
    const player = cars[0]!;
    const view = this.viewPlace();
    const width = view.width / PIXEL;
    const height = view.height / PIXEL;
    const keepInside = (value: number, size: number, limit: number) =>
      size >= limit ? (limit - size) / 2 : Phaser.Math.Clamp(value - size / 2, 0, limit - size);
    const left = keepInside(player.x + player.vx * 0.3, width, course.track.width);
    const top = keepInside(
      screenY(player.y, 0) + player.vy * VIEW * 0.4,
      height,
      groundHeight(course.track.height),
    );
    this.world.setPosition(view.left - left * PIXEL, view.top - top * PIXEL);
  }

  private addFooter(): void {
    const { width } = this.scale;
    const { phase } = this.round;
    const y = this.footerY();
    const menu = { y, label: 'Trasy', onPress: () => this.scene.start('raceTracks') };
    if (phase === 'ready') {
      addButton(this, { ...menu, x: width / 2, width: 460 });
      return;
    }
    addButton(this, { ...menu, x: width / 2 - 290, width: 370 });
    addButton(this, {
      x: width / 2 + 195,
      y,
      width: 560,
      label: { countdown: 'Pauza', racing: 'Pauza', paused: 'Jedź dalej', finished: 'Jeszcze raz' }[phase],
      highlighted: phase === 'paused' || phase === 'finished',
      onPress: () => this.pressMainButton(),
    });
  }
}
