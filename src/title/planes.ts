import type * as Phaser from 'phaser';
import { t } from '../language';
import { clamp, drawBalls, noise, Picture, ramp, shade, smoothstep, toRgb, type Ball, type Ramp } from '../race/paint';
import { addLabel, TEXT_COLORS } from '../race/ui';
import { loadRecord, saveRecord } from '../records';

/** Minigierka na ekranie tytułowym: przez niebo za nazwą lecą samoloty, a dotknięcie nieba wystrzeliwuje rakietę. */

const INK = toRgb(0x0b0814);
const CREAM = ramp(0x6c6078, 0xd8c8b8, 0xfff8e8, 0xffffff);
const CORAL = ramp(0x4a0c2c, 0xb42848, 0xf4584c, 0xffa488, 0xfff0e4);
const STEEL = ramp(0x1c2440, 0x5c6c94, 0xa8b8d4, 0xf0f8ff, 0xffffff);
const TEAL = ramp(0x06303c, 0x128088, 0x3fd6b8, 0x9cf8e0, 0xffffff);
const VIOLET = ramp(0x1c1048, 0x5830a8, 0x9468e8, 0xd4b8ff, 0xffffff);
const GLASS = ramp(0x0c2850, 0x3c8cc8, 0xc0f0ff, 0xffffff);
const DARK = ramp(0x0a0a16, 0x2c2c40, 0x6c6c88);
const FIRE = ramp(0x3c2450, 0x9c3c70, 0xf46848, 0xffb040, 0xfff0a0, 0xffffff);
const SMOKE = ramp(0x6c6890, 0xb8b4d0, 0xf4f0ff);

/** Bryły są opisane w połowie rozmiaru, w jakim się rysują. */
const DETAIL = 2;
const FRAME = { width: 160, height: 80 };
const BLAST = 128;
const BLAST_FRAMES = 9;

interface Kind {
  image: string;
  /** Prędkość w pikselach ekranu na sekundę. */
  speed: number;
  /** Połowa długości, w którą można trafić. */
  half: number;
  parts: Ball[];
}

/** Kadłub z gęsto ułożonych kul. Punkty to miejsce wzdłuż samolotu i promień. */
function hull(points: [number, number][], y: number, colors: Ramp, belly = colors): Ball[] {
  const balls: Ball[] = [];
  for (let i = 1; i < points.length; i++) {
    const [[x0, r0], [x1, r1]] = [points[i - 1]!, points[i]!];
    for (let x = x0; x < x1; x += 1) {
      const radius = r0 + ((r1 - r0) * (x - x0)) / (x1 - x0);
      balls.push({ x, y, rx: radius, ry: radius, colors, shine: 0.3 });
      if (belly !== colors) balls.push({ x, y: y + radius * 0.35, z: 0.6, rx: radius * 0.9, ry: radius * 0.6, rz: radius * 0.9, colors: belly });
    }
  }
  return balls;
}

/** Skrzydło albo statecznik: pochylony rząd małych kul. */
function wing(from: [number, number], to: [number, number], chord: number, colors: Ramp, z = 8): Ball[] {
  return Array.from({ length: 14 }, (_, i) => {
    const part = i / 13;
    return { x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part, z, rx: chord * (1 - part * 0.45), ry: 1.5, colors };
  });
}

// Wszystkie samoloty lecą na rysunku w prawo.
const KINDS: Kind[] = [
  {
    image: 'plane-biplane',
    speed: 190,
    half: 58,
    parts: [
      ...hull([[-26, 1.6], [-8, 5], [10, 7], [20, 6]], 2, CORAL),
      ...wing([-24, 0], [-28, -10], 5, CREAM, 2),
      { x: -1, y: -6, z: 3, rx: 4, ry: 4, colors: GLASS, shine: 0.6 },
      ...[-6, 0, 6, 12].map((x): Ball => ({ x, y: -12, z: 9, rx: 7, ry: 1.7, colors: CREAM })),
      ...[-6, 0, 6, 12].map((x): Ball => ({ x: x - 2, y: 7, z: 9, rx: 7, ry: 1.7, colors: CREAM })),
      ...[-8, -4, 0, 4].flatMap((y) => [-5, 11].map((x): Ball => ({ x, y: y - 1, z: 10, rx: 0.9, ry: 2.4, colors: DARK }))),
      { x: 6, y: 13, z: 6, rx: 3.4, ry: 3.4, colors: DARK },
      { x: 21, y: 2, z: 3, rx: 3, ry: 3, colors: STEEL, shine: 0.6 },
      { x: 25, y: 2, z: 3, rx: 1, ry: 10, colors: STEEL },
    ],
  },
  {
    image: 'plane-liner',
    speed: 290,
    half: 72,
    parts: [
      ...hull([[-33, 2.4], [-20, 6.4], [22, 6.6], [30, 5], [35, 2]], 1, CREAM, TEAL),
      ...wing([-26, -4], [-33, -16], 7, TEAL, 2),
      ...wing([-26, 0], [-34, -2], 5, STEEL, 9),
      ...wing([4, 4], [-12, 13], 9, STEEL, 12),
      { x: 2, y: 11, z: 8, rx: 5, ry: 2.8, colors: DARK },
      ...[-18, -13, -8, -3, 2, 7, 12, 17].map((x): Ball => ({ x, y: -1.4, z: 8, rx: 1.3, ry: 1.5, colors: GLASS })),
      { x: 27, y: -2, z: 5, rx: 3.4, ry: 2, colors: GLASS, shine: 0.6 },
    ],
  },
  {
    image: 'plane-jet',
    speed: 430,
    half: 62,
    parts: [
      ...hull([[-26, 4.4], [-10, 5.2], [10, 4.6], [24, 2.6], [36, 0.8]], 1, VIOLET),
      ...wing([-18, -3], [-29, -15], 7, STEEL, 3),
      ...wing([4, 3], [-24, 9], 9, STEEL, 9),
      { x: 11, y: -3.4, z: 3, rx: 7, ry: 3.2, colors: GLASS, shine: 0.7 },
      { x: -29, y: 1, z: 3, rx: 3, ry: 3.4, colors: DARK },
      { x: -33, y: 1, z: 2, rx: 5, ry: 2.4, colors: FIRE, shine: 0.8 },
    ],
  },
];

interface Plane {
  image: Phaser.GameObjects.Image;
  kind: Kind;
  /** 1 leci w prawo, a -1 w lewo. */
  side: 1 | -1;
  speed: number;
  y: number;
  age: number;
}

interface Rocket {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  toX: number;
  toY: number;
  sinceSmoke: number;
}

/** Wolny dwupłatowiec da się trafić wprost, a przed szybszymi samolotami trzeba celować. */
const ROCKET_SPEED = 4200;
const ROCKETS_AT_ONCE = 3;
/** Zasięg wybuchu poza obrys samolotu. */
const BLAST_REACH = 46;
/** Każde trafienie z rzędu trochę przyspiesza następne samoloty. */
const FASTER = 0.05;

/** Gładki rysunek z brył opisanych w połowie rozmiaru. */
function sculpt(scene: Phaser.Scene, name: string, width: number, height: number, balls: Ball[], centerX = width / 2, centerY = height / 2, shadow = 0): void {
  const picture = new Picture(width, height);
  const large = ({ x, y, z = 0, rx, ry, rz = Math.min(rx, ry), ...rest }: Ball): Ball => ({ ...rest, x: x * DETAIL, y: y * DETAIL, z: z * DETAIL, rx: rx * DETAIL, ry: ry * DETAIL, rz: rz * DETAIL });
  drawBalls(picture, balls.map(large), centerX, centerY);
  picture.finish(INK, { x: 2, y: 4, alpha: shadow });
  for (const _ of picture.smoothEdges());
  picture.addTo(scene, name);
}

function paint(scene: Phaser.Scene): void {
  if (scene.textures.exists('plane-blast')) return;
  for (const { image, parts } of KINDS) {
    for (const side of [1, -1]) {
      // Lustrzane odbicie brył, a nie rysunku, żeby światło zawsze padało z lewej.
      sculpt(scene, `${image}${side}`, FRAME.width, FRAME.height, parts.map((ball) => ({ ...ball, x: ball.x * side })), undefined, undefined, 0.35);
    }
  }

  sculpt(scene, 'plane-rocket', 32, 68, [
    ...Array.from({ length: 18 }, (_, i): Ball => ({ x: 0, y: -6 + i, rx: 3.6, ry: 3.6, colors: CREAM, shine: 0.3 })),
    ...Array.from({ length: 14 }, (_, i): Ball => ({ x: 0, y: -13 + i / 2, z: 1, rx: 0.8 + i * 0.22, ry: 1.6, colors: CORAL })),
    { x: -5, y: 11, z: 1, rx: 2, ry: 4, colors: TEAL },
    { x: 5, y: 11, z: 1, rx: 2, ry: 4, colors: TEAL },
  ]);
  sculpt(scene, 'plane-tube', 44, 80, Array.from({ length: 28 }, (_, i): Ball => ({ x: 0, y: -15 + i, rx: i < 4 ? 8 : 6.6, ry: 6, colors: i < 4 ? TEAL : STEEL, shine: 0.3 })));
  sculpt(scene, 'plane-base', 120, 52, [{ x: 0, y: 14, rx: 27, ry: 24, colors: VIOLET, shine: 0.4 }, { x: 0, y: 3, z: 22, rx: 5, ry: 5, colors: TEAL, shine: 0.6 }]);
  const puff = new Picture(40, 40);
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const [u, v] = [(x - 19.5) / 19, (y - 19.5) / 19];
      const cover = 1 - Math.hypot(u, v) + (noise(x / 7, y / 7) - 0.5) * 0.4;
      if (cover > 0) puff.set(x, y, shade(SMOKE, 0.6 - (u + v) * 0.35), clamp(cover * 2.2));
    }
  }
  puff.addTo(scene, 'plane-smoke');

  const blast = new Picture(BLAST * BLAST_FRAMES, BLAST);
  for (let frame = 0; frame < BLAST_FRAMES; frame++) {
    const age = frame / (BLAST_FRAMES - 1);
    const radius = 30 + smoothstep(0, 0.5, age) * 32;
    for (let y = 0; y < BLAST; y++) {
      for (let x = 0; x < BLAST; x++) {
        const away = Math.hypot(x + 0.5 - BLAST / 2, y + 0.5 - BLAST / 2) / radius;
        const cover = 1.12 - away + (noise(x / 14 + frame * 0.7, y / 14 + 9) + noise(x / 6, y / 6 + frame) * 0.4 - 0.7) * 0.8 - age * 0.45;
        if (cover <= 0.05) continue;
        blast.set(frame * BLAST + x, y, shade(FIRE, 0.35 + cover * 1.1 - age * 0.65), clamp(cover * 3) * (1 - age * 0.4));
      }
    }
  }
  // Ostatni, bo po nim poznajemy, że wszystko jest już namalowane.
  blast.addFramesTo(scene, 'plane-blast', BLAST);
}

export class PlaneHunt {
  private readonly planes: Plane[] = [];
  private readonly rockets: Rocket[] = [];
  /** Samoloty są za rakietami i dymem. */
  private readonly sky: Phaser.GameObjects.Container;
  private readonly front: Phaser.GameObjects.Container;
  private readonly launcher: { x: number; y: number };
  private readonly base: Phaser.GameObjects.Image;
  private readonly tube: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Text;
  private untilPlane = 1.2;
  private streak = 0;
  private record = loadRecord('planes');

  /**
   * Samoloty latają między `top` i `bottom`, a wyrzutnia stoi w miejscu `launcher`. Samoloty są za tym, co scena doda później.
   * `label` to miejsce napisu z serią: `origin` 1 to prawy koniec, a 0 lewy.
   */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly place: { top: number; bottom: number; launcher: { x: number; y: number } },
    label: { x: number; y: number; origin: number },
  ) {
    paint(scene);
    this.sky = scene.add.container();
    this.front = scene.add.container().setDepth(1);
    const { x, y } = place.launcher;
    this.launcher = { x, y: y - 34 };
    this.tube = scene.add.image(x, this.launcher.y, 'plane-tube').setOrigin(0.5, 0.75);
    this.base = scene.add.image(x, y, 'plane-base').setOrigin(0.5, 1);
    this.label = addLabel(scene, label.x, label.y, '', 40, TEXT_COLORS.accent).setOrigin(label.origin, 0.5).setDepth(1);
    this.showStreak();
  }

  /** Dotknięcie nieba. Gdy pod palcem jest przycisk, rakieta nie leci. */
  tap(x: number, y: number, isOnButton: boolean): void {
    if (isOnButton || !this.isSky(y) || this.rockets.length >= ROCKETS_AT_ONCE) return;
    const angle = Math.atan2(y - this.launcher.y, x - this.launcher.x) + Math.PI / 2;
    this.tube.setRotation(angle);
    this.scene.tweens.add({ targets: this.tube, scaleY: { from: 0.7, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    const start = { x: this.launcher.x + Math.sin(angle) * 50, y: this.launcher.y - Math.cos(angle) * 50 };
    const image = this.scene.add.image(start.x, start.y, 'plane-rocket').setRotation(angle);
    this.front.add(image);
    this.rockets.push({ image, ...start, toX: x, toY: y, sinceSmoke: 0 });
  }

  isSky(y: number): boolean {
    return y < this.place.bottom + 60;
  }

  /** Wyrzutnia staje przed panelem, który scena dodaje po samolotach. */
  raiseLauncher(): void {
    for (const part of [this.tube, this.base]) this.scene.children.bringToTop(part);
  }

  update(seconds: number): void {
    this.untilPlane -= seconds;
    if (this.untilPlane <= 0) this.sendPlane();
    for (const plane of [...this.planes]) this.flyPlane(plane, seconds);
    for (const rocket of [...this.rockets]) this.flyRocket(rocket, seconds);
  }

  private sendPlane(): void {
    const { width } = this.scene.scale;
    // Na szerokim ekranie samolot leci dłużej, więc naraz może być ich więcej.
    this.untilPlane = 1.3 + Math.random() * 1.6;
    if (this.planes.length >= Math.max(2, Math.round(width / 900))) return;
    const kind = KINDS[Math.floor(Math.random() * KINDS.length)]!;
    const side = Math.random() < 0.5 ? 1 : -1;
    const { top, bottom } = this.place;
    const y = top + Math.random() * (bottom - top);
    const x = side > 0 ? -FRAME.width : width + FRAME.width;
    const image = this.scene.add.image(x, y, `${kind.image}${side}`);
    this.sky.add(image);
    const speed = kind.speed * (0.9 + Math.random() * 0.25) * (1 + Math.min(this.streak, 14) * FASTER);
    this.planes.push({ image, kind, side, speed, y, age: Math.random() * 6 });
  }

  private flyPlane(plane: Plane, seconds: number): void {
    const { image, side, speed, y } = plane;
    plane.age += seconds;
    image.x += side * speed * seconds;
    image.y = y + Math.sin(plane.age * 2.2) * 5;
    const { width } = this.scene.scale;
    const isGone = side > 0 ? image.x > width + FRAME.width : image.x < -FRAME.width;
    if (!isGone) return;
    this.planes.splice(this.planes.indexOf(plane), 1);
    image.destroy();
  }

  private flyRocket(rocket: Rocket, seconds: number): void {
    const [dx, dy] = [rocket.toX - rocket.x, rocket.toY - rocket.y];
    const left = Math.hypot(dx, dy);
    const step = Math.min(left, ROCKET_SPEED * seconds);
    if (left > 0) {
      // Smuga dymu ma stałe odstępy, niezależnie od liczby klatek.
      for (let along = 60 - rocket.sinceSmoke; along <= step; along += 60) this.puff(rocket.x + (dx / left) * along, rocket.y + (dy / left) * along);
      rocket.sinceSmoke = (rocket.sinceSmoke + step) % 60;
      rocket.x += (dx / left) * step;
      rocket.y += (dy / left) * step;
      rocket.image.setPosition(rocket.x, rocket.y);
    }
    if (step < left) return;
    this.rockets.splice(this.rockets.indexOf(rocket), 1);
    rocket.image.destroy();
    this.explode(rocket.toX, rocket.toY);
  }

  private explode(x: number, y: number): void {
    this.blast(x, y, 1);
    const hit = this.planes.filter(({ image, kind }) => Math.abs(image.x - x) < kind.half + BLAST_REACH && Math.abs(image.y - y) < 26 + BLAST_REACH);
    for (const plane of hit) this.shootDown(plane);
    this.streak = hit.length ? this.streak + hit.length : 0;
    if (this.streak > this.record) {
      this.record = this.streak;
      saveRecord('planes', this.record);
    }
    this.showStreak();
  }

  /** Trafiony samolot spada, kręci się i znika w drugim wybuchu. */
  private shootDown(plane: Plane): void {
    this.planes.splice(this.planes.indexOf(plane), 1);
    const { image, side, speed } = plane;
    this.front.add(image);
    this.scene.tweens.add({ targets: image, x: image.x + side * speed * 0.7, duration: 700 });
    this.scene.tweens.add({
      targets: image,
      y: image.y + 330,
      angle: side * 75,
      duration: 700,
      ease: 'Quad.easeIn',
      onUpdate: () => Math.random() < 0.4 && this.puff(image.x, image.y),
      onComplete: () => {
        this.blast(image.x, image.y, 1.5);
        image.destroy();
      },
    });
  }

  private blast(x: number, y: number, size: number): void {
    const image = this.scene.add.image(x, y, 'plane-blast', 0).setScale(size);
    this.front.add(image);
    this.scene.tweens.addCounter({
      from: 0,
      to: BLAST_FRAMES - 0.01,
      duration: 460,
      onUpdate: (tween) => image.setFrame(Math.floor(tween.getValue() ?? 0)),
      onComplete: () => image.destroy(),
    });
  }

  private puff(x: number, y: number): void {
    const image = this.scene.add.image(x, y, 'plane-smoke').setScale(0.5).setAlpha(0.75);
    this.front.addAt(image, 0);
    this.scene.tweens.add({ targets: image, alpha: 0, scale: 1.3, duration: 650, onComplete: () => image.destroy() });
  }

  private showStreak(): void {
    const { streak, record } = this;
    const streaks = t({ en: `Streak ${streak}`, pl: `Seria ${streak}` });
    const best = t({ en: `Best ${record}`, pl: `Rekord ${record}` });
    this.label.setText(record ? `${streaks}  ·  ${best}` : t({ en: 'Shoot the planes!', pl: 'Strzelaj do samolotów!' }));
  }
}
