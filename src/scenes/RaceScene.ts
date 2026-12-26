import * as Phaser from 'phaser';
import { PIXEL } from '../pixels';
import { carFrame, carImage, directionFrame, paintPortrait, portraitImage, SHADOW_IMAGE } from '../race/carArt';
import { MODELS, type CarModel } from '../race/garage';
import { GROUND_IMAGE, isGroundReady } from '../race/ground';
import { addPanel, BEAM_IMAGE, padImage, PUFF_FRAMES, PUFF_IMAGE } from '../race/hud';
import { formatTime, loadCar, loadResult, saveFinish } from '../race/results';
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
import { SCENERY } from '../race/scenery';
import { heightAt, ROAD, TRACKS, type Track } from '../race/tracks';
import { DETAIL, screenY, VIEW, viewHeight } from '../race/view';
import { COLORS, TEXT_FONT, TITLE_FONT } from '../theme';
import { addButton, onResize } from '../ui';

/** Jednostka trasy na ekranie. */
const UNIT = PIXEL * DETAIL;
const VIEW_TOP = 215;
const PAD = { width: 492, height: 328 };
/** Dłuższa klatka, na przykład po przycięciu, nie może przerzucić aut przez pół trasy. */
const MAX_FRAME = 50;
const COUNTDOWN = 3;
const SKIDS = 'race-skids';
/** Kłęby dymu: ile naraz, jak długo żyją i co ile sekund wylatuje nowy. */
const PUFFS = 48;
const PUFF_LIFE = 0.7;
const PUFF_EVERY = 0.045;

type Phase = 'ready' | 'countdown' | 'racing' | 'paused' | 'finished';

interface Round {
  race: Race;
  phase: Phase;
  /** Ile sekund zostało do startu. */
  countdown: number;
  position: number;
  newRecord: boolean;
  /** Auto wygrane w tym wyścigu. */
  prize: CarModel | null;
}

interface Puff {
  image: Phaser.GameObjects.Image;
  /** Od 0 do 1, a od 1 kłębu nie widać. */
  age: number;
  driftX: number;
  driftY: number;
}

/** Wyścig z trzema rywalami: gaz jest stały, gracz skręca, hamuje i jeździ bokiem. */
export class RaceScene extends Phaser.Scene {
  private round!: Round;
  /** Trasa jeszcze się maluje na osobnym ekranie, więc tu nie ma czego rysować. */
  private isLoading = false;
  private world!: Phaser.GameObjects.Container;
  private skids!: Phaser.Textures.DynamicTexture;
  private cars: Phaser.GameObjects.Image[] = [];
  private shadows: Phaser.GameObjects.Image[] = [];
  /** Ostatnie ślady tylnych kół każdego auta albo null, gdy opony nie piszczą. */
  private lastSkids: ({ x: number; y: number }[] | null)[] = [];
  private beams: Phaser.GameObjects.Image[] = [];
  private marker!: Phaser.GameObjects.Graphics;
  private puffs: Puff[] = [];
  private sincePuff: number[] = [];
  private wasFlying: boolean[] = [];
  private pads: Phaser.GameObjects.Image[] = [];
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
    this.sincePuff = [];
    this.wasFlying = [];
    this.isLoading = false;
    if (data.race) {
      this.round = data as Round;
      return;
    }
    const track = TRACKS.find(({ id }) => id === data.trackId) ?? TRACKS[0]!;
    this.round = {
      race: newRace(track, loadCar()),
      phase: 'ready',
      countdown: COUNTDOWN,
      position: 0,
      newRecord: false,
      prize: null,
    };
    if (this.textures.exists(SKIDS)) this.textures.remove(SKIDS);
  }

  create(): void {
    const { cars, course } = this.round.race;
    if (!isGroundReady(this, course.track.id) || cars.some(({ model }) => !this.textures.exists(carImage(model)))) {
      this.isLoading = true;
      this.scene.start('raceLoading', { trackId: course.track.id });
      return;
    }
    // Skręcanie i hamowanie dwoma palcami naraz.
    if (this.input.manager.pointersTotal < 3) this.input.addPointer(3 - this.input.manager.pointersTotal);

    this.addWorld();
    addPanel(this, this.viewPlace());
    this.addHeader();
    this.addMap();
    this.addSpeech();
    if (this.round.phase === 'finished') this.addResult();
    else this.addPads();
    this.addFooter();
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
    if (this.isLoading) return;
    const { round } = this;
    const { race } = round;
    const seconds = Math.min(delta, MAX_FRAME) / 1000;
    this.movePuffs(seconds);
    if (round.phase === 'countdown') {
      round.countdown -= seconds;
      if (round.countdown <= 0) round.phase = 'racing';
    } else if (round.phase === 'racing') {
      drive(race, this.readControls(), seconds);
      if (race.finished) {
        round.position = playerPosition(race);
        const { id } = race.course.track;
        const won = round.position === 1;
        // Nagrodą jest auto, ale tylko za pierwszą wygraną na trasie.
        round.prize = (won && !loadResult(id).wins && MODELS.find(({ prize }) => prize === id)) || null;
        round.newRecord = saveFinish(id, race.time, won);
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
    return this.footerY() - 105 - PAD.height;
  }

  private footerY(): number {
    return this.scale.height - 110 - this.spare() * 0.15;
  }

  private addWorld(): void {
    const { race } = this.round;
    const { track } = race.course;
    const { night } = SCENERY[track.id];
    // Ślady opon są na osobnym obrazku, który przetrwa pauzę i obrót telefonu.
    this.skids = this.textures.exists(SKIDS)
      ? (this.textures.get(SKIDS) as Phaser.Textures.DynamicTexture)
      : this.textures.addDynamicTexture(SKIDS, track.width * DETAIL, viewHeight(track.height) * DETAIL)!;
    this.skids.setFilter(Phaser.Textures.FilterMode.NEAREST);

    const picture = (name: string) => this.add.image(0, 0, name, 0).setScale(1 / DETAIL);
    this.beams = night
      ? race.cars.map(() => picture(BEAM_IMAGE).setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7))
      : [];
    this.shadows = race.cars.map(() => picture(SHADOW_IMAGE));
    this.cars = race.cars.map(({ model }) => picture(carImage(model)));
    this.puffs = Array.from({ length: PUFFS }, () => ({ image: picture(PUFF_IMAGE).setVisible(false), age: 1, driftX: 0, driftY: 0 }));
    // Strzałka nad autem gracza.
    this.marker = this.add
      .graphics()
      .fillStyle(COLORS.floor)
      .fillTriangle(-5.5, -5, 5.5, -5, 0, 2.5)
      .fillStyle(COLORS.stripes[4]!)
      .fillTriangle(-4, -4.2, 4, -4.2, 0, 1);
    this.world = this.add
      .container(0, 0, [
        picture(GROUND_IMAGE).setOrigin(0),
        picture(SKIDS).setOrigin(0).setAlpha(0.5),
        ...this.beams,
        ...this.shadows,
        ...this.cars,
        ...this.puffs.map(({ image }) => image),
        this.marker,
      ])
      .setScale(UNIT);
  }

  private addHeader(): void {
    const x = this.scale.width / 2;
    const y = 50 + this.spare() * 0.12;
    const addNumber = (offset: number, label: string, color: string) => {
      this.add.text(x + offset, y, label, { fontFamily: TEXT_FONT, fontSize: 56, color }).setOrigin(0.5, 0);
      return this.add
        .text(x + offset, y + 62, '', { fontFamily: TITLE_FONT, fontSize: 48, color })
        .setOrigin(0.5, 0)
        .setShadow(4, 4, '#0b0814', 0);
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
    const y = this.padsTop() + PAD.height / 2;
    this.pads = [-1, 1].map((side) => this.add.image(this.scale.width / 2 + side * 255, y, '').setScale(PIXEL));
    this.pressed = [];
    this.drawPads(false, false);
  }

  private drawPads(...pressed: boolean[]): void {
    this.pads.forEach((pad, i) => {
      if (this.pressed[i] === pressed[i]) return;
      pad.setTexture(padImage(this, i ? 'right' : 'left', !!pressed[i], PAD.width, PAD.height));
    });
    this.pressed = pressed;
  }

  private addResult(): void {
    this.pads = [];
    const { race, position, newRecord, prize } = this.round;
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
    if (prize) {
      paintPortrait(this, prize);
      this.add.image(x - 330, y + 215, portraitImage(prize)).setScale(PIXEL * 1.5);
      this.add
        .text(x - 170, y + 210, `Nowe auto: ${prize.name}!\nCzas ${formatTime(race.time)}`, {
          fontFamily: TEXT_FONT,
          fontSize: 72,
          color: COLORS.text,
        })
        .setOrigin(0, 0.5);
      return;
    }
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
      // W locie auto zadziera przód przy wznoszeniu, a opuszcza go przy opadaniu.
      const slope = car.flying ? car.vz / 200 : car.slope;
      // Cień leży trochę w prawo i w dół, a pod lecącym autem odsuwa się i blednie.
      const lift = car.z - ground;
      this.shadows[i]!.setPosition(car.x + 1.5 + lift * 0.5, screenY(car.y, ground) + 1.2 + lift * 0.2)
        .setFrame(directionFrame(car.angle))
        .setAlpha(1 / (1 + lift * 0.06));
      this.cars[i]!.setPosition(car.x, screenY(car.y, car.z)).setFrame(carFrame(car.angle, slope));
      this.beams[i]?.setPosition(car.x + Math.cos(car.angle) * 9, screenY(car.y + Math.sin(car.angle) * 9, ground));
      this.beams[i]?.setRotation(Math.atan2(Math.sin(car.angle) * VIEW, Math.cos(car.angle)));
      this.drawSkids(car, i, ground);
    });
    this.skids.render();
    // Bliższe auta zasłaniają dalsze.
    cars
      .map((car, i) => ({ y: car.y, image: this.cars[i]! }))
      .sort((a, b) => a.y - b.y)
      .forEach(({ image }) => this.world.bringToTop(image));
    for (const { image, age } of this.puffs) if (age < 1) this.world.bringToTop(image);
    const [player] = cars;
    this.world.bringToTop(this.marker);
    this.marker.setPosition(player!.x, screenY(player!.y, player!.z) - 13 + Math.sin(this.time.now / 160)).setVisible(phase !== 'finished');

    this.dots.clear();
    const scale = this.mapScale();
    for (let i = cars.length - 1; i >= 0; i--) {
      const size = i ? 14 : 22;
      this.dots
        .fillStyle(i ? COLORS.floor : 0xffffff)
        .fillRect(cars[i]!.x * scale - size / 2 - 4, cars[i]!.y * scale - size / 2 - 4, size + 8, size + 8)
        .fillStyle(cars[i]!.model.color)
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
    // W pikselach obrazka ze śladami.
    const wheels = [-4.6, 4.6].map((side) => ({
      x: (car.x - cos * 6.5 - sin * side) * DETAIL,
      y: screenY(car.y - sin * 6.5 + cos * side, ground) * DETAIL,
    }));
    const last = this.lastSkids[index];
    wheels.forEach((wheel, i) => {
      const from = last?.[i] ?? wheel;
      const steps = Math.max(1, Math.ceil(Math.hypot(wheel.x - from.x, wheel.y - from.y) / 1.5));
      for (let step = 1; step <= steps; step++) {
        const x = Math.round(from.x + ((wheel.x - from.x) * step) / steps);
        const y = Math.round(from.y + ((wheel.y - from.y) * step) / steps);
        this.skids.fill(COLORS.floor, 1, x - 1, y - 1, 3, 2);
      }
    });
    this.lastSkids[index] = wheels;
  }

  /** Dym spod piszczących opon, kurz z pobocza i chmura przy lądowaniu. */
  private movePuffs(seconds: number): void {
    const { race, phase } = this.round;
    if (phase !== 'racing' && phase !== 'finished') return;
    const { dust } = SCENERY[race.course.track.id];
    race.cars.forEach((car, i) => {
      const isOff = Math.abs(car.place.side) > ROAD + 3;
      const speed = Math.hypot(car.vx, car.vy);
      const hasLanded = this.wasFlying[i] && !car.flying;
      this.wasFlying[i] = car.flying;
      this.sincePuff[i] = (this.sincePuff[i] ?? 0) + seconds;
      const tint = isOff ? dust : 0xffffff;
      if (hasLanded && speed > 60) for (let n = 0; n < 4; n++) this.addPuff(car, tint);
      if (car.flying || this.sincePuff[i]! < PUFF_EVERY) return;
      if (car.skidding || (isOff && speed > 40)) {
        this.addPuff(car, tint);
        this.sincePuff[i] = 0;
      }
    });
    for (const puff of this.puffs) {
      if (puff.age >= 1) continue;
      puff.age += seconds / PUFF_LIFE;
      puff.image.x += puff.driftX * seconds;
      puff.image.y += (puff.driftY - 9) * seconds;
      puff.image.setVisible(puff.age < 1).setFrame(Math.min(PUFF_FRAMES - 1, Math.floor(puff.age * PUFF_FRAMES)));
    }
  }

  private addPuff(car: Car, tint: number): void {
    const puff = this.puffs.find(({ age }) => age >= 1);
    if (!puff) return;
    const side = Math.random() < 0.5 ? -4.6 : 4.6;
    const spread = () => (Math.random() - 0.5) * 5;
    puff.age = 0;
    puff.driftX = car.vx * 0.12 + spread() * 3;
    puff.driftY = car.vy * 0.12 * VIEW + spread() * 2;
    const x = car.x - Math.cos(car.angle) * 7 - Math.sin(car.angle) * side + spread();
    const y = car.y - Math.sin(car.angle) * 7 + Math.cos(car.angle) * side + spread();
    puff.image.setPosition(x, screenY(y, car.z)).setTint(tint).setFrame(0).setVisible(true);
  }

  /** Widok jedzie za graczem i pokazuje więcej drogi przed nim, ale nie wychodzi poza trasę. */
  private moveView(): void {
    const { cars, course } = this.round.race;
    const player = cars[0]!;
    const view = this.viewPlace();
    const width = view.width / UNIT;
    const height = view.height / UNIT;
    const keepInside = (value: number, size: number, limit: number) =>
      size >= limit ? (limit - size) / 2 : Phaser.Math.Clamp(value - size / 2, 0, limit - size);
    const left = keepInside(player.x + player.vx * 0.3, width, course.track.width);
    const top = keepInside(
      screenY(player.y, 0) + player.vy * VIEW * 0.4,
      height,
      viewHeight(course.track.height),
    );
    this.world.setPosition(view.left - left * UNIT, view.top - top * UNIT);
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
