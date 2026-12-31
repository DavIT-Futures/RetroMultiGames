import type { Words } from '../language';
import type { ScreenMode } from '../screen';
import type { Skill } from './rules';

const KEY = 'retromultigames.raceOptions';

export const DIFFICULTIES = ['easy', 'normal', 'hard', 'expert', 'master'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Poziomy AI: jak szybko i jak dobrze jeżdżą rywale. */
export const AI_LEVELS: Record<Difficulty, Skill & { name: Words }> = {
  easy: { name: { en: 'Low', pl: 'Niski' }, pace: 0.9, skill: 0.5, mercy: 0.1 },
  normal: { name: { en: 'Medium', pl: 'Średni' }, pace: 0.945, skill: 0.8, mercy: 0.04 },
  hard: { name: { en: 'High', pl: 'Wysoki' }, pace: 0.98, skill: 0.95, mercy: 0 },
  expert: { name: { en: 'Expert', pl: 'Ekspert' }, pace: 1.015, skill: 1, mercy: 0 },
  master: { name: { en: 'Champion', pl: 'Mistrz' }, pace: 1.06, skill: 1, mercy: 0 },
};

/** Głośność dźwięków wyścigu. */
export const VOLUMES = { loud: 1, quiet: 0.35, off: 0 };

export interface RaceOptions {
  sound: keyof typeof VOLUMES;
  /** Muzyka tytułowa, z przełącznikiem na ekranie startowym. */
  music: 'on' | 'off';
  /** Poziom AI zwykłych wyścigów i następnych mistrzostw. */
  difficulty: Difficulty;
  arrows: 'small' | 'medium' | 'large';
  /** Czy są czerwone strzałki do skrętu z dohamowaniem. */
  brakeArrows: 'on' | 'off';
  map: 'on' | 'off';
  /** Czy obok gracza jedzie jego najlepszy przejazd. */
  ghost: 'on' | 'off';
  units: 'kmh' | 'mph';
  screen: ScreenMode;
  /** Warunki jazdy w zwykłych wyścigach: noc, deszcz i śnieg łączą się dowolnie. */
  night: boolean;
  rain: 'rain' | 'storm' | null;
  snow: boolean;
}

const DEFAULTS: RaceOptions = { sound: 'loud', music: 'on', difficulty: 'normal', arrows: 'medium', brakeArrows: 'on', map: 'on', ghost: 'on', units: 'kmh', screen: 'auto', night: false, rain: null, snow: false };

export function loadOptions(): RaceOptions {
  try {
    const { weather, ...saved } = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // Do wersji 1.35 pogoda i noc były jednym wyborem.
    const old = weather === 'night' ? { night: true } : weather === 'snow' ? { snow: true } : weather === 'rain' || weather === 'storm' ? { rain: weather } : {};
    // Kto wyłączył dźwięki, zanim pojawiła się muzyka, nie chce też muzyki.
    const music = saved.sound === 'off' ? 'off' : 'on';
    return { ...DEFAULTS, ...old, music, ...saved };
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
