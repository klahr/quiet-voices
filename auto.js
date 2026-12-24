import { TAIL_MS } from './alert.js';

// Auto guesses whether a voice sounds far away, and if so lowers the limit a
// little. It is only a guess: one microphone can't measure distance. Both of
// these cues must agree, and neither depends on how loud the voice is:
// - Balance: distant voices lose more of their high frequencies.
// - Drop: echo in the room fills the gaps between syllables, so the level of a
//   distant voice drops more slowly when a syllable ends.
// The numbers are starting points, to be adjusted by trying it at home.

// The most that Auto lowers the limit, on the meter's scale of 0 to 100, where
// 10 is 6 dB. Higher reacts more to distant voices, but also gives more false
// alerts from quiet voices nearby.
export const MAX_EXTRA = 10;

// High minus low frequencies, in dB. At NEAR or above, the voice counts as
// near. At FAR or below, it counts fully as far.
export const NEAR_BALANCE_DB = -14;
export const FAR_BALANCE_DB = -20;

// How much the level drops within DROP_OVER_MS when a syllable ends, in dB. At
// NEAR or above, the voice counts as near. At FAR or below, it counts fully as
// far, except that it fades out again from VOICE to STEADY, where it is no
// voice but a steady noise, such as a fan.
export const DROP_OVER_MS = 60;
export const NEAR_DROP_DB = 12;
export const FAR_DROP_DB = 7;
export const VOICE_DROP_DB = 4;
export const STEADY_DROP_DB = 3;

// How far back the guess looks, and how much voice it needs in that time.
export const WINDOW_MS = 4000;
export const MIN_VOICE_MS = 800;
// Only sound this much above the quietest moment in the window can be a voice.
// Must be more than NEAR_DROP_DB, or background noise would hide quick drops.
export const VOICE_ABOVE_FLOOR_DB = 15;

// How slowly the extra sensitivity follows the guess.
export const RISE_MS = 3000;
export const FALL_MS = 2000;

// The two parts of the voice range that are compared, in Hz.
const LOW_BAND = [250, 1000];
const HIGH_BAND = [2000, 6000];
// The longest time one measurement counts for, so that nothing jumps after a
// pause, such as when the page was in the background.
const MAX_STEP_MS = 100;
// Anything weaker (-80 dB) counts as silence.
const MIN_POWER = 1e-8;

const toDb = (power) => 10 * Math.log10(Math.max(MIN_POWER, power));

/** Goes from 0 at `from` to 1 at `to`, which may also be the lower one. */
function ramp(value, from, to) {
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

/**
 * Sums the power in the low and the high band of a spectrum, given in dB per
 * bin from 0 Hz up to half the sample rate.
 */
export function voiceBands(spectrum, sampleRate) {
  const hzPerBin = sampleRate / 2 / spectrum.length;
  const sum = ([from, to]) => {
    const end = Math.min(spectrum.length - 1, Math.floor(to / hzPerBin));
    let power = 0;
    for (let i = Math.ceil(from / hzPerBin); i <= end; i++) power += 10 ** (spectrum[i] / 10);
    return power;
  };
  return { low: sum(LOW_BAND), high: sum(HIGH_BAND) };
}

/** The limit to use when Auto adds `extra` sensitivity. */
export function effectiveLimit(limit, extra) {
  return Math.max(0, limit - extra);
}

/**
 * How quickly the level drops when syllables end, in dB per DROP_OVER_MS. Only
 * looks at drops that start at `voiceDb` or above.
 */
function typicalDrop(frames, voiceDb) {
  const drops = [];
  let start = 0;
  for (const { time, db } of frames) {
    while (time - frames[start + 1]?.time >= DROP_OVER_MS) start++;
    const ms = time - frames[start].time;
    // Skips the first frames, and gaps such as the alert sound.
    if (ms < DROP_OVER_MS || ms > 2 * DROP_OVER_MS || frames[start].db < voiceDb) continue;
    drops.push(((frames[start].db - db) * DROP_OVER_MS) / ms);
  }
  if (drops.length === 0) return 0;
  // Most of the time the level rises or stays the same. The top tenth is where
  // syllables end.
  drops.sort((a, b) => a - b);
  return drops[Math.floor(0.9 * (drops.length - 1))];
}

/** Guesses how far away the voice in `frames` sounds, from 0 to 1. */
function guessFarness(frames) {
  let floorDb = Infinity;
  let floorLow = Infinity;
  for (const { db, low } of frames) {
    floorDb = Math.min(floorDb, db);
    floorLow = Math.min(floorLow, low);
  }

  const voiceDb = floorDb + VOICE_ABOVE_FLOOR_DB;
  const voice = frames.filter(({ db }) => db >= voiceDb);
  const sum = (value) => voice.reduce((total, frame) => total + value(frame), 0);
  if (sum(({ ms }) => ms) < MIN_VOICE_MS) return 0;

  // Background noise is only removed from the low band. Left in the high band,
  // it can make a voice seem nearer, but not farther away.
  const low = sum((frame) => frame.low - floorLow) / voice.length;
  const high = sum((frame) => frame.high) / voice.length;
  const balance = toDb(high) - toDb(low);
  const drop = typicalDrop(frames, voiceDb);

  return ramp(balance, NEAR_BALANCE_DB, FAR_BALANCE_DB)
    * ramp(drop, NEAR_DROP_DB, FAR_DROP_DB)
    * ramp(drop, STEADY_DROP_DB, VOICE_DROP_DB);
}

/**
 * Decides how much extra sensitivity to add, from 0 to MAX_EXTRA. Off at first.
 * All times are in milliseconds, from any clock that only goes forward.
 */
export function createAuto() {
  let on = false;
  let frames;
  let extra;
  let previousTime;
  let ignoreUntil;

  /** Forgets everything heard so far. Call it when listening starts or stops. */
  function reset() {
    frames = [];
    extra = 0;
    previousTime = null;
    ignoreUntil = -Infinity;
  }

  /** Turns Auto on or off, and starts over. */
  function setOn(value) {
    on = value;
    reset();
  }

  /**
   * Call this for every measured level. `readBands` returns the current
   * `voiceBands`, and is only called when they are needed. `soundPlaying` tells
   * whether the page itself is making a sound, which must not affect the guess.
   * Returns the extra sensitivity, always 0 when Auto is off.
   */
  function update({ readBands, now, soundPlaying }) {
    if (!on) return 0;

    const elapsedMs = previousTime === null ? 0 : Math.min(MAX_STEP_MS, now - previousTime);
    previousTime = now;
    // Keeps the last value until the sound and its echo are gone.
    if (soundPlaying) ignoreUntil = now + TAIL_MS;
    if (now < ignoreUntil) return extra;

    const { low, high } = readBands();
    frames.push({ time: now, ms: elapsedMs, low, high, db: toDb(low + high) });
    while (now - frames[0].time > WINDOW_MS) frames.shift();

    const target = MAX_EXTRA * guessFarness(frames);
    const timeConstant = target > extra ? RISE_MS : FALL_MS;
    extra += (target - extra) * (1 - Math.exp(-elapsedMs / timeConstant));
    return extra;
  }

  reset();
  return { reset, setOn, update };
}
