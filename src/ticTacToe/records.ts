import type { Level } from './computer';

/** Wyniki gracza na jednym poziomie. */
export interface Score {
  wins: number;
  draws: number;
  losses: number;
}

const KEY = 'retromultigames.ticTacToe';

export function loadScore(level: Level): Score {
  return { wins: 0, draws: 0, losses: 0, ...loadAll()[level] };
}

export function addResult(level: Level, result: keyof Score): void {
  const score = loadScore(level);
  score[result]++;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [level]: score }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania wyników.
    console.warn('Nie udało się zapisać wyniku', error);
  }
}

function loadAll(): Partial<Record<Level, Score>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}
