import type * as Phaser from 'phaser';
import { clamp, lightOn, Picture, ramp, shade, type Rgb } from '../race/paint';

/** Piłka w biało-czerwoną kratkę odbija się od krawędzi do krawędzi, jak w słynnym demie z pierwszej Amigi. */

const SIZE = 168;
const RED = ramp(0x50041c, 0xb01030, 0xec2438, 0xff6c5c, 0xffd8c8);
const WHITE = ramp(0x5c5c88, 0xb4b4d4, 0xf0f0fc, 0xffffff, 0xffffff);
/** Tyle pól jest dookoła i od bieguna do bieguna. */
const AROUND = 16;
const DOWN = 8;
/** Obrót o dwa pola wygląda tak samo jak początek, więc tyle klatek wystarcza na obrót bez końca. */
export const BALL_FRAMES = 14;
const TILT = -0.3;
const GRAVITY = 1500;
const SPEED = 230;
/** Po odbiciu kursorem piłka przez tyle sekund nie reaguje na następne, żeby nie obiła się o mysz, która ją dogania. */
const REST = 0.25;
/** Najsłabsze i najmocniejsze odbicie kursorem. Im szybsza mysz, tym mocniej. */
const WEAKEST = 750;
const STRONGEST = 1900;
/** Obrót w polach na sekundę. */
const SPIN = 5;

/** Maluje piłkę o podanej średnicy, ze wszystkimi klatkami obrotu, i zwraca nazwę obrazka. */
export function paintBall(scene: Phaser.Scene, size: number): string {
  const name = `ball-${size}`;
  if (scene.textures.exists(name)) return name;
  const radius = size / 2 - 2;
  const picture = new Picture(size * BALL_FRAMES, size);
  const [cos, sin] = [Math.cos(TILT), Math.sin(TILT)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [px, py] = [(x + 0.5 - size / 2) / radius, (y + 0.5 - size / 2) / radius];
      const away = Math.hypot(px, py);
      const cover = clamp((1 - away) * radius + 0.5);
      if (!cover) continue;
      const nz = Math.sqrt(Math.max(0, 1 - away * away));
      const light = lightOn(px, py, nz);
      const back = clamp((px + py) * 0.7 - 0.4) * 0.25;
      const bright = 0.2 + light * 0.56 + back + 0.6 * light ** 28;
      const [red, white] = [shade(RED, bright), shade(WHITE, bright)];
      for (let frame = 0; frame < BALL_FRAMES; frame++) {
        // Cztery próbki na piksel wygładzają krawędzie kratki.
        let part = 0;
        for (const [dx, dy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) {
          const [sx, sy] = [px + dx / radius, py + dy / radius];
          const sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
          const [across, up] = [sx * cos + sy * sin, sy * cos - sx * sin];
          const lap = (Math.atan2(across, sz) / (2 * Math.PI)) * AROUND - (frame / BALL_FRAMES) * 2;
          const row = (Math.acos(clamp(up, -1, 1)) / Math.PI) * DOWN;
          if ((Math.floor(lap + 100) + Math.floor(row)) % 2) part += 0.25;
        }
        const color = red.map((value, i) => value + (white[i]! - value) * part) as unknown as Rgb;
        picture.set(frame * size + x, y, color, cover);
      }
    }
  }
  picture.addFramesTo(scene, name, size);
  return name;
}

interface Place {
  size: number;
  /** Wysokość, na której piłka odbija się poza przyciskiem. */
  floor: number;
  /** Przycisk, po którym piłka też skacze. */
  step: { x: number; y: number; width: number };
}

export class Ball {
  private readonly image: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly half: number;
  private speedX = SPEED;
  private speedY = 0;
  /** Strona, w którą piłka toczy się sama, gdy siła uderzenia minie. */
  private side = 1;
  private spin = 0;
  /** Kursor myszy teraz i w poprzedniej klatce. Bez myszy albo poza grą jest pusty. */
  private mouse: { x: number; y: number } | null = null;
  /** Gdzie był kursor w poprzedniej klatce, licząc od środka piłki. */
  private lastGap: { x: number; y: number } | null = null;
  private rest = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly place: Place,
  ) {
    const { floor, size } = place;
    this.half = size / 2;
    this.shadow = scene.add.ellipse(0, floor, size * 0.9, size * 0.17, 0x080618, 0.4);
    this.image = scene.add.image(this.half, floor - size * 2, paintBall(scene, SIZE), 0).setDisplaySize(size, size).setInteractive();
    this.image.on('pointerdown', () => this.kick());
    // Wydarzenia ekranu znikają razem z nim, więc nie trzeba ich tu wyłączać.
    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => (this.mouse = pointer.wasTouch ? null : { x: pointer.worldX, y: pointer.worldY }));
    scene.input.on('gameout', () => (this.mouse = null));
    this.update(0);
  }

  /** Sam kursor, bez naciskania, uderza piłkę, a ona odlatuje dokładnie w stronę przeciwną do miejsca uderzenia. */
  private meetMouse(seconds: number): void {
    const { mouse, image } = this;
    const reach = this.half + 2;
    const gap = mouse && { x: mouse.x - image.x, y: mouse.y - image.y };
    const from = this.lastGap;
    this.lastGap = gap;
    this.rest -= seconds;
    if (!gap || !from || this.rest > 0) return;
    // Szybka mysz w jednej klatce wpada w głąb piłki albo ją mija, więc liczy się punkt, w którym jej droga pierwszy raz dotyka brzegu.
    // Droga jest liczona względem piłki, więc działa też wtedy, gdy to piłka wpada na stojący kursor.
    const way = { x: gap.x - from.x, y: gap.y - from.y };
    const length = way.x ** 2 + way.y ** 2;
    const toward = from.x * way.x + from.y * way.y;
    const outside = from.x ** 2 + from.y ** 2 - reach ** 2;
    const root = toward ** 2 - length * outside;
    if (outside <= 0 || toward >= 0 || root < 0) return;
    const part = (-toward - Math.sqrt(root)) / length;
    if (part > 1) return;
    const away = { x: -(from.x + way.x * part) / reach, y: -(from.y + way.y * part) / reach };
    const force = seconds > 0 ? (way.x * away.x + way.y * away.y) / seconds : 0;
    const speed = clamp(WEAKEST + force * 0.35, WEAKEST, STRONGEST);
    this.speedX = away.x * speed;
    this.speedY = away.y * speed;
    if (Math.abs(away.x) > 0.1) this.side = Math.sign(away.x);
    this.rest = REST;
  }

  /** Dotknięta piłka wyskakuje wysoko i zaczyna lecieć w drugą stronę. */
  private kick(): void {
    this.jump(this.place.size * 6);
    this.turn(-this.side);
  }

  private turn(side: number): void {
    this.side = side;
    this.speedX = side * Math.abs(this.speedX);
  }

  private jump(height: number): void {
    this.speedY = -Math.sqrt(2 * GRAVITY * height);
  }

  private isOverStep(x: number): boolean {
    const { step } = this.place;
    return Math.abs(x - step.x) < step.width / 2 + this.half * 0.4;
  }

  update(seconds: number): void {
    this.meetMouse(seconds);
    const { image, shadow, half } = this;
    const { floor, step, size } = this.place;
    // Po mocnym uderzeniu piłka powoli wraca do zwykłej prędkości.
    this.speedX += (this.side * SPEED - this.speedX) * (1 - Math.exp(-1.1 * seconds));
    const x = image.x + this.speedX * seconds;
    const isBlocked = this.isOverStep(x) && !this.isOverStep(image.x) && image.y + half > step.y + 10;
    // Od ściany i od boku przycisku piłka odbija się w drugą stronę.
    if (isBlocked) this.turn(-Math.sign(this.speedX));
    else {
      image.x = x;
      if (x > this.scene.scale.width - half) this.turn(-1);
      else if (x < half) this.turn(1);
    }
    const ground = this.isOverStep(image.x) ? step.y : floor;
    this.speedY += GRAVITY * seconds;
    image.y += this.speedY * seconds;
    // Podbijana raz za razem piłka nie może uciec ponad ekran.
    if (image.y < half && this.speedY < 0) {
      image.y = half;
      this.speedY *= -0.5;
    }
    if (image.y > ground - half && this.speedY > 0) {
      image.y = ground - half;
      // Z podłogi skacze tak wysoko, żeby zawsze wpaść na przycisk.
      this.jump(size * 1.3 + (ground === floor ? floor - step.y : 0));
    }
    this.spin = (this.spin + ((this.speedX / SPEED) * SPIN * seconds) / 2 + 1) % 1;
    image.setFrame(Math.floor(this.spin * BALL_FRAMES) % BALL_FRAMES);
    const near = clamp(1 - (ground - half - image.y) / (size * 4));
    shadow.setPosition(image.x, ground + 2).setScale(0.6 + near * 0.4).setAlpha(0.25 + near * 0.75);
  }
}
