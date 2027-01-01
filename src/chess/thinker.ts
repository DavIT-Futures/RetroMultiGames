import type { Level } from '../levels';
import { chooseMove } from './computer';
import type { Game, Move } from './rules';

/** Komputer myśli w wątku w tle, więc ekran się wtedy nie zacina. */
let worker: Worker | null | undefined;
let lastId = 0;
let waiting: { id: number; game: Game; level: Level; maxTime: number; onMove: (move: Move) => void } | null = null;

/** Liczy się tylko ostatnie pytanie. Odpowiedź na wcześniejsze przepada. */
export function think(game: Game, level: Level, maxTime: number, onMove: (move: Move) => void): void {
  waiting = { id: ++lastId, game, level, maxTime, onMove };
  if (worker === undefined) worker = open();
  if (worker) worker.postMessage({ id: lastId, game, level, maxTime });
  else answer(chooseMove(game, level, maxTime));
}

export function stopThinking(): void {
  waiting = null;
}

function answer(move: Move): void {
  const asked = waiting;
  waiting = null;
  asked?.onMove(move);
}

function open(): Worker | null {
  try {
    const opened = new Worker(new URL('./computer.worker.ts', import.meta.url), { type: 'module' });
    opened.onmessage = ({ data }: MessageEvent<{ id: number; move: Move }>) => {
      if (data.id === waiting?.id) answer(data.move);
    };
    opened.onerror = (error) => {
      // Gdy wątek nie działa, komputer myśli na głównym.
      console.warn('Szachy liczą bez wątku w tle', error.message);
      opened.terminate();
      worker = null;
      if (waiting) answer(chooseMove(waiting.game, waiting.level, waiting.maxTime));
    };
    return opened;
  } catch (error) {
    console.warn('Szachy liczą bez wątku w tle', error);
    return null;
  }
}
