import { DIRECTIONS, isSame, neighbor, STEPS, type Cell } from '../grid';

/** Nieparzyste wymiary: komory leżą na nieparzystych polach, a między nimi jest ziemia albo przejście. */
export const COLUMNS = 17;
export const ROWS = 19;

/** Otwarte pola: maze[y][x]. */
export type Maze = boolean[][];

/** Losuje tunele bez ślepych zaułków, więc z każdego miejsca da się uciec w co najmniej dwie strony. */
export function digMaze(): Maze {
  const maze: Maze = Array.from({ length: ROWS }, () => Array<boolean>(COLUMNS).fill(false));
  const open = ({ x, y }: Cell) => (maze[y]![x] = true);

  const path: Cell[] = [{ x: 1, y: 1 }];
  open(path[0]!);
  while (path.length) {
    const room = path.at(-1)!;
    const next = pickRandom(roomsAround(room).filter((other) => !isOpen(maze, other)));
    if (!next) {
      path.pop();
      continue;
    }
    open(between(room, next));
    open(next);
    path.push(next);
  }

  for (const room of openCells(maze).filter(({ x, y }) => x % 2 && y % 2)) {
    if (exits(maze, room) > 1) continue;
    const walled = roomsAround(room).filter((other) => !isOpen(maze, between(room, other)));
    // Najlepiej połączyć od razu dwa ślepe zaułki.
    const next = pickRandom(walled.filter((other) => exits(maze, other) === 1)) ?? pickRandom(walled);
    if (next) open(between(room, next));
  }
  return maze;
}

export function isOpen(maze: Maze, { x, y }: Cell): boolean {
  return maze[y]?.[x] ?? false;
}

export function openCells(maze: Maze): Cell[] {
  return maze.flatMap((row, y) => row.flatMap((open, x) => (open ? [{ x, y }] : [])));
}

/** Liczba kroków do celu z każdego pola, a Infinity tam, skąd nie da się dojść. */
export function distancesTo(maze: Maze, target: Cell, blocked: Cell[]): number[][] {
  const distances = maze.map((row) => row.map(() => Infinity));
  distances[target.y]![target.x] = 0;
  const queue = [target];
  for (const cell of queue) {
    for (const direction of DIRECTIONS) {
      const next = neighbor(cell, direction);
      if (!isOpen(maze, next) || distances[next.y]![next.x] !== Infinity) continue;
      if (blocked.some((other) => isSame(other, next))) continue;
      distances[next.y]![next.x] = distances[cell.y]![cell.x]! + 1;
      queue.push(next);
    }
  }
  return distances;
}

export function pickRandom<T>(items: T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

function roomsAround({ x, y }: Cell): Cell[] {
  return DIRECTIONS.map((direction) => ({ x: x + 2 * STEPS[direction].x, y: y + 2 * STEPS[direction].y })).filter(
    (room) => room.x > 0 && room.y > 0 && room.x < COLUMNS && room.y < ROWS,
  );
}

function between(a: Cell, b: Cell): Cell {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function exits(maze: Maze, cell: Cell): number {
  return DIRECTIONS.filter((direction) => isOpen(maze, neighbor(cell, direction))).length;
}
