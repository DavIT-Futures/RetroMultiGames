/**
 * Mały program do grafiki 3D: bryły zapisane jako odległość od powierzchni, oglądane z boku i trochę z góry,
 * ze światłem, cieniem i odbiciami. Działa na komputerze, a gra dostaje gotowe obrazki.
 */

export type Solid = (x: number, y: number, z: number) => number;
export type Color = readonly [number, number, number];

export interface Material {
  color: Color | ((x: number, y: number, z: number) => Color);
  /** Od 0 do 1: jak bardzo powierzchnia odbija otoczenie. */
  metal?: number;
  /** Od 0 do 1: jak mocno świeci sama. */
  glow?: number | ((x: number, y: number, z: number) => number);
}
export type Part = [Solid, Material];

export const rgb = (hex: number): Color => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const mixColor = (a: Color, b: Color, part: number): Color => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
const mix = (a: number, b: number, part: number): number => a + (b - a) * part;
export const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));
export const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// Bryły. X w prawo, Y w górę, Z do patrzącego.
export const ball = (cx: number, cy: number, cz: number, r: number): Solid => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Solid => (x, y, z) => {
  const [a, b, c] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
  const k = Math.sqrt(a * a + b * b + c * c);
  const g = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2);
  return g ? (k * (k - 1)) / g : -Math.min(rx, ry, rz);
};
/** Zaokrąglony pręt, który może się zwężać. */
export const rod = (a: readonly number[], b: readonly number[], ra: number, rb = ra): Solid => {
  const [dx, dy, dz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const full = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const [px, py, pz] = [x - a[0]!, y - a[1]!, z - a[2]!];
    const t = clamp((px * dx + py * dy + pz * dz) / full);
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t;
  };
};
export const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, round = 2): Solid => (x, y, z) => {
  const [a, b, c] = [Math.abs(x - cx) - hx + round, Math.abs(y - cy) - hy + round, Math.abs(z - cz) - hz + round];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - round;
};
/** Obręcz wokół osi X, Y albo Z. */
export const hoop = (cx: number, cy: number, cz: number, R: number, r: number, axis: 'x' | 'y' | 'z'): Solid => (x, y, z) => {
  const [a, b, c] = [x - cx, y - cy, z - cz];
  const [flat, along] = axis === 'x' ? [Math.hypot(b, c), a] : axis === 'y' ? [Math.hypot(a, c), b] : [Math.hypot(a, b), c];
  return Math.hypot(flat - R, along) - r;
};
/** Walec wzdłuż osi X. */
export const tube = (x0: number, x1: number, cy: number, cz: number, r: number, round = 1.5): Solid => (x, y, z) => {
  const a = Math.abs(x - (x0 + x1) / 2) - Math.abs(x1 - x0) / 2 + round;
  const b = Math.hypot(y - cy, z - cz) - r + round;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
};
/** Płyta o podanym obrysie: w płaszczyźnie XZ (skrzydło) albo XY (statecznik). */
export const slab = (points: readonly (readonly [number, number])[], plane: 'xz' | 'xy', at: number, half: number, round = 1.5): Solid => (x, y, z) => {
  const [u, v, w] = plane === 'xz' ? [x, z, y - at] : [x, y, z - at];
  let d = Infinity;
  let sign = 1;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i]!;
    const [bx, by] = points[j]!;
    const [ex, ey, wx, wy] = [bx - ax, by - ay, u - ax, v - ay];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const [c1, c2, c3] = [v >= ay, v < by, ex * wy > ey * wx];
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sign = -sign;
  }
  const a = sign * Math.sqrt(d) + round;
  const b = Math.abs(w) - half + round;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
};

// Łączenie i ustawianie brył.
export const join = (...solids: Solid[]): Solid => (x, y, z) => {
  let d = Infinity;
  for (const solid of solids) d = Math.min(d, solid(x, y, z));
  return d;
};
/** Łączy z miękkim przejściem szerokości `k`. */
export const blend = (k: number, ...solids: Solid[]): Solid => (x, y, z) => {
  let d = Infinity;
  for (const solid of solids) {
    const e = solid(x, y, z);
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = d === Infinity ? e : Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};
export const cut = (from: Solid, ...away: Solid[]): Solid => (x, y, z) => {
  let d = from(x, y, z);
  for (const solid of away) d = Math.max(d, -solid(x, y, z));
  return d;
};
export const mirrorZ = (solid: Solid): Solid => (x, y, z) => solid(x, y, Math.abs(z));
export const mirrorY = (solid: Solid): Solid => (x, y, z) => solid(x, Math.abs(y), z);
export const move = (solid: Solid, dx: number, dy: number, dz: number): Solid => (x, y, z) => solid(x - dx, y - dy, z - dz);
export const turn = (solid: Solid, axis: 'x' | 'y' | 'z', angle: number): Solid => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  if (axis === 'x') return (x, y, z) => solid(x, y * c + z * s, z * c - y * s);
  if (axis === 'y') return (x, y, z) => solid(x * c - z * s, y, z * c + x * s);
  return (x, y, z) => solid(x * c + y * s, y * c - x * s, z);
};
/** Chropowata powierzchnia: przesuwa ją o wartość funkcji. */
export const bumpy = (solid: Solid, by: (x: number, y: number, z: number) => number): Solid => (x, y, z) => solid(x, y, z) - by(x, y, z);

// Szum do skał i plam.
const hash = (x: number, y: number, z: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531526);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x: number, y: number, z = 0): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [smooth(0, 1, x - i), smooth(0, 1, y - j), smooth(0, 1, z - k)];
  const edge = (b: number, c: number) => hash(i, j + b, k + c) * (1 - u) + hash(i + 1, j + b, k + c) * u;
  return (edge(0, 0) * (1 - v) + edge(1, 0) * v) * (1 - w) + (edge(0, 1) * (1 - v) + edge(1, 1) * v) * w;
}
export const clouds = (x: number, y: number, z = 0, octaves = 4): number => {
  let [sum, size, total] = [0, 1, 0];
  for (let i = 0; i < octaves; i++) {
    sum += noise(x / size + i * 17, y / size + i * 31, z / size) * size;
    total += size;
    size /= 2;
  }
  return sum / total;
};

const LIGHT = [-0.42, 0.7, 0.58] as const;
const RIM = [0.75, -0.45, 0.2] as const;

interface View {
  width: number;
  height: number;
  /** Obrót bryły: najpierw wokół długiej osi X, potem pionowej Y, a na końcu w płaszczyźnie ekranu. */
  roll?: number;
  yaw?: number;
  spin?: number;
  /** Gdzie na obrazku leży środek bryły. */
  at?: readonly [number, number];
  scale?: number;
  /** Próbki na piksel w każdym kierunku. */
  samples?: number;
  outline?: number;
}

/** Rysuje bryły na przezroczystym tle. Zwraca piksele RGBA. */
export function render(parts: Part[], { width, height, roll = 0, yaw = 0, spin = 0, at = [width / 2, height / 2], scale = 1, samples = 3, outline = 0.55 }: View): Uint8ClampedArray {
  const image = new Float32Array(width * height * 4);
  // Kierunki ekranu zapisane w układzie bryły.
  const toSolid = (x: number, y: number, z: number): [number, number, number] => {
    [x, y] = [x * Math.cos(spin) + y * Math.sin(spin), y * Math.cos(spin) - x * Math.sin(spin)];
    [x, z] = [x * Math.cos(yaw) - z * Math.sin(yaw), z * Math.cos(yaw) + x * Math.sin(yaw)];
    [y, z] = [y * Math.cos(roll) + z * Math.sin(roll), z * Math.cos(roll) - y * Math.sin(roll)];
    return [x, y, z];
  };
  const right = toSolid(1, 0, 0);
  const up = toSolid(0, 1, 0);
  const near = toSolid(0, 0, 1);
  const light = toSolid(...LIGHT);
  const far = (Math.max(width, height) / scale) * 0.9;
  const all = (x: number, y: number, z: number): number => {
    let d = Infinity;
    for (let i = 0; i < parts.length; i++) d = Math.min(d, parts[i]![0](x, y, z));
    return d;
  };
  const tone = (x: number, y: number, z: number): Color => {
    let [best, part] = [Infinity, parts[0]!];
    for (const one of parts) {
      const d = one[0](x, y, z);
      if (d < best) [best, part] = [d, one];
    }
    const { color, metal = 0, glow = 0 } = part[1];
    const base = typeof color === 'function' ? color(x, y, z) : color;
    const shine = typeof glow === 'function' ? glow(x, y, z) : glow;
    const e = 0.35;
    const k = [all(x + e, y - e, z - e), all(x - e, y - e, z + e), all(x - e, y + e, z - e), all(x + e, y + e, z + e)] as const;
    let [nx, ny, nz] = [k[0] - k[1] - k[2] + k[3], -k[0] - k[1] + k[2] + k[3], -k[0] + k[1] - k[2] + k[3]];
    const size = Math.hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / size, ny / size, nz / size];
    // Normalna w układzie ekranu, bo światło jest stałe.
    const [vx, vy, vz] = [nx * right[0] + ny * right[1] + nz * right[2], nx * up[0] + ny * up[1] + nz * up[2], nx * near[0] + ny * near[1] + nz * near[2]];
    let hidden = 0;
    for (let i = 1; i <= 4; i++) hidden += (i * 2.6 - all(x + nx * i * 2.6, y + ny * i * 2.6, z + nz * i * 2.6)) / (i * 2.6) / 2 ** i;
    const open = clamp(1 - hidden * 1.1);
    const facing = clamp(vx * LIGHT[0] + vy * LIGHT[1] + vz * LIGHT[2]);
    let shadow = 1;
    if (facing > 0) {
      for (let t = 3, i = 0; i < 22 && t < 160; i++) {
        const d = all(x + light[0] * t + nx * 1.5, y + light[1] * t + ny * 1.5, z + light[2] * t + nz * 1.5);
        shadow = Math.min(shadow, clamp(0.5 + (7 * d) / t));
        if (shadow <= 0.02) break;
        t += Math.max(2, d);
      }
    }
    const lit = facing * shadow;
    // Odbity kierunek patrzenia, a w nim niebo, ostry horyzont i ciemna ziemia, jak w chromie.
    const ry = 2 * vz * vy;
    const rz = 2 * vz * vz - 1;
    const rx = 2 * vz * vx;
    const sky = mix(0.12 + 0.25 * smooth(-0.1, -1, ry), 0.35 + 0.75 * smooth(0, 0.9, ry), smooth(-0.1, 0.1, ry));
    const spot = clamp(rx * LIGHT[0] + ry * LIGHT[1] + rz * LIGHT[2]);
    const gloss = spot ** 40 * (0.45 + metal) * shadow + spot ** 8 * 0.16 * shadow;
    const edge = (1 - clamp(vz)) ** 2.5;
    const rim = clamp(vx * RIM[0] + vy * RIM[1] + vz * RIM[2]) * 0.55 + edge * 0.35;
    const ambient = (0.2 + 0.16 * (vy * 0.5 + 0.5)) * open;
    const out: number[] = [];
    for (let c = 0; c < 3; c++) {
      const cool = [0.55, 0.72, 1][c]!;
      const warm = [1.08, 1, 0.9][c]!;
      const matte = base[c]! * (ambient * (0.75 + cool * 0.5) + lit * 1.05 * warm);
      const chrome = (base[c]! * 0.75 + 0.25) * sky * (0.35 + 0.65 * open) * [0.9, 1, 1.15][c]!;
      let value = matte * (1 - metal * 0.55) + chrome * metal * 0.75 + gloss + rim * cool * 0.5 * open * (0.3 + base[c]! * 0.7);
      value = value * (1 - shine) + base[c]! * shine * (1.05 + 0.35 * clamp(vz));
      out.push(value);
    }
    return out as unknown as Color;
  };
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let [r, g, b, hits] = [0, 0, 0, 0];
      for (let s = 0; s < samples * samples; s++) {
        const sx = (px + ((s % samples) + 0.5) / samples - at[0]) / scale;
        const sy = -(py + (Math.floor(s / samples) + 0.5) / samples - at[1]) / scale;
        let t = -far;
        let isHit = false;
        for (let i = 0; i < 90 && t < far; i++) {
          const d = all(right[0] * sx + up[0] * sy - near[0] * t, right[1] * sx + up[1] * sy - near[1] * t, right[2] * sx + up[2] * sy - near[2] * t);
          if (d < 0.12) {
            isHit = true;
            break;
          }
          t += d * 0.85;
        }
        if (!isHit) continue;
        const color = tone(right[0] * sx + up[0] * sy - near[0] * t, right[1] * sx + up[1] * sy - near[1] * t, right[2] * sx + up[2] * sy - near[2] * t);
        hits++;
        r += Math.min(1.15, color[0]);
        g += Math.min(1.15, color[1]);
        b += Math.min(1.15, color[2]);
      }
      if (hits) image.set([r / hits, g / hits, b / hits, hits / samples ** 2], (py * width + px) * 4);
    }
  }
  return finish(image, width, height, outline);
}

/** Ciemny, miękki kontur, żeby rysunek odcinał się od każdego tła. */
export function finish(image: Float32Array, width: number, height: number, outline: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  const reach = 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = image[i + 3]!;
      let around = 0;
      if (outline && alpha < 1) {
        for (let dy = -reach; dy <= reach; dy++) {
          for (let dx = -reach; dx <= reach; dx++) {
            const [nx, ny] = [x + dx, y + dy];
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            around = Math.max(around, image[(ny * width + nx) * 4 + 3]! * clamp(2.3 - Math.hypot(dx, dy)));
          }
        }
      }
      const total = alpha + around * outline * (1 - alpha);
      if (!total) continue;
      const dark = [0.03, 0.02, 0.08];
      for (let c = 0; c < 3; c++) out[i + c] = 255 * ((image[i + c]! * alpha + dark[c]! * (total - alpha)) / total);
      out[i + 3] = total * 255;
    }
  }
  return out;
}
