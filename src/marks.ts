import * as Phaser from 'phaser';
import { COLORS } from './theme';
import type { Mark } from './ticTacToe/rules';

const MARKS: Record<Mark, { color: number; rows: string[] }> = {
  X: {
    color: COLORS.playerMark,
    rows: [
      '##.....##',
      '###...###',
      '.###.###.',
      '..#####..',
      '...###...',
      '..#####..',
      '.###.###.',
      '###...###',
      '##.....##',
    ],
  },
  O: {
    color: COLORS.computerMark,
    rows: [
      '..#####..',
      '.#######.',
      '###...###',
      '##.....##',
      '##.....##',
      '##.....##',
      '###...###',
      '.#######.',
      '..#####..',
    ],
  },
};

/** Pikselowy krzyżyk albo kółko, 9 na 9 dużych pikseli, ze środkiem w podanym miejscu. */
export function drawMark(graphics: Phaser.GameObjects.Graphics, x: number, y: number, mark: Mark, pixel: number): void {
  const { color, rows } = MARKS[mark];
  const offset = (-rows.length * pixel) / 2;
  graphics.fillStyle(color);
  rows.forEach((row, r) =>
    [...row].forEach((filled, c) => {
      if (filled === '#') graphics.fillRect(x + offset + c * pixel, y + offset + r * pixel, pixel, pixel);
    }),
  );
}
