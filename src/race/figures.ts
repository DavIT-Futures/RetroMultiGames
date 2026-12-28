import { drawBalls, noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ball, type Ramp, type Rgb } from '../pixels';
import { cone, Model } from './buildings';
import { BARK, beast, between, BLUE, castShadow, conifer, CREAM, fromBalls, INK, legs, next, pick, RED, RUBBER, STEEL, WHITE, type Prop } from './props';

/** Wzgórza, wydmy i zaspy oraz postacie i drobne ozdoby przy trasach. */

const GOLD = ramp(0x8c6410, 0xf0c040, 0xfff4b0);
const COAL = ramp(0x07070c, 0x20202c, 0x606070);

interface Mound {
  wide: number;
  deep: number;
  height: number;
  /** Wysokość od 0 do 1 w miejscu od -1 do 1 w obu osiach. */
  shape: (u: number, v: number) => number;
  colors: (u: number, v: number, z: number, steep: number) => Ramp;
  /** Drobna faktura powierzchni. */
  grain?: (x: number, y: number) => number;
  /** Bez konturu, gdy brzeg ma zlewać się z ziemią. */
  soft?: boolean;
  contrast?: number;
}

/** Wypukłość terenu: każda kolumna idzie z głębi do przodu, a stok od lewej i od tyłu jest jasny. */
function mound({ wide, deep, height, shape, colors, grain, soft, contrast = 1 }: Mound): Prop {
  const [w, h] = [Math.round(wide + 34), Math.round(deep + height + 12)];
  const picture = new Picture(w, h);
  const body = new Picture(w, h);
  const zAt = (x: number, y: number) => Math.max(0, shape((x / wide) * 2 - 1, (y / deep) * 2 - 1)) * height;
  if (!soft) castShadow(picture, wide * 0.62, height + deep * 0.72, wide * 0.46, deep * 0.24);
  for (let x = 0; x < wide; x++) {
    let last = -1;
    for (let y = 0; y < deep; y += 0.5) {
      const z = zAt(x, y);
      if (z < 0.6) continue;
      const row = Math.round(height + 4 + y - z);
      const [dx, dy] = [zAt(x + 2, y) - z, zAt(x, y + 2) - z];
      const light = 0.55 + Math.max(-0.4, ((dx + dy * 0.8) / 2) * 0.34 * contrast) + (z / height) * (soft ? 0.24 : 0.1) + (grain ? grain(x, row) : 0);
      const color = colors((x / wide) * 2 - 1, (y / deep) * 2 - 1, z / height, Math.hypot(dx, dy));
      const alpha = soft ? smoothstep(0.6, 5, z) : 1;
      for (let r = last < 0 ? row : Math.min(row, last + 1); r <= row; r++) body.set(x + 2, r, shade(color, light, x, r), alpha);
      last = row;
    }
  }
  if (!soft) body.finish(INK, { x: 0, y: 0, alpha: 0 });
  picture.paste(body, 0, 0);
  return { picture, baseX: wide / 2, baseY: Math.round(height + deep * 0.86) };
}

/** Garb o nierównym obrysie. */
const bump = (u: number, v: number, x: number, y: number, size: number, id: number): number => {
  const d = Math.hypot(u - x, (v - y) * 0.9) / size + (noise(u * 2.6 + id, v * 2.6 + 8) - 0.5) * 0.4;
  return d < 1 ? (1 + Math.cos(d * Math.PI)) / 2 : 0;
};

/** Zielone wzgórze z kilkoma szczytami, skałkami na stokach i świerkami. */
export function hill(grass: Ramp, rock: Ramp, trees?: Ramp, snow = 0, size = 1): () => Prop {
  return () => {
    const id = next() * 90;
    const [wide, deep, height] = [between(170, 230), between(84, 104), between(62, 88)].map((value) => value * size) as [number, number, number];
    const [a, b] = [between(-0.35, -0.1), between(0.2, 0.42)];
    const shape = (u: number, v: number) => {
      const base = Math.max(bump(u, v, a, -0.05, 0.86, id), bump(u, v, b, 0.18, 0.72, id + 9) * 0.76, bump(u, v, 0.05, 0.4, 0.62, id + 30) * 0.42);
      return (base + (noise(u * 9 + id, v * 7) - 0.5) * 0.05 * smoothstep(0, 0.2, base)) * (1 - smoothstep(0.84, 1, Math.max(Math.abs(u), Math.abs(v))));
    };
    const hillside = mound({
      wide,
      deep,
      height,
      shape,
      contrast: 0.62,
      colors: (u, v, z, steep) => {
        const rough = noise(u * 11 + id, v * 9) - 0.5;
        if (snow && z > 1 - snow + rough * 0.3) return WHITE;
        return steep + rough * 4 > 3.9 || (snow && z > 0.62 - snow * 0.4 + rough * 0.4) ? rock : grass;
      },
      grain: (x, y) => (random(x, y) - 0.5) * 0.14 + (noise(x / 5, y / 4) - 0.5) * 0.2,
    });
    if (trees) {
      const tree = conifer(trees, false);
      const places = Array.from({ length: 9 }, () => ({ u: between(-0.6, 0.62), v: between(-0.1, 0.62) })).sort((p, q) => p.v - q.v);
      for (const { u, v } of places) {
        const z = shape(u, v);
        if (z < 0.08 || z > 0.6) continue;
        const { picture, baseX, baseY } = tree();
        hillside.picture.paste(smaller(picture), Math.round(((u + 1) / 2) * wide + 2 - baseX / 2), Math.round(height + 4 + ((v + 1) / 2) * deep - z * height - baseY / 2));
      }
    }
    return hillside;
  };
}

/** Obrazek o połowę mniejszy, do drzew widocznych z daleka. */
function smaller(from: Picture): Picture {
  const to = new Picture(from.width >> 1, from.height >> 1);
  for (let y = 0; y < to.height; y++) for (let x = 0; x < to.width; x++) if (!from.isEmpty(x * 2 + 1, y * 2 + 1)) to.set(x, y, from.get(x * 2 + 1, y * 2 + 1));
  return to;
}

/** Wydma albo zaspa: długi grzbiet w kształcie rogala, łagodny z jednej strony, a stromy i zacieniony z drugiej. */
export function dune(colors: Ramp, tall = 1): () => Prop {
  return () => {
    const id = next() * 90;
    const [bow, crest] = [between(0.25, 0.6), between(-0.05, 0.15)];
    return mound({
      wide: between(110, 200),
      deep: between(56, 80),
      height: between(20, 32) * tall,
      soft: true,
      contrast: 0.5,
      shape: (u, v) => {
        const across = v + u * u * bow + u * 0.25 + (noise(u * 2.4 + id, 4) - 0.5) * 0.3 - 0.1;
        const ridge = across < crest ? smoothstep(-0.95, crest, across) : 1 - smoothstep(crest, crest + 0.42, across);
        return ridge * (1 - smoothstep(0.45, 0.96, Math.abs(u)));
      },
      colors: () => colors,
      grain: (x, y) => Math.sin(y * 1.1 + noise(x / 14, y / 9) * 7) * 0.035 + (random(x, y) - 0.5) * 0.06,
    });
  };
}

/** Hałda żwiru albo piasku. */
export function heap(colors: Ramp): () => Prop {
  return () => {
    const id = next() * 90;
    return mound({
      wide: between(56, 96),
      deep: between(34, 48),
      height: between(30, 48),
      contrast: 0.7,
      shape: (u, v) => Math.max(0, 1 - Math.hypot(u, v) * 1.05 - (noise(u * 3 + id, v * 3) - 0.5) * 0.3),
      colors: () => colors,
      grain: (x, y) => (random(x >> 1, y >> 1) - 0.5) * 0.4,
    });
  };
}

/** Brzoza: biały pień z ciemnymi kreskami i jasna, luźna korona. */
export function birch(...foliage: number[]): () => Prop {
  const leaves = ramp(...foliage);
  return () => {
    const height = Math.round(between(48, 62));
    const picture = new Picture(56, height + 14);
    const body = new Picture(56, height + 14);
    const base = height + 8;
    castShadow(picture, 34, base, 18, 5);
    for (let y = 0; y < height - 12; y++) {
      for (let i = 0; i < 5; i++) body.set(21 + i + Math.round(Math.sin(y / 14)), base - y, random(i >> 1, y >> 1) > 0.8 || y < 3 ? COAL[5]! : shade(WHITE, 0.8 - i * 0.16, i, y));
    }
    const crown = Array.from({ length: 46 }, (_, i): Ball => {
      const [angle, distance] = [i * 2.4, Math.sqrt(i / 46)];
      return { x: Math.cos(angle) * distance * 16, y: -height * 0.66 + Math.sin(angle) * distance * height * 0.34, z: (1 - distance) * 12, rx: between(3, 5.4), ry: between(3, 5), colors: leaves, fur: 0.7 };
    });
    drawBalls(body, crown, 24, base);
    // Między liśćmi prześwituje pień.
    for (let y = 16; y < 26; y++) if (random(3, y) > 0.4) for (let i = 0; i < 3; i++) body.set(22 + i, base - y - 8, shade(WHITE, 0.7 - i * 0.2, i, y));
    body.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(body, 0, 0);
    return { picture, baseX: 23, baseY: base };
  };
}

/** Choinka z bombkami, lampkami i gwiazdą. */
export function christmasTree(): Prop {
  const { picture, baseX, baseY } = conifer(ramp(0x06201c, 0x0e4c34, 0x2c8c4c, 0x84d088), true)();
  const lights = [RED, GOLD, BLUE, ramp(0x7c1c6c, 0xff6cd0, 0xffe0f8)];
  const balls: Ball[] = [];
  for (let i = 0; i < 26; i++) {
    const [x, y] = [Math.round(baseX + between(-20, 20)), Math.round(baseY - between(9, 60))];
    if (x > 2 && y > 2 && !picture.isEmpty(x, y) && !picture.isEmpty(x - 3, y) && !picture.isEmpty(x + 3, y) && picture.get(x, y)[1] > 30) balls.push({ x, y, z: 60, rx: 1.9, ry: 1.9, colors: lights[i % 4]!, shine: 0.5 });
  }
  drawBalls(picture, balls, 0, 0);
  let top = 0;
  while (picture.isEmpty(Math.round(baseX), top) && top < baseY) top++;
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.abs(x) * 1.9 + Math.abs(y) < 5.4 || Math.abs(y) * 1.9 + Math.abs(x) < 5.4) picture.set(Math.round(baseX) + x, top + 3 + y, GOLD[14 - Math.abs(x)]!);
  return { picture, baseX, baseY };
}

const SKIN = ramp(0x8c4c34, 0xf0b088, 0xffe4cc);

/** Mikołaj z workiem prezentów, macha ręką. */
export function santa(): Prop {
  const sack = ramp(0x4c2c10, 0xa87038, 0xe8bc80);
  const balls: Ball[] = [
    { x: 10, y: -11, z: -6, rx: 9, ry: 10, colors: sack, fur: 0.3 },
    { x: 11, y: -21, z: -4, rx: 3, ry: 2.4, colors: sack },
    ...[-3.4, 3.4].flatMap((x): Ball[] => [{ x, y: -2, z: 0, rx: 3.4, ry: 2.4, colors: COAL }, { x, y: -5, z: -1, rx: 3, ry: 3.4, colors: RED }]),
    { x: 0, y: -13, z: 0, rx: 9, ry: 9, colors: RED },
    { x: 0, y: -6.5, z: 2, rx: 8.6, ry: 2, colors: WHITE },
    { x: 0, y: -12, z: 5, rx: 8.4, ry: 1.4, colors: COAL },
    { x: 0, y: -12, z: 12, rx: 1.8, ry: 1.5, colors: GOLD },
    { x: -9, y: -21, z: 1, rx: 2.8, ry: 5, colors: RED },
    { x: -10, y: -26, z: 3, rx: 2.8, ry: 1.6, colors: WHITE },
    { x: -10, y: -29, z: 3, rx: 2.4, ry: 2.4, colors: ramp(0x0c4024, 0x20a058, 0x90ffb0) },
    { x: 8.5, y: -15, z: 4, rx: 2.8, ry: 4.6, colors: RED },
    { x: 0, y: -25, z: 3, rx: 5.4, ry: 5, colors: SKIN },
    { x: 0, y: -21, z: 8, rx: 5.8, ry: 4.6, colors: WHITE, fur: 0.4 },
    { x: 0, y: -24.6, z: 13, rx: 1.4, ry: 1.2, colors: ramp(0xa84838, 0xf09078, 0xffc8b4) },
    ...[-2, 2].map((x): Ball => ({ x, y: -26.4, z: 11, rx: 0.8, ry: 0.9, colors: COAL })),
    { x: 0, y: -29, z: 7, rx: 6, ry: 1.8, colors: WHITE },
    { x: 0, y: -32, z: 5, rx: 4.8, ry: 4, colors: RED },
    { x: 3, y: -35.6, z: 4, rx: 3.2, ry: 2.4, colors: RED },
    { x: 6.6, y: -34.6, z: 6, rx: 2, ry: 2, colors: WHITE },
  ];
  return fromBalls(46, 48, 43, balls, { x: 14, y: 5 }, 1.25);
}

/** Sanie pełne prezentów. */
export function sleigh(): Prop {
  const model = new Model(54, 24, 40);
  for (const y of [3, 21]) {
    model.box(-2, 50, y, y + 1.6, 0, 2, GOLD);
    model.balls(Array.from({ length: 9 }, (_, i): Ball => ({ x: Math.sin(i / 3) * 6, y: -i * 1.2, rx: 1.3, ry: 1.3, colors: GOLD })), 49, y + 1, 1);
    for (const x of [8, 36]) model.box(x, x + 2, y, y + 1.6, 2, 7, GOLD);
  }
  model.box(0, 44, 2, 23, 7, 17, RED);
  model.left(2, 42, 23.1, 9, 15, (u, v) => (v < 1 || v > 5 || Math.abs(((u + 4) % 8) - 4) + Math.abs(v - 3) < 2 ? GOLD[12]! : null));
  model.box(0, 5, 2, 23, 17, 28, RED);
  const paints = [BLUE, GOLD, ramp(0x0c4024, 0x20a058, 0x90ffb0), ramp(0x4c1c7c, 0xa05ce8, 0xe8d0ff), WHITE];
  for (const [i, [x, y, z]] of ([[8, 4, 17], [20, 5, 17], [32, 4, 17], [14, 12, 17], [27, 12, 17], [12, 6, 27], [25, 8, 26]] as const).entries()) {
    const size = between(8, 10);
    const [paint, ribbon] = [paints[i % 5]!, i % 5 === 4 ? RED : WHITE];
    model.box(x, x + size, y, y + size, z, z + size, paint);
    model.left(x + size * 0.38, x + size * 0.62, y + size, z, z + size, () => ribbon[14]!);
    model.right(x + size, y + size * 0.38, y + size * 0.62, z, z + size, () => ribbon[9]!);
    model.top(x + size * 0.38, x + size * 0.62, y, y + size, z + size, () => ribbon[17]!);
  }
  return model.done(12);
}

/** Wielbłąd z kolorowym siodłem. */
export function camel(): Prop {
  const fur = ramp(0x5c3414, 0xb8783c, 0xe8b878, 0xffe8c0);
  const saddle = pick([RED, BLUE, ramp(0x0c4038, 0x28a088, 0xb0ffe8)]);
  return beast(
    [
      ...legs([-9, -6, 5, 8], 13, fur),
      { x: 0, y: -15, rx: 11, ry: 5.4, colors: fur },
      { x: 0, y: -21, z: 1, rx: 4.8, ry: 5.4, colors: fur, fur: 0.4 },
      { x: 0, y: -19, z: 6, rx: 5.6, ry: 2, colors: saddle },
      { x: 0, y: -15, z: 6, rx: 4, ry: 3, colors: saddle },
      { x: 0, y: -13, z: 9, rx: 4, ry: 0.8, colors: GOLD },
      ...Array.from({ length: 9 }, (_, i): Ball => ({ x: 10 + Math.sin(i / 3) * 3.4, y: -15 - i * 1.5, z: -1, rx: 2.4 - i * 0.05, ry: 2, colors: fur })),
      { x: 14, y: -28, z: 1, rx: 4.4, ry: 2.6, colors: fur },
      { x: 17, y: -27, z: 2, rx: 2, ry: 1.8, colors: ramp(0x8c5c34, 0xd8a870, 0xffe8c0) },
      { x: 13.4, y: -29, z: 5, rx: 0.7, ry: 0.8, colors: COAL },
      { x: 11, y: -31, z: 0, rx: 1, ry: 1.6, colors: fur },
    ],
    1.6,
  );
}

/** Kamienny kot strażnik, który leży przed piramidą. */
export function stoneCat(): Prop {
  const stone = ramp(0x5c3414, 0xa86c2c, 0xe0a850, 0xf8d890, 0xfff4cc);
  const model = new Model(84, 34, 62);
  model.box(0, 84, 0, 34, 0, 8, stone);
  model.left(0, 84, 34.1, 0, 8, (u, v) => ((u % 12 < 1 || v < 1) ? stone[5]! : null));
  for (const y of [5, 21]) model.box(40, 78, y, y + 8, 8, 14, stone);
  // Tułów to rząd zachodzących na siebie brył od zadu do piersi.
  model.balls(Array.from({ length: 12 }, (_, i): Ball => ({ x: i * 2.6, y: i * 1.3 - (i / 11) * 3, z: i, rx: 13 - Math.sin(i / 3.6) * 1.6, ry: 11, colors: stone, fur: 0.2 })), 16, 17, 17);
  model.balls([{ x: 0, y: 0, rx: 9, ry: 8, colors: stone, fur: 0.2, shine: 0.1 }], 20, 27, 15);
  const paint = BLUE;
  model.balls(
    [
      { x: 0, y: -12, rx: 11, ry: 13, colors: stone, fur: 0.2 },
      ...Array.from({ length: 7 }, (_, i): Ball => ({ x: 0, y: -26 - i * 0.2, z: 4 + i * 0.1, rx: 12 - i, ry: 11 - i, colors: i % 2 ? paint : stone })),
      { x: 1, y: -27, z: 8, rx: 10, ry: 9, colors: stone, fur: 0.2 },
      ...[-6, 8].flatMap((x): Ball[] => Array.from({ length: 6 }, (_, i): Ball => ({ x: x + (x < 0 ? -i * 0.3 : i * 0.3), y: -34 - i * 1.3, z: 8, rx: 3.4 - i * 0.5, ry: 2, colors: stone }))),
      ...[-2.6, 5].flatMap((x): Ball[] => [{ x, y: -28, z: 17, rx: 1.9, ry: 1.3, colors: WHITE }, { x: x + 0.3, y: -28, z: 19, rx: 0.8, ry: 1.2, colors: COAL }]),
      { x: 1.4, y: -24.6, z: 19, rx: 1.4, ry: 1, colors: COAL },
      { x: 1.4, y: -22, z: 18, rx: 4, ry: 0.6, colors: ramp(0x5c3414, 0x8c5424, 0xa86c2c) },
      { x: 1, y: -14, z: 10, rx: 9, ry: 2, colors: GOLD },
    ],
    46,
    17,
    20,
  );
  return model.done(26);
}

/** Kałuża obok drogi, w której odbija się niebo. */
export function pond(colors: Ramp, rim: Ramp): () => Prop {
  return () => {
    const id = next() * 90;
    const [w, h] = [Math.round(between(36, 74)), Math.round(between(16, 30))];
    const picture = new Picture(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [u, v] = [(x / w) * 2 - 1, (y / h) * 2 - 1];
        const depth = 1 - Math.hypot(u, v) - noise(u * 2.4 + id, v * 2.4) * 0.45;
        if (depth < 0) continue;
        const wave = noise(x / 9 + noise(y / 10, x / 24) * 3, y / 2.6 + id);
        const ring = Math.abs(Math.hypot((x - w * 0.42) / 2, y - h * 0.5) - 4) < 0.6;
        picture.set(x, y, shade(depth < 0.07 ? rim : colors, depth < 0.07 ? 0.3 : 0.36 + (wave > 0.68 || ring ? 0.36 : 0) + (wave - 0.5) * 0.2, x, y));
      }
    }
    return { picture, baseX: w >> 1, baseY: h - 2 };
  };
}

/** Przechodzień pod parasolem. */
export function stroller(): Prop {
  const paint = pick([RED, BLUE, ramp(0x5c3c04, 0xf0b010, 0xfff0a0), ramp(0x7c1c6c, 0xff6cd0, 0xffe0f8), ramp(0x0c4038, 0x28c088, 0xb0ffe8)]);
  const coat = pick([paint, ramp(0x5c3c04, 0xf0b010, 0xfff0a0), ramp(0x1c2c54, 0x3c5c9c, 0x9cc0f0)]);
  const canopy = Array.from({ length: 7 }, (_, i): Ball => ({ x: 1 + (i - 3) * 3.4, y: -30 + Math.abs(i - 3) * 1.1, z: 6 - Math.abs(i - 3), rx: 3.6, ry: 5, colors: i % 2 ? WHITE : paint }));
  return fromBalls(
    38,
    42,
    37,
    [
      ...[-2, 2].flatMap((x): Ball[] => [{ x, y: -1.4, z: 1, rx: 2.4, ry: 1.6, colors: RUBBER }, { x, y: -4, z: 0, rx: 1.5, ry: 3, colors: ramp(0x101830, 0x2c4068, 0x5c78a0) }]),
      { x: 0, y: -10, z: 1, rx: 5, ry: 6, colors: coat },
      { x: 4, y: -13, z: 4, rx: 2, ry: 3, colors: coat },
      { x: 0, y: -18, z: 1, rx: 3.6, ry: 3.6, colors: SKIN },
      { x: 0, y: -20, z: 1, rx: 3.8, ry: 2.4, colors: BARK },
      ...Array.from({ length: 12 }, (_, i): Ball => ({ x: 5, y: -13 - i * 1.4, z: 4, rx: 0.7, ry: 0.9, colors: STEEL })),
      ...canopy,
      { x: 1, y: -36, z: 5, rx: 0.8, ry: 1.6, colors: STEEL },
    ],
    { x: 11, y: 4 },
    1.3,
  );
}

/** Rząd pachołków na poboczu. */
export function cones(): Prop {
  const orange = ramp(0x8c2c04, 0xf8681c, 0xffb478);
  const picture = new Picture(70, 34);
  for (let i = 0; i < 3; i++) {
    const [x, y] = [12 + i * 20, 24 + (i % 2) * 4];
    castShadow(picture, x + 5, y, 9, 2.6);
    drawBalls(picture, [{ x: 0, y: 0, z: -4, rx: 6, ry: 2, colors: COAL }, ...Array.from({ length: 13 }, (_, j): Ball => ({ x: 0, y: -j, z: j / 9, rx: 4.6 - j * 0.3, ry: 1.6, colors: j > 4 && j < 8 ? WHITE : orange }))], x, y);
  }
  return { picture, baseX: 32, baseY: 28 };
}

/** Bramki na autostradzie: dach nad budkami i szlabany. */
export function tollGate(): Prop {
  const model = new Model(40, 150, 56);
  model.box(0, 40, 0, 150, 0, 2, STEEL);
  for (let i = 0; i < 4; i++) {
    const y = 8 + i * 42;
    model.box(10, 28, y, y + 10, 2, 22, WHITE);
    model.right(28.1, y + 1.5, y + 8.5, 11, 19, (u, v) => shade(BLUE, 0.5 + (u + v) * 0.02, Math.floor(u), Math.floor(v)));
    model.left(12, 26, y + 10.1, 11, 19, (u, v) => shade(BLUE, 0.7 + (u + v) * 0.01, Math.floor(u), Math.floor(v)));
    if (i < 3) model.right(34, y + 12, y + 38, 9, 12, (u) => (Math.floor(u / 4) % 2 ? RED[9]! : WHITE[16]!));
  }
  model.box(4, 34, 0, 150, 36, 43, WHITE);
  for (const y of [2, 44, 86, 128]) model.box(17, 21, y + 8, y + 12, 22, 36, STEEL);
  model.box(4, 34, 0, 150, 36, 43, WHITE);
  model.right(34.1, 0, 150, 36, 43, (_u, v) => (v < 2 || v > 5 ? null : BLUE[9]!));
  for (let i = 0; i < 3; i++) model.right(34.2, 16 + i * 42, 32 + i * 42, 36, 43, (u, v) => (Math.abs(v - 3.5) + Math.abs(u - 8) * 0.7 < 4 ? toRgb(0x38f068) : INK));
  return model.done(26);
}

/** Łazik marsjański na sześciu kołach, z masztem i panelem. */
export function rover(): Prop {
  const model = new Model(46, 28, 46);
  for (const x of [5, 22, 39]) model.balls([{ x: 0, y: 0, rx: 5, ry: 5.4, colors: STEEL }, { x: 0, y: 0, z: 4, rx: 2.4, ry: 2.8, colors: COAL }], x, 27, 5);
  model.box(2, 42, 4, 24, 9, 17, WHITE);
  model.top(4, 26, 5, 23, 17.4, (u, v) => (u % 7 < 1 || v % 6 < 1 ? STEEL[14]! : shade(BLUE, 0.3 + (u + v) * 0.01, Math.floor(u), Math.floor(v))));
  model.box(34, 36, 12, 14, 17, 34, STEEL);
  model.box(31, 40, 9, 17, 34, 40, WHITE);
  model.right(40.1, 9, 17, 34, 40, (u, v) => (Math.hypot(((u + 0.2) % 4) - 2, v - 3) < 1.6 ? COAL[4]! : null));
  model.box(10, 12, 20, 22, 17, 28, GOLD);
  return model.done(16);
}

/** Zraszany deszczem przystanek z ławką i świecącą gablotą. */
export function busStop(): Prop {
  const model = new Model(50, 22, 40);
  model.box(0, 50, 0, 22, 0, 2, STEEL);
  const glass: Rgb = [170, 214, 232];
  model.left(3, 47, 4, 2, 30, (u, v) => (u % 14 < 1.2 || v > 26 ? STEEL[8]! : random(Math.floor(u), Math.floor(v / 3)) > 0.93 ? WHITE[18]! : glass));
  model.box(8, 34, 9, 14, 7, 9, BARK, 0.2);
  model.box(38, 46, 5, 9, 2, 27, STEEL);
  model.left(39, 45, 9.1, 6, 25, (u, v) => (Math.hypot(u - 3, v - 12) < 2.6 ? RED[10]! : toRgb(0xfff0b0)));
  for (const x of [3, 45]) model.box(x, x + 1.6, 17, 18.6, 2, 30, STEEL);
  model.box(0, 50, 1, 21, 30, 33, ramp(0x0c4038, 0x28a088, 0xb0ffe8));
  return model.done(16);
}

/** Kominek z kamieni albo kopiec, który pokazuje drogę w górach. */
export function signpost(): Prop {
  const model = new Model(22, 22, 44);
  model.box(9, 13, 9, 13, 0, 36, BARK, 0.15);
  model.left(-2, 20, 13.1, 24, 31, (u, v) => (u > 17 && Math.abs(v - 3.5) > (21 - u) * 1.1 ? null : v > 2 && v < 5 && u > 2 && u < 15 && random(Math.floor(u / 1.5), 3) > 0.35 ? COAL[3]! : shade(CREAM, 0.7, Math.floor(u), Math.floor(v))));
  model.right(13.1, 2, 24, 15, 22, (u, v) => (v > 2 && v < 5 && u > 4 && u < 18 && random(Math.floor(u / 1.5), 9) > 0.35 ? COAL[3]! : shade(ramp(0x3c1c0c, 0xa86838, 0xe8b078), 0.6, Math.floor(u), Math.floor(v))));
  cone(model, 7, 7, 8, 36, 5, RED);
  return model.done(14);
}
