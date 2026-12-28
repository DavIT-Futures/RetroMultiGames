import { OBSTACLES, ROAD, SURFACES, type Course } from './tracks';

/** Najszybszy przejazd trasy, którym jadą rywale: ścina zakręty, omija przeszkody i zna prędkość każdego zakrętu. */
export interface RacingLine {
  /** Dla każdego punktu trasy odległość w prawo od środka drogi. */
  offsets: Float32Array;
  /** Dla każdego punktu trasy prędkość, z jaką da się tamtędy przejechać na oponach o przyczepności 1. */
  speeds: Float32Array;
}

/** Tyle miejsca zostaje między autem a krawężnikiem i między autem a przeszkodą. */
const EDGE = 9;
const ROOM = 8;
/** Rywal zaczyna hamować tak wcześnie, jakby zwalniał o tyle na sekundę. */
const BRAKING = 210;
/** Szybciej i tak nie pojedzie żadne auto. */
const LIMIT = 400;

export function findRacingLine(course: Course): RacingLine {
  const { samples, track, length } = course;
  const count = samples.length;
  const spacing = length / count;
  const at = (i: number) => (i + 2 * count) % count;
  const half = ROAD + (track.wider ?? 0) - EDGE;
  const from = new Float32Array(count).fill(-half);
  const to = new Float32Array(count).fill(half);
  for (const { kind, at: place, side } of track.obstacles ?? []) {
    const size = OBSTACLES[kind];
    const reach = Math.ceil((size.length + 14) / spacing);
    const middle = Math.round(place * count);
    for (let i = middle - reach; i <= middle + reach; i++) {
      if (side > 0) to[at(i)] = Math.min(half, side - size.width - ROOM);
      else from[at(i)] = Math.max(-half, side + size.width + ROOM);
    }
  }

  // Tor zachowuje się jak napięta guma na drodze: każdy punkt ciągnie w stronę środka między sąsiadami.
  const offsets = new Float32Array(count);
  const x = (i: number) => samples[i]!.x - samples[i]!.dy * offsets[i]!;
  const y = (i: number) => samples[i]!.y + samples[i]!.dx * offsets[i]!;
  for (const [reach, rounds] of [[14, 120], [7, 120], [3, 80]] as const) {
    for (let round = 0; round < rounds; round++) {
      for (let i = 0; i < count; i++) {
        const [a, b] = [at(i - reach), at(i + reach)];
        const { dx, dy } = samples[i]!;
        const pull = ((x(a) + x(b)) / 2 - x(i)) * -dy + ((y(a) + y(b)) / 2 - y(i)) * dx;
        offsets[i] = Math.max(from[i]!, Math.min(to[i]!, offsets[i]! + pull * 0.6));
      }
    }
  }

  const grip = SURFACES[track.surface].grip * (track.grip ?? 1);
  const speeds = new Float32Array(count);
  const REACH = 5;
  for (let i = 0; i < count; i++) {
    const [a, b] = [at(i - REACH), at(i + REACH)];
    const before = Math.atan2(y(i) - y(a), x(i) - x(a));
    const after = Math.atan2(y(b) - y(i), x(b) - x(i));
    const turn = Math.abs(Math.atan2(Math.sin(after - before), Math.cos(after - before)));
    const bend = turn / (Math.hypot(x(b) - x(a), y(b) - y(a)) / 2);
    speeds[i] = Math.min(LIMIT, Math.sqrt(grip / Math.max(bend, 0.0001)));
  }
  // Przed wolnym zakrętem trzeba zwolnić odpowiednio wcześniej, także przed linią startu.
  for (let i = 2 * count - 1; i >= 0; i--) {
    const next = speeds[at(i + 1)]!;
    speeds[at(i)] = Math.min(speeds[at(i)]!, Math.sqrt(next ** 2 + 2 * BRAKING * spacing));
  }
  return { offsets, speeds };
}
