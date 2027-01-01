// Maluje grafikę Nova Hornet: node --experimental-strip-types scripts/hornet/render.ts FOLDER [nazwy...]
// Zapisuje surowe piksele RGBA, a resztę robi make.sh.
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { SCENERY } from './scenery.ts';
import { SPRITES } from './sprites.ts';

interface Job {
  name: string;
  frame: number;
}
const sizeOf = (name: string) => (SPRITES[name] ?? SCENERY[name])!;

if (isMainThread) {
  const [folder, ...only] = process.argv.slice(2);
  if (!folder) throw new Error('Podaj folder na obrazki');
  mkdirSync(folder, { recursive: true });
  const names = [...Object.keys(SPRITES), ...Object.keys(SCENERY)].filter((name) => !only.length || only.includes(name));
  // Największe obrazki najpierw, żeby na końcu nikt nie czekał na jednego.
  const jobs = names.flatMap((name) => Array.from({ length: SPRITES[name]?.frames ?? 1 }, (_, frame): Job => ({ name, frame })));
  jobs.sort((a, b) => sizeOf(b.name).width * sizeOf(b.name).height - sizeOf(a.name).width * sizeOf(a.name).height);
  for (let i = 0; i < availableParallelism(); i++) {
    const worker = new Worker(new URL(import.meta.url), { workerData: folder });
    const next = () => {
      const job = jobs.shift();
      if (job) worker.postMessage(job);
      else void worker.terminate();
    };
    worker.on('message', next);
    worker.on('error', (error) => {
      console.error(error);
      process.exit(1);
    });
    next();
  }
} else {
  parentPort!.on('message', ({ name, frame }: Job) => {
    const { width, height, paint } = sizeOf(name);
    const header = `P7\nWIDTH ${width}\nHEIGHT ${height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`;
    writeFileSync(join(workerData, `${name}-${frame}.pam`), Buffer.concat([Buffer.from(header), Buffer.from(paint(frame))]));
    parentPort!.postMessage('gotowe');
  });
}
