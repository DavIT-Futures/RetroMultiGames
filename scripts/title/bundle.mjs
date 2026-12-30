import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

/** Składa plik TypeScript z tego folderu w jeden moduł dla Node i zwraca jego ścieżkę. */
export async function bundle(name) {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const outDir = join(tmpdir(), `rmg-title-${name}`);
  // Phaser potrzebuje przeglądarki, a tu wystarczą same rysunki.
  const noPhaser = { name: 'no-phaser', enforce: 'pre', resolveId: (id) => (id === 'phaser' ? '\0phaser' : null), load: (id) => (id === '\0phaser' ? 'export const Textures = {}; export default {};' : null) };
  await build({ root, configFile: false, publicDir: false, logLevel: 'error', plugins: [noPhaser], ssr: { noExternal: true }, build: { ssr: join(root, `scripts/title/${name}.ts`), outDir, emptyOutDir: true, rollupOptions: { output: { entryFileNames: `${name}.mjs` } } } });
  return join(outDir, `${name}.mjs`);
}
