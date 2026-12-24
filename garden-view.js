import { GARDEN_SIZE } from './garden.js';

const plant = document.getElementById('plant');
const garden = document.getElementById('garden');
const spots = garden.querySelectorAll('.spot');
const growButton = document.getElementById('grow');
const newGardenButton = document.getElementById('new-garden');

const STAGE_LABELS = {
  seed: 'A seed',
  sprout: 'A small sprout',
  leaves: 'A plant with leaves',
  bud: 'A plant with a flower bud',
  bloom: 'A flower in bloom',
};

let shown = null;

/** Draws the garden's `state()`. garden.css does the rest. */
export function showGarden(state) {
  // Called for every measured level, but the picture rarely changes.
  const key = JSON.stringify(state);
  if (key === shown) return;
  shown = key;

  const { flowers, full, growing, stage, drooping } = state;
  // 'full' shows the celebration, 'plant' the large plant.
  document.documentElement.dataset.garden = full ? 'full' : stage ? 'plant' : 'row';

  if (stage) {
    plant.dataset.stage = stage;
    // A finished flower keeps the color it gets in the row.
    plant.dataset.color = growing ? flowers : flowers - 1;
    plant.classList.toggle('drooping', drooping);
    plant.setAttribute('aria-label', STAGE_LABELS[stage] + (drooping ? ', drooping a little' : ''));
  }

  spots.forEach((spot, index) => spot.classList.toggle('filled', index < flowers));
  garden.setAttribute('aria-label', full
    ? `The garden is full, with ${GARDEN_SIZE} flowers under a rainbow`
    : `Garden with ${flowers} of ${GARDEN_SIZE} flowers`);

  growButton.hidden = growing || full;
  newGardenButton.hidden = !full;
}
