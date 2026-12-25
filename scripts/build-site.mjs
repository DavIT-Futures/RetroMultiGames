// Składa stronę projektu w folderze `pages`: opis w katalogu głównym, aplikacja w `graj/`,
// a w `aktualizacja/` paczka, którą aplikacja na Androida pobiera, żeby się zaktualizować.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const { version, nativeVersion } = JSON.parse(readFileSync('package.json', 'utf8'));

rmSync('pages', { recursive: true, force: true });
cpSync('site', 'pages', { recursive: true });
cpSync('dist', 'pages/graj', { recursive: true });
for (const file of ['mascot.svg', 'icon-192.png']) cpSync(`public/${file}`, `pages/${file}`);
for (const font of ['press-start-2p', 'vt323']) {
  for (const subset of ['latin', 'latin-ext']) {
    const file = `${font}-${subset}-400-normal.woff2`;
    cpSync(`node_modules/@fontsource/${font}/files/${file}`, `pages/fonts/${file}`);
  }
}

const html = readFileSync('site/index.html', 'utf8');
writeFileSync('pages/index.html', html.replaceAll('{{version}}', version));

mkdirSync('pages/aktualizacja');
const bundle = `retromultigames-${version}.zip`;
const bundlePath = resolve('pages/aktualizacja', bundle);
execFileSync('zip', ['-qr', bundlePath, '.'], { cwd: 'dist' });
const checksum = createHash('sha256').update(readFileSync(bundlePath)).digest('hex');
writeFileSync('pages/aktualizacja/latest.json', JSON.stringify({ version, nativeVersion, url: bundle, checksum }));
