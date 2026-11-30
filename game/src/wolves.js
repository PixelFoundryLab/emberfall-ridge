// The wolves of Blackpine Ridge: they come out of the treeline at nightfall,
// circle the edge of the firelight, and lunge at any ranger foolish enough to
// stray from the glow. More come each night; on night five an alpha leads them.

import { WOLF, WORLD, FIRE, NIGHTS_TO_SURVIVE } from './config.js';
import { hurtPlayer, isInFirelight } from './player.js';

/** How many wolves night N brings, alpha included on the last night. */
export function wolvesForNight(night) {
  return Math.min(6, night + 1);
}

/** Spawn the night's pack at the treeline, far from the ranger. */
export function spawnWolves(state, random) {
  const count = wolvesForNight(state.day);
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.8;
    const dist = 620 + random() * 260;
    const x = Math.max(50, Math.min(WORLD.width - 50, p.x + Math.cos(angle) * dist));
    const y = Math.max(50, Math.min(WORLD.height - 50, p.y + Math.sin(angle) * dist));
    const alpha = state.day >= NIGHTS_TO_SURVIVE && i === 0;
    state.wolves.push({
      x,
      y,
      angle,
      hp: alpha ? WOLF.alphaHp : WOLF.hp,
      maxHp: alpha ? WOLF.alphaHp : WOLF.hp,
      alpha,
      state: 'stalk',
      orbitAngle: random() * Math.PI * 2,
      orbitDir: random() < 0.5 ? -1 : 1,
      biteCooldown: 0,
      lungeT: 0,
      fleeT: 0,
      stepPhase: random() * Math.PI * 2,
    });
  }
  return count;
}

/** The ranger's attack: an arc in front of them. Returns wolves hit. */
export function attackWolves(state) {
  const p = state.player;
  const range = p.hasSpear ? 102 : 78;
  const damage = p.hasSpear ? 2 : 1;
  const hit = [];
  for (const wolf of state.wolves) {
    if (wolf.state === 'dead' || wolf.state === 'flee') continue;
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > range + 18) continue;
    const facing = Math.atan2(p.facingY, p.facingX);
    const toWolf = Math.atan2(dy, dx);
    let diff = Math.abs(toWolf - facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.15) continue;
    wolf.hp -= damage;
    wolf.state = 'flee';
    wolf.fleeT = 1.2;
    const knock = 34;
    wolf.x += (dx / (d || 1)) * knock;
    wolf.y += (dy / (d || 1)) * knock;
    hit.push(wolf);
    if (wolf.hp <= 0) {
      wolf.state = 'dead';
      state.kills += 1;
      state.inv.hide += 1;
      state.inv.meat += 1;
    }
  }
  return hit;
}

/** One wolf's behaviour for a step. */
function updateWolf(state, wolf, dt, random) {
  const p = state.player;
  const fireX = state.fire && state.fire.lit ? state.fire.x : null;
  const fireY = state.fire && state.fire.lit ? state.fire.y : null;
  const distToPlayer = Math.hypot(wolf.x - p.x, wolf.y - p.y);
  const distToFire = fireX === null ? Infinity : Math.hypot(wolf.x - fireX, wolf.y - fireY);
  const keepAway = p.hasTorch ? WOLF.torchKeepAway : 46;
  if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
  if (wolf.state === 'dead') return;

  if (wolf.state === 'flee') {
    wolf.fleeT -= dt;
    const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    wolf.x += Math.cos(away) * WOLF.fleeSpeed * dt;
    wolf.y += Math.sin(away) * WOLF.fleeSpeed * dt;
    wolf.angle = away;
    if (wolf.fleeT <= 0 && wolf.hp > 0) wolf.state = 'stalk';
    return;
  }

  // Dawn breaks the hunt: every wolf runs for the treeline.
  if (state.phase === 'day') {
    wolf.state = 'flee';
    wolf.fleeT = 2.5;
    return;
  }

  if (wolf.state === 'lunge') {
    wolf.lungeT -= dt;
    wolf.x += Math.cos(wolf.angle) * WOLF.lungeSpeed * dt;
    wolf.y += Math.sin(wolf.angle) * WOLF.lungeSpeed * dt;
    if (distToPlayer < WOLF.biteRange) {
      const damage = wolf.alpha ? WOLF.alphaBite : WOLF.biteDamage;
      if (hurtPlayer(state, damage, wolf.x, wolf.y)) {
        state.lastHurtBy = 'wolf';
      }
      wolf.state = 'circle';
      wolf.biteCooldown = WOLF.biteCooldown;
      return;
    }
    if (wolf.lungeT <= 0) wolf.state = 'circle';
    return;
  }

  // Stalk: close in, but never cross the firelight while it burns.
  if (wolf.state === 'stalk') {
    const tx = fireX !== null ? fireX : p.x;
    const ty = fireY !== null ? fireY : p.y;
    const toTarget = Math.atan2(ty - wolf.y, tx - wolf.x);
    const distTarget = Math.hypot(tx - wolf.x, ty - wolf.y);
    const stopAt = fireX !== null ? FIRE.radius + 46 : keepAway + 30;
    if (distTarget > stopAt) {
      wolf.x += Math.cos(toTarget) * WOLF.stalkSpeed * dt;
      wolf.y += Math.sin(toTarget) * WOLF.stalkSpeed * dt;
      wolf.angle = toTarget;
    } else {
      wolf.state = 'circle';
      wolf.orbitAngle = Math.atan2(wolf.y - ty, wolf.x - tx);
    }
    // A ranger out in the dark, close and unprotected, is worth a lunge.
    if (fireX === null || distToFire > FIRE.radius + 60) {
      if (distToPlayer < WOLF.lungeRange && distToPlayer > keepAway && wolf.biteCooldown <= 0) {
        wolf.state = 'lunge';
        wolf.lungeT = 0.9;
        wolf.angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      }
    }
    return;
  }

  // Circle: orbit the fire's edge, waiting for the ranger to slip out.
  if (wolf.state === 'circle') {
    const cx = fireX !== null ? fireX : p.x;
    const cy = fireY !== null ? fireY : p.y;
    const radius = fireX !== null ? FIRE.radius + 42 : keepAway + 60;
    wolf.orbitAngle += wolf.orbitDir * (WOLF.circleSpeed / radius) * dt;
    const targetX = cx + Math.cos(wolf.orbitAngle) * radius;
    const targetY = cy + Math.sin(wolf.orbitAngle) * radius;
    const dx = targetX - wolf.x;
    const dy = targetY - wolf.y;
    const d = Math.hypot(dx, dy) || 1;
    wolf.x += (dx / d) * Math.min(WOLF.circleSpeed, d / dt) * dt;
    wolf.y += (dy / d) * Math.min(WOLF.circleSpeed, d / dt) * dt;
    wolf.angle = Math.atan2(dy, dx);
    // The ranger strayed from the fire: lunge.
    if (!isInFirelight(state) && distToPlayer < WOLF.lungeRange && distToPlayer > keepAway && wolf.biteCooldown <= 0) {
      wolf.state = 'lunge';
      wolf.lungeT = 0.9;
      wolf.angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
    }
  }
}

export function updateWolves(state, dt, random) {
  for (const wolf of state.wolves) updateWolf(state, wolf, dt, random);
  // The dead and the fled far away leave the field.
  state.wolves = state.wolves.filter((wolf) => {
    if (wolf.state === 'dead') return false;
    if (wolf.state === 'flee' && wolf.fleeT <= -1.5) return false;
    return true;
  });
}

/** Wolves left standing tonight. */
export function wolvesAlive(state) {
  return state.wolves.filter((w) => w.state !== 'dead' && w.state !== 'flee').length;
}
