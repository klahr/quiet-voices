/**
 * Decides when the kids' view is open, and fills the screen with it where the
 * browser allows that. The view works the same without browser fullscreen.
 *
 * `document` is the browser's, and `element` is what goes fullscreen.
 * `isStarting` tells whether listening is starting, when the browser's question
 * about the microphone can end fullscreen by itself.
 * `onChange` gets true when the view opens and false when it closes.
 */
export function createKidsView({ document, element, isStarting, onChange }) {
  let open = false;
  // Whether the open view fills the screen.
  let filling = false;
  // Whether to try again to fill the screen, at the latest at the next tap,
  // which browsers can require.
  let refill = false;

  async function fill() {
    refill = false;
    try {
      await element.requestFullscreen?.({ navigationUI: 'hide' });
    } catch {
      // Refused, for example because of the question about the microphone. The
      // view fills the page until it works.
      if (open) refill = true;
    }
  }

  async function exitFullscreen() {
    try {
      await document.exitFullscreen();
    } catch {
      // It has already ended.
    }
  }

  /** Call this directly from a tap. */
  function enter() {
    if (open) return;
    open = true;
    // First, so that what it starts is also part of the tap.
    onChange(true);
    // Starting can fail at once, which closes the view again.
    if (open) fill();
  }

  /** Does nothing if the view isn't open. */
  function leave() {
    if (!open) return;
    open = false;
    filling = false;
    refill = false;
    if (document.fullscreenElement) exitFullscreen();
    onChange(false);
  }

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      // The browser can be slow to answer, so the view may have closed.
      if (open) filling = true;
      else exitFullscreen();
    } else if (filling) {
      filling = false;
      if (isStarting()) refill = true;
      else leave();
    }
  });

  // In fullscreen the browser handles Esc, which ends up above.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') leave();
  });

  /** Call this when the browser may allow fullscreen again. */
  function retryFullscreen() {
    if (refill) fill();
  }

  document.addEventListener('click', retryFullscreen);

  return { enter, leave, retryFullscreen };
}
