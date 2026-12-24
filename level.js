// The quietest level the scale shows, in decibels relative to full scale.
const MIN_DB = -60;

/**
 * Converts a block of microphone samples (floats from -1 to 1) to a relative
 * level from 0 (silence, or -60 dB and below) to 100 (full scale).
 */
export function samplesToLevel(samples) {
  let sumOfSquares = 0;
  for (const sample of samples) {
    sumOfSquares += sample * sample;
  }
  // Also covers an empty block, which would otherwise divide by zero.
  if (sumOfSquares === 0) return 0;

  const rms = Math.sqrt(sumOfSquares / samples.length);
  const db = 20 * Math.log10(rms);
  const level = (1 - db / MIN_DB) * 100;
  return Math.min(100, Math.max(0, level));
}
