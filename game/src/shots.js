// The screenshot scenes behind ?shot=cover|day|dusk|dawn. Each one stages a real
// play state from a fresh valley — a fixed seed, a real fire, real wolves, a
// real inventory — then plays the rules forward a few seconds so flames flicker,
// wolves settle into their circle and snow falls. The frame is what a short game
// really looks like, and the same seed always gives the same frame.
// No title screen, no end screen, no empty state: all four are mid-action.

import { STEP, DAY_LEN, FIRE } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** A still input: the staged ranger stands their ground while the world moves. */
const STILL_INPUT = {
  move: () => ({ x: 0, y: 0 }),
  interactHeld: () => false,
  takeActions: () => 0,
  mouse: () => ({ x: 0, y: 0, clicked: false }),
  clearClick: () => {},
};

function stepSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, STILL_INPUT, 0);
}

function placeWolfCircle(state, fireX, fireY, count) {
  state.wolves = [];
  for (let i = 0; i < count; i += 1) {
    const angle = 0.6 + i * 2.1;
    const radius = FIRE.radius + 42;
    state.wolves.push({
      x: fireX + Math.cos(angle) * radius,
      y: fireY + Math.sin(angle) * radius,
      angle: angle + Math.PI / 2,
      hp: 3,
      maxHp: 3,
      alpha: false,
      state: 'circle',
      orbitAngle: angle,
      orbitDir: i % 2 === 0 ? 1 : -1,
      biteCooldown: 0,
      lungeT: 0,
      fleeT: 0,
      stepPhase: i * 1.3,
    });
  }
}

/** Night 3 at the campfire: the cover. Fire blazing, three wolves circling the
 * firelight edge, the ranger holding a torch, the full HUD on screen. */
function stageCover(world) {
  const s = world.state;
  s.day = 3;
  s.phase = 'night';
  s.phaseT = 18;
  s.inv = { wood: 12, stone: 8, berries: 6, hide: 2, meat: 1 };
  s.fire = { x: 1300, y: 880, fuel: 90, lit: true };
  s.shelter = { x: 1180, y: 985 };
  s.snares = [{ x: 1420, y: 1000, caught: false }];
  const p = s.player;
  p.x = 1300;
  p.y = 960;
  p.facingX = 0.6;
  p.facingY = -0.8;
  p.hasTorch = true;
  p.hasSpear = true;
  p.health = 82;
  p.hunger = 64;
  p.warmth = 88;
  s.kills = 2;
  s.nightsSurvived = 2;
  placeWolfCircle(s, 1300, 880, 3);
  stepSeconds(world, 2.5);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Bright day at the creek: chopping a pine by the water, stone pile and berry
 * bushes close, a rabbit in the grass, the route objective on screen. */
function stageDay(world) {
  const s = world.state;
  s.day = 2;
  s.phase = 'day';
  s.phaseT = 20;
  s.inv = { wood: 4, stone: 3, berries: 2, hide: 0, meat: 0 };
  // The pine nearest the creek bend: the chop in progress.
  let pine = null;
  let best = Infinity;
  for (const candidate of s.pines) {
    const d = Math.hypot(candidate.x - 1800, candidate.y - 900);
    if (d < best) {
      best = d;
      pine = candidate;
    }
  }
  const p = s.player;
  p.x = pine.x - 62;
  p.y = pine.y + 12;
  const dx = pine.x - p.x;
  const dy = pine.y - p.y;
  const d = Math.hypot(dx, dy);
  p.facingX = dx / d;
  p.facingY = dy / d;
  pine.hp = 2;
  p.swingT = 0.25;
  p.health = 96;
  p.hunger = 78;
  p.warmth = 100;
  // A rabbit grazing within sight.
  if (s.rabbits.length > 0) {
    s.rabbits[0].x = p.x + 150;
    s.rabbits[0].y = p.y - 90;
  }
  stepSeconds(world, 0.6);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Dusk, building the lean-to: the craft panel open on the shelter row, the
 * ghost of the lean-to at the ranger's feet, a full pack, the fire lit. */
function stageDusk(world) {
  const s = world.state;
  s.day = 2;
  s.phase = 'day';
  s.phaseT = DAY_LEN - 6;
  s.inv = { wood: 14, stone: 8, berries: 7, hide: 2, meat: 2 };
  s.fire = { x: 1300, y: 880, fuel: 80, lit: true };
  const p = s.player;
  p.x = 1300;
  p.y = 985;
  p.facingX = 0;
  p.facingY = -1;
  p.hasTorch = false;
  p.hasSpear = false;
  p.health = 90;
  p.hunger = 72;
  p.warmth = 95;
  s.craftOpen = true;
  s.craftSel = 1;
  s.kills = 1;
  s.nightsSurvived = 1;
  stepSeconds(world, 0.6);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Dawn after night three: sunrise glow, the shelter standing, a snare with a
 * rabbit in it, the wolves retreating into the treeline, the banner up. */
function stageDawn(world) {
  const s = world.state;
  s.day = 4;
  s.phase = 'day';
  s.phaseT = 3;
  s.nightsSurvived = 3;
  s.kills = 2;
  s.inv = { wood: 8, stone: 5, berries: 4, hide: 3, meat: 2 };
  s.fire = { x: 1300, y: 880, fuel: 45, lit: true };
  s.shelter = { x: 1180, y: 985 };
  s.snares = [{ x: 1420, y: 1000, caught: true }];
  const p = s.player;
  p.x = 1330;
  p.y = 960;
  p.facingX = 0.7;
  p.facingY = -0.7;
  p.hasTorch = true;
  p.hasSpear = true;
  p.health = 85;
  p.hunger = 70;
  p.warmth = 90;
  s.wolves = [
    { x: 1150, y: 820, angle: -2.4, hp: 3, maxHp: 3, alpha: false, state: 'flee', orbitAngle: 0, orbitDir: 1, biteCooldown: 0, lungeT: 0, fleeT: 2.2, stepPhase: 0.4 },
    { x: 1620, y: 780, angle: -0.7, hp: 2, maxHp: 3, alpha: false, state: 'flee', orbitAngle: 0, orbitDir: -1, biteCooldown: 0, lungeT: 0, fleeT: 2.2, stepPhase: 1.9 },
  ];
  s.banner = { text: 'NIGHT 3 SURVIVED', sub: 'The lean-to kept you warm. +25 health. Day 4 — gather before dark.', t: 4 };
  stepSeconds(world, 0.5);
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the cover: every shot is a real play state.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') return stageDay(world);
  if (name === 'dusk') return stageDusk(world);
  if (name === 'dawn') return stageDawn(world);
  return stageCover(world);
}
