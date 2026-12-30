import type * as Phaser from 'phaser';
import { METAL } from './boards';
import { clamp, lightOn, Picture, ramp, shade, type Ramp } from './race/paint';
import type { Mark } from './ticTacToe/rules';

const COLORS: Record<Mark, Ramp> = {
  X: ramp(0x4a0a1c, 0xb01c2c, 0xf0452f, 0xff9a70, 0xffffff),
  O: ramp(0x063440, 0x1c808a, 0x5cc4b4, 0xb0f4e4, 0xffffff),
};

/** Wektor od osi wałka do punktu. */
type Offset = readonly [x: number, y: number];
type Shape = (x: number, y: number) => Offset;

const segment = (ax: number, ay: number, bx: number, by: number): Shape => (x, y) => {
  const [dx, dy] = [bx - ax, by - ay];
  const along = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return [x - ax - along * dx, y - ay - along * dy];
};

const ring = (radius: number): Shape => (x, y) => {
  const distance = Math.hypot(x, y) || 1;
  return [x - (x / distance) * radius, y - (y / distance) * radius];
};

const nearest = (shapes: Shape[]): Shape => (x, y) => {
  let best = shapes[0]!(x, y);
  for (let i = 1; i < shapes.length; i++) {
    const next = shapes[i]!(x, y);
    if (next[0] ** 2 + next[1] ** 2 < best[0] ** 2 + best[1] ** 2) best = next;
  }
  return best;
};

const lengthOf = ([x, y]: Offset): number => Math.sqrt(x * x + y * y);

/** Błyszczące wałki o podanej grubości, z ciemnym brzegiem i miękkim cieniem. */
function paintTubes(size: number, shape: Shape, radius: number, colors: Ramp): Picture {
  const picture = new Picture(size, size);
  const [edge, drop] = [Math.max(1.2, radius * 0.1), radius * 0.45];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const [x, y] = [px + 0.5 - size / 2, py + 0.5 - size / 2];
      const shadow = clamp((radius + drop - lengthOf(shape(x - drop, y - drop * 1.2))) / (2 * drop)) * 0.45;
      if (shadow) picture.set(px, py, [0, 0, 0], shadow);
      const [dx, dy] = shape(x, y);
      const distance = lengthOf([dx, dy]);
      const cover = clamp(radius - distance + 0.5);
      if (!cover) continue;
      const inside = Math.sqrt(Math.max(0, 1 - (distance / radius) ** 2));
      const light = lightOn(dx / radius, dy / radius, inside);
      picture.set(px, py, shade(colors, 0.14 + light * 0.6 + light ** 16 * 0.4), cover);
      const rim = clamp(distance - radius + edge + 0.5) * 0.7;
      if (rim) picture.set(px, py, colors[0]!, rim * cover);
    }
  }
  return picture;
}

/** Krzyżyk albo kółko o podanym boku, ze środkiem w podanym miejscu. */
export function addMark(scene: Phaser.Scene, x: number, y: number, mark: Mark, side: number): Phaser.GameObjects.Image {
  const name = `mark-${mark}-${side}`;
  if (!scene.textures.exists(name)) {
    const radius = side * 0.13;
    const end = side / 2 - radius;
    const shape = mark === 'O' ? ring(end) : nearest([segment(-end, -end, end, end), segment(-end, end, end, -end)]);
    paintTubes(Math.ceil(side * 1.2), shape, radius, COLORS[mark]).addTo(scene, name);
  }
  return scene.add.image(x, y, name);
}

/** Krata planszy trzy na trzy z metalowych prętów, ze środkiem w podanym miejscu. */
export function addBars(scene: Phaser.Scene, x: number, y: number, cell: number, thickness: number): void {
  const name = `mark-bars-${cell}`;
  if (!scene.textures.exists(name)) {
    const [near, end] = [cell / 2, 1.5 * cell - thickness / 2];
    const bars = [-near, near].flatMap((at) => [segment(at, -end, at, end), segment(-end, at, end, at)]);
    paintTubes(3 * cell + 2 * thickness, nearest(bars), thickness / 2, METAL).addTo(scene, name);
  }
  scene.add.image(x, y, name);
}
