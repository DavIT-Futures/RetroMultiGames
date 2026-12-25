export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Cell {
  x: number;
  y: number;
}

export interface Game {
  /** Od głowy do ogona. */
  snake: Cell[];
  direction: Direction;
  /** Skręty, które wąż wykona w kolejnych krokach. */
  turns: Direction[];
  /** Null dopiero wtedy, gdy wąż zajął całą planszę. */
  food: Cell | null;
  score: number;
  crashed: boolean;
}

export const COLUMNS = 17;
export const ROWS = 20;

export const STEPS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Tyle skrętów można zadać z wyprzedzeniem, na przykład przy szybkim zawracaniu. */
const MAX_TURNS = 2;

export function newGame(): Game {
  const x = Math.floor(COLUMNS / 2);
  const y = Math.floor(ROWS / 2);
  const snake = [y - 1, y, y + 1].map((row) => ({ x, y: row }));
  return { snake, direction: 'up', turns: [], food: randomFreeCell(snake), score: 0, crashed: false };
}

/** Pierwszy ruch może prowadzić w każdą stronę: przy ruchu do tyłu głowa zamienia się miejscem z ogonem. */
export function startTowards(game: Game, direction: Direction): Game {
  const snake = direction === OPPOSITE[game.direction] ? [...game.snake].reverse() : game.snake;
  return { ...game, snake, direction };
}

/** Zapamiętuje skręt. Wąż nie może zawrócić w miejscu. */
export function turn(game: Game, direction: Direction): Game {
  const last = game.turns.at(-1) ?? game.direction;
  if (direction === last || direction === OPPOSITE[last] || game.turns.length >= MAX_TURNS) return game;
  return { ...game, turns: [...game.turns, direction] };
}

/** Przesuwa węża o jedno pole. */
export function step(game: Game): Game {
  const [direction = game.direction, ...turns] = game.turns;
  const [head] = game.snake;
  const next = { x: head!.x + STEPS[direction].x, y: head!.y + STEPS[direction].y };
  const eats = game.food !== null && isSame(next, game.food);
  // Koniec ogona właśnie zwalnia swoje pole, chyba że wąż rośnie.
  const body = eats ? game.snake : game.snake.slice(0, -1);

  const outside = next.x < 0 || next.y < 0 || next.x >= COLUMNS || next.y >= ROWS;
  if (outside || body.some((cell) => isSame(cell, next))) return { ...game, direction, turns: [], crashed: true };

  const snake = [next, ...body];
  if (!eats) return { ...game, snake, direction, turns };
  return { ...game, snake, direction, turns, food: randomFreeCell(snake), score: game.score + 1 };
}

export function isOver(game: Game): boolean {
  return game.crashed || game.food === null;
}

/** Czas jednego kroku. Z każdym jabłkiem wąż przyspiesza, aż do 45 jabłek. */
export function stepTime(score: number): number {
  return Math.max(85, 220 - score * 3);
}

function randomFreeCell(snake: Cell[]): Cell | null {
  const free: Cell[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      if (!snake.some((cell) => isSame(cell, { x, y }))) free.push({ x, y });
    }
  }
  return free[Math.floor(Math.random() * free.length)] ?? null;
}

function isSame(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}
