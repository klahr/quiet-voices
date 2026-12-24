import { createAlert } from './alert.js';
import { createAuto, effectiveLimit } from './auto.js';
import { createBear } from './bear.js';
import { showBear } from './bear-view.js';
import { createKidsView } from './kids-view.js';
import { INTERRUPTED_MESSAGE, SCREEN_NOTE, startErrorMessage, unsupportedMessage } from './messages.js';
import { startMicrophone } from './microphone.js';
import { createPlayer, setListeningSession } from './player.js';
import { loadJars, loadLimit, removeOldFlowers, saveJars, saveLimit } from './settings.js';
import { setUpSoundPicker } from './sound-picker.js';
import { createWakeLock } from './wake-lock.js';

const startButton = document.getElementById('start');
const testSoundButton = document.getElementById('test-sound');
const statusText = document.getElementById('status');
const screenNote = document.getElementById('screen-note');
const meter = document.getElementById('meter');
const levelNumber = document.getElementById('level-number');
const limitSlider = document.getElementById('limit');
const limitNumber = document.getElementById('limit-number');
const autoSwitch = document.getElementById('auto');
const bedtimeButton = document.getElementById('bedtime');
const startOverButton = document.getElementById('start-over');
const clearDialog = document.getElementById('clear-shelf');
const kidsViewButton = document.getElementById('kids-view');
const leaveKidsViewButton = document.getElementById('leave-kids-view');

// Stops the microphone. Null when not listening.
let stopMicrophone = null;

const alert = createAlert();
const auto = createAuto();
// How much Auto lowers the limit right now. Always 0 in manual mode.
let extra = 0;
const bear = createBear(loadJars());
const player = createPlayer();
let soundPlaying = false;

const screenLock = createWakeLock({
  wakeLock: navigator.wakeLock,
  document,
  onChange: (ok) => {
    screenNote.textContent = ok ? '' : SCREEN_NOTE;
  },
});

const kidsView = createKidsView({
  document,
  element: document.documentElement,
  isStarting: () => startButton.disabled,
  onChange: showKidsView,
});

function showLevel(level) {
  const rounded = Math.round(level);
  meter.style.setProperty('--level', level);
  meter.setAttribute('aria-valuenow', rounded);
  levelNumber.textContent = rounded;
}

function currentLimit() {
  return effectiveLimit(Number(limitSlider.value), extra);
}

// The line on the meter shows the limit in use, which Auto can lower.
function showLimit() {
  meter.style.setProperty('--limit', currentLimit());
  limitNumber.textContent = limitSlider.value;
}

function setExtra(value) {
  if (extra === value) return;
  extra = value;
  showLimit();
}

// Colors the page and says the same in words. `state` is 'idle' (not
// listening), 'quiet' or 'loud'.
function showState(state, message) {
  // Only changes are written, so that screen readers don't repeat them.
  if (statusText.textContent === message) return;
  document.documentElement.dataset.state = state;
  statusText.textContent = message;
}

async function playSound() {
  if (soundPlaying) return;
  soundPlaying = true;
  testSoundButton.textContent = 'Stop sound';
  try {
    await player.play();
  } finally {
    soundPlaying = false;
    testSoundButton.textContent = 'Test sound';
  }
}

function handleLevel(level, readBands) {
  showLevel(level);
  const now = performance.now();
  setExtra(auto.update({ readBands, now, soundPlaying }));
  const result = alert.update({
    level,
    limit: currentLimit(),
    now,
    soundPlaying,
  });
  if (result.tooLoud) {
    showState('loud', 'Too loud!');
  } else {
    showState('quiet', 'Nice and quiet');
  }
  if (result.alert) playSound();
  // True for a lost jar as well as for a new one.
  if (bear.update({ ...result, now })) saveJars(bear.state().jars);
  showBear(bear.state());
}

function showStopped(message) {
  stopMicrophone = null;
  alert.reset();
  auto.reset();
  setExtra(0);
  bear.pause();
  showBear(bear.state());
  player.stop();
  screenLock.stop();
  setListeningSession(false);
  startButton.textContent = 'Start';
  showState('idle', message);
  showLevel(0);
  // The message is on the normal page.
  kidsView.leave();
}

async function start() {
  const unsupported = unsupportedMessage(window);
  if (unsupported) {
    showStopped(unsupported);
    return;
  }

  startButton.disabled = true;
  showState('idle', 'Starting. Allow the microphone if the browser asks.');
  try {
    // Before the microphone, while this is still part of the tap.
    setListeningSession(true);
    // The microphone would be ignored until a sound being tested ends.
    player.stopSound();
    player.enable();
    screenLock.start();
    alert.reset();
    auto.reset();
    stopMicrophone = await startMicrophone({
      onLevel: handleLevel,
      onInterrupted: () => showStopped(INTERRUPTED_MESSAGE),
    });
    startButton.textContent = 'Stop';
    // The question about the microphone can have prevented it.
    kidsView.retryFullscreen();
  } catch (error) {
    showStopped(startErrorMessage(error));
  } finally {
    startButton.disabled = false;
  }
}

function startIfNeeded() {
  // The Start button is disabled while listening is already starting.
  if (!stopMicrophone && !startButton.disabled) start();
}

// kids-view.css does the rest.
function showKidsView(open) {
  document.documentElement.dataset.view = open ? 'kids' : 'normal';
  window.scrollTo(0, 0);
  // The button that was used is no longer displayed.
  (open ? leaveKidsViewButton : kidsViewButton).focus({ preventScroll: true });
  if (open) startIfNeeded();
}

startButton.addEventListener('click', () => {
  if (stopMicrophone) {
    stopMicrophone();
    showStopped('Stopped. Tap Start to listen again.');
  } else {
    start();
  }
});

testSoundButton.addEventListener('click', () => {
  // A sound file can be long, so a second tap stops it.
  if (soundPlaying) {
    player.stopSound();
    return;
  }
  player.enable();
  playSound();
});

bedtimeButton.addEventListener('click', () => {
  bear.startGame();
  showBear(bear.state());
  // The button can be below the edge of the screen, and the bear is at the top.
  window.scrollTo(0, 0);
  startIfNeeded();
});

kidsViewButton.addEventListener('click', kidsView.enter);
leaveKidsViewButton.addEventListener('click', kidsView.leave);

// Not `confirm`, which would stop the page from listening while it is open.
startOverButton.addEventListener('click', () => {
  clearDialog.returnValue = '';
  clearDialog.showModal();
});

clearDialog.addEventListener('close', () => {
  if (clearDialog.returnValue !== 'clear') return;
  bear.clear();
  saveJars(bear.state().jars);
  showBear(bear.state());
});

limitSlider.addEventListener('input', () => {
  showLimit();
  saveLimit(limitSlider.value);
});

autoSwitch.addEventListener('change', () => {
  auto.setOn(autoSwitch.checked);
  setExtra(0);
});

removeOldFlowers();
limitSlider.value = loadLimit();
showLimit();
showBear(bear.state());
setListeningSession(false);
showState('idle', 'Tap Start to listen.');
startButton.disabled = false;
testSoundButton.disabled = !window.AudioContext;
setUpSoundPicker(player.setSound);
