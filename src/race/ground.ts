import type * as Phaser from 'phaser';
import { LINEAR } from '../pixels';
import { noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ramp, type Rgb } from './paint';
import { drawFan, drawLitter, LIT, streetLamp, type Prop } from './props';
import { bakeTexture, groveAt, growProps, patchAt, LAVA, RAMP_COLORS, TILE, type Scenery } from './scenery';
import { ARROW, DECK_END, FENCE, heightAt, isAtCrossing, LIP, locate, OBSTACLES, rampAt, ROAD, sampleAt, TURBO, type Course, type Obstacle, type Surface, type Track } from './tracks';
import { lookOf, type Look } from './weather';
import { DETAIL, flatY, imageSize, screenY, VIEW, viewHeight } from './view';

export const GROUND_IMAGE = 'race-ground';
const CURB = 4.5;
/** Tak daleko od drogi teren zna jeszcze swoje miejsce na trasie. */
const REACH = 96;
/** Tyle terenu widać jeszcze za górną krawędzią trasy. */
const BEHIND = 88;
const BLACK = toRgb(0x0b0814);

let painted: string | null = null;

/** Trasa w każdej pogodzie to osobny obrazek. */
export const groundKey = ({ id, weather = 'clear', isNight, front }: Track): string => [id, weather, isNight && 'night', front?.nightAt !== undefined && 'lamps'].filter(Boolean).join(' ');

export const isGroundReady = (scene: Phaser.Scene, track: Track): boolean => painted === groundKey(track) && scene.textures.exists(GROUND_IMAGE);

/** Wstawia gotowy obrazek trasy. W pamięci zostaje tylko ostatnia trasa. */
export function addGround(scene: Phaser.Scene, track: Track, canvas: HTMLCanvasElement): void {
  forgetGroundImage(scene);
  scene.textures.addCanvas(GROUND_IMAGE, canvas)!.setFilter(LINEAR);
  painted = groundKey(track);
}

export function forgetGroundImage(scene: Phaser.Scene): void {
  if (scene.textures.exists(GROUND_IMAGE)) scene.textures.remove(GROUND_IMAGE);
  painted = null;
}

/** Pionowy pas dużego obrazka. Miejsca podaje się tak, jakby malowało się po całości, a to, co wypada poza pas, znika. */
class Strip extends Picture {
  constructor(
    readonly left: number,
    width: number,
    height: number,
  ) {
    super(width, height);
  }

  override set(x: number, y: number, color: Rgb, alpha = 1): void {
    super.set(x - this.left, y, color, alpha);
  }
}

export interface GroundPainter {
  width: number;
  height: number;
  /** Maluje pas od jednej kolumny do drugiej i oddaje postęp od 0 do 1. Pas ma po jednej kolumnie zapasu z każdej strony. */
  paint: (from: number, to: number) => Generator<number, ImageData>;
}

/** Zapas po bokach pasa, bo wygładzanie krawędzi zagląda do sąsiednich kolumn. */
export const STRIP_MARGIN = 2;

/** Przygotowuje teren trasy, a potem maluje ją dowolnymi pasami, więc kilka wątków może malować naraz. */
export function prepareGround(course: Course): GroundPainter {
  const { track, samples, length } = course;
  const [fullWidth, fullHeight] = [imageSize(track.width), imageSize(viewHeight(track.height))];
  const { width, height, wider = 0 } = track;
  const scenery = lookOf(track);

  const nearest = findNearest(course);
  const groundTile = bakeTexture(scenery.groundTexture);
  const look: RoadLook = {
    colors: scenery.road,
    tile: bakeTexture(scenery.roadTexture),
    hasLines: track.surface === 'asphalt' || track.surface === 'wet' || track.surface === 'dust',
    ruts: RUTS[track.surface] ?? 0,
  };
  const rampColors = track.surface === 'asphalt' || track.surface === 'wet' || track.surface === 'dust' ? RAMP_COLORS.concrete : RAMP_COLORS.wood;

  /** Najbliższe miejsce trasy albo null z dala od niej. */
  const place = { along: 0, side: 0 };
  const placeAt = (x: number, y: number): typeof place | null => {
    const column = Math.max(0, Math.min(width - 1, Math.round(x)));
    const row = Math.max(0, Math.min(height - 1, Math.round(y)));
    const s = nearest[row * width + column]!;
    if (s < 0) return null;
    // Dokładniejsze miejsce między punktami trasy.
    let best = s;
    let ahead = 0;
    for (let i = s - 2; i <= s + 2; i++) {
      const sample = samples[(i + samples.length) % samples.length]!;
      const part = (x - sample.x) * sample.dx + (y - sample.y) * sample.dy;
      if (i > s - 2 && Math.abs(part) >= Math.abs(ahead)) continue;
      [best, ahead] = [(i + samples.length) % samples.length, part];
    }
    const { x: sx, y: sy, dx, dy } = samples[best]!;
    place.along = ((best * length) / samples.length + ahead + length) % length;
    place.side = (y - sy) * dx - (x - sx) * dy;
    return place;
  };
  const land = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (nearest[y * width + x]! < 0) continue;
      const at = placeAt(x, y)!;
      land[y * width + x] = heightAt(course, at);
    }
  }
  // Rozmycie wygładza zbocza tam, gdzie odcinki trasy stykają się pod kątem.
  smoothLand(land, width, height, 1);
  smoothLand(land, width, height, width);
  const landAt = (x: number, y: number): number => {
    if (y < 0 || y >= height - 1 || x >= width - 1) return 0;
    const [left, top] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - left, y - top];
    const i = top * width + left;
    return (land[i]! * (1 - u) + land[i + 1]! * u) * (1 - v) + (land[i + width]! * (1 - u) + land[i + width + 1]! * u) * v;
  };

  const water = floodPools(scenery, nearest, course);
  const relief = bumpLand(scenery, width, height);
  const poolAt = (x: number, y: number): number => (water ? between(water, width, height, x, y) : -1);

  const clearance = clearanceIn(nearest, course);
  /** Czy to miejsce zasłania rampa albo garb, który stoi bliżej patrzącego. */
  const isHidden = (x: number, y: number): boolean => [6, 12, 18, 24, 30, 36].some((ahead) => landAt(x, y + ahead) > ahead - 5);
  const canStand = (x: number, y: number, room: number): boolean => clearance(x, y) >= room && !isHidden(x, y);
  const things = [...fenceStrips(course, scenery, clearance), ...fans(course, (x, y) => (poolAt(x, y) > -0.08 ? -1 : clearance(x, y))), ...scatter(scenery, course, poolAt, clearance, canStand), ...strewLitter(scenery, course, poolAt, canStand)];
  const lamps = scenery.isLit ? placeLamps(course) : [];
  things.push(...lamps.map(({ thing }) => thing));
  // Od najdalszych do najbliższych, żeby bliższe zasłaniały dalsze.
  things.sort((a, b) => a.y - b.y);
  const light = scenery.shade ? shineLamps(lamps, width, viewHeight(height)) : null;

  function* paint(start: number, end: number): Generator<number, ImageData> {
    const [from, to] = [Math.max(0, start - STRIP_MARGIN), Math.min(fullWidth, end + STRIP_MARGIN)];
    const picture = new Strip(start - STRIP_MARGIN, end - start + 2 * STRIP_MARGIN, fullHeight);
    // Każda kolumna obrazu idzie z głębi do przodu, a bliższe zbocza zasłaniają to, co za nimi.
    const seen = new Float32Array(fullHeight);
    for (let column = from; column < to; column++) {
      const x = (column + 0.5) / DETAIL;
      let lastY = flatY(0);
      let lastRow = 0;
      for (let y = lastY; lastRow < fullHeight && y < height + 60; y += 0.4) {
        const row = screenY(y, landAt(x, y)) * DETAIL;
        for (let r = Math.max(0, Math.ceil(lastRow - 0.5)); r < Math.min(fullHeight, row - 0.5); r++) {
          seen[r] = lastY + ((y - lastY) * (r + 0.5 - lastRow)) / (row - lastRow);
        }
        [lastY, lastRow] = [y, row];
      }
      for (let row = 0; row < fullHeight; row++) {
        const y = seen[row]!;
        const z = landAt(x, y);
        // Zbocza zwrócone w lewo i w głąb ekranu są jasne, a przeciwne ciemne.
        // Na dno doliny dociera mniej światła.
        const slope = Math.abs(z) > 0.05 ? Math.max(-0.34, Math.min(0.28, (landAt(x + 2, y) - z + landAt(x, y + 2) - z) * 0.3)) + Math.max(-0.24, Math.min(0, z * 0.013)) : 0;
        const at = y >= 0 ? placeAt(x, y) : null;
        // Odległości od drogi liczą się jak na wąskiej trasie.
        const away = at ? Math.abs(at.side) - wider : Infinity;
        if (at && away <= DECK_END + 3) {
          const ramp = rampAt(course, at.along);
          const outward = at.side * Math.sign(ramp) - wider;
          // Rampa zaczyna się tam, gdzie wyrasta z drogi, a jej początek i koniec są ścięte.
          if (Math.abs(ramp) > 0.12 && outward > ROAD - 12 * Math.abs(ramp)) {
            paintRamp(picture, scenery, rampColors, column, row, at.along, outward, slope);
            continue;
          }
        }
        if (at && away <= ROAD) {
          paintRoad(picture, scenery, look, column, row, at.along, at.side, course, slope);
        } else if (at && away <= ROAD + CURB) paintCurb(picture, scenery, column, row, at.along, (away - ROAD) / CURB, slope);
        else {
          const depth = away > FENCE + 6 ? poolAt(x, y) : -1;
          if (depth > 0) paintPool(picture, scenery, column, row, depth);
          else paintLand(picture, scenery, groundTile, column, row, x, y, away, slope + between(relief, width, height, x, y), depth);
        }
      }
      if ((column - from) % 40 === 39) yield (0.9 * (column - from)) / (to - from);
    }

    for (const { left, right, draw } of things) if (right >= from && left < to) draw(picture);
    yield 0.94;
    for (const progress of picture.smoothEdges()) yield 0.94 + 0.04 * progress;
    if (scenery.shade) {
      for (let row = 0; row < fullHeight; row++) {
        const line = Math.floor(row / DETAIL) * width;
        picture.darken(row, scenery.shade, (x) => light![line + Math.floor((x + picture.left) / DETAIL)] ?? 0, GLOWING);
      }
    }
    return picture.image;
  }
  return { width: fullWidth, height: fullHeight, paint };
}

interface Lamp {
  /** Środek plamy światła na obrazku, w jednostkach trasy. */
  x: number;
  row: number;
  thing: Thing;
}

/** Co ile jednostek stoi latarnia i jak daleko świeci. */
const LAMP_GAP = 118;
export const LAMP_REACH = 66;

/** Latarnie tuż za płotem, na przemian po obu stronach drogi. Nie stoją na rampach ani na drugiej z przecinających się dróg. */
function placeLamps(course: Course): Lamp[] {
  const { length, track } = course;
  const { wider = 0 } = track;
  const lamps: Lamp[] = [];
  const count = Math.floor(length / LAMP_GAP);
  for (let i = 0; i < count; i++) {
    const along = ((i + 0.5) * length) / count;
    const { x, y, dx, dy } = sampleAt(course, along);
    const wanted = i % 2 ? 1 : -1;
    const side = [wanted, -wanted].find((sign) => {
      const away = sign * (FENCE + wider + 3);
      return rampAt(course, along) * sign < 0.05 && !isOnOtherRoad(course, x - dy * away, y + dx * away, along, FENCE + wider);
    });
    if (!side) continue;
    const at = (away: number) => ({ x: x - dy * away * side, y: y + dx * away * side, z: heightAt(course, { along, side: away * side }) });
    const [foot, pool] = [at(FENCE + wider + 3), at(ROAD + wider - 14)];
    const lamp = streetLamp(foot.x < pool.x ? 1 : -1);
    const [left, top] = [Math.round(foot.x * DETAIL) - lamp.baseX, Math.round(screenY(foot.y, foot.z) * DETAIL) - lamp.baseY];
    lamps.push({ x: pool.x, row: screenY(pool.y, pool.z), thing: { y: foot.y, left, right: left + lamp.picture.width, draw: (picture) => picture.paste(lamp.picture, left, top) } });
  }
  return lamps;
}

/** Miejsca, na które świecą latarnie, w jednostkach obrazka. */
export const lampSpots = (course: Course): { x: number; y: number }[] => placeLamps(course).map(({ x, row }) => ({ x, y: row }));

/** Ile światła lamp dociera do każdej jednostki obrazka, od 0 do 1. */
function shineLamps(lamps: Lamp[], width: number, height: number): Float32Array {
  const light = new Float32Array(width * height);
  for (const { x, row } of lamps) {
    for (let j = Math.max(0, Math.ceil(row - LAMP_REACH * VIEW)); j < Math.min(height, row + LAMP_REACH * VIEW); j++) {
      for (let i = Math.max(0, Math.ceil(x - LAMP_REACH)); i < Math.min(width, x + LAMP_REACH); i++) {
        const near = 1 - Math.hypot(i - x, (j - row) / VIEW) / LAMP_REACH;
        if (near > 0) light[j * width + i] = Math.min(0.92, light[j * width + i]! + near ** 1.5 * 0.95);
      }
    }
  }
  return light;
}

/** Pole turbo: ciemna płyta w świecącej ramce, a na niej jasne strzałki w stronę jazdy. */
function paintTurbo(picture: Picture, column: number, row: number, ahead: number, across: number, texture: number): void {
  const away = Math.abs(across);
  const edge = Math.min(TURBO.length - Math.abs(ahead), TURBO.width - away);
  // Odległość od najbliższej strzałki: 0 na jej środku.
  const wave = (((ahead + away * 0.9 + 60) % 11) - 5.5) / 5.5;
  const isArrow = away < TURBO.width - 2.6 && edge > 1.8 && Math.abs(wave) < 0.5;
  const glow = isArrow ? 0.95 - Math.abs(wave) * 0.5 + (ahead / TURBO.length) * 0.12 : edge < 1.2 ? 0.8 : 0.1 + Math.max(0, 0.75 - Math.abs(wave)) * 0.5;
  picture.set(column, row, shade(TURBO_COLORS, glow + (texture - 0.5) * 0.12, column, row));
}

const TURBO_COLORS = ramp(0x140c3c, 0x3c2c9c, 0x1c9cd8, 0x5cf4e8, 0xf4ffff);
/** Barwy, które świecą w nocy: okna, lampy, lawa i pola turbo. */
const GLOWING: ReadonlySet<number> = new Set([...LIT, ...LAVA, ...TURBO_COLORS.slice(9)].map(([red, green, blue]) => (Math.round(red) << 16) | (Math.round(green) << 8) | Math.round(blue)));

interface RoadLook {
  colors: Ramp;
  tile: Float32Array;
  /** Czy są na niej namalowane pasy. */
  hasLines: boolean;
  /** Jak głębokie są koleiny. */
  ruts: number;
}

const RUTS: Partial<Record<Surface, number>> = { sand: 0.2, snow: 0.2, mud: 0.26, dirt: 0.1 };

/** Koleiny w miękkiej nawierzchni: rowki, które łagodnie wędrują w poprzek drogi, z brzegiem w cieniu i brzegiem w świetle. */
function rutLight(along: number, side: number, length: number): number {
  let light = 0;
  for (let i = 0; i < 6; i++) {
    // Pełna liczba fal na okrążenie, żeby na mecie rowki się zeszły.
    const wander = Math.sin((along / length) * Math.PI * 2 * (3 + i * 2) + i * 2.1) * 4 + Math.sin((along / length) * Math.PI * 2 * (11 + i) + i) * 1.6;
    const across = (side - (i - 2.5) * 8.6 - wander) / 1.7;
    if (Math.abs(across) < 2.6) light += (across * 0.9 - 0.45) * Math.exp(-across * across);
  }
  return light;
}

/** Rampa: płyty ze szwami, kolorowa krawędź, podest z desek i tylna ściana na słupach. */
function paintRamp(picture: Picture, { curbs }: Scenery, colors: Ramp, column: number, row: number, along: number, outward: number, slope: number): void {
  const grain = (random(column, row) - 0.5) * 0.1;
  if (outward > DECK_END - 0.8) {
    const isPost = along % 14 < 2.4;
    const isBrace = Math.abs((along % 14) - 7 - (row % 24) / 4 + 3) < 0.8;
    picture.set(column, row, shade(colors, (isPost ? 0.5 : isBrace ? 0.36 : 0.13) + grain, column, row));
  } else if (outward > LIP + 1.5) {
    const joint = along % 4 < 0.5 ? -0.25 : 0;
    picture.set(column, row, shade(colors, 0.52 + joint + grain, column, row));
  } else if (outward > LIP - 2) {
    const light = 0.85 - Math.abs(outward - LIP + 0.6) * 0.18;
    picture.set(column, row, shade(curbs[Math.floor(along / 12) % 2]!, light + grain, column, row));
  } else {
    const isSeam = along % 24 < 0.7 || Math.abs((outward - ROAD + 4) % 9) < 0.5;
    const climb = smoothstep(ROAD - 12, LIP, outward);
    const tyres = noise(along / 26, Math.floor(outward / 3) * 5) > 0.62 && outward % 3 < 1.2 ? -0.14 : 0;
    // Od dołu do krawędzi rampa jaśnieje, dzięki czemu widać, że się wygina.
    picture.set(column, row, shade(colors, 0.34 + climb * 0.4 + slope * 0.55 + tyres + grain - (isSeam ? 0.2 : 0), column, row));
  }
}

function paintRoad(picture: Picture, { line, lanes, rain, isSoaked }: Scenery, { colors, tile, hasLines, ruts }: RoadLook, column: number, row: number, along: number, side: number, course: Course, slope: number): void {
  const { length, track } = course;
  const bank = rampAt(course, along) * 17;
  const away = Math.abs(side);
  const texture = tile[(row % TILE) * TILE + (column % TILE)]!;
  // Środkiem i po torze jazdy droga jest ciemniejsza od gumy, a przy brzegach zakurzona.
  const rubber = -0.13 * Math.exp(-(((away - 9) / 6) ** 2));
  const road = ROAD + (track.wider ?? 0);
  const edge = smoothstep(road - 7, road, away) * 0.1;
  // Na zakrętach są ślady z dawnych wyścigów: pary wąskich pasów, które zaczynają się i kończą w różnych miejscach.
  let marks = 0;
  if (Math.abs(bank) > 4) {
    const outward = side * Math.sign(bank) + Math.sin(along / 37) * 5;
    const lane = Math.floor((outward + 60) / 9);
    const across = (outward + 60) % 9;
    const isTyre = Math.abs(across - 1.5) < 0.75 || Math.abs(across - 7) < 0.75;
    if (isTyre && noise(along / 24, lane * 7) > 0.46) marks = -0.17 * smoothstep(4, 10, Math.abs(bank));
  }
  const light = marks + 0.44 + (texture - 0.5) * 0.7 + (ruts ? rutLight(along, side, length) * ruts : rubber) + edge + slope;
  const start = along > length / 2 ? along - length : along;
  if (Math.abs(start) < 6) {
    const isWhite = (Math.floor((side + 60) / 4) + Math.floor((start + 60) / 4)) % 2 === 0;
    picture.set(column, row, shade(WHITE_PAINT, (isWhite ? 0.92 : 0.06) + (texture - 0.5) * 0.3 + slope, column, row));
    return;
  }
  picture.set(column, row, shade(colors, light + (rain ? sheen(column, row, away / road) - (isSoaked ? 0.13 : 0) : 0), column, row));
  // Strzałki na podjeździe pod garb zapowiadają skok.
  const isArrow = away < 13 && course.humps.some((hump) => {
    const before = hump.at * length - along;
    return hump.isJump && before > 3 && before < hump.length / 2 - 4 && (before - away * 0.8 + 15) % 15 < 4.5;
  });
  if (isArrow && texture > 0.3) picture.set(column, row, shade(line, 0.66 + slope, column, row), 0.85);
  if (paintArrow(picture, column, row, course, along, side, slope + (texture - 0.5) * 0.3)) return;
  const isEdgeLine = away > road - 3 && away < road - 1.8;
  // Na autostradzie przerywane linie dzielą całą szerokość na równe pasy, a na zwykłej drodze jest jedna.
  const span = 2 * road - 5;
  const lane = lanes ? ((side + span / 2) / span) * Math.round(span / LANE) : 0;
  const isMiddle = (lanes ? away < span / 2 - 4 && (Math.abs(lane - Math.round(lane)) * span) / Math.round(span / LANE) < 0.8 : away < 0.7) && along % 30 < 13;
  // Pola startowe przed linią.
  const gridRow = Math.floor((-start - 10) / 26);
  const inBox = gridRow >= 0 && gridRow < 4 && Math.abs(side - (gridRow % 2 ? 13 : -13)) < 8;
  const isBox = inBox && ((-start - 10) % 26 < 1.2 || Math.abs(Math.abs(side - (gridRow % 2 ? 13 : -13)) - 7.4) < 0.6) && (-start - 10) % 26 < 9;
  // Farba jest miejscami starta.
  const turbo = track.turbos.find((pad) => Math.abs(along - pad.at * length) < TURBO.length && Math.abs(side - pad.side) < TURBO.width);
  if (turbo) {
    paintTurbo(picture, column, row, along - turbo.at * length, side - turbo.side, texture);
    return;
  }
  if (track.obstacles?.some((obstacle) => paintObstacle(picture, column, row, course, obstacle, along, side, colors, light))) return;
  if (!isArrow && (isBox || (hasLines && (isEdgeLine || isMiddle))) && texture + random(column, row) * 0.3 > 0.5) picture.set(column, row, shade(line, 0.62 + slope, column, row), 0.8);
}

/** Szerokość pasa ruchu na autostradzie. */
const LANE = 21;

/** Połysk mokrej drogi: pionowe smugi odbitego nieba i płytkie, jasne rozlewiska. */
function sheen(column: number, row: number, edge: number): number {
  const streak = noise(column / 7, row / 46) - 0.5;
  const film = noise(column / 58 + 40, row / 30);
  const isRim = Math.abs(film - 0.63) < 0.012;
  return streak * 0.24 + (film > 0.63 ? 0.13 + (noise(column / 5, row / 24 + 90) - 0.5) * 0.24 : -0.05) + (isRim ? 0.16 : 0) + edge * 0.03;
}

/** Duża strzałka w stronę jazdy przy przecięciu: biała z ciemną obwódką, więc widać ją na każdej nawierzchni. */
function paintArrow(picture: Picture, column: number, row: number, { arrows, length }: Course, along: number, side: number, light: number): boolean {
  const away = Math.abs(side);
  if (away > ARROW) return false;
  const isIn = (ahead: number, margin: number) =>
    (ahead > -margin && ahead < ARROW + margin * 1.6 && away < (ARROW + margin * 1.6 - ahead) * 0.86) || (ahead <= 0 && ahead > -ARROW - margin && away < 4.6 + margin);
  for (const at of arrows) {
    const ahead = ((along - at + 1.5 * length) % length) - length / 2;
    if (Math.abs(ahead) > ARROW + 4 || !isIn(ahead, 1.8)) continue;
    picture.set(column, row, shade(WHITE_PAINT, (isIn(ahead, 0) ? 0.9 : 0.08) + light, column, row));
    return true;
  }
  return false;
}

const OIL_COLORS = ramp(0x050407, 0x100e14, 0x2c2a34, 0x5c5a68);
const ICE_COLORS = ramp(0x4c88b4, 0x7cb8dc, 0xa8dcf0, 0xdcf6ff, 0xffffff);
const DRIFT_COLORS = ramp(0x6c84b8, 0x94aed8, 0xc4d8f0, 0xeaf4fe, 0xffffff);
const PUDDLE_COLORS = ramp(0x123c70, 0x2470b0, 0x58b4e4, 0xb8ecfc, 0xffffff);

/** Maluje kawałek przeszkody i mówi, czy ona tu jest. Brzeg ma nierówny, ale trzyma się miejsca, które działa na auta. */
function paintObstacle(picture: Picture, column: number, row: number, course: Course, { kind, at, side }: Obstacle, along: number, across: number, road: Ramp, light: number): boolean {
  if (kind === 'hole') return paintHole(picture, column, row, course, at, side, along, across, road, light);
  const { length: long, width } = OBSTACLES[kind];
  const u = (along - at * course.length) / long;
  const v = (across - side) / width;
  const away = Math.hypot(u, v);
  if (away > 1.9) return false;
  const angle = Math.atan2(v, u);
  const seed = at * 977;
  const wobble = (noise(Math.cos(angle) * 1.7 + seed, Math.sin(angle) * 1.7 + 9) - 0.5) * 0.36;
  const depth = away + wobble;
  const grain = (random(column, row) - 0.5) * 0.08;
  // Kilka kropel obok plamy.
  const isDrop = depth > 1.12 && depth < 1.5 && noise(column / 5 + seed, row / 4) > 0.8;
  if (depth > 1 && !isDrop) return false;
  if (kind === 'oil') {
    // Czarna plama z cieńszym brzegiem i jednym miękkim odblaskiem.
    const shine = Math.exp(-(((u + 0.3) / 0.45) ** 2 + ((v + 0.35) / 0.22) ** 2)) * 0.45;
    picture.set(column, row, shade(OIL_COLORS, 0.08 + (depth > 0.93 ? 0.55 : shine) + grain, column, row));
    return true;
  }
  if (kind === 'drift') {
    // Usypany kopiec: światło pada z lewej z góry, więc prawy dolny stok jest w niebieskawym cieniu.
    const slope = (-u * 0.35 - v * 0.75) * Math.sqrt(Math.max(0, Math.min(1, depth)));
    const lumps = noise(column / 11 + seed, row / 8) - 0.5;
    picture.set(column, row, shade(DRIFT_COLORS, 0.72 + slope * 0.4 + lumps * 0.3 - (depth > 0.86 ? 0.22 : 0) + grain * 0.6, column, row));
    return true;
  }
  if (kind === 'ice') {
    // Gładka tafla z jasnym, oszronionym brzegiem i białymi pęknięciami.
    const crack = Math.abs(noise(column / 26 + seed, row / 15) - 0.5) < 0.016 || Math.abs(noise(column / 15 + 60, row / 30 + seed) - 0.5) < 0.012;
    const shine = Math.max(0, 1 - Math.abs(u * 0.7 + v + 0.25) * 4) * 0.22;
    picture.set(column, row, shade(ICE_COLORS, 0.42 + shine + (depth > 0.8 ? 0.34 : 0) + (crack ? 0.36 : 0) + (noise(column / 30, row / 18) - 0.5) * 0.3 + grain * 0.4, column, row));
    return true;
  }
  const waves = noise(column / 9 + noise(row / 12, column / 26) * 3, row / 3.2 + seed);
  const rim = depth > 0.9 ? 0.4 : depth > 0.78 ? 0.14 : 0;
  picture.set(column, row, shade(PUDDLE_COLORS, 0.32 + rim + (waves > 0.7 ? 0.36 : 0) + (waves - 0.5) * 0.2 + grain, column, row));
  return true;
}

/** Co ile pikseli liczy się dokładne miejsce na obrazku kałuży. */
const PUDDLE_GRID = 8;

/** Obrazek kałuży albo zaspy, która rośnie w trakcie wyścigu, i jego środek w jednostkach trasy. */
export function paintGrowing(scene: Phaser.Scene, course: Course, puddle: Obstacle, name: string): { x: number; y: number } {
  const { at, side } = puddle;
  const along = at * course.length;
  const middle = sampleAt(course, along);
  const [x, y] = [middle.x - middle.dy * side, middle.y + middle.dx * side];
  const reach = OBSTACLES[puddle.kind].length * 1.6;
  const left = Math.round((x - reach) * DETAIL);
  const top = Math.round((screenY(y, heightAt(course, { along, side })) - reach) * DETAIL);
  const size = Math.round((2 * reach * DETAIL) / PUDDLE_GRID) * PUDDLE_GRID;
  const center = { x: (left + size / 2) / DETAIL, y: (top + size / 2) / DETAIL };
  if (scene.textures.exists(name)) return center;
  const picture = new Picture(size, size);
  // Miejsce na drodze liczy się dokładnie tylko w węzłach siatki, a między nimi z nich, żeby obrazek powstał od razu.
  const nodes = size / PUDDLE_GRID + 1;
  const places = Array.from({ length: nodes ** 2 }, (_, i) => {
    const px = (left + (i % nodes) * PUDDLE_GRID) / DETAIL;
    let place = { along, side };
    // Miejsce zależy od wysokości, a wysokość od miejsca, więc trzeba je przybliżyć w kilku krokach.
    for (let step = 0; step < 3; step++) place = locate(course, px, flatY((top + Math.floor(i / nodes) * PUDDLE_GRID) / DETAIL) + heightAt(course, place), along, 14);
    // Przy linii startu droga liczy się od nowa.
    return { along: along + ((((place.along - along + course.length * 1.5) % course.length) + course.length) % course.length) - course.length / 2, side: place.side };
  });
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [x, y] = [(column + 0.5) / PUDDLE_GRID, (row + 0.5) / PUDDLE_GRID];
      const [i, right, down] = [Math.floor(y) * nodes + Math.floor(x), x % 1, y % 1];
      const between = (part: 'along' | 'side') =>
        (places[i]![part] * (1 - right) + places[i + 1]![part] * right) * (1 - down) + (places[i + nodes]![part] * (1 - right) + places[i + nodes + 1]![part] * right) * down;
      paintObstacle(picture, column, row, course, puddle, between('along'), between('side'), PUDDLE_COLORS, 0);
    }
  }
  picture.smooth().addTo(scene, name);
  return center;
}

/** Głębokość dziury w jednostkach trasy. */
const HOLE_DEPTH = 5;

/** Dziura w drodze: wyłamany brzeg, ściana z warstwami, zacienione dno z gruzem, a wokół pęknięcia i okruchy. Wszystko w barwach drogi. */
function paintHole(picture: Picture, column: number, row: number, course: Course, at: number, side: number, along: number, across: number, road: Ramp, light: number): boolean {
  const { length: long, width } = OBSTACLES.hole;
  const [u, v] = [along - at * course.length, across - side];
  if (Math.hypot(u / long, v / width) > 2.2) return false;
  const { dx, dy } = sampleAt(course, at * course.length);
  // To samo miejsce w układzie ekranu: x w prawo, y w dół.
  const [x, y] = [u * dx - v * dy, u * dy + v * dx];
  const seed = Math.floor(at * 9973);
  /** Odległość od środka: brzeg wyłamanego asfaltu jest tam, gdzie wychodzi 1. */
  const reach = (px: number, py: number): number => {
    const turn = (Math.atan2(py, px) / (Math.PI * 2) + 1) * 9;
    const corner = Math.floor(turn);
    const from = random(corner % 9, seed);
    const to = random((corner + 1) % 9, seed);
    return Math.hypot(px / long, py / width) / (0.84 + (from + (to - from) * (turn - corner)) * 0.36);
  };
  const paint = (value: number) => {
    picture.set(column, row, shade(road, value, column, row));
    return true;
  };
  const grain = (random(column, row) - 0.5) * 0.1;
  const edge = reach(x, y);
  if (edge > 1) {
    // Brzeg od strony patrzącego łapie światło, a dalej idą pęknięcia i leżą okruchy.
    if (edge < 1.1) return paint(light + (x + y > 0 ? 0.3 : 0.1) + grain);
    for (let i = 0; i < 9; i++) {
      const angle = (i + random(i, seed + 1)) * 0.7;
      const away = (1.25 + random(i, seed + 2) * 0.6) * long;
      const [cx, cy, size] = [x - Math.cos(angle) * away, y - Math.sin(angle) * away, 0.6 + random(i, seed + 3) * 1.1];
      const chunk = (px: number, py: number) => Math.abs(px) + Math.abs(py) * 1.3 + Math.abs(px - py) * 0.4 < size * 1.5;
      if (chunk(cx, cy)) return paint(light + 0.24 - (cx + cy) * 0.14 + grain);
      if (chunk(cx - 0.8, cy - 0.8)) return paint(light - 0.32);
    }
    const spoke = (Math.atan2(y, x) / (Math.PI * 2) + 1) * 7 + (noise(edge * 5, seed) - 0.5) * 0.7;
    const crack = Math.abs((spoke % 1) - 0.5) * edge;
    const until = 1.3 + random(Math.floor(spoke) % 7, seed + 5) * 0.8;
    if (edge < until && crack < 0.045 * (1 - (edge - 1) / (until - 1)) + 0.012) return paint(light - 0.36);
    return false;
  }
  // Wzrok schodzi w głąb ekranu: im niżej, tym dalszy punkt widać. Jeśli trafi w brzeg, to widać ścianę.
  for (let deep = 0; deep < HOLE_DEPTH; deep += 0.3) {
    if (reach(x, y - deep) <= 1) continue;
    const isCrust = deep < 1.5;
    const stones = noise(column / 3.4, row / 2.6 + seed) > 0.62 ? 0.14 : 0;
    return paint(light + (isCrust ? 0.06 : -0.16 - deep * 0.035 + stones) - x * 0.012 + grain);
  }
  const floor = y - HOLE_DEPTH;
  // Światło pada z lewej od góry, więc cień brzegu leży na lewej części dna.
  const isShaded = reach(x - HOLE_DEPTH * 0.75, floor - HOLE_DEPTH * 0.5) > 1;
  const pebble = noise(x * 0.9 + seed, floor * 1.2) - noise(x * 0.9 + seed + 0.45, floor * 1.2 + 0.5);
  return paint(light - (isShaded ? 0.36 : 0.12) + pebble * 0.55 + grain);
}

const WHITE_PAINT: Ramp = Array.from({ length: 20 }, (_, i) => [20 + i * 12, 18 + i * 12, 30 + i * 11.5] as const);

function paintCurb(picture: Picture, { curbs }: Scenery, column: number, row: number, along: number, across: number, slope: number): void {
  const colors = curbs[Math.floor(along / 9) % 2]!;
  const joint = along % 9 < 0.7 ? -0.22 : 0;
  // Zaokrąglony krawężnik.
  const light = 0.72 - Math.abs(across - 0.4) * 0.7 + joint + slope + (random(column, row) - 0.5) * 0.12;
  picture.set(column, row, shade(colors, light, column, row));
}

function paintLand(picture: Picture, { ground, patch, verge, pool, grove }: Scenery, tile: Float32Array, column: number, row: number, x: number, y: number, away: number, slope: number, depth: number): void {
  const texture = tile[(row % TILE) * TILE + (column % TILE)]!;
  const wide = noise(x / 90 + 3, y / 90) - 0.5;
  // Tuż za krawężnikiem jest cień, dalej wydeptany pas o nierównym brzegu.
  const shadow = away < ROAD + CURB + 1.2 ? -0.22 : 0;
  const worn = away < ROAD + 24 && away - ROAD - CURB < 2 + noise(x / 9, y / 9) * 9 + noise(x / 3, y / 3) * 6;
  const isShore = depth > -0.13 && pool;
  const light = texture + wide * 0.16 + shadow + slope;
  if (isShore) {
    picture.set(column, row, blend(shade(ground, light), shade(pool.edge, light), smoothstep(-0.13, -0.07, depth)));
    return;
  }
  // Trawa przechodzi w łaty innej trawy, a przy lasach w ściółkę.
  const part = worn ? 0 : patchAt(x, y);
  const color = shade(worn ? verge : ground, light);
  const mixed = part > 0.02 ? blend(color, shade(patch, light), Math.min(1, part)) : color;
  const wood = !worn && away > FENCE ? groveAt(x, y) : 0;
  picture.set(column, row, wood > 0.02 ? blend(mixed, shade(grove.floor, light), Math.min(1, wood)) : mixed);
}

const blend = (a: Rgb, b: Rgb, part: number): Rgb => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];

function paintPool(picture: Picture, { pool }: Scenery, column: number, row: number, depth: number): void {
  const { colors, glow } = pool!;
  const waves = noise(column / 11 + noise(row / 14, column / 30) * 3, row / 3.8);
  // Przy brzegu jest płytko i jasno, a lawa jest najjaśniejsza na środku.
  const base = glow ? 0.25 + Math.min(0.4, depth) + (noise(column / 26, row / 18) - 0.5) * 0.3 : 0.6 - smoothstep(0, 0.7, depth) * 0.42 + (noise(column / 60, row / 34) - 0.5) * 0.16;
  const crest = waves > 0.76 ? 0.26 : 0;
  // Piana przy samym brzegu, a za nią druga, przerywana fala.
  const lap = depth - noise(column / 16, row / 11) * 0.05;
  const isSecond = lap > 0.1 && lap < 0.125 && noise(column / 20, row / 14 + 40) > 0.4;
  const bank = lap < 0.02 ? (glow ? -0.25 : 0.42) : isSecond && !glow ? 0.3 : 0;
  picture.set(column, row, shade(colors, base + (waves - 0.5) * 0.24 + crest + bank, column, row));
}

/** Siatka wartości co jednostkę trasy, razem z terenem za jej górną krawędzią. */
const gridOf = (width: number, height: number, valueAt: (x: number, y: number) => number): Float32Array =>
  Float32Array.from({ length: width * (height + BEHIND) }, (_, i) => valueAt(i % width, Math.floor(i / width) - BEHIND));

/** Wartość z takiej siatki, wygładzona między jej punktami. */
function between(grid: Float32Array, width: number, height: number, x: number, y: number): number {
  const px = Math.max(0, Math.min(width - 1.001, x));
  const py = Math.max(0, Math.min(height + BEHIND - 1.001, y + BEHIND));
  const [left, top] = [Math.floor(px), Math.floor(py)];
  const [u, v] = [px - left, py - top];
  const i = top * width + left;
  return (grid[i]! * (1 - u) + grid[i + 1]! * u) * (1 - v) + (grid[i + width]! * (1 - u) + grid[i + width + 1]! * u) * v;
}

/** Światło i cień na pagórkach terenu: stoki od lewej i od góry są jasne. */
function bumpLand({ relief }: Scenery, width: number, height: number): Float32Array {
  const hill = (x: number, y: number) => noise(x / 62, y / 40) * 1.7 + noise(x / 21 + 9, y / 14) * 0.5;
  return gridOf(width, height, (x, y) => (relief ? (hill(x + 4, y + 4) - hill(x, y)) * 0.42 * relief : 0));
}

/** Średnia krocząca w jednej osi: krok 1 to poziom, a szerokość terenu to pion. */
function smoothLand(land: Float32Array, width: number, height: number, step: number): void {
  const REACH = 2;
  const source = land.slice();
  for (let y = REACH; y < height - REACH; y++) {
    let sum = 0;
    for (let x = REACH; x < width - REACH; x++) {
      const i = y * width + x;
      if (step === 1 && x > REACH) sum += source[i + REACH]! - source[i - REACH - 1]!;
      else {
        sum = 0;
        for (let offset = -REACH; offset <= REACH; offset++) sum += source[i + offset * step]!;
      }
      land[i] = sum / (2 * REACH + 1);
    }
  }
}

/** Dla każdego punktu terenu numer najbliższego punktu trasy albo -1 daleko od niej. */
function findNearest({ samples, track }: Course): Int16Array {
  const { width, height, wider = 0 } = track;
  const far = REACH + wider;
  const nearest = new Int16Array(width * height).fill(-1);
  const distances = new Float32Array(width * height).fill(far ** 2);
  for (let s = 0; s < samples.length; s += 3) {
    const { x: sx, y: sy } = samples[s]!;
    for (let y = Math.max(0, Math.ceil(sy - far)); y < Math.min(height, sy + far); y++) {
      const reach = Math.sqrt(far ** 2 - (y - sy) ** 2);
      const right = Math.min(width, sx + reach);
      for (let x = Math.max(0, Math.ceil(sx - reach)); x < right; x++) {
        const distance = (x - sx) ** 2 + (y - sy) ** 2;
        const i = y * width + x;
        if (distance >= distances[i]!) continue;
        distances[i] = distance;
        nearest[i] = s;
      }
    }
  }
  return nearest;
}

interface Pool {
  x: number;
  y: number;
  radius: number;
}

/** Głębokość wody w każdym punkcie terenu, ujemna na lądzie, albo null, gdy trasa nie ma wody. */
function floodPools({ pool }: Scenery, nearest: Int16Array, course: Course): Float32Array | null {
  if (!pool) return null;
  const { width, height } = course.track;
  const { sea } = pool;
  const pools = sea ? [] : findPools(nearest, width, height);
  const clearance = clearanceIn(nearest, course);
  return gridOf(width, height, (x, y) => {
    if (sea) {
      // Linia brzegowa wije się między płotem a miejscem, do którego sięga numeracja trasy.
      const away = clearance(x, y) - 8;
      return away / (REACH - FENCE) - 1.5 * noise(x / 95 + 11, y / 85) + sea - 0.3 + (noise(x / 14, y / 14) - 0.5) * 0.12;
    }
    let depth = -1;
    for (const { x: px, y: py, radius } of pools) {
      if (Math.abs(x - px) > radius * 1.3 || Math.abs(y - py) > radius * 1.3) continue;
      depth = Math.max(depth, 1 - Math.hypot(x - px, y - py) / radius + (noise(x / 24, y / 20) - 0.5) * 0.6 + (noise(x / 7, y / 7) - 0.5) * 0.1);
    }
    return depth;
  });
}

/** Jeziorka w największych pustych miejscach. */
function findPools(nearest: Int16Array, width: number, height: number): Pool[] {
  const pools: Pool[] = [];
  const isFree = (x: number, y: number, radius: number) => {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const column = Math.round(x + Math.cos(angle) * radius);
      const row = Math.round(y + Math.sin(angle) * radius);
      if (column < 0 || row < 0 || column >= width || row >= height) continue;
      if (nearest[row * width + column]! >= 0) return false;
    }
    return nearest[y * width + x]! < 0;
  };
  for (let i = 0; i < 700 && pools.length < 7; i++) {
    const x = Math.floor(random(i, 201) * width);
    const y = Math.floor(random(i, 203) * height);
    const radius = 95 - i * 0.1;
    if (pools.some((pool) => Math.hypot(pool.x - x, pool.y - y) < pool.radius + radius + 20)) continue;
    // Teren bez numeru zaczyna się dopiero 96 od środka drogi, więc woda może zajść trochę bliżej.
    if (isFree(x, y, radius * 0.55)) pools.push({ x, y, radius: radius * 0.75 });
  }
  return pools;
}

type Clearance = (x: number, y: number) => number;
type CanStand = (x: number, y: number, room: number) => boolean;

interface Thing {
  /** Miejsce w głąb trasy, od którego zależy kolejność rysowania. */
  y: number;
  /** Od której do której kolumny obrazka sięga. */
  left: number;
  right: number;
  draw: (picture: Picture) => void;
}

function fenceStrips(course: Course, { fence }: Scenery, clearance: Clearance): Thing[] {
  const { samples, length, track } = course;
  const away = FENCE + (track.wider ?? 0);
  const spacing = length / samples.length;
  const things: Thing[] = [];
  // Płot nie może stać w poprzek drugiej drogi na przecięciu ani zaplątać się w ciasnym nawrocie.
  const isOpen = (x: number, y: number, along: number) => clearance(x, y) < -2.5 || (isAtCrossing(course, along) && isOnOtherRoad(course, x, y, along, away - 1));
  const strip = (x: number, y: number, z: number, at: number) => {
    const px = Math.round(x * DETAIL);
    const py = Math.round(screenY(y, z) * DETAIL);
    const colors = fence.colors[Math.floor(at / 12) % 2]!;
    const isPost = at % 16 < 1.4;
    things.push({
      y,
      left: px - 1,
      right: px + 5,
      draw: (picture) => {
        for (let i = -1; i <= 1; i++) {
          picture.set(px + 4 + i, py + 1, BLACK, 0.22);
          if (fence.kind === 'rails') {
            const post = isPost ? 13 : 0;
            for (let h = 0; h < post; h++) picture.set(px + i, py - h, shade(fence.post, 0.7 - i * 0.25 - (h < 2 ? 0.3 : 0), px + i, py - h));
            for (const rail of [4, 10]) {
              for (let h = 0; h < 4; h++) picture.set(px + i, py - rail - h, shade(colors, 0.25 + h * 0.2, px + i, py - h));
            }
          } else if (fence.kind === 'wall') {
            for (let h = 0; h < 12; h++) {
              const light = h > 9 ? 0.92 : 0.32 + h * 0.035 + (h === 5 ? 0.25 : 0) - (at % 12 < 0.8 ? 0.2 : 0);
              picture.set(px + i, py - h, shade(colors, light, px + i, py - h));
            }
          } else {
            // Stosy opon: ciemne rowki między warstwami i jaśniejszy wierzch.
            const stack = fence.colors[Math.floor(at / 7) % 6 ? 0 : 1]!;
            const round = Math.sin(((at % 7) / 7) * Math.PI);
            for (let h = 0; h < 10 + round * 2; h++) {
              const light = (h % 4 === 0 ? 0.08 : 0.34) + round * 0.24 + (h > 9 ? 0.3 : 0) - i * 0.05;
              picture.set(px + i, py - h, shade(stack, light, px + i, py - h));
            }
          }
        }
      },
    });
  };
  samples.forEach(({ x, y, dx, dy }, i) => {
    const next = samples[(i + 1) % samples.length]!;
    for (const side of [-away, away]) {
      for (let part = 0; part < 1; part += 0.125) {
        const at = (i + part) * spacing;
        const fx = x - dy * side + (next.x - next.dy * side - x + dy * side) * part;
        const fy = y + dx * side + (next.y + next.dx * side - y - dx * side) * part;
        if (!isOpen(fx, fy, at)) strip(fx, fy, heightAt(course, { along: at, side }), at);
      }
    }
  });
  return things;
}

/** Czy to miejsce leży przy drugiej z przecinających się dróg, bliżej niż `reach` od jej środka. */
function isOnOtherRoad({ samples, length }: Course, x: number, y: number, along: number, reach: number): boolean {
  return samples.some((sample, i) => {
    const away = Math.abs((i * length) / samples.length - along);
    return Math.min(away, length - away) > 2.5 * reach && Math.hypot(x - sample.x, y - sample.y) < reach;
  });
}

/** Kopki śniegu na poboczu, które pojawiają się, gdy napada. `from` mówi, przy jak głębokim śniegu, od 0 do 1. */
export function heapSpots(course: Course): { x: number; y: number; roll: number; size: number; from: number }[] {
  const { length, track } = course;
  const wider = track.wider ?? 0;
  const EVERY = 24;
  return Array.from({ length: Math.floor(length / EVERY) }, (_, i) => {
    const along = ((i + random(i, 73) * 0.8) * EVERY) % length;
    const side = (random(i, 79) < 0.5 ? -1 : 1) * (ROAD + wider + 12 + random(i, 83) * 7);
    const middle = sampleAt(course, along);
    const [x, y] = [middle.x - middle.dy * side, middle.y + middle.dx * side];
    return { along, side, x, y, roll: random(i, 89), size: 0.55 + random(i, 97) * 0.55, from: random(i, 101) * 0.6 };
  })
    // Na pochyłej ścianie i na przecięciu dróg kopka leżałaby na torze jazdy.
    .filter(({ x, y }, i, all) => all.slice(0, i).every((other) => Math.hypot(x - other.x, y - other.y) > 17))
    .filter(({ along, side, x, y }) => !isRampNear(course, along, side) && !isAtCrossing(course, along) && !isOnOtherRoad(course, x, y, along, ROAD + wider + 14))
    .map(({ along, side, x, y, roll, size, from }) => ({ x, y: screenY(y, heightAt(course, { along, side })), roll, size, from }));
}

/** Czy obok tego miejsca po tej stronie drogi zaczyna się pochyła ściana. */
const isRampNear = (course: Course, along: number, side: number): boolean =>
  [-14, 0, 14].some((shift) => rampAt(course, (along + shift + course.length) % course.length) * side > 0);

/** Kibice stoją w grupach tuż za płotem: przy starcie i w kilku miejscach trasy. */
function fans(course: Course, clearance: Clearance): Thing[] {
  const { samples, length, track } = course;
  const things: Thing[] = [];
  const spacing = length / samples.length;
  samples.forEach(({ x, y, dx, dy }, i) => {
    const along = i * spacing;
    const nearStart = Math.min(along, length - along) < 110;
    if (!nearStart && noise(along / 70, 3) < 0.76) return;
    for (const side of [-1, 1]) {
      const onRamp = rampAt(course, along) * side > 0.1;
      // Na rampie kibice stoją na podeście w jednym rzędzie.
      if (onRamp && rampAt(course, along) * side < 0.7) continue;
      for (let line = 0; line < (onRamp ? 1 : 3); line++) {
        const index = i * 6 + line * 2 + (side > 0 ? 1 : 0);
        if (random(index, 61) < (onRamp ? 0.6 : 0.34 + line * 0.14)) continue;
        const away = side * ((track.wider ?? 0) + (onRamp ? LIP + 4 : FENCE + 6 + line * 4.6 + random(index, 67) * 2));
        const step = (random(index, 69) - 0.5) * spacing;
        const fx = x - dy * away + dx * step;
        const fy = y + dx * away + dy * step;
        if (!onRamp && clearance(fx, fy) < 4) continue;
        const row = Math.round(screenY(fy, heightAt(course, { along, side: away })) * DETAIL);
        const left = Math.round(fx * DETAIL);
        things.push({ y: fy, left: left - 12, right: left + 24, draw: (picture) => drawFan(picture, left, row, index) });
      }
    }
  });
  return things;
}

/** Jak daleko za płotem jest dane miejsce. Z dala od trasy zawsze co najmniej tyle, ile sięga jej numeracja. */
function clearanceIn(nearest: Int16Array, { samples, track }: Course): Clearance {
  const { width, height, wider = 0 } = track;
  return (x, y) => {
    const s = nearest[Math.max(0, Math.min(height - 1, Math.round(y))) * width + Math.max(0, Math.min(width - 1, Math.round(x)))]!;
    const sample = samples[s];
    return (sample ? Math.hypot(x - sample.x, y - sample.y) - wider : REACH) - FENCE;
  };
}

/** Ozdoby w wolnych miejscach. Nie zasłaniają drogi za sobą i nie stoją w wodzie, chyba że po niej pływają. */
function scatter(scenery: Look, course: Course, poolAt: Clearance, clearance: Clearance, canStand: CanStand): Thing[] {
  const { width, height } = course.track;
  const { landmarks, grove, open, floating } = growProps(scenery, scenery.isLit);
  const { grove: { overlap = 0.42 } } = scenery;
  const drifting = scenery.pool?.drifting ?? 0.1;
  const taken: { x: number; y: number; half: number; deep: number }[] = [];
  const things: Thing[] = [];

  /** Stawia ozdobę, jeśli się tu mieści. Mniejsza liczba `overlap` pozwala wejść sąsiadom na siebie. */
  const place = (prop: Prop, x: number, y: number, overlap: number, onWater = false): boolean => {
    const left = x - prop.baseX / DETAIL;
    const right = left + prop.picture.width / DETAIL;
    const back = y - prop.baseY / DETAIL / VIEW;
    const half = prop.picture.width / DETAIL / 2;
    // Przy brzegu mapy duża ozdoba może być ucięta, ale nie większa jej część.
    if (x < 0 || x > width || back < -BEHIND || y > height + 8) return false;
    const steps = Math.ceil((y - back) / 12);
    for (let i = 0; i <= steps; i++) {
      for (const cx of [left, (left + x) / 2, x, (x + right) / 2, right]) {
        if (i ? clearance(cx, y + ((back - y) * i) / steps) < 3 : !canStand(cx, y, 9)) return false;
      }
    }
    const spots = [left + half * 0.3, x, right - half * 0.3];
    if (spots.some((cx) => (onWater ? poolAt(cx, y) < 0.16 || poolAt(cx, y - 9) < 0.16 : poolAt(cx, y) > -0.1))) return false;
    const deep = half * 0.8;
    if (taken.some((other) => Math.abs(other.x - x) < (other.half + half) * overlap && Math.abs(other.y - y) < (other.deep + deep) * overlap)) return false;
    taken.push({ x, y, half, deep });
    // Środek wzgórza bywa w połowie piksela.
    const px = Math.round(Math.round(x * DETAIL) - prop.baseX);
    const py = Math.round(Math.round(screenY(y, 0) * DETAIL) - prop.baseY);
    things.push({ y, left: px, right: px + prop.picture.width, draw: (picture) => picture.paste(prop.picture, px, py) });
    return true;
  };

  // Najpierw budowle, każda daleko od poprzednich.
  let turn = 0;
  const built: { x: number; y: number }[] = [];
  for (let i = 0; i < 900 && turn < landmarks.length * 3; i++) {
    const x = random(i, 401) * width;
    const y = random(i, 409) * height;
    const spread = 330 - i * 0.2;
    if (built.some((other) => Math.hypot(other.x - x, other.y - y) < spread)) continue;
    if (place(landmarks[turn % landmarks.length]!, x, y, 0.9)) {
      built.push({ x, y });
      turn++;
    }
  }
  // Potem duże domy i wzgórza, gęste zagajniki, a na końcu drobnica i to, co pływa.
  const STEP = 15;
  const large = open.filter(({ picture }) => picture.width * picture.height > 9000);
  for (const [pass, kinds] of [large, grove, open].entries()) {
    const isGrove = kinds === grove;
    if (!kinds.length) continue;
    for (let row = -5; row * STEP < height + 8; row++) {
      for (let column = 0; column * STEP < width; column++) {
        const id = row * 97 + column + pass * 50000;
        const x = (column + random(id, 311)) * STEP;
        const y = (row + random(id, 313)) * STEP;
        const luck = random(id, 301);
        const prop = kinds[Math.floor(random(id, 307) * kinds.length)]!;
        if (isGrove) {
          if (groveAt(x, y) > 0.4) place(prop, x, y, overlap);
        } else if (kinds === open && floating.length && luck < drifting) place(floating[Math.floor(random(id, 317) * floating.length)]!, x, y, 1.5, true);
        else if (luck < 0.1 + scenery.density * 0.7) place(prop, x, y, scenery.spacing ?? 0.85);
      }
    }
  }
  return things;
}

/** Kępki trawy, kamyki i liście na wolnej ziemi. */
function strewLitter({ litter }: Scenery, course: Course, poolAt: Clearance, canStand: CanStand): Thing[] {
  const { width, height } = course.track;
  const things: Thing[] = [];
  const count = litter.length ? (width * (height + BEHIND)) / 330 : 0;
  for (let i = 0; i < count; i++) {
    const x = random(i, 601) * width;
    const y = random(i, 607) * (height + BEHIND) - BEHIND;
    // Drobiazgi leżą kępami, a nie równo wszędzie.
    if (noise(x / 24, y / 20 + 60) < 0.45 || poolAt(x, y) > -0.12 || !canStand(x, y, 3)) continue;
    const kind = litter[Math.floor(random(i, 613) * litter.length)]!;
    const left = Math.round(x * DETAIL);
    things.push({ y, left: left - 30, right: left + 45, draw: (picture) => drawLitter(picture, kind, left, Math.round(screenY(y, 0) * DETAIL), i) });
  }
  return things;
}
