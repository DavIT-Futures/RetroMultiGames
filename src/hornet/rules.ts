import { edgeHeight, lapOf, levelOf, type BossKind, type FoeKind } from './levels.ts';
import { baseOf, firepower, forceOf, mostOf, noPowers, shapeOf, slotsOf, tempoOf, type Powers, type Upgrade } from './weapons.ts';

/** Zasady Nova Hornet: lot, strzały, wrogowie, ulepszenia i bossowie. Stan zmienia się w miejscu, a `events` mówi ekranowi, co się stało. */

/** Wysokość świata jest stała, a szerokość zależy od ekranu (`game.width`). */
export const HEIGHT = 1080;
/** Prędkość przewijania terenu. */
export const SCROLL = 150;
/** Trafić można tylko w środek statku, żeby pociski ocierające się o skrzydła nie złościły. */
const SHIP_CORE = 15;
const SHIP_BODY = 30;
const MAX_LIVES = 6;
/** Tyle sekund nietykalności po stracie statku i po trafieniu w tarczę. */
const SAFE = { start: 2, born: 2.8, shield: 1.1 };
const REBIRTH = 1.3;
/** Dodatkowy statek za tyle punktów, a każdy następny za coraz więcej. */
export const EXTRA_LIFE = 40000;

export type ShotKind = 'gun' | 'side' | 'homing' | 'plasma' | 'drone' | 'wave' | 'bomb' | 'saw' | 'flame' | 'flak' | 'star';
/** Bronie, które strzelają w swoim rytmie. */
type Timer = 'gun' | 'side' | 'homing' | 'plasma' | 'drones' | 'laser' | 'wave' | 'zap' | 'bombs' | 'saws' | 'flame' | 'flak' | 'nova' | 'hole';
export interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  /** Plazma przebija wrogów, ale każdego rani tylko raz. Zatrzymuje ją dopiero boss. */
  hit?: Set<number>;
  age: number;
}

export interface Foe {
  id: number;
  kind: FoeKind;
  x: number;
  y: number;
  /** Wysokość, na której przyleciał. */
  home: number;
  vx: number;
  vy: number;
  hp: number;
  /** Ile sekund jest w grze. */
  age: number;
  /** Ile sekund do następnego strzału. */
  reload: number;
  group: number;
  /** Chwila od ostatniego trafienia, do błysku. */
  hurt: number;
  onCeiling: boolean;
  /** Opancerzony wróg z dalszych serii: wytrzymalszy, większy i wart więcej punktów. */
  isElite: boolean;
}

export type BulletKind = 'orb' | 'bolt' | 'fire';
export interface Bullet {
  kind: BulletKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface BossPart {
  x: number;
  y: number;
  r: number;
  /** Jaką część obrażeń przepuszcza: 1 to słaby punkt, a 0 pancerz. */
  soft: number;
}

export interface Boss {
  kind: BossKind;
  x: number;
  y: number;
  hp: number;
  full: number;
  age: number;
  reload: number;
  /** Licznik salw, od którego zależy następny atak. */
  volley: number;
  hurt: number;
  /** Promień Wszechoka: najpierw celuje, potem strzela. */
  beam: { y: number; age: number } | null;
}

export type GameEvent =
  | { type: 'boom'; x: number; y: number; size: number; points: number; kind: FoeKind | 'boss' }
  | { type: 'hit' | 'clink'; x: number; y: number }
  | { type: 'shot'; kind: ShotKind | 'laser' | 'nova' | 'hole' }
  | { type: 'zap'; points: { x: number; y: number }[] }
  | { type: 'blast'; x: number; y: number; size: number }
  | { type: 'series'; series: number }
  | { type: 'capsule'; x: number; y: number }
  | { type: 'upgrade'; upgrade: Upgrade; series: number }
  | { type: 'shield' | 'lost'; x: number; y: number }
  | { type: 'warning' | 'bossDown' | 'life' | 'beam' | 'denied' | 'born' };

export interface Game {
  level: number;
  score: number;
  lives: number;
  width: number;
  /** Sekundy od początku poziomu. Podczas walki z bossem stoją. */
  time: number;
  /** Ile trasy już minęło. */
  distance: number;
  wave: number;
  ship: { x: number; y: number; toX: number; toY: number; safe: number; /** Ile sekund do nowego statku, a 0, gdy leci. */ gone: number };
  /** Podświetlone pole paska, a -1, gdy żadne. */
  cursor: number;
  /** Numer serii broni na pasku. Gdy wszystko w niej jest kupione, zaczyna się następna. */
  series: number;
  /** Stopnie wszystkich broni, ze wszystkich serii razem. */
  powers: Powers;
  reload: Record<Timer, number>;
  /** Ile sekund jeszcze świeci laser. */
  laser: number;
  /** Rozchodzące się kręgi, które niszczą pociski. */
  novas: { x: number; y: number; age: number; damage: number; hit: Set<number> }[];
  /** Wiry, które wciągają wrogów i pociski. */
  holes: { x: number; y: number; age: number; damage: number; radius: number }[];
  shots: Shot[];
  foes: Foe[];
  bullets: Bullet[];
  capsules: { x: number; y: number; age: number }[];
  /** Ilu wrogów zostało z każdej grupy i czy za całą zestrzeloną grupę jest kapsuła. Gdy któryś ucieknie, kapsuła przepada. */
  groups: Map<number, { left: number; hasCapsule: boolean }>;
  boss: Boss | null;
  /** Sekundy od pokonania bossa, a null, gdy jeszcze walczy. */
  won: number | null;
  nextId: number;
  nextLife: number;
  events: GameEvent[];
}

export interface FoeStats {
  radius: number;
  hp: number;
  points: number;
}
export const FOES: Record<FoeKind, FoeStats> = {
  scout: { radius: 32, hp: 1, points: 100 },
  dart: { radius: 28, hp: 2, points: 150 },
  spinner: { radius: 34, hp: 3, points: 200 },
  mine: { radius: 36, hp: 4, points: 150 },
  turret: { radius: 36, hp: 5, points: 250 },
  gunship: { radius: 66, hp: 30, points: 1000 },
  rock: { radius: 60, hp: 7, points: 150 },
  pebble: { radius: 30, hp: 2, points: 80 },
  seeker: { radius: 28, hp: 2, points: 200 },
  pod: { radius: 38, hp: 3, points: 200 },
};
const BOSS_HP: Record<BossKind, number> = { crab: 420, wyrm: 600, gate: 850, beast: 1150, eye: 1250 };
const BOSS_POINTS = 5000;
/** Tyle sekund boss wlatuje na ekran i nie da się go zranić. */
export const BOSS_ENTRY = 3;
/** Tyle sekund wybucha, zanim poziom się skończy. */
export const BOSS_FALL = 3.2;

export type Carried = Pick<Game, 'score' | 'lives' | 'powers' | 'series' | 'cursor' | 'nextLife'>;
/** Tyle ulepszeń za każdy pominięty poziom dostaje, kto zaczyna od dalszego. */
const GIFTS = 6;
/** W tej kolejności dostaje je z każdej serii: najpierw broń, potem silnik. */
const GIFT_ORDER = [1, 2, 3, 0, 4];

export function newGame(level: number, width: number, carried?: Carried): Game {
  const game: Game = {
    level, score: 0, lives: 3, width, series: 1, powers: noPowers(), cursor: -1, nextLife: EXTRA_LIFE, ...carried,
    time: 0, distance: 0, wave: 0,
    ship: { x: -80, y: HEIGHT / 2, toX: 190, toY: HEIGHT / 2, safe: SAFE.start, gone: 0 },
    reload: { gun: 0.5, side: 0.5, homing: 0.5, plasma: 0.5, drones: 0.5, laser: 1, wave: 0.7, zap: 0.8, bombs: 0.6, saws: 0.9, flame: 0.5, flak: 0.8, nova: 2, hole: 3 },
    laser: 0, novas: [], holes: [],
    shots: [], foes: [], bullets: [], capsules: [], groups: new Map(), boss: null, won: null, nextId: 1, events: [],
  };
  // Kto zaczyna od dalszego poziomu, dostaje broń, którą po drodze i tak by zebrał.
  if (!carried) for (let i = 0; i < (level - 1) * GIFTS; i++) addGift(game, i);
  return game;
}

function addGift(game: Game, turn: number): void {
  const slots = slotsOf(game.series);
  for (let i = 0; i < GIFT_ORDER.length; i++) {
    const name = slots[GIFT_ORDER[(turn + i) % GIFT_ORDER.length]!]!;
    if (isFull(game, name)) continue;
    game.powers[name]++;
    break;
  }
  if (isSeriesDone(game)) game.series++;
}

export const isOver = ({ lives, ship }: Game): boolean => lives <= 0 && ship.gone <= 0;
export const isCleared = ({ won, ship }: Game): boolean => won !== null && won > BOSS_FALL && ship.gone <= 0;

/** Wysokość podłoża i sufitu w danym miejscu ekranu. */
export function gapAt(game: Game, x: number): { top: number; bottom: number } {
  const { floor, ceiling } = levelOf(game.level);
  const at = game.distance + x;
  return { top: ceiling ? edgeHeight(ceiling, at, true) : 0, bottom: HEIGHT - (floor ? edgeHeight(floor, at, false) : 0) };
}

/** Im dalszy poziom i seria broni, tym częstsze strzały wrogów. */
const pressure = ({ level, series }: Game): number => Math.min(2.6, 1 + ((level - 1) % 5) * 0.12 + lapOf(level) * 0.3 + (series - 1) * 0.1);
/** Pociski też przyspieszają, ale tylko tak, żeby dało się uskoczyć. */
const haste = (game: Game): number => Math.min(1.65, pressure(game));
/** Ile razy wytrzymalsi są wrogowie. Nadążają za bronią gracza, ale nie do końca, więc każde ulepszenie i tak pomaga. */
export const toughness = ({ level, powers }: Game, part: number): number => Math.max(1, firepower(powers)) ** part * (1 + lapOf(level) * 0.35);
/** Duzi wrogowie nadążają prawie całkiem, a mali słabiej, bo mają ginąć szybko. */
const KEEPS_UP = { small: 0.55, large: 0.85, boss: 0.92 };
/** Od trzeciej serii strzelają po kilka pocisków obok siebie. */
const extraBullets = ({ series }: Game): number => Math.min(2, Math.floor((series - 1) / 2));

export function moveTo(game: Game, x: number, y: number): void {
  game.ship.toX = Math.max(70, Math.min(game.width - 110, x));
  game.ship.toY = Math.max(40, Math.min(HEIGHT - 40, y));
}

/** Podświetlone ulepszenie, a null, gdy pasek jest pusty. */
export const offered = ({ cursor, series }: Game): Upgrade | null => slotsOf(series)[cursor] ?? null;
/** Ile stopni z obecnej serii jest już kupionych. */
export const stepsOf = ({ series, powers }: Game, name: Upgrade): number => Math.max(0, powers[name] - baseOf(series, name));
export const isFull = (game: Game, name: Upgrade): boolean => stepsOf(game, name) >= mostOf(game.series, name);
/** Tarcza się zużywa, więc do skończenia serii nie jest potrzebna. */
const isSeriesDone = (game: Game): boolean => slotsOf(game.series).every((name) => name === 'shield' || isFull(game, name));

/** Następne pole paska, które da się jeszcze kupić. */
function advance(game: Game): void {
  const slots = slotsOf(game.series);
  for (let i = 1; i <= slots.length; i++) {
    const next = (Math.max(-1, game.cursor) + i) % slots.length;
    if (isFull(game, slots[next]!)) continue;
    game.cursor = next;
    return;
  }
}

/** Kupuje podświetlone ulepszenie i gasi pasek. Ostatnie w serii otwiera następną serię. */
export function buy(game: Game): boolean {
  const upgrade = offered(game);
  if (!upgrade || game.ship.gone > 0 || isFull(game, upgrade)) {
    game.events.push({ type: 'denied' });
    return false;
  }
  game.powers[upgrade]++;
  game.cursor = -1;
  game.events.push({ type: 'upgrade', upgrade, series: game.series });
  if (isSeriesDone(game)) {
    game.series++;
    game.events.push({ type: 'series', series: game.series });
  }
  return true;
}

/** Posuwa grę o podany czas w sekundach. */
export function tick(game: Game, seconds: number, random: () => number = Math.random): void {
  game.distance += SCROLL * seconds;
  moveShip(game, seconds);
  fire(game, seconds, random);
  sendWaves(game, seconds, random);
  moveShots(game, seconds, random);
  burn(game, seconds, random);
  for (const foe of game.foes) moveFoe(game, foe, seconds, random);
  if (game.boss) moveBoss(game, game.boss, seconds, random);
  moveBullets(game, seconds);
  meetShots(game, random);
  meetShip(game, random);
  removeGone(game);
  moveCapsules(game, seconds);
  if (game.score >= game.nextLife) {
    game.nextLife += EXTRA_LIFE + game.nextLife / 2;
    if (game.lives < MAX_LIVES) {
      game.lives++;
      game.events.push({ type: 'life' });
    }
  }
}

function moveShip(game: Game, seconds: number): void {
  const { ship, powers } = game;
  ship.safe = Math.max(0, ship.safe - seconds);
  if (ship.gone > 0) {
    ship.gone = Math.max(0, ship.gone - seconds);
    if (ship.gone || game.lives <= 0) return;
    Object.assign(ship, { x: -80, y: HEIGHT / 2, toX: 190, toY: HEIGHT / 2, safe: SAFE.born });
    game.events.push({ type: 'born' });
  }
  const way = (680 + powers.speed * 230) * seconds;
  const [dx, dy] = [ship.toX - ship.x, ship.toY - ship.y];
  const far = Math.hypot(dx, dy);
  const part = far > way ? way / far : 1;
  ship.x += dx * part;
  ship.y += dy * part;
  // Teren nie niszczy statku, tylko go odpycha.
  const { top, bottom } = gapAt(game, ship.x);
  ship.y = Math.max(top + 34, Math.min(bottom - 34, ship.y));
}

/** Miejsca dronów: krążą nad statkiem i pod nim. */
export function dronePlaces({ ship, powers, distance }: Game): { x: number; y: number }[] {
  const count = shapeOf(powers, 'drones') * 2;
  return Array.from({ length: count }, (_, i) => {
    const turn = distance / 70 + (i / count) * 2 * Math.PI;
    return { x: ship.x - 14 + Math.cos(turn) * 40, y: ship.y + Math.sin(turn) * 92 };
  });
}

const PIERCING: readonly ShotKind[] = ['plasma', 'wave', 'saw', 'flame'];

function fire(game: Game, seconds: number, random: () => number): void {
  const { ship, powers, reload, shots } = game;
  const quick = seconds * tempoOf(powers);
  for (const kind of Object.keys(reload) as Timer[]) reload[kind] -= quick;
  game.laser = Math.max(0, game.laser - seconds);
  if (ship.gone > 0 || game.won !== null) {
    game.laser = 0;
    return;
  }
  const add = (kind: ShotKind, x: number, y: number, vx: number, vy: number, damage: number) =>
    shots.push({ kind, x: ship.x + x, y: ship.y + y, vx, vy, damage, age: 0, ...(PIERCING.includes(kind) && { hit: new Set<number>() }) });
  /** Strzela, gdy broń jest kupiona i naładowana. `shape` to jej stopień, a `force` siła z dalszych serii. */
  const shoot = (timer: Timer, name: Upgrade, kind: Extract<GameEvent, { type: 'shot' }>['kind'], pauses: readonly number[], action: (shape: number, force: number) => void) => {
    if (!powers[name] || reload[timer] > 0) return;
    const shape = shapeOf(powers, name);
    reload[timer] = pauses[Math.min(pauses.length, shape) - 1]!;
    action(shape, forceOf(powers, name));
    game.events.push({ type: 'shot', kind });
  };
  shoot('gun', 'guns', 'gun', [0.135], (shape, force) => {
    for (const y of [[0], [-13, 13], [-24, 0, 24], [-36, -12, 12, 36]][shape - 1]!) add('gun', 62 - Math.abs(y) * 0.5, y, 1500, 0, force);
  });
  shoot('side', 'side', 'side', [0.3], (shape, force) => {
    const [vx, vy] = [900, 620];
    for (const way of [-1, 1]) {
      add('side', 10, way * 22, vx, way * vy, force);
      if (shape > 1) add('side', 0, way * 24, 1080, way * 290, force);
      if (shape > 2) add('side', -40, way * 16, -900, way * 260, force);
    }
  });
  shoot('homing', 'homing', 'homing', [0.95, 0.95, 0.6], (shape, force) => {
    for (const way of shape > 1 ? [-1, 1] : [Math.floor(game.distance / 90) % 2 ? 1 : -1]) add('homing', -6, way * 24, 260, way * 330, 3 * force);
  });
  shoot('plasma', 'plasma', 'plasma', [0.75, 0.55, 0.38], (_shape, force) => add('plasma', 70, 0, 1150, 0, 3 * force));
  shoot('drones', 'drones', 'drone', [0.24], (_shape, force) => {
    for (const { x, y } of dronePlaces(game)) add('drone', x - ship.x + 24, y - ship.y, 1350, 0, 0.85 * force);
  });
  shoot('laser', 'laser', 'laser', [1.9, 1.5], () => {
    game.laser = LASER.time;
  });
  shoot('wave', 'wave', 'wave', [1.15, 0.75], (_shape, force) => add('wave', 50, 0, 620, 0, 3.5 * force));
  shoot('zap', 'zap', 'gun', [0.95, 0.75], (shape, force) => strikeLightning(game, shape > 1 ? 6 : 3, (shape > 1 ? 6.5 : 5) * force, random));
  shoot('bombs', 'bombs', 'bomb', [1.15], (shape, force) => {
    for (const way of shape > 1 ? [-1, 1] : [1]) add('bomb', 20, way * 20, 560, way * 130, 5 * force);
  });
  shoot('saws', 'saws', 'saw', [1.5], (shape, force) => {
    for (const way of shape > 1 ? [-1, 1] : [Math.floor(game.distance / 200) % 2 ? 1 : -1]) add('saw', 30, way * 10, 1250, way * 210, 4 * force);
  });
  shoot('flame', 'flame', 'flame', [0.07, 0.045], (_shape, force) => add('flame', 66, 0, 900, (random() - 0.5) * 330, 0.45 * force));
  shoot('flak', 'flak', 'flak', [1.5, 1.05], (_shape, force) => add('flak', 60, 0, 780, (random() - 0.5) * 300, 2 * force));
  shoot('nova', 'nova', 'nova', [5, 3.4], (_shape, force) => game.novas.push({ x: ship.x, y: ship.y, age: 0, damage: 7 * force, hit: new Set() }));
  shoot('hole', 'hole', 'hole', [6, 4.5], (shape, force) => game.holes.push({ x: ship.x + 60, y: ship.y, age: 0, damage: 7 * force, radius: shape > 1 ? 190 : 150 }));
}

/** Laser świeci tyle sekund, a w tej połowie wysokości pali. */
export const LASER = { time: 0.42, half: [13, 22], damage: 38 };
/** Krąg novy rośnie do tego promienia przez tyle sekund. */
export const NOVA = { reach: 460, time: 0.6 };
/** Wir leci przed statek, a po tylu sekundach znika. */
export const HOLE = { time: 2.8, way: 520 };
/** Promień wybuchu bomby. */
const BLAST = 135;

/** O tyle większy jest opancerzony wróg. */
export const ELITE_SCALE = 1.3;
const radiusOf = ({ kind, isElite }: Foe): number => FOES[kind].radius * (isElite ? ELITE_SCALE : 1);

/** Czy wroga widać na ekranie, czyli czy można go już trafić. */
const isInReach = (game: Game, { x, hp }: Foe): boolean => hp > 0 && x < game.width + 20 && x > -40;

/** Piorun skacze od statku do najbliższego wroga, a od niego do następnych. */
function strikeLightning(game: Game, jumps: number, damage: number, random: () => number): void {
  const { ship } = game;
  const points = [{ x: ship.x + 50, y: ship.y }];
  const struck = new Set<Foe>();
  let isBossStruck = false;
  for (let i = 0; i < jumps; i++) {
    const from = points.at(-1)!;
    let [best, nearest, foeHit] = [null as { x: number; y: number } | null, i ? 380 : 760, null as Foe | null];
    for (const foe of game.foes) {
      const away = Math.hypot(foe.x - from.x, foe.y - from.y);
      if (isInReach(game, foe) && !struck.has(foe) && away < nearest) [best, nearest, foeHit] = [foe, away, foe];
    }
    const core = isBossOpen(game) && !isBossStruck ? bossParts(game, game.boss!)[0]! : null;
    if (core && Math.hypot(core.x - from.x, core.y - from.y) < nearest + 250) [best, foeHit] = [core, null];
    if (!best) break;
    points.push({ x: best.x, y: best.y });
    if (foeHit) {
      struck.add(foeHit);
      hitFoe(game, foeHit, damage, random);
    } else {
      isBossStruck = true;
      hitBoss(game, damage * core!.soft, random);
    }
  }
  if (points.length > 1) game.events.push({ type: 'zap', points });
}

/** Rani wszystko w kole: wybuch bomby, krąg novy albo wir. */
function hitAround(game: Game, x: number, y: number, radius: number, damage: number, random: () => number, hit?: Set<number>): void {
  for (const foe of [...game.foes]) {
    if (!isInReach(game, foe) || hit?.has(foe.id) || Math.hypot(foe.x - x, foe.y - y) > radius + radiusOf(foe)) continue;
    hit?.add(foe.id);
    hitFoe(game, foe, damage, random);
  }
  if (!isBossOpen(game) || hit?.has(-1)) return;
  const touched = bossParts(game, game.boss!).filter((part) => Math.hypot(part.x - x, part.y - y) < part.r + radius);
  if (!touched.length) return;
  hit?.add(-1);
  hitBoss(game, damage * Math.max(...touched.map(({ soft }) => soft)), random);
}

/** Bronie, które palą bez pocisków: laser, nova i wir. */
function burn(game: Game, seconds: number, random: () => number): void {
  const { ship, powers } = game;
  if (game.laser > 0) {
    const half = LASER.half[shapeOf(powers, 'laser') - 1] ?? 0;
    const damage = LASER.damage * forceOf(powers, 'laser') * (half > 15 ? 1.3 : 1) * seconds;
    for (const foe of [...game.foes]) {
      if (isInReach(game, foe) && foe.x > ship.x && Math.abs(foe.y - ship.y) < half + radiusOf(foe)) hitFoe(game, foe, damage, random);
    }
    if (isBossOpen(game)) {
      const touched = bossParts(game, game.boss!).filter((part) => part.x > ship.x && Math.abs(part.y - ship.y) < half + part.r);
      if (touched.length) hitBoss(game, damage * Math.max(...touched.map(({ soft }) => soft)), random);
    }
  }
  for (const nova of game.novas) {
    nova.age += seconds;
    const radius = NOVA.reach * Math.min(1, nova.age / NOVA.time);
    hitAround(game, nova.x, nova.y, radius, nova.damage, random, nova.hit);
    game.bullets = game.bullets.filter(({ x, y }) => Math.hypot(x - nova.x, y - nova.y) > radius);
  }
  game.novas = game.novas.filter(({ age }) => age < NOVA.time);
  for (const hole of game.holes) {
    hole.age += seconds;
    hole.x += (HOLE.way / 0.9) * Math.max(0, 1 - hole.age / 1.8) * seconds;
    hitAround(game, hole.x, hole.y, hole.radius, hole.damage * seconds, random);
    for (const foe of game.foes) {
      const away = Math.hypot(hole.x - foe.x, hole.y - foe.y);
      if (foe.kind === 'turret' || foe.kind === 'gunship' || away > hole.radius * 2.2 || away < 12) continue;
      const pull = 190 * seconds;
      foe.x += ((hole.x - foe.x) / away) * pull;
      foe.y += ((hole.y - foe.y) / away) * pull;
      // Większość wrogów lata wokół swojej wysokości, więc ona też się przesuwa.
      foe.home += ((hole.y - foe.y) / away) * pull;
    }
    game.bullets = game.bullets.filter(({ x, y }) => Math.hypot(x - hole.x, y - hole.y) > hole.radius * 0.75);
  }
  game.holes = game.holes.filter(({ age }) => age < HOLE.time);
}

/** Wypuszcza następne fale, a na końcu poziomu bossa. */
function sendWaves(game: Game, seconds: number, random: () => number): void {
  const level = levelOf(game.level);
  if (game.boss || game.won !== null) return;
  game.time += seconds;
  for (let wave; (wave = level.waves[game.wave]) && wave[0] <= game.time; game.wave++) {
    const [, kind, planned, y, dx = 0, dy = 0] = wave;
    // W dalszych seriach grupy bez wyznaczonych wysokości są liczniejsze.
    const count = planned + (!dy && dx && kind !== 'turret' ? Math.min(4, game.series - 1) : 0);
    const group = game.nextId++;
    game.groups.set(group, { left: count, hasCapsule: count >= 5 && ['scout', 'dart', 'spinner', 'seeker'].includes(kind) });
    for (let i = 0; i < count; i++) addFoe(game, kind, game.width + 90 + i * dx, y * HEIGHT + i * dy, group, random, isElite(game, kind, random));
  }
  // Boss czeka, aż zniknie reszta wrogów, ale nie w nieskończoność.
  if (game.time > level.length && (!game.foes.length || game.time > level.length + 6)) {
    const hp = BOSS_HP[level.boss] * toughness(game, KEEPS_UP.boss);
    game.boss = { kind: level.boss, x: game.width + 330, y: HEIGHT / 2, hp, full: hp, age: 0, reload: 1, volley: 0, hurt: 0, beam: null };
    game.events.push({ type: 'warning' });
  }
}

/** Od drugiej serii część wrogów ma złoty pancerz. */
const isElite = ({ series }: Game, kind: FoeKind, random: () => number): boolean => series > 1 && kind !== 'pod' && kind !== 'rock' && random() < Math.min(0.3, 0.05 + series * 0.03);

export function addFoe(game: Game, kind: FoeKind, x: number, y: number, group: number, random: () => number, isElite = false): Foe {
  const foe: Foe = {
    id: game.nextId++, kind, x, y, home: y, vx: 0, vy: 0, age: 0, group, hurt: 0, onCeiling: kind === 'turret' && y < HEIGHT / 2,
    isElite,
    hp: FOES[kind].hp * toughness(game, kind === 'gunship' || kind === 'turret' ? KEEPS_UP.large : KEEPS_UP.small) * (isElite ? 3.5 : 1),
    reload: 0.8 + random() * 1.4,
  };
  game.foes.push(foe);
  return foe;
}

/** Strzał zwykłego wroga: w dalszych seriach jeden obok drugiego. */
function volley(game: Game, x: number, y: number, speed: number, kind: BulletKind = 'orb'): void {
  const extra = extraBullets(game);
  for (let i = 0; i <= extra; i++) aim(game, x, y, speed, kind, (i - extra / 2) * 0.17);
}

/** Pocisk lecący w stronę statku, a z `spread` trochę obok. */
function aim(game: Game, x: number, y: number, speed: number, kind: BulletKind = 'orb', spread = 0): void {
  const angle = Math.atan2(game.ship.y - y, game.ship.x - x) + spread;
  shootAt(game, x, y, angle, speed, kind);
}

function shootAt(game: Game, x: number, y: number, angle: number, speed: number, kind: BulletKind = 'orb'): void {
  const fast = speed * haste(game);
  game.bullets.push({ kind, x, y, vx: Math.cos(angle) * fast, vy: Math.sin(angle) * fast });
}

function ring(game: Game, x: number, y: number, count: number, turn: number, speed: number, kind: BulletKind = 'orb'): void {
  for (let i = 0; i < count; i++) shootAt(game, x, y, turn + (i / count) * 2 * Math.PI, speed, kind);
}

function moveFoe(game: Game, foe: Foe, seconds: number, random: () => number): void {
  const { ship, width } = game;
  foe.age += seconds;
  foe.hurt = Math.max(0, foe.hurt - seconds);
  const { age, home } = foe;
  const isSeen = foe.x < width - 20;
  if (isSeen) foe.reload -= seconds;
  const isNear = foe.x < ship.x + 160;
  /** Strzela tylko z daleka, żeby nikt nie dostał pociskiem bez szansy na unik. */
  const canShoot = isSeen && !isNear && foe.reload <= 0 && game.won === null && ship.gone <= 0;
  switch (foe.kind) {
    case 'scout':
      foe.x -= 330 * seconds;
      foe.y = home + Math.sin(foe.x / 150) * 105;
      // Zwiad zaczyna strzelać dopiero od drugiego poziomu.
      if (canShoot) {
        if (random() < Math.min(0.45, (game.level + game.series - 2) * 0.07)) aim(game, foe.x, foe.y, 330);
        foe.reload = 2.4;
      }
      break;
    case 'dart':
      // Ustawia się na wysokości gracza, a potem pędzi prosto.
      if (foe.x > width * 0.68) {
        foe.x -= 300 * seconds;
        foe.y += Math.max(-230, Math.min(230, (ship.y - foe.y) * 1.5)) * seconds;
      } else foe.x -= 800 * seconds;
      break;
    case 'spinner': {
      // Wlatuje, robi pętlę i leci dalej.
      const start = (width + 60 - width * 0.62) / 300;
      const late = age - (foe.vx || (foe.vx = (foe.x - width - 60) / 300));
      const turn = Math.min(1, Math.max(0, (late - start) / 2)) * 2 * Math.PI;
      if (turn > 0 && turn < 2 * Math.PI) {
        foe.x = width * 0.62 - Math.sin(turn) * 170;
        foe.y = home + (1 - Math.cos(turn)) * (home > HEIGHT / 2 ? -150 : 150);
      } else foe.x -= 300 * seconds;
      if (canShoot) {
        volley(game, foe.x, foe.y, 340);
        foe.reload = 2.8 / pressure(game);
      }
      break;
    }
    case 'mine':
      foe.x -= 165 * seconds;
      foe.y = home + Math.sin(age * 1.6 + foe.id) * 40;
      break;
    case 'turret': {
      foe.x -= SCROLL * seconds;
      const { top, bottom } = gapAt(game, foe.x);
      foe.y = foe.onCeiling ? top + 20 : bottom - 20;
      if (canShoot) {
        volley(game, foe.x, foe.y + (foe.onCeiling ? 14 : -14), 330, 'bolt');
        foe.reload = 2.3 / pressure(game);
      }
      break;
    }
    case 'gunship':
      if (age < 9) foe.x += Math.max(-260, Math.min(0, (width * 0.78 - foe.x) * 1.4)) * seconds;
      else foe.x -= 260 * seconds;
      foe.y = home + Math.sin(age * 1.1) * 120;
      if (canShoot) {
        for (const spread of [-0.2, 0, 0.2]) aim(game, foe.x - 50, foe.y, 350, 'bolt', spread);
        foe.reload = 1.9 / pressure(game);
      }
      break;
    case 'rock':
    case 'pebble':
      if (!foe.vx) foe.vx = -(foe.kind === 'rock' ? 190 : 260) - random() * 60;
      foe.x += foe.vx * seconds;
      foe.y += foe.vy * seconds;
      break;
    case 'seeker': {
      const way = foe.vx || foe.vy ? Math.atan2(foe.vy, foe.vx) : Math.PI;
      let turn = Math.atan2(ship.y - foe.y, ship.x - foe.x) - way;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      // Kto go ominie, ma go z głowy.
      const most = isNear || ship.gone > 0 ? 0 : 1.1 * seconds;
      const next = way + Math.max(-most, Math.min(most, turn));
      const speed = 330 * Math.sqrt(haste(game));
      [foe.vx, foe.vy] = [Math.cos(next) * speed, Math.sin(next) * speed];
      foe.x += foe.vx * seconds;
      foe.y += foe.vy * seconds;
      break;
    }
    case 'pod':
      foe.x -= 210 * seconds;
      foe.y = home + Math.sin(age * 2) * 60;
      break;
  }
  if (foe.kind === 'turret' || foe.x > width) return;
  const { top, bottom } = gapAt(game, foe.x);
  const reach = radiusOf(foe);
  foe.y = Math.max(top && top + reach, Math.min(bottom === HEIGHT ? HEIGHT + 200 : bottom - reach, foe.y));
}

/** Miejsca członów węża: każdy leci śladem głowy. */
const WYRM_PARTS = 9;
function wyrmAt(width: number, time: number): { x: number; y: number } {
  const at = Math.max(0, time);
  return { x: width * 0.66 + Math.cos(at * 0.62) * width * 0.27, y: HEIGHT * 0.45 + Math.sin(at * 1.18) * 330 };
}

/** Kule obracające się wokół Wszechoka. */
export const EYE_GUARDS = 5;
const isGateOpen = ({ age }: Boss): boolean => age > BOSS_ENTRY && age % 7 > 2.6;
export { isGateOpen };

/** Części bossa na ekranie, od najważniejszej. */
export function bossParts(game: Game, boss: Boss): BossPart[] {
  const { x, y, age } = boss;
  switch (boss.kind) {
    case 'crab':
      return [{ x: x - 62, y: y + 4, r: 58, soft: 1 }, { x: x + 40, y, r: 130, soft: 0.35 }, { x: x - 130, y: y - 130, r: 52, soft: 0.2 }, { x: x - 130, y: y + 130, r: 52, soft: 0.2 }];
    case 'wyrm': {
      const parts: BossPart[] = [{ x, y, r: 62, soft: 1 }];
      for (let i = 1; i <= WYRM_PARTS; i++) {
        const entry = Math.max(0, BOSS_ENTRY - (age - i * 0.2)) * 260;
        const place = wyrmAt(game.width, age - BOSS_ENTRY - i * 0.2);
        parts.push({ x: place.x + entry, y: place.y, r: 50 - i * 2.6, soft: 0.3 });
      }
      return parts;
    }
    case 'gate':
      return [
        { x: x - 78, y, r: 66, soft: isGateOpen(boss) ? 1 : 0.08 },
        ...[-300, -165, 165, 300].map((dy) => ({ x: x - 85, y: y + dy, r: 62, soft: 0.25 })),
        { x: x + 60, y: y - 200, r: 130, soft: 0.1 }, { x: x + 60, y, r: 130, soft: 0.1 }, { x: x + 60, y: y + 200, r: 130, soft: 0.1 },
      ];
    case 'beast':
      return [{ x: x - 100, y: y + 20, r: 74, soft: 1 }, { x: x + 40, y: y - 10, r: 165, soft: 0.4 }];
    case 'eye':
      return [
        { x: x - 40, y, r: 105, soft: 1 }, { x: x + 40, y, r: 165, soft: 0.35 },
        ...Array.from({ length: EYE_GUARDS }, (_, i) => {
          const turn = age * 0.9 + (i / EYE_GUARDS) * 2 * Math.PI;
          return { x: x + Math.cos(turn) * 270, y: y + Math.sin(turn) * 270, r: 40, soft: 0 };
        }),
      ];
  }
}

function moveBoss(game: Game, boss: Boss, seconds: number, random: () => number): void {
  const { ship, width } = game;
  boss.hurt = Math.max(0, boss.hurt - seconds);
  if (game.won !== null) {
    game.won += seconds;
    boss.y += 40 * seconds;
    return;
  }
  boss.age += seconds;
  const since = boss.age - BOSS_ENTRY;
  const isAngry = boss.hp < boss.full / 2;
  const home = width - (boss.kind === 'gate' ? 190 : 260);
  if (since < 0) {
    const left = (-since / BOSS_ENTRY) ** 2;
    if (boss.kind === 'wyrm') Object.assign(boss, { x: wyrmAt(width, 0).x - since * 260, y: wyrmAt(width, 0).y });
    else boss.x = home + left * 590;
    return;
  }
  if (boss.kind !== 'eye' || !boss.beam) boss.reload -= seconds;
  const isReady = boss.reload <= 0 && ship.gone <= 0;
  const next = (pause: number) => {
    boss.reload = pause / Math.sqrt(pressure(game)) / (isAngry ? 1.2 : 1);
    boss.volley++;
  };
  switch (boss.kind) {
    case 'crab': {
      boss.y = HEIGHT / 2 + Math.sin(since * 0.85) * 290;
      // Co osiem sekund rzuca się do przodu.
      const lunge = since % 8 > 6 ? Math.sin(((since % 8) - 6) * (Math.PI / 2)) : 0;
      boss.x = home - lunge * Math.min(520, width * 0.36);
      if (!isReady || lunge) break;
      if (boss.volley % 4 === 3) {
        for (let i = -3; i <= 3; i++) shootAt(game, boss.x - 110, boss.y, Math.PI + i * 0.2, 340);
        next(1.3);
      } else {
        for (const side of [-1, 1]) aim(game, boss.x - 150, boss.y + side * 130, 390, 'bolt');
        next(0.75);
      }
      break;
    }
    case 'wyrm': {
      Object.assign(boss, wyrmAt(width, since));
      if (!isReady) break;
      if (boss.volley % 5 === 4) {
        for (const part of bossParts(game, boss).slice(1, isAngry ? 9 : 6)) aim(game, part.x, part.y, 300);
        next(1.7);
      } else {
        for (const spread of isAngry ? [-0.34, -0.12, 0.12, 0.34] : [-0.2, 0, 0.2]) aim(game, boss.x - 40, boss.y, 370, 'bolt', spread);
        next(1.15);
      }
      break;
    }
    case 'gate': {
      boss.x = home;
      boss.y = HEIGHT / 2 + Math.sin(since * 0.5) * 90;
      if (!isReady) break;
      if (isGateOpen(boss)) {
        if (boss.volley % 3 === 2 && game.foes.length < 5) {
          for (const side of [-1, 1]) addFoe(game, 'seeker', boss.x - 90, boss.y + side * 60, 0, random);
          next(1.5);
        } else {
          for (let i = -2; i <= 2; i++) aim(game, boss.x - 100, boss.y, 330, 'orb', i * 0.22);
          next(1.15);
        }
      } else {
        aim(game, boss.x - 140, boss.y + [-300, 165, -165, 300][boss.volley % 4]!, 430, 'bolt');
        next(0.42);
      }
      break;
    }
    case 'beast': {
      boss.y = HEIGHT * 0.44 + Math.sin(since * 0.7) * 230;
      boss.x = home + Math.sin(since * 1.3) * 40;
      if (!isReady) break;
      const step = boss.volley % 34;
      if (step < 4) {
        ring(game, boss.x - 90, boss.y + 20, isAngry ? 18 : 14, step * 0.13, 300, 'fire');
        next(1.15);
      } else if (step < 32) {
        // Smuga ognia zamiata ekran z góry na dół i z powrotem.
        shootAt(game, boss.x - 160, boss.y + 40, Math.PI + Math.sin((step - 4) * 0.34) * 0.62, 460, 'fire');
        next(0.11);
      } else {
        for (const y of [0.15, 0.4, 0.65]) addFoe(game, 'pebble', width + 60, HEIGHT * y + random() * 120, 0, random);
        next(1.2);
      }
      break;
    }
    case 'eye': {
      boss.y = HEIGHT / 2 + Math.sin(since * 0.6) * 170;
      boss.x = home - 30;
      if (boss.beam) {
        boss.beam.age += seconds;
        boss.beam.y = boss.y;
        if (boss.beam.age > BEAM.aim + BEAM.fire) boss.beam = null;
        break;
      }
      if (!isReady) break;
      const step = boss.volley % 30;
      if (step < 20) {
        for (let arm = 0; arm < (isAngry ? 3 : 2); arm++) shootAt(game, boss.x - 60, boss.y, boss.volley * 0.27 + (arm * 2 * Math.PI) / (isAngry ? 3 : 2), 250);
        next(0.17);
      } else if (step < 29) {
        aim(game, boss.x - 130, boss.y, 470, 'bolt', ((step % 3) - 1) * 0.13);
        next(step % 3 === 2 ? 0.7 : 0.1);
      } else {
        boss.beam = { y: boss.y, age: 0 };
        game.events.push({ type: 'beam' });
        next(0.8);
      }
      break;
    }
  }
}

/** Promień Wszechoka: tyle celuje cienką kreską, a tyle pali. */
export const BEAM = { aim: 1.1, fire: 0.9, half: 46 };
export const isBeamOn = ({ beam }: Boss): boolean => !!beam && beam.age > BEAM.aim;

/** Piły zawracają po tylu sekundach, płomienie gasną, pocisk z gwiazdami pęka, a bomba wybucha. */
const LIVES = { saw: 0.55, flame: 0.42, flak: 0.55, bomb: 0.6 };
/** Promień fali, która rośnie w locie. */
export const waveRadius = ({ age }: Shot): number => Math.min(150, 46 + age * 120);

function moveShots(game: Game, seconds: number, random: () => number): void {
  const { foes, boss, width, ship } = game;
  const gone = new Set<Shot>();
  for (const shot of [...game.shots]) {
    shot.age += seconds;
    if (shot.kind === 'bomb') shot.vy += (Math.sign(shot.vy) || 1) * 620 * seconds;
    if (shot.kind === 'bomb' && shot.age > LIVES.bomb) {
      gone.add(shot);
      explode(game, shot, random);
    }
    if (shot.kind === 'flame' && shot.age > LIVES.flame) gone.add(shot);
    if (shot.kind === 'flak' && shot.age > LIVES.flak) {
      gone.add(shot);
      burst(game, shot);
    }
    if (shot.kind === 'saw' && shot.age > LIVES.saw) {
      // W drodze powrotnej piła może zranić tych samych wrogów jeszcze raz.
      if (shot.age - seconds <= LIVES.saw) shot.hit?.clear();
      const [dx, dy] = [ship.x - shot.x, ship.y - shot.y];
      const away = Math.hypot(dx, dy) || 1;
      const turn = Math.min(1, 7 * seconds);
      shot.vx += ((dx / away) * 1250 - shot.vx) * turn;
      shot.vy += ((dy / away) * 1250 - shot.vy) * turn;
      if (away < 60 || shot.age > 3) gone.add(shot);
    }
    if (shot.kind === 'homing') {
      let [best, nearest] = [null as { x: number; y: number } | null, Infinity];
      const targets: { x: number; y: number }[] = foes.filter(({ x }) => x < width && x > 0);
      if (boss && game.won === null && boss.x < width) targets.push(bossParts(game, boss)[0]!);
      for (const target of targets) {
        const away = Math.hypot(target.x - shot.x, target.y - shot.y);
        if (away < nearest) [best, nearest] = [target, away];
      }
      const way = Math.atan2(shot.vy, shot.vx);
      const turn = best ? Math.atan2(best.y - shot.y, best.x - shot.x) - way : -way;
      const most = 5.5 * seconds;
      const angle = way + Math.max(-most, Math.min(most, Math.atan2(Math.sin(turn), Math.cos(turn))));
      const speed = Math.min(950, Math.hypot(shot.vx, shot.vy) + 900 * seconds);
      [shot.vx, shot.vy] = [Math.cos(angle) * speed, Math.sin(angle) * speed];
    }
    shot.x += shot.vx * seconds;
    shot.y += shot.vy * seconds;
  }
  game.shots = game.shots.filter((shot) => {
    const { kind, x, y } = shot;
    if (gone.has(shot)) return false;
    // Piły przelatują nad terenem i zawracają zza ekranu.
    if (kind === 'saw') return true;
    if (x < -60 || x > width + 60 || y < -60 || y > HEIGHT + 60) return false;
    const { top, bottom } = gapAt(game, x);
    if (kind === 'wave' || (y > top && y < bottom)) return true;
    if (kind === 'bomb') explode(game, shot, random);
    return false;
  });
}

function explode(game: Game, { x, y, damage }: Shot, random: () => number): void {
  game.events.push({ type: 'blast', x, y, size: BLAST });
  hitAround(game, x, y, BLAST, damage, random);
}

/** Pocisk pęka na gwiazdy lecące we wszystkie strony. */
function burst(game: Game, { x, y, damage }: Shot): void {
  const count = shapeOf(game.powers, 'flak') > 1 ? 14 : 9;
  for (let i = 0; i < count; i++) {
    const turn = ((i + 0.5) / count) * 2 * Math.PI;
    game.shots.push({ kind: 'star', x, y, vx: Math.cos(turn) * 780, vy: Math.sin(turn) * 780, damage, age: 0 });
  }
  game.events.push({ type: 'blast', x, y, size: 40 });
}

function moveBullets(game: Game, seconds: number): void {
  for (const bullet of game.bullets) {
    bullet.x += bullet.vx * seconds;
    bullet.y += bullet.vy * seconds;
  }
  game.bullets = game.bullets.filter(({ x, y }) => {
    if (x < -50 || x > game.width + 350 || y < -50 || y > HEIGHT + 50) return false;
    const { top, bottom } = gapAt(game, x);
    return y > top - 12 && y < bottom + 12;
  });
}

const SHOT_RADIUS: Record<ShotKind, number> = { gun: 9, side: 9, homing: 13, plasma: 30, drone: 9, wave: 0, bomb: 16, saw: 34, flame: 26, flak: 18, star: 13 };

/** Strzały gracza trafiają we wrogów i w bossa. */
function meetShots(game: Game, random: () => number): void {
  const { events } = game;
  const spent = new Set<Shot>();
  const touches = (shot: Shot, x: number, y: number, radius: number): boolean => {
    // Fala to wysoki, wąski łuk.
    if (shot.kind === 'wave') return Math.abs(x - shot.x) < radius + 20 && Math.abs(y - shot.y) < radius + waveRadius(shot);
    return Math.hypot(x - shot.x, y - shot.y) < radius + SHOT_RADIUS[shot.kind];
  };
  const parts = isBossOpen(game) ? bossParts(game, game.boss!) : [];
  for (const shot of [...game.shots]) {
    for (const foe of [...game.foes]) {
      if (!isInReach(game, foe) || shot.hit?.has(foe.id) || !touches(shot, foe.x, foe.y, radiusOf(foe))) continue;
      if (shot.hit) shot.hit.add(foe.id);
      else spent.add(shot);
      if (shot.kind !== 'bomb' && shot.kind !== 'flak') {
        hitFoe(game, foe, shot.damage, random);
        if (foe.hp > 0) events.push({ type: 'hit', x: shot.x, y: shot.y });
      }
      if (!shot.hit) break;
    }
    if (!spent.has(shot) && isBossOpen(game) && !shot.hit?.has(-1)) {
      // Gdy strzał dotyka kilku części naraz, liczy się najsłabsza z nich.
      const touched = parts.filter(({ x, y, r }) => touches(shot, x, y, r));
      if (touched.length) {
        const soft = Math.max(...touched.map((part) => part.soft));
        // Piła i płomień lecą dalej, a reszta zatrzymuje się na bossie.
        if (shot.kind === 'saw' || shot.kind === 'flame') shot.hit!.add(-1);
        else spent.add(shot);
        if (shot.kind !== 'bomb' && shot.kind !== 'flak') hitBoss(game, shot.damage * soft, random);
        events.push({ type: soft >= 0.3 ? 'hit' : 'clink', x: shot.x, y: shot.y });
      }
    }
    if (!spent.has(shot)) continue;
    if (shot.kind === 'bomb') explode(game, shot, random);
    if (shot.kind === 'flak') burst(game, shot);
  }
  if (spent.size) game.shots = game.shots.filter((shot) => !spent.has(shot));
}

/** Bossa da się zranić dopiero, gdy wleci na ekran. */
const isBossOpen = ({ boss, won }: Game): boolean => !!boss && won === null && boss.age > BOSS_ENTRY;

function hitFoe(game: Game, foe: Foe, damage: number, random: () => number): void {
  if (foe.hp <= 0) return;
  foe.hp -= damage;
  foe.hurt = 0.07;
  if (foe.hp <= 0) destroy(game, foe, random);
}

function hitBoss(game: Game, damage: number, random: () => number): void {
  const { boss } = game;
  if (!boss || game.won !== null) return;
  const before = Math.ceil((boss.hp / boss.full) * 4);
  boss.hp -= damage;
  if (damage > 0) boss.hurt = 0.07;
  // Po każdej ćwiartce życia z bossa wypada kapsuła.
  if (boss.hp > 0 && Math.ceil((boss.hp / boss.full) * 4) < before) game.capsules.push({ x: boss.x - 120, y: boss.y, age: 0 });
  if (boss.hp > 0) return;
  game.won = 0;
  game.score += BOSS_POINTS * (1 + ((game.level - 1) % 5)) * (1 + lapOf(game.level));
  game.bullets = [];
  boss.beam = null;
  for (const foe of [...game.foes]) if (foe.hp > 0 && foe.x < game.width) destroy(game, foe, random);
  game.events.push({ type: 'bossDown' });
}

function destroy(game: Game, foe: Foe, random: () => number): void {
  const { kind, x, y } = foe;
  const { points } = FOES[kind];
  foe.hp = 0;
  const worth = points * (foe.isElite ? 3 : 1);
  game.score += worth;
  game.events.push({ type: 'boom', x, y, size: radiusOf(foe), points: worth, kind });
  const group = game.groups.get(foe.group);
  if (group) group.left--;
  if (kind === 'rock') {
    for (const way of [-1, 1]) {
      const piece = addFoe(game, 'pebble', x, y + way * 24, 0, random);
      [piece.vx, piece.vy] = [-230, way * (70 + random() * 70)];
    }
  }
  // Mina wybucha pociskami, ale tylko z daleka od statku.
  if (kind === 'mine' && game.won === null && Math.hypot(x - game.ship.x, y - game.ship.y) > 260) ring(game, x, y, 6, random() * 6, 230);
  // Kapsuły są za zasobniki, kanonierki i całe zestrzelone grupy.
  if (kind === 'pod' || kind === 'gunship' || (group?.hasCapsule && group.left === 0)) game.capsules.push({ x: Math.min(x, game.width - 40), y, age: 0 });
}

/** Zderzenia statku z pociskami, wrogami i bossem. */
function meetShip(game: Game, random: () => number): void {
  const { ship, boss } = game;
  if (ship.gone > 0 || ship.safe > 0 || game.won !== null) return;
  const touches = (x: number, y: number, reach: number) => Math.hypot(x - ship.x, y - ship.y) < reach;
  const bullet = game.bullets.find(({ x, y }) => touches(x, y, SHIP_CORE + 10));
  if (bullet) {
    game.bullets.splice(game.bullets.indexOf(bullet), 1);
    return hurt(game);
  }
  const foe = game.foes.find(({ x, y, kind, hp }) => hp > 0 && touches(x, y, SHIP_BODY + FOES[kind].radius * 0.72));
  if (foe) {
    foe.hp -= 10;
    if (foe.hp <= 0) destroy(game, foe, random);
    return hurt(game);
  }
  if (!boss) return;
  const isHit = bossParts(game, boss).some(({ x, y, r }) => touches(x, y, SHIP_BODY + r * 0.85));
  if (isHit || (boss.beam && isBeamOn(boss) && ship.x < boss.x && Math.abs(ship.y - boss.beam.y) < BEAM.half + SHIP_CORE)) hurt(game);
}

function hurt(game: Game): void {
  const { ship, powers } = game;
  if (powers.shield > 0) {
    powers.shield--;
    ship.safe = SAFE.shield;
    game.events.push({ type: 'shield', x: ship.x, y: ship.y });
    return;
  }
  game.lives--;
  game.events.push({ type: 'lost', x: ship.x, y: ship.y });
  ship.gone = REBIRTH;
  // Przepada po jednym stopniu broni z obecnej serii. Skończone serie zostają na zawsze.
  for (const name of slotsOf(game.series)) {
    if (name !== 'speed' && name !== 'shield') powers[name] = Math.max(name === 'guns' ? 1 : baseOf(game.series, name), powers[name] - 1);
  }
  powers.shield = 1;
  game.bullets = [];
  if (game.boss) game.boss.beam = null;
}

function removeGone(game: Game): void {
  game.foes = game.foes.filter((foe) => {
    if (foe.hp <= 0) return false;
    const isHere = foe.x > -110 && foe.y > -160 && foe.y < HEIGHT + 160 && foe.age < 40;
    const group = game.groups.get(foe.group);
    if (!isHere && group) group.hasCapsule = false;
    return isHere;
  });
}

const CAPSULE_REACH = 74;
function moveCapsules(game: Game, seconds: number): void {
  const { ship } = game;
  game.capsules = game.capsules.filter((capsule) => {
    capsule.age += seconds;
    const away = Math.hypot(ship.x - capsule.x, ship.y - capsule.y);
    // Z bliska kapsuła sama leci do statku.
    const pull = ship.gone > 0 ? 0 : Math.max(0, 1 - away / 260) * 620 * seconds;
    capsule.x += -95 * seconds + ((ship.x - capsule.x) / (away || 1)) * pull;
    capsule.y += ((ship.y - capsule.y) / (away || 1)) * pull;
    const { top, bottom } = gapAt(game, capsule.x);
    capsule.y = Math.max(top + 40, Math.min(bottom - 40, capsule.y));
    if (ship.gone <= 0 && away < CAPSULE_REACH) {
      advance(game);
      game.events.push({ type: 'capsule', x: capsule.x, y: capsule.y });
      return false;
    }
    return capsule.x > -50;
  });
}
