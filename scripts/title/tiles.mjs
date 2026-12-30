// Maluje kafelki małych gier i zapisuje je jako PPM: node scripts/title/tiles.mjs /tmp/kafelki
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundle } from './bundle.mjs';

globalThis.ImageData ??= class {
  constructor(width, height) {
    Object.assign(this, { width, height, data: new Uint8ClampedArray(width * height * 4) });
  }
};

const folder = process.argv[2];
mkdirSync(folder, { recursive: true });
const { NAMES, paintPoster } = await import(await bundle('posters'));
for (const name of NAMES) {
  const { width, height, image } = paintPoster(name, 740);
  writeFileSync(join(folder, `${name}.ppm`), Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), Buffer.from(image.data.filter((_, i) => i % 4 < 3))]));
}
