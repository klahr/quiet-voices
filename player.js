import { chimeSamples } from './chime.js';

// How much longer than its length a sound may take before it is given up.
const SPARE_MS = 2000;

/**
 * Tells an iPhone what the page uses sound for, where the browser supports it.
 * Both types below are heard with the silent switch on, but only
 * 'play-and-record' allows the microphone, so set it before asking for that.
 */
export function setListeningSession(listening) {
  if (!navigator.audioSession) return;
  navigator.audioSession.type = listening ? 'play-and-record' : 'playback';
}

/** Plays the alert sound, one at a time. */
export function createPlayer() {
  let context = null;
  // Ends the sound that is playing. Null when there is none.
  let finish = null;
  // The parent's own sound. Null for the default.
  let customSound = null;

  /** Allows playback from now on. Call this directly from a tap. */
  function enable() {
    context ??= new AudioContext();
    context.resume().catch(() => {});
  }

  /** Sets the AudioBuffer to play from now on, or null for the default. */
  function setSound(sound) {
    stopSound();
    customSound = sound;
  }

  /** Plays the sound. The promise resolves when it ends, also if stopped. */
  function play() {
    // The phone may have paused playback since the tap.
    context.resume().catch(() => {});
    const source = context.createBufferSource();
    source.buffer = customSound ?? createChime(context);
    source.connect(context.destination);

    return new Promise((resolve) => {
      // If the phone blocks playback, 'ended' never comes. Without this, the
      // page would wait for it, and ignore the microphone, forever.
      const timeout = setTimeout(() => finish(), source.buffer.duration * 1000 + SPARE_MS);
      finish = () => {
        finish = null;
        clearTimeout(timeout);
        source.onended = null;
        source.stop();
        resolve();
      };
      source.onended = finish;
      source.start();
    });
  }

  /** Stops only the sound that is playing, if any. */
  function stopSound() {
    finish?.();
  }

  /** Stops any sound and playback, until `enable` is called again. */
  function stop() {
    stopSound();
    context?.close().catch(() => {});
    context = null;
  }

  return { enable, setSound, play, stopSound, stop };
}

function createChime(context) {
  const samples = chimeSamples(context.sampleRate);
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  return buffer;
}
