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
  name: string;
  description: string;
  body: Body;
  color: number;
  accent: number;
  /** Oceny od 1 do 10. Razem dają 18, a tylko Rzep ma o jeden więcej, żeby każde auto miało szansę. */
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
    id: 'arrow',
    name: 'Strzała',
    description: 'Najszybsza na prostej',
    body: 'coupe',
    color: 0xe8303a,
    accent: 0xfff0d8,
    speed: 8,
    acceleration: 5,
    grip: 5,
  },
  {
    id: 'spark',
    name: 'Iskra',
    description: 'Najlepiej się rozpędza',
    body: 'hatch',
    color: 0xffb818,
    accent: 0x2a2440,
    speed: 5,
    acceleration: 8,
    grip: 5,
  },
  {
    id: 'burr',
    name: 'Rzep',
    description: 'Najlepiej trzyma się drogi',
    body: 'touring',
    color: 0x2f7fe8,
    accent: 0xffffff,
    speed: 6,
    acceleration: 5,
    grip: 8,
  },
  {
    id: 'dot',
    name: 'Kropka',
    description: 'Mała i równa we wszystkim',
    body: 'beetle',
    color: 0xf04a28,
    accent: 0x17121f,
    speed: 6,
    acceleration: 6,
    grip: 6,
    prize: 'meadow',
  },
  {
    id: 'scorpion',
    name: 'Skorpion',
    description: 'Nie zwalnia na poboczu',
    body: 'buggy',
    color: 0xf0c23c,
    accent: 0xd8401c,
    speed: 5,
    acceleration: 7,
    grip: 6,
    offRoad: true,
    prize: 'desert',
  },
  {
    id: 'plow',
    name: 'Pług',
    description: 'Ciężki, rozpycha rywali',
    body: 'plow',
    color: 0xff7a1a,
    accent: 0xffe9a8,
    speed: 6,
    acceleration: 5,
    grip: 7,
    mass: 2.6,
    prize: 'winter',
  },
  {
    id: 'fox',
    name: 'Lis',
    description: 'Rajdówka na kręte trasy',
    body: 'rally',
    color: 0xf4f0e8,
    accent: 0xf06a1c,
    speed: 5,
    acceleration: 6,
    grip: 7,
    prize: 'autumn',
  },
  {
    id: 'wave',
    name: 'Fala',
    description: 'Ciężki bus z deską na dachu',
    body: 'van',
    color: 0x26bfc4,
    accent: 0xfff4d8,
    speed: 7,
    acceleration: 6,
    grip: 5,
    mass: 1.6,
    prize: 'beach',
  },
  {
    id: 'neon',
    name: 'Neon',
    description: 'Klin z lat osiemdziesiątych',
    body: 'wedge',
    color: 0xe838b8,
    accent: 0x38f0f0,
    speed: 8,
    acceleration: 6,
    grip: 4,
    prize: 'city',
  },
  {
    id: 'magma',
    name: 'Magma',
    description: 'Wielki silnik, mało cierpliwości',
    body: 'muscle',
    color: 0x33303e,
    accent: 0xff6a14,
    speed: 7,
    acceleration: 7,
    grip: 4,
    mass: 1.4,
    prize: 'volcano',
  },
  {
    id: 'swamper',
    name: 'Bagiennik',
    description: 'Ciężki, nie zwalnia na poboczu',
    body: 'monster',
    color: 0x5cb82e,
    accent: 0x5a2f8c,
    speed: 4,
    acceleration: 7,
    grip: 7,
    mass: 2.2,
    offRoad: true,
    prize: 'swamp',
  },
  {
    id: 'icicle',
    name: 'Sopel',
    description: 'Szybki i przyczepny, rusza powoli',
    body: 'formula',
    color: 0x9ae4ff,
    accent: 0x2348c8,
    speed: 7,
    acceleration: 4,
    grip: 7,
    prize: 'glacier',
  },
  {
    id: 'cosmo',
    name: 'Kosmo',
    description: 'Łazik, który nie zwalnia na poboczu',
    body: 'rover',
    color: 0xd8dcec,
    accent: 0xffc21c,
    speed: 6,
    acceleration: 7,
    grip: 5,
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

/** Trzech rywali: zawsze inne auta niż gracza, a na każdej trasie inny zestaw. */
export function rivalModels(player: CarModel, trackIndex: number): CarModel[] {
  const others = MODELS.filter(({ id }) => id !== player.id);
  return [0, 4, 9].map((step) => others[(trackIndex + step) % others.length]!);
}
