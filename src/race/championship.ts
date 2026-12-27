import { LEVELS, type Level } from './classes';
import { MODELS, rivalModels, type CarModel } from './garage';
import { loadOptions, RIVAL_PACE, type Difficulty } from './options';
import { isUnlocked, loadCar, saveCar } from './results';
import type { Rivals } from './rules';
import { TRACKS, type Track } from './tracks';

/** Mistrzostwa: wszystkie trasy od najłatwiejszej z tymi samymi rywalami. Punkty zostają w telefonie między wyścigami. */

const KEY = 'retromultigames.raceCup';
/** Punkty za kolejne miejsca na mecie. */
export const POINTS = [10, 6, 4, 2];
/** Kierowcy rywali. Nazwy są takie same w obu językach. */
export const DRIVERS = ['Rex', 'Zoe', 'Max'];
/** Auta, które gracz dostaje w mistrzostwach na początku każdej klasy. Resztę wygrywa na trasach. */
const GIFTS: Record<Level, CarModel['id']> = { 1: 'spark', 2: 'burr', 3: 'arrow', 4: 'magma', 5: 'cosmo' };
/** Ile razy szybciej jadą rywale w danej klasie, bo auta gracza też są coraz lepsze. */
const CLASS_PACE: Record<Level, number> = { 1: 0.99, 2: 1.01, 3: 1.02, 4: 1.05, 5: 1.08 };

export interface Season {
  /** Ile wyścigów jest już za nami. */
  round: number;
  /** Suma punktów: najpierw gracz, potem rywale w kolejności z DRIVERS. */
  points: number[];
  /** Punkty z ostatniego wyścigu, w tej samej kolejności. */
  gained: number[];
  /** Auto gracza. */
  car: CarModel['id'];
  /** Trasy wygrane w tym sezonie. */
  won: Track['id'][];
  difficulty: Difficulty;
  /** Ile tras miały mistrzostwa, gdy sezon się zaczął. */
  races: number;
}

interface Saved {
  season?: Season;
  /** Ile razy gracz zdobył mistrzostwo. */
  titles?: number;
}

/** Sezon, który trwa albo właśnie się skończył, a gdy go nie ma, nowy. */
export function loadSeason(): Season {
  const { season } = load();
  // Sezon z pierwszej wersji mistrzostw nie miał klas, więc nie da się go dokończyć.
  if (!season?.won) return newSeason();
  return season.races === TRACKS.length ? season : withFigureEight(season);
}

/** W wersji 1.16 sezon miał 12 tras, bez ósemki na początku, a Autodrom był drugi, a nie siódmy. */
function withFigureEight(season: Season): Season {
  const { round } = season;
  const next = round === 0 ? 0 : round === 1 ? 2 : round < 6 ? round : round + 1;
  return { ...season, round: next, races: TRACKS.length };
}

export const loadTitles = (): number => load().titles ?? 0;

export const isOver = ({ round }: Season): boolean => round >= TRACKS.length;

export function newSeason(): Season {
  return { round: 0, points: [0, 0, 0, 0], gained: [], car: GIFTS[1], won: [], difficulty: loadOptions().difficulty, races: TRACKS.length };
}

/** Zapisuje sezon: nowy albo ze zmienionym autem. */
export function startSeason(season: Season): void {
  save({ ...load(), season });
}

/** Zapisuje wyścig. Kolejność na mecie to numery aut z wyścigu, w którym gracz ma numer 0. */
export function finishRound(order: number[]): Season {
  const season = loadSeason();
  const gained = season.points.map((_, car) => POINTS[order.indexOf(car)] ?? 0);
  const next: Season = {
    ...season,
    round: season.round + 1,
    gained,
    points: season.points.map((sum, car) => sum + gained[car]!),
    won: order[0] === 0 ? [...season.won, TRACKS[season.round]!.id] : season.won,
  };
  next.car = newGift(next)?.id ?? next.car;
  const titles = loadTitles() + (isOver(next) && standings(next)[0] === 0 ? 1 : 0);
  save({ season: next, titles });
  return next;
}

/** Numery kierowców od pierwszego do ostatniego. Przy remisie wyżej jest gracz. */
export function standings({ points }: Season): number[] {
  return points.map((_, car) => car).sort((a, b) => points[b]! - points[a]! || a - b);
}

/** Klasa następnego wyścigu, a po sezonie ostatnia. */
export const seasonLevel = ({ round }: Season): Level => TRACKS[Math.min(round, TRACKS.length - 1)]!.level;

/** Auto, które gracz dostaje na wejście do klasy następnego wyścigu, o ile właśnie do niej wszedł. */
export function newGift({ round }: Season): CarModel | null {
  const [last, next] = [TRACKS[round - 1], TRACKS[round]];
  return last && next && last.level !== next.level ? MODELS.find(({ id }) => id === GIFTS[next.level])! : null;
}

/** Klasa, na której początku gracz dostaje to auto w mistrzostwach. */
export const giftLevel = ({ id }: CarModel): Level | undefined => LEVELS.find((level) => GIFTS[level] === id);

/** Czy gracz może jechać tym autem. W mistrzostwach garaż zaczyna się od jednego auta. */
export function isAvailable(model: CarModel, isCup: boolean): boolean {
  if (!isCup) return isUnlocked(model);
  const season = loadSeason();
  return (giftLevel(model) ?? 9) <= seasonLevel(season) || (!!model.prize && season.won.includes(model.prize));
}

/** Auto gracza: osobne w mistrzostwach i w zwykłych wyścigach. */
export function chosenCar(isCup: boolean): CarModel {
  return isCup ? MODELS.find(({ id }) => id === loadSeason().car)! : loadCar();
}

export function chooseCar(model: CarModel, isCup: boolean): void {
  if (isCup) startSeason({ ...loadSeason(), car: model.id });
  else saveCar(model);
}

/** Rywale. W mistrzostwach jadą autami z klasy trasy, a w zwykłym wyścigu z klasy auta gracza. */
export function rivalsFor(track: Track, player: CarModel, isCup: boolean): Rivals {
  const season = loadSeason();
  const level = isCup ? track.level : player.level;
  const { pace } = RIVAL_PACE[isCup ? season.difficulty : loadOptions().difficulty];
  return {
    models: rivalModels(player, level, TRACKS.indexOf(track)),
    pace: CLASS_PACE[level] * pace,
    round: isCup ? season.round : 0,
  };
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
