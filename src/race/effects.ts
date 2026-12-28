/**
 * Dźwięki jednorazowe liczone ze wzorów: na razie przejazd przez kałużę. Funkcja oddaje gotową falę o głośności do 1.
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

/** Koła przejeżdżają przez kałużę: krótki, miękki szum wody, najpierw spod przednich kół, a zaraz potem spod tylnych. */
export function synthesizePuddle(sampleRate: number): Wave {
  const LENGTH = 0.42;
  const wave = new Float32Array(Math.round(LENGTH * sampleRate));
  const water = new Filter(sampleRate, 1.3);
  const spray = new Filter(sampleRate, 1.5);
  const ripple = new Filter(sampleRate, 1);
  for (let i = 0; i < wave.length; i++) {
    const time = i / sampleRate;
    const noise = hiss();
    const wheel = (at: number) => rise(time, at, at + 0.045) * Math.exp(-Math.max(0, time - at - 0.045) * 13);
    const swish = wheel(0) + 0.7 * wheel(0.1);
    const wobble = 0.8 + ripple.run(noise, 26).low * 2.5;
    wave[i] = (water.run(noise, 420 + 380 * Math.exp(-time * 7)).low * 0.9 + spray.run(noise, 1700 - 900 * rise(time, 0.05, 0.35)).band * 0.6) * swish * wobble;
  }
  return finish(wave, sampleRate);
}

/** Wyrównuje głośność i wycisza koniec, żeby nie stuknął. */
function finish(wave: Wave, sampleRate: number): Wave {
  let loudest = 0;
  for (const value of wave) loudest = Math.max(loudest, Math.abs(value));
  return wave.map((value, i) => (value / loudest) * Math.min(1, (wave.length - i) / (sampleRate * 0.1)));
}
