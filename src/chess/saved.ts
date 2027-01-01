import type { Level } from '../levels';
import { endingOf, newGame, play, replay, type Game, type Side } from './rules';

/** Niedokończone partie, po jednej na poziom, bo partia szachów trwa długo i łatwo ją przerwać. */
const KEY = 'retromultigames.chessGames';

export interface SavedGame {
  player: Side;
  moves: readonly number[];
}

function loadAll(): Partial<Record<Level, SavedGame>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** Zapis, który nie jest poprawną, trwającą partią, przepada. */
export function loadGame(level: Level): { player: Side; game: Game } | null {
  const saved = loadAll()[level];
  if (!saved || !Array.isArray(saved.moves) || !saved.moves.length || Math.abs(saved.player) !== 1) return null;
  let game = newGame();
  const { position } = replay(game);
  for (const move of saved.moves) {
    if (!position.legalMoves().includes(move)) return null;
    position.make(move);
    game = play(game, move);
  }
  return endingOf(game) ? null : { player: saved.player, game };
}

export function saveGame(level: Level, saved: SavedGame | null): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [level]: saved ?? undefined }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania partii.
    console.warn('Nie udało się zapisać partii', error);
  }
}
