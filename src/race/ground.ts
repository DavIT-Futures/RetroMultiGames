import type * as Phaser from 'phaser';
import { dither, noise, Picture, random, shade, smoothstep, toRgb, type Ramp } from '../pixels';
import { bakeTexture, drawFan, growProps, patchAt, SCENERY, TILE, type Prop, type Scenery } from './scenery';
import { FENCE, heightAt, ROAD, type Course } from './tracks';
import { DETAIL, flatY, imageSize, screenY, VIEW, viewHeight } from './view';

export const GROUND_IMAGE = 'race-ground';
const CURB = 4.5;
/** Tak daleko od drogi teren zna jeszcze swoje miejsce na trasie. */
const REACH = 96;
const BLACK = toRgb(0x0b0814);

let painted: string | null = null;

export const isGroundReady = (scene: Phaser.Scene, id: string): boolean => painted === id && scene.textures.exists(GROUND_IMAGE);

/**
 * Maluje całą trasę na jednym obrazku. Robi to po kawałku i oddaje postęp od 0 do 1, żeby ekran ładowania żył.
 * W pamięci zostaje tylko ostatnia trasa.
 */
export function* paintGround(scene: Phaser.Scene, course: Course): Generator<number> {
  const { track, samples, banks, length } = course;
  const { width, height } = track;
  const scenery = SCENERY[track.id];
  const picture = new Picture(imageSize(width), imageSize(viewHeight(height)));

  const nearest = findNearest(course);
  yield 0.1;
  const groundTile = bakeTexture(scenery.groundTexture);
  const roadTile = bakeTexture(scenery.roadTexture);
  yield 0.15;

  /** Najbliższe miejsce trasy albo null z dala od niej. */
  const place = { along: 0, side: 0 };
  const placeAt = (x: number, y: number): typeof place | null => {
    const column = Math.max(0, Math.min(width - 1, Math.round(x)));
    const row = Math.max(0, Math.min(height - 1, Math.round(y)));
    const s = nearest[row * width + column]!;
    if (s < 0) return null;
    // Dokładniejsze miejsce między punktami trasy.
    let best = s;
    let ahead = 0;
    for (let i = s - 2; i <= s + 2; i++) {
      const sample = samples[(i + samples.length) % samples.length]!;
      const part = (x - sample.x) * sample.dx + (y - sample.y) * sample.dy;
      if (i > s - 2 && Math.abs(part) >= Math.abs(ahead)) continue;
      [best, ahead] = [(i + samples.length) % samples.length, part];
    }
    const { x: sx, y: sy, dx, dy } = samples[best]!;
    place.along = ((best * length) / samples.length + ahead + length) % length;
    place.side = (y - sy) * dx - (x - sx) * dy;
    return place;
  };
  const land = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (nearest[y * width + x]! < 0) continue;
      const at = placeAt(x, y)!;
      land[y * width + x] = heightAt(course, at);
    }
  }
  // Rozmycie wygładza zbocza tam, gdzie odcinki trasy stykają się pod kątem.
  smoothLand(land, width, height, 1);
  smoothLand(land, width, height, width);
  const landAt = (x: number, y: number): number => {
    if (y < 0 || y >= height - 1 || x >= width - 1) return 0;
    const [left, top] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - left, y - top];
    const i = top * width + left;
    return (land[i]! * (1 - u) + land[i + 1]! * u) * (1 - v) + (land[i + width]! * (1 - u) + land[i + width + 1]! * u) * v;
  };
  yield 0.2;

  const pools = scenery.pool ? findPools(nearest, width, height) : [];
  const poolAt = (x: number, y: number): number => {
    let depth = -1;
    for (const { x: px, y: py, radius } of pools) {
      if (Math.abs(x - px) > radius * 1.3 || Math.abs(y - py) > radius * 1.3) continue;
      depth = Math.max(depth, 1 - Math.hypot(x - px, y - py) / radius + (noise(x / 16, y / 16) - 0.5) * 0.5);
    }
    return depth;
  };

  const bankAt = (along: number) => banks[Math.floor((along / length) * samples.length) % samples.length]!;

  for (let row = 0; row < picture.height; row++) {
    const flat = flatY((row + 0.5) / DETAIL);
    for (let column = 0; column < picture.width; column++) {
      const x = (column + 0.5) / DETAIL;
      let y = flat;
      let z = 0;
      // Garb przesuwa punkt w górę ekranu, więc szuka miejsca, które naprawdę widać w tym pikselu.
      for (let i = 0; i < 18; i++) {
        const next = landAt(x, flat + z);
        if (Math.abs(next - z) < 0.05) break;
        z = next;
      }
      y = flat + z;
      // Zbocza zwrócone w lewo i w głąb ekranu są jasne, a przeciwne ciemne.
      const slope = z > 0.05 ? Math.max(-0.34, Math.min(0.28, (landAt(x + 2, y) - z + landAt(x, y + 2) - z) * 0.36)) : 0;
      const at = y >= 0 ? placeAt(x, y) : null;
      const away = at ? Math.abs(at.side) : Infinity;
      if (at && away <= ROAD) paintRoad(picture, scenery, roadTile, column, row, at.along, at.side, length, slope, bankAt(at.along));
      else if (at && away <= ROAD + CURB) paintCurb(picture, scenery, column, row, at.along, (away - ROAD) / CURB, slope);
      else {
        const depth = away > FENCE + 16 ? poolAt(x, y) : -1;
        if (depth > 0) paintPool(picture, scenery, column, row, depth);
        else paintLand(picture, scenery, groundTile, column, row, x, y, away, slope, depth);
      }
    }
    if (row % 40 === 39) yield 0.2 + 0.65 * (row / picture.height);
  }

  const things = [...fenceStrips(course, scenery), ...fans(course), ...scatter(scenery, nearest, poolAt, course)];
  // Od najdalszych do najbliższych, żeby bliższe zasłaniały dalsze.
  things.sort((a, b) => a.y - b.y);
  for (let i = 0; i < things.length; i++) {
    things[i]!.draw(picture);
    if (i % 4000 === 3999) yield 0.85 + 0.15 * (i / things.length);
  }
  picture.addTo(scene, GROUND_IMAGE);
  painted = track.id;
  yield 1;
}

function paintRoad(picture: Picture, { road, line }: Scenery, tile: Float32Array, column: number, row: number, along: number, side: number, length: number, slope: number, bank: number): void {
  const away = Math.abs(side);
  const texture = tile[(row % TILE) * TILE + (column % TILE)]!;
  // Środkiem i po torze jazdy droga jest ciemniejsza od gumy, a przy brzegach zakurzona.
  const rubber = -0.13 * Math.exp(-(((away - 9) / 6) ** 2));
  const edge = smoothstep(ROAD - 7, ROAD, away) * 0.1;
  // Na zakrętach są ślady z dawnych wyścigów: pary wąskich pasów, które zaczynają się i kończą w różnych miejscach.
  let marks = 0;
  if (Math.abs(bank) > 4) {
    const outward = side * Math.sign(bank) + Math.sin(along / 37) * 5;
    const lane = Math.floor((outward + 60) / 9);
    const across = (outward + 60) % 9;
    const isTyre = Math.abs(across - 1.5) < 0.75 || Math.abs(across - 7) < 0.75;
    if (isTyre && noise(along / 24, lane * 7) > 0.46) marks = -0.17 * smoothstep(4, 10, Math.abs(bank));
  }
  const light = marks + 0.44 + (texture - 0.5) * 0.7 + rubber + edge + slope;
  const start = along > length / 2 ? along - length : along;
  if (Math.abs(start) < 6) {
    const isWhite = (Math.floor((side + 60) / 4) + Math.floor((start + 60) / 4)) % 2 === 0;
    picture.set(column, row, shade(WHITE_PAINT, (isWhite ? 0.92 : 0.06) + (texture - 0.5) * 0.3 + slope, column, row));
    return;
  }
  picture.set(column, row, shade(road, light, column, row));
  const isEdgeLine = away > ROAD - 3 && away < ROAD - 1.8;
  const isMiddle = away < 0.7 && along % 30 < 13;
  // Pola startowe przed linią.
  const gridRow = Math.floor((-start - 10) / 26);
  const inBox = gridRow >= 0 && gridRow < 4 && Math.abs(side - (gridRow % 2 ? 13 : -13)) < 8;
  const isBox = inBox && ((-start - 10) % 26 < 1.2 || Math.abs(Math.abs(side - (gridRow % 2 ? 13 : -13)) - 7.4) < 0.6) && (-start - 10) % 26 < 9;
  // Farba jest miejscami starta.
  if ((isEdgeLine || isMiddle || isBox) && texture + random(column, row) * 0.3 > 0.5) picture.set(column, row, shade(line, 0.62 + slope, column, row), 0.8);
}

const WHITE_PAINT: Ramp = Array.from({ length: 20 }, (_, i) => [20 + i * 12, 18 + i * 12, 30 + i * 11.5] as const);

function paintCurb(picture: Picture, { curbs }: Scenery, column: number, row: number, along: number, across: number, slope: number): void {
  const colors = curbs[Math.floor(along / 9) % 2]!;
  const joint = along % 9 < 0.7 ? -0.22 : 0;
  // Zaokrąglony krawężnik.
  const light = 0.72 - Math.abs(across - 0.4) * 0.7 + joint + slope + (random(column, row) - 0.5) * 0.12;
  picture.set(column, row, shade(colors, light, column, row));
}

function paintLand(picture: Picture, { ground, patch, verge, pool }: Scenery, tile: Float32Array, column: number, row: number, x: number, y: number, away: number, slope: number, depth: number): void {
  const texture = tile[(row % TILE) * TILE + (column % TILE)]!;
  const wide = noise(x / 90 + 3, y / 90) - 0.5;
  // Tuż za krawężnikiem jest cień, dalej wydeptany pas o nierównym brzegu.
  const shadow = away < ROAD + CURB + 1.2 ? -0.22 : 0;
  const worn = away < ROAD + 20 && away - ROAD - CURB < 3 + noise(x / 5, y / 5) * 7;
  const isShore = depth > -0.13 && pool;
  const threshold = dither(column, row);
  const colors = isShore && depth > -0.13 + threshold * 0.06 ? pool.edge : worn ? verge : patchAt(x, y) > threshold ? patch : ground;
  picture.set(column, row, shade(colors, texture + wide * 0.16 + shadow + slope, column, row));
}

function paintPool(picture: Picture, { pool }: Scenery, column: number, row: number, depth: number): void {
  const { colors, glow } = pool!;
  const waves = noise(column / 9 + noise(row / 14, column / 30) * 3, row / 3.4);
  // Przy brzegu jest płytko i jasno, a lawa jest najjaśniejsza na środku.
  const base = glow ? 0.25 + Math.min(0.4, depth) : 0.5 - Math.min(0.32, depth * 0.7);
  const crest = waves > 0.76 ? 0.3 : 0;
  const bank = depth < 0.05 ? (glow ? -0.25 : 0.34) : 0;
  picture.set(column, row, shade(colors, base + (waves - 0.5) * 0.24 + crest + bank, column, row));
}

/** Średnia krocząca w jednej osi: krok 1 to poziom, a szerokość terenu to pion. */
function smoothLand(land: Float32Array, width: number, height: number, step: number): void {
  const REACH = 4;
  const source = land.slice();
  for (let y = REACH; y < height - REACH; y++) {
    let sum = 0;
    for (let x = REACH; x < width - REACH; x++) {
      const i = y * width + x;
      if (step === 1 && x > REACH) sum += source[i + REACH]! - source[i - REACH - 1]!;
      else {
        sum = 0;
        for (let offset = -REACH; offset <= REACH; offset++) sum += source[i + offset * step]!;
      }
      land[i] = sum / (2 * REACH + 1);
    }
  }
}

/** Dla każdego punktu terenu numer najbliższego punktu trasy albo -1 daleko od niej. */
function findNearest({ samples, track }: Course): Int16Array {
  const { width, height } = track;
  const nearest = new Int16Array(width * height).fill(-1);
  const distances = new Float32Array(width * height).fill(REACH ** 2);
  for (let s = 0; s < samples.length; s += 3) {
    const { x: sx, y: sy } = samples[s]!;
    for (let y = Math.max(0, Math.ceil(sy - REACH)); y < Math.min(height, sy + REACH); y++) {
      const reach = Math.sqrt(REACH ** 2 - (y - sy) ** 2);
      const right = Math.min(width, sx + reach);
      for (let x = Math.max(0, Math.ceil(sx - reach)); x < right; x++) {
        const distance = (x - sx) ** 2 + (y - sy) ** 2;
        const i = y * width + x;
        if (distance >= distances[i]!) continue;
        distances[i] = distance;
        nearest[i] = s;
      }
    }
  }
  return nearest;
}

interface Pool {
  x: number;
  y: number;
  radius: number;
}

/** Jeziorka w największych pustych miejscach. */
function findPools(nearest: Int16Array, width: number, height: number): Pool[] {
  const pools: Pool[] = [];
  const isFree = (x: number, y: number, radius: number) => {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const column = Math.round(x + Math.cos(angle) * radius);
      const row = Math.round(y + Math.sin(angle) * radius);
      if (column < 0 || row < 0 || column >= width || row >= height) continue;
      if (nearest[row * width + column]! >= 0) return false;
    }
    return nearest[y * width + x]! < 0;
  };
  for (let i = 0; i < 700 && pools.length < 7; i++) {
    const x = Math.floor(random(i, 201) * width);
    const y = Math.floor(random(i, 203) * height);
    const radius = 95 - i * 0.1;
    if (pools.some((pool) => Math.hypot(pool.x - x, pool.y - y) < pool.radius + radius + 20)) continue;
    // Teren bez numeru zaczyna się dopiero 96 od środka drogi, więc woda może zajść trochę bliżej.
    if (isFree(x, y, radius * 0.55)) pools.push({ x, y, radius: radius * 0.75 });
  }
  return pools;
}

interface Thing {
  /** Miejsce w głąb trasy, od którego zależy kolejność rysowania. */
  y: number;
  draw: (picture: Picture) => void;
}

function fenceStrips(course: Course, { fence }: Scenery): Thing[] {
  const { samples, length } = course;
  const spacing = length / samples.length;
  const things: Thing[] = [];
  const strip = (x: number, y: number, z: number, at: number) => {
    const px = Math.round(x * DETAIL);
    const py = Math.round(screenY(y, z) * DETAIL);
    const colors = fence.colors[Math.floor(at / 12) % 2]!;
    const isPost = at % 16 < 1.4;
    things.push({
      y,
      draw: (picture) => {
        for (let i = -1; i <= 1; i++) {
          picture.set(px + 4 + i, py + 1, BLACK, 0.22);
          if (fence.kind === 'rails') {
            const post = isPost ? 13 : 0;
            for (let h = 0; h < post; h++) picture.set(px + i, py - h, shade(fence.post, 0.7 - i * 0.25 - (h < 2 ? 0.3 : 0), px + i, py - h));
            for (const rail of [4, 10]) {
              for (let h = 0; h < 4; h++) picture.set(px + i, py - rail - h, shade(colors, 0.25 + h * 0.2, px + i, py - h));
            }
          } else if (fence.kind === 'wall') {
            for (let h = 0; h < 12; h++) {
              const light = h > 9 ? 0.92 : 0.32 + h * 0.035 + (h === 5 ? 0.25 : 0) - (at % 12 < 0.8 ? 0.2 : 0);
              picture.set(px + i, py - h, shade(colors, light, px + i, py - h));
            }
          } else {
            // Stosy opon: ciemne rowki między warstwami i jaśniejszy wierzch.
            const stack = fence.colors[Math.floor(at / 7) % 6 ? 0 : 1]!;
            const round = Math.sin(((at % 7) / 7) * Math.PI);
            for (let h = 0; h < 10 + round * 2; h++) {
              const light = (h % 4 === 0 ? 0.08 : 0.34) + round * 0.24 + (h > 9 ? 0.3 : 0) - i * 0.05;
              picture.set(px + i, py - h, shade(stack, light, px + i, py - h));
            }
          }
        }
      },
    });
  };
  samples.forEach(({ x, y, dx, dy }, i) => {
    const next = samples[(i + 1) % samples.length]!;
    for (const side of [-FENCE, FENCE]) {
      for (let part = 0; part < 1; part += 0.125) {
        const at = (i + part) * spacing;
        const fx = x - dy * side + (next.x - next.dy * side - x + dy * side) * part;
        const fy = y + dx * side + (next.y + next.dx * side - y - dx * side) * part;
        strip(fx, fy, heightAt(course, { along: at, side }), at);
      }
    }
  });
  return things;
}

/** Kibice stoją za płotem przy starcie i w kilku miejscach trasy. */
function fans(course: Course): Thing[] {
  const { samples, length } = course;
  const things: Thing[] = [];
  samples.forEach(({ x, y, dx, dy }, i) => {
    const along = (i * length) / samples.length;
    const nearStart = Math.min(along, length - along) < 150;
    if (!nearStart && noise(along / 90, 3) < 0.7) return;
    for (const side of [-1, 1]) {
      for (let line = 0; line < 2; line++) {
        const index = i * 4 + line * 2 + (side > 0 ? 1 : 0);
        if (random(index, 61) < 0.3) continue;
        const away = side * (FENCE + 7 + line * 7 + random(index, 67) * 4);
        const fx = Math.round((x - dy * away) * DETAIL);
        const fy = y + dx * away;
        const row = Math.round(screenY(fy, heightAt(course, { along, side: away })) * DETAIL);
        things.push({ y: fy, draw: (picture) => drawFan(picture, fx, row, index) });
      }
    }
  });
  return things;
}

/** Ozdoby w wolnych miejscach: nie zasłaniają drogi ani pobocza za sobą i nie stoją w wodzie. */
function scatter(scenery: Scenery, nearest: Int16Array, poolAt: (x: number, y: number) => number, { samples, track }: Course): Thing[] {
  const { width, height } = track;
  const variants = growProps(scenery);
  const STEP = 21;
  const isFree = (x: number, y: number) => {
    if (y < 0) return true;
    const s = nearest[Math.min(height - 1, Math.round(y)) * width + Math.max(0, Math.min(width - 1, Math.round(x)))]!;
    if (s < 0) return true;
    const sample = samples[s]!;
    return Math.hypot(x - sample.x, y - sample.y) > FENCE + 22;
  };
  const taken: { x: number; y: number; half: number }[] = [];
  const things: Thing[] = [];
  for (let row = 0; row * STEP < height + 20; row++) {
    for (let column = 0; column * STEP < width; column++) {
      const id = row * 97 + column;
      if (random(id, 301) > scenery.density) continue;
      const prop: Prop = variants[Math.floor(random(id, 307) * variants.length)]!;
      const x = (column + random(id, 311)) * STEP;
      const y = Math.min(height - 2, (row + random(id, 313)) * STEP);
      const left = x - prop.baseX / DETAIL;
      const right = left + prop.picture.width / DETAIL;
      const back = y - prop.baseY / DETAIL / VIEW;
      const half = prop.baseX / DETAIL;
      const corners = [left, x, right].flatMap((cx) => [y, (y + back) / 2, back].map((cy) => [cx, cy] as const));
      if (!corners.every(([cx, cy]) => isFree(cx, cy)) || poolAt(x, y) > -0.2) continue;
      // Duże ozdoby nie wchodzą na siebie nawzajem.
      const isCrowded = taken.some((other) => Math.abs(other.x - x) < (other.half + half) * 0.75 && Math.abs(other.y - y) < 13 + half * 0.6);
      if (isCrowded) continue;
      taken.push({ x, y, half });
      const px = Math.round(x * DETAIL) - prop.baseX;
      const py = Math.round(screenY(y, 0) * DETAIL) - prop.baseY;
      things.push({ y, draw: (picture) => picture.paste(prop.picture, Math.round(px), Math.round(py)) });
    }
  }
  return things;
}
