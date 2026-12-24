import test from 'node:test';
import assert from 'node:assert/strict';
import { smoothLevel } from './meter.js';

test('a steady level stays the same', () => {
  assert.equal(smoothLevel(40, 40, 16), 40);
});

test('no elapsed time changes nothing', () => {
  assert.equal(smoothLevel(20, 80, 0), 20);
  assert.equal(smoothLevel(20, 80, -5), 20);
});

test('rises most of the way within 100 ms', () => {
  const level = smoothLevel(0, 100, 100);
  assert.ok(level > 80 && level < 100, `${level}`);
});

test('falls more slowly than it rises', () => {
  const level = smoothLevel(100, 0, 100);
  assert.ok(level > 60 && level < 100, `${level}`);
});

test('settles after a long pause without overshooting', () => {
  assert.ok(Math.abs(smoothLevel(0, 70, 60000) - 70) < 0.01);
  assert.ok(Math.abs(smoothLevel(70, 0, 60000)) < 0.01);
});

test('does not depend on the frame rate', () => {
  const twoSteps = smoothLevel(smoothLevel(10, 90, 16), 90, 16);
  assert.ok(Math.abs(twoSteps - smoothLevel(10, 90, 32)) < 1e-9);
});
