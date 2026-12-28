/**
 * Dźwięki jednorazowe liczone ze wzorów: nitro i chlupnięcie wody. Każda funkcja oddaje gotową falę o głośności do 1.
 */

type Wave = Float32Array<ArrayBuffer>;

/** Filtr, który przepuszcza okolice wybranej częstotliwości. Częstotliwość może się zmieniać z każdą próbką. */
class Filter {
  low = 0;
  band = 0;

  constructor(
    private readonly sampleRate: number,
    /** Od 0,1 (gwiżdże) do 2 (szeroki). */
    private readonly damping: number,
  ) {}

  run(input: number, frequency: number): this {
    // Dwa kroki na próbkę, żeby filtr był stabilny także przy wysokich częstotliwościach.
    const tune = 2 * Math.sin((Math.PI * Math.min(frequency, this.sampleRate / 5)) / (2 * this.sampleRate));
    for (let i = 0; i < 2; i++) {
      this.low += tune * this.band;
      this.band += tune * (input - this.low - this.damping * this.band);
    }
    return this;
  }
}

const hiss = () => Math.random() * 2 - 1;

/** Od 0 do 1, gdy czas idzie od `from` do `to`. */
const rise = (time: number, from: number, to: number): number => {
  const part = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return part * part * (3 - 2 * part);
};

/**
 * Nitro jak w filmach o wyścigach: syk otwartego zaworu, uderzenie zapłonu, a potem ryk płomienia z wyciem turbiny.
 * Na koniec płomień gaśnie i strzela z wydechu.
 */
export function synthesizeNitro(sampleRate: number): Wave {
  const LENGTH = 2;
  const IGNITION = 0.13;
  const wave = new Float32Array(Math.round(LENGTH * sampleRate));
  const valve = new Filter(sampleRate, 0.7);
  const blast = new Filter(sampleRate, 0.9);
  const flame = new Filter(sampleRate, 0.5);
  const throat = new Filter(sampleRate, 0.25);
  const flutter = new Filter(sampleRate, 1);
  const pop = new Filter(sampleRate, 0.6);
  let [boom, turbine, whistle] = [0, 0, 0];
  /** Strzały z wydechu, gdy nitro się kończy. */
  const pops = [1.3, 1.42, 1.5, 1.66].map((at) => ({ at: at + hiss() * 0.02, loud: 0.5 + Math.random() * 0.5 }));
  for (let i = 0; i < wave.length; i++) {
    const time = i / sampleRate;
    const burning = time - IGNITION;
    const noise = hiss();
    // Zawór: ostry syk gazu, który trwa, dopóki nitro leci do silnika.
    const gas = rise(time, 0, 0.004) * (0.75 * Math.exp(-time * 9) + 0.16 * (1 - rise(time, 0.9, 1.3)));
    let value = valve.run(noise, 6200 - 1500 * rise(time, 0, 0.2)).band * gas * 0.55;
    if (burning > 0) {
      const roar = rise(burning, 0, 0.05) * (1 - rise(burning, 0.85, 1.55));
      // Płomień bucha nierówno, więc jego głośność szybko faluje.
      const gusts = 0.72 + 0.7 * flutter.run(noise, 34).low * 5;
      const open = 420 + 2300 * rise(burning, 0, 0.16) * (1 - 0.7 * rise(burning, 0.3, 1.5));
      const fire = flame.run(noise, open).low * 0.95 + throat.run(noise, 170 + 130 * rise(burning, 0, 0.5)).band * 0.5;
      value += Math.tanh(fire * gusts * 1.7) * roar * 0.62;
      // Zapłon: niskie „bum” i fala powietrza.
      boom += (34 + 95 * Math.exp(-burning * 15)) / sampleRate;
      value += Math.sin(boom * 2 * Math.PI) * 1.05 * Math.exp(-burning * 6.5) * rise(burning, 0, 0.004);
      value += Math.tanh(blast.run(noise, 300 + 3400 * Math.exp(-burning * 11)).low * 2) * 0.8 * Math.exp(-burning * 10);
      // Turbina wkręca się na obroty, a po wszystkim zwalnia.
      const spin = 480 + 1900 * rise(burning, 0, 0.75) - 1300 * rise(burning, 0.9, 1.8);
      turbine += (spin * (1 + 0.004 * Math.sin(time * 190))) / sampleRate;
      whistle += (spin * 1.503) / sampleRate;
      const whine = rise(burning, 0.03, 0.45) * (1 - rise(burning, 0.85, 1.75));
      value += (Math.sin(turbine * 2 * Math.PI) * 0.065 + Math.sin(whistle * 2 * Math.PI) * 0.028) * whine;
    }
    let bang = 0;
    for (const { at, loud } of pops) if (time > at) bang += loud * Math.exp(-(time - at) * 60);
    if (bang > 0.001) value += Math.tanh(pop.run(noise, 850).low * 3) * bang * 0.55;
    wave[i] = Math.tanh(value * 1.25);
  }
  return finish(wave, sampleRate);
}

/** Chlupnięcie: auto uderza w wodę, w dziurę po nim wpada bąbel powietrza, a na koniec spadają krople. */
export function synthesizeSplash(sampleRate: number): Wave {
  const LENGTH = 1.1;
  const wave = new Float32Array(Math.round(LENGTH * sampleRate));
  const spray = new Filter(sampleRate, 1.1);
  const body = new Filter(sampleRate, 0.8);
  const churn = new Filter(sampleRate, 1);
  for (let i = 0; i < wave.length; i++) {
    const time = i / sampleRate;
    const noise = hiss();
    // Ściana wody: najpierw ciemne pluśnięcie, a ułamek sekundy później jasny bryzg, który opada.
    const hit = rise(time, 0, 0.008) * Math.exp(-time * 15);
    const sheet = rise(time, 0.02, 0.09) * Math.exp(-Math.max(0, time - 0.09) * 5);
    const ripple = 0.65 + churn.run(noise, 22).low * 4.5;
    wave[i] =
      body.run(noise, 260 + 700 * Math.exp(-time * 16)).low * hit * 1.7 +
      spray.run(noise, 900 + 2600 * Math.exp(-time * 5)).band * sheet * ripple * 1.5;
  }
  /** Bąbel powietrza w wodzie: krótki ton, który szybko idzie w górę. To on daje „chlup”. */
  const bubble = (at: number, from: number, to: number, length: number, loud: number) => {
    let phase = 0;
    const start = Math.round(at * sampleRate);
    for (let i = 0; i < length * sampleRate && start + i < wave.length; i++) {
      const part = i / (length * sampleRate);
      phase += (from * (to / from) ** (part * part)) / sampleRate;
      wave[start + i]! += Math.sin(phase * 2 * Math.PI) * loud * Math.min(1, part * 14) * (1 - part) ** 1.6;
    }
  };
  const between = (from: number, to: number) => from + Math.random() * (to - from);
  bubble(0.012, 130, 330, 0.13, 0.62);
  bubble(0.1, 210, 620, 0.1, 0.5);
  bubble(0.19, 300, 820, 0.07, 0.32);
  for (let i = 0; i < 16; i++) {
    const pitch = between(420, 1100);
    bubble(between(0.08, 0.5), pitch, pitch * between(1.4, 2.1), between(0.02, 0.05), between(0.05, 0.17));
  }
  // Krople spadają coraz rzadziej.
  for (let i = 0; i < 34; i++) {
    const at = 0.2 + 0.75 * Math.random() ** 1.6;
    const pitch = between(1300, 3400);
    bubble(at, pitch, pitch * between(1.1, 1.5), between(0.008, 0.02), between(0.06, 0.18) * (1.15 - at));
  }
  return finish(wave, sampleRate);
}

/** Wyrównuje głośność i wycisza koniec, żeby nie stuknął. */
function finish(wave: Wave, sampleRate: number): Wave {
  let loudest = 0;
  for (const value of wave) loudest = Math.max(loudest, Math.abs(value));
  return wave.map((value, i) => (value / loudest) * Math.min(1, (wave.length - i) / (sampleRate * 0.1)));
}
