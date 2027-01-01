import { renderPinballSong } from './pinballSong';
import { renderRaceSong } from './raceSong';
import { renderSpaceSong } from './spaceSong';
import type { SongName } from './music';

const scope = self as unknown as { onmessage: (event: MessageEvent<SongName>) => void; postMessage: (message: unknown, transfer: Transferable[]) => void };

scope.onmessage = ({ data }) => {
  const song = { race: renderRaceSong, pinball: renderPinballSong, space: renderSpaceSong }[data]();
  scope.postMessage(song, [song.left.buffer, song.right.buffer]);
};
