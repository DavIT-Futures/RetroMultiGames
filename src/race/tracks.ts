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
export const SURFACES: Record<Surface, { name: string; grip: number; speed: number }> = {
  asphalt: { name: 'asfalt', grip: 290, speed: 1 },
  dirt: { name: 'szuter', grip: 215, speed: 0.98 },
  sand: { name: 'piach', grip: 185, speed: 0.92 },
  mud: { name: 'błoto', grip: 165, speed: 0.92 },
  snow: { name: 'śnieg', grip: 180, speed: 0.97 },
  ice: { name: 'lód', grip: 120, speed: 1 },
  dust: { name: 'pył', grip: 205, speed: 1 },
  grass: { name: 'trawa', grip: 200, speed: 1 },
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
  name: string;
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
}

export const TRACKS: Track[] = [
  {
    id: 'meadow',
    name: 'Łąka',
    width: 740,
    height: 1010,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [
      { from: 0.4, to: 0.56, surface: 'dirt' },
    ],
    rivals: 0.77,
    points: [
      [150, 560],
      [150, 270],
      [280, 130],
      [480, 130],
      [600, 260],
      [560, 420],
      [450, 530],
      [460, 660],
      [580, 760],
      [550, 880],
      [380, 900],
      [210, 850],
      [150, 710],
    ],
    humps: [
      { at: 0.09, length: 110, height: 15 },
      { at: 0.149, length: 100, height: 13 },
      { at: 0.204, length: 120, height: 15 },
      { at: 0.26, length: 100, height: 11 },
      { at: 0.339, length: 80, height: 10 },
      { at: 0.451, length: 150, height: 16 },
      { at: 0.795, length: 100, height: 11 },
      { at: 0.918, length: 90, height: 11 },
    ],
  },
  {
    id: 'circuit',
    name: 'Autodrom',
    width: 1100,
    height: 1080,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [],
    rivals: 0.82,
    points: [
      [140, 640],
      [140, 340],
      [210, 180],
      [380, 130],
      [620, 130],
      [850, 140],
      [970, 240],
      [940, 390],
      [790, 440],
      [600, 400],
      [450, 450],
      [420, 590],
      [540, 680],
      [760, 660],
      [930, 720],
      [960, 870],
      [840, 960],
      [600, 950],
      [360, 960],
      [190, 900],
      [140, 780],
    ],
    humps: [
      { at: 0.05, length: 130, height: 17 },
      { at: 0.2, length: 110, height: 14 },
      { at: 0.236, length: 110, height: 14 },
      { at: 0.41, length: 120, height: 14 },
      { at: 0.6, length: 110, height: 14 },
      { at: 0.78, length: 170, height: 18 },
      { at: 0.83, length: 110, height: 14 },
    ],
  },
  {
    id: 'desert',
    name: 'Pustynia',
    width: 990,
    height: 1000,
    surface: 'dirt',
    roadside: 'sand',
    sections: [
      { from: 0.26, to: 0.42, surface: 'asphalt' },
      { from: 0.6, to: 0.74, surface: 'sand' },
    ],
    rivals: 0.82,
    points: [
      [130, 620],
      [130, 300],
      [200, 145],
      [350, 130],
      [420, 250],
      [420, 420],
      [510, 520],
      [610, 430],
      [620, 260],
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
      { at: 0.032, length: 80, height: 10 },
      { at: 0.065, length: 80, height: 10 },
      { at: 0.095, length: 80, height: 10 },
      { at: 0.24, length: 100, height: 12 },
      { at: 0.278, length: 100, height: 13 },
      { at: 0.439, length: 170, height: 18 },
      { at: 0.62, length: 120, height: 17 },
      { at: 0.659, length: 90, height: 11 },
      { at: 0.698, length: 120, height: 15 },
      { at: 0.851, length: 150, height: 16 },
    ],
  },
  {
    id: 'winter',
    name: 'Zima',
    width: 1110,
    height: 1030,
    surface: 'snow',
    roadside: 'snow',
    sections: [
      { from: 0.3, to: 0.42, surface: 'ice' },
      { from: 0.5, to: 0.6, surface: 'asphalt' },
      { from: 0.7, to: 0.8, surface: 'ice' },
    ],
    rivals: 0.83,
    points: [
      [140, 700],
      [140, 420],
      [180, 210],
      [330, 125],
      [490, 180],
      [530, 330],
      [450, 460],
      [410, 600],
      [510, 700],
      [660, 640],
      [720, 460],
      [780, 310],
      [900, 260],
      [980, 380],
      [960, 620],
      [900, 820],
      [740, 900],
      [520, 890],
      [320, 920],
      [190, 860],
    ],
    humps: [
      { at: 0.038, length: 150, height: 16 },
      { at: 0.08, length: 120, height: 17 },
      { at: 0.317, length: 150, height: 16 },
      { at: 0.48, length: 100, height: 13 },
      { at: 0.51, length: 80, height: 10 },
      { at: 0.64, length: 90, height: 11 },
      { at: 0.67, length: 90, height: 11 },
      { at: 0.7, length: 90, height: 11 },
      { at: 0.735, length: 90, height: 11 },
      { at: 0.794, length: 120, height: 15 },
      { at: 0.831, length: 120, height: 15 },
      { at: 0.877, length: 170, height: 18 },
    ],
  },
  {
    id: 'autumn',
    name: 'Jesień',
    width: 900,
    height: 1100,
    surface: 'asphalt',
    roadside: 'grass',
    sections: [
      { from: 0.36, to: 0.46, surface: 'mud' },
      { from: 0.62, to: 0.76, surface: 'dirt' },
    ],
    rivals: 0.82,
    points: [
      [140, 640],
      [140, 340],
      [230, 170],
      [420, 130],
      [600, 190],
      [770, 170],
      [800, 320],
      [690, 430],
      [520, 420],
      [400, 510],
      [440, 650],
      [600, 670],
      [750, 740],
      [750, 900],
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
      { at: 0.296, length: 100, height: 13 },
      { at: 0.455, length: 80, height: 10 },
      { at: 0.63, length: 100, height: 12 },
      { at: 0.794, length: 120, height: 15 },
      { at: 0.835, length: 110, height: 14 },
      { at: 0.869, length: 80, height: 10 },
      { at: 0.942, length: 90, height: 11 },
    ],
  },
  {
    id: 'mountain',
    name: 'Górska szosa',
    width: 1050,
    height: 1150,
    surface: 'asphalt',
    roadside: 'dirt',
    sections: [
      { from: 0.52, to: 0.64, surface: 'dirt' },
    ],
    rivals: 0.85,
    points: [
      [140, 720],
      [140, 460],
      [140, 250],
      [260, 130],
      [410, 200],
      [420, 380],
      [500, 520],
      [660, 500],
      [700, 340],
      [760, 180],
      [890, 150],
      [930, 300],
      [900, 520],
      [920, 740],
      [860, 930],
      [700, 1020],
      [570, 920],
      [520, 760],
      [400, 690],
      [310, 800],
      [300, 960],
      [200, 1000],
      [140, 880],
    ],
    humps: [
      { at: 0.04, length: 120, height: 16 },
      { at: 0.085, length: 120, height: 16 },
      { at: 0.25, length: 110, height: 13 },
      { at: 0.42, length: 110, height: 13 },
      { at: 0.545, length: 150, height: 18 },
      { at: 0.59, length: 120, height: 16 },
      { at: 0.73, length: 120, height: 14 },
      { at: 0.9, length: 90, height: 11 },
    ],
  },
  {
    id: 'beach',
    name: 'Plaża',
    width: 1150,
    height: 950,
    surface: 'asphalt',
    roadside: 'sand',
    sections: [
      { from: 0.28, to: 0.42, surface: 'sand' },
      { from: 0.66, to: 0.78, surface: 'sand' },
    ],
    rivals: 0.84,
    points: [
      [130, 560],
      [130, 320],
      [230, 160],
      [430, 130],
      [560, 250],
      [560, 420],
      [680, 520],
      [810, 430],
      [820, 250],
      [925, 135],
      [1030, 260],
      [1030, 520],
      [990, 740],
      [830, 820],
      [640, 720],
      [480, 690],
      [380, 800],
      [230, 820],
      [140, 710],
    ],
    humps: [
      { at: 0.05, length: 100, height: 11 },
      { at: 0.086, length: 120, height: 15 },
      { at: 0.153, length: 170, height: 18 },
      { at: 0.21, length: 100, height: 13 },
      { at: 0.405, length: 80, height: 10 },
      { at: 0.532, length: 150, height: 16 },
      { at: 0.57, length: 80, height: 10 },
      { at: 0.6, length: 80, height: 10 },
      { at: 0.63, length: 90, height: 11 },
      { at: 0.77, length: 100, height: 13 },
      { at: 0.8, length: 80, height: 10 },
      { at: 0.946, length: 90, height: 11 },
    ],
  },
  {
    id: 'city',
    name: 'Neony',
    width: 1000,
    height: 1100,
    surface: 'asphalt',
    roadside: 'dirt',
    sections: [],
    rivals: 0.84,
    points: [
      [130, 700],
      [130, 400],
      [130, 220],
      [220, 130],
      [440, 130],
      [530, 220],
      [530, 380],
      [620, 465],
      [780, 450],
      [870, 540],
      [870, 860],
      [780, 960],
      [600, 960],
      [515, 860],
      [515, 720],
      [420, 630],
      [325, 710],
      [320, 880],
      [225, 970],
      [130, 880],
    ],
    humps: [
      { at: 0.033, length: 100, height: 13 },
      { at: 0.08, length: 120, height: 16 },
      { at: 0.116, length: 90, height: 11 },
      { at: 0.215, length: 170, height: 18 },
      { at: 0.311, length: 100, height: 13 },
      { at: 0.397, length: 90, height: 11 },
      { at: 0.471, length: 80, height: 10 },
      { at: 0.5, length: 80, height: 11 },
      { at: 0.53, length: 80, height: 11 },
      { at: 0.621, length: 150, height: 16 },
      { at: 0.84, length: 80, height: 10 },
    ],
  },
  {
    id: 'volcano',
    name: 'Wulkan',
    width: 1150,
    height: 1050,
    surface: 'dirt',
    roadside: 'dirt',
    sections: [
      { from: 0.18, to: 0.31, surface: 'asphalt' },
      { from: 0.76, to: 0.89, surface: 'asphalt' },
    ],
    rivals: 0.86,
    points: [
      [140, 650],
      [140, 380],
      [250, 210],
      [420, 230],
      [570, 140],
      [760, 130],
      [940, 200],
      [1020, 370],
      [920, 510],
      [740, 470],
      [560, 430],
      [420, 520],
      [440, 680],
      [620, 730],
      [820, 720],
      [980, 800],
      [900, 920],
      [680, 940],
      [450, 900],
      [260, 920],
      [150, 820],
    ],
    humps: [
      { at: 0.036, length: 170, height: 18 },
      { at: 0.082, length: 120, height: 15 },
      { at: 0.211, length: 170, height: 18 },
      { at: 0.25, length: 110, height: 14 },
      { at: 0.28, length: 100, height: 13 },
      { at: 0.45, length: 110, height: 15 },
      { at: 0.611, length: 100, height: 13 },
      { at: 0.648, length: 150, height: 16 },
      { at: 0.688, length: 80, height: 10 },
      { at: 0.79, length: 80, height: 11 },
      { at: 0.82, length: 80, height: 11 },
      { at: 0.85, length: 80, height: 11 },
      { at: 0.892, length: 90, height: 11 },
    ],
  },
  {
    id: 'swamp',
    name: 'Bagno',
    width: 1030,
    height: 1150,
    surface: 'mud',
    roadside: 'mud',
    sections: [
      { from: 0.35, to: 0.5, surface: 'dirt' },
      { from: 0.7, to: 0.82, surface: 'asphalt' },
    ],
    rivals: 0.86,
    points: [
      [140, 760],
      [140, 480],
      [150, 250],
      [290, 130],
      [440, 220],
      [430, 400],
      [520, 540],
      [670, 490],
      [690, 310],
      [790, 160],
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
      { at: 0.03, length: 90, height: 11 },
      { at: 0.06, length: 80, height: 10 },
      { at: 0.09, length: 80, height: 10 },
      { at: 0.118, length: 80, height: 10 },
      { at: 0.171, length: 100, height: 13 },
      { at: 0.296, length: 150, height: 16 },
      { at: 0.447, length: 150, height: 16 },
      { at: 0.575, length: 170, height: 18 },
      { at: 0.62, length: 110, height: 14 },
      { at: 0.659, length: 120, height: 15 },
      { at: 0.75, length: 90, height: 12 },
    ],
  },
  {
    id: 'glacier',
    name: 'Lodowiec',
    width: 1200,
    height: 1000,
    surface: 'ice',
    roadside: 'snow',
    sections: [
      { from: 0.2, to: 0.34, surface: 'snow' },
      { from: 0.6, to: 0.74, surface: 'snow' },
    ],
    rivals: 0.81,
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
      [720, 860],
      [610, 710],
      [480, 590],
      [350, 680],
      [330, 820],
      [230, 890],
      [140, 800],
    ],
    humps: [
      { at: 0.031, length: 90, height: 11 },
      { at: 0.062, length: 90, height: 11 },
      { at: 0.1, length: 100, height: 12 },
      { at: 0.151, length: 120, height: 15 },
      { at: 0.2, length: 110, height: 14 },
      { at: 0.236, length: 100, height: 13 },
      { at: 0.51, length: 120, height: 15 },
      { at: 0.577, length: 170, height: 18 },
      { at: 0.628, length: 150, height: 16 },
      { at: 0.707, length: 80, height: 10 },
      { at: 0.743, length: 120, height: 15 },
    ],
  },
  {
    id: 'moon',
    name: 'Księżyc',
    width: 1200,
    height: 1150,
    surface: 'dust',
    roadside: 'dust',
    sections: [
      { from: 0.36, to: 0.48, surface: 'asphalt' },
      { from: 0.76, to: 0.88, surface: 'asphalt' },
    ],
    gravity: 140,
    rivals: 0.82,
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
      [670, 1000],
      [550, 870],
      [420, 750],
      [310, 860],
      [290, 1000],
      [190, 1010],
      [140, 910],
    ],
    humps: [
      { at: 0.025, length: 80, height: 10 },
      { at: 0.07, length: 120, height: 17 },
      { at: 0.1, length: 100, height: 13 },
      { at: 0.143, length: 170, height: 18 },
      { at: 0.253, length: 80, height: 10 },
      { at: 0.295, length: 100, height: 13 },
      { at: 0.41, length: 90, height: 12 },
      { at: 0.523, length: 170, height: 18 },
      { at: 0.56, length: 110, height: 15 },
      { at: 0.6, length: 110, height: 15 },
      { at: 0.628, length: 90, height: 11 },
      { at: 0.675, length: 150, height: 16 },
      { at: 0.723, length: 120, height: 15 },
      { at: 0.8, length: 110, height: 16 },
    ],
  },
];

/** Od środka do krawędzi asfaltu. */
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

/** Zakręt w lewo ma rampę po prawej, a w prawo po lewej. Średnia z okolicy daje łagodny wjazd. */
function findRamps(samples: Sample[]): Float32Array {
  const REACH = 14;
  const count = samples.length;
  const turns = samples.map(({ dx, dy }, i) => {
    const next = samples[(i + 1) % count]!;
    return (dx * next.dy - dy * next.dx) / SPACING;
  });
  const ramps = Float32Array.from(samples, (_, i) => {
    let sum = 0;
    let weights = 0;
    for (let offset = -REACH; offset <= REACH; offset++) {
      const weight = 1 - Math.abs(offset) / (REACH + 1);
      sum += turns[(i + offset + count) % count]! * weight;
      weights += weight;
    }
    const bend = (sum / weights) * RAMP_RADIUS;
    // Łagodne łuki nie mają rampy.
    const size = Math.min(1, Math.max(0, (Math.abs(bend) - 0.3) / 0.25));
    return -Math.sign(bend) * size * size * (3 - 2 * size);
  });
  // Niedorosłe rampy na łagodnych łukach tylko by przeszkadzały. Start jest zawsze na prostej, więc żadna rampa go nie przecina.
  for (let from = 0, to = 0; from < count; from = to + 1) {
    for (to = from; to < count && ramps[to]; ) to++;
    if (ramps.subarray(from, to).every((ramp) => Math.abs(ramp) < 0.7)) ramps.fill(0, from, to);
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
  const far = Math.min(1, Math.max(0, (Math.abs(side) - FENCE) / (HILL_END - FENCE)));
  if (far === 1) return 0;
  const hump = humpAt(course, along);
  const ramp = rampAt(course, along);
  const outward = side * Math.sign(ramp);
  let height = hump * (1 - far * far * (3 - 2 * far));
  if (ramp && outward > RAMP_START && outward < RAMP_END) {
    const curve = Math.min(1, (outward - RAMP_START) / (LIP - RAMP_START)) ** RAMP_CURVE;
    const wall = Math.min(1, (RAMP_END - outward) / (RAMP_END - DECK_END));
    // Na garbie rampa jest niższa, żeby razem nie urosły za wysoko.
    height += Math.abs(ramp) * RAMP_HEIGHT * curve * wall * Math.max(0, 1 - hump / 45);
  }
  return height;
}

export function surfaceAt({ track, length }: Course, along: number): Surface {
  const part = along / length;
  return track.sections.find(({ from, to }) => part >= from && part < to)?.surface ?? track.surface;
}

/** Czy to miejsce leży na poboczu. Rampa liczy się jak droga. */
export function isOffRoad(course: Course, { along, side }: Place): boolean {
  if (Math.abs(side) <= ROAD + 3) return false;
  return side * rampAt(course, along) <= 0 || Math.abs(rampAt(course, along)) < 0.3;
}
