import { MODELS, rivalModels, type CarModel } from './garage';
import { TRACKS, type Track } from './tracks';

/** Mistrzostwa: wszystkie trasy po kolei z tymi samymi rywalami. Punkty zostają w telefonie między wyścigami. */

const KEY = 'retromultigames.raceCup';
/** Punkty za kolejne miejsca na mecie. */
export const POINTS = [10, 6, 4, 2];
/** Kierowcy rywali. Nazwy są takie same w obu językach. */
export const DRIVERS = ['Rex', 'Zoe', 'Max'];

export interface Season {
  /** Ile wyścigów jest już za nami. */
  round: number;
  /** Suma punktów: najpierw gracz, potem rywale w kolejności z DRIVERS. */
  points: number[];
  /** Punkty z ostatniego wyścigu, w tej samej kolejności. */
  gained: number[];
  /** Auta rywali. */
  cars: CarModel['id'][];
}

interface Saved {
  season?: Season;
  /** Ile razy gracz zdobył mistrzostwo. */
  titles?: number;
}

/** Sezon, który trwa albo właśnie się skończył, a gdy go nie ma, nowy. */
export function loadSeason(): Season {
  return load().season ?? newSeason();
}

export const loadTitles = (): number => load().titles ?? 0;

export const isOver = ({ round }: Season): boolean => round >= TRACKS.length;

export function newSeason(): Season {
  // Co sezon inne auta rywali, żeby stawka się zmieniała.
  const first = Math.floor(Math.random() * MODELS.length);
  const cars = [0, 4, 9].map((step) => MODELS[(first + step) % MODELS.length]!.id);
  return { round: 0, points: [0, 0, 0, 0], gained: [], cars };
}

/** Zapisuje nowy sezon, żeby rywale mieli te same auta aż do ostatniego wyścigu. */
export function startSeason(season: Season): void {
  save({ ...load(), season });
}

/** Zapisuje wyścig. Kolejność na mecie to numery aut z wyścigu, w którym gracz ma numer 0. */
export function finishRound(order: number[]): Season {
  const season = loadSeason();
  const gained = season.points.map((_, car) => POINTS[order.indexOf(car)] ?? 0);
  const next: Season = { ...season, round: season.round + 1, gained, points: season.points.map((sum, car) => sum + gained[car]!) };
  const titles = loadTitles() + (isOver(next) && standings(next)[0] === 0 ? 1 : 0);
  save({ season: next, titles });
  return next;
}

/** Numery kierowców od pierwszego do ostatniego. Przy remisie wyżej jest gracz. */
export function standings({ points }: Season): number[] {
  return points.map((_, car) => car).sort((a, b) => points[b]! - points[a]! || a - b);
}

/** Auta rywali w sezonie. Gdy gracz wybierze takie samo, rywal bierze inne. */
export function seasonModels({ cars }: Season, player: CarModel): CarModel[] {
  const taken = new Set([player.id, ...cars]);
  return cars.map((id) => {
    const model = MODELS.find((one) => one.id === id);
    if (model && id !== player.id) return model;
    const spare = MODELS.find((one) => !taken.has(one.id))!;
    taken.add(spare.id);
    return spare;
  });
}

/** Rywale w wyścigu na tej trasie, zwykłym albo w mistrzostwach. */
export function rivalsFor(track: Track, player: CarModel, isCup: boolean): CarModel[] {
  return isCup ? seasonModels(loadSeason(), player) : rivalModels(player, TRACKS.indexOf(track));
}

function load(): Saved {
  try {
    const saved: Saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return saved ?? {};
  } catch {
    return {};
  }
}

function save(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch (error) {
    // Przeglądarka może blokować zapis. Mistrzostwa zaczną się wtedy od nowa przy następnym wejściu.
    console.warn('Nie udało się zapisać mistrzostw', error);
  }
}
