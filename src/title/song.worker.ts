import { renderPinballSong } from './pinballSong';
import { renderRaceSong } from './raceSong';
import type { SongName } from './music';

const scope = self as unknown as { onmessage: (event: MessageEvent<SongName>) => void; postMessage: (message: unknown, transfer: Transferable[]) => void };

scope.onmessage = ({ data }) => {
  const song = data === 'race' ? renderRaceSong() : renderPinballSong();
  scope.postMessage(song, [song.left.buffer, song.right.buffer]);
};
