import type { Words } from '../language';
import type { Level } from './classes';
import { SURFACES, type Surface, type Track } from './tracks';

/** Kształt nadwozia. Rysuje go carArt.ts. */
export type Body =
  | 'coupe'
  | 'hatch'
  | 'touring'
  | 'beetle'
  | 'buggy'
  | 'plow'
  | 'rally'
  | 'van'
  | 'wedge'
  | 'muscle'
  | 'monster'
  | 'formula'
  | 'rover'
  | 'taxi'
  | 'police'
  | 'tractor'
  | 'pickup'
  | 'hotrod'
  | 'ambulance'
  | 'safari'
  | 'fire'
  | 'prototype'
  | 'roadster'
  | 'dragster'
  | 'phantom'
  | 'truck';

export interface CarModel {
  /** Od tej nazwy zależy zapis wybranego auta w telefonie, więc nie wolno jej zmieniać. */
  id: string;
  name: Words;
  description: Words;
  /** Klasa auta. */
  level: Level;
  body: Body;
  color: number;
  accent: number;
  /** Oceny od 1 do 10. W jednej klasie dają razem tyle samo: od 14 w pierwszej do 22 w piątej. Tylko Rzep ma o jeden więcej. */
  speed: number;
  acceleration: number;
  grip: number;
  /** Cięższe auto rozpycha lżejsze. Przyczepność też w tym pomaga. */
  mass?: number;
  /** Nie zwalnia na poboczu. */
  offRoad?: boolean;
  /** Trasa, której wygranie odblokowuje auto. Bez niej auto jest dostępne od początku. */
  prize?: Track['id'];
}

export const MODELS: CarModel[] = [
  {
    id: 'spark',
    name: { en: 'Spark', pl: 'Iskra' },
    description: { en: 'Small and quick off the line', pl: 'Mała i szybko się rozpędza' },
    level: 1,
    body: 'hatch',
    color: 0xffb818,
    accent: 0x2a2440,
    speed: 4,
    acceleration: 6,
    grip: 4,
  },
  {
    id: 'dot',
    name: { en: 'Dot', pl: 'Kropka' },
    description: { en: 'Well balanced', pl: 'Równa we wszystkim' },
    level: 1,
    body: 'beetle',
    color: 0xf04a28,
    accent: 0x17121f,
    speed: 5,
    acceleration: 4,
    grip: 5,
    prize: 'meadow',
  },
  {
    id: 'wave',
    name: { en: 'Wave', pl: 'Fala' },
    description: { en: 'A heavy van with a surfboard', pl: 'Ciężki bus z deską na dachu' },
    level: 1,
    body: 'van',
    color: 0x26bfc4,
    accent: 0xfff4d8,
    speed: 5,
    acceleration: 5,
    grip: 4,
    mass: 1.6,
    prize: 'beach',
  },
  {
    id: 'taxi',
    name: { en: 'Taxi', pl: 'Taksówka' },
    description: { en: 'Knows every shortcut', pl: 'Zna każdy skrót' },
    level: 1,
    body: 'taxi',
    color: 0xffd400,
    accent: 0x17121f,
    speed: 5,
    acceleration: 5,
    grip: 4,
    prize: 'boulevard',
  },
  {
    id: 'tractor',
    name: { en: 'Tractor', pl: 'Traktor' },
    description: { en: 'Slow, but no field can stop it', pl: 'Powolny, ale pole mu niestraszne' },
    level: 1,
    body: 'tractor',
    color: 0x3fa83c,
    accent: 0xf4c81c,
    speed: 3,
    acceleration: 5,
    grip: 6,
    mass: 1.8,
    offRoad: true,
    prize: 'lane',
  },
  {
    id: 'burr',
    name: { en: 'Burr', pl: 'Rzep' },
    description: { en: 'Sticks to the road', pl: 'Mocno trzyma się drogi' },
    level: 2,
    body: 'touring',
    color: 0x2f7fe8,
    accent: 0xffffff,
    speed: 5,
    acceleration: 4,
    grip: 8,
  },
  {
    id: 'fox',
    name: { en: 'Fox', pl: 'Lis' },
    description: { en: 'A rally car for twisty tracks', pl: 'Rajdówka na kręte trasy' },
    level: 2,
    body: 'rally',
    color: 0xf4f0e8,
    accent: 0xf06a1c,
    speed: 5,
    acceleration: 5,
    grip: 6,
    prize: 'autumn',
  },
  {
    id: 'scorpion',
    name: { en: 'Scorpion', pl: 'Skorpion' },
    description: { en: 'Keeps its speed off the road', pl: 'Nie zwalnia na poboczu' },
    level: 2,
    body: 'buggy',
    color: 0xf0c23c,
    accent: 0xd8401c,
    speed: 5,
    acceleration: 6,
    grip: 5,
    offRoad: true,
    prize: 'desert',
  },
  {
    id: 'plow',
    name: { en: 'Plow', pl: 'Pług' },
    description: { en: 'Heavy, pushes rivals aside', pl: 'Ciężki, rozpycha rywali' },
    level: 2,
    body: 'plow',
    color: 0xff7a1a,
    accent: 0xffe9a8,
    speed: 6,
    acceleration: 4,
    grip: 6,
    mass: 2.6,
    prize: 'winter',
  },
  {
    id: 'sheriff',
    name: { en: 'Sheriff', pl: 'Szeryf' },
    description: { en: 'A fast patrol car', pl: 'Szybki radiowóz' },
    level: 2,
    body: 'police',
    color: 0x1c2a5c,
    accent: 0xf4f4fa,
    speed: 6,
    acceleration: 5,
    grip: 5,
    prize: 'market',
  },
  {
    id: 'lumberjack',
    name: { en: 'Lumberjack', pl: 'Drwal' },
    description: { en: 'A pickup loaded with logs', pl: 'Pikap pełen kłód' },
    level: 2,
    body: 'pickup',
    color: 0xb8342c,
    accent: 0xe8dcc0,
    speed: 5,
    acceleration: 6,
    grip: 5,
    mass: 1.7,
    prize: 'birches',
  },
  {
    id: 'arrow',
    name: { en: 'Arrow', pl: 'Strzała' },
    description: { en: 'Very fast on the straights', pl: 'Bardzo szybka na prostej' },
    level: 3,
    body: 'coupe',
    color: 0xe8303a,
    accent: 0xfff0d8,
    speed: 8,
    acceleration: 5,
    grip: 5,
  },
  {
    id: 'neon',
    name: { en: 'Neon', pl: 'Neon' },
    description: { en: 'A wedge from the eighties', pl: 'Klin z lat osiemdziesiątych' },
    level: 3,
    body: 'wedge',
    color: 0xe838b8,
    accent: 0x38f0f0,
    speed: 7,
    acceleration: 7,
    grip: 4,
    prize: 'city',
  },
  {
    id: 'blaze',
    name: { en: 'Blaze', pl: 'Płomyk' },
    description: { en: 'Leaps forward, slides in corners', pl: 'Rwie do przodu, ślizga się w zakrętach' },
    level: 3,
    body: 'hotrod',
    color: 0x6a2ca8,
    accent: 0xffb020,
    speed: 7,
    acceleration: 8,
    grip: 3,
    prize: 'harvest',
  },
  {
    id: 'siren',
    name: { en: 'Siren', pl: 'Syrena' },
    description: { en: 'A heavy ambulance in a hurry', pl: 'Ciężka karetka, zawsze się spieszy' },
    level: 3,
    body: 'ambulance',
    color: 0xf8f8fc,
    accent: 0x12a058,
    speed: 6,
    acceleration: 7,
    grip: 5,
    mass: 1.6,
    prize: 'express',
  },
  {
    id: 'zebra',
    name: { en: 'Zebra', pl: 'Zebra' },
    description: { en: 'Keeps its speed off the road', pl: 'Nie zwalnia na poboczu' },
    level: 3,
    body: 'safari',
    color: 0xf0e8d8,
    accent: 0x2c2830,
    speed: 5,
    acceleration: 5,
    grip: 8,
    mass: 1.5,
    offRoad: true,
    prize: 'mirage',
  },
  {
    id: 'magma',
    name: { en: 'Magma', pl: 'Magma' },
    description: { en: 'Big engine, little patience', pl: 'Wielki silnik, mało cierpliwości' },
    level: 4,
    body: 'muscle',
    color: 0x33303e,
    accent: 0xff6a14,
    speed: 8,
    acceleration: 8,
    grip: 4,
    mass: 1.4,
    prize: 'volcano',
  },
  {
    id: 'swamper',
    name: { en: 'Swamper', pl: 'Bagiennik' },
    description: { en: 'Heavy, keeps its speed off the road', pl: 'Ciężki, nie zwalnia na poboczu' },
    level: 4,
    body: 'monster',
    color: 0x5cb82e,
    accent: 0x5a2f8c,
    speed: 6,
    acceleration: 6,
    grip: 8,
    mass: 2.2,
    offRoad: true,
    prize: 'swamp',
  },
  {
    id: 'fireman',
    name: { en: 'Fireman', pl: 'Strażak' },
    description: { en: 'The heaviest one, with a ladder', pl: 'Bardzo ciężki, z drabiną na dachu' },
    level: 4,
    body: 'fire',
    color: 0xd81c24,
    accent: 0xf8f4ec,
    speed: 7,
    acceleration: 6,
    grip: 7,
    mass: 3,
    prize: 'lava',
  },
  {
    id: 'thunder',
    name: { en: 'Thunder', pl: 'Grom' },
    description: { en: 'Built for long races', pl: 'Zbudowany na długie wyścigi' },
    level: 4,
    body: 'prototype',
    color: 0x1450c8,
    accent: 0xff8a1c,
    speed: 9,
    acceleration: 5,
    grip: 6,
    prize: 'grandprix',
  },
  {
    id: 'lemon',
    name: { en: 'Lemon', pl: 'Cytryna' },
    description: { en: 'Open top, very lively', pl: 'Bez dachu i bardzo żwawa' },
    level: 4,
    body: 'roadster',
    color: 0xc8f030,
    accent: 0x18803c,
    speed: 6,
    acceleration: 8,
    grip: 6,
    prize: 'interchange',
  },
  {
    id: 'icicle',
    name: { en: 'Icicle', pl: 'Sopel' },
    description: { en: 'Fast with good grip, slow to start', pl: 'Szybki i przyczepny, rusza powoli' },
    level: 5,
    body: 'formula',
    color: 0x9ae4ff,
    accent: 0x2348c8,
    speed: 9,
    acceleration: 5,
    grip: 8,
    prize: 'glacier',
  },
  {
    id: 'cosmo',
    name: { en: 'Cosmo', pl: 'Kosmo' },
    description: { en: 'A rover that keeps its speed off the road', pl: 'Łazik, który nie zwalnia na poboczu' },
    level: 5,
    body: 'rover',
    color: 0xd8dcec,
    accent: 0xffc21c,
    speed: 7,
    acceleration: 8,
    grip: 7,
    offRoad: true,
    prize: 'moon',
  },
  {
    id: 'rocket',
    name: { en: 'Rocket', pl: 'Rakieta' },
    description: { en: 'Unbeatable on the straights', pl: 'Na prostej nie do pobicia' },
    level: 5,
    body: 'dragster',
    color: 0xf02c88,
    accent: 0xfff4e0,
    speed: 10,
    acceleration: 9,
    grip: 3,
    prize: 'fastlane',
  },
  {
    id: 'phantom',
    name: { en: 'Phantom', pl: 'Widmo' },
    description: { en: 'Came from the future', pl: 'Przyjechało z przyszłości' },
    level: 5,
    body: 'phantom',
    color: 0x343a5c,
    accent: 0x2cf4d0,
    speed: 8,
    acceleration: 7,
    grip: 7,
    prize: 'metropolis',
  },
  {
    id: 'titan',
    name: { en: 'Titan', pl: 'Tytan' },
    description: { en: 'Pushes everyone aside', pl: 'Spycha wszystkich z drogi' },
    level: 5,
    body: 'truck',
    color: 0x0c8c94,
    accent: 0xffd8a0,
    speed: 7,
    acceleration: 6,
    grip: 9,
    mass: 3.2,
    prize: 'quarry',
  },
];

/** Ocena auta w terenie, na śniegu, piasku i błocie, od 1 do 10. Pomaga przyczepność, a szkodzą szybkie, szosowe opony. */
export function terrainRating({ speed, grip, offRoad = false }: CarModel): number {
  return Math.max(1, Math.min(10, Math.round(2 + (grip - speed / 2 + (offRoad ? 1.5 : 0)) * 1.4)));
}

/** Od takiej oceny w dół auto nie nadaje się w teren. */
const HOPELESS = 3;

/** Czy auto nie poradzi sobie na tej nawierzchni. */
export const isHopeless = (model: CarModel, surface: Surface): boolean => SURFACES[surface].loose >= 0.9 && terrainRating(model) <= HOPELESS;

/** Osiągi auta w jednostkach z rules.ts. */
export function performance(model: CarModel) {
  const { speed, acceleration, grip, mass = 1, offRoad = false } = model;
  return {
    topSpeed: 142 + speed * 4,
    acceleration: 92 + acceleration * 8,
    /** Mnożnik przyczepności trasy. */
    grip: 0.73 + grip * 0.05,
    terrain: terrainRating(model),
    /** Siła w zderzeniach: ciężkie i przyczepne auto spycha mocniej i trudniej je zepchnąć. */
    power: mass * (0.4 + grip * 0.1),
    /** Jaka część prędkości zostaje na poboczu. */
    roadside: offRoad ? 0.95 : 0.55,
  };
}

/** Trzech rywali w innych autach niż gracz: najpierw z podanej klasy, a gdy zabraknie, z sąsiednich. Numer zmienia zestaw. Na śnieg i piasek nikt nie bierze ścigacza. */
export function rivalModels(player: CarModel, level: Level, shift: number, surface: Surface): CarModel[] {
  const others = MODELS.filter((model) => model.id !== player.id && !isHopeless(model, surface));
  const away = (model: CarModel) => Math.abs(model.level - level);
  return others.map((_, i) => others[(i + shift) % others.length]!).sort((a, b) => away(a) - away(b)).slice(0, 3);
}
