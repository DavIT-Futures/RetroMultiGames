import type * as Phaser from 'phaser';
import { clamp, lightOn, Picture, ramp, shade, smoothstep, toRgb, type Ramp } from './paint';
import type { Body, CarModel } from './garage';
import { VIEW } from './view';

/**
 * Auta powstają z brył w trzech wymiarach, więc z każdej strony mają prawdziwy kształt i światło.
 * Wymiary są w jednostkach trasy: x w stronę przodu, y w prawo, z w górę.
 */

const DIRECTIONS = 48;
/** Ustawienia auta, po jednym rzędzie klatek: przód w dół lub w górę i przechył na boki. */
const POSES = [
  { pitch: 0, roll: 0 },
  { pitch: -0.3, roll: 0 },
  { pitch: 0.3, roll: 0 },
  { pitch: 0, roll: -0.27 },
  { pitch: 0, roll: 0.27 },
  { pitch: 0, roll: -0.65 },
  { pitch: 0, roll: 0.65 },
];
/** Auta są gęstsze niż trasa: tyle ich pikseli przypada na jednostkę trasy. */
export const CAR_DETAIL = 4;
/** Bok klatki w pikselach rysunku. */
const FRAME = 132;
/** Tyle klatek mieści się w jednym rzędzie arkusza, żeby był mniejszy niż limit tekstur w telefonach. */
const COLUMNS = 24;
export const SHADOW_IMAGE = 'race-shadow';
export const carImage = ({ id }: CarModel): string => `race-car-${id}`;
export const portraitImage = ({ id }: CarModel): string => `race-portrait-${id}`;

const INK = toRgb(0x0b0814);
const GLASS = ramp(0x081428, 0x16406c, 0x4c94c4, 0xe0fcff);
const TYRE = ramp(0x06060a, 0x17171f, 0x34343f, 0x70707e);
const RIM = ramp(0x34343f, 0x9a9aa8, 0xe4e4ee, 0xffffff);
const DARK = ramp(0x07070c, 0x1c1c26, 0x484858);
const CHROME = ramp(0x2c3044, 0x8890a8, 0xdce4f4, 0xffffff);
const LAMP = ramp(0xc89a3c, 0xfff0a8, 0xffffff);
const TAIL = ramp(0x6c0814, 0xe82030, 0xff9c8c);
const SKIN = ramp(0x8a4a2c, 0xe8a878, 0xffe0c0);

type Part = 'body' | 'accent' | 'glass' | 'tyre' | 'rim' | 'dark' | 'chrome' | 'lamp' | 'tail' | 'skin';
/** Mówi, z czego jest dany punkt, albo null, gdy nic tam nie ma. */
type Solid = (x: number, y: number, z: number) => Part | null;

/** Wysokość łamanej w danym miejscu. Poza końcami nie ma nic. */
function profile(points: [number, number][], x: number): number {
  if (x < points[0]![0] || x > points.at(-1)![0]) return -1;
  const i = Math.max(1, points.findIndex(([px]) => px >= x));
  const [ax, az] = points[i - 1]!;
  const [bx, bz] = points[i]!;
  return az + ((bz - az) * (x - ax)) / (bx - ax || 1);
}

interface Hull {
  /** Górna krawędź nadwozia od tyłu do przodu. */
  top: [number, number][];
  /** Połowa szerokości od tyłu do przodu. */
  half: [number, number][];
  bottom: number;
}

/** Przekrój bryły w jednym miejscu jej długości. */
interface Slice {
  top: number;
  half: number;
  bottom: number;
}

const sliceOf = ({ top, half, bottom }: Hull, x: number): Slice => ({ top: profile(top, x), half: profile(half, x), bottom });

function isInside({ top, half, bottom }: Slice, y: number, z: number): boolean {
  if (z < bottom || z > top || half <= 0) return false;
  const wide = Math.abs(y) / half;
  // Krawędzie u góry są zaokrąglone.
  return wide <= 1 && z <= top - wide ** 5 * 1.1;
}

const box = (x: number, y: number, z: number, [x0, x1]: [number, number], [y0, y1]: [number, number], [z0, z1]: [number, number]): boolean =>
  x >= x0 && x <= x1 && Math.abs(y) >= y0 && Math.abs(y) <= y1 && z >= z0 && z <= z1;

function wheel(x: number, y: number, z: number, at: number, radius: number, from: number, to: number): Part | null {
  const wide = Math.abs(y);
  if (wide < from || wide > to) return null;
  const distance = Math.hypot(x - at, z - radius);
  if (distance > radius) return null;
  if (wide > to - 0.5) {
    if (distance < radius * 0.22) return 'chrome';
    if (distance < radius * 0.62) return 'rim';
  }
  return 'tyre';
}

interface Design {
  hull: Hull;
  cabin?: Hull;
  wheels: { at: [number, number]; radius: number; from: number; to: number; rearRadius?: number };
  /** Paski, spojlery, lampy i reszta ozdób. */
  extras?: Solid;
  /** Co jest pomalowane drugą barwą na nadwoziu. */
  paint?: (x: number, y: number, z: number) => boolean;
}

const stripes = (_x: number, y: number) => Math.abs(y) > 0.7 && Math.abs(y) < 2;

/** Wysokie auto z dużą kabiną, wspólne dla dwóch SUV-ów. */
const SUV: Hull = { top: [[-10.6, 6.2], [3.6, 6.2], [9.4, 5.6], [10.6, 4.4]], half: [[-10.6, 4.8], [-6.4, 5.3], [0, 4.9], [6.6, 5.3], [10.6, 4.5]], bottom: 2.3 };
const SUV_CABIN: Hull = { top: [[-10, 6], [-9, 10.2], [1, 10.3], [5, 6]], half: [[-10, 4.4], [5, 4.5]], bottom: 5.6 };
const SUV_WHEELS: Design['wheels'] = { at: [-6.6, 6.6], radius: 3, from: 3.8, to: 5.8 };

const DESIGNS: Record<Body, Design> = {
  coupe: {
    hull: { top: [[-11, 4.6], [-10, 5.2], [2, 4.9], [8, 4], [11, 2.9]], half: [[-11, 4.6], [-7, 5.4], [0, 4.9], [6, 5.2], [11, 3.6]], bottom: 1.3 },
    cabin: { top: [[-8.5, 5], [-4, 7.8], [-0.5, 7.9], [4.5, 4.6]], half: [[-8.5, 3.6], [4.5, 4.1]], bottom: 4 },
    wheels: { at: [-6.6, 6.6], radius: 2.4, from: 3.6, to: 5.7 },
    paint: stripes,
    extras: (x, y, z) => (box(x, y, z, [-11.4, -9.4], [0, 5.2], [6.8, 7.5]) ? 'accent' : box(x, y, z, [-10.6, -9.8], [2.6, 3.2], [5, 7]) ? 'dark' : null),
  },
  hatch: {
    hull: { top: [[-9, 5.4], [-8, 5.8], [3, 5.4], [8, 4.7], [9.3, 3.6]], half: [[-9, 4.7], [-6, 5.3], [6, 5.3], [9.3, 4.4]], bottom: 1.5 },
    cabin: { top: [[-9, 5], [-7.6, 8.8], [0.5, 9], [4.4, 5]], half: [[-9, 4.3], [4.4, 4.4]], bottom: 4.5 },
    wheels: { at: [-5.8, 5.8], radius: 2.4, from: 3.6, to: 5.6 },
    paint: (_x, y, z) => z < 2.6 || Math.abs(y) < 1.3,
    extras: (x, y, z) => (box(x, y, z, [-10, -7.6], [0, 4], [8.6, 9.3]) ? 'accent' : box(x, y, z, [4, 6.6], [0, 1.8], [5, 5.9]) ? 'dark' : null),
  },
  touring: {
    hull: { top: [[-11, 5.2], [3, 5.2], [9, 4.6], [10.6, 3.2]], half: [[-11, 5], [-7, 5.8], [-3, 5.2], [3, 5.2], [7, 5.8], [10.6, 5]], bottom: 1 },
    cabin: { top: [[-8, 5], [-5, 8.2], [0, 8.3], [4, 5]], half: [[-8, 4], [4, 4.4]], bottom: 4.5 },
    wheels: { at: [-6.8, 6.8], radius: 2.6, from: 3.6, to: 6.1 },
    paint: (x, y, z) => Math.abs(y) < 1.1 || (x > 8 && z < 3),
    extras: (x, y, z) =>
      box(x, y, z, [-12, -9.6], [0, 5.8], [7.8, 8.6])
        ? 'accent'
        : box(x, y, z, [-11, -10], [2.4, 3.1], [5, 8])
          ? 'dark'
          : box(x, y, z, [9.6, 11.8], [0, 5.4], [1, 1.7])
            ? 'accent'
            : null,
  },
  kart: {
    hull: { top: [[-8, 3], [-3, 2.6], [4, 2.6], [9, 3.4], [10, 2.6]], half: [[-8, 3], [-4, 3.6], [3, 2.6], [8, 3.4], [10, 3]], bottom: 1 },
    wheels: { at: [-6, 6.4], radius: 2, rearRadius: 2.5, from: 3.6, to: 6.4 },
    paint: (x, y) => [[-6, 1.6], [-1, 2.6], [4, 0.8], [8, 1.8]].some(([dx, dy]) => Math.hypot(x - dx!, Math.abs(y) - dy!) < 0.95),
    // Rura ramy, fotel, kierowca w kasku, kierownica i silnik z boku.
    extras: (x, y, z) => {
      if (Math.hypot(x + 2, y, z - 7.6) < 2.1) return x > -0.9 && z > 6.8 && z < 8.4 ? 'glass' : 'body';
      if (Math.hypot((x + 2) / 1.5, y / 2, (z - 4.6) / 2.2) < 1) return 'accent';
      if (box(x, y, z, [-4.8, -3.8], [0, 2.2], [2.4, 6.4]) || box(x, y, z, [-4.6, 0], [1.8, 2.4], [2.4, 3.8])) return 'dark';
      if (Math.abs(x - 1.6) < 0.5 && Math.hypot(y, z - 4.8) < 1.5) return 'dark';
      if (box(x, y, z, [-6.6, -3.4], [2.6, 4.6], [2.4, 5]) && y > 0) return z > 4.2 ? 'chrome' : 'dark';
      if (box(x, y, z, [-9, -8.2], [0, 5.4], [1.6, 2.6]) || box(x, y, z, [10, 11], [0, 4.4], [1.2, 2.4])) return 'dark';
      return box(x, y, z, [-3, 3], [4.4, 5.4], [1.2, 2.6]) ? 'body' : null;
    },
  },
  buggy: {
    hull: { top: [[-9, 4], [-3, 4.4], [4, 4.2], [9.6, 2.8]], half: [[-9, 2.6], [-3, 3.4], [3, 3.2], [9.6, 1.5]], bottom: 2 },
    wheels: { at: [-6.6, 6.8], radius: 2.6, rearRadius: 3.4, from: 3.8, to: 6.4 },
    paint: (_x, y) => Math.abs(y) < 0.9,
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      // Rurowa klatka: dwa pałąki i belki dachu.
      const isTube = wide > 2.2 && wide < 3.1;
      const hoop = (at: number) => Math.abs(x - at) < 0.5 && ((isTube && z > 4 && z < 9.2) || (wide < 3.1 && z > 8.4 && z < 9.2));
      if (hoop(-3.6) || hoop(1)) return 'accent';
      if (isTube && x > -3.6 && x < 1 && z > 8.4 && z < 9.2) return 'accent';
      if (box(x, y, z, [-8.6, -4.6], [0, 2.2], [4, 6.4])) return z > 5.6 ? 'chrome' : 'dark';
      if (Math.hypot(x + 1.4, y, z - 6.6) < 1.5) return 'chrome';
      if (Math.hypot(x + 1.4, y, z - 5) < 1.7) return 'dark';
      if (box(x, y, z, [0.8, 1.8], [0.6, 2], [9.2, 10])) return 'lamp';
      return box(x, y, z, [-7, 7], [3, 4], [2.6, 3.2]) && Math.abs(Math.abs(x) - 6.6) < 0.5 ? 'dark' : null;
    },
  },
  plow: {
    hull: { top: [[-10, 5.4], [-2, 5.4], [-1.9, 6.4], [6, 6.2], [8.6, 5.6]], half: [[-10, 5.2], [8.6, 5]], bottom: 2 },
    cabin: { top: [[-2, 6], [-1.4, 10.4], [3, 10.4], [4.6, 6]], half: [[-2, 4.6], [4.6, 4.6]], bottom: 5.6 },
    wheels: { at: [-6, 5.4], radius: 3, from: 3.8, to: 5.9 },
    paint: (x, _y, z) => z < 3.4 && Math.floor((x + 20) / 1.8) % 2 === 0,
    extras: (x, y, z) => {
      // Wygięty lemiesz z przodu i skrzynia z piaskiem.
      const blade = 10.4 + ((z - 3.4) / 3) ** 2 * 0.7 - Math.abs(y) * 0.12;
      if (Math.abs(y) < 7 && z > 0.5 && z < 6.4 && Math.abs(x - blade) < 0.7) return z > 5.6 || z < 1.3 ? 'dark' : Math.floor((y + 20) / 2.4) % 2 ? 'accent' : 'chrome';
      if (box(x, y, z, [-10, -2.6], [4.2, 5.2], [5, 7.4]) || box(x, y, z, [-10, -9.2], [0, 5.2], [5, 7.4])) return 'body';
      if (box(x, y, z, [-9.2, -2.6], [0, 4.2], [5, 6.6 - Math.abs(x + 6) * 0.2])) return 'skin';
      return box(x, y, z, [0, 1.6], [0.6, 2.6], [10.2, 11.4]) ? 'lamp' : null;
    },
  },
  rally: {
    hull: { top: [[-10, 6.3], [2.6, 6.1], [8.4, 5.4], [10.4, 4.2]], half: [[-10, 5], [-6.4, 5.7], [-3, 5.1], [3, 5.1], [6.4, 5.7], [10.4, 4.6]], bottom: 2.5 },
    cabin: { top: [[-9, 6.1], [-7, 9.3], [0, 9.5], [4, 5.9]], half: [[-9, 4.2], [4, 4.4]], bottom: 5.6 },
    wheels: { at: [-6.4, 6.4], radius: 3.1, from: 3.6, to: 6.1 },
    paint: (x, y, z) => (x + z * 0.8 < -1 && Math.abs(y) > 2) || (x > 4 && Math.abs(y) < 2.2),
    extras: (x, y, z) => {
      if (box(x, y, z, [-11, -8.4], [0, 5], [9.8, 10.6])) return 'accent';
      if (box(x, y, z, [-10, -9], [3, 3.7], [6.2, 10])) return 'dark';
      // Cztery dodatkowe reflektory na masce.
      if (box(x, y, z, [8.8, 10.2], [0.5, 3.6], [5, 6.8]) && Math.abs(y) % 1.7 > 0.3) return x > 9.6 ? 'lamp' : 'dark';
      return box(x, y, z, [-3, -1.4], [0, 1.6], [9.4, 10.4]) ? 'accent' : null;
    },
  },
  surfer: {
    hull: SUV,
    cabin: SUV_CABIN,
    wheels: SUV_WHEELS,
    paint: (_x, _y, z) => z > 9 || z < 3.4,
    // Deska surfingowa na bagażniku dachowym.
    extras: (x, y, z) => {
      const half = 1.9 * Math.sqrt(Math.max(0, 1 - ((x + 1.6) / 9.4) ** 2));
      if (Math.abs(y - 1.2) < half && z > 11.4 && z < 12.3) return Math.abs(y - 1.2) < 0.45 ? 'tail' : 'lamp';
      return box(x, y, z, [-6.8, -6], [0, 3.8], [10, 11.5]) || box(x, y, z, [0, 0.8], [0, 3.8], [10, 11.5]) ? 'dark' : null;
    },
  },
  patrol: {
    hull: SUV,
    cabin: SUV_CABIN,
    wheels: SUV_WHEELS,
    paint: (x, y, z) => z > 9 || (x > -5 && x < 3.4 && Math.abs(y) > 4 && z > 3),
    // Na dachu koguty, z jednej strony czerwony, a z drugiej niebieski. Z przodu orurowanie.
    extras: (x, y, z) => {
      if (box(x, y, z, [-1.8, 0], [0.7, 3.6], [10.6, 11.9])) return y > 0 ? 'tail' : 'glass';
      if (box(x, y, z, [-2, 0.2], [0, 3.7], [10.1, 10.7])) return 'dark';
      return box(x, y, z, [10.2, 11.4], [0, 3.4], [2.6, 3.4]) || box(x, y, z, [10.2, 11.4], [2, 2.8], [2.2, 6.2]) ? 'chrome' : null;
    },
  },
  boxy: {
    hull: { top: [[-10.4, 6.8], [3.4, 6.8], [9.8, 6.6], [10.2, 5.6]], half: [[-10.4, 4.9], [10.2, 4.8]], bottom: 2.6 },
    cabin: { top: [[-10.2, 6.6], [-10, 11.2], [2.6, 11.2], [3.6, 6.6]], half: [[-10.2, 4.6], [3.6, 4.6]], bottom: 6.2 },
    wheels: { at: [-6.4, 6.6], radius: 3.1, from: 3.9, to: 6 },
    paint: (_x, _y, z) => z > 10 || (z > 4 && z < 4.7),
    // Zapasowe koło na tylnych drzwiach, bagażnik, progi i światła na dachu.
    extras: (x, y, z) => {
      const spare = Math.hypot(y, z - 6.6);
      if (x > -12.2 && x < -10.3 && spare < 2.7) return x < -11.8 && spare < 1.5 ? 'rim' : 'tyre';
      if (box(x, y, z, [-9, 1.6], [3.8, 4.4], [11.4, 12.2]) || (box(x, y, z, [-9, 1.6], [0, 4], [11.4, 11.9]) && (x + 20) % 2.6 < 0.7)) return 'dark';
      if (box(x, y, z, [1.6, 2.6], [0.5, 4], [11.4, 12.7]) && Math.abs(y) % 1.7 > 0.4) return 'lamp';
      if (box(x, y, z, [-3.4, 3.4], [4.8, 5.8], [2, 2.8])) return 'dark';
      return box(x, y, z, [10, 11.2], [0, 4.8], [2.6, 3.8]) ? 'dark' : null;
    },
  },
  limo: {
    hull: { top: [[-11, 6.2], [-9, 6.8], [3.4, 6.6], [9.6, 5.8], [11, 4.4]], half: [[-11, 4.6], [-6.6, 5.5], [0, 5], [6.8, 5.5], [11, 4.4]], bottom: 1.9 },
    cabin: { top: [[-10, 6.4], [-7.6, 9.8], [0.4, 10], [5, 6]], half: [[-10, 4.2], [5, 4.4]], bottom: 5.8 },
    wheels: { at: [-6.8, 6.8], radius: 2.9, from: 3.8, to: 5.8 },
    paint: (_x, y, z) => z > 9.2 && Math.abs(y) < 2.6,
    // Chromowana kratka, listwy, relingi i spojler nad szybą.
    extras: (x, y, z) => {
      if (box(x, y, z, [10.2, 11.5], [0, 2.4], [2.8, 5])) return Math.floor(y * 1.7 + 20) % 2 ? 'chrome' : 'dark';
      if (box(x, y, z, [-4, 4], [4.9, 5.5], [2.2, 2.9])) return 'chrome';
      if (box(x, y, z, [-7, 0.4], [3.4, 3.9], [9.8, 10.6])) return 'chrome';
      return box(x, y, z, [-10, -7.4], [0, 3.8], [9.7, 10.3]) ? 'body' : null;
    },
  },
  wedge: {
    hull: { top: [[-11, 5.8], [-4, 5.6], [3, 4.6], [11.6, 1.9]], half: [[-11, 5.4], [-5, 5.6], [4, 5.2], [11.6, 4.4]], bottom: 1.1 },
    cabin: { top: [[-7, 5.6], [-3.4, 7.6], [-0.6, 7.6], [5.6, 4]], half: [[-7, 4], [5.6, 4]], bottom: 4 },
    wheels: { at: [-6.8, 7], radius: 2.4, from: 3.8, to: 5.8 },
    paint: (x, y, z) => (z > 2.6 && z < 3.4) || (x > 6 && Math.abs(y) < 0.7),
    extras: (x, y, z) => {
      if (box(x, y, z, [-12, -9], [0, 6], [8, 8.7])) return 'body';
      if (box(x, y, z, [-11, -9.6], [4.6, 5.3], [5.4, 8.1])) return 'accent';
      return box(x, y, z, [-10, -7.4], [0, 3.6], [5.6, 6.1]) && Math.floor(x * 1.6 + 40) % 2 ? 'dark' : null;
    },
  },
  muscle: {
    hull: { top: [[-11.4, 4.8], [-10.6, 5.8], [-3, 5.6], [10, 5.3], [11.4, 4.2]], half: [[-11.4, 4.8], [-7, 5.7], [0, 5], [11.4, 4.9]], bottom: 1.6 },
    cabin: { top: [[-9, 5.6], [-4.6, 8.4], [-1.4, 8.5], [1.6, 5.4]], half: [[-9, 3.6], [1.6, 4.3]], bottom: 5 },
    wheels: { at: [-6.8, 7], radius: 2.5, rearRadius: 3, from: 3.4, to: 6 },
    // Płomienie od przodu.
    paint: (x, y, z) => x > 5 - Math.abs(Math.sin(y * 1.5 + z)) * 5 && x < 10.6,
    extras: (x, y, z) => {
      if (box(x, y, z, [3.4, 7], [0, 1.7], [5, 7])) return z > 6.2 ? 'chrome' : 'dark';
      if (box(x, y, z, [4, 6.4], [0.3, 1.2], [7, 7.8])) return 'dark';
      return box(x, y, z, [-6, 2], [5, 5.9], [1.4, 2.4]) ? 'chrome' : null;
    },
  },
  monster: {
    hull: { top: [[-9, 8.6], [-2, 8.6], [3, 8.8], [8, 8.2], [9.4, 7]], half: [[-9, 4.6], [9.4, 4.4]], bottom: 5 },
    cabin: { top: [[-3.4, 8.6], [-2.6, 12], [2, 12.1], [5, 8.6]], half: [[-3.4, 4], [5, 4.1]], bottom: 8 },
    wheels: { at: [-6.2, 6.4], radius: 4.3, from: 3.8, to: 7.4 },
    paint: (x, y, z) => Math.sin(x * 1.1 + z) + Math.sin(y * 1.4 + x * 0.5) > 0.9,
    extras: (x, y, z) => {
      if (box(x, y, z, [-7, 7], [1.6, 2.6], [3.6, 5])) return 'chrome';
      if (box(x, y, z, [-8.4, -3.6], [0, 3.6], [8, 8.8])) return 'dark';
      return box(x, y, z, [-3, -2], [0.6, 3.4], [12, 13.2]) && Math.abs(y) % 1.5 > 0.4 ? 'lamp' : null;
    },
  },
  formula: {
    hull: { top: [[-10.6, 5.2], [-5, 6.6], [-2.4, 4.8], [3, 4.2], [12, 2.4]], half: [[-10.6, 1.4], [-6, 2.8], [-1, 3.8], [3, 2.2], [12, 0.9]], bottom: 1 },
    wheels: { at: [-7.4, 7], radius: 2.7, rearRadius: 3.1, from: 4, to: 6.6 },
    paint: (x, y) => Math.abs(y) < 0.7 || (x > -5 && x < -1 && Math.abs(y) > 2.8),
    extras: (x, y, z) => {
      if (box(x, y, z, [-12.4, -10.2], [0, 5], [6.8, 7.5]) || box(x, y, z, [-12.4, -10.2], [4.5, 5], [3.4, 7.5])) return 'accent';
      if (box(x, y, z, [10.6, 12.6], [0, 5.8], [1.1, 1.8])) return 'accent';
      if (Math.hypot(x + 0.6, y, z - 5.6) < 1.45) return z > 5.2 && x > 0.1 ? 'glass' : 'lamp';
      if (box(x, y, z, [-2.4, 1.6], [0, 1.5], [4, 5])) return 'dark';
      return box(x, y, z, [6.7, 7.3], [1, 4.2], [2.4, 2.9]) || box(x, y, z, [-7.8, -7], [1, 4.2], [2.6, 3.2]) ? 'dark' : null;
    },
  },
  rover: {
    hull: { top: [[-10, 5.4], [-9, 6], [7, 6], [10, 4.6]], half: [[-10, 4.2], [-6, 5], [6, 5], [10, 3.6]], bottom: 3.2 },
    wheels: { at: [-7, 7], radius: 3, from: 4.2, to: 7 },
    paint: (x, y, z) => (z > 4 && z < 4.9) || (x < -5 && Math.abs(y) > 3.6),
    extras: (x, y, z) => {
      const middle = wheel(x, y, z, 0, 3, 4.2, 7);
      if (middle) return middle;
      // Szklana kopuła z kierowcą, panel słoneczny i antena.
      const dome = Math.hypot((x - 2) / 5, y / 4.2, (z - 5.6) / 5);
      if (z > 5.6 && dome < 1) return 'glass';
      if (box(x, y, z, [-9.6, -4], [0, 5.8], [7.6, 8.2])) return Math.abs(x + 6.8) < 0.3 || Math.abs(y) < 0.3 ? 'chrome' : 'glass';
      if (Math.hypot(x + 7, y) < 0.7 && z > 5 && z < 8) return 'dark';
      if (Math.hypot(x + 3.2, y - 3.4) < 0.4 && z > 5 && z < 13) return 'chrome';
      return Math.hypot(x + 3.2, y - 3.4, z - 13) < 1 ? 'tail' : null;
    },
  },
  taxi: {
    hull: { top: [[-10.8, 4.6], [-10, 5.3], [3.4, 5.2], [9.4, 4.6], [10.6, 3.4]], half: [[-10.8, 4.5], [-6, 5], [6, 5], [10.6, 4.2]], bottom: 1.5 },
    cabin: { top: [[-7.8, 5], [-4.8, 8.5], [1, 8.6], [4.6, 5]], half: [[-7.8, 4], [4.6, 4.2]], bottom: 4.6 },
    wheels: { at: [-6.4, 6.4], radius: 2.4, from: 3.5, to: 5.4 },
    // Szachownica na drzwiach.
    paint: (x, y, z) => Math.abs(y) > 3.6 && z > 3 && z < 4.9 && x > -8 && x < 7 && (Math.floor(x + 20) + Math.floor(z - 3)) % 2 === 0,
    extras: (x, y, z) => (box(x, y, z, [-2.8, -0.6], [0, 2.2], [8.4, 10.2]) ? 'lamp' : box(x, y, z, [-3, -0.4], [0, 2.5], [8.4, 8.9]) ? 'accent' : null),
  },
  tractor: {
    hull: { top: [[-7, 5], [-1, 6.6], [6, 6.4], [9, 5.8]], half: [[-7, 2.6], [0, 2.4], [9, 1.9]], bottom: 2.4 },
    cabin: { top: [[-7.4, 6], [-7, 11.4], [-1.6, 11.4], [-0.8, 6]], half: [[-7.4, 3], [-0.8, 3]], bottom: 4.6 },
    wheels: { at: [-4.8, 6.6], radius: 2.4, rearRadius: 4.4, from: 3.2, to: 6 },
    paint: (x, _y, z) => z > 10 || z < 3.2 || x > 8.2,
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      const over = Math.hypot(x + 4.8, z - 4.4);
      if (wide > 3 && wide < 6.2 && over > 4.7 && over < 5.5 && z > 6) return 'accent';
      if (Math.hypot(x - 3.6, y - 1) < 0.6 && z > 6 && z < 11) return z > 10 ? 'dark' : 'chrome';
      return box(x, y, z, [6.2, 7], [1, 3.6], [2, 2.8]) ? 'dark' : null;
    },
  },
  pickup: {
    hull: { top: [[-11.4, 4.4], [-2.4, 4.4], [-2.3, 6], [4, 5.8], [9.4, 5.2], [10.6, 4]], half: [[-11.4, 4.9], [9, 5], [10.6, 4.3]], bottom: 1.9 },
    cabin: { top: [[-2.6, 5.8], [-2, 9.4], [2, 9.4], [4.8, 5.6]], half: [[-2.6, 4.3], [4.8, 4.4]], bottom: 5 },
    wheels: { at: [-6.8, 6.6], radius: 2.9, from: 3.6, to: 5.8 },
    paint: (_x, _y, z) => z < 3,
    // Burty skrzyni, a w niej kłody drewna.
    extras: (x, y, z) => {
      if (box(x, y, z, [-11.4, -2.6], [4.2, 4.9], [4, 6.4]) || box(x, y, z, [-11.4, -10.8], [0, 4.9], [4, 6.4])) return 'body';
      const logs = [[-2.6, 5.6], [0, 5.6], [2.6, 5.6], [-1.3, 7.7], [1.3, 7.7]] as const;
      for (const [side, height] of logs) {
        const away = Math.hypot(y - side, z - height);
        if (away < 1.25 && x > -12.4 && x < -3) return x < -11.9 && away < 0.9 ? 'lamp' : 'skin';
      }
      return box(x, y, z, [-0.6, 0.4], [0.6, 3.6], [9.4, 10.5]) && Math.abs(y) % 1.6 > 0.4 ? 'lamp' : null;
    },
  },
  hotrod: {
    hull: { top: [[-9.6, 4.6], [-8, 6], [-1, 6], [-0.6, 4.6], [9, 4.2], [10, 3.6]], half: [[-9.6, 3.4], [-6, 3.9], [-1, 3.6], [4, 2.2], [10, 1.8]], bottom: 1.8 },
    cabin: { top: [[-7.6, 5.8], [-7, 8.8], [-1.8, 8.8], [-0.4, 5.8]], half: [[-7.6, 3.3], [-0.4, 3.1]], bottom: 5 },
    wheels: { at: [-6.4, 8], radius: 2.3, rearRadius: 3.6, from: 3.7, to: 6.6 },
    // Płomienie wzdłuż wąskiego nosa.
    paint: (x, y, z) => x > 1 - Math.abs(Math.sin(y * 1.8 + z * 1.4)) * 6 && x < 9,
    extras: (x, y, z) => {
      if (box(x, y, z, [1.4, 6], [0, 1.5], [4, 6.4])) return Math.floor(x * 1.4 + 20) % 2 ? 'chrome' : 'dark';
      if (box(x, y, z, [2, 5.4], [0.3, 1.3], [6.4, 7.6])) return 'chrome';
      // Rury wydechowe po bokach silnika.
      if (Math.hypot(Math.abs(y) - 3 - (4 - x) * 0.12, z - 3.4) < 0.55 && x > -3 && x < 5) return 'chrome';
      return box(x, y, z, [7.6, 8.4], [1, 4], [2, 2.7]) ? 'dark' : null;
    },
  },
  ambulance: {
    hull: { top: [[-11.4, 6], [6, 6], [9.6, 5.2], [11, 4]], half: [[-11.4, 5.1], [9, 5], [11, 4.3]], bottom: 1.7 },
    cabin: { top: [[1.8, 6], [2.2, 9.8], [4.8, 9.8], [8.4, 5.6]], half: [[1.8, 4.5], [8.4, 4.5]], bottom: 5.4 },
    wheels: { at: [-7, 7], radius: 2.6, from: 3.7, to: 5.5 },
    paint: (_x, _y, z) => z > 3.4 && z < 4.8,
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      if (box(x, y, z, [0.2, 1.6], [0.8, 3.8], [11.4, 12.6])) return y > 0 ? 'tail' : 'glass';
      if (!box(x, y, z, [-11.4, 2], [0, 5.1], [5, 11.5])) return null;
      // Zielony krzyż na dachu i na bokach zabudowy.
      const isCross = (a: number, b: number) => (Math.abs(a) < 0.9 && Math.abs(b) < 2.6) || (Math.abs(b) < 0.9 && Math.abs(a) < 2.6);
      if (z > 10.9 && isCross(x + 5, y)) return 'accent';
      return wide > 4.6 && isCross(x + 5, z - 8.3) ? 'accent' : 'body';
    },
  },
  safari: {
    hull: { top: [[-9.6, 6.2], [2.4, 6.2], [8.6, 6], [9.6, 5]], half: [[-9.6, 4.6], [9.6, 4.4]], bottom: 2.6 },
    cabin: { top: [[-9.2, 6], [-8.8, 10.2], [1.6, 10.2], [3, 6]], half: [[-9.2, 4.2], [3, 4.2]], bottom: 5.8 },
    wheels: { at: [-6, 6.2], radius: 3.2, from: 3.8, to: 6.2 },
    // Pasy zebry.
    paint: (x, y, z) => Math.sin(x * 1.5 + Math.sin(y * 0.9 + z * 0.8) * 1.2) > 0.35,
    // Koło na masce, bagażnik na dachu i rura do brodzenia.
    extras: (x, y, z) => {
      const spare = Math.hypot(x - 6, y);
      if (spare < 2.3 && z > 5.8 && z < 7.2) return spare < 1 ? 'rim' : 'tyre';
      if (box(x, y, z, [-7.8, -4.6], [0, 3], [10.2, 12])) return 'skin';
      if (box(x, y, z, [-3.8, -0.8], [0.4, 3], [10.2, 11.6])) return 'dark';
      if (box(x, y, z, [-8.4, 1], [3.4, 4], [10.2, 11])) return 'chrome';
      if (box(x, y, z, [2.8, 3.6], [4.3, 5], [5, 11.4]) && y > 0) return 'dark';
      return box(x, y, z, [9.4, 10.6], [0, 4.4], [2.8, 3.6]) ? 'dark' : null;
    },
  },
  fire: {
    hull: { top: [[-12, 8], [3.4, 8], [3.6, 7], [10.8, 6.6], [11.6, 5]], half: [[-12, 5.2], [10.6, 5.2], [11.6, 4.8]], bottom: 2 },
    cabin: { top: [[3.4, 6.6], [3.8, 10.4], [9, 10.4], [11.2, 6]], half: [[3.4, 4.9], [11.2, 4.9]], bottom: 5.6 },
    wheels: { at: [-7, 7.4], radius: 2.9, from: 3.8, to: 5.8 },
    paint: (x, _y, z) => (z > 4.2 && z < 5) || (x > 11 && z < 3.2),
    // Drabina na dachu, koguty i rolety schowków na bokach.
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      if (box(x, y, z, [6, 7.6], [0.8, 4], [10.3, 11.6])) return y > 0 ? 'glass' : 'tail';
      if (box(x, y, z, [-13, 5], [1.4, 2.1], [10.4, 11.3])) return 'chrome';
      if (box(x, y, z, [-13, 5], [0, 1.6], [10.6, 11.1]) && Math.floor((x + 20) * 0.8) % 2 === 0) return 'chrome';
      if (box(x, y, z, [-10, -9.2], [0, 1.8], [7.8, 10.5]) || box(x, y, z, [1.4, 2.2], [0, 1.8], [7.8, 10.5])) return 'dark';
      return wide > 5 && wide < 5.4 && z > 5.6 && z < 7.4 && x > -11 && x < 2.6 && (x + 20) % 4.4 > 0.7 ? 'chrome' : null;
    },
  },
  prototype: {
    hull: { top: [[-12.6, 4.4], [-7, 5], [-3, 4], [2, 3.6], [6.6, 4.4], [12.4, 1.7]], half: [[-12.6, 5.4], [-6, 5.8], [0, 5.2], [6.6, 5.8], [12.4, 4.8]], bottom: 0.9 },
    cabin: { top: [[-6.6, 4.4], [-2.6, 7.2], [0.4, 7.3], [4.4, 3.6]], half: [[-6.6, 1.6], [-1, 2.9], [4.4, 2.6]], bottom: 3 },
    wheels: { at: [-7.6, 7], radius: 2.6, from: 4, to: 5.9 },
    paint: (x, y) => Math.abs(y - x * 0.12) < 1 || (Math.abs(y) > 4.6 && x > -4 && x < 4),
    // Płetwa za kabiną i szeroki spojler.
    extras: (x, y, z) => {
      if (Math.abs(y) < 0.35 && x > -12 && x < -3 && z > 4 && z < 7 + (x + 3) * 0.05) return 'accent';
      if (box(x, y, z, [-13.2, -11], [0, 5.8], [7.2, 7.9]) || box(x, y, z, [-13.2, -10.8], [5.2, 5.8], [4, 7.9])) return 'accent';
      return null;
    },
  },
  roadster: {
    hull: { top: [[-10, 4.6], [-7, 5.4], [-4.4, 5], [1.4, 5], [7, 4.6], [10.4, 2.9]], half: [[-10, 3.8], [-6.4, 5.2], [0, 4.6], [6.4, 5.2], [10.4, 3.4]], bottom: 1.4 },
    wheels: { at: [-6.2, 6.4], radius: 2.4, from: 3.6, to: 5.5 },
    paint: (x, y) => Math.abs(y) < 1.4 && x > 2.4,
    // Bez dachu: fotele, kierowca w kasku, niska szyba i pałąki.
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      if (Math.hypot(x + 1.8, y + 1.9, z - 7.4) < 1.45) return x > -1 ? 'glass' : 'accent';
      if (Math.hypot(x + 1.8, y + 1.9, z - 5.4) < 1.6) return 'dark';
      if (x > 1.4 && x < 2.4 && wide < 3.9 && z > 4.6 && z < 7 && Math.abs(x - 2.6 + (z - 4.6) * 0.42) < 0.6) return z > 6.6 || wide > 3.5 ? 'chrome' : 'glass';
      if (box(x, y, z, [-4.8, -3.8], [0.8, 3], [4.8, 7.4]) && !box(x, y, z, [-5, -3.6], [1.4, 2.4], [4.8, 6.8])) return 'chrome';
      return box(x, y, z, [-3.8, 1.2], [0.4, 3.4], [4, 5.2]) ? 'dark' : null;
    },
  },
  dragster: {
    hull: { top: [[-10, 4.6], [-6, 6.4], [-3, 4.8], [2, 3.6], [13, 1.9]], half: [[-10, 2.2], [-5, 2.8], [0, 1.9], [13, 0.8]], bottom: 1 },
    wheels: { at: [-7.6, 11], radius: 1.8, rearRadius: 4.2, from: 3.2, to: 6.8 },
    paint: (x, y, z) => (Math.floor((x + 30) / 1.6) + Math.floor((y + 10) / 1.2)) % 2 === 0 && x > 1 && z > 1.6,
    extras: (x, y, z) => {
      if (box(x, y, z, [-13.2, -10.8], [0, 5.6], [9.4, 10.1]) || box(x, y, z, [-13.2, -10.6], [5, 5.6], [8.2, 10.6])) return 'accent';
      if (box(x, y, z, [-12, -10.6], [1.4, 2], [4, 9.6])) return 'chrome';
      if (Math.hypot(x + 1.4, y, z - 5.4) < 1.5) return x > -0.8 ? 'glass' : 'lamp';
      // Silnik za kierowcą, a z niego rury do góry.
      if (box(x, y, z, [-8, -4], [0, 2], [5, 7.4])) return z > 6.6 ? 'chrome' : 'dark';
      if (Math.abs(y) > 2 && Math.abs(y) < 3 && x > -8 && x < -4 && (x + 20) % 1.4 < 0.8 && z > 5 && z < 8.4) return 'chrome';
      return box(x, y, z, [10.6, 11.4], [0.6, 3.4], [1.4, 2]) ? 'dark' : null;
    },
  },
  phantom: {
    hull: { top: [[-12, 4.4], [-8, 5.4], [0, 5], [6, 3.8], [12.6, 1.6]], half: [[-12, 4], [-7, 6], [2, 5.4], [8, 4.4], [12.6, 1.2]], bottom: 1.2 },
    cabin: { top: [[-8.4, 5], [-4, 7.6], [1, 7.4], [7.6, 3.4]], half: [[-8.4, 1.8], [-2, 3.8], [7.6, 1.8]], bottom: 3.2 },
    wheels: { at: [-7, 6.6], radius: 2.3, from: 4, to: 5.7 },
    // Świecące linie wzdłuż nadwozia i dwie płetwy z tyłu.
    paint: (x, y, z) => (z > 2.6 && z < 3.3) || Math.abs(Math.abs(y) - 3.6 + Math.max(0, x) * 0.2) < 0.4,
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      if (wide > 4.2 && wide < 4.8 && x > -12.6 && x < -7 && z > 4 && z < 4.4 - (x + 7) * 0.85) return z > 8 ? 'accent' : 'body';
      return box(x, y, z, [-12.8, -11.6], [0.6, 3], [2.4, 3.8]) ? 'glass' : null;
    },
  },
  truck: {
    hull: { top: [[-12, 4.4], [-2.6, 4.4], [-2.5, 8], [5, 7.8], [10.8, 7.2], [11.8, 6]], half: [[-12, 2.8], [-2.6, 2.8], [-2.4, 5.1], [5, 5.1], [6, 4], [11.8, 3.8]], bottom: 2.2 },
    cabin: { top: [[-2.4, 8], [-2, 12.8], [3, 12.6], [5.4, 7.4]], half: [[-2.4, 4.8], [5.4, 4.8]], bottom: 6.6 },
    wheels: { at: [-7.6, 8.2], radius: 2.9, rearRadius: 3.1, from: 3, to: 6 },
    paint: (_x, y, z) => (z > 5 && z < 6) || Math.abs(y) < 0.9,
    extras: (x, y, z) => {
      const wide = Math.abs(y);
      // Dwa kominy, siodło na naczepę, kratka chłodnicy i zderzak.
      if (Math.hypot(x + 3.4, wide - 4) < 0.7 && z > 4 && z < 13.4) return z > 12.4 ? 'dark' : 'chrome';
      if (Math.hypot(x + 7.6, y) < 2.6 && z > 4.2 && z < 5.6) return 'dark';
      if (box(x, y, z, [11.6, 12.3], [0, 2.4], [3, 6.4])) return Math.floor(y * 1.6 + 20) % 2 ? 'chrome' : 'dark';
      if (box(x, y, z, [11.2, 12.6], [0, 5], [1.6, 3])) return 'chrome';
      if (box(x, y, z, [-1.6, 4.4], [4.6, 5.8], [2, 4])) return 'chrome';
      return box(x, y, z, [0.6, 1.6], [0.6, 4], [12.6, 13.4]) && wide % 1.7 > 0.6 ? 'lamp' : null;
    },
  },
};

/** Zwraca funkcję, która mówi, z czego jest punkt w przekroju auta w miejscu x. */
function cutAt({ hull, cabin, wheels, extras, paint }: Design, x: number): (y: number, z: number) => Part | null {
  const [rear, front] = wheels.at;
  const rearRadius = wheels.rearRadius ?? wheels.radius;
  const body = sliceOf(hull, x);
  const room = cabin && sliceOf(cabin, x);
  const highest = cabin ? cabin.top.reduce((most, [, height]) => Math.max(most, height), 0) : 0;
  const [end, nose] = [hull.top[0]![0], hull.top.at(-1)![0]];

  return (y, z) => {
    const away = Math.abs(y);
    const tyre = wheel(x, y, z, rear, rearRadius, wheels.from, wheels.to) ?? wheel(x, y, z, front, wheels.radius, wheels.from, wheels.to);
    if (tyre) return tyre;
    const extra = extras?.(x, y, z);
    if (extra) return extra;
    if (room && isInside(room, y, z) && z > hull.bottom + 2 && z > body.top + 0.1) {
      const isRoof = room.top > highest - 0.9 && z > highest - 1.1;
      // Słupki między szybami, a reszta kabiny to szkło.
      const isPillar = away / room.half > 0.82 && room.top < highest - 0.9 && z > room.top - 1.6;
      if (!isRoof && !isPillar) return 'glass';
      return paint?.(x, y, z) ? 'accent' : 'body';
    }
    if (!isInside(body, y, z)) return null;
    // Wnęki na koła.
    for (const [at, radius] of [[rear, rearRadius], [front, wheels.radius]] as const) {
      if (away > wheels.from - 0.3 && Math.hypot(x - at, z - radius) < radius + 0.5) return away < wheels.from ? 'dark' : null;
    }
    const wide = away / body.half;
    const high = (z - hull.bottom) / (Math.max(body.top, hull.bottom + 1) - hull.bottom);
    if (wide > 0.45 && wide < 0.94 && high > 0.42) {
      if (x > nose - 1.3) return 'lamp';
      if (x < end + 0.7) return 'tail';
    }
    if (x > nose - 0.7 && wide < 0.4 && high > 0.2 && high < 0.8) return 'dark';
    return paint?.(x, y, z) ? 'accent' : 'body';
  };
}

/** Punkt powierzchni razem z kierunkiem, w który jest zwrócony. */
interface Surface {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  parts: Part[];
}

/** Wycina z bryły samą powierzchnię, w siatce o podanym kroku. */
function surfaceOf(body: Body, step: number): Surface {
  const steps = carveSurface(body, step);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** To samo po kawałku, żeby nie zatrzymywać ekranu. */
function* carveSurface(body: Body, step: number): Generator<void, Surface> {
  const design = DESIGNS[body];
  const [columns, rows, layers] = [27, 16, 15].map((size) => Math.ceil(size / step) + 4) as [number, number, number];
  const grid: (Part | null)[] = new Array(columns * rows * layers).fill(null);
  /** To samo co grid, tylko szybsze do liczenia sąsiadów: 1 to puste miejsce. */
  const empty = new Uint8Array(grid.length).fill(1);
  const position = (i: number, j: number, k: number) => [(i + 0.5) * step - 13.5, (j + 0.5) * step - 8, (k - 1.5) * step] as const;
  const index = (i: number, j: number, k: number) => (k * rows + j) * columns + i;
  for (let i = 2; i < columns - 2; i++) {
    const cut = cutAt(design, position(i, 0, 0)[0]);
    for (let j = 2; j < rows - 2; j++) {
      const [, y] = position(i, j, 0);
      for (let k = 2; k < layers - 2; k++) {
        const part = cut(y, (k - 1.5) * step);
        if (!part) continue;
        grid[index(i, j, k)] = part;
        empty[index(i, j, k)] = 0;
      }
    }
    yield;
  }
  const points: number[][] = [];
  const parts: Part[] = [];
  const [ROW, LAYER] = [columns, columns * rows];
  for (let k = 2; k < layers - 2; k++) {
    for (let j = 2; j < rows - 2; j++) {
      for (let i = 2; i < columns - 2; i++) {
        const at = index(i, j, k);
        const part = grid[at];
        if (!part) continue;
        if (!(empty[at - 1]! | empty[at + 1]! | empty[at - ROW]! | empty[at + ROW]! | empty[at + LAYER]! | empty[at - LAYER]!)) continue;
        // Kierunek od pełnych sąsiadów do pustych.
        let [nx, ny, nz] = [0, 0, 0];
        for (let c = -2; c <= 2; c++) {
          for (let b = -2; b <= 2; b++) {
            const row = at + b * ROW + c * LAYER;
            for (let a = -2; a <= 2; a++) {
              if (!empty[row + a]) continue;
              nx += a;
              ny += b;
              nz += c;
            }
          }
        }
        const size = Math.hypot(nx, ny, nz) || 1;
        points.push([...position(i, j, k), nx / size, ny / size, nz / size]);
        parts.push(part);
      }
    }
    yield;
  }
  const column = (c: number) => Float32Array.from(points, (point) => point[c]!);
  return { x: column(0), y: column(1), z: column(2), nx: column(3), ny: column(4), nz: column(5), parts };
}

/** Barwa lakieru z ciemnym cieniem i jasnym blaskiem. */
function paintRamp(color: number): Ramp {
  const mix = (other: number, part: number) => {
    const [a, b] = [toRgb(color), toRgb(other)];
    return a.reduce((sum, value, i) => sum * 256 + Math.round(value + (b[i]! - value) * part), 0);
  };
  return ramp(mix(0x0c0628, 0.82), mix(0x140a3c, 0.45), color, mix(0xffffff, 0.35), mix(0xffffff, 0.9));
}

function colorsOf({ color, accent }: CarModel): Record<Part, Ramp> {
  return {
    body: paintRamp(color),
    accent: paintRamp(accent),
    glass: GLASS,
    tyre: TYRE,
    rim: RIM,
    dark: DARK,
    chrome: CHROME,
    lamp: LAMP,
    tail: TAIL,
    skin: SKIN,
  };
}

interface Pose {
  angle: number;
  pitch: number;
  /** Dodatni podnosi prawy bok. */
  roll?: number;
  /** Piksele rysunku na jednostkę trasy. */
  scale: number;
  centerX: number;
  centerY: number;
  /** Bok kwadratu, którym maluje się jeden punkt: przy dużym powiększeniu zakrywa szpary. */
  dot?: number;
}

/** Bufory są wspólne dla wszystkich rysunków, bo tworzenie ich w każdej klatce zacinało animację. */
let depthBuffer = new Float32Array(0);
let foundBuffer = new Int32Array(0);

/** Rysuje powierzchnię z bufora głębi: w każdym pikselu zostaje punkt najbliżej patrzącego. */
function draw(picture: Picture, surface: Surface, colors: Record<Part, Ramp>, { angle, pitch, roll = 0, scale, centerX, centerY, dot = 1 }: Pose): void {
  const [cos, sin, cosPitch, sinPitch] = [Math.cos(angle), Math.sin(angle), Math.cos(pitch), Math.sin(pitch)];
  const [cosRoll, sinRoll] = [Math.cos(roll), Math.sin(roll)];
  const { width, height } = picture;
  const size = width * height;
  if (depthBuffer.length < size) [depthBuffer, foundBuffer] = [new Float32Array(size), new Int32Array(size)];
  const [depths, found] = [depthBuffer, foundBuffer];
  depths.fill(-Infinity, 0, size);
  found.fill(-1, 0, size);
  const { x, y, z, nx, ny, nz, parts } = surface;
  for (let i = 0; i < parts.length; i++) {
    const right = y[i]! * cosRoll - z[i]! * sinRoll;
    const high = z[i]! * cosRoll + y[i]! * sinRoll;
    const forward = x[i]! * cosPitch - high * sinPitch;
    const up = high * cosPitch + x[i]! * sinPitch;
    const across = forward * cos - right * sin;
    const deep = forward * sin + right * cos;
    const px = Math.floor(centerX + across * scale);
    const py = Math.floor(centerY + (deep - up) * VIEW * scale);
    if (px < 0 || py < 0 || px >= width || py >= height) continue;
    const depth = deep + up;
    for (let at = py * width + px, row = 0; row < dot; row++, at += width) {
      for (let column = 0; column < dot; column++) {
        if (depth <= depths[at + column]! || px + column >= width) continue;
        depths[at + column] = depth;
        found[at + column] = i;
      }
    }
  }
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const i = found[py * width + px]!;
      if (i < 0) continue;
      const right = ny[i]! * cosRoll - nz[i]! * sinRoll;
      const high = nz[i]! * cosRoll + ny[i]! * sinRoll;
      const forward = nx[i]! * cosPitch - high * sinPitch;
      const up = high * cosPitch + nx[i]! * sinPitch;
      const across = forward * cos - right * sin;
      const deep = forward * sin + right * cos;
      const light = lightOn(across, (deep - up) * VIEW, (deep + up) * VIEW);
      const part = parts[i]!;
      const isShiny = part !== 'tyre' && part !== 'dark' && part !== 'skin';
      // Niebo odbija się w górnych powierzchniach, a błysk jest tylko tam, gdzie pada światło.
      const glint = isShiny ? smoothstep(0.9, 1, light) * 0.24 : 0;
      const glow = part === 'lamp' ? 0.3 : 0;
      picture.put(px, py, shade(colors[part], clamp(0.13 + light * 0.62 + glint + glow), px, py));
    }
  }
}

/** Arkusz auta na trasę: po kolei wszystkie kierunki w każdym ustawieniu. */
export function paintCar(scene: Phaser.Scene, model: CarModel): void {
  const name = carImage(model);
  if (scene.textures.exists(name)) return;
  const surface = surfaceOf(model.body, 0.72 / CAR_DETAIL);
  const colors = colorsOf(model);
  const sheet = new Picture(COLUMNS * FRAME, ((POSES.length * DIRECTIONS) / COLUMNS) * FRAME);
  POSES.forEach(({ pitch, roll }, row) => {
    for (let direction = 0; direction < DIRECTIONS; direction++) {
      const frame = new Picture(FRAME, FRAME);
      const angle = (direction / DIRECTIONS) * Math.PI * 2;
      draw(frame, surface, colors, { angle, pitch, roll, scale: CAR_DETAIL, centerX: FRAME / 2, centerY: FRAME / 2 });
      frame.finish(INK, { x: 0, y: 0, alpha: 0 });
      frame.smooth();
      const { x, y } = frameCorner(row * DIRECTIONS + direction);
      sheet.paste(frame, x, y);
    }
  });
  addFrames(scene, sheet, name, POSES.length);
}

/** Miękki cień w kształcie nadwozia, wspólny dla wszystkich aut. */
export function paintShadow(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHADOW_IMAGE)) return;
  const sheet = new Picture(COLUMNS * FRAME, (DIRECTIONS / COLUMNS) * FRAME);
  for (let direction = 0; direction < DIRECTIONS; direction++) {
    const corner = frameCorner(direction);
    const angle = (direction / DIRECTIONS) * Math.PI * 2;
    for (let py = 0; py < FRAME; py++) {
      for (let px = 0; px < FRAME; px++) {
        const across = (px + 0.5 - FRAME / 2) / CAR_DETAIL;
        const deep = (py + 0.5 - FRAME / 2) / CAR_DETAIL / VIEW;
        const x = Math.abs(across * Math.cos(angle) + deep * Math.sin(angle)) - 9;
        const y = Math.abs(deep * Math.cos(angle) - across * Math.sin(angle)) - 4;
        const outside = Math.hypot(Math.max(0, x), Math.max(0, y));
        if (outside < 3) sheet.set(corner.x + px, corner.y + py, INK, 0.5 * smoothstep(3, 0.8, outside));
      }
    }
  }
  addFrames(scene, sheet, SHADOW_IMAGE, 1);
}

const frameCorner = (index: number) => ({ x: (index % COLUMNS) * FRAME, y: Math.floor(index / COLUMNS) * FRAME });

function addFrames(scene: Phaser.Scene, sheet: Picture, name: string, rows: number): void {
  sheet.addTo(scene, name);
  const texture = scene.textures.get(name);
  for (let i = 0; i < rows * DIRECTIONS; i++) {
    const { x, y } = frameCorner(i);
    texture.add(i, 0, x, y, FRAME, FRAME);
  }
}

/** Numer kierunku, od 0 do 47. */
export function directionFrame(angle: number): number {
  const direction = Math.round((angle / (2 * Math.PI)) * DIRECTIONS);
  return ((direction % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
}

/** Pozycja auta na obrazku dla nachylenia w przód i przechyłu na bok. */
export function carPose(slope: number, roll: number): number {
  if (Math.abs(slope) > 0.13 && Math.abs(slope) >= Math.abs(roll)) return slope < 0 ? 1 : 2;
  if (Math.abs(roll) > 0.13) return (roll < 0 ? 3 : 4) + (Math.abs(roll) > 0.5 ? 2 : 0);
  return 0;
}

export const carFrame = (angle: number, pose: number): number => pose * DIRECTIONS + directionFrame(angle);

/** Zwalnia pamięć po autach, które nie jadą w tym wyścigu. */
export function forgetOtherCars(scene: Phaser.Scene, models: CarModel[], all: CarModel[]): void {
  for (const model of all) if (!models.includes(model) && scene.textures.exists(carImage(model))) scene.textures.remove(carImage(model));
}

/** Małe portrety do wyboru auta. Mają tyle pikseli, ile zajmują na ekranie. */
export const PORTRAIT = { width: 164, height: 128, scale: 5.8, middle: 0.66, angle: 0.55 };

export function paintPortrait(scene: Phaser.Scene, model: CarModel): void {
  const name = portraitImage(model);
  if (scene.textures.exists(name)) return;
  const picture = new Picture(PORTRAIT.width, PORTRAIT.height);
  draw(picture, surfaceOf(model.body, 0.22), colorsOf(model), {
    angle: PORTRAIT.angle,
    pitch: 0,
    scale: PORTRAIT.scale,
    centerX: PORTRAIT.width / 2,
    centerY: PORTRAIT.height * PORTRAIT.middle,
    dot: 2,
  });
  picture.finish(INK, { x: 2, y: 4, alpha: 0.4 });
  picture.smooth().addTo(scene, name);
}

/** Auto w dowolnym powiększeniu na plakat z ekranu tytułowego. */
export function* carPicture(model: CarModel, angle: number, scale: number): Generator<void, Picture> {
  const step = Math.min(0.29, 2.6 / scale);
  const surface = yield* carveSurface(model.body, step);
  const picture = new Picture(Math.ceil(scale * 28), Math.ceil(scale * 24));
  const [centerX, centerY] = [picture.width / 2, picture.height * 0.6];
  draw(picture, surface, colorsOf(model), { angle, pitch: 0, roll: -0.08, scale, centerX, centerY, dot: Math.ceil(step * scale) + 1 });
  picture.finish(INK, { x: 0, y: 0, alpha: 0 });
  return picture;
}

/** Powierzchnie dużych aut, które gracz już oglądał. */
const showroomSurfaces = new Map<Body, Surface>();

/** Duże auto, które kręci się na podeście. */
export class Showroom {
  static readonly IMAGE = 'race-showroom';
  static readonly WIDTH = 375;
  static readonly HEIGHT = 300;
  private static readonly SCALE = 12.6;
  private readonly colors: Record<Part, Ramp>;
  private readonly picture = new Picture(Showroom.WIDTH, Showroom.HEIGHT);
  private readonly steps: Generator<void, Surface>;

  constructor(private readonly model: CarModel) {
    this.colors = colorsOf(model);
    this.steps = carveSurface(model.body, 0.16);
  }

  /** Przygotowuje auto najwyżej przez tyle milisekund i mówi, czy jest już gotowe. */
  prepare(time: number): boolean {
    const { body } = this.model;
    const end = performance.now() + time;
    while (!showroomSurfaces.has(body)) {
      const { done, value } = this.steps.next();
      if (done) showroomSurfaces.set(body, value);
      else if (performance.now() > end) return false;
    }
    return true;
  }

  draw(scene: Phaser.Scene, angle: number): void {
    const { WIDTH, HEIGHT, IMAGE, SCALE } = Showroom;
    const { picture } = this;
    picture.clear();
    draw(picture, showroomSurfaces.get(this.model.body)!, this.colors, { angle, pitch: 0, scale: SCALE, centerX: WIDTH / 2, centerY: HEIGHT * 0.62, dot: 3 });
    picture.finish(INK, { x: 0, y: 0, alpha: 0 });
    picture.smooth();
    if (scene.textures.exists(IMAGE)) picture.replace(scene, IMAGE);
    else picture.addTo(scene, IMAGE);
  }

  /** Mały portret w tym samym miejscu i rozmiarze co duże auto, na czas przygotowań. */
  static portraitPlace(y: number, scale: number): { y: number; scale: number } {
    const enlarged = (scale * Showroom.SCALE) / PORTRAIT.scale;
    return { y: y + 0.12 * Showroom.HEIGHT * scale - (PORTRAIT.middle - 0.5) * PORTRAIT.height * enlarged, scale: enlarged };
  }
}
