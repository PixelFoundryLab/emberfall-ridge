// The valley's rabbits: they wander the meadows, bolt from rangers and wolves,
// and walk into a well-placed snare. Meat and hide, if the snare is checked.

import { RABBIT, WORLD } from './config.js';
import { clampToWorld } from './terrain.js';

export function spawnRabbits(state, random, count) {
  for (let i = 0; i < count; i += 1) {
    state.rabbits.push({
      x: 200 + random() * (WORLD.width - 400),
      y: 200 + random() * (WORLD.height - 400),
      dirX: Math.cos(random() * Math.PI * 2),
      dirY: Math.sin(random() * Math.PI * 2),
      state: 'wander',
      retarget: 1 + random() * 3,
      hopPhase: random() * Math.PI * 2,
    });
  }
}

function nearestThreat(state, rabbit, range) {
  const p = state.player;
  const dp = Math.hypot(rabbit.x - p.x, rabbit.y - p.y);
  if (dp < range) return { x: p.x, y: p.y, d: dp };
  for (const wolf of state.wolves) {
    const dw = Math.hypot(rabbit.x - wolf.x, rabbit.y - wolf.y);
    if (dw < range) return { x: wolf.x, y: wolf.y, d: dw };
  }
  return null;
}

export function updateRabbits(state, dt, random) {
  for (const rabbit of state.rabbits) {
    rabbit.hopPhase += dt * 8;
    rabbit.retarget -= dt;
    const threat = nearestThreat(state, rabbit, RABBIT.fleeRange);
    if (threat) {
      rabbit.state = 'flee';
      const away = Math.atan2(rabbit.y - threat.y, rabbit.x - threat.x);
      rabbit.dirX = Math.cos(away);
      rabbit.dirY = Math.sin(away);
      rabbit.x += rabbit.dirX * RABBIT.fleeSpeed * dt;
      rabbit.y += rabbit.dirY * RABBIT.fleeSpeed * dt;
    } else {
      rabbit.state = 'wander';
      if (rabbit.retarget <= 0) {
        const angle = random() * Math.PI * 2;
        rabbit.dirX = Math.cos(angle);
        rabbit.dirY = Math.sin(angle);
        rabbit.retarget = 2 + random() * 4;
      }
      rabbit.x += rabbit.dirX * RABBIT.wanderSpeed * dt;
      rabbit.y += rabbit.dirY * RABBIT.wanderSpeed * dt;
    }
    const clamped = clampToWorld(rabbit.x, rabbit.y, 30);
    rabbit.x = clamped.x;
    rabbit.y = clamped.y;
  }
}

/** A rabbit that wanders onto a set snare is caught in it. */
export function checkSnares(state) {
  for (const snare of state.snares) {
    if (snare.caught) continue;
    for (let i = state.rabbits.length - 1; i >= 0; i -= 1) {
      const rabbit = state.rabbits[i];
      if (Math.hypot(rabbit.x - snare.x, rabbit.y - snare.y) < 30) {
        snare.caught = true;
        state.rabbits.splice(i, 1);
        break;
      }
    }
  }
  // The meadow is never empty for long.
  if (state.rabbits.length < 3 && state.random() < 0.01) {
    spawnRabbits(state, state.random, 1);
  }
}
