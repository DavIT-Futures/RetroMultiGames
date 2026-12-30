import type { Words } from '../language';
import { pond } from './figures';
import { ramp } from './paint';
import { WET_GRIP, type Race } from './rules';
import { SCENERY, type Scenery } from './scenery';
import { bringsRain, canSnow, type Track } from './tracks';

/** Pogoda, która pada. Noc jest osobno, bo może być przy każdej. */
export type Weather = NonNullable<Track['weather']>;

export const WEATHER_NAMES = {
  rain: { en: 'Rain', pl: 'Deszcz' },
  storm: { en: 'Storm', pl: 'Burza' },
  snow: { en: 'Snow', pl: 'Śnieg' },
  sleet: { en: 'Sleet', pl: 'Deszcz ze śniegiem' },
} satisfies Record<string, Words>;

/** Wybrane warunki jazdy. */
export interface Sky {
  night?: boolean;
  rain?: 'rain' | 'storm' | null;
  snow?: boolean;
}

/** Klucz rekordu czasu: osobny dla każdej pory dnia i pogody, na przykład „night rain”. */
export type Conditions = string;
export const conditionsOf = ({ isNight, weather = 'clear', front }: Track): Conditions =>
  [isNight && 'night', weather !== 'clear' && weather, weather !== 'snow' && front?.kind === 'snow' && 'sleet'].filter(Boolean).join(' ') || 'clear';

/** Jaką część każdej barwy zostawia pora dnia i pogoda. */
type Shade = readonly [number, number, number];
const SHADES = { night: [0.3, 0.37, 0.62], rain: [0.74, 0.82, 0.92], storm: [0.36, 0.43, 0.62], wetNight: [0.27, 0.34, 0.57] } satisfies Record<string, Shade>;

/** Wygląd trasy razem z pogodą. */
export interface Look extends Scenery {
  /** Przyciemnienie gotowego obrazka. */
  shade?: Shade;
  /** Latarnie wzdłuż drogi i światła w oknach. */
  isLit?: boolean;
}

const PUDDLE = pond(ramp(0x18405c, 0x346c90, 0x70b0cc, 0xd8f4fc), ramp(0x1c1814, 0x5c4c34));

/** Ta sama trasa w wybranych warunkach. Mokra droga jest bardziej śliska, dla rywali też. */
export function inWeather(track: Track, { night, rain, snow }: Sky): Track {
  const next: Track = night ? { ...track, isNight: true } : { ...track };
  if (rain) {
    next.weather = rain;
    if (track.surface === 'asphalt') next.surface = 'wet';
    else if (track.surface !== 'wet') next.grip = WET_GRIP;
  }
  // Śnieg przychodzi zaraz po starcie, więc trasa wygląda najpierw jak zwykle.
  if (!snow || !canSnow(track)) return next;
  return { ...next, weather: rain ?? 'snow', front: { kind: 'snow', at: 0 } };
}

/** Czy wyścig jest po ciemku: w nocy albo na trasie, która zawsze jest nocna. */
export const isDark = ({ theme, isNight }: Track): boolean => !!isNight || !!SCENERY[theme].night;

/** Barwa, którą pora dnia i pogoda przyciemniają obrazek dokładany na trasę, razem z deszczem o podanej barwie. */
export function shadeTint(track: Track, tint = 0xffffff): number {
  const shade = lookOf(track).shade ?? [1, 1, 1];
  return shade.reduce((color, part, i) => (color << 8) | Math.round(((tint >> (16 - 8 * i)) & 255) * part), 0);
}

/** Barwa, którą deszcz, śnieg i zapadająca noc przyciemniają świat w trakcie wyścigu. Część mówi, jak mocno. */
export function skyTint({ course: { track }, rain, snowfall, dusk }: Race, part = 1): number {
  // Po ciemku nie ma już czego mocno przyciemniać.
  const wet = track.front?.kind === 'storm' && !isDark(track) ? [0.5, 0.57, 0.74] : [0.76, 0.84, 0.93];
  const layers = [[wet, bringsRain(track.front) ? rain : 0], [[0.88, 0.92, 1], snowfall], [SHADES.night, dusk]] as [number[], number][];
  return [0, 1, 2].reduce((color, i) => (color << 8) | Math.round(255 * layers.reduce((light, [shade, strength]) => light * (1 - (1 - shade[i]!) * strength * part), 1)), 0);
}

export function lookOf({ theme, weather = 'clear', isNight, front }: Track): Look {
  const scenery = SCENERY[theme];
  // Latarnie czekają na noc, która zapadnie w trakcie wyścigu.
  const calm = front?.nightAt === undefined ? scenery : { ...scenery, isLit: true };
  const isWet = weather === 'rain' || weather === 'storm';
  if (!isWet && !isNight) return calm;
  const isDark = !!isNight || weather === 'storm';
  const rain = weather === 'storm' ? 'storm' : weather === 'rain' ? 'shower' : scenery.rain;
  const isNewlyWet = !!rain && !scenery.rain;
  // Trasy, które same z siebie są nocne albo deszczowe, mają już właściwe barwy.
  const isNewlyDark = isDark && (!scenery.night || !!scenery.isDim);
  const dark = isNight ? (isWet ? SHADES.wetNight : SHADES.night) : SHADES.storm;
  return {
    ...scenery,
    night: isDark || scenery.night,
    rain,
    isSoaked: isNewlyWet,
    props: isNewlyWet ? [...scenery.props, PUDDLE, PUDDLE] : scenery.props,
    shade: isNewlyDark ? dark : isNewlyWet && !scenery.night ? SHADES.rain : undefined,
    isLit: isNewlyDark,
  };
}
