import { t } from '../language';
import { MODELS, type CarModel } from './garage';
import type { Track } from './tracks';

const KEY = 'retromultigames.race';
const CAR_KEY = 'retromultigames.raceCar';
/** Numer kształtu trasy. Po jego podniesieniu stare rekordy czasu przestają się liczyć, a wygrane zostają. */
const LAYOUT = 2;
const NEWER_LAYOUTS: Partial<Record<Track['id'], number>> = {
  eight: 3,
  meadow: 4,
  beach: 4,
  autumn: 3,
  desert: 4,
  winter: 3,
  circuit: 4,
  mountain: 3,
  city: 3,
  swamp: 5,
  volcano: 4,
  glacier: 4,
  moon: 5,
  sleigh: 3,
  valley: 3,
  wetland: 3,
  oasis: 3,
  base: 3,
  forest: 3,
  blizzard: 3,
  canyon: 3,
  crater: 3,
};
const layoutOf = (id: Track['id']): number => NEWER_LAYOUTS[id] ?? LAYOUT;

/** Wyniki gracza na jednej trasie. */
export interface TrackResult {
  wins: number;
  /** Najlepszy czas całego wyścigu w sekundach. */
  best: number | null;
}

interface SavedResult extends TrackResult {
  layout?: number;
}

export function loadResult(id: Track['id']): TrackResult {
  const { wins = 0, best = null, layout } = loadAll()[id] ?? {};
  return { wins, best: layout === layoutOf(id) ? best : null };
}

/** Zapisuje ukończony wyścig i mówi, czy padł rekord trasy. */
export function saveFinish(id: Track['id'], time: number, won: boolean): boolean {
  const { wins, best } = loadResult(id);
  const newRecord = best === null || time < best;
  const result: SavedResult = { wins: wins + (won ? 1 : 0), best: newRecord ? time : best, layout: layoutOf(id) };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [id]: result }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania wyników.
    console.warn('Nie udało się zapisać wyniku', error);
  }
  return newRecord;
}

/** Auto z nagrody jest dostępne po wygraniu swojej trasy. */
export const isUnlocked = ({ prize }: CarModel): boolean => !prize || loadResult(prize).wins > 0;

/** Ostatnio wybrane auto, a na początku pierwsze z listy. */
export function loadCar(): CarModel {
  let id: string | null = null;
  try {
    id = localStorage.getItem(CAR_KEY);
  } catch {
    // Bez pamięci przeglądarki zostaje pierwsze auto.
  }
  const saved = MODELS.find((model) => model.id === id);
  return saved && isUnlocked(saved) ? saved : MODELS[0]!;
}

export function saveCar({ id }: CarModel): void {
  try {
    localStorage.setItem(CAR_KEY, id);
  } catch (error) {
    console.warn('Nie udało się zapisać wybranego auta', error);
  }
}

/** Czas jak na stoperze: 1:02.4, a po polsku 1:02,4. */
export function formatTime(seconds: number): string {
  const tenths = Math.floor(seconds * 10);
  const rest = `${Math.floor(tenths / 10) % 60}`.padStart(2, '0');
  return `${Math.floor(tenths / 600)}:${rest}${t({ en: '.', pl: ',' })}${tenths % 10}`;
}

function loadAll(): Partial<Record<Track['id'], Partial<SavedResult>>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}
