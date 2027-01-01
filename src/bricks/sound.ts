import { Beeper } from '../beeper';
import { frequencyOf } from '../title/tracker';
import type { GameEvent } from './rules';

/** Dźwięki Ballblox. Powstają w kodzie, a ich głośność jest taka jak dźwięków w opcjach Skid Kings. */

/** Kolejne cegły bez dotknięcia paletki grają coraz wyżej, po wesołej skali bez fałszywych nut. */
const SCALE = [0, 2, 4, 7, 9];
const noteOf = (combo: number) => frequencyOf(60 + SCALE[combo % 5]! + 12 * Math.min(2, Math.floor(combo / 5)));

export class BrickSound extends Beeper {
  play(event: GameEvent): void {
    switch (event.type) {
      case 'broken':
        this.tone('triangle', noteOf(event.combo - 1), 0.5, 0.16);
        this.tone('sine', noteOf(event.combo - 1) * 3, 0.12, 0.06);
        break;
      case 'hit':
        // Stal dzwoni nieharmonicznie.
        for (const [pitch, volume] of [[1180, 0.16], [1890, 0.1], [2960, 0.06]] as const) this.tone('sine', pitch * (event.kind === '#' ? 1 : 0.7), volume, 0.22);
        break;
      case 'paddle':
        this.tone('sine', 210, 0.75, 0.13, 0, 105);
        break;
      case 'wall':
        this.tone('sine', 330, 0.16, 0.05, 0, 240);
        break;
      case 'boom':
        this.tone('sine', 130, 0.9, 0.4, 0, 36);
        this.burst();
        break;
      case 'power':
        [0, 4, 7, 12].forEach((step, i) => this.tone('triangle', frequencyOf(67 + step), 0.34, 0.16, i * 0.06));
        break;
      case 'lost':
        [57, 53, 48].forEach((pitch, i) => this.tone('triangle', frequencyOf(pitch), 0.5, 0.26, i * 0.15, frequencyOf(pitch - 1)));
        break;
    }
  }

  cleared(): void {
    [60, 64, 67, 72, 67, 72, 76].forEach((pitch, i) => this.tone('triangle', frequencyOf(pitch), 0.42, i === 6 ? 0.7 : 0.18, i * 0.1));
  }
}
