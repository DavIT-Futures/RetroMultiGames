import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIRECTIONS, isSame, neighbor, OPPOSITE, STEPS } from '../src/grid.ts';

test('siatka zachowuje kierunki przeciwne, sąsiedztwo i porównanie pól', () => {
  assert.deepEqual(DIRECTIONS, ['up', 'down', 'left', 'right']);
  for (const dir of DIRECTIONS) {
    const back = neighbor(neighbor({ x: 3, y: 4 }, dir), OPPOSITE[dir]);
    assert.equal(isSame(back, { x: 3, y: 4 }), true);
    assert.equal(STEPS[dir].x + STEPS[OPPOSITE[dir]].x, 0);
    assert.equal(STEPS[dir].y + STEPS[OPPOSITE[dir]].y, 0);
  }
  assert.equal(isSame({ x: 1, y: 2 }, { x: 1, y: 3 }), false);
});
