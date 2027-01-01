import { levelOf } from './levels.ts';

/** Zasady odbijania kuli: ruch, odbicia, cegły i premie. Stan zmienia się w miejscu, a `events` mówi ekranowi, co się stało. */

export const COLUMNS = 10;
export const BRICK = { width: 96, height: 44 };
export const WIDTH = COLUMNS * BRICK.width;
export const HEIGHT = 1240;
/** Odstęp nad pierwszym rzędem cegieł. Kula może tam wpaść i skakać po wierzchu muru. */
export const WALL_TOP = 110;
export const RADIUS = 25;
export const PADDLE = { y: HEIGHT - 84, height: 36, width: 184, wide: 288 };
const MAX_LIVES = 5;

export type Color = 'r' | 'o' | 'y' | 'g' | 't' | 'b' | 'p' | 'c';
export type BrickKind = Color | '=' | '#' | '*';
export const POWERS = ['wide', 'balls', 'slow', 'fire', 'life'] as const;
export type Power = (typeof POWERS)[number];
/** Im większa liczba, tym częściej wypada ta premia. */
const CHANCES: Record<Power, number> = { wide: 3, balls: 3, slow: 2, fire: 2, life: 0.7 };
/** Co która rozbita cegła wypuszcza premię. */
const POWER_CHANCE = 0.16;
/** Sekundy działania premii. */
const POWER_TIME = { wide: 16, slow: 10, fire: 7 };
const FALL_SPEED = 270;

export interface Brick {
  kind: BrickKind;
  hits: number;
}

export interface Ball {
  x: number;
  y: number;
  /** Kierunek lotu, zawsze o długości 1. */
  dx: number;
  dy: number;
}

export interface Capsule {
  power: Power;
  x: number;
  y: number;
}

export type GameEvent =
  | { type: 'broken'; index: number; kind: BrickKind; points: number; combo: number }
  | { type: 'hit'; index: number; kind: BrickKind }
  | { type: 'boom'; index: number }
  | { type: 'paddle' | 'wall' | 'lost' }
  | { type: 'power'; power: Power };

export interface Game {
  level: number;
  score: number;
  lives: number;
  bricks: (Brick | null)[];
  balls: Ball[];
  /** Kula leży na paletce i czeka na wystrzelenie. */
  held: boolean;
  paddle: number;
  capsules: Capsule[];
  /** Ile sekund jeszcze działa każda z premii. */
  wide: number;
  slow: number;
  fire: number;
  /** Cegły rozbite od ostatniego odbicia paletką. Każda następna jest warta więcej. */
  combo: number;
  /** Od ilu sekund kula nie trafiła w nic, co da się rozbić. */
  idle: number;
  /** Ile razy paletka odbiła kulę w tym podejściu. Kula powoli przyspiesza. */
  rallies: number;
  events: GameEvent[];
}

export function newGame(level: number, score = 0, lives = 3): Game {
  const bricks = levelOf(level).rows.flatMap((row) => [...row].map((kind): Brick | null => (kind === '.' ? null : { kind: kind as BrickKind, hits: kind === '=' ? 2 : 1 })));
  const game: Game = { level, score, lives, bricks, balls: [], held: true, paddle: WIDTH / 2, capsules: [], wide: 0, slow: 0, fire: 0, combo: 0, idle: 0, rallies: 0, events: [] };
  hold(game);
  return game;
}

export const isCleared = ({ bricks }: Game): boolean => bricks.every((brick) => !brick || brick.kind === '#');
export const isOver = ({ lives }: Game): boolean => lives <= 0;
export const paddleWidth = ({ wide }: Game): number => (wide > 0 ? PADDLE.wide : PADDLE.width);

/** Lewy górny róg cegły na planszy. */
export const brickPlace = (index: number): { x: number; y: number } => ({
  x: (index % COLUMNS) * BRICK.width,
  y: WALL_TOP + Math.floor(index / COLUMNS) * BRICK.height,
});

export function ballSpeed({ level, rallies, slow }: Game): number {
  const base = Math.min(1020, 690 + level * 22);
  return base * Math.min(1.3, 1 + rallies * 0.008) * (slow > 0 ? 0.66 : 1);
}

function hold(game: Game): void {
  game.held = true;
  game.balls = [{ x: game.paddle, y: PADDLE.y - RADIUS, dx: 0, dy: -1 }];
}

export function movePaddle(game: Game, x: number): void {
  const half = paddleWidth(game) / 2;
  game.paddle = Math.max(half, Math.min(WIDTH - half, x));
  if (game.held) game.balls[0]!.x = game.paddle;
}

/** Kula startuje lekko na skos, w stronę środka planszy. */
export function launch(game: Game): void {
  if (!game.held) return;
  game.held = false;
  point(game.balls[0]!, game.paddle > WIDTH / 2 ? -0.4 : 0.4);
}

/** Kieruje kulę w górę pod podanym kątem od pionu. */
function point(ball: Ball, angle: number): void {
  ball.dx = Math.sin(angle);
  ball.dy = -Math.cos(angle);
}

/** Posuwa grę o podany czas w sekundach. */
export function tick(game: Game, seconds: number, random: () => number = Math.random): void {
  // Najpierw premie, bo szeroka paletka musi się zmieścić przy ścianie.
  for (const power of ['wide', 'slow', 'fire'] as const) game[power] = Math.max(0, game[power] - (game.held ? 0 : seconds));
  movePaddle(game, game.paddle);
  moveCapsules(game, seconds);
  if (game.held) return;

  game.idle += seconds;
  const way = ballSpeed(game) * seconds;
  // Krótkie kroki, żeby szybka kula nie przeskoczyła przez cegłę.
  const steps = Math.max(1, Math.ceil(way / 8));
  for (const ball of [...game.balls]) {
    for (let i = 0; i < steps; i++) {
      ball.x += (ball.dx * way) / steps;
      ball.y += (ball.dy * way) / steps;
      meetWalls(game, ball);
      meetPaddle(game, ball);
      meetBricks(game, ball, random);
      if (isCleared(game)) return;
    }
  }
  if (game.idle > 9) {
    // Kula krąży między stalą i ścianami: mała zmiana kierunku wybija ją z pętli.
    for (const ball of game.balls) turn(ball, (random() < 0.5 ? -1 : 1) * (0.25 + random() * 0.3));
    game.idle = 4;
  }

  game.balls = game.balls.filter(({ y }) => y < HEIGHT + RADIUS);
  if (game.balls.length) return;
  game.lives--;
  Object.assign(game, { wide: 0, slow: 0, fire: 0, combo: 0, idle: 0, rallies: 0, capsules: [] });
  game.events.push({ type: 'lost' });
  hold(game);
}

function turn(ball: Ball, angle: number): void {
  const now = Math.atan2(ball.dy, ball.dx) + angle;
  [ball.dx, ball.dy] = [Math.cos(now), Math.sin(now)];
  keepSteep(ball);
}

/** Prawie poziomy lot trwałby bez końca, więc kula zawsze leci choć trochę w górę albo w dół. */
function keepSteep(ball: Ball): void {
  const least = 0.26;
  if (Math.abs(ball.dy) >= least) return;
  ball.dy = ball.dy > 0 ? least : -least;
  ball.dx = Math.sign(ball.dx || 1) * Math.sqrt(1 - least * least);
}

function meetWalls(game: Game, ball: Ball): void {
  const before = ball.dx + 2 * ball.dy;
  if (ball.x < RADIUS) [ball.x, ball.dx] = [RADIUS, Math.abs(ball.dx)];
  else if (ball.x > WIDTH - RADIUS) [ball.x, ball.dx] = [WIDTH - RADIUS, -Math.abs(ball.dx)];
  if (ball.y < RADIUS) [ball.y, ball.dy] = [RADIUS, Math.abs(ball.dy)];
  if (before !== ball.dx + 2 * ball.dy) game.events.push({ type: 'wall' });
}

/** Im dalej od środka paletki, tym bardziej na skos odlatuje kula. */
function meetPaddle(game: Game, ball: Ball): void {
  const half = paddleWidth(game) / 2;
  const away = ball.x - game.paddle;
  if (ball.dy <= 0 || ball.y < PADDLE.y - RADIUS || ball.y > PADDLE.y + PADDLE.height / 2 || Math.abs(away) > half + RADIUS * 0.7) return;
  const part = Math.max(-1, Math.min(1, away / half));
  ball.y = PADDLE.y - RADIUS;
  // Zupełnie pionowy lot byłby nudny, więc od środka kula też odlatuje lekko na bok.
  point(ball, Math.abs(part) < 0.06 ? 0.06 * Math.sign(ball.dx || 1) : part * 1.05);
  game.combo = 0;
  game.rallies++;
  game.events.push({ type: 'paddle' });
}

function meetBricks(game: Game, ball: Ball, random: () => number): void {
  const column = Math.floor(ball.x / BRICK.width);
  const row = Math.floor((ball.y - WALL_TOP) / BRICK.height);
  let nearest: { index: number; gap: number; nx: number; ny: number } | null = null;
  for (let r = Math.max(0, row - 1); r <= row + 1; r++) {
    for (let c = Math.max(0, column - 1); c <= Math.min(COLUMNS - 1, column + 1); c++) {
      const index = r * COLUMNS + c;
      const brick = game.bricks[index];
      if (!brick) continue;
      const { x, y } = brickPlace(index);
      const nx = ball.x - Math.max(x, Math.min(x + BRICK.width, ball.x));
      const ny = ball.y - Math.max(y, Math.min(y + BRICK.height, ball.y));
      const gap = Math.hypot(nx, ny);
      if (gap >= RADIUS) continue;
      if (game.fire > 0 && brick.kind !== '#') {
        // Ognista kula przelatuje przez cegły na wylot.
        smash(game, index, random);
        continue;
      }
      if (!nearest || gap < nearest.gap) nearest = { index, gap, nx, ny };
    }
  }
  // Wybuch mógł rozbić cegłę, którą kula dopiero co znalazła.
  if (!nearest || !game.bricks[nearest.index]) return;
  const { index, gap, nx, ny } = nearest;
  // Środek kuli w środku cegły zdarza się tylko po wygaśnięciu ognia. Kula wraca wtedy, skąd przyleciała.
  const [ux, uy] = gap > 0 ? [nx / gap, ny / gap] : [-ball.dx, -ball.dy];
  const toward = ball.dx * ux + ball.dy * uy;
  ball.x += ux * (RADIUS - gap);
  ball.y += uy * (RADIUS - gap);
  if (toward >= 0) return;
  ball.dx -= 2 * toward * ux;
  ball.dy -= 2 * toward * uy;
  keepSteep(ball);
  strike(game, index, random);
}

/** Zwykłe uderzenie: twarda cegła najpierw pęka, a stal tylko dzwoni. */
function strike(game: Game, index: number, random: () => number): void {
  const brick = game.bricks[index]!;
  if (brick.kind !== '#') {
    game.idle = 0;
    if (brick.hits <= 1) {
      smash(game, index, random);
      return;
    }
    brick.hits--;
  }
  game.events.push({ type: 'hit', index, kind: brick.kind });
}

function smash(game: Game, index: number, random: () => number): void {
  const brick = game.bricks[index];
  if (!brick || brick.kind === '#') return;
  game.bricks[index] = null;
  game.idle = 0;
  game.combo++;
  const points = Math.min(200, 40 + game.combo * 10);
  game.score += points;
  game.events.push({ type: 'broken', index, kind: brick.kind, points, combo: game.combo });
  if (brick.kind === '*') {
    game.events.push({ type: 'boom', index });
    const [column, row] = [index % COLUMNS, Math.floor(index / COLUMNS)];
    for (let r = Math.max(0, row - 1); r <= row + 1; r++) {
      for (let c = Math.max(0, column - 1); c <= Math.min(COLUMNS - 1, column + 1); c++) smash(game, r * COLUMNS + c, random);
    }
  } else if (game.capsules.length < 2 && random() < POWER_CHANCE) {
    const { x, y } = brickPlace(index);
    game.capsules.push({ power: pickPower(random()), x: x + BRICK.width / 2, y: y + BRICK.height / 2 });
  }
}

function pickPower(part: number): Power {
  let left = part * POWERS.reduce((sum, power) => sum + CHANCES[power], 0);
  return POWERS.find((power) => (left -= CHANCES[power]) < 0) ?? 'wide';
}

function moveCapsules(game: Game, seconds: number): void {
  const reach = paddleWidth(game) / 2 + 40;
  const caught: Capsule[] = [];
  for (const capsule of game.capsules) {
    capsule.y += FALL_SPEED * seconds;
    if (Math.abs(capsule.x - game.paddle) < reach && Math.abs(capsule.y - PADDLE.y - PADDLE.height / 2) < 40) caught.push(capsule);
  }
  game.capsules = game.capsules.filter((capsule) => !caught.includes(capsule) && capsule.y < HEIGHT + 40);
  for (const { power } of caught) usePower(game, power);
}

export function usePower(game: Game, power: Power): void {
  game.events.push({ type: 'power', power });
  game.score += 100;
  if (power === 'life') game.lives = Math.min(MAX_LIVES, game.lives + 1);
  else if (power !== 'balls') game[power] = POWER_TIME[power];
  else if (!game.held) {
    // Z każdej kuli robią się trzy, ale na planszy nie ma ich nigdy więcej niż dziewięć.
    for (const ball of [...game.balls]) {
      if (game.balls.length > 7) break;
      for (const angle of [-0.45, 0.45]) {
        const copy = { ...ball };
        turn(copy, angle);
        game.balls.push(copy);
      }
    }
  }
}
