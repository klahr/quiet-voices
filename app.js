import { INTERRUPTED_MESSAGE, startErrorMessage, unsupportedMessage } from './messages.js';
import { startMicrophone } from './microphone.js';
import { loadLimit, saveLimit } from './settings.js';

const startButton = document.getElementById('start');
const statusText = document.getElementById('status');
const meter = document.getElementById('meter');
const levelNumber = document.getElementById('level-number');
const limitSlider = document.getElementById('limit');
const limitNumber = document.getElementById('limit-number');

// Stops the microphone. Null when not listening.
let stopMicrophone = null;

function showLevel(level) {
  const rounded = Math.round(level);
  meter.style.setProperty('--level', level);
  meter.setAttribute('aria-valuenow', rounded);
  levelNumber.textContent = rounded;
}

function showLimit() {
  meter.style.setProperty('--limit', limitSlider.value);
  limitNumber.textContent = limitSlider.value;
}

function showStopped(message) {
  stopMicrophone = null;
  startButton.textContent = 'Start';
  statusText.textContent = message;
  showLevel(0);
}

async function start() {
  const unsupported = unsupportedMessage(window);
  if (unsupported) {
    showStopped(unsupported);
    return;
  }

  startButton.disabled = true;
  statusText.textContent = 'Starting. Allow the microphone if the browser asks.';
  try {
    stopMicrophone = await startMicrophone({
      onLevel: showLevel,
      onInterrupted: () => showStopped(INTERRUPTED_MESSAGE),
    });
    startButton.textContent = 'Stop';
    statusText.textContent = 'Listening.';
  } catch (error) {
    showStopped(startErrorMessage(error));
  } finally {
    startButton.disabled = false;
  }
}

startButton.addEventListener('click', () => {
  if (stopMicrophone) {
    stopMicrophone();
    showStopped('Stopped. Tap Start to listen again.');
  } else {
    start();
  }
});

limitSlider.addEventListener('input', () => {
  showLimit();
  saveLimit(limitSlider.value);
});

limitSlider.value = loadLimit();
showLimit();
statusText.textContent = 'Tap Start to listen.';
startButton.disabled = false;
