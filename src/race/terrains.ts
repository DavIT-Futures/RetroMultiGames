import type { Words } from '../language';
import { TRACKS, type Theme, type Track } from './tracks';

/** Grupa tras w podobnym terenie. */
export interface Terrain {
  name: Words;
  themes: Theme[];
}

export const TERRAINS: Terrain[] = [
  { name: { en: 'Country', pl: 'Wieś' }, themes: ['meadow', 'eight', 'autumn'] },
  { name: { en: 'Sand', pl: 'Piaski' }, themes: ['desert', 'beach'] },
  { name: { en: 'Snow', pl: 'Śnieg' }, themes: ['winter', 'glacier'] },
  { name: { en: 'Peaks', pl: 'Góry' }, themes: ['mountain', 'volcano'] },
  { name: { en: 'City', pl: 'Miasto' }, themes: ['town', 'city', 'circuit'] },
  { name: { en: 'Swamp', pl: 'Bagna' }, themes: ['swamp'] },
  { name: { en: 'Space', pl: 'Kosmos' }, themes: ['moon', 'mars'] },
  { name: { en: 'Gravel', pl: 'Szuter' }, themes: ['rally', 'quarry'] },
  { name: { en: 'Highway', pl: 'Autostrada' }, themes: ['highway', 'nightway'] },
  { name: { en: 'Rain', pl: 'Deszcz' }, themes: ['rain', 'storm'] },
  { name: { en: 'Alleys', pl: 'Uliczki' }, themes: ['alley'] },
];

export const terrainOf = ({ theme }: Track): Terrain => TERRAINS.find(({ themes }) => themes.includes(theme))!;

/** Trasy w tym terenie, od najłatwiejszej. */
export const tracksIn = ({ themes }: Terrain): Track[] =>
  TRACKS.filter(({ theme }) => themes.includes(theme)).sort((a, b) => a.level - b.level);
