import type * as Phaser from 'phaser';
import { clamp, lightOn, noise, Picture, ramp, shade, smoothstep, toRgb, type Ramp, type Rgb } from '../race/paint';
import { BRICK, PADDLE, POWERS, type BrickKind, type Power } from './rules';

/** Rysunki cegieł, paletki i premii. Wszystko maluje się raz, przy pierwszym wejściu do gry. */

export const BRICKS_IMAGE = 'bricks';
export const PADDLE_IMAGE = 'bricks-paddle';
export const PADDLE_WIDE_IMAGE = 'bricks-paddle-wide';
export const CAPSULES_IMAGE = 'bricks-capsules';
export const SHARD_IMAGE = 'bricks-shard';
export const GLOW_IMAGE = 'bricks-glow';
/** Zapas na obrazku paletki dookoła niej samej. */
const PADDLE_ROOM = 8;
export const CAPSULE = { width: 92, height: 50 };

export const BRICK_COLORS: Record<BrickKind, number> = {
  r: 0xf03c50, o: 0xf88430, y: 0xf8c834, g: 0x54c848, t: 0x24c4c0, b: 0x4484f8, p: 0xa460ec, c: 0xe8e4f8, '=': 0xa8b4d0, '#': 0x5c6488, '*': 0xff5cb4,
};
const KINDS = Object.keys(BRICK_COLORS) as BrickKind[];

/** Klatka cegły. Ostatnia klatka to pęknięta twarda cegła. */
export const brickFrame = (kind: BrickKind, hits: number): number => (kind === '=' && hits < 2 ? KINDS.length : KINDS.indexOf(kind));
export const capsuleFrame = (power: Power): number => POWERS.indexOf(power);

const blend = (a: Rgb, b: Rgb, part: number): Rgb => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
const pack = ([r, g, b]: Rgb): number => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
const rampOf = (color: number): Ramp => {
  const base = toRgb(color);
  const to = (other: number, part: number) => pack(blend(base, toRgb(other), part));
  return ramp(to(0x0a0420, 0.82), to(0x1a0838, 0.45), color, to(0xffffff, 0.45), 0xffffff);
};
const STEEL = ramp(0x0c0c18, 0x34384e, 0x6c7490, 0xb4bcd4, 0xffffff);

export function drawBrickArt(scene: Phaser.Scene): void {
  if (scene.textures.exists(BRICKS_IMAGE)) return;
  const { width, height } = BRICK;
  const sheet = new Picture((KINDS.length + 1) * width, height);
  const add = (frame: number, kind: BrickKind, isCracked = false) => {
    const one = new Picture(width, height);
    paintBrick(one, kind, isCracked);
    sheet.copy(one, frame * width, 0);
  };
  KINDS.forEach((kind, i) => add(i, kind));
  add(KINDS.length, '=', true);
  sheet.addFramesTo(scene, BRICKS_IMAGE, width);
  paintPaddle(PADDLE.width).addTo(scene, PADDLE_IMAGE);
  paintPaddle(PADDLE.wide).addTo(scene, PADDLE_WIDE_IMAGE);
  drawCapsules(scene);
  paintShard().addTo(scene, SHARD_IMAGE);
  paintGlow().addTo(scene, GLOW_IMAGE);
}

/** Błyszcząca cegła ze ściętymi brzegami. Dookoła zostaje piksel przerwy, żeby sąsiednie się nie zlewały. */
export function paintBrick(picture: Picture, kind: BrickKind, isCracked = false, left = 0, top = 0, { width, height } = BRICK): void {
  const colors = kind === '#' ? STEEL : rampOf(BRICK_COLORS[kind]);
  const bevel = height * 0.17;
  const radius = height * 0.16;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [cx, cy] = [x + 0.5, y + 0.5];
      const dx = Math.max(0, Math.abs(cx - width / 2) - width / 2 + 1.5 + radius);
      const dy = Math.max(0, Math.abs(cy - height / 2) - height / 2 + 1.5 + radius);
      const cover = clamp(radius - Math.hypot(dx, dy) + 0.5);
      if (!cover) continue;
      const [u, v] = [cx / width, cy / height];
      const edges = [cy, cx, width - cx, height - cy] as const;
      const edge = Math.min(...edges) - 1.5;
      let light: number;
      if (edge < bevel) {
        const side = [0.88, 0.7, 0.3, 0.18][edges.indexOf(Math.min(...edges))]!;
        light = side - (u + v - 1) * 0.06 - (edge < 1.2 ? 0.16 : 0);
      } else {
        // Szkło: góra jaśniejsza, ucięta łukiem, a od spodu wraca trochę światła.
        light = 0.5 - (v - 0.5) * 0.24 - (u - 0.5) * 0.1 + 0.15 * smoothstep(-0.03, 0.03, 0.46 + (u - 0.5) ** 2 * 0.5 - v) + clamp(v - 0.7) * 0.5;
        light += smoothstep(0, 1, 1 - Math.hypot((u - 0.16) * 3, v - 0.3) / 0.16) * 0.5;
      }
      if (kind === '#' && edge >= bevel) {
        // Walcowana stal z ukośnymi pasami blasku i nitami w rogach.
        light = 0.42 + (noise(x / 30, y / 1.2) - 0.5) * 0.16 + 0.22 * smoothstep(0.75, 1, Math.sin((x + y) / 13)) - (v - 0.5) * 0.2;
        const [rx, ry] = [(Math.abs(cx - width / 2) - width * 0.36) / (height * 0.09), (cy - height / 2) / (height * 0.09)];
        const away = rx * rx + ry * ry;
        if (away < 1) light = 0.25 + 0.75 * lightOn(cx > width / 2 ? rx : -rx, ry, Math.sqrt(1 - away));
        else if (away < 2) light -= 0.25;
      }
      if (isCracked) {
        for (const [at, lean, seed] of [[0.42, 0.25, 3], [0.66, -0.3, 8]] as const) {
          const crack = cx - width * (at + (v - 0.5) * lean) - (noise(y / 6, seed) - 0.5) * 22;
          light += Math.abs(crack) < 1.5 ? -0.5 : crack > 0 && crack < 3.5 ? 0.22 : 0;
        }
      }
      let color = shade(colors, light);
      if (kind === '*') {
        // Świecący rdzeń bomby w środku cegły.
        const core = Math.hypot((cx - width / 2) / 1.5, cy - height / 2) / (height * 0.26);
        const ray = 0.5 + 0.5 * Math.cos(Math.atan2(cy - height / 2, (cx - width / 2) / 1.5) * 8);
        color = blend(color, toRgb(0xfff8d0), clamp(1.25 - core) + ray * clamp(1.9 - core) * 0.5);
      }
      picture.set(left + x, top + y, color, cover);
    }
  }
}

/** Podłużny walec z zaokrąglonymi końcami, oświetlony z lewej od góry. */
function paintCapsule(picture: Picture, left: number, top: number, width: number, height: number, colorsAt: (along: number) => Ramp, grooves: readonly number[] = []): void {
  const radius = height / 2;
  for (let y = Math.floor(top) - 1; y <= top + height; y++) {
    for (let x = Math.floor(left) - 1; x <= left + width; x++) {
      const along = x + 0.5 - left;
      const nearest = clamp(along, radius, width - radius);
      const [nx, ny] = [(along - nearest) / radius, (y + 0.5 - top - radius) / radius];
      const away = Math.hypot(nx, ny);
      const cover = clamp((1 - away) * radius + 0.5);
      if (!cover) continue;
      const light = lightOn(nx, ny, Math.sqrt(Math.max(0, 1 - away * away)));
      // Jasny pas odbicia od góry i słabszy od dołu, jak na chromie.
      let bright = 0.14 + light * 0.66 + 0.4 * smoothstep(0.16, 0, Math.abs(ny + 0.48)) + clamp(ny - 0.55) * 0.5 + 0.4 * light ** 24;
      for (const groove of grooves) bright += Math.abs(along - groove) < 1.6 ? -0.45 : along > groove && along - groove < 4 ? 0.2 : 0;
      picture.set(x, y, shade(colorsAt(along), bright), cover);
    }
  }
}

/** Chromowana paletka z turkusowymi końcami i fioletowym środkiem. */
export function paintPaddle(width: number, height = PADDLE.height): Picture {
  const picture = new Picture(width + 2 * PADDLE_ROOM, height + 2 * PADDLE_ROOM);
  const [teal, violet] = [rampOf(0x2cd4bc), rampOf(0x8c5cf0)];
  const [cap, middle] = [height * 1.05, width * 0.16];
  const colorsAt = (along: number) => (along < cap || along > width - cap ? teal : Math.abs(along - width / 2) < middle ? violet : STEEL);
  paintCapsule(picture, PADDLE_ROOM, PADDLE_ROOM, width, height, colorsAt, [cap, width - cap, width / 2 - middle, width / 2 + middle]);
  picture.finish(toRgb(0x07060e), { x: 4, y: 6, alpha: 0.35 });
  return picture;
}

const CAPSULE_COLORS: Record<Power, number> = { wide: 0x2cc8b4, balls: 0x4c84f8, slow: 0x54bc48, fire: 0xf87430, life: 0xf04878 };

/** Premie: kolorowe kapsułki z jasnym znakiem, więc nie trzeba ich tłumaczyć. */
function drawCapsules(scene: Phaser.Scene): void {
  const { width, height } = CAPSULE;
  const sheet = new Picture(width * POWERS.length, height);
  POWERS.forEach((power, i) => {
    const one = new Picture(width, height);
    const colors = rampOf(CAPSULE_COLORS[power]);
    paintCapsule(one, 4, 3, width - 10, height - 10, () => colors);
    one.finish(toRgb(0x07060e), { x: 3, y: 4, alpha: 0.35 });
    sheet.copy(one, i * width, 0);
  });
  sheet.addFramesTo(scene, CAPSULES_IMAGE, width);
  const canvas = scene.textures.get(CAPSULES_IMAGE) as Phaser.Textures.CanvasTexture;
  const { context } = canvas;
  Object.assign(context, { lineCap: 'round', lineJoin: 'round' });
  POWERS.forEach((power, i) => {
    context.save();
    context.translate(i * width + width / 2 - 1, height / 2 - 2);
    const sign = signOf(power);
    context.strokeStyle = 'rgba(10,6,30,0.75)';
    context.lineWidth = 9;
    context.stroke(sign);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 4;
    context.stroke(sign);
    if (power !== 'wide' && power !== 'slow') {
      context.fillStyle = '#ffffff';
      context.fill(sign);
    }
    context.restore();
  });
  canvas.refresh();
}

function signOf(power: Power): Path2D {
  switch (power) {
    case 'wide':
      return new Path2D('M-22 0H22M-14 -8L-22 0L-14 8M14 -8L22 0L14 8');
    case 'balls':
      return new Path2D('M-20 5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M-5 -6a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M10 5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0');
    case 'slow':
      // Zegar.
      return new Path2D('M-13 0a13 13 0 1 0 26 0a13 13 0 1 0 -26 0M0 -7V0L6 3');
    case 'fire':
      return new Path2D('M1 -14C3 -7 10 -4 9 4C8 10 4 13 0 13C-5 13 -9 9 -8 3C-7 0 -5 -1 -4 -4C-2 -2 -1 -2 0 -3C2 -6 1 -10 1 -14Z');
    case 'life':
      return new Path2D('M0 12C-5 7 -13 2 -13 -4C-13 -11 -4 -12 0 -5C4 -12 13 -11 13 -4C13 2 5 7 0 12Z');
  }
}

/** Jasny odłamek cegły. Kolor dostaje dopiero w grze. */
function paintShard(): Picture {
  const size = 22;
  const picture = new Picture(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [u, v] = [x - 10.5, y - 10.5];
      const cover = clamp(9 - Math.abs(u) - Math.abs(v) * 0.8);
      if (!cover) continue;
      const light = u + v < 0 ? 255 : 165;
      picture.set(x, y, [light, light, light], cover);
    }
  }
  return picture;
}

function paintGlow(): Picture {
  const size = 128;
  const picture = new Picture(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) picture.set(x, y, [255, 255, 255], smoothstep(1, 0, Math.hypot(x - 63.5, y - 63.5) / 64) ** 1.6);
  return picture;
}
