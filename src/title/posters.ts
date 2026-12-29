import { blockColors, paintBlock } from '../blocks/art';
import type { Kind } from '../blocks/rules';
import { clamp, dither, lightOn, noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ramp, type Rgb } from '../pixels';
import { carPicture } from '../race/carArt';
import { MODELS, type CarModel } from '../race/garage';

/**
 * Plakaty gier na ekran tytułowy. Każdy maluje się po kawałku, żeby przewijanie się nie zacinało.
 * U góry plakatu jest miejsce na nazwę gry, a na dole na opis i przycisk.
 */
export type Poster = (picture: Picture) => Generator<void>;

/** Szerokość plakatu w pikselach rysunku. */
export const POSTER_WIDTH = 440;
/** Miejsce na nazwę i na dół plakatu. */
const NAME = 135;
const BOTTOM = 175;
const MIDDLE = POSTER_WIDTH / 2;

const INK = toRgb(0x0b0814);
const WHITE = toRgb(0xffffff);
const CORAL = ramp(0x4a0c2c, 0xb42848, 0xf4584c, 0xff9c80, 0xfff0e4);
const TEAL = ramp(0x06303c, 0x128088, 0x3fd6b8, 0x9cf8e0, 0xffffff);
const EYE = ramp(0x9a98b8, 0xf4f2ff, 0xffffff);
const DARK = ramp(0x07060d, 0x1c1828, 0x6a6680, 0xffffff);
const LEAF = ramp(0x0a3020, 0x1c6c30, 0x54b03c, 0xb4e860, 0xf4ffc0);

type Paint = Ramp | ((nx: number, ny: number, nz: number) => Ramp);

interface Shape {
  x: number;
  y: number;
  z?: number;
  rx: number;
  ry?: number;
  rz?: number;
  paint: Paint;
  shine?: number;
  fur?: number;
  /** Dodatkowa jasność, na przykład dla wzoru. */
  glow?: number;
}

/** Bryły z wielu elipsoid z buforem głębi. Gęsty rząd kul daje gładką rurę. */
class Sculpture {
  private readonly picture: Picture;
  private readonly depth: Float32Array;

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    this.picture = new Picture(width, height);
    this.depth = new Float32Array(width * height).fill(-Infinity);
  }

  add({ x, y, z = 0, rx, ry = rx, rz = Math.min(rx, ry), paint, shine = 0, fur = 0, glow = 0 }: Shape): this {
    for (let py = Math.max(0, Math.floor(y - ry)); py <= Math.min(this.height - 1, y + ry); py++) {
      for (let px = Math.max(0, Math.floor(x - rx)); px <= Math.min(this.width - 1, x + rx); px++) {
        const u = (px + 0.5 - x) / rx;
        const v = (py + 0.5 - y) / ry;
        const inside = 1 - u * u - v * v;
        if (inside <= 0) continue;
        const w = Math.sqrt(inside);
        const at = py * this.width + px;
        if (z + rz * w <= this.depth[at]!) continue;
        this.depth[at] = z + rz * w;
        const light = lightOn(u / rx, v / ry, w / rz);
        // Od spodu z prawej wraca trochę światła odbitego od otoczenia.
        const back = clamp((u + v) * 0.7 - 0.35) * 0.22;
        const hair = fur && (noise(px * 0.9 + 50, py * 0.35 + 50) - 0.5) * fur;
        const colors = typeof paint === 'function' ? paint(u, v, w) : paint;
        this.picture.set(px, py, shade(colors, 0.1 + light * 0.7 + back + glow + hair + shine * light ** 18, px, py));
      }
    }
    return this;
  }

  tube(points: [number, number][], radius: number, shape: Omit<Shape, 'x' | 'y' | 'rx'>): this {
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1]!, points[i]!];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.5);
      for (let s = 0; s <= steps; s++) {
        this.add({ ...shape, x: ax + ((bx - ax) * s) / steps, y: ay + ((by - ay) * s) / steps, rx: radius });
      }
    }
    return this;
  }

  pasteOn(picture: Picture, shadow = 0.35): void {
    this.picture.finish(INK, { x: 4, y: 6, alpha: shadow });
    picture.paste(this.picture, 0, 0);
  }
}

/** Maluje cały plakat rząd po rzędzie. */
function* rows(picture: Picture, from: number, to: number, color: (x: number, y: number) => Rgb): Generator<void> {
  for (let y = Math.max(0, Math.floor(from)); y < Math.min(picture.height, to); y++) {
    for (let x = 0; x < picture.width; x++) picture.set(x, y, color(x, y));
    if (y % 8 === 0) yield;
  }
}

function stars(picture: Picture, bottom: number, amount = 0.004): void {
  for (let y = 0; y < bottom; y++) {
    for (let x = 0; x < picture.width; x++) {
      if (random(x + 3, y) > amount * (1 - y / bottom)) continue;
      const alpha = 0.4 + random(y, x) * 0.6;
      picture.set(x, y, WHITE, alpha);
      if (alpha < 0.9) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) picture.set(x + dx, y + dy, WHITE, 0.35);
    }
  }
}

/** Liść z nerwem, od nasady w podaną stronę. */
function leaf(picture: Picture, x: number, y: number, length: number, angle: number, width: number, colors: Ramp, brightness = 0.6): void {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  for (let py = Math.floor(y - length); py <= y + length; py++) {
    for (let px = Math.floor(x - length); px <= x + length; px++) {
      const along = ((px - x) * cos + (py - y) * sin) / length;
      if (along < 0 || along > 1) continue;
      const bend = Math.sin(along * Math.PI) * length * 0.08;
      const across = (py - y) * cos - (px - x) * sin - bend;
      const half = Math.sin(along ** 0.75 * Math.PI) * width;
      if (Math.abs(across) > half) continue;
      const edge = Math.abs(across) > half - 1.2;
      const vein = Math.abs(across) < 1 ? 0.22 : Math.sin(along * length * 0.42 - Math.abs(across) * 0.55) > 0.86 ? 0.1 : 0;
      const side = across * cos > 0 ? -0.17 : 0.07;
      picture.set(px, py, edge ? colors[0]! : shade(colors, brightness + side + vein - along * 0.12, px, py));
    }
  }
}

const inks = (color: Rgb, other: Rgb, part: number): Rgb => [
  color[0] + (other[0] - color[0]) * part,
  color[1] + (other[1] - color[1]) * part,
  color[2] + (other[2] - color[2]) * part,
];

/** Neonowa siatka z krzyżykami i kółkami nad szachownicą, jak w demach z Amigi. */
function* ticTacToe(picture: Picture): Generator<void> {
  const { height } = picture;
  const middle = (NAME + height - BOTTOM) / 2;
  const horizon = middle + 75;
  const sky = ramp(0x0c0a30, 0x1c1660, 0x3a2ca0, 0x7a50d0, 0xc890ec, 0xf8d8f8);
  const light = ramp(0x2c2070, 0x7c6cd0, 0xd8d0fc);
  const deep = ramp(0x100c34, 0x2a1e78, 0x5a40b8);
  const sun = ramp(0xb478e0, 0xf0b8e8, 0xfff0e8);
  yield* rows(picture, 0, horizon, (x, y) => {
    const distance = Math.hypot(x - MIDDLE, y - horizon + 10);
    const isGap = y > horizon - 95 && (horizon - y) % 16 < 5 - (horizon - y) / 24;
    if (distance < 150 && !isGap) return shade(sun, 0.95 - (y - horizon + 150) / 190, x, y);
    return shade(sky, (y / horizon) ** 1.6 * 0.82 + clamp(1 - distance / 260) * 0.14, x, y);
  });
  stars(picture, horizon * 0.7);
  yield* rows(picture, horizon, height, (x, y) => {
    const far = 130 / (y - horizon + 1.5);
    const u = ((x - MIDDLE) * far) / 62;
    const isLight = (Math.floor(u + 100) + Math.floor(far * 2.6)) % 2 === 0;
    const mist = clamp(far / 14);
    const tile = shade(isLight ? light : deep, 0.75 - clamp((y - horizon) / 330) * 0.45, x, y);
    return inks(tile, toRgb(0xd8a8ec), mist * 0.8);
  });
  // Cień siatki na podłodze.
  for (let y = horizon + 45; y < horizon + 115; y++) {
    for (let x = 0; x < POSTER_WIDTH; x++) {
      const inside = 1 - ((x - MIDDLE - 14) / 175) ** 2 - ((y - horizon - 80) / 32) ** 2;
      if (inside > 0 && smoothstep(0, 0.5, inside) > dither(x, y)) picture.set(x, y, INK, 0.45);
    }
  }
  yield;

  const sculpture = new Sculpture(POSTER_WIDTH, height);
  const cell = Math.min(112, (height - NAME - BOTTOM) / 3.2);
  const turned = (x: number, y: number): [number, number] => {
    const angle = -0.09;
    return [MIDDLE + (x * Math.cos(angle) - y * Math.sin(angle)) * cell, middle + (x * Math.sin(angle) + y * Math.cos(angle)) * cell];
  };
  const glass = ramp(0x1c1a58, 0x4a4cc0, 0x8c9cf4, 0xdce8ff, 0xffffff);
  for (const at of [-0.5, 0.5]) {
    sculpture.tube([turned(at, -1.45), turned(at, 1.45)], 7, { paint: glass, shine: 0.5 });
    sculpture.tube([turned(-1.45, at), turned(1.45, at)], 7, { paint: glass, shine: 0.5 });
    yield;
  }
  ['X.O', '.XO', 'O.X'].forEach((row, r) =>
    [...row].forEach((mark, c) => {
      const [x, y] = [c - 1, r - 1];
      if (mark === 'X') {
        const arm = 0.27;
        sculpture.tube([turned(x - arm, y - arm), turned(x + arm, y + arm)], cell * 0.115, { z: 14, paint: CORAL, shine: 0.6 });
        sculpture.tube([turned(x + arm, y - arm), turned(x - arm, y + arm)], cell * 0.115, { z: 14, paint: CORAL, shine: 0.6 });
      } else if (mark === 'O') {
        const ring = Array.from({ length: 41 }, (_, i) => turned(x + Math.cos((i / 20) * Math.PI) * 0.29, y + Math.sin((i / 20) * Math.PI) * 0.29));
        sculpture.tube(ring, cell * 0.105, { z: 14, paint: TEAL, shine: 0.6 });
      }
    }),
  );
  yield;
  sculpture.pasteOn(picture, 0.3);
}

/** Wąż wygrzewa się w dżungli i patrzy na jabłko. */
function* snake(picture: Picture): Generator<void> {
  const { height } = picture;
  const floor = height - BOTTOM;
  const jungle = ramp(0x04201c, 0x0a4434, 0x167048, 0x4cae58, 0xb8e87c, 0xfcffd0);
  yield* rows(picture, 0, height, (x, y) => {
    const glow = clamp(1 - Math.hypot((x - 250) / 260, (y - NAME - 90) / 290));
    const shaft = smoothstep(0.5, 0.75, noise((x + y * 0.55) / 34, 4)) * clamp(1 - y / (height * 0.8)) * 0.2;
    const foliage = (noise(x / 26, y / 20) + noise(x / 9, y / 8) * 0.5 - 0.75) * 0.28;
    return shade(jungle, 0.12 + glow * 0.58 + shaft + foliage, x, y);
  });
  const far = ramp(0x06302c, 0x0e5444, 0x2a8c5c, 0x6cc878);
  for (let i = 0; i < 34; i++) {
    const isLeft = i % 2 === 0;
    const y = NAME - 40 + random(i, 5) * (floor - NAME + 60);
    const x = isLeft ? -10 + random(i, 6) * 40 : POSTER_WIDTH + 10 - random(i, 6) * 40;
    const angle = (isLeft ? 0 : Math.PI) + (random(i, 7) - 0.5) * 1.8;
    leaf(picture, x, y, 80 + random(i, 8) * 70, angle, 12 + random(i, 9) * 10, far, 0.4 + random(i, 10) * 0.25);
    if (i % 4 === 0) yield;
  }
  // Mech na ziemi.
  const moss = ramp(0x06241a, 0x12502c, 0x3a8a34, 0x8ccc50, 0xe0f890);
  yield* rows(picture, floor - 40, height, (x, y) => {
    const top = floor - 24 - noise(x / 40, 2) * 14 - random(x, 3) * 5;
    if (y < top) return picture.get(x, y);
    return shade(moss, 0.62 - (y - top) / 190 + (noise(x / 7, y / 4) - 0.5) * 0.3, x, y);
  });

  const room = floor - NAME;
  const place = (x: number, y: number): [number, number] => [x, NAME + y * room];
  const path = curve([place(36, 0.97), place(120, 1.02), place(300, 1.01), place(388, 0.88), place(330, 0.72), place(190, 0.74), place(84, 0.66), place(76, 0.46), place(150, 0.34), place(214, 0.3)], 26);
  const skin = ramp(0x0c3420, 0x2c7c24, 0x84c42c, 0xd4f064, 0xffffe0);
  const pattern = ramp(0x062434, 0x0e5c68, 0x1c9c94, 0x74e4c0, 0xf0fff4);
  const belly = ramp(0x6c7c30, 0xe4dc88, 0xfffce0);
  const body = new Sculpture(POSTER_WIDTH, height);
  let walked = 0;
  path.forEach(([x, y], i) => {
    const [px, py] = path[Math.max(0, i - 1)]!;
    walked += Math.hypot(x - px, y - py);
    const part = i / (path.length - 1);
    const radius = 5 + smoothstep(0, 0.35, part) * 23;
    const [dx, dy] = [x - px, y - py];
    const size = Math.hypot(dx, dy) || 1;
    const distance = walked;
    body.add({
      x,
      y,
      z: part * 6,
      rx: radius,
      shine: 0.35,
      paint: (u, v) => {
        // Położenie w poprzek ciała, od -1 do 1.
        const across = (u * -dy + v * dx) / size;
        const wave = Math.abs((((distance + u * 6) / 46) % 1) - 0.5) * 2;
        if (v > 0.72) return belly;
        return Math.abs(across) < wave * 0.95 - 0.28 ? pattern : skin;
      },
      glow: (Math.floor(distance / 5) % 2) * 0.05,
    });
  });
  yield;
  const [hx, hy] = path.at(-1)!;
  const tongue = ramp(0x7c1040, 0xf04878, 0xffb0c0);
  body
    .add({ x: hx + 14, y: hy - 4, z: 14, rx: 45, ry: 33, rz: 30, paint: skin, shine: 0.35 })
    .add({ x: hx + 40, y: hy + 5, z: 14, rx: 34, ry: 22, rz: 26, paint: (_, v) => (v > 0.42 ? belly : skin), shine: 0.3 })
    .tube([[hx + 66, hy + 12], [hx + 88, hy + 17]], 2.6, { z: 20, paint: tongue })
    .tube([[hx + 88, hy + 17], [hx + 100, hy + 10]], 2, { z: 20, paint: tongue })
    .tube([[hx + 88, hy + 17], [hx + 101, hy + 24]], 2, { z: 20, paint: tongue })
    .add({ x: hx - 2, y: hy - 27, z: 34, rx: 16, ry: 17, paint: EYE })
    .add({ x: hx + 30, y: hy - 28, z: 32, rx: 14, ry: 16, paint: EYE })
    .add({ x: hx + 5, y: hy - 26, z: 47, rx: 7, ry: 9, paint: DARK, shine: 0.9 })
    .add({ x: hx + 36, y: hy - 27, z: 43, rx: 6.5, ry: 8.5, paint: DARK, shine: 0.9 })
    .add({ x: hx + 63, y: hy - 4, z: 36, rx: 2.4, paint: DARK });
  body.pasteOn(picture, 0.4);
  for (const [x, y] of [[hx + 2, hy - 30], [hx + 33, hy - 31]] as const) picture.fill(Math.round(x), Math.round(y), 3, 3, WHITE);
  // Uśmiech.
  for (let i = 0; i <= 44; i++) picture.fill(Math.round(hx + 22 + i), Math.round(hy + 11 + Math.sin((i / 44) * Math.PI) * 6), 2, 2, toRgb(0x123c18));
  yield;

  const [ax, ay] = [368, NAME + room * 0.16];
  leaf(picture, ax + 80, ay - 62, 120, Math.PI * 0.94, 17, LEAF, 0.62);
  const apple = new Sculpture(POSTER_WIDTH, height);
  const red = ramp(0x4c0828, 0xb01838, 0xf0403c, 0xff9470, 0xfff4e0);
  apple
    .tube([[ax + 6, ay - 48], [ax, ay - 20]], 3, { paint: ramp(0x2c1810, 0x7c4c28, 0xc89058), z: 5 })
    .add({ x: ax - 11, y: ay, rx: 25, ry: 29, rz: 27, paint: red, shine: 0.7 })
    .add({ x: ax + 11, y: ay, rx: 25, ry: 29, rz: 26, paint: red });
  apple.pasteOn(picture, 0.35);
  leaf(picture, ax + 2, ay - 27, 34, -0.45, 9, LEAF, 0.72);
  // Liście z przodu zasłaniają rogi.
  const near: [number, number, number, number][] = [
    [-14, floor + 12, 130, -0.75], [-10, floor + 30, 150, -0.35], [450, floor + 10, 120, -2.45], [452, floor + 34, 150, -2.85],
    [-20, 96, 120, 0.6], [-16, 130, 90, 1.1],
  ];
  near.forEach(([x, y, length, angle], i) => leaf(picture, x, y, length, angle, 21, LEAF, 0.42 + (i % 2) * 0.12));
}

/** Gładka krzywa przez podane punkty. */
function curve(points: [number, number][], steps: number): [number, number][] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!;
  const result: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const mix = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      result.push([mix(0), mix(1)]);
    }
  }
  result.push(points.at(-1)!);
  return result;
}

/** Kret wychodzi z kopca o zmierzchu, a pod nim w tunelu czai się łasica. */
function* mole(picture: Picture): Generator<void> {
  const { height } = picture;
  const room = height - BOTTOM - NAME;
  const ground = Math.round(NAME + room * 0.68);
  const sky = ramp(0x14104a, 0x3c2484, 0x8c3c9c, 0xe46c8c, 0xffb48c, 0xffe8b8);
  const hillsFar = ramp(0x3c2470, 0x7c4c9c);
  const hillsNear = ramp(0x14203c, 0x2c4c60);
  yield* rows(picture, 0, ground, (x, y) => {
    const far = ground - 48 - noise(x / 60, 3) * 60 - noise(x / 14, 8) * 6;
    const near = ground - 14 - noise(x / 44 + 9, 5) * 42 - noise(x / 5, 2) * 4;
    if (y >= near) return shade(hillsNear, (y - near) / 50, x, y);
    if (y >= far) return shade(hillsFar, 1 - (y - far) / 80, x, y);
    const moon = Math.hypot(x - 352, y - NAME - 34);
    if (moon < 27) return shade(ramp(0xc8a8c8, 0xfff0dc, 0xffffff), 0.95 - (noise(x / 7, y / 7) > 0.6 ? 0.4 : 0) - (x - 352 + y - NAME - 34) / 90, x, y);
    const cloud = smoothstep(0.5, 0.85, noise(x / 75, y / 11 + 20)) * 0.16 * smoothstep(0.2, 0.6, y / ground);
    return shade(sky, (y / ground) ** 1.25 * 0.94 + clamp(1 - moon / 110) ** 2 * 0.2 + cloud, x, y);
  });
  stars(picture, ground * 0.6);

  const soil = ramp(0x1c0c10, 0x48261c, 0x7c4828, 0xb0743c, 0xe0ac68, 0xffe0a8);
  const hole = ramp(0x0a0610, 0x20121c, 0x3c2428);
  const tunnel = (ground + 46 + height - BOTTOM + 22) / 2;
  const tunnelHalf = Math.min(38, (height - BOTTOM + 14 - ground) / 2 - 12);
  yield* rows(picture, ground, height, (x, y) => {
    const middle = tunnel + Math.sin(x / 60) * 6;
    const inside = tunnelHalf - Math.abs(y - middle) + (noise(x / 7, y / 7) - 0.5) * 7;
    const lumps = noise(x / 8, y / 6) + noise(x / 3, y / 3) * 0.5;
    const slope = noise(x / 8 - 0.25, y / 6 - 0.3) + noise(x / 3 - 0.5, y / 3 - 0.5) * 0.5 - lumps;
    if (inside > 0) return shade(hole, 0.3 + (y - middle) / 90 - slope * 0.3, x, y);
    const rim = inside > -4 ? (y > middle ? 0.24 : -0.2) : 0;
    const layer = Math.sin(y / 15 + noise(x / 70, y / 50) * 7) * 0.05;
    return shade(soil, 0.5 + layer + rim - slope * 0.3 - (y - ground) / 700, x, y);
  });
  for (let i = 0; i < 60; i++) {
    const [x, y, radius] = [random(i, 1) * POSTER_WIDTH, ground + 16 + random(i, 2) * (height - ground), 2 + random(i, 3) ** 2 * 7];
    if (Math.abs(y - tunnel) < tunnelHalf + radius + 8) continue;
    const stone = new Sculpture(20, 20).add({ x: 9, y: 9, rx: radius, ry: radius * 0.75, paint: ramp(0x2c2834, 0x6c687c, 0xb4b0c0, 0xf0f0f8) });
    const small = new Picture(20, 20);
    stone.pasteOn(small, 0.3);
    picture.paste(small, Math.round(x - 9), Math.round(y - 9));
  }
  yield;

  // Ziarna i łasica w tunelu.
  const life = new Sculpture(POSTER_WIDTH, height);
  const seed = ramp(0x7c4408, 0xe0981c, 0xffd850, 0xfffcd0);
  for (let i = 0; i < 5; i++) life.add({ x: 226 + i * 44, y: tunnel + 8 + Math.sin((226 + i * 44) / 60) * 6, rx: 8, ry: 5.5, paint: seed, shine: 0.6 });
  const coat = ramp(0x4c1808, 0xb44414, 0xf08030, 0xffbc70, 0xfff0d0);
  const cream = ramp(0x8c6c5c, 0xf8e4c8, 0xffffff);
  const wy = tunnel + 5;
  const size = tunnelHalf / 38;
  for (let i = 0; i < 90; i++) life.add({ x: -10 + i * 1.4, y: wy + 4 + Math.sin(i / 16) * 4, rx: 21 * size, paint: (_, v) => (v > 0.55 ? cream : coat), fur: 0.25 });
  const wx = 134;
  life
    .add({ x: wx - 12, y: wy - 24 * size, z: 8, rx: 8 * size, paint: coat })
    .add({ x: wx + 10, y: wy - 25 * size, z: 4, rx: 7 * size, paint: coat })
    .add({ x: wx, y: wy - 4, z: 16, rx: 27 * size, ry: 23 * size, paint: coat, fur: 0.2 })
    .add({ x: wx + 22 * size, y: wy + 5, z: 22, rx: 17 * size, ry: 11 * size, paint: cream })
    .add({ x: wx + 38 * size, y: wy + 1, z: 30, rx: 5 * size, paint: DARK, shine: 0.7 })
    .add({ x: wx + 3, y: wy - 9, z: 36, rx: 8 * size, ry: 7 * size, paint: EYE })
    .add({ x: wx + 21 * size, y: wy - 9, z: 32, rx: 6.5 * size, ry: 6 * size, paint: EYE })
    .add({ x: wx + 6, y: wy - 8, z: 43, rx: 3.6 * size, paint: DARK })
    .add({ x: wx + 24 * size, y: wy - 8, z: 38, rx: 3.2 * size, paint: DARK });
  life.pasteOn(picture, 0.4);
  yield;

  // Kret w połowie za kopcem.
  const s = Math.min(1.25, room / 390);
  const fur = ramp(0x1c1838, 0x48447c, 0x8884bc, 0xc8c8ec, 0xffffff);
  const pink = ramp(0x7c2848, 0xe07080, 0xffb4ac, 0xfff0e8);
  const nose = ramp(0x8c1444, 0xf45078, 0xffb0b8, 0xffffff);
  const claw = ramp(0xa89080, 0xfcf0d8, 0xffffff);
  const top = ground - 118 * s;
  // Niżej kret jest już pod ziemią.
  const animal = new Sculpture(POSTER_WIDTH, ground);
  const at = (x: number, y: number, z: number, rx: number, ry: number, paint: Paint, rest: Partial<Shape> = {}) =>
    animal.add({ x: MIDDLE + x * s, y: top + y * s, z: z * s, rx: rx * s, ry: ry * s, paint, ...rest });
  at(0, 80, 0, 78, 88, fur, { fur: 0.22 });
  at(0, 6, 14, 64, 60, fur, { fur: 0.2 });
  at(0, 96, 42, 48, 54, ramp(0x5c5890, 0xb0aed8, 0xe8e8ff, 0xffffff), { fur: 0.15 });
  at(0, 24, 52, 36, 27, ramp(0x5c5890, 0xb0aed8, 0xf0f0ff, 0xffffff), { fur: 0.12 });
  at(0, 8, 72, 17, 14, nose, { shine: 0.8 });
  for (const side of [-1, 1]) {
    at(side * 25, -16, 58, 17, 19, EYE);
    at(side * 21, -14, 73, 8.5, 10.5, DARK, { shine: 0.9 });
    // Uniesione łapy z pazurami.
    animal.tube([[MIDDLE + side * 62 * s, top + 84 * s], [MIDDLE + side * 104 * s, top + 44 * s]], 19 * s, { z: 26 * s, paint: fur, fur: 0.2 });
    at(side * 112, 28, 44, 29, 27, pink);
    for (const finger of [-2, -1, 0, 1, 2]) {
      const angle = -Math.PI / 2 + side * 0.25 + finger * 0.42;
      const [x, y] = [side * 112 + Math.cos(angle) * 27, 26 + Math.sin(angle) * 27];
      at(x, y, 50, 9, 9, pink);
      animal.tube([[MIDDLE + x * s, top + y * s], [MIDDLE + (x + Math.cos(angle) * 17) * s, top + (y + Math.sin(angle) * 17) * s]], 4.2 * s, { z: 54 * s, paint: claw });
    }
  }
  animal.pasteOn(picture, 0.3);
  for (const side of [-1, 1]) picture.fill(Math.round(MIDDLE + (side * 21 - 4) * s), Math.round(top - 20 * s), 4, 4, WHITE);
  // Uśmiech z dwoma zębami.
  for (let i = -24; i <= 24; i++) picture.fill(Math.round(MIDDLE + i * s), Math.round(top + (38 - (i / 24) ** 2 * 9) * s), 2, 3, toRgb(0x3c2050));
  for (const x of [-8, 1]) picture.fill(Math.round(MIDDLE + x * s), Math.round(top + 40 * s), Math.round(7 * s), Math.round(10 * s), toRgb(0xfffcf0));
  yield;

  const mound = new Sculpture(POSTER_WIDTH, height);
  for (let i = 0; i < 230; i++) {
    const across = random(i, 61) * 2 - 1;
    const up = random(i, 62) * (1 - across * across) ** 0.8;
    const radius = 7 + random(i, 63) * 11;
    mound.add({ x: MIDDLE + across * 165 * s, y: ground + 14 - up * 62 * s, z: 40 - up * 34 + random(i, 64) * 10, rx: radius, ry: radius * 0.85, paint: soil, fur: 0.3 });
  }
  mound.pasteOn(picture, 0.3);
  const grass = ramp(0x0c3420, 0x1f7430, 0x60bc3c, 0xd0f478);
  for (let x = 0; x < POSTER_WIDTH; x++) {
    const beside = smoothstep(120 * s, 175 * s, Math.abs(x - MIDDLE));
    const blade = Math.floor((random(x, 77) ** 2 * 17 + 4) * beside);
    const turf = beside > 0.3 ? 9 + Math.floor(noise(x / 6, 40) * 9 + random(x, 5) * 4) : 0;
    for (let y = -blade; y < turf; y++) picture.set(x, ground + y, shade(grass, y < 0 ? 0.5 - (y / 20) * 0.6 : 0.52 - (y / turf) * 0.45, x, ground + y));
  }
}

/** Plansza z piątką w rzędzie pod kwitnącą wiśnią i górą ze śniegiem. */
function* gomoku(picture: Picture): Generator<void> {
  const { height } = picture;
  const room = height - BOTTOM - NAME;
  const horizon = Math.round(NAME + room * 0.42);
  const sky = ramp(0x2c74b8, 0x5cacd8, 0xa4dcec, 0xf8e4ec, 0xffd0d8);
  const rock = ramp(0x34407c, 0x5c70ac, 0x98a8d8);
  const snow = ramp(0x90a4d8, 0xe8f0ff, 0xffffff);
  const forest = ramp(0x1c5060, 0x3c8c80, 0x8cc8a0);
  yield* rows(picture, 0, horizon, (x, y) => {
    const peak = horizon - 132;
    const slope = Math.abs(x - 196) - 22;
    const mountain = peak + Math.max(0, slope) ** 0.86 * 1.42 + noise(x / 9, 4) * 5;
    const trees = horizon - 9 - noise(x / 30, 9) * 18 - random(x >> 1, 4) * 4;
    if (y >= trees) return shade(forest, 0.6 - (y - trees) / 45 + (random(x, y) - 0.5) * 0.2, x, y);
    if (y >= mountain) {
      const side = x < 196 + (y - peak) * 0.18 + (noise(y / 9, 3) - 0.5) * 26 ? 0.3 : -0.1;
      const isSnow = y < peak + 44 + noise(x / 7, 11) * 30;
      const mist = smoothstep(horizon - 60, horizon, y) * 0.3;
      return shade(isSnow ? snow : rock, 0.45 + side + mist + (noise(x / 5, y / 8) - 0.5) * 0.22, x, y);
    }
    const sun = Math.hypot(x - 330, y - horizon + 112);
    if (sun < 34) return shade(ramp(0xffc8b8, 0xfff4e4, 0xffffff), 0.7 - (y - horizon + 112) / 90, x, y);
    const cloud = smoothstep(0.55, 0.8, noise(x / 60, y / 13 + 3)) * 0.35;
    return shade(sky, (y / horizon) * 0.78 + cloud * (1 - y / horizon / 2) + clamp(1 - sun / 100) ** 2 * 0.2, x, y);
  });

  // Rzut planszy: im dalej, tym węziej.
  const wood = ramp(0x5c3018, 0xa8683c, 0xe0a868, 0xf8d8a0, 0xfff4d8);
  const water = ramp(0x1c5c90, 0x4ca0c4, 0xa8e0e8, 0xffffff);
  const [back, front] = [horizon + 26, height - BOTTOM + 34];
  const project = (u: number, v: number): [number, number, number] => {
    const scale = 1 / (1 + (1 - v) * 0.72);
    const nearest = 1 / 1.72;
    return [MIDDLE + u * 262 * scale, back + ((scale - nearest) / (1 - nearest)) * (front - back), scale];
  };
  const CELLS = 7;
  yield* rows(picture, horizon, height, (x, y) => {
    const part = (y - back) / (front - back);
    const scale = 1 / 1.72 + part * (1 - 1 / 1.72);
    const u = (x - MIDDLE) / (262 * scale);
    const v = 1 - (1 / scale - 1) / 0.72;
    if (part >= 0 && part <= 1 && Math.abs(u) <= 1) {
      const edge = Math.min(1 - Math.abs(u), v, 1 - v);
      const grain = Math.sin((u * 7 + noise(u * 3, v * 14) * 2.2) * 9) * 0.05 + (noise(u * 90, v * 7) - 0.5) * 0.12;
      const [a, b] = [((u + 1) / 2) * CELLS, v * CELLS];
      const line = Math.min(Math.abs(a - Math.round(a)) * 75 * scale, Math.abs(b - Math.round(b)) * 60 * scale);
      const isLine = edge > 0.02 && line < 1.1;
      return shade(wood, isLine ? 0.12 : 0.66 + grain - (edge < 0.012 ? 0.3 : 0) - part * 0.06, x, y);
    }
    if (part > 1 && part < 1.14 && Math.abs(u) <= 1.06 && Math.abs(x - MIDDLE) < 262) return shade(wood, 0.36 - (part - 1) * 1.6, x, y);
    const ripple = Math.sin((y - horizon) * 0.9 + noise(x / 18, y / 3) * 7) * 0.1;
    const glitter = Math.abs(x - 330) < 34 + noise(3, y / 2) * 22 && random(x >> 2, y) > 0.55 ? 0.35 : 0;
    return shade(water, 0.68 - clamp((y - horizon) / 260) * 0.45 + ripple + glitter, x, y);
  });

  const marks: [number, number, 'X' | 'O'][] = [
    [1, 5, 'X'], [2, 4, 'X'], [3, 3, 'X'], [4, 2, 'X'], [5, 1, 'X'],
    [2, 5, 'O'], [3, 4, 'O'], [2, 2, 'O'], [4, 4, 'O'], [5, 3, 'O'], [1, 3, 'O'], [4, 1, 'O'],
  ];
  // Od najdalszych, żeby bliższe je zasłaniały.
  marks.sort((a, b) => a[1] - b[1]);
  const pieces = new Sculpture(POSTER_WIDTH, height);
  for (const [column, row, mark] of marks) {
    const [x, y, scale] = project(((column + 0.5) / CELLS) * 2 - 1, (row + 0.5) / CELLS);
    const flat = ((front - back) / 262) * 0.62;
    const radius = 24 * scale;
    const lift = 5 * scale;
    const spot = (dx: number, dy: number): [number, number] => [x + dx * radius, y - lift + dy * radius * flat];
    const thick = 6.6 * scale;
    if (mark === 'X') {
      const shape = { z: row * 30, paint: CORAL, shine: 0.6, glow: 0.05 };
      pieces.tube([spot(-1, -1), spot(1, 1)], thick, shape).tube([spot(1, -1), spot(-1, 1)], thick, shape);
    } else {
      const ring = Array.from({ length: 33 }, (_, i) => spot(Math.cos((i / 16) * Math.PI) * 1.05, Math.sin((i / 16) * Math.PI) * 1.05));
      pieces.tube(ring, thick, { z: row * 30, paint: ramp(0x0c2c50, 0x1c64a0, 0x40a8d8, 0xa8ecfc, 0xffffff), shine: 0.6 });
    }
  }
  pieces.pasteOn(picture, 0.4);
  yield;

  // Gałąź wiśni z prawej i opadające płatki.
  const bark = ramp(0x24141c, 0x5c3838, 0x9c6c5c, 0xd4a890);
  const petal = ramp(0xb84c80, 0xf48cb0, 0xffc4d4, 0xfff0f4, 0xffffff);
  const branch = curve([[452, 120], [400, 150], [340, 146], [282, 164]], 20);
  const twig = curve([[404, 150], [380, 186], [352, 206]], 16);
  const tree = new Sculpture(POSTER_WIDTH, height);
  branch.forEach(([x, y], i) => tree.add({ x, y, rx: 9 - (i / branch.length) * 6, paint: bark, fur: 0.4 }));
  twig.forEach(([x, y], i) => tree.add({ x, y, rx: 5 - (i / twig.length) * 3, paint: bark, fur: 0.4 }));
  [...branch, ...twig, ...branch, ...twig].forEach(([bx, by], i) => {
    if (random(i, 21) > 0.62) return;
    const [x, y, radius] = [bx + (random(i, 22) - 0.5) * 46, by + (random(i, 23) - 0.5) * 44, 4 + random(i, 24) * 3.4];
    const z = 14 + random(i, 25) * 20;
    for (let p = 0; p < 5; p++) {
      const angle = (p / 5) * Math.PI * 2 + random(i, 26) * 6;
      tree.add({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, z, rx: radius * 0.92, rz: 3, paint: petal, glow: 0.1 });
    }
    tree.add({ x, y, z: z + 3, rx: 2.4, paint: ramp(0xc03070, 0xf8b060, 0xfff0a0) });
  });
  tree.pasteOn(picture, 0.15);
  for (let i = 0; i < 26; i++) {
    const [x, y] = [random(i, 81) * POSTER_WIDTH, NAME + 20 + random(i, 82) * (room + 40)];
    const small = new Sculpture(16, 14).add({ x: 7, y: 6, rx: 5, ry: 2.6 + random(i, 83) * 1.5, paint: petal, glow: 0.12 });
    const one = new Picture(16, 14);
    small.pasteOn(one, 0.2);
    picture.paste(one, Math.round(x), Math.round(y));
  }
}

/** Klocki spadają na stos nad miastem, a nad nim świeci zorza. */
function* blocks(picture: Picture): Generator<void> {
  const { height } = picture;
  const side = POSTER_WIDTH / 10;
  const sky = ramp(0x060a28, 0x0c1c54, 0x144884, 0x2090a4, 0x7ce0c4);
  const aurora = ramp(0x0c3c60, 0x1cac9c, 0x7cf4c0, 0xf0fff0);
  const stackTop = height - BOTTOM - Math.round(side * 2.3);
  const skyline = stackTop + side;
  yield* rows(picture, 0, height, (x, y) => {
    const back = towerTop(x, 27, 5, skyline - 125, 95);
    const front = towerTop(x, 38, 9, skyline - 55, 75);
    if (y >= front) return windows(x, y, 38, front, toRgb(0x080c26), 0xffd890);
    if (y >= back) return windows(x, y, 27, back, toRgb(0x123062), 0x78dcd8);
    const ribbon = noise(x / 60, 14) * 40 + Math.sin(x / 38) * 18 + NAME + 62;
    const curtain = Math.exp(-(((y - ribbon) / (y > ribbon ? 16 : 95)) ** 2)) * (0.55 + noise(x / 4, 7) * 0.5);
    const base = shade(sky, (y / skyline) ** 1.4 * 0.8, x, y);
    return inks(base, shade(aurora, 0.3 + curtain * 0.5, x, y), clamp(curtain * 0.75));
  });
  stars(picture, skyline - 130, 0.006);

  const drawn = new Map<Kind, Picture>();
  const block = (kind: Kind, x: number, y: number) => {
    let one = drawn.get(kind);
    if (!one) {
      one = new Picture(side, side);
      paintBlock(one, 0, side, blockColors(kind), 7);
      drawn.set(kind, one);
    }
    picture.fill(Math.round(x) + 3, Math.round(y) + 4, side, side, INK, 0.25);
    picture.paste(one, Math.round(x), Math.round(y));
  };
  const stack = ['L.......I.', 'LJ.....SIZ', 'LLJJ.TTSIZ', 'OOSS.ZTLSS', 'OOISSZZLLL', 'TTTIOOJJJS', 'ZTOOIIIISS', 'ZZLLLTTTOO', 'IIIIJJTZZO', 'SSOOLLLJJJ', 'TOOSSIIIIL'];
  stack.forEach((row, r) => [...row].forEach((kind, c) => kind !== '.' && block(kind as Kind, c * side, stackTop + r * side)));
  yield;

  // Smuga światła i spadający klocek.
  const [left, bottom] = [3 * side, Math.min(stackTop - side * 0.35, NAME + side * 5)];
  const shapeTop = Math.round(bottom - side * 2);
  const beam = blockColors('T');
  for (let y = NAME - 6; y < shapeTop + side; y++) {
    const fade = clamp((y - NAME + 6) / (shapeTop - NAME + side)) ** 1.5;
    for (let x = left; x < left + 3 * side; x++) {
      const streak = 0.35 + noise(x / 3, 5) * 0.65;
      picture.set(x, y, shade(beam, 0.95, x, y), fade * streak * 0.5);
    }
  }
  for (const [c, r] of [[0, 0], [1, 0], [2, 0], [1, 1]] as const) block('T', left + c * side, shapeTop + r * side);
  // Obok wirują dalsze klocki.
  const small = (kind: Kind, cells: [number, number][], x: number, y: number, size: number) => {
    const one = new Picture(size, size);
    paintBlock(one, 0, size, blockColors(kind), 4);
    for (const [c, r] of cells) picture.paste(one, Math.round(x + c * size), Math.round(y + r * size));
  };
  small('S', [[1, 0], [0, 1], [1, 1], [0, 2]], 40, NAME + 40, 24);
  small('J', [[1, 0], [1, 1], [1, 2], [0, 2]], 346, NAME + 14, 24);
}

/** Wysokość wieżowca w danym miejscu. */
const towerTop = (x: number, width: number, seed: number, base: number, spread: number): number =>
  Math.round(base + random(Math.floor(x / width), seed) * spread);

function windows(x: number, y: number, width: number, top: number, wall: Rgb, lamp: number): Rgb {
  const inside = x % width;
  if (inside === 0 || y - top < 2) return inks(wall, WHITE, 0.14);
  const [column, row] = [Math.floor(inside / 5), Math.floor((y - top) / 7)];
  const isPane = inside % 5 > 1 && (y - top) % 7 > 2 && inside < width - 3 && row > 0;
  if (!isPane) return wall;
  const isLit = random(Math.floor(x / width) * 31 + column, row + width) > 0.6;
  return inks(wall, toRgb(lamp), isLit ? 0.85 : 0.1);
}

const model = (id: string): CarModel => MODELS.find((one) => one.id === id) ?? MODELS[0]!;

/** Auto wychodzi bokiem z zakrętu, a rywal siedzi mu na ogonie. */
function* race(picture: Picture): Generator<void> {
  const { height } = picture;
  const room = height - BOTTOM - NAME;
  const horizon = Math.round(NAME + room * 0.3);
  const sky = ramp(0x1c58c0, 0x3c94e4, 0x84d0f8, 0xe4f8ff);
  const cloudy = ramp(0x8cb4e0, 0xe4f0ff, 0xffffff);
  const hills = ramp(0x1c5c5c, 0x3c9870, 0x9cd890);
  const grass = ramp(0x0c4020, 0x2c8428, 0x6cc434, 0xc4f068);
  const asphalt = ramp(0x1c1c2c, 0x44465c, 0x7c8098, 0xb8bccc);
  const curb = [ramp(0x6c1428, 0xe83048, 0xff9890), ramp(0x8c90a8, 0xf0f2fc, 0xffffff)] as const;
  yield* rows(picture, 0, horizon, (x, y) => {
    const far = horizon - 22 - noise(x / 55, 6) * 62;
    const near = horizon - 4 - noise(x / 34, 12) * 30;
    if (y >= near) return shade(grass, 0.35 + (y - near) / 60 + (noise(x / 5, y / 3) - 0.5) * 0.4, x, y);
    if (y >= far) return shade(hills, 0.75 - (y - far) / 90 + (noise(x / 12, y / 9) - 0.5) * 0.25, x, y);
    const cover = noise(x / 62, y / 24 + 8) + noise(x / 18, y / 11) * 0.38;
    if (cover > 0.86) return shade(cloudy, 0.35 + (cover - 0.86) * 2.4, x, y);
    return shade(sky, (y / horizon) ** 1.2 * 0.95, x, y);
  });
  const depth = height - horizon;
  /** Środek i połowa szerokości drogi w danym rzędzie. */
  const road = (y: number): [number, number] => {
    const near = (y - horizon) / depth;
    return [MIDDLE + 150 * Math.sin((1 - near) ** 2.2 * 3.6) * (1 - near) ** 0.6 - 30 * near, 9 + near * 285];
  };
  yield* rows(picture, horizon, height, (x, y) => {
    const near = (y - horizon) / depth;
    const [center, half] = road(y);
    const across = (x - center) / half;
    const along = 34 / (near + 0.045);
    if (Math.abs(across) < 1) {
      const isLine = Math.abs(across) < 0.022 && along % 6 < 3;
      const isEdge = Math.abs(Math.abs(across) - 0.93) < 0.016;
      if (isLine || isEdge) return shade(curb[1], 0.55, x, y);
      const tyres = Math.min(Math.abs(across + 0.3), Math.abs(across - 0.22)) < 0.06 ? -0.16 : 0;
      return shade(asphalt, 0.5 + tyres + (random(x, y) - 0.5) * 0.16 + (noise(x / 30, y / 8) - 0.5) * 0.16, x, y);
    }
    if (Math.abs(across) < 1.13) return shade(curb[Math.floor(along * 0.9) % 2 === 0 ? 0 : 1], 0.62 - (Math.abs(across) - 1) * 2, x, y);
    const mown = Math.floor(along / 3) % 2 ? 0.07 : 0;
    return shade(grass, 0.5 + mown + (noise(x / (2 + near * 7), y / (1 + near * 5)) - 0.5) * 0.45, x, y);
  });

  // Drzewa wzdłuż drogi.
  const leaves = ramp(0x0a3820, 0x1c7c34, 0x5cc040, 0xd0f47c);
  const trees = new Sculpture(POSTER_WIDTH, height);
  for (const [x, near, seed] of [[22, 0.06, 1], [70, 0.02, 2], [412, 0.12, 3], [16, 0.24, 4], [386, 0.03, 5], [120, 0.015, 6]] as const) {
    const y = horizon + near * depth + 4;
    const size = 11 + near * 105;
    trees.tube([[x, y], [x, y - size]], size * 0.13, { z: near * 200, paint: ramp(0x34180c, 0x8c5830, 0xc89460) });
    for (let i = 0; i < 26; i++) {
      const angle = i * 2.4;
      const away = Math.sqrt(i / 26) * size * 0.72;
      trees.add({ x: x + Math.cos(angle) * away, y: y - size * 1.5 + Math.sin(angle) * away * 0.9, z: near * 200 + size - away * 0.6, rx: size * 0.3 * (0.8 + random(i, seed) * 0.5), paint: leaves, fur: 0.35 });
    }
  }
  trees.pasteOn(picture, 0.25);
  yield;

  const scale = Math.min(14.5, room / 27);
  const carX = MIDDLE - 4;
  const carY = NAME + room * 0.72;
  const [rivalX] = road(NAME + room * 0.42);
  const rival = yield* carPicture(model('burr'), 1.05, scale * 0.42);
  shadowUnder(picture, rivalX + 8, NAME + room * 0.43, scale * 5);
  picture.paste(rival, Math.round(rivalX - rival.width / 2), Math.round(NAME + room * 0.42 - rival.height * 0.6));
  yield;

  // Dym spod tylnych kół.
  for (let i = 0; i < 26; i++) {
    const back = i / 25;
    const [x, y] = [carX - scale * (8 + back * 8) + (random(i, 1) - 0.5) * 24, carY - scale * (1 + back * 3.4) + (random(i, 2) - 0.5) * 26];
    puff(picture, x, y, 14 + back * 22 + random(i, 3) * 10, i, 0.75 - back * 0.45);
    if (i % 6 === 0) yield;
  }
  shadowUnder(picture, carX + 6, carY + scale, scale * 11.5);
  const car = yield* carPicture(model('arrow'), 0.62, scale);
  yield;
  picture.paste(car, Math.round(carX - car.width / 2), Math.round(carY - car.height * 0.6));
  for (let i = 0; i < 7; i++) puff(picture, carX - scale * 9.5 + random(i, 4) * 44, carY - 4 + random(i, 5) * 34, 13 + random(i, 6) * 9, i + 40, 0.6);
}

function shadowUnder(picture: Picture, x: number, y: number, radius: number): void {
  for (let py = Math.floor(y - radius * 0.5); py <= y + radius * 0.5; py++) {
    for (let px = Math.floor(x - radius); px <= x + radius; px++) {
      const inside = 1 - ((px - x) / radius) ** 2 - ((py - y) / (radius * 0.5)) ** 2;
      if (inside > 0) picture.set(px, py, INK, smoothstep(0, 0.45, inside) * 0.55);
    }
  }
}

function puff(picture: Picture, x: number, y: number, radius: number, seed: number, strength: number): void {
  const smoke = ramp(0x8c90b0, 0xd4d8ec, 0xffffff);
  for (let py = Math.floor(y - radius); py <= y + radius; py++) {
    for (let px = Math.floor(x - radius); px <= x + radius; px++) {
      const [u, v] = [(px - x) / radius, (py - y) / radius];
      const cover = 1 - Math.hypot(u, v) + (noise(px / 8 + seed * 5, py / 8) - 0.5) * 0.7;
      if (cover > 0.1) picture.set(px, py, shade(smoke, 0.62 - (u + v) * 0.35, px, py), clamp(cover * 1.5) * strength);
    }
  }
}

const POSTERS = { ticTacToe, snake, mole, gomoku, blocks, race } satisfies Record<string, Poster>;
export type PosterName = keyof typeof POSTERS;

/** Maluje plakat razem z ramką. Dół ciemnieje, żeby opis był czytelny. */
export function* paintPoster(name: PosterName, height: number, frame: Ramp, finish: (picture: Picture) => void): Generator<void> {
  const picture = new Picture(POSTER_WIDTH, height);
  yield* POSTERS[name](picture);
  const border = 5;
  const corner = 9;
  for (let y = 0; y < height; y++) {
    const dark = Math.max(smoothstep(height - BOTTOM - 25, height - BOTTOM + 60, y) * 0.78, smoothstep(NAME, 20, y) * 0.3);
    for (let x = 0; x < POSTER_WIDTH; x++) {
      const [right, bottom] = [POSTER_WIDTH - 1 - x, height - 1 - y];
      const slant = Math.min(x, right) + Math.min(y, bottom) - corner;
      const edge = Math.min(x, y, right, bottom, slant);
      if (slant < 0) picture.erase(x, y);
      else if (edge === 0 || edge === border) picture.set(x, y, INK);
      else if (edge < border) {
        const isLit = Math.min(x, y) <= Math.min(right, bottom);
        picture.set(x, y, shade(frame, (isLit ? 0.72 : 0.4) + (edge === 2 ? 0.18 : 0), x, y));
      } else if (dark > 0) picture.set(x, y, INK, dark);
    }
    if (y % 16 === 0) yield;
  }
  finish(picture);
}
