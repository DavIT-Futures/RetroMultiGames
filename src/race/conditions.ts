import * as Phaser from 'phaser';
import { t, type Words } from '../language';
import { css } from './paint';
import { SCENERY } from './scenery';
import { SURFACES, type Surface, type Track } from './tracks';
import { addLabel, addPlate, fitText, TEXT_COLORS } from './ui';
import { WEATHER_NAMES, type Weather } from './weather';

/** Nawierzchnia i pogoda trasy na ekranach wyboru: obrazki, nazwy i rada, jakie auto wziąć. */

const upper = (words: string): string => `${words[0]!.toUpperCase()}${words.slice(1)}`;

/** Nawierzchnia bez wpływu pogody: mokry asfalt to dalej asfalt. */
export const surfaceName = ({ surface, weather }: Track): string => upper(t(surface === 'wet' && weather ? SURFACES.asphalt.name : SURFACES[surface].name));

const CLEAR: Words = { en: 'Dry', pl: 'Sucho' };
export const weatherName = ({ weather = 'clear', surface }: Track): string => t(weather === 'clear' ? (surface === 'wet' ? WEATHER_NAMES.rain : CLEAR) : WEATHER_NAMES[weather]);

export function carAdvice({ surface, weather }: Track): string {
  const isWet = surface === 'wet' || weather === 'rain' || weather === 'storm';
  const isLoose = SURFACES[surface as Surface].loose >= 0.9;
  if (isLoose && isWet) return t({ en: 'Soft and slippery: take an off-road car', pl: 'Miękko i ślisko: weź terenowe' });
  if (isLoose) return t({ en: 'Best for off-road cars and SUVs', pl: 'Najlepsze będą terenowe i SUV-y' });
  if (isWet) return t({ en: 'Slippery: pick a car with good grip', pl: 'Ślisko: weź auto z dobrą przyczepnością' });
  if (surface === 'asphalt') return t({ en: 'Best for sport and racing cars', pl: 'Najlepsze będą sportowe i wyścigowe' });
  return t({ en: 'Grip and off-road skills both help', pl: 'Liczy się przyczepność i teren' });
}

/** Kółko z rysunkiem pogody. */
function weatherIcon(scene: Phaser.Scene, weather: Weather): string {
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
  const [top, bottom] = { clear: [0x4cb4f4, 0xb8ecff], night: [0x141048, 0x4c4498], rain: [0x4c6c94, 0xa8c0d8], storm: [0x28305c, 0x6c78a4] }[weather] as [number, number];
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
    if (weather === 'storm') {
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

/** Dwie płytki obok siebie: nawierzchnia i pogoda. */
export function addConditions(scene: Phaser.Scene, x: number, y: number, width: number, track: Track, height = 116): void {
  const GAP = 16;
  const wide = (width - GAP) / 2;
  const isRainy = track.surface === 'wet' && !track.weather;
  const chips = [
    { image: surfaceIcon(scene, track), label: t({ en: 'Surface', pl: 'Nawierzchnia' }), value: surfaceName(track) },
    { image: weatherIcon(scene, track.weather ?? (isRainy ? 'rain' : 'clear')), label: t({ en: 'Weather', pl: 'Pogoda' }), value: weatherName(track) },
  ];
  const icon = height * 0.7;
  chips.forEach(({ image, label, value }, i) => {
    const left = x - width / 2 + i * (wide + GAP);
    addPlate(scene, left + wide / 2, y, wide, height, 'quiet');
    scene.add.image(left + 20 + icon / 2, y, image).setDisplaySize(icon, icon);
    const text = left + 20 + icon + 20;
    addLabel(scene, text, y - height * 0.23, label, 34, TEXT_COLORS.soft).setOrigin(0, 0.5);
    fitText(addLabel(scene, text, y + height * 0.15, value, 52).setOrigin(0, 0.5), left + wide - 16 - text);
  });
}
