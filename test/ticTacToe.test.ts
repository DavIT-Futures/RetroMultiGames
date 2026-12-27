import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyBoard, freeCells, opponentOf, placeMark, winningCells } from '../src/ticTacToe/rules.ts';

test('zasady kółko i krzyżyk zachowują niemutowalność i wykrywają podwójną wygraną', () => {
  const empty = emptyBoard();
  assert.equal(empty.length, 9);
  assert.deepEqual(freeCells(empty), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(opponentOf('X'), 'O');
  assert.equal(opponentOf('O'), 'X');

  let board = empty;
  for (const cell of [1, 2, 3, 6]) {
    board = placeMark(board, cell, 'X');
  }
  assert.deepEqual(empty, Array(9).fill(null));
  assert.deepEqual(winningCells(board), []);

  const won = placeMark(board, 0, 'X');
  assert.deepEqual(winningCells(won).sort((a, b) => a - b), [0, 1, 2, 3, 6]);
  assert.deepEqual(freeCells(won), [4, 5, 7, 8]);
});
