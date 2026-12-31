import * as Phaser from 'phaser';
import { synthesizePuddle } from './effects';
import type { CarModel } from './garage';
import { LAPS, type Car } from './rules';
import { LAST_LAP, synthesizeShout, TURBO } from './shouts';

/** Dźwięki wyścigu. Wszystkie powstają w kodzie, więc gra nie wczytuje żadnych plików. */

/** Ile zapłonów na sekundę ma nagranie silnika przy zwykłej prędkości odtwarzania. */
const FIRING = 100;
/** Zapłony na sekundę na wolnych i na najwyższych obrotach. */
const IDLE = 34;
const REDLINE = 215;
/** Końce biegów jako część największej prędkości auta. */
const GEARS = [0.3, 0.5, 0.7, 0.88, 1.5];
/** Dalej niż tyle jednostek od gracza rywala nie słychać. */
const EARSHOT = 260;
/** Nagła zmiana prędkości, od której słychać uderzenie. */
const HIT = 16;
/** Głośność okrzyków. */
const SHOUT = 0.6;

interface Engine {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  pan: StereoPannerNode;
  gear: number;
  pitch: number;
}

interface Hiss {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Nagrania powstają raz na całą grę. */
let samples: { engine: AudioBuffer; noise: AudioBuffer; puddles: AudioBuffer[]; turbo: AudioBuffer; lastLap: AudioBuffer } | null = null;

export class RaceSound {
  private readonly context: AudioContext;
  private readonly output: GainNode;
  private readonly engines: Engine[];
  private readonly squeal: Hiss;
  private readonly gravel: Hiss;
  /** Szum deszczu: wysoki szelest kropli i niski pomruk ulewy. */
  private readonly rain: Hiss[];
  private last = { vx: 0, vy: 0, flying: false, wet: false, boost: 0 };
  private count = 0;
  private lap = 0;
  /** Do kiedy trwa ostatni okrzyk, żeby dwa nie nakładały się na siebie. */
  private shoutEnd = 0;

  /** Daje null, gdy przeglądarka nie umie grać dźwięków. */
  static create(scene: Phaser.Scene, cars: Car[], volume: number, isRaining: boolean): RaceSound | null {
    const { sound } = scene;
    return sound instanceof Phaser.Sound.WebAudioSoundManager ? new RaceSound(sound, cars, volume, isRaining) : null;
  }

  private constructor({ context, destination }: Phaser.Sound.WebAudioSoundManager, cars: Car[], volume: number, isRaining: boolean) {
    this.context = context;
    // Przeglądarka usypia dźwięk do pierwszego dotknięcia, a tu gracz już czegoś dotknął.
    if (context.state === 'suspended') void context.resume();
    samples ??= { engine: recordEngine(context), noise: recordNoise(context), puddles: [1, 2, 3].map(() => record(context, synthesizePuddle)), turbo: record(context, (rate) => synthesizeShout(TURBO, rate)), lastLap: record(context, (rate) => synthesizeShout(LAST_LAP, rate)) };
    this.output = context.createGain();
    this.output.gain.setValueAtTime(0, context.currentTime);
    this.output.gain.setTargetAtTime(volume, context.currentTime, 0.05);
    // Kilka silników i zderzenie naraz nie mogą trzeszczeć.
    const limiter = context.createDynamicsCompressor();
    this.output.connect(limiter).connect(destination);
    this.engines = cars.map(({ model }) => this.addEngine(model));
    this.squeal = this.addHiss('bandpass', 1500, 3);
    this.gravel = this.addHiss('lowpass', 620, 0.6);
    this.rain = isRaining ? [this.addHiss('highpass', 3200, 0.5), this.addHiss('bandpass', 520, 0.4)] : [];
    const [player] = cars;
    this.last = { vx: player!.vx, vy: player!.vy, flying: player!.flying, wet: !!player!.stain, boost: player!.boost };
  }

  /** Dopasowuje dźwięki do tego, co robią auta. Odliczanie to liczba na ekranie, a po starcie 0. */
  update(cars: Car[], lap: number, isRough: boolean, count: number, seconds: number): void {
    const player = cars[0]!;
    if (count !== this.count) this.beep(count ? 520 : 1040, count ? 0.16 : 0.5);
    this.count = count;
    cars.forEach((car, i) => this.playEngine(this.engines[i]!, car, player, count > 0));

    const speed = Math.hypot(player.vx, player.vy);
    const isRolling = !player.flying && speed > 25;
    this.fade(this.squeal.gain.gain, player.skidding && isRolling && !isRough ? 0.14 + Math.min(0.14, speed / 1300) : 0, 0.05);
    this.fade(this.gravel.gain.gain, isRolling && isRough ? 0.1 + Math.min(0.25, speed / 700) : 0, 0.06);
    this.squeal.source.playbackRate.setTargetAtTime(0.8 + speed / 500, this.context.currentTime, 0.1);

    const { last } = this;
    // Zwykła jazda, a nawet turbo, zmienia prędkość wolniej niż uderzenie.
    const change = Math.hypot(player.vx - last.vx, player.vy - last.vy) - 950 * seconds;
    if (change > HIT) this.thump(Math.min(1, change / 90), true);
    else if (last.flying && !player.flying) this.thump(0.45, false);
    if (player.stain === 'puddle' && !last.wet) this.splash(speed);
    // Po wznowieniu wyścigu okrążenie jest już znane i nie trzeba go ogłaszać.
    if (this.lap && lap > this.lap && lap === LAPS) this.shout(samples!.lastLap);
    this.lap = lap;
    if (player.boost > last.boost) this.shout(samples!.turbo);
    this.last = { vx: player.vx, vy: player.vy, flying: player.flying, wet: !!player.stain, boost: player.boost };
  }

  /** Głośność deszczu, od 0 do 1. */
  setRain(strength: number): void {
    this.rain.forEach(({ gain }, i) => this.fade(gain.gain, strength * (i ? 0.05 : 0.035), 0.4));
  }

  /** Krótka melodia na mecie: w górę za wygraną, a za resztę spokojniejsza. */
  finish(won: boolean): void {
    const notes = won ? [523, 659, 784, 1047] : [523, 440, 392];
    notes.forEach((note, i) => this.beep(note, i === notes.length - 1 ? 0.6 : 0.16, i * 0.13));
  }

  /** Grzmot, który przetacza się i cichnie przez kilka sekund. */
  thunder(): void {
    const now = this.context.currentTime + 0.5 + Math.random() * 0.8;
    const source = new AudioBufferSourceNode(this.context, { buffer: samples!.noise, loop: true, playbackRate: 0.5 });
    const filter = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 420, Q: 0.7 });
    filter.frequency.setTargetAtTime(90, now, 0.7);
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setTargetAtTime(0.75, now, 0.03);
    for (let i = 1; i < 6; i++) gain.gain.setTargetAtTime((0.2 + Math.random() * 0.5) / i, now + i * 0.32, 0.12);
    gain.gain.setTargetAtTime(0, now + 2, 0.5);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(now, Math.random());
    source.stop(now + 5);
  }

  stop(): void {
    const { currentTime } = this.context;
    this.output.gain.cancelScheduledValues(currentTime);
    this.output.gain.setTargetAtTime(0, currentTime, 0.03);
    for (const { source } of [...this.engines, this.squeal, this.gravel, ...this.rain]) source.stop(currentTime + 0.25);
    this.engines[0]!.source.onended = () => this.output.disconnect();
  }

  private addEngine({ speed, mass }: CarModel): Engine {
    const { context } = this;
    const source = this.loop(samples!.engine);
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 900, Q: 0.8 });
    const gain = new GainNode(context, { gain: 0 });
    const pan = new StereoPannerNode(context);
    source.connect(filter).connect(gain).connect(pan).connect(this.output);
    // Szybkie auta brzmią wyżej, a ciężkie niżej.
    return { source, filter, gain, pan, gear: 0, pitch: 1 + (speed - 12) * 0.022 - (mass - 6) * 0.018 };
  }

  private playEngine(engine: Engine, car: Car, player: Car, isWaiting: boolean): void {
    const speed = Math.hypot(car.vx, car.vy) / car.baseSpeed;
    while (engine.gear < GEARS.length - 1 && speed > GEARS[engine.gear]!) engine.gear++;
    // Niższy bieg wchodzi trochę później, żeby silnik nie przeskakiwał tam i z powrotem.
    while (engine.gear > 0 && speed < GEARS[engine.gear - 1]! * 0.86) engine.gear--;
    let revs = speed / (engine.gear === GEARS.length - 1 ? 1.12 : GEARS[engine.gear]!);
    // Przed startem kierowcy dodają gazu, a w powietrzu i w poślizgu koła kręcą się szybciej.
    if (isWaiting) revs = 0.22 + 0.3 * Math.max(0, Math.sin(this.context.currentTime * 5 + engine.pitch * 40)) ** 2;
    else if (car.flying) revs += 0.18;
    else if (car.skidding) revs += 0.07;
    // Koła, które boksują, nie stawiają silnikowi oporu.
    if (!car.flying) revs += 0.4 * car.spinning;
    // Turbo to nic innego jak silnik, który wkręca się dużo wyżej i głośniej pracuje.
    const isBoosted = car.boost > 0;
    revs = Math.min(isBoosted ? 1.6 : 1.25 + 0.2 * car.spinning, revs + (isBoosted ? 0.4 : 0));
    const now = this.context.currentTime;
    const firing = (IDLE + (REDLINE - IDLE) * revs) * engine.pitch;
    engine.source.playbackRate.setTargetAtTime(firing / FIRING, now, isBoosted ? 0.16 : 0.035);
    engine.filter.frequency.setTargetAtTime(700 + 2600 * revs + (isBoosted ? 900 : 0), now, isBoosted ? 0.16 : 0.05);
    const [dx, dy] = [car.x - player.x, car.y - player.y];
    const near = car === player ? 1 : 0.55 * Math.max(0, 1 - Math.hypot(dx, dy) / EARSHOT) ** 1.5;
    this.fade(engine.gain.gain, near * (0.2 + 0.16 * Math.min(1.5, revs)), 0.06);
    engine.pan.pan.setTargetAtTime(Phaser.Math.Clamp(dx / 130, -0.8, 0.8), now, 0.08);
  }

  private addHiss(type: BiquadFilterType, frequency: number, Q: number): Hiss {
    const source = this.loop(samples!.noise);
    const gain = new GainNode(this.context, { gain: 0 });
    source.connect(new BiquadFilterNode(this.context, { type, frequency, Q })).connect(gain).connect(this.output);
    return { source, gain };
  }

  private loop(buffer: AudioBuffer): AudioBufferSourceNode {
    const source = new AudioBufferSourceNode(this.context, { buffer, loop: true });
    // Każde auto zaczyna w innym miejscu nagrania, żeby silniki się nie zlewały.
    source.start(0, Math.random() * buffer.duration);
    return source;
  }

  private fade(param: AudioParam, value: number, time: number): void {
    param.setTargetAtTime(value, this.context.currentTime, time);
  }

  private beep(frequency: number, length: number, delay = 0): void {
    const start = this.context.currentTime + delay;
    const tone = new OscillatorNode(this.context, { type: 'square', frequency });
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(0.13, start);
    gain.gain.setTargetAtTime(0, start + length * 0.6, length * 0.15);
    tone.connect(gain).connect(this.output);
    tone.start(start);
    tone.stop(start + length * 1.6);
  }

  /** Głuche uderzenie, a przy zderzeniu jeszcze trzask blachy. */
  private thump(strength: number, isCrash: boolean): void {
    const now = this.context.currentTime;
    const tone = new OscillatorNode(this.context, { type: 'sine', frequency: 150 });
    tone.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const gain = new GainNode(this.context, { gain: 0.6 * strength });
    gain.gain.setTargetAtTime(0, now + 0.03, 0.05);
    tone.connect(gain).connect(this.output);
    tone.start(now);
    tone.stop(now + 0.4);
    this.burst(isCrash ? 2200 : 500, (isCrash ? 0.5 : 0.35) * strength, isCrash ? 0.05 : 0.04);
  }

  private burst(frequency: number, volume: number, time: number): void {
    const now = this.context.currentTime;
    const source = new AudioBufferSourceNode(this.context, { buffer: samples!.noise });
    const gain = new GainNode(this.context, { gain: volume });
    gain.gain.setTargetAtTime(0, now + 0.01, time);
    source.connect(new BiquadFilterNode(this.context, { type: 'lowpass', frequency })).connect(gain).connect(this.output);
    source.start(now, Math.random());
    source.stop(now + time * 8);
  }

  /** Przejazd przez kałużę: cichy szum wody spod kół, za każdym razem trochę inny. */
  private splash(speed: number): void {
    const { puddles } = samples!;
    this.play(puddles[Math.floor(Math.random() * puddles.length)]!, 0.1 + 0.12 * Math.min(1, speed / 160), 0.9 + Math.random() * 0.2);
  }

  /** Okrzyk komentatora, chyba że poprzedni jeszcze trwa. */
  private shout(buffer: AudioBuffer): void {
    const { currentTime } = this.context;
    if (currentTime < this.shoutEnd) return;
    this.shoutEnd = currentTime + buffer.duration;
    this.play(buffer, SHOUT);
  }

  private play(buffer: AudioBuffer, volume: number, playbackRate = 1): void {
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate });
    source.connect(new GainNode(this.context, { gain: volume })).connect(this.output);
    source.start();
  }
}

/** Szesnaście zapłonów silnika. Każdy to uderzenie, które wybrzmiewa w rurze wydechowej, i każdy jest trochę inny. */
function recordEngine(context: AudioContext): AudioBuffer {
  const SHOTS = 16;
  const { sampleRate } = context;
  const spacing = Math.round(sampleRate / FIRING);
  const buffer = context.createBuffer(1, spacing * SHOTS, sampleRate);
  const wave = buffer.getChannelData(0);
  for (let shot = 0; shot < SHOTS; shot++) {
    // Co drugi zapłon jest słabszy, stąd charczenie.
    const strength = (shot % 2 ? 0.72 : 1) * (0.88 + Math.random() * 0.24);
    const start = shot * spacing + Math.round((Math.random() - 0.5) * spacing * 0.06);
    for (let i = 0; i < spacing * 3; i++) {
      const time = i / sampleRate;
      const ring =
        0.7 * Math.sin(2 * Math.PI * 95 * time) * Math.exp(-time * 95) +
        0.75 * Math.sin(2 * Math.PI * 240 * time) * Math.exp(-time * 160) +
        0.6 * Math.sin(2 * Math.PI * 610 * time) * Math.exp(-time * 260) +
        0.3 * (Math.random() * 2 - 1) * Math.exp(-time * 420);
      // Koniec nagrania zachodzi na początek, więc pętla nie stuka.
      wave[(start + i + wave.length) % wave.length]! += ring * strength;
    }
  }
  return level(buffer);
}

function recordNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const wave = buffer.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
  return buffer;
}

function record(context: AudioContext, synthesize: typeof synthesizePuddle): AudioBuffer {
  const wave = synthesize(context.sampleRate);
  const buffer = context.createBuffer(1, wave.length, context.sampleRate);
  buffer.copyToChannel(wave, 0);
  return buffer;
}

/** Usuwa stałe przesunięcie i wyrównuje głośność. */
function level(buffer: AudioBuffer): AudioBuffer {
  const wave = buffer.getChannelData(0);
  const middle = wave.reduce((sum, value) => sum + value, 0) / wave.length;
  const peak = wave.reduce((most, value) => Math.max(most, Math.abs(value - middle)), 0);
  for (let i = 0; i < wave.length; i++) wave[i] = (wave[i]! - middle) / peak;
  return buffer;
}
