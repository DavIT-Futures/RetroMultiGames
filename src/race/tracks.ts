/** Trasy wyścigów i ich geometria. Jednostka to jeden duży piksel obrazu. */
export type Theme = 'meadow' | 'desert' | 'winter';

interface Hump {
  /** Środek garbu jako część okrążenia, od 0 do 1. */
  at: number;
  length: number;
  height: number;
}

export interface Track {
  /** Od tej nazwy zależy zapis rekordu w telefonie, więc nie wolno jej zmieniać. */
  id: 'meadow' | 'desert' | 'winter';
  name: string;
  theme: Theme;
  width: number;
  height: number;
  /** Jak mocno opony hamują poślizg w bok. */
  grip: number;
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
    theme: 'meadow',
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
      { at: 0.26, length: 100, height: 11 },
      { at: 0.795, length: 100, height: 11 },
    ],
  },
  {
    id: 'desert',
    name: 'Pustynia',
    theme: 'desert',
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
      { at: 0.065, length: 80, height: 10 },
      { at: 0.095, length: 80, height: 10 },
      { at: 0.24, length: 100, height: 12 },
      { at: 0.62, length: 120, height: 17 },
    ],
  },
  {
    id: 'winter',
    name: 'Zima',
    theme: 'winter',
    width: 1110,
    height: 1030,
    grip: 180,
    rivals: 0.8,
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
      { at: 0.08, length: 120, height: 17 },
      { at: 0.7, length: 90, height: 11 },
      { at: 0.735, length: 90, height: 11 },
    ],
  },
];

/** Od środka do krawędzi asfaltu. */
export const ROAD = 30;
/** Od środka drogi do płotu, którego nie da się przejechać. */
export const FENCE = 54;
/** Tu garb całkiem przechodzi w płaski teren. */
const HUMP_END = 80;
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
  return { track, samples, length };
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

/** Wysokość terenu: garby w poprzek drogi, które za płotem znikają. */
export function heightAt({ track, length }: Course, { along, side }: Place): number {
  const far = Math.min(1, Math.max(0, (Math.abs(side) - ROAD) / (HUMP_END - ROAD)));
  if (far === 1) return 0;
  const fade = 1 - far * far * (3 - 2 * far);
  let height = 0;
  for (const hump of track.humps) {
    const away = Math.abs(along - hump.at * length);
    if (away < hump.length / 2) height += (hump.height / 2) * (1 + Math.cos((2 * Math.PI * away) / hump.length));
  }
  return height * fade;
}
