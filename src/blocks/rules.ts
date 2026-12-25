import type { Cell } from '../grid';

export type Kind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export interface Piece {
  kind: Kind;
  /** Pola klocka w jego kwadracie, już po obrotach. */
  cells: Cell[];
  x: number;
  y: number;
}

export interface Game {
  /** Rzędy od góry. Null to puste pole. */
  board: (Kind | null)[][];
  /** Null, gdy pełne rzędy czekają na usunięcie albo gra jest skończona. */
  piece: Piece | null;
  next: Kind;
  /** Klocki, które zostały do rozdania z bieżącej siódemki. */
  bag: Kind[];
  /** Pełne rzędy do usunięcia. */
  fullRows: number[];
  lines: number;
  score: number;
  /** Który to klocek od początku gry. */
  pieceNumber: number;
  over: boolean;
}

export const COLUMNS = 10;
export const ROWS = 20;

const SHAPES: Record<Kind, string[]> = {
  I: ['....', '####', '....', '....'],
  O: ['##', '##'],
  T: ['.#.', '###', '...'],
  S: ['.##', '##.', '...'],
  Z: ['##.', '.##', '...'],
  J: ['#..', '###', '...'],
  L: ['..#', '###', '...'],
};

const LINE_POINTS = [0, 100, 300, 500, 800];

/** Gdy obrócony klocek się nie mieści, próbuje kolejno tych przesunięć. */
const KICKS: Cell[] = [
  { x: 0, y: 0 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: -1 },
  { x: -2, y: 0 },
  { x: 2, y: 0 },
  { x: 0, y: -2 },
];

export function newGame(): Game {
  const [first, next, ...bag] = newBag();
  const game: Game = {
    board: Array.from({ length: ROWS }, emptyRow),
    piece: null,
    next: first!,
    bag: [next!, ...bag],
    fullRows: [],
    lines: 0,
    score: 0,
    pieceNumber: 0,
    over: false,
  };
  return dealPiece(game);
}

/** Pola klocka w jego kwadracie, przed obrotem. */
export function shapeOf(kind: Kind): Cell[] {
  return SHAPES[kind].flatMap((row, y) => [...row].flatMap((pixel, x) => (pixel === '#' ? [{ x, y }] : [])));
}

/** Pola planszy zajęte przez klocek. */
export function cellsOf(piece: Piece): Cell[] {
  return piece.cells.map(({ x, y }) => ({ x: piece.x + x, y: piece.y + y }));
}

/** Przesuwa klocek w bok. Gdy nie ma miejsca, zwraca tę samą grę. */
export function shift(game: Game, by: -1 | 1): Game {
  return place(game, by, 0) ?? game;
}

/** Obraca klocek w prawo, w razie potrzeby odsuwając go od ściany. */
export function rotate(game: Game): Game {
  const { piece } = game;
  if (!piece || piece.kind === 'O') return game;
  const last = SHAPES[piece.kind].length - 1;
  const turned = { ...game, piece: { ...piece, cells: piece.cells.map(({ x, y }) => ({ x: last - y, y: x })) } };
  for (const { x, y } of KICKS) {
    const placed = place(turned, x, y);
    if (placed) return placed;
  }
  return game;
}

/** Opuszcza klocek o jedno pole. Gdy leży, zwraca tę samą grę. */
export function lower(game: Game): Game {
  return place(game, 0, 1) ?? game;
}

export function isResting(game: Game): boolean {
  return game.piece !== null && lower(game) === game;
}

/** Miejsce, w które klocek spadnie. */
export function landing(game: Game): Game {
  let landed = game;
  while (landed.piece && !isResting(landed)) landed = lower(landed);
  return landed;
}

/** Zrzuca klocek na sam dół i od razu go kładzie. Dwa punkty za każde pole. */
export function drop(game: Game): Game {
  if (!game.piece) return game;
  const landed = landing(game);
  return settle({ ...landed, score: game.score + 2 * (landed.piece!.y - game.piece.y) });
}

/** Kładzie klocek na planszy. Kolejny pojawia się od razu albo dopiero po usunięciu pełnych rzędów. */
export function settle(game: Game): Game {
  const { piece } = game;
  if (!piece) return game;
  const board = game.board.map((row) => [...row]);
  const cells = cellsOf(piece);
  for (const { x, y } of cells) if (y >= 0) board[y]![x] = piece.kind;
  // Klocek, który nie zmieścił się cały na planszy, kończy grę.
  if (cells.some(({ y }) => y < 0)) return { ...game, board, piece: null, over: true };

  const fullRows = board.flatMap((row, y) => (row.every(Boolean) ? [y] : []));
  const settled = { ...game, board, piece: null, fullRows };
  return fullRows.length ? settled : dealPiece(settled);
}

/** Usuwa pełne rzędy, dolicza punkty i wyciąga kolejny klocek. */
export function clearRows(game: Game): Game {
  const count = game.fullRows.length;
  const kept = game.board.filter((_, y) => !game.fullRows.includes(y));
  return dealPiece({
    ...game,
    board: [...Array.from({ length: count }, emptyRow), ...kept],
    fullRows: [],
    lines: game.lines + count,
    score: game.score + LINE_POINTS[count]! * levelOf(game),
  });
}

/** Co dziesięć rzędów poziom rośnie o jeden. */
export function levelOf(game: Game): number {
  return Math.floor(game.lines / 10) + 1;
}

/** Czas spadania o jedno pole. */
export function fallTime(level: number): number {
  return Math.max(70, 800 * 0.84 ** (level - 1));
}

function dealPiece(game: Game): Game {
  const kind = game.next;
  const [next, ...bag] = game.bag.length ? game.bag : newBag();
  const x = Math.floor((COLUMNS - SHAPES[kind].length) / 2);
  const piece = { kind, cells: shapeOf(kind), x, y: kind === 'I' ? -1 : 0 };
  const dealt = { ...game, piece, next: next!, bag, pieceNumber: game.pieceNumber + 1 };
  // Przy pełnej planszy klocek może zacząć częściowo nad nią.
  for (const up of [0, -1, -2]) {
    const placed = place(dealt, 0, up);
    if (placed) return placed;
  }
  return { ...game, piece: null, over: true };
}

/** Gra z przesuniętym klockiem albo null, gdy się nie mieści. Pola nad planszą są wolne. */
function place(game: Game, x: number, y: number): Game | null {
  if (!game.piece) return null;
  const piece = { ...game.piece, x: game.piece.x + x, y: game.piece.y + y };
  const fits = cellsOf(piece).every(
    (cell) => cell.x >= 0 && cell.x < COLUMNS && cell.y < ROWS && !game.board[cell.y]?.[cell.x],
  );
  return fits ? { ...game, piece } : null;
}

function emptyRow(): null[] {
  return Array<null>(COLUMNS).fill(null);
}

/** Każda siódemka zawiera wszystkie klocki w losowej kolejności, więc na żaden nie czeka się długo. */
function newBag(): Kind[] {
  const bag = Object.keys(SHAPES) as Kind[];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  return bag;
}
