import type { Level } from './classes';

/**
 * Układa przebieg nowych tras. Z losowo sklejonych kratek powstaje obrys, który zaokrągla się i wygina.
 * Zostają tylko trasy z nawrotem i z prostą na start, na których drogi nie wchodzą na siebie. Ten sam numer daje zawsze tę samą trasę.
 */

export type Point = [number, number];
type Random = () => number;

export interface Shape {
  points: Point[];
  width: number;
  height: number;
}

/** Jak kręta i ciasna ma być trasa. */
interface Plan {
  /** Liczba kratek, z których powstaje obrys, i ile mieści się ich w rzędzie i w kolumnie. */
  cells: number;
  across: number;
  down: number;
  /** Odległość między sąsiednimi odcinkami drogi. */
  gap: [number, number];
  /** Zwykły i najmniejszy promień zakrętów przed wygięciem i najmniejszy po nim. */
  radius: number;
  tightest: number;
  bentTightest: number;
  /** Jak mocno i jak długimi falami wygina się cały kształt. */
  bend: number;
  waves: [number, number];
  /** Najmniejsza odległość między środkami dróg. */
  apart: number;
  length: [number, number];
}

/** Miejsce od środka drogi do brzegu mapy i największa mapa, jaką da się namalować na telefonie. */
const MARGIN = 130;
const MAX_WIDTH = 1358;
const MAX_HEIGHT = 1787;
/** Co tyle leżą punkty gotowej trasy. */
const STEP = 50;
/** Z tylu udanych kształtów wybierany jest najładniejszy. */
const CHOICES = 3;
/** Bok kwadratu, na którego przekątnych krzyżują się drogi, i okolica przecięcia, w której mogą być blisko siebie. */
const CROSSING = 245;
const CROSSING_REACH = 215;

const PLANS: Record<Level, Plan> = {
  1: { cells: 4, across: 3, down: 4, gap: [205, 235], radius: 105, tightest: 80, bentTightest: 64, bend: 32, waves: [560, 900], apart: 132, length: [2000, 4000] },
  2: { cells: 5, across: 3, down: 4, gap: [188, 220], radius: 100, tightest: 76, bentTightest: 62, bend: 34, waves: [500, 800], apart: 132, length: [2600, 4300] },
  3: { cells: 6, across: 3, down: 5, gap: [172, 200], radius: 90, tightest: 70, bentTightest: 60, bend: 30, waves: [450, 650], apart: 128, length: [3000, 4800] },
  4: { cells: 7, across: 4, down: 5, gap: [160, 178], radius: 80, tightest: 66, bentTightest: 57, bend: 25, waves: [400, 560], apart: 125, length: [3000, 5200] },
  5: { cells: 8, across: 4, down: 5, gap: [160, 176], radius: 78, tightest: 66, bentTightest: 54, bend: 22, waves: [400, 600], apart: 123, length: [3300, 5900] },
};

function randomOf(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: Random, from: number, to: number): number => from + random() * (to - from);
const turnOf = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

function planFor(level: Level, wider: number): Plan {
  const plan = PLANS[level];
  // Szeroka droga potrzebuje więcej miejsca i mniej zakrętów, a bardzo wąska mieści ich więcej.
  if (wider > 14) return { ...plan, cells: Math.min(5, plan.cells), across: 3, down: 4, gap: [165 + wider * 2, 185 + wider * 2], radius: 112, tightest: 84, bentTightest: wider + 46, bend: 30, waves: [600, 900], apart: 130, length: [2300, 5600] };
  if (wider < 0) return { ...plan, gap: [plan.gap[0] - 6, plan.gap[1] - 6], radius: plan.radius - 8, tightest: plan.tightest - 8, bentTightest: plan.bentTightest - 8 };
  return plan;
}

/** Obrys trasy: narożniki, a na niektórych trasach także środek przecięcia dróg. */
interface Outline {
  corners: Point[];
  crossing?: Point;
}

/** Nowa trasa. `wider` to szerokość drogi jak w tracks.ts, a `isCrossed` dodaje jedno przecięcie dróg. */
export function makeShape(seed: number, level: Level, wider: number, isCrossed = false): Shape {
  const random = randomOf(seed * 7919 + 13);
  const plan = planFor(level, wider);
  let best: { shape: Shape; score: number } | undefined;
  for (let attempt = 0, found = 0; found < CHOICES && (attempt < 4000 || !best); attempt++) {
    const outline = layOut(plan, random, isCrossed);
    const line = outline && roundOff(outline, plan, wider);
    const made = line && bendLine(line, outline.crossing, plan, wider, random);
    if (!made) continue;
    found++;
    if (!best || made.score > best.score) best = made;
  }
  return best!.shape;
}

/** Narożniki obrysu wokół losowo połączonych kratek. */
function layOut({ cells, across, down, gap }: Plan, random: Random, isCrossed: boolean): Outline | null {
  const key = (x: number, y: number) => y * 100 + x;
  const taken = [[Math.floor(random() * across), Math.floor(random() * down)] as Point];
  const isTaken = new Set([key(...taken[0]!)]);
  const joined = new Set<string>();
  while (taken.length < cells) {
    const [x, y] = taken[Math.floor(random() * taken.length)]!;
    const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[Math.floor(random() * 4)]!;
    const [nx, ny] = [x + dx, y + dy];
    if (nx < 0 || ny < 0 || nx >= across || ny >= down || isTaken.has(key(nx, ny))) continue;
    isTaken.add(key(nx, ny));
    taken.push([nx, ny]);
    joined.add(`${key(x, y)}-${key(nx, ny)}`).add(`${key(nx, ny)}-${key(x, y)}`);
  }

  // Każda kratka to kwadrat z dróg po bokach. Między połączonymi kratkami zamiast boków są dwa łączniki.
  const next = new Map<number, number[]>();
  const link = (ax: number, ay: number, bx: number, by: number) => {
    const [a, b] = [key(ax, ay), key(bx, by)];
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  };
  for (const [cx, cy] of taken) {
    const [x, y] = [2 * cx, 2 * cy];
    const isJoined = (dx: number, dy: number) => joined.has(`${key(cx, cy)}-${key(cx + dx, cy + dy)}`);
    if (isJoined(1, 0)) {
      link(x + 1, y, x + 2, y);
      link(x + 1, y + 1, x + 2, y + 1);
    } else link(x + 1, y, x + 1, y + 1);
    if (isJoined(0, 1)) {
      link(x, y + 1, x, y + 2);
      link(x + 1, y + 1, x + 1, y + 2);
    } else link(x, y + 1, x + 1, y + 1);
    if (!isJoined(-1, 0)) link(x, y, x, y + 1);
    if (!isJoined(0, -1)) link(x, y, x + 1, y);
  }
  const start = Math.min(...next.keys());
  let path = [start];
  for (let previous = -1, current = start; ; ) {
    const following = next.get(current)!.find((other) => other !== previous)!;
    if (following === start) break;
    path.push(following);
    [previous, current] = [current, following];
  }

  // Przecięcie powstaje z dwóch równoległych odcinków, które zamieniają się końcami.
  let square: number | undefined;
  if (isCrossed) {
    const count = path.length;
    const pairs = path.flatMap((a, i) => {
      const b = path[(i + 1) % count]!;
      const across = Math.abs(a - b) === 1 ? 100 : 1;
      const j = path.indexOf(b + across);
      return j > i + 7 && i + count - j > 7 && path[(j + 1) % count] === a + across ? [[i, j, Math.min(a, b)] as const] : [];
    });
    if (!pairs.length) return null;
    const [i, j, corner] = pairs[Math.floor(random() * pairs.length)]!;
    path = [...path.slice(0, i + 1), ...path.slice(i + 1, j + 1).reverse(), ...path.slice(j + 1)];
    square = corner;
  }

  const places = (count: number, wide: number) => {
    const list = [0];
    for (let i = 0; i < count; i++) list.push(list[i]! + (i === wide ? CROSSING : between(random, ...gap)));
    return list;
  };
  const [column, row] = square === undefined ? [-1, -1] : [square % 100, Math.floor(square / 100)];
  const [columns, rows] = [places(2 * across, column), places(2 * down, row)];
  const corners = path.filter((at, i) => {
    const [before, after] = [path[(i || path.length) - 1]!, path[(i + 1) % path.length]!];
    return at - before !== after - at;
  });
  const points = corners.map((at): Point => [columns[at % 100]! + between(random, -7, 7), rows[Math.floor(at / 100)]! + between(random, -7, 7)]);
  if (random() < 0.5) points.reverse();
  return { corners: points, crossing: square === undefined ? undefined : [columns[column]! + CROSSING / 2, rows[row]! + CROSSING / 2] };
}

/** Zaokrągla narożniki, jak najłagodniej się da. Oddaje gęstą linię albo nic, gdy kształt się nie nadaje. */
function roundOff({ corners, crossing }: Outline, { radius, tightest, length: [shortest, longest] }: Plan, wider: number): Point[] | null {
  const count = corners.length;
  const at = (i: number) => corners[(i + count) % count]!;
  const size = (axis: 0 | 1) => Math.max(...corners.map((point) => point[axis])) - Math.min(...corners.map((point) => point[axis])) + 2 * (MARGIN + wider);
  if (size(0) > MAX_WIDTH || size(1) > MAX_HEIGHT) return null;
  const bends = corners.map(([x, y], i) => {
    const [[px, py], [nx, ny]] = [at(i - 1), at(i + 1)];
    const angle = Math.atan2(y - py, x - px);
    const turn = turnOf(Math.atan2(ny - y, nx - x) - angle);
    return { x, y, angle, turn: Math.abs(turn) < 0.02 ? 0.02 : turn, before: Math.hypot(x - px, y - py), after: Math.hypot(nx - x, ny - y) };
  });
  const wanted = bends.map(({ turn }) => radius * Math.tan(Math.abs(turn) / 2));
  const cuts = bends.map(({ before, after }, i) => Math.min(wanted[i]!, before / 2, after / 2));
  // Wolne miejsce oddają zakręty, które go nie potrzebują.
  for (let round = 0; round < 3; round++) {
    bends.forEach(({ before, after }, i) => {
      cuts[i] = Math.max(cuts[i]!, Math.min(wanted[i]!, before - cuts[(i + count - 1) % count]!, after - cuts[(i + 1) % count]!));
    });
  }

  const line: Point[] = [];
  let length = 0;
  let longestStraight = 0;
  const pieces: { turn: number; straight: number }[] = [];
  for (const [i, { x, y, angle, turn, after }] of bends.entries()) {
    const cut = cuts[i]!;
    const bend = cut / Math.tan(Math.abs(turn) / 2);
    if (Math.abs(turn) > (crossing ? 2.45 : 1.95) || (Math.abs(turn) > 0.3 && bend < (crossing ? Math.min(tightest, 62) : tightest))) return null;
    const side = Math.sign(turn);
    const [startX, startY] = [x - cut * Math.cos(angle), y - cut * Math.sin(angle)];
    const [centerX, centerY] = [startX - side * bend * Math.sin(angle), startY + side * bend * Math.cos(angle)];
    const steps = Math.max(1, Math.round((Math.abs(turn) * bend) / 10));
    for (let step = 0; step < steps; step++) {
      const heading = angle + (turn * step) / steps;
      line.push([centerX + side * bend * Math.sin(heading), centerY - side * bend * Math.cos(heading)]);
    }
    const end = angle + turn;
    const [endX, endY] = [centerX + side * bend * Math.sin(end), centerY - side * bend * Math.cos(end)];
    const straight = Math.max(0, after - cut - cuts[(i + 1) % count]!);
    const parts = Math.round(straight / 10);
    for (let part = 0; part < parts; part++) line.push([endX + (Math.cos(end) * straight * part) / parts, endY + (Math.sin(end) * straight * part) / parts]);
    length += Math.abs(turn) * bend + straight;
    longestStraight = Math.max(longestStraight, straight);
    pieces.push({ turn, straight });
  }
  if (length < shortest || length > longest || longestStraight < 150) return null;

  // Nawrót: zakręty w tę samą stronę, prawie bez prostej między nimi, które razem zawracają.
  let turned = 0;
  const hasHairpin = [...pieces, ...pieces].some(({ turn, straight }) => {
    turned = Math.sign(turned) === Math.sign(turn) ? turned + turn : turn;
    const isDone = Math.abs(turned) > 2.7;
    if (straight > 90) turned = 0;
    return isDone;
  });
  return hasHairpin ? line : null;
}

/** Wygina całą trasę łagodnymi falami, ustawia start na najprostszym odcinku i sprawdza odstępy między drogami. */
function bendLine(line: Point[], crossing: Point | undefined, { bend, waves, bentTightest, apart }: Plan, wider: number, random: Random): { shape: Shape; score: number } | null {
  let best: { shape: Shape; score: number } | null = null;
  const count = line.length;
  for (let attempt = 0; attempt < 8; attempt++) {
    const [waveX, waveY] = [(2 * Math.PI) / between(random, ...waves), (2 * Math.PI) / between(random, ...waves)];
    const [startX, startY] = [random() * 2 * Math.PI, random() * 2 * Math.PI];
    const move = ([x, y]: Point): Point => [x + bend * Math.sin(y * waveX + startX), y + bend * Math.sin(x * waveY + startY)];
    const bent = line.map(move);
    const edge = MARGIN + wider;
    const [left, top] = [Math.min(...bent.map(([x]) => x)) - edge, Math.min(...bent.map(([, y]) => y)) - edge];
    const points = bent.map(([x, y]): Point => [x - left, y - top]);
    const [width, height] = [Math.ceil(Math.max(...points.map(([x]) => x)) + edge), Math.ceil(Math.max(...points.map(([, y]) => y)) + edge)];
    if (width > MAX_WIDTH || height > MAX_HEIGHT) continue;

    const at = (i: number) => points[(i + count) % count]!;
    const steps = points.map(([x, y], i) => Math.hypot(at(i + 1)[0] - x, at(i + 1)[1] - y));
    const turns = points.map(([x, y], i) => {
      const [[px, py], [nx, ny]] = [at(i - 1), at(i + 1)];
      return turnOf(Math.atan2(ny - y, nx - x) - Math.atan2(y - py, x - px));
    });
    const spacing = steps.reduce((sum, step) => sum + step) / count;
    const curves = turns.map((_, i) => {
      let sum = 0;
      for (let away = -2; away <= 2; away++) sum += turns[(i + away + count) % count]!;
      return Math.abs(sum) / (5 * spacing);
    });
    if (Math.max(...curves) > 1 / (crossing ? Math.min(bentTightest, 52) : bentTightest)) continue;
    const [centerX, centerY] = crossing ? move(crossing) : [Infinity, Infinity];
    const isNearCrossing = ([x, y]: Point, reach: number) => Math.hypot(x - centerX + left, y - centerY + top) < reach;
    if (isTooClose(points, apart + 2 * wider, Math.round(300 / spacing), (point) => isNearCrossing(point, CROSSING_REACH))) continue;

    // Im mniej skręca okolica startu, tym lepiej. Liczy się też, ile jest prostych na całej trasie.
    let [start, startTurn] = [0, Infinity];
    const [behind, ahead] = [Math.round(100 / spacing), Math.round(60 / spacing)];
    for (let i = 0; i < count; i++) {
      if (isNearCrossing(points[i]!, 260)) continue;
      let sum = curves[i]! * 60;
      for (let away = -behind; away < ahead; away++) sum += Math.abs(turns[(i + away + count) % count]!);
      if (sum < startTurn) [start, startTurn] = [i, sum];
    }
    if (startTurn > 0.7) continue;
    const score = curves.filter((curve) => curve < 1 / 350).length / count - startTurn * 0.6;
    if (!best || score > best.score) best = { shape: { points: thinOut([...points.slice(start), ...points.slice(0, start)]), width, height }, score };
  }
  return best;
}

function isTooClose(points: Point[], limit: number, near: number, isExempt: (point: Point) => boolean): boolean {
  const count = points.length;
  for (let i = 0; i < count; i += 3) {
    const [x, y] = points[i]!;
    for (let j = i + near; j < Math.min(count, count + i - near); j += 2) {
      const [dx, dy] = [points[j]![0] - x, points[j]![1] - y];
      if (dx * dx + dy * dy < limit * limit && !(isExempt(points[i]!) && isExempt(points[j]!))) return true;
    }
  }
  return false;
}

/** Zostawia punkty w równych odstępach, bo między nimi i tak biegnie gładka krzywa. */
function thinOut(points: Point[]): Point[] {
  const count = points.length;
  const lengths = [0];
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % count]!;
    lengths.push(lengths[i]! + Math.hypot(nx - x, ny - y));
  });
  const whole = lengths[count]!;
  const wanted = Math.round(whole / STEP);
  let j = 0;
  return Array.from({ length: wanted }, (_, i): Point => {
    const at = (whole * i) / wanted;
    while (lengths[j + 1]! < at) j++;
    const part = (at - lengths[j]!) / (lengths[j + 1]! - lengths[j]!);
    const [[x, y], [nx, ny]] = [points[j]!, points[(j + 1) % count]!];
    return [Math.round(x + (nx - x) * part), Math.round(y + (ny - y) * part)];
  });
}
