import { ball, blend, box, bumpy, clamp, clouds, cut, egg, finish, hoop, join, mirrorY, mirrorZ, mixColor, move, noise, render, rgb, rod, slab, smooth, tube, turn, type Color, type Material, type Part, type Solid } from './solid.ts';

/** Rysunki statków, wrogów, bossów, pocisków i wybuchów. Każdy ma kilka klatek. */
export interface Sprite {
  /** Obrazek, do którego trafia: wspólny albo osobny dla bossa. */
  sheet: string;
  width: number;
  height: number;
  frames: number;
  paint: (frame: number) => Uint8ClampedArray;
  /** Punkt obrazka, który leży w miejscu obiektu w grze. Bez niego jest to środek. */
  at?: readonly [number, number];
}

const paint = (color: number, metal = 0.25): Material => ({ color: rgb(color), metal });
const lamp = (color: number, glow = 0.9): Material => ({ color: rgb(color), glow });
const HULL = paint(0xe6ecf8, 0.4);
const CORAL = paint(0xf04848, 0.3);
const STEEL = paint(0x8490ac, 0.75);
const IRON = paint(0x4a5068, 0.7);
const DARK = paint(0x242838, 0.5);
const GLASS = { color: rgb(0x20b8d8), metal: 0.9, glow: 0.18 } satisfies Material;

/** Panele: cienkie ciemne linie na kadłubie. */
const panels = (color: number, step: number, metal = 0.35, trim?: (x: number, y: number, z: number) => Color | null): Material => {
  const base = rgb(color);
  return {
    metal,
    color: (x, y, z) => {
      const own = trim?.(x, y, z) ?? base;
      const line = Math.min(Math.abs(((x % step) + step) % step - step / 2), 9);
      return line < 0.7 ? mixColor(own, [0.05, 0.06, 0.12], 0.55) : mixColor(own, [0.3, 0.34, 0.45], (noise(Math.floor(x / step), Math.floor((y + z) / step)) - 0.5) * 0.2);
    },
  };
};

/** Nova Hornet: biały myśliwiec z koralowymi pasami. */
function ship(): Part[] {
  const body = blend(8, rod([-44, 0, 0], [20, 0, 0], 13, 12), rod([20, 0, 0], [72, -3, 0], 11, 2.5), egg(-18, 6, 0, 34, 12, 11));
  const stripes = (x: number, y: number) => (Math.abs(x - 44) < 4 || Math.abs(x - 33) < 2.5 || (x < -22 && x > -34 && y > 3) ? rgb(0xf04848) : null);
  return [
    [body, panels(0xe8eef8, 15, 0.35, stripes)],
    [egg(20, 9, 0, 19, 8, 7), GLASS],
    [mirrorZ(slab([[22, 8], [-20, 54], [-46, 58], [-38, 8]], 'xz', -2, 2.6)), panels(0xd4dcf0, 13, 0.3, (x, _y, z) => (z > 40 || Math.abs(x + z * 0.95 - 20) < 4 ? rgb(0xf04848) : null))],
    [mirrorZ(rod([-50, -2, 57], [0, -2, 57], 4.5, 2.5)), STEEL],
    [slab([[-20, 10], [-44, 34], [-56, 34], [-46, 8]], 'xy', 0, 2.2), CORAL],
    [mirrorZ(tube(-58, -18, 1, 15, 8.5, 3)), STEEL],
    [mirrorZ(tube(-61, -56, 1, 15, 6.5, 1)), lamp(0x8cf4ff, 1)],
    [mirrorZ(rod([0, -6, 20], [36, -6, 20], 3.2, 2.4)), IRON],
  ];
}

/** Zwiadowca: fioletowy żuk z zielonym okiem i szczypcami. */
const scout = (): Part[] => [
  [blend(8, egg(6, 0, 0, 24, 17, 20), egg(-10, 0, 0, 18, 13, 15)), panels(0x9858e0, 11, 0.5)],
  [mirrorZ(blend(3, rod([-8, 0, 16], [-30, 0, 24], 4.5, 3.5), rod([-30, 0, 24], [-40, 0, 12], 3.5, 1.2))), paint(0xd8b0ff, 0.6)],
  [ball(-22, 1, 0, 8.5), lamp(0x7cff6c)],
  [mirrorZ(slab([[16, 14], [38, 32], [30, 12]], 'xz', 2, 2)), paint(0x6830b0, 0.5)],
  [tube(26, 34, 0, 0, 8, 2), lamp(0xff8cf0)],
];

/** Strzała: wąski, czerwony pocisk z lotkami. */
const dart = (): Part[] => [
  [blend(5, rod([-46, 0, 0], [0, 0, 0], 1.5, 9), rod([0, 0, 0], [30, 0, 0], 10, 7)), panels(0xf05838, 12, 0.5, (x) => (x < -18 ? rgb(0xffe0c0) : null))],
  [turn(mirrorZ(slab([[2, 6], [34, 27], [40, 27], [26, 5]], 'xz', 0, 1.8)), 'x', 0.6), paint(0xb02848, 0.4)],
  [turn(mirrorZ(slab([[2, 6], [34, 27], [40, 27], [26, 5]], 'xz', 0, 1.8)), 'x', -0.6), paint(0xb02848, 0.4)],
  [egg(-10, 6, 0, 12, 5, 5), lamp(0xffe070, 0.6)],
  [tube(28, 37, 0, 0, 6.5, 1), lamp(0xffb050, 1)],
];

/** Wirujący pierścień z kulą w środku. */
const spinner = (): Part[] => [
  [hoop(0, 0, 0, 30, 5.5, 'y'), panels(0x30b8a8, 9, 0.7)],
  [join(...[0, 1, 2, 3].map((i) => turn(rod([12, 0, 0], [30, 0, 0], 3, 3), 'y', (i * Math.PI) / 2))), STEEL],
  [join(...[0, 1, 2, 3].map((i) => turn(ball(36, 0, 0, 5.5), 'y', (i * Math.PI) / 2))), lamp(0xfff080)],
  [ball(0, 0, 0, 15), paint(0xd8f4f0, 0.9)],
  [join(ball(0, 13, 0, 7), ball(0, -13, 0, 7)), lamp(0xff5c98)],
];

const SPIKES = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1], [1.7, 0, 0], [-1.7, 0, 0], [0, 1.7, 0], [0, -1.7, 0], [0, 0, 1.7], [0, 0, -1.7]];
const mine = (glow: number): Part[] => [
  [cut(ball(0, 0, 0, 25), hoop(0, 0, 0, 26, 4.5, 'x'), hoop(0, 0, 0, 26, 4.5, 'y'), hoop(0, 0, 0, 26, 4.5, 'z')), paint(0x586080, 0.75)],
  [ball(0, 0, 0, 24), lamp(0xff3c50, 0.5 + 0.5 * glow)],
  [join(...SPIKES.map(([x, y, z]) => rod([x! * 12, y! * 12, z! * 12], [x! * 22, y! * 22, z! * 22], 5, 1))), paint(0xc4ccdc, 0.8)],
];

const turretBase = (): Part[] => [
  [cut(ball(0, -16, 0, 34), box(0, -40, 0, 60, 24, 60)), panels(0x7888b0, 10, 0.6)],
  [join(tube(-1, 1, 0, 0, 1), box(0, -18, 0, 44, 6, 30, 3)), IRON],
  [hoop(0, -9, 0, 34, 3, 'y'), lamp(0xffa040, 0.8)],
  [ball(0, 12, 12, 7), lamp(0xff4c60)],
];
const turretBarrel = (): Part[] => [
  [join(tube(0, 40, 0, 0, 7), tube(34, 46, 0, 0, 9.5, 2)), STEEL],
  [tube(44, 47.5, 0, 0, 6), lamp(0xffb060)],
  [ball(0, 0, 0, 13), paint(0x98a8d0, 0.6)],
];

/** Kanonierka: ciężki, zielonkawy krążownik. */
const gunship = (glow: number): Part[] => [
  [blend(14, egg(10, 4, 0, 66, 30, 32), box(28, 2, 0, 40, 24, 26, 12)), panels(0x6c9c58, 19, 0.35, (x, y) => (Math.abs(y - 2) < 3 && x > -30 ? rgb(0xf4d040) : null))],
  [mirrorZ(box(6, -22, 34, 46, 9, 9, 4)), IRON],
  [mirrorZ(join(tube(-82, -36, -22, 34, 5), tube(-88, -78, -22, 34, 7.5, 2))), STEEL],
  [mirrorZ(tube(-90, -87, -22, 34, 5)), lamp(0xffa050)],
  [egg(-36, 16, 0, 22, 12, 15), { color: rgb(0xff6850), metal: 0.8, glow: 0.35 }],
  [mirrorZ(slab([[10, 24], [44, 66], [70, 66], [62, 20]], 'xz', 12, 4)), panels(0x4c7848, 14, 0.35)],
  [mirrorZ(tube(56, 84, 4, 17, 14, 4)), DARK],
  [mirrorZ(tube(82, 87, 4, 17, 10.5)), lamp(0x80e8ff, 0.7 + 0.3 * glow)],
  [box(24, 32, 0, 22, 7, 10, 4), STEEL],
];

/** Skała z kraterami. */
const rock = (): Part[] => {
  const shape = bumpy(egg(0, 0, 0, 52, 44, 47), (x, y, z) => (clouds(x / 26 + 9, y / 26 + 4, z / 26 + 7, 4) - 0.5) * 30);
  const craters = [[30, 20, 34, 15], [-28, 24, 30, 17], [-30, -18, -34, 18], [10, -36, 22, 14], [44, -6, -18, 15], [-4, 34, -32, 16], [-50, 2, 2, 13]].map(([x, y, z, r]) => ball(x!, y!, z!, r!));
  return [[cut(shape, ...craters), { color: (x, y, z) => mixColor(rgb(0x8a7468), rgb(0xc4a898), clouds(x / 14, y / 14, z / 14, 3) * 1.4 - 0.3), metal: 0.05 }]];
};

/** Samonaprowadzający się drapieżnik: kałamarnica z okiem. Patrzy w lewo. */
const seeker = (wave: number): Part[] => {
  const arm = (side: number, up: number) => {
    const at = (t: number) => [16 + t * 34, up * (4 + t * 9) + Math.sin(wave + t * 4 + side) * 5 * t, side * (4 + t * 10)];
    return blend(3, rod(at(0), at(0.5), 4.5, 3.2), rod(at(0.5), at(1), 3.2, 1));
  };
  return [
    [blend(6, egg(-2, 0, 0, 27, 17, 17), rod([-10, 0, 0], [-36, 0, 0], 12, 3)), panels(0xe850a0, 8, 0.45)],
    [join(arm(1, 1), arm(-1, 1), arm(1, -1), arm(-1, -1)), paint(0xa83890, 0.35)],
    [ball(-14, 7, 10, 8), lamp(0xfff4a0)],
    [ball(-18, 8, 16, 4), paint(0x200818, 0.9)],
  ];
};

const pod = (): Part[] => [
  [rod([-16, 0, 0], [16, 0, 0], 23, 23), panels(0xf0a830, 13, 0.55)],
  [join(hoop(-16, 0, 0, 23, 4, 'x'), hoop(16, 0, 0, 23, 4, 'x')), paint(0xf4f0e0, 0.8)],
  [join(...[0, 1, 2].map((i) => turn(slab([[-10, 20], [0, 38], [12, 38], [16, 20]], 'xy', 0, 3), 'x', (i * 2 * Math.PI) / 3))), paint(0x5868a8, 0.6)],
  [hoop(0, 0, 0, 22, 4, 'x'), lamp(0x60f8e0)],
];

/** Kapsuła z ulepszeniem: kryształ w złotych obręczach. */
const capsule = (): Part[] => [
  [egg(0, 0, 0, 15, 24, 15), { color: (_x, y) => mixColor(rgb(0x30f0c8), rgb(0xe0fff4), smooth(-20, 22, y)), glow: 0.65, metal: 0.8 }],
  [join(hoop(0, 15, 0, 15, 4, 'y'), hoop(0, -15, 0, 15, 4, 'y')), paint(0xf4f4ff, 0.95)],
  [join(...[0, 1, 2].map((i) => turn(rod([19, -15, 0], [19, 15, 0], 2.8), 'y', (i * 2 * Math.PI) / 3))), paint(0xf04878, 0.6)],
];

const missile = (): Part[] => [
  [rod([-13, 0, 0], [12, 0, 0], 4.6, 4), paint(0xf4f4ff, 0.5)],
  [rod([11, 0, 0], [19, 0, 0], 4, 1), CORAL],
  [join(slab([[-16, -10], [-16, 10], [-7, 4], [-7, -4]], 'xy', 0, 1.2), slab([[-16, -10], [-16, 10], [-7, 4], [-7, -4]], 'xz', 0, 1.2)), paint(0x5068c0, 0.4)],
  [tube(-19, -15, 0, 0, 3.6), lamp(0xffd070)],
];

/** Dron: mały pomocnik statku, w jego kolorach. */
const drone = (): Part[] => [
  [blend(4, egg(0, 0, 0, 17, 9, 11), rod([8, 0, 0], [24, 0, 0], 4.5, 3)), panels(0xe8eef8, 9, 0.5)],
  [mirrorZ(slab([[6, 8], [-10, 21], [-17, 21], [-10, 6]], 'xz', 0, 1.8)), CORAL],
  [ball(2, 6, 0, 6), GLASS],
  [tube(-20, -13, 0, 0, 5.5), lamp(0x8cf4ff, 1)],
];

const bomb = (): Part[] => [
  [egg(0, 0, 0, 15, 12, 12), panels(0x5470d8, 9, 0.7)],
  [hoop(2, 0, 0, 12.5, 2.4, 'x'), lamp(0x9cffe8)],
  [join(slab([[-22, -11], [-22, 11], [-10, 5], [-10, -5]], 'xy', 0, 1.4), slab([[-22, -11], [-22, 11], [-10, 5], [-10, -5]], 'xz', 0, 1.4)), paint(0xe8eef8, 0.5)],
];

/** Piła: płaska tarcza z zębami, zwrócona do widza. */
const saw = (): Part[] => [
  [cut(tube(-3, 3, 0, 0, 27), ...[0, 1, 2, 3].map((i) => turn(tube(-9, 9, 15, 0, 5), 'x', (i * Math.PI) / 2))), paint(0xd4e0f4, 0.9)],
  [join(...Array.from({ length: 12 }, (_, i) => turn(turn(slab([[24, -7], [38, 6], [24, 7]], 'xy', 0, 1.6), 'y', Math.PI / 2), 'x', (i / 12) * 2 * Math.PI))), paint(0x70f0e0, 0.8)],
  [tube(-6, 6, 0, 0, 7, 2), lamp(0x8cf4ff)],
];

/** Żelazny Krab. Szczypce otwierają się i zamykają. */
function crab(frame: number): Part[] {
  const open = [0, 0.22, 0.42, 0.22][frame]!;
  const shell = blend(26, egg(50, 0, 0, 120, 118, 74), egg(86, 0, 0, 84, 140, 60));
  const plates: Material = {
    metal: 0.45,
    color: (x, y, z) => {
      const ring = Math.hypot(x - 110, y * 0.9) / 24;
      const line = Math.abs(ring - Math.round(ring));
      const base = mixColor(rgb(0xd83c50), rgb(0xff8c58), clouds(x / 40, y / 40, z / 40, 3));
      return line < 0.06 ? mixColor(base, [0.12, 0.02, 0.1], 0.75) : base;
    },
  };
  const claw = (jaw: number) => turn(blend(10, rod([0, 0, 0], [-44, jaw * 26, 0], 20, 15), rod([-44, jaw * 26, 0], [-84, jaw * 8, 0], 15, 3)), 'z', -jaw * open);
  const arms = blend(10, rod([0, 100, 10], [-60, 150, 30], 19, 16), rod([-60, 150, 30], [-112, 128, 30], 17, 20));
  return [
    [shell, plates],
    [mirrorY(arms), panels(0x8490b4, 18, 0.7)],
    [mirrorY(move(join(claw(1), claw(-1)), -122, 128, 30)), paint(0xff7050, 0.5)],
    [mirrorY(ball(-122, 128, 46, 13)), lamp(0xffe070)],
    [mirrorY(blend(6, rod([90, 120, -10], [70, 190, -10], 11, 8), rod([70, 190, -10], [30, 206, -10], 8, 3))), IRON],
    [mirrorY(blend(6, rod([140, 104, -10], [150, 176, -10], 11, 8), rod([150, 176, -10], [120, 204, -10], 8, 3))), IRON],
    // Rdzeń, czyli słaby punkt.
    [hoop(-58, 0, 30, 46, 11, 'x'), STEEL],
    [ball(-44, 0, 30, 42), { color: (_x, y, z) => mixColor(rgb(0x50f8ff), rgb(0xffffff), smooth(34, 0, Math.hypot(y, z - 30))), glow: 0.85, metal: 0.5 }],
    [mirrorY(ball(-30, 78, 44, 13)), lamp(0x8cff60)],
    [mirrorY(tube(150, 184, 48, 20, 26, 6)), DARK],
    [mirrorY(tube(182, 188, 48, 20, 20)), lamp(0x70e0ff)],
    [join(...[-60, 0, 60].map((y) => rod([80, y, 60], [100, y, 92], 13, 2))), paint(0xf4e8d8, 0.5)],
  ];
}

const ICE: Material = { color: (x, y, z) => mixColor(rgb(0x3c9ce8), rgb(0xd0f8ff), clouds(x / 16, y / 16, z / 16, 3) * 1.2 - 0.1), metal: 0.65, glow: 0.08 };
/** Głowa Mroźnego Węża patrzy w lewo. */
const wyrmHead = (): Part[] => [
  [blend(18, egg(10, 6, 0, 62, 46, 48), rod([-10, 10, 0], [-76, -2, 0], 34, 18)), ICE],
  [blend(8, rod([10, -34, 0], [-66, -40, 0], 17, 8), egg(24, -20, 0, 34, 24, 30)), paint(0x2c5cc0, 0.5)],
  [join(...[-72, -56, -40, -24].flatMap((x) => [14, -14].map((z) => rod([x, -12, z], [x - 4, -32, z], 5, 0.8)))), paint(0xffffff, 0.5)],
  [mirrorZ(blend(6, rod([16, 36, 18], [56, 74, 30], 11, 7), rod([56, 74, 30], [92, 78, 34], 7, 1))), paint(0xe8fcff, 0.85)],
  [mirrorZ(egg(-24, 26, 27, 15, 9, 9)), lamp(0xff5078, 1)],
  [join(...[0, 24, 48].map((x) => rod([x, 42, 0], [x + 22, 74 - x * 0.2, 0], 9, 1))), paint(0x80ecff, 0.8)],
  [ball(44, 0, 0, 36), lamp(0x80f4ff, 0.5)],
];
const wyrmSegment = (): Part[] => [
  [ball(0, 0, 0, 42), ICE],
  [hoop(0, 0, 0, 40, 9, 'x'), paint(0x2c5cc0, 0.6)],
  [join(...[-0.5, 0.5].map((a) => turn(rod([0, 34, 0], [12, 62, 0], 11, 1), 'x', a))), paint(0xe8fcff, 0.85)],
  [join(rod([0, -34, 0], [10, -56, 0], 9, 1)), paint(0xe8fcff, 0.85)],
  [mirrorZ(ball(-12, 4, 36, 9)), lamp(0x80f4ff)],
];

/** Strażnik Bramy: pancerna ściana z czterema działami. Rdzeń zasłaniają wrota. */
function gate(isOpen: boolean): Part[] {
  const wall = cut(box(70, 0, 0, 120, 390, 70, 16), ...[-232, 0, 232].map((y) => box(-60, y, 60, 34, y ? 30 : 82, 60, 8)));
  return [
    [wall, { metal: 0.5, color: (x, y) => {
      const line = Math.min(Math.abs(((y + 2000) % 78) - 39), Math.abs(((x + 2000) % 60) - 30));
      const base = mixColor(rgb(0x5c6ca8), rgb(0x8c9cd0), noise(Math.floor((x + 2000) / 60), Math.floor((y + 2000) / 78)));
      const hazard = x < -36 && Math.abs(Math.abs(y) - 96) < 9;
      if (hazard) return Math.floor((y + x * 0.9 + 2000) / 12) % 2 ? rgb(0xf4e4a0) : rgb(0x28203c);
      return line < 1.6 ? mixColor(base, [0.05, 0.05, 0.14], 0.7) : base;
    } }],
    [mirrorY(join(...[165, 300].map((y) => ball(-44, y, 40, 46)))), panels(0xa8b4d8, 16, 0.65)],
    [mirrorY(join(...[165, 300].map((y) => join(tube(-136, -60, y, 40, 15, 3), tube(-146, -122, y, 40, 20, 4))))), STEEL],
    [mirrorY(join(...[165, 300].map((y) => tube(-149, -145, y, 40, 13)))), lamp(0xffa050)],
    [mirrorY(join(...[165, 300].map((y) => hoop(-44, y, 40, 47, 4, 'y')))), lamp(0x60e8ff, 0.8)],
    [hoop(-50, 0, 30, 64, 13, 'x'), paint(0xd8dcf0, 0.85)],
    [ball(-30, 0, 30, 56), { color: (_x, y, z) => mixColor(rgb(0xff4c9c), rgb(0xfff0c8), smooth(46, 4, Math.hypot(y, z - 30))), glow: 0.95, metal: 0.4 }],
    ...(isOpen
      ? ([[mirrorY(box(-66, 84, 34, 16, 20, 56, 6)), paint(0xe85870, 0.5)]] as Part[])
      : ([[mirrorY(box(-82, 31, 34, 18, 29, 62, 7)), panels(0xe85870, 20, 0.5)], [box(-102, 0, 34, 4, 3, 50, 1), lamp(0xffe080, 0.7)]] as Part[])),
    [mirrorY(tube(150, 200, 250, 0, 50, 8)), DARK],
    [join(...[-318, -266, -110, -58, 58, 110, 266, 318].map((y) => box(70, y, 69, 34, 5, 4, 2))), lamp(0x60e8ff, 0.9)],
    [mirrorY(box(70, 188, 66, 70, 24, 12, 5)), panels(0x384478, 14, 0.5)],
    [mirrorY(join(...[60, 120].map((x) => box(x, 398, 0, 18, 22, 40, 6)))), IRON],
  ];
}

const LAVA: Material = {
  metal: 0.1,
  color: (x, y, z) => {
    const crack = Math.abs(clouds(x / 52 + 3, y / 52 + 8, z / 52, 3) - 0.5);
    return crack < 0.028 ? mixColor(rgb(0xfff0a0), rgb(0xff5c28), crack / 0.028) : mixColor(rgb(0x5c3c70), rgb(0x8c6090), clouds(x / 20, y / 20, z / 20, 3));
  },
  glow: (x, y, z) => 0.95 * smooth(0.034, 0.022, Math.abs(clouds(x / 52 + 3, y / 52 + 8, z / 52, 3) - 0.5)),
};
/** Magmadon: kamienny potwór z paszczą pełną ognia. Im wyższa klatka, tym szerzej otwarta. */
function beast(frame: number): Part[] {
  const gape = [0.1, 0.34, 0.58][frame]!;
  const rough = (solid: Solid) => bumpy(solid, (x, y, z) => (clouds(x / 30, y / 30, z / 30, 3) - 0.5) * 22);
  const head = rough(blend(30, egg(60, 20, 0, 140, 118, 104), rod([0, 60, 0], [-118, 46, 0], 66, 38)));
  const jaw = move(turn(rough(blend(20, rod([0, 0, 0], [-120, -4, 0], 52, 28), egg(10, 0, 0, 62, 50, 76))), 'z', gape), 44, -74, 0);
  const teeth = (x: number, up: number): Solid => mirrorZ(rod([x, 0, 26], [x - 6, up, 24], 12, 1.5));
  return [
    [cut(head, egg(-70, -28, 0, 96, 40 + gape * 40, 60)), LAVA],
    [jaw, LAVA],
    [egg(-36, -26, 0, 80, 46, 46), { color: (x, y, z) => mixColor(rgb(0xff6020), rgb(0xfff8c0), clouds(x / 18, y / 18, z / 18, 3)), glow: 1 }],
    [join(...[-140, -106, -72].map((x) => move(teeth(0, -34), x, 20, 0))), paint(0xfff0dc, 0.4)],
    [move(turn(join(...[-116, -84, -52].map((x) => move(teeth(0, 32), x, 20, 0))), 'z', gape), 44, -74, 0), paint(0xfff0dc, 0.4)],
    [mirrorZ(blend(14, rod([40, 110, 40], [10, 176, 66], 30, 20), rod([10, 176, 66], [-64, 204, 70], 20, 2))), paint(0xe8d4c8, 0.45)],
    [mirrorZ(blend(14, rod([120, 100, 40], [136, 166, 60], 26, 16), rod([136, 166, 60], [96, 204, 66], 16, 2))), paint(0xe8d4c8, 0.45)],
    [mirrorZ(egg(-54, 74, 52, 25, 15, 17)), lamp(0xfff080, 1)],
    [mirrorZ(rod([-92, 86, 54], [-20, 108, 62], 13, 17)), LAVA],
  ];
}

/** Wszechoko: żywa kula z jednym okiem. */
function eye(frame: number): Part[] {
  // Ranne oko ma czerwoną, zwężoną źrenicę.
  const [pupil, inner, outer] = frame ? [17, 0xffe050, 0xff1848] as const : [26, 0xffe870, 0xff5c40] as const;
  const shell = cut(ball(30, 0, 0, 168), ball(-58, 0, 30, 118));
  const skin: Material = { metal: 0.3, color: (x, y, z) => {
    const vein = Math.abs(clouds(x / 44, y / 44, z / 44 + 5, 3) - 0.5);
    return mixColor(mixColor(rgb(0x5c2c98), rgb(0xa850c8), clouds(x / 26, y / 26, z / 26, 2)), rgb(0x50f0a8), smooth(0.03, 0.01, vein) * 0.8);
  } };
  const toIris = (x: number, y: number, z: number) => Math.hypot(x + 104, y, z - 74);
  return [
    [shell, skin],
    [ball(-18, 0, 22, 112), { metal: 0.5, glow: 0.3, color: (x, y, z) => {
      const d = toIris(x, y, z);
      const ray = noise(Math.atan2(y, z - 74) * 7 + 50, d / 30);
      if (d < pupil) return rgb(0x14041c);
      if (d < 60) return mixColor(rgb(outer), rgb(inner), ray * smooth(60, pupil, d));
      if (d < 65) return rgb(0x581030);
      return mixColor(rgb(0xfff4f8), rgb(0xff90a8), smooth(0.5, 0.75, clouds(x / 22, y / 22, z / 22, 3)) * smooth(60, 120, d));
    } }],
    [join(...Array.from({ length: 10 }, (_, i) => turn(move(rod([160, 0, 0], [212, 0, 0], 20, 2), 0, 0, 0), 'z', (i / 10) * 5 - 2.5 + 0.02)).map((spike) => move(spike, 30, 0, 0))), paint(0xd8d0f0, 0.7)],
    [hoop(-62, 0, 24, 118, 12, 'x'), STEEL],
  ];
}
const guard = (): Part[] => [
  [ball(0, 0, 0, 32), { color: rgb(0xb8c4e8), metal: 0.95 }],
  [hoop(0, 0, 0, 34, 5.5, 'y'), paint(0x8048c0, 0.5)],
  [join(ball(-30, 0, 0, 9), ball(30, 0, 0, 9), ball(0, 0, 30, 9), ball(0, 0, -30, 9)), lamp(0x60ffb0)],
];

// Płaskie rysunki: pociski i ogień.
type Glow = (x: number, y: number) => readonly [Color, number];
function flat(width: number, height: number, color: Glow, outline = 0): Uint8ClampedArray {
  const image = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0, 0];
      for (let s = 0; s < 4; s++) {
        const [c, a] = color(x + 0.25 + (s % 2) * 0.5 - width / 2, y + 0.25 + (s >> 1) * 0.5 - height / 2);
        for (let i = 0; i < 3; i++) sum[i]! += c[i]! * a;
        sum[3]! += a;
      }
      if (sum[3]) image.set([sum[0]! / sum[3], sum[1]! / sum[3], sum[2]! / sum[3], sum[3] / 4], (y * width + x) * 4);
    }
  }
  return finish(image, width, height, outline);
}
/** Jasny środek, barwny brzeg i łuna. `d` to odległość od środka, gdzie 1 to brzeg. */
const light = (d: number, core: number, color: number, halo = 0.5): readonly [Color, number] =>
  d < 1 ? [mixColor(rgb(core), rgb(color), smooth(0.35, 0.95, d)), 1] : [rgb(color), halo * clamp(1 - (d - 1) / 0.9) ** 2];

/** Kula ognia: od błysku, przez płomienie, do znikającego dymu. */
function explosion(part: number, size: number): Uint8ClampedArray {
  const stops: [number, Color][] = [[0, rgb(0x301838)], [0.3, rgb(0x7c2c58)], [0.5, rgb(0xe84c38)], [0.68, rgb(0xff9c38)], [0.84, rgb(0xffe890)], [1, rgb(0xffffff)]];
  return flat(size, size, (x, y) => {
    const unit = size / 2;
    const [u, v] = [x / unit, y / unit];
    const away = Math.hypot(u, v);
    const grown = 0.4 + 0.58 * (1 - (1 - part) ** 2.4);
    const angle = Math.atan2(v, u);
    const zoom = 5.2 - part * 1.8;
    const puff = clouds(u * zoom + 5, v * zoom + 9, part * 2, 4);
    const rim = grown * (0.8 + 0.55 * (clouds(Math.cos(angle) * 3 + 4, Math.sin(angle) * 3 + 4, part * 1.2 + 3, 3) - 0.35));
    const inside = smooth(rim, rim * 0.7, away);
    if (!inside) return [[0, 0, 0], 0];
    const heat = clamp((1.18 - part * 0.95) * (0.3 + puff * 1.3) - (away * 0.3) / grown + (1 - part) ** 8 * 0.5);
    // Pod koniec dym dziurawi się i znika.
    const holes = smooth(part * 1.3 - 0.75, part * 1.3 - 0.5, puff);
    const index = Math.max(1, stops.findIndex(([at]) => at >= heat));
    const [a, b] = [stops[index - 1]!, stops[index]!];
    return [mixColor(a[1], b[1], (heat - a[0]) / (b[0] - a[0])), inside * holes * clamp((1 - part) * 2.6)];
  });
}

const PITCH = 0.5;
const view = (width: number, height: number, more: object = {}) => ({ width, height, roll: PITCH, ...more });
const one = (sheet: string, width: number, height: number, frames: number, paint: Sprite['paint'], at?: readonly [number, number]): Sprite => ({ sheet, width, height, frames, paint, at });
const turnOf = (frame: number, frames: number) => (frame / frames) * 2 * Math.PI;

export const SPRITES: Record<string, Sprite> = {
  ship: one('small', 176, 128, 5, (i) => render(ship(), view(176, 128, { roll: PITCH + (i - 2) * 0.34, at: [84, 68] })), [84, 68]),
  scout: one('small', 96, 80, 8, (i) => render(scout(), view(96, 80, { roll: PITCH + turnOf(i, 8) }))),
  dart: one('small', 104, 68, 6, (i) => render(dart(), view(104, 68, { roll: turnOf(i, 6) / 2 }))),
  spinner: one('small', 96, 84, 6, (i) => render(spinner().map(([solid, material]) => [turn(solid, 'y', turnOf(i, 6) / 4), material] as Part), view(96, 84, { roll: 0.75, spin: 0.25 }))),
  mine: one('small', 92, 92, 6, (i) => render(mine(Math.sin(turnOf(i, 6)) ** 2), view(92, 92, { roll: turnOf(i, 6) / 4, yaw: turnOf(i, 6) / 4 }))),
  turret: one('small', 104, 72, 1, () => render(turretBase(), view(104, 72, { roll: 0.25, at: [52, 46] })), [52, 46]),
  barrel: one('small', 104, 34, 1, () => render(turretBarrel(), view(104, 34, { at: [52, 17] })), [52, 17]),
  gunship: one('small', 208, 156, 2, (i) => render(gunship(i), view(208, 156, { at: [102, 80] })), [102, 80]),
  rock: one('small', 136, 136, 12, (i) => render(rock(), view(136, 136, { roll: 0.4, yaw: turnOf(i, 12) }))),
  seeker: one('small', 108, 68, 6, (i) => render(seeker(turnOf(i, 6)), view(108, 68, { roll: 0.3 }))),
  pod: one('small', 96, 92, 6, (i) => render(pod(), view(96, 92, { roll: turnOf(i, 6) / 3, yaw: 0.25 }))),
  capsule: one('small', 60, 72, 6, (i) => render(capsule(), view(60, 72, { roll: 0.35, yaw: turnOf(i, 6) / 3 }))),
  homing: one('small', 48, 30, 1, () => render(missile(), view(48, 30, { roll: 0.5 }))),
  gun: one('small', 60, 18, 1, () => flat(60, 18, (x, y) => light(Math.hypot(x / 24, y / 4.2), 0xffffff, 0x50e8ff))),
  side: one('small', 42, 18, 1, () => flat(42, 18, (x, y) => light(Math.hypot(x / 15, y / 4.4), 0xffffff, 0x90ff60))),
  plasma: one('small', 96, 84, 4, (i) => flat(96, 84, (x, y) => {
    const wave = 1 + 0.1 * Math.sin(Math.atan2(y, x) * 5 + turnOf(i, 4));
    return light(Math.hypot((x - 6) / (x > 6 ? 24 : 36), y / 25) * wave, 0xffffff, 0xc060ff, 0.55);
  })),
  drone: one('small', 60, 52, 1, () => render(drone(), view(60, 52))),
  pellet: one('small', 44, 18, 1, () => flat(44, 18, (x, y) => light(Math.hypot(x / 16, y / 4), 0xffffff, 0x7898ff))),
  bomb: one('small', 56, 36, 1, () => render(bomb(), view(56, 36))),
  saw: one('small', 84, 84, 1, () => render(saw(), view(84, 84, { roll: 0, yaw: Math.PI / 2 }))),
  // Fala uderzeniowa: cienki, świecący łuk wygięty do przodu.
  wave: one('small', 96, 300, 1, () => flat(96, 300, (x, y) => {
    const up = y / 146;
    if (Math.abs(up) >= 1) return [[0, 0, 0], 0];
    const d = x - 30 + 52 * up * up;
    const thick = 15 * (1 - up * up) ** 0.6;
    return [mixColor([1, 1, 1], rgb(0x40e8d8), smooth(0, 1, Math.abs(d) / thick)), (d > 0 ? smooth(thick, thick * 0.4, d) : clamp(1 + d / (thick * 3)) ** 1.6) * (1 - up * up) ** 0.4];
  })),
  // Niebieskie płomienie gracza nie mylą się z ognistymi pociskami wrogów.
  blaze: one('small', 64, 64, 4, (i) => flat(64, 64, (x, y) => {
    const d = (Math.hypot(x, y) / 27) * (0.65 + 0.8 * clouds(x / 9 + i * 7, y / 9 + 3, i, 3));
    return [mixColor(rgb(0xe8fcff), rgb(0x3878ff), smooth(0.15, 0.85, d)), smooth(1, 0.5, d)];
  })),
  flak: one('small', 48, 48, 1, () => flat(48, 48, (x, y) => light(Math.hypot(x, y) / (13 + 3.5 * Math.cos(Math.atan2(y, x) * 8)), 0xffffff, 0xa0f040))),
  star: one('small', 40, 40, 1, () => flat(40, 40, (x, y) => light(Math.hypot(x, y) / (9.5 + 4.5 * Math.cos(Math.atan2(y, x) * 5)), 0xffffff, 0xa0f040))),
  vortex: one('small', 256, 256, 1, () => flat(256, 256, (x, y) => {
    const d = Math.hypot(x, y) / 126;
    if (d >= 1) return [[0, 0, 0], 0];
    const arms = 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 3 + 9 * Math.sqrt(d));
    const mist = clouds(x / 22 + 4, y / 22 + 4, 1, 3);
    const core = smooth(0.2, 0.15, d);
    const rim = smooth(0.13, 0.2, d) * smooth(0.34, 0.2, d);
    const color = mixColor(mixColor(rgb(0x5c38e0), rgb(0x78e8ff), arms * mist * 1.3), [1, 1, 1], rim * 0.9);
    return [mixColor(color, rgb(0x08041c), core), Math.max(core, clamp(rim + arms * (0.35 + mist) * (1 - d) ** 0.8))];
  })),
  orb: one('small', 40, 40, 2, (i) => flat(40, 40, (x, y) => light(Math.hypot(x, y) / (10.5 + i), 0xffffff, 0xff4c9c), 0.5)),
  bolt: one('small', 52, 28, 1, () => flat(52, 28, (x, y) => light(Math.hypot(x / 18, y / 7), 0xffffff, 0xffa030), 0.5)),
  fire: one('small', 48, 48, 4, (i) => flat(48, 48, (x, y) => light((Math.hypot(x, y) / 14) * (0.82 + 0.5 * clouds(x / 7 + i * 9, y / 7, i, 2)), 0xfff8c0, 0xff5428, 0.5), 0.35)),
  flame: one('small', 84, 32, 4, (i) => flat(84, 32, (x, y) => {
    const along = (36 - x) / (62 + 8 * Math.sin(i * 2.4));
    if (along < 0 || along > 1) return [[0, 0, 0], 0];
    const wide = 9 * Math.sin(Math.min(1, along * 3 + 0.35) * Math.PI * 0.5) * (1 - along) ** 0.7;
    const d = Math.abs(y + (noise(along * 5, i * 7) - 0.5) * 6 * along) / (wide + 0.01);
    return [mixColor(rgb(0xffffff), rgb(0x38a8ff), smooth(0.1, 0.9, d + along * 0.6)), smooth(1.5, 0.5, d) * (1 - along) ** 0.6];
  })),
  glow: one('small', 128, 128, 1, () => flat(128, 128, (x, y) => [[1, 1, 1], clamp(1 - Math.hypot(x, y) / 62) ** 2])),
  spark: one('small', 20, 20, 1, () => flat(20, 20, (x, y) => [[1, 1, 1], clamp(1.4 - Math.hypot(x, y) / 6)])),
  shield: one('small', 196, 148, 1, () => flat(196, 148, (x, y) => {
    const d = Math.hypot(x / 94, y / 70);
    const shine = smooth(0.75, 0.97, d) * smooth(1, 0.97, d);
    const spot = clamp(1 - Math.hypot(x / 94 + 0.45, y / 70 + 0.55) / 0.4) ** 2;
    return [mixColor(rgb(0x48d8ff), [1, 1, 1], spot), d < 1 ? clamp(0.08 + shine * 0.75 + spot * 0.5) : 0];
  })),
  boom: one('small', 224, 224, 14, (i) => explosion((i + 0.5) / 14, 224)),
  crab: one('crab', 440, 460, 3, (i) => render(crab(i), view(440, 460, { roll: 0.25, yaw: 0.3, at: [226, 230], samples: 2 })), [226, 230]),
  wyrm: one('wyrm', 212, 192, 1, () => render(wyrmHead(), view(212, 192, { roll: 0.25, at: [96, 106] })), [96, 106]),
  segment: one('wyrm', 120, 140, 1, () => render(wyrmSegment(), view(120, 140, { roll: 0.2, at: [58, 74] })), [58, 74]),
  gate: one('gate', 400, 880, 2, (i) => render(gate(i === 1), view(400, 880, { roll: 0, yaw: 0.45, at: [190, 440], samples: 2 })), [190, 440]),
  beast: one('beast', 460, 450, 3, (i) => render(beast(i), view(460, 450, { roll: 0.15, yaw: 0.35, at: [224, 240], samples: 2 })), [224, 240]),
  eye: one('eye', 540, 540, 2, (i) => render(eye(i), view(540, 540, { roll: 0.1, yaw: 0.6, at: [250, 270], samples: 2 })), [250, 270]),
  guard: one('eye', 88, 88, 4, (i) => render(guard(), view(88, 88, { roll: 0.5, yaw: turnOf(i, 4) / 4 }))),
};

/** Duży statek lecący w górę na skos, na kafelek ekranu startowego. */
export const tileShip = (size: number): Uint8ClampedArray => render(ship(), { width: size, height: size, roll: 0.95, yaw: -0.25, spin: 0.42, scale: 2.45, at: [size * 0.47, size * 0.52] });
