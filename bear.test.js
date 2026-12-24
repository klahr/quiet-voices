import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlert } from './alert.js';
import { MAX_GAP_MS, NIGHT_MS, RESTED_MS, SHELF_SIZE, createBear } from './bear.js';

const STEP_MS = 100;
const QUIET = { tooLoud: false, alert: false, ignored: false };
const LOUD = { ...QUIET, tooLoud: true };
const ALERT = { ...LOUD, alert: true };
const IGNORED = { ...QUIET, ignored: true };
const NO_BEAR = { jars: 0, full: false, inGame: false, pose: null, morning: 0 };

/** A bear with a clock. `pass` feeds it one kind of update for a while. */
function setUp({ jars = 0, game = true } = {}) {
  const bear = createBear(jars);
  if (game) bear.startGame();
  let now = 0;
  // What the page would save: the number of jars after every change.
  const saved = [];
  const update = (result) => {
    if (bear.update({ ...result, now })) saved.push(bear.state().jars);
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
    saved,
  };
}

/** Checks that exactly `ms` of quiet time is still needed for the next jar. */
function assertRemaining({ bear, pass }, ms) {
  const { jars } = bear.state();
  pass(ms - STEP_MS);
  assert.equal(bear.state().jars, jars, 'rested too early');
  pass(STEP_MS);
  assert.equal(bear.state().jars, jars + 1, 'not rested in time');
  assert.equal(bear.state().pose, 'rested');
}

test('the bear is rested after 5 minutes of quiet', () => {
  assert.equal(NIGHT_MS, 300000);
  const setup = setUp();
  assert.equal(setup.pose(), 'asleep');
  assertRemaining(setup, NIGHT_MS);
});

test('night turns into morning in small steps', () => {
  const { bear, pass } = setUp();
  const steps = [bear.state().morning];
  while (bear.state().pose !== 'rested') {
    pass(STEP_MS);
    if (bear.state().morning !== steps.at(-1)) steps.push(bear.state().morning);
  }
  assert.equal(steps.length, 101);
  assert.equal(steps[0], 0);
  assert.equal(steps.at(-1), 1);
  assert.deepEqual(steps, steps.toSorted((a, b) => a - b));
});

test('nothing happens without a game, also when there are jars to lose', () => {
  for (const jars of [0, 3]) {
    const { bear, pass, update, saved } = setUp({ jars, game: false });
    pass(NIGHT_MS * 2);
    update(ALERT);
    bear.pause();
    assert.deepEqual(bear.state(), { ...NO_BEAR, jars });
    assert.deepEqual(saved, []);
  }
});

test('talking just under the limit counts as much as silence', () => {
  for (const level of [0, 60]) {
    const alert = createAlert();
    const bear = createBear();
    bear.startGame();
    let now = 0;
    while (bear.state().jars === 0) {
      now += STEP_MS;
      bear.update({ ...alert.update({ level, limit: 60, now, soundPlaying: false }), now });
    }
    assert.equal(now, NIGHT_MS + STEP_MS, `level ${level}`);
  }
});

test('the bear stirs while it is too loud, which only pauses the night', () => {
  const setup = setUp({ jars: 2 });
  setup.pass(NIGHT_MS / 2);
  const { morning } = setup.bear.state();
  setup.pass(NIGHT_MS, LOUD);
  assert.equal(setup.pose(), 'stirring');
  assert.equal(setup.bear.state().morning, morning);
  assert.deepEqual(setup.saved, []);
  // The step from loud to quiet doesn't count.
  setup.pass(STEP_MS);
  assert.equal(setup.pose(), 'asleep');
  assertRemaining(setup, NIGHT_MS / 2);
});

test('an alert wakes the bear, takes a jar and restarts the night', () => {
  const setup = setUp({ jars: 3 });
  const { bear, pass, pose, update, saved } = setup;
  pass(NIGHT_MS - STEP_MS);
  pass(1000, LOUD);
  update(ALERT);
  assert.deepEqual(bear.state(), { jars: 2, full: false, inGame: true, pose: 'awake', morning: 0 });
  assert.deepEqual(saved, [2]);
  pass(1500, { ...LOUD, ignored: true });
  pass(1000, LOUD);
  assert.equal(pose(), 'awake');
  pass(STEP_MS);
  assert.equal(pose(), 'asleep');
  assertRemaining(setup, NIGHT_MS);
  assert.deepEqual(saved, [2, 3]);
});

test('one waking costs one jar, however many alerts there are', () => {
  const { bear, pass, update, saved } = setUp({ jars: 4 });
  update(ALERT);
  for (let i = 0; i < 3; i += 1) {
    pass(10000, LOUD);
    update(ALERT);
  }
  assert.equal(bear.state().jars, 3);

  // Asleep again, so the next waking costs another one.
  pass(STEP_MS);
  update(ALERT);
  assert.equal(bear.state().jars, 2);
  assert.deepEqual(saved, [3, 2]);
});

test('there are never fewer than zero jars, but the night still restarts', () => {
  const setup = setUp();
  setup.pass(NIGHT_MS / 2);
  setup.update(ALERT);
  assert.equal(setup.bear.state().jars, 0);
  assert.equal(setup.pose(), 'awake');
  assert.deepEqual(setup.saved, []);
  setup.pass(STEP_MS);
  assertRemaining(setup, NIGHT_MS);
});

test('with the real alert, the bear first stirs, then wakes, then sleeps', () => {
  const alert = createAlert();
  const bear = createBear();
  bear.startGame();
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
  setup.pass(NIGHT_MS / 2);
  setup.pass(NIGHT_MS, IGNORED);
  assert.equal(setup.pose(), 'asleep');
  setup.pass(STEP_MS);
  assertRemaining(setup, NIGHT_MS / 2);
});

test('stopping pauses the night and starting again continues it', () => {
  const setup = setUp();
  setup.pass(NIGHT_MS / 2);
  setup.bear.pause();
  // Shorter than the longest allowed gap, so only pausing excludes it.
  setup.skip(MAX_GAP_MS / 2);
  setup.update(QUIET);
  assert.equal(setup.bear.state().inGame, true);
  assertRemaining(setup, NIGHT_MS / 2);
});

test('stopping lets a disturbed bear sleep, and keeps a rested one', () => {
  for (const result of [LOUD, ALERT]) {
    const { bear, pose, update } = setUp();
    update(result);
    bear.pause();
    assert.equal(pose(), 'asleep');
  }
  const { bear, pass, pose } = setUp();
  pass(NIGHT_MS);
  bear.pause();
  assert.equal(pose(), 'rested');
});

test('a long gap between updates does not count', () => {
  const setup = setUp();
  setup.pass(NIGHT_MS / 2);
  setup.skip(NIGHT_MS);
  setup.update(QUIET);
  assertRemaining(setup, NIGHT_MS / 2);
});

test('one game fills the whole shelf, a jar every 5 minutes', () => {
  const { bear, pass, saved } = setUp();
  for (let jars = 1; jars < SHELF_SIZE; jars += 1) {
    pass(NIGHT_MS);
    assert.deepEqual(bear.state(), { jars, full: false, inGame: true, pose: 'rested', morning: 1 });
  }
  pass(NIGHT_MS);
  assert.deepEqual(bear.state(), {
    jars: SHELF_SIZE, full: true, inGame: false, pose: 'rested', morning: 1,
  });
  assert.deepEqual(saved, [1, 2, 3, 4, 5]);
});

test('the bear is happy for a moment, and then the next night has begun', () => {
  const setup = setUp();
  setup.pass(NIGHT_MS);
  setup.pass(RESTED_MS - STEP_MS);
  assert.equal(setup.pose(), 'rested');
  setup.pass(STEP_MS);
  assert.equal(setup.pose(), 'asleep');
  assert.ok(setup.bear.state().morning < 0.1);
  assertRemaining(setup, NIGHT_MS - RESTED_MS);
});

test('an alert ends the happy moment, but a bear that was not asleep loses nothing', () => {
  const { bear, pass, pose, update, saved } = setUp();
  pass(NIGHT_MS);
  pass(1000, LOUD);
  assert.equal(pose(), 'rested');
  update(ALERT);
  assert.equal(pose(), 'awake');
  assert.equal(bear.state().jars, 1);
  pass(STEP_MS);
  update(ALERT);
  assert.equal(bear.state().jars, 0);
  assert.deepEqual(saved, [1, 0]);
});

test('starting a game again does not restart the night', () => {
  const setup = setUp();
  setup.pass(NIGHT_MS / 2);
  setup.bear.startGame();
  assertRemaining(setup, NIGHT_MS / 2);
});

test('a full shelf is safe until it is cleared', () => {
  const { bear, pass, update, saved } = setUp({ jars: SHELF_SIZE - 1 });
  bear.clear();
  assert.equal(bear.state().jars, SHELF_SIZE - 1, 'only a full shelf is cleared');
  pass(NIGHT_MS);
  assert.equal(bear.state().full, true);

  update(ALERT);
  pass(NIGHT_MS);
  bear.startGame();
  update(ALERT);
  assert.equal(bear.state().inGame, false);
  assert.equal(bear.state().jars, SHELF_SIZE);
  assert.deepEqual(saved, [SHELF_SIZE]);

  bear.clear();
  assert.deepEqual(bear.state(), NO_BEAR);
  bear.startGame();
  assert.equal(bear.state().inGame, true);
});
