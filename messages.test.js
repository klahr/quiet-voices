import test from 'node:test';
import assert from 'node:assert/strict';
import { startErrorMessage, unsupportedMessage } from './messages.js';

const supported = {
  isSecureContext: true,
  navigator: { mediaDevices: { getUserMedia() {} } },
  AudioContext: class {},
};

test('a supported browser gives no message', () => {
  assert.equal(unsupportedMessage(supported), null);
});

test('plain HTTP is explained as an address problem', () => {
  // Browsers leave out mediaDevices on insecure addresses.
  const message = unsupportedMessage({ ...supported, isSecureContext: false, navigator: {} });
  assert.match(message, /https:/);
});

test('a browser without microphone support is explained', () => {
  assert.match(unsupportedMessage({ ...supported, navigator: {} }), /browser/);
  assert.match(unsupportedMessage({ ...supported, AudioContext: undefined }), /browser/);
});

test('each kind of start error has its own message', () => {
  const messageFor = (name) => startErrorMessage({ name });
  assert.match(messageFor('NotAllowedError'), /blocked.*Allow/);
  assert.match(messageFor('NotFoundError'), /No microphone/);
  assert.match(messageFor('NotReadableError'), /Another app/);
  assert.match(messageFor('SomethingElse'), /couldn't be started/);
  assert.match(startErrorMessage(undefined), /couldn't be started/);
});
