import type { Words } from '../language';
import { raceTrack } from './championship';
import { newTrack, newTrackId, newTrackNumber } from './newTracks';
import { loadOptions } from './options';
import { countWonNewTracks } from './results';
import { TRACKS, type Track } from './tracks';
import { inWeather } from './weather';

/** Tryby gry: pojedynczy wyścig na dowolnej trasie i mistrzostwa na punkty. */
export type Mode = 'single' | 'cup';

export const MODE_NAMES: Record<Mode, Words> = {
  single: { en: 'Single Race', pl: 'Single Race' },
  cup: { en: 'Championship', pl: 'Championship' },
};

/** Tyle nowych tras jest otwartych od razu, a każda wygrana na nowej trasie odkrywa następną. I tak bez końca. */
const NEW_AT_ONCE = 2;
export const countNewTracks = (): number => NEW_AT_ONCE + countWonNewTracks();

/** Trasa o tej nazwie, znana albo nowa. */
export function findTrack(id: Track['id'] | undefined): Track {
  const number = newTrackNumber(id);
  return number ? newTrack(number) : (TRACKS.find((track) => track.id === id) ?? TRACKS[0]!);
}

/** Następna nowa trasa po tej, o ile gracz już ją odkrył. */
export function nextNewTrack({ id }: Track): Track['id'] | null {
  const number = newTrackNumber(id);
  return number && number < countNewTracks() ? newTrackId(countNewTracks()) : null;
}

/** Trasa w warunkach, w jakich pojedzie się na niej w tym trybie. W mistrzostwach pogodę wylosował sezon. */
export const trackToRace = (id: Track['id'] | undefined, mode: Mode): Track => (mode === 'cup' ? raceTrack() : inWeather(findTrack(id), loadOptions().weather));
