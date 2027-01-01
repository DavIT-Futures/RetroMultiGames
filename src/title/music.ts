import * as Phaser from 'phaser';
import { loadOptions, VOLUMES } from '../race/options';
import { SONG_RATE, type Song } from './tracker';

/** Muzyka: na ekranie startowym funk jak z flippera, w menu Skid Kings gitarowy rock, a w Nova Hornet syntezatory. Milknie, gdy zaczyna się wyścig albo inna mała gra. */

export type SongName = 'pinball' | 'race' | 'space';

const SCENES: Partial<Record<string, SongName>> = { title: 'pinball', raceMode: 'race', raceOptions: 'race', raceCups: 'race', raceCup: 'race', raceTracks: 'race', raceGarage: 'race', hornet: 'space' };
const VOLUME = 0.55;

/** Gotowe utwory. `composing` to utwór, który właśnie powstaje w tle. */
const songs = new Map<SongName, { buffer: AudioBuffer; loopStart: number } | 'composing'>();
let playing: { name: SongName; source: AudioBufferSourceNode; gain: GainNode } | null = null;
/** Utwór dla obecnego ekranu, albo nic. */
let place: SongName | undefined;
let wanted: SongName | undefined;

/** Pilnuje muzyki przy każdej zmianie ekranu, więc same ekrany nic o niej nie muszą wiedzieć. */
export function followScenes(game: Phaser.Game): void {
  for (const { sys } of game.scene.scenes) sys.events.on(Phaser.Scenes.Events.CREATE, () => {
      place = SCENES[sys.settings.key];
      update(game);
    });
  // Gdy telefon chowa aplikację albo gaśnie ekran, muzyka nie może grać dalej.
  const { sound } = game;
  if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
  const setHidden = (isHidden: boolean) => {
    // Bez tego Phaser sam wznawia dźwięk w następnej klatce.
    sound.gameLostFocus = isHidden;
    void (isHidden ? sound.context.suspend() : sound.context.resume());
  };
  game.events.on(Phaser.Core.Events.HIDDEN, () => setHidden(true));
  game.events.on(Phaser.Core.Events.VISIBLE, () => setHidden(false));
}

/** Włącza, wycisza albo zmienia głośność według ustawień gracza. */
export function update(game: Phaser.Game): void {
  const { sound } = game;
  // Bez Web Audio gra po prostu nie ma dźwięku.
  if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
  const { music, sound: loudness } = loadOptions();
  wanted = music === 'on' ? place : undefined;
  if (playing && playing.name !== wanted) stop(sound.context);
  if (!wanted) return;
  const song = songs.get(wanted);
  if (playing) playing.gain.gain.setTargetAtTime(volumeFor(loudness), sound.context.currentTime, 0.1);
  else if (!song) compose(sound, wanted);
  else if (song !== 'composing') play(sound, wanted, song);
}

/** Muzyka ma własny przełącznik, więc przy wyłączonych dźwiękach wyścigu gra cicho, jeśli gracz sam ją włączył. */
const volumeFor = (loudness: keyof typeof VOLUMES) => VOLUME * (VOLUMES[loudness] || VOLUMES.quiet);

/** Każdy utwór powstaje raz, w tle, żeby ekran się nie zacinał. */
function compose(sound: Phaser.Sound.WebAudioSoundManager, name: SongName): void {
  songs.set(name, 'composing');
  try {
    const worker = new Worker(new URL('./song.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Song>) => {
      worker.terminate();
      const buffer = sound.context.createBuffer(2, data.left.length, SONG_RATE);
      buffer.copyToChannel(data.left, 0);
      buffer.copyToChannel(data.right, 1);
      const song = { buffer, loopStart: data.loopStart };
      songs.set(name, song);
      if (wanted === name) play(sound, name, song);
    };
    worker.onerror = (error) => console.warn('Nie ma muzyki', error.message);
    worker.postMessage(name);
  } catch (error) {
    console.warn('Nie ma wątków w tle, więc nie ma muzyki', error);
  }
}

function play({ context, destination }: Phaser.Sound.WebAudioSoundManager, name: SongName, { buffer, loopStart }: { buffer: AudioBuffer; loopStart: number }): void {
  const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart, loopEnd: buffer.duration });
  const gain = new GainNode(context, { gain: volumeFor(loadOptions().sound) });
  source.connect(gain).connect(destination);
  // Przed pierwszym dotknięciem przeglądarka wstrzymuje dźwięk, a utwór poczeka na nie od początku.
  source.start();
  playing = { name, source, gain };
}

function stop({ currentTime }: AudioContext): void {
  if (!playing) return;
  playing.gain.gain.setTargetAtTime(0, currentTime, 0.12);
  playing.source.stop(currentTime + 0.8);
  playing = null;
}
