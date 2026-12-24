// How much quiet time a night takes, and how long the happy bear is shown at
// the beginning of the next one.
export const NIGHT_MS = 5 * 60 * 1000;
export const RESTED_MS = 8000;
// How many honey jars fill the shelf.
export const SHELF_SIZE = 5;
// Levels normally arrive many times a second. A longer gap means that the page
// was paused, so nobody knows whether it was quiet.
export const MAX_GAP_MS = 1000;

/**
 * The game: a bear sleeps while voices stay under the limit. Every night it
 * isn't woken gives a jar of honey, and waking it takes one. Only being too
 * loud disturbs it, so talking normally is as good as silence. `jars` is how
 * many it already has.
 */
export function createBear(jars = 0) {
  let inGame = false;
  // 'asleep', 'stirring', 'awake' or, after a whole night, 'rested'. Null
  // before the first game.
  let pose = null;
  // Since the beginning of the night.
  let quietMs = 0;
  // The time of the previous update, or null if that wasn't quiet time.
  let lastQuiet = null;

  /** Puts the bear to bed, unless it already is or the shelf is full. */
  function startGame() {
    if (inGame || jars >= SHELF_SIZE) return;
    inGame = true;
    pose = 'asleep';
    quietMs = 0;
    lastQuiet = null;
  }

  /**
   * Call this for every measured level, with the result of the alert's
   * `update` and the time in milliseconds. Returns true when the number of
   * jars changes. The jar that fills the shelf ends the game.
   */
  function update({ now, tooLoud, alert, ignored }) {
    if (!inGame) return false;

    if (tooLoud || ignored) {
      lastQuiet = null;
      if (alert) return wake();
      if (tooLoud && pose === 'asleep') pose = 'stirring';
      return false;
    }

    const elapsed = lastQuiet === null ? 0 : now - lastQuiet;
    lastQuiet = now;
    if (elapsed > 0 && elapsed <= MAX_GAP_MS) quietMs += elapsed;
    if (pose !== 'rested' || quietMs >= RESTED_MS) pose = 'asleep';
    if (quietMs < NIGHT_MS) return false;

    pose = 'rested';
    quietMs = 0;
    jars += 1;
    inGame = jars < SHELF_SIZE;
    return true;
  }

  /** Returns whether it costs a jar, which only waking a sleeping bear does. */
  function wake() {
    const wasSleeping = pose === 'asleep' || pose === 'stirring';
    pose = 'awake';
    quietMs = 0;
    if (!wasSleeping || jars === 0) return false;
    jars -= 1;
    return true;
  }

  /** Call this when listening stops. The next update continues the game. */
  function pause() {
    if (!inGame) return;
    lastQuiet = null;
    if (pose !== 'rested') pose = 'asleep';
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
    const morning = pose === 'rested' ? 1 : Math.floor((quietMs / NIGHT_MS) * 100) / 100;
    return { jars, full: jars >= SHELF_SIZE, inGame, pose, morning };
  }

  return { startGame, update, pause, clear, state };
}
