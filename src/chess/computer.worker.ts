import type { Level } from '../levels';
import { chooseMove } from './computer';
import type { Game } from './rules';

const scope = self as unknown as { onmessage: (event: MessageEvent<{ id: number; game: Game; level: Level; maxTime: number }>) => void; postMessage: (message: unknown) => void };

scope.onmessage = ({ data: { id, game, level, maxTime } }) => scope.postMessage({ id, move: chooseMove(game, level, maxTime) });
