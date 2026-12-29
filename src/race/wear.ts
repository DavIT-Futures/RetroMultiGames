import { SURFACES, type Surface, type Track } from './tracks';

/** Ślady, które zmieniają drogę w trakcie wyścigu: koleiny na miękkim i guma na asfalcie. */

/** Bok kratki, w której liczy się zużycie drogi. */
const CELL = 4;
/** Ile przybywa w kratce, gdy przejedzie po niej jedno koło w poślizgu. Pełne zużycie to 1. */
const PASS = 0.36;
/** Jaka część tego trafia do sąsiednich kratek, bo koło rozgarnia drogę na boki. */
const SPREAD = 0.35;

export interface Wear {
  columns: number;
  rows: number;
  cells: Float32Array;
}

export type WearKind = 'rut' | 'rubber';

export function newWear({ width, height }: Track): Wear {
  const [columns, rows] = [Math.ceil(width / CELL), Math.ceil(height / CELL)];
  return { columns, rows, cells: new Float32Array(columns * rows) };
}

/** Co zostaje po poślizgu na tej nawierzchni. Lód jest za twardy na koleiny, a z mokrego asfaltu gumę zmywa woda. */
export function wearKind(surface: Surface): WearKind | null {
  if (surface === 'asphalt') return 'rubber';
  return surface !== 'ice' && SURFACES[surface].loose >= 0.4 ? 'rut' : null;
}

const indexOf = ({ columns, rows }: Wear, x: number, y: number): number => {
  const [column, row] = [Math.floor(x / CELL), Math.floor(y / CELL)];
  return column < 0 || row < 0 || column >= columns || row >= rows ? -1 : row * columns + column;
};

/** Zużycie drogi w tym miejscu, od 0 do 1. */
export const wearAt = (wear: Wear, x: number, y: number): number => wear.cells[indexOf(wear, x, y)] ?? 0;

/** Koło w poślizgu przejechało tędy podaną drogę. */
export function wearDown(wear: Wear, x: number, y: number, distance: number): void {
  const amount = (PASS * distance) / CELL;
  for (const [dx, dy, part] of [[0, 0, 1], [CELL, 0, SPREAD], [-CELL, 0, SPREAD], [0, CELL, SPREAD], [0, -CELL, SPREAD]] as const) {
    const index = indexOf(wear, x + dx, y + dy);
    if (index >= 0) wear.cells[index] = Math.min(1, wear.cells[index]! + amount * part);
  }
}
