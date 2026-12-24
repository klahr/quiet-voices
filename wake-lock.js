/**
 * Keeps the screen on between `start()` and `stop()`, also after the page has
 * been in the background, where the browser releases the lock.
 *
 * `wakeLock` is the browser's `navigator.wakeLock`, undefined if unsupported.
 * `onChange` gets false when the screen can't be kept on, and true when it can
 * or no longer needs to be.
 */
export function createWakeLock({ wakeLock, document, onChange }) {
  let wanted = false;
  let lock = null;
  let requesting = false;
  // Whether to try once more if the current request fails.
  let retry = false;

  async function request() {
    if (!wanted || lock || document.visibilityState !== 'visible') return;
    if (!wakeLock) {
      onChange(false);
      return;
    }
    if (requesting) {
      retry = true;
      return;
    }

    requesting = true;
    retry = false;
    let granted = null;
    try {
      granted = await wakeLock.request('screen');
    } catch {
      // Refused, for example to save battery. Handled below.
    }
    requesting = false;

    if (granted && !wanted) {
      // Stop was pressed while the browser was deciding.
      release(granted);
    } else if (granted && !granted.released) {
      lock = granted;
      granted.addEventListener('release', () => {
        if (lock !== granted) return;
        lock = null;
        // Does nothing while the page is hidden.
        request();
      });
      onChange(true);
    } else if (retry) {
      request();
    } else if (wanted && document.visibilityState === 'visible') {
      onChange(false);
    }
  }

  /** Call this directly from a tap, which some browsers require. */
  function start() {
    wanted = true;
    request();
  }

  function stop() {
    wanted = false;
    const held = lock;
    lock = null;
    if (held) release(held);
    onChange(true);
  }

  document.addEventListener('visibilitychange', request);

  return { start, stop };
}

function release(lock) {
  lock.release().catch(() => {});
}
