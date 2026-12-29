import type { Words } from '../language';

/** Klasa aut i tras, od najłatwiejszej. Auta wyższej klasy są szybsze i lepiej trzymają się drogi. */
export type Level = 1 | 2 | 3 | 4 | 5;

export const LEVELS: Level[] = [1, 2, 3, 4, 5];

export const CLASSES: Record<Level, { name: Words; color: number }> = {
  1: { name: { en: 'Rookie', pl: 'Nowicjusz' }, color: 0x7ad858 },
  2: { name: { en: 'Amateur', pl: 'Amator' }, color: 0x3fd6b8 },
  3: { name: { en: 'Pro', pl: 'Pro' }, color: 0x4ab4f4 },
  4: { name: { en: 'Expert', pl: 'Ekspert' }, color: 0xb484f8 },
  5: { name: { en: 'Master', pl: 'Mistrz' }, color: 0xf884c4 },
};

/** Typ auta. Mówi, do czego ono się nadaje. */
export type CarType = 'sport' | 'race' | 'offroad' | 'suv' | 'other';

export const CAR_TYPES: Record<CarType, { name: Words; color: number }> = {
  sport: { name: { en: 'Sport', pl: 'Sportowe' }, color: 0xffc23c },
  race: { name: { en: 'Racing', pl: 'Wyścigowe' }, color: 0xf0506a },
  offroad: { name: { en: 'Off-road', pl: 'Terenowe' }, color: 0x7ad858 },
  suv: { name: { en: 'SUV', pl: 'SUV-y' }, color: 0x4ab4f4 },
  other: { name: { en: 'Other', pl: 'Inne' }, color: 0xb484f8 },
};
