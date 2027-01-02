import type { Words } from '../language.ts';

/** Ulepszenia i serie broni w Nova Hornet. Serie nie mają końca: po trzech zestawach wracają te same bronie, tylko mocniejsze. */

export type Upgrade = 'speed' | 'guns' | 'side' | 'homing' | 'plasma' | 'shield' | 'drones' | 'laser' | 'wave' | 'zap' | 'bombs' | 'saws' | 'flame' | 'flak' | 'nova' | 'hole' | 'tempo';

/** Zestawy pól paska. W każdym następnym obiegu silnik zamienia się w tempo strzałów, bo szybszym statkiem nie dałoby się już kierować. */
const SETS: readonly (readonly Upgrade[])[] = [
  ['speed', 'guns', 'side', 'homing', 'plasma', 'shield'],
  ['drones', 'laser', 'wave', 'zap', 'bombs', 'shield'],
  ['saws', 'flame', 'flak', 'nova', 'hole', 'shield'],
];
export const SLOTS = 6;
const FIRST_MOST: Partial<Record<Upgrade, number>> = { speed: 3, guns: 4, side: 3, homing: 3, plasma: 3 };
/** Tyle stopni ma broń w każdej następnej serii. */
const MOST = 2;
export const MAX_SHIELD = 3;

/** Który to obieg zestawów, od zera. */
const lapOfSeries = (series: number): number => Math.floor((series - 1) / SETS.length);

/** Pola paska w danej serii. */
export function slotsOf(series: number): readonly Upgrade[] {
  const slots = SETS[(series - 1) % SETS.length]!;
  return lapOfSeries(series) ? slots.map((name) => (name === 'speed' ? 'tempo' : name)) : slots;
}

/** Ile stopni danej broni da się kupić w tej serii. */
export const mostOf = (series: number, name: Upgrade): number => (name === 'shield' ? MAX_SHIELD : lapOfSeries(series) ? MOST : (FIRST_MOST[name] ?? MOST));

/** Ile stopni tej broni gracz ma z poprzednich serii. */
export function baseOf(series: number, name: Upgrade): number {
  const lap = lapOfSeries(series);
  if (name === 'shield' || !lap) return 0;
  return (name === 'tempo' ? 0 : (FIRST_MOST[name] ?? MOST)) + (lap - 1) * MOST;
}

/** Numer przy nazwie broni: nic w pierwszym obiegu, a potem II, III i tak dalej. */
export function markOf(series: number, name: Upgrade): string {
  const mark = lapOfSeries(series) + (name === 'tempo' ? 0 : 1);
  return name === 'shield' || mark < 2 ? '' : ` ${roman(mark)}`;
}

function roman(value: number): string {
  let [left, words] = [value, ''];
  for (const [size, sign] of [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) for (; left >= size; left -= size) words += sign;
  return words;
}

export type Powers = Record<Upgrade, number>;
export const noPowers = (): Powers => ({ speed: 0, guns: 1, side: 0, homing: 0, plasma: 0, shield: 1, drones: 0, laser: 0, wave: 0, zap: 0, bombs: 0, saws: 0, flame: 0, flak: 0, nova: 0, hole: 0, tempo: 0 });

/** Stopień, który zmienia wygląd i liczbę strzałów. Ponad niego rośnie już tylko siła, żeby na ekranie nie zrobił się tłok. */
export const shapeOf = (powers: Powers, name: Upgrade): number => Math.min(powers[name], FIRST_MOST[name] ?? MOST);
/** Ile razy mocniej bije broń kupiona w dalszych obiegach. */
export const forceOf = (powers: Powers, name: Upgrade): number => 1 + 0.4 * Math.max(0, powers[name] - (FIRST_MOST[name] ?? MOST));
/** Ile razy szybciej strzela wszystko. Nigdy nie więcej niż dwa razy. */
export const tempoOf = ({ tempo }: Powers): number => 2 - 0.9 ** tempo;

/** Obrażenia na sekundę każdej broni przy pierwszym, drugim i dalszym stopniu, zmierzone na jednym dużym celu. */
const DAMAGE: Partial<Record<Upgrade, readonly number[]>> = {
  guns: [7, 15, 22, 30], side: [1, 3, 3], homing: [3, 6, 10], plasma: [4, 5.5, 8], drones: [7, 14], laser: [8, 14], wave: [3, 5], zap: [5, 9], bombs: [4, 8], saws: [5, 10], flame: [5, 9], flak: [3, 5], nova: [1, 2], hole: [3, 6],
};
/** Siła całego uzbrojenia, gdzie 1 to komplet pierwszej serii. Od niej zależy wytrzymałość wrogów. */
export function firepower(powers: Powers): number {
  let sum = 0;
  for (const [name, steps] of Object.entries(DAMAGE) as [Upgrade, readonly number[]][]) if (powers[name]) sum += steps[shapeOf(powers, name) - 1]! * forceOf(powers, name);
  return (sum * tempoOf(powers)) / 51;
}

export const UPGRADE_NAMES: Record<Upgrade, Words> = {
  speed: { en: 'Speed', pl: 'Silnik' },
  guns: { en: 'Guns', pl: 'Działa' },
  side: { en: 'Side', pl: 'Boki' },
  homing: { en: 'Missiles', pl: 'Rakiety' },
  plasma: { en: 'Plasma', pl: 'Plazma' },
  shield: { en: 'Shield', pl: 'Tarcza' },
  drones: { en: 'Drones', pl: 'Drony' },
  laser: { en: 'Laser', pl: 'Laser' },
  wave: { en: 'Wave', pl: 'Fala' },
  zap: { en: 'Lightning', pl: 'Piorun' },
  bombs: { en: 'Bombs', pl: 'Bomby' },
  saws: { en: 'Saws', pl: 'Piły' },
  flame: { en: 'Flame', pl: 'Ogień' },
  flak: { en: 'Stars', pl: 'Gwiazdy' },
  nova: { en: 'Nova', pl: 'Nova' },
  hole: { en: 'Vortex', pl: 'Wir' },
  tempo: { en: 'Tempo', pl: 'Tempo' },
};
