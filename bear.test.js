import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlert } from './alert.js';
import { MAX_GAP_MS, ROUND_MS, SHELF_SIZE, createBear } from './bear.js';

const STEP_MS = 100;
const QUIET = { tooLoud: false, alert: false, ignored: false };
const LOUD = { ...QUIET, tooLoud: true };
const ALERT = { ...LOUD, alert: true };
const IGNORED = { ...QUIET, ignored: true };
const NO_BEAR = { jars: 0, full: false, inRound: false, pose: null, morning: 0 };

/** A bear with a clock. `pass` feeds it one kind of update for a while. */
function setUp({ jars = 0, round = true } = {}) {
  const bear = createBear(jars);
  if (round) bear.startRound();
  let now = 0;
  let earned = 0;
  const update = (result) => {
    if (bear.update({ ...result, now })) earned += 1;
  };
  update(QUIET);
  return {
    bear,
    update,
    pose: () => bear.state().pose,
    pass(ms, result = QUIET) {
      for (const end = now + ms; now < end;) {
        now += STEP_MS;
        update(result);
      }
    },
    skip(ms) {
      now += ms;
    },
    earned: () => earned,
  };
}

/** Checks that exactly `ms` of quiet time is still needed. */
function assertRemaining({ pose, pass, earned }, ms) {
  pass(ms - STEP_MS);
  assert.equal(earned(), 0, 'rested too early');
  pass(STEP_MS);
  assert.equal(earned(), 1, 'not rested in time');
  assert.equal(pose(), 'rested');
}

test('the bear is rested after 5 minutes of quiet', () => {
  assert.equal(ROUND_MS, 300000);
  const setup = setUp();
  assert.equal(setup.pose(), 'asleep');
  assertRemaining(setup, ROUND_MS);
});

test('night turns into morning in small steps, and starts over with the next round', () => {
  const { bear, pass } = setUp();
  const steps = [bear.state().morning];
  while (bear.state().inRound) {
    pass(STEP_MS);
    if (bear.state().morning !== steps.at(-1)) steps.push(bear.state().morning);
  }
  assert.equal(steps.length, 101);
  assert.equal(steps[0], 0);
  assert.equal(steps.at(-1), 1);
  assert.deepEqual(steps, steps.toSorted((a, b) => a - b));

  bear.startRound();
  assert.equal(bear.state().morning, 0);
});

test('nothing happens without a round', () => {
  const { bear, pass, update } = setUp({ round: false });
  pass(ROUND_MS * 2);
  update(ALERT);
  bear.pause();
  assert.deepEqual(bear.state(), NO_BEAR);
});

test('talking just under the limit counts as much as silence', () => {
  for (const level of [0, 60]) {
    const alert = createAlert();
    const bear = createBear();
    bear.startRound();
    let now = 0;
    while (bear.state().inRound) {
      now += STEP_MS;
      bear.update({ ...alert.update({ level, limit: 60, now, soundPlaying: false }), now });
    }
    assert.equal(now, ROUND_MS + STEP_MS, `level ${level}`);
  }
});

test('the bear stirs while it is too loud, without losing progress', () => {
  const setup = setUp();
  setup.pass(ROUND_MS / 2);
  const { morning } = setup.bear.state();
  setup.pass(ROUND_MS, LOUD);
  assert.equal(setup.pose(), 'stirring');
  assert.equal(setup.bear.state().morning, morning);
  // The step from loud to quiet doesn't count.
  setup.pass(STEP_MS);
  assert.equal(setup.pose(), 'asleep');
  assertRemaining(setup, ROUND_MS / 2);
});

test('an alert wakes the bear until it is quiet again, without losing progress', () => {
  const setup = setUp();
  const { bear, pass, pose, update } = setup;
  pass(ROUND_MS / 2);
  const { morning } = bear.state();
  pass(1000, LOUD);
  update(ALERT);
  assert.equal(pose(), 'awake');
  pass(1500, { ...LOUD, ignored: true });
  pass(1000, LOUD);
  assert.equal(pose(), 'awake');
  assert.equal(bear.state().inRound, true);
  pass(STEP_MS);
  assert.equal(pose(), 'asleep');
  assert.equal(bear.state().morning, morning);
  assertRemaining(setup, ROUND_MS / 2);
});

test('with the real alert, the bear first stirs, then wakes, then sleeps', () => {
  const alert = createAlert();
  const bear = createBear();
  bear.startRound();
  const poses = [];
  for (let now = 0; now < 6000; now += STEP_MS) {
    const level = now >= 1000 && now < 3000 ? 90 : 20;
    bear.update({ ...alert.update({ level, limit: 60, now, soundPlaying: false }), now });
    if (bear.state().pose !== poses.at(-1)) poses.push(bear.state().pose);
  }
  assert.deepEqual(poses, ['asleep', 'stirring', 'awake', 'asleep']);
});

test('the bear sleeps on while a sound plays, but that time does not count', () => {
  const setup = setUp();
  setup.pass(ROUND_MS / 2);
  setup.pass(ROUND_MS, IGNORED);
  assert.equal(setup.pose(), 'asleep');
  setup.pass(STEP_MS);
  assertRemaining(setup, ROUND_MS / 2);
});

test('stopping pauses the round and starting again continues it', () => {
  const setup = setUp();
  setup.pass(ROUND_MS / 2);
  setup.bear.pause();
  // Shorter than the longest allowed gap, so only pausing excludes it.
  setup.skip(MAX_GAP_MS / 2);
  setup.update(QUIET);
  assert.equal(setup.bear.state().inRound, true);
  assertRemaining(setup, ROUND_MS / 2);
});

test('stopping lets a disturbed bear sleep, and keeps a rested one', () => {
  for (const result of [LOUD, ALERT]) {
    const { bear, pose, update } = setUp();
    update(result);
    bear.pause();
    assert.equal(pose(), 'asleep');
  }
  const { bear, pass, pose } = setUp();
  pass(ROUND_MS);
  bear.pause();
  assert.equal(pose(), 'rested');
});

test('a long gap between updates does not count', () => {
  const setup = setUp();
  setup.pass(ROUND_MS / 2);
  setup.skip(ROUND_MS);
  setup.update(QUIET);
  assertRemaining(setup, ROUND_MS / 2);
});

test('a round gives one jar, and the next one needs a new start', () => {
  const { bear, pass, pose, earned, update } = setUp();
  pass(ROUND_MS * 3);
  update(ALERT);
  assert.equal(earned(), 1);
  assert.equal(bear.state().jars, 1);
  assert.equal(bear.state().inRound, false);
  assert.equal(pose(), 'rested');

  bear.startRound();
  assert.equal(pose(), 'asleep');
  pass(ROUND_MS + STEP_MS);
  assert.equal(bear.state().jars, 2);
});

test('starting a round again does not restart it', () => {
  const setup = setUp();
  setup.pass(ROUND_MS / 2);
  setup.bear.startRound();
  assertRemaining(setup, ROUND_MS / 2);
});

test('a full shelf takes no more jars until it is cleared', () => {
  const { bear, pass } = setUp({ jars: SHELF_SIZE - 1 });
  bear.clear();
  assert.equal(bear.state().jars, SHELF_SIZE - 1, 'only a full shelf is cleared');
  pass(ROUND_MS);
  assert.equal(bear.state().full, true);

  bear.startRound();
  assert.equal(bear.state().inRound, false);

  bear.clear();
  const { jars, full, inRound, pose } = bear.state();
  assert.deepEqual({ jars, full, inRound, pose }, { jars: 0, full: false, inRound: false, pose: null });
  bear.startRound();
  assert.equal(bear.state().inRound, true);
});
