import type { Words } from '../language';

const KEY = 'retromultigames.raceOptions';

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Poziomy trudności: prędkość rywali jako część zwykłej. */
export const RIVAL_PACE: Record<Difficulty, { name: Words; pace: number }> = {
  easy: { name: { en: 'Easy', pl: 'Łatwy' }, pace: 0.95 },
  normal: { name: { en: 'Normal', pl: 'Średni' }, pace: 1.03 },
  hard: { name: { en: 'Hard', pl: 'Trudny' }, pace: 1.08 },
};

/** Głośność dźwięków wyścigu. */
export const VOLUMES = { loud: 1, quiet: 0.35, off: 0 };

export interface RaceOptions {
  sound: keyof typeof VOLUMES;
  /** Trudność zwykłych wyścigów i następnych mistrzostw. */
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
