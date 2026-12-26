import { clamp, drawBalls, lightOn, noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ball, type Ramp } from '../pixels';
import type { Surface, Theme } from './tracks';

/** Wygląd terenu, drogi i ozdób na każdej trasie. */

/** Faktura powierzchni: jasność w punkcie, średnio około 0,5. */
type Texture = (x: number, y: number) => number;

/** Drzewo, kamień albo inna ozdoba. */
export interface Prop {
  picture: Picture;
  /** Punkt obrazka, który stoi na ziemi. */
  baseX: number;
  baseY: number;
}

export interface Scenery {
  ground: Ramp;
  /** Druga barwa ziemi, w plamach. */
  patch: Ramp;
  /** Wydeptany pas przy drodze. */
  verge: Ramp;
  groundTexture: Texture;
  road: Ramp;
  roadTexture: Texture;
  curbs: [Ramp, Ramp];
  /** Pasy na drodze. */
  line: Ramp;
  /** Woda, lód albo lawa w wolnych miejscach. */
  pool?: { colors: Ramp; edge: Ramp; glow?: boolean };
  fence: { kind: 'rails' | 'wall' | 'tyres'; colors: [Ramp, Ramp]; post: Ramp };
  /** Ozdoby: im częściej powtórzona, tym częściej rośnie. */
  props: (() => Prop)[];
  /** Jaka część miejsc na ozdoby jest zajęta. */
  density: number;
  /** Barwa kurzu spod kół poza drogą. */
  dust: number;
  /** Ciemna trasa: auta świecą reflektorami. */
  night?: boolean;
}

const INK = toRgb(0x0b0814);
const BARK = ramp(0x1e0f0a, 0x4a2a18, 0x8a5a34, 0xc08a54);
const WHITE = ramp(0x7c84a4, 0xd8dcec, 0xffffff);
const CREAM = ramp(0x8a7c70, 0xe8dcc4, 0xfffaf0);
const RED = ramp(0x4c0a18, 0xb81c28, 0xf0483c, 0xffb090);
const BLUE = ramp(0x0c1c4c, 0x1c4cb8, 0x4a94f4, 0xb4dcff);
const STEEL = ramp(0x23222c, 0x6d6a78, 0xb9b6c0, 0xffffff);
const RUBBER = ramp(0x07070c, 0x1a1a22, 0x3c3c48, 0x7c7c8a);

/** Szum, który powtarza się co podany okres, żeby kafelek nie miał szwów. */
export const TILE = 256;
function tiled(x: number, y: number, cell: number, seed = 0): number {
  const period = TILE / cell;
  const u = x / cell;
  const v = y / cell;
  const left = Math.floor(u);
  const top = Math.floor(v);
  const at = (i: number, j: number) => random((((left + i) % period) + period) % period + seed * 101, (((top + j) % period) + period) % period + seed * 57);
  const a = smoothstep(0, 1, u - left);
  const b = smoothstep(0, 1, v - top);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

/** Nierówności oświetlone z lewej od góry. */
function bumps(x: number, y: number, cell: number, strength: number, seed = 0): number {
  return (tiled(x, y, cell, seed) - tiled(x - cell / 4, y - cell / 4, cell, seed)) * strength;
}

const grass: Texture = (x, y) => 0.45 + (tiled(x * 2, y, 4) - 0.5) * 0.34 + bumps(x, y, 8, 0.4) + (random(x, y) > 0.94 ? 0.2 : 0);
const sand: Texture = (x, y) =>
  0.52 + Math.sin(((y + tiled(x, y, 32) * 22) / TILE) * Math.PI * 2 * 24) * 0.09 + bumps(x, y, 16, 0.3) + (random(x, y) - 0.5) * 0.12;
const snow: Texture = (x, y) => 0.68 + bumps(x, y, 32, 0.4) + bumps(x, y, 8, 0.16) + (random(x, y) > 0.985 ? 0.3 : 0);
const leaves: Texture = (x, y) => 0.42 + (tiled(x, y, 4) - 0.5) * 0.7 + bumps(x, y, 16, 0.3) + (random(x >> 1, y >> 1) > 0.92 ? 0.3 : 0);
const rock: Texture = (x, y) => 0.42 + bumps(x, y, 32, 0.7) + bumps(x, y, 8, 0.6) + bumps(x, y, 4, 0.3);
const mud: Texture = (x, y) => 0.45 + bumps(x, y, 16, 0.6) + (tiled(x, y, 4) - 0.5) * 0.24;
const paving: Texture = (x, y) => {
  const row = Math.floor(y / 16);
  const u = (x + (row % 2) * 16) % 32;
  const v = y % 16;
  const joint = u < 1 || v < 1 ? -0.26 : u < 2 || v < 2 ? 0.12 : 0;
  return 0.46 + joint + (random(Math.floor((x + (row % 2) * 16) / 32) % 8, row) - 0.5) * 0.16 + (random(x, y) - 0.5) * 0.08;
};
const ice: Texture = (x, y) => {
  const crack = Math.abs(tiled(x, y, 64, 3) - 0.5) < 0.012 || Math.abs(tiled(x, y, 32, 4) - 0.5) < 0.012;
  return 0.6 + (tiled(x, y, 64) - 0.5) * 0.3 + bumps(x, y, 16, 0.2) + (crack ? 0.25 : 0);
};
const craters: Texture = (x, y) => {
  let light = 0.5 + bumps(x, y, 16, 0.35) + bumps(x, y, 4, 0.22);
  for (let i = 0; i < 26; i++) {
    const radius = 4 + random(i, 7) ** 3 * 24;
    const wrap = (value: number) => value - TILE * Math.round(value / TILE);
    const dx = wrap(x - random(i, 3) * TILE) / radius;
    const dy = wrap(y - random(i, 5) * TILE) / (radius * 0.72);
    const distance = Math.hypot(dx, dy);
    // Dno jest w cieniu od strony światła, a wał świeci po tej samej stronie.
    if (distance < 1) light += ((dx + dy) * 0.24 - 0.06) * smoothstep(0, 0.5, distance);
    else if (distance < 1.3) light -= ((dx + dy) / distance) * 0.16 * (1 - (distance - 1) / 0.3);
  }
  return light;
};
const asphalt: Texture = (x, y) => 0.5 + (random(x, y) - 0.5) * 0.24 + (tiled(x, y, 32) - 0.5) * 0.16 + (random(x, y + 999) > 0.985 ? 0.2 : 0);
const dirt: Texture = (x, y) => 0.5 + bumps(x, y, 8, 0.3) + (random(x, y) - 0.5) * 0.14 + (tiled(x, y, 32) - 0.5) * 0.2;
const packedIce: Texture = (x, y) =>
  0.58 + (tiled(x, y, 32) - 0.5) * 0.3 + (random(x, y) - 0.5) * 0.06 + (Math.abs(tiled(x, y, 64, 9) - 0.5) < 0.014 ? 0.22 : 0);

/** Obrazek przycięty do kształtu, który stoi na ziemi w podanym punkcie. */
function fromBalls(width: number, height: number, baseY: number, balls: Ball[], shadow: { x: number; y: number }, after?: (picture: Picture) => void): Prop {
  const picture = new Picture(width, height);
  drawBalls(picture, balls, width / 2, baseY);
  after?.(picture);
  picture.finish(INK, { x: 1, y: 1, alpha: 0.35 });
  const whole = new Picture(width + shadow.x, height);
  castShadow(whole, width / 2 + shadow.x * 0.55, baseY - 1, shadow.x, shadow.y);
  whole.paste(picture, 0, 0);
  return { picture: whole, baseX: width / 2, baseY };
}

/** Miękki cień na ziemi. */
function castShadow(picture: Picture, centerX: number, centerY: number, rx: number, ry: number): void {
  for (let y = Math.floor(centerY - ry); y <= centerY + ry; y++) {
    for (let x = Math.floor(centerX - rx); x <= centerX + rx; x++) {
      const distance = Math.hypot((x - centerX) / rx, (y - centerY) / ry);
      if (distance < 1) picture.set(x, y, INK, 0.42 * smoothstep(1, 0.6, distance));
    }
  }
}

let seed = 0;
/** Kolejna stała liczba losowa: każda ozdoba wychodzi inna, ale zawsze taka sama. */
const next = () => random(++seed, 4711);

function leafyTree(...colors: number[]): () => Prop {
  const foliage = ramp(...colors);
  return () => {
    const size = 18 + next() * 8;
    const clumps = Array.from({ length: 36 }, (_, i): Ball => {
      const angle = i * 2.4;
      const distance = Math.sqrt(i / 36);
      const radius = 3.6 + next() * 3.4;
      return {
        x: Math.cos(angle) * distance * size * 0.85,
        y: -size - 7 + Math.sin(angle) * distance * size * 0.8,
        z: Math.sqrt(1 - distance ** 2) * size * 0.8,
        rx: radius,
        ry: radius,
        colors: foliage,
        fur: 0.45,
      };
    });
    return fromBalls(
      68,
      72,
      67,
      [
        { x: 0, y: -5, z: -20, rx: 2.6, ry: 7, colors: BARK },
        { x: 0, y: -size - 7, rx: size * 0.92, ry: size * 0.88, rz: size * 0.8, colors: foliage, fur: 0.7 },
        ...clumps,
      ],
      { x: 25, y: 11 },
    );
  };
}

function conifer(colors: Ramp, snowy: boolean): () => Prop {
  return () => {
    const height = 40 + Math.floor(next() * 14);
    const picture = new Picture(56, 64);
    const [cx, base] = [20, 60];
    castShadow(picture, cx + 11, base - 1, 17, 7);
    for (let y = -5; y < 1; y++) for (let x = -2; x < 2; x++) picture.set(cx + x, base + y, shade(BARK, 0.7 - x * 0.18, x, y));
    const tiers = 5;
    const tree = new Picture(56, 64);
    for (let i = 0; i < height; i++) {
      const v = i / height;
      const tier = (v * tiers) % 1;
      // Każde piętro gałęzi jest szersze od poprzedniego i ma postrzępiony dół.
      const half = 1 + v * 11 + tier * 4.5;
      for (let x = -Math.ceil(half); x <= half; x++) {
        if (Math.abs(x) > half - random(x + 40, i + height) * 2.4) continue;
        const u = x / half;
        let light = 0.62 - u * 0.4 - tier * 0.34 + (random(x + 9, i) - 0.5) * 0.3;
        const isSnow = snowy && tier < 0.42 - u * 0.18 + random(x, i) * 0.16;
        if (isSnow) light = 0.95 - Math.max(0, u) * 0.6 - tier * 0.4;
        tree.set(cx + x, base - 4 - height + i + Math.round(Math.abs(u) * 2), shade(isSnow ? WHITE : colors, light, x + 64, i));
      }
    }
    tree.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(tree, 0, 0);
    return { picture, baseX: cx, baseY: base };
  };
}

function palm(): Prop {
  const frond = ramp(0x083024, 0x12703c, 0x46b83c, 0xc8f060);
  const lean = (next() - 0.5) * 14;
  const trunk = Array.from({ length: 34 }, (_, i): Ball => {
    const t = i / 33;
    return { x: lean * t * t, y: -t * 34, z: -20, rx: 2.6 - t * 0.8, ry: 1.7, colors: BARK, fur: 0.3 };
  });
  const turn = next();
  const fronds = Array.from({ length: 9 }, (_, i) => {
    const angle = ((i + turn) / 9) * Math.PI * 2;
    return Array.from({ length: 16 }, (_, j): Ball => {
      const t = j / 15;
      const width = Math.sin((t * 0.85 + 0.12) * Math.PI) * 3.1 + 0.6;
      return {
        x: lean + Math.cos(angle) * t * 20,
        y: -35 + Math.sin(angle) * t * 13 - Math.sin(t * Math.PI) * 5 + t * t * 7,
        z: 10 - t * 6 + Math.sin(angle) * 3,
        rx: width,
        ry: width * 0.8,
        colors: frond,
        fur: 0.6,
      };
    });
  }).flat();
  const nuts = [-2, 2].map((x): Ball => ({ x: lean + x, y: -32, z: 12, rx: 2, ry: 2, colors: BARK }));
  return fromBalls(60, 70, 66, [...trunk, ...fronds, ...nuts], { x: 20, y: 8 });
}

function cactus(): Prop {
  const green = ramp(0x0e2c1c, 0x2a6a32, 0x6cae48, 0xd8f090);
  const height = 24 + next() * 10;
  const column = (x: number, from: number, to: number, radius: number): Ball[] =>
    Array.from({ length: Math.ceil(from - to) }, (_, i) => ({ x, y: -to - i - 0.5, rx: radius, ry: radius, colors: green, shine: 0.2 }));
  const arm = (side: 1 | -1): Ball[] => {
    const y = 9 + next() * 7;
    const reach = Array.from({ length: 8 }, (_, i): Ball => ({ x: side * (i + 1), y: -y, z: -1, rx: 2.4, ry: 2.4, colors: green }));
    return [...reach, ...column(side * 8.5, y + 6 + next() * 7, y, 2.6)];
  };
  return fromBalls(36, 46, 42, [...column(0, height, 0, 4.2), ...arm(1), ...arm(-1)], { x: 15, y: 5 }, (picture) => {
    // Kolce w pionowych rządkach.
    for (let y = 4; y < 41; y += 3) for (const x of [14, 18, 21]) if (!picture.isEmpty(x, y)) picture.set(x, y, [255, 255, 220], 0.55);
  });
}

function boulder(...colors: number[]): () => Prop {
  const stone = ramp(...colors);
  return () => {
    const size = 6 + next() * 9;
    const lumps = Array.from({ length: 9 }, (): Ball => {
      const radius = size * (0.4 + next() * 0.35);
      return { x: (next() - 0.5) * size * 1.5, y: -size * 0.6 + (next() - 0.5) * size * 0.8, z: next() * size * 0.5, rx: radius, ry: radius * 0.85, colors: stone, fur: 0.3 };
    });
    return fromBalls(44, 34, 28, [{ x: 0, y: -size * 0.5, rx: size, ry: size * 0.7, colors: stone, fur: 0.3 }, ...lumps], { x: 12, y: 6 });
  };
}

function bush(foliage: Ramp, berry?: Ramp): () => Prop {
  return () => {
    const clumps = Array.from({ length: 14 }, (): Ball => {
      const radius = 2.6 + next() * 2.6;
      return { x: (next() - 0.5) * 17, y: -5 - next() * 7, z: next() * 5, rx: radius, ry: radius, colors: foliage, fur: 0.5 };
    });
    const berries = berry
      ? Array.from({ length: 8 }, (): Ball => ({ x: (next() - 0.5) * 17, y: -4 - next() * 9, z: 9, rx: 1.4, ry: 1.4, colors: berry }))
      : [];
    return fromBalls(32, 24, 20, [{ x: 0, y: -6, rx: 10, ry: 6, colors: foliage, fur: 0.5 }, ...clumps, ...berries], { x: 10, y: 5 });
  };
}

/** Kryształ, sopel lodu albo ostra skała: dwie ściany, jasna i ciemna. */
function spikes(...colors: number[]): () => Prop {
  const crystal = ramp(...colors);
  return () => {
    const picture = new Picture(48, 50);
    const [cx, base] = [20, 44];
    castShadow(picture, cx + 9, base, 17, 5);
    const crystals = new Picture(48, 50);
    const count = 3 + Math.floor(next() * 3);
    for (let i = 0; i < count; i++) {
      const x0 = cx + (i - (count - 1) / 2) * 7;
      const height = (i === count >> 1 ? 34 : 14) + next() * 8;
      const lean = (i - (count - 1) / 2) * 3;
      const half = 4 + next() * 2;
      for (let j = 0; j < height; j++) {
        const t = j / height;
        const width = half * (t > 0.68 ? (1 - t) / 0.32 : 1);
        for (let x = -Math.ceil(width); x <= width; x++) {
          if (Math.abs(x) > width) continue;
          const face = x < -width * 0.25 ? 0.82 : x < width * 0.4 ? 0.55 : 0.22;
          const px = Math.round(x0 + lean * t + x);
          crystals.set(px, base - j, shade(crystal, face + t * 0.22 + (Math.abs(x + width * 0.25) < 0.6 ? 0.3 : 0), px, j + 64));
        }
      }
    }
    crystals.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(crystals, 0, 0);
    return { picture, baseX: cx, baseY: base };
  };
}

/** Wieżowiec z oświetlonymi oknami i neonem. */
function building(): Prop {
  const walls = [ramp(0x0a0820, 0x241c50, 0x4a3a8a), ramp(0x07121f, 0x16324c, 0x2f6480), ramp(0x160a20, 0x44204c, 0x7a3c74)][Math.floor(next() * 3)]!;
  const neon = [toRgb(0xff3cb4), toRgb(0x38f0f0), toRgb(0xffd23c), toRgb(0x7cff5c)][Math.floor(next() * 4)]!;
  const width = 34 + Math.floor(next() * 4) * 6;
  const wall = 34 + Math.floor(next() * 5) * 7;
  const roof = 20;
  const picture = new Picture(width + 16, wall + roof + 4);
  const top = roof + 2;
  for (let y = 8; y < wall + roof; y++) for (let x = width; x < width + 13; x++) picture.set(x, y + 2, INK, 0.5);
  for (let y = 0; y < roof; y++) {
    for (let x = 0; x < width; x++) {
      const isEdge = x < 2 || x >= width - 2 || y < 2 || y >= roof - 2;
      picture.set(x, y + 2, shade(walls, isEdge ? 0.95 : 0.5 + (random(x, y) - 0.5) * 0.1, x, y));
    }
  }
  picture.fill(6, 8, 9, 7, walls[4]!);
  picture.fill(6, 6, 9, 3, walls[17]!);
  for (let y = 0; y < wall; y++) for (let x = 0; x < width; x++) picture.set(x, top + y, shade(walls, 0.36 - (x / width) * 0.2, x, y));
  for (let y = 12; y < wall - 4; y += 7) {
    for (let x = 4; x < width - 4; x += 6) {
      const isLit = next() > 0.42;
      const glass = isLit ? toRgb(next() > 0.25 ? 0xffe08a : 0x9ae8ff) : walls[2]!;
      picture.fill(x, top + y, 3, 4, glass);
      if (isLit) picture.fill(x, top + y + 4, 3, 1, glass, 0.35);
    }
  }
  // Neon nad oknami i jego odblask na ścianie.
  picture.fill(3, top + 2, width - 6, 8, neon, 0.22);
  for (let x = 5; x < width - 5; x++) if (x % 7 < 5) picture.fill(x, top + 4, 1, x % 7 === 0 || x % 7 === 4 ? 4 : 1 + (x % 3), neon);
  picture.fill(4, top + 9, width - 8, 1, neon);
  return { picture, baseX: width / 2, baseY: top + wall };
}

function lamp(): Prop {
  const picture = new Picture(40, 46);
  for (let y = 26; y < 46; y++) {
    for (let x = 0; x < 40; x++) {
      const glow = 1 - Math.hypot((x - 20) / 19, (y - 36) / 10);
      if (glow > 0) picture.set(x, y, [255, 214, 140], glow * 0.42);
    }
  }
  for (let y = 8; y < 37; y++) for (let x = 0; x < 2; x++) picture.set(19 + x, y, shade(STEEL, 0.6 - x * 0.35, x, y));
  drawBalls(picture, [{ x: 20, y: 7, rx: 4, ry: 3.6, colors: ramp(0xffa030, 0xffe08a, 0xffffff) }], 0, 0);
  return { picture, baseX: 20, baseY: 36 };
}

function haystack(): Prop {
  const straw = ramp(0x5a3408, 0xb8801c, 0xf0c84a, 0xfff2a8);
  return fromBalls(36, 28, 24, [{ x: 0, y: -8, rx: 11, ry: 8.5, rz: 9, colors: straw, fur: 1 }], { x: 13, y: 6 }, (picture) => {
    for (let i = 0; i < 26; i++) {
      const angle = i * 0.62;
      const x = Math.round(16 + Math.cos(angle) * i * 0.2);
      const y = Math.round(16 + Math.sin(angle) * i * 0.2);
      picture.set(x, y, straw[4]!, 0.6);
    }
  });
}

function flowers(...colors: number[]): () => Prop {
  return () => {
    const picture = new Picture(26, 18);
    for (let i = 0; i < 12; i++) {
      const x = 2 + Math.floor(next() * 21);
      const y = 3 + Math.floor(next() * 11);
      const color = toRgb(colors[Math.floor(next() * colors.length)]!);
      picture.fill(x, y + 1, 1, 3, [30, 90, 40]);
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) picture.set(x + dx, y + dy, color);
      picture.set(x, y, [255, 240, 150]);
    }
    return { picture, baseX: 13, baseY: 14 };
  };
}

function snowman(): Prop {
  const coal = ramp(0x07070c, 0x20202c, 0x606070);
  return fromBalls(
    34,
    44,
    40,
    [
      { x: 0, y: -7, rx: 9, ry: 8, colors: WHITE },
      { x: 0, y: -18, z: 1, rx: 6.6, ry: 6, colors: WHITE },
      { x: 0, y: -27, z: 2, rx: 4.8, ry: 4.6, colors: WHITE },
      ...[-1.8, 1.8].map((x): Ball => ({ x, y: -28, z: 7, rx: 0.8, ry: 0.9, colors: coal })),
      ...[-20, -16].map((y): Ball => ({ x: 0, y, z: 8, rx: 0.9, ry: 0.9, colors: coal })),
      { x: 2, y: -26, z: 8, rx: 2.6, ry: 0.9, colors: ramp(0x9a3c08, 0xff8a24, 0xffd08a) },
      { x: 0, y: -22.6, z: 6, rx: 5, ry: 1.4, colors: RED },
      { x: 0, y: -31, z: 5, rx: 5.6, ry: 1.3, colors: coal },
      { x: 0, y: -34, z: 5, rx: 3.6, ry: 3.4, colors: coal },
    ],
    { x: 12, y: 5 },
  );
}

function pumpkins(): Prop {
  const skin = ramp(0x5a1c04, 0xc85a0c, 0xff9c2c, 0xffe08a);
  const one = (x: number, y: number, size: number): Ball[] => [
    ...[-0.6, 0.6, 0].map((part): Ball => ({ x: x + part * size, y: y - size * 0.75, z: part ? 0 : 1.5, rx: size * 0.62, ry: size * 0.78, colors: skin })),
    { x: x + 0.5, y: y - size * 1.6, z: 5, rx: 1, ry: 2, colors: ramp(0x1c3a10, 0x5a8a2c) },
  ];
  return fromBalls(38, 26, 21, [...one(-6, 0, 7), ...one(7, 1, 5.4), ...one(1, 3, 4)], { x: 11, y: 5 });
}

function umbrella(): Prop {
  const picture = new Picture(52, 44);
  const [cx, cy] = [21, 15];
  castShadow(picture, 32, 34, 15, 7);
  for (let y = 12; y < 38; y++) picture.fill(cx, y, 2, 1, STEEL[y % 2 ? 14 : 12]!);
  // Ręcznik w cieniu parasola.
  for (let y = 0; y < 8; y++) for (let x = 0; x < 18; x++) picture.set(24 + x, 33 + y, shade(x % 6 < 3 ? CREAM : ramp(0x0c4a6c, 0x2ab0d0, 0xb0f4ff), 0.7 - y * 0.03, x, y));
  const top = new Picture(52, 44);
  const tint = next() > 0.5 ? RED : ramp(0x5a3a04, 0xe8a818, 0xffe884);
  for (let y = -13; y <= 11; y++) {
    for (let x = -18; x <= 18; x++) {
      const u = x / 18;
      const v = y / (y < 0 ? 13 : 9);
      if (u * u + v * v > 1) continue;
      const wedge = Math.floor(((Math.atan2(y - 1, x) + Math.PI) / (Math.PI * 2)) * 8) % 2;
      const light = 0.2 + lightOn(u, v, Math.sqrt(1 - u * u - v * v) + 0.3) * 0.75;
      top.set(cx + x, cy + y, shade(wedge ? tint : WHITE, light, x + 64, y + 64));
    }
  }
  top.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(top, 0, 0);
  return { picture, baseX: cx, baseY: 37 };
}

function reeds(): Prop {
  const picture = new Picture(30, 40);
  castShadow(picture, 17, 35, 11, 4);
  const stalk = ramp(0x12240c, 0x3c6a24, 0x9ac04a);
  for (let i = 0; i < 13; i++) {
    const x = 5 + next() * 18;
    const height = 14 + next() * 18;
    const lean = (next() - 0.5) * 7;
    for (let j = 0; j < height; j++) {
      const t = j / height;
      const px = Math.round(x + lean * t * t);
      picture.set(px, Math.round(36 - j), shade(stalk, 0.25 + t * 0.7, px, j));
      if (i % 3 === 0 && t > 0.7 && t < 0.95) picture.fill(px - 1, Math.round(36 - j), 3, 1, BARK[t > 0.9 ? 12 : 8]!);
    }
  }
  return { picture, baseX: 14, baseY: 36 };
}

function deadTree(): Prop {
  const picture = new Picture(50, 58);
  castShadow(picture, 30, 52, 15, 5);
  const wood = new Picture(50, 58);
  const branch = (x: number, y: number, angle: number, length: number, width: number): void => {
    let [px, py, turn] = [x, y, angle];
    for (let i = 0; i < length; i++) {
      turn += (next() - 0.5) * 0.24;
      px += Math.cos(turn);
      py += Math.sin(turn);
      const half = (width * (1 - i / length)) / 2 + 0.5;
      for (let w = -half; w <= half; w++) wood.set(Math.round(px + w), Math.round(py), shade(BARK, 0.6 - w * 0.22, Math.round(px), i));
    }
    if (width > 2) for (const side of [-0.7, 0.6]) branch(px - Math.cos(turn) * 4, py - Math.sin(turn) * 4, turn + side + (next() - 0.5) * 0.4, length * 0.62, width * 0.55);
  };
  branch(22, 53, -Math.PI / 2, 22, 5);
  wood.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(wood, 0, 0);
  return { picture, baseX: 22, baseY: 53 };
}

/** Lądownik na złotych nogach. */
function lander(): Prop {
  const gold = ramp(0x4a2a04, 0xc08018, 0xffd45a, 0xfffbd0);
  const leg = (x: number): Ball[] =>
    Array.from({ length: 12 }, (_, i) => ({ x: x * (0.5 + i / 22), y: -13 + i, z: -2, rx: 1.1, ry: 1.1, colors: STEEL }));
  return fromBalls(
    50,
    48,
    42,
    [
      ...[-15, 15, -6, 6].flatMap(leg),
      { x: 0, y: -15, rx: 13, ry: 6, rz: 8, colors: gold, fur: 0.7 },
      { x: 0, y: -25, z: 2, rx: 8.5, ry: 7.5, colors: STEEL, shine: 0.6 },
      { x: -2, y: -25, z: 9, rx: 3, ry: 2.6, colors: ramp(0x0a2a44, 0x2f8ac0, 0xd0f8ff) },
      ...Array.from({ length: 9 }, (_, i): Ball => ({ x: 5 + i * 0.4, y: -32 - i, rx: 0.8, ry: 0.8, colors: STEEL })),
      { x: 9, y: -41, z: 1, rx: 3.6, ry: 2.4, colors: WHITE },
    ],
    { x: 16, y: 6 },
  );
}

/** Kibic za płotem, w kolorowej koszulce. */
export function drawFan(picture: Picture, x: number, y: number, index: number): void {
  const shirt = [0xf04a4a, 0x3c8af0, 0xffc83c, 0x4cc46a, 0xe060d0, 0xf4f4f4][Math.floor(random(index, 71) * 6)]!;
  const colors = toRgb(shirt);
  const dark = colors.map((part) => part * 0.62) as [number, number, number];
  const skin = toRgb(random(index, 73) > 0.4 ? 0xf0b890 : 0x9a6440);
  picture.fill(x + 1, y - 1, 5, 2, INK, 0.35);
  picture.fill(x, y - 2, 4, 2, [36, 36, 66]);
  picture.fill(x, y - 6, 3, 4, colors);
  picture.fill(x + 3, y - 6, 1, 4, dark);
  picture.fill(x, y - 9, 4, 3, skin);
  picture.fill(x, y - 10, 4, 1, toRgb(random(index, 79) > 0.5 ? 0x2a1a14 : 0xb8862c));
  // Co trzeci macha rękami.
  if (index % 3 === 0) {
    picture.fill(x - 1, y - 9, 1, 4, skin);
    picture.fill(x + 4, y - 9, 1, 4, skin);
  }
}

/** Trybuna z kolorową publicznością i pasiastym dachem. */
function grandstand(): Prop {
  const [w, h] = [84, 58];
  const picture = new Picture(w + 14, h + 4);
  for (let y = 12; y < h; y++) for (let x = w; x < w + 11; x++) picture.set(x, y + 3, INK, 0.45);
  const stand = new Picture(w + 14, h + 4);
  for (let y = 14; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const step = (y - 14) % 8;
      stand.set(x, y, shade(STEEL, y > h - 8 ? 0.28 + (x % 12 === 0 ? 0.2 : 0) : step < 2 ? 0.75 : 0.32, x, y));
    }
  }
  for (let row = 0; row < 4; row++) {
    for (let seat = 0; seat < 16; seat++) if (next() > 0.16) drawFan(stand, 2 + seat * 5, 24 + row * 8, seat * 31 + row * 7 + Math.floor(next() * 90));
  }
  for (let y = 0; y < 14; y++) for (let x = 0; x < w; x++) stand.set(x, y, shade(Math.floor(x / 7) % 2 ? WHITE : RED, 0.85 - y * 0.03 - (y > 11 ? 0.35 : 0), x, y));
  stand.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(stand, 0, 0);
  return { picture, baseX: w / 2, baseY: h };
}

const GRASS = ramp(0x0e3420, 0x1f6630, 0x4a9a34, 0x86c848, 0xd4f07c);
const MEADOW_BUSH = ramp(0x0a2c1c, 0x1c6a34, 0x52a83c, 0xb8e868);
const GRAY_ROAD = ramp(0x1c1c28, 0x3c3c4a, 0x626270, 0x8c8c98, 0xc4c4cc);

export const SCENERY: Record<Theme, Scenery> = {
  eight: {
    ground: GRASS,
    patch: ramp(0x123c2c, 0x2c7440, 0x4ca850, 0x94d87c, 0xdcf8b0),
    verge: ramp(0x34200f, 0x6a4a26, 0xa0804a, 0xd4b87c),
    groundTexture: grass,
    road: GRAY_ROAD,
    roadTexture: asphalt,
    curbs: [BLUE, WHITE],
    line: WHITE,
    pool: { colors: ramp(0x0c2a5c, 0x1c5aa0, 0x3c9ad4, 0xb4f0ff), edge: ramp(0x3a2814, 0x9a7a44, 0xe0c890) },
    fence: { kind: 'rails', colors: [WHITE, BLUE], post: WHITE },
    props: [
      leafyTree(0x07241c, 0x14582c, 0x3c9434, 0x94d04c, 0xe8fa98),
      leafyTree(0x0a2c24, 0x1c6640, 0x4aa858, 0xa8e480),
      bush(MEADOW_BUSH, RED),
      flowers(0xff6a8a, 0xffe04a, 0xffffff, 0xb088ff),
      flowers(0xffe04a, 0xffffff),
      haystack,
    ],
    density: 0.72,
    dust: 0xb8a070,
  },
  meadow: {
    ground: GRASS,
    patch: ramp(0x1c4020, 0x3c7a2c, 0x74b03a, 0xb4d850, 0xecf890),
    verge: ramp(0x34200f, 0x6a4a26, 0xa0804a, 0xd4b87c),
    groundTexture: grass,
    road: GRAY_ROAD,
    roadTexture: asphalt,
    curbs: [RED, WHITE],
    line: WHITE,
    pool: { colors: ramp(0x0c2a5c, 0x1c5aa0, 0x3c9ad4, 0xb4f0ff), edge: ramp(0x3a2814, 0x9a7a44, 0xe0c890) },
    fence: { kind: 'rails', colors: [WHITE, RED], post: WHITE },
    props: [
      leafyTree(0x07241c, 0x14582c, 0x3c9434, 0x94d04c, 0xe8fa98),
      leafyTree(0x0a2c24, 0x1c6640, 0x4aa858, 0xa8e480),
      bush(MEADOW_BUSH, RED),
      flowers(0xff6a8a, 0xffe04a, 0xffffff, 0xb088ff),
      flowers(0xffe04a, 0xffffff),
      haystack,
    ],
    density: 0.72,
    dust: 0xb8a070,
  },
  circuit: {
    ground: ramp(0x0c3024, 0x1a5c30, 0x348c38, 0x68b84c, 0xb8ec84),
    patch: ramp(0x103828, 0x226c34, 0x46a040, 0x80cc58, 0xccf494),
    verge: ramp(0x4c4438, 0x8c8068, 0xc4b898, 0xf0e8d0),
    groundTexture: grass,
    road: ramp(0x16161e, 0x2e2e3a, 0x4e4e5c, 0x7a7a88, 0xb8b8c4),
    roadTexture: asphalt,
    curbs: [ramp(0x0c1c54, 0x2448c0, 0x5c8cf8, 0xc4dcff), WHITE],
    line: WHITE,
    fence: { kind: 'tyres', colors: [RUBBER, WHITE], post: RUBBER },
    props: [grandstand, leafyTree(0x07241c, 0x14582c, 0x3c9434, 0x94d04c, 0xe8fa98), bush(MEADOW_BUSH), lamp, leafyTree(0x0a2c24, 0x1c6640, 0x4aa858, 0xa8e480)],
    density: 0.5,
    dust: 0xc4b898,
  },
  mountain: {
    ground: ramp(0x24302c, 0x44584a, 0x6c8464, 0xa0b48c, 0xe0ecc8),
    patch: ramp(0x2c2c34, 0x54545c, 0x84848c, 0xb8b8bc, 0xf0f0f0),
    verge: ramp(0x2c2824, 0x5c544c, 0x90867a, 0xccc4b4),
    groundTexture: rock,
    road: ramp(0x1c1e2a, 0x3a3e4c, 0x5e6472, 0x8a909c, 0xc8ccd4),
    roadTexture: asphalt,
    curbs: [ramp(0x5c3c04, 0xd89c10, 0xffdc50, 0xfffcc8), WHITE],
    line: ramp(0x9a8c3c, 0xffe85c, 0xffffd0),
    pool: { colors: ramp(0x0c3450, 0x1c6c8c, 0x4cb4bc, 0xd0fff0), edge: ramp(0x34302c, 0x80786c, 0xd0c8b8) },
    fence: { kind: 'rails', colors: [STEEL, ramp(0x3c3c4c, 0x9494a4, 0xdcdce8, 0xffffff)], post: STEEL },
    props: [
      conifer(ramp(0x06201c, 0x124438, 0x2c7454, 0x74b084), false),
      conifer(ramp(0x081c18, 0x1c4c30, 0x3c8048, 0x94c070), false),
      boulder(0x24242c, 0x5c5c68, 0x9c9ca4, 0xecece8),
      spikes(0x24242c, 0x54545c, 0x8c8c94, 0xe0e0e0),
    ],
    density: 0.72,
    dust: 0xb0a898,
  },
  desert: {
    ground: ramp(0x5c2c1c, 0xa8622c, 0xdc9a4c, 0xf8cc80, 0xfff0bc),
    patch: ramp(0x542418, 0x984e28, 0xcc7e40, 0xecae6c, 0xffe0a8),
    verge: ramp(0x44200f, 0x844a24, 0xb8784a, 0xe0a874),
    groundTexture: sand,
    road: ramp(0x2c140f, 0x5c3020, 0x8a5236, 0xb47a54, 0xe0b088),
    roadTexture: dirt,
    curbs: [ramp(0x083c44, 0x1c8c94, 0x5cd8cc, 0xd4fff4), CREAM],
    line: ramp(0x8a5a3c, 0xd8a87c, 0xffe4b8),
    fence: { kind: 'rails', colors: [ramp(0x3c1808, 0x8a4a20, 0xcc8444, 0xf8c888), ramp(0x3c1808, 0x7a3c18, 0xb87038, 0xecb070)], post: BARK },
    props: [cactus, cactus, boulder(0x3c1810, 0x8a4428, 0xc87c4c, 0xf8c090), bush(ramp(0x3c3014, 0x7a6a2c, 0xb8a850, 0xf0e498)), boulder(0x4a2018, 0xa05830, 0xe09858, 0xffd8a0)],
    density: 0.5,
    dust: 0xe8b878,
  },
  winter: {
    ground: ramp(0x5c74a8, 0x96aed4, 0xccdcf0, 0xf0f6ff, 0xffffff),
    patch: ramp(0x5470a4, 0x88a4d0, 0xbcd0ec, 0xe4eefc, 0xffffff),
    verge: ramp(0x5c6484, 0x949cb8, 0xc4ccdc, 0xecf0f8),
    groundTexture: snow,
    road: ramp(0x34466a, 0x5c7498, 0x88a0c0, 0xb4c8dc, 0xecf6ff),
    roadTexture: packedIce,
    curbs: [ramp(0x0c1c54, 0x2448a8, 0x5c8cf0, 0xc4dcff), WHITE],
    line: ramp(0x9ab0cc, 0xe0ecf8, 0xffffff),
    pool: { colors: ramp(0x3c78b0, 0x78b8e0, 0xb8e4f8, 0xffffff), edge: ramp(0x8aa4cc, 0xe0ecfa, 0xffffff) },
    fence: { kind: 'rails', colors: [RED, ramp(0x5c1420, 0xc83838, 0xff7c60, 0xffd0b8)], post: STEEL },
    props: [conifer(ramp(0x06201c, 0x124438, 0x2c7454, 0x74b084), true), conifer(ramp(0x06201c, 0x124438, 0x2c7454, 0x74b084), true), conifer(ramp(0x081c24, 0x184048, 0x38706c), true), snowman, boulder(0x3c4868, 0x7484a8, 0xb8c8e0, 0xffffff)],
    density: 0.66,
    dust: 0xffffff,
  },
  autumn: {
    ground: ramp(0x2c140c, 0x5c3214, 0x9a5a1c, 0xcc8c34, 0xf4c868),
    patch: ramp(0x243010, 0x4c5c1c, 0x808430, 0xb8ac4c, 0xf0dc88),
    verge: ramp(0x20120c, 0x4c3020, 0x7c5638, 0xb48c60),
    groundTexture: leaves,
    road: ramp(0x1c1824, 0x3c3644, 0x625a66, 0x8c848c, 0xc8c0c0),
    roadTexture: asphalt,
    curbs: [ramp(0x4c2404, 0xc06c0c, 0xffb02c, 0xffe89c), CREAM],
    line: CREAM,
    pool: { colors: ramp(0x101c3c, 0x24486c, 0x4c8494, 0xd0e8d8), edge: ramp(0x20120c, 0x5c3c20, 0xa07c4c) },
    fence: { kind: 'rails', colors: [BARK, ramp(0x2c140c, 0x64381c, 0xa87040, 0xdcac74)], post: BARK },
    props: [
      leafyTree(0x3c0c08, 0x8c2410, 0xdc5418, 0xff9c34, 0xffe48c),
      leafyTree(0x44200a, 0xa05c0c, 0xe8a01c, 0xffd850, 0xfff8b4),
      leafyTree(0x340a14, 0x7c1820, 0xc03828, 0xf47c44, 0xffd08c),
      conifer(ramp(0x0a2018, 0x1c4830, 0x447c48, 0x98bc70), false),
      pumpkins,
    ],
    density: 0.85,
    dust: 0xb08050,
  },
  beach: {
    ground: ramp(0x8c5c34, 0xccA068, 0xf0d49c, 0xfff0c8, 0xffffff),
    patch: ramp(0x7c5434, 0xc09060, 0xe4c088, 0xfce4b4, 0xffffff),
    verge: ramp(0x6c4830, 0xa87c54, 0xd4ac7c, 0xf4d8ac),
    groundTexture: sand,
    road: ramp(0x24243c, 0x484860, 0x707088, 0x9c9cb0, 0xd8d8e4),
    roadTexture: asphalt,
    curbs: [ramp(0x5c0c3c, 0xd83c84, 0xff8cb8, 0xffe0ec), WHITE],
    line: ramp(0x9a8c3c, 0xffe85c, 0xffffd0),
    pool: { colors: ramp(0x0c4c94, 0x1494c4, 0x34d4d4, 0xd8fff4), edge: ramp(0xb89464, 0xf4e0b0, 0xffffff) },
    fence: { kind: 'tyres', colors: [ramp(0x0c3c5c, 0x1c94c0, 0x6ce0f0, 0xffffff), WHITE], post: RUBBER },
    props: [palm, palm, palm, umbrella, boulder(0x4c3c44, 0x8c7c80, 0xc8b8b0, 0xfff4e4), flowers(0xff6a8a, 0xffffff, 0xff9c3c)],
    density: 0.6,
    dust: 0xf4dca8,
  },
  city: {
    ground: ramp(0x0c0a24, 0x1c1a40, 0x302e5c, 0x504c80, 0x8480b0),
    patch: ramp(0x0a1428, 0x182c48, 0x2c4868, 0x4c6c8c, 0x84a4bc),
    verge: ramp(0x14122c, 0x2c2a50, 0x4a4874, 0x747098),
    groundTexture: paving,
    road: ramp(0x08081a, 0x16162e, 0x282844, 0x444464, 0x74749a),
    roadTexture: asphalt,
    curbs: [ramp(0x7c0c5c, 0xe828a0, 0xff74d0, 0xffe0f8), ramp(0x0c5c74, 0x1cc8dc, 0x78f8f8, 0xf0ffff)],
    line: ramp(0x8c6c0c, 0xffd03c, 0xfff8b0),
    fence: { kind: 'wall', colors: [ramp(0x1c1a3c, 0x4c4a78, 0x8c88b8, 0xe0dcff), ramp(0x3c0c44, 0x9c2c94, 0xf06cd8, 0xffd4fc)], post: STEEL },
    props: [building, building, building, lamp, lamp, bush(ramp(0x081c28, 0x144440, 0x2c7c5c, 0x7cc890))],
    density: 0.85,
    dust: 0x8c88b0,
    night: true,
  },
  volcano: {
    ground: ramp(0x0c080e, 0x241a20, 0x40302f, 0x685048, 0xa88c78),
    patch: ramp(0x14080a, 0x381614, 0x642820, 0x984c34, 0xd89464),
    verge: ramp(0x100c10, 0x2c2424, 0x504440, 0x84746c),
    groundTexture: rock,
    road: ramp(0x18141c, 0x342e38, 0x5a525c, 0x867c84, 0xc4b8b8),
    roadTexture: dirt,
    curbs: [ramp(0x5c1c04, 0xe05c08, 0xffa82c, 0xfff0a0), ramp(0x1c1820, 0x4c444c, 0x8c848c, 0xd8d0d0)],
    line: ramp(0x8c4c1c, 0xffa040, 0xffe8b0),
    pool: { colors: ramp(0x8c1404, 0xe84408, 0xff9c1c, 0xfff48c), edge: ramp(0x1c0808, 0x5c1808, 0xc84410), glow: true },
    fence: { kind: 'tyres', colors: [RUBBER, ramp(0x5c1c04, 0xe05c08, 0xffa82c, 0xfff0a0)], post: RUBBER },
    props: [spikes(0x0c0810, 0x2c2028, 0x5c444c, 0xa88880), boulder(0x0c0a10, 0x342830, 0x685458, 0xb8a098), deadTree, spikes(0x1c0808, 0x5c1c14, 0xa84428, 0xffa060)],
    density: 0.42,
    dust: 0x8c7468,
    night: true,
  },
  swamp: {
    ground: ramp(0x101c14, 0x243820, 0x445c2c, 0x748444, 0xb8bc78),
    patch: ramp(0x1c1812, 0x3c3420, 0x605434, 0x8c7c50, 0xc8b888),
    verge: ramp(0x18120c, 0x382c1c, 0x5c4c30, 0x8c7850),
    groundTexture: mud,
    road: ramp(0x1c140c, 0x40301e, 0x685038, 0x947858, 0xd0b48c),
    roadTexture: dirt,
    curbs: [ramp(0x2c1c44, 0x64409c, 0xa878e0, 0xe8d4ff), ramp(0x445014, 0xa0b42c, 0xdcec6c, 0xfcffd0)],
    line: ramp(0x6c5c3c, 0xb8a874, 0xf0e4b0),
    pool: { colors: ramp(0x0c2420, 0x1c4c3c, 0x3c8054, 0xb0e07c), edge: ramp(0x100c08, 0x38301c, 0x6c6034) },
    fence: { kind: 'rails', colors: [BARK, ramp(0x1c1c10, 0x48482c, 0x7c7c50, 0xb8b888)], post: BARK },
    props: [reeds, reeds, deadTree, leafyTree(0x081c18, 0x1c4030, 0x3c6c40, 0x84a458), bush(ramp(0x0c2414, 0x2c5424, 0x64883c, 0xb8cc74), ramp(0x5c1c6c, 0xc060d8, 0xf8c8ff))],
    density: 0.7,
    dust: 0x8c7850,
  },
  glacier: {
    ground: ramp(0x1c4c84, 0x4c94c4, 0x90d0e8, 0xd0f4fc, 0xffffff),
    patch: ramp(0x2c4490, 0x5c80cc, 0x9cbcf0, 0xd8e8ff, 0xffffff),
    verge: ramp(0x3c6c98, 0x84b8d8, 0xc4e8f4, 0xffffff),
    groundTexture: ice,
    road: ramp(0x0c3060, 0x246498, 0x4c9cc8, 0x90d4ec, 0xecffff),
    roadTexture: packedIce,
    curbs: [ramp(0x3c1c7c, 0x7c4cd8, 0xb898ff, 0xf0e8ff), WHITE],
    line: ramp(0x70bcdc, 0xd8f8ff, 0xffffff),
    pool: { colors: ramp(0x04204c, 0x0c4884, 0x1c88bc, 0xa0f0ff), edge: ramp(0x78bcdc, 0xe0f8ff, 0xffffff) },
    fence: { kind: 'wall', colors: [ramp(0x3c78ac, 0x8cc8e8, 0xdcf8ff, 0xffffff), ramp(0x3468a0, 0x78b4dc, 0xc4ecfc, 0xffffff)], post: WHITE },
    props: [spikes(0x14448c, 0x3c94d4, 0x98e4fc, 0xffffff), spikes(0x3c2c94, 0x7c70dc, 0xc4c4ff, 0xffffff), boulder(0x3470a4, 0x84c4e4, 0xd8f8ff, 0xffffff), snowman],
    density: 0.36,
    dust: 0xe0f8ff,
  },
  moon: {
    ground: ramp(0x1c1c2c, 0x44445a, 0x767688, 0xacacb8, 0xe8e8ec),
    patch: ramp(0x181828, 0x3a3a52, 0x68687e, 0x9c9cac, 0xdcdce4),
    verge: ramp(0x181824, 0x3c3c4c, 0x686878, 0x9c9ca8),
    groundTexture: craters,
    road: ramp(0x14142c, 0x2c2c50, 0x4c4c78, 0x7878a4, 0xb8b8dc),
    roadTexture: dirt,
    curbs: [ramp(0x5c3c04, 0xd89c10, 0xffdc50, 0xfffcc8), ramp(0x14141c, 0x2c2c3c, 0x585870, 0xa0a0b8)],
    line: ramp(0x2c7c8c, 0x5cf0f0, 0xe8ffff),
    fence: { kind: 'wall', colors: [ramp(0x2c2c44, 0x70708c, 0xb8b8cc, 0xffffff), ramp(0x5c3c04, 0xd89c10, 0xffdc50, 0xfffcc8)], post: STEEL },
    props: [boulder(0x141420, 0x40404f, 0x7c7c8c, 0xd8d8e0), boulder(0x141420, 0x40404f, 0x7c7c8c, 0xd8d8e0), lander, spikes(0x0c4c6c, 0x1cb4d0, 0x8cf8f4, 0xffffff)],
    density: 0.24,
    dust: 0xc4c4d0,
    night: true,
  },
};

/** Wygląd odcinków o innej nawierzchni niż reszta trasy. */
export const SURFACE_LOOK: Record<Surface, { colors: Ramp; texture: Texture }> = {
  asphalt: { colors: ramp(0x1a1a26, 0x363644, 0x585866, 0x84848f, 0xc0c0c8), texture: asphalt },
  dirt: { colors: ramp(0x38200f, 0x6c4424, 0x9c6c3e, 0xc89c68, 0xf0d0a0), texture: dirt },
  sand: { colors: ramp(0x8a5a2c, 0xc89450, 0xecc47c, 0xfce4ac, 0xffffff), texture: sand },
  mud: { colors: ramp(0x140c08, 0x34200f, 0x54381f, 0x7c5a38, 0xc09c70), texture: mud },
  snow: { colors: ramp(0x7088b4, 0xa8bcdc, 0xd8e4f4, 0xf8fcff, 0xffffff), texture: snow },
  ice: { colors: ramp(0x1c5c94, 0x4c9ccc, 0x94d4ec, 0xd4f8ff, 0xffffff), texture: packedIce },
  dust: { colors: ramp(0x24242c, 0x50505c, 0x84848f, 0xb8b8c0, 0xf0f0f0), texture: dirt },
  grass: { colors: GRASS, texture: grass },
};

/** Betonowe rampy na asfaltowych trasach, a na pozostałych drewniane. */
export const RAMP_COLORS = {
  concrete: ramp(0x3c3c50, 0x74748a, 0xa8a8ba, 0xd8d8e2, 0xffffff),
  wood: ramp(0x3c1c0c, 0x7c4820, 0xb87c40, 0xe4b478, 0xffe8c0),
};

/** Kafelek z jasnością każdego piksela. */
export function bakeTexture(texture: Texture): Float32Array {
  return Float32Array.from({ length: TILE * TILE }, (_, i) => clamp(texture(i % TILE, Math.floor(i / TILE)), 0, 1.1));
}

/** Po kilka odmian każdej ozdoby, żeby las nie wyglądał jak z pieczątki. */
export function growProps({ props }: Scenery): Prop[] {
  seed = 0;
  return props.flatMap((draw) => [draw(), draw()]);
}

/** Miękka plama szerokości podanej w jednostkach trasy, do mieszania barw ziemi. */
export const patchAt = (x: number, y: number): number => smoothstep(0.45, 0.68, noise(x / 45, y / 38) * 0.7 + noise(x / 11 + 7, y / 9) * 0.3);
