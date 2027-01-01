/**
 * Warcaby klasyczne na planszy 8 na 8: pionki biją także do tyłu, damka chodzi o dowolną liczbę pól,
 * bicie jest obowiązkowe i trzeba zbić jak najwięcej. Zasady są z kodeksu Polskiego Związku Warcabowego.
 */

export const SIZE = 8;
export const CELLS = SIZE * SIZE;

/** Gracz (1) ma bierki na dole planszy i idzie w górę, a komputer (-1) odwrotnie. */
export type Side = 1 | -1;
/** Znak mówi, czyja to bierka: 1 to pionek, 2 damka, 0 puste pole. */
export type Piece = -2 | -1 | 0 | 1 | 2;
export type Board = readonly Piece[];

export const MAN = 1;
export const KING = 2;

export interface Move {
  from: number;
  /** Kolejne pola, na których bierka staje. Ostatnie jest końcem ruchu. */
  path: readonly number[];
  /** Pola zbitych bierek w kolejności bicia. */
  captured: readonly number[];
}

export interface Game {
  board: Board;
  turn: Side;
  /** Ruchy samymi damkami od ostatniego bicia albo ruchu pionkiem. */
  quiet: number;
  /** Pozycje od ostatniego bicia albo ruchu pionkiem, bo wcześniejsze nie mogą się powtórzyć. */
  seen: readonly string[];
}

/** Kierunki po skosie. Dwa pierwsze idą w górę planszy. */
const STEPS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
/** Dla każdego pola i kierunku kolejne pola aż do brzegu planszy. */
const RAYS: readonly (readonly (readonly number[])[])[] = Array.from({ length: CELLS }, (_, cell) =>
  STEPS.map(([dx, dy]) => {
    const ray: number[] = [];
    for (let [x, y] = [(cell % SIZE) + dx, Math.floor(cell / SIZE) + dy]; x >= 0 && y >= 0 && x < SIZE && y < SIZE; x += dx, y += dy) ray.push(y * SIZE + x);
    return ray;
  }),
);

export const isDark = (cell: number): boolean => ((cell % SIZE) + Math.floor(cell / SIZE)) % 2 === 1;
export const opponentOf = (side: Side): Side => (side === 1 ? -1 : 1);
export const isKing = (piece: number): boolean => piece === KING || piece === -KING;
/** Rząd, w którym pionek zostaje damką. */
const lastRow = (side: Side): number => (side === 1 ? 0 : SIZE - 1);
export const endOf = ({ path }: Move): number => path[path.length - 1]!;

export function newGame(starter: Side): Game {
  const board = Array.from({ length: CELLS }, (_, cell): Piece => {
    const row = Math.floor(cell / SIZE);
    if (!isDark(cell)) return 0;
    return row < 3 ? -1 : row >= SIZE - 3 ? 1 : 0;
  });
  return { board, turn: starter, quiet: 0, seen: [keyOf(board, starter)] };
}

/** Wszystkie dozwolone ruchy. Gdy da się bić, są to tylko bicia największej możliwej liczby bierek. */
export function legalMoves(board: ArrayLike<number>, side: Side): Move[] {
  const captures: Move[] = [];
  for (let cell = 0; cell < CELLS; cell++) if (board[cell]! * side > 0 && canCapture(board, cell, side)) addCaptures(board, cell, side, captures);
  if (captures.length) {
    const most = captures.reduce((max, { captured }) => Math.max(max, captured.length), 0);
    return captures.filter(({ captured }) => captured.length === most);
  }
  const moves: Move[] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    const piece = board[cell]! * side;
    if (piece <= 0) continue;
    const [first, last] = piece === KING ? [0, 4] : side === 1 ? [0, 2] : [2, 4];
    for (let d = first; d < last; d++) {
      for (const to of RAYS[cell]![d]!) {
        if (board[to]) break;
        moves.push({ from: cell, path: [to], captured: [] });
        if (piece === MAN) break;
      }
    }
  }
  return moves;
}

/** Szybkie sprawdzenie, bo komputer pyta o to setki tysięcy razy na ruch. */
function canCapture(board: ArrayLike<number>, from: number, side: Side): boolean {
  const canFly = board[from]! * side === KING;
  for (let d = 0; d < 4; d++) {
    const ray = RAYS[from]![d]!;
    let i = 0;
    if (canFly) while (i < ray.length && !board[ray[i]!]) i++;
    if (i + 1 < ray.length && board[ray[i]!]! * side < 0 && !board[ray[i + 1]!]) return true;
  }
  return false;
}

/** Zbite bierki znikają dopiero po całym biciu, więc nie można ich przeskoczyć drugi raz. */
function addCaptures(board: ArrayLike<number>, from: number, side: Side, moves: Move[]): void {
  const canFly = board[from]! * side === KING;
  const path: number[] = [];
  const captured: number[] = [];
  // Pole, z którego bierka ruszyła, jest w trakcie bicia wolne.
  const at = (cell: number): number => (cell === from ? 0 : board[cell]!);
  const jump = (cell: number): void => {
    let canGoOn = false;
    for (const ray of RAYS[cell]!) {
      let i = 0;
      if (canFly) while (i < ray.length && !at(ray[i]!)) i++;
      const victim = ray[i];
      if (victim === undefined || at(victim) * side >= 0 || captured.includes(victim)) continue;
      for (let j = i + 1; j < ray.length && !at(ray[j]!); j++) {
        canGoOn = true;
        path.push(ray[j]!);
        captured.push(victim);
        jump(ray[j]!);
        path.pop();
        captured.pop();
        if (!canFly) break;
      }
    }
    if (!canGoOn && path.length) moves.push({ from, path: [...path], captured: [...captured] });
  };
  jump(from);
}

/** Pionek zostaje damką tylko wtedy, gdy kończy ruch w ostatnim rzędzie. */
export function pieceAfter(piece: number, cell: number): Piece {
  const side: Side = piece > 0 ? 1 : -1;
  return (Math.floor(cell / SIZE) === lastRow(side) ? KING * side : piece) as Piece;
}

export function play(game: Game, move: Move): Game {
  const board = [...game.board];
  const piece = board[move.from]!;
  const to = endOf(move);
  board[move.from] = 0;
  for (const cell of move.captured) board[cell] = 0;
  board[to] = pieceAfter(piece, to);
  const turn = opponentOf(game.turn);
  const isQuiet = isKing(piece) && !move.captured.length;
  return { board, turn, quiet: isQuiet ? game.quiet + 1 : 0, seen: [...(isQuiet ? game.seen : []), keyOf(board, turn)] };
}

export const keyOf = (board: ArrayLike<number>, turn: Side): string => `${turn}:${Array.from(board).join('')}`;

/** Po 20 ruchach każdej strony samymi damkami jest remis, a gdy zostały najwyżej trzy damki, już po 5. */
const QUIET_LIMIT = 40;
const FEW_KINGS_LIMIT = 10;

/** Wynik partii albo null, gdy gra trwa. Kto nie ma ruchu, ten przegrywa. */
export function resultOf({ board, turn, quiet, seen }: Game): Side | 'draw' | null {
  if (!legalMoves(board, turn).length) return opponentOf(turn);
  const pieces = board.filter((piece) => piece !== 0);
  const isFew = pieces.length <= 3 && pieces.every(isKing);
  if (quiet >= (isFew ? FEW_KINGS_LIMIT : QUIET_LIMIT)) return 'draw';
  const now = seen[seen.length - 1];
  return seen.filter((key) => key === now).length >= 3 ? 'draw' : null;
}

/** Dwa bicia różnią się czasem tylko drogą, a na planszy zostaje po nich to samo. */
export function hasSameResult(a: Move, b: Move): boolean {
  return a.from === b.from && endOf(a) === endOf(b) && a.captured.length === b.captured.length && a.captured.every((cell) => b.captured.includes(cell));
}
