import type * as Phaser from 'phaser';
import { keepOne, type Box } from '../boards';
import { PIXEL, type Picture as PixelPicture } from '../pixels';
import { clamp, noise, Picture, ramp, shade, smoothstep, toRgb, type Ramp } from '../race/paint';
import { COLORS } from '../theme';
import type { Block, Kind } from './rules';

export const BLOCKS_IMAGE = 'blocks';
const BACKDROP_IMAGE = 'blocks-backdrop';
const KINDS: Block[] = [...(Object.keys(COLORS.blocks) as Kind[]), 'stone'];
const STONE = ramp(0x07070e, 0x2a2a36, 0x62626e, 0x9c9ca8, 0xe8e8f0);
/** Tyle klatek ma znikający klocek. */
export const VANISH_FRAMES = 6;
/** Klatki jednego koloru: klocek, obrys i znikanie. */
const FRAMES_OF_KIND = 2 + VANISH_FRAMES;

export const blockFrame = (kind: Block) => KINDS.indexOf(kind) * FRAMES_OF_KIND;
export const outlineFrame = (kind: Block) => blockFrame(kind) + 1;
export const vanishFrame = (kind: Block, step: number) => blockFrame(kind) + 2 + step;

/** Rysuje klocki wszystkich kolorów. Bok klocka jest podany w pikselach ekranu. */
export function drawBlocks(scene: Phaser.Scene, side: number): void {
  if (scene.textures.exists(BLOCKS_IMAGE)) return;
  const sheet = new Picture(KINDS.length * FRAMES_OF_KIND * side, side);
  const add = (frame: number, paint: (picture: Picture) => void) => {
    const picture = new Picture(side, side);
    paint(picture);
    sheet.paste(picture.smooth(), frame * side, 0);
  };
  for (const kind of KINDS) {
    const colors = blockColors(kind);
    add(blockFrame(kind), (picture) => (kind === 'stone' ? paintStone(picture, side) : paintBlock(picture, 0, side, colors, side * 0.15)));
    add(outlineFrame(kind), (picture) => paintOutline(picture, side, colors));
    for (let step = 0; step < VANISH_FRAMES; step++) add(vanishFrame(kind, step), (picture) => paintVanishing(picture, side, colors, step));
  }
  sheet.addFramesTo(scene, BLOCKS_IMAGE, side);
}

export function blockColors(kind: Block): Ramp {
  if (kind === 'stone') return STONE;
  const base = COLORS.blocks[kind];
  return ramp(mix(base, 0x0a0420, 0.82), mix(base, 0x1a0838, 0.45), base, mix(base, 0xffffff, 0.45), 0xffffff);
}

/** Szlifowany kamień: cztery skośne brzegi, wypukły środek i odblask jak na szkle. */
export function paintBlock(sheet: PixelPicture, left: number, size: number, colors: Ramp, bevel = 5): void {
  const line = Math.max(1, Math.round(bevel / 5));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [right, bottom] = [size - 1 - x, size - 1 - y];
      const edge = Math.min(x, y, right, bottom);
      const cover = roundedCover(x, y, size, 0, line * 2.5);
      if (!cover) continue;
      let light: number;
      if (edge < line) light = 0.04;
      else if (edge < bevel) {
        const side = edge === y ? 0.86 : edge === x ? 0.68 : edge === right ? 0.3 : 0.17;
        // Cienka jasna krawędź na samym brzegu.
        light = side + (edge < 2 * line && side > 0.5 ? 0.12 : 0) - (x + y) / size / 14;
      } else {
        const u = (x + 0.5) / size - 0.5;
        const v = (y + 0.5) / size - 0.5;
        light = 0.62 - (u + v) * 0.34;
        if (edge < bevel + line) light += u + v > 0 ? 0.12 : -0.2;
        // Szkło: jaśniejsza górna część ucięta łukiem.
        else light += 0.14 * smoothstep(-0.015, 0.015, -0.04 - u * 0.25 + u * u * 0.9 - v);
        const glint = Math.hypot(u + 0.2, (v + 0.21) * 1.3);
        light += smoothstep(0, 1, 1 - glint / 0.12) * 0.7;
        light += clamp(1 - Math.hypot(u - 0.2, v - 0.2) / 0.16) * 0.16;
      }
      sheet.set(left + x, y, shade(colors, light), cover);
    }
  }
}

/** Chropowaty głaz z pęknięciem, żeby nie mylił się z klockami. */
function paintStone(picture: Picture, size: number): void {
  const height = (x: number, y: number) => noise(x / 11, y / 11) * 0.6 + noise(x / 4 + 40, y / 4) * 0.3 + noise(x / 1.7, y / 1.7 + 80) * 0.1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cover = roundedCover(x, y, size, 1, size * 0.2);
      if (!cover) continue;
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      const slope = height(x - 1, y - 1) - height(x + 1, y + 1);
      let light = 0.52 - ((x + y) / size - 1) * 0.2 - slope * 1.1 + (height(x, y) - 0.5) * 0.3;
      light -= smoothstep(0, 1, 1 - edge / (size * 0.13)) * (x + y > size ? 0.32 : -0.08);
      // Pęknięcie od góry w dół, z jasnym brzegiem.
      const crack = x - size * 0.56 - (noise(y / 7, 5) - 0.5) * size * 0.42;
      if (y < size * 0.72) light += Math.abs(crack) < 1.3 ? -0.4 : crack > 0 && crack < 3 ? 0.14 : 0;
      picture.set(x, y, shade(STONE, light), cover);
    }
  }
}

/** Ile piksela zakrywa kwadrat o zaokrąglonych rogach, odsunięty od brzegów o `inset`: od 0 do 1. */
function roundedCover(x: number, y: number, size: number, inset: number, radius: number): number {
  const half = size / 2 - inset - radius;
  const dx = Math.max(0, Math.abs(x + 0.5 - size / 2) - half);
  const dy = Math.max(0, Math.abs(y + 0.5 - size / 2) - half);
  return clamp(radius - Math.hypot(dx, dy) + 0.5);
}

/** Świecący obrys miejsca, w które klocek spadnie. */
function paintOutline(picture: Picture, size: number, colors: Ramp): void {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const outer = roundedCover(x, y, size, 2, 8);
      const inner = roundedCover(x, y, size, 5, 6);
      const depth = Math.min(x, y, size - 1 - x, size - 1 - y);
      const alpha = outer * (0.8 * (1 - inner) + inner * Math.max(0.1, 0.4 - depth * 0.02));
      if (alpha) picture.set(x, y, shade(colors, 0.7 - inner * 0.2), alpha);
    }
  }
}

/** Klocek błyska na biało, a potem kurczy się i gaśnie. */
function paintVanishing(picture: Picture, size: number, colors: Ramp, step: number): void {
  const part = step / VANISH_FRAMES;
  const inset = part ** 1.5 * size * 0.42;
  const radius = 5 + part * (size / 2 - inset - 5);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fromMiddle = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const cover = roundedCover(x, y, size, inset, radius);
      // Poświata, która zostaje wokół kurczącego się klocka.
      const alpha = Math.max(cover * (1 - part * 0.3), clamp(1 - fromMiddle) * part * 0.5);
      if (alpha) picture.set(x, y, shade(colors, 1.05 - part * 0.45 - fromMiddle * part * 0.4), alpha);
    }
  }
}

/** Mur za planszą. Maluje się od nowa tylko po zmianie rozmiaru ekranu. */
export function addWall(scene: Phaser.Scene, board: Box): void {
  const { width, height } = scene.scale;
  const name = keepOne(scene, BACKDROP_IMAGE, `${width}x${height}`);
  if (!scene.textures.exists(name)) {
    const picture = new Picture(Math.ceil(width / PIXEL), Math.ceil(height / PIXEL));
    paintWall(picture, board);
    picture.smooth().addTo(scene, name);
  }
  scene.add.image(0, 0, name).setOrigin(0).setScale(PIXEL);
}

const WALL = ramp(0x080616, 0x171038, 0x352468, 0x6a4aa8, 0xb090e0);
const WALL_DEEP = ramp(0x030d18, 0x08263a, 0x12505e, 0x2c8c90, 0x90dcd0);

/** Mur z wielkich kamiennych kostek, u góry fioletowy, a na dole morski. */
function paintWall(picture: Picture, board: Box): void {
  const { width, height } = picture;
  const tile = 64;
  const offsetX = Math.floor(width / 2) % tile;
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / tile);
    const down = y / height;
    for (let x = 0; x < width; x++) {
      const shifted = x - offsetX + tile * 100 + (row % 2) * (tile / 2);
      const [tx, ty] = [shifted % tile, y % tile];
      const column = Math.floor(shifted / tile);
      const edge = Math.min(tx, ty, tile - 1 - tx, tile - 1 - ty);
      const rough = noise(x / 9, y / 9) * 0.6 + noise(x / 2.5, y / 2.5) * 0.4;
      const slope = noise(x / 2.5 - 0.4, y / 2.5 - 0.4) - noise(x / 2.5, y / 2.5);
      let light = 0.27 + (noise(column * 3.3, row * 5.1) - 0.5) * 0.1 + (rough - 0.5) * 0.14 - slope * 0.12;
      if (edge < 1) light = 0.02;
      else if (edge < 4) light += edge === ty || edge === tx ? 0.16 : -0.15;
      // Ciepły blask zza planszy i ciemniejsze rogi ekranu.
      const middle = Math.abs(x * PIXEL - board.x - board.width / 2) / (width * PIXEL);
      light *= 1.12 - middle * 0.5 - Math.abs(down - 0.45) * 0.5;
      const deep = clamp(down * 1.5 - 0.25 + (noise(x / 60, y / 60) - 0.5) * 0.3);
      picture.put(x, y, shade(WALL, light));
      if (deep) picture.set(x, y, shade(WALL_DEEP, light), deep);
    }
  }
}

function mix(a: number, b: number, part: number): number {
  const [from, to] = [toRgb(a), toRgb(b)];
  const [red, green, blue] = from.map((value, i) => Math.round(value + (to[i]! - value) * part)) as [number, number, number];
  return (red << 16) | (green << 8) | blue;
}
