import type { Level } from './classes';
import { MODELS, type CarModel } from './garage';
import { testTime, type Going } from './rules';
import { isRaining, isShowery, type Track } from './tracks';

/** Wybór aut dla rywali: zawsze dobrych na tę nawierzchnię i pogodę. */

/** Rywale wybierają spośród tylu najlepszych aut, o ile żadne nie jest wolniejsze od najlepszego o więcej niż tyle razy. */
const BEST = { count: 5, slower: 1.06 };
/** Na wyścigu z prognozą część drogi jedzie się, zanim coś spadnie. */
const BEFORE = 0.25;

/** Możliwa pogoda i jej waga. W mistrzostwach rywale znają tylko prognozę, tak jak gracz. */
function outlook({ surface, forecast, front, weather }: Track): (Going & { weight: number })[] {
  const dry = { wetness: 0, snow: 0 };
  if (front?.snowAt !== undefined) return [{ wetness: 1, snow: 0, weight: 0.35 }, { wetness: 0, snow: 1, weight: 0.65 }];
  if (!forecast) return [{ ...dry, snow: Number(!!front || weather === 'snow'), weight: 1 }];
  const [rain, snow] = [forecast.rain / 100, forecast.snow / 100];
  const during = (1 - BEFORE) * (isShowery({ surface } as Track) ? 0.5 : 1);
  const wet = [
    { wetness: 1, snow: 0, weight: rain * (1 - snow) * during },
    { wetness: 0, snow: 1, weight: (1 - rain) * snow * during },
    { wetness: 1, snow: 1, weight: rain * snow * during },
  ];
  return [{ ...dry, weight: 1 - wet.reduce((sum, { weight }) => sum + weight, 0) }, ...wet];
}

/** Trzy różne auta rywali z tej klasy albo o jedną niższej. Pługiem wolno jechać w każdej. Numer zmienia zestaw. */
export function rivalModels(player: CarModel, level: Level, shift: number, track: Track): CarModel[] {
  const weathers = outlook(track);
  const rated = MODELS.filter((model) => model.id !== player.id && ((model.level <= level && model.level >= level - 1) || model.body === 'plow'))
    .map((model) => ({ model, time: weathers.reduce((sum, { weight, ...going }) => sum + weight * testTime(model, track, going), 0) }))
    .sort((a, b) => a.time - b.time);
  // Pług i traktor są na deszcz ze śniegiem. W zwykłym śniegu tylko czasem jedzie jeden z nich, a bez śniegu żaden.
  const isLikely = (matches: (going: Going) => boolean) => weathers.reduce((sum, going) => sum + (matches(going) ? going.weight : 0), 0) > 0.35;
  const allowed = isLikely(({ wetness, snow }) => (!!wetness || isRaining(track)) && !!snow) ? 2 : isLikely(({ snow }) => !!snow) && shift % 3 === 0 ? 1 : 0;
  const winter = rated.filter(({ model: { body } }) => body === 'plow' || body === 'tractor').slice(allowed);
  const good = rated.filter((car) => !winter.includes(car)).filter(({ time }, i) => i < 3 || (i < BEST.count && time < rated[0]!.time * BEST.slower)).map(({ model }) => model);
  return [0, 1, 2].map((i) => good[(i + shift) % good.length]!);
}
