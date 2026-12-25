import { DIRECTIONS, isSame, neighbor, OPPOSITE, STEPS, type Cell, type Direction } from '../grid';
import { digMaze, distancesTo, isOpen, openCells, pickRandom, type Maze } from './maze';

interface Walker {
  /** Pole, z którego idzie. */
  at: Cell;
  /** Null, gdy stoi. */
  direction: Direction | null;
  /** Część drogi do następnego pola, od 0 do 1. */
  progress: number;
}

export interface Mole extends Walker {
  /** Kierunek zadany palcem. Kret skręci, gdy tylko będzie mógł. */
  wanted: Direction | null;
  facing: Direction;
  /** Ostatnie pole, które kret ma za sobą. */
  behind: Cell | null;
}

export interface Weasel extends Walker {
  den: Cell;
  /** Sekundy do wyjścia z nory. W norze łasica jest niegroźna. */
  wait: number;
  scared: boolean;
  /** Jak często na rozwidleniu wybiera najkrótszą drogę do kreta. */
  cunning: number;
}

export interface Mound {
  cell: Cell;
  /** Sekundy do osypania się. */
  left: number;
}

export interface Game {
  level: number;
  score: number;
  lives: number;
  maze: Maze;
  seeds: Cell[];
  onions: Cell[];
  mole: Mole;
  weasels: Weasel[];
  mounds: Mound[];
  /** Tyle kopców można jeszcze usypać na tym poziomie. */
  moundsLeft: number;
  /** Sekundy działania cebuli. */
  onionLeft: number;
}

export type Outcome = 'caught' | 'cleared' | null;

const MOLE_START: Cell = { x: 7, y: 17 };
const ONIONS: Cell[] = [
  { x: 1, y: 13 },
  { x: 9, y: 7 },
  { x: 15, y: 15 },
];
const DENS: { den: Cell; cunning: number }[] = [
  { den: { x: 1, y: 1 }, cunning: 0.8 },
  { den: { x: 15, y: 1 }, cunning: 0.5 },
  { den: { x: 7, y: 1 }, cunning: 0.2 },
];

const LIVES = 3;
const MOUNDS = 3;
const MOUND_TIME = 6;
const SEED_POINTS = 5;
const ONION_POINTS = 25;
const WEASEL_POINTS = 100;
const LEVEL_POINTS = 200;

/** Prędkości w polach na sekundę. */
const MOLE_SPEED = 5.4;
const SCARED_SPEED = 2.4;
const weaselSpeed = (level: number) => Math.min(5.2, 3.7 + level * 0.25);
const onionTime = (level: number) => Math.max(3, 7 - level * 0.5);

/** Bliżej niż tyle pól łasica łapie kreta. */
const TOUCH = 0.6;
/** Tak daleko za rozwidleniem spóźniony skręt jeszcze się liczy. */
const LATE_TURN = 0.25;

export function newGame(): Game {
  return newLevel(1, 0, LIVES);
}

export function nextLevel({ level, score, lives }: Game): Game {
  return newLevel(level + 1, score, lives);
}

function newLevel(level: number, score: number, lives: number): Game {
  const maze = digMaze();
  const taken = [MOLE_START, ...ONIONS];
  return {
    level,
    score,
    lives,
    maze,
    seeds: openCells(maze).filter((cell) => !taken.some((other) => isSame(other, cell))),
    onions: ONIONS,
    ...startingPlaces(level),
    moundsLeft: MOUNDS,
  };
}

/** Po złapaniu wszyscy wracają na start, a zebrane ziarna zostają zebrane. */
export function backToStart(game: Game): Game {
  return { ...game, ...startingPlaces(game.level) };
}

function startingPlaces(level: number): Pick<Game, 'mole' | 'weasels' | 'mounds' | 'onionLeft'> {
  return {
    mole: { at: MOLE_START, direction: null, progress: 0, wanted: null, facing: 'up', behind: null },
    weasels: DENS.map(({ den, cunning }, i) => ({
      at: den,
      direction: null,
      progress: 0,
      den,
      wait: 0.5 + i * 3,
      scared: false,
      cunning: Math.min(0.95, cunning + (level - 1) * 0.05),
    })),
    mounds: [],
    onionLeft: 0,
  };
}

export function position({ at, direction, progress }: Walker): Cell {
  const { x, y } = direction ? STEPS[direction] : { x: 0, y: 0 };
  return { x: at.x + x * progress, y: at.y + y * progress };
}

/** Zapamiętuje kierunek. Zawrócić można od razu, a skręcić na rozwidleniu. */
export function steer({ mole, maze }: Game, direction: Direction): void {
  mole.wanted = direction;
  if (!mole.direction || direction === mole.direction) return;
  if (direction === OPPOSITE[mole.direction]) {
    turnBack(mole);
    mole.behind = mole.at;
    mole.facing = direction;
  } else if (mole.progress < LATE_TURN && isOpen(maze, neighbor(mole.at, direction))) {
    mole.direction = mole.facing = direction;
    mole.progress = 0;
  }
}

/** Zasypuje tunel za kretem. Łasice muszą kopiec obejść, a kret przejdzie. */
export function pileMound(game: Game): void {
  const { mole, mounds, weasels } = game;
  const cell = mole.behind;
  if (!cell || !game.moundsLeft || mounds.some((mound) => isSame(mound.cell, cell))) return;
  mounds.push({ cell, left: MOUND_TIME });
  game.moundsLeft--;
  for (const weasel of weasels) {
    if (weasel.direction && isSame(neighbor(weasel.at, weasel.direction), cell)) turnBack(weasel);
  }
}

/** Przesuwa grę o ułamek sekundy, zmieniając ją w miejscu. */
export function tick(game: Game, seconds: number): Outcome {
  game.mounds.forEach((mound) => (mound.left -= seconds));
  game.mounds = game.mounds.filter((mound) => mound.left > 0);
  game.onionLeft = Math.max(0, game.onionLeft - seconds);
  if (!game.onionLeft) game.weasels.forEach((weasel) => (weasel.scared = false));

  moveMole(game, seconds);
  if (!game.seeds.length) {
    game.score += LEVEL_POINTS;
    return 'cleared';
  }
  moveWeasels(game, seconds);
  return meetWeasels(game);
}

function moveMole(game: Game, seconds: number): void {
  const { mole, maze } = game;
  const choose = () => {
    const way = [mole.wanted, mole.direction].find((direction) => direction && isOpen(maze, neighbor(mole.at, direction)));
    if (way) mole.facing = way;
    return way ?? null;
  };
  const from = mole.at;
  if (!walk(mole, MOLE_SPEED * seconds, choose)) return;

  const { at } = mole;
  mole.behind = from;
  game.mounds = game.mounds.filter((mound) => !isSame(mound.cell, at));
  const without = (cells: Cell[]) => cells.filter((cell) => !isSame(cell, at));
  const seeds = without(game.seeds);
  if (seeds.length < game.seeds.length) game.score += SEED_POINTS;
  game.seeds = seeds;
  const onions = without(game.onions);
  if (onions.length < game.onions.length) {
    game.score += ONION_POINTS;
    game.onionLeft = onionTime(game.level);
    game.weasels.forEach((weasel) => (weasel.scared = weasel.wait <= 0));
  }
  game.onions = onions;
}

function moveWeasels(game: Game, seconds: number): void {
  const { maze, mole, level } = game;
  const blocked = game.mounds.map((mound) => mound.cell);
  const distances = distancesTo(maze, mole.at, blocked);
  const distance = ({ x, y }: Cell) => distances[y]![x]!;

  for (const weasel of game.weasels) {
    if (weasel.wait > 0) {
      weasel.wait -= seconds;
      continue;
    }
    const choose = () => {
      const { at, direction } = weasel;
      const ways = DIRECTIONS.filter((way) => {
        const next = neighbor(at, way);
        return isOpen(maze, next) && !blocked.some((cell) => isSame(cell, next));
      });
      // Zawraca tylko wtedy, gdy nie ma innej drogi.
      const onward = ways.filter((way) => !direction || way !== OPPOSITE[direction]);
      if (!onward.length) return ways[0] ?? null;
      if (!weasel.scared && Math.random() > weasel.cunning) return pickRandom(onward)!;
      const byDistance = onward.sort((a, b) => distance(neighbor(at, a)) - distance(neighbor(at, b)));
      return byDistance.at(weasel.scared ? -1 : 0)!;
    };
    walk(weasel, (weasel.scared ? SCARED_SPEED : weaselSpeed(level)) * seconds, choose);
  }
}

function meetWeasels(game: Game): Outcome {
  const mole = position(game.mole);
  for (const weasel of game.weasels) {
    const { x, y } = position(weasel);
    if (weasel.wait > 0 || Math.hypot(x - mole.x, y - mole.y) > TOUCH) continue;
    if (!weasel.scared) {
      game.lives--;
      return 'caught';
    }
    game.score += WEASEL_POINTS;
    Object.assign(weasel, { at: weasel.den, direction: null, progress: 0, wait: 4, scared: false });
  }
  return null;
}

/** Idzie w swoją stronę, a na każdym polu wybiera następną. Zwraca true, gdy doszedł na nowe pole. */
function walk(walker: Walker, distance: number, choose: () => Direction | null): boolean {
  walker.direction ??= choose();
  if (!walker.direction) return false;
  walker.progress += distance;
  if (walker.progress < 1) return false;
  walker.at = neighbor(walker.at, walker.direction);
  walker.direction = choose();
  walker.progress = walker.direction ? walker.progress - 1 : 0;
  return true;
}

function turnBack(walker: Walker): void {
  if (!walker.direction) return;
  walker.at = neighbor(walker.at, walker.direction);
  walker.direction = OPPOSITE[walker.direction];
  walker.progress = 1 - walker.progress;
}
