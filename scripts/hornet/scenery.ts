import { edgeHeight, LEVELS, PERIOD, type Edge } from '../../src/hornet/levels.ts';
import { ball, bumpy, clamp, clouds, egg, mixColor, noise, render, rgb, smooth, type Color } from './solid.ts';

/** Tła poziomów: daleki plan, bliższy plan i teren. Każdy obraz łączy się sam ze sobą lewym i prawym brzegiem. */

const SKY = { width: 2048, height: 1080 };
const mix = mixColor;

/** Szum, który powtarza się co `period` jednostek w poziomie. */
function looped(x: number, y: number, period: number, size: number, seed: number, octaves = 4): number {
  let [sum, total, part] = [0, 0, 1];
  for (let i = 0; i < octaves; i++) {
    const turn = (x / period) * 2 * Math.PI;
    const r = period / (2 * Math.PI) / (size * part);
    sum += noise(Math.cos(turn) * r + 100 + seed * 13, Math.sin(turn) * r + 100 + i * 9, y / (size * part) + seed * 7 + 50) * part;
    total += part;
    part /= 2;
  }
  return sum / total;
}

const gradient = (stops: readonly [number, number][], at: number): Color => {
  const index = Math.max(1, stops.findIndex(([place]) => place >= at));
  const [a, b] = [stops[index - 1]!, stops[index]!];
  return mix(rgb(a[1]), rgb(b[1]), clamp((at - a[0]) / (b[0] - a[0])));
};

function paint(width: number, height: number, color: (x: number, y: number) => readonly [Color, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const [c, alpha] = color(x, y);
      // Odrobina ziarna, żeby na łagodnych przejściach nie było widać pasów.
      const grain = (((Math.imul(x * 7 + y * 131, 1103515245) >>> 16) & 255) / 255 - 0.5) * 2.2;
      for (let k = 0; k < 3; k++) out[i + k] = c[k]! * 255 + grain;
      out[i + 3] = alpha * 255;
    }
  }
  return out;
}

/** Dokłada gotowy rysunek na tło, także za szwem. */
function stamp(target: Uint8ClampedArray, width: number, image: Uint8ClampedArray, w: number, left: number, top: number, tint: Color = [1, 1, 1], fade = 1): void {
  const h = image.length / 4 / w;
  const height = target.length / 4 / width;
  for (let y = 0; y < h; y++) {
    if (y + top < 0 || y + top >= height) continue;
    for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 4;
      const alpha = (image[from + 3]! / 255) * fade;
      if (!alpha) continue;
      const to = ((y + top) * width + ((x + left + width) % width)) * 4;
      const below = target[to + 3]! / 255;
      const total = alpha + below * (1 - alpha);
      for (let k = 0; k < 3; k++) target[to + k] = (image[from + k]! * tint[k]! * alpha + target[to + k]! * below * (1 - alpha)) / total;
      target[to + 3] = total * 255;
    }
  }
}

function addStars(image: Uint8ClampedArray, width: number, count: number, seed: number, lowest = 1, strength = 1): void {
  const height = image.length / 4 / width;
  const random = (i: number, k: number) => noise(i * 3.7 + 11, k * 5.3 + seed * 17 + 0.5) * 1e4 % 1;
  for (let i = 0; i < count; i++) {
    const [cx, cy] = [Math.floor(random(i, 1) * width), Math.floor(random(i, 2) * height * lowest)];
    const size = 0.5 + random(i, 3) ** 6 * 2.2;
    const color = [rgb(0xffffff), rgb(0xa8d0ff), rgb(0xffd8b8), rgb(0xd8b8ff)][Math.floor(random(i, 4) * 4)]!;
    const power = (0.25 + random(i, 5) * 0.75) * strength;
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = -7; dx <= 7; dx++) {
        const d = Math.hypot(dx, dy);
        const cross = size > 1.5 && (!dx || !dy) ? clamp(1 - d / 7) * 0.5 : 0;
        const light = Math.max(clamp(size + 0.5 - d), cross, clamp(1 - d / (size * 3.2)) ** 2 * 0.3) * power;
        const y = cy + dy;
        if (!light || y < 0 || y >= height) continue;
        const to = (y * width + ((cx + dx + width) % width)) * 4;
        for (let k = 0; k < 3; k++) image[to + k] = image[to + k]! + color[k]! * 255 * light;
      }
    }
  }
}

/** Planeta: kula z pasami chmur, światłem z lewej i poświatą na brzegu. */
function planet(radius: number, colors: readonly [number, number][], seed: number, bands: number): { image: Uint8ClampedArray; size: number } {
  const size = Math.ceil(radius * 2.5);
  const image = paint(size, size, (px, py) => {
    const [x, y] = [(px + 0.5 - size / 2) / radius, (py + 0.5 - size / 2) / radius];
    const d = Math.hypot(x, y);
    const air = mix(rgb(colors.at(-1)![1]), [1, 1, 1], 0.2);
    if (d >= 1) return [air, clamp(1 - (d - 1) / 0.2) ** 2 * 0.42 * clamp(0.5 - x * 0.7 - y * 0.6)];
    const z = Math.sqrt(1 - d * d);
    const [u, v] = [x * 0.94 + y * 0.34, y * 0.94 - x * 0.34];
    const swirl = clouds(u * 2 + seed, v * 3 + 7, z * 2, 4);
    const tone = bands ? 0.5 + 0.5 * Math.sin(v * bands + swirl * 5) : swirl * 1.7 - 0.35;
    const light = clamp(-0.62 * x - 0.5 * y + 0.6 * z);
    const base = gradient(colors, clamp(tone * 0.8 + clouds(u * 9, v * 14, z * 8, 3) * 0.35 - 0.05));
    const shaded = mix([0.03, 0.02, 0.09], base, 0.06 + light ** 0.85 * 1.05);
    return [mix(shaded, air, (1 - z) ** 3 * 0.75 * clamp(light + 0.25)), clamp((1 - d) * radius)];
  });
  return { image, size };
}

/** Obłoki mgławicy na gwiezdnym tle. */
function nebula(base: readonly [number, number][], clouds1: number, clouds2: number, strength: number, seed: number): Uint8ClampedArray {
  return paint(SKY.width, SKY.height, (x, y) => {
    const warp = looped(x, y, SKY.width, 300, seed, 3) - 0.5;
    const first = smooth(0.48, 0.8, looped(x, y + warp * 420, SKY.width, 360, seed + 1, 5));
    const second = smooth(0.5, 0.82, looped(x, y - warp * 380 + 300, SKY.width, 270, seed + 2, 5));
    const dust = smooth(0.5, 0.72, looped(x, y + warp * 250, SKY.width, 210, seed + 3, 5));
    let color = gradient(base, y / SKY.height);
    color = mix(color, rgb(clouds1), first * strength);
    color = mix(color, rgb(clouds2), second * strength * 0.85);
    color = mix(color, mix(rgb(clouds2), [1, 1, 1], 0.5), first * second * strength * 0.8);
    return [mix(color, rgb(base[0]![1]), dust * 0.5), 1];
  });
}

/** Pasmo gór w kilku warstwach, coraz bledszych w oddali. */
function ridges(layers: { top: number; rough: number; size: number; color: number; light: number; seed: number }[], look: 'ice' | 'lava'): Uint8ClampedArray {
  const heights = layers.map(({ top, rough, size, seed }) =>
    Array.from({ length: SKY.width + 1 }, (_, x) => {
      const ridge = 1 - Math.abs(looped(x, 0, SKY.width, size, seed, 6) - 0.5) * 2;
      return top - (ridge ** 2 - 0.5) * rough;
    }));
  return paint(SKY.width, SKY.height, (x, y) => {
    for (let i = layers.length - 1; i >= 0; i--) {
      const edge = heights[i]![x]!;
      if (y < edge - 1) continue;
      const { color, light, size, seed } = layers[i]!;
      const deep = y - edge;
      const rock = looped(x + deep * 0.55, y * 0.8, SKY.width, size * 0.22, seed + 9, 4);
      const facet = looped(x - 5 + deep * 0.55, y * 0.8 - 3, SKY.width, size * 0.22, seed + 9, 4) - rock;
      const slope = heights[i]![Math.min(SKY.width, x + 3)]! - heights[i]![Math.max(0, x - 3)]!;
      let tone = mix(rgb(color), rgb(light), clamp(0.42 - facet * 5 - slope * 0.05 - deep / 700));
      if (look === 'ice') tone = mix(tone, rgb(0xf0fcff), smooth(70, 0, deep + (rock - 0.5) * 120) * 0.8 * clamp(0.75 - slope * 0.05));
      else tone = mix(tone, rgb(0xff6a30), smooth(0.035, 0, Math.abs(looped(x, y * 0.6, SKY.width, 120, seed + 20, 4) - 0.5)) * smooth(20, 90, deep) * 0.75);
      return [tone, clamp(deep + 1)];
    }
    return [[0, 0, 0], 0];
  });
}

/** Wnętrze twierdzy: rzędy stalowych paneli, świetliki i rury. */
function machinery(x: number, y: number): Color {
  const panel = { w: 128, h: 90 };
  const row = Math.floor(y / panel.h);
  const column = Math.floor((x + (row % 2) * 64) / panel.w);
  const cells = SKY.width / panel.w;
  const id = (((column % cells) + cells) % cells) * 31 + row * 7;
  const pick = (k: number) => (noise(id * 1.37 + 0.5, k * 3.1 + 0.5) * 977) % 1;
  const [u, v] = [(((x + (row % 2) * 64) % panel.w) + panel.w) % panel.w, y % panel.h];
  const rim = Math.min(u, v, panel.w - u, panel.h - v);
  let color = mix(rgb(0x1c2450), rgb(0x343c78), pick(1) * 0.8 + 0.12 * Math.sin(y / 170));
  color = mix(color, rgb(0x0a0c24), smooth(4, 1.5, rim) * 0.85);
  if (v < 7 && rim > 3) color = mix(color, rgb(0x6c7cc8), 0.35);
  if (pick(2) > 0.72 && u > 20 && u < 108 && v > 24 && v < 66) {
    // Kratka wentylatora.
    color = v % 9 < 4 ? rgb(0x0c0e26) : mix(color, rgb(0x6c7cc8), 0.25);
  } else if (pick(2) < 0.3 && v > 30 && v < 58 && u > 16 && u < 112) {
    const window = Math.floor((u - 16) / 16);
    if ((u - 16) % 16 > 3 && (window * 7 + id) % 5 > 1) color = mix(rgb(pick(3) > 0.5 ? 0x40c8e8 : 0xe878b8), [1, 1, 1], smooth(20, 0, Math.abs(v - 40)) * 0.35);
  }
  return mix(color, rgb(0x080a20), 0.25 + 0.35 * Math.abs(y / SKY.height - 0.5) * 2);
}

/** Pionowe filary i poziome rury bliżej widza. */
function girders(): Uint8ClampedArray {
  const round = (at: number, half: number) => Math.sqrt(Math.max(0, 1 - (at / half) ** 2));
  return paint(SKY.width, SKY.height, (x, y) => {
    for (const [at, half] of [[220, 46], [900, 34], [1480, 58]] as const) {
      const d = x - at;
      if (Math.abs(d) > half) continue;
      const light = clamp(0.15 + round(d + half * 0.35, half * 1.35) * 0.75 - (d / half) * 0.25);
      const ring = ((y % 180) + 180) % 180;
      let color = mix(rgb(0x181c40), rgb(0x7888c8), light * (ring < 22 ? 1 : 0.62));
      if (ring < 2 || Math.abs(ring - 22) < 2) color = rgb(0x0a0c22);
      if (Math.abs(d + half * 0.1) < 5 && ring > 60 && ring < 140) color = rgb(0x58e8e0);
      return [color, 1];
    }
    for (const [at, half] of [[250, 15], [286, 10], [806, 18]] as const) {
      const d = y - at;
      if (Math.abs(d) > half) continue;
      const joint = x % 256 < 20;
      return [mix(rgb(0x101432), rgb(joint ? 0xb8c4f0 : 0x5868a8), clamp(round(d + half * 0.3, half * 1.3) * 0.9 - (d / half) * 0.2)), 1];
    }
    return [[0, 0, 0], 0];
  });
}

/** Wnętrze roju: żywe ściany z błon i komórek. */
const hive = (): Uint8ClampedArray =>
  paint(SKY.width, SKY.height, (x, y) => {
    const warp = looped(x, y, SKY.width, 260, 41, 3) - 0.5;
    const web = Math.abs(looped(x, y + warp * 200, SKY.width, 190, 42, 3) - 0.5);
    const cell = Math.abs(looped(x, y - warp * 120, SKY.width, 80, 43, 2) - 0.5);
    let color = gradient([[0, 0x140828], [0.5, 0x3c1458], [1, 0x140828]], y / SKY.height);
    color = mix(color, rgb(0x8c2c80), smooth(0.16, 0.02, web) * 0.65);
    color = mix(color, rgb(0xff80b8), smooth(0.03, 0, web) * 0.4);
    color = mix(color, rgb(0x08a078), smooth(0.05, 0.0, cell) * 0.3);
    color = mix(color, rgb(0x30f0a0), smooth(0.66, 0.85, looped(x, y, SKY.width, 130, 44, 3)) * 0.5);
    // Ściana jest w cieniu, żeby pociski dobrze się na niej odcinały.
    return [mix(color, rgb(0x0c0418), 0.42), 1];
  });
const tendrils = (): Uint8ClampedArray =>
  paint(SKY.width, SKY.height, (x, y) => {
    for (const [at, half, sway, seed] of [[260, 40, 90, 1], [820, 24, 130, 2], [1300, 54, 80, 3], [1760, 30, 110, 4]] as const) {
      const v = y / SKY.height;
      const wide = half * (0.45 + 1.5 * (v - 0.5) ** 2 * 2) * (1 + 0.14 * Math.sin(y / 17 + seed));
      const d = x - at - Math.sin(v * 5 + seed * 2) * sway;
      if (Math.abs(d) > wide) continue;
      const bulge = Math.sqrt(1 - (d / wide) ** 2);
      const skin = noise(d / 9 + 30, y / 14, seed * 5);
      let color = mix(rgb(0x200838), rgb(0xa84ca8), clamp(bulge * 0.75 - (d / wide) * 0.3 + (skin - 0.5) * 0.35));
      color = mix(color, rgb(0x50ffb0), smooth(0.78, 0.9, noise(y / 46, seed * 9)) * bulge * 0.8);
      return [color, clamp(wide - Math.abs(d))];
    }
    return [[0, 0, 0], 0];
  });

/** Dalekie asteroidy za polem gry. */
function rocks(): Uint8ClampedArray {
  const image = new Uint8ClampedArray(SKY.width * SKY.height * 4);
  const random = (i: number, k: number) => (noise(i * 2.3 + 5, k * 4.1 + 0.5) * 7919) % 1;
  for (let i = 0; i < 24; i++) {
    const radius = 12 + random(i, 1) ** 2 * 62;
    const size = Math.ceil(radius * 2.7);
    const body = bumpy(egg(0, 0, 0, radius, radius * 0.78, radius * 0.85), (x, y, z) => (clouds(x / (radius * 0.5) + i * 7, y / (radius * 0.5), z / (radius * 0.5) + 9, 4) - 0.5) * radius * 0.6);
    const one = render([[(x, y, z) => Math.max(body(x, y, z), -ball(-radius * 0.3, radius * 0.25, radius * 0.85, radius * 0.4)(x, y, z)), { color: rgb(0x9888a0) }]], { width: size, height: size, spin: i, roll: i * 2, samples: 2, outline: 0 });
    stamp(image, SKY.width, one, size, Math.floor(random(i, 2) * SKY.width), Math.floor(random(i, 3) * (SKY.height - size)), [0.5, 0.5, 0.78]);
  }
  return image;
}

type Ground = 'ice' | 'metal' | 'lava' | 'hive';
/** Pas terenu. Sufit to ten sam rysunek, tylko liczony od góry. */
function terrain(edge: Edge, isCeiling: boolean, look: Ground): { width: number; height: number; paint: () => Uint8ClampedArray } {
  const height = Math.ceil(edge.base + edge.rough) + 12;
  const reach = Array.from({ length: PERIOD }, (_, x) => edgeHeight(edge, x, isCeiling));
  const colors: Record<Ground, readonly [number, number, number]> = { ice: [0x143c80, 0x4ca0e0, 0xf4ffff], metal: [0x1c2044, 0x5c68a0, 0xc8d4ff], lava: [0x1c0c28, 0x604468, 0xc89cb0], hive: [0x200830, 0x883890, 0xf0a0e0] };
  const [dark, middle, bright] = colors[look].map(rgb) as [Color, Color, Color];
  const paintAt = (x: number, row: number): readonly [Color, number] => {
    const inside = isCeiling ? row : height - 1 - row;
    const edgeHere = reach[x]!;
    const deep = edgeHere - inside;
    if (deep < -1) return [[0, 0, 0], 0];
    const cover = clamp(deep + 1);
    const slope = (reach[(x + 4) % PERIOD]! - reach[(x + PERIOD - 4) % PERIOD]!) / 8;
    // Góra jest oświetlona, a sufit od spodu prawie nie.
    const top = isCeiling ? 0.35 : 0.85;
    if (look === 'metal') {
      const [u, v] = [x % 100, inside % 56];
      const line = Math.min(u, v);
      const id = Math.floor(x / 100) * 13 + Math.floor(inside / 56) * 5;
      let color = mix(dark, middle, 0.45 + ((noise(id + 0.5, 3.5) * 531) % 1) * 0.35 + (inside / height) * 0.2);
      if (line < 2) color = mix(color, [0.02, 0.02, 0.08], 0.75);
      else if (line < 4) color = mix(color, bright, 0.3);
      const rivet = Math.hypot(Math.min(u, 100 - u) - 11, Math.min(v, 56 - v) - 11);
      if (rivet < 3.4) color = mix(color, bright, 0.5);
      if (deep < 15) color = deep < 3 ? mix(middle, bright, top) : Math.floor((x + inside) / 15) % 2 ? mix(dark, rgb(0xffe8a0), isCeiling ? 0.6 : 0.85) : rgb(0x241c3c);
      else if (deep < 18) color = [0.03, 0.03, 0.1];
      if (id % 4 === 1 && u > 30 && u < 72 && v > 22 && v < 34) color = mix(rgb(id % 8 === 1 ? 0x50f0e0 : 0xff6898), [1, 1, 1], 0.2);
      return [color, cover];
    }
    const size = look === 'hive' ? 44 : 60;
    const rough = looped(x, inside * 1.2, PERIOD, size, 60, 5);
    const facet = (looped(x + 4, inside * 1.2 - 4, PERIOD, size, 60, 5) - rough) * (look === 'ice' ? 7 : 6);
    let light = clamp(0.5 + facet * 1.1 - slope * 0.28 - deep / 260);
    light = Math.max(light, 0);
    let color = light < 0.5 ? mix(dark, middle, light * 2) : mix(middle, bright, (light - 0.5) * 1.5);
    const crust = smooth(look === 'ice' ? 26 : 10, 0, deep + (rough - 0.5) * 30);
    color = mix(color, bright, crust * top);
    if (look === 'ice') color = mix(color, rgb(0x70f0ff), smooth(0.02, 0, Math.abs(looped(x, inside, PERIOD, 110, 61, 3) - 0.5)) * 0.6);
    if (look === 'lava') {
      const crack = Math.abs(looped(x, inside * 1.1, PERIOD, 95, 62, 4) - 0.5);
      color = mix(color, rgb(0xff5020), smooth(0.06, 0.015, crack) * 0.8);
      color = mix(color, rgb(0xffe890), smooth(0.018, 0.004, crack));
      color = mix(color, rgb(0xff6028), smooth(60, 0, inside) * 0.55);
    }
    if (look === 'hive') {
      const bubble = looped(x, inside, PERIOD, 52, 63, 2);
      color = mix(color, rgb(0x40f8a8), smooth(0.66, 0.78, bubble) * 0.9);
      color = mix(color, [1, 1, 1], smooth(0.78, 0.86, bubble) * 0.7);
    }
    if (deep < 2.5) color = mix(color, rgb(0x0a0618), 0.45);
    return [color, cover];
  };
  return { width: PERIOD, height, paint: () => paint(PERIOD, height, paintAt) };
}

const sky = (draw: () => Uint8ClampedArray) => ({ ...SKY, paint: draw });

export const SCENERY: Record<string, { width: number; height: number; paint: (frame: number) => Uint8ClampedArray }> = {
  far1: sky(() => {
    const image = nebula([[0, 0x060820], [0.5, 0x0c1038], [1, 0x140c34]], 0x3c3ca8, 0x8c3c98, 0.62, 1);
    addStars(image, SKY.width, 900, 1);
    const big = planet(250, [[0, 0x2c4c98], [0.4, 0x4c98c8], [0.7, 0xa8d8e0], [1, 0xf4f0e8]], 3, 9);
    stamp(image, SKY.width, big.image, big.size, 1180, 120);
    const moon = planet(60, [[0, 0x584870], [0.6, 0xa890b0], [1, 0xe8d8e0]], 8, 0);
    stamp(image, SKY.width, moon.image, moon.size, 430, 700);
    return image;
  }),
  near1: sky(rocks),
  far2: sky(() => {
    const image = paint(SKY.width, SKY.height, (x, y) => {
      const aurora = looped(x, y * 0.22, SKY.width, 150, 21, 4);
      let color = gradient([[0, 0x0c1448], [0.45, 0x1c4c94], [0.75, 0x58a8d0], [1, 0xa8dce8]], y / SKY.height);
      const curtain = smooth(0.52, 0.74, aurora) * smooth(620, 200, y) * smooth(0, 130, y);
      color = mix(color, rgb(0x50f8c0), curtain * 0.6);
      return [mix(color, rgb(0xa878f0), smooth(0.56, 0.78, looped(x, y * 0.22, SKY.width, 190, 22, 4)) * smooth(520, 100, y) * 0.5), 1];
    });
    addStars(image, SKY.width, 420, 2, 0.45, 0.8);
    const giant = planet(165, [[0, 0x805898], [0.5, 0xd898b8], [1, 0xfff0e0]], 5, 12);
    stamp(image, SKY.width, giant.image, giant.size, 300, 90, [1, 1, 1], 0.92);
    return image;
  }),
  near2: sky(() => ridges([{ top: 760, rough: 260, size: 420, color: 0x3c78b8, light: 0x88c8e8, seed: 31 }, { top: 880, rough: 260, size: 300, color: 0x1c4c98, light: 0x70b8e8, seed: 32 }], 'ice')),
  far3: sky(() => paint(SKY.width, SKY.height, (x, y) => [machinery(x, y), 1])),
  near3: sky(girders),
  far4: sky(() => {
    const image = paint(SKY.width, SKY.height, (x, y) => {
      const smoke = looped(x, y * 1.7, SKY.width, 300, 51, 5);
      const color = gradient([[0, 0x1c0c40], [0.4, 0x581c68], [0.72, 0xc83c70], [1, 0xff9868]], clamp(y / SKY.height + (smoke - 0.5) * 0.3));
      return [mix(color, rgb(0x240c3c), smooth(0.5, 0.75, smoke) * 0.6), 1];
    });
    addStars(image, SKY.width, 260, 4, 0.3, 0.7);
    const sun = planet(120, [[0, 0xe88068], [0.5, 0xffc890], [1, 0xfff4d8]], 2, 0);
    stamp(image, SKY.width, sun.image, sun.size, 1400, 180, [1, 1, 1], 0.85);
    return image;
  }),
  near4: sky(() => ridges([{ top: 740, rough: 300, size: 460, color: 0x6c2c68, light: 0xb0507c, seed: 33 }, { top: 880, rough: 280, size: 300, color: 0x341848, light: 0x744068, seed: 34 }], 'lava')),
  far5: sky(hive),
  near5: sky(tendrils),
};
const LOOKS: Ground[] = ['ice', 'ice', 'metal', 'lava', 'hive'];
LEVELS.forEach(({ floor, ceiling }, i) => {
  if (floor) SCENERY[`floor${i + 1}`] = terrain(floor, false, LOOKS[i]!);
  if (ceiling) SCENERY[`ceiling${i + 1}`] = terrain(ceiling, true, LOOKS[i]!);
});
