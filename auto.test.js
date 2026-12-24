import test from 'node:test';
import assert from 'node:assert/strict';
import { TAIL_MS } from './alert.js';
import { MAX_EXTRA, createAuto, effectiveLimit, voiceBands } from './auto.js';

const STEP_MS = 20;

/** Power in both bands: the low one, and the high one compared with it, in dB. */
function bands(db, balance) {
  const low = 10 ** (db / 10);
  return { low, high: low * 10 ** (balance / 10) };
}

/**
 * Four syllables per second, with a pause every 3 seconds. After each syllable
 * the level falls by `drop` dB per 60 ms, down to the background at `floor`.
 */
const voice = ({ peak, drop, balance, floor = -75 }) => (now) => {
  const inSentence = now % 3000;
  const sinceSyllable = inSentence < 2500 ? inSentence % 250 : inSentence - 2250;
  const fall = (Math.max(0, sinceSyllable - 100) / 60) * drop;
  return bands(Math.max(floor, peak - fall), balance);
};

const near = voice({ peak: -30, drop: 16, balance: -10 });
const far = voice({ peak: -40, drop: 6, balance: -26 });
const silence = () => ({ low: 0, high: 0 });

// A repeatable random number from -1 to 1.
function jitter(now) {
  const x = Math.sin(now * 12.9898) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
}
// Mostly low frequencies, which alone would look like a distant voice.
const fan = (now) => bands(-35 + 2 * jitter(now), -30);

function autoOn() {
  const auto = createAuto();
  auto.setOn(true);
  return auto;
}

/** Feeds sound from `from` up to and including `to`. Returns every result. */
function run(bandsAt, { auto = autoOn(), from = 0, to = 30000, soundPlaying = false } = {}) {
  const results = [];
  for (let now = from; now <= to; now += STEP_MS) {
    results.push(auto.update({ readBands: () => bandsAt(now), now, soundPlaying }));
  }
  return results;
}

test('a far-like voice approaches the cap but never passes it', () => {
  const results = run(far, { to: 120000 });
  assert.ok(results.at(-1) > 0.9 * MAX_EXTRA, `${results.at(-1)}`);
  assert.ok(results.every((extra) => extra >= 0 && extra <= MAX_EXTRA));
});

test('a near-like voice adds nothing', () => {
  assert.equal(Math.max(...run(near)), 0);
});

test('a quiet voice nearby adds nothing', () => {
  assert.equal(Math.max(...run(voice({ peak: -50, drop: 16, balance: -10 }))), 0);
});

test('one cue alone adds nothing', () => {
  assert.equal(Math.max(...run(voice({ peak: -40, drop: 6, balance: -10 }))), 0);
  assert.equal(Math.max(...run(voice({ peak: -30, drop: 16, balance: -26 }))), 0);
});

test('a voice that barely rises above the background is too uncertain', () => {
  assert.equal(Math.max(...run(voice({ peak: -40, drop: 16, balance: -26, floor: -50 }))), 0);
});

test('silence adds nothing', () => {
  assert.equal(Math.max(...run(silence)), 0);
});

test('steady noise adds nothing, also when it starts or stops', () => {
  assert.equal(Math.max(...run(fan)), 0);
  const switched = (now) => (now >= 5000 && now < 15000 ? fan(now) : silence());
  assert.equal(Math.max(...run(switched)), 0);
});

test('a short sound is not enough', () => {
  const short = (now) => (now >= 5000 && now < 5500 ? far(now) : silence());
  assert.equal(Math.max(...run(short)), 0);
});

test('changes gradually, and fades when the voice stops', () => {
  const results = run((now) => (now < 20000 ? far(now) : silence()), { to: 40000 });
  for (let i = 1; i < results.length; i++) {
    assert.ok(Math.abs(results[i] - results[i - 1]) < 0.02 * MAX_EXTRA);
  }
  assert.ok(results.at(-1) < 0.01 * MAX_EXTRA, `${results.at(-1)}`);
});

test('the alert sound and its echo do not affect the guess', () => {
  const auto = autoOn();
  const before = run(far, { auto, to: 10000 }).at(-1);
  assert.ok(before > 0);

  const unused = () => assert.fail('must not read the microphone');
  const during = run(unused, { auto, from: 10020, to: 12000, soundPlaying: true });
  const tail = run(unused, { auto, from: 12020, to: 12000 + TAIL_MS - STEP_MS });
  assert.ok([...during, ...tail].every((extra) => extra === before));

  // And it doesn't jump when it listens again.
  const [after] = run(far, { auto, from: 12000 + TAIL_MS, to: 12000 + TAIL_MS });
  assert.ok(Math.abs(after - before) < 0.02 * MAX_EXTRA);
});

test('does not jump after a pause in the measurements', () => {
  for (const pause of [2000, 60000]) {
    const auto = autoOn();
    const before = run(far, { auto, to: 10000 }).at(-1);
    const from = 10000 + pause;
    const [after] = run(far, { auto, from, to: from });
    assert.ok(Math.abs(after - before) < 0.06 * MAX_EXTRA, `${before} to ${after}`);
  }
});

test('starts over after a reset and when switched', () => {
  for (const startOver of [(auto) => auto.reset(), (auto) => auto.setOn(true)]) {
    const auto = autoOn();
    assert.ok(run(far, { auto, to: 10000 }).at(-1) > 0);
    startOver(auto);
    assert.equal(Math.max(...run(far, { auto, from: 10020, to: 10500 })), 0);
  }
});

test('manual mode is the default, and leaves the limit and microphone alone', () => {
  const unused = () => assert.fail('must not read the microphone');
  const switchedOff = autoOn();
  run(far, { auto: switchedOff, to: 10000 });
  switchedOff.setOn(false);
  for (const auto of [createAuto(), switchedOff]) {
    const results = run(unused, { auto, from: 10020 });
    for (let limit = 0; limit <= 100; limit++) {
      assert.ok(results.every((extra) => effectiveLimit(limit, extra) === limit));
    }
  }
});

test('extra sensitivity lowers the limit, but not below 0', () => {
  assert.equal(effectiveLimit(60, 10), 50);
  assert.equal(effectiveLimit(5, 10), 0);
});

test('splits a spectrum into low and high voice frequencies', () => {
  // 1024 bins up to 24 kHz.
  const tone = (hz) => {
    const spectrum = new Float32Array(1024).fill(-Infinity);
    spectrum[Math.round(hz / (24000 / 1024))] = -20;
    return voiceBands(spectrum, 48000);
  };
  const assertPower = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9);
  assertPower(tone(500).low, 0.01);
  assertPower(tone(500).high, 0);
  assertPower(tone(3000).low, 0);
  assertPower(tone(3000).high, 0.01);
  for (const hz of [100, 1500, 10000]) assert.deepEqual(tone(hz), { low: 0, high: 0 });
});
