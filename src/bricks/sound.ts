import * as Phaser from 'phaser';
import { loadOptions, VOLUMES } from '../race/options';
import { frequencyOf } from '../title/tracker';
import type { GameEvent } from './rules';

/** Dźwięki Boingbrix. Powstają w kodzie, a ich głośność jest taka jak dźwięków w opcjach Skid Kings. */

/** Kolejne cegły bez dotknięcia paletki grają coraz wyżej, po wesołej skali bez fałszywych nut. */
const SCALE = [0, 2, 4, 7, 9];
const noteOf = (combo: number) => frequencyOf(60 + SCALE[combo % 5]! + 12 * Math.min(2, Math.floor(combo / 5)));

export class BrickSound {
  private readonly context: AudioContext;
  private readonly output: GainNode;
  private hiss: AudioBuffer | null = null;

  /** Daje null, gdy dźwięki są wyłączone albo przeglądarka nie umie ich grać. */
  static create(scene: Phaser.Scene): BrickSound | null {
    const { sound } = scene;
    const volume = VOLUMES[loadOptions().sound];
    return volume && sound instanceof Phaser.Sound.WebAudioSoundManager ? new BrickSound(scene, sound, volume) : null;
  }

  private constructor(scene: Phaser.Scene, { context, destination }: Phaser.Sound.WebAudioSoundManager, volume: number) {
    this.context = context;
    this.output = new GainNode(context, { gain: volume * 0.5 });
    // Kilka cegieł i wybuch naraz nie mogą trzeszczeć.
    const limiter = context.createDynamicsCompressor();
    this.output.connect(limiter).connect(destination);
    // Ostatni dźwięk wybrzmiewa jeszcze po zmianie ekranu.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setTimeout(() => limiter.disconnect(), 1500));
  }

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

  private tone(type: OscillatorType, frequency: number, volume: number, length: number, delay = 0, slideTo = frequency): void {
    const start = this.context.currentTime + delay;
    const tone = new OscillatorNode(this.context, { type, frequency });
    tone.frequency.setValueAtTime(frequency, start);
    tone.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.004);
    gain.gain.setTargetAtTime(0, start + 0.01, length / 3);
    tone.connect(gain).connect(this.output);
    tone.start(start);
    tone.stop(start + length * 2);
  }

  private burst(): void {
    const { context } = this;
    if (!this.hiss) {
      this.hiss = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
      const wave = this.hiss.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    }
    const now = context.currentTime;
    const source = new AudioBufferSourceNode(context, { buffer: this.hiss });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 2400 });
    filter.frequency.setTargetAtTime(200, now, 0.1);
    const gain = new GainNode(context, { gain: 0.5 });
    gain.gain.setTargetAtTime(0, now + 0.02, 0.1);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(now);
  }
}
