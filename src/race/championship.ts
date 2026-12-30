import type { Words } from '../language';
import type { Level } from './classes';
import { MODELS, type CarModel } from './garage';
import { rivalModels } from './rivals';
import type { Mode } from './modes';
import { newTrackNumber } from './newTracks';
import { AI_LEVELS, loadOptions, type Difficulty } from './options';
import { isUnlocked, loadCar, saveCar } from './results';
import type { Rivals } from './rules';
import { canSnow, TRACKS, type Forecast, type Front, type Track } from './tracks';
import { inWeather } from './weather';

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
/** Auta, które stoją w garażu mistrzostw od razu: jedno na asfalt i jedno w teren z każdej klasy, a do tego traktor i pług na śnieg. Do nich dochodzą auta zdobyte na trasach. */
const LOANED: Record<Level, CarModel['id'][]> = { 1: ['spark', 'fox', 'tractor'], 2: ['burr', 'scorpion', 'plow'], 3: ['arrow', 'zebra'], 4: ['magma', 'swamper'], 5: ['icicle', 'cosmo'] };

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
  /** Pora dnia i prognoza kolejnych wyścigów, wylosowane na początku razem z tym, co się sprawdzi. */
  skies: Sky[];
}

/** Warunki jednego wyścigu. Gracz zna porę dnia i szanse, a reszty dowiaduje się na trasie. */
interface Sky {
  isNight: boolean;
  forecast: Forecast;
  front?: Front;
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

/** Szanse w procentach, z których losuje się prognozę. Im częściej się powtarzają, tym częściej wypadają. */
const RAIN_CHANCES = [30, 40, 40, 50, 50, 60, 70, 80];
const STORM_CHANCES = [10, 10, 20, 20, 30, 40];
/** Na trasach zimowych częściej pada śnieg, a rzadziej deszcz. */
const SNOW_CHANCES = [20, 30, 30, 40, 50];
const WINTER = { rain: [10, 20, 20, 30], storm: [0, 10, 10], snow: [60, 70, 80, 90] };
/** Szansa na wyścig w nocy. */
const NIGHTS = 0.35;
/** Deszcz zaczyna się między tymi częściami wyścigu, żeby gracz zdążył pojechać i po suchym, i po mokrym. */
const FRONT_FROM = 0.08;
const FRONT_TO = 0.4;

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** Pogoda pierwszego wyścigu w Pucharze Autostrad: na każdym okrążeniu dzieje się coś innego. */
const OPENING: Sky = { isNight: false, forecast: { rain: 100, storm: 0, snow: 100 }, front: { kind: 'rain', at: 0.05, snowAt: 1 / 3, nightAt: 2 / 3 } };

/** Losuje pogodę na cały sezon. W wyścigu o numerze `sure` burza jest pewna. */
function drawSkies({ tracks }: Championship, sure = 1 + Math.floor(Math.random() * (tracks.length - 1))): Sky[] {
  return tracks.map((id, i) => {
    const track = trackOf(id);
    const isWinter = track.surface === 'snow' || track.surface === 'ice';
    const snow = isWinter ? pick(WINTER.snow) : canSnow(track) ? pick(SNOW_CHANCES) : 0;
    // Na początek spokojnie: dzień i mniejsza szansa na deszcz.
    const usual = isWinter ? { rain: pick(WINTER.rain), storm: pick(WINTER.storm) } : i ? { rain: pick(RAIN_CHANCES), storm: pick(STORM_CHANCES) } : { rain: 30, storm: 10 };
    const forecast = { ...(i === sure ? { rain: 100, storm: 100 } : usual), snow };
    // Burza to też deszcz, więc jej szansa mieści się w szansie na deszcz.
    const luck = Math.random() * 100;
    const kind = luck < forecast.storm ? 'storm' : luck < forecast.rain ? 'rain' : null;
    const snows = Math.random() * 100 < snow;
    return { isNight: !!i && Math.random() < NIGHTS, forecast, front: kind || snows ? { kind: kind ?? 'snow', sleet: !!kind && snows, at: FRONT_FROM + Math.random() * (FRONT_TO - FRONT_FROM) } : undefined };
  });
}

/** Sezon tych mistrzostw, który trwa albo właśnie się skończył. Nowy od razu się zapisuje, żeby prognoza się nie zmieniała. */
export function loadSeason(championship = current): Season {
  const { seasons } = load();
  const season = seasons[championship.id];
  if (season?.skies?.every(({ forecast }) => forecast.snow !== undefined)) return season;
  // Sezon zaczęty przed wersją 1.34 zachowuje punkty, a dostaje nową prognozę z pewną burzą w najbliższym wyścigu.
  const next = season ? { ...season, skies: drawSkies(championship, season.round || undefined) } : newSeason(championship);
  save({ seasons: { ...seasons, [championship.id]: next } });
  return next;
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
  return { round: 0, points: [0, 0, 0, 0], gained: [], car: car.id, difficulty: loadOptions().difficulty, skies: drawSkies(championship) };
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

/** Trasa następnego wyścigu razem z porą dnia i prognozą, a po sezonie trasa ostatniego. */
export function raceTrack(season = loadSeason()): Track {
  const round = Math.min(season.round, current.tracks.length - 1);
  // Pierwszy wyścig w ogóle ma pokazać wszystko: deszcz, potem śnieg, a na koniec noc.
  const isOpening = current === CHAMPIONSHIPS[0] && !round;
  const { isNight, forecast, front } = isOpening ? OPENING : season.skies[round]!;
  return { ...inWeather(trackOf(current.tracks[round]!), { night: isNight }), forecast, front };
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
  // Pług jest powolny, a w śniegu niezastąpiony, więc wolno nim jechać wszędzie.
  if (mode === 'cup' && model.level > current.level && model.id !== 'plow') return 'class';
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
  // W mistrzostwach na każdy wyścig rywale biorą inne auta, takie, jakie pasują do trasy i prognozy.
  const shift = season ? CHAMPIONSHIPS.indexOf(current) * 5 + season.round : newTrackNumber(track.id) || TRACKS.findIndex(({ id }) => id === track.id);
  return { models: rivalModels(player, level, shift, track), pace, skill, mercy, round: season?.round ?? 0 };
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
