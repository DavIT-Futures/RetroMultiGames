import type { Level } from './classes';
import type { Theme, Track } from './tracks';

/** Rzeźba terenu: górki, doliny, hopki, fale i nachylenia. Każda trasa ma własną, zależną od okolicy i klasy. */

export interface Hump {
  /** Środek garbu jako część okrążenia, od 0 do 1. */
  at: number;
  length: number;
  /** Ujemna wysokość to dolina. */
  height: number;
  /** Czy garb wyrzuca auta w powietrze. Zapowiadają go strzałki na podjeździe. */
  isJump?: boolean;
}

export interface Relief {
  humps: Hump[];
  /** Wysokość drobnych fal i nachylenie na boki przy każdym punkcie trasy. Nachylenie jest dodatnie w górę w prawo. */
  swell: Float32Array;
  camber: Float32Array;
}

/** To, co trzeba wiedzieć o trasie, zanim powstanie jej rzeźba. */
interface Ground {
  track: Track;
  samples: { x: number; y: number; dx: number; dy: number }[];
  ramps: Float32Array;
  length: number;
  crossings: number[];
}

type Feature = 'jump' | 'double' | 'hill' | 'valley' | 'rollers' | 'crater';

/** Jak często trafia się każda z form i ile razy większe są wzgórza i doliny. */
type Landscape = Record<Feature, number> & { size: number };

const COUNTRY: Landscape = { jump: 2, double: 1, hill: 3, valley: 3, rollers: 1.5, crater: 0, size: 1 };
const DUNES: Landscape = { jump: 1.5, double: 1, hill: 3, valley: 2, rollers: 3, crater: 0, size: 1.05 };
const SNOW: Landscape = { jump: 2, double: 1, hill: 3, valley: 3, rollers: 1, crater: 0, size: 1.1 };
const PEAKS: Landscape = { jump: 2, double: 1, hill: 4, valley: 3, rollers: 0.5, crater: 0, size: 1.25 };
const STREETS: Landscape = { jump: 2.5, double: 1, hill: 2, valley: 2, rollers: 0.5, crater: 0, size: 0.9 };
const ALLEYS: Landscape = { jump: 1.5, double: 0.5, hill: 3, valley: 2, rollers: 1.5, crater: 0, size: 0.85 };
const SWAMP: Landscape = { jump: 1, double: 0.5, hill: 1.5, valley: 4, rollers: 2, crater: 0, size: 1 };
const CRATERS: Landscape = { jump: 1.5, double: 0.5, hill: 2, valley: 1, rollers: 1, crater: 4, size: 0.9 };
const PITS: Landscape = { jump: 3, double: 2, hill: 2, valley: 2, rollers: 3, crater: 0, size: 1.05 };
const HIGHWAY: Landscape = { jump: 0.7, double: 0, hill: 4, valley: 3, rollers: 0, crater: 0, size: 1 };

const LANDSCAPES: Record<Theme, Landscape> = {
  eight: COUNTRY,
  meadow: COUNTRY,
  autumn: COUNTRY,
  circuit: STREETS,
  city: STREETS,
  town: STREETS,
  alley: ALLEYS,
  desert: DUNES,
  beach: DUNES,
  winter: SNOW,
  glacier: SNOW,
  mountain: PEAKS,
  volcano: PEAKS,
  swamp: SWAMP,
  moon: CRATERS,
  mars: CRATERS,
  rally: PITS,
  quarry: PITS,
  highway: HIGHWAY,
  nightway: HIGHWAY,
  rain: COUNTRY,
  storm: STREETS,
};

/** Na łatwych trasach formy są niższe i rzadsze. */
const STEEPNESS: Record<Level, number> = { 1: 0.85, 2: 0.92, 3: 1, 4: 1.05, 5: 1.1 };
const REST: Record<Level, number> = { 1: 110, 2: 90, 3: 70, 4: 55, 5: 45 };

/** Największe nachylenie drogi na boki: na prostych i w zakrętach. */
const LEAN = 0.13;
const BANK = 0.2;
const SWELL = 2.4;

/** Losowe liczby od 0 do 1, dla tej samej trasy zawsze takie same. */
export function randomFor(id: Track['id'], start: number): () => number {
  let seed = [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 233280, start);
  return () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
}

/** Najkrótsza droga między dwoma miejscami okrążenia. */
export function gapBetween(length: number, a: number, b: number): number {
  const gap = Math.abs(a - b) % length;
  return Math.min(gap, length - gap);
}

const clamp = (value: number, from: number, to: number): number => Math.max(from, Math.min(to, value));

/** `crossing` mówi, jak daleko od przecięcia dróg teren musi być płaski. */
export function shapeRelief(ground: Ground, crossing: number): Relief {
  return { humps: placeFeatures(ground, crossing), ...foldGround(ground, crossing) };
}

/** Idzie wzdłuż trasy od startu i stawia formy jedną za drugą, z krótkim odpoczynkiem po każdej. */
function placeFeatures(ground: Ground, crossing: number): Hump[] {
  const { track, ramps, length, crossings } = ground;
  const { id, theme, level, turbos, obstacles = [], gravity = 270 } = track;
  const random = randomFor(id, 53);
  const landscape = LANDSCAPES[theme];
  const roomAt = findRoom(ground);
  // Przy małym ciążeniu auta i tak latają wysoko.
  const lightness = clamp(gravity / 270, 0.6, 1);
  const indexOf = (along: number) => Math.floor((along / length) * ramps.length) % ramps.length;
  const humps: Hump[] = [];
  const used: Partial<Record<Feature, number>> = {};
  const end = length - 110;

  const tryFeature = (feature: Feature, from: number): number | null => {
    const steep = STEEPNESS[level] * (0.9 + random() * 0.2);
    const wide = landscape.size;
    const parts: { length: number; height: number; isJump?: boolean; gap?: number }[] =
      feature === 'jump'
        ? [{ length: 82 + random() * 16, height: 11 * steep, isJump: true }]
        : feature === 'double'
          ? [{ length: 84, height: 9.5 * steep, isJump: true, gap: 38 }, { length: 84, height: 11 * steep, isJump: true }]
          : feature === 'hill'
            ? [{ length: (230 + random() * 90) * Math.sqrt(wide), height: 18 * steep * wide }]
            : feature === 'valley'
              ? [{ length: (190 + random() * 50) * Math.sqrt(wide), height: -14.5 * steep * wide }]
              : feature === 'crater'
                ? [{ length: 128 + random() * 24, height: -11 * steep }]
                : Array.from({ length: 3 + Math.floor(random() * 2) }, () => ({ length: 62, height: 4.6 * steep }));
    const size = parts.reduce((sum, part) => sum + part.length + (part.gap ?? 0), 0);
    const to = from + size;
    if (to > end) return null;
    if (crossings.some((at) => at > from - crossing && at < to + crossing)) return null;
    const isRough = feature === 'jump' || feature === 'double' || feature === 'rollers';
    if (isRough) {
      // Skok nie może kończyć się na rampie, na plamie ani zaczynać zaraz po turbo.
      for (let along = from; along < to + 50; along += 12) if (Math.abs(ramps[indexOf(along % length)]!) > 0.25) return null;
      if (turbos.some(({ at }) => at * length > from - 130 && at * length < to + 20)) return null;
      if (obstacles.some(({ at }) => at * length > from - 20 && at * length < to + 30)) return null;
    }
    let along = from;
    for (const { length: long, height, isJump, gap = 0 } of parts) {
      const middle = along + long / 2;
      // Przy drugiej drodze wzgórze jest niższe, żeby między drogami nie powstał uskok.
      const room = isRough ? Math.max(0.75, roomAt[indexOf(middle)]!) : roomAt[indexOf(middle)]!;
      const calm = isRough || height < 0 ? 1 : lightness;
      humps.push({ at: middle / length, length: long, height: height * room * calm, ...(isJump && { isJump }) });
      along += long + gap;
    }
    return to;
  };

  for (let along = 135 + random() * 40; along < end; ) {
    // Im częściej coś już było, tym rzadziej się powtarza.
    const order = (Object.keys(LANDSCAPES[theme]) as (Feature | 'size')[])
      .filter((key): key is Feature => key !== 'size' && landscape[key] > 0)
      .map((feature) => ({ feature, luck: random() ** (1 / (landscape[feature] / (1 + (used[feature] ?? 0)))) }))
      .sort((a, b) => b.luck - a.luck);
    let to: number | null = null;
    for (const { feature } of order) {
      to = tryFeature(feature, along);
      if (to === null) continue;
      used[feature] = (used[feature] ?? 0) + 1;
      break;
    }
    along = to === null ? along + 24 : to + REST[level] * (0.4 + random() * 1.1);
  }
  return humps;
}

/** Ile miejsca na zbocza ma każdy punkt trasy: 1 z dala od innych dróg, a mniej, gdy obok biegnie druga. */
function findRoom({ samples, length, track }: Ground): Float32Array {
  const STEP = 3;
  const count = samples.length;
  const spacing = length / count;
  const room = new Float32Array(count);
  for (let i = 0; i < count; i += STEP) {
    let nearest = Infinity;
    for (let j = 0; j < count; j += STEP) {
      if (gapBetween(count, i, j) * spacing < 210) continue;
      nearest = Math.min(nearest, (samples[i]!.x - samples[j]!.x) ** 2 + (samples[i]!.y - samples[j]!.y) ** 2);
    }
    const half = Math.sqrt(nearest) / 2 - (track.wider ?? 0);
    room.fill(clamp((half - 45) / 45, 0.35, 1), i, i + STEP);
  }
  return room;
}

/** Drobne fale wzdłuż drogi i jej nachylenie na boki. Płasko jest na starcie i przy przecięciach, a rampy mają własny kształt. */
function foldGround({ track, samples, ramps, length, crossings }: Ground, crossing: number): Pick<Relief, 'swell' | 'camber'> {
  const count = samples.length;
  const random = randomFor(track.id, 101);
  // Pełna liczba fal na okrążenie, żeby na mecie wszystko się zeszło.
  const wave = (long: number) => {
    const waves = Math.max(1, Math.round(length / long));
    const start = random() * Math.PI * 2;
    return (part: number) => Math.sin(part * waves * Math.PI * 2 + start);
  };
  const [rise, ripple, lean, sway, mood] = [wave(260), wave(150), wave(520), wave(290), wave(900)] as const;
  const swell = new Float32Array(count);
  const camber = new Float32Array(count);
  const REACH = 9;
  for (let i = 0; i < count; i++) {
    const part = i / count;
    const along = part * length;
    const fromStart = (gapBetween(length, along, 0) - 60) / 90;
    const fromCrossing = Math.min(1, ...crossings.map((at) => (gapBetween(length, along, at) - crossing) / 80));
    const open = clamp(Math.min(fromStart, fromCrossing), 0, 1);
    const strength = open * open * (3 - 2 * open) * (1 - Math.abs(ramps[i]!));
    const [a, b] = [samples[(i - REACH + count) % count]!, samples[(i + REACH) % count]!];
    /** Skręt drogi w okolicy, dodatni w prawo. */
    const bend = clamp((a.dx * b.dy - a.dy * b.dx) * 1.2, -1, 1);
    // Zakręty są zwykle wyprofilowane do środka, ale na trudnych trasach niektóre opadają na zewnątrz.
    const profile = track.level < 3 ? 0.85 + 0.15 * mood(part) : 0.4 + 0.75 * mood(part);
    swell[i] = SWELL * (rise(part) * 0.6 + ripple(part) * 0.4) * strength;
    camber[i] = (LEAN * (lean(part) * 0.6 + sway(part) * 0.4) * (1 - Math.abs(bend)) - BANK * bend * profile) * strength;
  }
  return { swell, camber };
}
