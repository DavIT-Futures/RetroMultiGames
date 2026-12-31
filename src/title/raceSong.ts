import { amplify, BAR, createFilter, createSheet, drum, frequencyOf, pluck, ring, SONG_RATE, type Song, type Wave } from './tracker.ts';

/** Muzyka z menu Skid Kings: własny gitarowy rock w duchu wyścigów z Amigi. */

const INTRO = 4;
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

export function renderRaceSong(): Song {
  const { STEP, keep, mix, eachNote, hit, finish } = createSheet({ tempo: 140, bars: 44, intro: INTRO });
  /** Kwinta z oktawą. Każda z dwóch gitar szarpie struny trochę inaczej, stąd szeroki dźwięk w stereo. */
  const chord = (pitch: number, muted: boolean, guitar: number) =>
    keep(`chord${pitch}${muted}${guitar}`, () => {
      const detune = 1 + (guitar ? 0.0016 : -0.0016);
      const strings = [0, 7, 12].map((up, i) => pluck(frequencyOf(pitch + up) * detune, muted ? 0.3 : 1.1, 11 + pitch * 7 + i * 3 + guitar * 101, muted ? 0.1 : 0.72, muted ? 0.32 : 3.4));
      return amplify(strings, muted ? 4.5 : 5, muted ? 2300 : 3300, 110);
    });
  const lead = (pitch: number) => keep(`lead${pitch}`, () => amplify([ring(frequencyOf(pitch), 1.6, 16, 0.9, 0.3)], 9, 3900, 260));
  const bass = (pitch: number) => keep(`bass${pitch}`, () => amplify([ring(frequencyOf(pitch), 0.8, 18, 2, 0.6)], 2.6, 2300, 45));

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
    if (crash) hit('crash', start * BAR, 0.24, 0.35);
    for (let bar = 0; bar < length; bar++) {
      const from = (start + bar) * BAR;
      const isFill = fill && bar === length - 1;
      [...(isFill ? FILL : part[bar % part.length]!)].forEach((sign, i) => {
        if (sign === 'k' || sign === 'b') hit('kick', from + i, 0.62);
        if (sign === 's' || sign === 'b') hit('snare', from + i, i % 4 ? 0.34 : 0.5, 0.05);
        if (sign === 't') hit('tom', from + i, 0.44, -0.4);
        if (sign === 'l') hit('lowTom', from + i, 0.5, 0.4);
      });
      for (let i = 0; i < BAR && !(isFill && i >= 8); i += 2) {
        if (hats === 'open' && i % 4 === 2) hit('openHat', from + i, 0.13, -0.35);
        else hit('hat', from + i, i % 4 ? 0.1 : 0.15, -0.35);
      }
    }
  };

  let bars = 0;
  const section = (length: number, play: (start: number) => void) => {
    play(bars);
    bars += length;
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

  return finish(0.95);
}
