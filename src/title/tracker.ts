/**
 * Mały tracker, jak na Amidze: krótkie ośmiobitowe próbki grane z różną wysokością. Instrumenty powstają w kodzie,
 * a nuty są w raceSong.ts i pinballSong.ts. Bez cudzych melodii i nagrań.
 */

export type Wave = Float32Array<ArrayBuffer>;
export interface Song {
  left: Wave;
  right: Wave;
  /** Od tej sekundy utwór powtarza się po dojściu do końca, bo wstęp gra tylko raz. */
  loopStart: number;
}

export const SONG_RATE = 24000;
/** Struny drgają i przesterowują się przy dwa razy gęstszych próbkach, żeby wysokie dźwięki nie zgrzytały. */
const FINE = SONG_RATE * 2;
export const BAR = 16;

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface Note {
  /** Numer dźwięku jak w MIDI, a null to pauza. */
  pitch: number | null;
  muted: boolean;
  /** Długość w szesnastkach. */
  steps: number;
}

/**
 * Zapis nut: nazwa, oktawa i długość w szesnastkach, na przykład `G2:3`. `m` po oktawie to dźwięk tłumiony, a `-` to pauza.
 * Każdy napis to jeden takt.
 */
export function readBar(bar: string): Note[] {
  const notes = bar.split(' ').map((word) => {
    const found = /^(?:([A-G]#?)(\d)(m?)|-):(\d+)$/.exec(word);
    if (!found) throw new Error(`Zła nuta: ${word}`);
    const [, name, octave, muted, steps] = found;
    return { pitch: name ? NOTES.indexOf(name) + 12 * (Number(octave) + 1) : null, muted: muted === 'm', steps: Number(steps) };
  });
  if (notes.reduce((sum, { steps }) => sum + steps, 0) !== BAR) throw new Error(`Takt nie ma ${BAR} szesnastek: ${bar}`);
  return notes;
}

export const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Zawsze te same „losowe” liczby, więc utwór za każdym razem brzmi tak samo. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

/** Prosty filtr drugiego rzędu: zwraca funkcję, która dostaje próbkę i oddaje jej niską, środkową i wysoką część. */
export function createFilter(frequency: number, damping: number, rate: number) {
  const tune = 2 * Math.sin((Math.PI * frequency) / rate);
  const parts = { low: 0, band: 0, high: 0 };
  return (input: number) => {
    parts.low += tune * parts.band;
    parts.high = input - parts.low - damping * parts.band;
    parts.band += tune * parts.high;
    return parts;
  };
}

/** Szarpnięta struna: szum krąży w pętli o długości jednego drgania i powoli się wygładza. */
export function pluck(frequency: number, seconds: number, seed: number, brightness: number, sustain: number): Wave {
  const random = createRandom(seed);
  const wave = new Float32Array(Math.round(seconds * FINE));
  const smooth = 0.5 * (1 - brightness);
  // Wygładzanie samo opóźnia drganie o ułamek próbki, który trzeba odjąć od długości pętli.
  const period = FINE / frequency - smooth;
  const whole = Math.floor(period);
  const part = period - whole;
  const line = new Float32Array(whole + 2);
  let soft = 0;
  for (let i = 0; i < line.length; i++) line[i] = soft = soft * 0.55 + random() * 0.45;
  const loss = 0.001 ** (1 / (frequency * sustain));
  let last = 0;
  for (let i = 0; i < wave.length; i++) {
    const at = i % line.length;
    // Najstarsza próbka leży tuż za bieżącą.
    const value = line[(at + 2) % line.length]! * (1 - part) + line[(at + 1) % line.length]! * part;
    line[at] = loss * ((1 - smooth) * value + smooth * last);
    last = value;
    wave[i] = value;
  }
  return wave;
}

/** Struna złożona z równych tonów: czysty początek nuty, wyższe tony cichną szybciej. Dla solówki i basu, gdzie każda nuta ma brzmieć tak samo mocno. */
export function ring(frequency: number, seconds: number, tones: number, fall: number, pick: number): Wave {
  const random = createRandom(Math.round(frequency * 10));
  const wave = new Float32Array(Math.round(seconds * FINE));
  const count = Math.min(tones, Math.floor(6500 / frequency));
  for (let tone = 1; tone <= count; tone++) {
    const step = (2 * Math.PI * frequency * tone) / FINE;
    const loss = Math.exp(-(fall * (0.6 + 0.4 * tone)) / FINE);
    // Kostka uderza strunę w jednej siódmej długości, więc niektóre tony są słabsze.
    const strength = Math.sin((Math.PI * tone) / 7) / tone ** 0.9;
    // Gasnący sinus liczony z dwóch poprzednich próbek, kilka razy szybszy od Math.sin.
    const turn = 2 * loss * Math.cos(step);
    let [before, now] = [0, strength * loss * Math.sin(step)];
    for (let i = 1; i < wave.length; i++) {
      wave[i]! += now;
      [before, now] = [now, turn * now - loss * loss * before];
    }
  }
  for (let i = 0; i < FINE * 0.02; i++) wave[i] = wave[i]! * Math.min(1, i / 60) + random() * pick * Math.exp(-i / 260);
  return wave;
}

/** Przester i głośnik gitarowy, a na końcu zwykła gęstość próbek i osiem bitów. */
export function amplify(strings: Wave[], drive: number, tone: number, bottom: number): Wave {
  const wave = new Float32Array(Math.floor(strings[0]!.length / 2));
  const tight = createFilter(bottom, 1.2, FINE);
  const speaker = createFilter(tone, 0.9, FINE);
  const cabinet = createFilter(tone * 1.35, 1.1, FINE);
  let held = 0;
  for (let i = 0; i < wave.length * 2; i++) {
    let sum = 0;
    for (const string of strings) sum += string[i]!;
    const loud = Math.tanh(tight(sum).high * drive + 0.35);
    held = cabinet(speaker(loud).low).low;
    if (i % 2) wave[i >> 1] = held;
  }
  return toBytes(wave);
}

/** Wyrównuje głośność i zaokrągla do ośmiu bitów, jak w próbkach z Amigi. */
function toBytes(wave: Wave): Wave {
  const middle = wave.reduce((sum, value) => sum + value, 0) / wave.length;
  const peak = wave.reduce((most, value) => Math.max(most, Math.abs(value - middle)), 1e-6);
  return wave.map((value) => Math.round(((value - middle) / peak) * 127) / 127);
}

export function drum(seconds: number, sound: (time: number, noise: number) => number, seed = 5): Wave {
  const random = createRandom(seed);
  const wave = new Float32Array(Math.round(seconds * SONG_RATE));
  for (let i = 0; i < wave.length; i++) wave[i] = sound(i / SONG_RATE, random()) * Math.min(1, (wave.length - i) / 200);
  return toBytes(wave);
}

/** Dźwięk, który szybko opada z wysokości `from` do `to`, jak uderzony bęben. */
export const sweep = (time: number, from: number, to: number, speed: number) => Math.sin(2 * Math.PI * (to * time + ((from - to) / speed) * (1 - Math.exp(-time * speed))));

export function createDrums() {
  const body = createFilter(1900, 1.1, SONG_RATE);
  const metal = createFilter(5000, 0.8, SONG_RATE);
  const open = createFilter(5000, 0.8, SONG_RATE);
  const cymbal = createFilter(3400, 0.9, SONG_RATE);
  // Werbel ma pogłos, który nagle się urywa, jak na płytach z tamtych lat.
  const gate = (time: number) => (time < 0.17 ? 0.34 : 0.34 * Math.exp(-(time - 0.17) * 60));
  return {
    kick: drum(0.3, (time, noise) => sweep(time, 210, 50, 32) * Math.exp(-time * 11) + noise * 0.35 * Math.exp(-time * 260)),
    snare: drum(0.3, (time, noise) => sweep(time, 330, 185, 40) * 0.75 * Math.exp(-time * 24) + (body(noise).band * 0.9 + noise * 0.3) * (Math.exp(-time * 28) + gate(time))),
    hat: drum(0.07, (time, noise) => metal(noise).high * Math.exp(-time * 75)),
    openHat: drum(0.32, (time, noise) => open(noise).high * Math.exp(-time * 11)),
    crash: drum(1.9, (time, noise) => cymbal(noise).high * (0.7 * Math.exp(-time * 2.4) + 0.5 * Math.exp(-time * 16))),
    tom: drum(0.35, (time, noise) => sweep(time, 240, 125, 16) * Math.exp(-time * 10) + noise * 0.12 * Math.exp(-time * 70)),
    lowTom: drum(0.45, (time, noise) => sweep(time, 175, 82, 14) * Math.exp(-time * 8) + noise * 0.12 * Math.exp(-time * 70)),
  };
}

interface Voice {
  volume: number;
  /** Od -1 (lewo) do 1 (prawo). */
  pan: number;
  /** Drżenie dłuższych dźwięków palcem na strunie. */
  vibrato?: boolean;
  /** Ile półtonów niżej zaczyna się podciągnięcie struny. */
  bend?: number;
}

type Drums = ReturnType<typeof createDrums>;

/** Puste nuty, na których instrumenty kładą swoje próbki. Miejsca w utworze liczy się w szesnastkach. */
export function createSheet({ tempo, bars, intro, swing = 0 }: { tempo: number; bars: number; intro: number; /** O jaką część szesnastki spóźnia się co druga szesnastka. */ swing?: number }) {
  const STEP = (60 / tempo / 4) * SONG_RATE;
  // Pełne próbki, bo inaczej na szwie pętli słychać stuknięcie.
  const end = Math.round(bars * BAR * STEP);
  const loop = Math.round(intro * BAR * STEP);
  const left = new Float32Array(end);
  const right = new Float32Array(end);
  const cache = new Map<string, Wave>();
  const drums = createDrums();

  /** Każda próbka powstaje raz, choć gra wiele razy. */
  const keep = (name: string, make: () => Wave): Wave => {
    if (!cache.has(name)) cache.set(name, make());
    return cache.get(name)!;
  };
  const timeOf = (step: number) => (step + (step % 2 === 1 ? swing : 0)) * STEP;

  /** Dokłada próbkę do utworu. Co wystaje za koniec, trafia na początek powtórki, więc pętla nie ma szwu. */
  const mix = (wave: Wave, start: number, length: number, { volume, pan, vibrato = false, bend = 0 }: Voice) => {
    const [l, r] = [volume * Math.cos(((pan + 1) * Math.PI) / 4), volume * Math.sin(((pan + 1) * Math.PI) / 4)];
    const fade = 240;
    let at = 0;
    for (let i = 0; i < length && at < wave.length - 1; i++) {
      const whole = Math.floor(at);
      const value = (wave[whole]! + (wave[whole + 1]! - wave[whole]!) * (at - whole)) * Math.min(1, (length - i) / fade);
      let to = Math.round(start) + i;
      if (to >= end) to -= end - loop;
      left[to]! += value * l;
      right[to]! += value * r;
      const time = i / SONG_RATE;
      const shake = vibrato ? 0.3 * Math.min(1, Math.max(0, time - 0.16) * 5) * Math.sin(2 * Math.PI * 5.8 * time) : 0;
      const pull = bend ? -bend * Math.max(0, 1 - time / 0.075) : 0;
      at += shake || pull ? 2 ** ((shake + pull) / 12) : 1;
    }
  };

  const eachNote = (part: string[], start: number, play: (note: Note & { pitch: number }, at: number) => void) =>
    part.forEach((bar, i) => {
      let step = (start + i) * BAR;
      for (const note of readBar(bar)) {
        if (note.pitch !== null) play(note as Note & { pitch: number }, timeOf(step));
        step += note.steps;
      }
    });

  const hit = (drum: keyof Drums, step: number, volume: number, pan = 0) => mix(drums[drum], timeOf(step), drums[drum].length, { volume, pan });

  /** Miękkie ograniczenie głośności, żeby głośne miejsca nie trzeszczały. */
  const finish = (loudness: number): Song => {
    for (const side of [left, right]) for (let i = 0; i < side.length; i++) side[i] = Math.tanh(side[i]! * loudness) * 0.9;
    return { left, right, loopStart: loop / SONG_RATE };
  };
  return { STEP, keep, timeOf, mix, eachNote, hit, finish };
}
