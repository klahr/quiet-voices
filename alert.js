// How long it must stay too loud before the alert.
export const TRIGGER_MS = 1000;
// Speech dips below the limit between syllables. Shorter dips than this don't
// restart the count.
export const DIP_MS = 300;
// Counted from the start of one alert to the start of the next.
export const WAIT_MS = 10000;
// How long the microphone is still ignored after a sound, for the echo in the
// room, the delay in the speaker and the meter's slow fall.
export const TAIL_MS = 500;
// How long it must be quiet before the page says so, to avoid flicker.
export const CALM_MS = 1000;

/**
 * Decides when to alert and whether the page shows that it is too loud. All
 * times are in milliseconds, from any clock that only goes forward.
 */
export function createAlert() {
  let loudSince;
  let lastLoud;
  let lastAlert;
  let ignoreUntil;
  let tooLoud;

  /** Forgets everything. Call it when listening starts or stops. */
  function reset() {
    loudSince = null;
    lastLoud = -Infinity;
    lastAlert = -Infinity;
    ignoreUntil = -Infinity;
    tooLoud = false;
  }

  /**
   * Call this for every measured level. `soundPlaying` tells whether the page
   * itself is making a sound, which the microphone would hear.
   * Returns `alert`, true when the alert sound should start now, `ignored`,
   * true while the microphone is ignored because of a sound, and `tooLoud`,
   * which stays unchanged during that time.
   */
  function update({ level, limit, now, soundPlaying }) {
    if (soundPlaying) ignoreUntil = now + TAIL_MS;
    if (now < ignoreUntil) {
      loudSince = null;
      return { alert: false, tooLoud, ignored: true };
    }

    if (level <= limit) {
      if (now - lastLoud >= CALM_MS) tooLoud = false;
      return { alert: false, tooLoud, ignored: false };
    }

    // Also restarts the count if no levels arrived for a while.
    if (loudSince === null || now - lastLoud > DIP_MS) loudSince = now;
    lastLoud = now;
    tooLoud = true;

    const alert = now - loudSince >= TRIGGER_MS && now - lastAlert >= WAIT_MS;
    if (alert) {
      lastAlert = now;
      loudSince = null;
    }
    return { alert, tooLoud, ignored: false };
  }

  reset();
  return { reset, update };
}
