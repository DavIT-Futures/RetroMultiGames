import { type Board, type Mark } from '../ticTacToe/rules';

/** Bok planszy. Na trzynastu polach da się jeszcze wygodnie trafić palcem. */
export const SIZE = 13;
export const CELLS = SIZE * SIZE;
/** Tyle znaków w rzędzie wygrywa. Dłuższy rząd też się liczy. */
export const GOAL = 5;

/** Kierunki, w których układa się rzędy: w prawo, w dół i po obu skosach. */
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
] as const;

/** Wszystkie możliwe piątki, każda jako lista pięciu pól. */
export const FIVES: readonly (readonly number[])[] = DIRECTIONS.flatMap(([dx, dy]) =>
  Array.from({ length: CELLS }, (_, cell) => cell).flatMap((cell) => {
    const endX = (cell % SIZE) + dx * (GOAL - 1);
    const endY = Math.floor(cell / SIZE) + dy * (GOAL - 1);
    if (endX < 0 || endX >= SIZE || endY >= SIZE) return [];
    return [Array.from({ length: GOAL }, (_, i) => cell + i * (dx + dy * SIZE))];
  }),
);

export const emptyBoard = (): Board => Array<Mark | null>(CELLS).fill(null);

/** Pola wszystkich ułożonych piątek. Bez wygranej lista jest pusta. */
export function winningCells(board: Board): number[] {
  const won = FIVES.filter(([first, ...rest]) => board[first!] && rest.every((cell) => board[cell] === board[first!]));
  return [...new Set(won.flat())];
}
