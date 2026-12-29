import { LEVELS, type Level } from './classes';
import { isHopeless, MODELS, rivalModels, type CarModel } from './garage';
import { AI_LEVELS, loadOptions, type Difficulty } from './options';
import { isUnlocked, loadCar, saveCar } from './results';
import type { Rivals } from './rules';
import { TRACKS, type Track } from './tracks';

/** Mistrzostwa: po trzy trasy z każdej klasy, od najłatwiejszej, z tymi samymi rywalami. Punkty zostają w telefonie między wyścigami. */

/** Trasy mistrzostw. Jest wśród nich każda, na której można wygrać auto. */
const CUP: Track['id'][][] = [
  ['eight', 'meadow', 'beach'],
  ['autumn', 'desert', 'winter'],
  ['circuit', 'mountain', 'city'],
  ['swamp', 'volcano', 'forest'],
  ['glacier', 'moon', 'maze'],
];
export const CUP_TRACKS: Track[] = CUP.flat().map((id) => TRACKS.find((track) => track.id === id)!);

const KEY = 'retromultigames.raceCup';
/** Punkty za kolejne miejsca na mecie. */
export const POINTS = [10, 6, 4, 2];
/** Kierowcy rywali. Nazwy są takie same w obu językach. */
export const DRIVERS = ['Rex', 'Zoe', 'Max'];
/** Auta, które gracz dostaje w mistrzostwach na początku każdej klasy: jedno na asfalt i jedno w teren. Resztę wygrywa na trasach. */
const GIFTS: Record<Level, CarModel['id'][]> = { 1: ['spark', 'fox'], 2: ['burr', 'scorpion'], 3: ['arrow', 'zebra'], 4: ['magma', 'swamper'], 5: ['icicle', 'cosmo'] };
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
  if (season.races === CUP_TRACKS.length) return season;
  return withNewTracks(season.races === 13 ? season : withFigureEight(season));
}

/** Od wersji 1.17 do 1.18 sezon miał 13 tras, bez Serpentyn po Wulkanie i bez Labiryntu na końcu. */
function withNewTracks(season: Season): Season {
  const { round } = season;
  return { ...season, round: round >= 13 ? CUP_TRACKS.length : round > 10 ? round + 1 : round, races: CUP_TRACKS.length };
}

/** W wersji 1.16 sezon miał 12 tras, bez ósemki na początku, a Autodrom był drugi, a nie siódmy. */
function withFigureEight(season: Season): Season {
  const { round } = season;
  const next = round === 0 ? 0 : round === 1 ? 2 : round < 6 ? round : round + 1;
  return { ...season, round: next, races: 13 };
}

export const loadTitles = (): number => load().titles ?? 0;

export const isOver = ({ round }: Season): boolean => round >= CUP_TRACKS.length;

export function newSeason(): Season {
  return { round: 0, points: [0, 0, 0, 0], gained: [], car: GIFTS[1][0]!, won: [], difficulty: loadOptions().difficulty, races: CUP_TRACKS.length };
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
    won: order[0] === 0 ? [...season.won, CUP_TRACKS[season.round]!.id] : season.won,
  };
  // W nowej klasie od razu stoi gotowe nowe auto, które pasuje do następnej trasy.
  const gifts = newGifts(next);
  next.car = (gifts.find((model) => !isHopeless(model, CUP_TRACKS[next.round]!.surface)) ?? gifts[0])?.id ?? next.car;
  const titles = loadTitles() + (isOver(next) && standings(next)[0] === 0 ? 1 : 0);
  save({ season: next, titles });
  return next;
}

/** Numery kierowców od pierwszego do ostatniego. Przy remisie wyżej jest gracz. */
export function standings({ points }: Season): number[] {
  return points.map((_, car) => car).sort((a, b) => points[b]! - points[a]! || a - b);
}

/** Klasa następnego wyścigu, a po sezonie ostatnia. */
export const seasonLevel = ({ round }: Season): Level => CUP_TRACKS[Math.min(round, CUP_TRACKS.length - 1)]!.level;

/** Auta, które gracz dostaje na wejście do klasy następnego wyścigu, o ile właśnie do niej wszedł. */
export function newGifts({ round }: Season): CarModel[] {
  const [last, next] = [CUP_TRACKS[round - 1], CUP_TRACKS[round]];
  return last && next && last.level !== next.level ? MODELS.filter(({ id }) => GIFTS[next.level].includes(id)) : [];
}

/** Klasa, na której początku gracz dostaje to auto w mistrzostwach. */
export const giftLevel = ({ id }: CarModel): Level | undefined => LEVELS.find((level) => GIFTS[level].includes(id));

/** Czy gracz może jechać tym autem. W mistrzostwach garaż zaczyna się od dwóch aut. */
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
  const { pace, skill, mercy } = AI_LEVELS[isCup ? season.difficulty : loadOptions().difficulty];
  return {
    models: rivalModels(player, level, TRACKS.findIndex(({ id }) => id === track.id), track.surface),
    pace: CLASS_PACE[level] * pace,
    skill,
    mercy,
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
