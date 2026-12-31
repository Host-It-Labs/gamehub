import test from 'node:test';
import assert from 'node:assert/strict';
import { coverGrid } from '../components/game/library-rail.ts';

await test('the showcase keeps twelve covers visible as games are added', () => {
  const gap = 12;
  const columnGap = 20;
  const caption = 49;
  const controls = 40;
  for (const width of [644, 721.5, 960, 1178, 1388]) {
    const grid = (count) =>
      coverGrid(count, width, columnGap, caption - controls, gap);
    const page = grid(13);
    for (const size of [16, 25, 100]) assert.deepEqual(grid(size), page);
    assert.equal(page.cols, 3);
    const playerHeight = ((width - page.width - columnGap) * 9) / 16;
    const available = playerHeight + caption - controls;
    const fourRows = 4 * page.cover + 3 * gap;
    assert.ok(Math.abs(fourRows - available) < 0.001);
    assert.ok(page.width <= width * 0.36);
  }
});
