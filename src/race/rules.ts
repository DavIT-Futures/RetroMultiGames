import { performance, type CarModel } from './garage';
import { findRacingLine, type RacingLine } from './racingLine';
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
  type Course,
  type Obstacle,
  type Place,
  type Track,
} from './tracks';

export const LAPS = 3;
/** Prędkość i przyspieszenie rywali na trasie o współczynniku 1. */
const RIVAL_SPEED = 165;
const RIVAL_ACCELERATION = 140;
/** Mnożnik przyczepności rywali: dzięki niemu szybciej jadą w zakrętach. */
const RIVAL_GRIP = 1.1;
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
/** Kałuża: do jakiej części prędkości zwalnia auto i jak szybko. */
const PUDDLE = { speed: 0.5, drag: 420 };
/** Dziura: jaka część prędkości zostaje, jak wysoko podrzuca auto i jak mocno je skręca. */
const HOLE = { speed: 0.62, hop: 42, turn: 0.12 };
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
  /** Siła w zderzeniach: rośnie z masą i przyczepnością. */
  power: number;
  /** Ile sekund auto jeszcze się ślizga po zepchnięciu. */
  shoved: number;
  /** Ile sekund auto jeszcze sunie po oleju i nie słucha kierownicy. */
  oiled: number;
  /** W którą stronę i jak szybko obraca się na oleju. */
  spin: number;
  /** Plama, po której auto właśnie jedzie. */
  stain: 'oil' | 'puddle' | null;
  /** Dziura, w którą auto właśnie wpadło, żeby nie wpadało w nią kilka razy. */
  hole: Obstacle | null;
  /** Jaka część prędkości zostaje na poboczu. */
  roadside: number;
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
  line: RacingLine;
  rivals: Skill;
}

/** Umiejętności rywali. */
export interface Skill {
  /** Prędkość jako część zwykłej. */
  pace: number;
  /** Jak dokładnie trzymają się najszybszego toru: 0 to środek drogi, a 1 to idealny przejazd. */
  skill: number;
  /** Jaką część prędkości oddają, gdy są daleko przed graczem. */
  mercy: number;
}

/** Jak szybko rywale wchodzą w zakręty: zwykle, z pełnymi umiejętnościami i na rampie. */
const CORNERS = { from: 0.95, skill: 0.15, ramp: 0.15 };

const RIVALS = [
  { speed: 1.04, lane: -9, rampLane: 30 },
  { speed: 1, lane: 10, rampLane: 0 },
  { speed: 0.95, lane: 0, rampLane: 38 },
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
      oiled: 0,
      spin: 0,
      stain: null,
      hole: null,
      place: { along: course.length + distance, side },
      distance,
      model: carModel,
      baseSpeed: stats.topSpeed,
      ...stats,
      lane,
      rampLane,
    };
    car.z = heightAt(course, car.place);
    return car;
  };
  // Gracz rusza ostatni, żeby miał kogo wyprzedzać.
  // Osiągi rywali zależą od trasy, a nie od auta, którym akurat jadą.
  const rivals = models.map((_, i) => {
    const { speed, lane, rampLane } = RIVALS[(i + round) % RIVALS.length]!;
    return place(i, lane, rampLane, models[i]!, {
      ...performance(models[i]!),
      topSpeed: RIVAL_SPEED * track.rivals * pace * speed,
      acceleration: RIVAL_ACCELERATION,
      grip: RIVAL_GRIP,
    });
  });
  return { course, cars: [place(RIVALS.length, 0, 0, model, performance(model)), ...rivals], time: 0, finished: false, line: findRacingLine(course), rivals: { pace, skill, mercy } };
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
      move(race.course, car, car === player && !race.finished ? controls : autopilot(race, car), time);
    }
    collide(race.cars, time);
    if (race.finished) continue;
    race.time += time;
    if (player!.distance >= LAPS * race.course.length) race.finished = true;
  }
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

function move(course: Course, car: Car, { steer, brake, tuck = false }: Controls, time: number): void {
  hitObstacle(course, car, time);
  const isSliding = car.oiled > 0;
  const isOff = isOffRoad(course, car.place);
  const surface = SURFACES[isOff ? course.track.roadside : course.track.surface];
  const grip = surface.grip * (course.track.grip ?? 1) * car.grip * (car.shoved > 0 ? SHOVE.grip : 1) * (isSliding ? OIL.grip : 1) * (tuck ? TUCK.grip : 1);
  car.boost = !car.flying && isTurbo(course, car.place) ? BOOST.time : Math.max(0, car.boost - time);
  const [faster, stronger] = car.boost > 0 ? [BOOST.speed, BOOST.acceleration] : [1, 1];
  car.wheels += Math.max(-STEERING * time, Math.min(STEERING * time, (isSliding ? 0 : steer) - car.wheels));
  if (!car.flying) {
    const speed = Math.hypot(car.vx, car.vy);
    // Stojące auto też trochę skręca, żeby dało się odjechać od płotu.
    if (isSliding) car.angle += car.spin * Math.min(1, speed / 60) * time;
    else car.angle += car.wheels * TURN * (tuck ? TUCK.turn : 1) * Math.min(1, 0.35 + speed / 90) * time;

    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    let forward = car.vx * cos + car.vy * sin;
    let sideways = car.vy * cos - car.vx * sin;
    const top = faster * car.topSpeed * (isOff ? car.roadside : surface.speed);
    // Na oleju nie działa ani gaz, ani hamulec.
    if (isSliding) forward *= 1 - 0.25 * time;
    else if (brake) forward -= Math.sign(forward) * Math.min(Math.abs(forward), BRAKES * time);
    else if (tuck && forward > TUCK.speed) forward -= Math.min(forward - TUCK.speed, TUCK.brake * time);
    else forward += (forward < top ? stronger : 1) * car.acceleration * (1 - forward / top) * time;
    const wading = car.topSpeed * PUDDLE.speed;
    if (car.stain === 'puddle' && forward > wading) forward -= Math.min(forward - wading, PUDDLE.drag * time);
    const slowed = Math.min(Math.abs(sideways), grip * time);
    sideways -= Math.sign(sideways) * slowed;
    // Część poślizgu zamienia się w jazdę do przodu, więc bokiem też można jechać szybko.
    if (!brake && !isSliding && forward < top) forward += slowed * (tuck ? TUCK.drift : DRIFT);
    car.vx = forward * cos - sideways * sin;
    car.vy = forward * sin + sideways * cos;
    car.skidding = Math.abs(sideways) > SKID || (brake && forward > 40) || (tuck && forward > TUCK.speed + 10) || (isSliding && speed > 40);
  } else {
    car.skidding = false;
    car.angle += car.wheels * TURN * AIR_TURN * time;
  }

  car.x += car.vx * time;
  car.y += car.vy * time;
  updatePlace(course, car);
  stopAtFence(course, car, time);

  const ground = heightAt(course, car.place);
  const ahead = heightAt(course, { ...car.place, along: (car.place.along + 2) % course.length });
  const { dx, dy } = sampleAt(course, car.place.along);
  // Nachylenie terenu w osiach trasy: wzdłuż drogi i w prawo.
  const rise = (ahead - ground) / 2;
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
  car.flying = wasFlying ? car.z > ground : car.vz > climb + 0.5 && !isOnRamp(course, car.place);
  // Na podjeździe pod garb sprężyny dokładają swoje, więc skok jest wyższy, niż wynika z samej prędkości.
  if (car.flying && !wasFlying && climb > 20) car.vz += HOP * Math.hypot(car.vx, car.vy);
  if (!car.flying) {
    car.z = ground;
    car.vz = climb;
  }
  const part = Math.min(1, time / LEAN_TIME);
  // W locie auto zadziera przód przy wznoszeniu, opuszcza go przy opadaniu i powoli się prostuje.
  car.pitchShown += ((car.flying ? car.vz / 260 : car.slope) - car.pitchShown) * part;
  car.rollShown += ((car.flying ? 0 : car.roll) - car.rollShown) * (car.flying ? part * 0.25 : part);
}

/** Olej, kałuże i dziury działają tylko na auto, które ich dotyka, więc można je też przeskoczyć. */
function hitObstacle(course: Course, car: Car, time: number): void {
  const obstacle = car.flying ? undefined : obstacleAt(course, car.place);
  car.stain = obstacle && obstacle.kind !== 'hole' ? obstacle.kind : null;
  if (car.stain) car.boost = 0;
  if (car.stain === 'oil') {
    // Obraca dalej w tę stronę, w którą auto właśnie skręca, a na wprost w stronę brzegu plamy.
    if (!car.oiled) car.spin = OIL.spin * Math.sign(Math.abs(car.wheels) > 0.15 ? car.wheels : car.place.side - obstacle!.side || 1);
    car.oiled = OIL.time;
  } else car.oiled = Math.max(0, car.oiled - time);
  if (obstacle?.kind !== 'hole') {
    if (!car.flying) car.hole = null;
    return;
  }
  if (car.hole === obstacle) return;
  car.hole = obstacle;
  car.boost = 0;
  car.vx *= HOLE.speed;
  car.vy *= HOLE.speed;
  // Koło po stronie dziury szarpie autem.
  car.angle += HOLE.turn * Math.sign(obstacle.side - car.place.side);
  car.vz = HOLE.hop;
  car.z += 0.1;
  car.flying = true;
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
function autopilot({ course, cars, line, rivals: { skill } }: Race, car: Car): Controls {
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
  lane = avoidObstacles(course, along, 40 + speed * 0.5, lane);
  const target = sampleAt(course, along + reach);
  const angle = Math.atan2(target.y + target.dx * lane - car.y, target.x - target.dy * lane - car.x);
  const turn = wrapAngle(angle - car.angle);

  const onRamp = Math.abs(ramp) * Math.max(0, Math.min(1, (car.place.side * Math.sign(ramp) - wider) / ROAD));
  const safeSpeed = line.speeds[indexAt(along + speed * 0.08)]! * Math.sqrt(car.grip) * (CORNERS.from + CORNERS.skill * skill + CORNERS.ramp * onRamp);
  return { steer: Math.max(-1, Math.min(1, turn * 4)), brake: speed > safeSpeed };
}

/** Tor jazdy obok przeszkody, którą auto ma tuż przed sobą. */
function avoidObstacles({ track, length }: Course, along: number, reach: number, lane: number): number {
  for (const { kind, at, side } of track.obstacles ?? []) {
    const size = OBSTACLES[kind];
    const ahead = at * length - along;
    const room = size.width + 9;
    if (ahead > -size.length && ahead < reach && Math.abs(side - lane) < room) return side > 0 ? side - room : side + room;
  }
  return lane;
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
