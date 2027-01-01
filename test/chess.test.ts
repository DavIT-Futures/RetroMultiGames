import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTicking, newClock, showTime, timeOf, withTime } from '../src/chess/clock.ts';
import { chooseMove } from '../src/chess/computer.ts';
import { canMate, endingOf, fromOf, newGame, plannedTargets, play, Position, promotionOf, replay, toOf, type Game, type Move } from '../src/chess/rules.ts';

const nameOf = (cell: number) => `${'abcdefgh'[cell & 7]}${8 - (cell >> 3)}`;
const write = (move: Move) => nameOf(fromOf(move)) + nameOf(toOf(move)) + (promotionOf(move) ? ' pnbrqk'[promotionOf(move)] : '');
function playAll(game: Game, moves: string): Game {
  return moves.split(' ').reduce((now, name) => {
    const move = replay(now).position.legalMoves().find((one) => write(one) === name);
    assert.ok(move !== undefined, `${name} jest dozwolony`);
    return play(now, move);
  }, game);
}

function count(position: Position, depth: number): number {
  const moves = position.legalMoves();
  if (depth === 1) return moves.length;
  let sum = 0;
  for (const move of moves) {
    position.make(move);
    sum += count(position, depth - 1);
    position.unmake(move);
  }
  return sum;
}

test('liczba możliwych partii zgadza się z wynikami innych programów', () => {
  const known: [fen: string, counts: number[]][] = [
    [newGame().start, [20, 400, 8902, 197281]],
    // Pozycje do sprawdzania programów: roszady, bicie w przelocie, promocje i związane bierki.
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ];
  for (const [fen, counts] of known) assert.deepEqual(counts.map((_, i) => count(new Position(fen), i + 1)), counts, fen);
});

test('cofnięcie ruchu przywraca całą pozycję, a jej kod nie zależy od drogi', () => {
  const position = new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  const look = ({ cells, turn, rights, passing, quiet, code, check }: Position) => [...cells, turn, rights, passing, quiet, code, check, position.kingOf(1), position.kingOf(-1)].join();
  const before = look(position);
  for (const move of position.legalMoves()) {
    position.make(move);
    position.unmake(move);
    assert.equal(look(position), before, write(move));
  }
  const [a, b] = ['g1f3 g8f6 b1c3', 'b1c3 g8f6 g1f3'].map((moves) => replay(playAll(newGame(), moves)).position);
  assert.deepEqual([a!.code, a!.check], [b!.code, b!.check]);
});

test('partia kończy się matem, patem albo remisem', () => {
  assert.equal(endingOf(playAll(newGame(), 'f2f3 e7e5 g2g4')), null);
  assert.equal(endingOf(playAll(newGame(), 'f2f3 e7e5 g2g4 d8h4')), 'mate');
  assert.equal(endingOf(newGame('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'stalemate');
  assert.equal(endingOf(newGame('7k/8/6K1/8/8/8/8/5N2 b - - 0 1')), 'dead');
  assert.equal(endingOf(newGame('7k/8/6K1/8/8/8/8/3R4 w - - 100 90')), 'quiet');
  const twice = playAll(newGame(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
  assert.equal(endingOf(twice), null);
  assert.equal(endingOf(playAll(twice, 'f6g8')), 'repeated');
});

test('komputer widzi mata w dwóch ruchach i nie oddaje figur', () => {
  let game = newGame('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1');
  assert.equal(write(chooseMove(game, 'master', 2000)), 'a1a6');
  game = newGame('4k3/8/8/3q4/8/8/3R4/3K4 w - - 0 1');
  assert.equal(write(chooseMove(game, 'hard')), 'd2d5');
});

test('komputer umie dać mata samą wieżą', () => {
  let game = newGame('8/8/8/4k3/8/8/8/R3K3 w - - 0 1');
  while (!endingOf(game)) game = play(game, chooseMove(game, 'master', 60));
  assert.equal(endingOf(game), 'mate');
});

test('na wyższym poziomie komputer wygrywa z łatwym', () => {
  for (const strong of [1, -1]) {
    let game = newGame();
    while (!endingOf(game)) game = play(game, chooseMove(game, replay(game).position.turn === strong ? 'hard' : 'easy', 300));
    assert.equal(endingOf(game), 'mate');
    assert.equal(replay(game).position.turn, -strong);
  }
});

test('zegar liczy każdej stronie osobno, a pod koniec pokazuje dziesiąte', () => {
  const clock = withTime(newClock({ minutes: 3, increment: 2 }), -1, 9_940);
  assert.deepEqual([timeOf(clock, 1), timeOf(clock, -1)], [180_000, 9_940]);
  assert.deepEqual([180_000, 59_001, 9_999, 9_940, 50, 0].map(showTime), ['3:00', '1:00', '0:09.9', '0:09.9', '0:00.1', '0:00.0']);
  assert.equal(timeOf(withTime(clock, 1, -5), 1), 0);
  assert.deepEqual([0, 1, 2].map(isTicking), [false, false, true]);
});

test('po przekroczeniu czasu wygrywa tylko ten, kto ma czym dać mata', () => {
  const can = (pieces: string) => canMate(new Position(`4k3/8/8/8/8/8/8/${pieces} w - - 0 1`), 1);
  assert.deepEqual(['4K3', '4KB2', '4KN2', '4KBN1', '4KP2', 'R3K3'].map(can), [false, false, false, true, true, true]);
});

test('zaplanowany ruch może przejść przez zajęte pola', () => {
  const cell = (name: string) => 'abcdefgh'.indexOf(name[0]!) + (8 - Number(name[1])) * 8;
  const targets = (kind: number, from: string, side: 1 | -1) => plannedTargets(kind, cell(from), side).map(nameOf).sort();
  assert.deepEqual(targets(1, 'e2', 1), ['d3', 'e3', 'e4', 'f3']);
  assert.deepEqual(targets(1, 'a5', -1), ['a4', 'b4']);
  assert.ok(targets(6, 'e1', 1).includes('g1') && !targets(6, 'e1', -1).includes('g1'));
  assert.equal(targets(4, 'a1', 1).length, 14);
  // Każdy dozwolony ruch da się też zaplanować.
  const position = new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  for (const move of position.legalMoves()) assert.ok(plannedTargets(position.cells[fromOf(move)]!, fromOf(move), 1).includes(toOf(move)), write(move));
});
