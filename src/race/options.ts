import type { Words } from '../language';
import type { Skill } from './rules';

const KEY = 'retromultigames.raceOptions';

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Poziomy AI: jak szybko i jak dobrze jeżdżą rywale. */
export const AI_LEVELS: Record<Difficulty, Skill & { name: Words }> = {
  easy: { name: { en: 'Low', pl: 'Niski' }, pace: 0.98, skill: 0.4, mercy: 0.1 },
  normal: { name: { en: 'Medium', pl: 'Średni' }, pace: 1.02, skill: 0.8, mercy: 0.05 },
  hard: { name: { en: 'High', pl: 'Duży' }, pace: 1.05, skill: 1, mercy: 0 },
};

/** Głośność dźwięków wyścigu. */
export const VOLUMES = { loud: 1, quiet: 0.35, off: 0 };

export interface RaceOptions {
  sound: keyof typeof VOLUMES;
  /** Poziom AI zwykłych wyścigów i następnych mistrzostw. */
  difficulty: Difficulty;
  arrows: 'small' | 'medium' | 'large';
  /** Czy są czerwone strzałki do skrętu z dohamowaniem. */
  brakeArrows: 'on' | 'off';
  map: 'on' | 'off';
  units: 'kmh' | 'mph';
}

const DEFAULTS: RaceOptions = { sound: 'loud', difficulty: 'normal', arrows: 'medium', brakeArrows: 'on', map: 'on', units: 'kmh' };

export function loadOptions(): RaceOptions {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function saveOptions(changes: Partial<RaceOptions>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadOptions(), ...changes }));
  } catch (error) {
    // Przeglądarka może blokować zapis. Zostają wtedy zwykłe ustawienia.
    console.warn('Nie udało się zapisać opcji', error);
  }
}
