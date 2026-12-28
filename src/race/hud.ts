import type * as Phaser from 'phaser';
import { clamp, drawBalls, noise, Picture, PIXEL, ramp, random, shade, smoothstep, toRgb } from '../pixels';
import { SCENERY } from './scenery';
import { buildCourse, ROAD, type Track } from './tracks';
import { VIEW } from './view';

/** Przyciski na trasie, dym i ekrany wyboru. */

const PANEL = ramp(0x0a0820, 0x17143a, 0x2a2660, 0x4a4490, 0x8580c8);
const METAL = ramp(0x1c1a30, 0x55527a, 0x9a96b8, 0xe4e0f4, 0xffffff);
const TEAL = ramp(0x0a3c44, 0x1c8c8c, 0x3fd6b8, 0xa8fff0, 0xffffff);
const BRAKE = ramp(0x5c0c24, 0xc82848, 0xff6078, 0xffc0c8, 0xffffff);
const INK = toRgb(0x0b0814);
const CREAM = toRgb(0xf1e3c2);

export const PUFF_IMAGE = 'race-puff';
export const PUFF_FRAMES = 6;
export const BEAM_IMAGE = 'race-beam';
export const FLAME_IMAGE = 'race-flame';
export const FLAME_FRAMES = 4;

/** Rozmiar, w którym tło jest już namalowane. */
let panelSize = '';

/** Granatowe tło ekranów wyboru. */
export function addPanel(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const name = 'race-panel';
  const size = `${width}x${height}`;
  if (panelSize !== size || !scene.textures.exists(name)) {
    paintPanel(Math.ceil(width / PIXEL), Math.ceil(height / PIXEL)).addTo(scene, name);
    panelSize = size;
  }
  scene.add.image(0, 0, name).setOrigin(0).setScale(PIXEL);
}

function paintPanel(width: number, height: number): Picture {
  const picture = new Picture(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Plecionka jak włókno węglowe, a po niej łagodne światło od góry.
      const weave = ((x >> 2) + (y >> 2)) % 2 ? ((x + y) % 4) * 0.022 : ((x - y + 4000) % 4) * 0.022;
      const glow = 0.16 * (1 - y / height) + 0.12 * smoothstep(0.6, 0, Math.abs(x / width - 0.5));
      picture.set(x, y, shade(PANEL, 0.12 + weave + glow + (noise(x / 60, y / 60) - 0.5) * 0.06, x, y));
    }
  }
  return picture;
}

/** Półprzezroczysty okrągły przycisk na trasie: strzałka albo pauza. Czerwona strzałka skręca z dohamowaniem. */
export function roundButton(scene: Phaser.Scene, sign: 'left' | 'right' | 'pause', isPressed: boolean, size: number, isBrake = false): string {
  const name = `race-round-${sign}-${isPressed}-${isBrake}-${size}`;
  if (scene.textures.exists(name)) return name;
  const side = size / PIXEL;
  const radius = side / 2;
  const unit = side / 100;
  const color = isBrake ? BRAKE : TEAL;
  const picture = new Picture(side, side);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const [dx, dy] = [x + 0.5 - radius, y + 0.5 - radius];
      const distance = Math.hypot(dx, dy) / radius;
      if (distance > 1) continue;
      const light = 0.55 - (dx + dy) / (radius * 5);
      if (distance > 0.9) picture.set(x, y, shade(isPressed || isBrake ? color : METAL, light + 0.1, x, y), 0.85);
      else picture.set(x, y, shade(isPressed ? color : PANEL, light - 0.1, x, y), isPressed ? 0.75 : 0.42);
      const [u, v] = [(sign === 'left' ? -dx : dx) / unit, Math.abs(dy / unit)];
      const isSign = sign === 'pause' ? Math.abs(u) > 7 && Math.abs(u) < 20 && v < 24 : u > -28 && (u < 2 ? v < 10 : v < 30 - u);
      if (isSign) picture.set(x, y, isPressed ? INK : shade(color, 0.62 - (dy / radius) * 0.4, x, y), 0.92);
    }
  }
  picture.addTo(scene, name);
  return name;
}

/** Kłąb dymu, który rośnie i rzednie. Biały, więc można go zabarwić na kolor kurzu. */
export function paintPuffs(scene: Phaser.Scene): void {
  if (scene.textures.exists(PUFF_IMAGE)) return;
  const SIZE = 28;
  const sheet = new Picture(SIZE * PUFF_FRAMES, SIZE);
  const smoke = ramp(0x8c8ca0, 0xd0d0dc, 0xffffff);
  for (let frame = 0; frame < PUFF_FRAMES; frame++) {
    const age = frame / (PUFF_FRAMES - 1);
    const radius = 5 + age * 8;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const [dx, dy] = [(x + 0.5 - SIZE / 2) / radius, (y + 0.5 - SIZE / 2) / radius];
        const cover = 1 - Math.hypot(dx, dy) + (noise(x / 4 + frame * 5, y / 4) - 0.5) * 0.9;
        if (cover <= 0.12) continue;
        const light = 0.62 - (dx + dy) * 0.35;
        sheet.set(frame * SIZE + x, y, shade(smoke, light, x, y), clamp(cover * 1.6) * (0.62 - age * 0.5));
      }
    }
  }
  sheet.addFramesTo(scene, PUFF_IMAGE, SIZE);
}

/** Płomień nitro z rury wydechowej, skierowany w lewo: biały u nasady, dalej błękitny, a na końcu fioletowy. */
export function paintFlame(scene: Phaser.Scene): void {
  if (scene.textures.exists(FLAME_IMAGE)) return;
  const [w, h] = [46, 18];
  const fire = ramp(0x3c1ca0, 0x2c5cf0, 0x40c8ff, 0xc8f8ff, 0xffffff);
  const sheet = new Picture(w * FLAME_FRAMES, h);
  for (let frame = 0; frame < FLAME_FRAMES; frame++) {
    const reach = w * (0.72 + random(frame, 5) * 0.28);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const along = (w - x) / reach;
        const half = (h / 2 - 1) * Math.sin(Math.min(1, along * 1.1 + 0.16) * Math.PI) ** 0.7 * (0.8 + noise(x / 6 + frame * 9, frame) * 0.4);
        const across = Math.abs(y + 0.5 - h / 2) / Math.max(0.5, half);
        if (along > 1 || across > 1) continue;
        // Jasne romby w środku płomienia, jak za silnikiem odrzutowym.
        const knots = Math.abs(((along * 4 + frame * 0.25) % 1) - 0.5) < 0.2 && across < 0.5 ? 0.22 : 0;
        const heat = 1.12 - along * 0.75 - across * 0.5 + knots;
        sheet.set(frame * w + x, y, shade(fire, heat, x, y), clamp(1.7 - along * 1.1 - across * 0.4));
      }
    }
  }
  sheet.addFramesTo(scene, FLAME_IMAGE, w);
}

/** Snop światła reflektorów, skierowany w prawo. */
export function paintBeam(scene: Phaser.Scene): void {
  if (scene.textures.exists(BEAM_IMAGE)) return;
  const [w, h] = [120, 84];
  const picture = new Picture(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const spread = 6 + x * 0.3;
      const light = Math.exp(-(((y - h / 2) / spread) ** 2)) * (1 - x / w) ** 1.4 * smoothstep(0, 5, x);
      const steps = Math.floor(light * 12 + random(x, y) * 0.6) / 12;
      if (steps > 0) picture.set(x, y, [255, 236, 180], steps * 0.75);
    }
  }
  picture.addTo(scene, BEAM_IMAGE);
}

/** Kafelek trasy: jej teren i cały przebieg drogi z lotu ptaka. */
export function cardImage(scene: Phaser.Scene, track: Track, width: number, height: number): string {
  const name = `race-card-${track.id}-${width}x${height}`;
  if (scene.textures.exists(name)) return name;
  const [w, h] = [Math.round(width / PIXEL), Math.round(height / PIXEL)];
  const { ground, patch, groundTexture, road, curbs } = SCENERY[track.theme];
  const picture = new Picture(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y) < 4) continue;
      const inside = Math.min(x, y, w - 1 - x, h - 1 - y);
      const colors = noise(x / 30 + 2, y / 24) > 0.6 ? patch : ground;
      if (inside < 2) picture.set(x, y, shade(METAL, Math.min(x, y) === inside ? 0.7 : 0.35, x, y));
      else picture.set(x, y, shade(colors, groundTexture(x, y), x, y));
    }
  }

  const { samples } = buildCourse(track);
  const roadHeight = h - 40;
  const scale = Math.min((w * 0.56) / track.width, roadHeight / track.height);
  const left = 8 + (w * 0.56 - track.width * scale) / 2;
  const top = 6 + (roadHeight - track.height * scale) / 2;
  const stroke = (radius: number, paint: (index: number, x: number, y: number) => void) =>
    samples.forEach((sample, i) => {
      const [cx, cy] = [left + sample.x * scale, top + sample.y * scale];
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) if (Math.hypot(x - cx, y - cy) <= radius) paint(i, x, y);
      }
    });
  const radius = (ROAD + (track.wider ?? 0)) * scale * 0.95;
  const seen = new Set<number>();
  const once = (x: number, y: number) => !seen.has(y * w + x) && !!seen.add(y * w + x);
  stroke(radius + 2, (_, x, y) => once(x, y + 2) && picture.set(x + 1, y + 2, INK, 0.4));
  stroke(radius + 1.2, (i, x, y) => picture.set(x, y, shade(curbs[(i >> 3) % 2]!, 0.7, x, y)));
  stroke(radius, (_, x, y) => picture.set(x, y, shade(road, 0.45, x, y)));
  const start = samples[0]!;
  for (let x = -Math.round(radius); x <= radius; x++) {
    for (let y = 0; y < 2; y++) picture.set(Math.round(left + start.x * scale) + x, Math.round(top + start.y * scale) + y, (x + y) % 2 ? CREAM : INK);
  }
  // Ciemny pasek pod nazwą.
  for (let y = h - 34; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (Math.min(x, w - 1 - x) + h - 1 - y >= 4) picture.set(x, y, INK, 0.72);
  picture.addTo(scene, name);
  return name;
}

/** Podest, na którym kręci się auto. */
export function paintPodium(scene: Phaser.Scene): string {
  const name = 'race-podium';
  if (scene.textures.exists(name)) return name;
  const [w, h] = [380, 190];
  const picture = new Picture(w, h);
  const [cx, cy] = [w / 2, 88];
  const [rx, ry] = [178, 84];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - cx) / rx;
      const top = Math.hypot(u, (y + 0.5 - cy) / ry);
      if (top <= 1) {
        const spot = Math.exp(-((top / 0.6) ** 2)) * 0.34;
        const ring = top > 0.95 ? 0.3 : top > 0.88 && top < 0.9 ? 0.18 : 0;
        const tiles = (Math.floor(Math.atan2(y - cy, x - cx) * 7.64) + Math.floor(top * 6)) % 2 ? 0.05 : 0;
        picture.set(x, y, shade(top > 0.95 ? METAL : PANEL, 0.3 + spot + ring + tiles, x, y));
      } else if (Math.abs(u) < 1 && y > cy && y < cy + ry * Math.sqrt(1 - u * u) + 14) {
        // Bok podestu z rzędem lampek.
        const isLamp = Math.abs(((Math.asin(u) * 11 + 44) % 1) - 0.5) < 0.17;
        const down = y - cy - ry * Math.sqrt(1 - u * u);
        if (isLamp && down > 4 && down < 9) picture.set(x, y, shade(TEAL, 0.9 - Math.abs(u) * 0.4, x, y));
        else picture.set(x, y, shade(METAL, 0.42 - Math.abs(u + 0.4) * 0.28, x, y));
      }
    }
  }
  picture.addTo(scene, name);
  return name;
}

/** Złoty puchar dla wygranej trasy. */
export function cupImage(scene: Phaser.Scene): string {
  const name = 'race-cup';
  if (scene.textures.exists(name)) return name;
  const gold = ramp(0x5a2c04, 0xc8800c, 0xffc83c, 0xfff2a0, 0xffffff);
  const picture = new Picture(34, 38);
  const handle = [-1, 1].flatMap((side) =>
    Array.from({ length: 12 }, (_, i) => {
      const angle = -1.4 + (i / 11) * 2.8;
      return { x: side * (8 + Math.cos(angle) * 5), y: -4 + Math.sin(angle) * 5, z: -4, rx: 1.3, ry: 1.3, colors: gold };
    }),
  );
  drawBalls(
    picture,
    [
      ...handle,
      { x: 0, y: -4, rx: 9, ry: 10.5, rz: 9, colors: gold, shine: 0.6 },
      { x: 0, y: 8, z: -2, rx: 2, ry: 5, colors: gold },
      { x: 0, y: 13, rx: 7, ry: 2.6, colors: gold, shine: 0.3 },
    ],
    17,
    18,
  );
  // Płaski brzeg kielicha.
  for (let y = 0; y < 8; y++) for (let x = 0; x < 34; x++) if (Math.abs(x - 16.5) < 9 && y > 4 && y < 8) picture.set(x, y, shade(gold, y === 5 ? 0.95 : 0.35, x, y));
  picture.finish(INK, { x: 1, y: 2, alpha: 0.4 });
  picture.addTo(scene, name);
  return name;
}

export const RAIN_IMAGE = 'race-rain';
export const DROP_IMAGE = 'race-drop';
export const DROP_FRAMES = 4;
const RAIN_TILE = 160;

/** Kafelek ukośnych smug deszczu, który da się powtarzać bez szwów, i klatki rozprysku kropli na ziemi. */
export function paintRain(scene: Phaser.Scene): void {
  if (scene.textures.exists(RAIN_IMAGE)) return;
  const rain = new Picture(RAIN_TILE, RAIN_TILE);
  for (let i = 0; i < 38; i++) {
    const [x, y] = [Math.floor(random(i, 11) * RAIN_TILE), Math.floor(random(i, 17) * RAIN_TILE)];
    const length = 12 + Math.floor(random(i, 23) * 16);
    for (let j = 0; j < length; j++) rain.set((x - Math.floor(j / 4) + RAIN_TILE) % RAIN_TILE, (y + j) % RAIN_TILE, [206, 232, 250], 0.12 + (j / length) * 0.5);
  }
  rain.addTo(scene, RAIN_IMAGE);

  const size = 14;
  const drops = new Picture(size * DROP_FRAMES, size);
  for (let frame = 0; frame < DROP_FRAMES; frame++) {
    const radius = 1 + frame * 1.7;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const away = Math.hypot(x - 7, (y - 8) / VIEW);
        if (Math.abs(away - radius) < 0.7) drops.set(frame * size + x, y, [214, 240, 255], 0.75 - frame * 0.16);
      }
    }
    // Kropla odbija się w górę i opada.
    if (frame && frame < 3) for (const side of [-1, 1]) drops.set(frame * size + 7 + side * (frame + 1), 5 - frame, [240, 250, 255], 0.8);
  }
  drops.addFramesTo(scene, DROP_IMAGE, size);
}
