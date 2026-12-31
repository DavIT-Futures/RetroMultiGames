import * as Phaser from 'phaser';
import { loadOptions, VOLUMES } from '../race/options';
import { SONG_RATE, type Song } from './song';

/** Muzyka tytułowa: gra na ekranie startowym i w menu Skid Kings, a milknie, gdy zaczyna się wyścig albo mała gra. */

const SCENES = ['title', 'raceMode', 'raceOptions', 'raceCups', 'raceCup', 'raceTracks', 'raceGarage'];
const VOLUME = 0.55;

let song: { buffer: AudioBuffer; loopStart: number } | null = null;
let isComposing = false;
let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let isWanted = false;

/** Pilnuje muzyki przy każdej zmianie ekranu, więc same ekrany nic o niej nie muszą wiedzieć. */
export function followScenes(game: Phaser.Game): void {
  for (const { sys } of game.scene.scenes) sys.events.on(Phaser.Scenes.Events.CREATE, () => update(game, SCENES.includes(sys.settings.key)));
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
export function update(game: Phaser.Game, isMenu = true): void {
  const { sound } = game;
  // Bez Web Audio gra po prostu nie ma dźwięku.
  if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
  const { music, sound: loudness } = loadOptions();
  isWanted = isMenu && music === 'on';
  if (!isWanted) stop(sound.context);
  else if (playing) playing.gain.gain.setTargetAtTime(volumeFor(loudness), sound.context.currentTime, 0.1);
  else if (song) play(sound);
  else compose(sound);
}

/** Muzyka ma własny przełącznik, więc przy wyłączonych dźwiękach wyścigu gra cicho, jeśli gracz sam ją włączył. */
const volumeFor = (loudness: keyof typeof VOLUMES) => VOLUME * (VOLUMES[loudness] || VOLUMES.quiet);

/** Utwór powstaje raz, w tle, żeby ekran startowy się nie zacinał. */
function compose(sound: Phaser.Sound.WebAudioSoundManager): void {
  if (isComposing) return;
  isComposing = true;
  try {
    const worker = new Worker(new URL('./song.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Song>) => {
      worker.terminate();
      const buffer = sound.context.createBuffer(2, data.left.length, SONG_RATE);
      buffer.copyToChannel(data.left, 0);
      buffer.copyToChannel(data.right, 1);
      song = { buffer, loopStart: data.loopStart };
      if (isWanted) play(sound);
    };
    worker.onerror = (error) => console.warn('Nie ma muzyki', error.message);
  } catch (error) {
    console.warn('Nie ma wątków w tle, więc nie ma muzyki', error);
  }
}

function play({ context, destination }: Phaser.Sound.WebAudioSoundManager): void {
  const { buffer, loopStart } = song!;
  const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart, loopEnd: buffer.duration });
  const gain = new GainNode(context, { gain: volumeFor(loadOptions().sound) });
  source.connect(gain).connect(destination);
  // Przed pierwszym dotknięciem przeglądarka wstrzymuje dźwięk, a utwór poczeka na nie od początku.
  source.start();
  playing = { source, gain };
}

function stop({ currentTime }: AudioContext): void {
  if (!playing) return;
  playing.gain.gain.setTargetAtTime(0, currentTime, 0.12);
  playing.source.stop(currentTime + 0.8);
  playing = null;
}
