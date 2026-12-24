// How much quiet time a flower needs to bloom.
export const BLOOM_MS = 5 * 60 * 1000;
// How many flowers fill the garden.
export const GARDEN_SIZE = 5;
// Levels normally arrive many times a second. A longer gap means that the page
// was paused, so nobody knows whether it was quiet.
export const MAX_GAP_MS = 1000;

// The share of the quiet time at which each stage before the bloom begins.
const STAGES = [
  { stage: 'bud', from: 0.7 },
  { stage: 'leaves', from: 0.35 },
  { stage: 'sprout', from: 0.1 },
  { stage: 'seed', from: 0 },
];

/**
 * The game: a flower grows while voices stay under the limit. Only being too
 * loud pauses it, so talking normally is as good as silence. `flowers` is how
 * many finished flowers the garden already has.
 */
export function createGarden(flowers = 0) {
  let growing = false;
  // Stays 'bloom' after a round, until the next one. Null before the first.
  let stage = null;
  let drooping = false;
  let quietMs = 0;
  // The time of the previous update, or null if that wasn't quiet time.
  let lastQuiet = null;

  /** Plants a new seed, unless one is growing or the garden is full. */
  function startRound() {
    if (growing || flowers >= GARDEN_SIZE) return;
    growing = true;
    stage = 'seed';
    drooping = false;
    quietMs = 0;
    lastQuiet = null;
  }

  /**
   * Call this for every measured level, with the result of the alert's
   * `update` and the time in milliseconds. Returns true when a flower blooms,
   * which also ends the round.
   */
  function update({ now, tooLoud, alert, ignored }) {
    if (!growing) return false;

    if (alert) drooping = true;
    if (tooLoud || ignored) {
      lastQuiet = null;
      return false;
    }

    drooping = false;
    const elapsed = lastQuiet === null ? 0 : now - lastQuiet;
    lastQuiet = now;
    if (elapsed > 0 && elapsed <= MAX_GAP_MS) quietMs += elapsed;

    if (quietMs >= BLOOM_MS) {
      growing = false;
      stage = 'bloom';
      flowers += 1;
      return true;
    }
    stage = STAGES.find(({ from }) => quietMs >= from * BLOOM_MS).stage;
    return false;
  }

  /** Call this when listening stops. The next update continues the round. */
  function pause() {
    lastQuiet = null;
    drooping = false;
  }

  /** Empties a full garden, so that a new one can begin. */
  function clear() {
    if (flowers < GARDEN_SIZE) return;
    flowers = 0;
    stage = null;
  }

  /** What to show. `stage` is null when there is no plant. */
  function state() {
    return { flowers, full: flowers >= GARDEN_SIZE, growing, stage, drooping };
  }

  return { startRound, update, pause, clear, state };
}
