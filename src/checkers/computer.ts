import type { Level } from '../levels';
import { CELLS, endOf, KING, keyOf, legalMoves, MAN, opponentOf, pieceAfter, SIZE, type Game, type Move, type Side } from './rules.ts';

const WIN = 1_000_000;
const KING_WORTH = 320;
const MAN_WORTH = 100;
const MAX_TIME_MS = 700;

/** Jak głęboko liczy poziom, jak często gra byle co i o ile punktów myli się w ocenie. */
const SKILLS: Record<Level, { depth: number; slip: number; blur: number }> = {
  easy: { depth: 1, slip: 0.3, blur: 90 },
  medium: { depth: 3, slip: 0.1, blur: 30 },
  hard: { depth: 6, slip: 0, blur: 6 },
  master: { depth: 40, slip: 0, blur: 2 },
};

/** Wybiera ruch strony, która jest na posunięciu. Mistrz liczy tak daleko, jak zdąży w niecałą sekundę. */
export function chooseMove(game: Game, level: Level, maxTime = MAX_TIME_MS): Move {
  const moves = legalMoves(game.board, game.turn);
  if (moves.length === 1) return moves[0]!;
  const { depth, slip, blur } = SKILLS[level];
  if (Math.random() < slip) return moves[Math.floor(Math.random() * moves.length)]!;

  const search = new Search(game, performance.now() + maxTime);
  // Dodatek losowany raz na cały namysł: równe ruchy wybiera raz tak, raz inaczej, a słabszy poziom się myli.
  let ranked = moves.map((move) => ({ move, extra: Math.random() * blur, score: 0 }));
  for (let d = 1; d <= depth; d++) {
    const next: typeof ranked = [];
    let best = -Infinity;
    for (const { move, extra } of ranked) {
      const score = search.rate(move, d, best - blur);
      if (score === null) break;
      next.push({ move, extra, score: score + extra });
      best = Math.max(best, score);
    }
    // Przerwane liczenie też się przydaje, bo zaczyna od ruchu najlepszego do tej pory.
    if (next.length < ranked.length) {
      if (next.length) ranked = [next.reduce((a, b) => (b.score > a.score ? b : a))];
      break;
    }
    ranked = next.sort((a, b) => b.score - a.score);
    if (Math.abs(ranked[0]!.score) > WIN / 2) break;
  }
  return ranked[0]!.move;
}

const idOf = (move: Move): number => move.from * CELLS + endOf(move);

class TimeIsUp extends Error {}

/** Pamięć pozycji już policzonych, bo do tej samej planszy prowadzi wiele kolejności ruchów. */
const MEMORY = 1 << 17;
const EXACT = 1;
const AT_LEAST = 2;
const AT_MOST = 3;
/** Losowa liczba dla każdej bierki na każdym polu. Ich złożenie prawie jednoznacznie opisuje planszę. */
const codes = () => Int32Array.from({ length: CELLS * 5 }, () => Math.random() * 2 ** 32);
const [CODES, CHECKS] = [codes(), codes()];
const codeAt = (cell: number, piece: number): number => cell * 5 + piece + 2;

/** Przeszukuje ruchy na jednej planszy, którą po każdym sprawdzeniu przywraca. */
class Search {
  private readonly cells: Int8Array;
  private readonly side: Side;
  private readonly seen: readonly string[];
  /** Jak często ruch z pola na pole okazywał się dobry. Takie ruchy sprawdza najpierw. */
  private readonly history = new Int32Array(CELLS * CELLS);
  private nodes = 0;
  private readonly memoryCheck = new Int32Array(MEMORY);
  private readonly memoryScore = new Int32Array(MEMORY);
  private readonly memoryDepth = new Int8Array(MEMORY);
  /** Zero to puste miejsce. */
  private readonly memoryKind = new Uint8Array(MEMORY);
  private readonly memoryMove = new Int16Array(MEMORY);

  private readonly deadline: number;

  constructor(game: Game, deadline: number) {
    this.deadline = deadline;
    this.cells = Int8Array.from(game.board);
    this.side = game.turn;
    this.seen = game.seen;
  }

  /** Ocena ruchu dla grającej strony albo null, gdy skończył się czas. */
  rate(move: Move, depth: number, atLeast: number): number | null {
    const before = this.cells.slice();
    try {
      const piece = this.make(move);
      // Powtórzenie pozycji prowadzi do remisu.
      const score = this.seen.includes(keyOf(this.cells, opponentOf(this.side))) ? 0 : -this.search(opponentOf(this.side), depth - 1, 1, -Infinity, -atLeast);
      this.unmake(move, piece.moved, piece.taken);
      return score;
    } catch (error) {
      if (!(error instanceof TimeIsUp)) throw error;
      this.cells.set(before);
      return null;
    }
  }

  private make(move: Move): { moved: number; taken: number[] } {
    const { cells } = this;
    const moved = cells[move.from]!;
    const taken = move.captured.map((cell) => cells[cell]!);
    cells[move.from] = 0;
    for (const cell of move.captured) cells[cell] = 0;
    cells[endOf(move)] = pieceAfter(moved, endOf(move));
    return { moved, taken };
  }

  private unmake(move: Move, moved: number, taken: number[]): void {
    const { cells } = this;
    cells[endOf(move)] = 0;
    move.captured.forEach((cell, i) => (cells[cell] = taken[i]!));
    cells[move.from] = moved;
  }

  private search(side: Side, depth: number, ply: number, from: number, beta: number): number {
    if ((++this.nodes & 511) === 0 && performance.now() > this.deadline) throw new TimeIsUp();
    let alpha = from;
    let [code, check] = [side, side];
    for (let cell = 0; cell < CELLS; cell++) {
      const piece = this.cells[cell]!;
      if (!piece) continue;
      code ^= CODES[codeAt(cell, piece)]!;
      check ^= CHECKS[codeAt(cell, piece)]!;
    }
    const at = code & (MEMORY - 1);
    const isKnown = this.memoryKind[at] !== 0 && this.memoryCheck[at] === check;
    if (isKnown && this.memoryDepth[at]! >= depth) {
      const [score, kind] = [this.memoryScore[at]!, this.memoryKind[at]!];
      if (kind === EXACT || (kind === AT_LEAST && score >= beta) || (kind === AT_MOST && score <= alpha)) return score;
    }

    const moves = legalMoves(this.cells, side);
    if (!moves.length) return ply - WIN;
    const isCapture = moves[0]!.captured.length > 0;
    // W środku wymiany nie da się uczciwie ocenić planszy, więc bicia liczy do końca.
    if (depth <= 0 && !isCapture) return this.worth() * side;

    const { history } = this;
    if (moves.length > 1) {
      const first = isKnown ? this.memoryMove[at]! : -1;
      const worthOf = (move: Move) => (idOf(move) === first ? Infinity : history[idOf(move)]!);
      const order = moves.map((move) => ({ move, worth: worthOf(move) })).sort((a, b) => (a.worth === b.worth ? 0 : b.worth - a.worth));
      order.forEach(({ move }, i) => (moves[i] = move));
    }
    let best = -Infinity;
    let bestMove = moves[0]!;
    for (const move of moves) {
      const { moved, taken } = this.make(move);
      // Wymuszony ruch nie kosztuje głębokości.
      const score = -this.search(opponentOf(side), depth - (isCapture && moves.length === 1 ? 0 : 1), ply + 1, -beta, -alpha);
      this.unmake(move, moved, taken);
      if (score > best) [best, bestMove] = [score, move];
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (depth > 0) history[idOf(move)]! += depth * depth;
        break;
      }
    }
    // Wynik pewnej wygranej zależy od odległości od początku, więc nie pasuje do innych miejsc.
    if (Math.abs(best) < WIN / 2) {
      this.memoryCheck[at] = check;
      this.memoryScore[at] = best;
      this.memoryDepth[at] = Math.max(depth, -1);
      this.memoryKind[at] = best >= beta ? AT_LEAST : best > from ? EXACT : AT_MOST;
      this.memoryMove[at] = idOf(bestMove);
    }
    return best;
  }

  /** Ocena planszy dla gracza z dołu. */
  private worth(): number {
    const { cells } = this;
    let [score, total, men] = [0, 0, 0];
    for (let cell = 0; cell < CELLS; cell++) {
      const piece = cells[cell]!;
      if (!piece) continue;
      const [x, y] = [cell % SIZE, cell >> 3];
      const isMiddle = x > 1 && x < 6;
      if (piece === KING || piece === -KING) {
        const worth = KING_WORTH + (x + y === SIZE - 1 ? 18 : 0) + (isMiddle && y > 1 && y < 6 ? 6 : 0);
        score += piece > 0 ? worth : -worth;
        total += KING_WORTH;
      } else {
        const gone = piece === MAN ? SIZE - 1 - y : y;
        // Pionki w pierwszym rzędzie nie wpuszczają damek przeciwnika.
        const worth = MAN_WORTH + gone * 3 + (gone >= 5 ? 12 : 0) + (gone === 0 ? 14 : 0) + (isMiddle ? 4 : 0);
        score += piece * worth;
        total += MAN_WORTH;
        men++;
      }
    }
    // Kto ma więcej, temu opłaca się wymieniać. Bez pionków niewielka przewaga to zwykle remis.
    const lead = score + (score * 220) / (total + 400);
    return Math.round(!men && Math.abs(score) < KING_WORTH * 1.5 ? lead / 4 : lead);
  }
}
