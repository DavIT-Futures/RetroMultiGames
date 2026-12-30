import type * as Phaser from 'phaser';
import { STEPS, type Cell, type Direction } from '../grid';
import { clamp, drawBalls, lightOn, Picture, ramp, shade, smoothstep, toRgb, type Ball, type Rgb } from '../race/paint';

/** Wąż składa się z klatek wielkości pola. Klatka zależy od tego, z których stron ciało łączy się z sąsiednimi polami. */
export const BODY_IMAGE = 'snake-body';
export const HEAD_IMAGE = 'snake-head';
export const APPLE_IMAGE = 'snake-apple';

const SKIN = ramp(0x14300c, 0x3c6c14, 0x86b82c, 0xc4e860, 0xf8ffc8);
const PATTERN = ramp(0x0c2410, 0x1c4c18, 0x3c7c20, 0x78b040, 0xe0ffa0);
const WHITE = ramp(0x8a87a0, 0xf4f1ff, 0xffffff);
const DARK = ramp(0x07060d, 0x15121f, 0x5a566e, 0xffffff);
const RED = ramp(0x4a0614, 0xa81420, 0xec3428, 0xff8060, 0xffe8d8);
const LEAF = ramp(0x123c12, 0x3a8a24, 0x9ade4a, 0xf0ffc0);
const STALK = ramp(0x2c130b, 0x7a4a24, 0xc98a4e);
const OUTLINE: Rgb = toRgb(0x081408);

const SIDES: Direction[] = ['up', 'right', 'down', 'left'];
/** Tyle jest układów połączeń z czterema stronami. */
const MASKS = 16;
const HEAD_SIZE = 96;

export const enum Layer {
  Plain,
  Patterned,
  Shadow,
}

const bitTowards = (from: Cell, to: Cell): number => 1 << SIDES.findIndex((side) => from.x + STEPS[side].x === to.x && from.y + STEPS[side].y === to.y);

/** Klatka pola ciała między poprzednim a następnym polem. Bez następnego jest to ogon. */
export function bodyFrame(cell: Cell, neighbors: (Cell | undefined)[], layer: Layer): number {
  const mask = neighbors.reduce((sum, other) => (other ? sum | bitTowards(cell, other) : sum), 0);
  return layer * MASKS + mask;
}

export const headFrame = (direction: Direction): number => SIDES.indexOf(direction);

export function drawSnakeArt(scene: Phaser.Scene, cell: number): void {
  if (scene.textures.exists(BODY_IMAGE)) return;
  const sheet = new Picture(cell * MASKS * 3, cell);
  for (let mask = 1; mask < MASKS; mask++) {
    const sides = SIDES.filter((_, i) => mask & (1 << i));
    if (sides.length > 2) continue;
    for (const layer of [Layer.Plain, Layer.Patterned, Layer.Shadow]) paintBody(sheet, (layer * MASKS + mask) * cell, cell, sides, layer);
  }
  sheet.addFramesTo(scene, BODY_IMAGE, cell);

  const heads = new Picture(HEAD_SIZE * SIDES.length, HEAD_SIZE);
  SIDES.forEach((_, quarters) => {
    const head = new Picture(HEAD_SIZE, HEAD_SIZE);
    drawBalls(head, headBalls(), HEAD_SIZE / 2, HEAD_SIZE / 2, quarters);
    head.smooth().finish(OUTLINE, { x: 0, y: 0, alpha: 0 });
    heads.paste(head, quarters * HEAD_SIZE, 0);
  });
  heads.addFramesTo(scene, HEAD_IMAGE, HEAD_SIZE);
  drawApple().addTo(scene, APPLE_IMAGE);
}

/** Najbliższy punkt osi ciała: kierunek od osi, odległość i miejsce wzdłuż osi od 0 do 1. */
function axis(x: number, y: number, half: number, sides: Direction[]): { dx: number; dy: number; along: number } {
  const [a, b] = sides.map((side) => STEPS[side]) as [Cell, Cell | undefined];
  if (!b) {
    // Ogon: od brzegu pola do punktu za środkiem.
    const reach = x * a.x + y * a.y;
    const at = Math.max(-half * 0.55, reach);
    return { dx: x - a.x * at, dy: y - a.y * at, along: clamp((half - at) / (half * 1.55)) };
  }
  if (a.x + b.x === 0 && a.y + b.y === 0) {
    const reach = x * a.x + y * a.y;
    return { dx: x - a.x * reach, dy: y - a.y * reach, along: (reach + half) / (2 * half) };
  }
  // Zakręt: ćwiartka okręgu wokół rogu pola.
  const [cx, cy] = [(a.x + b.x) * half, (a.y + b.y) * half];
  const [fromX, fromY] = [x - cx, y - cy];
  const distance = Math.hypot(fromX, fromY) || 1;
  const angle = Math.atan2(Math.abs(fromY), Math.abs(fromX)) / (Math.PI / 2);
  return { dx: fromX * (1 - half / distance), dy: fromY * (1 - half / distance), along: 0.5 + ((angle - 0.5) * distance * Math.PI) / (4 * half) };
}

function paintBody(sheet: Picture, left: number, cell: number, sides: Direction[], layer: Layer): void {
  const half = cell / 2;
  const isTail = sides.length === 1;
  for (let py = 0; py < cell; py++) {
    for (let px = 0; px < cell; px++) {
      const { dx, dy, along } = axis(px + 0.5 - half, py + 0.5 - half, half, sides);
      const radius = half * 0.74 * (isTail ? 1 - 0.72 * along ** 1.6 : 1);
      const distance = Math.hypot(dx, dy);
      if (layer === Layer.Shadow) {
        const alpha = clamp((radius + 4 - distance) / 8) * 0.42;
        if (alpha) sheet.set(left + px, py, [0, 0, 0], alpha);
        continue;
      }
      const cover = clamp(radius - distance + 0.5);
      if (!cover) continue;
      const inside = Math.sqrt(Math.max(0, 1 - (distance / radius) ** 2));
      const light = lightOn(dx / radius, dy / radius, inside);
      const tone = 0.16 + light * 0.6 + light ** 14 * 0.28;
      sheet.set(left + px, py, shade(SKIN, tone), cover);
      if (layer === Layer.Patterned) {
        // Łatka w kształcie rombu na grzbiecie.
        const patch = 1 - Math.abs(along - 0.5) / 0.36 - (distance / radius) / 0.78;
        const strength = smoothstep(0, 0.12, patch);
        if (strength) sheet.set(left + px, py, shade(PATTERN, tone), strength);
      }
      const rim = clamp(distance - radius + 2) * 0.65;
      if (rim) sheet.set(left + px, py, OUTLINE, rim * cover);
    }
  }
}

/** Głowa widziana z góry, pyskiem do góry, z wysuniętym językiem. */
function headBalls(): Ball[] {
  const eye = (side: 1 | -1): Ball[] => [
    { x: side * 13, y: -7, z: 14, rx: 8, ry: 8.5, rz: 6, colors: WHITE },
    { x: side * 13.5, y: -10.5, z: 18, rx: 4.4, ry: 4.8, rz: 4, colors: DARK, shine: 0.8 },
  ];
  const tongue = Array.from({ length: 9 }, (_, i): Ball => ({ x: 0, y: -27 - i * 1.4, z: -8, rx: 2, ry: 2, colors: RED }));
  const forks = [1, -1].flatMap((side) => [1, 2, 3].map((i): Ball => ({ x: side * i * 1.5, y: -38 - i * 1.6, z: -8, rx: 1.7, ry: 1.7, colors: RED })));
  const nostril = (side: 1 | -1): Ball => ({ x: side * 5, y: -23, z: 12, rx: 1.6, ry: 2, rz: 3, colors: DARK });
  return [
    ...tongue,
    ...forks,
    { x: 0, y: 6, rx: 22, ry: 20, rz: 20, colors: SKIN, shine: 0.2 },
    { x: 0, y: -10, rx: 18.5, ry: 20, rz: 17, colors: SKIN, shine: 0.3 },
    nostril(1),
    nostril(-1),
    ...eye(1),
    ...eye(-1),
  ];
}

function drawApple(): Picture {
  const size = 72;
  const picture = new Picture(size, size);
  const stalk = Array.from({ length: 10 }, (_, i): Ball => ({ x: i * i * 0.06, y: -13 - i * 1.4, z: 20, rx: 2, ry: 2, colors: STALK }));
  drawBalls(
    picture,
    [
      { x: -7, y: 4, rx: 16, ry: 19, rz: 17, colors: RED, shine: 0.7 },
      { x: 7, y: 4, rx: 16, ry: 19, rz: 17, colors: RED },
      ...stalk,
      { x: 13, y: -20, z: 20, rx: 9, ry: 4.5, colors: LEAF, shine: 0.3 },
    ],
    size / 2,
    size / 2,
  );
  picture.smooth().finish(toRgb(0x2a0408), { x: 4, y: 5, alpha: 0.35 });
  return picture;
}
