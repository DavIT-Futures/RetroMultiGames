import { MODELS, type CarModel } from './garage';
import type { Track } from './tracks';

const KEY = 'retromultigames.race';
const CAR_KEY = 'retromultigames.raceCar';

/** Wyniki gracza na jednej trasie. */
export interface TrackResult {
  wins: number;
  /** Najlepszy czas całego wyścigu w sekundach. */
  best: number | null;
}

export function loadResult(id: Track['id']): TrackResult {
  return { wins: 0, best: null, ...loadAll()[id] };
}

/** Zapisuje ukończony wyścig i mówi, czy padł rekord trasy. */
export function saveFinish(id: Track['id'], time: number, won: boolean): boolean {
  const { wins, best } = loadResult(id);
  const newRecord = best === null || time < best;
  const result: TrackResult = { wins: wins + (won ? 1 : 0), best: newRecord ? time : best };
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

/** Czas jak na stoperze: 1:02,4. */
export function formatTime(seconds: number): string {
  const tenths = Math.floor(seconds * 10);
  const rest = `${Math.floor(tenths / 10) % 60}`.padStart(2, '0');
  return `${Math.floor(tenths / 600)}:${rest},${tenths % 10}`;
}

function loadAll(): Partial<Record<Track['id'], TrackResult>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}
