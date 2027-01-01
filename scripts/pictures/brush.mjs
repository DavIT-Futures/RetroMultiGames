/** Pędzle wspólne dla obrazków z Picsblox. Obrazek ma 640 na 1280 jednostek, a płótno jest dwa razy gęstsze. */
export const WIDTH = 640;
export const HEIGHT = 1280;
const DENSITY = 2;

export function newLayer() {
  const canvas = new OffscreenCanvas(WIDTH * DENSITY, HEIGHT * DENSITY);
  const ctx = canvas.getContext('2d');
  ctx.scale(DENSITY, DENSITY);
  ctx.lineCap = ctx.lineJoin = 'round';
  return ctx;
}

/** Losowość z ziarnem, żeby obrazek wychodził za każdym razem taki sam. */
export function dice(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    from: (a, b) => a + next() * (b - a),
    pick: (list) => list[Math.floor(next() * list.length)],
  });
}

const addStops = (gradient, stops) => {
  stops.forEach((stop, i) => {
    const [at, color] = Array.isArray(stop) ? stop : [i / (stops.length - 1), stop];
    gradient.addColorStop(at, color);
  });
  return gradient;
};
export const linear = (ctx, x0, y0, x1, y1, ...stops) => addStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
export const down = (ctx, y0, y1, ...stops) => linear(ctx, 0, y0, 0, y1, ...stops);
export const radial = (ctx, x, y, r, ...stops) => addStops(ctx.createRadialGradient(x, y, 0, x, y, r), stops);

export const shape = (path) => (path instanceof Path2D ? path : new Path2D(path));
export const circle = (x, y, r) => ellipse(x, y, r, r);
export function ellipse(x, y, rx, ry, turn = 0) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  return path;
}
export function box(x, y, w, h, r = 0) {
  const path = new Path2D();
  path.roundRect(x, y, w, h, r);
  return path;
}
export const flip = (path, axis) => {
  const mirrored = new Path2D();
  mirrored.addPath(shape(path), new DOMMatrix([-1, 0, 0, 1, 2 * axis, 0]));
  return mirrored;
};

export function fill(ctx, path, style) {
  ctx.fillStyle = style;
  ctx.fill(shape(path));
}
export function stroke(ctx, path, style, width) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke(shape(path));
}

/** Wykonuje rysunek z chwilowymi ustawieniami płótna. */
export function using(ctx, settings, draw) {
  ctx.save();
  Object.assign(ctx, settings);
  draw(ctx);
  ctx.restore();
}

/** Bryła: kształt, a w nim cienie i światła, które nie wychodzą poza jego brzeg. */
export function form(ctx, path, style, shading) {
  const outline = shape(path);
  fill(ctx, outline, style);
  if (!shading) return;
  ctx.save();
  ctx.clip(outline);
  shading(ctx);
  ctx.restore();
}
/** Miękka plama do cieniowania brył. */
export const soft = (ctx, path, style, blur, alpha = 1, op = 'source-over') =>
  using(ctx, { filter: `blur(${blur * DENSITY}px)`, globalAlpha: alpha, globalCompositeOperation: op }, () => fill(ctx, path, style));
export const softLine = (ctx, path, style, width, blur, alpha = 1, op = 'source-over') =>
  using(ctx, { filter: `blur(${blur * DENSITY}px)`, globalAlpha: alpha, globalCompositeOperation: op }, () => stroke(ctx, path, style, width));

/** Rura neonowa: poświata, kolor i biały środek. */
export function neon(ctx, path, color, width = 3) {
  softLine(ctx, path, color, width * 4, width * 3, 0.55, 'lighter');
  softLine(ctx, path, color, width * 2, width, 0.8, 'lighter');
  stroke(ctx, path, color, width);
  stroke(ctx, path, 'rgba(255,255,255,.85)', width * 0.4);
}
export const glow = (ctx, x, y, r, color, alpha = 1) =>
  using(ctx, { globalCompositeOperation: 'lighter', globalAlpha: alpha }, () => {
    ctx.fillStyle = radial(ctx, x, y, r, [0, color], [0.25, fade(color, 0.45)], [0.6, fade(color, 0.1)], [1, fade(color, 0)]);
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  });
export function fade(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}
export function blend(a, b, part) {
  const [x, y] = [a, b].map((hex) => parseInt(hex.slice(1), 16));
  const channel = (shift) => Math.round(((x >> shift) & 255) * (1 - part) + ((y >> shift) & 255) * part);
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('')}`;
}

/** Zarys o nierównym brzegu od lewej do prawej, zamknięty na dole. `height` podaje wysokość dla danego x. */
export function ridge(height, bottom = HEIGHT, step = 4) {
  let path = `M-10 ${bottom}`;
  for (let x = -10; x <= WIDTH + 10; x += step) path += `L${x} ${height(x)}`;
  return new Path2D(`${path}L${WIDTH + 10} ${bottom}Z`);
}
/** Gładki szum jednowymiarowy, od -1 do 1. */
export function wave(seed) {
  const random = dice(seed);
  const values = Array.from({ length: 256 }, () => random() * 2 - 1);
  const one = (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return values[i & 255] * (1 - s) + values[(i + 1) & 255] * s;
  };
  return (x, octaves = 3) => {
    let sum = 0;
    for (let o = 0, size = 1; o < octaves; o++, size /= 2) sum += one(x / size + o * 37) * size;
    return sum / 1.75;
  };
}

/** Chmury i mgła: wiele miękkich plam jednego koloru. */
export function mist(ctx, seed, { y, height, color, count = 40, size = 90, alpha = 0.12 }) {
  const random = dice(seed);
  for (let i = 0; i < count; i++) {
    const r = size * random.from(0.5, 1.4);
    const [cx, cy] = [random.from(-40, WIDTH + 40), y + random.from(-0.5, 0.5) * height];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(2.4, 0.7);
    ctx.fillStyle = radial(ctx, 0, 0, r, fade(color, alpha), fade(color, alpha * 0.45), fade(color, 0));
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  }
}
export function stars(ctx, seed, count, bottom, color = '#ffffff') {
  const random = dice(seed);
  for (let i = 0; i < count; i++) {
    const [x, y, r] = [random() * WIDTH, random() * bottom, random() ** 4 * 1.7 + 0.35];
    fill(ctx, circle(x, y, r), fade(color, random.from(0.3, 1) * (1 - (y / bottom) * 0.6)));
    if (r > 1.4) glow(ctx, x, y, r * 9, color, 0.5);
  }
}

/** Na koniec: ciemniejsze brzegi i drobne ziarno, jak na malowanym plakacie. */
export function finish(ctx, seed = 1, dark = 0.45) {
  ctx.save();
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(1, 2);
  ctx.fillStyle = radial(ctx, 0, 0, 460, [0, 'rgba(0,0,0,0)'], [0.6, 'rgba(0,0,0,0)'], [1, `rgba(2,0,10,${dark})`]);
  ctx.fillRect(-WIDTH, -HEIGHT, 2 * WIDTH, 2 * HEIGHT);
  ctx.restore();
  const image = ctx.getImageData(0, 0, WIDTH * DENSITY, HEIGHT * DENSITY);
  const random = dice(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (random() - 0.5) * 9;
    for (let c = 0; c < 3; c++) image.data[i + c] += grain;
  }
  ctx.putImageData(image, 0, 0);
}
