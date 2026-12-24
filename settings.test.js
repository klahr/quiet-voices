import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LIMIT, loadFlowers, loadLimit, saveFlowers, saveLimit } from './settings.js';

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

test('saved flowers are restored, separately from the limit', () => {
  const items = new Map();
  const getStorage = () => ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
  saveLimit(42, getStorage);
  for (const flowers of [0, 3, 5]) {
    saveFlowers(flowers, getStorage);
    assert.equal(loadFlowers(getStorage), flowers);
  }
  assert.equal(loadLimit(getStorage), 42);
});

test('missing or invalid flowers give an empty garden', () => {
  for (const value of [null, '', ' ', 'rose', 'NaN', '-1', '6', '2.5', '05', '[1]']) {
    assert.equal(loadFlowers(storageWith(value)), 0, `for ${JSON.stringify(value)}`);
  }
});

test('unavailable storage gives an empty garden and does not throw', () => {
  assert.equal(loadFlowers(blockedStorage), 0);
  saveFlowers(2, blockedStorage);
});
