import type { Words } from '../language';
import type { Level } from './classes';

/** Trasy wyścigów i ich geometria. Jednostka to jeden duży piksel obrazu. */
export type Theme =
  | 'eight'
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
    id: 'eight',
    name: { en: 'Figure 8', pl: 'Ósemka' },
    level: 1,
    wider: 12,
    width: 800,
    height: 1420,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [],
    rivals: 0.83,
    points: [
      [200, 950],
      [200, 862],
      [212, 801],
      [247, 749],
      [316, 680],
      [385, 611],
      [454, 542],
      [524, 472],
      [593, 403],
      [637, 321],
      [628, 229],
      [569, 157],
      [480, 130],
      [400, 130],
      [320, 130],
      [231, 157],
      [172, 229],
      [163, 321],
      [207, 403],
      [276, 472],
      [346, 542],
      [415, 611],
      [484, 680],
      [553, 749],
      [588, 801],
      [600, 862],
      [600, 976],
      [600, 1090],
      [585, 1167],
      [541, 1231],
      [477, 1275],
      [400, 1290],
      [323, 1275],
      [259, 1231],
      [215, 1167],
      [200, 1090],
    ],
    humps: [
      { at: 0.2, length: 110, height: 14 },
      { at: 0.529, length: 110, height: 14 },
      { at: 0.76, length: 120, height: 15 },
    ],
    turbos: [
      { at: 0.157, side: -9 },
      { at: 0.369, side: 9 },
      { at: 0.639, side: -9 },
    ],
  },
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
    width: 1000,
    height: 1070,
    surface: 'dirt',
    roadside: 'sand',
    sections: [
      { from: 0.36, to: 0.5, surface: 'sand' },
      { from: 0.6, to: 0.71, surface: 'asphalt' },
    ],
    rivals: 0.84,
    points: [
      [300, 700],
      [300, 613],
      [300, 526],
      [300, 439],
      [300, 352],
      [300, 265],
      [311, 218],
      [341, 180],
      [384, 158],
      [432, 157],
      [558, 183],
      [590, 187],
      [621, 183],
      [726, 160],
      [775, 160],
      [819, 181],
      [849, 220],
      [860, 267],
      [860, 364],
      [860, 462],
      [860, 559],
      [860, 656],
      [860, 754],
      [860, 851],
      [849, 890],
      [820, 919],
      [779, 930],
      [740, 919],
      [711, 890],
      [700, 851],
      [700, 757],
      [700, 664],
      [700, 570],
      [688, 525],
      [655, 492],
      [610, 480],
      [512, 480],
      [415, 480],
      [318, 480],
      [220, 480],
      [175, 492],
      [142, 525],
      [130, 570],
      [130, 662],
      [130, 754],
      [130, 846],
      [141, 888],
      [172, 919],
      [216, 930],
      [258, 919],
      [289, 888],
      [300, 846],
      [300, 773],
    ],
    humps: [
      { at: 0.107, length: 90, height: 11 },
      { at: 0.247, length: 80, height: 10 },
      { at: 0.432, length: 110, height: 13 },
      { at: 0.599, length: 120, height: 15 },
      { at: 0.824, length: 100, height: 12 },
      { at: 0.872, length: 90, height: 11 },
    ],
    turbos: [
      { at: 0.031, side: -9 },
      { at: 0.575, side: 9 },
      { at: 0.847, side: -9 },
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
    id: 'circuit',
    name: { en: 'Speedway', pl: 'Autodrom' },
    level: 3,
    width: 1265,
    height: 1230,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [],
    rivals: 0.85,
    points: [
      [140, 760],
      [140, 666],
      [140, 572],
      [140, 478],
      [140, 384],
      [140, 290],
      [160, 215],
      [215, 160],
      [290, 140],
      [405, 140],
      [520, 140],
      [590, 159],
      [641, 210],
      [660, 280],
      [660, 378],
      [660, 477],
      [660, 575],
      [660, 673],
      [660, 772],
      [660, 870],
      [669, 916],
      [695, 955],
      [734, 981],
      [780, 990],
      [875, 990],
      [970, 990],
      [1045, 970],
      [1100, 915],
      [1120, 840],
      [1120, 760],
      [1120, 680],
      [1120, 600],
      [1097, 515],
      [1035, 453],
      [950, 430],
      [864, 430],
      [778, 430],
      [692, 430],
      [606, 430],
      [520, 430],
      [474, 439],
      [435, 465],
      [409, 504],
      [400, 550],
      [400, 653],
      [400, 756],
      [400, 858],
      [400, 961],
      [390, 1010],
      [362, 1052],
      [320, 1080],
      [269, 1090],
      [220, 1080],
      [178, 1052],
      [150, 1010],
      [140, 961],
      [140, 860],
    ],
    humps: [
      { at: 0.099, length: 130, height: 17 },
      { at: 0.253, length: 110, height: 14 },
      { at: 0.443, length: 110, height: 14 },
      { at: 0.6, length: 120, height: 14 },
      { at: 0.791, length: 150, height: 17 },
      { at: 0.828, length: 110, height: 14 },
    ],
    turbos: [
      { at: 0.024, side: -9 },
      { at: 0.572, side: 9 },
      { at: 0.846, side: -9 },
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
    height: 1110,
    surface: 'asphalt',
    roadside: 'dirt',
    sections: [],
    rivals: 0.84,
    points: [
      [130, 720],
      [130, 618],
      [130, 516],
      [130, 414],
      [130, 312],
      [130, 210],
      [141, 170],
      [170, 141],
      [210, 130],
      [305, 130],
      [400, 130],
      [440, 141],
      [469, 170],
      [480, 210],
      [480, 311],
      [480, 412],
      [480, 512],
      [480, 613],
      [480, 714],
      [480, 815],
      [491, 858],
      [522, 889],
      [565, 900],
      [675, 900],
      [785, 900],
      [828, 889],
      [859, 858],
      [870, 815],
      [870, 730],
      [870, 645],
      [848, 592],
      [795, 570],
      [765, 570],
      [712, 548],
      [690, 495],
      [690, 410],
      [679, 370],
      [650, 341],
      [610, 330],
      [500, 330],
      [390, 330],
      [350, 341],
      [321, 370],
      [310, 410],
      [310, 506],
      [310, 602],
      [310, 699],
      [310, 795],
      [310, 891],
      [298, 936],
      [266, 968],
      [219, 980],
      [174, 968],
      [142, 936],
      [130, 891],
      [130, 806],
    ],
    humps: [
      { at: 0.086, length: 100, height: 13 },
      { at: 0.191, length: 120, height: 16 },
      { at: 0.371, length: 90, height: 11 },
      { at: 0.462, length: 150, height: 17 },
      { at: 0.634, length: 90, height: 11 },
      { at: 0.8, length: 80, height: 10 },
      { at: 0.872, length: 100, height: 13 },
    ],
    turbos: [
      { at: 0.028, side: -9 },
      { at: 0.546, side: 9 },
      { at: 0.834, side: -9 },
    ],
  },
  {
    id: 'swamp',
    name: { en: 'Swamp', pl: 'Bagno' },
    level: 4,
    width: 1030,
    height: 1008,
    surface: 'mud',
    roadside: 'mud',
    sections: [
      { from: 0.37, to: 0.48, surface: 'dirt' },
      { from: 0.73, to: 0.84, surface: 'asphalt' },
    ],
    rivals: 0.86,
    points: [
      [140, 588],
      [140, 500],
      [140, 411],
      [140, 323],
      [140, 234],
      [154, 184],
      [194, 149],
      [245, 140],
      [294, 159],
      [368, 218],
      [442, 276],
      [516, 335],
      [590, 393],
      [664, 452],
      [738, 510],
      [789, 531],
      [844, 522],
      [885, 485],
      [900, 432],
      [900, 352],
      [900, 272],
      [882, 214],
      [833, 178],
      [773, 176],
      [722, 210],
      [661, 286],
      [600, 361],
      [539, 437],
      [478, 513],
      [417, 589],
      [356, 665],
      [337, 700],
      [330, 740],
      [330, 779],
      [317, 826],
      [283, 860],
      [234, 873],
      [187, 860],
      [153, 826],
      [140, 779],
      [140, 684],
    ],
    humps: [
      { at: 0.1, length: 90, height: 11 },
      { at: 0.262, length: 80, height: 10 },
      { at: 0.471, length: 80, height: 10 },
      { at: 0.766, length: 90, height: 11 },
    ],
    turbos: [
      { at: 0.037, side: -9 },
      { at: 0.34, side: 9 },
      { at: 0.608, side: -9 },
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
    width: 1340,
    height: 798,
    surface: 'dust',
    roadside: 'dust',
    sections: [
      { from: 0.18, to: 0.32, surface: 'asphalt' },
      { from: 0.68, to: 0.82, surface: 'asphalt' },
    ],
    gravity: 140,
    rivals: 0.84,
    points: [
      [140, 398],
      [140, 346],
      [152, 291],
      [186, 247],
      [236, 221],
      [293, 218],
      [345, 240],
      [383, 281],
      [430, 363],
      [477, 445],
      [524, 526],
      [571, 608],
      [608, 645],
      [658, 658],
      [682, 658],
      [732, 645],
      [769, 608],
      [823, 514],
      [877, 420],
      [931, 326],
      [1001, 265],
      [1093, 259],
      [1170, 311],
      [1200, 398],
      [1170, 485],
      [1093, 537],
      [1001, 531],
      [931, 470],
      [877, 376],
      [823, 282],
      [769, 188],
      [732, 151],
      [682, 138],
      [658, 138],
      [608, 151],
      [571, 188],
      [524, 270],
      [477, 351],
      [430, 433],
      [383, 515],
      [345, 556],
      [293, 578],
      [236, 575],
      [186, 549],
      [152, 505],
      [140, 450],
    ],
    humps: [
      { at: 0.201, length: 100, height: 13 },
      { at: 0.31, length: 110, height: 15 },
      { at: 0.683, length: 100, height: 13 },
      { at: 0.792, length: 110, height: 15 },
    ],
    turbos: [
      { at: 0.176, side: -9 },
      { at: 0.657, side: 9 },
      { at: 0.876, side: -9 },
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
/** Tak daleko od środka przecięcia sięga druga droga razem z poboczem. */
const CROSSING = 95;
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
  /** Miejsca, w których trasa przecina samą siebie. Każde przecięcie jest tu dwa razy, po razie dla każdej z dróg. */
  crossings: number[];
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
  return { track, samples, ramps: findRamps(samples), length, crossings: findCrossings(samples, length) };
}

/** Szuka par odcinków, które się przecinają. */
function findCrossings(samples: Sample[], length: number): number[] {
  const count = samples.length;
  const crossings: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = samples[i]!;
    const b = samples[(i + 1) % count]!;
    // Sąsiednie punkty tej samej drogi się nie liczą.
    for (let j = i + 25; j < Math.min(count, count + i - 25); j++) {
      const c = samples[j]!;
      if (Math.abs(c.x - a.x) > 2 * SPACING || Math.abs(c.y - a.y) > 2 * SPACING) continue;
      const d = samples[(j + 1) % count]!;
      const sideOf = (from: Sample, to: Sample, { x, y }: Sample) => (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x) > 0;
      if (sideOf(a, b, c) === sideOf(a, b, d) || sideOf(c, d, a) === sideOf(c, d, b)) continue;
      crossings.push((i / count) * length, (j / count) * length);
    }
  }
  return crossings;
}

/** Czy w tym miejscu okrążenia w poprzek biegnie druga droga. */
export function isAtCrossing({ crossings, length, track }: Course, along: number): boolean {
  return crossings.some((at) => {
    const away = Math.abs(along - at);
    return Math.min(away, length - away) < CROSSING + (track.wider ?? 0);
  });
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
