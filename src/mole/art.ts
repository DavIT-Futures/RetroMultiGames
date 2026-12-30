import type * as Phaser from 'phaser';
import type { Direction } from '../grid';
import { drawBalls, lightOn, noise, Picture, ramp, shade, toRgb, type Ball, type Ramp } from '../race/paint';
import { COLORS } from '../theme';

/** Postacie widziane z góry. Każda ma osobne klatki na cztery strony, żeby światło zawsze padało z lewej od góry. */
const FRAME = 96;
/** Tyle pikseli ekranu ma jednostka, w której opisane są kształty. */
const UNIT = 2;
const STEPS_IN_WALK = 8;
const QUARTERS: Record<Direction, number> = { up: 0, right: 1, down: 2, left: 3 };

/** Nazwy obrazków w Phaserze. */
export const MOLE_IMAGE = 'mole';
export const ONION_IMAGE = 'onion';
export const SEED_IMAGE = 'seed';
export const MOUND_IMAGE = 'mound';
/** Boki obrazków na ekranie. */
export const SEED_SIZE = 12 * UNIT;
export const MOUND_SIZE = 36 * UNIT;
export const SCARED_IMAGE = 'weasel-scared';
export const weaselImage = (index: number) => `weasel-${index}`;

const FUR = ramp(0x17142b, 0x3d3a63, 0x7b78a6, 0xb9b8da, 0xf0efff);
const SKIN = ramp(0x6b2337, 0xc9606c, 0xf7a69c, 0xffe2d4);
const CLAW = ramp(0xa08a78, 0xf4e6cc, 0xffffff);
const DARK = ramp(0x07060d, 0x15121f, 0x5a566e, 0xffffff);
const WHITE = ramp(0x8a87a0, 0xf4f1ff, 0xffffff);
const OUTLINE = toRgb(0x0b0710);

interface Coat {
  back: Ramp;
  belly: Ramp;
  tail: Ramp;
}

const COATS: Coat[] = [
  {
    back: ramp(0x3a0e06, 0x98300a, 0xe0641a, 0xff9c40, 0xffe0a0),
    belly: ramp(0x8a6a58, 0xf4dfc0, 0xffffff),
    tail: ramp(0x1c0a08, 0x4a1c10, 0x8a3c1c),
  },
  {
    back: ramp(0x555878, 0xa3a8c4, 0xe2e6f4, 0xffffff),
    belly: ramp(0x9298b4, 0xffffff, 0xffffff),
    tail: ramp(0x07070d, 0x20202c, 0x5c5c70),
  },
  {
    back: ramp(0x33061a, 0x86143a, 0xcf3a5a, 0xff8c92, 0xffdcd8),
    belly: ramp(0x86586a, 0xf6d4d0, 0xffffff),
    tail: ramp(0x18040e, 0x46102a, 0x86284a),
  },
];
const SCARED_COAT: Coat = {
  back: ramp(0x06324a, 0x12788e, 0x3cc4c4, 0x9cf4e4, 0xf0fffa),
  belly: ramp(0x4a8a9a, 0xd4fff4, 0xffffff),
  tail: ramp(0x06202e, 0x0f5264, 0x2a94a0),
};

/** Numer klatki: osiem kroków chodu na każdą z czterech stron. */
export function walkFrame(direction: Direction, step: number): number {
  return QUARTERS[direction] * STEPS_IN_WALK + (Math.floor(step) % STEPS_IN_WALK);
}

export function drawArt(scene: Phaser.Scene): void {
  if (scene.textures.exists(MOLE_IMAGE)) return;
  drawWalker(scene, MOLE_IMAGE, moleBody);
  COATS.forEach((coat, i) => drawWalker(scene, weaselImage(i), (phase) => weaselBody(phase, coat, false)));
  drawWalker(scene, SCARED_IMAGE, (phase) => weaselBody(phase, SCARED_COAT, true));
  drawOnion().addTo(scene, ONION_IMAGE);
  drawSeed().addTo(scene, SEED_IMAGE);
  drawMounds().addFramesTo(scene, MOUND_IMAGE, MOUND_SIZE);
}

function drawWalker(scene: Phaser.Scene, name: string, body: (phase: number) => Ball[]): void {
  const sheet = new Picture(FRAME * STEPS_IN_WALK * 4, FRAME);
  for (let step = 0; step < STEPS_IN_WALK; step++) {
    const balls = enlarge(body((step / STEPS_IN_WALK) * Math.PI * 2));
    for (let quarters = 0; quarters < 4; quarters++) {
      const frame = new Picture(FRAME, FRAME);
      drawBalls(frame, balls, FRAME / 2, FRAME / 2, quarters);
      frame.smooth().finish(OUTLINE, { x: 4, y: 6, alpha: 0.35 });
      sheet.paste(frame, (quarters * STEPS_IN_WALK + step) * FRAME, 0);
    }
  }
  sheet.addFramesTo(scene, name, FRAME);
}

/** Przelicza bryły z jednostek na piksele ekranu. */
function enlarge(balls: Ball[]): Ball[] {
  return balls.map((ball) => ({
    ...ball,
    x: ball.x * UNIT,
    y: ball.y * UNIT,
    z: (ball.z ?? 0) * UNIT,
    rx: ball.rx * UNIT,
    ry: ball.ry * UNIT,
    rz: (ball.rz ?? Math.min(ball.rx, ball.ry)) * UNIT,
  }));
}

/** Aksamitny kret głową do góry: wielkie łapy grzebią na zmianę. */
function moleBody(phase: number): Ball[] {
  const swing = Math.sin(phase);
  const sway = Math.sin(phase) * 0.5;
  const paw = (side: 1 | -1): Ball[] => {
    const y = -5 + swing * side * 3;
    const claws = [-1, 0, 1].map((i) => ({ x: side * (11 + i * 1.7), y: y - 3.4 + Math.abs(i) * 0.7, z: 1, rx: 0.9, ry: 2, colors: CLAW }));
    return [
      { x: side * 8, y: y + 1.5, rx: 3.4, ry: 2.8, colors: FUR },
      { x: side * 11, y, rx: 3.6, ry: 3.4, rz: 2.4, colors: SKIN },
      ...claws,
    ];
  };
  const foot = (side: 1 | -1): Ball => ({ x: side * 7, y: 11 - swing * side * 2, rx: 2.2, ry: 3, colors: SKIN });
  const eye = (side: 1 | -1): Ball[] => [
    { x: side * 3.1 + sway, y: -7.6, z: 6.5, rx: 1.9, ry: 2, rz: 1, colors: WHITE },
    { x: side * 2.9 + sway, y: -8.3, z: 7.8, rx: 1.1, ry: 1.2, rz: 1, colors: DARK },
  ];
  return [
    { x: -sway * 2, y: 15, rx: 1.2, ry: 3, colors: SKIN },
    foot(1),
    foot(-1),
    ...paw(1),
    ...paw(-1),
    { x: 0, y: 3.5, rx: 8.6, ry: 10, rz: 8, colors: FUR, fur: 0.3 },
    { x: sway, y: -5, rx: 6.6, ry: 7, rz: 7, colors: FUR, fur: 0.25 },
    { x: sway, y: -12, z: 1, rx: 2.8, ry: 3.4, rz: 3, colors: SKIN },
    { x: sway, y: -14.8, z: 2, rx: 1.8, ry: 1.6, rz: 2, colors: ramp(0x8a1c3a, 0xf0607a, 0xffffff), shine: 0.6 },
    ...eye(1),
    ...eye(-1),
  ];
}

/** Długa łasica: grzbiet i ogon wiją się w biegu. */
function weaselBody(phase: number, { back, belly, tail }: Coat, scared: boolean): Ball[] {
  const swing = Math.sin(phase);
  const bend = (y: number) => Math.sin(phase - y * 0.24) * (0.5 + Math.max(0, y + 6) * 0.09);
  const leg = (side: 1 | -1, y: number, step: number): Ball => ({
    x: side * 6 + bend(y),
    y: y + step * 3,
    rx: 2,
    ry: 2.9,
    colors: tail,
  });
  // Gęsto ułożone kule zlewają się w gładki tułów.
  const body = Array.from({ length: 16 }, (_, i): Ball => {
    const y = -6 + i;
    const radius = 5.6 - Math.abs(y - 2) * 0.09;
    return { x: bend(y), y, rx: radius, ry: 6, rz: radius, colors: back, fur: 0.35 };
  });
  const tailBalls = Array.from({ length: 10 }, (_, i): Ball => {
    const y = 11 + i;
    return { x: bend(y) * 1.2, y, rx: 2.9 - i * 0.1, ry: 2.4, colors: i > 4 ? tail : back, fur: 0.3 };
  });
  const head = bend(-11);
  const eyeSize = scared ? 2.1 : 1.7;
  const eye = (side: 1 | -1): Ball[] => [
    { x: head + side * 2.5, y: -11.6, z: 5, rx: eyeSize, ry: eyeSize, rz: 1, colors: WHITE },
    // Wystraszona patrzy za siebie.
    { x: head + side * 2.3, y: scared ? -10.9 : -12.2, z: 6.2, rx: 0.95, ry: 1.05, rz: 1, colors: DARK },
  ];
  const ear = (side: 1 | -1): Ball => ({ x: head + side * 4.2, y: -7.6, z: 2, rx: 1.9, ry: 1.9, colors: back });
  return [
    leg(1, -4, swing),
    leg(-1, -4, -swing),
    leg(1, 9, -swing),
    leg(-1, 9, swing),
    ...tailBalls,
    ...body,
    ear(1),
    ear(-1),
    { x: head, y: -10.5, rx: 4.9, ry: 5.2, rz: 5.5, colors: back, fur: 0.2 },
    { x: head, y: -15, z: 1.5, rx: 2.6, ry: 2.8, colors: belly },
    { x: head, y: -17.2, z: 3, rx: 1.2, ry: 1, colors: DARK },
    ...eye(1),
    ...eye(-1),
  ];
}

function drawOnion(): Picture {
  const size = 32 * UNIT;
  const picture = new Picture(size, size);
  const skin = ramp(0x4a1c04, 0xa8540c, 0xf0a020, 0xffdc6a, 0xfffbe0);
  const leaf = ramp(0x123c12, 0x3a8a24, 0x9ade4a, 0xf0ffc0);
  const roots = toRgb(0xe8d2a4);
  // Szczypior: trzy wygięte źdźbła.
  for (const [lean, height] of [[-5, 9], [0.5, 12], [5.5, 8]] as const) {
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const x = Math.round((16 + lean * t * t) * UNIT);
      const y = Math.round((12 - height * t) * UNIT);
      const width = t > 0.9 ? 1 : t > 0.75 ? 2 : t > 0.5 ? 3 : 4;
      for (let w = 0; w < width; w++) picture.set(x + w, y, shade(leaf, 0.85 - w * 0.2 - t * 0.1, x, y));
    }
  }
  for (const x of [13, 15, 17, 19]) {
    for (let i = 0; i < 3 * UNIT; i++) picture.fill(x * UNIT + (x < 16 ? -i : i), 27 * UNIT + i, 2, 1, roots);
  }
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const y = ((py + 0.5) / UNIT - 19) / 9;
      if (Math.abs(y) >= 1) continue;
      // U góry bulwa zwęża się w szyjkę.
      const half = Math.sqrt(1 - y * y) * (y < -0.4 ? 1 + (y + 0.4) * 0.6 : 1) * 10.5;
      const x = ((px + 0.5) / UNIT - 16) / half;
      if (Math.abs(x) >= 1) continue;
      const light = lightOn(x, y, Math.sqrt(Math.max(0, 1 - x * x) * (1 - y * y)));
      const veins = Math.cos(Math.asin(x) * 9) > 0.8 ? -0.16 : 0;
      picture.set(px, py, shade(skin, 0.16 + light * 0.62 + light ** 18 * 0.6 + veins, px, py));
    }
  }
  picture.smooth().finish(OUTLINE, { x: 4, y: 4, alpha: 0.35 });
  return picture;
}

function drawSeed(): Picture {
  const size = SEED_SIZE;
  const picture = new Picture(size, size);
  const colors = ramp(0x6b3a08, 0xc9841c, 0xffcf4a, 0xfff6c8);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      // Ziarno leży na ukos i ma rowek wzdłuż.
      const [x, y] = [(px + 0.5) / UNIT - 6, (py + 0.5) / UNIT - 6];
      const along = (x - y) * 0.707;
      const across = (x + y) * 0.707;
      const inside = 1 - (along / 4.9) ** 2 - (across / 2.9) ** 2;
      if (inside <= 0) continue;
      const light = lightOn((along + across) / 8, (across - along) / 8, Math.sqrt(inside));
      picture.set(px, py, shade(colors, light * 0.95 - Math.max(0, 1 - Math.abs(across - 0.3) / 0.7) * 0.3, px, py));
    }
  }
  picture.smooth().finish(OUTLINE, { x: 2, y: 2, alpha: 0.35 });
  return picture;
}

/** Dwa kopce: świeży i osypany. */
function drawMounds(): Picture {
  const side = MOUND_SIZE;
  const sheet = new Picture(side * 2, side);
  const { soilDark, soil, soilLight } = COLORS;
  const colors = ramp(soilDark, soil, soilLight, 0xc89058, 0xf4cc98);
  [1, 0.62].forEach((size, i) => {
    const frame = new Picture(side, side);
    const lumps: Ball[] = [{ x: 0, y: 2, rx: 14 * size, ry: 13 * size, rz: 11 * size, colors, fur: 0.4 }];
    for (let n = 0; n < 26; n++) {
      const angle = n * 2.4;
      const distance = Math.sqrt(n / 26) * 11 * size;
      const radius = 1.6 + noise(n * 3.7, i) * 2.4;
      lumps.push({
        x: Math.cos(angle) * distance * 1.1,
        y: 2 + Math.sin(angle) * distance,
        z: 10 * size * Math.sqrt(1 - (distance / (14 * size)) ** 2),
        rx: radius,
        ry: radius,
        colors,
      });
    }
    drawBalls(frame, enlarge(lumps), side / 2, side / 2);
    frame.smooth().finish(OUTLINE, { x: 4, y: 4, alpha: 0.35 });
    sheet.paste(frame, i * side, 0);
  });
  return sheet;
}
