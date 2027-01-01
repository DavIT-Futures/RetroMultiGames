import type * as Phaser from 'phaser';
import { clamp, Picture, toRgb, type Rgb } from '../race/paint';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/**
 * Klasyczne figury turniejowe widziane z boku, jak na diagramach: szerokie, prawie płaskie i z wyraźnym konturem.
 * Rysunek ma 100 na 100 jednostek, podstawa kończy się na wysokości 92, a krzyż króla zaczyna na 6.
 */
const BOTTOM = 92;
const KING_TALL = 86;

interface Look {
  light: Rgb;
  dark: Rgb;
  glint: Rgb;
  line: Rgb;
}
const WHITE: Look = { light: toRgb(0xfffef8), dark: toRgb(0xdcd8cc), glint: toRgb(0xffffff), line: toRgb(0x3c3834) };
const BLACK: Look = { light: toRgb(0x62605e), dark: toRgb(0x3a3837), glint: toRgb(0xa8a5a2), line: toRgb(0x141313) };

type Point = readonly [x: number, y: number];

/** Zamknięty kształt z zapisu jak w SVG: M, L, Q i C z bezwzględnymi współrzędnymi. */
function path(text: string): Point[] {
  const points: Point[] = [];
  for (const [, command, numbers] of text.matchAll(/([MLQC])([^MLQC]*)/g)) {
    const values = numbers!.trim().split(/\s+/).map(Number);
    const ends = Array.from({ length: values.length / 2 }, (_, i): Point => [values[i * 2]!, values[i * 2 + 1]!]);
    if (command === 'M' || command === 'L') {
      points.push(...ends);
      continue;
    }
    const start = points[points.length - 1]!;
    // Łuk z jednym punktem sterującym to szczególny przypadek łuku z dwoma.
    const [a, b, end] = command === 'C' ? (ends as [Point, Point, Point]) : [mix(start, ends[0]!, 2 / 3), mix(ends[1]!, ends[0]!, 2 / 3), ends[1]!];
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      points.push([0, 1].map((c) => u ** 3 * start[c]! + 3 * u * u * t * a[c]! + 3 * u * t * t * b[c]! + t ** 3 * end[c]!) as [number, number]);
    }
  }
  return points;
}
const mix = (from: Point, to: Point, part: number): Point => [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];

/** Kształt symetryczny: zapis opisuje prawą połowę od góry do dołu, a x liczy się od osi figury. */
function both(text: string): Point[] {
  const half = path(text);
  return [...half.map(([x, y]): Point => [50 + x, y]), ...half.reverse().map(([x, y]): Point => [50 - x, y])];
}

const circle = (x: number, y: number, radius: number): Point[] => Array.from({ length: 28 }, (_, i) => [x + Math.cos((i / 14) * Math.PI) * radius, y + Math.sin((i / 14) * Math.PI) * radius]);
/** Poziomy wałek z zaokrąglonymi końcami. */
const band = (half: number, top: number, bottom: number): Point[] => {
  const r = (bottom - top) / 2;
  return both(`M0 ${top} L${half - r} ${top} Q${half} ${top} ${half} ${top + r} Q${half} ${bottom} ${half - r} ${bottom} L0 ${bottom}`);
};
const foot = (half: number): Point[] => both(`M0 80 L${half - 6} 80 Q${half} 81 ${half} 87 L${half} 89 Q${half} 92 ${half - 3} 92 L0 92`);

interface Drawing {
  /** Części od spodu do wierzchu, każda ze swoim konturem. */
  parts: Point[][];
  /** Kreski na wierzchu. */
  strokes?: { points: Point[]; width: number }[];
  dots?: readonly (readonly [x: number, y: number, radius: number])[];
}

const DRAWINGS: Record<number, Drawing> = {
  [PAWN]: { parts: [both('M0 48 L8 48 C9 62 21 66 22 81 L0 81'), foot(27), circle(50, 37, 14.5), band(15, 49, 56)] },
  [ROOK]: {
    parts: [both('M0 36 L15 36 C15 54 17 64 21 76 L0 76'), band(24, 72, 82), foot(30), both('M0 17 L6.5 17 L6.5 24 L13 24 L13 17 L23.5 17 L23.5 33 Q23 37 17 41 L0 41')],
  },
  [BISHOP]: {
    parts: [both('M0 56 L9 56 C10 68 21 70 23 81 L0 81'), foot(29), circle(50, 15.5, 5.5), both('M0 19 C10 25 18.5 35 18.5 44 C18.5 51 14 56 10 58 L0 58'), band(16, 55, 62)],
    strokes: [{ points: [[59.5, 29], [52.5, 41]], width: 3 }],
  },
  [QUEEN]: {
    parts: [
      both('M0 62 L14 62 C15 72 23 73 25 81 L0 81'), foot(31),
      both('M0 20 L7.5 42 L17 23 L20 44 L32 30 L21 60 L0 60'),
      circle(50, 15, 5.2), circle(33, 20, 4.8), circle(67, 20, 4.8), circle(18, 28, 4.8), circle(82, 28, 4.8),
      band(22, 57, 65),
    ],
  },
  [KING]: {
    parts: [
      both('M0 60 L14 60 C15 71 23 73 25 81 L0 81'), foot(31),
      both('M0 6 L3.6 6 L3.6 11 L9 11 L9 18 L3.6 18 L3.6 30 L0 30'),
      // Dwa łuki korony, a między nimi kropla pod krzyżem.
      both('M0 42 C3 30 12 25.5 20 26 C31 27 36 38 30 47 C27 52 22 55 20 60 L0 60'),
      both('M0 24 C5 25 7.5 29 6.5 34 C5.5 39 2 42 0 46'),
      band(22, 57, 65),
    ],
    strokes: [{ points: path('M27 52 C18 42 24 32 33 32.5 C41 33 47 41 49.5 55'), width: 1.8 }, { points: path('M73 52 C82 42 76 32 67 32.5 C59 33 53 41 50.5 55'), width: 1.8 }],
  },
  [KNIGHT]: {
    parts: [
      path('M30 82 C30 68 47 63 48 50 C43 54 38 54 34 58 C31 63 26 66 21 63 C15 60 13 55 16 50 C20 43 25 39 27 31 C28 25 31 21 34 19 L35 9 L44 17 C64 18 78 34 79 56 C79.5 66 79 74 77 82'),
      foot(30),
    ],
    strokes: [{ points: path('M49 24 C63 30 69 44 68 73'), width: 2.2 }],
    dots: [[36.5, 33, 2.4], [21, 51.5, 1.5]],
  },
};

/** Odległość od brzegu kształtu, w środku dodatnia. */
function inside(points: readonly Point[], x: number, y: number): number {
  let isIn = false;
  let nearest = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [[ax, ay], [bx, by]] = [points[i]!, points[j]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) isIn = !isIn;
    nearest = Math.min(nearest, awayFrom(ax, ay, bx, by, x, y));
  }
  return Math.sqrt(nearest) * (isIn ? 1 : -1);
}

/** Kwadrat odległości punktu od odcinka. */
function awayFrom(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2;
}

/** Połowa grubości konturu i szerokość jasnego oraz ciemnego brzegu. */
const LINE = 1.35;
const BEVEL = 3.2;

interface Depths {
  left: number;
  top: number;
  width: number;
  values: Float32Array;
}
/** Odległości od brzegu dla każdego piksela części. Biała i czarna figura mają te same, a ich liczenie trwa najdłużej. */
const measured = new Map<string, Depths>();

function measure(part: readonly Point[], scale: number, originX: number, originY: number, key: string): Depths {
  const known = measured.get(key);
  if (known) return known;
  const room = LINE + 3;
  const [xs, ys] = [part.map(([x]) => x), part.map(([, y]) => y)];
  const [left, top] = [Math.floor(originX + (Math.min(...xs) - room) * scale), Math.floor(originY + (Math.min(...ys) - room) * scale)];
  const width = Math.ceil(originX + (Math.max(...xs) + room) * scale) - left + 1;
  const height = Math.ceil(originY + (Math.max(...ys) + room) * scale) - top + 1;
  const values = Float32Array.from({ length: width * height }, (_, i) => inside(part, (left + (i % width) + 0.5 - originX) / scale, (top + Math.floor(i / width) + 0.5 - originY) / scale));
  const depths = { left, top, width, values };
  measured.set(key, depths);
  return depths;
}

/** Maluje figurę, której podstawa stoi na `bottom`. `tall` to wysokość króla w pikselach, bo figury mają zachować proporcje. */
export function paintPiece(picture: Picture, kind: number, isWhite: boolean, middle: number, bottom: number, tall: number): void {
  const look = isWhite ? WHITE : BLACK;
  const { parts, strokes = [], dots = [] } = DRAWINGS[kind]!;
  const scale = tall / KING_TALL;
  const [left, top] = [middle - 50 * scale, bottom - BOTTOM * scale];
  const paint = (points: readonly Point[], room: number, color: (x: number, y: number, px: number, py: number) => void) => {
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    for (let py = Math.floor(top + (Math.min(...ys) - room) * scale); py <= top + (Math.max(...ys) + room) * scale; py++) {
      for (let px = Math.floor(left + (Math.min(...xs) - room) * scale); px <= left + (Math.max(...xs) + room) * scale; px++) color((px + 0.5 - left) / scale, (py + 0.5 - top) / scale, px, py);
    }
  };
  // Miękki cień pod podstawą.
  paint([[8, 82], [96, 99]], 0, (x, y, px, py) => {
    const shadow = clamp(1.2 - Math.hypot((x - 52) / 33, (y - 90.5) / 6)) * 0.55;
    if (shadow) picture.set(px, py, [0, 0, 0], Math.min(0.35, shadow));
  });
  parts.forEach((part, index) => {
    const { left: from, top: first, width, values } = measure(part, scale, left, top, [kind, index, scale, left, top].join());
    const shift = (x: number, y: number) => Math.round(y * scale) * width + Math.round(x * scale);
    const [toLight, toDark] = [shift(-1.6, -1.6), shift(1.8, 1.4)];
    values.forEach((depth, i) => {
      const edge = clamp((depth + LINE) * scale + 0.5);
      if (!edge) return;
      const [px, py] = [from + (i % width), first + Math.floor(i / width)];
      picture.set(px, py, look.line, edge);
      const fill = clamp((depth - LINE) * scale + 0.5);
      if (!fill) return;
      // Od lewej do prawej figura łagodnie ciemnieje, a brzeg od strony światła jest jaśniejszy.
      picture.set(px, py, mixColors(look.light, look.dark, clamp(((px - left) / scale - 24) / 54)), fill);
      const lit = clamp(1 - (values[i + toLight]! - LINE) / BEVEL);
      const dim = clamp(1 - (values[i + toDark]! - LINE) / BEVEL);
      if (lit > dim) picture.set(px, py, look.glint, (lit - dim) * fill * (isWhite ? 0.9 : 0.6));
      else if (dim > lit) picture.set(px, py, look.line, (dim - lit) * fill * (isWhite ? 0.24 : 0.4));
    });
  });
  for (const { points, width } of strokes) {
    paint(points, width, (x, y, px, py) => {
      let nearest = Infinity;
      for (let i = 1; i < points.length; i++) nearest = Math.min(nearest, awayFrom(...points[i - 1]!, ...points[i]!, x, y));
      const cover = clamp((width / 2 - Math.sqrt(nearest)) * scale + 0.5);
      if (cover) picture.set(px, py, look.line, cover);
    });
  }
  for (const [dotX, dotY, radius] of dots) {
    paint([[dotX, dotY]], radius + 1, (x, y, px, py) => {
      const cover = clamp((radius - Math.hypot(x - dotX, y - dotY)) * scale + 0.5);
      // Ciemne oko na ciemnej figurze byłoby niewidoczne.
      if (cover) picture.set(px, py, isWhite ? look.line : [226, 224, 220], cover);
    });
  }
}

const mixColors = (a: Rgb, b: Rgb, part: number): Rgb => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];

export function pieceTexture(scene: Phaser.Scene, piece: number, size: number): string {
  const name = `chess-${piece}-${size}`;
  if (scene.textures.exists(name)) return name;
  const picture = new Picture(size, size);
  paintPiece(picture, Math.abs(piece), piece > 0, size / 2, size * 0.94, size * 0.89);
  picture.addTo(scene, name);
  return name;
}
