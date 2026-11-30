// Crafting and building: the five recipes that turn a gathered pile into a
// camp that survives the night. Campfire, lean-to and snare are placed on the
// ground in front of the ranger; torch and spear are carried.

import { RECIPES, RECIPE_ORDER, FIRE } from './config.js';
import { clampToWorld } from './terrain.js';
import { addFloat } from './gather.js';

/** The recipe list in HUD order, with costs and blurbs. */
export function recipeList() {
  return RECIPE_ORDER.map((id) => ({ id, ...RECIPES[id] }));
}

/** True when the inventory covers the recipe's cost. */
export function canAfford(state, id) {
  const recipe = RECIPES[id];
  for (const [item, cost] of Object.entries(recipe.cost)) {
    if ((state.inv[item] ?? 0) < cost) return false;
  }
  return true;
}

/** What is still missing for a recipe, as "2 wood" style lines. */
export function missingFor(state, id) {
  const recipe = RECIPES[id];
  const missing = [];
  for (const [item, cost] of Object.entries(recipe.cost)) {
    const have = state.inv[item] ?? 0;
    if (have < cost) missing.push(`${cost - have} ${item}`);
  }
  return missing;
}

/** Where a placed recipe would land: in front of the ranger, inside the valley. */
export function placementSpot(state) {
  const p = state.player;
  const spot = clampToWorld(p.x + p.facingX * 56, p.y + p.facingY * 56, 40);
  // Not inside a tree, a rock or the cabin, and not in the creek.
  for (const pine of state.pines) {
    if (pine.hp > 0 && Math.hypot(spot.x - pine.x, spot.y - pine.y) < 34) return { ...spot, ok: false };
  }
  for (const rock of state.rocks) {
    if (rock.hp > 0 && Math.hypot(spot.x - rock.x, spot.y - rock.y) < 40) return { ...spot, ok: false };
  }
  if (Math.hypot(spot.x - state.outpost.x, spot.y - state.outpost.y) < 80) return { ...spot, ok: false };
  return { ...spot, ok: true };
}

/**
 * Craft a recipe. Placed ones go on the ground; carried ones go on the ranger.
 * Returns 'crafted' | 'no-room' | 'too-poor' | 'already' | 'no-fire'.
 */
export function craft(state, id) {
  const recipe = RECIPES[id];
  if (!recipe) return 'too-poor';
  if (id === 'torch' && state.player.hasTorch) return 'already';
  if (id === 'spear' && state.player.hasSpear) return 'already';
  if (id === 'campfire' && state.fire && state.fire.lit) return 'already';
  if (!canAfford(state, id)) return 'too-poor';
  if (recipe.place) {
    const spot = placementSpot(state);
    if (!spot.ok) return 'no-room';
    for (const [item, cost] of Object.entries(recipe.cost)) state.inv[item] -= cost;
    if (id === 'campfire') {
      state.fire = { x: spot.x, y: spot.y, fuel: FIRE.startFuel, lit: true };
      addFloat(state, spot.x, spot.y - 30, 'Campfire lit', '#ffb347');
    } else if (id === 'shelter') {
      state.shelter = { x: spot.x, y: spot.y };
      addFloat(state, spot.x, spot.y - 30, 'Lean-to raised', '#ffd76a');
    } else {
      state.snares.push({ x: spot.x, y: spot.y, caught: false });
      addFloat(state, spot.x, spot.y - 24, 'Snare set', '#ffd76a');
    }
    return 'crafted';
  }
  for (const [item, cost] of Object.entries(recipe.cost)) state.inv[item] -= cost;
  if (id === 'torch') state.player.hasTorch = true;
  if (id === 'spear') state.player.hasSpear = true;
  addFloat(state, state.player.x, state.player.y - 34, `${recipe.name} ready`, '#ffd76a');
  return 'crafted';
}

/** Feed the fire: one wood for fuel, or relight a dead fire with two. */
export function feedFire(state) {
  const p = state.player;
  if (!state.fire) return 'no-fire';
  if (Math.hypot(p.x - state.fire.x, p.y - state.fire.y) > 110) return 'too-far';
  if (!state.fire.lit) {
    if (state.inv.wood < FIRE.relightWood) return 'too-poor';
    state.inv.wood -= FIRE.relightWood;
    state.fire.lit = true;
    state.fire.fuel = 40;
    addFloat(state, state.fire.x, state.fire.y - 30, 'Fire relit', '#ffb347');
    return 'relit';
  }
  if (state.inv.wood < 1) return 'too-poor';
  state.inv.wood -= 1;
  state.fire.fuel = Math.min(FIRE.fuelMax, state.fire.fuel + FIRE.addWoodFuel);
  addFloat(state, state.fire.x, state.fire.y - 30, '+fuel', '#ffb347');
  return 'fed';
}

/** The fire burns down; an empty fire goes out. */
export function burnFire(state, dt) {
  if (!state.fire || !state.fire.lit) return;
  state.fire.fuel -= FIRE.fuelBurn * dt;
  if (state.fire.fuel <= 0) {
    state.fire.fuel = 0;
    state.fire.lit = false;
  }
}
