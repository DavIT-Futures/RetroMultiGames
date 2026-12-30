import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellsOf, clearRows, COLUMNS, drop, isPictureDone, lower, newGame, rotate, rowsNeeded, ROWS, shift, stoneEvery, type Block, type Game } from '../src/blocks/rules.ts';

/** Gra, w której na dole czeka na usunięcie podana liczba pełnych rzędów. */
function withFullRows(level: number, count: number, uncovered = 0): Game {
  const board = Array.from({ length: ROWS }, (_, y) => Array<Block | null>(COLUMNS).fill(y >= ROWS - count ? 'I' : null));
  const fullRows = Array.from({ length: count }, (_, i) => ROWS - count + i);
  return { ...newGame(level), board, fullRows, uncovered, piece: null };
}

test('każdy skasowany rząd odkrywa rząd obrazka', () => {
  for (const count of [1, 2, 3, 4]) assert.equal(clearRows(withFullRows(1, count, 5)).uncovered, 5 + count);
});

test('od czwartego poziomu pojedynczy rząd nie odkrywa obrazka', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(rowsNeeded), [1, 1, 1, 2, 2]);
  assert.equal(clearRows(withFullRows(4, 1, 6)).uncovered, 6);
  assert.equal(clearRows(withFullRows(4, 2, 6)).uncovered, 8);
  assert.equal(clearRows(withFullRows(4, 3, 6)).uncovered, 9);
});

test('cały obrazek kończy poziom i daje premię', () => {
  const done = clearRows(withFullRows(2, 3, ROWS - 1));
  assert.equal(done.uncovered, ROWS);
  assert.equal(isPictureDone(done), true);
  assert.equal(done.piece, null);
  assert.equal(done.score, 500 * 2 + 1000 * 2);
  assert.equal(isPictureDone(clearRows(withFullRows(2, 1, ROWS - 2))), false);
});

test('kamienie spadają co kilka klocków, ale nie na pierwszym poziomie', () => {
  assert.equal(stoneEvery(1), Infinity);
  for (const level of [1, 2, 6]) {
    let game = newGame(level);
    let stones = 0;
    for (let i = 0; i < 60; i++) {
      const before = game.stone;
      // Pusta plansza przed każdym klockiem, żeby gra się nie skończyła.
      game = drop({ ...game, board: newGame().board });
      if (game.stone !== before) {
        stones++;
        assert.equal(game.board[game.stone!.y]![game.stone!.x], 'stone');
      }
    }
    assert.equal(stones, level === 1 ? 0 : Math.floor(60 / stoneEvery(level)));
  }
});

test('gruz zostawia w każdych dwóch rzędach wspólną lukę', () => {
  const { board } = newGame(5);
  const gaps = board.slice(-4).map((row) => row.flatMap((block, x) => (block ? [] : [x])));
  for (const gap of gaps) assert.equal(gap.length, 2);
  assert.deepEqual(gaps[0], gaps[1]);
  assert.deepEqual(gaps[2], gaps[3]);
  assert.equal(newGame(2).board.flat().some(Boolean), false);
});

test('losowe partie nie psują planszy', () => {
  for (let round = 0; round < 200; round++) {
    let game = newGame(1 + (round % 9));
    for (let i = 0; i < 5000 && !game.over && !isPictureDone(game); i++) {
      if (game.fullRows.length) {
        game = clearRows(game);
        continue;
      }
      const cells = cellsOf(game.piece!);
      assert.ok(cells.every(({ x, y }) => x >= 0 && x < COLUMNS && y < ROWS && !game.board[y]?.[x]));
      const roll = Math.random();
      if (roll < 0.3) game = shift(game, -1);
      else if (roll < 0.6) game = shift(game, 1);
      else if (roll < 0.8) game = rotate(game);
      else game = roll < 0.9 ? lower(game) : drop(game);
      assert.equal(game.board.length, ROWS);
    }
    assert.ok(game.over || isPictureDone(game));
  }
});
