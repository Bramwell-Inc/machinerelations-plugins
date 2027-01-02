import test from 'node:test';
import assert from 'node:assert/strict';
import { measurePage } from './measure.mjs';

test('measurePage is a function the gate can evaluate in the browser', () => {
  assert.equal(typeof measurePage, 'function');
  const src = measurePage.toString();
  assert.match(src, /scrollWidth/);
  assert.match(src, /44/);
  assert.match(src, /querySelectorAll\('\*'\)/);
});
