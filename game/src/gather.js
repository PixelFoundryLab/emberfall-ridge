// Gathering: the axe on pines, the pick on creek stones, hands in the berry
// thickets, and the snare check. One hit is one swing; a pine falls after three,
// a stone cracks after two, a bush gives three berries and grows them back.

import { PLAYER } from './config.js';
import { nearestGatherable, nearestCaughtSnare } from './terrain.js';

export const GATHER_LABEL = {
  pine: 'Chop pine',
  rock: 'Break stone',
  bush: 'Pick berries',
  snare: 'Collect snare',
};

/** What the ranger can gather from where they stand, for the prompt line. */
export function gatherTarget(state) {
  const p = state.player;
  const snare = nearestCaughtSnare(state, p.x, p.y, PLAYER.gatherReach);
  if (snare) return { kind: 'snare', node: snare, dist: 0 };
  return nearestGatherable(state, p.x, p.y, PLAYER.gatherReach);
}

/** One swing at the nearest node. Returns a short event line, or null. */
export function gatherHit(state) {
  const p = state.player;
  const target = gatherTarget(state);
  if (!target) return null;
  p.swingT = 0.3;
  if (target.kind === 'snare') {
    target.node.caught = false;
    state.inv.meat += 2;
    state.inv.hide += 1;
    addFloat(state, target.node.x, target.node.y - 24, '+2 meat  +1 hide', '#ffd76a');
    return 'snare';
  }
  const node = target.node;
  if (target.kind === 'pine') {
    node.hp -= 1;
    state.inv.wood += 1;
    addFloat(state, node.x, node.y - 52, '+1 wood', '#e8c39a');
    if (node.hp <= 0) addFloat(state, node.x, node.y - 72, 'Pine felled', '#f2e8d5');
    return 'chop';
  }
  if (target.kind === 'rock') {
    node.hp -= 1;
    state.inv.stone += 1;
    addFloat(state, node.x, node.y - 40, '+1 stone', '#c9d2dc');
    if (node.hp <= 0) addFloat(state, node.x, node.y - 58, 'Stone cracked', '#f2e8d5');
    return 'chop';
  }
  // Berry bush.
  node.berries = 0;
  node.regrow = 60;
  state.inv.berries += 3;
  addFloat(state, node.x, node.y - 40, '+3 berries', '#ff8fa0');
  return 'pick';
}

/** Berry bushes grow their fruit back over a minute. */
export function updateBushes(state, dt) {
  for (const bush of state.bushes) {
    if (bush.berries <= 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) bush.berries = 3;
    }
  }
}

/** A floating pickup line that rises and fades over the world. */
export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, t: 0 });
  if (state.floats.length > 24) state.floats.shift();
}

export function updateFloats(state, dt) {
  for (const f of state.floats) {
    f.t += dt;
    f.y -= 26 * dt;
  }
  state.floats = state.floats.filter((f) => f.t < 1.4);
}
