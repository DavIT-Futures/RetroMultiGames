import { amplify, BAR, createSheet, drum, frequencyOf, ring, SONG_RATE, type Song, type Wave } from './tracker.ts';

/** Muzyka ekranu startowego: własny funk z bujającym rytmem, w duchu muzyki z flipperów na Amigę. */

const INTRO = 4;
const BARS = 40;

const GROOVE_BASS = [
  'D2:2 D2m:1 D3:1 -:2 C3:1 D3:1 -:1 F2:1 G2:1 G#2:1 A2:2 C3:2',
  'D2:3 D3:1 D2m:1 D3:1 C3:2 A2:2 G2:1 F2:1 G2:2 C2:2',
  'G1:2 G1m:1 G2:1 -:2 F2:1 G2:1 -:2 B1:2 D2:2 F2:2',
  'A#1:2 A#1m:1 A#2:1 -:2 F2:2 A1:2 A1m:1 A2:1 -:1 G2:1 E2:1 C#2:1',
];
const GROOVE_CHORDS = ['Dm9', 'Dm9', 'G13', 'Bb A7'];
const VERSE = [
  'A4:3 C5:1 D5:2 -:2 F5:2 D5:1 C5:3 A4:2',
  '-:2 G4:1 A4:3 C5:2 A4:6 -:2',
  'B4:3 D5:1 F5:2 -:2 E5:2 D5:1 B4:3 G4:2',
  'A#4:3 A4:1 F4:2 D5:2 C#5:4 E5:4',
  'A5:3 G5:1 F5:2 -:2 E5:2 F5:1 E5:1 D5:2 C5:2',
  'D5:6 -:2 A4:1 C5:1 D5:1 F5:1 G5:2 G#5:1 A5:1',
  'B5:4 A5:2 G5:2 F5:2 E5:1 D5:3 B4:2',
  'A#4:2 D5:2 F5:2 A5:2 G5:3 E5:1 C#5:4',
];
/** Refren: bas skacze między prymą, kwintą i oktawą. */
const leap = (low: string, fifth: string, high: string) => `${low}:3 ${low}:1 -:2 ${high}:2 ${low}:2 ${fifth}:2 ${high}:2 ${fifth}:2`;
const CHORUS_BASS = [leap('A#1', 'F2', 'A#2'), leap('C2', 'G2', 'C3'), leap('A1', 'E2', 'A2'), leap('D2', 'A2', 'D3'), leap('G1', 'D2', 'G2'), leap('A1', 'E2', 'A2'), leap('A#1', 'F2', 'A#2'), leap('A1', 'E2', 'A2')];
const CHORUS_CHORDS = ['Bb', 'C', 'Am7', 'Dm9', 'Gm9', 'Am7', 'Bb', 'A7'];
const CHORUS = [
  'D5:6 F5:2 A5:6 G5:2',
  'G5:6 E5:2 C5:6 D5:2',
  'E5:6 G5:2 C6:6 B5:2',
  'A5:12 F5:2 E5:2',
  'D5:6 F5:2 A#5:6 A5:2',
  'G5:6 E5:2 A5:6 C6:2',
  'D6:6 C6:2 A5:4 F5:4',
  'E5:6 G5:2 C#5:8',
];

/** Dźwięki akordów jak w MIDI. Prymę gra bas. */
const CHORDS: Record<string, number[]> = {
  Dm9: [53, 57, 60, 64],
  G13: [53, 59, 62, 64],
  Bb: [53, 57, 60, 62],
  A7: [55, 58, 61, 64],
  C: [52, 55, 60, 62],
  Am7: [52, 55, 57, 60],
  Gm9: [53, 58, 62, 69],
};
/** Rytm krótkich akordów: `x` mocny, `o` cichy. */
const COMPING = ['---x--o---x--o--', '--o---x---ox----'];

/** Perkusja: `k` stopa, `s` werbel, `g` cichy werbel. */
const FUNK = ['k--ks-gk-gk-s--g', 'k-k-s-gk-gkks-gg'];
const FILL = 'k-k-s-gss-sstttl';

/** Dzwonek ze zderzaka flippera i pianino elektryczne: jeden sinus szybko kołysze drugim, stąd metaliczny początek. */
function bell(pitch: number, seconds: number, ratio: number, shine: number, fall: number): Wave {
  const turn = 2 * Math.PI * frequencyOf(pitch);
  return drum(seconds, (time) => Math.sin(turn * time + shine * Math.exp(-time * fall * 2.5) * Math.sin(turn * ratio * time)) * Math.exp(-time * fall) * Math.min(1, time * 900));
}

export function renderPinballSong(): Song {
  const { STEP, keep, timeOf, mix, eachNote, hit, finish } = createSheet({ tempo: 112, bars: BARS, intro: INTRO, swing: 0.2 });

  const bass = (pitch: number) => keep(`bass${pitch}`, () => amplify([ring(frequencyOf(pitch), 0.9, 24, 2.4, 1.1)], 3.2, 3000, 45));
  /** Szeroka, lekko rozstrojona barwa syntezatora na melodię. */
  const lead = (pitch: number) => keep(`lead${pitch}`, () => amplify([0.996, 1.004].map((detune) => ring(frequencyOf(pitch) * detune, 2, 18, 0.5, 0.05)), 1.8, 4200, 200));
  const stab = (name: string) => keep(`stab${name}`, () => amplify(CHORDS[name]!.map((pitch) => ring(frequencyOf(pitch + 12), 0.4, 12, 5, 0.4)), 1.6, 3600, 320));
  const brass = (name: string) =>
    keep(`brass${name}`, () => amplify(CHORDS[name]!.flatMap((pitch) => [ring(frequencyOf(pitch) * 1.003, 0.8, 20, 1.6, 0.2), ring(frequencyOf(pitch + 12) * 0.997, 0.8, 14, 1.6, 0.2)]), 0.9, 3200, 220));
  /** Miękkie tło, które powoli narasta. */
  const pad = (name: string) =>
    keep(`pad${name}`, () => {
      const wave = amplify(CHORDS[name]!.flatMap((pitch) => [0.995, 1.005].map((detune) => ring(frequencyOf(pitch + 12) * detune, 2.4, 6, 0.15, 0))), 0.35, 1500, 200);
      return wave.map((value, i) => value * Math.min(1, i / (0.35 * SONG_RATE)));
    });
  const piano = (pitch: number) => keep(`piano${pitch}`, () => bell(pitch, 1.3, 1, 1.7, 3));
  const chime = (pitch: number) => keep(`chime${pitch}`, () => bell(pitch, 1.1, 3.5, 2.6, 4.2));

  const eachChord = (part: string[], start: number, play: (name: string, from: number, to: number) => void) =>
    part.forEach((bar, i) => {
      const names = bar.split(' ');
      const length = BAR / names.length;
      names.forEach((name, n) => play(name, (start + i) * BAR + n * length, (start + i) * BAR + (n + 1) * length));
    });
  const basses = (part: string[], start: number) =>
    eachNote(part, start, ({ pitch, muted, steps }, at) => mix(bass(pitch), at, steps * STEP * (muted ? 0.45 : 0.9), { volume: muted ? 0.3 : 0.4, pan: 0 }));
  const comp = (part: string[], start: number) =>
    eachChord(part, start, (name, from, to) => {
      for (let step = from; step < to; step++) {
        const sign = COMPING[Math.floor(step / BAR) % COMPING.length]![step % BAR];
        if (sign !== '-') mix(stab(name), timeOf(step), STEP * 1.6, { volume: sign === 'x' ? 0.2 : 0.11, pan: -0.55 });
      }
    });
  const pads = (part: string[], start: number, volume = 0.13) =>
    eachChord(part, start, (name, from, to) => {
      const length = (to - from) * STEP * 1.02;
      mix(pad(name), from * STEP, length, { volume, pan: -0.7 });
      // Druga strona spóźnia się o ułamek sekundy, więc tło otacza słuchacza.
      mix(pad(name), from * STEP + 420, length, { volume, pan: 0.7 });
    });
  /** Akord dęty na „raz” i odpowiedź pod koniec taktu. */
  const brasses = (part: string[], start: number) =>
    eachChord(part, start, (name, from, to) => {
      mix(brass(name), timeOf(from), STEP * 1.7, { volume: 0.26, pan: 0.45 });
      if (to - from === BAR) for (const [step, length] of [[11, 1], [14, 2]] as const) mix(brass(name), timeOf(from + step), STEP * length * 0.9, { volume: 0.22, pan: 0.45 });
    });
  const melody = (part: string[], start: number, instrument: (pitch: number) => Wave, volume: number, pan = 0.05, up = 0) =>
    eachNote(part, start, ({ pitch, steps }, at) => {
      const length = steps * STEP * 0.96;
      const voice = { vibrato: steps > 3, bend: steps > 5 ? 1 : 0 };
      mix(instrument(pitch + up), at, length, { volume, pan, ...voice });
      mix(instrument(pitch + up), at + 3 * STEP, length, { volume: volume * 0.32, pan: 0.75, ...voice });
      mix(instrument(pitch + up), at + 6 * STEP, length, { volume: volume * 0.16, pan: -0.75, ...voice });
    });
  /** Rozłożony akord w szesnastkach, który krąży między głośnikami. */
  const ripple = (part: string[], start: number, volume: number) =>
    eachChord(part, start, (name, from, to) => {
      const notes = [...CHORDS[name]!, CHORDS[name]![0]! + 12, CHORDS[name]![2]!];
      for (let step = from; step < to; step++) mix(piano(notes[(step * 5) % notes.length]! + 12), timeOf(step), STEP * 3, { volume: volume * (step % 4 ? 0.7 : 1), pan: 0.7 * Math.sin(step * 0.4) });
    });
  const beat = (start: number, length: number, { fill = true, crash = true, open = false } = {}) => {
    if (crash) hit('crash', start * BAR, 0.2, 0.35);
    for (let bar = 0; bar < length; bar++) {
      const from = (start + bar) * BAR;
      [...(fill && bar === length - 1 ? FILL : FUNK[bar % FUNK.length]!)].forEach((sign, i) => {
        if (sign === 'k') hit('kick', from + i, i % 4 ? 0.5 : 0.62);
        if (sign === 's') hit('snare', from + i, 0.46, 0.05);
        if (sign === 'g') hit('snare', from + i, 0.1, 0.05);
        if (sign === 't') hit('tom', from + i, 0.42, -0.4);
        if (sign === 'l') hit('lowTom', from + i, 0.5, 0.4);
      });
      for (let i = 0; i < BAR; i++) {
        if (i % 8 === (open ? 2 : 6)) hit('openHat', from + i, 0.1, -0.35);
        else hit('hat', from + i, [0.14, 0.05, 0.1, 0.06][i % 4]!, -0.35);
      }
    }
  };
  /** Kulka obija się o zderzaki: dzwonki coraz szybciej, każdy z innej strony stołu. */
  const bumpers = (step: number, hits: number, volume: number) => {
    let at = timeOf(step);
    let gap = STEP * 1.9;
    for (let i = 0; i < hits; i++) {
      mix(chime([86, 93, 81, 89, 96][i % 5]!), at, SONG_RATE, { volume, pan: i % 2 ? 0.8 : -0.8 });
      at += gap;
      gap *= 0.86;
    }
  };

  let bars = 0;
  const section = (length: number, play: (start: number) => void) => {
    play(bars);
    bars += length;
  };

  // Wstęp: kulka toczy się po stole i trafia w zderzaki, a potem wchodzi bas i perkusja.
  section(INTRO, (at) => {
    const roll = drum(2, (time, noise) => {
      const wood = Math.sin(2 * Math.PI * 95 * time + noise * 0.9) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (9 + 5 * time) * time));
      return wood * Math.min(1, time * 3) * Math.min(1, (2 - time) * 3);
    });
    mix(roll, 0, roll.length, { volume: 0.2, pan: -0.3 });
    bumpers(8, 9, 0.2);
    pads(['Dm9', 'Dm9', 'G13', 'Bb A7'], at, 0.12);
    ripple(['Dm9', 'G13', 'Bb A7'], at + 1, 0.12);
    basses(GROOVE_BASS.slice(2), at + 2);
    beat(at + 2, 2, { crash: false });
  });
  section(4, (at) => {
    basses(GROOVE_BASS, at);
    comp(GROOVE_CHORDS, at);
    brasses(GROOVE_CHORDS, at);
    beat(at, 4);
  });
  section(8, (at) => {
    for (const half of [at, at + 4]) {
      basses(GROOVE_BASS, half);
      comp(GROOVE_CHORDS, half);
      pads(GROOVE_CHORDS, half, 0.07);
    }
    melody(VERSE, at, lead, 0.27);
    beat(at, 8);
  });
  const chorus = (isLast: boolean) => (at: number) => {
    basses(CHORUS_BASS, at);
    pads(CHORUS_CHORDS, at, 0.14);
    ripple(CHORUS_CHORDS, at, 0.08);
    melody(CHORUS, at, lead, 0.28);
    if (isLast) melody(CHORUS, at, chime, 0.09, -0.3, 12);
    beat(at, 8, { open: true });
  };
  section(8, chorus(false));
  // Oddech: samo tło, pianino i zderzaki, a perkusja wraca w połowie.
  section(4, (at) => {
    pads(['Gm9', 'Am7', 'Bb', 'C'], at, 0.17);
    ripple(['Gm9', 'Am7', 'Bb', 'C'], at, 0.17);
    bumpers(at * BAR + 10, 8, 0.13);
    bumpers((at + 2) * BAR + 10, 8, 0.13);
    basses([leap('A#1', 'F2', 'A#2'), leap('C2', 'G2', 'C3')], at + 2);
    beat(at + 2, 2, { crash: false });
  });
  section(4, (at) => {
    basses(GROOVE_BASS, at);
    comp(GROOVE_CHORDS, at);
    brasses(GROOVE_CHORDS, at);
    ripple(GROOVE_CHORDS, at, 0.07);
    beat(at, 4);
  });
  section(8, chorus(true));

  return finish(1.3);
}
