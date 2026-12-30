import type * as Phaser from 'phaser';
import * as pixels from './pixels';
import { clamp, lightOn, noise, PIXEL, ramp, toRgb } from './pixels';
import * as smooth from './race/paint';

/** Rysunek ma 48 na 60 jednostek, tak jak mascot.svg. */
const WIDTH = 48;
const HEIGHT = 60;

const RED = ramp(0x3a0716, 0x8f1420, 0xd8321f, 0xff6a42, 0xffd9c0);
const STEEL = ramp(0x23222c, 0x6d6a78, 0xb9b6c0, 0xffffff);
const PLASTIC = ramp(0x0b0a10, 0x24222b, 0x4a4754, 0x8a8696);
const WOOD = ramp(0x2c130b, 0x6b3a1e, 0x9a5a2e, 0xc98a4e);
const CREAM = ramp(0x8d8375, 0xd9ccb0, 0xfff6de);
const AMBER = ramp(0x8a4a00, 0xffb000, 0xfff0b0);
const GLINT = ramp(0x1f7a86, 0x8ff0dc, 0xffffff);
const TEAL = ramp(0x1c5a58, 0x5cc4b4, 0xd8fff4);
const INK = toRgb(0x0a0807);

/** Joystick w okularach w wysokiej rozdzielczości, o szerokości podanej w pikselach ekranu. */
export function addJoystick(scene: Phaser.Scene, x: number, y: number, width: number): Phaser.GameObjects.Image {
  const name = `joystick-${width}`;
  if (!scene.textures.exists(name)) paint(Math.round(width / PIXEL), pixels).addTo(scene, name);
  return scene.add.image(x, y, name).setScale(PIXEL);
}

/** Ten sam joystick bez widocznych pikseli. */
export function addSmoothJoystick(scene: Phaser.Scene, x: number, y: number, width: number): Phaser.GameObjects.Image {
  const name = `joystick-smooth-${width}`;
  if (!scene.textures.exists(name)) {
    const picture = new smooth.Picture(width, Math.round((width / WIDTH) * HEIGHT));
    paint(width, smooth, picture);
    picture.smooth().addTo(scene, name);
  }
  return scene.add.image(x, y, name);
}

/** Narzędzia do malowania: z pixels.ts wychodzą ostre piksele, a z paint.ts gładkie barwy. */
type Tools = Pick<typeof pixels, 'shade' | 'drawBalls'>;

function paint(width: number, { shade, drawBalls }: Tools, picture = new pixels.Picture(width, Math.round((width / WIDTH) * HEIGHT))): pixels.Picture {
  const unit = width / WIDTH;
  /** Maluje prostokąt podany w jednostkach. Punkt w środku ma współrzędne od 0 do 1. */
  const box = (x: number, y: number, w: number, h: number, color: (u: number, v: number, px: number, py: number) => void) => {
    const [left, right, top, bottom] = [x, x + w, y, y + h].map((value) => Math.round(value * unit)) as [number, number, number, number];
    for (let py = top; py < bottom; py++) {
      for (let px = left; px < right; px++) color((px - left + 0.5) / (right - left), (py - top + 0.5) / (bottom - top), px, py);
    }
  };

  // Drążek jest walcem, więc światło układa się w pionowe pasy.
  box(21.5, 27, 5, 16, (u, v, px, py) => {
    const side = u * 2 - 1;
    const light = lightOn(side, -0.2, Math.sqrt(1 - side * side)) * 1.05 - (v < 0.2 ? 0.35 : 0);
    picture.set(px, py, shade(STEEL, light, px, py));
  });
  // Gumowy kołnierz u nasady drążka.
  const collar = { x: 24 * unit, y: 43.5 * unit };
  drawBalls(picture, [
    { ...collar, rx: 8 * unit, ry: 3.4 * unit, colors: PLASTIC, shine: 0.4 },
    { x: collar.x, y: collar.y - 1.6 * unit, z: 3 * unit, rx: 5 * unit, ry: 2.2 * unit, colors: PLASTIC, shine: 0.4 },
  ], 0, 0);
  // Przyciski, płyta i drewniany przód.
  const button = (x: number, colors: typeof AMBER) =>
    box(x, 43.7, 6.5, 2.6, (u, v, px, py) => picture.set(px, py, shade(colors, 1 - v * 0.9 - u * 0.15, px, py)));
  button(5, AMBER);
  button(36.5, TEAL);
  box(12, 44, 24, 2.3, (u, v, px, py) => picture.set(px, py, shade(PLASTIC, 0.75 - v * 0.6 - u * 0.2, px, py)));
  box(2.5, 46, 43, 2.6, (u, v, px, py) => picture.set(px, py, shade(CREAM, 1 - v * 0.55 - u * 0.35, px, py)));
  box(2.5, 48.6, 43, 8.4, (u, v, px, py) => {
    const rings = Math.sin((v * 7 + noise(u * 7, v * 3) * 3.2) * 3.1) * 0.13;
    const groove = Math.abs(v - 0.5) < 0.06 ? -0.3 : 0;
    const edge = v < 0.08 ? 0.2 : v > 0.9 ? -0.25 : 0;
    picture.set(px, py, shade(WOOD, 0.62 - u * 0.2 - v * 0.15 + rings + groove + edge, px, py));
  });
  for (const x of [6, 36.5]) box(x, 57, 5.5, 1.6, (_, v, px, py) => picture.set(px, py, shade(PLASTIC, 0.35 - v * 0.3, px, py)));

  // Czerwona gałka.
  drawBalls(picture, [{ x: 24 * unit, y: 15 * unit, rx: 13 * unit, ry: 13 * unit, colors: RED, shine: 0.75 }], 0, 0);
  // Odbite światło od spodu gałki oddziela ją od tła.
  box(11, 2, 26, 26, (u, v, px, py) => {
    const [x, y] = [u * 2 - 1, v * 2 - 1];
    const distance = Math.hypot(x, y);
    if (distance < 0.98 && distance > 0.86 && x + y > 0.75) picture.set(px, py, toRgb(0xe0573c), 0.45);
  });
  // Okulary: dwa szkła z ukośnym odblaskiem, mostek i oprawka.
  box(11, 11, 26, 1.4, (_, v, px, py) => picture.set(px, py, shade(PLASTIC, 0.6 - v * 0.5, px, py)));
  for (const left of [12, 25]) {
    box(left, 11.6, 11, 7.6, (u, v, px, py) => {
      const corner = Math.max(0, Math.abs(u - 0.5) - 0.3) / 0.2;
      if (v > 0.62 && corner ** 2 + ((v - 0.62) / 0.38) ** 2 > 1) return;
      const streak = u * 11 + v * 7.6;
      const isStreak = (streak > 6 && streak < 8.2) || (streak > 9.2 && streak < 10);
      if (isStreak && v > 0.12 && v < 0.88) picture.set(px, py, shade(GLINT, 0.85 - v * 0.6, px, py));
      else picture.set(px, py, shade(PLASTIC, clamp(0.42 - v * 0.5), px, py));
    });
  }
  // Zawadiacki uśmiech, wyżej z prawej strony.
  for (let step = 0; step <= 60; step++) {
    const t = step / 60;
    const x = (19.5 + t * 10) * unit;
    const y = (22 + Math.sin(t * Math.PI * 0.8) * 1.7 - t * t * 2.4) * unit;
    const thickness = Math.max(1, Math.round(unit * 0.7));
    picture.fill(Math.round(x), Math.round(y), thickness, thickness, INK);
    picture.fill(Math.round(x), Math.round(y) + thickness, thickness, 1, toRgb(0xff8a62), 0.5);
  }
  picture.finish(INK, { x: 2, y: 2, alpha: 0.35 });
  return picture;
}
