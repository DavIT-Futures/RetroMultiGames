import type { Words } from '../language';
import type { Level } from './classes';

/** Trasy wyścigów i ich geometria. Jednostka to jeden duży piksel obrazu. */
export type Theme =
  | 'meadow'
  | 'circuit'
  | 'desert'
  | 'winter'
  | 'autumn'
  | 'mountain'
  | 'beach'
  | 'city'
  | 'volcano'
  | 'swamp'
  | 'glacier'
  | 'moon';

export type Surface = 'asphalt' | 'dirt' | 'sand' | 'mud' | 'snow' | 'ice' | 'dust' | 'grass';

/** Nawierzchnie: jak mocno trzymają opony i jaką część prędkości zostawiają. */
export const SURFACES: Record<Surface, { name: Words; grip: number; speed: number }> = {
  asphalt: { name: { en: 'asphalt', pl: 'asfalt' }, grip: 290, speed: 1 },
  dirt: { name: { en: 'gravel', pl: 'szuter' }, grip: 215, speed: 0.98 },
  sand: { name: { en: 'sand', pl: 'piach' }, grip: 185, speed: 0.92 },
  mud: { name: { en: 'mud', pl: 'błoto' }, grip: 165, speed: 0.92 },
  snow: { name: { en: 'snow', pl: 'śnieg' }, grip: 180, speed: 0.97 },
  ice: { name: { en: 'ice', pl: 'lód' }, grip: 120, speed: 1 },
  dust: { name: { en: 'dust', pl: 'pył' }, grip: 205, speed: 1 },
  grass: { name: { en: 'grass', pl: 'trawa' }, grip: 200, speed: 1 },
};

interface Section {
  /** Początek i koniec jako część okrążenia. */
  from: number;
  to: number;
  surface: Surface;
}

interface Hump {
  /** Środek garbu jako część okrążenia, od 0 do 1. */
  at: number;
  length: number;
  height: number;
}

export interface Track {
  /** Wygląd trasy. Od tej nazwy zależy też zapis rekordu w telefonie, więc nie wolno jej zmieniać. */
  id: Theme;
  name: Words;
  /** Klasa trasy. */
  level: Level;
  /** O ile droga jest szersza z każdej strony niż na trudnych trasach. */
  wider?: number;
  width: number;
  height: number;
  /** Główna nawierzchnia drogi. */
  surface: Surface;
  /** Odcinki o innej nawierzchni. */
  sections: Section[];
  roadside: Surface;
  /** Siła ciążenia: mniejsza daje dłuższe skoki. */
  gravity?: number;
  /** Prędkość rywali jako część prędkości gracza. */
  rivals: number;
  /** Punkty środka drogi. Start jest w pierwszym, a jedzie się w stronę drugiego. */
  points: [number, number][];
  humps: Hump[];
  /** Pola turbo: miejsce jako część okrążenia i odległość w prawo od środka drogi. */
  turbos: { at: number; side: number }[];
}

/** Trasy po kolei, od najłatwiejszej. W tej kolejności jadą mistrzostwa. */
export const TRACKS: Track[] = [
  {
    id: 'meadow',
    name: { en: 'Meadow', pl: 'Łąka' },
    level: 1,
    wider: 12,
    width: 851,
    height: 1162,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [
      { from: 0.4, to: 0.56, surface: 'dirt' },
    ],
    rivals: 0.79,
    points: [
      [172, 644],
      [172, 310],
      [322, 150],
      [552, 150],
      [696, 264],
      [690, 448],
      [552, 552],
      [414, 552],
      [360, 574],
      [338, 628],
      [360, 682],
      [414, 704],
      [552, 704],
      [690, 793],
      [678, 954],
      [471, 1035],
      [253, 989],
      [172, 816],
    ],
    humps: [
      { at: 0.09, length: 110, height: 15 },
      { at: 0.149, length: 100, height: 13 },
      { at: 0.205, length: 120, height: 15 },
      { at: 0.796, length: 100, height: 11 },
      { at: 0.918, length: 90, height: 11 },
    ],
    turbos: [
      { at: 0.042, side: -9 },
      { at: 0.247, side: 9 },
      { at: 0.763, side: -9 },
    ],
  },
  {
    id: 'circuit',
    name: { en: 'Speedway', pl: 'Autodrom' },
    level: 1,
    wider: 12,
    width: 1265,
    height: 1242,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [],
    rivals: 0.84,
    points: [
      [161, 736],
      [161, 391],
      [241, 207],
      [437, 150],
      [713, 150],
      [977, 161],
      [1116, 288],
      [1070, 471],
      [908, 546],
      [736, 551],
      [540, 551],
      [486, 573],
      [465, 627],
      [486, 681],
      [540, 703],
      [736, 703],
      [920, 713],
      [1081, 805],
      [1104, 989],
      [966, 1104],
      [690, 1092],
      [414, 1104],
      [218, 1035],
      [161, 897],
    ],
    humps: [
      { at: 0.051, length: 130, height: 17 },
      { at: 0.201, length: 110, height: 14 },
      { at: 0.236, length: 110, height: 14 },
      { at: 0.41, length: 120, height: 14 },
      { at: 0.6, length: 110, height: 14 },
      { at: 0.784, length: 170, height: 18 },
      { at: 0.827, length: 110, height: 14 },
    ],
    turbos: [
      { at: 0.028, side: -9 },
      { at: 0.574, side: 9 },
      { at: 0.846, side: -9 },
    ],
  },
  {
    id: 'beach',
    name: { en: 'Beach', pl: 'Plaża' },
    level: 1,
    wider: 12,
    width: 1322,
    height: 1092,
    surface: 'asphalt',
    roadside: 'sand',
    sections: [
      { from: 0.28, to: 0.42, surface: 'sand' },
    ],
    rivals: 0.82,
    points: [
      [150, 644],
      [150, 368],
      [253, 184],
      [483, 144],
      [656, 207],
      [702, 356],
      [702, 518],
      [723, 572],
      [777, 593],
      [831, 572],
      [853, 518],
      [853, 356],
      [920, 195],
      [1064, 144],
      [1184, 299],
      [1184, 598],
      [1138, 851],
      [954, 943],
      [736, 851],
      [552, 805],
      [437, 920],
      [264, 943],
      [161, 816],
    ],
    humps: [
      { at: 0.05, length: 100, height: 11 },
      { at: 0.085, length: 120, height: 15 },
      { at: 0.154, length: 170, height: 18 },
      { at: 0.206, length: 100, height: 13 },
      { at: 0.406, length: 80, height: 10 },
      { at: 0.551, length: 150, height: 16 },
      { at: 0.584, length: 80, height: 10 },
      { at: 0.627, length: 80, height: 10 },
      { at: 0.75, length: 90, height: 11 },
      { at: 0.777, length: 100, height: 13 },
    ],
    turbos: [
      { at: 0.252, side: -9 },
      { at: 0.61, side: 9 },
      { at: 0.808, side: -9 },
    ],
  },
  {
    id: 'autumn',
    name: { en: 'Autumn', pl: 'Jesień' },
    level: 2,
    wider: 6,
    width: 900,
    height: 1100,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [
      { from: 0.36, to: 0.46, surface: 'mud' },
      { from: 0.62, to: 0.76, surface: 'dirt' },
    ],
    rivals: 0.84,
    points: [
      [140, 640],
      [140, 340],
      [230, 170],
      [420, 130],
      [600, 190],
      [770, 170],
      [810, 310],
      [710, 415],
      [560, 430],
      [430, 430],
      [383, 449],
      [364, 496],
      [383, 543],
      [430, 562],
      [570, 562],
      [720, 620],
      [775, 760],
      [740, 900],
      [600, 980],
      [400, 960],
      [220, 930],
      [150, 800],
    ],
    humps: [
      { at: 0.055, length: 90, height: 11 },
      { at: 0.101, length: 170, height: 18 },
      { at: 0.194, length: 150, height: 16 },
      { at: 0.246, length: 100, height: 13 },
      { at: 0.291, length: 100, height: 13 },
      { at: 0.455, length: 80, height: 10 },
      { at: 0.621, length: 100, height: 12 },
      { at: 0.81, length: 120, height: 15 },
      { at: 0.871, length: 110, height: 14 },
      { at: 0.928, length: 80, height: 10 },
    ],
    turbos: [
      { at: 0.033, side: -9 },
      { at: 0.576, side: 9 },
      { at: 0.847, side: -9 },
    ],
  },
  {
    id: 'desert',
    name: { en: 'Desert', pl: 'Pustynia' },
    level: 2,
    wider: 6,
    width: 990,
    height: 1000,
    surface: 'dirt',
    roadside: 'sand',
    sections: [
      { from: 0.26, to: 0.42, surface: 'asphalt' },
      { from: 0.6, to: 0.74, surface: 'sand' },
    ],
    rivals: 0.84,
    points: [
      [130, 620],
      [130, 300],
      [200, 160],
      [340, 140],
      [440, 240],
      [450, 350],
      [450, 450],
      [469, 497],
      [516, 516],
      [563, 497],
      [582, 450],
      [582, 350],
      [610, 220],
      [720, 135],
      [850, 200],
      [870, 420],
      [820, 640],
      [700, 760],
      [540, 760],
      [400, 820],
      [270, 870],
      [150, 780],
    ],
    humps: [
      { at: 0.056, length: 80, height: 10 },
      { at: 0.083, length: 80, height: 10 },
      { at: 0.11, length: 80, height: 10 },
      { at: 0.286, length: 100, height: 12 },
      { at: 0.419, length: 170, height: 18 },
      { at: 0.619, length: 120, height: 17 },
      { at: 0.66, length: 90, height: 11 },
      { at: 0.698, length: 120, height: 15 },
      { at: 0.818, length: 150, height: 16 },
    ],
    turbos: [
      { at: 0.035, side: -9 },
      { at: 0.578, side: 9 },
      { at: 0.85, side: -9 },
    ],
  },
  {
    id: 'winter',
    name: { en: 'Winter', pl: 'Zima' },
    level: 2,
    wider: 6,
    width: 1110,
    height: 1030,
    surface: 'snow',
    roadside: 'snow',
    sections: [
      { from: 0.3, to: 0.42, surface: 'ice' },
      { from: 0.5, to: 0.6, surface: 'asphalt' },
      { from: 0.7, to: 0.8, surface: 'ice' },
    ],
    rivals: 0.85,
    points: [
      [140, 700],
      [140, 420],
      [180, 210],
      [320, 130],
      [440, 220],
      [470, 380],
      [470, 620],
      [489, 667],
      [536, 686],
      [583, 667],
      [602, 620],
      [602, 420],
      [660, 260],
      [810, 190],
      [950, 260],
      [985, 420],
      [960, 620],
      [900, 820],
      [740, 900],
      [520, 890],
      [320, 920],
      [190, 860],
    ],
    humps: [
      { at: 0.04, length: 150, height: 16 },
      { at: 0.278, length: 150, height: 16 },
      { at: 0.445, length: 80, height: 10 },
      { at: 0.47, length: 100, height: 13 },
      { at: 0.641, length: 90, height: 11 },
      { at: 0.67, length: 90, height: 11 },
      { at: 0.732, length: 90, height: 11 },
      { at: 0.757, length: 90, height: 11 },
      { at: 0.794, length: 120, height: 15 },
      { at: 0.831, length: 120, height: 15 },
      { at: 0.877, length: 170, height: 18 },
    ],
    turbos: [
      { at: 0.093, side: -9 },
      { at: 0.306, side: 9 },
      { at: 0.713, side: -9 },
    ],
  },
  {
    id: 'mountain',
    name: { en: 'Alpine Road', pl: 'Górska szosa' },
    level: 3,
    width: 1050,
    height: 1150,
    surface: 'asphalt',
    roadside: 'dirt',
    sections: [
      { from: 0.52, to: 0.64, surface: 'dirt' },
    ],
    rivals: 0.87,
    points: [
      [140, 720],
      [140, 460],
      [140, 250],
      [260, 130],
      [410, 200],
      [420, 380],
      [500, 510],
      [660, 500],
      [700, 340],
      [760, 180],
      [890, 150],
      [930, 300],
      [900, 520],
      [920, 740],
      [860, 930],
      [720, 1035],
      [560, 1010],
      [482, 890],
      [482, 740],
      [463, 693],
      [416, 674],
      [369, 693],
      [350, 740],
      [350, 880],
      [300, 1000],
      [200, 1010],
      [140, 890],
    ],
    humps: [
      { at: 0.047, length: 120, height: 16 },
      { at: 0.084, length: 120, height: 16 },
      { at: 0.25, length: 110, height: 13 },
      { at: 0.379, length: 110, height: 13 },
      { at: 0.545, length: 150, height: 18 },
      { at: 0.594, length: 120, height: 16 },
      { at: 0.767, length: 120, height: 14 },
      { at: 0.877, length: 90, height: 11 },
    ],
    turbos: [
      { at: 0.027, side: -9 },
      { at: 0.574, side: 9 },
      { at: 0.847, side: -9 },
    ],
  },
  {
    id: 'city',
    name: { en: 'Neon City', pl: 'Neony' },
    level: 3,
    width: 1000,
    height: 1100,
    surface: 'asphalt',
    roadside: 'dirt',
    sections: [],
    rivals: 0.86,
    points: [
      [130, 700],
      [130, 400],
      [130, 220],
      [220, 130],
      [440, 130],
      [530, 220],
      [530, 350],
      [620, 450],
      [780, 450],
      [870, 540],
      [870, 860],
      [780, 960],
      [600, 965],
      [496, 860],
      [480, 700],
      [461, 653],
      [414, 634],
      [367, 653],
      [348, 700],
      [335, 870],
      [240, 970],
      [130, 880],
    ],
    humps: [
      { at: 0.055, length: 100, height: 13 },
      { at: 0.089, length: 120, height: 16 },
      { at: 0.122, length: 90, height: 11 },
      { at: 0.216, length: 170, height: 18 },
      { at: 0.395, length: 100, height: 13 },
      { at: 0.467, length: 90, height: 11 },
      { at: 0.493, length: 80, height: 10 },
      { at: 0.518, length: 80, height: 11 },
      { at: 0.602, length: 80, height: 11 },
      { at: 0.637, length: 150, height: 16 },
      { at: 0.732, length: 80, height: 10 },
    ],
    turbos: [
      { at: 0.033, side: -9 },
      { at: 0.549, side: 9 },
      { at: 0.834, side: -9 },
    ],
  },
  {
    id: 'swamp',
    name: { en: 'Swamp', pl: 'Bagno' },
    level: 4,
    width: 1030,
    height: 1150,
    surface: 'mud',
    roadside: 'mud',
    sections: [
      { from: 0.35, to: 0.5, surface: 'dirt' },
      { from: 0.7, to: 0.82, surface: 'asphalt' },
    ],
    rivals: 0.88,
    points: [
      [140, 760],
      [140, 480],
      [150, 250],
      [290, 130],
      [430, 190],
      [470, 320],
      [470, 450],
      [489, 497],
      [536, 516],
      [583, 497],
      [602, 450],
      [602, 310],
      [670, 180],
      [810, 140],
      [915, 290],
      [900, 520],
      [790, 690],
      [600, 720],
      [450, 780],
      [430, 930],
      [310, 1035],
      [180, 970],
    ],
    humps: [
      { at: 0.033, length: 90, height: 11 },
      { at: 0.076, length: 80, height: 10 },
      { at: 0.1, length: 80, height: 10 },
      { at: 0.125, length: 80, height: 10 },
      { at: 0.278, length: 100, height: 13 },
      { at: 0.411, length: 150, height: 16 },
      { at: 0.551, length: 150, height: 16 },
      { at: 0.62, length: 170, height: 18 },
      { at: 0.662, length: 110, height: 14 },
      { at: 0.725, length: 120, height: 15 },
      { at: 0.756, length: 90, height: 12 },
    ],
    turbos: [
      { at: 0.058, side: -9 },
      { at: 0.312, side: 9 },
      { at: 0.589, side: -9 },
    ],
  },
  {
    id: 'volcano',
    name: { en: 'Volcano', pl: 'Wulkan' },
    level: 4,
    width: 1150,
    height: 1050,
    surface: 'dirt',
    roadside: 'dirt',
    sections: [
      { from: 0.18, to: 0.31, surface: 'asphalt' },
      { from: 0.76, to: 0.89, surface: 'asphalt' },
    ],
    rivals: 0.88,
    points: [
      [140, 650],
      [140, 380],
      [250, 210],
      [420, 230],
      [570, 140],
      [760, 130],
      [940, 200],
      [1020, 360],
      [930, 490],
      [770, 522],
      [640, 524],
      [500, 524],
      [453, 543],
      [434, 590],
      [453, 637],
      [500, 656],
      [660, 656],
      [830, 690],
      [975, 790],
      [900, 920],
      [680, 940],
      [450, 900],
      [260, 920],
      [150, 820],
    ],
    humps: [
      { at: 0.04, length: 170, height: 18 },
      { at: 0.081, length: 120, height: 15 },
      { at: 0.219, length: 170, height: 18 },
      { at: 0.256, length: 110, height: 14 },
      { at: 0.283, length: 100, height: 13 },
      { at: 0.45, length: 110, height: 15 },
      { at: 0.611, length: 100, height: 13 },
      { at: 0.648, length: 150, height: 16 },
      { at: 0.679, length: 80, height: 10 },
      { at: 0.786, length: 80, height: 11 },
      { at: 0.819, length: 80, height: 11 },
      { at: 0.85, length: 80, height: 11 },
      { at: 0.891, length: 90, height: 11 },
    ],
    turbos: [
      { at: 0.19, side: -9 },
      { at: 0.485, side: 9 },
      { at: 0.802, side: -9 },
    ],
  },
  {
    id: 'glacier',
    name: { en: 'Glacier', pl: 'Lodowiec' },
    level: 5,
    width: 1200,
    height: 1000,
    surface: 'ice',
    roadside: 'snow',
    sections: [
      { from: 0.2, to: 0.34, surface: 'snow' },
      { from: 0.6, to: 0.74, surface: 'snow' },
    ],
    rivals: 0.83,
    points: [
      [140, 620],
      [140, 360],
      [240, 170],
      [440, 130],
      [640, 210],
      [720, 370],
      [870, 420],
      [980, 300],
      [1090, 400],
      [1070, 680],
      [920, 850],
      [720, 880],
      [570, 810],
      [536, 660],
      [517, 613],
      [470, 594],
      [423, 613],
      [404, 660],
      [385, 800],
      [290, 905],
      [170, 850],
    ],
    humps: [
      { at: 0.051, length: 90, height: 11 },
      { at: 0.078, length: 90, height: 11 },
      { at: 0.105, length: 100, height: 12 },
      { at: 0.151, length: 120, height: 15 },
      { at: 0.2, length: 110, height: 14 },
      { at: 0.236, length: 100, height: 13 },
      { at: 0.51, length: 120, height: 15 },
      { at: 0.606, length: 170, height: 18 },
      { at: 0.653, length: 150, height: 16 },
      { at: 0.69, length: 80, height: 10 },
      { at: 0.735, length: 120, height: 15 },
    ],
    turbos: [
      { at: 0.032, side: -9 },
      { at: 0.288, side: 9 },
      { at: 0.575, side: -9 },
    ],
  },
  {
    id: 'moon',
    name: { en: 'Moon', pl: 'Księżyc' },
    level: 5,
    width: 1200,
    height: 1150,
    surface: 'dust',
    roadside: 'dust',
    sections: [
      { from: 0.36, to: 0.48, surface: 'asphalt' },
      { from: 0.76, to: 0.88, surface: 'asphalt' },
    ],
    gravity: 140,
    rivals: 0.84,
    points: [
      [140, 760],
      [140, 420],
      [200, 210],
      [380, 130],
      [530, 240],
      [520, 440],
      [630, 580],
      [790, 540],
      [840, 370],
      [900, 200],
      [1020, 150],
      [1090, 300],
      [1080, 560],
      [1040, 820],
      [880, 980],
      [670, 1010],
      [520, 940],
      [496, 800],
      [477, 753],
      [430, 734],
      [383, 753],
      [364, 800],
      [345, 940],
      [250, 1035],
      [150, 950],
    ],
    humps: [
      { at: 0.041, length: 80, height: 10 },
      { at: 0.07, length: 120, height: 17 },
      { at: 0.1, length: 100, height: 13 },
      { at: 0.25, length: 80, height: 10 },
      { at: 0.379, length: 100, height: 13 },
      { at: 0.41, length: 90, height: 12 },
      { at: 0.523, length: 170, height: 18 },
      { at: 0.591, length: 110, height: 15 },
      { at: 0.617, length: 110, height: 15 },
      { at: 0.641, length: 90, height: 11 },
      { at: 0.675, length: 150, height: 16 },
      { at: 0.723, length: 120, height: 15 },
      { at: 0.759, length: 110, height: 16 },
    ],
    turbos: [
      { at: 0.026, side: -9 },
      { at: 0.573, side: 9 },
      { at: 0.868, side: -9 },
    ],
  },
];

/** Od środka do krawędzi asfaltu na wąskiej trasie. Na szerszych wszystkie te odległości rosną o `wider`. */
export const ROAD = 30;
/** Od środka drogi do płotu, którego nie da się przejechać. */
export const FENCE = 54;
/** Tu garb całkiem przechodzi w płaski teren. */
const HILL_END = 94;
/** O ile garby są wyższe od wartości przy trasach. */
const HUMP = 1.5;
/** Rampa na zewnątrz zakrętu, wygięta jak w skateparku: od środka drogi do krawędzi, z której się wyskakuje. */
const RAMP_START = 4;
export const LIP = FENCE - 7;
const RAMP_HEIGHT = 31;
const RAMP_CURVE = 2.2;
/** Płaski podest za krawędzią rampy i jej pionowa tylna ściana. */
export const DECK_END = FENCE + 3;
const RAMP_END = DECK_END + 2;
/** Promień zakrętu, od którego liczy się wielkość rampy. */
const RAMP_RADIUS = 75;
/** Łuki łagodniejsze niż ta część pełnego zakrętu liczą się jak prosta. */
const MIN_BEND = 0.24;
/** Połowa długości i szerokości pola turbo. */
export const TURBO = { length: 17, width: 12 };
const SPACING = 4;

interface Sample {
  x: number;
  y: number;
  /** Kierunek jazdy, wektor długości 1. */
  dx: number;
  dy: number;
}

/** Miejsce względem trasy: ile od startu i jak daleko w prawo od środka drogi. */
export interface Place {
  along: number;
  side: number;
}

export interface Course {
  track: Track;
  samples: Sample[];
  /** Wielkość rampy przy każdym punkcie, od -1 do 1: dodatnia stoi po prawej stronie, ujemna po lewej. */
  ramps: Float32Array;
  length: number;
}

export function buildCourse(track: Track): Course {
  const dense = smooth(track.points);
  let length = 0;
  const lengths = dense.map(([x, y], i) => {
    const [px, py] = dense[(i || dense.length) - 1]!;
    if (i) length += Math.hypot(x - px, y - py);
    return length;
  });
  const [firstX, firstY] = dense[0]!;
  const [lastX, lastY] = dense.at(-1)!;
  length += Math.hypot(firstX - lastX, firstY - lastY);

  // Punkty w równych odstępach, żeby droga po trasie była zwykłym mnożeniem.
  const count = Math.round(length / SPACING);
  const points: [number, number][] = [];
  for (let i = 0, j = 0; i < count; i++) {
    const at = (i / count) * length;
    while (j + 1 < dense.length && lengths[j + 1]! <= at) j++;
    const [x, y] = dense[j]!;
    const [nx, ny] = dense[(j + 1) % dense.length]!;
    const part = (at - lengths[j]!) / ((lengths[j + 1] ?? length) - lengths[j]!);
    points.push([x + (nx - x) * part, y + (ny - y) * part]);
  }
  const samples = points.map(([x, y], i) => {
    const [ax, ay] = points[(i + count - 1) % count]!;
    const [bx, by] = points[(i + 1) % count]!;
    const size = Math.hypot(bx - ax, by - ay);
    return { x, y, dx: (bx - ax) / size, dy: (by - ay) / size };
  });
  return { track, samples, ramps: findRamps(samples), length };
}

/** Zakręt w lewo ma rampę po prawej, a w prawo po lewej, ale tylko taki, który skręca o więcej niż 90 stopni. */
function findRamps(samples: Sample[]): Float32Array {
  const REACH = 14;
  const count = samples.length;
  const turns = samples.map(({ dx, dy }, i) => {
    const next = samples[(i + 1) % count]!;
    return (dx * next.dy - dy * next.dx) / SPACING;
  });
  // Średnia z okolicy daje łagodny wjazd na rampę.
  const bends = samples.map((_, i) => {
    let sum = 0;
    let weights = 0;
    for (let offset = -REACH; offset <= REACH; offset++) {
      const weight = 1 - Math.abs(offset) / (REACH + 1);
      sum += turns[(i + offset + count) % count]! * weight;
      weights += weight;
    }
    return (sum / weights) * RAMP_RADIUS;
  });
  const ramps = new Float32Array(count);
  // Start jest zawsze na prostej, więc żaden zakręt nie przechodzi przez początek listy.
  const side = (i: number) => (Math.abs(bends[i]!) > MIN_BEND ? Math.sign(bends[i]!) : 0);
  for (let from = 0, to = 0; from < count; from = to) {
    let angle = 0;
    for (to = from; to < count && side(to) === side(from); to++) angle += turns[to]! * SPACING;
    if (!side(from) || Math.abs(angle) <= Math.PI / 2) continue;
    for (let i = from; i < to; i++) {
      const size = Math.min(1, (Math.abs(bends[i]!) - MIN_BEND) / 0.2);
      ramps[i] = -side(from) * size * size * (3 - 2 * size);
    }
  }
  return ramps;
}

/** Gładka zamknięta krzywa przez wszystkie punkty (Catmull-Rom). */
function smooth(points: [number, number][]): [number, number][] {
  const STEPS = 40;
  const at = (i: number) => points[(i + points.length) % points.length]!;
  return points.flatMap((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return Array.from({ length: STEPS }, (_, step): [number, number] => {
      const t = step / STEPS;
      const axis = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t ** 2 +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      return [axis(0), axis(1)];
    });
  });
}

export function sampleAt({ samples, length }: Course, along: number): Sample {
  const index = Math.floor((along / length) * samples.length);
  return samples[((index % samples.length) + samples.length) % samples.length]!;
}

/** Szuka najbliższego miejsca trasy, ale tylko w pobliżu poprzedniego, żeby nie przeskoczyć na sąsiedni odcinek. */
export function locate({ samples, length }: Course, x: number, y: number, near: number, reach = 6): Place {
  const count = samples.length;
  const from = Math.round((near / length) * count);
  let best = 0;
  let bestDistance = Infinity;
  for (let i = from - reach; i <= from + reach; i++) {
    const sample = samples[(i + 2 * count) % count]!;
    const distance = (x - sample.x) ** 2 + (y - sample.y) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = (i + 2 * count) % count;
    }
  }
  const { x: sx, y: sy, dx, dy } = samples[best]!;
  const along = (best * length) / count + (x - sx) * dx + (y - sy) * dy;
  return { along: (along + length) % length, side: (y - sy) * dx - (x - sx) * dy };
}

/** Rampa w danym miejscu okrążenia, od -1 do 1, ze znakiem strony, po której stoi. */
export function rampAt({ ramps, length }: Course, along: number): number {
  const at = (along / length) * ramps.length;
  const index = Math.floor(at);
  const before = ramps[index % ramps.length]!;
  return before + (ramps[(index + 1) % ramps.length]! - before) * (at - index);
}

/** Wysokość samych garbów na środku drogi. */
function humpAt({ track, length }: Course, along: number): number {
  let height = 0;
  for (const hump of track.humps) {
    const away = Math.abs(along - hump.at * length);
    if (away < hump.length / 2) height += ((HUMP * hump.height) / 2) * (1 + Math.cos((2 * Math.PI * away) / hump.length));
  }
  return height;
}

/** Wysokość terenu: garby w poprzek drogi i rampy na zakrętach. */
export function heightAt(course: Course, { along, side }: Place): number {
  const wider = course.track.wider ?? 0;
  const far = Math.min(1, Math.max(0, (Math.abs(side) - wider - FENCE) / (HILL_END - FENCE)));
  if (far === 1) return 0;
  const hump = humpAt(course, along);
  const ramp = rampAt(course, along);
  const outward = side * Math.sign(ramp) - wider;
  let height = hump * (1 - far * far * (3 - 2 * far));
  if (ramp && outward > RAMP_START && outward < RAMP_END) {
    const curve = Math.min(1, (outward - RAMP_START) / (LIP - RAMP_START)) ** RAMP_CURVE;
    const wall = Math.min(1, (RAMP_END - outward) / (RAMP_END - DECK_END));
    // Na garbie rampa jest niższa, żeby razem nie urosły za wysoko.
    height += Math.abs(ramp) * RAMP_HEIGHT * curve * wall * Math.max(0, 1 - hump / 45);
  }
  return height;
}

/** Czy to miejsce leży na wygiętej części rampy. */
export function isOnRamp(course: Course, { along, side }: Place): boolean {
  const ramp = rampAt(course, along);
  return ramp !== 0 && side * Math.sign(ramp) > RAMP_START + (course.track.wider ?? 0);
}

export function surfaceAt({ track, length }: Course, along: number): Surface {
  const part = along / length;
  return track.sections.find(({ from, to }) => part >= from && part < to)?.surface ?? track.surface;
}

/** Czy to miejsce leży na poboczu. Rampa liczy się jak droga. */
export function isOffRoad(course: Course, { along, side }: Place): boolean {
  if (Math.abs(side) <= ROAD + (course.track.wider ?? 0) + 3) return false;
  return side * rampAt(course, along) <= 0 || Math.abs(rampAt(course, along)) < 0.3;
}

/** Czy to miejsce leży na polu turbo. */
export function isTurbo({ track, length }: Course, { along, side }: Place): boolean {
  return track.turbos.some((turbo) => Math.abs(along - turbo.at * length) < TURBO.length && Math.abs(side - turbo.side) < TURBO.width);
}
