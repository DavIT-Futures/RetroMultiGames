import type { Side } from './rules.ts';

/** Tempo gry: minuty na całą partię i sekundy dodawane po każdym ruchu. */
export interface Tempo {
  minutes: number;
  increment: number;
}

const tempo = (minutes: number, increment = 0): Tempo => ({ minutes, increment });
/** Tempa do wyboru, od najszybszych. Nazwy są międzynarodowe, więc takie same w obu językach. */
export const TEMPOS = [
  { name: 'Bullet', tempos: [tempo(1), tempo(1, 1), tempo(2), tempo(2, 1)] },
  { name: 'Blitz', tempos: [tempo(3), tempo(3, 2), tempo(5), tempo(5, 3)] },
  { name: 'Rapid', tempos: [tempo(10), tempo(10, 5), tempo(15, 10), tempo(30)] },
] as const;

export const tempoName = ({ minutes, increment }: Tempo): string => (increment ? `${minutes} + ${increment}` : `${minutes} min`);
export const tempoId = (chosen: Tempo | null): string => (chosen ? `${chosen.minutes}+${chosen.increment}` : '');

/** Ile milisekund zostało białym i czarnym. */
export interface Clock {
  tempo: Tempo;
  white: number;
  black: number;
}

export const newClock = (chosen: Tempo): Clock => ({ tempo: chosen, white: chosen.minutes * 60_000, black: chosen.minutes * 60_000 });
export const timeOf = (clock: Clock, side: Side): number => (side === 1 ? clock.white : clock.black);
export const withTime = (clock: Clock, side: Side, time: number): Clock => ({ ...clock, [side === 1 ? 'white' : 'black']: Math.max(0, time) });

/** Zegar rusza dopiero po pierwszym ruchu każdej ze stron. */
export const isTicking = (movesMade: number): boolean => movesMade >= 2;

/** Minuty i sekundy, a pod koniec także dziesiąte. Zero pokazuje się dopiero, gdy czas naprawdę minął. */
export function showTime(time: number): string {
  if (time < 10_000) {
    const tenths = Math.ceil(time / 100);
    return `0:0${Math.floor(Math.min(99, tenths) / 10)}.${Math.min(99, tenths) % 10}`;
  }
  const seconds = Math.ceil(time / 1000);
  return `${Math.floor(seconds / 60)}:${`${seconds % 60}`.padStart(2, '0')}`;
}

const KEY = 'retromultigames.chessTime';

/** Ostatnio wybrane tempo albo null, czyli gra bez zegara. */
export function loadTempo(): Tempo | null {
  try {
    const id = localStorage.getItem(KEY);
    return TEMPOS.flatMap(({ tempos }): readonly Tempo[] => tempos).find((one) => tempoId(one) === id) ?? null;
  } catch {
    return null;
  }
}

export function saveTempo(chosen: Tempo | null): void {
  try {
    localStorage.setItem(KEY, tempoId(chosen));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra jest wtedy bez zegara.
    console.warn('Nie udało się zapisać tempa', error);
  }
}
