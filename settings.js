import { SHELF_SIZE } from './bear.js';

export const DEFAULT_LIMIT = 60;

// Prefixed, because all of a user's GitHub Pages sites share one storage.
const LIMIT_KEY = 'quiet-voices.limit';
const JARS_KEY = 'quiet-voices.jars';
// From an earlier game. Nothing uses it any more.
const OLD_FLOWERS_KEY = 'quiet-voices.flowers';

// Storage is passed as a function, because just reading `localStorage` throws
// when the browser blocks it.
const browserStorage = () => localStorage;

/** Returns the saved limit (0-100), or the default if there is no valid one. */
export function loadLimit(getStorage = browserStorage) {
  try {
    const saved = getStorage().getItem(LIMIT_KEY);
    if (/^\d{1,3}$/.test(saved) && Number(saved) <= 100) return Number(saved);
  } catch {
    // Not available: use the default.
  }
  return DEFAULT_LIMIT;
}

/** Saves the limit for next time, if the browser allows it. */
export function saveLimit(limit, getStorage = browserStorage) {
  try {
    getStorage().setItem(LIMIT_KEY, String(limit));
  } catch {
    // Not available or full: the limit still works until the page is closed.
  }
}

/** Returns how many honey jars are saved, or 0 if that isn't valid. */
export function loadJars(getStorage = browserStorage) {
  try {
    const saved = getStorage().getItem(JARS_KEY);
    if (/^\d$/.test(saved) && Number(saved) <= SHELF_SIZE) return Number(saved);
  } catch {
    // Not available: begin with an empty shelf.
  }
  return 0;
}

/** Saves the number of honey jars, if the browser allows it. */
export function saveJars(jars, getStorage = browserStorage) {
  try {
    getStorage().setItem(JARS_KEY, String(jars));
  } catch {
    // Not available or full: the shelf still works until the page is closed.
  }
}

/** Removes what an earlier version saved, if the browser allows it. */
export function removeOldFlowers(getStorage = browserStorage) {
  try {
    getStorage().removeItem(OLD_FLOWERS_KEY);
  } catch {
    // Not available: nothing was saved either.
  }
}
