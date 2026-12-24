import test from 'node:test';
import assert from 'node:assert/strict';
import { CALM_MS, TAIL_MS, TRIGGER_MS, WAIT_MS, createAlert } from './alert.js';

const STEP_MS = 10;
const LIMIT = 60;
const LOUD = 80;
const QUIET = 30;

/**
 * Feeds levels to an alert, as the page does, from `from` up to and including
 * `to`. `levelAt` gives the level at each time. Each alert plays a sound of
 * `soundMs`, and `testSoundAt` plays one more. While a sound plays, the
 * microphone hears it as loud. Returns the times of the alerts.
 */
function run(levelAt, { alert = createAlert(), from = 0, to, soundMs = 0, testSoundAt = Infinity }) {
  const alerts = [];
  let soundEnd = -Infinity;
  for (let now = from; now <= to; now += STEP_MS) {
    if (now === testSoundAt) soundEnd = now + soundMs;
    const soundPlaying = now < soundEnd;
    const level = soundPlaying ? 100 : levelAt(now);
    if (alert.update({ level, limit: LIMIT, now, soundPlaying }).alert) {
      alerts.push(now);
      soundEnd = now + soundMs;
    }
  }
  return alerts;
}

test('continuous noise alerts after 1 second, then every 10 seconds', () => {
  assert.deepEqual(run(() => LOUD, { to: 25000, soundMs: 1500 }), [1000, 11000, 21000]);
});

test('a level at or below the limit never alerts', () => {
  assert.deepEqual(run(() => LIMIT, { to: 20000 }), []);
});

test('a single bang or cough does not alert', () => {
  for (const length of [50, 400, 900]) {
    assert.deepEqual(run((now) => (now < length ? 100 : QUIET), { to: 5000 }), [], `${length} ms`);
  }
});

test('separate bangs do not add up', () => {
  // 400 ms loud, 600 ms quiet.
  assert.deepEqual(run((now) => (now % 1000 < 400 ? 100 : QUIET), { to: 20000 }), []);
});

test('speech with short dips alerts after about 1 second', () => {
  // Syllables of 150 ms with 100 ms between them.
  const [first] = run((now) => (now % 250 < 150 ? LOUD : QUIET), { to: 5000 });
  assert.ok(first >= 1000 && first <= 1200, `${first}`);
});

test('a longer pause restarts the count', () => {
  const levelAt = (now) => (now >= 800 && now < 1300 ? QUIET : LOUD);
  assert.deepEqual(run(levelAt, { to: 5000 }), [2300]);
});

test('missing levels do not count as loud time', () => {
  const alert = createAlert();
  const loudAt = (now) => alert.update({ level: LOUD, limit: LIMIT, now, soundPlaying: false }).alert;
  assert.equal(loudAt(0), false);
  assert.equal(loudAt(5000), false);
});

test('new noise during the wait alerts when the wait is over, not before', () => {
  const levelAt = (now) => (now <= 1000 || now >= 4000 ? LOUD : QUIET);
  assert.deepEqual(run(levelAt, { to: 15000 }), [1000, 1000 + WAIT_MS]);
});

test('noise that stops during the wait does not alert afterwards', () => {
  assert.deepEqual(run((now) => (now < 9000 ? LOUD : QUIET), { to: 30000 }), [1000]);
});

test('a sound longer than the wait does not trigger another alert', () => {
  const levelAt = (now) => (now <= 1000 ? LOUD : QUIET);
  assert.deepEqual(run(levelAt, { to: 60000, soundMs: 15000 }), [1000]);
});

test('the time a sound plays does not count towards the next alert', () => {
  const [first, second] = run(() => LOUD, { to: 20000, soundMs: 15000 });
  assert.equal(first, 1000);
  assert.ok(second >= first + 15000 + TAIL_MS + TRIGGER_MS - STEP_MS, `${second}`);
});

test('the echo just after a sound is ignored', () => {
  // Loud for 400 ms after the sound: with the sound it lasts far over 1 second.
  const levelAt = (now) => (now < 3400 ? LOUD : QUIET);
  assert.deepEqual(run(levelAt, { from: 1000, to: 20000, soundMs: 2000, testSoundAt: 1000 }), []);
});

test('a test sound does not alert, and restarts the count', () => {
  assert.deepEqual(run(() => QUIET, { to: 30000, soundMs: 12000, testSoundAt: 500 }), []);

  const [first] = run(() => LOUD, { to: 5000, soundMs: 1000, testSoundAt: 900 });
  assert.ok(first >= 1900 + TAIL_MS + TRIGGER_MS - STEP_MS, `${first}`);
});

test('reset forgets the count, the wait and the color', () => {
  const alert = createAlert();
  assert.deepEqual(run(() => LOUD, { alert, to: 900 }), []);
  alert.reset();
  assert.deepEqual(run(() => LOUD, { alert, from: 910, to: 2000 }), [1910]);
  alert.reset();
  assert.equal(alert.update({ level: QUIET, limit: LIMIT, now: 2010, soundPlaying: false }).tooLoud, false);
  assert.deepEqual(run(() => LOUD, { alert, from: 2020, to: 4000 }), [3020]);
});

test('too loud shows at once, and quiet only after a calm moment', () => {
  const alert = createAlert();
  const tooLoudAt = (now, level, soundPlaying = false) =>
    alert.update({ level, limit: LIMIT, now, soundPlaying }).tooLoud;
  assert.equal(tooLoudAt(0, QUIET), false);
  assert.equal(tooLoudAt(10, LOUD), true);
  // Around the limit, it stays too loud.
  for (let now = 20; now < 5000; now += 100) {
    assert.equal(tooLoudAt(now, now % 200 === 20 ? LIMIT - 1 : LIMIT + 1), true);
  }
  assert.equal(tooLoudAt(5000, LOUD), true);
  assert.equal(tooLoudAt(5000 + CALM_MS - 10, QUIET), true);
  assert.equal(tooLoudAt(5000 + CALM_MS, QUIET), false);
  // The page's own sound doesn't change it.
  assert.equal(tooLoudAt(7000, 100, true), false);
});
