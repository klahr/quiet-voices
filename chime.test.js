import test from 'node:test';
import assert from 'node:assert/strict';
import { chimeSamples } from './chime.js';

test('the chime is short, loud enough and never distorted', () => {
  for (const sampleRate of [44100, 48000]) {
    const samples = chimeSamples(sampleRate);
    const seconds = samples.length / sampleRate;
    assert.ok(seconds > 1 && seconds < 3, `${seconds} s`);
    const highest = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    assert.ok(highest > 0.8 && highest < 1, `${highest}`);
  }
});

test('the chime starts and ends silently, so it does not click', () => {
  const samples = chimeSamples(48000);
  assert.ok(Math.abs(samples[0]) < 0.001);
  assert.ok(Math.abs(samples.at(-1)) < 0.001);
});
