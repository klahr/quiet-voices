export const DEFAULT_NAME = 'Default sound';
// A decoded file takes about ten times more memory or more, and a phone closes
// pages that use too much.
export const MAX_MEGABYTES = 10;

/**
 * Decides which alert sound is used: the default or the parent's own file.
 *
 * `decode` turns an ArrayBuffer into a playable sound, or rejects.
 * `store` has `loadSound`, `saveSound` and `deleteSound`.
 * `useSound` gets the sound to play from now on, or null for the default.
 *
 * Each function returns what to show: the `name` of the sound in use, whether
 * the parent `canReset` to the default, and a `message` (empty if all is well).
 * Wait for one to finish before calling the next.
 */
export function createSoundChoice({ decode, store, useSound }) {
  let name = DEFAULT_NAME;
  let canReset = false;

  const result = (message = '') => ({ name, canReset, message });

  /** Goes back to the sound from last time, if there is one. */
  async function restore() {
    try {
      const saved = await store.loadSound();
      if (!saved) return result();
      // Also if it can't be decoded, so that the parent can get rid of it.
      canReset = true;
      useSound(await decode(saved.data));
      name = saved.name;
      return result();
    } catch {
      return result('Couldn\'t load a saved sound, so the default sound is used.');
    }
  }

  /** Uses a File from the phone, and saves it for next time. */
  async function choose(file) {
    if (file.size > MAX_MEGABYTES * 1024 * 1024) {
      return result(`"${file.name}" is too big. Choose a sound file of at most ${MAX_MEGABYTES} MB.`);
    }

    let data;
    try {
      data = await file.arrayBuffer();
    } catch {
      return result(`"${file.name}" couldn't be read. Try again, or choose another file.`);
    }

    try {
      // A copy, because decoding empties the ArrayBuffer it gets.
      useSound(await decode(data.slice(0)));
    } catch {
      return result(`"${file.name}" can't be played as a sound. Choose another file, such as an MP3.`);
    }
    name = file.name;
    canReset = true;

    try {
      await store.saveSound({ name, data });
    } catch {
      return result('This sound works for now, but it couldn\'t be saved, so it won\'t be remembered next time.');
    }
    return result();
  }

  /** Goes back to the default sound and forgets the saved one. */
  async function reset() {
    useSound(null);
    name = DEFAULT_NAME;
    try {
      await store.deleteSound();
    } catch {
      return result('The default sound is used for now, but your saved sound couldn\'t be removed, so it may come back next time.');
    }
    canReset = false;
    return result();
  }

  return { restore, choose, reset };
}
