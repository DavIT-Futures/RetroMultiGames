import { renderSong } from './song';

const scope = self as unknown as { postMessage: (message: unknown, transfer: Transferable[]) => void };

const song = renderSong();
scope.postMessage(song, [song.left.buffer, song.right.buffer]);
