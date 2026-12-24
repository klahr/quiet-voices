import test from 'node:test';
import assert from 'node:assert/strict';
import { createWakeLock } from './wake-lock.js';

const settle = () => new Promise((resolve) => setImmediate(resolve));

class FakeLock extends EventTarget {
  released = false;

  async release() {
    if (this.released) return;
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}

// A browser that waits for `grant` or `refuse` to answer each request.
function setUp({ supported = true } = {}) {
  const document = new EventTarget();
  document.visibilityState = 'visible';
  const pending = [];
  const locks = [];
  const changes = [];
  let requests = 0;
  const wakeLock = {
    request(type) {
      assert.equal(type, 'screen');
      requests += 1;
      return new Promise((resolve, reject) => pending.push({ resolve, reject }));
    },
  };
  const screen = createWakeLock({
    wakeLock: supported ? wakeLock : undefined,
    document,
    onChange: (ok) => changes.push(ok),
  });

  return {
    screen,
    requests: () => requests,
    held: () => locks.filter((lock) => !lock.released).length,
    lastChange: () => changes.at(-1),
    async grant() {
      const lock = new FakeLock();
      locks.push(lock);
      pending.shift().resolve(lock);
      await settle();
      return lock;
    },
    async refuse() {
      pending.shift().reject(new Error('NotAllowedError'));
      await settle();
    },
    async show(visible) {
      document.visibilityState = visible ? 'visible' : 'hidden';
      if (!visible) await Promise.all(locks.map((lock) => lock.release()));
      document.dispatchEvent(new Event('visibilitychange'));
      await settle();
    },
  };
}

test('requests a lock on start and releases it on stop', async () => {
  const t = setUp();
  assert.equal(t.requests(), 0);
  t.screen.start();
  await t.grant();
  assert.equal(t.held(), 1);
  assert.equal(t.lastChange(), true);
  t.screen.stop();
  await settle();
  assert.equal(t.held(), 0);
  assert.equal(t.requests(), 1);
});

test('requests again when the page is visible again', async () => {
  const t = setUp();
  t.screen.start();
  await t.grant();
  await t.show(false);
  assert.equal(t.held(), 0);
  assert.equal(t.requests(), 1);
  await t.show(true);
  await t.grant();
  assert.equal(t.held(), 1);
  assert.equal(t.requests(), 2);
});

test('does not request again after stop', async () => {
  const t = setUp();
  t.screen.start();
  await t.grant();
  await t.show(false);
  t.screen.stop();
  await t.show(true);
  assert.equal(t.requests(), 1);
});

test('releases a lock that is granted after stop', async () => {
  const t = setUp();
  t.screen.start();
  t.screen.stop();
  await t.grant();
  assert.equal(t.held(), 0);
});

test('holds one lock after stop and start during a request', async () => {
  const t = setUp();
  t.screen.start();
  t.screen.stop();
  t.screen.start();
  await t.grant();
  assert.equal(t.requests(), 1);
  assert.equal(t.held(), 1);
});

test('does not request twice when visible with a lock or a request', async () => {
  const t = setUp();
  t.screen.start();
  await t.show(true);
  await t.grant();
  await t.show(true);
  assert.equal(t.requests(), 1);
  assert.equal(t.held(), 1);
});

test('tries again if a request failed because the page was hidden', async () => {
  const t = setUp();
  t.screen.start();
  await t.show(false);
  await t.show(true);
  await t.refuse();
  assert.equal(t.requests(), 2);
  assert.equal(t.lastChange(), undefined);
  await t.grant();
  assert.equal(t.held(), 1);
});

test('requests again if the browser releases the lock while visible', async () => {
  const t = setUp();
  t.screen.start();
  const lock = await t.grant();
  await lock.release();
  assert.equal(t.requests(), 2);
  await t.refuse();
  assert.equal(t.lastChange(), false);
});

test('reports a refused request until stop', async () => {
  const t = setUp();
  t.screen.start();
  await t.refuse();
  assert.equal(t.lastChange(), false);
  assert.equal(t.requests(), 1);
  t.screen.stop();
  assert.equal(t.lastChange(), true);
});

test('a refusal after stop is not reported', async () => {
  const t = setUp();
  t.screen.start();
  t.screen.stop();
  await t.refuse();
  assert.equal(t.lastChange(), true);
});

test('reports a browser without support', () => {
  const t = setUp({ supported: false });
  t.screen.start();
  assert.equal(t.lastChange(), false);
  t.screen.stop();
  assert.equal(t.lastChange(), true);
});
