import * as Phaser from 'phaser';
import { t, type Words } from '../language';
import { css } from './paint';
import { SCENERY } from './scenery';
import { canSnow, isShowery, SURFACES, type Forecast, type Surface, type Track } from './tracks';
import { addLabel, addPlate, fitText, TEXT_COLORS } from './ui';
import { isDark, WEATHER_NAMES, type Weather } from './weather';

/** Nawierzchnia i pogoda trasy na ekranach wyboru: obrazki, nazwy i rada, jakie auto wziąć. */

const upper = (words: string): string => `${words[0]!.toUpperCase()}${words.slice(1)}`;

/** Nawierzchnia bez wpływu pogody: mokry asfalt to dalej asfalt. */
export const surfaceName = ({ surface, weather }: Track): string => upper(t(surface === 'wet' && weather ? SURFACES.asphalt.name : SURFACES[surface].name));

const CLEAR: Words = { en: 'Dry', pl: 'Sucho' };
const TIMES = { day: { en: 'Day', pl: 'Dzień' }, night: { en: 'Night', pl: 'Noc' } };
const timeName = (track: Track): string => t(isDark(track) ? TIMES.night : TIMES.day);
/** Pora dnia i pogoda. W mistrzostwach sama pora dnia, bo pogoda jest tam tylko w prognozie. */
export const weatherName = (track: Track): string => (track.forecast ? timeName(track) : `${timeName(track)}, ${skyName(track).toLowerCase()}`);
const skyName = ({ weather = 'clear', surface, front }: Track): string =>
  t(weather === 'clear' ? (surface === 'wet' ? WEATHER_NAMES.rain : CLEAR) : weather !== 'snow' && front?.kind === 'snow' ? WEATHER_NAMES.sleet : WEATHER_NAMES[weather]);

/** Prognoza słowami, na przykład „Deszcz 40%, burza 10%”. */
export const forecastText = ({ rain, storm, snow }: Forecast): string =>
  t({ en: `Rain ${rain}%, storm ${storm}%`, pl: `Deszcz ${rain}%, burza ${storm}%` }) + (snow ? t({ en: `, snow ${snow}%`, pl: `, śnieg ${snow}%` }) : '');

export function carAdvice(track: Track): string {
  const { surface, weather, forecast, front } = track;
  const mayRain = !!forecast && forecast.rain >= 50;
  if (front?.snowAt !== undefined) return t({ en: 'Rain first, then snow: pick a car with good grip', pl: 'Najpierw deszcz, potem śnieg: weź przyczepne auto' });
  if ((forecast && forecast.snow >= 50) || (!forecast && front?.kind === 'snow')) {
    return (forecast && forecast.rain >= 50) || (!forecast && weather !== 'snow')
      ? t({ en: 'Sleet is likely: take the plow or the tractor', pl: 'Grozi deszcz ze śniegiem: weź pług albo traktor' })
      : t({ en: 'Snow is likely: an off-road car or the plow', pl: 'Pewnie spadnie śnieg: weź terenowe albo pług' });
  }
  if (forecast?.storm === 100) {
    return isShowery(track)
      ? t({ en: 'A passing storm: an off-road car with good grip', pl: 'Będzie przelotna burza: weź przyczepne terenowe' })
      : t({ en: 'A storm is coming: pick a car with good grip', pl: 'Będzie burza: weź auto z dobrą przyczepnością' });
  }
  const isWet = surface === 'wet' || weather === 'rain' || weather === 'storm';
  const isLoose = SURFACES[surface as Surface].loose >= 0.9;
  if (isLoose && isWet) return t({ en: 'Soft and slippery: take an off-road car', pl: 'Miękko i ślisko: weź terenowe' });
  if (mayRain && isLoose) return t({ en: 'Rain likely: an off-road car with good grip', pl: 'Pewnie popada: terenowe z dobrą przyczepnością' });
  if (mayRain) return t({ en: 'Rain likely: pick a car with good grip', pl: 'Pewnie popada: weź auto z dobrą przyczepnością' });
  if (isLoose) return t({ en: 'Best for off-road cars and SUVs', pl: 'Najlepsze będą terenowe i SUV-y' });
  if (isWet) return t({ en: 'Slippery: pick a car with good grip', pl: 'Ślisko: weź auto z dobrą przyczepnością' });
  if (surface === 'asphalt') return t({ en: 'Best for sport and racing cars', pl: 'Najlepsze będą sportowe i wyścigowe' });
  return t({ en: 'Grip and off-road skills both help', pl: 'Liczy się przyczepność i teren' });
}

/** Kółko z rysunkiem pogody. */
function weatherIcon(scene: Phaser.Scene, weather: Weather | 'night'): string {
  const name = `race-weather-${weather}`;
  if (scene.textures.exists(name)) return name;
  const SIZE = 88;
  const canvas = scene.textures.createCanvas(name, SIZE, SIZE)!;
  const { context } = canvas;
  const disc = (x: number, y: number, radius: number) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };
  const sky = context.createLinearGradient(0, 0, 0, SIZE);
  const [top, bottom] = { snow: [0x7c98c4, 0xdcecfc], clear: [0x4cb4f4, 0xb8ecff], night: [0x141048, 0x4c4498], rain: [0x4c6c94, 0xa8c0d8], storm: [0x28305c, 0x6c78a4] }[weather] as [number, number];
  sky.addColorStop(0, css(top));
  sky.addColorStop(1, css(bottom));
  context.fillStyle = sky;
  disc(SIZE / 2, SIZE / 2, SIZE / 2 - 1);
  if (weather === 'clear') {
    context.strokeStyle = context.fillStyle = '#ffe468';
    context.lineWidth = 5;
    context.lineCap = 'round';
    disc(44, 44, 15);
    for (let i = 0; i < 8; i++) {
      const [x, y] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      context.beginPath();
      context.moveTo(44 + x * 22, 44 + y * 22);
      context.lineTo(44 + x * 30, 44 + y * 30);
      context.stroke();
    }
  } else if (weather === 'night') {
    context.fillStyle = '#fff4c0';
    disc(42, 44, 21);
    context.fillStyle = css(0x2a2468);
    disc(52, 37, 18);
    context.fillStyle = '#ffffff';
    for (const [x, y] of [[62, 56], [58, 26], [24, 20]] as const) disc(x, y, 2.4);
  } else {
    context.fillStyle = weather === 'storm' ? '#c0c8e4' : '#f4f8ff';
    disc(31, 38, 12);
    disc(47, 32, 15);
    disc(60, 40, 10);
    context.fillRect(28, 37, 34, 13);
    if (weather === 'snow') {
      context.fillStyle = '#ffffff';
      for (const [x, y] of [[31, 58], [45, 62], [59, 57], [38, 72], [53, 74]] as const) disc(x, y, 3.6);
    } else if (weather === 'storm') {
      context.fillStyle = '#ffe04c';
      context.beginPath();
      for (const [x, y] of [[47, 44], [35, 62], [44, 62], [38, 78], [57, 57], [47, 57], [54, 44]] as const) context.lineTo(x, y);
      context.fill();
    } else {
      context.strokeStyle = '#d8f4ff';
      context.lineWidth = 4;
      context.lineCap = 'round';
      for (const [x, y] of [[32, 57], [44, 60], [56, 57]] as const) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 5, y + 13);
        context.stroke();
      }
    }
  }
  canvas.refresh();
  return name;
}

/** Kółko z kawałkiem drogi z tej trasy. */
function surfaceIcon(scene: Phaser.Scene, { theme, surface }: Track): string {
  const name = `race-surface-${theme}-${surface}`;
  if (scene.textures.exists(name)) return name;
  const SIZE = 88;
  const canvas = scene.textures.createCanvas(name, SIZE, SIZE)!;
  const { context } = canvas;
  const { road, roadTexture } = SCENERY[theme];
  context.beginPath();
  context.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
  context.clip();
  const STEP = 2;
  for (let y = 0; y < SIZE; y += STEP) {
    for (let x = 0; x < SIZE; x += STEP) {
      const light = 0.62 + (roadTexture(x, y) - 0.5) * 0.9 - (x + y - SIZE) / 500;
      const [r, g, b] = road[Math.max(0, Math.min(road.length - 1, Math.round(light * (road.length - 1))))]!;
      context.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      context.fillRect(x, y, STEP, STEP);
    }
  }
  if (surface === 'asphalt' || surface === 'wet' || surface === 'dust') {
    context.fillStyle = 'rgba(255,255,255,0.8)';
    for (const y of [4, 36, 68]) context.fillRect(41, y, 6, 18);
  }
  canvas.refresh();
  return name;
}

/** Płytki obok siebie: nawierzchnia, pora dnia i pogoda, a w mistrzostwach zamiast pogody szansa na deszcz, burzę i śnieg. */
export function addConditions(scene: Phaser.Scene, x: number, y: number, width: number, track: Track, height = 116): void {
  const GAP = 16;
  const left = x - width / 2;
  const chips = [
    { image: surfaceIcon(scene, track), label: t({ en: 'Surface', pl: 'Nawierzchnia' }), value: surfaceName(track) },
    { image: weatherIcon(scene, isDark(track) ? 'night' : 'clear'), label: t({ en: 'Time of day', pl: 'Pora dnia' }), value: timeName(track) },
  ];
  const last = width * (!track.forecast ? 0.36 : canSnow(track) ? 0.5 : 0.4);
  const wide = (width - last - 2 * GAP) / 2;
  chips.forEach((chip, i) => addChip(scene, left + i * (wide + GAP), y, wide, height, chip));
  if (track.forecast) addForecast(scene, x + width / 2 - last, y, last, height, track);
  else {
    const isRainy = track.surface === 'wet' && !track.weather;
    addChip(scene, x + width / 2 - last, y, last, height, { image: weatherIcon(scene, track.front ? 'snow' : (track.weather ?? (isRainy ? 'rain' : 'clear'))), label: t({ en: 'Weather', pl: 'Pogoda' }), value: skyName(track) });
  }
}

interface Chip {
  image: string;
  label: string;
  value: string;
}

function addChip(scene: Phaser.Scene, left: number, y: number, width: number, height: number, { image, label, value }: Chip): void {
  const icon = height * 0.7;
  addPlate(scene, left + width / 2, y, width, height, 'quiet');
  scene.add.image(left + 16 + icon / 2, y, image).setDisplaySize(icon, icon);
  const text = left + 16 + icon + 16;
  const room = left + width - 14 - text;
  fitText(addLabel(scene, text, y - height * 0.23, label, 34, TEXT_COLORS.soft).setOrigin(0, 0.5), room);
  fitText(addLabel(scene, text, y + height * 0.15, value, 52).setOrigin(0, 0.5), room);
}

/** Szansa na deszcz, burzę i tam, gdzie może padać, na śnieg, każda ze swoim obrazkiem i procentem. */
function addForecast(scene: Phaser.Scene, left: number, y: number, width: number, height: number, track: Track): void {
  const { rain, storm, snow } = track.forecast!;
  addPlate(scene, left + width / 2, y, width, height, 'quiet');
  const entries = [
    { image: weatherIcon(scene, 'rain'), name: WEATHER_NAMES.rain, chance: rain },
    { image: weatherIcon(scene, 'storm'), name: WEATHER_NAMES.storm, chance: storm },
    ...(canSnow(track) ? [{ image: weatherIcon(scene, 'snow'), name: WEATHER_NAMES.snow, chance: snow }] : []),
  ];
  const icon = height * (entries.length > 2 ? 0.44 : 0.52);
  const part = width / entries.length;
  entries.forEach(({ image, name, chance }, i) => {
    const from = left + i * part + 12;
    scene.add.image(from + icon / 2, y, image).setDisplaySize(icon, icon);
    const text = from + icon + 10;
    const room = left + (i + 1) * part - 6 - text;
    fitText(addLabel(scene, text, y - height * 0.23, t(name), 34, TEXT_COLORS.soft).setOrigin(0, 0.5), room);
    fitText(addLabel(scene, text, y + height * 0.15, `${chance}%`, 46, chance >= 50 ? TEXT_COLORS.accent : TEXT_COLORS.plain).setOrigin(0, 0.5), room);
  });
}
