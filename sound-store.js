// Prefixed, because all of a user's GitHub Pages sites share one storage.
const DATABASE = 'quiet-voices.sounds';
const STORE = 'sounds';
const KEY = 'custom';
// Safari can leave a request without any answer, so don't wait forever.
const TIMEOUT_MS = 5000;

/**
 * Returns the saved sound as `{ name, data }`, or undefined if there is none.
 * Like the functions below, it rejects if the browser's storage doesn't work.
 */
export function loadSound() {
  return request('readonly', (store) => store.get(KEY));
}

/** Saves the sound file on this phone. `data` is an ArrayBuffer. */
export function saveSound({ name, data }) {
  // Not the File itself, because iPhone Safari may lose the content of those.
  return request('readwrite', (store) => store.put({ name, data }, KEY));
}

export function deleteSound() {
  return request('readwrite', (store) => store.delete(KEY));
}

function request(mode, run) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('The storage did not answer.')), TIMEOUT_MS);
    const fail = (error) => {
      clearTimeout(timeout);
      reject(error);
    };

    // Throws if the browser blocks storage, which also rejects the promise.
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onerror = () => fail(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      try {
        const transaction = database.transaction(STORE, mode);
        const result = run(transaction.objectStore(STORE));
        // Only now is it really saved: a full phone aborts after the request.
        transaction.oncomplete = () => {
          clearTimeout(timeout);
          resolve(result.result);
        };
        transaction.onabort = () => fail(transaction.error);
      } catch (error) {
        fail(error);
      } finally {
        // Takes effect when the transaction is done.
        database.close();
      }
    };
  });
}
