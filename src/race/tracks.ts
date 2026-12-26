/** Trasy wyścigów i ich geometria. Jednostka to jeden duży piksel obrazu. */
export type Theme =
  | 'meadow'
  | 'desert'
  | 'winter'
  | 'autumn'
  | 'beach'
  | 'city'
  | 'volcano'
  | 'swamp'
  | 'glacier'
  | 'moon';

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
  /** Jak mocno opony hamują poślizg w bok. */
  grip: number;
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
    grip: 270,
    rivals: 0.75,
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
    id: 'desert',
    name: 'Pustynia',
    width: 990,
    height: 1000,
    grip: 235,
    rivals: 0.78,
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
    grip: 180,
    rivals: 0.78,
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
    grip: 235,
    rivals: 0.8,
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
    id: 'beach',
    name: 'Plaża',
    width: 1150,
    height: 950,
    grip: 215,
    rivals: 0.8,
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
    grip: 265,
    rivals: 0.81,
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
    grip: 230,
    rivals: 0.82,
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
    grip: 190,
    rivals: 0.82,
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
    grip: 150,
    rivals: 0.79,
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
    grip: 210,
    gravity: 140,
    rivals: 0.81,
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
/** Tu garb i nasyp zakrętu całkiem przechodzą w płaski teren. */
const HILL_END = 94;
/** O ile zewnętrzny brzeg ostrego zakrętu jest wyżej od wewnętrznego. */
const BANK = 17;
/** Promień zakrętu, przy którym nasyp ma pełną wysokość. */
const BANK_RADIUS = 75;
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
  /** Nasyp przy każdym punkcie: dodatni podnosi prawy brzeg, ujemny lewy. */
  banks: Float32Array;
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
  return { track, samples, banks: findBanks(samples), length };
}

/** Zakręt w lewo podnosi prawy brzeg, a w prawo lewy. Średnia z okolicy daje łagodny wjazd na nasyp. */
function findBanks(samples: Sample[]): Float32Array {
  const REACH = 14;
  const count = samples.length;
  const turns = samples.map(({ dx, dy }, i) => {
    const next = samples[(i + 1) % count]!;
    return (dx * next.dy - dy * next.dx) / SPACING;
  });
  return Float32Array.from(samples, (_, i) => {
    let sum = 0;
    let weights = 0;
    for (let offset = -REACH; offset <= REACH; offset++) {
      const weight = 1 - Math.abs(offset) / (REACH + 1);
      sum += turns[(i + offset + count) % count]! * weight;
      weights += weight;
    }
    const bend = (sum / weights) * BANK_RADIUS;
    // Łagodne łuki zostają płaskie.
    const size = Math.min(1, Math.max(0, (Math.abs(bend) - 0.25) / 0.6));
    return -Math.sign(bend) * size * size * (3 - 2 * size) * BANK;
  });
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

/** Wysokość terenu: garby w poprzek drogi i nasypy na zakrętach, które za płotem znikają. */
export function heightAt({ track, samples, banks, length }: Course, { along, side }: Place): number {
  const far = Math.min(1, Math.max(0, (Math.abs(side) - FENCE) / (HILL_END - FENCE)));
  if (far === 1) return 0;
  const fade = 1 - far * far * (3 - 2 * far);
  let height = 0;
  for (const hump of track.humps) {
    const away = Math.abs(along - hump.at * length);
    if (away < hump.length / 2) height += (hump.height / 2) * (1 + Math.cos((2 * Math.PI * away) / hump.length));
  }
  const at = (along / length) * samples.length;
  const index = Math.floor(at);
  const before = banks[index % samples.length]!;
  const bank = before + (banks[(index + 1) % samples.length]! - before) * (at - index);
  // Nasyp rośnie od wewnętrznego brzegu drogi do zewnętrznego.
  const outward = Math.min(1, Math.max(0, (side * Math.sign(bank) + ROAD) / (2 * ROAD)));
  return (height + Math.abs(bank) * outward) * fade;
}
