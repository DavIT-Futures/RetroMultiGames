// Liczy obrazy na ekran startowy i zapisuje je jako PPM: node scripts/title/render.mjs pion /tmp/pion.ppm [promienie] [zmniejszenie]
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

if (isMainThread) {
  const { bundle } = await import('./bundle.mjs');
  const [name, file, samples = '2', shrink = '1'] = process.argv.slice(2);
  const scene = await bundle('scene');
  const { SHOTS, GRID_CELLS, GRID_MODELS } = await import(scene);
  const shot = Object.fromEntries(Object.entries(SHOTS[name]).map(([key, value]) => [key, key === 'eye' ? value : Math.round(value / Number(shrink))]));
  const grids = GRID_MODELS.map(() => new SharedArrayBuffer(GRID_CELLS));
  const image = Buffer.alloc(shot.width * shot.height * 3);
  let [car, row, left] = [0, 0, shot.height];
  const carved = [];
  await new Promise((done, fail) => {
    const workers = Array.from({ length: Math.max(availableParallelism() - 1, 1) }, () => new Worker(fileURLToPath(import.meta.url), { workerData: { scene, shot, samples: Number(samples), grids, models: GRID_MODELS } }));
    const waiting = [];
    const next = (worker) => {
      if (car < grids.length) worker.postMessage({ car: car++ });
      else if (carved.length < grids.length) waiting.push(worker);
      else if (row < shot.height) worker.postMessage({ row: row++ });
    };
    for (const worker of workers) {
      worker.on('error', fail);
      worker.on('message', (message) => {
        if ('line' in message) {
          image.set(message.line, message.row * shot.width * 3);
          if (!--left) {
            for (const one of workers) void one.terminate();
            done();
          }
        } else {
          carved.push(message.car);
          if (carved.length === grids.length) waiting.splice(0).forEach(next);
        }
        next(worker);
      });
      next(worker);
    }
  });
  writeFileSync(file, Buffer.concat([Buffer.from(`P6\n${shot.width} ${shot.height}\n255\n`), image]));
} else {
  const { scene, shot, samples, grids, models } = workerData;
  const { carve, renderRow, useGrids } = await import(scene);
  const views = grids.map((grid) => new Uint8Array(grid));
  useGrids(views);
  parentPort.on('message', ({ car, row }) => {
    if (car !== undefined) {
      carve(models[car], views[car]);
      parentPort.postMessage({ car });
    } else parentPort.postMessage({ row, line: renderRow(shot, row, samples) });
  });
}
