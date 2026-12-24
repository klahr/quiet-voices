import test from 'node:test';
import assert from 'node:assert/strict';
import { createKidsView } from './kids-view.js';

const settle = () => new Promise((resolve) => setImmediate(resolve));

// A browser where `fullscreen` is 'supported', 'missing', 'refused' or 'slow',
// which waits for `grant`.
function setUp({ fullscreen = 'supported', onOpen = () => {} } = {}) {
  const document = new EventTarget();
  const element = {};
  const changes = [];
  const browser = { starting: false, requests: 0, fullscreen };
  const change = (value) => {
    document.fullscreenElement = value;
    document.dispatchEvent(new Event('fullscreenchange'));
  };
  document.fullscreenElement = null;
  document.exitFullscreen = async () => change(null);
  if (fullscreen !== 'missing') {
    element.requestFullscreen = async () => {
      browser.requests += 1;
      if (browser.fullscreen === 'refused') throw new TypeError('Refused');
      if (browser.fullscreen === 'supported') change(element);
    };
  }
  const view = createKidsView({
    document,
    element,
    isStarting: () => browser.starting,
    onChange: (open) => {
      changes.push(open);
      if (open) onOpen(view);
    },
  });
  return Object.assign(browser, {
    view,
    document,
    changes,
    grant: () => change(element),
    endFullscreen: () => change(null),
    tap: () => document.dispatchEvent(new Event('click')),
    press: (key) => document.dispatchEvent(Object.assign(new Event('keydown'), { key })),
  });
}

test('opens in fullscreen, and leaves both together', async () => {
  const { view, document, changes } = setUp();
  view.enter();
  await settle();
  assert.ok(document.fullscreenElement);
  view.leave();
  await settle();
  assert.equal(document.fullscreenElement, null);
  assert.deepEqual(changes, [true, false]);
});

for (const fullscreen of ['missing', 'refused']) {
  test(`works when fullscreen is ${fullscreen}, also with Esc`, async () => {
    const { view, changes, press } = setUp({ fullscreen });
    view.enter();
    await settle();
    assert.deepEqual(changes, [true]);
    press('a');
    assert.deepEqual(changes, [true]);
    press('Escape');
    assert.deepEqual(changes, [true, false]);
    view.enter();
    assert.deepEqual(changes, [true, false, true]);
  });
}

test('closes when fullscreen is ended another way', async () => {
  const { view, changes, endFullscreen } = setUp();
  view.enter();
  await settle();
  endFullscreen();
  assert.deepEqual(changes, [true, false]);
});

test('stays open when the microphone question ends fullscreen, and fills the screen at the next tap', async () => {
  const browser = setUp();
  browser.starting = true;
  browser.view.enter();
  await settle();
  browser.endFullscreen();
  assert.deepEqual(browser.changes, [true]);

  browser.starting = false;
  browser.tap();
  await settle();
  assert.ok(browser.document.fullscreenElement);
  browser.tap();
  assert.equal(browser.requests, 2);
  browser.endFullscreen();
  assert.deepEqual(browser.changes, [true, false]);
});

test('fills the screen at the next tap when the browser first refuses', async () => {
  const browser = setUp({ fullscreen: 'refused' });
  browser.view.enter();
  await settle();
  browser.tap();
  await settle();
  assert.equal(browser.requests, 2);

  browser.fullscreen = 'supported';
  browser.tap();
  await settle();
  assert.ok(browser.document.fullscreenElement);
  browser.tap();
  assert.equal(browser.requests, 3);
  assert.deepEqual(browser.changes, [true]);
});

test('fills the screen once the microphone question is answered', async () => {
  const browser = setUp({ fullscreen: 'refused' });
  browser.view.enter();
  await settle();
  browser.fullscreen = 'supported';
  browser.view.retryFullscreen();
  await settle();
  assert.ok(browser.document.fullscreenElement);
  browser.view.retryFullscreen();
  assert.equal(browser.requests, 2);
});

test('does not try again when the browser refuses after closing', async () => {
  const browser = setUp({ fullscreen: 'refused' });
  browser.view.enter();
  browser.view.leave();
  await settle();
  browser.tap();
  browser.view.retryFullscreen();
  assert.equal(browser.requests, 1);
});

test('does not fill the screen after closing', async () => {
  const browser = setUp();
  browser.starting = true;
  browser.view.enter();
  await settle();
  browser.endFullscreen();
  browser.view.leave();
  browser.tap();
  assert.equal(browser.requests, 1);
});

test('ends fullscreen that is granted after the view closed', async () => {
  const { view, document, changes, grant } = setUp({ fullscreen: 'slow' });
  view.enter();
  view.leave();
  grant();
  await settle();
  assert.equal(document.fullscreenElement, null);
  assert.deepEqual(changes, [true, false]);
});

test('does not ask for fullscreen when listening fails at once', () => {
  const browser = setUp({ onOpen: (view) => view.leave() });
  browser.view.enter();
  assert.equal(browser.requests, 0);
  assert.deepEqual(browser.changes, [true, false]);
});

test('ignores leaving and Esc when it is not open', () => {
  const { view, changes, press } = setUp();
  view.leave();
  press('Escape');
  assert.deepEqual(changes, []);
});
