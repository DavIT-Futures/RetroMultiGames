import { Beeper } from '../beeper';
import { synthesizeShout } from '../race/shouts';
import { frequencyOf } from '../title/tracker';
import type { GameEvent } from './rules';
import { SHOUTS } from './shouts';

type Shout = keyof typeof SHOUTS;
const samples = new Map<Shout, Float32Array<ArrayBuffer>>();

/** Dźwięki Nova Hornet: strzały, wybuchy i głos komputera pokładowego. */
export class HornetSound extends Beeper {
  private speaking = 0;
  private lastBoom = 0;
  private lastHit = 0;

  play(event: GameEvent): void {
    const now = this.context.currentTime;
    switch (event.type) {
      case 'shot':
        // Strzałów jest mnóstwo, więc są ciche.
        if (event.kind === 'gun') this.tone('triangle', 980, 0.1, 0.07, 0, 340);
        else if (event.kind === 'homing') this.tone('sawtooth', 160, 0.07, 0.22, 0, 420);
        else if (event.kind === 'plasma') this.tone('sine', 620, 0.24, 0.24, 0, 130);
        break;
      case 'boom':
        // Kilka wybuchów w tej samej chwili to jeden dźwięk.
        if (now - this.lastBoom < 0.05) break;
        this.lastBoom = now;
        this.burst(Math.min(0.75, 0.2 + event.size / 140), 0.07 + event.size / 700, 1500 + 40000 / event.size);
        this.tone('sine', 150 - event.size * 0.7, 0.5, 0.12 + event.size / 300, 0, 38);
        break;
      case 'hit':
      case 'clink':
        if (now - this.lastHit < 0.05) break;
        this.lastHit = now;
        if (event.type === 'hit') this.tone('square', 260, 0.05, 0.04, 0, 180);
        else this.tone('sine', 1900, 0.08, 0.09);
        break;
      case 'capsule':
        [0, 7].forEach((step, i) => this.tone('triangle', frequencyOf(72 + step), 0.34, 0.12, i * 0.06));
        break;
      case 'bonus':
      case 'life':
        [0, 4, 7, 12].forEach((step, i) => this.tone('triangle', frequencyOf(67 + step), 0.34, 0.16, i * 0.06));
        if (event.type === 'life') this.shout('life');
        break;
      case 'upgrade':
        [0, 5, 9].forEach((step, i) => this.tone('triangle', frequencyOf(64 + step), 0.24, 0.16, i * 0.05));
        this.shout(event.upgrade);
        break;
      case 'denied':
        this.tone('square', 130, 0.1, 0.1);
        break;
      case 'shield':
        this.tone('sine', 900, 0.4, 0.35, 0, 180);
        this.burst(0.25, 0.06, 5000);
        break;
      case 'lost':
        this.burst(0.9, 0.28, 2600);
        this.tone('sawtooth', 420, 0.28, 0.8, 0, 42);
        this.tone('sine', 110, 0.8, 0.6, 0, 30);
        break;
      case 'born':
        this.tone('sine', 180, 0.24, 0.5, 0, 620);
        break;
      case 'warning':
        for (let i = 0; i < 4; i++) this.tone('sawtooth', 330, 0.15, 0.42, i * 0.6, 520);
        this.shout('warning');
        break;
      case 'beam':
        this.tone('sawtooth', 90, 0.16, 1.1, 0, 760);
        this.tone('sawtooth', 70, 0.34, 0.8, 1.1, 58);
        break;
      case 'bossDown':
        for (let i = 0; i < 3; i++) this.tone('sine', 120, 0.9, 0.7, i * 0.9, 30);
        this.burst(1, 0.5, 3200);
        break;
    }
  }

  /** Zapowiedź na początku poziomu. */
  ready(): void {
    this.shout('ready');
  }

  cleared(): void {
    [57, 60, 64, 69, 64, 69, 72].forEach((pitch, i) => this.tone('triangle', frequencyOf(pitch), 0.42, i === 6 ? 0.8 : 0.18, i * 0.11));
  }

  /** Dwa okrzyki nie mówią naraz: nowy czeka, aż skończy się poprzedni, a gdy czekałby za długo, przepada. */
  private shout(name: Shout): void {
    const { context } = this;
    let wave = samples.get(name);
    if (!wave) samples.set(name, (wave = synthesizeShout(SHOUTS[name], context.sampleRate)));
    const start = Math.max(context.currentTime, this.speaking);
    if (start > context.currentTime + 0.6) return;
    const buffer = context.createBuffer(1, wave.length, context.sampleRate);
    buffer.copyToChannel(wave, 0);
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(new GainNode(context, { gain: 0.95 })).connect(this.output);
    source.start(start);
    this.speaking = start + buffer.duration;
  }
}
