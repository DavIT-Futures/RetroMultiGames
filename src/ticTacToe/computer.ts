import { freeCells, opponentOf, placeMark, winningCells, type Board, type Mark } from './rules';

export const LEVELS = [
  { id: 'easy', name: 'Łatwy' },
  { id: 'medium', name: 'Średni' },
  { id: 'hard', name: 'Trudny' },
  { id: 'master', name: 'Mistrz' },
] as const;

export type Level = (typeof LEVELS)[number]['id'];

/** Jak często komputer na średnim poziomie zauważa, że trzeba zablokować gracza. */
const MEDIUM_BLOCK_CHANCE = 0.6;

/**
 * Wybiera pole dla komputera:
 * - łatwy stawia gdziekolwiek,
 * - średni kończy swoje trójki, ale nie zawsze blokuje,
 * - trudny zawsze kończy i blokuje, ale nie przewiduje podwójnej groźby,
 * - mistrz liczy wszystkie ruchy do końca, więc można z nim najwyżej zremisować.
 */
export function chooseMove(board: Board, me: Mark, level: Level): number {
  if (level === 'master') return pick(bestCells(board, me));

  const free = freeCells(board);
  if (level === 'easy') return pick(free);

  const wins = free.filter((cell) => completesLine(board, cell, me));
  if (wins.length) return pick(wins);
  const blocks = free.filter((cell) => completesLine(board, cell, opponentOf(me)));
  if (blocks.length && (level === 'hard' || Math.random() < MEDIUM_BLOCK_CHANCE)) return pick(blocks);
  return pick(free);
}

function completesLine(board: Board, cell: number, mark: Mark): boolean {
  return winningCells(placeMark(board, cell, mark)).length > 0;
}

function bestCells(board: Board, me: Mark): number[] {
  const free = freeCells(board);
  // Na pustej planszy każde pole prowadzi do remisu, więc nie ma czego liczyć.
  if (free.length === 9) return free;
  const scores = free.map((cell) => scoreAfter(board, cell, me));
  const best = Math.max(...scores);
  return free.filter((_, i) => scores[i] === best);
}

/** Wynik ruchu przy najlepszej grze obu stron: dodatni to wygrana (szybsza jest lepsza), 0 remis, ujemny przegrana. */
function scoreAfter(board: Board, cell: number, mark: Mark): number {
  const next = placeMark(board, cell, mark);
  const free = freeCells(next);
  if (winningCells(next).length) return 1 + free.length;
  if (!free.length) return 0;
  return -Math.max(...free.map((reply) => scoreAfter(next, reply, opponentOf(mark))));
}

function pick(cells: number[]): number {
  return cells[Math.floor(Math.random() * cells.length)]!;
}
