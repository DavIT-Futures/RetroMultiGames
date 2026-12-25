import type { Level } from '../levels';
import { opponentOf, type Board, type Mark } from '../ticTacToe/rules';
import { CELLS, FIVES, GOAL } from './rules';

/** Ile jest warta piątka, w której stoi już tyle znaków jednej strony i żaden drugiej. */
const WORTH = [1, 12, 90, 650, 5000, 0];
const WIN = 1_000_000;
/** Bliżej wygranej niż ta granica wynik oznacza pewny koniec partii, a nie ocenę planszy. */
const SURE = WIN - 1000;

/** Jak często łatwy poziom zauważa, że graczowi brakuje jednego znaku. */
const EASY_BLOCK_CHANCE = 0.6;
/** Jak często średni poziom gra byle co zamiast najlepszego widocznego ruchu. */
const MEDIUM_SLIP_CHANCE = 0.3;
const HARD_DEPTH = 2;
const MASTER_DEPTH = 12;
const MAX_TIME_MS = 900;
/** Tyle najlepiej zapowiadających się pól sprawdza w każdym ruchu. */
const WIDTH = 12;
/** Ile kolejnych czwórek liczy ponad zwykłą głębokość. */
const EXTRA_FOURS = 6;

/** Dla każdego pola numery piątek, które przez nie przechodzą. */
const FIVES_AT = Array.from({ length: CELLS }, (_, cell) =>
  FIVES.flatMap((five, i) => (five.includes(cell) ? [i] : [])),
);

/**
 * Wybiera pole dla komputera:
 * - łatwy układa swoje rzędy, ale słabo pilnuje gracza,
 * - średni kończy i blokuje piątki, a poza tym czasem się myli,
 * - trudny przewiduje dwa ruchy naprzód i serie czwórek,
 * - mistrz liczy tak daleko, jak zdąży w niecałą sekundę.
 */
export function chooseMove(board: Board, me: Mark, level: Level): number {
  const position = new Position(board, me);
  if (position.isEmpty()) return Math.floor(CELLS / 2);

  if (level === 'hard') return search(position, HARD_DEPTH, MAX_TIME_MS);
  if (level === 'master') return search(position, MASTER_DEPTH, MAX_TIME_MS);

  const win = position.lastCells(0);
  if (win.length) return pick(win);
  const block = position.lastCells(1);
  if (block.length && (level === 'medium' || Math.random() < EASY_BLOCK_CHANCE)) return pick(block);
  if (level === 'easy') return pick(position.candidates(8, 0.2));
  return Math.random() < MEDIUM_SLIP_CHANCE ? pick(position.candidates(6)) : position.candidates(1)[0]!;
}

/** Strona: 0 to komputer, 1 to gracz. */
type Side = 0 | 1;
const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** Plansza, która po każdym ruchu poprawia tylko te oceny, które się zmieniły. */
class Position {
  /** 0 lub 1 to znak strony, -1 to wolne pole. */
  private readonly cells = new Int8Array(CELLS).fill(-1);
  /** Liczba znaków każdej strony w każdej piątce. */
  private readonly counts = [new Uint8Array(FIVES.length), new Uint8Array(FIVES.length)] as const;
  /** Ile zyska strona, stawiając na danym polu. */
  private readonly gains = [new Int32Array(CELLS), new Int32Array(CELLS)] as const;
  private readonly totals: [number, number] = [0, 0];
  /** Piątki, w których stronie brakuje jednego znaku. */
  private readonly fours: [number, number] = [0, 0];

  constructor(board: Board, me: Mark) {
    FIVES.forEach((_, i) => this.countFive(i, 1));
    board.forEach((mark, cell) => {
      if (mark) this.place(cell, mark === opponentOf(me) ? 1 : 0);
    });
  }

  isEmpty(): boolean {
    return this.cells.every((side) => side === -1);
  }

  place(cell: number, side: Side): void {
    this.change(cell, side, 1);
    this.cells[cell] = side;
  }

  undo(cell: number, side: Side): void {
    this.cells[cell] = -1;
    this.change(cell, side, -1);
  }

  /** Ocena planszy z punktu widzenia strony, która ma ruch. */
  value(side: Side): number {
    return this.totals[side] * 1.3 - this.totals[other(side)];
  }

  hasFour(side: Side): boolean {
    return this.fours[side] > 0;
  }

  /** Pola, na których strona od razu kończy piątkę. */
  lastCells(side: Side): number[] {
    if (!this.fours[side]) return [];
    const found = new Set<number>();
    FIVES.forEach((five, i) => {
      if (this.counts[side][i] === GOAL - 1 && !this.counts[other(side)][i]) {
        found.add(five.find((cell) => this.cells[cell] === -1)!);
      }
    });
    return [...found];
  }

  /** Czy ruch tworzy czwórkę, na którą przeciwnik musi odpowiedzieć. */
  makesFour(cell: number, side: Side): boolean {
    return FIVES_AT[cell]!.some((i) => this.counts[side][i] === GOAL - 2 && !this.counts[other(side)][i]);
  }

  /** Wolne pola od najlepiej zapowiadającego się. Liczy się własny zysk i to, co straci przeciwnik. */
  candidates(limit: number, defence = 0.8, side: Side = 0): number[] {
    const own = this.gains[side];
    const theirs = this.gains[other(side)];
    const free: { cell: number; score: number }[] = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (this.cells[cell] === -1) free.push({ cell, score: own[cell]! + defence * theirs[cell]! });
    }
    return free
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ cell }) => cell);
  }

  private change(cell: number, side: Side, by: 1 | -1): void {
    for (const i of FIVES_AT[cell]!) {
      this.countFive(i, -1);
      this.counts[side][i]! += by;
      this.countFive(i, 1);
    }
  }

  /** Dolicza piątkę do ocen albo ją z nich zdejmuje. */
  private countFive(i: number, by: 1 | -1): void {
    for (const side of [0, 1] as const) {
      // Piątki, w której stoi znak przeciwnika, nie da się już ułożyć.
      if (this.counts[other(side)][i]) continue;
      const count = this.counts[side][i]!;
      this.totals[side] += by * WORTH[count]!;
      if (count === GOAL - 1) this.fours[side] += by;
      if (count === GOAL) continue;
      const gain = by * (WORTH[count + 1]! - WORTH[count]!);
      for (const cell of FIVES[i]!) this.gains[side][cell]! += gain;
    }
  }
}

class OutOfTime extends Error {}

/** Szuka coraz głębiej i zwraca najlepszy ruch z ostatniej głębokości, którą zdążyło sprawdzić w całości. */
function search(position: Position, maxDepth: number, timeMs: number): number {
  const win = position.lastCells(0);
  if (win.length) return pick(win);
  const block = position.lastCells(1);
  if (block.length) return pick(block);

  const deadline = performance.now() + timeMs;
  let moves = position.candidates(WIDTH * 2);
  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      const scored = scoreMoves(position, moves, depth, deadline);
      moves = scored.map(({ cell }) => cell);
      // Dalej nie ma czego szukać: wygrana albo przegrana jest już pewna.
      if (Math.abs(scored[0]!.score) > SURE) break;
    } catch (error) {
      if (!(error instanceof OutOfTime)) throw error;
      break;
    }
  }
  return moves[0]!;
}

function scoreMoves(position: Position, moves: number[], depth: number, deadline: number) {
  let best = -Infinity;
  const scored = moves.map((cell) => {
    position.place(cell, 0);
    try {
      const score = -negamax(position, 1, depth - 1, -Infinity, -best, 1, EXTRA_FOURS, deadline);
      best = Math.max(best, score);
      return { cell, score };
    } finally {
      position.undo(cell, 0);
    }
  });
  return scored.sort((a, b) => b.score - a.score);
}

/** Wynik przy najlepszej grze obu stron, z punktu widzenia tej, która ma ruch. Szybsza wygrana jest warta więcej. */
function negamax(
  position: Position,
  side: Side,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  extraFours: number,
  deadline: number,
): number {
  if (performance.now() > deadline) throw new OutOfTime();
  if (position.hasFour(side)) return WIN - ply;

  const play = (cell: number, nextDepth: number, nextExtra: number, from: number): number => {
    position.place(cell, side);
    try {
      return -negamax(position, other(side), nextDepth, -beta, -from, ply + 1, nextExtra, deadline);
    } finally {
      position.undo(cell, side);
    }
  };

  // Przeciwnikowi brakuje jednego znaku: wymuszona obrona nie skraca liczenia, a dwóch pól naraz nie da się obronić.
  if (position.hasFour(other(side))) {
    const [cell, second] = position.lastCells(other(side));
    return second === undefined ? play(cell!, depth, extraFours, alpha) : -(WIN - ply - 1);
  }

  let best = -Infinity;
  let moves: number[];
  if (depth > 0) {
    moves = position.candidates(WIDTH, 0.8, side);
    if (!moves.length) return 0;
  } else {
    // Na końcu liczenia sprawdza już tylko czwórki, bo przeciwnik musi na nie odpowiadać.
    best = position.value(side);
    if (best >= beta || !extraFours) return best;
    moves = position.candidates(WIDTH, 0, side).filter((cell) => position.makesFour(cell, side));
  }
  for (const cell of moves) {
    best = Math.max(best, play(cell, Math.max(0, depth - 1), depth > 0 ? extraFours : extraFours - 1, Math.max(alpha, best)));
    if (best >= beta) break;
  }
  return best;
}

function pick(cells: number[]): number {
  return cells[Math.floor(Math.random() * cells.length)]!;
}
