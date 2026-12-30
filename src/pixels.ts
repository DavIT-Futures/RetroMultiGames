import type * as Phaser from 'phaser';

/**
 * Malowanie grafiki w stylu Amigi 1200: małe piksele, płynne przejścia barw z rastrem i światło z lewej od góry.
 * Obrazki powstają przy starcie gry, więc nie ma żadnych plików do pobrania.
 */

/** Filtry obrazków z Phasera. Same liczby, bo malowanie działa też w tle, gdzie Phasera nie ma. */
export const LINEAR = 0;
export const NEAREST = 1;

/** Bok jednego piksela rysunku na ekranie. */
export const PIXEL = 2;

export type Rgb = readonly [number, number, number];
/** Odcienie jednej barwy, od cienia do blasku. */
export type Ramp = readonly Rgb[];

const RAMP_STEPS = 20;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => (step + 0.5) / 16);

/** Kierunek do światła: x w prawo, y w dół, z do patrzącego. */
const LIGHT = [-0.48, -0.6, 0.64] as const;

export function toRgb(color: number): Rgb {
  return [(color >> 16) & 255, (color >> 8) & 255, color & 255];
}

/** Rozkłada barwy równo na wszystkie odcienie. */
export function ramp(...colors: number[]): Ramp {
  const stops = colors.map(toRgb);
  return Array.from({ length: RAMP_STEPS }, (_, i) => {
    const place = (i / (RAMP_STEPS - 1)) * (stops.length - 1);
    const from = Math.min(Math.floor(place), stops.length - 2);
    return blend(stops[from]!, stops[from + 1]!, place - from);
  });
}

/** Odcień o jasności od 0 do 1. Raster miesza sąsiednie odcienie, więc przejścia są gładkie. */
export function shade(colors: Ramp, light: number, x: number, y: number): Rgb {
  const step = Math.floor(light * (colors.length - 1) + dither(x, y));
  return colors[Math.max(0, Math.min(colors.length - 1, step))]!;
}

/** Próg rastra w danym pikselu, od 0 do 1. */
export function dither(x: number, y: number): number {
  return BAYER[(y & 3) * 4 + (x & 3)]!;
}

function blend(a: Rgb, b: Rgb, part: number): Rgb {
  return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Stała liczba losowa od 0 do 1 dla danego punktu. */
export function random(x: number, y: number): number {
  let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** Łagodny szum o wartościach od 0 do 1. */
export function noise(x: number, y: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const u = smoothstep(0, 1, x - left);
  const v = smoothstep(0, 1, y - top);
  const upper = random(left, top) * (1 - u) + random(left + 1, top) * u;
  const lower = random(left, top + 1) * (1 - u) + random(left + 1, top + 1) * u;
  return upper * (1 - v) + lower * v;
}

/** Jasność powierzchni zwróconej w danym kierunku. */
export function lightOn(x: number, y: number, z: number): number {
  // Math.hypot jest tu za wolny, bo ta funkcja działa dla każdego piksela auta.
  const length = Math.sqrt(x * x + y * y + z * z) || 1;
  return clamp((x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]) / length);
}

/** Obrazek malowany piksel po pikselu. */
export class Picture {
  readonly image: ImageData;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.image = new ImageData(width, height);
  }

  /** Kładzie kolor. Przy kryciu mniejszym od 1 miesza go z tym, co już jest. */
  set(x: number, y: number, color: Rgb, alpha = 1): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const { data } = this.image;
    const i = (y * this.width + x) * 4;
    const below = data[i + 3]! / 255;
    const total = alpha + below * (1 - alpha);
    if (!total) return;
    for (let c = 0; c < 3; c++) data[i + c] = (color[c]! * alpha + data[i + c]! * below * (1 - alpha)) / total;
    data[i + 3] = total * 255;
  }

  /** Kładzie kryjący kolor bez sprawdzania brzegów i mieszania, czyli dużo szybciej niż set. */
  put(x: number, y: number, color: Rgb): void {
    const { data } = this.image;
    const i = (y * this.width + x) * 4;
    data[i] = color[0];
    data[i + 1] = color[1];
    data[i + 2] = color[2];
    data[i + 3] = 255;
  }

  /** Przyciemnia jeden rząd: `light` od 0 do 1 mówi, ile dociera tu ciepłego światła lamp. Barwy z `glowing` zostają bez zmian. */
  darken(row: number, shade: Rgb, light: (x: number) => number, glowing: ReadonlySet<number>): void {
    const { data } = this.image;
    for (let x = 0, i = row * this.width * 4; x < this.width; x++, i += 4) {
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      // Świecące barwy są jasne, więc ciemnych nie trzeba szukać w zbiorze.
      if ((r > 200 || g > 200 || b > 200) && glowing.has((r << 16) | (g << 8) | b)) continue;
      const lamp = light(x);
      const rest = 1 - lamp;
      data[i] = r * (shade[0] * rest + 1.04 * lamp);
      data[i + 1] = g * (shade[1] * rest + 0.94 * lamp);
      data[i + 2] = b * (shade[2] * rest + 0.72 * lamp);
    }
  }

  clear(): void {
    this.image.data.fill(0);
  }

  get(x: number, y: number): Rgb {
    const i = (y * this.width + x) * 4;
    const { data } = this.image;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  }

  erase(x: number, y: number): void {
    this.image.data[(y * this.width + x) * 4 + 3] = 0;
  }

  isEmpty(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return true;
    return this.image.data[(y * this.width + x) * 4 + 3] === 0;
  }

  fill(x: number, y: number, width: number, height: number, color: Rgb, alpha = 1): void {
    for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) this.set(column, row, color, alpha);
  }

  /** Ciemny kontur, a pod nim cień rzucony w prawo i w dół. */
  finish(outline: Rgb, shadow: { x: number; y: number; alpha: number }, strength = 1): void {
    const { data } = this.image;
    const solid = new Uint8Array(this.width * this.height);
    for (let i = 0; i < solid.length; i++) solid[i] = data[i * 4 + 3]! > 0 ? 1 : 0;
    const isSolid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < this.width && y < this.height && solid[y * this.width + x] === 1;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (isSolid(x, y)) continue;
        if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) this.set(x, y, outline, strength);
        else if (shadow.alpha && isSolid(x - shadow.x, y - shadow.y)) this.set(x, y, [0, 0, 0], shadow.alpha);
      }
    }
  }

  /** Wstawia obrazek do Phasera, zastępując poprzedni o tej nazwie. */
  addTo(scene: Phaser.Scene, name: string): void {
    if (scene.textures.exists(name)) scene.textures.remove(name);
    const canvas = scene.textures.createCanvas(name, this.width, this.height)!;
    canvas.context.putImageData(this.image, 0, 0);
    canvas.refresh();
    // Bez wygładzania piksele zostają ostre po powiększeniu.
    canvas.setFilter(NEAREST);
  }

  /** Podmienia zawartość obrazka tego samego rozmiaru, na przykład w animacji. */
  replace(scene: Phaser.Scene, name: string): void {
    const canvas = scene.textures.get(name) as Phaser.Textures.CanvasTexture;
    canvas.context.putImageData(this.image, 0, 0);
    canvas.refresh();
  }

  /** Dzieli wstawiony obrazek na klatki o podanej szerokości, od lewej, ponumerowane od zera. */
  addFramesTo(scene: Phaser.Scene, name: string, frameWidth: number): void {
    this.addTo(scene, name);
    const texture = scene.textures.get(name);
    for (let i = 0; i * frameWidth < this.width; i++) texture.add(i, 0, i * frameWidth, 0, frameWidth, this.height);
  }

  /** Przenosi cały obrazek bez mieszania barw. Musi się tu zmieścić. */
  copy(other: Picture, left: number, top: number): void {
    const { width, height } = other;
    for (let y = 0; y < height; y++) this.image.data.set(other.image.data.subarray(y * width * 4, (y + 1) * width * 4), ((top + y) * this.width + left) * 4);
  }

  paste(other: Picture, left: number, top: number): void {
    const { data } = other.image;
    for (let y = 0; y < other.height; y++) {
      for (let x = 0; x < other.width; x++) {
        const i = (y * other.width + x) * 4;
        if (data[i + 3]) this.set(left + x, top + y, [data[i]!, data[i + 1]!, data[i + 2]!], data[i + 3]! / 255);
      }
    }
  }
}

/** Bryła z elipsoid: środek, promienie i barwa. Oś z wychodzi z ekranu. */
export interface Ball {
  x: number;
  y: number;
  z?: number;
  rx: number;
  ry: number;
  rz?: number;
  colors: Ramp;
  /** Futro: drobne pasma cieni o podanej sile. */
  fur?: number;
  shine?: number;
}

/**
 * Rysuje elipsoidy oświetlone z lewej od góry. W każdym pikselu widać tę, która jest najwyżej.
 * Obrót o ćwiartki zmienia tylko kształt, a światło zostaje na miejscu.
 */
export function drawBalls(picture: Picture, balls: Ball[], centerX: number, centerY: number, quarters = 0, paint = shade): void {
  const cos = [1, 0, -1, 0][quarters]!;
  const sin = [0, 1, 0, -1][quarters]!;
  const { width, height } = picture;
  // Każda bryła sprawdza tylko piksele w swoim prostokącie, a wygrywa najwyższa.
  const tops = new Float64Array(width * height).fill(-Infinity);
  const owners = new Int16Array(width * height).fill(-1);
  balls.forEach((ball, index) => {
    const middleX = centerX + ball.x * cos - ball.y * sin;
    const middleY = centerY + ball.x * sin + ball.y * cos;
    const [halfX, halfY] = cos ? [ball.rx, ball.ry] : [ball.ry, ball.rx];
    const rz = ball.rz ?? Math.min(ball.rx, ball.ry);
    const [right, bottom] = [Math.min(width, Math.ceil(middleX + halfX)), Math.min(height, Math.ceil(middleY + halfY))];
    for (let py = Math.max(0, Math.floor(middleY - halfY)); py < bottom; py++) {
      for (let px = Math.max(0, Math.floor(middleX - halfX)); px < right; px++) {
        const inside = 1 - ((px + 0.5 - middleX) / halfX) ** 2 - ((py + 0.5 - middleY) / halfY) ** 2;
        if (inside <= 0) continue;
        const z = (ball.z ?? 0) + rz * Math.sqrt(inside);
        const i = py * width + px;
        if (z > tops[i]!) [tops[i], owners[i]] = [z, index];
      }
    }
  });
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const found = balls[owners[py * width + px]!];
      if (!found) continue;
      const top = tops[py * width + px]!;
      const sx = px + 0.5 - centerX;
      const sy = py + 0.5 - centerY;
      const x = sx * cos + sy * sin;
      const y = sy * cos - sx * sin;
      const rz = found.rz ?? Math.min(found.rx, found.ry);
      const nx = (x - found.x) / found.rx ** 2;
      const ny = (y - found.y) / found.ry ** 2;
      const nz = (top - (found.z ?? 0)) / rz ** 2;
      let light = lightOn(nx * cos - ny * sin, nx * sin + ny * cos, nz);
      const glint = (found.shine ?? 0) * light ** 14;
      light = 0.12 + light * 0.72 + glint;
      if (found.fur) light += (noise(x * 1.1 + 50, y * 0.45 + 50) - 0.5) * found.fur;
      picture.set(px, py, paint(found.colors, light, px, py));
    }
  }
}
