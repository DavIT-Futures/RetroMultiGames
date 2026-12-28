/**
 * Dźwięk pola turbo w stylu dawnych wyścigów z Amigi: kopnięcie, piła rozpędzona o trzy oktawy przez otwierający się
 * filtr, szybkie arpeggio, świst powietrza i drżący ogon z echem. Powstaje w całości ze wzorów.
 */
export function synthesizeTurbo(sampleRate: number): Float32Array<ArrayBuffer> {
  const LENGTH = 1.5;
  /** Szczyt rozpędu: potem dźwięk opada. */
  const PEAK = 0.42;
  const wave = new Float32Array(Math.round(LENGTH * sampleRate));
  /** Kolejne półtony arpeggia, każdy tylko przez chwilę, jak w muzyce z czterech kanałów. */
  const ARPEGGIO = [0, 7, 12, 16, 19, 24];
  const phases = [0, 0, 0, 0, 0];
  let kick = 0;
  let [low, band] = [0, 0];
  let [airLow, airBand] = [0, 0];
  const saw = (index: number, frequency: number) => {
    phases[index] = (phases[index]! + frequency / sampleRate) % 1;
    return phases[index]! * 2 - 1;
  };
  for (let i = 0; i < wave.length; i++) {
    const time = i / sampleRate;
    const climb = Math.min(1, time / PEAK);
    const after = Math.max(0, time - PEAK);
    const fade = Math.exp(-after * 4.2);
    // Od 98 Hz w górę, a za szczytem powoli w dół z drżeniem.
    const pitch = 98 * 2 ** (3 * climb ** 0.8 - after * 0.9) * (1 + 0.012 * Math.sin(time * 2 * Math.PI * 13) * Math.min(1, after * 8));
    const lead = saw(0, pitch) + saw(1, pitch * 1.009) + saw(2, pitch * 0.5);
    const note = ARPEGGIO[Math.floor(time / 0.034) % ARPEGGIO.length]!;
    const pluck = Math.exp(-(time % 0.034) * 26);
    const arpeggio = (saw(3, 220 * 2 ** ((note + 12 * Math.floor(climb * 1.99)) / 12)) > 0 ? 1 : -1) * pluck;
    // Rezonansowy filtr otwiera się razem z rozpędem, stąd „łał”.
    const cutoff = 260 + 5200 * climb ** 2 * Math.exp(-after * 3.4);
    const tune = 2 * Math.sin((Math.PI * Math.min(cutoff, sampleRate / 7)) / sampleRate);
    low += tune * band;
    band += tune * (lead * 0.36 + arpeggio * 0.34 - low - 0.3 * band);
    const air = Math.random() * 2 - 1;
    const airTune = 2 * Math.sin((Math.PI * (500 + 4800 * climb)) / sampleRate);
    airLow += airTune * airBand;
    airBand += airTune * (air - airLow - 0.5 * airBand);
    kick += (46 + 130 * Math.exp(-time * 28)) / sampleRate;
    const start = Math.min(1, time / 0.006);
    const body = Math.tanh(low * 1.5) * (0.45 + 0.55 * climb) * fade;
    wave[i] = start * (body * 0.62 + airBand * 0.13 * climb * Math.exp(-after * 6) + Math.sin(kick * 2 * Math.PI) * 0.75 * Math.exp(-time * 13));
  }
  // Dwa ciche echa, a na samym końcu wyciszenie do zera.
  const echo = Math.round(sampleRate * 0.13);
  for (let i = echo; i < wave.length; i++) wave[i]! += wave[i - echo]! * 0.3;
  let loudest = 0;
  for (const value of wave) loudest = Math.max(loudest, Math.abs(value));
  return wave.map((value, i) => (value / loudest) * Math.min(1, (wave.length - i) / (sampleRate * 0.12)));
}
