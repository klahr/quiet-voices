import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LIMIT, loadJars, loadLimit, removeOldFlowers, saveJars, saveLimit,
} from './settings.js';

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

test('saved jars are restored, separately from the limit', () => {
  const items = new Map();
  const getStorage = () => ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
  saveLimit(42, getStorage);
  for (const jars of [0, 3, 5]) {
    saveJars(jars, getStorage);
    assert.equal(loadJars(getStorage), jars);
  }
  assert.equal(loadLimit(getStorage), 42);
});

test('missing or invalid jars give an empty shelf', () => {
  for (const value of [null, '', ' ', 'honey', 'NaN', '-1', '6', '2.5', '05', '[1]']) {
    assert.equal(loadJars(storageWith(value)), 0, `for ${JSON.stringify(value)}`);
  }
});

test('unavailable storage gives an empty shelf and does not throw', () => {
  assert.equal(loadJars(blockedStorage), 0);
  saveJars(2, blockedStorage);
});

test('saved flowers from the earlier game are removed, not turned into jars', () => {
  const items = new Map([['quiet-voices.flowers', '3'], ['quiet-voices.limit', '42']]);
  const getStorage = () => ({
    getItem: (key) => items.get(key) ?? null,
    removeItem: (key) => items.delete(key),
  });
  assert.equal(loadJars(getStorage), 0);
  removeOldFlowers(getStorage);
  assert.deepEqual([...items.keys()], ['quiet-voices.limit']);
  removeOldFlowers(blockedStorage);
});
