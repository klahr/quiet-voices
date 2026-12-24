export const INTERRUPTED_MESSAGE =
  'Listening stopped, because the microphone was interrupted. Tap Start to listen again.';

export const SCREEN_NOTE =
  'To keep the screen on, turn off auto-lock in the phone\'s settings.';

/**
 * Explains why this page can't use a microphone at all, or returns null if it
 * can. Takes the browser's `window`.
 */
export function unsupportedMessage({ isSecureContext, navigator, AudioContext }) {
  if (!isSecureContext) {
    return 'The microphone only works on a secure address. Open this page with an address that starts with https://.';
  }
  if (!navigator.mediaDevices?.getUserMedia || !AudioContext) {
    return 'This browser can\'t use the microphone here. Open this page in an up-to-date Safari or Chrome.';
  }
  return null;
}

/** Explains why listening couldn't start, and what to do about it. */
export function startErrorMessage(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'The microphone is blocked. Allow it for this page in the browser\'s site settings, and for the browser in the phone\'s settings. Then tap Start again, or reload the page if that doesn\'t help.';
    case 'NotFoundError':
      return 'No microphone was found. Connect one, then tap Start again.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The microphone couldn\'t be used. Another app may be using it: close that app, then tap Start again.';
    default:
      return 'The microphone couldn\'t be started. Tap Start to try again, or reload the page if that doesn\'t help.';
  }
}
