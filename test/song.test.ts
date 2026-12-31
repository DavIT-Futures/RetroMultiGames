import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderPinballSong } from '../src/title/pinballSong.ts';
import { renderRaceSong } from '../src/title/raceSong.ts';
import { readBar, SONG_RATE } from '../src/title/tracker.ts';

test('takt musi mieć szesnaście szesnastek', () => {
  assert.deepEqual(readBar('A4:12 -:4').map(({ pitch }) => pitch), [69, null]);
  assert.throws(() => readBar('A4:12 -:3'));
  assert.throws(() => readBar('H4:16'));
});

for (const render of [renderRaceSong, renderPinballSong]) test(`${render.name}: utwór powstaje cały, nie trzeszczy i powtarza się bez szwu`, () => {
  const { left, right, loopStart } = render();
  assert.ok(left.length / SONG_RATE > 60);
  for (const side of [left, right]) assert.ok(side.every((value) => Math.abs(value) < 0.95));
  // Pętla zaczyna się od pełnej próbki, a skok na szwie nie jest większy niż przy innych uderzeniach perkusji.
  const start = loopStart * SONG_RATE;
  assert.ok(Math.abs(start - Math.round(start)) < 1e-6);
  const biggest = left.reduce((most, value, i) => (i ? Math.max(most, Math.abs(value - left[i - 1]!)) : 0), 0);
  assert.ok(Math.abs(left[left.length - 1]! - left[Math.round(start)]!) <= biggest);
});
