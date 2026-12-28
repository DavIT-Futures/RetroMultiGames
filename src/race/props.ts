import { clamp, drawBalls, lightOn, noise, Picture, ramp, random, shade, smoothstep, toRgb, type Ball, type Ramp } from '../pixels';

/** Ozdoby wokół tras: drzewa, skały, domy, zwierzęta i wszystko, co stoi za płotem. */

/** Drzewo, kamień albo inna ozdoba. */
export interface Prop {
  picture: Picture;
  /** Punkt obrazka, który stoi na ziemi. */
  baseX: number;
  baseY: number;
}

export const INK = toRgb(0x0b0814);
export const BARK = ramp(0x1e0f0a, 0x4a2a18, 0x8a5a34, 0xc08a54);
export const WHITE = ramp(0x7c84a4, 0xd8dcec, 0xffffff);
export const CREAM = ramp(0x8a7c70, 0xe8dcc4, 0xfffaf0);
export const RED = ramp(0x4c0a18, 0xb81c28, 0xf0483c, 0xffb090);
export const BLUE = ramp(0x0c1c4c, 0x1c4cb8, 0x4a94f4, 0xb4dcff);
export const STEEL = ramp(0x23222c, 0x6d6a78, 0xb9b6c0, 0xffffff);
export const RUBBER = ramp(0x07070c, 0x1a1a22, 0x3c3c48, 0x7c7c8a);
const STONE = ramp(0x2c2a30, 0x5c5a60, 0x94928e, 0xd4d0c4);
const COAL = ramp(0x07070c, 0x20202c, 0x606070);

/** Bryła z kul, która stoi na ziemi w podanym punkcie. Skala powiększa ją razem z cieniem. */
function fromBalls(width: number, height: number, baseY: number, balls: Ball[], shadow: { x: number; y: number }, scale = 1): Prop {
  const [w, h, base] = [Math.ceil(width * scale), Math.ceil(height * scale), Math.round(baseY * scale)];
  const picture = new Picture(w, h);
  const scaled = balls.map((ball): Ball => ({
    ...ball,
    x: ball.x * scale,
    y: ball.y * scale,
    z: (ball.z ?? 0) * scale,
    rx: ball.rx * scale,
    ry: ball.ry * scale,
    rz: (ball.rz ?? Math.min(ball.rx, ball.ry)) * scale,
  }));
  drawBalls(picture, scaled, w / 2, base);
  picture.finish(INK, { x: 1, y: 1, alpha: 0.35 });
  const [sx, sy] = [shadow.x * scale, shadow.y * scale];
  const whole = new Picture(w + Math.ceil(sx), h);
  castShadow(whole, w / 2 + sx * 0.55, base - 1, sx, sy);
  whole.paste(picture, 0, 0);
  return { picture: whole, baseX: w / 2, baseY: base };
}

/** Miękki cień na ziemi. */
function castShadow(picture: Picture, centerX: number, centerY: number, rx: number, ry: number): void {
  for (let y = Math.floor(centerY - ry); y <= centerY + ry; y++) {
    for (let x = Math.floor(centerX - rx); x <= centerX + rx; x++) {
      const distance = Math.hypot((x - centerX) / rx, (y - centerY) / ry);
      if (distance < 1) picture.set(x, y, INK, 0.42 * smoothstep(1, 0.6, distance));
    }
  }
}

let seed = 0;
/** Kolejna stała liczba losowa: każda ozdoba wychodzi inna, ale zawsze taka sama. */
const next = () => random(++seed, 4711);
const between = (from: number, to: number) => from + next() * (to - from);
const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!;

/** Zaczyna losowanie od nowa, żeby każda trasa wyglądała zawsze tak samo. */
export function resetProps(): void {
  seed = 0;
}

/** Drzewo liściaste: korona z wielu kęp, każda oświetlona osobno, a między nimi prześwity cienia. */
export function leafyTree(...colors: number[]): () => Prop {
  const foliage = ramp(...colors);
  return () => {
    const size = between(17, 24);
    const squash = between(0.78, 0.95);
    const clumps = Array.from({ length: 54 }, (_, i): Ball => {
      const angle = i * 2.4;
      const distance = Math.sqrt(i / 54);
      const radius = between(2.6, 5.2) * (1.15 - distance * 0.35);
      return {
        x: Math.cos(angle) * distance * size * 0.94,
        y: -size * squash - 8 + Math.sin(angle) * distance * size * squash * 0.94,
        z: Math.sqrt(1 - distance ** 2) * size * 0.8,
        rx: radius,
        ry: radius * 0.86,
        colors: foliage,
        fur: 0.55,
      };
    });
    const trunk = Array.from({ length: 9 }, (_, i): Ball => ({ x: Math.sin(i) * 0.3, y: -i * 1.4, z: -20, rx: 2.8 - i * 0.12 + (i ? 0 : 1), ry: 1.6, colors: BARK, fur: 0.4 }));
    return fromBalls(
      64,
      62,
      57,
      [...trunk, { x: 0, y: -size * squash - 7, rx: size * 0.88, ry: size * squash * 0.86, rz: size * 0.7, colors: foliage.slice(0, 12), fur: 0.7 }, ...clumps],
      { x: 25, y: 11 },
      between(1.5, 1.9),
    );
  };
}

/** Świerk z piętrami gałęzi, zimą ze śniegiem na każdym z nich. */
export function conifer(colors: Ramp, snowy: boolean): () => Prop {
  return () => {
    const height = Math.round(between(68, 98));
    const [w, h] = [92, 118];
    const [cx, base] = [34, 112];
    const picture = new Picture(w, h);
    castShadow(picture, cx + 20, base - 1, 30, 11);
    const tree = new Picture(w, h);
    for (let y = -10; y < 1; y++) for (let x = -3; x < 4; x++) tree.set(cx + x, base + y, shade(BARK, 0.7 - x * 0.12, x + 8, y + 16));
    const tiers = Math.round(height / 13);
    for (let i = 0; i < height; i++) {
      const v = i / height;
      const tier = (v * tiers) % 1;
      const floor = Math.floor(v * tiers);
      const half = 1.5 + v * 20 + tier * 7.5;
      for (let x = -Math.ceil(half); x <= half; x++) {
        // Gałęzie kończą się pękami igieł, więc dół każdego piętra jest postrzępiony.
        const bunch = noise((x + 60) / 2.6, floor * 9 + 3);
        if (Math.abs(x) > half - bunch * 5) continue;
        const u = x / half;
        const droop = Math.round(Math.abs(u) ** 1.5 * 6 + (bunch - 0.5) * 5 * tier);
        let light = 0.66 - u * 0.36 - tier * 0.4 + (bunch - 0.5) * 0.5 + (random(x + 90, i) - 0.5) * 0.18;
        const isSnow = snowy && tier < 0.5 - u * 0.2 + (bunch - 0.5) * 0.5;
        if (isSnow) light = 1 - Math.max(0, u) * 0.55 - tier * 0.5;
        tree.set(cx + x, base - 8 - height + i + droop, shade(isSnow ? WHITE : colors, light, x + 64, i));
      }
    }
    tree.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(tree, 0, 0);
    return { picture, baseX: cx, baseY: base };
  };
}

export function palm(): Prop {
  const frond = ramp(0x062a20, 0x0f6438, 0x3cae3c, 0xb4ec5c, 0xf0ffb0);
  const lean = between(-9, 9);
  const trunk = Array.from({ length: 48 }, (_, i): Ball => {
    const t = i / 47;
    return { x: lean * t * t, y: -t * 38, z: -20, rx: 2.5 - t * 0.9 + (i % 3 ? 0 : 0.35), ry: 1.1, colors: BARK, fur: 0.3 };
  });
  const turn = next();
  const fronds = Array.from({ length: 11 }, (_, i) => {
    const angle = ((i + turn) / 11) * Math.PI * 2;
    const reach = between(17, 22);
    return Array.from({ length: 22 }, (_, j): Ball => {
      const t = j / 21;
      // Liść jest pierzasty: co drugi listek krótszy.
      const width = (Math.sin((t * 0.86 + 0.1) * Math.PI) * 2.7 + 0.4) * (j % 2 ? 1 : 0.62);
      return {
        x: lean + Math.cos(angle) * t * reach,
        y: -39 + Math.sin(angle) * t * 12 - Math.sin(t * Math.PI) * 5 + t * t * 8,
        z: 10 - t * 6 + Math.sin(angle) * 3,
        rx: width,
        ry: width * 0.85,
        colors: frond,
        fur: 0.7,
      };
    });
  }).flat();
  const nuts = [-2.4, 0.4, 2.6].map((x): Ball => ({ x: lean + x, y: -35.5, z: 13, rx: 1.8, ry: 1.9, colors: BARK, shine: 0.4 }));
  return fromBalls(64, 68, 63, [...trunk, ...fronds, ...nuts], { x: 21, y: 8 }, between(1.5, 1.8));
}

export function cactus(): Prop {
  const green = ramp(0x0e2c1c, 0x2a6a32, 0x6cae48, 0xd8f090);
  const height = between(24, 34);
  const column = (x: number, from: number, to: number, radius: number): Ball[] =>
    Array.from({ length: Math.ceil(from - to) }, (_, i) => ({ x, y: -to - i - 0.5, rx: radius, ry: radius, colors: green, shine: 0.2 }));
  const arm = (side: 1 | -1): Ball[] => {
    const y = between(9, 16);
    const reach = Array.from({ length: 8 }, (_, i): Ball => ({ x: side * (i + 1), y: -y, z: -1, rx: 2.4, ry: 2.4, colors: green }));
    return [...reach, ...column(side * 8.5, y + between(6, 13), y, 2.6)];
  };
  const flower = ramp(0xb01c5c, 0xff6aa8, 0xffe0ec);
  const scale = between(1.4, 1.9);
  const prop = fromBalls(36, 48, 44, [...column(0, height, 0, 4.2), ...arm(1), ...(next() > 0.25 ? arm(-1) : []), { x: 0.6, y: -height - 3.6, z: 5, rx: 1.8, ry: 1.4, colors: flower }], { x: 17, y: 5 }, scale);
  // Żebra i kolce w pionowych rządkach.
  for (let y = 4; y < prop.baseY - 2; y++) {
    for (const x of [-2.6, 0.2, 2.6, -8.4, 8.4]) {
      const px = Math.round(prop.baseX + x * scale);
      if (prop.picture.isEmpty(px, y) || prop.picture.isEmpty(px - 2, y) || prop.picture.isEmpty(px + 2, y)) continue;
      prop.picture.set(px, y, y % 5 ? green[2]! : [255, 255, 224], y % 5 ? 0.45 : 0.8);
    }
  }
  return prop;
}

/** Sterta głazów. Na wierzchu mogą mieć śnieg albo mech. */
export function boulder(colors: Ramp, cover?: Ramp): () => Prop {
  return () => {
    const size = between(8, 15);
    const lumps = Array.from({ length: 7 }, (): Ball => {
      const radius = size * between(0.4, 0.78);
      return { x: between(-0.85, 0.85) * size, y: -size * 0.5 + between(-0.45, 0.4) * size, z: next() * size * 0.5, rx: radius, ry: radius * 0.8, colors, fur: 0.45 };
    });
    const prop = fromBalls(52, 36, 29, [{ x: 0, y: -size * 0.42, rx: size, ry: size * 0.6, colors, fur: 0.4 }, ...lumps], { x: 14, y: 6 }, between(1.3, 1.9));
    if (cover) coverTop(prop.picture, cover, 5);
    return prop;
  };
}

/** Kładzie śnieg albo mech na wszystkim, co jest zwrócone do góry. */
function coverTop(picture: Picture, cover: Ramp, depth: number): void {
  for (let x = 1; x < picture.width - 1; x++) {
    let from = 0;
    while (from < picture.height && (picture.isEmpty(x, from) || picture.isEmpty(x, from + 1))) from++;
    const thick = depth * (0.5 + noise(x / 5, 3));
    for (let i = 1; i < thick && from + i < picture.height - 4; i++) picture.set(x, from + i, shade(cover, 0.95 - (i / thick) * 0.45, x, from + i));
  }
}

export function bush(foliage: Ramp, berry?: Ramp): () => Prop {
  return () => {
    const clumps = Array.from({ length: 22 }, (): Ball => {
      const radius = between(2, 4.2);
      return { x: between(-9, 9), y: -between(3, 11), z: next() * 5, rx: radius, ry: radius * 0.9, colors: foliage, fur: 0.55 };
    });
    const berries = berry ? Array.from({ length: 12 }, (): Ball => ({ x: between(-9, 9), y: -between(3, 12), z: 9, rx: 1.1, ry: 1.1, colors: berry })) : [];
    return fromBalls(32, 24, 20, [{ x: 0, y: -6, rx: 10, ry: 6, colors: foliage.slice(0, 12), fur: 0.5 }, ...clumps, ...berries], { x: 10, y: 5 }, between(1.3, 1.8));
  };
}

/** Kryształ, sopel lodu albo ostra skała: dwie ściany, jasna i ciemna. */
export function spikes(...colors: number[]): () => Prop {
  const crystal = ramp(...colors);
  return () => {
    const [w, h] = [96, 100];
    const picture = new Picture(w, h);
    const [cx, base] = [40, 90];
    castShadow(picture, cx + 16, base, 34, 9);
    const crystals = new Picture(w, h);
    const count = 5 + Math.floor(next() * 3);
    // Od tylnych do przednich, żeby bliższe zasłaniały dalsze.
    for (let i = 0; i < count; i++) {
      const place = ((i * 3) % count) / (count - 1) - 0.5;
      const x0 = cx + place * 46;
      const front = Math.round((i / count) * 7);
      const height = (1 - Math.abs(place) * 1.3) * 52 + between(14, 30);
      const lean = place * 16;
      const half = between(5, 9);
      for (let j = 0; j < height; j++) {
        const t = j / height;
        const width = half * (t > 0.62 ? (1 - t) / 0.38 : 0.86 + t * 0.22);
        for (let x = -Math.ceil(width); x <= width; x++) {
          if (Math.abs(x) > width) continue;
          const face = x < -width * 0.25 ? 0.8 : x < width * 0.4 ? 0.52 : 0.2;
          const px = Math.round(x0 + lean * t + x);
          const flaw = noise(px / 5 + i * 7, j / 9) > 0.68 ? 0.1 : 0;
          crystals.set(px, base + front - 4 - j, shade(crystal, face + t * 0.24 + flaw + (Math.abs(x + width * 0.25) < 0.7 ? 0.3 : 0), px, j + 64));
        }
      }
    }
    crystals.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(crystals, 0, 0);
    return { picture, baseX: cx, baseY: base };
  };
}

/** Skała z poziomymi warstwami: ostaniec na pustyni albo stożek wulkanu, gdy zwęża się ku górze. */
export function mesa(colors: Ramp, { taper = 0.24, glow }: { taper?: number; glow?: Ramp } = {}): () => Prop {
  return () => {
    const half = Math.round(between(52, 74));
    const height = Math.round(between(62, 96));
    const deep = 0.34;
    const [w, h] = [half * 2 + 44, Math.ceil(height + half * deep * 2 + 12)];
    const picture = new Picture(w, h);
    const [cx, base] = [half + 4, h - Math.ceil(half * deep) - 5];
    castShadow(picture, cx + 26, base + 3, half + 14, half * deep + 4);
    const rock = new Picture(w, h);
    const id = next() * 90;
    const radiusAt = (t: number, angle: number) => half * (1 - t * taper) * (0.9 + noise(angle * 1.9 + id, t * 3 + 4) * 0.2);
    for (let j = 0; j <= height; j++) {
      const t = j / height;
      const layer = Math.floor(j / 6 + noise(j / 9, id) * 2);
      for (let x = -half - 4; x <= half + 4; x++) {
        const angle = Math.asin(clamp(x / (half * (1 - t * taper)), -1, 1));
        const radius = radiusAt(t, angle);
        if (Math.abs(x) > radius) continue;
        const u = x / radius;
        const y = base - j + Math.sqrt(1 - u * u) * radius * deep;
        // Pionowe żleby i warstwy o różnej barwie.
        const gully = noise(angle * 7 + id, t * 1.4) - 0.5;
        const light = 0.56 - u * 0.36 + gully * 0.6 + (random(layer, 9) - 0.5) * 0.2 + (random(x + 99, j) - 0.5) * 0.08;
        for (let i = 0; i < 2; i++) rock.set(cx + x, Math.round(y) - i, shade(colors, light, x + 99, j + i));
      }
    }
    // Płaski wierzch, a w wulkanie krater z lawą.
    const top = 1 - taper;
    for (let y = -Math.ceil(half * deep); y <= half * deep; y++) {
      for (let x = -half; x <= half; x++) {
        const distance = Math.hypot(x, y / deep) / radiusAt(1, Math.atan2(y, x) / 2) ;
        if (distance > 1) continue;
        const isLava = glow && distance < 0.72;
        const light = isLava ? 0.95 - distance * 0.6 + (noise(x / 4, y / 3) - 0.5) * 0.4 : 0.84 - distance * 0.1 * top + (noise(x / 7 + id, y / 4) - 0.5) * 0.24;
        rock.set(cx + x, base - height + y, shade(isLava ? glow : colors, light, x + 99, y + 99));
      }
    }
    rock.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(rock, 0, 0);
    return { picture, baseX: cx, baseY: base + Math.round(half * deep) };
  };
}

interface House {
  half: number;
  wall: number;
  gable: number;
  /** Jak daleko dach ciągnie się w głąb. */
  depth: number;
  walls: Ramp;
  roof: Ramp;
  trim?: Ramp;
  snowy?: boolean;
  /** Świecące okna. */
  lit?: boolean;
  /** Pale, na których stoi dom. */
  stilts?: number;
  /** Duże wrota zamiast drzwi. */
  barn?: boolean;
}

/** Dom widziany od szczytu: jasna połać dachu z lewej, ciemna z prawej, a z przodu ściana z drzwiami i oknami. */
export function house({ walls, roof, trim = WHITE, snowy, lit, barn, ...size }: House): () => Prop {
  const [half, wall, gable, depth, stilts] = [size.half, size.wall, size.gable, size.depth, size.stilts ?? 0].map((value) => Math.round(value * 1.3)) as [number, number, number, number, number];
  return () => {
    const reach = half + 5;
    const [w, h] = [reach * 2 + 40, wall + gable + depth + stilts + 22];
    const picture = new Picture(w, h);
    const [cx, base] = [reach + 3, h - 6];
    const foot = base - stilts;
    // Cień leży w prawo od ściany i ma jej kształt.
    for (let y = 0; y < depth * 0.75 + 5; y++) {
      const length = 30 - y * 0.12;
      for (let x = 0; x < length; x++) picture.set(cx + half + x - 1, base + 1 - y + Math.round(x * 0.12), INK, 0.4 * smoothstep(length, length - 7, x));
    }
    const body = new Picture(w, h);
    if (stilts) for (const x of [-half + 3, -half / 3, half / 3, half - 5]) for (let y = 0; y < stilts; y++) for (let i = 0; i < 4; i++) body.set(Math.round(cx + x + i), foot + y, shade(BARK, 0.7 - i * 0.16 - (y < 4 ? 0.3 : 0), i, y));
    const topAt = (x: number) => foot - wall - gable * (1 - Math.abs(x) / reach);
    for (let x = -half; x <= half; x++) {
      for (let y = Math.round(topAt(x)); y < foot; y++) {
        const plank = (x + 200) % 6 === 0 ? -0.16 : 0;
        const under = y - topAt(x) < 7 ? -0.26 : 0;
        body.set(cx + x, y, shade(walls, 0.72 - ((x + half) / half) * 0.09 + plank + under + (random(x + 99, y) - 0.5) * 0.1, x + 99, y));
      }
    }
    const pane = (x: number, y: number, pw: number, ph: number) => {
      body.fill(cx + x - 2, y - 2, pw + 4, ph + 4, trim[15]!);
      for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) body.set(cx + x + i, y + j, lit ? toRgb(j < ph / 3 ? 0xfff0a8 : 0xffc860) : shade(BLUE, 0.2 + (i - j + ph) * 0.045, i, j));
      body.fill(cx + x + (pw >> 1), y, 1, ph, trim[13]!);
      body.fill(cx + x, y + (ph >> 1), pw, 1, trim[13]!);
    };
    const doorHeight = Math.min(wall - 3, barn ? 26 : 19);
    const doorHalf = barn ? 11 : 5;
    body.fill(cx - doorHalf - 2, foot - doorHeight - 2, doorHalf * 2 + 4, doorHeight + 2, trim[14]!);
    for (let y = 0; y < doorHeight; y++) for (let x = -doorHalf; x < doorHalf; x++) body.set(cx + x, foot - doorHeight + y, shade(barn ? walls : BARK, 0.34 + (x % 4 ? 0 : -0.14), x + 99, y));
    if (barn) for (let i = 0; i < doorHeight; i++) for (const side of [1, -1]) body.fill(Math.round(cx + side * (doorHalf - 1 - (i / doorHeight) * (doorHalf * 2 - 2))), foot - doorHeight + i, 2, 1, trim[15]!);
    else body.set(cx + 3, foot - 9, [255, 220, 90]);
    if (half > 22) for (const side of [-1, 1]) pane(Math.round(side * (half * 0.62) - 4), foot - Math.min(wall - 5, 22), 9, 10);
    pane(-3, Math.round(foot - wall - gable * 0.42), 7, 7);

    for (let x = -reach; x <= reach; x++) {
      const edge = topAt(x);
      for (let d = -2; d <= depth; d++) {
        const y = Math.round(edge - d);
        const isEave = d < 1;
        const row = Math.abs(x) % 5 === 0 ? -0.16 : 0;
        const tile = (d + (Math.floor(Math.abs(x) / 5) % 2) * 4) % 8 === 0 ? -0.12 : 0;
        const light = (x < 0 ? 0.74 : 0.34) + row + tile + (random(x + 99, d + 9) - 0.5) * 0.1;
        const hasSnow = snowy && noise(x / 11 + 20, d / 9) > 0.1 && !isEave;
        body.set(cx + x, y, hasSnow ? shade(WHITE, x < 0 ? 0.92 : 0.45, x + 99, d + 9) : shade(isEave ? trim : roof, isEave ? 0.7 : light, x + 99, d + 9));
      }
      if (snowy) for (let i = 0; i < 2 + noise(x / 3, 40) * 5; i++) body.set(cx + x, Math.round(edge) + i, shade(WHITE, 0.95 - i * 0.07, x + 99, i));
    }
    // Komin.
    if (!barn) {
      const chimney = Math.round(half * 0.45);
      const y = Math.round(topAt(chimney) - depth * 0.6);
      for (let j = -15; j < 3; j++) for (let i = 0; i < 9; i++) body.set(cx + chimney + i, y + j, shade(j < -12 ? COAL : j < -9 && snowy ? WHITE : STONE, 0.72 - i * 0.06 - (j % 4 ? 0 : 0.2), i, j + 20));
    }
    body.finish(INK, { x: 1, y: 1, alpha: 0.3 });
    picture.paste(body, 0, 0);
    return { picture, baseX: cx, baseY: base };
  };
}

/** Okrągła wieża w pasy, na przykład latarnia morska. */
function drawTower(picture: Picture, cx: number, base: number, height: number, from: number, to: number, bands: [Ramp, Ramp], band: number): void {
  for (let j = 0; j < height; j++) {
    const radius = from + (to - from) * (j / height);
    const colors = bands[Math.floor(j / band) % 2]!;
    for (let x = -Math.ceil(radius); x <= radius; x++) {
      const u = x / radius;
      if (Math.abs(u) > 1) continue;
      const y = Math.round(base - j + Math.sqrt(1 - u * u) * radius * 0.35);
      const light = 0.72 - u * 0.36 - Math.max(0, -u - 0.6) * 0.5 + (random(x + 60, j) - 0.5) * 0.08;
      picture.set(cx + x, y, shade(colors, light, x + 60, j));
      if (!j) for (let i = 0; i < 2; i++) picture.set(cx + x, y - i, shade(colors, light - 0.2, x + 60, i));
    }
  }
}

export function lighthouse(): Prop {
  const [w, h] = [96, 158];
  const picture = new Picture(w, h);
  const [cx, base] = [36, 144];
  castShadow(picture, cx + 26, base + 2, 34, 10);
  const tower = new Picture(w, h);
  drawBalls(tower, Array.from({ length: 12 }, (): Ball => ({ x: between(-24, 24), y: between(-3, 8), rx: between(5, 9), ry: between(4, 7), colors: STONE, fur: 0.4 })), cx, base);
  drawTower(tower, cx, base - 2, 98, 18, 11, [WHITE, RED], 20);
  for (let j = 0; j < 5; j++) for (let x = -15; x <= 15; x++) tower.set(cx + x, base - 100 - j + Math.round(Math.sqrt(1 - (x / 16) ** 2) * 5), shade(STEEL, 0.75 - x * 0.02 - j * 0.05, x + 30, j));
  for (let j = 0; j < 14; j++) for (let x = -8; x <= 8; x++) tower.set(cx + x, base - 102 - j, x % 5 === 0 ? STEEL[6]! : toRgb(j > 5 ? 0xfff4b8 : 0xffd860));
  drawBalls(tower, [{ x: 0, y: -118, rx: 10, ry: 7, colors: RED, shine: 0.6 }, { x: 0, y: -127, rx: 1.6, ry: 3, colors: STEEL }], cx, base);
  tower.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(tower, 0, 0);
  return { picture, baseX: cx, baseY: base + 6 };
}

export function windmill(): Prop {
  const [w, h] = [118, 142];
  const picture = new Picture(w, h);
  const [cx, base] = [52, 130];
  castShadow(picture, cx + 24, base + 1, 36, 10);
  const mill = new Picture(w, h);
  drawTower(mill, cx, base, 66, 22, 14, [CREAM, CREAM], 99);
  mill.fill(cx - 5, base - 13, 11, 19, BARK[5]!);
  mill.fill(cx - 4, base - 40, 8, 9, toRgb(0x2c4a7c));
  drawBalls(mill, [{ x: 0, y: -68, rx: 17, ry: 12, colors: RED, fur: 0.4 }], cx, base);
  // Śmigła z kratownicą i płótnem.
  const hub = base - 66;
  for (let blade = 0; blade < 4; blade++) {
    const angle = blade * (Math.PI / 2) + 0.42;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    for (let i = 4; i < 50; i += 0.5) {
      for (let side = -1; side <= 11; side += 0.5) {
        const isFrame = side < 1 || side > 10 || Math.floor(i) % 8 === 0;
        if (side > 1 && i < 12) continue;
        mill.set(Math.round(cx + dx * i - dy * side), Math.round(hub + dy * i + dx * side), isFrame ? BARK[7]! : CREAM[blade % 2 ? 15 : 18]!);
      }
    }
  }
  drawBalls(mill, [{ x: 0, y: -66, rx: 4, ry: 4, colors: BARK, shine: 0.5 }], cx, base);
  mill.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(mill, 0, 0);
  return { picture, baseX: cx, baseY: base + 6 };
}

const beast = (balls: Ball[], scale: number): Prop => fromBalls(40, 30, 26, next() > 0.5 ? balls : balls.map((ball) => ({ ...ball, x: -ball.x })), { x: 11, y: 4 }, scale);
const legs = (places: number[], length: number, colors: Ramp): Ball[] => places.flatMap((x) => Array.from({ length }, (_, i): Ball => ({ x, y: -i, z: -4, rx: 1, ry: 1, colors })));

export function sheep(): Prop {
  const wool = Array.from({ length: 16 }, (): Ball => ({ x: between(-6, 6), y: -between(6, 12), z: next() * 4, rx: between(2.2, 3.4), ry: between(2, 3), colors: WHITE, fur: 0.4 }));
  return beast([...legs([-5, -2, 3, 5], 5, COAL), ...wool, { x: 9.5, y: -10, z: 5, rx: 2.8, ry: 2.4, colors: COAL }], 1.15);
}

export function cow(): Prop {
  const spots = Array.from({ length: 5 }, (): Ball => ({ x: between(-8, 6), y: -between(8, 13), z: 5.4, rx: between(1.6, 3), ry: between(1.4, 2.4), colors: COAL }));
  return beast(
    [
      ...legs([-8, -5, 5, 8], 7, WHITE),
      { x: 0, y: -11, rx: 11, ry: 5.6, colors: WHITE },
      ...spots,
      { x: 13, y: -15, z: 4, rx: 3.6, ry: 3, colors: WHITE },
      { x: 15.6, y: -14, z: 6, rx: 2, ry: 1.8, colors: ramp(0xa05868, 0xf0a8b0, 0xffe0e0) },
      { x: 11, y: -18, z: 5, rx: 1.8, ry: 1, colors: COAL },
    ],
    1.35,
  );
}

export function penguin(): Prop {
  const one = (x: number, y: number): Ball[] => [
    { x, y: y - 7, rx: 4, ry: 6.6, colors: COAL, shine: 0.4 },
    { x: x + 0.6, y: y - 6.4, z: 3, rx: 2.6, ry: 5, colors: WHITE },
    { x, y: y - 14, z: 1, rx: 3, ry: 2.8, colors: COAL, shine: 0.4 },
    { x: x + 1.6, y: y - 13.4, z: 4.5, rx: 1.8, ry: 0.8, colors: ramp(0xb05808, 0xffb030, 0xffe8a0) },
  ];
  return fromBalls(44, 28, 23, [...one(-8, -3), ...one(8, -2), ...one(0, 2)], { x: 10, y: 4 }, 1.25);
}

/** Wieżowiec z oświetlonymi oknami i neonem. */
export function building(): Prop {
  const walls = pick([ramp(0x0c0a28, 0x2a2260, 0x5846a0, 0x9080d8), ramp(0x07141f, 0x183c5a, 0x347898, 0x80c8dc), ramp(0x180a24, 0x4c2458, 0x8c4488, 0xd890c8)]);
  const neon = toRgb(pick([0xff3cb4, 0x38f0f0, 0xffd23c, 0x7cff5c]));
  const width = 58 + Math.floor(next() * 5) * 8;
  const wall = 62 + Math.floor(next() * 7) * 12;
  const roof = 34;
  const picture = new Picture(width + 34, wall + roof + 8);
  const top = roof + 2;
  for (let y = 14; y < wall + roof; y++) for (let x = 0; x < 30; x++) picture.set(width + x, y + 4, INK, 0.5 * smoothstep(30, 20, x));
  const body = new Picture(width + 34, wall + roof + 8);
  for (let y = 0; y < roof; y++) {
    for (let x = 0; x < width; x++) {
      const isEdge = x < 3 || x >= width - 3 || y < 3 || y >= roof - 3;
      body.set(x, y + 2, shade(walls, isEdge ? 0.95 : 0.46 + (random(x, y) - 0.5) * 0.12 - (x < 6 || y < 6 ? 0.16 : 0), x, y));
    }
  }
  // Na dachu klimatyzatory, a czasem zbiornik albo lądowisko.
  const extra = Math.floor(next() * 3);
  if (extra === 0) {
    for (let y = -9; y <= 9; y++) for (let x = -13; x <= 13; x++) if (Math.abs(Math.hypot(x, y * 1.4) - 11) < 1.4 || ((Math.abs(x) === 4 || Math.abs(x) === 5) && Math.abs(y) < 5) || (y === 0 && Math.abs(x) < 5)) body.set((width >> 1) + x, 18 + y, [255, 214, 90]);
  } else {
    for (let i = 0; i < 3; i++) {
      const x = 9 + i * ((width - 24) / 3);
      body.fill(Math.round(x), 12, 13, 12, shade(STEEL, 0.3, 0, 0));
      body.fill(Math.round(x), 9, 13, 8, shade(STEEL, 0.62, 0, 0));
      body.fill(Math.round(x) + 3, 11, 7, 4, walls[2]!);
    }
    if (extra === 1) drawBalls(body, [{ x: width - 16, y: 11, rx: 8, ry: 7, colors: STEEL, shine: 0.5 }], 0, 0);
  }
  for (let y = 0; y < wall; y++) for (let x = 0; x < width; x++) body.set(x, top + y, shade(walls, 0.42 - (x / width) * 0.22 - (y < 4 ? 0.14 : 0) + (x % 10 === 0 ? 0.08 : 0), x, y));
  for (let y = 22; y < wall - 14; y += 11) {
    for (let x = 5; x < width - 7; x += 10) {
      const isLit = next() > 0.4;
      const glass = isLit ? toRgb(next() > 0.25 ? 0xffe08a : 0x9ae8ff) : walls[3]!;
      body.fill(x, top + y, 6, 7, glass);
      body.fill(x, top + y, 6, 1, INK, 0.4);
      if (isLit) body.fill(x, top + y + 7, 6, 2, glass, 0.3);
      else body.fill(x + 1, top + y + 1, 1, 5, walls[10]!);
    }
  }
  // Sklep na parterze i neon nad oknami z odblaskiem na ścianie.
  body.fill(4, top + wall - 13, width - 8, 11, toRgb(0xffd890));
  for (let x = 4; x < width - 4; x += 9) body.fill(x, top + wall - 13, 1, 11, walls[2]!);
  for (let x = 2; x < width - 2; x++) for (let y = 0; y < 4; y++) body.set(x, top + wall - 17 + y, x % 10 < 5 ? neon : [240, 240, 250], 1 - y * 0.12);
  body.fill(4, top + 4, width - 8, 14, neon, 0.2);
  for (let x = 8; x < width - 8; x++) if (x % 11 < 8) body.fill(x, top + 7, 1, x % 11 < 2 || x % 11 > 5 ? 8 : 2 + (x % 3), neon);
  body.fill(6, top + 17, width - 12, 1, neon);
  body.finish(INK, { x: 0, y: 0, alpha: 0 });
  picture.paste(body, 0, 0);
  return { picture, baseX: width / 2, baseY: top + wall };
}

/** Rząd zaparkowanych aut. */
export function parkedCars(): Prop {
  const count = 2 + Math.floor(next() * 3);
  const picture = new Picture(count * 25 + 12, 48);
  for (let car = 0; car < count; car++) {
    const paint = pick([RED, BLUE, WHITE, ramp(0x5c3c04, 0xe0a010, 0xfff0a0), ramp(0x0c4038, 0x28a088, 0xb0ffe8)]);
    const left = 3 + car * 25;
    picture.fill(left + 3, 8, 21, 38, INK, 0.4);
    for (let y = 0; y < 38; y++) {
      for (let x = 0; x < 19; x++) {
        if (Math.min(x, 18 - x) + Math.min(y, 37 - y) < 3) continue;
        const isGlass = (y > 9 && y < 15) || (y > 27 && y < 31);
        const light = isGlass ? 0.25 + (x - y + 40) * 0.008 : 0.72 - x * 0.018 - (y > 14 && y < 28 ? -0.14 : 0.06);
        picture.set(left + x, 3 + y, shade(isGlass ? BLUE : paint, light, x, y));
      }
    }
    for (const x of [2, 13]) {
      picture.fill(left + x, 4, 4, 2, [255, 246, 190]);
      picture.fill(left + x, 38, 4, 2, [255, 60, 60]);
    }
  }
  return { picture, baseX: (count * 25) / 2, baseY: 43 };
}

export function lamp(): Prop {
  const picture = new Picture(40, 46);
  for (let y = 26; y < 46; y++) {
    for (let x = 0; x < 40; x++) {
      const glow = 1 - Math.hypot((x - 20) / 19, (y - 36) / 10);
      if (glow > 0) picture.set(x, y, [255, 214, 140], glow * 0.42);
    }
  }
  for (let y = 8; y < 37; y++) for (let x = 0; x < 2; x++) picture.set(19 + x, y, shade(STEEL, 0.6 - x * 0.35, x, y));
  drawBalls(picture, [{ x: 20, y: 7, rx: 4, ry: 3.6, colors: ramp(0xffa030, 0xffe08a, 0xffffff) }], 0, 0);
  return { picture, baseX: 20, baseY: 36 };
}

/** Beczka siana zwinięta w rulon, z widocznymi słojami. */
export function haystack(): Prop {
  const straw = ramp(0x5a3408, 0xb8801c, 0xf0c84a, 0xfff2a8);
  const prop = fromBalls(40, 28, 24, [...Array.from({ length: 12 }, (_, i): Ball => ({ x: i * 0.9 - 3, y: -9 - i * 0.25, z: -i, rx: 9, ry: 8.6, colors: straw, fur: 1 }))], { x: 15, y: 6 }, 1.7);
  for (let i = 0; i < 90; i++) {
    const angle = i * 0.2;
    prop.picture.set(Math.round(prop.baseX - 5 + Math.cos(angle) * i * 0.14), Math.round(prop.baseY - 15 + Math.sin(angle) * i * 0.14), straw[4]!, 0.7);
  }
  return prop;
}

/** Pole w równych rządkach, widziane pod skosem. */
export function cropField(colors: Ramp): () => Prop {
  return () => {
    const [w, h, lean] = [178, 104, 26];
    const picture = new Picture(w + lean, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const edge = Math.min(x, w - 1 - x, y * 1.4, (h - 1 - y) * 1.4) - noise(x / 7, y / 6) * 5;
        if (edge < 0) continue;
        const row = (x + noise(x / 30, y / 24) * 4) % 9;
        const isFurrow = edge < 4 || row < 2.6;
        const plant = 0.42 + Math.sin((row / 9) * Math.PI) * 0.34 - row * 0.02 + (noise(x / 2.4, y / 3) - 0.5) * 0.5;
        const left = Math.round(x + (1 - y / h) * lean);
        picture.set(left, y, shade(isFurrow ? BARK : colors, isFurrow ? 0.4 + (random(x, y) - 0.5) * 0.24 : plant, left, y));
      }
    }
    return { picture, baseX: (w + lean) / 2, baseY: h - 2 };
  };
}

/** Łata kwiatów w trawie. */
export function flowers(...colors: number[]): () => Prop {
  return () => {
    const picture = new Picture(62, 40);
    for (let i = 0; i < 46; i++) {
      const [angle, distance] = [next() * 6.28, Math.sqrt(next())];
      const x = Math.round(30 + Math.cos(angle) * distance * 27);
      const y = Math.round(18 + Math.sin(angle) * distance * 14);
      const color = toRgb(pick(colors));
      picture.fill(x, y + 1, 1, 4, [30, 90, 40]);
      picture.set(x + 1, y + 3, [60, 130, 50]);
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) picture.set(x + dx, y + dy, color);
      picture.set(x, y, [255, 240, 150]);
    }
    return { picture, baseX: 30, baseY: 32 };
  };
}

export function snowman(): Prop {
  const coal = ramp(0x07070c, 0x20202c, 0x606070);
  return fromBalls(
    34,
    44,
    40,
    [
      { x: 0, y: -7, rx: 9, ry: 8, colors: WHITE },
      { x: 0, y: -18, z: 1, rx: 6.6, ry: 6, colors: WHITE },
      { x: 0, y: -27, z: 2, rx: 4.8, ry: 4.6, colors: WHITE },
      ...[-1.8, 1.8].map((x): Ball => ({ x, y: -28, z: 7, rx: 0.8, ry: 0.9, colors: coal })),
      ...[-20, -16].map((y): Ball => ({ x: 0, y, z: 8, rx: 0.9, ry: 0.9, colors: coal })),
      { x: 2, y: -26, z: 8, rx: 2.6, ry: 0.9, colors: ramp(0x9a3c08, 0xff8a24, 0xffd08a) },
      { x: 0, y: -22.6, z: 6, rx: 5, ry: 1.4, colors: RED },
      { x: 0, y: -31, z: 5, rx: 5.6, ry: 1.3, colors: coal },
      { x: 0, y: -34, z: 5, rx: 3.6, ry: 3.4, colors: coal },
    ],
    { x: 12, y: 5 },
    1.35,
  );
}

export function pumpkins(): Prop {
  const skin = ramp(0x5a1c04, 0xc85a0c, 0xff9c2c, 0xffe08a);
  const one = (x: number, y: number, size: number): Ball[] => [
    ...[-0.6, 0.6, 0].map((part): Ball => ({ x: x + part * size, y: y - size * 0.75, z: part ? 0 : 1.5, rx: size * 0.62, ry: size * 0.78, colors: skin })),
    { x: x + 0.5, y: y - size * 1.6, z: 5, rx: 1, ry: 2, colors: ramp(0x1c3a10, 0x5a8a2c) },
  ];
  return fromBalls(38, 26, 21, [...one(-6, 0, 7), ...one(7, 1, 5.4), ...one(1, 3, 4)], { x: 11, y: 5 }, 1.3);
}

export function umbrella(): Prop {
  const picture = new Picture(52, 44);
  const [cx, cy] = [21, 15];
  castShadow(picture, 32, 34, 15, 7);
  for (let y = 12; y < 38; y++) picture.fill(cx, y, 2, 1, STEEL[y % 2 ? 14 : 12]!);
  // Ręcznik w cieniu parasola.
  for (let y = 0; y < 8; y++) for (let x = 0; x < 18; x++) picture.set(24 + x, 33 + y, shade(x % 6 < 3 ? CREAM : ramp(0x0c4a6c, 0x2ab0d0, 0xb0f4ff), 0.7 - y * 0.03, x, y));
  const top = new Picture(52, 44);
  const tint = next() > 0.5 ? RED : ramp(0x5a3a04, 0xe8a818, 0xffe884);
  for (let y = -13; y <= 11; y++) {
    for (let x = -18; x <= 18; x++) {
      const u = x / 18;
      const v = y / (y < 0 ? 13 : 9);
      if (u * u + v * v > 1) continue;
      const wedge = Math.floor(((Math.atan2(y - 1, x) + Math.PI) / (Math.PI * 2)) * 8) % 2;
      const light = 0.2 + lightOn(u, v, Math.sqrt(1 - u * u - v * v) + 0.3) * 0.75;
      top.set(cx + x, cy + y, shade(wedge ? tint : WHITE, light, x + 64, y + 64));
    }
  }
  top.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(top, 0, 0);
  return { picture, baseX: cx, baseY: 37 };
}

export function reeds(): Prop {
  const picture = new Picture(56, 72);
  castShadow(picture, 32, 64, 20, 6);
  const stalk = ramp(0x12240c, 0x3c6a24, 0x9ac04a, 0xe0f090);
  for (let i = 0; i < 30; i++) {
    const x = 9 + next() * 34;
    const foot = 60 + next() * 7;
    const height = between(24, 56);
    const lean = between(-8, 8);
    for (let j = 0; j < height; j++) {
      const t = j / height;
      const px = Math.round(x + lean * t * t);
      picture.set(px, Math.round(foot - j), shade(stalk, 0.2 + t * 0.7, px, j));
      if (t < 0.5) picture.set(px + 1, Math.round(foot - j), shade(stalk, t * 0.6, px, j));
      if (i % 3 === 0 && t > 0.74 && t < 0.92) picture.fill(px - 1, Math.round(foot - j), 4, 1, BARK[t > 0.88 ? 13 : 8]!);
    }
  }
  return { picture, baseX: 26, baseY: 65 };
}

export function deadTree(): Prop {
  const [w, h] = [104, 112];
  const picture = new Picture(w, h);
  const [cx, base] = [44, 104];
  castShadow(picture, cx + 16, base - 1, 30, 9);
  const wood = new Picture(w, h);
  const branch = (x: number, y: number, angle: number, length: number, width: number): void => {
    let [px, py, turn] = [x, y, angle];
    for (let i = 0; i < length; i++) {
      turn += (next() - 0.5) * 0.24;
      px += Math.cos(turn);
      py += Math.sin(turn);
      const half = (width * (1 - i / length)) / 2 + 0.5;
      for (let side = -half; side <= half; side += 0.5) wood.set(Math.round(px + side), Math.round(py), shade(BARK, 0.6 - (side / half) * 0.32 + (random(i, 3) - 0.5) * 0.2, Math.round(px) + 64, i));
    }
    if (width > 2) for (const side of [-0.7, 0.6]) branch(px - Math.cos(turn) * 5, py - Math.sin(turn) * 5, turn + side + (next() - 0.5) * 0.4, length * 0.64, width * 0.56);
  };
  branch(cx, base, -Math.PI / 2, 38, 10);
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) wood.fill(cx + side * (3 + i), base - 4 + Math.round(i * 0.5), 1, 3, BARK[9]!);
  wood.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(wood, 0, 0);
  return { picture, baseX: cx, baseY: base };
}

/** Kopiec z czerwonymi muchomorami. */
export function mushrooms(): Prop {
  const one = (x: number, y: number, size: number): Ball[] => [
    ...Array.from({ length: 6 }, (_, i): Ball => ({ x, y: y - i * size * 0.18, rx: size * 0.3, ry: size * 0.2, colors: CREAM })),
    { x, y: y - size * 1.25, z: 3, rx: size, ry: size * 0.66, colors: RED, shine: 0.4 },
    ...[-0.5, 0.05, 0.5].map((part, i): Ball => ({ x: x + part * size, y: y - size * (1.35 + (i % 2) * 0.24), z: 4 + size * 0.6, rx: size * 0.16, ry: size * 0.13, colors: WHITE })),
  ];
  return fromBalls(40, 28, 23, [...one(-7, -2, 6), ...one(7, -1, 7.4), ...one(0, 2, 4.6)], { x: 11, y: 5 }, 1.3);
}

export function logPile(): Prop {
  const end = ramp(0x6c4420, 0xc89050, 0xf4d090);
  const logs = [[-10, 0], [0, 0], [10, 0], [-5, -8], [5, -8], [0, -16]] as const;
  return fromBalls(52, 34, 29, logs.flatMap(([x, y]): Ball[] => [
    ...Array.from({ length: 7 }, (_, i): Ball => ({ x: x + i * 0.7, y: y - 5 - i * 0.8, z: -i, rx: 5, ry: 4.6, colors: BARK, fur: 0.6 })),
    { x, y: y - 5, z: 2, rx: 4.2, ry: 3.8, colors: end },
    { x, y: y - 5, z: 5, rx: 1.6, ry: 1.4, colors: BARK },
  ]), { x: 14, y: 6 }, 1.3);
}

/** Czaszka i żebra na piasku. */
export function bones(): Prop {
  const bone = ramp(0x8c7458, 0xe8d8b4, 0xfffcec);
  const ribs = Array.from({ length: 5 }, (_, i) => Array.from({ length: 12 }, (_, j): Ball => ({ x: 4 + i * 4.4 + Math.sin(j / 4) * 1.2, y: -Math.sin((j / 11) * Math.PI) * (9 - i) - 1 + j * 0.25, rx: 0.8, ry: 0.9, colors: bone }))).flat();
  return fromBalls(60, 26, 21, [
    ...ribs,
    { x: -12, y: -5, z: 2, rx: 5, ry: 4.4, colors: bone },
    { x: -14, y: -1.5, z: 3, rx: 3, ry: 2.6, colors: bone },
    ...[-14, -10].map((x): Ball => ({ x, y: -5, z: 6, rx: 1.2, ry: 1.2, colors: COAL })),
    ...[-1, 1].flatMap((side) => Array.from({ length: 7 }, (_, i): Ball => ({ x: -12 + side * (4 + i), y: -8 - i * i * 0.13, rx: 0.9, ry: 0.9, colors: bone }))),
  ], { x: 10, y: 4 }, 1.35);
}

export function igloo(): Prop {
  const snow = ramp(0x5c84b4, 0xa8cce8, 0xe8f6ff, 0xffffff);
  const prop = fromBalls(64, 40, 33, [{ x: 0, y: -9, rx: 20, ry: 17, colors: snow }, { x: -9, y: -5, z: 12, rx: 9, ry: 9, colors: snow }, { x: -9, y: -3.4, z: 17, rx: 5.6, ry: 6.4, colors: ramp(0x0a1430, 0x1c3460) }], { x: 20, y: 7 }, 1.6);
  // Spoiny między blokami śniegu.
  const { picture, baseX, baseY } = prop;
  for (let y = 4; y < baseY - 6; y++) {
    for (let x = 6; x < baseX * 2 - 4; x++) {
      const row = Math.floor((baseY - y) / 9);
      const isJoint = (baseY - y) % 9 === 0 || (x + row * 7) % 15 === 0;
      if (isJoint && !picture.isEmpty(x, y) && picture.get(x, y)[0] > 120) picture.set(x, y, snow[5]!, 0.45);
    }
  }
  return prop;
}

/** Żaglówka na wodzie. */
export function boat(): Prop {
  const [w, h] = [70, 84];
  const picture = new Picture(w, h);
  const paint = pick([RED, BLUE, ramp(0x0c4038, 0x28a088, 0xb0ffe8)]);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 52; x++) if (random(x >> 2, y) > 0.35) picture.set(9 + x, 73 + y, INK, 0.22);
  const body = new Picture(w, h);
  for (let y = 0; y < 13; y++) for (let x = Math.round(y * 0.9); x < 52 - y * 1.1; x++) body.set(8 + x, 62 + y, shade(y < 3 ? CREAM : paint, 0.75 - y * 0.03 - (x / 52) * 0.3, x, y));
  for (let y = 6; y < 62; y++) body.fill(32, y, 2, 1, BARK[13]!);
  for (let y = 8; y < 56; y++) {
    const reach = (y - 8) * 0.48;
    for (let x = 0; x < reach; x++) body.set(35 + x, y, shade(WHITE, 0.9 - (x / 24) * 0.45 - (y % 12 ? 0 : 0.16), x, y));
    for (let x = 0; x < reach * 0.74; x++) body.set(30 - x, y + 2, shade(paint, 0.86 - (x / 18) * 0.3, x, y));
  }
  body.finish(INK, { x: 0, y: 0, alpha: 0 });
  picture.paste(body, 0, 0);
  return { picture, baseX: 33, baseY: 74 };
}

/** Liście grzybieni z różowym kwiatem. */
export function lilies(): Prop {
  const leaf = ramp(0x0c3420, 0x2c7c38, 0x7cc850, 0xd0f490);
  const picture = new Picture(60, 36);
  for (let i = 0; i < 7; i++) {
    const [cx, cy, r, cut] = [between(9, 50), between(7, 28), between(5, 9), next() * 6.28];
    for (let y = -Math.ceil(r); y <= r; y++) {
      for (let x = -Math.ceil(r); x <= r; x++) {
        const distance = Math.hypot(x, y / 0.62) / r;
        const angle = Math.atan2(y / 0.62, x);
        if (distance > 1 || Math.abs(Math.atan2(Math.sin(angle - cut), Math.cos(angle - cut))) < 0.3) continue;
        picture.set(Math.round(cx + x) + 1, Math.round(cy + y) + 2, INK, 0.2);
        picture.set(Math.round(cx + x), Math.round(cy + y), shade(leaf, 0.72 - x / r / 6 - (distance > 0.85 ? 0.24 : 0) + (Math.floor(angle * 3) % 2 ? 0.06 : 0), Math.round(cx + x), Math.round(cy + y)));
      }
    }
    if (i % 3 === 0) drawBalls(picture, Array.from({ length: 6 }, (_, j): Ball => ({ x: Math.cos(j) * 2, y: Math.sin(j) * 1.5 - 1.5, z: 4, rx: 1.8, ry: 1.6, colors: ramp(0xb02c7c, 0xff88c8, 0xfff0fa) })), cx, cy);
  }
  return { picture, baseX: 30, baseY: 24 };
}

/** Kra na wodzie. */
export function floe(): Prop {
  const snow = ramp(0x3c80b4, 0x90cce8, 0xe4f8ff, 0xffffff);
  const [w, h] = [74, 46];
  const picture = new Picture(w, h);
  const id = next() * 50;
  const reach = between(20, 32);
  for (const level of [6, 0]) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [dx, dy] = [x - 37, (y - 18 - level) / 0.55];
        const corner = Math.floor(((Math.atan2(dy, dx) + Math.PI) / 6.284) * 7);
        if (Math.hypot(dx, dy) > reach * (0.7 + random(corner, Math.floor(id)) * 0.32)) continue;
        picture.set(x, y, shade(snow, level ? 0.22 + (y % 3) * 0.05 : 0.86 + (noise(x / 9 + id, y / 6) - 0.5) * 0.3, x, y));
      }
    }
  }
  return { picture, baseX: 37, baseY: 32 };
}

/** Lądownik na złotych nogach. */
export function lander(): Prop {
  const gold = ramp(0x4a2a04, 0xc08018, 0xffd45a, 0xfffbd0);
  const leg = (x: number): Ball[] =>
    Array.from({ length: 12 }, (_, i) => ({ x: x * (0.5 + i / 22), y: -13 + i, z: -2, rx: 1.1, ry: 1.1, colors: STEEL }));
  return fromBalls(
    50,
    48,
    42,
    [
      ...[-15, 15, -6, 6].flatMap(leg),
      { x: 0, y: -15, rx: 13, ry: 6, rz: 8, colors: gold, fur: 0.7 },
      { x: 0, y: -25, z: 2, rx: 8.5, ry: 7.5, colors: STEEL, shine: 0.6 },
      { x: -2, y: -25, z: 9, rx: 3, ry: 2.6, colors: ramp(0x0a2a44, 0x2f8ac0, 0xd0f8ff) },
      ...Array.from({ length: 9 }, (_, i): Ball => ({ x: 5 + i * 0.4, y: -32 - i, rx: 0.8, ry: 0.8, colors: STEEL })),
      { x: 9, y: -41, z: 1, rx: 3.6, ry: 2.4, colors: WHITE },
    ],
    { x: 16, y: 6 },
    1.6,
  );
}

export function rocket(): Prop {
  const [w, h] = [84, 168];
  const picture = new Picture(w, h);
  const [cx, base] = [34, 156];
  castShadow(picture, cx + 24, base, 30, 9);
  const body = new Picture(w, h);
  for (const side of [-1, 1, 0]) for (let j = 0; j < 44; j++) for (let i = 0; i < (44 - j) * 0.44 + 2; i++) body.set(side ? cx + side * (12 + i) : cx + (i % 5) - 2, base - j - (side ? Math.round(i * 0.2) : 0), shade(RED, side < 0 ? 0.78 : side ? 0.36 : 0.6, i, j));
  drawBalls(body, [{ x: 0, y: -74, rx: 16, ry: 70, rz: 16, colors: WHITE, shine: 0.3 }, { x: 0, y: -128, z: 4, rx: 10.5, ry: 18, rz: 12, colors: RED, shine: 0.5 }, { x: 0, y: -94, z: 13, rx: 7, ry: 7, colors: STEEL }, { x: 0, y: -94, z: 17, rx: 4.6, ry: 4.6, colors: BLUE, shine: 0.8 }], cx, base);
  body.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(body, 0, 0);
  return { picture, baseX: cx, baseY: base };
}

/** Kopuła bazy z oświetlonymi oknami i śluzą. */
export function dome(): Prop {
  const glass = ramp(0x0c2444, 0x2c6c9c, 0x84d0ec, 0xf4ffff);
  const prop = fromBalls(80, 50, 42, [
    { x: 0, y: -4, rx: 27, ry: 7, rz: 24, colors: STEEL },
    { x: 0, y: -10, z: 2, rx: 24, ry: 21, colors: glass, shine: 0.9 },
    { x: 22, y: -7, z: 12, rx: 9, ry: 7.4, colors: STEEL, shine: 0.4 },
    { x: 23, y: -5.6, z: 20, rx: 4, ry: 4.6, colors: ramp(0xc87010, 0xffd060, 0xffffd0) },
  ], { x: 22, y: 8 }, 1.6);
  const { picture, baseX, baseY } = prop;
  // Żebra kopuły.
  for (let i = -2; i <= 2; i++) for (let j = 12; j < 48; j++) {
    const x = Math.round(baseX + i * 13 * Math.sqrt(Math.max(0, 1 - ((j - 12) / 38) ** 2)));
    if (!picture.isEmpty(x, baseY - j)) picture.set(x, baseY - j, STEEL[15]!, 0.75);
  }
  return prop;
}

/** Antena satelitarna zwrócona w niebo. */
export function dish(): Prop {
  const [w, h] = [92, 88];
  const picture = new Picture(w, h);
  const [cx, base] = [40, 80];
  castShadow(picture, cx + 18, base, 30, 8);
  const body = new Picture(w, h);
  for (const x of [-15, 0, 15]) for (let j = 0; j < 30; j++) for (let i = 0; i < 3; i++) body.set(Math.round(cx + x * (1 - j / 30)) + i, base - j + (x ? 0 : 3), shade(STEEL, 0.75 - i * 0.2, i, j));
  // Czasza: od spodu ciemny brzeg, a w środku wklęsła, więc jasna po prawej na dole.
  for (const layer of [5, 0]) {
    for (let y = -30; y <= 30; y++) {
      for (let x = -34; x <= 34; x++) {
        const [u, v] = [(x * 0.92 - y * 0.38) / 32, (x * 0.38 + y * 0.92) / 21];
        const distance = Math.hypot(u, v);
        if (distance > 1) continue;
        const ring = Math.abs((distance * 4) % 1) < 0.1 || Math.abs(((Math.atan2(v, u) / Math.PI) * 6 + 12) % 1) < 0.06 ? -0.12 : 0;
        body.set(cx + x + (layer >> 1), base - 48 + y + layer, shade(layer ? STEEL : WHITE, layer ? 0.25 : distance > 0.93 ? 1 : 0.42 + (u + v) * 0.3 + ring, x + 40, y + 40));
      }
    }
  }
  for (const [x, y] of [[-20, 4], [18, 10], [4, -16]] as const) for (let i = 0; i < 20; i++) body.set(Math.round(cx + x + ((-6 - x) * i) / 20), Math.round(base - 48 + y + ((-24 - y) * i) / 20), STEEL[15]!);
  drawBalls(body, [{ x: -6, y: -72, rx: 4, ry: 4, colors: RED, shine: 0.6 }], cx, base);
  body.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(body, 0, 0);
  return { picture, baseX: cx, baseY: base };
}

/** Reklama na dwóch nogach, z wymyślonym znakiem. */
export function billboard(): Prop {
  const [w, h] = [104, 74];
  const picture = new Picture(w, h);
  const paint = pick([RED, BLUE, ramp(0x5c3c04, 0xe8a818, 0xfff0a8), ramp(0x4c0c50, 0xd040c0, 0xffc8f8)]);
  castShadow(picture, 60, 69, 38, 5);
  for (const x of [18, 72]) for (let y = 40; y < 70; y++) for (let i = 0; i < 4; i++) picture.set(x + i, y, shade(STEEL, 0.7 - i * 0.18, i, y));
  const board = new Picture(w, h);
  const sign = Math.floor(next() * 3);
  for (let y = 0; y < 42; y++) {
    for (let x = 0; x < 88; x++) {
      const isFrame = Math.min(x, 87 - x, y, 41 - y) < 3;
      const [dx, dy] = [x - 44, y - 21];
      const isSign = sign === 0 ? Math.abs(Math.hypot(dx, dy) - 11) < 3.4 || (Math.abs(dy) < 2 && Math.abs(dx) > 16 && Math.abs(dx) < 34) : sign === 1 ? Math.abs(((dx + Math.abs(dy) + 96) % 24) - 12) < 5 && Math.abs(dy) < 13 : (Math.floor(x / 9) + Math.floor(y / 9)) % 2 === 0 && Math.abs(dy) < 14;
      board.set(3 + x, 3 + y, isFrame ? shade(STEEL, 0.75 - y * 0.008, x, y) : shade(isSign ? WHITE : paint, 0.72 - y * 0.007 - x * 0.001, x, y));
    }
  }
  board.finish(INK, { x: 1, y: 2, alpha: 0.35 });
  picture.paste(board, 0, 0);
  return { picture, baseX: 48, baseY: 69 };
}

/** Kibic za płotem, w kolorowej koszulce. */
export function drawFan(picture: Picture, x: number, y: number, index: number): void {
  const shirt = [0xf04a4a, 0x3c8af0, 0xffc83c, 0x4cc46a, 0xe060d0, 0xf4f4f4][Math.floor(random(index, 71) * 6)]!;
  const colors = toRgb(shirt);
  const dark = colors.map((part) => part * 0.62) as [number, number, number];
  const skin = toRgb(random(index, 73) > 0.4 ? 0xf0b890 : 0x9a6440);
  const hair = toRgb([0x2a1a14, 0xb8862c, 0x6a3a1c, shirt][Math.floor(random(index, 79) * 4)]!);
  picture.fill(x + 1, y - 1, 9, 3, INK, 0.35);
  picture.fill(x + 1, y - 4, 2, 4, [36, 36, 66]);
  picture.fill(x + 4, y - 4, 2, 4, [36, 36, 66]);
  picture.fill(x, y - 10, 5, 7, colors);
  picture.fill(x + 5, y - 10, 2, 7, dark);
  picture.fill(x + 1, y - 15, 5, 5, skin);
  picture.fill(x + 5, y - 14, 1, 4, INK, 0.25);
  picture.fill(x + 1, y - 17, 5, 3, hair);
  // Co trzeci macha rękami, a reszta ma je opuszczone.
  const isWaving = index % 3 === 0;
  for (const side of [-1, 7]) picture.fill(x + side, y - (isWaving ? 16 : 9), 1, isWaving ? 7 : 5, isWaving ? skin : dark);
}

/** Trybuna z kolorową publicznością i pasiastym dachem. */
export function grandstand(): Prop {
  const [w, h] = [139, 82];
  const picture = new Picture(w + 14, h + 4);
  for (let y = 12; y < h; y++) for (let x = w; x < w + 11; x++) picture.set(x, y + 3, INK, 0.45);
  const stand = new Picture(w + 14, h + 4);
  for (let y = 14; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const step = (y - 14) % 8;
      stand.set(x, y, shade(STEEL, y > h - 8 ? 0.28 + (x % 12 === 0 ? 0.2 : 0) : step < 2 ? 0.75 : 0.32, x, y));
    }
  }
  for (let row = 0; row < 7; row++) {
    for (let seat = 0; seat < 17; seat++) if (next() > 0.16) drawFan(stand, 3 + seat * 8, 28 + row * 8, seat * 31 + row * 7 + Math.floor(next() * 90));
  }
  for (let y = 0; y < 14; y++) for (let x = 0; x < w; x++) stand.set(x, y, shade(Math.floor(x / 7) % 2 ? WHITE : RED, 0.85 - y * 0.03 - (y > 11 ? 0.35 : 0), x, y));
  stand.finish(INK, { x: 1, y: 1, alpha: 0.3 });
  picture.paste(stand, 0, 0);
  return { picture, baseX: w / 2, baseY: h };
}

/** Drobiazgi na ziemi: kępki trawy, kamyki, muszle, liście. Rysuje się ich dużo, więc są bardzo małe. */
export type Litter = { kind: 'tuft' | 'stone' | 'shard' | 'leaf'; colors: Ramp };

export function drawLitter(picture: Picture, { kind, colors }: Litter, x: number, y: number, id: number): void {
  const size = random(id, 503);
  if (kind === 'tuft') {
    const blades = 3 + Math.floor(size * 5);
    for (let i = 0; i < blades; i++) {
      const height = 4 + random(id, 509 + i) * 7;
      const lean = (i - (blades - 1) / 2) * 0.55;
      for (let j = 0; j < height; j++) picture.set(Math.round(x + i * 1.4 + (lean * j * j) / height), y - j, shade(colors, 0.2 + (j / height) * 0.75, x + i, y + j));
    }
  } else if (kind === 'leaf') {
    for (let i = 0; i < 4; i++) {
      const [px, py] = [x + Math.floor(random(id, 521 + i) * 14), y + Math.floor(random(id, 541 + i) * 9)];
      const color = shade(colors, random(id, 557 + i), px, py);
      picture.fill(px, py + 1, 3, 1, INK, 0.3);
      picture.fill(px, py, 3, 1, color);
      picture.set(px + 1, py - 1, color);
    }
  } else {
    const [rx, ry] = [2 + size * 4, 1.6 + size * 2.6];
    for (let j = -3; j <= ry; j++) {
      for (let i = -Math.ceil(rx); i <= rx + 2; i++) {
        const isIn = Math.abs(i / rx) ** (kind === 'shard' ? 1 : 2) + Math.abs(j / ry) ** (kind === 'shard' ? 1 : 2) <= 1;
        if (isIn) picture.set(x + i, y + j, shade(colors, 0.62 - (i / rx) * 0.3 - (j / ry) * 0.34, x + i, y + j));
        else if (i > 0 && j > 0 && Math.abs((i - 2) / rx) ** 2 + Math.abs((j - 1) / ry) ** 2 <= 1) picture.set(x + i, y + j, INK, 0.35);
      }
    }
  }
}
