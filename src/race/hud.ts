import type * as Phaser from 'phaser';
import { PIXEL } from '../pixels';
import { clamp, drawBalls, noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ball } from './paint';
import { SCENERY } from './scenery';
import { buildCourse, ROAD, type Track } from './tracks';
import { plateImage } from './ui';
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
      const weave = ((x >> 2) + (y >> 2)) % 2 ? ((x + y) % 4) * 0.009 : ((x - y + 4000) % 4) * 0.009;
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
  const side = size;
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
  picture.smooth().addTo(scene, name);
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
      if (light > 0.004) picture.set(x, y, [255, 236, 180], light * 0.75);
    }
  }
  picture.addTo(scene, BEAM_IMAGE);
}

/** Odległość od zaokrąglonego brzegu kafelka, ujemna na zewnątrz. */
function insideCard(x: number, y: number, w: number, h: number): number {
  const RADIUS = 22;
  const [dx, dy] = [RADIUS - Math.min(x, w - 1 - x), RADIUS - Math.min(y, h - 1 - y)];
  return dx > 0 && dy > 0 ? RADIUS - Math.hypot(dx, dy) : RADIUS - Math.max(dx, dy);
}

const WAITING = 'cards';
const cardName = ({ id }: Pick<Track, 'id'>, width: number, height: number): string => `race-card-${id}-${width}x${height}`;

/** Kafelek trasy: jej teren i cały przebieg drogi z lotu ptaka. */
export function cardImage(scene: Phaser.Scene, track: Track, width: number, height: number): string {
  const name = cardName(track, width, height);
  if (scene.textures.exists(name)) return name;
  const [w, h] = [Math.round(width), Math.round(height)];
  const { ground, patch, groundTexture, road, curbs } = SCENERY[track.theme];
  const picture = new Picture(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inside = insideCard(x, y, w, h);
      if (inside < 0) continue;
      if (inside < 3) picture.set(x, y, shade(METAL, 0.72 - (y / h) * 0.4, x, y), Math.min(1, inside + 0.4));
      else {
        // Plamy ziemi przechodzą w siebie łagodnie, a ziarno jest słabsze niż na trasie, bo kafelek jest mały.
        const light = 0.5 + (groundTexture(x, y) - 0.5) * 0.75;
        const mix = smoothstep(0.52, 0.64, noise(x / 60 + 2, y / 48));
        const [a, b] = [shade(ground, light, x, y), shade(patch, light, x, y)];
        picture.set(x, y, [a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix, a[2] + (b[2] - a[2]) * mix]);
      }
    }
  }

  const { samples } = buildCourse(track);
  const roadHeight = h - 84;
  const scale = Math.min((w * 0.56) / track.width, roadHeight / track.height);
  const left = 16 + (w * 0.56 - track.width * scale) / 2;
  const top = 14 + (roadHeight - track.height * scale) / 2;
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
  stroke(radius + 4, (_, x, y) => once(x, y + 4) && picture.set(x + 2, y + 4, INK, 0.4));
  stroke(radius + 2.6, (i, x, y) => picture.set(x, y, shade(curbs[(i >> 3) % 2]!, 0.7, x, y)));
  stroke(radius, (_, x, y) => picture.set(x, y, shade(road, 0.45, x, y)));
  const start = samples[0]!;
  for (let x = -Math.round(radius); x <= radius; x++) {
    for (let y = 0; y < 5; y++) picture.set(Math.round(left + start.x * scale) + x, Math.round(top + start.y * scale) + y, ((x >> 1) + (y >> 1)) % 2 ? CREAM : INK);
  }
  // Ciemny pasek pod nazwą.
  for (let y = h - 68; y < h - 3; y++) for (let x = 3; x < w - 3; x++) if (insideCard(x, y, w, h) >= 3) picture.set(x, y, INK, 0.72);
  picture.smooth().addTo(scene, name);
  return name;
}

/** Kafelek, który pojawia się od razu pusty, a jego obrazek maluje się w wolnej chwili. W jednej klatce powstaje najwyżej jeden, żeby ekran się nie zacinał. */
export function addCardImage(scene: Phaser.Scene, id: Track['id'], width: number, height: number, find: () => Track): Phaser.GameObjects.Image {
  const name = cardName({ id }, width, height);
  if (scene.textures.exists(name)) return scene.add.image(0, 0, name);
  const image = scene.add.image(0, 0, plateImage(scene, width, height, 'quiet'));
  const waiting = (scene.data.get(WAITING) as (() => void)[] | undefined) ?? [];
  if (!waiting.length) {
    const paintNext = () => {
      waiting.shift()?.();
      if (!waiting.length) scene.events.off('update', paintNext);
    };
    scene.data.set(WAITING, waiting);
    scene.events.on('update', paintNext);
    scene.events.once('shutdown', () => {
      waiting.length = 0;
      scene.events.off('update', paintNext);
    });
  }
  waiting.push(() => image.setTexture(cardImage(scene, find(), width, height)));
  return image;
}

/** Mgła na kafelku nieodkrytej trasy: gęste kłęby, przez które ledwo widać, co jest pod spodem. */
export function fogImage(scene: Phaser.Scene, width: number, height: number): string {
  const name = `race-fog-${width}x${height}`;
  if (scene.textures.exists(name)) return name;
  const picture = new Picture(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inside = insideCard(x, y, width, height);
      if (inside < 0) continue;
      const bend = noise(x / 90 + 7, y / 60 + 3) * 2.4;
      const cloud = noise(x / 110 + bend, y / 52 + bend) * 0.65 + noise(x / 38 + bend, y / 24) * 0.35;
      const light = 0.45 + cloud * 0.55 - (y / height) * 0.12;
      picture.set(x, y, [150 * light + 26, 152 * light + 30, 214 * light + 34], Math.min(1, inside + 0.4) * (0.74 + smoothstep(0.35, 0.75, cloud) * 0.24));
    }
  }
  picture.addTo(scene, name);
  return name;
}

export const FILM_IMAGE = 'race-film';
/** Płytka, połyskująca woda na drodze, półprzezroczysta. */
export function paintFilm(scene: Phaser.Scene): void {
  if (scene.textures.exists(FILM_IMAGE)) return;
  const [w, h] = [150, 84];
  const film = new Picture(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const away = Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) + (noise(x / 22, y / 14) - 0.5) * 0.7;
      const edge = smoothstep(1, 0.35, away);
      if (edge <= 0) continue;
      const sheen = noise(x / 34, y / 13 + 5);
      film.set(x, y, [176, 206, 236], edge * (0.12 + 0.3 * smoothstep(0.35, 0.8, sheen)));
    }
  }
  film.addTo(scene, FILM_IMAGE);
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
  picture.smooth().addTo(scene, name);
  return name;
}

const CUP_COLORS = {
  gold: ramp(0x5a2c04, 0xc8800c, 0xffc83c, 0xfff2a0, 0xffffff),
  silver: ramp(0x24283c, 0x6c7894, 0xb4c0d4, 0xecf2fc, 0xffffff),
  bronze: ramp(0x34120a, 0x8c4420, 0xd08048, 0xf8c498, 0xfff0e0),
};

/** Puchar wysoki na 190 pikseli. Złoty jest też nagrodą za wygraną trasę. */
export function cupImage(scene: Phaser.Scene, metal: keyof typeof CUP_COLORS = 'gold'): string {
  const name = `race-cup-${metal}`;
  if (scene.textures.exists(name)) return name;
  const colors = CUP_COLORS[metal];
  // Wszystkie wymiary są w jednostkach, a jedna ma tyle pikseli.
  const unit = 5;
  const picture = new Picture(34 * unit, 38 * unit);
  const handle = [-1, 1].flatMap((side) =>
    Array.from({ length: 12 }, (_, i) => {
      const angle = -1.4 + (i / 11) * 2.8;
      return { x: side * (8 + Math.cos(angle) * 5), y: -4 + Math.sin(angle) * 5, z: -4, rx: 1.3, ry: 1.3, colors };
    }),
  );
  drawBalls(
    picture,
    [
      ...handle,
      { x: 0, y: -4, rx: 9, ry: 10.5, rz: 9, colors, shine: 0.6 },
      { x: 0, y: 8, z: -2, rx: 2, ry: 5, colors },
      { x: 0, y: 13, rx: 7, ry: 2.6, colors, shine: 0.3 },
    ].map(({ x, y, z = 0, rx, ry, rz = Math.min(rx, ry), ...rest }: Ball) => ({ ...rest, x: x * unit, y: y * unit, z: z * unit, rx: rx * unit, ry: ry * unit, rz: rz * unit })),
    17 * unit,
    18 * unit,
  );
  // Płaski brzeg kielicha.
  for (let y = 5 * unit; y < 8 * unit; y++) for (let x = 8 * unit; x < 26 * unit; x++) picture.set(x, y, shade(colors, y < 6 * unit ? 0.95 : 0.35, x, y));
  picture.finish(INK, { x: 3, y: 6, alpha: 0.4 });
  picture.smooth().addTo(scene, name);
  return name;
}

export const RAIN_IMAGE = 'race-rain';
export const DROP_IMAGE = 'race-drop';
export const GLOW_IMAGE = 'race-glow';
/** Ciepła plama światła latarni, która zapala się, gdy w trakcie wyścigu robi się noc. */
export function paintGlow(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW_IMAGE)) return;
  const SIZE = 256;
  const { context } = scene.textures.createCanvas(GLOW_IMAGE, SIZE, SIZE)!;
  const glow = context.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  glow.addColorStop(0, 'rgba(255,214,140,0.62)');
  glow.addColorStop(0.45, 'rgba(255,190,110,0.26)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, SIZE, SIZE);
  (scene.textures.get(GLOW_IMAGE) as Phaser.Textures.CanvasTexture).refresh();
}

export const SNOW_IMAGE = 'race-snow';
export const SNOW_COVER = 'race-snow-cover';

/** Duży płatek z sześcioma ramionami, który czasem przelatuje tuż przed kamerą. */
export const BIG_FLAKE_IMAGE = 'race-big-flake';

/** Kopki śniegu na pobocze, każda w osobnej klatce. */
export const HEAP_IMAGE = 'race-heap';
export const HEAPS = 4;
const HEAP = { width: 96, height: 72 };

/** Kafelek z płatkami śniegu i kafelek śniegu, który przykrywa ziemię. Oba da się powtarzać bez szwów. */
export function paintSnow(scene: Phaser.Scene): void {
  if (scene.textures.exists(SNOW_IMAGE)) return;
  const BIG = 112;
  const big = scene.textures.createCanvas(BIG_FLAKE_IMAGE, BIG, BIG)!;
  const pen = big.context;
  pen.translate(BIG / 2, BIG / 2);
  pen.strokeStyle = '#f4faff';
  pen.lineCap = 'round';
  pen.shadowColor = 'rgba(150,190,240,0.9)';
  pen.shadowBlur = 7;
  for (let arm = 0; arm < 6; arm++) {
    pen.rotate(Math.PI / 3);
    pen.lineWidth = 5;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(0, -46);
    pen.stroke();
    pen.lineWidth = 4;
    for (const [from, reach] of [[-18, 9], [-31, 12]] as const) {
      pen.beginPath();
      pen.moveTo(-reach, from - reach);
      pen.lineTo(0, from);
      pen.lineTo(reach, from - reach);
      pen.stroke();
    }
  }
  big.refresh();
  const FLAKES = 512;
  const flakes = scene.textures.createCanvas(SNOW_IMAGE, FLAKES, FLAKES)!;
  for (let i = 0; i < 52; i++) {
    const [x, y, radius] = [random(i, 31) * FLAKES, random(i, 37) * FLAKES, 1.4 + random(i, 41) ** 2 * 3];
    // Płatek przy brzegu ma ciąg dalszy po drugiej stronie kafelka.
    for (const dx of [-FLAKES, 0, FLAKES]) {
      for (const dy of [-FLAKES, 0, FLAKES]) {
        const glow = flakes.context.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radius * 1.5);
        glow.addColorStop(0, 'rgba(255,255,255,0.95)');
        glow.addColorStop(0.5, 'rgba(244,250,255,0.7)');
        glow.addColorStop(1, 'rgba(230,242,255,0)');
        flakes.context.fillStyle = glow;
        flakes.context.fillRect(x + dx - radius * 1.5, y + dy - radius * 1.5, radius * 3, radius * 3);
      }
    }
  }
  flakes.refresh();

  const COVER = 512;
  const cover = new Picture(COVER, COVER);
  // Szum z czterech rogów przenika się tak, że brzegi kafelka do siebie pasują.
  const seamless = (x: number, y: number, size: number) => {
    const [u, v] = [x / COVER, y / COVER];
    const at = (dx: number, dy: number) => noise((x + dx * COVER) / size + 50, (y + dy * COVER) / (size * 0.7) + 50);
    return (at(0, 0) * (1 - u) + at(-1, 0) * u) * (1 - v) + (at(0, -1) * (1 - u) + at(-1, -1) * u) * v;
  };
  for (let y = 0; y < COVER; y++) {
    for (let x = 0; x < COVER; x++) {
      const depth = seamless(x, y, 70) * 0.7 + seamless(x, y, 18) * 0.3;
      const patch = smoothstep(0.43, 0.54, depth);
      const light = 0.93 + (seamless(x, y, 9) - 0.5) * 0.14;
      cover.set(x, y, [236 * light, 244 * light, 255 * light], 0.18 + patch * 0.62);
    }
  }
  cover.addTo(scene, SNOW_COVER);

  // Kopka to mała zaspa widziana z góry: nieregularna plama, miękko zaokrąglona przy brzegu, z cieniem i okruchami śniegu obok.
  const heaps = new Picture(HEAP.width * HEAPS, HEAP.height);
  for (let frame = 0; frame < HEAPS; frame++) {
    const [wide, high] = [25 + random(frame, 61) * 9, 15 + random(frame, 67) * 6];
    const tilt = (random(frame, 71) - 0.5) * 0.5;
    const depthAt = (x: number, y: number) => {
      const [u, v] = [(x - 48) / wide, (y - 36 - (x - 48) * tilt) / high];
      const angle = Math.atan2(v, u);
      const edge = 1 + (noise(Math.cos(angle) * 1.6 + frame * 9 + 20, Math.sin(angle) * 1.6 + 20) - 0.5) * 0.75;
      return 1 - Math.hypot(u, v) / edge;
    };
    const domeAt = (x: number, y: number) => Math.sqrt(Math.max(0, Math.min(1, depthAt(x, y) * 1.9))) + (noise(x / 8 + frame * 30, y / 6) - 0.5) * 0.22;
    for (let y = 2; y < HEAP.height - 2; y++) {
      for (let x = 2; x < HEAP.width - 2; x++) {
        const depth = depthAt(x, y);
        const left = frame * HEAP.width + x;
        if (depth <= 0) {
          const shadow = smoothstep(-0.05, 0.25, depthAt(x - 4, y - 4));
          const crumb = depth > -0.45 && noise(x / 2.6 + frame * 40, y / 2.2) > 0.8;
          if (crumb) heaps.set(left, y, [222, 234, 250], 0.85);
          else if (shadow > 0) heaps.set(left, y, [30, 40, 68], 0.35 * shadow);
          continue;
        }
        const slope = domeAt(x + 1.5, y + 1.5) - domeAt(x - 1.5, y - 1.5);
        const light = Math.max(0, Math.min(1, 0.76 + slope * 1.1));
        heaps.set(left, y, [146 + 106 * light, 172 + 79 * light, 216 + 39 * light], smoothstep(0, 0.07, depth));
      }
    }
  }
  heaps.addFramesTo(scene, HEAP_IMAGE, HEAP.width);
}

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
