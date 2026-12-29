import type { Words } from '../language';
import type { Level } from './classes';
import { MODELS, rivalModels, type CarModel } from './garage';
import type { Mode } from './modes';
import { newTrackNumber } from './newTracks';
import { AI_LEVELS, loadOptions, type Difficulty } from './options';
import { isUnlocked, loadCar, saveCar } from './results';
import type { Rivals } from './rules';
import { TRACKS, type Track } from './tracks';
import { inWeather, type Weather } from './weather';

/**
 * Mistrzostwa: osobne serie wyścigów, każda w innym terenie, od najłatwiejszej do najtrudniejszej.
 * Za miejsce na podium jest puchar, a każdy puchar otwiera następne mistrzostwa. Punkty zostają w telefonie między wyścigami.
 */
export interface Championship {
  /** Od tej nazwy zależy zapis pucharu w telefonie, więc nie wolno jej zmieniać. */
  id: string;
  name: Words;
  /** Klasa rywali i najwyższa klasa aut, które mogą wystartować. */
  level: Level;
  tracks: Track['id'][];
}

export const CHAMPIONSHIPS: Championship[] = [
  { id: 'highways', name: { en: 'Highway Cup', pl: 'Puchar Autostrad' }, level: 1, tracks: ['ring', 'motel', 'tollgate', 'truckstop', 'express'] },
  { id: 'desert', name: { en: 'Desert Raid', pl: 'Rajd Pustyni' }, level: 2, tracks: ['lagoon', 'dunes', 'desert', 'oasis', 'mirage'] },
  { id: 'gravel', name: { en: 'Gravel Cup', pl: 'Puchar Szutru' }, level: 2, tracks: ['gravelpit', 'birches', 'dig', 'rally', 'excavators'] },
  { id: 'cities', name: { en: 'City Grand Prix', pl: 'Grand Prix Miast' }, level: 3, tracks: ['market', 'stadium', 'circuit', 'city', 'grandprix'] },
  { id: 'peaks', name: { en: 'Mountain Cup', pl: 'Puchar Gór' }, level: 3, tracks: ['lake', 'valley', 'mountain', 'pass', 'volcano'] },
  { id: 'north', name: { en: 'Winter of the North', pl: 'Zima Północy' }, level: 4, tracks: ['santa', 'slalom', 'icebreaker', 'blizzard', 'avalanche'] },
  { id: 'swamps', name: { en: 'Swamp Cup', pl: 'Puchar Bagien' }, level: 4, tracks: ['peat', 'reeds', 'swamp', 'witch', 'mangrove'] },
  { id: 'alleys', name: { en: 'Italian Alleys', pl: 'Uliczki Italii' }, level: 5, tracks: ['laundry', 'belfry', 'stairs', 'oldtown', 'needle'] },
];

/** Puchary za pierwsze, drugie i trzecie miejsce. */
export const METALS = ['gold', 'silver', 'bronze'] as const;
export type Metal = (typeof METALS)[number];
export const METAL_NAMES: Record<Metal, Words> = {
  gold: { en: 'Gold cup', pl: 'Złoty puchar' },
  silver: { en: 'Silver cup', pl: 'Srebrny puchar' },
  bronze: { en: 'Bronze cup', pl: 'Brązowy puchar' },
};

const KEY = 'retromultigames.raceCups';
/** Zapis jednych długich mistrzostw sprzed wersji 1.30. Liczą się z niego tylko zdobyte tytuły. */
const OLD_KEY = 'retromultigames.raceCup';
/** Punkty za kolejne miejsca na mecie. */
export const POINTS = [10, 6, 4, 2];
/** Kierowcy rywali. Nazwy są takie same w obu językach. */
export const DRIVERS = ['Rex', 'Zoe', 'Max'];
/** Auta, które stoją w garażu mistrzostw od razu: jedno na asfalt i jedno w teren z każdej klasy. Do nich dochodzą auta zdobyte na trasach. */
const LOANED: Record<Level, CarModel['id'][]> = { 1: ['spark', 'fox'], 2: ['burr', 'scorpion'], 3: ['arrow', 'zebra'], 4: ['magma', 'swamper'], 5: ['icicle', 'cosmo'] };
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
  difficulty: Difficulty;
  /** Pogoda na kolejnych wyścigach, wylosowana na początku. */
  weathers: Weather[];
}

interface Saved {
  /** Sezony, które trwają albo właśnie się skończyły. */
  seasons: Partial<Record<Championship['id'], Season>>;
  /** Najlepsze miejsce na koniec każdych mistrzostw, od 1. */
  places: Partial<Record<Championship['id'], number>>;
}

/** Mistrzostwa otwarte ostatnio. Dotyczą ich wszystkie funkcje bez podanych mistrzostw. */
let current = CHAMPIONSHIPS[0]!;
export const currentChampionship = (): Championship => current;
export function openChampionship(championship: Championship): void {
  current = championship;
}

/** Puchar zdobyty w tych mistrzostwach. */
export const cupFor = ({ id }: Championship): Metal | undefined => METALS[(load().places[id] ?? 9) - 1];

/** Mistrzostwa otwiera dowolny puchar z poprzednich. */
export function isChampionshipOpen(championship: Championship): boolean {
  const before = CHAMPIONSHIPS[CHAMPIONSHIPS.indexOf(championship) - 1];
  return !before || !!cupFor(before) || !!cupFor(championship);
}

export const nextChampionship = (): Championship | undefined => CHAMPIONSHIPS[CHAMPIONSHIPS.indexOf(current) + 1];

/** Szansa na deszcz i na burzę w każdym wyścigu. */
const CHANCES = { rain: 0.26, storm: 0.14 };

function drawWeathers({ tracks }: Championship): Weather[] {
  const weathers = tracks.map<Weather>((_, i) => {
    const luck = Math.random();
    return !i || luck > CHANCES.rain + CHANCES.storm ? 'clear' : luck < CHANCES.storm ? 'storm' : 'rain';
  });
  // Pierwszy wyścig jest zawsze suchy, ale chociaż raz musi popadać.
  if (!weathers.some((weather) => weather !== 'clear')) weathers[1 + Math.floor(Math.random() * (tracks.length - 1))] = 'rain';
  return weathers;
}

/** Sezon tych mistrzostw, który trwa albo właśnie się skończył. Nowy od razu się zapisuje, żeby pogoda się nie zmieniała. */
export function loadSeason(championship = current): Season {
  const season = load().seasons[championship.id];
  if (season?.weathers.length === championship.tracks.length) return season;
  const fresh = newSeason(championship);
  save({ seasons: { ...load().seasons, [championship.id]: fresh } });
  return fresh;
}

/** Czy w tych mistrzostwach trwa sezon. */
export function isUnderway(championship: Championship): boolean {
  const { round = 0 } = load().seasons[championship.id] ?? {};
  return round > 0 && round < championship.tracks.length;
}

export const isOver = ({ round }: Season): boolean => round >= current.tracks.length;

export function newSeason(championship = current): Season {
  const surface = trackOf(championship.tracks[0]!).surface;
  const cars = LOANED[championship.level].map((id) => MODELS.find((model) => model.id === id)!);
  const car = SOFT.has(surface) ? cars[1]! : cars[0]!;
  return { round: 0, points: [0, 0, 0, 0], gained: [], car: car.id, difficulty: loadOptions().difficulty, weathers: drawWeathers(championship) };
}

/** Na tych nawierzchniach lepsze jest auto terenowe. */
const SOFT = new Set<Track['surface']>(['sand', 'dirt', 'mud', 'snow', 'ice']);

const trackOf = (id: Track['id']): Track => TRACKS.find((track) => track.id === id)!;

/** Zapisuje sezon otwartych mistrzostw: nowy albo ze zmienionym autem. */
export function startSeason(season: Season): void {
  save({ seasons: { ...load().seasons, [current.id]: season } });
}

/** Zaczyna od nowa wszystkie mistrzostwa, które trwają. Zdobyte puchary zostają. */
export function restartSeasons(): void {
  save({ seasons: {} });
}

/** Trasa następnego wyścigu razem z pogodą, a po sezonie trasa ostatniego. */
export function raceTrack(season = loadSeason()): Track {
  const round = Math.min(season.round, current.tracks.length - 1);
  return inWeather(trackOf(current.tracks[round]!), season.weathers[round]!);
}

/** Zapisuje wyścig. Kolejność na mecie to numery aut z wyścigu, w którym gracz ma numer 0. */
export function finishRound(order: number[]): Season {
  const season = loadSeason();
  const gained = season.points.map((_, car) => POINTS[order.indexOf(car)] ?? 0);
  const next: Season = { ...season, round: season.round + 1, gained, points: season.points.map((sum, car) => sum + gained[car]!) };
  startSeason(next);
  if (isOver(next)) {
    const { places } = load();
    save({ places: { ...places, [current.id]: Math.min(places[current.id] ?? 9, placeOf(next)) } });
  }
  return next;
}

/** Numery kierowców od pierwszego do ostatniego. Przy remisie wyżej jest gracz. */
export function standings({ points }: Season): number[] {
  return points.map((_, car) => car).sort((a, b) => points[b]! - points[a]! || a - b);
}

/** Miejsce gracza w tabeli, od 1. */
export const placeOf = (season: Season): number => standings(season).indexOf(0) + 1;

/** Dlaczego tym autem nie można jechać: jest za mocne na te mistrzostwa albo jeszcze niezdobyte. */
export function lockOf(model: CarModel, mode: Mode): 'class' | 'prize' | null {
  if (mode === 'cup' && model.level > current.level) return 'class';
  return isUnlocked(model) || (mode === 'cup' && LOANED[model.level].includes(model.id)) ? null : 'prize';
}

export const isAvailable = (model: CarModel, mode: Mode): boolean => !lockOf(model, mode);

/** Auto gracza, osobne w każdym trybie i w każdych mistrzostwach. */
export function chosenCar(mode: Mode): CarModel {
  if (mode !== 'cup') return loadCar();
  const { car } = loadSeason();
  return MODELS.find(({ id }) => id === car)!;
}

export function chooseCar(model: CarModel, mode: Mode): void {
  if (mode === 'cup') startSeason({ ...loadSeason(), car: model.id });
  else saveCar(model);
}

/** Rywale. W mistrzostwach jadą autami z ich klasy, a w zwykłym wyścigu z klasy auta gracza. */
export function rivalsFor(track: Track, player: CarModel, mode: Mode): Rivals {
  const season = mode === 'cup' ? loadSeason() : null;
  const level = season ? current.level : player.level;
  const { pace, skill, mercy } = AI_LEVELS[season ? season.difficulty : loadOptions().difficulty];
  // W mistrzostwach od początku do końca jeżdżą ci sami rywale w tych samych autach.
  const shift = season ? CHAMPIONSHIPS.indexOf(current) * 5 : newTrackNumber(track.id) || TRACKS.findIndex(({ id }) => id === track.id);
  return { models: rivalModels(player, level, shift, track.surface), pace: CLASS_PACE[level] * pace, skill, mercy, round: season?.round ?? 0 };
}

/** Ile razy gracz zdobył dawne, jedne długie mistrzostwa. */
export function loadOldTitles(): number {
  try {
    return Number(JSON.parse(localStorage.getItem(OLD_KEY) ?? '{}')?.titles ?? 0);
  } catch {
    return 0;
  }
}

/** Zapis z telefonu, trzymany też tutaj na wypadek, gdyby przeglądarka blokowała pamięć. */
let saved: Saved | undefined;

function load(): Saved {
  if (saved) return saved;
  saved = { seasons: {}, places: {} };
  try {
    saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    // Zostaje pusty zapis.
  }
  return saved!;
}

function save(changes: Partial<Saved>): void {
  saved = { ...load(), ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch (error) {
    console.warn('Nie udało się zapisać mistrzostw', error);
  }
}
