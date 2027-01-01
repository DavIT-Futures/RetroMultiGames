import * as Phaser from 'phaser';
import { loadOptions, VOLUMES } from './race/options';

/** Dźwięki małych gier, złożone w kodzie z prostych tonów i szumu. Głośność jest taka jak dźwięków w opcjach Skid Kings. */
export class Beeper {
  protected readonly context: AudioContext;
  protected readonly output: GainNode;
  private hiss: AudioBuffer | null = null;

  /** Daje null, gdy dźwięki są wyłączone albo przeglądarka nie umie ich grać. */
  static create<T extends Beeper>(this: new (...args: ConstructorParameters<typeof Beeper>) => T, scene: Phaser.Scene): T | null {
    const { sound } = scene;
    const volume = VOLUMES[loadOptions().sound];
    return volume && sound instanceof Phaser.Sound.WebAudioSoundManager ? new this(scene, sound, volume) : null;
  }

  constructor(scene: Phaser.Scene, { context, destination }: Phaser.Sound.WebAudioSoundManager, volume: number) {
    this.context = context;
    this.output = new GainNode(context, { gain: volume * 0.5 });
    // Kilka cegieł i wybuch naraz nie mogą trzeszczeć.
    const limiter = context.createDynamicsCompressor();
    this.output.connect(limiter).connect(destination);
    // Ostatni dźwięk wybrzmiewa jeszcze po zmianie ekranu.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setTimeout(() => limiter.disconnect(), 1500));
  }

  protected tone(type: OscillatorType, frequency: number, volume: number, length: number, delay = 0, slideTo = frequency): void {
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

  /** Wybuch: szum, który szybko robi się niski. */
  protected burst(volume = 0.5, length = 0.1, brightness = 2400): void {
    const { context } = this;
    if (!this.hiss) {
      this.hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const wave = this.hiss.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    }
    const now = context.currentTime;
    const source = new AudioBufferSourceNode(context, { buffer: this.hiss });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: brightness });
    filter.frequency.setTargetAtTime(200, now, length);
    const gain = new GainNode(context, { gain: volume });
    gain.gain.setTargetAtTime(0, now + 0.02, length);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(now);
    source.stop(now + length * 7);
  }
}
