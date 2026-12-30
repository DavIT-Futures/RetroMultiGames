import type * as Phaser from 'phaser';
import { addCar, carImage } from './carArt';
import type { CarModel } from './garage';
import { addGround, forgetGroundImage, groundKey, isGroundReady, STRIP_MARGIN } from './ground';
import { forgetGround, paintJob, type Painted, type PaintJob } from './painter';
import type { Track } from './tracks';
import { imageSize, viewHeight } from './view';

/**
 * Pracownia: rozdaje malowanie trasy i aut wątkom w tle. Trasę zaczyna już wtedy, gdy gracz wybiera auto,
 * więc przed startem zostaje mało albo nic do czekania.
 */

/** Szerokość pasa w pikselach. Węższe pasy lepiej dzielą pracę, ale każdy ma trochę zapasu po bokach. */
const STRIP = 220;
const MOST_WORKERS = 4;

type Waiting = { job: PaintJob; done: (image: ImageData) => void };

interface Canvas {
  key: string;
  track: Track;
  canvas: HTMLCanvasElement;
  strips: number;
  painted: { from: number; to: number }[];
}

let nextId = 1;
let workers: { worker: Worker; busy: Waiting | null }[] | null = null;
let queue: Waiting[] = [];
let ground: Canvas | null = null;
const cars = new Map<string, ImageData | 'waiting'>();

function hire(): NonNullable<typeof workers> {
  if (workers) return workers;
  workers = [];
  // Słabszy telefon ma mniej pamięci, a każdy wątek trzyma swoją kopię terenu.
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  const count = Math.min(MOST_WORKERS, memory < 4 ? 2 : MOST_WORKERS, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
  try {
    for (let i = 0; i < count; i++) {
      const hand: (typeof workers)[number] = { worker: new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' }), busy: null };
      hand.worker.onmessage = ({ data }: MessageEvent<Painted>) => {
        const { busy } = hand;
        hand.busy = null;
        if (busy?.job.id === data.id) busy.done(data.image);
        handOut();
      };
      hand.worker.onerror = (error) => {
        console.warn('Wątek malujący nie działa', error.message);
        dismiss();
      };
      workers.push(hand);
    }
  } catch (error) {
    console.warn('Nie ma wątków w tle', error);
    dismiss();
  }
  return workers;
}

/** Bez wątków w tle resztę pracy robi ekran ładowania, po kawałku na klatkę. */
function dismiss(): void {
  for (const { worker, busy } of workers ?? []) {
    worker.terminate();
    if (busy) queue.unshift(busy);
  }
  workers = [];
}

function handOut(): void {
  for (const hand of hire()) {
    if (hand.busy) continue;
    const next = queue.shift();
    if (!next) return;
    hand.busy = next;
    hand.worker.postMessage(next.job);
  }
}

/** Zaczyna malować trasę w tle, chyba że jest już gotowa albo właśnie się maluje. */
export function startGround(scene: Phaser.Scene, track: Track): void {
  const key = groundKey(track);
  if (ground?.key === key || isGroundReady(scene, track)) return;
  // Poprzednia trasa i jej pasy nie są już potrzebne, a zajmują dużo pamięci.
  forgetGroundImage(scene);
  queue = queue.filter(({ job }) => 'model' in job);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [imageSize(track.width), imageSize(viewHeight(track.height))];
  const context = canvas.getContext('2d')!;
  const count = Math.ceil(canvas.width / STRIP);
  const mine: Canvas = { key, track, canvas, strips: count, painted: [] };
  ground = mine;
  for (let i = 0; i < count; i++) {
    const [from, to] = [Math.round((i * canvas.width) / count), Math.round(((i + 1) * canvas.width) / count)];
    queue.push({
      job: { id: nextId++, key, track, from, to },
      done: (image) => {
        if (ground !== mine) return;
        context.putImageData(image, from - STRIP_MARGIN, 0, STRIP_MARGIN, 0, to - from, image.height);
        mine.painted.push({ from, to });
        if (mine.painted.length < count) return;
        forgetGround();
        for (const { worker } of workers ?? []) worker.postMessage(null);
      },
    });
  }
  handOut();
}

/** Zaczyna malować auta, których jeszcze nie ma. Są małe, więc idą przed trasą. */
export function startCars(scene: Phaser.Scene, models: CarModel[]): void {
  for (const id of cars.keys()) if (!models.some((model) => model.id === id)) cars.delete(id);
  queue = queue.filter(({ job }) => !('model' in job) || cars.has(job.model.id));
  const missing = models.filter((model) => !cars.has(model.id) && !scene.textures.exists(carImage(model)));
  for (const model of [...new Set(missing)].reverse()) {
    cars.set(model.id, 'waiting');
    queue.unshift({ job: { id: nextId++, model }, done: (image) => cars.has(model.id) && cars.set(model.id, image) });
  }
  handOut();
}

/** Gdy nie ma wątków, wykonuje jedno zadanie tutaj. */
export function lendHand(): void {
  if (hire().length) return;
  const next = queue.shift();
  next?.done(paintJob(next.job));
}

/** Wstawia auta, które są już namalowane, najwyżej jedno na raz, i mówi, ile z nich jest gotowych. */
export function collectCars(scene: Phaser.Scene, models: CarModel[]): number {
  const fresh = models.find((model) => cars.get(model.id) instanceof ImageData);
  if (fresh) {
    addCar(scene, fresh, cars.get(fresh.id) as ImageData);
    cars.delete(fresh.id);
  }
  return models.filter((model) => scene.textures.exists(carImage(model))).length;
}

/** Namalowane dotąd pasy trasy razem z całym obrazkiem. */
export const groundSoFar = (track: Track): Readonly<Canvas> | null => (ground?.key === groundKey(track) ? ground : null);

/** Wstawia trasę do gry, jeśli jest już cała. */
export function collectGround(scene: Phaser.Scene, track: Track): boolean {
  if (isGroundReady(scene, track)) return true;
  const mine = groundSoFar(track);
  if (!mine || mine.painted.length < mine.strips) return false;
  addGround(scene, track, mine.canvas);
  ground = null;
  return true;
}
