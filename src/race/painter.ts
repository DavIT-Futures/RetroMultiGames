import { drawCar } from './carArt';
import type { CarModel } from './garage';
import { prepareGround, type GroundPainter } from './ground';
import { buildCourse, type Track } from './tracks';

/** Wątek w tle, który maluje pasy trasy i auta, żeby ekran się nie zacinał, a kilka rdzeni pracowało naraz. */

export type PaintJob = { id: number; model: CarModel } | { id: number; key: string; track: Track; from: number; to: number };
export interface Painted {
  id: number;
  image: ImageData;
}

/** Teren ostatniej trasy, wspólny dla wszystkich jej pasów. */
let ground: { key: string; painter: GroundPainter } | null = null;

export function paintJob(job: PaintJob): ImageData {
  if ('model' in job) return drawCar(job.model);
  if (ground?.key !== job.key) ground = { key: job.key, painter: prepareGround(buildCourse(job.track)) };
  const steps = ground.painter.paint(job.from, job.to);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Zwalnia pamięć po terenie, gdy trasa jest już cała. */
export const forgetGround = (): void => {
  ground = null;
};
