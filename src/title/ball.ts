import type * as Phaser from 'phaser';
import { clamp, lightOn, Picture, ramp, shade, type Rgb } from '../race/paint';

/** Piłka w biało-czerwoną kratkę odbija się od krawędzi do krawędzi, jak w słynnym demie z pierwszej Amigi. */

const SIZE = 168;
const RADIUS = SIZE / 2 - 2;
const RED = ramp(0x50041c, 0xb01030, 0xec2438, 0xff6c5c, 0xffd8c8);
const WHITE = ramp(0x5c5c88, 0xb4b4d4, 0xf0f0fc, 0xffffff, 0xffffff);
/** Tyle pól jest dookoła i od bieguna do bieguna. */
const AROUND = 16;
const DOWN = 8;
/** Obrót o dwa pola wygląda tak samo jak początek, więc tyle klatek wystarcza na obrót bez końca. */
const FRAMES = 14;
const TILT = -0.3;
const GRAVITY = 1500;
const SPEED = 230;
/** Po odbiciu kursorem piłka przez tyle sekund nie reaguje na następne, żeby nie drżała w miejscu. */
const REST = 0.18;
/** Obrót w polach na sekundę. */
const SPIN = 5;

function paint(scene: Phaser.Scene): void {
  if (scene.textures.exists('title-ball')) return;
  const picture = new Picture(SIZE * FRAMES, SIZE);
  const [cos, sin] = [Math.cos(TILT), Math.sin(TILT)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [px, py] = [(x + 0.5 - SIZE / 2) / RADIUS, (y + 0.5 - SIZE / 2) / RADIUS];
      const away = Math.hypot(px, py);
      const cover = clamp((1 - away) * RADIUS + 0.5);
      if (!cover) continue;
      const nz = Math.sqrt(Math.max(0, 1 - away * away));
      const light = lightOn(px, py, nz);
      const back = clamp((px + py) * 0.7 - 0.4) * 0.25;
      const bright = 0.2 + light * 0.56 + back + 0.6 * light ** 28;
      const [red, white] = [shade(RED, bright), shade(WHITE, bright)];
      for (let frame = 0; frame < FRAMES; frame++) {
        // Cztery próbki na piksel wygładzają krawędzie kratki.
        let part = 0;
        for (const [dx, dy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) {
          const [sx, sy] = [px + dx / RADIUS, py + dy / RADIUS];
          const sz = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));
          const [across, up] = [sx * cos + sy * sin, sy * cos - sx * sin];
          const lap = (Math.atan2(across, sz) / (2 * Math.PI)) * AROUND - (frame / FRAMES) * 2;
          const row = (Math.acos(clamp(up, -1, 1)) / Math.PI) * DOWN;
          if ((Math.floor(lap + 100) + Math.floor(row)) % 2) part += 0.25;
        }
        const color = red.map((value, i) => value + (white[i]! - value) * part) as unknown as Rgb;
        picture.set(frame * SIZE + x, y, color, cover);
      }
    }
  }
  picture.addFramesTo(scene, 'title-ball', SIZE);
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
  private speedY = 0;
  private side = 1;
  private spin = 0;
  /** Kursor myszy teraz i w poprzedniej klatce. Bez myszy albo poza grą jest pusty. */
  private mouse: { x: number; y: number } | null = null;
  private lastMouse: { x: number; y: number } | null = null;
  private rest = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly place: Place,
  ) {
    paint(scene);
    const { floor, size } = place;
    this.half = size / 2;
    this.shadow = scene.add.ellipse(0, floor, size * 0.9, size * 0.17, 0x080618, 0.4);
    this.image = scene.add.image(this.half, floor - size * 2, 'title-ball', 0).setDisplaySize(size, size).setInteractive();
    this.image.on('pointerdown', () => this.kick());
    // Wydarzenia ekranu znikają razem z nim, więc nie trzeba ich tu wyłączać.
    scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => (this.mouse = pointer.wasTouch ? null : { x: pointer.worldX, y: pointer.worldY }));
    scene.input.on('gameout', () => (this.mouse = null));
    this.update(0);
  }

  /** Sam kursor, bez naciskania, odbija piłkę w przeciwną stronę: od dołu w górę, od góry w dół, a z boku na bok. */
  private meetMouse(seconds: number): void {
    const { mouse, image, half } = this;
    const from = this.lastMouse ?? mouse;
    this.lastMouse = mouse;
    this.rest -= seconds;
    if (!mouse || !from || this.rest > 0) return;
    // Szybka mysz mija piłkę między klatkami, więc liczy się cała droga kursora.
    const [wayX, wayY] = [mouse.x - from.x, mouse.y - from.y];
    const part = clamp(((image.x - from.x) * wayX + (image.y - from.y) * wayY) / (wayX ** 2 + wayY ** 2 || 1));
    const [near, nearY] = [from.x + wayX * part, from.y + wayY * part];
    if (Math.hypot(image.x - near, image.y - nearY) > half) return;
    // Strona, z której kursor wszedł na piłkę. Gdy stał w miejscu, to piłka wpadła na niego.
    const [awayX, awayY] = [image.x - from.x, image.y - from.y];
    if (Math.abs(awayX) > half * 0.15) this.side = Math.sign(awayX);
    if (awayY > Math.abs(awayX)) this.speedY = Math.max(this.speedY, 700);
    else this.jump(this.place.size * 3.5);
    this.rest = REST;
  }

  /** Dotknięta piłka wyskakuje wysoko i zaczyna lecieć w drugą stronę. */
  private kick(): void {
    this.jump(this.place.size * 6);
    this.side = -this.side;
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
    const x = image.x + this.side * SPEED * seconds;
    const isBlocked = this.isOverStep(x) && !this.isOverStep(image.x) && image.y + half > step.y + 10;
    // Od ściany i od boku przycisku piłka odbija się w drugą stronę.
    if (isBlocked) this.side = -this.side;
    else {
      image.x = x;
      if (x > this.scene.scale.width - half) this.side = -1;
      else if (x < half) this.side = 1;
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
    this.spin = (this.spin + (this.side * SPIN * seconds) / 2 + 1) % 1;
    image.setFrame(Math.floor(this.spin * FRAMES) % FRAMES);
    const near = clamp(1 - (ground - half - image.y) / (size * 4));
    shadow.setPosition(image.x, ground + 2).setScale(0.6 + near * 0.4).setAlpha(0.25 + near * 0.75);
  }
}
