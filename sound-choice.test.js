import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NAME, MAX_MEGABYTES, createSoundChoice } from './sound-choice.js';

const bytes = (text) => new TextEncoder().encode(text).buffer;
const textOf = (data) => new TextDecoder().decode(data);
const file = (name, text) => new File([text], name);
const fail = async () => {
  throw new Error('failed');
};

// `used` is the sound in use. Like a browser, decoding empties its input.
function setUp({ saved, ...storeChanges } = {}) {
  const page = { saved, used: null };
  page.choice = createSoundChoice({
    decode: async (data) => {
      const text = textOf(structuredClone(data, { transfer: [data] }));
      if (!text.startsWith('audio')) throw new Error('not audio');
      return text;
    },
    store: {
      loadSound: async () => page.saved,
      saveSound: async (sound) => { page.saved = sound; },
      deleteSound: async () => { page.saved = undefined; },
      ...storeChanges,
    },
    useSound: (sound) => { page.used = sound; },
  });
  return page;
}

test('without a saved sound the default is used', async () => {
  const page = setUp();
  assert.deepEqual(await page.choice.restore(), { name: DEFAULT_NAME, canReset: false, message: '' });
  assert.equal(page.used, null);
});

test('a chosen sound is used, saved whole and restored', async () => {
  const page = setUp();
  const expected = { name: 'bell.mp3', canReset: true, message: '' };
  assert.deepEqual(await page.choice.choose(file('bell.mp3', 'audio 1')), expected);
  assert.equal(page.used, 'audio 1');
  assert.ok(page.saved.data instanceof ArrayBuffer);
  assert.equal(textOf(page.saved.data), 'audio 1');

  const nextVisit = setUp({ saved: page.saved });
  assert.deepEqual(await nextVisit.choice.restore(), expected);
  assert.equal(nextVisit.used, 'audio 1');
});

test('a file that is refused keeps the previous sound', async () => {
  const page = setUp();
  await page.choice.choose(file('bell.mp3', 'audio 1'));
  const unreadable = { name: 'cloud.mp3', size: 1, arrayBuffer: fail };
  const huge = { name: 'huge.wav', size: MAX_MEGABYTES * 1024 * 1024 + 1, arrayBuffer: fail };
  for (const [refused, message] of [
    [file('notes.txt', 'text'), /notes\.txt.*can't be played/],
    [unreadable, /cloud\.mp3.*couldn't be read/],
    [huge, /huge\.wav.*too big/],
  ]) {
    const result = await page.choice.choose(refused);
    assert.match(result.message, message);
    assert.equal(result.name, 'bell.mp3');
    assert.equal(page.used, 'audio 1');
    assert.equal(page.saved.name, 'bell.mp3');
  }
});

test('a sound that cannot be saved is used for this visit', async () => {
  const page = setUp({ saveSound: fail });
  const result = await page.choice.choose(file('bell.mp3', 'audio 1'));
  assert.equal(result.name, 'bell.mp3');
  assert.match(result.message, /won't be remembered/);
  assert.equal(page.used, 'audio 1');
});

test('a broken saved sound gives the default and can be removed', async () => {
  const page = setUp({ saved: { name: 'bell.mp3', data: bytes('broken') } });
  const result = await page.choice.restore();
  assert.equal(result.name, DEFAULT_NAME);
  assert.equal(result.canReset, true);
  assert.match(result.message, /default sound is used/);
  assert.equal(page.used, null);
  await page.choice.reset();
  assert.equal(page.saved, undefined);
});

test('unavailable storage gives the default', async () => {
  const page = setUp({ loadSound: fail });
  const result = await page.choice.restore();
  assert.equal(result.name, DEFAULT_NAME);
  assert.match(result.message, /default sound is used/);
});

test('going back to the default forgets the saved sound', async () => {
  const page = setUp();
  await page.choice.choose(file('bell.mp3', 'audio 1'));
  assert.deepEqual(await page.choice.reset(), { name: DEFAULT_NAME, canReset: false, message: '' });
  assert.equal(page.used, null);
  assert.equal(page.saved, undefined);
});

test('a saved sound that cannot be removed is explained', async () => {
  const page = setUp({ deleteSound: fail });
  await page.choice.choose(file('bell.mp3', 'audio 1'));
  const result = await page.choice.reset();
  assert.equal(result.name, DEFAULT_NAME);
  assert.equal(result.canReset, true);
  assert.match(result.message, /may come back/);
  assert.equal(page.used, null);
});
