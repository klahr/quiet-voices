import { createSoundChoice } from './sound-choice.js';
import * as store from './sound-store.js';

/**
 * Connects the page's sound controls. `useSound` gets the AudioBuffer to play
 * from now on, or null for the default sound.
 */
export async function setUpSoundPicker(useSound) {
  // Without it no sound can be played, so the controls stay disabled.
  if (!window.OfflineAudioContext) return;

  const nameText = document.getElementById('sound-name');
  const messageText = document.getElementById('sound-message');
  const chooseButton = document.getElementById('choose-sound');
  const resetButton = document.getElementById('default-sound');
  const fileInput = document.getElementById('sound-file');
  const choice = createSoundChoice({ decode, store, useSound });

  // One change at a time, so that a slow one can't replace a later one.
  async function show(change) {
    chooseButton.disabled = true;
    resetButton.disabled = true;
    const { name, canReset, message } = await change;
    nameText.textContent = name;
    messageText.textContent = message;
    chooseButton.disabled = false;
    resetButton.disabled = !canReset;
  }

  chooseButton.addEventListener('click', () => fileInput.click());
  resetButton.addEventListener('click', () => show(choice.reset()));
  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files;
    if (!file) return;
    messageText.textContent = 'Loading the sound…';
    await show(choice.choose(file));
    // Otherwise choosing the same file again wouldn't be noticed.
    fileInput.value = '';
  });

  await show(choice.restore());
}

// An offline context can decode before the first tap.
async function decode(data) {
  const sound = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(data);
  if (!sound.length) throw new Error('The file has no sound.');
  return sound;
}
