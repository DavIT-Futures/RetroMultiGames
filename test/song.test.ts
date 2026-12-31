import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBar, renderSong, SONG_RATE } from '../src/title/song.ts';

test('takt musi mieć szesnaście szesnastek', () => {
  assert.deepEqual(readBar('A4:12 -:4').map(({ pitch }) => pitch), [69, null]);
  assert.throws(() => readBar('A4:12 -:3'));
  assert.throws(() => readBar('H4:16'));
});

test('utwór powstaje cały, nie trzeszczy i powtarza się bez szwu', () => {
  const { left, right, loopStart } = renderSong();
  assert.ok(left.length / SONG_RATE > 60);
  for (const side of [left, right]) assert.ok(side.every((value) => Math.abs(value) < 0.95));
  // Skok z końca na początek powtórki nie może być większy niż zwykłe skoki w muzyce.
  const start = Math.round(loopStart * SONG_RATE);
  assert.ok(Math.abs(left[left.length - 1]! - left[start]!) < 0.3);
});
