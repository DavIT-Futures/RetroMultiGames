import { t } from '../language';
import { MODELS, type CarModel } from './garage';
import type { Track } from './tracks';
import { conditionsOf, type Conditions } from './weather';

const KEY = 'retromultigames.race';
const CAR_KEY = 'retromultigames.raceCar';
/** Numer kształtu tras. Po jego podniesieniu stare rekordy czasu przestają się liczyć, a wygrane zostają. */
const LAYOUT = 6;

/** Wyniki gracza na jednej trasie. */
export interface TrackResult {
  wins: number;
  /** Najlepszy czas całego wyścigu w sekundach. */
  best: number | null;
}

interface SavedResult extends TrackResult {
  layout?: number;
  /** Najlepsze czasy w nocy, w deszczu i w burzy. Czas w zwykłych warunkach jest w `best`. */
  bests?: Partial<Record<Conditions, number>>;
}

/** Wygrane liczą się razem, a rekord czasu jest osobny dla każdych warunków. */
export function loadResult(id: Track['id'], conditions: Conditions = 'clear'): TrackResult {
  const { wins = 0, best = null, bests, layout } = loadAll()[id] ?? {};
  if (layout !== LAYOUT) return { wins, best: null };
  return { wins, best: conditions === 'clear' ? best : (bests?.[conditions] ?? null) };
}

/** Zapisuje ukończony wyścig i mówi, czy padł rekord trasy. */
export function saveFinish(track: Track, time: number, won: boolean): boolean {
  const { id } = track;
  const conditions = conditionsOf(track);
  const { wins, best } = loadResult(id, conditions);
  const newRecord = best === null || time < best;
  const saved = loadAll()[id];
  const bests = saved?.layout === LAYOUT ? saved.bests : undefined;
  const result: SavedResult = { wins: wins + (won ? 1 : 0), best: loadResult(id).best, layout: LAYOUT, bests };
  if (newRecord && conditions === 'clear') result.best = time;
  else if (newRecord) result.bests = { ...bests, [conditions]: time };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [id]: result }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania wyników.
    console.warn('Nie udało się zapisać wyniku', error);
  }
  return newRecord;
}

/** Ile nowych tras, tych z zakładki bez końca, gracz już wygrał. */
export const countWonNewTracks = (): number => Object.entries(loadAll()).filter(([id, { wins = 0 }]) => /^new\d+$/.test(id) && wins > 0).length;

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

function loadAll(): Record<string, Partial<SavedResult>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}
