import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LIMIT, loadLimit, saveLimit } from './settings.js';

const storageWith = (value) => () => ({ getItem: () => value });
const blockedStorage = () => {
  throw new Error('blocked');
};

test('a saved limit is restored', () => {
  const items = new Map();
  const getStorage = () => ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
  for (const limit of [0, 42, 100]) {
    saveLimit(limit, getStorage);
    assert.equal(loadLimit(getStorage), limit);
  }
});

test('a missing or invalid limit gives the default', () => {
  for (const value of [null, '', ' ', 'loud', 'NaN', '-1', '101', '4.5', '1e1']) {
    assert.equal(loadLimit(storageWith(value)), DEFAULT_LIMIT, `for ${JSON.stringify(value)}`);
  }
});

test('unavailable storage gives the default and does not throw', () => {
  assert.equal(loadLimit(blockedStorage), DEFAULT_LIMIT);
  saveLimit(50, blockedStorage);
});
