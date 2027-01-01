import type * as Phaser from 'phaser';
import { clamp, css, lightOn, Picture, ramp, shade, toRgb, type Ramp } from './race/paint';

/** Plansze w metalowych ramach i tło ekranu, wspólne dla małych gier. Wszystko w pełnej rozdzielczości, bez widocznych pikseli. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const METAL = ramp(0x14121e, 0x3e3c54, 0x7c7c9c, 0xbcc0da, 0xffffff);
const NIGHT = ramp(0x03030c, 0x0a0a20, 0x16183c, 0x2a3066, 0x4c5aa0);
const CHESS = ramp(0x20305c, 0x4864ac, 0x98aee0, 0xe2eafc);
const LAWN = ramp(0x020a08, 0x08201a, 0x103c2a, 0x1e6040, 0x48a068);

interface BoardOptions extends Box {
  /** Bez podziału na pola jest to zwykłe okienko. */
  columns?: number;
  rows?: number;
  border?: number;
  /** Jak mocno widać linie między polami i różnicę między jasnymi a ciemnymi polami. */
  lines?: number;
  checks?: number;
  /** Jasność wnętrza u góry planszy. */
  light?: number;
  /** O ile dół planszy jest jaśniejszy od góry. */
  fade?: number;
  look?: 'night' | 'lawn' | 'chess';
}

/** Miejsce wokół planszy na ramę i jej cień. */
const ROOM = 30;

export function addBoard(scene: Phaser.Scene, options: BoardOptions): void {
  const { x, y, ...rest } = options;
  const name = `board-${JSON.stringify(rest)}`;
  if (!scene.textures.exists(name)) paintBoard(options).addTo(scene, name);
  // Całe piksele, żeby cienkie linie się nie rozmyły.
  scene.add.image(Math.round(x) - ROOM, Math.round(y) - ROOM, name).setOrigin(0);
}

function paintBoard({ width, height, columns = 1, rows = 1, border = 12, lines = 0.1, checks = 0.035, light: base = 0.1, fade = 0.26, look = 'night' }: BoardOptions): Picture {
  const picture = new Picture(width + 2 * ROOM, height + 2 * ROOM);
  const colors: Ramp = { night: NIGHT, lawn: LAWN, chess: CHESS }[look];
  const [cellWidth, cellHeight] = [width / columns, height / rows];
  const isGrid = columns > 1;
  /** Odległość od prostokąta planszy i kierunek na zewnątrz. */
  const outside = (x: number, y: number): [number, number, number] => {
    const dx = x < 0 ? x : Math.max(0, x - width);
    const dy = y < 0 ? y : Math.max(0, y - height);
    return [Math.sqrt(dx * dx + dy * dy), dx, dy];
  };
  for (let py = 0; py < picture.height; py++) {
    for (let px = 0; px < picture.width; px++) {
      const [x, y] = [px - ROOM, py - ROOM];
      if (x >= 0 && y >= 0 && x < width && y < height) {
        let light = base + (y / height) * fade;
        if (isGrid) {
          const [cx, cy] = [x % cellWidth, y % cellHeight];
          light += ((Math.floor(x / cellWidth) + Math.floor(y / cellHeight)) % 2) * checks;
          if (cx < 2 || cy < 2) light -= 0.1;
          else if (cx >= cellWidth - 2 || cy >= cellHeight - 2) light += lines;
        }
        // Rama rzuca cień do środka.
        light -= Math.max(0, 1 - Math.min(x, y) / 18) * 0.2;
        picture.put(px, py, shade(colors, light));
        continue;
      }
      const [shadow] = outside(x + 0.5 - 7, y + 0.5 - 9);
      const dark = clamp((border + 8 - shadow) / 14) * 0.45;
      if (dark) picture.set(px, py, [0, 0, 0], dark);
      const [distance, dx, dy] = outside(x + 0.5, y + 0.5);
      const cover = clamp(border - distance + 0.5);
      if (!cover) continue;
      // Przekrój ramy jest wałkiem, więc światło zmienia się w poprzek.
      const across = clamp((distance / border) * 2 - 1, -1, 1);
      const light = lightOn((dx / distance) * across, (dy / distance) * across, Math.sqrt(1 - across * across));
      const rim = clamp(distance - border + 2);
      picture.set(px, py, shade(METAL, light * 0.95), cover);
      if (rim) picture.set(px, py, toRgb(0x07060e), rim * cover);
    }
  }
  return picture;
}

/** Granatowe tło z fioletową łuną za planszą. */
export function addNightSky(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const name = keepOne(scene, 'night-sky', `${width}x${height}`);
  if (!scene.textures.exists(name)) {
    const canvas = scene.textures.createCanvas(name, Math.ceil(width), Math.ceil(height))!;
    const { context } = canvas;
    const sky = context.createLinearGradient(0, 0, 0, height);
    [0x2c2470, 0x1c1850, 0x141136, 0x0c1a34, 0x0c2c40].forEach((color, i) => sky.addColorStop(i / 4, css(color)));
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    const glow = context.createRadialGradient(width / 2, height * 0.45, 0, width / 2, height * 0.45, height * 0.5);
    glow.addColorStop(0, css(0x7a4cc8, 0.38));
    glow.addColorStop(0.5, css(0x5a3ca8, 0.16));
    glow.addColorStop(1, css(0x5a3ca8, 0));
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    canvas.refresh();
  }
  scene.add.image(0, 0, name).setOrigin(0);
}

/** Nazwa obrazka zależnego od rozmiaru ekranu. Usuwa obrazek dla poprzedniego rozmiaru, żeby nie zajmował pamięci. */
export function keepOne(scene: Phaser.Scene, kind: string, size: string): string {
  const name = `${kind}-${size}`;
  for (const key of scene.textures.getTextureKeys()) if (key.startsWith(`${kind}-`) && key !== name) scene.textures.remove(key);
  return name;
}
