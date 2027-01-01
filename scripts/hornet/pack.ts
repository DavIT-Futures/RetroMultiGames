// Układa klatki z render.ts w arkusze: node --experimental-strip-types scripts/hornet/pack.ts FOLDER FOLDER_Z_GRĄ
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SPRITES } from './sprites.ts';

const [folder, target] = process.argv.slice(2);
if (!folder || !target) throw new Error('Podaj folder z klatkami i folder na opis arkuszy');
const GAP = 2;

for (const sheet of new Set(Object.values(SPRITES).map((sprite) => sprite.sheet))) {
  const frames = Object.entries(SPRITES).flatMap(([name, sprite]) => (sprite.sheet === sheet ? Array.from({ length: sprite.frames }, (_, i) => ({ ...sprite, id: `${name}-${i}` })) : []));
  frames.sort((a, b) => b.height - a.height);
  const width = Math.max(1024, ...frames.map((frame) => frame.width + GAP), Math.min(2048, Math.ceil(Math.sqrt(frames.reduce((sum, one) => sum + one.width * one.height, 0) * 1.2))));
  let [x, y, row] = [0, 0, 0];
  const placed = frames.map((frame) => {
    if (x + frame.width > width) [x, y, row] = [0, y + row + GAP, 0];
    const spot = { frame, x, y };
    x += frame.width + GAP;
    row = Math.max(row, frame.height);
    return spot;
  });
  const height = y + row;
  const pixels = Buffer.alloc(width * height * 4);
  const places: Record<string, object> = {};
  for (const { frame, x, y } of placed) {
    const file = readFileSync(join(folder, `${frame.id}.pam`));
    const from = file.length - frame.width * frame.height * 4;
    for (let line = 0; line < frame.height; line++) file.copy(pixels, ((y + line) * width + x) * 4, from + line * frame.width * 4, from + (line + 1) * frame.width * 4);
    const [px, py] = frame.at ?? [frame.width / 2, frame.height / 2];
    places[frame.id] = { frame: { x, y, w: frame.width, h: frame.height }, pivot: { x: px / frame.width, y: py / frame.height } };
  }
  writeFileSync(join(folder, `sheet-${sheet}.pam`), Buffer.concat([Buffer.from(`P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), pixels]));
  writeFileSync(join(target, `${sheet}.json`), `${JSON.stringify({ frames: places })}\n`);
  console.log(sheet, width, height);
}
