import type { Words } from '../language.ts';

/** Poziomy Nova Hornet: nazwy, teren, fale wrogów i bossowie. */

export type FoeKind = 'scout' | 'dart' | 'spinner' | 'mine' | 'turret' | 'gunship' | 'rock' | 'pebble' | 'seeker' | 'pod';
export type BossKind = 'crab' | 'wyrm' | 'gate' | 'beast' | 'eye';

/**
 * Fala: sekunda, rodzaj, ile sztuk, wysokość pierwszej (0 to góra, 1 to dół) i odstępy między kolejnymi, w poziomie i w pionie.
 * Działka stoją na suficie, gdy wysokość jest mniejsza od połowy, a poza tym na podłożu.
 */
export type Wave = [at: number, kind: FoeKind, count: number, y: number, dx?: number, dy?: number];

/** Brzeg terenu: średnia wysokość i jak bardzo się zmienia. Mury są schodkowane, a skały faliste. */
export interface Edge {
  base: number;
  rough: number;
  look: 'rock' | 'wall';
}

export interface Level {
  name: Words;
  boss: BossKind;
  bossName: Words;
  floor?: Edge;
  ceiling?: Edge;
  /** Po tylu sekundach przylatuje boss. */
  length: number;
  waves: Wave[];
}

/** Po tylu jednostkach teren się powtarza. */
export const PERIOD = 2400;
const WALL_STEP = 200;
const WALL_SLOPE = 50;
const WALL_PLAN = [0.2, 0.2, 0.9, 0.9, 0, 0.5, 0.5, 1, 0.1, 0.1, 0.7, 0.3];

/** Ile teren wystaje z dołu albo z góry ekranu w danym miejscu trasy. */
export function edgeHeight({ base, rough, look }: Edge, x: number, isCeiling: boolean): number {
  const at = (((isCeiling ? x + 900 : x) % PERIOD) + PERIOD) % PERIOD;
  if (look === 'wall') {
    const index = Math.floor(at / WALL_STEP);
    const part = Math.min(1, (at - index * WALL_STEP) / WALL_SLOPE);
    const before = WALL_PLAN[(index + WALL_PLAN.length - 1) % WALL_PLAN.length]!;
    return base + rough * (before + (WALL_PLAN[index]! - before) * part - 0.5) * 2;
  }
  const turn = (at / PERIOD) * 2 * Math.PI;
  return base + rough * (0.5 * Math.sin(turn * 3 + 1) + 0.3 * Math.sin(turn * 7 + 2) + 0.2 * Math.sin(turn * 16 + 4));
}

export const LEVELS: Level[] = [
  {
    name: { en: 'Asteroid belt', pl: 'Pas asteroid' },
    boss: 'crab',
    bossName: { en: 'Iron Crab', pl: 'Żelazny Krab' },
    length: 74,
    waves: [
      [1, 'scout', 5, 0.3, 90], [5, 'pod', 1, 0.5], [7, 'scout', 5, 0.7, 90], [11, 'dart', 3, 0.25, 160, 250], [14, 'pod', 1, 0.3],
      [16, 'rock', 2, 0.25, 260, 420], [19, 'scout', 6, 0.5, 85], [23, 'spinner', 3, 0.3, 130], [26, 'pod', 1, 0.7], [28, 'rock', 3, 0.15, 230, 330],
      [32, 'spinner', 3, 0.7, 130], [35, 'dart', 4, 0.2, 130, 200], [38, 'scout', 5, 0.25, 90], [38.5, 'scout', 5, 0.75, 90], [43, 'pod', 1, 0.5],
      [44, 'gunship', 1, 0.5], [50, 'rock', 4, 0.1, 170, 260], [54, 'pod', 1, 0.25], [55, 'mine', 3, 0.25, 130, 250], [59, 'scout', 7, 0.5, 75],
      [62, 'spinner', 4, 0.4, 120], [65, 'dart', 5, 0.15, 110, 170], [68, 'pod', 1, 0.6],
    ],
  },
  {
    name: { en: 'Ice moon', pl: 'Lodowy księżyc' },
    boss: 'wyrm',
    bossName: { en: 'Frost Wyrm', pl: 'Mroźny Wąż' },
    floor: { base: 110, rough: 60, look: 'rock' },
    length: 80,
    waves: [
      [1, 'scout', 6, 0.3, 85], [4, 'turret', 2, 1, 420], [6, 'pod', 1, 0.4], [8, 'dart', 4, 0.15, 130, 190], [11, 'turret', 2, 1, 300],
      [13, 'spinner', 4, 0.35, 120], [17, 'pod', 1, 0.6], [18, 'seeker', 3, 0.2, 170, 220], [22, 'scout', 6, 0.2, 85], [22.5, 'scout', 6, 0.6, 85],
      [26, 'turret', 3, 1, 280], [28, 'mine', 4, 0.15, 150, 190], [32, 'pod', 1, 0.3], [34, 'gunship', 1, 0.35], [36, 'dart', 3, 0.5, 150, 130],
      [42, 'seeker', 4, 0.15, 150, 190], [45, 'turret', 3, 1, 250], [47, 'spinner', 5, 0.5, 110], [51, 'pod', 1, 0.5], [53, 'scout', 8, 0.4, 75],
      [57, 'rock', 4, 0.1, 190, 210], [61, 'gunship', 1, 0.6], [63, 'seeker', 3, 0.2, 160, 200], [67, 'pod', 1, 0.3], [68, 'turret', 2, 1, 300],
      [70, 'dart', 6, 0.12, 90, 130], [74, 'pod', 1, 0.5],
    ],
  },
  {
    name: { en: 'Star fortress', pl: 'Gwiezdna twierdza' },
    boss: 'gate',
    bossName: { en: 'Gatekeeper', pl: 'Strażnik Bramy' },
    floor: { base: 120, rough: 60, look: 'wall' },
    ceiling: { base: 105, rough: 50, look: 'wall' },
    length: 84,
    waves: [
      [1, 'turret', 2, 1, 380], [2, 'scout', 6, 0.4, 85], [6, 'turret', 2, 0, 380], [7, 'pod', 1, 0.5], [9, 'dart', 5, 0.25, 110, 130],
      [13, 'mine', 5, 0.25, 130, 130], [17, 'turret', 2, 0, 300], [17.5, 'turret', 2, 1, 300], [19, 'pod', 1, 0.5], [21, 'spinner', 5, 0.4, 110],
      [25, 'gunship', 1, 0.35], [27, 'seeker', 3, 0.3, 160, 160], [32, 'turret', 3, 1, 260], [33, 'scout', 7, 0.35, 80], [36, 'pod', 1, 0.6],
      [38, 'dart', 6, 0.75, 95, -100], [42, 'gunship', 1, 0.65], [44, 'turret', 3, 0, 260], [47, 'spinner', 5, 0.6, 110], [50, 'pod', 1, 0.35],
      [52, 'mine', 6, 0.75, 110, -100], [56, 'seeker', 5, 0.25, 130, 120], [60, 'turret', 3, 1, 240], [60.5, 'turret', 3, 0, 240], [63, 'pod', 1, 0.5],
      [65, 'gunship', 2, 0.3, 200, 400], [72, 'scout', 8, 0.5, 70], [75, 'dart', 6, 0.25, 90, 100], [78, 'pod', 1, 0.5],
    ],
  },
  {
    name: { en: 'Lava planet', pl: 'Planeta lawy' },
    boss: 'beast',
    bossName: { en: 'Magmadon', pl: 'Magmadon' },
    floor: { base: 130, rough: 75, look: 'rock' },
    length: 86,
    waves: [
      [1, 'dart', 5, 0.15, 110, 150], [4, 'turret', 3, 1, 280], [6, 'pod', 1, 0.4], [7, 'rock', 5, 0.08, 150, 170], [12, 'seeker', 5, 0.15, 120, 150],
      [15, 'spinner', 5, 0.3, 105], [18, 'pod', 1, 0.5], [20, 'gunship', 1, 0.3], [21, 'turret', 3, 1, 250], [24, 'scout', 8, 0.5, 72],
      [28, 'mine', 6, 0.12, 120, 120], [32, 'pod', 1, 0.3], [33, 'rock', 6, 0.7, 130, -120], [38, 'gunship', 2, 0.22, 240, 380], [42, 'dart', 6, 0.1, 95, 130],
      [46, 'turret', 4, 1, 220], [47, 'spinner', 6, 0.4, 95], [51, 'pod', 1, 0.5], [53, 'seeker', 6, 0.1, 110, 130], [58, 'scout', 8, 0.25, 70],
      [58.5, 'scout', 8, 0.6, 70], [63, 'pod', 1, 0.3], [64, 'gunship', 2, 0.25, 240, 350], [69, 'rock', 6, 0.1, 130, 130], [73, 'turret', 4, 1, 210],
      [75, 'dart', 7, 0.7, 80, -100], [79, 'pod', 1, 0.5],
    ],
  },
  {
    name: { en: 'Heart of the hive', pl: 'Serce roju' },
    boss: 'eye',
    bossName: { en: 'The All-Eye', pl: 'Wszechoko' },
    floor: { base: 115, rough: 55, look: 'rock' },
    ceiling: { base: 100, rough: 50, look: 'rock' },
    length: 90,
    waves: [
      [1, 'seeker', 4, 0.25, 130, 150], [4, 'turret', 2, 0, 260], [4.5, 'turret', 2, 1, 260], [7, 'pod', 1, 0.5], [8, 'spinner', 6, 0.4, 95],
      [12, 'gunship', 1, 0.5], [13, 'dart', 6, 0.2, 90, 110], [18, 'pod', 1, 0.4], [19, 'mine', 7, 0.2, 110, 95], [23, 'turret', 3, 0, 220],
      [24, 'seeker', 6, 0.75, 100, -100], [28, 'scout', 9, 0.35, 66], [28.5, 'scout', 9, 0.65, 66], [33, 'pod', 1, 0.6], [34, 'gunship', 2, 0.3, 200, 400],
      [39, 'dart', 7, 0.2, 80, 95], [43, 'turret', 4, 1, 200], [45, 'spinner', 7, 0.55, 90], [49, 'pod', 1, 0.5], [51, 'mine', 8, 0.8, 95, -85],
      [55, 'seeker', 7, 0.2, 95, 90], [60, 'gunship', 2, 0.3, 200, 400], [62, 'turret', 3, 0, 220], [62.5, 'turret', 3, 1, 220], [66, 'pod', 1, 0.4],
      [68, 'scout', 10, 0.5, 60], [71, 'dart', 8, 0.18, 75, 85], [75, 'spinner', 7, 0.35, 90], [79, 'seeker', 6, 0.25, 90, 100], [83, 'pod', 1, 0.5],
    ],
  },
];

/** Po ostatnim poziomie zaczyna się następne okrążenie, trudniejsze. */
export const levelOf = (level: number): Level => LEVELS[(level - 1) % LEVELS.length]!;
export const lapOf = (level: number): number => Math.floor((level - 1) / LEVELS.length);
