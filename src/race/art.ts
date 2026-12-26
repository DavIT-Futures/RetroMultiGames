import * as Phaser from 'phaser';
import { COLORS } from '../theme';
import { FENCE, heightAt, locate, ROAD, type Course, type Theme } from './tracks';

/** Widok pod kątem 45 stopni: odległości w głąb ekranu i wysokości są tak samo skrócone. */
export const VIEW = 0.7;
/** Miejsce nad trasą na garby i korony drzew. */
const TOP = 40;

/** Kolumna i rząd piksela, w którym widać dany punkt trasy. */
export const screenY = (y: number, z: number): number => y * VIEW - z * VIEW + TOP;

/** Auto obraca się co 1/32 obrotu, a na garbach zadziera lub opuszcza przód. */
const DIRECTIONS = 32;
const PITCHES = [-0.3, 0, 0.3];
const CAR_FRAME = 34;
export const CAR_IMAGE = 'race-car';
export const SHADOW_IMAGE = 'race-shadow';

interface Scenery {
  ground: number[];
  road: number[];
  curbs: [number, number];
  fence: [number, number];
  tree: string[];
  palette: Record<string, number>;
}

const SCENERY: Record<Theme, Scenery> = {
  meadow: {
    ground: [0x5f8a2c, 0x567f27, 0x6b9632],
    road: [0x5b5450, 0x554e4a, 0x625b56],
    curbs: [0xd8321f, 0xf1e3c2],
    fence: [0xf1e3c2, 0x8a5e36],
    tree: [
      '......aaaaa......',
      '....aaabbaaaa....',
      '...aabbbbaaaaa...',
      '..aabbbaaaaaacc..',
      '..abbaaaabbaacc..',
      '.aabaaaabbbaaacc.',
      '.aaaaaaaabaaaacc.',
      '.aaabaaaaaaaaccc.',
      '.caaaaaaaaaaaccc.',
      '..caaaaabaaacccc.',
      '..ccaaaaaaaccccs.',
      '...ccccaacccccsss',
      '....cccccccccssss',
      '.......ttssssssss',
      '.......ttssssss..',
      '......tttsss.....',
    ],
    palette: { a: 0x3f7024, b: 0x5d8f31, c: 0x2c541b, t: 0x533419, s: 0x3f6420 },
  },
  desert: {
    ground: [0xc98f4e, 0xc08646, 0xd29a58],
    road: [0x84583a, 0x7c5235, 0x8d6040],
    curbs: [0x5cc4b4, 0xf1e3c2],
    fence: [0xf07a1c, 0x6b4527],
    tree: [
      '......bb.......',
      '.....abbc......',
      '.....abbc......',
      '.....abbc..bc..',
      '.bc..abbc..bc..',
      '.bc..abbc..bc..',
      '.bc..abbc..bc..',
      '.bbc.abbc.bbc..',
      '..bbbabbbbbc...',
      '...ccabbccc....',
      '.....abbc......',
      '.....abbc......',
      '.....abbcssss..',
      '.....abbcssssss',
      '.....abbcssss..',
    ],
    palette: { a: 0x7fa03e, b: 0x5f7d22, c: 0x3f5a1c, s: 0x9c6a38 },
  },
  winter: {
    ground: [0xdfe6ea, 0xd3dce3, 0xeaf0f2],
    road: [0x8fa3b5, 0x879bae, 0x9aaebe],
    curbs: [0x2f5f8f, 0xffffff],
    fence: [0xd8321f, 0x5b5450],
    tree: [
      '.......w.......',
      '......www......',
      '......wab......',
      '.....wwaab.....',
      '....wwaaab.....',
      '.....waaabb....',
      '....wwwaabb....',
      '...wwwaaaabb...',
      '....waaaaab....',
      '...wwwaaaabb...',
      '..wwwwaaaaabb..',
      '.wwwwaaaaaabbs.',
      '...baaaaabbbsss',
      '......ttsssssss',
      '......ttssssss.',
    ],
    palette: { a: 0x2f6350, b: 0x1f4538, w: 0xffffff, t: 0x533419, s: 0xb4c2cf },
  },
};

export const groundImage = (theme: Theme): string => `race-ground-${theme}`;

/** Rysuje całą trasę raz do jednego obrazka. Zostaje w pamięci, więc powrót na trasę jest natychmiastowy. */
export function drawGround(scene: Phaser.Scene, course: Course): void {
  const { theme, width, height } = course.track;
  const name = groundImage(theme);
  if (scene.textures.exists(name)) return;
  const imageHeight = groundHeight(height);
  const canvas = scene.textures.createCanvas(name, width, imageHeight)!;
  const image = canvas.context.createImageData(width, imageHeight);
  const pixels = new Uint32Array(image.data.buffer);

  const { along, side } = mapPlaces(course);
  const land = new Float32Array(width * height);
  for (let i = 0; i < land.length; i++) {
    if (Math.abs(side[i]!) < 90) land[i] = heightAt(course, { along: along[i]!, side: side[i]! });
  }

  const scenery = SCENERY[theme];
  for (let x = 0; x < width; x++) {
    let row = 0;
    // Skrawek terenu nad trasą, żeby garb przy górnym brzegu miał gdzie wystawać.
    for (; row < TOP; row++) pixels[row * width + x] = shade(surface(scenery, x, row - TOP, 0, Infinity, course.length), 1);
    for (let y = 0; y < height; y++) {
      const i = y * width + x;
      const bottom = Math.round(screenY(y, land[i]!));
      // Światło pada z lewej i z góry ekranu, więc garby mają jasny i ciemny bok.
      const slope = land[Math.min(land.length - 1, i + 2 * width)]! - land[i]! + (x + 2 < width ? land[i + 2]! - land[i]! : 0);
      // Między stopniami jasności jest ziarno, jak na obrazkach z małą liczbą kolorów.
      const light = 1 + Math.floor(Math.max(-0.3, Math.min(0.3, slope * 0.34)) * 10 + noise(y, x)) / 10;
      const color = shade(surface(scenery, x, y, along[i]!, side[i]!, course.length), light);
      for (let line = Math.min(row, bottom); line <= bottom; line++) pixels[line * width + x] = color;
      row = bottom + 1;
    }
    for (; row < imageHeight; row++) pixels[row * width + x] = shade(scenery.ground[0]!, 1);
  }

  drawFences(course, scenery, pixels, width);
  drawTrees(scenery, side, pixels, width, height);
  canvas.context.putImageData(image, 0, 0);
  canvas.setFilter(Phaser.Textures.FilterMode.NEAREST);
  canvas.refresh();
}

export const groundHeight = (height: number): number => 2 * Math.ceil((height * VIEW + TOP) / 2);

/** Dla każdego punktu terenu najbliższe miejsce na trasie. */
function mapPlaces(course: Course): { along: Float32Array; side: Float32Array } {
  const { samples, length, track } = course;
  const { width, height } = track;
  const REACH = 92;
  const nearest = new Int16Array(width * height).fill(-1);
  const distances = new Float32Array(width * height).fill(REACH ** 2);
  for (let s = 0; s < samples.length; s += 3) {
    const { x: sx, y: sy } = samples[s]!;
    for (let y = Math.max(0, Math.ceil(sy - REACH)); y < Math.min(height, sy + REACH); y++) {
      for (let x = Math.max(0, Math.ceil(sx - REACH)); x < Math.min(width, sx + REACH); x++) {
        const distance = (x - sx) ** 2 + (y - sy) ** 2;
        const i = y * width + x;
        if (distance >= distances[i]!) continue;
        distances[i] = distance;
        nearest[i] = s;
      }
    }
  }
  const along = new Float32Array(width * height);
  const side = new Float32Array(width * height).fill(Infinity);
  nearest.forEach((s, i) => {
    if (s < 0) return;
    const place = locate(course, i % width, Math.floor(i / width), (s * length) / samples.length, 2);
    along[i] = place.along;
    side[i] = place.side;
  });
  return { along, side };
}

function surface(scenery: Scenery, x: number, y: number, along: number, side: number, length: number): number {
  const away = Math.abs(side);
  const grain = noise(x, y);
  const spot = (colors: number[]) => colors[grain < 0.8 ? 0 : grain < 0.92 ? 1 : 2]!;
  if (away > ROAD + 4) {
    // Większe plamy trawy, piasku albo śniegu.
    const patch = noise(x >> 4, y >> 4) < 0.35 && grain < 0.8;
    return patch ? scenery.ground[1]! : spot(scenery.ground);
  }
  if (away > ROAD) return scenery.curbs[Math.floor(along / 9) % 2]!;
  // Szachownica na linii startu.
  if (along < 5 || along > length - 5) {
    return (Math.floor((side + 60) / 5) + (along < 5 ? 1 : 0)) % 2 ? 0xf1e3c2 : 0x16120f;
  }
  return away < 1 && along % 28 < 12 ? scenery.road[2]! + 0x202020 : spot(scenery.road);
}

function drawFences(course: Course, { fence }: Scenery, pixels: Uint32Array, width: number): void {
  const { samples, length } = course;
  // Od najdalszych do najbliższych, żeby bliższe słupki zasłaniały dalsze.
  const posts = samples
    .flatMap(({ x, y, dx, dy }, i) =>
      [-FENCE, FENCE].map((side) => ({
        x: Math.round(x - dy * side),
        y: y + dx * side,
        z: heightAt(course, { along: (i * length) / samples.length, side }),
        post: i % 4 === 0,
      })),
    )
    .sort((a, b) => a.y - b.y);
  for (const { x, y, z, post } of posts) {
    const bottom = Math.round(screenY(y, z));
    const put = (px: number, py: number, color: number) => {
      pixels[py * width + px] = shade(color, 1);
    };
    // Deska ma szerokość odstępu między punktami trasy, więc wychodzi ciągła.
    for (let i = -2; i <= 2; i++) {
      put(x + i, bottom - 4, fence[0]);
      put(x + i, bottom - 3, fence[0]);
    }
    if (post) for (let i = 0; i < 7; i++) for (const px of [x, x + 1]) put(px, bottom - i, fence[1]);
  }
}

function drawTrees({ tree, palette }: Scenery, side: Float32Array, pixels: Uint32Array, width: number, height: number): void {
  const STEP = 26;
  const treeWidth = tree[0]!.length;
  const isFree = (x: number, y: number) => Math.abs(side[Math.max(0, Math.round(y)) * width + Math.round(x)]!) > FENCE + 14;
  for (let row = 1; row * STEP < height; row++) {
    for (let column = 0; (column + 1) * STEP < width; column++) {
      const x = Math.floor((column + 0.2 + 0.5 * noise(column, row)) * STEP);
      const y = Math.min(height - 1, Math.floor((row + 0.6 * noise(row, column + 50)) * STEP));
      const right = Math.min(width - 1, x + treeWidth);
      // Drzewo nie może zasłaniać pobocza za sobą.
      const back = y - tree.length / VIEW;
      const corners = [x, right].flatMap((cx) => [y, back].map((cy): [number, number] => [cx, cy]));
      if (noise(column + 9, row + 9) > 0.62 || !corners.every(([cx, cy]) => isFree(cx, cy))) continue;
      const top = Math.round(screenY(y, 0)) - tree.length;
      tree.forEach((line, dy) =>
        [...line].forEach((pixel, dx) => {
          const color = palette[pixel];
          if (color !== undefined && x + dx < width) pixels[(top + dy) * width + x + dx] = shade(color, 1);
        }),
      );
    }
  }
}

/** Rysuje auta we wszystkich ustawieniach: jeden obrazek na auto, z klatką na każdy kierunek i nachylenie. */
export function drawCars(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHADOW_IMAGE)) return;
  COLORS.cars.forEach((color, i) => drawCar(scene, `${CAR_IMAGE}${i}`, (part) => carColor(part, color)));
  drawCar(scene, SHADOW_IMAGE, () => 0x000000, true);
}

/** Klatka auta jadącego w danym kierunku. */
export function carFrame(angle: number, slope: number): number {
  const direction = Math.round((angle / (2 * Math.PI)) * DIRECTIONS);
  const pitch = slope > 0.15 ? 2 : slope < -0.15 ? 0 : 1;
  return pitch * DIRECTIONS + (((direction % DIRECTIONS) + DIRECTIONS) % DIRECTIONS);
}

type Part = 'body' | 'stripe' | 'wheel' | 'window' | 'light' | 'back';

/** Model auta z małych sześcianów: przód w stronę dodatnich x, z to wysokość. */
function carPart(x: number, y: number, z: number): Part | null {
  const wide = Math.abs(y);
  const wheel = Math.min(Math.hypot(x - 6, z - 2.2), Math.hypot(x + 6, z - 2.2)) < 2.8;
  if (wheel && wide > 4 && wide < 6.5) return 'wheel';
  if (x > -10 && x < 10 && wide < 5 && z > 1.5 && z < 5) {
    if (x > 9 && wide > 2.5 && z > 3) return 'light';
    if (x < -9 && wide > 2.5 && z > 3) return 'back';
    return wide < 1.2 ? 'stripe' : 'body';
  }
  if (x > -6 && x < 3 && wide < 4 && z >= 5 && z < 8.5) {
    if (z >= 7.5) return wide < 1.2 ? 'stripe' : 'body';
    return 'window';
  }
  // Tylny spojler.
  if (x > -10.5 && x < -8 && wide < 5.5 && z >= 6.5 && z < 7.8) return 'body';
  if (x > -10 && x < -8.5 && wide > 3 && wide < 4 && z >= 5 && z < 6.5) return 'wheel';
  return null;
}

function carColor(part: Part, color: number): number {
  return { body: color, stripe: 0xf1e3c2, wheel: 0x1c1816, window: 0x2d4a5a, light: 0xfff2b0, back: 0x8f1c14 }[part];
}

function drawCar(scene: Phaser.Scene, name: string, colorOf: (part: Part) => number, flat = false): void {
  const DETAIL = 0.5;
  const voxels: { x: number; y: number; z: number; color: number; top: boolean }[] = [];
  for (let x = -11; x <= 11; x += DETAIL) {
    for (let y = -7; y <= 7; y += DETAIL) {
      for (let z = 0; z <= 9; z += DETAIL) {
        const part = carPart(x, y, z);
        if (part) voxels.push({ x, y, z, color: colorOf(part), top: !carPart(x, y, z + DETAIL) });
      }
    }
  }

  const columns = DIRECTIONS;
  const width = columns * CAR_FRAME;
  const canvas = scene.textures.createCanvas(name, width, PITCHES.length * CAR_FRAME)!;
  const image = canvas.context.createImageData(width, PITCHES.length * CAR_FRAME);
  const pixels = new Uint32Array(image.data.buffer);
  const depths = new Float32Array(pixels.length).fill(-Infinity);
  PITCHES.forEach((pitch, row) => {
    for (let direction = 0; direction < DIRECTIONS; direction++) {
      const angle = (direction / DIRECTIONS) * 2 * Math.PI;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      for (const { x, y, z, color, top } of voxels) {
        const forward = x * Math.cos(pitch) - z * Math.sin(pitch);
        const up = flat ? 0 : z * Math.cos(pitch) + x * Math.sin(pitch);
        const px = forward * cos - y * sin;
        const py = forward * sin + y * cos;
        const column = Math.round(CAR_FRAME / 2 + px);
        const line = Math.round(CAR_FRAME / 2 + (py - up) * VIEW);
        const i = (row * CAR_FRAME + line) * width + direction * CAR_FRAME + column;
        const depth = py + up;
        if (depth <= depths[i]!) continue;
        depths[i] = depth;
        pixels[i] = shade(color, top ? 1 : 0.66);
      }
    }
  });
  canvas.context.putImageData(image, 0, 0);
  canvas.setFilter(Phaser.Textures.FilterMode.NEAREST);
  canvas.refresh();
  for (let i = 0; i < PITCHES.length * DIRECTIONS; i++) {
    canvas.add(i, 0, (i % columns) * CAR_FRAME, Math.floor(i / columns) * CAR_FRAME, CAR_FRAME, CAR_FRAME);
  }
}

/** Kolor w układzie ImageData, rozjaśniony lub przyciemniony. */
function shade(color: number, light: number): number {
  const part = (shift: number) => Math.min(255, Math.round(((color >> shift) & 255) * light));
  return ((255 << 24) | (part(0) << 16) | (part(8) << 8) | part(16)) >>> 0;
}

/** Stała „losowość”: ten sam punkt zawsze wygląda tak samo. */
function noise(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
