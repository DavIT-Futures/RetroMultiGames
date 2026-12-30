/**
 * Scena z ekranu startowego, liczona metodą śledzenia promieni, jak rendery z czasów Amigi, tylko w wyższej rozdzielczości.
 * Jednostki są takie jak na trasie: auto ma około 22. Oś x biegnie w prawo, y w głąb, a z w górę.
 */
import { noise, random, smoothstep, clamp } from '../../src/pixels';
import { carSection } from '../../src/race/carArt';
import { MODELS } from '../../src/race/garage';

type Vec = [number, number, number];
type Color = Vec;

export interface Shot {
  width: number;
  height: number;
  /** Punkt zbiegu i ogniskowa w pikselach. */
  centerX: number;
  horizon: number;
  focal: number;
  eye: number;
}

const mix = (a: Color, b: Color, part: number): Color => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
/** Barwa w jasności liniowej, bo światło dodaje się liniowo. */
const hex = (color: number): Color => [16, 8, 0].map((shift) => (((color >> shift) & 255) / 255) ** 2.2) as Color;
const unit = ([x, y, z]: Vec): Vec => {
  const size = Math.hypot(x, y, z);
  return [x / size, y / size, z / size];
};
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const SUN = unit([-0.62, -0.42, 0.66]);
const SUNLIGHT: Color = [2.5, 2.25, 1.85];
const SKYLIGHT: Color = [0.42, 0.56, 0.86];
const fbm = (x: number, y: number): number => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.15 + noise(x * 8.9 + 1, y * 8.9) * 0.08;

// --- Droga i teren ---

const HERO: [number, number] = [0, 54];
const HALF = 19;
const CURB = 2.6;

const roadX = (y: number): number => 4 + 34 * Math.sin((y - 74) / 72) * smoothstep(40, 200, y) - 40 * smoothstep(250, 520, y);
const roadZ = (y: number): number => 11 * smoothstep(130, 330, y) + 24 * smoothstep(300, 620, y);
const slopeAt = (y: number): number => (roadX(y + 0.5) - roadX(y - 0.5));
/** Droga przebyta wzdłuż jezdni, do pasów i krawężników. */
const LENGTHS = (() => {
  const all = new Float32Array(1200);
  for (let y = 1; y < all.length; y++) all[y] = all[y - 1]! + Math.hypot(1, slopeAt(y));
  return all;
})();
const lengthAt = (y: number): number => {
  const at = clamp(y, 0, 1198);
  const from = Math.floor(at);
  return LENGTHS[from]! + (LENGTHS[from + 1]! - LENGTHS[from]!) * (at - from);
};
/** Odległość od osi jezdni, ze znakiem: dodatnia z prawej. */
const acrossRoad = (x: number, y: number): number => (x - roadX(y)) / Math.hypot(1, slopeAt(y));

function ground(x: number, y: number): number {
  const away = Math.abs(x - roadX(y));
  const wild = smoothstep(HALF + 6, HALF + 90, away);
  return roadZ(y) + wild * (noise(x / 70 + 3, y / 90) * 26 - 7) + smoothstep(HALF + 3, HALF + 22, away) * (noise(x / 22, y / 26) - 0.4) * 3.4;
}

// --- Drzewa ---

interface Leafy { x: number; y: number; z: number; size: number; kind: 0 | 1; seed: number }
const TREES: Leafy[] = [];
for (let i = 0; i < 1500 && TREES.length < 230; i++) {
  const y = 105 + random(i, 1) ** 1.3 * 640;
  const x = (random(i, 2) - 0.5) * (150 + y * 1.5);
  const away = Math.abs(acrossRoad(x, y));
  if (away < HALF + 11 || noise(x / 60, y / 60 + 40) < 0.4) continue;
  // Bliżej kamery drzewa nie mogą zasłaniać drogi w oddali.
  if (y < 180 && away < HALF + 26) continue;
  TREES.push({ x, y, z: ground(x, y), size: 7.5 + random(i, 3) * 5, kind: random(i, 4) > 0.42 ? 0 : 1, seed: i });
}
TREES.sort((a, b) => a.y - b.y);
/** Korona liściastego drzewa z kilkunastu kul. */
const CROWN: [number, number, number, number][] = Array.from({ length: 15 }, (_, i) => {
  const angle = i * 2.4;
  const up = 1 - ((i + 0.5) / 15) * 1.7;
  const wide = Math.sqrt(Math.max(0, 1 - up * up)) * 0.62;
  return [Math.cos(angle) * wide, Math.sin(angle) * wide, up * 0.56, 0.4 + random(i, 9) * 0.12];
});

function sphere(from: Vec, way: Vec, x: number, y: number, z: number, radius: number): number {
  const [ox, oy, oz] = [from[0] - x, from[1] - y, from[2] - z];
  const b = ox * way[0] + oy * way[1] + oz * way[2];
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const d = b * b - c;
  if (d < 0) return Infinity;
  const near = -b - Math.sqrt(d);
  return near > 0.001 ? near : Infinity;
}

interface Hit { t: number; normal: Vec; color: Color; shine: number; mirror: number }

function hitTree(tree: Leafy, from: Vec, way: Vec, limit: number): Hit | null {
  const { x, y, z, size, kind, seed } = tree;
  const middle = z + size * 1.35;
  if (sphere(from, way, x, y, middle, size * 1.5) === Infinity) return null;
  let best = limit;
  let normal: Vec | null = null;
  let color: Color = [0, 0, 0];
  if (kind === 0) {
    const [cz, turn] = [z + size * 1.62, random(seed, 5) * 6.28];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (const [bx, by, bz, radius] of CROWN) {
      const [sx, sy, sz] = [x + (bx * cos - by * sin) * size, y + (bx * sin + by * cos) * size, cz + bz * size];
      const t = sphere(from, way, sx, sy, sz, radius * size);
      if (t >= best) continue;
      best = t;
      const at: Vec = [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
      const leaves = 5.5;
      const bump = (o: number) => (noise(at[0] * leaves * 0.5 + o, (at[1] * 0.7 + at[2]) * leaves * 0.5 + o * 3) - 0.5) * 1.5;
      normal = unit([(at[0] - sx) / radius / size + bump(1), (at[1] - sy) / radius / size + bump(11), (at[2] - sz) / radius / size + bump(23)]);
      const tone = random(seed, 6);
      const depth = clamp((at[2] - z - size * 0.8) / size / 1.6);
      color = mix(mix(hex(0x1c5a1c), hex(0x2f7a22), tone), mix(hex(0x5fa830), hex(0x8cbc3c), tone), depth * 0.8 + bump(5) * 0.2);
    }
  } else {
    // Świerk z czterech stożków, trafiany krokami, bo dokładny wzór nie jest tu wart zachodu.
    const near = sphere(from, way, x, y, middle, size * 1.5);
    for (let t = near; t < Math.min(best, near + size * 3); t += size * 0.035) {
      const [px, py, pz] = [from[0] + way[0] * t - x, from[1] + way[1] * t - y, (from[2] + way[2] * t - z) / size];
      if (pz < 0.35 || pz > 2.8) continue;
      const tier = ((2.8 - pz) * 1.7) % 1;
      const radius = size * ((2.8 - pz) * 0.2 + tier * 0.17) * (0.86 + noise(Math.atan2(py, px) * 5 + seed, pz * 7) * 0.28);
      if (Math.hypot(px, py) > radius) continue;
      best = t;
      const bump = (noise(px * 3, pz * size * 3) - 0.5) * 1.3;
      normal = unit([px / radius + bump, py / radius - bump * 0.5, 0.55 - tier * 0.7 + bump]);
      color = mix(hex(0x164a30), hex(0x3f8a48), clamp(tier * 0.8 + bump * 0.3));
      break;
    }
  }
  // Pień.
  const [ox, oy] = [from[0] - x, from[1] - y];
  const [a, b, c] = [way[0] ** 2 + way[1] ** 2, ox * way[0] + oy * way[1], ox * ox + oy * oy - (size * 0.11) ** 2];
  const d = b * b - a * c;
  if (d > 0) {
    const t = (-b - Math.sqrt(d)) / a;
    const pz = from[2] + way[2] * t - z;
    if (t > 0 && t < best && pz > -1 && pz < size * 1.2) {
      best = t;
      normal = unit([ox + way[0] * t, oy + way[1] * t, 0]);
      color = hex(0x6b4326);
    }
  }
  return normal && { t: best, normal, color, shine: 0, mirror: 0 };
}

// --- Auta ---

const CELL = 0.06;
const SIZE = { x: 28, y: 17, z: 14 };
export const GRID = { x: Math.ceil(SIZE.x / CELL), y: Math.ceil(SIZE.y / CELL), z: Math.ceil(SIZE.z / CELL) };
export const GRID_CELLS = GRID.x * GRID.y * GRID.z;
const PARTS = ['body', 'accent', 'glass', 'tyre', 'rim', 'dark', 'chrome', 'lamp', 'tail', 'skin'];
const find = (id: string) => MODELS.find((model) => model.id === id)!;

/** Auto na scenie: miejsce, kierunek jazdy i przechył. */
interface Placed { model: ReturnType<typeof find>; x: number; y: number; z: number; ahead: [number, number]; roll: number; grid: number }
/** Kierunek do kamery wzdłuż drogi. */
const along = (y: number, turn = 0): [number, number] => {
  const angle = Math.atan2(-1, -slopeAt(y)) + turn;
  return [Math.cos(angle), Math.sin(angle)];
};
export const GRID_MODELS = ['arrow', 'burr', 'spark'];
const CARS: Placed[] = [
  { model: find('arrow'), x: HERO[0], y: HERO[1], z: 0, ahead: [Math.cos(-0.86), Math.sin(-0.86)], roll: 0.05, grid: 0 },
  { model: find('burr'), x: roadX(176) - 6, y: 176, z: roadZ(176), ahead: along(176, 0.32), roll: 0.03, grid: 1 },
  { model: find('spark'), x: roadX(222) + 7, y: 222, z: roadZ(222), ahead: along(222, 0.12), roll: 0, grid: 2 },
];

export function carve(id: string, into: Uint8Array): void {
  const model = find(id);
  for (let i = 0; i < GRID.x; i++) {
    const cut = carSection(model, (i + 0.5) * CELL - SIZE.x / 2);
    for (let j = 0; j < GRID.y; j++) {
      const y = (j + 0.5) * CELL - SIZE.y / 2;
      for (let k = 0; k < GRID.z; k++) {
        const part = cut(y, (k + 0.5) * CELL);
        if (part) into[(i * GRID.y + j) * GRID.z + k] = PARTS.indexOf(part) + 1;
      }
    }
  }
}

let grids: Uint8Array[] = [];
export const useGrids = (all: Uint8Array[]): void => void (grids = all);
const cellAt = (grid: Uint8Array, x: number, y: number, z: number): number => {
  const [i, j, k] = [Math.floor((x + SIZE.x / 2) / CELL), Math.floor((y + SIZE.y / 2) / CELL), Math.floor(z / CELL)];
  if (i < 0 || j < 0 || k < 0 || i >= GRID.x || j >= GRID.y || k >= GRID.z) return 0;
  return grid[(i * GRID.y + j) * GRID.z + k]!;
};

/** Punkty w kuli, z których liczy się kierunek powierzchni. Im większa kula, tym bardziej zaokrąglone krawędzie. */
const BALL: Vec[] = [];
for (let i = 0; BALL.length < 260; i++) {
  const point: Vec = [random(i, 71) * 2 - 1, random(i, 72) * 2 - 1, random(i, 73) * 2 - 1];
  if (Math.hypot(...point) < 1) BALL.push(point);
}
const ROUND = 0.62;
const SOFT = 0.17;
const SOFT_POINTS = 120;

const toCar = ({ ahead: [ax, ay], roll }: Placed, [x, y, z]: Vec): Vec => {
  const right = x * ay - y * ax;
  return [x * ax + y * ay, right * Math.cos(roll) + z * Math.sin(roll), z * Math.cos(roll) - right * Math.sin(roll)];
};
const fromCar = ({ ahead: [ax, ay], roll }: Placed, [x, y, z]: Vec): Vec => {
  const right = y * Math.cos(roll) - z * Math.sin(roll);
  return [x * ax + right * ay, x * ay - right * ax, z * Math.cos(roll) + y * Math.sin(roll)];
};

/** Odcinek promienia wewnątrz pudełka auta. */
function insideBox(from: Vec, way: Vec): [number, number] | null {
  let [near, far] = [0, Infinity];
  const limits = [[-SIZE.x / 2, SIZE.x / 2], [-SIZE.y / 2, SIZE.y / 2], [0, SIZE.z]] as const;
  for (let c = 0; c < 3; c++) {
    const [a, b] = [(limits[c]![0] - from[c]!) / way[c]!, (limits[c]![1] - from[c]!) / way[c]!];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near < far ? [near, far] : null;
}

function marchCar(car: Placed, from: Vec, way: Vec, step: number): { t: number; part: number; at: Vec; way: Vec } | null {
  const start = toCar(car, [from[0] - car.x, from[1] - car.y, from[2] - car.z]);
  const heading = toCar(car, way);
  const range = insideBox(start, heading);
  if (!range) return null;
  const grid = grids[car.grid]!;
  const at = (t: number): Vec => [start[0] + heading[0] * t, start[1] + heading[1] * t, start[2] + heading[2] * t];
  for (let t = range[0]; t < range[1]; t += step) {
    if (!cellAt(grid, ...at(t))) continue;
    let [low, high] = [t - step, t];
    for (let i = 0; i < 5; i++) {
      const half = (low + high) / 2;
      if (cellAt(grid, ...at(half))) high = half;
      else low = half;
    }
    return { t: high, part: cellAt(grid, ...at(high)), at: at(high), way: heading };
  }
  return null;
}

/** Przesuwa trafienie tam, gdzie mała kula jest w połowie wypełniona autem. Dzięki temu nie widać schodków siatki. */
function smoothHit(grid: Uint8Array, hit: { t: number; at: Vec; way: Vec }): void {
  const move = (by: number): Vec => [hit.at[0] + hit.way[0] * by, hit.at[1] + hit.way[1] * by, hit.at[2] + hit.way[2] * by];
  const isInside = ([x, y, z]: Vec): boolean => {
    let full = 0;
    for (let i = 0; i < SOFT_POINTS; i++) {
      const [bx, by, bz] = BALL[i]!;
      if (cellAt(grid, x + bx * SOFT, y + by * SOFT, Math.max(0.01, z + bz * SOFT))) full++;
    }
    return full * 2 > SOFT_POINTS;
  };
  let [low, high] = [-0.3, 0.4];
  if (isInside(move(low)) || !isInside(move(high))) return;
  for (let i = 0; i < 6; i++) {
    const half = (low + high) / 2;
    if (isInside(move(half))) high = half;
    else low = half;
  }
  hit.at = move(high);
  hit.t += high;
}

function hitCar(car: Placed, from: Vec, way: Vec): Hit | null {
  const hit = marchCar(car, from, way, 0.07);
  if (!hit) return null;
  const grid = grids[car.grid]!;
  smoothHit(grid, hit);
  let [nx, ny, nz] = [0, 0, 0];
  for (const [x, y, z] of BALL) {
    if (cellAt(grid, hit.at[0] + x * ROUND, hit.at[1] + y * ROUND, Math.max(0.01, hit.at[2] + z * ROUND))) continue;
    nx += x;
    ny += y;
    nz += z;
  }
  if (!nx && !ny && !nz) nz = 1;
  const out = unit([nx, ny, nz]);
  const normal = fromCar(car, out);
  const { model } = car;
  const looks: Record<string, [number, number, number]> = {
    body: [model.color, 0.55, 0.05],
    accent: [model.accent, 0.45, 0.04],
    glass: [0x0c1c30, 0.9, 0.16],
    tyre: [0x15151a, 0.06, 0.01],
    rim: [0x7c8090, 0.6, 0.3],
    dark: [0x14141c, 0.15, 0.02],
    chrome: [0xc8ccd8, 0.9, 0.55],
    lamp: [0xfff2c0, 0.8, 0.12],
    tail: [0xe02028, 0.5, 0.06],
    skin: [0xd89868, 0.1, 0.01],
  };
  // Barwa jest średnią z małego kółka na powierzchni, więc brzegi pasów nie mają schodków.
  const sum = [0, 0, 0, 0, 0];
  let count = 0;
  const take = (part: number): void => {
    const [color, shine, mirror] = looks[PARTS[part - 1]!]!;
    [...hex(color), shine, mirror].forEach((value, i) => (sum[i]! += value));
    count++;
  };
  take(hit.part);
  for (const point of BALL.slice(0, 48)) {
    const lift = dot(point, out);
    const [x, y, z] = [0, 1, 2].map((c) => hit.at[c]! + (point[c]! - lift * out[c]!) * SOFT - out[c]! * CELL * 0.7) as Vec;
    const part = cellAt(grid, x, y, Math.max(0.01, z));
    if (part) take(part);
  }
  const [r, g, b, shine, mirror] = sum.map((value) => value / count) as [number, number, number, number, number];
  return { t: hit.t, normal, color: [r, g, b], shine, mirror };
}

// --- Dym spod kół ---

interface Puff { x: number; y: number; z: number; radius: number; thick: number }
const PUFFS: Puff[] = [];
{
  const [ax, ay] = CARS[0]!.ahead;
  for (let i = 0; i < 64; i++) {
    const age = random(i, 41) ** 1.1;
    const side = i % 2 ? 5 : -5;
    const radius = 1.6 + age * 5.4;
    // Kłęby zostają na śladzie, więc odchodzą w głąb drogi, a nie prosto za auto.
    const back = 7.5 + age * 13;
    PUFFS.push({
      x: HERO[0] - ax * back + ay * side - age * age * 11 + (random(i, 42) - 0.5) * (2 + age * 8),
      y: HERO[1] - ay * back - ax * side + age * age * 22 + (random(i, 43) - 0.5) * (2 + age * 8),
      z: 0.6 + radius * 0.55 + age * 2.4 * random(i, 44),
      radius,
      thick: 0.62 * (1 - age * 0.72),
    });
  }
  PUFFS.sort((a, b) => a.y - b.y);
}

/** Dokłada dym leżący przed trafionym miejscem, od najdalszego kłębu. */
function smoke(from: Vec, way: Vec, limit: number, color: Color): Color {
  let result = color;
  for (let i = PUFFS.length - 1; i >= 0; i--) {
    const { x, y, z, radius, thick } = PUFFS[i]!;
    const [ox, oy, oz] = [x - from[0], y - from[1], z - from[2]];
    const t = ox * way[0] + oy * way[1] + oz * way[2];
    if (t > limit) continue;
    const [dx, dy, dz] = [way[0] * t - ox, way[1] * t - oy, way[2] * t - oz];
    const away = Math.hypot(dx, dy, dz) / radius;
    if (away > 1.2) continue;
    const lumps = fbm((x + dx) / 2.2 + i, (z + dz) / 2.2) - 0.5;
    const cover = smoothstep(0, 0.75, 1 - away + lumps * 1.3) * thick;
    const light = clamp(0.62 + (dz / radius) * 0.35 - (dx / radius) * 0.25 + lumps * 0.5);
    result = mix(result, mix([0.42, 0.46, 0.6], [1.15, 1.1, 1.05], light), cover);
  }
  return result;
}

// --- Światło ---

const SKY_STOPS: [number, Color][] = [
  [0, hex(0xe8f0f0)],
  [0.05, hex(0xb4dcf6)],
  [0.18, hex(0x5cacee)],
  [0.42, hex(0x2268cc)],
  [0.75, hex(0x143c98)],
];

function skyColor(way: Vec): Color {
  const up = clamp(way[2] / Math.hypot(way[0], way[1]), 0, 0.74);
  const next = SKY_STOPS.findIndex(([at]) => at > up);
  const [a, b] = [SKY_STOPS[next - 1]!, SKY_STOPS[next]!];
  return mix(a[1], b[1], (up - a[0]) / (b[0] - a[0]));
}

/** Niebo z chmurami i pasmem gór na horyzoncie. */
function sky(way: Vec): Color {
  const [side, up] = [way[0] / way[1], way[2] / way[1]];
  let color = skyColor(way);
  const density = (x: number, y: number) => {
    // Chmury kłębiaste mają płaski spód i rosną ku górze.
    const field = fbm(x * 5.2 + 2.7, y * 8.5 + 1.3) + noise(x * 2.1 + 9, y * 4.2 + 5) * 0.55;
    return field - 0.8 + smoothstep(0.03, 0.12, y) * 0.03 - smoothstep(0.3, 0.7, y) * 0.16;
  };
  const cloud = density(side, up);
  if (cloud > 0 && up > 0.02) {
    const shadow = density(side - 0.02, up + 0.022);
    const lit = clamp(0.75 - shadow * 3.4 + cloud * 0.9);
    color = mix(color, mix([0.46, 0.56, 0.78], [1.18, 1.14, 1.08], lit), smoothstep(0, 0.1, cloud) * 0.95 * smoothstep(0.02, 0.07, up));
  }
  for (const [height, scale, seed, tone, haze] of [[0.105, 3.2, 3, 0x5878a8, 0.55], [0.062, 5.5, 8, 0x4a7c84, 0.4]] as const) {
    const ridge = 0.012 + height * (noise(side * scale + seed, seed) * 0.75 + noise(side * scale * 3.1, seed + 4) * 0.27 + noise(side * scale * 11, seed) * 0.07);
    if (up > ridge) continue;
    const fold = noise(side * 34 + seed, up * 60) - noise(side * 34 + seed + 0.35, up * 60 - 0.3);
    const snow = seed === 3 && up > 0.058 + noise(side * 40, up * 50) * 0.022 ? 1 : 0;
    const rock = mix(hex(tone), hex(0xf4f8ff), snow * 0.85);
    const base: Color = [rock[0] * (1 + fold * 1.1), rock[1] * (1 + fold * 1.1), rock[2] * (1 + fold * 0.9)];
    color = mix(base, hex(0xb8d8ee), clamp(haze * (1.25 - up / height)));
  }
  return color;
}

/** Ile słońca dociera do miejsca, od 0 do 1. */
function sunAt(at: Vec, skip: Placed | null): number {
  for (const car of CARS) {
    if (Math.hypot(at[0] - car.x, at[1] - car.y) > 32) continue;
    if (marchCar(car, car === skip ? [at[0] + SUN[0] * 0.5, at[1] + SUN[1] * 0.5, at[2] + SUN[2] * 0.5] : at, SUN, 0.16)) return 0;
  }
  let light = 1;
  for (const { x, y, z, size, kind } of TREES) {
    if (Math.abs(at[0] - x) > 45 || Math.abs(at[1] - y) > 45) continue;
    const middle = z + size * (kind ? 1.3 : 1.65);
    const [ox, oy, oz] = [x - at[0], y - at[1], middle - at[2]];
    const t = ox * SUN[0] + oy * SUN[1] + oz * SUN[2];
    if (t < 0) continue;
    const away = Math.hypot(SUN[0] * t - ox, SUN[1] * t - oy, SUN[2] * t - oz) / (size * (kind ? 0.75 : 0.95));
    light = Math.min(light, smoothstep(0.75, 1.1, away + (noise(at[0] * 0.9, at[1] * 0.9) - 0.5) * 0.35));
  }
  return light;
}

function shadeHit({ normal, color, shine, mirror }: Hit, way: Vec, sun: number): Color {
  const facing = Math.max(0, dot(normal, SUN)) * sun;
  const open = 0.5 + normal[2] * 0.5;
  // Od dołu odbija się zieleń i asfalt.
  const ambient = mix([0.2, 0.24, 0.16], SKYLIGHT, open);
  const result: Color = [0, 1, 2].map((c) => color[c]! * (facing * SUNLIGHT[c]! + ambient[c]!)) as Color;
  if (!shine) return result;
  const cos = dot(normal, way);
  const back: Vec = [way[0] - 2 * cos * normal[0], way[1] - 2 * cos * normal[1], way[2] - 2 * cos * normal[2]];
  const fresnel = mirror + (1 - mirror) * (1 - clamp(-cos)) ** 5 * shine;
  const around = back[2] > 0 ? mix(hex(0xd4e8f4), skyColor([back[0], back[1], back[2] * 1.2]), smoothstep(0, 0.3, back[2])) : mix(hex(0x58604c), hex(0x24281e), clamp(-back[2] * 2));
  const glint = Math.max(0, dot(back, SUN)) * 1;
  const spark = (glint ** 220 * 9 + glint ** 28 * 0.5) * shine * sun;
  return [0, 1, 2].map((c) => result[c]! * (1 - fresnel) + around[c]! * fresnel + spark * SUNLIGHT[c]! * 0.5) as Color;
}

function groundColor(x: number, y: number, far: number): { color: Color; rough: number } {
  const across = acrossRoad(x, y);
  const wide = Math.abs(across);
  const at = lengthAt(y);
  if (wide < HALF) {
    const grain = far < 160 ? (random(Math.floor(x * 9), Math.floor(y * 9)) - 0.5) * 0.12 : 0;
    let color = mix(hex(0x4c5060), hex(0x646878), clamp(noise(x / 9, y / 14) * 0.9 + grain));
    // Ciemniejszy pas w miejscu, gdzie jeżdżą wszyscy.
    color = mix(color, hex(0x2c2e3a), Math.exp(-(((across - 3) / 7) ** 2)) * 0.45);
    // Świeże ślady opon prowadzą do głównego auta.
    if (y > HERO[1] + 2) {
      const fade = smoothstep(HERO[1] + 2, HERO[1] + 60, y);
      const middle = HERO[0] - 5.4 + (roadX(y) + 2 - HERO[0] + 5.4) * fade;
      for (const side of [-5.6, 5.2]) {
        const off = Math.abs(x - middle - side * (1 - fade * 0.1)) / 1.05;
        color = mix(color, hex(0x0e0e14), (1 - smoothstep(0.7, 1.1, off)) * 0.8 * (1 - smoothstep(90, 190, y)));
      }
    }
    const isDash = wide < 0.42 && at % 15 < 7.5;
    const isEdge = Math.abs(wide - HALF + 1.6) < 0.4;
    if (isDash || isEdge) color = mix(color, hex(0xe8ebf2), 0.86 - noise(x * 2, y * 2) * 0.25);
    return { color, rough: 0.05 };
  }
  if (wide < HALF + CURB) {
    const isRed = Math.floor(at / 6) % 2 === 0;
    return { color: mix(hex(isRed ? 0xd8202c : 0xf4f4f6), hex(0x3c3c44), noise(x * 1.3, y * 1.3) * 0.16), rough: 0 };
  }
  const patch = fbm(x / 40 + 5, y / 55);
  let color = mix(hex(0x3f8424), hex(0x86b83a), clamp(patch * 1.5 - 0.3));
  const blades = noise(x * 1.6, y * 0.7) - 0.5 + (far < 260 ? (noise(x * 5, y * 2) - 0.5) * 0.8 : 0);
  color = mix(color, blades > 0 ? hex(0xa8cc50) : hex(0x24601c), Math.abs(blades) * 0.75);
  // Koszone pasy przy trasie i przedeptany brzeg.
  if (wide < HALF + 34 && Math.floor(at / 13) % 2) color = mix(color, hex(0x9ccc4c), 0.2);
  color = mix(hex(0x9a7c4c), color, smoothstep(HALF + CURB, HALF + CURB + 2.4, wide + (noise(x / 2, y / 2) - 0.5) * 2.6));
  // Kwiaty na łące.
  const [cellX, cellY] = [Math.floor(x / 1.1), Math.floor(y / 1.6)];
  if (far < 330 && noise(x / 13, y / 17 + 9) > 0.58 && random(cellX, cellY) > 0.86) {
    color = mix(color, hex([0xfff4f0, 0xffd84c, 0xf08cc0, 0xffffff][Math.floor(random(cellY, cellX) * 4)]!), 0.75);
  }
  return { color, rough: 1 };
}

const FOG = hex(0xbcdcf0);

function trace(from: Vec, way: Vec): Color {
  // Teren: krok zależy od wysokości nad ziemią.
  let limit = Infinity;
  for (let t = 20, last = 20; t < 1000; ) {
    const [x, y, z] = [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
    if (z > 62 && way[2] > 0) break;
    const above = z - ground(x, y);
    if (above < 0) {
      let [low, high] = [last, t];
      for (let i = 0; i < 9; i++) {
        const half = (low + high) / 2;
        if (from[2] + way[2] * half < ground(from[0] + way[0] * half, from[1] + way[1] * half)) high = half;
        else low = half;
      }
      limit = high;
      break;
    }
    last = t;
    t += Math.max(0.25 + t * 0.003, above * 0.55);
  }

  let hit: Hit | null = null;
  let car: Placed | null = null;
  for (const one of CARS) {
    const found = hitCar(one, from, way);
    if (found && found.t < limit) [hit, car, limit] = [found, one, found.t];
  }
  for (const tree of TREES) {
    if (tree.y - 20 > limit) break;
    const found = hitTree(tree, from, way, limit);
    if (found && found.t < limit) [hit, car, limit] = [found, null, found.t];
  }

  let color: Color;
  if (limit === Infinity) color = sky(way);
  else {
    const at: Vec = [from[0] + way[0] * limit, from[1] + way[1] * limit, from[2] + way[2] * limit];
    if (hit) {
      const lifted: Vec = [at[0] + hit.normal[0] * 0.25, at[1] + hit.normal[1] * 0.25, at[2] + hit.normal[2] * 0.25];
      color = shadeHit(hit, way, car ? sunAt(lifted, car) : 1);
      if (car) {
        const dim = 0.55 + 0.45 * smoothstep(0, 4.5, at[2] - car.z);
        color = [color[0] * dim, color[1] * dim, color[2] * dim];
      }
    } else {
      const e = 0.6;
      const { color: base, rough } = groundColor(at[0], at[1], limit);
      const bump = rough * (noise(at[0] * 1.1, at[1] * 0.8) - 0.5) * 0.5;
      const normal = unit([(ground(at[0] - e, at[1]) - ground(at[0] + e, at[1])) / (2 * e) + bump, (ground(at[0], at[1] - e) - ground(at[0], at[1] + e)) / (2 * e) + bump, 1]);
      color = shadeHit({ t: limit, normal, color: base, shine: 0, mirror: 0 }, way, sunAt([at[0], at[1], at[2] + 0.02], null));
      // Pod autem jest ciemniej także poza właściwym cieniem.
      for (const one of CARS) {
        const [dx, dy] = toCar(one, [at[0] - one.x, at[1] - one.y, 0]);
        const under = Math.hypot(Math.max(0, Math.abs(dx) - 9), Math.max(0, Math.abs(dy) - 4));
        const dim = 0.35 + 0.65 * smoothstep(0, 4.5, under);
        color = [color[0] * dim, color[1] * dim, color[2] * dim];
      }
    }
    color = mix(color, FOG, clamp((limit - 130) / 900) ** 0.9 * 0.8);
  }
  return smoke(from, way, limit, color);
}

/** Ściska jasne barwy jak film i wraca do zwykłej jasności ekranu. */
const film = (value: number): number => {
  const x = value * 0.86;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) ** (1 / 2.2) * 255;
};

/** Promienie na bok jednego piksela. */
export function renderRow(shot: Shot, row: number, samples: number): Uint8Array {
  const line = new Uint8Array(shot.width * 3);
  for (let px = 0; px < shot.width; px++) {
    const sum: Color = [0, 0, 0];
    for (let s = 0; s < samples * samples; s++) {
      const [sx, sy] = [px + ((s % samples) + 0.5) / samples, row + (Math.floor(s / samples) + 0.5) / samples];
      const way = unit([(sx - shot.centerX) / shot.focal, 1, (shot.horizon - sy) / shot.focal]);
      const color = trace([0, 0, shot.eye], way);
      // Średnia już po ściśnięciu, żeby jasne krawędzie też były gładkie.
      for (let c = 0; c < 3; c++) sum[c]! += film(color[c]!);
    }
    for (let c = 0; c < 3; c++) line[px * 3 + c] = sum[c]! / samples / samples + (random(px, row * 3 + c) - 0.5);
  }
  return line;
}

export const SHOTS: Record<string, Shot> = {
  // Kadry są dosunięte do dołu: na niższych ekranach znika niebo.
  pion: { width: 1440, height: 2400, centerX: 720, horizon: 1030, focal: 1960, eye: 15 },
  poziom: { width: 2400, height: 1350, centerX: 1510, horizon: 455, focal: 1960, eye: 12.5 },
};
