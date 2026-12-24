// Rises quickly to react to voices, and falls slowly to stay readable.
const RISE_MS = 50;
const FALL_MS = 300;

/**
 * Moves the shown level toward the measured one. `elapsedMs` is the time since
 * the previous step, so the speed doesn't depend on the screen's frame rate.
 */
export function smoothLevel(previous, measured, elapsedMs) {
  const timeConstant = measured > previous ? RISE_MS : FALL_MS;
  const share = 1 - Math.exp(-Math.max(0, elapsedMs) / timeConstant);
  return previous + (measured - previous) * share;
}
