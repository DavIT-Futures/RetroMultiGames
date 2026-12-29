import type { Words } from '../language';
import type { Level } from './classes';
import { randomFor } from './relief';
import { TERRAINS, type Terrain } from './terrains';
import { makeShape, type Shape } from './trackMaker';
import { buildCourse, placeTurbos, type Surface, type Theme, type Track } from './tracks';

/** Nowe trasy bez końca. Każdy numer to inna trasa, zawsze ta sama: teren, klasa, kształt i nazwa wynikają z numeru. */

/** Droga, pobocze i szybkość rywali w każdym otoczeniu. */
const GROUNDS: Record<Theme, [road: Surface, side: Surface, rivals: number]> = {
  eight: ['asphalt', 'grass', 0.81],
  meadow: ['asphalt', 'grass', 0.8],
  autumn: ['asphalt', 'grass', 0.81],
  beach: ['sand', 'sand', 0.8],
  desert: ['sand', 'sand', 0.81],
  winter: ['snow', 'snow', 0.79],
  glacier: ['ice', 'snow', 0.78],
  mountain: ['asphalt', 'grass', 0.8],
  volcano: ['dirt', 'dirt', 0.81],
  city: ['asphalt', 'dirt', 0.81],
  town: ['asphalt', 'grass', 0.8],
  circuit: ['asphalt', 'grass', 0.8],
  alley: ['asphalt', 'dirt', 0.82],
  swamp: ['mud', 'mud', 0.79],
  moon: ['dust', 'dust', 0.8],
  mars: ['dust', 'dust', 0.79],
  rally: ['dirt', 'grass', 0.78],
  quarry: ['dirt', 'dirt', 0.79],
  highway: ['asphalt', 'grass', 0.82],
  nightway: ['asphalt', 'grass', 0.83],
  rain: ['wet', 'grass', 0.78],
  storm: ['wet', 'dirt', 0.81],
};
const GRAVITY: Partial<Record<Theme, number>> = { moon: 170, mars: 200 };

/** O ile szersza jest droga każdej klasy. Autostrady są bardzo szerokie, a uliczki bardzo wąskie. */
const WIDER: Record<Level, number> = { 1: 12, 2: 6, 3: 0, 4: 0, 5: 0 };
const HIGHWAY_WIDER: Record<Level, number> = { 1: 28, 2: 26, 3: 22, 4: 20, 5: 18 };
export const ALLEY_WIDER = -12;

export function widerFor(theme: Theme, level: Level): number {
  return theme === 'alley' ? ALLEY_WIDER : theme === 'highway' || theme === 'nightway' ? HIGHWAY_WIDER[level] : WIDER[level];
}

/** Początek jest łatwy, a potem klasy się mieszają i coraz częściej trafiają się trudne. */
const FIRST_LEVELS: Level[] = [1, 2, 2, 3, 3, 4];
const LATER_LEVELS: Level[] = [2, 3, 3, 4, 4, 5, 5];

/** Nazwa to miejsce i jego patron: „Dolina Lisa”. Miejsca są w tej samej kolejności co tereny. */
const PLACES: Words[][] = [
  [{ en: 'Farm', pl: 'Zagroda' }, { en: 'Mill', pl: 'Wiatrak' }, { en: 'Grove', pl: 'Gaj' }, { en: 'Fields', pl: 'Pola' }, { en: 'Orchard', pl: 'Ogród' }],
  [{ en: 'Dunes', pl: 'Wydmy' }, { en: 'Oasis', pl: 'Oaza' }, { en: 'Beach', pl: 'Plaża' }, { en: 'Caravan', pl: 'Karawana' }, { en: 'Bay', pl: 'Zatoka' }],
  [{ en: 'Snowfields', pl: 'Śniegi' }, { en: 'Glacier', pl: 'Lodowiec' }, { en: 'Winter', pl: 'Zima' }, { en: 'Icicles', pl: 'Sople' }, { en: 'Trail', pl: 'Szlak' }],
  [{ en: 'Peak', pl: 'Szczyt' }, { en: 'Valley', pl: 'Dolina' }, { en: 'Rocks', pl: 'Skały' }, { en: 'Gorge', pl: 'Wąwóz' }, { en: 'Crater', pl: 'Krater' }],
  [{ en: 'Square', pl: 'Plac' }, { en: 'Avenue', pl: 'Aleja' }, { en: 'Tower', pl: 'Wieża' }, { en: 'District', pl: 'Dzielnica' }, { en: 'Bridge', pl: 'Most' }],
  [{ en: 'Swamp', pl: 'Bagno' }, { en: 'Marsh', pl: 'Mokradła' }, { en: 'Backwater', pl: 'Rozlewisko' }, { en: 'Island', pl: 'Wyspa' }, { en: 'Lair', pl: 'Legowisko' }],
  [{ en: 'Base', pl: 'Baza' }, { en: 'Station', pl: 'Stacja' }, { en: 'Planet', pl: 'Planeta' }, { en: 'Canyon', pl: 'Kanion' }, { en: 'Sea', pl: 'Morze' }],
  [{ en: 'Pit', pl: 'Kopalnia' }, { en: 'Road', pl: 'Droga' }, { en: 'Slope', pl: 'Zbocze' }, { en: 'Forest', pl: 'Las' }, { en: 'Ditch', pl: 'Wykopy' }],
  [{ en: 'Route', pl: 'Trasa' }, { en: 'Junction', pl: 'Węzeł' }, { en: 'Tunnel', pl: 'Tunel' }, { en: 'Bypass', pl: 'Objazd' }, { en: 'Lane', pl: 'Pas' }],
  [{ en: 'Clouds', pl: 'Chmury' }, { en: 'Downpour', pl: 'Deszcze' }, { en: 'Shelter', pl: 'Schronienie' }, { en: 'Creek', pl: 'Strumień' }, { en: 'Storm', pl: 'Nawałnica' }],
  [{ en: 'Alley', pl: 'Zaułek' }, { en: 'Stairs', pl: 'Schody' }, { en: 'Courtyard', pl: 'Podwórko' }, { en: 'Gate', pl: 'Brama' }, { en: 'Street', pl: 'Uliczka' }],
];
const PATRONS: Words[] = [
  { en: 'Fox', pl: 'Lisa' }, { en: 'Thunder', pl: 'Gromu' }, { en: 'Pirate', pl: 'Pirata' }, { en: 'Falcon', pl: 'Sokoła' }, { en: 'Echo', pl: 'Echa' }, { en: 'Giant', pl: 'Olbrzyma' },
  { en: 'Wolf', pl: 'Wilka' }, { en: 'Wind', pl: 'Wiatru' }, { en: 'Ghost', pl: 'Ducha' }, { en: 'Owl', pl: 'Sowy' }, { en: 'Shadow', pl: 'Cienia' }, { en: 'Captain', pl: 'Kapitana' },
  { en: 'Dragon', pl: 'Smoka' }, { en: 'Comet', pl: 'Komety' }, { en: 'Hermit', pl: 'Pustelnika' }, { en: 'Raven', pl: 'Kruka' }, { en: 'Lynx', pl: 'Rysia' }, { en: 'King', pl: 'Króla' },
  { en: 'Badger', pl: 'Borsuka' }, { en: 'Smuggler', pl: 'Przemytnika' }, { en: 'Bear', pl: 'Niedźwiedzia' }, { en: 'Wizard', pl: 'Czarodzieja' }, { en: 'Scout', pl: 'Zwiadowcy' }, { en: 'Lucky', pl: 'Szczęścia' },
];

const PREFIX = 'new';
const made = new Map<number, Track>();

/** Numer nowej trasy, licząc od 1, albo 0, gdy to jedna ze stu znanych. */
export const newTrackNumber = (id: Track['id'] | undefined): number => Number(id?.match(/^new(\d+)$/)?.[1] ?? 0);
export const newTrackId = (number: number): Track['id'] => `${PREFIX}${number}`;

export function newTrack(number: number): Track {
  const known = made.get(number);
  if (known) return known;
  const track = make(number);
  made.set(number, track);
  return track;
}

/** Tereny idą seriami: w każdej jest każdy teren, tylko za każdym razem w innej kolejności. */
function terrainFor(number: number): Terrain {
  const series = Math.floor((number - 1) / TERRAINS.length);
  const random = randomFor(`series${series}`, 31);
  const order = TERRAINS.map((terrain) => ({ terrain, luck: random() })).sort((a, b) => a.luck - b.luck);
  return order[(number - 1) % order.length]!.terrain;
}

function make(number: number): Track {
  const id = newTrackId(number);
  const random = randomFor(id, 17);
  // Pierwsze liczby dla podobnych nazw są do siebie zbliżone.
  for (let i = 0; i < 5; i++) random();
  const terrain = terrainFor(number);
  const theme = terrain.themes[Math.floor(random() * terrain.themes.length)]!;
  const level = FIRST_LEVELS[number - 1] ?? LATER_LEVELS[Math.floor(random() * LATER_LEVELS.length)]!;
  const wider = widerFor(theme, level);
  const [surface, roadside, rivals] = GROUNDS[theme];
  const series = Math.floor((number - 1) / TERRAINS.length);
  const at = TERRAINS.indexOf(terrain);
  const place = PLACES[at]![(series + at) % PLACES[at]!.length]!;
  const patron = PATRONS[(series * 7 + at * 5) % PATRONS.length]!;
  return finishTrack({
    id,
    theme,
    name: { en: `${patron.en} ${place.en}`, pl: `${place.pl} ${patron.pl}` },
    level,
    wider,
    surface,
    roadside,
    rivals,
    gravity: GRAVITY[theme],
    ...makeShape(number, level, wider, random() < 0.4),
  });
}

/** Dokłada pola turbo na prostych. Górki i przeszkody układają się same, jak na wszystkich trasach. */
export function finishTrack(track: Omit<Track, 'turbos'> & Shape): Track {
  return { ...track, turbos: placeTurbos(buildCourse({ ...track, turbos: [] })) };
}
