// How much quiet time the bear needs to be rested.
export const ROUND_MS = 5 * 60 * 1000;
// How many honey jars fill the shelf.
export const SHELF_SIZE = 5;
// Levels normally arrive many times a second. A longer gap means that the page
// was paused, so nobody knows whether it was quiet.
export const MAX_GAP_MS = 1000;

/**
 * The game: a bear sleeps while voices stay under the limit, until it is
 * rested and earns a jar of honey. Only being too loud disturbs it, so talking
 * normally is as good as silence. `jars` is how many it already has.
 */
export function createBear(jars = 0) {
  let inRound = false;
  // 'asleep', 'stirring' or 'awake' during a round. Stays 'rested' after it,
  // until the next one. Null before the first.
  let pose = null;
  let quietMs = 0;
  // The time of the previous update, or null if that wasn't quiet time.
  let lastQuiet = null;

  /** Puts the bear to bed, unless it already is or the shelf is full. */
  function startRound() {
    if (inRound || jars >= SHELF_SIZE) return;
    inRound = true;
    pose = 'asleep';
    quietMs = 0;
    lastQuiet = null;
  }

  /**
   * Call this for every measured level, with the result of the alert's
   * `update` and the time in milliseconds. Returns true when the bear is
   * rested, which earns a jar and ends the round.
   */
  function update({ now, tooLoud, alert, ignored }) {
    if (!inRound) return false;

    if (tooLoud || ignored) {
      if (alert) pose = 'awake';
      else if (tooLoud && pose === 'asleep') pose = 'stirring';
      lastQuiet = null;
      return false;
    }

    pose = 'asleep';
    const elapsed = lastQuiet === null ? 0 : now - lastQuiet;
    lastQuiet = now;
    if (elapsed > 0 && elapsed <= MAX_GAP_MS) quietMs += elapsed;
    if (quietMs < ROUND_MS) return false;

    inRound = false;
    pose = 'rested';
    jars += 1;
    return true;
  }

  /** Call this when listening stops. The next update continues the round. */
  function pause() {
    if (!inRound) return;
    lastQuiet = null;
    pose = 'asleep';
  }

  /** Empties a full shelf, so that a new one can begin. */
  function clear() {
    if (jars < SHELF_SIZE) return;
    jars = 0;
    pose = null;
  }

  /**
   * What to show. `pose` is null when there is no bear. `morning` goes from 0
   * at night to 1 in small steps, so that the picture isn't redrawn all the time.
   */
  function state() {
    const morning = Math.floor((quietMs / ROUND_MS) * 100) / 100;
    return { jars, full: jars >= SHELF_SIZE, inRound, pose, morning: Math.min(1, morning) };
  }

  return { startRound, update, pause, clear, state };
}
