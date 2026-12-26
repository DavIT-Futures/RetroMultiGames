import type { Track } from './tracks';

const KEY = 'retromultigames.race';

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
