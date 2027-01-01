// Maluje obrazki do Picsblox: node scripts/pictures/render.mjs [folder] [nazwy...]
// Bez nazw maluje wszystkie. Domyślnie zapisuje je w src/blocks/pictures.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const [folder = here('../../src/blocks/pictures'), ...chosen] = process.argv.slice(2);
const names = chosen.length ? chosen : readdirSync(here('scenes')).map((file) => file.replace('.mjs', ''));
mkdirSync(folder, { recursive: true });

const browser = await chromium.launch();
await Promise.all(
  names.map(async (name) => {
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(name, error.message));
    await page.route('http://obrazki/**', (route) => {
      const { pathname } = new URL(route.request().url());
      return pathname === '/'
        ? route.fulfill({ contentType: 'text/html', body: '' })
        : route.fulfill({ contentType: 'text/javascript', body: readFileSync(here(`.${pathname}`), 'utf8') });
    });
    await page.goto('http://obrazki/');
    const data = await page.evaluate(async (scene) => {
      const { newLayer, WIDTH, HEIGHT } = await import('/brush.mjs');
      const { paint } = await import(`/scenes/${scene}.mjs`);
      const ctx = newLayer();
      paint(ctx);
      const small = new OffscreenCanvas(WIDTH, HEIGHT);
      const context = small.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(ctx.canvas, 0, 0, WIDTH, HEIGHT);
      const blob = await small.convertToBlob({ type: 'image/webp', quality: 0.86 });
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    }, name);
    writeFileSync(`${folder}/${name}.webp`, Buffer.from(data));
    console.log(name, `${Math.round(data.length / 1024)} KB`);
  }),
);
await browser.close();
