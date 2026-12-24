import test from 'node:test';
import assert from 'node:assert/strict';
import { samplesToLevel } from './level.js';

const block = (value) => new Float32Array(1024).fill(value);

function assertClose(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not close to ${expected}`);
}

test('silence is 0', () => {
  assert.equal(samplesToLevel(block(0)), 0);
});

test('an empty block is 0', () => {
  assert.equal(samplesToLevel(new Float32Array(0)), 0);
});

test('full scale is 100', () => {
  assert.equal(samplesToLevel(block(1)), 100);
  assert.equal(samplesToLevel(block(-1)), 100);
});

test('the scale is logarithmic', () => {
  // -20 dB and -40 dB on a scale that starts at -60 dB.
  assertClose(samplesToLevel(block(0.1)), 200 / 3);
  assertClose(samplesToLevel(block(0.01)), 100 / 3);
});

test('uses RMS, not the peak or the average', () => {
  // A full-scale sine wave has an RMS of 1 / sqrt(2), about -3.01 dB.
  const sine = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((2 * Math.PI * i) / 64));
  assertClose(samplesToLevel(sine), 94.98);
});

test('levels outside the scale are clamped', () => {
  assert.equal(samplesToLevel(block(0.0001)), 0);
  assert.equal(samplesToLevel(block(2)), 100);
});
