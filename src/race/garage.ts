import type { Words } from '../language';
import type { Level } from './classes';
import type { Track } from './tracks';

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
  | 'rover';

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
];

/** Osiągi auta w jednostkach z rules.ts. */
export function performance({ speed, acceleration, grip, mass = 1, offRoad = false }: CarModel) {
  return {
    topSpeed: 142 + speed * 4,
    acceleration: 92 + acceleration * 8,
    /** Mnożnik przyczepności trasy. */
    grip: 0.82 + grip * 0.035,
    /** Siła w zderzeniach: ciężkie i przyczepne auto spycha mocniej i trudniej je zepchnąć. */
    power: mass * (0.4 + grip * 0.1),
    /** Jaka część prędkości zostaje na poboczu. */
    roadside: offRoad ? 0.95 : 0.55,
  };
}

/** Trzech rywali w innych autach niż gracz: najpierw z podanej klasy, a gdy zabraknie, z sąsiednich. Numer zmienia zestaw. */
export function rivalModels(player: CarModel, level: Level, shift: number): CarModel[] {
  const others = MODELS.filter(({ id }) => id !== player.id);
  const away = (model: CarModel) => Math.abs(model.level - level);
  return others.map((_, i) => others[(i + shift) % others.length]!).sort((a, b) => away(a) - away(b)).slice(0, 3);
}
