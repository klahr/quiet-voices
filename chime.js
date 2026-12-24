const DURATION_S = 1.8;
// Two falling notes (E6 and C6), high enough for a phone's small speaker.
const NOTES = [
  { start: 0, frequency: 1318.51 },
  { start: 0.35, frequency: 1046.5 },
];
// Softer overtones that fade sooner, like a bell.
const OVERTONES = [
  { multiple: 1, volume: 1, fadeS: 0.35 },
  { multiple: 2, volume: 0.3, fadeS: 0.2 },
  { multiple: 3, volume: 0.12, fadeS: 0.1 },
];
// Short ramps at both ends, to avoid clicks.
const ATTACK_S = 0.01;
const RELEASE_S = 0.1;
const PEAK = 0.9;

/** Returns the samples (-1 to 1) of the built-in alert sound. */
export function chimeSamples(sampleRate) {
  const samples = new Float32Array(Math.round(DURATION_S * sampleRate));
  for (const { start, frequency } of NOTES) {
    for (let i = Math.round(start * sampleRate); i < samples.length; i++) {
      const time = i / sampleRate - start;
      const ramp = Math.min(1, time / ATTACK_S, (samples.length - i) / sampleRate / RELEASE_S);
      for (const { multiple, volume, fadeS } of OVERTONES) {
        samples[i] += ramp * volume * Math.exp(-time / fadeS)
          * Math.sin(2 * Math.PI * frequency * multiple * time);
      }
    }
  }
  const highest = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  return samples.map((sample) => (sample / highest) * PEAK);
}
