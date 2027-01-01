import type * as Phaser from 'phaser';
import { clamp, lightOn, Picture, ramp, shade, smoothstep, type Ramp } from '../race/paint';
import { isKing, type Piece } from './rules';

const PLAYER = ramp(0x4a0a1c, 0xb01c2c, 0xf0452f, 0xff9a70, 0xffffff);
const COMPUTER = ramp(0x063440, 0x1c808a, 0x5cc4b4, 0xb0f4e4, 0xffffff);
const GOLD = ramp(0x5a2c08, 0xc07818, 0xffc83c, 0xfff0a0, 0xffffff);

/** Wysokość krążka w odległości od środka (od 0 do 1): zaokrąglony brzeg i dwa rowki. */
function heightAt(distance: number): number {
  const rim = Math.sqrt(Math.max(0, 1 - clamp((distance - 0.84) / 0.16) ** 2)) * 0.16;
  const groove = (at: number) => Math.exp(-(((distance - at) / 0.035) ** 2)) * 0.035;
  const dish = smoothstep(0.66, 0.56, distance) * 0.05;
  return rim - groove(0.78) - dish;
}

/** Korona w układzie od -1 do 1: podstawa i trzy zęby z kulkami. */
function isCrown(x: number, y: number): boolean {
  if (Math.abs(x) <= 0.72 && y >= 0.42 && y <= 0.66) return true;
  const teeth = [[-0.82, -0.3], [0, -0.58], [0.82, -0.3]] as const;
  if (teeth.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 0.15)) return true;
  if (y > 0.34 || Math.abs(x) > 0.72 + (0.34 - y) * 0.16) return false;
  // Górna krawędź to łamana między zębami i dołkami.
  const points = [[-0.82, -0.3], [-0.36, 0.06], [0, -0.58], [0.36, 0.06], [0.82, -0.3]] as const;
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1]!, points[i]!];
    if (x >= ax && x <= bx) return y >= ay + ((x - ax) / (bx - ax)) * (by - ay);
  }
  return false;
}

/** Krążek widziany z góry, trochę od przodu, więc pod spodem widać jego bok. Damka ma dwa krążki i złotą koronę. */
export function paintPiece(size: number, colors: Ramp, king: boolean): Picture {
  const picture = new Picture(size, size);
  const radius = size * 0.385;
  const thick = size * 0.075;
  const layers = king ? 2 : 1;
  const middle = size / 2;
  const bottom = size * 0.49 + (layers - 1) * thick * 0.5;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const [x, y] = [px + 0.5 - middle, py + 0.5 - bottom];
      const shadow = clamp((radius + 5 - Math.hypot(x - size * 0.05, y - thick - size * 0.04)) / 11) * 0.5;
      if (shadow) picture.set(px, py, [0, 0, 0], shadow);
      for (let layer = 0; layer < layers; layer++) {
        const top = y + layer * thick * 1.15;
        // Bok to ten sam krążek przesunięty w dół.
        const along = clamp(top, 0, thick);
        const side = clamp(radius - Math.hypot(x, top - along) + 0.5);
        if (!side) continue;
        const turn = x / radius;
        picture.set(px, py, shade(colors, 0.3 - turn * 0.16 - (Math.floor((Math.asin(clamp(turn, -1, 1)) * 14) % 2) ? 0.07 : 0)), side);
        const distance = Math.hypot(x, top) / radius;
        const cover = clamp((1 - distance) * radius + 0.5);
        if (!cover) continue;
        const slope = ((heightAt(distance + 0.01) - heightAt(distance - 0.01)) / 0.02) * 1.1;
        const long = Math.hypot(1, slope);
        const [nx, ny] = distance ? [x / radius / distance, top / radius / distance] : [0, 0];
        const light = lightOn((-slope * nx) / long, (-slope * ny) / long, 1 / long);
        picture.set(px, py, shade(colors, 0.1 + light * 0.56 + light ** 14 * 0.25 - (top / radius) * 0.05), cover);
      }
    }
  }
  if (king) paintCrown(picture, middle, bottom - thick * 1.15, radius * 0.52);
  return picture;
}

function paintCrown(picture: Picture, centerX: number, centerY: number, scale: number): void {
  const SAMPLES = [-0.33, 0, 0.33];
  const coverAt = (x: number, y: number) => {
    let hits = 0;
    for (const dx of SAMPLES) for (const dy of SAMPLES) if (isCrown((x + dx - centerX) / scale, (y + dy - centerY) / scale)) hits++;
    return hits / 9;
  };
  for (let py = Math.floor(centerY - scale); py < centerY + scale; py++) {
    for (let px = Math.floor(centerX - scale * 1.1); px < centerX + scale * 1.1; px++) {
      const [x, y] = [px + 0.5, py + 0.5];
      const drop = coverAt(x - 2, y - 3);
      if (drop) picture.set(px, py, [0, 0, 0], drop * 0.45);
      const cover = coverAt(x, y);
      if (!cover) continue;
      // Brzeg od strony światła jest jaśniejszy, a przeciwny ciemniejszy.
      const edge = coverAt(x + 2, y + 2) - coverAt(x - 2, y - 2);
      picture.set(px, py, shade(GOLD, 0.56 - ((y - centerY) / scale) * 0.14 + edge * 0.34), cover);
    }
  }
}

/** Obrazek jest większy od krążka, bo mieści też cień i koronę. */
export function pieceTexture(scene: Phaser.Scene, piece: Piece, size: number): string {
  const name = `checker-${piece}-${size}`;
  if (!scene.textures.exists(name)) paintPiece(size, piece > 0 ? PLAYER : COMPUTER, isKing(piece)).smooth().addTo(scene, name);
  return name;
}
