// Wren, the last ranger of Blackpine Ridge: movement, the axe swing, eating,
// warmth and hunger. The player is a circle with a facing; everything else in
// the world reads those two numbers.

import { PLAYER, FIRE, EAT_BERRY, EAT_MEAT } from './config.js';
import { clampToWorld, collideWithTerrain, distanceToCreek } from './terrain.js';

/** A fresh ranger standing at the camp clearing. */
export function createPlayer(x, y) {
  return {
    x,
    y,
    facingX: 0,
    facingY: 1,
    moving: false,
    health: 100,
    hunger: 100,
    warmth: 100,
    hasTorch: false,
    hasSpear: false,
    attackT: 0,
    attackCooldown: 0,
    swingT: 0,
    hurtT: 0,
    gatherT: 0,
    dead: false,
  };
}

/** Move the ranger by the input direction, facing where they walk. */
export function movePlayer(state, move, dt) {
  const p = state.player;
  if (p.dead) return;
  const speed = PLAYER.speed * (state.phase === 'night' && p.warmth <= 0 ? 0.85 : 1);
  p.x += move.x * speed * dt;
  p.y += move.y * speed * dt;
  p.moving = move.x !== 0 || move.y !== 0;
  if (p.moving) {
    p.facingX = move.x;
    p.facingY = move.y;
  }
  const clamped = clampToWorld(p.x, p.y, 24);
  p.x = clamped.x;
  p.y = clamped.y;
  collideWithTerrain(state, p, PLAYER.radius);
}

/** Distance from the ranger to the lit campfire's warmth, or Infinity. */
export function distanceToFire(state) {
  if (!state.fire || !state.fire.lit) return Infinity;
  return Math.hypot(state.player.x - state.fire.x, state.player.y - state.fire.y);
}

/** True when the ranger stands inside the firelight (warm and wolf-safe). */
export function isInFirelight(state) {
  return distanceToFire(state) < FIRE.radius;
}

/** Hunger always drains; cold bites at night away from the fire. */
export function updateNeeds(state, dt) {
  const p = state.player;
  if (p.dead) return;
  p.hunger = Math.max(0, p.hunger - 0.45 * dt);
  const inFire = isInFirelight(state);
  const night = state.phase === 'night';
  if (inFire) {
    p.warmth = Math.min(100, p.warmth + 9 * dt);
  } else if (night) {
    const drain = p.hasTorch ? 0.8 : 2.6;
    p.warmth = Math.max(0, p.warmth - drain * dt);
  } else {
    p.warmth = Math.min(100, p.warmth + 3 * dt);
  }
  if (p.hunger <= 0) p.health -= 2 * dt;
  if (p.warmth <= 0) p.health -= 1.2 * dt;
  if (p.hunger > 50 && p.warmth > 50 && p.health > 0 && p.health < 100) {
    p.health = Math.min(100, p.health + 0.45 * dt);
  }
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
  }
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.attackCooldown > 0) p.attackCooldown -= dt;
  if (p.attackT > 0) p.attackT -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.gatherT > 0) p.gatherT -= dt;
}

/** Eat the best food on hand: berries first, then meat. Returns what was eaten. */
export function eatFood(state) {
  const p = state.player;
  if (p.dead) return null;
  if (state.inv.berries > 0 && (p.hunger < 100 || state.inv.meat === 0)) {
    state.inv.berries -= 1;
    p.hunger = Math.min(100, p.hunger + EAT_BERRY);
    return 'berries';
  }
  if (state.inv.meat > 0) {
    state.inv.meat -= 1;
    p.hunger = Math.min(100, p.hunger + EAT_MEAT);
    return 'meat';
  }
  return null;
}

/** A bite, a fall, the cold: take damage with a short invulnerability window. */
export function hurtPlayer(state, amount, fromX, fromY) {
  const p = state.player;
  if (p.dead || p.hurtT > 0) return false;
  p.health -= amount;
  p.hurtT = PLAYER.hurtInvulnerable;
  // Knockback away from whatever bit.
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  p.x += (dx / d) * 26;
  p.y += (dy / d) * 26;
  const clamped = clampToWorld(p.x, p.y, 24);
  p.x = clamped.x;
  p.y = clamped.y;
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
  }
  return true;
}

/** Aim the ranger at a screen point (mouse click): sets facing only. */
export function aimAt(state, worldX, worldY) {
  const p = state.player;
  const dx = worldX - p.x;
  const dy = worldY - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    p.facingX = dx / d;
    p.facingY = dy / d;
  }
}
