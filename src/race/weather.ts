import type { Words } from '../language';
import { pond } from './figures';
import { ramp } from '../pixels';
import { loadOptions } from './options';
import { SCENERY, type Scenery } from './scenery';
import { TRACKS, type Track } from './tracks';

/** Warunki jazdy, które można wybrać na każdej trasie. */
export const WEATHERS = ['clear', 'night', 'rain', 'storm'] as const;
export type Weather = (typeof WEATHERS)[number];

export const WEATHER_NAMES: Record<Weather, Words> = {
  clear: { en: 'Normal', pl: 'Normalnie' },
  night: { en: 'Night', pl: 'Noc' },
  rain: { en: 'Rain', pl: 'Deszcz' },
  storm: { en: 'Storm', pl: 'Burza' },
};

/** Jaką część każdej barwy zostawia pora dnia i pogoda. */
type Shade = readonly [number, number, number];
const SHADES: Record<Exclude<Weather, 'clear'>, Shade> = { night: [0.3, 0.37, 0.62], rain: [0.74, 0.82, 0.92], storm: [0.36, 0.43, 0.62] };
/** O tyle słabiej trzyma mokra droga, która nie jest z asfaltu. */
const WET_GRIP = 0.86;

/** Wygląd trasy razem z pogodą. */
export interface Look extends Scenery {
  /** Przyciemnienie gotowego obrazka. */
  shade?: Shade;
  /** Latarnie wzdłuż drogi i światła w oknach. */
  isLit?: boolean;
}

const PUDDLE = pond(ramp(0x18405c, 0x346c90, 0x70b0cc, 0xd8f4fc), ramp(0x1c1814, 0x5c4c34));

/** Ta sama trasa w wybranych warunkach. Mokra droga jest bardziej śliska, dla rywali też. */
export function inWeather(track: Track, weather: Weather): Track {
  if (weather === 'clear') return track;
  const isSoaked = (weather === 'rain' || weather === 'storm') && track.surface !== 'wet';
  if (!isSoaked) return { ...track, weather };
  return track.surface === 'asphalt' ? { ...track, weather, surface: 'wet' } : { ...track, weather, grip: WET_GRIP };
}

/** Trasa do wyścigu. Mistrzostwa zawsze jadą w zwykłych warunkach, żeby każdy sezon był taki sam. */
export function trackToRace(id: Track['id'] | undefined, isCup: boolean): Track {
  const track = TRACKS.find((other) => other.id === id) ?? TRACKS[0]!;
  return inWeather(track, isCup ? 'clear' : loadOptions().weather);
}

export function lookOf({ theme, weather = 'clear' }: Track): Look {
  const scenery = SCENERY[theme];
  if (weather === 'clear') return scenery;
  const isDark = weather !== 'rain';
  const rain = weather === 'storm' ? 'storm' : weather === 'rain' ? 'shower' : scenery.rain;
  const isNewlyWet = !!rain && !scenery.rain;
  // Trasy, które same z siebie są nocne albo deszczowe, mają już właściwe barwy.
  const isNewlyDark = isDark && (!scenery.night || !!scenery.isDim);
  return {
    ...scenery,
    night: isDark || scenery.night,
    rain,
    isSoaked: isNewlyWet,
    props: isNewlyWet ? [...scenery.props, PUDDLE, PUDDLE] : scenery.props,
    shade: isNewlyDark ? SHADES[weather] : isNewlyWet && !scenery.night ? SHADES.rain : undefined,
    isLit: isNewlyDark,
  };
}
