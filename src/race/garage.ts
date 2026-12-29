import type { Words } from '../language';
import type { CarType, Level } from './classes';
import { SURFACES, type Surface, type Track } from './tracks';

/** Kształt nadwozia. Rysuje go carArt.ts. */
export type Body =
  | 'coupe'
  | 'hatch'
  | 'touring'
  | 'kart'
  | 'buggy'
  | 'plow'
  | 'rally'
  | 'surfer'
  | 'wedge'
  | 'muscle'
  | 'monster'
  | 'formula'
  | 'rover'
  | 'taxi'
  | 'patrol'
  | 'boxy'
  | 'limo'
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
  type: CarType;
  /** Klasa auta. */
  level: Level;
  body: Body;
  color: number;
  accent: number;
  /** Oceny od 1 do 20. */
  speed: number;
  acceleration: number;
  /** Przyczepność na twardej drodze. */
  grip: number;
  /** Jak auto radzi sobie na śniegu, lodzie, piasku, w błocie i na poboczu. */
  terrain: number;
  /** Cięższe auto rozpycha lżejsze. Przyczepność też w tym pomaga. */
  mass: number;
  /** Trasa, której wygranie odblokowuje auto. Bez niej auto jest dostępne od początku. */
  prize?: Track['id'];
}

export const MODELS: CarModel[] = [
  {
    id: 'spark',
    name: { en: 'Spark', pl: 'Iskra' },
    description: { en: 'Small and quick off the line', pl: 'Mała i szybko się rozpędza' },
    type: 'sport',
    level: 1,
    body: 'hatch',
    color: 0xffb818,
    accent: 0x2a2440,
    speed: 10,
    acceleration: 11,
    grip: 9,
    terrain: 5,
    mass: 5,
  },
  {
    id: 'neon',
    name: { en: 'Neon', pl: 'Neon' },
    description: { en: 'A wedge from the eighties', pl: 'Klin z lat osiemdziesiątych' },
    type: 'sport',
    level: 3,
    body: 'wedge',
    color: 0xe838b8,
    accent: 0x38f0f0,
    speed: 14,
    acceleration: 14,
    grip: 10,
    terrain: 2,
    mass: 6,
    prize: 'city',
  },
  {
    id: 'arrow',
    name: { en: 'Arrow', pl: 'Strzała' },
    description: { en: 'Very fast on the straights', pl: 'Bardzo szybka na prostej' },
    type: 'sport',
    level: 3,
    body: 'coupe',
    color: 0xe8303a,
    accent: 0xfff0d8,
    speed: 15,
    acceleration: 12,
    grip: 11,
    terrain: 3,
    mass: 7,
  },
  {
    id: 'lemon',
    name: { en: 'Lemon', pl: 'Cytryna' },
    description: { en: 'Open top, very lively', pl: 'Bez dachu i bardzo żwawa' },
    type: 'sport',
    level: 4,
    body: 'roadster',
    color: 0xc8f030,
    accent: 0x18803c,
    speed: 14,
    acceleration: 16,
    grip: 13,
    terrain: 4,
    mass: 5,
    prize: 'interchange',
  },
  {
    id: 'magma',
    name: { en: 'Magma', pl: 'Magma' },
    description: { en: 'Big engine, little patience', pl: 'Wielki silnik, mało cierpliwości' },
    type: 'sport',
    level: 4,
    body: 'muscle',
    color: 0x33303e,
    accent: 0xff6a14,
    speed: 16,
    acceleration: 17,
    grip: 9,
    terrain: 3,
    mass: 10,
    prize: 'volcano',
  },
  {
    id: 'phantom',
    name: { en: 'Phantom', pl: 'Widmo' },
    description: { en: 'Came from the future', pl: 'Przyjechało z przyszłości' },
    type: 'sport',
    level: 5,
    body: 'phantom',
    color: 0x343a5c,
    accent: 0x2cf4d0,
    speed: 18,
    acceleration: 16,
    grip: 14,
    terrain: 3,
    mass: 7,
    prize: 'metropolis',
  },
  {
    id: 'dot',
    name: { en: 'Dot', pl: 'Kropka' },
    description: { en: 'A tiny go-kart', pl: 'Malutki gokart, pierwszy w zakrętach' },
    type: 'race',
    level: 1,
    body: 'kart',
    color: 0xf04a28,
    accent: 0x17121f,
    speed: 9,
    acceleration: 13,
    grip: 11,
    terrain: 2,
    mass: 2,
    prize: 'meadow',
  },
  {
    id: 'burr',
    name: { en: 'Burr', pl: 'Rzep' },
    description: { en: 'Sticks to asphalt', pl: 'Klei się do asfaltu' },
    type: 'race',
    level: 2,
    body: 'touring',
    color: 0x2f7fe8,
    accent: 0xffffff,
    speed: 12,
    acceleration: 11,
    grip: 14,
    terrain: 3,
    mass: 6,
  },
  {
    id: 'blaze',
    name: { en: 'Blaze', pl: 'Płomyk' },
    description: { en: 'Leaps forward, slides in corners', pl: 'Rwie do przodu, ślizga się w zakrętach' },
    type: 'race',
    level: 3,
    body: 'hotrod',
    color: 0x6a2ca8,
    accent: 0xffb020,
    speed: 15,
    acceleration: 18,
    grip: 8,
    terrain: 2,
    mass: 6,
    prize: 'harvest',
  },
  {
    id: 'thunder',
    name: { en: 'Thunder', pl: 'Grom' },
    description: { en: 'Built for long races', pl: 'Zbudowany na długie wyścigi' },
    type: 'race',
    level: 4,
    body: 'prototype',
    color: 0x1450c8,
    accent: 0xff8a1c,
    speed: 18,
    acceleration: 13,
    grip: 15,
    terrain: 1,
    mass: 6,
    prize: 'grandprix',
  },
  {
    id: 'icicle',
    name: { en: 'Icicle', pl: 'Sopel' },
    description: { en: 'Fast with superb grip, asphalt only', pl: 'Szybki i przyczepny, ale tylko na asfalcie' },
    type: 'race',
    level: 5,
    body: 'formula',
    color: 0x9ae4ff,
    accent: 0x2348c8,
    speed: 19,
    acceleration: 15,
    grip: 17,
    terrain: 1,
    mass: 4,
    prize: 'glacier',
  },
  {
    id: 'rocket',
    name: { en: 'Rocket', pl: 'Rakieta' },
    description: { en: 'Unbeatable on the straights', pl: 'Na prostej nie do pobicia' },
    type: 'race',
    level: 5,
    body: 'dragster',
    color: 0xf02c88,
    accent: 0xfff4e0,
    speed: 20,
    acceleration: 20,
    grip: 9,
    terrain: 1,
    mass: 5,
    prize: 'fastlane',
  },
  {
    id: 'fox',
    name: { en: 'Fox', pl: 'Lis' },
    description: { en: 'A rally car for any road', pl: 'Rajdówka na każdą drogę' },
    type: 'offroad',
    level: 1,
    body: 'rally',
    color: 0xf4f0e8,
    accent: 0xf06a1c,
    speed: 9,
    acceleration: 10,
    grip: 11,
    terrain: 13,
    mass: 6,
  },
  {
    id: 'scorpion',
    name: { en: 'Scorpion', pl: 'Skorpion' },
    description: { en: 'Jumps over dunes like a hare', pl: 'Skacze po wydmach jak zając' },
    type: 'offroad',
    level: 2,
    body: 'buggy',
    color: 0xf0c23c,
    accent: 0xd8401c,
    speed: 10,
    acceleration: 12,
    grip: 10,
    terrain: 16,
    mass: 5,
    prize: 'desert',
  },
  {
    id: 'zebra',
    name: { en: 'Zebra', pl: 'Zebra' },
    description: { en: 'Calm and unstoppable', pl: 'Spokojna i nie do zatrzymania' },
    type: 'offroad',
    level: 3,
    body: 'safari',
    color: 0xf0e8d8,
    accent: 0x2c2830,
    speed: 10,
    acceleration: 10,
    grip: 12,
    terrain: 18,
    mass: 11,
    prize: 'mirage',
  },
  {
    id: 'swamper',
    name: { en: 'Swamper', pl: 'Bagiennik' },
    description: { en: 'Mud is its home', pl: 'W błocie czuje się jak w domu' },
    type: 'offroad',
    level: 4,
    body: 'monster',
    color: 0x5cb82e,
    accent: 0x5a2f8c,
    speed: 11,
    acceleration: 11,
    grip: 11,
    terrain: 20,
    mass: 15,
    prize: 'swamp',
  },
  {
    id: 'cosmo',
    name: { en: 'Cosmo', pl: 'Kosmo' },
    description: { en: 'A rover for any planet', pl: 'Łazik na każdą planetę' },
    type: 'offroad',
    level: 5,
    body: 'rover',
    color: 0xd8dcec,
    accent: 0xffc21c,
    speed: 13,
    acceleration: 13,
    grip: 12,
    terrain: 19,
    mass: 9,
    prize: 'moon',
  },
  {
    id: 'wave',
    name: { en: 'Wave', pl: 'Fala' },
    description: { en: 'Off to the beach with a surfboard', pl: 'Jedzie na plażę z deską na dachu' },
    type: 'suv',
    level: 1,
    body: 'surfer',
    color: 0x26bfc4,
    accent: 0xfff4d8,
    speed: 9,
    acceleration: 8,
    grip: 9,
    terrain: 9,
    mass: 10,
    prize: 'beach',
  },
  {
    id: 'sheriff',
    name: { en: 'Sheriff', pl: 'Szeryf' },
    description: { en: 'A patrol SUV, always in pursuit', pl: 'Radiowóz, zawsze w pościgu' },
    type: 'suv',
    level: 2,
    body: 'patrol',
    color: 0x1c2a5c,
    accent: 0xf4f4fa,
    speed: 12,
    acceleration: 11,
    grip: 10,
    terrain: 8,
    mass: 10,
    prize: 'market',
  },
  {
    id: 'lumberjack',
    name: { en: 'Lumberjack', pl: 'Drwal' },
    description: { en: 'A pickup loaded with logs', pl: 'Pikap pełen kłód' },
    type: 'suv',
    level: 3,
    body: 'pickup',
    color: 0xb8342c,
    accent: 0xe8dcc0,
    speed: 11,
    acceleration: 12,
    grip: 11,
    terrain: 12,
    mass: 12,
    prize: 'birches',
  },
  {
    id: 'granite',
    name: { en: 'Granite', pl: 'Granit' },
    description: { en: 'Square and hard as rock', pl: 'Kanciasty i twardy jak skała' },
    type: 'suv',
    level: 4,
    body: 'boxy',
    color: 0x5c7a58,
    accent: 0xe8dcc0,
    speed: 12,
    acceleration: 11,
    grip: 12,
    terrain: 15,
    mass: 14,
    prize: 'hedges',
  },
  {
    id: 'baron',
    name: { en: 'Baron', pl: 'Baron' },
    description: { en: 'Luxury in a hurry', pl: 'Luksus, który się spieszy' },
    type: 'suv',
    level: 5,
    body: 'limo',
    color: 0x2c2440,
    accent: 0xd8c8f0,
    speed: 14,
    acceleration: 13,
    grip: 13,
    terrain: 11,
    mass: 13,
    prize: 'fair',
  },
  {
    id: 'taxi',
    name: { en: 'Taxi', pl: 'Taksówka' },
    description: { en: 'Knows every shortcut', pl: 'Zna każdy skrót' },
    type: 'other',
    level: 1,
    body: 'taxi',
    color: 0xffd400,
    accent: 0x17121f,
    speed: 10,
    acceleration: 10,
    grip: 10,
    terrain: 5,
    mass: 8,
    prize: 'boulevard',
  },
  {
    id: 'tractor',
    name: { en: 'Tractor', pl: 'Traktor' },
    description: { en: 'Slow, but no field can stop it', pl: 'Powolny, ale pole mu niestraszne' },
    type: 'other',
    level: 1,
    body: 'tractor',
    color: 0x3fa83c,
    accent: 0xf4c81c,
    speed: 5,
    acceleration: 9,
    grip: 11,
    terrain: 17,
    mass: 12,
    prize: 'lane',
  },
  {
    id: 'plow',
    name: { en: 'Plow', pl: 'Pług' },
    description: { en: 'Heavy, pushes rivals aside', pl: 'Ciężki, rozpycha rywali' },
    type: 'other',
    level: 2,
    body: 'plow',
    color: 0xff7a1a,
    accent: 0xffe9a8,
    speed: 8,
    acceleration: 8,
    grip: 12,
    terrain: 15,
    mass: 19,
    prize: 'winter',
  },
  {
    id: 'siren',
    name: { en: 'Siren', pl: 'Syrena' },
    description: { en: 'A heavy ambulance in a hurry', pl: 'Ciężka karetka, zawsze się spieszy' },
    type: 'other',
    level: 3,
    body: 'ambulance',
    color: 0xf8f8fc,
    accent: 0x12a058,
    speed: 13,
    acceleration: 14,
    grip: 11,
    terrain: 6,
    mass: 12,
    prize: 'express',
  },
  {
    id: 'fireman',
    name: { en: 'Fireman', pl: 'Strażak' },
    description: { en: 'Very heavy, with a ladder', pl: 'Bardzo ciężki, z drabiną na dachu' },
    type: 'other',
    level: 4,
    body: 'fire',
    color: 0xd81c24,
    accent: 0xf8f4ec,
    speed: 12,
    acceleration: 11,
    grip: 13,
    terrain: 9,
    mass: 18,
    prize: 'lava',
  },
  {
    id: 'titan',
    name: { en: 'Titan', pl: 'Tytan' },
    description: { en: 'Pushes everyone aside', pl: 'Spycha wszystkich z drogi' },
    type: 'other',
    level: 5,
    body: 'truck',
    color: 0x0c8c94,
    accent: 0xffd8a0,
    speed: 14,
    acceleration: 12,
    grip: 15,
    terrain: 10,
    mass: 20,
    prize: 'quarry',
  },
];

/** Od takiej oceny terenowej w dół auto nie nadaje się na śnieg, piasek ani błoto. */
const HOPELESS = 6;

/** Czy auto nie poradzi sobie na tej nawierzchni. */
export const isHopeless = ({ terrain }: CarModel, surface: Surface): boolean => SURFACES[surface].loose >= 0.9 && terrain <= HOPELESS;

/** Osiągi auta w jednostkach z rules.ts. */
export function performance({ speed, acceleration, grip, terrain, mass }: CarModel) {
  return {
    topSpeed: 128 + speed * 3.2,
    acceleration: 80 + acceleration * 5.5,
    /** Mnożnik przyczepności trasy. */
    grip: 0.62 + grip * 0.034,
    terrain,
    /** Siła w zderzeniach: ciężkie i przyczepne auto spycha mocniej i trudniej je zepchnąć. */
    power: (0.4 + mass * 0.14) * (0.4 + grip * 0.05),
    /** Jaka część prędkości zostaje na poboczu. */
    roadside: 0.5 + terrain * 0.024,
  };
}

/** Trzech rywali w innych autach niż gracz: najpierw z podanej klasy, a gdy zabraknie, z sąsiednich. Numer zmienia zestaw. Auta pasują do nawierzchni: ścigacze nie jadą po śniegu, a traktor po asfalcie. */
export function rivalModels(player: CarModel, level: Level, shift: number, surface: Surface): CarModel[] {
  const isLoose = SURFACES[surface].loose >= 0.9;
  const others = MODELS.filter(({ id, terrain, speed }) => id !== player.id && (isLoose ? terrain > HOPELESS + 1 : speed > 8));
  const away = (model: CarModel) => Math.abs(model.level - level);
  return others.map((_, i) => others[(i + shift) % others.length]!).sort((a, b) => away(a) - away(b)).slice(0, 3);
}
