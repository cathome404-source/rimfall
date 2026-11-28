// The DOM side of the game: score, crystal count, tally, clock, objective line, the nine-slot hotbar
// and the title and game-over screens. The 3D render fills the window behind it; this module only
// updates text and classes, never game state.

import { CRYSTAL_GOAL, HOTBAR } from './config.js';
import { drawBlockIcon } from './textures.js';

function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function createHud(atlas) {
  const $ = (id) => document.getElementById(id);
  const hud = $('hud');
  const title = $('title');
  const over = $('over');
  const lockhint = $('lockhint');
  const hotbar = $('hotbar');
  const score = $('score');
  const crystals = $('crystals');
  const tally = $('tally');
  const clock = $('clock');
  const objective = $('objective');
  const overKicker = $('overKicker');
  const overTitle = $('overTitle');
  const overReason = $('overReason');
  const overScore = $('overScore');
  const overCrystals = $('overCrystals');
  const overPlaced = $('overPlaced');
  const overTime = $('overTime');

  const slots = HOTBAR.map((id, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 40;
    slot.appendChild(canvas);
    const count = document.createElement('span');
    count.className = 'count';
    slot.appendChild(count);
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(index + 1);
    slot.appendChild(key);
    drawBlockIcon(canvas, atlas, id);
    hotbar.appendChild(slot);
    return { id, slot, count };
  });

  let lastObjective = '';

  function setHudVisible(visible) {
    hud.hidden = !visible;
  }

  function showTitle(visible) {
    title.hidden = !visible;
  }

  function showOver(result) {
    overKicker.textContent = result.won ? 'The rim is crossed' : 'The rim gave way';
    overTitle.textContent = result.won ? 'You made it' : 'You fell';
    overReason.textContent = result.reason;
    overScore.textContent = String(result.score);
    overCrystals.textContent = String(result.crystals);
    overPlaced.textContent = String(result.placed);
    overTime.textContent = formatTime(result.time);
    over.hidden = false;
  }

  function hideOver() {
    over.hidden = true;
  }

  function setLockHint(visible) {
    lockhint.hidden = !visible;
  }

  function select(index) {
    slots.forEach((entry, i) => entry.slot.classList.toggle('on', i === index));
  }

  function update(run, inventory, selected, line) {
    score.textContent = String(run.score);
    crystals.textContent = `◇ ${run.crystals} / ${CRYSTAL_GOAL} sky-crystals`;
    tally.textContent = `${run.broken} broken · ${run.placed} placed`;
    clock.textContent = formatTime(run.time);
    if (line !== lastObjective) {
      objective.textContent = line;
      lastObjective = line;
    }
    if (selected !== undefined) select(selected);
    for (const entry of slots) {
      const count = inventory[entry.id] ?? 0;
      entry.count.textContent = String(count);
      entry.slot.classList.toggle('empty', count <= 0);
    }
  }

  return {
    setHudVisible,
    showTitle,
    showOver,
    hideOver,
    setLockHint,
    select,
    update,
    elements: { startBtn: $('startBtn'), againBtn: $('againBtn'), lockhint, over, title, hud },
  };
}
