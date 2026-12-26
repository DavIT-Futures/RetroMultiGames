import type * as Phaser from 'phaser';
import { clamp, dither, lightOn, noise, Picture, PIXEL, ramp, shade, toRgb, type Ramp } from '../pixels';
import { COLORS } from '../theme';
import { COLUMNS, ROWS, type Kind } from './rules';

export const BLOCKS_IMAGE = 'blocks';
const BACKDROP_IMAGE = 'blocks-backdrop';
const KINDS = Object.keys(COLORS.blocks) as Kind[];
/** Tyle klatek ma znikający klocek. */
export const VANISH_FRAMES = 6;
/** Klatki jednego koloru: klocek, obrys i znikanie. */
const FRAMES_OF_KIND = 2 + VANISH_FRAMES;

export const blockFrame = (kind: Kind) => KINDS.indexOf(kind) * FRAMES_OF_KIND;
export const outlineFrame = (kind: Kind) => blockFrame(kind) + 1;
export const vanishFrame = (kind: Kind, step: number) => blockFrame(kind) + 2 + step;

/** Rysuje klocki wszystkich kolorów. Bok klocka jest podany w pikselach ekranu. */
export function drawBlocks(scene: Phaser.Scene, side: number): void {
  if (scene.textures.exists(BLOCKS_IMAGE)) return;
  const size = side / PIXEL;
  const sheet = new Picture(KINDS.length * FRAMES_OF_KIND * size, size);
  for (const kind of KINDS) {
    const colors = blockColors(kind);
    paintBlock(sheet, blockFrame(kind) * size, size, colors);
    paintOutline(sheet, outlineFrame(kind) * size, size, colors);
    for (let step = 0; step < VANISH_FRAMES; step++) paintVanishing(sheet, vanishFrame(kind, step) * size, size, colors, step);
  }
  sheet.enlarged().addFramesTo(scene, BLOCKS_IMAGE, side);
}

export function blockColors(kind: Kind): Ramp {
  const base = COLORS.blocks[kind];
  return ramp(mix(base, 0x0a0420, 0.82), mix(base, 0x1a0838, 0.45), base, mix(base, 0xffffff, 0.45), 0xffffff);
}

/** Szlifowany kamień: cztery skośne brzegi, wypukły środek i odblask jak na szkle. */
export function paintBlock(sheet: Picture, left: number, size: number, colors: Ramp, bevel = 5): void {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [right, bottom] = [size - 1 - x, size - 1 - y];
      const edge = Math.min(x, y, right, bottom);
      const isCorner = (x === 0 || right === 0) && (y === 0 || bottom === 0);
      if (isCorner) continue;
      let light: number;
      if (edge === 0) light = 0.02;
      else if (edge < bevel) {
        const side = edge === y ? 0.86 : edge === x ? 0.68 : edge === right ? 0.3 : 0.17;
        // Cienka jasna krawędź na samym brzegu.
        light = side + (edge === 1 && side > 0.5 ? 0.12 : 0) - (x + y) / size / 14;
      } else {
        const u = (x + 0.5) / size - 0.5;
        const v = (y + 0.5) / size - 0.5;
        light = 0.62 - (u + v) * 0.34;
        if (edge === bevel) light += u + v > 0 ? 0.12 : -0.2;
        // Szkło: jaśniejsza górna część ucięta łukiem.
        else if (v < -0.04 - u * 0.25 + u * u * 0.9 && edge > bevel + 1) light += 0.14;
        const glint = Math.hypot(u + 0.2, (v + 0.21) * 1.3);
        light += clamp(1 - glint / 0.1) * 0.7;
        light += clamp(1 - Math.hypot(u - 0.2, v - 0.2) / 0.16) * 0.16;
      }
      sheet.set(left + x, y, shade(colors, light, x, y));
    }
  }
}

/** Świecący obrys miejsca, w które klocek spadnie. */
function paintOutline(sheet: Picture, left: number, size: number, colors: Ramp): void {
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      const alpha = edge === 1 ? 0.75 : edge === 2 ? 0.4 : Math.max(0.1, 0.24 - edge * 0.02);
      sheet.set(left + x, y, shade(colors, edge === 1 ? 0.7 : 0.5, x, y), alpha);
    }
  }
}

/** Klocek błyska na biało, a potem rozsypuje się na piksele. */
function paintVanishing(sheet: Picture, left: number, size: number, colors: Ramp, step: number): void {
  const part = step / VANISH_FRAMES;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fromMiddle = Math.max(Math.abs(x + 0.5 - size / 2), Math.abs(y + 0.5 - size / 2)) / (size / 2);
      if (dither(x >> 1, y >> 1) * 0.6 + (1 - fromMiddle) * 0.4 < part) continue;
      sheet.set(left + x, y, shade(colors, 1.05 - part * 0.6 - fromMiddle * part * 0.4, x, y));
    }
  }
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Tło ekranu, plansza i okienka obok niej. Wymiary są w pikselach ekranu. Maluje się od nowa tylko po zmianie rozmiaru. */
export function addBackdrop(scene: Phaser.Scene, board: Box, windows: Box[]): void {
  const { width, height } = scene.scale;
  const name = `${BACKDROP_IMAGE}-${width}x${height}`;
  if (!scene.textures.exists(name)) {
    const old = scene.textures.getTextureKeys().find((key) => key.startsWith(BACKDROP_IMAGE));
    if (old) scene.textures.remove(old);
    const picture = new Picture(Math.ceil(width / PIXEL), Math.ceil(height / PIXEL));
    paintWall(picture, board);
    paintWell(picture, board);
    for (const box of windows) paintWindow(picture, box);
    picture.addTo(scene, name);
  }
  scene.add.image(0, 0, name).setOrigin(0).setScale(PIXEL);
}

const WALL = ramp(0x080616, 0x171038, 0x352468, 0x6a4aa8, 0xb090e0);
const WALL_DEEP = ramp(0x030d18, 0x08263a, 0x12505e, 0x2c8c90, 0x90dcd0);
const METAL = ramp(0x14121e, 0x3e3c54, 0x7c7c9c, 0xbcc0da, 0xffffff);
const WELL = ramp(0x03030c, 0x0a0a20, 0x16183c, 0x2a3066, 0x4c5aa0);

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
      const colors = down * 1.5 - 0.25 + (noise(x / 60, y / 60) - 0.5) * 0.3 > dither(x, y) ? WALL_DEEP : WALL;
      picture.set(x, y, shade(colors, light, x, y));
    }
  }
}

/** Wnętrze planszy: ciemne pola z ledwo widocznymi brzegami i metalowa rama. */
function paintWell(picture: Picture, board: Box): void {
  const { x: left, y: top, width, height } = inPixels(board);
  paintFrame(picture, left, top, width, height, 6);
  const cellWidth = width / COLUMNS;
  const cellHeight = height / ROWS;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [cx, cy] = [x % cellWidth, y % cellHeight];
      let light = 0.1 + (y / height) * 0.26 + ((Math.floor(x / cellWidth) + Math.floor(y / cellHeight)) % 2) * 0.035;
      if (cx === 0 || cy === 0) light -= 0.1;
      else if (cx === cellWidth - 1 || cy === cellHeight - 1) light += 0.09;
      // Rama rzuca cień do środka.
      light -= Math.max(0, 1 - Math.min(x, y) / 9) * 0.2;
      picture.set(left + x, top + y, shade(WELL, light, x, y));
    }
  }
}

function paintWindow(picture: Picture, box: Box): void {
  const { x: left, y: top, width, height } = inPixels(box);
  paintFrame(picture, left, top, width, height, 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const light = 0.12 + (y / height) * 0.24 - Math.max(0, 1 - Math.min(x, y) / 5) * 0.12;
      picture.set(left + x, top + y, shade(WELL, light, x, y));
    }
  }
}

/** Zaokrąglona metalowa rama z cieniem, a przy grubszej także z nitami w rogach. */
function paintFrame(picture: Picture, left: number, top: number, width: number, height: number, border: number): void {
  picture.fill(left - border + 5, top - border + 6, width + 2 * border, height + 2 * border, [0, 0, 0], 0.45);
  for (let y = -border; y < height + border; y++) {
    for (let x = -border; x < width + border; x++) {
      const sides = [-x, -y, x - width + 1, y - height + 1];
      const out = Math.max(...sides);
      if (out <= 0) continue;
      // Przekrój ramy jest wałkiem, więc światło zmienia się w poprzek.
      const across = ((out - 0.5) / border) * 2 - 1;
      const side = sides.indexOf(out);
      const normal = [[-across, 0], [0, -across], [across, 0], [0, across]][side] as [number, number];
      const light = lightOn(normal[0], normal[1], Math.sqrt(1 - across * across));
      const isEdge = out === border;
      picture.set(left + x, top + y, isEdge ? toRgb(0x07060e) : shade(METAL, light * 0.95, x, y));
    }
  }
}

function inPixels({ x, y, width, height }: Box): Box {
  return { x: x / PIXEL, y: y / PIXEL, width: width / PIXEL, height: height / PIXEL };
}

function mix(a: number, b: number, part: number): number {
  const [from, to] = [toRgb(a), toRgb(b)];
  const [red, green, blue] = from.map((value, i) => Math.round(value + (to[i]! - value) * part)) as [number, number, number];
  return (red << 16) | (green << 8) | blue;
}
