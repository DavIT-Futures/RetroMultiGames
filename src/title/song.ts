/**
 * Muzyka tytułowa: własny gitarowy utwór w duchu wyścigów z Amigi. Instrumenty i nuty powstają w kodzie, jak w dawnym
 * trackerze: krótkie ośmiobitowe próbki grane z różną wysokością. Bez cudzych melodii i nagrań.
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
const TEMPO = 140;
const STEP = (60 / TEMPO / 4) * SONG_RATE;
const BAR = 16;

/**
 * Zapis nut: nazwa, oktawa i długość w szesnastkach, na przykład `G2:3`. `m` po oktawie to struna tłumiona dłonią, a `-` to pauza.
 * Każdy napis to jeden takt.
 */
const RIFF = ['E2m:2 E2m:2 G2:3 E2m:1 E2m:2 A2:3 E2m:1 E2m:2', 'E2m:2 E2m:2 A#2:1 A2:3 G2:4 E2m:2 G2:2'];
const pump = (note: string) => `${note}:3 ${note}:3 ${note}:2 ${note}m:2 ${note}m:2 ${note}:4`;

const VERSE_CHORDS = [...RIFF, RIFF[0]!, pump('A2'), ...RIFF, 'C3:3 C3:3 C3:2 D3:3 D3:3 D3:2', RIFF[1]!];
const VERSE = [
  'E4:3 G4:3 A4:2 B4:6 -:2',
  'D5:3 B4:3 A4:2 G4:4 A4:2 G4:2',
  'E4:3 G4:3 A4:2 B4:4 D5:2 B4:2',
  'A4:10 -:2 G4:2 A4:2',
  'B4:3 B4:3 D5:2 E5:6 -:2',
  'G5:3 E5:3 D5:2 B4:4 D5:2 B4:2',
  'A4:3 B4:3 A4:2 G4:3 E4:3 D4:2',
  'E4:12 -:4',
];
const CHORUS_CHORDS = ['C3', 'D3', 'E2', 'E2', 'C3', 'D3', 'G2', 'B2'].map(pump);
const CHORUS = [
  'G5:6 E5:4 C5:2 E5:4',
  'F#5:6 D5:4 A4:2 D5:4',
  'E5:3 F#5:3 G5:2 B5:8',
  'A5:3 G5:3 E5:2 D5:4 E5:4',
  'G5:6 E5:4 G5:2 A5:4',
  'F#5:6 D5:4 F#5:2 A5:4',
  'B5:8 D6:4 B5:4',
  'A5:6 F#5:6 D#5:4',
];
/** Druga gitara w ostatnim refrenie, niżej o tercję albo kwartę. */
const HARMONY = [
  'E5:6 C5:4 G4:2 C5:4',
  'D5:6 A4:4 F#4:2 A4:4',
  'B4:3 D5:3 E5:2 G5:8',
  'F#5:3 E5:3 B4:2 B4:4 B4:4',
  'E5:6 C5:4 E5:2 E5:4',
  'D5:6 A4:4 D5:2 F#5:4',
  'G5:8 B5:4 G5:4',
  'F#5:6 D#5:6 B4:4',
];
const BREAK_BASS = ['E2:2 E1:1 E2:1 -:2 D2:2 E2:2 G2:2 A2:1 A#2:1 B2:2', 'E2:2 E1:1 E2:1 -:2 D2:2 E2:2 B1:2 D2:2 D#2:2'];
const SOLO_CHORDS = [...RIFF, pump('G2'), pump('A2'), ...RIFF, pump('C3'), pump('D3')];
const SOLO = [
  'E5:1 G5:1 E5:1 D5:1 B4:2 D5:2 E5:4 -:2 B4:1 D5:1',
  'E5:2 G5:2 A5:1 A#5:1 B5:6 A5:1 G5:1 E5:2',
  'D5:1 G5:1 B5:1 G5:1 D5:1 G5:1 B5:1 G5:1 D6:4 B5:4',
  'C#6:4 A5:2 E5:2 G5:2 E5:2 C#5:2 A4:2',
  'E5:1 D5:1 B4:1 A4:1 G4:1 A4:1 B4:1 D5:1 E5:6 -:2',
  'G5:2 G5:1 A5:1 G5:1 E5:1 D5:2 E5:1 D5:1 B4:1 A4:1 G4:2 A4:2',
  'C5:1 E5:1 G5:1 E5:1 C5:1 E5:1 G5:1 E5:1 G5:4 C6:4',
  'D5:1 F#5:1 A5:1 F#5:1 D5:1 F#5:1 A5:1 F#5:1 A5:4 D6:4',
];

/** Perkusja: jeden znak to szesnastka. `k` stopa, `s` werbel, `b` stopa z werblem, `t` i `l` tomy. */
const ROCK = ['k--ks--k--k-s---', 'k--ks---k-k-s--s'];
const DRIVE = ['k---s-k-k-k-s---', 'k---s-k-k-k-s-k-'];
const FILL = 'k---s-ssttttllbb';
const HALF = ['k-----k-s-----k-', 'k--k----s---k-k-'];

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface Note {
  /** Numer dźwięku jak w MIDI, a null to pauza. */
  pitch: number | null;
  muted: boolean;
  /** Długość w szesnastkach. */
  steps: number;
}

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

const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Zawsze te same „losowe” liczby, więc utwór za każdym razem brzmi tak samo. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

/** Prosty filtr drugiego rzędu: zwraca funkcję, która dostaje próbkę i oddaje jej niską, środkową i wysoką część. */
function createFilter(frequency: number, damping: number, rate: number) {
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
function pluck(frequency: number, seconds: number, seed: number, brightness: number, sustain: number): Wave {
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
function ring(frequency: number, seconds: number, tones: number, fall: number, pick: number): Wave {
  const random = createRandom(Math.round(frequency * 10));
  const wave = new Float32Array(Math.round(seconds * FINE));
  const count = Math.min(tones, Math.floor(6500 / frequency));
  for (let tone = 1; tone <= count; tone++) {
    const step = (2 * Math.PI * frequency * tone) / FINE;
    const loss = Math.exp(-(fall * (0.6 + 0.4 * tone)) / FINE);
    // Kostka uderza strunę w jednej siódmej długości, więc niektóre tony są słabsze.
    let strength = Math.sin((Math.PI * tone) / 7) / tone ** 0.9;
    for (let i = 0; i < wave.length; i++) wave[i]! += Math.sin(step * i) * (strength *= loss);
  }
  for (let i = 0; i < FINE * 0.02; i++) wave[i] = wave[i]! * Math.min(1, i / 60) + random() * pick * Math.exp(-i / 260);
  return wave;
}

/** Przester i głośnik gitarowy, a na końcu zwykła gęstość próbek i osiem bitów. */
function amplify(strings: Wave[], drive: number, tone: number, bottom: number): Wave {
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

function drum(seconds: number, sound: (time: number, noise: number) => number, seed = 5): Wave {
  const random = createRandom(seed);
  const wave = new Float32Array(Math.round(seconds * SONG_RATE));
  for (let i = 0; i < wave.length; i++) wave[i] = sound(i / SONG_RATE, random()) * Math.min(1, (wave.length - i) / 200);
  return toBytes(wave);
}

/** Dźwięk, który szybko opada z wysokości `from` do `to`, jak uderzony bęben. */
const sweep = (time: number, from: number, to: number, speed: number) => Math.sin(2 * Math.PI * (to * time + ((from - to) / speed) * (1 - Math.exp(-time * speed))));

function createDrums() {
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

/** Przejazd bolidu: silnik wyje wysoko, a po minięciu słuchacza nagle opada. */
function flyBy(seconds: number): Wave {
  let phase = 0;
  const pipe = createFilter(1500, 0.7, SONG_RATE);
  return drum(seconds, (time, noise) => {
    const away = (time - seconds * 0.55) * 3.2;
    const bend = 1 - 0.17 * (away / Math.sqrt(1 + away * away));
    phase += (182 * bend * (1 + time * 0.05)) / SONG_RATE;
    const cycle = phase % 1;
    // Co drugi zapłon jest słabszy, stąd warkot.
    const fire = (1 - 2 * cycle) * (Math.floor(phase) % 2 ? 0.7 : 1) + 0.5 * Math.sin(4 * Math.PI * phase);
    return pipe(fire + noise * 0.35).low * Math.min(1, time * 6) * (1 / (1 + away * away * 0.8));
  });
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

export function renderSong(): Song {
  const drums = createDrums();
  const cache = new Map<string, Wave>();
  const keep = (name: string, make: () => Wave): Wave => {
    if (!cache.has(name)) cache.set(name, make());
    return cache.get(name)!;
  };
  /** Kwinta z oktawą. Każda z dwóch gitar szarpie struny trochę inaczej, stąd szeroki dźwięk w stereo. */
  const chord = (pitch: number, muted: boolean, guitar: number) =>
    keep(`chord${pitch}${muted}${guitar}`, () => {
      const detune = 1 + (guitar ? 0.0016 : -0.0016);
      const strings = [0, 7, 12].map((up, i) => pluck(frequencyOf(pitch + up) * detune, muted ? 0.3 : 1.1, 11 + pitch * 7 + i * 3 + guitar * 101, muted ? 0.1 : 0.72, muted ? 0.32 : 3.4));
      return amplify(strings, muted ? 4.5 : 5, muted ? 2300 : 3300, 110);
    });
  const lead = (pitch: number) => keep(`lead${pitch}`, () => amplify([ring(frequencyOf(pitch), 1.6, 16, 0.9, 0.3)], 9, 3900, 260));
  const bass = (pitch: number) => keep(`bass${pitch}`, () => amplify([ring(frequencyOf(pitch), 0.8, 18, 2, 0.6)], 2.6, 2300, 45));

  let bars = 0;
  const sections: (() => void)[] = [];
  const section = (length: number, play: (start: number) => void) => {
    const start = bars;
    sections.push(() => play(start));
    bars += length;
  };

  const INTRO = 4;
  let left: Wave;
  let right: Wave;
  let end = 0;
  const loop = INTRO * BAR * STEP;

  /** Dokłada próbkę do utworu. Co wystaje za koniec, trafia na początek powtórki, więc pętla nie ma szwu. */
  const mix = (wave: Wave, start: number, length: number, { volume, pan, vibrato = false, bend = 0 }: Voice) => {
    const [l, r] = [volume * Math.cos(((pan + 1) * Math.PI) / 4), volume * Math.sin(((pan + 1) * Math.PI) / 4)];
    const fade = 240;
    let at = 0;
    for (let i = 0; i < length && at < wave.length - 1; i++) {
      const whole = Math.floor(at);
      const value = (wave[whole]! + (wave[whole + 1]! - wave[whole]!) * (at - whole)) * Math.min(1, (length - i) / fade);
      let to = Math.round(start) + i;
      if (to >= end) to -= Math.round(end - loop);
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
        if (note.pitch !== null) play(note as Note & { pitch: number }, step * STEP);
        step += note.steps;
      }
    });

  const guitars = (part: string[], start: number, volume = 0.3) =>
    eachNote(part, start, ({ pitch, muted, steps }, at) => {
      for (const guitar of [0, 1]) mix(chord(pitch, muted, guitar), at + guitar * 130, steps * STEP * (muted ? 0.9 : 0.97), { volume, pan: guitar ? 0.75 : -0.75 });
    });
  /** Bas gra to samo co gitary, oktawę niżej. */
  const basses = (part: string[], start: number, down = 12, volume = 0.38) => eachNote(part, start, ({ pitch, steps }, at) => mix(bass(pitch - down), at, steps * STEP * 0.95, { volume, pan: 0 }));
  const melody = (part: string[], start: number, volume = 0.34, pan = 0.1) =>
    eachNote(part, start, ({ pitch, steps }, at) => {
      const length = steps * STEP * 0.98;
      const voice = { vibrato: steps > 3, bend: steps > 5 ? 2 : 0 };
      mix(lead(pitch), at, length, { volume, pan, ...voice });
      // Echo na boki, dawniej grane na wolnym kanale.
      mix(lead(pitch), at + 3 * STEP, length, { volume: volume * 0.3, pan: -0.8, ...voice });
      mix(lead(pitch), at + 6 * STEP, length, { volume: volume * 0.16, pan: 0.8, ...voice });
    });
  const beat = (part: string[], start: number, length: number, { hats = 'closed', fill = true, crash = true } = {}) => {
    const hit = (wave: Wave, step: number, volume: number, pan = 0) => mix(wave, step * STEP, wave.length, { volume, pan });
    if (crash) hit(drums.crash, start * BAR, 0.24, 0.35);
    for (let bar = 0; bar < length; bar++) {
      const from = (start + bar) * BAR;
      const isFill = fill && bar === length - 1;
      [...(isFill ? FILL : part[bar % part.length]!)].forEach((sign, i) => {
        if (sign === 'k' || sign === 'b') hit(drums.kick, from + i, 0.62);
        if (sign === 's' || sign === 'b') hit(drums.snare, from + i, i % 4 ? 0.34 : 0.5, 0.05);
        if (sign === 't') hit(drums.tom, from + i, 0.44, -0.4);
        if (sign === 'l') hit(drums.lowTom, from + i, 0.5, 0.4);
      });
      for (let i = 0; i < BAR && !(isFill && i >= 8); i += 2) {
        if (hats === 'open' && i % 4 === 2) hit(drums.openHat, from + i, 0.13, -0.35);
        else hit(drums.hat, from + i, i % 4 ? 0.1 : 0.15, -0.35);
      }
    }
  };

  // Wstęp: bolid przelatuje z lewej na prawą, dochodzi sam riff, a potem perkusja.
  section(INTRO, (at) => {
    const pass = flyBy(2.9);
    const parts = 60;
    for (let i = 0; i < parts; i++) {
      const from = Math.floor((pass.length * i) / parts);
      const piece = pass.slice(from, Math.floor((pass.length * (i + 1)) / parts) + 241);
      // Kawałki zachodzą na siebie: każdy cichnie, gdy następny narasta.
      if (i) for (let n = 0; n < 240; n++) piece[n]! *= n / 240;
      mix(piece, from, piece.length, { volume: 0.5, pan: -0.9 + (1.8 * i) / parts });
    }
    guitars(RIFF, at + 1);
    guitars([RIFF[0]!], at + 3);
    basses([RIFF[0]!], at + 3);
    beat(['--------k---k---', '----------------'], at + 2, 1, { fill: false, crash: false });
    beat(ROCK, at + 3, 1, { crash: false });
  });
  section(4, (at) => {
    guitars([...RIFF, ...RIFF], at);
    basses([...RIFF, ...RIFF], at);
    beat(ROCK, at, 4);
  });
  section(8, (at) => {
    guitars(VERSE_CHORDS, at, 0.24);
    basses(VERSE_CHORDS, at);
    melody(VERSE, at);
    beat(ROCK, at, 8);
  });
  const chorus = (isLast: boolean) => (at: number) => {
    guitars(CHORUS_CHORDS, at, 0.24);
    basses(CHORUS_CHORDS, at);
    melody(CHORUS, at, 0.34, isLast ? 0.35 : 0.1);
    if (isLast) melody(HARMONY, at, 0.25, -0.35);
    beat(DRIVE, at, 8, { hats: 'open' });
  };
  section(8, chorus(false));
  // Oddech: bas z perkusją, a gitary tylko akcentują.
  section(4, (at) => {
    basses([...BREAK_BASS, ...BREAK_BASS], at, 0, 0.52);
    guitars(['E2:4 -:12', '-:16', 'G2:4 -:12', '-:8 A2:4 B2:4'], at);
    beat(HALF, at, 4);
  });
  section(8, (at) => {
    guitars(SOLO_CHORDS, at, 0.24);
    basses(SOLO_CHORDS, at);
    melody(SOLO, at);
    beat(ROCK, at, 8);
  });
  section(8, chorus(true));

  end = bars * BAR * STEP;
  left = new Float32Array(Math.round(end) + 1);
  right = new Float32Array(Math.round(end) + 1);
  for (const play of sections) play();

  // Miękkie ograniczenie głośności, żeby refren nie trzeszczał.
  for (const side of [left, right]) for (let i = 0; i < side.length; i++) side[i] = Math.tanh(side[i]! * 0.95) * 0.9;
  return { left, right, loopStart: loop / SONG_RATE };
}
