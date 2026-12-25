export type Mark = 'X' | 'O';
/** Dziewięć pól, od lewego górnego, rzędami. */
export type Board = (Mark | null)[];

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export const emptyBoard = (): Board => Array<Mark | null>(9).fill(null);

export const opponentOf = (mark: Mark): Mark => (mark === 'X' ? 'O' : 'X');

/** Nowa plansza z dostawionym znakiem. Poprzednia zostaje bez zmian. */
export function placeMark(board: Board, cell: number, mark: Mark): Board {
  return board.map((current, i) => (i === cell ? mark : current));
}

export function freeCells(board: Board): number[] {
  return board.flatMap((mark, cell) => (mark ? [] : [cell]));
}

/** Pola wszystkich ułożonych trójek. Jednym ruchem można ułożyć dwie naraz. Bez wygranej lista jest pusta. */
export function winningCells(board: Board): number[] {
  const won = LINES.filter(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
  return [...new Set(won.flat())];
}
