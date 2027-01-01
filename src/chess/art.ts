import type * as Phaser from 'phaser';
import { clamp, lightOn, Picture, ramp, shade, smoothstep, type Ramp } from '../race/paint';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

const IVORY = ramp(0x4a3040, 0xa07c74, 0xe4c8a4, 0xfff0d4, 0xffffff);
const EBONY = ramp(0x030306, 0x12121c, 0x2c2c3e, 0x74789c, 0xf4f6ff);

/** Obrys figury toczonej: wysokość od podstawy i promień, w częściach wysokości króla. */
type Profile = readonly (readonly [height: number, radius: number])[];

/** Wspólna podstawa z dwoma wałkami. */
const base = (radius: number): Profile => [[0, radius * 0.94], [0.03, radius], [0.07, radius], [0.1, radius * 0.9], [0.115, radius * 0.8], [0.13, radius * 0.84], [0.16, radius * 0.8]];
/** Kula albo jajo jako kawałek obrysu. */
const bulb = (middle: number, half: number, radius: number, from = -1, to = 1): Profile =>
  Array.from({ length: 17 }, (_, i) => {
    const t = from + ((to - from) * i) / 16;
    return [middle + half * t, radius * Math.sqrt(Math.max(0, 1 - t * t))] as const;
  });

const PROFILES: Record<number, Profile> = {
  [PAWN]: [...base(0.25), [0.2, 0.15], [0.28, 0.1], [0.4, 0.08], [0.42, 0.14], [0.45, 0.15], [0.47, 0.13], ...bulb(0.58, 0.14, 0.14, -0.72)],
  [ROOK]: [...base(0.28), [0.21, 0.19], [0.3, 0.16], [0.5, 0.145], [0.52, 0.19], [0.55, 0.2], [0.57, 0.17], [0.6, 0.2], [0.63, 0.22], [0.77, 0.22], [0.78, 0.21]],
  [BISHOP]: [...base(0.27), [0.21, 0.16], [0.32, 0.1], [0.5, 0.075], [0.52, 0.14], [0.55, 0.15], [0.57, 0.1], [0.59, 0.1], ...bulb(0.71, 0.17, 0.135, -0.68, 0.96), ...bulb(0.895, 0.035, 0.036, -0.7)],
  [QUEEN]: [...base(0.29), [0.21, 0.18], [0.32, 0.115], [0.54, 0.08], [0.56, 0.15], [0.59, 0.16], [0.61, 0.11], [0.64, 0.11], [0.72, 0.13], [0.79, 0.165], [0.86, 0.215]],
  [KING]: [...base(0.29), [0.21, 0.185], [0.32, 0.125], [0.55, 0.09], [0.57, 0.16], [0.6, 0.17], [0.62, 0.12], [0.65, 0.12], [0.74, 0.15], [0.81, 0.185], [0.83, 0.18], ...bulb(0.83, 0.065, 0.15, 0, 0.97)],
  [KNIGHT]: [...base(0.28), [0.19, 0.2], [0.21, 0]],
};

/** Głowa konia patrzącego w lewo, od karku wokół pyska do piersi. */
const HORSE: readonly (readonly [x: number, y: number])[] = [
  [0.2, 0.16], [0.225, 0.3], [0.215, 0.44], [0.18, 0.58], [0.115, 0.7], [0.05, 0.77], [0.035, 0.86], [-0.02, 0.785], [-0.075, 0.76], [-0.12, 0.7],
  [-0.17, 0.61], [-0.235, 0.52], [-0.245, 0.465], [-0.215, 0.425], [-0.165, 0.42], [-0.12, 0.455], [-0.06, 0.47], [-0.02, 0.475], [-0.07, 0.4], [-0.135, 0.3], [-0.165, 0.22], [-0.17, 0.16],
];
const CURVE = smoothCurve(HORSE);

/** Zamknięta krzywa przez wszystkie punkty. Czubek ucha zostaje ostry, bo ma blisko sąsiadów. */
function smoothCurve(points: typeof HORSE): [number, number][] {
  const at = (i: number) => points[(i + points.length) % points.length]!;
  return points.flatMap((_, i) =>
    Array.from({ length: 5 }, (_, s): [number, number] => {
      const t = s / 5;
      const along = (c: 0 | 1) => {
        const [a, b, d, e] = [at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c]];
        return b + (t / 2) * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
      };
      return [along(0), along(1)];
    }),
  );
}

/** Odległość od brzegu głowy konia, w środku dodatnia. */
function measureHorse(x: number, y: number): number {
  let isIn = false;
  let nearest = Infinity;
  for (let i = 0, j = CURVE.length - 1; i < CURVE.length; j = i++) {
    const [[ax, ay], [bx, by]] = [CURVE[i]!, CURVE[j]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) isIn = !isIn;
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    nearest = Math.min(nearest, (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2);
  }
  return Math.sqrt(nearest) * (isIn ? 1 : -1);
}

/** Gęstość siatek policzonych z góry, bo figury malują się na telefonie przy wejściu do gry. */
const GRID = 256;
const HORSE_WIDTH = 140;
const HORSE_LEFT = -70;
let horseGrid: Float32Array | null = null;

function insideHorse(x: number, y: number): number {
  horseGrid ??= Float32Array.from({ length: HORSE_WIDTH * GRID }, (_, i) => measureHorse(((i % HORSE_WIDTH) + HORSE_LEFT) / GRID, Math.floor(i / HORSE_WIDTH) / GRID));
  const [gx, gy] = [x * GRID - HORSE_LEFT, y * GRID];
  const [left, low] = [Math.floor(gx), Math.floor(gy)];
  if (left < 0 || low < 0 || left >= HORSE_WIDTH - 1 || low >= GRID - 1) return -1;
  const [u, v, at] = [gx - left, gy - low, low * HORSE_WIDTH + left];
  return (horseGrid[at]! * (1 - u) + horseGrid[at + 1]! * u) * (1 - v) + (horseGrid[at + HORSE_WIDTH]! * (1 - u) + horseGrid[at + HORSE_WIDTH + 1]! * u) * v;
}

const radii = new Map<Profile, Float32Array>();

function radiusAt(profile: Profile, height: number): number {
  const top = profile[profile.length - 1]![0];
  if (height < 0 || height > top) return -1;
  let grid = radii.get(profile);
  if (!grid) {
    grid = Float32Array.from({ length: GRID * 2 + 1 }, (_, i) => measureRadius(profile, (i / (GRID * 2)) * top));
    radii.set(profile, grid);
  }
  return grid[Math.round((height / top) * GRID * 2)]!;
}

function measureRadius(profile: Profile, height: number): number {
  let i = 1;
  while (i < profile.length - 1 && profile[i]![0] < height) i++;
  const [[low, from], [high, to]] = [profile[i - 1]!, profile[i]!];
  return high > low ? from + ((to - from) * clamp((height - low) / (high - low))) : to;
}

/** Patrzymy trochę z góry, więc poziome wałki wyginają się w dół. */
const TILT = 0.2;

/** Jasność figury w punkcie albo null, gdy tam jej nie ma. Środek podstawy to (0, 0), a y rośnie w górę. */
function lightAt(kind: number, x: number, y: number): number | null {
  if (Math.abs(x) > 0.31 || y > 1.03) return null;
  const profile = PROFILES[kind]!;
  if (kind === KNIGHT) {
    const horse = horseLight(x, y);
    if (horse !== null) return horse;
  }
  if (kind === KING) {
    const isCross = (Math.abs(x) < 0.027 && y > 0.86 && y < 1.02) || (Math.abs(x) < 0.066 && Math.abs(y - 0.96) < 0.026);
    if (isCross) return 0.68 - x * 2.4 + (y - 0.95) * 1.2;
  }
  if (kind === QUEEN) {
    // Zęby korony z kulkami i jedna większa na środku.
    for (const [cx, cy, size] of [[0, 0.9, 0.044], [-0.205, 0.876, 0.034], [0.205, 0.876, 0.034], [-0.108, 0.872, 0.034], [0.108, 0.872, 0.034]] as const) {
      const [dx, dy] = [(x - cx) / size, (y - cy) / size];
      const inside = 1 - dx * dx - dy * dy;
      if (inside > 0) return shine(lightOn(dx, -dy, Math.sqrt(inside)));
    }
    // Trójkątne zęby pod kulkami.
    const near = Math.min(Math.abs(x), Math.abs(Math.abs(x) - 0.108), Math.abs(Math.abs(x) - 0.205));
    if (y > 0.77 && y > 0.86 - near * 1.7) return null;
    if (y > 0.77 && Math.abs(x) < 0.215) return shine(lightOn(x / 0.215, 0.3, Math.sqrt(1 - (x / 0.215) ** 2)));
  }
  let height = y;
  let radius = 0;
  for (let i = 0; i < 4; i++) {
    radius = radiusAt(profile, clamp(height, 0, 1));
    height = y + TILT * Math.sqrt(Math.max(0, radius * radius - x * x));
  }
  radius = radiusAt(profile, height);
  if (radius <= 0 || Math.abs(x) > radius) return null;
  const turn = x / radius;
  if (kind === ROOK && height > 0.705) {
    // Blanki: cztery zęby widoczne od przodu.
    const notch = Math.abs(((Math.asin(turn) / Math.PI + 0.5) * 4) % 1 - 0.5);
    if (notch > 0.3) return height > 0.74 ? null : 0.12;
  }
  const slope = clamp((radiusAt(profile, Math.min(height + 0.012, 1)) - radiusAt(profile, Math.max(0, height - 0.012))) / 0.024, -3, 3);
  let light = shine(lightOn(turn, slope, Math.sqrt(1 - turn * turn)));
  // Odbite światło z prawej oddziela ciemną figurę od tła.
  light += smoothstep(0.7, 1, turn) * 0.16;
  if (kind === BISHOP && Math.abs(x * 0.8 - (height - 0.74) * 0.75 + 0.01) < 0.012 && x > -0.02 && height < 0.85 && height > 0.7) light *= 0.25;
  return light;
}

const shine = (light: number): number => 0.14 + light * 0.6 + light ** 16 * 0.26;

function horseLight(x: number, y: number): number | null {
  const depth = insideHorse(x, y);
  if (depth <= 0) return null;
  const E = 0.006;
  const ROUND = 0.1;
  const heightAt = (d: number) => Math.sqrt(1 - (1 - clamp(d / ROUND)) ** 2) * ROUND;
  const nx = (heightAt(insideHorse(x - E, y)) - heightAt(insideHorse(x + E, y))) / (2 * E);
  const ny = (heightAt(insideHorse(x, y + E)) - heightAt(insideHorse(x, y - E))) / (2 * E);
  let light = shine(lightOn(nx, ny, 1)) - 0.04;
  // Grzywa w pasmach wzdłuż karku.
  const mane = x - (0.2 - Math.max(0, y - 0.36) * 0.5 - 0.075);
  if (mane > 0 && y > 0.22 && y < 0.72) light += Math.sin((y * 1.1 + x * 0.9) * 62) * 0.12 * smoothstep(0, 0.03, mane) - smoothstep(0.016, 0, mane) * 0.1;
  const eye = Math.hypot(x + 0.065, (y - 0.655) * 1.25);
  if (eye < 0.026) light = eye < 0.011 ? 0.95 : 0.04;
  if (Math.hypot(x + 0.212, (y - 0.49) * 1.4) < 0.013) light = 0.06;
  // Kreska pyska i policzek.
  if (Math.abs(y - 0.462 - (x + 0.2) * 0.25) < 0.006 && x < -0.13) light *= 0.45;
  if (Math.abs(Math.hypot(x - 0.005, y - 0.585) - 0.115) < 0.006 && x > -0.03 && y < 0.6) light *= 0.72;
  return light;
}

/** Tyle próbek w każdą stronę na jeden piksel. */
const SAMPLES = 3;

/** Figura z ciemnym konturem i cieniem. `tall` to wysokość króla w pikselach, a podstawa stoi na `bottom`. */
export function paintPiece(picture: Picture, kind: number, isWhite: boolean, middle: number, bottom: number, tall: number): void {
  const colors: Ramp = isWhite ? IVORY : EBONY;
  const edge = isWhite ? ([40, 20, 40] as const) : ([2, 2, 8] as const);
  const [left, top] = [Math.floor(middle - tall * 0.42), Math.floor(bottom - tall * 1.07)];
  const [width, height] = [Math.ceil(tall * 0.84), Math.ceil(tall * 1.2)];
  const covers = new Float32Array(width * height);
  const sums = new Float32Array(width * height * 3);
  for (let i = 0; i < covers.length; i++) {
    const [px, py] = [left + (i % width), top + Math.floor(i / width)];
    for (let s = 0; s < SAMPLES * SAMPLES; s++) {
      const x = (px + ((s % SAMPLES) + 0.5) / SAMPLES - middle) / tall;
      const y = (bottom - py - (Math.floor(s / SAMPLES) + 0.5) / SAMPLES) / tall;
      const light = lightAt(kind, x, y);
      if (light === null) continue;
      const color = shade(colors, light);
      covers[i]!++;
      for (let c = 0; c < 3; c++) sums[i * 3 + c]! += color[c]!;
    }
  }
  const all = SAMPLES * SAMPLES;
  // Kontur wokół figury gruby na około półtora piksela, tak samo wygładzony jak ona.
  const reach = tall / 75;
  const far = Math.ceil(reach);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const [px, py] = [left + x, top + y];
      const shadow = clamp(1.25 - Math.hypot((px - middle - tall * 0.05) / (tall * 0.3), (py - bottom + tall * 0.005) / (tall * 0.085))) * 0.8;
      if (shadow) picture.set(px, py, [4, 2, 16], Math.min(0.5, shadow));
      if (covers[i]! < all) {
        let outline = 0;
        for (let dy = -far; dy <= far; dy++) {
          for (let dx = -far; dx <= far; dx++) {
            if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
            outline = Math.max(outline, (covers[i + dy * width + dx]! / all) * clamp(reach + 0.5 - Math.hypot(dx, dy)));
          }
        }
        if (outline) picture.set(px, py, edge, outline * 0.8);
      }
      const hits = covers[i]!;
      if (hits) picture.set(px, py, [sums[i * 3]! / hits, sums[i * 3 + 1]! / hits, sums[i * 3 + 2]! / hits], hits / all);
    }
  }
}

/** Pionek jest niższy od innych, więc jest trochę powiększony, żeby dobrze go było widać na telefonie. */
const GROW = { [PAWN]: 1.12, [ROOK]: 1.08, [KNIGHT]: 1.08 } as Record<number, number>;

export function pieceTexture(scene: Phaser.Scene, piece: number, size: number): string {
  const name = `chess-${piece}-${size}`;
  if (scene.textures.exists(name)) return name;
  const kind = Math.abs(piece);
  const picture = new Picture(size, size);
  paintPiece(picture, kind, piece > 0, size / 2, size * 0.87, size * 0.81 * (GROW[kind] ?? 1));
  picture.addTo(scene, name);
  return name;
}
