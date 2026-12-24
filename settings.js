import { GARDEN_SIZE } from './garden.js';

export const DEFAULT_LIMIT = 60;

// Prefixed, because all of a user's GitHub Pages sites share one storage.
const LIMIT_KEY = 'quiet-voices.limit';
const FLOWERS_KEY = 'quiet-voices.flowers';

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

/** Returns how many finished flowers are saved, or 0 if that isn't valid. */
export function loadFlowers(getStorage = browserStorage) {
  try {
    const saved = getStorage().getItem(FLOWERS_KEY);
    if (/^\d$/.test(saved) && Number(saved) <= GARDEN_SIZE) return Number(saved);
  } catch {
    // Not available: begin with an empty garden.
  }
  return 0;
}

/** Saves the number of finished flowers, if the browser allows it. */
export function saveFlowers(flowers, getStorage = browserStorage) {
  try {
    getStorage().setItem(FLOWERS_KEY, String(flowers));
  } catch {
    // Not available or full: the garden still works until the page is closed.
  }
}
