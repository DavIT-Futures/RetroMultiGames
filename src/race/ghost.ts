import { MODELS, type CarModel } from './garage';
import { loadOptions } from './options';
import type { Race } from './rules';
import type { Track } from './tracks';
import { conditionsOf } from './weather';

/** Ghost: zapis najlepszego przejazdu gracza, który jedzie obok niego jako przezroczyste auto i w nic nie uderza. */

const KEY = 'retromultigames.raceGhost.';
/** Numer kształtu tras i zapisu. Po jego podniesieniu stare duchy znikają. */
const VERSION = 1;
/** Co ile sekund zapisuje się miejsce auta i na ile części dzieli się jednostka drogi i radian. */
const EVERY = 0.1;
const SCALE = [10, 10, 10, 10000] as const;
/** Najwyżej tyle przejazdów zostaje w telefonie. Najstarsze ustępują nowym. */
const MOST = 80;

/** Kolejne miejsca auta: x, y, wysokość i kierunek, po cztery liczby. */
type Trail = number[];

export interface Ghost {
  model: CarModel;
  time: number;
  trail: Trail;
}

interface SavedGhost {
  version: number;
  model: string;
  time: number;
  savedAt: number;
  trail: string;
}

export interface GhostSpot {
  x: number;
  y: number;
  z: number;
  angle: number;
}

const keyOf = (track: Track): string => `${KEY}${track.id}.${conditionsOf(track)}`;
const turn = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Zapisuje, gdzie jest auto gracza. Wywoływane co klatkę, a miejsca w równych odstępach czasu liczy z dwóch ostatnich klatek. */
export class GhostRecorder {
  readonly trail: Trail = [];
  private last: (GhostSpot & { time: number }) | null = null;

  add({ cars, time }: Race): void {
    const { x, y, z, angle } = cars[0]!;
    const now = { x, y, z, angle, time };
    const last = this.last ?? now;
    for (let due = (this.trail.length / 4) * EVERY; due <= time; due += EVERY) {
      const part = time > last.time ? Math.max(0, (due - last.time) / (time - last.time)) : 1;
      const between = (from: number, to: number) => from + (to - from) * part;
      this.trail.push(between(last.x, x), between(last.y, y), between(last.z, z), turn(last.angle + turn(angle - last.angle) * part));
    }
    this.last = now;
  }
}

/** Gdzie ghost jest w tej chwili wyścigu albo null, gdy już dojechał. */
export function ghostAt({ trail }: Ghost, time: number): GhostSpot | null {
  const spot = Math.max(0, time / EVERY);
  const i = Math.floor(spot) * 4;
  if (i + 7 >= trail.length) return null;
  const part = spot % 1;
  const between = (k: number) => trail[i + k]! + (trail[i + 4 + k]! - trail[i + k]!) * part;
  return { x: between(0), y: between(1), z: between(2), angle: trail[i + 3]! + turn(trail[i + 7]! - trail[i + 3]!) * part };
}

/** Ghost na tę trasę w tej pogodzie, jeśli jest i jeśli gracz go nie wyłączył. */
export function ghostOf(track: Track): Ghost | null {
  if (loadOptions().ghost === 'off') return null;
  const saved = load(keyOf(track));
  const model = MODELS.find(({ id }) => id === saved?.model);
  return saved && model ? { model, time: saved.time, trail: decode(saved.trail) } : null;
}

/** Zostawia przejazd, jeśli jest szybszy od zapisanego. */
export function saveGhost(track: Track, model: CarModel, time: number, { trail }: GhostRecorder): void {
  const key = keyOf(track);
  const best = load(key);
  if (best && best.time <= time) return;
  const saved: SavedGhost = { version: VERSION, model: model.id, time, savedAt: Date.now(), trail: encode(trail) };
  try {
    const others = Object.keys(localStorage)
      .filter((other) => other.startsWith(KEY) && other !== key)
      .sort((a, b) => (load(a)?.savedAt ?? 0) - (load(b)?.savedAt ?? 0));
    while (others.length >= MOST) localStorage.removeItem(others.shift()!);
    localStorage.setItem(key, JSON.stringify(saved));
  } catch (error) {
    // Bez miejsca w pamięci albo z zablokowanym zapisem gra działa dalej, tylko bez tego ducha.
    console.warn('Nie udało się zapisać przejazdu', error);
  }
}

function load(key: string): SavedGhost | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as SavedGhost | null;
    return saved?.version === VERSION ? saved : null;
  } catch {
    return null;
  }
}

function encode(trail: Trail): string {
  const bytes = new Uint8Array(Int16Array.from(trail, (value, i) => Math.round(value * SCALE[i % 4]!)).buffer);
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function decode(text: string): Trail {
  const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  return Array.from(new Int16Array(bytes.buffer), (value, i) => value / SCALE[i % 4]!);
}
