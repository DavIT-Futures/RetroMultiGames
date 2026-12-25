import type * as Phaser from 'phaser';
import { COLORS } from '../theme';

/** Rysunki z góry, głową do góry ekranu: obraca się je w stronę ruchu. Dwie klatki to przebieranie łapami. */
const PIXEL = 4;

const MOLE = [
  [
    '......pp......',
    '.....pppp.....',
    '.....mmmm.....',
    'pp..mmmmmm....',
    'pppmmkmmkmm...',
    '.ppmmmmmmmmpp.',
    '...mmmmmmmmppp',
    '...mmmmmmmm.pp',
    '...mmmmmmmm...',
    '...mmmmmmmmp..',
    '..pmmmmmmmmp..',
    '..p.mmmmmm....',
    '.....mmmm.....',
    '......pp......',
  ],
  [
    '......pp......',
    '.....pppp.....',
    '.....mmmm.....',
    '....mmmmmm..pp',
    '...mmkmmkmmppp',
    '.ppmmmmmmmmpp.',
    'pppmmmmmmmm...',
    'pp.mmmmmmmm...',
    '...mmmmmmmm...',
    '..pmmmmmmmm...',
    '..pmmmmmmmmp..',
    '....mmmmmm.p..',
    '.....mmmm.....',
    '......pp......',
  ],
];

const WEASEL = [
  [
    '......kk......',
    '.....wwww.....',
    '....bbbbbb....',
    '...bbkbbkbb...',
    '...bbbbbbbb...',
    '....bbwwbb....',
    '...bbbwwbb....',
    '....bbwwbbb...',
    '....bbwwbb....',
    '....bbbbbb....',
    '....bbbbbbb...',
    '...bbbbbb.....',
    '......bbb.....',
    '.......bkk....',
  ],
  [
    '......kk......',
    '.....wwww.....',
    '....bbbbbb....',
    '...bbkbbkbb...',
    '...bbbbbbbb...',
    '....bbwwbb....',
    '....bbwwbbb...',
    '...bbbwwbb....',
    '....bbwwbb....',
    '....bbbbbb....',
    '...bbbbbbb....',
    '.....bbbbbb...',
    '.....bbb......',
    '....kkb.......',
  ],
];

const ONION = [
  [
    '......s.......',
    '.....s..s.....',
    '......ss......',
    '......oo......',
    '....oooooo....',
    '...oowooroo...',
    '..oowoooroo...',
    '..oowoooorooo.',
    '..oowoooorooo.',
    '..oooooooroo..',
    '...oooooroo...',
    '....oooooo....',
    '.....r..r.....',
    '..............',
  ],
];

const INK = COLORS.floor;
const CREAM = COLORS.stripes[4]!;

/** Nazwy obrazków w Phaserze: do nazwy dochodzi numer klatki. */
export const MOLE_IMAGE = 'mole';
export const ONION_IMAGE = 'onion';
export const SCARED_IMAGE = 'weasel-scared';
export const weaselImage = (index: number) => `weasel-${index}-`;

export function drawArt(scene: Phaser.Scene): void {
  draw(scene, MOLE_IMAGE, MOLE, { m: COLORS.mole, p: COLORS.molePaw, k: INK });
  draw(scene, ONION_IMAGE, ONION, {
    o: COLORS.stripes[3]!,
    r: COLORS.stripes[2]!,
    w: CREAM,
    s: COLORS.snake,
  });
  draw(scene, SCARED_IMAGE, WEASEL, { b: COLORS.computerMark, w: CREAM, k: INK });
  COLORS.weasels.forEach((color, i) => draw(scene, weaselImage(i), WEASEL, { b: color, w: CREAM, k: COLORS.soilDark }));
}

function draw(scene: Phaser.Scene, name: string, frames: string[][], palette: Record<string, number>): void {
  frames.forEach((rows, frame) => {
    if (scene.textures.exists(name + frame)) return;
    const graphics = scene.make.graphics({}, false);
    rows.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        const color = palette[pixel];
        if (color !== undefined) graphics.fillStyle(color).fillRect(x * PIXEL, y * PIXEL, PIXEL, PIXEL);
      }),
    );
    graphics.generateTexture(name + frame, rows[0]!.length * PIXEL, rows.length * PIXEL).destroy();
  });
}
