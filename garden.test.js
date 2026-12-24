import test from 'node:test';
import assert from 'node:assert/strict';
import { createAlert } from './alert.js';
import { BLOOM_MS, GARDEN_SIZE, MAX_GAP_MS, createGarden } from './garden.js';

const STEP_MS = 100;
const QUIET = { tooLoud: false, alert: false, ignored: false };
const LOUD = { ...QUIET, tooLoud: true };
const IGNORED = { ...QUIET, ignored: true };

/** A garden with a clock. `pass` feeds it one kind of update for a while. */
function setUp({ flowers = 0, round = true } = {}) {
  const garden = createGarden(flowers);
  if (round) garden.startRound();
  let now = 0;
  let blooms = 0;
  const update = (result) => {
    if (garden.update({ ...result, now })) blooms += 1;
  };
  update(QUIET);
  return {
    garden,
    update,
    pass(ms, result = QUIET) {
      for (const end = now + ms; now < end;) {
        now += STEP_MS;
        update(result);
      }
    },
    skip(ms) {
      now += ms;
    },
    blooms: () => blooms,
  };
}

/** Checks that exactly `ms` of quiet time is still needed for the bloom. */
function assertRemaining({ garden, pass, blooms }, ms) {
  pass(ms - STEP_MS);
  assert.equal(blooms(), 0, 'bloomed too early');
  pass(STEP_MS);
  assert.equal(blooms(), 1, 'did not bloom in time');
  assert.equal(garden.state().stage, 'bloom');
}

test('a flower blooms after 5 minutes of quiet', () => {
  assert.equal(BLOOM_MS, 300000);
  assertRemaining(setUp(), BLOOM_MS);
});

test('the plant goes through every stage in order', () => {
  const { garden, pass } = setUp();
  const stages = [garden.state().stage];
  while (garden.state().growing) {
    pass(STEP_MS);
    if (garden.state().stage !== stages.at(-1)) stages.push(garden.state().stage);
  }
  assert.deepEqual(stages, ['seed', 'sprout', 'leaves', 'bud', 'bloom']);
});

test('nothing grows without a round', () => {
  const { garden, pass } = setUp({ round: false });
  pass(BLOOM_MS * 2);
  assert.deepEqual(garden.state(), {
    flowers: 0, full: false, growing: false, stage: null, drooping: false,
  });
});

test('talking just under the limit counts as much as silence', () => {
  for (const level of [0, 60]) {
    const alert = createAlert();
    const garden = createGarden();
    garden.startRound();
    let now = 0;
    while (garden.state().growing) {
      now += STEP_MS;
      garden.update({ ...alert.update({ level, limit: 60, now, soundPlaying: false }), now });
    }
    assert.equal(now, BLOOM_MS + STEP_MS, `level ${level}`);
  }
});

test('growth pauses while it is too loud, without losing progress', () => {
  const setup = setUp();
  setup.pass(BLOOM_MS / 2);
  const { stage } = setup.garden.state();
  setup.pass(BLOOM_MS, LOUD);
  assert.equal(setup.garden.state().stage, stage);
  assert.equal(setup.garden.state().drooping, false);
  // The step from loud to quiet doesn't count.
  setup.pass(STEP_MS);
  assertRemaining(setup, BLOOM_MS / 2);
});

test('an alert makes the plant droop until it is quiet again', () => {
  const setup = setUp();
  const { garden, pass, update } = setup;
  pass(BLOOM_MS / 2);
  const { stage } = garden.state();
  update({ ...LOUD, alert: true });
  assert.equal(garden.state().drooping, true);
  pass(1500, { ...LOUD, ignored: true });
  pass(1000, LOUD);
  assert.equal(garden.state().drooping, true);
  pass(STEP_MS);
  assert.equal(garden.state().drooping, false);
  assert.equal(garden.state().stage, stage);
  assertRemaining(setup, BLOOM_MS / 2);
});

test('an alert without a round changes nothing', () => {
  const { garden, update } = setUp({ round: false });
  update({ ...LOUD, alert: true });
  assert.equal(garden.state().drooping, false);
});

test('time while the microphone is ignored does not count', () => {
  const setup = setUp();
  setup.pass(BLOOM_MS / 2);
  setup.pass(BLOOM_MS, IGNORED);
  setup.pass(STEP_MS);
  assertRemaining(setup, BLOOM_MS / 2);
});

test('stopping pauses the round and starting again continues it', () => {
  const setup = setUp();
  setup.pass(BLOOM_MS / 2);
  setup.garden.pause();
  // Shorter than the longest allowed gap, so only pausing excludes it.
  setup.skip(MAX_GAP_MS / 2);
  setup.update(QUIET);
  assert.equal(setup.garden.state().growing, true);
  assertRemaining(setup, BLOOM_MS / 2);
});

test('stopping during a droop lets the plant recover', () => {
  const { garden, update } = setUp();
  update({ ...LOUD, alert: true });
  garden.pause();
  assert.equal(garden.state().drooping, false);
});

test('a long gap between updates does not count', () => {
  const setup = setUp();
  setup.pass(BLOOM_MS / 2);
  setup.skip(BLOOM_MS);
  setup.update(QUIET);
  assertRemaining(setup, BLOOM_MS / 2);
});

test('a bloom ends the round, and the next one needs a new start', () => {
  const { garden, pass, blooms } = setUp();
  pass(BLOOM_MS * 3);
  assert.equal(blooms(), 1);
  assert.equal(garden.state().flowers, 1);
  assert.equal(garden.state().growing, false);

  garden.startRound();
  assert.equal(garden.state().stage, 'seed');
  pass(BLOOM_MS + STEP_MS);
  assert.equal(garden.state().flowers, 2);
});

test('starting a round again does not restart a growing plant', () => {
  const setup = setUp();
  setup.pass(BLOOM_MS / 2);
  setup.garden.startRound();
  assertRemaining(setup, BLOOM_MS / 2);
});

test('a full garden takes no more flowers until it is cleared', () => {
  const { garden, pass } = setUp({ flowers: GARDEN_SIZE - 1 });
  garden.clear();
  assert.equal(garden.state().flowers, GARDEN_SIZE - 1, 'only a full garden is cleared');
  pass(BLOOM_MS);
  assert.equal(garden.state().full, true);

  garden.startRound();
  assert.equal(garden.state().growing, false);

  garden.clear();
  assert.deepEqual(garden.state(), {
    flowers: 0, full: false, growing: false, stage: null, drooping: false,
  });
  garden.startRound();
  assert.equal(garden.state().growing, true);
});
