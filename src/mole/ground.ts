import type * as Phaser from 'phaser';
import { PIXEL } from '../pixels';
import { clamp, drawBalls, lightOn, noise, Picture, ramp, random, shade, smoothstep, toRgb } from '../race/paint';
import { COLUMNS, ROWS, type Maze } from './maze';

const IMAGE = 'mole-ground';
/** Miękkość brzegów tuneli. */
const BLUR = 3;
/** Margines ziemi wokół planszy, na którym liczą się jeszcze tunele. */
const MARGIN = 12;

const SKY = ramp(0x0a0a2a, 0x1c1a52, 0x46308a, 0x9a4a9c, 0xe88a94, 0xffd0a0);
const FAR_HILLS = ramp(0x2a2460, 0x5c4690);
const NEAR_HILLS = ramp(0x0e1c34, 0x1f4450);
const MOON = ramp(0x9a90b8, 0xf0e8e0, 0xffffff);
const GRASS = ramp(0x0c2c18, 0x1f6a2a, 0x58b03a, 0xc8f070);
const SOIL = ramp(0x120808, 0x341a12, 0x5e341e, 0x8c5630, 0xc08850, 0xf0c890);
const FLOOR = ramp(0x080510, 0x170e18, 0x2c1b20, 0x4c3230, 0x7a5644);
const STONE = ramp(0x1c1a26, 0x4a4858, 0x8a8898, 0xd4d2dc);
const BONE = ramp(0x5a4634, 0xb8a07c, 0xf4e6c4);
const GEM = ramp(0x0c3c5c, 0x1ca0b4, 0x8cf4ec, 0xffffff);

interface Place {
  /** Rozmiar ekranu i lewy górny róg planszy w pikselach ekranu. */
  width: number;
  height: number;
  left: number;
  top: number;
  cell: number;
}

let painted: { maze: Maze; place: string } | null = null;

/** Cały widok w tle: niebo o zmierzchu, trawa i przekrój ziemi z tunelami. Maluje go od nowa tylko po zmianie. */
export function addGround(scene: Phaser.Scene, maze: Maze, place: Place): void {
  const description = JSON.stringify(place);
  if (!scene.textures.exists(IMAGE) || painted?.maze !== maze || painted.place !== description) {
    paint(maze, place).addTo(scene, IMAGE);
    painted = { maze, place: description };
  }
  scene.add.image(0, 0, IMAGE).setOrigin(0).setScale(PIXEL);
}

function paint(maze: Maze, place: Place): Picture {
  const picture = new Picture(Math.ceil(place.width / PIXEL), Math.ceil(place.height / PIXEL));
  const left = place.left / PIXEL;
  const top = place.top / PIXEL;
  const cell = place.cell / PIXEL;
  paintSoil(picture, maze, left, top, cell);
  paintSky(picture, top);
  return picture.smooth();
}

function paintSky(picture: Picture, horizon: number): void {
  const { width } = picture;
  const moonX = Math.round(width * 0.68);
  const moonY = Math.round(horizon * 0.2);
  for (let x = 0; x < width; x++) {
    const far = horizon - 16 - noise(x / 46, 3) * 30 - noise(x / 13, 8) * 5;
    const near = horizon - 5 - noise(x / 30 + 9, 5) * 20 - noise(x / 5, 2) * 3;
    for (let y = 0; y < horizon; y++) {
      if (y >= near) picture.set(x, y, shade(NEAR_HILLS, (y - near) / 26, x, y));
      else if (y >= far) picture.set(x, y, shade(FAR_HILLS, 1 - (y - far) / 34, x, y));
      else {
        const distance = Math.hypot(x - moonX, y - moonY);
        if (distance < 11) {
          const craters = noise(x / 3.5, y / 3.5) > 0.6 ? 0.45 : 0;
          picture.set(x, y, shade(MOON, 1 - craters - ((x - moonX + y - moonY) / 22) * 0.6, x, y));
          continue;
        }
        const glow = Math.max(0, 1 - distance / 44) ** 2 * 0.2;
        const cloud = smoothstep(0.55, 0.85, noise(x / 40, y / 6 + 20)) * 0.13 * smoothstep(0.25, 0.7, y / horizon);
        picture.set(x, y, shade(SKY, (y / horizon) ** 1.3 * 0.98 + glow + cloud, x, y));
        const isStar = random(x, y) > 0.9965 && y < horizon * 0.6 && distance > 16;
        if (isStar) picture.set(x, y, toRgb(0xffffff), 0.4 + random(y, x) * 0.6);
      }
    }
    // Źdźbła o różnej wysokości, a pod nimi darń zwisająca nad ziemią.
    const blade = Math.floor(random(x, 77) ** 2 * 9) + 2;
    const turf = 5 + Math.floor(noise(x / 4, 40) * 5 + random(x, 5) * 3);
    for (let y = -blade; y < turf; y++) {
      const light = y < 0 ? 0.45 + (-y / 10) * 0.6 : 0.5 - (y / turf) * 0.45;
      picture.set(x, horizon + y, shade(GRASS, light + (random(x, y >> 2) - 0.5) * 0.25, x, horizon + y));
    }
  }
}

function paintSoil(picture: Picture, maze: Maze, left: number, top: number, cell: number): void {
  const { width, height } = picture;
  const boardWidth = COLUMNS * cell;
  const boardHeight = ROWS * cell;
  const depth = tunnelDepth(maze, cell);
  const fieldWidth = boardWidth + 2 * MARGIN;
  /** 0 to ziemia, a 1 to dno tunelu. */
  const depthAt = (x: number, y: number) => {
    const column = x - left + MARGIN;
    const row = y - top + MARGIN;
    if (column < 0 || row < 0 || column >= fieldWidth || row >= boardHeight + 2 * MARGIN) return 0;
    return depth[row * fieldWidth + column]!;
  };
  const isSoil = (x: number, y: number, radius: number) =>
    y - radius > top + 10 &&
    [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => depthAt(Math.round(x + i * radius), Math.round(y + j * radius)) < 0.05));

  for (let y = top; y < height; y++) {
    const below = Math.max(0, y - top - boardHeight);
    const deep = (y - top) / boardHeight;
    for (let x = 0; x < width; x++) {
      const beside = Math.max(0, left - x, x - left - boardWidth);
      const here = depthAt(x, y);
      const lumps = noise(x / 5, y / 4) + noise(x / 2, y / 2) * 0.5;
      const slope = noise(x / 5 - 0.25, y / 4 - 0.3) + noise(x / 2 - 0.5, y / 2 - 0.5) * 0.5 - lumps;
      if (here < 0.5) {
        const layer = Math.sin(y / 17 + noise(x / 70, y / 50) * 7) * 0.05;
        const wall = (depthAt(x + 1, y + 1) - depthAt(x - 1, y - 1)) * 0.85;
        // Pod planszą i po bokach ziemia ciemnieje, żeby napisy były czytelne.
        const dim = 1 - 0.55 * smoothstep(0, 40, below) - 0.35 * smoothstep(0, 60, beside);
        const light = (0.53 - Math.min(deep, 1) * 0.1 + layer - slope * 0.32 + (lumps - 0.75) * 0.13) * dim - wall;
        picture.set(x, y, shade(SOIL, light, x, y));
      } else {
        // Ściana z lewej i z góry rzuca cień na dno, a przeciwna łapie światło.
        const shadow = 1 - depthAt(x - 5, y - 6);
        const wall = (depthAt(x - 2, y - 2) - depthAt(x + 2, y + 2)) * 0.6;
        const light = 0.5 - shadow * 0.36 - slope * 0.28 + (lumps - 0.75) * 0.16 + Math.max(0, wall);
        picture.set(x, y, shade(FLOOR, light, x, y));
      }
    }
  }

  const area = (width * (height - top)) / 1000;
  for (let i = 0; i < area * 1.1; i++) {
    const x = random(i, 11) * width;
    const y = top + random(i, 23) * (height - top);
    const radius = 1.5 + random(i, 31) ** 3 * 7;
    // Pod planszą są napisy, więc kamienie są tam rzadsze i ciemne.
    const isBelow = y > top + boardHeight;
    if (isBelow && i % 2) continue;
    if (isSoil(x, y, radius + 1)) paintStone(picture, x, y, radius, i, isBelow ? 0.35 : 0.7);
  }
  for (let i = 0; i < area / 9; i++) {
    const x = random(i, 101) * width;
    const y = top + random(i, 103) * boardHeight;
    const isBeside = x < left || x > left + boardWidth;
    // Kryształy tylko poza planszą, żeby nikt nie próbował ich zbierać.
    const kind = i % (isBeside ? 3 : 2);
    if (!isSoil(x, y, 9)) continue;
    if (kind === 0) paintAmmonite(picture, x, y);
    else if (kind === 1) paintBone(picture, x, y, random(i, 107) * Math.PI);
    else paintGem(picture, x, y);
  }
}

/** Rozmyta mapa tuneli. Rozmycie zaokrągla rogi, a szum robi nierówne brzegi. */
function tunnelDepth(maze: Maze, cell: number): Float32Array {
  const width = COLUMNS * cell + 2 * MARGIN;
  const height = ROWS * cell + 2 * MARGIN;
  let field = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isOpen = maze[Math.floor((y - MARGIN) / cell)]?.[Math.floor((x - MARGIN) / cell)];
      field[y * width + x] = isOpen ? 1 : 0;
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    field = blur(field, width, height, 1);
    field = blur(field, width, height, width);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const value = field[i]!;
      if (value > 0 && value < 1) field[i] = smoothstep(0.22, 0.62, value + (noise(x / 4, y / 4) - 0.5) * 0.3);
    }
  }
  return field;
}

/** Średnia z sąsiadów w jednej osi: krok 1 to poziom, a szerokość obrazka to pion. */
function blur(field: Float32Array, width: number, height: number, step: number): Float32Array<ArrayBuffer> {
  const result = new Float32Array(field.length);
  for (let y = BLUR; y < height - BLUR; y++) {
    for (let x = BLUR; x < width - BLUR; x++) {
      const i = y * width + x;
      let sum = 0;
      for (let offset = -BLUR; offset <= BLUR; offset++) sum += field[i + offset * step]!;
      result[i] = sum / (2 * BLUR + 1);
    }
  }
  return result;
}

function paintStone(picture: Picture, centerX: number, centerY: number, radius: number, seed: number, brightness: number): void {
  const flat = 0.6 + random(seed, 41) * 0.35;
  const colors = random(seed, 43) > 0.45 ? STONE : SOIL;
  for (let y = Math.floor(centerY - radius); y <= centerY + radius + 1; y++) {
    for (let x = Math.floor(centerX - radius); x <= centerX + radius + 1; x++) {
      const dx = (x - centerX) / radius;
      const dy = (y - centerY) / (radius * flat);
      const inside = 1 - dx * dx - dy * dy + (noise(x / 2 + seed, y / 2) - 0.5) * 0.5;
      if (inside > 0) picture.set(x, y, shade(colors, 0.1 + lightOn(dx, dy, Math.sqrt(inside)) * brightness, x, y));
      else if (inside > -0.5 && dx + dy > 0) picture.set(x, y, SOIL[0]!, 0.5);
    }
  }
}

/** Skamieniała muszla zwinięta w spiralę. */
function paintAmmonite(picture: Picture, centerX: number, centerY: number): void {
  const radius = 8;
  for (let y = Math.floor(centerY - radius); y <= centerY + radius; y++) {
    for (let x = Math.floor(centerX - radius); x <= centerX + radius; x++) {
      const [dx, dy] = [x - centerX, y - centerY];
      const distance = Math.hypot(dx, dy);
      if (distance > radius) continue;
      const angle = Math.atan2(dy, dx);
      const turn = (((distance / 2.9 - angle / (Math.PI * 2)) % 1) + 1) % 1;
      const ribs = Math.cos(angle * 14) * 0.1;
      const light = Math.sin(turn * Math.PI) * 0.75 - ((dx + dy) / radius) * 0.2 + ribs;
      picture.set(x, y, shade(BONE, clamp(light), x, y), 0.9);
    }
  }
}

function paintBone(picture: Picture, centerX: number, centerY: number, angle: number): void {
  const size = 22;
  const bone = new Picture(size, size);
  const at = (along: number, across: number, radius: number) => ({
    x: Math.cos(angle) * along - Math.sin(angle) * across,
    y: Math.sin(angle) * along + Math.cos(angle) * across,
    rx: radius,
    ry: radius,
    colors: BONE,
  });
  const shaft = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((along) => at(along, 0, 1.5));
  drawBalls(bone, [...shaft, at(-7, -1.6, 2), at(-7, 1.6, 2), at(7, -1.6, 2), at(7, 1.6, 2)], size / 2, size / 2);
  bone.finish(SOIL[1]!, { x: 1, y: 1, alpha: 0.4 });
  picture.paste(bone, Math.round(centerX - size / 2), Math.round(centerY - size / 2));
}

function paintGem(picture: Picture, centerX: number, centerY: number): void {
  const left = Math.round(centerX);
  const top = Math.round(centerY);
  for (let y = -5; y <= 5; y++) {
    const half = y < -2 ? 5 + y + 1 : 5 - Math.max(0, y);
    for (let x = -half; x <= half; x++) {
      // Szlif: osobna jasność na każdej ściance.
      const facet = y < -2 ? 0.85 : x < -1 - y / 4 ? 0.65 : x > 1 ? 0.2 : 0.42;
      const isEdge = Math.abs(x) === half;
      picture.set(left + x, top + y, shade(GEM, isEdge ? facet - 0.2 : facet, left + x, top + y));
    }
  }
  picture.set(left - 2, top - 3, toRgb(0xffffff));
}
