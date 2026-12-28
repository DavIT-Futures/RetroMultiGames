import { clamp, drawBalls, noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ball, type Ramp, type Rgb } from '../pixels';
import { areWindowsLit, between, BARK, BLUE, castShadow, CREAM, INK, LIT, next, pick, RED, STEEL, WHITE, type Prop } from './props';

/**
 * Budowle w rzucie izometrycznym, jak w dawnych grach o budowaniu miast: widać dach i dwie ściany.
 * Oś x biegnie w prawo w dół, oś y w lewo w dół, a z w górę. Ściana lewa jest jasna, a prawa w cieniu.
 */

type Paint = (u: number, v: number) => Rgb | null;
interface Point {
  x: number;
  y: number;
}

const SMOKE = ramp(0xa8a8b4, 0xd8d8e0, 0xffffff);
const NIGHT_GLASS = toRgb(0x1a2450);

export class Model {
  readonly picture: Picture;
  private readonly cx: number;
  private readonly cy: number;

  /** Podstawa ma `wide` w osi x i `deep` w osi y, a całość mieści się pod `tall`. */
  constructor(
    readonly wide: number,
    readonly deep: number,
    readonly tall: number,
    margin = 14,
  ) {
    this.picture = new Picture(Math.ceil(wide + deep + margin * 2 + tall * 0.35), Math.ceil((wide + deep) / 2 + tall + margin * 2));
    this.cx = deep + margin;
    this.cy = tall + margin;
  }

  at(x: number, y: number, z: number): Point {
    return { x: this.cx + x - y, y: this.cy + (x + y) / 2 - z };
  }

  /** Równoległobok: róg i dwa boki. Farba dostaje miejsce w jednostkach obu boków. */
  sheet(corner: Point, a: Point, b: Point, lengthA: number, lengthB: number, paint: Paint): void {
    const det = a.x * b.y - a.y * b.x;
    if (Math.abs(det) < 0.01) return;
    const xs = [corner.x, corner.x + a.x, corner.x + b.x, corner.x + a.x + b.x];
    const ys = [corner.y, corner.y + a.y, corner.y + b.y, corner.y + a.y + b.y];
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
        const [px, py] = [x + 0.5 - corner.x, y + 0.5 - corner.y];
        const u = (px * b.y - py * b.x) / det;
        const v = (a.x * py - a.y * px) / det;
        if (u < -0.004 || v < -0.004 || u > 1.004 || v > 1.004) continue;
        const color = paint(u * lengthA, v * lengthB);
        if (color) this.picture.set(x, y, color);
      }
    }
  }

  private face(from: [number, number, number], toA: [number, number, number], toB: [number, number, number], lengthA: number, lengthB: number, paint: Paint): void {
    const [p, a, b] = [this.at(...from), this.at(...toA), this.at(...toB)];
    this.sheet(p, { x: a.x - p.x, y: a.y - p.y }, { x: b.x - p.x, y: b.y - p.y }, lengthA, lengthB, paint);
  }

  /** Lewa ściana, na dalekim końcu osi y. Farba: ile od lewej i ile od ziemi. */
  left(x0: number, x1: number, y: number, z0: number, z1: number, paint: Paint): void {
    this.face([x0, y, z0], [x1, y, z0], [x0, y, z1], x1 - x0, z1 - z0, paint);
  }

  /** Prawa ściana, na dalekim końcu osi x. */
  right(x: number, y0: number, y1: number, z0: number, z1: number, paint: Paint): void {
    this.face([x, y1, z0], [x, y0, z0], [x, y1, z1], y1 - y0, z1 - z0, paint);
  }

  top(x0: number, x1: number, y0: number, y1: number, z: number, paint: Paint): void {
    this.face([x0, y0, z], [x1, y0, z], [x0, y1, z], x1 - x0, y1 - y0, paint);
  }

  /** Połać dachu od okapu do kalenicy wzdłuż osi x albo y. */
  slope(from: [number, number, number], along: [number, number, number], up: [number, number, number], length: number, rise: number, paint: Paint): void {
    this.face(from, along, up, length, rise, paint);
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colors: Ramp, light = 0): void {
    const plain = (base: number): Paint => (u, v) => shade(colors, base + light + (random(Math.floor(u) + 60, Math.floor(v)) - 0.5) * 0.08, Math.floor(u), Math.floor(v));
    this.left(x0, x1, y1, z0, z1, plain(0.68));
    this.right(x1, y0, y1, z0, z1, plain(0.36));
    this.top(x0, x1, y0, y1, z1, plain(0.86));
  }

  balls(balls: Ball[], x: number, y: number, z: number): void {
    const p = this.at(x, y, z);
    drawBalls(this.picture, balls, Math.round(p.x), Math.round(p.y));
  }

  /** Dokłada kontur i cień rzucony w prawo. Dym w `extra` konturu nie ma. */
  done(shadowTall = this.tall * 0.5, extra?: () => void): Prop {
    const { width, height } = this.picture;
    const whole = new Picture(width, height);
    const right = this.at(this.wide, 0, 0);
    const front = this.at(this.wide, this.deep, 0);
    const reach = Math.min(width - right.x - 2, shadowTall * 0.7);
    for (let y = Math.round(right.y - reach * 0.4); y <= front.y + 2; y++) {
      const part = clamp((y - right.y) / Math.max(1, front.y - right.y));
      const from = y < right.y ? right.x - 6 : right.x + (front.x - right.x) * part - 4;
      const to = right.x + reach * (1 - part * 0.9) - Math.max(0, right.y - y) * 0.5;
      for (let x = Math.round(from); x < to; x++) whole.set(x, y, INK, 0.38 * smoothstep(to, to - 7, x));
    }
    this.picture.finish(INK, { x: 1, y: 1, alpha: 0.25 });
    extra?.();
    whole.paste(this.picture, 0, 0);
    return { picture: whole, baseX: Math.round(front.x), baseY: Math.round(front.y) };
  }
}

const grain = (u: number, v: number) => (random(Math.floor(u) + 90, Math.floor(v) + 90) - 0.5) * 0.12;

/** Dym z komina, coraz szerszy i coraz bledszy. */
function smoke(model: Model, x: number, y: number, z: number): void {
  const p = model.at(x, y, z);
  for (let i = 0; i < 22; i++) {
    const radius = 1.4 + i * 0.2;
    const [cx, cy] = [p.x + Math.sin(i / 4) * 2 + i * 0.35, p.y - i * 1.1];
    for (let j = -Math.ceil(radius); j <= radius; j++) {
      for (let k = -Math.ceil(radius); k <= radius; k++) {
        if (Math.hypot(j, k) <= radius) model.picture.set(Math.round(cx + k), Math.round(cy + j), shade(SMOKE, 0.7 - (k + j) / radius / 4, k + 40, j + 40), 0.2 * (1 - i / 24));
      }
    }
  }
}

interface Cottage {
  roof: Ramp;
  walls?: Ramp;
  timber?: boolean;
  size?: number;
  /** Śnieg na dachu. */
  snowy?: boolean;
  lit?: boolean;
  tower?: Ramp;
}

/** Wiejski dom z belkami w ścianach, stromym dachem, kominem i skrzynkami kwiatów. Z wieżą to kościółek. */
export function cottage({ roof, walls = CREAM, timber = true, size = 1, snowy, lit, tower }: Cottage): () => Prop {
  return () => {
    const wide = Math.round(between(44, 58) * size);
    const deep = Math.round(between(32, 38) * size);
    const wall = Math.round(between(19, 23) * size);
    const rise = Math.round(deep * 0.72);
    const spire = tower ? Math.round(34 * size) : 0;
    const model = new Model(wide + 2, deep, wall + rise + 30 + spire * 1.2);
    const window = (u: number, v: number, at: number, w = 8, h = 9, from = 8): Rgb | null => {
      const [x, y] = [u - at, v - from];
      if (x < -1.5 || y < -1.5 || x > w + 1.5 || y > h + 1.5) return null;
      if (y < 0 && y > -2.5) return [[230, 70, 90], [255, 200, 70], [90, 170, 70]][Math.floor(u) % 3] as unknown as Rgb;
      if (x < 0 || y < 0 || x > w || y > h || Math.abs(x - w / 2) < 0.6 || Math.abs(y - h / 2) < 0.6) return WHITE[17]!;
      return lit || areWindowsLit() ? LIT[y > h / 2 ? 2 : 1]! : shade(BLUE, 0.3 + (x + y) * 0.03, Math.floor(x), Math.floor(y));
    };
    const plaster = (u: number, v: number, length: number, light: number): Rgb => {
      if (v < 4) return shade(STEEL, light * 0.7 + (Math.floor(u / 5) % 2 ? 0.1 : 0) + grain(u, v), Math.floor(u), Math.floor(v));
      const isBeam = timber && (u < 2.4 || u > length - 2.4 || Math.abs(v - wall * 0.52) < 1.2 || v > wall - 2.4 || Math.abs((u % (length / 3)) - 1) < 1.2 || Math.abs((u % (length / 3)) - (v - 4) * 0.8) < 1);
      return shade(isBeam ? BARK : walls, isBeam ? light * 0.55 : light + 0.12 + grain(u, v) * 0.7, Math.floor(u), Math.floor(v));
    };
    const thatch = (light: number, length: number, height: number): Paint => (u, v) => {
      if (snowy && noise(u / 9 + 30, v / 8) > 0.12 + (v < 4 ? 0.2 : 0)) return shade(WHITE, light + 0.3 + (noise(u / 6, v / 5) - 0.5) * 0.2, Math.floor(u), Math.floor(v));
      const row = Math.floor(v / 4);
      const tile = v % 4 < 1 ? -0.17 : (u + (row % 2) * 2.5) % 5 < 0.9 ? -0.09 : 0;
      const ridge = v > height - 2.5 ? 0.2 : v < 1.6 ? -0.15 : 0;
      return shade(roof, light + tile + ridge + grain(u, v) + (random(Math.floor((u + (row % 2) * 2.5) / 5) + Math.round(length), row) - 0.5) * 0.14, Math.floor(u), Math.floor(v));
    };
    // Kalenica biegnie wzdłuż osi x, więc prawa ściana ma szczyt.
    const middle = deep / 2;
    model.left(0, wide, deep, 0, wall, (u, v) => {
      const door = Math.abs(u - wide * 0.5);
      if (door < 5.5 && v < 15) return door > 4.3 || v > 13.8 ? BARK[4]! : shade(BARK, 0.62 + (Math.floor(u) % 3 ? 0 : -0.16), Math.floor(u), Math.floor(v));
      return window(u, v, wide * 0.14) ?? window(u, v, wide * 0.7) ?? plaster(u, v, wide, 0.74);
    });
    model.right(wide, 0, deep, 0, wall + rise, (u, v) => {
      if (v > wall + (rise * (1 - Math.abs(u - middle) / middle)) - 0.5) return null;
      return window(u, v, middle - 4) ?? window(u, v, middle - 3, 6, 6, wall + 4) ?? plaster(u, v, deep, 0.42);
    });
    const over = 4;
    const drop = (over * rise) / middle;
    const slant = Math.hypot(middle + over, rise + drop);
    model.slope([-over, deep + over, wall - drop], [wide + over, deep + over, wall - drop], [-over, middle, wall + rise], wide + over * 2, slant, thatch(0.62, wide, slant));
    // Wąski pasek drugiej połaci za szczytem.
    model.slope([wide + over, middle, wall + rise], [wide + over - 1, middle, wall + rise + 0.5], [wide + over, -over, wall - drop], 2, slant, () => shade(snowy ? WHITE : roof, 0.32, 0, 0));
    const chimney = wide * 0.24;
    model.box(chimney, chimney + 7, middle - 5, middle + 2, wall + rise * 0.55, wall + rise + 9, ramp(0x3c2420, 0x8c5c50, 0xd0a898));
    if (tower) {
      const [x0, y0, s] = [wide * 0.62, middle - 8, 17];
      const height = wall + rise + spire * 0.45;
      model.left(x0, x0 + s, y0 + s, wall + rise * 0.2, height, (u, v) => window(u, v, 5, 7, 9, height - wall - rise * 0.2 - 16) ?? plaster(u, v + 9, s, 0.76));
      model.right(x0 + s, y0, y0 + s, wall + rise * 0.2, height, (u, v) => window(u, v, 5, 7, 9, height - wall - rise * 0.2 - 16) ?? plaster(u, v + 9, s, 0.42));
      cone(model, x0 - 2, y0 - 2, s + 4, height, spire * 0.8, tower);
      model.balls([{ x: 0, y: -2, rx: 1.6, ry: 1.6, colors: ramp(0x8c6410, 0xf0c040, 0xfff4b0) }], x0 + s / 2, y0 + s / 2, height + spire * 0.8);
    }
    return model.done(undefined, tower ? undefined : () => smoke(model, chimney + 3.5, middle - 2, wall + rise + 11));
  };
}

/** Czterospadowy szpic nad kwadratem. */
export function cone(model: Model, x: number, y: number, size: number, z: number, height: number, colors: Ramp): void {
  const tip = model.at(x + size / 2, y + size / 2, z + height);
  const [a, b, c] = [model.at(x, y + size, z), model.at(x + size, y + size, z), model.at(x + size, y, z)];
  triangle(model.picture, a, b, tip, (u, v) => shade(colors, 0.74 - v * 0.08 - ((v * height) % 4 < 1 ? 0.14 : 0) + grain(u * 40, v * 40), Math.floor(u * 40), Math.floor(v * 40)));
  triangle(model.picture, b, c, tip, (u, v) => shade(colors, 0.4 - ((v * height) % 4 < 1 ? 0.12 : 0) + grain(u * 40, v * 40), Math.floor(u * 40), Math.floor(v * 40)));
}

/** Trójkąt z podstawą od `a` do `b`. Farba dostaje miejsce wzdłuż podstawy i wysokość, oba od 0 do 1. */
function triangle(picture: Picture, a: Point, b: Point, tip: Point, paint: (u: number, v: number) => Rgb): void {
  const [ab, at] = [{ x: b.x - a.x, y: b.y - a.y }, { x: tip.x - a.x, y: tip.y - a.y }];
  const det = ab.x * at.y - ab.y * at.x;
  for (let y = Math.floor(Math.min(a.y, b.y, tip.y)); y <= Math.max(a.y, b.y, tip.y); y++) {
    for (let x = Math.floor(Math.min(a.x, b.x, tip.x)); x <= Math.max(a.x, b.x, tip.x); x++) {
      const [px, py] = [x + 0.5 - a.x, y + 0.5 - a.y];
      const u = (px * at.y - py * at.x) / det;
      const v = (ab.x * py - ab.y * px) / det;
      if (u >= -0.01 && v >= -0.01 && u + v <= 1.01) picture.set(x, y, paint(v < 0.98 ? clamp(u / (1 - v)) : 0.5, v));
    }
  }
}

/** Studnia z daszkiem. */
export function well(): Prop {
  const model = new Model(18, 18, 34);
  model.box(2, 16, 2, 16, 0, 9, STEEL);
  model.top(4, 14, 4, 14, 9.2, () => NIGHT_GLASS);
  for (const [x, y] of [[3, 9], [15, 9]] as const) model.box(x - 1, x + 1, y - 1, y + 1, 9, 24, BARK);
  cone(model, -1, -1, 20, 23, 12, ramp(0x4c1410, 0xa43824, 0xe06c40, 0xffb484));
  return model.done(12);
}

/** Wóz z sianem. */
export function hayCart(): Prop {
  const straw = ramp(0x5a3408, 0xb8801c, 0xf0c84a, 0xfff2a8);
  const model = new Model(34, 18, 30);
  model.box(0, 32, 2, 16, 7, 13, BARK, 0.1);
  model.balls(Array.from({ length: 26 }, (): Ball => ({ x: between(-15, 15), y: between(-9, 3), z: next() * 6, rx: between(4, 6), ry: between(3, 5), colors: straw, fur: 0.9 })), 16, 9, 16);
  for (const x of [6, 25]) model.balls([{ x: 0, y: 0, rx: 5.6, ry: 6.4, colors: BARK }, { x: 0, y: 0, z: 4, rx: 3.6, ry: 4.4, colors: ramp(0x6c4420, 0xc89050, 0xf4d090) }, { x: 0, y: 0, z: 7, rx: 1.4, ry: 1.6, colors: BARK }], x, 17, 5);
  return model.done(10);
}

/** Piramida z rzędów kamiennych bloków. Każda ma trochę inną wielkość, a niektóre jasny czubek. */
export function pyramid(from = 90, to = 130): () => Prop {
  return () => {
    const size = Math.round(between(from, to));
    const height = Math.round(size * 0.78);
    const stone = ramp(0x5c3414, 0xa86c2c, 0xe0a850, 0xf8d890, 0xfff4cc);
    const model = new Model(size, size, height + 4, 10);
    const [a, b, c] = [model.at(0, size, 0), model.at(size, size, 0), model.at(size, 0, 0)];
    const tip = model.at(size / 2, size / 2, height);
    const id = Math.floor(next() * 90);
    const hasCap = next() > 0.4;
    const face = (light: number, side: number) => (u: number, v: number): Rgb => {
      const level = v * (height / 5);
      const row = Math.floor(level);
      const along = (u - 0.5) * size * (1 - v);
      const block = Math.floor((along + 200 + (row % 2) * 5) / 10);
      const joint = level % 1 < 0.24 ? -0.17 : (along + 200 + (row % 2) * 5) % 10 < 1 ? -0.13 : level % 1 > 0.8 ? 0.07 : 0;
      const worn = noise(along / 9 + id, v * 14 + side) > 0.74 ? -0.12 : 0;
      const isDoor = side === 0 && v < 0.17 && Math.abs(along) < 6 - v * 12;
      if (isDoor) return INK;
      const isCap = hasCap && v > 0.8 + noise(along / 4, id) * 0.08;
      return shade(isCap ? CREAM : stone, light + joint + worn + (random(block + id, row + side) - 0.5) * 0.12 + v * 0.08, Math.floor(along) + 300, Math.floor(v * height));
    };
    triangle(model.picture, a, b, tip, face(0.76, 0));
    triangle(model.picture, b, c, tip, face(0.4, 1));
    return model.done(size * 0.6);
  };
}

/** Obelisk ze znakami. */
export function obelisk(): Prop {
  const stone = ramp(0x5c3414, 0xa86c2c, 0xe0a850, 0xf8d890);
  const model = new Model(22, 22, 86);
  model.box(0, 22, 0, 22, 0, 6, stone);
  const signs = (light: number): Paint => (u, v) => shade(stone, light - (u > 3 && u < 9 && random(Math.floor(u / 2), Math.floor(v / 2)) > 0.6 && v % 8 > 2 ? 0.3 : 0), Math.floor(u), Math.floor(v));
  model.left(5, 17, 17, 6, 70, signs(0.76));
  model.right(17, 5, 17, 6, 70, signs(0.42));
  cone(model, 5, 5, 12, 70, 10, ramp(0x8c6410, 0xf0c040, 0xfff4b0));
  return model.done(34);
}

/** Pasiasty namiot na pustyni albo w parku maszyn. */
export function tent(...colors: Ramp[]): () => Prop {
  return () => {
    const paint = pick(colors.length ? colors : [RED, BLUE]);
    const model = new Model(46, 34, 44);
    const stripes = (light: number, length: number): Paint => (u, v) => shade(Math.floor((u / length) * 7) % 2 ? CREAM : paint, light - (v < 1.5 ? 0.2 : 0) + grain(u, v) * 0.5, Math.floor(u), Math.floor(v));
    model.left(0, 46, 34, 0, 15, (u, v) => (Math.abs(u - 23) < 7 - v * 0.2 ? INK : stripes(0.72, 46)(u, v)));
    model.right(46, 0, 34, 0, 15, stripes(0.4, 34));
    const [a, b, c, tip] = [model.at(-3, 37, 14), model.at(49, 37, 14), model.at(49, -3, 14), model.at(23, 17, 38)];
    const cloth = (light: number) => (u: number, v: number) => shade(Math.floor(u * 7) % 2 ? CREAM : paint, light + v * 0.1, Math.floor(u * 40), Math.floor(v * 40));
    triangle(model.picture, a, b, tip, cloth(0.78));
    triangle(model.picture, b, c, tip, cloth(0.44));
    return model.done(16);
  };
}

export interface CityLook {
  /** W nocy świecą się okna i neony. */
  night: boolean;
}

const GLASS = ramp(0x10305c, 0x2c6ca8, 0x6cb4e4, 0xd4f4ff);
const BRICKS = [ramp(0x3c140c, 0x8c3c28, 0xc8705c, 0xf4b8a0), ramp(0x44301c, 0x98704c, 0xd0a878, 0xf8dcb4), ramp(0x2c2c38, 0x686878, 0xa4a4b0, 0xe0e0e8), ramp(0x4c3c14, 0xac8c3c, 0xe4c878, 0xfff0c0), ramp(0x1c3c38, 0x4c8078, 0x8cbcac, 0xd8f4e4)];
const DUSK = [ramp(0x0c0a28, 0x2a2260, 0x5846a0, 0x9080d8), ramp(0x07141f, 0x183c5a, 0x347898, 0x80c8dc), ramp(0x180a24, 0x4c2458, 0x8c4488, 0xd890c8), ramp(0x10102c, 0x2c2c5c, 0x545490, 0x9c9cd0)];
const NEONS = [0xff3cb4, 0x38f0f0, 0xffd23c, 0x7cff5c, 0xff7c3c].map(toRgb);

/** Ściana z rzędami okien. */
function windows(walls: Ramp, light: number, night: boolean, id: number, step: { across: number; up: number }, glass = GLASS): Paint {
  return (u, v) => {
    const [column, row] = [Math.floor(u / step.across), Math.floor((v - 3) / step.up)];
    const [x, y] = [u % step.across, (v - 3) % step.up];
    const isGlass = v > 3 && x > step.across * 0.26 && x < step.across * 0.86 && y > step.up * 0.22 && y < step.up * 0.8;
    if (!isGlass) return shade(walls, light + (y < 1 ? 0.12 : 0) + grain(u, v) * 0.7, Math.floor(u), Math.floor(v));
    const luck = random(column + id * 7, row + id * 13);
    if (night) return luck > 0.42 ? LIT[Math.floor(luck * 40) % 4]! : walls[2]!;
    if (areWindowsLit() && luck > 0.5) return LIT[Math.floor(luck * 40) % 4]!;
    return shade(glass, light * 0.7 + luck * 0.24 + (y / step.up) * 0.2, Math.floor(u), Math.floor(v));
  };
}

function roofThings(model: Model, x0: number, x1: number, y0: number, y1: number, z: number, kind: number): void {
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  if (kind === 0) {
    // Zbiornik na wodę na nóżkach.
    for (const dx of [-4, 4]) for (const dy of [-4, 4]) model.box(cx + dx, cx + dx + 1.4, cy + dy, cy + dy + 1.4, z, z + 7, BARK);
    model.balls(Array.from({ length: 9 }, (_, i): Ball => ({ x: 0, y: -i, z: i, rx: 6.4, ry: 3.6, colors: BARK, fur: 0.4 })).concat({ x: 0, y: -11, z: 12, rx: 6.6, ry: 4, colors: STEEL }), cx + 1, cy + 1, z + 8);
  } else if (kind === 1) {
    for (let i = 0; x0 + 13 + i * 9 < x1; i++) model.box(x0 + 5 + i * 9, x0 + 11 + i * 9, cy - 4, cy + 3, z, z + 5, STEEL);
    model.balls([{ x: 0, y: -8, rx: 0.8, ry: 9, colors: STEEL }, { x: 0, y: -17, rx: 1.4, ry: 1.4, colors: RED }], x1 - 6, y0 + 6, z);
  } else if (kind === 2) {
    // Lądowisko dla helikoptera.
    model.top(cx - 11, cx + 11, cy - 11, cy + 11, z + 0.3, (u, v) => {
      const d = Math.hypot(u - 11, v - 11);
      const isH = Math.abs(v - 11) < 5 && (Math.abs(Math.abs(u - 11) - 3.4) < 1.2 || Math.abs(v - 11) < 1.1) && Math.abs(u - 11) < 4.6;
      return d > 11 ? null : d > 9 || isH ? toRgb(0xffe878) : shade(STEEL, 0.3, Math.floor(u), Math.floor(v));
    });
  } else {
    // Ogród na dachu.
    model.top(x0 + 4, x1 - 4, y0 + 4, y1 - 4, z + 0.3, (u, v) => shade(ramp(0x144420, 0x3c8c34, 0x98d458), 0.5 + grain(u, v), Math.floor(u), Math.floor(v)));
    model.balls([[-6, 0], [5, 2], [0, -4]].map(([x, y]): Ball => ({ x: x!, y: y! - 3, rx: 4, ry: 4, colors: ramp(0x0a3020, 0x2c8030, 0x98d850), fur: 0.6 })), cx, cy, z);
  }
}

/** Biurowiec albo wieżowiec z kilku coraz węższych pięter. */
export function tower({ night }: CityLook): () => Prop {
  return () => {
    const size = Math.round(between(34, 48));
    const tiers = 1 + Math.floor(next() * 3);
    const height = Math.round(between(60, 96)) + tiers * 18;
    const walls = night ? pick(DUSK) : pick([STEEL, WHITE, BRICKS[2]!, BRICKS[3]!]);
    const glass = pick([GLASS, ramp(0x0c3c3c, 0x2c8c80, 0x84dcc4, 0xe4fff4), ramp(0x2c1c4c, 0x5c4c94, 0xa494d4, 0xe8e0ff)]);
    const id = Math.floor(next() * 99);
    const step = pick([{ across: 6, up: 7 }, { across: 8.4, up: 6 }, { across: 5, up: 11 }]);
    const model = new Model(size + 8, size + 8, height + 34);
    model.box(0, size + 8, 0, size + 8, 0, 3, STEEL);
    let [z, inset] = [3, 4];
    for (let tier = 0; tier < tiers; tier++) {
      const top = tier === tiers - 1 ? height : 3 + (height * (tier + 1) * 0.86) / tiers;
      const [from, to] = [inset, size + 8 - inset];
      model.left(from, to, to, z, top, windows(walls, 0.7, night, id + tier, step, glass));
      model.right(to, from, to, z, top, windows(walls, 0.38, night, id + tier + 40, step, glass));
      model.top(from, to, from, to, top, (u, v) => shade(walls, Math.min(u, v, to - from - u, to - from - v) < 2 ? 0.98 : 0.6 + grain(u, v), Math.floor(u), Math.floor(v)));
      z = top;
      if (tier < tiers - 1) inset += 5;
    }
    const [from, to] = [inset, size + 8 - inset];
    roofThings(model, from, to, from, to, z, to - from > 26 ? Math.floor(next() * 4) : 1);
    if (night) {
      const neon = pick(NEONS);
      const strip: Paint = (_u, v) => (v < 1.6 || v > 3.4 ? neon : null);
      model.left(from, to, to, z - 7, z - 2, strip);
      model.right(to, from, to, z - 7, z - 2, strip);
      // Szyld pionowo na ścianie.
      model.left(from + 4, from + 11, to, z - 48, z - 12, (u, v) => (u < 1 || u > 6 || v < 1 || v > 35 ? neon : random(Math.floor(u / 1.6) + id, Math.floor(v / 2)) > 0.45 && v % 7 > 1.4 ? WHITE[19]! : INK));
    }
    return model.done(height * 0.5);
  };
}

/** Kamienica ze sklepem na parterze: markiza, witryna i gzymsy. */
export function tenement({ night }: CityLook): () => Prop {
  return () => {
    const wide = Math.round(between(40, 58));
    const deep = Math.round(between(32, 42));
    const floors = 2 + Math.floor(next() * 3);
    const height = 17 + floors * 12;
    const walls = night ? pick(DUSK) : pick(BRICKS);
    const awning = pick([RED, BLUE, ramp(0x0c4038, 0x28a088, 0xb0ffe8), ramp(0x5c3c04, 0xe0a010, 0xfff0a0)]);
    const neon = pick(NEONS);
    const id = Math.floor(next() * 99);
    const model = new Model(wide + 5, deep + 5, height + 28);
    model.box(0, wide + 5, 0, deep + 5, 0, 2, STEEL);
    const shop = (light: number, length: number): Paint => (u, v) => {
      if (v > 15) return shade(WHITE, light, Math.floor(u), Math.floor(v));
      if (Math.abs(u - length / 2) < 4) return shade(BARK, light * 0.8, Math.floor(u), Math.floor(v));
      if (v < 3 || u % 14 < 1.4) return shade(walls, light * 0.8, Math.floor(u), Math.floor(v));
      return night || areWindowsLit() ? LIT[2]! : shade(GLASS, light + (u + v) * 0.006, Math.floor(u), Math.floor(v));
    };
    model.left(0, wide, deep, 2, 19, shop(0.7, wide));
    model.right(wide, 0, deep, 2, 19, shop(0.42, deep));
    const step = { across: 9, up: 12 };
    model.left(0, wide, deep, 19, height, windows(walls, 0.68, night, id, step));
    model.right(wide, 0, deep, 19, height, windows(walls, 0.38, night, id + 9, step));
    // Gzyms, dach i markiza wysunięta nad chodnik.
    model.box(-1.5, wide + 1.5, -1.5, deep + 1.5, height, height + 3, night ? walls : CREAM);
    model.top(2, wide - 2, 2, deep - 2, height + 1, (u, v) => shade(night ? walls : STEEL, 0.4 + grain(u, v), Math.floor(u), Math.floor(v)));
    roofThings(model, 2, wide - 2, 2, deep - 2, height + 1, pick([0, 1, 3]));
    const cloth = (light: number): Paint => (u, v) => shade(Math.floor(u / 4) % 2 ? WHITE : awning, light - (v < 1.4 ? 0.2 : 0), Math.floor(u), Math.floor(v));
    model.slope([1, deep + 6, 12], [wide - 1, deep + 6, 12], [1, deep, 17], wide - 2, 7, cloth(0.8));
    model.slope([wide + 6, deep - 1, 12], [wide + 6, 1, 12], [wide, deep - 1, 17], deep - 2, 7, cloth(0.45));
    if (night) model.left(6, wide - 6, deep, 20, 25, (u, v) => (random(Math.floor(u / 2) + id, Math.floor(v / 1.7)) > 0.4 ? neon : null));
    return model.done(height * 0.5);
  };
}

/** Domek na przedmieściu z trawnikiem, ścieżką i drzewkiem. */
export function suburb(): Prop {
  const [plot, wide, deep, wall, rise] = [58, 34, 28, 15, 18];
  const lawn = ramp(0x144420, 0x34802c, 0x78bc44, 0xd0f080);
  const roof = pick([ramp(0x4c1410, 0xa43824, 0xe06c40, 0xffb484), ramp(0x1c2c54, 0x3c5c9c, 0x7ca0d8, 0xd0e4ff), ramp(0x3c2418, 0x7c5034, 0xb88858, 0xf0c898), ramp(0x143c30, 0x2c7c5c, 0x70bc94, 0xd0f8dc)]);
  const walls = pick([CREAM, WHITE, ramp(0x7c6428, 0xe8cc78, 0xfff4c8), ramp(0x3c6478, 0xa4d0e0, 0xf0ffff)]);
  const model = new Model(plot, plot, wall + rise + 20);
  model.box(0, plot, 0, plot, 0, 2, STEEL);
  model.top(1.5, plot - 1.5, 1.5, plot - 1.5, 2.2, (u, v) => (Math.abs(u - 24) < 3.4 && v > 34 ? shade(CREAM, 0.6 + grain(u, v), Math.floor(u), Math.floor(v)) : shade(lawn, 0.52 + (Math.floor(u / 6) % 2 ? 0.07 : 0) + grain(u, v), Math.floor(u), Math.floor(v))));
  const [x0, y0] = [7, 7];
  const [x1, y1] = [x0 + wide, y0 + deep];
  const pane = (u: number, v: number, at: number, light: number): Rgb | null => (u > at - 1 && u < at + 8 && v > 4 && v < 12 ? (u < at || u > at + 7 || v < 5 || v > 11 ? WHITE[18]! : areWindowsLit() ? LIT[1]! : shade(GLASS, light + (u + v) * 0.01, Math.floor(u), Math.floor(v))) : null);
  model.left(x0, x1, y1, 2, wall, (u, v) => (Math.abs(u - 17) < 3.4 && v < 11 ? RED[8]! : (pane(u, v, 4, 0.5) ?? pane(u, v, 23, 0.5) ?? shade(walls, 0.72 + (v % 3 < 1 ? -0.07 : 0), Math.floor(u), Math.floor(v)))));
  const middle = deep / 2;
  model.right(x1, y0, y1, 2, wall + rise, (u, v) => (v > wall - 2 + rise * (1 - Math.abs(u - middle) / middle) ? null : (pane(u, v, middle - 4, 0.3) ?? shade(walls, 0.4 + (v % 3 < 1 ? -0.07 : 0), Math.floor(u), Math.floor(v)))));
  const slant = Math.hypot(middle + 3, rise + 4);
  model.slope([x0 - 3, y1 + 3, wall - 4], [x1 + 3, y1 + 3, wall - 4], [x0 - 3, y0 + middle, wall + rise], wide + 6, slant, (u, v) => shade(roof, 0.66 + (v % 4 < 1 ? -0.16 : 0) + ((u + Math.floor(v / 4) * 2) % 5 < 0.8 ? -0.08 : 0) + grain(u, v), Math.floor(u), Math.floor(v)));
  model.box(x0 + 6, x0 + 11, y0 + 8, y0 + 13, wall + 7, wall + rise + 5, BRICKS[0]!);
  model.balls(Array.from({ length: 16 }, (): Ball => ({ x: between(-6, 6), y: between(-17, -7), z: next() * 5, rx: between(3, 4.6), ry: between(3, 4.4), colors: ramp(0x07241c, 0x1c6630, 0x54ac3c, 0xc8f070), fur: 0.5 })).concat({ x: 0, y: -3, z: -9, rx: 1.6, ry: 4, colors: BARK }), plot - 9, plot - 13, 2);
  return model.done(24);
}

/** Skwer z fontanną i drzewami. */
export function square(): Prop {
  const size = 70;
  const model = new Model(size, size, 34);
  const lawn = ramp(0x144420, 0x34802c, 0x78bc44, 0xd0f080);
  model.box(0, size, 0, size, 0, 2, STEEL);
  model.top(1.5, size - 1.5, 1.5, size - 1.5, 2.2, (u, v) => {
    const [x, y] = [u - size / 2 + 1.5, v - size / 2 + 1.5];
    const d = Math.hypot(x, y);
    const isPath = Math.abs(x) < 4 || Math.abs(y) < 4 || d < 19;
    if (d < 13) return shade(d > 11 ? WHITE : BLUE, d > 11 ? 0.8 : 0.5 + Math.sin(d * 1.6) * 0.2, Math.floor(u), Math.floor(v));
    return shade(isPath ? CREAM : lawn, (isPath ? 0.62 : 0.5) + grain(u, v) - (isPath && (Math.floor(u / 4) + Math.floor(v / 4)) % 2 ? 0.08 : 0), Math.floor(u), Math.floor(v));
  });
  model.balls([{ x: 0, y: -4, rx: 4, ry: 5, colors: WHITE }, ...Array.from({ length: 22 }, (_, i): Ball => ({ x: Math.sin(i * 2.4) * (i % 11) * 0.8, y: -20 + (i % 11) * 1.5, z: 4, rx: 1.2, ry: 1.6, colors: ramp(0x4a94f4, 0xc8f0ff, 0xffffff) }))], size / 2, size / 2, 2);
  for (const [x, y] of [[12, 12], [58, 12], [12, 58], [58, 58]] as const) {
    model.balls(Array.from({ length: 14 }, (): Ball => ({ x: between(-6, 6), y: between(-18, -8), z: next() * 5, rx: between(3, 4.8), ry: between(3, 4.4), colors: ramp(0x07241c, 0x14582c, 0x3c9434, 0xb4e45c), fur: 0.5 })).concat({ x: 0, y: -3, z: -9, rx: 1.6, ry: 4, colors: BARK }), x, y, 2);
  }
  return model.done(10);
}

/** Stacja benzynowa: jasny dach na słupach, dystrybutory i sklepik. */
export function gasStation({ night }: CityLook): () => Prop {
  return () => {
    const paint = pick([RED, BLUE, ramp(0x0c4024, 0x20a058, 0x90ffb0)]);
    const model = new Model(84, 74, 50);
    model.box(0, 84, 0, 74, 0, 2, STEEL);
    model.top(1, 83, 1, 73, 2.2, (u, v) => shade(STEEL, 0.36 + grain(u, v) + (v > 34 && u % 28 < 1 ? 0.4 : 0), Math.floor(u), Math.floor(v)));
    // Sklepik w głębi.
    const front: Paint = (u, v) => (v < 3 || v > 13 || u % 13 < 1.2 ? shade(WHITE, 0.72, Math.floor(u), Math.floor(v)) : night || areWindowsLit() ? LIT[2]! : shade(GLASS, 0.6 + u * 0.005, Math.floor(u), Math.floor(v)));
    model.left(8, 76, 24, 2, 18, front);
    model.right(76, 4, 24, 2, 18, (u, v) => shade(WHITE, 0.4 + grain(u, v), Math.floor(u), Math.floor(v)));
    model.box(6, 78, 2, 26, 18, 22, paint);
    for (const x of [22, 58]) {
      model.box(x, x + 6, 48, 53, 2, 14, paint);
      model.left(x + 1, x + 5, 53, 9, 13, () => (night || areWindowsLit() ? LIT[3]! : GLASS[15]!));
      for (const y of [42, 60]) model.box(x + 1.5, x + 4, y, y + 2.5, 2, 34, WHITE);
    }
    model.left(8, 76, 68, 33, 41, (u, v) => (v < 2 || v > 6 ? shade(WHITE, 0.95, Math.floor(u), 0) : shade(paint, 0.72, Math.floor(u), Math.floor(v))));
    model.right(76, 36, 68, 33, 41, (u, v) => (v < 2 || v > 6 ? shade(WHITE, 0.55, Math.floor(u), 0) : shade(paint, 0.42, Math.floor(u), Math.floor(v))));
    model.top(8, 76, 36, 68, 41, (u, v) => shade(WHITE, Math.min(u, v, 68 - u, 32 - v) < 2 ? 1 : 0.7 + grain(u, v), Math.floor(u), Math.floor(v)));
    return model.done(30);
  };
}

/** Parterowy motel z rzędem drzwi i neonem na słupie. */
export function motel({ night }: CityLook): () => Prop {
  return () => {
    const [wide, deep] = [96, 34];
    const walls = night ? DUSK[2]! : ramp(0x7c4c3c, 0xe8a888, 0xffe8d8);
    const model = new Model(wide + 14, deep + 8, 76);
    model.box(0, wide + 14, 0, deep + 8, 0, 2, STEEL);
    model.left(0, wide, deep, 2, 20, (u, v) => {
      const x = u % 24;
      if (x > 4 && x < 10 && v < 14) return shade(BLUE, 0.6 + (x > 8.8 ? 0.3 : 0), Math.floor(u), Math.floor(v));
      if (x > 13 && x < 21 && v > 5 && v < 13) return night || areWindowsLit() ? LIT[Math.floor(u / 24) % 4]! : shade(GLASS, 0.6, Math.floor(u), Math.floor(v));
      return shade(walls, 0.7 + grain(u, v), Math.floor(u), Math.floor(v));
    });
    model.right(wide, 0, deep, 2, 20, (u, v) => shade(walls, 0.38 + grain(u, v), Math.floor(u), Math.floor(v)));
    model.box(-2, wide + 2, -2, deep + 6, 20, 24, ramp(0x0c4038, 0x28a088, 0xb0ffe8));
    model.box(wide + 5, wide + 8, deep - 2, deep + 1, 2, 60, STEEL);
    const neon = pick(NEONS);
    model.left(wide - 14, wide + 12, deep + 2, 40, 64, (u, v) => {
      const isFrame = u < 2 || u > 24 || v < 2 || v > 22;
      const arrow = Math.abs(v - 6) < 1.4 ? u > 5 && u < 18 : u > 14 && Math.abs(v - 6) < 21 - u;
      const text = v > 12 && v < 19 && u > 4 && u < 22 && random(Math.floor(u / 2) + 5, Math.floor(v / 2)) > 0.35;
      return isFrame ? neon : arrow ? toRgb(0xffd23c) : text ? WHITE[19]! : INK;
    });
    return model.done(20);
  };
}

/** Ciężarówka z naczepą. */
export function truck(): Prop {
  const paint = pick([RED, BLUE, ramp(0x0c4038, 0x28a088, 0xb0ffe8), ramp(0x5c3c04, 0xe0a010, 0xfff0a0)]);
  const load = pick([WHITE, CREAM, STEEL, paint]);
  const model = new Model(78, 22, 34, 8);
  const wheel = (x: number) => model.balls([{ x: 0, y: 0, rx: 4.4, ry: 5, colors: ramp(0x07070c, 0x1a1a22, 0x3c3c48) }, { x: 0, y: 0, z: 4, rx: 1.8, ry: 2.2, colors: STEEL }], x, 21, 4);
  model.box(0, 54, 2, 20, 7, 30, load);
  model.left(4, 50, 20.1, 12, 24, (u, v) => (v > 3 && v < 8 && Math.abs(((u + Math.abs(v - 5.5) + 60) % 15) - 7) < 4 ? paint[11]! : null));
  model.box(57, 75, 2, 20, 5, 25, paint);
  model.left(62, 72, 20.1, 14, 22, (u, v) => shade(GLASS, 0.6 + (u + v) * 0.015, Math.floor(u), Math.floor(v)));
  model.right(75.1, 4, 18, 13, 22, (u, v) => shade(GLASS, 0.35 + (u + v) * 0.01, Math.floor(u), Math.floor(v)));
  for (const x of [8, 17, 44, 64]) wheel(x);
  return model.done(18);
}

/** Zielona tablica z kierunkami nad autostradą, na dwóch słupach. */
export function roadSign(): Prop {
  const green = ramp(0x04301c, 0x0c7844, 0x3cb878, 0xc8ffe0);
  const [w, h] = [112, 70];
  const picture = new Picture(w, h);
  castShadow(picture, 62, 65, 44, 5);
  const board = new Picture(w, h);
  for (const x of [14, 90]) for (let y = 8; y < 66; y++) for (let i = 0; i < 4; i++) board.set(x + i, y, shade(STEEL, 0.8 - i * 0.2, i, y));
  for (const [left, width] of [[4, 48], [56, 48]] as const) {
    for (let y = 0; y < 34; y++) {
      for (let x = 0; x < width; x++) {
        const isFrame = Math.min(x, y, width - 1 - x, 33 - y) === 1;
        const [ax, ay] = [Math.abs(x - 11), y - 8];
        const isArrow = (ax < 2 && ay > 3 && ay < 18) || (ay >= -1 && ay < 6 && ax < ay + 1);
        const isText = x > 21 && x < width - 6 && ((y > 7 && y < 13) || (y > 17 && y < 23)) && random((x >> 1) + left, y >> 1) > 0.34 && x % 7 > 0;
        board.set(left + x, 3 + y, isFrame || isArrow || isText ? WHITE[18]! : shade(green, 0.56 - y * 0.006, x, y));
      }
    }
  }
  board.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(board, 0, 0);
  return { picture, baseX: 54, baseY: 65 };
}

/** Żółta koparka z łyżką. */
export function excavator(): Prop {
  const paint = ramp(0x5c3404, 0xd88c08, 0xffc830, 0xfff4b0);
  const model = new Model(52, 34, 56, 24);
  for (const y of [2, 24]) {
    model.box(4, 46, y, y + 9, 0, 9, ramp(0x0c0c12, 0x2c2c34, 0x64646c));
    model.left(5, 45, y + 9.1, 1, 8, (u, v) => (Math.abs(v - 3.5) < 2.4 && u % 8 < 5 ? STEEL[9]! : null));
  }
  model.box(8, 40, 5, 30, 10, 22, paint);
  model.box(8, 20, 5, 30, 22, 28, paint);
  model.box(24, 38, 18, 30, 22, 38, paint);
  model.left(26, 36, 30.1, 26, 36, (u, v) => shade(GLASS, 0.6 + (u + v) * 0.015, Math.floor(u), Math.floor(v)));
  model.right(38.1, 20, 28, 26, 36, (u, v) => shade(GLASS, 0.36 + (u + v) * 0.015, Math.floor(u), Math.floor(v)));
  // Ramię zgina się w łokciu, a na końcu jest łyżka.
  const arm = (from: [number, number], to: [number, number], width: number): Ball[] =>
    Array.from({ length: 26 }, (_, i): Ball => ({ x: from[0] + ((to[0] - from[0]) * i) / 25, y: from[1] + ((to[1] - from[1]) * i) / 25, z: 10, rx: width, ry: width, colors: paint }));
  model.balls([...arm([0, 0], [16, -26], 3), ...arm([16, -26], [36, -6], 2.4), { x: 36, y: 0, z: 12, rx: 7, ry: 6, colors: STEEL }, { x: 34, y: -3, z: 18, rx: 4, ry: 3, colors: ramp(0x2c2a30, 0x5c5a60, 0x94928e) }], 38, 12, 22);
  return model.done(20);
}

/** Wywrotka pełna żwiru. */
export function dumpTruck(): Prop {
  const paint = ramp(0x5c3404, 0xd88c08, 0xffc830, 0xfff4b0);
  const model = new Model(60, 30, 40, 10);
  model.box(2, 40, 2, 28, 10, 22, paint);
  model.balls(Array.from({ length: 34 }, (): Ball => ({ x: between(-19, 19), y: between(-6, 5) , z: next() * 6, rx: between(3, 5), ry: between(2.4, 4), colors: ramp(0x4c4844, 0x908a80, 0xd8d0c0), fur: 0.8 })), 21, 14, 24);
  model.box(43, 58, 4, 26, 6, 26, paint);
  model.left(46, 56, 26.1, 15, 23, (u, v) => shade(GLASS, 0.6 + (u + v) * 0.015, Math.floor(u), Math.floor(v)));
  model.right(58.1, 6, 24, 14, 23, (u, v) => shade(GLASS, 0.36 + (u + v) * 0.01, Math.floor(u), Math.floor(v)));
  for (const x of [10, 24, 50]) model.balls([{ x: 0, y: 0, rx: 6.4, ry: 7, colors: ramp(0x07070c, 0x1a1a22, 0x3c3c48) }, { x: 0, y: 0, z: 5, rx: 2.6, ry: 3, colors: paint }], x, 29, 6);
  return model.done(18);
}

/** Kruszarnia: silos na nogach i taśmociąg, z którego sypie się żwir. */
export function crusher(): Prop {
  const steel = ramp(0x1c3440, 0x4c7888, 0x94b8c0, 0xe4f4f4);
  const model = new Model(110, 44, 92, 12);
  for (const x of [4, 34]) for (const y of [6, 34]) model.box(x, x + 4, y, y + 4, 0, 32, STEEL);
  const ribs = (light: number): Paint => (u, v) => shade(steel, light + (u % 7 < 1.4 ? 0.14 : 0) + grain(u, v) - (v < 2 ? 0.2 : 0), Math.floor(u), Math.floor(v));
  model.left(0, 42, 42, 30, 74, ribs(0.68));
  model.right(42, 2, 42, 30, 74, ribs(0.36));
  model.top(0, 42, 2, 42, 74, (u, v) => shade(steel, Math.min(u, v, 42 - u, 40 - v) < 3 ? 0.95 : 0.2, Math.floor(u), Math.floor(v)));
  // Taśma schodzi od silosu do hałdy.
  model.slope([42, 27, 48], [104, 27, 16], [42, 17, 48], 70, 10, (u, v) => (v < 1.6 || v > 8.4 ? shade(RED, 0.6, Math.floor(u), Math.floor(v)) : shade(ramp(0x4c4844, 0x908a80, 0xd8d0c0), 0.4 + (random(Math.floor(u / 2), Math.floor(v / 2)) - 0.5) * 0.7, Math.floor(u), Math.floor(v))));
  for (const x of [66, 90]) model.box(x, x + 2, 21, 23, 0, 48 - ((x - 42) * 32) / 62, STEEL);
  model.balls(Array.from({ length: 60 }, (_, i): Ball => ({ x: between(-1, 1) * (4 + (i / 60) * 14), y: -16 + (i / 60) * 20, z: i / 6, rx: between(3, 5), ry: between(2.4, 4), colors: ramp(0x4c4844, 0x908a80, 0xd8d0c0), fur: 0.8 })), 106, 22, 0);
  return model.done(40);
}
