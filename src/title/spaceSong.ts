import { amplify, BAR, createSheet, drum, frequencyOf, ring, SONG_RATE, type Song, type Wave } from './tracker.ts';

/** Muzyka Nova Hornet: własny, pędzący utwór na syntezatory, w duchu kosmicznych strzelanek z Amigi. */

const INTRO = 4;
const BARS = 44;

/** Prymy basu jak w MIDI i dźwięki akordów. */
const CHORDS: Record<string, { root: number; notes: number[] }> = {
  Am: { root: 33, notes: [57, 60, 64, 69] },
  F: { root: 29, notes: [57, 60, 65, 69] },
  C: { root: 36, notes: [55, 60, 64, 67] },
  G: { root: 31, notes: [55, 59, 62, 67] },
  Dm: { root: 38, notes: [57, 62, 65, 69] },
  Em: { root: 28, notes: [55, 59, 64, 67] },
  E: { root: 28, notes: [56, 59, 64, 68] },
};
const DRIVE = ['Am', 'Am', 'F', 'G'];
const VERSE_CHORDS = ['Am', 'Am', 'F', 'G', 'Am', 'C', 'Dm', 'E'];
const VERSE = [
  'A4:6 C5:2 B4:2 A4:2 E4:4',
  'A4:3 B4:3 C5:2 E5:6 -:2',
  'D5:6 C5:2 A4:4 C5:4',
  'B4:8 G4:4 B4:4',
  'A4:6 C5:2 B4:2 A4:2 E4:4',
  'G4:3 C5:3 E5:2 G5:6 -:2',
  'F5:4 E5:4 D5:4 A4:4',
  'B4:6 G#4:2 E4:8',
];
const CHORUS_CHORDS = ['F', 'G', 'Am', 'Am', 'F', 'G', 'C', 'E'];
const CHORUS = [
  'C5:6 A4:2 C5:4 F5:4',
  'D5:6 B4:2 D5:4 G5:4',
  'E5:10 C5:2 D5:2 E5:2',
  'E5:3 D5:3 C5:2 A4:8',
  'C5:6 A4:2 C5:4 F5:4',
  'G5:6 D5:2 B4:4 D5:4',
  'E5:6 G5:2 E5:4 C5:4',
  'B4:4 D5:4 E5:8',
];

/** Perkusja: `k` stopa, `s` werbel, `b` oba naraz. */
const BEAT = ['k---b---k---b-k-', 'k---b---k-k-b---'];
const FILL = 'k---b---ssttttll';
/** Które szesnastki basu skaczą o oktawę. */
const LEAPS = '--x---x---x---xx';

export function renderSpaceSong(): Song {
  const { STEP, keep, timeOf, mix, eachNote, hit, finish } = createSheet({ tempo: 134, bars: BARS, intro: INTRO });
  const swell = (wave: Wave, seconds: number) => wave.map((value, i) => value * Math.min(1, i / (seconds * SONG_RATE)));

  const bass = (pitch: number) => keep(`bass${pitch}`, () => amplify([ring(frequencyOf(pitch), 0.4, 26, 4, 0.5)], 3.6, 2200, 45));
  const pluckOf = (pitch: number) => keep(`pluck${pitch}`, () => amplify([0.997, 1.003].map((detune) => ring(frequencyOf(pitch) * detune, 0.5, 10, 5, 0.1)), 1.1, 2600, 200));
  const lead = (pitch: number) => keep(`lead${pitch}`, () => amplify([0.995, 1, 1.006].map((detune) => ring(frequencyOf(pitch) * detune, 2, 18, 0.5, 0.05)), 1.8, 2500, 130));
  const pad = (name: string) =>
    keep(`pad${name}`, () => swell(amplify(CHORDS[name]!.notes.flatMap((pitch) => [0.994, 1.006].map((detune) => ring(frequencyOf(pitch) * detune, 2.4, 8, 0.15, 0))), 0.4, 1200, 150), 0.25));
  const stab = (name: string) => keep(`stab${name}`, () => amplify(CHORDS[name]!.notes.flatMap((pitch) => [0.996, 1.004].map((detune) => ring(frequencyOf(pitch) * detune, 0.6, 16, 2.5, 0.2))), 1, 3000, 200));
  /** Szum, który narasta przed refrenem. */
  const riser = keep('riser', () => {
    let soft = 0;
    return drum((BAR * STEP) / SONG_RATE, (time, noise) => {
      const part = (time * SONG_RATE) / (BAR * STEP);
      soft += (noise - soft) * (0.04 + part * 0.4);
      return soft * part ** 2;
    });
  });

  const basses = (part: string[], start: number, volume = 0.36) =>
    part.forEach((name, bar) => {
      for (let i = 0; i < BAR; i++) {
        // Na „raz” każdej ćwiartki ustępuje miejsca stopie.
        const level = i % 4 === 0 ? 0.55 : i % 2 ? 0.75 : 1;
        mix(bass(CHORDS[name]!.root + 12 + (LEAPS[i] === 'x' ? 12 : 0)), timeOf((start + bar) * BAR + i), STEP * 0.85, { volume: volume * level, pan: 0 });
      }
    });
  const pads = (part: string[], start: number, volume = 0.13) =>
    part.forEach((name, bar) => {
      const at = (start + bar) * BAR * STEP;
      mix(pad(name), at, BAR * STEP * 1.02, { volume, pan: -0.7 });
      mix(pad(name), at + 420, BAR * STEP * 1.02, { volume, pan: 0.7 });
    });
  /** Rozłożony akord w szesnastkach, z echem po drugiej stronie. */
  const arps = (part: string[], start: number, volume = 0.12) =>
    part.forEach((name, bar) => {
      const { notes } = CHORDS[name]!;
      for (let i = 0; i < BAR; i++) {
        const note = pluckOf(notes[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]!]!);
        const at = timeOf((start + bar) * BAR + i);
        mix(note, at, STEP * 1.8, { volume: volume * (i % 4 ? 0.7 : 1), pan: 0.5 });
        mix(note, at + 3 * STEP, STEP * 1.8, { volume: volume * 0.3, pan: -0.6 });
      }
    });
  const stabs = (part: string[], start: number) =>
    part.forEach((name, bar) => {
      for (const [step, length] of [[0, 2], [3, 1.5], [6, 2], [11, 1.5]] as const) mix(stab(name), timeOf((start + bar) * BAR + step), STEP * length, { volume: 0.17, pan: -0.4 });
    });
  const melody = (part: string[], start: number, volume = 0.3) =>
    eachNote(part, start, ({ pitch, steps }, at) => {
      const length = steps * STEP * 0.97;
      const voice = { vibrato: steps > 3, bend: steps > 5 ? 1 : 0 };
      mix(lead(pitch), at, length, { volume, pan: 0.05, ...voice });
      mix(lead(pitch), at + 3 * STEP, length, { volume: volume * 0.3, pan: -0.75, ...voice });
      mix(lead(pitch), at + 6 * STEP, length, { volume: volume * 0.16, pan: 0.75, ...voice });
    });
  const beat = (start: number, length: number, { fill = true, crash = true } = {}) => {
    if (crash) hit('crash', start * BAR, 0.2, 0.35);
    for (let bar = 0; bar < length; bar++) {
      const from = (start + bar) * BAR;
      [...(fill && bar === length - 1 ? FILL : BEAT[bar % 2]!)].forEach((sign, i) => {
        if (sign === 'k' || sign === 'b') hit('kick', from + i, 0.62);
        if (sign === 's' || sign === 'b') hit('snare', from + i, 0.4, 0.05);
        if (sign === 't') hit('tom', from + i, 0.42, -0.4);
        if (sign === 'l') hit('lowTom', from + i, 0.5, 0.4);
      });
      for (let i = 0; i < BAR; i++) {
        if (i % 4 === 2) hit('openHat', from + i, 0.1, -0.35);
        else hit('hat', from + i, i % 2 ? 0.05 : 0.1, -0.35);
      }
    }
  };
  const rise = (bar: number) => mix(riser, bar * BAR * STEP, riser.length, { volume: 0.16, pan: 0 });

  let bars = 0;
  const section = (length: number, play: (start: number) => void) => {
    play(bars);
    bars += length;
  };
  // Wstęp: samo tło i rozłożone akordy, po dwóch taktach bas.
  section(INTRO, (at) => {
    pads(DRIVE, at, 0.15);
    arps(DRIVE, at, 0.13);
    basses(DRIVE.slice(2), at + 2, 0.28);
    beat(at + 3, 1, { crash: false });
    rise(at + 3);
  });
  section(4, (at) => {
    basses(DRIVE, at);
    stabs(DRIVE, at);
    arps(DRIVE, at, 0.07);
    beat(at, 4);
  });
  section(8, (at) => {
    basses(VERSE_CHORDS, at);
    pads(VERSE_CHORDS, at, 0.09);
    arps(VERSE_CHORDS, at, 0.06);
    melody(VERSE, at);
    beat(at, 8);
    rise(at + 7);
  });
  const chorus = (at: number) => {
    basses(CHORUS_CHORDS, at);
    stabs(CHORUS_CHORDS, at);
    pads(CHORUS_CHORDS, at, 0.1);
    melody(CHORUS, at, 0.32);
    beat(at, 8);
  };
  section(8, chorus);
  // Oddech bez perkusji, a potem wszystko wraca.
  section(4, (at) => {
    pads(['Dm', 'Am', 'F', 'E'], at, 0.17);
    arps(['Dm', 'Am', 'F', 'E'], at, 0.15);
    hit('crash', at * BAR, 0.16, 0.35);
    basses(['F', 'E'], at + 2, 0.26);
    rise(at + 3);
  });
  section(8, (at) => {
    basses([...DRIVE, ...DRIVE], at);
    stabs([...DRIVE, ...DRIVE], at);
    arps([...DRIVE, ...DRIVE], at, 0.08);
    melody(['-:16', 'E4:3 A4:3 B4:2 C5:8', '-:16', 'D5:3 C5:3 B4:2 G4:8', '-:16', 'E4:3 A4:3 C5:2 E5:8', 'F5:4 E5:4 C5:4 A4:4', 'B4:8 D5:8'], at, 0.26);
    beat(at, 8);
  });
  section(8, chorus);

  return finish(1.1);
}
