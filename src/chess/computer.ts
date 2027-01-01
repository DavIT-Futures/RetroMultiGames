import type { Level } from '../levels';
import { BISHOP, CELLS, fromOf, keyOf, KING, PAWN, promotionOf, QUEEN, replay, ROOK, toOf, type Game, type Move, type Position } from './rules.ts';

const MATE = 1_000_000;
export const MAX_TIME_MS = 1200;
const MAX_PLY = 64;

/** Jak głęboko liczy poziom, jak często gra byle co i o ile setnych pionka myli się w ocenie. */
const SKILLS: Record<Level, { depth: number; slip: number; blur: number }> = {
  easy: { depth: 1, slip: 0.18, blur: 130 },
  medium: { depth: 2, slip: 0.04, blur: 60 },
  hard: { depth: 4, slip: 0, blur: 16 },
  master: { depth: MAX_PLY / 2, slip: 0, blur: 0 },
};
/** W debiucie także mistrz wybiera między prawie równymi ruchami, żeby partie się nie powtarzały. */
const OPENING = { moves: 8, blur: 14 };

/** Wybiera ruch strony, która jest na posunięciu. Mistrz liczy tak daleko, jak zdąży w wyznaczonym czasie. */
export function chooseMove(game: Game, level: Level, maxTime = MAX_TIME_MS): Move {
  const { position, seen } = replay(game);
  const moves = position.legalMoves();
  if (moves.length === 1) return moves[0]!;
  const { depth, slip, blur: skillBlur } = SKILLS[level];
  if (Math.random() < slip) return moves[Math.floor(Math.random() * moves.length)]!;
  const blur = game.moves.length < OPENING.moves ? Math.max(skillBlur, OPENING.blur) : skillBlur;

  const search = new Search(position, seen, performance.now() + maxTime);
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
    if (next.length < ranked.length) {
      // Przerwane liczenie też się przydaje, bo zaczyna od ruchu najlepszego do tej pory.
      if (next.length) ranked = [next.reduce((a, b) => (b.score > a.score ? b : a))];
      break;
    }
    ranked = next.sort((a, b) => b.score - a.score);
    if (Math.abs(ranked[0]!.score) > MATE / 2) break;
  }
  return ranked[0]!.move;
}

/** Wartość bierek w setnych pionka, według numeru bierki. */
const WORTH = [0, 100, 320, 335, 500, 950, 0];

/** Premie za miejsce dla białych, od a8 do h1. Dla czarnych plansza jest odbita. */
const table = (...rows: string[]): Int16Array => Int16Array.from(rows.join(' ').trim().split(/\s+/).map(Number));
const PLACES = [
  table(),
  table('0 0 0 0 0 0 0 0', '50 50 50 50 50 50 50 50', '14 16 22 30 30 22 16 14', '6 8 12 26 26 12 8 6', '0 2 6 22 22 4 2 0', '4 2 -4 6 6 -8 2 4', '4 8 8 -18 -18 10 8 4', '0 0 0 0 0 0 0 0'),
  table('-50 -35 -28 -25 -25 -28 -35 -50', '-35 -18 2 4 4 2 -18 -35', '-25 4 14 18 18 14 4 -25', '-22 6 18 22 22 18 6 -22', '-22 4 16 20 20 16 4 -22', '-25 4 12 14 14 12 4 -25', '-35 -18 2 6 6 2 -18 -35', '-50 -30 -25 -25 -25 -25 -30 -50'),
  table('-18 -10 -10 -10 -10 -10 -10 -18', '-10 2 0 0 0 0 2 -10', '-8 2 6 10 10 6 2 -8', '-6 8 8 12 12 8 8 -6', '-6 4 12 12 12 12 4 -6', '-6 10 10 8 8 10 10 -6', '-8 12 4 4 4 4 12 -8', '-18 -10 -14 -10 -10 -14 -10 -18'),
  table('4 4 6 8 8 6 4 4', '14 18 18 18 18 18 18 14', '-4 0 2 2 2 2 0 -4', '-4 0 2 2 2 2 0 -4', '-4 0 2 2 2 2 0 -4', '-4 0 2 2 2 2 0 -4', '-6 0 2 4 4 2 0 -6', '-2 -2 4 10 10 6 -2 -2'),
  table('-18 -10 -8 -4 -4 -8 -10 -18', '-10 -4 2 2 2 2 -4 -10', '-8 2 6 6 6 6 2 -8', '-4 2 6 8 8 6 2 -4', '-4 2 6 8 8 6 2 -4', '-8 4 6 6 6 6 2 -8', '-10 0 4 2 2 0 0 -10', '-18 -10 -8 0 -4 -8 -10 -18'),
  table('-60 -60 -60 -60 -60 -60 -60 -60', '-55 -55 -55 -55 -55 -55 -55 -55', '-50 -50 -50 -50 -50 -50 -50 -50', '-45 -45 -45 -50 -50 -45 -45 -45', '-35 -35 -38 -42 -42 -38 -35 -35', '-18 -20 -25 -30 -30 -25 -20 -18', '12 10 -6 -16 -16 -8 10 12', '18 30 12 -6 0 -4 32 20'),
];
/** W końcówce król idzie na środek. */
const KING_LATE = table('-46 -30 -20 -14 -14 -20 -30 -46', '-26 -8 2 6 6 2 -8 -26', '-16 6 20 26 26 20 6 -16', '-14 8 26 34 34 26 8 -14', '-16 4 24 32 32 24 4 -16', '-20 0 14 20 20 14 0 -20', '-28 -10 2 4 4 2 -10 -28', '-50 -32 -22 -18 -18 -22 -32 -50');
/** Premia za pionka, którego nie zatrzyma już żaden pionek przeciwnika, według liczby przebytych rzędów. */
const PASSED = [0, 4, 8, 18, 36, 66, 110, 0];
/** Ile figur zostało na planszy: od końcówki (0) do pełnego składu (24). */
const PHASE = [0, 0, 1, 1, 2, 4, 0];

class TimeIsUp extends Error {}

/** Pamięć pozycji już policzonych, bo do tej samej pozycji prowadzi wiele kolejności ruchów. */
const MEMORY = 1 << 18;
const EXACT = 1;
const AT_LEAST = 2;
const AT_MOST = 3;

/** Przeszukuje ruchy na jednej pozycji, którą po każdym sprawdzeniu przywraca. */
class Search {
  private nodes = 0;
  /** Jak często ruch z pola na pole okazywał się dobry. Takie ruchy sprawdza najpierw. */
  private readonly history = new Int32Array(CELLS * CELLS * 2);
  /** Dwa ostatnie ciche ruchy, które na danej głębokości obaliły plan przeciwnika. */
  private readonly killers = new Int32Array((MAX_PLY + 2) * 2);
  private readonly memoryCheck = new Int32Array(MEMORY);
  private readonly memoryScore = new Int32Array(MEMORY);
  private readonly memoryDepth = new Int8Array(MEMORY);
  /** Zero to puste miejsce. */
  private readonly memoryKind = new Uint8Array(MEMORY);
  private readonly memoryMove = new Int32Array(MEMORY);
  private readonly seen: Set<string>;
  /** Pozycje na obecnej drodze, żeby zauważyć powtórzenie. */
  private readonly path = new Int32Array((MAX_PLY + 2) * 2);
  /** Liczniki pionków w kolumnach i najdalszy pionek każdej strony, używane tylko w ocenie. */
  private readonly rows = { white: new Int8Array(10), black: new Int8Array(10), whiteCount: new Int8Array(10), blackCount: new Int8Array(10) };
  private readonly position: Position;
  private readonly deadline: number;

  constructor(position: Position, seen: readonly string[], deadline: number) {
    this.position = position;
    this.deadline = deadline;
    this.seen = new Set(seen);
  }

  /** Ocena ruchu dla grającej strony albo null, gdy skończył się czas. */
  rate(move: Move, depth: number, atLeast: number): number | null {
    const { position } = this;
    position.make(move);
    // Powtórzenie pozycji prowadzi do remisu.
    if (this.seen.has(keyOf(position)) || position.isDead()) {
      position.unmake(move);
      return 0;
    }
    const made = [move];
    try {
      return -this.search(depth - 1, 1, -Infinity, -atLeast, true, made);
    } catch (error) {
      if (!(error instanceof TimeIsUp)) throw error;
      while (made.length > 1) this.takeBack(made.pop()!);
      return null;
    } finally {
      position.unmake(move);
    }
  }

  private takeBack(move: Move): void {
    if (move < 0) this.position.unskip();
    else this.position.unmake(move);
  }

  /** `made` to ruchy zrobione od początku namysłu. Gdy czas się skończy w środku, trzeba je cofnąć. Liczba -1 to oddana kolejka. */
  private search(left: number, ply: number, from: number, beta: number, canSkip: boolean, made: Move[]): number {
    const { position } = this;
    const isCheck = position.isInCheck();
    // Szach wymusza odpowiedź, więc nie kosztuje głębokości.
    const depth = isCheck && ply < MAX_PLY ? left + 1 : left;
    if (depth <= 0 || ply >= MAX_PLY) return this.settle(from, beta, made, ply);
    this.tick();

    const { code, check, turn } = position;
    for (let back = ply - 2; back > 0; back -= 2) if (this.path[back * 2] === code && this.path[back * 2 + 1] === check) return 0;
    if (position.quiet >= 100 || (position.quiet && this.seen.has(keyOf(position)))) return 0;
    this.path[ply * 2] = code;
    this.path[ply * 2 + 1] = check;

    let alpha = from;
    const at = code & (MEMORY - 1);
    const isKnown = this.memoryKind[at] !== 0 && this.memoryCheck[at] === check;
    if (isKnown && this.memoryDepth[at]! >= depth) {
      const [score, kind] = [this.memoryScore[at]!, this.memoryKind[at]!];
      if (kind === EXACT || (kind === AT_LEAST && score >= beta) || (kind === AT_MOST && score <= alpha)) return score;
    }

    // Jeśli nawet oddanie kolejki zostawia świetną pozycję, to dokładne liczenie jest zbędne. Nie działa to w końcówkach z samymi pionkami.
    if (canSkip && !isCheck && depth >= 3 && beta < MATE / 2 && this.hasFigures() && this.worth() >= beta) {
      position.skip();
      made.push(-1);
      const score = -this.search(depth - 3, ply + 1, -beta, -beta + 1, false, made);
      made.pop();
      position.unskip();
      if (score >= beta) return score > MATE / 2 ? beta : score;
    }

    const moves = this.order(position.moves(), isKnown ? this.memoryMove[at]! : 0, ply);
    let best = -Infinity;
    let bestMove = 0;
    let count = 0;
    for (const move of moves) {
      const isQuiet = !position.cells[toOf(move)] && !promotionOf(move);
      position.make(move);
      if (position.isInCheck(turn)) {
        position.unmake(move);
        continue;
      }
      made.push(move);
      count++;
      let score: number;
      if (count === 1) score = -this.search(depth - 1, ply + 1, -beta, -alpha, true, made);
      else {
        // Dalsze ruchy rzadko są lepsze, więc najpierw tylko szybko sprawdza, czy coś w nich jest.
        const less = isQuiet && !isCheck && depth >= 3 && count > 4 ? (count > 14 ? 2 : 1) : 0;
        score = -this.search(depth - 1 - less, ply + 1, -alpha - 1, -alpha, true, made);
        if (score > alpha && less) score = -this.search(depth - 1, ply + 1, -alpha - 1, -alpha, true, made);
        if (score > alpha && score < beta) score = -this.search(depth - 1, ply + 1, -beta, -alpha, true, made);
      }
      made.pop();
      position.unmake(move);
      if (score > best) [best, bestMove] = [score, move];
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (isQuiet) this.praise(move, ply, depth);
        break;
      }
    }
    if (!count) return isCheck ? ply - MATE : 0;
    // Wynik pewnej wygranej zależy od odległości od początku, więc nie pasuje do innych miejsc.
    if (Math.abs(best) < MATE / 2) {
      this.memoryCheck[at] = check;
      this.memoryScore[at] = best;
      this.memoryDepth[at] = depth;
      this.memoryKind[at] = best >= beta ? AT_LEAST : best > from ? EXACT : AT_MOST;
      this.memoryMove[at] = bestMove;
    }
    return best;
  }

  /** W środku wymiany nie da się uczciwie ocenić pozycji, więc bicia liczy do końca. */
  private settle(from: number, beta: number, made: Move[], ply: number): number {
    this.tick();
    const { position } = this;
    const { turn, cells } = position;
    const still = this.worth();
    if (still >= beta || ply >= MAX_PLY * 2) return still;
    let alpha = Math.max(from, still);
    let best = still;
    for (const move of this.order(position.moves(true), 0, -1)) {
      // Bicie, które nawet z zapasem nie dogoni wyniku, można pominąć.
      if (!promotionOf(move) && still + WORTH[Math.abs(cells[toOf(move)]!) || PAWN]! + 180 < alpha) continue;
      position.make(move);
      if (position.isInCheck(turn)) {
        position.unmake(move);
        continue;
      }
      made.push(move);
      const score = -this.settle(-beta, -alpha, made, ply + 1);
      made.pop();
      position.unmake(move);
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return best;
  }

  private tick(): void {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new TimeIsUp();
  }

  private historyAt(move: Move): number {
    return (this.position.turn === 1 ? 0 : CELLS * CELLS) + (move & 4095);
  }

  private praise(move: Move, ply: number, depth: number): void {
    const { killers } = this;
    if (killers[ply * 2] !== move) {
      killers[ply * 2 + 1] = killers[ply * 2]!;
      killers[ply * 2] = move;
    }
    this.history[this.historyAt(move)]! += depth * depth;
  }

  /** Od najbardziej obiecujących: ruch z pamięci, bicia cennych bierek tanimi i ruchy, które niedawno się sprawdziły. */
  private order(moves: Move[], first: Move, ply: number): Move[] {
    const { cells } = this.position;
    const worths = moves.map((move) => {
      if (move === first) return 2e9;
      const victim = Math.abs(cells[toOf(move)]!);
      const promotion = promotionOf(move);
      if (victim || promotion === QUEEN) return 1e9 + (WORTH[victim]! + (promotion ? 900 : 0)) * 16 - Math.abs(cells[fromOf(move)]!);
      if (ply >= 0 && (this.killers[ply * 2] === move || this.killers[ply * 2 + 1] === move)) return 9e8;
      return Math.min(8e8, this.history[this.historyAt(move)]!);
    });
    // Wstawianie jest szybsze od sort, bo lista jest krótka i nie trzeba tworzyć obiektów.
    for (let i = 1; i < moves.length; i++) {
      const [move, worth] = [moves[i]!, worths[i]!];
      let j = i - 1;
      for (; j >= 0 && worths[j]! < worth; j--) {
        moves[j + 1] = moves[j]!;
        worths[j + 1] = worths[j]!;
      }
      moves[j + 1] = move;
      worths[j + 1] = worth;
    }
    return moves;
  }

  private hasFigures(): boolean {
    const { cells, turn } = this.position;
    for (let cell = 0; cell < CELLS; cell++) {
      const kind = cells[cell]! * turn;
      if (kind > PAWN && kind < KING) return true;
    }
    return false;
  }

  /** Ocena pozycji dla strony na posunięciu. */
  private worth(): number {
    const { position, rows } = this;
    const { cells } = position;
    const { white, black, whiteCount, blackCount } = rows;
    // Kolumny są przesunięte o jeden, żeby skrajne też miały sąsiadów. `white` i `black` to najbardziej cofnięty pionek.
    white.fill(-1);
    black.fill(8);
    whiteCount.fill(0);
    blackCount.fill(0);
    let [score, phase, material, whiteBishops, blackBishops] = [0, 0, 0, 0, 0];
    for (let cell = 0; cell < CELLS; cell++) {
      const piece = cells[cell]!;
      if (!piece) continue;
      const kind = piece > 0 ? piece : -piece;
      phase += PHASE[kind]!;
      if (kind === KING) continue;
      if (piece > 0) {
        score += PLACES[kind]![cell]!;
        material += WORTH[kind]!;
        if (kind === BISHOP) whiteBishops++;
        if (kind === PAWN) {
          const file = (cell & 7) + 1;
          white[file] = cell >> 3;
          whiteCount[file]!++;
        }
      } else {
        score -= PLACES[kind]![cell ^ 56]!;
        material -= WORTH[kind]!;
        if (kind === BISHOP) blackBishops++;
        if (kind === PAWN) {
          const file = (cell & 7) + 1;
          if (black[file] === 8) black[file] = cell >> 3;
          blackCount[file]!++;
        }
      }
    }
    score += material + (whiteBishops > 1 ? 30 : 0) - (blackBishops > 1 ? 30 : 0);
    const early = Math.min(24, phase) / 24;
    const [whiteKing, blackKing] = [position.kingOf(1), position.kingOf(-1)];
    for (let file = 1; file <= 8; file++) {
      if (whiteCount[file]! > 1) score -= 14 * (whiteCount[file]! - 1);
      if (blackCount[file]! > 1) score += 14 * (blackCount[file]! - 1);
      if (whiteCount[file]! && !whiteCount[file - 1]! && !whiteCount[file + 1]!) score -= 13;
      if (blackCount[file]! && !blackCount[file - 1]! && !blackCount[file + 1]!) score += 13;
    }
    for (let cell = 0; cell < CELLS; cell++) {
      const piece = cells[cell]!;
      if (!piece) continue;
      const [file, row] = [(cell & 7) + 1, cell >> 3];
      if (piece === PAWN) {
        // Droga jest wolna, gdy na niej i obok nie ma czarnych pionków.
        if (black[file - 1]! >= row && black[file]! >= row && black[file + 1]! >= row) score += PASSED[7 - row]! * (1.6 - early);
      } else if (piece === -PAWN) {
        if (white[file - 1]! <= row && white[file]! <= row && white[file + 1]! <= row) score -= PASSED[row]! * (1.6 - early);
      } else if (piece === ROOK) score += whiteCount[file] ? 0 : blackCount[file] ? 10 : 20;
      else if (piece === -ROOK) score -= blackCount[file] ? 0 : whiteCount[file] ? 10 : 20;
    }
    // Pionki przed królem chronią go, dopóki na planszy jest dużo figur.
    const shelter = (king: number, side: 1 | -1): number => {
      let sum = 0;
      for (let dx = -1; dx <= 1; dx++) {
        const x = (king & 7) + dx;
        if (x < 0 || x > 7) continue;
        const near = king + dx - side * 8;
        if (near >= 0 && near < CELLS && cells[near] === PAWN * side) sum += 12;
        else if (near - side * 8 >= 0 && near - side * 8 < CELLS && cells[near - side * 8] === PAWN * side) sum += 6;
      }
      return sum;
    };
    score += (PLACES[KING]![whiteKing]! - PLACES[KING]![blackKing ^ 56]! + shelter(whiteKing, 1) - shelter(blackKing, -1)) * early;
    score += (KING_LATE[whiteKing]! - KING_LATE[blackKing ^ 56]!) * (1 - early);
    // Mając dużą przewagę, trzeba zagnać króla przeciwnika do brzegu i podejść swoim, inaczej nie będzie mata.
    if (phase <= 8 && Math.abs(material) > 250) {
      const loser = material > 0 ? blackKing : whiteKing;
      const edge = Math.abs((loser & 7) - 3.5) + Math.abs((loser >> 3) - 3.5);
      const apart = Math.abs((whiteKing & 7) - (blackKing & 7)) + Math.abs((whiteKing >> 3) - (blackKing >> 3));
      score += Math.sign(material) * (edge * 12 + (14 - apart) * 7);
    }
    return Math.round(score * position.turn) + 8;
  }
}
