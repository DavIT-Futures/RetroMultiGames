import type * as Phaser from 'phaser';
import { drawBalls as drawPixelBalls, LINEAR, Picture as PixelPicture, toRgb, type Ball, type Ramp, type Rgb } from '../pixels';

/**
 * Malowanie Skid Kings. Różni się od reszty gier tym, że nie ma rastra ani ostrych pikseli: barwy przechodzą płynnie,
 * krawędzie są wygładzone, a obrazki powiększają się miękko.
 */

export { clamp, lightOn, noise, ramp, random, smoothstep, toRgb, type Ball, type Ramp, type Rgb } from '../pixels';

/** Tyle pośrednich barw jest między sąsiednimi odcieniami. */
const FINE = 8;
const fineRamps = new WeakMap<Ramp, Ramp>();
/** Ostatnio używane odcienie, bo szukanie w mapie przy każdym pikselu trwałoby za długo. */
let lastRamp: Ramp | null = null;
let lastFine: Ramp = [];

function fineRamp(colors: Ramp): Ramp {
  const known = fineRamps.get(colors);
  if (known) return known;
  const fine = Array.from({ length: (colors.length - 1) * FINE + 1 }, (_, i): Rgb => {
    const from = Math.floor(i / FINE);
    const [a, b] = [colors[from]!, colors[Math.min(colors.length - 1, from + 1)]!];
    const part = (i % FINE) / FINE;
    return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
  });
  fineRamps.set(colors, fine);
  return fine;
}

/** Odcień o jasności od 0 do 1, bez rastra. Miejsce na obrazku jest niepotrzebne, ale zostaje, żeby wywołania były takie same jak w pixels.ts. */
export function shade(colors: Ramp, light: number, _x?: number, _y?: number): Rgb {
  if (colors !== lastRamp) [lastRamp, lastFine] = [colors, fineRamp(colors)];
  const last = lastFine.length - 1;
  // Raster w pixels.ts rozjaśnia średnio o pół odcienia, więc tu dochodzi tyle samo.
  return lastFine[Math.max(0, Math.min(last, Math.round(light * last)))]!;
}

export const drawBalls = (picture: PixelPicture, balls: Ball[], centerX: number, centerY: number, quarters = 0): void => drawPixelBalls(picture, balls, centerX, centerY, quarters, shade);

/** Suma różnic barw, od której dwa sąsiednie piksele to już krawędź. */
const EDGE = 54;

export class Picture extends PixelPicture {
  /**
   * Zaokrągla schodki na ukośnych krawędziach. Piksel, którego dwaj sąsiedzi przy rogu są tacy sami, a on inny, bierze w tym rogu ich barwę.
   * Działa rzędami, żeby duży obrazek dało się wygładzić po kawałku.
   */
  *smoothEdges(rowsAtOnce = 200): Generator<number> {
    const { width, height } = this;
    const { data } = this.image;
    const row = width * 4;
    // Dwa rzędy sprzed zmian, bo wygładzony piksel nie może wpływać na następne.
    let above = new Uint8ClampedArray(row);
    let here = data.slice(0, row);
    // Całe piksele jako jedna liczba: takie same w pionie to prawie zawsze środek plamy albo puste tło, więc nie trzeba liczyć różnic.
    let [above32, here32] = [new Uint32Array(above.buffer), new Uint32Array(here.buffer)];
    const data32 = new Uint32Array(data.buffer, data.byteOffset, width * height);
    const differ = (a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, j: number): number => {
      const [alphaA, alphaB] = [a[i + 3]!, b[j + 3]!];
      if (!alphaA && !alphaB) return 0;
      return Math.abs(a[i]! - b[j]!) + Math.abs(a[i + 1]! - b[j + 1]!) + Math.abs(a[i + 2]! - b[j + 2]!) + Math.abs(alphaA - alphaB) * 2;
    };
    for (let y = 0; y < height; y++) {
      const from = y * row;
      const isLast = y === height - 1;
      for (let i = y && !isLast ? 4 : row; i < row - 4; i += 4) {
        if (here32[i >> 2] === above32[i >> 2] && here32[i >> 2] === data32[(from + row + i) >> 2]) continue;
        const down = from + row + i;
        // Większość pikseli leży w środku plamy i nic się w nich nie zmienia.
        const [up, low] = [differ(here, i, above, i), differ(here, i, data, down)];
        if (up <= EDGE && low <= EDGE) continue;
        const [left, right] = [differ(here, i, here, i - 4), differ(here, i, here, i + 4)];
        if (left <= EDGE && right <= EDGE) continue;
        let [r, g, b, a, parts] = [0, 0, 0, 0, 0];
        for (const [vertical, source, at] of [[up, above, i], [low, data, down]] as const) {
          if (vertical <= EDGE) continue;
          for (const [horizontal, side] of [[left, i - 4], [right, i + 4]] as const) {
            if (horizontal <= EDGE || differ(source, at, here, side) > EDGE) continue;
            const alpha = source[at + 3]!;
            r += source[at]! * alpha;
            g += source[at + 1]! * alpha;
            b += source[at + 2]! * alpha;
            a += alpha;
            parts++;
          }
        }
        // Gdy pasują wszystkie rogi, to pojedyncza kropka, a nie krawędź.
        if (!parts || parts > 2) continue;
        const own = here[i + 3]! * (4 - parts);
        const total = own + a;
        if (!total) continue;
        data[from + i] = (here[i]! * own + r) / total;
        data[from + i + 1] = (here[i + 1]! * own + g) / total;
        data[from + i + 2] = (here[i + 2]! * own + b) / total;
        data[from + i + 3] = total / 4;
      }
      [above, here] = [here, above];
      [above32, here32] = [here32, above32];
      if (!isLast) here.set(data.subarray(from + row, from + 2 * row));
      if (y % rowsAtOnce === rowsAtOnce - 1) yield y / height;
    }
  }

  /** To samo co smoothEdges, od razu dla całego obrazka. */
  smooth(): this {
    for (const _ of this.smoothEdges());
    return this;
  }

  /** Kontur jest półprzezroczysty, bo cały czarny wygląda jak w starych grach. */
  override finish(outline: Rgb, shadow: { x: number; y: number; alpha: number }, strength = 0.6): void {
    super.finish(outline, shadow, strength);
  }

  override addTo(scene: Phaser.Scene, name: string): void {
    super.addTo(scene, name);
    scene.textures.get(name).setFilter(LINEAR);
  }
}

/** Barwa z zapisu szesnastkowego jako tekst dla płótna przeglądarki. */
export const css = (color: number, alpha = 1): string => `rgba(${toRgb(color).join(',')},${alpha})`;
