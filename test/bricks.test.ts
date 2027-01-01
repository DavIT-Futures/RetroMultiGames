import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/bricks/levels.ts';
import { BRICK, brickPlace, COLUMNS, HEIGHT, isCleared, isOver, launch, movePaddle, newGame, PADDLE, RADIUS, tick, usePower, WALL_TOP, WIDTH, type Game } from '../src/bricks/rules.ts';

/** Zawsze te same „losowe” liczby. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

/** Pusta plansza z wybranymi cegłami i jedną kulą w locie. */
function board(bricks: [number, string, number?][], ball: { x: number; y: number; dx: number; dy: number }): Game {
  const game = newGame(1);
  game.bricks.fill(null);
  for (const [index, kind, hits = 1] of bricks) game.bricks[index] = { kind: kind as 'r', hits };
  return Object.assign(game, { held: false, balls: [ball] });
}
const never = () => 0.99;

test('każdy rysunek ma pełne rzędy i zna swoje cegły', () => {
  for (const { name, rows } of LEVELS) for (const row of rows) assert.match(row, new RegExp(`^[roygtbpc=#*.]{${COLUMNS}}$`), name.en);
});

test('kula odbija się od spodu cegły i ją rozbija', () => {
  const { x, y } = brickPlace(4);
  // Druga cegła jest daleko, żeby poziom się nie skończył.
  const game = board([[4, 'r'], [69, 'r']], { x: x + 48, y: y + BRICK.height + RADIUS + 5, dx: 0, dy: -1 });
  tick(game, 1 / 60, never);
  assert.equal(game.bricks[4], null);
  assert.equal(game.balls[0]!.dy, 1);
  assert.equal(game.score, 50);
});

test('na styku dwóch cegieł kula odbija się prosto, a nie na bok', () => {
  const { x, y } = brickPlace(4);
  const game = board([[3, 'r'], [4, 'r'], [69, 'r']], { x: x + 1, y: y + BRICK.height + RADIUS + 5, dx: 0, dy: -1 });
  tick(game, 1 / 60, never);
  assert.equal(game.balls[0]!.dx, 0);
  assert.equal(game.bricks.filter(Boolean).length, 2);
});

test('twarda cegła wymaga dwóch uderzeń, a stali nie da się rozbić', () => {
  for (const [kind, left] of [['=', 1], ['#', 1]] as const) {
    const { x, y } = brickPlace(4);
    const game = board([[4, kind, kind === '=' ? 2 : 1], [69, 'r']], { x: x + 48, y: y + BRICK.height + RADIUS + 5, dx: 0, dy: -1 });
    tick(game, 1 / 60, never);
    assert.equal(game.bricks[4]?.hits, left);
    assert.equal(game.score, 0);
  }
});

test('bomba rozbija sąsiadów i zapala następną bombę, ale nie stal', () => {
  const { x, y } = brickPlace(24);
  const game = board([[24, '*'], [14, 'r'], [13, '#'], [25, '*'], [26, '=', 2], [0, 'r']], { x: x + 48, y: y + BRICK.height + RADIUS + 5, dx: 0, dy: -1 });
  tick(game, 1 / 60, never);
  assert.deepEqual(game.bricks.flatMap((brick, i) => (brick ? [i] : [])), [0, 13]);
});

test('ognista kula przelatuje na wylot', () => {
  const { x, y } = brickPlace(24);
  const game = board([[24, 'r'], [14, '=', 2], [0, 'r']], { x: x + 48, y: y + BRICK.height + RADIUS + 5, dx: 0, dy: -1 });
  game.fire = 5;
  for (let i = 0; i < 10; i++) tick(game, 1 / 60, never);
  assert.equal(game.bricks[24], null);
  assert.equal(game.bricks[14], null);
  assert.equal(game.balls[0]!.dy, -1);
});

test('trzy stracone kule kończą grę', () => {
  const game = newGame(1);
  for (let life = 3; life > 0; life--) {
    assert.equal(game.lives, life);
    assert.equal(isOver(game), false);
    launch(game);
    game.balls = [{ x: 500, y: HEIGHT, dx: 0, dy: 1 }];
    for (let i = 0; i < 10; i++) tick(game, 1 / 60, never);
  }
  assert.equal(isOver(game), true);
});

test('stracona jedna z trzech kul nie zabiera życia', () => {
  const game = newGame(1);
  launch(game);
  usePower(game, 'balls');
  assert.equal(game.balls.length, 3);
  game.balls[0]!.y = HEIGHT + 100;
  tick(game, 1 / 60, never);
  assert.equal(game.balls.length, 2);
  assert.equal(game.lives, 3);
});

test('każdy poziom da się przejść, a kula nigdy nie ucieka z planszy', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const random = seeded(level * 77);
    const game = newGame(level);
    let time = 0;
    while (!isCleared(game) && time < 900) {
      game.lives = 3;
      launch(game);
      const lowest = game.balls.reduce((a, b) => (b.dy > 0 && b.y > a.y ? b : a));
      movePaddle(game, lowest.x + Math.sin(time * 1.7) * PADDLE.width * 0.42);
      tick(game, 1 / 60, random);
      game.events.length = 0;
      time += 1 / 60;
      for (const { x, y, dx, dy } of game.balls) {
        assert.ok(x >= RADIUS - 1 && x <= WIDTH - RADIUS + 1 && y >= RADIUS - 1, `poziom ${level}: kula w ${x}, ${y}`);
        assert.ok(Math.abs(Math.hypot(dx, dy) - 1) < 1e-6);
      }
    }
    assert.ok(isCleared(game), `poziom ${level} nieprzechodzony po ${time} s`);
    console.log(`poziom ${level}: ${Math.round(time)} s`);
  }
  assert.ok(WALL_TOP + Math.max(...LEVELS.map(({ rows }) => rows.length)) * BRICK.height < PADDLE.y - 300);
});
