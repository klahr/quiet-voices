import { smoothLevel } from './meter.js';
import { samplesToLevel } from './level.js';

// How long the browser gets to deliver sound once the microphone is allowed.
const READY_TIMEOUT_MS = 3000;

/**
 * Asks for the microphone and reports its level until it is stopped.
 *
 * Call this directly from a tap: iPhone Safari only lets an AudioContext run
 * if it is created and resumed during a user gesture.
 *
 * `onLevel` gets the smoothed level (0-100) on every animation frame.
 * `onInterrupted` is called once if listening ends without `stop()`.
 * Returns the `stop` function. Rejects if listening can't start.
 */
export async function startMicrophone({ onLevel, onInterrupted }) {
  const context = new AudioContext();
  const listeners = new AbortController();
  let stream;
  let frame;

  function stop() {
    // First, so that the changes below don't count as interruptions.
    listeners.abort();
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((track) => track.stop());
    context.close().catch(() => {});
  }

  try {
    // Not awaited here: the microphone request must also be part of the tap.
    // A failure shows up in waitUntilReady.
    context.resume().catch(() => {});

    // Plain values are preferences, so browsers without support still work.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
    });
    const [track] = stream.getAudioTracks();
    await waitUntilReady(context, track);

    const interrupted = () => {
      stop();
      onInterrupted();
    };
    const { signal } = listeners;
    track.addEventListener('ended', interrupted, { signal });
    track.addEventListener('mute', interrupted, { signal });
    // Covers "suspended" and Safari's "interrupted", such as a phone call.
    context.addEventListener('statechange', () => {
      if (context.state !== 'running') interrupted();
    }, { signal });

    // The analyser is deliberately not connected to the speakers.
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let level = 0;
    let previousTime = performance.now();

    const measure = (time) => {
      analyser.getFloatTimeDomainData(samples);
      level = smoothLevel(level, samplesToLevel(samples), time - previousTime);
      previousTime = time;
      frame = requestAnimationFrame(measure);
      onLevel(level);
    };
    frame = requestAnimationFrame(measure);
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}

// The context or the track can briefly be paused while the phone turns the
// microphone on, so give them a moment before treating that as a failure.
async function waitUntilReady(context, track) {
  const deadline = performance.now() + READY_TIMEOUT_MS;
  context.resume().catch(() => {});
  while (context.state !== 'running' || track.muted) {
    if (track.readyState === 'ended' || performance.now() > deadline) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (context.state !== 'running' || track.muted || track.readyState === 'ended') {
    throw new Error('The microphone did not deliver any sound.');
  }
}
