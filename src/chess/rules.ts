/** Szachy według przepisów FIDE. Partia to pozycja początkowa i lista ruchów, więc łatwo ją zapisać i odtworzyć. */

export const SIZE = 8;
export const CELLS = SIZE * SIZE;

/** Białe (1) stoją na dole planszy, czyli w rzędach 1 i 2, a czarne (-1) na górze. Pole 0 to a8, a 63 to h1. */
export type Side = 1 | -1;

/** Znak bierki mówi, czyja jest: białe są dodatnie, czarne ujemne. */
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

/** Ruch w jednej liczbie: pole początkowe, końcowe i figura po promocji. Liczby są szybsze od obiektów, gdy komputer sprawdza ich setki tysięcy. */
export type Move = number;
export const fromOf = (move: Move): number => move & 63;
export const toOf = (move: Move): number => (move >> 6) & 63;
export const promotionOf = (move: Move): number => move >> 12;
const moveOf = (from: number, to: number, promotion = 0): Move => from | (to << 6) | (promotion << 12);

export interface Game {
  /** Pozycja początkowa w zapisie FEN. */
  start: string;
  moves: readonly Move[];
}

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LETTERS = ' pnbrqk';

const reach = (steps: readonly (readonly [number, number])[], far: boolean): readonly (readonly (readonly number[])[])[] =>
  Array.from({ length: CELLS }, (_, cell) =>
    steps.map(([dx, dy]) => {
      const ray: number[] = [];
      for (let [x, y] = [(cell & 7) + dx, (cell >> 3) + dy]; x >= 0 && y >= 0 && x < SIZE && y < SIZE; x += dx, y += dy) {
        ray.push(y * SIZE + x);
        if (!far) break;
      }
      return ray;
    }),
  );
/** Cztery pierwsze kierunki są proste, a cztery następne po skosie. */
const AROUND = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const;
const RAYS = reach(AROUND, true);
const KING_STEPS = reach(AROUND, false).map((rays) => rays.flat());
const KNIGHT_STEPS = reach([[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]], false).map((rays) => rays.flat());

/** Prawa do roszady jako bity: białe krótka i długa, czarne krótka i długa. */
const [WHITE_SHORT, WHITE_LONG, BLACK_SHORT, BLACK_LONG] = [1, 2, 4, 8];
/** Prawa, które zostają po ruchu z danego pola albo na nie, czyli gdy ruszy się król lub wieża albo ktoś ją zbije. */
const KEEPS = new Uint8Array(CELLS).fill(15);
KEEPS[60] = 15 - WHITE_SHORT - WHITE_LONG;
KEEPS[63] = 15 - WHITE_SHORT;
KEEPS[56] = 15 - WHITE_LONG;
KEEPS[4] = 15 - BLACK_SHORT - BLACK_LONG;
KEEPS[7] = 15 - BLACK_SHORT;
KEEPS[0] = 15 - BLACK_LONG;

/** Dwie losowe liczby dla każdej bierki na każdym polu. Ich złożenie prawie jednoznacznie opisuje pozycję. */
const codes = (length: number) => Int32Array.from({ length }, () => Math.random() * 2 ** 32);
const [CODES, CHECKS] = [codes(CELLS * 13), codes(CELLS * 13)];
const [RIGHT_CODES, RIGHT_CHECKS] = [codes(16), codes(16)];
const [PASSING_CODES, PASSING_CHECKS] = [codes(CELLS + 1), codes(CELLS + 1)];
const [TURN_CODE, TURN_CHECK] = codes(2) as unknown as [number, number];

/** Pozycja, na której można robić ruchy i je cofać. */
export class Position {
  readonly cells = new Int8Array(CELLS);
  turn: Side = 1;
  rights = 0;
  /** Pole za pionkiem, który właśnie poszedł o dwa pola, o ile sąsiedni pionek może go zbić w przelocie. Inaczej -1. */
  passing = -1;
  /** Ruchy obu stron od ostatniego bicia albo ruchu pionkiem. */
  quiet = 0;
  code = 0;
  check = 0;
  private whiteKing = 0;
  private blackKing = 0;
  /** Po siedem liczb na ruch, żeby dało się go cofnąć. */
  private readonly past: number[] = [];

  constructor(fen: string) {
    const [rows, turn, rights, passing, quiet] = fen.split(' ') as [string, string, string, string, string?];
    let cell = 0;
    for (const sign of rows) {
      if (sign === '/') continue;
      const kind = LETTERS.indexOf(sign.toLowerCase());
      if (kind < 1) cell += Number(sign);
      else this.put(cell++, sign === sign.toLowerCase() ? -kind : kind);
    }
    if (turn === 'b') this.pass();
    this.setRights([...'KQkq'].reduce((sum, sign, i) => sum + (rights.includes(sign) ? 1 << i : 0), 0));
    this.setPassing(passing === '-' ? -1 : passing.charCodeAt(0) - 97 + (8 - Number(passing[1])) * SIZE);
    this.quiet = Number(quiet ?? 0);
  }

  private put(cell: number, piece: number): void {
    const before = this.cells[cell]!;
    if (before) this.mark(cell, before);
    this.cells[cell] = piece;
    if (!piece) return;
    this.mark(cell, piece);
    if (piece === KING) this.whiteKing = cell;
    else if (piece === -KING) this.blackKing = cell;
  }

  private mark(cell: number, piece: number): void {
    const at = cell * 13 + piece + 6;
    this.code ^= CODES[at]!;
    this.check ^= CHECKS[at]!;
  }

  private setRights(rights: number): void {
    this.code ^= RIGHT_CODES[this.rights]! ^ RIGHT_CODES[rights]!;
    this.check ^= RIGHT_CHECKS[this.rights]! ^ RIGHT_CHECKS[rights]!;
    this.rights = rights;
  }

  private setPassing(cell: number): void {
    this.code ^= PASSING_CODES[this.passing + 1]! ^ PASSING_CODES[cell + 1]!;
    this.check ^= PASSING_CHECKS[this.passing + 1]! ^ PASSING_CHECKS[cell + 1]!;
    this.passing = cell;
  }

  private pass(): void {
    this.turn = this.turn === 1 ? -1 : 1;
    this.code ^= TURN_CODE;
    this.check ^= TURN_CHECK;
  }

  private remember(captured: number, victim: number): void {
    this.past.push(captured, victim, this.rights, this.passing, this.quiet, this.code, this.check);
  }

  make(move: Move): void {
    const { cells, turn } = this;
    const [from, to, promotion] = [fromOf(move), toOf(move), promotionOf(move)];
    const piece = cells[from]!;
    const kind = piece * turn;
    const victim = kind === PAWN && to === this.passing ? to + turn * SIZE : to;
    const captured = cells[victim]!;
    this.remember(captured, victim);
    this.quiet = captured || kind === PAWN ? 0 : this.quiet + 1;
    if (captured) this.put(victim, 0);
    this.put(from, 0);
    this.put(to, promotion ? promotion * turn : piece);
    if (kind === KING && Math.abs(to - from) === 2) {
      const [rookFrom, rookTo] = rookMove(to);
      this.put(rookFrom, 0);
      this.put(rookTo, ROOK * turn);
    }
    const rights = this.rights & KEEPS[from]! & KEEPS[to]!;
    if (rights !== this.rights) this.setRights(rights);
    let passing = -1;
    if (kind === PAWN && Math.abs(to - from) === 16) {
      const isEnemy = (cell: number) => cell >> 3 === to >> 3 && cells[cell] === -piece;
      if (isEnemy(to - 1) || isEnemy(to + 1)) passing = (from + to) / 2;
    }
    if (passing !== this.passing) this.setPassing(passing);
    this.pass();
  }

  unmake(move: Move): void {
    const { cells, past } = this;
    const [from, to] = [fromOf(move), toOf(move)];
    const at = past.length - 7;
    this.turn = this.turn === 1 ? -1 : 1;
    const piece = promotionOf(move) ? PAWN * this.turn : cells[to]!;
    cells[to] = 0;
    cells[past[at + 1]!] = past[at]!;
    cells[from] = piece;
    if (piece * this.turn === KING) {
      if (piece > 0) this.whiteKing = from;
      else this.blackKing = from;
      if (Math.abs(to - from) === 2) {
        const [rookFrom, rookTo] = rookMove(to);
        cells[rookTo] = 0;
        cells[rookFrom] = ROOK * this.turn;
      }
    }
    this.restore(at);
  }

  /** Oddaje kolejkę przeciwnikowi bez ruchu. Komputer sprawdza tak, czy jego pozycja jest bardzo dobra. */
  skip(): void {
    this.remember(0, 0);
    this.quiet++;
    if (this.passing >= 0) this.setPassing(-1);
    this.pass();
  }

  unskip(): void {
    this.turn = this.turn === 1 ? -1 : 1;
    this.restore(this.past.length - 7);
  }

  private restore(at: number): void {
    const { past } = this;
    this.rights = past[at + 2]!;
    this.passing = past[at + 3]!;
    this.quiet = past[at + 4]!;
    this.code = past[at + 5]!;
    this.check = past[at + 6]!;
    past.length = at;
  }

  kingOf(side: Side): number {
    return side === 1 ? this.whiteKing : this.blackKing;
  }

  isAttacked(cell: number, by: Side): boolean {
    const { cells } = this;
    for (const from of KNIGHT_STEPS[cell]!) if (cells[from] === KNIGHT * by) return true;
    const rays = RAYS[cell]!;
    for (let d = 0; d < 8; d++) {
      const ray = rays[d]!;
      for (let i = 0; i < ray.length; i++) {
        const kind = cells[ray[i]!]! * by;
        if (!kind) continue;
        if (kind === QUEEN || kind === (d < 4 ? ROOK : BISHOP) || (kind === KING && !i)) return true;
        break;
      }
    }
    // Białe pionki biją w górę planszy, więc atakujący stoi rząd niżej.
    const row = (cell >> 3) + by;
    if (row < 0 || row >= SIZE) return false;
    const x = cell & 7;
    return (x > 0 && cells[row * SIZE + x - 1] === PAWN * by) || (x < 7 && cells[row * SIZE + x + 1] === PAWN * by);
  }

  isInCheck(side: Side = this.turn): boolean {
    return this.isAttacked(this.kingOf(side), side === 1 ? -1 : 1);
  }

  /** Ruchy bez sprawdzania, czy własny król nie zostaje pod szachem. Przy `loud` tylko bicia i promocje. */
  moves(loud = false): Move[] {
    const { cells, turn } = this;
    const moves: Move[] = [];
    for (let from = 0; from < CELLS; from++) {
      const kind = cells[from]! * turn;
      if (kind <= 0) continue;
      if (kind === PAWN) this.addPawnMoves(from, loud, moves);
      else if (kind === KNIGHT || kind === KING) {
        for (const to of (kind === KNIGHT ? KNIGHT_STEPS : KING_STEPS)[from]!) {
          const victim = cells[to]! * turn;
          if (victim < 0 || (!victim && !loud)) moves.push(moveOf(from, to));
        }
        if (kind === KING && !loud) this.addCastling(from, moves);
      } else {
        const rays = RAYS[from]!;
        for (let d = kind === BISHOP ? 4 : 0; d < (kind === ROOK ? 4 : 8); d++) {
          for (const to of rays[d]!) {
            const victim = cells[to]! * turn;
            if (victim > 0) break;
            if (victim || !loud) moves.push(moveOf(from, to));
            if (victim) break;
          }
        }
      }
    }
    return moves;
  }

  private addPawnMoves(from: number, loud: boolean, moves: Move[]): void {
    const { cells, turn } = this;
    const [x, y] = [from & 7, from >> 3];
    const next = from - turn * SIZE;
    const isLast = y - turn === (turn === 1 ? 0 : 7);
    const add = (to: number) => {
      if (isLast) for (let kind = QUEEN; kind >= KNIGHT; kind--) moves.push(moveOf(from, to, kind));
      else moves.push(moveOf(from, to));
    };
    if (!cells[next] && (!loud || isLast)) {
      add(next);
      const far = next - turn * SIZE;
      if (y === (turn === 1 ? 6 : 1) && !cells[far]) add(far);
    }
    for (const to of [x > 0 ? next - 1 : -1, x < 7 ? next + 1 : -1]) if (to >= 0 && (cells[to]! * turn < 0 || to === this.passing)) add(to);
  }

  /** Król nie może roszować spod szacha ani przejść przez atakowane pole. Pole końcowe sprawdza się jak przy każdym ruchu. */
  private addCastling(king: number, moves: Move[]): void {
    const { cells, turn } = this;
    const enemy = turn === 1 ? -1 : 1;
    const own = turn === 1 ? this.rights : this.rights >> 2;
    if (!(own & 3) || this.isAttacked(king, enemy)) return;
    if (own & 1 && !cells[king + 1] && !cells[king + 2] && !this.isAttacked(king + 1, enemy)) moves.push(moveOf(king, king + 2));
    if (own & 2 && !cells[king - 1] && !cells[king - 2] && !cells[king - 3] && !this.isAttacked(king - 1, enemy)) moves.push(moveOf(king, king - 2));
  }

  legalMoves(): Move[] {
    const side = this.turn;
    return this.moves().filter((move) => {
      this.make(move);
      const isLegal = !this.isInCheck(side);
      this.unmake(move);
      return isLegal;
    });
  }

  /** Żadna strona nie da już mata: same króle, jedna lekka figura albo gońce na polach jednego koloru. */
  isDead(): boolean {
    let knights = 0;
    const bishops = [0, 0];
    for (let cell = 0; cell < CELLS; cell++) {
      const kind = Math.abs(this.cells[cell]!);
      if (kind === PAWN || kind === ROOK || kind === QUEEN) return false;
      if (kind === KNIGHT) knights++;
      if (kind === BISHOP) bishops[((cell & 7) + (cell >> 3)) & 1]!++;
    }
    return knights + Math.min(...bishops) === 0 || knights + bishops[0]! + bishops[1]! <= 1;
  }
}

/** Skąd i dokąd idzie wieża, gdy król staje po roszadzie na danym polu. */
export function rookMove(kingTo: number): [from: number, to: number] {
  return (kingTo & 7) === 6 ? [kingTo + 1, kingTo - 1] : [kingTo - 2, kingTo + 1];
}

export const newGame = (start = START): Game => ({ start, moves: [] });
export const play = (game: Game, move: Move): Game => ({ ...game, moves: [...game.moves, move] });

/** Odtwarza partię. W `seen` są wszystkie pozycje, z obecną na końcu. */
export function replay({ start, moves }: Game): { position: Position; seen: string[] } {
  const position = new Position(start);
  const seen = [keyOf(position)];
  for (const move of moves) {
    position.make(move);
    seen.push(keyOf(position));
  }
  return { position, seen };
}
export const keyOf = ({ code, check }: Position): string => `${code}:${check}`;

export type Ending = 'mate' | 'stalemate' | 'dead' | 'repeated' | 'quiet';

/** Jak skończyła się partia albo null, gdy gra trwa. Po macie przegrywa strona, która jest na posunięciu. */
export function endingOf(game: Game): Ending | null {
  const { position, seen } = replay(game);
  if (!position.legalMoves().length) return position.isInCheck() ? 'mate' : 'stalemate';
  if (position.isDead()) return 'dead';
  // Pięćdziesiąt ruchów każdej ze stron bez bicia i bez ruchu pionkiem.
  if (position.quiet >= 100) return 'quiet';
  const now = seen[seen.length - 1];
  return seen.filter((key) => key === now).length >= 3 ? 'repeated' : null;
}

/** Czy strona ma jeszcze czym dać mata. Gdy nie ma, przekroczenie czasu przez przeciwnika daje tylko remis. */
export function canMate({ cells }: Position, side: Side): boolean {
  let light = 0;
  for (const piece of cells) {
    const kind = piece * side;
    if (kind === PAWN || kind === ROOK || kind === QUEEN) return true;
    if (kind === KNIGHT || kind === BISHOP) light++;
  }
  return light > 1;
}

/**
 * Pola, na które bierka mogłaby pójść, gdyby przeciwnik zrobił jej miejsce. Ruch zaplanowany z góry może więc przejść przez zajęte pola
 * i stanąć na własnej bierce, na przykład po to, żeby odbić. Czy jest dozwolony, okaże się po ruchu przeciwnika.
 */
export function plannedTargets(kind: number, from: number, side: Side): number[] {
  if (kind === KNIGHT) return [...KNIGHT_STEPS[from]!];
  if (kind === KING) return [...KING_STEPS[from]!, ...(from === (side === 1 ? 60 : 4) ? [from + 2, from - 2] : [])];
  if (kind === PAWN) {
    const [x, next] = [from & 7, from - side * SIZE];
    if (next < 0 || next >= CELLS) return [];
    return [next, ...(from >> 3 === (side === 1 ? 6 : 1) ? [next - side * SIZE] : []), ...(x > 0 ? [next - 1] : []), ...(x < 7 ? [next + 1] : [])];
  }
  return RAYS[from]!.slice(kind === BISHOP ? 4 : 0, kind === ROOK ? 4 : 8).flat();
}
