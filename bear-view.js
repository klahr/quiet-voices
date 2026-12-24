import { SHELF_SIZE } from './bear.js';

const den = document.getElementById('den');
const shelf = document.getElementById('shelf');
const spots = shelf.querySelectorAll('.spot');
const bedtimeButton = document.getElementById('bedtime');
const startOverButton = document.getElementById('start-over');

const POSE_LABELS = {
  asleep: 'The bear is asleep in its den',
  stirring: 'The bear is stirring in its sleep',
  awake: 'The bear is awake and grumpy',
  rested: 'The bear is rested and happy, with a jar of honey',
};

let shown = null;

/** Draws the bear's `state()`. bear.css does the rest. */
export function showBear(state) {
  // Called for every measured level, but the picture rarely changes.
  const key = JSON.stringify(state);
  if (key === shown) return;
  shown = key;

  const { jars, full, inRound, pose, morning } = state;
  // 'full' shows the celebration, 'den' the bear in its den.
  document.documentElement.dataset.bear = full ? 'full' : pose ? 'den' : 'none';

  if (pose) {
    den.dataset.pose = pose;
    den.style.setProperty('--morning', morning);
    den.setAttribute('aria-label', POSE_LABELS[pose]);
  }

  spots.forEach((spot, index) => spot.classList.toggle('filled', index < jars));
  shelf.setAttribute('aria-label', full
    ? `The shelf is full, with ${SHELF_SIZE} honey jars and a happy bear`
    : `Shelf with ${jars} of ${SHELF_SIZE} honey jars`);

  bedtimeButton.hidden = inRound || full;
  startOverButton.hidden = !full;
}
