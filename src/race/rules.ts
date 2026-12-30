import { performance, type CarModel } from './garage';
import { findRacingLine, type RacingLine } from './racingLine';
import { newWear, wearAt, wearDown, wearKind, type Wear } from './wear';
import {
  buildCourse,
  heightAt,
  isAtCrossing,
  isOffRoad,
  isOnRamp,
  isTurbo,
  LIP,
  locate,
  obstacleAt,
  OBSTACLES,
  rampAt,
  ROAD,
  sampleAt,
  SURFACES,
  bringsRain,
  isRaining,
  isShowery,
  type Course,
  type Obstacle,
  type ObstacleKind,
  type Place,
  type Track,
  type Surface,
} from './tracks';

export const LAPS = 3;
const BRAKES = 260;
const TURN = 2.7;
/** Ile prędkości z poślizgu wraca w kierunku jazdy. */
const DRIFT = 0.35;
/** Kierownica dochodzi do końca w ułamku sekundy, dlatego krótkie dotknięcie skręca tylko trochę. */
const STEERING = 8;
const GRAVITY = 270;
/** Jaka część skrętu działa w powietrzu. Zmienia tylko ustawienie auta, a nie tor lotu. */
const AIR_TURN = 0.45;
/** Skręt z dohamowaniem: do jakiej prędkości zwalnia, jak mocno, ile razy lepiej skręca i trzyma drogę i ile poślizgu zamienia w jazdę. */
const TUCK = { speed: 125, brake: 130, turn: 1.35, grip: 1.45, drift: 0.6 };
/** Jak szybko niewidzialna ściana na przecięciu obraca auto, w radianach na sekundę. */
const WALL_TURN = 5;
/** Jaka część ciążenia rozpędza auto z górki i hamuje je pod górę. */
const SLOPE_PULL = 0.3;
/**
 * Boksowanie kół: zaczyna się, gdy przyczepność spada poniżej `from` razy siła silnika, a pełne jest o `range` niżej. Przy ruszaniu
 * łatwiej o nie o `start`. Zabiera część przyspieszenia i przyczepności, a w zakręcie zarzuca tyłem i kręci autem.
 */
const WHEELSPIN = { from: 1.1, range: 0.55, start: 0.6, time: 6, acceleration: 0.5, grip: 0.4, swing: 6.5, settle: 2, recover: 6 };
/**
 * Koleiny: do jakiej części największej prędkości hamują, jak mocno, ile z tego oszczędza najlepsze auto terenowe i jak mocno
 * ciągnie w bok głębsza koleina pod kołami z jednej strony.
 */
const RUT = { speed: 0.5, drag: 170, terrain: 0.6, pull: 0.5 };
/** O ile lepiej od czystego asfaltu trzyma asfalt pokryty gumą. */
const RUBBER = 0.2;
/** Od takiej prędkości w bok opony piszczą i zostawiają ślady. */
const SKID = 18;
/** Auto przy zderzeniach to dwa koła, z przodu i z tyłu, więc jest dłuższe niż szersze. */
const BUMPER = { offset: 3.6, radius: 5.4 };
/** Jaka część prędkości zderzenia wraca jako odbicie. */
const BOUNCE = 0.15;
/** Spychanie: od jakiej prędkości działa, jak mocno popycha, ile trwa poślizg zepchniętego auta i ile zostaje mu przyczepności. */
const SHOVE = { from: 6, part: 0.6, max: 40, time: 0.35, grip: 0.35 };
/** Jak mocno rampa pomaga w zakręcie i od jakiego nachylenia już nie pomaga bardziej. */
const RAMP_PULL = 0.8;
const MAX_TILT = 0.9;
/** Dodatkowe wybicie z garbu jako część prędkości auta. */
const HOP = 0.08;
/** Szybsza jazda nie daje już wyższych skoków, tylko taki sam lot przebyty szybciej. */
const JUMP_SPEED = 140;
/** Największa prędkość w górę, żeby auto nie wyleciało poza ekran. */
const MAX_LIFT = 117;
/** Wyskok z krawędzi rampy: prędkość w górę zależy od prędkości, z jaką auto w nią wjechało. */
const LAUNCH = { from: 14, base: 55, part: 0.35, max: 90, back: 11 };
/** Rywale za graczem trochę przyspieszają, żeby wyścig był wyrównany. */
const CATCH_UP = 0.1;
/** Pole turbo: na ile sekund działa i ile razy podnosi prędkość i przyspieszenie. */
const BOOST = { time: 1.1, speed: 1.35, acceleration: 5 };
/** Plama oleju: ile sekund auto leci bez sterowania, ile zostaje mu przyczepności i jak szybko się przy tym obraca. */
const OIL = { time: 0.9, grip: 0.05, spin: 1.5 };
/** Jaka część tego działa, gdy na oleju jest jedno koło, dwa, trzy albo cztery. */
const OILED_WHEELS = [0, 0.35, 0.7, 1, 1];
/** Deszcz w trakcie wyścigu: ile sekund się rozpada, ile moknie droga i ile potem wysycha. */
const RAIN = { time: 3.6, soak: 9, dry: 14 };
/** Od takiej wilgoci drogi działają nowe kałuże, a gdy droga wyschnie do drugiej, znikają. */
const PUDDLES = { from: 0.55, to: 0.3 };
/** Dopóki pada, kałuże rosną: najwyżej o taką część i w tyle sekund. Potem wysychają trzy razy szybciej. */
const SWELL = { most: 0.4, time: 60, drying: 3 };
/**
 * Na mokrym auta z mocnym silnikiem ślizgają się bardziej: od jakiej średniej ocen prędkości i przyspieszenia i ile przyczepności
 * traci najmocniejsze.
 */
const HYDROPLANE = { from: 7, range: 11, grip: 0.24 };
/**
 * Śnieg w trakcie wyścigu: w ile sekund przykrywa drogę, w ile i ile razy rosną zaspy, ile przyczepności zostaje na każdej
 * nawierzchni i jaka część z tego, gdy razem z nim pada deszcz.
 */
const SNOW = { time: 12, growth: 32, most: 1.65, asphalt: 0.78, soft: 0.88, frozen: 0.92, sleet: 0.5 };
/** Zaspa: do jakiej części prędkości zwalnia auto, jak szybko i ile zabiera przyczepności. */
const DRIFTED = { speed: 0.42, drag: 520, grip: 0.3 };
/**
 * Pług i traktor prawie nie czują deszczu ze śniegiem, a w zwykłym śniegu ślizgają się trochę mniej niż inne auta: tyle działa na nie
 * z tego, co na resztę. Pług spycha zaspy, a po każdej zostaje mu `PUSHED` prędkości.
 */
const WINTER = { plow: { sleet: 0.1, snow: 0.85, drift: 0 }, tractor: { sleet: 0.15, snow: 0.85, drift: 0.2 } };
const PUSHED = 0.8;
/** Na zamarzniętej kałuży ciężki pług i traktor obracają się słabiej niż inne auta. */
const WINTER_ICE = 0.6;
/** O tyle słabiej trzyma mokra droga, która nie jest z asfaltu. */
export const WET_GRIP = 0.86;
/** Kałuża: do jakiej części prędkości zwalnia auto, jak szybko, ile zabiera przyczepności i jak mocno ciągnie w stronę mokrych kół. */
const PUDDLE = { speed: 0.5, drag: 420, grip: 0.45, pull: 1.3 };
/** Jaka część tego działa, gdy w kałuży jest jedno koło, dwa, trzy albo cztery. */
const WET_WHEELS = [0, 0.4, 0.65, 0.85, 1];
/**
 * Zamarznięta kałuża nie hamuje, ale na niej auto obraca się i leci bokiem: ile przyczepności i kierowania zabiera i jak szybko obraca.
 * W `after` sekund za lodem opony łapią przyczepność z powrotem, a w `time` sekund kałuża zamarza.
 */
const ICE = { grip: 0.95, steering: 0.75, spin: 2.2, after: 0.3, time: 7 };
/** Postój za metą: jak daleko staje pierwsze auto, co ile następne i jak mocno najwyżej hamują. */
const HALT = { first: 250, gap: 45, hardest: 90 };
/** Tyle sekund zapada noc w trakcie wyścigu. */
const DUSK_TIME = 9;
/** Dziura: jaka część prędkości zostaje, jak wysoko podrzuca auto i jak mocno je skręca. Jedno koło czuje połowę tego. */
const HOLE = { speed: 0.62, hop: 42, turn: 0.12 };
/** Koła: jak daleko od środka auta stoją w przód i w bok. */
const WHEELS = [[6, -4.6], [6, 4.6], [-6, -4.6], [-6, 4.6]] as const;
/** Połowa szerokości opony. */
const TIRE = 1.5;
/** Tylne koła, które zostawiają ślady. */
export const REAR_AXLE = -6.5;
export const REAR_WHEELS = [-4.6, 4.6] as const;
/** W takim czasie przechył auta na obrazku dogania prawdziwy, żeby auto nie migało na nierównościach. */
const LEAN_TIME = 0.07;
/** Najdłuższy krok obliczeń w sekundach. */
const STEP = 1 / 120;

export interface Controls {
  /** Od -1 (w lewo) do 1 (w prawo). */
  steer: number;
  brake: boolean;
  /** Skręt z dohamowaniem: auto zwalnia tylko trochę, ale skręca ciaśniej. */
  tuck?: boolean;
}

export interface Car {
  x: number;
  y: number;
  /** Wysokość nad poziomem zerowym, nie nad drogą. */
  z: number;
  angle: number;
  /** Skręt kół, od -1 do 1. */
  wheels: number;
  vx: number;
  vy: number;
  vz: number;
  flying: boolean;
  skidding: boolean;
  /** Nachylenie drogi pod autem w kierunku jazdy: dodatnie pod górę. */
  slope: number;
  /** Przechył na boki: dodatni, gdy prawe koła są wyżej. */
  roll: number;
  /** Wygładzone nachylenie i przechył do rysowania, także w locie. */
  pitchShown: number;
  rollShown: number;
  /** Ile sekund działa jeszcze turbo. */
  boost: number;
  place: Place;
  /** Przejechana droga. Przed pierwszą linią startu jest ujemna. */
  distance: number;
  model: CarModel;
  baseSpeed: number;
  /** Prędkość po wyrównaniu szans. */
  topSpeed: number;
  acceleration: number;
  /** Mnożnik przyczepności trasy. */
  grip: number;
  /** Jaką część przyczepności auto traci na mokrym przez mocny silnik. */
  hydroplane: number;
  /** Jak auto radzi sobie w terenie, od 1 do 20. */
  terrain: number;
  /** Siła w zderzeniach: rośnie z masą i przyczepnością. */
  power: number;
  /** Ile sekund auto jeszcze się ślizga po zepchnięciu. */
  shoved: number;
  /** Jak głębokie koleiny albo jak gruba guma są pod kołami, od 0 do 1. */
  worn: number;
  /** Czy koła mogą boksować. Rywale umieją dozować gaz. */
  canSpin: boolean;
  /** Jak mocno koła boksują, od 0 do 1. */
  spinning: number;
  /** Jak szybko auto obraca się samo, gdy zarzuci je w zakręcie, w radianach na sekundę. */
  swing: number;
  /** Ile sekund auto jeszcze sunie po oleju. */
  oiled: number;
  /** Jak bardzo olej zabiera wtedy panowanie nad autem, od 0 do 1. */
  slick: number;
  /** Jak bardzo działa kałuża, od 0 do 1, i po której stronie jest woda: -1 z lewej, 1 z prawej. */
  wading: number;
  wadingSide: number;
  /** Jak bardzo hamuje zaspa, od 0 do 1. */
  drifted: number;
  /** Jak bardzo auto sunie po zamarzniętej kałuży, od 0 do 1. */
  icy: number;
  /** Auto stworzone na śnieg. */
  winter: keyof typeof WINTER | null;
  /** W którą stronę i jak szybko obraca się na oleju. */
  spin: number;
  /** Plama, po której jedzie chociaż jedno koło. */
  stain: 'oil' | 'puddle' | 'drift' | 'ice' | null;
  /** Które strony auta są w plamie: lewa i prawa. */
  stained: [boolean, boolean];
  /** Dziura, w którą auto właśnie wpadło, żeby nie wpadało w nią kilka razy. */
  hole: Obstacle | null;
  /** Jaka część prędkości zostaje na poboczu. */
  roadside: number;
  /** Miejsce za metą, w którym auto się zatrzyma, i jak mocno do niego hamuje. */
  halt: { at: number; brake: number } | null;
  /** Tor jazdy rywala: ile w prawo od środka drogi. */
  lane: number;
  /** Jak wysoko na rampy wjeżdża rywal: odległość od środka drogi. */
  rampLane: number;
}

export interface Race {
  course: Course;
  /** Pierwsze auto należy do gracza. */
  cars: Car[];
  time: number;
  finished: boolean;
  /** Jak mocno pada deszcz i jak mocno śnieg, od 0 do 1. */
  rain: number;
  snowfall: number;
  /** Jak bardzo zapadła noc i jak bardzo zamarzły kałuże, od 0 do 1. */
  dusk: number;
  frozen: number;
  /** Co teraz pada. */
  falls: { rain: boolean; snow: boolean };
  /** Ostatnia zmiana pogody i czas wyścigu, w którym przyszła. */
  news: { kind: 'rain' | 'storm' | 'snow' | 'sleet' | 'freeze' | 'dry' | 'night'; time: number } | null;
  /** Ile razy większe są kałuże, bo pada. */
  swell: number;
  /** Jak bardzo śnieg przykrył drogę, od 0 do 1, i ile razy większe są zaspy. */
  snow: number;
  drifts: number;
  /** Zaspy, które zepchnął pług. */
  pushed: Obstacle[];
  /** Jak bardzo droga zmokła od deszczu, który spadł w trakcie wyścigu, od 0 do 1. */
  wetness: number;
  line: RacingLine;
  /** Koleiny i guma, które auta zostawiły na drodze. */
  wear: Wear;
  rivals: Skill;
}

/** Umiejętności rywali. */
export interface Skill {
  /** Jaką część osiągów auta wykorzystują. */
  pace: number;
  /** Jak dokładnie trzymają się najszybszego toru: 0 to środek drogi, a 1 to idealny przejazd. */
  skill: number;
  /** Jaką część prędkości oddają, gdy są daleko przed graczem. */
  mercy: number;
}

/** Jak szybko rywale wchodzą w zakręty: zwykle, z pełnymi umiejętnościami i na rampie. */
const CORNERS = { from: 0.95, skill: 0.15, ramp: 0.15 };

/** Ile przyczepności auta umieją wykorzystać rywale: bez umiejętności i z pełnymi. */
const GRIPS = { from: 0.95, skill: 0.13 };

const RIVALS = [
  { speed: 1.02, lane: -9, rampLane: 30 },
  { speed: 1, lane: 10, rampLane: 0 },
  { speed: 0.98, lane: 0, rampLane: 38 },
];

/** Rywale: ich auta, umiejętności i runda mistrzostw, która zmienia, kto z nich jest najszybszy. */
export interface Rivals extends Skill {
  models: CarModel[];
  round: number;
}

export function newRace(track: Track, model: CarModel, { models, round, pace, skill, mercy }: Rivals): Race {
  const course = buildCourse(track);
  const place = (row: number, lane: number, rampLane: number, carModel: CarModel, stats: ReturnType<typeof performance>): Car => {
    const distance = -24 - row * 26;
    const side = row % 2 ? 13 : -13;
    const { x, y, dx, dy } = sampleAt(course, distance);
    const car: Car = {
      x: x - dy * side,
      y: y + dx * side,
      z: 0,
      angle: Math.atan2(dy, dx),
      wheels: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      flying: false,
      skidding: false,
      slope: 0,
      roll: 0,
      pitchShown: 0,
      rollShown: 0,
      boost: 0,
      shoved: 0,
      worn: 0,
      canSpin: row === RIVALS.length,
      spinning: 0,
      swing: 0,
      oiled: 0,
      slick: 0,
      wading: 0,
      wadingSide: 0,
      drifted: 0,
      icy: 0,
      halt: null,
      winter: winterOf(carModel),
      spin: 0,
      stain: null,
      stained: [false, false],
      hole: null,
      place: { along: course.length + distance, side },
      distance,
      model: carModel,
      baseSpeed: stats.topSpeed,
      hydroplane: hydroplaneOf(carModel),
      ...stats,
      lane,
      rampLane,
    };
    car.z = heightAt(course, car.place);
    return car;
  };
  // Gracz rusza ostatni, żeby miał kogo wyprzedzać.
  // Rywale mają takie same osiągi jak gracz w tym samym aucie, a poziom AI mówi, ile z nich potrafią wycisnąć.
  const rivals = models.map((_, i) => {
    const { speed, lane, rampLane } = RIVALS[(i + round) % RIVALS.length]!;
    const stats = performance(models[i]!);
    return place(i, lane, rampLane, models[i]!, {
      ...stats,
      topSpeed: stats.topSpeed * pace * speed,
      acceleration: stats.acceleration * pace,
      grip: stats.grip * (GRIPS.from + GRIPS.skill * skill) * pace,
    });
  });
  return { course, cars: [place(RIVALS.length, 0, 0, model, performance(model)), ...rivals], time: 0, finished: false, rain: Number(isRaining(track)), snowfall: 0, dusk: 0, frozen: 0, falls: { rain: isRaining(track), snow: false }, news: null, swell: 1, wetness: 0, snow: 0, drifts: 1, pushed: [], line: findRacingLine(course), wear: newWear(track), rivals: { pace, skill, mercy } };
}

/** Przesuwa wyścig o podany czas. Po mecie autem gracza jedzie komputer. */
export function drive(race: Race, controls: Controls, seconds: number): void {
  const steps = Math.ceil(seconds / STEP);
  const time = seconds / steps;
  for (let i = 0; i < steps; i++) {
    const [player] = race.cars;
    for (const car of race.cars) {
      const behind = (player!.distance - car.distance) / 3000;
      car.topSpeed = car.baseSpeed * (1 + Math.max(-race.rivals.mercy, Math.min(CATCH_UP, behind)));
      if (car.halt && !car.flying && !car.vx && !car.vy) continue;
      move(race, car, car === player && !race.finished ? controls : autopilot(race, car), time);
    }
    collide(race.cars, time);
    if (race.finished) stopBehindLine(race, time);
    soak(race, time);
    if (race.finished) continue;
    race.time += time;
    if (player!.distance >= LAPS * race.course.length) race.finished = true;
  }
}

/** Po wyścigu auta, które minęły metę, powoli zwalniają i stają jedno za drugim. */
function stopBehindLine({ course, cars }: Race, time: number): void {
  const line = LAPS * course.length;
  const arrived = cars.filter(({ halt, distance }) => !halt && distance >= line).sort((a, b) => b.distance - a.distance);
  for (const car of arrived) {
    const speed = Math.hypot(car.vx, car.vy);
    const at = line + HALT.first - HALT.gap * cars.filter(({ halt }) => halt).length;
    // Auto, które jest już za swoim miejscem, zwalnia tam, gdzie jest.
    const left = Math.max(at - car.distance, speed ** 2 / (2 * HALT.hardest));
    car.halt = { at: car.distance + left, brake: Math.max(1, speed ** 2 / (2 * left)) };
  }
  for (const car of cars) {
    if (!car.halt || car.flying) continue;
    car.boost = 0;
    const speed = Math.hypot(car.vx, car.vy);
    const allowed = Math.sqrt(2 * car.halt.brake * Math.max(0, car.halt.at - car.distance));
    const next = allowed < 4 ? 0 : Math.min(speed, Math.max(allowed, speed - 2 * HALT.hardest * time));
    if (speed) [car.vx, car.vy] = [(car.vx * next) / speed, (car.vy * next) / speed];
    if (!next) [car.skidding, car.spinning] = [false, 0];
  }
}

/** Czy deszcz, który przyszedł w trakcie wyścigu, właśnie nadciąga, pada albo już przeszedł. */
export function frontPhase({ course, cars }: Race): 'before' | 'during' | 'after' {
  const { front } = course.track;
  const passed = front ? cars[0]!.distance - front.at * LAPS * course.length : -1;
  return passed < 0 ? 'before' : isShowery(course.track) && passed > course.length ? 'after' : 'during';
}

/** Ile razy większe są teraz przeszkody tego rodzaju. */
export const growthOf = ({ swell, drifts }: Race, kind: ObstacleKind): number => (kind === 'puddle' || kind === 'ice' ? swell : kind === 'drift' ? drifts : 1);

/** Jaka część wyścigu jest za graczem. */
const progressOf = ({ course, cars }: Race): number => cars[0]!.distance / (LAPS * course.length);

/** Pogoda w trakcie wyścigu: co pada, jak moknie, zamarza i wysycha droga i kiedy robi się noc. */
function soak(race: Race, time: number): void {
  const { course, wetness } = race;
  const { front } = course.track;
  const isOn = frontPhase(race) === 'during';
  const turned = front?.snowAt !== undefined && progressOf(race) >= front.snowAt;
  const rain = isRaining(course.track) || (isOn && bringsRain(front) && !turned);
  const snow = isOn && (front?.kind === 'snow' || !!front?.sleet || turned);
  tell(race, rain, snow);

  if (rain && !race.frozen) race.swell = Math.min(1 + SWELL.most, race.swell + (SWELL.most * time) / SWELL.time);
  else if (!rain && !race.frozen) race.swell = Math.max(1, race.swell - (SWELL.drying * SWELL.most * time) / SWELL.time);
  if (!front) return;
  const toward = (value: number, isUp: boolean, up: number, down = up) => (isUp ? Math.min(1, value + time / up) : Math.max(0, value - time / down));
  race.rain = toward(race.rain, rain, RAIN.time);
  if (bringsRain(front)) race.wetness = toward(wetness, rain, RAIN.soak, RAIN.dry);
  if (snow) {
    // Zaspy są od razu, a nie dopiero, gdy napada.
    if (!race.snowfall) addLate(course, 'drift');
    race.snowfall = toward(race.snowfall, true, RAIN.time);
    race.snow = toward(race.snow, true, SNOW.time);
    race.frozen = toward(race.frozen, true, ICE.time);
    race.drifts = Math.min(SNOW.most, race.drifts + ((SNOW.most - 1) * time) / SNOW.growth);
  }
  if (front.nightAt !== undefined && progressOf(race) >= front.nightAt) {
    if (!race.dusk) race.news = { kind: 'night', time: race.time };
    race.dusk = toward(race.dusk, true, DUSK_TIME);
  }
  // Nowe kałuże działają, gdy już albo jeszcze dobrze je widać. Zamarznięte nie wysychają.
  if (wetness < PUDDLES.from && race.wetness >= PUDDLES.from) addLate(course, 'puddle');
  if (!race.frozen && wetness > PUDDLES.to && race.wetness <= PUDDLES.to) course.track.obstacles = course.track.obstacles!.filter((obstacle) => !course.lateObstacles.includes(obstacle));
}

/** Zapamiętuje, że pogoda się zmieniła, żeby gra mogła o tym powiedzieć. */
function tell(race: Race, rain: boolean, snow: boolean): void {
  const { falls, time, course } = race;
  if (falls.rain === rain && falls.snow === snow) return;
  if (snow && !falls.snow) race.news = { kind: rain ? 'sleet' : falls.rain ? 'freeze' : 'snow', time };
  else if (rain && !falls.rain) race.news = { kind: course.track.front?.kind === 'storm' ? 'storm' : 'rain', time };
  else if (!rain && !snow) race.news = { kind: 'dry', time };
  race.falls = { rain, snow };
}

function addLate({ track, lateObstacles }: Course, wanted: ObstacleKind): void {
  track.obstacles = [...new Set([...(track.obstacles ?? []), ...lateObstacles.filter(({ kind }) => kind === wanted)])];
}

/** Pogoda na drodze: jak bardzo jest mokra i zaśnieżona, od 0 do 1. */
export interface Going {
  wetness: number;
  snow: number;
}

const goingOf = (race: Race): Going => ({ wetness: race.wetness, snow: race.snow });

/** Ile przyczepności zostaje autu przez deszcz i śnieg. Na trasie, na której pada od początku, mokra nawierzchnia jest już wliczona. */
function weatherGrip(track: Track, { wetness, snow }: Going, { hydroplane, winter }: Pick<Car, 'hydroplane' | 'winter'>, surface: Surface): number {
  const damp = isRaining(track) ? 1 : wetness;
  const soaked = surface === 'asphalt' ? SURFACES.wet.grip / SURFACES.asphalt.grip : WET_GRIP;
  const wet = (1 - (1 - soaked) * wetness) * (1 - hydroplane * damp);
  if (!snow) return wet;
  const covered = surface === 'snow' || surface === 'ice' ? SNOW.frozen : surface === 'dirt' || surface === 'mud' || surface === 'dust' ? SNOW.soft : SNOW.asphalt;
  // Deszcz ze śniegiem to lód: prawie nic się go nie trzyma.
  const cold = wet * (1 - (1 - covered) * snow) * (1 - (1 - SNOW.sleet) * Math.min(damp, snow));
  if (!winter) return cold;
  const slush = Math.min(1, 2 * Math.min(damp, snow));
  return 1 - (1 - cold) * (WINTER[winter].snow + (WINTER[winter].sleet - WINTER[winter].snow) * slush);
}

const hydroplaneOf = ({ speed, acceleration }: CarModel): number => HYDROPLANE.grip * Math.max(0, Math.min(1, ((speed + acceleration) / 2 - HYDROPLANE.from) / HYDROPLANE.range));
const winterOf = ({ body }: CarModel): Car['winter'] => (body === 'plow' || body === 'tractor' ? body : null);

/** Śliskość asfaltu pod deszczem i śniegiem, którą auta terenowe czują mniej. */
const looseness = (surface: Surface, { wetness, snow }: Going): number => (surface === 'asphalt' || surface === 'wet' ? Math.max(SURFACES[surface].loose, SURFACES.wet.loose * wetness, 0.8 * snow) : SURFACES[surface].loose);

/** Zakręt i prosta, na których porównuje się auta, i jak mocno każde z nich hamuje. */
const TEST = { radius: 75, bend: 150, straight: 300, brakes: 210 };

/** Ile sekund zajmuje autu zakręt i prosta na tej trasie w takiej pogodzie. Im mniej, tym lepiej auto do nich pasuje. */
export function testTime(model: CarModel, track: Track, going: Going): number {
  const { topSpeed, acceleration, grip, terrain } = performance(model);
  const loose = onLoose(terrain, looseness(track.surface, going));
  const bite = SURFACES[track.surface].grip * (track.grip ?? 1) * grip * loose.grip * weatherGrip(track, going, { hydroplane: hydroplaneOf(model), winter: winterOf(model) }, track.surface);
  const top = topSpeed * SURFACES[track.surface].speed * loose.speed;
  const push = Math.min(acceleration * loose.acceleration, bite);
  const corner = Math.min(top * 0.95, Math.sqrt(bite * TEST.radius));
  let time = TEST.bend / corner;
  let speed = corner;
  const STEPS = 30;
  for (let i = 0; i < STEPS; i++) {
    const left = TEST.straight * (1 - i / STEPS);
    const limit = Math.sqrt(corner ** 2 + 2 * TEST.brakes * left);
    const step = TEST.straight / STEPS / speed;
    speed = Math.min(limit, speed + push * (1 - speed / top) * step);
    time += step;
  }
  return time;
}

/** Numery aut od pierwszego do ostatniego. */
export function finishOrder({ cars }: Race): number[] {
  return cars.map((_, i) => i).sort((a, b) => cars[b]!.distance - cars[a]!.distance);
}

/** Miejsce gracza, od 1. */
export function playerPosition({ cars }: Race): number {
  return cars.filter(({ distance }) => distance > cars[0]!.distance).length + 1;
}

export function playerLap({ cars, course }: Race): number {
  return Math.min(LAPS, Math.max(1, Math.floor(cars[0]!.distance / course.length) + 1));
}

/** Czy gracz jedzie pod prąd. */
export function goesBackwards({ cars, course }: Race): boolean {
  const { vx, vy, place } = cars[0]!;
  const { dx, dy } = sampleAt(course, place.along);
  return vx * dx + vy * dy < -20;
}

function move(race: Race, car: Car, { steer, brake, tuck = false }: Controls, time: number): void {
  const { course, wear, wetness, snow } = race;
  hitObstacle(race, car, time);
  const slick = car.oiled > 0 ? car.slick : 0;
  // Na lodzie auto obraca się dalej tam, gdzie skręca, a na wprost w stronę suchych kół.
  const twist = car.icy * ICE.spin * (Math.abs(car.wheels) > 0.15 ? Math.sign(car.wheels) : car.wadingSide ? -car.wadingSide : Math.sign(car.place.side || 1));
  const isSliding = slick > 0;
  const isOff = isOffRoad(course, car.place);
  const ground = isOff ? course.track.roadside : course.track.surface;
  const surface = SURFACES[ground];
  const loose = onLoose(car.terrain, looseness(ground, race));
  const kind = wearKind(ground);
  const under = WHEELS.map(([front, right]) => (kind && !car.flying ? wearAt(wear, ...wheelSpot(car, front, right)) : 0));
  car.worn = under.reduce((sum, part) => sum + part, 0) / WHEELS.length;
  const rut = kind === 'rut' ? car.worn * (1 - (RUT.terrain * car.terrain) / 20) : 0;
  const rubber = kind === 'rubber' ? 1 + RUBBER * car.worn * (1 - Math.max(wetness, snow)) : 1;
  const traction = rubber * surface.grip * weatherGrip(course.track, goingOf(race), car, ground) * loose.grip * (course.track.grip ?? 1) * car.grip * (1 - PUDDLE.grip * car.wading) * (1 - DRIFTED.grip * car.drifted) * (1 - ICE.grip * car.icy);
  spinWheels(car, traction / (car.acceleration * loose.acceleration), !brake && !(tuck && Math.hypot(car.vx, car.vy) > TUCK.speed), time);
  const grip = traction * (1 - WHEELSPIN.grip * car.spinning) * (car.shoved > 0 ? SHOVE.grip : 1) * (1 - (1 - OIL.grip) * slick) * (tuck ? TUCK.grip : 1);
  car.boost = !car.flying && touchesTurbo(course, car) ? BOOST.time : Math.max(0, car.boost - time);
  const [faster, stronger] = car.boost > 0 ? [BOOST.speed, BOOST.acceleration] : [1, 1];
  car.wheels += Math.max(-STEERING * time, Math.min(STEERING * time, steer * (1 - slick) - car.wheels));
  if (!car.flying) {
    const speed = Math.hypot(car.vx, car.vy);
    // Stojące auto też trochę skręca, żeby dało się odjechać od płotu.
    car.angle += (car.spin * slick + car.wadingSide * car.wading * PUDDLE.pull + twist) * Math.min(1, speed / 60) * time;
    car.angle += car.swing * time;
    if (rut) car.angle += (under[1]! + under[3]! - under[0]! - under[2]!) * 0.5 * RUT.pull * Math.min(1, speed / 60) * time;
    car.angle += (1 - slick) * (1 - ICE.steering * car.icy) * car.wheels * TURN * (tuck ? TUCK.turn : 1) * Math.min(1, 0.35 + speed / 90) * time;

    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    let forward = car.vx * cos + car.vy * sin;
    let sideways = car.vy * cos - car.vx * sin;
    const top = faster * car.topSpeed * (isOff ? car.roadside : surface.speed) * loose.speed;
    // Koła na oleju ani nie napędzają auta, ani nie hamują.
    const hold = (1 - slick) * time;
    forward *= 1 - 0.25 * slick * time;
    if (brake) forward -= Math.sign(forward) * Math.min(Math.abs(forward), BRAKES * hold);
    else if (tuck && forward > TUCK.speed) forward -= Math.min(forward - TUCK.speed, TUCK.brake * hold);
    else forward += (forward < top ? stronger : 1) * car.acceleration * loose.acceleration * (1 - WHEELSPIN.acceleration * car.spinning) * (1 - forward / top) * hold;
    forward -= car.slope * (course.track.gravity ?? GRAVITY) * SLOPE_PULL * time;
    const wading = car.topSpeed * PUDDLE.speed;
    if (car.wading && forward > wading) forward -= Math.min(forward - wading, PUDDLE.drag * car.wading * time);
    const buried = car.topSpeed * DRIFTED.speed;
    if (car.drifted && forward > buried) forward -= Math.min(forward - buried, DRIFTED.drag * car.drifted * time);
    if (forward > car.topSpeed * RUT.speed) forward -= RUT.drag * rut * time;
    const slowed = Math.min(Math.abs(sideways), grip * time);
    sideways -= Math.sign(sideways) * slowed;
    // Część poślizgu zamienia się w jazdę do przodu, więc bokiem też można jechać szybko.
    if (!brake && !isSliding && forward < top) forward += slowed * (tuck ? TUCK.drift : DRIFT) * loose.acceleration;
    car.vx = forward * cos - sideways * sin;
    car.vy = forward * sin + sideways * cos;
    car.skidding = Math.abs(sideways) > SKID || (brake && forward > 40) || (tuck && forward > TUCK.speed + 10) || (isSliding && speed > 40) || (car.spinning > 0.4 && forward < top * 0.7);
    // Ślad zostawiają tylne koła. Gdy boksują, ryją drogę także wtedy, gdy auto ledwo jedzie.
    if (kind && car.skidding && !isSliding && !(kind === 'rubber' && Math.max(wetness, snow) > 0.5)) {
      const distance = Math.max(speed, 60 * car.spinning) * time;
      for (const side of REAR_WHEELS) wearDown(wear, ...wheelSpot(car, REAR_AXLE, side), distance);
    }
  } else {
    car.skidding = false;
    car.angle += car.wheels * TURN * AIR_TURN * time;
  }

  car.x += car.vx * time;
  car.y += car.vy * time;
  updatePlace(course, car);
  stopAtFence(course, car, time);

  const height = heightAt(course, car.place);
  const ahead = heightAt(course, { ...car.place, along: (car.place.along + 2) % course.length });
  const { dx, dy } = sampleAt(course, car.place.along);
  // Nachylenie terenu w osiach trasy: wzdłuż drogi i w prawo.
  const rise = (ahead - height) / 2;
  const tilt = (heightAt(course, { ...car.place, side: car.place.side + 1 }) - heightAt(course, { ...car.place, side: car.place.side - 1 })) / 2;
  const slopeX = rise * dx - tilt * dy;
  const slopeY = rise * dy + tilt * dx;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  car.slope = slopeX * cos + slopeY * sin;
  car.roll = slopeY * cos - slopeX * sin;
  const gravity = course.track.gravity ?? GRAVITY;
  const fast = jumpScale(car);
  // Na rampie auto samo zjeżdża do środka zakrętu, więc przejeżdża go szybciej.
  if (!car.flying) {
    const pull = Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt)) * gravity * RAMP_PULL * time;
    car.vx += pull * dy;
    car.vy -= pull * dx;
  }
  const climb = slopeX * car.vx + slopeY * car.vy;
  // Silniejsze ciążenie przy dużej prędkości daje ten sam tor lotu co przy zwykłej.
  car.vz = Math.min(MAX_LIFT * fast, car.vz) - gravity * fast ** 2 * time;
  car.z += car.vz * time;
  // Auto odrywa się od drogi, gdy ta opada szybciej, niż ono spada, i leci aż do lądowania.
  const wasFlying = car.flying;
  // Na wygiętej rampie auto trzyma się powierzchni. W górę wyrzuca je dopiero krawędź.
  car.flying = wasFlying ? car.z > height : car.vz > climb + 0.5 && !isOnRamp(course, car.place);
  // Na podjeździe pod garb sprężyny dokładają swoje, więc skok jest wyższy, niż wynika z samej prędkości.
  if (car.flying && !wasFlying && climb > 20) car.vz += HOP * Math.hypot(car.vx, car.vy);
  if (!car.flying) {
    car.z = height;
    car.vz = climb;
  }
  const part = Math.min(1, time / LEAN_TIME);
  // W locie auto zadziera przód przy wznoszeniu, opuszcza go przy opadaniu i powoli się prostuje.
  car.pitchShown += ((car.flying ? car.vz / 260 : car.slope) - car.pitchShown) * part;
  car.rollShown += ((car.flying ? 0 : car.roll) - car.rollShown) * (car.flying ? part * 0.25 : part);
}

/** Gdzie na trasie jest punkt odległy od środka auta o tyle w przód i w prawo. */
export function wheelSpot({ x, y, angle }: Car, front: number, right: number): [x: number, y: number] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [x + cos * front - sin * right, y + sin * front + cos * right];
}

/** Czy chociaż jedno koło jest na polu turbo. */
function touchesTurbo(course: Course, car: Car): boolean {
  const { along, side } = car.place;
  return (
    isTurbo(course, car.place) ||
    wheelPlaces(course, car).some(([ahead, right]) => isTurbo(course, { along: (along + ahead + course.length) % course.length, side: side + right }, TIRE))
  );
}

/** Koła względem środka auta w osiach drogi: ile w przód i ile w prawo. */
function wheelPlaces(course: Course, { angle, place }: Car): [ahead: number, right: number][] {
  const { dx, dy } = sampleAt(course, place.along);
  const ahead = Math.cos(angle) * dx + Math.sin(angle) * dy;
  const across = Math.sin(angle) * dx - Math.cos(angle) * dy;
  return WHEELS.map(([front, right]) => [front * ahead - right * across, front * across + right * ahead]);
}

/** Olej, kałuże i dziury działają na każde koło osobno, a w powietrzu na żadne, więc można je też przeskoczyć. */
function hitObstacle(race: Race, car: Car, time: number): void {
  const { course } = race;
  const { along, side } = car.place;
  const under = wheelPlaces(course, car).map(([ahead, right]) =>
    car.flying ? undefined : obstacleAt(course, { along: (along + ahead + course.length) % course.length, side: side + right }, (kind) => growthOf(race, kind)),
  );
  const count = (kind: Obstacle['kind']) => under.filter((obstacle) => obstacle?.kind === kind).length;
  const isIn = (kind: Obstacle['kind'], right: boolean) => under.some((obstacle, i) => obstacle?.kind === kind && WHEELS[i]![1] > 0 === right);
  const [oily, wet, snowy] = [count('oil'), count('puddle'), count('drift')];
  car.stain = oily ? 'oil' : wet ? 'puddle' : snowy ? 'drift' : null;
  if (car.stain) {
    if (car.stain !== 'drift' || !car.winter) car.boost = 0;
    car.stained = [isIn(car.stain, false), isIn(car.stain, true)];
  }
  car.drifted = WET_WHEELS[snowy]! * (car.winter ? WINTER[car.winter].drift : 1);
  if (snowy && car.winter === 'plow') {
    const drifts = under.filter((obstacle) => obstacle?.kind === 'drift');
    race.pushed.push(...new Set(drifts as Obstacle[]));
    car.vx *= PUSHED;
    car.vy *= PUSHED;
    course.track.obstacles = course.track.obstacles!.filter((obstacle) => !drifts.includes(obstacle));
  }
  // Zamarznięta kałuża nie hamuje, tylko znosi.
  car.icy = Math.max(WET_WHEELS[wet]! * race.frozen * (car.winter ? WINTER_ICE : 1), car.icy - time / ICE.after);
  if (car.stain === 'puddle' && race.frozen > 0.5) car.stain = 'ice';
  car.wading = WET_WHEELS[wet]! * (1 - race.frozen);
  car.wadingSide = Number(isIn('puddle', true)) - Number(isIn('puddle', false));
  if (oily) {
    // Obraca dalej w tę stronę, w którą auto właśnie skręca, a na wprost w stronę suchych kół.
    if (!car.oiled) {
      const dry = Number(car.stained[0]) - Number(car.stained[1]);
      car.spin = OIL.spin * Math.sign(Math.abs(car.wheels) > 0.15 ? car.wheels : dry || car.place.side || 1);
      car.slick = 0;
    }
    car.slick = Math.max(car.slick, OILED_WHEELS[oily]!);
    car.oiled = OIL.time;
  } else car.oiled = Math.max(0, car.oiled - time);
  const hole = under.find((obstacle) => obstacle?.kind === 'hole');
  if (!hole) {
    if (!car.flying) car.hole = null;
    return;
  }
  if (car.hole === hole) return;
  car.hole = hole;
  car.boost = 0;
  const part = count('hole') > 1 ? 1 : 0.5;
  const left = 1 - (1 - HOLE.speed) * part;
  car.vx *= left;
  car.vy *= left;
  // Koło po stronie dziury szarpie autem.
  car.angle += HOLE.turn * Math.sign(hole.side - car.place.side);
  car.vz = HOLE.hop * (0.4 + 0.6 * part);
  car.z += 0.1;
  car.flying = true;
}

/** Mocny silnik na słabej przyczepności: koła boksują, a w zakręcie tył wyprzedza przód i auto kręci się dalej, nawet po puszczeniu kierownicy. */
function spinWheels(car: Car, bite: number, isGas: boolean, time: number): void {
  const speed = Math.hypot(car.vx, car.vy);
  const from = WHEELSPIN.from + WHEELSPIN.start * Math.max(0, 1 - speed / 80);
  const wanted = car.canSpin && isGas && !car.flying ? Math.max(0, Math.min(1, (from - bite) / WHEELSPIN.range)) : 0;
  car.spinning += (wanted - car.spinning) * Math.min(1, WHEELSPIN.time * time);
  const push = car.wheels * car.spinning * WHEELSPIN.swing * Math.min(1, speed / 130) ** 2;
  car.swing += (push - car.swing * (WHEELSPIN.settle + WHEELSPIN.recover * (1 - car.spinning))) * time;
}

/** Miękka albo śliska nawierzchnia: auto z dobrą oceną terenową prawie jej nie czuje, a wyścigowe na szosowych oponach ledwo się jej trzyma. */
function onLoose(terrain: number, loose: number): { grip: number; speed: number; acceleration: number } {
  const part = (at1: number, step: number, most: number) => 1 + loose * (Math.min(most, at1 + step * (terrain - 1)) - 1);
  return { grip: part(0.45, 0.042, 1.25), speed: part(0.86, 0.011, 1.03), acceleration: part(0.85, 0.013, 1.06) };
}

/** Ile razy auto jedzie szybciej od prędkości, przy której skoki przestają rosnąć. */
const jumpScale = ({ vx, vy }: Car): number => Math.max(1, Math.hypot(vx, vy) / JUMP_SPEED);

function updatePlace(course: Course, car: Car): void {
  const place = locate(course, car.x, car.y, car.place.along);
  let passed = place.along - car.place.along;
  if (passed < -course.length / 2) passed += course.length;
  if (passed > course.length / 2) passed -= course.length;
  car.distance += passed;
  car.place = place;
}

/** Płot, a na przecięciu tras niewidzialna ściana w tym samym miejscu, więc nie da się skręcić w drugą drogę. */
function stopAtFence(course: Course, car: Car, time: number): void {
  const lip = LIP + (course.track.wider ?? 0);
  const over = Math.abs(car.place.side) - lip;
  if (over <= 0) return;
  const { dx, dy } = sampleAt(course, car.place.along);
  const sign = Math.sign(car.place.side);
  // Wektor od środka drogi w stronę płotu.
  const outX = -dy * sign;
  const outY = dx * sign;
  car.x -= outX * over;
  car.y -= outY * over;
  car.place.side = sign * lip;
  if (isAtCrossing(course, car.place.along)) {
    // Niewidzialnej ściany nie widać, więc sama obraca auto z powrotem w stronę jazdy.
    const turn = wrapAngle(Math.atan2(dy, dx) - car.angle);
    car.angle += Math.max(-WALL_TURN * time, Math.min(WALL_TURN * time, turn));
  }
  const into = car.vx * outX + car.vy * outY;
  if (into <= 0) return;
  if (sign * rampAt(course, car.place.along) > 0.4 && (car.flying || into > LAUNCH.from)) {
    // Krawędź rampy wyrzuca auto w górę, a ono spada z powrotem na rampę.
    car.vx -= (into + LAUNCH.back) * outX;
    car.vy -= (into + LAUNCH.back) * outY;
    if (car.flying) return;
    car.vz = Math.min(LAUNCH.max, LAUNCH.base + into * LAUNCH.part) * jumpScale(car);
    car.z = heightAt(course, car.place) + 0.1;
    car.flying = true;
    return;
  }
  car.vx = (car.vx - 1.3 * into * outX) * 0.98;
  car.vy = (car.vy - 1.3 * into * outY) * 0.98;
}

/** Środki dwóch kół, z których składa się auto przy zderzeniach: przodu i tyłu. */
const BUMPERS = [BUMPER.offset, -BUMPER.offset];

/**
 * Zderzenia: auta zapierają się o siebie i spychają, zamiast odskakiwać. Cięższe i bardziej przyczepne spycha mocniej,
 * a zepchnięte przez chwilę ślizga się na boki.
 */
function collide(cars: Car[], time: number): void {
  for (const car of cars) car.shoved = Math.max(0, car.shoved - time);
  cars.forEach((a, i) => {
    for (const b of cars.slice(i + 1)) if (Math.abs(a.z - b.z) <= 9) bump(a, b);
  });
}

function bump(a: Car, b: Car): void {
  // Styka się ta para zderzaków, która jest najbliżej siebie.
  let distance = Infinity;
  let [nx, ny, armA, armB] = [0, 0, 0, 0];
  for (const front of BUMPERS) {
    for (const other of BUMPERS) {
      const x = b.x + Math.cos(b.angle) * other - a.x - Math.cos(a.angle) * front;
      const y = b.y + Math.sin(b.angle) * other - a.y - Math.sin(a.angle) * front;
      const apart = Math.hypot(x, y) || 0.01;
      if (apart < distance) [distance, nx, ny, armA, armB] = [apart, x / apart, y / apart, front, other];
    }
  }
  const push = 2 * BUMPER.radius - distance;
  if (push <= 0) return;
  // Im silniejsze auto, tym mniejsza część zderzenia przypada na nie.
  const shareA = b.power / (a.power + b.power);
  const shareB = 1 - shareA;
  a.x -= nx * push * shareA;
  a.y -= ny * push * shareA;
  b.x += nx * push * shareB;
  b.y += ny * push * shareB;

  const speedA = a.vx * nx + a.vy * ny;
  const speedB = -(b.vx * nx + b.vy * ny);
  const closing = speedA + speedB;
  if (closing <= 0) return;
  // Napiera to auto, które szybciej jedzie w stronę drugiego. Tylko ono dostaje premię za pchnięcie.
  const isFresh = Math.max(a.shoved, b.shoved) === 0;
  const extra = isFresh && closing > SHOVE.from ? Math.min(SHOVE.max, closing * SHOVE.part) : 0;
  const impulse = closing * (1 + BOUNCE);
  const kickA = impulse * shareA + (speedB > speedA ? extra * 2 * shareA : 0);
  const kickB = impulse * shareB + (speedA >= speedB ? extra * 2 * shareB : 0);
  hit(a, -nx, -ny, kickA, armA, shareA, closing);
  hit(b, nx, ny, kickB, armB, shareB, closing);
}

/** Popycha auto w podanym kierunku. Uderzenie w przód albo tył z boku trochę je też obraca. */
function hit(car: Car, nx: number, ny: number, kick: number, arm: number, share: number, closing: number): void {
  car.vx += nx * kick;
  car.vy += ny * kick;
  const across = Math.cos(car.angle) * ny - Math.sin(car.angle) * nx;
  car.angle += Math.max(-0.06, Math.min(0.06, Math.sign(arm) * across * kick * 0.0035));
  if (closing > 2) car.shoved = Math.max(car.shoved, SHOVE.time * 2 * share);
}

/** Komputer celuje w punkt najszybszego toru przed sobą i zwalnia przed zakrętem, na który jedzie za szybko. */
function autopilot(race: Race, car: Car): Controls {
  const { course, cars, line, rivals: { skill } } = race;
  const { samples, length, track } = course;
  const { along } = car.place;
  const speed = Math.hypot(car.vx, car.vy);
  const { wider = 0 } = track;
  const indexAt = (place: number) => Math.floor((((place + length) % length) / length) * samples.length) % samples.length;
  const reach = 20 + speed * 0.22;
  const ramp = rampAt(course, (along + speed * 0.3) % length);
  // Słabsi kierowcy lubią rampy, a najlepsi wolą ścinać zakręt.
  const isOnShow = car.rampLane > 0 && skill < 0.5 && Math.abs(ramp) > 0.5;
  let lane = isOnShow ? Math.sign(ramp) * (car.rampLane + wider) : line.offsets[indexAt(along + reach)]! * skill + car.lane * (1 - 0.7 * skill);
  for (const other of cars) {
    const gap = other.distance - car.distance;
    // Omija auto, które ma tuż przed sobą.
    if (other !== car && gap > 0 && gap < 45 && Math.abs(other.place.side - lane) < 15) {
      lane = other.place.side > 0 ? other.place.side - 18 : other.place.side + 18;
    }
  }
  lane = avoidObstacles(course, along, 40 + speed * 0.5, lane, (kind) => growthOf(race, kind));
  const target = sampleAt(course, along + reach);
  const angle = Math.atan2(target.y + target.dx * lane - car.y, target.x - target.dy * lane - car.x);
  const turn = wrapAngle(angle - car.angle);

  const onRamp = Math.abs(ramp) * Math.max(0, Math.min(1, (car.place.side * Math.sign(ramp) - wider) / ROAD));
  const safeSpeed = line.speeds[indexAt(along + speed * 0.08)]! * Math.sqrt(car.grip * weatherGrip(track, goingOf(race), car, track.surface)) * (CORNERS.from + CORNERS.skill * skill + CORNERS.ramp * onRamp);
  return { steer: Math.max(-1, Math.min(1, turn * 4)), brake: speed > safeSpeed };
}

/** Tor jazdy obok przeszkody, którą auto ma tuż przed sobą. */
function avoidObstacles({ track, length }: Course, along: number, reach: number, lane: number, growth: (kind: ObstacleKind) => number): number {
  for (const { kind, at, side } of track.obstacles ?? []) {
    const size = OBSTACLES[kind];
    const grown = growth(kind);
    const ahead = at * length - along;
    const room = size.width * grown + 9;
    if (ahead > -size.length * grown && ahead < reach && Math.abs(side - lane) < room) return side > 0 ? side - room : side + room;
  }
  return lane;
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
