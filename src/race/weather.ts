import type { Words } from '../language';
import { pond } from './figures';
import { ramp } from './paint';
import { WET_GRIP } from './rules';
import { SCENERY, type Scenery } from './scenery';
import { canSnow, type Front, type Track } from './tracks';

/** Warunki jazdy, które można wybrać na każdej trasie. */
export const WEATHERS = ['clear', 'night', 'rain', 'storm', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];

export const WEATHER_NAMES: Record<Weather, Words> = {
  clear: { en: 'Normal', pl: 'Normalnie' },
  night: { en: 'Night', pl: 'Noc' },
  rain: { en: 'Rain', pl: 'Deszcz' },
  storm: { en: 'Storm', pl: 'Burza' },
  snow: { en: 'Snow', pl: 'Śnieg' },
};

/** Jaką część każdej barwy zostawia pora dnia i pogoda. */
type Shade = readonly [number, number, number];
const SHADES: Record<Exclude<Weather, 'clear' | 'snow'>, Shade> = { night: [0.3, 0.37, 0.62], rain: [0.74, 0.82, 0.92], storm: [0.36, 0.43, 0.62] };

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
  // Śnieg przychodzi zaraz po starcie, więc trasa wygląda najpierw jak zwykle.
  if (weather === 'snow') return canSnow(track) ? { ...track, weather, front: { kind: 'snow', at: 0 } } : track;
  const isSoaked = (weather === 'rain' || weather === 'storm') && track.surface !== 'wet';
  if (!isSoaked) return { ...track, weather };
  return track.surface === 'asphalt' ? { ...track, weather, surface: 'wet' } : { ...track, weather, grip: WET_GRIP };
}

/** Czy wyścig jest po ciemku: w nocy albo na trasie, która zawsze jest nocna. */
export const isDark = ({ theme, weather }: Track): boolean => weather === 'night' || !!SCENERY[theme].night;

/** Barwa, którą pora dnia i pogoda przyciemniają obrazek dokładany na trasę, razem z deszczem o podanej barwie. */
export function shadeTint(track: Track, tint = 0xffffff): number {
  const shade = lookOf(track).shade ?? [1, 1, 1];
  return shade.reduce((color, part, i) => (color << 8) | Math.round(((tint >> (16 - 8 * i)) & 255) * part), 0);
}

/** Barwa, którą deszcz albo burza w trakcie wyścigu przyciemnia świat, od 0 do 1. */
export function frontTint(kind: Front['kind'], strength: number, dark: boolean): number {
  // Po ciemku nie ma już czego mocno przyciemniać.
  const shade = kind === 'snow' ? [0.88, 0.92, 1] : kind === 'storm' && !dark ? [0.5, 0.57, 0.74] : [0.76, 0.84, 0.93];
  const [r, g, b] = shade.map((part) => Math.round(255 * (1 - (1 - part) * strength)));
  return (r! << 16) | (g! << 8) | b!;
}

export function lookOf({ theme, weather = 'clear' }: Track): Look {
  const scenery = SCENERY[theme];
  if (weather === 'clear' || weather === 'snow') return scenery;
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
