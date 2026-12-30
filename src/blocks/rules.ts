import type { Cell } from '../grid';

export type Kind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
/** To, co leży na planszy: pole ułożonego klocka albo kamień. */
export type Block = Kind | 'stone';

export interface Piece {
  kind: Kind;
  /** Pola klocka w jego kwadracie, już po obrotach. */
  cells: Cell[];
  x: number;
  y: number;
}

export interface Game {
  /** Rzędy od góry. Null to puste pole. */
  board: (Block | null)[][];
  /** Null, gdy pełne rzędy czekają na usunięcie, obrazek jest odkryty albo gra jest skończona. */
  piece: Piece | null;
  next: Kind;
  /** Klocki, które zostały do rozdania z bieżącej siódemki. */
  bag: Kind[];
  /** Pełne rzędy do usunięcia. */
  fullRows: number[];
  score: number;
  level: number;
  /** Ile rzędów obrazka widać, licząc od góry. */
  uncovered: number;
  /** Który to klocek od początku poziomu. */
  pieceNumber: number;
  /** Ostatni kamień, który spadł na planszę, i numer klocka, przed którym to się stało. */
  stone: (Cell & { before: number }) | null;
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
/** Premia za cały obrazek, mnożona przez numer poziomu. */
const PICTURE_POINTS = 1000;
/** Kamień nie spada na kolumnę, która sięga wyżej, żeby nie kończył gry. */
const STONE_TOP = 5;

/** Od czwartego poziomu obrazek odkrywają tylko co najmniej dwa rzędy skasowane naraz. */
export const rowsNeeded = (level: number): number => (level < 4 ? 1 : 2);
/** Co tyle klocków na planszę spada kamień. Na pierwszym poziomie nigdy. */
export const stoneEvery = (level: number): number => (level < 2 ? Infinity : Math.max(6, 13 - level));
/** Tyle rzędów gruzu leży na planszy na początku poziomu. */
const rubbleRows = (level: number): number => (level < 3 ? 0 : Math.min(6, level - 1));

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

export function newGame(level = 1, score = 0): Game {
  const [first, next, ...bag] = newBag();
  const game: Game = {
    board: startingBoard(level),
    piece: null,
    next: first!,
    bag: [next!, ...bag],
    fullRows: [],
    score,
    level,
    uncovered: 0,
    pieceNumber: 0,
    stone: null,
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

  const fullRows = findFullRows(board);
  const settled = { ...game, board, piece: null, fullRows };
  return fullRows.length ? settled : nextTurn(settled);
}

/** Usuwa pełne rzędy, dolicza punkty, odkrywa tyle samo rzędów obrazka i wyciąga kolejny klocek. */
export function clearRows(game: Game): Game {
  const { level } = game;
  const count = game.fullRows.length;
  const kept = game.board.filter((_, y) => !game.fullRows.includes(y));
  const uncovered = Math.min(ROWS, game.uncovered + (count >= rowsNeeded(level) ? count : 0));
  const cleared = {
    ...game,
    board: [...Array.from({ length: count }, emptyRow), ...kept],
    fullRows: [],
    uncovered,
    score: game.score + LINE_POINTS[count]! * level,
  };
  return isPictureDone(cleared) ? { ...cleared, score: cleared.score + PICTURE_POINTS * level } : nextTurn(cleared);
}

/** Cały obrazek widać, więc poziom jest skończony. */
export const isPictureDone = (game: Game): boolean => game.uncovered === ROWS;

/** Czas spadania o jedno pole. */
export function fallTime(level: number): number {
  return Math.max(90, 800 * 0.84 ** (level - 1));
}

/** Przed kolejnym klockiem co jakiś czas spada kamień. */
function nextTurn(game: Game): Game {
  const { pieceNumber } = game;
  const isDue = pieceNumber % stoneEvery(game.level) === 0 && game.stone?.before !== pieceNumber;
  const dropped = isDue ? dropStone(game) : game;
  return dropped.fullRows.length ? dropped : dealPiece(dropped);
}

/** Kładzie kamień na szczycie losowej kolumny. Może przy tym dopełnić rząd. */
function dropStone(game: Game): Game {
  const places = Array.from({ length: COLUMNS }, (_, x) => {
    const top = game.board.findIndex((row) => row[x]);
    return { x, y: (top < 0 ? ROWS : top) - 1 };
  }).filter(({ y }) => y >= STONE_TOP);
  const place = places[Math.floor(Math.random() * places.length)];
  if (!place) return game;
  const board = game.board.map((row, y) => (y === place.y ? row.map((block, x) => (x === place.x ? 'stone' : block)) : row));
  return { ...game, board, stone: { ...place, before: game.pieceNumber }, fullRows: findFullRows(board) };
}

/** Pusta plansza albo gruz na dole. Każde dwa rzędy mają wspólną lukę, więc można je skasować razem. */
function startingBoard(level: number): Game['board'] {
  const rubble = rubbleRows(level);
  const gaps = Array.from({ length: Math.ceil(rubble / 2) }, () => Math.floor(Math.random() * (COLUMNS - 1)));
  return Array.from({ length: ROWS }, (_, y) => {
    const fromBottom = ROWS - 1 - y;
    if (fromBottom >= rubble) return emptyRow();
    const gap = gaps[Math.floor(fromBottom / 2)]!;
    return Array.from({ length: COLUMNS }, (_, x) => (x === gap || x === gap + 1 ? null : 'stone'));
  });
}

const findFullRows = (board: Game['board']): number[] => board.flatMap((row, y) => (row.every(Boolean) ? [y] : []));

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
