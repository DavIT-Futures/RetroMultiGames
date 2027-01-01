import type { Level } from '../levels';
import { newClock, tempoId, type Clock, type Tempo } from './clock.ts';
import { endingOf, newGame, play, replay, type Game, type Side } from './rules.ts';

/** Niedokończone partie, po jednej na poziom i tempo, bo partia szachów trwa długo i łatwo ją przerwać. */
const KEY = 'retromultigames.chessGames';
/** Partie bez zegara mają klucz z samą nazwą poziomu, tak jak przed dodaniem zegara. */
const keyOf = (level: Level, tempo: Tempo | null): string => (tempo ? `${level} ${tempoId(tempo)}` : level);

interface SavedGame {
  player: Side;
  moves: readonly number[];
  /** Milisekundy białych i czarnych. */
  times?: readonly [number, number];
}

function loadAll(): Record<string, SavedGame | undefined> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** Zapis, który nie jest poprawną, trwającą partią, przepada. */
export function loadGame(level: Level, tempo: Tempo | null): { player: Side; game: Game; clock: Clock | null } | null {
  const saved = loadAll()[keyOf(level, tempo)];
  if (!saved || !Array.isArray(saved.moves) || !saved.moves.length || Math.abs(saved.player) !== 1) return null;
  let game = newGame();
  const { position } = replay(game);
  for (const move of saved.moves) {
    if (!position.legalMoves().includes(move)) return null;
    position.make(move);
    game = play(game, move);
  }
  if (endingOf(game)) return null;
  if (!tempo) return { player: saved.player, game, clock: null };
  const [white, black] = saved.times ?? [0, 0];
  return white > 0 && black > 0 ? { player: saved.player, game, clock: { ...newClock(tempo), white, black } } : null;
}

export function saveGame(level: Level, { player, game, clock }: { player: Side; game: Game; clock: Clock | null }, isOver: boolean): void {
  const saved: SavedGame = { player, moves: game.moves, ...(clock && { times: [Math.round(clock.white), Math.round(clock.black)] }) };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [keyOf(level, clock?.tempo ?? null)]: isOver || !game.moves.length ? undefined : saved }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Gra ma wtedy działać dalej, tylko bez pamiętania partii.
    console.warn('Nie udało się zapisać partii', error);
  }
}
