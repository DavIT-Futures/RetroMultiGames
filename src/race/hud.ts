import type * as Phaser from 'phaser';
import { clamp, drawBalls, noise, Picture, PIXEL, ramp, random, shade, smoothstep, toRgb } from '../pixels';
import { SCENERY } from './scenery';
import { buildCourse, ROAD, type Track } from './tracks';

/** Pulpit gry, strzałki, dym i kafelki tras. */

const PANEL = ramp(0x0a0820, 0x17143a, 0x2a2660, 0x4a4490, 0x8580c8);
const METAL = ramp(0x1c1a30, 0x55527a, 0x9a96b8, 0xe4e0f4, 0xffffff);
const TEAL = ramp(0x0a3c44, 0x1c8c8c, 0x3fd6b8, 0xa8fff0, 0xffffff);
const INK = toRgb(0x0b0814);
const CREAM = toRgb(0xf1e3c2);

export const PUFF_IMAGE = 'race-puff';
export const PUFF_FRAMES = 6;
export const BEAM_IMAGE = 'race-beam';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Rozmiary, w których tła są już namalowane. */
const panelSizes = new Map<string, string>();

/** Tło całego ekranu z oknem na trasę. Bez okna to samo tło służy ekranom wyboru. */
export function addPanel(scene: Phaser.Scene, view?: Rect): void {
  const { width, height } = scene.scale;
  const name = `race-panel${view ? '-view' : ''}`;
  const size = JSON.stringify([width, height, view]);
  if (panelSizes.get(name) !== size || !scene.textures.exists(name)) {
    paintPanel(Math.ceil(width / PIXEL), Math.ceil(height / PIXEL), view).addTo(scene, name);
    panelSizes.set(name, size);
  }
  scene.add.image(0, 0, name).setOrigin(0).setScale(PIXEL);
}

function paintPanel(width: number, height: number, view?: Rect): Picture {
  const picture = new Picture(width, height);
  const edge = view && {
    left: Math.round(view.left / PIXEL),
    top: Math.round(view.top / PIXEL),
    right: Math.round((view.left + view.width) / PIXEL),
    bottom: Math.round((view.top + view.height) / PIXEL),
  };
  const FRAME = 7;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (edge) {
        // Odległość od okna: ujemna w środku.
        const outside = Math.max(edge.left - x, x - edge.right + 1, edge.top - y, y - edge.bottom + 1);
        if (outside <= 0) continue;
        if (outside <= FRAME) {
          const isLit = edge.top - y === outside || edge.left - x === outside;
          const curve = 1 - Math.abs(outside - FRAME / 2 - 0.5) / FRAME;
          picture.set(x, y, shade(METAL, curve * (isLit ? 0.8 : 0.42) + (outside === FRAME ? 0.12 : 0), x, y));
          continue;
        }
      }
      // Plecionka jak włókno węglowe, a po niej łagodne światło od góry.
      const weave = ((x >> 2) + (y >> 2)) % 2 ? ((x + y) % 4) * 0.022 : ((x - y + 4000) % 4) * 0.022;
      const glow = 0.16 * (1 - y / height) + 0.12 * smoothstep(0.6, 0, Math.abs(x / width - 0.5));
      picture.set(x, y, shade(PANEL, 0.12 + weave + glow + (noise(x / 60, y / 60) - 0.5) * 0.06, x, y));
    }
  }
  return picture;
}

/** Strzałka jak gumowy przycisk pada: wystająca i wciśnięta. */
export function padImage(scene: Phaser.Scene, side: 'left' | 'right', isPressed: boolean, width: number, height: number): string {
  const name = `race-pad-${side}-${isPressed}`;
  if (scene.textures.exists(name)) return name;
  const [w, h] = [width / PIXEL, height / PIXEL];
  const picture = new Picture(w, h);
  const colors = isPressed ? TEAL : PANEL;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = Math.min(x, y, w - 1 - x, h - 1 - y);
      const corner = Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y);
      if (corner < 7) continue;
      if (inside < 2 || corner < 9) picture.set(x, y, INK);
      else if (inside < 5) {
        const isLit = Math.min(x, y) === inside !== isPressed;
        picture.set(x, y, shade(isPressed ? TEAL : METAL, isLit ? 0.72 : 0.3, x, y));
      } else picture.set(x, y, shade(colors, (isPressed ? 0.5 : 0.46) - (y / h) * 0.2 + (y < 12 ? 0.08 : 0), x, y));
      // Strzałka z ukosem: jasna od góry, ciemna od dołu.
      const u = (side === 'left' ? w - 1 - x : x) - w / 2;
      const v = Math.abs(y - h / 2);
      const depth = Math.min(u + 34, u < 4 ? 14 - v : Infinity, (40 - u - v) * 0.7);
      const isArrow = u > -34 && (u < 4 ? v < 14 : v < 40 - u);
      if (!isArrow) continue;
      const bevel = depth < 3 ? (y < h / 2 ? 0.3 : -0.25) : 0;
      if (isPressed) picture.set(x, y, INK);
      else picture.set(x, y, shade(TEAL, 0.55 - ((y - h / 2) / h) * 0.35 + bevel, x, y));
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
  const { ground, patch, groundTexture, road, curbs } = SCENERY[track.id];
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
  const left = 8;
  const top = 6 + (roadHeight - track.height * scale) / 2;
  const stroke = (radius: number, paint: (index: number, x: number, y: number) => void) =>
    samples.forEach((sample, i) => {
      const [cx, cy] = [left + sample.x * scale, top + sample.y * scale];
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) if (Math.hypot(x - cx, y - cy) <= radius) paint(i, x, y);
      }
    });
  const radius = ROAD * scale * 0.95;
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
