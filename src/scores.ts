import type { Level } from './levels';

/** Gry z komputerem. Od nazwy zależy klucz w pamięci telefonu, więc nie wolno jej zmieniać. */
export type LevelGame = 'ticTacToe' | 'gomoku' | 'checkers' | 'chess';

/** Wyniki gracza na jednym poziomie. */
export interface Score {
  wins: number;
  draws: number;
  losses: number;
}

const keyOf = (game: LevelGame): string => `retromultigames.${game}`;

export function loadScore(game: LevelGame, level: Level): Score {
  return { wins: 0, draws: 0, losses: 0, ...loadAll(game)[level] };
}

export function addResult(game: LevelGame, level: Level, result: keyof Score): void {
  const score = loadScore(game, level);
  score[result]++;
  try {
    localStorage.setItem(keyOf(game), JSON.stringify({ ...loadAll(game), [level]: score }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania wyników.
    console.warn('Nie udało się zapisać wyniku', error);
  }
}

function loadAll(game: LevelGame): Partial<Record<Level, Score>> {
  try {
    return JSON.parse(localStorage.getItem(keyOf(game)) ?? '{}');
  } catch {
    return {};
  }
}
