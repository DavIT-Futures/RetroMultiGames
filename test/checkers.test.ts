import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseMove } from '../src/checkers/computer.ts';
import { CELLS, endOf, hasSameResult, legalMoves, newGame, play, resultOf, type Board, type Game, type Piece, type Side } from '../src/checkers/rules.ts';

/** Plansza z rysunku: o i O to pionek i damka gracza, x i X komputera. */
function draw(...rows: string[]): Board {
  const pieces: Record<string, Piece> = { o: 1, O: 2, x: -1, X: -2 };
  const board = rows.join('').split('').map((sign): Piece => pieces[sign] ?? 0);
  assert.equal(board.length, CELLS);
  return board;
}
const at = (x: number, y: number) => y * 8 + x;
const gameOf = (board: Board, turn: Side = 1): Game => ({ board, turn, quiet: 0, seen: [] });

function count(game: Game, depth: number): number {
  const moves = legalMoves(game.board, game.turn).filter((move, i, all) => all.findIndex((other) => hasSameResult(move, other)) === i);
  if (depth === 1) return moves.length;
  return moves.reduce((sum, move) => sum + count(play(game, move), depth - 1), 0);
}

test('liczba możliwych partii od początku zgadza się z wynikami innych programów', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((depth) => count(newGame(1), depth)), [7, 49, 302, 1469, 7473, 37628]);
  assert.equal(count(newGame(-1), 5), 7473);
});

test('trzeba zbić jak najwięcej, także do tyłu, a pionek w przelocie nie zostaje damką', () => {
  const board = draw('........', '..x.x...', '.o......', '......x.', '........', '..x.....', '.o......', '........');
  // Dolny pionek może zbić jedną bierkę, więc musi bić górny: trzy, przez ostatni rząd i z powrotem.
  const moves = legalMoves(board, 1);
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0], { from: at(1, 2), path: [at(3, 0), at(5, 2), at(7, 4)], captured: [at(2, 1), at(4, 1), at(6, 3)] });
  const after = play(gameOf(board), moves[0]!);
  assert.equal(after.board[at(7, 4)], 1);
  assert.equal(after.board.filter((piece) => piece < 0).length, 1);
});

test('damka bije z daleka i staje na dowolnym wolnym polu za zbitą bierką', () => {
  const board = draw('........', '........', '.....x..', '........', '........', '........', '.O......', '........');
  assert.deepEqual(legalMoves(board, 1).map(endOf).sort((a, b) => a - b), [at(7, 0), at(6, 1)].sort((a, b) => a - b));
});

test('pionek zostaje damką, a strona bez ruchu przegrywa', () => {
  const game = gameOf(draw('........', 'o.......', '........', '........', '........', '........', '........', '........'));
  const after = play(game, legalMoves(game.board, 1)[0]!);
  assert.equal(after.board[at(1, 0)], 2);
  assert.equal(resultOf(after), 1);
});

test('powtarzane ruchy damkami kończą się remisem', () => {
  let game = gameOf(draw('.X......', '........', '........', '........', '........', '........', '........', 'O.......'));
  while (!resultOf(game)) game = play(game, legalMoves(game.board, game.turn)[0]!);
  assert.equal(resultOf(game), 'draw');
  assert.ok(game.quiet <= 10);
});

test('komputer nie oddaje bierek i na wyższym poziomie wygrywa z łatwym', () => {
  let points = 0;
  for (let i = 0; i < 6; i++) {
    const strong: Side = i % 2 ? 1 : -1;
    let game = newGame(1);
    while (!resultOf(game)) game = play(game, chooseMove(game, game.turn === strong ? 'hard' : 'easy', 200));
    points += resultOf(game) === strong ? 1 : 0;
  }
  assert.ok(points >= 5, `wygrane: ${points} z 6`);
});
