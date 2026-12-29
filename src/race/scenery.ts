import { clamp, noise, ramp, random, smoothstep, type Ramp } from './paint';
import { cottage as village, crusher, dumpTruck, excavator, gasStation, hayCart, motel, obelisk, pyramid, roadSign, square, suburb, tenement, tent, tower, truck, well } from './buildings';
import { birch, busStop, camel, christmasTree, cones, dune, heap, hill, pond, rover, santa, signpost, sleigh, stoneCat, stroller, tollGate } from './figures';
import {
  BARK, billboard, BLUE, boat, bones, boulder, bush, cactus, conifer, cow, CREAM, cropField, deadTree, dish, dome, floe, flowers, grandstand,
  haystack, house, igloo, lamp, lander, leafyTree, lighthouse, lilies, logPile, mesa, mushrooms, palm, parkedCars, penguin, pumpkins, RED, reeds,
  resetProps, rocket, RUBBER, sheep, snowman, spikes, STEEL, umbrella, WHITE, windmill, type Litter, type Prop,
} from './props';
import type { Theme } from './tracks';

/** Wygląd terenu, drogi i ozdób na każdej trasie. */

/** Faktura powierzchni: jasność w punkcie, średnio około 0,5. */
type Texture = (x: number, y: number) => number;

export interface Scenery {
  ground: Ramp;
  /** Druga barwa ziemi, w plamach. */
  patch: Ramp;
  /** Wydeptany pas przy drodze. */
  verge: Ramp;
  groundTexture: Texture;
  road: Ramp;
  roadTexture: Texture;
  curbs: [Ramp, Ramp];
  /** Pasy na drodze. */
  line: Ramp;
  /** Woda, lód albo lawa w wolnych miejscach. */
  pool?: {
    colors: Ramp;
    edge: Ramp;
    glow?: boolean;
    /** Zamiast kilku jeziorek woda zalewa wszystko z dala od drogi. Im więcej (do 1), tym bliżej podchodzi. */
    sea?: number;
    /** Co pływa po wodzie. */
    floating?: (() => Prop)[];
    /** Jaka część wody jest zajęta. */
    drifting?: number;
  };
  fence: { kind: 'rails' | 'wall' | 'tyres'; colors: [Ramp, Ramp]; post: Ramp };
  /** Pojedyncze duże ozdoby w największych pustych miejscach, w tej kolejności. */
  landmarks: (() => Prop)[];
  /** Gęste zagajniki albo skupiska skał i barwa ziemi pod nimi. */
  grove: {
    props: (() => Prop)[];
    floor: Ramp;
    /** Od 0 do 1: przy 1 sąsiedzi nie wchodzą na siebie. */
    overlap?: number;
  };
  /** Ozdoby na otwartym terenie: im częściej powtórzona, tym częściej rośnie. */
  props: (() => Prop)[];
  /** Jaka część miejsc na otwartym terenie jest zajęta. */
  density: number;
  /** Odstęp między ozdobami. Mniej niż 1 pozwala im trochę na siebie wchodzić. */
  spacing?: number;
  /** Drobiazgi na ziemi. */
  litter: Litter[];
  /** Jak mocno widać pagórki i wydmy w cieniowaniu ziemi. */
  relief: number;
  /** Barwa kurzu spod kół poza drogą. */
  dust: number;
  /** Ciemna trasa: auta świecą reflektorami. */
  night?: boolean;
  /** Na co dzień jest tu tylko półmrok, więc noc i burza jeszcze go przyciemniają. */
  isDim?: boolean;
  /** Szeroka droga podzielona na pasy ruchu. */
  lanes?: boolean;
  /** Mokra, lśniąca droga, na którą pada deszcz. W burzy jeszcze się błyska. */
  rain?: 'shower' | 'storm';
  /** Droga zmokła tylko w tym wyścigu, więc ma ciemniejsze barwy niż na co dzień. */
  isSoaked?: boolean;
}

/** Szum, który powtarza się co podany okres, żeby kafelek nie miał szwów. */
export const TILE = 256;
function tiled(x: number, y: number, cell: number, seed = 0): number {
  const period = TILE / cell;
  const u = x / cell;
  const v = y / cell;
  const left = Math.floor(u);
  const top = Math.floor(v);
  const at = (i: number, j: number) => random((((left + i) % period) + period) % period + seed * 101, (((top + j) % period) + period) % period + seed * 57);
  const a = smoothstep(0, 1, u - left);
  const b = smoothstep(0, 1, v - top);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

/** Nierówności oświetlone z lewej od góry. */
function bumps(x: number, y: number, cell: number, strength: number, seed = 0): number {
  return (tiled(x, y, cell, seed) - tiled(x - cell / 4, y - cell / 4, cell, seed)) * strength;
}

const grass: Texture = (x, y) => 0.45 + (tiled(x * 2, y, 4) - 0.5) * 0.34 + bumps(x, y, 8, 0.4) + (random(x, y) > 0.94 ? 0.2 : 0);
const sand: Texture = (x, y) =>
  0.52 + Math.sin(((y + tiled(x, y, 32) * 22) / TILE) * Math.PI * 2 * 24) * 0.09 + bumps(x, y, 16, 0.3) + (random(x, y) - 0.5) * 0.12;
const snow: Texture = (x, y) => 0.68 + bumps(x, y, 32, 0.4) + bumps(x, y, 8, 0.16) + (random(x, y) > 0.985 ? 0.3 : 0);
const leaves: Texture = (x, y) => 0.42 + (tiled(x, y, 4) - 0.5) * 0.7 + bumps(x, y, 16, 0.3) + (random(x >> 1, y >> 1) > 0.92 ? 0.3 : 0);
const rock: Texture = (x, y) => 0.42 + bumps(x, y, 32, 0.7) + bumps(x, y, 8, 0.6) + bumps(x, y, 4, 0.3);
const mud: Texture = (x, y) => 0.45 + bumps(x, y, 16, 0.6) + (tiled(x, y, 4) - 0.5) * 0.24;
const paving: Texture = (x, y) => {
  const row = Math.floor(y / 16);
  const u = (x + (row % 2) * 16) % 32;
  const v = y % 16;
  const joint = u < 1 || v < 1 ? -0.26 : u < 2 || v < 2 ? 0.12 : 0;
  return 0.46 + joint + (random(Math.floor((x + (row % 2) * 16) / 32) % 8, row) - 0.5) * 0.16 + (random(x, y) - 0.5) * 0.08;
};
const ice: Texture = (x, y) => {
  const crack = Math.abs(tiled(x, y, 64, 3) - 0.5) < 0.012 || Math.abs(tiled(x, y, 32, 4) - 0.5) < 0.012;
  return 0.6 + (tiled(x, y, 64) - 0.5) * 0.3 + bumps(x, y, 16, 0.2) + (crack ? 0.25 : 0);
};
const craters: Texture = (x, y) => {
  let light = 0.5 + bumps(x, y, 16, 0.35) + bumps(x, y, 4, 0.22);
  for (let i = 0; i < 26; i++) {
    const radius = 4 + random(i, 7) ** 3 * 24;
    const wrap = (value: number) => value - TILE * Math.round(value / TILE);
    const dx = wrap(x - random(i, 3) * TILE) / radius;
    const dy = wrap(y - random(i, 5) * TILE) / (radius * 0.72);
    const distance = Math.hypot(dx, dy);
    // Dno jest w cieniu od strony światła, a wał świeci po tej samej stronie.
    if (distance < 1) light += ((dx + dy) * 0.24 - 0.06) * smoothstep(0, 0.5, distance);
    else if (distance < 1.3) light -= ((dx + dy) / distance) * 0.16 * (1 - (distance - 1) / 0.3);
  }
  return light;
};
const asphalt: Texture = (x, y) => 0.5 + (random(x, y) - 0.5) * 0.24 + (tiled(x, y, 32) - 0.5) * 0.16 + (random(x, y + 999) > 0.985 ? 0.2 : 0);
const dirt: Texture = (x, y) => 0.5 + bumps(x, y, 8, 0.3) + (random(x, y) - 0.5) * 0.14 + (tiled(x, y, 32) - 0.5) * 0.2;
const gravel: Texture = (x, y) => {
  // Kamyki mają po kilka pikseli i każdy swój odcień, a światło pada na nie z lewej od góry.
  const stone = random(((x + (Math.floor(y / 3) % 2)) >> 1) % (TILE / 2), Math.floor(y / 3));
  return 0.5 + (stone - 0.5) * 0.36 + bumps(x, y, 4, 0.34) + (tiled(x, y, 32) - 0.5) * 0.16;
};
const gravelly: Texture = (x, y) => 0.46 + bumps(x, y, 32, 0.5) + bumps(x, y, 8, 0.4) + (random(x >> 1, y >> 1) - 0.5) * 0.2;
const packedIce: Texture = (x, y) =>
  0.58 + (tiled(x, y, 32) - 0.5) * 0.3 + (random(x, y) - 0.5) * 0.06 + (Math.abs(tiled(x, y, 64, 9) - 0.5) < 0.014 ? 0.22 : 0);

const GRASS = ramp(0x0e3420, 0x1f6630, 0x4a9a34, 0x86c848, 0xd4f07c);
const MEADOW_BUSH = ramp(0x0a2c1c, 0x1c6a34, 0x52a83c, 0xb8e868);
const OAK = leafyTree(0x07241c, 0x14582c, 0x3c9434, 0x94d04c, 0xe8fa98);
const LINDEN = leafyTree(0x0a2c24, 0x1c6640, 0x4aa858, 0xa8e480);
const SPRUCE = ramp(0x06201c, 0x124438, 0x2c7454, 0x74b084);
const PINE = ramp(0x081c18, 0x1c4c30, 0x3c8048, 0x94c070);
const GRAY_STONE = ramp(0x24242c, 0x5c5c68, 0x9c9ca4, 0xecece8);
const RED_ROCK = ramp(0x3c1810, 0x8a4428, 0xc87c4c, 0xf8c090);
const YELLOW_ROCK = ramp(0x4a2018, 0xa05830, 0xe09858, 0xffd8a0);
export const LAVA = ramp(0x8c1404, 0xe84408, 0xff9c1c, 0xfff48c);
const PLANKS = ramp(0x34180c, 0x6c3c1c, 0xa86c3c, 0xe0a870);
const THATCH = ramp(0x4c3010, 0x9c7028, 0xd8ac50, 0xf8e09c);
const SLATE = ramp(0x1c2034, 0x3c4860, 0x6c7c94, 0xb0c0d0);
const TILES = ramp(0x4c1410, 0xa43824, 0xe06c40, 0xffb484);
const mossyHut = house({ half: 24, wall: 23, gable: 18, depth: 30, walls: PLANKS, roof: ramp(0x18240c, 0x40582c, 0x789048, 0xb8c880), trim: BARK, stilts: 15, lit: true });
const stiltHut = house({ half: 22, wall: 22, gable: 17, depth: 28, walls: PLANKS, roof: THATCH, trim: BARK, stilts: 13, lit: true });
const barn = house({ half: 32, wall: 30, gable: 24, depth: 46, walls: RED, roof: SLATE, barn: true });
const cabin = house({ half: 25, wall: 23, gable: 21, depth: 34, walls: PLANKS, roof: SLATE, trim: CREAM, lit: true });
const chalet = house({ half: 29, wall: 27, gable: 24, depth: 38, walls: PLANKS, roof: TILES, snowy: true, lit: true });
const thatched = village({ roof: THATCH, size: 1.35 });
const farm = village({ roof: TILES, size: 1.5 });
const cottage = village({ roof: ramp(0x4c1c14, 0x9c4c2c, 0xd88850, 0xffd0a0), size: 1.3 });
const church = village({ roof: ramp(0x1c2c54, 0x3c5c9c, 0x7ca0d8, 0xd0e4ff), tower: ramp(0x143c30, 0x2c7c5c, 0x70bc94, 0xd0f8dc), size: 1.5, timber: false, walls: WHITE });
const winterHouse = village({ roof: TILES, size: 1.35, snowy: true, lit: true });
const winterLodge = village({ roof: ramp(0x143c30, 0x2c7c5c, 0x70bc94, 0xd0f8dc), walls: RED, size: 1.35, snowy: true, lit: true });
const alpine = village({ roof: SLATE, walls: PLANKS, size: 1.3 });
const OCHRE = ramp(0x6c3c1c, 0xc8843c, 0xf0bc6c, 0xffe8b4);
const PINK_WALL = ramp(0x6c2c28, 0xc87058, 0xf0a488, 0xffdcc8);
const YELLOW_WALL = ramp(0x745018, 0xd4a03c, 0xf8d878, 0xfff8cc);
const TERRACOTTA = ramp(0x501c10, 0xa84c24, 0xdc8048, 0xffc090);
const italian = (walls: Ramp, size: number) => village({ roof: TERRACOTTA, walls, size, timber: false });
const palazzo = italian(OCHRE, 1.5);
const pinkHouse = italian(PINK_WALL, 1.25);
const yellowHouse = italian(YELLOW_WALL, 1.3);
const creamHouse = italian(CREAM, 1.2);
const belfry = village({ roof: TERRACOTTA, walls: OCHRE, size: 1.45, timber: false, tower: ramp(0x6c3018, 0xb86838, 0xe8a468, 0xffe0b8) });
const LEMON_TREE = ramp(0x0c2c18, 0x1f6030, 0x4a9a3c, 0xb0dc68);
const lemonTree = bush(LEMON_TREE, ramp(0x9c7c0c, 0xfcd83c, 0xffff9c));
const smallPink = italian(PINK_WALL, 0.85);
const smallYellow = italian(YELLOW_WALL, 0.9);
const smallCream = italian(CREAM, 0.8);
const wheat = cropField(ramp(0x7c5410, 0xc8941c, 0xf4cc4c, 0xfff4b0));
const cabbage = cropField(ramp(0x3c2412, 0x4c6424, 0x64b03c, 0xc8f080));
const ALPS = ramp(0x1c3424, 0x3c6440, 0x6c9854, 0xa8cc7c, 0xe8f8b4);
const greenHill = hill(ALPS, GRAY_STONE, SPRUCE);
const snowyPeak = hill(ALPS, GRAY_STONE, SPRUCE, 0.34);
const lowHill = hill(ALPS, GRAY_STONE, undefined, 0, 0.6);
const lowPeak = hill(ALPS, GRAY_STONE, undefined, 0.34, 0.68);
const SAND = ramp(0x5c2c1c, 0xa8622c, 0xdc9a4c, 0xf8cc80, 0xfff0bc);
const SNOW = ramp(0x5c74a8, 0x96aed4, 0xccdcf0, 0xf0f6ff, 0xffffff);
const GRAVEL = ramp(0x4c4844, 0x908a80, 0xd8d0c0);
const BIRCH = birch(0x1c4020, 0x4c8c2c, 0x9ccc44, 0xecfc9c);
const GOLDEN_BIRCH = birch(0x4c3c0c, 0xa8881c, 0xe8c83c, 0xfff8a8);
const RED_DUST = ramp(0x3c1410, 0x84341c, 0xc46438, 0xec9c64, 0xffd8a8);
const RED_STONE = ramp(0x2c0e0c, 0x74301c, 0xb86038, 0xf4b07c);
const day = { night: false };
const dark = { night: true };
const GRAY_ROAD = ramp(0x1c1c28, 0x3c3c4a, 0x626270, 0x8c8c98, 0xc4c4cc);

export const SCENERY: Record<Theme, Scenery> = {
  eight: {
    ground: GRASS,
    patch: ramp(0x123c2c, 0x2c7440, 0x4ca850, 0x94d87c, 0xdcf8b0),
    verge: ramp(0x34200f, 0x6a4a26, 0xa0804a, 0xd4b87c),
    groundTexture: grass,
    road: GRAY_ROAD,
    roadTexture: asphalt,
    curbs: [BLUE, WHITE],
    line: WHITE,
    pool: { colors: ramp(0x0c2a5c, 0x1c5aa0, 0x3c9ad4, 0xb4f0ff), edge: ramp(0x3a2814, 0x9a7a44, 0xe0c890) },
    fence: { kind: 'rails', colors: [WHITE, BLUE], post: WHITE },
    landmarks: [farm, cabbage, church, thatched, windmill, wheat, barn, cottage],
    grove: { props: [OAK, LINDEN, OAK, bush(MEADOW_BUSH, RED)], floor: ramp(0x0a281c, 0x174c28, 0x34762e, 0x64a040, 0xa0c860) },
    props: [OAK, bush(MEADOW_BUSH, RED), flowers(0xff6a8a, 0xffe04a, 0xffffff, 0xb088ff), thatched, well, sheep, haystack, hayCart, cottage],
    density: 0.3,
    litter: [{ kind: 'tuft', colors: GRASS }, { kind: 'tuft', colors: GRASS }, { kind: 'stone', colors: GRAY_STONE }],
    relief: 1,
    dust: 0xb8a070,
  },
  meadow: {
    ground: GRASS,
    patch: ramp(0x1c4020, 0x3c7a2c, 0x74b03a, 0xb4d850, 0xecf890),
    verge: ramp(0x34200f, 0x6a4a26, 0xa0804a, 0xd4b87c),
    groundTexture: grass,
    road: GRAY_ROAD,
    roadTexture: asphalt,
    curbs: [RED, WHITE],
    line: WHITE,
    pool: { colors: ramp(0x0c2a5c, 0x1c5aa0, 0x3c9ad4, 0xb4f0ff), edge: ramp(0x3a2814, 0x9a7a44, 0xe0c890) },
    fence: { kind: 'rails', colors: [WHITE, RED], post: WHITE },
    landmarks: [church, wheat, farm, windmill, thatched, cabbage, barn, cottage, wheat],
    grove: { props: [OAK, LINDEN, OAK, bush(MEADOW_BUSH, RED)], floor: ramp(0x0a281c, 0x174c28, 0x34762e, 0x64a040, 0xa0c860) },
    props: [LINDEN, bush(MEADOW_BUSH), flowers(0xff6a8a, 0xffe04a, 0xffffff, 0xb088ff), cottage, cow, haystack, thatched, sheep, hayCart, well],
    density: 0.3,
    litter: [{ kind: 'tuft', colors: GRASS }, { kind: 'tuft', colors: GRASS }, { kind: 'stone', colors: GRAY_STONE }],
    relief: 1,
    dust: 0xb8a070,
  },
  circuit: {
    ground: ramp(0x0c3024, 0x1a5c30, 0x348c38, 0x68b84c, 0xb8ec84),
    patch: ramp(0x103828, 0x226c34, 0x46a040, 0x80cc58, 0xccf494),
    verge: ramp(0x4c4438, 0x8c8068, 0xc4b898, 0xf0e8d0),
    groundTexture: grass,
    road: ramp(0x16161e, 0x2e2e3a, 0x4e4e5c, 0x7a7a88, 0xb8b8c4),
    roadTexture: asphalt,
    curbs: [ramp(0x0c1c54, 0x2448c0, 0x5c8cf8, 0xc4dcff), WHITE],
    line: WHITE,
    fence: { kind: 'tyres', colors: [RUBBER, WHITE], post: RUBBER },
    landmarks: [grandstand, billboard, grandstand, parkedCars, billboard, grandstand],
    grove: { props: [LINDEN, OAK, bush(MEADOW_BUSH)], floor: ramp(0x0a281c, 0x174828, 0x2e6c2c, 0x589040, 0x98c060) },
    props: [parkedCars, lamp, bush(MEADOW_BUSH), OAK, flowers(0xffe04a, 0xffffff), bush(MEADOW_BUSH)],
    density: 0.22,
    litter: [{ kind: 'tuft', colors: GRASS }],
    relief: 0.7,
    dust: 0xc4b898,
  },
  mountain: {
    ground: ALPS,
    patch: ramp(0x2c2c34, 0x54545c, 0x84848c, 0xb8b8bc, 0xf0f0f0),
    verge: ramp(0x2c2824, 0x5c544c, 0x90867a, 0xccc4b4),
    groundTexture: rock,
    road: ramp(0x1c1e2a, 0x3a3e4c, 0x5e6472, 0x8a909c, 0xc8ccd4),
    roadTexture: asphalt,
    curbs: [ramp(0x5c3c04, 0xd89c10, 0xffdc50, 0xfffcc8), WHITE],
    line: ramp(0x9a8c3c, 0xffe85c, 0xffffd0),
    pool: { colors: ramp(0x0c3450, 0x1c6c8c, 0x4cb4bc, 0xd0fff0), edge: ramp(0x34302c, 0x80786c, 0xd0c8b8) },
    fence: { kind: 'rails', colors: [STEEL, ramp(0x3c3c4c, 0x9494a4, 0xdcdce8, 0xffffff)], post: STEEL },
    landmarks: [snowyPeak, alpine, greenHill, snowyPeak, logPile, greenHill, alpine],
    grove: { props: [conifer(SPRUCE, false), conifer(PINE, false), conifer(SPRUCE, false), boulder(GRAY_STONE)], floor: ramp(0x141c1c, 0x2c3c30, 0x4a5c40, 0x74845c, 0xb0b88c) },
    props: [conifer(PINE, false), greenHill, lowPeak, lowHill, lowPeak, boulder(GRAY_STONE, GRASS), snowyPeak, spikes(0x24242c, 0x54545c, 0x8c8c94, 0xe0e0e0), signpost, sheep, alpine, flowers(0xb088ff, 0xffffff)],
    density: 0.46,
    litter: [{ kind: 'stone', colors: GRAY_STONE }, { kind: 'shard', colors: GRAY_STONE }, { kind: 'tuft', colors: ramp(0x24302c, 0x5c7850, 0xa0b880) }],
    relief: 1.5,
    dust: 0xb0a898,
  },
  desert: {
    ground: ramp(0x5c2c1c, 0xa8622c, 0xdc9a4c, 0xf8cc80, 0xfff0bc),
    patch: ramp(0x542418, 0x984e28, 0xcc7e40, 0xecae6c, 0xffe0a8),
    verge: ramp(0x44200f, 0x844a24, 0xb8784a, 0xe0a874),
    groundTexture: sand,
    road: ramp(0x8a5a34, 0xc4935c, 0xe2bb86, 0xf4dab0, 0xfff4dc),
    roadTexture: sand,
    curbs: [ramp(0x083c44, 0x1c8c94, 0x5cd8cc, 0xd4fff4), CREAM],
    line: ramp(0x8a5a3c, 0xd8a87c, 0xffe4b8),
    fence: { kind: 'rails', colors: [ramp(0x3c1808, 0x8a4a20, 0xcc8444, 0xf8c888), ramp(0x3c1808, 0x7a3c18, 0xb87038, 0xecb070)], post: BARK },
    landmarks: [pyramid(150, 190), stoneCat, pyramid(110, 150), mesa(RED_ROCK), pyramid(120, 170), tent(), mesa(YELLOW_ROCK)],
    grove: { props: [boulder(RED_ROCK), cactus, boulder(YELLOW_ROCK)], floor: ramp(0x4c2016, 0x8c4824, 0xc07838, 0xe4a864, 0xf8d498) },
    props: [cactus, dune(SAND), dune(SAND), camel, pyramid(62, 90), obelisk, bones, dune(SAND), palm, boulder(YELLOW_ROCK), cactus],
    density: 0.34,
    litter: [{ kind: 'stone', colors: RED_ROCK }, { kind: 'shard', colors: YELLOW_ROCK }, { kind: 'tuft', colors: ramp(0x5c4818, 0xa08c38, 0xe8d880) }],
    relief: 2,
    dust: 0xe8b878,
  },
  winter: {
    ground: ramp(0x5c74a8, 0x96aed4, 0xccdcf0, 0xf0f6ff, 0xffffff),
    patch: ramp(0x5470a4, 0x88a4d0, 0xbcd0ec, 0xe4eefc, 0xffffff),
    verge: ramp(0x5c6484, 0x949cb8, 0xc4ccdc, 0xecf0f8),
    groundTexture: snow,
    road: ramp(0x6a84ac, 0xa2b8d4, 0xc8d8ea, 0xe6f0fa, 0xffffff),
    roadTexture: snow,
    curbs: [ramp(0x0c1c54, 0x2448a8, 0x5c8cf0, 0xc4dcff), WHITE],
    line: ramp(0x9ab0cc, 0xe0ecf8, 0xffffff),
    pool: { colors: ramp(0x3c78b0, 0x78b8e0, 0xb8e4f8, 0xffffff), edge: ramp(0x8aa4cc, 0xe0ecfa, 0xffffff) },
    fence: { kind: 'rails', colors: [RED, ramp(0x5c1420, 0xc83838, 0xff7c60, 0xffd0b8)], post: STEEL },
    landmarks: [winterHouse, christmasTree, winterLodge, sleigh, winterHouse, chalet],
    grove: { props: [conifer(SPRUCE, true), conifer(PINE, true), conifer(SPRUCE, true)], floor: ramp(0x4c649c, 0x7c98c4, 0xb0c8e4, 0xdce8f8, 0xffffff) },
    props: [conifer(SPRUCE, true), snowman, dune(SNOW), santa, christmasTree, dune(SNOW), sleigh, winterHouse, dune(SNOW), logPile, conifer(PINE, true)],
    density: 0.36,
    litter: [{ kind: 'stone', colors: ramp(0x5c74a8, 0xccdcf0, 0xffffff) }, { kind: 'tuft', colors: ramp(0x4c5470, 0x8c8470, 0xd8ccb0) }],
    relief: 1.8,
    dust: 0xffffff,
  },
  autumn: {
    ground: ramp(0x2c140c, 0x5c3214, 0x9a5a1c, 0xcc8c34, 0xf4c868),
    patch: ramp(0x243010, 0x4c5c1c, 0x808430, 0xb8ac4c, 0xf0dc88),
    verge: ramp(0x20120c, 0x4c3020, 0x7c5638, 0xb48c60),
    groundTexture: leaves,
    road: ramp(0x1c1824, 0x3c3644, 0x625a66, 0x8c848c, 0xc8c0c0),
    roadTexture: asphalt,
    curbs: [ramp(0x4c2404, 0xc06c0c, 0xffb02c, 0xffe89c), CREAM],
    line: CREAM,
    pool: { colors: ramp(0x101c3c, 0x24486c, 0x4c8494, 0xd0e8d8), edge: ramp(0x20120c, 0x5c3c20, 0xa07c4c) },
    fence: { kind: 'rails', colors: [BARK, ramp(0x2c140c, 0x64381c, 0xa87040, 0xdcac74)], post: BARK },
    landmarks: [thatched, logPile, farm, windmill, church, cabin],
    grove: { props: [leafyTree(0x3c0c08, 0x8c2410, 0xdc5418, 0xff9c34, 0xffe48c), leafyTree(0x44200a, 0xa05c0c, 0xe8a01c, 0xffd850, 0xfff8b4), leafyTree(0x340a14, 0x7c1820, 0xc03828, 0xf47c44, 0xffd08c), conifer(PINE, false)], floor: ramp(0x200e0a, 0x44200e, 0x7c3c14, 0xb06420, 0xdc9c40) },
    props: [pumpkins, mushrooms, leafyTree(0x44200a, 0xa05c0c, 0xe8a01c, 0xffd850, 0xfff8b4), logPile, cottage, bush(ramp(0x3c0c08, 0x8c3010, 0xdc7828, 0xffc860)), hayCart],
    density: 0.36,
    litter: [{ kind: 'leaf', colors: ramp(0x9c2810, 0xe87820, 0xffd850) }, { kind: 'leaf', colors: ramp(0x9c2810, 0xe87820, 0xffd850) }, { kind: 'tuft', colors: ramp(0x243010, 0x707c30, 0xd0c868) }],
    relief: 1,
    dust: 0xb08050,
  },
  beach: {
    ground: ramp(0x8c5c34, 0xccA068, 0xf0d49c, 0xfff0c8, 0xffffff),
    patch: ramp(0x7c5434, 0xc09060, 0xe4c088, 0xfce4b4, 0xffffff),
    verge: ramp(0x6c4830, 0xa87c54, 0xd4ac7c, 0xf4d8ac),
    groundTexture: sand,
    road: ramp(0x6a4a30, 0x9c7450, 0xc09a70, 0xdcbc94, 0xf4dfc0),
    roadTexture: sand,
    curbs: [ramp(0x5c0c3c, 0xd83c84, 0xff8cb8, 0xffe0ec), WHITE],
    line: ramp(0x9a8c3c, 0xffe85c, 0xffffd0),
    pool: { colors: ramp(0x0c4c94, 0x1494c4, 0x34d4d4, 0xd8fff4), edge: ramp(0xb89464, 0xf4e0b0, 0xffffff), sea: 0.55, floating: [boat], drifting: 0.03 },
    fence: { kind: 'tyres', colors: [ramp(0x0c3c5c, 0x1c94c0, 0x6ce0f0, 0xffffff), WHITE], post: RUBBER },
    landmarks: [lighthouse, house({ half: 26, wall: 24, gable: 16, depth: 32, walls: PLANKS, roof: THATCH, trim: CREAM, stilts: 9 }), house({ half: 24, wall: 23, gable: 16, depth: 30, walls: BLUE, roof: THATCH })],
    grove: { props: [palm, palm, bush(MEADOW_BUSH, RED)], floor: ramp(0x5c5c2c, 0x94944c, 0xc8bc70, 0xecdc9c, 0xfff8d0) },
    props: [umbrella, palm, umbrella, dune(ramp(0x8c5c34, 0xcca068, 0xf0d49c, 0xfff0c8, 0xffffff), 0.8), boulder(ramp(0x4c3c44, 0x8c7c80, 0xc8b8b0, 0xfff4e4)), palm],
    density: 0.3,
    litter: [{ kind: 'stone', colors: ramp(0xc07870, 0xf4c8b8, 0xffffff) }, { kind: 'tuft', colors: ramp(0x5c6c28, 0xa4b04c, 0xe8e890) }, { kind: 'stone', colors: CREAM }],
    relief: 1.3,
    dust: 0xf4dca8,
  },
  city: {
    ground: ramp(0x0c0a24, 0x1c1a40, 0x302e5c, 0x504c80, 0x8480b0),
    patch: ramp(0x0a1428, 0x182c48, 0x2c4868, 0x4c6c8c, 0x84a4bc),
    verge: ramp(0x14122c, 0x2c2a50, 0x4a4874, 0x747098),
    groundTexture: paving,
    road: ramp(0x08081a, 0x16162e, 0x282844, 0x444464, 0x74749a),
    roadTexture: asphalt,
    curbs: [ramp(0x7c0c5c, 0xe828a0, 0xff74d0, 0xffe0f8), ramp(0x0c5c74, 0x1cc8dc, 0x78f8f8, 0xf0ffff)],
    line: ramp(0x8c6c0c, 0xffd03c, 0xfff8b0),
    fence: { kind: 'wall', colors: [ramp(0x1c1a3c, 0x4c4a78, 0x8c88b8, 0xe0dcff), ramp(0x3c0c44, 0x9c2c94, 0xf06cd8, 0xffd4fc)], post: STEEL },
    landmarks: [tower(dark), billboard, tower(dark), parkedCars, tower(dark)],
    grove: { overlap: 0.92, props: [tower(dark), tenement(dark)], floor: ramp(0x0a081c, 0x181634, 0x28264c, 0x444070, 0x74709c) },
    props: [tower(dark), tenement(dark), lamp, parkedCars, tenement(dark), billboard, tenement(dark), bush(ramp(0x081c28, 0x144440, 0x2c7c5c, 0x7cc890))],
    density: 0.75,
    litter: [],
    relief: 0,
    dust: 0x8c88b0,
    night: true,
  },
  town: {
    ground: ramp(0x3c3c4c, 0x6c6c7c, 0x9c9ca8, 0xc8c8d0, 0xf0f0f4),
    patch: ramp(0x443c3c, 0x7c6c64, 0xb09c88, 0xd8c8b0, 0xf8f0dc),
    verge: ramp(0x3c3c44, 0x74747c, 0xa8a8ac, 0xdcdcdc),
    groundTexture: paving,
    road: GRAY_ROAD,
    roadTexture: asphalt,
    curbs: [WHITE, ramp(0x0c4038, 0x28a088, 0x70e8c8, 0xd8fff0)],
    line: WHITE,
    fence: { kind: 'rails', colors: [ramp(0x0c4038, 0x28a088, 0x70e8c8, 0xd8fff0), WHITE], post: STEEL },
    landmarks: [square, tower(day), church, square, tower(day), gasStation(day), square],
    grove: { overlap: 0.9, props: [suburb, suburb, OAK], floor: ramp(0x0e3420, 0x1f6630, 0x4a9a34, 0x86c848, 0xd4f07c) },
    props: [tenement(day), tower(day), tenement(day), square, tenement(day), parkedCars, suburb, tower(day), LINDEN],
    density: 0.8,
    litter: [],
    relief: 0,
    dust: 0xc0b8b0,
  },
  alley: {
    ground: ramp(0x54382c, 0x94684c, 0xc89c74, 0xe8c8a0, 0xfff0d4),
    patch: ramp(0x4c342c, 0x845c48, 0xb48868, 0xd8b490, 0xf8e0c4),
    verge: ramp(0x4c3c38, 0x8c7468, 0xc0a894, 0xf0e0cc),
    groundTexture: paving,
    road: ramp(0x24202c, 0x484450, 0x6c6872, 0x98949c, 0xd0ccd0),
    roadTexture: asphalt,
    curbs: [WHITE, ramp(0x0c3c28, 0x1c8c50, 0x5cd08c, 0xd0ffe0)],
    line: WHITE,
    fence: { kind: 'wall', colors: [ramp(0x5c4030, 0xa88060, 0xd8b48c, 0xfff0d0), ramp(0x501c10, 0xa84c24, 0xdc8048, 0xffc090)], post: OCHRE },
    landmarks: [belfry, palazzo, square, palazzo, belfry],
    grove: { overlap: 0.7, props: [yellowHouse, pinkHouse, creamHouse, palazzo], floor: ramp(0x44302c, 0x785444, 0xa47c60, 0xcca888, 0xf0d8bc) },
    props: [pinkHouse, yellowHouse, smallPink, creamHouse, smallYellow, palazzo, smallCream, smallPink, yellowHouse, smallYellow, lemonTree],
    density: 1,
    spacing: 0.68,
    litter: [],
    relief: 0,
    dust: 0xe0c8a8,
  },
  volcano: {
    ground: ramp(0x0c080e, 0x241a20, 0x40302f, 0x685048, 0xa88c78),
    patch: ramp(0x14080a, 0x381614, 0x642820, 0x984c34, 0xd89464),
    verge: ramp(0x100c10, 0x2c2424, 0x504440, 0x84746c),
    groundTexture: rock,
    road: ramp(0x18141c, 0x342e38, 0x5a525c, 0x867c84, 0xc4b8b8),
    roadTexture: dirt,
    curbs: [ramp(0x5c1c04, 0xe05c08, 0xffa82c, 0xfff0a0), ramp(0x1c1820, 0x4c444c, 0x8c848c, 0xd8d0d0)],
    line: ramp(0x8c4c1c, 0xffa040, 0xffe8b0),
    pool: { colors: ramp(0x8c1404, 0xe84408, 0xff9c1c, 0xfff48c), edge: ramp(0x1c0808, 0x5c1808, 0xc84410), glow: true },
    fence: { kind: 'tyres', colors: [RUBBER, ramp(0x5c1c04, 0xe05c08, 0xffa82c, 0xfff0a0)], post: RUBBER },
    landmarks: [mesa(ramp(0x140c10, 0x3c2828, 0x745048, 0xc09078), { taper: 0.56, glow: LAVA }), mesa(ramp(0x140c10, 0x3c2828, 0x745048, 0xc09078), { taper: 0.5, glow: LAVA }), mesa(ramp(0x140c10, 0x3c2828, 0x745048, 0xc09078), { taper: 0.56, glow: LAVA })],
    grove: { props: [spikes(0x0c0810, 0x2c2028, 0x5c444c, 0xa88880), boulder(ramp(0x0c0a10, 0x342830, 0x685458, 0xb8a098)), spikes(0x0c0810, 0x2c1c20, 0x5c3838, 0xb8806c)], floor: ramp(0x0a0608, 0x20100f, 0x44201a, 0x74382a, 0xb06848) },
    props: [deadTree, boulder(ramp(0x0c0a10, 0x342830, 0x685458, 0xb8a098)), deadTree, bones],
    density: 0.26,
    litter: [{ kind: 'shard', colors: ramp(0x100c12, 0x3c3034, 0x887470) }, { kind: 'stone', colors: ramp(0x8c1c08, 0xe85810, 0xffc040) }, { kind: 'shard', colors: ramp(0x100c12, 0x3c3034, 0x887470) }],
    relief: 1.6,
    dust: 0x8c7468,
    night: true,
    isDim: true,
  },
  swamp: {
    ground: ramp(0x101c14, 0x243820, 0x445c2c, 0x748444, 0xb8bc78),
    patch: ramp(0x1c1812, 0x3c3420, 0x605434, 0x8c7c50, 0xc8b888),
    verge: ramp(0x18120c, 0x382c1c, 0x5c4c30, 0x8c7850),
    groundTexture: mud,
    road: ramp(0x1c140c, 0x40301e, 0x685038, 0x947858, 0xd0b48c),
    roadTexture: mud,
    curbs: [ramp(0x2c1c44, 0x64409c, 0xa878e0, 0xe8d4ff), ramp(0x445014, 0xa0b42c, 0xdcec6c, 0xfcffd0)],
    line: ramp(0x6c5c3c, 0xb8a874, 0xf0e4b0),
    pool: { colors: ramp(0x0c2420, 0x1c4c3c, 0x3c8054, 0xb0e07c), edge: ramp(0x100c08, 0x38301c, 0x6c6034), sea: 0.5, floating: [lilies] },
    fence: { kind: 'rails', colors: [BARK, ramp(0x1c1c10, 0x48482c, 0x7c7c50, 0xb8b888)], post: BARK },
    landmarks: [mossyHut, logPile, stiltHut],
    grove: { props: [leafyTree(0x081c18, 0x1c4030, 0x3c6c40, 0x84a458), deadTree, reeds, leafyTree(0x101c10, 0x2c4420, 0x5c7434, 0xa4b060)], floor: ramp(0x0c140e, 0x1a2a18, 0x304420, 0x526030, 0x8c9058) },
    props: [reeds, mossyHut, mushrooms, deadTree, stiltHut, reeds, bush(ramp(0x0c2414, 0x2c5424, 0x64883c, 0xb8cc74), ramp(0x5c1c6c, 0xc060d8, 0xf8c8ff))],
    density: 0.4,
    litter: [{ kind: 'tuft', colors: ramp(0x18280c, 0x587030, 0xb0c060) }, { kind: 'tuft', colors: ramp(0x18280c, 0x587030, 0xb0c060) }, { kind: 'stone', colors: ramp(0x18140c, 0x4c4430, 0x908460) }],
    relief: 1,
    dust: 0x8c7850,
  },
  glacier: {
    ground: ramp(0x1c4c84, 0x4c94c4, 0x90d0e8, 0xd0f4fc, 0xffffff),
    patch: ramp(0x2c4490, 0x5c80cc, 0x9cbcf0, 0xd8e8ff, 0xffffff),
    verge: ramp(0x3c6c98, 0x84b8d8, 0xc4e8f4, 0xffffff),
    groundTexture: ice,
    road: ramp(0x0c3060, 0x246498, 0x4c9cc8, 0x90d4ec, 0xecffff),
    roadTexture: packedIce,
    curbs: [ramp(0x3c1c7c, 0x7c4cd8, 0xb898ff, 0xf0e8ff), WHITE],
    line: ramp(0x70bcdc, 0xd8f8ff, 0xffffff),
    pool: { colors: ramp(0x04204c, 0x0c4884, 0x1c88bc, 0xa0f0ff), edge: ramp(0x78bcdc, 0xe0f8ff, 0xffffff), sea: 0.5, floating: [floe] },
    fence: { kind: 'wall', colors: [ramp(0x3c78ac, 0x8cc8e8, 0xdcf8ff, 0xffffff), ramp(0x3468a0, 0x78b4dc, 0xc4ecfc, 0xffffff)], post: WHITE },
    landmarks: [igloo, penguin],
    grove: { props: [spikes(0x14448c, 0x3c94d4, 0x98e4fc, 0xffffff), spikes(0x3c2c94, 0x7c70dc, 0xc4c4ff, 0xffffff), boulder(ramp(0x3470a4, 0x84c4e4, 0xd8f8ff, 0xffffff), WHITE)], floor: ramp(0x2c5c94, 0x5c9ccc, 0xa0d4ec, 0xdcf6ff, 0xffffff) },
    props: [penguin, penguin, dune(SNOW, 1.1), santa, boulder(ramp(0x3470a4, 0x84c4e4, 0xd8f8ff, 0xffffff), WHITE), snowman, dune(SNOW), spikes(0x14448c, 0x3c94d4, 0x98e4fc, 0xffffff)],
    density: 0.3,
    litter: [{ kind: 'shard', colors: ramp(0x4c94c8, 0xb8e8f8, 0xffffff) }],
    relief: 1.4,
    dust: 0xe0f8ff,
  },
  moon: {
    ground: ramp(0x1c1c2c, 0x44445a, 0x767688, 0xacacb8, 0xe8e8ec),
    patch: ramp(0x181828, 0x3a3a52, 0x68687e, 0x9c9cac, 0xdcdce4),
    verge: ramp(0x181824, 0x3c3c4c, 0x686878, 0x9c9ca8),
    groundTexture: craters,
    road: ramp(0x14142c, 0x2c2c50, 0x4c4c78, 0x7878a4, 0xb8b8dc),
    roadTexture: dirt,
    curbs: [ramp(0x5c3c04, 0xd89c10, 0xffdc50, 0xfffcc8), ramp(0x14141c, 0x2c2c3c, 0x585870, 0xa0a0b8)],
    line: ramp(0x2c7c8c, 0x5cf0f0, 0xe8ffff),
    fence: { kind: 'wall', colors: [ramp(0x2c2c44, 0x70708c, 0xb8b8cc, 0xffffff), ramp(0x5c3c04, 0xd89c10, 0xffdc50, 0xfffcc8)], post: STEEL },
    landmarks: [dome, rocket, lander, dish, dome],
    grove: { props: [boulder(ramp(0x141420, 0x40404f, 0x7c7c8c, 0xd8d8e0)), spikes(0x14142a, 0x44445c, 0x84849c, 0xe0e0f0), boulder(ramp(0x141420, 0x40404f, 0x7c7c8c, 0xd8d8e0))], floor: ramp(0x14142a, 0x34344e, 0x5e5e78, 0x9292a4, 0xd0d0da) },
    props: [boulder(ramp(0x141420, 0x40404f, 0x7c7c8c, 0xd8d8e0)), spikes(0x0c4c6c, 0x1cb4d0, 0x8cf8f4, 0xffffff), boulder(ramp(0x141420, 0x40404f, 0x7c7c8c, 0xd8d8e0))],
    density: 0.14,
    litter: [{ kind: 'stone', colors: ramp(0x20202c, 0x686878, 0xc8c8d0) }],
    relief: 1.5,
    dust: 0xc4c4d0,
    night: true,
    isDim: true,
  },
  mars: {
    ground: RED_DUST,
    patch: ramp(0x341210, 0x702c1c, 0xa85030, 0xd88454, 0xffc898),
    verge: ramp(0x2c100c, 0x682c1c, 0xa05838, 0xd89068),
    groundTexture: craters,
    road: ramp(0x241420, 0x4c3440, 0x745664, 0xa08490, 0xdcc8cc),
    roadTexture: dirt,
    curbs: [ramp(0x0c4c5c, 0x1cb4c8, 0x78f0f0, 0xe8ffff), WHITE],
    line: ramp(0x9a8c7c, 0xffe8d0, 0xffffff),
    fence: { kind: 'wall', colors: [WHITE, ramp(0x0c4c5c, 0x1cb4c8, 0x78f0f0, 0xe8ffff)], post: STEEL },
    landmarks: [dome, rover, mesa(RED_STONE), rocket, dish, lander, mesa(RED_STONE)],
    grove: { props: [boulder(RED_STONE), spikes(0x2c0e0c, 0x74301c, 0xb86038, 0xf4b07c), boulder(RED_STONE)], floor: ramp(0x2c100c, 0x642818, 0x9c4c2c, 0xcc8050, 0xf4bc8c) },
    props: [boulder(RED_STONE), rover, dune(RED_DUST), dune(RED_DUST), spikes(0x0c4c6c, 0x1cb4d0, 0x8cf8f4, 0xffffff), boulder(RED_STONE)],
    density: 0.22,
    litter: [{ kind: 'stone', colors: RED_STONE }, { kind: 'shard', colors: RED_STONE }],
    relief: 1.8,
    dust: 0xe09868,
  },
  rally: {
    ground: ramp(0x143420, 0x2c6430, 0x5c9038, 0x98bc50, 0xdcec90),
    patch: ramp(0x2c3414, 0x606424, 0x98943c, 0xccc060, 0xf4eca0),
    verge: ramp(0x34281c, 0x6c5840, 0xa49070, 0xd8c8a4),
    groundTexture: grass,
    road: ramp(0x4c4440, 0x807670, 0xaca298, 0xd0c8bc, 0xf4f0e4),
    roadTexture: gravel,
    curbs: [ramp(0x0c4024, 0x20a058, 0x68e098, 0xd0ffe0), WHITE],
    line: ramp(0x807670, 0xd8d0c4, 0xffffff),
    pool: { colors: ramp(0x0c2a4c, 0x1c5a90, 0x3c9ac4, 0xb4f0ff), edge: ramp(0x3a2814, 0x8a7a54, 0xd0c090) },
    fence: { kind: 'rails', colors: [ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8), WHITE], post: BARK },
    landmarks: [cabin, tent(BLUE, ramp(0x0c4024, 0x20a058, 0x90ffb0)), wheat, logPile, thatched, greenHill],
    grove: { props: [BIRCH, BIRCH, GOLDEN_BIRCH, conifer(PINE, false)], floor: ramp(0x102818, 0x244c24, 0x48702c, 0x7c9c40, 0xb8cc6c) },
    props: [BIRCH, logPile, bush(MEADOW_BUSH), BIRCH, haystack, tent(BLUE, ramp(0x0c4024, 0x20a058, 0x90ffb0)), GOLDEN_BIRCH, flowers(0xffe04a, 0xffffff, 0x6ca8ff), signpost],
    density: 0.36,
    litter: [{ kind: 'stone', colors: GRAVEL }, { kind: 'tuft', colors: GRASS }, { kind: 'tuft', colors: ramp(0x3c4414, 0x909430, 0xe0d870) }],
    relief: 1.3,
    dust: 0xe0d8c8,
  },
  quarry: {
    ground: ramp(0x44342c, 0x7c6450, 0xb0967c, 0xd8c4a4, 0xf8ecd0),
    patch: ramp(0x3c3834, 0x706a64, 0xa09890, 0xccc4b8, 0xf0ece0),
    verge: ramp(0x34302c, 0x645c54, 0x988e80, 0xccc0b0),
    groundTexture: gravelly,
    road: ramp(0x44403e, 0x746e68, 0xa09890, 0xc8c0b6, 0xf0ece4),
    roadTexture: gravel,
    curbs: [ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8), ramp(0x14141c, 0x2c2c3c, 0x585870, 0xa0a0b8)],
    line: ramp(0x746e68, 0xd8d0c4, 0xffffff),
    pool: { colors: ramp(0x0c4c54, 0x1c949c, 0x5cd4cc, 0xdcfff4), edge: ramp(0x54483c, 0xa89880, 0xf0e4cc) },
    fence: { kind: 'tyres', colors: [RUBBER, ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8)], post: RUBBER },
    landmarks: [crusher, mesa(GRAY_STONE, { taper: 0.4 }), excavator, mesa(YELLOW_ROCK, { taper: 0.36 }), dumpTruck, crusher],
    grove: { props: [heap(GRAVEL), boulder(GRAY_STONE), heap(YELLOW_ROCK), boulder(YELLOW_ROCK)], floor: ramp(0x34302c, 0x645c54, 0x988e80, 0xc4bab0, 0xece4d8) },
    props: [heap(GRAVEL), excavator, dumpTruck, cones, heap(YELLOW_ROCK), boulder(GRAY_STONE), heap(GRAVEL), dumpTruck],
    density: 0.4,
    litter: [{ kind: 'stone', colors: GRAY_STONE }, { kind: 'shard', colors: YELLOW_ROCK }, { kind: 'stone', colors: GRAVEL }],
    relief: 1.8,
    dust: 0xe4d8c4,
  },
  highway: {
    ground: ramp(0x1c3c1c, 0x40702c, 0x74a03c, 0xacc85c, 0xe8f0a0),
    patch: ramp(0x3c3c18, 0x707028, 0xa8a040, 0xd4c868, 0xf8f0a8),
    verge: ramp(0x34302c, 0x68645c, 0xa09a8c, 0xd4d0c0),
    groundTexture: grass,
    road: ramp(0x1c1e26, 0x3a3e48, 0x5c626c, 0x868c94, 0xc0c4c8),
    roadTexture: asphalt,
    curbs: [ramp(0x2c2e38, 0x5c606c, 0x9498a4, 0xd4d8dc), ramp(0x3c3e48, 0x787c88, 0xb0b4bc, 0xe8ecf0)],
    line: WHITE,
    pool: { colors: ramp(0x0c2a5c, 0x1c5aa0, 0x3c9ad4, 0xb4f0ff), edge: ramp(0x3a2814, 0x9a7a44, 0xe0c890) },
    fence: { kind: 'wall', colors: [ramp(0x3c3e48, 0x8c909c, 0xc8ccd4, 0xffffff), ramp(0x2c4c5c, 0x5c98ac, 0xa4d4dc, 0xf0ffff)], post: STEEL },
    landmarks: [gasStation(day), roadSign, tollGate, wheat, truck, motel(day), roadSign, billboard, cabbage],
    grove: { props: [OAK, LINDEN, conifer(PINE, false)], floor: ramp(0x0a281c, 0x174c28, 0x34762e, 0x64a040, 0xa0c860) },
    props: [truck, roadSign, bush(MEADOW_BUSH), wheat, truck, OAK, cones, billboard, parkedCars, LINDEN, thatched],
    density: 0.32,
    litter: [{ kind: 'tuft', colors: GRASS }, { kind: 'tuft', colors: ramp(0x3c4414, 0x909430, 0xe0d870) }],
    relief: 1,
    dust: 0xc4bca8,
    lanes: true,
  },
  nightway: {
    ground: ramp(0x081420, 0x142c38, 0x28484c, 0x4c7468, 0x90b49c),
    patch: ramp(0x0c1028, 0x1c2848, 0x344468, 0x5c7090, 0x9cb0c8),
    verge: ramp(0x12121e, 0x2c2c3c, 0x505060, 0x848494),
    groundTexture: grass,
    road: ramp(0x0a0a18, 0x1a1c2e, 0x30344a, 0x50566c, 0x8890a4),
    roadTexture: asphalt,
    curbs: [ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8), ramp(0x1c1e2c, 0x44485c, 0x7c8094, 0xc0c4d4)],
    line: WHITE,
    fence: { kind: 'wall', colors: [ramp(0x1c2438, 0x4c5c7c, 0x8ca0c0, 0xe0ecff), ramp(0x5c3c04, 0xc88c10, 0xffd050, 0xfffcc8)], post: STEEL },
    landmarks: [motel(dark), gasStation(dark), billboard, roadSign, motel(dark), truck, tollGate],
    grove: { props: [conifer(ramp(0x04141c, 0x0c3038, 0x1c5450, 0x5c8c78), false), leafyTree(0x04141c, 0x0c3434, 0x205c4c, 0x609878), conifer(ramp(0x04141c, 0x0c3038, 0x1c5450, 0x5c8c78), false)], floor: ramp(0x060e18, 0x0e2028, 0x1c383c, 0x385c54, 0x709080) },
    props: [lamp, truck, billboard, lamp, bush(ramp(0x081c28, 0x144440, 0x2c7c5c, 0x7cc890)), roadSign, tenement(dark), truck, cones],
    density: 0.36,
    litter: [{ kind: 'tuft', colors: ramp(0x0a1c24, 0x28504c, 0x6c9c84) }],
    relief: 1,
    dust: 0x7c84a0,
    night: true,
    lanes: true,
  },
  rain: {
    ground: ramp(0x0a2824, 0x184c38, 0x347048, 0x64a060, 0xb0d8a0),
    patch: ramp(0x0c2c2c, 0x205c44, 0x407c54, 0x74ac70, 0xb8e0ac),
    verge: ramp(0x1c1814, 0x44382c, 0x70604c, 0xa8987c),
    groundTexture: grass,
    road: ramp(0x0e1420, 0x222e40, 0x3c4e62, 0x64809a, 0xb8d8ec),
    roadTexture: asphalt,
    curbs: [ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8), WHITE],
    line: WHITE,
    pool: { colors: ramp(0x102c48, 0x24587c, 0x4c90ac, 0xc4ecf0), edge: ramp(0x241c14, 0x5c4c34, 0x9c8c64) },
    fence: { kind: 'rails', colors: [WHITE, ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8)], post: STEEL },
    landmarks: [cottage, busStop, church, cabbage, farm, windmill, thatched],
    grove: { props: [leafyTree(0x04201c, 0x10483c, 0x2c7850, 0x78b480), conifer(SPRUCE, false), leafyTree(0x04201c, 0x18503c, 0x3c8058, 0x90c890)], floor: ramp(0x081c1c, 0x12382c, 0x28583c, 0x508050, 0x90b484) },
    props: [pond(ramp(0x18405c, 0x346c90, 0x70b0cc, 0xd8f4fc), ramp(0x1c1814, 0x5c4c34)), stroller, pond(ramp(0x18405c, 0x346c90, 0x70b0cc, 0xd8f4fc), ramp(0x1c1814, 0x5c4c34)), bush(ramp(0x082420, 0x1c5c3c, 0x489454, 0xa8dc90)), cottage, stroller, thatched, reeds, mushrooms],
    density: 0.4,
    litter: [{ kind: 'tuft', colors: ramp(0x0a2824, 0x347048, 0xa0cc90) }, { kind: 'stone', colors: GRAY_STONE }],
    relief: 1,
    dust: 0x9cc4dc,
    rain: 'shower',
  },
  storm: {
    ground: ramp(0x080c1c, 0x141e38, 0x263654, 0x445c7c, 0x88a8c0),
    patch: ramp(0x0a1428, 0x182c48, 0x2c4868, 0x4c6c8c, 0x8cb0c8),
    verge: ramp(0x101424, 0x242c44, 0x404c68, 0x6c7c98),
    groundTexture: paving,
    road: ramp(0x060a16, 0x121c30, 0x24344e, 0x466080, 0x9cc4e4),
    roadTexture: asphalt,
    curbs: [ramp(0x5c3c04, 0xe0a010, 0xffdc50, 0xfffcc8), ramp(0x0c2c5c, 0x1c78d0, 0x78c8ff, 0xf0ffff)],
    line: WHITE,
    fence: { kind: 'wall', colors: [ramp(0x1c2438, 0x4c5c7c, 0x8ca0c0, 0xe0ecff), ramp(0x0c2c5c, 0x1c78d0, 0x78c8ff, 0xf0ffff)], post: STEEL },
    landmarks: [tower(dark), busStop, billboard, tower(dark), tenement(dark)],
    grove: { overlap: 0.92, props: [tower(dark), tenement(dark)], floor: ramp(0x060a18, 0x101830, 0x1e2c48, 0x384c6c, 0x6c84a0) },
    props: [tenement(dark), stroller, pond(ramp(0x0c1c40, 0x1c4880, 0x4c98d0, 0xc8f4ff), ramp(0x101424, 0x2c3854)), tower(dark), lamp, stroller, tenement(dark), parkedCars],
    density: 0.7,
    litter: [],
    relief: 0,
    dust: 0x8cb8dc,
    night: true,
    rain: 'storm',
  },
};

/** Betonowe rampy na asfaltowych trasach, a na pozostałych drewniane. */
export const RAMP_COLORS = {
  concrete: ramp(0x3c3c50, 0x74748a, 0xa8a8ba, 0xd8d8e2, 0xffffff),
  wood: ramp(0x3c1c0c, 0x7c4820, 0xb87c40, 0xe4b478, 0xffe8c0),
};

/** Kafelek z jasnością każdego piksela. */
export function bakeTexture(texture: Texture): Float32Array {
  return Float32Array.from({ length: TILE * TILE }, (_, i) => clamp(texture(i % TILE, Math.floor(i / TILE)), 0, 1.1));
}

/** Maluje po kilka odmian każdej ozdoby, żeby las nie wyglądał jak z pieczątki. */
export function growProps({ landmarks, grove, props, pool }: Scenery, isLit = false): { landmarks: Prop[]; grove: Prop[]; open: Prop[]; floating: Prop[] } {
  resetProps(isLit);
  const vary = (list: (() => Prop)[], count: number) => list.flatMap((draw) => Array.from({ length: count }, draw));
  return { landmarks: vary(landmarks, 1), grove: vary(grove.props, 3), open: vary(props, 2), floating: vary(pool?.floating ?? [], 5) };
}

/** Od 0 na otwartym terenie do 1 w środku zagajnika. */
export const groveAt = (x: number, y: number): number => smoothstep(0.5, 0.62, noise(x / 105 + 31, y / 95 + 17) * 0.75 + noise(x / 26, y / 24 + 5) * 0.25);

/** Miękka plama szerokości podanej w jednostkach trasy, do mieszania barw ziemi. */
export const patchAt = (x: number, y: number): number => smoothstep(0.45, 0.68, noise(x / 45, y / 38) * 0.7 + noise(x / 11 + 7, y / 9) * 0.3);
